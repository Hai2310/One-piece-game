import { finished } from './mobaWorkshop.ts';
import type { FighterId } from './economyCatalog.ts';
import { MOBA_BUSH_SPECS, MOBA_ITEM_MAP, MOBA_MAP_CONFIG, towerClassOf } from './combatConstants.ts';
import { BUSH_BALANCE, REACTIVE_BUSH_CONFIGS, resolveReactiveBushAtPoint } from './bushConfig.ts';
import { islandDistance } from './bushLayout.ts';
import type {
  MatchSlot,
  MobaMinionType,
  MobaTowerNetTier,
} from './protocol.ts';

export interface QueuePartyMember {
  uid: string;
  bountyElo: number;
}

export interface QueuePartyEntry {
  partyId: string;
  members: QueuePartyMember[];
  queuedAtMs: number;
}

export interface Balanced10PlayerMatch {
  team1Parties: QueuePartyEntry[];
  team2Parties: QueuePartyEntry[];
  team1AvgElo: number;
  team2AvgElo: number;
  eloDiff: number;
  toleranceUsed: number;
}

function getPartyAvgElo(party: QueuePartyEntry): number {
  if (party.members.length === 0) return 1_000_000;
  let sum = 0;
  for (let i = 0; i < party.members.length; i++) {
    sum += party.members[i].bountyElo;
  }
  return sum / party.members.length;
}

function getTeamAvgElo(parties: QueuePartyEntry[]): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < parties.length; i++) {
    for (let j = 0; j < parties[i].members.length; j++) {
      sum += parties[i].members[j].bountyElo;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 1_000_000;
}

/** One bounded search per queue turn, preserving parties and the oldest-first attempt.
 * A cursor rotates through Elo neighbourhoods when a large sparse queue exhausts its budget. */
export function matchRankedBatch(entries: QueuePartyEntry[], nowMs: number, cursor = 0,
  limit = 32, budgetMs = 6): { matches: Balanced10PlayerMatch[]; cursor: number } {
  const matches: Balanced10PlayerMatch[] = [];
  if (entries.length < 2) return { matches, cursor: 0 };
  const seen = new Set<string>();
  const valid = entries.slice().sort((a,b) => a.queuedAtMs - b.queuedAtMs).filter(p => {
    if (!p.members.length || p.members.length > 5) return false;
    if (p.members.some((m,i) => seen.has(m.uid) || p.members.findIndex(x => x.uid === m.uid) !== i)) return false;
    for (const m of p.members) seen.add(m.uid);
    return true;
  });
  let remaining = seen.size;
  if (remaining < 10) return { matches, cursor: 0 };
  const used = new Set<QueuePartyEntry>();
  const take = (pool: QueuePartyEntry[]) => {
    const match = matchPool(pool, nowMs);
    if (!match) return false;
    matches.push(match);
    for (const p of match.team1Parties) used.add(p);
    for (const p of match.team2Parties) used.add(p);
    remaining -= 10;
    return true;
  };
  take(valid.slice(0, 11));
  if (remaining < 10 || matches.length >= limit || valid.length <= 11 && !matches.length) {
    return { matches, cursor: 0 };
  }
  const sorted = valid.filter(p => !used.has(p)).map(p => ({p, elo:getPartyAvgElo(p)}))
    .sort((a,b) => a.elo - b.elo);
  const deadline = performance.now() + budgetMs;
  const start = cursor < sorted.length - 1 ? cursor : 0;
  for (const [from,to] of [[start, sorted.length], [0, start]]) {
    let i = from;
    while (i < to && i < sorted.length - 1 && remaining >= 10 && matches.length < limit) {
      if (used.has(sorted[i].p)) { i++; continue; }
      const pool: QueuePartyEntry[] = [];
      for (let j = i; j < sorted.length && pool.length < 11; j++) {
        if (!used.has(sorted[j].p)) pool.push(sorted[j].p);
      }
      if (!take(pool)) i++;
      if (performance.now() >= deadline) return { matches, cursor: matches.length ? 0 : i };
    }
  }
  return { matches, cursor: 0 };
}

export function findBalanced10PlayerMatch(entries: QueuePartyEntry[], nowMs: number): Balanced10PlayerMatch | null {
  return matchRankedBatch(entries, nowMs, 0, 1, Infinity).matches[0] ?? null;
}

function matchPool(pool: QueuePartyEntry[], nowMs: number): Balanced10PlayerMatch | null {
  const teams: {parties: QueuePartyEntry[]; mask:number; avgElo:number; oldestMs:number}[] = [];
  const byMask: (typeof teams)[number][] = [];
  const parties: QueuePartyEntry[] = [];
  function build(start:number, remaining:number, mask:number, oldestMs:number) {
    if (!remaining) {
      const team = {parties:[...parties], mask, avgElo:getTeamAvgElo(parties), oldestMs};
      teams.push(team);
      byMask[mask] = team;
      return;
    }
    for (let i=start; i<pool.length; i++) {
      const p=pool[i];
      if (p.members.length>remaining) continue;
      parties.push(p);
      build(i+1, remaining-p.members.length, mask | (1<<i), Math.min(oldestMs,p.queuedAtMs));
      parties.pop();
    }
  }
  build(0,5,0,Infinity);
  let best: Balanced10PlayerMatch | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let a = 0; a < teams.length; a++) {
    const t1 = teams[a];
    const available = ((1 << pool.length) - 1) ^ t1.mask;
    for (let mask = available; mask > t1.mask; mask = (mask - 1) & available) {
      const t2 = byMask[mask];
      if (!t2) continue;
      const oldestQueuedMs = Math.min(t1.oldestMs, t2.oldestMs);
      const waitSec = Math.max(0, (nowMs - oldestQueuedMs) / 1000);
      const tolerance = Math.min(
        MOBA_MAP_CONFIG.eloMatchmaking.maxTolerance,
        MOBA_MAP_CONFIG.eloMatchmaking.baseTolerance +
          Math.floor(waitSec / MOBA_MAP_CONFIG.eloMatchmaking.expandIntervalSec) *
            MOBA_MAP_CONFIG.eloMatchmaking.expandStep
      );
      const diff = Math.abs(t1.avgElo - t2.avgElo);
      if (diff > tolerance) continue;

      // Prefer lowest ELO diff while giving priority to older waiting players
      const waitBonus = Math.min(80, waitSec * 0.4);
      const score = diff - waitBonus;
      if (score < bestScore) {
        bestScore = score;
        best = {
          team1Parties: t1.parties,
          team2Parties: t2.parties,
          team1AvgElo: Math.round(t1.avgElo),
          team2AvgElo: Math.round(t2.avgElo),
          eloDiff: Math.round(diff),
          toleranceUsed: tolerance,
        };
      }
    }
  }

  return best;
}

