import { newSignature, signatureKey, signatureDefense, signatureView, type SignatureView } from './heroSignatures.ts';
import type { DropField } from './ultimateDrops';
import type { FighterId } from './economyCatalog';
import type { UltimateSpec } from './ultimateTargeting';

type Mode = 'phase'|'return'|'debt'|'last'|'guard'|'armor';
type Talent = readonly [mode:Mode, stacks:number, ms:number, vi:string, en:string];
export type PassiveChargeRule = 'hero_hit'|'skill_hit'|'close_hit'|'long_hit'|'dash_hit'|'damage_taken'|'alternate_skills';
export type PassiveChargeEvent = {kind:'hero_hit'|'damage_taken';slot?:string;distanceM?:number};
// A form change preserves charges. Only an accepted aimed R spends them.
export const passives: Record<FighterId,Talent> = {
  luffy:['guard',0,1450,'Phản lực cao su','Rubber recoil'],
  luffy_post_ts:['last',3,1650,'Nhịp trống tự do','Drums of freedom'],
  zoro:['debt',4,2450,'Lời thề tam kiếm','Three-blade oath'],
  zoro_pre_ts:['last',0,1500,'Ý chí kiếm sĩ','Swordsman’s will'],
  sanji:['return',3,480,'Cước ảnh vô hình','Vanishing step'],
  sanji_pre_ts:['guard',3,1300,'Hắc cước phản đòn','Black leg guard'],
  nami_pre_ts:['guard',0,1550,'Ảo ảnh nhiệt','Heat mirage'],
  nami_storm:['return',0,600,'Mây ảo','Cloud mirage'],
  usopp_sogeking:['guard',0,1650,'Thế thân khói','Smoke decoy'],
  usopp_snipe:['guard',0,1850,'Bẫy dây leo','Vine snare'],
  chopper_pre_ts:['armor',0,2100,'Lông phòng ngự','Guard fur'],
  chopper_monster:['last',0,1800,'Mạch quái thú','Monster pulse'],
  robin_pre_ts:['guard',0,1400,'Hoa thế thân','Flower double'],
  robin_bloom:['return',0,540,'Phân thân nở rộ','Bloom double'],
  franky_pre_ts:['armor',3,2050,'Vỏ thép','Steel shell'],
  franky_cyborg:['armor',0,2800,'Giáp cola','Cola armor'],
  brook_pre_ts:['return',0,450,'Dư ảnh kiếm','Afterimage'],
  brook_soul:['phase',4,1500,'Linh hồn xuất khiếu','Soul flight'],
  jinbe_tide:['armor',0,2450,'Thủy giáp','Tide armor'],
  boa_empress:['guard',0,1800,'Gương đá','Stone mirror'],
  smoker_white:['phase',0,920,'Khói trắng','White smoke'],
  law_surgeon:['return',4,560,'Hoán vị','Shambles'],
  ace_flame:['phase',0,1050,'Tàn lửa','Ember veil'],
  enel_god:['return',3,570,'Bước điện','Volt step'],
  magellan_venom:['armor',0,2350,'Kén độc','Venom shell'],
  marco_phoenix:['phase',0,1450,'Vũ hóa lam viêm','Azure ascent'],
  doflamingo_string:['guard',0,1750,'Phân thân tơ','String double'],
  kizaru_light:['return',4,720,'Khúc xạ quang','Refraction'],
  akainu_magma:['armor',0,2750,'Địa tầng dung nham','Magma crust'],
  aokiji_frost:['guard',0,1950,'Thế thân băng','Ice double'],
  katakuri_mochi:['return',3,520,'Thấu thị tương lai','Future sight'],
  fujitora_gravity:['armor',0,2200,'Trọng trường','Gravity well'],
  kaido:['last',5,2250,'Long mạch','Dragon heart'],
  bigmom_soul:['debt',0,2900,'Thế mạng linh hồn','Soul tribute'],
  lucci_cp0:['return',2,450,'Soru tàn ảnh','Vanishing fang'],
  loki_elbaf:['debt',0,2600,'Giao ước Elbaf','Elbaf pact'],
  sengoku_buddha:['armor',0,2900,'Kim thân','Golden body'],
  shanks_crimson:['guard',0,1650,'Kiến văn sát','Observation veil'],
  garp_fist:['last',0,1950,'Thiết quyền bất khuất','Unbowed fist'],
  whitebeard_quake:['debt',0,3200,'Chấn động dồn nén','Stored tremor'],
  blackbeard_dark:['debt',0,2700,'Hố đen hấp thụ','Dark sink'],
  rayleigh_dark:['phase',0,960,'Bước chân Minh Vương','Dark step'],
  roger_king:['last',4,1850,'Ý chí hải tặc','Pirate will'],
};

