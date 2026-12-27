import type { FighterId } from './economyCatalog';
import type { CrowdControlSpec } from './crowdControl';
import { ultimateDifficulty, type Technique } from './ultimateTechniques.ts';
import { channelDuration, ultimateSpec, type AimPoint, type UltimateCast, type UltimateMotion,
  type UltimateShape, type UltimateSpec, type UltimateTheme } from './ultimateTargeting.ts';

/**
 * Every R is played in more than one press. The first press is the aimed cast in ultimateTargeting;
 * this file says what the button does afterwards, for each form of each hero.
 *
 * All modes share the rules below. The host (match simulation, duel server, offline duel) keeps a
 * StepState next to the running R, asks `stepCast` what a press fires and resolves it as another
 * `UltimateCast`. The client only ever sends where the pointer is.
 */
export type StepKind = 'burst'|'chase'|'mark'|'field'|'charge'|'swap'|'throw'|'chain'|'guard'|'recall'|'bend'|'decoy';

export interface StepPlan {
  kind: StepKind;
  vi: string;
  en: string;
  /** What each further press fires; the last entry repeats. */
  strikes: UltimateSpec[];
  /** Damage of one further press, as a share of the whole R. A charge adds up to this much. */
  share: number;
  /** Share of the damage the first part keeps. */
  first: number;
  presses: number;
  /** How long a press stays open. */
  openMs: number;
  /** Goes off without the button when the time is up. */
  auto?: boolean;
  /** Zones: slow inside, damage per half second as a share of the R, and what they do besides. */
  zone?: { radius:number; slowPct:number; tick:number; own?:boolean; heals?:boolean; follows?:boolean; pulls?:boolean };
  /** Throws: how far, and whether everybody who was hit goes. */
  toss?: { reach:number; all?:boolean };
  /** Marks: how far the blast reaches around each marked hero is the radius of the strike. */
  /** The hero itself goes back (instead of a weapon coming home). */
  self?: boolean;
  /** Stances and returns that also look after allies. */
  aids?: boolean;
  drains?: boolean;
}

const stun=(durationMs:number):CrowdControlSpec=>({kind:'stun',durationMs});
const lift=(durationMs:number,liftHeightM=3):CrowdControlSpec=>({kind:'airborne',durationMs,liftHeightM});
const push=(distanceM:number):CrowdControlSpec=>({kind:'knockback',durationMs:360,distanceM,secondary:stun(420)});
const root=(durationMs:number):CrowdControlSpec=>({kind:'root',durationMs});
const mute=(durationMs:number):CrowdControlSpec=>({kind:'silence',durationMs,secondary:{kind:'slow',durationMs,slowPct:.3}});
const slow=(durationMs:number,slowPct=.35):CrowdControlSpec=>({kind:'slow',durationMs,slowPct});
const drag=(distanceM:number):CrowdControlSpec=>({kind:'pull',durationMs:420,distanceM,secondary:stun(480)});

const strike=(theme:UltimateTheme,shape:UltimateShape,range:number,radius:number,windup:number,cc:CrowdControlSpec,
  motion:UltimateMotion='cast',travel?:UltimateSpec['travel'],technique?:Technique):UltimateSpec=>
  // As broad as the first part is: see `wide`.
  ({theme,shape,range,radius:shape==='ring'||radius<2?radius:Math.round(10*(shape==='line'?Math.max(radius,.8*radius+1.6):shape==='cone'?1.12*radius:Math.max(radius,.8*radius+2.4)))/10,
    windup,cc,motion,cooldownSec:0,rageCost:0,...(travel?{travel}:{}),...(technique?{technique}:{})});

type Extra=Partial<Omit<StepPlan,'kind'|'vi'|'en'|'strikes'>>;
const plan=(kind:StepKind,vi:string,en:string,strikes:UltimateSpec[],base:Omit<StepPlan,'kind'|'vi'|'en'|'strikes'>,extra:Extra={}):StepPlan=>
  ({kind,vi,en,strikes,...base,...extra});

/** While the volley or beam still runs: everything left goes out as one blow in the same shape. */
const burst=(vi:string,en:string,cc:CrowdControlSpec,x?:Extra)=>
  plan('burst',vi,en,[strike('nova','cone',1,1,.2,cc)],{first:.86,share:.3,presses:1,openMs:4000},x);
/** Fly after a hero the first part has hit. */
const chase=(vi:string,en:string,s:UltimateSpec,x?:Extra)=>
  plan('chase',vi,en,[s],{first:.8,share:.42,presses:1,openMs:2300},x);
/** Heroes that were hit carry a seal which ripens until it is set off. */
const mark=(vi:string,en:string,s:UltimateSpec,x?:Extra)=>
  plan('mark',vi,en,[s],{first:.82,share:.38,presses:1,openMs:2800,auto:true},x);
/** Something stays where the R landed. */
const field=(vi:string,en:string,s:UltimateSpec,zone:Partial<NonNullable<StepPlan['zone']>>={},x?:Extra)=>
  plan('field',vi,en,[s],{first:.8,share:.34,presses:1,openMs:3200},
    {zone:{radius:s.radius,slowPct:.3,tick:.03,...zone},...x});
/** The R is held back and grows until the button is pressed again. */
const charge=(vi:string,en:string,x?:Extra)=>
  plan('charge',vi,en,[],{first:.72,share:.58,presses:1,openMs:1900,auto:true},x);
/** Whoever was hit hangs in the air and is thrown towards the pointer. */
const toss=(vi:string,en:string,reach:number,s:UltimateSpec,x?:Extra&{all?:boolean})=>{
  const {all,...rest}=x??{};
  return plan('throw',vi,en,[s],{first:.8,share:.46,presses:1,openMs:1150,auto:true},{toss:{reach,all},...rest});
};
/** Several short, aimed strikes; a takedown grants one more. */
const chain=(vi:string,en:string,presses:number,strikes:UltimateSpec|UltimateSpec[],x?:Extra)=>
  plan('chain',vi,en,Array.isArray(strikes)?strikes:[strikes],{first:.76,share:presses>2?.2:.27,presses,openMs:1900},x);
