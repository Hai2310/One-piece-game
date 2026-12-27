/**
 * Hero mastery ("Thông Thạo"): points a player earns with one hero by playing online matches.
 * It has no effect on combat. Not to be mixed up with `masteryLevels` ("Tinh Luyện"), the 0-10 upgrade
 * bought with gold or diamonds, which does.
 *
 * Ten tiers. The first nine have six steps each, VI up to I like the ranks, and every tier asks for more points per step than the
 * one before. The last one, "Vô Song", has no end: it counts stars. A step that was reached is never lost.
 *
 * Saved per hero in `ServerUserAccount.heroMastery`; the server is the only one that writes it, at the end of a match.
 */

export interface HeroMasteryRecord {
  points: number;
  matches: number;
  wins: number;
  /** Last match that was counted, so one match never counts twice. Not sent to clients. */
  lastMatchId?: string;
}

export const MASTERY_WIN_POINTS = 100;
export const MASTERY_LOSS_POINTS = 40;
export const MASTERY_MVP_POINTS = 25;
/** Without a human player on the other side (bots, a boss) a match gives half the points. */
export const MASTERY_PVE_FACTOR = 0.5;

export const MASTERY_STEP_LABELS = ['VI', 'V', 'IV', 'III', 'II', 'I'] as const;
export const MASTERY_STEPS_PER_TIER = MASTERY_STEP_LABELS.length;

export interface HeroMasteryTierDef {
  /** 0..9 */
  tier: number;
  nameVi: string;
  nameEn: string;
  accentHex: string;
  /** Points at which the tier begins */
  minPoints: number;
  /** Points for one step; in the last tier for one star */
  stepPoints: number;
}

const TIER_ROWS: ReadonlyArray<readonly [vi: string, en: string, accent: string, stepPoints: number]> = [
  ['Tập Sự', 'Novice', '#a3b1c6', 50],
  ['Thủy Thủ', 'Sailor', '#e08a45', 110],
  ['Hoa Tiêu', 'Navigator', '#2dd4bf', 200],
  ['Thuyền Phó', 'First Mate', '#5aa2ff', 340],
  ['Thuyền Trưởng', 'Captain', '#ff4d5e', 520],
  ['Thủ Lĩnh Hạm Đội', 'Fleet Commander', '#34e29a', 780],
  ['Bá Chủ', 'Overlord', '#b978ff', 1_200],
  ['Chiến Thần', 'War God', '#ff7a2e', 1_800],
  ['Truyền Kỳ', 'Mythic', '#ff72cf', 3_000],
  ['Vô Song', 'Peerless', '#ffdf7e', 2_500],
];

export const HERO_MASTERY_TIERS: readonly HeroMasteryTierDef[] = (() => {
  let minPoints = 0;
  return TIER_ROWS.map(([nameVi, nameEn, accentHex, stepPoints], tier) => {
    const def = { tier, nameVi, nameEn, accentHex, minPoints, stepPoints };
    minPoints += stepPoints * MASTERY_STEPS_PER_TIER;
    return def;
  });
})();

export const TOP_MASTERY_TIER = HERO_MASTERY_TIERS.length - 1;
/** Points at which "Vô Song" begins. */
export const PEERLESS_MIN_POINTS = HERO_MASTERY_TIERS[TOP_MASTERY_TIER].minPoints;
/** Stars of "Vô Song" at which its crest takes on the next look. */
export const PEERLESS_LOOK_STARS = [0, 3, 7, 12, 20, 30] as const;
/** Crest pictures: tier x 6 + step. */
export const MASTERY_LOOK_COUNT = HERO_MASTERY_TIERS.length * MASTERY_STEPS_PER_TIER;

