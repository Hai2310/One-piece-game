import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { parseFbx6100Animation } from './fbx6100AnimationParser';
import {
  createFaceIndentUniforms,
  injectFaceIndentShader,
} from './shaders/RubberWorldShader';
import type { LoadedUniversalAvatar } from './UniversalAnimeModelLoader';
import type { FighterState } from './types';

export type LuffyFbxAnimId =
  | 'standing'
  | 'walk'
  | 'run'
  | 'punch'
  | 'wave'
  | 'jumpUp'
  | 'jumpDown'
  | 'strafeLeft'
  | 'strafeRight';

export const LUFFY_BASE_FBX_MODEL_PATH = '/models/luffy/animations/punch.fbx';

export const LUFFY_BASE_FBX_CLIPS: ReadonlyArray<{
  id: LuffyFbxAnimId;
  url: string;
  format: 'fbx7500' | 'fbx6100';
}> = [
  { id: 'standing', url: '/models/luffy/animations/standing.fbx', format: 'fbx6100' },
  { id: 'run', url: '/models/luffy/animations/run.fbx', format: 'fbx6100' },
  { id: 'walk', url: '/models/luffy/animations/walk.fbx', format: 'fbx6100' },
  { id: 'punch', url: '/models/luffy/animations/punch.fbx', format: 'fbx7500' },
  { id: 'jumpUp', url: '/models/luffy/jumpUp.fbx', format: 'fbx6100' },
  { id: 'jumpDown', url: '/models/luffy/animations/jumpDown.fbx', format: 'fbx6100' },
  { id: 'strafeLeft', url: '/models/luffy/animations/strafeLeft.fbx', format: 'fbx6100' },
  { id: 'strafeRight', url: '/models/luffy/animations/strafeRight.fbx', format: 'fbx6100' },
  { id: 'wave', url: '/models/luffy/animations/wave.fbx', format: 'fbx7500' },
];

const _skinnedVertexTmp = new THREE.Vector3();

/**
 * Computes the exact world-space bounding box of `root` using posed `SkinnedMesh`
 * vertices (`getVertexPosition` transformed by `matrixWorld`) and static `Mesh` vertices,
 * ignoring unskinned bind-pose bounds and oversized armature helper nodes.
 */
export function computeSkinnedWorldBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const worldBox = new THREE.Box3();
  let hasVertices = false;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const posAttr = mesh.geometry.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return;

    const count = posAttr.count;
    const stride = count <= 16000 ? 1 : Math.max(1, Math.floor(count / 8000));
    const skinned = mesh as THREE.SkinnedMesh;

    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.update();
      for (let i = 0; i < count; i += stride) {
        skinned.getVertexPosition(i, _skinnedVertexTmp);
        _skinnedVertexTmp.applyMatrix4(skinned.matrixWorld);
        if (
          Number.isFinite(_skinnedVertexTmp.x) &&
          Number.isFinite(_skinnedVertexTmp.y) &&
          Number.isFinite(_skinnedVertexTmp.z)
        ) {
          worldBox.expandByPoint(_skinnedVertexTmp);
          hasVertices = true;
        }
      }
      if (stride > 1) {
        skinned.getVertexPosition(count - 1, _skinnedVertexTmp);
        _skinnedVertexTmp.applyMatrix4(skinned.matrixWorld);
        if (
          Number.isFinite(_skinnedVertexTmp.x) &&
          Number.isFinite(_skinnedVertexTmp.y) &&
          Number.isFinite(_skinnedVertexTmp.z)
        ) {
          worldBox.expandByPoint(_skinnedVertexTmp);
        }
      }
    } else {
      for (let i = 0; i < count; i += stride) {
        _skinnedVertexTmp.fromBufferAttribute(posAttr, i);
        _skinnedVertexTmp.applyMatrix4(mesh.matrixWorld);
        if (
          Number.isFinite(_skinnedVertexTmp.x) &&
          Number.isFinite(_skinnedVertexTmp.y) &&
          Number.isFinite(_skinnedVertexTmp.z)
        ) {
          worldBox.expandByPoint(_skinnedVertexTmp);
          hasVertices = true;
        }
      }
      if (stride > 1) {
        _skinnedVertexTmp.fromBufferAttribute(posAttr, count - 1);
        _skinnedVertexTmp.applyMatrix4(mesh.matrixWorld);
        if (
          Number.isFinite(_skinnedVertexTmp.x) &&
          Number.isFinite(_skinnedVertexTmp.y) &&
          Number.isFinite(_skinnedVertexTmp.z)
        ) {
          worldBox.expandByPoint(_skinnedVertexTmp);
        }
      }
    }
  });

  if (!hasVertices || worldBox.isEmpty()) {
    return new THREE.Box3().setFromObject(root);
  }
  return worldBox;
}

