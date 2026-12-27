import * as THREE from 'three';
import type { Fighter } from './Fighter';
import type { AIDifficulty, SkillSlot, TrainingDummyMode } from './types';
import { getActiveArenaRadius } from './Arena';
import { resolveNextComboMove } from './combatRules';

interface AIProfile {
  decisionInterval: number;
  guardChance: number;
  skillChance: number;
  transformEagerness: number;
  clashMashRate: number;
  comboExtendChance: number;
}

const PROFILES: Record<AIDifficulty, AIProfile> = {
  rookie: {
    decisionInterval: 0.62,
    guardChance: 0.12,
    skillChance: 0.16,
    transformEagerness: 0.2,
    clashMashRate: 3.4,
    comboExtendChance: 0.22,
  },
  warlord: {
    decisionInterval: 0.38,
    guardChance: 0.30,
    skillChance: 0.34,
    transformEagerness: 0.48,
    clashMashRate: 5.8,
    comboExtendChance: 0.46,
  },
  yonko: {
    decisionInterval: 0.22,
    guardChance: 0.56,
    skillChance: 0.56,
    transformEagerness: 0.78,
    clashMashRate: 8.8,
    comboExtendChance: 0.74,
  },
};

const WARMUP_WEAK_PROFILE: AIProfile = {
  decisionInterval: 1.35,
  guardChance: 0.05,
  skillChance: 0.08,
  transformEagerness: 0.0,
  clashMashRate: 2.0,
  comboExtendChance: 0.05,
};

const _move = new THREE.Vector3();

/**
 * Smart FSM AI Controller with 3 distinct difficulties (Rookie / Warlord / Yonko)
 * plus dedicated Training Lab Dummy behaviors (Stand, Guard All, Auto-Parry, Jump, CPU Spar).
 */
export class AIController {
  private decisionTimer = 0.6;
  private guardHoldTimer = 0;
  private jumpLoopTimer = 0;
  private strafeSign = 1;
  private clashAcc = 0;

  public reset(): void {
    this.decisionTimer = 0.75;
    this.guardHoldTimer = 0;
    this.jumpLoopTimer = 0.4;
    this.strafeSign = Math.random() < 0.5 ? 1 : -1;
    this.clashAcc = 0;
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
    difficulty: AIDifficulty
  ): THREE.Vector3 {
    _move.set(0, 0, 0);
    if (mode === 'cpu_spar') {
      return this.computeMoveAndAct(dt, nowMs, dummy, player, difficulty);
    }

    // Keep dummy safely inside island if knocked toward cliff edge
    const distFromCenter = Math.hypot(dummy.position.x, dummy.position.z);
    if (distFromCenter > getActiveArenaRadius() - 3.0) {
      _move.set(-dummy.position.x, 0, -dummy.position.z).normalize();
      return _move;
    }

    if (mode === 'stand') {
      dummy.stopGuard();
      return _move;
    }

    if (mode === 'guard_all') {
      dummy.stamina = dummy.maxStamina;
      if (dummy.canAct()) {
        dummy.startGuard(nowMs - 500); // Normal block (outside Perfect Parry window)
      }
      return _move;
    }

    if (mode === 'auto_parry') {
      dummy.stamina = dummy.maxStamina;
      const incoming =
        player.state === 'attack' ||
        player.state === 'skill' ||
        player.state === 'ultimate';
      if (incoming && dummy.position.distanceTo(player.position) < 9.5) {
        dummy.guardStartTimeMs = nowMs; // Fresh timestamp triggers Observation Haki Perfect Parry!
        dummy.state = 'guard';
      } else {
        dummy.stopGuard();
      }
      return _move;
    }

    if (mode === 'jump') {
      dummy.stopGuard();
      this.jumpLoopTimer -= dt;
      if (this.jumpLoopTimer <= 0 && dummy.isGrounded && dummy.canAct()) {
        dummy.tryJump();
        this.jumpLoopTimer = 0.85;
      }
      return _move;
    }

    return _move;
  }

