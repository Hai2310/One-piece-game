import * as THREE from 'three';
import * as YUKA from 'yuka';
import type { Fighter } from './Fighter';
import type { AIDifficulty, SkillSlot, TrainingDummyMode } from './types';
import { getActiveArenaRadius } from './Arena';
import { resolveNextComboMove } from './combatRules';

interface AIProfile {
  decisionInterval: number;
  guardChance: number;
  parryChance: number;
  skillChance: number;
  awakenEagerness: number;
  clashMashRate: number;
  comboExtendChance: number;
  aerialChaseChance: number;
}

const PROFILES: Record<AIDifficulty, AIProfile> = {
  rookie: {
    decisionInterval: 0.64,
    guardChance: 0.12,
    parryChance: 0.02,
    skillChance: 0.16,
    awakenEagerness: 0.22,
    clashMashRate: 3.4,
    comboExtendChance: 0.22,
    aerialChaseChance: 0.08,
  },
  warlord: {
    decisionInterval: 0.4,
    guardChance: 0.28,
    parryChance: 0.1,
    skillChance: 0.34,
    awakenEagerness: 0.52,
    clashMashRate: 5.8,
    comboExtendChance: 0.44,
    aerialChaseChance: 0.3,
  },
  yonko: {
    decisionInterval: 0.22,
    guardChance: 0.58,
    parryChance: 0.32,
    skillChance: 0.58,
    awakenEagerness: 0.82,
    clashMashRate: 8.8,
    comboExtendChance: 0.72,
    aerialChaseChance: 0.64,
  },
};

const WARMUP_WEAK_PROFILE: AIProfile = {
  decisionInterval: 1.35,
  guardChance: 0.05,
  parryChance: 0,
  skillChance: 0.08,
  awakenEagerness: 0,
  clashMashRate: 1.5,
  comboExtendChance: 0.05,
  aerialChaseChance: 0,
};

export interface AITacticalHooks {
  onTriggerAwakenButton?: () => boolean;
  onTriggerAssist?: () => boolean;
  onTriggerSwitch?: () => boolean;
  onTriggerAerialChase?: () => boolean;
  hasIncomingProjectileNearby?: () => boolean;
}

/**
 * Yuka Vehicle entity wrapping the 3D Fighter with `YUKA.StateMachine` & `YUKA.SteeringManager`!
 */
class FighterAIVehicle extends YUKA.Vehicle {
  public readonly stateMachine: YUKA.StateMachine<FighterAIVehicle>;
  public readonly seekBehavior: YUKA.SeekBehavior;
  public readonly arriveBehavior: YUKA.ArriveBehavior;
  public fighter!: Fighter;
  public opponent!: Fighter;
  public difficulty: AIDifficulty = 'warlord';
  public weakWarmup = false;
  public nowMs = 0;
  public dt = 0.016;
  public strafeSign = 1;
  public hooks: AITacticalHooks = {};

  constructor() {
    super();
    this.maxSpeed = 12;
    this.maxForce = 28;
    this.updateOrientation = false;

    this.seekBehavior = new YUKA.SeekBehavior(new YUKA.Vector3());
    this.arriveBehavior = new YUKA.ArriveBehavior(new YUKA.Vector3(), 2, 2.8);
    this.seekBehavior.active = false;
    this.arriveBehavior.active = true;
    this.steering.add(this.seekBehavior);
    this.steering.add(this.arriveBehavior);

    this.stateMachine = new YUKA.StateMachine(this);
    this.stateMachine.add('NEUTRAL_SPACING', new NeutralSpacingState());
    this.stateMachine.add('OFFENSIVE_RUSH', new OffensiveRushState());
    this.stateMachine.add('OBSERVATION_DEFENSE', new ObservationDefenseState());
    this.stateMachine.add('AWAKEN_OVERDRIVE', new AwakenOverdriveState());
    this.stateMachine.changeTo('NEUTRAL_SPACING');
  }

  public get profile(): AIProfile {
    return this.weakWarmup ? WARMUP_WEAK_PROFILE : PROFILES[this.difficulty];
  }

  public get distToOpponent(): number {
    return this.fighter.position.distanceTo(this.opponent.position);
  }
}

class NeutralSpacingState extends YUKA.State<FighterAIVehicle> {
  override enter(v: FighterAIVehicle): void {
    v.arriveBehavior.active = true;
    v.seekBehavior.active = false;
  }

