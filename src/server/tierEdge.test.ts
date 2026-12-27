import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTER_CATALOG, type ExcitementTier } from '../../shared/economyCatalog.ts';
import { createTrait } from '../../shared/heroKits.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 1_000_000;
const TOOL = 'moba_jungle_hunter_cleaver';
const FULL = [TOOL, 'moba_boots_soru', 'moba_enma_katana', 'moba_sabos_claw', 'moba_yoru_blackblade', 'moba_death_sickle'];

/** The same hero with the same hands, only the rank differs. */
function as<T>(tier: ExcitementTier, run: () => T): T {
  const own = FIGHTER_CATALOG.zoro.tier, random = Math.random;
  FIGHTER_CATALOG.zoro.tier = tier;
  Math.random = () => 0.99;
  try {
    return run();
  } finally {
    FIGHTER_CATALOG.zoro.tier = own;
    Math.random = random;
  }
}
function start(items: string[], level = 1) {
  const sim = new MobaMatchSimulation('RANK', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'zoro', skinId: 'default', maxHp: 4000 },
    { uid: 'b', slot: 6, team: 2, username: 'B', fighterId: 'nami_storm', skinId: 'default', maxHp: 4000 },
  ], NOW);
  const a = sim.getHero('a')!, b = sim.getHero('b')!;
  a.items = [...items] as typeof a.items;
  a.level = level;
  return { sim, a, b };
}
const camp = (sim: MobaMatchSimulation, id = 'camp_blue_redbuff') => {
  const mon = sim.monsters.find((m) => m.id === id)!;
  mon.alive = true;
  mon.hp = mon.maxHp = 1e6;
  return mon;
};
function onCamp(tier: ExcitementTier, items: string[], slot?: string, id?: string): number {
  return as(tier, () => {
    const { sim, a } = start(items), mon = camp(sim, id);
    a.trait = createTrait();
    Object.assign(a, { x: mon.x + 2, z: mon.z });
    // Q brings a rank part of its own (`skillDamage`); late in the match it is taken out again.
    const raw = 200 * (slot ? 1 + ({ SS: 38, 'SSS+': 104 } as Record<string, number>)[tier] / 1200 || 1 : 1);
    sim.handleAttackEntity('a', 'monster', mon.id, raw, slot ? 'Strike' : 'attack', NOW + 1000, slot);
    return mon.maxHp - mon.hp;
  });
}

test('a high rank clears camps much faster early and only a little faster with a full build', () => {
  for (const slot of [undefined, 'U_neutral']) {
    const [low, mid, high] = (['A', 'SS', 'SSS+'] as const).map((t) => onCamp(t, [TOOL], slot));
    assert.ok(high > mid && mid > low, `${slot ?? 'basic'}: ${low} ${mid} ${high}`);
    const late = (['A', 'SS', 'SSS+'] as const).map((t) => onCamp(t, FULL, slot));
    assert.ok(late[2] > late[1] && late[1] > late[0] && late[2] < late[0] * 1.13, `${slot ?? 'basic'} late: ${late}`);
  }
  assert.ok(onCamp('SSS+', [TOOL], 'U_neutral') / onCamp('A', [TOOL], 'U_neutral') > 1.4);
});

test('the jungle part belongs to junglers and stops at the sea bosses', () => {
  assert.equal(onCamp('SSS+', []), onCamp('A', []), 'no tool, no Smite: a basic attack is a basic attack');
  assert.equal(onCamp('SSS+', [TOOL], undefined, 'camp_river_kraken'), onCamp('A', [TOOL], undefined, 'camp_river_kraken'));
});

test('a high rank levels faster in the jungle and runs on to the next camp', () => {
  const fell = (tier: ExcitementTier, items: string[], level = 1) => as(tier, () => {
    const { sim, a } = start(items, level), mon = camp(sim);
    mon.hp = 1;
    Object.assign(a, { x: mon.x + 2, z: mon.z });
    sim.handleAttackEntity('a', 'monster', mon.id, 100, 'attack', NOW + 1000);
    assert.equal(mon.alive, false);
    return { xp: a.xp, run: a.healSpeedBuffSec };
  });
  const low = fell('A', [TOOL]), high = fell('SSS+', [TOOL]);
  assert.ok(high.xp >= low.xp * 1.25 && high.run >= 3 && low.run === 0, `${low.xp} ${high.xp} ${high.run}`);
  assert.deepEqual(fell('SSS+', []), fell('A', []), 'a laner who takes a camp gets the usual share');
  const late = [fell('A', FULL, 8), fell('SSS+', FULL, 8)];
  assert.ok(late[1].xp > late[0].xp && late[1].xp < late[0].xp * 1.09 && late[1].run <= 1, 'only a little is left with a full build');
});

test('the strikes that follow Q and E carry the rank as well, basic attacks on heroes never do', () => {
  const strike = (tier: ExcitementTier, slot?: string, items: string[] = []) => as(tier, () => {
    const { sim, a, b } = start(items);
    Object.assign(a, { x: -38, z: 0 });
    Object.assign(b, { x: -36, z: 0 });
    a.trait = createTrait();
    let at = NOW + 1000;
    if (slot?.startsWith('follow')) {
      sim.validateHeroMove('a', a.x, 0, a.z, 0, 'skill_U_neutral', 0, at);
      at += 700;
    }
    b.hp = b.maxHp;
    b.shieldHp = 0;
    sim.handleAttackEntity('a', 'hero', 'b', 100, 'attack', at + 120, slot);
    return b.maxHp - b.hp;
  });
  assert.equal(strike('SSS+'), strike('A'));
  assert.ok(strike('SSS+', 'follow_Q') > strike('A', 'follow_Q') * 1.35);
  const late = strike('SSS+', 'follow_Q', FULL) / strike('A', 'follow_Q', FULL);
  assert.ok(late > 1 && late < 1.1, `late ${late}`);
});

test('kills and farm decide fights between heroes, never the damage to camps', () => {
  const FED = { kills: 8, deaths: 0, farmGold: 9000 };
  const blow = (mine: object, theirs: object, target: 'hero' | 'camp' = 'hero') => as('A', () => {
    const { sim, a, b } = start([]);
    a.trait = createTrait();
    Object.assign(a, mine);
    Object.assign(b, theirs);
    if (target === 'camp') {
      const mon = camp(sim);
      Object.assign(a, { x: mon.x + 2, z: mon.z });
      sim.handleAttackEntity('a', 'monster', mon.id, 300, 'attack', NOW + 1000);
      return mon.maxHp - mon.hp;
    }
    Object.assign(a, { x: -38, z: 0 });
    Object.assign(b, { x: -36, z: 0, shieldHp: 0 });
    b.hp = b.maxHp;
    sim.handleAttackEntity('a', 'hero', 'b', 300, 'attack', NOW + 1000);
    return b.maxHp - b.hp;
  });
  const even = blow({}, {});
  assert.ok(Math.abs(blow(FED, {}) / even - 1.25) < 0.02, 'the fed hero hits harder');
  assert.ok(Math.abs(blow({}, FED) / even - 1 / 1.25) < 0.02, 'and is harder to bring down');
  assert.ok(Math.abs(blow(FED, FED) - even) <= 1, 'two fed heroes are even');
  assert.equal(blow(FED, {}, 'camp'), blow({}, {}, 'camp'));
});