// Shared asset cache so returning to Luffy Base or running mirror matches is instantaneous
let cachedPunchBufferPromise: Promise<ArrayBuffer> | null = null;
let cachedTexturesPromise: Promise<{ body: THREE.Texture; eye: THREE.Texture }> | null = null;
const cachedRawClips = new Map<LuffyFbxAnimId, THREE.AnimationClip>();
const inflightClipLoads = new Map<LuffyFbxAnimId, Promise<THREE.AnimationClip | null>>();

function createLuffyLoadingManager(): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const lower = url.toLowerCase();
    if (lower.endsWith('luffy_d.png')) return '/models/luffy/textures/luffy_d.png';
    if (lower.endsWith('eye_d.png')) return '/models/luffy/textures/eye_d.png';
    return url;
  });
  return manager;
}

function getPunchFbxBuffer(): Promise<ArrayBuffer> {
  if (!cachedPunchBufferPromise) {
    cachedPunchBufferPromise = fetch(LUFFY_BASE_FBX_MODEL_PATH).then((res) => {
      if (!res.ok) {
        cachedPunchBufferPromise = null;
        throw new Error(`HTTP ${res.status} loading ${LUFFY_BASE_FBX_MODEL_PATH}`);
      }
      return res.arrayBuffer();
    });
  }
  return cachedPunchBufferPromise;
}

function getSharedLuffyTextures(): Promise<{ body: THREE.Texture; eye: THREE.Texture }> {
  if (!cachedTexturesPromise) {
    const loader = new THREE.TextureLoader(createLuffyLoadingManager());
    const loadOne = (url: string): Promise<THREE.Texture> =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = 8;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    cachedTexturesPromise = Promise.all([
      loadOne('/models/luffy/textures/luffy_d.png'),
      loadOne('/models/luffy/textures/eye_d.png'),
    ])
      .then(([body, eye]) => ({ body, eye }))
      .catch((err) => {
        cachedTexturesPromise = null;
        throw err;
      });
  }
  return cachedTexturesPromise;
}

export function buildInPlaceClip(rawClip: THREE.AnimationClip): THREE.AnimationClip {
  const cloned = rawClip.clone();
  for (const track of cloned.tracks) {
    if (/hips\.position$/i.test(track.name) && track.values.length >= 3) {
      const originX = track.values[0];
      const originZ = track.values[2];
      for (let i = 0; i < track.values.length; i += 3) {
        track.values[i] = originX;
        track.values[i + 2] = originZ;
      }
    }
  }
  return cloned;
}

export function alignClipBoneTracks(
  clip: THREE.AnimationClip,
  skeletonBoneNames: Set<string>
): THREE.AnimationClip {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    const dotIdx = track.name.indexOf('.');
    if (dotIdx === -1) continue;
    const nodeName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx);
    if (skeletonBoneNames.has(nodeName)) continue;

    const bare = nodeName.replace(/^mixamorig:?/i, '');
    for (const candidate of skeletonBoneNames) {
      if (candidate.replace(/^mixamorig:?/i, '') === bare) {
        track.name = `${candidate}${prop}`;
        break;
      }
    }
  }
  return cloned;
}

