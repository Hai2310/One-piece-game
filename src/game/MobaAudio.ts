/**
 * Map music, announcer stingers and SFX for the 5v5 MOBA.
 * Original composition only. Everything is derived by diffing successive HUD
 * snapshots on the React side; nothing here plays outside a Rift match.
 */
import { useEffect, useState } from 'react';
import type { MobaEventNetPayload, MobaHeroNetState } from '../../shared/protocol';
import { getAppLanguage } from '../i18n';
import { getSettings, subscribeSettings, updateSettings } from './GameSettings';
import type { HudSnapshot, MobaRiftHudSnapshot } from './types';
import type { MobaMapThemeId } from '../../shared/combatConstants';
import { disconnectAll, sharedAudio } from './audioCore';
import { ANNOUNCER_CLIPS } from './announcerClips';

const MUSIC_KEY = 'gld_moba_bgm_enabled';
const FIGHT_RADIUS = 16;
const HIT_RADIUS = 8;

// ---------------------------------------------------------------------------
// Recorded music + stingers (public/assets/audio). Procedural audio stays as the
// fallback while files load, or if they are missing / fail to decode.
// ---------------------------------------------------------------------------
const AUDIO_BASE = '/assets/audio/';
const MAP_BGM: Record<MobaMapThemeId, string> = {
  grandline_classic: 'grandline',
  wano_onigashima: 'wano',
  marineford_bay: 'marineford',
  dressrosa_colosseum: 'dressrosa',
  egghead_future: 'egghead',
  elbaf_yggdrasil: 'elbaf',
};
type StingName = 'sting_victory' | 'sting_defeat' | 'sting_matchstart' | 'sting_boss' | 'sting_ultimate';
const STING_NAMES: StingName[] = ['sting_victory', 'sting_defeat', 'sting_matchstart', 'sting_boss', 'sting_ultimate'];
const rawAudioCache = new Map<string, Promise<ArrayBuffer | null>>();
function fetchAudioBytes(name: string): Promise<ArrayBuffer | null> {
  let p = rawAudioCache.get(name);
  if (!p) {
    p = fetch(name.startsWith('bgm_') ? AUDIO_BASE+'revel/'+name.slice(4)+'.mp3' : AUDIO_BASE+name+'.ogg')
      .then((r) => {
        const type = r.headers.get('content-type') ?? '';
        return r.ok && !type.includes('text/html') ? r.arrayBuffer() : null;
      })
      .catch(() => null);
    rawAudioCache.set(name, p);
    void p.then(bytes => { if (!bytes) rawAudioCache.delete(name); });
  }
  return p;
}

// ---------------------------------------------------------------------------
// Original 8-bar battle theme in D minor
// ---------------------------------------------------------------------------
const CHORDS: Array<[root: number, third: number]> = [
  [38, 3], [34, 4], [36, 4], [33, 4], [38, 3], [41, 4], [43, 3], [33, 4],
];
/** Per bar: [16th step, MIDI note, length in steps] */
const MELODY: Array<Array<[number, number, number]>> = [
  [[0, 74, 3], [3, 77, 3], [6, 81, 4], [10, 79, 2], [12, 77, 4]],
  [[0, 74, 6], [6, 77, 2], [8, 79, 2], [10, 77, 2], [12, 74, 4]],
  [[0, 76, 3], [3, 79, 3], [6, 84, 6], [12, 82, 2], [14, 81, 2]],
  [[0, 81, 4], [4, 79, 2], [6, 76, 2], [8, 73, 4], [12, 76, 2], [14, 81, 2]],
  [[0, 86, 6], [6, 84, 2], [8, 81, 4], [12, 77, 4]],
  [[0, 84, 3], [3, 81, 3], [6, 77, 2], [8, 81, 4], [12, 84, 4]],
  [[0, 86, 4], [4, 82, 4], [8, 79, 2], [10, 81, 2], [12, 82, 4]],
  [[0, 81, 2], [2, 85, 2], [4, 88, 8], [12, 85, 2], [14, 81, 2]],
];


// ---------------------------------------------------------------------------
// Per-map original scores (each map has its own culture, tempo and band).
// Chords: [bass root midi, chord intervals]; melody per bar: [16th step, midi, length in steps].
// ---------------------------------------------------------------------------
type ScoreStyle = 'classic' | 'wano' | 'marine' | 'flamenco' | 'synth' | 'viking';
interface MapScore {
  style: ScoreStyle;
  /** BPM at calm / fight / intense. */
  bpm: [number, number, number];
  chords: Array<[number, number[]]>;
  melody: Array<Array<[number, number, number]>>;
}

const SCORES: Record<MobaMapThemeId, MapScore> = {
  grandline_classic: {
    style: 'classic',
    bpm: [148, 148, 160],
    chords: CHORDS.map(([r, t]) => [r, [0, t, 7]]),
    melody: MELODY,
  },
  // Wano: miyako-bushi scale (D Eb G A Bb), koto, shakuhachi, taiko.
  wano_onigashima: {
    style: 'wano',
    bpm: [126, 138, 150],
    chords: [[38, [0, 7, 12]], [39, [0, 7]], [43, [0, 3, 7]], [38, [0, 7]], [34, [0, 4, 7]], [33, [0, 7]], [38, [0, 7]], [39, [0, 7]]],
    melody: [
      [[0, 74, 6], [6, 75, 2], [8, 74, 4], [12, 70, 4]],
      [[0, 69, 8], [8, 67, 4], [12, 69, 4]],
      [[0, 70, 4], [4, 74, 4], [8, 79, 6], [14, 75, 2]],
      [[0, 74, 12], [12, 70, 4]],
      [[0, 81, 4], [4, 79, 4], [8, 75, 4], [12, 74, 4]],
      [[0, 70, 6], [6, 69, 2], [8, 67, 8]],
      [[0, 62, 4], [4, 63, 4], [8, 67, 4], [12, 69, 4]],
      [[0, 70, 4], [4, 69, 4], [8, 74, 8]],
    ],
  },
  // Marineford: E minor military march, trumpets and snare rolls.
  marineford_bay: {
    style: 'marine',
    bpm: [132, 140, 156],
    chords: [[40, [0, 3, 7]], [36, [0, 4, 7]], [43, [0, 4, 7]], [38, [0, 4, 7]], [40, [0, 3, 7]], [45, [0, 3, 7]], [47, [0, 4, 7]], [40, [0, 3, 7]]],
    melody: [
      [[0, 76, 3], [3, 76, 1], [4, 79, 4], [8, 83, 6], [14, 81, 2]],
      [[0, 79, 4], [4, 76, 4], [8, 72, 6], [14, 74, 2]],
      [[0, 74, 3], [3, 74, 1], [4, 79, 4], [8, 83, 4], [12, 86, 4]],
      [[0, 81, 8], [8, 78, 4], [12, 74, 4]],
      [[0, 76, 3], [3, 76, 1], [4, 79, 4], [8, 88, 6], [14, 86, 2]],
      [[0, 84, 4], [4, 81, 4], [8, 76, 4], [12, 81, 4]],
      [[0, 83, 6], [6, 81, 2], [8, 78, 4], [12, 75, 4]],
      [[0, 76, 12], [12, 71, 4]],
    ],
  },
  // Dressrosa: flamenco (A Phrygian dominant), strummed guitar, palmas, castanets.
  dressrosa_colosseum: {
    style: 'flamenco',
    bpm: [144, 152, 168],
    chords: [[45, [0, 3, 7]], [43, [0, 4, 7]], [41, [0, 4, 7]], [40, [0, 4, 7]], [45, [0, 3, 7]], [38, [0, 3, 7]], [41, [0, 4, 7]], [40, [0, 4, 7]]],
    melody: [
      [[0, 76, 2], [2, 77, 2], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 69, 4]],
      [[0, 71, 2], [2, 72, 2], [4, 74, 4], [8, 71, 4], [12, 67, 4]],
      [[0, 69, 2], [2, 72, 2], [4, 77, 4], [8, 76, 2], [10, 74, 2], [12, 72, 4]],
      [[0, 71, 2], [2, 68, 2], [4, 71, 2], [6, 74, 2], [8, 76, 8]],
      [[0, 81, 2], [2, 82, 2], [4, 81, 2], [6, 79, 2], [8, 77, 4], [12, 76, 4]],
      [[0, 74, 4], [4, 77, 4], [8, 81, 4], [12, 77, 4]],
      [[0, 76, 2], [2, 77, 2], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 71, 2], [12, 69, 4]],
      [[0, 68, 4], [4, 71, 4], [8, 76, 8]],
    ],
  },
  // Egghead: C minor synthwave, arps, four-on-the-floor, side-chained pad.
  egghead_future: {
    style: 'synth',
    bpm: [124, 128, 140],
    chords: [[36, [0, 3, 7, 10]], [32, [0, 4, 7, 11]], [39, [0, 4, 7, 11]], [34, [0, 4, 7]], [36, [0, 3, 7, 10]], [32, [0, 4, 7, 11]], [39, [0, 4, 7]], [43, [0, 4, 7]]],
    melody: [
      [[0, 72, 2], [2, 75, 2], [4, 79, 2], [6, 84, 4], [10, 82, 2], [12, 79, 4]],
      [[0, 80, 6], [6, 79, 2], [8, 75, 4], [12, 72, 4]],
      [[0, 75, 2], [2, 79, 2], [4, 82, 2], [6, 87, 4], [10, 86, 2], [12, 82, 4]],
      [[0, 82, 8], [8, 79, 4], [12, 77, 4]],
      [[0, 84, 4], [4, 87, 4], [8, 91, 4], [12, 87, 4]],
      [[0, 84, 6], [6, 80, 2], [8, 79, 8]],
      [[0, 82, 4], [4, 79, 4], [8, 75, 4], [12, 77, 4]],
      [[0, 79, 4], [4, 75, 4], [8, 74, 8]],
    ],
  },
  // Elbaf: D dorian saga, war horns, giant choir, war drums.
  elbaf_yggdrasil: {
    style: 'viking',
    bpm: [108, 116, 128],
    chords: [[38, [0, 3, 7]], [36, [0, 4, 7]], [38, [0, 3, 7]], [33, [0, 3, 7]], [34, [0, 4, 7]], [36, [0, 4, 7]], [38, [0, 3, 7]], [33, [0, 4, 7]]],
    melody: [
      [[0, 62, 8], [8, 65, 4], [12, 69, 4]],
      [[0, 67, 8], [8, 64, 8]],
      [[0, 69, 6], [6, 71, 2], [8, 72, 4], [12, 71, 4]],
      [[0, 69, 16]],
      [[0, 74, 8], [8, 72, 4], [12, 70, 4]],
      [[0, 72, 8], [8, 67, 8]],
      [[0, 69, 4], [4, 65, 4], [8, 67, 4], [12, 64, 4]],
      [[0, 61, 8], [8, 64, 8]],
    ],
  },
};

