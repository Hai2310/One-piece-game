import { BattleScore, skillVoice, type Mood } from './BattleScore';
import { disconnectAll, sharedAudio, type AudioCore } from './audioCore';
import type { SkillSlot } from './types';
/**
 * Procedural Web Audio API synthesizer implementing all combat, elastic snap,
 * rising-pitch 40-hit Gatling Storm, Ultimate charge/boom, low-HP heartbeat,
 * Awakened tempo boost, and Gear 5 Drums of Liberation recipes.
 */
export type HeroAudioArchetype =
  | 'rubber'
  | 'sword'
  | 'fire_magma'
  | 'lightning'
  | 'ice'
  | 'quake'
  | 'dark_gravity'
  | 'beast_claw'
  | 'haki_king'
  | 'martial_kick';

const FIGHTER_AUDIO_ARCHETYPE: Record<string, HeroAudioArchetype> = {
  luffy_post_ts: 'rubber',
  brook_soul: 'sword', brook_pre_ts: 'sword', shanks_crimson: 'haki_king',
  roger_king: 'haki_king', rayleigh_dark: 'haki_king', garp_fist: 'haki_king',
  sengoku_buddha: 'haki_king', whitebeard_quake: 'quake', blackbeard_dark: 'dark_gravity',
  nami_storm: 'lightning', enel_god: 'lightning', bigmom_soul: 'lightning',
  kizaru_light: 'lightning', aokiji_frost: 'ice', akainu_magma: 'fire_magma',
  marco_phoenix: 'fire_magma', ace_flame: 'fire_magma', franky_cyborg: 'quake',
  franky_pre_ts: 'quake', chopper_monster: 'beast_claw', robin_bloom: 'dark_gravity',
  fujitora_gravity: 'dark_gravity', doflamingo_string: 'dark_gravity',
  magellan_venom: 'dark_gravity', usopp_sogeking: 'lightning', usopp_snipe: 'lightning',
  jinbe_tide: 'martial_kick', boa_empress: 'martial_kick', smoker_white: 'dark_gravity',
  luffy: 'rubber',
  luffy_pre_ts: 'rubber',
  zoro: 'sword',
  zoro_pre_ts: 'sword',
  mihawk: 'sword',
  oden: 'sword',
  brook: 'sword',
  law_surgeon: 'sword',
  ace: 'fire_magma',
  sabo: 'fire_magma',
  akainu: 'fire_magma',
  king_lunarian: 'fire_magma',
  marco: 'fire_magma',
  enel: 'lightning',
  nami: 'lightning',
  nami_pre_ts: 'lightning',
  big_mom: 'lightning',
  kuzan: 'ice',
  whitebeard: 'quake',
  blackbeard: 'dark_gravity',
  blackbeard_pre_ts: 'dark_gravity',
  fujitora: 'dark_gravity',
  doflamingo: 'dark_gravity',
  katakuri_mochi: 'dark_gravity',
  robin: 'dark_gravity',
  robin_pre_ts: 'dark_gravity',
  kizaru: 'lightning',
  magellan: 'dark_gravity',
  kaido: 'beast_claw',
  lucci_cp0: 'beast_claw',
  chopper: 'beast_claw',
  chopper_pre_ts: 'beast_claw',
  yamato: 'beast_claw',
  kid_captain: 'beast_claw',
  loki_elbaf: 'beast_claw',
  shanks: 'haki_king',
  roger: 'haki_king',
  rayleigh: 'haki_king',
  garp: 'haki_king',
  sengoku: 'haki_king',
  sanji: 'martial_kick',
  sanji_pre_ts: 'martial_kick',
  jinbe: 'martial_kick',
  boa_hancock: 'martial_kick',
  franky: 'quake',
  usopp: 'lightning',
  usopp_pre_ts: 'lightning',
};

export function resolveHeroAudioArchetype(
  fighterId: string,
  skillType?: string
): HeroAudioArchetype {
  const s = (skillType || '').toLowerCase();
  if (s.includes('fire') || s.includes('magma') || s.includes('flame') || s.includes('diable') || s.includes('ifrit')) {
    return 'fire_magma';
  }
  if (s.includes('lightning') || s.includes('thunder') || s.includes('electro') || s.includes('laser')) {
    return 'lightning';
  }
  if (/(^|_)ice|frost|freeze|glacier/.test(s)) return 'ice';
  if (s.includes('quake') || s.includes('ground_slam') || s.includes('meteor')) return 'quake';
  if (s.includes('slash') || s.includes('slice') || s.includes('sword') || s.includes('iaijutsu')) return 'sword';
  if (s.includes('haki') || s.includes('conqueror')) return 'haki_king';
  return FIGHTER_AUDIO_ARCHETYPE[fighterId] ?? 'martial_kick';
}

/** One reusable 3D voice path: distance filters, stereo place, loudness and a share of reverb. */
interface EmitterChain {
  input: GainNode;
  hp: BiquadFilterNode;
  lp: BiquadFilterNode;
  pan: StereoPannerNode;
  out: GainNode;
  wet: GainNode | null;
  openedAt: number;
}

interface OpenEmitter {
  d: number;
  pan: number;
  important: boolean;
  chain: EmitterChain | null;
}

/** Longer than any sound effect, so that a path is never moved while something still rings in it. */
const EMITTER_HOLD_SEC = 3.6;
const MAX_EMITTER_CHAINS = 40;

export class SoundManager {
  private ctx: AudioContext | null = null;
  private core: AudioCore | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  /** Between the SFX bus and master: BattleScore ducks it under skill calls. */
  private sfxDuck: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private volumes = { master: 0.85, voice:.85, sfx: 0.9, music: 0.75, ui: 0.8 };
  public muted = false;
  private drumsTimer: number | null = null;
  private drumsStep = 0;
  private awakenedTempo = false;
  private heartbeatTimer: number | null = null;
  private heartbeatActive = false;
  private score?:BattleScore;
  private battlePlaying=false;
  prepareVoices(id:string,form:number,snake:boolean){
    if (!this.muted) this.score?.prepare(id,form,snake);
  }
  prepareOtherVoices(heroes:readonly {id:string;form:number}[]){
    if (!this.muted) void this.score?.prepareOthers(heroes);
  }
  playAttackGrunt(id:string,heavy:boolean,local:boolean){
    if(!this.ensureContext())return;
    void this.score?.grunt(id,heavy,local);
  }
  playSkillVoice(id:string,form:number,snake:boolean,slot:SkillSlot,local:boolean){
    if(!this.ensureContext())return;
    void this.score?.skill(id,skillVoice(id,form,snake,slot),slot==='O_ult',local);
  }
  /** The player's hero speaks: walking out, badly hurt, after a takedown. False: ask again shortly. */
  playHeroMood(id:string,mood:Mood):boolean{
    if(this.muted || !this.ensureContext())return true;
    return this.score?.mood(id,mood) ?? true;
  }
  private battleBgmTimer: number | null = null;
  private battleBgmStep = 0;
  private battleBgmIntense = false;

