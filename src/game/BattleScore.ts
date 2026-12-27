import type { SkillSlot } from './types';
import type { HeroAudioArchetype } from './SoundManager';
import { buildVoiceBus, disconnectAll, type VoiceBus } from './audioCore';

export type VoiceKind = 'grunt' | 'call' | 'ult';
export interface VoiceSlot { kind: VoiceKind; local: boolean }
/**
 * Whether `next` may cut the voice still playing (`playing` null = idle). The local player's
 * calls are never cut by a remote hero; a remote ult may cut a remote call or a grunt; a
 * local ult cuts anything; grunts never cut a voice.
 */
export function voiceMayCut(playing: VoiceSlot | null, next: VoiceSlot): boolean {
  if (!playing) return true;
  if (next.local && next.kind === 'ult') return true;
  if (next.kind === 'grunt') return false;
  if (playing.kind === 'grunt') return true;
  if (playing.local || playing.kind === 'ult') return false;
  return next.kind === 'ult' || next.local;
}

/*
 * Voice gain math (measured in Chrome's OfflineAudioContext on shipped calls; default
 * master .85 x voice .85 = .7225, -2.8 dB):
 *   file peak -1.8 dBFS -> EQ -> compressor (3.5:1 over -20 dB, +7.45 dB automatic makeup)
 *   = call peaks -3.2 dBFS median at the compressor -> VOICE_TRIM 1.6 (+4.1 dB) -> x .7225
 *   = -2 dBFS median (-4.5..-0.6) into the final limiter, momentary max about -11.4 LUFS
 *   (old chain -12.9). Remote bus x .6 (-4.4 dB). Grunts enter the compressor at x .55.
 * With the SFX bus ducked -4 dB under local calls, the voice sits 3-4 dB further above the
 * fight than before (players called it "nhỏ"), SFX no longer pump it, and 0 samples clip.
 */
const REMOTE_LEVEL = .6;
const GRUNT_LEVEL = .55;
const SFX_DUCK_LOCAL = .63;
const SFX_DUCK_REMOTE = .71;
/** Fade before stopping a voice: an abrupt stop() clicks. */
const CUT_FADE = .012;
interface Voice { src: AudioBufferSourceNode; fade: GainNode }

export const voiceKeys:Record<SkillSlot,string>={
  U_neutral:'q',I_neutral:'e',O_ult:'r',W_U:'a',S_U:'b',W_I:'c',S_I:'d',
};
export function skillVoice(id:string,form:number,snake:boolean,slot:SkillSlot){
  const index=id==='luffy_post_ts' && form===3 && snake?5:form;
  return 'ja/'+id+'-'+index+'-'+voiceKeys[slot];
}

/** Lines a hero says outside the skills: walking out, badly hurt, after a takedown. */
export type Mood = 'go' | 'low' | 'win';
/** Battle lines written for this game (scripts/audio/cries.py): five skill cries and two ultimate leads per hero. */
const CRIES = 5;
const LEADS = 2;
/** How often a normal skill gets a cry instead of its name. */
const CRY_CHANCE = .55;
/** Echo at the end of every ultimate line; an ultimate's name starts inside the echo of its lead. */
const ECHO = .4;
/** A lead and a name longer than this together would outlast the ultimate: then only the name. */
const LONGEST_ULT = 3.2;
export const cryFile = (id: string, name: string) => 'ja/cry/' + id + '-' + name;

/** A number below `count`, never the one drawn last time. */
export function freshTake(last: number | undefined, count: number, random = Math.random): number {
  if (last === undefined) return Math.floor(random() * count);
  const next = Math.floor(random() * (count - 1));
  return next >= last ? next + 1 : next;
}

/**
 * Gain that brings a voice file to a common loudness, measured where it sounds. The named calls
 * were mastered up to 7 dB apart, so some heroes were hard to hear in a fight.
 */
