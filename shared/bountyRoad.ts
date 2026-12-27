/**
 * "Con Đường Truy Nã": rewards for the highest bounty an account ever reached. Everybody gets the free part;
 * the fund part opens with the pack "Quỹ Trưởng Thành" and pays for every step, also those reached before.
 */
export interface BountyRoadMilestone {
  id: string;
  bountyRequired: number;
  title: string;
  titleEn: string;
  arcBadge: string;
  arcBadgeEn: string;
  freeGold: number;
  freeDiamonds: number;
  fundDiamonds: number;
  accentHex: string;
}

const step = (
  id: string, millions: number, title: string, titleEn: string, arcBadge: string, arcBadgeEn: string,
  freeGold: number, freeDiamonds: number, fundDiamonds: number, accentHex: string,
): BountyRoadMilestone => ({
  id, bountyRequired: millions * 1_000_000, title, titleEn, arcBadge, arcBadgeEn, freeGold, freeDiamonds, fundDiamonds, accentHex,
});

export const BOUNTY_ROAD: readonly BountyRoadMilestone[] = [
  step('br_1m', 1, 'Khởi Hành Biển Đông', 'East Blue Departure', 'Làng Foosha', 'Foosha Village', 500, 10, 80, '#94a3b8'),
  step('br_10m', 10, 'Tiến Vào Đại Hải Trình', 'Entering the Grand Line', 'Reverse Mountain', 'Reverse Mountain', 850, 10, 120, '#38bdf8'),
  step('br_50m', 50, 'Đột Phá Enies Lobby', 'Enies Lobby Breakthrough', 'Water 7', 'Water 7', 1_200, 15, 180, '#22d3ee'),
  step('br_100m', 100, 'Siêu Tân Tinh Sabaody', 'Sabaody Supernova', 'Thế Hệ Tồi Tệ', 'Worst Generation', 1_800, 15, 260, '#10b981'),
  step('br_300m', 300, 'Thất Vũ Hải Đại Dương', 'Warlord of the Sea', 'Dressrosa', 'Dressrosa', 2_600, 20, 380, '#a855f7'),
  step('br_800m', 800, 'Tư Lệnh Hoàng Đế', 'Emperor Commander', 'Whole Cake', 'Whole Cake', 3_800, 20, 520, '#f97316'),
  step('br_1500m', 1_500, 'Ngũ Hoàng Tân Thế Giới', 'Fifth Emperor of the Sea', 'Onigashima', 'Onigashima', 5_500, 25, 780, '#ef4444'),
  step('br_3500m', 3_500, 'Vua Hải Tặc Tối Thượng', 'Supreme Pirate King', 'Laugh Tale', 'Laugh Tale', 9_000, 30, 1_200, '#fbbf24'),
];

export const GROWTH_FUND_PACK = 'pack_bounty_growth_fund';
/** Diamonds the fund pays in all, on top of what the pack gives at once. */
export const FUND_DIAMONDS = BOUNTY_ROAD.reduce((sum, m) => sum + m.fundDiamonds, 0);

export type RoadPart = 'free' | 'fund';

export function isFundOpen(packs: readonly string[] | undefined): boolean {
  return Boolean(packs?.includes(GROWTH_FUND_PACK));
}

/** Everything that can be collected now, oldest step first. `claimed` holds "id:part". */
export function openRoadClaims(
  highestBounty: number, packs: readonly string[] | undefined, claimed: readonly string[] | undefined,
): { milestone: BountyRoadMilestone; part: RoadPart }[] {
  const parts: RoadPart[] = isFundOpen(packs) ? ['free', 'fund'] : ['free'];
  return BOUNTY_ROAD.filter((m) => highestBounty >= m.bountyRequired).flatMap((milestone) =>
    parts.filter((part) => !claimed?.includes(`${milestone.id}:${part}`)).map((part) => ({ milestone, part })),
  );
}
