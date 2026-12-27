import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';
import { FOLLOW_BASE_DAMAGE, GUARD_ANSWER, HERO_FOLLOW_UPS, chainMoves, chainSteps, followGuide, followSlot, recastSlot, type FollowUpSpec } from '../../shared/followUps';
import { HERO_KIT_MOVES, createTrait, kitMoveFor } from '../../shared/heroKits';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 90_000;
function duel(attacker: string, gap = 2.5) {
  const sim = new MobaMatchSimulation('CHNS', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: attacker as never, skinId: 'default', maxHp: 4000 },
    { uid: 'b', slot: 4, team: 2, username: 'B', fighterId: 'nami_storm', skinId: 'default', maxHp: 4000 },
  ], NOW);
  const h = (u: string) => sim.getHero(u)!;
  Object.assign(h('a'), { x: -38, z: 0 });
  Object.assign(h('b'), { x: -38 + gap, z: 0 });
  return { sim, h };
}
function hit(sim: MobaMatchSimulation, slot: string, at: number, by = 'a', on = 'b'): number {
  const a = sim.getHero(by)!, b = sim.getHero(on)!;
  a.trait = createTrait();
  b.shieldHp = 0;
  b.hp = b.maxHp;
  sim.handleAttackEntity(by, 'hero', on, 92, 'attack', at, slot);
  return b.maxHp - b.hp;
}
const cast = (sim: MobaMatchSimulation, state: string, at: number) => sim.validateHeroMove('a', sim.getHero('a')!.x, 0, sim.getHero('a')!.z, 0, state, 0, at);

test('every hero has something on Q or E, and the chains are varied, bounded and explained', () => {
  const kinds = new Set<string>();
  let chains = 0;
  for (const id of ALL_FIGHTER_IDS) {
    const kit = HERO_FOLLOW_UPS[id];
    assert.ok(kit?.q || kit?.e, id);
    for (const [band, s] of [['Q', kit?.q], ['E', kit?.e]] as const) {
      if (!s) continue;
      const steps = chainSteps(s);
      steps.forEach((x: FollowUpSpec) => kinds.add(x.kind));
      // Everything one foe can take from a chain, the first hit back and an answered stance left out.
      const total = steps.reduce((sum, x) => sum + x.dmg * (x.kind === 'ricochet' ? 1 : x.hits) * x.charges, 0);
      assert.ok(total <= 2.85, `${id} ${band} ${total}`);
      if (!s.recast) {
        assert.ok(!s.then && !s.plant && !s.atAnchor, `${id} ${band}`);
        continue;
      }
      chains++;
      assert.ok((s.rearmMs ?? 0) >= 5000 && steps.length <= 3, `${id} ${band}`);
      assert.ok(!steps.some((x) => x.atAnchor) || s.plant, `${id} ${band}`);
      assert.ok(steps.some((x) => x.dmg > 0), `${id} ${band}`);
      const vi = followGuide(s, false, band), en = followGuide(s, true, band);
      assert.ok(vi.startsWith(`Bấm lại ${band}`) && en.startsWith(`Press ${band} again`), vi);
    }
  }
  assert.ok(chains >= 40, String(chains));
  assert.ok(kinds.size >= 17, [...kinds].join());
});

test('the dash that opens a chain belongs to every combo of the key', () => {
  for (const id of ALL_FIGHTER_IDS) for (const [band, key] of [['q', 'U'], ['e', 'I']] as const) {
    const m = HERO_KIT_MOVES[id]?.[band];
    if (!m?.hunt) continue;
    assert.ok(HERO_FOLLOW_UPS[id]?.[band]?.recast, `${id} ${band}`);
    for (const slot of [`${key}_neutral`, `W_${key}`, `S_${key}`]) assert.equal(kitMoveFor(id, slot), m);
  }
});

