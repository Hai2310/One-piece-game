import type { FighterId } from './economyCatalog';
import type { UltimateCast, AimPoint } from './ultimateTargeting';
import { precisionHit } from './ultimateTechniques.ts';

type Condition='hit'|'gold'|'close'|'long'|'wounded'|'weak'|'kill'|'finisher'|'opening'|'deep';
type Reward='shield'|'phase'|'heal'|'refund'|'guard'|'last'|'revenge'|'leech'|'execute'|'pierce'|'armor'|'tempo';
type Motif='coil'|'fang'|'wing'|'blade'|'petal'|'bolt'|'tide'|'ice'|'orbit'|'claw'|'crack'|'star'|'heart'|'web'|'vortex'|'flame';
type Style={vi:string;en:string;route:string;condition:Condition;reward:Reward;amount:number;art:Motif;color:number};
const style=(vi:string,en:string,route:string,condition:Condition,reward:Reward,amount:number,art:Motif,color:number):Style=>
  ({vi,en,route,condition,reward,amount,art,color});

// Routes describe confirmed contacts, never key presses. A is a normal attack.
export const signatures:Record<FighterId,Style>={
  luffy:style('Bật ngược','Rebound','R','finisher','guard',1.65,'coil',0xff7740),
  luffy_post_ts:style('Trống giải phóng','Liberation beat','QER','gold','last',1.45,'coil',0xff2948),
  zoro:style('Tam kiếm đoạn mạch','Threefold sever','QAR','gold','pierce',4,'blade',0x4cff98),
  zoro_pre_ts:style('Đường kiếm sống còn','Last edge','AR','close','heal',12,'blade',0x78e2ff),
  sanji:style('Hỏa cước đổi trục','Flare pivot','ERA','gold','phase',.8,'flame',0x36bbff),
  sanji_pre_ts:style('Đá nối gót','Heel follow','RA','hit','tempo',2,'flame',0xff7430),
  nami_pre_ts:style('Khí áp đảo chiều','Pressure shift','R','hit','shield',6,'tide',0x64ccff),
  nami_storm:style('Dẫn sét đôi','Twin conductor','QR','gold','refund',5,'bolt',0xffce28),
  usopp_sogeking:style('Màn khói rút lui','Smoke escape','R','long','phase',.8,'star',0xffaf3e),
  usopp_snipe:style('Tâm ngắm vô cực','Horizon shot','R','deep','refund',9,'petal',0x84ed54),
  chopper_pre_ts:style('Sơ cứu','First aid','R','hit','heal',14,'heart',0xff819c),
  chopper_monster:style('Cuồng hóa sinh tồn','Wild resolve','R','wounded','armor',3,'claw',0xffb956),
  robin_pre_ts:style('Hoa khóa khớp','Clutch bloom','RE','hit','shield',8,'petal',0xf689d9),
  robin_bloom:style('Quỷ hoa song thủ','Demon orchid','QAR','hit','leech',3,'petal',0xcd51ff),
  franky_pre_ts:style('Nạp cola','Cola recharge','R','close','tempo',3,'star',0x49ddff),
  franky_cyborg:style('Lò phản lực','Overdrive','ER','finisher','shield',11,'star',0xff5338),
  brook_pre_ts:style('Khúc dạo đầu','Overture','RA','gold','refund',3,'blade',0x73efff),
  brook_soul:style('Nhịp kiếm âm giới','Underworld refrain','RAE','finisher','phase',.9,'ice',0x92a4ff),
  jinbe_tide:style('Triều che chắn','Sheltering tide','R','hit','armor',2.4,'tide',0x2fbaff),
  boa_empress:style('Tim hóa thạch','Petrified heart','ER','hit','guard',2,'heart',0xff3a92),
  smoker_white:style('Thoát khói','Smoke slip','RQ','gold','phase',.95,'vortex',0xabc9e4),
  law_surgeon:style('Phẫu thuật nghịch','Reverse operation','EQR','hit','heal',26,'orbit',0x26e9ef),
  ace_flame:style('Lửa không tắt','Undying ember','R','wounded','leech',2,'flame',0xff580e),
  enel_god:style('Phán quyết trên cao','Sky verdict','R','kill','refund',14,'bolt',0x3fabff),
  magellan_venom:style('Độc tính lan sâu','Deep venom','QR','weak','execute',9,'fang',0xcc45ff),
  marco_phoenix:style('Phượng hoàng tiếp viện','Phoenix descent','R','long','shield',9,'wing',0x09dbff),
  doflamingo_string:style('Rối giật dây','Marionette','QRE','gold','execute',11,'web',0xff73b5),
  kizaru_light:style('Tán xạ lăng kính','Prism scatter','R','finisher','phase',.68,'star',0xffdd44),
  akainu_magma:style('Dung nham kết giáp','Basalt shell','R','finisher','armor',2.8,'flame',0xff4022),
  aokiji_frost:style('Vỡ băng','Icebreaker','RE','gold','pierce',3.5,'ice',0x55eaff),
  katakuri_mochi:style('Đọc trước thế đánh','Anticipation','ER','gold','revenge',1.35,'coil',0xff4280),
  fujitora_gravity:style('Quỹ đạo nghịch','Reverse orbit','R','gold','refund',4,'orbit',0xb777ff),
  kaido:style('Vảy rồng','Dragon scales','R','finisher','shield',7,'fang',0xbe5aff),
  bigmom_soul:style('Thuế linh hồn','Soul tithe','R','weak','heal',22,'vortex',0xff49b0),
  lucci_cp0:style('Vuốt báo truy sát','Predator rush','QRA','hit','execute',10,'claw',0xff9c22),
  loki_elbaf:style('Lời thề lôi long','Storm oath','EAR','gold','revenge',1.6,'bolt',0x9b54ff),
  sengoku_buddha:style('Phật thủ hộ thân','Guardian palm','R','hit','guard',1.8,'petal',0xffd23d),
  shanks_crimson:style('Bá khí áp đảo','Sovereign pressure','AR','gold','revenge',1.15,'blade',0xff1a42),
  garp_fist:style('Nắm đấm tiên phong','Vanguard fist','R','long','pierce',3,'crack',0x529aff),
  whitebeard_quake:style('Địa chấn hồi âm','Aftershock','R','wounded','shield',12,'crack',0x63fdff),
  blackbeard_dark:style('Chân trời sự kiện','Event horizon','RQ','close','leech',3,'vortex',0x9345e7),
  rayleigh_dark:style('Lưỡi kiếm tĩnh lặng','Quiet blade','ARE','gold','refund',5,'blade',0x86f8ff),
  roger_king:style('Vương kiếm phá trận','Royal breach','AER','opening','pierce',5,'crack',0xff335f),
};