/** Stops the next blow and answers it. */
const guard=(vi:string,en:string,s:UltimateSpec,x?:Extra)=>
  plan('guard',vi,en,[s],{first:.84,share:.56,presses:1,openMs:2600},x);
/** Comes back along the way it went. */
const recall=(vi:string,en:string,s:UltimateSpec,x?:Extra)=>
  plan('recall',vi,en,[s],{first:.8,share:.44,presses:1,openMs:2400},x);
/** Steps aside and leaves a double that goes off. */
const decoy=(vi:string,en:string,s:UltimateSpec,x?:Extra)=>
  plan('decoy',vi,en,[s],{first:.82,share:.4,presses:1,openMs:2500},x);

const plans:Record<FighterId,StepPlan[]>={
  luffy:[burst('Gomu Gomu no Bazooka','Gomu Gomu no Bazooka',push(7)),
    chase('Gomu Gomu no Rocket','Gomu Gomu no Rocket',strike('comet','circle',30,4,.42,lift(620),'flight','dive')),
    charge('Thổi căng Bone Balloon','Bone Balloon')],
  luffy_post_ts:[mark('Ryuo: Phá từ bên trong','Ryuo: Inner Burst',strike('comet','circle',34,3.6,.3,stun(620))),
    burst('Red Hawk','Red Hawk',push(8)),
    charge('Thổi căng hai nắm đấm','Twin Bone Balloon'),
    chain('Boundman: Nảy đàn hồi','Boundman Bounce',2,strike('comet','circle',16,4.8,.44,stun(480),'flight','dive')),
    toss('Quăng như đồ chơi','Toon Toss',10,strike('quake','circle',14,5.4,.46,stun(620)))],
  zoro:[chain('Oni Giri','Oni Giri',2,strike('blade','line',14.5,2.7,.3,slow(700),'dash','draw')),
    mark('Asura: Makyusen','Asura: Makyusen',strike('blade','circle',34,3.4,.28,stun(560))),
    chase('Ichidai Sanzen','Ichidai Sanzen',strike('blade','circle',34,4.2,.44,push(6),'dash','draw'),{share:.48})],
  zoro_pre_ts:[guard('Iai: Shishi Sonson','Iai: Shishi Sonson',strike('blade','line',16,2.6,.22,stun(900),'dash','flash')),
    mark('Kaen: Vết chém bốc lửa','Kaen: Burning Cut',strike('eruption','circle',34,3.4,.3,slow(1200,.4))),
    chain('Quỷ Khí Cửu Đao','Nine-Blade Rush',2,strike('blade','line',11,3.2,.32,slow(800),'dash','draw'))],
  sanji:[chase('Concassé','Concassé',strike('comet','circle',30,3.8,.46,lift(560),'flight','skyStep')),
    chain('Sky Walk: Flambage','Sky Walk: Flambage',2,strike('eruption','circle',14,4,.38,slow(800),'flight','skyStep')),
    toss('Boeuf Burst: Đá văng','Boeuf Burst: Launch',12,strike('comet','circle',16,4.6,.42,stun(560)))],
  sanji_pre_ts:[burst('Veau Shot','Veau Shot',push(6)),
    chase('Premier Hachis','Premier Hachis',strike('barrage','circle',26,3.8,.4,lift(560),'dash','skyStep'))],
  nami_pre_ts:[field('Thunderbolt Tempo','Thunderbolt Tempo',strike('bolt','circle',60,6.4,.34,stun(820)),{slowPct:.25}),
    decoy('Mirage Tempo','Mirage Tempo',strike('bolt','circle',9,4.8,.6,stun(700)))],
  nami_storm:[mark('Zeus: Sét truy đuổi','Zeus: Homing Bolt',strike('bolt','circle',66,3.6,.32,stun(520))),
    field('Mây Zeus bám đuổi','Stalking Zeus',strike('bolt','circle',90,7,.34,stun(700)),{slowPct:.22,follows:true})],
  usopp_sogeking:[decoy('Kemuri Boshi','Kemuri Boshi',strike('nova','circle',10,5.4,.55,mute(1100))),
    charge('Kéo căng Kabuto','Full-Draw Kabuto')],
  usopp_snipe:[field('Pop Green: Take Javelin','Pop Green: Take Javelin',strike('bloom','circle',120,6.4,.36,lift(820)),{slowPct:.35,tick:.02}),
    mark('Thần Nhãn: Phát thứ hai','Second Shot',strike('comet','circle',130,2.8,.42,push(5)),{share:.42})],
  chopper_pre_ts:[guard('Guard Point','Guard Point',strike('comet','circle',12,4.6,.2,push(6)),{aids:true}),
    chain('Jumping Point','Jumping Point',2,strike('bloom','circle',12,4.2,.4,slow(800),'flight','pounce')),
    toss('Quái thú ném','Monster Throw',9,strike('quake','circle',13,4.8,.44,stun(600)))],
  chopper_monster:[chase('Kung Fu Point','Kung Fu Point',strike('barrage','circle',26,4,.42,lift(560),'dash','pounce')),
    burst('Horn Point','Horn Point',push(7)),
    toss('Bạo Chúa nghiền ném','Tyrant Slam',9,strike('quake','circle',14,5.6,.46,stun(700)))],
  robin_pre_ts:[mark('Clutch','Clutch',strike('bloom','circle',40,3,.34,stun(720))),
    toss('Delphinium','Delphinium',10,strike('bloom','circle',14,4.4,.5,root(800)),{all:true})],
  robin_bloom:[field('Gigantesco: Stomp','Gigantesco: Stomp',strike('bloom','circle',60,7,.4,stun(780)),{slowPct:.34}),
    mark('Demonio: Grand Clutch','Demonio: Grand Clutch',strike('prison','circle',48,3.8,.36,stun(760)))],
  franky_pre_ts:[charge('Nạp Cola','Cola Charge'),
    recall('Strong Right','Strong Right',strike('comet','line',46,3.2,.32,drag(8)))],
  franky_cyborg:[charge('Nạp Radical Beam','Beam Overcharge'),
    burst('Xả hết Cola','Empty the Tank',push(8)),
    mark('General Left','General Left',strike('comet','circle',50,3.8,.4,push(7)))],
  brook_pre_ts:[chase('Aubade Coup Droit','Aubade Coup Droit',strike('blade','line',30,2.6,.32,slow(900),'dash','flash')),
    mark('Tra kiếm: Yahazu Giri','Sheathe: Yahazu Giri',strike('blade','circle',44,2.8,.34,mute(900)),{share:.44})],
  brook_soul:[mark('Soul Solid','Soul Solid',strike('prison','circle',46,3.4,.34,stun(760))),
    recall('Hồn về xác','Soul Return',strike('blade','line',48,3.6,.4,root(900),'dash','flash'),{self:true})],
  jinbe_tide:[toss('Kairyu Ipponzeoi','Kairyu Ipponzeoi',9,strike('tide','circle',13,5,.46,stun(680))),
    mark('Karakusagawara Seiken','Karakusagawara Seiken',strike('tide','circle',44,4.4,.34,stun(600)))],
  boa_empress:[mark('Đập vỡ hóa đá','Stone Shatter',strike('bloom','circle',34,3.6,.3,push(4))),
    charge('Slave Arrow','Slave Arrow')],
  smoker_white:[toss('Khói siết và quăng','White Grip Toss',9,strike('vortex','circle',13,4.8,.44,mute(900))),
    chase('White Launcher','White Launcher',strike('comet','line',36,3,.36,mute(1100),'dash','thunder'))],
  law_surgeon:[plan('swap','Shambles · Gamma Knife','Shambles · Gamma Knife',[strike('prison','circle',11,4,.3,stun(800),'dash','flash',{zone:'core',precisionBonusPct:22})],
      {first:.8,share:.56,presses:2,openMs:4200},{zone:{radius:9.5,slowPct:0,tick:0}}),
    mark('Shock Wille','Shock Wille',strike('beam','circle',54,3.8,.32,stun(660)))],
  ace_flame:[field('Enkai: Hibashira','Enkai: Hibashira',strike('eruption','circle',60,6.4,.34,lift(820)),{slowPct:.2,tick:.045}),
    mark('Hotarubi: Hidaruma','Hotarubi: Hidaruma',strike('eruption','circle',48,4.4,.32,stun(560))),
    charge('Nuôi lớn mặt trời','Growing Sun')],
  enel_god:[chain('El Thor','El Thor',3,strike('bolt','circle',44,3.6,.38,stun(420))),
    field('Raigo giáng xuống','Raigo Falls',strike('nova','circle',120,9,.44,stun(900)),{slowPct:.18,tick:.02},{auto:true,share:.4}),
    chase('Hóa sét giáng lâm','Thunder Descent',strike('bolt','circle',46,5,.3,lift(620),'flight','thunder'))],
  magellan_venom:[field('Hydra trồi lên','Rising Hydra',strike('eruption','circle',60,6.6,.38,lift(760)),{slowPct:.24,tick:.05}),
    mark('Kinjite: Lây nhiễm','Kinjite Contagion',strike('eruption','circle',46,6,.34,mute(1000)))],
  marco_phoenix:[recall('Lửa tái sinh bay về','Phoenix Return',strike('comet','line',90,4.4,.5,slow(900),'flight','dive'),{self:true,aids:true}),
    guard('Khiên Phượng Hoàng','Phoenix Shield',strike('nova','circle',14,5.4,.22,push(5)),{aids:true}),
    field('Vùng lửa tái sinh','Rebirth Flames',strike('nova','circle',130,8.4,.34,push(6)),{slowPct:.2,heals:true})],
  doflamingo_string:[recall('Thu tơ','String Pull',strike('blade','line',46,3.2,.32,drag(9))),
    field('Lồng chim thu hẹp','Closing Birdcage',strike('prison','ring',60,10,.4,drag(5)),{slowPct:.2,tick:.035}),
    decoy('Black Knight','Black Knight',strike('blade','circle',10,5,.6,root(900)))],
  kizaru_light:[chase('Cước tốc độ ánh sáng','Light-Speed Kick',strike('beam','circle',44,4.2,.28,push(6),'dash','flash')),
    chain('Yata no Kagami','Yata no Kagami',2,strike('beam','line',20,2.8,.28,slow(700),'dash','flash'))],
  akainu_magma:[field('Dai Funka','Dai Funka',strike('eruption','circle',70,7,.4,lift(820)),{slowPct:.2,tick:.05}),
    chase('Meigo','Meigo',strike('eruption','circle',32,4.2,.4,push(6),'dash','thunder'),{share:.46})],
  aokiji_frost:[field('Ice Block: Pheasant Beak','Ice Block: Pheasant Beak',strike('prison','circle',60,7,.36,stun(860)),{slowPct:.45,tick:.02}),
    mark('Ice Time: Vỡ băng','Ice Time: Shatter',strike('prison','circle',54,4,.32,stun(620)))],
  katakuri_mochi:[guard('Thấu thị tương lai','Future Sight',strike('barrage','line',20,3.2,.2,stun(900))),
    field('Nagare Mochi','Nagare Mochi',strike('barrage','circle',50,7.4,.36,push(5)),{slowPct:.4}),
    toss('Mochi dính và quăng','Mochi Sling',10,strike('quake','circle',14,5,.46,root(900)))],
  fujitora_gravity:[field('Jigoku Tabi','Jigoku Tabi',strike('quake','circle',50,7.6,.38,stun(900)),{slowPct:.42,tick:.035}),
    chain('Thiên thạch kế tiếp','Next Meteor',2,strike('comet','circle',50,5.6,.62,stun(560)),{share:.29}),
    charge('Kéo thiên thạch','Pull the Meteor')],
  kaido:[chase('Raimei Hakke','Raimei Hakke',strike('bolt','circle',32,4.6,.34,push(8),'dash','thunder'),{share:.48}),
    burst('Dồn hơi thở rồng','Breath Surge',push(9)),
    chain('Gundari Ryuseigun','Gundari Ryuseigun',2,strike('quake','circle',14,5.6,.42,slow(900),'flight','dive')),
    chase('Hỏa Long giáng','Flame Dragon Dive',strike('eruption','circle',60,7.4,.6,lift(760),'flight','dive'))],
  bigmom_soul:[mark('Life or Treat','Life or Treat',strike('nova','circle',50,3.6,.36,stun(620)),{drains:true}),
    chain('Prometheus & Zeus','Prometheus & Zeus',2,[strike('eruption','circle',38,5.2,.46,slow(1000,.4)),strike('bolt','circle',38,5.2,.4,stun(640))])],
  lucci_cp0:[chain('Soru: Shigan','Soru: Shigan',2,strike('blade','line',15.5,2.5,.26,slow(700),'dash','flash')),
    chase('Rokuogan','Rokuogan',strike('quake','circle',28,4,.36,push(7),'dash','pounce'),{share:.46}),
    mark('Dư chấn Rokuogan','Rokuogan Aftershock',strike('quake','circle',30,4,.3,stun(600)))],
  loki_elbaf:[recall('Gọi búa Ragnir','Ragnir Returns',strike('bolt','line',50,4,.4,lift(560))),
    toss('Xích kéo Elbaf','Elbaf Chain Toss',10,strike('quake','circle',14,5.4,.46,stun(660))),
    field('Hắc dực khép lại','Closing Wings',strike('vortex','circle',0,9.5,.34,stun(860)),{slowPct:.28,own:true}),
    burst('Nuốt chửng bầu trời','Sky Devourer',push(10))],
  sengoku_buddha:[guard('Kim thân trấn thủ','Golden Guard',strike('nova','circle',14,5.6,.24,push(7)),{aids:true}),
    charge('Tụ chưởng Đại Phật','Buddha Palm Charge')],
  shanks_crimson:[field('Haki Bá Vương áp chế','Conqueror’s Pressure',strike('nova','circle',0,9,.3,stun(900)),{slowPct:.3,tick:.02,own:true}),
    chase('Kamusari: Nhát thứ hai','Kamusari: Second Cut',strike('blade','line',38,3.6,.32,push(6),'dash','flash'),{share:.48})],
  garp_fist:[charge('Nén Haki vào nắm đấm','Haki-Loaded Fist'),
    chain('Genkotsu Ryuseigun','Genkotsu Ryuseigun',3,strike('comet','circle',40,4.4,.46,stun(420)))],
  whitebeard_quake:[field('Không gian vỡ vụn','Shattered Air',strike('quake','circle',50,7.8,.36,stun(860)),{slowPct:.24}),
    recall('Sóng rút','Undertow',strike('tide','line',64,7,.5,drag(10))),
    toss('Shima Yurashi: Nghiêng đảo','Island Tilt',10,strike('quake','circle',16,5.4,.5,stun(600)),{all:true})],
  blackbeard_dark:[toss('Liberation','Liberation',10,strike('vortex','circle',15,5.4,.46,stun(620)),{all:true}),
    field('Gura bóp nát hố đen','Quake Implosion',strike('quake','circle',60,9,.4,stun(800)),{slowPct:.3,pulls:true})],
  rayleigh_dark:[chain('Bước chân Minh Vương','Dark King’s Step',2,strike('blade','line',14,3,.28,slow(700),'dash','flash')),
    guard('Đỡ bằng một tay','One-Hand Parry',strike('blade','line',18,3.4,.22,stun(960),'dash','flash'))],
  roger_king:[charge('Nén Haki Bá Vương','Conqueror’s Edge'),
    chain('Kamusari nối nhát','Kamusari Chain',2,strike('blade','line',15,3.4,.32,slow(800),'dash','draw'))],
};
const python=plan('bend','Python đổi hướng','Python Turn',[strike('comet','line',30,3.2,.34,push(5))],
  {first:.8,share:.46,presses:1,openMs:1700});

