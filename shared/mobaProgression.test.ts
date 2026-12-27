import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterSpec } from '../src/game/specsLoader';
import { driveMobaBots } from '../src/server/mobaBots';
import { MobaMatchSimulation } from '../src/server/mobaSimulation';
import { MOBA_MAP_CONFIG } from './combatConstants';
import { ALL_FIGHTER_IDS } from './economyCatalog';
import { createCrowdControlRuntimeState } from './crowdControl';
import {
  MOBA_PROGRESSION,
  MOBA_TIER_MINION_XP,
  getMobaEarlyUnlockStatus,
  getMobaFormCount,
  getMobaUnlockedFormTier,
  getXpRequiredForNextLevel,
  tierEdge,
} from './mobaRules';

const NOW = 10_000;

function makeSim() {
  const sim = new MobaMatchSimulation(
    'PROG',
    [
      { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'luffy_post_ts', skinId: 'default', maxHp: 3000 },
      { uid: 'b', slot: 2, team: 1, username: 'B', fighterId: 'nami_storm', skinId: 'default', maxHp: 3000 },
      { uid: 'r', slot: 4, team: 2, username: 'R', fighterId: 'kaido', skinId: 'default', maxHp: 3000 },
    ],
    NOW,
    { allowRemoteShop: true, fastJungleSpawn: true }
  );
  const [a, b, r] = ['a', 'b', 'r'].map((uid) => sim.getHero(uid)!);
  a.x = 0;
  a.z = 0;
  b.x = 3;
  b.z = 0;
  r.x = 60;
  r.z = 60;
  return { sim, a, b, r };
}

function requestForm(sim: MobaMatchSimulation, uid: string, tier: number): number {
  const h = sim.getHero(uid)!;
  sim.validateHeroMove(uid, h.x, 0, h.z, 0, 'idle', tier, NOW + 100);
  return h.formIndex;
}

test('XP table covers every level up to at least 15, grows, and paces ~16m matches', () => {
  assert.ok(MOBA_MAP_CONFIG.economy.maxLevel >= 15);
  assert.equal(MOBA_PROGRESSION.xpToNext.length, MOBA_MAP_CONFIG.economy.maxLevel - 1);
  let totalXp = 0;
  for (let lv = 1; lv < MOBA_MAP_CONFIG.economy.maxLevel; lv++) {
    totalXp += getXpRequiredForNextLevel(lv);
    if (lv >= 2) {
      assert.ok(getXpRequiredForNextLevel(lv) > getXpRequiredForNextLevel(lv - 1));
    }
  }
  assert.ok(totalXp >= 15_000, `Expected 16m-paced max-level XP pool >= 15000, got ${totalXp}`);
});

test('form counts match the character specs', () => {
  for (const id of ALL_FIGHTER_IDS) {
    assert.equal(getMobaFormCount(id), getCharacterSpec(id).forms.length, id);
  }
});

test('forms unlock at levels 3 / 6 / 10 / 15, capped by the hero form count', () => {
  const tiers = [1, 2, 3, 5, 6, 9, 10, 14, 15].map((lv) => getMobaUnlockedFormTier('luffy_post_ts', lv));
  assert.deepEqual(tiers, [0, 0, 1, 1, 2, 2, 3, 3, 4]);
  assert.equal(getMobaUnlockedFormTier('luffy', 16), 2);
  assert.equal(getMobaUnlockedFormTier('nami_storm', 16), 1);
  assert.equal(getMobaUnlockedFormTier('zoro', 16), 2);
});

test('server rejects locked form requests and allows free switching once unlocked', () => {
  const { sim, a } = makeSim();
  assert.equal(requestForm(sim, 'a', 1), 0);
  assert.equal(requestForm(sim, 'a', 4), 0);
  a.level = 6;
  assert.equal(requestForm(sim, 'a', 2), 2);
  assert.equal(requestForm(sim, 'a', 3), 2);
  assert.equal(requestForm(sim, 'a', -1), 2);
  assert.equal(requestForm(sim, 'a', 0), 0);
  assert.equal(requestForm(sim, 'a', 1), 1);
});

test('a minion last hit shares XP, raises Awaken and counts as farmed gold', () => {
  const { sim, a, b } = makeSim();
  sim.minions.push({
    id: 999,
    team: 2,
    lane: 'mid',
    kind: 'melee',
    x: 1,
    z: 1,
    facingYaw: 0,
    hp: 10,
    maxHp: 600,
    atk: 20,
    speed: 4,
    range: 2,
    waypointIdx: 1,
    attackCooldown: 1,
    attacking: false,
    lastDamagerUid: null,
    lastDamagedAtMs: 0,
    y: 0,
    ccState: createCrowdControlRuntimeState(),
  });
  sim.handleAttackEntity('a', 'minion', '999', 300, 'attack', NOW + 1000);
  assert.ok(a.xp > 0);
  // Both get the same share; the SS hero (Luffy) adds its small early extra, the A hero (Nami) nothing.
  assert.equal(a.xp, Math.round(b.xp * (1 + (tierEdge('SS').xp - 1) * MOBA_TIER_MINION_XP)));
  assert.ok(a.xp > b.xp && a.xp <= b.xp * 1.1);
  assert.ok(a.awaken >= MOBA_PROGRESSION.awaken.lastHit.minion);
  assert.equal(b.awaken, 0);
  assert.equal(a.farmGold, MOBA_MAP_CONFIG.minions.goldLastHit.melee);
});