test('Luffy: two launches, then the snap back; every hit needs its own press, in order', () => {
  const { sim, h } = duel('luffy');
  cast(sim, 'skill_U_neutral', NOW + 100);
  assert.equal(hit(sim, recastSlot('Q', 0), NOW + 300), 0, 'nobody pressed yet');
  assert.equal(sim.useRecast('a', 'Q', 1, 0, 0, NOW + 300), false, 'the snap back comes last');
  assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 400));
  const launch = hit(sim, recastSlot('Q', 0), NOW + 600);
  assert.ok(launch > 0);
  assert.equal(hit(sim, recastSlot('Q', 0), NOW + 620), 0, 'one launch hits a foe once');
  assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 900));
  assert.ok(hit(sim, recastSlot('Q', 0), NOW + 1100) > 0);
  assert.equal(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 1200), false);
  assert.ok(sim.useRecast('a', 'Q', 1, -38, 0, NOW + 1300));
  h('b').ccState.active.length = 0;
  assert.ok(hit(sim, recastSlot('Q', 1), NOW + 1500) > launch * 1.8);
  assert.ok(h('b').ccState.active.some((c) => c.kind === 'airborne'));
  assert.equal(sim.useRecast('a', 'Q', 1, -38, 0, NOW + 1600), false, 'the chain is over');
  // A new cast does not open it again before its time.
  cast(sim, 'idle', NOW + 1700);
  cast(sim, 'skill_U_neutral', NOW + 2000);
  assert.equal(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 2300), false);
  cast(sim, 'idle', NOW + 6000);
  cast(sim, 'skill_U_neutral', NOW + 6200);
  assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 6400));
});

test('a chain carries its hero as far as its steps go, and no further', () => {
  const run = (id: string, armed: boolean) => {
    const { sim, h } = duel(id, 30);
    if (armed) cast(sim, 'skill_U_neutral', NOW + 100);
    let x = -38;
    sim.validateHeroMove('a', x, 0, 0, 0, 'attack', 0, NOW + 1000);
    for (let i = 1; i <= 40; i++) sim.validateHeroMove('a', x += 1.6, 0, 0, 0, 'attack', 0, NOW + 1000 + i * 33);
    return h('a').x + 38;
  };
  const far = run('lucci_cp0', true), walk = run('lucci_cp0', false);
  assert.ok(far > walk + 8, `${far} ${walk}`);
  assert.ok(far < walk + 34, `${far} ${walk}`);
});

test('Lucci: meeting a hero gives one dash back, once per cast; a kill gives them all', () => {
  const { sim, h } = duel('lucci_cp0');
  cast(sim, 'skill_U_neutral', NOW + 100);
  const at = (n: number) => NOW + 300 + n * 400;
  for (let i = 0; i < 3; i++) {
    assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, at(i)), `dash ${i + 1}`);
    assert.ok(hit(sim, recastSlot('Q', 0), at(i) + 150) > 0);
  }
  assert.equal(sim.useRecast('a', 'Q', 0, -30, 0, at(3)), false);
  h('b').hp = 1;
  h('b').shieldHp = 0;
  sim.handleAttackEntity('a', 'hero', 'b', 92, 'attack', at(4), 'basic');
  assert.equal(h('b').alive, false);
  assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, at(5)));
});

test('a stance takes one blow; the answer is stronger for it', () => {
  const answer = (struck: boolean) => {
    const { sim, h } = duel('zoro');
    cast(sim, 'skill_I_neutral', NOW + 100);
    assert.ok(sim.useRecast('a', 'E', 0, -30, 0, NOW + 400));
    if (struck) assert.equal(hit(sim, 'basic', NOW + 600, 'b', 'a'), 0, 'blocked');
    sim.tick(0.05, NOW + 700);
    if (struck) assert.ok(sim.drainEvents().some((e) => e.kind === 'follow_up' && e.detailKey === 'parry'));
    assert.ok(sim.useRecast('a', 'E', 1, -30, 0, NOW + 900));
    Object.assign(h('b'), { x: h('a').x + 2.5, z: h('a').z });
    return hit(sim, recastSlot('E', 1), NOW + 1100);
  };
  const plain = answer(false), strong = answer(true);
  assert.ok(Math.abs(strong / plain - GUARD_ANSWER) < 0.06, `${strong} / ${plain}`);
});

