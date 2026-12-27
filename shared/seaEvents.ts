import type { FighterId } from './economyCatalog';
import type { OnlineQueueMode } from './protocol';

/**
 * "Lịch Hải Trình": the event of the week. Everything here follows from the clock alone, so server, game and web
 * pages always tell the same story, and every end time shown to a player is the real one.
 */

const DAY = 86_400_000;
const WEEK = 7 * DAY;
/** Weeks turn on Monday 00:00 UTC, which is Monday 07:00 in Vietnam. */
const MONDAY = 4 * DAY;

export function seaWeek(nowMs = Date.now()): number {
  return Math.floor((nowMs - MONDAY) / WEEK);
}
export function seaWeekStart(week: number): number {
  return week * WEEK + MONDAY;
}
export function seaWeekEnd(week: number): number {
  return seaWeekStart(week + 1);
}

export type SeaThemeId = 'strawhats' | 'rift' | 'blades' | 'emperors' | 'marines' | 'duels';

export interface SeaTheme {
  id: SeaThemeId;
  nameVi: string;
  nameEn: string;
  /** What to do for double shells. */
  ruleVi: string;
  ruleEn: string;
  accent: string;
  /** Double shells for these modes … */
  modes?: readonly OnlineQueueMode[];
  /** … or with these heroes, in any online mode. */
  heroes?: readonly FighterId[];
  /** Three heroes per visit of the theme: free to play for the week and cheaper to keep. The first one leads the picture. */
  stars: readonly (readonly [FighterId, FighterId, FighterId])[];
  /** A keepsake from the shell shop of this week. */
  keepsake: string;
}

export const SEA_THEMES: readonly SeaTheme[] = [
  {
    id: 'strawhats',
    nameVi: 'Băng Mũ Rơm Ra Khơi',
    nameEn: 'Straw Hats Set Sail',
    ruleVi: 'Chọn một thành viên băng Mũ Rơm',
    ruleEn: 'Play as any Straw Hat',
    accent: '#fbbf24',
    heroes: [
      'luffy', 'luffy_post_ts', 'zoro', 'zoro_pre_ts', 'nami_storm', 'nami_pre_ts', 'usopp_snipe', 'usopp_sogeking',
      'sanji', 'sanji_pre_ts', 'chopper_monster', 'chopper_pre_ts', 'robin_bloom', 'robin_pre_ts', 'franky_cyborg',
      'franky_pre_ts', 'brook_soul', 'brook_pre_ts', 'jinbe_tide',
    ],
    stars: [
      ['luffy_post_ts', 'sanji', 'nami_storm'],
      ['zoro', 'robin_bloom', 'usopp_snipe'],
      ['jinbe_tide', 'chopper_monster', 'franky_cyborg'],
    ],
    keepsake: 'frame_nika_cloud',
  },
  {
    id: 'rift',
    nameVi: 'Đại Chiến 5v5',
    nameEn: 'The Great 5v5 War',
    ruleVi: 'Đánh trận 5v5 trực tuyến',
    ruleEn: 'Play online 5v5 matches',
    accent: '#22d3ee',
    modes: ['RANKED_3V3'],
    stars: [
      ['whitebeard_quake', 'jinbe_tide', 'boa_empress'],
      ['katakuri_mochi', 'marco_phoenix', 'franky_cyborg'],
      ['loki_elbaf', 'magellan_venom', 'robin_bloom'],
    ],
    keepsake: 'frame_elbaf_runes',
  },
  {
    id: 'blades',
    nameVi: 'Võ Hội Kiếm Sĩ',
    nameEn: 'Tournament of Blades',
    ruleVi: 'Chọn một kiếm sĩ',
    ruleEn: 'Play as any swordsman',
    accent: '#4ade80',
    heroes: [
      'zoro', 'zoro_pre_ts', 'brook_soul', 'brook_pre_ts', 'law_surgeon', 'shanks_crimson', 'roger_king',
      'rayleigh_dark', 'fujitora_gravity',
    ],
    stars: [
      ['shanks_crimson', 'zoro', 'brook_soul'],
      ['roger_king', 'law_surgeon', 'zoro_pre_ts'],
      ['rayleigh_dark', 'fujitora_gravity', 'brook_pre_ts'],
    ],
    keepsake: 'ko_conqueror_lightning',
  },
  {
    id: 'emperors',
    nameVi: 'Thách Thức Tứ Hoàng',
    nameEn: 'Challenge the Emperors',
    ruleVi: 'Săn Boss Tứ Hoàng, hoặc chọn một Tứ Hoàng',
    ruleEn: 'Hunt an Emperor boss, or play as an Emperor',
    accent: '#f97316',
    modes: ['COOP_BOSS_RAID'],
    heroes: ['kaido', 'bigmom_soul', 'shanks_crimson', 'blackbeard_dark', 'whitebeard_quake', 'luffy_post_ts'],
    stars: [
      ['kaido', 'luffy_post_ts', 'ace_flame'],
      ['shanks_crimson', 'bigmom_soul', 'marco_phoenix'],
      ['blackbeard_dark', 'whitebeard_quake', 'doflamingo_string'],
    ],
    keepsake: 'frame_yonko_crimson',
  },
  {
    id: 'marines',
    nameVi: 'Tổng Lực Hải Quân',
    nameEn: 'Marine Full Force',
    ruleVi: 'Chọn một tướng Hải Quân',
    ruleEn: 'Play as any Marine',
    accent: '#60a5fa',
    heroes: [
      'smoker_white', 'akainu_magma', 'aokiji_frost', 'kizaru_light', 'fujitora_gravity', 'garp_fist', 'sengoku_buddha',
    ],
    stars: [
      ['akainu_magma', 'garp_fist', 'smoker_white'],
      ['kizaru_light', 'fujitora_gravity', 'smoker_white'],
      ['aokiji_frost', 'sengoku_buddha', 'smoker_white'],
    ],
    keepsake: 'frame_marine_justice',
  },
  {
    id: 'duels',
    nameVi: 'Võ Đài Tay Đôi',
    nameEn: 'Duel Arena',
    ruleVi: 'Đấu 1v1, tiếp sức 3 tướng hoặc 2v2',
    ruleEn: 'Play 1v1, 3-hero relay or 2v2',
    accent: '#f472b6',
    modes: ['RANKED_1V1', 'RANKED_1V1_TEAM_RELAY', 'TREASURE_RUSH_2V2'],
    stars: [
      ['lucci_cp0', 'ace_flame', 'sanji_pre_ts'],
      ['katakuri_mochi', 'doflamingo_string', 'usopp_sogeking'],
      ['enel_god', 'law_surgeon', 'robin_pre_ts'],
    ],
    keepsake: 'ko_ice_age_shatter',
  },
];

