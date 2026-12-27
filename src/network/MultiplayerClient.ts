import type {
  ClientWsPacket,
  CombatActorNetState,
  ServerWsPacket,
} from '../../shared/protocol';

export interface LocalCombatSyncInput {
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  state: string;
  formIndex: number;
  skillEnergy: number;
  rage: number;
  attackEvent?: {
    targetUid?: string;
    damage: number;
    comboCount: number;
    moveName: string;
  };
  reviveTargetUid?: string;
}

export interface InterpolatedActorPose {
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  rage: number;
  skillEnergy: number;
  formIndex: number;
  state: string;
}

const DEFAULT_SYNC_INTERVAL_MS = 35; // ~28.5 Hz max continuous movement send rate
const IDLE_HEARTBEAT_SYNC_MS = 350; // Sparse keep-synced rate when standing completely still
const VOLATILE_CLIENT_MAX_BUFFERED = 65_536; // 64 KB client socket backpressure cap
const CRITICAL_CLIENT_MAX_BUFFERED = 524_288; // 512 KB cap for reliable commands
const RECONNECT_BASE_MS = 600;
const RECONNECT_MAX_MS = 12_000;
const SNAPSHOT_RING_CAPACITY = 8;
const MAX_EXTRAPOLATION_MS = 120;

const INSTANT_DISCRETE_STATES: ReadonlySet<string> = new Set([
  'attack',
  'attack_light',
  'attack_heavy',
  'light',
  'heavy',
  'skill1',
  'skill2',
  'skill_1',
  'skill_2',
  'custom_skill',
  'ultimate',
  'dash',
  'air_dash',
  'jump',
  'double_jump',
  'guard',
  'parry',
  'transform',
  'awaken',
  'hitstun',
  'knockdown',
  'ko',
]);

function quantizeMilli(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 1000) / 1000;
}

function quantizeDeci(v: number): number {
  return Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
}

function lerpShortestAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function computeReconnectBackoffMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.min(8, Math.trunc(attempt)));
  const expCeiling = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * Math.pow(1.8, safeAttempt));
  const jitter = 0.7 + Math.random() * 0.3;
  return Math.round(expCeiling * jitter);
}

/**
 * Asymmetric EWMA RTT & RFC-3550 Jitter Estimator for smooth ping HUD & adaptive interpolation delay.
 */
export class RttJitterEstimator {
  private smoothedRttMs = 24;
  private jitterMs = 4;
  private lastSampleMs = -1;

  public recordSample(rawRttMs: number): number {
    const clamped = Math.max(2, Math.min(1_500, rawRttMs));
    if (this.lastSampleMs < 0) {
      this.smoothedRttMs = clamped;
      this.lastSampleMs = clamped;
      this.jitterMs = 4;
      return Math.round(this.smoothedRttMs);
    }

    const delta = Math.abs(clamped - this.lastSampleMs);
    this.jitterMs += (delta - this.jitterMs) * 0.125;
    const alpha = clamped > this.smoothedRttMs ? 0.25 : 0.18;
    this.smoothedRttMs += (clamped - this.smoothedRttMs) * alpha;
    this.lastSampleMs = clamped;
    return Math.round(this.smoothedRttMs);
  }

  public getPingMs(): number {
    return Math.round(this.smoothedRttMs);
  }

  public getJitterMs(): number {
    return Math.round(this.jitterMs);
  }

  /**
   * Computes optimal interpolation buffer delay (65ms..210ms) based on live network jitter.
   */
  public getAdaptiveInterpDelayMs(): number {
    return Math.max(65, Math.min(210, Math.round(60 + this.jitterMs * 2.2)));
  }

  public reset(): void {
    this.smoothedRttMs = 24;
    this.jitterMs = 4;
    this.lastSampleMs = -1;
  }
}

/**
 * Zero-allocation 28Hz combat state throttler with 0ms instant bypass for attacks, skills,
 * dashes, guards, and transformations plus deadband suppression when idle.
 */