export function voiceTrim(x: Float32Array, rate: number): number {
  const w = Math.max(1, Math.floor(rate * .02));
  const power: number[] = [];
  let top = 0;
  for (let i = 0; i + w <= x.length; i += w) {
    let sum = 0;
    for (let k = i; k < i + w; k++) sum += x[k] * x[k];
    power.push(sum / w);
    top = Math.max(top, sum / w);
  }
  const voiced = power.filter((p) => p > top * .032); // within 15 dB of the loudest part
  if (!voiced.length || top < 1e-7) return 1;
  const rms = Math.sqrt(voiced.reduce((a, b) => a + b, 0) / voiced.length);
  return Math.min(1.8, Math.max(.7, .178 / rms)); // -15 dBFS
}

// Order matches scripts/audio/impacts.py. One request for all 39 stereo hits.
export const takeOffsets = {
  rubber: 0, sword: 1, fire_magma: 2, lightning: 3, ice: 4, quake: 5,
  dark_gravity: 6, beast_claw: 7, haki_king: 8, martial_kick: 9,
  guard: 10, air: 11, break: 12,
} satisfies Record<HeroAudioArchetype | 'guard' | 'air' | 'break', number>;
type Effect = keyof typeof takeOffsets;

const arenaThemes:Record<import('./types').StageId,string>={
  grandline:'grandline',onigashima:'wano',marineford:'marineford',dressrosa:'dressrosa',
  shibuya_neo:'neon',enies_lobby:'justice',egghead_island:'egghead',elbaf_yggdrasil:'elbaf',
  skypiea_shandora:'sky',impel_down:'prison',whole_cake_mirror:'mirror',
};

