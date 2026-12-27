import type { AimPoint, UltimateCast } from './ultimateTargeting.ts';
import { aimStep, inZone, markRipe, spendStep, stepHit, stepReady, swapPartner, swapSpot, type StepState } from './ultimateSteps.ts';

/**
 * The further presses of an R in a duel: two bodies in an open, round arena. The duel server and the
 * offline modes play by the same functions; the 5v5 match has its own loop in mobaSimulation.
 */
export interface DuelBody extends AimPoint { uid:string; yaw:number; hp:number; maxHp:number }

export interface DuelPress {
  /** What goes off. Missing for a stance and for a change of places. */
  cast?:UltimateCast;
  /** The caster stands here at once. */
  blink?:AimPoint;
  /** The other hero stands here at once. */
  swap?:AimPoint;
  /** A thrown hero flies this far. */
  shove?:AimPoint;
  guard?:true;
}

/** `rest` is the share of the first part's damage that has not gone out yet; only a burst asks for it. */
export function pressDuelStep(st:StepState,me:DuelBody,foe:DuelBody|undefined,pointer:AimPoint,now:number,
  bounds:number,opts:{auto?:boolean;rest?:number}={}):DuelPress|null{
  const {plan}=st,living=foe && foe.hp>0?foe:undefined;
  if(plan.kind==='charge' || !(opts.auto?st.left>0:stepReady(st,now)))return null;
  if(plan.kind==='swap' && st.pressed===0){
    const partner=living && swapPartner(st,me,pointer,[living]);
    const to=partner?{x:partner.x,z:partner.z}:swapSpot(st,pointer);
    if(partner)stepHit(st,partner.uid,now);
    st.at=to;
    spendStep(st,now,0);
    st.closesAt=now+2200;
    return {blink:to,...(partner?{swap:{x:me.x,z:me.z}}:{})};
  }
  const aim=aimStep(st,me,pointer,living && st.marks.has(living.uid)?[living]:[],bounds,false);
  if(!aim)return null;
  if(plan.kind==='guard'){
    spendStep(st,now,0);
    return {guard:true};
  }
  const {cast}=aim;
  if(plan.kind==='mark')cast.share=plan.share*markRipe(st,now,!!opts.auto);
  else if(plan.kind==='burst')cast.share=plan.first*(opts.rest??0)+plan.share;
  else if(opts.auto)cast.share=plan.share*.6;
  spendStep(st,now,Math.round(cast.spec.windup*1000));
  return {cast,...(aim.blink?{blink:aim.blink}:{}),...(aim.shove?{shove:aim.shove}:{})};
}

/** Somebody ran into the stance: the blow goes back. */
export function counterDuelStep(st:StepState,me:DuelBody,foe:DuelBody,now:number,bounds:number):UltimateCast{
  const {cast}=aimStep(st,me,foe,[foe],bounds,false)!;
  st.guardUntil=now;
  st.closesAt=now+Math.round(cast.spec.windup*1000);
  return {...cast,stage:3};
}

export interface DuelStepTick {
  /** The window ran out and the plan strikes by itself. */
  auto?:true;
  /** The zone bites now: damage as a share of the whole R; `pull` points to its middle. */
  bite?:{share:number;foe:boolean;heals:boolean;pull?:AimPoint};
  over?:true;
}
/** `graceMs`: how late the news of a hit may come in. */
export function tickDuelStep(st:StepState,me:DuelBody,foe:DuelBody|undefined,now:number,dt:number,graceMs:number):DuelStepTick{
  const {plan}=st;
  if(plan.kind==='charge')return {};
  if(!st.landed && now>=st.tickAt-500)st.landed=true;
  const out:DuelStepTick={},living=foe && foe.hp>0?foe:undefined,{zone}=plan;
  if(st.landed && zone && plan.kind==='field' && st.left>0){
    if(zone.follows && living && st.marks.has(living.uid)){
      const dx=living.x-st.at.x,dz=living.z-st.at.z,d=Math.hypot(dx,dz),step=Math.min(d,10.8*dt);
      if(d>.05)st.at={x:st.at.x+dx/d*step,z:st.at.z+dz/d*step};
    }
    if(now>=st.tickAt){
      st.tickAt=now+500;
      const hit=!!living && inZone(st,me,living);
      const heals=!!zone.heals && inZone(st,me,me);
      if(hit || heals)out.bite={share:hit?zone.tick:0,foe:hit,heals,...(hit && zone.pulls?{pull:{x:st.at.x,z:st.at.z}}:{})};
    }
  }
  const unhit=(plan.kind==='chase'||plan.kind==='mark'||plan.kind==='throw') && st.marks.size===0;
  if(plan.auto && st.left>0 && now>=st.closesAt-60 && !unhit)out.auto=true;
  else if(now>=st.closesAt || (st.left<=0 && now>=st.guardUntil) || (unhit && now>=st.opensAt+graceMs))out.over=true;
  return out;
}
