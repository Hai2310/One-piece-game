import { FIGHTER_CATALOG } from '../../shared/economyCatalog.ts';
import { computeMasteryGain, type HeroMasteryRecord } from '../../shared/heroMastery.ts';
import type { ServerUserAccount } from './store.ts';

export function isKnownHeroId(heroId: string): boolean {
  return Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, heroId);
}

/**
 * Counts one finished online match toward the mastery of the hero that was played and returns the points gained.
 * The same match never counts twice. The caller schedules the save.
 */
export function grantHeroMastery(
  user: ServerUserAccount,
  match: { matchId: string; heroId: string; didWin: boolean; isMvp?: boolean; isPve?: boolean }
): number {
  if (!isKnownHeroId(match.heroId)) return 0;
  const mastery = (user.heroMastery ??= {});
  const record = (mastery[match.heroId] ??= { points: 0, matches: 0, wins: 0 });
  if (record.lastMatchId === match.matchId) return 0;
  const gain = computeMasteryGain(match);
  record.points += gain;
  record.matches += 1;
  if (match.didWin) record.wins += 1;
  record.lastMatchId = match.matchId;
  return gain;
}

/** The part of the save that goes to a browser. */
export function publicHeroMastery(
  user: ServerUserAccount
): Record<string, Pick<HeroMasteryRecord, 'points' | 'matches' | 'wins'>> {
  const out: Record<string, Pick<HeroMasteryRecord, 'points' | 'matches' | 'wins'>> = {};
  for (const [heroId, { points, matches, wins }] of Object.entries(user.heroMastery ?? {})) {
    out[heroId] = { points, matches, wins };
  }
  return out;
}