export interface TowerVulnerabilityInput {
  team: 1 | 2;
  tier: MobaTowerNetTier;
  alive: boolean;
}

/** The tower that has to fall first: the one in front of it in the same lane. */
const TOWER_GUARD: Partial<Record<MobaTowerNetTier, MobaTowerNetTier>> = {
  inner_top: 'outer_top',
  inner_mid: 'outer_mid',
  inner_bot: 'outer_bot',
  base_top: 'inner_top',
  base_mid: 'inner_mid',
  base_bot: 'inner_bot',
};

/**
 * Enforces MOBA lane progression rules:
 * - Outer towers are always targetable while alive.
 * - Inner towers need the outer tower of their lane down, base towers the inner one.
 * - The main building needs at least ONE base tower of its team down. A small field without base towers
 *   (the offline arena) falls back to its inner ones.
 */
export function isTowerVulnerable(
  tower: TowerVulnerabilityInput,
  allTowers: ReadonlyArray<TowerVulnerabilityInput>
): boolean {
  if (!tower.alive) return false;
  const guard = TOWER_GUARD[tower.tier];
  if (guard) {
    for (const t of allTowers) if (t.team === tower.team && t.tier === guard) return !t.alive;
    return true;
  }
  if (tower.tier !== 'nexus') return true;
  let hasBase = false;
  let innerDown = false;
  for (const t of allTowers) {
    if (t.team !== tower.team) continue;
    const kind = towerClassOf(t.tier);
    if (kind === 'base') {
      if (!t.alive) return true;
      hasBase = true;
    } else if (kind === 'inner' && !t.alive) innerDown = true;
  }
  return !hasBase && innerDown;
}

export function computeTowerEffectiveDamage(
  rawDamage: number,
  tower: { tier: MobaTowerNetTier; armorPct: number },
  elapsedSec: number
): number {
  const safeRaw = Math.max(0, rawDamage);
  let mult = 1 - Math.max(0, Math.min(0.85, tower.armorPct));
  if (elapsedSec < MOBA_MAP_CONFIG.towers.outer.earlyArmorDurationSec) {
    mult *= 1 - MOBA_MAP_CONFIG.towers[towerClassOf(tower.tier)].earlyArmorPct;
  }
  return Math.max(1, Math.round(safeRaw * mult * towerWear(elapsedSec)));
}

/** 0 while a match has its normal length, then the minutes it has gone on past that. */
export const lateMinutes = (elapsedSec: number): number => Math.max(0, elapsedSec - MOBA_MAP_CONFIG.late.fromSec) / 60;

