import { SKY_RAIN } from '../../shared/skyRain.ts';
import { breathSlot, DRAGON_BREATH } from '../../shared/dragonBreath.ts';
import { pulseDamage, ultimateHits, type UltimateCast } from '../../shared/ultimateTargeting.ts';
import { MIXED_SKILLS, mouseVisuals, ownsMixed } from '../../shared/mouseCombos.ts';
import { energyLink } from '../../shared/skillLinks.ts';
import { getCharactersData } from '../game/specsLoader.ts';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog.ts';
import { CUSTOM_SKILL_CATALOG } from '../../shared/customSkillsCatalog.ts';

/**
 * combat_input token bucket: 36 packets/s sustained with a 12-packet burst. The old fixed
 * 1 s window of 30 dropped (and after 20 drops, flagged) honest ~30 Hz senders whenever network
 * jitter bunched 31+ packets into one window; a real flood still drains the bucket at once.
 */
export const COMBAT_INPUT_RATE_PER_SEC = 36;
export const COMBAT_INPUT_BURST = 12;
/** Sustained combat_input cap per second (kept under its old name for callers). */
export const MAX_COMBAT_INPUTS_PER_SEC = COMBAT_INPUT_RATE_PER_SEC;
export const ATTACK_RANGE_TOLERANCE_M = 3.5;
export const MOVE_SPEED_TOLERANCE_MULT = 1.25;
export const ANTI_CHEAT_VIOLATION_THRESHOLD = 20;
export const MAX_AUTHORITATIVE_HIT_DAMAGE = 680;
export const COOLDOWN_JITTER_MS = 95;
const BASE_ARENA_MOVE_SPEED = 12.2;

export type AntiCheatViolationReason =
  | 'rate_limit'
  | 'speed_hack'
  | 'cooldown_bypass'
  | 'range_exceeded';

export interface AuthoritativeMoveSpec {
  skillKey: string;
  damage: number;
  range: number;
  cooldownMs: number;
  hits: number;
  tier: 'basic' | 'normal' | 'ex' | 'super' | 'ultimate';
  /** Form-vs-base damage factor already included in `damage`. */
  formScale?: number;
}

export interface ActorAntiCheatState {
  /** combat_input bucket: last refill time (0 = never) and tokens left. */
  windowStartMs: number;
  windowPacketCount: number;
  lastMoveAtMs: number;
  lastValidX: number;
  lastValidY: number;
  lastValidZ: number;
  hasInitialPos: boolean;
  lastCastAtMs: Record<string, number>;
  burstRemainingHits: Record<string, { remaining: number; expiresAtMs: number }>;
  violations: number;
  violationCounts: Record<AntiCheatViolationReason, number>;
  flaggedInMatch: boolean;
  acceptedHits: number;
  rejectedHits: number;
}

export interface CombatHitAuditEntry {
  ts: number;
  roomCode: string;
  uid: string;
  targetUid: string;
  skillKey: string;
  accepted: boolean;
  reason?: AntiCheatViolationReason;
  authoritativeDamage: number;
  distanceM?: number;
  maxAllowedRangeM?: number;
}

export interface AntiCheatFlagRecord {
  type: 'anti_cheat_flag';
  ts: number;
  uid: string;
  roomCode: string;
  mode: string;
  violations: number;
  reasons: Record<AntiCheatViolationReason, number>;
}

const MAX_AUDIT_ENTRIES = 1_000;
const MAX_FLAG_RECORDS = 500;
const combatAuditLog: CombatHitAuditEntry[] = [];
const flaggedAccounts: AntiCheatFlagRecord[] = [];
const flaggedUidSet = new Set<string>();

const normalizedMoveIndex = new Map<string, AuthoritativeMoveSpec>();
let catalogIndexed = false;

function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function registerMoveKey(key: string, spec: AuthoritativeMoveSpec): void {
  const norm = normalizeKey(key);
  if (!norm) return;
  const existing = normalizedMoveIndex.get(norm);
  if (!existing || spec.damage > existing.damage) {
    normalizedMoveIndex.set(norm, spec);
  }
}

