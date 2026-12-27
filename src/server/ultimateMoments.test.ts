import assert from 'node:assert/strict';
import test from 'node:test';
import type { FighterId } from '../../shared/economyCatalog.ts';
import { getHeroRole } from '../../shared/heroRoles.ts';
import { KILL_RESET, momentGuide, resetsOnKill, slamsIntoWalls, WALL_SLAM } from '../../shared/ultimateMoments.ts';
import { aimUltimate, channelDuration, steerCast, steerRate, ultimateSpec } from '../../shared/ultimateTargeting.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const start = 500_000;
function duel(fighterId: FighterId, level = 6, formIndex = 0) {
  const sim = new MobaMatchSimulation('M', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId, skinId: 'skin_default', maxHp: 4000 },
    { uid: 'b', slot: 6, team: 2, username: 'B', fighterId: 'zoro', skinId: 'skin_default', maxHp: 4000 },
  ], start);
  const a = sim.getHero('a')!, b = sim.getHero('b')!;
  Object.assign(a, { x: -30, z: 0, rage: 999, level, formIndex });
  Object.assign(b, { x: -10, z: 0 });
  const clock = { now: start };
  const ticks = (n: number, each?: () => void) => { while (n-- > 0) { each?.(); sim.tick(0.05, (clock.now += 50)); } };
  return { sim, a, b, ticks, clock };
}

test('only running beams and volleys turn, long ones slower, and the reach never changes', () => {
  const beam = ultimateSpec('franky_cyborg', 1), short = ultimateSpec('luffy', 1), blast = ultimateSpec('usopp_snipe', 0);
  assert.equal(steerRate(blast), 0);
  assert.ok(steerRate(short) > steerRate(beam) && steerRate(beam) >= 0.16 && steerRate(short) <= 0.6);
  const cast = aimUltimate(beam, { x: 0, z: 0 }, { x: 40, z: 0 }, 118, true)!;
  assert.equal(cast.target.x, beam.range, 'it runs its whole range');
  assert.ok(steerCast(cast, { x: 0, z: -50 }, 0.5));
  assert.ok(Math.abs(Math.hypot(cast.target.x, cast.target.z) - beam.range) < 1e-6);
  assert.ok(Math.abs(Math.atan2(cast.target.x, cast.target.z) - Math.PI / 2 - steerRate(beam) * 0.5) < 1e-6);
  assert.ok(!steerCast(cast, { x: NaN, z: 1 }, 0.5) && !steerCast(cast, { x: 0.1, z: 0 }, 0.5));
});

test('a player can sweep the beam onto a hero who stood beside it, only after the wind-up', () => {
  const { sim, a, b, ticks } = duel('franky_cyborg', 12, 1);
  const spec = ultimateSpec('franky_cyborg', 1);
  assert.ok(sim.castUltimate('a', 10, 0, start));
  Object.assign(b, { x: 0, z: 9 });
  const full = b.hp;
  const steer = () => sim.steerUltimate('a', 0, 9);
  ticks(Math.floor(spec.windup / 0.05), steer);
  assert.equal(a.ultimate!.cast.target.z, 0, 'the wind-up is an honest warning');
  assert.equal(b.hp, full);
  ticks(Math.ceil((channelDuration(spec) + 0.2) / 0.05), steer);
  assert.ok(b.hp < full, 'the sweep reached the hero');
  const still = duel('franky_cyborg', 12, 1);
  assert.ok(still.sim.castUltimate('a', 10, 0, start));
  Object.assign(still.b, { x: 0, z: 9 });
  still.ticks(60);
  assert.equal(still.b.hp, still.b.maxHp, 'without turning it misses');
});

