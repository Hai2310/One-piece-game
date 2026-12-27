import * as THREE from 'three';
import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';

/**
 * Matches anime cloth/hair/appendage bones (capes, Admiral Justice coats, cloaks,
 * hair strands, braids, ponytails, scarves, ribbons, skirts, sashes, tails, wings,
 * feathers, dragon whiskers/beards) while strictly excluding core locomotion bones.
 */
const SECONDARY_BONE_PATTERN =
  /cape|cloak|coat|cort|jacket|mantle|shirts|suso|obi|hagoromo|hair|braid|pony|scarf|ribbon|skirt|sash|tail|wing|feather|beard/i;

const CORE_ANATOMY_EXCLUDE_PATTERN =
  /hips|spine|chest|neck|head|arm|hand|leg|foot|shoulder|thigh|calf|pelvis/i;

const ANCHOR_BONE_PATTERN = /root|kata|collar/i;
const FRONT_PANEL_PATTERN = /(?:^|[_-])(?:f_?[lr]|front|f_?hair|hair_?f)/i;
const LEFT_SIDE_PATTERN =
  /(?:^|[_-])(?:[bfs]?l)(?:[_-]|$|skirt|hair|back|coat|cloak|cape|wing|beard|sash|tail)|(?:^|[_\s-])left|_l$/i;
const RIGHT_SIDE_PATTERN =
  /(?:^|[_-])(?:[bfs]?r)(?:[_-]|$|skirt|hair|back|coat|cloak|cape|wing|beard|sash|tail)|(?:^|[_\s-])right|_r$/i;

/** Hard safety ceiling per bone axis (radians) so cloth/hair never clips torso or flips. */
export const MAX_SECONDARY_BONE_OFFSET_RAD = 0.42;

type SecondaryBoneKind = 'cape' | 'hair' | 'skirt' | 'tail' | 'wing' | 'beard';

interface SecondaryBoneEntry {
  bone: THREE.Bone;
  name: string;
  kind: SecondaryBoneKind;
  side: -1 | 0 | 1;
  isAnchor: boolean;
  isFrontPanel: boolean;
  chainDepth: number;
  chainLength: number;
  ampScale: number;
  maxAngle: number;
  smoothTime: number;
  windFreq: number;
  noiseSeed: number;
  restQuat: THREE.Quaternion;
  restEuler: THREE.Euler;
  restRootRot: THREE.Quaternion;
  restRootRotInv: THREE.Quaternion;
  lastBaseQuat: THREE.Quaternion;
  prevAppliedQuat: THREE.Quaternion;
  hasApplied: boolean;
  offset: {
    pitch: number;
    yaw: number;
    roll: number;
    velPitch: number;
    velYaw: number;
    velRoll: number;
  };
}

interface SpringScalarResult {
  value: number;
  velocity: number;
}

const _springOut: SpringScalarResult = { value: 0, velocity: 0 };

/**
 * Zero-GC critically-damped spring matching `maath/easing`'s `damp()` math identically
 * without per-call `"velocity_" + prop` string allocations or dynamic `__damp` dictionary lookups.
 */
function dampSpringScalar(
  current: number,
  velocity: number,
  target: number,
  smoothTime: number,
  delta: number,
  eps: number
): SpringScalarResult {
  if (Math.abs(current - target) <= eps) {
    _springOut.value = target;
    _springOut.velocity = velocity;
    return _springOut;
  }
  const safeSmooth = Math.max(0.0001, smoothTime);
  const omega = 2 / safeSmooth;
  const x = omega * delta;
  const t = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity + omega * change) * delta;
  let nextVel = (velocity - omega * temp) * t;
  let output = target + (change + temp) * t;
  if (target - current > 0.0 === output > target) {
    output = target;
    nextVel = (output - target) / delta;
  }
  _springOut.value = output;
  _springOut.velocity = nextVel;
  return _springOut;
}

// Zero-GC scratch objects reused across every bone and frame
const _rootWorldQuat = new THREE.Quaternion();
const _rootWorldQuatInv = new THREE.Quaternion();
const _boneWorldQuat = new THREE.Quaternion();
const _charDeltaEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _charDeltaQuat = new THREE.Quaternion();
const _localDeltaQuat = new THREE.Quaternion();