function ensureMoveCatalogIndexed(): void {
  if (catalogIndexed) return;
  catalogIndexed = true;

  // 1. Index all 96+ custom skills from shared/customSkillsCatalog.ts
  for (const sk of [...CUSTOM_SKILL_CATALOG, ...MIXED_SKILLS]) {
    if (sk.packTier) continue;
    const ext = sk as unknown as {
      id: string;
      name: string;
      nameEn?: string;
      damage?: number;
      range?: number;
      aoeRadius?: number;
      cd?: number;
      cooldown?: number;
      hits?: number;
      rageCost?: number;
    };
    const hits = Math.max(1, Math.min(40, Math.trunc(Number(ext.hits) || 1)));
    const rawDamage = Math.max(25, Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Number(ext.damage) || 140));
    const perHitDamage = hits > 1 ? Math.max(12, Math.round(rawDamage / Math.min(hits, 8))) : Math.round(rawDamage);
    const range = Math.max(4.5, Math.min(36, Math.max(Number(ext.range) || 0, Number(ext.aoeRadius) || 0, 8.5)));
    const cdSec = Math.max(0.4, Number(ext.cd ?? ext.cooldown) || 3.2);
    const rageCost = Number(ext.rageCost) || 0;
    const tier: AuthoritativeMoveSpec['tier'] =
      rageCost >= 300 ? 'ultimate' : rageCost >= 200 ? 'super' : rageCost >= 100 ? 'ex' : 'normal';
    const spec: AuthoritativeMoveSpec = {
      skillKey: normalizeKey(ext.id),
      damage: perHitDamage,
      range,
      cooldownMs: Math.round(cdSec * 1000),
      hits,
      tier,
    };
    registerMoveKey(ext.id, spec);
    registerMoveKey(ext.name, spec);
    if (ext.nameEn) registerMoveKey(ext.nameEn, spec);
  }

  // The static JSON lacks the generated roster, reordered forms and calibrated damage.
  for(const hero of getCharactersData().characters){
    for(const [index,form] of hero.forms.entries()){
      for(const [slot,sk] of Object.entries(form.skills)){
        const ult=slot==='O_ult';
        // An aimed R is priced once, then split by pulseDamage, never by animation hits.
        const hits=ult || !sk.hits ? 1 : Math.min(16,Math.max(3,Math.round(sk.hits/2)));
        const scale=ult?1:Math.min(1.85,form.multipliers.damage);
        const spec:AuthoritativeMoveSpec={
          skillKey:normalizeKey(hero.id+'_'+form.id+'_'+slot),
          damage:Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE,Math.max(5,Math.round(sk.damage*scale/hits))),
          hits,formScale:scale,
          range:Math.max(5,Math.min(42,Math.max(sk.range??0,sk.aoeRadius??0,ult?22:10))),
          cooldownMs:Math.round(1000*Math.max(.5,sk.cd??3.2)),
          tier:ult?'ultimate':slot==='I_neutral'||slot==='W_I'?'super':slot==='U_neutral'?'ex':'normal',
        };
        registerMoveKey(hero.id+':'+index+':'+slot,spec);
        registerMoveKey(hero.id+':'+sk.name,spec);
      }
    }
  }
}

export function createActorAntiCheatState(x = 0, y = 0, z = 0): ActorAntiCheatState {
  return {
    windowStartMs: 0,
    windowPacketCount: 0,
    lastMoveAtMs: 0,
    lastValidX: x,
    lastValidY: y,
    lastValidZ: z,
    hasInitialPos: false,
    lastCastAtMs: Object.create(null) as Record<string, number>,
    burstRemainingHits: Object.create(null) as Record<
      string,
      { remaining: number; expiresAtMs: number }
    >,
    violations: 0,
    violationCounts: {
      rate_limit: 0,
      speed_hack: 0,
      cooldown_bypass: 0,
      range_exceeded: 0,
    },
    flaggedInMatch: false,
    acceptedHits: 0,
    rejectedHits: 0,
  };
}