// No entry means the defensive effect triggers on R without building charges.
// When gatedForm is omitted, all forms can cast without the bonus.
type ChargeKit={rule:PassiveChargeRule;gatedForm?:number};
export const chargeKits:Partial<Record<FighterId,ChargeKit>>={
  brook_soul:{rule:'hero_hit',gatedForm:1},
  luffy_post_ts:{rule:'skill_hit',gatedForm:4},
  zoro:{rule:'alternate_skills',gatedForm:2},
  katakuri_mochi:{rule:'close_hit',gatedForm:2},
  enel_god:{rule:'long_hit',gatedForm:2},
  lucci_cp0:{rule:'dash_hit',gatedForm:2},
  kaido:{rule:'damage_taken',gatedForm:3},
  sanji:{rule:'dash_hit'},sanji_pre_ts:{rule:'close_hit'},franky_pre_ts:{rule:'damage_taken'},
  kizaru_light:{rule:'long_hit'},roger_king:{rule:'close_hit'},law_surgeon:{rule:'alternate_skills'},
};

const chargeHints:Record<PassiveChargeRule,[string,string]>={
  hero_hit:['Trúng tướng','Hero hits'],skill_hit:['Trúng Q/E','Q/E hits'],
  close_hit:['Trúng trong 12 m','Hit within 12 m'],long_hit:['Trúng từ 14 m','Hit from 14 m'],
  dash_hit:['Lướt W+Q / S+Q','Dash W+Q / S+Q'],damage_taken:['Chịu đòn từ tướng','Take hero hits'],
  alternate_skills:['Luân phiên Q/E','Alternate Q/E'],
};
export function chargeHint(id:FighterId,en:boolean){
  const kit=chargeKits[id];
  return kit?chargeHints[kit.rule][en?1:0]:'';
}

export function createPassive(){
  return {signature:newSignature(),dropsReadyAt:0,drops:undefined as DropField|undefined,stacks:0,expires:0,nextHit:0,readyAt:0,until:0,linkUntil:0,debt:0,lastChargeBand:'' as ''|'Q'|'E',
    discount:0,source:null as string|null,parryUntil:0,/** Who ran into the stance, until the counter goes out. */ parriedBy:null as string|null,veilUntil:0};
}
export type PassiveState=ReturnType<typeof createPassive>;
export type PassiveView={signature?:SignatureView;drops?:DropField;stacks:number;remaining:number;cooldown:number;active:number;due:number;phased:boolean;
  parry:number};
export function phased(id:FighterId,p:PassiveState,now:number){
  const mode=passives[id][0];
  return (p.signature.buff==='phase' && now<p.signature.until) || now<p.veilUntil || (now<p.until && (mode==='phase'||mode==='return'));
}
function canCharge(rule:PassiveChargeRule,event:PassiveChargeEvent,p:PassiveState){
  if(rule==='damage_taken')return event.kind==='damage_taken';
  if(event.kind!=='hero_hit')return false;
  const slot=event.slot?.toLowerCase()??'';
  const band=slot==='q'?'Q':slot==='e'?'E':signatureKey(event.slot);
  if(rule==='hero_hit')return true;
  if(rule==='skill_hit')return band==='Q'||band==='E';
  if(rule==='close_hit')return Number.isFinite(event.distanceM) && (event.distanceM??Infinity)<=12;
  if(rule==='long_hit')return Number.isFinite(event.distanceM) && (event.distanceM??0)>=14;
  if(rule==='dash_hit')return /(?:w_u|s_u|dash|blink|teleport|soru)/.test(slot);
  if((band!=='Q' && band!=='E') || p.lastChargeBand===band)return false;
  p.lastChargeBand=band;
  return true;
}
export function chargePassive(id:FighterId,p:PassiveState,now:number,event?:PassiveChargeEvent){
  const kit=chargeKits[id];
  if(!kit || now<p.nextHit || now<p.until || now<p.linkUntil)return;
  if(now>=p.expires)p.lastChargeBand='';
  // Omitting the event is retained for local tooling and existing save data.
  if(event && !canCharge(kit.rule,event,p))return;
  p.stacks=Math.min(passives[id][1],(now<p.expires?p.stacks:0)+1);
  p.expires=now+6000;
  p.nextHit=now+420;
}
export function addSignatureStacks(id:FighterId,p:PassiveState,n:number,now:number){
  if(!n || !chargeKits[id])return;
  p.stacks=Math.min(passives[id][1],(now<p.expires?p.stacks:0)+n);
  p.expires=now+6000;
}
export function canActivatePassive(id:FighterId,p:PassiveState,now:number) {
  return now>=p.readyAt && (!chargeKits[id] || (p.stacks>=passives[id][1] && now<p.expires));
}