test('camps are shared with nearby allies and level-ups raise max HP', () => {
  const { sim, a, b } = makeSim();
  const camp = sim.monsters.find((m) => m.kind === 'red_buff')!;
  camp.alive = true;
  camp.hp = 10;
  for (const h of [a, b]) {
    h.x = camp.homeX;
    h.z = camp.homeZ;
    h.xp = h.xpToNext - 1;
  }
  const hpBefore = a.maxHp;
  sim.handleAttackEntity('a', 'monster', camp.id, 300, 'attack', NOW + 1000);
  assert.equal(a.level, 2);
  assert.equal(b.level, 2);
  assert.equal(a.maxHp, hpBefore + MOBA_PROGRESSION.hpPerLevel);
});

test('hero kill gives XP to the killer and to an assisting ally; damage fills both bars', () => {
  const { sim, a, b, r } = makeSim();
  r.x = 2;
  r.z = 0;
  sim.handleAttackEntity('b', 'hero', 'r', 200, 'attack', NOW + 1000);
  assert.ok(b.awaken > 0 && r.awaken > 0);
  b.x = 80;
  r.hp = 5;
  sim.handleAttackEntity('a', 'hero', 'r', 300, 'attack', NOW + 2000);
  assert.equal(r.alive, false);
  assert.ok(a.level > 1 || a.xp > 0);
  assert.ok(b.level > 1 || b.xp > 0);
  assert.ok(a.farmGold >= 300);
});

test('early unlock needs a full bar and farm, consumes the bar and only opens the next form', () => {
  const { sim, a } = makeSim();
  a.awaken = MOBA_PROGRESSION.awaken.max;
  assert.equal(sim.tryEarlyAwakenUnlock('a').ok, false, 'no farm yet');
  a.farmGold = MOBA_PROGRESSION.earlyUnlock.farmGold[0];
  assert.equal(sim.tryEarlyAwakenUnlock('a').ok, false, 'gold without items');
  a.items = Array(MOBA_PROGRESSION.earlyUnlock.items[0]).fill('x');
  a.awaken = MOBA_PROGRESSION.awaken.max - 1;
  assert.equal(sim.tryEarlyAwakenUnlock('a').ok, false, 'bar not full');
  a.awaken = MOBA_PROGRESSION.awaken.max;
  assert.deepEqual(sim.tryEarlyAwakenUnlock('a'), { ok: true, tier: 1 });
  assert.equal(a.awaken, 0);
  assert.equal(requestForm(sim, 'a', 1), 1);
  assert.equal(requestForm(sim, 'a', 2), 1);

  // Next form asks for more farm: both gold and items.
  a.awaken = MOBA_PROGRESSION.awaken.max;
  assert.equal(getMobaEarlyUnlockStatus(a).farmMet, false);
  a.items = Array(MOBA_PROGRESSION.earlyUnlock.items[1]).fill('x');
  assert.equal(sim.tryEarlyAwakenUnlock('a').ok, false, 'items without gold');
  a.farmGold = MOBA_PROGRESSION.earlyUnlock.farmGold[1];
  assert.equal(sim.tryEarlyAwakenUnlock('a').tier, 2);

  // Level catching up never removes the early unlock.
  a.level = 3;
  assert.equal(sim.getUnlockedFormTier('a'), 2);
});

test('bots only use unlocked forms', () => {
  const { sim, r } = makeSim();
  driveMobaBots(sim, ['r'], 0.05, NOW + 200);
  assert.equal(r.formIndex, 0);
  r.level = 10;
  driveMobaBots(sim, ['r'], 0.05, NOW + 400);
  assert.equal(r.formIndex, 3);
});

test('3v3 blue buff rapidly regenerates rage without decaying and red buff boosts atk + applies burn DoT', () => {
  const { sim, a, r } = makeSim();
  a.rage = 10;
  a.lastAttackAtMs = 0;
  a.lastHeroCombatAtMs = 0;
  a.buffs.push({ id: 'blue_buff', remainingSec: 40 });
  sim.tick(1.0, NOW + 20_000);
  assert.ok(a.rage >= 35, `Expected fast passive rage regen with blue buff, got ${a.rage}`);

  const baseStats = sim.getHeroCombatStats('a')!;
  a.buffs.push({ id: 'red_buff', remainingSec: 40 });
  const redStats = sim.getHeroCombatStats('a')!;
  assert.ok(redStats.atk > baseStats.atk + 30, 'Red buff should add significant ATK');

  r.x = a.x + 2;
  r.z = a.z;
  sim.handleAttackEntity('a', 'hero', 'r', 80, 'attack', NOW + 21_000);
  const hpAfterHit = r.hp;
  sim.tick(0.6, NOW + 21_600);
  assert.ok(r.hp < hpAfterHit, 'Red buff should deal burn DoT over time');
});