  override execute(v: FighterAIVehicle): void {
    const ai = v.fighter;
    const opp = v.opponent;
    const dist = v.distToOpponent;

    if (
      (ai.rage >= 150 || ai.haki >= 50) &&
      ai.formIndex < ai.spec.forms.length - 1 &&
      Math.random() < v.profile.awakenEagerness
    ) {
      v.stateMachine.changeTo('AWAKEN_OVERDRIVE');
      return;
    }

    if (
      (opp.state === 'attack' || opp.state === 'skill' || opp.state === 'ultimate') &&
      dist < 7.2
    ) {
      v.stateMachine.changeTo('OBSERVATION_DEFENSE');
      return;
    }

    if (dist < 6.2 || ai.rage >= 200) {
      v.stateMachine.changeTo('OFFENSIVE_RUSH');
    }
  }

  override exit(_v: FighterAIVehicle): void {}
}

class ObservationDefenseState extends YUKA.State<FighterAIVehicle> {
  override enter(v: FighterAIVehicle): void {
    v.arriveBehavior.active = false;
    v.seekBehavior.active = false;
  }

  override execute(v: FighterAIVehicle): void {
    const ai = v.fighter;
    const opp = v.opponent;
    const dist = v.distToOpponent;

    // Yonko / Warlord Soru Dodge against incoming ranged beams/slashes
    if (
      v.hooks.hasIncomingProjectileNearby?.() &&
      ai.stamina >= 22 &&
      ai.canAct() &&
      v.difficulty !== 'rookie'
    ) {
      const sideDir = new THREE.Vector3(
        -(opp.position.z - ai.position.z),
        0,
        opp.position.x - ai.position.x
      ).normalize();
      ai.tryDash(sideDir, opp.position);
      v.stateMachine.changeTo('OFFENSIVE_RUSH');
      return;
    }

    // Conqueror's Burst escape when trapped in combo
    if (
      (ai.state === 'hitstun' || ai.state === 'launched') &&
      ai.haki >= 45 &&
      v.difficulty !== 'rookie' &&
      Math.random() < 0.42
    ) {
      ai.tryConquerorBurst(opp);
      v.stateMachine.changeTo('NEUTRAL_SPACING');
      return;
    }

    // Observation Haki Perfect Guard (`K`) or Standard Guard
    if (ai.canAct() && dist < 7.0) {
      if (Math.random() < v.profile.parryChance) {
        ai.guardStartTimeMs = v.nowMs;
        ai.state = 'guard';
      } else if (Math.random() < v.profile.guardChance) {
        ai.startGuard(v.nowMs - 320);
      }
    }

    if (opp.state !== 'attack' && opp.state !== 'skill' && opp.state !== 'ultimate') {
      ai.stopGuard();
      v.stateMachine.changeTo('OFFENSIVE_RUSH');
    }
  }

  override exit(v: FighterAIVehicle): void {
    v.fighter.stopGuard();
  }
}

class AwakenOverdriveState extends YUKA.State<FighterAIVehicle> {
  override enter(v: FighterAIVehicle): void {
    v.seekBehavior.active = true;
    v.arriveBehavior.active = false;
  }

  override execute(v: FighterAIVehicle): void {
    const ai = v.fighter;
    const opp = v.opponent;

    if (ai.canAct()) {
      const triggered = v.hooks.onTriggerAwakenButton
        ? v.hooks.onTriggerAwakenButton()
        : ai.tryTransform(Math.min(ai.spec.forms.length - 1, ai.formIndex + 1), opp, false);
      if (triggered) {
        v.stateMachine.changeTo('OFFENSIVE_RUSH');
        return;
      }
    }
    v.stateMachine.changeTo('OFFENSIVE_RUSH');
  }

  override exit(_v: FighterAIVehicle): void {}
}

class OffensiveRushState extends YUKA.State<FighterAIVehicle> {
  override enter(v: FighterAIVehicle): void {
    v.seekBehavior.active = true;
    v.arriveBehavior.active = false;
  }

