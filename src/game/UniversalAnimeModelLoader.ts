import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import {
  VRM,
  VRMLoaderPlugin,
  VRMUtils,
  type VRMHumanBoneName,
} from '@pixiv/three-vrm';
import type { CharacterId, FighterState, Gear4SubMode } from './types';
import {
  createFaceIndentUniforms,
  injectFaceIndentShader,
  type FaceIndentUniforms,
} from './shaders/RubberWorldShader';
import {
  loadLuffyBaseFbxAvatar,
  LUFFY_BASE_FBX_MODEL_PATH,
} from './LuffyFbxBaseLoader';

export type SupportedModelExt = 'vrm' | 'glb' | 'gltf' | 'fbx';

export interface ManifestFormEntry {
  characterId: CharacterId;
  label: string;
  modelPath: string | null;
  ultimateVideoPath: string | null;
  sketchfabUid?: string;
  targetHeight?: number;
  rimHex?: string;
}

export interface ModelManifestFile {
  version: string;
  featuredSketchfab?: Record<
    string,
    {
      uid: string;
      name: string;
      viewerUrl: string;
      downloadFormatHint: string;
    }
  >;
  forms: Record<string, ManifestFormEntry>;
}

export interface StoredStudioRecord {
  key: string;
  kind: 'model' | 'anim' | 'video';
  fileName: string;
  ext: string;
  mimeType: string;
  buffer: ArrayBuffer;
  updatedAt: number;
}

export interface SketchfabModelSummary {
  uid: string;
  name: string;
  author: string;
  viewerUrl: string;
  thumbnailUrl: string;
  faceCount: number;
  animationCount: number;
  isDownloadable: boolean;
  licenseLabel: string;
}

export interface LoadedUniversalAvatar {
  readonly format: SupportedModelExt;
  readonly container: THREE.Group;
  readonly name: string;
  readonly formKey: string;
  readonly sourceKey?: string;
  readonly vrm?: VRM;
  readonly mixer?: THREE.AnimationMixer;
  readonly faceIndent: FaceIndentUniforms;
  playClip: (clipKey: 'idle' | 'run' | 'attack' | 'skill' | 'ultimate' | 'hit') => void;
  setLimbStretch: (limb: 'rightArm' | 'leftArm' | 'rightLeg' | 'none', stretch: number) => void;
  update: (
    dt: number,
    elapsed: number,
    state: FighterState,
    walkCycle: number,
    attackProgress: number,
    isGear5: boolean,
    strikeSide?: 1 | -1 | 0
  ) => void;
  dispose: () => void;
}

const DB_NAME = 'grandline_model_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

let sharedThreeBandGradient: THREE.DataTexture | null = null;
let sharedDracoLoader: DRACOLoader | null = null;
let cachedManifest: ModelManifestFile | null = null;
const remoteModelBufferCache = new Map<string, ArrayBuffer>();

function getThreeBandToonGradient(): THREE.DataTexture {
  if (sharedThreeBandGradient) return sharedThreeBandGradient;
  // Crisp 3-step anime cel-shading gradient (shadow -> midtone -> highlight)
  const colors = new Uint8Array([
    108, 102, 118, 255,
    196, 192, 202, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedThreeBandGradient = tex;
  return tex;
}

function getDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
    );
  }
  return sharedDracoLoader;
}

export function resolveCanonicalFormKey(
  formId: string,
  subMode: Gear4SubMode
): string {
  if (formId === 'luffy_gear4') {
    return subMode === 'snakeman' ? 'luffy_gear4_snakeman' : 'luffy_gear4_boundman';
  }
  return formId;
}

export async function loadModelManifest(): Promise<ModelManifestFile> {
  if (cachedManifest) return cachedManifest;
  try {
    const res = await fetch('/specs/model_manifest.json');
    if (res.ok) {
      cachedManifest = (await res.json()) as ModelManifestFile;
      return cachedManifest;
    }
  } catch {
    // Fallback to empty manifest if offline
  }
  cachedManifest = { version: '2.0.0', forms: {} };
  return cachedManifest;
}

// ============================================================================
// IndexedDB Persistence (`grandline_model_studio_db`)
// ============================================================================

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
  });
}

export async function saveStudioAsset(record: StoredStudioRecord): Promise<void> {
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB write failed'));
    };
  });
}

export async function getStudioAsset(key: string): Promise<StoredStudioRecord | null> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredStudioRecord | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteStudioAsset(key: string): Promise<void> {
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore
  }
}

