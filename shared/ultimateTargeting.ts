import { coneHalf, techniques, snakeTechnique, precisionDamagePct, type Technique } from './ultimateTechniques.ts';
import type { FighterId } from './economyCatalog';
import { chargeKits, passives } from './ultimatePassives.ts';
import type { CrowdControlSpec } from './crowdControl';

export { coneHalf };
export type AimPoint = { x: number; z: number };
export type UltimateShape = 'circle' | 'line' | 'cone' | 'ring';
export type UltimateMotion = 'cast' | 'dash' | 'flight';
export type UltimateTheme = 'barrage' | 'blade' | 'comet' | 'bolt' | 'tide' | 'bloom' |
  'eruption' | 'prison' | 'vortex' | 'beam' | 'quake' | 'nova';
export interface UltimateSpec {
  technique?: Technique;
  cooldownSec: number;
  rageCost?: number;
  requiredPassiveStacks?: number;
  phantom?: boolean;
  /** No aim: the hero rises straight up (untargetable while airborne) and strikes around itself. */
  self?: boolean;
  /** A line or cone that always runs its whole range, however near it was pointed at. */
  full?: boolean;
  /** Half the breadth a cone already has where it begins; without it a cone begins as a point. */
  mouth?: number;
  /** Its radius as it is weighed for damage and difficulty: how broad it was before `wide` opened it. */
  slim?: number;
  /** Metres a line or cone strikes past the point it was aimed at; without it `LINE_END`. */
  tail?: number;
  travel?: 'spin'|'skyStep'|'pounce'|'draw'|'dive'|'flash'|'thunder'|'soar';
  shape: UltimateShape;
  range: number;
  radius: number;
  windup: number;
  channel?: { pulses:number; interval:number };
  motion: UltimateMotion;
  theme: UltimateTheme;
  cc: CrowdControlSpec;
}
export interface UltimateCast {
  origin: AimPoint;
  target: AimPoint;
  spec: UltimateSpec;
  /** 2 and up for the further presses of the same R (see ultimateSteps). */
  stage?: number;
  /** Damage of this part as a share of the whole R. */
  share?: number;
  /** More centres of the same circle: every hero with a seal is struck where it stands. */
  also?: AimPoint[];
}

const push = (distanceM:number): CrowdControlSpec => ({kind:'knockback',durationMs:380,distanceM,
  secondary:{kind:'stun',durationMs:720}});
const stun = (durationMs:number): CrowdControlSpec => ({kind:'stun',durationMs});
const silence = (durationMs:number): CrowdControlSpec => ({kind:'silence',durationMs,
  secondary:{kind:'slow',durationMs,slowPct:.34}});
const root = (durationMs:number): CrowdControlSpec => ({kind:'root',durationMs});
const lift = (durationMs:number): CrowdControlSpec => ({kind:'airborne',durationMs,liftHeightM:3.5});
/** Caught in the air: the second part of this R throws whoever hangs there (see ultimateSteps). */
const grip: CrowdControlSpec = {kind:'airborne',durationMs:1300,liftHeightM:2.4};
const pull: CrowdControlSpec = {kind:'pull',durationMs:510,distanceM:6.5,secondary:stun(920)};
// All modes resolve damage on the combat clock, even with cut-ins disabled.
// Keep short telegraphs intact and reserve at least 300 ms for the impact shot.
export const LIVE_SAKUGA_SECONDS = 1.55;
const maxWindup = LIVE_SAKUGA_SECONDS - .30;
function castWindup(seconds:number) {
  if (seconds <= 1) return seconds;
  return Math.round(1000 * Math.min(maxWindup, 1 + (seconds - 1) * .29)) / 1000;
}

// The first white impact frame in the solo Sakuga animation starts at 81.5%.
export function sakugaProgress(elapsed:number,impact:number) {
  const t = Math.max(0, Math.min(LIVE_SAKUGA_SECONDS, elapsed));
  return t < impact ? .815*t/impact :
    .815+.185*(t-impact)/(LIVE_SAKUGA_SECONDS-impact);
}

