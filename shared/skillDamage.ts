import { FIGHTER_CATALOG, type FighterId } from './economyCatalog.ts';
import { supportArea } from './ultimateTechniques.ts';
import type { UltimateSpec } from './ultimateTargeting.ts';

const rankPower = { C:-18, B:-10, A:0, S:16, SS:38, SSS:70, 'SSS+':104 };
const signaturePower:Partial<Record<FighterId,number>> = {
  roger_king:24, shanks_crimson:20, whitebeard_quake:18, garp_fist:18,
  kaido:34, luffy_post_ts:20, zoro:14, sanji:10, law_surgeon:8,
  akainu_magma:14, ace_flame:9, enel_god:8, loki_elbaf:12,
};

/** Share of the hero's rank that ends up in the damage of R (see `skillDamage`). */
const RANK_IN_ULT = .78;

/**
 * A move's damage with the hero's rank fading out of it: `left` is 1 while the rank counts in full and 0
 * once it is gone (5v5, late match). Hits of a multi-hit Q/E can be passed one by one.
 */
export function fadeRank(id:FighterId, kind:'skill'|'ult', damage:number, left:number){
  const rank=rankPower[FIGHTER_CATALOG[id]?.tier ?? 'A'];
  if(kind==='ult')return Math.max(Math.min(damage,400),damage-RANK_IN_ULT*rank*(1-left));
  return damage*(1+rank/1200*left)/(1+rank/1200);
}

// Per cast, before gear, defence, form multipliers and precision. A channel
// divides this amount among its pulses, including the heavier last hit.
export function skillDamage(id:FighterId, progress:number, slot:string, authored:number, r:UltimateSpec){
  const rank=rankPower[FIGHTER_CATALOG[id].tier ?? 'A'];
  if(slot!=='O_ult'){
    // Preserve the relative costs of mobility and multi-hit skills.
    const floor=slot==='U_neutral'?175:slot==='I_neutral'||slot==='W_I'?238:118;
    const base=Math.max(authored,floor+progress*45);
    return Math.round(base*(1+rank/1200));
  }
  const utility=supportArea(r)?38:r.technique?.trait==='drain'?19:0;
  const control=r.cc.durationMs>=1500?12:r.cc.kind==='knockback' && (r.cc.distanceM??0)>8?10:0;
  const commitment=(r.requiredPassiveStacks?32:0)+(r.windup>=.9?12:0)+(r.shape==='line' && (r.slim??r.radius)<5?9:0);
  const reach=(r.range>=80?12:0)+((r.slim??r.radius)>=10?9:0);
  const base=390+rank+progress*56+r.cooldownSec*2.05+commitment+(signaturePower[id]??0);
  // Retain authored differences, e.g. alternate forms and finishers.
  const value=RANK_IN_ULT*(base-utility-control-reach)+(1-RANK_IN_ULT)*authored;
  return Math.round(Math.min(680,Math.max(400,value)));
}