async function loadRawClipOnce(id: LuffyFbxAnimId): Promise<THREE.AnimationClip | null> {
  const cached = cachedRawClips.get(id);
  if (cached) return cached;

  const inflight = inflightClipLoads.get(id);
  if (inflight) return inflight;

  const entry = LUFFY_BASE_FBX_CLIPS.find((c) => c.id === id);
  if (!entry) return null;

  const promise = (async (): Promise<THREE.AnimationClip | null> => {
    try {
      if (entry.format === 'fbx7500') {
        const fbxLoader = new FBXLoader(createLuffyLoadingManager());
        const fbx = await fbxLoader.loadAsync(entry.url);
        const clip = fbx.animations[0] ?? null;
        // Dispose temporary FBX mesh immediately after extracting animation clip
        fbx.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else if (m.material) m.material.dispose();
        });
        if (clip) {
          clip.name = id;
          cachedRawClips.set(id, clip);
        }
        return clip;
      }

      const res = await fetch(entry.url);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      const clip = parseFbx6100Animation(buf, id);
      cachedRawClips.set(id, clip);
      return clip;
    } catch (err) {
      console.warn(`[LuffyBaseFBX] Failed loading animation "${id}":`, err);
      return null;
    } finally {
      inflightClipLoads.delete(id);
    }
  })();

  inflightClipLoads.set(id, promise);
  return promise;
}

export function mapFighterStateToLuffyClip(
  state: FighterState,
  walkSpeedHint = 1
): {
  clipId: LuffyFbxAnimId;
  timeScale: number;
  loop: boolean;
} {
  switch (state) {
    case 'move':
      if (walkSpeedHint < 0.45) {
        return { clipId: 'walk', timeScale: 1.15, loop: true };
      }
      return { clipId: 'run', timeScale: 1.24, loop: true };
    case 'dash':
      return { clipId: 'run', timeScale: 1.82, loop: true };
    case 'attack':
      return { clipId: 'punch', timeScale: 1.72, loop: false };
    case 'skill':
      return { clipId: 'punch', timeScale: 1.48, loop: true };
    case 'ultimate':
      return { clipId: 'punch', timeScale: 1.32, loop: true };
    case 'jump':
      return { clipId: 'jumpUp', timeScale: 1.08, loop: false };
    case 'guard':
      return { clipId: 'strafeLeft', timeScale: 0.46, loop: true };
    case 'perfect_guard':
      return { clipId: 'strafeRight', timeScale: 0.86, loop: true };
    case 'charge_heavy':
      return { clipId: 'strafeRight', timeScale: 0.56, loop: true };
    case 'hitstun':
    case 'launched':
    case 'knockdown':
    case 'ringout':
      return { clipId: 'jumpDown', timeScale: 1.18, loop: false };
    case 'transform':
      return { clipId: 'wave', timeScale: 1.38, loop: false };
    case 'ko':
      return { clipId: 'jumpDown', timeScale: 0.78, loop: false };
    default:
      return { clipId: 'standing', timeScale: 1.0, loop: true };
  }
}

function applyBoneAxisStretch(
  limbBone: THREE.Object3D | null,
  endBone: THREE.Object3D | null,
  stretch: number,
  endBoostMult = 0.28
): void {
  if (!limbBone) return;
  const s = THREE.MathUtils.clamp(stretch, 1, 2.85);
  const radial = s > 1.01 ? 1 / Math.pow(s, 0.14) : 1;
  limbBone.scale.set(radial, s, radial);
  if (endBone) {
    if (s > 1.01) {
      const fistBoost = 1 + (s - 1) * endBoostMult;
      endBone.scale.set(fistBoost / radial, fistBoost / s, fistBoost / radial);
    } else {
      endBone.scale.setScalar(1);
    }
  }
}

/**
 * Loads the official Monkey D. Luffy FBX 3D model (`/models/luffy/`) with
 * Mixamo texture remapping (`luffy_d.png`, `eye_d.png`) and all 9 animations
 * (`standing`, `run`, `walk`, `punch`, `jumpUp`, `jumpDown`, `strafeLeft`, `strafeRight`, `wave`)
 * adapted cleanly to `LoadedUniversalAvatar` for Luffy Base Form!
 */
