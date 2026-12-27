import test from 'node:test';
import assert from 'node:assert/strict';
import { MOBA_ITEM_MAP } from '../../../shared/combatConstants.ts';
import { recipe } from '../../../shared/mobaWorkshop.ts';
import { MobaMatchSimulation } from '../../server/mobaSimulation.ts';
import { buyPlan, goldLeft, goldLeftForSet, madeFrom, openGoals } from './buyPlan.ts';
import { DEFAULT_PLANS, EMPTY_SLOT, GEAR, isValidGearSet, placeInSet, slotAfter } from './loadouts.ts';

function match(gold: number, items: string[] = []) {
  const sim = new MobaMatchSimulation('GEAR', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'luffy', skinId: 'default', maxHp: 3200 },
    { uid: 'b', slot: 4, team: 2, username: 'B', fighterId: 'zoro', skinId: 'default', maxHp: 3200 },
  ], 10000);
  const hero = sim.getHero('a')!;
  hero.gold = gold; hero.x = -45; hero.z = 12; hero.items = [...items];
  return { hero, run: (steps: { id: string }[]) => steps.map((s) => sim.handleShopBuy('a', s.id).ok) };
}

test('The server accepts every step of a plan, and the gold comes out exactly as promised', () => {
  for (const goals of DEFAULT_PLANS) {
    for (const gold of [0, 159, 160, 500, 1337, 4200, 9000, 30000]) {
      const plan = buyPlan(goals, [], gold);
      const { hero, run } = match(gold);
      assert.ok(run(plan.steps).every(Boolean), goals.join());
      assert.equal(hero.gold, gold - plan.cost);
      assert.deepEqual(hero.items.filter((id) => goals.includes(id)), plan.forged);
      if (plan.short) assert.ok(hero.gold < plan.short.step.cost);
    }
  }
});

test('With enough gold a plan finishes the whole set and then has nothing left to buy', () => {
  for (const goals of DEFAULT_PLANS) {
    const plan = buyPlan(goals, [], 99999);
    assert.deepEqual(plan.forged, goals);
    assert.equal(plan.cost, goldLeftForSet(goals, []));
    assert.equal(plan.short, null);
    assert.deepEqual(buyPlan(goals, goals, 99999).steps, []);
  }
});

test('Loose parts steer the plan: they are credited, and a goal they block waits for one they fit', () => {
  const [enma, ope] = ['moba_enma_katana', 'moba_ope_heart'];
  assert.equal(goldLeft(enma, ['part_blade']), MOBA_ITEM_MAP[enma].cost - 160);
  assert.equal(buyPlan([enma], ['part_blade', 'part_fang', 'part_wind'], 99999).steps.length, 1);
  // Two of Ope's parts are in the bag, so Enma (which shares neither) has no room yet: Ope comes first.
  const plan = buyPlan([enma, ope], ['part_heart', 'part_rune'], 99999);
  assert.deepEqual(plan.forged, [ope, enma]);
  const { run } = match(99999, ['part_heart', 'part_rune']);
  assert.ok(run(plan.steps).every(Boolean));
  assert.equal(buyPlan([enma], ['part_heart', 'part_rune'], 99999).stuck, true);
});

test('A second pair of boots is never planned while one is worn', () => {
  assert.deepEqual(openGoals(['moba_boots_soru', 'moba_enma_katana'], ['moba_boots_haki']), ['moba_enma_katana']);
});

test('Placing an item keeps every set valid', () => {
  for (const set of DEFAULT_PLANS) for (let slot = 0; slot < 6; slot++) for (const item of GEAR) {
    const next = placeInSet(set, slot, item.id);
    assert.equal(next[slot], item.id);
    assert.ok(isValidGearSet(next), `${item.id} in ${slot} of ${set}`);
  }
});

test('An emptied slot is a valid set that is simply bought without that item', () => {
  for (const set of DEFAULT_PLANS) for (let slot = 0; slot < 6; slot++) {
    const holed = set.map((id, i) => (i === slot ? EMPTY_SLOT : id));
    assert.ok(isValidGearSet(holed));
    assert.deepEqual(buyPlan(holed, [], 99999).forged, set.filter((_, i) => i !== slot));
    assert.equal(goldLeftForSet(holed, []), goldLeftForSet(set, []) - MOBA_ITEM_MAP[set[slot]].cost);
    assert.equal(slotAfter(holed, (slot + 3) % 6), slot, 'the hole is filled first');
    const filled = placeInSet(holed, slot, set[slot]);
    assert.deepEqual(filled, set);
    // Moving an item into the hole leaves its old slot empty; boots never double.
    const moved = placeInSet(holed, slot, set[(slot + 1) % 6]);
    assert.ok(isValidGearSet(moved));
    assert.equal(moved[(slot + 1) % 6], EMPTY_SLOT);
  }
  const none = DEFAULT_PLANS[0].map(() => EMPTY_SLOT);
  assert.ok(isValidGearSet(none));
  assert.deepEqual(buyPlan(none, [], 99999), { steps: [], cost: 0, forged: [], short: null, stuck: false });
  assert.equal(slotAfter(DEFAULT_PLANS[0], 5), 0);
});

test('madeFrom is the reverse of the recipe', () => {
  const made = madeFrom('part_pierce', GEAR);
  assert.ok(made.length > 0);
  for (const item of GEAR) assert.equal(recipe(item.id).includes('part_pierce'), made.includes(item.id));
});