export function ultimatePlan(id:FighterId,form:number,snake=false):StepPlan {
  if(id==='luffy_post_ts' && form===3 && snake)return python;
  const bank=plans[id];
  return bank[Math.max(0,Math.min(bank.length-1,form))] ?? bank[0];
}

// ---------------------------------------------------------------- charging

export const CHARGE={fullMs:1400,/** Released this soon after it is full: a perfect release. */perfectMs:300,perfectBonus:.1};
/** 0..1 */
export const chargePower=(heldMs:number)=>Math.max(0,Math.min(1,heldMs/CHARGE.fullMs));
export const chargePerfect=(heldMs:number)=>heldMs>=CHARGE.fullMs && heldMs<=CHARGE.fullMs+CHARGE.perfectMs;
export function chargeShare(p:StepPlan,heldMs:number){
  return p.first+p.share*chargePower(heldMs)+(chargePerfect(heldMs)?CHARGE.perfectBonus:0);
}
/** The first cast as strong as it has become: farther and wider. The same numbers draw the preview. */
export function chargedSpec(s:UltimateSpec,power:number):UltimateSpec{
  const round=(v:number)=>Math.round(v*100)/100;
  return {...s,range:round(s.range*(.78+.34*power)),radius:round(s.radius*(.8+.36*power))};
}

