import { ALL_FIGHTER_IDS, type FighterId } from './economyCatalog.ts';

export type CrowdControlKind =
  | 'knockback'
  | 'stun'
  | 'airborne'
  | 'slow'
  | 'root'
  | 'silence'
  | 'pull'
  /** Has to walk to whoever did it and strike him; no own steps, no skills. */
  | 'taunt';

export interface CrowdControlSpec {
  kind: CrowdControlKind;
  durationMs: number;
  /** Knockback / pull displacement distance in meters */
  distanceM?: number;
  /** Movement speed reduction fraction (0.15 .. 0.65) for 'slow' */
  slowPct?: number;
  /** Peak vertical launch height in meters for 'airborne' */
  liftHeightM?: number;
  /** Optional secondary follow-up CC (e.g. knockback + brief stun, or pull + slow) */
  secondary?: Omit<CrowdControlSpec, 'secondary'>;
}

export interface ActiveCrowdControlEntry {
  kind: CrowdControlKind;
  remainingMs: number;
  totalMs: number;
  magnitude: number;
  dirX: number;
  dirZ: number;
  sourceUid?: string;
}

export interface CrowdControlNetEntry {
  k: CrowdControlKind;
  /** Remaining milliseconds */
  t: number;
  /** Magnitude (slowPct*100 or liftHeight*10) */
  m?: number;
}

export interface CrowdControlRuntimeState {
  active: ActiveCrowdControlEntry[];
  /** Number of hard CCs applied within DR window */
  drStacks: number;
  /** Timestamp when DR stacks expire */
  drExpiresAtMs: number;
  /** Post-hard-CC or Cleanse immunity timestamp */
  hardCcImmuneUntilMs: number;
  /** The last hard control: all that comes with the same blow weakens it only once. */
  lastHard?: { by: string; atMs: number; mult: number };
  /** Remaining smooth displacement to apply over the knockback/pull duration */
  pendingDispX: number;
  pendingDispZ: number;
  pendingDispRemainingMs: number;
  pendingDispTotalMs: number;
}

export interface CrowdControlTickModifiers {
  canMove: boolean;
  canCast: boolean;
  moveSpeedMult: number;
  dispStepX: number;
  dispStepZ: number;
  airborneHeightM: number;
  primaryCc: ActiveCrowdControlEntry | null;
}

export interface HeroMobaCcKit {
  /** W_U / S_U / Q-slot tactical skill */
  skill1: CrowdControlSpec;
  /** U_neutral / I_neutral / S_I signature skill */
  skill2: CrowdControlSpec;
  /** O_ult 3-bar ultimate */
  ultimate: CrowdControlSpec;
  /** Short VI summary badge for move-list / HUD tooltips */
  summaryVi: string;
  /** Pure ASCII EN summary badge */
  summaryEn: string;
}

export const CC_DR_WINDOW_MS = 4_000;
export const CC_POST_HARD_IMMUNITY_MS = 600;
export const CC_DR_IMMUNE_DURATION_MS = 1_000;
export const CC_CLEANSE_IMMUNITY_MS = 750;

const HARD_CC_SET = new Set<CrowdControlKind>(['stun', 'airborne', 'root', 'silence', 'taunt']);
const DISPLACEMENT_CC_SET = new Set<CrowdControlKind>(['knockback', 'pull']);

const CC_PRIORITY: Record<CrowdControlKind, number> = {
  airborne: 7,
  stun: 6,
  taunt: 5.5,
  pull: 5,
  knockback: 4,
  root: 3,
  silence: 2,
  slow: 1,
};

export function isHardCcKind(kind: CrowdControlKind): boolean {
  return HARD_CC_SET.has(kind);
}

export function createCrowdControlRuntimeState(): CrowdControlRuntimeState {
  return {
    active: [],
    drStacks: 0,
    drExpiresAtMs: 0,
    hardCcImmuneUntilMs: 0,
    pendingDispX: 0,
    pendingDispZ: 0,
    pendingDispRemainingMs: 0,
    pendingDispTotalMs: 0,
  };
}

export function resetCrowdControlRuntimeState(state: CrowdControlRuntimeState): void {
  state.active.length = 0;
  state.drStacks = 0;
  state.drExpiresAtMs = 0;
  state.hardCcImmuneUntilMs = 0;
  state.lastHard = undefined;
  state.pendingDispX = 0;
  state.pendingDispZ = 0;
  state.pendingDispRemainingMs = 0;
  state.pendingDispTotalMs = 0;
}

export function cleanseCrowdControl(state: CrowdControlRuntimeState, nowMs: number): void {
  state.active.length = 0;
  state.pendingDispX = 0;
  state.pendingDispZ = 0;
  state.pendingDispRemainingMs = 0;
  state.pendingDispTotalMs = 0;
  state.hardCcImmuneUntilMs = Math.max(state.hardCcImmuneUntilMs, nowMs + CC_CLEANSE_IMMUNITY_MS);
}