/** How much stronger the waves of a late match are than those of its middle (1 = not late yet). */
export function lateWave(elapsedSec: number): { hp: number; atk: number } {
  const { waveHp, waveAtk, waveMax } = MOBA_MAP_CONFIG.late;
  const late = lateMinutes(elapsedSec);
  return { hp: Math.min(waveMax, 1 + late * waveHp), atk: Math.min(waveMax, 1 + late * waveAtk) };
}

/** How much more a tower suffers from every blow late in the match (1 = nothing yet). */
export function towerWear(elapsedSec: number): number {
  const { fromSec, perMinute, max } = MOBA_MAP_CONFIG.towers.wear;
  const { wall, wallMax } = MOBA_MAP_CONFIG.late;
  return Math.min(max, 1 + (Math.max(0, elapsedSec - fromSec) / 60) * perMinute) * Math.min(wallMax, 1 + lateMinutes(elapsedSec) * wall);
}

export function computeTowerShotDamage(
  baseDamage: number,
  consecutiveHeroHits: number,
  tier?: MobaTowerNetTier
): number {
  const tierCfg = MOBA_MAP_CONFIG.towers[tier ? towerClassOf(tier) : 'outer'];
  const stacks = Math.max(
    0,
    Math.min(tierCfg.maxConsecutiveStacks, Math.floor(consecutiveHeroHits) - 1)
  );
  return Math.round(baseDamage * (1 + tierCfg.consecutiveBonusPct * stacks));
}

/**
 * Exact MOBA hero respawn duration: `6s + 2s * level`, capped at 48 seconds (Lv.1..Lv.16).
 * In a late match a fall costs more every minute, up to twice as long, so that a won fight can end it.
 */
export function computeMobaRespawnSeconds(level: number, elapsedSec = 0): number {
  const clampedLevel = Math.max(
    1,
    Math.min(MOBA_MAP_CONFIG.economy.maxLevel, Math.floor(level))
  );
  const { fall, fallMax } = MOBA_MAP_CONFIG.late;
  return Math.round(Math.min(48, 6 + 2 * clampedLevel) * Math.min(fallMax, 1 + lateMinutes(elapsedSec) * fall));
}

export interface MinionKillDistributionResult {
  goldByUid: Record<string, number>;
  xpByUid: Record<string, number>;
}

/**
 * Distributes last-hit Gold bonus + nearby 12m ally XP/ambient Gold share cleanly.
 */
export function computeMinionKillDistribution(
  kind: MobaMinionType,
  killerUid: string | null,
  nearbyAllyUids: string[]
): MinionKillDistributionResult {
  const goldByUid: Record<string, number> = {};
  const xpByUid: Record<string, number> = {};
  const baseGold = MOBA_MAP_CONFIG.minions.goldLastHit[kind] ?? 35;
  const baseXp = MOBA_MAP_CONFIG.minions.xpValue[kind] ?? 45;

  const recipients = Array.from(
    new Set<string>(
      killerUid ? [killerUid, ...nearbyAllyUids] : [...nearbyAllyUids]
    )
  );
  if (recipients.length === 0) {
    return { goldByUid, xpByUid };
  }

  const sharedXp = computeSharedXp(baseXp, recipients.length);

  for (let i = 0; i < recipients.length; i++) {
    const uid = recipients[i];
    xpByUid[uid] = sharedXp;
    if (uid === killerUid) {
      goldByUid[uid] = baseGold;
    } else {
      goldByUid[uid] = Math.max(6, Math.round(baseGold * 0.3));
    }
  }

  return { goldByUid, xpByUid };
}

export interface MobaKdaHeroRecord {
  uid: string;
  team: 1 | 2;
  level: number;
  gold: number;
  kills: number;
  deaths: number;
  assists: number;
  alive: boolean;
  respawnSec: number;
  streak?: number;
  recentDamagersToMe?: Record<string, number>;
}

/**
 * Updates cumulative K/D/A & gold on hero takedown:
 * - Hero starts match & respawns retaining cumulative K/D/A (`0/0/0` initially; `1/0/1` after 1 kill + 1 assist).
 * - Killer gains +1 Kill & bounty Gold.
 * - Victim gains +1 Death & enters respawn timer (`6 + 2 * level`).
 * - All other allied damagers within the 10-second assist window gain +1 Assist & split assist Gold.
 */
