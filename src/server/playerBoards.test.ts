import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Before the store is loaded: these tests must never see the real accounts.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-boards-test-'));
process.env.GRANDLINE_DATA_DIR = dataDir;

const { liveOpsStore } = await import('./store.ts');
const { getPlayerProfileDossier, recordMatchHistoryForUser } = await import('./socialProfileService.ts');
const { serializeClientProfile, settleMatchForPlayer, toPublicSummary } = await import('./services.ts');
const { buildMasteryBoard, buildRankBoard, getRankBoard, getTopRankPlace, resetPlayerBoards } = await import(
  './playerBoards.ts'
);
const { RP_PER_STAR, TOP_RANK_MIN_STARS, TOP_RANK_SIZE } = await import('../../shared/rankedLadder.ts');
const { boardPlayerId } = await import('../../shared/leaderboards.ts');
const { HERO_MASTERY_TIERS, MASTERY_LOOK_COUNT, MASTERY_STEP_LABELS, getHeroMasteryState, getMasteryName, masteryLevelStart, sanitizeHeroMastery } =
  await import('../../shared/heroMastery.ts');

type Account = ReturnType<typeof liveOpsStore.createNewUser>;

let made = 0;
function account(username: string, patch: Partial<Account> = {}): Account {
  made += 1;
  const uid = patch.uid ?? `cap_${made.toString(16).padStart(14, '0')}`;
  const user = liveOpsStore.createNewUser({
    uid,
    username,
    email: `${username.toLowerCase()}@players.dev`,
    passwordHash: 'x',
    passwordSalt: 'y',
    isGuest: false,
    ipHash: 'ip',
  });
  // One fixed day for everybody, so nothing depends on how fast the test runs.
  return Object.assign(user, { createdAt: '2026-01-01T00:00:00.000Z' }, patch);
}

const stars = (count: number, extra = 0) => ({
  RANKED_1V1: 0,
  RANKED_1V1_TEAM_RELAY: 0,
  TREASURE_RUSH_2V2: 0,
  RANKED_3V3: count * RP_PER_STAR + extra,
});

function reset(): void {
  liveOpsStore.getSnapshot().users = {};
  resetPlayerBoards();
}

test('the rank board lists real players from the star bar up, best first', () => {
  reset();
  const users = [
    account('Below', { rankedRp: stars(TOP_RANK_MIN_STARS, -1) }),
    account('AtBar', { rankedRp: stars(TOP_RANK_MIN_STARS) }),
    account('Top', { rankedRp: { ...stars(3), RANKED_1V1: 200 * RP_PER_STAR } }),
    account('Middle', { rankedRp: stars(40) }),
  ];
  const { board, places } = buildRankBoard(users);
  assert.deepEqual(board.rows.map((row) => row.username), ['Top', 'Middle', 'AtBar']);
  assert.deepEqual(board.rows.map((row) => row.place), [1, 2, 3]);
  assert.equal(board.minStars, TOP_RANK_MIN_STARS);
  assert.equal(board.rows[0].mode, 'RANKED_1V1');
  assert.equal(board.rows[0].rp, 200 * RP_PER_STAR);
  assert.equal(places.get(users[3].uid)?.place, 2);
  assert.equal(places.has(users[0].uid), false);
});

test('only 50 places exist, and equal players always stand in the same order', () => {
  reset();
  const tied = Array.from({ length: 60 }, (_, i) =>
    account(`Tied${i}`, { rankedRp: stars(20), rankedWins: i === 41 ? 9 : 5, bountyElo: i === 17 ? 9e6 : 5e6 })
  );
  const first = buildRankBoard(tied);
  const again = buildRankBoard([...tied].reverse());
  assert.equal(first.board.rows.length, TOP_RANK_SIZE);
  assert.equal(first.places.size, TOP_RANK_SIZE);
  assert.deepEqual(first.board.rows, again.board.rows);
  assert.equal(first.board.rows[0].username, 'Tied41', 'more ranked wins first');
  assert.equal(first.board.rows[1].username, 'Tied17', 'then the higher bounty');
  assert.equal(new Set(first.board.rows.map((row) => row.place)).size, TOP_RANK_SIZE);
});