export function activatePassive(id:FighterId,p:PassiveState,now:number,s:UltimateSpec){
  const [mode,,ms]=passives[id];
  if(!canActivatePassive(id,p,now))return false;
  p.stacks=p.expires=p.discount=0;
  p.lastChargeBand='';
  p.until=now+ms;
  p.readyAt=now+12000;
  p.linkUntil=mode==='return'?now+Math.round(s.windup*1000)+300:0;
  return true;
}
// Resolve once per successful cast, even with several targets or damage pulses.
export function rewardPassive(id:FighterId,p:PassiveState,now:number,killed:boolean){
  const mode=passives[id][0];
  if(mode==='return' && now<p.linkUntil){
    p.until=Math.max(p.until,now+700);
    p.linkUntil=0;
  }
  if(mode==='debt' && now<p.until)p.discount=Math.max(p.discount,killed?1:.5);
}
/** A hero's blow meets the stance: it does nothing and is paid back. Minions and towers do not use the stance up. */
export function answerBlow(p:PassiveState,now:number,source:string){
  if(now>=p.parryUntil)return false;
  p.parryUntil=0;
  p.parriedBy=source;
  return true;
}
export function passiveDamage(id:FighterId,p:PassiveState,now:number,hp:number,damage:number,source:string|null){
  if(damage<=0)return 0;
  if(phased(id,p,now))return 0;
  damage=signatureDefense(p.signature,now,damage,hp);
  if(!damage || now>=p.until)return damage;
  switch(passives[id][0]){
    case 'phase':case 'return':return 0;
    case 'guard':p.until=0;return 0;
    case 'armor':return Math.max(1,Math.round(damage*.55));
    case 'last':return Math.min(damage,Math.max(0,hp-1));
    case 'debt':p.debt+=damage;p.source=source;return 0;
  }
}
export function settlePassive(p:PassiveState,now:number){
  if(now<p.until || p.debt===0)return;
  const payment={damage:Math.round(p.debt*(1-p.discount)),source:p.source};
  p.debt=p.discount=0;
  p.source=null;
  return payment;
}
export function passiveView(id:FighterId,p:PassiveState,now:number):PassiveView|null{
  const stacks=now<p.expires?p.stacks:0;
  const signature=signatureView(p.signature,now);
  if(!signature && !stacks && now>=p.readyAt && !p.debt && !p.drops && now>=p.veilUntil && now>=p.parryUntil)return null;
  const seconds=(t:number)=>Math.max(0,Math.ceil((t-now)/100)/10);
  return {signature,drops:p.drops,stacks,remaining:seconds(p.expires),cooldown:seconds(p.readyAt),active:seconds(Math.max(p.until,p.veilUntil)),
    parry:seconds(p.parryUntil),
    due:Math.round(p.debt*(1-p.discount)),phased:phased(id,p,now)};
}
export function passiveGuide(id:FighterId,en:boolean,required=false){
  const [mode,n,ms,vi,name]=passives[id];
  const t=ms/1000+'s';
  const chargeText:Record<PassiveChargeRule,[string,string]>={
    hero_hit:[`Đánh trúng tướng ${n} lần`,`Land ${n} hero hits`],
    skill_hit:[`Q/E trúng tướng ${n} lần`,`Land ${n} Q/E skill hits on heroes`],
    close_hit:[`Đánh trúng tướng trong 12 m ${n} lần`,`Land ${n} hero hits within 12 m`],
    long_hit:[`Đánh trúng tướng từ 14 m trở lên ${n} lần`,`Land ${n} hero hits from 14 m or farther`],
    dash_hit:[`Chiêu lướt trúng tướng ${n} lần`,`Land ${n} hero hits with dash skills`],
    damage_taken:[`Nhận sát thương từ tướng địch ${n} lần`,`Take hero damage ${n} times`],
    alternate_skills:[`Luân phiên Q rồi E (hoặc E rồi Q), trúng tướng ${n} lần`,`Alternate Q and E skill hits on heroes ${n} times`],
  };
  const description:Record<Mode,string>=en?{
    phase:'Untargetable and immune to damage for '+t+'.',
    return:'Untargetable for '+t+'. Hit a hero at the opening of R to vanish again for 0.7s.',
    debt:'Defer damage for '+t+'. Hit a hero with R to halve the bill. A kill with R cancels it.',
    guard:'Block the first damage instance within '+t+'. Crowd control still applies.',
    last:'Keep at least 1 HP for '+t+'. You can still be controlled.',
    armor:'Reduce damage by 45% for '+t+'.',
  }:{
    phase:'Không thể bị chọn và miễn sát thương trong '+t+'.',
    return:'Không thể bị chọn trong '+t+'. Đầu chiêu R trúng tướng sẽ né tiếp 0,7s.',
    debt:'Hoãn sát thương '+t+'. R trúng tướng giảm nửa số máu phải trả, hạ tướng bằng R xóa hết.',
    guard:'Chặn một lần sát thương trong '+t+'. Vẫn chịu khống chế.',
    last:'Giữ tối thiểu 1 máu trong '+t+'. Vẫn chịu khống chế.',
    armor:'Giảm 45% sát thương trong '+t+'.',
  };
  const kit=chargeKits[id];
  const access=!kit ? (en?'Direct cast · No stacks needed. ':'Dùng trực tiếp · Không cần tích tầng. ')
    : (required ? (en?'Required to cast · ':'Bắt buộc để mở R · ') : (en?'Optional boost · ':'Tích để cường hóa, vẫn dùng được R khi thiếu tầng · '))
      +chargeText[kit.rule][en?1:0]+(en?' (0.42s between stacks, refreshes for 6s). ':' (cách nhau ít nhất 0,42s, mỗi tầng làm mới thời hạn 6s). ');
  return (en?name:vi)+' · '+access+description[mode]+(en?' Passive cooldown 12s.':' Hồi nội tại 12s.');
}