function classifyBoneKind(name: string): SecondaryBoneKind {
  if (/wing|feather/i.test(name)) return 'wing';
  if (/tail/i.test(name)) return 'tail';
  if (/beard/i.test(name)) return 'beard';
  if (/hair|braid|pony|ribbon/i.test(name)) return 'hair';
  if (/skirt|sash|obi|suso/i.test(name)) return 'skirt';
  return 'cape';
}

function classifyBoneSide(name: string): -1 | 0 | 1 {
  const lower = name.toLowerCase();
  if (LEFT_SIDE_PATTERN.test(lower)) return 1;
  if (RIGHT_SIDE_PATTERN.test(lower)) return -1;
  return 0;
}

function hashNameSeed(name: string, index: number): number {
  let h = 2166136261 ^ index;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) * 0.0173 + index * 3.17;
}

function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Runtime spring-bone secondary motion rig (`blender-wiggle-2` / `three-simplecloth` style)
 * powered by `maath/easing` critically-damped springs and coherent `simplex-noise` Grand Line wind.
 *
 * Layers frame-rate-independent inertia drag, turn/spin whip, vertical fall lift, and aura gusts
 * additively on top of baked `AnimationMixer` clips and procedural combat poses with zero drift.
 */
export class SecondaryMotionRig {
  private readonly noise2D: NoiseFunction2D;
  private readonly windSeed: number;
  private entries: SecondaryBoneEntry[] = [];
  private attachedRoot: THREE.Object3D | null = null;

  private prevFacingYaw = 0;
  private prevWorldVelocity = new THREE.Vector3();
  private hasPrevMotion = false;
  private readonly motionState = {
    yawRate: 0,
    accelZ: 0,
    accelX: 0,
    velYawRate: 0,
    velAccelZ: 0,
    velAccelX: 0,
  };

  constructor(seedOffset = 0) {
    this.noise2D = createNoise2D();
    this.windSeed = 11.7 + seedOffset * 19.3;
  }

  public get root(): THREE.Object3D | null {
    return this.attachedRoot;
  }

  public get matchedBoneCount(): number {
    return this.entries.length;
  }

  public get matchedBoneNames(): string[] {
    return this.entries.map((e) => e.name);
  }

  /**
   * Traverses a loaded avatar root once, identifies all valid secondary-motion `THREE.Bone` joints
   * (strictly excluding core anatomical locomotion bones and non-bone meshes), and caches each bone's
   * rest quaternion/euler and root-relative basis so animations never drift permanently.
   */
  public attachToRoot(root: THREE.Object3D): number {
    this.clear();
    if (!root) return 0;

    this.attachedRoot = root;
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_rootWorldQuat);
    _rootWorldQuatInv.copy(_rootWorldQuat).invert();

    const matchedBones: THREE.Bone[] = [];
    const matchedSet = new Set<THREE.Object3D>();

    root.traverse((obj) => {
      if (!(obj as THREE.Bone).isBone) return;
      const name = obj.name || '';
      if (!name) return;
      // Exact single-link `Sash` / `Aura` bones on Gear 5 are already driven by UniversalAnimeModelLoader
      if (/^(sash|aura)$/i.test(name)) return;
      if (!SECONDARY_BONE_PATTERN.test(name)) return;
      if (CORE_ANATOMY_EXCLUDE_PATTERN.test(name)) return;
      matchedBones.push(obj as THREE.Bone);
      matchedSet.add(obj);
    });

    if (matchedBones.length === 0) {
      return 0;
    }

    // Compute chain depth (0 = chain root, increasing toward tips) and chain length per branch
    const depthMap = new Map<THREE.Bone, number>();
    const chainRootMap = new Map<THREE.Bone, THREE.Bone>();
    const chainMaxDepth = new Map<THREE.Bone, number>();

    for (const bone of matchedBones) {
      let depth = 0;
      let cursor: THREE.Object3D | null = bone.parent;
      let chainRoot: THREE.Bone = bone;
      while (cursor && matchedSet.has(cursor)) {
        depth += 1;
        chainRoot = cursor as THREE.Bone;
        cursor = cursor.parent;
      }
      depthMap.set(bone, depth);
      chainRootMap.set(bone, chainRoot);
      const prevMax = chainMaxDepth.get(chainRoot) ?? 0;
      if (depth > prevMax) {
        chainMaxDepth.set(chainRoot, depth);
      }
    }

