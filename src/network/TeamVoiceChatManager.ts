import { useSyncExternalStore } from 'react';
import type {
  OnlineQueueMode,
  ServerWsPacket,
  VoicePeerNetSummary,
} from '../../shared/protocol';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
  type VoiceServerWsPacket,
} from './LiveOpsClient';

export type VoiceTalkMode = 'open_mic' | 'push_to_talk';

export interface TeamVoicePeerState {
  uid: string;
  username: string;
  inCall: boolean;
  muted: boolean;
  speaking: boolean;
  locallyMuted: boolean;
  connected: boolean;
}

export interface TeamVoiceChatSnapshot {
  roomCode: string | null;
  team: 1 | 2;
  eligible: boolean;
  inCall: boolean;
  connecting: boolean;
  micMuted: boolean;
  speakerDeafened: boolean;
  localSpeaking: boolean;
  talkMode: VoiceTalkMode;
  pttKeyHeld: boolean;
  pttKeyLabel: string;
  toggleMicHotkeyLabel: string;
  errorVi: string | null;
  errorEn: string | null;
  peers: TeamVoicePeerState[];
}

export interface TeamVoiceChatController {
  getSnapshot(): TeamVoiceChatSnapshot;
  subscribe(listener: () => void): () => void;
  joinCall(roomCodeOverride?: string): Promise<boolean>;
  leaveCall(): void;
  toggleCall(roomCodeOverride?: string): Promise<boolean>;
  toggleMic(): void;
  setMicMuted(muted: boolean): void;
  toggleSpeakerDeafen(): void;
  setTalkMode(mode: VoiceTalkMode): void;
  toggleLocalMutePeer(peerUid: string): void;
  clearError(): void;
}

const RTC_MESH_CONFIG: RTCConfiguration = {
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
      ],
    },
  ],
};

const VAD_SAMPLE_INTERVAL_MS = 90; // ~11.1 Hz lightweight RMS speech detector
const VAD_RMS_THRESHOLD = 0.018;
const VAD_SPEECH_HOLD_MS = 240;
const VOICE_STATE_SPEAK_MIN_GAP_MS = 120;

const LISTEN_ONLY_ERROR_VI =
  'Không tìm thấy Mic hoặc chưa cấp quyền — Đang vào chế độ Nghe Đội';
const LISTEN_ONLY_ERROR_EN =
  'Mic unavailable or blocked — Joined in Listen-Only mode';

const NO_ROOM_ERROR_VI =
  'Bạn cần vào Phòng Đội, Chọn Tướng hoặc Trận Đấu Online để bật đàm thoại.';
const NO_ROOM_ERROR_EN =
  'Join a Squad Room, Draft, or Online Match to start team voice chat.';

interface PeerRtcSession {
  peerUid: string;
  pc: RTCPeerConnection;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  initialOfferSent: boolean;
  pendingIceCandidates: RTCIceCandidateInit[];
  remoteStream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
}

interface SquadRoomLikeMember {
  uid: string;
  username: string;
  team?: 1 | 2;
  isBot?: boolean;
}

interface ExtendedRealtimeSnapshot extends RealtimeStateSnapshot {
  squadRoom?: {
    roomCode?: string | null;
    mode?: OnlineQueueMode;
    members?: SquadRoomLikeMember[];
    participants?: SquadRoomLikeMember[];
  } | null;
  privateRoomCode?: string | null;
}

type DetectedRoomPhase = 'NONE' | 'WAITING' | 'DRAFT' | 'MATCH';

interface DetectedRoomContext {
  roomCode: string | null;
  team: 1 | 2;
  eligible: boolean;
  phase: DetectedRoomPhase;
  rosterSeed: Array<{ uid: string; username: string }>;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false;
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest?.('[contenteditable="true"]'));
}

class TeamVoiceChatManagerImpl implements TeamVoiceChatController {
  private readonly listeners = new Set<() => void>();
  private readonly peersMap = new Map<string, TeamVoicePeerState>();
  private readonly rtcSessions = new Map<string, PeerRtcSession>();
  private readonly locallyMutedPeers = new Set<string>();

  private localProfile: ClientUserProfile | null = null;
  private roomCode: string | null = null;
  private manualRoomCodeOverride: string | null = null;
  private sawRealtimeRoom = false;
  private originatedFromPrivateRoom = false;
  private lastDetectedPhase: DetectedRoomPhase = 'NONE';
  private authoritativePeersRoomCode: string | null = null;

  private team: 1 | 2 = 1;
  private eligible = false;
  private inCall = false;
  private connecting = false;
  private micMuted = false;
  private listenOnlyNoMic = false;
  private speakerDeafened = false;
  private localSpeaking = false;
  private talkMode: VoiceTalkMode = 'open_mic';
  private pttKeyHeld = false;
  private readonly pttKeyLabel = 'N';
  private readonly toggleMicHotkeyLabel = 'Alt+M';
  private errorVi: string | null = null;
  private errorEn: string | null = null;

  private joinGeneration = 0;
  private pendingJoinPromise: Promise<boolean> | null = null;
  private unmuteRetryInFlight = false;

  private localStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private mediaSourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private vadTimeDomainBuf: Uint8Array<ArrayBuffer> | null = null;
  private vadTimer: number | null = null;
  private lastVoiceEnergyAtMs = 0;
  private lastVoiceStateSentAtMs = 0;
  private trailingVoiceStateTimer: number | null = null;

  private snapshot: TeamVoiceChatSnapshot;
  private initialized = false;

  constructor() {
    this.snapshot = this.buildSnapshotObject();
    this.initSubscriptions();
  }

  public readonly getSnapshot = (): TeamVoiceChatSnapshot => {
    return this.snapshot;
  };