export async function listStudioAssetsMetadata(): Promise<
  Array<Omit<StoredStudioRecord, 'buffer'> & { byteLength: number }>
> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        db.close();
        const rows = (req.result as StoredStudioRecord[]) ?? [];
        resolve(
          rows.map((r) => ({
            key: r.key,
            kind: r.kind,
            fileName: r.fileName,
            ext: r.ext,
            mimeType: r.mimeType,
            updatedAt: r.updatedAt,
            byteLength: r.buffer?.byteLength ?? 0,
          }))
        );
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

/**
 * Resolves an optional `.mp4` / `.webm` Ultimate cut-in video URL for `formKey`:
 * 1. Checks user-uploaded IndexedDB video (`video:<formKey>` or `video:char:<characterId>`).
 * 2. Checks `public/specs/model_manifest.json` (`ultimateVideoPath`).
 */
export async function resolveUltimateVideoUrl(
  characterId: CharacterId,
  formKey: string
): Promise<{ url: string; revokeOnEnd: boolean } | null> {
  const perForm = await getStudioAsset(`video:${formKey}`);
  if (perForm) {
    const blob = new Blob([perForm.buffer], {
      type: perForm.mimeType || 'video/webm',
    });
    return { url: URL.createObjectURL(blob), revokeOnEnd: true };
  }
  const perChar = await getStudioAsset(`video:char:${characterId}`);
  if (perChar) {
    const blob = new Blob([perChar.buffer], {
      type: perChar.mimeType || 'video/webm',
    });
    return { url: URL.createObjectURL(blob), revokeOnEnd: true };
  }
  const manifest = await loadModelManifest();
  const entry = manifest.forms[formKey];
  if (entry?.ultimateVideoPath) {
    return { url: entry.ultimateVideoPath, revokeOnEnd: false };
  }
  return null;
}

// ============================================================================
// Sketchfab Public Search & Metadata API (`338ea5a381a34210b13d89cfe049c410`)
// ============================================================================

