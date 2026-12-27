import assert from 'node:assert/strict';
import test from 'node:test';
import { applyCrowdControl } from '../../shared/crowdControl.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';
import { channelDuration, ultimateSpec } from '../../shared/ultimateTargeting.ts';
import { ultimatePlan } from '../../shared/ultimateSteps.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const start=100000;
/** `a` casts from (-10,0) at `b` on open ground; `ally`, `c` and `d` stand where a test puts them. */
function duel(id:FighterId,form=0,far=9) {
  const row=(uid:string,slot:1|2|4|5|6,team:1|2,fighterId:FighterId)=>({uid,slot,team,username:uid,fighterId,skinId:'skin_default' as const,maxHp:4000});
  const sim=new MobaMatchSimulation('STEP',[row('a',1,1,id),row('ally',2,1,'luffy'),row('b',4,2,'zoro'),row('c',5,2,'zoro'),row('d',6,2,'zoro')],start);
  const [a,ally,b,c,d]=['a','ally','b','c','d'].map((uid)=>sim.getHero(uid)!);
  Object.assign(a,{x:-10,z:0,rage:300,level:8,formIndex:form});
  Object.assign(b,{x:-10+far,z:0});
  for(const h of [ally,c,d])Object.assign(h,{x:-30,z:40});
  Object.assign(a.passive,{stacks:9,expires:start+60000});
  let now=start;
  const ticks=(n:number)=>{while(n-->0)sim.tick(.05,now+=50)};
  const spec=ultimateSpec(id,form),first=()=>ticks(Math.ceil((spec.windup+channelDuration(spec))/.05)+1);
  const view=(uid='a')=>sim.buildTeamSnapshot(1,true,now).heroes.find((h)=>h.uid===uid)!;
  const press=(x:number,z:number)=>sim.castStep('a',x,z,now);
  const cast=(x=b.x,z=b.z)=>assert.ok(sim.castUltimate('a',x,z,now),id);
  /** Runs until the next press opens. */
  const open=()=>{for(let i=0;i<70 && !(view().step?.s);i++)ticks(1);assert.ok(view().step?.s,id+' opens');};
  return {sim,a,ally,b,c,d,ticks,first,view,press,cast,open,now:()=>now};
}

test('burst: the rest of the volley goes out at once and the volley ends',()=>{
  const k=duel('luffy_post_ts',1);
  assert.equal(ultimatePlan('luffy_post_ts',1).kind,'burst');
  k.cast();k.open();
  const hp=k.b.hp;
  assert.ok(k.a.ultimate!.lastPulse<3);
  assert.ok(k.press(0,0));
  k.ticks(6);
  assert.ok(hp-k.b.hp>150);
  assert.equal(k.a.ultimate,undefined);
  const after=k.b.hp;
  k.ticks(20);
  assert.equal(k.b.hp,after);
});

test('chase: nothing to rush after a miss, and the rush follows a hero that keeps moving',()=>{
  const miss=duel('sanji');
  miss.cast(-10,9);miss.first();miss.ticks(6);
  assert.equal(miss.press(0,0),false);
  assert.equal(miss.a.step,undefined);
  const k=duel('sanji');
  k.cast();k.open();
  k.b.ccState.active.length=0;
  assert.ok(k.press(k.b.x,k.b.z));
  const hp=k.b.hp;
  for(let i=0;i<10;i++){k.b.z+=.35;k.ticks(1);}
  assert.ok(k.b.hp<hp);
  assert.ok(Math.hypot(k.a.x-k.b.x,k.a.z-k.b.z)<3);
});

test('mark: a ripe seal hurts more than an early one, one left alone goes off by itself',()=>{
  const blow=(waitTicks:number)=>{
    const k=duel('luffy_post_ts',0);
    k.cast();k.open();k.ticks(waitTicks);
    const hp=k.b.hp;
    if(waitTicks<50)assert.ok(k.press(0,0));
    k.ticks(8);
    return hp-k.b.hp;
  };
  const [early,ripe,alone]=[blow(0),blow(29),blow(56)];
  assert.ok(early>0 && ripe>early*1.3 && alone>0 && alone<ripe,[early,ripe,alone].join());
});

test('field: the zone slows and burns, stays put, and goes off on demand',()=>{
  const k=duel('akainu_magma');
  k.cast();k.open();
  const {x,z}=k.view().step!;
  assert.ok(x!==undefined && z!==undefined);
  Object.assign(k.b,{x,z});
  k.b.ccState.active.length=0;
  const hp=k.b.hp;
  k.ticks(14);
  assert.ok(k.b.hp<hp,'burns');
  assert.ok(k.b.ccState.active.some((c)=>c.kind==='slow'));
  Object.assign(k.b,{x,z});
  const before=k.b.hp;
  assert.ok(k.press(50,50));
  k.ticks(10);
  assert.ok(before-k.b.hp>90,'goes off '+(before-k.b.hp));
  assert.equal(k.view().step?.x,undefined);
});

