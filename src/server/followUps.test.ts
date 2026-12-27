import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';
import { HERO_FOLLOW_UPS, followGuide, followHitTest, followUpFor } from '../../shared/followUps';
import { createTrait } from '../../shared/heroKits';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 90_000;
function duel(attacker: string) {
  const sim = new MobaMatchSimulation('FOLW', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: attacker as never, skinId: 'default', maxHp: 4000 },
    { uid: 'b', slot: 4, team: 2, username: 'B', fighterId: 'nami_storm', skinId: 'default', maxHp: 4000 },
  ], NOW);
  const h = (u: string) => sim.getHero(u)!;
  h('a').x = 0; h('a').z = 0;
  h('b').x = 0; h('b').z = 2.5;
  return { sim, h };
}
/** Damage of one hit, with trait, shield and CC reset so hits compare cleanly. */
function hitDamage(sim: MobaMatchSimulation, slot: string, at: number): number {
  const a = sim.getHero('a')!, b = sim.getHero('b')!;
  a.trait = createTrait();
  b.shieldHp = 0;
  b.hp = b.maxHp;
  a.ccState.active.length = 0;
  sim.handleAttackEntity('a', 'hero', 'b', 92, 'attack', at, slot);
  return b.maxHp - b.hp;
}

test('follow-ups are per hero and per skill: empowered clicks for some, the same key again for others', () => {
  let clicks = 0, chains = 0;
  for (const id of ALL_FIGHTER_IDS) {
    const k = HERO_FOLLOW_UPS[id];
    for (const s of [k?.q, k?.e]) if (s) {
      if (s.recast) chains++;
      else clicks++;
      // A stance strikes nobody itself: what follows it does.
      assert.ok((s.dmg > 0 || s.kind === 'guard') && s.windowSec >= 2.5 && s.charges >= 1, id);
      assert.ok(followGuide(s, false).length > 20 && followGuide(s, true).length > 20, id);
    }
  }
  assert.ok(clicks >= 8 && chains >= 40, `${clicks}/${chains}`);
});

test('Zoro Q arms two empowered clicks that out-damage a basic attack, then it ends', () => {
  const { sim, h } = duel('zoro');
  const basic = hitDamage(sim, 'basic', NOW);
  assert.equal(hitDamage(sim, 'follow_Q', NOW + 300), basic, 'not armed: plain basic');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 1000);
  assert.equal(h('a').follow.charges, 2);
  const first = hitDamage(sim, 'follow_Q', NOW + 1400);
  assert.ok(first > basic * 1.15, `${first} > ${basic}`);
  hitDamage(sim, 'follow_Q', NOW + 2400);
  assert.equal(h('a').follow.charges, 0);
  assert.equal(hitDamage(sim, 'follow_Q', NOW + 3400), basic, 'charges spent');
});

test('on-hit follow-ups need the skill to connect first; CC comes from the follow-up', () => {
  const { sim, h } = duel('aokiji_frost');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 100);
  assert.equal(h('a').follow.charges, 0, 'cast alone does not arm');
  sim.handleAttackEntity('a', 'hero', 'b', 200, 'Ice', NOW + 300, 'U_neutral');
  assert.equal(h('a').follow.charges, 1, 'the hit arms it');
  h('b').ccState.active.length = 0;
  sim.handleAttackEntity('a', 'hero', 'b', 92, 'attack', NOW + 800, 'follow_Q');
  assert.ok(h('b').ccState.active.some((e) => e.kind === 'root'));
});

test('a hero whose Q grants nothing cannot fake a follow-up; out-of-reach hits are refused', () => {
  const { sim, h } = duel('robin_bloom');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 100);
  assert.equal(h('a').follow.band, null);
  const z = duel('zoro');
  z.sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 100);
  z.h('b').z = 30;
  const hp = z.h('b').hp;
  z.sim.handleAttackEntity('a', 'hero', 'b', 92, 'attack', NOW + 400, 'follow_Q');
  assert.equal(z.h('b').hp, hp);
});

test('bots spend a ready follow-up on their next basic attack', () => {
  const { sim, h } = duel('lucci_cp0');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_U', 0, NOW + 100);
  assert.equal(h('a').follow.recast.Q?.charges, 2);
});

