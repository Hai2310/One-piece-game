import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharactersData } from '../src/game/specsLoader.ts';
import type { FighterId } from './economyCatalog.ts';
import { aimUltimate, channelDuration, ultimateHits, ultimateSpec } from './ultimateTargeting.ts';
import { aimStep, CHARGE, chargedSpec, chargePerfect, chargePower, chargeShare, heldTarget, inZone, levelName, markRipe, openStep, previewStep, rewardStep,
  spendStep, stepGuide, stepHit, stepName, stepOver, stepReady, stepView, swapPartner, swapSpot, ultimateLevel, ultimatePlan, viewPlan,
  type StepKind } from './ultimateSteps.ts';

const me={x:0,z:0,yaw:0};
/** Every playable R: 43 heroes, all their forms, and Snakeman. */
const all=getCharactersData().characters.flatMap((c)=>c.forms.flatMap((f,form)=>
  (f.subModes??['boundman']).map((sub)=>({id:c.id as FighterId,form,snake:sub==='snakeman'}))));
/** The aimed first cast of a hero, and its step. */
function opened(id:FighterId,form=0,far=9,snake=false){
  const cast=aimUltimate(ultimateSpec(id,form,snake),me,{x:0,z:far},65,false)!;
  return {cast,st:openStep(id,form,snake,cast,0)};
}

test('every R has a second part of its own: a name in both languages, a guide and sane numbers',()=>{
  assert.equal(all.length,109);
  const kinds=new Map<StepKind,number>();
  for(const {id,form,snake} of all){
    const p=ultimatePlan(id,form,snake),tag=id+' '+form;
    kinds.set(p.kind,(kinds.get(p.kind)??0)+1);
    assert.ok(p.vi && p.en,tag);
    const guides=[stepGuide(id,form,false,snake),stepGuide(id,form,true,snake)];
    assert.ok(guides[0].includes(p.vi) && guides[1].includes(p.en) && guides[0]!==guides[1],tag);
    assert.ok(guides.every((g)=>!/undefined|NaN/.test(g)),tag);
    // The first press keeps most of the R; everything landing is worth more than the old single press, never double.
    // The first of Law's two presses only changes places.
    const best=p.first+(p.kind==='charge'?p.share+CHARGE.perfectBonus:p.share*(p.kind==='swap'?1:p.presses));
    assert.ok(p.first>=.7 && p.first<1 && best>1.1 && best<1.6,tag+' '+best);
    assert.ok(p.presses>=1 && p.presses<=3 && p.openMs>=1100 && p.openMs<=4300,tag);
    if(p.kind==='charge')assert.equal(p.strikes.length,0,tag);
    else for(const s of p.strikes)assert.ok(s.windup>=.2 && s.windup<=.65 && s.radius>0 && s.cc.durationMs>=300,tag);
    assert.ok(ultimateLevel(id,form,snake)>=0 && ultimateLevel(id,form,snake)<=3 && levelName(ultimateLevel(id,form,snake),true));
  }
  assert.equal(kinds.size,12);
  for(const [kind,n] of kinds)assert.ok(n<=109*.22,kind+' '+n);
});

test('two forms of one hero never share the same second part',()=>{
  const byHero=new Map<string,Set<string>>();
  for(const {id,form,snake} of all){
    const names=byHero.get(id) ?? byHero.set(id,new Set()).get(id)!;
    const name=stepName(ultimatePlan(id,form,snake),true);
    assert.ok(!names.has(name),id+' '+name);
    names.add(name);
  }
});

test('levels run from easy to expert',()=>{
  const levels=new Set(all.map(({id,form,snake})=>ultimateLevel(id,form,snake)));
  assert.deepEqual([...levels].sort(),[0,1,2,3]);
});

