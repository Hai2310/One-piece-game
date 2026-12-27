/**
 * The two player boards: rank (its first 50 are "Hải Thần") and mastery per hero.
 * Only registered, active human accounts are listed. Both boards are rebuilt from the saved accounts at most
 * once per BOARD_TTL_MS, so any number of requests costs one pass over the accounts.
 */
import type { FighterId } from '../../shared/economyCatalog.ts';
import {
  MASTERY_BOARD_SIZE,
  boardPlayerId,
  type MasteryBoard,
  type RankBoard,
  type TopRankPlace,
} from '../../shared/leaderboards.ts';
import {
  RP_PER_STAR,
  TOP_RANK_MIN_STARS,
  TOP_RANK_SIZE,
  normalizeRankedRp,
  type RankedQueueMode,
} from '../../shared/rankedLadder.ts';
import { isRealHumanPlayerAccount, liveOpsStore, type ServerUserAccount } from './store.ts';

export const BOARD_TTL_MS = 10_000;

/** Order in which queues with the same RP are tried. */
const QUEUES: readonly RankedQueueMode[] = [
  'RANKED_3V3',
  'TREASURE_RUSH_2V2',
  'RANKED_1V1_TEAM_RELAY',
  'RANKED_1V1',
];

function isListed(user: ServerUserAccount | undefined): user is ServerUserAccount {
  return Boolean(user && !user.isSuspended && isRealHumanPlayerAccount(user));
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The last word between two players who are equal in everything a board counts: the older account goes first. */
function byAge(a: ServerUserAccount, b: ServerUserAccount): number {
  return compareText(a.createdAt ?? '', b.createdAt ?? '') || compareText(a.uid, b.uid);
}

/** Best saved rank of a player over all ranked queues. */
export function getBestRank(user: ServerUserAccount): { rp: number; mode: RankedQueueMode } {
  const saved = normalizeRankedRp(user.rankedRp);
  let mode = QUEUES[0];
  for (const queue of QUEUES) if (saved[queue] > saved[mode]) mode = queue;
  return { rp: saved[mode], mode };
}

export function buildRankBoard(users: Iterable<ServerUserAccount>): {
  board: RankBoard;
  places: Map<string, TopRankPlace>;
} {
  const entries: Array<{ user: ServerUserAccount; rp: number; mode: RankedQueueMode }> = [];
  for (const user of users) {
    const best = user ? getBestRank(user) : null;
    // The star bar first: it is cheap and leaves few accounts to look at closely.
    if (!best || best.rp < TOP_RANK_MIN_STARS * RP_PER_STAR || !isListed(user)) continue;
    entries.push({ user, ...best });
  }
  entries.sort(
    (a, b) =>
      b.rp - a.rp ||
      (b.user.rankedWins ?? 0) - (a.user.rankedWins ?? 0) ||
      b.user.bountyElo - a.user.bountyElo ||
      byAge(a.user, b.user)
  );
  const places = new Map<string, TopRankPlace>();
  const rows = entries.slice(0, TOP_RANK_SIZE).map(({ user, rp, mode }, index) => {
    places.set(user.uid, { place: index + 1, mode });
    return {
      place: index + 1,
      playerId: boardPlayerId(user.uid),
      username: user.username,
      showcaseFighterId: user.showcaseFighterId,
      rp,
      mode,
      rankedWins: user.rankedWins ?? 0,
    };
  });
  return {
    board: { updatedAt: new Date().toISOString(), minStars: TOP_RANK_MIN_STARS, rows },
    places,
  };
}

export function buildMasteryBoard(users: Iterable<ServerUserAccount>, heroId: FighterId): MasteryBoard {
  const entries: Array<{ user: ServerUserAccount; points: number; matches: number; wins: number }> = [];
  for (const user of users) {
    const record = user?.heroMastery?.[heroId];
    if (!record || record.points <= 0 || !isListed(user)) continue;
    entries.push({ user, points: record.points, matches: record.matches, wins: record.wins });
  }
  entries.sort(
    (a, b) => b.points - a.points || b.wins - a.wins || a.matches - b.matches || byAge(a.user, b.user)
  );
  return {
    updatedAt: new Date().toISOString(),
    heroId,
    rows: entries.slice(0, MASTERY_BOARD_SIZE).map(({ user, points, matches, wins }, index) => ({
      place: index + 1,
      playerId: boardPlayerId(user.uid),
      username: user.username,
      showcaseFighterId: user.showcaseFighterId,
      points,
      matches,
      wins,
    })),
  };
}

const isFresh = (at: number) => Math.abs(Date.now() - at) < BOARD_TTL_MS;

let rankCache: ({ at: number } & ReturnType<typeof buildRankBoard>) | null = null;
const masteryCache = new Map<FighterId, { at: number; board: MasteryBoard }>();

function currentRankBoard() {
  if (!rankCache || !isFresh(rankCache.at)) {
    rankCache = { at: Date.now(), ...buildRankBoard(Object.values(liveOpsStore.getSnapshot().users)) };
  }
  return rankCache;
}

export function getRankBoard(): RankBoard {
  return currentRankBoard().board;
}

/** Place of a player among the first 50, or null. */
export function getTopRankPlace(uid: string): TopRankPlace | null {
  return currentRankBoard().places.get(uid) ?? null;
}

export function getMasteryBoard(heroId: FighterId): MasteryBoard {
  const cached = masteryCache.get(heroId);
  if (cached && isFresh(cached.at)) return cached.board;
  const board = buildMasteryBoard(Object.values(liveOpsStore.getSnapshot().users), heroId);
  masteryCache.set(heroId, { at: Date.now(), board });
  return board;
}

/** For tests: forget the cached boards. */
export function resetPlayerBoards(): void {
  rankCache = null;
  masteryCache.clear();
}
