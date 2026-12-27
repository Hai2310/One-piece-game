import { useEffect, useState } from 'react';
import {
  getSettings,
  subscribeSettings,
  updateSettings,
  type GameSettings,
} from '../game/GameSettings';
import { resolveCdnAssetUrl } from './assetCdn';

export const LOBBY_BGM_STORAGE_KEY = 'gbg_lobby_bgm_enabled';
export const LOBBY_BGM_PRIMARY_PATH = '/assets/audio/revel/voyage_harbor.mp3';
export const LOBBY_BGM_TRACK_TITLE = 'Harbor Voyage · Grandline';
export const LOBBY_BGM_BASE_VOLUME = 0.34;
export const LOBBY_BGM_DEFAULT_FADE_MS = 450;

interface AudioCandidateSpec {
  path: string;
  mimeTypes: readonly string[];
}

const AUDIO_CANDIDATES: readonly AudioCandidateSpec[] = [
  { path: LOBBY_BGM_PRIMARY_PATH, mimeTypes: ['audio/mpeg'] },
];

export interface LobbyMusicState {
  enabled: boolean;
  playing: boolean;
  blockedByAutoplay: boolean;
  available: boolean;
  volume: number;
  trackTitle: string;
  globalMuted: boolean;
}

export type LobbyMusicListener = (state: LobbyMusicState) => void;

type NavigatorWithActivation = Navigator & {
  userActivation?: {
    hasBeenActive?: boolean;
    isActive?: boolean;
  };
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function roundVolume(value: number): number {
  return Math.round(clamp01(value) * 10000) / 10000;
}

function readPersistedEnabled(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return true;
  try {
    const raw = window.localStorage.getItem(LOBBY_BGM_STORAGE_KEY);
    if (raw === null) return true;
    const normalized = raw.trim().toLowerCase();
    return normalized !== 'false' && normalized !== '0' && normalized !== 'off';
  } catch {
    return true;
  }
}

function writePersistedEnabled(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOBBY_BGM_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private browsing restrictions silently.
  }
}

function hasBrowserUserActivation(): boolean {
  if (typeof navigator === 'undefined') return false;
  const activation = (navigator as NavigatorWithActivation).userActivation;
  return Boolean(activation?.hasBeenActive || activation?.isActive);
}

function isToggleButtonEvent(event: Event): boolean {
  const target = event.target;
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  return Boolean(target.closest('[data-lobby-music-toggle="true"]'));
}

function computeVolumeFromSettings(settings: GameSettings): number {
  const audio = settings.audio;
  if (audio.muted) return 0;
  const master = clamp01(audio.master);
  const music = clamp01(audio.music);
  return roundVolume(LOBBY_BGM_BASE_VOLUME * master * music);
}

function safeSetAudioVolume(audio: HTMLAudioElement, vol: number): void {
  try {
    audio.volume = clamp01(vol);
  } catch {
    // Some mobile browsers expose audio.volume as read-only.
  }
}

function isAudioCandidateSupported(audio: HTMLAudioElement, spec: AudioCandidateSpec): boolean {
  if (typeof audio.canPlayType !== 'function') return true;
  if (spec.path === LOBBY_BGM_PRIMARY_PATH) return true;
  return spec.mimeTypes.some((mime) => audio.canPlayType(mime) !== '');
}

function getErrorName(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = (err as { name?: unknown }).name;
    if (typeof name === 'string') return name;
  }
  return '';
}

class LobbyMusicController {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<LobbyMusicListener>();
  private unsubscribeSettings: (() => void) | null = null;
  private visibilityBound = false;

  private enabled: boolean;
  private playing = false;
  private blockedByAutoplay = false;
  private available = true;
  private globalMuted: boolean;
  private targetVolume: number;

  private screenActive = false;
  private unlocked = false;
  private unlockListenersArmed = false;
  private includeClickOnUnlock = false;
  private pausedByVisibility = false;

  private candidateIndex = 0;
  private resolvedCandidateIndex: number | null = null;
  private activeLoadToken = 0;
  private handledFailureToken = -1;
  private syncingSettings = false;

  private fadeRafId: number | null = null;
  private fadeGeneration = 0;
  private fadeResolver: (() => void) | null = null;
  private fadingOut = false;

  private snapshot: LobbyMusicState;

