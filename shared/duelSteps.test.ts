import assert from 'node:assert/strict';
import test from 'node:test';
import type { FighterId } from './economyCatalog.ts';
import { aimUltimate, ultimateHits, ultimateSpec } from './ultimateTargeting.ts';
import { openStep, stepHit, type StepState } from './ultimateSteps.ts';
import { counterDuelStep, pressDuelStep, tickDuelStep, type DuelBody } from './duelSteps.ts';

const body=(uid:string,x:number,z:number,yaw=0):DuelBody=>({uid,x,z,yaw,hp:900,maxHp:1000});
function duel(id:FighterId,form=0,foe=body('b',0,9)){
  const me=body('a',0,0),cast=aimUltimate(ultimateSpec(id,form),me,foe,65,false)!;
  const st=openStep(id,form,false,cast,0);
  stepHit(st,'b',Math.round(cast.spec.windup*1000));
  return {me,foe,st,cast};
}
const at=(st:StepState,ms=0)=>st.opensAt+ms;

test('a press outside the window does nothing',()=>{
  const {me,foe,st}=duel('sanji');
  assert.equal(pressDuelStep(st,me,foe,foe,at(st,-1),65),null);
  assert.ok(pressDuelStep(st,me,foe,foe,at(st),65)?.cast);
  assert.equal(pressDuelStep(st,me,foe,foe,at(st,900),65),null);
});

test('a burst pays out what the volley still owes, on top of its own share',()=>{
  const {me,foe,st}=duel('luffy');
  const early=pressDuelStep(structuredCloneStep(st),me,foe,foe,at(st),65,{rest:.8})!.cast!.share!;
  const late=pressDuelStep(st,me,foe,foe,at(st),65,{rest:.1})!.cast!.share!;
  assert.ok(early>late && late>st.plan.share);
});

test('Shambles trades places and then allows Gamma Knife',()=>{
  const {me,foe,st}=duel('law_surgeon');
  const p=pressDuelStep(st,me,foe,foe,at(st),65)!;
  assert.deepEqual(p.blink,{x:foe.x,z:foe.z});
  assert.deepEqual(p.swap,{x:me.x,z:me.z});
  assert.equal(p.cast,undefined);
  const now=body('a',foe.x,foe.z),then=body('b',me.x,me.z);
  const knife=pressDuelStep(st,now,then,then,at(st,80),65)!;
  assert.ok(ultimateHits(knife.cast!,then));
  assert.equal(pressDuelStep(st,now,then,then,at(st,900),65),null);
});

test('a throw moves the hero that hangs in the air and hits where it lands',()=>{
  const {me,foe,st}=duel('smoker_white');
  const p=pressDuelStep(st,me,foe,{x:-30,z:9},at(st),65)!;
  assert.ok(p.shove!.x<-5);
  assert.ok(ultimateHits(p.cast!,{x:foe.x+p.shove!.x,z:foe.z+p.shove!.z}));
});

test('a stance costs the press; the blow that runs into it is paid back once',()=>{
  const {me,foe,st}=duel('sengoku_buddha');
  assert.deepEqual(pressDuelStep(st,me,foe,foe,at(st),65),{guard:true});
  const back=counterDuelStep(st,me,{...foe,z:5},at(st,300),65);
  assert.equal(back.stage,3);
  assert.ok(ultimateHits(back,{x:0,z:5}));
  assert.ok(tickDuelStep(st,me,foe,at(st,300+Math.round(back.spec.windup*1000)),.05,160).over);
});

test('a zone bites every half second, only inside, and heals its owner where it says so',()=>{
  const {me,st}=duel('akainu_magma');
  const inside=body('b',st.at.x,st.at.z),outside=body('b',st.at.x+30,st.at.z);
  let bites=0;
  for(let t=0;t<=at(st,1400);t+=50)if(tickDuelStep(st,me,inside,t,.05,160).bite?.foe)bites++;
  assert.ok(bites>=2 && bites<=4,String(bites));
  assert.equal(tickDuelStep(st,me,outside,at(st,2000),.05,160).bite,undefined);
  const {st:nest,me:owner}=duel('marco_phoenix',2,body('b',0,1));
  let healed=0;
  for(let t=0;t<=at(nest,1400);t+=50)if(tickDuelStep(nest,owner,undefined,t,.05,160).bite?.heals)healed++;
  assert.ok(healed>=2);
});

test('windows that no hit has opened close by themselves, but wait for late news',()=>{
  const {me,foe,st}=duel('sanji');
  st.marks.clear();
  assert.equal(tickDuelStep(st,me,foe,at(st,500),.05,950).over,undefined);
  assert.ok(tickDuelStep(st,me,foe,at(st,500),.05,160).over);
});

test('a seal left alone goes off by itself',()=>{
  const {me,foe,st}=duel('nami_storm');
  const late=st.closesAt-30;
  assert.ok(tickDuelStep(st,me,foe,late,.05,160).auto);
  const p=pressDuelStep(st,me,foe,foe,late,65,{auto:true})!;
  assert.ok(Math.abs(p.cast!.share!-st.plan.share*.6)<1e-9);
});

function structuredCloneStep(st:StepState):StepState {
  return {...st,marks:new Map(st.marks),at:{...st.at}};
}