test('bots, seeded names, guests, admins and suspended accounts are never listed', () => {
  reset();
  const rich = { rankedRp: stars(150), heroMastery: { luffy: { points: 9000, matches: 90, wins: 90 } } };
  const users = [
    account('Player', { rankedRp: stars(10), heroMastery: { luffy: { points: 100, matches: 1, wins: 1 } } }),
    account('Robot', { ...rich, uid: 'bot_1234abcd' }),
    account('Legend', { ...rich, uid: 'legend_king_hell' }),
    account('Seeded', { ...rich, ipHash: 'seed' }),
    account('Admin', { ...rich, isAdmin: true }),
    account('Suspended', { ...rich, isSuspended: true }),
    account('Visitor', { ...rich, isGuest: true, email: undefined, passwordHash: undefined }),
  ];
  assert.deepEqual(buildRankBoard(users).board.rows.map((row) => row.username), ['Player']);
  assert.deepEqual(buildMasteryBoard(users, 'luffy').rows.map((row) => row.username), ['Player']);
});

test('board rows carry the listed fields and nothing private', () => {
  reset();
  const user = account('Secretive', {
    rankedRp: stars(12),
    firebaseUid: 'fb-secret',
    heroMastery: { zoro: { points: 500, matches: 6, wins: 4, lastMatchId: 'm-secret' } },
  });
  const rank = buildRankBoard([user]).board;
  const mastery = buildMasteryBoard([user], 'zoro');
  assert.deepEqual(Object.keys(rank.rows[0]).sort(), [
    'mode',
    'place',
    'playerId',
    'rankedWins',
    'rp',
    'showcaseFighterId',
    'username',
  ]);
  assert.deepEqual(Object.keys(mastery.rows[0]).sort(), [
    'matches',
    'place',
    'playerId',
    'points',
    'showcaseFighterId',
    'username',
    'wins',
  ]);
  const sent = JSON.stringify([rank, mastery]);
  for (const secret of [user.uid, 'secretive@', 'fb-secret', 'm-secret', user.referralCode, 'passwordHash']) {
    assert.ok(!sent.includes(secret), `the boards must not contain ${secret}`);
  }
  // The short id is enough to open the player's page.
  assert.equal(getPlayerProfileDossier(null, rank.rows[0].playerId)?.username, 'Secretive');
  const pirate = account('Second', { uid: 'pir_9f8e7d6c5b4a32' });
  assert.equal(boardPlayerId(pirate.uid), '#9F8E7D6C');
  assert.equal(getPlayerProfileDossier(null, boardPlayerId(pirate.uid))?.username, 'Second');
});

test('the place reaches the own profile, public summaries and profile pages', () => {
  reset();
  const top = account('Poseidon', { rankedRp: stars(90) });
  const low = account('Rookie', { rankedRp: stars(2), bountyElo: 900_000_000, wins: 60, matchesPlayed: 80 });
  assert.equal(getRankBoard().rows.length, 1);
  assert.deepEqual(getTopRankPlace(top.uid), { place: 1, mode: 'RANKED_3V3' });
  assert.deepEqual(serializeClientProfile(top).topRank, { place: 1, mode: 'RANKED_3V3' });
  assert.equal(toPublicSummary(top).topRank?.place, 1);
  assert.equal(toPublicSummary(low).topRank, null);
  assert.equal(getPlayerProfileDossier(null, top.uid)?.topRank?.place, 1);
  const page = getPlayerProfileDossier(null, low.uid);
  assert.equal(page?.topRank, null);
  assert.equal(page?.rankedRp, 2 * RP_PER_STAR, 'the saved rank, not one guessed from bounty and wins');
});

test('mastery is earned at the end of an online match, once per match, by result', () => {
  reset();
  const user = account('Swordsman');
  const match = {
    mode: 'RANKED_3V3',
    modeLabelVi: '',
    didWin: true,
    isMvp: false,
    heroId: 'zoro',
    opponentName: 'A',
    opponentHeroId: 'luffy',
    damageDealt: 10,
    maxCombo: 1,
    bountyDelta: 0,
  };
  const points = () => user.heroMastery?.zoro?.points ?? 0;
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm1' });
  assert.equal(points(), 100);
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm1' });
  assert.equal(points(), 100, 'the same match never counts twice');
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm2', didWin: false });
  assert.equal(points(), 140);
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm3', isMvp: true });
  assert.equal(points(), 265);
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm4', hasBots: true });
  assert.equal(points(), 315, 'half with bots');
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm5', mode: 'PVE_OFFLINE' });
  assert.equal(points(), 315, 'nothing for a result only the browser saw');
  recordMatchHistoryForUser(user.uid, { ...match, matchId: 'm6', heroId: 'nobody' });
  assert.deepEqual(Object.keys(user.heroMastery ?? {}), ['zoro']);
  assert.deepEqual(serializeClientProfile(user).heroMastery, { zoro: { points: 315, matches: 4, wins: 3 } });
  const board = buildMasteryBoard([user], 'zoro');
  assert.deepEqual(
    [board.rows[0].points, board.rows[0].matches, board.rows[0].wins],
    [315, 4, 3]
  );
  assert.equal(buildMasteryBoard([user], 'luffy').rows.length, 0);
});

