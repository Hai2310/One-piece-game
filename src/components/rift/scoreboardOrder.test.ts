import test from 'node:test';
import assert from 'node:assert/strict';
import { MOBA_ITEM_MAP } from '../../../shared/combatConstants';
import type { MobaHeroNetState } from '../../../shared/protocol';
import { orderScoreboard, scoreboardGold, scoreboardPower } from './scoreboardOrder';

const hero = (uid: string, gold: number, extra: Partial<MobaHeroNetState> = {}) =>
  ({ uid, gold, items: [], fighterId: 'luffy', level: 1, kills: 0, deaths: 0, assists: 0, ...extra }) as MobaHeroNetState;

test('spending gold on equipment preserves economy and does not drop the buyer below a poorer hero', () => {
  const item = Object.values(MOBA_ITEM_MAP).find(item => item.cost >= 1500)!;
  const before = hero('buyer', item.cost + 100);
  const after = hero('buyer', 100, { items: [item.id] });
  assert.equal(scoreboardGold(after), scoreboardGold(before));
  assert.deepEqual(orderScoreboard([hero('cash', 900), after], 'gold').map(h => h.uid), ['buyer', 'cash']);
});

test('gold order updates with live values without moving or mutating the original snapshot', () => {
  const source = [hero('a', 100), hero('b', 200), hero('c', 150)];
  assert.deepEqual(orderScoreboard(source, 'gold').map(h => h.uid), ['b', 'c', 'a']);
  assert.deepEqual(source.map(h => h.uid), ['a', 'b', 'c']);
  const next = source.map(h => h.uid === 'a' ? { ...h, gold: 300 } : h);
  assert.deepEqual(orderScoreboard(next, 'gold').map(h => h.uid), ['a', 'b', 'c']);
  assert.equal(source[0].gold, 100);
});

test('strength, kills and economy are distinct sorting choices with deterministic ties', () => {
  const rich = hero('rich', 12000);
  const strong = hero('strong', 100, { fighterId: 'kaido', level: 16, kills: 15 });
  assert.ok(scoreboardPower(strong) > scoreboardPower(rich));
  assert.equal(orderScoreboard([rich, strong], 'power')[0].uid, 'strong');
  assert.equal(orderScoreboard([rich, strong], 'kills')[0].uid, 'strong');
  assert.equal(orderScoreboard([rich, strong], 'gold')[0].uid, 'rich');
  assert.deepEqual(orderScoreboard([hero('z', 100), hero('a', 100)], 'gold').map(h => h.uid), ['a', 'z']);
});

test('unknown equipment and an empty team do not produce invalid totals', () => {
  assert.equal(scoreboardGold(hero('a', 75, { items: ['missing-item'] })), 75);
  assert.deepEqual(orderScoreboard([], 'gold'), []);
});
