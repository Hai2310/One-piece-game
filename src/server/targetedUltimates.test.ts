import assert from 'node:assert/strict';
import test from 'node:test';
import { clubSpinYaw, spinLaunchDirection, pulseDamage, channelDuration, LIVE_SAKUGA_SECONDS, sakugaProgress, aimUltimate, LINE_END, ultimateHits, ultimateSpec, ultimateTravel, usesRageForSkills } from '../../shared/ultimateTargeting.ts';
import { classifySkillMotionStyle } from '../game/Fighter.ts';
import { getCharactersData } from '../game/specsLoader.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';
import { applyCrowdControl } from '../../shared/crowdControl.ts';
import { MOBA_FLY_OVER_Y, moveWithMobaCollision, type MobaSolidObstacle } from '../../shared/mobaCollision.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';

const origin={x:0,z:0};
const start=100000;
function encounter(fighterId:FighterId='enel_god') {
  const sim=new MobaMatchSimulation('R',[
    {uid:'a',slot:1,team:1,username:'A',fighterId,skinId:'skin_default',maxHp:4000},
    {uid:'ally',slot:2,team:1,username:'Ally',fighterId:'luffy',skinId:'skin_default',maxHp:4000},
    {uid:'b',slot:4,team:2,username:'B',fighterId:'zoro',skinId:'skin_default',maxHp:4000},
    {uid:'c',slot:5,team:2,username:'C',fighterId:'zoro',skinId:'skin_default',maxHp:4000},
    {uid:'d',slot:6,team:2,username:'D',fighterId:'zoro',skinId:'skin_default',maxHp:4000},
  ],start);
  const [a,ally,b,c,d]=['a','ally','b','c','d'].map(uid=>sim.getHero(uid)!);
  Object.assign(a,{x:-38,z:0,rage:300,level:4});
  for (const h of [b,c,d,ally]) Object.assign(h,{x:2,z:0});
  c.z=3;
  let now=start;
  const ticks=(n:number)=>{while(n-->0)sim.tick(.05,now+=50)};
  /** An R that is held back is let go when it is full. */
  const letGo=(x:number,z:number)=>{
    if(a.ultimate?.hold===undefined)return;
    ticks(28);
    assert.ok(sim.castStep('a',x,z,now));
  };
  return {sim,a,b,c,d,ally,ticks,letGo};
}

test('level 3 cannot cast even a free R, level 4 can',()=>{
  const {a,sim}=encounter('nami_pre_ts');
  Object.assign(a,{level:3,x:-8,rage:0});
  assert.equal(sim.castUltimate('a',2,0,start),false);
  a.level=4;
  assert.ok(sim.castUltimate('a',2,0,start));
});

test('all fighter forms have an aimable R with valid timings and real skill data',()=>{
  const ids=new Set<string>(), shapes=new Set<string>(), themes=new Set<string>();
  for(const hero of getCharactersData().characters){
    ids.add(hero.id);
    const signatures=new Set<string>();
    hero.forms.forEach((form,i)=>{
      const s=ultimateSpec(hero.id,i);
      assert.ok(form.skills.O_ult?.damage>0 && s.range<=120 && s.windup>0 && s.radius>0 && s.cooldownSec>=5 && s.cooldownSec<=60,hero.id);
      if(s.self){
        // No aim: any requested point resolves to the caster's own position.
        assert.deepEqual(aimUltimate(s,origin,{x:50,z:9},120,true)?.target,origin);
      }else{
        assert.ok(aimUltimate(s,origin,{x:s.range,z:0},120,true));
        const past=aimUltimate(s,origin,{x:s.range+.01,z:0},150,true);
        // What always runs its whole range takes the direction only.
        if(s.full)assert.equal(past?.target.x,s.range);
        else assert.equal(past,null);
        assert.ok(s.radius>=(s.shape==='line'?4.5:6),hero.id+' '+i+' is narrow');
      }
      signatures.add(JSON.stringify(s));
      shapes.add(s.shape);
      themes.add(s.theme);
    });
    assert.equal(signatures.size,hero.forms.length,hero.id);
  }
  assert.equal(ids.size,43);
  assert.equal(shapes.size,4);
  assert.equal(themes.size,12);
  assert.notDeepEqual(ultimateSpec('luffy_post_ts',3,true),ultimateSpec('luffy_post_ts',3,false));
});

test('finite line, cone, ring and arena bounds match the preview',()=>{
  const target={x:16,z:0};
  const line=aimUltimate(ultimateSpec('zoro',0),origin,target,20,false)!;
  const cone=aimUltimate(ultimateSpec('luffy',0),origin,target,20,false)!;
  const ring=aimUltimate(ultimateSpec('smoker_white',1),origin,target,20,false)!;
  // Whoever stands under the pointer is hit, a few centimetres past it as well.
  assert.equal(line.target.x,20); // stopped by the border of the arena
  assert.equal(cone.target.x,16);
  assert.equal(ultimateHits(line,{x:20+LINE_END-.1,z:0}),true);
  assert.equal(ultimateHits(cone,{x:16+LINE_END-.1,z:0}),true);
  assert.equal(ultimateHits(line,{x:20+LINE_END+.2,z:0}),false);
  assert.equal(ultimateHits(line,{x:7,z:2}),true);
  // A cone is a few metres broad right where it begins.
  assert.equal(ultimateHits(cone,{x:1,z:2}),true);
  assert.equal(ultimateHits(cone,{x:1,z:cone.spec.mouth!+1}),false);
  assert.equal(ultimateHits(cone,{x:14,z:5}),true);
  assert.equal(ultimateHits(cone,{x:-1,z:0}),false);
  assert.equal(ultimateHits(ring,target),false);
  assert.equal(ultimateHits(ring,{x:9,z:0}),true);
  assert.equal(aimUltimate(line.spec,origin,origin,20,false),null);
  assert.equal(aimUltimate(ring.spec,origin,{x:16,z:16},20,false),null);
  assert.ok(aimUltimate(ring.spec,origin,{x:16,z:16},20,true));
});