test('the mastery ladder asks for more with every tier, leaves out no step and never ends', () => {
  assert.equal(HERO_MASTERY_TIERS.length, 10);
  HERO_MASTERY_TIERS.forEach((t, i) => {
    if (i === 0) return assert.equal(t.minPoints, 0);
    assert.equal(t.minPoints, HERO_MASTERY_TIERS[i - 1].minPoints + MASTERY_STEP_LABELS.length * HERO_MASTERY_TIERS[i - 1].stepPoints);
    if (i < 9) assert.ok(t.stepPoints > HERO_MASTERY_TIERS[i - 1].stepPoints);
  });
  const looks = new Set<number>();
  for (let level = 0; level <= 90; level++) {
    const start = masteryLevelStart(level);
    const now = getHeroMasteryState(start);
    assert.deepEqual([now.level, now.stepStart, now.nextPoints, now.progressPct], [level, start, masteryLevelStart(level + 1), 0]);
    if (level) assert.equal(getHeroMasteryState(start - 1).level, level - 1);
    assert.ok(now.look >= Math.max(0, ...looks), 'the crest never gets plainer');
    looks.add(now.look);
  }
  assert.equal(looks.size, MASTERY_LOOK_COUNT, 'every crest can be earned');
  const name = (level: number, lang: 'vi' | 'en' = 'vi') => getMasteryName(getHeroMasteryState(masteryLevelStart(level)), lang);
  assert.deepEqual([name(0), name(5), name(27), name(53), name(54), name(66)], ['Tập Sự VI', 'Tập Sự I', 'Thuyền Trưởng III', 'Truyền Kỳ I', 'Vô Song', 'Vô Song 12★']);
  assert.deepEqual([name(27, 'en'), name(66, 'en')], ['Captain III', 'Peerless 12★']);
  assert.equal(getHeroMasteryState(50).level, 1, 'one win against bots already is a step');
  assert.equal(getHeroMasteryState(undefined).level, 0);
  for (let look = 0; look < MASTERY_LOOK_COUNT; look++)
    assert.ok(fs.existsSync(`public/assets/mastery/look-${String(look).padStart(2, '0')}.webp`), `crest ${look}`);
});

test('saved mastery is cleaned on load', () => {
  const clean = sanitizeHeroMastery(
    {
      luffy: { points: 120.7, matches: 2, wins: 5 },
      zoro: { points: Number.NaN, matches: -3 },
      hacker: { points: 1e9 },
      sanji: 'text',
    },
    (id) => id !== 'hacker'
  );
  assert.deepEqual(clean, { luffy: { points: 120, matches: 2, wins: 2 } });
  assert.deepEqual(sanitizeHeroMastery([], () => true), {});
});

test('a match that is not ranked never moves stars, a ranked one does', async () => {
  reset();
  const user = account('Casual');
  const base = {
    roomCode: 'ROOM',
    uid: user.uid,
    mode: 'RANKED_3V3' as const,
    didWin: true,
    opponentBounty: 1_000_000,
    damageDealt: 100,
    maxCombo: 1,
  };
  const casual = await settleMatchForPlayer({ ...base, matchId: 'c1', ranked: false });
  assert.equal(user.rankedRp.RANKED_3V3, 0);
  assert.equal(user.rankedWins, 0);
  assert.equal(casual?.rankedRpDelta, undefined);
  assert.ok((casual?.goldEarned ?? 0) > 0, 'gold is still paid');
  const ranked = await settleMatchForPlayer({ ...base, matchId: 'r1', ranked: true });
  assert.equal(user.rankedRp.RANKED_3V3, 616);
  assert.equal(user.rankedWins, 1);
  assert.equal(ranked?.newRankedRp, 616);
});

test('profiles are saved next to the accounts, not in the real data folder', async () => {
  await liveOpsStore.runAtomic(() => undefined);
  for (let i = 0; i < 40 && !fs.existsSync(path.join(dataDir, 'social_profiles.json')); i++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(fs.existsSync(path.join(dataDir, 'social_profiles.json')));
});