export function applyHeroKillKdaAndRewards(
  heroes: MobaKdaHeroRecord[],
  killerUid: string | null,
  victimUid: string,
  nowMs: number,
  elapsedSec = 0
): { killerUid: string | null; assistUids: string[]; killGold: number } {
  const victim = heroes.find((h) => h.uid === victimUid);
  if (!victim) {
    return { killerUid: null, assistUids: [], killGold: 0 };
  }

  victim.deaths += 1;
  victim.alive = false;
  victim.respawnSec = computeMobaRespawnSeconds(victim.level, elapsedSec);
  const victimStreak = victim.streak ?? 0;
  victim.streak = 0;

  let killer = killerUid
    ? heroes.find((h) => h.uid === killerUid && h.team !== victim.team)
    : undefined;
  // Tower / minion / fountain finishing blow: credit the enemy hero who most recently
  // damaged the victim within 10s as the killer (counts as 1 kill, not an assist).
  if (!killer && victim.recentDamagersToMe) {
    let bestAt = -Infinity;
    for (const [dmgUid, atMs] of Object.entries(victim.recentDamagersToMe)) {
      if (nowMs - atMs > 10_000 || atMs <= bestAt) continue;
      const cand = heroes.find((h) => h.uid === dmgUid && h.team !== victim.team);
      if (cand) {
        killer = cand;
        bestAt = atMs;
      }
    }
  }
  const killGold = killer ? 300 + Math.min(250, victimStreak * 50) : 0;

  if (killer) {
    killer.kills += 1;
    killer.gold += killGold;
    killer.streak = (killer.streak ?? 0) + 1;
  }

  const assistWindowMs = MOBA_MAP_CONFIG.economy.assistWindowSec * 1000;
  const assistUids: string[] = [];
  if (victim.recentDamagersToMe) {
    for (const [dmgUid, atMs] of Object.entries(victim.recentDamagersToMe)) {
      if (dmgUid === killer?.uid) continue;
      if (nowMs - atMs > assistWindowMs) continue;
      const helper = heroes.find((h) => h.uid === dmgUid && h.team !== victim.team);
      if (helper) {
        assistUids.push(helper.uid);
      }
    }
  }

  if (assistUids.length > 0) {
    const perAssistGold = Math.round(150 / assistUids.length);
    for (let i = 0; i < assistUids.length; i++) {
      const helper = heroes.find((h) => h.uid === assistUids[i]);
      if (helper) {
        helper.assists += 1;
        helper.gold += perAssistGold;
      }
    }
  }

  if (victim.recentDamagersToMe) {
    victim.recentDamagersToMe = {};
  }

  return { killerUid: killer?.uid ?? null, assistUids, killGold };
}

export function computeMobaMvpScore(stats: {
  kills: number;
  deaths: number;
  assists: number;
  towerDamage: number;
  gold: number;
}): number {
  const kda = (stats.kills * 3 + stats.assists * 2) / Math.max(1, stats.deaths + 0.5);
  return Math.round(
    kda * 100 + stats.towerDamage * 0.03 + stats.gold * 0.012
  );
}

export function selectMatchMvpUid(
  heroes: Array<{
    uid: string;
    team: 1 | 2;
    kills: number;
    deaths: number;
    assists: number;
    towerDamage: number;
    gold: number;
  }>,
  winningTeam: 1 | 2
): string | undefined {
  const winners = heroes.filter((h) => h.team === winningTeam);
  if (winners.length === 0) return undefined;
  let bestUid = winners[0].uid;
  let bestScore = -1;
  for (let i = 0; i < winners.length; i++) {
    const score = computeMobaMvpScore(winners[i]);
    if (score > bestScore) {
      bestScore = score;
      bestUid = winners[i].uid;
    }
  }
  return bestUid;
}

export const MOBA_BUSH_ATTACK_REVEAL_MS = BUSH_BALANCE.attackRevealMs;
export const MOBA_BUSH_PROXIMITY_REVEAL_RADIUS = BUSH_BALANCE.proximityRevealRadiusM;

export interface VisionCircleSource {
  team: 1 | 2;
  x: number;
  z: number;
  radius: number;
  bushId?: string | null;
  /** True for heroes/wards that grant close-proximity true sight inside bush edges (default true). */
  canProximityRevealBush?: boolean;
}

/**
 * Shared Fog-of-War & Bush Stealth visibility rule:
 * - Always visible to own team.
 * - Visible to enemy team iff within any enemy vision circle AND either:
 *   (a) target is NOT in a bush, OR
 *   (b) target attacked/dealt damage within the last BUSH_BALANCE.attackRevealMs (bush reveal grace), OR
 *   (c) an enemy source is standing inside the same bush (`bushId`), OR
 *   (d) an enemy hero/true-sight source is within close proximity (`<= BUSH_BALANCE.proximityRevealRadiusM`).
 */