const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const nowMs = (): number => performance.now();

function readMusicEnabled(): boolean {
  try {
    return window.localStorage.getItem(MUSIC_KEY) !== '0';
  } catch {
    return true;
  }
}

interface ToneOpts {
  type?: OscillatorType;
  gain?: number;
  /** Glide target frequency */
  to?: number;
  attack?: number;
  bus?: AudioNode;
}

interface NoiseOpts {
  type?: BiquadFilterType;
  freq?: number;
  to?: number;
  q?: number;
  gain?: number;
  attack?: number;
  bus?: AudioNode;
}

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  comp: DynamicsCompressorNode;
  sfx: GainNode;
  /** Ducked lightly under hero skill calls. */
  sfxDuck: GainNode;
  music: GainNode;
  duck: GainNode;
  /** Ducked while the announcer speaks. */
  talk: GainNode;
  filter: BiquadFilterNode;
  noise: AudioBuffer;
}

interface Session {
  roomCode: string;
  mapTheme: MobaMapThemeId;
  score: MapScore;
  elapsed: number;
  ended: boolean;
  startPending: boolean;
  seenEvents: Set<string>;
  seenPings: Set<string>;
  seenMinions: Set<number>;
  towerHp: Map<string, number>;
  towerAlive: Map<string, boolean>;
  minionHp: Map<number, number>;
  monsterHp: Map<string, number>;
  heroHp: Map<string, number>;
  heroHurtAt: Map<string, number>;
  self: MobaHeroNetState | null;
  lastWaveElapsed: number;
  wavesAnnounced: number;
  lowHpArmed: boolean;
  lowHpAt: number;
  baseAlarmAt: number;
  baseHitUntil: number;
  fightUntil: number;
  teamFightUntil: number;
  attackingUntil: number;
  minionHitAt: number;
  towerHitAt: number;
}