function recordViolation(
  state: ActorAntiCheatState,
  reason: AntiCheatViolationReason,
  meta: { uid: string; roomCode: string; mode: string; nowMs: number }
): boolean {
  state.violations += 1;
  state.violationCounts[reason] += 1;
  if (!state.flaggedInMatch && state.violations > ANTI_CHEAT_VIOLATION_THRESHOLD) {
    state.flaggedInMatch = true;
    const record: AntiCheatFlagRecord = {
      type: 'anti_cheat_flag',
      ts: meta.nowMs,
      uid: meta.uid,
      roomCode: meta.roomCode,
      mode: meta.mode,
      violations: state.violations,
      reasons: { ...state.violationCounts },
    };
    flaggedAccounts.push(record);
    if (flaggedAccounts.length > MAX_FLAG_RECORDS) {
      flaggedAccounts.splice(0, flaggedAccounts.length - MAX_FLAG_RECORDS);
    }
    flaggedUidSet.add(meta.uid);
    console.warn(JSON.stringify(record));
    return true;
  }
  return state.flaggedInMatch;
}

function recordAudit(entry: CombatHitAuditEntry): void {
  combatAuditLog.push(entry);
  if (combatAuditLog.length > MAX_AUDIT_ENTRIES) {
    combatAuditLog.splice(0, combatAuditLog.length - MAX_AUDIT_ENTRIES);
  }
}

/**
 * Enforces max 30 `combat_input` packets per second per client.
 * Excess packets are dropped and recorded as `rate_limit` violations.
 */
export function checkCombatInputRateLimit(
  state: ActorAntiCheatState,
  meta: { uid: string; roomCode: string; mode: string; nowMs: number }
): { allowed: boolean; flagged: boolean } {
  // windowStartMs = last refill, windowPacketCount = tokens (field names kept for stored state).
  if (state.windowStartMs === 0) {
    state.windowPacketCount = COMBAT_INPUT_BURST;
  } else {
    const elapsed = Math.max(0, meta.nowMs - state.windowStartMs);
    state.windowPacketCount = Math.min(
      COMBAT_INPUT_BURST,
      state.windowPacketCount + (elapsed * COMBAT_INPUT_RATE_PER_SEC) / 1000
    );
  }
  state.windowStartMs = meta.nowMs;
  if (state.windowPacketCount < 1) {
    const flagged = recordViolation(state, 'rate_limit', meta);
    return { allowed: false, flagged };
  }
  state.windowPacketCount -= 1;
  return { allowed: true, flagged: state.flaggedInMatch };
}

/**
 * Resolves the authoritative damage, range, and cooldown for a fighter's move.
 * Client-supplied `damage` is intentionally NOT accepted as an argument.
 */
