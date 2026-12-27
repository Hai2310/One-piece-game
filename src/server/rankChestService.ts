import { openStarChests, rankChests, rankChestsReady, rankMatchPlayed, type RankChestRecord } from '../../shared/rankChests.ts';
import { normalizeRankedRp } from '../../shared/rankedLadder.ts';
import { changeAccount } from './seaService.ts';
import type { ServerUserAccount } from './store.ts';

const bestRp = (user: ServerUserAccount) => Math.max(0, ...Object.values(normalizeRankedRp(user.rankedRp)));

export const publicRankChests = (user: ServerUserAccount, now = Date.now()): RankChestRecord => rankChests(user.rankChests, bestRp(user), now);

/** Called with every settled ranked match, after the points changed. */
export function noteRankedMatch(user: ServerUserAccount, now = Date.now()) {
  user.rankChests = rankMatchPlayed(user.rankChests, bestRp(user), now);
}

/** Opens every star chest that is reached and every month chest that waits. */
export function claimRankChests(uid: string) {
  return changeAccount(uid, (user, pay) => {
    const state = publicRankChests(user);
    const { count, gold, diamonds } = rankChestsReady(state);
    if (!count) throw new Error('Chưa có rương hạng nào để mở.');
    const stars = openStarChests(state).map((m) => m.id);
    const months = state.due.map((d) => d.month);
    // `best` and `month` stay what the last match made them, so an ended month is not paid twice.
    const last = user.rankChests;
    user.rankChests = { ...state, month: last?.month === state.month ? state.month : '', due: [], claimed: [...state.claimed, ...stars] };
    pay({ gold, diamonds }, `RANK_CHESTS:${[...stars, ...months].join(',')}`, `rank_${[...stars, ...months].join('_')}`);
    return { rewards: [{ gold, diamonds }] };
  });
}