class MobaAudioController {
  private graph: Graph | null = null;
  private session: Session | null = null;
  private scheduler: number | null = null;
  private closeTimer: number | null = null;
  private unsubscribe: (() => void) | null = null;
  private nextStepTime = 0;
  private step = 0;
  private intensity = 0;
  private barIntensity = 0;
  private paused = false;
  private dead = false;
  private recallNodes: GainNode | null = null;
  private musicEnabled = true;
  private listeners = new Set<(on: boolean) => void>();
  private speechPriority = 0;
  private samples = new Map<string, AudioBuffer>();
  private drumShelf: BiquadFilterNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmSrc: AudioBufferSourceNode | null = null;
  private bgmPlaying = false;
  private lastUltStingAt = 0;
  /** Announcer voice per language prefix; cleared when the browser's voice list changes. */
  private voicePick = new Map<string, SpeechSynthesisVoice | null>();
  private talkId = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      this.musicEnabled = readMusicEnabled();
      // Chrome fills the voice list asynchronously; pick again once it changes.
      window.speechSynthesis?.addEventListener?.('voiceschanged', () => this.voicePick.clear());
    }
  }

  // ----- public ------------------------------------------------------------

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  setMusicEnabled(on: boolean): void {
    this.musicEnabled = on;
    try {
      window.localStorage.setItem(MUSIC_KEY, on ? '1' : '0');
    } catch {
      /* private mode */
    }
    this.applyVolumes();
    this.listeners.forEach((cb) => cb(on));
  }

  subscribeMusic(cb: (on: boolean) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  /** Feed every HUD snapshot here. Passing a non-MOBA snapshot tears everything down. */
  update(hud: HudSnapshot | null): void {
    const rift = hud?.mobaRift;
    if (!hud || !rift?.active || hud.phase === 'title') {
      this.stop();
      return;
    }

    let s = this.session;
    if (
      s &&
      (s.roomCode !== rift.roomCode ||
        rift.elapsedSec < s.elapsed - 5 ||
        (s.ended && hud.phase === 'playing' && hud.winnerSlot === null))
    ) {
      this.stop();
      s = null;
    }
    if (!s) {
      if (hud.phase === 'gameover' || hud.winnerSlot !== null) return;
      this.start(rift);
      return;
    }
    s.elapsed = rift.elapsedSec;
    if (s.ended) return;

    if (hud.winnerSlot !== null || hud.phase === 'gameover') {
      this.finish(s, hud.winnerSlot);
      return;
    }

    const paused = hud.phase === 'paused';
    if (paused !== this.paused) {
      this.paused = paused;
      this.applyVolumes();
    }

    if (s.startPending && rift.elapsedSec > 10) s.startPending = false;
    if (s.startPending && this.running()) {
      s.startPending = false;
      this.stingMatchStart();
    }

    this.diff(s, rift);
  }

  stop(): void {
    if (!this.session && !this.graph) return;
    this.session = null;
    this.stopScheduler();
    this.teardownAudio();
  }

  // ----- lifecycle ---------------------------------------------------------

  private start(rift: MobaRiftHudSnapshot): void {
    this.teardownAudio();
    const s: Session = {
      roomCode: rift.roomCode,
      mapTheme: rift.mapTheme,
      score: SCORES[rift.mapTheme] ?? SCORES.grandline_classic,
      elapsed: rift.elapsedSec,
      ended: false,
      startPending: rift.elapsedSec < 8,
      seenEvents: new Set(rift.recentEvents.map((e) => e.id)),
      seenPings: new Set(rift.pings.map((p) => p.id)),
      seenMinions: new Set(rift.minions.map((m) => m.id)),
      towerHp: new Map(rift.towers.map((t) => [t.id, t.hp])),
      towerAlive: new Map(rift.towers.map((t) => [t.id, t.alive])),
      minionHp: new Map(rift.minions.map((m) => [m.id, m.hp])),
      monsterHp: new Map(rift.monsters.map((m) => [m.id, m.hp])),
      heroHp: new Map(rift.heroes.map((h) => [h.uid, h.hp])),
      heroHurtAt: new Map(),
      self: null,
      lastWaveElapsed: rift.minions.length ? rift.elapsedSec : -999,
      wavesAnnounced: rift.minions.length ? 1 : 0,
      lowHpArmed: true,
      lowHpAt: -1e9,
      baseAlarmAt: -1e9,
      baseHitUntil: 0,
      fightUntil: 0,
      teamFightUntil: 0,
      attackingUntil: 0,
      minionHitAt: 0,
      towerHitAt: 0,
    };
    this.session = s;
    this.intensity = 0;
    this.barIntensity = 0;
    this.paused = false;
    this.dead = false;
    this.createAudio();
  }

  private createAudio(): void {
    if (typeof window === 'undefined') return;
    // Shared with SoundManager: one context, summed before one final limiter, so the rift score
    // and the combat mix can no longer clip each other at the OS mixer.
    const core = sharedAudio.acquire();
    if (!core) return;
    const ctx = core.ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    const master = ctx.createGain();
    const sfx = ctx.createGain();
    const sfxDuck = ctx.createGain();
    const music = ctx.createGain();
    const duck = ctx.createGain();
    const talk = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 16000;
    filter.connect(duck).connect(talk).connect(music).connect(master);
    sfx.connect(sfxDuck).connect(master);
    master.connect(comp).connect(core.input);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const graph: Graph = { ctx, master, comp, sfx, sfxDuck, music, duck, talk, filter, noise };
    this.graph = graph;
    window.setTimeout(() => this.preloadAnnouncer(), 1500);
    music.gain.value = 0;
    this.applyVolumes();
    this.unsubscribe = subscribeSettings(() => this.applyVolumes());

    window.addEventListener('gld-audio-duck', this.onDuck as EventListener);
    window.addEventListener('pointerdown', this.resume, true);
    window.addEventListener('keydown', this.resume, true);
    window.addEventListener('touchstart', this.resume, true);
    this.resume();

    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.15;
    this.scheduler = window.setInterval(this.pump, 40);
    void this.loadSamples(graph, this.session?.mapTheme ?? 'grandline_classic');
  }

  /** Decode the map's soundtrack and the stingers; the soundtrack takes over from the synth score. */
  private async loadSamples(g: Graph, theme: MobaMapThemeId): Promise<void> {
    const decode = async (name: string): Promise<AudioBuffer | null> => {
      const bytes = await fetchAudioBytes(name);
      if (!bytes) return null;
      try {
        return await g.ctx.decodeAudioData(bytes.slice(0));
      } catch {
        return null;
      }
    };
    // The context outlives a match now, so staleness is checked on the graph, not the context.
    const themeId = MAP_BGM[theme] ?? 'grandline';
    // Match-start cues should not wait for the entire music download.
    for (const name of STING_NAMES) {
      void decode(name).then(buf => {
        if (buf && this.graph === g) this.samples.set(name, buf);
      });
    }
    let bgm = await decode('bgm_clash_'+themeId);
    if (!bgm && this.graph === g) bgm = await decode('bgm_voyage_'+themeId);
    if (bgm && this.graph === g) this.startBgm(bgm);
  }

  private startBgm(buf: AudioBuffer): void {
    const g = this.graph;
    if (!g || this.bgmPlaying) return;
    const src = g.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = g.ctx.createGain();
    gain.gain.value = 0;
    const shelf = g.ctx.createBiquadFilter();
    shelf.type = 'lowshelf';
    shelf.frequency.value = 145;
    shelf.gain.value = this.barIntensity - 1;
    this.drumShelf = shelf;
    src.connect(shelf).connect(gain).connect(g.filter);
    const t = g.ctx.currentTime + 0.05;
    src.start(t);
    gain.gain.setTargetAtTime(this.bgmLevel(), t, 0.9);
    this.bgmGain = gain;
    this.bgmSrc = src;
    this.bgmPlaying = true;
  }

  /** Recorded music rides the fight intensity a little. */
  private bgmLevel(): number {
    return [0.8, 0.92, 1][Math.max(0, Math.min(2, this.barIntensity))];
  }

  private playSample(name: StingName, gain = 0.9): boolean {
    const g = this.graph;
    const buf = this.samples.get(name);
    if (!g || !buf || !this.running()) return false;
    const src = g.ctx.createBufferSource();
    src.buffer = buf;
    const vol = g.ctx.createGain();
    vol.gain.value = gain;
    src.connect(vol).connect(g.sfx);
    src.start(g.ctx.currentTime + 0.01);
    return true;
  }

  /** Ultimates / transformations from the combat engine duck the soundtrack briefly. */
  private onDuck = (ev: CustomEvent<{ depth?: number; sec?: number; ult?: boolean; voice?: boolean }>): void => {
    const g = this.graph;
    if (!g || g.ctx.state !== 'running') return;
    if (ev.detail?.ult) {
      const nowT = g.ctx.currentTime;
      if (nowT - this.lastUltStingAt > 3) {
        this.lastUltStingAt = nowT;
        this.playSample('sting_ultimate', 0.5);
      }
    }
    const depth = Math.max(0, Math.min(0.8, ev.detail?.depth ?? 0.45));
    const sec = Math.max(0.2, Math.min(3, ev.detail?.sec ?? 0.8));
    const t = g.ctx.currentTime;
    g.duck.gain.cancelScheduledValues(t);
    g.duck.gain.setTargetAtTime(1 - depth, t, 0.03);
    g.duck.gain.setTargetAtTime(1, t + sec, 0.3);
    if (ev.detail?.voice) {
      // Hero skill call: stingers and map SFX step back -2.5 dB so the call reads.
      g.sfxDuck.gain.cancelScheduledValues(t);
      g.sfxDuck.gain.setTargetAtTime(0.75, t, 0.03);
      g.sfxDuck.gain.setTargetAtTime(1, t + sec, 0.2);
    }
  };

  private resume = (): void => {
    const ctx = this.graph?.ctx;
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  };

  private stopScheduler(): void {
    if (this.scheduler !== null) {
      window.clearInterval(this.scheduler);
      this.scheduler = null;
    }
  }

  private teardownAudio(): void {
    this.stopScheduler();
    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.recallNodes = null;
    this.samples.clear();
    const bgmSrc = this.bgmSrc;
    this.drumShelf = null;
    this.bgmGain = null;
    this.bgmSrc = null;
    this.bgmPlaying = false;
    const g = this.graph;
    this.graph = null;
    if (!g) return;
    window.removeEventListener('gld-audio-duck', this.onDuck as EventListener);
    this.padBus = null;
    window.removeEventListener('pointerdown', this.resume, true);
    window.removeEventListener('keydown', this.resume, true);
    window.removeEventListener('touchstart', this.resume, true);
    window.speechSynthesis?.cancel();
    this.speechPriority = 0;
    const t = g.ctx.currentTime;
    g.master.gain.setTargetAtTime(0, t, 0.04);
    // The shared context is never closed: stop the looping score, unplug the graph, release.
    try {
      bgmSrc?.stop(t + 0.3);
    } catch {
      /* already stopped */
    }
    window.setTimeout(() => {
      disconnectAll([g.master, g.comp, g.sfxDuck, g.sfx, g.music, g.talk, g.duck, g.filter]);
      sharedAudio.release();
    }, 320);
  }

  private finish(s: Session, winnerSlot: 1 | 2 | null): void {
    s.ended = true;
    this.stopScheduler();
    this.cancelRecall();
    const g = this.graph;
    if (!g) return;
    g.duck.gain.setTargetAtTime(0, g.ctx.currentTime, 0.12);
    if (winnerSlot === 1) this.stingVictory();
    else if (winnerSlot === 2) this.stingDefeat();
    this.closeTimer = window.setTimeout(() => {
      this.closeTimer = null;
      this.teardownAudio();
    }, 13000);
  }

  private applyVolumes(): void {
    const g = this.graph;
    if (!g) return;
    const a = getSettings().audio;
    const t = g.ctx.currentTime;
    g.master.gain.setTargetAtTime(a.muted ? 0 : clamp01(a.master), t, 0.03);
    g.sfx.gain.setTargetAtTime(clamp01(a.sfx), t, 0.03);
    const music = this.musicEnabled ? clamp01(a.music) * (this.paused ? 0.2 : 0.55) : 0;
    g.music.gain.setTargetAtTime(music, t, 0.2);
    if (a.muted) window.speechSynthesis?.cancel();
  }

  private running(): boolean {
    return !!this.graph && this.graph.ctx.state === 'running' && !getSettings().audio.muted;
  }

  // ----- snapshot diffing --------------------------------------------------

  private diff(s: Session, rift: MobaRiftHudSnapshot): void {
    const t = nowMs();
    const team = rift.localTeam;
    const self = rift.heroes.find((h) => h.uid === rift.localUid) ?? null;
    const prev = s.self;

    this.diffEvents(s, rift);
    this.diffSelf(s, prev, self, t);

    // Minion waves (own team minions are never hidden by fog)
    let spawned = false;
    for (const m of rift.minions) {
      if (!s.seenMinions.has(m.id)) {
        s.seenMinions.add(m.id);
        if (m.team === team && m.kind !== 'mini_kraken') spawned = true;
      }
    }
    if (spawned && rift.elapsedSec - s.lastWaveElapsed > 20) {
      s.lastWaveElapsed = rift.elapsedSec;
      this.stingWave(s.wavesAnnounced++ === 0);
    }

    // Hits on minions / monsters / towers close to the local hero
    const swinging = !!self && self.alive && t < s.attackingUntil;
    const near = (x: number, z: number, r: number) =>
      !!self && (self.x - x) ** 2 + (self.z - z) ** 2 <= r * r;
    let creepHit = false;
    const minionHp = new Map<number, number>();
    for (const m of rift.minions) {
      const old = s.minionHp.get(m.id);
      if (m.team !== team && old !== undefined && m.hp < old && near(m.x, m.z, HIT_RADIUS)) {
        creepHit = true;
      }
      minionHp.set(m.id, m.hp);
    }
    s.minionHp = minionHp;
    for (const m of rift.monsters) {
      const old = s.monsterHp.get(m.id);
      if (old !== undefined && m.hp < old && near(m.x, m.z, HIT_RADIUS + 2)) creepHit = true;
      s.monsterHp.set(m.id, m.hp);
    }
    if (swinging && creepHit && t - s.minionHitAt > 130) {
      s.minionHitAt = t;
      this.sfxCreepHit();
    }

    for (const tw of rift.towers) {
      const oldHp = s.towerHp.get(tw.id);
      const wasAlive = s.towerAlive.get(tw.id);
      s.towerHp.set(tw.id, tw.hp);
      s.towerAlive.set(tw.id, tw.alive);
      if (wasAlive && !tw.alive && tw.tier !== 'nexus') {
        this.stingTower(tw.team === team);
        continue;
      }
      if (oldHp === undefined || tw.hp >= oldHp) continue;
      if (tw.tier === 'nexus') {
        s.baseHitUntil = t + 7000;
        if (tw.team === team && t - s.baseAlarmAt > 15000) {
          s.baseAlarmAt = t;
          this.stingBaseAlarm();
        }
      }
      if (tw.team !== team && swinging && near(tw.x, tw.z, HIT_RADIUS + 3) && t - s.towerHitAt > 220) {
        s.towerHitAt = t;
        this.sfxTowerHit();
      }
    }

    // Tactical pings
    for (const p of rift.pings) {
      if (s.seenPings.has(p.id)) continue;
      s.seenPings.add(p.id);
      if (p.team === team) this.sfxPing(p.pingType);
    }

    // Combat intensity
    for (const h of rift.heroes) {
      const old = s.heroHp.get(h.uid);
      if (old !== undefined && h.hp < old) s.heroHurtAt.set(h.uid, t);
      s.heroHp.set(h.uid, h.hp);
    }
    if (self) {
      const hurt = rift.heroes.filter(
        (h) =>
          t - (s.heroHurtAt.get(h.uid) ?? -1e9) < 3000 &&
          (self.x - h.x) ** 2 + (self.z - h.z) ** 2 <= FIGHT_RADIUS ** 2
      );
      if (hurt.length > 0) s.fightUntil = t + 5000;
    }
    const hurtAnywhere = rift.heroes.filter((h) => t - (s.heroHurtAt.get(h.uid) ?? -1e9) < 3000);
    if (hurtAnywhere.length >= 3 && new Set(hurtAnywhere.map((h) => h.team)).size === 2) {
      s.teamFightUntil = t + 6000;
    }
    const lowHp = !!self && self.alive && self.hp / Math.max(1, self.maxHp) < 0.3;
    this.intensity =
      lowHp || t < s.teamFightUntil || t < s.baseHitUntil ? 2 : t < s.fightUntil ? 1 : 0;
  }

  private diffSelf(
    s: Session,
    prev: MobaHeroNetState | null,
    self: MobaHeroNetState | null,
    t: number
  ): void {
    s.self = self ? { ...self, items: [...self.items], buffs: [...self.buffs] } : null;
    if (!self) return;

    if (this.dead !== !self.alive) {
      this.dead = !self.alive;
      const g = this.graph;
      // Muffle the soundtrack while waiting to respawn
      g?.filter.frequency.setTargetAtTime(this.dead ? 700 : 16000, g.ctx.currentTime, 0.25);
    }
    if (/attack|skill|ultimate|charge/.test(self.state)) s.attackingUntil = t + 900;

    const ratio = self.hp / Math.max(1, self.maxHp);
    if (self.alive && ratio < 0.3 && s.lowHpArmed && t - s.lowHpAt > 10000) {
      s.lowHpArmed = false;
      s.lowHpAt = t;
      this.stingLowHp();
    } else if (ratio > 0.45) {
      s.lowHpArmed = true;
    }

    if (!prev) return;
    if (!prev.alive && self.alive) this.stingRespawn();
    if (self.level > prev.level) this.sfxLevelUp();

    const owned = [...prev.items];
    const bought = self.items.some((id) => {
      const i = owned.indexOf(id);
      if (i < 0) return !!id;
      owned.splice(i, 1);
      return false;
    });
    if (bought) this.sfxPurchase();

    if (self.buffs.some((b) => !prev.buffs.some((p) => p.id === b.id))) this.sfxBuff();

    if (
      self.summonerSpellId === prev.summonerSpellId &&
      (prev.summonerCooldownSec ?? 0) <= 0.5 &&
      (self.summonerCooldownSec ?? 0) > 2
    ) {
      this.sfxSummoner(self.summonerSpellId ?? 'flash');
    }

    if (!prev.recalling && self.recalling) {
      this.sfxRecallStart(Math.max(1, self.recallRemainingSec || 6));
    } else if (prev.recalling && !self.recalling) {
      this.cancelRecall();
      if (self.alive && prev.recallRemainingSec < 0.8) this.sfxRecallArrive();
    }
  }

  private diffEvents(s: Session, rift: MobaRiftHudSnapshot): void {
    for (const ev of rift.recentEvents) {
      if (s.seenEvents.has(ev.id)) continue;
      s.seenEvents.add(ev.id);
      if (ev.kind === 'hero_kill') this.onHeroKill(ev, rift);
      else if (ev.kind === 'monster_slain') this.stingBossTaken(ev.team === rift.localTeam);
      else if (ev.kind === 'boss_evolved') this.stingBossEvolved();
      else if (ev.kind === 'kraken_vanguard_spawn') this.stingWave(false);
    }
  }

  private onHeroKill(ev: MobaEventNetPayload, rift: MobaRiftHudSnapshot): void {
    const ally = ev.team === rift.localTeam;
    const iDied = ev.targetUid === rift.localUid;
    const iKilled = ev.actorUid === rift.localUid;
    const multi = Math.min(3, ev.multiKill ?? 1);

    if (iDied) {
      this.cancelRecall();
      this.stingSlain(true);
      if (ev.isFirstBlood) this.say('Chiến công đầu!', 'First blood!', 3);
      else this.say('Bạn đã bị hạ gục', 'You have been slain', 2);
    } else if (ev.isFirstBlood) {
      this.stingFirstBlood();
    } else if (multi >= 2) {
      this.stingKill(multi, ally);
    } else if (ally) {
      this.stingKill(1, true);
      if (iKilled) this.say('Hạ gục!', 'Enemy slain!', 2);
    } else {
      this.stingSlain(false);
      this.say('Đồng đội bị hạ gục', 'Ally slain', 1);
    }
    // Classic callouts for everyone: Penta > Ace > Quadra > Triple > Double > streak ladder.
    const m = Math.min(5, ev.multiKill ?? 1);
    const st = ev.killStreak ?? 0;
    const call: [string, string] | null =
      m >= 5 ? ['Penta Kill!', 'Penta Kill!'] :
      ev.teamWipe ? (ally ? ['Quét sạch đội địch!', 'Ace! Enemy team wiped!'] : ['Đội ta bị quét sạch!', 'Ace! Your team was wiped!']) :
      m === 4 ? ['Quadra Kill!', 'Quadra Kill!'] :
      m === 3 ? ['Triple Kill!', 'Triple Kill!'] :
      m === 2 ? ['Double Kill!', 'Double Kill!'] :
      ev.isFirstBlood || ev.isShutdown ? null :
      st >= 9 ? ['Huyền thoại!', 'Legendary!'] :
      st === 8 ? ['Thần thánh!', 'Godlike!'] :
      st === 7 ? ['Thống trị!', 'Dominating!'] :
      st === 6 ? ['Mega Kill!', 'Mega Kill!'] :
      st === 5 ? ['Không thể cản phá!', 'Unstoppable!'] :
      st === 4 ? ['Cuồng sát!', 'Rampage!'] :
      st === 3 ? ['Chuỗi hạ gục!', 'Killing spree!'] : null;
    if (call) {
      if (ev.teamWipe) this.stingKill(3, ally);
      this.say(call[0], call[1], m >= 5 || ev.teamWipe ? 4 : 3);
    }
  }

  // ----- music -------------------------------------------------------------

  private pump = (): void => {
    const g = this.graph;
    if (!g || g.ctx.state !== 'running') return;
    const now = g.ctx.currentTime;
    // Background tabs throttle timers to ~1s, so schedule further ahead there
    const ahead = document.hidden ? 1.4 : 0.22;
    if (this.nextStepTime < now) this.nextStepTime = now + 0.05;
    const audible =
      !this.bgmPlaying && this.musicEnabled && getSettings().audio.music > 0 && !getSettings().audio.muted;
    while (this.nextStepTime < now + ahead) {
      if (this.step % 16 === 0) {
        this.barIntensity = this.intensity;
        this.drumShelf?.gain.setTargetAtTime(this.barIntensity - 1, g.ctx.currentTime, .55);
        this.bgmGain?.gain.setTargetAtTime(this.bgmLevel(), g.ctx.currentTime, 1.2);
      }
      if (audible) this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += 60 / this.bpm() / 4;
      this.step = (this.step + 1) % (16 * (this.session?.score.chords.length ?? CHORDS.length));
    }
  };

  private bpm(): number {
    const sc = this.session?.score ?? SCORES.grandline_classic;
    return sc.bpm[Math.max(0, Math.min(2, this.barIntensity))];
  }

  private playStep(step: number, t: number): void {
    const sc = this.session?.score;
    if (!sc || sc.style === 'classic') {
      this.playClassicStep(step, t);
      return;
    }
    const g = this.graph;
    if (!g) return;
    const bus = g.filter;
    const level = this.barIntensity;
    const bar = Math.floor(step / 16) % sc.chords.length;
    const s = step % 16;
    const [root, chord] = sc.chords[bar];
    const stepSec = 60 / this.bpm() / 4;
    const lead = sc.melody[bar] ?? [];
    switch (sc.style) {
      case 'wano': {
        // Taiko pattern; heavier with intensity. Koto arpeggio. Shakuhachi lead.
        if (s === 0 || (level > 0 && (s === 6 || s === 10)) || (level === 2 && s % 4 === 2)) this.taiko(t, s === 0 ? 72 : 96, 0.36 + level * 0.06, bus);
        if (s === 12 || (level === 2 && s === 14)) this.noise(t, 0.05, { type: 'bandpass', freq: 3200, q: 4, gain: 0.12, bus });
        if (s % 2 === 0) {
          const arp = [0, 7, 12, 7, 12 + (chord[2] ?? 7), 12, 7, 12];
          this.pluck(root + 24 + arp[(s / 2) % 8], t, 0.5, level === 0 ? 0.05 : 0.07, bus);
        }
        if (s === 0) this.tone(midiHz(root), t, stepSec * 15, { type: 'triangle', gain: 0.1, attack: 0.08, bus });
        for (const [at, note, len] of lead) if (at === s) this.flute(note, t, len * stepSec, level === 0 ? 0.07 : 0.1, bus);
        break;
      }
      case 'marine': {
        if (s === 0 || s === 8 || (level === 2 && (s === 4 || s === 12))) this.kick(t, bus);
        const roll = level === 2 ? true : level === 1 ? s >= 12 || s % 2 === 0 : s === 4 || s === 12 || s === 14 || s === 15;
        if (roll) this.snare(t, s === 4 || s === 12 ? 0.26 : 0.09, bus);
        if (s === 0 && bar % 4 === 0) this.noise(t, 1.4, { type: 'highpass', freq: 5200, gain: 0.14, bus });
        if (s % 4 === 0) {
          this.tone(midiHz(root), t, stepSec * 3, { type: 'sawtooth', gain: 0.12, bus });
          this.tone(midiHz(root - 12), t, stepSec * 3, { type: 'sine', gain: 0.16, bus });
        }
        if (s === 0 || s === 8) for (const iv of chord) this.brass(root + 24 + iv, t, stepSec * 6, 0.03, bus);
        for (const [at, note, len] of lead) {
          if (at !== s) continue;
          this.brass(note, t, len * stepSec * 0.92, level === 0 ? 0.07 : 0.11, bus);
          if (level > 0) this.brass(note - 7, t, len * stepSec * 0.92, 0.05, bus);
        }
        break;
      }
      case 'flamenco': {
        // Compas accents + castanets + strummed nylon guitar.
        if ([0, 3, 6, 8, 10].includes(s)) this.noise(t, 0.06, { type: 'bandpass', freq: 1400, q: 1.2, gain: [0, 6].includes(s) ? 0.22 : 0.12, bus });
        if (level > 0 && s % 2 === 1) this.noise(t, 0.025, { type: 'highpass', freq: 6000, gain: 0.07, bus });
        if (s === 0 || (level > 0 && s === 8)) this.kick(t, bus);
        if ([0, 3, 6, 8, 11, 14].includes(s)) {
          chord.forEach((iv, k) => this.pluck(root + 12 + iv + (k === 0 ? 0 : 12), t + k * 0.012, 0.45, 0.05, bus));
        }
        if (s % 4 === 0) this.tone(midiHz(root - 12 + 12), t, stepSec * 3, { type: 'triangle', gain: 0.14, bus });
        for (const [at, note, len] of lead) {
          if (at !== s) continue;
          if (level === 0) this.pluck(note, t, len * stepSec + 0.2, 0.09, bus);
          else this.brass(note, t, len * stepSec * 0.92, 0.085, bus);
        }
        break;
      }
      case 'synth': {
        if (s % 4 === 0) {
          this.kick(t, bus);
          this.pumpPad(t, stepSec);
        }
        if (s === 4 || s === 12) this.noise(t, 0.12, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.2, bus });
        if (s % 4 === 2) this.noise(t, 0.06, { type: 'highpass', freq: 8000, gain: 0.08, bus });
        if (s === 0) for (const iv of chord) this.pad(root + 24 + iv, t, stepSec * 16, 0.028, bus);
        if (s % 2 === 0 || level > 0) {
          const tones = chord.concat(chord.map((c) => c + 12));
          this.tone(midiHz(root + 36 + tones[s % tones.length]), t, stepSec * 0.9, { type: 'square', gain: level === 2 ? 0.04 : 0.028, bus });
        }
        if (s % 2 === 0) this.tone(midiHz(root + 12), t, stepSec * 1.6, { type: 'sawtooth', gain: 0.1, bus });
        for (const [at, note, len] of lead) if (at === s && level > 0) this.synthLead(note, t, len * stepSec, 0.07, bus);
        break;
      }
      case 'viking': {
        // War drums, drone, giant choir, horns.
        if (s === 0 || s === 6 || s === 8 || (level > 0 && s === 11) || (level === 2 && s === 14)) this.taiko(t, s === 0 || s === 8 ? 58 : 82, 0.42 + level * 0.05, bus);
        if (level > 0 && (s === 4 || s === 12)) this.noise(t, 0.2, { type: 'lowpass', freq: 1200, gain: 0.2, bus });
        if (s === 0) {
          this.tone(midiHz(root - 12), t, stepSec * 16, { type: 'sawtooth', gain: 0.06, attack: 0.3, bus });
          for (const iv of chord) this.choir(root + 24 + iv, t, stepSec * 16, 0.04, bus);
        }
        for (const [at, note, len] of lead) {
          if (at !== s) continue;
          this.horn(note, t, len * stepSec, level === 0 ? 0.08 : 0.12, bus);
          if (level === 2) this.horn(note - 12, t, len * stepSec, 0.07, bus);
        }
        break;
      }
    }
  }

  private playClassicStep(step: number, t: number): void {
    const g = this.graph;
    if (!g) return;
    const bus = g.filter;
    const level = this.barIntensity;
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const [root, third] = CHORDS[bar];

    // Drums
    if (level === 0 ? s === 0 || s === 8 || s === 11 : s % 4 === 0 || s === 11) this.kick(t, bus);
    if (s === 4 || s === 12) this.snare(t, level === 0 ? 0.16 : 0.3, bus);
    if (level === 2 || s % 2 === 0) {
      this.noise(t, 0.035, { type: 'highpass', freq: 7500, gain: s % 4 === 2 ? 0.1 : 0.05, bus });
    }
    if (level === 2 && (s === 6 || s === 10 || s === 14 || s === 15)) this.taiko(t, s === 15 ? 85 : 105, 0.32, bus);
    if (bar % 4 === 3 && s >= 12) this.taiko(t, 190 - (s - 12) * 28, 0.22 + level * 0.05, bus);
    if (s === 0 && bar % 4 === 0) this.noise(t, 1.1, { type: 'highpass', freq: 4200, gain: 0.12, bus });

    // Driving bass
    const gallop = level === 0 ? s % 2 === 0 : s % 4 !== 1;
    if (gallop) {
      const note = root + (s === 14 ? 12 : s === 7 ? 7 : 0);
      this.tone(midiHz(note), t, 0.11, { type: 'sawtooth', gain: 0.15, bus });
      this.tone(midiHz(note - 12), t, 0.11, { type: 'sine', gain: 0.17, bus });
    }

    // Brass chord stabs
    if (s === 0 || s === 6 || (level > 0 && s === 10)) {
      for (const iv of [0, third, 7]) this.brass(root + 24 + iv, t, s === 0 ? 0.42 : 0.16, 0.035, bus);
    }

    // String ostinato
    if (level > 0) {
      const arp = [0, 7, 12, third + 12, 7, 12, third + 12, 19];
      this.tone(midiHz(root + 24 + arp[s % 8]), t, 0.08, { type: 'square', gain: level === 2 ? 0.035 : 0.022, bus });
    }

    // Lead
    const stepSec = 60 / (level === 2 ? 160 : 148) / 4;
    for (const [at, note, len] of MELODY[bar]) {
      if (at !== s) continue;
      const dur = len * stepSec * 0.95;
      this.brass(note, t, dur, level === 0 ? 0.065 : 0.1, bus);
      if (level === 2) this.brass(note - 12, t, dur, 0.07, bus);
    }
  }

  // ----- synth primitives --------------------------------------------------

  private tone(freq: number, t: number, dur: number, o: ToneOpts = {}): void {
    const g = this.graph;
    if (!g) return;
    const osc = g.ctx.createOscillator();
    const gain = g.ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    const attack = o.attack ?? 0.005;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(o.gain ?? 0.15, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + Math.max(dur, attack + 0.02));
    osc.connect(gain).connect(o.bus ?? g.sfx);
    osc.start(t);
    osc.stop(t + Math.max(dur, attack + 0.02) + 0.02);
  }

  private noise(t: number, dur: number, o: NoiseOpts = {}): void {
    const g = this.graph;
    if (!g) return;
    const src = g.ctx.createBufferSource();
    src.buffer = g.noise;
    src.loop = true;
    const filter = g.ctx.createBiquadFilter();
    filter.type = o.type ?? 'bandpass';
    filter.frequency.setValueAtTime(o.freq ?? 2000, t);
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    filter.Q.value = o.q ?? 0.8;
    const gain = g.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(o.gain ?? 0.2, t + (o.attack ?? 0.003));
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(o.bus ?? g.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private brass(midi: number, t: number, dur: number, gainValue: number, bus?: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const filter = g.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.linearRampToValueAtTime(3600, t + 0.05);
    filter.frequency.exponentialRampToValueAtTime(1500, t + Math.max(0.09, dur));
    const gain = g.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + 0.025);
    gain.gain.setTargetAtTime(gainValue * 0.7, t + 0.03, 0.1);
    gain.gain.setTargetAtTime(0.0001, t + dur, 0.035);
    filter.connect(gain).connect(bus ?? g.sfx);
    for (const detune of [-8, 8]) {
      const osc = g.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = midiHz(midi);
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.18);
    }
  }

  private kick(t: number, bus: AudioNode): void {
    this.tone(155, t, 0.17, { to: 44, gain: 0.5, bus });
  }

  private snare(t: number, gain: number, bus: AudioNode): void {
    this.noise(t, 0.14, { freq: 2300, gain, bus });
    this.tone(210, t, 0.09, { type: 'triangle', to: 130, gain: gain * 0.6, bus });
  }

  /** Plucked string (koto / nylon guitar): bright attack, fast filter decay. */
  private pluck(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const osc = g.ctx.createOscillator();
    const f = g.ctx.createBiquadFilter();
    const amp = g.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = midiHz(midi);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(5200, t);
    f.frequency.exponentialRampToValueAtTime(500, t + Math.min(0.35, dur));
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(f).connect(amp).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Breathy flute / shakuhachi with delayed vibrato. */
  private flute(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const osc = g.ctx.createOscillator();
    const lfo = g.ctx.createOscillator();
    const lfoG = g.ctx.createGain();
    const amp = g.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiHz(midi) * 0.97, t);
    osc.frequency.linearRampToValueAtTime(midiHz(midi), t + 0.08);
    lfo.frequency.value = 5.2;
    lfoG.gain.setValueAtTime(0, t);
    lfoG.gain.linearRampToValueAtTime(midiHz(midi) * 0.012, t + Math.min(0.5, dur * 0.6));
    lfo.connect(lfoG).connect(osc.frequency);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.06);
    amp.gain.setTargetAtTime(0.0001, t + dur, 0.08);
    osc.connect(amp).connect(bus);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.4);
    lfo.stop(t + dur + 0.4);
    this.noise(t, Math.min(0.25, dur), { type: 'bandpass', freq: midiHz(midi) * 2, q: 2, gain: gain * 0.5, attack: 0.03, bus });
  }

  /** Warm detuned pad. */
  private pad(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const f = g.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    const amp = g.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.25);
    amp.gain.setTargetAtTime(0.0001, t + dur - 0.1, 0.15);
    f.connect(amp).connect(this.padBus ?? bus);
    for (const d of [-9, 9]) {
      const o = g.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiHz(midi);
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.6);
    }
  }

  private padBus: GainNode | null = null;
  /** Side-chain pump on the synthwave pad bus. */
  private pumpPad(t: number, stepSec: number): void {
    const g = this.graph;
    if (!g) return;
    if (!this.padBus) {
      this.padBus = g.ctx.createGain();
      this.padBus.connect(g.filter);
    }
    const p = this.padBus.gain;
    p.cancelScheduledValues(t);
    p.setValueAtTime(0.25, t);
    p.linearRampToValueAtTime(1, t + stepSec * 3);
  }

  private synthLead(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const f = g.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 6;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(4200, t + 0.06);
    f.frequency.exponentialRampToValueAtTime(1600, t + Math.max(0.1, dur));
    const amp = g.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.01);
    amp.gain.setTargetAtTime(0.0001, t + dur, 0.05);
    f.connect(amp).connect(bus);
    for (const [type, d] of [['sawtooth', -6], ['square', 7]] as const) {
      const o = g.ctx.createOscillator();
      o.type = type;
      o.frequency.value = midiHz(midi);
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.3);
    }
  }

  /** Low war horn: slow swell, dark filter. */
  private horn(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const f = g.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(1500, t + 0.18);
    f.frequency.setTargetAtTime(900, t + 0.2, 0.3);
    const amp = g.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.14);
    amp.gain.setTargetAtTime(0.0001, t + dur, 0.12);
    f.connect(amp).connect(bus);
    for (const d of [-5, 5]) {
      const o = g.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiHz(midi - 12);
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.6);
    }
  }

  /** "Aah" choir: sawtooth through two vowel formants, slow attack. */
  private choir(midi: number, t: number, dur: number, gain: number, bus: AudioNode): void {
    const g = this.graph;
    if (!g) return;
    const amp = g.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.6);
    amp.gain.setTargetAtTime(0.0001, t + dur - 0.2, 0.3);
    amp.connect(bus);
    for (const fq of [780, 1150]) {
      const f = g.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 5;
      f.frequency.value = fq;
      f.connect(amp);
      for (const d of [-12, 0, 11]) {
        const o = g.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midiHz(midi);
        o.detune.value = d;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 1);
      }
    }
  }

  private taiko(t: number, freq: number, gain: number, bus?: AudioNode): void {
    this.tone(freq, t, 0.28, { to: freq * 0.5, gain, bus });
    this.noise(t, 0.07, { type: 'lowpass', freq: 900, gain: gain * 0.5, bus });
  }

  // ----- stingers & SFX ----------------------------------------------------

  /** Returns the start time, or null when nothing should play. */
  private begin(duckSec = 0): number | null {
    if (!this.running()) return null;
    const g = this.graph!;
    const t = g.ctx.currentTime + 0.01;
    if (duckSec > 0) {
      g.duck.gain.cancelScheduledValues(t);
      g.duck.gain.setTargetAtTime(0.35, t, 0.04);
      g.duck.gain.setTargetAtTime(1, t + duckSec, 0.25);
    }
    return t;
  }

  /** Brass phrase: [offset sec, midi, duration sec] */
  private fanfare(t: number, notes: Array<[number, number, number]>, gain = 0.11): void {
    for (const [at, note, dur] of notes) this.brass(note, t + at, dur, gain);
  }

  private say(vi: string, en: string, priority = 1): void {
    if (typeof window === 'undefined') return;
    const a = getSettings().audio;
    if (a.muted || a.master * a.sfx <= 0) return;
    const isEnLang = getAppLanguage() === 'en';
    // Prerecorded announcer (EN or VI by the app language); browser TTS only when no clip exists.
    if (this.playAnnouncerClip(isEnLang ? en : vi, priority)) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (synth.speaking && priority <= this.speechPriority) return;
    const isEn = getAppLanguage() === 'en';
    const voice = this.announcerVoice(synth, isEn ? 'en' : 'vi');
    if (voice === null) return; // never read Vietnamese with a foreign voice
    synth.cancel();
    const text = isEn ? en : vi;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = isEn ? 'en-US' : 'vi-VN';
    if (voice) u.voice = voice;
    u.volume = clamp01(a.master * a.sfx);
    // Pitch below 1 makes some engines buzzy; a touch over normal speed keeps lines snappy.
    u.rate = 1.05;
    u.pitch = 1;
    // Duck the score while the line plays; the timeout covers engines that never fire onend.
    const id = ++this.talkId;
    const release = (): void => {
      if (id === this.talkId) this.duckForTalk(false);
    };
    u.onstart = () => {
      if (id === this.talkId) this.duckForTalk(true);
    };
    u.onend = release;
    u.onerror = release;
    window.setTimeout(release, Math.min(9000, 1800 + text.length * 110));
    this.speechPriority = priority;
    synth.speak(u);
  }

  private clipSrc: AudioBufferSourceNode | null = null;
  private clipBuffers = new Map<string, AudioBuffer | null>();
  /** Fetch + decode the clips for the current app language so the first callout plays instantly. */
  private preloadAnnouncer(): void {
    const g = this.graph;
    if (!g) return;
    const vi = getAppLanguage() !== 'en';
    for (const [text, file] of Object.entries(ANNOUNCER_CLIPS)) {
      const isViLine = /[À-ỹđĐ]/.test(text);
      if (isViLine && !vi) continue; // EN mode skips Vietnamese lines; ASCII lines are shared (e.g. "Penta Kill!")
      if (this.clipBuffers.has(file)) continue;
      this.clipBuffers.set(file, undefined as unknown as AudioBuffer); // mark in-flight
      fetch('/audio/announcer/' + file)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((ab) => g.ctx.decodeAudioData(ab))
        .then((buf) => this.clipBuffers.set(file, buf))
        .catch(() => this.clipBuffers.set(file, null));
    }
  }

  /** Plays the prerecorded line if it is in the manifest. Returns false to fall back to browser TTS. */
  private playAnnouncerClip(text: string, priority: number): boolean {
    const file = ANNOUNCER_CLIPS[text];
    const g = this.graph;
    if (!file || !g) return false;
    if (this.clipSrc && priority <= this.speechPriority) return true;
    const cached = this.clipBuffers.get(file);
    if (cached === null) return false; // failed to load earlier
    const start = (buf: AudioBuffer): void => {
      const gg = this.graph;
      if (!gg || gg.ctx.state === 'closed') return;
      try { this.clipSrc?.stop(); } catch { /* already stopped */ }
      window.speechSynthesis?.cancel();
      const src = gg.ctx.createBufferSource();
      src.buffer = buf;
      const gain = gg.ctx.createGain();
      const a = getSettings().audio;
      gain.gain.value = 1.15 * clamp01(a.master * a.sfx);
      src.connect(gain).connect(gg.master);
      const id = ++this.talkId;
      this.speechPriority = priority;
      this.clipSrc = src;
      this.duckForTalk(true);
      src.onended = () => {
        gain.disconnect();
        if (this.clipSrc === src) this.clipSrc = null;
        if (id === this.talkId) this.duckForTalk(false);
      };
      src.start();
    };
    if (cached) { start(cached); return true; }
    const url = '/audio/announcer/' + file;
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((ab) => g.ctx.decodeAudioData(ab))
      .then((buf) => { this.clipBuffers.set(file, buf); start(buf); })
      .catch(() => this.clipBuffers.set(file, null));
    return true;
  }

  /**
   * Best installed voice for the language: neural / online voices ("Microsoft HoaiMy Online
   * (Natural)", Google, Premium, Enhanced) read far clearer than plain local ones. undefined =
   * the list has not loaded yet (speak with `lang` only); null = no voice for this language.
   */
  private announcerVoice(synth: SpeechSynthesis, lang: 'en' | 'vi'): SpeechSynthesisVoice | null | undefined {
    if (this.voicePick.has(lang)) return this.voicePick.get(lang);
    const voices = synth.getVoices();
    if (!voices.length) return undefined;
    const score = (v: SpeechSynthesisVoice): number =>
      (/natural|online|neural|google|premium|enhanced/i.test(v.name) ? 8 : 0) +
      (v.lang.toLowerCase().replace('_', '-') === (lang === 'en' ? 'en-us' : 'vi-vn') ? 2 : 0) +
      (v.default ? 1 : 0);
    const pick = voices
      .filter((v) => v.lang.toLowerCase().startsWith(lang))
      .sort((x, y) => score(y) - score(x))[0] ?? null;
    this.voicePick.set(lang, pick);
    return pick;
  }

  private duckForTalk(on: boolean): void {
    const g = this.graph;
    if (!g) return;
    const t = g.ctx.currentTime;
    g.talk.gain.cancelScheduledValues(t);
    g.talk.gain.setTargetAtTime(on ? 0.5 : 1, t, on ? 0.06 : 0.25);
  }

  private stingMatchStart(): void {
    const t = this.begin(2);
    if (t === null) return;
    if (this.playSample('sting_matchstart', 0.85)) {
      this.say('Chào mừng đến chiến trường Grand Line!', 'Welcome to the Grand Line Rift!', 3);
      return;
    }
    for (let i = 0; i < 8; i++) this.taiko(t + i * 0.09, 90 + i * 6, 0.12 + i * 0.04);
    this.fanfare(t, [[0.75, 62, 0.18], [0.95, 69, 0.18], [1.15, 74, 0.8], [1.15, 77, 0.8], [1.15, 81, 0.8]]);
    this.noise(t + 1.15, 1.4, { type: 'highpass', freq: 3500, gain: 0.18 });
    this.say('Chào mừng đến chiến trường Grand Line!', 'Welcome to the Grand Line Rift!', 3);
  }

  private stingWave(first: boolean): void {
    const t = this.begin(first ? 1.4 : 0);
    if (t === null) return;
    this.fanfare(t, [[0, 57, 0.22], [0.24, 64, 0.45]], first ? 0.11 : 0.055);
    this.taiko(t, 80, first ? 0.35 : 0.2);
    if (first) this.say('Lính đã xuất kích', 'Minions have spawned', 2);
  }

  private stingFirstBlood(): void {
    const t = this.begin(1.8);
    if (t === null) return;
    this.noise(t, 0.5, { freq: 3500, to: 300, gain: 0.3 });
    this.taiko(t, 75, 0.5);
    this.fanfare(t, [[0.08, 62, 0.14], [0.22, 68, 0.14], [0.38, 74, 0.7], [0.38, 80, 0.7]]);
    this.say('Chiến công đầu!', 'First blood!', 3);
  }

  private stingKill(multi: number, ally: boolean): void {
    const t = this.begin(multi >= 2 ? 1.8 : 0.8);
    if (t === null) return;
    const base = ally ? 69 : 61;
    this.taiko(t, 90, 0.4);
    const notes: Array<[number, number, number]> = [[0, base, 0.1], [0.11, base + (ally ? 7 : 6), 0.28]];
    if (multi >= 2) notes.push([0.34, base + (ally ? 12 : 11), 0.35]);
    if (multi >= 3) {
      notes.push([0.62, base + (ally ? 16 : 13), 0.7], [0.62, base + (ally ? 19 : 18), 0.7]);
      this.noise(t + 0.62, 1, { type: 'highpass', freq: 3800, gain: 0.2 });
    }
    this.fanfare(t, notes);
    // Multi-kill callouts (Double … Penta) are spoken by onHeroKill.
  }

  private stingSlain(self: boolean): void {
    const t = this.begin(self ? 1.6 : 0.6);
    if (t === null) return;
    if (self) {
      this.tone(220, t, 0.9, { type: 'sawtooth', to: 48, gain: 0.2 });
      this.fanfare(t, [[0, 62, 0.25], [0.28, 58, 0.25], [0.56, 53, 0.8]]);
      this.taiko(t, 60, 0.5);
    } else {
      this.fanfare(t, [[0, 65, 0.14], [0.16, 59, 0.35]], 0.075);
    }
  }

  private stingRespawn(): void {
    const t = this.begin(0.7);
    if (t === null) return;
    [62, 69, 74, 78, 81].forEach((n, i) => this.tone(midiHz(n), t + i * 0.07, 0.4, { type: 'triangle', gain: 0.12 }));
    this.noise(t, 0.6, { freq: 500, to: 5000, gain: 0.1, attack: 0.25 });
    this.say('Hồi sinh, tiến lên!', 'Back in action!', 1);
  }

  private stingTower(ourTower: boolean): void {
    const t = this.begin(2);
    if (t === null) return;
    this.noise(t, 1.2, { type: 'lowpass', freq: 2800, to: 90, gain: 0.55 });
    this.tone(95, t, 1, { to: 30, gain: 0.4 });
    if (ourTower) {
      this.fanfare(t, [[0.3, 62, 0.22], [0.55, 61, 0.22], [0.8, 56, 0.7]]);
      this.say('Trụ của ta đã bị phá', 'Our tower has fallen', 2);
    } else {
      this.fanfare(t, [[0.3, 69, 0.14], [0.45, 74, 0.14], [0.6, 78, 0.14], [0.76, 81, 0.7]]);
      this.say('Đã phá trụ địch!', 'Enemy tower destroyed!', 2);
    }
  }

  private stingBossTaken(ours: boolean): void {
    const t = this.begin(2.2);
    if (t === null) return;
    this.tone(140, t, 1.1, { type: 'sawtooth', to: 38, gain: 0.25 });
    this.noise(t, 0.9, { freq: 500, to: 120, q: 3, gain: 0.35 });
    const n = ours ? [67, 71, 74, 79] : [60, 63, 66, 69];
    this.fanfare(t, n.map((note, i): [number, number, number] => [0.55 + i * 0.16, note, i === 3 ? 0.8 : 0.16]));
    this.say(
      ours ? 'Đội ta đã hạ boss rừng!' : 'Địch đã hạ boss rừng',
      ours ? 'Our team slew the boss!' : 'The enemy slew the boss',
      3
    );
  }

  private stingBossEvolved(): void {
    const t = this.begin(2);
    if (t === null) return;
    if (this.playSample('sting_boss', 0.85)) {
      this.say('Quái vật đã tiến hóa!', 'The monsters have evolved!', 2);
      return;
    }
    this.tone(70, t, 1.6, { type: 'sawtooth', to: 150, gain: 0.2, attack: 0.5 });
    this.noise(t, 1.6, { freq: 150, to: 900, q: 4, gain: 0.3, attack: 0.6 });
    this.say('Quái vật đã tiến hóa!', 'The monsters have evolved!', 2);
  }

  private stingBaseAlarm(): void {
    const t = this.begin(1.6);
    if (t === null) return;
    for (let i = 0; i < 3; i++) {
      this.tone(620, t + i * 0.4, 0.34, { type: 'square', to: 930, gain: 0.09 });
    }
    this.say('Nhà chính đang bị tấn công!', 'Our base is under attack!', 3);
  }

  private stingLowHp(): void {
    const t = this.begin(0.9);
    if (t === null) return;
    for (let i = 0; i < 3; i++) this.tone(988, t + i * 0.16, 0.1, { type: 'square', gain: 0.1 });
    this.say('Máu thấp!', 'Low health!', 1);
  }

  private stingVictory(): void {
    const t = this.begin();
    if (t === null) return;
    if (this.playSample('sting_victory', 0.95)) {
      this.say('Chiến thắng!', 'Victory!', 5);
      return;
    }
    for (let i = 0; i < 6; i++) this.taiko(t + i * 0.11, 100, 0.2 + i * 0.05);
    this.fanfare(t, [
      [0.1, 69, 0.16], [0.3, 69, 0.16], [0.5, 69, 0.16], [0.7, 74, 0.55],
      [1.3, 72, 0.25], [1.6, 76, 0.25], [1.9, 74, 1.8], [1.9, 78, 1.8], [1.9, 81, 1.8], [1.9, 62, 1.8],
    ], 0.12);
    this.noise(t + 1.9, 2.2, { type: 'highpass', freq: 3500, gain: 0.22 });
    this.taiko(t + 1.9, 65, 0.55);
    this.say('Chiến thắng!', 'Victory!', 5);
  }

  private stingDefeat(): void {
    const t = this.begin();
    if (t === null) return;
    if (this.playSample('sting_defeat', 0.95)) {
      this.say('Thất bại', 'Defeat', 5);
      return;
    }
    this.taiko(t, 55, 0.55);
    this.fanfare(t, [
      [0, 65, 0.5], [0.55, 64, 0.5], [1.1, 62, 0.5], [1.65, 57, 1.9], [1.65, 50, 1.9], [1.65, 53, 1.9],
    ]);
    this.tone(73, t + 1.65, 2, { to: 36, gain: 0.25 });
    this.say('Thất bại', 'Defeat', 5);
  }

  private sfxCreepHit(): void {
    const t = this.begin();
    if (t === null) return;
    this.noise(t, 0.07, { freq: 1100 + Math.random() * 600, q: 1.6, gain: 0.2 });
    this.tone(190, t, 0.08, { type: 'triangle', to: 80, gain: 0.14 });
  }

  private sfxTowerHit(): void {
    const t = this.begin();
    if (t === null) return;
    for (const f of [330, 521, 787]) this.tone(f, t, 0.22, { type: 'square', gain: 0.035 });
    this.noise(t, 0.12, { type: 'lowpass', freq: 1400, gain: 0.25 });
  }

  private sfxLevelUp(): void {
    const t = this.begin();
    if (t === null) return;
    [74, 78, 81, 86].forEach((n, i) => this.tone(midiHz(n), t + i * 0.065, 0.28, { type: 'triangle', gain: 0.14 }));
  }

  private sfxPurchase(): void {
    const t = this.begin();
    if (t === null) return;
    this.tone(1318, t, 0.09, { type: 'square', gain: 0.07 });
    this.tone(1976, t + 0.07, 0.35, { type: 'triangle', gain: 0.14 });
    this.noise(t, 0.08, { type: 'highpass', freq: 6000, gain: 0.12 });
  }

  private sfxBuff(): void {
    const t = this.begin();
    if (t === null) return;
    this.tone(330, t, 0.45, { to: 990, gain: 0.12, attack: 0.1 });
    this.tone(495, t + 0.05, 0.4, { to: 1480, gain: 0.07, attack: 0.1 });
  }

  private sfxPing(type: string): void {
    const t = this.begin();
    if (t === null) return;
    const [a, b] = type === 'attack' ? [880, 1320] : type === 'retreat' ? [660, 440]
      : type === 'danger' ? [1200, 1200] : [740, 988];
    this.tone(a, t, 0.11, { type: 'triangle', gain: 0.18 });
    this.tone(b, t + 0.12, 0.2, { type: 'triangle', gain: 0.18 });
  }

  private sfxSummoner(spell: string): void {
    const t = this.begin();
    if (t === null) return;
    if (spell === 'heal') {
      [72, 76, 79, 84].forEach((n, i) => this.tone(midiHz(n), t + i * 0.05, 0.5, { gain: 0.13 }));
    } else if (spell === 'barrier') {
      this.tone(220, t, 0.55, { type: 'triangle', to: 440, gain: 0.2 });
      this.tone(331, t, 0.55, { type: 'triangle', to: 662, gain: 0.12 });
    } else if (spell === 'execute' || spell === 'smite') {
      this.noise(t, 0.4, { freq: 4000, to: 200, gain: 0.4 });
      this.tone(160, t, 0.35, { type: 'sawtooth', to: 40, gain: 0.25 });
    } else if (spell === 'sprint') {
      this.noise(t, 0.6, { freq: 400, to: 3200, q: 2, gain: 0.25, attack: 0.15 });
    } else {
      this.tone(400, t, 0.16, { type: 'sawtooth', to: 2600, gain: 0.15 });
      this.noise(t, 0.22, { type: 'highpass', freq: 2500, gain: 0.2 });
    }
  }

  private sfxRecallStart(sec: number): void {
    const t = this.begin();
    const g = this.graph;
    if (t === null || !g) return;
    this.cancelRecall();
    const bus = g.ctx.createGain();
    bus.connect(g.sfx);
    this.recallNodes = bus;
    this.tone(180, t, sec, { type: 'triangle', to: 720, gain: 0.07, attack: sec * 0.7, bus });
    this.tone(271, t, sec, { to: 1083, gain: 0.05, attack: sec * 0.8, bus });
    for (let i = 0; i < sec; i++) this.tone(660 + i * 90, t + i, 0.25, { gain: 0.07, bus });
  }

  private cancelRecall(): void {
    const g = this.graph;
    if (this.recallNodes && g) this.recallNodes.gain.setTargetAtTime(0, g.ctx.currentTime, 0.03);
    this.recallNodes = null;
  }

  private sfxRecallArrive(): void {
    const t = this.begin();
    if (t === null) return;
    this.noise(t, 0.45, { freq: 5000, to: 600, gain: 0.22 });
    [81, 86, 93].forEach((n, i) => this.tone(midiHz(n), t + i * 0.05, 0.35, { type: 'triangle', gain: 0.11 }));
  }
}

export const mobaAudio = new MobaAudioController();

/** Mount once next to the HUD state. `enabled` = the game view is on screen. */
export function useMobaAudio(hud: HudSnapshot | null, enabled: boolean): void {
  useEffect(() => {
    mobaAudio.update(enabled ? hud : null);
  }, [hud, enabled]);
  useEffect(() => () => mobaAudio.stop(), []);
}

/** State for the in-match music button. Clicking while globally muted unmutes. */
export function useMobaMusicToggle(muted: boolean): { on: boolean; toggle: () => void } {
  const [enabled, setEnabled] = useState(() => mobaAudio.isMusicEnabled());
  useEffect(() => mobaAudio.subscribeMusic(setEnabled), []);
  const on = enabled && !muted;
  return {
    on,
    toggle: () => {
      if (muted) {
        updateSettings({ audio: { muted: false } });
        mobaAudio.setMusicEnabled(true);
      } else {
        mobaAudio.setMusicEnabled(!enabled);
      }
    },
  };
}