export function isPointVisibleToTeam(
  targetTeam: 0 | 1 | 2,
  x: number,
  z: number,
  bushId: string | null,
  lastAttackAtMs: number,
  viewerTeam: 1 | 2,
  visionSources: ReadonlyArray<VisionCircleSource>,
  nowMs: number
): boolean {
  if (targetTeam === viewerTeam) return true;
  const recentlyAttacked =
    lastAttackAtMs > 0 && nowMs - lastAttackAtMs <= MOBA_BUSH_ATTACK_REVEAL_MS;
  const proxSq = MOBA_BUSH_PROXIMITY_REVEAL_RADIUS * MOBA_BUSH_PROXIMITY_REVEAL_RADIUS;

  let insideVisionRange = false;
  let viewerRevealsBush = false;
  for (let i = 0; i < visionSources.length; i++) {
    const src = visionSources[i];
    if (src.team !== viewerTeam) continue;
    const dx = x - src.x;
    const dz = z - src.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= src.radius * src.radius) {
      insideVisionRange = true;
      if (bushId) {
        if (src.bushId === bushId) {
          viewerRevealsBush = true;
          break;
        }
        if (src.canProximityRevealBush !== false && distSq <= proxSq) {
          viewerRevealsBush = true;
          break;
        }
      }
    }
  }

  if (!insideVisionRange) return false;
  if (!bushId) return true;
  return recentlyAttacked || viewerRevealsBush;
}

export interface MobaDraftTurnStep {
  phase: 'BAN' | 'PICK';
  team: 1 | 2;
  slots: MatchSlot[];
  durationSec: number;
}

/** Captains ban, then teams pick 1-2-2-2-2-1. */
export const MOBA_DRAFT_TURNS: readonly MobaDraftTurnStep[] = [
  { phase: 'BAN', team: 1, slots: [1], durationSec: 30 },
  { phase: 'BAN', team: 2, slots: [6], durationSec: 30 },
  { phase: 'PICK', team: 1, slots: [1], durationSec: 60 },
  { phase: 'PICK', team: 2, slots: [6, 7], durationSec: 60 },
  { phase: 'PICK', team: 1, slots: [2, 3], durationSec: 60 },
  { phase: 'PICK', team: 2, slots: [8, 9], durationSec: 60 },
  { phase: 'PICK', team: 1, slots: [4, 5], durationSec: 60 },
  { phase: 'PICK', team: 2, slots: [10], durationSec: 60 },
];

export function canPickFighterInMobaDraft(
  fighterId: FighterId,
  bannedIds: ReadonlyArray<FighterId>,
  sameTeamLockedOrChosenIds: ReadonlyArray<FighterId>
): boolean {
  if (bannedIds.includes(fighterId)) return false;
  if (sameTeamLockedOrChosenIds.includes(fighterId)) return false;
  return true;
}

/** All 3v3 level / form-unlock / Awaken-bar numbers. Level cap is `MOBA_MAP_CONFIG.economy.maxLevel` (16). */
export const MOBA_PROGRESSION = {
  /** XP needed to go from level `i + 1` to `i + 2` (paced for ~16-minute average MOBA matches). */
  xpToNext: [220, 300, 400, 520, 650, 780, 920, 1080, 1250, 1420, 1600, 1780, 1960, 2150, 2370],
  /** Total XP pool multiplier when 2+ allies split a minion / camp / tower. */
  groupXpBonus: 1.25,
  /** Radius around a fallen hero or tower in which allies share its XP. */
  objectiveXpShareRadius: 18,
  heroKillXpBase: 220,
  heroKillXpPerVictimLevel: 45,
  /** Extra pool (share of the kill XP) split between assisting / nearby allies of the killer. */
  heroKillHelperPoolPct: 0.7,
  towerXp: { outer: 380, inner: 470, base: 560, nexus: 0 },
  hpPerLevel: 185,
  damagePctPerLevel: 0.05,
  /** Level that unlocks form tier 1, 2, 3, 4 (Luffy: Gear 2, 3, 4, 5). */
  formUnlockLevels: [3, 6, 10, 15],
  awaken: {
    max: 100,
    perHeroDamageDealt: 0.0025,
    perUnitDamageDealt: 0.0007,
    perDamageTaken: 0.0018,
    lastHit: { minion: 0.8, monster: 2, boss: 12, hero: 10, tower: 8 },
    heroAssist: 5,
  },
  /**
   * Early unlock of form tier 1..4 with a full Awaken bar: needs BOTH this much farmed gold
   * (last hits, kills, camps, towers; not passive or starting gold) AND this many items.
   */
  earlyUnlock: {
    farmGold: [1100, 2800, 5200, 8200],
    items: [2, 3, 4, 5],
  },
} as const;