export class CombatSyncThrottler {
  private readonly minIntervalMs: number;
  private seq = 0;
  private lastSentAtMs = 0;
  private lastX = Number.NaN;
  private lastY = Number.NaN;
  private lastZ = Number.NaN;
  private lastYaw = Number.NaN;
  private lastState = '';
  private lastFormIndex = -1;
  private lastEnergy = -1;
  private lastRage = -1;
  private lastReviveUid: string | undefined = undefined;

  // Pre-allocated mutable packet reused across frames to eliminate GC churn during 60FPS combat
  private readonly scratchPacket: Extract<ClientWsPacket, { type: 'combat_input' }> = {
    type: 'combat_input',
    seq: 0,
    x: 0,
    y: 0,
    z: 0,
    facingYaw: 0,
    state: 'idle',
    formIndex: 0,
    skillEnergy: 100,
    rage: 100,
  };

  constructor(minIntervalMs = DEFAULT_SYNC_INTERVAL_MS) {
    this.minIntervalMs = Math.max(16, minIntervalMs);
  }

  public reset(): void {
    this.seq = 0;
    this.lastSentAtMs = 0;
    this.lastX = Number.NaN;
    this.lastY = Number.NaN;
    this.lastZ = Number.NaN;
    this.lastYaw = Number.NaN;
    this.lastState = '';
    this.lastFormIndex = -1;
    this.lastEnergy = -1;
    this.lastRage = -1;
    this.lastReviveUid = undefined;
  }

  /**
   * Returns a serialized JSON `combat_input` frame ready to send, or `null` if throttled/unchanged.
   */
  public prepareSerializedFrame(input: LocalCombatSyncInput, nowMs = performance.now()): string | null {
    const isDiscreteInstant =
      Boolean(input.attackEvent) ||
      input.formIndex !== this.lastFormIndex ||
      input.reviveTargetUid !== this.lastReviveUid ||
      (input.state !== this.lastState &&
        (INSTANT_DISCRETE_STATES.has(input.state) || input.state.startsWith('skill') || input.state.startsWith('attack')));

    const elapsedMs = nowMs - this.lastSentAtMs;
    if (!isDiscreteInstant && elapsedMs < this.minIntervalMs) {
      return null;
    }

    const qx = quantizeMilli(input.x);
    const qy = quantizeMilli(input.y);
    const qz = quantizeMilli(input.z);
    const qYaw = quantizeMilli(input.facingYaw);
    const qEnergy = quantizeDeci(input.skillEnergy);
    const qRage = quantizeDeci(input.rage);

    if (!isDiscreteInstant && Number.isFinite(this.lastX)) {
      const posUnchanged =
        Math.abs(qx - this.lastX) < 0.004 &&
        Math.abs(qy - this.lastY) < 0.004 &&
        Math.abs(qz - this.lastZ) < 0.004 &&
        Math.abs(qYaw - this.lastYaw) < 0.008;
      const metaUnchanged =
        input.state === this.lastState &&
        Math.abs(qEnergy - this.lastEnergy) < 0.5 &&
        Math.abs(qRage - this.lastRage) < 0.5;

      if (posUnchanged && metaUnchanged && elapsedMs < IDLE_HEARTBEAT_SYNC_MS) {
        return null;
      }
    }

    this.seq += 1;
    this.lastSentAtMs = nowMs;
    this.lastX = qx;
    this.lastY = qy;
    this.lastZ = qz;
    this.lastYaw = qYaw;
    this.lastState = input.state;
    this.lastFormIndex = input.formIndex;
    this.lastEnergy = qEnergy;
    this.lastRage = qRage;
    this.lastReviveUid = input.reviveTargetUid;

    const pkt = this.scratchPacket;
    pkt.seq = this.seq;
    pkt.x = qx;
    pkt.y = qy;
    pkt.z = qz;
    pkt.facingYaw = qYaw;
    pkt.state = input.state;
    pkt.formIndex = input.formIndex;
    pkt.skillEnergy = qEnergy;
    pkt.rage = qRage;
    pkt.attackEvent = input.attackEvent;
    pkt.reviveTargetUid = input.reviveTargetUid;

    const encoded = JSON.stringify(pkt);
    pkt.attackEvent = undefined;
    pkt.reviveTargetUid = undefined;
    return encoded;
  }
}