const criteria:Record<Condition,[string,string]>={
  hit:['R trúng tướng','Land R on a hero'], gold:['R trúng vùng vàng','Land the gold zone'],
  close:['R trúng tướng cách điểm xuất phát ≤12 m','Hit within 12 m of the R origin'],
  long:['R trúng từ ít nhất 60% tầm tối đa','Hit from at least 60% of max range'],
  deep:['R trúng vùng vàng từ ít nhất 75% tầm tối đa','Land gold at 75% range or farther'],
  wounded:['R trúng khi bản thân còn ≤45% máu','Hit with R at ≤45% HP'],
  weak:['Địch còn ≤40% máu sau khi trúng R','Target at ≤40% HP after R damage'],
  opening:['R trúng tướng đang còn ≥70% máu','Hit a hero at ≥70% HP before R'],
  kill:['R hạ tướng','Kill a hero with R'],
  finisher:['Nhịp cuối R trúng tướng','Land the last hit of R'],
};
function benefit(r:Reward,n:number,en:boolean){
  const benefits:Record<Reward,[string,string]>={
    shield:[`Khiên ${n}% máu tối đa trong 3s`,`Shield for ${n}% max HP for 3s`],
    phase:[`Không thể bị chọn và né sát thương ${n}s`,`Untargetable and immune for ${n}s`],
    heal:[`Hồi ${n}% máu đã mất`,`Heal ${n}% missing HP`],
    refund:[`Giảm ${n}s hồi R hiện tại`,`Refund ${n}s of R`],
    guard:[`Chặn một đòn trong ${n}s`,`Block one hit within ${n}s`],
    last:[`Giữ tối thiểu 1 máu trong ${n}s`,`Stay above 0 HP for ${n}s`],
    revenge:[`Đỡ một đòn trong ${n}s để đánh trả trong 3s, thêm 4% máu tối đa của địch`,`Block once in ${n}s to counter within 3s for 4% target max HP`],
    leech:[`${n} đòn kế lên tướng hút 35% máu thực mất trong 5s`,`Drain 35% of hero HP lost for ${n} hits in 5s`],
    execute:[`Đòn kế thêm ${n}% máu đã mất của địch trong 4s`,`Next hit adds ${n}% target missing HP within 4s`],
    pierce:[`Đòn kế thêm ${n}% máu tối đa của địch trong 4s`,`Next hit adds ${n}% target max HP within 4s`],
    armor:[`Giảm 30% sát thương trong ${n}s`,`Take 30% less damage for ${n}s`],
    tempo:[`Thêm ${n} tầng nội tại R trong 6s`,`Gain ${n} passive stacks for 6s`],
  };
  return benefits[r][en?1:0];
}
export const routeText=(route:string,en:boolean)=>[...route].map(c=>c==='A'?(en?'Attack':'Đánh thường'):c).join(' → ');
export function signatureDifficulty(id:FighterId,en:boolean){
  const {route,condition}=signatures[id];
  const score=route.length-1+(condition==='hit'||condition==='finisher'?0:condition==='deep'?2:1);
  return (en?['Easy','Moderate','Hard','Expert']:['Dễ','Vừa','Khó','Rất khó'])[score];
}
export function signatureAim(id:FighterId,en:boolean){
  const s=signatures[id];
  return [en?s.en:s.vi,routeText(s.route,en),s.condition==='hit'?'':criteria[s.condition][en?1:0]].filter(Boolean).join(' · ');
}
const guides=new Map<string,string>();
export function signatureGuide(id:FighterId,en:boolean){
  const key=id+(en?'_en':'_vi');
  const cached=guides.get(key);
  if(cached)return cached;
  const s=signatures[id];
  const detail=[en?s.en:s.vi,routeText(s.route,en),criteria[s.condition][en?1:0],benefit(s.reward,s.amount,en)].join(' · ');
  guides.set(key,detail);
  return detail;
}

