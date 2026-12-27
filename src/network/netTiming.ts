/**
 * Pure (DOM/Three-free) netcode helpers for the 3v3 MOBA client:
 *  - ClockOffsetEstimator : smoothed server-clock -> local-clock mapping (RTT/2 compensated)
 *  - SnapshotCadence      : measures snapshot interval + arrival jitter
 *  - computeInterpBufferMs: adaptive interpolation delay (~1.5 x snapshot interval)
 *  - PoseTrack            : short snapshot history, sampled at renderTime with bounded damped
 *                           extrapolation and a decaying correction offset (no visible snapping)
 *  - reconcileOwnPosition : soft reconciliation of the local hero against the server position
 *  - MobaNetTiming        : glue singleton (`mobaNet`) shared by LiveOpsClient, GameEngine, HUD
 */

export const INTERP_BUFFER_MIN_MS = 35;
export const INTERP_BUFFER_MAX_MS = 80;
export const MAX_EXTRAPOLATION_MS = 100;

const DEFAULT_SNAPSHOT_INTERVAL_MS = 33;

// ---------------------------------------------------------------------------------------------
// Clock offset
// ---------------------------------------------------------------------------------------------

/**
 * Estimates `serverClock - localClock`. One sample is `serverTimeMs + rtt/2 - localRecvMs`.
 * Packets that arrive late (sample lower than the estimate) move it slowly, packets that arrive
 * early move it faster, which approximates a min-delay filter without being fooled by jitter.
 */
export class ClockOffsetEstimator {
  private offsetMs: number | null = null;
  public samples = 0;

  public get ready(): boolean {
    return this.offsetMs !== null;
  }

  public update(serverTimeMs: number, localRecvMs: number, rttMs: number): void {
    if (!Number.isFinite(serverTimeMs) || !Number.isFinite(localRecvMs)) return;
    const half = Number.isFinite(rttMs) ? Math.max(0, Math.min(500, rttMs)) / 2 : 0;
    const sample = serverTimeMs + half - localRecvMs;
    this.samples += 1;
    if (this.offsetMs === null || Math.abs(sample - this.offsetMs) > 400) {
      this.offsetMs = sample; // first sample or clock jump (server restart / tab resume): re-seed
      return;
    }
    const alpha = sample >= this.offsetMs ? 0.12 : 0.03;
    this.offsetMs += (sample - this.offsetMs) * alpha;
  }

  public getOffsetMs(): number {
    return this.offsetMs ?? 0;
  }

  /** Server timestamp -> local performance.now() timeline. */
  public toLocal(serverMs: number): number {
    return serverMs - this.getOffsetMs();
  }

