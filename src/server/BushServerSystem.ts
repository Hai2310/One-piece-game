import {
  BUSH_BALANCE,
  REACTIVE_BUSH_BY_ID,
  getReactiveBushCandidatesAt,
  REACTIVE_BUSH_CONFIGS,
  isPointInsideReactiveBush,
  segmentIntersectsBushXZ,
  circleOverlapsBushXZ,
  type BushArchetype,
  type BushRuntimePhase,
  type BushSkillTag,
  type MirageAfterimageNetState,
  type MobaBushRuntimeNetState,
  type MobaBushVfxEvent,
  type MobaBushVfxEventKind,
  type ReactiveBushConfig,
} from '../../shared/bushConfig.ts';
import type { VisionCircleSource } from '../../shared/mobaRules.ts';

export interface BushRuntimeState {
  readonly config: ReactiveBushConfig;
  readonly archetype: BushArchetype;
  state: BushRuntimePhase;
  stateTimer: number;
  maxY: number;
  baseY: number;
  charredAfterSmoke: boolean;
  electricPulseAcc: number;
  electricSparkTick: boolean;
  awakeningDangerPulse: boolean;
  occupantsTeamA: Set<string>;
  occupantsTeamB: Set<string>;
}

export interface BushActorUpdateInput {
  uid: string;
  team: 1 | 2;
  fighterId: string;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  alive: boolean;
  state: string;
  awakenPct: number;
  inCombat: boolean;
}

export interface BushTickResult {
  awakenGainByUid: Map<string, number>;
}

interface ActorStealthTracker {
  bushId: string | null;
  stealthDurationSec: number;
  ambushEdgeReady: boolean;
  lastLeftBushAtMs: number;
  lastLeftBushId: string | null;
  chainStealthUntilMs: number;
  mirageCooldownUntilMs: number;
  lastAwakeningWarnAtMs: number;
  lastSixthSenseAtMs: number;
}

interface ScopedBushEvent {
  viewerTeams: 1 | 2 | 3; // 1 = Team 1 only, 2 = Team 2 only, 3 = Both
  event: MobaBushVfxEvent;
}

function isDashOrBlinkState(state: string): boolean {
  return (
    state === 'dash' ||
    state === 'dodge' ||
    state === 'blink' ||
    state === 'soru' ||
    state.startsWith('skill_')
  );
}

function isUltOrTransformChargeState(state: string): boolean {
  return (
    state === 'ultimate' ||
    state === 'transform' ||
    state === 'awaken' ||
    state === 'skill_O' ||
    state === 'skill_HAKI_BURST'
  );
}

/**
 * 20-tick server-authoritative Reactive Anime Brush System.
 * Zero Rapier sensors: AABB pre-check -> 2D Polygon/Capsule -> `y <= baseY + maxY`.
 * Filters enemy visibility strictly on the server so hidden coordinates never reach opposing clients.
 */
export class BushServerSystem {
  public readonly bushes = new Map<string, BushRuntimeState>();
  private readonly actorTrackers = new Map<string, ActorStealthTracker>();
  private readonly mirages: Array<MirageAfterimageNetState & { remaining: number }> = [];
  private readonly pendingEvents: ScopedBushEvent[] = [];
  private eventSeq = 1;

  constructor() {
    for (let i = 0; i < REACTIVE_BUSH_CONFIGS.length; i++) {
      const cfg = REACTIVE_BUSH_CONFIGS[i];
      this.bushes.set(cfg.id, {
        config: cfg,
        archetype: cfg.archetype,
        state: 'INTACT',
        stateTimer: 0,
        maxY: cfg.maxY,
        baseY: cfg.baseY,
        charredAfterSmoke: false,
        electricPulseAcc: 0,
        electricSparkTick: false,
        awakeningDangerPulse: false,
        occupantsTeamA: new Set<string>(),
        occupantsTeamB: new Set<string>(),
      });
    }
  }

  private getOrCreateTracker(uid: string): ActorStealthTracker {
    let t = this.actorTrackers.get(uid);
    if (!t) {
      t = {
        bushId: null,
        stealthDurationSec: 0,
        ambushEdgeReady: false,
        lastLeftBushAtMs: 0,
        lastLeftBushId: null,
        chainStealthUntilMs: 0,
        mirageCooldownUntilMs: 0,
        lastAwakeningWarnAtMs: 0,
        lastSixthSenseAtMs: 0,
      };
      this.actorTrackers.set(uid, t);
    }
    return t;
  }

