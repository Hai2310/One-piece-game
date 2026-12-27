import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FIGHTER_IDS, FIGHTER_CATALOG } from './economyCatalog.ts';
import {
  MOBA_RENOWN, MOBA_TIER_EVEN_ITEMS, MOBA_TIER_KEEP, MOBA_TIER_POWER,
  heroPower, renownEdge, renownOf, tierEdge, tierPowerLeft, tierPowerWeight,
} from './mobaRules.ts';
import { fadeRank } from './skillDamage.ts';

const RANKS = ['C', 'B', 'A', 'S', 'SS', 'SSS', 'SSS+'];

test('the higher the rank, the stronger the start: skills, R, jungle and experience', () => {
  for (let i = 1; i < RANKS.length; i++) {
    const low = tierEdge(RANKS[i - 1]), high = tierEdge(RANKS[i]);
    assert.ok(high.skill > low.skill && high.ult > low.ult, RANKS[i]);
    assert.ok(high.farm >= low.farm && high.xp >= low.xp && high.run >= low.run, RANKS[i]);
    if (i > 2) assert.ok(high.farm > low.farm && high.xp > low.xp && high.run > low.run, RANKS[i] + ' jungle');
  }
  const even = { skill: 1, ult: 1, farm: 1, xp: 1, run: 0 };
  assert.deepEqual(tierEdge('A'), even);
  assert.deepEqual(tierEdge(undefined), even);
  assert.ok(MOBA_TIER_POWER['SSS+'].ult > MOBA_TIER_POWER['SSS+'].skill);
});

test('the edge fades with levels and items to a small rest that stays', () => {
  assert.equal(tierPowerWeight(1, 0), 1);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  near(tierPowerWeight(16, 0), MOBA_TIER_KEEP);
  near(tierPowerWeight(1, MOBA_TIER_EVEN_ITEMS), MOBA_TIER_KEEP);
  near(tierPowerWeight(16, 6), MOBA_TIER_KEEP);
  const late = RANKS.slice(2).map((rank) => tierEdge(rank, MOBA_TIER_KEEP));
  for (let i = 1; i < late.length; i++) assert.ok(late[i].skill > late[i - 1].skill && late[i].ult > late[i - 1].ult, 'a higher rank stays a little ahead');
  assert.ok(late.at(-1)!.skill < 1.12 && late.at(-1)!.ult < 1.16, 'but only a little');
  assert.equal(tierPowerLeft(1, ['moba_jungle_hunter_cleaver', 'part_blade']), 1, 'the jungle tool and parts do not count');
  assert.equal(tierPowerLeft(1, ['moba_boots_soru', 'moba_enma_katana']), tierPowerWeight(1, 2));
  const mid = tierPowerWeight(8, 2);
  assert.ok(mid > MOBA_TIER_KEEP + 0.1 && mid < 0.9);
  for (const rank of RANKS) assert.deepEqual(tierEdge(rank, 0), { skill: 1, ult: 1, farm: 1, xp: 1, run: 0 }, rank);
  assert.ok(tierEdge('SSS+', 1).ult > tierEdge('SSS+', 0.5).ult && tierEdge('SSS+', 0.5).ult > 1);
});

test('the rank inside a move fades too: nothing changes early, at 0 every rank is even', () => {
  const rankOf = (id: (typeof ALL_FIGHTER_IDS)[number]) => FIGHTER_CATALOG[id].tier ?? 'A';
  for (const id of ALL_FIGHTER_IDS) {
    assert.ok(Math.abs(fadeRank(id, 'skill', 240, 1) - 240) < 1e-9 && fadeRank(id, 'ult', 520, 1) === 520, id);
    const late = { skill: fadeRank(id, 'skill', 240, 0), ult: fadeRank(id, 'ult', 520, 0) };
    if (rankOf(id) === 'A') assert.deepEqual(late, { skill: 240, ult: 520 }, id);
    else if (rankOf(id) === 'B') assert.ok(late.skill > 240 && late.ult > 520, id);
    else assert.ok(late.skill < 240 && late.ult < 520 && late.skill > 215 && late.ult >= 400, id);
  }
});

test('renown: kills, assists and gold raise it, deaths take some back, and it has a ceiling', () => {
  const none = renownOf({});
  assert.deepEqual(none, { fight: 0, farm: 0, total: 0 });
  assert.equal(renownOf({ deaths: 9 }).total, 0, 'a hero who only dies is not made weaker than at the start');
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  near(renownOf({ kills: 4, assists: 3, deaths: 2 }).fight, 0.09);
  near(renownOf({ farmGold: 5000 }).farm, 0.05);
  const top = renownOf({ kills: 40, farmGold: 60_000 });
  near(top.total, MOBA_RENOWN.fightMax + MOBA_RENOWN.farmMax);
  assert.ok(renownOf({ kills: 3, assists: 6 }).fight >= renownOf({ kills: 6 }).fight, 'a helper earns it too');
});

test('renown decides between two heroes, and equal renown cancels out', () => {
  const fed = { kills: 9, deaths: 1, assists: 2, farmGold: 9000 }, poor = { kills: 1, deaths: 6, assists: 2, farmGold: 3000 };
  assert.ok(Math.abs(renownEdge(fed, fed) - 1) < 1e-9);
  assert.ok(renownEdge(fed, poor) > 1.15 && renownEdge(poor, fed) < 0.87);
  assert.ok(Math.abs(renownEdge(fed, poor) * renownEdge(poor, fed) - 1) < 1e-9);
  // Late, a fed A hero beats a high rank that did nothing: its lead is larger than the rest of the rank edge.
  assert.ok(renownEdge(fed, poor) > tierEdge('SSS+', MOBA_TIER_KEEP).skill);
});

test('strength on the score board adds every factor', () => {
  const start = heroPower({ tier: 'A', level: 1, items: [] });
  assert.deepEqual(start, { rank: 0, level: 0, items: 0, fight: 0, farm: 0, total: 100 });
  const high = heroPower({ tier: 'SSS+', level: 1, items: [] });
  assert.ok(high.rank > 50 && high.total === 100 + high.rank);
  const full = ['moba_boots_soru', 'moba_enma_katana', 'moba_sabos_claw', 'moba_yoru_blackblade'];
  const fed = heroPower({ tier: 'A', level: 13, items: full, kills: 9, deaths: 1, farmGold: 9000 });
  const idle = heroPower({ tier: 'SSS+', level: 9, items: full.slice(0, 2), kills: 1, deaths: 6, farmGold: 3000 });
  assert.ok(fed.total > idle.total, `${fed.total} ${idle.total}`);
  for (const key of ['level', 'items', 'fight', 'farm'] as const) assert.ok(fed[key] > idle[key], key);
  const even = { level: 13, items: full, kills: 5, deaths: 5, assists: 5, farmGold: 7000 };
  assert.ok(heroPower({ ...even, tier: 'SSS+' }).total > heroPower({ ...even, tier: 'A' }).total, 'same match, higher rank: a little ahead');
});