  override execute(v: FighterAIVehicle): void {
    const ai = v.fighter;
    const opp = v.opponent;
    const dist = v.distToOpponent;
    const prof = v.profile;

    // 1. Jump Force High-Speed Aerial Chase when opponent is launched into the air!
    if (
      opp.state === 'launched' &&
      ai.stamina >= 20 &&
      Math.random() < prof.aerialChaseChance &&
      v.hooks.onTriggerAerialChase?.()
    ) {
      return;
    }

    // 2. 20-Hit Combo Execution Finisher [F]
    if (ai.comboFinisherReady && dist < 9.5 && (ai.canAct() || ai.canHitCancel())) {
      if (ai.startConditionalSkill('F_finisher', opp.position, false)) return;
    }

    // 3. Desperation Art ("ĐƯỜNG CÙNG") at <= 15% HP
    if (
      ai.desperationReady &&
      !ai.desperationUsed &&
      dist < 11.5 &&
      ai.canAct() &&
      Math.random() < (v.difficulty === 'rookie' ? 0.45 : 0.88)
    ) {
      if (ai.startConditionalSkill('P_desperation', opp.position, false)) return;
    }

    // 4. Aimed Ultimate (300 Rage)
    const targetLowHp = opp.hp / Math.max(1, opp.maxHp) <= 0.48;
    if (
      ai.rage >= 300 &&
      dist < 12.0 &&
      ai.canAct() &&
      Math.random() < (targetLowHp ? 0.9 : 0.46)
    ) {
      if (ai.startBotUltimate(opp.position)) return;
    }

    // 5. Crisis Awakened Super [Y]
    if (ai.isAwakened && ai.rage >= 100 && dist < 9.5 && ai.canAct() && Math.random() < 0.48) {
      if (ai.startConditionalSkill('Y_awakened', opp.position, false)) return;
    }

    // 6. Toggle Gear 4 Boundman <-> Snakeman occasionally
    if (ai.currentForm.id === 'luffy_gear4' && Math.random() < 0.18) {
      ai.tryToggleGear4SubMode();
    }

    // 7. Tiered Form Skills (Normal / EX / Super)
    if (ai.canAct() && Math.random() < prof.skillChance) {
      const normalSlots: SkillSlot[] = ['W_U', 'S_U', 'S_I'];
      const exAndNormal: SkillSlot[] = ['U_neutral', 'W_U', 'S_U', 'S_I'];
      const superPool: SkillSlot[] =
        dist > 6.5
          ? ['W_I', 'U_neutral', 'W_U']
          : ['I_neutral', 'W_I', 'U_neutral', 'S_U', 'S_I'];
      const slots =
        ai.rage >= 200 && (!targetLowHp || ai.rage < 260)
          ? superPool
          : ai.rage >= 100
            ? exAndNormal
            : normalSlots;
      const chosen = slots[Math.floor(Math.random() * slots.length)];
      if (ai.startSkill(chosen, opp.position, false)) return;
    }

    // 8. Close-quarters & Mid-air Combo Chains (`J-J-L` Sky Launcher -> Air Meteor Slam)
    if (
      dist < 4.7 &&
      (ai.canAct() || (ai.state === 'attack' && Math.random() < prof.comboExtendChance))
    ) {
      const wantLauncher = ai.comboChain.length === 2 && v.difficulty !== 'rookie';
      const nextBtn: 'J' | 'L' = wantLauncher || Math.random() < 0.32 ? 'L' : 'J';
      const fwd = nextBtn === 'L' && Math.random() < 0.38;
      const moveId = resolveNextComboMove(
        ai.comboChain,
        nextBtn,
        !ai.isGrounded,
        false,
        fwd,
        false
      );
      ai.startComboMove(moveId, nextBtn, opp.position);
      return;
    }

    // 9. Soru Gap-Closer Dash
    if (dist > 7.5 && dist < 15.5 && ai.stamina > 34 && Math.random() < 0.42) {
      const dir = opp.position.clone().sub(ai.position).setY(0).normalize();
      ai.tryDash(dir, opp.position);
    }

    if (dist > 9.5) {
      v.stateMachine.changeTo('NEUTRAL_SPACING');
    }
  }

  override exit(_v: FighterAIVehicle): void {}
}

const _outMove = new THREE.Vector3();

/**
 * Goal-Driven & StateMachine Game AI powered by `yuka` (`Mugen87/yuka`).
 * Replaces simple branching with `YUKA.EntityManager`, `YUKA.Vehicle` steering, and `YUKA.StateMachine`
 * across Rookie, Warlord, and Yonko tiers plus Training Lab Dummy modes.
 */
export class YukaFighterAI {
  private entityManager = new YUKA.EntityManager();
  private vehicle = new FighterAIVehicle();
  private decisionTimer = 0.5;
  private jumpLoopTimer = 0.4;
  private clashAcc = 0;

  constructor() {
    this.entityManager.add(this.vehicle);
  }

  public reset(): void {
    this.decisionTimer = 0.55;
    this.jumpLoopTimer = 0.4;
    this.clashAcc = 0;
    this.vehicle.strafeSign = Math.random() < 0.5 ? 1 : -1;
    this.vehicle.velocity.set(0, 0, 0);
    this.vehicle.stateMachine.changeTo('NEUTRAL_SPACING');
  }

  public updateHakiClash(dt: number, difficulty: AIDifficulty): number {
    const rate = PROFILES[difficulty].clashMashRate;
    this.clashAcc += dt * rate;
    const taps = Math.floor(this.clashAcc);
    this.clashAcc -= taps;
    return taps;
  }