  private pushEvent(
    kind: MobaBushVfxEventKind,
    bush: BushRuntimeState,
    pos: { x: number; y: number; z: number },
    durationSec: number,
    nowMs: number,
    viewerTeams: 1 | 2 | 3 = 3,
    extra?: { facingYaw?: number; fighterId?: string; actorUid?: string }
  ): void {
    if (this.pendingEvents.length >= 64) {
      this.pendingEvents.shift();
    }
    this.pendingEvents.push({
      viewerTeams,
      event: {
        id: `bvx_${this.eventSeq++}`,
        kind,
        bushId: bush.config.id,
        x: Math.round(pos.x * 100) / 100,
        y: Math.round(pos.y * 100) / 100,
        z: Math.round(pos.z * 100) / 100,
        ...(extra?.facingYaw !== undefined ? { facingYaw: extra.facingYaw } : {}),
        ...(extra?.fighterId ? { fighterId: extra.fighterId } : {}),
        ...(extra?.actorUid ? { actorUid: extra.actorUid } : {}),
        durationSec,
        createdAtMs: nowMs,
      },
    });
  }

  public getActorBushId(uid: string): string | null {
    return this.actorTrackers.get(uid)?.bushId ?? null;
  }

  public isAmbushEdgeReady(uid: string): boolean {
    return Boolean(this.actorTrackers.get(uid)?.ambushEdgeReady);
  }

  public consumeAmbushEdge(
    uid: string,
    targetPos: { x: number; y: number; z: number },
    nowMs: number
  ): { triggered: boolean; knockbackBonus: number; hitStopMs: number } {
    const tracker = this.actorTrackers.get(uid);
    if (!tracker || !tracker.ambushEdgeReady) {
      return { triggered: false, knockbackBonus: 0, hitStopMs: 0 };
    }
    tracker.ambushEdgeReady = false;
    tracker.stealthDurationSec = 0;
    const bush = tracker.bushId ? this.bushes.get(tracker.bushId) : undefined;
    if (bush) {
      this.pushEvent('ambush_leaf_slash', bush, targetPos, 0.55, nowMs, 3, { actorUid: uid });
    }
    return {
      triggered: true,
      knockbackBonus: BUSH_BALANCE.ambushEdgeKnockbackBonus,
      hitStopMs: BUSH_BALANCE.ambushEdgeHitStopMs,
    };
  }

  /**
   * Resolves which intact/electrified reactive bush contains (x, y, z) on the server.
   */
  public findActiveBushAt(x: number, y: number, z: number): BushRuntimeState | null {
    // Spatial-grid lookup: only the (usually 0-1) clusters whose AABB touches this 6m cell are tested.
    const cands = getReactiveBushCandidatesAt(x, z);
    for (let i = 0; i < cands.length; i++) {
      const bush = this.bushes.get(cands[i].id);
      if (!bush || (bush.state !== 'INTACT' && bush.state !== 'ELECTRIFIED')) continue;
      if (isPointInsideReactiveBush(x, y, z, bush.config)) {
        return bush;
      }
    }
    return null;
  }