  public reset(): void {
    this.offsetMs = null;
    this.samples = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Cadence / adaptive buffer
// ---------------------------------------------------------------------------------------------

export class SnapshotCadence {
  private lastSourceMs: number | null = null;
  private lastRecvMs: number | null = null;
  public intervalMs = DEFAULT_SNAPSHOT_INTERVAL_MS;
  public jitterMs = 0;
  public count = 0;

  /**
   * @param sourceMs snapshot timestamp (server clock when available, else the arrival time)
   * @param recvMs   local arrival time
   */
  public update(sourceMs: number, recvMs: number): void {
    if (this.lastSourceMs !== null && this.lastRecvMs !== null) {
      const dt = sourceMs - this.lastSourceMs;
      const recvDt = recvMs - this.lastRecvMs;
      // Ignore idle gaps / out-of-order / duplicates so a quiet stretch cannot inflate the buffer
      if (dt >= 8 && dt <= 250) {
        this.intervalMs = this.count < 3 ? dt : this.intervalMs + (dt - this.intervalMs) * 0.1;
        const dev = Math.abs(recvDt - dt);
        this.jitterMs += (Math.min(dev, 150) - this.jitterMs) * 0.1;
        this.count += 1;
      }
    }
    this.lastSourceMs = sourceMs;
    this.lastRecvMs = recvMs;
  }

  public reset(): void {
    this.lastSourceMs = null;
    this.lastRecvMs = null;
    this.intervalMs = DEFAULT_SNAPSHOT_INTERVAL_MS;
    this.jitterMs = 0;
    this.count = 0;
  }
}

/**
 * Interpolation delay: ~1.5 snapshot intervals (+ a little for arrival jitter), clamped to
 * 35..80 ms. If the stream is slower than ~45 ms (legacy 10 Hz server) the cap grows to
 * `interval + 15` so we still have two snapshots to interpolate between.
 */
export function computeInterpBufferMs(intervalMs: number, jitterMs = 0): number {
  const interval = Number.isFinite(intervalMs) && intervalMs > 0 ? intervalMs : DEFAULT_SNAPSHOT_INTERVAL_MS;
  const jitter = Number.isFinite(jitterMs) ? Math.max(0, jitterMs) : 0;
  const raw = interval * 1.5 + Math.min(jitter, 40) * 0.5;
  const hi = Math.max(INTERP_BUFFER_MAX_MS, interval + 15);
  return Math.max(INTERP_BUFFER_MIN_MS, Math.min(hi, raw));
}

// ---------------------------------------------------------------------------------------------
// PoseTrack: snapshot history for one entity
// ---------------------------------------------------------------------------------------------

export interface TrackPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const TRACK_CAP = 8;
/** A snapshot this much newer than the newest sample starts a new history (no cross-map smear). */
export const SNAPSHOT_GAP_RESET_MS = 300;
const CORRECTION_TAU_MS = 70;
const EXTRAP_TAU_MS = 60;

function wrapDelta(d: number): number {
  let v = d;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v < -Math.PI) v += Math.PI * 2;
  return v;
}

export class PoseTrack {
  private readonly t = new Float64Array(TRACK_CAP);
  private readonly x = new Float64Array(TRACK_CAP);
  private readonly y = new Float64Array(TRACK_CAP);
  private readonly z = new Float64Array(TRACK_CAP);
  private readonly yaw = new Float64Array(TRACK_CAP);
  private n = 0;
  /** Visual correction offset that decays to 0 (hides discontinuities). */
  private errX = 0;
  private errZ = 0;
  private errYaw = 0;
  private lastSampleWallMs = -1;
  private readonly scratch: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };

  public get count(): number {
    return this.n;
  }

  public get newestTimeMs(): number {
    return this.n > 0 ? this.t[this.n - 1] : -Infinity;
  }

  public reset(): void {
    this.n = 0;
    this.errX = 0;
    this.errZ = 0;
    this.errYaw = 0;
    this.lastSampleWallMs = -1;
    this.heldN = 0;
    this.lastRxValid = false;
  }

  // --- snapshot-stream filter state (see pushSnapshot)
  private heldN = 0;
  private heldT = 0;
  private lastRxValid = false;
  private lastRxX = 0;
  private lastRxY = 0;
  private lastRxZ = 0;
  private lastRxYaw = 0;