/** Where a held R points: lines and cones keep at least 70% of their length, a chosen spot stays within reach. */
export function heldTarget(o:AimPoint,q:AimPoint,s:UltimateSpec):AimPoint|null{
  const dx=q.x-o.x,dz=q.z-o.z,d=Math.hypot(dx,dz);
  if(d<.8)return null;
  const reach=(s.full?s.range:Math.min(s.range,s.shape==='line'||s.shape==='cone'?Math.max(d,s.range*.7):d))/d;
  return {x:o.x+dx*reach,z:o.z+dz*reach};
}

// ---------------------------------------------------------------- the state

export interface StepState {
  plan:StepPlan;
  id:FighterId;
  /** The aimed cast that opened it. */
  base:UltimateCast;
  /** Host clock, milliseconds. */
  opensAt:number;
  closesAt:number;
  left:number;
  pressed:number;
  usedAt:number;
  /** Heroes the first part has hit, and when. */
  marks:Map<string,number>;
  /** Where the first part landed: middle of the zone, end of the fist, place of the hammer. */
  at:AimPoint;
  tickAt:number;
  /** The blow a standing zone deals again and again. */
  zoneCast?:UltimateCast;
  /** The first part is over. */
  landed:boolean;
  guardUntil:number;
}

/** Kinds that need a hero to have been hit. */
export const needsHit=(k:StepKind)=>k==='chase'||k==='mark'||k==='throw';

