import assert from 'node:assert/strict';
import test from 'node:test';
import { REACTIVE_BUSH_CONFIGS, isPointInsideReactiveBush } from '../../shared/bushConfig.ts';
import { MOBA_MAP_CONFIG, MOBA_TOWER_SPECS } from '../../shared/combatConstants.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const START = 100_000;
function match() {
  const row = (uid: string, slot: 1 | 4, team: 1 | 2, fighterId: FighterId) => ({ uid, slot, team, username: uid, fighterId, skinId: 'skin_default' as const, maxHp: 4000 });
  const sim = new MobaMatchSimulation('BUSH', [row('blue', 1, 1, 'luffy'), row('red', 4, 2, 'zoro')], START);
  let now = START;
  const run = (sec: number) => { for (let i = 0; i < Math.round(sec / 0.05); i++) sim.tick(0.05, (now += 50)); };
  return { sim, blue: sim.getHero('blue')!, red: sim.getHero('red')!, run, now: () => now, seen: () => sim.isHeroVisibleToTeam('red', 1, now) };
}

test('a tower cannot aim at a hero hidden in a bush, until that hero strikes', () => {
  // a red tower and a place inside a bed that it could reach
  const spots = MOBA_TOWER_SPECS.filter((t) => t.team === 2 && t.tier !== 'nexus').flatMap((t) => REACTIVE_BUSH_CONFIGS.flatMap((b) =>
    (b.anchors ?? []).filter(([x, z]) => Math.hypot(x - t.x, z - t.z) < t.range - 0.5).map(([x, z]) => ({ t, x, z }))));
  assert.ok(spots.length > 0, 'some beds lie within reach of a tower');
  const { t, x, z } = spots[0], m = match();
  const aim = () => m.sim.buildTeamSnapshot(2, true, m.now()).towers.find((o) => o.id === t.id)!.targetId ?? null;
  const stand = (px: number, pz: number, sec: number) => { for (let i = 0; i < sec * 20; i++) { m.blue.x = px; m.blue.z = pz; m.run(0.05); } };
  stand(x, z, 1);
  assert.equal(m.blue.inBush, true);
  assert.equal(aim(), null, 'hidden: no target');
  m.blue.lastAttackedEnemyHeroAtMs = m.now();
  stand(x, z, 0.2);
  assert.equal(aim(), 'blue', 'whoever strikes a hero is shot at, bush or not');

  // the same distance on open ground
  const open = match(), d = Math.hypot(x - t.x, z - t.z);
  for (let k = 0; k < 16; k++) {
    const px = t.x + Math.cos(k * 0.4) * d, pz = t.z + Math.sin(k * 0.4) * d;
    if (REACTIVE_BUSH_CONFIGS.some((b) => isPointInsideReactiveBush(px, 0, pz, b))) continue;
    for (let i = 0; i < 6; i++) { open.blue.x = px; open.blue.z = pz; open.run(0.05); }
    break;
  }
  assert.equal(open.sim.buildTeamSnapshot(2, true, open.now()).towers.find((o) => o.id === t.id)!.targetId, 'blue');
});

test('whoever waits in a bush for a moment sees farther than somebody who walks by', () => {
  const { hero, lurk } = MOBA_MAP_CONFIG.visionRadii, far = (hero + lurk) / 2;
  assert.ok(lurk > hero && lurk <= 24);
  // an islet watches the river: the red hero stands in the open upstream
  const bed = REACTIVE_BUSH_CONFIGS.find((b) => b.id === 'bush_islet_a')!, m = match();
  const hold = (sec: number, at: readonly [number, number]) => { for (let i = 0; i < sec * 20; i++) { m.blue.x = at[0]; m.blue.z = at[1]; m.red.x = at[0] + far * Math.SQRT1_2; m.red.z = at[1] + far * Math.SQRT1_2; m.run(0.05); } };
  hold(0.5, [bed.x, bed.z]);
  assert.equal(m.blue.inBush, true);
  assert.equal(m.red.inBush, false);
  assert.equal(m.seen(), false, 'not yet');
  hold(1.4, [bed.x, bed.z]);
  assert.equal(m.seen(), true, 'after a second and a half');
  assert.equal(m.sim.isHeroVisibleToTeam('blue', 2, m.now()), false, 'and is still hidden');
  // out of the bush the wide view is gone at once
  hold(0.3, [bed.x - 12, bed.z + 12]);
  assert.equal(m.blue.inBush, false);
  assert.equal(m.seen(), false);
});
