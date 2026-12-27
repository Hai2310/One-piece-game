import test from 'node:test';
import assert from 'node:assert/strict';
import type { MatchSlot } from '../../shared/protocol.ts';
import { MOBA_DRAFT_TURNS, findBalanced10PlayerMatch } from '../../shared/mobaRules.ts';
import { getCharactersData } from '../game/specsLoader.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { mobaCameraMove } from '../game/mobaAim.ts';
import { driveMobaBots, getMobaBotInfo, registerMobaBotTiers } from './mobaBots.ts';
import { MobaMatchSimulation, type MobaSimHeroInit } from './mobaSimulation.ts';

const start = 1_000_000;
function player(fighterId: MobaSimHeroInit['fighterId'], i: number): MobaSimHeroInit {
  return { uid: 'u'+(i+1), slot: (i+1) as MatchSlot, team: i < 5 ? 1 : 2,
    username: 'Test'+i, fighterId, skinId: 'skin_default', maxHp: 4000 };
}

test('Rift picks cover ten slots exactly once and never split a party', () => {
  const picks = MOBA_DRAFT_TURNS.filter(t => t.phase === 'PICK');
  assert.deepEqual(picks.flatMap(t => t.slots).sort((a,b)=>a-b), [1,2,3,4,5,6,7,8,9,10]);
  for (const t of MOBA_DRAFT_TURNS) for (const n of t.slots) assert.equal(t.team,n <= 5 ? 1 : 2);
  for (const sizes of [[5,5],[4,3,2,1],[2,2,2,2,1,1],Array(10).fill(1)]) {
    const parties = sizes.map((length,i)=>({partyId:String(i), queuedAtMs:start,
      members:Array.from({length},(_,j)=>({uid:i+'-'+j,bountyElo:1200}))}));
    assert.equal(findBalanced10PlayerMatch(parties.slice(1),start),null);
    const match = findBalanced10PlayerMatch(parties,start);
    assert.ok(match);
    for (const team of [match.team1Parties,match.team2Parties])
      assert.equal(team.flatMap(p=>p.members).length,5);
    assert.equal(new Set([...match.team1Parties,...match.team2Parties]).size,parties.length);
  }
});

test('server accepts screen-relative WASD for every fighter at four camera angles', t => {
  const heroes = getCharactersData().characters;
  t.diagnostic(heroes.length+' fighters');
  for (const hero of heroes) {
    const sim = new MobaMatchSimulation('MOVE',[player(hero.id,0)],start);
    const h = sim.heroes[0];
    let now=start;
    for (const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
      const camera = new PerspectiveCamera(50, 1.6, .1, 200);
      camera.position.set(20*Math.sin(yaw),25,20*Math.cos(yaw));
      camera.lookAt(0,0,0);
      camera.updateMatrixWorld();
      for (const [x,z] of [[0,-1],[0,1],[-1,0],[1,0]]) {
        const d = mobaCameraMove(x,z,camera.matrixWorld.elements);
        const projected = new Vector3(d.x,0,d.z).project(camera);
        assert.ok(projected.x*x-projected.y*z > 0,hero.id);
        const ox=h.x, oz=h.z;
        sim.validateHeroMove(h.uid,ox+d.x*.15,0,oz+d.z*.15,Math.atan2(d.x,d.z),'run',0,now+=50);
        assert.ok((h.x-ox)*d.x+(h.z-oz)*d.z > .1,hero.id);
      }
    }
  }
});

test('5v5: every role lands a validated hit within 90 seconds, including both junglers', t => {
  const ids: MobaSimHeroInit['fighterId'][] = ['luffy','nami_storm','usopp_snipe','shanks_crimson','roger_king'];
  const sim = new MobaMatchSimulation('TEST9',[...ids,...ids].map(player),start,{fastJungleSpawn:true});
  const uids = sim.heroes.map(h=>h.uid);
  registerMobaBotTiers(sim,uids.map(uid=>({uid,level:9})),9);
  assert.equal(new Set(sim.heroes.map(h=>h.x+','+h.z)).size,10);
  for (const team of [1,2]) {
    const roles=sim.heroes.filter(h=>h.team===team).map(h=>getMobaBotInfo(sim,h.uid)?.role);
    assert.deepEqual(roles.sort(),['bot','jungle','mid','roam','top']);
  }
  const hits=new Set<string>();
  const attack=sim.handleAttackEntity.bind(sim);
  sim.handleAttackEntity=(...args)=>{
    attack(...args);
    if(sim.takeHitAck()) hits.add(args[0]);
  };
  const times:number[]=[];
  for(let i=1;i<=1800;i++){
    const now=start+i*50;
    const before=performance.now();
    sim.tick(.05,now);
    driveMobaBots(sim,uids,.05,now);
    sim.drainEvents();
    times.push(performance.now()-before);
  }
  t.diagnostic('Simulation + AI p95 '+times.sort((a,b)=>a-b)[1710].toFixed(2)+' ms');
  assert.deepEqual([...hits].sort(),uids.sort());
});

test('jitter-bunched walk inputs keep the hero in step; a teleport stays capped', () => {
  const sim = new MobaMatchSimulation('JIT', [player('zoro', 0), player('luffy', 5)], start);
  const h = sim.getHero('u1')!;
  // Open ground on the mid lane, away from the river and structures.
  h.x = -40; h.z = -40; h.lastMoveAtMs = start;
  const speed = sim.buildTeamSnapshot(1, true, start).heroes.find((x) => x.uid === 'u1')!.walkSpeed!;
  let t = start;
  let clientX = h.x;
  let worstLag = 0;
  for (let i = 1; i <= 120; i++) {
    const k = i % 30;
    // Client walks +x at 95% speed, sending every 33 ms; once a second a 180 ms stall delivers 6 at once.
    clientX += speed * 0.95 * 0.033;
    t += k === 0 ? 180 : k <= 5 ? 0.5 : 33;
    sim.validateHeroMove('u1', clientX, 0, h.z, 0, 'run', 0, t);
    if (k === 6) worstLag = Math.max(worstLag, clientX - h.x);
  }
  assert.ok(worstLag < 0.2, `server lag after a burst ${worstLag.toFixed(2)} m`);
  const before = h.x;
  sim.validateHeroMove('u1', before + 30, 0, h.z, 0, 'run', 0, t + 2000);
  // At most 0.4 s of travel at the validator's walking rate (same ceiling as the old per-packet rule).
  assert.ok(h.x - before < 3.2, `teleport capped: moved ${(h.x - before).toFixed(2)} m`);
});