/** Zones of a cone lie in its outer half, where most of the blow went, and behind a push, where its victims end up. */
function landing(cast:UltimateCast,p:StepPlan):AimPoint{
  const {origin:o,target:q,spec:s}=cast,d=Math.hypot(q.x-o.x,q.z-o.z);
  if(p.kind!=='field' || d<.4)return {x:q.x,z:q.z};
  const t=(s.shape==='cone'?.66:s.shape==='line'?.8:1)+(s.cc.kind==='knockback'?(s.cc.distanceM??0)/d:0);
  return {x:o.x+(q.x-o.x)*t,z:o.z+(q.z-o.z)*t};
}

export function openStep(id:FighterId,form:number,snake:boolean,cast:UltimateCast,now:number):StepState{
  const p=ultimatePlan(id,form,snake),s=cast.spec;
  const first=now+Math.round(s.windup*1000),end=first+Math.round(channelDuration(s)*1000);
  // A burst cuts into the running volley; the rest waits until the first part has landed.
  // Blows aimed by hand at somebody who was just thrown wait until he is down again.
  const thrown=(p.kind==='chain'||p.kind==='recall') && (s.cc.kind==='knockback'||s.cc.kind==='pull')?s.cc.durationMs+20:0;
  const opensAt=p.kind==='burst'?first+Math.round((s.channel?.interval??0)*1000):end+Math.max(140,thrown);
  const closesAt=p.kind==='burst'?end-60:opensAt+p.openMs;
  return {plan:p,id,base:cast,opensAt,closesAt,left:p.presses,pressed:0,usedAt:0,marks:new Map(),at:landing(cast,p),
    tickAt:end+500,landed:false,guardUntil:0};
}

/** The first part has touched a hero. */
export function stepHit(st:StepState|undefined,uid:string,now:number){
  if(st && !st.pressed && !st.marks.has(uid))st.marks.set(uid,now);
}

export function stepReady(st:StepState|undefined,now:number):boolean{
  return !!st && st.left>0 && now>=st.opensAt && now<st.closesAt && (!needsHit(st.plan.kind) || st.marks.size>0);
}

export function stepOver(st:StepState,now:number){
  return now>=st.closesAt || (st.left<=0 && now>=st.guardUntil) || (st.landed && needsHit(st.plan.kind) && st.marks.size===0);
}

/** A seal grows for 1.4 s. Going off by itself it keeps 60%. */
export function markRipe(st:StepState,now:number,auto=false){
  if(auto)return .6;
  const since=Math.max(0,now-st.opensAt);
  return .62+.38*Math.min(1,since/1400);
}

// ---------------------------------------------------------------- aiming a press