type Health={hp:number;maxHp:number};
type Active=Reward|'counter';
export type SignatureState={
  step:number;expires:number;triggered:number;until:number;
  buff?:Active;value:number;cast?:UltimateCast;
};
export type SignatureView={step:number;left:number;triggered:number;time:number;buff?:Active;value:number};
export function newSignature():SignatureState{
  return {step:0,expires:0,triggered:0,until:0,value:0};
}
export function signatureView(s:SignatureState,now:number):SignatureView|undefined{
  if(now>=s.expires && now>=s.until && (!s.triggered || now-s.triggered>=900))return;
  const left=(end:number)=>Math.max(0,Math.ceil((end-now)/100)/10);
  return {step:now<s.expires?s.step:0,left:left(s.expires),triggered:now-s.triggered<900?s.triggered:0,
    time:left(s.until),buff:now<s.until?s.buff:undefined,value:s.value};
}
export function signatureKey(slot?:string){
  if(!slot || slot==='basic'||slot==='combo_finisher'||slot==='charged_guard_break')return 'A';
  if(/^(link_)?(U_neutral|[WS]_U|skill_U)$/.test(slot))return 'Q';
  if(/^(link_)?(I_neutral|[WS]_I|skill_I)$/.test(slot))return 'E';
  return '';
}
function qualifies(condition:Condition,cast:UltimateCast,actor:Health,victim:Health & AimPoint,hpBefore:number,beat:number){
  const range=Math.hypot(victim.x-cast.origin.x,victim.z-cast.origin.z);
  switch(condition){
    case 'gold':return precisionHit(cast,victim);
    case 'long':return range>=cast.spec.range*.6;
    case 'deep':return range>=cast.spec.range*.75 && precisionHit(cast,victim);
    case 'close':return range<=12;
    case 'weak':return victim.hp<=victim.maxHp*.4;
    case 'opening':return hpBefore>=victim.maxHp*.7;
    case 'wounded':return actor.hp<=actor.maxHp*.45;
    case 'kill':return victim.hp<=0;
    case 'finisher':return beat===(cast.spec.channel?.pulses??1)-1;
    case 'hit':return true;
  }
}

