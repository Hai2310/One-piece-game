import type { PassiveState } from './ultimatePassives';
import type { FighterId } from './economyCatalog';
import type { AimPoint, UltimateCast } from './ultimateTargeting';

export const dropStyles = {
  bloom: {names:['Hoa liên kích','Chain bloom'], color:0xff78b5, heal:.025, reach:4, damage:.015},
  blade: {names:['Kiếm ấn','Sword seal'], color:0xa48bff, heal:0, reach:6, damage:.03},
};
export type DropField = {
  style: keyof typeof dropStyles;
  points: AimPoint[];
  taken: number;
  remaining: number;
  charged: number;
};
export function dropGuide(id:FighterId,en:boolean) {
  if(id==='robin_bloom')return en
    ? 'Neutral Q hitting a hero grows 3 flowers for 5s. Each heals 2.5% max HP and empowers your next basic hero hit for 2s (+4 m, +1.5% target max HP before armor). Hit between flowers. No stacking.'
    : 'Q không kèm hướng trúng tướng tạo 3 hoa trong 5 giây. Nhặt một hoa hồi 2,5% máu tối đa. Trong 2 giây, đánh thường trúng tướng được thêm 4 m tầm đánh và sát thương bằng 1,5% máu tối đa của địch trước giáp. Đánh xen giữa các lần nhặt, không cộng dồn.';
  if(id==='brook_soul')return en
    ? 'Land R on a hero to leave one sword seal for 5s. Pick it up to extend your next basic hero hit by 6 m for 2s and add 3% target max HP before armor.'
    : 'R trúng tướng để lại một Kiếm ấn trong 5 giây. Nhặt ấn rồi đánh thường trong 2 giây để tăng 6 m tầm đánh và gây thêm 3% máu tối đa của tướng địch trước giáp.';
  return '';
}

export function createDrops(id:FighterId,cast:UltimateCast|undefined,hero:AimPoint,victim:AimPoint,bounds:number,square:boolean):DropField|undefined{
  const bloom=id==='robin_bloom' && !cast;
  if(!bloom && !(id==='brook_soul' && cast))return;
  const yaw=Math.atan2(victim.x-hero.x,victim.z-hero.z);
  const radius=4.2;
  const scale=Math.max(1,(square?Math.max(Math.abs(hero.x),Math.abs(hero.z)):Math.hypot(hero.x,hero.z))/(bounds-radius));
  const points=(bloom?[0,2*Math.PI/3,-2*Math.PI/3]:[-Math.PI*.55]).map(a=>({
    x:hero.x/scale+radius*Math.sin(yaw+a),z:hero.z/scale+radius*Math.cos(yaw+a)
  }));
  return {style:bloom?'bloom':'blade',points,taken:0,charged:0,remaining:5};
}

export function canCollect(field:DropField,index:number) {
  return field.remaining>0 && !field.charged && !(field.taken & (1<<index));
}

export function advanceDrops(passive:PassiveState,hero:AimPoint,maxHp:number,dt:number){
  const field=passive.drops;
  if(!field)return;
  field.remaining=Math.max(0,field.remaining-dt);
  field.charged=Math.max(0,field.charged-dt);
  if(!field.remaining || field.taken===(1<<field.points.length)-1){
    if(!field.charged)passive.drops=undefined;
    return;
  }
  const index=field.points.findIndex((p,i)=>canCollect(field,i) && Math.hypot(hero.x-p.x,hero.z-p.z)<=1.45);
  if(index<0)return;
  field.taken|=1<<index;
  field.charged=2;
  return {heal:Math.round(maxHp*dropStyles[field.style].heal)};
}

export function dropReach(field?:DropField){
  return field?.charged?dropStyles[field.style].reach:0;
}
export function dropDamage(field:DropField|undefined,maxHp:number){
  return field?.charged?Math.round(maxHp*dropStyles[field.style].damage):0;
}
export function spendDrop(p:PassiveState){
  const f=p.drops;
  if(!f?.charged)return;
  f.charged=0;
  if(!f.remaining || f.taken===(1<<f.points.length)-1)p.drops=undefined;
}