export function lookupAuthoritativeMove(
  fighterId: FighterId | string,
  formIndex: number,
  moveName?: string,
  skillId?: string,
  /** 3v3: price without any form multiplier; the simulation applies its own. */
  formNeutral = false
): AuthoritativeMoveSpec {
  ensureMoveCatalogIndexed();

  const catalogEntry = FIGHTER_CATALOG[fighterId as FighterId];
  const atkPower = catalogEntry?.combatStats?.attackPower ?? 120;
  const atkScale = Math.max(0.85, Math.min(1.45, atkPower / 120));
  const clampedForm = Math.max(0, Math.min(5, Math.trunc(Number(formIndex) || 0)));
  const formDmgMult = formNeutral ? 1 : 1 + clampedForm * 0.14;

  const link = energyLink(skillId);
  if (fighterId === 'luffy_post_ts' && clampedForm === 3 &&
      (skillId === 'U_neutral' || skillId === 'link_U_neutral')) {
    const q = getCharactersData().characters.find(h => h.id === fighterId)?.forms[3].subModeSkills?.snakeman?.U_neutral;
    if (q && moveName === q.name) {
      const scale = link ? 1 : formDmgMult;
      return { skillKey: link ? skillId : normalizedMoveIndex.get(normalizeKey(fighterId + ':3:U_neutral'))!.skillKey,
        range: SKY_RAIN.range + SKY_RAIN.radius, hits: SKY_RAIN.waves,
        damage: Math.round((link?.damage ?? q.damage) * scale * Math.min(1.25, atkScale) / SKY_RAIN.waves),
        cooldownMs: (link?.cd ?? q.cd ?? 3.2) * 1000, tier: link ? 'normal' : 'ex' };
    }
  }
  if (link && skillId) {
    const slot = breathSlot(fighterId, clampedForm, skillId);
    return {
      skillKey: skillId, range: slot ? DRAGON_BREATH[slot].range : link.range, damage: Math.round(link.damage * Math.min(1.25, atkScale)),
      cooldownMs: link.cd * 1000, hits: 1, tier: 'normal',
    };
  }
  // Try exact skillId, fighter-scoped moveName, then global moveName lookup
  const candidates = [
    skillId ? `${fighterId}:${clampedForm}:${skillId}` : '',
    skillId ?? '',
    moveName ? `${fighterId}:${moveName}` : '',
    moveName ?? '',
  ];
  for (const c of candidates) {
    if (!c) continue;
    const hit = normalizedMoveIndex.get(normalizeKey(c));
    if (hit) {
      if(hit.tier==='ultimate' && hit.formScale!==undefined)return {...hit};
      const formScale = formNeutral ? hit.formScale ?? 1 : 1;
      return {
        ...hit,
        damage: Math.min(
          MAX_AUTHORITATIVE_HIT_DAMAGE,
          Math.max(hit.formScale!==undefined?5:12, Math.round((hit.damage / formScale) * Math.min(1.25, atkScale)))
        ),
      };
    }
  }

  const label = normalizeKey(skillId || moveName || 'attack');

  // Canonical skill slot & combat move archetypes
  if (
    label === 'o_ult' ||
    label.includes('ult') ||
    label.includes('bajrang') ||
    label.includes('desperation') ||
    label.includes('finisher_ult') ||
    label.includes('awakened_island') ||
    label.includes('sovereign') ||
    label.includes('kamusari') ||
    label.includes('thunder_bagua') ||
    label.includes('galaxy_impact')
  ) {
    return {
      skillKey: label || 'o_ult',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(390 * atkScale * formDmgMult)),
      range: 24.0,
      cooldownMs: 7_500,
      hits: 1,
      tier: 'ultimate',
    };
  }
  if (
    label === 'i_neutral' ||
    label === 'w_i' ||
    label.includes('super') ||
    label.includes('white_star') ||
    label.includes('king_kong') ||
    label.includes('red_roc') ||
    label.includes('red_hawk') ||
    label.includes('grizzly') ||
    label.includes('bazooka') ||
    label.includes('rifle')
  ) {
    return {
      skillKey: label || 'super_skill',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(215 * atkScale * formDmgMult)),
      range: 16.0,
      cooldownMs: 3_800,
      hits: 1,
      tier: 'super',
    };
  }
  if (
    label === 'u_neutral' ||
    label.includes('gatling') ||
    label.includes('barrage') ||
    label.includes('mamba') ||
    label.includes('hydra') ||
    label.includes('flurry') ||
    label.includes('_ex')
  ) {
    return {
      skillKey: label || 'ex_barrage',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(38 * atkScale * formDmgMult)),
      range: 16.5,
      cooldownMs: 2_800,
      hits: 12,
      tier: 'ex',
    };
  }
  if (
    label === 'w_u' ||
    label === 's_u' ||
    label === 's_i' ||
    label.includes('skill') ||
    label.includes('pistol') ||
    label.includes('culverin') ||
    label.includes('slash') ||
    label.includes('beam') ||
    label.includes('laser') ||
    label.includes('whip') ||
    label.includes('stamp') ||
    label.includes('elephant') ||
    label.includes('cannon') ||
    label.includes('quake') ||
    label.includes('breaker')
  ) {
    return {
      skillKey: label || 'normal_skill',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(135 * atkScale * formDmgMult)),
      range: 17.5,
      cooldownMs: 2_600,
      hits: 1,
      tier: 'normal',
    };
  }
  if (label.includes('heavy') || label.includes('finisher') || label.includes('smash') || label.includes('assist')) {
    return {
      skillKey: label || 'heavy_attack',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(78 * atkScale * formDmgMult)),
      range: 10.5,
      cooldownMs: 360,
      hits: 1,
      tier: 'basic',
    };
  }
  if (label.includes('dash') || label.includes('counter') || label.includes('air') || label.includes('combo')) {
    return {
      skillKey: label || 'combo_attack',
      damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(52 * atkScale * formDmgMult)),
      range: 8.5,
      cooldownMs: 180,
      hits: 1,
      tier: 'basic',
    };
  }

  // Conservative basic light attack default (for any generic/unknown `moveName`)
  return {
    skillKey: label || 'light_attack',
    damage: Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, Math.round(42 * atkScale * formDmgMult)),
    range: 7.5,
    cooldownMs: 150,
    hits: 1,
    tier: 'basic',
  };
}