test('an R that pushes someone into a tower stuns longer and hurts, once', () => {
  const { sim, a, b, ticks } = duel('luffy_post_ts', 6);
  assert.ok(slamsIntoWalls(ultimateSpec('luffy_post_ts', 0)));
  const wall = sim.towers.find((t) => t.team === 2 && t.alive)!;
  const away = { x: wall.x, z: wall.z };
  Object.assign(a, { x: away.x - 18, z: away.z });
  Object.assign(b, { x: away.x - 5.5, z: away.z, hp: 4000 });
  const events: { detailKey?: string; targetUid?: string }[] = [];
  assert.ok(sim.castUltimate('a', b.x - 1, b.z, start));
  ticks(50, () => events.push(...sim.drainEvents().filter((e) => e.kind === 'r_moment')));
  assert.equal(events.filter((e) => e.detailKey === 'wall' && e.targetUid === 'b').length, 1);
  assert.equal(b.wallRisk, undefined);

  const open = duel('luffy_post_ts', 6);
  const seen: unknown[] = [];
  Object.assign(open.a, { x: -22, z: 22 });
  Object.assign(open.b, { x: -12, z: 12 });
  assert.ok(open.sim.castUltimate('a', open.b.x, open.b.z, start));
  open.ticks(50, () => seen.push(...open.sim.drainEvents().filter((e) => e.kind === 'r_moment')));
  assert.equal(seen.length, 0, 'nothing to hit in the open lane');
  assert.ok(open.b.hp > b.hp, 'the wall added its damage');
});

test('a push that brushes a corner slides on and is no slam', () => {
  const sim = new MobaMatchSimulation('M', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'kaido', skinId: 'skin_default', maxHp: 4000 },
    { uid: 'c', slot: 6, team: 2, username: 'C', fighterId: 'zoro', skinId: 'skin_default', maxHp: 4000 },
  ], start);
  const a = sim.getHero('a')!, c = sim.getHero('c')!;
  Object.assign(a, { x: -10, z: 0, rage: 999, level: 6, formIndex: 2 });
  Object.assign(c, { x: 2, z: 3 });
  assert.ok(sim.castUltimate('a', 2, 0, start));
  const seen: unknown[] = [];
  for (let i = 1; i <= 50; i++) {
    sim.tick(0.05, start + i * 50);
    seen.push(...sim.drainEvents().filter((e) => e.kind === 'r_moment'));
  }
  assert.ok(c.z > 10, `thrown past the corner, stopped at ${c.z}`);
  assert.equal(seen.length, 0);
});

test('an assassin who finishes a hero after the R gets half the cooldown back, once per cast', () => {
  const { sim, a, b, ticks, clock } = duel('zoro_pre_ts', 6);
  assert.ok(resetsOnKill('zoro_pre_ts') && !resetsOnKill('kaido'));
  Object.assign(a, { x: -20, z: 0 });
  Object.assign(b, { x: -8, z: 0 });
  assert.ok(sim.castUltimate('a', -6, 0, start));
  ticks(30);
  assert.equal(b.ultimateHit?.by, 'a');
  const before = a.ultimateReadyAt! - clock.now;
  Object.assign(b, { hp: 1, shieldHp: 0, x: a.x + 1.5, z: a.z });
  sim.handleAttackEntity('a', 'hero', 'b', 90, 'attack', clock.now, 'basic');
  assert.ok(!b.alive);
  const after = a.ultimateReadyAt! - clock.now;
  assert.ok(Math.abs(after - before * (1 - KILL_RESET.refundPct / 100)) < 60, `${before} -> ${after}`);
});

test('every hero has a readable guide in both languages, and roles decide the takedown rule', () => {
  for (const id of ['luffy', 'zoro', 'kizaru_light', 'garp_fist', 'kaido', 'lucci_cp0'] as FighterId[]) {
    for (const en of [false, true]) for (const line of momentGuide(id, ultimateSpec(id, 1), en)) assert.ok(line.startsWith('5v5 · ') && !/undefined|NaN/.test(line));
    if (resetsOnKill(id)) assert.equal(getHeroRole(id), 'ASSASSIN');
  }
  assert.ok(WALL_SLAM.stunMs < 1000 && WALL_SLAM.maxHpPct <= 6, 'a reward, not a second ultimate');
});
