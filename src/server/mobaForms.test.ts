import { createTrait } from '../../shared/heroKits.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { MOBA_MAP_CONFIG } from '../../shared/combatConstants';
import { ALL_FIGHTER_IDS, type FighterId } from '../../shared/economyCatalog';
import {
  MOBA_FORM_BONUS,
  getMobaFormBonus,
} from '../../shared/mobaRules';
import { getCharacterSpec } from '../game/specsLoader';
import { lookupAuthoritativeMove } from './combatValidator';
import { driveMobaBots } from './mobaBots';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 10_000;
const MAX_LEVEL = MOBA_MAP_CONFIG.economy.maxLevel;
const UNLOCK_LEVELS = [3, 6, 10, 15];

/** `a` (team 1, the hero under test) stands next to `r` (team 2), away from towers. */
function makeDuel(fighterId: FighterId) {
  const sim = new MobaMatchSimulation(
    'FORMS',
    [
      { uid: 'a', slot: 1, team: 1, username: 'A', fighterId, skinId: 'default', maxHp: 50_000 },
      { uid: 'r', slot: 4, team: 2, username: 'R', fighterId: 'nami_storm', skinId: 'default', maxHp: 50_000 },
    ],
    NOW
  );
  const a = sim.getHero('a')!;
  const r = sim.getHero('r')!;
  a.x = 0;
  a.z = 0;
  r.x = 3;
  r.z = 0;
  return { sim, a, r };
}

let clock = NOW;
/** HP one hit removes from `to`. */
function hit(
  sim: MobaMatchSimulation,
  from: string,
  to: string,
  damage = 400,
  moveName = 'Strike'
): number {
  const target = sim.getHero(to)!;
  target.hp = target.maxHp;
  // Measure the form multiplier alone: hero traits (marks, focus stacks...) start fresh each hit.
  (sim.getHero(from) as unknown as { trait: ReturnType<typeof createTrait> }).trait = createTrait();
  target.trait = createTrait();
  target.shieldHp = 0;
  clock += 1_000;
  sim.handleAttackEntity(from, 'hero', to, damage, moveName, clock);
  return target.maxHp - target.hp;
}

test('every hero: movement sync and ultimate cast accept exactly the unlocked forms at every level', () => {
  for (const id of ALL_FIGHTER_IDS) {
    const { sim, a } = makeDuel(id);
    const formCount = getCharacterSpec(id).forms.length;
    for (let level = 1; level <= MAX_LEVEL; level++) {
      a.level = level;
      const unlocked = Math.min(formCount - 1, UNLOCK_LEVELS.filter((n) => level >= n).length);
      assert.equal(sim.getUnlockedFormTier('a'), unlocked, `${id} Lv${level}`);
      for (const state of ['run', 'ultimate']) {
        for (let tier = -1; tier <= 5; tier++) {
          a.formIndex = 0;
          sim.validateHeroMove('a', a.x, 0, a.z, 0, state, tier, NOW + 100);
          const expected = tier >= 0 && tier <= unlocked ? tier : 0;
          assert.equal(a.formIndex, expected, `${id} Lv${level} ${state} tier ${tier}`);
        }
      }
    }
  }
});

test('3v3 ultimate cast relays the server-validated form, never the client claim', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/server/rooms.ts'), 'utf8');
  const start = src.indexOf('const sanitizedCast: UltimateCastNetPayload');
  assert.ok(start !== -1);
  assert.match(
    src.slice(start, start + 900),
    /!room\.mobaSim && Number\.isFinite\(Number\(rawUltCast\.formIndex\)\)/
  );
});

test('every hero: each form deals more damage and takes less, and all top forms end equal', () => {
  const top = MOBA_FORM_BONUS.damageMult.length - 1;
  for (const id of ALL_FIGHTER_IDS) {
    const { sim, a, r } = makeDuel(id);
    const formCount = getCharacterSpec(id).forms.length;
    a.level = MAX_LEVEL;
    const baseDealt = hit(sim, 'a', 'r');
    const baseTaken = hit(sim, 'r', 'a');
    let lastDealt = baseDealt;
    let lastTaken = baseTaken;
    for (let form = 1; form < formCount; form++) {
      a.formIndex = form;
      const dealt = hit(sim, 'a', 'r');
      const taken = hit(sim, 'r', 'a');
      assert.ok(dealt > lastDealt, `${id} form ${form} damage`);
      assert.ok(taken < lastTaken, `${id} form ${form} reduction`);
      lastDealt = dealt;
      lastTaken = taken;
    }
    assert.ok(Math.abs(lastDealt / baseDealt - MOBA_FORM_BONUS.damageMult[top]) < 0.01, id);
    assert.ok(Math.abs(lastTaken / baseTaken - (1 - MOBA_FORM_BONUS.damageReductionPct[top])) < 0.01, id);
  }
});

test('the highest form grows at every unlock level; middle forms do not', () => {
  const tiers = (id: FighterId, form: number) =>
    [3, 6, 10, 15].map((lv) => getMobaFormBonus(id, form, lv).tier);
  assert.deepEqual(tiers('nami_storm', 1), [1, 2, 3, 4]);
  assert.deepEqual(tiers('zoro', 2).slice(1), [2, 3, 4]);
  assert.deepEqual(tiers('luffy_post_ts', 1), [1, 1, 1, 1]);
  assert.equal(getMobaFormBonus('nami_storm', 0, MAX_LEVEL).damageMult, 1);
});

test('bots in an unlocked form get the same bonus', () => {
  const { sim, a } = makeDuel('luffy_post_ts');
  a.level = MAX_LEVEL;
  driveMobaBots(sim, ['a'], 0.1, NOW + 100);
  assert.equal(a.formIndex, 4);
  assert.deepEqual(sim.getFormBonus('a'), getMobaFormBonus('luffy_post_ts', 4, MAX_LEVEL));
});

test('a skill projectile reported without the form multiplier gets the same bonus as melee', () => {
  const { sim, a } = makeDuel('luffy_post_ts');
  a.level = MAX_LEVEL;
  a.formIndex = 4;
  assert.equal(hit(sim, 'a', 'r', 200, 'dragon_slash'), hit(sim, 'a', 'r', 200));
});

test('3v3 attack-event pricing carries no form multiplier of its own', () => {
  for (const move of ['attack', 'o_ult', 'skill_pistol']) {
    assert.equal(
      lookupAuthoritativeMove('luffy_post_ts', 4, move, undefined, true).damage,
      lookupAuthoritativeMove('luffy_post_ts', 0, move, undefined, true).damage
    );
  }
});