  public readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public readonly joinCall = async (roomCodeOverride?: string): Promise<boolean> => {
    if (typeof window === 'undefined') return false;

    const cleanOverride =
      typeof roomCodeOverride === 'string' && roomCodeOverride.trim().length > 0
        ? roomCodeOverride.trim().toUpperCase()
        : null;
    if (cleanOverride) {
      this.manualRoomCodeOverride = cleanOverride;
    }

    this.reconcileWithRealtimeState(liveOpsClient.getRealtimeState(), false);
    const targetRoomCode = cleanOverride ?? this.roomCode;

    if (!targetRoomCode) {
      this.errorVi = NO_ROOM_ERROR_VI;
      this.errorEn = NO_ROOM_ERROR_EN;
      this.commitSnapshot();
      return false;
    }

    if (this.inCall && this.roomCode === targetRoomCode) {
      this.announceVoiceState(true);
      this.syncAllPeerConnections();
      return true;
    }

    if (this.connecting && this.pendingJoinPromise && this.roomCode === targetRoomCode) {
      return this.pendingJoinPromise;
    }

    if (this.roomCode !== targetRoomCode) {
      this.closeAllPeerSessions();
      if (this.authoritativePeersRoomCode !== targetRoomCode) {
        this.peersMap.clear();
        this.authoritativePeersRoomCode = null;
      }
      this.roomCode = targetRoomCode;
      this.eligible = true;
    }

    const gen = ++this.joinGeneration;
    this.connecting = true;
    this.errorVi = null;
    this.errorEn = null;
    this.commitSnapshot();

    liveOpsClient.ensureWsConnected();

    const joinTask = (async (): Promise<boolean> => {
      let acquiredStream: MediaStream | null = this.localStream;
      const hasLiveTrack = Boolean(
        acquiredStream &&
          acquiredStream.getAudioTracks().some((t) => t.readyState === 'live')
      );

      if (!hasLiveTrack) {
        this.releaseLocalMedia();
        acquiredStream = await this.tryCaptureMicrophone();
      }

      if (gen !== this.joinGeneration) {
        if (acquiredStream && acquiredStream !== this.localStream) {
          for (const track of acquiredStream.getTracks()) {
            try {
              track.stop();
            } catch {
              // Ignore track stop errors
            }
          }
        }
        return false;
      }

      if (acquiredStream && acquiredStream.getAudioTracks().length > 0) {
        this.localStream = acquiredStream;
        this.listenOnlyNoMic = false;
        this.micMuted = this.talkMode === 'push_to_talk' ? !this.pttKeyHeld : false;
        this.startVadLoop(acquiredStream);
      } else {
        this.localStream = null;
        this.listenOnlyNoMic = true;
        this.micMuted = true;
        this.localSpeaking = false;
        this.errorVi = LISTEN_ONLY_ERROR_VI;
        this.errorEn = LISTEN_ONLY_ERROR_EN;
      }

      this.connecting = false;
      this.inCall = true;
      this.syncLocalTrackEnabled();
      this.resumeBlockedAudioElements();
      this.commitSnapshot();

      this.announceVoiceState(true);
      this.syncAllPeerConnections();
      return true;
    })();

    this.pendingJoinPromise = joinTask;
    try {
      return await joinTask;
    } finally {
      if (this.pendingJoinPromise === joinTask) {
        this.pendingJoinPromise = null;
      }
    }
  };

  public readonly leaveCall = (): void => {
    this.joinGeneration += 1;
    this.pendingJoinPromise = null;

    const prevRoomCode = this.roomCode;
    const wasActive = this.inCall || this.connecting;

    this.inCall = false;
    this.connecting = false;
    this.localSpeaking = false;
    this.pttKeyHeld = false;
    this.listenOnlyNoMic = false;
    this.manualRoomCodeOverride = null;

    if (this.trailingVoiceStateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.trailingVoiceStateTimer);
      this.trailingVoiceStateTimer = null;
    }

    this.closeAllPeerSessions();
    this.releaseLocalMedia();

    if (wasActive) {
      liveOpsClient.sendVoiceState({
        roomCode: prevRoomCode ?? undefined,
        inCall: false,
        muted: true,
        speaking: false,
      });
    }