export class BattleScore {
  private readonly cache=new Map<string,Promise<AudioBuffer|null>>();
  /** Loudness correction per decoded voice. */
  private readonly trims=new WeakMap<AudioBuffer,number>();
  private readonly takes2=new Map<string,number>();
  private bank?: AudioBuffer;
  private readonly takes = new Map<Effect, number>();
  private lastSwing = -1;
  private current?:Voice;
  /** Slot that owns the voice channel until busyUntil (claimed while its file loads). */
  private active:VoiceSlot|null=null;
  private busyUntil=0;
  private serial=0;
  private lastImpact=-1;
  private readonly local:VoiceBus;
  private readonly remote:VoiceBus;
  private readonly bed:GainNode;
  private music?:AudioBufferSourceNode;
  private generation=0;
  private volume=.85;
  private intense=false;
  private drums=false;
  /** `out` is the shared final limiter: voices skip the SFX/music glue compressor. */
  constructor(private ctx:AudioContext,out:AudioNode,music:GainNode,private readonly sfxDuck?:GainNode){
    this.local=buildVoiceBus(ctx,out);
    this.remote=buildVoiceBus(ctx,out);
    this.remote.output.gain.value=REMOTE_LEVEL;
    this.bed=ctx.createGain();
    this.bed.connect(music);
    void this.load('impacts').then(buffer => {
      if (buffer && buffer.duration >= 31.19) this.bank = buffer;
    });
  }
  private load(name:string){
    const cached=this.cache.get(name);
    if(cached){
      // Used again: last in line to be dropped, or a full match would push out the player's own voice.
      this.cache.delete(name);
      this.cache.set(name,cached);
      return cached;
    }
    if(this.cache.size>=160)this.cache.delete(this.cache.keys().next().value!);
    // Skill calls ship from the multi-engine act_v2 bank (AivisSpeech + VOICEVOX + DSP v2); music and impacts stay in revel.
    const pending=fetch((name.startsWith('ja/')?'/assets/audio/act_v2/':'/assets/audio/revel/')+name+'.mp3')
      .then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer();})
      .then(data=>this.ctx.decodeAudioData(data))
      .then(buffer=>{
        if(name.startsWith('ja/'))this.trims.set(buffer,voiceTrim(buffer.getChannelData(0),buffer.sampleRate));
        return buffer;
      })
      .catch(()=>{this.cache.delete(name);return null;});
    this.cache.set(name,pending);
    return pending;
  }
  prepare(id:string,form:number,snake:boolean){
    if (!this.volume) return;
    // Fetch the finisher first on a slow connection.
    for (const slot of ['O_ult','U_neutral','I_neutral','W_U','S_U','W_I','S_I'] as const) {
      void this.load(skillVoice(id, form, snake, slot));
    }
    for (let i = 0; i < LEADS; i++) void this.load(cryFile(id, 'u' + i));
    for (const mood of ['go', 'low', 'win'] as const) void this.load(cryFile(id, mood));
    for (let i = 0; i < CRIES; i++) void this.load(cryFile(id, 'c' + i));
    for (let i = 0; i < 6; i++) void this.load(cryFile(id, 'g' + i));
  }
  /** The rest of the match: one after the other, so that their first ultimate is heard too. */
  async prepareOthers(heroes: readonly { id: string; form: number }[]) {
    for (const h of heroes) await this.load(skillVoice(h.id, h.form, false, 'O_ult'));
  }
  private take(id: string, kind: string, count: number): string {
    const key = id + kind;
    const n = freshTake(this.takes2.get(key), count);
    this.takes2.set(key, n);
    return kind + n;
  }
  /** The lead line and the ultimate's name as one voice: the name starts in the echo of the lead. */
  private join(lead: AudioBuffer, name: AudioBuffer): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const at = Math.max(0, lead.length - Math.round(ECHO * rate));
    const out = this.ctx.createBuffer(1, Math.max(lead.length, at + name.length), rate);
    const to = out.getChannelData(0);
    const a = lead.getChannelData(0);
    const b = name.getChannelData(0);
    const ga = this.trims.get(lead) ?? 1;
    const gb = this.trims.get(name) ?? 1;
    for (let i = 0; i < a.length; i++) to[i] = a[i] * ga;
    for (let i = 0; i < b.length; i++) to[at + i] += b[i] * gb;
    return out;
  }
  /** Listener level for voices: voice x master volume, 0 when muted. Applied after the compressor. */
  setVolume(v:number){
    this.volume=v;
    const t=this.ctx.currentTime;
    this.local.output.gain.setTargetAtTime(v,t,.02);
    this.remote.output.gain.setTargetAtTime(v*REMOTE_LEVEL,t,.02);
    if(!v)this.silence();
  }
  private busy(now:number){ return this.busyUntil>now?this.active:null; }
  /** Short fade then a scheduled stop, so cutting a voice never clicks. */
  private fadeOut(v:Voice|undefined,sec=CUT_FADE){
    if(!v)return;
    const t=this.ctx.currentTime;
    v.fade.gain.cancelScheduledValues(t);
    v.fade.gain.setTargetAtTime(0,t,sec/3);
    try{v.src.stop(t+sec*2.5);}catch{/* already stopped */}
  }
  private play(buffer:AudioBuffer,slot:VoiceSlot,level:number,rate=1){
    const src=this.ctx.createBufferSource(),fade=this.ctx.createGain();
    src.buffer=buffer;
    src.playbackRate.value=rate;
    fade.gain.value=level*(this.trims.get(buffer)??1);
    src.connect(fade).connect((slot.local?this.local:this.remote).input);
    const v={src,fade};
    src.onended=()=>{
      disconnectAll([src,fade]);
      if(this.current===v)this.current=undefined;
    };
    this.fadeOut(this.current);
    this.current=v;
    this.active=slot;
    src.start();
    return v;
  }
  private level() { return this.drums ? .07 : this.intense ? .64 : .49; }
  private updateBed(duration = .28) {
    const t = this.ctx.currentTime;
    const until = this.busyUntil - .14;
    const gain = this.bed.gain;
    gain.cancelScheduledValues(t);
    if (this.current && this.active && this.active.kind !== 'grunt' && until > t) {
      gain.setTargetAtTime(this.level() * .43, t, .028);
      gain.setTargetAtTime(this.level(), until, .22);
    } else {
      gain.setTargetAtTime(this.level(), t, duration);
    }
  }
  intensity(intense:boolean,drums:boolean){
    this.intense=intense;
    this.drums=drums;
    this.updateBed();
    this.music?.playbackRate.setTargetAtTime(intense?1.04:1,this.ctx.currentTime,.6);
  }
  private musicFader?:GainNode;
  // Music is decoded outside the voice cache so only the playing and incoming tracks stay in memory.
  private fetchTrack(name:string){
    return fetch('/assets/audio/revel/'+name+'.mp3')
      .then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer();})
      .then(data=>this.ctx.decodeAudioData(data))
      .catch(()=>null);
  }
  async start(fallback:()=>void,stage?:import('./types').StageId){
    const token=++this.generation;
    const theme=arenaThemes[stage??'grandline'];
    const buffer=await this.fetchTrack('clash_'+theme) ?? await this.fetchTrack('voyage_'+theme);
    if(token!==this.generation || this.ctx.state==='closed')return;
    if(!buffer){if(!this.music)fallback();return;}
    if(!this.music)this.bed.gain.value=0;
    this.updateBed(.24);
    const fade=this.music ? 1.15 : .08;
    const t=this.ctx.currentTime;
    const fader=this.ctx.createGain();
    fader.connect(this.bed);
    const source=this.ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=true;
    source.playbackRate.value=this.intense?1.04:1;
    source.connect(fader);
    if(fade){fader.gain.setValueAtTime(0,t);fader.gain.linearRampToValueAtTime(1,t+fade);}
    source.start();
    const previous=this.music, previousFader=this.musicFader;
    if(previous&&previousFader){
      previousFader.gain.setTargetAtTime(0,t,Math.max(.2,fade/3));
      previous.stop(t+fade+.6);
    }
    this.music=source;
    this.musicFader=fader;
  }
  silence(){
    this.serial++;
    this.fadeOut(this.current);
    this.current=undefined;
    this.active=null;
    this.busyUntil=0;
    const t=this.ctx.currentTime;
    this.bed.gain.cancelScheduledValues(t);
    this.bed.gain.setTargetAtTime(this.level(),t,.12);
    this.sfxDuck?.gain.cancelScheduledValues(t);
    this.sfxDuck?.gain.setTargetAtTime(1,t,.08);
  }
  stop(){
    this.generation++;
    // Fade the loop out; stopping it mid-waveform clicks.
    const t=this.ctx.currentTime;
    this.musicFader?.gain.cancelScheduledValues(t);
    this.musicFader?.gain.setTargetAtTime(0,t,.05);
    try{this.music?.stop(t+.3);}catch{/* already stopped */}
    this.music=undefined;
    this.musicFader=undefined;
    this.silence();
  }
  /** Disconnects the voice buses and bed from the shared context (it is never closed). */
  dispose(){
    this.stop();
    const t=this.ctx.currentTime;
    this.local.output.gain.setTargetAtTime(0,t,.01);
    this.remote.output.gain.setTargetAtTime(0,t,.01);
    this.bed.gain.setTargetAtTime(0,t,.01);
    window.setTimeout(()=>disconnectAll([...this.local.nodes,...this.remote.nodes,this.bed]),400);
  }
  private lastGrunt=-1;
  private gruntTake=new Map<string,number>();
  // Short battle cry on basic attacks ("Ha!", "Ora!"). Never interrupts a skill call; a skill call always cuts it.
  async grunt(id:string,heavy:boolean,local:boolean){
    const now=this.ctx.currentTime;
    const slot:VoiceSlot={kind:'grunt',local};
    if(!this.volume || !voiceMayCut(this.busy(now),slot) || now-this.lastGrunt<(heavy?.32:.55))return;
    if(!heavy && Math.random()>(local?.62:.38))return;
    this.lastGrunt=now;
    const prev=this.gruntTake.get(id)??-1;
    let take=heavy?4+Math.floor(Math.random()*2):Math.floor(Math.random()*4);
    if(take===prev)take=heavy?(take===4?5:4):(take+1)%4;
    this.gruntTake.set(id,take);
    const token=++this.serial;
    const buffer=await this.load(cryFile(id,'g'+take));
    const t=this.ctx.currentTime;
    if(!buffer || token!==this.serial || t-now>.2 || !voiceMayCut(this.busy(t),slot) || this.ctx.state!=='running')return;
    // A previous grunt is past 70% here; play() fades its tail out. No duck for grunts.
    this.play(buffer,slot,GRUNT_LEVEL,.97+Math.random()*.06);
    this.busyUntil=t+Math.min(.5,buffer.duration*.7);
  }
  /**
   * A skill: its name or one of the hero's own cries. The player's own ultimate leads in with a
   * line and shouts the name into its echo; other heroes only shout the name.
   */
  skill(id:string,name:string,ult:boolean,local:boolean){
    if(ult)return this.call(name,true,local,local?cryFile(id,this.take(id,'u',LEADS)):undefined);
    return this.call(Math.random()<CRY_CHANCE?cryFile(id,this.take(id,'c',CRIES)):name,false,local);
  }
  private lastMood=-60;
  /**
   * The player's hero speaks between the skills, never over another voice and not too often.
   * False only while somebody else is speaking: worth asking again in a moment.
   */
  mood(id:string,mood:Mood):boolean{
    const now=this.ctx.currentTime;
    if(this.busy(now))return false;
    if(now-this.lastMood<(mood==='low'?9:6))return true;
    this.lastMood=now;
    void this.call(cryFile(id,mood),false,true,undefined,1.2);
    return true;
  }
  /** `patience`: seconds a line may come late (still loading) before it is dropped as out of place. */
  async call(name:string,ult:boolean,local:boolean,lead?:string,patience=ult?.9:.32){
    const slot:VoiceSlot={kind:ult?'ult':'call',local};
    const now=this.ctx.currentTime;
    if(!this.volume || !voiceMayCut(this.busy(now),slot))return;
    const token=++this.serial;
    // Claim the channel while the file loads so lower-priority voices wait.
    this.active=slot;
    this.busyUntil=now+.45;
    const [first,opening]=await Promise.all([this.load(name),lead?this.load(lead):null]);
    const buffer=first&&opening&&opening.duration-ECHO+first.duration<=LONGEST_ULT?this.join(opening,first):first;
    const t=this.ctx.currentTime;
    if(!buffer || token!==this.serial || t-now>patience || this.ctx.state!=='running')return;
    this.play(buffer,slot,1);
    const spoken=buffer.duration-(ult?ECHO:0);
    this.busyUntil=t+spoken+.14;
    this.updateBed();
    const duck=this.sfxDuck?.gain;
    if(duck){
      duck.cancelScheduledValues(t);
      duck.setTargetAtTime(local?SFX_DUCK_LOCAL:SFX_DUCK_REMOTE,t,.03);
      duck.setTargetAtTime(1,t+spoken,.18);
    }
    window.dispatchEvent(new CustomEvent('gld-audio-duck',{detail:{depth:.57,sec:spoken,voice:true}}));
  }
  private sample(kind: Effect, out: AudioNode, level: number, pitch: number) {
    if (!this.bank) return false;
    const previous = this.takes.get(kind);
    const take = previous === undefined ? Math.floor(Math.random() * 3)
      : (previous + 1 + Math.floor(Math.random() * 2)) % 3;
    this.takes.set(kind, take);
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = this.bank;
    source.playbackRate.value = pitch * (.965 + Math.random() * .07);
    // Under a call the SFX bus itself is ducked (see call()), so hits stay at their level here.
    gain.gain.value = level;
    source.connect(gain).connect(out);
    source.start(0, (takeOffsets[kind] * 3 + take) * .8, .798);
    return true;
  }
  swing(out: AudioNode, heavy: boolean) {
    const now = this.ctx.currentTime;
    if (now - this.lastSwing < .085) return;
    this.lastSwing = now;
    this.sample('air', out, heavy ? .32 : .19, heavy ? .76 : 1.14);
  }
  guard(out: AudioNode, broken: boolean) {
    this.sample(broken ? 'break' : 'guard', out, broken ? .53 : .33, broken ? .85 : 1);
  }
  impact(kind: HeroAudioArchetype, out: AudioNode, heavy: boolean, crit: boolean, combo: number) {
    if (!this.bank) return false;
    const now = this.ctx.currentTime;
    if (now - this.lastImpact < (crit ? .038 : heavy ? .06 : .086)) return true;
    this.lastImpact = now;
    return this.sample(kind, out, crit ? .67 : heavy ? .52 : .36,
      (heavy ? .9 : 1.04) + .014 * Math.min(7, combo));
  }
}