  /**
   * 20Hz simulation step updating bush regrowth timers, occupants, Chain-Stealth,
   * Mirage silhouettes, Awakening regeneration, and Sixth-Sense proximity warnings.
   */
  public update(
    dt: number,
    nowMs: number,
    actors: ReadonlyArray<BushActorUpdateInput>
  ): BushTickResult {
    const awakenGainByUid = new Map<string, number>();

    // 1) Tick Mirage afterimage lifetimes
    for (let i = this.mirages.length - 1; i >= 0; i--) {
      this.mirages[i].remaining -= dt;
      this.mirages[i].remainingSec = Math.max(
        0,
        Math.round(this.mirages[i].remaining * 10) / 10
      );
      if (this.mirages[i].remaining <= 0) {
        this.mirages.splice(i, 1);
      }
    }

    // 2) Clear occupancy & tick elemental/sheared state machine per cluster
    for (const bush of this.bushes.values()) {
      bush.occupantsTeamA.clear();
      bush.occupantsTeamB.clear();
      bush.electricSparkTick = false;
      bush.awakeningDangerPulse = false;

      if (bush.state === 'SHEARED') {
        bush.stateTimer = Math.max(0, bush.stateTimer - dt);
        if (bush.stateTimer <= BUSH_BALANCE.regrowPreviewSec) {
          bush.state = 'REGROWING';
          this.pushEvent(
            'bush_regrowing',
            bush,
            { x: bush.config.x, y: bush.baseY, z: bush.config.z },
            BUSH_BALANCE.regrowPreviewSec,
            nowMs,
            3
          );
        }
      } else if (bush.state === 'REGROWING') {
        bush.stateTimer = Math.max(0, bush.stateTimer - dt);
        if (bush.stateTimer <= 0) {
          bush.state = 'INTACT';
          bush.charredAfterSmoke = false;
        }
      } else if (bush.state === 'SMOKE_SCREEN') {
        bush.stateTimer = Math.max(0, bush.stateTimer - dt);
        if (bush.stateTimer <= 0) {
          bush.state = 'SHEARED';
          bush.charredAfterSmoke = true;
          bush.stateTimer = BUSH_BALANCE.smokeCharredDurationSec;
        }
      } else if (bush.state === 'ELECTRIFIED') {
        bush.stateTimer = Math.max(0, bush.stateTimer - dt);
        bush.electricPulseAcc += dt;
        if (bush.stateTimer <= 0) {
          bush.state = 'INTACT';
          bush.electricPulseAcc = 0;
        }
      }
    }

    // 3) Evaluate each alive hero against bush volumes
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const tracker = this.getOrCreateTracker(a.uid);
      if (!a.alive) {
        tracker.bushId = null;
        tracker.stealthDurationSec = 0;
        tracker.ambushEdgeReady = false;
        tracker.chainStealthUntilMs = 0;
        continue;
      }

      const prevBushId = tracker.bushId;
      const activeBush = this.findActiveBushAt(a.x, a.y, a.z);
      const nextBushId = activeBush ? activeBush.config.id : null;

      if (activeBush) {
        if (a.team === 1) activeBush.occupantsTeamA.add(a.uid);
        else activeBush.occupantsTeamB.add(a.uid);
      }

      // Leaving Bush A
      if (prevBushId && prevBushId !== nextBushId) {
        tracker.lastLeftBushAtMs = nowMs;
        tracker.lastLeftBushId = prevBushId;

        const prevBush = this.bushes.get(prevBushId);
        if (
          prevBush &&
          prevBush.archetype === 'MIRAGE_BAMBOO' &&
          prevBush.state === 'INTACT' &&
          isDashOrBlinkState(a.state) &&
          nowMs >= tracker.mirageCooldownUntilMs
        ) {
          tracker.mirageCooldownUntilMs = nowMs + BUSH_BALANCE.mirageCooldownSec * 1000;
          const mirage: MirageAfterimageNetState & { remaining: number } = {
            id: `mrg_${this.eventSeq++}`,
            bushId: prevBushId,
            fighterId: a.fighterId,
            team: a.team,
            x: Math.round(a.x * 100) / 100,
            y: Math.round(Math.max(prevBush.baseY, a.y) * 100) / 100,
            z: Math.round(a.z * 100) / 100,
            facingYaw: a.facingYaw,
            remainingSec: BUSH_BALANCE.mirageDurationSec,
            remaining: BUSH_BALANCE.mirageDurationSec,
          };
          this.mirages.push(mirage);
          this.pushEvent(
            'mirage_spawn',
            prevBush,
            { x: mirage.x, y: mirage.y, z: mirage.z },
            BUSH_BALANCE.mirageDurationSec,
            nowMs,
            3,
            { facingYaw: a.facingYaw, fighterId: a.fighterId, actorUid: a.uid }
          );
        }
      }

      // Entering Bush B within 0.4s via Dash -> Chain-Stealth continuity!
      if (!prevBushId && nextBushId && activeBush) {
        if (
          tracker.lastLeftBushId &&
          tracker.lastLeftBushId !== nextBushId &&
          nowMs - tracker.lastLeftBushAtMs <= BUSH_BALANCE.chainStealthWindowMs &&
          isDashOrBlinkState(a.state)
        ) {
          tracker.chainStealthUntilMs = nowMs + BUSH_BALANCE.chainStealthWindowMs;
          this.pushEvent(
            'chain_stealth_flash',
            activeBush,
            { x: a.x, y: a.y, z: a.z },
            BUSH_BALANCE.chainStealthFlashSec,
            nowMs,
            3,
            { actorUid: a.uid, fighterId: a.fighterId }
          );
        }
      }

      tracker.bushId = nextBushId;

      if (activeBush) {
        tracker.stealthDurationSec += dt;
        if (tracker.stealthDurationSec >= BUSH_BALANCE.ambushEdgeChargeSec) {
          tracker.ambushEdgeReady = true;
        }

        // Awakening Pulse center grass (+15%/s out-of-combat + >=85% danger tremor)
        if (activeBush.archetype === 'AWAKENING_PULSE') {
          if (!a.inCombat) {
            awakenGainByUid.set(
              a.uid,
              (awakenGainByUid.get(a.uid) ?? 0) + BUSH_BALANCE.awakeningPulseRatePctPerSec * dt
            );
          }
          if (a.awakenPct >= BUSH_BALANCE.awakeningDangerThresholdPct) {
            activeBush.awakeningDangerPulse = true;
            if (nowMs - tracker.lastAwakeningWarnAtMs >= 1_400) {
              tracker.lastAwakeningWarnAtMs = nowMs;
              this.pushEvent(
                'awakening_tremor',
                activeBush,
                { x: activeBush.config.x, y: activeBush.baseY, z: activeBush.config.z },
                0.75,
                nowMs,
                3
              );
            }
          }
        }

        // Sixth-Sense Glint (!) if charging Ult/Transform within <= 7m of an opposing hero
        if (
          isUltOrTransformChargeState(a.state) &&
          nowMs - tracker.lastSixthSenseAtMs >= 1_500
        ) {
          const oppNear = actors.some(
            (other) =>
              other.alive &&
              other.team !== a.team &&
              Math.hypot(other.x - a.x, other.z - a.z) <= BUSH_BALANCE.sixthSenseRangeM
          );
          if (oppNear) {
            tracker.lastSixthSenseAtMs = nowMs;
            const oppTeam: 1 | 2 = a.team === 1 ? 2 : 1;
            this.pushEvent(
              'sixth_sense_glint',
              activeBush,
              { x: a.x, y: a.y + 2.2, z: a.z },
              BUSH_BALANCE.sixthSenseDurationSec,
              nowMs,
              oppTeam
            );
          }
        }
      } else {
        tracker.stealthDurationSec = 0;
        if (nowMs - tracker.lastLeftBushAtMs > 850) {
          tracker.ambushEdgeReady = false;
        }
      }
    }