/** Number of forms (base included) per fighter; unlisted fighters have 2. Checked against specs by test. */
const MOBA_FORM_COUNTS: Partial<Record<FighterId, number>> = {
  luffy: 3,
  luffy_post_ts: 5,
  kaido: 4,
  loki_elbaf: 4,
  zoro: 3,
  zoro_pre_ts: 3,
  sanji: 3,
  chopper_pre_ts: 3,
  chopper_monster: 3,
  franky_cyborg: 3,
  ace_flame: 3,
  enel_god: 3,
  marco_phoenix: 3,
  doflamingo_string: 3,
  katakuri_mochi: 3,
  fujitora_gravity: 3,
  lucci_cp0: 3,
  whitebeard_quake: 3,
};

export function getMobaFormCount(fighterId: FighterId): number {
  return MOBA_FORM_COUNTS[fighterId] ?? 2;
}

/**
 * Server-authoritative 3v3 form bonus, indexed by power tier 0 (base) .. 4.
 * Damage reduction applies to mitigable (hero) damage, not to true damage.
 */
export const MOBA_FORM_BONUS = {
  damageMult: [1, 1.08, 1.16, 1.24, 1.32],
  damageReductionPct: [0, 0.03, 0.06, 0.09, 0.12],
  moveSpeedMult: [1, 1.02, 1.04, 1.06, 1.08],
} as const;

/**
 * Bonus of the form a hero is in. A middle form uses its own tier; the HIGHEST form keeps growing at
 * every unlock level, so heroes with 2 or 3 forms end the match as strong as 5-form heroes.
 */
export function getMobaFormBonus(
  fighterId: FighterId,
  formIndex: number,
  level: number,
  awakenUnlockTier = 0
): { tier: number; damageMult: number; damageReductionPct: number; moveSpeedMult: number } {
  const top = getMobaFormCount(fighterId) - 1;
  const form = Math.max(0, Math.min(top, Math.trunc(formIndex) || 0));
  const byLevel = MOBA_PROGRESSION.formUnlockLevels.filter((need) => level >= need).length;
  const tier = form > 0 && form === top ? Math.max(form, byLevel, awakenUnlockTier) : form;
  return {
    tier,
    damageMult: MOBA_FORM_BONUS.damageMult[tier],
    damageReductionPct: MOBA_FORM_BONUS.damageReductionPct[tier],
    moveSpeedMult: MOBA_FORM_BONUS.moveSpeedMult[tier],
  };
}

export function getXpRequiredForNextLevel(level: number): number {
  const table = MOBA_PROGRESSION.xpToNext;
  const safe = Math.max(1, Math.min(table.length, Math.floor(level)));
  return table[safe - 1];
}

/** Per-recipient XP when `recipientCount` allies split one source. */
export function computeSharedXp(baseXp: number, recipientCount: number): number {
  if (recipientCount <= 0 || baseXp <= 0) return 0;
  const scale = recipientCount > 1 ? MOBA_PROGRESSION.groupXpBonus / recipientCount : 1;
  return Math.max(10, Math.round(baseXp * scale));
}

/** Highest form tier (0 = base) available from level alone or from an early Awaken unlock. */
export function getMobaUnlockedFormTier(
  fighterId: FighterId,
  level: number,
  awakenUnlockTier = 0
): number {
  const byLevel = MOBA_PROGRESSION.formUnlockLevels.filter((need) => level >= need).length;
  return Math.min(getMobaFormCount(fighterId) - 1, Math.max(byLevel, awakenUnlockTier));
}

export interface MobaEarlyUnlockStatus {
  /** Next locked form tier, or null when every form of this fighter is unlocked. */
  nextTier: number | null;
  requiredLevel: number;
  requiredFarmGold: number;
  requiredItems: number;
  barFull: boolean;
  farmMet: boolean;
  ready: boolean;
}

export function getMobaEarlyUnlockStatus(hero: {
  fighterId: FighterId;
  level: number;
  awaken?: number;
  farmGold?: number;
  awakenUnlockTier?: number;
  items: ReadonlyArray<string>;
}): MobaEarlyUnlockStatus {
  const next =
    getMobaUnlockedFormTier(hero.fighterId, hero.level, hero.awakenUnlockTier ?? 0) + 1;
  const barFull = (hero.awaken ?? 0) >= MOBA_PROGRESSION.awaken.max;
  if (next >= getMobaFormCount(hero.fighterId)) {
    return {
      nextTier: null,
      requiredLevel: 0,
      requiredFarmGold: 0,
      requiredItems: 0,
      barFull,
      farmMet: false,
      ready: false,
    };
  }
  const requiredFarmGold = MOBA_PROGRESSION.earlyUnlock.farmGold[next - 1];
  const requiredItems = MOBA_PROGRESSION.earlyUnlock.items[next - 1];
  const farmMet = (hero.farmGold ?? 0) >= requiredFarmGold && finished(hero.items).length >= requiredItems;
  return {
    nextTier: next,
    requiredLevel: MOBA_PROGRESSION.formUnlockLevels[next - 1],
    requiredFarmGold,
    requiredItems,
    barFull,
    farmMet,
    ready: barFull && farmMet,
  };
}