const skill = (theme:UltimateTheme, shape:UltimateShape, range:number, radius:number,
  windup:number, cc:CrowdControlSpec, motion:UltimateMotion='cast'): UltimateSpec =>
  ({theme,shape,range,radius,windup:castWindup(windup),cc,motion,cooldownSec:25});

/**
 * An R is meant to be seen: no area is narrow, and the smallest grow the most, so that the order among the heroes stays.
 * What is thrown along a line or a cone runs its whole range; a hero that cuts its way there sends the cut on ahead.
 */
export function wide(s:UltimateSpec):UltimateSpec {
  const long=s.shape==='line'||s.shape==='cone',round=(v:number)=>Math.round(v*10)/10;
  s.slim=s.radius;
  s.radius=round(s.shape==='line'?Math.max(s.radius,.75*s.radius+2.6):s.shape==='cone'?Math.max(s.radius,.85*s.radius+4)
    :s.shape==='ring'?s.radius*1.12:Math.max(s.radius,.7*s.radius+4.2));
  if(s.shape==='cone')s.mouth=s.channel?5:3.2;
  if(long && s.motion==='cast')s.full=true;
  else if(long)s.tail=round(3+.8*s.radius);
  return s;
}

// Damage is budgeted per cast. Each pulse rechecks the live target position.
function sustained(theme:UltimateTheme,shape:UltimateShape,range:number,radius:number,windup:number,
  pulses:number,interval:number,motion:UltimateMotion='cast'):UltimateSpec {
  const durationMs=Math.round((pulses-1)*interval*1000)+160;
  return {...skill(theme,shape,range,radius,windup,stun(durationMs),motion),channel:{pulses,interval}};
}
const barrage=sustained.bind(null,'barrage');
const beam=sustained.bind(null,'beam');
export function channelDuration(s:UltimateSpec) {
  return s.channel ? (s.channel.pulses-1)*s.channel.interval : 0;
}
export function ultimateBeat(s:UltimateSpec,elapsed:number) {
  if(elapsed+1e-6<s.windup)return -1;
  return s.channel ? Math.min(s.channel.pulses-1,Math.floor((elapsed-s.windup+1e-6)/s.channel.interval)) : 0;
}
export function pulseDamage(s:UltimateSpec,total:number,index:number){
  if(!s.channel)return total;
  // The final detonation has twice the weight of one regular pulse.
  const n=s.channel.pulses;
  const portion=(i:number)=>Math.round(total*(i===n?n+1:i)/(n+1));
  return portion(index+1)-portion(index);
}
export function remainingControl(s:UltimateSpec,index:number):CrowdControlSpec {
  if(!s.channel)return s.cc;
  return {...s.cc,durationMs:Math.max(100,s.cc.durationMs-Math.round(s.channel.interval*index*1000))};
}

