import test from 'node:test';
import assert from 'node:assert/strict';
import { MOBA_ITEM_MAP } from './combatConstants.ts';
import { judgeMatch, riftLine, type MatchLine, type MatchReport } from './matchReport.ts';

const line = (uid: string, team: 1 | 2, over: Partial<MatchLine> = {}): MatchLine => ({
  uid, name: uid, team, slot: Number(uid.slice(1)), fighterId: 'luffy',
  kills: 2, deaths: 3, assists: 4, damage: 10_000, taken: 10_000, tower: 500, gold: 8_000, cs: 80, ...over,
});
const five = (): MatchReport => ({
  winner: 1,
  seconds: 900,
  lines: [
    line('h1', 1, { kills: 12, deaths: 0, assists: 6, damage: 40_000, gold: 16_000 }),
    line('h2', 1, { kills: 0, deaths: 4, assists: 17, damage: 4_000, taken: 45_000 }),
    line('h3', 1), line('h4', 1), line('h5', 1),
    line('h6', 2, { kills: 9, deaths: 2, assists: 3, damage: 32_000 }),
    line('h7', 2), line('h8', 2), line('h9', 2), line('h10', 2, { tower: 2_400 }),
  ],
});
const holders = (lines: ReturnType<typeof judgeMatch>, honour: string) =>
  lines.filter((l) => (l.honours as string[]).includes(honour)).map((l) => l.uid);

test('one MVP of the winners, one SVP of the losers, each with the best mark of the team', () => {
  const judged = judgeMatch(five());
  assert.deepEqual(holders(judged, 'mvp'), ['h1']);
  assert.deepEqual(holders(judged, 'svp'), ['h6']);
  for (const team of [1, 2]) {
    const mates = judged.filter((l) => l.team === team);
    const star = mates.find((l) => l.honours.includes('mvp') || l.honours.includes('svp'))!;
    assert.equal(star.rating, Math.max(...mates.map((l) => l.rating)));
  }
  for (const l of judged) assert.ok(l.rating >= 0 && l.rating <= 10 && Number.isInteger(Math.round(l.rating * 10)), `${l.uid} ${l.rating}`);
});

test('the MVP the server has chosen stays the MVP', () => {
  assert.deepEqual(holders(judgeMatch({ ...five(), mvpUid: 'h3' }), 'mvp'), ['h3']);
});

test('honours go to the single best one, never to a draw', () => {
  const judged = judgeMatch(five());
  assert.deepEqual(holders(judged, 'kills'), ['h1']);
  assert.deepEqual(holders(judged, 'damage'), ['h1']);
  assert.deepEqual(holders(judged, 'gold'), ['h1']);
  assert.deepEqual(holders(judged, 'tank'), ['h2']);
  assert.deepEqual(holders(judged, 'assist'), ['h2']);
  assert.deepEqual(holders(judged, 'tower'), ['h10']);
  assert.deepEqual(holders(judged, 'deathless'), ['h1']);
  const drawn = five();
  drawn.lines[5].kills = 12;
  assert.deepEqual(holders(judgeMatch(drawn), 'kills'), []);
});

test('the gold of a line is the purse and what the bag is worth', () => {
  const [a, b] = Object.values(MOBA_ITEM_MAP).filter((i) => i && i.cost > 0).slice(0, 2);
  const l = riftLine(
    { uid: 'u', team: 2, fighterId: 'zoro', kills: 3, deaths: 1, assists: 2, gold: 500.4, items: [a!.id, b!.id, 'no_such_item'], heroDamage: 1234.6, towerDamage: 99.5, level: 9 },
    { name: 'Tên', isBot: false, slot: 7 }
  );
  assert.equal(l.gold, 500 + a!.cost + b!.cost);
  assert.deepEqual(l.items, [a!.id, b!.id]);
  assert.equal(l.damage, 1235);
  assert.equal(l.name, 'Tên');
  assert.equal(l.slot, 7);
  assert.equal(l.taken, undefined, 'an older region node does not send it');
});

test('a duel has an MVP, no SVP and no honours of the 5v5', () => {
  const judged = judgeMatch({
    winner: 2,
    lines: [
      { uid: 'p1', name: 'A', team: 1, slot: 1, fighterId: 'luffy', damage: 6_000, combo: 21 },
      { uid: 'p2', name: 'B', team: 2, slot: 2, fighterId: 'kaido', damage: 8_000, combo: 44 },
    ],
  });
  assert.deepEqual(judged.map((l) => l.honours), [[], ['mvp']]);
  assert.ok(judged[1].rating > judged[0].rating);
});