interface ActorRingSlot {
  receivedAtMs: number;
  serverTick: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  rage: number;
  skillEnergy: number;
  formIndex: number;
  state: string;
}

class ActorSnapshotRing {
  public readonly slots: ActorRingSlot[] = Array.from({ length: SNAPSHOT_RING_CAPACITY }, () => ({
    receivedAtMs: 0,
    serverTick: -1,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    facingYaw: 0,
    hp: 1000,
    maxHp: 1000,
    rage: 100,
    skillEnergy: 100,
    formIndex: 0,
    state: 'idle',
  }));
  public count = 0;
  public head = 0; // Index of oldest slot when full; next write is (head + count) % cap

  public push(actor: CombatActorNetState, serverTick: number, receivedAtMs: number): void {
    if (this.count > 0) {
      const latestIdx = (this.head + this.count - 1) % SNAPSHOT_RING_CAPACITY;
      const prev = this.slots[latestIdx];
      if (serverTick <= prev.serverTick) {
        return; // Drop out-of-order / duplicate snapshot
      }
      const dtSec = Math.max(0.02, (receivedAtMs - prev.receivedAtMs) / 1000);
      const writeIdx =
        this.count < SNAPSHOT_RING_CAPACITY
          ? (this.head + this.count) % SNAPSHOT_RING_CAPACITY
          : this.head;
      const dst = this.slots[writeIdx];
      dst.receivedAtMs = receivedAtMs;
      dst.serverTick = serverTick;
      dst.vx = (actor.x - prev.x) / dtSec;
      dst.vz = (actor.z - prev.z) / dtSec;
      dst.x = actor.x;
      dst.y = actor.y;
      dst.z = actor.z;
      dst.facingYaw = actor.facingYaw;
      dst.hp = actor.hp;
      dst.maxHp = actor.maxHp;
      dst.rage = actor.rage;
      dst.skillEnergy = actor.skillEnergy;
      dst.formIndex = actor.formIndex;
      dst.state = actor.state;

      if (this.count < SNAPSHOT_RING_CAPACITY) {
        this.count += 1;
      } else {
        this.head = (this.head + 1) % SNAPSHOT_RING_CAPACITY;
      }
      return;
    }

    const first = this.slots[0];
    first.receivedAtMs = receivedAtMs;
    first.serverTick = serverTick;
    first.x = actor.x;
    first.y = actor.y;
    first.z = actor.z;
    first.vx = 0;
    first.vz = 0;
    first.facingYaw = actor.facingYaw;
    first.hp = actor.hp;
    first.maxHp = actor.maxHp;
    first.rage = actor.rage;
    first.skillEnergy = actor.skillEnergy;
    first.formIndex = actor.formIndex;
    first.state = actor.state;
    this.head = 0;
    this.count = 1;
  }

  public getAt(logicalIndex: number): ActorRingSlot {
    return this.slots[(this.head + logicalIndex) % SNAPSHOT_RING_CAPACITY];
  }
}

/**
 * Zero-GC Snapshot Jitter Buffer for smooth 60FPS remote fighter interpolation & bounded dead-reckoning.
 */
export class SnapshotJitterBuffer {
  private readonly rings = new Map<string, ActorSnapshotRing>();

  public ingestRoomSnapshot(
    pkt: Extract<ServerWsPacket, { type: 'room_snapshot' }>,
    localUid: string,
    nowMs = performance.now()
  ): void {
    for (let i = 0; i < pkt.actors.length; i++) {
      const actor = pkt.actors[i];
      if (actor.uid === localUid) continue;
      let ring = this.rings.get(actor.uid);
      if (!ring) {
        ring = new ActorSnapshotRing();
        this.rings.set(actor.uid, ring);
      }
      ring.push(actor, pkt.serverTick, nowMs);
    }
  }