test('pointing at an enemy hits him with every R that has no safe centre',()=>{
  for(const {id,forms} of getCharactersData().characters)forms.forEach((_,i)=>{
    const spec=ultimateSpec(id,i);
    if(spec.shape==='ring')return;
    const cast=aimUltimate(spec,origin,{x:5,z:0},120,true)!;
    // The feet are up to a step away from the pointer that lies on the body.
    for(const [x,z] of [[5,0],[6.2,.3],[4.1,-.3]])assert.ok(ultimateHits(cast,{x,z}),id+' '+i+' at '+x);
  });
});

test('invalid, uncharged, silenced, duplicate and cooldown casts cannot spend rage',()=>{
  const {sim,a,ticks}=encounter();
  for(const x of [NaN,Infinity]) assert.equal(sim.castUltimate('a',x,0,start),false);
  assert.equal(a.rage,300);
  a.rage=100;
  assert.equal(sim.castUltimate('a',2,0,start),false);
  a.rage=300;
  applyCrowdControl(a.ccState,{kind:'silence',durationMs:1400},{nowMs:start});
  assert.equal(sim.castUltimate('a',2,0,start),false);
  ticks(30);
  a.rage=300;
  assert.ok(sim.castUltimate('a',2,0,start+1500));
  assert.equal(a.rage,0);
  a.rage=300;
  assert.equal(sim.castUltimate('a',3,0,start+1501),false);
  ticks(22);
  a.rage=300;
  assert.equal(sim.castUltimate('a',3,0,start+2700),false);
  assert.equal(a.rage,300);
});

test('long-range impact samples current enemies once and leaves allies and dodgers safe',()=>{
  const {sim,b,c,ally,d,ticks}=encounter();
  // Clear of the rock in the middle of the map, which pushes heroes out past the end of the line.
  for(const h of [b,c,d,ally])h.x=4;
  assert.ok(sim.castUltimate('a',4,0,start));
  assert.equal(sim.buildTeamSnapshot(1,true,start).heroes.find(h=>h.uid==='a')?.ultimateAim?.x,33);
  ticks(17);
  assert.equal(b.hp,4000);
  d.z=14;
  ticks(2);
  assert.ok(b.hp<4000 && c.hp<4000);
  assert.equal(d.hp,4000);
  assert.equal(ally.hp,4000);
  const snapshot=sim.buildTeamSnapshot(2,true,start+950);
  assert.ok(snapshot.heroes.find(h=>h.uid==='b')?.cc?.some(cc=>cc.k==='stun'));
  assert.equal(snapshot.heroes.find(h=>h.uid==='a')?.ultimateAim,null);
  const hp=b.hp;
  ticks(5);
  assert.equal(b.hp,hp);
});

test('aerial R travels over the field and lands once',()=>{
  const {sim,a,ticks}=encounter('marco_phoenix');
  a.formIndex=2;
  assert.ok(sim.castUltimate('a',12,12,start));
  const cast=a.ultimate!.cast;
  assert.ok(ultimateTravel(cast,.5).y>10);
  assert.ok(aimUltimate(cast.spec,origin,{x:-60,z:90},118,true));
  ticks(14);
  assert.ok(a.y>5 && a.x>-38 && a.x<2);
  ticks(16);
  assert.equal(a.y,0);
  assert.ok(Math.hypot(a.x-12,a.z-12)<1, JSON.stringify([a.x,a.y,a.z]));
  assert.equal(a.ultimate,undefined);
});

test('all 108 forms resolve their live R against an enemy inside the indicator',()=>{
  for (const hero of getCharactersData().characters) {
    for (const [form,entry] of hero.forms.entries()) {
      const {sim,a,b,ticks,letGo}=encounter(hero.id);
      Object.assign(a,{x:-10,z:0,formIndex:form});
      const spec=ultimateSpec(hero.id,form);
      Object.assign(b,{x:spec.self?-8:spec.shape==='ring'?-6:0,z:0});
      if(spec.requiredPassiveStacks) Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
      assert.ok(sim.castUltimate('a',2,0,start),entry.name);
      letGo(2,0);
      const frames=Math.ceil(spec.windup/.05)+1;
      assert.ok(frames*.05 < LIVE_SAKUGA_SECONDS,entry.name);
      assert.equal(sakugaProgress(spec.windup,spec.windup),.815);
      assert.ok(sakugaProgress(spec.windup-.05,spec.windup)<.815);
      ticks(frames);
      assert.ok(b.hp<4000,hero.id+' '+entry.name);
    }
  }
});

test('ring centre stays safe, silence prevents R, and leaving before impact works',()=>{
  const {sim,a,b,c,d,ticks}=encounter('smoker_white');
  a.formIndex=1;
  a.x=-25;
  c.z=6;
  d.z=8;
  assert.ok(sim.castUltimate('a',2,0,start));
  ticks(10);
  d.z=14;
  ticks(6);
  assert.equal(b.hp,4000);
  assert.ok(c.hp<4000);
  assert.equal(d.hp,4000);
  c.rage=300;
  assert.ok(c.ccState.active.some(cc=>cc.kind==='silence'));
  assert.equal(sim.castUltimate('c',0,0,start+801),false);
  assert.equal(c.rage,300);
});