function applySingleCcEntry(
  state: CrowdControlRuntimeState,
  spec: CrowdControlSpec,
  opts: {
    nowMs: number;
    dirX: number;
    dirZ: number;
    sourceUid?: string;
    tenacityPct: number;
    superArmor: boolean;
    isEpicOrStructure: boolean;
  }
): {
  applied: boolean;
  effectiveDurationMs: number;
  knockbackDx: number;
  knockbackDz: number;
  immuneReason?: 'super_armor' | 'epic_structure' | 'post_cc_immunity' | 'dr_immune';
} {
  const { nowMs, dirX, dirZ, sourceUid, tenacityPct, superArmor, isEpicOrStructure } = opts;
  const kind = spec.kind;
  const isHard = HARD_CC_SET.has(kind);
  const isDisp = DISPLACEMENT_CC_SET.has(kind);

  if (isEpicOrStructure && (isHard || isDisp)) {
    return { applied: false, effectiveDurationMs: 0, knockbackDx: 0, knockbackDz: 0, immuneReason: 'epic_structure' };
  }
  if (superArmor && (isHard || isDisp)) {
    return { applied: false, effectiveDurationMs: 0, knockbackDx: 0, knockbackDz: 0, immuneReason: 'super_armor' };
  }

  let drMult = 1.0;
  const sameBlow = isHard && sourceUid !== undefined && state.lastHard?.by === sourceUid && state.lastHard.atMs === nowMs;
  if (sameBlow) drMult = state.lastHard!.mult;
  else if (isHard) {
    if (nowMs < state.hardCcImmuneUntilMs) {
      return { applied: false, effectiveDurationMs: 0, knockbackDx: 0, knockbackDz: 0, immuneReason: 'post_cc_immunity' };
    }
    if (nowMs > state.drExpiresAtMs) {
      state.drStacks = 0;
    }
    if (state.drStacks >= 3) {
      state.hardCcImmuneUntilMs = Math.max(state.hardCcImmuneUntilMs, nowMs + CC_DR_IMMUNE_DURATION_MS);
      return { applied: false, effectiveDurationMs: 0, knockbackDx: 0, knockbackDz: 0, immuneReason: 'dr_immune' };
    }
    drMult = state.drStacks === 0 ? 1.0 : state.drStacks === 1 ? 0.5 : 0.25;
    state.drStacks += 1;
    state.drExpiresAtMs = nowMs + CC_DR_WINDOW_MS;
    if (sourceUid !== undefined) state.lastHard = { by: sourceUid, atMs: nowMs, mult: drMult };
  }

  const clampedTenacity = Math.max(0, Math.min(0.65, tenacityPct));
  // Airborne & displacements are less affected by tenacity than stuns/slows
  const tenacityFactor = kind === 'airborne' || isDisp ? 1 - clampedTenacity * 0.35 : 1 - clampedTenacity;
  let effectiveDurationMs = Math.round(spec.durationMs * drMult * tenacityFactor);
  if (kind === 'slow' && isEpicOrStructure) {
    effectiveDurationMs = Math.min(effectiveDurationMs, 900);
  }
  effectiveDurationMs = Math.max(120, effectiveDurationMs);

  let kbDx = 0;
  let kbDz = 0;
  let magnitude = 1;
  if (kind === 'slow') {
    const baseSlow = Math.max(0.15, Math.min(0.65, spec.slowPct ?? 0.35));
    magnitude = isEpicOrStructure ? Math.min(0.2, baseSlow) : baseSlow;
  } else if (kind === 'airborne') {
    magnitude = Math.max(1.2, Math.min(4.2, spec.liftHeightM ?? 2.3));
  } else if (isDisp) {
    const limit = kind === 'knockback' && spec.secondary?.kind === 'airborne' ? 14 : 8;
    const travel = Math.max(1.2, Math.min(limit, (spec.distanceM ?? 4.2) * (1 - clampedTenacity * 0.3)));
    const len = Math.hypot(dirX, dirZ);
    // Pulling a nearby unit must stop at the centre of the effect.
    const dist = kind === 'pull' ? Math.min(len, travel) : travel;
    const nx = len > 0.001 ? dirX / len : 1;
    const nz = len > 0.001 ? dirZ / len : 0;
    // 'pull' moves target opposite to attacker->target vector (i.e. toward attacker)
    const sign = kind === 'pull' ? -1 : 1;
    kbDx = nx * dist * sign;
    kbDz = nz * dist * sign;
    magnitude = dist;
    state.pendingDispX += kbDx;
    state.pendingDispZ += kbDz;
    state.pendingDispRemainingMs = Math.max(state.pendingDispRemainingMs, effectiveDurationMs);
    state.pendingDispTotalMs = Math.max(state.pendingDispTotalMs, effectiveDurationMs);
  }

  const existing = state.active.find((e) => e.kind === kind);
  if (existing) {
    existing.remainingMs = Math.max(existing.remainingMs, effectiveDurationMs);
    existing.totalMs = Math.max(existing.totalMs, effectiveDurationMs);
    existing.magnitude = Math.max(existing.magnitude, magnitude);
    existing.dirX = dirX;
    existing.dirZ = dirZ;
    existing.sourceUid = sourceUid;
  } else {
    state.active.push({
      kind,
      remainingMs: effectiveDurationMs,
      totalMs: effectiveDurationMs,
      magnitude,
      dirX,
      dirZ,
      sourceUid,
    });
  }

  return {
    applied: true,
    effectiveDurationMs,
    knockbackDx: kbDx,
    knockbackDz: kbDz,
  };
}

export function applyCrowdControl(
  state: CrowdControlRuntimeState,
  spec: CrowdControlSpec,
  opts: {
    nowMs: number;
    dirX?: number;
    dirZ?: number;
    sourceUid?: string;
    tenacityPct?: number;
    superArmor?: boolean;
    isEpicOrStructure?: boolean;
  }
): {
  applied: boolean;
  effectiveDurationMs: number;
  knockbackDx: number;
  knockbackDz: number;
  primaryKind: CrowdControlKind;
  immuneReason?: 'super_armor' | 'epic_structure' | 'post_cc_immunity' | 'dr_immune';
} {
  const normOpts = {
    nowMs: opts.nowMs,
    dirX: opts.dirX ?? 1,
    dirZ: opts.dirZ ?? 0,
    sourceUid: opts.sourceUid,
    tenacityPct: opts.tenacityPct ?? 0,
    superArmor: Boolean(opts.superArmor),
    isEpicOrStructure: Boolean(opts.isEpicOrStructure),
  };

  const primary = applySingleCcEntry(state, spec, normOpts);
  let totalKbX = primary.knockbackDx;
  let totalKbZ = primary.knockbackDz;
  let maxDur = primary.effectiveDurationMs;
  let anyApplied = primary.applied;

  if (spec.secondary) {
    const sec = applySingleCcEntry(state, spec.secondary, normOpts);
    if (sec.applied) {
      anyApplied = true;
      totalKbX += sec.knockbackDx;
      totalKbZ += sec.knockbackDz;
      maxDur = Math.max(maxDur, sec.effectiveDurationMs);
    }
  }

  return {
    applied: anyApplied,
    effectiveDurationMs: maxDur,
    knockbackDx: totalKbX,
    knockbackDz: totalKbZ,
    primaryKind: spec.kind,
    immuneReason: anyApplied ? undefined : primary.immuneReason,
  };
}