export function extractSketchfabUid(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-f0-9]{32}$/i.test(trimmed)) return trimmed.toLowerCase();
  const match = trimmed.match(/([a-f0-9]{32})(?:[/?#]|$)/i);
  return match ? match[1].toLowerCase() : null;
}

function mapSketchfabJsonToSummary(item: Record<string, unknown>): SketchfabModelSummary {
  const uid = String(item.uid ?? '');
  const thumbs = (
    (item.thumbnails as { images?: Array<{ url?: string; width?: number }> } | undefined)
      ?.images ?? []
  ).sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  const userObj = item.user as { displayName?: string; username?: string } | undefined;
  const licenseObj = item.license as { label?: string } | undefined;
  return {
    uid,
    name: String(item.name ?? '3D Anime Model'),
    author: String(userObj?.displayName ?? userObj?.username ?? 'Sketchfab Creator'),
    viewerUrl: String(
      item.viewerUrl ?? `https://sketchfab.com/3d-models/${uid}`
    ),
    thumbnailUrl: String(thumbs[0]?.url ?? ''),
    faceCount: Number(item.faceCount ?? 0),
    animationCount: Number(item.animationCount ?? 0),
    isDownloadable: Boolean(item.isDownloadable),
    licenseLabel: String(licenseObj?.label ?? 'Standard'),
  };
}

export async function fetchSketchfabModelInfo(
  urlOrUid: string
): Promise<SketchfabModelSummary | null> {
  const uid = extractSketchfabUid(urlOrUid);
  if (!uid) return null;
  try {
    const res = await fetch(`https://api.sketchfab.com/v3/models/${uid}`);
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    return mapSketchfabJsonToSummary(json);
  } catch {
    return null;
  }
}

export async function searchSketchfabModels(
  query: string
): Promise<SketchfabModelSummary[]> {
  const q = encodeURIComponent(query.trim() || 'one piece luffy');
  try {
    const res = await fetch(
      `https://api.sketchfab.com/v3/search?type=models&downloadable=true&count=12&q=${q}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    return (data.results ?? []).map(mapSketchfabJsonToSummary);
  } catch {
    return [];
  }
}

/**
 * Attempts automated Sketchfab `.glb` download via server-side `/api/sketchfab/download-url` proxy
 * so `SKETCHFAB_API_TOKEN` stays exclusively on the server. If unconfigured, returns
 * `{ status: 'requires_manual_glb', downloadPageUrl }` so the user can grab the `.glb` in 1 click.
 */
export async function tryAutoDownloadSketchfabGlb(uid: string): Promise<
  | { status: 'downloaded'; buffer: ArrayBuffer; fileName: string }
  | { status: 'requires_manual_glb'; downloadPageUrl: string }
> {
  const cleanUid = uid.trim().toLowerCase();
  const downloadPageUrl = `https://sketchfab.com/3d-models/${cleanUid}#download`;
  if (!/^[a-f0-9]{32}$/.test(cleanUid)) {
    return { status: 'requires_manual_glb', downloadPageUrl };
  }
  try {
    const metaRes = await fetch(`/api/sketchfab/download-url?uid=${encodeURIComponent(cleanUid)}`);
    if (!metaRes.ok) {
      return { status: 'requires_manual_glb', downloadPageUrl };
    }
    const meta = (await metaRes.json()) as { glbUrl?: string | null };
    const glbUrl = meta.glbUrl;
    if (!glbUrl || !glbUrl.startsWith('https://')) {
      return { status: 'requires_manual_glb', downloadPageUrl };
    }
    const binRes = await fetch(glbUrl);
    if (!binRes.ok) {
      return { status: 'requires_manual_glb', downloadPageUrl };
    }
    const buffer = await binRes.arrayBuffer();
    return { status: 'downloaded', buffer, fileName: `sketchfab_${cleanUid}.glb` };
  } catch {
    return { status: 'requires_manual_glb', downloadPageUrl };
  }
}

// ============================================================================
// Bone Mapping & Mixamo -> VRM / GLTF Humanoid Retargeting
// ============================================================================

interface HumanoidRigNodes {
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  chest: THREE.Object3D | null;
  head: THREE.Object3D | null;
  lUpperArm: THREE.Object3D | null;
  rUpperArm: THREE.Object3D | null;
  lLowerArm: THREE.Object3D | null;
  rLowerArm: THREE.Object3D | null;
  lUpperLeg: THREE.Object3D | null;
  rUpperLeg: THREE.Object3D | null;
  lLowerLeg: THREE.Object3D | null;
  rLowerLeg: THREE.Object3D | null;
}

const MIXAMO_TO_VRM_BONE: Record<string, VRMHumanBoneName> = {
  mixamorigHips: 'hips',
  mixamorigSpine: 'spine',
  mixamorigSpine1: 'chest',
  mixamorigSpine2: 'upperChest',
  mixamorigNeck: 'neck',
  mixamorigHead: 'head',
  mixamorigLeftShoulder: 'leftShoulder',
  mixamorigLeftArm: 'leftUpperArm',
  mixamorigLeftForeArm: 'leftLowerArm',
  mixamorigLeftHand: 'leftHand',
  mixamorigRightShoulder: 'rightShoulder',
  mixamorigRightArm: 'rightUpperArm',
  mixamorigRightForeArm: 'rightLowerArm',
  mixamorigRightHand: 'rightHand',
  mixamorigLeftUpLeg: 'leftUpperLeg',
  mixamorigLeftLeg: 'leftLowerLeg',
  mixamorigLeftFoot: 'leftFoot',
  mixamorigRightUpLeg: 'rightUpperLeg',
  mixamorigRightLeg: 'rightLowerLeg',
  mixamorigRightFoot: 'rightFoot',
};

function findHumanoidNodesFromScene(root: THREE.Object3D): HumanoidRigNodes {
  const nodes: HumanoidRigNodes = {
    hips: null,
    spine: null,
    chest: null,
    head: null,
    lUpperArm: null,
    rUpperArm: null,
    lLowerArm: null,
    rLowerArm: null,
    lUpperLeg: null,
    rUpperLeg: null,
    lLowerLeg: null,
    rLowerLeg: null,
  };

  root.traverse((obj) => {
    const n = obj.name.toLowerCase().replace(/^mixamorig:?/, '');
    if (!nodes.hips && (n === 'hips' || n === 'pelvis' || n.includes('hip'))) {
      nodes.hips = obj;
    } else if (!nodes.spine && (n === 'spine' || n === 'spine_01' || n === 'torso')) {
      nodes.spine = obj;
    } else if (!nodes.chest && (n === 'spine1' || n === 'spine2' || n.includes('chest'))) {
      nodes.chest = obj;
    } else if (!nodes.head && (n === 'head' || n.endsWith('_head'))) {
      nodes.head = obj;
    } else if (
      !nodes.lUpperArm &&
      /(leftarm|upper_arm\.l|arm_l|l_upperarm|shoulder_l.*arm)/i.test(n)
    ) {
      nodes.lUpperArm = obj;
    } else if (
      !nodes.rUpperArm &&
      /(rightarm|upper_arm\.r|arm_r|r_upperarm|shoulder_r.*arm)/i.test(n)
    ) {
      nodes.rUpperArm = obj;
    } else if (
      !nodes.lLowerArm &&
      /(leftforearm|forearm\.l|lower_arm\.l|forearm_l|l_forearm)/i.test(n)
    ) {
      nodes.lLowerArm = obj;
    } else if (
      !nodes.rLowerArm &&
      /(rightforearm|forearm\.r|lower_arm\.r|forearm_r|r_forearm)/i.test(n)
    ) {
      nodes.rLowerArm = obj;
    } else if (
      !nodes.lUpperLeg &&
      /(leftupleg|thigh\.l|upper_leg\.l|upleg_l|l_thigh)/i.test(n)
    ) {
      nodes.lUpperLeg = obj;
    } else if (
      !nodes.rUpperLeg &&
      /(rightupleg|thigh\.r|upper_leg\.r|upleg_r|r_thigh)/i.test(n)
    ) {
      nodes.rUpperLeg = obj;
    } else if (
      !nodes.lLowerLeg &&
      /(leftleg|shin\.l|calf\.l|lower_leg\.l|leg_l|l_calf)/i.test(n)
    ) {
      nodes.lLowerLeg = obj;
    } else if (
      !nodes.rLowerLeg &&
      /(rightleg|shin\.r|calf\.r|lower_leg\.r|leg_r|r_calf)/i.test(n)
    ) {
      nodes.rLowerLeg = obj;
    }
  });

  return nodes;
}

/**
 * Retargets a Mixamo `.fbx` animation clip onto a `@pixiv/three-vrm` humanoid rig!
 */
export function retargetMixamoClipToVrm(
  clip: THREE.AnimationClip,
  vrm: VRM
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dotIdx = track.name.indexOf('.');
    if (dotIdx === -1) continue;
    const rawBone = track.name.slice(0, dotIdx).replace(':', '');
    const prop = track.name.slice(dotIdx + 1);
    const vrmBoneName = MIXAMO_TO_VRM_BONE[rawBone];
    if (!vrmBoneName) continue;
    const vrmNode = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName);
    if (!vrmNode) continue;

    if (prop === 'quaternion' && track instanceof THREE.QuaternionKeyframeTrack) {
      tracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${vrmNode.name}.quaternion`,
          track.times,
          track.values
        )
      );
    }
  }
  return new THREE.AnimationClip(clip.name || 'mixamo_retargeted', clip.duration, tracks);
}

// ============================================================================
// Anime Cel-Shader & Rim Light Upgrade for `.glb` / `.gltf` / `.fbx`
// ============================================================================

function upgradeModelMaterialsToAnimeToon(
  root: THREE.Object3D,
  rimHex: string,
  faceIndent: FaceIndentUniforms
): THREE.Material[] {
  const createdMaterials: THREE.Material[] = [];
  const gradientMap = getThreeBandToonGradient();
  const rimColor = new THREE.Color(rimHex);

  root.traverse((obj) => {
    obj.frustumCulled = false;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;

    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = srcMats.map((src, idx) => {
      const std = src as THREE.MeshStandardMaterial;
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
      }
      const toon = new THREE.MeshToonMaterial({
        color: std.color ? std.color.clone() : new THREE.Color(0xffffff),
        map: std.map ?? null,
        normalMap: std.normalMap ?? null,
        emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
        emissiveMap: std.emissiveMap ?? null,
        emissiveIntensity: std.emissiveIntensity ?? 0.2,
        gradientMap,
        transparent: Boolean(std.transparent),
        opacity: std.opacity ?? 1,
        alphaTest: std.alphaTest ?? 0,
        side: std.side ?? THREE.FrontSide,
      });

      // Inject Fresnel Haki Rim Light + Luffy Gear 5 Face-Indent Shader
      toon.onBeforeCompile = (shader) => {
        shader.uniforms.uAnimeRimColor = { value: rimColor };
        shader.fragmentShader =
          `uniform vec3 uAnimeRimColor;\n` +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            vec3 anmView = normalize(vViewPosition);
            float anmRim = pow(1.0 - clamp(dot(normal, anmView), 0.0, 1.0), 3.4);
            outgoingLight += uAnimeRimColor * anmRim * 0.24;
            #include <opaque_fragment>
            `
          );
      };
      injectFaceIndentShader(toon, faceIndent, `glb_toon_${idx}`);
      createdMaterials.push(toon);
      return toon;
    });

    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });

  return createdMaterials;
}