/** The round of themes began in the week of Monday 28 December 2026. */
const FIRST_WEEK = seaWeek(Date.UTC(2026, 11, 28));
const mod = (a: number, n: number) => ((a % n) + n) % n;

export interface SeaEvent {
  week: number;
  theme: SeaTheme;
  stars: readonly [FighterId, FighterId, FighterId];
  startsAt: number;
  endsAt: number;
}

export function seaEventOfWeek(week: number): SeaEvent {
  const turn = week - FIRST_WEEK;
  const theme = SEA_THEMES[mod(turn, SEA_THEMES.length)];
  return {
    week,
    theme,
    stars: theme.stars[mod(Math.floor(turn / SEA_THEMES.length), theme.stars.length)],
    startsAt: seaWeekStart(week),
    endsAt: seaWeekEnd(week),
  };
}
export function currentSeaEvent(nowMs = Date.now()): SeaEvent {
  return seaEventOfWeek(seaWeek(nowMs));
}

/** Diamond price of a star hero, in percent off, until its week ends. */
export const STAR_DISCOUNT_PCT = 20;
export function isStarHero(id: string, nowMs = Date.now()): boolean {
  return (currentSeaEvent(nowMs).stars as readonly string[]).includes(id);
}

// ==================== HOURS WITH MORE IN THEM ====================

/** "Giờ Vàng", every day 19:00–22:00 in Vietnam: half as many shells again, and more people to play with. */
export const GOLDEN_HOURS_UTC = [12, 15] as const;
export function isGoldenHour(nowMs = Date.now()): boolean {
  const h = new Date(nowMs).getUTCHours();
  return h >= GOLDEN_HOURS_UTC[0] && h < GOLDEN_HOURS_UTC[1];
}
/** Start of the running golden hours, or of the next ones. */
export function goldenHours(nowMs = Date.now()): { from: number; to: number; on: boolean } {
  const day = Math.floor(nowMs / DAY) * DAY;
  let from = day + GOLDEN_HOURS_UTC[0] * 3_600_000;
  let to = day + GOLDEN_HOURS_UTC[1] * 3_600_000;
  if (nowMs >= to) {
    from += DAY;
    to += DAY;
  }
  return { from, to, on: nowMs >= from };
}

/** "Cuối Tuần Kho Báu": from Friday 18:00 in Vietnam until the week ends, online matches pay their gold twice. */
export function treasureWeekend(nowMs = Date.now()): { from: number; to: number; on: boolean } {
  const week = seaWeek(nowMs);
  const from = seaWeekStart(week) + 4 * DAY + 11 * 3_600_000;
  return { from, to: seaWeekEnd(week), on: nowMs >= from };
}

// ==================== STAR SHELLS ====================