  constructor() {
    this.enabled = readPersistedEnabled();
    const initialSettings = getSettings();
    this.globalMuted = Boolean(initialSettings.audio.muted);
    this.targetVolume = computeVolumeFromSettings(initialSettings);
    this.snapshot = this.buildSnapshot();

    if (typeof window !== 'undefined') {
      this.unsubscribeSettings = subscribeSettings(this.handleSettingsChange);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.handleVisibilityChange);
        this.visibilityBound = true;
      }
    }
  }

  private buildSnapshot(): LobbyMusicState {
    return {
      enabled: this.enabled,
      playing: this.playing,
      blockedByAutoplay: this.blockedByAutoplay,
      available: this.available,
      volume: this.targetVolume,
      trackTitle: LOBBY_BGM_TRACK_TITLE,
      globalMuted: this.globalMuted,
    };
  }

  private emit(): void {
    const prev = this.snapshot;
    if (
      prev.enabled === this.enabled &&
      prev.playing === this.playing &&
      prev.blockedByAutoplay === this.blockedByAutoplay &&
      prev.available === this.available &&
      prev.volume === this.targetVolume &&
      prev.globalMuted === this.globalMuted
    ) {
      return;
    }
    this.snapshot = this.buildSnapshot();
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  public getState(): LobbyMusicState {
    return this.snapshot;
  }

  public subscribe(listener: LobbyMusicListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private shouldBeAudible(): boolean {
    if (!this.screenActive || !this.enabled || !this.available) return false;
    if (this.globalMuted || this.targetVolume <= 0.001) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (this.audio) return this.audio;

    const el = new Audio();
    el.loop = true;
    el.preload = 'none';
    safeSetAudioVolume(el, 0);

    el.addEventListener('error', this.handleAudioError);
    el.addEventListener('pause', this.handleAudioPause);
    el.addEventListener('playing', this.handleAudioPlaying);

    this.audio = el;
    return el;
  }

  private readonly handleAudioError = (): void => {
    const el = this.audio;
    if (!el || !el.getAttribute('src')) return;
    this.handleCandidateFailure(this.activeLoadToken);
  };

  private readonly handleAudioPlaying = (): void => {
    if (!this.shouldBeAudible()) return;
    this.resolvedCandidateIndex = this.candidateIndex;
    this.available = true;
    this.blockedByAutoplay = false;
    this.playing = true;
    this.fadingOut = false;
    this.emit();
  };

  private readonly handleAudioPause = (): void => {
    if (this.fadingOut || this.pausedByVisibility) return;
    if (this.playing) {
      this.playing = false;
      this.emit();
    }
  };

  private readonly handleSettingsChange = (next: GameSettings): void => {
    const nextMuted = Boolean(next.audio.muted);
    const nextVol = computeVolumeFromSettings(next);
    const mutedChanged = nextMuted !== this.globalMuted;
    const volChanged = nextVol !== this.targetVolume;

    this.globalMuted = nextMuted;
    this.targetVolume = nextVol;

    if (this.syncingSettings || (!mutedChanged && !volChanged)) return;

    if (!this.shouldBeAudible()) {
      this.disarmUnlockListeners();
      this.blockedByAutoplay = false;
      if (this.audio && !this.audio.paused) {
        this.fadeOutAndPause(260);
      } else {
        this.playing = false;
        this.emit();
      }
      return;
    }

    if (this.audio && !this.audio.paused && !this.fadingOut) {
      void this.fadeTo(this.targetVolume, 120);
      this.emit();
      return;
    }

    if (this.unlocked || hasBrowserUserActivation()) {
      this.unlocked = true;
      this.startPlayback(350);
    } else {
      this.blockedByAutoplay = true;
      this.armUnlockListeners(false);
      this.emit();
    }
  };

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (this.audio && !this.audio.paused) {
        this.pausedByVisibility = true;
        this.cancelFade();
        safeSetAudioVolume(this.audio, 0);
        this.audio.pause();
        this.playing = false;
        this.emit();
      }
      return;
    }

    if (this.pausedByVisibility) {
      this.pausedByVisibility = false;
      if (this.shouldBeAudible() && this.unlocked) {
        this.startPlayback(350);
      }
    }
  };

  private readonly handleUnlockGesture = (event: Event): void => {
    // Let direct clicks on the toggle pill control state without racing pointerdown -> click.
    if (isToggleButtonEvent(event)) return;
    this.disarmUnlockListeners();
    if (!this.shouldBeAudible()) return;
    this.unlocked = true;
    this.startPlayback(LOBBY_BGM_DEFAULT_FADE_MS);
  };

  private armUnlockListeners(includeClick: boolean): void {
    if (typeof window === 'undefined') return;
    if (this.unlockListenersArmed && this.includeClickOnUnlock === includeClick) return;
    this.disarmUnlockListeners();

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', this.handleUnlockGesture, opts);
    window.addEventListener('keydown', this.handleUnlockGesture, opts);
    window.addEventListener('touchstart', this.handleUnlockGesture, opts);
    if (includeClick) {
      window.addEventListener('click', this.handleUnlockGesture, opts);
    }
    this.unlockListenersArmed = true;
    this.includeClickOnUnlock = includeClick;
  }

  private disarmUnlockListeners(): void {
    if (!this.unlockListenersArmed || typeof window === 'undefined') return;
    const opts: AddEventListenerOptions = { capture: true };
    window.removeEventListener('pointerdown', this.handleUnlockGesture, opts);
    window.removeEventListener('keydown', this.handleUnlockGesture, opts);
    window.removeEventListener('touchstart', this.handleUnlockGesture, opts);
    if (this.includeClickOnUnlock) {
      window.removeEventListener('click', this.handleUnlockGesture, opts);
    }
    this.unlockListenersArmed = false;
    this.includeClickOnUnlock = false;
  }

  private cancelFade(): void {
    this.fadeGeneration += 1;
    if (this.fadeRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fadeRafId);
    }
    this.fadeRafId = null;
    if (this.fadeResolver) {
      const resolve = this.fadeResolver;
      this.fadeResolver = null;
      resolve();
    }
  }

  public fadeTo(targetVol: number, durationMs = LOBBY_BGM_DEFAULT_FADE_MS): Promise<void> {
    this.cancelFade();
    const el = this.audio;
    const clampedTarget = clamp01(targetVol);

    if (!el || durationMs <= 0 || typeof requestAnimationFrame !== 'function') {
      if (el) safeSetAudioVolume(el, clampedTarget);
      return Promise.resolve();
    }

    const startVol = clamp01(el.volume);
    if (Math.abs(clampedTarget - startVol) < 0.001) {
      safeSetAudioVolume(el, clampedTarget);
      return Promise.resolve();
    }

    const gen = this.fadeGeneration;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    return new Promise<void>((resolve) => {
      this.fadeResolver = resolve;
      const tick = (now: number) => {
        if (gen !== this.fadeGeneration || this.audio !== el) {
          return;
        }
        const elapsed = Math.max(0, now - startTime);
        const t = Math.min(1, elapsed / durationMs);
        // Smoothstep easing for click-free volume transitions.
        const eased = t * t * (3 - 2 * t);
        safeSetAudioVolume(el, startVol + (clampedTarget - startVol) * eased);

        if (t >= 1) {
          this.fadeRafId = null;
          this.fadeResolver = null;
          resolve();
          return;
        }
        this.fadeRafId = requestAnimationFrame(tick);
      };
      this.fadeRafId = requestAnimationFrame(tick);
    });
  }

  private fadeOutAndPause(durationMs = LOBBY_BGM_DEFAULT_FADE_MS): void {
    const el = this.audio;
    this.pausedByVisibility = false;
    if (!el || el.paused) {
      this.cancelFade();
      this.fadingOut = false;
      this.playing = false;
      this.emit();
      return;
    }

    this.fadingOut = true;
    this.playing = false;
    this.emit();

    const expectedFadeGen = this.fadeGeneration + 1;
    void this.fadeTo(0, durationMs).then(() => {
      if (this.fadeGeneration !== expectedFadeGen || !this.fadingOut) return;
      this.fadingOut = false;
      if (this.audio === el && !el.paused) {
        el.pause();
      }
      safeSetAudioVolume(el, 0);
    });
  }

  private findNextPlayableCandidate(el: HTMLAudioElement, fromIndex: number): number {
    for (let i = fromIndex; i < AUDIO_CANDIDATES.length; i += 1) {
      if (isAudioCandidateSupported(el, AUDIO_CANDIDATES[i])) {
        return i;
      }
    }
    return -1;
  }

  private handleCandidateFailure(token: number): void {
    if (token !== this.activeLoadToken || this.handledFailureToken === token) return;
    this.handledFailureToken = token;

    const el = this.audio;
    if (!el) return;

    // If a previously validated source errored transiently, don't loop forever.
    const nextStart =
      this.resolvedCandidateIndex !== null
        ? AUDIO_CANDIDATES.length
        : this.candidateIndex + 1;
    const nextIdx = this.findNextPlayableCandidate(el, nextStart);

    if (nextIdx !== -1 && this.shouldBeAudible()) {
      this.candidateIndex = nextIdx;
      this.startCandidatePlayback(el, nextIdx, LOBBY_BGM_DEFAULT_FADE_MS);
      return;
    }

    // All candidate audio files unavailable (e.g. MP3 not placed on disk yet) — fail silently.
    this.cancelFade();
    this.disarmUnlockListeners();
    this.fadingOut = false;
    this.available = false;
    this.playing = false;
    this.blockedByAutoplay = false;
    this.resolvedCandidateIndex = null;
    try {
      el.pause();
      el.removeAttribute('src');
      el.load();
    } catch {
      // Ignore release errors cleanly.
    }
    this.emit();
  }

  private startPlayback(fadeInMs: number): void {
    if (!this.shouldBeAudible()) return;
    const el = this.ensureAudio();
    if (!el) return;

    this.fadingOut = false;
    this.pausedByVisibility = false;

    const startIdx =
      this.resolvedCandidateIndex !== null
        ? this.resolvedCandidateIndex
        : this.findNextPlayableCandidate(el, this.candidateIndex);

    if (startIdx === -1) {
      this.available = false;
      this.playing = false;
      this.blockedByAutoplay = false;
      this.emit();
      return;
    }

    this.candidateIndex = startIdx;
    this.startCandidatePlayback(el, startIdx, fadeInMs);
  }

  private startCandidatePlayback(
    el: HTMLAudioElement,
    index: number,
    fadeInMs: number
  ): void {
    const spec = AUDIO_CANDIDATES[index];
    if (!spec) return;

    const resolvedUrl = resolveCdnAssetUrl(spec.path);
    const token = ++this.activeLoadToken;

    el.preload = 'auto';
    if (el.getAttribute('src') !== resolvedUrl) {
      el.setAttribute('src', resolvedUrl);
      safeSetAudioVolume(el, 0);
    } else if (el.paused) {
      safeSetAudioVolume(el, 0);
    }

    let playResult: Promise<void> | undefined;
    try {
      playResult = el.play();
    } catch (err) {
      this.handlePlayRejection(err, token);
      return;
    }

    if (!playResult || typeof playResult.then !== 'function') {
      if (!this.shouldBeAudible()) {
        el.pause();
        safeSetAudioVolume(el, 0);
        return;
      }
      this.resolvedCandidateIndex = index;
      this.available = true;
      this.blockedByAutoplay = false;
      this.playing = true;
      this.emit();
      void this.fadeTo(this.targetVolume, fadeInMs);
      return;
    }

    playResult.then(
      () => {
        if (token !== this.activeLoadToken || this.audio !== el) return;
        if (!this.shouldBeAudible()) {
          this.fadingOut = false;
          el.pause();
          safeSetAudioVolume(el, 0);
          this.playing = false;
          this.emit();
          return;
        }
        this.resolvedCandidateIndex = index;
        this.available = true;
        this.blockedByAutoplay = false;
        this.playing = true;
        this.fadingOut = false;
        this.emit();
        void this.fadeTo(this.targetVolume, fadeInMs);
      },
      (err: unknown) => {
        this.handlePlayRejection(err, token);
      }
    );
  }

  private handlePlayRejection(err: unknown, token: number): void {
    if (token !== this.activeLoadToken) return;
    const name = getErrorName(err);

    // AbortError happens naturally when pausing/switching screens during initial load.
    if (name === 'AbortError') {
      this.playing = false;
      this.emit();
      return;
    }

    // Browser autoplay policy rejected play() — wait silently for a qualifying user gesture.
    if (name === 'NotAllowedError') {
      this.unlocked = false;
      this.playing = false;
      if (this.shouldBeAudible()) {
        this.blockedByAutoplay = true;
        this.armUnlockListeners(true);
      } else {
        this.blockedByAutoplay = false;
      }
      this.emit();
      return;
    }

    // NotSupportedError / network / decode failure — try next fallback container quietly.
    this.handleCandidateFailure(token);
  }

  public setScreenActive(isHomeOrLobby: boolean): void {
    const next = Boolean(isHomeOrLobby);
    if (next === this.screenActive) return;
    this.screenActive = next;

    if (!next) {
      this.disarmUnlockListeners();
      this.blockedByAutoplay = false;
      this.fadeOutAndPause(LOBBY_BGM_DEFAULT_FADE_MS);
      return;
    }

    if (!this.enabled || !this.available || this.globalMuted || this.targetVolume <= 0.001) {
      this.blockedByAutoplay = false;
      this.emit();
      return;
    }

    if (this.unlocked || hasBrowserUserActivation()) {
      this.unlocked = true;
      this.startPlayback(LOBBY_BGM_DEFAULT_FADE_MS);
    } else {
      // Keep preload="none" and defer all network bytes until first user gesture (0 KB initial load).
      this.blockedByAutoplay = true;
      this.armUnlockListeners(false);
      this.emit();
    }
  }

  public setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next === this.enabled) return;
    this.enabled = next;
    writePersistedEnabled(next);

    if (!next) {
      this.disarmUnlockListeners();
      this.blockedByAutoplay = false;
      this.fadeOutAndPause(340);
      return;
    }

    if (!this.available) {
      this.candidateIndex = 0;
      this.resolvedCandidateIndex = null;
      this.available = true;
    }

    if (this.globalMuted) {
      this.syncingSettings = true;
      try {
        updateSettings({ audio: { muted: false } });
      } finally {
        this.syncingSettings = false;
      }
    }

    if (this.screenActive && this.shouldBeAudible()) {
      if (this.unlocked || hasBrowserUserActivation()) {
        this.unlocked = true;
        this.startPlayback(LOBBY_BGM_DEFAULT_FADE_MS);
      } else {
        this.blockedByAutoplay = true;
        this.armUnlockListeners(false);
        this.emit();
      }
    } else {
      this.emit();
    }
  }

  public unlockAndPlay(): void {
    this.unlocked = true;
    this.disarmUnlockListeners();
    if (!this.enabled) {
      this.enabled = true;
      writePersistedEnabled(true);
    }
    if (!this.available) {
      this.candidateIndex = 0;
      this.resolvedCandidateIndex = null;
      this.available = true;
    }
    if (this.globalMuted) {
      this.syncingSettings = true;
      try {
        updateSettings({ audio: { muted: false } });
      } finally {
        this.syncingSettings = false;
      }
    }
    if (this.shouldBeAudible()) {
      this.startPlayback(LOBBY_BGM_DEFAULT_FADE_MS);
    } else {
      this.emit();
    }
  }

  /**
   * User-facing toggle action wired to `LobbyMusicToggle`.
   * If BGM is enabled but waiting for autoplay unlock (or silenced by global mute),
   * the first click starts music instead of immediately disabling it.
   */
  public toggle(): void {
    if (!this.available) {
      this.unlockAndPlay();
      return;
    }
    if (
      this.enabled &&
      !this.playing &&
      this.screenActive &&
      (this.blockedByAutoplay || this.globalMuted)
    ) {
      this.unlockAndPlay();
      return;
    }
    if (!this.enabled) {
      this.unlocked = true;
      this.setEnabled(true);
      return;
    }
    this.setEnabled(false);
  }

  public destroy(): void {
    this.cancelFade();
    this.disarmUnlockListeners();
    if (this.unsubscribeSettings) {
      this.unsubscribeSettings();
      this.unsubscribeSettings = null;
    }
    if (this.visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    if (this.audio) {
      this.audio.removeEventListener('error', this.handleAudioError);
      this.audio.removeEventListener('pause', this.handleAudioPause);
      this.audio.removeEventListener('playing', this.handleAudioPlaying);
      try {
        this.audio.pause();
        this.audio.removeAttribute('src');
        this.audio.load();
      } catch {
        // Ignore cleanup errors.
      }
      this.audio = null;
    }
    this.listeners.clear();
  }
}

export const lobbyMusicController = new LobbyMusicController();

export function useLobbyMusic(): LobbyMusicState {
  const [state, setState] = useState<LobbyMusicState>(() => lobbyMusicController.getState());
  useEffect(() => {
    setState(lobbyMusicController.getState());
    return lobbyMusicController.subscribe(setState);
  }, []);
  return state;
}