  /**
   * Feed one snapshot sample. Unlike `push`, this:
   *  - holds back an exact repeat of the previous pose for up to `maxHold` snapshots. A repeat is
   *    usually a *missing* update, not a stop: the server only sends minion motion every other
   *    tick (15 Hz) and a hero's position only changes when one of its inputs (~28/s, not in
   *    step with the 30.3 Hz tick) arrived. Pushing the repeat with the new timestamp made the
   *    entity stop for a tick and then move at double speed (stop-go judder). If the repeats
   *    continue past `maxHold` the entity really stopped: the stationary segment is then pushed
   *    starting at the first repeat's time.
   *  - starts a fresh history when the sample is more than SNAPSHOT_GAP_RESET_MS newer than the
   *    newest one (e.g. an enemy coming back out of fog), so it appears where it is instead of
   *    sliding across the map from where it was last seen.
   */
  public pushSnapshot(
    timeMs: number,
    x: number,
    z: number,
    yaw: number,
    y: number,
    renderTimeMs: number | undefined,
    maxHold: number
  ): void {
    if (!Number.isFinite(timeMs) || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const repeat =
      this.lastRxValid &&
      this.n > 0 &&
      x === this.lastRxX &&
      z === this.lastRxZ &&
      y === this.lastRxY &&
      yaw === this.lastRxYaw;
    this.lastRxValid = true;
    this.lastRxX = x;
    this.lastRxY = y;
    this.lastRxZ = z;
    this.lastRxYaw = yaw;
    if (repeat && this.heldN < maxHold) {
      if (this.heldN === 0) this.heldT = timeMs;
      this.heldN += 1;
      return;
    }
    if (this.n > 0 && timeMs - this.t[this.n - 1] > SNAPSHOT_GAP_RESET_MS) {
      this.reset();
      this.lastRxValid = true;
      this.lastRxX = x;
      this.lastRxY = y;
      this.lastRxZ = z;
      this.lastRxYaw = yaw;
      this.push(timeMs, x, z, yaw, y);
      return;
    }
    if (repeat && this.heldN > 0) this.push(this.heldT, x, z, yaw, y, renderTimeMs);
    this.heldN = 0;
    this.push(timeMs, x, z, yaw, y, renderTimeMs);
  }

  /**
   * Adds a sample (kept sorted by time). `renderTimeMs` (optional) is the current render time:
   * if given, the visual jump the new sample causes at that time is absorbed into the decaying
   * correction offset so late/corrected snapshots never pop.
   */
  public push(
    timeMs: number,
    x: number,
    z: number,
    yaw: number,
    y = 0,
    renderTimeMs?: number
  ): void {
    if (!Number.isFinite(timeMs) || !Number.isFinite(x) || !Number.isFinite(z)) return;
    let beforeX = 0;
    let beforeZ = 0;
    let beforeYaw = 0;
    const absorb = renderTimeMs !== undefined && this.n >= 2;
    if (absorb) {
      this.sampleRaw(renderTimeMs as number, MAX_EXTRAPOLATION_MS, this.scratch);
      beforeX = this.scratch.x;
      beforeZ = this.scratch.z;
      beforeYaw = this.scratch.yaw;
    }

    // Insert keeping time order
    if (this.n > 0 && timeMs <= this.t[this.n - 1]) {
      if (timeMs <= this.t[this.n - 1] - 500) return; // stale
      // sorted insertion
      let i = this.n - 1;
      while (i > 0 && this.t[i - 1] > timeMs) i--;
      if (Math.abs(this.t[i] - timeMs) < 0.5) {
        this.x[i] = x;
        this.y[i] = y;
        this.z[i] = z;
        this.yaw[i] = yaw;
      } else {
        this.insertAt(i, timeMs, x, y, z, yaw);
      }
    } else {
      this.insertAt(this.n, timeMs, x, y, z, yaw);
    }

    if (absorb) {
      this.sampleRaw(renderTimeMs as number, MAX_EXTRAPOLATION_MS, this.scratch);
      const jx = beforeX - this.scratch.x;
      const jz = beforeZ - this.scratch.z;
      // Teleports (> 12 u) are not smoothed: caller should use reset()+push for those
      if (jx * jx + jz * jz < 144) {
        this.errX += jx;
        this.errZ += jz;
        this.errYaw += wrapDelta(beforeYaw - this.scratch.yaw);
      }
    }
  }

  private insertAt(i: number, t: number, x: number, y: number, z: number, yaw: number): void {
    if (this.n === TRACK_CAP) {
      // drop oldest
      for (let k = 1; k < TRACK_CAP; k++) {
        this.t[k - 1] = this.t[k];
        this.x[k - 1] = this.x[k];
        this.y[k - 1] = this.y[k];
        this.z[k - 1] = this.z[k];
        this.yaw[k - 1] = this.yaw[k];
      }
      this.n -= 1;
      i = Math.max(0, i - 1);
    }
    for (let k = this.n; k > i; k--) {
      this.t[k] = this.t[k - 1];
      this.x[k] = this.x[k - 1];
      this.y[k] = this.y[k - 1];
      this.z[k] = this.z[k - 1];
      this.yaw[k] = this.yaw[k - 1];
    }
    this.t[i] = t;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.yaw[i] = yaw;
    this.n += 1;
  }

  /** Raw sample (no correction offset). Returns false when the track is empty. */
  public sampleRaw(renderTimeMs: number, maxExtrapMs: number, out: TrackPose): boolean {
    const n = this.n;
    if (n === 0) return false;
    if (n === 1 || renderTimeMs <= this.t[0]) {
      out.x = this.x[0];
      out.y = this.y[0];
      out.z = this.z[0];
      out.yaw = this.yaw[0];
      return true;
    }
    const last = n - 1;
    if (renderTimeMs >= this.t[last]) {
      const over = renderTimeMs - this.t[last];
      const span = Math.max(1, this.t[last] - this.t[last - 1]);
      // velocity from the last two samples (units per ms)
      const vx = (this.x[last] - this.x[last - 1]) / span;
      const vz = (this.z[last] - this.z[last - 1]) / span;
      const cap = Math.max(0, Math.min(maxExtrapMs, MAX_EXTRAPOLATION_MS));
      const clamped = Math.min(over, cap);
      // damped travel time: ~linear at first, saturating towards EXTRAP_TAU_MS
      const eff = EXTRAP_TAU_MS * (1 - Math.exp(-clamped / EXTRAP_TAU_MS));
      out.x = this.x[last] + vx * eff;
      out.z = this.z[last] + vz * eff;
      out.y = this.y[last];
      out.yaw = this.yaw[last];
      return true;
    }
    let i = last - 1;
    while (i > 0 && this.t[i] > renderTimeMs) i--;
    const t0 = this.t[i];
    const t1 = this.t[i + 1];
    const a = t1 > t0 ? (renderTimeMs - t0) / (t1 - t0) : 1;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * a;
    out.y = this.y[i] + (this.y[i + 1] - this.y[i]) * a;
    out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * a;
    out.yaw = this.yaw[i] + wrapDelta(this.yaw[i + 1] - this.yaw[i]) * a;
    return true;
  }

  /** Sample with the decaying correction offset applied. `wallNowMs` drives the decay. */
  public sample(renderTimeMs: number, wallNowMs: number, out: TrackPose, maxExtrapMs = MAX_EXTRAPOLATION_MS): boolean {
    if (!this.sampleRaw(renderTimeMs, maxExtrapMs, out)) return false;
    if (this.lastSampleWallMs >= 0) {
      const dt = Math.max(0, Math.min(250, wallNowMs - this.lastSampleWallMs));
      const k = Math.exp(-dt / CORRECTION_TAU_MS);
      this.errX *= k;
      this.errZ *= k;
      this.errYaw *= k;
    }
    this.lastSampleWallMs = wallNowMs;
    if (Math.abs(this.errX) < 1e-4) this.errX = 0;
    if (Math.abs(this.errZ) < 1e-4) this.errZ = 0;
    if (Math.abs(this.errYaw) < 1e-4) this.errYaw = 0;
    out.x += this.errX;
    out.z += this.errZ;
    out.yaw += this.errYaw;
    return true;
  }
}

// ---------------------------------------------------------------------------------------------
// Own-hero reconciliation
// ---------------------------------------------------------------------------------------------

export interface OwnReconcileInput {
  /** server position minus local position */
  errX: number;
  errZ: number;
  /** current local planar speed (units/s) */
  localSpeed: number;
  rttMs: number;
  dtSec: number;
  /** knockback / pull / stun / root / airborne is active: server displacement is authoritative */
  displacementCc: boolean;
}

export interface OwnReconcileResult {
  /** delta to ADD to the local position this frame */
  dx: number;
  dz: number;
  /** true when the whole error should be applied at once (really far / teleport) */
  snap: boolean;
}

export const OWN_HARD_SNAP_DIST = 9;
export const OWN_HARD_SNAP_DIST_CC = 14;

/**
 * The server position is always ~RTT old, so a moving hero is legitimately `speed * lag` away
 * from it. That dead zone is ignored; beyond it we blend the excess in (faster the further away),
 * and only hard-snap when the error is huge (teleport, recall, respawn).
 */
export function reconcileOwnPosition(inp: OwnReconcileInput, out: OwnReconcileResult = { dx: 0, dz: 0, snap: false }): OwnReconcileResult {
  out.dx = 0;
  out.dz = 0;
  out.snap = false;
  const dist = Math.hypot(inp.errX, inp.errZ);
  // NaN/Infinity error = the local hero's position is corrupt (it is invisible on screen): hard snap
  // to the server pose. (`!(NaN > x)` used to return "no correction" and the hero never came back.)
  if (!Number.isFinite(dist)) {
    out.snap = true;
    return out;
  }
  if (!(dist > 1e-6)) return out;
  const hard = inp.displacementCc ? OWN_HARD_SNAP_DIST_CC : OWN_HARD_SNAP_DIST;
  if (dist >= hard) {
    out.dx = inp.errX;
    out.dz = inp.errZ;
    out.snap = true;
    return out;
  }
  const lagSec = Math.max(0.05, (Math.max(0, inp.rttMs) + 70) / 1000);
  const deadZone = inp.displacementCc ? 0.15 : 0.45 + Math.max(0, inp.localSpeed) * lagSec * 1.1;
  if (dist <= deadZone) return out;
  const excess = dist - deadZone;
  // blend rate: gentle for small errors (3/s) up to fast catch-up (16/s) near the hard limit
  const t = Math.min(1, excess / Math.max(1, hard - deadZone));
  const rate = inp.displacementCc ? 26 : 3 + 13 * t;
  const step = 1 - Math.exp(-rate * Math.max(0, Math.min(0.1, inp.dtSec)));
  const move = excess * step;
  out.dx = (inp.errX / dist) * move;
  out.dz = (inp.errZ / dist) * move;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Glue
// ---------------------------------------------------------------------------------------------

export interface NetStats {
  rttMs: number | null;
  jitterMs: number;
  snapshotIntervalMs: number;
  interpDelayMs: number;
  serverClock: boolean;
  snapshots: number;
}

export class MobaNetTiming {
  public readonly clock = new ClockOffsetEstimator();
  public readonly cadence = new SnapshotCadence();
  public rttMs: number | null = null;
  private rttJitterMs = 0;
  private lastRtt: number | null = null;
  /** Incremented per applied snapshot; consumers use it to know when to push samples. */
  public snapshotSeq = 0;
  /** Local-timeline time (performance.now domain) that the latest snapshot's state is valid for. */
  public lastSampleTimeMs = 0;
  private serverClockSeen = false;

  public resetConnection(): void {
    this.rttMs = this.lastRtt = null;
    this.rttJitterMs = 0;
    this.resetMatch();
  }

  public noteRtt(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0) return;
    if (this.lastRtt !== null) {
      this.rttJitterMs += (Math.abs(ms - this.lastRtt) - this.rttJitterMs) * 0.25;
    }
    this.lastRtt = ms;
    this.rttMs = this.rttMs === null ? ms : this.rttMs + (ms - this.rttMs) * 0.3;
  }

  /** Call for every applied snapshot. Returns the local-timeline sample time to push tracks at. */
  public onSnapshot(serverTimeMs: number | undefined, recvMs: number): number {
    this.snapshotSeq += 1;
    let sampleTime = recvMs;
    if (typeof serverTimeMs === 'number' && Number.isFinite(serverTimeMs) && serverTimeMs > 0) {
      this.serverClockSeen = true;
      this.clock.update(serverTimeMs, recvMs, this.rttMs ?? 0);
      // Jitter-free arrival-equivalent time: server stamp mapped to local clock, + the RTT/2 that
      // was folded into the offset. Keeps the interpolation slack equal to the full buffer.
      sampleTime = this.clock.toLocal(serverTimeMs) + Math.min(500, this.rttMs ?? 0) / 2;
      // A sample can never be from the future
      if (sampleTime > recvMs) sampleTime = recvMs;
      this.cadence.update(serverTimeMs, recvMs);
    } else {
      this.cadence.update(recvMs, recvMs);
    }
    this.lastSampleTimeMs = sampleTime;
    return sampleTime;
  }

  public get hasServerClock(): boolean {
    return this.serverClockSeen && this.clock.ready;
  }

  public getBufferMs(): number {
    const {intervalMs, jitterMs} = this.cadence;
    const safe = computeInterpBufferMs(intervalMs, jitterMs);
    if (!this.hasServerClock || this.rttMs === null || intervalMs > 40) return safe;
    // Ease into a single snapshot of delay. Restore extra slack as jitter rises.
    const warm = Math.max(0, Math.min(1, (this.cadence.count - 10) / 30));
    const noise = Math.max(jitterMs, this.rttJitterMs / 2);
    const fast = Math.max(35, intervalMs + 2 * noise);
    return safe - warm * Math.max(0, safe - fast);
  }

  public renderTimeMs(nowMs: number): number {
    return nowMs - this.getBufferMs();
  }

  public getStats(): NetStats {
    return {
      rttMs: this.rttMs,
      jitterMs: this.rttJitterMs,
      snapshotIntervalMs: this.cadence.intervalMs,
      interpDelayMs: this.getBufferMs(),
      serverClock: this.hasServerClock,
      snapshots: this.cadence.count,
    };
  }

  /** Reset per-match state (keep RTT: it belongs to the socket). */
  public resetMatch(): void {
    this.clock.reset();
    this.cadence.reset();
    this.snapshotSeq = 0;
    this.lastSampleTimeMs = 0;
    this.serverClockSeen = false;
  }
}

export const mobaNet = new MobaNetTiming();
