import type { FighterId } from './economyCatalog';
import type { AimPoint, UltimateCast, UltimateSpec } from './ultimateTargeting';

export type Precision = 'core'|'edge'|'axis'|'tip'|'near'|'belt';
export type Technique = {
  zone?: Precision;
  precisionBonusPct?: number;
  trait?: 'drain'|'rescue'|'phoenix'|'guard'|'cleanse'|'hunt'|'resolve'|'wound'|'rupture'|'haste'|'burn';
};
const core:Technique={zone:'core'}, edge:Technique={zone:'edge'}, axis:Technique={zone:'axis'},
  tip:Technique={zone:'tip'}, near:Technique={zone:'near'}, belt:Technique={zone:'belt'};
const hunt:Technique={trait:'hunt'}, resolve:Technique={trait:'resolve'},
  drain:Technique={trait:'drain'}, guard:Technique={trait:'guard'}, rescue:Technique={trait:'rescue'},
  phoenix:Technique={trait:'phoenix'}, cleanse:Technique={trait:'cleanse'}, wound:Technique={trait:'wound'},
  rupture:Technique={trait:'rupture'}, haste:Technique={trait:'haste'};
const burn:Technique={trait:'burn'};

// Ordered by form, including both pre- and post-timeskip kits. Each form keeps its own CC.
export const techniques: Record<FighterId, readonly Technique[]> = {
  luffy:[near,axis,core],
  luffy_post_ts:[core,axis,tip,edge,{...core,...resolve}],
  zoro:[tip,near,{...axis,...hunt}], zoro_pre_ts:[axis,tip,near],
  sanji:[core,edge,{...core,...hunt}],sanji_pre_ts:[near,axis],
  nami_pre_ts:[edge,tip],nami_storm:[axis,{...edge,...haste}],
  usopp_sogeking:[core,axis],usopp_snipe:[{...core,...hunt},edge],
  chopper_pre_ts:[near,rescue,guard],chopper_monster:[rescue,resolve,{...core,...guard}],
  robin_pre_ts:[edge,core],robin_bloom:[core,{...edge,...wound}],
  franky_pre_ts:[near,tip],franky_cyborg:[axis,tip,{...axis,...rupture}],
  brook_pre_ts:[tip,axis],brook_soul:[{...axis,...haste},tip],
  jinbe_tide:[cleanse,{...tip,...guard}],boa_empress:[axis,core],
  smoker_white:[edge,belt],law_surgeon:[rescue,{...core,...rupture}],
  ace_flame:[tip,belt,{...core,...resolve}],enel_god:[axis,edge,{...core,...hunt}],
  magellan_venom:[{...near,...wound},{...edge,...wound}],
  marco_phoenix:[phoenix,cleanse,{...core,...phoenix}],
  doflamingo_string:[axis,belt,tip],kizaru_light:[edge,{...core,...haste}],
  akainu_magma:[{...axis,...wound},{...edge,...hunt}],
  aokiji_frost:[tip,{...edge,...guard}],katakuri_mochi:[axis,edge,core],
  fujitora_gravity:[near,core,edge],
  kaido:[resolve,axis,{...core,...resolve},tip],
  bigmom_soul:[drain,{...near,...drain}],lucci_cp0:[hunt,tip,{...core,...hunt}],
  loki_elbaf:[core,tip,axis,{...axis,...rupture}],
  sengoku_buddha:[guard,{...edge,...guard}],shanks_crimson:[tip,{...axis,...hunt}],
  garp_fist:[tip,{...edge,...resolve}],whitebeard_quake:[near,tip,{...core,...resolve}],
  blackbeard_dark:[drain,{...core,...drain}],rayleigh_dark:[axis,belt],
  roger_king:[{...tip,...burn},{...axis,...resolve,...burn}],
};
export const snakeTechnique:Technique={zone:'tip',trait:'hunt'};

export const precisionDamagePct:Partial<Record<FighterId,number>>={
  luffy:18,luffy_post_ts:27,zoro:30,zoro_pre_ts:29,sanji:28,sanji_pre_ts:25,
  nami_pre_ts:18,nami_storm:20,usopp_sogeking:30,usopp_snipe:32,
  chopper_pre_ts:18,chopper_monster:20,robin_pre_ts:19,robin_bloom:23,
  franky_pre_ts:18,franky_cyborg:20,brook_pre_ts:27,brook_soul:25,
  jinbe_tide:18,boa_empress:24,smoker_white:19,law_surgeon:29,
  ace_flame:22,enel_god:18,magellan_venom:20,marco_phoenix:19,
  doflamingo_string:26,kizaru_light:24,akainu_magma:18,aokiji_frost:19,
  katakuri_mochi:30,fujitora_gravity:18,kaido:20,bigmom_soul:18,
  lucci_cp0:28,loki_elbaf:20,sengoku_buddha:18,shanks_crimson:29,
  garp_fist:20,whitebeard_quake:18,blackbeard_dark:18,rayleigh_dark:29,roger_king:30,
};

// Local coordinates, in metres. The same thresholds drive the aim shader and the hit resolver.
export const PRECISION_RATIO={core:.32, edge:.76, axis:.30, tip:.78, near:.38, belt:.80};
/** Half the breadth of a cone at a distance from where it begins. */
export function coneHalf(s:Pick<UltimateSpec,'mouth'|'radius'|'range'>,forward:number){
  const from=s.mouth??0;
  return from+(s.radius-from)*Math.max(0,forward)/s.range;
}