export interface HeroMasteryState extends Omit<HeroMasteryTierDef, 'minPoints' | 'stepPoints'> {
  points: number;
  /** 0 = VI ... 5 = I; in the last tier the look its stars have reached */
  step: number;
  /** "VI" ... "I", empty in the last tier */
  stepLabel: string;
  /** Stars of the last tier, 0 before it */
  stars: number;
  /** Steps climbed since the start: 0 = Tập Sự VI, 53 = Truyền Kỳ I, 54 = Vô Song, one more for every star */
  level: number;
  /** Crest picture, 0..59 */
  look: number;
  /** Points at which this step began and the next one begins (there always is a next one) */
  stepStart: number;
  nextPoints: number;
  progressPct: number;
}

export function getHeroMasteryState(rawPoints: number | undefined | null): HeroMasteryState {
  const points = Math.max(0, Math.floor(Number(rawPoints) || 0));
  let tier = TOP_MASTERY_TIER;
  while (points < HERO_MASTERY_TIERS[tier].minPoints) tier--;
  const { minPoints, stepPoints, ...def } = HERO_MASTERY_TIERS[tier];
  const climbed = Math.floor((points - minPoints) / stepPoints);
  const top = tier === TOP_MASTERY_TIER;
  let step = climbed;
  if (top) {
    step = 0;
    while (step + 1 < PEERLESS_LOOK_STARS.length && climbed >= PEERLESS_LOOK_STARS[step + 1]) step++;
  }
  const stepStart = minPoints + climbed * stepPoints;
  return {
    ...def,
    points,
    step,
    stepLabel: top ? '' : MASTERY_STEP_LABELS[step],
    stars: top ? climbed : 0,
    level: tier * MASTERY_STEPS_PER_TIER + climbed,
    look: tier * MASTERY_STEPS_PER_TIER + step,
    stepStart,
    nextPoints: stepStart + stepPoints,
    progressPct: Math.floor(((points - stepStart) / stepPoints) * 100),
  };
}

/** Points at which a level of getHeroMasteryState() begins. */
export function masteryLevelStart(level: number): number {
  const at = Math.max(0, Math.floor(level));
  const { tier, minPoints, stepPoints } = HERO_MASTERY_TIERS[Math.min(TOP_MASTERY_TIER, Math.floor(at / MASTERY_STEPS_PER_TIER))];
  return minPoints + (at - tier * MASTERY_STEPS_PER_TIER) * stepPoints;
}

/** "Thuyền Trưởng III" / "Captain III"; in the last tier "Vô Song" and its stars: "Vô Song 12★". */
export function getMasteryName(state: Pick<HeroMasteryState, 'nameVi' | 'nameEn' | 'stepLabel' | 'stars'>, lang: 'vi' | 'en' = 'vi'): string {
  const name = lang === 'en' ? state.nameEn : state.nameVi;
  return state.stepLabel ? `${name} ${state.stepLabel}` : state.stars ? `${name} ${state.stars}★` : name;
}

/** Points for one finished match. */
export function computeMasteryGain(match: {
  didWin: boolean;
  isMvp?: boolean;
  isPve?: boolean;
}): number {
  const base =
    (match.didWin ? MASTERY_WIN_POINTS : MASTERY_LOSS_POINTS) + (match.isMvp ? MASTERY_MVP_POINTS : 0);
  return Math.round(base * (match.isPve ? MASTERY_PVE_FACTOR : 1));
}

/** Cleans what was read from disk: known heroes only, whole numbers, never more wins than matches. */
export function sanitizeHeroMastery(
  raw: unknown,
  isKnownHero: (heroId: string) => boolean
): Record<string, HeroMasteryRecord> {
  const out: Record<string, HeroMasteryRecord> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const whole = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  for (const [heroId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isKnownHero(heroId) || !value || typeof value !== 'object') continue;
    const rec = value as Partial<HeroMasteryRecord>;
    const points = whole(rec.points);
    const matches = whole(rec.matches);
    if (points <= 0 && matches <= 0) continue;
    out[heroId] = { points, matches, wins: Math.min(matches, whole(rec.wins)) };
    if (typeof rec.lastMatchId === 'string') out[heroId].lastMatchId = rec.lastMatchId.slice(0, 80);
  }
  return out;
}