// Only direct hero damage advances the route. A cast can satisfy its R step
// once, even if it hits a whole team or fires several channel pulses.
export function signatureHit(id:FighterId,s:SignatureState,now:number,actor:Health,victim:Health & AimPoint,
  hpBefore:number,slot?:string,cast?:UltimateCast,beat=0){
  const result={heal:0,refund:0,stacks:0};
  if(actor.hp<=0 || hpBefore<=victim.hp)return result;
  const {route,condition,reward,amount}=signatures[id];
  if(!cast && now<s.until){
    if(s.buff==='leech'){
      result.heal=Math.round((hpBefore-victim.hp)*.35);
      if(--s.value===0)s.until=0;
    }else if(s.buff==='execute'||s.buff==='counter'||s.buff==='pierce')s.until=0;
  }
  if(now>=s.expires)s.step=0;
  const key=cast?'R':signatureKey(slot);
  if(!key)return result;
  if(cast){
    if(cast===s.cast || !qualifies(condition,cast,actor,victim,hpBefore,beat))return result;
    s.cast=cast;
  }
  // Other hits do not erase a correct step or refresh its timer.
  if(route[s.step]!==key)return result;
  if(++s.step<route.length){
    s.expires=now+4500;
    return result;
  }
  s.step=s.expires=0;
  s.triggered=now;
  s.buff=reward;
  s.value=amount;
  switch(reward){
    case 'heal':result.heal=Math.round((actor.maxHp-actor.hp)*amount/100);s.until=0;break;
    case 'refund':result.refund=amount;s.until=0;break;
    case 'tempo':result.stacks=amount;s.until=0;break;
    case 'shield':s.value=Math.round(actor.maxHp*amount/100);s.until=now+3000;break;
    case 'leech':s.until=now+5000;break;
    case 'execute':case 'pierce':s.until=now+4000;break;
    default:s.until=now+Math.round(amount*1000);
  }
  return result;
}

export function signatureBonus(s:SignatureState,now:number,enemy:Health){
  if(now>=s.until)return 0;
  if(s.buff==='counter'||s.buff==='pierce')return Math.round(enemy.maxHp*s.value/100);
  if(s.buff==='execute')return Math.round((enemy.maxHp-enemy.hp)*s.value/100);
  return 0;
}
export function signatureDefense(s:SignatureState,now:number,damage:number,hp:number){
  if(now>=s.until || damage<=0)return damage;
  switch(s.buff){
    case 'guard':s.until=0;return 0;
    case 'revenge':s.buff='counter';s.value=4;s.until=now+3000;return 0;
    case 'armor':return Math.max(1,Math.round(damage*.7));
    case 'last':return Math.min(damage,Math.max(0,hp-1));
    case 'shield':{
      const absorbed=Math.min(s.value,damage);
      s.value-=absorbed;
      if(!s.value)s.until=0;
      return damage-absorbed;
    }
    default:return damage;
  }
}
