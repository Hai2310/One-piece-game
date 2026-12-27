import assert from 'node:assert/strict';
import test from 'node:test';
import { getRankFromRp } from '../../../shared/rankedLadder';
import { rankBeats, rankSceneMs } from './rankBeats';

const kinds = (from: number, to: number) => rankBeats(getRankFromRp(from), getRankFromRp(to)).map((b) => b.kind);

test('a won star flies into the first empty slot', () => {
  const [beat, ...rest] = rankBeats(getRankFromRp(600 * 2 + 100), getRankFromRp(600 * 3 + 120));
  assert.equal(rest.length, 0);
  assert.deepEqual([beat.kind, beat.slot], ['star+', 2]);
});

test('the sixth star is followed by the new emblem', () => {
  const beats = rankBeats(getRankFromRp(600 * 5), getRankFromRp(600 * 6));
  assert.deepEqual(beats.map((b) => b.kind), ['star+', 'rank+']);
  assert.equal(beats[0].slot, 5);
  assert.ok(beats[1].rank.look > beats[0].rank.look);
});

test('a lost star below a new division takes the emblem down first', () => {
  const beats = rankBeats(getRankFromRp(600 * 6 + 100), getRankFromRp(600 * 5 + 500));
  assert.deepEqual(beats.map((b) => b.kind), ['rank-', 'star-']);
  assert.equal(beats[1].slot, 5);
});

test('shards alone move no star, and the scene still lasts long enough to read', () => {
  assert.deepEqual(kinds(600 * 4 + 550, 600 * 4 + 50), []);
  assert.ok(rankSceneMs(600 * 4 + 50, -500) >= 3000);
});

test('Legend counts its stars in one place; a season reset stays short', () => {
  const [beat] = rankBeats(getRankFromRp(600 * 200), getRankFromRp(600 * 201));
  assert.deepEqual([beat.kind, beat.slot], ['star+', 0]);
  assert.ok(kinds(600 * 200, 600 * 60).length <= 9);
});