  // ---- 3D emitters (3v3 rift): every SFX made inside withEmitter() is panned, distance-attenuated,
  // low-passed when far and sent to a shared battlefield reverb. ----
  private sfxBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private listener: { x: number; z: number; rx: number; rz: number } | null = null;
  private emitterSuppressed = false;
  /** The emitter `withEmitter` has open. Its nodes are only taken once a sound is really made. */
  private emitter: OpenEmitter | null = null;
  /** Emitter nodes are reused: a fight makes hundreds of sounds, and new nodes for each overload the audio thread. */
  private emitterChains: EmitterChain[] = [];

  /** Where a new sound is connected: the open 3D emitter, or the plain effects bus. */
  private get sfxGain(): GainNode | null {
    const e = this.emitter;
    if (!e || !this.ctx || !this.sfxBus) return this.sfxBus;
    return (e.chain ??= this.takeChain(this.ctx, this.sfxBus, e)).input;
  }

  private takeChain(ctx: AudioContext, bus: GainNode, e: OpenEmitter): EmitterChain {
    const now = ctx.currentTime;
    let chain = this.emitterChains.find((c) => now - c.openedAt > EMITTER_HOLD_SEC);
    if (!chain && this.emitterChains.length >= MAX_EMITTER_CHAINS) {
      chain = this.emitterChains.reduce((a, b) => (b.openedAt < a.openedAt ? b : a));
    }
    if (!chain) {
      const input = ctx.createGain();
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const pan = ctx.createStereoPanner();
      const out = ctx.createGain();
      input.connect(hp).connect(lp).connect(pan).connect(out).connect(bus);
      let wet: GainNode | null = null;
      if (this.reverbSend) {
        wet = ctx.createGain();
        out.connect(wet).connect(this.reverbSend);
      }
      chain = { input, hp, lp, pan, out, wet, openedAt: now };
      this.emitterChains.push(chain);
    }
    chain.openedAt = now;
    const { d } = e;
    chain.hp.frequency.value = d > 24 ? Math.min(420, 30 + (d - 24) * 16) : 25;
    chain.lp.frequency.value = d <= 11 ? 20000 : Math.max(1500, 20000 * Math.pow(0.9, d - 11));
    chain.pan.pan.value = e.pan;
    chain.out.gain.value = d <= 8 ? 1 : Math.max(e.important ? 0.4 : 0.14, 1 - (d - 8) / 34);
    if (chain.wet) chain.wet.gain.value = 0.1 + Math.min(1, d / 40) * 0.32;
    return chain;
  }

  /** Emitters that started a sound a moment ago. */
  private busyEmitters(now: number): number {
    let n = 0;
    for (const c of this.emitterChains) if (now - c.openedAt < 1.4) n++;
    return n;
  }