test('shape tests: lines reach further than a basic, rings hit all around, cleave not behind', () => {
  const o = { x: 0, z: 0 }, dir = { x: 0, z: 1 };
  const reach = followUpFor('zoro_pre_ts', 'E')!;
  assert.ok(followHitTest(reach, o, dir, o, { x: 0.5, z: 8.5 }, 0.6));
  assert.ok(!followHitTest(reach, o, dir, o, { x: 3, z: 4 }, 0.6));
  const nova = followUpFor('sanji', 'E')!;
  assert.ok(followHitTest(nova, o, dir, o, { x: 0, z: -4 }, 0.6));
  const cleave = followUpFor('aokiji_frost', 'Q')!;
  assert.ok(followHitTest(cleave, o, dir, o, { x: 4, z: 1 }, 0.6));
  assert.ok(!followHitTest(cleave, o, dir, o, { x: 0, z: -4 }, 0.6));
  const burst = followUpFor('nami_storm', 'E')!;
  const p = { x: 0, z: 8 };
  assert.ok(followHitTest(burst, o, dir, p, { x: 1, z: 9 }, 0.6));
  assert.ok(!followHitTest(burst, o, dir, p, { x: 0, z: 2 }, 0.6));
});

test('Q, W+Q and S+Q are separate moves: mobility and follow-ups belong to one combo', async () => {
  const { kitMoveFor } = await import('../../shared/heroKits');
  const { followUpForSlot } = await import('../../shared/followUps');
  // Zoro: plain Q is the untargetable dash, W+Q and S+Q are not
  assert.equal(kitMoveFor('zoro', 'U_neutral')?.kind, 'phase');
  assert.equal(kitMoveFor('zoro', 'W_U'), undefined);
  // Aokiji: the dash sits on W+Q by default, backsteps on S+key
  assert.equal(kitMoveFor('aokiji_frost', 'W_U')?.kind, 'dash');
  assert.equal(kitMoveFor('aokiji_frost', 'U_neutral'), undefined);
  assert.equal(kitMoveFor('law_surgeon', 'S_I')?.kind, 'retreat');
  assert.ok(followUpForSlot('zoro', 'U_neutral') && !followUpForSlot('zoro', 'S_U'));
  // generic bot slots match every combo
  assert.ok(followUpForSlot('zoro', 'skill_U'));
  const { sim, h } = duel('zoro');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'skill_S_U', 0, NOW + 100);
  assert.equal(h('a').follow.charges, 0, 'S+Q grants nothing for Zoro');
});

test('after-R stances: Kizaru R turns the next basic attacks into light dashes for the stance window', async () => {
  const { HERO_ULT_STANCES } = await import('../../shared/followUps');
  const ids = Object.keys(HERO_ULT_STANCES);
  assert.ok(ids.length >= 15);
  assert.ok(new Set(ids.map((id) => HERO_ULT_STANCES[id as keyof typeof HERO_ULT_STANCES]!.kind)).size >= 8);
  const { sim, h } = duel('kizaru_light');
  Object.assign(h('a'), { x: -38, z: 0, level: 6, rage: 300 });
  Object.assign(h('b'), { x: -30, z: 0 });
  const basic = hitDamage(sim, 'basic', NOW);
  assert.ok(sim.castUltimate('a', -30, 0, NOW + 100));
  assert.equal(h('a').follow.band, 'R');
  assert.equal(h('a').follow.charges, HERO_ULT_STANCES.kizaru_light!.charges);
  // the window covers the ultimate itself plus the stance
  assert.ok(h('a').follow.until > NOW + 100 + HERO_ULT_STANCES.kizaru_light!.windowSec * 1000);
  h('a').ultimate = undefined;
  const dash = hitDamage(sim, 'follow_R', NOW + 2600);
  assert.ok(dash > basic, `${dash} > ${basic}`);
  assert.equal(h('a').follow.charges, HERO_ULT_STANCES.kizaru_light!.charges - 1);
  // a Q follow-up cannot overwrite a running stance
  const z = duel('zoro');
  Object.assign(z.h('a'), { x: -38, z: 0, level: 6, rage: 300 });
  assert.ok(z.sim.castUltimate('a', -30, 0, NOW + 100));
  z.sim.validateHeroMove('a', -38, 0, 0, 0, 'skill_U_neutral', 0, NOW + 4000);
  assert.equal(z.h('a').follow.band, 'R');
});
