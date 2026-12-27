import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTER_CATALOG } from './economyCatalog';
import {
  GEM_WHEEL_MIN, LUCK, SPIN_RANKS, SPIN_SCALE, SPIN_WHEELS, WHEEL_IDS, chanceText, fullGoldOf, luckChance, luckWithin,
  sliceAt, spinHeroes, spinPrice, wheelHeroes, wheelSlices,
} from './heroSpin';

const WEEK = 7 * 86_400_000;
const all = Object.keys(FIGHTER_CATALOG);

test('every wheel has twelve slices, a hero and a prize in turn, and its chances make exactly 100%', () => {
  for (const id of WHEEL_IDS) {
    for (const owned of [[], ['luffy', 'zoro', 'ace_flame'], all]) {
      for (const misses of [0, 24, 40, 58, 59, 80]) {
        const slices = wheelSlices(SPIN_WHEELS[id], owned, misses);
        assert.equal(slices.length, 12, id);
        assert.equal(slices.reduce((n, s) => n + s.chance, 0), SPIN_SCALE, `${id} ${misses}`);
        slices.forEach((s, i) => assert.equal(Boolean(s.tier), i % 2 === 0, `${id} ${i}`));
        assert.ok(slices.every((s) => s.chance >= 0 && (s.heroId || s.gold || s.diamonds || s.shells || s.passXp)), id);
      }
    }
  }
});

test('every roll stops on the slice its chance pays for', () => {
  for (const id of WHEEL_IDS) {
    const slices = wheelSlices(SPIN_WHEELS[id], [], 30);
    const seen = slices.map(() => 0);
    for (let roll = 0; roll < SPIN_SCALE; roll++) seen[sliceAt(slices, roll)]++;
    assert.deepEqual(seen, slices.map((s) => s.chance), id);
  }
});

test('the diamond wheel only shows heroes of rank S and SS that are worth their spins', () => {
  for (let week = 0; week < 12; week++) {
    const heroes = wheelSlices(SPIN_WHEELS.KC, ['luffy'], 0, Date.now() + week * WEEK).flatMap((s) => s.heroId ?? []);
    assert.equal(new Set(heroes).size, 6, 'six different heroes');
    for (const id of heroes) {
      assert.ok(['S', 'SS'].includes(FIGHTER_CATALOG[id].tier), id);
      assert.ok(FIGHTER_CATALOG[id].diamondPrice >= GEM_WHEEL_MIN, id);
    }
  }
});

test('the diamond wheel asks for many spins before a hero is likely, and the last one is an SS hero for sure', () => {
  const within = (spins: number) => luckWithin(0, spins);
  assert.ok(within(10) < 0.09, `ten spins: ${within(10)}`);
  assert.ok(within(30) > 0.2 && within(30) < 0.35, `thirty spins: ${within(30)}`);
  assert.ok(within(40) > 0.5, `forty spins: ${within(40)}`);
  assert.equal(within(LUCK.sure), 1);
  for (let n = 2; n <= LUCK.sure; n++) assert.ok(luckChance(n) >= luckChance(n - 1), String(n));
  const last = wheelSlices(SPIN_WHEELS.KC, [], LUCK.sure - 1);
  assert.equal(last.filter((s) => s.tier === 'SS').reduce((n, s) => n + s.chance, 0), SPIN_SCALE);
  assert.equal(SPIN_WHEELS.KC.points, LUCK.sure, 'the count on the page is the count of the rule');
});

test('a sure hero never costs more than the dearest hero of the wheel in the shop', () => {
  for (const rank of SPIN_RANKS) {
    const w = SPIN_WHEELS[rank];
    const dearest = Math.max(...spinHeroes(rank).map((id) => FIGHTER_CATALOG[id].goldPrice));
    assert.ok((w.points / 10) * spinPrice(w, 10) <= dearest, `${rank}: ${(w.points / 10) * spinPrice(w, 10)} against ${dearest}`);
  }
  const kc = SPIN_WHEELS.KC;
  const dearest = Math.max(...wheelHeroes(kc, 'SS').map((id) => FIGHTER_CATALOG[id].diamondPrice));
  assert.ok((LUCK.sure / 10) * spinPrice(kc, 10) <= dearest, `${(LUCK.sure / 10) * spinPrice(kc, 10)} against ${dearest}`);
});

test('a spin gives back less than it costs', () => {
  for (const id of WHEEL_IDS) {
    const w = SPIN_WHEELS[id];
    const slices = wheelSlices(w, []);
    const mean = (key: 'gold' | 'diamonds') => slices.reduce((n, s) => n + (s.tier ? 0 : s[key] ?? 0) * s.chance, 0) / SPIN_SCALE;
    if (w.pays === 'gold') {
      assert.ok(mean('gold') < w.price * 0.4, `${id} gives back ${mean('gold')} of ${w.price}`);
      assert.ok(mean('diamonds') * 1000 < w.price, `${id} gives ${mean('diamonds')} gems a spin`);
    } else {
      assert.ok(mean('diamonds') < w.price * 0.05, `${id} gives back ${mean('diamonds')} of ${w.price}`);
      // Shop heroes trade about 25 gold for a gem.
      assert.ok(mean('gold') < w.price * 25 * 0.5, `${id} gives ${mean('gold')} gold a spin`);
    }
  }
});

test('an owned hero is never on the wheel; the last one fills its slices; a complete tier pays gold', () => {
  const heroes = spinHeroes('S');
  assert.ok(!heroes.includes('luffy'), 'the starter is not a prize');
  const shown = (owned: readonly string[]) => wheelSlices(SPIN_WHEELS.S, owned).filter((s) => s.tier === 'S');
  assert.equal(new Set(shown([]).map((s) => s.heroId)).size, 3);
  assert.deepEqual(new Set(shown(heroes.slice(1)).map((s) => s.heroId)), new Set([heroes[0]]));
  for (const s of shown(heroes)) assert.equal(s.gold, fullGoldOf('S'));
  for (const rank of ['A', ...SPIN_RANKS]) assert.ok(fullGoldOf(rank) > 0, rank);
  // With every S hero of the diamond wheel taken, SS heroes stand in, and the other way round.
  const kc = wheelSlices(SPIN_WHEELS.KC, heroes);
  assert.ok(kc.filter((s) => s.tier).every((s) => s.heroId && FIGHTER_CATALOG[s.heroId].tier === 'SS'));
});

test('every hero of a rank has its week on the wheel', () => {
  for (const id of WHEEL_IDS) {
    const w = SPIN_WHEELS[id];
    const seen = new Set(Array.from({ length: 12 }, (_, i) => wheelSlices(w, [], 0, Date.now() + i * WEEK)).flat().map((s) => s.heroId));
    for (const tier of id === 'KC' ? ['S', 'SS'] : [id]) for (const hero of wheelHeroes(w, tier)) assert.ok(seen.has(hero), `${id} ${hero}`);
  }
});

test('chances are written the way people read them', () => {
  assert.deepEqual([2_000, 300, 667, 41_664].map(chanceText), ['2%', '0.3%', '0.67%', '41.66%']);
});