// Ranges are in world metres on a 240m battlefield. A line stops at the selected
// point and a cone widens to radius at max range. The centre of a ring is safe.
const kits: Record<FighterId,UltimateSpec[]> = {
  luffy: [barrage('cone',16,8,.18,9,.23),barrage('line',24,3.6,.18,9,.23),
    barrage('circle',23,6,.24,7,.30)],
  luffy_post_ts: [skill('comet','circle',23,5.6,.94,push(7)),barrage('cone',25,9,.18,9,.23),
    skill('quake','line',26,5,.78,push(8)),skill('comet','circle',42,7.4,.92,stun(1320),'flight'),
    {...sustained('quake','circle',60,10.5,1.32,3,.42),cc:{...grip,durationMs:2140}}],
  zoro: [skill('blade','line',25,4.4,.45,push(5)),skill('blade','cone',25,14,.67,stun(1080)),
    skill('blade','line',38,4.9,.66,lift(1130),'dash')],
  zoro_pre_ts: [skill('blade','line',21,3.9,.46,push(4)),skill('blade','line',27,4,.57,lift(890),'dash'),
    skill('blade','cone',22,12.4,.64,stun(1100))],
  sanji: [barrage('circle',23,4.6,.53,6,.24,'dash'),skill('eruption','circle',34,6.4,.73,lift(950),'flight'),
    skill('comet','circle',46,6,.84,grip,'flight')],
  sanji_pre_ts: [barrage('line',17,3,.43,6,.24,'dash'),skill('comet','line',23,3.7,.51,push(7),'dash')],
  nami_pre_ts: [skill('vortex','circle',26,6,.72,lift(1010)),skill('bolt','line',38,3.2,.6,stun(1140))],
  nami_storm: [skill('bolt','line',55,4,.91,stun(1260)),skill('bolt','circle',72,8.4,1.05,silence(1850))],
  usopp_sogeking: [skill('eruption','circle',62,5.8,.84,lift(820)),skill('comet','line',85,3.8,.94,push(6))],
  usopp_snipe: [skill('comet','circle',105,6,1.14,push(7)),skill('bloom','circle',120,7.2,1.23,root(1560))],
  chopper_pre_ts: [skill('blade','line',15,3.1,.46,stun(980),'dash'),skill('bloom','cone',18,9,.58,push(6)),
    skill('quake','circle',21,7,.72,grip,'dash')],
  chopper_monster: [skill('bloom','circle',18,6,.63,lift(850),'dash'),barrage('cone',19,11,.64,6,.24),
    skill('quake','circle',26,8.5,.88,grip,'flight')],
  robin_pre_ts: [skill('bloom','circle',28,5.6,.63,root(1350)),skill('prison','circle',35,6.4,.8,grip)],
  robin_bloom: [skill('prison','circle',34,7,.79,stun(1380)),skill('bloom','circle',40,8,.94,stun(1610))],
  franky_pre_ts: [skill('tide','cone',21,10,.6,push(6)),skill('tide','line',30,5,.74,push(8))],
  franky_cyborg: [skill('bolt','line',46,3.2,.55,push(6)),beam('line',57,4,.68,5,.32),
    beam('cone',40,13,.82,6,.32)],
  brook_pre_ts: [skill('blade','cone',24,10,.46,silence(1150)),skill('blade','line',30,3.2,.52,root(1280),'dash')],
  brook_soul: [skill('blade','line',31,3.4,.51,silence(1510),'dash'),{...skill('blade','line',37,4.1,.78,stun(1230),'dash'),phantom:true,channel:{pulses:5,interval:.15}}],
  jinbe_tide: [skill('vortex','circle',26,9.5,.9,grip),skill('tide','cone',33,15,.83,push(8))],
  boa_empress: [skill('bloom','cone',21,12,.64,stun(1320)),skill('prison','circle',26,8,.82,stun(1580))],
  smoker_white: [skill('vortex','circle',32,8,.6,grip),skill('vortex','ring',39,10,.73,silence(2200))],
  law_surgeon: [skill('prison','circle',37,8,.81,silence(1920)),skill('beam','circle',48,9,.96,stun(1570))],
  ace_flame: [skill('eruption','cone',27,13,.62,push(6)),skill('eruption','ring',38,9,.76,silence(1820)),
    skill('nova','circle',60,10.4,1.25,lift(1130))],
  enel_god: [skill('bolt','line',71,4,.92,stun(1200)),skill('nova','circle',95,8.4,1.24,silence(1810)),
    skill('bolt','circle',120,10.2,1.48,stun(1480))],
  magellan_venom: [skill('eruption','cone',26,12,.73,silence(1750)),skill('eruption','circle',34,9,.94,silence(2160))],
  marco_phoenix: [skill('comet','line',78,4.2,1.04,lift(920),'flight'),skill('comet','circle',99,7.4,1.2,push(8),'flight'),
    skill('nova','circle',120,9,1.48,stun(1300),'flight')],
  doflamingo_string: [skill('blade','line',39,3.4,.56,root(1320)),skill('prison','ring',41,11,.85,root(1940)),
    barrage('cone',36,14,.8,6,.24)],
  kizaru_light: [beam('circle',70,6.8,.91,6,.24,'flight'),beam('circle',92,8,1.15,7,.25,'flight')],
  akainu_magma: [sustained('eruption','cone',51,17,1.02,5,.32),sustained('eruption','circle',65,10.8,1.28,6,.34)],
  aokiji_frost: [skill('prison','cone',32,16,.76,root(1690)),skill('prison','circle',47,10.5,1.08,stun(1550))],
  katakuri_mochi: [barrage('line',24,4,.54,6,.24),skill('vortex','circle',32,7.7,.79,root(1530)),
    skill('quake','circle',33,7.4,.94,grip,'flight')],
  fujitora_gravity: [skill('tide','cone',27,13,.68,push(8)),skill('comet','circle',67,9,1.15,stun(1460)),
    skill('quake','circle',85,11,1.42,stun(1700))],
  kaido: [skill('quake','circle',26,7.2,.78,stun(1400),'flight'),beam('line',60,6.5,.8,7,.35),
    skill('quake','circle',40,8.6,.94,{kind:'knockback',durationMs:820,distanceM:14,secondary:{kind:'airborne',durationMs:820,liftHeightM:2.85}},'flight'),beam('cone',84,19,.86,8,.30)],
  bigmom_soul: [skill('blade','line',30,10.4,.76,push(7)),skill('blade','cone',36,16,.87,push(8))],
  lucci_cp0: [skill('blade','cone',24,11,.6,push(6)),
    skill('blade','line',29,3.6,.66,lift(980),'dash'),
    {...skill('quake','circle',0,8.8,.78,stun(1260),'flight'),self:true,channel:{pulses:4,interval:.2}}],
  loki_elbaf: [skill('bolt','circle',31,7,.82,stun(1290)),skill('quake','line',41,5.4,.72,grip,'dash'),
    skill('vortex','cone',38,16,.86,pull),beam('line',82,10,.88,8,.32)],
  sengoku_buddha: [skill('nova','cone',24,12,.69,push(7)),skill('nova','circle',33,9.4,.93,push(8))],
  shanks_crimson: [skill('blade','line',32,3.7,.52,stun(1180)),skill('blade','line',43,4.4,.62,silence(2020),'dash')],
  garp_fist: [skill('comet','cone',36,16,.87,push(8)),skill('quake','circle',56,10.5,1.13,stun(1520),'flight')],
  whitebeard_quake: [skill('quake','cone',26,14,.72,stun(1350)),skill('tide','line',56,8,.98,push(8)),
    skill('quake','circle',49,12,1.26,grip)],
  blackbeard_dark: [skill('vortex','cone',30,15,.82,grip),skill('vortex','circle',43,10.8,1.02,
    {kind:'pull',durationMs:540,distanceM:8,secondary:silence(1840)})],
  rayleigh_dark: [skill('blade','line',27,3.9,.48,silence(1420),'dash'),skill('nova','ring',36,10,.73,stun(1390))],
  roger_king: [skill('blade','cone',31,12,.69,push(8)),skill('blade','line',50,5.5,.78,push(8),'dash')],
};
// Base recovery per form. Long range, wide control and sustained pressure
// get longer downtime than short range or narrow opening attacks.
const cooldowns: Record<FighterId, number[]> = {
  luffy: [12,19,24], luffy_post_ts: [22,25,30,39,60],
  zoro: [11,23,32], zoro_pre_ts: [5,14,20],
  sanji: [16,29,38], sanji_pre_ts: [13,18],
  nami_pre_ts: [24,28], nami_storm: [36,44],
  usopp_sogeking: [30,36], usopp_snipe: [41,52],
  chopper_pre_ts: [16,24,30], chopper_monster: [20,28,40],
  robin_pre_ts: [25,31], robin_bloom: [34,42],
  franky_pre_ts: [19,25], franky_cyborg: [30,37,42],
  brook_pre_ts: [15,21], brook_soul: [23,32],
  jinbe_tide: [25,32], boa_empress: [27,36],
  smoker_white: [27,35], law_surgeon: [32,42],
  ace_flame: [20,30,45], enel_god: [36,46,58],
  magellan_venom: [24,34], marco_phoenix: [38,45,56],
  doflamingo_string: [18,31,40], kizaru_light: [41,54],
  akainu_magma: [43,57], aokiji_frost: [34,45],
  katakuri_mochi: [20,28,36], fujitora_gravity: [23,42,55],
  kaido: [32,45,40,60], bigmom_soul: [40,35],
  lucci_cp0: [14,18,28], loki_elbaf: [29,32,38,59],
  sengoku_buddha: [21,34], shanks_crimson: [19,35],
  garp_fist: [29,44], whitebeard_quake: [30,39,54],
  blackbeard_dark: [35,48], rayleigh_dark: [16,33], roger_king: [24,40],
};
const rageFreeFighters = new Set<FighterId>([
  'nami_pre_ts', 'nami_storm', 'usopp_sogeking', 'usopp_snipe',
  'chopper_pre_ts', 'chopper_monster', 'robin_pre_ts', 'robin_bloom',
  'franky_pre_ts', 'brook_pre_ts', 'brook_soul', 'smoker_white',
]);