test('a death during windup cancels damage and clears the telegraph',()=>{
  const {sim,a,b,ticks}=encounter();
  assert.ok(sim.castUltimate('a',2,0,start));
  a.alive=false;
  ticks(22);
  assert.equal(a.ultimate,undefined);
  assert.equal(b.hp,4000);
});

test('duel validation uses the confirmed target area and consumes only one impact',async()=>{
  const {createActorAntiCheatState,validateAndPriceAttack}=await import('./combatValidator.ts');
  const aimed=aimUltimate(ultimateSpec('enel_god',0),origin,{x:50,z:0},65,false)!;
  const state=createActorAntiCheatState();
  const attack=(x:number)=>validateAndPriceAttack({state,aimed,skillId:'O_ult',
    fighterId:'enel_god',formIndex:0,attackerPos:origin,targetPos:{x,z:0},targetUid:'b',
    uid:'a',roomCode:'DUEL',mode:'RANKED_1V1',nowMs:start});
  assert.equal(attack(65+LINE_END+1).accepted,false); // past the end of the line
  assert.ok(attack(50).damage>0);
  assert.equal(attack(50).accepted,false);
});

test('Red Roc is a single blow, separate from Storm and Gear 2/3',()=>{
  const hero=getCharactersData().characters.find(h=>h.id==='luffy_post_ts')!;
  const red=hero.forms[0].skills.O_ult;
  assert.match(red.name,/Red Roc/);
  assert.equal(red.hits,1);
  assert.equal(ultimateSpec(hero.id,0).theme,'comet');
  assert.equal(ultimateSpec('luffy',0).theme,'barrage');
  assert.ok((hero.forms[1].skills.O_ult.hits??0)>1);
});

test('Gear 3 R releases both fists on one impact, Q remains Elephant Gatling',()=>{
  const form=getCharactersData().characters.find(h=>h.id==='luffy_post_ts')!.forms[2];
  const r=form.skills.O_ult;
  assert.match(r.name,/Grizzly Magnum/);
  assert.equal(r.hits,1);
  assert.equal(classifySkillMotionStyle('luffy_post_ts',2,'boundman','O_ult',undefined,r,form.id),'twin_bazooka');
  assert.equal(classifySkillMotionStyle('luffy_post_ts',2,'boundman','U_neutral',undefined,form.skills.U_neutral,form.id),'gatling_storm');
  const spec=ultimateSpec('luffy_post_ts',2);
  assert.equal(spec.channel,undefined);
  assert.equal(spec.cc.kind,'knockback');
  const {sim,a,b,c,d,ally,ticks,letGo}=encounter('luffy_post_ts');
  Object.assign(a,{x:-10,formIndex:2,level:16});
  d.z=12;
  if(spec.requiredPassiveStacks) Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
  assert.ok(sim.castUltimate('a',4,0,start));
  letGo(4,0);
  ticks(Math.ceil(spec.windup*20)-1);
  assert.equal(b.hp,4000);
  ticks(1);
  assert.ok(b.hp<4000 && c.hp<4000);
  assert.equal(ally.hp,4000);
  assert.equal(d.hp,4000);
  const after=b.hp;
  d.z=0;
  ticks(25);
  assert.equal(b.hp,after);
  assert.equal(d.hp,4000);
});

test('every sustained R preserves its damage budget and opens during Sakuga',()=>{
  for(const hero of getCharactersData().characters) hero.forms.forEach((form,i)=>{
    const s=ultimateSpec(hero.id,i);
    if(!s.channel)return;
    assert.ok(s.windup<LIVE_SAKUGA_SECONDS && s.cc.durationMs>channelDuration(s)*1000);
    const total=form.skills.O_ult.damage;
    const hits=Array.from({length:s.channel.pulses},(_,j)=>pulseDamage(s,total,j));
    assert.equal(hits.reduce((sum,n)=>sum+n,0),total);
    assert.ok(hits.every(n=>n>0));
  });
  assert.equal(ultimateSpec('luffy_post_ts',0).channel,undefined);
});

for(const [id,form,count] of [['luffy_post_ts',1,9],['luffy',2,7],['kaido',1,7],['kaido',3,8]] as const){
  test(id+' form '+form+' stuns on contact and checks every pulse',()=>{
    const {sim,a,b,c,ally,d,ticks,letGo}=encounter(id);
    Object.assign(a,{x:-10,formIndex:form});
    // inside every cone: form 3 of Kaido reaches 84 units and is still narrow this close
    c.z=id!=='kaido'?3:form===1?6:2;
    d.z=16;
    const spec=ultimateSpec(id,form);
    if(spec.requiredPassiveStacks) Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
    assert.ok(sim.castUltimate('a',4,0,start));
    letGo(4,0);
    const first=Math.ceil(spec.windup*20);
    ticks(first-1);
    assert.equal(b.hp,4000);
    ticks(1);
    assert.ok(b.hp<4000 && c.hp<4000);
    assert.ok(sim.buildTeamSnapshot(2,true,start+first*50).heroes.find(h=>h.uid==='b')?.cc?.some(cc=>cc.k==='stun'));
    assert.equal(d.hp,4000);
    d.z=0;
    c.z=16;
    const left=c.hp;
    let hp=b.hp,hits=1,lateHp=d.hp,lateHits=0;
    for(let j=0;j<55;j++){
      ticks(1);
      if(b.hp<hp) hits++;
      if(d.hp<lateHp)lateHits++;
      lateHp=d.hp;
      hp=b.hp;
    }
    assert.equal(hits,count);
    assert.equal(c.hp,left);
    // A late entrant can outdamage an off-axis target by standing in the bonus zone.
    assert.equal(lateHits,count-1);
    assert.ok(d.hp<4000);
    assert.equal(ally.hp,4000);
    assert.equal(a.ultimate,undefined);
  });
}