/** Whatever always runs its whole range cannot be laid so that it ends on somebody: there the far half counts as its tip. */
export const precisionRatio=(s:UltimateSpec):number=>s.technique?.zone ? s.technique.zone==='tip' && s.full ? .5 : PRECISION_RATIO[s.technique.zone] : 0;
export function precisionHit({origin:o,target:q,spec:s}:UltimateCast, point:AimPoint) {
  const zone=s.technique?.zone;
  if (!zone) return false;
  const threshold=precisionRatio(s);
  if(zone==='core'||zone==='edge'||zone==='belt'){
    const d=Math.hypot(point.x-q.x,point.z-q.z)/s.radius;
    return zone==='core'?d<=threshold:d>=threshold;
  }
  const dx=q.x-o.x,dz=q.z-o.z,x=point.x-o.x,z=point.z-o.z;
  const span=Math.hypot(dx,dz);
  if(span<.4)return false;
  const t=(dx*x+dz*z)/(span*span);
  if(zone==='tip')return t>=threshold;
  if(zone==='near')return t<=threshold;
  return Math.abs(x*dz-z*dx)/span<=threshold*(s.shape==='cone'?coneHalf(s,t*span):s.radius);
}

type Health={hp:number;maxHp:number};
// Hero hits only. Conditional bonuses never multiply each other.
export function ultimateDamage(cast:UltimateCast,point:AimPoint,caster:Health,target:Health,base:number){
  const trait=cast.spec.technique?.trait;
  let bonus=precisionHit(cast,point)?(cast.spec.technique?.precisionBonusPct??22):0;
  if(trait==='hunt' && target.hp<=target.maxHp*.35)bonus+=18;
  if(trait==='resolve' && caster.hp<=caster.maxHp*.4)bonus+=18;
  return Math.round(base*(100+bonus)/100);
}

export const SUPPORT_RADIUS=12;
export function supportHeal(spec:UltimateSpec, unit:Health) {
  const trait=spec.technique?.trait;
  return trait==='phoenix'?Math.round(.085*unit.maxHp):
    trait==='rescue'?Math.round(.20*Math.max(0,unit.maxHp-unit.hp)):0;
}
export function drainHeal(spec:UltimateSpec,lostHp:number) {
  return spec.technique?.trait==='drain'? Math.round(.30*Math.max(0,lostHp)):0;
}

const zones:Record<Precision,[string,string]>={
  core:['tâm','center'],edge:['vành ngoài','outer edge'],axis:['trục giữa','center line'],
  tip:['22% cuối tầm chọn','last 22% of the cast'],near:['38% đầu tầm chọn','first 38% of the cast'],belt:['mép xa của vòng','outer rim'],
};
const traits:Record<NonNullable<Technique['trait']>,[string,string]>={
  drain:['Hút 30% máu thực mất của tướng địch','Drain 30% of enemy hero HP lost'],
  rescue:['Hồi 20% máu đã mất cho mình khi trúng tướng. 5v5 hồi khi chiêu đáp, thêm đồng đội yếu nhất gần đích','Recover 20% missing HP on hero hit. In 5v5 heal on impact, also healing the weakest nearby ally'],
  phoenix:['Trúng tướng hồi 8,5% máu tối đa. 5v5 hồi khi đáp cho mình và đồng đội gần đích','Heal 8.5% max HP on hero hit. In 5v5 heal yourself and nearby allies on landing'],
  guard:['5v5 · Khiên 9% máu tối đa trong 3 giây cho mình và đồng đội gần đích','5v5 · Shield yourself and nearby allies for 9% max HP for 3s'],
  cleanse:['5v5 · Giải khống chế cho mình và đồng đội gần đích','5v5 · Cleanse yourself and allies near impact'],
  wound:['5v5 · Giảm 40% hồi máu trong 4 giây','5v5 · Reduce healing by 40% for 4s'],
  rupture:['5v5 · Đòn đầu phá khiên','5v5 · First contact breaks shields'],
  haste:['5v5 · Mình và đồng đội gần đích chạy nhanh hơn 25% trong 2 giây','5v5 · You and nearby allies gain 25% speed for 2s'],
  burn:['Thiêu đốt mục tiêu 4,5 giây, sát thương cháy cộng dồn theo thời gian','Burns the target for 4.5s with damage over time'],
  hunt:['+18% sát thương khi địch còn ≤35% máu','+18% damage against enemies at ≤35% HP'],
  resolve:['+18% sát thương khi bản thân còn ≤40% máu','+18% damage while at ≤40% HP'],
};
export function ultimateHint(s:UltimateSpec,en:boolean) {
  const {zone,trait}=s.technique??{};
  const index=en?1:0;
  const precision=s.technique?.precisionBonusPct??22;
  const aim=zone?(en?'Gold · ':'Vùng vàng · ')+(zone==='tip' && s.full?['nửa xa của chiêu','far half of the cast']:zones[zone])[index]+(en?` +${precision}% vs heroes`:` +${precision}% sát thương lên tướng`):'';
  return [aim,trait?traits[trait][index]:''].filter(Boolean).join('  ·  ');
}
export function supportArea(s:UltimateSpec) {
  const trait=s.technique?.trait;
  return trait==='guard'||trait==='rescue'||trait==='phoenix'||trait==='cleanse'||trait==='haste';
}
export function ultimateDifficulty(s:UltimateSpec,en:boolean) {
  const score=(s.requiredPassiveStacks?2:0)+Number(!!s.technique?.zone)+Number(s.shape==='ring'||s.motion!=='cast'||s.range>=49)+Number((s.slim??s.radius)<=4.5||s.windup>=.9||!!s.technique?.trait) - Number(supportArea(s));
  return (en?['Easy','Moderate','Hard','Expert']:['Dễ','Vừa','Khó','Rất khó'])[Math.max(0,Math.min(3,score))];
}