export function usesRageForSkills(id:FighterId) {
  return !rageFreeFighters.has(id);
}

// Other fighters may have an individual ultimate with an adjusted cost.
const rageOverrides: Partial<Record<FighterId, (number | undefined)[]>> = {
  luffy_post_ts: [undefined,undefined,undefined,undefined,0],
  zoro_pre_ts: [undefined,100],
  sanji_pre_ts: [0,150],
  franky_cyborg: [0,150,200],
  law_surgeon: [0,150],
  jinbe_tide: [100,200], lucci_cp0: [100,150,200],
};
for (const id of Object.keys(kits) as FighterId[]) {
  kits[id].forEach((spec, index) => {
    wide(spec);
    const technique=techniques[id][index];
    spec.technique = technique.zone
      ? {...technique,precisionBonusPct:precisionDamagePct[id]??22}
      : technique;
    if(spec.motion!=='cast'){
      if(id==='sanji'||id==='sanji_pre_ts')spec.travel='skyStep';
      if(id==='lucci_cp0'||id==='chopper_monster')spec.travel='pounce';
      if(id==='zoro'||id==='zoro_pre_ts'||id==='rayleigh_dark')spec.travel='draw';
      if(id==='garp_fist'||id==='kaido'||id==='katakuri_mochi')spec.travel='dive';
      if(id==='kaido' && index===2)spec.travel='spin';
      if(id==='shanks_crimson')spec.travel='flash';
      if(id==='kizaru_light')spec.travel='soar';
      if(id==='loki_elbaf')spec.travel='thunder';
    }
    if(chargeKits[id]?.gatedForm===index)spec.requiredPassiveStacks=passives[id][1];
    spec.cooldownSec = cooldowns[id][index];
    spec.rageCost = usesRageForSkills(id) ? rageOverrides[id]?.[index] : 0;
  });
}
// The cobra ends where it is pointed at: from there it turns on somebody else.
const cobra = {...wide(skill('bolt','line',52,4,.68,push(7))),full:false,technique:snakeTechnique,cooldownSec:41};