test('Gear 2 does not stun again after cleanse and stops when the caster dies',()=>{
  const {sim,a,b,ticks}=encounter('luffy_post_ts');
  Object.assign(a,{x:-10,formIndex:1});
  assert.ok(sim.castUltimate('a',4,0,start));
  ticks(4);
  assert.ok(b.ccState.active.some(c=>c.kind==='stun'));
  b.ccState.active.length=0;
  const hp=b.hp;
  ticks(6);
  assert.ok(b.hp<hp);
  assert.equal(b.ccState.active.some(c=>c.kind==='stun'),false);
  a.alive=false;
  const remaining=b.hp;
  ticks(18);
  assert.equal(b.hp,remaining);
});

test('duel follow-up pulses share one cooldown and still require a target in range',async()=>{
  const {createActorAntiCheatState,validateAndPriceAttack}=await import('./combatValidator.ts');
  const aimed=aimUltimate(ultimateSpec('luffy_post_ts',1),origin,{x:14,z:0},65,false)!;
  const state=createActorAntiCheatState();
  const attack=(pulse:number,z:number,continuation:boolean)=>validateAndPriceAttack({
    state,aimed,pulse,continuation,skillId:'O_ult',fighterId:'luffy_post_ts',formIndex:1,
    attackerPos:origin,targetPos:{x:12,z},targetUid:'b',uid:'a',roomCode:'DUEL',
    mode:'RANKED_1V1',nowMs:start+230*pulse});
  const first=attack(0,0,false);
  assert.ok(first.damage>0);
  assert.equal(attack(1,16,true).accepted,false);
  assert.equal(attack(2,0,true).accepted,true);
  assert.equal(attack(3,0,false).accepted,false);
  assert.ok(attack(8,0,true).damage>first.damage);
});

test('Loki forms have different footprints and the dragon holds a broad stationary discharge',()=>{
  const forms=Array.from({length:4},(_,i)=>ultimateSpec('loki_elbaf',i));
  assert.equal(new Set(forms.map(s=>[s.shape,s.motion,s.cc.kind].join('/'))).size,4);
  const {sim,a,b,c,d,ticks}=encounter('loki_elbaf');
  Object.assign(a,{formIndex:3});
  b.z=9.8;
  c.z=10.2;
  d.x=35;
  assert.ok(sim.castUltimate('a',38,0,start));
  ticks(18);
  assert.equal(a.x,-38);
  assert.ok(b.hp<4000 && d.hp<4000);
  assert.equal(c.hp,4000);
  assert.ok(b.ccState.active.some(cc=>cc.kind==='stun'));
  const first=b.hp;
  ticks(45);
  assert.ok(b.hp<first);
  assert.equal(a.ultimate,undefined);
  assert.equal(c.hp,4000);
});

test('Flash carries the whole R warning, preserves time and hits only at its new location',()=>{
  const {sim,a,b,c,ticks}=encounter();
  c.z=9.5;
  assert.ok(sim.castUltimate('a',2,0,start));
  ticks(5);
  const elapsed=a.ultimate!.elapsed;
  assert.ok(sim.castSummonerSpell('a',0,1,start+250).ok);
  const action=a.ultimate!;
  assert.equal(action.elapsed,elapsed);
  assert.equal(action.start,start);
  assert.equal(action.cast.target.z,9.5);
  assert.equal(action.cast.origin.z,9.5);
  assert.equal(sim.castSummonerSpell('a',1,0,start+251).ok,false);
  ticks(16);
  assert.equal(b.hp,b.maxHp);
  assert.ok(c.hp<c.maxHp);
});

test('Flash cannot re-aim an active damage channel or spend cooldown on rejection',()=>{
  const {sim,a,ticks}=encounter('kaido');
  a.formIndex=1;
  assert.ok(sim.castUltimate('a',2,0,start));
  ticks(18);
  assert.equal(sim.castSummonerSpell('a',0,1,start+900).ok,false);
  assert.equal(a.summonerCooldownSec,0);
  assert.equal(a.ultimate!.cast.target.z,0);
});

test('rescue is paid once at the destination even when no enemy is hit',()=>{
  const {sim,a,ally,b,c,d,ticks}=encounter('chopper_monster');
  Object.assign(a,{x:-10,hp:2000});
  ally.hp=1000;
  for(const e of [b,c,d])e.z=30;
  assert.ok(sim.castUltimate('a',2,0,start));
  ticks(14);
  assert.equal(a.hp,2400);
  assert.equal(ally.hp,1600);
  ticks(3);
  assert.equal(ally.hp,1600);
});

test('Napoleon sweeps once, draining only actual HP lost across the width of the cut',()=>{
  const {sim,a,b,c,d,ticks}=encounter('bigmom_soul');
  a.hp=1500;
  a.x=-26;
  c.z=-7;
  d.z=15;
  b.shieldHp=2000;
  b.shieldRemainingSec=3;
  assert.ok(sim.castUltimate('a',5,0,start));
  ticks(14);
  assert.equal(c.hp,c.maxHp);
  ticks(2);
  assert.equal(b.hp,b.maxHp);
  assert.ok(b.shieldHp<2000);
  assert.equal(d.hp,d.maxHp);
  assert.ok(c.hp<c.maxHp);
  assert.equal(a.hp,1500+Math.round((c.maxHp-c.hp)*.3));
  const after=c.hp;
  b.shieldHp=0;
  ticks(10);
  assert.equal(b.hp,b.maxHp);
  assert.equal(c.hp,after);
});