  private applyBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    // Voices bypass masterGain (own bus into the final limiter), so master and mute apply here.
    this.score?.setVolume(this.muted ? 0 : clamp(this.volumes.voice) * clamp(this.volumes.master));
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : clamp(this.volumes.master), now, 0.015);
    this.sfxBus?.gain.setTargetAtTime(clamp(this.volumes.sfx), now, 0.015);
    this.musicGain?.gain.setTargetAtTime(clamp(this.volumes.music), now, 0.015);
    this.uiGain?.gain.setTargetAtTime(clamp(this.volumes.ui), now, 0.015);
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.emitterSuppressed) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      // One context for the whole game (MobaAudio shares it), ending in one final limiter.
      const core = sharedAudio.acquire();
      if (!core) return null;
      this.core = core;
      this.ctx = core.ctx;
      this.masterGain = this.ctx.createGain();
      this.compressorNode = this.ctx.createDynamicsCompressor();
      this.compressorNode.threshold.value = -14;
      this.compressorNode.knee.value = 18;
      this.compressorNode.ratio.value = 6;
      this.compressorNode.attack.value = 0.004;
      this.compressorNode.release.value = 0.14;
      this.sfxBus = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.sfxDuck = this.ctx.createGain();
      this.sfxBus.connect(this.sfxDuck).connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.masterGain.connect(this.compressorNode);
      // The shared final limiter replaces the local one: six heroes casting ultimates never clip.
      this.compressorNode.connect(core.input);
      // Voices get their own EQ/compressor bus straight into the limiter, past the glue compressor.
      this.score=new BattleScore(this.ctx,core.input,this.musicGain,this.sfxDuck);
      this.buildReverb(this.ctx);
      this.applyBusGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private buildReverb(ctx: AudioContext): void {
    if (!this.masterGain) return;
    const len = Math.floor(ctx.sampleRate * 1.7);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Early reflections + smooth exponential tail (open-air arena, not a cathedral).
        const early = i < ctx.sampleRate * 0.06 && Math.random() < 0.012 ? 0.9 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) + early * (1 - t)) * 0.55;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const send = ctx.createGain();
    const ret = ctx.createGain();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 220;
    ret.gain.value = 0.34;
    send.connect(hp).connect(conv).connect(ret).connect(this.masterGain);
    this.reverbSend = send;
  }

  /** Listener (local hero) position and camera-right axis on the ground plane, for 3D panning. */
  setListener(x: number, z: number, rightX = 1, rightZ = 0): void {
    const l = this.listener ?? (this.listener = { x: 0, z: 0, rx: 1, rz: 0 });
    l.x = x;
    l.z = z;
    const n = Math.hypot(rightX, rightZ) || 1;
    l.rx = rightX / n;
    l.rz = rightZ / n;
  }

  clearListener(): void {
    this.listener = null;
  }

  /**
   * Runs `fn` with every sound it makes routed through a 3D emitter at (x, z):
   * stereo pan by side, gain falloff, far sounds lose highs and lows (no mud on the speakers),
   * more reverb when far. Very far or over-crowded voices are dropped (voice limiting).
   */
  withEmitter<T>(x: number, z: number, fn: () => T, important = false): T {
    const l = this.listener;
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!l || !ctx || !bus || this.muted || !Number.isFinite(x) || !Number.isFinite(z)) return fn();
    const dx = x - l.x;
    const dz = z - l.z;
    const d = Math.hypot(dx, dz);
    const maxDist = important ? 70 : 46;
    if (d > maxDist || (!important && d > 8 && this.busyEmitters(ctx.currentTime) >= 14)) {
      const was = this.emitterSuppressed;
      this.emitterSuppressed = true;
      try {
        return fn();
      } finally {
        this.emitterSuppressed = was;
      }
    }
    const prev = this.emitter;
    this.emitter = { d, pan: Math.max(-0.82, Math.min(0.82, (dx * l.rx + dz * l.rz) / 15)), important, chain: null };
    try {
      return fn();
    } finally {
      this.emitter = prev;
    }
  }

  /** Stable per-hero timbre offset (0.9..1.1) so two heroes of one element never sound identical. */
  private heroSignature(heroId?: string): number {
    if (!heroId) return 1;
    let h = 2166136261;
    for (let i = 0; i < heroId.length; i++) h = Math.imul(h ^ heroId.charCodeAt(i), 16777619);
    return 0.9 + ((h >>> 0) % 1000) / 5000;
  }

  private sweepOsc(
    out: AudioNode,
    type: OscillatorType,
    f0: number,
    f1: number,
    t: number,
    dur: number,
    gain: number,
    attack = 0.006
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private sweepNoise(
    out: AudioNode,
    type: BiquadFilterType,
    f0: number,
    f1: number,
    t: number,
    dur: number,
    gain: number,
    q = 1.2,
    attack = 0.01
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(30, f0), t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }

  /** Short duck of the MOBA soundtrack so ultimates / transformations punch through. */
  private duckMusic(depth: number, sec: number, ult = false): void {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('gld-audio-duck', { detail: { depth, sec, ult } }));
  }

  unlock(): void {
    this.ensureContext();
  }

  setVolumes(vols: { voice?:number; master?: number; sfx?: number; music?: number; ui?: number }): void {
    if (typeof vols.voice==='number')this.volumes.voice=vols.voice;
    if (typeof vols.master === 'number') this.volumes.master = vols.master;
    if (typeof vols.sfx === 'number') this.volumes.sfx = vols.sfx;
    if (typeof vols.music === 'number') this.volumes.music = vols.music;
    if (typeof vols.ui === 'number') this.volumes.ui = vols.ui;
    this.applyBusGains();
  }

  setMuted(muted: boolean): void {
    const resumeBgm=this.muted && !muted && this.battlePlaying;
    this.muted = muted;
    if(resumeBgm){this.battlePlaying=false;this.startBattleBgm();}
    this.applyBusGains();
    if (muted) {
      this.stopGear5Drums();
      const resume=this.battlePlaying;
      this.stopBattleBgm();
      this.battlePlaying=resume;
      this.setLowHpHeartbeat(false);
    }
  }

  playUiClick(pitch = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(860 * pitch, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(this.uiGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  private lastGoldAt = 0;

  /** Coins: a bright clink for a last hit, a small spill for a camp or a tower, a long one for a bounty. */
  playGold(size: 0 | 1 | 2): void {
    const ctx = this.ensureContext();
    const out = this.sfxBus;
    if (!ctx || !out) return;
    const now = ctx.currentTime;
    if (size === 0 && now - this.lastGoldAt < 0.08) return;
    this.lastGoldAt = now;
    const clinks = size === 0 ? 2 : size === 1 ? 5 : 10;
    for (let i = 0; i < clinks; i++) {
      const at = now + i * (size === 0 ? 0.05 : 0.046 + Math.random() * 0.024);
      const tone = (size === 0 ? [1820, 2440][i] : 1450 + Math.random() * 1500) * (0.985 + Math.random() * 0.03);
      const loud = size === 0 ? 0.05 : 0.044 * (1 - (i / clinks) * 0.5);
      // Two partials that do not fit together: that is what makes it metal.
      for (const [mul, share, ring] of [[1, 1, 0.19], [2.74, 0.34, 0.08]] as const) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(tone * mul, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(loud * share, at + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
        osc.connect(gain).connect(out);
        osc.start(at);
        osc.stop(at + ring + 0.02);
      }
    }
  }

  /** The scenes after a match and the hero spins: a star that flies in or breaks off, a new or a lost rank, a prize. */
  playResultCue(cue: 'star' | 'star-out' | 'rank-up' | 'rank-down' | 'reveal' | 'tick' | 'coin'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.uiGain ?? ctx.destination;
    const now = ctx.currentTime;
    const tone = (at: number, from: number, to: number, ring: number, loud: number, type: OscillatorType = 'sine', cut = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, now + at);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, now + at + ring);
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(loud, now + at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + ring);
      let tail: AudioNode = osc.connect(gain);
      if (cut) {
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = cut;
        tail = tail.connect(low);
      }
      tail.connect(out);
      osc.start(now + at);
      osc.stop(now + at + ring + 0.02);
    };
    const bell = (at: number, hz: number, loud: number) => {
      tone(at, hz, hz, 1.1, loud);
      tone(at, hz * 2.76, hz * 2.76, 0.45, loud * 0.4);
      tone(at, hz * 5.4, hz * 5.4, 0.18, loud * 0.2);
    };
    if (cue === 'tick') {
      tone(0, 1650, 980, 0.035, 0.035, 'square', 3600);
    } else if (cue === 'coin') {
      bell(0, 1760, 0.06);
      bell(0.07, 2349, 0.05);
    } else if (cue === 'star') {
      tone(0, 220, 1180, 0.5, 0.05, 'triangle', 2600);
      bell(0.52, 1318.5, 0.13);
      bell(0.6, 1975.5, 0.08);
      tone(0.52, 150, 52, 0.32, 0.32);
    } else if (cue === 'star-out') {
      tone(0.12, 2100, 1500, 0.16, 0.06, 'square', 5200);
      tone(0.2, 1650, 1040, 0.22, 0.05, 'square', 4200);
      tone(0.24, 620, 120, 0.7, 0.12, 'triangle', 1500);
    } else if (cue === 'rank-up') {
      tone(0, 190, 40, 0.9, 0.42);
      [587.3, 740, 880, 1174.7].forEach((hz, i) => {
        tone(0.06 + i * 0.09, hz, hz, 0.9, 0.09, 'sawtooth', 3200);
        bell(0.06 + i * 0.09, hz * 2, 0.05);
      });
    } else if (cue === 'rank-down') {
      tone(0, 294, 262, 0.55, 0.12, 'sawtooth', 900);
      tone(0.34, 220, 147, 0.95, 0.14, 'sawtooth', 700);
      tone(0, 90, 38, 0.8, 0.3);
    } else {
      tone(0, 90, 900, 0.34, 0.05, 'sawtooth', 1800);
      tone(0.36, 170, 44, 0.55, 0.38);
      bell(0.38, 988, 0.07);
    }
  }

  /** Elastic rubber stretch & snap-whip tone for Luffy's curved limbs */
  playRubberSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Elastic stretch bend (145Hz -> 410Hz -> 120Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Canonical Gear 3 Hone Fusen (Bone Balloon) thumb-blow whistle + expanding air-balloon swell */
  playBoneBalloonInflate(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Pressurized air blow rush
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.28);
    filter.Q.value = 2.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.32);

    // Expanding rubber bone-balloon creak/swell (95Hz -> 290Hz -> 135Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.32);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  /** High-speed Soru / Iaijutsu anime vanish blink sound */
  playTeleportBlink(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /**
   * Rapid 40-Hit Gatling Storm impact synth: pitch rises steadily with each hit (`1..40`)
   * creating an exhilarating anime combo crescendo!
   */
  playGatlingHit(hitIndex: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const clampedIdx = Math.max(1, Math.min(40, hitIndex));
    const baseFreq = 185 + clampedIdx * 9.5;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750 + clampedIdx * 24, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.05);
  }

  /** Cinematic Ultimate energy charge riser (0.72s dramatic ascending harmonic sweep) */
  playUltimateCharge(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const mult of [1, 1.5, 2.0]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mult === 1 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(110 * mult, now);
      osc.frequency.exponentialRampToValueAtTime(620 * mult, now + 0.68);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(mult === 1 ? 0.18 : 0.11, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  }

  /** Colossal sub-bass + shockwave boom for Gatling Hit #40, Combo Finishers & Ultimates */
  playUltimateAccent(theme:string):void {
    switch(theme){
      case 'blade': this.playSwordSlash(); break;
      case 'bolt': this.playThunder(); break;
      case 'comet': case 'eruption': this.playFireWhoosh(); break;
      default: this.playBeamContact();
    }
  }

  playBeamContact():void {
    this.playPressureBurst(.14,185,1650,.20);
  }

  playBeamPulse(dragon:boolean,last:boolean,interval:number):void {
    this.playPressureBurst(interval+.09,dragon?87:144,dragon?950:2450,last?.23:.15);
  }

  private playPressureBurst(duration:number,hz:number,cutoff:number,volume:number):void {
    const ctx=this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now=ctx.currentTime, end=now+duration;
    const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    noise.buffer=this.noiseBuffer;
    noise.loop=true;
    filter.type='lowpass';
    filter.frequency.setValueAtTime(cutoff*2,now);
    filter.frequency.exponentialRampToValueAtTime(cutoff*.35,end);
    const bass=ctx.createOscillator(),gain=ctx.createGain();
    bass.frequency.setValueAtTime(hz,now);
    bass.frequency.exponentialRampToValueAtTime(42,end);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(volume,now+.009);
    gain.gain.linearRampToValueAtTime(volume*.63,now+duration*.65);
    gain.gain.linearRampToValueAtTime(0,end);
    noise.connect(filter).connect(gain);
    bass.connect(gain).connect(this.sfxGain ?? ctx.destination);
    noise.start(now); bass.start(now);
    noise.stop(end); bass.stop(end);
  }

  playFinisherBoom(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    subGain.gain.setValueAtTime(0.46, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.6);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(240, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    pGain.gain.setValueAtTime(0.28, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    punch.connect(pGain).connect(this.sfxGain ?? ctx.destination);
    punch.start(now);
    punch.stop(now + 0.32);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.48);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.52);
  }

  /** Low-HP (<= 15% "ĐƯỜNG CÙNG") rhythmic 'lub-dub' heartbeat pulse */
  setLowHpHeartbeat(active: boolean): void {
    if (this.muted) active = false;
    if (this.heartbeatActive === active) return;
    this.heartbeatActive = active;

    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!active) return;

    const pulseBeat = () => {
      if (this.muted || !this.heartbeatActive) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      for (const [offset, freq, amp] of [
        [0, 74, 0.22],
        [0.17, 58, 0.16],
      ] as const) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.13);
        gain.gain.setValueAtTime(amp, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        osc.connect(gain).connect(this.musicGain ?? ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      }
    };

    pulseBeat();
    this.heartbeatTimer = window.setInterval(pulseBeat, 760);
  }

  /** Accelerates battle drum tempo by 1.35x when in Crisis Awakening (HP <= 35%) */
  setAwakenedTempo(awakened: boolean): void {
    if (this.awakenedTempo === awakened) return;
    this.awakenedTempo = awakened;
    if (this.drumsTimer !== null) {
      this.stopGear5Drums();
      this.startGear5Drums();
    } else if (awakened && !this.muted) {
      this.startGear5Drums();
    }
  }

  playSwing(heavy: boolean): void {
    const ctx = this.ensureContext();
    if (ctx) this.score?.swing(this.sfxGain ?? ctx.destination, heavy);
  }

  playPunchLight(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const variance = 0.92 + Math.random() * 0.16;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190 * variance, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.1);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600 * variance, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.09);

    // Snappy 18ms high-passed slap crack transient
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = this.noiseBuffer;
    const slapFilter = ctx.createBiquadFilter();
    slapFilter.type = 'highpass';
    slapFilter.frequency.setValueAtTime(1850 * variance, now);
    slapFilter.frequency.exponentialRampToValueAtTime(620, now + 0.018);
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.13, now);
    slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    slapSrc.connect(slapFilter).connect(slapGain).connect(this.sfxGain ?? ctx.destination);
    slapSrc.start(now);
    slapSrc.stop(now + 0.022);
  }

  playPunchHeavy(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const variance = 0.93 + Math.random() * 0.14;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155 * variance, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.19);
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(230 * variance, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.2);

    // Crisp 22ms sharp bone-crack transient
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = this.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    crackFilter.Q.value = 1.4;
    crackFilter.frequency.setValueAtTime(2200 * variance, now);
    crackFilter.frequency.exponentialRampToValueAtTime(480, now + 0.022);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.16, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    crackSrc.connect(crackFilter).connect(crackGain).connect(this.sfxGain ?? ctx.destination);
    crackSrc.start(now);
    crackSrc.stop(now + 0.026);
  }

  playSwordSlash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const variance = 0.94 + Math.random() * 0.12;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2400 * variance, now);
    filter.frequency.exponentialRampToValueAtTime(600 * variance, now + 0.16);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.18);

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(1480 * variance, now);
    carrier.frequency.exponentialRampToValueAtTime(920 * variance, now + 0.16);
    mod.frequency.setValueAtTime(340 * variance, now);
    modGain.gain.setValueAtTime(420, now);
    outGain.gain.setValueAtTime(0.1, now);
    outGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(outGain).connect(this.sfxGain ?? ctx.destination);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.17);
    mod.stop(now + 0.17);

    // Crisp metallic katana harmonic ring
    const ringOsc = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ringOsc.type = 'triangle';
    ringOsc.frequency.setValueAtTime(2950 * variance, now);
    ringOsc.frequency.exponentialRampToValueAtTime(1650 * variance, now + 0.11);
    ringGain.gain.setValueAtTime(0.08, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
    ringOsc.connect(ringGain).connect(this.sfxGain ?? ctx.destination);
    ringOsc.start(now);
    ringOsc.stop(now + 0.12);
  }

  playHakiClash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Deeper anime pressure wave (capped <= 0.42 to stay clean & non-clipping)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.68);
    subGain.gain.setValueAtTime(0.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.72);

    const saw = ctx.createOscillator();
    const sawGain = ctx.createGain();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(136, now);
    saw.frequency.linearRampToValueAtTime(32, now + 0.48);
    sawGain.gain.setValueAtTime(0.15, now);
    sawGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    saw.connect(sawGain).connect(this.sfxGain ?? ctx.destination);
    saw.start(now);
    saw.stop(now + 0.54);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(960, now);
    filter.frequency.exponentialRampToValueAtTime(150, now + 0.55);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.62);

    // Crackling Haoshoku electric sizzle (bandpass 3200Hz Q=3.2 pulsed noise)
    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = this.noiseBuffer;
    const crackleFilter = ctx.createBiquadFilter();
    crackleFilter.type = 'bandpass';
    crackleFilter.frequency.setValueAtTime(3200, now);
    crackleFilter.Q.value = 3.2;
    const crackleGain = ctx.createGain();
    crackleGain.gain.setValueAtTime(0.16, now);
    crackleGain.gain.exponentialRampToValueAtTime(0.025, now + 0.04);
    crackleGain.gain.linearRampToValueAtTime(0.14, now + 0.055);
    crackleGain.gain.exponentialRampToValueAtTime(0.02, now + 0.105);
    crackleGain.gain.linearRampToValueAtTime(0.12, now + 0.125);
    crackleGain.gain.exponentialRampToValueAtTime(0.018, now + 0.185);
    crackleGain.gain.linearRampToValueAtTime(0.09, now + 0.21);
    crackleGain.gain.exponentialRampToValueAtTime(0.012, now + 0.29);
    crackleGain.gain.linearRampToValueAtTime(0.06, now + 0.32);
    crackleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    crackleSrc.connect(crackleFilter).connect(crackleGain).connect(this.sfxGain ?? ctx.destination);
    crackleSrc.start(now);
    crackleSrc.stop(now + 0.46);
  }

  playGear2Steam(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.52);

    for (const offset of [0, 0.16]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now + offset);
      osc.frequency.exponentialRampToValueAtTime(36, now + offset + 0.13);
      gain.gain.setValueAtTime(0.32, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    }
  }

  playTransformBurst(tier: number): void {
    this.playHakiClash();
    if (tier === 1) {
      this.playGear2Steam();
    }
  }

  playPerfectParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const freq of [1046, 1568, 2093]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playWaterSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.7);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.75);
  }

  /** A sea monster's roar: two rough low voices through a throat that opens and closes. `small`: the grunt of a jungle camp. */
  playBossRoar(deep: boolean, x: number, z: number, small = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.muted) return;
    this.withEmitter(x, z, () => {
      const now = ctx.currentTime;
      const len = (deep ? 1.35 : 1.15) * (small ? 0.5 : 1);
      const loud = (deep ? 0.95 : 0.85) * (small ? 0.42 : 1);
      const end = now + len;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.exponentialRampToValueAtTime(loud, now + 0.09);
      out.gain.setValueAtTime(loud, now + len * 0.55);
      out.gain.exponentialRampToValueAtTime(0.0008, end);
      out.connect(this.sfxGain ?? ctx.destination);
      // throat flutter
      const flutter = ctx.createGain();
      flutter.gain.value = 0.62;
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'triangle';
      lfo.frequency.setValueAtTime(deep ? 21 : 31, now);
      lfo.frequency.linearRampToValueAtTime(deep ? 13 : 19, end);
      lfoDepth.gain.value = 0.38;
      lfo.connect(lfoDepth).connect(flutter.gain);
      flutter.connect(out);
      const throat: BiquadFilterNode[] = [];
      for (const [from, open, close, q, level] of (deep
        ? [[190, 430, 170, 2.2, 1.5], [620, 960, 480, 3.4, 0.8]]
        : [[330, 760, 260, 2.4, 1.3], [1050, 1750, 820, 3.6, 0.85]])) {
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = q;
        f.frequency.setValueAtTime(from, now);
        f.frequency.exponentialRampToValueAtTime(open, now + len * 0.32);
        f.frequency.exponentialRampToValueAtTime(close, end);
        const g = ctx.createGain();
        g.gain.value = level;
        f.connect(g).connect(flutter);
        throat.push(f);
      }
      const base = (deep ? 52 : 88) * (small ? 1.35 : 1);
      for (const [mult, type, level] of [[1, 'sawtooth', 0.5], [1.013, 'sawtooth', 0.5], [0.5, 'square', 0.28]] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(base * mult * 0.82, now);
        osc.frequency.exponentialRampToValueAtTime(base * mult * 1.42, now + len * 0.26);
        osc.frequency.exponentialRampToValueAtTime(base * mult * 0.66, end);
        g.gain.value = level;
        osc.connect(g);
        for (const f of throat) g.connect(f);
        osc.start(now);
        osc.stop(end);
      }
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      breath.loop = true;
      const bg = ctx.createGain();
      bg.gain.value = deep ? 0.34 : 0.5;
      breath.connect(bg);
      for (const f of throat) bg.connect(f);
      breath.start(now);
      breath.stop(end);
      lfo.start(now);
      lfo.stop(end);
    }, true);
  }

  /** A jungle camp beats the ground. */
  playCampSlam(x: number, z: number): void {
    this.withEmitter(x, z, () => this.playPunchHeavy(), true);
  }

  /** A wall of water coming down. */
  playBossWave(x: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.muted) return;
    this.withEmitter(x, z, () => {
      this.playFinisherBoom();
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(5200, now);
      f.frequency.exponentialRampToValueAtTime(420, now + 1.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.42, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      src.connect(f).connect(g).connect(this.sfxGain ?? ctx.destination);
      src.start(now);
      src.stop(now + 1.25);
    }, true);
  }

  playFireWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.32);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.36);
  }

  playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  /**
   * Gear 5 Drums of Liberation / Awakened Battle Taiko ('Doom-Dut-Da-Da').
   * Accelerates from 128 BPM -> 172 BPM during Crisis Awakening ("THỨC TỈNH")!
   */
  startGear5Drums(): void {
    if (this.drumsTimer !== null || this.muted) return;
    const bpm = this.awakenedTempo ? 172 : 128;
    const stepMs = (60 / bpm / 2) * 1000;
    this.drumsStep = 0;

    const pattern: Array<{ freq: number; amp: number } | null> = [
      { freq: 95, amp: 0.22 },
      null,
      { freq: 145, amp: 0.14 },
      { freq: 132, amp: 0.13 },
      { freq: 95, amp: 0.2 },
      null,
      { freq: 145, amp: 0.15 },
      { freq: 118, amp: 0.13 },
    ];

    const triggerStep = () => {
      if (this.muted) {
        this.stopGear5Drums();
        return;
      }
      const beat = pattern[this.drumsStep % pattern.length];
      this.drumsStep++;
      if (beat) {
        const ctx = this.ensureContext();
        if (ctx) {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const pitchMult = this.awakenedTempo ? 1.48 : 1.35;
          osc.frequency.setValueAtTime(beat.freq * pitchMult, now);
          osc.frequency.exponentialRampToValueAtTime(beat.freq * 0.62, now + 0.14);
          gain.gain.setValueAtTime(beat.amp, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(gain).connect(this.musicGain ?? ctx.destination);
          osc.start(now);
          osc.stop(now + 0.18);
        }
      }
    };

    triggerStep();
    this.drumsTimer = window.setInterval(triggerStep, stepMs);
    this.score?.intensity(this.battleBgmIntense,true);
  }

  /**
   * Layered per-archetype hero combat hit SFX with combo-pitch escalation & crit shockwave.
   */
  playHeroAttackHit(
    archetype: HeroAudioArchetype,
    comboCount = 1,
    isHeavy = false,
    isCrit = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Combo pitch climb + small random variation (no machine-gun repetition).
    const pitchLift = (1 + Math.min(10, Math.max(0, comboCount - 1)) * 0.032) * (0.95 + Math.random() * 0.1);
    const out = this.sfxGain ?? ctx.destination;

    // Each recording includes its own low-end punch. Retain procedural hits while loading.
    if (this.score?.impact(archetype, out, isHeavy, isCrit, comboCount)) {
      if (isCrit) this.sweepNoise(out, 'bandpass', 1700, 4300, now, .12, .14, 1.6, .003);
      if (archetype !== 'sword') {
        // Anime punch layer: chest-thump sub drop + a dry knuckle snap on top of the recorded hit.
        const thump = ctx.createOscillator(), tg = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime((isHeavy ? 118 : 142) * pitchLift, now);
        thump.frequency.exponentialRampToValueAtTime(44, now + (isHeavy ? .14 : .09));
        tg.gain.setValueAtTime(isCrit ? .3 : isHeavy ? .24 : .16, now);
        tg.gain.exponentialRampToValueAtTime(.001, now + (isHeavy ? .16 : .1));
        thump.connect(tg).connect(out);
        thump.start(now);
        thump.stop(now + .18);
        this.sweepNoise(out, 'bandpass', 2600 * pitchLift, 900, now, isHeavy ? .07 : .05, isHeavy ? .13 : .09, 1.2, .001);
      }
      return;
    }
    // 1. Sub-bass impact body punch
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime((isHeavy ? 158 : 185) * pitchLift, now);
    sub.frequency.exponentialRampToValueAtTime(isCrit ? 28 : 38, now + (isHeavy ? 0.19 : 0.11));
    subG.gain.setValueAtTime(isCrit ? 0.34 : isHeavy ? 0.28 : 0.21, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.21 : 0.13));
    sub.connect(subG).connect(out);
    sub.start(now);
    sub.stop(now + 0.23);

    // 2. Archetype elemental / weapon signature transient
    if (archetype === 'sword') {
      this.playSwordSlash();
    } else if (archetype === 'fire_magma') {
      const fSrc = ctx.createBufferSource();
      fSrc.buffer = this.noiseBuffer;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1100 * pitchLift, now);
      flt.frequency.exponentialRampToValueAtTime(240, now + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      fSrc.connect(flt).connect(g).connect(out);
      fSrc.start(now);
      fSrc.stop(now + 0.25);
    } else if (archetype === 'lightning') {
      const zap = ctx.createOscillator();
      const zg = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1950 * pitchLift, now);
      zap.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      zg.gain.setValueAtTime(0.14, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      zap.connect(zg).connect(out);
      zap.start(now);
      zap.stop(now + 0.11);
    } else if (archetype === 'ice') {
      for (const f of [1760 * pitchLift, 2637 * pitchLift]) {
        const chime = ctx.createOscillator();
        const cg = ctx.createGain();
        chime.type = 'triangle';
        chime.frequency.setValueAtTime(f, now);
        cg.gain.setValueAtTime(0.11, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        chime.connect(cg).connect(out);
        chime.start(now);
        chime.stop(now + 0.17);
      }
    } else if (archetype === 'quake') {
      const rum = ctx.createOscillator();
      const rg = ctx.createGain();
      rum.type = 'triangle';
      rum.frequency.setValueAtTime(78, now);
      rum.frequency.exponentialRampToValueAtTime(24, now + 0.28);
      rg.gain.setValueAtTime(0.28, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      rum.connect(rg).connect(out);
      rum.start(now);
      rum.stop(now + 0.31);
    } else if (archetype === 'haki_king') {
      const hk = ctx.createOscillator();
      const hg = ctx.createGain();
      hk.type = 'sawtooth';
      hk.frequency.setValueAtTime(195 * pitchLift, now);
      hk.frequency.exponentialRampToValueAtTime(52, now + 0.17);
      hg.gain.setValueAtTime(0.16, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      hk.connect(hg).connect(out);
      hk.start(now);
      hk.stop(now + 0.19);
    } else {
      // Crisp slap/claw/kick crack
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime((archetype === 'beast_claw' ? 2300 : 1550) * pitchLift, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(isHeavy ? 0.19 : 0.13, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      nSrc.connect(hp).connect(ng).connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.06);
    }

    // 3. Dramatic anime crit harmonic ping + punch extension
    if (isCrit) {
      const critOsc = ctx.createOscillator();
      const critG = ctx.createGain();
      critOsc.type = 'triangle';
      critOsc.frequency.setValueAtTime(880 * pitchLift, now);
      critOsc.frequency.exponentialRampToValueAtTime(1320 * pitchLift, now + 0.08);
      critG.gain.setValueAtTime(0.16, now);
      critG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      critOsc.connect(critG).connect(out);
      critOsc.start(now);
      critOsc.stop(now + 0.17);
    }
  }

  /**
   * Layered hero skill activation: whoosh (air) + element body + transient crack, per archetype,
   * with a stable per-hero timbre and +-6% random pitch so rapid casts never sound like a sewing
   * machine. Ultimates add a sub-drop, a reverse swell and duck the soundtrack.
   */
  playHeroSkillCast(
    archetype: HeroAudioArchetype,
    tier: 'normal' | 'ex' | 'super' | 'ult' = 'normal',
    heroId?: string
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime + 0.005;
    const out = this.sfxGain ?? ctx.destination;
    const k = this.heroSignature(heroId) * (0.94 + Math.random() * 0.12);
    const big = tier === 'ult' ? 1.45 : tier === 'super' ? 1.22 : tier === 'ex' ? 1.08 : 1;
    const len = tier === 'ult' ? 1.5 : tier === 'super' ? 1.15 : 1;

    this.score?.swing(out, tier === 'ult' || tier === 'super');
    // Air layer: every cast moves air.
    this.sweepNoise(out, 'bandpass', 500 * k, 3200 * k, t, 0.22 * len, 0.16 * big, 0.9, 0.03);

    switch (archetype) {
      case 'rubber':
        // Elastic stretch "bwoing" + snap.
        this.sweepOsc(out, 'sine', 170 * k, 520 * k, t, 0.12, 0.2 * big);
        this.sweepOsc(out, 'sine', 520 * k, 240 * k, t + 0.11, 0.16 * len, 0.16 * big);
        this.sweepNoise(out, 'highpass', 2600, 5200, t + 0.1, 0.05, 0.14 * big, 0.7, 0.002);
        break;
      case 'sword':
        // Steel ring (inharmonic partials) + sharp shing.
        this.sweepNoise(out, 'highpass', 1800 * k, 7200 * k, t, 0.16 * len, 0.2 * big, 0.8, 0.004);
        for (const [m, g] of [[1, 0.07], [2.76, 0.05], [5.4, 0.03]] as const) {
          this.sweepOsc(out, 'sine', 1180 * k * m, 1120 * k * m, t + 0.02, 0.42 * len, g * big, 0.002);
        }
        break;
      case 'fire_magma':
        // Ignition roar: low noise swell + crackle + rising body.
        this.sweepNoise(out, 'lowpass', 280, 1400 * k, t, 0.46 * len, 0.26 * big, 0.6, 0.05);
        this.sweepOsc(out, 'sawtooth', 70 * k, 140 * k, t, 0.38 * len, 0.09 * big, 0.04);
        for (let i = 0; i < 5; i++) {
          this.sweepNoise(out, 'bandpass', 3000 + Math.random() * 2500, 2600, t + 0.05 + Math.random() * 0.3, 0.02, 0.1 * big, 3, 0.001);
        }
        break;
      case 'lightning':
        // Electric zap: square buzz with fast pitch jitter + crack.
        this.sweepNoise(out, 'highpass', 3600, 2200, t, 0.06, 0.26 * big, 0.7, 0.001);
        for (let i = 0; i < 4; i++) {
          const ti = t + i * 0.045 + Math.random() * 0.02;
          this.sweepOsc(out, 'square', (900 + Math.random() * 900) * k, 160 * k, ti, 0.07, 0.06 * big, 0.001);
        }
        this.sweepOsc(out, 'sawtooth', 60 * k, 45, t + 0.02, 0.3 * len, 0.08 * big);
        break;
      case 'ice':
        // Crystalline shimmer: detuned high sines + glassy tick.
        for (const m of [1, 1.5, 2.01, 2.99]) {
          this.sweepOsc(out, 'sine', 1240 * k * m, 1300 * k * m, t + Math.random() * 0.03, 0.5 * len, 0.045 * big, 0.004);
        }
        this.sweepNoise(out, 'highpass', 6000, 9000, t, 0.12, 0.12 * big, 0.6, 0.002);
        break;
      case 'quake':
        // Ground rumble + crack.
        this.sweepOsc(out, 'sine', 62 * k, 32, t, 0.55 * len, 0.34 * big, 0.01);
        this.sweepNoise(out, 'lowpass', 900, 160, t, 0.5 * len, 0.26 * big, 0.7, 0.01);
        this.sweepNoise(out, 'bandpass', 1400, 600, t + 0.02, 0.09, 0.18 * big, 1.6, 0.001);
        break;
      case 'dark_gravity':
        // Reverse vacuum swell into a dull implosion.
        this.sweepNoise(out, 'lowpass', 300, 2400 * k, t, 0.32 * len, 0.2 * big, 1.4, 0.3 * len);
        this.sweepOsc(out, 'sawtooth', 48 * k, 96 * k, t, 0.34 * len, 0.1 * big, 0.3 * len);
        this.sweepOsc(out, 'sine', 120 * k, 38, t + 0.32 * len, 0.36, 0.3 * big, 0.004);
        break;
      case 'beast_claw':
        // Growl (AM sawtooth) + claw rip.
        this.sweepOsc(out, 'sawtooth', 92 * k, 70 * k, t, 0.34 * len, 0.12 * big, 0.02);
        this.sweepOsc(out, 'square', 46 * k, 40 * k, t, 0.34 * len, 0.06 * big, 0.02);
        this.sweepNoise(out, 'bandpass', 2400 * k, 900, t + 0.06, 0.12, 0.22 * big, 1.1, 0.003);
        break;
      case 'haki_king':
        // Conqueror crack: dissonant cluster + thunderous pressure wave.
        for (const m of [1, 1.06, 1.49]) {
          this.sweepOsc(out, 'sawtooth', 150 * k * m, 75 * k * m, t, 0.42 * len, 0.05 * big, 0.003);
        }
        this.sweepNoise(out, 'highpass', 4200, 1600, t, 0.08, 0.24 * big, 0.6, 0.001);
        this.sweepOsc(out, 'sine', 70 * k, 30, t + 0.02, 0.6 * len, 0.26 * big);
        break;
      default:
        // martial_kick: snappy whoosh + leather thump.
        this.sweepNoise(out, 'bandpass', 900 * k, 2600 * k, t, 0.12, 0.2 * big, 1.1, 0.01);
        this.sweepOsc(out, 'sine', 150 * k, 55, t + 0.08, 0.16, 0.26 * big, 0.002);
        break;
    }

    if (tier === 'super' || tier === 'ult') {
      // Reverse swell into the hit + sub drop.
      this.sweepNoise(out, 'bandpass', 600, 5200, t, 0.28 * len, 0.14 * big, 0.8, 0.25 * len);
      this.sweepOsc(out, 'sine', 90, 34, t + 0.1, 0.7 * len, 0.3 * big, 0.01);
    }
    if (tier === 'ult') {
      this.sweepNoise(out, 'lowpass', 2200, 120, t + 0.15, 1.1, 0.22, 0.6, 0.01);
      this.duckMusic(0.45, 1.1, true);
    }
  }

  /** Crisp guard clang, crystalline Perfect Parry chime, or Guard Break shatter. */
  playGuardImpact(isPerfect: boolean, isBreak: boolean): void {
    if (isPerfect) {
      this.playPerfectParry();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.sfxGain ?? ctx.destination;
    this.score?.guard(out, isBreak);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isBreak ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isBreak ? 420 : 740, now);
    osc.frequency.exponentialRampToValueAtTime(isBreak ? 65 : 290, now + (isBreak ? 0.26 : 0.09));
    g.gain.setValueAtTime(isBreak ? 0.28 : 0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBreak ? 0.28 : 0.1));
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  /** Dramatic anime K.O. bass drop + heroic brass triumph sting. */
  playKoFinish(): void {
    this.playFinisherBoom();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.sfxGain ?? ctx.destination;
    for (const [delay, freq] of [
      [0.06, 293.66],
      [0.14, 349.23],
      [0.24, 440.0],
      [0.36, 587.33],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, now + delay);
      osc.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(0.11, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.34);
      osc.connect(flt).connect(g).connect(out);
      osc.start(now + delay);
      osc.stop(now + delay + 0.36);
    }
  }

  /** Start the orchestral loop, with a synth fallback if loading fails. */
  private musicStage?:import('./types').StageId;
  changeBattleStage(stage:import('./types').StageId): void {
    if(stage===this.musicStage)return;
    this.musicStage=stage;
    if(this.battlePlaying && this.battleBgmTimer===null && !this.muted){
      void this.score?.start(()=>this.startSynthFallback(),stage);
    }
  }
  startBattleBgm(stage=this.musicStage): void {
    if(this.battlePlaying){
      if(stage)this.changeBattleStage(stage);
      return;
    }
    this.musicStage=stage;
    this.battlePlaying=true;
    if(!this.ensureContext())return;
    this.score?.intensity(this.battleBgmIntense,this.drumsTimer!==null);
    void this.score?.start(()=>this.startSynthFallback(),stage);
  }
  private startSynthFallback(): void {
    if (this.battleBgmTimer !== null || this.muted) return;
    const bpm = this.battleBgmIntense ? 156 : 136;
    const stepMs = (60 / bpm / 2) * 1000;
    this.battleBgmStep = 0;

    // Heroic D-minor pentatonic riff + driving bass + taiko kick/snare
    const bassNotes = [73.42, 73.42, 87.31, 73.42, 98.0, 98.0, 110.0, 87.31];
    const leadNotes = [293.66, 0, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66];

    const stepTick = () => {
      if (this.muted) {
        this.stopBattleBgm();
        return;
      }
      // Pause procedural BGM while Gear 5 Drums take center stage
      if (this.drumsTimer !== null) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const out = this.musicGain ?? ctx.destination;
      const idx = this.battleBgmStep % 8;
      this.battleBgmStep++;

      // Driving bass pulse
      const bf = bassNotes[idx];
      const bOsc = ctx.createOscillator();
      const bG = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bf, now);
      bG.gain.setValueAtTime(this.battleBgmIntense ? 0.14 : 0.10, now);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      bOsc.connect(bG).connect(out);
      bOsc.start(now);
      bOsc.stop(now + 0.17);

      // Taiko kick on even beats
      if (idx % 2 === 0) {
        const k = ctx.createOscillator();
        const kg = ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(102, now);
        k.frequency.exponentialRampToValueAtTime(34, now + 0.11);
        kg.gain.setValueAtTime(0.12, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        k.connect(kg).connect(out);
        k.start(now);
        k.stop(now + 0.13);
      }

      // Heroic shamisen/brass stab on motif steps
      const lf = leadNotes[idx];
      if (lf > 0) {
        const lOsc = ctx.createOscillator();
        const lFlt = ctx.createBiquadFilter();
        lFlt.type = 'lowpass';
        lFlt.frequency.setValueAtTime(1450, now);
        const lG = ctx.createGain();
        lOsc.type = 'sawtooth';
        lOsc.frequency.setValueAtTime(lf, now);
        lG.gain.setValueAtTime(this.battleBgmIntense ? 0.065 : 0.045, now);
        lG.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        lOsc.connect(lFlt).connect(lG).connect(out);
        lOsc.start(now);
        lOsc.stop(now + 0.16);
      }
    };

    stepTick();
    this.battleBgmTimer = window.setInterval(stepTick, stepMs);
  }

  stopBattleBgm(): void {
    this.battlePlaying=false;
    this.score?.stop();
    if (this.battleBgmTimer !== null) {
      window.clearInterval(this.battleBgmTimer);
      this.battleBgmTimer = null;
    }
  }

  setBattleBgmIntensity(intense: boolean): void {
    if (this.battleBgmIntense === intense) return;
    this.battleBgmIntense = intense;
    this.score?.intensity(intense,this.drumsTimer!==null);
    if (this.battleBgmTimer !== null) {
      this.stopBattleBgm();
      this.startBattleBgm();
    }
  }

  stopGear5Drums(): void {
    if (this.drumsTimer !== null) {
      window.clearInterval(this.drumsTimer);
      this.drumsTimer = null;
      this.score?.intensity(this.battleBgmIntense,false);
    }
  }

  playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(68, now + 1.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 1.15);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.92);
  }

  dispose(): void {
    this.stopGear5Drums();
    this.stopBattleBgm();
    this.setLowHpHeartbeat(false);
    if (this.ctx) {
      // The context is shared and never closed: fade out, unplug our nodes, release.
      const master = this.masterGain, glue = this.compressorNode;
      master?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      this.score?.dispose();
      window.setTimeout(() => {
        disconnectAll([master, glue]);
        sharedAudio.release();
      }, 400);
      this.ctx = null;
      this.core = null;
      this.score=undefined;
      this.sfxBus = null;
      this.reverbSend = null;
      this.emitterChains = [];
    }
  }
}
