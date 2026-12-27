import assert from 'node:assert/strict';
import test from 'node:test';
import { MOBA_FLASH_RANGE } from '../../shared/combatConstants';
import { spellDirection, spellTarget } from '../game/SpellAim';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 50_000;
function match() {
  const player = (uid: string, slot: 1 | 4 | 5, team: 1 | 2) =>
    ({ uid, slot, team, username: uid, fighterId: 'zoro' as never, skinId: 'default', maxHp: 3000 });
  const sim = new MobaMatchSimulation('AIM', [player('a', 1, 1), player('r', 4, 2), player('s', 5, 2)], NOW);
  const [a, r, s] = ['a', 'r', 's'].map((id) => sim.getHero(id)!);
  a.x = 0; a.z = 0; r.x = 3; r.z = 0; s.x = -6; s.z = 0;
  return { sim, a, r, s };
}

test('Flash goes the way it is pointed, in every direction and always the full distance', () => {
  for (let i = 0; i < 8; i++) {
    const { sim, a } = match();
    const angle = (i / 8) * Math.PI * 2;
    const dir = spellDirection(a, { x: Math.sin(angle) * 4, z: Math.cos(angle) * 4 })!;
    assert.ok(sim.castSummonerSpell('a', dir.x, dir.z, NOW + 10).ok);
    assert.ok(Math.hypot(a.x - dir.x * MOBA_FLASH_RANGE, a.z - dir.z * MOBA_FLASH_RANGE) < 0.05, `direction ${i}`);
  }
  assert.equal(spellDirection({ x: 1, z: 1 }, { x: 1.1, z: 1 }), null, 'no direction while the pointer is on the hero');
});

test('Execute hits the hero that was pointed at, and the weakest one without a pick', () => {
  const picked = match();
  picked.sim.selectSummonerSpell('a', 'execute');
  picked.r.hp = 900;
  assert.ok(picked.sim.castSummonerSpell('a', -1, 0, NOW + 10, { x: -5, z: 1 }).ok);
  assert.ok(picked.s.hp < 3000 && picked.r.hp === 900);

  const quick = match();
  quick.sim.selectSummonerSpell('a', 'execute');
  quick.r.hp = 900;
  assert.ok(quick.sim.castSummonerSpell('a', -1, 0, NOW + 10).ok);
  assert.ok(quick.r.hp < 900 && quick.s.hp === 3000);

  const far = match();
  far.sim.selectSummonerSpell('a', 'execute');
  far.s.x = -30;
  assert.ok(far.sim.castSummonerSpell('a', -1, 0, NOW + 10, { x: -30, z: 0 }).ok);
  assert.equal(far.s.hp, 3000, 'pointing far away does not add reach');
});

test('Smite takes the pick as well, and the mark on the ground shows the same target', () => {
  const { sim, a, r, s } = match();
  sim.selectSummonerSpell('a', 'smite');
  a.level = 4;
  const aim = { x: -5, z: 0.5 };
  const foes = [r, s].map((h) => ({ x: h.x, z: h.z, what: 'hero' as const }));
  assert.equal(spellTarget('smite', 4, a, aim, foes)?.x, -6);
  assert.equal(spellTarget('smite', 3, a, aim, foes), null, 'heroes only from level 4');
  assert.ok(sim.castSummonerSpell('a', -1, 0, NOW + 10, aim).ok);
  assert.ok(s.hp < 3000 && r.hp === 3000);
});