    this.reconcileWithRealtimeState(liveOpsClient.getRealtimeState(), false);
    this.commitSnapshot();
  };

  public readonly toggleCall = async (roomCodeOverride?: string): Promise<boolean> => {
    if (this.inCall || this.connecting) {
      this.leaveCall();
      return false;
    }
    return this.joinCall(roomCodeOverride);
  };

  public readonly toggleMic = (): void => {
    this.setMicMuted(!this.micMuted);
  };

  public readonly setMicMuted = (muted: boolean): void => {
    const wantMuted = Boolean(muted);

    if (!wantMuted && this.inCall && this.listenOnlyNoMic) {
      void this.tryUpgradeListenOnlyToMic();
      return;
    }

    const nextMuted = this.listenOnlyNoMic ? true : wantMuted;
    if (this.micMuted === nextMuted) return;

    this.micMuted = nextMuted;
    if (nextMuted && this.localSpeaking) {
      this.localSpeaking = false;
    }
    this.syncLocalTrackEnabled();
    this.commitSnapshot();

    if (this.inCall) {
      this.announceVoiceState(true);
    }
  };

  public readonly toggleSpeakerDeafen = (): void => {
    this.speakerDeafened = !this.speakerDeafened;
    this.syncAllRemoteAudioOutputs();
    this.commitSnapshot();
  };

  public readonly setTalkMode = (mode: VoiceTalkMode): void => {
    if (mode !== 'open_mic' && mode !== 'push_to_talk') return;
    if (this.talkMode === mode) return;

    this.talkMode = mode;
    this.pttKeyHeld = false;

    if (mode === 'push_to_talk') {
      this.micMuted = true;
      this.localSpeaking = false;
    } else if (!this.listenOnlyNoMic) {
      this.micMuted = false;
    }

    this.syncLocalTrackEnabled();
    this.commitSnapshot();

    if (this.inCall) {
      this.announceVoiceState(true);
    }
  };

  public readonly toggleLocalMutePeer = (peerUid: string): void => {
    const cleanUid = typeof peerUid === 'string' ? peerUid.trim() : '';
    if (!cleanUid) return;

    const currentlyMuted = this.locallyMutedPeers.has(cleanUid);
    if (currentlyMuted) {
      this.locallyMutedPeers.delete(cleanUid);
    } else {
      this.locallyMutedPeers.add(cleanUid);
    }

    const peer = this.peersMap.get(cleanUid);
    if (peer) {
      this.peersMap.set(cleanUid, {
        ...peer,
        locallyMuted: !currentlyMuted,
      });
    }

    this.syncAllRemoteAudioOutputs();
    this.commitSnapshot();
  };

  public readonly clearError = (): void => {
    if (this.errorVi === null && this.errorEn === null) return;
    this.errorVi = null;
    this.errorEn = null;
    this.commitSnapshot();
  };

  // ==================== INTERNAL LIFECYCLE & SUBSCRIPTIONS ====================

  private initSubscriptions(): void {
    if (this.initialized) return;
    this.initialized = true;

    liveOpsClient.subscribeProfile((profile) => {
      const prevUid = this.localProfile?.uid ?? '';
      this.localProfile = profile;
      const nextUid = profile?.uid ?? '';
      if (prevUid && nextUid && prevUid !== nextUid && (this.inCall || this.connecting)) {
        this.leaveCall();
        return;
      }
      this.reconcileWithRealtimeState(liveOpsClient.getRealtimeState(), true);
    });

    liveOpsClient.subscribeRealtime((rt) => {
      this.reconcileWithRealtimeState(rt, true);
    });

    liveOpsClient.onVoicePacket((pkt) => {
      this.handleVoiceServerPacket(pkt);
    });

    liveOpsClient.onServerPacket((pkt: ServerWsPacket) => {
      if (pkt.type === 'auth_ok' && this.inCall && this.roomCode) {
        this.announceVoiceState(true);
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleWindowKeyDown);
      window.addEventListener('keyup', this.handleWindowKeyUp);
      window.addEventListener('blur', this.handleWindowBlur);
      window.addEventListener('pointerdown', this.resumeBlockedAudioElements, {
        passive: true,
      });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible' && this.pttKeyHeld) {
            this.setPttHeldState(false);
          }
        });
      }
    }
  }

  private readonly handleWindowKeyDown = (ev: KeyboardEvent): void => {
    if (isEditableElement(ev.target)) return;

    // Alt + KeyM: Toggle Mic Mute while inCall
    if (ev.altKey && !ev.ctrlKey && !ev.metaKey && ev.code === 'KeyM') {
      if (!ev.repeat && this.inCall) {
        ev.preventDefault();
        this.toggleMic();
      }
      return;
    }

    // KeyN: Hold N to unmute & transmit in push_to_talk mode while inCall
    if (!ev.altKey && !ev.ctrlKey && !ev.metaKey && ev.code === 'KeyN') {
      if (this.inCall && this.talkMode === 'push_to_talk') {
        if (!this.pttKeyHeld) {
          this.setPttHeldState(true);
        }
      }
    }
  };

  private readonly handleWindowKeyUp = (ev: KeyboardEvent): void => {
    if (ev.code === 'KeyN' && this.pttKeyHeld) {
      this.setPttHeldState(false);
    }
  };

  private readonly handleWindowBlur = (): void => {
    if (this.pttKeyHeld) {
      this.setPttHeldState(false);
    }
  };

  private setPttHeldState(held: boolean): void {
    if (this.pttKeyHeld === held) return;
    this.pttKeyHeld = held;

    if (this.inCall && this.talkMode === 'push_to_talk') {
      if (held && this.listenOnlyNoMic) {
        this.micMuted = true;
        void this.tryUpgradeListenOnlyToMic();
      } else {
        this.micMuted = held ? false : true;
        if (!held) {
          this.localSpeaking = false;
        }
      }
      this.syncLocalTrackEnabled();
      this.commitSnapshot();
      this.announceVoiceState(true);
      return;
    }

    this.commitSnapshot();
  }

  private getLocalUid(): string {
    return this.localProfile?.uid ?? liveOpsClient.getProfile()?.uid ?? '';
  }

  private detectRoomContext(rt: RealtimeStateSnapshot): DetectedRoomContext {
    const extRt = rt as ExtendedRealtimeSnapshot;
    const localUid = this.getLocalUid();

    // 1. Active Online Match (`match_start`)
    if (rt.activeMatchStart && rt.activeMatchStart.roomCode) {
      const match = rt.activeMatchStart;
      const roomCode = match.roomCode.trim().toUpperCase();
      const me = match.players.find((pl) => pl.profile.uid === localUid);
      const isPrivate1v1 =
        match.mode === 'RANKED_1V1' && this.originatedFromPrivateRoom;
      const resolvedTeam: 1 | 2 =
        match.mode === 'COOP_BOSS_RAID' || isPrivate1v1 ? 1 : (me?.team ?? 1);

      const rosterSeed: Array<{ uid: string; username: string }> = [];
      for (const pl of match.players) {
        if (pl.profile.isBot || pl.profile.uid === localUid) continue;
        const plVoiceTeam: 1 | 2 =
          match.mode === 'COOP_BOSS_RAID' || isPrivate1v1 ? 1 : pl.team;
        if (plVoiceTeam === resolvedTeam) {
          rosterSeed.push({
            uid: pl.profile.uid,
            username: pl.profile.username,
          });
        }
      }

      return {
        roomCode,
        team: resolvedTeam,
        eligible: true,
        phase: 'MATCH',
        rosterSeed,
      };
    }

    // 2. Live Room Snapshot fallback (`room_snapshot`)
    if (rt.latestRoomSnapshot && rt.latestRoomSnapshot.roomCode) {
      const snap = rt.latestRoomSnapshot;
      const roomCode = snap.roomCode.trim().toUpperCase();
      const me = snap.actors.find((a) => a.uid === localUid);
      const isPrivate1v1 =
        snap.mode === 'RANKED_1V1' && this.originatedFromPrivateRoom;
      const resolvedTeam: 1 | 2 =
        snap.mode === 'COOP_BOSS_RAID' || isPrivate1v1 ? 1 : (me?.team ?? 1);

      return {
        roomCode,
        team: resolvedTeam,
        eligible: true,
        phase: 'MATCH',
        rosterSeed: [],
      };
    }

    // 3. Online Hero / Ship Draft (`draft_state`)
    if (rt.draftState && rt.draftState.roomCode) {
      const draft = rt.draftState;
      const roomCode = draft.roomCode.trim().toUpperCase();
      const me = draft.players.find((pl) => pl.profile.uid === localUid);
      const isPrivate1v1 =
        draft.mode === 'RANKED_1V1' && this.originatedFromPrivateRoom;
      const resolvedTeam: 1 | 2 =
        draft.mode === 'COOP_BOSS_RAID' || isPrivate1v1 ? 1 : (me?.team ?? 1);

      const rosterSeed: Array<{ uid: string; username: string }> = [];
      for (const pl of draft.players) {
        if (pl.profile.isBot || pl.profile.uid === localUid) continue;
        const plVoiceTeam: 1 | 2 =
          draft.mode === 'COOP_BOSS_RAID' || isPrivate1v1 ? 1 : pl.team;
        if (plVoiceTeam === resolvedTeam) {
          rosterSeed.push({
            uid: pl.profile.uid,
            username: pl.profile.username,
          });
        }
      }

      return {
        roomCode,
        team: resolvedTeam,
        eligible: true,
        phase: 'DRAFT',
        rosterSeed,
      };
    }

    // 4. Squad Waiting Room / Private Room (`squadRoom` / `privateRoom`)
    const squadRoom = extRt.squadRoom;
    const privRoom = rt.privateRoom;
    const waitingCodeRaw =
      squadRoom?.roomCode ?? privRoom?.roomCode ?? extRt.privateRoomCode ?? null;
    if (waitingCodeRaw && waitingCodeRaw.trim().length > 0) {
      const roomCode = waitingCodeRaw.trim().toUpperCase();
      const rawMembers: SquadRoomLikeMember[] =
        (squadRoom?.members && squadRoom.members.length > 0
          ? squadRoom.members
          : squadRoom?.participants && squadRoom.participants.length > 0
            ? squadRoom.participants
            : rt.privateRoomParticipants && rt.privateRoomParticipants.length > 0
              ? rt.privateRoomParticipants
              : privRoom?.participants) ?? [];

      const rosterSeed: Array<{ uid: string; username: string }> = [];
      for (const m of rawMembers) {
        if (!m || m.isBot || !m.uid || m.uid === localUid) continue;
        rosterSeed.push({
          uid: m.uid,
          username: m.username || 'Thuyền Trưởng',
        });
      }

      return {
        roomCode,
        team: 1,
        eligible: true,
        phase: 'WAITING',
        rosterSeed,
      };
    }

    return {
      roomCode: null,
      team: 1,
      eligible: false,
      phase: 'NONE',
      rosterSeed: [],
    };
  }

  private reconcileWithRealtimeState(
    rt: RealtimeStateSnapshot,
    emitIfChanged: boolean
  ): void {
    const detected = this.detectRoomContext(rt);

    if (detected.phase === 'WAITING') {
      this.originatedFromPrivateRoom = true;
    } else if (detected.phase === 'NONE') {
      this.originatedFromPrivateRoom = false;
    }

    if (detected.roomCode) {
      this.sawRealtimeRoom = true;
      this.manualRoomCodeOverride = null;
    } else if (this.sawRealtimeRoom) {
      // Player left all rooms after having been in an active room -> clear override and leave call!
      this.sawRealtimeRoom = false;
      this.manualRoomCodeOverride = null;
    }

    const effectiveRoomCode = detected.roomCode ?? this.manualRoomCodeOverride;
    const effectiveEligible = Boolean(effectiveRoomCode);
    const prevRoomCode = this.roomCode;
    const prevPhase = this.lastDetectedPhase;
    this.lastDetectedPhase = detected.phase;

    // Player completely left all rooms -> auto-hangup and release mic tracks immediately!
    if (!effectiveRoomCode) {
      const hadState =
        prevRoomCode !== null ||
        this.eligible ||
        this.peersMap.size > 0 ||
        this.inCall ||
        this.connecting;

      this.roomCode = null;
      this.eligible = false;
      this.team = 1;
      this.authoritativePeersRoomCode = null;
      this.peersMap.clear();
      this.locallyMutedPeers.clear();

      if (this.inCall || this.connecting) {
        this.leaveCall();
        return;
      }

      this.closeAllPeerSessions();
      if (hadState && emitIfChanged) {
        this.commitSnapshot();
      }
      return;
    }

    let changed = false;
    const roomChanged = prevRoomCode !== effectiveRoomCode;
    const phaseTransitioned =
      !roomChanged &&
      detected.phase !== 'NONE' &&
      prevPhase !== 'NONE' &&
      detected.phase !== prevPhase;

    if (roomChanged) {
      this.closeAllPeerSessions();
      this.peersMap.clear();
      this.authoritativePeersRoomCode = null;
      this.roomCode = effectiveRoomCode;
      this.team = detected.team;
      changed = true;
    } else if (
      this.authoritativePeersRoomCode !== effectiveRoomCode &&
      this.team !== detected.team
    ) {
      this.team = detected.team;
      changed = true;
    }

    if (this.eligible !== effectiveEligible) {
      this.eligible = effectiveEligible;
      changed = true;
    }

    // Seed peers from room participants before server `voice_room_peers` arrives for this roomCode
    if (
      this.authoritativePeersRoomCode !== effectiveRoomCode &&
      detected.rosterSeed.length >= 0 &&
      detected.roomCode === effectiveRoomCode
    ) {
      const seedUids = new Set<string>();
      for (const item of detected.rosterSeed) {
        seedUids.add(item.uid);
        const existing = this.peersMap.get(item.uid);
        if (!existing) {
          this.peersMap.set(item.uid, {
            uid: item.uid,
            username: item.username,
            inCall: false,
            muted: true,
            speaking: false,
            locallyMuted: this.locallyMutedPeers.has(item.uid),
            connected: false,
          });
          changed = true;
        } else if (existing.username !== item.username && item.username) {
          this.peersMap.set(item.uid, {
            ...existing,
            username: item.username,
          });
          changed = true;
        }
      }
      for (const uid of Array.from(this.peersMap.keys())) {
        if (!seedUids.has(uid)) {
          this.closePeerSession(uid);
          this.peersMap.delete(uid);
          changed = true;
        }
      }
    }

    // Seamless transition Squad Waiting Room -> Draft -> Active Match (even across roomCode merge!)
    if (this.inCall && (roomChanged || phaseTransitioned)) {
      this.announceVoiceState(true);
    }

    if (changed && emitIfChanged) {
      this.commitSnapshot();
    }
  }

  // ==================== VOICE SIGNALING PACKET HANDLERS ====================

  private handleVoiceServerPacket(pkt: VoiceServerWsPacket): void {
    switch (pkt.type) {
      case 'voice_room_peers': {
        if (!this.roomCode || pkt.roomCode !== this.roomCode) return;
        this.authoritativePeersRoomCode = pkt.roomCode;
        this.team = pkt.team;

        const localUid = this.getLocalUid();
        const incomingUids = new Set<string>();

        for (const summary of pkt.peers) {
          if (!summary || !summary.uid || summary.uid === localUid) continue;
          incomingUids.add(summary.uid);
          this.upsertPeerFromNetSummary(summary);
        }

        for (const existingUid of Array.from(this.peersMap.keys())) {
          if (!incomingUids.has(existingUid)) {
            this.closePeerSession(existingUid);
            this.peersMap.delete(existingUid);
          }
        }

        this.syncAllPeerConnections();
        this.commitSnapshot();
        break;
      }

      case 'voice_peer_update': {
        if (!this.roomCode || pkt.roomCode !== this.roomCode) return;
        const summary = pkt.peer;
        const localUid = this.getLocalUid();
        if (!summary || !summary.uid || summary.uid === localUid) return;

        this.authoritativePeersRoomCode = pkt.roomCode;
        this.upsertPeerFromNetSummary(summary);

        if (this.inCall && summary.inCall) {
          this.ensurePeerConnection(summary.uid, true);
        } else {
          this.closePeerSession(summary.uid);
        }

        this.commitSnapshot();
        break;
      }

      case 'voice_signal': {
        if (!this.inCall) return;
        if (this.roomCode && pkt.roomCode !== this.roomCode) return;
        const localUid = this.getLocalUid();
        if (!pkt.fromUid || pkt.fromUid === localUid) return;

        const existing = this.peersMap.get(pkt.fromUid);
        if (!existing) {
          this.peersMap.set(pkt.fromUid, {
            uid: pkt.fromUid,
            username: pkt.fromUsername || 'Thuyền Trưởng',
            inCall: true,
            muted: false,
            speaking: false,
            locallyMuted: this.locallyMutedPeers.has(pkt.fromUid),
            connected: false,
          });
          this.commitSnapshot();
        } else if (!existing.inCall) {
          this.peersMap.set(pkt.fromUid, {
            ...existing,
            username: pkt.fromUsername || existing.username,
            inCall: true,
          });
          this.commitSnapshot();
        }

        void this.handleIncomingRtcSignal(pkt);
        break;
      }
    }
  }

  private upsertPeerFromNetSummary(summary: VoicePeerNetSummary): void {
    const prev = this.peersMap.get(summary.uid);
    const connected = summary.inCall ? this.isPeerRtcConnected(summary.uid) : false;
    const inCall = Boolean(summary.inCall);
    const muted = inCall ? Boolean(summary.muted) : true;
    const speaking = inCall && !muted ? Boolean(summary.speaking) : false;

    this.peersMap.set(summary.uid, {
      uid: summary.uid,
      username: summary.username || prev?.username || 'Thuyền Trưởng',
      inCall,
      muted,
      speaking,
      locallyMuted: this.locallyMutedPeers.has(summary.uid),
      connected,
    });
  }

  private announceVoiceState(immediate: boolean): void {
    if (!this.roomCode) return;

    const nowMs = Date.now();
    if (!immediate) {
      const elapsed = nowMs - this.lastVoiceStateSentAtMs;
      if (elapsed < VOICE_STATE_SPEAK_MIN_GAP_MS) {
        if (this.trailingVoiceStateTimer === null && typeof window !== 'undefined') {
          this.trailingVoiceStateTimer = window.setTimeout(() => {
            this.trailingVoiceStateTimer = null;
            if (this.inCall && this.roomCode) {
              this.announceVoiceState(true);
            }
          }, VOICE_STATE_SPEAK_MIN_GAP_MS - elapsed);
        }
        return;
      }
    }

    if (this.trailingVoiceStateTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.trailingVoiceStateTimer);
      this.trailingVoiceStateTimer = null;
    }

    this.lastVoiceStateSentAtMs = nowMs;
    liveOpsClient.sendVoiceState({
      roomCode: this.roomCode,
      inCall: this.inCall,
      muted: this.inCall ? this.micMuted : true,
      speaking: this.inCall && !this.micMuted ? this.localSpeaking : false,
    });
  }

  // ==================== MICROPHONE & VAD ENGINE ====================

  private async tryCaptureMicrophone(): Promise<MediaStream | null> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      return null;
    }

    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
    } catch {
      return null;
    }
  }

  private async tryUpgradeListenOnlyToMic(): Promise<void> {
    if (this.unmuteRetryInFlight || !this.inCall) return;
    this.unmuteRetryInFlight = true;
    try {
      const stream = await this.tryCaptureMicrophone();
      if (!this.inCall) {
        if (stream) {
          for (const t of stream.getTracks()) t.stop();
        }
        return;
      }
      if (!stream || stream.getAudioTracks().length === 0) {
        this.listenOnlyNoMic = true;
        this.micMuted = true;
        this.errorVi = LISTEN_ONLY_ERROR_VI;
        this.errorEn = LISTEN_ONLY_ERROR_EN;
        this.commitSnapshot();
        return;
      }

      this.localStream = stream;
      this.listenOnlyNoMic = false;
      this.micMuted =
        this.talkMode === 'push_to_talk' ? !this.pttKeyHeld : false;
      this.errorVi = null;
      this.errorEn = null;
      this.syncLocalTrackEnabled();
      this.startVadLoop(stream);

      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        for (const session of this.rtcSessions.values()) {
          await this.attachUpgradedAudioTrackToSession(session, audioTrack, stream);
        }
      }

      this.commitSnapshot();
      this.announceVoiceState(true);
    } finally {
      this.unmuteRetryInFlight = false;
    }
  }

  private async attachUpgradedAudioTrackToSession(
    session: PeerRtcSession,
    audioTrack: MediaStreamTrack,
    stream: MediaStream
  ): Promise<void> {
    try {
      const transceivers = session.pc.getTransceivers?.() ?? [];
      const audioTransceiver = transceivers.find(
        (tr) =>
          tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio'
      );
      if (audioTransceiver) {
        await audioTransceiver.sender.replaceTrack(audioTrack);
        audioTransceiver.direction = 'sendrecv';
      } else {
        session.pc.addTrack(audioTrack, stream);
      }
      await this.negotiateOffer(session);
    } catch {
      // Renegotiation errors recover via ICE/offer cycle
    }
  }

  private syncLocalTrackEnabled(): void {
    if (!this.localStream) return;
    const shouldEnable = this.inCall && !this.listenOnlyNoMic && !this.micMuted;
    const tracks = this.localStream.getAudioTracks();
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].enabled = shouldEnable;
    }
  }

  private startVadLoop(stream: MediaStream): void {
    this.stopVadLoop();
    if (typeof window === 'undefined') return;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtxCtor) return;

    try {
      const ctx = new AudioCtxCtor();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.45;
      source.connect(analyser);

      const pcmBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      this.audioContext = ctx;
      this.mediaSourceNode = source;
      this.analyserNode = analyser;
      this.vadTimeDomainBuf = pcmBuf;
      this.lastVoiceEnergyAtMs = 0;

      this.vadTimer = window.setInterval(() => {
        this.sampleLocalVad();
      }, VAD_SAMPLE_INTERVAL_MS);
    } catch {
      // Fallback gracefully without VAD ring if WebAudio is restricted
    }
  }

  private sampleLocalVad(): void {
    if (!this.inCall || this.micMuted || this.listenOnlyNoMic) {
      if (this.localSpeaking) {
        this.localSpeaking = false;
        this.commitSnapshot();
        if (this.inCall) {
          this.announceVoiceState(false);
        }
      }
      return;
    }

    const analyser = this.analyserNode;
    const buf = this.vadTimeDomainBuf;
    if (!analyser || !buf) return;

    if (this.audioContext && this.audioContext.state === 'suspended') {
      void this.audioContext.resume().catch(() => {});
    }

    analyser.getByteTimeDomainData(buf);
    const len = buf.length;
    let sumSq = 0;
    for (let i = 0; i < len; i++) {
      const centered = (buf[i] - 128) / 128;
      sumSq += centered * centered;
    }
    const rms = Math.sqrt(sumSq / len);
    const nowMs = Date.now();

    if (rms >= VAD_RMS_THRESHOLD) {
      this.lastVoiceEnergyAtMs = nowMs;
    }

    const nextSpeaking =
      rms >= VAD_RMS_THRESHOLD ||
      (this.localSpeaking && nowMs - this.lastVoiceEnergyAtMs < VAD_SPEECH_HOLD_MS);

    if (nextSpeaking !== this.localSpeaking) {
      this.localSpeaking = nextSpeaking;
      this.commitSnapshot();
      this.announceVoiceState(false);
    }
  }

  private stopVadLoop(): void {
    if (this.vadTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.vadTimer);
      this.vadTimer = null;
    }
    try {
      this.mediaSourceNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    try {
      this.analyserNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    if (this.audioContext) {
      void this.audioContext.close().catch(() => {});
    }
    this.mediaSourceNode = null;
    this.analyserNode = null;
    this.vadTimeDomainBuf = null;
    this.audioContext = null;
    this.lastVoiceEnergyAtMs = 0;
  }

  private releaseLocalMedia(): void {
    this.stopVadLoop();
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try {
          track.enabled = false;
          track.stop();
        } catch {
          // Ignore stop errors
        }
      }
      this.localStream = null;
    }
  }

  // ==================== WEBRTC P2P AUDIO MESH ====================

  private isInitiatorForPeer(peerUid: string): boolean {
    const localUid = this.getLocalUid();
    return Boolean(localUid && localUid < peerUid);
  }

  private isPoliteForPeer(peerUid: string): boolean {
    const localUid = this.getLocalUid();
    return !localUid || localUid > peerUid;
  }

  private isPeerRtcConnected(peerUid: string): boolean {
    const session = this.rtcSessions.get(peerUid);
    if (!session) return false;
    const connState = session.pc.connectionState;
    const iceState = session.pc.iceConnectionState;
    return (
      connState === 'connected' ||
      iceState === 'connected' ||
      iceState === 'completed'
    );
  }

  private syncAllPeerConnections(): void {
    if (!this.inCall) {
      this.closeAllPeerSessions();
      return;
    }

    for (const [peerUid, peerState] of this.peersMap) {
      if (peerState.inCall) {
        this.ensurePeerConnection(peerUid, true);
      } else {
        this.closePeerSession(peerUid);
      }
    }
  }

  private ensurePeerConnection(
    peerUid: string,
    allowInitiateOffer: boolean
  ): PeerRtcSession | null {
    if (typeof RTCPeerConnection === 'undefined') return null;

    const existing = this.rtcSessions.get(peerUid);
    if (existing) {
      const state = existing.pc.connectionState;
      const iceState = existing.pc.iceConnectionState;
      if (
        state !== 'closed' &&
        state !== 'failed' &&
        iceState !== 'closed' &&
        iceState !== 'failed'
      ) {
        if (
          allowInitiateOffer &&
          !existing.initialOfferSent &&
          this.isInitiatorForPeer(peerUid)
        ) {
          existing.initialOfferSent = true;
          void this.negotiateOffer(existing);
        }
        return existing;
      }
      this.closePeerSession(peerUid);
    }

    const pc = new RTCPeerConnection(RTC_MESH_CONFIG);
    const session: PeerRtcSession = {
      peerUid,
      pc,
      makingOffer: false,
      ignoreOffer: false,
      isSettingRemoteAnswerPending: false,
      initialOfferSent: false,
      pendingIceCandidates: [],
      remoteStream: null,
      audioEl: null,
    };
    this.rtcSessions.set(peerUid, session);

    const audioTracks = this.localStream ? this.localStream.getAudioTracks() : [];
    if (this.localStream && audioTracks.length > 0) {
      for (const track of audioTracks) {
        pc.addTrack(track, this.localStream);
      }
    } else if (typeof pc.addTransceiver === 'function') {
      // Ensure Listen-Only peers negotiate an audio m-line so remote mic audio flows immediately
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    pc.onicecandidate = (ev) => {
      if (!ev.candidate || !this.inCall) return;
      const candidatePayload =
        typeof ev.candidate.toJSON === 'function'
          ? ev.candidate.toJSON()
          : {
              candidate: ev.candidate.candidate,
              sdpMid: ev.candidate.sdpMid,
              sdpMLineIndex: ev.candidate.sdpMLineIndex,
              usernameFragment: ev.candidate.usernameFragment,
            };
      liveOpsClient.sendVoiceSignal({
        roomCode: this.roomCode ?? undefined,
        targetUid: peerUid,
        signalType: 'ice',
        candidate: candidatePayload,
      });
    };

    pc.ontrack = (ev) => {
      if (this.rtcSessions.get(peerUid) !== session) return;
      let stream = ev.streams && ev.streams[0] ? ev.streams[0] : session.remoteStream;
      if (!stream) {
        stream = new MediaStream();
      }
      if (ev.track && !stream.getTracks().includes(ev.track)) {
        stream.addTrack(ev.track);
      }
      session.remoteStream = stream;
      this.attachRemoteAudioElement(session, stream);
    };

    const handleConnectionStateUpdate = () => {
      if (this.rtcSessions.get(peerUid) !== session) return;
      const connected = this.isPeerRtcConnected(peerUid);
      const curPeer = this.peersMap.get(peerUid);
      if (curPeer && curPeer.connected !== connected) {
        this.peersMap.set(peerUid, {
          ...curPeer,
          connected,
        });
        this.commitSnapshot();
      }

      if (
        (pc.connectionState === 'failed' || pc.iceConnectionState === 'failed') &&
        this.inCall &&
        curPeer?.inCall &&
        this.isInitiatorForPeer(peerUid)
      ) {
        if (typeof pc.restartIce === 'function') {
          pc.restartIce();
          void this.negotiateOffer(session);
        }
      }
    };

    pc.onconnectionstatechange = handleConnectionStateUpdate;
    pc.oniceconnectionstatechange = handleConnectionStateUpdate;

    pc.onnegotiationneeded = () => {
      if (this.rtcSessions.get(peerUid) !== session || !this.inCall) return;
      if (this.isInitiatorForPeer(peerUid)) {
        session.initialOfferSent = true;
        void this.negotiateOffer(session);
      }
    };

    if (allowInitiateOffer && this.isInitiatorForPeer(peerUid)) {
      session.initialOfferSent = true;
      void this.negotiateOffer(session);
    }

    return session;
  }

  private async negotiateOffer(session: PeerRtcSession): Promise<void> {
    if (session.makingOffer || !this.inCall) return;
    if (this.rtcSessions.get(session.peerUid) !== session) return;
    if (session.pc.signalingState !== 'stable') return;

    session.makingOffer = true;
    try {
      const offer = await session.pc.createOffer();
      if (session.pc.signalingState !== 'stable') return;
      await session.pc.setLocalDescription(offer);
      const sdp = session.pc.localDescription?.sdp ?? offer.sdp;
      if (sdp && this.inCall) {
        liveOpsClient.sendVoiceSignal({
          roomCode: this.roomCode ?? undefined,
          targetUid: session.peerUid,
          signalType: 'offer',
          sdp,
        });
      }
    } catch {
      // Glare or transient state handled by polite rollback
    } finally {
      session.makingOffer = false;
    }
  }

  private async handleIncomingRtcSignal(
    pkt: Extract<ServerWsPacket, { type: 'voice_signal' }>
  ): Promise<void> {
    const peerUid = pkt.fromUid;
    const session = this.ensurePeerConnection(peerUid, false);
    if (!session) return;

    const { pc } = session;
    const isPolite = this.isPoliteForPeer(peerUid);

    try {
      if (pkt.signalType === 'offer') {
        if (!pkt.sdp) return;
        const readyForOffer =
          !session.makingOffer &&
          (pc.signalingState === 'stable' || session.isSettingRemoteAnswerPending);
        const offerCollision = !readyForOffer;

        session.ignoreOffer = !isPolite && offerCollision;
        if (session.ignoreOffer) {
          return;
        }

        if (offerCollision) {
          await Promise.all([
            pc.setLocalDescription({ type: 'rollback' }),
            pc.setRemoteDescription({ type: 'offer', sdp: pkt.sdp }),
          ]);
        } else {
          await pc.setRemoteDescription({ type: 'offer', sdp: pkt.sdp });
        }

        await this.flushPendingIceCandidates(session);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        const answerSdp = pc.localDescription?.sdp ?? answer.sdp;
        if (answerSdp && this.inCall) {
          liveOpsClient.sendVoiceSignal({
            roomCode: this.roomCode ?? undefined,
            targetUid: peerUid,
            signalType: 'answer',
            sdp: answerSdp,
          });
        }
        return;
      }

      if (pkt.signalType === 'answer') {
        if (!pkt.sdp) return;
        if (pc.signalingState !== 'have-local-offer') return;

        session.isSettingRemoteAnswerPending = true;
        try {
          await pc.setRemoteDescription({ type: 'answer', sdp: pkt.sdp });
        } finally {
          session.isSettingRemoteAnswerPending = false;
        }
        await this.flushPendingIceCandidates(session);
        return;
      }

      if (pkt.signalType === 'ice') {
        if (!pkt.candidate || typeof pkt.candidate !== 'object') return;
        const iceInit = pkt.candidate as RTCIceCandidateInit;

        if (!pc.remoteDescription || !pc.remoteDescription.type) {
          if (session.pendingIceCandidates.length < 64) {
            session.pendingIceCandidates.push(iceInit);
          }
          return;
        }

        if (!session.ignoreOffer) {
          await pc.addIceCandidate(iceInit).catch(() => {});
        }
      }
    } catch {
      // Ignore transient WebRTC state races on rapid reconnect
    }
  }

  private async flushPendingIceCandidates(session: PeerRtcSession): Promise<void> {
    if (session.pendingIceCandidates.length === 0) return;
    if (!session.pc.remoteDescription || !session.pc.remoteDescription.type) return;

    const buffered = session.pendingIceCandidates.splice(
      0,
      session.pendingIceCandidates.length
    );
    for (const candidate of buffered) {
      await session.pc.addIceCandidate(candidate).catch(() => {});
    }
  }

  private attachRemoteAudioElement(
    session: PeerRtcSession,
    stream: MediaStream
  ): void {
    if (typeof document === 'undefined') return;

    let audio = session.audioEl;
    if (!audio) {
      audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audio.style.display = 'none';
      audio.dataset.voicePeerUid = session.peerUid;
      document.body.appendChild(audio);
      session.audioEl = audio;
    }

    if (audio.srcObject !== stream) {
      audio.srcObject = stream;
    }

    this.applyAudioMuteToSession(session);
    void audio.play().catch(() => {});
  }

  private applyAudioMuteToSession(session: PeerRtcSession): void {
    const audio = session.audioEl;
    if (!audio) return;
    const isPeerLocallyMuted = this.locallyMutedPeers.has(session.peerUid);
    const muteOutput = this.speakerDeafened || isPeerLocallyMuted;
    audio.muted = muteOutput;
    audio.volume = muteOutput ? 0 : 1;
  }

  private syncAllRemoteAudioOutputs(): void {
    for (const session of this.rtcSessions.values()) {
      this.applyAudioMuteToSession(session);
    }
  }

  private readonly resumeBlockedAudioElements = (): void => {
    for (const session of this.rtcSessions.values()) {
      const audio = session.audioEl;
      if (audio && audio.paused && audio.srcObject) {
        void audio.play().catch(() => {});
      }
    }
    if (this.audioContext && this.audioContext.state === 'suspended') {
      void this.audioContext.resume().catch(() => {});
    }
  };

  private closePeerSession(peerUid: string): void {
    const session = this.rtcSessions.get(peerUid);
    if (session) {
      this.rtcSessions.delete(peerUid);
      session.pc.onicecandidate = null;
      session.pc.ontrack = null;
      session.pc.onconnectionstatechange = null;
      session.pc.oniceconnectionstatechange = null;
      session.pc.onnegotiationneeded = null;
      try {
        session.pc.close();
      } catch {
        // Ignore close error
      }
      if (session.audioEl) {
        try {
          session.audioEl.pause();
          session.audioEl.srcObject = null;
          session.audioEl.remove();
        } catch {
          // Ignore DOM cleanup error
        }
        session.audioEl = null;
      }
      session.remoteStream = null;
      session.pendingIceCandidates.length = 0;
    }

    const peer = this.peersMap.get(peerUid);
    if (peer && peer.connected) {
      this.peersMap.set(peerUid, {
        ...peer,
        connected: false,
      });
    }
  }

  private closeAllPeerSessions(): void {
    for (const peerUid of Array.from(this.rtcSessions.keys())) {
      this.closePeerSession(peerUid);
    }
  }

  // ==================== SNAPSHOT EMISSION ====================

  private buildSnapshotObject(): TeamVoiceChatSnapshot {
    const peers: TeamVoicePeerState[] = [];
    for (const peer of this.peersMap.values()) {
      peers.push({ ...peer });
    }
    return {
      roomCode: this.roomCode,
      team: this.team,
      eligible: this.eligible,
      inCall: this.inCall,
      connecting: this.connecting,
      micMuted: this.micMuted,
      speakerDeafened: this.speakerDeafened,
      localSpeaking: this.localSpeaking,
      talkMode: this.talkMode,
      pttKeyHeld: this.pttKeyHeld,
      pttKeyLabel: this.pttKeyLabel,
      toggleMicHotkeyLabel: this.toggleMicHotkeyLabel,
      errorVi: this.errorVi,
      errorEn: this.errorEn,
      peers,
    };
  }

  private commitSnapshot(): void {
    this.snapshot = this.buildSnapshotObject();
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const teamVoiceChat: TeamVoiceChatController = new TeamVoiceChatManagerImpl();

export function useTeamVoiceChat(): TeamVoiceChatSnapshot {
  return useSyncExternalStore(
    teamVoiceChat.subscribe,
    teamVoiceChat.getSnapshot,
    teamVoiceChat.getSnapshot
  );
}