export function resolveBushIdAtPoint(x: number, z: number, y = 0): string | null {
  return resolveReactiveBushAtPoint(x, z, y)?.id ?? null;
}

export function isPointInAnyBush(x: number, z: number, y = 0): boolean {
  return resolveBushIdAtPoint(x, z, y) !== null;
}

/**
 * Nearest bush cluster to (x, z). Returned x/z is the closest INTERIOR anchor (nearest blob centre
 * of the organic cluster), so bots walking to it always end up inside the grass, not at an arbitrary
 * cluster centroid. `maxDist` is measured to that interior anchor.
 */
export function findNearestBush(
  x: number,
  z: number,
  maxDist = 45
): (typeof MOBA_BUSH_SPECS)[number] | null {
  let bestId = -1;
  let bestX = 0;
  let bestZ = 0;
  let bestDistSq = maxDist * maxDist;
  for (let i = 0; i < REACTIVE_BUSH_CONFIGS.length; i++) {
    const b = REACTIVE_BUSH_CONFIGS[i];
    // Cheap reject using the bounding circle before scanning blob anchors.
    const cd = Math.hypot(x - b.x, z - b.z) - b.radius - maxDist;
    if (cd > 0) continue;
    const blobs = b.anchors && b.anchors.length > 0 ? b.anchors : null;
    if (!blobs) {
      const dSq = (x - b.x) * (x - b.x) + (z - b.z) * (z - b.z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = i;
        bestX = b.x;
        bestZ = b.z;
      }
      continue;
    }
    for (let k = 0; k < blobs.length; k++) {
      const dx = x - blobs[k][0];
      const dz = z - blobs[k][1];
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestId = i;
        bestX = blobs[k][0];
        bestZ = blobs[k][1];
      }
    }
  }
  if (bestId < 0) return null;
  const spec = MOBA_BUSH_SPECS[bestId];
  return { ...spec, x: bestX, z: bestZ };
}

/** Paved plaza in the middle of the map; the river runs under it. */
const RUINS_PLAZA_RADIUS = 12.6;

export function isPointInRiver(x: number, z: number): boolean {
  // River diagonal from top-left (-x, -z) through (0, 0) to bottom-right (+x, +z): |x - z| <= 11/cos(45)
  const perpDist = Math.abs(x - z) * Math.SQRT1_2;
  if (perpDist > MOBA_MAP_CONFIG.riverHalfWidth || Math.abs(x) > 118 || Math.abs(z) > 118) return false;
  // dry ground in the middle of it: the ruins plaza and the two sandbanks
  return x * x + z * z > RUINS_PLAZA_RADIUS ** 2 && islandDistance(x, z) > 0;
}

export function isPointInsideTeamBase(x: number, z: number, team: 1 | 2): boolean {
  const base =
    team === 1 ? MOBA_MAP_CONFIG.bases.blue : MOBA_MAP_CONFIG.bases.red;
  const dx = x - base.fountain.x;
  const dz = z - base.fountain.z;
  return dx * dx + dz * dz <= base.shopRadius * base.shopRadius;
}

export function isPointInsideFountain(x: number, z: number, team: 1 | 2): boolean {
  const base =
    team === 1 ? MOBA_MAP_CONFIG.bases.blue : MOBA_MAP_CONFIG.bases.red;
  const dx = x - base.fountain.x;
  const dz = z - base.fountain.z;
  return dx * dx + dz * dz <= base.fountain.radius * base.fountain.radius;
}

/** What one hero rank is worth at the start of a 5v5 match; `MOBA_TIER_KEEP` of it stays to the end. */
export interface TierPower {
  /** Q, E, their chains and the combos. */
  skill: number;
  ult: number;
  /** Damage to jungle camps, for a jungler (jungle tool or Smite). Sea bosses do not count. */
  farm: number;
  /** Experience a jungler gets from those camps. Minions give everyone `MOBA_TIER_MINION_XP` of the extra. */
  xp: number;
  /** Seconds of extra speed after a jungler fells a camp. */
  run: number;
}

/**
 * Hero rank (C … SSS+) in 5v5: the higher the rank, the stronger the start, above all in the jungle.
 * Basic attacks on heroes, minions and towers never change.
 */