    for (let i = 0; i < matchedBones.length; i++) {
      const bone = matchedBones[i];
      const name = bone.name;
      const kind = classifyBoneKind(name);
      const side = classifyBoneSide(name);
      const isAnchor = ANCHOR_BONE_PATTERN.test(name);
      const isFrontPanel = FRONT_PANEL_PATTERN.test(name);
      const chainDepth = depthMap.get(bone) ?? 0;
      const chainRoot = chainRootMap.get(bone) ?? bone;
      const chainLength = (chainMaxDepth.get(chainRoot) ?? 0) + 1;

      bone.getWorldQuaternion(_boneWorldQuat);
      const restRootRot = _rootWorldQuatInv.clone().multiply(_boneWorldQuat).normalize();
      const restRootRotInv = restRootRot.clone().invert();

      // Progressive amplitude & damping along bone chain for natural wave whip
      const depthFactor = isAnchor
        ? 0.24
        : chainDepth === 0
          ? 0.64
          : chainDepth === 1
            ? 0.86
            : chainDepth === 2
              ? 0.96
              : 1.0;

      // Distribute angular budget on multi-link chains while strictly enforcing <= 0.42 rad
      const chainCap =
        chainLength <= 2
          ? MAX_SECONDARY_BONE_OFFSET_RAD
          : THREE.MathUtils.clamp(1.18 / chainLength, 0.2, MAX_SECONDARY_BONE_OFFSET_RAD);
      const maxAngle = isAnchor
        ? Math.min(0.14, chainCap)
        : Math.min(MAX_SECONDARY_BONE_OFFSET_RAD, chainCap);

      const baseSmoothTime =
        kind === 'hair' || kind === 'beard'
          ? 0.13
          : kind === 'wing'
            ? 0.17
            : kind === 'tail'
              ? 0.16
              : 0.15;
      const smoothTime = baseSmoothTime + Math.min(0.11, chainDepth * 0.026);

      const windFreq =
        kind === 'hair' || kind === 'beard'
          ? 2.45
          : kind === 'wing'
            ? 1.55
            : kind === 'tail'
              ? 1.75
              : 1.95;

      this.entries.push({
        bone,
        name,
        kind,
        side,
        isAnchor,
        isFrontPanel,
        chainDepth,
        chainLength,
        ampScale: depthFactor,
        maxAngle,
        smoothTime,
        windFreq,
        noiseSeed: hashNameSeed(name, i),
        restQuat: bone.quaternion.clone(),
        restEuler: bone.rotation.clone(),
        restRootRot,
        restRootRotInv,
        lastBaseQuat: bone.quaternion.clone(),
        prevAppliedQuat: bone.quaternion.clone(),
        hasApplied: false,
        offset: { pitch: 0, yaw: 0, roll: 0, velPitch: 0, velYaw: 0, velRoll: 0 },
      });
    }

