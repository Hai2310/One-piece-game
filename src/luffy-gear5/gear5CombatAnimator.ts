import * as THREE from 'three';
import type { FaceTargetState } from './gear5FaceRig.ts';

export type Gear5ActionId =
  | 'stance'
  | 'combo'
  | 'punch'
  | 'gatling'
  | 'kick'
  | 'run'
  | 'block'
  | 'jump_smash';

export interface Gear5ActionMeta {
  id: Gear5ActionId;
  label: string;
  shortcut: string;
}

export const GEAR5_ACTIONS: Gear5ActionMeta[] = [
  { id: 'combo', label: 'Combo Đấm-Đá', shortcut: '1' },
  { id: 'punch', label: 'Đấm Pistol', shortcut: '2' },
  { id: 'gatling', label: 'Đấm Gatling', shortcut: '3' },
  { id: 'kick', label: 'Đá Quét', shortcut: '4' },
  { id: 'run', label: 'Chạy chiến đấu', shortcut: '5' },
  { id: 'jump_smash', label: 'Nhảy Đập', shortcut: '6' },
  { id: 'block', label: 'Phòng thủ', shortcut: '7' },
  { id: 'stance', label: 'Thủ thế', shortcut: '8' },
];

export type BoneName =
  | 'Root'
  | 'Hips'
  | 'Spine'
  | 'Chest'
  | 'Neck'
  | 'Head'
  | 'RightShoulder'
  | 'RightUpperArm'
  | 'RightForeArm'
  | 'RightHand'
  | 'LeftShoulder'
  | 'LeftUpperArm'
  | 'LeftForeArm'
  | 'LeftHand'
  | 'RightUpLeg'
  | 'RightLeg'
  | 'RightFoot'
  | 'LeftUpLeg'
  | 'LeftLeg'
  | 'LeftFoot'
  | 'Aura'
  | 'Sash';

interface PoseGoal {
  rot: Partial<Record<BoneName, [number, number, number]>>;
  scale?: Partial<Record<BoneName, [number, number, number]>>;
  hipsOffset?: [number, number, number];
  face: FaceTargetState;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Procedural skeletal combat animator for the 22-bone Gear 5 Luffy rig.
 * Bind-pose local coordinates: +X forward, +Y up, +Z right, -Z left.
 */
export class Gear5CombatAnimator {
  private readonly bones = new Map<BoneName, THREE.Bone>();
  private readonly restPositions = new Map<BoneName, THREE.Vector3>();
  private action: Gear5ActionId = 'combo';
  private elapsed = 0;
  private speed = 1;
  private paused = false;
  private lastImpactPhase = -1;

  private currentFaceTarget: FaceTargetState = {
    jaw: 0.25,
    smile: 0.65,
    browFrown: 0,
    browRaise: 0.45,
    squint: 0.15,
  };

  private readonly onImpact?: (kind: 'punch' | 'kick' | 'smash', worldPos: THREE.Vector3) => void;
  private readonly tmpVec = new THREE.Vector3();

  constructor(
    skeleton: THREE.Skeleton,
    onImpact?: (kind: 'punch' | 'kick' | 'smash', worldPos: THREE.Vector3) => void,
  ) {
    this.onImpact = onImpact;
    for (const bone of skeleton.bones) {
      const name = bone.name as BoneName;
      this.bones.set(name, bone);
      this.restPositions.set(name, bone.position.clone());
    }
  }

  public setAction(next: Gear5ActionId): void {
    if (this.action === next) return;
    this.action = next;
    this.elapsed = 0;
    this.lastImpactPhase = -1;
  }

  public getAction(): Gear5ActionId {
    return this.action;
  }

  public getFaceTarget(): FaceTargetState {
    return this.currentFaceTarget;
  }