/** How close an enemy must be for the R to land: its range, or its radius when it strikes around the hero. */
export function ultimateReach(spec:UltimateSpec){
  return spec.self ? spec.radius*.85 : spec.range;
}

export function ultimateCooldownSeconds(spec:UltimateSpec, hastePct:number) {
  return spec.cooldownSec * Math.max(.55,1-hastePct/100);
}
export function ultimateSpec(id:FighterId, form:number, snake=false):UltimateSpec {
  if (id==='luffy_post_ts' && form===3 && snake) return cobra;
  const bank=kits[id];
  return bank[Math.max(0,Math.min(bank.length-1,form))] ?? bank[0];
}

export function aimUltimate(spec:UltimateSpec, origin:AimPoint, target:AimPoint,
  bounds:number, square:boolean):UltimateCast | null {
  const {x,z}=spec.self ? origin : target;
  if (![x,z,origin.x,origin.z].every(Number.isFinite)) return null;
  const d=Math.hypot(x-origin.x,z-origin.z);
  if (spec.full && d>=.4) {
    // All the way in that direction, or to the border of the map.
    let far=spec.range;
    const kx=(x-origin.x)/d,kz=(z-origin.z)/d;
    if (square) {for (const [o,k] of [[origin.x,kx],[origin.z,kz]]) if (Math.abs(k)>1e-6) far=Math.min(far,(bounds*Math.sign(k)-o)/k);}
    else {
      const along=origin.x*kx+origin.z*kz,rest=bounds*bounds-origin.x*origin.x-origin.z*origin.z;
      far=Math.min(far,-along+Math.sqrt(Math.max(0,along*along+rest)));
    }
    // With the border right behind it there is still something to see and to be struck by.
    far=Math.min(spec.range,Math.max(square?6:.5,far));
    return {spec,origin:{x:origin.x,z:origin.z},target:{x:origin.x+(x-origin.x)/d*far,z:origin.z+(z-origin.z)/d*far}};
  }
  if (d>spec.range+.001 || (d<.4 && (spec.shape==='cone' || spec.shape==='line'))) return null;
  if ((square? Math.max(Math.abs(x),Math.abs(z)):Math.hypot(x,z))>bounds) return null;
  return {spec,origin:{x:origin.x,z:origin.z},target:{x,z}};
}