    this.hasPrevMotion = false;
    return this.entries.length;
  }

  /**
   * Resets spring velocities & offsets cleanly (e.g. on round reset/teleport)
   * without detaching the bound skeleton.
   */
  public resetState(): void {
    this.hasPrevMotion = false;
    this.motionState.yawRate = 0;
    this.motionState.accelZ = 0;
    this.motionState.accelX = 0;
    this.motionState.velYawRate = 0;
    this.motionState.velAccelZ = 0;
    this.motionState.velAccelX = 0;

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      entry.offset.pitch = 0;
      entry.offset.yaw = 0;
      entry.offset.roll = 0;
      entry.offset.velPitch = 0;
      entry.offset.velYaw = 0;
      entry.offset.velRoll = 0;
      if (entry.hasApplied) {
        entry.bone.quaternion.copy(entry.lastBaseQuat);
        entry.prevAppliedQuat.copy(entry.lastBaseQuat);
        entry.hasApplied = false;
      }
    }
  }

  /**
   * Layers spring-damped inertia drag + coherent `simplex-noise` Grand Line wind & aura gusts
   * onto all matched secondary bones. Call right AFTER the avatar's mixer/pose update each frame.
   */
  public update(
    dt: number,
    worldVelocity: THREE.Vector3,
    facingYaw: number,
    elapsed: number,
    auraIntensity: number
  ): void {
    if (this.entries.length === 0 || dt <= 0) return;

    const safeDt = Math.min(0.05, Math.max(1e-4, dt));
    const sinY = Math.sin(facingYaw);
    const cosY = Math.cos(facingYaw);

    // Transform fighter world velocity into local +Z-forward / +X-left / +Y-up facing space
    const localVelZ = worldVelocity.x * sinY + worldVelocity.z * cosY;
    const localVelX = worldVelocity.x * cosY - worldVelocity.z * sinY;
    const localVelY = worldVelocity.y;

    if (!this.hasPrevMotion) {
      this.prevFacingYaw = facingYaw;
      this.prevWorldVelocity.copy(worldVelocity);
      this.hasPrevMotion = true;
    } else {
      const dyaw = wrapAngleRad(facingYaw - this.prevFacingYaw);
      const rawYawRate =
        Math.abs(dyaw) > 2.25
          ? 0
          : THREE.MathUtils.clamp(dyaw / safeDt, -14, 14);
      const dvx = (worldVelocity.x - this.prevWorldVelocity.x) / safeDt;
      const dvz = (worldVelocity.z - this.prevWorldVelocity.z) / safeDt;
      const rawAccelZ = THREE.MathUtils.clamp(dvx * sinY + dvz * cosY, -45, 45);
      const rawAccelX = THREE.MathUtils.clamp(dvx * cosY - dvz * sinY, -45, 45);

      const yr = dampSpringScalar(this.motionState.yawRate, this.motionState.velYawRate, rawYawRate, 0.08, safeDt, 0.001);
      this.motionState.yawRate = yr.value;
      this.motionState.velYawRate = yr.velocity;
      const az = dampSpringScalar(this.motionState.accelZ, this.motionState.velAccelZ, rawAccelZ, 0.09, safeDt, 0.001);
      this.motionState.accelZ = az.value;
      this.motionState.velAccelZ = az.velocity;
      const ax = dampSpringScalar(this.motionState.accelX, this.motionState.velAccelX, rawAccelX, 0.09, safeDt, 0.001);
      this.motionState.accelX = ax.value;
      this.motionState.velAccelX = ax.velocity;

      this.prevFacingYaw = facingYaw;
      this.prevWorldVelocity.copy(worldVelocity);
    }

    const aura = THREE.MathUtils.clamp(auraIntensity, 0, 2.5);
    const gustEnv = 0.85 + this.noise2D(elapsed * 0.48, this.windSeed) * 0.42;

    // Normalized inertia impulses
    const fwdDrag = THREE.MathUtils.clamp(
      localVelZ / 14.5 + this.motionState.accelZ * 0.0085,
      -0.45,
      1.5
    );
    const fallLift = THREE.MathUtils.clamp(-localVelY / 17.5, -0.35, 1.25);
    const latDrag = THREE.MathUtils.clamp(
      -localVelX / 14.5 - this.motionState.accelX * 0.008,
      -1.15,
      1.15
    );
    const spinWhip = THREE.MathUtils.clamp(-this.motionState.yawRate / 7.5, -1.1, 1.1);
    const centrifugal = Math.min(0.75, Math.abs(this.motionState.yawRate) * 0.085);

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const waveT = elapsed - entry.chainDepth * 0.072;
      const freq = entry.windFreq * (1 + aura * 0.28);

      // Coherent multi-axis Grand Line wind gusts
      const nPitch =
        this.noise2D(waveT * freq, entry.noiseSeed) * 0.72 +
        this.noise2D(waveT * freq * 2.13, entry.noiseSeed + 9.4) * 0.28;
      const nRoll =
        this.noise2D(waveT * (freq * 0.86), entry.noiseSeed + 17.3) * 0.72 +
        this.noise2D(waveT * (freq * 1.91), entry.noiseSeed + 29.1) * 0.28;
      const nYaw =
        this.noise2D(waveT * (freq * 1.12), entry.noiseSeed + 41.9) * 0.75 +
        this.noise2D(waveT * (freq * 2.27), entry.noiseSeed + 53.7) * 0.25;

      let targetPitch = 0;
      let targetYaw = 0;
      let targetRoll = 0;

      switch (entry.kind) {
        case 'cape': {
          const backSweep =
            0.035 +
            Math.max(0, fwdDrag) * 0.26 +
            Math.max(0, fallLift) * 0.22 +
            centrifugal * 0.2 +
            aura * 0.145;
          targetPitch =
            backSweep +
            Math.min(0, fwdDrag) * 0.08 +
            nPitch * (0.072 + aura * 0.095) * gustEnv;
          targetRoll =
            latDrag * 0.21 +
            spinWhip * 0.18 +
            entry.side * (aura * 0.095 + centrifugal * 0.11) +
            nRoll * (0.062 + aura * 0.078) * gustEnv;
          targetYaw =
            spinWhip * 0.2 +
            latDrag * 0.11 +
            nYaw * (0.052 + aura * 0.064) * gustEnv;
          break;
        }

        case 'hair': {
          targetPitch =
            0.028 +
            Math.max(0, fwdDrag) * 0.23 +
            Math.max(0, fallLift) * 0.25 +
            centrifugal * 0.15 +
            aura * 0.16 +
            nPitch * (0.088 + aura * 0.115) * gustEnv;
          targetRoll =
            latDrag * 0.23 +
            spinWhip * 0.19 +
            entry.side * aura * 0.075 +
            nRoll * (0.076 + aura * 0.092) * gustEnv;
          targetYaw =
            spinWhip * 0.21 +
            latDrag * 0.1 +
            nYaw * (0.064 + aura * 0.076) * gustEnv;
          break;
        }

        case 'skirt': {
          targetPitch =
            0.02 +
            Math.max(0, fwdDrag) * 0.19 +
            Math.max(0, fallLift) * 0.2 +
            centrifugal * 0.17 +
            aura * 0.11 +
            nPitch * (0.052 + aura * 0.068) * gustEnv;
          targetRoll =
            latDrag * 0.16 +
            spinWhip * 0.15 +
            entry.side * (0.035 + Math.max(0, fallLift) * 0.13 + aura * 0.095) +
            nRoll * (0.048 + aura * 0.058) * gustEnv;
          targetYaw =
            spinWhip * 0.16 +
            nYaw * (0.042 + aura * 0.052) * gustEnv;
          break;
        }

        case 'tail': {
          targetPitch =
            Math.max(0, fallLift) * 0.16 -
            Math.max(0, -fallLift) * 0.12 +
            fwdDrag * 0.11 +
            aura * 0.085 +
            nPitch * (0.095 + aura * 0.085) * gustEnv;
          targetRoll =
            latDrag * 0.17 +
            spinWhip * 0.21 +
            nRoll * (0.085 + aura * 0.078) * gustEnv;
          targetYaw =
            spinWhip * 0.27 +
            latDrag * 0.19 +
            nYaw * (0.145 + aura * 0.115) * gustEnv;
          break;
        }

        case 'wing': {
          const sideSign = entry.side !== 0 ? entry.side : 1;
          const flap =
            Math.sin(elapsed * (2.5 + aura * 2.1) - entry.chainDepth * 0.35) *
            (0.065 + aura * 0.095);
          targetPitch =
            Math.max(0, fwdDrag) * 0.19 +
            Math.max(0, fallLift) * 0.16 +
            nPitch * (0.048 + aura * 0.062) * gustEnv;
          targetRoll =
            sideSign * (flap + Math.max(0, fallLift) * 0.16 + aura * 0.115) +
            latDrag * 0.085 +
            nRoll * (0.045 + aura * 0.052) * gustEnv;
          targetYaw =
            sideSign * (-Math.max(0, fwdDrag) * 0.14 - flap * 0.45) +
            spinWhip * 0.13 +
            nYaw * (0.042 + aura * 0.048) * gustEnv;
          break;
        }

        case 'beard': {
          targetPitch =
            0.02 +
            Math.max(0, fwdDrag) * 0.2 +
            Math.max(0, fallLift) * 0.18 +
            aura * 0.12 +
            nPitch * (0.098 + aura * 0.095) * gustEnv;
          targetRoll =
            latDrag * 0.19 +
            spinWhip * 0.18 +
            nRoll * (0.092 + aura * 0.088) * gustEnv;
          targetYaw =
            spinWhip * 0.21 +
            nYaw * (0.098 + aura * 0.092) * gustEnv;
          break;
        }
      }

      // Scale by chain depth weight (keeps collar anchors snug while lower tips billow!)
      targetPitch *= entry.ampScale;
      targetYaw *= entry.ampScale;
      targetRoll *= entry.ampScale;

      // Anti-clipping directional guards so back cloth never pierces spine & front panels don't pierce face/legs
      if (entry.isFrontPanel) {
        targetPitch = THREE.MathUtils.clamp(targetPitch, -0.18, 0.13);
      } else if (entry.kind === 'cape' || entry.kind === 'hair' || entry.kind === 'skirt') {
        targetPitch = Math.max(-0.085, targetPitch);
      }

      const limit = entry.maxAngle;
      targetPitch = THREE.MathUtils.clamp(targetPitch, -limit, limit);
      targetYaw = THREE.MathUtils.clamp(targetYaw, -limit, limit);
      targetRoll = THREE.MathUtils.clamp(targetRoll, -limit, limit);

      // Critically-damped frame-rate-independent spring smoothing (zero-GC inline spring)
      const sp = dampSpringScalar(
        entry.offset.pitch,
        entry.offset.velPitch,
        targetPitch,
        entry.smoothTime,
        safeDt,
        0.0002
      );
      entry.offset.pitch = sp.value;
      entry.offset.velPitch = sp.velocity;

      const sy = dampSpringScalar(
        entry.offset.yaw,
        entry.offset.velYaw,
        targetYaw,
        entry.smoothTime * 1.08,
        safeDt,
        0.0002
      );
      entry.offset.yaw = sy.value;
      entry.offset.velYaw = sy.velocity;

      const sr = dampSpringScalar(
        entry.offset.roll,
        entry.offset.velRoll,
        targetRoll,
        entry.smoothTime * 1.04,
        safeDt,
        0.0002
      );
      entry.offset.roll = sr.value;
      entry.offset.velRoll = sr.velocity;

      // Absolute hard safety clamp (±0.42 rad max)
      const p = THREE.MathUtils.clamp(
        entry.offset.pitch,
        -MAX_SECONDARY_BONE_OFFSET_RAD,
        MAX_SECONDARY_BONE_OFFSET_RAD
      );
      const y = THREE.MathUtils.clamp(
        entry.offset.yaw,
        -MAX_SECONDARY_BONE_OFFSET_RAD,
        MAX_SECONDARY_BONE_OFFSET_RAD
      );
      const r = THREE.MathUtils.clamp(
        entry.offset.roll,
        -MAX_SECONDARY_BONE_OFFSET_RAD,
        MAX_SECONDARY_BONE_OFFSET_RAD
      );

      // Zero-drift base tracking: detect whether AnimationMixer overwrote the bone this frame
      if (!entry.hasApplied) {
        entry.lastBaseQuat.copy(entry.bone.quaternion);
      } else {
        const dot = Math.abs(entry.bone.quaternion.dot(entry.prevAppliedQuat));
        if (1 - dot > 1e-5) {
          entry.lastBaseQuat.copy(entry.bone.quaternion);
        }
      }

      // Conjugate character-space delta rotation into this bone's native local axis basis
      _charDeltaEuler.set(p, y, r, 'YXZ');
      _charDeltaQuat.setFromEuler(_charDeltaEuler);
      _localDeltaQuat
        .copy(entry.restRootRotInv)
        .multiply(_charDeltaQuat)
        .multiply(entry.restRootRot);

      entry.bone.quaternion.copy(entry.lastBaseQuat).multiply(_localDeltaQuat).normalize();
      entry.prevAppliedQuat.copy(entry.bone.quaternion);
      entry.hasApplied = true;
    }
  }

  /**
   * Restores all bound bones cleanly to their recorded rest pose and clears references.
   */
  public clear(): void {
    for (const entry of this.entries) {
      entry.bone.quaternion.copy(entry.restQuat);
    }
    this.entries = [];
    this.attachedRoot = null;
    this.hasPrevMotion = false;
    this.motionState.yawRate = 0;
    this.motionState.accelZ = 0;
    this.motionState.accelX = 0;
    this.motionState.velYawRate = 0;
    this.motionState.velAccelZ = 0;
    this.motionState.velAccelX = 0;
  }

  public dispose(): void {
    this.clear();
  }
}