function clip(from:AimPoint,to:AimPoint,least:number,most:number,yaw=0):AimPoint{
  const dx=to.x-from.x,dz=to.z-from.z,d=Math.hypot(dx,dz);
  if(!(d>.05))return {x:from.x+Math.sin(yaw)*least,z:from.z+Math.cos(yaw)*least};
  const r=Math.max(least,Math.min(most,d))/d;
  return {x:from.x+dx*r,z:from.z+dz*r};
}
const gap=(a:AimPoint,b:AimPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
function inside(p:AimPoint,bounds:number,square:boolean):AimPoint{
  if(square)return {x:Math.max(-bounds,Math.min(bounds,p.x)),z:Math.max(-bounds,Math.min(bounds,p.z))};
  const d=Math.hypot(p.x,p.z);
  return d>bounds?{x:p.x*bounds/d,z:p.z*bounds/d}:p;
}

export interface StepAim {
  cast:UltimateCast;
  /** Heroes this press is about: the one flown after, those thrown, those whose seal goes off. */
  who:string[];
  /** Where the hero itself is afterwards, when it does not travel with the cast. */
  blink?:AimPoint;
  /** Every thrown hero moves this far. */
  shove?:AimPoint;
}
export type StepUnit=AimPoint&{uid:string};
/** All that aiming needs: a client can build it from a StepView to draw the next press. */
export type StepAimed=Pick<StepState,'plan'|'pressed'|'base'|'at'>;

export const strikeOf=(p:StepPlan,stage:number,base:UltimateSpec):UltimateSpec=>{
  if(p.kind==='burst')return {...base,channel:undefined,technique:undefined,phantom:undefined,cooldownSec:0,rageCost:0,requiredPassiveStacks:undefined,
    motion:'cast',travel:undefined,windup:p.strikes[0].windup,radius:Math.round(base.radius*114)/100,cc:p.strikes[0].cc};
  return p.strikes[Math.min(p.strikes.length-1,Math.max(0,stage-(p.kind==='swap'?3:2)))];
};

/** What was sent out turns round behind the last one it has carried along. */
function turning(at:AimPoint,here:AimPoint,marked:StepUnit[],bounds:number,square:boolean):AimPoint{
  const out=gap(at,here);
  if(out<2)return clip(here,at,2,2);
  const x=(at.x-here.x)/out,z=(at.z-here.z)/out;
  const far=marked.map(u=>(u.x-here.x)*x+(u.z-here.z)*z).filter(d=>d<=out+12).reduce((a,b)=>Math.max(a,b+1),out);
  return inside({x:here.x+x*far,z:here.z+z*far},bounds,square);
}

/**
 * What a press fires, seen from where the hero stands and where the pointer is. `marked` are the
 * living heroes the first part has hit, at their present places. Returns null when nothing is in reach.
 */
export function aimStep(st:StepAimed,me:AimPoint&{yaw?:number},pointer:AimPoint,marked:StepUnit[],bounds:number,square:boolean):StepAim|null{
  const p=st.plan,stage=st.pressed+2,spec=strikeOf(p,stage,st.base.spec),here={x:me.x,z:me.z},yaw=me.yaw??0;
  const make=(origin:AimPoint,target:AimPoint,also?:AimPoint[]):UltimateCast=>
    ({spec,origin:{x:origin.x,z:origin.z},target:inside(target,bounds,square),stage,share:p.share,...(also?.length?{also}:{})});
  const near=[...marked].sort((a,b)=>gap(a,pointer)-gap(b,pointer));
  switch(p.kind){
    case 'burst':return {cast:make(st.base.origin,st.base.target),who:[]};
    case 'chase':{
      const v=near.find(u=>gap(u,here)<=spec.range+spec.radius);
      if(!v)return null;
      // A line runs through the hero, a circle lands on it.
      const reach=gap(v,here)+(spec.shape==='line'?2.2:0);
      return {cast:make(here,clip(here,v,1.2,Math.min(spec.range,reach),yaw)),who:[v.uid]};
    }
    case 'mark':{
      const all=marked.filter(u=>gap(u,here)<=spec.range);
      if(!all.length)return null;
      return {cast:make(here,all[0],all.slice(1).map(({x,z})=>({x,z}))),who:all.map(u=>u.uid)};
    }
    case 'field':return {cast:make(here,p.zone?.own?here:st.at),who:[]};
    case 'throw':{
      const reach=p.toss!.reach,all=p.toss!.all;
      const v=near[0];
      if(!v)return null;
      const land=clip(v,pointer,Math.min(3,reach),reach,yaw);
      const shove={x:land.x-v.x,z:land.z-v.z};
      const who=all?marked:[v];
      return {cast:make(v,land,who.filter(u=>u.uid!==v.uid).map(u=>inside({x:u.x+shove.x,z:u.z+shove.z},bounds,square))),
        who:who.map(u=>u.uid),shove};
    }
    case 'chain':return {cast:make(here,clip(here,pointer,spec.motion==='cast'?0:Math.min(5,spec.range),spec.range,yaw)),who:[]};
    case 'recall':return p.self?{cast:make(here,clip(here,st.base.origin,1.2,spec.range,yaw)),who:[]}
      :{cast:make(turning(st.at,here,marked,bounds,square),here),who:[]};
    case 'bend':return {cast:make(st.at,clip(st.at,pointer,6,spec.range,yaw)),who:[]};
    case 'decoy':return {cast:make(here,here),who:[],blink:inside(clip(here,pointer,3,spec.range,yaw),bounds,square)};
    // Gamma Knife: a step through the Room and one touch.
    case 'swap':return {cast:make(here,clip(here,pointer,0,spec.range,yaw)),who:[]};
    case 'guard':{
      const v=near[0];
      return {cast:make(here,clip(here,v??pointer,spec.shape==='line'?4:0,spec.range,yaw)),who:v?[v.uid]:[]};
    }
    case 'charge':return null;
  }
}

/** Shambles: the hero of either side under the pointer inside the Room; without one, empty ground will do. */
export function swapPartner(st:Pick<StepState,'plan'|'at'>,me:StepUnit,pointer:AimPoint,units:StepUnit[]):StepUnit|undefined{
  const r=st.plan.zone!.radius+.8;
  return units.filter(u=>u.uid!==me.uid && gap(u,st.at)<=r && gap(u,pointer)<=4.5).sort((a,b)=>gap(a,pointer)-gap(b,pointer))[0];
}
export function swapSpot(st:Pick<StepState,'plan'|'at'>,pointer:AimPoint):AimPoint{
  return clip(st.at,pointer,0,st.plan.zone!.radius-.6);
}

/** What the next press would do, for the hero's own player. */
export interface StepPreview {
  /** The blow: its area is drawn on the ground. */
  cast?:UltimateCast;
  /** Where the hero (or whoever trades places with it) ends up. */
  spot?:AimPoint;
  /** Ways through the air or along the ground, `high` metres above it in the middle. */
  ways:{from:AimPoint;to:AimPoint;high:number}[];
}
/**
 * Built from nothing but what the player sees. Null when there is nothing to aim: volleys, zones, seals
 * and stances go off where they already are.
 */
export function previewStep(id:FighterId,v:StepView,me:StepUnit&{yaw?:number},pointer:AimPoint,marked:StepUnit[],units:StepUnit[],
  bounds:number,square:boolean):StepPreview|null{
  const plan=viewPlan(id,v),k=plan.kind;
  if(v.n<=0 || v.s<=0 || k==='burst' || k==='field' || k==='mark' || k==='guard' || k==='charge')return null;
  const at={x:v.x??me.x,z:v.z??me.z};
  if(k==='swap' && v.p===0){
    const other=swapPartner({plan,at},me,pointer,units),to=other??swapSpot({plan,at},pointer);
    return {spot:{x:to.x,z:to.z},ways:[{from:me,to,high:0}]};
  }
  const aim=aimStep({plan,pressed:v.p,base:{spec:plan.strikes[0],origin:at,target:at},at},me,pointer,marked,bounds,square);
  if(!aim)return null;
  const {cast,blink,shove}=aim,{spec,origin,target}=cast;
  if(blink)return {cast,spot:blink,ways:[{from:me,to:blink,high:0}]};
  if(shove)return {cast,ways:marked.filter(u=>aim.who.includes(u.uid)).map(u=>
    ({from:u,to:inside({x:u.x+shove.x,z:u.z+shove.z},bounds,square),high:2.4}))};
  const strip=spec.shape==='line'||spec.shape==='cone';
  return {cast,ways:strip||spec.motion==='cast'?[]:[{from:origin,to:target,high:spec.motion==='flight'?2.6:0}]};
}

export const inZone=(st:Pick<StepState,'plan'|'at'>,me:AimPoint,u:AimPoint)=>
  gap(u,st.plan.zone!.own?me:st.at)<=st.plan.zone!.radius+.3;

/** Milliseconds between two strikes of the same chain, and how long a stance lasts. */
export const GUARD_MS=800;
export const STEP_MAX_LEFT=3;

/** Book a press. A chain opens again right after the strike. */
export function spendStep(st:StepState,now:number,strikeMs:number){
  st.left--;
  st.pressed++;
  st.usedAt=now;
  if(st.plan.kind==='guard'){
    st.guardUntil=now+GUARD_MS;
    st.closesAt=st.guardUntil;
  }else if(st.left>0){
    st.opensAt=now+strikeMs+60;
    st.closesAt=st.opensAt+st.plan.openMs;
  }else st.closesAt=now+strikeMs;
}
/** A hero fell to a chain: one more strike. */
export function rewardStep(st:StepState|undefined,now:number){
  if(!st || st.plan.kind!=='chain' || st.left>=STEP_MAX_LEFT)return false;
  if(now>=st.closesAt+600)return false;
  st.left++;
  st.opensAt=Math.min(st.opensAt,now+300);
  st.closesAt=Math.max(st.closesAt,now+st.plan.openMs+300);
  return true;
}

// ---------------------------------------------------------------- what others see

export interface StepView {
  /** Which plan of this hero it is: the form may have changed since. -1 is the Python. */
  f:number;
  /** Further presses still open; 0 while something only lingers. */
  n:number;
  /** Seconds the press stays open (0 = not yet), and how long that is in all. */
  s:number;
  of:number;
  /** Seconds until it opens. */
  w?:number;
  /** Presses so far: an increase is a press everybody can show. */
  p:number;
  /** Zone or landing place. */
  x?:number;
  z?:number;
  /** Heroes carrying a seal or hanging in the air. */
  m?:string[];
  /** Stance is up. */
  g?:boolean;
}
export function stepView(st:StepState|undefined,now:number):StepView|null{
  if(!st || st.plan.kind==='charge')return null;
  const k=st.plan.kind,ready=stepReady(st,now),seconds=(t:number)=>Math.max(0,Math.ceil((t-now)/100)/10);
  const shown=k==='field'||k==='swap'||k==='bend'||k==='recall',at=k==='recall' && st.plan.self?st.base.origin:st.at;
  if(!ready && !(st.marks.size && needsHit(k)) && !(shown && st.landed) && now>=st.guardUntil && !st.pressed)return null;
  return {f:st.plan===python?-1:plans[st.id].indexOf(st.plan),n:st.left,s:ready?seconds(st.closesAt):0,of:st.plan.openMs/1000,p:st.pressed,
    ...(!ready && st.left>0 && now<st.opensAt?{w:seconds(st.opensAt)}:{}),
    ...(shown && st.landed?{x:Math.round(at.x*100)/100,z:Math.round(at.z*100)/100}:{}),
    ...(st.marks.size && (needsHit(k)||st.plan.zone?.follows)?{m:[...st.marks.keys()]}:{}),
    ...(now<st.guardUntil?{g:true}:{})};
}

export const viewPlan=(id:FighterId,v:Pick<StepView,'f'>):StepPlan=>v.f<0?python:plans[id][v.f] ?? plans[id][0];

// ---------------------------------------------------------------- texts

const names:Record<StepKind,[string,string]>={
  burst:['Dồn lực','Surge'],chase:['Truy kích','Pursuit'],mark:['Kích nổ','Detonate'],field:['Trận địa','Zone'],
  charge:['Tụ lực','Charge'],swap:['Hoán vị','Swap'],throw:['Tóm ném','Grab and throw'],chain:['Liên hoàn','Chain'],
  guard:['Thế thủ','Counter stance'],recall:['Thu hồi','Recall'],bend:['Đổi hướng','Turn'],decoy:['Thế thân','Decoy'],
};
export const stepKindName=(k:StepKind,en:boolean)=>names[k][en?1:0];
export const stepName=(p:StepPlan,en:boolean)=>en?p.en:p.vi;

const num=(v:number,en:boolean)=>{const t=String(Math.round(v*10)/10);return en?t:t.replace('.',',');};
/** One line for the skill card and the guide. */
export function stepGuide(id:FighterId,form:number,en:boolean,snake=false):string{
  const p=ultimatePlan(id,form,snake),t=num(p.openMs/1000,en)+'s',pct=Math.round(p.share*100)+'%';
  const s=p.strikes[0],zone=p.zone,far=s?num(s.range,en)+' m':'';
  const what:Record<StepKind,[string,string]>={
    burst:['Đang xả chiêu, nhấn lại R để dồn phần còn lại thành một phát rộng hơn và đẩy lùi kẻ địch',
      'While it runs, press R again to fire everything that is left as one wider blow that pushes back'],
    chase:[`R trúng tướng thì nhấn lại trong ${t} để lao tới tướng gần con trỏ nhất, tối đa ${far}`,
      `Once the R has hit a hero, press again within ${t} to rush the marked hero nearest to your pointer, up to ${far}`],
    mark:[`Tướng trúng R mang ấn ${t}. Nhấn lại để kích nổ mọi ấn, chờ 1,4s thì ấn chín và mạnh nhất. Hết giờ ấn tự nổ với 60% sức`,
      `Heroes hit by the R carry a seal for ${t}. Press again to set off every seal; after 1.4s it is ripe and strongest. Left alone it goes off at 60%`],
    field:[(zone?.own?`Quanh mình có một vùng trong ${t}`:zone?.follows?`Để lại một vùng bám theo tướng trúng chiêu trong ${t}`:`Để lại một vùng ở chỗ R rơi trong ${t}`)+
        `, làm chậm ${Math.round((zone?.slowPct??0)*100)}%`+(zone?.pulls?' và hút vào tâm':'')+(zone?.heals?', hồi máu cho đồng đội':'')+'. '+
        (p.auto?'Nhấn lại để giáng xuống sớm, hết giờ thì tự giáng':'Nhấn lại để vùng đó nổ'),
      (zone?.own?`A zone surrounds you for ${t}`:zone?.follows?`Leaves a zone that follows the hero it hit for ${t}`:`Leaves a zone where the R landed for ${t}`)+
        `, slowing by ${Math.round((zone?.slowPct??0)*100)}%`+(zone?.pulls?' and pulling inwards':'')+(zone?.heals?', healing allies':'')+'. '+
        (p.auto?'Press again to bring it down early; it falls by itself in the end':'Press again to set it off')],
    charge:['Chọn hướng rồi gồng, nhấn lại R để tung. Gồng tới 1,4s thì xa, rộng và đau nhất, thả đúng lúc vừa đầy thêm 10%. Bị khống chế giữa chừng thì mất chiêu',
      'Aim, then hold back; press R again to release. At 1.4s it is longest, widest and strongest, and releasing just as it fills adds 10%. Being stunned cancels it'],
    swap:[`Mở Room ${t}. Nhấn lại để đổi chỗ với tướng ở con trỏ, địch hay đồng đội đều được, hoặc dịch chuyển tới chỗ trống trong Room. Nhấn lần nữa để lướt tới con trỏ và đâm Gamma Knife`,
      `Opens a Room for ${t}. Press again to trade places with the hero at your pointer, foe or friend, or to step to free ground inside it. Press once more to dash to your pointer with Gamma Knife`],
    throw:[`${p.toss?.all?'Mọi tướng':'Tướng'} trúng R bị giữ trên không ${t}. Nhấn lại để ném về phía con trỏ, xa tới ${num(p.toss?.reach??0,en)} m. Kẻ ở chỗ rơi cũng trúng đòn`,
      `${p.toss?.all?'Every hero':'A hero'} hit by the R is held in the air for ${t}. Press again to throw towards your pointer, up to ${num(p.toss?.reach??0,en)} m. Enemies at the landing are hit too`],
    chain:[`Nhấn lại R thêm ${p.presses} lần, mỗi lần ra đòn về phía con trỏ, xa tới ${far}. Hạ gục tướng thì được thêm một lần`,
      `Press R ${p.presses} more times, each a strike towards your pointer, up to ${far}. A takedown grants one more`],
    guard:[`Trong ${t}, nhấn lại để vào thế ${num(GUARD_MS/1000,en)}s: chặn đòn kế tiếp rồi phản công kẻ vừa đánh`+(p.aids?'. Đồng đội ở gần cũng có khiên':''),
      `Within ${t}, press again for a ${num(GUARD_MS/1000,en)}s stance that stops the next blow and strikes back at whoever dealt it`+(p.aids?'. Allies nearby gain a shield':'')],
    recall:[p.self?`Trong ${t}, nhấn lại để bay về chỗ xuất phát, chém mọi kẻ trên đường`+(p.aids?' và hồi máu cho đồng đội':''):
        `Trong ${t}, nhấn lại để gọi đòn quay về tay, trúng mọi kẻ trên đường`+(s?.cc.kind==='pull'?' và kéo chúng theo':''),
      p.self?`Within ${t}, press again to fly back to where you started, striking everyone on the way`+(p.aids?' and healing allies':''):
        `Within ${t}, press again to call the blow back to your hand through everyone on the way`+(s?.cc.kind==='pull'?', dragging them along':'')],
    bend:[`Trong ${t}, nhấn lại để cú đấm bẻ hướng từ điểm cuối về phía con trỏ`,`Within ${t}, press again to turn the fist from where it ended towards your pointer`],
    decoy:[`Trong ${t}, nhấn lại để lách về phía con trỏ, bỏ lại một thế thân nổ sau ${num(s?.windup??.5,en)}s`,
      `Within ${t}, press again to slip towards your pointer and leave a double that goes off after ${num(s?.windup??.5,en)}s`],
  };
  const dmg=p.kind==='charge'?'':p.kind==='burst'?(en?` (+${pct} damage)`:` (thêm ${pct} sát thương)`):
    p.presses>1 && p.kind==='chain'?(en?` (${pct} damage each)`:` (mỗi lần ${pct} sát thương)`):(en?` (${pct} damage)`:` (${pct} sát thương)`);
  return `R² · ${stepName(p,en)} · ${stepKindName(p.kind,en)} — ${what[p.kind][en?1:0]}${dmg}.`;
}

const weight:Record<StepKind,number>={burst:0,mark:0,field:0,charge:1,chase:1,recall:1,decoy:1,guard:2,throw:2,bend:2,chain:2,swap:3};
/** 0 easy … 3 expert, from how the R is aimed and what its second part asks for. */
export function ultimateLevel(id:FighterId,form:number,snake=false){
  const s=ultimateSpec(id,form,snake),p=ultimatePlan(id,form,snake);
  const aim=['Easy','Moderate','Hard','Expert'].indexOf(ultimateDifficulty(s,true));
  return Math.max(0,Math.min(3,weight[p.kind]-Number(!!p.aids)+(aim>=2?1:0)));
}
export const levelName=(level:number,en:boolean)=>(en?['Easy','Moderate','Hard','Expert']:['Dễ','Vừa','Khó','Rất khó'])[level];
