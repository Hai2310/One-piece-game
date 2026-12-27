import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import type { FighterState } from './types';

export interface LoadedVrmAvatar {
  readonly vrm: VRM;
  readonly container: THREE.Group;
  readonly name: string;
  update: (
    dt: number,
    elapsed: number,
    state: FighterState,
    walkCycle: number,
    attackProgress: number,
    strikeSide?: 1 | -1 | 0
  ) => void;
  dispose: () => void;
}

function getBone(vrm: VRM, name: VRMHumanBoneName): THREE.Object3D | null {
  return vrm.humanoid?.getNormalizedBoneNode(name) ?? null;
}

function dampRot(
  bone: THREE.Object3D | null,
  rx: number,
  ry: number,
  rz: number,
  k: number
): void {
  if (!bone) return;
  bone.rotation.x = THREE.MathUtils.lerp(bone.rotation.x, rx, k);
  bone.rotation.y = THREE.MathUtils.lerp(bone.rotation.y, ry, k);
  bone.rotation.z = THREE.MathUtils.lerp(bone.rotation.z, rz, k);
}

/**
 * Loads a custom VRoid / Unity `.vrm` anime character model via `GLTFLoader` + `VRMLoaderPlugin`,
 * normalizes its standing height to match the arena fighters, drives humanoid combat poses,
 * and ticks `vrm.update(dt)` every frame for spring-bone hair/cloth physics & MToon shaders.
 */