test('Marco casts directly, phase avoids damage and CC, the flight home heals whoever it crosses',()=>{
  const {sim,a,b,ally,ticks}=encounter('marco_phoenix');
  a.x=-8;
  for(let i=0;i<3;i++)sim.handleAttackEntity('a','hero','b',80,'Strike',start-1500+i*500,'U_neutral');
  assert.equal(a.passive.stacks,0);
  a.hp=1500;
  ally.hp=1000;
  assert.equal(sim.castUltimate('a',120,0,start),false);
  assert.equal(a.passive.stacks,0);
  assert.ok(sim.castUltimate('a',2,0,start));
  assert.equal(a.passive.stacks,0);
  assert.equal(sim.castStep('a',2,0,start),false);
  const snap=sim.buildTeamSnapshot(1,true,start);
  assert.ok(snap.heroes.find(h=>h.uid==='a')?.passive?.phased);
  sim.handleAttackEntity('d','hero','a',400,'stun',start+150,'W_I');
  assert.equal(a.hp,1500);
  assert.equal(a.ccState.active.length,0);
  ticks(34);
  assert.ok(b.hp<b.maxHp);
  const before=ally.hp,mine=a.hp;
  assert.ok(sim.castStep('a',50,50,start+1700));
  ticks(11);
  assert.ok(Math.hypot(a.x+8,a.z)<.6);
  assert.equal(ally.hp,before+Math.round(.09*ally.maxHp));
  assert.equal(a.hp,mine+Math.round(.09*a.maxHp));
  assert.ok(!sim.castStep('a',50,50,start+2260));
});

test('the pursuit flies after whoever was hit and cannot bypass crowd control',()=>{
  const {sim,a,b,ticks}=encounter('sanji');
  Object.assign(a,{x:-10,passive:{...a.passive,stacks:3,expires:start+4000}});
  b.z=9.5;
  assert.ok(sim.castUltimate('a',2,0,start));
  assert.ok(sim.castSummonerSpell('a',0,1,start+25).ok);
  ticks(43);
  assert.ok(a.step?.marks.size);
  applyCrowdControl(a.ccState,{kind:'root',durationMs:500},{nowMs:start+2150});
  assert.ok(!sim.castStep('a',0,0,start+2160));
  ticks(12);
  const prey=sim.getHero([...a.step!.marks.keys()][0])!;
  assert.ok(sim.castStep('a',prey.x,prey.z,start+2750));
  ticks(3);
  prey.x+=2;
  const hp=prey.hp;
  ticks(8);
  assert.ok(prey.hp<hp);
  assert.ok(Math.hypot(a.x-prey.x,a.z-prey.z)<2.5);
});

test('deferred damage can kill once after a missed R and rewards the attacker',()=>{
  const {sim,a,b,ticks}=encounter('zoro');
  Object.assign(a,{x:-9,hp:12,passive:{...a.passive,stacks:4,expires:start+4000}});
  assert.ok(sim.castUltimate('a',-20,0,start));
  sim.handleAttackEntity('b','hero','a',450,'Strike',start+10,'U_neutral');
  assert.ok(a.passive.debt>12);
  ticks(45);
  assert.ok(a.alive);
  ticks(8);
  assert.ok(!a.alive);
  assert.equal(b.kills,1);
  assert.equal(a.deaths,1);
  assert.equal(a.passive.debt,0);
  assert.ok(!sim.castStep('a',0,0,start+2700));
});

test('Brook soul splits travel in two, lands five cuts while phased and flies home once',()=>{
  const {sim,a,b,ally,ticks}=encounter('brook_soul');
  Object.assign(a,{x:-20,formIndex:1,rage:0});
  b.x=ally.x=-8;
  const initialRage=a.rage;
  assert.equal(sim.castUltimate('a',-5,0,start),false);
  assert.equal(a.rage,initialRage);
  assert.equal(a.ultimateReadyAt,undefined);
  Object.assign(a.passive,{stacks:4,expires:start+5000});
  assert.ok(sim.castUltimate('a',-5,0,start));
  assert.equal(a.rage,0);
  let hits=0,mid=0;
  for(let i=1;i<=34;i++){
    const hp=b.hp;
    ticks(1);
    if(i===6){mid=a.x; assert.ok(mid>-20 && mid<-5);}
    if(i===8)assert.equal(a.x,mid);
    if(b.hp<hp){
      hits++;
      assert.ok(sim.buildTeamSnapshot(1,true,start+i*50).heroes.find(h=>h.uid==='a')?.passive?.phased);
    }
  }
  assert.equal(hits,5);
  assert.equal(ally.hp,ally.maxHp);
  assert.equal(a.x,-5);
  ticks(3);
  assert.ok(sim.castStep('a',9,9,start+1850));
  ticks(9);
  assert.equal(a.x,-20);
  assert.equal(a.ultimateReadyAt,start+32000);
  a.formIndex=0;
  a.rage=300;
  assert.equal(sim.castUltimate('a',-5,0,start+31999),false);
  assert.ok(sim.castUltimate('a',-5,0,start+32000));
  assert.equal(a.ultimateReadyAt,start+55000);
  assert.ok(!sim.castStep('a',9,9,start+32010));
});