  public computeMoveAndAct(
    dt: number,
    nowMs: number,
    ai: Fighter,
    target: Fighter,
    difficulty: AIDifficulty,
    weakWarmup = false
  ): THREE.Vector3 {
    _move.set(0, 0, 0);
    if (ai.state === 'ko' || target.state === 'ko') return _move;

    const prof = weakWarmup ? WARMUP_WEAK_PROFILE : PROFILES[difficulty];
    const toTarget = target.position.clone().sub(ai.position);
    toTarget.y = 0;
    const dist = toTarget.length();
    const dirToTarget =
      dist > 0.05 ? toTarget.clone().divideScalar(dist) : new THREE.Vector3(1, 0, 0);

    // 1. Cliff-edge self-preservation
    const distFromCenter = Math.hypot(ai.position.x, ai.position.z);
    if (distFromCenter > getActiveArenaRadius() - 3.6) {
      const toCenter = new THREE.Vector3(-ai.position.x, 0, -ai.position.z).normalize();
      _move.copy(toCenter);
      if (ai.position.y < -0.2 && ai.spec.id === 'sanji') {
        ai.tryJump();
      }
      return _move;
    }

    // 2. Maintain active guard if holding
    if (this.guardHoldTimer > 0) {
      this.guardHoldTimer -= dt;
      ai.startGuard(nowMs);
      if (this.guardHoldTimer <= 0) {
        ai.stopGuard();
      }
      return _move;
    }

    // 3. Reactive defense when player swings nearby
    if (
      (target.state === 'attack' || target.state === 'skill') &&
      dist < 6.4 &&
      ai.canAct() &&
      Math.random() < prof.guardChance * dt * 8
    ) {
      ai.startGuard(nowMs);
      this.guardHoldTimer = 0.28 + Math.random() * 0.22;
      return _move;
    }

    // 4. Periodic tactical decision making
    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = prof.decisionInterval * (0.75 + Math.random() * 0.5);
      if (Math.random() < 0.28) this.strafeSign *= -1;

      const nextTier = ai.formIndex + 1;
      if (
        nextTier < ai.spec.forms.length &&
        ai.haki >= ai.spec.forms[nextTier].hakiCost &&
        Math.random() < prof.transformEagerness
      ) {
        ai.tryTransform(nextTier, target, false);
        return _move;
      }

      // Occasionally toggle Gear 4 Boundman <-> Snakeman when CPU plays Luffy
      if (ai.currentForm.id === 'luffy_gear4' && Math.random() < 0.22) {
        ai.tryToggleGear4SubMode();
      }

      if (
        (ai.state === 'hitstun' || ai.state === 'launched') &&
        ai.haki >= 45 &&
        difficulty !== 'rookie' &&
        Math.random() < 0.35
      ) {
        ai.tryConquerorBurst(target);
        return _move;
      }

      // 1. Combo Finisher Execution when AI reaches 20+ hits!
      if (ai.comboFinisherReady && dist < 9.5 && (ai.canAct() || ai.canHitCancel())) {
        if (ai.startConditionalSkill('F_finisher', target.position, false)) {
          return _move;
        }
      }

      // 2. Desperation Art ("ĐƯỜNG CÙNG") at HP <= 15%!
      if (
        ai.desperationReady &&
        !ai.desperationUsed &&
        dist < 11.5 &&
        ai.canAct() &&
        Math.random() < (difficulty === 'rookie' ? 0.45 : 0.85)
      ) {
        if (ai.startConditionalSkill('P_desperation', target.position, false)) {
          return _move;
        }
      }

      // 3. Aimed ultimate — especially eager when opponent HP <= 45%!
      const targetLowHp = target.hp / Math.max(1, target.maxHp) <= 0.45;
      if (
        !weakWarmup &&
        ai.rage >= (ai.activeSkills.O_ult.rageCost ?? 300) &&
        dist < 11.5 &&
        ai.canAct() &&
        Math.random() < (targetLowHp ? 0.88 : 0.42)
      ) {
        if (ai.startBotUltimate(target.position)) {
          return _move;
        }
      }

      // 4. Crisis Awakened Super (HP <= 35% & 100 Rage)
      if (
        ai.isAwakened &&
        ai.rage >= 100 &&
        dist < 9.5 &&
        ai.canAct() &&
        Math.random() < 0.45
      ) {
        if (ai.startConditionalSkill('Y_awakened', target.position, false)) {
          return _move;
        }
      }

      // 5. Tiered Skill Selection: Normal (0 Rage) vs EX (100 Rage) vs Super (200 Rage)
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
        if (ai.startSkill(chosen, target.position, false)) {
          return _move;
        }
      }

      if (
        dist < 4.5 &&
        (ai.canAct() ||
          (ai.state === 'attack' && Math.random() < prof.comboExtendChance))
      ) {
        const nextBtn: 'J' | 'L' = Math.random() < 0.7 ? 'J' : 'L';
        const fwd = nextBtn === 'L' && Math.random() < 0.35;
        const moveId = resolveNextComboMove(
          ai.comboChain,
          nextBtn,
          !ai.isGrounded,
          false,
          fwd,
          false
        );
        ai.startComboMove(moveId, nextBtn, target.position);
        return _move;
      }

      if (dist > 7.5 && dist < 15 && ai.stamina > 35 && Math.random() < 0.38) {
        ai.tryDash(dirToTarget, target.position);
        return _move;
      }
    }

    // 5. Continuous tactical movement
    if (dist > 3.6) {
      const perp = new THREE.Vector3(
        -dirToTarget.z * this.strafeSign,
        0,
        dirToTarget.x * this.strafeSign
      );
      _move
        .copy(dirToTarget)
        .addScaledVector(perp, dist < 6.5 ? 0.45 : 0.15)
        .normalize();
    } else if (dist < 2.1) {
      _move.copy(dirToTarget).multiplyScalar(-0.5);
    }

    return _move;
  }
}