  public sampleActor(
    uid: string,
    out: InterpolatedActorPose,
    interpDelayMs = 95,
    nowMs = performance.now()
  ): boolean {
    const ring = this.rings.get(uid);
    if (!ring || ring.count === 0) return false;

    const targetTimeMs = nowMs - interpDelayMs;
    const latest = ring.getAt(ring.count - 1);

    if (ring.count === 1 || targetTimeMs >= latest.receivedAtMs) {
      const extraSec =
        Math.min(MAX_EXTRAPOLATION_MS, Math.max(0, targetTimeMs - latest.receivedAtMs)) / 1000;
      out.x = Math.max(-120, Math.min(120, latest.x + latest.vx * extraSec * 0.65));
      out.y = latest.y;
      out.z = Math.max(-120, Math.min(120, latest.z + latest.vz * extraSec * 0.65));
      out.facingYaw = latest.facingYaw;
      out.hp = latest.hp;
      out.maxHp = latest.maxHp;
      out.rage = latest.rage;
      out.skillEnergy = latest.skillEnergy;
      out.formIndex = latest.formIndex;
      out.state = latest.state;
      return true;
    }

    const oldest = ring.getAt(0);
    if (targetTimeMs <= oldest.receivedAtMs) {
      out.x = oldest.x;
      out.y = oldest.y;
      out.z = oldest.z;
      out.facingYaw = oldest.facingYaw;
      out.hp = oldest.hp;
      out.maxHp = oldest.maxHp;
      out.rage = oldest.rage;
      out.skillEnergy = oldest.skillEnergy;
      out.formIndex = oldest.formIndex;
      out.state = oldest.state;
      return true;
    }

    for (let i = 0; i < ring.count - 1; i++) {
      const a = ring.getAt(i);
      const b = ring.getAt(i + 1);
      if (targetTimeMs >= a.receivedAtMs && targetTimeMs <= b.receivedAtMs) {
        const span = Math.max(1, b.receivedAtMs - a.receivedAtMs);
        const alpha = (targetTimeMs - a.receivedAtMs) / span;
        out.x = a.x + (b.x - a.x) * alpha;
        out.y = a.y + (b.y - a.y) * alpha;
        out.z = a.z + (b.z - a.z) * alpha;
        out.facingYaw = lerpShortestAngle(a.facingYaw, b.facingYaw, alpha);
        out.hp = b.hp;
        out.maxHp = b.maxHp;
        out.rage = b.rage;
        out.skillEnergy = b.skillEnergy;
        out.formIndex = b.formIndex;
        out.state = b.state;
        return true;
      }
    }

    return false;
  }

  public clear(): void {
    this.rings.clear();
  }
}

export type ServerPacketListener = (packet: ServerWsPacket) => void;
export type ConnectionStateListener = (connected: boolean, pingMs: number) => void;
export type MultiplayerVoicePacket = Extract<
  ServerWsPacket,
  { type: 'voice_room_peers' | 'voice_peer_update' | 'voice_signal' }
>;
export type MultiplayerVoicePacketListener = (pkt: MultiplayerVoicePacket) => void;

/**
 * Resilient WebSocket Multiplayer Transport with exponential-backoff reconnect,
 * mobile tab/network wake recovery, smoothed RTT ping, 28Hz zero-alloc combat throttling,
 * and reliable critical packet replay across transient Cloudflare/mobile drops.
 */
export class MultiplayerClient {
  public readonly throttler = new CombatSyncThrottler(DEFAULT_SYNC_INTERVAL_MS);
  public readonly rtt = new RttJitterEstimator();
  public readonly jitterBuffer = new SnapshotJitterBuffer();

  private ws: WebSocket | null = null;
  private sessionToken: string | null = null;
  private localUid = '';
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private manuallyClosed = false;
  private lifecycleBound = false;

  private readonly pendingReliableQueue: string[] = [];
  private readonly packetListeners = new Set<ServerPacketListener>();
  private readonly voiceListeners = new Set<MultiplayerVoicePacketListener>();
  private readonly stateListeners = new Set<ConnectionStateListener>();