test('0 rage and reduced rage ultimates use their authored cost without bypassing cooldown',()=>{
  for(const [id,form,cost] of [['nami_pre_ts',0,0],['lucci_cp0',1,150],['kaido',1,300]] as const){
    const {sim,a,ticks}=encounter(id);
    Object.assign(a,{x:-10,formIndex:form,rage:Math.max(0,cost-1)});
    if(cost>0) assert.equal(sim.castUltimate('a',4,0,start),false);
    a.rage=cost;
    assert.ok(sim.castUltimate('a',4,0,start),id);
    assert.equal(a.rage,0);
    ticks(100);
    assert.ok(!a.ultimate);
    a.rage=300;
    assert.equal(sim.castUltimate('a',4,0,start+5000),false);
  }
});

test('rage-free roster pays no rage across all forms and can cast R with an empty meter',()=>{
  const roster=getCharactersData().characters.filter(hero=>!usesRageForSkills(hero.id));
  assert.equal(roster.length,12);
  for(const hero of roster){
    for(const [i,form] of hero.forms.entries()){
      assert.ok(Object.values(form.skills).every(skill=>skill.rageCost===0),form.name);
      assert.equal(form.conditionalSkills?.Y_awakened.rageCost,0);
      const {sim,a}=encounter(hero.id);
      Object.assign(a,{x:-10,formIndex:i,rage:0});
      const spec=ultimateSpec(hero.id,i);
      if(spec.requiredPassiveStacks){
        assert.equal(sim.castUltimate('a',4,0,start),false);
        Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
      }
      assert.ok(sim.castUltimate('a',4,0,start),form.name);
      assert.equal(a.rage,0);
    }
  }
});

test('item haste applies when R is cast, capped at 45 percent even with blue buff',()=>{
  const {sim,a}=encounter('kaido');
  Object.assign(a,{x:-10,formIndex:3,items:['moba_ope_heart','moba_soul_grimoire']});
  Object.assign(a.passive,{stacks:5,expires:start+6000});
  a.buffs.push({id:'blue_buff',remainingSec:10});
  assert.ok(sim.castUltimate('a',4,0,start));
  assert.equal(a.ultimateReadyAt,start+33000);
  a.items=[];
  assert.equal(sim.buildTeamSnapshot(1,true,start+1000).heroes.find(h=>h.uid==='a')?.ultimateCooldownSec,32);
});

test('only Robin Q and Brook R can create pickups across the roster', async()=>{
  const {createDrops}=await import('../../shared/ultimateDrops.ts');
  const q=[],r=[];
  for(const h of getCharactersData().characters){
    const cast=aimUltimate(ultimateSpec(h.id,0),origin,{x:7,z:0},60,false)!;
    if(createDrops(h.id,undefined,origin,cast.target,60,false))q.push(h.id);
    if(createDrops(h.id,cast,origin,cast.target,60,false))r.push(h.id);
  }
  assert.deepEqual(q,['robin_bloom']);
  assert.deepEqual(r,['brook_soul']);
});

test('Robin Q requires hero damage, creates one field, respects wounds and alternates basic hits',()=>{
  const {sim,a,b,ticks}=encounter('robin_bloom');
  Object.assign(a,{x:-10,hp:1000,antiHealPct:45,antiHealUntilMs:start+5000});
  const hit=(slot:string,ms:number)=>sim.handleAttackEntity('a','hero','b',100,slot==='basic'?'attack':'skill',start+ms,slot);
  b.x=50;
  hit('U_neutral',0);
  assert.equal(Boolean(a.passive.drops),false);
  b.x=2;
  hit('W_U',100);
  assert.equal(Boolean(a.passive.drops),false);
  hit('U_neutral',200);
  const field=a.passive.drops!;
  assert.equal(field.points.length,3);
  hit('U_neutral',300);
  assert.equal(field,a.passive.drops);
  ticks(7);
  const hp=a.hp;
  Object.assign(a,field.points[0]);
  ticks(1);
  assert.equal(a.hp-hp,55);
  assert.equal(field.charged,2);
  Object.assign(a,field.points[1]);
  ticks(1);
  assert.equal(field.taken,1);
  Object.assign(b,{x:a.x+7,z:a.z});
  hit('I_neutral',500);
  assert.ok(field.charged>0);
  const before=b.hp;
  hit('basic',600);
  assert.equal(field.charged,0);
  const boosted=before-b.hp;
  const after=b.hp;
  hit('basic',700);
  assert.equal(boosted-(after-b.hp),60);
  ticks(6);
  assert.equal(field.taken,3);
  ticks(110);
  assert.equal(a.passive.drops,undefined);
});

test('blocked flowers rotate into reach without overlap',()=>{
  const {sim,a}=encounter('robin_bloom');
  a.x=-10;
  const wall={kind:'circle' as const,id:'wall',x:-5.8,z:0,radius:1.6};
  sim.getSolidObstacles=()=>[wall];
  sim.handleAttackEntity('a','hero','b',100,'skill',start,'link_U_neutral');
  const points=a.passive.drops!.points;
  assert.equal(points.length,3);
  for(const p of points){
    assert.ok(Math.hypot(p.x-wall.x,p.z-wall.z)>wall.radius);
    assert.ok(Math.hypot(p.x-a.x,p.z-a.z)>=3);
    for(const other of points)if(other!==p)assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>=3);
  }
});