export async function loadVrmAvatar(
  source: File | string,
  displayName?: string
): Promise<LoadedVrmAvatar> {
  const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm');
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  let url: string;
  let revokeAfter = false;
  if (typeof source === 'string') {
    url = source;
  } else {
    url = URL.createObjectURL(source);
    revokeAfter = true;
  }

  try {
    const gltf = await loader.loadAsync(url);
    const vrm = gltf.userData.vrm as VRM | undefined;
    if (!vrm) {
      throw new Error('File does not contain valid VRM avatar data.');
    }

    try {
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);
    } catch {
      // Safe fallback across VRM 0.0 / VRM 1.0 exporters
    }
    VRMUtils.rotateVRM0(vrm);

    vrm.scene.traverse((obj) => {
      obj.frustumCulled = false;
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Normalize avatar height to ~2.45m and ground feet cleanly at y = 0
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene);
    const rawHeight = Math.max(0.4, box.max.y - box.min.y);
    const normScale = 2.45 / rawHeight;
    vrm.scene.scale.setScalar(normScale);
    vrm.scene.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(vrm.scene);
    vrm.scene.position.y -= scaledBox.min.y;

    const container = new THREE.Group();
    container.add(vrm.scene);

    const hips = getBone(vrm, 'hips');
    const spine = getBone(vrm, 'spine');
    const chest = getBone(vrm, 'chest');
    const head = getBone(vrm, 'head');
    const lUpperArm = getBone(vrm, 'leftUpperArm');
    const rUpperArm = getBone(vrm, 'rightUpperArm');
    const lLowerArm = getBone(vrm, 'leftLowerArm');
    const rLowerArm = getBone(vrm, 'rightLowerArm');
    const lUpperLeg = getBone(vrm, 'leftUpperLeg');
    const rUpperLeg = getBone(vrm, 'rightUpperLeg');
    const lLowerLeg = getBone(vrm, 'leftLowerLeg');
    const rLowerLeg = getBone(vrm, 'rightLowerLeg');

    const resolvedName =
      displayName ??
      (typeof source === 'string'
        ? source.split('/').pop() ?? 'hero.vrm'
        : source.name);

    return {
      vrm,
      container,
      name: resolvedName,
      update: (dt, elapsed, state, walkCycle, attackProgress, strikeSide = 1) => {
        const k = 1 - Math.exp(-15 * dt);
        const breath = Math.sin(elapsed * 3.2);

        if (state === 'ko') {
          container.rotation.x = THREE.MathUtils.lerp(
            container.rotation.x,
            -Math.PI * 0.46,
            k
          );
        } else {
          container.rotation.x = THREE.MathUtils.lerp(container.rotation.x, 0, k);
        }

        if (state === 'move') {
          const s = Math.sin(walkCycle);
          dampRot(spine, 0.22, s * 0.16, 0, k);
          dampRot(chest, 0.1, s * 0.12, 0, k);
          dampRot(head, -0.18, 0, 0, k);
          dampRot(lUpperArm, -s * 0.65, 0, -0.45, k);
          dampRot(rUpperArm, s * 0.65, 0, 0.45, k);
          dampRot(lLowerArm, 0, 0.65, 0, k);
          dampRot(rLowerArm, 0, -0.65, 0, k);
          dampRot(lUpperLeg, s * 0.78, 0, 0, k);
          dampRot(rUpperLeg, -s * 0.78, 0, 0, k);
          dampRot(lLowerLeg, Math.max(0, -s * 0.72), 0, 0, k);
          dampRot(rLowerLeg, Math.max(0, s * 0.72), 0, 0, k);
        } else if (state === 'attack' || state === 'skill' || state === 'ultimate') {
          const swing = Math.sin(attackProgress * Math.PI);
          if (strikeSide === 0) {
            dampRot(spine, 0.28 * swing, 0, 0, k);
            dampRot(chest, 0.18 * swing, 0, 0, k);
            dampRot(lUpperArm, -1.52 * swing, 0, -0.25, k);
            dampRot(rUpperArm, -1.52 * swing, 0, 0.25, k);
            dampRot(lLowerArm, 0, 0.15 * (1 - swing), 0, k);
            dampRot(rLowerArm, 0, -0.15 * (1 - swing), 0, k);
          } else if (strikeSide < 0) {
            dampRot(spine, 0.18 * swing, 0.4 - swing * 1.15, 0, k);
            dampRot(chest, 0.12 * swing, -swing * 0.45, 0, k);
            dampRot(lUpperArm, -1.48 * swing, 0, -0.35, k);
            dampRot(lLowerArm, 0, 0.25 * (1 - swing), 0, k);
            dampRot(rUpperArm, 0.42 * swing, 0, 0.55, k);
            dampRot(rLowerArm, 0, -0.85, 0, k);
          } else {
            dampRot(spine, 0.18 * swing, -0.4 + swing * 1.15, 0, k);
            dampRot(chest, 0.12 * swing, swing * 0.45, 0, k);
            dampRot(rUpperArm, -1.48 * swing, 0, 0.35, k);
            dampRot(rLowerArm, 0, -0.25 * (1 - swing), 0, k);
            dampRot(lUpperArm, 0.42 * swing, 0, -0.55, k);
            dampRot(lLowerArm, 0, 0.85, 0, k);
          }
          dampRot(lUpperLeg, -0.25 * strikeSide, 0, -0.1, k);
          dampRot(rUpperLeg, 0.32 * strikeSide, 0, 0.1, k);
        } else if (state === 'guard' || state === 'perfect_guard') {
          dampRot(spine, 0.18, 0, 0, k);
          dampRot(lUpperArm, -1.05, 0.4, -0.3, k);
          dampRot(rUpperArm, -1.05, -0.4, 0.3, k);
          dampRot(lLowerArm, 0, 1.15, 0, k);
          dampRot(rLowerArm, 0, -1.15, 0, k);
        } else if (state === 'jump') {
          dampRot(spine, 0.15, 0, 0, k);
          dampRot(lUpperArm, -0.3, 0, -0.75, k);
          dampRot(rUpperArm, -0.3, 0, 0.75, k);
          dampRot(lUpperLeg, -0.55, 0, 0, k);
          dampRot(rUpperLeg, -0.25, 0, 0, k);
          dampRot(lLowerLeg, 0.75, 0, 0, k);
          dampRot(rLowerLeg, 0.4, 0, 0, k);
        } else if (state === 'hitstun' || state === 'launched') {
          dampRot(spine, -0.38, 0, 0, k);
          dampRot(head, -0.25, 0, 0, k);
          dampRot(lUpperArm, -0.6, 0, -0.65, k);
          dampRot(rUpperArm, -0.6, 0, 0.65, k);
        } else {
          // Heroic anime fighting stance (bring T-pose arms down into cocked martial guard)
          dampRot(hips, 0, -0.18, 0, k);
          dampRot(spine, 0.05 + breath * 0.025, -0.14, 0, k);
          dampRot(chest, 0.03, -0.08, 0, k);
          dampRot(head, -0.03 + breath * 0.02, 0.22, 0, k);
          dampRot(lUpperArm, -0.25, 0.2, -0.95, k);
          dampRot(rUpperArm, -0.45, -0.2, 0.95, k);
          dampRot(lLowerArm, 0, 0.95, 0, k);
          dampRot(rLowerArm, 0, -1.05, 0, k);
          dampRot(lUpperLeg, -0.12, 0, -0.08, k);
          dampRot(rUpperLeg, 0.12, 0, 0.08, k);
          dampRot(lLowerLeg, 0.16, 0, 0, k);
          dampRot(rLowerLeg, 0.16, 0, 0, k);
        }

        // Critical: update VRM spring bones (hair, coats, ribbons) & MToon uniforms every frame
        vrm.update(dt);
      },
      dispose: () => {
        VRMUtils.deepDispose(vrm.scene);
      },
    };
  } finally {
    if (revokeAfter) {
      URL.revokeObjectURL(url);
    }
  }
}