/**
 * Validates non-MOBA PvP arena movement against hero max speed * 1.25.
 * Pulls back / clamps position to the furthest legal point on speed violations.
 */
export function validatePvpMove(params: {
  state: ActorAntiCheatState;
  fighterId: FighterId | string;
  formIndex: number;
  rawX: number;
  rawY: number;
  rawZ: number;
  combatState: string;
  arenaBound?: number;
  uid: string;
  roomCode: string;
  mode: string;
  nowMs: number;
}): { x: number; y: number; z: number; accepted: boolean; flagged: boolean } {
  const {
    state,
    fighterId,
    formIndex,
    rawX,
    rawY,
    rawZ,
    combatState,
    uid,
    roomCode,
    mode,
    nowMs,
  } = params;
  const bound = params.arenaBound ?? 65;
  const clampedX = Math.max(-bound, Math.min(bound, Number.isFinite(rawX) ? rawX : 0));
  const clampedY = Math.max(-5, Math.min(35, Number.isFinite(rawY) ? rawY : 0));
  const clampedZ = Math.max(-bound, Math.min(bound, Number.isFinite(rawZ) ? rawZ : 0));

  if (!state.hasInitialPos || state.lastMoveAtMs <= 0) {
    state.hasInitialPos = true;
    state.lastMoveAtMs = nowMs;
    state.lastValidX = clampedX;
    state.lastValidY = clampedY;
    state.lastValidZ = clampedZ;
    return { x: clampedX, y: clampedY, z: clampedZ, accepted: true, flagged: state.flaggedInMatch };
  }

  const dtSec = Math.max(0.016, Math.min(1.5, (nowMs - state.lastMoveAtMs) / 1000));
  const speedStat = FIGHTER_CATALOG[fighterId as FighterId]?.combatStats?.moveSpeed ?? 1.15;
  const formSpeedMult = 1 + Math.max(0, Math.min(5, formIndex)) * 0.12;
  const isBurstMotion =
    combatState === 'dash' ||
    combatState === 'skill' ||
    mouseVisuals.has(combatState) ||
    combatState === 'ultimate' ||
    combatState === 'attack' ||
    combatState === 'hit' ||
    combatState === 'hitstun' ||
    combatState === 'knockback' ||
    combatState === 'airborne' ||
    combatState === 'dodge' ||
    combatState === 'jump' ||
    combatState === 'wakeup';
  const burstMult = isBurstMotion ? 3.5 : 1.15;
  const maxSpeed = BASE_ARENA_MOVE_SPEED * speedStat * formSpeedMult * burstMult;
  // Allowed distance = maxSpeed * 1.25 * dt + network jitter buffer (1.45m walk/run, 3.2m burst/knockback/dash)
  const jitterBuffer = isBurstMotion ? 3.2 : 1.45;
  const maxAllowedDist = maxSpeed * MOVE_SPEED_TOLERANCE_MULT * dtSec + jitterBuffer;

  const dx = clampedX - state.lastValidX;
  const dz = clampedZ - state.lastValidZ;
  const dist = Math.hypot(dx, dz);

  state.lastMoveAtMs = nowMs;

  if (dist > maxAllowedDist) {
    // Reject teleport/speed-hack: pull back toward last server-confirmed coordinates
    const scale = maxAllowedDist / Math.max(1e-6, dist);
    const pulledX = Math.round((state.lastValidX + dx * scale) * 100) / 100;
    const pulledZ = Math.round((state.lastValidZ + dz * scale) * 100) / 100;
    state.lastValidX = pulledX;
    state.lastValidY = clampedY;
    state.lastValidZ = pulledZ;
    const flagged = recordViolation(state, 'speed_hack', { uid, roomCode, mode, nowMs });
    return { x: pulledX, y: clampedY, z: pulledZ, accepted: false, flagged };
  }

  state.lastValidX = clampedX;
  state.lastValidY = clampedY;
  state.lastValidZ = clampedZ;
  return { x: clampedX, y: clampedY, z: clampedZ, accepted: true, flagged: state.flaggedInMatch };
}