export async function loadLuffyBaseFbxAvatar(opts?: {
  targetHeight?: number;
  rimHex?: string;
}): Promise<LoadedUniversalAvatar> {
  // Heroic anime scale: default 3.15m, respecting larger overrides and clamping minimum >= 2.95m
  const targetHeight = Math.max(2.95, opts?.targetHeight ?? 3.15);
  const rimColor = new THREE.Color(opts?.rimHex ?? '#ef4444').lerp(
    new THREE.Color('#ffedd5'),
    0.58
  );
  const rimCacheTag = rimColor.getHexString();
  const faceIndent = createFaceIndentUniforms();

  const [textures, punchBuffer, standingRaw] = await Promise.all([
    getSharedLuffyTextures(),
    getPunchFbxBuffer(),
    loadRawClipOnce('standing'),
  ]);

  const fbxLoader = new FBXLoader(createLuffyLoadingManager());
  const fbxRoot = fbxLoader.parse(punchBuffer.slice(0), '/models/luffy/animations/');

  const boneNames = new Set<string>();
  const disposableMaterials: THREE.Material[] = [];
  let rLowerArm: THREE.Object3D | null = null;
  let lLowerArm: THREE.Object3D | null = null;
  let rHand: THREE.Object3D | null = null;
  let lHand: THREE.Object3D | null = null;
  let rLowerLeg: THREE.Object3D | null = null;
  let lLowerLeg: THREE.Object3D | null = null;
  let rFoot: THREE.Object3D | null = null;
  let lFoot: THREE.Object3D | null = null;

  fbxRoot.traverse((obj) => {
    if ((obj as THREE.Bone).isBone && obj.name) {
      boneNames.add(obj.name);
      const low = obj.name.toLowerCase().replace(/^mixamorig:?/, '');
      if (!rLowerArm && low === 'rightforearm') rLowerArm = obj;
      else if (!lLowerArm && low === 'leftforearm') lLowerArm = obj;
      else if (!rHand && low === 'righthand') rHand = obj;
      else if (!lHand && low === 'lefthand') lHand = obj;
      else if (!rLowerLeg && low === 'rightleg') rLowerLeg = obj;
      else if (!lLowerLeg && low === 'leftleg') lLowerLeg = obj;
      else if (!rFoot && low === 'rightfoot') rFoot = obj;
      else if (!lFoot && low === 'leftfoot') lFoot = obj;
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const convertMat = (srcMat: THREE.Material, idx: number): THREE.MeshStandardMaterial => {
      const anyMat = srcMat as THREE.MeshPhongMaterial & THREE.MeshStandardMaterial;
      const matName = (anyMat.name || mesh.name || '').toLowerCase();
      const isEye = matName.includes('eye');

      // Clean bright 0xffffff multiplier + subtle warm albedo self-lift + crisp Fresnel rim glow
      const diffuseMap = isEye ? textures.eye : textures.body;
      const stdMat = new THREE.MeshStandardMaterial({
        name: anyMat.name,
        map: diffuseMap,
        color: 0xffffff,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: diffuseMap,
        emissiveIntensity: isEye ? 0.1 : 0.14,
        roughness: isEye ? 0.24 : 0.56,
        metalness: 0.03,
        envMapIntensity: isEye ? 0.85 : 0.68,
        side: THREE.DoubleSide,
        transparent: false,
        opacity: 1,
      });

      stdMat.onBeforeCompile = (shader) => {
        shader.uniforms.uLuffyRimColor = { value: rimColor };
        shader.fragmentShader =
          `uniform vec3 uLuffyRimColor;\n` +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            vec3 lfView = normalize(vViewPosition);
            float lfRim = pow(1.0 - clamp(abs(dot(normal, lfView)), 0.0, 1.0), 3.6);
            outgoingLight += uLuffyRimColor * lfRim * 0.20;
            #include <opaque_fragment>
            `
          );
      };

      injectFaceIndentShader(stdMat, faceIndent, `luffy_fbx_${idx}_${rimCacheTag}`);
      if (anyMat.map && anyMat.map !== textures.body && anyMat.map !== textures.eye) {
        anyMat.map.dispose();
      }
      srcMat.dispose();
      disposableMaterials.push(stdMat);
      return stdMat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m, i) => convertMat(m, i));
    } else if (mesh.material) {
      mesh.material = convertMat(mesh.material, 0);
    }
  });

  const mixer = new THREE.AnimationMixer(fbxRoot);
  const actionsById = new Map<LuffyFbxAnimId, THREE.AnimationAction>();

  const registerInstanceClip = (id: LuffyFbxAnimId, raw: THREE.AnimationClip): void => {
    if (actionsById.has(id)) return;
    const aligned = alignClipBoneTracks(raw, boneNames);
    const inPlace = buildInPlaceClip(aligned);
    inPlace.name = id;
    actionsById.set(id, mixer.clipAction(inPlace));
  };

  if (fbxRoot.animations.length > 0) {
    const punchClip = fbxRoot.animations[0];
    punchClip.name = 'punch';
    if (!cachedRawClips.has('punch')) {
      cachedRawClips.set('punch', punchClip.clone());
    }
    registerInstanceClip('punch', punchClip);
  }
  if (standingRaw) {
    registerInstanceClip('standing', standingRaw);
  }

  // Put character into standing pose BEFORE measuring SkinnedMesh vertex Box3 so feet sit flush at y = 0!
  const initialClipId: LuffyFbxAnimId = actionsById.has('standing') ? 'standing' : 'punch';
  let activeAction: THREE.AnimationAction | null = actionsById.get(initialClipId) ?? null;
  if (activeAction) {
    activeAction.reset();
    activeAction.setEffectiveWeight(1);
    activeAction.play();
    mixer.update(0);
  }

  // Hierarchy: container (Fighter.syncScale) -> motionPivot (combat lunge/lean/squash) -> fbxRoot (normalized mesh)
  const container = new THREE.Group();
  const motionPivot = new THREE.Group();
  motionPivot.add(fbxRoot);
  container.add(motionPivot);

  fbxRoot.position.set(0, 0, 0);
  fbxRoot.scale.setScalar(1);
  fbxRoot.updateMatrixWorld(true);

  const rawBox = computeSkinnedWorldBox(fbxRoot);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scaleFactor = rawSize.y > 0.001 ? targetHeight / rawSize.y : 1;
  fbxRoot.scale.setScalar(scaleFactor);
  fbxRoot.updateMatrixWorld(true);

  const scaledBox = computeSkinnedWorldBox(fbxRoot);
  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  fbxRoot.position.x = -scaledCenter.x;
  fbxRoot.position.z = -scaledCenter.z;
  fbxRoot.position.y = -scaledBox.min.y;
  fbxRoot.updateMatrixWorld(true);

  let disposed = false;

  // Preload the remaining 7 clips in the background and bind them automatically when ready
  const bgIds: LuffyFbxAnimId[] = [
    'run',
    'walk',
    'jumpUp',
    'jumpDown',
    'strafeLeft',
    'strafeRight',
    'wave',
  ];
  void Promise.allSettled(
    bgIds.map(async (id) => {
      const raw = await loadRawClipOnce(id);
      if (raw && !disposed) {
        registerInstanceClip(id, raw);
      }
    })
  );

  const switchToAnim = (
    clipId: LuffyFbxAnimId,
    timeScale = 1.0,
    loop = true,
    forceRestart = false,
    startRatio = 0
  ) => {
    const resolvedId: LuffyFbxAnimId = actionsById.has(clipId)
      ? clipId
      : clipId === 'run' && actionsById.has('walk')
        ? 'walk'
        : clipId === 'walk' && actionsById.has('run')
          ? 'run'
          : (clipId === 'strafeLeft' || clipId === 'strafeRight') && actionsById.has('standing')
            ? 'standing'
            : actionsById.has('standing')
              ? 'standing'
              : 'punch';
    const next = actionsById.get(resolvedId);
    if (!next) return;

    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    next.setEffectiveTimeScale(timeScale);

    if (next === activeAction) {
      if (forceRestart) {
        next.reset();
        if (startRatio > 0) {
          next.time = next.getClip().duration * startRatio;
        }
        next.play();
      }
      return;
    }

    next.reset();
    if (startRatio > 0) {
      next.time = next.getClip().duration * startRatio;
    }
    next.setEffectiveWeight(1);
    next.play();
    if (activeAction) {
      activeAction.crossFadeTo(next, 0.1, false);
    }
    activeAction = next;
  };

  let prevState: FighterState = 'idle';
  let prevAttackProgress = 0;
  let prevStrikeSide: 1 | -1 | 0 = 1;
  let prevWalkCycle = 0;
  let manualLimb: 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg' | 'none' = 'none';
  let manualStretch = 1;
  let manualHoldTimer = 0;

  const resetAllLimbStretches = () => {
    applyBoneAxisStretch(rLowerArm, rHand, 1);
    applyBoneAxisStretch(lLowerArm, lHand, 1);
    applyBoneAxisStretch(rLowerLeg, rFoot, 1);
    applyBoneAxisStretch(lLowerLeg, lFoot, 1);
  };

  return {
    format: 'fbx',
    container,
    name: 'Luffy Base 3D (FBX)',
    formKey: 'luffy_base',
    sourceKey: LUFFY_BASE_FBX_MODEL_PATH,
    mixer,
    faceIndent,
    playClip: (clipKey) => {
      if (clipKey === 'run') switchToAnim('run', 1.24, true);
      else if (clipKey === 'attack') switchToAnim('punch', 1.72, false, true, 0.08);
      else if (clipKey === 'skill') switchToAnim('punch', 1.48, true, true, 0.06);
      else if (clipKey === 'ultimate') switchToAnim('punch', 1.32, true, true, 0.04);
      else if (clipKey === 'hit') switchToAnim('jumpDown', 1.18, false, true);
      else switchToAnim('standing', 1.0, true);
    },
    setLimbStretch: (limb, stretch) => {
      manualLimb = limb;
      manualStretch = limb === 'none' ? 1 : Math.max(1, stretch);
      manualHoldTimer = limb === 'none' ? 0 : 0.14;
      resetAllLimbStretches();
      if (limb === 'rightArm') {
        applyBoneAxisStretch(rLowerArm, rHand, Math.min(2.75, stretch), 0.3);
      } else if (limb === 'leftArm') {
        applyBoneAxisStretch(lLowerArm, lHand, Math.min(2.75, stretch), 0.3);
      } else if (limb === 'bothArms') {
        applyBoneAxisStretch(rLowerArm, rHand, Math.min(2.65, stretch), 0.28);
        applyBoneAxisStretch(lLowerArm, lHand, Math.min(2.65, stretch), 0.28);
      } else if (limb === 'rightLeg') {
        applyBoneAxisStretch(rLowerLeg, rFoot, Math.min(2.5, stretch), 0.22);
      } else if (limb === 'leftLeg') {
        applyBoneAxisStretch(lLowerLeg, lFoot, Math.min(2.5, stretch), 0.22);
      }
    },
    update: (dt, elapsed, state, walkCycle, attackProgress, _isGear5, strikeSide = 1) => {
      const walkDelta = Math.abs(walkCycle - prevWalkCycle) / Math.max(0.001, dt);
      prevWalkCycle = walkCycle;

      const target = mapFighterStateToLuffyClip(state, walkDelta / 9.5);
      const isStrikeState = state === 'attack' || state === 'skill' || state === 'ultimate';
      const restartedSwing =
        isStrikeState &&
        (prevState !== state ||
          attackProgress < prevAttackProgress - 0.18 ||
          strikeSide !== prevStrikeSide);

      switchToAnim(
        target.clipId,
        target.timeScale,
        target.loop,
        restartedSwing,
        restartedSwing ? 0.08 : 0
      );
      mixer.update(dt);

      if (manualHoldTimer > 0) {
        manualHoldTimer = Math.max(0, manualHoldTimer - dt);
        if (manualHoldTimer === 0) {
          manualLimb = 'none';
          manualStretch = 1;
        }
      }

      const k = 1 - Math.exp(-16 * dt);
      let targetRotX = 0;
      let targetRotY = 0;
      let targetRotZ = 0;
      let targetPosY = 0;
      let targetPosZ = 0;
      let targetScaleX = 1;
      let targetScaleY = 1;
      let targetScaleZ = 1;

      if (state === 'ko') {
        targetRotX = -Math.PI * 0.46;
        targetPosY = 0.08;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (
        state === 'hitstun' ||
        state === 'launched' ||
        state === 'knockdown' ||
        state === 'ringout'
      ) {
        targetRotX = state === 'launched' ? -0.38 : -0.26;
        targetRotZ = Math.sin(elapsed * 22) * 0.05;
        targetPosZ = -0.14;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (isStrikeState) {
        const p = THREE.MathUtils.clamp(attackProgress, 0, 1);
        const swing = Math.sin(p * Math.PI);
        const windup = p < 0.24 ? Math.sin((p / 0.24) * Math.PI * 0.5) : 0;
        const lungeMult = state === 'ultimate' ? 0.58 : state === 'skill' ? 0.44 : 0.32;

        targetRotX = -0.08 * windup + 0.2 * swing;
        targetRotY =
          strikeSide === 0
            ? 0
            : strikeSide * (0.24 * windup - 0.34 * swing);
        targetRotZ = strikeSide === 0 ? 0 : strikeSide * -0.06 * swing;
        targetPosZ = -0.14 * windup + lungeMult * swing;
        targetScaleX = 1 - swing * 0.035;
        targetScaleY = 1 + swing * 0.03;
        targetScaleZ = 1 + swing * 0.065;

        // Automatic Gomu Gomu rubber arm stretch synchronized with attackProgress when no manual stretch overrides
        if (manualLimb === 'none' || manualStretch <= 1.01) {
          const rubberAmp =
            state === 'ultimate' ? 1.35 : state === 'skill' ? 0.92 : 0.56;
          const autoStretch = 1 + Math.pow(swing, 0.85) * rubberAmp;
          const boost = state === 'ultimate' ? 0.44 : 0.28;
          resetAllLimbStretches();
          if (strikeSide === 0) {
            applyBoneAxisStretch(rLowerArm, rHand, autoStretch, boost);
            applyBoneAxisStretch(lLowerArm, lHand, autoStretch, boost);
          } else if (strikeSide < 0) {
            applyBoneAxisStretch(lLowerArm, lHand, autoStretch, boost);
          } else {
            applyBoneAxisStretch(rLowerArm, rHand, autoStretch, boost);
          }
        }
      } else if (state === 'dash') {
        targetRotX = 0.26;
        targetPosZ = 0.22;
        targetScaleX = 0.96;
        targetScaleY = 0.97;
        targetScaleZ = 1.06;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (state === 'move') {
        targetRotX = 0.1;
        targetRotZ = -Math.cos(walkCycle) * 0.035;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (state === 'guard' || state === 'perfect_guard') {
        targetRotX = 0.12;
        targetRotY = state === 'perfect_guard' ? 0.28 : -0.22;
        targetPosZ = -0.08;
        targetScaleY = 0.97;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (state === 'charge_heavy') {
        const pulse = Math.sin(elapsed * 16) * 0.025;
        targetRotX = -0.1;
        targetRotY = 0.26;
        targetPosZ = -0.12;
        targetScaleX = 1.03 + pulse;
        targetScaleY = 0.95 - pulse;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else if (state === 'transform') {
        targetRotX = -0.14;
        targetPosY = 0.06;
        targetScaleX = 1.04;
        targetScaleY = 1.04;
        targetScaleZ = 1.04;
        if (manualLimb === 'none') resetAllLimbStretches();
      } else {
        if (manualLimb === 'none') resetAllLimbStretches();
      }

      motionPivot.rotation.x = THREE.MathUtils.lerp(motionPivot.rotation.x, targetRotX, k);
      motionPivot.rotation.y = THREE.MathUtils.lerp(motionPivot.rotation.y, targetRotY, k);
      motionPivot.rotation.z = THREE.MathUtils.lerp(motionPivot.rotation.z, targetRotZ, k);
      motionPivot.position.y = THREE.MathUtils.lerp(motionPivot.position.y, targetPosY, k);
      motionPivot.position.z = THREE.MathUtils.lerp(motionPivot.position.z, targetPosZ, k);
      motionPivot.scale.x = THREE.MathUtils.lerp(motionPivot.scale.x, targetScaleX, k);
      motionPivot.scale.y = THREE.MathUtils.lerp(motionPivot.scale.y, targetScaleY, k);
      motionPivot.scale.z = THREE.MathUtils.lerp(motionPivot.scale.z, targetScaleZ, k);

      prevState = state;
      prevAttackProgress = attackProgress;
      prevStrikeSide = strikeSide;
    },
    dispose: () => {
      disposed = true;
      mixer.stopAllAction();
      disposableMaterials.forEach((m) => m.dispose());
      fbxRoot.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.geometry) {
          m.geometry.dispose();
        }
      });
    },
  };
}