test('a second press waits for the first part, closes in time and needs a hit where it is about a hero',()=>{
  for(const {id,form,snake} of all){
    const {cast,st}=opened(id,form,Math.min(9,Math.max(1,ultimateSpec(id,form,snake).range)),snake);
    if(st.plan.kind==='charge'){assert.equal(stepView(st,5000),null);continue;}
    const needs=['chase','mark','throw'].includes(st.plan.kind),tag=id+' '+form;
    assert.equal(stepReady(st,st.opensAt-1),false,tag);
    assert.equal(stepReady(st,st.opensAt),!needs,tag);
    stepHit(st,'b',Math.round(cast.spec.windup*1000));
    assert.ok(stepReady(st,st.opensAt),tag);
    assert.equal(stepReady(st,st.closesAt),false,tag);
    assert.ok(stepOver(st,st.closesAt),tag);
    const end=(cast.spec.windup+channelDuration(cast.spec))*1000;
    if(st.plan.kind==='burst')assert.ok(cast.spec.channel && st.closesAt<end && st.closesAt-st.opensAt>250,tag+' has a volley to cut into');
    else assert.ok(st.opensAt>end,tag);
  }
});

test('without a hit the pursuit, the seal and the throw end as soon as the first part is over',()=>{
  for(const id of ['sanji','nami_storm','smoker_white'] as const){
    const {st}=opened(id);
    assert.ok(['chase','mark','throw'].includes(st.plan.kind));
    st.landed=true;
    assert.ok(stepOver(st,st.opensAt));
  }
});

test('holding back: longer, wider and stronger, with a short perfect moment',()=>{
  const p=ultimatePlan('garp_fist',0),s=ultimateSpec('garp_fist',0);
  assert.equal(p.kind,'charge');
  assert.equal(chargePower(-5),0);
  assert.equal(chargePower(700),.5);
  assert.equal(chargePower(9999),1);
  const [weak,half,full]=[0,.5,1].map((n)=>chargedSpec(s,n));
  assert.ok(weak.range<half.range && half.range<full.range && weak.radius<full.radius);
  assert.ok(weak.range<s.range && full.range>s.range);
  assert.deepEqual([1399,1400,1700,1701].map(chargePerfect),[false,true,true,false]);
  assert.ok(chargeShare(p,1400)>chargeShare(p,1800) && chargeShare(p,1800)>chargeShare(p,300));
  // A tap never loses more than the first share, and the target stays in reach.
  assert.equal(chargeShare(p,0),p.first);
  const at=heldTarget(me,{x:0,z:900},full)!;
  assert.ok(Math.abs(at.z-full.range)<1e-9);
  assert.equal(heldTarget(me,{x:.2,z:.2},full),null);
});

test('a seal ripens for 1.4 seconds and keeps 60% when it goes off by itself',()=>{
  const {st}=opened('nami_storm');
  assert.equal(st.plan.kind,'mark');
  assert.ok(markRipe(st,st.opensAt)<.63);
  assert.ok(markRipe(st,st.opensAt+700)>markRipe(st,st.opensAt+200));
  assert.equal(markRipe(st,st.opensAt+5000),1);
  assert.equal(markRipe(st,st.opensAt+5000,true),.6);
});

test('the pursuit reaches the hero that was hit, wherever it ran inside the range',()=>{
  const {st}=opened('kizaru_light');
  assert.equal(st.plan.kind,'chase');
  const prey={uid:'b',x:14,z:-9};
  const aim=aimStep(st,me,{x:0,z:5},[prey],65,false)!;
  assert.deepEqual(aim.who,['b']);
  assert.ok(ultimateHits(aim.cast,prey));
  assert.equal(aim.cast.stage,2);
  assert.equal(aimStep(st,me,{x:0,z:5},[{uid:'b',x:0,z:st.plan.strikes[0].range+20}],65,false),null);
});

test('a seal goes off on every bearer in range at once',()=>{
  const {st}=opened('robin_pre_ts');
  assert.equal(st.plan.kind,'mark');
  const far=st.plan.strikes[0].range+5;
  const aim=aimStep(st,me,{x:3,z:3},[{uid:'b',x:3,z:3},{uid:'c',x:-9,z:0},{uid:'d',x:far,z:0}],200,false)!;
  assert.deepEqual(aim.who.sort(),['b','c']);
  assert.ok(ultimateHits(aim.cast,{x:3,z:3}) && ultimateHits(aim.cast,{x:-9,z:0}) && !ultimateHits(aim.cast,{x:far,z:0}));
});