/** A line or cone strikes this far past the point it was aimed at, so that whoever stands under the pointer is always part of it. */
export const LINE_END=1.6;
export const tailOf=(s:Pick<UltimateSpec,'tail'>)=>s.tail??LINE_END;

export function ultimateHits({spec,origin,target,also,stage}:UltimateCast, unit:AimPoint):boolean {
  const d=Math.hypot(unit.x-target.x,unit.z-target.z);
  if(also?.length && spec.shape==='circle' && also.some(q=>Math.hypot(unit.x-q.x,unit.z-q.z)<=spec.radius))return true;
  if (spec.shape==='circle' || spec.shape==='ring')
    return d<=spec.radius && (spec.shape==='circle'||d>=spec.radius*.44);
  const dx=target.x-origin.x,dz=target.z-origin.z;
  const len=Math.hypot(dx,dz);
  if (len<.4) return false;
  const x=unit.x-origin.x,z=unit.z-origin.z;
  const forward=(x*dx+z*dz)/len;
  const width=spec.shape==='cone'?coneHalf(spec,forward):spec.radius;
  // Further presses are thrown from close by: whoever stands in contact with the hero is part of it.
  return forward>=(stage?-2.2:0) && forward<=len+tailOf(spec) && Math.abs(x*dz-z*dx)/len<=width+.001;
}

function dashStep(x:number){
  const t=Math.min(1,Math.max(0,x));
  return t*t*(3-2*t);
}

/** Radians per second a running beam or volley can be turned. Long ones turn slower; 0 = fixed. */
export function steerRate(spec:UltimateSpec){
  if(!spec.channel || spec.motion!=='cast' || (spec.shape!=='line' && spec.shape!=='cone'))return 0;
  return Math.min(.6,Math.max(.16,14/spec.range));
}

/** Turns a running cast around its origin towards `aim`, at most as fast as it allows. */
export function steerCast(cast:UltimateCast,aim:AimPoint,dt:number){
  const rate=steerRate(cast.spec),{origin:o,target:q}=cast;
  if(!rate || !(dt>0) || !Number.isFinite(aim.x) || !Number.isFinite(aim.z) || Math.hypot(aim.x-o.x,aim.z-o.z)<.8)return false;
  const from=Math.atan2(q.x-o.x,q.z-o.z);
  let turn=Math.atan2(aim.x-o.x,aim.z-o.z)-from;
  if(turn>Math.PI)turn-=2*Math.PI;
  if(turn<-Math.PI)turn+=2*Math.PI;
  if(Math.abs(turn)<1e-4)return false;
  const yaw=from+Math.max(-rate*dt,Math.min(rate*dt,turn)),length=Math.hypot(q.x-o.x,q.z-o.z);
  // The cast itself is kept: hit ledgers and visuals hold on to it.
  q.x=o.x+Math.sin(yaw)*length;
  q.z=o.z+Math.cos(yaw)*length;
  return true;
}