export function tickCrowdControl(
  state: CrowdControlRuntimeState,
  dtMs: number,
  nowMs: number
): CrowdControlTickModifiers {
  let canMove = true;
  let canCast = true;
  let slowestMult = 1.0;
  let airborneHeightM = 0;
  let primaryCc: ActiveCrowdControlEntry | null = null;
  let bestPrio = 0;

  let hadHardCc = false;
  let stillHasHardCc = false;

  for (let i = state.active.length - 1; i >= 0; i--) {
    const e = state.active[i];
    if (e.kind === 'stun' || e.kind === 'airborne') {
      hadHardCc = true;
    }
    e.remainingMs -= dtMs;
    if (e.remainingMs <= 0) {
      state.active.splice(i, 1);
      continue;
    }
    if (e.kind === 'stun' || e.kind === 'airborne') {
      stillHasHardCc = true;
    }

    const prio = CC_PRIORITY[e.kind] ?? 1;
    if (prio > bestPrio) {
      bestPrio = prio;
      primaryCc = e;
    }

    if (e.kind === 'stun' || e.kind === 'airborne') {
      canMove = false;
      canCast = false;
      if (e.kind === 'airborne') {
        const frac = 1 - Math.max(0, Math.min(1, e.remainingMs / Math.max(1, e.totalMs)));
        airborneHeightM = Math.max(airborneHeightM, Math.sin(frac * Math.PI) * e.magnitude);
      }
    } else if (e.kind === 'root') {
      canMove = false;
    } else if (e.kind === 'taunt') {
      canMove = false;
      canCast = false;
    } else if (e.kind === 'silence') {
      canCast = false;
    } else if (e.kind === 'knockback' || e.kind === 'pull') {
      canMove = false;
    } else if (e.kind === 'slow') {
      slowestMult = Math.min(slowestMult, Math.max(0.35, 1 - e.magnitude));
    }
  }

  // Grant post-stun/airborne grace window so opponents cannot infinite-stunlock
  if (hadHardCc && !stillHasHardCc) {
    state.hardCcImmuneUntilMs = Math.max(state.hardCcImmuneUntilMs, nowMs + CC_POST_HARD_IMMUNITY_MS);
  }

  let dispStepX = 0;
  let dispStepZ = 0;
  if (state.pendingDispRemainingMs > 0) {
    const stepMs = Math.min(dtMs, state.pendingDispRemainingMs);
    const frac = stepMs / Math.max(1, state.pendingDispRemainingMs);
    dispStepX = state.pendingDispX * frac;
    dispStepZ = state.pendingDispZ * frac;
    state.pendingDispX -= dispStepX;
    state.pendingDispZ -= dispStepZ;
    state.pendingDispRemainingMs = Math.max(0, state.pendingDispRemainingMs - stepMs);
    if (state.pendingDispRemainingMs <= 0) {
      state.pendingDispX = 0;
      state.pendingDispZ = 0;
      state.pendingDispTotalMs = 0;
    }
  }

  return {
    canMove,
    canCast,
    moveSpeedMult: slowestMult,
    dispStepX,
    dispStepZ,
    airborneHeightM,
    primaryCc,
  };
}