test('a throw lands where the pointer is, no farther than its reach, and takes everybody along when it says so',()=>{
  const {st}=opened('blackbeard_dark');
  assert.ok(st.plan.toss?.all);
  const [b,c]=[{uid:'b',x:0,z:6},{uid:'c',x:2,z:7}];
  const aim=aimStep(st,me,{x:50,z:6},[b,c],200,false)!;
  assert.deepEqual(aim.who.sort(),['b','c']);
  assert.ok(Math.abs(Math.hypot(aim.shove!.x,aim.shove!.z)-st.plan.toss!.reach)<1e-6);
  for(const u of [b,c])assert.ok(ultimateHits(aim.cast,{x:u.x+aim.shove!.x,z:u.z+aim.shove!.z}));
  const {st:one}=opened('smoker_white');
  assert.equal(aimStep(one,me,{x:50,z:6},[b,c],200,false)!.who.length,1);
});

test('weapons come home from where they landed, heroes fly back to where they started',()=>{
  const {st:hammer,cast}=opened('loki_elbaf',0,12);
  assert.equal(hammer.plan.kind,'recall');
  const back=aimStep(hammer,{x:4,z:0},{x:0,z:0},[],65,false)!.cast;
  assert.deepEqual(back.origin,cast.target);
  assert.ok(Math.hypot(back.target.x-4,back.target.z)<1e-6);
  const {st:soul}=opened('brook_soul',1,12);
  assert.ok(soul.plan.self);
  const home=aimStep(soul,{x:0,z:12},{x:9,z:9},[],65,false)!.cast;
  assert.ok(Math.hypot(home.target.x,home.target.z)<1e-6);
});

test('somebody thrown by the first blow stays within reach of the second one',()=>{
  let thrown=0;
  for(const {id,form,snake} of all){
    const {st,cast}=opened(id,form,9,snake),cc=cast.spec.cc,k=st.plan.kind;
    if((k!=='chain' && k!=='recall') || cc.kind!=='knockback' || st.plan.self)continue;
    thrown++;
    const down=cast.spec.windup*1000+channelDuration(cast.spec)*1000+cc.durationMs;
    assert.ok(st.opensAt>=down,id+' '+form+' opens while its victim is still in the air');
    const at={uid:'b',x:0,z:9+(cc.distanceM??0)},here=cast.spec.motion==='cast'?me:cast.target;
    assert.ok(ultimateHits(aimStep(st,here,at,[at],65,false)!.cast,at),id+' '+form+' cannot reach its victim');
  }
  assert.ok(thrown>=4,String(thrown));
});

test('the Python turns at the end of the first fist',()=>{
  const {st,cast}=opened('luffy_post_ts',3,16,true);
  assert.equal(st.plan.kind,'bend');
  const turn=aimStep(st,me,{x:20,z:16},[],65,false)!.cast;
  assert.deepEqual(turn.origin,cast.target);
  assert.ok(ultimateHits(turn,{x:cast.target.x+8,z:cast.target.z}));
  assert.ok(!ultimateHits(turn,{x:cast.target.x-6,z:cast.target.z}));
  const v=stepView(Object.assign(st,{landed:true}),st.opensAt)!;
  assert.equal(viewPlan('luffy_post_ts',v),st.plan);
});

test('a decoy leaves its blast behind while the hero steps away',()=>{
  const {st}=opened('usopp_sogeking');
  assert.equal(st.plan.kind,'decoy');
  const aim=aimStep(st,me,{x:-40,z:0},[],65,false)!;
  assert.deepEqual(aim.cast.target,{x:0,z:0});
  assert.ok(Math.abs(Math.hypot(aim.blink!.x,aim.blink!.z)-st.plan.strikes[0].range)<1e-6);
});

test('Shambles: the hero under the pointer inside the Room, else empty ground, then one more cut',()=>{
  const {st}=opened('law_surgeon');
  assert.equal(st.plan.kind,'swap');
  const mid=st.at,units=[{uid:'b',x:mid.x+3,z:mid.z},{uid:'far',x:mid.x+40,z:mid.z}];
  assert.equal(swapPartner(st,{uid:'a',x:0,z:0},{x:mid.x+3,z:mid.z+1},units)?.uid,'b');
  assert.equal(swapPartner(st,{uid:'a',x:0,z:0},{x:mid.x+40,z:mid.z},units),undefined);
  const spot=swapSpot(st,{x:mid.x+90,z:mid.z});
  assert.ok(Math.hypot(spot.x-mid.x,spot.z-mid.z)<=st.plan.zone!.radius);
  spendStep(st,st.opensAt,0);
  assert.ok(stepReady(st,st.opensAt+60));
  assert.equal(aimStep(st,{...me,...mid},{x:mid.x+3,z:mid.z},[],65,false)!.cast.spec.cc.kind,'stun');
});

