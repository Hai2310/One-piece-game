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
            tex.anisotropy = 4;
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

export function mapFighterStateToLuffyClip(state: FighterState): {
  clipId: LuffyFbxAnimId;
  timeScale: number;
  loop: boolean;
} {
  switch (state) {
    case 'move':
      return { clipId: 'run', timeScale: 1.18, loop: true };
    case 'dash':
      return { clipId: 'run', timeScale: 1.72, loop: true };
    case 'attack':
      return { clipId: 'punch', timeScale: 1.52, loop: false };
    case 'skill':
      return { clipId: 'punch', timeScale: 1.38, loop: true };
    case 'ultimate':
      return { clipId: 'punch', timeScale: 1.22, loop: true };
    case 'jump':
      return { clipId: 'jumpUp', timeScale: 1.05, loop: false };
    case 'guard':
    case 'perfect_guard':
      return { clipId: 'strafeLeft', timeScale: 0.42, loop: true };
    case 'hitstun':
    case 'launched':
    case 'knockdown':
    case 'ringout':
      return { clipId: 'jumpDown', timeScale: 1.15, loop: false };
    case 'transform':
      return { clipId: 'wave', timeScale: 1.35, loop: false };
    case 'ko':
      return { clipId: 'jumpDown', timeScale: 0.75, loop: false };
    default:
      return { clipId: 'standing', timeScale: 1.0, loop: true };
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
  const targetHeight = opts?.targetHeight ?? 2.45;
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
  let rLowerLeg: THREE.Object3D | null = null;

  fbxRoot.traverse((obj) => {
    if ((obj as THREE.Bone).isBone && obj.name) {
      boneNames.add(obj.name);
      const low = obj.name.toLowerCase().replace(/^mixamorig:?/, '');
      if (!rLowerArm && low === 'rightforearm') rLowerArm = obj;
      else if (!lLowerArm && low === 'leftforearm') lLowerArm = obj;
      else if (!rLowerLeg && low === 'rightleg') rLowerLeg = obj;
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

      // Prefer our clean shared sRGB textures so there are zero broken Mixamo path lookups
      const diffuseMap = isEye ? textures.eye : textures.body;
      const stdMat = new THREE.MeshStandardMaterial({
        name: anyMat.name,
        map: diffuseMap,
        color: isEye ? 0xffffff : 0xf2ebe4,
        roughness: isEye ? 0.32 : 0.82,
        metalness: 0.02,
        envMapIntensity: isEye ? 0.55 : 0.36,
        side: THREE.DoubleSide,
        transparent: false,
        opacity: 1,
      });

      injectFaceIndentShader(stdMat, faceIndent, `luffy_fbx_${idx}`);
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

  // Put character into standing pose BEFORE measuring Box3 so feet sit perfectly at y = 0!
  const initialClipId: LuffyFbxAnimId = actionsById.has('standing') ? 'standing' : 'punch';
  let activeAction: THREE.AnimationAction | null = actionsById.get(initialClipId) ?? null;
  if (activeAction) {
    activeAction.reset();
    activeAction.setEffectiveWeight(1);
    activeAction.play();
    mixer.update(0);
  }

  // Fit & ground flush on y = 0 matching the arena fighter height
  const container = new THREE.Group();
  container.add(fbxRoot);

  fbxRoot.position.set(0, 0, 0);
  fbxRoot.scale.setScalar(1);
  fbxRoot.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(fbxRoot);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const scaleFactor = rawSize.y > 0.001 ? targetHeight / rawSize.y : 1;
  fbxRoot.scale.setScalar(scaleFactor);
  fbxRoot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(fbxRoot);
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
    forceRestart = false
  ) => {
    const resolvedId: LuffyFbxAnimId = actionsById.has(clipId)
      ? clipId
      : clipId === 'run' && actionsById.has('walk')
        ? 'walk'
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
        next.reset().play();
      }
      return;
    }

    next.reset();
    next.setEffectiveWeight(1);
    next.play();
    if (activeAction) {
      activeAction.crossFadeTo(next, 0.12, false);
    }
    activeAction = next;
  };

  let prevState: FighterState = 'idle';
  let prevAttackProgress = 0;

  return {
    format: 'fbx',
    container,
    name: 'Luffy Base 3D (FBX)',
    formKey: 'luffy_base',
    sourceKey: LUFFY_BASE_FBX_MODEL_PATH,
    mixer,
    faceIndent,
    playClip: (clipKey) => {
      if (clipKey === 'run') switchToAnim('run', 1.18, true);
      else if (clipKey === 'attack') switchToAnim('punch', 1.5, false, true);
      else if (clipKey === 'skill' || clipKey === 'ultimate') switchToAnim('punch', 1.32, true, true);
      else if (clipKey === 'hit') switchToAnim('jumpDown', 1.15, false, true);
      else switchToAnim('standing', 1.0, true);
    },
    setLimbStretch: (limb, stretch) => {
      if (rLowerArm) {
        rLowerArm.scale.setScalar(1);
        if (limb === 'rightArm') rLowerArm.scale.y = Math.min(2.6, stretch);
      }
      if (lLowerArm) {
        lLowerArm.scale.setScalar(1);
        if (limb === 'leftArm') lLowerArm.scale.y = Math.min(2.6, stretch);
      }
      if (rLowerLeg) {
        rLowerLeg.scale.setScalar(1);
        if (limb === 'rightLeg') rLowerLeg.scale.y = Math.min(2.4, stretch);
      }
    },
    update: (dt, _elapsed, state, _walkCycle, attackProgress, _isGear5, strikeSide = 1) => {
      const target = mapFighterStateToLuffyClip(state);
      const restartedSwing =
        (state === 'attack' || state === 'skill' || state === 'ultimate') &&
        (prevState !== state || attackProgress < prevAttackProgress - 0.25);

      switchToAnim(target.clipId, target.timeScale, target.loop, restartedSwing);
      mixer.update(dt);

      const k = 1 - Math.exp(-14 * dt);
      if (state === 'ko') {
        container.rotation.x = THREE.MathUtils.lerp(container.rotation.x, -Math.PI * 0.46, k);
        container.rotation.y = THREE.MathUtils.lerp(container.rotation.y, 0, k);
      } else if (state === 'hitstun' || state === 'launched') {
        container.rotation.x = THREE.MathUtils.lerp(container.rotation.x, -0.24, k);
        container.rotation.y = THREE.MathUtils.lerp(container.rotation.y, 0, k);
      } else if (state === 'attack' || state === 'skill' || state === 'ultimate') {
        const swing = Math.sin(Math.min(1, Math.max(0, attackProgress)) * Math.PI);
        container.rotation.x = THREE.MathUtils.lerp(container.rotation.x, 0.14 * swing, k);
        container.rotation.y = THREE.MathUtils.lerp(
          container.rotation.y,
          strikeSide === 0 ? 0 : strikeSide * -0.18 * swing,
          k
        );
      } else {
        container.rotation.x = THREE.MathUtils.lerp(container.rotation.x, 0, k);
        container.rotation.y = THREE.MathUtils.lerp(container.rotation.y, 0, k);
      }

      prevState = state;
      prevAttackProgress = attackProgress;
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
