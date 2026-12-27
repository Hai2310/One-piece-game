import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { rankChests, rankChestsReady, rankMatchPlayed, rankMonth, rankMonthEnd } from '../../shared/rankChests.ts';
import { RANKED_TIERS, RANK_STAR_MILESTONES, RP_PER_STAR } from '../../shared/rankedLadder.ts';

// Before the store is loaded: these tests must never see the real accounts.
process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-chest-test-'));
const { liveOpsStore } = await import('./store.ts');
const { claimRankChests, noteRankedMatch, publicRankChests } = await import('./rankChestService.ts');

const dec = Date.parse('2026-12-20T12:00:00Z');
const jan = Date.parse('2027-01-02T12:00:00Z');

test('the month is the month in Vietnam', () => {
  assert.equal(rankMonth(Date.parse('2026-12-31T16:59:00Z')), '2026-12');
  assert.equal(rankMonth(Date.parse('2026-12-31T17:00:00Z')), '2027-01');
  assert.equal(new Date(rankMonthEnd(dec)).toISOString(), '2026-12-31T17:00:00.000Z');
});

test('star chests open once, from the best rank ever', () => {
  const rp = 6 * RP_PER_STAR;
  const first = rankChests(undefined, rp, dec);
  assert.deepEqual(rankChestsReady(first), { count: 1, gold: RANK_STAR_MILESTONES[0].rewardGold, diamonds: RANK_STAR_MILESTONES[0].rewardDiamonds });
  // the points fall again: the chest stays open until it is taken
  assert.equal(rankChestsReady(rankChests(first, 0, dec)).count, 1);
  assert.equal(rankChestsReady({ ...first, claimed: [RANK_STAR_MILESTONES[0].id] }).count, 0);
});

test('a month pays for its best rank, only after it ended and only if a ranked match was played', () => {
  let r = rankMatchPlayed(undefined, 4 * RP_PER_STAR, dec);
  r = rankMatchPlayed(r, 2 * RP_PER_STAR, dec);
  assert.equal(r.best, 4 * RP_PER_STAR);
  assert.equal(rankChestsReady(rankChests(r, 0, dec)).count, 0);
  const after = rankChests(r, 0, jan);
  assert.deepEqual(rankChestsReady(after), { count: 1, gold: RANKED_TIERS[0].seasonRewardGold, diamonds: RANKED_TIERS[0].seasonRewardDiamonds });
  // the chest waits while new matches are played, and is not doubled
  const later = rankChests(rankMatchPlayed(r, 3 * RP_PER_STAR, jan), 0, jan);
  assert.equal(later.due.length, 1);
  assert.equal(rankChestsReady(rankChests(undefined, 0, jan)).count, 0);
});

test('the account is paid once for everything that waits', async () => {
  const user = liveOpsStore.createNewUser({
    uid: 'cap_00000000000c4e', username: 'Chest', email: 'chest@players.dev',
    passwordHash: 'x', passwordSalt: 'y', isGuest: false, ipHash: 'ip',
  });
  await assert.rejects(claimRankChests(user.uid), /Chưa có rương/);
  user.rankedRp = { ...user.rankedRp, RANKED_3V3: 7 * RP_PER_STAR } as typeof user.rankedRp;
  noteRankedMatch(user, Date.now() - 40 * 86_400_000);
  const had = { gold: user.gold, gems: user.diamonds };
  const { rewards } = await claimRankChests(user.uid);
  const month = RANKED_TIERS[0];
  const star = RANK_STAR_MILESTONES[0];
  assert.deepEqual(rewards, [{ gold: month.seasonRewardGold + star.rewardGold, diamonds: month.seasonRewardDiamonds + star.rewardDiamonds }]);
  assert.equal(user.gold, had.gold + rewards[0].gold!);
  assert.equal(user.diamonds, had.gems + rewards[0].diamonds!);
  await assert.rejects(claimRankChests(user.uid), /Chưa có rương/);
  assert.equal(publicRankChests(user).best, 0, 'no chest for a month without a match');
  noteRankedMatch(user);
  assert.equal(publicRankChests(user).best, 7 * RP_PER_STAR);
  assert.equal(rankChestsReady(publicRankChests(user)).count, 0);
});