test('field: a healing zone mends allies and leaves enemies to the blast',()=>{
  const k=duel('marco_phoenix',2,5);
  k.cast();k.open();
  const {x,z}=k.view().step!;
  Object.assign(k.ally,{x,z,hp:1000});
  k.ticks(24);
  assert.ok(k.ally.hp>=1000+2*Math.round(k.ally.maxHp*.018));
});

test('charge: held it grows, a stun breaks it and gives half the cooldown back',()=>{
  const blow=(holdTicks:number)=>{
    const k=duel('garp_fist',0);
    k.cast();
    k.ticks(holdTicks);
    assert.equal(k.b.hp,4000);
    assert.ok(k.press(k.b.x,0));
    k.ticks(20);
    return 4000-k.b.hp;
  };
  const [tap,full,late]=[blow(2),blow(29),blow(36)];
  assert.ok(full>tap*1.3 && full>late,[tap,full,late].join());
  const k=duel('garp_fist',0);
  k.cast();k.ticks(8);
  const wait=k.a.ultimateReadyAt!-k.now();
  applyCrowdControl(k.a.ccState,{kind:'stun',durationMs:600},{nowMs:k.now()});
  k.ticks(1);
  assert.equal(k.a.ultimate,undefined);
  assert.ok(k.a.ultimateReadyAt!-k.now()<=wait*.51);
  assert.equal(k.b.hp,4000);
});

test('charge: nobody can hold for ever',()=>{
  const k=duel('garp_fist',0);
  k.cast();k.ticks(60);
  assert.ok(k.b.hp<4000);
  assert.equal(k.a.ultimate,undefined);
});

test('swap: Law and his mark trade places, then Gamma Knife; without a mark he steps to free ground',()=>{
  const k=duel('law_surgeon');
  k.cast();k.open();
  const mine={x:k.a.x,z:k.a.z},his={x:k.b.x,z:k.b.z};
  assert.ok(k.press(his.x,his.z));
  assert.ok(Math.hypot(k.a.x-his.x,k.a.z-his.z)<1.2 && Math.hypot(k.b.x-mine.x,k.b.z-mine.z)<1.2);
  k.ticks(3);
  const hp=k.b.hp;
  assert.ok(k.press(k.b.x,k.b.z));
  k.ticks(8);
  assert.ok(k.b.hp<hp);
  assert.equal(k.press(0,0),false);
  const free=duel('law_surgeon');
  free.cast();free.open();
  const at=free.a.step!.at;
  Object.assign(free.b,{x:40,z:40});
  assert.ok(free.press(at.x-4,at.z+3));
  assert.ok(Math.hypot(free.a.x-(at.x-4),free.a.z-(at.z+3))<1);
  assert.deepEqual([free.b.x,free.b.z],[40,40]);
});

test('swap: an ally can be pulled out of a fight the same way, unharmed',()=>{
  const k=duel('law_surgeon');
  k.cast();k.open();
  Object.assign(k.b,{x:40,z:40});
  const at=k.a.step!.at,mine={x:k.a.x,z:k.a.z};
  Object.assign(k.ally,{x:at.x+3,z:at.z,hp:700});
  assert.ok(k.press(k.ally.x,k.ally.z));
  assert.ok(Math.hypot(k.ally.x-mine.x,k.ally.z-mine.z)<1.2);
  assert.equal(k.ally.hp,700);
  assert.ok(!k.ally.ccState.active.some((c)=>c.kind==='stun'));
});

test('throw: the victim flies where the pointer is, and whoever it lands on is hit too',()=>{
  const k=duel('smoker_white');
  k.cast();k.open();
  const from={x:k.b.x,z:k.b.z};
  Object.assign(k.c,{x:from.x,z:from.z+9});
  const hp=k.b.hp;
  assert.ok(k.press(from.x,from.z+30));
  k.ticks(12);
  assert.ok(k.b.z-from.z>6,'flew '+(k.b.z-from.z));
  assert.ok(k.b.hp<hp && k.c.hp<4000);
});

test('throw: a stun on the thrower drops the victim',()=>{
  const k=duel('smoker_white');
  k.cast();k.open();
  applyCrowdControl(k.a.ccState,{kind:'stun',durationMs:700},{nowMs:k.now()});
  k.ticks(1);
  assert.equal(k.a.step,undefined);
});