function dampBoneRot(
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

// ============================================================================
// Core Multi-Format Loader (`.vrm` + `.glb`/`.gltf` + `.fbx`)
// ============================================================================

function detectExtension(fileNameOrUrl: string): SupportedModelExt {
  const clean = fileNameOrUrl.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.vrm')) return 'vrm';
  if (clean.endsWith('.fbx')) return 'fbx';
  if (clean.endsWith('.gltf')) return 'gltf';
  return 'glb';
}

export async function loadUniversalAnimeAvatar(opts: {
  source: File | ArrayBuffer | string;
  fileName?: string;
  formKey: string;
  sourceKey?: string;
  targetHeight?: number;
  rimHex?: string;
}): Promise<LoadedUniversalAvatar> {
  const resolvedName =
    opts.fileName ??
    (typeof opts.source === 'string'
      ? opts.source.split('/').pop() ?? 'character.glb'
      : opts.source instanceof File
        ? opts.source.name
        : 'custom_model.glb');

  const ext = detectExtension(resolvedName);
  const desiredHeight = opts.targetHeight ?? 2.45;
  const rimHex = opts.rimHex ?? '#ef4444';
  const faceIndent = createFaceIndentUniforms();

  let objectUrl: string;
  let shouldRevoke = false;
  if (typeof opts.source === 'string') {
    objectUrl = opts.source;
  } else if (opts.source instanceof File) {
    objectUrl = URL.createObjectURL(opts.source);
    shouldRevoke = true;
  } else {
    const blob = new Blob([opts.source], { type: 'application/octet-stream' });
    objectUrl = URL.createObjectURL(blob);
    shouldRevoke = true;
  }

  try {
    let modelRoot: THREE.Object3D;
    let vrmInstance: VRM | undefined;
    let rawClips: THREE.AnimationClip[] = [];
    let disposableMaterials: THREE.Material[] = [];

    if (ext === 'fbx') {
      const fbxLoader = new FBXLoader();
      const fbxGroup = await fbxLoader.loadAsync(objectUrl);
      modelRoot = fbxGroup;
      rawClips = fbxGroup.animations ?? [];
      disposableMaterials = upgradeModelMaterialsToAnimeToon(
        modelRoot,
        rimHex,
        faceIndent
      );
    } else {
      const gltfLoader = new GLTFLoader();
      gltfLoader.setDRACOLoader(getDracoLoader());
      gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
      const gltf = await gltfLoader.loadAsync(objectUrl);
      const maybeVrm = gltf.userData.vrm as VRM | undefined;

      if (maybeVrm) {
        vrmInstance = maybeVrm;
        try {
          VRMUtils.removeUnnecessaryVertices(gltf.scene);
          VRMUtils.removeUnnecessaryJoints(gltf.scene);
        } catch {
          // Safe across VRM 0.0 and VRM 1.0
        }
        VRMUtils.rotateVRM0(maybeVrm);
        modelRoot = maybeVrm.scene;
        rawClips = gltf.animations ?? [];
        modelRoot.traverse((obj) => {
          obj.frustumCulled = false;
          const m = obj as THREE.Mesh;
          if (m.isMesh && m.material) {
            m.castShadow = true;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat, idx) =>
              injectFaceIndentShader(mat, faceIndent, `vrm_fi_${idx}`)
            );
          }
        });
      } else {
        modelRoot = gltf.scene;
        rawClips = gltf.animations ?? [];
        disposableMaterials = upgradeModelMaterialsToAnimeToon(
          modelRoot,
          rimHex,
          faceIndent
        );
      }
    }

    // Normalize standing height and center X/Z + ground feet flush at y = 0
    modelRoot.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(modelRoot);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const rawHeight = Math.max(0.25, rawSize.y);
    const scaleFactor = desiredHeight / rawHeight;
    modelRoot.scale.multiplyScalar(scaleFactor);
    modelRoot.updateMatrixWorld(true);

    const normBox = new THREE.Box3().setFromObject(modelRoot);
    const normCenter = normBox.getCenter(new THREE.Vector3());
    modelRoot.position.x -= normCenter.x;
    modelRoot.position.z -= normCenter.z;
    modelRoot.position.y -= normBox.min.y;

    const container = new THREE.Group();
    container.add(modelRoot);

    const humanoidNodes: HumanoidRigNodes = vrmInstance
      ? {
          hips: vrmInstance.humanoid?.getNormalizedBoneNode('hips') ?? null,
          spine: vrmInstance.humanoid?.getNormalizedBoneNode('spine') ?? null,
          chest: vrmInstance.humanoid?.getNormalizedBoneNode('chest') ?? null,
          head: vrmInstance.humanoid?.getNormalizedBoneNode('head') ?? null,
          lUpperArm:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftUpperArm') ?? null,
          rUpperArm:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightUpperArm') ?? null,
          lLowerArm:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftLowerArm') ?? null,
          rLowerArm:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightLowerArm') ?? null,
          lUpperLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftUpperLeg') ?? null,
          rUpperLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightUpperLeg') ?? null,
          lLowerLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftLowerLeg') ?? null,
          rLowerLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightLowerLeg') ?? null,
        }
      : findHumanoidNodesFromScene(modelRoot);

    // Optional AnimationMixer for embedded `.glb`/`.fbx` clips (0.1s smooth crossfade)
    let mixer: THREE.AnimationMixer | undefined;
    const actionsByTag = new Map<string, THREE.AnimationAction>();
    let activeAction: THREE.AnimationAction | null = null;

    if (rawClips.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      rawClips.forEach((clip, idx) => {
        const finalClip = vrmInstance ? retargetMixamoClipToVrm(clip, vrmInstance) : clip;
        const action = mixer!.clipAction(finalClip);
        const low = clip.name.toLowerCase();
        if (idx === 0 || low.includes('idle') || low.includes('stand')) {
          actionsByTag.set('idle', action);
        }
        if (low.includes('run') || low.includes('walk')) {
          actionsByTag.set('run', action);
        }
        if (low.includes('punch') || low.includes('attack') || low.includes('kick')) {
          actionsByTag.set('attack', action);
        }
        if (low.includes('skill') || low.includes('special')) {
          actionsByTag.set('skill', action);
        }
        if (low.includes('ult')) {
          actionsByTag.set('ultimate', action);
        }
        if (low.includes('hit') || low.includes('damage')) {
          actionsByTag.set('hit', action);
        }
      });

      const defaultIdle = actionsByTag.get('idle') ?? mixer.clipAction(rawClips[0]);
      if (defaultIdle) {
        defaultIdle.play();
        activeAction = defaultIdle;
      }
    }

    const playClip = (
      clipKey: 'idle' | 'run' | 'attack' | 'skill' | 'ultimate' | 'hit'
    ) => {
      if (!mixer) return;
      const next = actionsByTag.get(clipKey) ?? actionsByTag.get('idle');
      if (!next || next === activeAction) return;
      next.reset().play();
      if (activeAction) {
        activeAction.crossFadeTo(next, 0.1, false);
      }
      activeAction = next;
    };

    const setLimbStretch = (
      limb: 'rightArm' | 'leftArm' | 'rightLeg' | 'none',
      stretch: number
    ) => {
      if (humanoidNodes.rLowerArm) {
        humanoidNodes.rLowerArm.scale.setScalar(1);
        if (limb === 'rightArm') humanoidNodes.rLowerArm.scale.y = stretch;
      }
      if (humanoidNodes.lLowerArm) {
        humanoidNodes.lLowerArm.scale.setScalar(1);
        if (limb === 'leftArm') humanoidNodes.lLowerArm.scale.y = stretch;
      }
      if (humanoidNodes.rLowerLeg) {
        humanoidNodes.rLowerLeg.scale.setScalar(1);
        if (limb === 'rightLeg') humanoidNodes.rLowerLeg.scale.y = stretch;
      }
    };

    return {
      format: ext,
      container,
      name: resolvedName,
      formKey: opts.formKey,
      sourceKey: opts.sourceKey,
      vrm: vrmInstance,
      mixer,
      faceIndent,
      playClip,
      setLimbStretch,
      update: (dt, elapsed, state, walkCycle, attackProgress, isGear5, strikeSide = 1) => {
        if (mixer) {
          if (state === 'move') playClip('run');
          else if (state === 'attack') playClip('attack');
          else if (state === 'skill') playClip('skill');
          else if (state === 'ultimate') playClip('ultimate');
          else if (state === 'hitstun' || state === 'launched') playClip('hit');
          else playClip('idle');
          mixer.update(dt);
        }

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

        // Drive humanoid bones procedurally whenever no dedicated clip overrides that state
        const hasDedicatedStateClip =
          (state === 'move' && actionsByTag.has('run')) ||
          (state === 'attack' && actionsByTag.has('attack')) ||
          (state === 'skill' && actionsByTag.has('skill'));

        if (!hasDedicatedStateClip) {
          if (state === 'move') {
            const s = Math.sin(walkCycle);
            dampBoneRot(humanoidNodes.spine, 0.22, s * 0.16, 0, k);
            dampBoneRot(humanoidNodes.chest, 0.1, s * 0.12, 0, k);
            dampBoneRot(humanoidNodes.head, -0.18, 0, 0, k);
            dampBoneRot(humanoidNodes.lUpperArm, -s * 0.65, 0, -0.45, k);
            dampBoneRot(humanoidNodes.rUpperArm, s * 0.65, 0, 0.45, k);
            dampBoneRot(humanoidNodes.lLowerArm, 0, 0.65, 0, k);
            dampBoneRot(humanoidNodes.rLowerArm, 0, -0.65, 0, k);
            dampBoneRot(humanoidNodes.lUpperLeg, s * 0.78, 0, 0, k);
            dampBoneRot(humanoidNodes.rUpperLeg, -s * 0.78, 0, 0, k);
            dampBoneRot(humanoidNodes.lLowerLeg, Math.max(0, -s * 0.72), 0, 0, k);
            dampBoneRot(humanoidNodes.rLowerLeg, Math.max(0, s * 0.72), 0, 0, k);
          } else if (state === 'attack' || state === 'skill' || state === 'ultimate') {
            const swing = Math.sin(attackProgress * Math.PI);
            if (strikeSide === 0) {
              dampBoneRot(humanoidNodes.spine, 0.28 * swing, 0, 0, k);
              dampBoneRot(humanoidNodes.chest, 0.18 * swing, 0, 0, k);
              dampBoneRot(humanoidNodes.lUpperArm, -1.52 * swing, 0, -0.25, k);
              dampBoneRot(humanoidNodes.rUpperArm, -1.52 * swing, 0, 0.25, k);
              dampBoneRot(humanoidNodes.lLowerArm, 0, 0.15 * (1 - swing), 0, k);
              dampBoneRot(humanoidNodes.rLowerArm, 0, -0.15 * (1 - swing), 0, k);
            } else if (strikeSide < 0) {
              dampBoneRot(humanoidNodes.spine, 0.18 * swing, 0.4 - swing * 1.15, 0, k);
              dampBoneRot(humanoidNodes.chest, 0.12 * swing, -swing * 0.45, 0, k);
              dampBoneRot(humanoidNodes.lUpperArm, -1.48 * swing, 0, -0.35, k);
              dampBoneRot(humanoidNodes.lLowerArm, 0, 0.25 * (1 - swing), 0, k);
              dampBoneRot(humanoidNodes.rUpperArm, 0.42 * swing, 0, 0.55, k);
              dampBoneRot(humanoidNodes.rLowerArm, 0, -0.85, 0, k);
            } else {
              dampBoneRot(humanoidNodes.spine, 0.18 * swing, -0.4 + swing * 1.15, 0, k);
              dampBoneRot(humanoidNodes.chest, 0.12 * swing, swing * 0.45, 0, k);
              dampBoneRot(humanoidNodes.rUpperArm, -1.48 * swing, 0, 0.35, k);
              dampBoneRot(humanoidNodes.rLowerArm, 0, -0.25 * (1 - swing), 0, k);
              dampBoneRot(humanoidNodes.lUpperArm, 0.42 * swing, 0, -0.55, k);
              dampBoneRot(humanoidNodes.lLowerArm, 0, 0.85, 0, k);
            }
            dampBoneRot(humanoidNodes.lUpperLeg, -0.25, 0, -0.1, k);
            dampBoneRot(humanoidNodes.rUpperLeg, 0.32, 0, 0.1, k);
          } else if (state === 'guard' || state === 'perfect_guard') {
            dampBoneRot(humanoidNodes.spine, 0.18, 0, 0, k);
            dampBoneRot(humanoidNodes.lUpperArm, -1.05, 0.4, -0.3, k);
            dampBoneRot(humanoidNodes.rUpperArm, -1.05, -0.4, 0.3, k);
            dampBoneRot(humanoidNodes.lLowerArm, 0, 1.15, 0, k);
            dampBoneRot(humanoidNodes.rLowerArm, 0, -1.15, 0, k);
          } else if (state === 'jump') {
            dampBoneRot(humanoidNodes.spine, 0.15, 0, 0, k);
            dampBoneRot(humanoidNodes.lUpperArm, -0.3, 0, -0.75, k);
            dampBoneRot(humanoidNodes.rUpperArm, -0.3, 0, 0.75, k);
            dampBoneRot(humanoidNodes.lUpperLeg, -0.55, 0, 0, k);
            dampBoneRot(humanoidNodes.rUpperLeg, -0.25, 0, 0, k);
          } else if (state === 'hitstun' || state === 'launched') {
            dampBoneRot(humanoidNodes.spine, -0.38, 0, 0, k);
            dampBoneRot(humanoidNodes.head, -0.25, 0, 0, k);
          } else if (!mixer) {
            dampBoneRot(humanoidNodes.hips, 0, -0.18, 0, k);
            dampBoneRot(humanoidNodes.spine, 0.05 + breath * 0.025, -0.14, 0, k);
            dampBoneRot(humanoidNodes.head, -0.03 + breath * 0.02, 0.22, 0, k);
            dampBoneRot(humanoidNodes.lUpperArm, -0.25, 0.2, -0.95, k);
            dampBoneRot(humanoidNodes.rUpperArm, -0.45, -0.2, 0.95, k);
            dampBoneRot(humanoidNodes.lLowerArm, 0, 0.95, 0, k);
            dampBoneRot(humanoidNodes.rLowerArm, 0, -1.05, 0, k);
          }
        }

        // VRM BlendShape expressions + SpringBone physics
        if (vrmInstance) {
          if (vrmInstance.expressionManager) {
            const isFierce =
              state === 'ultimate' || state === 'skill' || state === 'attack';
            vrmInstance.expressionManager.setValue(
              'happy',
              isGear5 ? 0.95 : 0
            );
            vrmInstance.expressionManager.setValue(
              'angry',
              !isGear5 && isFierce ? 0.85 : 0
            );
          }
          vrmInstance.update(dt);
        }
      },
      dispose: () => {
        if (mixer) mixer.stopAllAction();
        disposableMaterials.forEach((m) => m.dispose());
        if (vrmInstance) {
          VRMUtils.deepDispose(vrmInstance.scene);
        } else {
          modelRoot.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.isMesh && m.geometry) {
              m.geometry.dispose();
            }
          });
        }
      },
    };
  } finally {
    if (shouldRevoke) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Checks IndexedDB (`model:<formKey>` -> `model:char:<characterId>`) and `model_manifest.json`
 * for a custom `.vrm` / `.glb` / `.gltf` / `.fbx` override for the given character & form.
 * Returns `null` cleanly if none is configured (falling back to the High-Detail Procedural Rig).
 */
export async function tryLoadFormModelOverride(
  characterId: CharacterId,
  formId: string,
  subMode: Gear4SubMode,
  skinId = 'skin_default'
): Promise<LoadedUniversalAvatar | null> {
  const formKey = resolveCanonicalFormKey(formId, subMode);
  const manifest = await loadModelManifest();
  const entry = manifest.forms[formKey];
  const targetHeight = entry?.targetHeight ?? (characterId === 'kaido' ? 3.45 : 2.45);
  const rimHex = entry?.rimHex ?? '#ef4444';

  const storedForm = await getStudioAsset(`model:${formKey}`);
  if (storedForm) {
    try {
      return await loadUniversalAnimeAvatar({
        source: storedForm.buffer,
        fileName: storedForm.fileName,
        formKey,
        targetHeight,
        rimHex,
      });
    } catch {
      // Fall through cleanly on corrupt user file
    }
  }

  const storedChar = await getStudioAsset(`model:char:${characterId}`);
  if (storedChar) {
    try {
      return await loadUniversalAnimeAvatar({
        source: storedChar.buffer,
        fileName: storedChar.fileName,
        formKey,
        targetHeight,
        rimHex,
      });
    } catch {
      // Fall through cleanly
    }
  }

  if (entry?.modelPath) {
    if (entry.modelPath === LUFFY_BASE_FBX_MODEL_PATH) {
      if (skinId !== 'skin_default') {
        return null;
      }
      try {
        return await loadLuffyBaseFbxAvatar({ targetHeight, rimHex });
      } catch (err) {
        console.warn('[LuffyBaseFBX] Falling back to procedural rig:', err);
        return null;
      }
    }
    try {
      let cachedBuf = remoteModelBufferCache.get(entry.modelPath);
      if (!cachedBuf) {
        const res = await fetch(entry.modelPath);
        if (!res.ok) return null;
        cachedBuf = await res.arrayBuffer();
        remoteModelBufferCache.set(entry.modelPath, cachedBuf);
      }
      return await loadUniversalAnimeAvatar({
        source: cachedBuf.slice(0),
        fileName: entry.modelPath.split('/').pop() ?? `${formKey}.vrm`,
        formKey,
        sourceKey: entry.modelPath,
        targetHeight,
        rimHex,
      });
    } catch {
      return null;
    }
  }

  return null;
}