    // 4) Trigger Electrified periodic spark reveal hints every 1.0s when enemies hide inside
    for (const bush of this.bushes.values()) {
      if (bush.state !== 'ELECTRIFIED') continue;
      if (bush.electricPulseAcc >= BUSH_BALANCE.electrifiedPulseIntervalSec) {
        bush.electricPulseAcc = 0;
        const hasTeamA = bush.occupantsTeamA.size > 0;
        const hasTeamB = bush.occupantsTeamB.size > 0;
        if (hasTeamA || hasTeamB) {
          bush.electricSparkTick = true;
          this.pushEvent(
            'bush_electrified',
            bush,
            { x: bush.config.x, y: bush.baseY + 0.6, z: bush.config.z },
            0.45,
            nowMs,
            3
          );
        }
      }
    }

    return { awakenGainByUid };
  }

  /**
   * Triggers Elemental & Destructible bush reactions when a tagged skill hits an area.
   */
  public applySkillTagToArea(
    x: number,
    z: number,
    hitRadius: number,
    skillTag: BushSkillTag | null,
    nowMs: number
  ): void {
    if (!skillTag) return;
    for (const bush of this.bushes.values()) {
      const canCut =
        bush.archetype === 'ELEMENTAL_DESTRUCTIBLE' || bush.archetype === 'AWAKENING_PULSE';
      if (!canCut) continue;
      if (!circleOverlapsBushXZ(x, z, hitRadius, bush.config)) continue;

      if (skillTag === 'SLASH_HEAVY' || skillTag === 'ULTIMATE') {
        if (bush.state === 'SHEARED' || bush.state === 'REGROWING') continue;
        bush.state = 'SHEARED';
        bush.charredAfterSmoke = false;
        bush.stateTimer = BUSH_BALANCE.shearedDurationSec;
        this.pushEvent(
          'bush_sheared',
          bush,
          { x: bush.config.x, y: bush.baseY + 0.5, z: bush.config.z },
          0.9,
          nowMs,
          3
        );
      } else if (skillTag === 'FIRE' || skillTag === 'EXPLOSIVE') {
        if (bush.state === 'SHEARED' || bush.state === 'REGROWING' || bush.state === 'SMOKE_SCREEN') {
          continue;
        }
        bush.state = 'SMOKE_SCREEN';
        bush.charredAfterSmoke = false;
        bush.stateTimer = BUSH_BALANCE.smokeScreenDurationSec;
        this.pushEvent(
          'bush_smoke',
          bush,
          { x: bush.config.x, y: bush.baseY + 1.0, z: bush.config.z },
          BUSH_BALANCE.smokeScreenDurationSec,
          nowMs,
          3
        );
      } else if (skillTag === 'LIGHTNING' || skillTag === 'HAKI_BURST') {
        if (bush.state === 'SHEARED' || bush.state === 'REGROWING' || bush.state === 'SMOKE_SCREEN') {
          continue;
        }
        bush.state = 'ELECTRIFIED';
        bush.stateTimer = BUSH_BALANCE.electrifiedDurationSec;
        bush.electricPulseAcc = 0;
        bush.electricSparkTick = true;
        this.pushEvent(
          'bush_electrified',
          bush,
          { x: bush.config.x, y: bush.baseY + 0.6, z: bush.config.z },
          0.55,
          nowMs,
          3
        );
      }
    }
  }

  /**
   * Emits a crisp 0.45s white-red manga hit-flash silhouette when a blind skillshot
   * strikes a hidden enemy inside a bush without breaking stealth.
   */
  public onHiddenHeroHitFromOutside(
    bushId: string,
    attackerTeam: 1 | 2,
    victimUid: string,
    fighterId: string,
    x: number,
    y: number,
    z: number,
    facingYaw: number,
    nowMs: number
  ): void {
    const bush = this.bushes.get(bushId) ?? REACTIVE_BUSH_BY_ID.get(bushId);
    if (!bush) return;
    const runtimeBush =
      'config' in bush ? bush : this.bushes.get(bush.id);
    if (!runtimeBush) return;
    this.pushEvent(
      'hit_flash_silhouette',
      runtimeBush,
      { x, y, z },
      BUSH_BALANCE.hitFlashDurationSec,
      nowMs,
      attackerTeam,
      { facingYaw, fighterId, actorUid: victimUid }
    );
  }

  /**
   * Server-authoritative visibility check combining:
   * - Absolute stealth inside INTACT/ELECTRIFIED bushes (including vertical Sky-Mist up to 4.5m)
   * - Same-cluster vision sharing (`clusterId` / `bushId`)
   * - Fast 2.2s reveal on attack/damage
   * - Chain-Stealth 0.4s continuity window during dash transitions
   * - `SMOKE_SCREEN` bidirectional line-of-sight blocking & reduced in-smoke sight
   */
  public isActorVisibleToTeam(
    actor: {
      uid?: string;
      team: 0 | 1 | 2;
      x: number;
      y?: number;
      z: number;
      bushId: string | null;
      lastAttackAtMs: number;
    },
    viewerTeam: 1 | 2,
    visionSources: ReadonlyArray<VisionCircleSource>,
    nowMs: number
  ): boolean {
    if (actor.team === viewerTeam) return true;

    const tracker = actor.uid ? this.actorTrackers.get(actor.uid) : undefined;
    const chainStealthActive = Boolean(tracker && nowMs <= tracker.chainStealthUntilMs);
    const activeBushId = actor.bushId;
    const activeBushState = activeBushId ? this.bushes.get(activeBushId) : undefined;
    const targetInsideStealthBush = Boolean(
      activeBushState &&
        (activeBushState.state === 'INTACT' || activeBushState.state === 'ELECTRIFIED')
    );

    const recentlyAttacked =
      actor.lastAttackAtMs > 0 && nowMs - actor.lastAttackAtMs <= BUSH_BALANCE.attackRevealMs;
    const proxSq = BUSH_BALANCE.proximityRevealRadiusM * BUSH_BALANCE.proximityRevealRadiusM;

    // Collect active smoke screens for line-of-sight blocking
    let smokeInsideTarget: BushRuntimeState | null = null;
    const activeSmokes: BushRuntimeState[] = [];
    for (const b of this.bushes.values()) {
      if (b.state !== 'SMOKE_SCREEN') continue;
      activeSmokes.push(b);
      if (isPointInsideReactiveBush(actor.x, actor.y ?? 0, actor.z, b.config)) {
        smokeInsideTarget = b;
      }
    }

    let seenByAnySource = false;
    let revealedStealth = false;

    for (let i = 0; i < visionSources.length; i++) {
      const src = visionSources[i];
      if (src.team !== viewerTeam) continue;

      const dx = actor.x - src.x;
      const dz = actor.z - src.z;
      const distSq = dx * dx + dz * dz;
      const maxR = smokeInsideTarget
        ? Math.min(src.radius, BUSH_BALANCE.smokeInsideVisionRadiusM)
        : src.radius;
      if (distSq > maxR * maxR) continue;

      // Smoke screen blocks vision rays passing through it unless the source stands in close range of the same smoke
      if (activeSmokes.length > 0) {
        let blockedBySmoke = false;
        for (let s = 0; s < activeSmokes.length; s++) {
          const smk = activeSmokes[s];
          const srcInThisSmoke = isPointInsideReactiveBush(src.x, 0, src.z, smk.config);
          if (srcInThisSmoke) {
            if (
              distSq >
              BUSH_BALANCE.smokeInsideVisionRadiusM * BUSH_BALANCE.smokeInsideVisionRadiusM
            ) {
              blockedBySmoke = true;
              break;
            }
          } else if (segmentIntersectsBushXZ(src.x, src.z, actor.x, actor.z, smk.config)) {
            blockedBySmoke = true;
            break;
          }
        }
        if (blockedBySmoke) continue;
      }

      seenByAnySource = true;

      if (targetInsideStealthBush && activeBushId) {
        if (src.bushId === activeBushId) {
          revealedStealth = true;
          break;
        }
        if (src.canProximityRevealBush !== false && distSq <= proxSq) {
          revealedStealth = true;
          break;
        }
      }
    }

    if (!seenByAnySource) return false;
    if (chainStealthActive && !recentlyAttacked && !revealedStealth) return false;
    if (!targetInsideStealthBush) return true;
    return recentlyAttacked || revealedStealth;
  }

  public getSerializedStates(): MobaBushRuntimeNetState[] {
    const out: MobaBushRuntimeNetState[] = [];
    for (const b of this.bushes.values()) {
      out.push({
        id: b.config.id,
        clusterId: b.config.clusterId,
        archetype: b.archetype,
        state: b.state,
        stateTimer: Math.round(b.stateTimer * 10) / 10,
        maxY: b.maxY,
        baseY: b.baseY,
        awakeningDangerPulse: b.awakeningDangerPulse,
        electricSpark: b.electricSparkTick,
      });
    }
    return out;
  }

  public getActiveMirages(): MirageAfterimageNetState[] {
    return this.mirages.map(({ remaining: _r, ...rest }) => ({ ...rest }));
  }

  public drainEventsForTeam(viewerTeam: 1 | 2): MobaBushVfxEvent[] {
    const out: MobaBushVfxEvent[] = [];
    for (let i = 0; i < this.pendingEvents.length; i++) {
      const item = this.pendingEvents[i];
      if ((item.viewerTeams & viewerTeam) !== 0) {
        out.push(item.event);
      }
    }
    return out;
  }

  public clearPendingEvents(): void {
    this.pendingEvents.length = 0;
  }
}
