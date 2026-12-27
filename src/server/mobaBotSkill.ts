// Pure (sim-free, deterministic) model for ranked 5v5 bots: skill per rank tier, team roles, public bot names.
// Everything takes an explicit seed / rng so tests and headless benches are reproducible.
import { RP_PER_TIER } from '../../shared/rankedLadder.ts';
import { BOUNTY_RANK_TIERS, calculateBountyRankTier } from '../../shared/combatConstants.ts';
import { MASTERY_STEPS_PER_TIER, TOP_MASTERY_TIER, masteryLevelStart } from '../../shared/heroMastery.ts';
import { HERO_ROLE_BY_FIGHTER, type HeroRole } from '../../shared/heroRoles.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';

// ---------------------------------------------------------------- rng
export type Rng = () => number;

export function hashSeed(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32: tiny, fast, fully deterministic. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- skill by rank
/** Divisions per rank tier (I weakest .. III strongest), so every rank step has its own skill. */
export const BOT_DIVISIONS_PER_TIER = 3;
/** Skill level == rank step: tierIndex * 3 + (division - 1). 0 = Rookie I .. 17 = Pirate King III. */
export const BOT_SKILL_LEVEL_COUNT = BOUNTY_RANK_TIERS.length * BOT_DIVISIONS_PER_TIER;

// Two ladder divisions per AI step. Legend stars stay at the highest difficulty.
export function botLevelForRankedRp(rp:number):number {
  return clampBotLevel(Number.isFinite(rp) ? Math.floor(Math.max(0,rp)*BOT_DIVISIONS_PER_TIER/RP_PER_TIER) : 0);
}

export interface BotSkill {
  level: number;
  tier: string;
  /** 1..3 inside the tier (higher = stronger). */
  division: number;
  /** Delay before reacting to a newly seen enemy / new situation (ms). */
  reactionMinMs: number;
  reactionMaxMs: number;
  /** Probability that a skill/ultimate cast misses (aim error) even when in range. */
  skillWhiffChance: number;
  /** Probability to sidestep an incoming cast successfully (also makes bot-vs-bot casts miss). */
  dodgeChance: number;
  /** 0..1: chance to hold the ultimate for a kill / team fight instead of wasting it. */
  ultSmartness: number;
  /** 0..1: chance to keep skills for heroes/epic monsters instead of spending them on minions. */
  skillDiscipline: number;
  /** 0..1: chance to take a killable minion / wait until it is killable. */
  lastHitRate: number;
  /** 0..1: notices and contests Sea King / Kraken, buffs, towers. */
  objectiveAwareness: number;
  /** 0..1: junglers pick off low-hp enemies instead of only farming. */
  gankAwareness: number;
  /** 0..1: disengages when outnumbered instead of fighting to the death. */
  threatAwareness: number;
  /** hp fraction below which the bot breaks off and goes home. */
  retreatHpFrac: number;
  /** hp fraction at which a safe bot recalls. */
  recallHpFrac: number;
  /** 0..1: quality of purchases (1 = best affordable item each time). */
  itemQuality: number;
  /** 0..1: probability of hiding in a bush to ambush. */
  bushPlay: number;
  /** Per-second probability of a blunder (stare, wander, wasted cast). */
  mistakeRatePerSec: number;
  /** Heading noise amplitude while walking (radians). */
  steeringNoiseRad: number;
  /** Per-second probability to hesitate (stop briefly) while walking. */
  hesitationPerSec: number;
  /** Multiplier on the stagger between two actions (slower hands at low rank). */
  actionStaggerMult: number;
}

interface SkillRow {
  react: [number, number];
  whiff: number;
  dodge: number;
  ult: number;
  disc: number;
  lastHit: number;
  obj: number;
  gank: number;
  threat: number;
  retreat: number;
  recall: number;
  item: number;
  bush: number;
  mistake: number;
  noise: number;
  hesitate: number;
  stagger: number;
}

const SKILL_TABLE: readonly SkillRow[] = [
  // Rookie: slow, sloppy
  { react: [450, 600], whiff: 0.42, dodge: 0.05, ult: 0.05, disc: 0.0, lastHit: 0.25, obj: 0.1, gank: 0.05, threat: 0.0, retreat: 0.15, recall: 0.3, item: 0.1, bush: 0.0, mistake: 0.22, noise: 0.3, hesitate: 0.3, stagger: 1.5 },
  // Rising Star
  { react: [370, 520], whiff: 0.33, dodge: 0.12, ult: 0.2, disc: 0.15, lastHit: 0.4, obj: 0.25, gank: 0.2, threat: 0.15, retreat: 0.2, recall: 0.35, item: 0.3, bush: 0.1, mistake: 0.16, noise: 0.26, hesitate: 0.24, stagger: 1.35 },
  // Supernova
  { react: [300, 440], whiff: 0.25, dodge: 0.22, ult: 0.4, disc: 0.35, lastHit: 0.55, obj: 0.45, gank: 0.4, threat: 0.35, retreat: 0.25, recall: 0.4, item: 0.5, bush: 0.25, mistake: 0.11, noise: 0.2, hesitate: 0.18, stagger: 1.2 },
  // Fifth Emperor
  { react: [240, 350], whiff: 0.17, dodge: 0.34, ult: 0.6, disc: 0.55, lastHit: 0.7, obj: 0.65, gank: 0.6, threat: 0.6, retreat: 0.3, recall: 0.42, item: 0.7, bush: 0.45, mistake: 0.07, noise: 0.15, hesitate: 0.12, stagger: 1.08 },
  // Emperor
  { react: [185, 280], whiff: 0.1, dodge: 0.46, ult: 0.8, disc: 0.75, lastHit: 0.82, obj: 0.82, gank: 0.8, threat: 0.8, retreat: 0.34, recall: 0.45, item: 0.85, bush: 0.65, mistake: 0.04, noise: 0.1, hesitate: 0.08, stagger: 1.0 },
  // Pirate King: sharp but never perfect
  { react: [150, 225], whiff: 0.06, dodge: 0.58, ult: 0.92, disc: 0.9, lastHit: 0.9, obj: 0.93, gank: 0.9, threat: 0.9, retreat: 0.37, recall: 0.48, item: 0.95, bush: 0.8, mistake: 0.02, noise: 0.07, hesitate: 0.05, stagger: 0.95 },
];

export function clampBotLevel(level: number): number {
  if (!Number.isFinite(level)) return botLevelForTier('SUPERNOVA');
  return Math.max(0, Math.min(BOT_SKILL_LEVEL_COUNT - 1, Math.round(level)));
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Interpolated row between two neighbouring tier rows: every rank step is strictly stronger than the last. */
/** Virtual row one tier above Pirate King: only approached (never reached) by Pirate King II/III. */
const BEYOND_TOP_ROW: SkillRow = { react: [130, 195], whiff: 0.04, dodge: 0.64, ult: 0.96, disc: 0.95, lastHit: 0.94, obj: 0.97, gank: 0.95, threat: 0.95, retreat: 0.39, recall: 0.5, item: 0.98, bush: 0.88, mistake: 0.012, noise: 0.05, hesitate: 0.035, stagger: 0.92 };

function rowAt(step: number): SkillRow {
  const pos = step / BOT_DIVISIONS_PER_TIER;
  const lo = Math.floor(pos);
  const t = pos - lo;
  const a = SKILL_TABLE[lo];
  const b = SKILL_TABLE[lo + 1] ?? BEYOND_TOP_ROW;
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(a) as Array<keyof SkillRow>) {
    const av = a[k];
    const bv = b[k];
    out[k] = Array.isArray(av) ? [lerp(av[0], (bv as [number, number])[0], t), lerp(av[1], (bv as [number, number])[1], t)] : lerp(av as number, bv as number, t);
  }
  return out as unknown as SkillRow;
}

export function botTierIndex(level: number): number {
  return Math.floor(clampBotLevel(level) / BOT_DIVISIONS_PER_TIER);
}

export function botDivision(level: number): number {
  return (clampBotLevel(level) % BOT_DIVISIONS_PER_TIER) + 1;
}

const ROMAN = ['I', 'II', 'III'];
/** e.g. "SUPERNOVA II". */
export function botRankLabel(level: number): string {
  return `${BOUNTY_RANK_TIERS[botTierIndex(level)].id} ${ROMAN[botDivision(level) - 1]}`;
}

export function getBotSkill(level: number): BotSkill {
  const lv = clampBotLevel(level);
  const r = rowAt(lv);
  return {
    level: lv,
    tier: BOUNTY_RANK_TIERS[botTierIndex(lv)].id,
    division: botDivision(lv),
    reactionMinMs: r.react[0],
    reactionMaxMs: r.react[1],
    skillWhiffChance: r.whiff,
    dodgeChance: r.dodge,
    ultSmartness: r.ult,
    skillDiscipline: r.disc,
    lastHitRate: r.lastHit,
    objectiveAwareness: r.obj,
    gankAwareness: r.gank,
    threatAwareness: r.threat,
    retreatHpFrac: r.retreat,
    recallHpFrac: r.recall,
    itemQuality: r.item,
    bushPlay: r.bush,
    mistakeRatePerSec: r.mistake,
    steeringNoiseRad: r.noise,
    hesitationPerSec: r.hesitate,
    actionStaggerMult: r.stagger,
  };
}

/** Middle division (II) of a rank tier id (legacy aliases WARLORD/COMMANDER map like the game does). */
export function botLevelForTier(tier: string): number {
  let idx = BOUNTY_RANK_TIERS.findIndex((t) => t.id === tier);
  if (tier === 'WARLORD') idx = 2;
  else if (tier === 'COMMANDER') idx = 3;
  if (idx < 0) idx = 0;
  return idx * BOT_DIVISIONS_PER_TIER + 1;
}

function tierBounds(idx: number): { lo: number; hi: number } {
  const t = BOUNTY_RANK_TIERS[idx];
  const lo = Math.max(t.minBounty, 1_000_000);
  const hi = t.maxBounty ?? lo * 1.5;
  return { lo, hi: Math.max(hi, lo + 3) };
}

/** Rank step (tier + division I..III by position inside the tier's bounty range). */
export function botLevelForBounty(bountyElo: number): number {
  const idx = BOUNTY_RANK_TIERS.findIndex((t) => t.id === calculateBountyRankTier(bountyElo));
  const ti = idx >= 0 ? idx : bountyElo >= 3_000_000_000 ? 4 : 2;
  const { lo, hi } = tierBounds(ti);
  const frac = Math.max(0, Math.min(0.9999, (bountyElo - lo) / (hi - lo)));
  return ti * BOT_DIVISIONS_PER_TIER + Math.floor(frac * BOT_DIVISIONS_PER_TIER);
}

/** Level for a bot facing a player of `playerLevel`: same step 50%, +-1 step 25% each (clamped). */
export function pickBotLevelNear(playerLevel: number, rng: Rng): number {
  const base = clampBotLevel(playerLevel);
  const roll = rng();
  const delta = roll < 0.25 ? -1 : roll < 0.75 ? 0 : 1;
  return clampBotLevel(base + delta);
}

/** Middle bounty of a rank step's division, so a small jitter on bot bounty stays in the same division. */
export function botBountyForLevel(level: number): number {
  const lv = clampBotLevel(level);
  const ti = botTierIndex(lv);
  const { lo, hi } = tierBounds(ti);
  const w = (hi - lo) / BOT_DIVISIONS_PER_TIER;
  return Math.round(lo + w * (botDivision(lv) - 1 + 0.5));
}

/**
 * What the card of a bot shows on the 5v5 entry screen: a rank whose play it really has (botLevelForRankedRp gives its
 * level back) and a mastery that goes with it. The same bot always gets the same card; it is never saved or listed.
 */
export function botStanding(uid: string, level: number): { rankRp: number; masteryPoints: number } {
  const lv = clampBotLevel(level);
  const rng = createRng(hashSeed(`${uid}:standing`));
  const rankRp = Math.floor(((lv + rng()) * RP_PER_TIER) / BOT_DIVISIONS_PER_TIER);
  const top = TOP_MASTERY_TIER * MASTERY_STEPS_PER_TIER;
  const climbed = (lv / (BOT_SKILL_LEVEL_COUNT - 1)) * top + (rng() - 0.5) * 2 * MASTERY_STEPS_PER_TIER;
  return { rankRp, masteryPoints: masteryLevelStart(Math.round(climbed)) };
}

// ---------------------------------------------------------------- roles
export type BotRole = 'top' | 'mid' | 'bot' | 'jungle' | 'roam';
export type BotLane = 'top' | 'mid' | 'bot';

const JUNGLE_SCORE: Record<HeroRole, number> = {
  ASSASSIN: 3,
  FIGHTER: 2.2,
  TANK: 1,
  MAGE: 0.6,
  SUPPORT: 0.2,
  MARKSMAN: 0,
};
const LANE_PREF: Record<HeroRole, BotLane[]> = {
  MARKSMAN: ['bot', 'mid', 'top'],
  MAGE: ['mid', 'top', 'bot'],
  FIGHTER: ['top', 'mid', 'bot'],
  ASSASSIN: ['mid', 'top', 'bot'],
  TANK: ['top', 'bot', 'mid'],
  SUPPORT: ['bot', 'mid', 'top'],
};
const LANE_ORDER: Record<HeroRole, number> = {
  MARKSMAN: 0,
  MAGE: 1,
  FIGHTER: 2,
  ASSASSIN: 3,
  TANK: 4,
  SUPPORT: 5,
};

export interface RoleMember {
  uid: string;
  fighterId: string;
  junglePriority?: number;
  /** The lane this member asked for in the draft. */
  wish?: BotRole;
}

export function heroRoleOf(fighterId: string): HeroRole {
  return HERO_ROLE_BY_FIGHTER[fighterId as FighterId] ?? 'FIGHTER';
}

/**
 * One jungler per team (assassin/fighter first), a roamer for tank/support when there are 3+ players,
 * and distinct lanes for everyone else (marksman bot, mage mid, fighter top). Pure + order independent.
 */
export function assignTeamRoles(members: readonly RoleMember[]): Map<string, BotRole> {
  const out = new Map<string, BotRole>();
  const list = [...members].sort((a, b) => (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
  if (list.length === 0) return out;
  const tie = (m: RoleMember) => (hashSeed(m.uid) % 1000) / 1_000_000;

  // Who asked for a lane goes there; the others share what is left.
  const wished = new Set<BotRole>();
  for (const m of list) {
    if (!m.wish || wished.has(m.wish)) continue;
    wished.add(m.wish);
    out.set(m.uid, m.wish);
  }
  const free = list.filter((m) => !out.has(m.uid));

  let jungler: RoleMember | null = null;
  if (list.length >= 2 && !wished.has('jungle')) {
    let best = -1;
    for (const m of free) {
      const s = (m.junglePriority ?? 0) + JUNGLE_SCORE[heroRoleOf(m.fighterId)] + tie(m);
      if (s > best) {
        best = s;
        jungler = m;
      }
    }
  }
  if (jungler) out.set(jungler.uid, 'jungle');

  const rest = free.filter((m) => m !== jungler);
  let roamer: RoleMember | null = null;
  if (list.length >= 3 && !wished.has('roam')) {
    roamer =
      rest.find((m) => {
        const r = heroRoleOf(m.fighterId);
        return r === 'SUPPORT' || r === 'TANK';
      }) ?? null;
    // Even a team without a support needs one flexible player, not two on mid.
    if (!roamer && rest.length >= 4) roamer = rest[rest.length - 1];
    if (roamer && rest.length < 2 && !wished.size) roamer = null;
  }
  if (roamer) out.set(roamer.uid, 'roam');

  const laners = rest
    .filter((m) => m !== roamer)
    .sort((a, b) => LANE_ORDER[heroRoleOf(a.fighterId)] - LANE_ORDER[heroRoleOf(b.fighterId)] || (a.uid < b.uid ? -1 : 1));
  const taken = new Set<BotRole>(wished);
  if (jungler) taken.add('jungle');
  if (roamer) taken.add('roam');
  for (const m of laners) {
    const prefs = LANE_PREF[heroRoleOf(m.fighterId)];
    const lane = prefs.find((l) => !taken.has(l)) ?? (wished.size ? (['roam', 'jungle'] as const).find((l) => !taken.has(l)) : undefined) ?? prefs[0];
    taken.add(lane);
    out.set(m.uid, lane);
  }
  return out;
}

// ---------------------------------------------------------------- public bot names
export const BOT_NAME_PREFIX = '[BOT] ';

/** Everyday handles, the way players here and abroad name themselves. No real or famous person. */
const GIVEN = [
  'an', 'anhkhoa', 'bao', 'baotram', 'binh', 'chau', 'cuong', 'dat', 'diep', 'duc', 'dung', 'duy', 'giang', 'ha', 'hieu', 'hoang', 'hung', 'huy', 'khang', 'khanh', 'khoi',
  'kien', 'lam', 'linh', 'loc', 'long', 'mai', 'minhquan', 'my', 'nam', 'ngan', 'ngoc', 'nhat', 'nhi', 'phat', 'phong', 'phuc', 'quang', 'quynh', 'son', 'tam', 'thanh', 'thao',
  'thinh', 'thu', 'tien', 'toan', 'trang', 'tri', 'trung', 'tuan', 'tung', 'vy', 'yen',
];
const NICK_VI = [
  'Bé Heo', 'Cá Mập Con', 'Mèo Lười', 'Gà Rán', 'Cơm Nắm', 'Trà Sữa', 'Bún Bò', 'Bánh Mì', 'Gấu Ngủ', 'Cua Đá', 'Vịt Bầu', 'Khoai Lang', 'Ốc Sên', 'Mực Nướng', 'Sứa Biển', 'Cáo Nhỏ',
  'Thỏ Đế', 'Rùa Bay', 'Xoài Non', 'Dưa Hấu', 'Bắp Rang', 'Kem Dừa', 'Mưa Đêm', 'Gió Lạ', 'Sóng Ngầm', 'Trùm Cuối', 'Sói Cô', 'Nắng Hạ', 'Mì Cay', 'Chanh Muối',
];
const NICK_EN = [
  'lazycat', 'noodle', 'kiro', 'nightowl', 'mochi', 'zenith', 'pixel', 'ryuka', 'ghosty', 'toast', 'vantaa', 'lumen', 'sora', 'tofu', 'echo', 'frosty', 'yuki', 'comet', 'raven', 'hazel',
  'onigiri', 'blitz', 'maple', 'nova', 'drift', 'koi', 'pudding', 'saber', 'tide', 'umbra', 'wisp', 'juno', 'cinder', 'peanut', 'orbit', 'rookie',
];
const SUFFIX_VI = ['', ' 2k', ' 99', ' VN', ' nè', ' :3', ' 7'];
export const BOT_NAME_MAX_LEN = 24;

/** Natural player-style handle, always prefixed with the public "[BOT] " label. */
export function generateBotName(rng: Rng): string {
  const one = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];
  const num = Math.floor(rng() * 1000);
  const year = 1 + Math.floor(rng() * 9);
  const two = String(num % 100).padStart(2, '0');
  let body: string;
  switch (Math.floor(rng() * 9)) {
    case 0: body = `${one(GIVEN)}2k${year}`; break;
    case 1: body = `${one(GIVEN)}.${one(GIVEN)}`; break;
    case 2: body = `${one(GIVEN)}_${one(NICK_EN)}`; break;
    case 3: body = `${one(NICK_VI)}${one(SUFFIX_VI)}`; break;
    case 4: body = `${one(NICK_EN)}${num}`; break;
    case 5: body = `${one(NICK_EN)}${one(['', '_', '.'])}${one(NICK_EN)}`; break;
    case 6: body = `${one(NICK_VI)} ${two}`; break;
    case 7: body = `x${one(NICK_EN)}x${two}`; break;
    default: body = `${one(GIVEN)}${one(['pro', 'gaming', 'cute', 'zz', 'ne', 'kun', 'tv'])}${two}`;
  }
  body = body.slice(0, BOT_NAME_MAX_LEN - BOT_NAME_PREFIX.length).trim();
  return `${BOT_NAME_PREFIX}${body.length < 4 ? body + two : body}`;
}

/** `count` distinct names derived from `seed` (never repeats inside one call or vs `taken`). */
export function generateUniqueBotNames(seed: number, count: number, taken?: ReadonlySet<string>): string[] {
  const rng = createRng(seed);
  const used = new Set<string>(taken ?? []);
  const names: string[] = [];
  let guard = 0;
  while (names.length < count) {
    let name = generateBotName(rng);
    if (used.has(name) && guard++ > 50) name = `${name.slice(0, BOT_NAME_MAX_LEN - 3)}${names.length}${guard % 10}`;
    if (used.has(name)) continue;
    used.add(name);
    names.push(name);
  }
  return names;
}

export function isPublicBotName(name: string): boolean {
  return name.startsWith(BOT_NAME_PREFIX);
}