test('Brook leaves one seal and gets one extended hit',async()=>{
  const {dropReach}=await import('../../shared/ultimateDrops.ts');
  const {sim,a,ticks}=encounter('brook_soul');
  a.x=-10;
  assert.ok(sim.castUltimate('a',4,0,start));
  ticks(16);
  const field=a.passive.drops!;
  assert.equal(field.points.length,1);
  Object.assign(a,field.points[0]);
  ticks(1);
  assert.equal(dropReach(a.passive.drops),6);
  const b=sim.getHero('b')!;
  Object.assign(b,{x:a.x+15,z:a.z});
  const before=b.hp;
  sim.handleAttackEntity('a','hero','b',100,'attack',start+900,'basic');
  assert.equal(a.passive.drops,undefined);
  assert.ok(b.hp<before);
  const after=b.hp;
  sim.handleAttackEntity('a','hero','b',100,'attack',start+1100,'basic');
  assert.equal(b.hp,after);
});

test('Nami must land Q then the gold R zone and only earns one refund for a team hit',()=>{
  const {sim,a,b,ticks}=encounter('nami_storm');
  a.x=-8;
  b.x=4;
  sim.handleAttackEntity('a','hero','b',80,'Thunder',start-900,'link_S_U');
  assert.equal(a.passive.signature.step,1);
  assert.ok(sim.castUltimate('a',4,0,start));
  const ready=a.ultimateReadyAt!;
  ticks(25);
  assert.equal(a.ultimateReadyAt,ready-5000);
  assert.equal(a.passive.signature.step,0);
  assert.ok(a.passive.signature.triggered);
});

test('Brook Soul can alternate the seal strike and E to evade after the final spectral cut',()=>{
  const {sim,a,b,ticks}=encounter('brook_soul');
  Object.assign(a,{x:-10,formIndex:1});
  Object.assign(a.passive,{stacks:4,expires:start+6000});
  assert.ok(sim.castUltimate('a',4,0,start));
  ticks(16);
  assert.equal(a.passive.signature.step,0);
  ticks(18);
  assert.equal(a.passive.signature.step,1);
  Object.assign(a,a.passive.drops!.points[0]);
  ticks(1);
  assert.ok(a.passive.drops?.charged);
  sim.handleAttackEntity('a','hero','b',65,'attack',start+1800,'basic');
  assert.equal(a.passive.signature.step,2);
  sim.handleAttackEntity('a','hero','b',80,'Soul',start+2000,'link_W_I');
  const hp=a.hp;
  sim.handleAttackEntity('b','hero','a',160,'attack',start+2100,'basic');
  assert.equal(a.hp,hp);
  assert.equal(a.passive.signature.buff,'phase');
  assert.equal(a.passive.signature.until,start+2900);
  assert.ok(b.hp>0);
});

test('Hybrid spin launches from the landing point, hits once and leaves outsiders alone',()=>{
  const {sim,a,b,c,d,ticks}=encounter('kaido');
  Object.assign(a,{x:-10,formIndex:2});
  b.x=6;
  d.z=14;
  assert.ok(sim.castUltimate('a',2,0,start));
  ticks(18);
  assert.equal(b.hp,4000);
  ticks(1);
  const hp=b.hp;
  assert.ok(hp<4000 && c.hp<4000);
  assert.equal(d.hp,4000);
  assert.ok(b.ccState.pendingDispX>10 && c.ccState.pendingDispZ>10);
  ticks(6);
  assert.ok(b.y>2 && c.y>2);
  ticks(14);
  assert.equal(b.hp,hp);
  assert.equal(b.y,0);
  assert.ok(b.x>10 && c.z>10);
});

test('Hybrid completes two turns and sends a centred victim along the approach',()=>{
  const cast={spec:ultimateSpec('kaido',2),origin:{x:2,z:12},target:{x:2,z:0}};
  assert.equal(cast.spec.travel,'spin');
  assert.equal(clubSpinYaw(1),Math.PI*4);
  assert.deepEqual(spinLaunchDirection(cast,cast.target),{x:0,z:-12});
  assert.deepEqual(ultimateTravel(cast,1),{x:2,z:0,y:0});
  assert.equal(ultimateSpec('kaido',0).cc.kind,'stun');
});

test('server R totals match each playable form, including both Gear 4 variants',async()=>{
  const {createActorAntiCheatState,validateAndPriceAttack}=await import('./combatValidator.ts');
  for(const hero of getCharactersData().characters){
    let previous=0;
    for(const [formIndex,form] of hero.forms.entries()){
      for(const mode of form.subModes??['boundman']){
        const skills=form.subModeSkills?.[mode]??form.skills;
        const base=skills.O_ult.damage;
        assert.ok(base>=400 && base<=680 && base>=previous,form.id);
        const spec=ultimateSpec(hero.id,formIndex,mode==='snakeman');
        const aimed=aimUltimate(spec,origin,{x:10,z:0},65,false)!;
        const state=createActorAntiCheatState();
        let total=0;
        for(let pulse=0;pulse<(spec.channel?.pulses??1);pulse++){
          const result=validateAndPriceAttack({
            state,aimed,pulse,continuation:pulse>0,skillId:'O_ult',fighterId:hero.id,formIndex,snake:mode==='snakeman',
            attackerPos:origin,targetPos:spec.self?{x:2,z:0}:{x:10,z:spec.shape==='ring'?spec.radius*.75:0},
            targetUid:'b',uid:'a',roomCode:'DUEL',mode:'RANKED_1V1',nowMs:start+250*pulse,
          });
          assert.ok(result.accepted,form.id);
          total+=result.damage;
        }
        assert.equal(total,base,form.id+' '+mode);
      }
      previous=form.skills.O_ult.damage;
    }
  }
});