test('a hook drags its catch all the way, a trade of places all the way across', () => {
  for (const [id, stay] of [['smoker_white', 3], ['law_surgeon', 1.6]] as const) {
    const { sim, h } = duel(id, 8);
    cast(sim, 'skill_U_neutral', NOW + 100);
    assert.ok(sim.useRecast('a', 'Q', 0, -30, 0, NOW + 400), id);
    assert.ok(hit(sim, recastSlot('Q', 0), NOW + 500) > 0, id);
    for (let i = 1; i <= 12; i++) sim.tick(0.05, NOW + 500 + i * 50);
    const d = Math.hypot(h('b').x + 38, h('b').z);
    assert.ok(d < stay, `${id} ${d}`);
  }
});

test('an area strikes as often as it says, and nothing comes from it once it is gone', () => {
  const { sim } = duel('magellan_venom');
  const spec = HERO_FOLLOW_UPS.magellan_venom!.q!;
  cast(sim, 'skill_U_neutral', NOW + 100);
  assert.ok(sim.useRecast('a', 'Q', 0, -35.5, 0, NOW + 400));
  let hits = 0;
  for (let i = 0; i < spec.hits + 2; i++) if (hit(sim, recastSlot('Q', 0), NOW + 600 + i * 200) > 0) hits++;
  assert.equal(hits, spec.hits);
  const late = duel('magellan_venom');
  cast(late.sim, 'skill_U_neutral', NOW + 100);
  assert.ok(late.sim.useRecast('a', 'Q', 0, -35.5, 0, NOW + 400));
  assert.equal(hit(late.sim, recastSlot('Q', 0), NOW + 6000), 0);
});

test('a ricochet meets everybody once', () => {
  const { sim } = duel('luffy_post_ts');
  cast(sim, 'skill_U_neutral', NOW + 100);
  assert.ok(sim.useRecast('a', 'Q', 0, -35.5, 0, NOW + 400));
  assert.ok(hit(sim, recastSlot('Q', 0), NOW + 500) > 0);
  assert.equal(hit(sim, recastSlot('Q', 0), NOW + 650), 0);
});

test('what a hero leaves behind is shown to everybody, once', () => {
  const { sim } = duel('usopp_snipe');
  cast(sim, 'skill_I_neutral', NOW + 100);
  sim.drainEvents();
  assert.ok(sim.useRecast('a', 'E', -1, -33, 1, NOW + 200));
  assert.equal(sim.useRecast('a', 'E', -1, -33, 1, NOW + 250), false);
  const e = sim.drainEvents().filter((x) => x.kind === 'follow_up');
  assert.equal(e.length, 1);
  assert.deepEqual([e[0].detailKey, e[0].tx, e[0].tz], ['E0', -33, 1]);
});

test('bots play their chains with one hit for the whole strike, and move with it', () => {
  const { sim, h } = duel('jinbe_tide', 5);
  cast(sim, 'skill_U', NOW + 100);
  const spec = HERO_FOLLOW_UPS.jinbe_tide!.q!, one = hit(sim, followSlot('Q'), NOW + 400);
  assert.ok(one > FOLLOW_BASE_DAMAGE * spec.dmg * spec.hits * 0.5);
  assert.equal(h('a').follow.recast.Q!.charges, 0);
  const l = duel('lucci_cp0', 5);
  cast(l.sim, 'skill_U', NOW + 100);
  l.sim.botChainMove('a', 'Q', { x: l.h('b').x, z: 0 }, NOW + 400);
  assert.ok(hit(l.sim, followSlot('Q'), NOW + 410) > 0);
  const e = l.sim.drainEvents().find((x) => x.kind === 'follow_up')!;
  assert.deepEqual([e.detailKey, e.x], ['Q1', -38]);
  // The rush takes several steps, no faster than a player's, and ends behind the foe.
  let steps = 0;
  for (let t = NOW + 450; l.h('a').follow.glide; t += 50, steps++) {
    const x = l.h('a').x;
    l.sim.tick(0.05, t);
    assert.ok(l.h('a').x - x <= 62 * 0.05 + 0.01, `${l.h('a').x - x} m in one step`);
  }
  assert.ok(chainMoves('dash') && steps > 1 && l.h('a').x > l.h('b').x, `through the foe in ${steps} steps`);
});