  public setSpeed(speed: number): void {
    this.speed = speed;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  private emitImpactOnce(slot: number, kind: 'punch' | 'kick' | 'smash', boneName: BoneName): void {
    if (this.lastImpactPhase === slot) return;
    this.lastImpactPhase = slot;
    const bone = this.bones.get(boneName);
    if (!bone || !this.onImpact) return;
    bone.getWorldPosition(this.tmpVec);
    this.onImpact(kind, this.tmpVec.clone());
  }

  public update(dt: number): void {
    if (!this.paused) {
      this.elapsed += dt * this.speed;
    }

    const goal = this.evaluateAction(this.action, this.elapsed);
    this.currentFaceTarget = goal.face;

    const rotAlpha = 1 - Math.exp(-16 * dt);
    const scaleAlpha = 1 - Math.exp(-18 * dt);

    for (const [name, bone] of this.bones) {
      const targetRot = goal.rot[name];
      const rx = targetRot ? targetRot[0] : 0;
      const ry = targetRot ? targetRot[1] : 0;
      const rz = targetRot ? targetRot[2] : 0;

      bone.rotation.x = THREE.MathUtils.lerp(bone.rotation.x, rx, rotAlpha);
      bone.rotation.y = THREE.MathUtils.lerp(bone.rotation.y, ry, rotAlpha);
      bone.rotation.z = THREE.MathUtils.lerp(bone.rotation.z, rz, rotAlpha);

      const targetScale = goal.scale?.[name];
      const sx = targetScale ? targetScale[0] : 1;
      const sy = targetScale ? targetScale[1] : 1;
      const sz = targetScale ? targetScale[2] : 1;
      bone.scale.x = THREE.MathUtils.lerp(bone.scale.x, sx, scaleAlpha);
      bone.scale.y = THREE.MathUtils.lerp(bone.scale.y, sy, scaleAlpha);
      bone.scale.z = THREE.MathUtils.lerp(bone.scale.z, sz, scaleAlpha);
    }

    const hips = this.bones.get('Hips');
    const restHips = this.restPositions.get('Hips');
    if (hips && restHips) {
      const off = goal.hipsOffset ?? [0, 0, 0];
      hips.position.x = THREE.MathUtils.lerp(hips.position.x, restHips.x + off[0], rotAlpha);
      hips.position.y = THREE.MathUtils.lerp(hips.position.y, restHips.y + off[1], rotAlpha);
      hips.position.z = THREE.MathUtils.lerp(hips.position.z, restHips.z + off[2], rotAlpha);
    }
  }

  private evaluateAction(action: Gear5ActionId, t: number): PoseGoal {
    switch (action) {
      case 'stance':
        return this.evalStance(t);
      case 'punch':
        return this.evalPunch(t, 1.15);
      case 'gatling':
        return this.evalGatling(t);
      case 'kick':
        return this.evalKick(t, 1.3);
      case 'run':
        return this.evalRun(t);
      case 'block':
        return this.evalBlock(t);
      case 'jump_smash':
        return this.evalJumpSmash(t, 1.5);
      case 'combo':
        return this.evalCombo(t);
    }
  }

  private evalStance(t: number): PoseGoal {
    const b = Math.sin(t * 3.4);
    const b2 = Math.cos(t * 1.7);
    const laughPulse = Math.sin(t * 7.8) * 0.5 + 0.5;
    return {
      hipsOffset: [0, -0.02 + b * 0.011, 0],
      rot: {
        Hips: [0, -0.16 + b2 * 0.04, 0],
        Spine: [0, 0.08, -0.07 + b * 0.03],
        Chest: [0, 0.1, -0.04 + b * 0.03],
        Head: [b2 * 0.05, 0.02, 0.06 - b * 0.035],
        RightShoulder: [0, 0.1, 0.08],
        RightUpperArm: [-0.22, 0.24, 0.78 + b * 0.08],
        RightForeArm: [0.1, 0, 1.35 + b * 0.08],
        RightHand: [0, 0, 0.12],
        LeftShoulder: [0, -0.1, 0.08],
        LeftUpperArm: [0.22, -0.24, 0.96 - b * 0.08],
        LeftForeArm: [-0.1, 0, 1.26 - b * 0.06],
        LeftHand: [0, 0, 0.12],
        RightUpLeg: [-0.12, 0.1, 0.28 + b * 0.04],
        RightLeg: [0, 0, -0.4 - b * 0.05],
        RightFoot: [0, 0, 0.14],
        LeftUpLeg: [0.12, -0.08, -0.16 + b * 0.04],
        LeftLeg: [0, 0, -0.28 - b * 0.04],
        LeftFoot: [0, 0, 0.36],
        Aura: [b2 * 0.06, Math.sin(t * 1.4) * 0.1, b * 0.05],
        Sash: [0.08 + b2 * 0.07, 0, -0.06 + b * 0.05],
      },
      face: {
        jaw: 0.18 + laughPulse * 0.45,
        smile: 0.72 + b * 0.14,
        browFrown: 0,
        browRaise: 0.45 + laughPulse * 0.3,
        squint: 0.18 + laughPulse * 0.22,
      },
    };
  }

  private evalPunch(t: number, duration: number, mirrorLeft = false): PoseGoal {
    const cycle = Math.floor(t / duration);
    const p = (t % duration) / duration;
    const dir = mirrorLeft ? -1 : 1;

    // 0..0.16 wind-up | 0.16..0.30 explosive strike | 0.30..0.72 full straight rubber punch | 0.72..1.0 recover
    const wind = smoothstep(0.0, 0.14, p) * (1 - smoothstep(0.14, 0.24, p));
    const strike = smoothstep(0.16, 0.3, p) * (1 - smoothstep(0.72, 0.94, p));

    if (p >= 0.26 && p <= 0.4) {
      this.emitImpactOnce(cycle * 10 + (mirrorLeft ? 2 : 1), 'punch', mirrorLeft ? 'LeftHand' : 'RightHand');
    }

    const stretch = 1 + strike * 1.25;
    const fistBoost = 1 + strike * 0.52;

    // Straight forward punch (+Z in world / +X native) with completely straight extended elbow
    const activeShoulderRot: [number, number, number] = [0, 0.16 * strike * dir, 0.14 * strike];
    const activeUpperRot: [number, number, number] = [
      -0.1 * dir,
      0.1 * strike * dir,
      0.72 - wind * 1.1 + strike * 0.92,
    ];
    const activeForeRot: [number, number, number] = [
      0.04 * dir * (1 - strike),
      0,
      1.12 * (1 - strike) + wind * 0.28 + strike * 0.02,
    ];
    const guardUpperRot: [number, number, number] = [
      0.22 * dir,
      -0.25 * dir,
      0.92 + wind * 0.25 - strike * 0.62,
    ];
    const guardForeRot: [number, number, number] = [-0.14 * dir, 0, 1.38 + strike * 0.15];

    const scale: PoseGoal['scale'] = mirrorLeft
      ? {
          LeftForeArm: [1 - strike * 0.12, stretch, 1 - strike * 0.12],
          LeftHand: [fistBoost, fistBoost / stretch, fistBoost],
        }
      : {
          RightForeArm: [1 - strike * 0.12, stretch, 1 - strike * 0.12],
          RightHand: [fistBoost, fistBoost / stretch, fistBoost],
        };

    return {
      hipsOffset: [strike * 0.04 - wind * 0.02, -0.028 - strike * 0.012, 0],
      rot: {
        Hips: [0, (-0.22 * wind + 0.24 * strike) * dir, 0],
        Spine: [0, (-0.18 * wind + 0.22 * strike) * dir, -0.1 - strike * 0.15 + wind * 0.06],
        Chest: [0, (-0.24 * wind + 0.26 * strike) * dir, -0.05 - strike * 0.1],
        Head: [0, (0.36 * wind - 0.42 * strike) * dir, 0.1 + strike * 0.14],
        RightShoulder: mirrorLeft ? [0, -0.08, 0.06] : activeShoulderRot,
        RightUpperArm: mirrorLeft ? guardUpperRot : activeUpperRot,
        RightForeArm: mirrorLeft ? guardForeRot : activeForeRot,
        LeftShoulder: mirrorLeft ? activeShoulderRot : [0, 0.08, 0.06],
        LeftUpperArm: mirrorLeft ? activeUpperRot : guardUpperRot,
        LeftForeArm: mirrorLeft ? activeForeRot : guardForeRot,
        RightUpLeg: [-0.14, 0, 0.36 + strike * 0.2],
        RightLeg: [0, 0, -0.46 - strike * 0.16],
        RightFoot: [0, 0, 0.12],
        LeftUpLeg: [0.14, 0, -0.24 - strike * 0.22],
        LeftLeg: [0, 0, -0.3 + strike * 0.1],
        LeftFoot: [0, 0, 0.42],
        Aura: [0, -strike * 0.18 * dir, -strike * 0.12],
        Sash: [0.16 + strike * 0.22, -strike * 0.2 * dir, -0.14 - strike * 0.18],
      },
      scale,
      face: {
        jaw: -0.35 * wind + 1.05 * strike + 0.1 * (1 - wind - strike),
        smile: -0.25 * strike + 0.35 * (1 - strike),
        browFrown: 0.45 * wind + 0.95 * strike,
        browRaise: 0.25 * (1 - strike - wind),
        squint: 0.35 * wind + 0.38 * strike,
      },
    };
  }

  private evalGatling(t: number): PoseGoal {
    const freq = 14.0;
    const s = Math.sin(t * freq);
    const rPunch = clamp01(s * 1.15);
    const lPunch = clamp01(-s * 1.15);

    const step = Math.floor((t * freq) / Math.PI);
    if (rPunch > 0.85) {
      this.emitImpactOnce(step, 'punch', 'RightHand');
    } else if (lPunch > 0.85) {
      this.emitImpactOnce(step, 'punch', 'LeftHand');
    }

    const rStretch = 1 + rPunch * 0.9;
    const lStretch = 1 + lPunch * 0.9;

    return {
      hipsOffset: [0.02, -0.038 + Math.abs(s) * 0.01, 0],
      rot: {
        Hips: [0, s * 0.22, 0],
        Spine: [0, s * 0.18, -0.22],
        Chest: [0, s * 0.28, -0.12],
        Head: [0, -s * 0.36, 0.26],
        RightShoulder: [0, rPunch * 0.2, 0.12],
        RightUpperArm: [-0.16, 0.12, 0.25 + rPunch * 1.36],
        RightForeArm: [0.08 * (1 - rPunch), 0, 1.48 * (1 - rPunch) + 0.06],
        LeftShoulder: [0, -lPunch * 0.2, 0.12],
        LeftUpperArm: [0.16, -0.12, 0.25 + lPunch * 1.36],
        LeftForeArm: [-0.08 * (1 - lPunch), 0, 1.48 * (1 - lPunch) + 0.06],
        RightUpLeg: [-0.16, 0, 0.48],
        RightLeg: [0, 0, -0.62],
        RightFoot: [0, 0, 0.16],
        LeftUpLeg: [0.16, 0, -0.32],
        LeftLeg: [0, 0, -0.4],
        LeftFoot: [0, 0, 0.56],
        Aura: [0, -s * 0.16, -0.16],
        Sash: [0.24 + Math.abs(s) * 0.14, -s * 0.2, -0.22],
      },
      scale: {
        RightForeArm: [1 - rPunch * 0.1, rStretch, 1 - rPunch * 0.1],
        RightHand: [1 + rPunch * 0.34, (1 + rPunch * 0.34) / rStretch, 1 + rPunch * 0.34],
        LeftForeArm: [1 - lPunch * 0.1, lStretch, 1 - lPunch * 0.1],
        LeftHand: [1 + lPunch * 0.34, (1 + lPunch * 0.34) / lStretch, 1 + lPunch * 0.34],
      },
      face: {
        jaw: 0.65 + Math.abs(s) * 0.42,
        smile: -0.2,
        browFrown: 0.92,
        browRaise: 0,
        squint: 0.36 + Math.abs(s) * 0.14,
      },
    };
  }

  private evalKick(t: number, duration: number): PoseGoal {
    const cycle = Math.floor(t / duration);
    const p = (t % duration) / duration;

    const chamber = smoothstep(0.0, 0.2, p) * (1 - smoothstep(0.22, 0.34, p));
    const extend = smoothstep(0.22, 0.38, p) * (1 - smoothstep(0.66, 0.9, p));
    const sweep = Math.sin(clamp01((p - 0.28) / 0.4) * Math.PI) * extend;

    if (p >= 0.35 && p <= 0.48) {
      this.emitImpactOnce(cycle * 10 + 3, 'kick', 'RightFoot');
    }

    const legStretch = 1 + extend * 0.42;

    return {
      // Lean slightly over planted Left Foot (-Z) while kicking Right Leg (+Z) high forward!
      hipsOffset: [-extend * 0.02, -0.015, -extend * 0.04],
      rot: {
        Hips: [-extend * 0.1, extend * 0.26, extend * 0.08],
        Spine: [-extend * 0.06, -extend * 0.16, extend * 0.28 - chamber * 0.05],
        Chest: [0, -extend * 0.18, extend * 0.12],
        Head: [extend * 0.08, -extend * 0.08, -extend * 0.24],
        RightUpperArm: [-0.42 - extend * 0.32, 0, 0.55 - extend * 0.78],
        RightForeArm: [0.12, 0, 1.05 - extend * 0.38],
        LeftUpperArm: [0.32 + extend * 0.28, -0.18, 0.98 + extend * 0.32],
        LeftForeArm: [-0.2, 0, 1.3],
        // Right Leg (+Z) snaps HIGH forward & slightly outward
        RightUpLeg: [
          -0.12 - extend * 0.26 - sweep * 0.18,
          sweep * 0.25,
          0.22 + chamber * 1.08 + extend * 1.62,
        ],
        RightLeg: [0, 0, -0.32 - chamber * 1.18 - extend * 0.06],
        RightFoot: [0, 0, -0.22 * extend],
        // Planted Left Leg (-Z) stays solidly grounded!
        LeftUpLeg: [0.06, 0, 0.08 - extend * 0.12],
        LeftLeg: [0, 0, -0.18 + extend * 0.06],
        LeftFoot: [0, 0, 0.1],
        Aura: [extend * 0.14, -extend * 0.22, extend * 0.14],
        Sash: [0.18 + extend * 0.32, -extend * 0.3, -0.1 + extend * 0.22],
      },
      scale: {
        RightLeg: [1 - extend * 0.07, legStretch, 1 - extend * 0.07],
        RightFoot: [1 + extend * 0.25, (1 + extend * 0.25) / legStretch, 1 + extend * 0.25],
      },
      face: {
        jaw: 0.15 + 0.92 * extend,
        smile: 0.38 * extend + 0.3 * (1 - extend),
        browFrown: 0.3 * chamber + 0.85 * extend,
        browRaise: 0.2 * (1 - extend),
        squint: 0.25 + 0.25 * extend,
      },
    };
  }

  private evalRun(t: number): PoseGoal {
    const f = 9.0;
    const s = Math.sin(t * f);
    const c = Math.cos(t * f);
    const bounce = Math.abs(c) * 0.038;

    return {
      hipsOffset: [0.025, -0.044 + bounce, 0],
      rot: {
        Hips: [s * 0.06, -s * 0.16, 0],
        Spine: [0, s * 0.16, -0.3],
        Chest: [0, s * 0.2, -0.14],
        Head: [0, -s * 0.24, 0.32],
        RightUpperArm: [-0.2, 0, -s * 0.98 + 0.15],
        RightForeArm: [0.12, 0, 1.18 + Math.max(0, -s) * 0.42],
        LeftUpperArm: [0.2, 0, s * 0.98 + 0.15],
        LeftForeArm: [-0.12, 0, 1.18 + Math.max(0, s) * 0.42],
        RightUpLeg: [-0.05, 0, s * 0.84 + 0.18],
        RightLeg: [0, 0, -0.24 - Math.max(0, -c) * 1.0 - Math.max(0, -s) * 0.42],
        RightFoot: [0, 0, -0.14],
        LeftUpLeg: [0.05, 0, -s * 0.84 + 0.18],
        LeftLeg: [0, 0, -0.24 - Math.max(0, c) * 1.0 - Math.max(0, s) * 0.42],
        LeftFoot: [0, 0, -0.14],
        Aura: [0, -s * 0.14, 0.24],
        Sash: [0.24 + Math.abs(s) * 0.14, -s * 0.18, -0.4],
      },
      face: {
        jaw: 0.28 + Math.abs(c) * 0.26,
        smile: 0.62,
        browFrown: 0.35,
        browRaise: 0.2,
        squint: 0.24,
      },
    };
  }

  private evalBlock(t: number): PoseGoal {
    const b = Math.sin(t * 3.0);
    return {
      hipsOffset: [-0.02, -0.058 + b * 0.008, 0],
      rot: {
        Hips: [0, -0.14, 0],
        Spine: [0, 0.08, -0.16 + b * 0.02],
        Chest: [0, 0.08, -0.1],
        Head: [0, 0, 0.14],
        // Both arms swing INWARD across the chest (Right: +Ry, Left: -Ry) into a tight X-guard!
        RightShoulder: [0, 0.28, 0.16],
        RightUpperArm: [0.06, 0.62, 1.24 + b * 0.04],
        RightForeArm: [0.22, 0.15, 1.56],
        LeftShoulder: [0, -0.28, 0.16],
        LeftUpperArm: [-0.06, -0.62, 1.3 + b * 0.04],
        LeftForeArm: [-0.22, -0.15, 1.5],
        RightUpLeg: [-0.16, 0, 0.52],
        RightLeg: [0, 0, -0.7],
        RightFoot: [0, 0, 0.2],
        LeftUpLeg: [0.16, 0, -0.24],
        LeftLeg: [0, 0, -0.42],
        LeftFoot: [0, 0, 0.56],
        Aura: [0, 0, -0.1],
        Sash: [0.14, 0, -0.16],
      },
      face: {
        jaw: -0.55 + b * 0.05,
        smile: -0.22,
        browFrown: 0.94,
        browRaise: 0,
        squint: 0.55,
      },
    };
  }

  private evalJumpSmash(t: number, duration: number): PoseGoal {
    const cycle = Math.floor(t / duration);
    const p = (t % duration) / duration;

    const crouch = smoothstep(0.0, 0.18, p) * (1 - smoothstep(0.18, 0.28, p));
    const air = smoothstep(0.22, 0.42, p) * (1 - smoothstep(0.56, 0.68, p));
    const slam = smoothstep(0.58, 0.69, p) * (1 - smoothstep(0.8, 0.98, p));

    if (p >= 0.66 && p <= 0.74) {
      this.emitImpactOnce(cycle * 10 + 4, 'smash', 'RightHand');
    }

    const fistGiant = 1 + (air * 0.55 + slam * 0.72);
    const armY = 1 + slam * 0.42;
    const jumpY = -0.09 * crouch + 0.26 * air - 0.08 * slam;

    return {
      hipsOffset: [slam * 0.04, jumpY, 0],
      rot: {
        Hips: [0, 0, 0],
        Spine: [0, 0, -0.22 * crouch + 0.26 * air - 0.44 * slam],
        Chest: [0, 0, -0.12 * crouch + 0.2 * air - 0.24 * slam],
        Head: [0, 0, 0.16 * crouch - 0.22 * air + 0.34 * slam],
        RightUpperArm: [-0.24 - air * 0.16, 0.14, 0.45 - crouch * 0.5 + air * 2.1 + slam * 0.6],
        RightForeArm: [0.12, 0, 1.0 * crouch + 0.42 * air + 0.16 * slam],
        LeftUpperArm: [0.24 + air * 0.16, -0.14, 0.45 - crouch * 0.5 + air * 2.1 + slam * 0.6],
        LeftForeArm: [-0.12, 0, 1.0 * crouch + 0.42 * air + 0.16 * slam],
        RightUpLeg: [-0.16, 0, 0.62 * crouch + 0.82 * air + 0.65 * slam],
        RightLeg: [0, 0, -1.0 * crouch - 1.3 * air - 0.88 * slam],
        RightFoot: [0, 0, 0.3 * crouch - 0.22 * air + 0.22 * slam],
        LeftUpLeg: [0.16, 0, 0.62 * crouch + 0.65 * air + 0.4 * slam],
        LeftLeg: [0, 0, -1.0 * crouch - 1.2 * air - 0.78 * slam],
        LeftFoot: [0, 0, 0.3 * crouch - 0.22 * air + 0.22 * slam],
        Aura: [0, 0, -0.22 * air + 0.3 * slam],
        Sash: [0.22 + air * 0.3 + slam * 0.22, 0, -0.2 * air - 0.32 * slam],
      },
      scale: {
        RightForeArm: [1, armY, 1],
        RightHand: [fistGiant, fistGiant / armY, fistGiant],
        LeftForeArm: [1, armY, 1],
        LeftHand: [fistGiant, fistGiant / armY, fistGiant],
      },
      face: {
        jaw: -0.35 * crouch + 0.8 * air + 1.15 * slam,
        smile: 0.4 * air - 0.3 * slam,
        browFrown: 0.5 * crouch + 0.98 * slam,
        browRaise: 0.75 * air,
        squint: 0.3 * crouch + 0.42 * slam,
      },
    };
  }

  private evalCombo(t: number): PoseGoal {
    const period = 3.5;
    const local = t % period;
    if (local < 1.05) {
      return this.evalPunch(local, 1.05, true);
    }
    if (local < 2.2) {
      return this.evalPunch(local - 1.05, 1.15, false);
    }
    return this.evalKick(local - 2.2, 1.3);
  }
}