/**
 * Validates cooldown & range against server-confirmed positions, and returns
 * authoritative server-computed damage (ignoring any client-claimed damage).
 */
/** Damage of a whole R before pulses, shares and techniques. */
export function priceUltimate(fighterId: FighterId | string, formIndex: number, snake = false,
  move = lookupAuthoritativeMove(fighterId, formIndex, undefined, 'O_ult')): number {
  let damage = move.damage;
  if (fighterId === 'luffy_post_ts' && formIndex === 3) {
    const skills = getCharactersData().characters.find((c) => c.id === fighterId)?.forms[3]?.subModeSkills;
    damage = skills?.[snake ? 'snakeman' : 'boundman']?.O_ult.damage ?? damage;
  }
  return Math.min(MAX_AUTHORITATIVE_HIT_DAMAGE, damage * Math.min(move.hits, 10));
}

export function validateAndPriceAttack(params: {
  bonusReach?: number;
  aimed?: UltimateCast;
  /** Luffy's Snakeman R instead of the Boundman one. */
  snake?: boolean;
  pulse?: number;
  continuation?: boolean;
  ownedCustomSkills?: readonly string[];
  state: ActorAntiCheatState;
  fighterId: FighterId | string;
  formIndex: number;
  moveName?: string;
  skillId?: string;
  attackerPos: { x: number; z: number };
  targetPos?: { x: number; z: number } | null;
  targetUid: string;
  uid: string;
  roomCode: string;
  mode: string;
  nowMs: number;
  formNeutral?: boolean;
}): {
  accepted: boolean;
  damage: number;
  skillKey: string;
  reason?: AntiCheatViolationReason;
  flagged: boolean;
} {
  const {
    state,
    fighterId,
    formIndex,
    moveName,
    skillId,
    attackerPos,
    targetPos,
    targetUid,
    uid,
    roomCode,
    mode,
    nowMs,
  } = params;

  const move = lookupAuthoritativeMove(
    fighterId,
    formIndex,
    moveName,
    skillId,
    params.formNeutral
  );
  const aimed=params.aimed;
  if (aimed) {
    if (!targetPos || !ultimateHits(aimed,targetPos) || skillId!=='O_ult') {
      return {accepted:false,damage:0,skillKey:'aimed_R',flagged:state.flaggedInMatch};
    }
    // The room validates pulse timing before pricing each slice of this cast.
    move.damage=Math.round(pulseDamage(aimed.spec,priceUltimate(fighterId,formIndex,params.snake,move),params.pulse??0)*(aimed.share??1));
    // Every further press is a strike of its own; the step rules already limit how often it comes.
    move.skillKey=aimed.stage?`aimed_R${aimed.stage}`:'aimed_R';
    move.hits=1;
    move.cooldownMs=aimed.stage?250:2200;
  }
  const key = move.skillKey;
  if ((key.startsWith('mouse_chain_') && !params.ownedCustomSkills?.includes(key)) ||
      (key.startsWith('mix_') && !ownsMixed(key, params.ownedCustomSkills))) {
    return { accepted: false, damage: 0, skillKey: key, flagged: state.flaggedInMatch };
  }

  // 1. Per-skill cooldown check (supporting multi-hit barrage burst windows)
  const burst = state.burstRemainingHits[key];
  const inBurst = Boolean(burst && burst.remaining > 0 && nowMs <= burst.expiresAtMs);
  const continuation=aimed?.spec.channel && params.continuation;
  if (!inBurst && !continuation) {
    const lastCast = state.lastCastAtMs[key];
    const minIntervalMs = Math.max(80, move.cooldownMs - COOLDOWN_JITTER_MS);
    if (lastCast !== undefined && nowMs - lastCast < minIntervalMs) {
      state.rejectedHits += 1;
      const flagged = recordViolation(state, 'cooldown_bypass', { uid, roomCode, mode, nowMs });
      recordAudit({
        ts: nowMs,
        roomCode,
        uid,
        targetUid,
        skillKey: key,
        accepted: false,
        reason: 'cooldown_bypass',
        authoritativeDamage: 0,
      });
      return { accepted: false, damage: 0, skillKey: key, reason: 'cooldown_bypass', flagged };
    }
  }

  // 2. Range check against server-confirmed positions (+ 0.75m tolerance)
  const maxAllowedRangeM = move.range + ATTACK_RANGE_TOLERANCE_M + (params.bonusReach??0);
  let distanceM: number | undefined;
  if (targetPos) {
    distanceM = Math.hypot(attackerPos.x - targetPos.x, attackerPos.z - targetPos.z);
    if (!aimed && distanceM > maxAllowedRangeM) {
      state.rejectedHits += 1;
      const flagged = recordViolation(state, 'range_exceeded', { uid, roomCode, mode, nowMs });
      recordAudit({
        ts: nowMs,
        roomCode,
        uid,
        targetUid,
        skillKey: key,
        accepted: false,
        reason: 'range_exceeded',
        authoritativeDamage: 0,
        distanceM: Math.round(distanceM * 100) / 100,
        maxAllowedRangeM: Math.round(maxAllowedRangeM * 100) / 100,
      });
      return { accepted: false, damage: 0, skillKey: key, reason: 'range_exceeded', flagged };
    }
  }

  // Consume cooldown / burst token on accepted hit
  if (inBurst && burst) {
    burst.remaining -= 1;
    if (burst.remaining <= 0) {
      delete state.burstRemainingHits[key];
    }
  } else if (!continuation) {
    state.lastCastAtMs[key] = nowMs;
    if (move.hits > 1) {
      state.burstRemainingHits[key] = {
        remaining: move.hits - 1,
        expiresAtMs: nowMs + Math.min(2_200, move.cooldownMs - 200),
      };
    }
  }

  state.acceptedHits += 1;
  recordAudit({
    ts: nowMs,
    roomCode,
    uid,
    targetUid,
    skillKey: key,
    accepted: true,
    authoritativeDamage: move.damage,
    distanceM: distanceM !== undefined ? Math.round(distanceM * 100) / 100 : undefined,
    maxAllowedRangeM: Math.round(maxAllowedRangeM * 100) / 100,
  });

  return {
    accepted: true,
    damage: move.damage,
    skillKey: key,
    flagged: state.flaggedInMatch,
  };
}

export function getFlaggedAntiCheatAccounts(limit = 100): AntiCheatFlagRecord[] {
  const safeLimit = Math.max(1, Math.min(MAX_FLAG_RECORDS, Math.trunc(limit)));
  return flaggedAccounts.slice(-safeLimit);
}

export function isAccountFlaggedAntiCheat(uid: string): boolean {
  return flaggedUidSet.has(uid);
}

export function getRecentCombatAuditLog(limit = 100): CombatHitAuditEntry[] {
  const safeLimit = Math.max(1, Math.min(MAX_AUDIT_ENTRIES, Math.trunc(limit)));
  return combatAuditLog.slice(-safeLimit);
}

export function clearAntiCheatStateForTest(): void {
  combatAuditLog.length = 0;
  flaggedAccounts.length = 0;
  flaggedUidSet.clear();
}
