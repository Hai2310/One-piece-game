import { openRoadClaims } from '../../../shared/bountyRoad';
import { SPIN_RANKS, SPIN_WHEELS } from '../../../shared/heroSpin';
import { SEA_TRACK } from '../../../shared/seaEvents';
import type { ClientUserProfile } from '../../network/LiveOpsClient';

/** Gifts that wait to be collected: the week's track, the first mate, the comeback gift, the bounty road, the free spin. */
export function eventGiftsReady(profile: ClientUserProfile | null | undefined): { week: number; road: number; spin: number; total: number } {
  if (!profile || profile.isGuest) return { week: 0, road: 0, spin: 0, total: 0 };
  const sea = profile.sea;
  const week = sea
    ? SEA_TRACK.filter((s) => sea.earned >= s.at && !sea.claimed.includes(s.at)).length
      + (sea.mate === 'ready' ? 1 : 0) + (sea.comeback ? 1 : 0)
    : 0;
  const road = openRoadClaims(
    Math.max(profile.highestBounty ?? 0, profile.bountyElo ?? 0),
    profile.firstTopUpPackagesUsed,
    profile.claimedBountyRoad,
  ).length;
  const spins = profile.spins;
  const spin = spins ? (spins.free ? 1 : 0) + SPIN_RANKS.filter((r) => spins.points[r] >= SPIN_WHEELS[r].points).length : 0;
  return { week, road, spin, total: week + road + spin };
}