test('chain: every strike is aimed anew and a takedown grants one more',()=>{
  const k=duel('enel_god');
  k.cast();k.open();
  assert.equal(k.view().step!.n,3);
  Object.assign(k.c,{x:k.a.x+8,z:-12,hp:20});
  assert.ok(k.press(k.c.x,k.c.z));
  k.ticks(9);
  assert.ok(!k.c.alive);
  assert.equal(k.a.step!.left,3);
  for(let i=0;i<3;i++){k.open();assert.ok(k.press(k.b.x,k.b.z),'strike '+i);k.ticks(9);}
  assert.equal(k.press(k.b.x,k.b.z),false);
});

test('guard: the next blow does nothing and is paid back, the one after it counts',()=>{
  const k=duel('sengoku_buddha',0,6);
  k.cast();k.open();
  k.a.passive.until=0;
  const mine=k.a.hp,his=k.b.hp;
  assert.ok(k.press(k.b.x,k.b.z));
  assert.equal(k.view().step!.g,true);
  Object.assign(k.b,{x:k.a.x+5,z:k.a.z});
  k.b.ccState.active.length=0;
  k.sim.handleAttackEntity('b','hero','a',220,'Strike',k.now(),'U_neutral');
  assert.equal(k.a.hp,mine);
  k.ticks(9);
  assert.ok(k.b.hp<his,'answered');
  assert.equal(k.a.passive.parryUntil,0);
});

test('guard: nothing comes, nothing goes back',()=>{
  const k=duel('sengoku_buddha',0,6);
  k.cast();k.open();
  const his=k.b.hp;
  assert.ok(k.press(k.b.x,k.b.z));
  k.ticks(20);
  assert.equal(k.b.hp,his);
  assert.equal(k.a.step,undefined);
});

test('recall: the hammer comes home through whoever stands in its way',()=>{
  const k=duel('loki_elbaf',0,12);
  k.cast();k.open();
  const at=k.a.step!.at;
  Object.assign(k.b,{x:40,z:40});
  Object.assign(k.c,{x:(at.x+k.a.x)/2,z:(at.z+k.a.z)/2});
  assert.ok(k.press(40,40));
  k.ticks(12);
  assert.ok(k.c.hp<4000);
  assert.equal(k.a.x,-10);
});

test('bend: the Python turns at the end of the first fist',()=>{
  const k=duel('luffy_post_ts',3);
  k.a.subMode='snakeman';
  k.cast(6,0);k.open();
  const {x,z}=k.view().step!;
  Object.assign(k.c,{x:x!,z:z!+9});
  assert.ok(k.press(x!,z!+20));
  k.ticks(9);
  assert.ok(k.c.hp<4000);
});

test('decoy: the hero slips away unseen, the double goes off where it stood',()=>{
  const k=duel('usopp_sogeking');
  k.cast();k.open();
  const was={x:k.a.x,z:k.a.z};
  Object.assign(k.b,{x:was.x+2,z:was.z});
  const hp=k.b.hp;
  assert.ok(k.press(was.x-30,was.z));
  assert.ok(k.a.x<was.x-5);
  assert.equal(k.view().passive?.phased,true);
  k.ticks(14);
  assert.ok(k.b.hp<hp);
});

test('silence blocks the second press, a root blocks the ones that travel',()=>{
  const k=duel('sanji');
  k.cast();k.open();
  applyCrowdControl(k.a.ccState,{kind:'root',durationMs:300},{nowMs:k.now()});
  assert.equal(k.press(k.b.x,k.b.z),false);
  const m=duel('nami_storm');
  m.cast();m.open();
  applyCrowdControl(m.a.ccState,{kind:'root',durationMs:300},{nowMs:m.now()});
  assert.ok(m.press(0,0));
  const s=duel('nami_storm');
  s.cast();s.open();
  applyCrowdControl(s.a.ccState,{kind:'silence',durationMs:300},{nowMs:s.now()});
  assert.equal(s.press(0,0),false);
});

test('a dead caster leaves nothing behind',()=>{
  const k=duel('akainu_magma');
  k.cast();k.open();
  k.a.hp=1;
  k.a.passive.until=0;
  k.b.ccState.active.length=0;
  Object.assign(k.b,{x:k.a.x+3,z:0});
  k.sim.handleAttackEntity('b','hero','a',400,'Strike',k.now()+50,'U_neutral');
  k.ticks(2);
  assert.ok(!k.a.alive);
  assert.equal(k.a.step,undefined);
  assert.equal(k.press(0,0),false);
});