export function toCompactCcNetList(
  state: CrowdControlRuntimeState
): CrowdControlNetEntry[] | undefined {
  if (state.active.length === 0) return undefined;
  const out: CrowdControlNetEntry[] = [];
  for (let i = 0; i < state.active.length; i++) {
    const e = state.active[i];
    if (e.remainingMs <= 0) continue;
    out.push({
      k: e.kind,
      t: Math.round(e.remainingMs),
      ...(e.kind === 'slow'
        ? { m: Math.round(e.magnitude * 100) }
        : e.kind === 'airborne'
          ? { m: Math.round(e.magnitude * 10) }
          : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

// ============================================================================
// CANON 3VS3 MOBA PER-HERO CROWD CONTROL ENHANCEMENTS (ALL 43 FIGHTERS!)
// ============================================================================
export const HERO_MOBA_CC_KITS: Record<FighterId, HeroMobaCcKit> = {
  luffy: {
    skill1: { kind: 'knockback', durationMs: 280, distanceM: 4.5, secondary: { kind: 'slow', durationMs: 1100, slowPct: 0.28 } },
    skill2: { kind: 'airborne', durationMs: 750, liftHeightM: 2.3 },
    ultimate: { kind: 'knockback', durationMs: 360, distanceM: 6.2, secondary: { kind: 'stun', durationMs: 950 } },
    summaryVi: 'Đẩy lùi Bazooka · Hất tung Jet · Choáng Gigant Shell',
    summaryEn: 'Bazooka Knockback | Jet Airborne | Gigant Shell Stun',
  },
  luffy_post_ts: {
    skill1: { kind: 'knockback', durationMs: 300, distanceM: 5.2, secondary: { kind: 'slow', durationMs: 1200, slowPct: 0.3 } },
    skill2: { kind: 'stun', durationMs: 950, secondary: { kind: 'knockback', durationMs: 240, distanceM: 3.6 } },
    ultimate: { kind: 'airborne', durationMs: 900, liftHeightM: 3.1, secondary: { kind: 'knockback', durationMs: 380, distanceM: 7.0 } },
    summaryVi: 'Đẩy lùi Kong Gun · Choáng White Star · Hất tung Bajrang',
    summaryEn: 'Kong Gun Knockback | White Star Stun | Bajrang Airborne',
  },
  zoro: {
    skill1: { kind: 'airborne', durationMs: 850, liftHeightM: 2.7 },
    skill2: { kind: 'slow', durationMs: 1600, slowPct: 0.38, secondary: { kind: 'knockback', durationMs: 240, distanceM: 3.4 } },
    ultimate: { kind: 'knockback', durationMs: 340, distanceM: 5.8, secondary: { kind: 'stun', durationMs: 1000 } },
    summaryVi: 'Hất tung Long Quyển · Làm chậm Diêm Ma · Choáng Ashura',
    summaryEn: 'Tatsumaki Airborne | Enma Slow | Ashura Knockback+Stun',
  },
  zoro_pre_ts: {
    skill1: { kind: 'airborne', durationMs: 800, liftHeightM: 2.5 },
    skill2: { kind: 'slow', durationMs: 1500, slowPct: 0.35 },
    ultimate: { kind: 'knockback', durationMs: 320, distanceM: 5.2, secondary: { kind: 'stun', durationMs: 900 } },
    summaryVi: 'Hất tung Long Quyển · Làm chậm Quỷ Trảm · Đẩy lùi Ashura',
    summaryEn: 'Dragon Twister Airborne | Onigiri Slow | Ashura Knockback',
  },
  sanji: {
    skill1: { kind: 'airborne', durationMs: 850, liftHeightM: 2.8 },
    skill2: { kind: 'knockback', durationMs: 300, distanceM: 5.4 },
    ultimate: { kind: 'stun', durationMs: 950, secondary: { kind: 'knockback', durationMs: 340, distanceM: 6.0 } },
    summaryVi: 'Hất tung Phá Lễ · Đẩy lùi Concasse · Choáng Ifrit Jambe',
    summaryEn: 'Anti-Manner Airborne | Concasse Knockback | Ifrit Stun',
  },
  sanji_pre_ts: {
    skill1: { kind: 'airborne', durationMs: 800, liftHeightM: 2.5 },
    skill2: { kind: 'knockback', durationMs: 280, distanceM: 4.8 },
    ultimate: { kind: 'knockback', durationMs: 320, distanceM: 5.4, secondary: { kind: 'stun', durationMs: 850 } },
    summaryVi: 'Hất tung Phá Lễ · Đẩy lùi Diable Jambe · Choáng',
    summaryEn: 'Kick Course Airborne | Diable Knockback | Stun Finisher',
  },
  nami_pre_ts: {
    skill1: { kind: 'slow', durationMs: 1800, slowPct: 0.4 },
    skill2: { kind: 'stun', durationMs: 900 },
    ultimate: { kind: 'stun', durationMs: 1150, secondary: { kind: 'slow', durationMs: 1800, slowPct: 0.38 } },
    summaryVi: 'Làm chậm Ảo Ảnh · Choáng Sét Thunderbolt Tempo',
    summaryEn: 'Mirage Slow | Thunderbolt Tempo Stun',
  },
  nami_storm: {
    skill1: { kind: 'slow', durationMs: 1900, slowPct: 0.42, secondary: { kind: 'knockback', durationMs: 220, distanceM: 3.2 } },
    skill2: { kind: 'stun', durationMs: 980 },
    ultimate: { kind: 'stun', durationMs: 1200, secondary: { kind: 'slow', durationMs: 2000, slowPct: 0.42 } },
    summaryVi: 'Đẩy lùi Kiếm Gió · Choáng Sét Zeus · Làm chậm Bão Tố',
    summaryEn: 'Gust Knockback | Zeus Lightning Stun | Storm Slow',
  },
  usopp_sogeking: {
    skill1: { kind: 'root', durationMs: 1150 },
    skill2: { kind: 'knockback', durationMs: 300, distanceM: 5.0, secondary: { kind: 'slow', durationMs: 1500, slowPct: 0.35 } },
    ultimate: { kind: 'airborne', durationMs: 800, liftHeightM: 2.4, secondary: { kind: 'knockback', durationMs: 320, distanceM: 5.6 } },
    summaryVi: 'Trói chân Bẫy Cỏ · Đẩy lùi Đạn Nổ · Hất tung Hỏa Điểu',
    summaryEn: 'Trap Root | Impact Knockback | Firebird Airborne',
  },
  usopp_snipe: {
    skill1: { kind: 'root', durationMs: 1200, secondary: { kind: 'slow', durationMs: 1700, slowPct: 0.36 } },
    skill2: { kind: 'knockback', durationMs: 320, distanceM: 5.5 },
    ultimate: { kind: 'airborne', durationMs: 850, liftHeightM: 2.6, secondary: { kind: 'knockback', durationMs: 340, distanceM: 6.0 } },
    summaryVi: 'Trói Pop Green · Đẩy lùi Sói Xung Kích · Hất tung',
    summaryEn: 'Pop Green Root | Impact Wolf Knockback | Airborne',
  },
  chopper_pre_ts: {
    skill1: { kind: 'airborne', durationMs: 780, liftHeightM: 2.4 },
    skill2: { kind: 'knockback', durationMs: 280, distanceM: 4.8 },
    ultimate: { kind: 'knockback', durationMs: 360, distanceM: 6.4, secondary: { kind: 'stun', durationMs: 950 } },
    summaryVi: 'Hất tung Sừng · Đẩy lùi Heavy Gong · Choáng Quái Vật',
    summaryEn: 'Horn Airborne | Heavy Gong Knockback | Monster Stun',
  },
  chopper_monster: {
    skill1: { kind: 'airborne', durationMs: 840, liftHeightM: 2.6 },
    skill2: { kind: 'knockback', durationMs: 320, distanceM: 5.4 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 6.8, secondary: { kind: 'stun', durationMs: 1050 } },
    summaryVi: 'Hất tung Sừng Khổng Lồ · Đẩy lùi & Choáng Monster Point',
    summaryEn: 'Horn Airborne | Monster Point Massive Knockback+Stun',
  },
  robin_pre_ts: {
    skill1: { kind: 'root', durationMs: 1180 },
    skill2: { kind: 'stun', durationMs: 880 },
    ultimate: { kind: 'root', durationMs: 1250, secondary: { kind: 'airborne', durationMs: 780, liftHeightM: 2.3 } },
    summaryVi: 'Trói chân Bách Hoa · Choáng Clutch · Hất tung',
    summaryEn: 'Cien Fleur Root | Clutch Stun | Slam Airborne',
  },
  robin_bloom: {
    skill1: { kind: 'root', durationMs: 1220, secondary: { kind: 'slow', durationMs: 1500, slowPct: 0.35 } },
    skill2: { kind: 'stun', durationMs: 940 },
    ultimate: { kind: 'root', durationMs: 1250, secondary: { kind: 'airborne', durationMs: 840, liftHeightM: 2.6 } },
    summaryVi: 'Trói chân Hoa Khổng Lồ · Choáng · Hất tung Demonio Fleur',
    summaryEn: 'Gigantesco Root | Stomp Stun | Demonio Airborne',
  },
  franky_pre_ts: {
    skill1: { kind: 'pull', durationMs: 260, distanceM: 4.2 },
    skill2: { kind: 'knockback', durationMs: 360, distanceM: 6.4 },
    ultimate: { kind: 'knockback', durationMs: 360, distanceM: 6.2, secondary: { kind: 'stun', durationMs: 920 } },
    summaryVi: 'Kéo Strong Right · Thổi bay Coup de Vent · Choáng Pháo',
    summaryEn: 'Strong Right Pull | Coup de Vent Knockback | Cannon Stun',
  },
  franky_cyborg: {
    skill1: { kind: 'pull', durationMs: 280, distanceM: 4.6 },
    skill2: { kind: 'knockback', durationMs: 380, distanceM: 6.8 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 6.6, secondary: { kind: 'stun', durationMs: 980 } },
    summaryVi: 'Kéo Xích · Đẩy lùi Coup de Vent · Choáng Radical Beam',
    summaryEn: 'Chain Pull | Coup de Vent Knockback | Radical Beam Stun',
  },
  brook_pre_ts: {
    skill1: { kind: 'slow', durationMs: 1900, slowPct: 0.42 },
    skill2: { kind: 'root', durationMs: 1050 },
    ultimate: { kind: 'stun', durationMs: 1000, secondary: { kind: 'slow', durationMs: 1900, slowPct: 0.42 } },
    summaryVi: 'Làm chậm Khúc Ru · Trói Băng · Choáng Hàn Băng Kiếm',
    summaryEn: 'Lullaby Slow | Frost Root | Soul Chill Stun',
  },
  brook_soul: {
    skill1: { kind: 'slow', durationMs: 2000, slowPct: 0.44 },
    skill2: { kind: 'root', durationMs: 1150 },
    ultimate: { kind: 'stun', durationMs: 1100, secondary: { kind: 'slow', durationMs: 2000, slowPct: 0.46 } },
    summaryVi: 'Làm chậm Linh Hồn · Đóng băng Trói · Choáng Hoàng Tuyền',
    summaryEn: 'Soul Slow | Ice Freeze Root | Underworld Stun',
  },
  jinbe_tide: {
    skill1: { kind: 'knockback', durationMs: 300, distanceM: 5.2, secondary: { kind: 'slow', durationMs: 1600, slowPct: 0.36 } },
    skill2: { kind: 'stun', durationMs: 960 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.0, secondary: { kind: 'stun', durationMs: 1050 } },
    summaryVi: 'Đẩy lùi Thủy Thương · Choáng Ngói Cá Mập · Sóng Thần Đẩy Bay',
    summaryEn: 'Spear Wave Knockback | Brick Fist Stun | Vagabond Drill',
  },
  boa_empress: {
    skill1: { kind: 'slow', durationMs: 1850, slowPct: 0.42 },
    skill2: { kind: 'knockback', durationMs: 280, distanceM: 4.6 },
    ultimate: { kind: 'stun', durationMs: 1250, secondary: { kind: 'slow', durationMs: 1800, slowPct: 0.4 } },
    summaryVi: 'Làm chậm Mũi Tên · Đá Đẩy Lùi · Hóa Đá Choáng 1.25s',
    summaryEn: 'Slave Arrow Slow | Kick Knockback | Mero Petrify Stun',
  },
  smoker_white: {
    skill1: { kind: 'pull', durationMs: 280, distanceM: 4.8 },
    skill2: { kind: 'root', durationMs: 1150 },
    ultimate: { kind: 'stun', durationMs: 1050, secondary: { kind: 'knockback', durationMs: 320, distanceM: 5.4 } },
    summaryVi: 'Kéo Xà Khói · Trói Dây Khói · Choáng Đá Biển',
    summaryEn: 'White Snake Pull | White Vine Root | Seastone Stun',
  },
  law_surgeon: {
    skill1: { kind: 'pull', durationMs: 260, distanceM: 5.2 },
    skill2: { kind: 'silence', durationMs: 1250, secondary: { kind: 'slow', durationMs: 1600, slowPct: 0.36 } },
    ultimate: { kind: 'stun', durationMs: 1150, secondary: { kind: 'airborne', durationMs: 850, liftHeightM: 2.8 } },
    summaryVi: 'Kéo Room Shambles · Câm lặng Gamma Knife · Choáng Puncture Wille',
    summaryEn: 'Shambles Pull | Gamma Knife Silence | Puncture Wille Stun',
  },
  ace_flame: {
    skill1: { kind: 'knockback', durationMs: 300, distanceM: 5.2 },
    skill2: { kind: 'airborne', durationMs: 820, liftHeightM: 2.6 },
    ultimate: { kind: 'knockback', durationMs: 360, distanceM: 6.6, secondary: { kind: 'stun', durationMs: 1000 } },
    summaryVi: 'Đẩy lùi Hỏa Quyền · Hất tung Trụ Lửa · Choáng Viêm Đế',
    summaryEn: 'Fire Fist Knockback | Flame Pillar Airborne | Entei Stun',
  },
  enel_god: {
    skill1: { kind: 'slow', durationMs: 1600, slowPct: 0.36 },
    skill2: { kind: 'stun', durationMs: 1050 },
    ultimate: { kind: 'stun', durationMs: 1250, secondary: { kind: 'knockback', durationMs: 320, distanceM: 5.5 } },
    summaryVi: 'Làm chậm Sấm · Choáng El Thor · Lôi Thần Raigo Choáng Nặng',
    summaryEn: 'Vari Slow | El Thor Stun | Raigo Thunder Stun+Knockback',
  },
  magellan_venom: {
    skill1: { kind: 'slow', durationMs: 2100, slowPct: 0.44 },
    skill2: { kind: 'silence', durationMs: 1200, secondary: { kind: 'slow', durationMs: 1800, slowPct: 0.4 } },
    ultimate: { kind: 'root', durationMs: 1180, secondary: { kind: 'silence', durationMs: 1250 } },
    summaryVi: 'Làm chậm Độc · Câm lặng Hydra · Trói & Câm lặng Venom Demon',
    summaryEn: 'Poison Slow | Hydra Silence | Venom Demon Root+Silence',
  },
  marco_phoenix: {
    skill1: { kind: 'knockback', durationMs: 280, distanceM: 5.0 },
    skill2: { kind: 'airborne', durationMs: 850, liftHeightM: 2.7 },
    ultimate: { kind: 'knockback', durationMs: 340, distanceM: 6.2, secondary: { kind: 'stun', durationMs: 920 } },
    summaryVi: 'Đẩy lùi Thanh Điểu · Hất tung Lốc Phượng · Choáng Lửa Xanh',
    summaryEn: 'Bluebird Knockback | Phoenix Cyclone Airborne | Flare Stun',
  },
  doflamingo_string: {
    skill1: { kind: 'root', durationMs: 1220 },
    skill2: { kind: 'knockback', durationMs: 280, distanceM: 4.8, secondary: { kind: 'slow', durationMs: 1600, slowPct: 0.36 } },
    ultimate: { kind: 'root', durationMs: 1250, secondary: { kind: 'stun', durationMs: 1000 } },
    summaryVi: 'Trói Ký Sinh Tơ · Đẩy lùi Overheat · Trói & Choáng Thần Tơ',
    summaryEn: 'Parasite Root | Overheat Knockback | God Thread Stun',
  },
  kizaru_light: {
    skill1: { kind: 'slow', durationMs: 1700, slowPct: 0.38 },
    skill2: { kind: 'knockback', durationMs: 360, distanceM: 6.8 },
    ultimate: { kind: 'stun', durationMs: 1000, secondary: { kind: 'knockback', durationMs: 340, distanceM: 6.2 } },
    summaryVi: 'Làm chậm Bát Xích Quỳnh · Đá Ánh Sáng Đẩy Bay · Choáng Laser',
    summaryEn: 'Yasakani Slow | Light Kick Knockback | Beam Barrage Stun',
  },
  akainu_magma: {
    skill1: { kind: 'slow', durationMs: 1950, slowPct: 0.42 },
    skill2: { kind: 'knockback', durationMs: 320, distanceM: 5.8 },
    ultimate: { kind: 'stun', durationMs: 1050, secondary: { kind: 'knockback', durationMs: 360, distanceM: 6.5 } },
    summaryVi: 'Làm chậm Dung Nham · Đẩy lùi Đại Phun · Choáng Lưu Tinh Hỏa Sơn',
    summaryEn: 'Magma Pool Slow | Dai Funka Knockback | Ryusei Kazan Stun',
  },
  aokiji_frost: {
    skill1: { kind: 'slow', durationMs: 2200, slowPct: 0.48 },
    skill2: { kind: 'root', durationMs: 1250, secondary: { kind: 'slow', durationMs: 2000, slowPct: 0.45 } },
    ultimate: { kind: 'stun', durationMs: 1200, secondary: { kind: 'slow', durationMs: 2200, slowPct: 0.5 } },
    summaryVi: 'Làm chậm 48% Băng Trĩ · Đóng băng Trói · Choáng Kỷ Băng Hà',
    summaryEn: 'Pheasant Slow | Ice Time Freeze Root | Ice Age Stun',
  },
  katakuri_mochi: {
    skill1: { kind: 'root', durationMs: 1150, secondary: { kind: 'slow', durationMs: 1700, slowPct: 0.4 } },
    skill2: { kind: 'knockback', durationMs: 320, distanceM: 5.5 },
    ultimate: { kind: 'airborne', durationMs: 900, liftHeightM: 2.8, secondary: { kind: 'stun', durationMs: 1050 } },
    summaryVi: 'Trói Mochi Dính · Đẩy lùi Power Mochi · Hất tung & Choáng',
    summaryEn: 'Sticky Mochi Root | Power Mochi Knockback | Buzz Cut Airborne',
  },
  fujitora_gravity: {
    skill1: { kind: 'slow', durationMs: 2200, slowPct: 0.48 },
    skill2: { kind: 'pull', durationMs: 300, distanceM: 5.6, secondary: { kind: 'slow', durationMs: 1800, slowPct: 0.42 } },
    ultimate: { kind: 'airborne', durationMs: 950, liftHeightM: 3.0, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Làm chậm Trọng Lực · Kéo Mãnh Hổ · Thiên Thạch Hất Tung + Choáng',
    summaryEn: 'Gravity Slow | Ferocious Tiger Pull | Meteor Airborne+Stun',
  },
  kaido: {
    skill1: { kind: 'knockback', durationMs: 320, distanceM: 5.8 },
    skill2: { kind: 'airborne', durationMs: 950, liftHeightM: 3.1 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.2, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Đẩy lùi Nhiệt Tức · Hất tung Long Quyển · Lôi Minh Bát Quái Đẩy Bay+Choáng',
    summaryEn: 'Bolo Breath Knockback | Dragon Twister Airborne | Bagua Stun',
  },
  bigmom_soul: {
    skill1: { kind: 'knockback', durationMs: 340, distanceM: 6.4 },
    skill2: { kind: 'stun', durationMs: 1000 },
    ultimate: { kind: 'airborne', durationMs: 900, liftHeightM: 2.9, secondary: { kind: 'stun', durationMs: 1100 } },
    summaryVi: 'Đẩy lùi Uy Quốc · Choáng Sét Indra · Hất tung & Choáng Maser',
    summaryEn: 'Ikoku Knockback | Indra Stun | Maser Airborne+Stun',
  },
  lucci_cp0: {
    skill1: { kind: 'slow', durationMs: 1650, slowPct: 0.38, secondary: { kind: 'knockback', durationMs: 220, distanceM: 3.4 } },
    skill2: { kind: 'stun', durationMs: 950, secondary: { kind: 'airborne', durationMs: 750, liftHeightM: 2.4 } },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 6.8, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Làm chậm Lam Cước · Choáng/Hất tung Chỉ Súng · Lục Vương Súng Đẩy Bay',
    summaryEn: 'Rankyaku Slow | Shigan Stun+Airborne | Rokuogan Knockback+Stun',
  },
  loki_elbaf: {
    skill1: { kind: 'slow', durationMs: 1900, slowPct: 0.42 },
    skill2: { kind: 'airborne', durationMs: 950, liftHeightM: 3.0, secondary: { kind: 'stun', durationMs: 1000 } },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.2, secondary: { kind: 'stun', durationMs: 1200 } },
    summaryVi: 'Làm chậm Ragnir · Hất tung Búa Elbaf · Nidhoggr Đẩy Bay+Choáng',
    summaryEn: 'Ragnir Slow | Elbaf Hammer Airborne+Stun | Nidhoggr Knockback',
  },
  sengoku_buddha: {
    skill1: { kind: 'knockback', durationMs: 340, distanceM: 5.8 },
    skill2: { kind: 'stun', durationMs: 1050 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.2, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Đẩy lùi Kim Chưởng · Choáng Đại Phật · Sóng Xung Kích Đẩy Bay',
    summaryEn: 'Golden Palm Knockback | Daibutsu Stun | Shockwave Push',
  },
  shanks_crimson: {
    skill1: { kind: 'silence', durationMs: 1200, secondary: { kind: 'slow', durationMs: 1700, slowPct: 0.38 } },
    skill2: { kind: 'knockback', durationMs: 320, distanceM: 5.4 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.0, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Câm lặng Bá Vương · Đẩy lùi Gryphon · Thần Tị Đẩy Bay+Choáng',
    summaryEn: 'Conqueror Silence | Gryphon Knockback | Divine Departure Stun',
  },
  garp_fist: {
    skill1: { kind: 'airborne', durationMs: 900, liftHeightM: 2.9, secondary: { kind: 'stun', durationMs: 950 } },
    skill2: { kind: 'knockback', durationMs: 360, distanceM: 6.4 },
    ultimate: { kind: 'knockback', durationMs: 400, distanceM: 7.5, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Hất tung Blue Hole · Đẩy lùi Galaxy Divide · Galaxy Impact Đẩy Bay+Choáng',
    summaryEn: 'Blue Hole Airborne | Galaxy Divide Push | Galaxy Impact Stun',
  },
  whitebeard_quake: {
    skill1: { kind: 'slow', durationMs: 2050, slowPct: 0.45 },
    skill2: { kind: 'knockback', durationMs: 360, distanceM: 6.4, secondary: { kind: 'stun', durationMs: 1000 } },
    ultimate: { kind: 'airborne', durationMs: 950, liftHeightM: 3.1, secondary: { kind: 'knockback', durationMs: 400, distanceM: 7.4 } },
    summaryVi: 'Làm chậm Hải Chấn · Đẩy lùi & Choáng Chấn Không · Hất tung Nứt Trời',
    summaryEn: 'Seaquake Slow | Quake Knockback+Stun | World Shatter Airborne',
  },
  blackbeard_dark: {
    skill1: { kind: 'pull', durationMs: 300, distanceM: 5.8, secondary: { kind: 'silence', durationMs: 1150 } },
    skill2: { kind: 'knockback', durationMs: 340, distanceM: 5.8 },
    ultimate: { kind: 'pull', durationMs: 320, distanceM: 5.5, secondary: { kind: 'stun', durationMs: 1150 } },
    summaryVi: 'Kéo & Câm lặng Ám Thủy · Đẩy lùi Giải Phóng · Hắc Chấn Kéo+Choáng',
    summaryEn: 'Black Vortex Pull+Silence | Liberation Push | Dark-Quake Stun',
  },
  rayleigh_dark: {
    skill1: { kind: 'knockback', durationMs: 280, distanceM: 5.0 },
    skill2: { kind: 'stun', durationMs: 1050, secondary: { kind: 'silence', durationMs: 1100 } },
    ultimate: { kind: 'knockback', durationMs: 360, distanceM: 6.2, secondary: { kind: 'stun', durationMs: 1100 } },
    summaryVi: 'Đẩy lùi Nội Phá · Choáng & Câm lặng Bá Vương · Trảm Đẩy Bay',
    summaryEn: 'Internal Palm Knockback | Conqueror Stun+Silence | Slash Stun',
  },
  roger_king: {
    skill1: { kind: 'slow', durationMs: 1700, slowPct: 0.38 },
    skill2: { kind: 'stun', durationMs: 1050 },
    ultimate: { kind: 'knockback', durationMs: 380, distanceM: 7.2, secondary: { kind: 'stun', durationMs: 1200 } },
    summaryVi: 'Làm chậm Sóng Haki · Choáng Bá Vương · Thần Tị Vua Hải Tặc Đẩy Bay',
    summaryEn: 'Haki Wave Slow | Conqueror Stun | Pirate King Kamusari Push',
  },
};

export function resolveSkillCrowdControl(params: {
  fighterId: string;
  moveName?: string;
  skillSlot?: string;
  knockback?: number;
  launch?: boolean;
}): CrowdControlSpec | null {
  const id = (params.fighterId in HERO_MOBA_CC_KITS ? params.fighterId : 'luffy') as FighterId;
  const kit = HERO_MOBA_CC_KITS[id];
  const slot = (params.skillSlot || '').toLowerCase();
  const move = (params.moveName || '').toLowerCase();

  // Basic light combo strikes do NOT hard-stun so combat flow stays snappy (only micro-slow on finishers)
  if (
    slot === 'basic' ||
    move === 'attack' ||
    move === 'light_1' ||
    move === 'light_2' ||
    move === 'light_attack'
  ) {
    return null;
  }

  // Heavy combo finishers deal snappy knockback (or quick launch) across 3v3 targets
  if (slot === 'combo_finisher') {
    if (params.launch) {
      return { kind: 'airborne', durationMs: 680, liftHeightM: 2.1 };
    }
    return { kind: 'knockback', durationMs: 220, distanceM: 2.8 };
  }

  // Ultimate slot
  if (
    slot === 'o_ult' ||
    slot === 'ultimate_o' ||
    slot === 'ultimate' ||
    move.includes('ult') ||
    move.includes('bajrang') ||
    move.includes('kamusari') ||
    move.includes('galaxy impact') ||
    move.includes('rokuogan') ||
    move.includes('ice age') ||
    move.includes('raigo')
  ) {
    return kit.ultimate;
  }

  // Explicit launch / airborne override
  if (params.launch) {
    return { kind: 'airborne', durationMs: 820, liftHeightM: 2.6 };
  }

  // Skill 2 (U_neutral / I_neutral / S_I / W_I / EX / Super)
  if (
    slot === 'i_neutral' ||
    slot === 'w_i' ||
    slot === 's_i' ||
    slot === 'skill_i' ||
    slot === 'u_neutral' ||
    slot === 'skill_u' ||
    move.includes('skill_i') ||
    move.includes('super') ||
    move.includes('thunder') ||
    move.includes('shigan') ||
    move.includes('bagua') ||
    move.includes('quake') ||
    move.includes('meteor') ||
    move.includes('gamma')
  ) {
    return kit.skill2;
  }

  // Skill 1 (W_U / S_U / heavy / finisher / named skills)
  if (
    slot === 'w_u' ||
    slot === 's_u' ||
    slot.includes('skill') ||
    move.includes('skill') ||
    move.includes('heavy') ||
    move.includes('finisher') ||
    move.includes('bazooka') ||
    move.includes('pistol') ||
    move.includes('tatsumaki') ||
    move.includes('vortex') ||
    move.includes('shambles') ||
    move.includes('parasite') ||
    move.includes('clutch') ||
    move.includes('rankyaku') ||
    move.includes('slash') ||
    move.includes('freeze') ||
    move.includes('beam') ||
    move.includes('kick') ||
    (typeof params.knockback === 'number' && params.knockback >= 18)
  ) {
    return kit.skill1;
  }

  // Heavy 3rd/4th combo hit micro-slow for tactile weight without stunlock
  if (move.includes('combo') || move.includes('light_3') || move.includes('light_4')) {
    return { kind: 'slow', durationMs: 700, slowPct: 0.22 };
  }

  return null;
}

export function formatCcLabel(kind: CrowdControlKind, lang: 'vi' | 'en'): string {
  if (lang === 'en') {
    switch (kind) {
      case 'stun':
        return 'STUNNED!';
      case 'knockback':
        return 'KNOCKED BACK!';
      case 'airborne':
        return 'AIRBORNE!';
      case 'slow':
        return 'SLOWED!';
      case 'root':
        return 'ROOTED!';
      case 'silence':
        return 'SILENCED!';
      case 'pull':
        return 'PULLED!';
      case 'taunt':
        return 'TAUNTED!';
    }
  }
  switch (kind) {
    case 'stun':
      return 'CHOÁNG!';
    case 'knockback':
      return 'ĐẨY LÙI!';
    case 'airborne':
      return 'HẤT TUNG!';
    case 'slow':
      return 'LÀM CHẬM!';
    case 'root':
      return 'TRÓI CHÂN!';
    case 'silence':
      return 'CÂM LẶNG!';
    case 'pull':
      return 'KÉO LẠI!';
    case 'taunt':
      return 'BỊ KHIÊU KHÍCH!';
  }
}

export function getHeroMobaCcKit(fighterId: string): HeroMobaCcKit {
  return HERO_MOBA_CC_KITS[(fighterId in HERO_MOBA_CC_KITS ? fighterId : 'luffy') as FighterId];
}

export function getAllCoveredCcFighterIds(): readonly FighterId[] {
  return ALL_FIGHTER_IDS;
}
