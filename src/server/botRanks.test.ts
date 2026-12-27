import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FIGHTER_IDS, EXCITEMENT_TIER_ORDER, FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog.ts';
import { evenRanks, pickMobaBotHero } from './rooms.ts';

const step = (id: FighterId) => EXCITEMENT_TIER_ORDER.indexOf(FIGHTER_CATALOG[id].tier ?? 'A');
const mean = (ids: FighterId[]) => ids.reduce((n, id) => n + step(id), 0) / ids.length;

/** One person with this hero, nine seats filled by bots in the order of the seats. */
function fill(hero: FighterId) {
  const own: FighterId[] = [hero], foes: FighterId[] = [];
  for (let i = 1; i < 5; i++) own.push(pickMobaBotHero(own, [...own, ...foes]));
  for (let i = 0; i < 5; i++) foes.push(pickMobaBotHero(foes, [...own, ...foes]));
  return { own, foes };
}

test('bots keep the hero ranks of both 5v5 teams about even', () => {
  let widest = 0, total = 0;
  const rounds = 60, heroes: FighterId[] = ['nami_storm', 'luffy', 'lucci_cp0', 'roger_king'];
  for (let n = 0; n < rounds; n++) {
    const { own, foes } = fill(heroes[n % heroes.length]);
    assert.equal(new Set([...own, ...foes]).size, 10, 'ten different heroes');
    const gap = Math.abs(mean(own) - mean(foes));
    widest = Math.max(widest, gap);
    total += gap;
  }
  // A role without a hero of the wanted rank can leave one team about a step ahead, never more.
  assert.ok(widest <= 1.6, `widest gap ${widest.toFixed(2)} steps`);
  assert.ok(total / rounds <= 0.35, `average gap ${(total / rounds).toFixed(2)} steps`);
});

test('a bot looks at the ranks that are already on both sides', () => {
  const steps = (mates: FighterId[], foes: FighterId[]) => evenRanks(ALL_FIGHTER_IDS, mates, foes).map(step);
  assert.ok(Math.min(...steps(['nami_storm'], ['roger_king', 'kaido'])) >= step('kaido'), 'strong foes: a strong hero');
  assert.ok(Math.max(...steps(['roger_king'], ['nami_storm', 'luffy'])) <= step('nami_storm'), 'weak foes: a modest one');
  assert.equal(steps(['luffy'], []).length, ALL_FIGHTER_IDS.length, 'nobody on the other side yet');
});

test('the bots still bring many different heroes', () => {
  const seen = new Set<FighterId>();
  for (let n = 0; n < 60; n++) for (const id of Object.values(fill('luffy')).flat()) seen.add(id);
  const possible = ALL_FIGHTER_IDS.filter((id) => !id.endsWith('_pre_ts')).length;
  assert.ok(seen.size > possible * 0.8, `${seen.size} of ${possible}`);
});