test('Snakeman R is one King Cobra contact, independent of Boundman and Gear 2',()=>{
  const hero=getCharactersData().characters.find(h=>h.id==='luffy_post_ts')!;
  const form=hero.forms[3];
  const skill=form.subModeSkills!.snakeman!.O_ult;
  assert.match(skill.name,/King Cobra/);
  assert.equal(skill.hits,1);
  assert.equal(classifySkillMotionStyle(hero.id,3,'snakeman','O_ult',undefined,skill,form.id),'corkscrew_rifle');
  const spec=ultimateSpec(hero.id,3,true);
  assert.equal(spec.channel,undefined);
  assert.equal(spec.range,skill.range);
  assert.equal(ultimateSpec(hero.id,1).channel?.pulses,9);
  assert.equal(ultimateSpec(hero.id,3,false).shape,'circle');
  const {sim,a,b,d,ally,ticks}=encounter(hero.id);
  Object.assign(a,{formIndex:3,subMode:'snakeman',level:16});
  d.z=12;
  if(spec.requiredPassiveStacks) Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
  assert.ok(sim.castUltimate('a',4,0,start));
  ticks(Math.ceil(spec.windup*20)-1);
  assert.equal(b.hp,4000);
  ticks(1);
  const hp=b.hp;
  assert.ok(hp<4000);
  d.z=0;
  ticks(30);
  assert.equal(b.hp,hp);
  assert.equal(d.hp,4000);
  assert.equal(ally.hp,4000);
});

test('Awakened Lucci R rises untargetable from where he stands and hits all around him',()=>{
  const form=2;
    const {sim,a,b,c,ticks}=encounter('lucci_cp0');
    const spec=ultimateSpec('lucci_cp0',form);
    assert.ok(spec.self && spec.motion==='flight',String(form));
    // (0,0) is mid-map scenery: stand on open ground in the lane.
    Object.assign(a,{x:-38,z:0,formIndex:form});
    if(spec.requiredPassiveStacks)Object.assign(a.passive,{stacks:spec.requiredPassiveStacks,expires:start+6000});
    Object.assign(b,{x:-38+spec.radius-1.5,z:0});
    Object.assign(c,{x:-38-(spec.radius-1.5),z:0.5});
    const hpB=b.hp,hpC=c.hp;
    // the requested point is ignored: the cast stays centred on Lucci
    assert.ok(sim.castUltimate('a',30,30,start),String(form));
    assert.deepEqual(a.ultimate!.cast.target,{x:-38,z:0});
    // airborne and untargetable during the rise
    ticks(3);
    assert.ok(a.y>1);
    const hp=a.hp;
    sim.handleAttackEntity('b','hero','a',400,'attack',start+150,'basic');
    assert.equal(a.hp,hp,'cannot be hit while rising');
    ticks(60);
    assert.ok(b.hp<hpB && c.hp<hpC,'enemies on both sides are hit');
    assert.equal(a.x,-38);
});

test('the light R really flies in a match: up, across, hanging over the target, down with the last ray',()=>{
  for(const form of [0,1]){
    const {a,b,c,d,sim,ticks}=encounter('kizaru_light');
    Object.assign(a,{x:-34,z:6,level:form?15:6,formIndex:form,rage:999});
    for(const enemy of [b,c,d])Object.assign(enemy,{x:4,z:6,hp:4000});
    const spec=ultimateSpec('kizaru_light',form);
    assert.equal(spec.motion,'flight');
    assert.ok(sim.castUltimate('a',2,6,start));
    let top=0,held=0,hits=0,life=b.hp;
    for(let i=0;i<120 && a.ultimate;i++){
      ticks(1);
      top=Math.max(top,a.y);
      if(b.hp<life){hits++;if(a.y>5)held++;}
      life=b.hp;
    }
    assert.ok(top>8,`form ${form} rises to ${top}`);
    assert.ok(hits>=5 && held>=hits-2,`form ${form}: ${held} of ${hits} rays fall while he is in the air`);
    assert.ok(Math.hypot(a.x-2,a.z-6)<2.5,`form ${form} arrives at ${a.x},${a.z}`);
    ticks(2);
    assert.equal(a.y,0,'back on the ground');
  }
});

test('a flight passes over a tower, a jump of any height sent by a player does not',()=>{
  const tower:MobaSolidObstacle[]=[{kind:'circle',id:'t',x:0,z:0,radius:3}];
  const walk=(y:number)=>{let x=-8,z=0;for(let i=0;i<40;i++){const p=moveWithMobaCollision(x,z,x+.4,z,y,1,tower,120);x=p.x;z=p.z;}return x>5 && Math.abs(z)<.01;};
  assert.ok(walk(MOBA_FLY_OVER_Y),'over the top');
  assert.ok(!walk(MOBA_FLY_OVER_Y-.1),'blocked just below');
  const {a,sim,ticks}=encounter('kizaru_light');
  const wall=sim.towers.find(t=>t.team===2 && t.alive)!;
  Object.assign(a,{x:wall.x-9,z:wall.z});
  for(let i=1,x=a.x;i<=30;i++){
    ticks(1);
    x+=.6;
    sim.validateHeroMove('a',x,28,wall.z,0,'jump',0,start+i*50);
  }
  assert.ok(Math.hypot(a.x-wall.x,a.z-wall.z)>1.5,'the server keeps a high jump out of the tower');
});