  public computeTrainingDummy(
    dt: number,
    nowMs: number,
    dummy: Fighter,
    player: Fighter,
    mode: TrainingDummyMode,
    difficulty: AIDifficulty,
    hooks?: AITacticalHooks
  ): THREE.Vector3 {
    _outMove.set(0, 0, 0);
    if (mode === 'cpu_spar') {
      return this.computeMoveAndAct(dt, nowMs, dummy, player, difficulty, hooks);
    }

    const distFromCenter = Math.hypot(dummy.position.x, dummy.position.z);
    if (distFromCenter > getActiveArenaRadius() - 3.0) {
      _outMove.set(-dummy.position.x, 0, -dummy.position.z).normalize();
      return _outMove;
    }

    if (mode === 'stand') {
      dummy.stopGuard();
      return _outMove;
    }

    if (mode === 'guard_all') {
      dummy.stamina = dummy.maxStamina;
      if (dummy.canAct()) {
        dummy.startGuard(nowMs - 500);
      }
      return _outMove;
    }

    if (mode === 'auto_parry') {
      dummy.stamina = dummy.maxStamina;
      const incoming =
        player.state === 'attack' ||
        player.state === 'skill' ||
        player.state === 'ultimate';
      if (incoming && dummy.position.distanceTo(player.position) < 9.5) {
        dummy.guardStartTimeMs = nowMs;
        dummy.state = 'guard';
      } else {
        dummy.stopGuard();
      }
      return _outMove;
    }

    if (mode === 'jump') {
      dummy.stopGuard();
      this.jumpLoopTimer -= dt;
      if (this.jumpLoopTimer <= 0 && dummy.isGrounded && dummy.canAct()) {
        dummy.tryJump();
        this.jumpLoopTimer = 0.85;
      }
      return _outMove;
    }

    return _outMove;
  }

  public computeMoveAndAct(
    dt: number,
    nowMs: number,
    ai: Fighter,
    target: Fighter,
    difficulty: AIDifficulty,
    hooks?: AITacticalHooks,
    weakWarmup = false
  ): THREE.Vector3 {
    _outMove.set(0, 0, 0);
    if (ai.state === 'ko' || target.state === 'ko') return _outMove;

    // 1. Cliff-edge self-preservation
    const distFromCenter = Math.hypot(ai.position.x, ai.position.z);
    if (distFromCenter > getActiveArenaRadius() - 3.6) {
      _outMove.set(-ai.position.x, 0, -ai.position.z).normalize();
      if (ai.position.y < -0.2 && ai.spec.id === 'sanji') {
        ai.tryJump();
      }
      return _outMove;
    }

    // 2. Sync Yuka Vehicle coordinates with Three.js Fighter & Target
    const v = this.vehicle;
    v.fighter = ai;
    v.opponent = target;
    v.difficulty = difficulty;
    v.weakWarmup = weakWarmup;
    v.nowMs = nowMs;
    v.dt = dt;
    v.hooks = hooks ?? {};
    v.position.set(ai.position.x, 0, ai.position.z);
    v.seekBehavior.target.set(target.position.x, 0, target.position.z);
    v.arriveBehavior.target.set(target.position.x, 0, target.position.z);

    // Advance Yuka EntityManager steering physics
    this.entityManager.update(dt);

    // 3. Tick Yuka StateMachine at difficulty-calibrated reaction cadence
    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = v.profile.decisionInterval * (0.75 + Math.random() * 0.45);
      if (Math.random() < 0.28) v.strafeSign *= -1;
      v.stateMachine.update();
    }

    if (ai.state === 'guard') {
      return _outMove;
    }

    // 4. Convert Yuka steering velocity + lateral tactical strafing into normalized movement vector
    const dist = ai.position.distanceTo(target.position);
    if (dist > 3.4) {
      _outMove.set(v.velocity.x, 0, v.velocity.z);
      if (_outMove.lengthSq() < 0.01) {
        _outMove.set(target.position.x - ai.position.x, 0, target.position.z - ai.position.z);
      }
      _outMove.normalize();
      const perpX = -_outMove.z * v.strafeSign;
      const perpZ = _outMove.x * v.strafeSign;
      const strafeWeight = dist < 6.8 ? 0.46 : 0.16;
      _outMove.x += perpX * strafeWeight;
      _outMove.z += perpZ * strafeWeight;
      _outMove.normalize();
    } else if (dist < 2.05) {
      _outMove
        .set(ai.position.x - target.position.x, 0, ai.position.z - target.position.z)
        .normalize()
        .multiplyScalar(0.5);
    }

    return _outMove;
  }
}
