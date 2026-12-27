import assert from 'node:assert/strict';
import test from 'node:test';
import { breathHits, breathShape } from '../../shared/dragonBreath';
import { SKY_RAIN, skyRainRadius } from '../../shared/skyRain';
import { MobaMatchSimulation } from './mobaSimulation';

const now = 50_000;
function arena(id: 'loki_elbaf' | 'luffy_post_ts') {
  const sim = new MobaMatchSimulation('AREA', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: id, skinId: 'default', maxHp: 9000 },
    { uid: 'b', slot: 6, team: 2, username: 'B', fighterId: 'nami_storm', skinId: 'default', maxHp: 9000 },
    { uid: 'c', slot: 7, team: 2, username: 'C', fighterId: 'nami_storm', skinId: 'default', maxHp: 9000 },
  ], now);
  const a = sim.getHero('a')!, b = sim.getHero('b')!, c = sim.getHero('c')!;
  Object.assign(a, { x: 0, z: 0, level: 16, formIndex: 3 });
  Object.assign(b, { x: 24, z: 4 });
  Object.assign(c, { x: 24, z: -10 });
  return { sim, a, b, c };
}

test('dragon breath uses the visible tapered footprint in either direction, with and without MOBA padding', () => {
  for (const slot of ['U_neutral', 'I_neutral'] as const) for (const moba of [false, true]) {
    const s = breathShape(slot, moba);
    for (const yaw of [0, .65, Math.PI / 2, -Math.PI]) {
      const hit = (d: number, w: number) => breathHits(s, yaw, d * Math.sin(yaw) + w * Math.cos(yaw), d * Math.cos(yaw) - w * Math.sin(yaw));
      assert.ok(hit(s.length, s.endWidth));
      assert.ok(hit(s.length / 2, (s.endWidth + s.baseWidth) * .5));
      assert.ok(!hit(.1, s.endWidth) && !hit(-1, 0) && !hit(s.length + .01, 0));
    }
  }
});

test('E reaches beyond normal vision, hits a late entrant once and rejects recasts', () => {
  const { sim, a, b, c } = arena('loki_elbaf');
  assert.equal(sim.castBreath('a', 'I_neutral', NaN, now), false);
  assert.equal(sim.castBreath('a', 'I_neutral', Math.PI / 2, now), true);
  const hp = b.hp;
  assert.ok(hp < 9000 && c.hp === 9000);
  c.z = -2;
  sim.tick(.035, now + 35);
  assert.ok(c.hp < 9000);
  assert.equal(b.hp, hp);
  for (let i = 2; i <= 30; i++) sim.tick(.035, now + i * 35);
  assert.equal(a.areaCast, undefined);
  assert.equal(sim.castBreath('a', 'I_neutral', Math.PI / 2, now + 1060), false);
});

test('Q repeatedly strikes inside the cone, stops on interruption, and never hits behind', () => {
  const { sim, a, b, c } = arena('loki_elbaf');
  Object.assign(b, { x: 18, z: 1 });
  Object.assign(c, { x: -4, z: 0 });
  assert.equal(sim.castBreath('a', 'U_neutral', Math.PI / 2, now), true);
  const hp = b.hp;
  assert.ok(hp < 9000);
  for (let i = 1; i <= 4; i++) sim.tick(.035, now + i * 35);
  assert.ok(b.hp < hp);
  assert.equal(c.hp, 9000);
  a.formIndex = 2;
  sim.tick(.035, now + 175);
  assert.equal(a.areaCast, undefined);
  assert.equal(sim.castBreath('a', 'I_neutral', 0, now + 175), false);
});

test('only Snakeman can lock the rain circle and each wave charges a single hit per victim', () => {
  const { sim, a, b, c } = arena('luffy_post_ts');
  assert.equal(sim.castRain('a', 24, 0, false, now), false);
  sim.setFormStyle('a', 'snakeman');
  assert.equal(sim.castRain('a', 38, 0, false, now), false);
  assert.equal(sim.castRain('a', 24, NaN, false, now), false);
  b.z = skyRainRadius(true) - .2;
  assert.equal(sim.castRain('a', 24, 0, false, now), true);
  const hp = b.hp;
  assert.ok(hp < 9000 && c.hp === 9000);
  assert.equal(a.areaCast?.hits, SKY_RAIN.waves);
  sim.tick(.035, now + 35);
  assert.equal(b.hp, hp);
  for (let i = 2; i <= 5; i++) sim.tick(.035, now + i * 35);
  assert.ok(Math.hypot(b.x - 24, b.z) <= skyRainRadius(true));
  assert.ok(b.hp < hp && c.hp === 9000);
});

test('long-range rain uses the caster’s ground point even without an enemy in vision', () => {
  const { sim, a, b, c } = arena('luffy_post_ts');
  sim.setFormStyle('a', 'snakeman');
  Object.assign(b, { x: 28, z: 2 });
  Object.assign(c, { x: 11, z: 0 });
  assert.ok(sim.castRain('a', 26, 0, true, now));
  assert.ok(b.hp < 9000);
  assert.equal(c.hp, 9000);
  assert.equal(a.areaCast?.hits, SKY_RAIN.waves);
  const snapshot = sim.buildTeamSnapshot(1, true, now);
  assert.deepEqual(snapshot.heroes.find(h => h.uid === 'a')?.areaAim, { x: 26, z: 0 });
});

test('quick casts use the same reach as full breath and do not hit twice', () => {
  for (const slot of ['U_neutral', 'I_neutral'] as const) {
    const { sim, b, c } = arena('loki_elbaf');
    const end = breathShape(slot, true).length;
    Object.assign(b, { x: end, z: 0 });
    Object.assign(c, { x: end + 6, z: 0 });
    assert.ok(sim.castBreath('a', 'link_' + slot, Math.PI / 2, now));
    const hp = b.hp;
    assert.ok(hp < 9000);
    for (let i = 1; i < 9; i++) sim.tick(.035, now + i * 35);
    assert.equal(b.hp, hp);
    assert.equal(c.hp, 9000);
  }
});