  public connect(token: string, localUid = ''): void {
    if (typeof window === 'undefined') return;
    this.sessionToken = token;
    if (localUid) this.localUid = localUid;
    this.manuallyClosed = false;
    this.bindBrowserLifecycleOnce();

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.sendReliable({ type: 'auth', token });
      }
      return;
    }

    this.openSocket();
  }

  public disconnect(): void {
    this.manuallyClosed = true;
    if (this.reconnectTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopPingLoop();
    this.throttler.reset();
    this.jitterBuffer.clear();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
  }

  public setLocalUid(uid: string): void {
    this.localUid = uid;
  }

  public isConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  public getPingMs(): number {
    return this.rtt.getPingMs();
  }

  public onPacket(cb: ServerPacketListener): () => void {
    this.packetListeners.add(cb);
    return () => {
      this.packetListeners.delete(cb);
    };
  }

  public onConnectionState(cb: ConnectionStateListener): () => void {
    this.stateListeners.add(cb);
    cb(this.isConnected(), this.rtt.getPingMs());
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  public onVoicePacket(cb: MultiplayerVoicePacketListener): () => void {
    this.voiceListeners.add(cb);
    return () => {
      this.voiceListeners.delete(cb);
    };
  }

  public sendVoiceState(params: {
    roomCode?: string;
    inCall: boolean;
    muted: boolean;
    speaking?: boolean;
  }): void {
    const cleanCode =
      typeof params.roomCode === 'string' && params.roomCode.trim().length > 0
        ? params.roomCode.trim().toUpperCase()
        : undefined;
    this.sendReliable({
      type: 'voice_state',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      inCall: Boolean(params.inCall),
      muted: Boolean(params.muted),
      ...(params.speaking !== undefined ? { speaking: Boolean(params.speaking) } : {}),
    });
  }

  public sendVoiceSignal(params: {
    roomCode?: string;
    targetUid: string;
    signalType: 'offer' | 'answer' | 'ice';
    sdp?: string;
    candidate?: unknown;
  }): void {
    const targetUid = typeof params.targetUid === 'string' ? params.targetUid.trim() : '';
    if (!targetUid) return;
    const cleanCode =
      typeof params.roomCode === 'string' && params.roomCode.trim().length > 0
        ? params.roomCode.trim().toUpperCase()
        : undefined;
    this.sendReliable({
      type: 'voice_signal',
      ...(cleanCode ? { roomCode: cleanCode } : {}),
      targetUid,
      signalType: params.signalType,
      ...(params.sdp !== undefined ? { sdp: params.sdp } : {}),
      ...(params.candidate !== undefined ? { candidate: params.candidate } : {}),
    });
  }

  /**
   * Throttles continuous local movement syncs to ~28Hz with 0ms instant send on discrete
   * attacks/skills/transforms/dashes and socket backpressure protection.
   */
  public sendCombatInput(input: LocalCombatSyncInput, externalWs?: WebSocket | null): boolean {
    const targetWs = externalWs ?? this.ws;
    if (!targetWs || targetWs.readyState !== WebSocket.OPEN) return false;
    if (targetWs.bufferedAmount >= VOLATILE_CLIENT_MAX_BUFFERED) {
      // Skip volatile position frame if mobile uplink buffer is congested unless it carries an attack hit
      if (!input.attackEvent) return false;
      if (targetWs.bufferedAmount >= CRITICAL_CLIENT_MAX_BUFFERED) return false;
    }

    const serialized = this.throttler.prepareSerializedFrame(input);
    if (!serialized) return false;
    targetWs.send(serialized);
    return true;
  }

  public sendReliable(packet: ClientWsPacket): void {
    const encoded = JSON.stringify(packet);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (this.ws.bufferedAmount < CRITICAL_CLIENT_MAX_BUFFERED) {
        this.ws.send(encoded);
      }
      return;
    }
    if (packet.type !== 'combat_input' && packet.type !== 'ping') {
      if (this.pendingReliableQueue.length >= 16) {
        this.pendingReliableQueue.shift();
      }
      this.pendingReliableQueue.push(encoded);
    }
  }

  private bindBrowserLifecycleOnce(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    window.addEventListener('online', () => {
      if (!this.manuallyClosed && this.sessionToken) {
        this.reconnectAttempts = 0;
        this.triggerImmediateReconnect();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (
        document.visibilityState === 'visible' &&
        !this.manuallyClosed &&
        this.sessionToken &&
        !this.isConnected()
      ) {
        this.reconnectAttempts = 0;
        this.triggerImmediateReconnect();
      }
    });
  }

  private triggerImmediateReconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.openSocket();
  }

  private openSocket(): void {
    if (typeof window === 'undefined' || !this.sessionToken || this.manuallyClosed) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);
    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempts = 0;
      if (this.sessionToken) {
        socket.send(JSON.stringify({ type: 'auth', token: this.sessionToken } satisfies ClientWsPacket));
      }
      while (this.pendingReliableQueue.length > 0 && socket.readyState === WebSocket.OPEN) {
        const queued = this.pendingReliableQueue.shift();
        if (queued) socket.send(queued);
      }
      this.startPingLoop();
      this.emitConnectionState(true);
    };

    socket.onmessage = (ev) => {
      let pkt: ServerWsPacket;
      try {
        pkt = JSON.parse(String(ev.data)) as ServerWsPacket;
      } catch {
        return;
      }

      if (pkt.type === 'pong') {
        this.rtt.recordSample(Date.now() - pkt.clientTime);
        this.emitConnectionState(true);
      } else if (pkt.type === 'auth_ok') {
        if (pkt.uid) this.localUid = pkt.uid;
      } else if (pkt.type === 'room_snapshot') {
        this.jitterBuffer.ingestRoomSnapshot(pkt, this.localUid);
      } else if (pkt.type === 'match_start') {
        this.throttler.reset();
        this.jitterBuffer.clear();
      } else if (pkt.type === 'match_settled') {
        this.throttler.reset();
        this.jitterBuffer.clear();
      } else if (
        pkt.type === 'voice_room_peers' ||
        pkt.type === 'voice_peer_update' ||
        pkt.type === 'voice_signal'
      ) {
        for (const vListener of this.voiceListeners) {
          vListener(pkt);
        }
      }

      for (const listener of this.packetListeners) {
        listener(pkt);
      }
    };

    socket.onerror = () => {
      // Handled cleanly by onclose backoff
    };

    socket.onclose = () => {
      // A stale socket (replaced by connect() after disconnect()) must not touch shared
      // state nor schedule a second reconnect chain next to the live socket.
      const isCurrentSocket = this.ws === socket;
      if (isCurrentSocket) {
        this.ws = null;
      } else if (this.ws) {
        return;
      }
      this.stopPingLoop();
      this.emitConnectionState(false);

      if (isCurrentSocket && !this.manuallyClosed && this.sessionToken) {
        const delayMs = computeReconnectBackoffMs(this.reconnectAttempts);
        this.reconnectAttempts += 1;
        if (this.reconnectTimer !== null) {
          window.clearTimeout(this.reconnectTimer);
        }
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.openSocket();
        }, delayMs);
      }
    };
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    if (typeof window === 'undefined') return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() } satisfies ClientWsPacket));
    }
    this.pingTimer = window.setInterval(() => {
      if (
        this.ws &&
        this.ws.readyState === WebSocket.OPEN &&
        this.ws.bufferedAmount < VOLATILE_CLIENT_MAX_BUFFERED
      ) {
        this.ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() } satisfies ClientWsPacket));
      }
    }, 3_500);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private emitConnectionState(connected: boolean): void {
    const pingMs = this.rtt.getPingMs();
    for (const cb of this.stateListeners) {
      cb(connected, pingMs);
    }
  }
}

export const multiplayerClient = new MultiplayerClient();