// Targets at the centre inherit the approach direction instead of a random side.
export function spinLaunchDirection(cast:UltimateCast,unit:AimPoint){
  const x=unit.x-cast.target.x,z=unit.z-cast.target.z;
  if(x*x+z*z>.25)return {x,z};
  const dx=cast.target.x-cast.origin.x,dz=cast.target.z-cast.origin.z;
  return Math.hypot(dx,dz)>.001?{x:dx,z:dz}:{x:0,z:1};
}

export function clubSpinYaw(progress:number){
  const t=Math.min(1,Math.max(0,(progress-.08)/.92));
  return 4*Math.PI*t*t*(2-t);
}

/** Height at which a `soar` hangs in the air while its pulses fall. */
export const SOAR_HEIGHT=8.5;

/** `progress` counts in wind-ups; only a `soar` still moves after 1, until its last pulse. */
export function ultimateTravel(cast:UltimateCast, progress:number) {
  const t=Math.max(0,Math.min(1,progress));
  let u=cast.spec.phantom ? .48*dashStep((t-.07)/.31)+.52*dashStep((t-.56)/.40)
    : cast.spec.motion==='dash'?Math.min(1,Math.max(0,(t-.42)/.58)):t*t*(3-2*t);
  // Change the approach, keeping the selected hit area, landing and impact beat fixed.
  const height=cast.spec.self ? 8.5 : Math.min(16,5+cast.spec.range*.12);
  let y=cast.spec.motion==='flight'?4*t*(1-t)*height:0;
  switch(cast.spec.travel){
    case 'spin':u=dashStep(t/.91);y=height*.64*dashStep(t/.39)*(1-dashStep((t-.47)/.53));break;
    case 'skyStep':
      u=.38*dashStep((t-.04)/.33)+.62*dashStep((t-.53)/.47);
      if(y>0)y*=1+.28*Math.sin(3*Math.PI*t);
      break;
    case 'pounce':u=.32*dashStep(t/.3)+.68*dashStep((t-.54)/.46);break;
    case 'draw':u=dashStep((t-.55)/.34);break;
    case 'dive':u=dashStep(t/.94);y=height*dashStep(t/.42)*(1-dashStep((t-.52)/.48));break;
    case 'flash':u=dashStep((t-.32)/.24);break;
    case 'soar':{
      // Leaves as light, crosses in a blink, stays up while the rays fall and dives with the last one.
      const hold=channelDuration(cast.spec)/cast.spec.windup;
      const dive=hold>0?dashStep((progress-1-hold*.8)/(hold*.2)):dashStep((t-.7)/.3);
      u=dashStep((t-.3)/.42);
      y=(SOAR_HEIGHT+.35*Math.sin(Math.max(0,progress-1)*5))*dashStep(t/.36)*(1-dive);
      break;
    }
    case 'thunder':u=dashStep(t*t);break;
  }
  return {x:cast.origin.x+(cast.target.x-cast.origin.x)*u,z:cast.origin.z+(cast.target.z-cast.origin.z)*u,y};
}

// Aim into the path of the opponent, put a ring's damaging band on them,
// and let a short line extend slightly past them to account for movement.
export function botUltimatePoint(spec:UltimateSpec,origin:AimPoint,enemy:AimPoint):AimPoint {
  if (spec.self) return {x:origin.x,z:origin.z};
  const dx=enemy.x-origin.x,dz=enemy.z-origin.z;
  const d=Math.hypot(dx,dz);
  const offset=spec.radius*.7;
  const length=spec.shape==='ring' ? (d>offset?d-offset:d+offset)
    : spec.shape==='circle' ? d : d+1.8;
  const t=Math.min(spec.range,length)/Math.max(.001,d);
  return {x:origin.x+dx*t,z:origin.z+dz*t};
}