export interface SeaMatch {
  /** Played against a server, found through the queue. Practice and private rooms are not. */
  online: boolean;
  mode: OnlineQueueMode;
  heroId?: FighterId;
  won: boolean;
  seconds: number;
}

export type ShellPart = 'match' | 'theme' | 'golden' | 'wind' | 'firstMatch' | 'firstWin' | 'task' | 'cap';

export const SHELL_DAILY_CAP = 900;
export const SHELL_PRACTICE_CAP = 60;
export const SHELL_FIRST_MATCH = 40;
export const SHELL_FIRST_WIN = 60;

export function fitsTheme(theme: SeaTheme, m: Pick<SeaMatch, 'mode' | 'heroId'>): boolean {
  return Boolean(theme.modes?.includes(m.mode) || (m.heroId && theme.heroes?.includes(m.heroId)));
}

/** Shells for the match itself. A match thrown away in the first moments is worth a quarter. */
export function matchShells(m: SeaMatch): number {
  if (!m.online) return m.won ? 8 : 4;
  const [win, loss, shortSec] =
    m.mode === 'RANKED_3V3' ? [45, 27, 240] : m.mode === 'COOP_BOSS_RAID' ? [36, 20, 45] : [30, 18, 45];
  const full = m.won ? win : loss;
  return m.seconds < shortSec ? Math.round(full / 4) : full;
}

// ==================== WEEKLY TRACK, TASKS, SHELL SHOP ====================

export interface SeaReward {
  gold?: number;
  diamonds?: number;
  passXp?: number;
  tickets?: number;
  cosmetic?: string;
}

/** Counts the shells earned during the week, whether they were spent or not. Free for everybody. */
export const SEA_TRACK: readonly ({ at: number } & SeaReward)[] = [
  { at: 60, gold: 600 },
  { at: 180, diamonds: 10 },
  { at: 350, gold: 1_500 },
  { at: 600, diamonds: 15, passXp: 300 },
  { at: 900, gold: 2_500 },
  { at: 1_250, diamonds: 25 },
  { at: 1_600, tickets: 1 },
];

export type SeaTaskId = 'theme' | 'star' | 'golden';
export const SEA_TASKS: readonly { id: SeaTaskId; goal: number; shells: number; vi: string; en: string }[] = [
  { id: 'theme', goal: 5, shells: 80, vi: 'Chơi 5 trận trực tuyến đúng chủ đề', en: 'Play 5 online matches that fit the theme' },
  { id: 'star', goal: 3, shells: 100, vi: 'Thắng 3 trận trực tuyến bằng tướng sao', en: 'Win 3 online matches with a star hero' },
  { id: 'golden', goal: 3, shells: 60, vi: 'Chơi 3 trận trực tuyến trong Giờ Vàng', en: 'Play 3 online matches in golden hours' },
];

export interface SeaOffer extends SeaReward {
  id: string;
  shells: number;
  /** How often per week. */
  limit: number;
}

export function seaOffers(event: SeaEvent): readonly SeaOffer[] {
  return [
    { id: 'keepsake', shells: 1_500, limit: 1, cosmetic: event.theme.keepsake },
    { id: 'ticket', shells: 2_400, limit: 1, tickets: 1 },
    { id: 'pass', shells: 150, limit: 4, passXp: 300 },
    { id: 'gems', shells: 160, limit: 3, diamonds: 10 },
    { id: 'gold', shells: 90, limit: 5, gold: 1_000 },
  ];
}

// ==================== GIFTS ====================

/** After the first finished match a new captain picks one of these heroes to keep. */
export const FIRST_MATES: readonly FighterId[] = ['nami_storm', 'usopp_snipe', 'franky_cyborg'];
/** For somebody who owns them all already. */
export const FIRST_MATE_GOLD = 3_000;

/** "Gió Thuận", for a captain who comes back after a week or more: a gift, and double shells for three days. */
export const COMEBACK = { awayDays: 7, gold: 2_000, diamonds: 20, windDays: 3 } as const;

// ==================== WHAT THE GAME SEES ====================

export interface SeaState {
  week: number;
  /** Shells to spend; they stay when the week ends. */
  shells: number;
  /** Shells earned this week: what the track counts. */
  earned: number;
  claimed: number[];
  bought: Record<string, number>;
  tasks: Partial<Record<SeaTaskId, number>>;
  /** Shells of today, against the daily cap. */
  today: number;
  firstMatchToday: boolean;
  firstWinToday: boolean;
  /** Set while the first-mate gift is waiting. */
  mate: 'locked' | 'ready' | 'done';
  comeback: boolean;
  /** Double shells until then. */
  windUntil: number;
}

export interface SeaGain {
  total: number;
  parts: { id: ShellPart; n: number }[];
  earned: number;
  shells: number;
  /** Tasks finished by this match. */
  tasks: SeaTaskId[];
}