export const MOBA_TIER_POWER: Record<string, TierPower> = {
  C: { skill: 0.9, ult: 0.9, farm: 1, xp: 1, run: 0 },
  B: { skill: 0.95, ult: 0.95, farm: 1, xp: 1, run: 0 },
  A: { skill: 1, ult: 1, farm: 1, xp: 1, run: 0 },
  S: { skill: 1.1, ult: 1.12, farm: 1.06, xp: 1.08, run: 1 },
  SS: { skill: 1.2, ult: 1.25, farm: 1.12, xp: 1.16, run: 2 },
  SSS: { skill: 1.32, ult: 1.42, farm: 1.18, xp: 1.24, run: 3 },
  'SSS+': { skill: 1.45, ult: 1.65, farm: 1.25, xp: 1.32, run: 4 },
};
export const MOBA_TIER_MINION_XP = 0.5;
/** With this many completed (non-component) items the rank edge is down to what stays. */
export const MOBA_TIER_EVEN_ITEMS = 4;
/** The part of the rank edge that never goes away: late, a higher rank is a little ahead, no more. */
export const MOBA_TIER_KEEP = 0.2;
/**
 * How much the rank edge still applies: 1 early game, easing to `MOBA_TIER_KEEP` by the level cap or four
 * finished items (whichever comes first). Late game is decided by items, levels and renown, not hero rank.
 */
export function tierPowerWeight(level: number, completedItems: number): number {
  const maxLv = MOBA_MAP_CONFIG.economy.maxLevel;
  const lv = (Math.max(1, Math.min(maxLv, Math.floor(level) || 1)) - 1) / Math.max(1, maxLv - 1);
  const it = Math.max(0, Math.min(1, completedItems / MOBA_TIER_EVEN_ITEMS));
  const p = Math.max(lv, it);
  return 1 - (1 - MOBA_TIER_KEEP) * p * p * (3 - 2 * p);
}
/** The same for a bag of items. Parts and the jungle tool do not count: the tool is how a jungler starts. */
export const tierPowerLeft = (level: number, items: readonly string[]): number =>
  tierPowerWeight(level, finished(items).filter((id) => MOBA_ITEM_MAP[id]?.category !== 'JUNGLE').length);
/** The rank's worth right now; at `weight` 0 everything is 1 (and `run` 0). */
export function tierEdge(tier: string | undefined, weight = 1): TierPower {
  const full = MOBA_TIER_POWER[tier ?? 'A'] ?? MOBA_TIER_POWER.A;
  const w = Math.max(0, Math.min(1, weight));
  const at = (v: number) => 1 + (v - 1) * w;
  return { skill: at(full.skill), ult: at(full.ult), farm: at(full.farm), xp: at(full.xp), run: full.run * w };
}

/**
 * Renown: what a hero has earned in this match. Kills, assists and gold raise it, deaths take some back.
 * It counts in fights between heroes only: +10% hits heroes 10% harder and takes 1/1.1 of their damage, so two
 * heroes of equal renown fight as if there were none, and a full build does not end the race.
 */
export const MOBA_RENOWN = { kill: 0.02, assist: 0.01, death: 0.01, fightMax: 0.16, per1000Gold: 0.01, farmMax: 0.1 } as const;
export interface RenownInput { kills?: number; deaths?: number; assists?: number; farmGold?: number }
export interface Renown { fight: number; farm: number; total: number }
export function renownOf(h: RenownInput): Renown {
  const R = MOBA_RENOWN;
  const fight = Math.max(0, Math.min(R.fightMax, (h.kills ?? 0) * R.kill + (h.assists ?? 0) * R.assist - (h.deaths ?? 0) * R.death));
  const farm = Math.max(0, Math.min(R.farmMax, ((h.farmGold ?? 0) / 1000) * R.per1000Gold));
  return { fight, farm, total: fight + farm };
}
/** Damage from one hero to another, for their renown. */
export const renownEdge = (from: RenownInput, to: RenownInput): number => (1 + renownOf(from).total) / (1 + renownOf(to).total);

/**
 * One number to compare heroes on the score board: 100 is a level 1 hero of rank A with nothing.
 * Each part is in points: hero rank, level, items (gold spent), takedowns, farm.
 */
export interface HeroPower { rank: number; level: number; items: number; fight: number; farm: number; total: number }
export function heroPower(h: RenownInput & { tier?: string; level: number; items: readonly string[] }): HeroPower {
  const edge = tierEdge(h.tier, tierPowerLeft(h.level, h.items));
  const renown = renownOf(h);
  const spent = h.items.reduce((sum, id) => sum + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0);
  const parts = {
    rank: Math.round(((edge.skill + edge.ult) / 2 - 1) * 100),
    level: Math.round((Math.max(1, h.level) - 1) * MOBA_PROGRESSION.damagePctPerLevel * 100),
    items: Math.round(spent / 100),
    fight: Math.round(renown.fight * 100),
    farm: Math.round(renown.farm * 100),
  };
  return { ...parts, total: 100 + parts.rank + parts.level + parts.items + parts.fight + parts.farm };
}