test('zones follow the hero that carries them, or lie where the blow went',()=>{
  const {st:own}=opened('shanks_crimson');
  assert.ok(own.plan.zone?.own);
  assert.ok(inZone(own,{x:30,z:30},{x:33,z:30}));
  const {st:fixed}=opened('akainu_magma');
  assert.ok(!fixed.plan.zone?.own);
  assert.ok(inZone(fixed,{x:30,z:30},fixed.at) && !inZone(fixed,{x:30,z:30},{x:30,z:30}));
});

test('the marker of the next press shows exactly what the press will do',()=>{
  const near=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z)<.03;
  const seen=new Set<StepKind>();
  for(const {id,form,snake} of all){
    const {st}=opened(id,form,Math.min(9,Math.max(1,ultimateSpec(id,form,snake).range)),snake),tag=id+' '+form;
    const k=st.plan.kind,foes=[{uid:'b',x:1,z:8},{uid:'c',x:4,z:9}],pointer={x:-6,z:11},hero={uid:'a',...me};
    st.landed=true;
    for(const u of foes)stepHit(st,u.uid,1);
    if(k==='charge')continue;
    const now=st.opensAt+20,v=stepView(st,now)!,next=previewStep(id,v,hero,pointer,foes,foes,65,false);
    if(['burst','field','mark','guard'].includes(k)){
      assert.equal(next,null,tag);
      continue;
    }
    seen.add(k);
    assert.ok(next,tag);
    if(k==='swap'){
      assert.ok(near(next.spot!,swapSpot(st,pointer)),tag);
      assert.deepEqual(previewStep(id,v,hero,{x:1,z:7},foes,foes,65,false)!.spot,{x:1,z:8},tag);
      continue;
    }
    const aim=aimStep(st,me,pointer,foes,65,false)!;
    assert.ok(near(next.cast!.target,aim.cast.target) && near(next.cast!.origin,aim.cast.origin),tag);
    assert.deepEqual(next.cast!.spec,aim.cast.spec,tag);
    if(k==='throw')assert.equal(next.ways.length,aim.who.length,tag);
    if(k==='decoy')assert.ok(near(next.spot!,aim.blink!),tag);
    // Nothing is drawn while the press is not open.
    assert.equal(previewStep(id,{...v,s:0},hero,pointer,foes,foes,65,false),null,tag);
  }
  assert.deepEqual([...seen].sort(),['bend','chain','chase','decoy','recall','swap','throw']);
});

test('a chain opens again after each strike; a takedown grants one more, never past three',()=>{
  const {st}=opened('enel_god');
  assert.equal(st.plan.presses,3);
  let now=st.opensAt;
  for(let left=2;left>=0;left--){
    assert.ok(stepReady(st,now));
    spendStep(st,now,380);
    assert.equal(st.left,left);
    if(left)assert.ok(!stepReady(st,now+400));
    now+=440;
  }
  assert.ok(stepOver(st,now));
  assert.ok(rewardStep(st,now));
  assert.ok(stepReady(st,now+300));
  st.left=3;
  assert.equal(rewardStep(st,now),false);
  const {st:mark}=opened('nami_storm');
  assert.equal(rewardStep(mark,mark.opensAt),false);
});

test('a stance stands for 0.8 seconds and everybody can see it',()=>{
  const {st}=opened('sengoku_buddha');
  assert.equal(st.plan.kind,'guard');
  st.landed=true;
  const now=st.opensAt+100;
  assert.ok(stepView(st,now)!.n===1);
  spendStep(st,now,0);
  assert.equal(stepView(st,now+400)!.g,true);
  assert.ok(!stepOver(st,now+799) && stepOver(st,now+800));
});
