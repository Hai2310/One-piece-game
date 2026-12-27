import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { clone as cloneSkinnedScene } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { VRM, VRMHumanBoneName } from '@pixiv/three-vrm';
import {
  SKIN_CATALOG,
  isSkinCompatibleWithFighter,
  type SkinCatalogEntry,
} from '../../shared/economyCatalog';
import { CANON_EXTRA_SKINS } from '../../shared/canonExtraSkins';
import {
  fromOriginalOutfitGlbPath,
  isOriginalHeroEdition,
  toOriginalHeroGlbPath,
  toOriginalOutfitGlbPath,
} from '../../shared/originalHeroEdition';
import { ORIG_MANIFEST_FORM_KEY_TO_LEGACY } from '../../shared/originalCharacterProfiles';
import type { CharacterId, FighterState, Gear4SubMode } from './types';
import { resolveCdnAssetUrl } from '../utils/assetCdn';
import {
  createFaceIndentUniforms,
  injectFaceIndentShader,
  type FaceIndentUniforms,
} from './shaders/RubberWorldShader';
import {
  computeSkinnedWorldBox,
  loadLuffyBaseFbxAvatar,
  LUFFY_BASE_FBX_MODEL_PATH,
} from './LuffyFbxBaseLoader';

export type SupportedModelExt = 'vrm' | 'glb' | 'gltf' | 'fbx';

export type StretchableLimb =
  | 'rightArm'
  | 'leftArm'
  | 'bothArms'
  | 'rightLeg'
  | 'leftLeg'
  | 'none';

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

export interface PlayClipOptions {
  durationSec?: number;
  comboStep?: number;
  retrigger?: boolean;
  timeScale?: number;
  motionStyle?: string;
  strikeSide?: 1 | -1 | 0;
}

export interface SkinVisualOverride {
  outfitPrimaryHex?: number;
  outfitSecondaryHex?: number;
  accentHex?: number;
  auraOuterHex?: number;
  auraCoreHex?: number;
}

export type Gear5ShowcaseEmote =
  | 'auto'
  | 'belly_laugh'
  | 'nika_float'
  | 'wheel_run'
  | 'giggle_slap'
  | 'nika_flex';

export interface UniversalModelMotionOptions {
  chainVariant?:number;
  chainFinish?:boolean;
  motionStyle?: string;
  inStartup?: boolean;
  isGear2?: boolean;
  isSword?: boolean;
  isKicker?: boolean;
  sanjiFlameTier?: number;
  moveSpeedRatio?: number;
  gear5Emote?: Gear5ShowcaseEmote | null;
  inShowcase?: boolean;
}

export interface LoadedUniversalAvatar {
  readonly strikeNodes?: Pick<HumanoidRigNodes, 'lHand' | 'rHand' | 'lFoot' | 'rFoot' | 'head'>;
  readonly format: SupportedModelExt;
  readonly container: THREE.Group;
  readonly name: string;
  readonly formKey: string;
  readonly sourceKey?: string;
  readonly renderedHeight?: number;
  readonly vrm?: VRM;
  readonly mixer?: THREE.AnimationMixer;
  readonly faceIndent: FaceIndentUniforms;
  playClip: (
    clipKey: 'idle' | 'run' | 'attack' | 'skill' | 'ultimate' | 'hit',
    options?: PlayClipOptions
  ) => void;
  setLimbStretch: (limb: StretchableLimb, stretch: number) => void;
  applySkinVisualOverride?: (override: SkinVisualOverride | null) => void;
  rebindRestRig?: () => void;
  update: (
    dt: number,
    elapsed: number,
    state: FighterState,
    walkCycle: number,
    attackProgress: number,
    isGear5: boolean,
    strikeSide?: 1 | -1 | 0,
    motionOpts?: UniversalModelMotionOptions
  ) => void;
  dispose: () => void;
}

export interface LoadedPetCompanion3D {
  readonly petId: string;
  readonly container: THREE.Group;
  setLevel?: (level: number) => void;
  update: (dt: number, elapsed: number, isMoving: boolean) => void;
  dispose: () => void;
}

export interface LoadedNavalFlagship3D {
  readonly shipId: string;
  readonly container: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  triggerBroadsideFlash: () => void;
  dispose: () => void;
}

const DB_NAME = 'grandline_model_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'assets';

const PARSED_GLTF_TEMPLATE_CACHE_LIMIT = 48;
const REMOTE_BUFFER_CACHE_LIMIT = 64;
const GLB_CACHE_STORAGE_NAME = isOriginalHeroEdition()
  ? 'gbg-glb-cache-orig-v13'
  : 'gbg-glb-cache-v1';
const MAX_CONCURRENT_PREFETCHES = 4;

let sharedDracoLoader: DRACOLoader | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let meshoptReadyPromise: Promise<void> | null = null;
let cachedManifest: ModelManifestFile | null = null;
let inflightManifestPromise: Promise<ModelManifestFile> | null = null;
let glbCacheStoragePromise: Promise<Cache | null> | null = null;
let knownStudioAssetKeys: Set<string> | null = null;
let inflightStudioKeyLoad: Promise<Set<string>> | null = null;
const remoteModelBufferCache = new Map<string, ArrayBuffer>();
const inflightModelFetches = new Map<string, Promise<ArrayBuffer>>();
const prefetchedGlbUrls = new Set<string>();
const queuedPrefetchUrls = new Set<string>();
const prefetchQueue: string[] = [];
let activePrefetchCount = 0;
let prefetchPumpScheduled = false;
const parsedGltfTemplateCache = new Map<
  string,
  { scene: THREE.Group; animations: THREE.AnimationClip[] }
>();
const inflightGltfTemplateParses = new Map<
  string,
  Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null>
>();
const MODEL_404_TTL_MS = 15_000;
const recent404ModelUrls = new Map<string, number>();

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof Error || (typeof err === 'object' && err !== null)) &&
    (err as { name?: string }).name === 'AbortError'
  );
}

function racePromiseWithSignal<T>(
  promise: Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function cacheRemoteBuffer(url: string, buf: ArrayBuffer): void {
  if (remoteModelBufferCache.has(url)) {
    remoteModelBufferCache.delete(url);
  } else if (remoteModelBufferCache.size >= REMOTE_BUFFER_CACHE_LIMIT) {
    const oldestKey = remoteModelBufferCache.keys().next().value;
    if (oldestKey !== undefined) {
      remoteModelBufferCache.delete(oldestKey);
    }
  }
  remoteModelBufferCache.set(url, buf);
}

function getGlbCacheStorage(): Promise<Cache | null> {
  if (typeof caches === 'undefined') {
    return Promise.resolve(null);
  }
  if (!glbCacheStoragePromise) {
    glbCacheStoragePromise = caches
      .open(GLB_CACHE_STORAGE_NAME)
      .catch(() => null);
  }
  return glbCacheStoragePromise;
}

async function matchCachedGlbBuffer(fetchUrl: string): Promise<ArrayBuffer | null> {
  if (!fetchUrl || fetchUrl.startsWith('blob:') || fetchUrl.startsWith('data:')) {
    return null;
  }
  try {
    const cache = await getGlbCacheStorage();
    if (!cache) return null;
    const cachedRes = await cache.match(fetchUrl);
    if (!cachedRes || !cachedRes.ok) return null;
    const contentType = (cachedRes.headers.get('content-type') ?? '').toLowerCase();
    if (contentType.includes('text/html')) {
      void cache.delete(fetchUrl).catch(() => {});
      return null;
    }
    const buf = await cachedRes.arrayBuffer();
    if (
      fetchUrl.toLowerCase().split('?')[0].endsWith('.glb') &&
      (buf.byteLength < 12 || new Uint8Array(buf, 0, 4)[0] === 0x3c)
    ) {
      void cache.delete(fetchUrl).catch(() => {});
      return null;
    }
    return buf;
  } catch {
    return null;
  }
}

async function storeCachedGlbBuffer(fetchUrl: string, res: Response): Promise<void> {
  if (!fetchUrl || fetchUrl.startsWith('blob:') || fetchUrl.startsWith('data:')) {
    return;
  }
  try {
    const cache = await getGlbCacheStorage();
    if (!cache) return;
    await cache.put(fetchUrl, res);
  } catch {
    // Ignore CacheStorage quota or security errors
  }
}

function isModelTemporarily404(url: string): boolean {
  const exp = recent404ModelUrls.get(url);
  if (exp === undefined) return false;
  if (Date.now() >= exp) {
    recent404ModelUrls.delete(url);
    return false;
  }
  return true;
}

function markModelTemporarily404(url: string): void {
  recent404ModelUrls.set(url, Date.now() + MODEL_404_TTL_MS);
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const MODEL_ASSET_REV = 'v30_bandai_anime_15_outfits';

/** Per-file revision for models rebuilt after MODEL_ASSET_REV, so only they re-download. */
const MODEL_FILE_REV: Record<string, string> = {
  '/models/heroes/lucci_base.glb': 'lucci_cp0_v3_epaulettes_longhair',
  '/models/heroes/lucci_hybrid.glb': 'lucci_hybrid_v3_ring_rosettes',
  '/models/heroes/lucci_awakened.glb': 'lucci_awak_v3_cloud_collar',
  '/models/heroes/boa_empress.glb': 'boa_anime_cape_1',
};

export function stripModelAssetQuery(url: string): string {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  return url.split('?')[0].split('#')[0];
}

export function resolveManifestModelUrl(url: string): string {
  if (!url || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  let clean = stripModelAssetQuery(url);
  if (isOriginalHeroEdition()) {
    if (clean.startsWith('/models/heroes/') || clean.startsWith('/models/luffy-gear5/')) {
      clean = toOriginalHeroGlbPath(clean) ?? clean;
    } else if (clean.startsWith('/models/outfits/')) {
      clean = toOriginalOutfitGlbPath(clean) ?? clean;
    }
  }
  if (
    clean.includes('/models/heroes_orig/') ||
    clean.includes('/models/outfits_orig/')
  ) {
    return resolveCdnAssetUrl(`${clean}?v=orig_anime_v13`);
  }
  if (
    clean.includes('/models/heroes/') ||
    clean.includes('/models/outfits/') ||
    clean.includes('/models/ships/') ||
    clean.includes('/models/pets/') ||
    clean.startsWith('/models/')
  ) {
    return resolveCdnAssetUrl(`${clean}?v=${MODEL_FILE_REV[clean] ?? MODEL_ASSET_REV}`);
  }
  return resolveCdnAssetUrl(url);
}

/**
 * Exact set of verified 3D outfit `.glb` assets shipped in `public/models/outfits/`.
 * Any skin whose `modelPath` is absent or not in this set immediately uses real-time
 * GPU anime garment recoloring (`applySkinVisualOverride`) on the base hero `.glb`
 * with zero 404 network latency!
 */
export const VERIFIED_OUTFIT_GLB_PATHS = new Set<string>([
  '/models/outfits/ace_alabasta_cloak.glb',
  '/models/outfits/ace_wano_ronin.glb',
  '/models/outfits/blackbeard_hachinosu_king.glb',
  '/models/outfits/blackbeard_marineford_coat.glb',
  '/models/outfits/blackbeard_pre_ts.glb',
  '/models/outfits/boa_amazon_purple.glb',
  '/models/outfits/boa_stampede_gown.glb',
  '/models/outfits/boa_summer_empress.glb',
  '/models/outfits/chopper_egghead_astro.glb',
  '/models/outfits/chopper_samurai_armor.glb',
  '/models/outfits/chopper_wano_monster.glb',
  '/models/outfits/enel_moon_emperor.glb',
  '/models/outfits/enel_skypiea_gold.glb',
  '/models/outfits/fujitora_dressrosa_yukata.glb',
  '/models/outfits/fujitora_nebula_admiral.glb',
  '/models/outfits/katakuri_crimson_biker.glb',
  '/models/outfits/katakuri_tea_party.glb',
  '/models/outfits/law_onigashima_cloak.glb',
  '/models/outfits/law_punk_hazard_coat.glb',
  '/models/outfits/loki_elbaf_prince.glb',
  '/models/outfits/loki_golden_jotun.glb',
  '/models/outfits/luffy_egghead_astro.glb',
  '/models/outfits/luffy_elbaf_viking.glb',
  '/models/outfits/luffy_lucy_gladiator.glb',
  '/models/outfits/luffy_onigashima_cape.glb',
  '/models/outfits/luffy_punk_hazard_coat.glb',
  '/models/outfits/luffy_sabaody_return.glb',
  '/models/outfits/luffy_strong_world_suit.glb',
  '/models/outfits/luffy_wano_yukata.glb',
  '/models/outfits/luffy_whole_cake_mafia.glb',
  '/models/outfits/magellan_crimson_warden.glb',
  '/models/outfits/magellan_iron_warden.glb',
  '/models/outfits/nami_bikini_summer.glb',
  '/models/outfits/nami_elbaf_valkyrie.glb',
  '/models/outfits/nami_onigashima_kunoichi.glb',
  '/models/outfits/nami_whole_cake_pink.glb',
  '/models/outfits/robin_demonio_armor.glb',
  '/models/outfits/robin_elbaf_scholar.glb',
  '/models/outfits/robin_holiday_violet.glb',
  '/models/outfits/robin_summer_resort.glb',
  '/models/outfits/robin_wano_geisha.glb',
  '/models/outfits/sanji_elbaf_viking.glb',
  '/models/outfits/sanji_mr_prince.glb',
  '/models/outfits/sanji_onigashima_suit.glb',
  '/models/outfits/sanji_stealth_black.glb',
  '/models/outfits/sanji_wano_sangoro.glb',
  '/models/outfits/sanji_whole_cake_suit.glb',
  '/models/outfits/sengoku_golden_nirvana.glb',
  '/models/outfits/sengoku_prime_admiral.glb',
  '/models/outfits/shanks_elbaf_cape.glb',
  '/models/outfits/usopp_egghead_ssg.glb',
  '/models/outfits/zoro_egghead_ssg.glb',
  '/models/outfits/zoro_elbaf_viking.glb',
  '/models/outfits/zoro_onigashima_coat.glb',
  '/models/outfits/zoro_skypiea_goggles.glb',
  '/models/outfits/luffy_egghead_astro_v2.glb',
  '/models/outfits/luffy_egghead_astro_v3.glb',
  '/models/outfits/luffy_egghead_astro_v4.glb',
  '/models/outfits/luffy_elbaf_viking_v4.glb',
  '/models/outfits/luffy_lucy_dressrosa_v2.glb',
  '/models/outfits/luffy_lucy_dressrosa_v3.glb',
  '/models/outfits/luffy_onigashima_cape_v2.glb',
  '/models/outfits/luffy_punk_hazard_v2.glb',
  '/models/outfits/luffy_punk_hazard_v3.glb',
  '/models/outfits/luffy_sabaody_return_v2.glb',
  '/models/outfits/luffy_strong_world_suit_v2.glb',
  '/models/outfits/luffy_strong_world_suit_v3.glb',
  '/models/outfits/luffy_wano_yukata_v2.glb',
  '/models/outfits/luffy_wano_yukata_v3.glb',
  '/models/outfits/luffy_white_fur_jacket_v2.glb',
  '/models/outfits/luffy_white_fur_jacket_v3.glb',
  '/models/outfits/luffy_white_fur_jacket_v4.glb',
  '/models/outfits/luffy_whole_cake_suit_v2.glb',
  '/models/outfits/luffy_whole_cake_suit_v3.glb',
]);

export const BUILTIN_SKIN_MODEL_PATHS: Record<string, string> = {
  skin_nami_bikini_summer: `/models/outfits/nami_bikini_summer.glb?v=${MODEL_ASSET_REV}`,
  skin_nami_wano_kunoichi: `/models/outfits/nami_onigashima_kunoichi.glb?v=${MODEL_ASSET_REV}`,
  skin_nami_kunoichi_wano: `/models/outfits/nami_onigashima_kunoichi.glb?v=${MODEL_ASSET_REV}`,
  skin_nami_elbaf_valkyrie: `/models/outfits/nami_elbaf_valkyrie.glb?v=${MODEL_ASSET_REV}`,
  skin_nami_whole_cake_pink: `/models/outfits/nami_whole_cake_pink.glb?v=${MODEL_ASSET_REV}`,
  skin_robin_summer_resort: `/models/outfits/robin_summer_resort.glb?v=${MODEL_ASSET_REV}`,
  skin_robin_wano_geisha: `/models/outfits/robin_wano_geisha.glb?v=${MODEL_ASSET_REV}`,
  skin_robin_elbaf_scholar: `/models/outfits/robin_elbaf_scholar.glb?v=${MODEL_ASSET_REV}`,
  skin_robin_holiday_violet: `/models/outfits/robin_holiday_violet.glb?v=${MODEL_ASSET_REV}`,
  skin_robin_demonio_armor: `/models/outfits/robin_demonio_armor.glb?v=${MODEL_ASSET_REV}`,
  skin_boa_summer_empress: `/models/outfits/boa_summer_empress.glb?v=${MODEL_ASSET_REV}`,
  skin_boa_amazon_purple: `/models/outfits/boa_amazon_purple.glb?v=${MODEL_ASSET_REV}`,
  skin_boa_stampede_gown: `/models/outfits/boa_stampede_gown.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_sabaody_return: `/models/outfits/luffy_sabaody_return_v2.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_punk_hazard: `/models/outfits/luffy_punk_hazard_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_whole_cake_suit: `/models/outfits/luffy_whole_cake_suit_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_luffytaro_yukata: `/models/outfits/luffy_wano_yukata_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_onigashima_cape: `/models/outfits/luffy_onigashima_cape.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_onigashima_coat: `/models/outfits/luffy_onigashima_cape.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_egghead_astro: `/models/outfits/luffy_egghead_astro_v4.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_lucy_gladiator: `/models/outfits/luffy_lucy_dressrosa_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_lucy_dressrosa: `/models/outfits/luffy_lucy_dressrosa_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_dressrosa_lucy: `/models/outfits/luffy_lucy_dressrosa_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_elbaf_viking: `/models/outfits/luffy_elbaf_viking_v4.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_white_fur_jacket: `/models/outfits/luffy_white_fur_jacket_v4.glb?v=${MODEL_ASSET_REV}`,
  skin_luffy_enies_captain: `/models/outfits/luffy_strong_world_suit_v3.glb?v=${MODEL_ASSET_REV}`,
  skin_zoro_onigashima_coat: `/models/outfits/zoro_onigashima_coat.glb?v=${MODEL_ASSET_REV}`,
  skin_zoro_egghead_ssg: `/models/outfits/zoro_egghead_ssg.glb?v=${MODEL_ASSET_REV}`,
  skin_zoro_elbaf_viking: `/models/outfits/zoro_elbaf_viking.glb?v=${MODEL_ASSET_REV}`,
  skin_zoro_pre_ts_skypiea: `/models/outfits/zoro_skypiea_goggles.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_stealth_black: `/models/outfits/sanji_stealth_black.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_onigashima_suit: `/models/outfits/sanji_onigashima_suit.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_whole_cake_suit: `/models/outfits/sanji_whole_cake_suit.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_elbaf_viking: `/models/outfits/sanji_elbaf_viking.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_wano_sangoro: `/models/outfits/sanji_wano_sangoro.glb?v=${MODEL_ASSET_REV}`,
  skin_sanji_pre_ts_mr_prince: `/models/outfits/sanji_mr_prince.glb?v=${MODEL_ASSET_REV}`,
  skin_law_onigashima_cloak: `/models/outfits/law_onigashima_cloak.glb?v=${MODEL_ASSET_REV}`,
  skin_law_punk_hazard_coat: `/models/outfits/law_punk_hazard_coat.glb?v=${MODEL_ASSET_REV}`,
  skin_enel_moon_emperor: `/models/outfits/enel_moon_emperor.glb?v=${MODEL_ASSET_REV}`,
  skin_enel_skypiea_gold: `/models/outfits/enel_skypiea_gold.glb?v=${MODEL_ASSET_REV}`,
  skin_katakuri_crimson_biker: `/models/outfits/katakuri_crimson_biker.glb?v=${MODEL_ASSET_REV}`,
  skin_katakuri_tea_party: `/models/outfits/katakuri_tea_party.glb?v=${MODEL_ASSET_REV}`,
  skin_chopper_samurai_armor: `/models/outfits/chopper_samurai_armor.glb?v=${MODEL_ASSET_REV}`,
  skin_chopper_egghead_astro: `/models/outfits/chopper_egghead_astro.glb?v=${MODEL_ASSET_REV}`,
  skin_chopper_wano_monster: `/models/outfits/chopper_wano_monster.glb?v=${MODEL_ASSET_REV}`,
  skin_fujitora_nebula_admiral: `/models/outfits/fujitora_nebula_admiral.glb?v=${MODEL_ASSET_REV}`,
  skin_fujitora_dressrosa_yukata: `/models/outfits/fujitora_dressrosa_yukata.glb?v=${MODEL_ASSET_REV}`,
  skin_magellan_crimson_warden: `/models/outfits/magellan_crimson_warden.glb?v=${MODEL_ASSET_REV}`,
  skin_magellan_iron_warden: `/models/outfits/magellan_iron_warden.glb?v=${MODEL_ASSET_REV}`,
  skin_sengoku_golden_nirvana: `/models/outfits/sengoku_golden_nirvana.glb?v=${MODEL_ASSET_REV}`,
  skin_sengoku_prime_admiral: `/models/outfits/sengoku_prime_admiral.glb?v=${MODEL_ASSET_REV}`,
  skin_ace_wano_ronin: `/models/outfits/ace_wano_ronin.glb?v=${MODEL_ASSET_REV}`,
  skin_ace_alabasta_cloak: `/models/outfits/ace_alabasta_cloak.glb?v=${MODEL_ASSET_REV}`,
  skin_blackbeard_hachinosu_king: `/models/outfits/blackbeard_hachinosu_king.glb?v=${MODEL_ASSET_REV}`,
  skin_blackbeard_marineford_coat: `/models/outfits/blackbeard_marineford_coat.glb?v=${MODEL_ASSET_REV}`,
  skin_loki_elbaf_prince: `/models/outfits/loki_elbaf_prince.glb?v=${MODEL_ASSET_REV}`,
  skin_shanks_elbaf_cape: `/models/outfits/shanks_elbaf_cape.glb?v=${MODEL_ASSET_REV}`,
  skin_loki_golden_jotun: `/models/outfits/loki_golden_jotun.glb?v=${MODEL_ASSET_REV}`,
  skin_usopp_egghead_ssg: `/models/outfits/usopp_egghead_ssg.glb?v=${MODEL_ASSET_REV}`,
  skin_blackbeard_pre_ts_marineford: `/models/outfits/blackbeard_pre_ts.glb?v=${MODEL_ASSET_REV}`,
};

function findSkinEntryById(
  skinId?: string | null
): (SkinCatalogEntry & { modelPath?: string; primaryHex?: string }) | undefined {
  if (!skinId || skinId === 'skin_default') return undefined;
  return (
    SKIN_CATALOG.find((s) => s.id === skinId) ??
    CANON_EXTRA_SKINS.find((s) => s.id === skinId)
  ) as (SkinCatalogEntry & { modelPath?: string; primaryHex?: string }) | undefined;
}

export const SKIN_OUTFIT_MODEL_PATHS = BUILTIN_SKIN_MODEL_PATHS;

// Note: Gear 2 (`luffy_gear2`, `luffy_pre_ts_gear2`, `luffy_post_ts_redhawk`) is intentionally EXCLUDED
// so equipped 3D outfits stay preserved when Luffy activates Gear 2 (adding rosy heat + steam instead of swapping outfits).
const GIANT_AWAKENING_FORM_KEYS = new Set<string>([
  'kaido_dragon',
  'kaido_flamedragon',
  'chopper_monster',
  'chopper_monster_awakened',
  'chopper_monster_point',
  'sengoku_buddha',
  'sengoku_buddha_awakened',
  'sengoku_daibutsu',
  'enel_amaru',
  'enel_god_awakened',
  'magellan_demon',
  'magellan_venom_awakened',
  'magellan_kinjite',
  'loki_hybrid',
  'loki_nidhoggr_hybrid',
  'loki_dragon',
  'loki_nidhoggr_dragon',
  'lucci_hybrid',
  'lucci_awakened',
  'luffy_gear3',
  'luffy_pre_ts_gear3',
  'luffy_gear4',
  'luffy_gear4_boundman',
  'luffy_gear4_snakeman',
  'luffy_gear5',
]);

export function isLuffyGear2FormKey(formKey?: string): boolean {
  const fk = (formKey ?? '').toLowerCase();
  return (
    fk === 'luffy_gear2' ||
    fk === 'luffy_pre_ts_gear2' ||
    fk === 'luffy_post_ts_redhawk'
  );
}

export function isLuffyGear3FormKey(formKey?: string): boolean {
  const fk = (formKey ?? '').toLowerCase();
  return fk === 'luffy_gear3' || fk === 'luffy_pre_ts_gear3';
}

export function isLuffyGear4FormKey(formKey?: string): boolean {
  const fk = (formKey ?? '').toLowerCase();
  return (
    fk === 'luffy_gear4' ||
    fk === 'luffy_gear4_boundman' ||
    fk === 'luffy_gear4_snakeman'
  );
}

export function isLuffyGear5FormKey(formKey?: string): boolean {
  const fk = (formKey ?? '').toLowerCase();
  return fk === 'luffy_gear5' || fk.includes('gear5');
}

export function isOutfitPreservingFormKey(formKey?: string): boolean {
  const fk = (formKey ?? '').toLowerCase();
  return (
    isLuffyGear2FormKey(fk) ||
    isLuffyGear3FormKey(fk) ||
    fk === 'sanji_diable' ||
    fk === 'sanji_ifrit' ||
    fk === 'zoro_asura' ||
    fk === 'zoro_koh'
  );
}

export function resolveManifestBaseEntryForForm(
  manifest: ModelManifestFile,
  characterId: CharacterId | string,
  formKey: string
): ManifestFormEntry | undefined {
  const fk = formKey.toLowerCase();
  if (isLuffyGear2FormKey(fk)) {
    return (characterId as string) === 'luffy_post_ts' || fk === 'luffy_post_ts_redhawk'
      ? manifest.forms['luffy_post_ts_base']
      : manifest.forms['luffy_pre_ts_base'] ?? manifest.forms['luffy_base'];
  }
  if (fk === 'sanji_diable' || fk === 'sanji_ifrit') {
    return manifest.forms['sanji_base'] ?? manifest.forms[formKey];
  }
  return manifest.forms[formKey] ?? manifest.forms[fk];
}

// Zero-GC scratch math objects for per-frame bone & Sakuga motion evaluation
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQuatDelta = new THREE.Quaternion();
const _tmpQuatTarget = new THREE.Quaternion();
const _sakugaCurveOut = { windup: 0, snap: 0 };
const MAX_MODEL_TEXTURE_ANISOTROPY = 4;
const NON_SILHOUETTE_SHADOW_EXCLUDE_RE =
  /(?:^|[_\-\s.])(eye|eyeball|eyebrow|eyelash|lashes|iris|pupil|sclera|teeth|fangedteeth|fangs|tongue|tonguepink|vfx|fx|aura|glow|flame|fire|lightning|spark|halo|visorglow|cigarette)(?:$|[_\-\s.0-9])/i;

const GEAR5_EMOTE_CYCLE: readonly Gear5ShowcaseEmote[] = [
  'belly_laugh',
  'nika_float',
  'wheel_run',
  'giggle_slap',
  'nika_flex',
];

interface Gear5ComicReactionTextures {
  laugh: THREE.Texture;
  tears: THREE.Texture;
  drum: THREE.Texture;
  gleam: THREE.Texture;
}

let cachedGear5WheelRunTexture: THREE.Texture | null = null;
let cachedGear5CloudTuftTexture: THREE.Texture | null = null;
let cachedGear5ComicReactionTextures: Gear5ComicReactionTextures | null = null;

function createFallbackTransparentTexture(): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Cached 256x256 procedural cartoon spinning leg-wheel blur texture for Gear 5 Sun God Nika.
 */
function getGear5WheelRunTexture(): THREE.Texture {
  if (cachedGear5WheelRunTexture) return cachedGear5WheelRunTexture;
  if (typeof document === 'undefined') {
    cachedGear5WheelRunTexture = createFallbackTransparentTexture();
    return cachedGear5WheelRunTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cachedGear5WheelRunTexture = createFallbackTransparentTexture();
    return cachedGear5WheelRunTexture;
  }

  const cx = 128;
  const cy = 128;

  // Translucent cream-white radial motion blur base
  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 122);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.10)');
  grad.addColorStop(0.32, 'rgba(254, 249, 195, 0.56)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.86)');
  grad.addColorStop(0.90, 'rgba(254, 249, 195, 0.42)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // Concentric cream/white comic swirl arcs
  const swirlRadii = [44, 62, 78, 96, 110];
  for (let i = 0; i < swirlRadii.length; i++) {
    const r = swirlRadii[i];
    const startA = i * 0.95;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.88)' : 'rgba(254,249,195,0.78)';
    ctx.lineWidth = 10 - i * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + Math.PI * 1.15);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, startA + Math.PI, startA + Math.PI * 2.05);
    ctx.stroke();
  }

  // Crisp tapered black manga ink speed arcs (#111111)
  ctx.strokeStyle = '#111111';
  ctx.lineCap = 'round';
  const inkArcs = [
    { r: 54, a0: 0.2, a1: 1.55, w: 3.0 },
    { r: 74, a0: 2.1, a1: 3.7, w: 4.2 },
    { r: 92, a0: 4.0, a1: 5.5, w: 5.0 },
    { r: 108, a0: 0.7, a1: 2.0, w: 3.5 },
    { r: 112, a0: 3.4, a1: 4.8, w: 3.2 },
  ];
  for (const arc of inkArcs) {
    ctx.lineWidth = arc.w;
    ctx.beginPath();
    ctx.arc(cx, cy, arc.r, arc.a0, arc.a1);
    ctx.stroke();
  }

  // 4 curved stylized white rubber foot-afterimage crescents orbiting near the rim
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Trailing blur tail behind the foot crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(86, -18, 22, 9, -0.38, 0, Math.PI * 2);
    ctx.fill();

    // Stylized curved rubber foot silhouette with crisp manga ink outline
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(74, -6);
    ctx.quadraticCurveTo(106, -16, 114, 12);
    ctx.quadraticCurveTo(104, 28, 84, 16);
    ctx.quadraticCurveTo(90, 2, 74, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedGear5WheelRunTexture = tex;
  return tex;
}

/**
 * Cached 128x128 puffy cartoon cloud tuft texture with crisp manga ink outline.
 */
function createGear5ComicCloudTexture(): THREE.Texture {
  if (cachedGear5CloudTuftTexture) return cachedGear5CloudTuftTexture;
  if (typeof document === 'undefined') {
    cachedGear5CloudTuftTexture = createFallbackTransparentTexture();
    return cachedGear5CloudTuftTexture;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cachedGear5CloudTuftTexture = createFallbackTransparentTexture();
    return cachedGear5CloudTuftTexture;
  }

  const lobes: Array<[number, number, number]> = [
    [64, 70, 26],
    [40, 72, 20],
    [88, 72, 20],
    [52, 50, 22],
    [76, 52, 21],
  ];

  // Outer black manga ink stroke pass
  ctx.fillStyle = '#111111';
  for (const [lx, ly, lr] of lobes) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr + 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp pure-white to warm-cream inner cloud fill
  const fillGrad = ctx.createRadialGradient(64, 54, 8, 64, 66, 48);
  fillGrad.addColorStop(0, '#ffffff');
  fillGrad.addColorStop(0.75, '#fefce8');
  fillGrad.addColorStop(1, '#fef9c3');
  ctx.fillStyle = fillGrad;
  for (const [lx, ly, lr] of lobes) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle comic curl inside cloud
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(58, 62, 9, 0.2, Math.PI * 1.35);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedGear5CloudTuftTexture = tex;
  return tex;
}

/**
 * Cached singleton generator returning 4 crisp anime comic reaction sprites for Gear 5.
 */
function getGear5ComicReactionTextures(): Gear5ComicReactionTextures {
  if (cachedGear5ComicReactionTextures) return cachedGear5ComicReactionTextures;
  if (typeof document === 'undefined') {
    const fb = createFallbackTransparentTexture();
    cachedGear5ComicReactionTextures = { laugh: fb, tears: fb, drum: fb, gleam: fb };
    return cachedGear5ComicReactionTextures;
  }

  const makeTex = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // 1. 'laugh': stylized "AHAHAHA!" comic burst bubble text
  const laugh = makeTex(256, 128, (ctx) => {
    ctx.save();
    ctx.translate(128, 64);
    ctx.beginPath();
    const spikes = 16;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const rx = i % 2 === 0 ? 116 : 94;
      const ry = i % 2 === 0 ? 54 : 40;
      const px = Math.cos(a) * rx;
      const py = Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    ctx.rotate(-0.06);
    ctx.font = '900 34px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fef08a';
    ctx.strokeText('AHAHAHA!', 0, 2);
    ctx.fillStyle = '#111111';
    ctx.fillText('AHAHAHA!', 0, 2);
    ctx.restore();
  });

  // 2. 'tears': joyful anime curved laughing teardrops + ^ ^ gleam lines
  const tears = makeTex(192, 192, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Joyful ^ ^ curved anime eye-gleam arches
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(62, 82, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(130, 82, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(62, 82, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(130, 82, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Two splashing cartoon teardrops
    const drawDrop = (dx: number, dy: number, rot: number) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(18, 4, 0, 22);
      ctx.quadraticCurveTo(-18, 4, 0, -24);
      ctx.closePath();
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#111111';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3, 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawDrop(44, 128, 0.55);
    drawDrop(148, 128, -0.55);
  });

  // 3. 'drum': "DOOM!" golden Drums of Liberation cartoon sound wave + star
  const drum = makeTex(256, 128, (ctx) => {
    ctx.save();
    // Cartoon soundwave rings
    const drawWave = (x: number, y: number, r: number, start: number, end: number) => {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, r, start, end);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, r, start, end);
      ctx.stroke();
    };
    drawWave(46, 64, 24, Math.PI * 0.65, Math.PI * 1.35);
    drawWave(46, 64, 38, Math.PI * 0.72, Math.PI * 1.28);
    drawWave(210, 64, 24, -Math.PI * 0.35, Math.PI * 0.35);
    drawWave(210, 64, 38, -Math.PI * 0.28, Math.PI * 0.28);

    // 4-point gold star accent
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(222, 22);
    ctx.lineTo(227, 34);
    ctx.lineTo(239, 39);
    ctx.lineTo(227, 44);
    ctx.lineTo(222, 56);
    ctx.lineTo(217, 44);
    ctx.lineTo(205, 39);
    ctx.lineTo(217, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bold "DOOM!" text
    ctx.translate(128, 66);
    ctx.rotate(-0.04);
    ctx.font = '900 44px "Impact", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#111111';
    ctx.strokeText('DOOM!', 0, 0);
    const txtGrad = ctx.createLinearGradient(0, -22, 0, 22);
    txtGrad.addColorStop(0, '#ffffff');
    txtGrad.addColorStop(0.55, '#fef08a');
    txtGrad.addColorStop(1, '#facc15');
    ctx.fillStyle = txtGrad;
    ctx.fillText('DOOM!', 0, 0);
    ctx.restore();
  });

  // 4. 'gleam': crisp 4-point anime star gleam + playful spiral
  const gleam = makeTex(192, 192, (ctx) => {
    // Main 4-point anime gleam star
    ctx.save();
    ctx.translate(88, 96);
    ctx.beginPath();
    const pts: Array<[number, number]> = [
      [0, -64],
      [15, -15],
      [64, 0],
      [15, 15],
      [0, 64],
      [-15, 15],
      [-64, 0],
      [-15, -15],
    ];
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 62);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#fef9c3');
    g.addColorStop(1, '#fde047');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#111111';
    ctx.stroke();
    ctx.restore();

    // Playful Oda spiral curl in corner
    ctx.save();
    ctx.translate(148, 48);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 3.4; t += 0.2) {
      const r = 2 + t * 2.2;
      const sx = Math.cos(t) * r;
      const sy = Math.sin(t) * r;
      if (t === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();
  });

  cachedGear5ComicReactionTextures = { laugh, tears, drum, gleam };
  return cachedGear5ComicReactionTextures;
}

/**
 * Fixes stray cross-group skin weights in Gear 5 GLBs (`Sash`/`Hips`/`Legs` vs `Arm`/`Hand`/`Shoulder`)
 * that cause dark polygon spikes between Luffy's hands, obi sash, and upper legs.
 */
function sanitizeGear5SkinWeights(modelRoot: THREE.Object3D): void {
  modelRoot.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh || !skinned.geometry || !skinned.skeleton) return;
    const bones = skinned.skeleton.bones;
    const skinIndexAttr = skinned.geometry.getAttribute('skinIndex') as
      | THREE.BufferAttribute
      | THREE.InterleavedBufferAttribute
      | undefined;
    let skinWeightAttr = skinned.geometry.getAttribute('skinWeight') as
      | THREE.BufferAttribute
      | THREE.InterleavedBufferAttribute
      | undefined;
    if (!skinIndexAttr || !skinWeightAttr || bones.length === 0) return;

    const isArmBone = new Array<boolean>(bones.length);
    const isLowerSashBone = new Array<boolean>(bones.length);
    for (let b = 0; b < bones.length; b++) {
      const boneName = bones[b]?.name ?? '';
      isArmBone[b] = /arm|hand|shoulder/i.test(boneName);
      isLowerSashBone[b] = /sash|hips|leg|foot/i.test(boneName);
    }

    let clonedWeight = false;
    const count = skinWeightAttr.count;
    for (let v = 0; v < count; v++) {
      const i0 = Math.round(skinIndexAttr.getX(v));
      const i1 = Math.round(skinIndexAttr.getY(v));
      const i2 = Math.round(skinIndexAttr.getZ(v));
      const i3 = Math.round(skinIndexAttr.getW(v));

      const w0 = skinWeightAttr.getX(v);
      const w1 = skinWeightAttr.getY(v);
      const w2 = skinWeightAttr.getZ(v);
      const w3 = skinWeightAttr.getW(v);

      let hasArm = false;
      let hasLower = false;
      let armSum = 0;
      let lowerSum = 0;

      if (w0 > 0.01 && i0 >= 0 && i0 < bones.length) {
        if (isArmBone[i0]) { hasArm = true; armSum += w0; }
        if (isLowerSashBone[i0]) { hasLower = true; lowerSum += w0; }
      }
      if (w1 > 0.01 && i1 >= 0 && i1 < bones.length) {
        if (isArmBone[i1]) { hasArm = true; armSum += w1; }
        if (isLowerSashBone[i1]) { hasLower = true; lowerSum += w1; }
      }
      if (w2 > 0.01 && i2 >= 0 && i2 < bones.length) {
        if (isArmBone[i2]) { hasArm = true; armSum += w2; }
        if (isLowerSashBone[i2]) { hasLower = true; lowerSum += w2; }
      }
      if (w3 > 0.01 && i3 >= 0 && i3 < bones.length) {
        if (isArmBone[i3]) { hasArm = true; armSum += w3; }
        if (isLowerSashBone[i3]) { hasLower = true; lowerSum += w3; }
      }

      if (!hasArm || !hasLower) continue;

      if (!clonedWeight) {
        let clonedAttr: THREE.BufferAttribute;
        if ((skinWeightAttr as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
          const arr = new Float32Array(count * 4);
          for (let k = 0; k < count; k++) {
            arr[k * 4] = skinWeightAttr.getX(k);
            arr[k * 4 + 1] = skinWeightAttr.getY(k);
            arr[k * 4 + 2] = skinWeightAttr.getZ(k);
            arr[k * 4 + 3] = skinWeightAttr.getW(k);
          }
          clonedAttr = new THREE.Float32BufferAttribute(arr, 4);
        } else {
          clonedAttr = (skinWeightAttr as THREE.BufferAttribute).clone();
        }
        skinned.geometry.setAttribute('skinWeight', clonedAttr);
        skinWeightAttr = clonedAttr;
        clonedWeight = true;
      }

      const zeroArm = armSum < lowerSum;
      let nw0 = (zeroArm ? isArmBone[i0] : isLowerSashBone[i0]) ? 0 : w0;
      let nw1 = (zeroArm ? isArmBone[i1] : isLowerSashBone[i1]) ? 0 : w1;
      let nw2 = (zeroArm ? isArmBone[i2] : isLowerSashBone[i2]) ? 0 : w2;
      let nw3 = (zeroArm ? isArmBone[i3] : isLowerSashBone[i3]) ? 0 : w3;

      const sum = nw0 + nw1 + nw2 + nw3;
      if (sum > 1e-6) {
        const inv = 1 / sum;
        nw0 *= inv;
        nw1 *= inv;
        nw2 *= inv;
        nw3 *= inv;
      }
      (skinWeightAttr as THREE.BufferAttribute).setXYZW(v, nw0, nw1, nw2, nw3);
    }

    if (clonedWeight) {
      skinWeightAttr.needsUpdate = true;
    }
  });
}

function normalizeTextureAnisotropy(tex: THREE.Texture | null | undefined, isColorMap: boolean): void {
  if (!tex) return;
  let dirty = false;
  if (isColorMap && tex.colorSpace !== THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
    dirty = true;
  }
  const targetAniso = isColorMap
    ? MAX_MODEL_TEXTURE_ANISOTROPY
    : Math.min(MAX_MODEL_TEXTURE_ANISOTROPY, tex.anisotropy || 1);
  if (tex.anisotropy !== targetAniso) {
    tex.anisotropy = targetAniso;
    dirty = true;
  }
  if (dirty) {
    tex.needsUpdate = true;
  }
}

function getDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath(resolveCdnAssetUrl('/draco/'));
    sharedDracoLoader.setWorkerLimit(2);
    sharedDracoLoader.preload();
  }
  return sharedDracoLoader;
}

function ensureMeshoptDecoderReady(): Promise<void> {
  if (!meshoptReadyPromise) {
    meshoptReadyPromise =
      MeshoptDecoder?.supported && MeshoptDecoder.ready
        ? Promise.resolve(MeshoptDecoder.ready).catch(() => {
            // Non-fatal: uncompressed and Draco GLBs still load if WASM init fails
          })
        : Promise.resolve();
  }
  return meshoptReadyPromise;
}

let sharedVrmGltfLoader: GLTFLoader | null = null;
let vrmUtilsCached: typeof import('@pixiv/three-vrm').VRMUtils | null = null;

function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
    sharedGltfLoader.setDRACOLoader(getDracoLoader());
    if (MeshoptDecoder?.supported) {
      sharedGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
  }
  return sharedGltfLoader;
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

/**
 * Returns the imposing anime arena standing height (in meters) for each fighter/form
 * so imported `.glb` / `.fbx` / `.vrm` models match or exceed procedural fighters!
 */
export function getHeroicTargetHeight(
  characterId?: CharacterId | string,
  formKey?: string
): number {
  const fk = (formKey ?? '').toLowerCase();
  if (fk === 'loki_dragon' || fk === 'loki_nidhoggr_dragon') return 10.6;
  if (fk === 'loki_hybrid' || fk === 'loki_nidhoggr_hybrid') return 6.28;
  if (fk === 'loki_ragnir' || fk === 'loki_ragnir_unchained' || fk === 'loki_unchained') {
    return 5.88;
  }
  if (fk === 'loki_base' || fk === 'loki_elbaf_base') return 5.65;
  if (fk === 'bigmom_soul_awakened') return 5.65;
  if (fk === 'bigmom_soul_base' || fk.startsWith('bigmom')) return 5.25;
  if (fk === 'kaido_flamedragon') return 9.2;
  if (fk === 'kaido_dragon') return 8.2;
  if (
    fk === 'sengoku_buddha' ||
    fk === 'sengoku_buddha_awakened' ||
    fk === 'sengoku_daibutsu'
  ) {
    return 5.8;
  }
  if (fk === 'sengoku_base' || fk === 'sengoku_buddha_base') return 3.45;
  if (
    fk === 'chopper_monster' ||
    fk === 'chopper_monster_awakened' ||
    fk === 'chopper_monster_point'
  ) {
    return 5.6;
  }
  if (
    fk === 'chopper_base' ||
    fk === 'chopper_pre_ts' ||
    fk === 'chopper_monster_base' ||
    fk === 'chopper_brain'
  ) {
    return 2.25;
  }
  if (
    fk === 'chopper_arm' ||
    fk === 'chopper_heavy' ||
    fk === 'chopper_kungfu' ||
    fk === 'chopper_horn'
  ) {
    return 3.25;
  }
  if (fk === 'enel_amaru' || fk === 'enel_god_awakened') return 5.4;
  if (fk.startsWith('enel')) return 3.4;
  if (
    fk === 'magellan_demon' ||
    fk === 'magellan_venom_awakened' ||
    fk === 'magellan_kinjite'
  ) {
    return 5.3;
  }
  if (fk.startsWith('magellan')) return 3.95;
  if (fk === 'smoker_logia' || fk === 'smoker_awakened' || fk === 'smoker_smoke_awakened') {
    return 3.65;
  }
  if (fk.startsWith('smoker')) return 3.35;
  if (fk.startsWith('katakuri')) return 4.05;
  if (fk.startsWith('blackbeard')) return 3.85;
  if (fk.startsWith('fujitora')) return 3.55;
  if (fk.startsWith('rayleigh')) return 3.25;
  if (fk.startsWith('franky_pre_ts')) return 3.45;
  if (fk.startsWith('brook_pre_ts')) return 3.5;
  if (fk === 'luffy_gear4_boundman') return 3.55;
  if (fk === 'luffy_gear4_snakeman') return 3.3;

  const cid = (characterId ?? fk).toLowerCase();
  if (cid === 'sengoku_buddha' && !fk) return 5.8;
  if (cid.startsWith('sengoku')) return 3.45;
  if (cid === 'chopper_monster' && !fk) return 5.6;
  if (cid.startsWith('chopper')) return 2.25;
  if (cid.startsWith('enel')) return 3.4;
  if (cid.startsWith('magellan')) return 3.95;
  if (cid.startsWith('katakuri')) return 4.05;
  if (cid.startsWith('blackbeard')) return 3.85;
  if (cid.startsWith('fujitora')) return 3.55;
  if (cid.startsWith('smoker')) return 3.35;
  if (cid.startsWith('rayleigh')) return 3.25;
  if (cid === 'franky_pre_ts' || cid.startsWith('franky_pre_ts')) return 3.45;
  if (cid === 'brook_pre_ts' || cid.startsWith('brook_pre_ts')) return 3.5;
  if (cid.startsWith('loki_elbaf') || cid === 'loki') return 5.65;
  if (cid.startsWith('kaido')) return fk === 'kaido_hybrid' ? 4.45 : 4.25;
  if (cid.startsWith('bigmom_soul') || cid.startsWith('bigmom')) return 5.25;
  if (cid.startsWith('whitebeard_quake') || cid.startsWith('whitebeard')) return 4.05;
  if (cid.startsWith('franky_cyborg') || cid.startsWith('franky')) return 3.55;
  if (cid.startsWith('jinbe_tide') || cid.startsWith('jinbe')) return 3.45;
  return 3.15;
}

function getParsedGltfTemplate(
  key: string
): { scene: THREE.Group; animations: THREE.AnimationClip[] } | undefined {
  const existing = parsedGltfTemplateCache.get(key);
  if (!existing) return undefined;
  parsedGltfTemplateCache.delete(key);
  parsedGltfTemplateCache.set(key, existing);
  return existing;
}

function setParsedGltfTemplate(
  key: string,
  entry: { scene: THREE.Group; animations: THREE.AnimationClip[] }
): void {
  if (parsedGltfTemplateCache.has(key)) {
    parsedGltfTemplateCache.delete(key);
  } else if (parsedGltfTemplateCache.size >= PARSED_GLTF_TEMPLATE_CACHE_LIMIT) {
    const oldestKey = parsedGltfTemplateCache.keys().next().value;
    if (oldestKey !== undefined) {
      parsedGltfTemplateCache.delete(oldestKey);
    }
  }
  parsedGltfTemplateCache.set(key, entry);
}

function resolveGltfBasePath(urlOrKey?: string): string {
  if (!urlOrKey || urlOrKey.startsWith('blob:') || urlOrKey.startsWith('data:')) {
    return '';
  }
  const clean = urlOrKey.split('?')[0].split('#')[0];
  const slashIdx = clean.lastIndexOf('/');
  return slashIdx >= 0 ? clean.slice(0, slashIdx + 1) : '';
}

/**
 * Preserves glTF `meshes[i].name` (e.g. `face_normal_pl_ace_orig01_0`, `coat_pl_doflamingo_orig01_0`,
 * `jacket_pl_smoker_2yaf01_0`) on `mesh.userData.__gltfMeshName` before Three.js node naming (`Object_12`)
 * obscures semantic submesh labels across `cloneSkinnedScene` clones.
 */
function annotateGltfSemanticMeshNames(gltf: GLTF): void {
  const parser = gltf.parser as
    | {
        associations?: Map<unknown, { meshes?: number; nodes?: number }>;
        json?: { meshes?: Array<{ name?: string }> };
      }
    | undefined;
  const assocMap = parser?.associations;
  const jsonMeshes = parser?.json?.meshes;
  if (!assocMap || !Array.isArray(jsonMeshes)) return;

  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const assoc = assocMap.get(mesh);
    const meshIdx = assoc?.meshes;
    const semanticName = meshIdx !== undefined ? jsonMeshes[meshIdx]?.name : undefined;
    if (semanticName) {
      mesh.userData.__gltfMeshName = semanticName;
    }
  });
}

function prepareTemplateTexturesForVramReuse(root: THREE.Object3D): boolean {
  let hasTripoNodes = false;
  root.traverse((obj) => {
    if (/^tripo_node_|tripo_mesh/i.test(obj.name)) {
      hasTripoNodes = true;
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      normalizeTextureAnisotropy(std.map, true);
      normalizeTextureAnisotropy(std.emissiveMap, true);
      normalizeTextureAnisotropy(std.normalMap, false);
      normalizeTextureAnisotropy(std.roughnessMap, false);
      normalizeTextureAnisotropy(std.metalnessMap, false);
      normalizeTextureAnisotropy(std.aoMap, false);
    }
  });
  return hasTripoNodes;
}

async function fetchModelBufferDeduplicated(
  rawUrl: string,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  const url = resolveManifestModelUrl(rawUrl);
  if (isModelTemporarily404(url)) {
    throw new Error(`Model recently returned 404: ${url}`);
  }
  const cached = remoteModelBufferCache.get(url);
  if (cached) {
    cacheRemoteBuffer(url, cached);
    return cached;
  }

  const runFetchWithCache = async (fetchSignal?: AbortSignal): Promise<ArrayBuffer> => {
    const persisted = await matchCachedGlbBuffer(url);
    if (fetchSignal?.aborted) {
      throw createAbortError();
    }
    if (persisted) {
      recent404ModelUrls.delete(url);
      cacheRemoteBuffer(url, persisted);
      return persisted;
    }

    const maxAttempts = 3;
    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (fetchSignal?.aborted) {
        throw createAbortError();
      }
      const attemptUrl =
        attempt === 1
          ? url
          : `${url}${url.includes('?') ? '&' : '?'}retry=${attempt}&t=${Date.now()}`;
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutHandle = controller
        ? setTimeout(() => controller.abort(), 18_000)
        : null;
      const onCallerAbort = () => {
        controller?.abort();
      };
      if (fetchSignal && controller) {
        if (fetchSignal.aborted) {
          if (timeoutHandle !== null) clearTimeout(timeoutHandle);
          throw createAbortError();
        }
        fetchSignal.addEventListener('abort', onCallerAbort, { once: true });
      }
      try {
        const res = await fetch(attemptUrl, {
          credentials: 'same-origin',
          signal: controller?.signal ?? fetchSignal,
          cache: attempt > 1 ? 'no-store' : 'default',
        });
        if (!res.ok) {
          if (res.status === 404) {
            markModelTemporarily404(url);
            throw new Error(`HTTP 404 fetching ${url}`);
          }
          throw new Error(`HTTP ${res.status} fetching ${url}`);
        }
        const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
        if (contentType.includes('text/html')) {
          // Transient proxy/CDN HTML error page — NEVER permanently blacklist; retry!
          throw new Error(`Received HTML fallback instead of 3D binary for ${url}`);
        }
        const resClone = res.clone();
        const buf = await res.arrayBuffer();
        if (
          url.toLowerCase().split('?')[0].endsWith('.glb') &&
          (buf.byteLength < 12 || new Uint8Array(buf, 0, 4)[0] === 0x3c)
        ) {
          throw new Error(`Invalid GLB header for ${url}`);
        }
        recent404ModelUrls.delete(url);
        cacheRemoteBuffer(url, buf);
        void storeCachedGlbBuffer(url, resClone);
        return buf;
      } catch (err) {
        if (fetchSignal?.aborted) {
          throw isAbortError(err) ? err : createAbortError();
        }
        lastErr = err;
        const isGenuine404 = err instanceof Error && err.message.includes('HTTP 404');
        if (isGenuine404 || attempt >= maxAttempts) {
          break;
        }
        await waitMs(attempt === 1 ? 260 : 720);
      } finally {
        if (timeoutHandle !== null) clearTimeout(timeoutHandle);
        if (fetchSignal && controller) {
          fetchSignal.removeEventListener('abort', onCallerAbort);
        }
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(`Failed fetching model ${url}`);
  };

  if (signal) {
    const existingInflight = inflightModelFetches.get(url);
    if (existingInflight) {
      return racePromiseWithSignal(existingInflight, signal);
    }
    return runFetchWithCache(signal);
  }

  let inflight = inflightModelFetches.get(url);
  if (!inflight) {
    inflight = runFetchWithCache();
    inflightModelFetches.set(url, inflight);
    inflight.finally(() => {
      inflightModelFetches.delete(url);
    });
  }

  return inflight;
}

async function loadOrGetGltfTemplate(
  cacheKey: string,
  bufferProvider: () => Promise<ArrayBuffer>,
  signal?: AbortSignal
): Promise<{
  template: { scene: THREE.Group; animations: THREE.AnimationClip[] } | null;
  rawGltf?: GLTF;
}> {
  const existing = getParsedGltfTemplate(cacheKey);
  if (existing) {
    return { template: existing };
  }
  if (signal?.aborted) {
    throw createAbortError();
  }

  let fallbackRawGltf: GLTF | undefined;
  const parseTemplate = async () => {
    const buffer = await bufferProvider();
    if (signal?.aborted) {
      throw createAbortError();
    }
    await ensureMeshoptDecoderReady();
    if (signal?.aborted) {
      throw createAbortError();
    }
    const gltfLoader = getSharedGltfLoader();
    const gltf = await gltfLoader.parseAsync(buffer, resolveGltfBasePath(cacheKey));

    if (gltf.userData.vrm) {
      fallbackRawGltf = gltf;
      return null;
    }

    annotateGltfSemanticMeshNames(gltf);

    const generatorStr = String(
      (gltf.parser?.json as { asset?: { generator?: string } } | undefined)?.asset
        ?.generator ?? ''
    );
    const isTripoGenerator = /tripo/i.test(generatorStr);
    const hasTripoNodes = prepareTemplateTexturesForVramReuse(gltf.scene);
    gltf.scene.userData.__isTripoGenerator = isTripoGenerator;
    gltf.scene.userData.__hasTripoNodes = hasTripoNodes || isTripoGenerator;

    const template = {
      scene: gltf.scene,
      animations: gltf.animations ?? [],
    };
    setParsedGltfTemplate(cacheKey, template);
    return template;
  };

  let inflightParse = inflightGltfTemplateParses.get(cacheKey);
  if (signal) {
    if (inflightParse) {
      const template = await racePromiseWithSignal(inflightParse, signal);
      return { template, rawGltf: fallbackRawGltf };
    }
    const template = await parseTemplate();
    return { template, rawGltf: fallbackRawGltf };
  }

  if (!inflightParse) {
    inflightParse = parseTemplate();
    inflightGltfTemplateParses.set(cacheKey, inflightParse);
    inflightParse.finally(() => {
      inflightGltfTemplateParses.delete(cacheKey);
    });
  }

  const template = await inflightParse;
  return { template, rawGltf: fallbackRawGltf };
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a C1-smooth 3-phase anime Sakuga strike curve across normalized `p` in `[0, 1]`:
 * - Windup (`0.00 .. 0.28`): coils torso & striking shoulder back before hitbox opens.
 * - Snap Strike (`0.28 .. 0.55`): explosive forward whip peaking right in the active hit window (`0.36 .. 0.50`).
 * - Follow-Through (`0.55 .. 1.00`): elastic deceleration settling smoothly back to neutral (`0`).
 */
function evaluateSakugaStrikeCurve(p: number): { windup: number; snap: number } {
  const clamped = THREE.MathUtils.clamp(p, 0, 1);
  const windup =
    clamped < 0.3
      ? smoothstep01(0, 0.22, clamped) * (1 - smoothstep01(0.2, 0.3, clamped))
      : 0;
  let snap = 0;
  if (clamped >= 0.24) {
    if (clamped <= 0.42) {
      const riseU = THREE.MathUtils.clamp((clamped - 0.24) / 0.18, 0, 1);
      snap = 1 - Math.pow(1 - riseU, 3.2);
    } else if (clamped <= 0.55) {
      snap = 1.0 - (clamped - 0.42) * 0.35;
    } else {
      snap = 0.9545 * (1 - smoothstep01(0.55, 1.0, clamped));
    }
  }
  _sakugaCurveOut.windup = windup;
  _sakugaCurveOut.snap = snap;
  return _sakugaCurveOut;
}

export async function loadModelManifest(): Promise<ModelManifestFile> {
  if (cachedManifest && Object.keys(cachedManifest.forms).length > 0) {
    return cachedManifest;
  }
  if (!inflightManifestPromise) {
    inflightManifestPromise = (async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const controller =
          typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutHandle = controller
          ? setTimeout(() => controller.abort(), 10_000)
          : null;
        try {
          const manifestFile = isOriginalHeroEdition()
            ? '/specs/model_manifest_orig.json'
            : '/specs/model_manifest.json';
          const url =
            attempt === 1
              ? `${manifestFile}?v=${MODEL_ASSET_REV}`
              : `${manifestFile}?v=${MODEL_ASSET_REV}&retry=${attempt}&t=${Date.now()}`;
          const res = await fetch(url, {
            signal: controller?.signal,
            cache: attempt > 1 ? 'no-store' : 'default',
          });
          if (res.ok) {
            const parsed = (await res.json()) as ModelManifestFile;
            if (parsed && parsed.forms && Object.keys(parsed.forms).length > 0) {
              if (isOriginalHeroEdition()) {
                for (const [pureKey, entry] of Object.entries(parsed.forms)) {
                  const legacyKey = ORIG_MANIFEST_FORM_KEY_TO_LEGACY[pureKey];
                  if (legacyKey && !parsed.forms[legacyKey]) {
                    parsed.forms[legacyKey] = entry;
                  }
                }
              }
              cachedManifest = parsed;
              return parsed;
            }
          }
        } catch {
          // Retry transient fetch error before returning uncached fallback
        } finally {
          if (timeoutHandle !== null) clearTimeout(timeoutHandle);
        }
        if (attempt < 3) {
          await waitMs(attempt === 1 ? 250 : 700);
        }
      }
      // NEVER poison `cachedManifest` with an empty manifest so the next call recovers cleanly!
      return { version: '2.0.0', forms: {} };
    })();
    inflightManifestPromise.finally(() => {
      inflightManifestPromise = null;
    });
  }
  return inflightManifestPromise;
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

async function ensureKnownStudioAssetKeys(): Promise<Set<string>> {
  if (knownStudioAssetKeys) {
    return knownStudioAssetKeys;
  }
  if (!inflightStudioKeyLoad) {
    inflightStudioKeyLoad = (async () => {
      try {
        const db = await openStudioDb();
        return await new Promise<Set<string>>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAllKeys();
          req.onsuccess = () => {
            db.close();
            const keys = new Set<string>(
              ((req.result as IDBValidKey[] | undefined) ?? []).map((k) => String(k))
            );
            knownStudioAssetKeys = keys;
            resolve(keys);
          };
          req.onerror = () => {
            db.close();
            const empty = new Set<string>();
            knownStudioAssetKeys = empty;
            resolve(empty);
          };
        });
      } catch {
        const empty = new Set<string>();
        knownStudioAssetKeys = empty;
        return empty;
      }
    })();
    inflightStudioKeyLoad.finally(() => {
      inflightStudioKeyLoad = null;
    });
  }
  return inflightStudioKeyLoad;
}

export async function saveStudioAsset(record: StoredStudioRecord): Promise<void> {
  if (knownStudioAssetKeys) {
    knownStudioAssetKeys.add(record.key);
  }
  const db = await openStudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      knownStudioAssetKeys?.add(record.key);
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
    const keys = await ensureKnownStudioAssetKeys();
    if (!keys.has(key)) {
      return null;
    }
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
  if (knownStudioAssetKeys) {
    knownStudioAssetKeys.delete(key);
  }
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => {
        knownStudioAssetKeys?.delete(key);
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

export async function clearStudioAssets(): Promise<void> {
  if (knownStudioAssetKeys) {
    knownStudioAssetKeys.clear();
  }
  try {
    const db = await openStudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        knownStudioAssetKeys = new Set<string>();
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
        knownStudioAssetKeys = new Set(rows.map((r) => r.key));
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
// Bone Mapping, Rest-Frame Calibration & Mixamo -> VRM / GLTF Retargeting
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
  lHand: THREE.Object3D | null;
  rHand: THREE.Object3D | null;
  lUpperLeg: THREE.Object3D | null;
  rUpperLeg: THREE.Object3D | null;
  lLowerLeg: THREE.Object3D | null;
  rLowerLeg: THREE.Object3D | null;
  lFoot: THREE.Object3D | null;
  rFoot: THREE.Object3D | null;
}

interface BoneRestRecord {
  bone: THREE.Object3D;
  restLocalQuat: THREE.Quaternion;
  parentContainerQuat: THREE.Quaternion;
  invParentContainerQuat: THREE.Quaternion;
  stretchAxis: 'x' | 'y' | 'z';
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

/**
 * Marks how much each vertex belongs to a leg (1 = not at all, 2 = shin or foot), so Sanji's burning
 * leg stays lit when it is raised in a kick. 0 is left for meshes without the mark.
 */
function markLegVertices(root: THREE.Object3D, nodes: HumanoidRigNodes): void {
  const share = new Map<THREE.Object3D, number>();
  for (const thigh of [nodes.lUpperLeg, nodes.rUpperLeg]) if (thigh) share.set(thigh, 0.3);
  for (const shin of [nodes.lLowerLeg, nodes.rLowerLeg]) shin?.traverse((o) => share.set(o, 1));
  if (!share.size) return;
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    const geo = mesh.geometry;
    if (!mesh.isSkinnedMesh || geo.attributes.aSanjiLeg) return;
    const { skinIndex, skinWeight } = geo.attributes;
    if (!skinIndex || !skinWeight) return;
    const of = mesh.skeleton.bones.map((b) => share.get(b) ?? 0);
    const mark = new Float32Array(skinIndex.count);
    for (let i = 0; i < mark.length; i++) {
      let leg = 0;
      for (let k = 0; k < 4; k++) leg += skinWeight.getComponent(i, k) * (of[skinIndex.getComponent(i, k)] ?? 0);
      mark[i] = 1 + Math.min(1, leg);
    }
    geo.setAttribute('aSanjiLeg', new THREE.BufferAttribute(mark, 1));
  });
}

/**
 * Skin joints win over plain groups: many exports also hold groups called `l_hand_close` or `r_leg`
 * (swappable hand meshes standing at the model's origin). Picked instead of the joint, they left the
 * limb frozen and put its strike effects on the floor.
 */
function findHumanoidNodesFromScene(root: THREE.Object3D, sidedNames = true): HumanoidRigNodes {
  const joints = scanHumanoidNodes(root, true, sidedNames);
  const any = scanHumanoidNodes(root, false, sidedNames);
  for (const key of Object.keys(any) as (keyof HumanoidRigNodes)[]) joints[key] ??= any[key];
  return joints;
}

function scanHumanoidNodes(
  root: THREE.Object3D,
  jointsOnly: boolean,
  sidedNames: boolean
): HumanoidRigNodes {
  const nodes: HumanoidRigNodes = {
    hips: null,
    spine: null,
    chest: null,
    head: null,
    lUpperArm: null,
    rUpperArm: null,
    lLowerArm: null,
    rLowerArm: null,
    lHand: null,
    rHand: null,
    lUpperLeg: null,
    rUpperLeg: null,
    lLowerLeg: null,
    rLowerLeg: null,
    lFoot: null,
    rFoot: null,
  };
  let headFallback: THREE.Object3D | null = null;

  root.traverse((obj) => {
    const isBoneOrJoint = (obj as THREE.Bone).isBone || (!jointsOnly && !(obj as THREE.Mesh).isMesh);
    if (!isBoneOrJoint || !obj.name) return;

    // Blender's `upper_arm.L` arrives here as `upper_armL`
    const raw = (sidedNames ? obj.name.replace(/([a-z])([LR])$/, '$1_$2') : obj.name)
      .toLowerCase()
      .replace(/^mixamorig:?/, '')
      .replace(/^def-/, '')
      .replace(/^bip\d+[\s_]+/, '')
      .replace(/\s+/g, '_');

    // Allow Pre-TS Luffy leg IK joints (`l_leg1_ik_joint`..`l_leg3_ik_joint`) BEFORE generic `_ik` reject
    const isPreTsLegIkJoint = /^[lr]_leg[123]_ik_joint(?:_\d+)?$/.test(raw);
    if (
      !isPreTsLegIkJoint &&
      (/^mch-|^org-|armature/i.test(raw) ||
        /_\d+_\d+$/.test(raw) ||
        (/_(?:02|03)_/.test(raw) && !/^spine_0[23](?:_|$)/.test(raw)) ||
        /(twist|roll|ik\b|_ik|ik_|pole|target|hint|end$|_end\b|nub|thumb|index|middle|ring|pinky|finger|toe|hair|cape|coat|cloak|skirt|cloth|ribbon|scarf|hat|strawhat|weapon|sword|katana|scabbard|sheath|gun|staff|club|kanabo|asura|ashura|wing|tail|fore_sup|supinator|sp_all|_sp_|_ele_|shirt|suso|obi|hagoromo|cort|jacket)/i.test(
          raw
        ))
    ) {
      return;
    }

    // Strip trailing numeric bone indices (e.g. Bandai/Bounty Rush `Body_Pelvis_08`, `Body_Arm_L_15`, `.001`)
    const n = raw.replace(/(?:_\d+|\.\d+)$/, '');

    if (
      n === 'hips' ||
      n === 'pelvis' ||
      n === 'hip' ||
      n === 'hip_joint' ||
      n === 'waist' ||
      n === 'body_pelvis' ||
      n.endsWith('_hips') ||
      n.endsWith('_pelvis')
    ) {
      if (!nodes.hips || (nodes.hips.children.length === 0 && obj.children.length > 0)) {
        nodes.hips = obj;
      }
    } else if (
      !nodes.spine &&
      !(
        (raw === 'spine_02' || raw === 'spine_03') &&
        !/^bip/i.test(obj.name)
      ) &&
      (n === 'spine' ||
        n === 'body_spine' ||
        n === 'body_belly' ||
        n === 'belly' ||
        n === 'spine1_joint' ||
        n === 'torso' ||
        raw === 'spine_01' ||
        n.endsWith('_spine'))
    ) {
      nodes.spine = obj;
    } else if (
      !nodes.chest &&
      (n === 'chest' ||
        n === 'body_chest' ||
        n === 'spine1' ||
        n === 'spine2' ||
        n === 'spine2_joint' ||
        n === 'body_spine1' ||
        n === 'body_spine2' ||
        n === 'upperbody' ||
        n === 'upper_body' ||
        raw === 'spine_02' ||
        raw === 'spine_03' ||
        n.endsWith('_spine1') ||
        n.endsWith('_spine2') ||
        n.includes('chest'))
    ) {
      nodes.chest = obj;
    } else if (
      !nodes.head &&
      !/headtop|headband|headgear/.test(n) &&
      (n === 'head_face' ||
        n === 'head' ||
        n === 'body_head' ||
        n === 'neck_head' ||
        n === 'head.x' ||
        n.endsWith('_head'))
    ) {
      nodes.head = obj;
    } else if (
      !headFallback &&
      (n === 'head_neck' || n === 'neck_joint' || n === 'neck')
    ) {
      headFallback = obj;
    } else if (
      !nodes.lUpperArm &&
      !/forearm|lowerarm|lower_arm|asura|ashura|clavicle|elbow|wrist|hand/.test(n) &&
      (n === 'larm_upper' ||
        n === 'l_shoulder_joint' ||
        (!/shoulder/.test(n) &&
          (/(^|_)(body_)?(upper_?arm|arm)[._]l($|_)/.test(n) ||
            /(^|_)(body_)?l[._](upper_?arm|arm)($|_)/.test(n) ||
            /(^|_)left_?(upper_?arm|arm)($|_)/.test(n))))
    ) {
      nodes.lUpperArm = obj;
    } else if (
      !nodes.rUpperArm &&
      !/forearm|lowerarm|lower_arm|asura|ashura|clavicle|elbow|wrist|hand/.test(n) &&
      (n === 'rarm_upper' ||
        n === 'r_shoulder_joint' ||
        (!/shoulder/.test(n) &&
          (/(^|_)(body_)?(upper_?arm|arm)[._]r($|_)/.test(n) ||
            /(^|_)(body_)?r[._](upper_?arm|arm)($|_)/.test(n) ||
            /(^|_)right_?(upper_?arm|arm)($|_)/.test(n))))
    ) {
      nodes.rUpperArm = obj;
    } else if (
      !nodes.lLowerArm &&
      !/fore_sup|supinator/.test(n) &&
      (n === 'larm_fore' ||
        /(^|_)(body_)?(elbow|forearm|lower_?arm)[._]l($|_)/.test(n) ||
        /(^|_)(body_)?l[._](elbow|forearm|lower_?arm)($|_)/.test(n) ||
        /(^|_)left_?(forearm|lower_?arm|elbow)($|_)/.test(n))
    ) {
      nodes.lLowerArm = obj;
    } else if (
      !nodes.rLowerArm &&
      !/fore_sup|supinator/.test(n) &&
      (n === 'rarm_fore' ||
        /(^|_)(body_)?(elbow|forearm|lower_?arm)[._]r($|_)/.test(n) ||
        /(^|_)(body_)?r[._](elbow|forearm|lower_?arm)($|_)/.test(n) ||
        /(^|_)right_?(forearm|lower_?arm|elbow)($|_)/.test(n))
    ) {
      nodes.rLowerArm = obj;
    } else if (
      !nodes.lHand &&
      (n === 'lhand_palm' ||
        n === 'l_hand_joint' ||
        /(^|_)(body_)?(wrist|hand)[._]l($|_)/.test(n) ||
        /(^|_)(body_)?l[._](wrist|hand)($|_)/.test(n) ||
        /(^|_)left_?(hand|wrist)($|_)/.test(n))
    ) {
      nodes.lHand = obj;
    } else if (
      !nodes.rHand &&
      (n === 'rhand_palm' ||
        n === 'r_hand_joint' ||
        /(^|_)(body_)?(wrist|hand)[._]r($|_)/.test(n) ||
        /(^|_)(body_)?r[._](wrist|hand)($|_)/.test(n) ||
        /(^|_)right_?(hand|wrist)($|_)/.test(n))
    ) {
      nodes.rHand = obj;
    } else if (
      !nodes.lUpperLeg &&
      !/lower_?leg|knee|shin|calf|ankle|foot/.test(n) &&
      (n === 'lleg_thigh' ||
        n === 'l_leg1_ik_joint' ||
        /(^|_)(body_)?(leg|thigh|up_?leg|upper_?leg)[._]l($|_)/.test(n) ||
        /(^|_)(body_)?l[._](leg|thigh|up_?leg|upper_?leg)($|_)/.test(n) ||
        /(^|_)left_?(up_?leg|upper_?leg|thigh)($|_)/.test(n))
    ) {
      nodes.lUpperLeg = obj;
    } else if (
      !nodes.rUpperLeg &&
      !/lower_?leg|knee|shin|calf|ankle|foot/.test(n) &&
      (n === 'rleg_thigh' ||
        n === 'rreg_thigh' ||
        n === 'r_leg1_ik_joint' ||
        /(^|_)(body_)?(leg|thigh|up_?leg|upper_?leg)[._]r($|_)/.test(n) ||
        /(^|_)(body_)?r[._](leg|thigh|up_?leg|upper_?leg)($|_)/.test(n) ||
        /(^|_)right_?(up_?leg|upper_?leg|thigh)($|_)/.test(n))
    ) {
      nodes.rUpperLeg = obj;
    } else if (
      !nodes.lLowerLeg &&
      (n === 'lleg_calf' ||
        n === 'l_leg2_ik_joint' ||
        /(^|_)(body_)?(knee|shin|calf|lower_?leg)[._]l($|_)/.test(n) ||
        /(^|_)(body_)?l[._](knee|shin|calf|lower_?leg)($|_)/.test(n) ||
        /(^|_)left_?(leg|lower_?leg|shin|calf|knee)($|_)/.test(n))
    ) {
      nodes.lLowerLeg = obj;
    } else if (
      !nodes.rLowerLeg &&
      (n === 'rleg_calf' ||
        n === 'rreg_calf' ||
        n === 'r_leg2_ik_joint' ||
        /(^|_)(body_)?(knee|shin|calf|lower_?leg)[._]r($|_)/.test(n) ||
        /(^|_)(body_)?r[._](knee|shin|calf|lower_?leg)($|_)/.test(n) ||
        /(^|_)right_?(leg|lower_?leg|shin|calf|knee)($|_)/.test(n))
    ) {
      nodes.rLowerLeg = obj;
    } else if (
      !nodes.lFoot &&
      (n === 'lfoot_heel' ||
        n === 'l_leg3_ik_joint' ||
        /(^|_)(body_)?(ankle|foot)[._]l($|_)/.test(n) ||
        /(^|_)(body_)?l[._](ankle|foot)($|_)/.test(n) ||
        /(^|_)left_?(foot|ankle)($|_)/.test(n))
    ) {
      nodes.lFoot = obj;
    } else if (
      !nodes.rFoot &&
      (n === 'rfoot_heel' ||
        n === 'r_leg3_ik_joint' ||
        /(^|_)(body_)?(ankle|foot)[._]r($|_)/.test(n) ||
        /(^|_)(body_)?r[._](ankle|foot)($|_)/.test(n) ||
        /(^|_)right_?(foot|ankle)($|_)/.test(n))
    ) {
      nodes.rFoot = obj;
    }
  });

  if (!nodes.head && headFallback && !jointsOnly) {
    nodes.head = headFallback;
  }

  return nodes;
}

function measureClipMaxLegRotationDelta(clip: THREE.AnimationClip | undefined): number {
  if (!clip) return 0;
  let maxDelta = 0;
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.quaternion')) continue;
    const boneName = track.name.slice(0, -'.quaternion'.length);
    if (!/thigh|leg|calf|knee/i.test(boneName)) continue;
    const values = track.values;
    const stride = track.getValueSize();
    if (stride !== 4 || values.length < 8) continue;
    const x0 = values[0];
    const y0 = values[1];
    const z0 = values[2];
    const w0 = values[3];
    for (let i = 4; i + 3 < values.length; i += 4) {
      const dot = Math.abs(
        x0 * values[i] +
          y0 * values[i + 1] +
          z0 * values[i + 2] +
          w0 * values[i + 3]
      );
      const angle = 2 * Math.acos(Math.min(1, dot));
      if (angle > maxDelta) maxDelta = angle;
    }
  }
  return maxDelta;
}

function inferStretchAxis(bone: THREE.Object3D, endChild: THREE.Object3D | null): 'x' | 'y' | 'z' {
  const refChild = endChild && endChild.parent === bone ? endChild : bone.children[0];
  if (!refChild) return 'y';
  const ax = Math.abs(refChild.position.x);
  const ay = Math.abs(refChild.position.y);
  const az = Math.abs(refChild.position.z);
  if (ax >= ay && ax >= az && ax > 1e-4) return 'x';
  if (az > ay && az >= ax && az > 1e-4) return 'z';
  return 'y';
}

function buildBoneRestRecord(
  bone: THREE.Object3D | null,
  endChild: THREE.Object3D | null = null
): BoneRestRecord | null {
  if (!bone) return null;
  const parentContainerQuat = new THREE.Quaternion();
  if (bone.parent) {
    bone.parent.getWorldQuaternion(parentContainerQuat);
  }
  return {
    bone,
    restLocalQuat: bone.quaternion.clone(),
    parentContainerQuat,
    invParentContainerQuat: parentContainerQuat.clone().invert(),
    stretchAxis: inferStretchAxis(bone, endChild),
  };
}

function dampBoneContainerEuler(
  rec: BoneRestRecord | null,
  rx: number,
  ry: number,
  rz: number,
  k: number
): void {
  if (!rec) return;
  _tmpEuler.set(rx, ry, rz, 'XYZ');
  _tmpQuatDelta.setFromEuler(_tmpEuler);
  _tmpQuatTarget
    .copy(rec.invParentContainerQuat)
    .multiply(_tmpQuatDelta)
    .multiply(rec.parentContainerQuat)
    .multiply(rec.restLocalQuat);
  rec.bone.quaternion.slerp(_tmpQuatTarget, k);
}

function applyRecordedLimbStretch(
  limbRec: BoneRestRecord | null,
  endBone: THREE.Object3D | null,
  stretch: number,
  endBoostMult = 0.28
): void {
  if (!limbRec) return;
  const s = THREE.MathUtils.clamp(stretch, 1, 2.85);
  const radial = s > 1.01 ? 1 / Math.pow(s, 0.14) : 1;
  const axis = limbRec.stretchAxis;

  if (axis === 'x') limbRec.bone.scale.set(s, radial, radial);
  else if (axis === 'z') limbRec.bone.scale.set(radial, radial, s);
  else limbRec.bone.scale.set(radial, s, radial);

  if (endBone) {
    if (s > 1.01) {
      const boost = 1 + (s - 1) * endBoostMult;
      if (axis === 'x') endBone.scale.set(boost / s, boost / radial, boost / radial);
      else if (axis === 'z') endBone.scale.set(boost / radial, boost / radial, boost / s);
      else endBone.scale.set(boost / radial, boost / s, boost / radial);
    } else {
      endBone.scale.setScalar(1);
    }
  }
}

/**
 * Auto-detects the model's forward facing direction so every imported `.glb` / `.fbx`
 * cleanly faces `+Z` (matching `Fighter.facingYaw`):
 * 1. For rigged models: uses `(pos(LeftUpperArm) - pos(RightUpperArm)) × +Y` shoulder geometry.
 * 2. For unrigged Tripo Studio exports (`Tripo local exporter`, `tripo_local_*.glb`): rotates
 *    native `+X` forward by `-Math.PI / 2` onto `+Z`.
 * 3. Standard static glTF models already follow glTF `+Z` forward (`0`).
 */
function detectForwardYawCorrection(
  modelRoot: THREE.Object3D,
  nodes: HumanoidRigNodes,
  isTripoGenerator: boolean,
  hasTripoHint: boolean,
  isBlenderRiggedScene = false
): number {
  modelRoot.updateMatrixWorld(true);

  const leftRef = nodes.lUpperArm ?? nodes.lUpperLeg;
  const rightRef = nodes.rUpperArm ?? nodes.rUpperLeg;
  if (leftRef && rightRef) {
    leftRef.getWorldPosition(_tmpVecA);
    rightRef.getWorldPosition(_tmpVecB);
    const rx = _tmpVecA.x - _tmpVecB.x;
    const rz = _tmpVecA.z - _tmpVecB.z;
    const spanSq = rx * rx + rz * rz;
    if (spanSq > 1e-5) {
      // Cross product (rx, 0, rz) x (0, 1, 0) = (-rz, 0, rx) gives forward direction!
      const fx = -rz;
      const fz = rx;
      const rawYaw = Math.atan2(-fx, fz);
      const quarter = Math.PI / 2;
      const snapped = Math.round(rawYaw / quarter) * quarter;
      return Math.abs(rawYaw - snapped) < 0.62 ? snapped : rawYaw;
    }
  }

  if (isTripoGenerator) {
    return -Math.PI / 2;
  }

  if (hasTripoHint && !isBlenderRiggedScene) {
    const rawBox = computeSkinnedWorldBox(modelRoot);
    const sz = rawBox.getSize(_tmpVecA);
    if (sz.z > sz.x * 1.08) {
      return -Math.PI / 2;
    }
  }

  return 0;
}

/**
 * Locks horizontal X/Z root-motion drift on `_rootJoint` / `world_joint` / `RootNode` / `Hips` / `Pelvis`
 * `.position` tracks to frame-0 `(x0, z0)` while preserving vertical `Y` bounce/jump height so meshes
 * never drift away from `container` hitboxes during combos, runs, skills, or dodges!
 */
export function sanitizeClipRootMotionInPlace(
  clip: THREE.AnimationClip
): THREE.AnimationClip {
  let mutated = false;
  const sanitizedTracks = clip.tracks.map((track) => {
    if (!track.name.endsWith('.position') || track.values.length < 6) {
      return track;
    }
    const targetNode = track.name.slice(0, -'.position'.length);
    if (!/_rootjoint|world_joint|rootnode|hips|pelvis/i.test(targetNode)) {
      return track;
    }

    const src = track.values;
    const keyCount = track.times.length;
    const isCubicSpline = keyCount > 0 && src.length === keyCount * 9;

    if (isCubicSpline) {
      const x0 = src[3];
      const z0 = src[5];
      let hasDrift = false;
      for (let k = 0; k < keyCount; k++) {
        const base = k * 9;
        if (
          Math.abs(src[base + 3] - x0) > 1e-5 ||
          Math.abs(src[base + 5] - z0) > 1e-5 ||
          Math.abs(src[base] ) > 1e-5 ||
          Math.abs(src[base + 2]) > 1e-5 ||
          Math.abs(src[base + 6]) > 1e-5 ||
          Math.abs(src[base + 8]) > 1e-5
        ) {
          hasDrift = true;
          break;
        }
      }
      if (!hasDrift) {
        return track;
      }
      mutated = true;
      const lockedValues = Float32Array.from(src);
      for (let k = 0; k < keyCount; k++) {
        const base = k * 9;
        lockedValues[base] = 0;
        lockedValues[base + 2] = 0;
        lockedValues[base + 3] = x0;
        lockedValues[base + 5] = z0;
        lockedValues[base + 6] = 0;
        lockedValues[base + 8] = 0;
      }
      const clonedTrack = track.clone();
      clonedTrack.values = lockedValues;
      const customFactory = (track as unknown as { createInterpolant?: unknown })
        .createInterpolant;
      if (typeof customFactory === 'function') {
        (clonedTrack as unknown as { createInterpolant?: unknown }).createInterpolant =
          customFactory;
      }
      return clonedTrack;
    }

    if (!(track instanceof THREE.VectorKeyframeTrack) && track.getValueSize() !== 3) {
      return track;
    }

    const x0 = src[0];
    const z0 = src[2];
    let hasDrift = false;
    for (let i = 3; i < src.length; i += 3) {
      if (Math.abs(src[i] - x0) > 1e-5 || Math.abs(src[i + 2] - z0) > 1e-5) {
        hasDrift = true;
        break;
      }
    }
    if (!hasDrift) {
      return track;
    }

    mutated = true;
    const lockedValues = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) {
      lockedValues[i] = x0;
      lockedValues[i + 1] = src[i + 1];
      lockedValues[i + 2] = z0;
    }
    return new THREE.VectorKeyframeTrack(
      track.name,
      Float32Array.from(track.times),
      lockedValues,
      track.getInterpolation()
    );
  });

  if (!mutated) {
    return clip;
  }
  return new THREE.AnimationClip(clip.name, clip.duration, sanitizedTracks, clip.blendMode);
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
// Crisp Anime-PBR Material Enhancer (Preserves Tripo & Blender sRGB Albedo!)
// ============================================================================

interface SanjiLegFlameUniforms {
  uSanjiLegFlame: { value: number };
  uSanjiFootY: { value: number };
  uSanjiLegCutoff: { value: number };
  uSanjiTime: { value: number };
}

interface AvatarCostumeBoundsUniforms {
  uAvatarFootY: { value: number };
  uAvatarHeight: { value: number };
}

interface MaterialCostumeUniforms {
  uSkinOverrideMix: { value: number };
  uSkinRole: { value: number };
  uSkinPrimaryCol: { value: THREE.Color };
  uSkinSecondaryCol: { value: THREE.Color };
  uAnimeRimStrength: { value: number };
  uAvatarFootY: { value: number };
  uAvatarHeight: { value: number };
}

const ANIME_COSTUME_FRAGMENT_DECLARATIONS = `
uniform float uAnimeRimStrength;
uniform float uSkinOverrideMix;
uniform float uSkinRole;
uniform vec3 uSkinPrimaryCol;
uniform vec3 uSkinSecondaryCol;
varying float vAvatarNormY;
`;

const ANIME_COSTUME_FRAGMENT_CHUNK = `
#include <emissivemap_fragment>
if (uSkinOverrideMix > 0.001 && uSkinRole > 0.5) {
  vec3 csAlb = diffuseColor.rgb;
  float csGr = csAlb.g / max(csAlb.r, 0.0005);
  float csWarmSkin =
    smoothstep(0.13, 0.22, csAlb.r) *
    smoothstep(0.035, 0.085, csAlb.r - csAlb.b) *
    smoothstep(0.025, 0.065, csAlb.r - csAlb.g) *
    smoothstep(0.91, 0.98, csAlb.g / max(csAlb.b, 0.0005)) *
    smoothstep(0.20, 0.28, csGr) *
    (1.0 - smoothstep(0.82, 0.90, csGr));

  float csGarmentMask = 1.0;
  vec3 csTargetCol = uSkinPrimaryCol;
  float csBlendWeight = 0.82;

  if (uSkinRole < 1.5) {
    csTargetCol = uSkinPrimaryCol;
    csBlendWeight = 0.84;
  } else if (uSkinRole < 2.5) {
    csTargetCol = uSkinSecondaryCol;
    csBlendWeight = 0.80;
  } else if (uSkinRole < 3.5) {
    csGarmentMask = 1.0 - csWarmSkin;
    csTargetCol = mix(uSkinSecondaryCol, uSkinPrimaryCol, smoothstep(0.40, 0.48, vAvatarNormY));
    csBlendWeight = 0.84;
  } else {
    float csHeadCrownProtect = smoothstep(0.71, 0.77, vAvatarNormY);
    csGarmentMask = (1.0 - csHeadCrownProtect) * (1.0 - csWarmSkin);
    csTargetCol = mix(uSkinSecondaryCol, uSkinPrimaryCol, smoothstep(0.40, 0.48, vAvatarNormY));
    csBlendWeight = 0.84;
  }

  float csFinalMix = clamp(csGarmentMask * csBlendWeight * uSkinOverrideMix, 0.0, 0.92);
  if (csFinalMix > 0.005) {
    float csLum = dot(csAlb, vec3(0.299, 0.587, 0.114));
    float csPerceptLum = sqrt(clamp(csLum, 0.0, 1.0));
    float csFoldDetail = mix(0.64, 1.18, smoothstep(0.03, 0.88, csPerceptLum));
    vec3 csDyed = clamp(csTargetCol * csFoldDetail, 0.0, 1.0);
    diffuseColor.rgb = mix(csAlb, csDyed, csFinalMix);
    totalEmissiveRadiance = mix(totalEmissiveRadiance, csDyed * 0.22, csFinalMix);
  }
}
`;

const ORIG_GOLD_MAT_RE =
  /(?:gold|trim|crown|buckle|medallion|gilded|brass|ornament|epaulet|brooch|filigree|ring_gold|bootgold|beltgold|uppertrim|skirttrim|pauldrontrim)/i;
const ORIG_GLOW_MAT_RE =
  /(?:glow|aura|visor|energy|flame|lightning|plasma|core|rune|eye_glow|laser|beam|crystal|gem|orb|beltglow|upperglow)/i;
const ORIG_BLADE_MAT_RE =
  /(?:blade|steel|iron|metal|chrome|silver|katana|spear|halberd|lance|trident|cannon|mech|armor_plate)/i;
const ORIG_SKIN_MAT_RE =
  /(?:skin|face|body_skin|neck|hand|arm_skin|torso_skin|headface|animeface)/i;
const ORIG_HAIR_MAT_RE =
  /(?:hair|mane|brow|beard|mustache|fur|plume|animehair)/i;

const ANIME_ORIG_CEL_SHADE_GLSL = `
  if (uOrigCelMode > 0.5) {
    float origLum = max(dot(outgoingLight, vec3(0.299, 0.587, 0.114)), 0.0001);
    vec3 origBaseHue = outgoingLight / origLum;
    float origShadowBand = smoothstep(0.15, 0.24, origLum);
    float origHighBand = smoothstep(0.55, 0.67, origLum);
    float origCelLum = mix(0.46, 0.96, origShadowBand) + origHighBand * 0.26;
    vec3 origShadowTint = (abs(uOrigMatRole - 3.0) < 0.5)
      ? vec3(0.93, 0.58, 0.52)
      : (abs(uOrigMatRole - 1.0) < 0.5)
        ? vec3(0.86, 0.56, 0.16)
        : vec3(0.48, 0.52, 0.78);
    vec3 origShaded = mix(origBaseHue * origShadowTint * 0.72, origBaseHue, origShadowBand) *
      (origCelLum * min(origLum * 1.45 + 0.22, 1.34));
    vec3 origHalf = normalize(anmView + normalize(vec3(0.38, 0.78, 0.50)));
    float origSpec = clamp(dot(normal, origHalf), 0.0, 1.0);
    if (abs(uOrigMatRole - 1.0) < 0.5) {
      float goldBand = smoothstep(0.73, 0.80, origSpec);
      float goldSpark = smoothstep(0.91, 0.96, origSpec);
      origShaded = origShaded * vec3(1.12, 1.03, 0.86) +
        vec3(1.0, 0.86, 0.42) * goldBand * 0.44 +
        vec3(1.0, 0.97, 0.82) * goldSpark * 0.56;
    } else if (abs(uOrigMatRole - 2.0) < 0.5) {
      float steelBand = smoothstep(0.81, 0.88, origSpec);
      origShaded += mix(vec3(0.82, 0.90, 1.0), uAnimeRimColor, 0.35) * steelBand * 0.44;
    } else if (abs(uOrigMatRole - 4.0) < 0.5) {
      float hairHalo = smoothstep(0.69, 0.77, origSpec) * (1.0 - smoothstep(0.88, 0.94, origSpec));
      origShaded += (origBaseHue * 0.45 + vec3(0.35, 0.36, 0.44)) * hairHalo * 0.34;
    }
    if (abs(uOrigMatRole - 5.0) > 0.5) {
      outgoingLight = mix(outgoingLight, origShaded, 0.82);
    }
  } else {
    outgoingLight = mix(outgoingLight, floor(outgoingLight * 3.5 + 0.35) / 3.5, 0.28);
  }
`;

function upgradeModelMaterialsToAnimePbr(
  root: THREE.Object3D,
  rimHex: string,
  faceIndent: FaceIndentUniforms,
  gear2HeatUniform?: { value: number },
  sanjiLegFlame?: SanjiLegFlameUniforms,
  avatarBounds?: AvatarCostumeBoundsUniforms
): THREE.Material[] {
  const createdMaterials: THREE.Material[] = [];
  const isOrigEdition = isOriginalHeroEdition();
  const rimColor = new THREE.Color(rimHex);
  const baseRimColor = rimColor.clone();
  const resolvedBounds: AvatarCostumeBoundsUniforms = avatarBounds ?? {
    uAvatarFootY: { value: 0 },
    uAvatarHeight: { value: 3.2 },
  };
  // Share compiled GLSL WebGLProgram across all submeshes/heroes of the same shader variant
  // (per-material uniforms like uAnimeRimColor, uSkinPrimaryCol, uSkinRole still upload per material!)
  const rimCacheTag = `${isOrigEdition ? 'origcel_' : ''}${
    gear2HeatUniform ? 'luffy_g2dyn' : sanjiLegFlame ? 'sanji_legdyn' : 'std'
  }`;

  root.updateMatrixWorld(true);
  const rootBox = new THREE.Box3();
  const meshGeomBounds = new Map<THREE.Mesh, THREE.Box3>();
  let totalPrimitiveCount = 0;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    totalPrimitiveCount += Math.max(1, mats.length);
    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
      const worldMeshBox = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      meshGeomBounds.set(mesh, worldMeshBox);
      rootBox.union(worldMeshBox);
    }
  });

  const rootMinY = rootBox.isEmpty() ? 0 : rootBox.min.y;
  const rootHeight = rootBox.isEmpty() ? 1 : Math.max(1e-5, rootBox.max.y - rootBox.min.y);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) {
      obj.frustumCulled = false;
      return;
    }

    const isSkinned = Boolean((mesh as THREE.SkinnedMesh).isSkinnedMesh);
    const mBox = meshGeomBounds.get(mesh);
    // Safely enable frustum culling on non-skinned meshes with valid geometry bounds;
    // keep SkinnedMesh uncullable so stretched/animated limbs never pop out near frustum edges.
    if (!isSkinned && mBox && !mBox.isEmpty() && mesh.geometry) {
      if (!mesh.geometry.boundingSphere) {
        mesh.geometry.computeBoundingSphere();
      }
      mesh.frustumCulled = Boolean(mesh.geometry.boundingSphere);
    } else {
      mesh.frustumCulled = false;
    }

    const meshMinRelY = mBox ? (mBox.min.y - rootMinY) / rootHeight : 0;
    const meshSpanRatioX = mBox ? (mBox.max.x - mBox.min.x) / rootHeight : 1;
    const meshDiagRatio = mBox
      ? Math.hypot(
          mBox.max.x - mBox.min.x,
          mBox.max.y - mBox.min.y,
          mBox.max.z - mBox.min.z
        ) / rootHeight
      : 1;
    const gltfMeshName = String(mesh.userData?.__gltfMeshName ?? '');
    const meshFullName = `${mesh.name || ''} ${gltfMeshName}`.toLowerCase();

    let allTranslucentOrEmissiveVfx = true;
    const isOutlineMesh = /outline/i.test(meshFullName);
    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = srcMats.map((src) => {
      const std = src as THREE.MeshStandardMaterial & THREE.MeshPhongMaterial;
      const matNameLower = (std.name || '').toLowerCase();

      // Preserve Blender 4.2 inverted-hull `*Outline*` manga ink shells as crisp unlit FrontSide MeshBasicMaterial!
      if (isOutlineMesh || /outline/i.test(matNameLower) || std.side === THREE.BackSide) {
        const inkColor = std.color ? std.color.clone() : new THREE.Color(0x140f24);
        if (inkColor.r + inkColor.g + inkColor.b > 1.35) {
          inkColor.setHex(0x140f24);
        }
        const outlineMat = new THREE.MeshBasicMaterial({
          name: std.name || 'AnimeMangaOutline',
          color: inkColor,
          side: THREE.FrontSide,
          depthWrite: true,
          transparent: false,
        });
        createdMaterials.push(outlineMat);
        return outlineMat;
      }

      normalizeTextureAnisotropy(std.map, true);
      normalizeTextureAnisotropy(std.emissiveMap, true);
      normalizeTextureAnisotropy(std.normalMap, false);
      normalizeTextureAnisotropy(std.roughnessMap, false);
      normalizeTextureAnisotropy(std.metalnessMap, false);
      normalizeTextureAnisotropy(std.aoMap, false);

      const hasBaseMap = Boolean(std.map);
      const hasAuthoredEmissive =
        Boolean(std.emissiveMap) ||
        (Boolean(std.emissive) &&
          (std.emissive.r > 0.01 || std.emissive.g > 0.01 || std.emissive.b > 0.01));

      const baseColor = std.color ? std.color.clone() : new THREE.Color(0xffffff);
      // Keep textured Tripo/Blender/Bounty-Rush baseColor crisp & bright without washing out or darkening
      if (
        hasBaseMap &&
        baseColor.r > 0.78 &&
        baseColor.g > 0.78 &&
        baseColor.b > 0.78
      ) {
        baseColor.setHex(0xffffff);
      }

      const rawAlphaMode = (std.userData as { alphaMode?: string } | undefined)?.alphaMode;
      const srcOpacity = std.opacity ?? 1;
      // Alpha-cutout `MASK` avoids WebGL SkinnedMesh transparent z-fighting on anime eyes, brows, hair bangs, & coat fringes!
      // Only preserve true alpha-blended translucency for untextured glass/visors (`opacity < 0.92 && !std.map`).
      const keepPureTranslucent =
        Boolean(std.transparent) && srcOpacity < 0.92 && !hasBaseMap;
      const usesAlphaCutout =
        !keepPureTranslucent &&
        (Boolean(std.transparent) || rawAlphaMode === 'MASK' || (std.alphaTest ?? 0) > 0);
      const resolvedTransparent = keepPureTranslucent;
      const resolvedAlphaTest = usesAlphaCutout ? Math.max(std.alphaTest || 0, 0.32) : 0;

      if (
        !resolvedTransparent &&
        !NON_SILHOUETTE_SHADOW_EXCLUDE_RE.test(matNameLower)
      ) {
        allTranslucentOrEmissiveVfx = false;
      }

      const matCombined = `${meshFullName} ${matNameLower}`;
      const isOrigGold =
        isOrigEdition && (ORIG_GOLD_MAT_RE.test(matCombined) || (std.metalness ?? 0) >= 0.72);
      const isOrigGlow =
        isOrigEdition &&
        (ORIG_GLOW_MAT_RE.test(matCombined) ||
          (hasAuthoredEmissive && (std.emissiveIntensity ?? 0) >= 1.1));
      const isOrigBlade =
        isOrigEdition && !isOrigGold && !isOrigGlow && ORIG_BLADE_MAT_RE.test(matCombined);
      const isOrigSkin = isOrigEdition && ORIG_SKIN_MAT_RE.test(matCombined);
      const isOrigHair = isOrigEdition && ORIG_HAIR_MAT_RE.test(matCombined);
      const origMatRole = isOrigGold
        ? 1.0
        : isOrigBlade
          ? 2.0
          : isOrigSkin
            ? 3.0
            : isOrigHair
              ? 4.0
              : isOrigGlow
                ? 5.0
                : 0.0;

      const pbrMat = new THREE.MeshStandardMaterial({
        name: std.name,
        color: baseColor,
        map: std.map ?? null,
        alphaMap: std.alphaMap ?? null,
        normalMap: std.normalMap ?? null,
        roughnessMap: std.roughnessMap ?? null,
        metalnessMap: std.metalnessMap ?? null,
        aoMap: std.aoMap ?? null,
        aoMapIntensity: std.aoMapIntensity ?? 0.55,
        roughness: isOrigEdition
          ? isOrigGold
            ? 0.23
            : isOrigBlade
              ? 0.28
              : isOrigGlow
                ? 0.2
                : isOrigHair
                  ? 0.44
                  : isOrigSkin
                    ? 0.62
                    : 0.66
          : 0.78,
        metalness: isOrigEdition ? (isOrigGold ? 0.84 : isOrigBlade ? 0.72 : 0.06) : 0.02,
        envMapIntensity: isOrigEdition ? (isOrigGold ? 1.45 : isOrigBlade ? 1.25 : 0.75) : 0.55,
        emissive: isOrigEdition
          ? isOrigGlow
            ? hasAuthoredEmissive
              ? std.emissive.clone()
              : rimColor.clone()
            : isOrigGold
              ? new THREE.Color(0xd99b26)
              : hasBaseMap
                ? new THREE.Color(0xffffff)
                : baseColor.clone()
          : hasAuthoredEmissive
            ? std.emissive.clone()
            : hasBaseMap
              ? new THREE.Color(0xffffff)
              : baseColor.clone(),
        emissiveMap: std.emissiveMap ?? std.map ?? null,
        emissiveIntensity: isOrigEdition
          ? isOrigGlow
            ? Math.max(std.emissiveIntensity ?? 1.85, 1.65)
            : isOrigGold
              ? 0.14
              : 0.05
          : hasAuthoredEmissive
            ? Math.max(std.emissiveIntensity ?? 0.35, 0.2)
            : 0.2,
        transparent: resolvedTransparent,
        depthWrite: !resolvedTransparent,
        opacity: srcOpacity,
        alphaTest: resolvedAlphaTest,
        side: hasBaseMap ? THREE.DoubleSide : std.side ?? THREE.FrontSide,
        vertexColors: Boolean(std.vertexColors),
      });

      const costumeUniforms: MaterialCostumeUniforms = {
        uSkinOverrideMix: { value: 0 },
        uSkinRole: { value: 0 },
        uSkinPrimaryCol: { value: new THREE.Color(0xffffff) },
        uSkinSecondaryCol: { value: new THREE.Color(0xffffff) },
        uAnimeRimStrength: {
          value: isOrigEdition ? (isOrigGlow ? 0.65 : isOrigGold ? 0.46 : 0.42) : 0.22,
        },
        uAvatarFootY: resolvedBounds.uAvatarFootY,
        uAvatarHeight: resolvedBounds.uAvatarHeight,
      };

      // Inject crisp Bandai-style anime cel-step diffuse quantization + GPU canon costume recoloring + Fresnel rim light + Gear 2 vascular flush + Luffy Gear 5 Face-Indent
      pbrMat.onBeforeCompile = (shader) => {
        shader.uniforms.uAnimeRimColor = { value: rimColor };
        shader.uniforms.uAnimeRimStrength = costumeUniforms.uAnimeRimStrength;
        shader.uniforms.uOrigCelMode = { value: isOrigEdition ? 1.0 : 0.0 };
        shader.uniforms.uOrigMatRole = { value: origMatRole };
        shader.uniforms.uSkinOverrideMix = costumeUniforms.uSkinOverrideMix;
        shader.uniforms.uSkinRole = costumeUniforms.uSkinRole;
        shader.uniforms.uSkinPrimaryCol = costumeUniforms.uSkinPrimaryCol;
        shader.uniforms.uSkinSecondaryCol = costumeUniforms.uSkinSecondaryCol;
        shader.uniforms.uAvatarFootY = costumeUniforms.uAvatarFootY;
        shader.uniforms.uAvatarHeight = costumeUniforms.uAvatarHeight;

        if (sanjiLegFlame) {
          shader.uniforms.uSanjiLegFlame = sanjiLegFlame.uSanjiLegFlame;
          shader.uniforms.uSanjiFootY = sanjiLegFlame.uSanjiFootY;
          shader.uniforms.uSanjiLegCutoff = sanjiLegFlame.uSanjiLegCutoff;
          shader.uniforms.uSanjiTime = sanjiLegFlame.uSanjiTime;
          shader.vertexShader =
            `uniform float uAvatarFootY;\nuniform float uAvatarHeight;\nuniform float uSanjiFootY;\nattribute float aSanjiLeg;\nvarying float vAvatarNormY;\nvarying float vSanjiRelY;\nvarying float vSanjiLeg;\n` +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
              #include <project_vertex>
              vec4 sanjiWp = modelMatrix * vec4(transformed, 1.0);
              vSanjiRelY = sanjiWp.y - uSanjiFootY;
              vSanjiLeg = aSanjiLeg;
              vAvatarNormY = clamp((sanjiWp.y - uAvatarFootY) / max(0.5, uAvatarHeight), 0.0, 1.25);
              `
            );
        } else {
          shader.vertexShader =
            `uniform float uAvatarFootY;\nuniform float uAvatarHeight;\nvarying float vAvatarNormY;\n` +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
              #include <project_vertex>
              vec4 avCostumeWp = modelMatrix * vec4(transformed, 1.0);
              vAvatarNormY = clamp((avCostumeWp.y - uAvatarFootY) / max(0.5, uAvatarHeight), 0.0, 1.25);
              `
            );
        }

        if (gear2HeatUniform) {
          shader.uniforms.uGear2Heat = gear2HeatUniform;
          shader.fragmentShader =
            `uniform vec3 uAnimeRimColor;\nuniform float uOrigCelMode;\nuniform float uOrigMatRole;\nuniform float uGear2Heat;\n${ANIME_COSTUME_FRAGMENT_DECLARATIONS}` +
            shader.fragmentShader
              .replace('#include <emissivemap_fragment>', ANIME_COSTUME_FRAGMENT_CHUNK)
              .replace(
                '#include <opaque_fragment>',
                `
                vec3 anmView = normalize(vViewPosition);
                float anmRim = pow(1.0 - clamp(abs(dot(normal, anmView)), 0.0, 1.0), 3.3);
                ${ANIME_ORIG_CEL_SHADE_GLSL}
                float g2Heat = clamp(uGear2Heat, 0.0, 1.0);
                if (g2Heat > 0.01) {
                  float albedoSkinMask =
                    smoothstep(0.06, 0.22, diffuseColor.r - diffuseColor.b) *
                    smoothstep(0.16, 0.42, diffuseColor.r) *
                    smoothstep(0.06, 0.18, diffuseColor.g) *
                    smoothstep(0.04, 0.12, diffuseColor.b) *
                    (1.0 - smoothstep(0.68, 0.94, diffuseColor.b));
                  float litSkinMask =
                    smoothstep(0.10, 0.32, outgoingLight.r - outgoingLight.b) *
                    smoothstep(0.20, 0.55, outgoingLight.r) *
                    (1.0 - smoothstep(0.75, 0.98, outgoingLight.b));
                  float skinMask = max(albedoSkinMask, litSkinMask * 0.72);
                  vec3 g2CrimsonPink = vec3(0.96, 0.105, 0.145);
                  vec3 g2RoseCore = vec3(1.0, 0.16, 0.22);
                  float g2Lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
                  vec3 g2Flushed = mix(
                    outgoingLight * vec3(1.22, 0.48, 0.56),
                    g2CrimsonPink * max(0.45, g2Lum * 1.18),
                    0.64
                  );
                  outgoingLight = mix(outgoingLight, g2Flushed, skinMask * g2Heat);
                  float g2WetRim = pow(1.0 - clamp(abs(dot(normal, anmView)), 0.0, 1.0), 2.4);
                  outgoingLight += mix(uAnimeRimColor, g2RoseCore, g2Heat) * g2WetRim * (0.14 + 0.54 * skinMask) * g2Heat;
                  outgoingLight += uAnimeRimColor * anmRim * uAnimeRimStrength * (1.0 - g2Heat);
                } else {
                  outgoingLight += uAnimeRimColor * anmRim * uAnimeRimStrength;
                }
                #include <opaque_fragment>
                `
              );
        } else if (sanjiLegFlame) {
          shader.fragmentShader =
            `uniform vec3 uAnimeRimColor;\nuniform float uOrigCelMode;\nuniform float uOrigMatRole;\nuniform float uSanjiLegFlame;\nuniform float uSanjiLegCutoff;\nuniform float uSanjiTime;\nvarying float vSanjiRelY;\nvarying float vSanjiLeg;\n${ANIME_COSTUME_FRAGMENT_DECLARATIONS}` +
            shader.fragmentShader
              .replace('#include <emissivemap_fragment>', ANIME_COSTUME_FRAGMENT_CHUNK)
              .replace(
                '#include <opaque_fragment>',
                `
                vec3 anmView = normalize(vViewPosition);
                float anmRim = pow(1.0 - clamp(abs(dot(normal, anmView)), 0.0, 1.0), 3.3);
                ${ANIME_ORIG_CEL_SHADE_GLSL}
                float sFlame = clamp(uSanjiLegFlame, 0.0, 2.0);
                if (sFlame > 0.01) {
                  float legHeightMask = vSanjiLeg > 0.5
                    ? smoothstep(0.04, 0.92, vSanjiLeg - 1.0)
                    : (1.0 - smoothstep(uSanjiLegCutoff * 0.56, uSanjiLegCutoff, vSanjiRelY)) * smoothstep(-0.25, 0.02, vSanjiRelY);
                  if (legHeightMask > 0.005) {
                    float flameWave = 0.72 + 0.28 * sin(vSanjiRelY * 18.0 - uSanjiTime * 14.0);
                    float plasmaWave = 0.80 + 0.20 * sin(vSanjiRelY * 28.0 - uSanjiTime * 22.0);
                    float legFresnel = pow(1.0 - clamp(abs(dot(normal, anmView)), 0.0, 1.0), 1.85);
                    float ifritMix = smoothstep(1.08, 1.75, sFlame);
                    float tierAmp = clamp(sFlame, 0.0, 1.0) * (1.0 + ifritMix * 0.34);
                    vec3 diableCol = mix(vec3(1.0, 0.26, 0.02), vec3(1.0, 0.74, 0.14), legFresnel * 0.65 + 0.24);
                    vec3 ifritCol = mix(vec3(0.0, 0.898, 1.0), vec3(0.86, 0.99, 1.0), legFresnel * 0.70 + 0.22);
                    vec3 legGlow = mix(diableCol, ifritCol, ifritMix);
                    float activeWave = mix(flameWave, plasmaWave, ifritMix);
                    float glowStrength = legHeightMask * tierAmp * activeWave;
                    outgoingLight = mix(outgoingLight, outgoingLight * 0.50 + legGlow * 1.22, clamp(glowStrength * 0.72, 0.0, 0.86));
                    outgoingLight += legGlow * (0.32 + legFresnel * 0.96) * glowStrength;
                  }
                }
                outgoingLight += uAnimeRimColor * anmRim * uAnimeRimStrength;
                #include <opaque_fragment>
                `
              );
        } else {
          shader.fragmentShader =
            `uniform vec3 uAnimeRimColor;\nuniform float uOrigCelMode;\nuniform float uOrigMatRole;\n${ANIME_COSTUME_FRAGMENT_DECLARATIONS}` +
            shader.fragmentShader
              .replace('#include <emissivemap_fragment>', ANIME_COSTUME_FRAGMENT_CHUNK)
              .replace(
                '#include <opaque_fragment>',
                `
                vec3 anmView = normalize(vViewPosition);
                float anmRim = pow(1.0 - clamp(abs(dot(normal, anmView)), 0.0, 1.0), 3.3);
                ${ANIME_ORIG_CEL_SHADE_GLSL}
                outgoingLight += uAnimeRimColor * anmRim * uAnimeRimStrength;
                #include <opaque_fragment>
                `
              );
        }
      };
      injectFaceIndentShader(pbrMat, faceIndent, `glb_cel_v9_${rimCacheTag}`);
      pbrMat.userData.__animeBaseColors = {
        baseColor: pbrMat.color.clone(),
        baseEmissive: pbrMat.emissive.clone(),
        baseEmissiveIntensity: pbrMat.emissiveIntensity,
        meshName: meshFullName,
        meshMinRelY,
        meshSpanRatioX,
        totalPrimitiveCount,
        costumeUniforms,
        rimColorRef: rimColor,
        baseRimColor,
        origMatRole,
      };
      createdMaterials.push(pbrMat);
      return pbrMat;
    });

    // Keep crisp silhouette shadows on character body/coat/hair/weapons while skipping tiny detail & VFX/emissive submeshes
    const skipShadow =
      totalPrimitiveCount > 2 &&
      (allTranslucentOrEmissiveVfx ||
        meshDiagRatio < 0.08 ||
        NON_SILHOUETTE_SHADOW_EXCLUDE_RE.test(meshFullName));
    mesh.castShadow = !skipShadow;
    mesh.receiveShadow = false;

    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });

  return createdMaterials;
}

type SkinGarmentShaderRole = 0 | 1 | 2 | 3 | 4;

interface TrackedSkinMaterialSnapshot {
  material: THREE.Material & {
    color?: THREE.Color;
    emissive?: THREE.Color;
    emissiveIntensity?: number;
    map?: THREE.Texture | null;
  };
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  role: SkinGarmentShaderRole;
  meshSpanVolume: number;
  costumeUniforms?: MaterialCostumeUniforms;
  rimColorRef?: THREE.Color;
  baseRimColor?: THREE.Color;
}

const STRICT_ANATOMY_OR_WEAPON_RE =
  /(?:^|[_\-\s.])(face|normal_face|face_normal|face_nomal|headface|head_face|eye|eyeball|eyebrow|eyelash|lashes|iris|pupil|sclera|brow|eye_bandages|eyebandages|blindfold|bitmat|eye_wrap|eyewrap|horn_bandage|hornbandage|mouth|mouthandstubble|lip|teeth|fangedteeth|fangs|tongue|tonguepink|stubble|beard|mustache|hair|magentahair|magentapinkhair|afro|trans_hair|l_hand|r_hand|hand_close|hand_hold|hand_fist|skin|tannedskin|torsomuscle|musculararms|tattoo|jotuntattoos|scar|weapon|weopen|blade|sheath|spear|kanabo|ragnir|ragniriron|ragnirgripwood|ragnirrunes|napoleon|qiang|cigarette|lava|magma|fire|flame|lightning|mask|visor|visorglow|horns|jotunhorns|claws|razortalons|scales|obsidianscales|nidhoggr|dragon|wing|wings|tail)(?:$|[_\-\s.0-9])/i;

const PRIMARY_GARMENT_NAME_RE =
  /(?:^|[_\-\s.])(coat|cape|cloak|pifeng|royalpurplecloak|pleatedwarkilt|purplewarkilt|jacket|shirt|shirts|vest|skybluevest|suit|dress|kimono|robe|yukata|kilt|overall|mustardoveralls|wear|garment|uniform|hood|royalblue|cobaltarmor|crimsonred)(?:$|[_\-\s.0-9])/i;

const SECONDARY_GARMENT_NAME_RE =
  /(?:^|[_\-\s.])(pant|pants|trouser|vikingtrousers|short|shorts|skirt|sarong|pinksarong|sarongwrap|sarongknot|sarongtie|sash|waist_cloth|belt|beltandbaldric|baldric|hat|safarihatwhite|hatbandbrown|bandana|black_bandana|helm|crown|darkironhelm|fur|wolffurmantle|creamwolffur|blackfur|charcoalfur|scarf|glove|wristband|blackwristband|bracer|spikedbracers|leather|studdedblackleather|boot|boots|brownboots|blackwarboots|bootlaces|shoe|shoes|l_shoes|r_shoes|shoe01|shoe02|domshoes|l_domshoes|r_domshoes|trim|goldtrim|scarlettrim|norsegold|goldbuckle|medal|watch|bag|pouch|bluepouch|strap|whitestraps|glass|sunglass|sunglassframe|sunglasslens|goggle|goggles|parts|met|seastoneshackles|crisscrossbandage|bandageseam|secondary)(?:$|[_\-\s.0-9])/i;

const MIXED_BODY_NAME_RE =
  /(?:^|[_\-\s.])(body|geo_body|ura|leg|l_leg|r_leg|l_arm|r_arm|l_arms|r_arms|l_ele_arm|r_ele_arm|foot|l_forearm|r_forearm|l_upper_arm|r_upper_arm)(?:$|[_\-\s.0-9])/i;

function isWarmSkinLinearRgb(r: number, g: number, b: number): boolean {
  const gr = g / Math.max(r, 1e-4);
  return (
    r > 0.15 &&
    g >= b * 0.94 &&
    gr >= 0.24 &&
    gr <= 0.86 &&
    r - b > 0.055 &&
    r - g > 0.04
  );
}

function classifyMaterialGarmentRole(
  rawCombinedName: string,
  totalPrimitives: number,
  meshMinRelY: number,
  meshSpanRatioX: number,
  hasTextureMap: boolean,
  baseColor: THREE.Color
): SkinGarmentShaderRole {
  if (totalPrimitives <= 1) {
    return 4;
  }
  // Strip Bandai `pl_<hero>_<code>` prefixes (e.g. `pl_luffy_topw01`, `pl_shanks_hand01`)
  // so internal model codes never false-match `top` or `hand`.
  const cleaned = rawCombinedName.replace(/\bpl_[a-z0-9]+_[a-z0-9]+\b/gi, ' ');
  if (cleaned.includes('luojieshizhuang_body')) {
    return 4;
  }
  if (STRICT_ANATOMY_OR_WEAPON_RE.test(cleaned)) {
    return 0;
  }
  if (PRIMARY_GARMENT_NAME_RE.test(cleaned)) {
    return 1;
  }
  if (SECONDARY_GARMENT_NAME_RE.test(cleaned)) {
    return 2;
  }
  if (!hasTextureMap && isWarmSkinLinearRgb(baseColor.r, baseColor.g, baseColor.b)) {
    return 0;
  }
  if (meshMinRelY > 0.72 && meshSpanRatioX < 0.48) {
    return 0;
  }
  if (MIXED_BODY_NAME_RE.test(cleaned)) {
    return 3;
  }
  return 4;
}

function createSkinVisualOverrideApplier(
  root: THREE.Object3D,
  avatarBounds?: AvatarCostumeBoundsUniforms,
  containerRef?: THREE.Object3D,
  preserveBeastColors = false
): (override: SkinVisualOverride | null) => void {
  const snapshots: TrackedSkinMaterialSnapshot[] = [];
  const seen = new Set<THREE.Material>();
  const rimRefs = new Map<THREE.Color, THREE.Color>();

  let fallbackPrimCount = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    fallbackPrimCount += Math.max(1, mats.length);
  });

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const std = mat as THREE.Material & {
        color?: THREE.Color;
        emissive?: THREE.Color;
        emissiveIntensity?: number;
        map?: THREE.Texture | null;
      };
      const cached = (mat.userData?.__animeBaseColors ?? null) as {
        baseColor: THREE.Color;
        baseEmissive: THREE.Color;
        baseEmissiveIntensity: number;
        meshName: string;
        meshMinRelY?: number;
        meshSpanRatioX?: number;
        totalPrimitiveCount?: number;
        costumeUniforms?: MaterialCostumeUniforms;
        rimColorRef?: THREE.Color;
        baseRimColor?: THREE.Color;
      } | null;

      if (cached?.rimColorRef && cached?.baseRimColor) {
        rimRefs.set(cached.rimColorRef, cached.baseRimColor);
      }

      const baseColor = cached
        ? cached.baseColor.clone()
        : std.color
          ? std.color.clone()
          : new THREE.Color(0xffffff);
      const baseEmissive = cached
        ? cached.baseEmissive.clone()
        : std.emissive
          ? std.emissive.clone()
          : new THREE.Color(0x000000);
      const baseEmissiveIntensity = cached
        ? cached.baseEmissiveIntensity
        : typeof std.emissiveIntensity === 'number'
          ? std.emissiveIntensity
          : 0;

      const gltfSemantic = String(mesh.userData?.__gltfMeshName ?? '');
      const combinedName = `${mat.name || ''} ${cached?.meshName ?? mesh.name ?? ''} ${gltfSemantic}`.toLowerCase();
      const totalPrims = cached?.totalPrimitiveCount ?? fallbackPrimCount;
      const meshMinRelY = cached?.meshMinRelY ?? 0;
      const meshSpanRatioX = cached?.meshSpanRatioX ?? 1;

      const role = classifyMaterialGarmentRole(
        combinedName,
        totalPrims,
        meshMinRelY,
        meshSpanRatioX,
        Boolean(std.map),
        baseColor
      );

      if (cached?.costumeUniforms) {
        cached.costumeUniforms.uSkinRole.value = role;
      }

      snapshots.push({
        material: std,
        baseColor,
        baseEmissive,
        baseEmissiveIntensity,
        role,
        meshSpanVolume: (1 - meshMinRelY) * Math.max(0.1, meshSpanRatioX),
        costumeUniforms: cached?.costumeUniforms,
        rimColorRef: cached?.rimColorRef,
        baseRimColor: cached?.baseRimColor,
      });
    }
  });

  // Guarantee 100% of models have at least one active garment snapshot even on exotic custom meshes
  if (snapshots.length > 0 && snapshots.every((s) => s.role === 0)) {
    let bestSnap = snapshots[0];
    for (const s of snapshots) {
      if (s.meshSpanVolume > bestSnap.meshSpanVolume) {
        bestSnap = s;
      }
    }
    bestSnap.role = 4;
    if (bestSnap.costumeUniforms) {
      bestSnap.costumeUniforms.uSkinRole.value = 4;
    }
  }

  const tmpPrimary = new THREE.Color();
  const tmpSecondary = new THREE.Color();
  const tmpAccent = new THREE.Color();

  return (override: SkinVisualOverride | null) => {
    if (avatarBounds && containerRef) {
      containerRef.updateMatrixWorld(true);
      containerRef.getWorldPosition(_tmpVecA);
      avatarBounds.uAvatarFootY.value = _tmpVecA.y;
    }

    if (!override || preserveBeastColors) {
      for (const [rimRef, baseRim] of rimRefs) {
        rimRef.copy(baseRim);
      }
      for (const snap of snapshots) {
        if (snap.costumeUniforms) {
          snap.costumeUniforms.uSkinOverrideMix.value = 0;
          snap.costumeUniforms.uAnimeRimStrength.value = 0.22;
        }
        if (snap.material.color) {
          snap.material.color.copy(snap.baseColor);
        }
        if (snap.material.emissive) {
          snap.material.emissive.copy(snap.baseEmissive);
        }
        if (typeof snap.material.emissiveIntensity === 'number') {
          snap.material.emissiveIntensity = snap.baseEmissiveIntensity;
        }
      }
      return;
    }

    const primaryHex =
      override.outfitPrimaryHex ?? override.outfitSecondaryHex ?? override.accentHex ?? 0xffffff;
    const secondaryHex =
      override.outfitSecondaryHex ?? override.outfitPrimaryHex ?? override.accentHex ?? primaryHex;
    const rimTargetHex =
      override.accentHex ?? override.auraOuterHex ?? override.outfitPrimaryHex;

    if (rimTargetHex !== undefined) {
      for (const rimRef of rimRefs.keys()) {
        rimRef.setHex(rimTargetHex);
      }
    }

    tmpPrimary.setHex(primaryHex);
    tmpSecondary.setHex(secondaryHex);
    tmpAccent.setHex(rimTargetHex ?? primaryHex);

    for (const snap of snapshots) {
      if (snap.costumeUniforms) {
        snap.costumeUniforms.uAnimeRimStrength.value = 0.38;
        snap.costumeUniforms.uSkinRole.value = snap.role;
        snap.costumeUniforms.uSkinPrimaryCol.value.copy(tmpPrimary);
        snap.costumeUniforms.uSkinSecondaryCol.value.copy(tmpSecondary);
        snap.costumeUniforms.uSkinOverrideMix.value = snap.role === 0 ? 0 : 1;

        // Untextured multi-part meshes (e.g. Loki cloak/kilt, Blackbeard Yonko fur, Usopp overalls, Sogeking cape)
        // also receive crisp direct baseColor + subtle 0.18 emissive sheen!
        if (!snap.material.map && snap.role > 0) {
          const useSec = snap.role === 2;
          const targetCol = useSec ? tmpSecondary : tmpPrimary;
          const lerpAmt = useSec ? 0.75 : 0.78;
          if (snap.material.color) {
            snap.material.color.copy(snap.baseColor).lerp(targetCol, lerpAmt);
          }
          if (snap.material.emissive) {
            snap.material.emissive.copy(snap.baseEmissive).lerp(tmpAccent, 0.18);
            if (typeof snap.material.emissiveIntensity === 'number') {
              snap.material.emissiveIntensity = Math.max(snap.baseEmissiveIntensity, 0.24);
            }
          }
        } else if (snap.material.map) {
          // Keep textured material.color & material.emissive at exact snapshot so GPU shader sees clean sRGB->linear texels
          if (snap.material.color) {
            snap.material.color.copy(snap.baseColor);
          }
          if (snap.material.emissive) {
            snap.material.emissive.copy(snap.baseEmissive);
          }
          if (typeof snap.material.emissiveIntensity === 'number') {
            snap.material.emissiveIntensity = snap.baseEmissiveIntensity;
          }
        }
        continue;
      }

      // Fallback for non-standard materials (e.g. custom VRM MToon materials)
      if (snap.role === 0) continue;
      const useSecondary = snap.role === 2;
      const targetCol = useSecondary ? tmpSecondary : tmpPrimary;
      const lerpAmt = useSecondary ? 0.75 : 0.78;
      if (snap.material.color) {
        snap.material.color.copy(snap.baseColor).lerp(targetCol, lerpAmt);
      }
      if (snap.material.emissive) {
        snap.material.emissive.copy(snap.baseEmissive).lerp(tmpAccent, 0.18);
        if (typeof snap.material.emissiveIntensity === 'number') {
          snap.material.emissiveIntensity = Math.max(snap.baseEmissiveIntensity, 0.24);
        }
      }
    }
  };
}

// ============================================================================
// Core Multi-Format Loader (`.vrm` + `.glb`/`.gltf` + `.fbx` + Tripo Static/Rigged)
// ============================================================================

const DETACHED_VFX_BOUNDS_EXCLUDE_RE =
  /(?:^|[_\-\s.])(vfx|fx|aura|glow|lightning|hakilightning|haki_lightning|haki_bolt|hakibolt|bolt|bolts|spark|sparks|halo|smoke|steam)(?:$|[_\-\s.0-9])/i;

const LOKI_OVERHEAD_WEAPON_OR_WING_RE =
  /(?:^|[_\-\s.])(ragnir|hammer|warhammer|maul|weapon|wing|wings|wingtip|batwing)(?:$|[_\-\s.0-9])/i;

const _normVertTmp = new THREE.Vector3();

/**
 * Measures character standing height & grounding box while excluding detached pure-VFX
 * submeshes (e.g. Conqueror's Haki lightning arcs above Ragnir) and preventing tall
 * raised weapons/wings on humanoid Loki forms from shrinking his colossal Elbaf body height.
 */
export function measureCharacterBodyHeight(
  root: THREE.Object3D,
  fkLow: string,
  headNode: THREE.Object3D | null
): {
  effectiveHeight: number;
  groundBox: THREE.Box3;
  coreBodyBox: THREE.Box3;
} {
  const fullBox = computeSkinnedWorldBox(root);
  const fullSize = fullBox.getSize(new THREE.Vector3());
  const fullHeight = Math.max(0.0005, fullSize.y);

  let meshCount = 0;
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) meshCount++;
  });

  const isLokiHumanoid =
    fkLow === 'loki_base' ||
    fkLow === 'loki_elbaf_base' ||
    fkLow === 'loki_ragnir' ||
    fkLow === 'loki_ragnir_unchained' ||
    fkLow === 'loki_unchained' ||
    fkLow === 'loki_hybrid' ||
    fkLow === 'loki_nidhoggr_hybrid';

  const solidBox = new THREE.Box3();
  const coreBodyBox = new THREE.Box3();

  if (meshCount > 1) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const posAttr = mesh.geometry.getAttribute('position');
      if (!posAttr || posAttr.count === 0) return;

      const gltfName = String(mesh.userData?.__gltfMeshName ?? '');
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const matNames = mats.map((m) => m?.name ?? '').join(' ');
      const combinedName = `${mesh.name || ''} ${gltfName} ${matNames}`.toLowerCase();

      if (/outline/i.test(combinedName) || DETACHED_VFX_BOUNDS_EXCLUDE_RE.test(combinedName)) {
        return;
      }

      const isOverheadWeaponOrWing =
        isLokiHumanoid && LOKI_OVERHEAD_WEAPON_OR_WING_RE.test(combinedName);

      const count = posAttr.count;
      const stride = count <= 16000 ? 1 : Math.max(1, Math.floor(count / 8000));
      const skinned = mesh as THREE.SkinnedMesh;

      if (skinned.isSkinnedMesh && skinned.skeleton) {
        skinned.skeleton.update();
        for (let i = 0; i < count; i += stride) {
          skinned.getVertexPosition(i, _normVertTmp);
          _normVertTmp.applyMatrix4(skinned.matrixWorld);
          if (
            Number.isFinite(_normVertTmp.x) &&
            Number.isFinite(_normVertTmp.y) &&
            Number.isFinite(_normVertTmp.z)
          ) {
            solidBox.expandByPoint(_normVertTmp);
            if (!isOverheadWeaponOrWing) coreBodyBox.expandByPoint(_normVertTmp);
          }
        }
      } else {
        for (let i = 0; i < count; i += stride) {
          _normVertTmp.fromBufferAttribute(posAttr, i);
          _normVertTmp.applyMatrix4(mesh.matrixWorld);
          if (
            Number.isFinite(_normVertTmp.x) &&
            Number.isFinite(_normVertTmp.y) &&
            Number.isFinite(_normVertTmp.z)
          ) {
            solidBox.expandByPoint(_normVertTmp);
            if (!isOverheadWeaponOrWing) coreBodyBox.expandByPoint(_normVertTmp);
          }
        }
      }
    });
  }

  const solidHeight = solidBox.isEmpty() ? 0 : solidBox.max.y - solidBox.min.y;
  const groundBox =
    !solidBox.isEmpty() && solidHeight >= fullHeight * 0.55 ? solidBox : fullBox;
  let effectiveHeight = Math.max(0.0005, groundBox.max.y - groundBox.min.y);

  if (isLokiHumanoid) {
    const coreHeight = coreBodyBox.isEmpty() ? 0 : coreBodyBox.max.y - coreBodyBox.min.y;
    if (!coreBodyBox.isEmpty() && coreHeight >= effectiveHeight * 0.55 && effectiveHeight > coreHeight * 1.08) {
      effectiveHeight = Math.min(effectiveHeight, coreHeight * 1.05);
    }
    if (headNode) {
      headNode.getWorldPosition(_normVertTmp);
      const headRelY = _normVertTmp.y - groundBox.min.y;
      if (headRelY > effectiveHeight * 0.45 && effectiveHeight > headRelY * 1.24) {
        effectiveHeight = Math.min(
          effectiveHeight,
          Math.max(effectiveHeight * 0.86, headRelY * 1.2)
        );
      }
    }
  }

  const resolvedCoreBox =
    !coreBodyBox.isEmpty() && coreBodyBox.max.y - coreBodyBox.min.y >= effectiveHeight * 0.55
      ? coreBodyBox
      : groundBox;

  return {
    effectiveHeight,
    groundBox,
    coreBodyBox: resolvedCoreBox,
  };
}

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
  signal?: AbortSignal;
}): Promise<LoadedUniversalAvatar> {
  const resolvedName =
    opts.fileName ??
    (typeof opts.source === 'string'
      ? stripModelAssetQuery(opts.source).split('/').pop() ?? 'character.glb'
      : opts.source instanceof File
        ? opts.source.name
        : 'custom_model.glb');

  const ext = detectExtension(resolvedName);
  const heroicFloor = getHeroicTargetHeight(undefined, opts.formKey);
  const fkLow = opts.formKey.toLowerCase();
  const isLuffyForm = fkLow.startsWith('luffy');
  const isGear2Form = isLuffyGear2FormKey(opts.formKey);
  const isBoundmanModel = fkLow === 'luffy_gear4_boundman';
  const isSnakemanModel = fkLow === 'luffy_gear4_snakeman';
  const isGear3Model = fkLow === 'luffy_gear3' || fkLow === 'luffy_pre_ts_gear3';
  const isGear5Model = fkLow === 'luffy_gear5' || fkLow.includes('gear5');
  const isHigherGearLuffyModel =
    isBoundmanModel ||
    isSnakemanModel ||
    isGear3Model ||
    isGear5Model ||
    fkLow === 'luffy_gear4';
  const isZoroKohModel = fkLow.includes('zoro_koh');
  const isZoroAsuraModel = fkLow.includes('zoro_asura');
  const isZoroAwakenedModel = isZoroKohModel || isZoroAsuraModel;
  const gear2HeatUniform =
    isLuffyForm && !isBoundmanModel && !isSnakemanModel && !isGear5Model && fkLow !== 'luffy_gear4'
      ? { value: isGear2Form ? 1.0 : 0.0 }
      : undefined;
  const isSanjiForm = fkLow.startsWith('sanji');
  const initialSanjiTier = isSanjiForm
    ? fkLow.includes('ifrit')
      ? 2.0
      : fkLow.includes('diable')
        ? 1.0
        : 0.0
    : 0.0;
  const desiredHeight = Math.max(heroicFloor, opts.targetHeight ?? heroicFloor);
  const avatarCostumeBounds: AvatarCostumeBoundsUniforms = {
    uAvatarFootY: { value: 0 },
    uAvatarHeight: { value: desiredHeight },
  };
  const sanjiLegFlameUniforms: SanjiLegFlameUniforms | undefined = isSanjiForm
    ? {
        uSanjiLegFlame: { value: initialSanjiTier },
        uSanjiFootY: { value: 0 },
        uSanjiLegCutoff: { value: desiredHeight * 0.48 },
        uSanjiTime: { value: 0 },
      }
    : undefined;
  const rimHex = isGear2Form ? '#ff5c77' : opts.rimHex ?? '#ef4444';
  const faceIndent = createFaceIndentUniforms();

  const rawTemplateCacheKey =
    ext === 'glb' || ext === 'gltf'
      ? opts.sourceKey ?? (typeof opts.source === 'string' ? opts.source : undefined)
      : undefined;
  const templateCacheKey = rawTemplateCacheKey
    ? stripModelAssetQuery(rawTemplateCacheKey)
    : undefined;

  let objectUrl = '';
  let shouldRevoke = false;
  if (!templateCacheKey) {
    if (typeof opts.source === 'string') {
      objectUrl = resolveManifestModelUrl(opts.source);
    } else if (opts.source instanceof File) {
      objectUrl = URL.createObjectURL(opts.source);
      shouldRevoke = true;
    } else {
      const blob = new Blob([opts.source], { type: 'application/octet-stream' });
      objectUrl = URL.createObjectURL(blob);
      shouldRevoke = true;
    }
  }

  try {
    let modelRoot: THREE.Object3D;
    let vrmInstance: VRM | undefined;
    let rawClips: THREE.AnimationClip[] = [];
    let disposableMaterials: THREE.Material[] = [];
    const generatedAvatarGeometries: THREE.BufferGeometry[] = [];
    let usedSharedTemplateGeometry = false;
    let isTripoGenerator = false;
    let hasTripoHint = /tripo|luffy-gear5/i.test(
      `${resolvedName} ${opts.sourceKey ?? ''}`
    );

    if (ext === 'fbx') {
      const fbxLoader = new FBXLoader();
      const fbxGroup = await fbxLoader.loadAsync(objectUrl);
      modelRoot = fbxGroup;
      rawClips = fbxGroup.animations ?? [];
      disposableMaterials = upgradeModelMaterialsToAnimePbr(
        modelRoot,
        rimHex,
        faceIndent,
        gear2HeatUniform,
        sanjiLegFlameUniforms,
        avatarCostumeBounds
      );
    } else if (templateCacheKey) {
      const hadCachedTemplate = Boolean(getParsedGltfTemplate(templateCacheKey));
      const { template, rawGltf } = await loadOrGetGltfTemplate(
        templateCacheKey,
        async () => {
          if (typeof opts.source === 'string') {
            return fetchModelBufferDeduplicated(
              resolveManifestModelUrl(opts.source),
              opts.signal
            );
          }
          if (opts.source instanceof File) {
            return opts.source.arrayBuffer();
          }
          return opts.source;
        },
        opts.signal
      );
      if (opts.signal?.aborted) {
        throw createAbortError();
      }
      if (!hadCachedTemplate && template) {
        await waitMs(0);
        if (opts.signal?.aborted) {
          throw createAbortError();
        }
      }

      if (template) {
        if (template.scene.userData.__isTripoGenerator) {
          isTripoGenerator = true;
          hasTripoHint = true;
        }
        if (template.scene.userData.__hasTripoNodes) {
          hasTripoHint = true;
        }
        modelRoot = cloneSkinnedScene(template.scene) as THREE.Group;
        rawClips = template.animations;
        usedSharedTemplateGeometry = true;
        disposableMaterials = upgradeModelMaterialsToAnimePbr(
          modelRoot,
          rimHex,
          faceIndent,
          gear2HeatUniform,
          sanjiLegFlameUniforms,
          avatarCostumeBounds
        );
      } else {
        const gltf =
          rawGltf ??
          (await (async () => {
            await ensureMeshoptDecoderReady();
            const gltfLoader = getSharedGltfLoader();
            const fallbackUrl =
              typeof opts.source === 'string'
                ? resolveManifestModelUrl(opts.source)
                : URL.createObjectURL(
                    opts.source instanceof File
                      ? opts.source
                      : new Blob([opts.source], { type: 'application/octet-stream' })
                  );
            try {
              return await gltfLoader.loadAsync(fallbackUrl);
            } finally {
              if (typeof opts.source !== 'string') {
                URL.revokeObjectURL(fallbackUrl);
              }
            }
          })());
        const maybeVrm = gltf.userData.vrm as VRM | undefined;
        if (maybeVrm) {
          const { VRMUtils } = await import('@pixiv/three-vrm');
          vrmUtilsCached = VRMUtils;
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
              m.castShadow = !NON_SILHOUETTE_SHADOW_EXCLUDE_RE.test((m.name || '').toLowerCase());
              m.receiveShadow = false;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              mats.forEach((mat) =>
                injectFaceIndentShader(mat, faceIndent, 'vrm_fi')
              );
            }
          });
        } else {
          annotateGltfSemanticMeshNames(gltf);
          modelRoot = gltf.scene;
          rawClips = gltf.animations ?? [];
          disposableMaterials = upgradeModelMaterialsToAnimePbr(
            modelRoot,
            rimHex,
            faceIndent,
            gear2HeatUniform,
            sanjiLegFlameUniforms,
            avatarCostumeBounds
          );
        }
      }
    } else {
      await ensureMeshoptDecoderReady();
      let gltfLoader: GLTFLoader;
      let vrmUtilsModule: typeof import('@pixiv/three-vrm').VRMUtils | null = null;
      if (ext === 'vrm') {
        const { VRMLoaderPlugin, VRMUtils } = await import('@pixiv/three-vrm');
        vrmUtilsModule = VRMUtils;
        vrmUtilsCached = VRMUtils;
        if (!sharedVrmGltfLoader) {
          sharedVrmGltfLoader = new GLTFLoader();
          sharedVrmGltfLoader.setDRACOLoader(getDracoLoader());
          if (MeshoptDecoder?.supported) {
            sharedVrmGltfLoader.setMeshoptDecoder(MeshoptDecoder);
          }
          sharedVrmGltfLoader.register((parser) => new VRMLoaderPlugin(parser));
        }
        gltfLoader = sharedVrmGltfLoader;
      } else {
        gltfLoader = getSharedGltfLoader();
      }
      const gltf = await gltfLoader.loadAsync(objectUrl);
      const maybeVrm = gltf.userData.vrm as VRM | undefined;

      const generatorStr = String(
        (gltf.parser?.json as { asset?: { generator?: string } } | undefined)?.asset
          ?.generator ?? ''
      );
      if (/tripo/i.test(generatorStr)) {
        isTripoGenerator = true;
        hasTripoHint = true;
      }

      if (maybeVrm) {
        const vrmUtils =
          vrmUtilsModule ?? vrmUtilsCached ?? (await import('@pixiv/three-vrm')).VRMUtils;
        vrmUtilsCached = vrmUtils;
        vrmInstance = maybeVrm;
        try {
          vrmUtils.removeUnnecessaryVertices(gltf.scene);
          vrmUtils.removeUnnecessaryJoints(gltf.scene);
        } catch {
          // Safe across VRM 0.0 and VRM 1.0
        }
        vrmUtils.rotateVRM0(maybeVrm);
        modelRoot = maybeVrm.scene;
        rawClips = gltf.animations ?? [];
        modelRoot.traverse((obj) => {
          obj.frustumCulled = false;
          const m = obj as THREE.Mesh;
          if (m.isMesh && m.material) {
            m.castShadow = !NON_SILHOUETTE_SHADOW_EXCLUDE_RE.test((m.name || '').toLowerCase());
            m.receiveShadow = false;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) =>
              injectFaceIndentShader(mat, faceIndent, 'vrm_fi')
            );
          }
        });
      } else {
        annotateGltfSemanticMeshNames(gltf);
        modelRoot = gltf.scene;
        rawClips = gltf.animations ?? [];
        modelRoot.traverse((obj) => {
          if (/^tripo_node_|tripo_mesh/i.test(obj.name)) {
            hasTripoHint = true;
          }
        });
        disposableMaterials = upgradeModelMaterialsToAnimePbr(
          modelRoot,
          rimHex,
          faceIndent,
          gear2HeatUniform,
          sanjiLegFlameUniforms,
          avatarCostumeBounds
        );
      }
    }

    if (isGear5Model) {
      sanitizeGear5SkinWeights(modelRoot);
    }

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
          lHand: vrmInstance.humanoid?.getNormalizedBoneNode('leftHand') ?? null,
          rHand: vrmInstance.humanoid?.getNormalizedBoneNode('rightHand') ?? null,
          lUpperLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftUpperLeg') ?? null,
          rUpperLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightUpperLeg') ?? null,
          lLowerLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('leftLowerLeg') ?? null,
          rLowerLeg:
            vrmInstance.humanoid?.getNormalizedBoneNode('rightLowerLeg') ?? null,
          lFoot: vrmInstance.humanoid?.getNormalizedBoneNode('leftFoot') ?? null,
          rFoot: vrmInstance.humanoid?.getNormalizedBoneNode('rightFoot') ?? null,
        }
      : // Hancock's dress and Jinbe's robe hang on the limb joints and tear when the limbs swing.
        findHumanoidNodesFromScene(modelRoot, !/^(?:boa_|jinbe_)/.test(fkLow));
    if (isSanjiForm) markLegVertices(modelRoot, humanoidNodes);
    // The cyborg's shoulder balls are skinned to the chest as well and stretch across it in a punch.
    if (fkLow.startsWith('franky_cyborg')) humanoidNodes.lUpperArm = humanoidNodes.rUpperArm = null;

    // Brook's post-timeskip GLB has an animated right-hand bone but no sword mesh.
    // Build Soul Solid on that bone so the blade follows the hand through its embedded clips.
    if (fkLow.startsWith('brook_soul') && humanoidNodes.rHand) {
      let hasNativeWeapon = false;
      modelRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && /(?:soul.?solid|brook.?sword|katana|sword|blade)/i.test(obj.name)) {
          hasNativeWeapon = true;
        }
      });
      if (!hasNativeWeapon) {
        const hand = humanoidNodes.rHand;
        const sword = new THREE.Group();
        sword.name = 'brook_soul_solid_fallback';
        const bladeShape = new THREE.Shape();
        bladeShape.moveTo(-0.035, 0.04);
        bladeShape.quadraticCurveTo(0.025, 0.42, 0.005, 0.82);
        bladeShape.lineTo(-0.045, 1.06);
        bladeShape.lineTo(-0.095, 0.84);
        bladeShape.quadraticCurveTo(-0.075, 0.42, -0.035, 0.04);
        const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
          depth: 0.025,
          bevelEnabled: true,
          bevelSegments: 2,
          steps: 1,
          bevelSize: 0.012,
          bevelThickness: 0.009,
        });
        const guardGeo = new THREE.BoxGeometry(0.34, 0.045, 0.09);
        const gripGeo = new THREE.CylinderGeometry(0.037, 0.042, 0.31, 10);
        const pommelGeo = new THREE.SphereGeometry(0.06, 10, 8);
        generatedAvatarGeometries.push(bladeGeo, guardGeo, gripGeo, pommelGeo);
        const bladeMat = new THREE.MeshStandardMaterial({
          color: 0xdffbff,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.78,
          metalness: 0.84,
          roughness: 0.18,
        });
        const guardMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          emissive: 0x0e7490,
          emissiveIntensity: 0.18,
          metalness: 0.9,
          roughness: 0.22,
        });
        const gripMat = new THREE.MeshStandardMaterial({
          color: 0x312e81,
          metalness: 0.32,
          roughness: 0.48,
        });
        disposableMaterials.push(bladeMat, guardMat, gripMat);
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        blade.position.z = -0.012;
        blade.castShadow = true;
        const guard = new THREE.Mesh(guardGeo, guardMat);
        guard.position.y = 0.02;
        const grip = new THREE.Mesh(gripGeo, gripMat);
        grip.position.y = -0.16;
        const pommel = new THREE.Mesh(pommelGeo, guardMat);
        pommel.position.y = -0.33;
        sword.add(blade, guard, grip, pommel);

        modelRoot.updateMatrixWorld(true);
        const handWorldPos = hand.getWorldPosition(new THREE.Vector3());
        const wristWorldPos = hand.parent?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3();
        const worldBladeAxis = handWorldPos.sub(wristWorldPos);
        if (worldBladeAxis.lengthSq() < 1e-5) worldBladeAxis.set(0, 1, 0);
        worldBladeAxis.normalize();
        const handWorldQuat = hand.getWorldQuaternion(new THREE.Quaternion());
        worldBladeAxis.applyQuaternion(handWorldQuat.invert()).normalize();
        sword.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), worldBladeAxis);
        sword.scale.setScalar(0.72);
        hand.add(sword);
      }
    }

    let hasSkinnedSubmesh = false;
    modelRoot.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        hasSkinnedSubmesh = true;
      }
    });
    const isBlenderRiggedScene =
      !isTripoGenerator && (hasSkinnedSubmesh || rawClips.length > 0);

    // Gol D. Roger (`roger_king.glb`): embedded animation clips carry a stale FBX bind-scale translation
    // (`[-0.798, 0.633, 0.387]`) and broken attack/run/skill rotations on `wuqi_bone01_076` (Ace), causing
    // his cutlass to float behind his shoulder. Lock `wuqi_bone01_076` firmly inside his clenched right fist.
    let rogerWeaponBone: THREE.Object3D | null = null;
    if (fkLow.startsWith('roger') || fkLow.includes('aurelion')) {
      modelRoot.traverse((obj) => {
        if (!rogerWeaponBone && obj.name && obj.name.toLowerCase().includes('wuqi_bone01')) {
          rogerWeaponBone = obj;
        }
      });
    }
    const rogerSwordGripPos = new THREE.Vector3(0.09015, 0.056, 0.07252);
    const rogerSwordGripQuat = new THREE.Quaternion(-0.54551, -0.44991, -0.44991, 0.54551);
    const lockRogerSwordInHand = (): void => {
      if (!rogerWeaponBone) return;
      rogerWeaponBone.position.copy(rogerSwordGripPos);
      rogerWeaponBone.quaternion.copy(rogerSwordGripQuat);
      rogerWeaponBone.scale.set(1, 1, 1);
    };
    lockRogerSwordInHand();

    // Measure symmetric bind-pose yaw BEFORE applying idle stance on `mixer` so angled combat stances
    // never skew `+Z` forward alignment, while still catching 90/180-deg root rotations inside animation clips!
    const bindYawCorrection = vrmInstance
      ? 0
      : detectForwardYawCorrection(
          modelRoot,
          humanoidNodes,
          isTripoGenerator,
          hasTripoHint,
          isBlenderRiggedScene
        );

    // Optional AnimationMixer for embedded `.glb`/`.fbx` clips (0.055s combo ping-pong crossfade + in-place root-drift lock)
    let mixer: THREE.AnimationMixer | undefined;
    const actionsByTag = new Map<string, THREE.AnimationAction>();
    const altActionsByTag = new Map<string, THREE.AnimationAction>();
    let activeAction: THREE.AnimationAction | null = null;

    if (rawClips.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      const sanitizedClips = rawClips.map((clip) => {
        const retargeted = vrmInstance ? retargetMixamoClipToVrm(clip, vrmInstance) : clip;
        return sanitizeClipRootMotionInPlace(retargeted);
      });

      const registerCombatTag = (tag: string, finalClip: THREE.AnimationClip, action: THREE.AnimationAction) => {
        actionsByTag.set(tag, action);
        // Secondary cloned clip action allows smooth 0.055s crossfade when retriggering the same clip on rapid combos!
        const altClip = finalClip.clone();
        altClip.name = `${finalClip.name}__alt_${tag}`;
        altActionsByTag.set(tag, mixer!.clipAction(altClip));
      };

      sanitizedClips.forEach((finalClip, idx) => {
        const action = mixer!.clipAction(finalClip);
        const low = finalClip.name.toLowerCase().trim();
        if (idx === 0 || /idle|stand|breath|wait/.test(low)) {
          if (!actionsByTag.has('idle') || low === 'idle' || /idle|stand/.test(low)) {
            actionsByTag.set('idle', action);
          }
        }
        if (low === 'run' || (/run|walk|sprint|jog|move/.test(low) && !actionsByTag.has('run'))) {
          actionsByTag.set('run', action);
        }
        if (low === 'dash' || (/dash|evade|dodge/.test(low) && !actionsByTag.has('dash'))) {
          actionsByTag.set('dash', action);
        }
        if (low === 'jump' || (/jump|air|leap/.test(low) && !actionsByTag.has('jump'))) {
          actionsByTag.set('jump', action);
        }
        if (low === 'guard' || (/guard|block|defend/.test(low) && !actionsByTag.has('guard'))) {
          actionsByTag.set('guard', action);
        }
        if (low === 'attack_rl' || /attack[_-]?rl|backhand|swing[_-]?left/.test(low)) {
          registerCombatTag('attack_rl', finalClip, action);
        } else if (low === 'attack_up' || /attack[_-]?up|uppercut|launcher/.test(low)) {
          registerCombatTag('attack_up', finalClip, action);
        } else if (low === 'attack_slam' || /attack[_-]?slam|overhead[_-]?slam/.test(low)) {
          registerCombatTag('attack_slam', finalClip, action);
        } else if (low === 'attack_spin' || /attack[_-]?spin|whirlwind|flurry/.test(low)) {
          registerCombatTag('attack_spin', finalClip, action);
        } else if (
          low === 'attack' ||
          (/punch|attack|kick|slash|strike|combo/.test(low) && !actionsByTag.has('attack'))
        ) {
          registerCombatTag('attack', finalClip, action);
        }
        if (
          low === 'skill' ||
          (/skill|special|cast|ability/.test(low) && !actionsByTag.has('skill'))
        ) {
          registerCombatTag('skill', finalClip, action);
        }
        if (
          low === 'ultimate' ||
          (/ult|final|finish/.test(low) && !actionsByTag.has('ultimate'))
        ) {
          registerCombatTag('ultimate', finalClip, action);
        }
        if (
          low === 'hit' ||
          (/hit|damage|hurt|fall|knock/.test(low) && !actionsByTag.has('hit'))
        ) {
          registerCombatTag('hit', finalClip, action);
        }
      });

      const defaultIdle = actionsByTag.get('idle') ?? mixer.clipAction(sanitizedClips[0]);
      if (defaultIdle) {
        defaultIdle.reset();
        defaultIdle.setEffectiveWeight(1);
        defaultIdle.play();
        mixer.update(0);
        activeAction = defaultIdle;
      }
    }
    lockRogerSwordInHand();

    const maxRunLegDelta = measureClipMaxLegRotationDelta(actionsByTag.get('run')?.getClip());
    const hasAnimatedRunClip = maxRunLegDelta >= 0.30;
    const maxDashLegDelta = measureClipMaxLegRotationDelta(actionsByTag.get('dash')?.getClip());
    const hasAnimatedDashClip = actionsByTag.has('dash')
      ? maxDashLegDelta >= 0.30
      : hasAnimatedRunClip;

    // Detect bespoke full-body animated Loki armatures (`Ragnir_Grip` warhammer rig & `LokiArmature`
    // with dedicated `idle`/`run`/`attack`/`skill`/`ultimate`/`dash`/`jump`/`guard`/`hit` NLA clips)
    // so generic humanoid procedural overrides NEVER freeze `Ragnir_Grip`, cloak, wings, or tail!
    let hasRagnirGripBone = false;
    let hasLokiArmatureNode = false;
    modelRoot.traverse((obj) => {
      const nm = obj.name;
      if (nm === 'Ragnir_Grip' || /ragnir_grip/i.test(nm)) {
        hasRagnirGripBone = true;
      }
      if (nm === 'LokiArmature' || /lokiarmature/i.test(nm)) {
        hasLokiArmatureNode = true;
      }
    });
    const isLokiBespokeAnimatedRig =
      Boolean(mixer) &&
      (hasRagnirGripBone ||
        hasLokiArmatureNode ||
        (fkLow.startsWith('loki_') &&
          actionsByTag.has('attack') &&
          actionsByTag.has('skill') &&
          actionsByTag.has('ultimate')));
    const isBeastNonHumanoid = fkLow.includes('dragon') || fkLow.includes('phoenix');

    // 3-tier scene hierarchy:
    // container (Fighter.syncScale) -> sakugaPivot (Whole-Body Sakuga / combat motion) -> modelHolder (yaw + scale + y=0 ground) -> modelRoot
    let yawCorrection = bindYawCorrection;
    // These rigs run toward +Z. Their idle sword stance twists the shoulders sideways.
    const rogerRig = resolvedName.toLowerCase() === 'roger_king.glb' || fkLow === 'roger_king';
    if (rogerRig || resolvedName.toLowerCase() === 'shanks_crimson.glb' || fkLow === 'shanks_crimson') {
      yawCorrection = 0;
    } else if (!vrmInstance && mixer) {
      const posedYaw = detectForwardYawCorrection(
        modelRoot,
        humanoidNodes,
        isTripoGenerator,
        hasTripoHint,
        isBlenderRiggedScene
      );
      const yawDiff = Math.abs(
        Math.atan2(
          Math.sin(posedYaw - bindYawCorrection),
          Math.cos(posedYaw - bindYawCorrection)
        )
      );
      if (yawDiff > 1.2) {
        const quarter = Math.PI / 2;
        yawCorrection = Math.round(posedYaw / quarter) * quarter;
      }
    }

    const modelHolder = new THREE.Group();
    modelHolder.rotation.y = yawCorrection;
    modelHolder.add(modelRoot);

    const sakugaPivot = new THREE.Group();
    sakugaPivot.add(modelHolder);

    // Pre-allocate Gear 5 Cartoon Wheel-Spin Running FX & Comic Reaction Expression Sprites (0 GC in update)
    const gear5WheelRunFX = isGear5Model
      ? (() => {
          const group = new THREE.Group();
          group.position.set(0, desiredHeight * 0.22, 0);
          group.visible = false;

          const wheelTex = getGear5WheelRunTexture();
          const wheelGeo = new THREE.CircleGeometry(desiredHeight * 0.21, 28);
          const wheelMat = new THREE.MeshBasicMaterial({
            map: wheelTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const wheelDiscL = new THREE.Mesh(wheelGeo, wheelMat);
          wheelDiscL.position.set(desiredHeight * 0.11, 0, 0);
          wheelDiscL.rotation.set(0, Math.PI * 0.5, 0);
          group.add(wheelDiscL);

          const wheelDiscR = new THREE.Mesh(wheelGeo, wheelMat);
          wheelDiscR.position.set(-desiredHeight * 0.11, 0, 0);
          wheelDiscR.rotation.set(Math.PI * 0.5, Math.PI * 0.5, 0);
          group.add(wheelDiscR);

          const groundGeo = new THREE.CircleGeometry(desiredHeight * 0.27, 28);
          const groundMat = new THREE.MeshBasicMaterial({
            map: wheelTex,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const groundSwirl = new THREE.Mesh(groundGeo, groundMat);
          groundSwirl.position.set(0, -desiredHeight * 0.22 + 0.05, 0);
          groundSwirl.rotation.x = -Math.PI * 0.5;
          group.add(groundSwirl);

          const cloudTex = createGear5ComicCloudTexture();
          const cloudTufts: THREE.Sprite[] = [];
          const cloudMats: THREE.SpriteMaterial[] = [];
          for (let i = 0; i < 4; i++) {
            const mat = new THREE.SpriteMaterial({
              map: cloudTex,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const sp = new THREE.Sprite(mat);
            sp.visible = false;
            group.add(sp);
            cloudTufts.push(sp);
            cloudMats.push(mat);
          }

          sakugaPivot.add(group);
          return {
            group,
            wheelDiscL,
            wheelDiscR,
            groundSwirl,
            cloudTufts,
            wheelGeo,
            groundGeo,
            wheelMat,
            groundMat,
            cloudMats,
            alpha: 0,
          };
        })()
      : null;

    const gear5ExprFX = isGear5Model
      ? (() => {
          const group = new THREE.Group();
          group.visible = false;
          const textures = getGear5ComicReactionTextures();
          const makeExprSprite = (tex: THREE.Texture, x: number, y: number) => {
            const mat = new THREE.SpriteMaterial({
              map: tex,
              transparent: true,
              opacity: 0,
              depthWrite: false,
            });
            const sprite = new THREE.Sprite(mat);
            sprite.position.set(x, y, desiredHeight * 0.06);
            sprite.visible = false;
            group.add(sprite);
            return { sprite, mat };
          };
          const laugh = makeExprSprite(textures.laugh, desiredHeight * 0.36, desiredHeight * 1.06);
          const tears = makeExprSprite(textures.tears, -desiredHeight * 0.34, desiredHeight * 0.94);
          const drum = makeExprSprite(textures.drum, -desiredHeight * 0.38, desiredHeight * 1.10);
          const gleam = makeExprSprite(textures.gleam, desiredHeight * 0.34, desiredHeight * 1.04);
          sakugaPivot.add(group);
          return {
            group,
            laugh,
            tears,
            drum,
            gleam,
            materials: [laugh.mat, tears.mat, drum.mat, gleam.mat],
          };
        })()
      : null;

    let gear5HeadScaleDirty = false;

    const container = new THREE.Group();
    container.add(sakugaPivot);
    container.updateMatrixWorld(true);

    // Measure exact posed SkinnedMesh / Mesh vertex bounds (with VFX/weapon height safety) and ground feet strictly at y = 0
    const rawNorm = measureCharacterBodyHeight(modelHolder, fkLow, humanoidNodes.head);
    const rawHeight = Math.max(0.0005, rawNorm.effectiveHeight);
    const scaleFactor = desiredHeight / rawHeight;
    modelHolder.scale.setScalar(scaleFactor);
    container.updateMatrixWorld(true);

    const scaledNorm = measureCharacterBodyHeight(modelHolder, fkLow, humanoidNodes.head);
    const scaledCenter = scaledNorm.coreBodyBox.getCenter(new THREE.Vector3());
    const isLokiHumanoidCenter =
      fkLow === 'loki_base' ||
      fkLow === 'loki_elbaf_base' ||
      fkLow === 'loki_ragnir' ||
      fkLow === 'loki_ragnir_unchained' ||
      fkLow === 'loki_unchained' ||
      fkLow === 'loki_hybrid' ||
      fkLow === 'loki_nidhoggr_hybrid';
    if (isLokiHumanoidCenter && humanoidNodes.hips) {
      humanoidNodes.hips.getWorldPosition(_tmpVecA);
      if (
        _tmpVecA.x > scaledNorm.groundBox.min.x &&
        _tmpVecA.x < scaledNorm.groundBox.max.x &&
        _tmpVecA.z > scaledNorm.groundBox.min.z &&
        _tmpVecA.z < scaledNorm.groundBox.max.z
      ) {
        scaledCenter.x = _tmpVecA.x;
        scaledCenter.z = _tmpVecA.z;
      }
    }
    modelHolder.position.x = -scaledCenter.x;
    modelHolder.position.z = -scaledCenter.z;
    modelHolder.position.y = -scaledNorm.groundBox.min.y;
    const rogerPelvis = rogerRig ? modelRoot.getObjectByName('Bip001_Pelvis_03') : null;
    const restOffset = modelHolder.position.clone();
    container.updateMatrixWorld(true);

    // Capture rest quaternions in `+Z`-aligned `container` space so bone deltas work on ANY rig orientation!
    const restRig = {
      hips: buildBoneRestRecord(humanoidNodes.hips),
      spine: buildBoneRestRecord(humanoidNodes.spine),
      chest: buildBoneRestRecord(humanoidNodes.chest),
      head: buildBoneRestRecord(humanoidNodes.head),
      lUpperArm: buildBoneRestRecord(humanoidNodes.lUpperArm, humanoidNodes.lLowerArm),
      rUpperArm: buildBoneRestRecord(humanoidNodes.rUpperArm, humanoidNodes.rLowerArm),
      lLowerArm: buildBoneRestRecord(humanoidNodes.lLowerArm, humanoidNodes.lHand),
      rLowerArm: buildBoneRestRecord(humanoidNodes.rLowerArm, humanoidNodes.rHand),
      lUpperLeg: buildBoneRestRecord(humanoidNodes.lUpperLeg, humanoidNodes.lLowerLeg),
      rUpperLeg: buildBoneRestRecord(humanoidNodes.rUpperLeg, humanoidNodes.rLowerLeg),
      lLowerLeg: buildBoneRestRecord(humanoidNodes.lLowerLeg, humanoidNodes.lFoot),
      rLowerLeg: buildBoneRestRecord(humanoidNodes.rLowerLeg, humanoidNodes.rFoot),
      lFoot: buildBoneRestRecord(humanoidNodes.lFoot),
      rFoot: buildBoneRestRecord(humanoidNodes.rFoot),
    };

    // Optional secondary bones (Gear 5 floating Hagoromo cloud scarf `Aura`, waist `Sash`, and shoulder/clavicle joints)
    let gear5AuraNode: THREE.Object3D | null = null;
    let gear5SashNode: THREE.Object3D | null = null;
    let lShoulderNode: THREE.Object3D | null = null;
    let rShoulderNode: THREE.Object3D | null = null;
    modelRoot.traverse((obj) => {
      const isBoneOrJoint = (obj as THREE.Bone).isBone || !(obj as THREE.Mesh).isMesh;
      if (!isBoneOrJoint || !obj.name) return;
      const rawFull = obj.name
        .toLowerCase()
        .replace(/^mixamorig:?/, '')
        .replace(/^def-/, '')
        .replace(/^bip\d+[\s_]+/, '')
        .replace(/\s+/g, '_');
      if (
        /_\d+_\d+$/.test(rawFull) ||
        (/_(?:02|03)_/.test(rawFull) && !/^spine_0[23](?:_|$)/.test(rawFull))
      ) {
        return;
      }
      const raw = rawFull.replace(/(?:_\d+|\.\d+)$/, '');
      if (
        !gear5AuraNode &&
        (raw === 'aura' ||
          raw === 'hagoromo' ||
          raw === 'cloud' ||
          raw === 'cloud_scarf' ||
          raw === 'cloudscarf' ||
          raw.includes('hagoromo'))
      ) {
        gear5AuraNode = obj;
      } else if (
        !gear5SashNode &&
        (raw === 'sash' || raw === 'obi' || raw === 'waist_sash' || raw === 'waistsash')
      ) {
        gear5SashNode = obj;
      } else if (
        !lShoulderNode &&
        obj !== humanoidNodes.lUpperArm &&
        raw !== 'l_shoulder_joint' &&
        (raw === 'larm_clavicle' ||
          raw === 'l_clavical_joint' ||
          raw === 'l_clavicle_joint' ||
          /(^|_)(body_)?(shoulder|clavicle)[._]l($|_)/.test(raw) ||
          /(^|_)(body_)?l[._](shoulder|clavicle)($|_)/.test(raw) ||
          /(^|_)left_?(shoulder|clavicle)($|_)/.test(raw))
      ) {
        lShoulderNode = obj;
      } else if (
        !rShoulderNode &&
        obj !== humanoidNodes.rUpperArm &&
        raw !== 'r_shoulder_joint' &&
        (raw === 'rarm_clavicle' ||
          raw === 'r_clavical_joint' ||
          raw === 'r_clavicle_joint' ||
          /(^|_)(body_)?(shoulder|clavicle)[._]r($|_)/.test(raw) ||
          /(^|_)(body_)?r[._](shoulder|clavicle)($|_)/.test(raw) ||
          /(^|_)right_?(shoulder|clavicle)($|_)/.test(raw))
      ) {
        rShoulderNode = obj;
      }
    });
    const gear5AuraRest = buildBoneRestRecord(gear5AuraNode);
    const gear5SashRest = buildBoneRestRecord(gear5SashNode);
    const lShoulderRest = buildBoneRestRecord(lShoulderNode, humanoidNodes.lUpperArm);
    const rShoulderRest = buildBoneRestRecord(rShoulderNode, humanoidNodes.rUpperArm);
    const refreshBoneRestRecord = (rec: BoneRestRecord | null): void => {
      if (!rec || !rec.bone.parent) return;
      rec.bone.parent.getWorldQuaternion(rec.parentContainerQuat);
      rec.invParentContainerQuat.copy(rec.parentContainerQuat).invert();
    };
    const rebindRestRig = (): void => {
      container.updateMatrixWorld(true);
      refreshBoneRestRecord(restRig.hips);
      refreshBoneRestRecord(restRig.spine);
      refreshBoneRestRecord(restRig.chest);
      refreshBoneRestRecord(restRig.head);
      refreshBoneRestRecord(restRig.lUpperArm);
      refreshBoneRestRecord(restRig.rUpperArm);
      refreshBoneRestRecord(restRig.lLowerArm);
      refreshBoneRestRecord(restRig.rLowerArm);
      refreshBoneRestRecord(restRig.lUpperLeg);
      refreshBoneRestRecord(restRig.rUpperLeg);
      refreshBoneRestRecord(restRig.lLowerLeg);
      refreshBoneRestRecord(restRig.rLowerLeg);
      refreshBoneRestRecord(restRig.lFoot);
      refreshBoneRestRecord(restRig.rFoot);
      refreshBoneRestRecord(gear5AuraRest);
      refreshBoneRestRecord(gear5SashRest);
      refreshBoneRestRecord(lShoulderRest);
      refreshBoneRestRecord(rShoulderRest);
    };
    let gear5AuraRestLocalPos: THREE.Vector3 | null = null;
    let gear5AuraOneMeterUpLocal: THREE.Vector3 | null = null;
    if (gear5AuraNode) {
      const auraObj = gear5AuraNode as THREE.Object3D;
      gear5AuraRestLocalPos = auraObj.position.clone();
      if (auraObj.parent) {
        const invAuraParentMat = auraObj.parent.matrixWorld.clone().invert();
        const a0 = new THREE.Vector3(0, 0, 0).applyMatrix4(invAuraParentMat);
        const a1 = new THREE.Vector3(0, 1, 0).applyMatrix4(invAuraParentMat);
        gear5AuraOneMeterUpLocal = a1.sub(a0);
      } else {
        gear5AuraOneMeterUpLocal = new THREE.Vector3(0, 1, 0);
      }
    }
    const hasHumanoidRig = Boolean(
      humanoidNodes.hips ||
        humanoidNodes.spine ||
        (humanoidNodes.lUpperArm && humanoidNodes.rUpperArm)
    );
    const hasFullLimbRig = Boolean(
      humanoidNodes.hips &&
        humanoidNodes.lUpperLeg &&
        humanoidNodes.rUpperLeg &&
        humanoidNodes.lUpperArm &&
        humanoidNodes.rUpperArm
    );

    let hipsRestLocalPos: THREE.Vector3 | null = null;
    let hipsOneMeterDownLocal: THREE.Vector3 | null = null;
    let wasHipsDropped = false;
    if (humanoidNodes.hips) {
      hipsRestLocalPos = humanoidNodes.hips.position.clone();
      if (humanoidNodes.hips.parent) {
        const invParentMat = humanoidNodes.hips.parent.matrixWorld.clone().invert();
        const p0 = new THREE.Vector3(0, 0, 0).applyMatrix4(invParentMat);
        const p1 = new THREE.Vector3(0, -1, 0).applyMatrix4(invParentMat);
        hipsOneMeterDownLocal = p1.sub(p0);
      } else {
        hipsOneMeterDownLocal = new THREE.Vector3(0, -1, 0);
      }
    }

    // Detect whether rest pose is horizontal T-pose (e.g. VRM/Mixamo) vs relaxed A-pose (e.g. Tripo/Blender)
    let restArmDropRad = 0.85;
    if (humanoidNodes.rUpperArm && humanoidNodes.rLowerArm) {
      humanoidNodes.rUpperArm.getWorldPosition(_tmpVecA);
      humanoidNodes.rLowerArm.getWorldPosition(_tmpVecB);
      _tmpVecB.sub(_tmpVecA);
      if (_tmpVecB.lengthSq() > 1e-6) {
        _tmpVecB.normalize();
        // Horizontal T-pose has y ~ 0 -> drop by ~0.85 rad; relaxed A-pose has y < -0.7 -> 0 drop
        restArmDropRad = THREE.MathUtils.clamp((_tmpVecB.y + 0.72) * 1.18, 0, 0.92);
      }
    }

    type StrikeClipTag =
      | 'attack'
      | 'attack_rl'
      | 'attack_up'
      | 'attack_slam'
      | 'attack_spin'
      | 'skill'
      | 'ultimate';

    let syncedStrikeTimeScale = 1.48;
    let syncedComboStep = 0;
    let clipTriggeredThisStrike = false;
    let activeStrikeTag: StrikeClipTag = 'attack';

    const toStrikeClipTag = (
      tag: string | null,
      fallback: 'attack' | 'skill' | 'ultimate'
    ): StrikeClipTag => {
      if (
        tag === 'attack' ||
        tag === 'attack_rl' ||
        tag === 'attack_up' ||
        tag === 'attack_slam' ||
        tag === 'attack_spin' ||
        tag === 'skill' ||
        tag === 'ultimate'
      ) {
        return tag;
      }
      return fallback;
    };

    const resolveTagKey = (tag: string): string | null => {
      if (actionsByTag.has(tag)) return tag;
      if (tag === 'dash' && actionsByTag.has('run')) return 'run';
      if ((tag === 'skill' || tag === 'ultimate') && actionsByTag.has('attack')) return 'attack';
      if (tag === 'idle' && actionsByTag.has('idle')) return 'idle';
      return null;
    };

    const resolveDirectionalAttackTag = (
      clipKey: 'idle' | 'run' | 'attack' | 'skill' | 'ultimate' | 'hit',
      motionStyle?: string,
      strikeSide?: 1 | -1 | 0,
      comboStep = syncedComboStep
    ): string | null => {
      if (clipKey==='ultimate' && isLokiBespokeAnimatedRig && fkLow.startsWith('loki_')) {
        if(fkLow.includes('hybrid') && actionsByTag.has('attack_spin')) return 'attack_spin';
        if(fkLow.includes('ragnir') && actionsByTag.has('attack_up')) return 'attack_up';
      }
      if (clipKey === 'attack' || clipKey === 'skill') {
        if (
          (motionStyle === 'combo_flurry_barrage' ||
            motionStyle === 'gatling_storm' ||
            motionStyle === 'spin_tornado' ||
            motionStyle === 'spin_sweep' ||
            motionStyle === 'combo_spin_backfist') &&
          actionsByTag.has('attack_spin')
        ) {
          return 'attack_spin';
        }
        if (
          (motionStyle === 'combo_apex_smash' ||
            motionStyle === 'overhead_cleave' ||
            motionStyle === 'ground_slam' ||
            motionStyle === 'sky_meteor_drop') &&
          actionsByTag.has('attack_slam')
        ) {
          return 'attack_slam';
        }
        if (
          (motionStyle === 'combo_uppercut' || motionStyle === 'vertical_split_kick') &&
          actionsByTag.has('attack_up')
        ) {
          return 'attack_up';
        }
        if (
          clipKey === 'attack' &&
          (motionStyle === 'combo_hook_left' ||
            motionStyle === 'combo_sweep_low' ||
            strikeSide === -1 ||
            (strikeSide === undefined && comboStep % 2 === 1)) &&
          actionsByTag.has('attack_rl')
        ) {
          return 'attack_rl';
        }
      }
      return resolveTagKey(clipKey);
    };

    const switchMixerClip = (
      tag: string,
      timeScale = 1,
      loop = true,
      forceRestart = false,
      fadeSec = 0.1,
      startRatio = 0
    ): boolean => {
      if (!mixer) return false;
      const resolvedKey = resolveTagKey(tag);
      if (!resolvedKey) return false;
      const primary = actionsByTag.get(resolvedKey);
      if (!primary) return false;

      let next = primary;
      const alt = altActionsByTag.get(resolvedKey);
      const isAlreadyPlayingThisTag = activeAction === primary || (alt !== undefined && activeAction === alt);

      if (isAlreadyPlayingThisTag && !forceRestart) {
        activeAction!.setEffectiveTimeScale(timeScale);
        return true;
      }

      if (isAlreadyPlayingThisTag && forceRestart && alt) {
        // Ping-pong between primary & alt action so rapid combo retriggers crossfade smoothly (0.055s) with zero pop!
        next = activeAction === primary ? alt : primary;
      } else if (next === activeAction && forceRestart) {
        next.reset();
        if (startRatio > 0) {
          next.time = next.getClip().duration * startRatio;
        }
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = !loop;
        next.setEffectiveTimeScale(timeScale);
        next.play();
        return true;
      }

      next.reset();
      if (startRatio > 0) {
        next.time = next.getClip().duration * startRatio;
      }
      next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = !loop;
      next.setEffectiveTimeScale(timeScale);
      next.setEffectiveWeight(1);
      next.play();
      if (activeAction && activeAction !== next) {
        activeAction.crossFadeTo(next, fadeSec, false);
      }
      activeAction = next;
      return true;
    };

    const playClip = (
      clipKey: 'idle' | 'run' | 'attack' | 'skill' | 'ultimate' | 'hit',
      options?: PlayClipOptions
    ) => {
      const isStrikeClip =
        clipKey === 'attack' || clipKey === 'skill' || clipKey === 'ultimate';
      if (options?.comboStep !== undefined) {
        syncedComboStep = options.comboStep;
      } else if (isStrikeClip && options?.retrigger) {
        syncedComboStep = (syncedComboStep + 1) % 8;
      }

      const resolvedKey = resolveDirectionalAttackTag(
        clipKey,
        options?.motionStyle,
        options?.strikeSide,
        syncedComboStep
      );
      const refAction = resolvedKey ? actionsByTag.get(resolvedKey) : undefined;
      let resolvedScale =
        options?.timeScale ??
        (clipKey === 'attack'
          ? 1.48
          : clipKey === 'skill'
            ? 1.32
            : clipKey === 'ultimate'
              ? 1.18
              : clipKey === 'run'
                ? 1.22
                : clipKey === 'hit'
                  ? 1.15
                  : 1.0);

      if (options?.timeScale === undefined && options?.durationSec && refAction) {
        const clipDur = Math.max(0.16, refAction.getClip().duration);
        resolvedScale = THREE.MathUtils.clamp(
          clipDur / Math.max(0.22, options.durationSec),
          0.75,
          2.35
        );
      }

      if (isStrikeClip) {
        activeStrikeTag = toStrikeClipTag(resolvedKey, clipKey);
        syncedStrikeTimeScale = resolvedScale;
        clipTriggeredThisStrike = true;
      } else {
        clipTriggeredThisStrike = false;
      }

      if (!mixer) return;
      const loop = clipKey === 'idle' || clipKey === 'run';
      const force = Boolean(options?.retrigger) || isStrikeClip || clipKey === 'hit';
      const fadeSec = options?.retrigger
        ? 0.055
        : isLokiBespokeAnimatedRig && isStrikeClip
          ? clipKey === 'attack'
            ? 0.055
            : 0.075
          : 0.095;
      const startRatio =
        options?.retrigger && resolvedKey === 'attack'
          ? syncedComboStep % 2 === 1
            ? 0.055
            : 0.0
          : 0;
      if (!switchMixerClip(resolvedKey ?? clipKey, resolvedScale, loop, force, fadeSec, startRatio)) {
        switchMixerClip('idle', 1, true, false, 0.1, 0);
      }
    };

    let activeStretchLimb: StretchableLimb = 'none';
    let activeStretchAmount = 1;
    let stretchHoldTimer = 0;
    let stretchesDirty = false;

    const resetBoneStretches = () => {
      applyRecordedLimbStretch(restRig.rLowerArm, humanoidNodes.rHand, 1);
      applyRecordedLimbStretch(restRig.lLowerArm, humanoidNodes.lHand, 1);
      applyRecordedLimbStretch(restRig.rLowerLeg, humanoidNodes.rFoot, 1);
      applyRecordedLimbStretch(restRig.lLowerLeg, humanoidNodes.lFoot, 1);
      stretchesDirty = false;
    };

    const setLimbStretch = (limb: StretchableLimb, stretch: number) => {
      activeStretchLimb = limb;
      activeStretchAmount = limb === 'none' ? 1 : Math.max(1, stretch);
      stretchHoldTimer = limb === 'none' ? 0 : 0.14;
      resetBoneStretches();
      stretchesDirty = limb !== 'none' && stretch > 1.01;

      if (limb === 'rightArm') {
        applyRecordedLimbStretch(restRig.rLowerArm, humanoidNodes.rHand, stretch, 0.28);
      } else if (limb === 'leftArm') {
        applyRecordedLimbStretch(restRig.lLowerArm, humanoidNodes.lHand, stretch, 0.28);
      } else if (limb === 'bothArms') {
        applyRecordedLimbStretch(restRig.rLowerArm, humanoidNodes.rHand, stretch, 0.26);
        applyRecordedLimbStretch(restRig.lLowerArm, humanoidNodes.lHand, stretch, 0.26);
      } else if (limb === 'rightLeg') {
        applyRecordedLimbStretch(restRig.rLowerLeg, humanoidNodes.rFoot, stretch, 0.22);
      } else if (limb === 'leftLeg') {
        applyRecordedLimbStretch(restRig.lLowerLeg, humanoidNodes.lFoot, stretch, 0.22);
      }
    };

    const isLuffyGear4Model =
      isBoundmanModel || isSnakemanModel || fkLow === 'luffy_gear4';
    // Gear 5 stays pure full-white Sun God Nika; Gear 4 inherits equipped outfit garment colors & aura!
    const preserveBeastColors =
      isGear5Model ||
      (GIANT_AWAKENING_FORM_KEYS.has(fkLow) &&
        !isOutfitPreservingFormKey(fkLow) &&
        !isLuffyGear4Model);
    const applySkinVisualOverride = createSkinVisualOverrideApplier(
      modelRoot,
      avatarCostumeBounds,
      container,
      preserveBeastColors
    );

    let prevState: FighterState = 'idle';
    let prevAttackProgress = 0;
    let prevStrikeSide: 1 | -1 | 0 = 1;
    let prevMotionStyle = 'standard';

    return {
      format: ext,
      container,
      name: resolvedName,
      formKey: opts.formKey,
      sourceKey: opts.sourceKey,
      renderedHeight: desiredHeight,
      strikeNodes: fkLow === 'kaido_dragon' || fkLow === 'kaido_flamedragon'
        ? { ...humanoidNodes, head: container.getObjectByName('jaw_044') ?? humanoidNodes.head }
        : fkLow.startsWith('loki_') && fkLow.includes('dragon')
          ? {...humanoidNodes,head:container.getObjectByName('Jaw') ?? humanoidNodes.head}
          : humanoidNodes,
      vrm: vrmInstance,
      mixer,
      faceIndent,
      playClip,
      setLimbStretch,
      applySkinVisualOverride,
      rebindRestRig,
      update: (dt, elapsed, state, walkCycle, attackProgress, isGear5, strikeSide = 1, motionOpts) => {
        const isStrike = state === 'attack' || state === 'skill' || state === 'ultimate';
        const styleName = motionOpts?.motionStyle ?? 'standard';
        const inStartup = Boolean(motionOpts?.inStartup);
        const isGear5Active = isGear5 || isGear5Model;
        const isShowcaseMode = Boolean(motionOpts?.inShowcase || motionOpts?.gear5Emote);
        const requestedEmote = motionOpts?.gear5Emote ?? 'auto';
        const activeEmote: Gear5ShowcaseEmote | null =
          isGear5Active && state === 'idle' && isShowcaseMode
            ? requestedEmote === 'auto'
              ? GEAR5_EMOTE_CYCLE[Math.floor(elapsed / 3.6) % GEAR5_EMOTE_CYCLE.length]
              : requestedEmote
            : null;
        const isWheelRunShowcase = activeEmote === 'wheel_run';
        const wheelPhase =
          (isWheelRunShowcase ? elapsed * 18.5 : walkCycle * 3.1) *
          (state === 'dash' ? 1.35 : 1.0);
        const isGear2Active =
          !isHigherGearLuffyModel &&
          !isGear5Active &&
          (motionOpts?.isGear2 !== undefined ? Boolean(motionOpts.isGear2) : isGear2Form);
        const isGear2 = isGear2Active;
        const isSword = Boolean(motionOpts?.isSword);
        const isKicker = Boolean(motionOpts?.isKicker);
        const activeSanjiFlameTier = isSanjiForm
          ? (motionOpts?.sanjiFlameTier ?? initialSanjiTier)
          : 0;
        const isSanjiFlameActive = isSanjiForm && activeSanjiFlameTier >= 1;
        const isLocomotionState =
          state === 'idle' || state === 'move' || state === 'dash' || state === 'jump';
        const hasDistinctFormLocomotion =
          isBoundmanModel ||
          isSnakemanModel ||
          isGear2Active ||
          isGear5Active ||
          isZoroAwakenedModel ||
          isSanjiFlameActive;
        const hasAnimatedClipForLocomotionState =
          state === 'move'
            ? hasAnimatedRunClip
            : state === 'dash'
              ? hasAnimatedDashClip
              : state === 'jump'
                ? actionsByTag.has('jump')
                : actionsByTag.has('idle');
        const forceSkillPose =
          !isLokiBespokeAnimatedRig &&
          !isBeastNonHumanoid &&
          hasFullLimbRig &&
          (state === 'ultimate' ||
            (isStrike && styleName !== 'standard') ||
            (state === 'transform' && isGear2Active));
        const forceFormLocomotionPose =
          !isLokiBespokeAnimatedRig &&
          !isBeastNonHumanoid &&
          hasHumanoidRig &&
          isLocomotionState &&
          ((!mixer || !hasAnimatedRunClip) || (isGear5Active && isShowcaseMode && state === 'idle')) &&
          hasDistinctFormLocomotion;
        const forceProceduralLocomotion =
          !isLokiBespokeAnimatedRig &&
          !isBeastNonHumanoid &&
          hasHumanoidRig &&
          isLocomotionState &&
          (forceFormLocomotionPose ||
            !mixer ||
            (!hasAnimatedClipForLocomotionState &&
              (state === 'move' ||
                state === 'dash' ||
                !actionsByTag.has(state === 'idle' ? 'idle' : state))));
        const forceProceduralPose = forceSkillPose || forceProceduralLocomotion;
        const moveSpeedRatio = THREE.MathUtils.clamp(
          motionOpts?.moveSpeedRatio ?? 1.0,
          0.2,
          1.4
        );

        if (!isStrike) {
          clipTriggeredThisStrike = false;
        }
        const restartedStrike =
          isStrike &&
          (prevState !== state ||
            attackProgress < prevAttackProgress - 0.18 ||
            (strikeSide !== prevStrikeSide && !(isLokiBespokeAnimatedRig && activeStrikeTag==='attack_spin')) ||
            styleName !== prevMotionStyle);

        if (gear2HeatUniform) {
          if (!isGear2Active) {
            // Strictly 0.0 whenever Gear 2 is inactive so Base/Gear 3/Gear 4/Gear 5 never inherit pink heat glow
            gear2HeatUniform.value = 0.0;
          } else {
            const targetHeat = 0.95 + Math.sin(elapsed * 8.5) * 0.08;
            gear2HeatUniform.value = THREE.MathUtils.damp(
              gear2HeatUniform.value,
              targetHeat,
              10,
              dt
            );
          }
        }

        avatarCostumeBounds.uAvatarFootY.value = container.parent
          ? container.parent.position.y
          : 0;
        avatarCostumeBounds.uAvatarHeight.value =
          desiredHeight * Math.max(0.5, container.scale.y);

        if (sanjiLegFlameUniforms) {
          const targetTier = activeSanjiFlameTier;
          if (targetTier <= 0.01 && sanjiLegFlameUniforms.uSanjiLegFlame.value < 0.03) {
            sanjiLegFlameUniforms.uSanjiLegFlame.value = 0.0;
          } else {
            sanjiLegFlameUniforms.uSanjiLegFlame.value = THREE.MathUtils.damp(
              sanjiLegFlameUniforms.uSanjiLegFlame.value,
              targetTier,
              12,
              dt
            );
          }
          sanjiLegFlameUniforms.uSanjiFootY.value = container.parent
            ? container.parent.position.y
            : 0;
          sanjiLegFlameUniforms.uSanjiLegCutoff.value =
            desiredHeight * Math.max(0.5, container.scale.y) * 0.48;
          sanjiLegFlameUniforms.uSanjiTime.value = elapsed;
        }

        if (stretchHoldTimer > 0) {
          stretchHoldTimer = Math.max(0, stretchHoldTimer - dt);
          if (stretchHoldTimer === 0) {
            activeStretchLimb = 'none';
            activeStretchAmount = 1;
            resetBoneStretches();
          }
        }

        // 1. Drive embedded AnimationMixer clips if present (suppressed when forceProceduralPose overrides!)
        let clipMatchedState = false;
        if (mixer && !forceProceduralPose) {
          const speedRatio = THREE.MathUtils.clamp(motionOpts?.moveSpeedRatio ?? 1.0, 0.25, 1.5);
          const formTempo = isGear2Active
            ? 1.22
            : isSnakemanModel
              ? 1.16
              : isSanjiFlameActive
                ? activeSanjiFlameTier >= 2
                  ? 1.24
                  : 1.14
                : isZoroAwakenedModel
                  ? 1.12
                  : isBoundmanModel
                    ? 1.05
                    : 1.06;
          const runScale = THREE.MathUtils.clamp((0.48 + speedRatio * 0.76) * formTempo, 0.62, 1.75);
          const dashScale = THREE.MathUtils.clamp(1.45 * formTempo, 1.25, 2.05);
          const shouldAutoRetrigger = restartedStrike && !clipTriggeredThisStrike;
          if (state === 'move') {
            clipMatchedState = switchMixerClip('run', runScale, true, false, 0.13);
          } else if (state === 'dash') {
            clipMatchedState = switchMixerClip('dash', dashScale, true, false, 0.08);
          } else if (state === 'jump') {
            clipMatchedState = switchMixerClip('jump', 1.1, false, prevState !== 'jump', 0.09);
          } else if (state === 'guard' || state === 'perfect_guard') {
            clipMatchedState = switchMixerClip('guard', 0.8, true, false, 0.09);
          } else if (state === 'attack') {
            const targetTag = resolveDirectionalAttackTag(
              'attack',
              styleName,
              strikeSide,
              syncedComboStep
            );
            const resolvedAttackTag = toStrikeClipTag(targetTag, 'attack');
            const changedTag = resolvedAttackTag !== activeStrikeTag;
            activeStrikeTag = resolvedAttackTag;
            clipMatchedState = switchMixerClip(
              resolvedAttackTag,
              clipTriggeredThisStrike ? syncedStrikeTimeScale : 1.5,
              false,
              shouldAutoRetrigger || changedTag,
              0.055
            );
            clipTriggeredThisStrike = false;
          } else if (state === 'skill') {
            const targetTag = resolveDirectionalAttackTag(
              'skill',
              styleName,
              strikeSide,
              syncedComboStep
            );
            const resolvedSkillTag = toStrikeClipTag(targetTag, 'skill');
            const changedTag = resolvedSkillTag !== activeStrikeTag;
            activeStrikeTag = resolvedSkillTag;
            clipMatchedState = switchMixerClip(
              resolvedSkillTag,
              clipTriggeredThisStrike ? syncedStrikeTimeScale : 1.35,
              false,
              shouldAutoRetrigger || changedTag,
              changedTag ? 0.055 : 0.07
            );
            clipTriggeredThisStrike = false;
          } else if (state === 'ultimate') {
            activeStrikeTag = toStrikeClipTag(resolveDirectionalAttackTag('ultimate'),'ultimate');
            clipMatchedState = switchMixerClip(
              activeStrikeTag,
              clipTriggeredThisStrike ? syncedStrikeTimeScale : 1.18,
              false,
              shouldAutoRetrigger,
              0.075
            );
            clipTriggeredThisStrike = false;
          } else if (
            state === 'hitstun' ||
            state === 'launched' ||
            state === 'knockdown' ||
            state === 'ko'
          ) {
            clipMatchedState = switchMixerClip('hit', 1.15, false, prevState !== state, 0.07);
          } else {
            clipMatchedState = switchMixerClip('idle', 1.0, true, false, 0.15);
          }
          if (!clipMatchedState && state === 'move') {
            clipMatchedState = switchMixerClip('run', runScale, true, false, 0.13);
          }
          if (!clipMatchedState) {
            switchMixerClip('idle', 1.0, true, false, 0.15);
          }
          // Map baked Ragnir contact frames to combat time, including quick cancels.
          // A fixed playback speed cuts off the second half of short attacks.
          if (isLokiBespokeAnimatedRig && isStrike && activeAction && clipMatchedState) {
            const phase=THREE.MathUtils.clamp(attackProgress,0,1);
            const spin=activeStrikeTag==='attack_spin';
            const contact=activeStrikeTag==='attack_up' || activeStrikeTag==='attack_rl' ? .39 :
              activeStrikeTag==='ultimate' ? .57 : spin ? .31 : .49;
            const through=spin ? .83 : isBeastNonHumanoid ? .64 : .73;
            const flurry=spin && styleName==='gatling_storm';
            const frame=flurry && phase>=.28 && phase<.56
              ? .31+.52*(.5-.5*Math.cos(5*Math.PI*(phase-.28)/.28))
              : phase<.28 ? contact*phase/.28 :
              phase<.56 ? contact+(through-contact)*(phase-.28)/.28 :
              through+(1-through)*(phase-.56)/.44;
            activeAction.setEffectiveTimeScale(0);
            activeAction.time=frame*activeAction.getClip().duration;
          }
          mixer.update(dt);
          // The animated parent rotates around a displaced pivot. Cancel horizontal
          // drift in pivot space, leaving foot lift and strike motion intact.
          if (rogerPelvis) {
            modelHolder.position.copy(restOffset);
            if (state === 'move' || state === 'idle') {
              rogerPelvis.getWorldPosition(_tmpVecA);
              sakugaPivot.worldToLocal(_tmpVecA);
              modelHolder.position.x -= _tmpVecA.x;
              modelHolder.position.z -= _tmpVecA.z;
            }
          }
          lockRogerSwordInHand();
        } else if (mixer && forceProceduralPose) {
          clipTriggeredThisStrike = false;
        }

        const isRapidStyle =
          styleName === 'gatling_storm' ||
          styleName === 'storm_spiral' ||
          styleName === 'flurry_kick' ||
          styleName === 'flurry_kick_ult' ||
          styleName === 'combo_flurry_barrage';
        const k = 1 - Math.exp(-(isStrike ? 22 : 16) * dt);
        const poseK = 1 - Math.exp(-(isRapidStyle ? 38 : forceSkillPose ? 26 : isStrike ? 22 : 16) * dt);
        const breath = Math.sin(elapsed * 3.2);
        const resolvedStrikeSide: 1 | -1 | 0 =
          strikeSide === 0
            ? 0
            : strikeSide < 0
              ? -1
              : syncedComboStep % 2 === 1 && state === 'attack' && strikeSide === 1
                ? 1
                : 1;
        const dir =
          strikeSide < 0
            ? -1
            : strikeSide > 0
              ? 1
              : syncedComboStep % 2 === 1
                ? -1
                : 1;
        const p = THREE.MathUtils.clamp(attackProgress, 0, 1);
        let wind = 0;
        let swing = 0;
        if (isStrike) {
          const curve = evaluateSakugaStrikeCurve(p);
          wind = curve.windup;
          swing = curve.snap;
        }
        let hipsDropMeters = 0;

        // 2. Rigged Humanoid Bone Driver (when forceSkillPose / form locomotion is active OR no dedicated clip covers `state`)
        if (hasHumanoidRig && (forceProceduralPose || !clipMatchedState)) {
          if (stretchesDirty && !isStrike && activeStretchLimb === 'none') {
            resetBoneStretches();
          }
          const drop = restArmDropRad;
          // Outward arm roll that adapts cleanly to both T-pose (`drop > 0.25`) and arms-down A-pose (`drop ≈ 0`)
          const armGuardRollL = drop > 0.25 ? -drop * 0.56 : 0.22;
          const armMoveRollL = drop > 0.25 ? -drop * 0.65 : 0.16;

          if (state === 'move') {
            const speedMul = THREE.MathUtils.clamp(0.55 + moveSpeedRatio * 0.45, 0.45, 1.18);
            const s = Math.sin(walkCycle);
            const c = Math.cos(walkCycle);
            const doubleBounce = Math.abs(s);
            const lKneePhase = Math.sin(walkCycle - 1.15);
            const rKneePhase = -lKneePhase;
            // Asymmetric hip drive (stronger forward swing, controlled rear push) + phase-shifted knee & ankle
            const lHipAsym = -s * (0.70 + 0.12 * s) * speedMul;
            const rHipAsym = s * (0.70 - 0.12 * s) * speedMul;
            const lKneeBio = THREE.MathUtils.clamp(0.46 + lKneePhase * 0.62 * speedMul, 0.14, 1.38);
            const rKneeBio = THREE.MathUtils.clamp(0.46 + rKneePhase * 0.62 * speedMul, 0.14, 1.38);
            const lAnkleBio = (-s * 0.34 - c * 0.14) * speedMul;
            const rAnkleBio = (s * 0.34 + c * 0.14) * speedMul;

            if (isBoundmanModel) {
              // Gear 4 Boundman: Bounding mid-air sky-hop leaps (springing off the ground on every stride!)
              const hopCompress = 1 - doubleBounce;
              hipsDropMeters = hopCompress * 0.14 * speedMul;
              const bMoveRollL = drop > 0.25 ? -drop * 0.28 : 0.42;
              dampBoneContainerEuler(restRig.hips, 0.04, -s * 0.18 * speedMul, -c * 0.07, poseK);
              dampBoneContainerEuler(restRig.spine, 0.18 * speedMul + doubleBounce * 0.08, s * 0.18 * speedMul, c * 0.06, poseK);
              dampBoneContainerEuler(restRig.chest, -0.06 + doubleBounce * 0.04, s * 0.14 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.14 - doubleBounce * 0.05, -s * 0.12, c * 0.05, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.06 + s * 0.08, s * 0.10, 0.16, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.06 - s * 0.08, s * 0.10, -0.16, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, s * 0.68 * speedMul - 0.28, 0.18, bMoveRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -s * 0.68 * speedMul - 0.28, -0.18, -bMoveRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.84 - Math.max(0, -s) * 0.22, 0.28, -0.14, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.84 - Math.max(0, s) * 0.22, -0.28, 0.14, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.34 + lHipAsym * 0.78 - doubleBounce * 0.20, 0, 0.14, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.34 + rHipAsym * 0.78 - doubleBounce * 0.20, 0, -0.14, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, Math.max(0.44, lKneeBio * 0.75 + doubleBounce * 0.42), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, Math.max(0.44, rKneeBio * 0.75 + doubleBounce * 0.42), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, lAnkleBio * 0.85 + 0.12, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, rAnkleBio * 0.85 + 0.12, 0, 0, poseK);
            } else if (isSnakemanModel) {
              // Gear 4 Snakeman: Blistering low-profile aerodynamic assassin sprint
              hipsDropMeters = (0.11 + (1 - doubleBounce) * 0.05) * speedMul;
              const sRunRollL = drop > 0.25 ? -drop * 0.66 : 0.12;
              dampBoneContainerEuler(restRig.hips, 0.10, -s * 0.20 * speedMul, -c * 0.04, poseK);
              dampBoneContainerEuler(restRig.spine, 0.42 * speedMul + doubleBounce * 0.04, s * 0.22 * speedMul, c * 0.04, poseK);
              dampBoneContainerEuler(restRig.chest, 0.20 * speedMul, s * 0.16 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.46 * speedMul - doubleBounce * 0.03, -s * 0.14, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.08 + s * 0.08, 0.14, 0.04, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.14 - s * 0.08, -0.14, -0.04, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.62 + s * 0.36 * speedMul, 0.24, sRunRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.86 - s * 0.34 * speedMul, -0.18, -sRunRollL * 1.15, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.18 + Math.max(0, s) * 0.22, 0.30, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.38 - Math.max(0, -s) * 0.22, -0.14, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.22 + lHipAsym * 1.08, 0, 0.05, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.22 + rHipAsym * 1.08, 0, -0.05, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, Math.min(1.42, lKneeBio * 1.08), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, Math.min(1.42, rKneeBio * 1.08), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, lAnkleBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, rAnkleBio, 0, 0, poseK);
            } else if (isGear5Active) {
              // Iconic Gear 5 Sun God Nika cartoon wheel-crank sprint: high-knee rotary legs & wide windmill arms!
              const wSinL = Math.sin(wheelPhase);
              const wCosL = Math.cos(wheelPhase);
              const wSinR = -wSinL;
              const wCosR = -wCosL;
              const wheelArmRollL = drop > 0.25 ? -drop * 0.38 : 0.36;
              hipsDropMeters = 0.05;
              dampBoneContainerEuler(restRig.hips, 0.10, -wSinL * 0.20 * speedMul, -wCosL * 0.08, poseK);
              dampBoneContainerEuler(restRig.spine, 0.34, wSinL * 0.24 * speedMul, wCosL * 0.07, poseK);
              dampBoneContainerEuler(restRig.chest, 0.16, wSinL * 0.18 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.30, -wSinL * 0.14, wCosL * 0.10, poseK);
              dampBoneContainerEuler(lShoulderRest, wSinL * 0.16, wSinL * 0.14, 0.12, poseK);
              dampBoneContainerEuler(rShoulderRest, wSinR * 0.16, wSinL * 0.14, -0.12, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, wSinL * 1.15 * speedMul - 0.32, 0.24, wheelArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, wSinR * 1.15 * speedMul - 0.32, -0.24, -wheelArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.05 - Math.max(0, -wSinL) * 0.36, 0.28, -0.14, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -1.05 - Math.max(0, -wSinR) * 0.36, -0.28, 0.14, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.45 - wSinL * 1.15, 0, 0.09, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.45 - wSinR * 1.15, 0, -0.09, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, Math.max(0.28, 0.85 + wCosL * 0.72), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, Math.max(0.28, 0.85 + wCosR * 0.72), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, -0.25 + wCosL * 0.42, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, -0.25 + wCosR * 0.42, 0, 0, poseK);
            } else if (isGear2Active) {
              // Gear 2: Low explosive sprinter drive coiled for Soru Jet bursts!
              hipsDropMeters = (0.12 + (1 - doubleBounce) * 0.05) * speedMul;
              dampBoneContainerEuler(restRig.hips, 0.09, -s * 0.18 * speedMul, -c * 0.04, poseK);
              dampBoneContainerEuler(restRig.spine, 0.38 * speedMul + doubleBounce * 0.04, s * 0.22 * speedMul, c * 0.03, poseK);
              dampBoneContainerEuler(restRig.chest, 0.18 * speedMul, s * 0.18 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.40 * speedMul, -s * 0.12, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, s * 0.12, s * 0.12, 0.04, poseK);
              dampBoneContainerEuler(rShoulderRest, -s * 0.12, s * 0.12, -0.04, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, s * 1.02 * speedMul - 0.10, 0.10, armMoveRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -s * 1.02 * speedMul - 0.10, -0.10, -armMoveRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.14 - Math.max(0, -s) * 0.28, 0.22, -0.08, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -1.14 - Math.max(0, s) * 0.28, -0.22, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.20 + lHipAsym * 1.06, 0, 0.06, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.20 + rHipAsym * 1.06, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, Math.min(1.42, lKneeBio * 1.06), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, Math.min(1.42, rKneeBio * 1.06), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, lAnkleBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, rAnkleBio, 0, 0, poseK);
            } else if (isZoroAwakenedModel) {
              // Zoro King of Hell / Asura: Aggressive forward sword-ready predator rush
              hipsDropMeters = (0.08 + (1 - doubleBounce) * 0.04) * speedMul;
              const zMoveRollL = drop > 0.25 ? -drop * 0.38 : 0.32;
              dampBoneContainerEuler(restRig.hips, 0.08, -s * 0.14 * speedMul, -c * 0.03, poseK);
              dampBoneContainerEuler(restRig.spine, 0.34 * speedMul + doubleBounce * 0.03, s * 0.12 * speedMul, c * 0.02, poseK);
              dampBoneContainerEuler(restRig.chest, 0.16 * speedMul, s * 0.10 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.34 * speedMul, -s * 0.08, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.06, -0.08, 0.10, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.08, 0.08, -0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.38 + s * 0.22 * speedMul, -0.22, zMoveRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.54 - s * 0.22 * speedMul, 0.24, -zMoveRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.52, 0.18, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.44, -0.18, 0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.18 + lHipAsym, 0, 0.05, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.18 + rHipAsym, 0, -0.05, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, lKneeBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, rKneeBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, lAnkleBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, rAnkleBio, 0, 0, poseK);
            } else if (isSanjiFlameActive) {
              // Sanji Diable / Ifrit Jambe: Hyper-agile martial-kicker footwork
              const tempo = activeSanjiFlameTier >= 2 ? 1.18 : 1.08;
              const ss = Math.sin(walkCycle * tempo);
              const sc = Math.cos(walkCycle * tempo);
              const sStep = Math.abs(ss);
              const sKneePhase = Math.sin(walkCycle * tempo - 1.15);
              const slHip = -ss * (0.70 + 0.12 * ss) * speedMul * 1.06;
              const srHip = ss * (0.70 - 0.12 * ss) * speedMul * 1.06;
              const slKnee = THREE.MathUtils.clamp(0.48 + sKneePhase * 0.66 * speedMul, 0.15, 1.44);
              const srKnee = THREE.MathUtils.clamp(0.48 - sKneePhase * 0.66 * speedMul, 0.15, 1.44);
              const slAnkle = (-ss * 0.36 - sc * 0.14) * speedMul;
              const srAnkle = (ss * 0.36 + sc * 0.14) * speedMul;
              hipsDropMeters = (0.05 + (1 - sStep) * 0.045) * speedMul;
              const sArmRollL = drop > 0.25 ? -drop * 0.62 : 0.12;
              dampBoneContainerEuler(restRig.hips, 0.06, -ss * 0.22 * speedMul, -sc * 0.05, poseK);
              dampBoneContainerEuler(restRig.spine, 0.30 * speedMul + sStep * 0.04, ss * 0.24 * speedMul, sc * 0.04, poseK);
              dampBoneContainerEuler(restRig.chest, 0.14 * speedMul, ss * 0.18 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.30 * speedMul, -ss * 0.16, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.06, -0.04, 0.04, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.06, 0.04, -0.04, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.44 + ss * 0.24 * speedMul, -0.12, sArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.44 - ss * 0.24 * speedMul, 0.12, -sArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.56, 0.16, -0.06, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.56, -0.16, 0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.22 + slHip, 0, 0.06, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.22 + srHip, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, slKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, srKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, slAnkle, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, srAnkle, 0, 0, poseK);
            } else {
              // Natural biomechanical anime sprint for all `!hasAnimatedRunClip` / `!mixer` humanoids
              hipsDropMeters = (0.02 + (1 - doubleBounce) * 0.06) * speedMul;
              dampBoneContainerEuler(restRig.hips, 0.04, -s * 0.18 * speedMul, -c * 0.04, poseK);
              dampBoneContainerEuler(restRig.spine, 0.22 * speedMul + doubleBounce * 0.04, s * 0.20 * speedMul, c * 0.03, poseK);
              dampBoneContainerEuler(restRig.chest, 0.11 * speedMul, s * 0.16 * speedMul, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.22 * speedMul, -s * 0.10, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, s * 0.08, s * 0.10, 0.04, poseK);
              dampBoneContainerEuler(rShoulderRest, -s * 0.08, s * 0.10, -0.04, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, s * 0.78 * speedMul - 0.12, 0.08, armMoveRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -s * 0.78 * speedMul - 0.12, -0.08, -armMoveRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.95 - Math.max(0, -s) * 0.30, 0.20, -0.08, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.95 - Math.max(0, s) * 0.30, -0.20, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.14 + lHipAsym, 0, 0.04, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.14 + rHipAsym, 0, -0.04, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, lKneeBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, rKneeBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, lAnkleBio, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, rAnkleBio, 0, 0, poseK);
            }
          } else if (state === 'dash') {
            const dashPhase = walkCycle * 1.25;
            const s = Math.sin(dashPhase);
            const c = Math.cos(dashPhase);
            const dKneePhase = Math.sin(dashPhase - 1.15);
            const dlHip = -s * (0.72 + 0.14 * s);
            const drHip = s * (0.72 - 0.14 * s);
            const dlKnee = THREE.MathUtils.clamp(0.52 + dKneePhase * 0.64, 0.20, 1.42);
            const drKnee = THREE.MathUtils.clamp(0.52 - dKneePhase * 0.64, 0.20, 1.42);
            const dlAnkle = -s * 0.38 - c * 0.14;
            const drAnkle = s * 0.38 + c * 0.14;
            if (isBoundmanModel) {
              // Gear 4 Boundman: Elastic Geppo Cannonball Sky-Hop Dash!
              const dashHop = Math.abs(Math.sin(elapsed * 8.4));
              hipsDropMeters = (1 - dashHop) * 0.10;
              const bDashRollL = drop > 0.25 ? -drop * 0.24 : 0.44;
              dampBoneContainerEuler(restRig.hips, 0.10, -s * 0.12, Math.sin(elapsed * 6) * 0.05, poseK);
              dampBoneContainerEuler(restRig.spine, 0.36 + dashHop * 0.06, s * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.04, s * 0.08, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.34, -s * 0.08, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.04, 0, 0.18, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.04, 0, -0.18, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.36, -0.20, bDashRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.36, 0.20, -bDashRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.74, 0.22, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.74, -0.22, 0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.58 - dashHop * 0.26, 0, 0.16, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.44 + dashHop * 0.18, 0, -0.16, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.92 + dashHop * 0.28, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.78 + dashHop * 0.24, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, 0.26, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, 0.26, 0, 0, poseK);
            } else if (isSnakemanModel) {
              // Gear 4 Snakeman: Blistering Black Mamba aerodynamic assassin dash!
              hipsDropMeters = 0.16;
              const sDashRollL = drop > 0.25 ? -drop * 0.62 : 0.14;
              dampBoneContainerEuler(restRig.hips, 0.14, -s * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.56, s * 0.16, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.24, s * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.58, -s * 0.10, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.06, 0.12, 0.06, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.18, -0.12, -0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.52, 0.26, sDashRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 1.04, -0.22, -sDashRollL * 1.2, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.16, 0.28, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.28, -0.14, 0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.26 + dlHip, 0, 0.06, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.26 + drHip, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, dlKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, drKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, dlAnkle, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, drAnkle, 0, 0, poseK);
            } else if (isGear5Active) {
              // Exhilarating Nika Rubber Sky-Dash: full cartoon wheel-crank legs + wide swept windmill arms!
              hipsDropMeters = 0.06;
              const wSinL = Math.sin(wheelPhase);
              const wCosL = Math.cos(wheelPhase);
              const wSinR = -wSinL;
              const wCosR = -wCosL;
              const dashRoll = Math.sin(elapsed * 10.5) * 0.07;
              const dashArmRollL = drop > 0.25 ? -drop * 0.34 : 0.44;
              dampBoneContainerEuler(restRig.hips, 0.14, -wSinL * 0.18, dashRoll, poseK);
              dampBoneContainerEuler(restRig.spine, 0.46 + Math.sin(elapsed * 12) * 0.04, wSinL * 0.20, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.24, wSinL * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.44, -wSinL * 0.12, Math.sin(elapsed * 8) * 0.09, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.16, 0, 0.14, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.16, 0, -0.14, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.82 + wSinL * 0.45, -0.26, dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.82 + wSinR * 0.45, 0.26, -dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.58, 0.20, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.58, -0.20, 0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.45 - wSinL * 1.15, 0, 0.09, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.45 - wSinR * 1.15, 0, -0.09, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, Math.max(0.28, 0.85 + wCosL * 0.72), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, Math.max(0.28, 0.85 + wCosR * 0.72), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, -0.25 + wCosL * 0.42, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, -0.25 + wCosR * 0.42, 0, 0, poseK);
            } else if (isGear2Active) {
              // Gear 2: Explosive Soru Jet-Burst dash!
              hipsDropMeters = 0.15;
              dampBoneContainerEuler(restRig.hips, 0.12, -s * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.54, s * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.22, s * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.54, -s * 0.08, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.14, 0, 0.08, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.14, 0, -0.08, poseK);
              const dashArmRollL = drop > 0.25 ? -drop * 0.52 : 0.26;
              dampBoneContainerEuler(restRig.lUpperArm, 0.84, -0.18, dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.84, 0.18, -dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.44, 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.44, -0.14, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.24 + dlHip, 0, 0.06, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.24 + drHip, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, dlKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, drKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, dlAnkle, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, drAnkle, 0, 0, poseK);
            } else if (isZoroAwakenedModel) {
              // Zoro King of Hell / Asura: Razor-low Shishi Sonson / Onigiri sword-ready iai blitz!
              hipsDropMeters = 0.14;
              const zDashRollL = drop > 0.25 ? -drop * 0.34 : 0.36;
              dampBoneContainerEuler(restRig.hips, 0.10, -0.14, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.52, -0.10, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.24, -0.08, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.52, 0.14, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.12, -0.10, 0.12, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.14, 0.10, -0.12, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.62, -0.26, zDashRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.84, 0.28, -zDashRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.42, 0.18, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.34, -0.18, 0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.24 + dlHip * 0.92, 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.24 + drHip * 0.92, 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, dlKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, drKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, dlAnkle, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, drAnkle, 0, 0, poseK);
            } else if (isSanjiFlameActive) {
              // Sanji Diable / Ifrit Jambe: Vanishing-speed Sky Walk martial flash dash!
              const ssPhase = walkCycle * 1.55;
              const ss = Math.sin(ssPhase);
              const sc = Math.cos(ssPhase);
              const sKneeP = Math.sin(ssPhase - 1.15);
              hipsDropMeters = 0.08;
              const sDashRollL = drop > 0.25 ? -drop * 0.58 : 0.16;
              dampBoneContainerEuler(restRig.hips, 0.10, -ss * 0.18, Math.sin(elapsed * 11) * 0.04, poseK);
              dampBoneContainerEuler(restRig.spine, 0.46, ss * 0.16, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.20, ss * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.44, -ss * 0.10, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.12, 0, 0.06, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.12, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.72, -0.14, sDashRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.72, 0.14, -sDashRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.42, 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.42, -0.12, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.26 - ss * (0.76 + 0.14 * ss), 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.26 + ss * (0.76 - 0.14 * ss), 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, THREE.MathUtils.clamp(0.54 + sKneeP * 0.68, 0.22, 1.46), 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, THREE.MathUtils.clamp(0.54 - sKneeP * 0.68, 0.22, 1.46), 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, -ss * 0.38 - sc * 0.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, ss * 0.38 + sc * 0.14, 0, 0, poseK);
            } else {
              hipsDropMeters = 0.08;
              dampBoneContainerEuler(restRig.hips, 0.08, -s * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.38, s * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.18, s * 0.12, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.36, -s * 0.08, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.10, 0, 0.08, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.10, 0, -0.08, poseK);
              const dashArmRollL = drop > 0.25 ? -drop * 0.52 : 0.26;
              dampBoneContainerEuler(restRig.lUpperArm, 0.64, -0.16, dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.64, 0.16, -dashArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.48, 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.48, -0.14, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.20 + dlHip, 0, 0.05, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.20 + drHip, 0, -0.05, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, dlKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, drKnee, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lFoot, dlAnkle, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rFoot, drAnkle, 0, 0, poseK);
            }
          } else if (isStrike) {
            dampBoneContainerEuler(lShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(rShoulderRest, 0, 0, 0, poseK);
            let kickFootR = 0;
            let kickFootL = 0;
            const power = state === 'ultimate' ? 1.24 : state === 'skill' ? 1.12 : 1.0;

            if (styleName === 'gatling_storm') {
              // Rooted wide horse-stance + forward torso lean + 56 rad/s rapid alternating double-arm piston punches!
              hipsDropMeters = 0.24;
              const twist = Math.sin(elapsed * 56);
              dampBoneContainerEuler(restRig.hips, 0, twist * 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.30, twist * 0.36, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.14, twist * 0.24, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.28, -twist * 0.28, 0, poseK);
              dampBoneContainerEuler(
                restRig.lUpperArm,
                -1.45 - twist * 0.34,
                0.14 * twist,
                -drop * 0.22,
                poseK
              );
              dampBoneContainerEuler(
                restRig.rUpperArm,
                -1.45 + twist * 0.34,
                0.14 * twist,
                drop * 0.22,
                poseK
              );
              dampBoneContainerEuler(restRig.lLowerArm, -0.92 + twist * 0.84, 0.18, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.92 - twist * 0.84, -0.18, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.68, 0, -0.26, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.68, 0, 0.26, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.82, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.82, 0, 0, poseK);
            } else if (styleName === 'storm_spiral') {
              // Corkscrew upward twist + alternating high upward-angled rapid punches (Gomu Gomu no Storm!)
              hipsDropMeters = 0.12;
              const spiralTwist = Math.sin(elapsed * 52);
              dampBoneContainerEuler(restRig.hips, 0, spiralTwist * 0.2, 0, poseK);
              dampBoneContainerEuler(
                restRig.spine,
                -0.18,
                spiralTwist * 0.48,
                Math.cos(elapsed * 26) * 0.12,
                poseK
              );
              dampBoneContainerEuler(restRig.chest, -0.14, spiralTwist * 0.34, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.16, -spiralTwist * 0.32, 0, poseK);
              dampBoneContainerEuler(
                restRig.lUpperArm,
                -2.05 - spiralTwist * 0.38,
                0.22,
                -drop * 0.2,
                poseK
              );
              dampBoneContainerEuler(
                restRig.rUpperArm,
                -2.05 + spiralTwist * 0.38,
                -0.22,
                drop * 0.2,
                poseK
              );
              dampBoneContainerEuler(restRig.lLowerArm, -0.82 + spiralTwist * 0.74, 0.14, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.82 - spiralTwist * 0.74, -0.14, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.42, 0, -0.18, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.28, 0, 0.18, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.58, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.48, 0, 0, poseK);
            } else if (styleName === 'twin_bazooka') {
              if (inStartup) {
                // Pull BOTH arms far back behind shoulders + chest pitched forward
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.42, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.20, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.34, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 1.22, -0.15, -drop * 0.25, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 1.22, 0.15, drop * 0.25, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.55, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.38, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.68, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.25, 0, 0, poseK);
              } else {
                // Slam BOTH palms straight ahead simultaneously!
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.46, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -1.62, 0.14, -drop * 0.12, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.62, -0.14, drop * 0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.42, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.48, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.52, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.18, 0, 0, poseK);
              }
            } else if (styleName === 'thumb_blow_giant' || styleName === 'thumb_blow_corkscrew') {
              if (inStartup) {
                // Canonical Hone Fusen: raise right forearm so thumb sits near mouth
                dampBoneContainerEuler(restRig.hips, 0, -0.18, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.24, -0.14, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.12, -0.1, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.18, -0.12, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.45, -0.45, drop * 0.18, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -2.05, -0.32, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.35, 0.15, -drop * 0.65, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.85, 0.2, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.35, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.22, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.45, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.35, 0, 0, poseK);
              } else {
                // Full-body rotational heave driving colossal punch forward!
                dampBoneContainerEuler(restRig.hips, 0, 0.36, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.44, 0.72, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.22, 0.42, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.28, -0.58, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.64, 0.16, drop * 0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.72, 0, -drop * 0.52, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.92, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.56, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.48, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.62, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.22, 0, 0, poseK);
              }
            } else if (styleName === 'giant_leg_axe') {
              if (inStartup) {
                // Raise kicking leg high skyward!
                kickFootR = 0.48;
                dampBoneContainerEuler(restRig.hips, 0, -0.35, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.58, -0.28, -0.22, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, -0.14, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28, 0.22, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -2.52, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.12, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.12, 0, -0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.32, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.42, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.35, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.35, 0, 0, poseK);
              } else {
                // Cleave vertically down!
                const slamT = THREE.MathUtils.clamp((p - 0.26) / 0.56, 0, 1);
                const legPitch =
                  slamT < 0.32
                    ? -2.62
                    : THREE.MathUtils.lerp(-2.62, 0.22, (slamT - 0.32) / 0.68);
                const torsoPitch = slamT < 0.32 ? -0.52 : 0.60;
                kickFootR = 0.55;
                dampBoneContainerEuler(restRig.hips, 0, 0.42, 0, poseK);
                dampBoneContainerEuler(restRig.spine, torsoPitch, 0.26, -0.26, poseK);
                dampBoneContainerEuler(restRig.chest, torsoPitch * 0.4, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -torsoPitch * 0.5, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, legPitch, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.28, 0, -0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.55, 0, -drop * 0.38, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.62, 0, drop * 0.38, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.28, 0, 0, poseK);
              }
            } else if (styleName === 'flurry_kick') {
              // Black Leg rapid alternating roundhouse barrage: strong sideways hip pivot + counter-lean!
              const kickWave = Math.sin(elapsed * 44);
              kickFootR = kickWave > 0 ? 0.55 : 0;
              kickFootL = kickWave < 0 ? 0.55 : 0;
              dampBoneContainerEuler(restRig.hips, 0, kickWave * 0.98, 0, poseK);
              dampBoneContainerEuler(restRig.spine, -0.56, kickWave * 0.68, -kickWave * 0.34, poseK);
              dampBoneContainerEuler(restRig.chest, -0.18, kickWave * 0.32, 0, poseK);
              dampBoneContainerEuler(restRig.head, 0.32, -kickWave * 0.72, 0, poseK);
              dampBoneContainerEuler(
                restRig.rUpperLeg,
                kickWave > 0 ? -1.96 * kickWave : 0.28,
                kickWave > 0 ? 0.25 : 0,
                kickWave > 0 ? 0.58 * kickWave : 0.14,
                poseK
              );
              dampBoneContainerEuler(
                restRig.lUpperLeg,
                kickWave < 0 ? 1.96 * kickWave : 0.28,
                kickWave < 0 ? -0.25 : 0,
                kickWave < 0 ? 0.58 * kickWave : -0.14,
                poseK
              );
              dampBoneContainerEuler(restRig.rLowerLeg, kickWave > 0 ? 0.10 : 0.72, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, kickWave < 0 ? 0.10 : 0.72, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.42, 0, -drop * 0.42, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.42, 0, drop * 0.42, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.35, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.35, 0, 0, poseK);
            } else if (styleName === 'flurry_kick_ult') {
              // Airborne cyclone tornado (0..0.62) -> crushing downward meteor plasma heel drop (0.62..1.0)!
              if (p < 0.62) {
                const kickWave = Math.sin(elapsed * 48);
                kickFootR = kickWave > 0 ? 0.55 : 0.25;
                kickFootL = kickWave < 0 ? 0.55 : 0.25;
                dampBoneContainerEuler(restRig.hips, 0, kickWave * 1.08, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.58, kickWave * 0.62, -kickWave * 0.36, poseK);
                dampBoneContainerEuler(restRig.chest, -0.20, kickWave * 0.28, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.30, -kickWave * 0.64, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  kickWave > 0 ? -2.18 * kickWave : 0.35,
                  0.22,
                  0.58,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  kickWave < 0 ? 2.18 * kickWave : 0.35,
                  -0.22,
                  -0.58,
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.10, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.45, 0, -drop * 0.52, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.45, 0, drop * 0.52, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.32, 0, 0, poseK);
              } else {
                kickFootR = 0.55;
                dampBoneContainerEuler(restRig.hips, 0, 0.85, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.56, 0.28, -0.28, poseK);
                dampBoneContainerEuler(restRig.chest, 0.26, 0.12, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.38, -0.24, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -2.02, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.48, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.54, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.65, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.65, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.30, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.30, 0, 0, poseK);
              }
            } else if (styleName === 'handstand_spin') {
              // Upside-down Party Table Kick Course! Paired with sakugaPivot inverted tilt + 720° Y spin
              kickFootR = 0.55;
              kickFootL = 0.55;
              dampBoneContainerEuler(restRig.hips, 0, 0.35 * dir, 0, poseK);
              dampBoneContainerEuler(restRig.spine, -0.24, 0, 0, poseK);
              dampBoneContainerEuler(restRig.chest, -0.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, 0.32, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -2.92, 0, -drop * 0.18, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -2.92, 0, drop * 0.18, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.08, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.08, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.38, -0.22, -1.16, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.38, 0.22, 1.16, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.08, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
            } else if (styleName === 'vertical_split_kick') {
              // 180° Anti-Manner vertical standing split sky-kick launcher!
              kickFootR = 0.55 * swing;
              dampBoneContainerEuler(restRig.hips, 0, 1.05 * dir * swing, 0, poseK);
              dampBoneContainerEuler(restRig.spine, -0.66 * swing, 0.32 * swing * dir, -0.38 * dir * swing, poseK);
              dampBoneContainerEuler(restRig.chest, -0.24 * swing, 0.16 * swing * dir, 0, poseK);
              dampBoneContainerEuler(restRig.head, 0.34 * swing, -0.62 * swing * dir, 0, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -2.72 * swing, 0.25 * swing, 0.24, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.06, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, 0.28 * swing, 0, -0.14, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.42, 0, -drop * 0.42, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.48, 0, drop * 0.42, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
            } else if (styleName === 'sky_meteor_drop') {
              if (inStartup) {
                // Airborne tuck/spin while soaring skyward!
                if (isKicker) kickFootR = 0.45;
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.44, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -1.15, 0, -0.18, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -1.15, 0, 0.18, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 1.65, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 1.65, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.45, 0, -drop * 0.62, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, isKicker ? 0.48 : -2.65, 0, drop * 0.62, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.35, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.35, 0, 0, poseK);
              } else {
                // Steep meteor dive kick or colossal overhead weapon/fist plunge!
                if (isKicker) {
                  kickFootR = 0.55;
                  dampBoneContainerEuler(restRig.hips, 0, 0.72 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.62, 0.24 * dir, -0.22 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.28, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.44, -0.32 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -1.96, 0.22, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, 0.48, 0, -0.16, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.72, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.72, 0, -drop * 0.45, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.72, 0, drop * 0.45, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.25, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.25, 0, 0, poseK);
                } else {
                  dampBoneContainerEuler(restRig.hips, 0, 0.16, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.56, 0.12, 0, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.28, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.42, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -1.85, -0.2, drop * 0.2, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -1.65, 0.2, -drop * 0.2, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.48, 0, -0.16, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.42, 0, 0.16, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.75, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.55, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.22, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.22, 0, 0, poseK);
                }
              }
            } else if (styleName === 'soru_blink') {
              if (inStartup) {
                // Ultra-low compressed Soru vanish crouch
                hipsDropMeters = 0.32;
                dampBoneContainerEuler(restRig.hips, 0, -0.28, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.52, -0.35, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.24, -0.18, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.48, 0.25, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.68, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.68, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.52, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.52, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.86, 0, -0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.42, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 1.05, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.55, 0, 0, poseK);
              } else if (isKicker) {
                // Vanish spinning rear-heel plasma detonation kick!
                kickFootR = 0.55;
                dampBoneContainerEuler(restRig.hips, 0, 1.15 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.60, 0.68 * dir, -0.42 * dir, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, 0.32 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28, -0.82 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -2.08, 0.24 * dir, 0.46, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.25, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.44, 0, -drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.48, 0, drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.28, 0, 0, poseK);
              } else {
                // Instantaneous iai/palm flash execution behind opponent!
                dampBoneContainerEuler(restRig.hips, 0, 0.48 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.44, 1.02 * dir, -0.15 * dir, poseK);
                dampBoneContainerEuler(restRig.chest, 0.2, 0.48 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.34, -0.82 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.58, -0.85 * dir, drop * 0.72, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.15, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.58, 0, -drop * 0.55, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.68, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.52, 0, -0.18, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.52, 0, 0.18, poseK);
              }
            } else if (styleName === 'thunder_bagua_blitz') {
              if (inStartup) {
                hipsDropMeters = 0.24;
                dampBoneContainerEuler(restRig.hips, 0, -0.42, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.38, -0.78, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.18, -0.42, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.32, 0.68, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.62, -0.35, drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, isKicker ? -0.42 : -1.15, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, isKicker ? 0.52 : -0.65, 0.35, -drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.42, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.68, 0, -0.2, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.42, 0, 0.2, poseK);
              } else {
                if (isKicker) {
                  kickFootR = 0.55;
                  dampBoneContainerEuler(restRig.hips, 0, 1.12 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.62, 0.65 * dir, -0.40 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.22, 0.32 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.head, 0.30, -0.78 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -1.94, 0.25 * dir, 0.52, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, 0.46, 0, -0.16, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.34, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.56, 0, -drop * 0.45, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.56, 0, drop * 0.45, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
                } else {
                  dampBoneContainerEuler(restRig.hips, 0, 0.48 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.48, 0.96 * dir, -0.16 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.24, 0.48 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.36, -0.78 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -1.64, -0.45 * dir, drop * 0.55, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.12, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -1.12, 0.45 * dir, -drop * 0.55, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.38, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.58, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.52, 0, 0.18, poseK);
                }
              }
            } else if (styleName === 'overhead_cleave') {
              if (isKicker) {
                if (inStartup) {
                  kickFootR = 0.45;
                  dampBoneContainerEuler(restRig.hips, 0, -0.42 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.56, -0.24 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.20, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, 0.24, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -2.56, 0.18, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, 0.14, 0, -0.14, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.36, 0, -drop * 0.42, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.42, 0, drop * 0.42, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.28, 0, 0, poseK);
                } else {
                  hipsDropMeters = 0.16;
                  kickFootR = 0.55;
                  const slamT = THREE.MathUtils.clamp((p - 0.26) / 0.56, 0, 1);
                  dampBoneContainerEuler(restRig.hips, 0, 0.68 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.56, 0.28 * dir, -0.24 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.24, 0.12 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.38, -0.20 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, THREE.MathUtils.lerp(-2.56, 0.22, slamT), 0, 0.14, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.42, 0, -0.16, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.52, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.58, 0, -drop * 0.42, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.58, 0, drop * 0.42, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
                }
              } else if (inStartup) {
                dampBoneContainerEuler(restRig.hips, 0, -0.2, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.42, -0.25, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -2.68, 0.15, -drop * 0.25, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -2.68, -0.15, drop * 0.25, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.36, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.24, 0, 0.16, poseK);
              } else {
                hipsDropMeters = 0.18;
                dampBoneContainerEuler(restRig.hips, 0, 0.24, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.62, 0.28, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.28, 0.14, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.42, -0.18, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.45, 0.25, -drop * 0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.45, -0.25, drop * 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.62, 0, -0.2, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.36, 0, 0.2, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.78, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.42, 0, 0, poseK);
              }
            } else if (styleName === 'spin_sweep') {
              // 360-deg whip kick / spinning tornado sweep!
              hipsDropMeters = 0.12;
              if (isKicker) kickFootR = 0.55;
              dampBoneContainerEuler(restRig.hips, 0, (isKicker ? 1.15 : 0.35) * dir, 0, poseK);
              dampBoneContainerEuler(restRig.spine, isKicker ? -0.58 : -0.24, 0.52 * dir, -0.38 * dir, poseK);
              dampBoneContainerEuler(restRig.chest, isKicker ? -0.18 : -0.1, 0.28 * dir, 0, poseK);
              dampBoneContainerEuler(restRig.head, isKicker ? 0.26 : 0.14, -0.55 * dir, 0, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -1.72, 0.24 * dir, 0.72, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.28, 0, -0.18, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.42, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, isKicker ? 0.48 : -0.4, 0, -drop * (isKicker ? 0.45 : 0.85), poseK);
              dampBoneContainerEuler(restRig.rUpperArm, isKicker ? 0.48 : -0.4, 0, drop * (isKicker ? 0.45 : 0.85), poseK);
              dampBoneContainerEuler(restRig.lLowerArm, isKicker ? -0.24 : -0.45, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, isKicker ? -0.24 : -0.45, 0, 0, poseK);
            } else if (styleName === 'sword_iaido') {
              if (inStartup) {
                // Coiled scabbard crouch on startup
                hipsDropMeters = 0.24;
                dampBoneContainerEuler(restRig.hips, 0, -0.45, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.52, -0.88, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.22, -0.45, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.38, 0.72, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.38, -0.55, drop * 0.25, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.35, -0.45, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.55, 0.65, -drop * 0.2, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -1.05, 0.55, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.78, 0, -0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.48, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.92, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.45, 0, 0, poseK);
              } else {
                // Razor-sharp diagonal cross-body slash follow-through!
                dampBoneContainerEuler(restRig.hips, 0, 0.48 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.42, 1.05 * dir, -0.18 * dir, poseK);
                dampBoneContainerEuler(restRig.chest, 0.18, 0.52 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.32, -0.85 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.52, -0.95 * dir, drop * 0.78, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -1.28, 0.75 * dir, -drop * 0.72, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.52, 0, -0.18, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.52, 0, 0.18, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.62, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.24, 0, 0, poseK);
              }
            } else if (styleName === 'sword_iaido_ult') {
              if (p < 0.38) {
                // Coiled sword-draw crouch (0..0.38)
                hipsDropMeters = 0.34;
                dampBoneContainerEuler(restRig.hips, 0, -0.48, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.48, -0.82, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.24, -0.45, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.42, 0.76, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.42, -0.62, drop * 0.18, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.48, -0.52, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.48, 0.72, -drop * 0.18, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -1.18, 0.58, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.88, 0, -0.24, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.54, 0, 0.24, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 1.02, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.52, 0, 0, poseK);
              } else if (p < 0.72) {
                // Blistering forward dash-through double-cross slash (0.38..0.72)!
                hipsDropMeters = 0.16;
                dampBoneContainerEuler(restRig.hips, 0, 0.58 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.42, 1.45 * dir, -0.22 * dir, poseK);
                dampBoneContainerEuler(restRig.chest, 0.22, 0.58 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.34, -0.95 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -1.62, -1.15 * dir, drop * 0.85, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.12, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -1.42, 1.05 * dir, -drop * 0.82, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.64, 0, -0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.58, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.72, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.26, 0, 0, poseK);
              } else {
                // Iconic low anime post-slash sheathe freeze-pose (0.72..1.0)!
                hipsDropMeters = 0.28;
                dampBoneContainerEuler(restRig.hips, 0, 0.35 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.32, 0.55 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.14, 0.28 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.24, -0.58 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.52, -0.35, drop * 0.28, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.32, -0.28, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.42, 0.32, -drop * 0.28, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -1.05, 0.25, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.74, 0, -0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.46, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.88, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.42, 0, 0, poseK);
              }
            } else if (styleName === 'sword_slash') {
              if (inStartup) {
                dampBoneContainerEuler(restRig.hips, 0, -0.36 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.28, -0.78 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.12, -0.38 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.16, 0.65 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -2.15, -0.45 * dir, drop * 0.52, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.45, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -1.85, 0.35 * dir, -drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.55, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.38, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.28, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.48, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.32, 0, 0, poseK);
              } else {
                dampBoneContainerEuler(restRig.hips, 0, 0.42 * dir, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.38,
                  (0.95 * swing - 0.35) * dir,
                  -0.15 * dir,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.18, 0.45 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.26, -0.65 * dir, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -1.55 + swing * 0.95,
                  0.75 * dir,
                  drop * (0.65 - swing * 0.95),
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerArm, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -1.25 + swing * 0.85,
                  -0.55 * dir,
                  -drop * 0.55,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.48, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.44, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.56, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.24, 0, 0, poseK);
              }
            } else if (styleName === 'beam_cast' || styleName === 'beam_cast_ult') {
              // Braced ranged caster stance with both palms aimed squarely forward at target + energy recoil pulse
              const isBeamUlt = styleName === 'beam_cast_ult';
              hipsDropMeters = isBeamUlt ? 0.26 : 0.12;
              const charging = isBeamUlt ? p < 0.36 : inStartup;
              const pulse = charging ? 0 : Math.sin(elapsed * (isBeamUlt ? 34 : 28)) * 0.08;
              dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
              dampBoneContainerEuler(
                restRig.spine,
                charging ? -0.26 : (isBeamUlt ? 0.28 : 0.22) + pulse,
                0,
                0,
                poseK
              );
              dampBoneContainerEuler(restRig.chest, charging ? -0.14 : 0.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, charging ? 0.14 : -0.26, 0, 0, poseK);
              dampBoneContainerEuler(
                restRig.lUpperArm,
                charging ? -0.78 : -1.62 - pulse,
                charging ? -0.25 : 0.18,
                -drop * 0.18,
                poseK
              );
              dampBoneContainerEuler(
                restRig.rUpperArm,
                charging ? -0.78 : -1.62 - pulse,
                charging ? 0.25 : -0.18,
                drop * 0.18,
                poseK
              );
              dampBoneContainerEuler(restRig.lLowerArm, charging ? -1.52 : -0.1, 0.15, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, charging ? -1.52 : -0.1, -0.15, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.58, 0, -0.2, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.44, 0, 0.2, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.72, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.32, 0, 0, poseK);
            } else if (styleName === 'sky_summon_ult') {
              if (isKicker) {
                kickFootR = 0.55;
                if (p < 0.5) {
                  dampBoneContainerEuler(restRig.hips, 0, 0.95 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.62, 0.42 * dir, -0.36 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.22, 0.18 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.head, 0.28, -0.58 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -2.56, 0.24, 0.28, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, 0.18, 0, -0.14, poseK);
                } else {
                  hipsDropMeters = 0.22;
                  dampBoneContainerEuler(restRig.hips, 0, 0.82 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.58, 0.28 * dir, -0.24 * dir, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.24, 0.12 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.38, -0.28 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.18, 0, 0.16, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.12, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.54, 0, -0.18, poseK);
                }
                dampBoneContainerEuler(restRig.lUpperArm, 0.48, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.52, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.24, 0, 0, poseK);
              } else if (p < 0.55) {
                // Command the heavens: levitate with arms spread & raised skyward!
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -2.35, 0.25, -drop - 0.65, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -2.35, -0.25, drop + 0.65, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.25, 0, -0.12, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.18, 0, 0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.42, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.28, 0, 0, poseK);
              } else {
                // Snap arms down to drop meteor / thunder / inferno dome!
                hipsDropMeters = 0.22;
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.48, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.34, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.55, 0.2, -drop * 0.3, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.55, -0.2, drop * 0.3, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.58, 0, -0.18, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.36, 0, 0.18, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.74, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.42, 0, 0, poseK);
              }
            } else if (styleName === 'ground_slam' || styleName === 'ground_slam_ult') {
              const isSlamUlt = styleName === 'ground_slam_ult';
              const raising = isSlamUlt ? p < 0.42 : inStartup;
              if (isKicker) {
                kickFootR = 0.55;
                if (raising) {
                  dampBoneContainerEuler(restRig.hips, 0, -0.38, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.58, -0.24, 0, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.22, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, 0.26, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -2.62, 0.20, 0.22, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, 0.12, 0, -0.14, poseK);
                } else {
                  hipsDropMeters = isSlamUlt ? 0.30 : 0.20;
                  dampBoneContainerEuler(restRig.hips, 0, 0.65, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, isSlamUlt ? 0.72 : 0.58, 0.24, -0.24, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.28, 0.10, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.42, -0.18, 0, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.20, 0, 0.16, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.68, 0, -0.20, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.86, 0, 0, poseK);
                }
                dampBoneContainerEuler(restRig.lUpperArm, 0.54, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.54, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.24, 0, 0, poseK);
              } else if (raising) {
                // Two-handed overhead raise on startup
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, isSlamUlt ? -0.45 : -0.36, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.2, 0, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  isSlamUlt ? -2.85 : -2.72,
                  0.16,
                  -drop * 0.22,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  isSlamUlt ? -2.85 : -2.72,
                  -0.16,
                  drop * 0.22,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.35, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.15, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.45, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.25, 0, 0, poseK);
              } else {
                // Explosive downward earth-shattering slam!
                hipsDropMeters = isSlamUlt ? 0.34 : 0.22;
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, isSlamUlt ? 0.78 : 0.62, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, isSlamUlt ? 0.36 : 0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.46, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.82, 0.22, -drop * 0.2, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.82, -0.22, drop * 0.2, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.2, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.2, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.78, 0, -0.24, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.36, 0, 0.24, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.94, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.48, 0, 0, poseK);
              }
            } else if (styleName === 'combo_jab_right') {
              // Crisp forward right-arm straight/cross punch (or forehand diagonal sword slash / right snap kick)
              if (isKicker) {
                kickFootR = 0.55 * swing;
                dampBoneContainerEuler(restRig.hips, 0, -0.30 * wind + 1.02 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  -0.12 * wind - 0.60 * swing,
                  -0.38 * wind + 0.54 * swing,
                  -0.36 * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, -0.18 * swing, 0.28 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28 * swing, -0.76 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  0.35 * wind - 2.02 * swing,
                  0.24 * swing,
                  0.48 * swing,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerLeg,
                  0.95 * wind + 0.08 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.lUpperLeg, -0.18 + 0.26 * swing, 0, -0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.26, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.36, 0.14, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.46, -0.14, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
              } else if (isSword) {
                hipsDropMeters = 0.08 * swing;
                dampBoneContainerEuler(restRig.hips, 0, -0.36 * wind + 0.52 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  -0.14 * wind + 0.32 * swing * power,
                  -0.72 * wind + 1.08 * swing,
                  -0.10 * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.16 * swing, 0.44 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.22 * swing, -0.78 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -2.18 * wind - 1.12 * swing,
                  -0.42 * wind + 0.88 * swing,
                  drop * (0.45 - 0.32 * swing),
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerArm,
                  -0.62 * wind - 0.14 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -1.65 * wind - 0.88 * swing,
                  0.32 * wind - 0.52 * swing,
                  -drop * 0.42,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerArm,
                  -0.72 * wind - 0.24 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.lUpperLeg, -0.48 * swing, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.42 * swing, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.56 * swing, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.24 * swing, 0, 0, poseK);
              } else {
                hipsDropMeters = 0.08 * swing;
                dampBoneContainerEuler(restRig.hips, 0, -0.28 * wind + 0.48 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  -0.08 * wind + 0.28 * swing * power,
                  -0.46 * wind + 0.98 * swing,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.14 * swing, 0.46 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.18 * swing, -0.72 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  0.54 * wind - 1.64 * swing,
                  0.20 * swing,
                  drop * 0.18,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerArm,
                  -1.18 * wind - 0.08 * swing,
                  0,
                  0,
                  poseK
                );
                // Left guard tucked high near chin
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -0.82 + 0.32 * swing,
                  0.34,
                  -drop * 0.46,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -1.48, 0.28, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.44 * swing, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.40 * swing, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.48 * swing, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.22 * swing, 0, 0, poseK);
              }
            } else if (styleName === 'combo_hook_left') {
              // Wide sweeping left-arm hook / backhand cross-slash / left spinning roundhouse kick
              if (isKicker) {
                kickFootL = 0.55 * swing;
                dampBoneContainerEuler(restRig.hips, 0, 0.36 * wind - 1.12 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  -0.16 * wind - 0.62 * swing,
                  0.42 * wind - 0.68 * swing,
                  0.40 * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, -0.18 * swing, -0.34 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28 * swing, 0.82 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  0.24 * wind - 1.88 * swing,
                  -0.36 * swing,
                  -0.74 * swing,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerLeg,
                  1.15 * wind + 0.08 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.rUpperLeg, -0.16 + 0.28 * swing, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.44, -0.16, drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.48, 0.16, -drop * 0.45, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
              } else if (isSword) {
                hipsDropMeters = 0.10 * swing;
                dampBoneContainerEuler(restRig.hips, 0, 0.44 * wind - 0.62 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.16 * wind + 0.34 * swing * power,
                  0.84 * wind - 1.18 * swing,
                  0.16 * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.16 * swing, -0.52 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.22 * swing, 0.86 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -1.35 * wind - 1.48 * swing,
                  0.85 * wind - 1.05 * swing,
                  drop * (0.22 + 0.55 * swing),
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerArm,
                  -0.78 * wind - 0.12 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -1.12 * wind - 1.32 * swing,
                  -0.55 * wind + 0.82 * swing,
                  -drop * 0.55,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerArm,
                  -0.65 * wind - 0.22 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.rUpperLeg, -0.52 * swing, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.44 * swing, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.62 * swing, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.28 * swing, 0, 0, poseK);
              } else {
                hipsDropMeters = 0.10 * swing;
                dampBoneContainerEuler(restRig.hips, 0, 0.38 * wind - 0.58 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.12 * wind + 0.30 * swing * power,
                  0.68 * wind - 1.14 * swing,
                  0.14 * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.14 * swing, -0.54 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.16 * swing, 0.82 * swing, 0, poseK);
                // Wide horizontal left hook arc
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -0.95 * wind - 1.46 * swing,
                  0.72 * wind - 0.92 * swing,
                  -drop * 0.12,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -1.28, -0.52 * swing, 0, poseK);
                // Right shoulder counter-pulling back
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -0.55 * wind + 0.76 * swing,
                  -0.25 * swing,
                  drop * 0.58,
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerArm, -1.18, -0.22, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.48 * swing, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.42 * swing, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.56 * swing, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.24 * swing, 0, 0, poseK);
              }
            } else if (styleName === 'combo_uppercut') {
              // Deep coiled crouch (hipsDropMeters = 0.22) -> explosive rising sky-uppercut!
              const crouchT =
                p < 0.34
                  ? smoothstep01(0, 0.24, p) * (1 - smoothstep01(0.24, 0.35, p))
                  : 0;
              const riseT = swing;
              hipsDropMeters = 0.22 * crouchT;
              dampBoneContainerEuler(
                restRig.hips,
                0,
                (-0.34 * crouchT + 0.46 * riseT) * dir,
                0,
                poseK
              );
              dampBoneContainerEuler(
                restRig.spine,
                0.36 * crouchT - 0.28 * riseT,
                (-0.52 * crouchT + 0.72 * riseT) * dir,
                -0.14 * riseT * dir,
                poseK
              );
              dampBoneContainerEuler(
                restRig.chest,
                0.20 * crouchT - 0.22 * riseT,
                0.36 * riseT * dir,
                0,
                poseK
              );
              dampBoneContainerEuler(
                restRig.head,
                -0.32 * crouchT - 0.18 * riseT,
                -0.48 * riseT * dir,
                0,
                poseK
              );
              if (isKicker) {
                kickFootR = 0.55 * riseT;
                dampBoneContainerEuler(restRig.hips, 0, (-0.34 * crouchT + 1.05 * riseT) * dir, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.36 * crouchT - 0.66 * riseT,
                  (-0.52 * crouchT + 0.52 * riseT) * dir,
                  -0.38 * riseT * dir,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.chest,
                  0.20 * crouchT - 0.24 * riseT,
                  0.28 * riseT * dir,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.head,
                  -0.32 * crouchT + 0.32 * riseT,
                  -0.68 * riseT * dir,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  -0.68 * crouchT - 2.52 * riseT,
                  0.24 * riseT,
                  0.22,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerLeg,
                  1.08 * crouchT + 0.10 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  -0.72 * crouchT + 0.22 * riseT,
                  0,
                  -0.14,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerLeg,
                  1.05 * crouchT + 0.14 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  0.45 * crouchT + 0.42 * riseT,
                  0,
                  -drop * 0.45,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  0.45 * crouchT + 0.48 * riseT,
                  0,
                  drop * 0.45,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.28, 0, 0, poseK);
              } else if (isSword) {
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  0.55 * crouchT - 2.48 * riseT,
                  (-0.45 * crouchT + 0.35 * riseT) * dir,
                  drop * (0.48 - 0.30 * riseT),
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerArm,
                  -0.55 * crouchT - 0.18 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  0.45 * crouchT - 2.15 * riseT,
                  (0.38 * crouchT - 0.25 * riseT) * dir,
                  -drop * 0.35,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerArm,
                  -0.65 * crouchT - 0.25 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  -0.78 * crouchT + 0.18 * riseT,
                  0,
                  -0.18,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  -0.64 * crouchT - 0.32 * riseT,
                  0,
                  0.18,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerLeg,
                  1.02 * crouchT + 0.14 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerLeg,
                  0.94 * crouchT + 0.24 * riseT,
                  0,
                  0,
                  poseK
                );
              } else {
                const useLeftUpper = dir < 0;
                const leadUpper = useLeftUpper ? restRig.lUpperArm : restRig.rUpperArm;
                const leadLower = useLeftUpper ? restRig.lLowerArm : restRig.rLowerArm;
                const offUpper = useLeftUpper ? restRig.rUpperArm : restRig.lUpperArm;
                const offLower = useLeftUpper ? restRig.rLowerArm : restRig.lLowerArm;
                const leadDrop = useLeftUpper ? -drop : drop;
                const offDrop = useLeftUpper ? drop : -drop;
                // Driving uppercut fist straight up from low +0.55 to skyward -2.45!
                dampBoneContainerEuler(
                  leadUpper,
                  0.55 * crouchT - 2.45 * riseT,
                  0.18 * riseT * dir,
                  leadDrop * 0.16,
                  poseK
                );
                dampBoneContainerEuler(
                  leadLower,
                  -1.15 * crouchT - 0.72 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  offUpper,
                  -0.42 * crouchT + 0.68 * riseT,
                  0,
                  offDrop * 0.56,
                  poseK
                );
                dampBoneContainerEuler(offLower, -1.08, 0, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  -0.78 * crouchT + 0.20 * riseT,
                  0,
                  -0.18,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  -0.66 * crouchT - 0.28 * riseT,
                  0,
                  0.18,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerLeg,
                  1.02 * crouchT + 0.12 * riseT,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerLeg,
                  0.96 * crouchT + 0.20 * riseT,
                  0,
                  0,
                  poseK
                );
              }
            } else if (styleName === 'combo_spin_backfist') {
              // Full kinetic 360° spin with outstretched sweeping backfist / whirlwind blade / spinning hook kick
              hipsDropMeters = 0.12;
              dampBoneContainerEuler(restRig.hips, 0, 0.36 * dir, 0, poseK);
              dampBoneContainerEuler(
                restRig.spine,
                isKicker ? -0.26 : 0.20,
                0.56 * dir,
                -0.18 * dir,
                poseK
              );
              dampBoneContainerEuler(
                restRig.chest,
                isKicker ? -0.10 : 0.12,
                0.34 * dir,
                0,
                poseK
              );
              dampBoneContainerEuler(
                restRig.head,
                isKicker ? 0.18 : -0.14,
                -0.45 * dir,
                0,
                poseK
              );
              if (isKicker) {
                kickFootR = 0.55;
                dampBoneContainerEuler(restRig.hips, 0, 1.18 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.58, 0.56 * dir, -0.40 * dir, poseK);
                dampBoneContainerEuler(restRig.chest, -0.20, 0.28 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.26, -0.68 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -1.94, 0.28 * dir, 0.78, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.26, 0, -0.18, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.38, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.44, 0, -drop * 0.35, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.44, 0, drop * 0.35, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
              } else if (isSword) {
                dampBoneContainerEuler(restRig.rUpperArm, -1.52, 0.85 * dir, drop * 0.10, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.12, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -1.42, -0.78 * dir, -drop * 0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.44, 0, -0.24, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.36, 0, 0.24, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.52, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.52, 0, 0, poseK);
              } else {
                const useLeftSpin = dir < 0;
                const leadUpper = useLeftSpin ? restRig.lUpperArm : restRig.rUpperArm;
                const leadLower = useLeftSpin ? restRig.lLowerArm : restRig.rLowerArm;
                const offUpper = useLeftSpin ? restRig.rUpperArm : restRig.lUpperArm;
                const offLower = useLeftSpin ? restRig.rLowerArm : restRig.lLowerArm;
                const leadDrop = useLeftSpin ? -drop : drop;
                const offDrop = useLeftSpin ? drop : -drop;
                dampBoneContainerEuler(leadUpper, -1.56, 0.68 * dir, leadDrop * 0.08, poseK);
                dampBoneContainerEuler(leadLower, -0.08, 0, 0, poseK);
                dampBoneContainerEuler(offUpper, -0.68, -0.45 * dir, offDrop * 0.45, poseK);
                dampBoneContainerEuler(offLower, -1.45, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.46, 0, -0.22, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.38, 0, 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.54, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.54, 0, 0, poseK);
              }
            } else if (styleName === 'combo_flurry_barrage') {
              // High-speed anime combo barrage (elapsed * 46 alternating L<->R piston strikes!)
              const flurry = Math.sin(elapsed * 46);
              const flurryCos = Math.cos(elapsed * 46);
              if (isKicker) {
                hipsDropMeters = 0.10;
                kickFootR = flurry > 0 ? 0.55 : 0;
                kickFootL = flurry < 0 ? 0.55 : 0;
                dampBoneContainerEuler(restRig.hips, 0, flurry * 1.02, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.56, flurry * 0.64, -flurry * 0.34, poseK);
                dampBoneContainerEuler(restRig.chest, -0.18, flurry * 0.32, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28, -flurry * 0.70, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  flurry > 0 ? -2.02 * flurry : 0.32,
                  flurry > 0 ? 0.24 : 0,
                  0.46,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  flurry < 0 ? 2.02 * flurry : 0.32,
                  flurry < 0 ? -0.24 : 0,
                  -0.46,
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerLeg, flurry > 0 ? 0.08 : 0.76, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, flurry < 0 ? 0.08 : 0.76, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.42, 0.18, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.42, -0.18, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
              } else if (isSword) {
                hipsDropMeters = 0.20;
                dampBoneContainerEuler(restRig.hips, 0, flurry * 0.32, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.28, flurry * 0.68, -flurry * 0.16, poseK);
                dampBoneContainerEuler(restRig.chest, 0.14, flurry * 0.42, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.26, -flurry * 0.52, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -1.52 + flurryCos * 0.52,
                  flurry * 0.88,
                  drop * (0.28 - flurry * 0.22),
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerArm, -0.45 + flurry * 0.32, 0, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -1.42 - flurryCos * 0.52,
                  -flurry * 0.82,
                  -drop * (0.28 + flurry * 0.22),
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.45 - flurry * 0.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.64, 0, -0.26, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.64, 0, 0.26, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.78, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.78, 0, 0, poseK);
              } else {
                hipsDropMeters = 0.20;
                dampBoneContainerEuler(restRig.hips, 0, flurry * 0.20, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.28, flurry * 0.48, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.14, flurry * 0.32, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.26, -flurry * 0.38, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  -1.48 - flurry * 0.38,
                  0.20 * flurry,
                  -drop * 0.22,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -1.48 + flurry * 0.38,
                  0.20 * flurry,
                  drop * 0.22,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.88 + flurry * 0.78, 0.18, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.88 - flurry * 0.78, -0.18, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.64, 0, -0.26, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.64, 0, 0.26, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.78, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.78, 0, 0, poseK);
              }
            } else if (styleName === 'combo_apex_smash') {
              // Iconic Jx6 / heavy finisher: vault upward + overhead hoist (p < 0.34) -> crushing floor slam (p >= 0.34)!
              if (p < 0.34) {
                dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.40, 0, 0, poseK);
                dampBoneContainerEuler(restRig.chest, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.16, 0, 0, poseK);
                if (isKicker) {
                  kickFootR = 0.55;
                  dampBoneContainerEuler(restRig.hips, 0, -0.38 * dir, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.58, -0.22 * dir, -0.22 * dir, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -2.68, 0.20, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.32, 0, -0.14, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.44, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.36, 0.15, -drop * 0.36, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.36, -0.15, drop * 0.36, poseK);
                } else {
                  dampBoneContainerEuler(restRig.lUpperArm, -2.75, 0.16, -drop * 0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -2.75, -0.16, drop * 0.18, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.62, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -0.42, 0, 0.18, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.86, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.68, 0, 0, poseK);
                }
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.28, 0, 0, poseK);
              } else {
                const slamT = smoothstep01(0.34, 0.56, p);
                hipsDropMeters = 0.32 * slamT;
                dampBoneContainerEuler(restRig.hips, 0, 0.12 * dir * slamT, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.72 * slamT, 0.14 * dir * slamT, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.34 * slamT, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.48 * slamT, 0, 0, poseK);
                if (isKicker) {
                  kickFootR = 0.55;
                  dampBoneContainerEuler(restRig.hips, 0, 0.64 * dir * slamT, 0, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.68 * slamT, 0.26 * dir * slamT, -0.22 * dir * slamT, poseK);
                  dampBoneContainerEuler(
                    restRig.rUpperLeg,
                    THREE.MathUtils.lerp(-2.68, 0.28, slamT),
                    0,
                    0.12,
                    poseK
                  );
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.10, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.72 * slamT, 0, -0.20, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.94 * slamT, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, 0.58 * slamT, 0, -drop * 0.45, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, 0.58 * slamT, 0, drop * 0.45, poseK);
                } else {
                  dampBoneContainerEuler(restRig.lUpperArm, -0.58, 0.22, -drop * 0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -0.58, -0.22, drop * 0.18, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.82 * slamT, 0, -0.26, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.42 * slamT, 0, 0.26, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.98 * slamT, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.54 * slamT, 0, 0, poseK);
                }
                dampBoneContainerEuler(restRig.lLowerArm, -0.18, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.18, 0, 0, poseK);
              }
            } else if (styleName === 'combo_sweep_low') {
              // Low crouching spinning leg sweep / ground-skimming ankle slash!
              hipsDropMeters = 0.36;
              dampBoneContainerEuler(restRig.hips, 0.12, 0.42 * dir, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.36, 0.54 * dir, -0.22 * dir, poseK);
              dampBoneContainerEuler(restRig.chest, 0.18, 0.28 * dir, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.34, -0.48 * dir, 0, poseK);
              if (isSword) {
                dampBoneContainerEuler(restRig.rUpperArm, -0.98, 0.92 * dir, drop * 0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.14, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.82, -0.78 * dir, -drop * 0.22, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.94, 0, -0.32, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.64, 0, 0.32, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 1.16, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.96, 0, 0, poseK);
              } else {
                kickFootR = 0.55;
                dampBoneContainerEuler(restRig.hips, 0, 1.08 * dir, 0, poseK);
                dampBoneContainerEuler(restRig.spine, -0.42, 0.48 * dir, -0.44 * dir, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -1.46, 0.28 * dir, 0.92, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -1.08, 0, -0.24, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 1.32, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.78, 0.25, -drop * 0.35, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.55, -0.25, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.28, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.32, 0, 0, poseK);
              }
            } else if (styleName === 'combo_lunge_pierce') {
              // Aerodynamic forward dash thrust / piercing palm / lunging rapier-spear stab!
              hipsDropMeters = 0.16 * swing;
              if (isKicker) {
                kickFootR = 0.55 * swing;
                dampBoneContainerEuler(
                  restRig.hips,
                  0,
                  (-0.34 * wind + 1.12 * swing) * dir,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.spine,
                  0.16 * wind - 0.58 * swing,
                  (-0.38 * wind + 0.54 * swing) * dir,
                  -0.42 * dir * swing,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, -0.18 * swing, 0.28 * swing * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.28 * swing, -0.76 * swing * dir, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperLeg,
                  0.42 * wind - 1.88 * swing,
                  0.26 * swing,
                  0.62 * swing,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rLowerLeg,
                  1.12 * wind + 0.06 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lUpperLeg,
                  -0.32 * wind + 0.56 * swing,
                  0,
                  -0.14,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.lLowerLeg,
                  0.48 * wind + 0.24 * swing,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.lUpperArm, 0.44, 0, -drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.56, 0, drop * 0.42, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.24, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.24, 0, 0, poseK);
              } else {
                const useLeftLunge = dir < 0;
                const leadUpper = useLeftLunge ? restRig.lUpperArm : restRig.rUpperArm;
                const leadLower = useLeftLunge ? restRig.lLowerArm : restRig.rLowerArm;
                const rearUpper = useLeftLunge ? restRig.rUpperArm : restRig.lUpperArm;
                const rearLower = useLeftLunge ? restRig.rLowerArm : restRig.lLowerArm;
                const leadDrop = useLeftLunge ? -drop : drop;
                const rearDrop = useLeftLunge ? drop : -drop;
                dampBoneContainerEuler(
                  restRig.hips,
                  0,
                  (-0.32 * wind + 0.54 * swing) * dir,
                  0,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.spine,
                  0.18 * wind + 0.46 * swing * power,
                  (-0.56 * wind + 0.92 * swing) * dir,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.22 * swing, 0.44 * swing * dir, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.36 * swing, -0.68 * swing * dir, 0, poseK);
                // Lead arm thrust straight ahead (-1.64 rad), rear arm pulled straight back (+0.85 rad)
                dampBoneContainerEuler(
                  leadUpper,
                  0.68 * wind - 1.64 * swing,
                  0.14 * swing * dir,
                  leadDrop * 0.12,
                  poseK
                );
                dampBoneContainerEuler(leadLower, -1.32 * wind - 0.06 * swing, 0, 0, poseK);
                dampBoneContainerEuler(
                  rearUpper,
                  -0.45 * wind + 0.85 * swing,
                  0,
                  rearDrop * 0.42,
                  poseK
                );
                dampBoneContainerEuler(rearLower, -0.22, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.76 * swing, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.68 * swing, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.88 * swing, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.18 * swing, 0, 0, poseK);
              }
            } else if (isKicker) {
              if (dir < 0) kickFootL = 0.55 * swing;
              else kickFootR = 0.55 * swing;
              dampBoneContainerEuler(restRig.hips, 0, 1.05 * swing * dir, 0, poseK);
              dampBoneContainerEuler(restRig.spine, -0.58 * swing, 0.62 * swing * dir, -0.36 * swing * dir, poseK);
              dampBoneContainerEuler(restRig.chest, -0.20 * swing, 0.28 * swing * dir, 0, poseK);
              dampBoneContainerEuler(restRig.head, 0.28 * swing, -0.74 * swing * dir, 0, poseK);
              if (dir < 0) {
                dampBoneContainerEuler(restRig.lUpperLeg, -2.02 * swing, -0.24 * swing, -0.54 * swing, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.24 * swing, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.26, 0, 0, poseK);
              } else {
                dampBoneContainerEuler(restRig.rUpperLeg, -2.02 * swing, 0.24 * swing, 0.54 * swing, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.08, 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, 0.24 * swing, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.26, 0, 0, poseK);
              }
              dampBoneContainerEuler(restRig.lUpperArm, 0.42, 0, -drop * 0.45, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.42, 0, drop * 0.45, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.26, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.26, 0, 0, poseK);
            } else if (isSword) {
              dampBoneContainerEuler(restRig.hips, 0, (-0.32 * wind + 0.46 * swing) * dir, 0, poseK);
              dampBoneContainerEuler(
                restRig.spine,
                0.28 * swing * power,
                (-0.68 * wind + 1.15 * swing) * dir,
                0,
                poseK
              );
              dampBoneContainerEuler(restRig.chest, 0.16 * swing, 0.45 * swing * dir, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.18 * swing, -0.55 * swing * dir, 0, poseK);
              dampBoneContainerEuler(
                restRig.rUpperArm,
                -1.65 * swing + 0.55 * wind,
                0.65 * dir * swing,
                drop * 0.45,
                poseK
              );
              dampBoneContainerEuler(restRig.rLowerArm, -0.25, 0, 0, poseK);
              dampBoneContainerEuler(
                restRig.lUpperArm,
                -1.35 * swing + 0.45 * wind,
                -0.45 * dir * swing,
                -drop * 0.45,
                poseK
              );
              dampBoneContainerEuler(restRig.lLowerArm, -0.35, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.32 * swing, 0, -0.12, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.36 * swing, 0, 0.12, poseK);
            } else {
              if (resolvedStrikeSide === 0) {
                dampBoneContainerEuler(
                  restRig.spine,
                  (-0.18 * wind + 0.36 * swing) * power,
                  0,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.22 * swing * power, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.14 * swing, 0, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  0.62 * wind - 1.56 * swing,
                  0,
                  -drop * 0.35,
                  poseK
                );
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  0.62 * wind - 1.56 * swing,
                  0,
                  drop * 0.35,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.22 * (1 - swing), 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.22 * (1 - swing), 0, 0, poseK);
              } else if (strikeSide < 0) {
                dampBoneContainerEuler(restRig.hips, 0, 0.24 * wind - 0.38 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.24 * swing * power,
                  0.38 * wind - 0.94 * swing,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.16 * swing, -0.42 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.1 * swing, 0.38 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.lUpperArm,
                  0.52 * wind - 1.58 * swing,
                  -0.18 * swing,
                  -drop * 0.28,
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.16 * (1 - swing), 0, 0, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.45 * swing, 0, drop * 0.72, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.68, 0, 0, poseK);
              } else {
                dampBoneContainerEuler(restRig.hips, 0, -0.24 * wind + 0.38 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.spine,
                  0.24 * swing * power,
                  -0.38 * wind + 0.94 * swing,
                  0,
                  poseK
                );
                dampBoneContainerEuler(restRig.chest, 0.16 * swing, 0.42 * swing, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.1 * swing, -0.38 * swing, 0, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  0.52 * wind - 1.58 * swing,
                  0.18 * swing,
                  drop * 0.28,
                  poseK
                );
                dampBoneContainerEuler(restRig.rLowerArm, -0.16 * (1 - swing), 0, 0, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.45 * swing, 0, -drop * 0.72, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.68, 0, 0, poseK);
              }
              dampBoneContainerEuler(restRig.lUpperLeg, -0.28 * swing, 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.32 * swing, 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.3 * swing, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.2 * swing, 0, 0, poseK);
            }

            // Automatic Gomu Gomu / Nika rubber forearm & fist expansion on rigged Luffy `.glb` forms
            if (
              (isLuffyForm || isGear5) &&
              activeStretchLimb === 'none' &&
              styleName !== 'gatling_storm' &&
              styleName !== 'storm_spiral' &&
              styleName !== 'combo_flurry_barrage'
            ) {
              const amp = state === 'ultimate' ? 1.35 : state === 'skill' ? 0.95 : 0.62;
              const autoStretch = 1 + Math.pow(swing, 0.85) * amp;
              const fistMult = state === 'ultimate' ? 0.45 : 0.3;
              resetBoneStretches();
              if (
                strikeSide === 0 ||
                styleName === 'twin_bazooka' ||
                styleName === 'combo_apex_smash'
              ) {
                applyRecordedLimbStretch(restRig.rLowerArm, humanoidNodes.rHand, autoStretch, fistMult);
                applyRecordedLimbStretch(restRig.lLowerArm, humanoidNodes.lHand, autoStretch, fistMult);
              } else if (styleName === 'giant_leg_axe' || styleName === 'combo_sweep_low') {
                applyRecordedLimbStretch(restRig.rLowerLeg, humanoidNodes.rFoot, autoStretch, fistMult);
              } else if (strikeSide < 0 || styleName === 'combo_hook_left') {
                applyRecordedLimbStretch(restRig.lLowerArm, humanoidNodes.lHand, autoStretch, fistMult);
              } else {
                applyRecordedLimbStretch(restRig.rLowerArm, humanoidNodes.rHand, autoStretch, fistMult);
              }
            } else if (activeStretchLimb === 'none') {
              resetBoneStretches();
            }
            dampBoneContainerEuler(restRig.lFoot, kickFootL, 0, 0, poseK);
            dampBoneContainerEuler(restRig.rFoot, kickFootR, 0, 0, poseK);
          } else if (state === 'guard' || state === 'perfect_guard') {
            if (activeStretchLimb === 'none') resetBoneStretches();
            if (isGear5Active) {
              // Tight dynamic elastic cross-arm Haki guard with wide athletic stance
              const gPulse = Math.sin(elapsed * 5.2) * 0.04;
              hipsDropMeters = 0.15;
              dampBoneContainerEuler(restRig.hips, 0.04, -0.18, gPulse, poseK);
              dampBoneContainerEuler(restRig.spine, 0.22, -0.14, -gPulse * 0.5, poseK);
              dampBoneContainerEuler(restRig.chest, 0.10, -0.10, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.20, 0.24, gPulse * 0.8, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.10, 0.12, 0.10, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.10, -0.12, -0.10, poseK);
              const gGuardRollL = drop > 0.25 ? -drop * 0.35 : 0.08;
              dampBoneContainerEuler(restRig.lUpperArm, -1.04, 0.42, gGuardRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -1.04, -0.42, -gGuardRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.14, 0.58, -0.26, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -1.14, -0.58, 0.26, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.46, 0, 0.14, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.14, 0, -0.14, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.64, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.48, 0, 0, poseK);
            } else {
              hipsDropMeters = 0.08;
              dampBoneContainerEuler(restRig.hips, 0.02, -0.12, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.18, -0.16, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.08, -0.1, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.14, 0.22, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.06, 0.08, 0.06, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.06, -0.08, -0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.95, 0.38, -drop * 0.35, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.95, -0.38, drop * 0.35, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.95, 0.55, -0.20, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.95, -0.55, 0.20, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.32, 0, 0.10, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, 0.16, 0, -0.10, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.46, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.32, 0, 0, poseK);
            }
          } else if (state === 'charge_heavy') {
            const pulse = Math.sin(elapsed * 16) * 0.06;
            dampBoneContainerEuler(lShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(rShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(restRig.spine, -0.14 + pulse, -0.32, 0, poseK);
            dampBoneContainerEuler(restRig.rUpperArm, 0.55, -0.25, drop * 0.5, poseK);
            dampBoneContainerEuler(restRig.rLowerArm, -1.05, 0, 0, poseK);
            dampBoneContainerEuler(restRig.lUpperArm, -0.65, 0.25, -drop * 0.4, poseK);
          } else if (state === 'jump') {
            if (isBoundmanModel) {
              // Gear 4 Boundman: Elastic balloon airborne Geppo tuck with puffed gorilla arms!
              const bAir = Math.abs(Math.sin(elapsed * 7.0));
              const bJumpRollL = drop > 0.25 ? -drop * 0.24 : 0.44;
              dampBoneContainerEuler(restRig.hips, -0.06, 0, Math.sin(elapsed * 5.2) * 0.04, poseK);
              dampBoneContainerEuler(restRig.spine, 0.14 - bAir * 0.06, 0, 0, poseK);
              dampBoneContainerEuler(restRig.chest, -0.08, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.06, 0, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.08, 0, 0.18, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.08, 0, -0.18, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.46 - bAir * 0.12, 0.20, bJumpRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.46 - bAir * 0.12, -0.20, -bJumpRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.82, 0.28, -0.12, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.82, -0.28, 0.12, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.96 - bAir * 0.14, 0, 0.18, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.88 + bAir * 0.10, 0, -0.18, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.24, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 1.12, 0, 0, poseK);
            } else if (isSnakemanModel) {
              // Gear 4 Snakeman: Coiled viper aerial pounce (cocked strike arm, swept rear arm, tight predator tuck)
              const sJumpRollL = drop > 0.25 ? -drop * 0.60 : 0.14;
              dampBoneContainerEuler(restRig.hips, 0.06, -0.12, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.28, 0.08, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.12, 0.06, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.28, 0.06, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.06, 0.10, 0.06, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.12, -0.10, -0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.78, 0.24, sJumpRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.72, -0.18, -sJumpRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.18, 0.28, -0.10, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.44, -0.14, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -1.04, 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.24, 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.22, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.56, 0, 0, poseK);
            } else if (isGear5Active) {
              // Playful floating Nika mid-air pose: high bent knee, arms thrown enthusiastically out/up!
              const airWave = Math.sin(elapsed * 7.2);
              dampBoneContainerEuler(restRig.hips, -0.08, 0.12 + airWave * 0.08, airWave * 0.08, poseK);
              dampBoneContainerEuler(restRig.spine, 0.16, -0.10, -airWave * 0.06, poseK);
              dampBoneContainerEuler(restRig.chest, 0.06, -0.08, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.14, 0.10, airWave * 0.10, poseK);
              dampBoneContainerEuler(lShoulderRest, -0.08, 0, 0.16, poseK);
              dampBoneContainerEuler(rShoulderRest, -0.08, 0, -0.16, poseK);
              const jumpArmRollL = drop > 0.25 ? -drop * 0.25 : 0.48;
              dampBoneContainerEuler(restRig.lUpperArm, -1.18 + airWave * 0.12, 0.28, jumpArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.92 - airWave * 0.12, -0.28, -jumpArmRollL * 0.92, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.68 + airWave * 0.14, 0.22, -0.12, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.82 - airWave * 0.14, -0.22, 0.12, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -1.15, 0, 0.14, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.42, 0, -0.12, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.28, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.74, 0, 0, poseK);
            } else if (isGear2Active) {
              // Gear 2: Compact coiled Jet leap ready to flash-step mid-air
              const jumpArmRollL = drop > 0.25 ? -drop * 0.56 : 0.22;
              dampBoneContainerEuler(restRig.hips, 0.04, 0, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.24, 0, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.12, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.24, 0, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.04, 0, 0.06, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.04, 0, -0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.42, 0.14, jumpArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.34, -0.14, -jumpArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.04, 0.20, -0.08, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.92, -0.20, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.92, 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.36, 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.68, 0, 0, poseK);
            } else if (isZoroAwakenedModel) {
              // Zoro King of Hell / Asura: Airborne swordsman predator pounce
              const zJumpRollL = drop > 0.25 ? -drop * 0.36 : 0.34;
              dampBoneContainerEuler(restRig.hips, 0.02, -0.16, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.22, -0.10, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.10, -0.06, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.20, 0.16, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.04, -0.06, 0.10, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.06, 0.06, -0.10, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.44, 0.26, zJumpRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.42, -0.24, -zJumpRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.78, 0.28, -0.12, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.58, -0.22, 0.12, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.88, 0, 0.12, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.26, 0, -0.12, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.06, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.56, 0, 0, poseK);
            } else if (isSanjiFlameActive) {
              // Sanji Diable / Ifrit Jambe: Sky Walk martial-kicker aerial poise
              const skyStep = Math.sin(elapsed * (activeSanjiFlameTier >= 2 ? 12.0 : 9.0));
              const sJumpRollL = drop > 0.25 ? -drop * 0.60 : 0.14;
              dampBoneContainerEuler(restRig.hips, -0.04, -0.14, skyStep * 0.05, poseK);
              dampBoneContainerEuler(restRig.spine, 0.16, 0.10, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.06, 0.06, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.14, 0.10, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0.04, 0, 0.04, poseK);
              dampBoneContainerEuler(rShoulderRest, 0.04, 0, -0.04, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, 0.28, 0.08, sJumpRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, 0.28, -0.08, -sJumpRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.48, 0.18, -0.06, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.48, -0.18, 0.06, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -1.02 + skyStep * 0.24, 0, 0.10, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.18 - skyStep * 0.24, 0, -0.10, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 1.18 - skyStep * 0.22, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.42 + skyStep * 0.22, 0, 0, poseK);
            } else {
              dampBoneContainerEuler(restRig.hips, -0.04, 0, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.14, 0, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.06, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.10, 0, 0, poseK);
              dampBoneContainerEuler(lShoulderRest, 0, 0, 0.08, poseK);
              dampBoneContainerEuler(rShoulderRest, 0, 0, -0.08, poseK);
              const jumpArmRollL = drop > 0.25 ? -drop * 0.55 : 0.28;
              dampBoneContainerEuler(restRig.lUpperArm, -0.52, 0.14, jumpArmRollL, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.44, -0.14, -jumpArmRollL, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.72, 0.18, -0.08, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.78, -0.18, 0.08, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.68, 0, 0.08, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.30, 0, -0.08, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.86, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.48, 0, 0, poseK);
            }
          } else if (state === 'transform') {
            dampBoneContainerEuler(lShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(rShoulderRest, 0, 0, 0, poseK);
            if (isGear2) {
              // Signature Enies Lobby crouched blood-pump stance (hips lowered, knees ~0.9 rad, torso forward 0.42, clenched fists near thighs!)
              hipsDropMeters = 0.36;
              dampBoneContainerEuler(restRig.hips, 0, 0, 0, poseK);
              dampBoneContainerEuler(restRig.spine, 0.42, 0, 0, poseK);
              dampBoneContainerEuler(restRig.chest, 0.22, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.44, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.26, 0.18, -drop * 0.38, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.26, -0.18, drop * 0.38, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -1.12, 0.24, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -1.12, -0.24, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperLeg, -0.78, 0, -0.24, poseK);
              dampBoneContainerEuler(restRig.rUpperLeg, -0.78, 0, 0.24, poseK);
              dampBoneContainerEuler(restRig.lLowerLeg, 0.92, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerLeg, 0.92, 0, 0, poseK);
            } else {
              dampBoneContainerEuler(restRig.spine, -0.24, 0, 0, poseK);
              dampBoneContainerEuler(restRig.head, -0.2, 0, 0, poseK);
              dampBoneContainerEuler(restRig.lUpperArm, -0.38, 0, -drop * 0.45, poseK);
              dampBoneContainerEuler(restRig.rUpperArm, -0.38, 0, drop * 0.45, poseK);
              dampBoneContainerEuler(restRig.lLowerArm, -0.85, 0, 0, poseK);
              dampBoneContainerEuler(restRig.rLowerArm, -0.85, 0, 0, poseK);
            }
          } else if (
            state === 'hitstun' ||
            state === 'launched' ||
            state === 'knockdown' ||
            state === 'ringout'
          ) {
            dampBoneContainerEuler(lShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(rShoulderRest, 0, 0, 0, poseK);
            dampBoneContainerEuler(restRig.spine, -0.38, 0, 0, poseK);
            dampBoneContainerEuler(restRig.head, -0.26, 0, 0, poseK);
            dampBoneContainerEuler(restRig.lUpperArm, -0.45, 0, -drop * 0.5, poseK);
            dampBoneContainerEuler(restRig.rUpperArm, -0.45, 0, drop * 0.5, poseK);
          } else {
            if (activeStretchLimb === 'none') resetBoneStretches();
            if (!mixer || forceFormLocomotionPose || forceProceduralLocomotion) {
              if (isBoundmanModel) {
                // Iconic Gear 4 Boundman Idle: continuous elastic spring bounce, puffed balloon chest & wide gorilla-brawler arms!
                const boundBounce = Math.abs(Math.sin(elapsed * 5.8));
                const boundSquash = 1 - boundBounce;
                const boundSway = Math.sin(elapsed * 2.9);
                const bGorillaRollL = drop > 0.25 ? -drop * 0.24 : 0.44;
                hipsDropMeters = boundSquash * 0.10;
                dampBoneContainerEuler(restRig.hips, 0.02, boundSway * 0.08, boundSway * 0.05, poseK);
                dampBoneContainerEuler(restRig.spine, -0.10 + boundSquash * 0.08, -boundSway * 0.05, -boundSway * 0.03, poseK);
                dampBoneContainerEuler(restRig.chest, -0.14 + boundSquash * 0.06, 0, 0, poseK);
                dampBoneContainerEuler(restRig.head, 0.14 - boundSquash * 0.06, boundSway * 0.04, -boundSway * 0.04, poseK);
                dampBoneContainerEuler(lShoulderRest, -0.06 - boundBounce * 0.05, 0, 0.16 + boundBounce * 0.04, poseK);
                dampBoneContainerEuler(rShoulderRest, -0.06 - boundBounce * 0.05, 0, -0.16 - boundBounce * 0.04, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.34 - boundBounce * 0.12, 0.18, bGorillaRollL, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.34 - boundBounce * 0.12, -0.18, -bGorillaRollL, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.78 + boundBounce * 0.12, 0.34, -0.14, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.78 + boundBounce * 0.12, -0.34, 0.14, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.26 - boundSquash * 0.22, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, -0.26 - boundSquash * 0.22, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.44 + boundSquash * 0.34, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.44 + boundSquash * 0.34, 0, 0, poseK);
              } else if (isSnakemanModel) {
                // Iconic Gear 4 Snakeman Idle: sleek tall low-crouched predatory viper/cobra stance!
                const viperSway = Math.sin(elapsed * 2.8);
                const viperPulse = Math.sin(elapsed * 5.6);
                const sCobraRollL = drop > 0.25 ? -drop * 0.64 : 0.10;
                hipsDropMeters = 0.14;
                dampBoneContainerEuler(restRig.hips, 0.04, -0.22 + viperSway * 0.08, viperSway * 0.03, poseK);
                dampBoneContainerEuler(restRig.spine, 0.22 + viperPulse * 0.025, -0.08 + viperSway * 0.06, -viperSway * 0.025, poseK);
                dampBoneContainerEuler(restRig.chest, 0.10, -0.06, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.26 + viperPulse * 0.02, 0.24 - viperSway * 0.06, viperSway * 0.03, poseK);
                dampBoneContainerEuler(lShoulderRest, -0.08, 0.12, 0.04, poseK);
                dampBoneContainerEuler(rShoulderRest, 0.06, -0.12, -0.04, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.78 + viperPulse * 0.05, 0.30 + viperSway * 0.06, sCobraRollL, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.42 - viperPulse * 0.05, -0.28 + viperSway * 0.05, -sCobraRollL, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -1.16 + viperPulse * 0.06, 0.42, -0.16, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.34 - viperPulse * 0.06, -0.38, 0.14, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.48, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.18, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.68, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.42, 0, 0, poseK);
              } else if (isGear5Active) {
                if (activeEmote === 'belly_laugh') {
                  // 1. Iconic Nika Belly Laugh: leaning back shaking in uncontrollable laughter, right arm over eyes, left clutching belly!
                  const laughB = 0.5 - 0.5 * Math.cos(elapsed * 14);
                  const laughBob = Math.sin(elapsed * 14);
                  const laughSway = Math.sin(elapsed * 7);
                  const kneeB = 0.5 - 0.5 * Math.cos(elapsed * 9.6);
                  hipsDropMeters = 0.04 + kneeB * 0.04;
                  dampBoneContainerEuler(restRig.hips, -0.06, laughSway * 0.08, laughSway * 0.05, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.24, -laughSway * 0.06, -laughSway * 0.04, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.18 + laughBob * 0.04, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.32 + laughBob * 0.09, laughSway * 0.12, laughSway * 0.08, poseK);
                  if (humanoidNodes.head) {
                    humanoidNodes.head.scale.set(1 + laughB * 0.04, 1 + (1 - laughB) * 0.05, 1);
                    gear5HeadScaleDirty = true;
                  }
                  const bellyRollL = drop > 0.25 ? -drop * 0.52 : 0.18;
                  dampBoneContainerEuler(lShoulderRest, 0.04, 0.10, 0.08, poseK);
                  dampBoneContainerEuler(rShoulderRest, -0.14, -0.10, -0.14, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -0.56 + laughBob * 0.06, 0.42, bellyRollL, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -1.92 + laughBob * 0.08, -0.28, -bellyRollL * 0.7, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -1.24 + laughBob * 0.08, 0.52, -0.16, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -1.42 - laughBob * 0.06, -0.44, 0.18, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.38 - kneeB * 0.14, 0, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -0.30 - kneeB * 0.14, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.56 + kneeB * 0.22, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.48 + kneeB * 0.22, 0, 0, poseK);
                } else if (activeEmote === 'nika_float') {
                  // 2. Buoyant Sky-Float: laid back carefree, arms flung open wide to the sky, left knee tucked playfully high!
                  const floatWave = Math.sin(elapsed * 3.2);
                  const floatRollL = drop > 0.25 ? 0.16 : 0.62;
                  hipsDropMeters = 0;
                  dampBoneContainerEuler(restRig.hips, -0.12, floatWave * 0.10, floatWave * 0.06, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.22 + floatWave * 0.04, -floatWave * 0.08, 0, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.16, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.18 + floatWave * 0.05, floatWave * 0.12, floatWave * 0.10, poseK);
                  dampBoneContainerEuler(lShoulderRest, -0.10, 0, 0.18, poseK);
                  dampBoneContainerEuler(rShoulderRest, -0.10, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -1.22 + floatWave * 0.08, 0.32, floatRollL, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -1.22 - floatWave * 0.08, -0.32, -floatRollL, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -0.46 + floatWave * 0.08, 0.22, -0.10, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.46 - floatWave * 0.08, -0.22, 0.10, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -1.04 + floatWave * 0.05, 0, 0.14, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.12 - floatWave * 0.05, 0, -0.12, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 1.46, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.34, 0, 0, poseK);
                } else if (activeEmote === 'wheel_run') {
                  // 3. Cartoon Wheel-Spin Running Pose in showcase: mischievous lean forward + fast rotary legs & windmill arms!
                  const wSinL = Math.sin(wheelPhase);
                  const wCosL = Math.cos(wheelPhase);
                  const wSinR = -wSinL;
                  const wCosR = -wCosL;
                  const wheelArmRollL = drop > 0.25 ? -drop * 0.36 : 0.38;
                  hipsDropMeters = 0.05;
                  dampBoneContainerEuler(restRig.hips, 0.10, -wSinL * 0.20, -wCosL * 0.08, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.34, wSinL * 0.24, wCosL * 0.07, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.16, wSinL * 0.18, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.30, -wSinL * 0.14, wCosL * 0.10, poseK);
                  dampBoneContainerEuler(lShoulderRest, wSinL * 0.16, wSinL * 0.14, 0.12, poseK);
                  dampBoneContainerEuler(rShoulderRest, wSinR * 0.16, wSinL * 0.14, -0.12, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, wSinL * 1.15 - 0.32, 0.24, wheelArmRollL, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, wSinR * 1.15 - 0.32, -0.24, -wheelArmRollL, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -1.05 - Math.max(0, -wSinL) * 0.36, 0.28, -0.14, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -1.05 - Math.max(0, -wSinR) * 0.36, -0.28, 0.14, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.45 - wSinL * 1.15, 0, 0.09, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -0.45 - wSinR * 1.15, 0, -0.09, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, Math.max(0.28, 0.85 + wCosL * 0.72), 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, Math.max(0.28, 0.85 + wCosR * 0.72), 0, 0, poseK);
                  dampBoneContainerEuler(restRig.lFoot, -0.25 + wCosL * 0.42, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rFoot, -0.25 + wCosR * 0.42, 0, 0, poseK);
                } else if (activeEmote === 'giggle_slap') {
                  // 4. Giggle Knee-Slap Crouch: deep bouncy cartoon crouch rocking side-to-side, right hand rapidly slapping knee!
                  const slapBounce = 0.5 - 0.5 * Math.cos(elapsed * 8.4);
                  const slapRock = Math.sin(elapsed * 6.5);
                  const slapArm = Math.sin(elapsed * 13);
                  const slapRollL = drop > 0.25 ? -drop * 0.52 : 0.16;
                  hipsDropMeters = 0.22 + slapBounce * 0.08;
                  dampBoneContainerEuler(restRig.hips, 0.08, slapRock * 0.14, slapRock * 0.08, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.36 + slapBounce * 0.06, -slapRock * 0.10, -slapRock * 0.06, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.18, -slapRock * 0.08, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.26 + Math.sin(elapsed * 14) * 0.07, slapRock * 0.14, slapRock * 0.12, poseK);
                  dampBoneContainerEuler(lShoulderRest, 0.04, 0.08, 0.06, poseK);
                  dampBoneContainerEuler(rShoulderRest, 0.08, -0.08, -0.06, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -0.52, 0.40, slapRollL, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -0.46 + slapArm * 0.38, -0.22, -slapRollL, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -1.26, 0.48, -0.14, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -0.88 - Math.max(0, slapArm) * 0.24, -0.24, 0.12, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.78 - slapBounce * 0.12, 0, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, -0.78 - slapBounce * 0.12, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 1.08 + slapBounce * 0.18, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 1.08 + slapBounce * 0.18, 0, 0, poseK);
                } else if (activeEmote === 'nika_flex') {
                  // 5. Confident Sun God Nika Flex: chest puff, playful cheeky head tilt & bouncy athletic stance!
                  const flexBounce = 0.5 - 0.5 * Math.cos(elapsed * 4.4);
                  const flexSway = Math.sin(elapsed * 2.2);
                  const flexRollL = drop > 0.25 ? -drop * 0.22 : 0.44;
                  hipsDropMeters = 0.05 + flexBounce * 0.04;
                  dampBoneContainerEuler(restRig.hips, -0.02, -0.16 + flexSway * 0.08, flexSway * 0.04, poseK);
                  dampBoneContainerEuler(restRig.spine, -0.14 + flexBounce * 0.04, flexSway * 0.08, -flexSway * 0.04, poseK);
                  dampBoneContainerEuler(restRig.chest, -0.20, -flexSway * 0.06, 0, poseK);
                  dampBoneContainerEuler(restRig.head, -0.06 + flexBounce * 0.04, 0.14 - flexSway * 0.08, Math.sin(elapsed * 2.8) * 0.22, poseK);
                  dampBoneContainerEuler(lShoulderRest, -0.06, 0, 0.14, poseK);
                  dampBoneContainerEuler(rShoulderRest, -0.06, 0, -0.14, poseK);
                  dampBoneContainerEuler(restRig.lUpperArm, -0.78 - flexBounce * 0.08, 0.18, flexRollL, poseK);
                  dampBoneContainerEuler(restRig.rUpperArm, -0.78 + flexBounce * 0.08, -0.18, -flexRollL, poseK);
                  dampBoneContainerEuler(restRig.lLowerArm, -1.48 + flexBounce * 0.08, 0.28, -0.16, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -1.48 - flexBounce * 0.08, -0.28, 0.16, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.32 - flexBounce * 0.10, 0, 0.18, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.08 - flexBounce * 0.08, 0, -0.18, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.46 + flexBounce * 0.16, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.28 + flexBounce * 0.14, 0, 0, poseK);
                } else {
                  // Iconic Gear 5 Sun God Nika Idle: Drums of Liberation rhythmic bounce + periodic cheeky chuckle/shoulder-shake!
                  const bounce = 0.5 - 0.5 * Math.cos(elapsed * 4.8);
                  const sway = Math.sin(elapsed * 2.4);
                  const cycle4s = elapsed % 4.0;
                  const chuckleEnv = cycle4s < 0.75 ? Math.sin((cycle4s / 0.75) * Math.PI) : 0;
                  const chuckleVib = chuckleEnv * Math.sin(elapsed * 26);
                  hipsDropMeters = 0.045 + bounce * 0.068 + chuckleEnv * 0.028;
                  dampBoneContainerEuler(restRig.hips, 0, -0.18 + sway * 0.14, sway * 0.06, poseK);
                  dampBoneContainerEuler(restRig.spine, 0.12 + bounce * 0.07 - chuckleEnv * 0.05, sway * 0.14, -sway * 0.07, poseK);
                  dampBoneContainerEuler(restRig.chest, 0.06 - bounce * 0.05 - chuckleEnv * 0.04, -sway * 0.10, 0, poseK);
                  dampBoneContainerEuler(
                    restRig.head,
                    -0.14 + bounce * 0.08 - chuckleEnv * 0.08 + chuckleVib * 0.06,
                    0.18 - sway * 0.12,
                    sway * 0.10 + chuckleVib * 0.07,
                    poseK
                  );
                  dampBoneContainerEuler(lShoulderRest, -bounce * 0.06 - chuckleVib * 0.05, sway * 0.08, 0.08 + bounce * 0.06, poseK);
                  dampBoneContainerEuler(rShoulderRest, -bounce * 0.06 + chuckleVib * 0.05, sway * 0.08, -0.08 - bounce * 0.06, poseK);
                  dampBoneContainerEuler(
                    restRig.lUpperArm,
                    -0.68 - bounce * 0.14,
                    0.26 + sway * 0.08,
                    armGuardRollL,
                    poseK
                  );
                  dampBoneContainerEuler(
                    restRig.rUpperArm,
                    -0.52 + bounce * 0.12,
                    -0.24 + sway * 0.08,
                    -armGuardRollL,
                    poseK
                  );
                  dampBoneContainerEuler(restRig.lLowerArm, -1.18 + bounce * 0.16, 0.36, -0.16, poseK);
                  dampBoneContainerEuler(restRig.rLowerArm, -1.26 - bounce * 0.14, -0.38, 0.16, poseK);
                  dampBoneContainerEuler(restRig.lUpperLeg, -0.34 - bounce * 0.16, 0, 0.12, poseK);
                  dampBoneContainerEuler(restRig.rUpperLeg, 0.10 - bounce * 0.12, 0, -0.12, poseK);
                  dampBoneContainerEuler(restRig.lLowerLeg, 0.48 + bounce * 0.24, 0, 0, poseK);
                  dampBoneContainerEuler(restRig.rLowerLeg, 0.24 + bounce * 0.26, 0, 0, poseK);
                }
              } else if (isGear2Active) {
                // Gear 2 Idle: Low explosive sprinter crouch coiled for Soru Jet bursts (unmistakably distinct from Base upright brawler!)
                const g2Pulse = Math.sin(elapsed * 6.4);
                const g2RollL = drop > 0.25 ? -drop * 0.52 : 0.18;
                hipsDropMeters = 0.18 + (0.5 - 0.5 * g2Pulse) * 0.032;
                dampBoneContainerEuler(restRig.hips, 0.06, -0.14, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.28 + g2Pulse * 0.025, -0.06, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.14 + g2Pulse * 0.02, -0.04, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.32 + g2Pulse * 0.02, 0.14, 0, poseK);
                dampBoneContainerEuler(lShoulderRest, -0.04, 0.06, 0.04, poseK);
                dampBoneContainerEuler(rShoulderRest, 0.04, -0.06, -0.04, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.30 + g2Pulse * 0.03, 0.20, g2RollL, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.26 - g2Pulse * 0.03, -0.20, -g2RollL, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -1.08 + g2Pulse * 0.04, 0.26, -0.10, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.04 - g2Pulse * 0.04, -0.26, 0.10, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.56, 0, 0.14, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.24, 0, -0.14, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.78, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.54, 0, 0, poseK);
              } else if (isZoroAwakenedModel) {
                // Zoro King of Hell & Asura Idle: Sharp intimidating Santoryu / Nine-Sword predator stance!
                const zBreath = Math.sin(elapsed * 2.2);
                const zRollL = drop > 0.25 ? -drop * 0.42 : 0.28;
                hipsDropMeters = isZoroAsuraModel ? 0.12 : 0.09;
                dampBoneContainerEuler(restRig.hips, 0.02, -0.26, 0, poseK);
                dampBoneContainerEuler(restRig.spine, 0.16 + zBreath * 0.02, -0.10, 0, poseK);
                dampBoneContainerEuler(restRig.chest, 0.08 + zBreath * 0.015, -0.06, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.16, 0.30, isZoroAsuraModel ? 0.04 : 0, poseK);
                dampBoneContainerEuler(lShoulderRest, -0.04, 0.08, 0.08, poseK);
                dampBoneContainerEuler(rShoulderRest, 0.04, -0.08, -0.08, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.58 + zBreath * 0.025, 0.34, zRollL, poseK);
                dampBoneContainerEuler(
                  restRig.rUpperArm,
                  -0.32 - zBreath * 0.025,
                  -0.36,
                  -zRollL * (isZoroAsuraModel ? 1.25 : 1.05),
                  poseK
                );
                dampBoneContainerEuler(restRig.lLowerArm, -0.86, 0.42, -0.14, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.74, -0.34, 0.16, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.40, 0, 0.16, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.18, 0, -0.16, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.56, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.36, 0, 0, poseK);
              } else if (isSanjiFlameActive) {
                // Sanji Diable / Ifrit Jambe Idle: Hyper-agile Black Leg martial-kicker stance (hands cool & tucked, bouncing on balls of feet!)
                const sBounce = 0.5 - 0.5 * Math.cos(elapsed * (activeSanjiFlameTier >= 2 ? 7.2 : 5.4));
                const sSway = Math.sin(elapsed * 2.6);
                const sTuckRollL = drop > 0.25 ? -drop * 0.68 : 0.08;
                hipsDropMeters = 0.06 + sBounce * 0.045;
                dampBoneContainerEuler(restRig.hips, 0.02, -0.28 + sSway * 0.06, sSway * 0.025, poseK);
                dampBoneContainerEuler(restRig.spine, 0.08 + sBounce * 0.03, -0.08 + sSway * 0.04, -sSway * 0.02, poseK);
                dampBoneContainerEuler(restRig.chest, 0.04, -0.04, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.06, 0.28 - sSway * 0.05, 0, poseK);
                dampBoneContainerEuler(lShoulderRest, 0.02, 0, 0.02, poseK);
                dampBoneContainerEuler(rShoulderRest, 0.02, 0, -0.02, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, 0.12, 0.10, sTuckRollL, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, 0.12, -0.10, -sTuckRollL, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.46, 0.22, -0.08, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -0.46, -0.22, 0.08, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.34 - sBounce * 0.10, 0, 0.12, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.22, 0, -0.12, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.46 + sBounce * 0.14, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.36 + sBounce * 0.10, 0, 0, poseK);
              } else {
                // Natural athletic combat idle with organic breathing + subtle weight-shift
                const idleSway = Math.sin(elapsed * 1.55);
                const chestRise = breath * 0.032;
                hipsDropMeters = 0.04 + (0.5 - 0.5 * breath) * 0.025;
                dampBoneContainerEuler(restRig.hips, 0, -0.14 + idleSway * 0.055, idleSway * 0.022, poseK);
                dampBoneContainerEuler(restRig.spine, 0.08 + chestRise, -0.08 + idleSway * 0.04, -idleSway * 0.022, poseK);
                dampBoneContainerEuler(restRig.chest, 0.04 + chestRise * 0.85, -0.04, 0, poseK);
                dampBoneContainerEuler(restRig.head, -0.08 + breath * 0.022, 0.16 - idleSway * 0.045, idleSway * 0.028, poseK);
                dampBoneContainerEuler(lShoulderRest, 0, 0, 0.04 + breath * 0.024, poseK);
                dampBoneContainerEuler(rShoulderRest, 0, 0, -0.04 - breath * 0.024, poseK);
                dampBoneContainerEuler(restRig.lUpperArm, -0.44 + breath * 0.04, 0.18, armGuardRollL, poseK);
                dampBoneContainerEuler(restRig.rUpperArm, -0.54 - breath * 0.04, -0.18, -armGuardRollL, poseK);
                dampBoneContainerEuler(restRig.lLowerArm, -0.92 + breath * 0.05, 0.30, -0.12, poseK);
                dampBoneContainerEuler(restRig.rLowerArm, -1.04 - breath * 0.05, -0.30, 0.12, poseK);
                dampBoneContainerEuler(restRig.lUpperLeg, -0.24 - breath * 0.02, 0, 0.09, poseK);
                dampBoneContainerEuler(restRig.rUpperLeg, 0.10 - breath * 0.02, 0, -0.09, poseK);
                dampBoneContainerEuler(restRig.lLowerLeg, 0.36 + breath * 0.03, 0, 0, poseK);
                dampBoneContainerEuler(restRig.rLowerLeg, 0.20 + breath * 0.03, 0, 0, poseK);
              }
            }
          }
          if (state !== 'move' && state !== 'dash' && !isWheelRunShowcase) {
            const footAir = state === 'jump' ? 0.22 : 0;
            dampBoneContainerEuler(restRig.lFoot, footAir, 0, 0, poseK);
            dampBoneContainerEuler(restRig.rFoot, footAir, 0, 0, poseK);
          }
        }

        if (gear5HeadScaleDirty && activeEmote !== 'belly_laugh' && humanoidNodes.head) {
          humanoidNodes.head.scale.setScalar(1);
          gear5HeadScaleDirty = false;
        }

        // 2b. Organic Secondary Cloth & Hagoromo Cloud Scarf Driver (`Aura` & `Sash` bones — runs on every state!)
        if (gear5AuraRest || gear5SashRest) {
          const secK = 1 - Math.exp(-12 * dt);
          const w1 = Math.sin(elapsed * 3.8);
          const w2 = Math.cos(elapsed * 6.2);
          if (gear5AuraRest) {
            let auraRx = 0.06 + w2 * 0.10;
            let auraRy = w1 * 0.20;
            let auraRz = Math.cos(elapsed * 2.8) * 0.14;
            let auraFloatMeters = 0.015 + w1 * 0.028;
            if (state === 'dash') {
              auraRx = 0.48 + w2 * 0.08;
              auraRy = w1 * 0.14;
              auraRz = w1 * 0.10;
              auraFloatMeters = 0.035 + w2 * 0.012;
            } else if (state === 'move' || isWheelRunShowcase) {
              const runPhase = isWheelRunShowcase ? wheelPhase : walkCycle;
              const runS = Math.sin(runPhase);
              const runC = Math.cos(runPhase);
              auraRx = 0.28 + Math.abs(runS) * 0.10 + w2 * 0.06;
              auraRy = -runS * 0.22 + w1 * 0.08;
              auraRz = runC * 0.12;
              auraFloatMeters = 0.02 + Math.abs(runS) * 0.022;
            } else if (activeEmote === 'nika_float') {
              auraRx = 0.18 + w2 * 0.14;
              auraRy = w1 * 0.28;
              auraRz = Math.cos(elapsed * 3.2) * 0.18;
              auraFloatMeters = 0.05 + w1 * 0.024;
            } else if (activeEmote === 'belly_laugh' || activeEmote === 'giggle_slap') {
              auraRx = 0.10 + w2 * 0.12;
              auraRy = w1 * 0.24;
              auraRz = Math.cos(elapsed * 4.5) * 0.16;
              auraFloatMeters = 0.03 + Math.abs(Math.sin(elapsed * 9.6)) * 0.025;
            } else if (state === 'jump') {
              auraRx = 0.22 + w1 * 0.16;
              auraRy = Math.sin(elapsed * 5.4) * 0.28;
              auraRz = Math.cos(elapsed * 4.8) * 0.18;
              auraFloatMeters = 0.045 + w1 * 0.02;
            } else if (isStrike) {
              auraRx = 0.34 * swing - 0.14 * wind + w2 * 0.08;
              auraRy = -dir * 0.32 * swing + w1 * 0.12;
              auraRz = dir * 0.16 * swing;
              auraFloatMeters = 0.03 * swing + w1 * 0.015;
            }
            dampBoneContainerEuler(gear5AuraRest, auraRx, auraRy, auraRz, secK);
            if (gear5AuraNode && gear5AuraRestLocalPos && gear5AuraOneMeterUpLocal) {
              _tmpVecA
                .copy(gear5AuraRestLocalPos)
                .addScaledVector(gear5AuraOneMeterUpLocal, auraFloatMeters);
              (gear5AuraNode as THREE.Object3D).position.lerp(_tmpVecA, secK);
            }
          }
          if (gear5SashRest) {
            const sw1 = Math.sin(elapsed * 4.6 + 0.8);
            const sw2 = Math.cos(elapsed * 7.4);
            let sashRx = 0.05 + sw2 * 0.06;
            let sashRy = sw1 * 0.12;
            let sashRz = 0.05 + sw1 * 0.08;
            let sashMaxRad = 0.20;
            if (state === 'dash') {
              sashRx = 0.24 + sw2 * 0.08;
              sashRy = sw1 * 0.14;
              sashRz = 0.12 + sw1 * 0.08;
              sashMaxRad = 0.34;
            } else if (state === 'move' || isWheelRunShowcase) {
              const runPhase = isWheelRunShowcase ? wheelPhase : walkCycle;
              const runS = Math.sin(runPhase);
              const runC = Math.cos(runPhase);
              sashRx = 0.20 + Math.abs(runS) * 0.09 + sw2 * 0.04;
              sashRy = -runS * 0.16;
              sashRz = 0.08 + runC * 0.10;
              sashMaxRad = 0.34;
            } else if (state === 'jump') {
              sashRx = 0.18 + sw1 * 0.10;
              sashRy = sw2 * 0.16;
              sashRz = 0.16 + sw1 * 0.10;
              sashMaxRad = 0.34;
            } else if (isStrike) {
              sashRx = 0.24 * swing + sw2 * 0.08;
              sashRy = -dir * 0.20 * swing;
              sashRz = 0.14 + dir * 0.14 * swing;
              sashMaxRad = 0.34;
            }
            sashRx = THREE.MathUtils.clamp(sashRx, -sashMaxRad, sashMaxRad);
            sashRy = THREE.MathUtils.clamp(sashRy, -sashMaxRad, sashMaxRad);
            sashRz = THREE.MathUtils.clamp(sashRz, -sashMaxRad, sashMaxRad);
            dampBoneContainerEuler(gear5SashRest, sashRx, sashRy, sashRz, secK);
          }
        }

        if (humanoidNodes.hips && hipsRestLocalPos && hipsOneMeterDownLocal) {
          if (hipsDropMeters > 0.001) {
            wasHipsDropped = true;
            _tmpVecA
              .copy(hipsRestLocalPos)
              .addScaledVector(hipsOneMeterDownLocal, hipsDropMeters);
            humanoidNodes.hips.position.lerp(_tmpVecA, poseK);
          } else if (wasHipsDropped) {
            humanoidNodes.hips.position.lerp(hipsRestLocalPos, poseK);
            if (humanoidNodes.hips.position.distanceToSquared(hipsRestLocalPos) < 1e-5) {
              humanoidNodes.hips.position.copy(hipsRestLocalPos);
              wasHipsDropped = false;
            }
          }
        }

        // 3. Whole-Body Sakuga Motion Driver on `sakugaPivot`:
        // Full expressive driver for unrigged static GLBs (`!mixer && humanoidNodes.hips === null`, e.g. `tripo_local_*.glb`)
        // AND subtle physical follow-through (weighty lunge/recoil/KO) for rigged models!
        const useFullSakugaDriver = !mixer && humanoidNodes.hips === null;
        const hasLiveAnimatedMove = Boolean(mixer && hasAnimatedRunClip && !forceProceduralLocomotion);
        const hasLiveAnimatedDash = Boolean(mixer && hasAnimatedDashClip && !forceProceduralLocomotion);
        const hasLiveAnimatedIdle = Boolean(
          mixer && actionsByTag.has('idle') && !forceFormLocomotionPose && !forceProceduralLocomotion
        );
        const motionWeight = useFullSakugaDriver ? 1.0 : hasLiveAnimatedMove ? 0.2 : 0.38;

        let pivPosX = 0;
        let pivPosY = 0;
        let pivPosZ = 0;
        let pivRotX = 0;
        let pivRotY = 0;
        let pivRotZ = 0;
        let pivScaleX = 1;
        let pivScaleY = 1;
        let pivScaleZ = 1;

        if (state === 'ko') {
          pivRotX = -Math.PI * 0.46;
          pivPosY = 0.1;
        } else if (
          state === 'hitstun' ||
          state === 'launched' ||
          state === 'knockdown' ||
          state === 'ringout'
        ) {
          pivRotX = (state === 'launched' ? -0.48 : -0.32) * (useFullSakugaDriver ? 1 : 0.65);
          pivRotZ = Math.sin(elapsed * 26) * 0.075 * motionWeight;
          pivPosZ = -0.2 * motionWeight;
          if (useFullSakugaDriver) {
            pivScaleX = 1.05;
            pivScaleY = 0.95;
            pivScaleZ = 0.97;
          }
        } else if (state === 'move') {
          const strideSin = Math.sin(walkCycle);
          const strideCos = Math.cos(walkCycle);
          const bounce = Math.abs(strideSin);
          const speedLean = THREE.MathUtils.clamp(0.45 + moveSpeedRatio * 0.55, 0.35, 1.25);
          if (isBeastNonHumanoid && !hasAnimatedRunClip) {
            // Dragon / non-humanoid beasts without run clips glide via smooth serpentine undulation
            const swimFreq = 4.6;
            const amp = THREE.MathUtils.clamp(0.6 + moveSpeedRatio * 0.5, 0.5, 1.15);
            pivPosY = 0.1 + Math.sin(elapsed * swimFreq) * 0.14 * amp;
            pivPosX = Math.sin(elapsed * (swimFreq * 0.5)) * 0.12 * amp;
            pivRotX = 0.12 * amp + Math.cos(elapsed * swimFreq) * 0.05;
            pivRotY = Math.sin(elapsed * (swimFreq * 0.5)) * 0.16 * amp;
            pivRotZ = Math.cos(elapsed * (swimFreq * 0.5)) * 0.11 * amp;
          } else if (hasLiveAnimatedMove) {
            // Keep sakugaPivot subtle (~0.18..0.24) so it enhances real multi-bone GLB run clips without fighting them
            if (isBoundmanModel) {
              pivPosY = bounce * 0.09 * speedLean;
              pivRotX = 0.04 * speedLean;
              pivRotZ = -strideCos * 0.018 * speedLean;
            } else if (isGear5Active) {
              pivPosY = bounce * 0.055 * speedLean;
              pivRotX = 0.038 * speedLean;
              pivRotZ = -strideCos * 0.022 * speedLean;
            } else {
              pivPosY = bounce * 0.024 * speedLean;
              pivPosZ = 0.028 * speedLean;
              pivRotX = 0.042 * speedLean;
              pivRotZ = -strideCos * 0.016 * speedLean;
            }
          } else if (isBoundmanModel) {
            // Gear 4 Boundman: Iconic sky-hop elastic leaps springing off the ground on every stride!
            const hopSquash = 1 - bounce;
            pivPosY = bounce * 0.42 * speedLean;
            pivRotX = (0.18 + bounce * 0.10) * speedLean;
            pivRotZ = -strideCos * 0.07 * speedLean;
            pivScaleX = 1 + hopSquash * 0.075 - bounce * 0.045;
            pivScaleY = 1 - hopSquash * 0.09 + bounce * 0.085;
            pivScaleZ = 1 + hopSquash * 0.055;
          } else if (isSnakemanModel) {
            // Gear 4 Snakeman: Sleek low-profile aerodynamic assassin sprint speed lean!
            pivPosY = bounce * 0.04 * speedLean;
            pivPosZ = 0.12 * speedLean;
            pivRotX = 0.16 * speedLean;
            pivRotZ = -strideCos * 0.045 * speedLean;
            pivScaleX = 0.97;
            pivScaleZ = 1.05;
          } else if (isGear5Active) {
            // Gear 5 Sun God Nika: High-speed playful toon wheel-run bounce & squash-and-stretch!
            const wheelBounce = Math.abs(Math.sin(wheelPhase));
            pivPosY = 0.06 + wheelBounce * 0.14;
            pivRotX = (0.13 + wheelBounce * 0.045) * speedLean;
            pivRotZ = -strideCos * 0.075 * speedLean;
            pivScaleX = 1 - wheelBounce * 0.035 + (1 - wheelBounce) * 0.025;
            pivScaleY = 1 + wheelBounce * 0.055 - (1 - wheelBounce) * 0.03;
            pivScaleZ = 1 + 0.025;
          } else if (isGear2Active) {
            // Gear 2: Low explosive Soru sprinter drive
            pivPosY = bounce * 0.04 * speedLean;
            pivPosZ = 0.10 * speedLean;
            pivRotX = 0.14 * speedLean;
            pivRotZ = -strideCos * 0.04 * speedLean;
          } else if (isZoroAwakenedModel) {
            // Zoro KoH / Asura: Aggressive forward sword-ready predator lean
            pivPosY = bounce * 0.035 * speedLean;
            pivPosZ = 0.10 * speedLean;
            pivRotX = 0.15 * speedLean;
            pivRotZ = -strideCos * 0.035 * speedLean;
          } else if (isSanjiFlameActive) {
            // Sanji Diable / Ifrit Jambe: Hyper-agile crisp martial footwork glide
            const tempo = activeSanjiFlameTier >= 2 ? 1.18 : 1.08;
            const sBounce = Math.abs(Math.sin(walkCycle * tempo));
            pivPosY = sBounce * (activeSanjiFlameTier >= 2 ? 0.11 : 0.08) * speedLean;
            pivPosZ = 0.08 * speedLean;
            pivRotX = 0.14 * speedLean;
            pivRotZ = -Math.cos(walkCycle * tempo) * 0.055 * speedLean;
          } else if (useFullSakugaDriver) {
            pivPosY = bounce * 0.22 * speedLean;
            pivRotX = (0.26 + bounce * 0.04) * speedLean;
            pivRotY = strideSin * 0.19 * speedLean;
            pivRotZ = -strideCos * 0.055 * speedLean;
            pivScaleX = 1 - bounce * 0.025;
            pivScaleY = 1 + bounce * 0.045 - (1 - bounce) * 0.02;
            pivScaleZ = 1 + 0.03;
          } else {
            pivPosY = bounce * 0.05 * speedLean;
            pivRotX = 0.08 * speedLean;
            pivRotZ = -strideCos * 0.03 * speedLean;
          }
        } else if (state === 'dash') {
          if (isBeastNonHumanoid && !hasAnimatedDashClip) {
            const swimFreq = 6.8;
            const amp = 1.25;
            pivPosY = 0.16 + Math.sin(elapsed * swimFreq) * 0.14 * amp;
            pivPosX = Math.sin(elapsed * (swimFreq * 0.5)) * 0.12 * amp;
            pivRotX = 0.22 + Math.cos(elapsed * swimFreq) * 0.05;
            pivRotY = Math.sin(elapsed * (swimFreq * 0.5)) * 0.16 * amp;
            pivRotZ = Math.cos(elapsed * (swimFreq * 0.5)) * 0.11 * amp;
          } else if (hasLiveAnimatedDash) {
            pivPosY = isBoundmanModel ? 0.04 + Math.abs(Math.sin(elapsed * 8.4)) * 0.07 : 0.02;
            pivPosZ = 0.07;
            pivRotX = 0.075;
          } else if (isBoundmanModel) {
            // Gear 4 Boundman: Bounding elastic sky-hop Geppo dash!
            const dashHop = Math.abs(Math.sin(elapsed * 8.4));
            pivPosY = 0.16 + dashHop * 0.34;
            pivPosZ = 0.24;
            pivRotX = 0.32 + dashHop * 0.08;
            pivScaleX = 1.04 - dashHop * 0.06;
            pivScaleY = 0.94 + dashHop * 0.10;
            pivScaleZ = 1.08;
          } else if (isSnakemanModel) {
            // Gear 4 Snakeman: Blistering Black Mamba aerodynamic speed streak!
            pivRotX = 0.30;
            pivPosY = 0.05;
            pivPosZ = 0.26;
            pivScaleX = 0.94;
            pivScaleY = 0.96;
            pivScaleZ = 1.12;
          } else if (isGear5Active) {
            // Gear 5 Sun God Nika: Playful high-speed toon wheel-run dash + joyful wind-up lean!
            pivRotX = 0.28;
            pivPosY = 0.06 + Math.abs(Math.sin(wheelPhase)) * 0.14;
            pivPosZ = 0.22;
            pivRotZ = Math.sin(elapsed * 9) * 0.06;
            pivScaleX = 0.94;
            pivScaleY = 0.96;
            pivScaleZ = 1.10;
          } else if (isGear2Active) {
            pivRotX = 0.28;
            pivPosY = 0.04;
            pivPosZ = 0.24;
            pivScaleZ = 1.10;
          } else if (isZoroAwakenedModel) {
            pivRotX = 0.28;
            pivPosY = 0.04;
            pivPosZ = 0.24;
            pivScaleZ = 1.08;
          } else if (isSanjiFlameActive) {
            pivRotX = 0.26;
            pivPosY = 0.12 + Math.abs(Math.sin(elapsed * 12)) * 0.06;
            pivPosZ = 0.24;
            pivScaleZ = 1.09;
          } else if (useFullSakugaDriver) {
            pivRotX = 0.44;
            pivPosY = 0.14;
            pivPosZ = 0.28;
            pivScaleX = 0.93;
            pivScaleY = 0.95;
            pivScaleZ = 1.12;
          } else {
            pivRotX = 0.22;
            pivPosY = 0.04;
            pivPosZ = 0.14;
          }
        } else if (
          isLokiBespokeAnimatedRig &&
          (state === 'attack' ||
            (state === 'skill' &&
              (activeStrikeTag === 'attack_rl' ||
                activeStrikeTag === 'attack_up' ||
                activeStrikeTag === 'attack_slam' ||
                activeStrikeTag === 'attack_spin')))
        ) {
          // Bespoke multi-directional Loki NLA clips: reinforce (never fight!) the active 3D clip swing direction!
          if (activeStrikeTag === 'attack_rl') {
            // Right->Left backhand cleave: subtle forward lunge + matching R->L follow-through
            pivPosZ = -0.10 * wind + 0.30 * swing;
            pivPosY = -0.02 * wind + 0.04 * swing;
            pivRotX = -0.05 * wind + 0.10 * swing;
            pivRotY = -0.18 * wind + 0.24 * swing;
            pivRotZ = -0.04 * swing;
          } else if (activeStrikeTag === 'attack_up') {
            // Rising Uppercut: coiled crouch -> upward heave
            pivPosZ = -0.08 * wind + 0.26 * swing;
            pivPosY = -0.06 * wind + 0.16 * swing;
            pivRotX = 0.08 * wind - 0.14 * swing;
            pivRotY = 0.08 * wind - 0.12 * swing;
          } else if (activeStrikeTag === 'attack_slam') {
            // Overhead Smash: dramatic rise on windup -> weighty downward slam
            pivPosZ = -0.08 * wind + 0.34 * swing;
            pivPosY = 0.14 * wind;
            pivRotX = -0.12 * wind + 0.20 * swing;
          } else if (activeStrikeTag === 'attack_spin') {
            // Alternating Flurry: energetic forward drive + rhythmic L<->R body torque
            pivPosZ = -0.06 * wind + 0.34 * swing;
            pivPosY = 0.04 * swing;
            pivRotX = 0.08 * swing;
            pivRotY = Math.sin(p * Math.PI * 3) * 0.22;
            pivRotZ = Math.cos(p * Math.PI * 3) * 0.05;
          } else {
            // Default `attack` (Left->Right cleave): subtle forward lunge + matching L->R follow-through
            pivPosZ = -0.10 * wind + 0.30 * swing;
            pivPosY = -0.02 * wind + 0.04 * swing;
            pivRotX = -0.05 * wind + 0.10 * swing;
            pivRotY = 0.18 * wind - 0.24 * swing;
            pivRotZ = 0.04 * swing;
          }
        } else if (state === 'attack' || state === 'skill' || state === 'ultimate') {
          const isUltState = state === 'ultimate';
          const comboW = useFullSakugaDriver ? 1.0 : 0.48;
          if (styleName === 'combo_jab_right') {
            pivPosZ = (-0.18 * wind + 0.66 * swing) * comboW;
            pivPosY = (-0.03 * wind + 0.08 * swing) * (useFullSakugaDriver ? 1.0 : 0.34);
            pivRotX = (-0.10 * wind + 0.26 * swing) * (useFullSakugaDriver ? 1.0 : 0.42);
            pivRotY = (-0.46 * wind + 0.68 * swing) * (useFullSakugaDriver ? 1.0 : 0.52);
            pivRotZ = -0.10 * swing * (useFullSakugaDriver ? 1.0 : 0.38);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.05 * wind - 0.06 * swing;
              pivScaleY = 1 - 0.06 * wind + 0.04 * swing;
              pivScaleZ = 1 - 0.04 * wind + 0.16 * swing;
            }
          } else if (styleName === 'combo_hook_left') {
            pivPosZ = (-0.20 * wind + 0.68 * swing) * comboW;
            pivPosX = (0.14 * wind - 0.18 * swing) * comboW;
            pivPosY = (-0.04 * wind + 0.10 * swing) * (useFullSakugaDriver ? 1.0 : 0.34);
            pivRotX = (0.08 * wind + 0.24 * swing) * (useFullSakugaDriver ? 1.0 : 0.42);
            pivRotY = (0.58 * wind - 0.86 * swing) * (useFullSakugaDriver ? 1.0 : 0.56);
            pivRotZ = 0.16 * swing * (useFullSakugaDriver ? 1.0 : 0.42);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.07 * wind + 0.05 * swing;
              pivScaleY = 1 - 0.06 * wind + 0.03 * swing;
              pivScaleZ = 1 - 0.04 * wind + 0.12 * swing;
            }
          } else if (styleName === 'combo_uppercut') {
            const crouchT =
              p < 0.34
                ? smoothstep01(0, 0.24, p) * (1 - smoothstep01(0.24, 0.35, p))
                : 0;
            pivPosY = (-0.16 * crouchT + 0.42 * swing) * (useFullSakugaDriver ? 1.0 : 0.64);
            pivPosZ = (-0.14 * crouchT + 0.56 * swing) * (useFullSakugaDriver ? 1.0 : 0.54);
            pivRotX = (0.30 * crouchT - 0.34 * swing) * (useFullSakugaDriver ? 1.0 : 0.52);
            pivRotY = (-0.36 * crouchT + 0.48 * swing) * dir * (useFullSakugaDriver ? 1.0 : 0.48);
            pivRotZ = -0.12 * swing * dir * (useFullSakugaDriver ? 1.0 : 0.36);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.10 * crouchT - 0.08 * swing;
              pivScaleY = 1 - 0.14 * crouchT + 0.15 * swing;
              pivScaleZ = 1 + 0.06 * crouchT + 0.05 * swing;
            }
          } else if (styleName === 'combo_spin_backfist') {
            const spinArc = Math.sin(p * Math.PI);
            pivPosY = 0.16 * spinArc * (useFullSakugaDriver ? 1.0 : 0.62);
            pivPosZ = (-0.14 * wind + 0.62 * swing) * (useFullSakugaDriver ? 1.0 : 0.58);
            pivRotX = (isKicker ? -0.18 : 0.16) * spinArc * (useFullSakugaDriver ? 1.0 : 0.52);
            pivRotY = p * Math.PI * 2 * dir;
            pivRotZ = -0.18 * spinArc * dir * (useFullSakugaDriver ? 1.0 : 0.45);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.08 * spinArc;
              pivScaleY = 1 - 0.04 * spinArc;
              pivScaleZ = 1 + 0.08 * spinArc;
            }
          } else if (styleName === 'combo_flurry_barrage') {
            const flurry = Math.sin(elapsed * 46);
            pivPosZ = (0.34 + Math.abs(flurry) * 0.14) * (useFullSakugaDriver ? 1.0 : 0.62);
            pivPosY = (isKicker ? 0.14 : 0.04) * Math.abs(flurry) * (useFullSakugaDriver ? 1.0 : 0.5);
            pivRotX = (isKicker ? -0.18 : 0.16) * (useFullSakugaDriver ? 1.0 : 0.55);
            pivRotY = flurry * (useFullSakugaDriver ? 0.38 : 0.18);
            pivRotZ = -flurry * (useFullSakugaDriver ? 0.12 : 0.06);
            if (useFullSakugaDriver) {
              pivScaleX = 0.96;
              pivScaleY = 1 + Math.abs(flurry) * 0.03;
              pivScaleZ = 1.08 + Math.abs(flurry) * 0.06;
            }
          } else if (styleName === 'combo_apex_smash') {
            if (p < 0.34) {
              const rise = smoothstep01(0, 0.32, p);
              pivPosY = 0.42 * rise * (useFullSakugaDriver ? 1.0 : 0.85);
              pivPosZ = -0.16 * rise * (useFullSakugaDriver ? 1.0 : 0.68);
              pivRotX = -0.34 * rise * (useFullSakugaDriver ? 1.0 : 0.72);
              if (useFullSakugaDriver) {
                pivScaleX = 1 - 0.06 * rise;
                pivScaleY = 1 + 0.12 * rise;
                pivScaleZ = 1 - 0.04 * rise;
              }
            } else {
              const slamT = smoothstep01(0.34, 0.58, p);
              const impactArc = Math.sin(slamT * Math.PI * 0.85);
              pivPosY = 0.42 * (1 - slamT) * (useFullSakugaDriver ? 1.0 : 0.85);
              pivPosZ = 0.78 * impactArc * (useFullSakugaDriver ? 1.0 : 0.72);
              pivRotX = 0.62 * impactArc * (useFullSakugaDriver ? 1.0 : 0.72);
              pivRotY = 0.14 * dir * impactArc;
              if (useFullSakugaDriver) {
                const squash = Math.sin(slamT * Math.PI);
                pivScaleX = 1 + 0.14 * squash;
                pivScaleY = 1 - 0.16 * squash;
                pivScaleZ = 1 + 0.12 * squash;
              }
            }
          } else if (styleName === 'combo_sweep_low') {
            const sweepArc = Math.sin(p * Math.PI);
            pivPosY = (useFullSakugaDriver ? -0.22 : -0.06) * sweepArc;
            pivPosZ = 0.46 * swing * (useFullSakugaDriver ? 1.0 : 0.62);
            pivRotX = 0.30 * sweepArc * (useFullSakugaDriver ? 1.0 : 0.52);
            pivRotY = p * Math.PI * 2 * dir;
            pivRotZ = -0.22 * sweepArc * dir * (useFullSakugaDriver ? 1.0 : 0.45);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.14 * sweepArc;
              pivScaleY = 1 - 0.18 * sweepArc;
              pivScaleZ = 1 + 0.10 * sweepArc;
            }
          } else if (styleName === 'combo_lunge_pierce') {
            pivPosZ = (-0.26 * wind + 0.95 * swing) * (useFullSakugaDriver ? 1.0 : 0.72);
            pivPosY = (-0.08 * wind + 0.10 * swing) * (useFullSakugaDriver ? 1.0 : 0.45);
            pivRotX =
              (0.12 * wind + (isKicker ? -0.24 : 0.38) * swing) *
              (useFullSakugaDriver ? 1.0 : 0.56);
            pivRotY = (-0.36 * wind + 0.52 * swing) * dir * (useFullSakugaDriver ? 1.0 : 0.48);
            pivRotZ = -0.10 * swing * dir * (useFullSakugaDriver ? 1.0 : 0.35);
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.06 * wind - 0.08 * swing;
              pivScaleY = 1 - 0.08 * wind + 0.02 * swing;
              pivScaleZ = 1 - 0.05 * wind + 0.24 * swing;
            }
          } else if (styleName === 'gatling_storm') {
            pivPosY = 0;
            pivPosZ = 0.24;
            pivRotX = 0.08;
            pivRotY = Math.sin(elapsed * 56) * 0.07;
          } else if (styleName === 'storm_spiral') {
            pivPosY = (isUltState ? 0.45 : 0.22) * swing;
            pivPosZ = 0.28;
            pivRotY = p * Math.PI * 4;
          } else if (styleName === 'spin_sweep') {
            pivPosY = (isUltState ? 0.34 : 0.2) * swing;
            pivPosZ = 0.36 * swing;
            pivRotY = p * Math.PI * (isUltState ? 6 : 4) * dir;
          } else if (styleName === 'handstand_spin') {
            pivPosY = 0.85;
            pivRotX = Math.PI * 0.88;
            pivRotY = p * Math.PI * 4 * dir;
          } else if (styleName === 'vertical_split_kick') {
            pivPosY = 0.22 * swing;
            pivPosZ = 0.32 * swing;
            pivRotX = -0.28 * swing;
            pivRotY = 0.42 * swing * dir;
          } else if (styleName === 'sky_meteor_drop') {
            if (inStartup) {
              pivPosY = 0.28 * smoothstep01(0, 0.35, p);
              pivRotX = -0.42;
              pivRotY = p * Math.PI * 4;
            } else {
              pivPosY = 0.08;
              pivPosZ = 0.58 * swing;
              pivRotX = 0.72 * swing;
              pivRotY = 0.22 * dir;
            }
          } else if (styleName === 'flurry_kick') {
            pivPosY = 0.14 * swing;
            pivPosZ = 0.36;
            pivRotX = -0.22;
            pivRotY = Math.sin(elapsed * 22) * 0.36;
          } else if (styleName === 'flurry_kick_ult') {
            if (p < 0.62) {
              pivPosY = 0.95 * smoothstep01(0, 0.24, p);
              pivRotX = -0.32;
              pivRotY = p * Math.PI * 6;
            } else {
              const dropT = smoothstep01(0.62, 0.85, p);
              pivPosY = 0.95 * (1 - dropT);
              pivPosZ = 0.78 * Math.sin(((p - 0.62) / 0.38) * Math.PI);
              pivRotX = 0.68 * (1 - dropT * 0.35);
            }
          } else if (styleName === 'sword_iaido_ult') {
            if (p < 0.38) {
              const crouch = smoothstep01(0, 0.34, p);
              pivPosY = -0.06 * crouch;
              pivPosZ = -0.35 * crouch;
              pivRotX = 0.24 * crouch;
              pivRotY = -0.42 * dir * crouch;
            } else if (p < 0.72) {
              const dashT = smoothstep01(0.38, 0.56, p);
              pivPosY = 0.14 * Math.sin(dashT * Math.PI);
              pivPosZ = THREE.MathUtils.lerp(-0.35, 1.35, dashT);
              pivRotX = 0.32 * dashT;
              pivRotY = THREE.MathUtils.lerp(-0.42, 0.56, dashT) * dir;
            } else {
              const holdT = smoothstep01(0.72, 0.95, p);
              pivPosY = -0.04 * holdT;
              pivPosZ = THREE.MathUtils.lerp(1.35, 0.92, holdT);
              pivRotX = 0.18;
              pivRotY = 0.34 * dir;
            }
          } else if (styleName === 'sword_iaido') {
            pivPosZ = inStartup ? -0.24 : 0.85 * swing;
            pivRotX = inStartup ? 0.18 : 0.28 * swing;
            pivRotY = (inStartup ? -0.38 : 0.45 * swing) * dir;
          } else if (styleName === 'sword_slash') {
            pivPosZ = (-0.18 * wind + 0.65 * swing);
            pivRotX = 0.22 * swing;
            pivRotY = (-0.42 * wind + 0.58 * swing) * dir;
          } else if (styleName === 'soru_blink') {
            pivPosY = inStartup ? -0.08 : 0.12 * swing;
            pivPosZ = inStartup ? -0.28 : 1.15 * swing;
            pivRotX = inStartup ? 0.48 : 0.34 * swing;
            pivRotY = (inStartup ? -0.25 : 0.48 * swing) * dir;
          } else if (styleName === 'thunder_bagua_blitz') {
            pivPosY = inStartup ? -0.04 : 0.18 * swing;
            pivPosZ = inStartup ? -0.32 : 1.25 * swing;
            pivRotX = inStartup ? 0.22 : 0.46 * swing;
            pivRotY = (inStartup ? -0.52 : 0.85 * swing) * dir;
          } else if (styleName === 'overhead_cleave') {
            pivPosY = inStartup ? 0.28 : 0.04;
            pivPosZ = inStartup ? -0.14 : 0.72 * swing;
            pivRotX = inStartup ? -0.34 : 0.56 * swing;
          } else if (styleName === 'ground_slam') {
            pivPosY = inStartup ? 0.22 : 0;
            pivPosZ = inStartup ? -0.12 : 0.55 * swing;
            pivRotX = inStartup ? -0.25 : 0.36 * swing;
          } else if (styleName === 'ground_slam_ult') {
            if (p < 0.42) {
              const rise = smoothstep01(0, 0.4, p);
              pivPosY = 0.85 * rise;
              pivPosZ = -0.18 * rise;
              pivRotX = -0.36 * rise;
            } else {
              const slamT = smoothstep01(0.42, 0.68, p);
              pivPosY = 0.85 * (1 - slamT);
              pivPosZ = 0.92 * Math.sin(slamT * Math.PI * 0.75);
              pivRotX = 0.58 * Math.sin(slamT * Math.PI * 0.75);
            }
          } else if (styleName === 'sky_summon_ult') {
            if (p < 0.55) {
              const rise = smoothstep01(0, 0.45, p);
              pivPosY = 0.95 * rise + Math.sin(elapsed * 18) * 0.03;
              pivRotX = -0.34 * rise;
              pivRotY = Math.sin(elapsed * 6) * 0.14;
            } else {
              const dropT = smoothstep01(0.55, 0.82, p);
              pivPosY = 0.95 * (1 - dropT);
              pivPosZ = 0.45 * Math.sin(dropT * Math.PI);
              pivRotX = 0.38 * Math.sin(dropT * Math.PI);
            }
          } else if (styleName === 'beam_cast' || styleName === 'beam_cast_ult') {
            const isBeamUlt = styleName === 'beam_cast_ult';
            const charging = isBeamUlt ? p < 0.36 : inStartup;
            pivPosZ = charging ? (isBeamUlt ? -0.38 : -0.22) : isBeamUlt ? 0.45 : 0.24;
            pivRotX = charging
              ? isBeamUlt
                ? -0.26
                : -0.16
              : (isBeamUlt ? 0.22 : 0.14) + Math.sin(elapsed * 30) * 0.05;
          } else if (styleName === 'twin_bazooka') {
            pivPosZ = inStartup ? -0.38 : 0.88 * swing;
            pivRotX = inStartup ? -0.18 : 0.38 * swing;
          } else if (styleName === 'thumb_blow_giant' || styleName === 'thumb_blow_corkscrew') {
            pivPosY = inStartup ? 0.12 : 0.16 * swing;
            pivPosZ = inStartup ? -0.25 : 0.85 * swing;
            pivRotX = inStartup ? -0.2 : 0.36 * swing;
            pivRotY =
              styleName === 'thumb_blow_corkscrew' && !inStartup
                ? p * Math.PI * 2 * dir
                : (inStartup ? -0.22 : 0.52 * swing) * dir;
          } else if (styleName === 'giant_leg_axe') {
            pivPosY = inStartup ? 0.38 : 0.08;
            pivPosZ = inStartup ? -0.12 : 0.65 * swing;
            pivRotX = inStartup ? -0.34 : 0.52 * swing;
          } else if (state === 'attack') {
            // Standard 3-Phase Sakuga Strike (`windup 0..0.28 -> snap strike 0.28..0.55 -> follow-through 0.55..1.0`)
            const stretchBoost =
              useFullSakugaDriver && activeStretchLimb !== 'none'
                ? Math.min(0.35, (activeStretchAmount - 1) * 0.22)
                : 0;
            const lungeW = useFullSakugaDriver ? 1.0 : 0.52;
            pivPosZ = (-0.24 * wind + (0.64 + stretchBoost) * swing) * lungeW;
            pivPosY = (-0.04 * wind + 0.09 * swing) * (useFullSakugaDriver ? 1 : 0.34);
            pivRotX = (-0.15 * wind + 0.3 * swing) * motionWeight;
            pivRotY =
              (strikeSide === 0 ? 0 : dir * (-0.44 * wind + 0.62 * swing)) *
              (useFullSakugaDriver ? 1.0 : 0.56);
            pivRotZ = (strikeSide === 0 ? 0 : dir * -0.11 * swing) * motionWeight;
            if (useFullSakugaDriver) {
              pivScaleX = 1 + 0.05 * wind - 0.06 * swing;
              pivScaleY = 1 - 0.07 * wind + 0.05 * swing;
              pivScaleZ = 1 - 0.04 * wind + (0.15 + stretchBoost) * swing;
            }
          } else if (useFullSakugaDriver || forceSkillPose) {
            if (isUltState) {
              if (p < 0.52) {
                const charge = smoothstep01(0, 0.46, p);
                pivPosY = 0.92 * charge + Math.sin(elapsed * 22) * 0.03;
                pivRotX = -0.24 * charge;
                pivRotY = Math.sin(elapsed * 7.5) * 0.16;
              } else {
                const slamT = THREE.MathUtils.clamp((p - 0.52) / 0.48, 0, 1);
                const dropCurve = 1 - smoothstep01(0, 0.45, slamT);
                const impactPulse = Math.sin(slamT * Math.PI);
                pivPosY = 0.92 * dropCurve;
                pivPosZ = 0.88 * impactPulse;
                pivRotX = 0.38 * impactPulse;
                pivRotY = 0.28 * impactPulse * dir;
              }
            } else if (p < 0.28) {
              const crouch = smoothstep01(0, 0.28, p);
              pivPosZ = -0.26 * crouch;
              pivRotX = 0.24 * crouch;
              pivRotY = -0.52 * dir * crouch;
            } else {
              const burstT = THREE.MathUtils.clamp((p - 0.28) / 0.72, 0, 1);
              const arc = swing;
              pivPosY = 0.48 * arc;
              pivPosZ = 0.78 * arc;
              pivRotX = 0.32 * arc;
              pivRotY = (-0.52 + smoothstep01(0, 0.82, burstT) * Math.PI * 2) * dir;
            }
          }
        } else if (state === 'guard' || state === 'perfect_guard') {
          if (useFullSakugaDriver) {
            pivPosZ = -0.12;
            pivRotX = 0.14;
            pivRotY = state === 'perfect_guard' ? 0.32 : -0.26;
            pivScaleX = 1.04;
            pivScaleY = 0.95;
          }
        } else if (state === 'charge_heavy') {
          if (useFullSakugaDriver) {
            const pulse = Math.sin(elapsed * 18) * 0.03;
            pivPosZ = -0.16;
            pivRotX = -0.14;
            pivRotY = -0.34;
            pivScaleX = 1.05 + pulse;
            pivScaleY = 0.93 - pulse;
          }
        } else if (state === 'jump') {
          if (isBoundmanModel) {
            const bAir = Math.abs(Math.sin(elapsed * 7.0));
            pivPosY = bAir * 0.10;
            pivScaleX = 1.04 - bAir * 0.03;
            pivScaleY = 0.96 + bAir * 0.05;
            pivScaleZ = 1.04 - bAir * 0.03;
          } else if (isSnakemanModel) {
            pivRotX = 0.14;
            pivScaleX = 0.96;
            pivScaleY = 1.04;
            pivScaleZ = 0.98;
          } else if (isGear5Active) {
            pivRotX = 0.08;
            pivRotZ = Math.sin(elapsed * 6.4) * 0.05;
            pivScaleX = 0.97;
            pivScaleY = 1.04;
            pivScaleZ = 0.97;
          } else if (useFullSakugaDriver) {
            pivRotX = 0.18;
            pivScaleX = 0.96;
            pivScaleY = 1.06;
            pivScaleZ = 0.96;
          }
        } else if (state === 'transform') {
          if (isGear2 && !useFullSakugaDriver) {
            pivPosY = 0;
            pivRotX = 0;
          } else {
            const surge = Math.sin(elapsed * 20) * 0.025;
            pivPosY = useFullSakugaDriver ? 0.22 : 0.08;
            pivRotX = -0.22 * motionWeight;
            if (useFullSakugaDriver) {
              pivScaleX = 1.07 + surge;
              pivScaleY = 1.08 + surge;
              pivScaleZ = 1.07 + surge;
            }
          }
        } else if (isBoundmanModel) {
          // Iconic Gear 4 Boundman continuous elastic spring bounce + subtle balloon squash-and-stretch!
          const bounce = Math.abs(Math.sin(elapsed * 5.8));
          const squash = 1 - bounce;
          const idleW = hasLiveAnimatedIdle ? 0.32 : 1.0;
          pivPosY = bounce * 0.26 * idleW;
          pivRotZ = Math.sin(elapsed * 2.9) * 0.045 * idleW;
          pivScaleX = 1 + (squash * 0.065 - bounce * 0.035) * idleW;
          pivScaleY = 1 + (-squash * 0.075 + bounce * 0.06) * idleW;
          pivScaleZ = 1 + (squash * 0.055 - bounce * 0.03) * idleW;
        } else if (isSnakemanModel) {
          // Gear 4 Snakeman sleek coiled viper tension & razor predatory sway!
          const viperSway = Math.sin(elapsed * 2.8);
          const idleW = hasLiveAnimatedIdle ? 0.35 : 1.0;
          pivPosY = Math.sin(elapsed * 2.5) * 0.012;
          pivRotX = 0.05 * idleW;
          pivRotY = viperSway * 0.055 * idleW;
          pivScaleX = 1 - 0.015 * idleW;
          pivScaleY = 1 + 0.015 * idleW;
          pivScaleZ = 1 - 0.015 * idleW;
        } else if (isGear5Active && state === 'idle' && isShowcaseMode && activeEmote) {
          if (activeEmote === 'belly_laugh') {
            const lb = 0.5 - 0.5 * Math.cos(elapsed * 9.6);
            pivPosY = lb * 0.06;
            pivRotZ = Math.sin(elapsed * 4.8) * 0.045;
            pivScaleX = 1 + lb * 0.04;
            pivScaleY = 1 - lb * 0.035;
            pivScaleZ = 1 + lb * 0.03;
          } else if (activeEmote === 'nika_float') {
            pivPosY = 0.26 + Math.sin(elapsed * 2.8) * 0.05;
            pivRotX = -0.10 + Math.sin(elapsed * 2.1) * 0.04;
            pivRotZ = Math.sin(elapsed * 1.9) * 0.06;
            pivScaleX = 1 + Math.sin(elapsed * 3.4) * 0.02;
            pivScaleY = 1 - Math.sin(elapsed * 3.4) * 0.02;
            pivScaleZ = 1;
          } else if (activeEmote === 'wheel_run') {
            const wb = Math.abs(Math.sin(wheelPhase));
            pivPosY = 0.06 + wb * 0.14;
            pivRotX = 0.14 + wb * 0.04;
            pivRotZ = -Math.cos(wheelPhase) * 0.06;
            pivScaleX = 1 - wb * 0.035 + (1 - wb) * 0.025;
            pivScaleY = 1 + wb * 0.055 - (1 - wb) * 0.03;
            pivScaleZ = 1 + 0.025;
          } else if (activeEmote === 'giggle_slap') {
            const gb = 0.5 - 0.5 * Math.cos(elapsed * 8.4);
            pivPosY = gb * 0.03;
            pivRotZ = Math.sin(elapsed * 6.5) * 0.065;
            pivScaleX = 1 + (1 - gb) * 0.055;
            pivScaleY = 1 - (1 - gb) * 0.055;
            pivScaleZ = 1 + (1 - gb) * 0.035;
          } else {
            const fb = 0.5 - 0.5 * Math.cos(elapsed * 4.4);
            pivPosY = fb * 0.04;
            pivRotY = Math.sin(elapsed * 1.8) * 0.08;
            pivScaleX = 1 + (fb - 0.5) * 0.03;
            pivScaleY = 1 - (fb - 0.5) * 0.03;
            pivScaleZ = 1;
          }
        } else if (isGear5Active && !useFullSakugaDriver) {
          // Buoyant Nika weightless squash-and-stretch + playful lateral groove
          const g5Bounce = 0.5 - 0.5 * Math.cos(elapsed * 4.8);
          const g5Groove = Math.sin(elapsed * 2.4);
          const idleW = hasLiveAnimatedIdle ? 0.45 : 1.0;
          pivPosY = (1 - g5Bounce) * 0.03 * idleW;
          pivRotZ = g5Groove * 0.035 * idleW;
          pivScaleX = 1 + (g5Bounce - 0.5) * 0.032 * idleW;
          pivScaleY = 1 - (g5Bounce - 0.5) * 0.044 * idleW;
          pivScaleZ = 1 + (g5Bounce - 0.5) * 0.024 * idleW;
        } else if (isGear2Active && !useFullSakugaDriver) {
          // Gear 2 taut steam-pressurized crouch readiness
          const g2Pulse = Math.sin(elapsed * 6.4);
          const idleW = hasLiveAnimatedIdle ? 0.4 : 1.0;
          pivPosY = Math.sin(elapsed * 2.5) * 0.012;
          pivRotX = 0.05 * idleW;
          pivScaleX = 1 + (0.014 - g2Pulse * 0.008) * idleW;
          pivScaleY = 1 + (-0.014 + g2Pulse * 0.01) * idleW;
          pivScaleZ = 1 + (0.014 - g2Pulse * 0.008) * idleW;
        } else if (isZoroAwakenedModel && !useFullSakugaDriver) {
          // Zoro KoH / Asura poised predator stillness + subtle breathing
          const idleW = hasLiveAnimatedIdle ? 0.4 : 1.0;
          pivPosY = Math.sin(elapsed * 2.5) * 0.012;
          pivRotX = 0.04 * idleW;
          pivRotY = (-0.04 + Math.sin(elapsed * 1.4) * 0.025) * idleW;
        } else if (isSanjiFlameActive && !useFullSakugaDriver) {
          // Sanji Diable / Ifrit Jambe light-footed martial-arts bounce
          const sBounce = 0.5 - 0.5 * Math.cos(elapsed * (activeSanjiFlameTier >= 2 ? 7.2 : 5.4));
          const idleW = hasLiveAnimatedIdle ? 0.42 : 1.0;
          pivPosY = (1 - sBounce) * (activeSanjiFlameTier >= 2 ? 0.055 : 0.035) * idleW;
          pivRotZ = Math.sin(elapsed * 2.6) * 0.025 * idleW;
        } else if (useFullSakugaDriver) {
          // Idle: smooth heroic breathing scale/bob + confident anime yaw sway
          const g5Bounce = isGear5Active ? Math.abs(Math.sin(elapsed * 5.2)) * 0.09 : 0;
          pivPosY = Math.max(0, breath * 0.032) + g5Bounce;
          pivRotX = 0.022 + breath * 0.016;
          pivRotY = Math.sin(elapsed * 1.65) * 0.078;
          pivRotZ = Math.cos(elapsed * 1.65) * 0.018;
          pivScaleX = 1 - breath * 0.014;
          pivScaleY = 1 + breath * 0.024;
          pivScaleZ = 1 - breath * 0.014;
        } else if (!mixer && hasHumanoidRig) {
          // Subtle living breathing presence for rigged humanoids without embedded clips
          pivPosY = Math.sin(elapsed * 2.5) * 0.015;
          pivRotZ = Math.sin(elapsed * 1.25) * 0.008;
          pivScaleX = 1 - breath * 0.008;
          pivScaleY = 1 + breath * 0.012;
          pivScaleZ = 1 - breath * 0.008;
        } else {
          // Subtle alive breathing + weight sway in idle for all animated GLBs
          pivPosY = Math.sin(elapsed * 2.5) * 0.015;
          pivRotZ = Math.sin(elapsed * 1.25) * 0.008;
          pivScaleX = 1 - breath * 0.005;
          pivScaleY = 1 + breath * 0.008;
          pivScaleZ = 1 - breath * 0.005;
        }

        if (
          isLokiBespokeAnimatedRig &&
          ((state === 'skill' &&
            activeStrikeTag !== 'attack_rl' &&
            activeStrikeTag !== 'attack_up' &&
            activeStrikeTag !== 'attack_slam' &&
            activeStrikeTag !== 'attack_spin') ||
            state === 'ultimate')
        ) {
          // Bespoke NLA animations already drive full-body spine pitch, torso yaw, Ragnir_Grip swing,
          // and airborne leap; keep sakugaPivot focused on weighty forward lunge + grounded stability!
          pivRotX *= 0.32;
          pivRotY *= 0.42;
          pivPosY *= 0.45;
        }

        if (isLokiBespokeAnimatedRig && isStrike && !isBeastNonHumanoid) {
          const turn=activeStrikeTag==='attack_rl' ? -1 : 1;
          const slam=activeStrikeTag==='attack_slam' || state==='ultimate';
          const twist=activeStrikeTag==='attack_spin' ? Math.sin(p*4*Math.PI) : turn*(swing-wind);
          const settle=Math.sin(Math.PI*THREE.MathUtils.smoothstep(p,.37,.91));
          pivRotY+=twist*(slam?.16:.34);
          pivRotX+=.09*settle-.075*wind;
          pivRotZ-=turn*.065*settle;
          pivPosX+=.12*twist;
          pivPosZ+=.32*swing-.14*wind+.18*settle;
          pivPosY-=.10*wind+.12*settle;
        }

        // Short links transfer weight across the planted foot. Save big rotations
        // for the finisher, avoiding a full turn in an 80 ms contact window.
        const link=motionOpts?.chainVariant;
        const shortLink=link!==undefined && !motionOpts?.chainFinish;
        if(link!==undefined && isStrike){
          const drive=Math.sin(Math.PI*Math.min(1,p/.76));
          const load=Math.sin(Math.PI*Math.min(1,p/.3));
          const weight=shortLink?.65:1;
          const sweep=link===1 || link===3;
          const lift=link===2?1:link===4?-1:0;
          pivRotY=(shortLink?Math.sin(pivRotY)*.42:pivRotY)+dir*(sweep?.48:.21)*(drive-load)*weight;
          pivRotZ+=dir*(sweep?.18:.09)*drive*weight;
          pivRotX+=((.16-.27*lift)*drive-.12*load)*weight;
          pivPosZ+=((link===0?.44:.22)*drive-.12*load)*weight;
          pivPosX+=dir*(sweep?.21:.08)*drive*weight;
          pivPosY+=(lift*.19*drive-.09*load)*weight;
        }
        // Direct spin continuity during spinning skills; smooth damping everywhere else
        const spinningSkill =
          !shortLink && !isLokiBespokeAnimatedRig &&
          ((useFullSakugaDriver && state === 'skill' && p >= 0.28 && styleName === 'standard') ||
            ((forceSkillPose || useFullSakugaDriver) &&
              (styleName === 'spin_sweep' ||
                styleName === 'storm_spiral' ||
                styleName === 'handstand_spin' ||
                styleName === 'combo_spin_backfist' ||
                styleName === 'combo_sweep_low' ||
                (styleName === 'flurry_kick_ult' && p < 0.62) ||
                (styleName === 'sky_meteor_drop' && inStartup) ||
                (styleName === 'thumb_blow_corkscrew' && !inStartup))));
        if (!spinningSkill && Math.abs(sakugaPivot.rotation.y) > Math.PI) {
          sakugaPivot.rotation.y = Math.atan2(
            Math.sin(sakugaPivot.rotation.y),
            Math.cos(sakugaPivot.rotation.y)
          );
        }
        sakugaPivot.position.x = THREE.MathUtils.lerp(sakugaPivot.position.x, pivPosX, k);
        sakugaPivot.position.y = THREE.MathUtils.lerp(sakugaPivot.position.y, pivPosY, k);
        sakugaPivot.position.z = THREE.MathUtils.lerp(sakugaPivot.position.z, pivPosZ, k);
        sakugaPivot.rotation.x = THREE.MathUtils.lerp(sakugaPivot.rotation.x, pivRotX, k);
        sakugaPivot.rotation.y = spinningSkill
          ? pivRotY
          : THREE.MathUtils.lerp(sakugaPivot.rotation.y, pivRotY, k);
        sakugaPivot.rotation.z = THREE.MathUtils.lerp(sakugaPivot.rotation.z, pivRotZ, k);
        sakugaPivot.scale.x = THREE.MathUtils.lerp(sakugaPivot.scale.x, pivScaleX, k);
        sakugaPivot.scale.y = THREE.MathUtils.lerp(sakugaPivot.scale.y, pivScaleY, k);
        sakugaPivot.scale.z = THREE.MathUtils.lerp(sakugaPivot.scale.z, pivScaleZ, k);

        // 3b. Gear 5 Cartoon Wheel-Spin Running FX (`Gear5WheelRunFX`, 0 GC)
        if (gear5WheelRunFX) {
          const speedRatioForWheel = THREE.MathUtils.clamp(
            motionOpts?.moveSpeedRatio ?? 1.0,
            0,
            1.45
          );
          const wheelActive =
            isGear5Active &&
            (isWheelRunShowcase ||
              state === 'dash' ||
              (state === 'move' && speedRatioForWheel > 0.26));
          const targetWheelAlpha = wheelActive ? (state === 'dash' ? 0.95 : 0.90) : 0;
          const alphaDamp = 1 - Math.exp(-14 * dt);
          gear5WheelRunFX.alpha += (targetWheelAlpha - gear5WheelRunFX.alpha) * alphaDamp;

          if (gear5WheelRunFX.alpha > 0.02) {
            gear5WheelRunFX.group.visible = true;
            const spinDelta =
              dt * (26 + speedRatioForWheel * 16) * (state === 'dash' ? 1.35 : 1.0);
            gear5WheelRunFX.wheelDiscL.rotation.x -= spinDelta;
            gear5WheelRunFX.wheelDiscR.rotation.x -= spinDelta;
            const wheelSq = Math.sin(elapsed * 22);
            gear5WheelRunFX.wheelDiscL.scale.set(
              1.06 + wheelSq * 0.08,
              0.94 - wheelSq * 0.06,
              1
            );
            gear5WheelRunFX.wheelDiscR.scale.set(
              1.06 - wheelSq * 0.08,
              0.94 + wheelSq * 0.06,
              1
            );
            gear5WheelRunFX.groundSwirl.rotation.z += dt * 16;

            const discOpacity = gear5WheelRunFX.alpha * 0.88;
            gear5WheelRunFX.wheelMat.opacity = discOpacity;
            gear5WheelRunFX.groundMat.opacity = discOpacity;

            for (let i = 0; i < gear5WheelRunFX.cloudTufts.length; i++) {
              const phase = (elapsed * 3.8 + i * 0.25) % 1;
              const arc = Math.sin(phase * Math.PI);
              const tuft = gear5WheelRunFX.cloudTufts[i];
              const tuftMat = gear5WheelRunFX.cloudMats[i];
              tuft.visible = true;
              tuft.position.set(
                (i % 2 === 0 ? -1 : 1) * desiredHeight * 0.09,
                -desiredHeight * 0.14 + arc * 0.16,
                -0.18 - phase * desiredHeight * 0.52
              );
              const tuftScale = desiredHeight * (0.13 + arc * 0.17);
              tuft.scale.set(tuftScale, tuftScale, 1);
              tuftMat.opacity = gear5WheelRunFX.alpha * 0.88 * arc;
            }
          } else {
            gear5WheelRunFX.group.visible = false;
          }
        }

        // 3c. Gear 5 Showcase 3D Comic Reaction Sprites (`Gear5ExpressionFX`, 0 GC)
        if (gear5ExprFX) {
          if (isGear5Active && state === 'idle' && isShowcaseMode && activeEmote) {
            gear5ExprFX.group.visible = true;
            const showLaugh =
              activeEmote === 'belly_laugh' || activeEmote === 'giggle_slap';
            const showTears =
              activeEmote === 'belly_laugh' || activeEmote === 'giggle_slap';
            const showDrum =
              activeEmote === 'nika_float' ||
              activeEmote === 'wheel_run' ||
              activeEmote === 'nika_flex';
            const showGleam =
              activeEmote === 'nika_float' ||
              activeEmote === 'wheel_run' ||
              activeEmote === 'giggle_slap' ||
              activeEmote === 'nika_flex';

            gear5ExprFX.laugh.sprite.visible = showLaugh;
            gear5ExprFX.tears.sprite.visible = showTears;
            gear5ExprFX.drum.sprite.visible = showDrum;
            gear5ExprFX.gleam.sprite.visible = showGleam;

            if (showLaugh) {
              const pop = 0.82 + Math.abs(Math.sin(elapsed * 6.8)) * 0.24;
              const bob = Math.sin(elapsed * 5.2) * desiredHeight * 0.025;
              gear5ExprFX.laugh.sprite.position.set(
                desiredHeight * (activeEmote === 'giggle_slap' ? 0.30 : 0.38),
                desiredHeight * (activeEmote === 'giggle_slap' ? 1.02 : 1.12) + bob,
                desiredHeight * 0.06
              );
              gear5ExprFX.laugh.sprite.scale.set(
                desiredHeight * 0.42 * pop,
                desiredHeight * 0.21 * pop,
                1
              );
              gear5ExprFX.laugh.mat.opacity = 0.96;
            }
            if (showTears) {
              const pop = 0.80 + Math.abs(Math.sin(elapsed * 7.6 + 1.1)) * 0.25;
              const bob = Math.sin(elapsed * 6.0 + 0.8) * desiredHeight * 0.022;
              gear5ExprFX.tears.sprite.position.set(
                -desiredHeight * 0.36,
                desiredHeight * (activeEmote === 'giggle_slap' ? 0.86 : 0.96) + bob,
                desiredHeight * 0.07
              );
              gear5ExprFX.tears.sprite.scale.set(
                desiredHeight * 0.24 * pop,
                desiredHeight * 0.24 * pop,
                1
              );
              gear5ExprFX.tears.mat.opacity = 0.94;
            }
            if (showDrum) {
              const pop = 0.84 + Math.abs(Math.sin(elapsed * 5.4 + 0.6)) * 0.22;
              const bob = Math.sin(elapsed * 4.2 + 0.4) * desiredHeight * 0.025;
              gear5ExprFX.drum.sprite.position.set(
                activeEmote === 'wheel_run' ? desiredHeight * 0.38 : -desiredHeight * 0.39,
                desiredHeight * (activeEmote === 'nika_float' ? 1.14 : 0.98) + bob,
                desiredHeight * 0.06
              );
              gear5ExprFX.drum.sprite.scale.set(
                desiredHeight * 0.40 * pop,
                desiredHeight * 0.20 * pop,
                1
              );
              gear5ExprFX.drum.mat.opacity = 0.95;
            }
            if (showGleam) {
              const pop = 0.78 + Math.abs(Math.sin(elapsed * 6.2 + 2.0)) * 0.28;
              const bob = Math.sin(elapsed * 4.8 + 1.6) * desiredHeight * 0.024;
              gear5ExprFX.gleam.sprite.position.set(
                activeEmote === 'wheel_run' ? -desiredHeight * 0.36 : desiredHeight * 0.36,
                desiredHeight * (activeEmote === 'giggle_slap' ? 0.88 : 1.06) + bob,
                desiredHeight * 0.06
              );
              gear5ExprFX.gleam.sprite.scale.set(
                desiredHeight * 0.24 * pop,
                desiredHeight * 0.24 * pop,
                1
              );
              gear5ExprFX.gleam.mat.opacity = 0.95;
            }
          } else {
            gear5ExprFX.group.visible = false;
          }
        }

        // 4. VRM BlendShape expressions + SpringBone physics
        if (vrmInstance) {
          if (vrmInstance.expressionManager) {
            const isFierce =
              state === 'ultimate' || state === 'skill' || state === 'attack';
            vrmInstance.expressionManager.setValue('happy', isGear5 ? 0.95 : 0);
            vrmInstance.expressionManager.setValue(
              'angry',
              !isGear5 && isFierce ? 0.85 : 0
            );
          }
          vrmInstance.update(dt);
        }

        lockRogerSwordInHand();

        prevState = state;
        prevAttackProgress = attackProgress;
        prevStrikeSide = strikeSide;
        prevMotionStyle = styleName;
      },
      dispose: () => {
        if (gear5WheelRunFX) {
          gear5WheelRunFX.wheelGeo.dispose();
          gear5WheelRunFX.groundGeo.dispose();
          gear5WheelRunFX.wheelMat.dispose();
          gear5WheelRunFX.groundMat.dispose();
          gear5WheelRunFX.cloudMats.forEach((m) => m.dispose());
        }
        if (gear5ExprFX) {
          gear5ExprFX.materials.forEach((m) => m.dispose());
        }
        if (mixer) {
          mixer.stopAllAction();
          mixer.uncacheRoot(modelRoot);
        }
        disposableMaterials.forEach((m) => m.dispose());
        if (vrmInstance) {
          vrmUtilsCached?.deepDispose(vrmInstance.scene);
        } else if (usedSharedTemplateGeometry) {
          // Brook's fallback blade is generated per avatar while the GLB body geometry is shared.
          generatedAvatarGeometries.forEach((g) => g.dispose());
          // Dispose only per-instance cloned Skeleton boneTextures; preserve shared cached BufferGeometry & Textures!
          modelRoot.traverse((obj) => {
            const skinned = obj as THREE.SkinnedMesh;
            if (skinned.isSkinnedMesh && skinned.skeleton) {
              skinned.skeleton.dispose();
            }
          });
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
 * Resolves the clean (query-stripped) `/models/outfits/*.glb` path for an equipped skin
 * when compatible with `characterId` and not in a colossal/awakening beast form, or `null`
 * if none is configured or previously confirmed missing.
 */
export function resolveActiveSkinOutfitModelPath(
  characterId: CharacterId,
  formKey: string,
  skinId?: string | null
): string | null {
  if (!skinId || skinId === 'skin_default') return null;
  const isChopperMonsterPointSkin =
    skinId === 'skin_chopper_wano_monster' &&
    (characterId === 'chopper_monster' || characterId === 'chopper_pre_ts');
  if (
    GIANT_AWAKENING_FORM_KEYS.has(formKey.toLowerCase()) &&
    !isOutfitPreservingFormKey(formKey) &&
    !isChopperMonsterPointSkin
  ) {
    return null;
  }

  let rawOutfitPath: string | undefined;
  if (skinId.startsWith('/models/outfits/') || skinId.startsWith('/models/outfits_orig/')) {
    rawOutfitPath = skinId;
  } else {
    const skinEntry = findSkinEntryById(skinId);
    const isCompatible = !skinEntry || isSkinCompatibleWithFighter(skinEntry, characterId);
    if (!isCompatible) return null;
    rawOutfitPath = skinEntry?.modelPath ?? BUILTIN_SKIN_MODEL_PATHS[skinId];
  }
  if (!rawOutfitPath) return null;
  let cleanOutfitPath = stripModelAssetQuery(rawOutfitPath);
  const canonicalVerifyPath = cleanOutfitPath.startsWith('/models/outfits_orig/')
    ? fromOriginalOutfitGlbPath(cleanOutfitPath)
    : cleanOutfitPath;
  if (
    canonicalVerifyPath.startsWith('/models/outfits/') &&
    !VERIFIED_OUTFIT_GLB_PATHS.has(canonicalVerifyPath)
  ) {
    return null;
  }
  if (isOriginalHeroEdition()) {
    cleanOutfitPath = toOriginalOutfitGlbPath(canonicalVerifyPath) ?? cleanOutfitPath;
  }
  const fetchUrl = resolveManifestModelUrl(cleanOutfitPath);
  if (isModelTemporarily404(fetchUrl)) return null;
  return cleanOutfitPath;
}

/**
 * Checks IndexedDB (`model:<formKey>` -> `model:char:<characterId>`), equipped 3D Outfit `.glb` skins,
 * and `model_manifest.json` for a custom `.vrm` / `.glb` / `.gltf` / `.fbx` override for the given character & form.
 * Returns `null` cleanly if none is configured (falling back to the High-Detail Procedural Rig).
 */
export async function tryLoadFormModelOverride(
  characterId: CharacterId,
  formId: string,
  subMode: Gear4SubMode,
  skinId = 'skin_default',
  signal?: AbortSignal
): Promise<LoadedUniversalAvatar | null> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  const formKey = resolveCanonicalFormKey(formId, subMode);
  const isGear2 = isLuffyGear2FormKey(formKey);
  const [manifest, studioKeys] = await Promise.all([
    loadModelManifest(),
    ensureKnownStudioAssetKeys(),
  ]);
  if (signal?.aborted) {
    throw createAbortError();
  }
  const entry = manifest.forms[formKey];
  const baseOutfitEntry = resolveManifestBaseEntryForForm(manifest, characterId, formKey);
  const resolvedModelPath = baseOutfitEntry?.modelPath ?? entry?.modelPath;
  const heroicFloor = getHeroicTargetHeight(characterId, formKey);
  const targetHeight = Math.max(
    heroicFloor,
    (isGear2 ? baseOutfitEntry?.targetHeight : entry?.targetHeight) ??
      entry?.targetHeight ??
      heroicFloor
  );
  const rimHex = isGear2 ? '#ff5c77' : entry?.rimHex ?? '#ef4444';

  const studioFormKey = `model:${formKey}`;
  if (studioKeys.has(studioFormKey)) {
    const storedForm = await getStudioAsset(studioFormKey);
    if (signal?.aborted) {
      throw createAbortError();
    }
    if (storedForm) {
      try {
        return await loadUniversalAnimeAvatar({
          source: storedForm.buffer,
          fileName: storedForm.fileName,
          formKey,
          targetHeight,
          rimHex,
          signal,
        });
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) {
          throw err;
        }
        // Fall through cleanly on corrupt user file
      }
    }
  }

  const studioCharKey = `model:char:${characterId}`;
  if (studioKeys.has(studioCharKey)) {
    const storedChar = await getStudioAsset(studioCharKey);
    if (signal?.aborted) {
      throw createAbortError();
    }
    if (storedChar) {
      try {
        return await loadUniversalAnimeAvatar({
          source: storedChar.buffer,
          fileName: storedChar.fileName,
          formKey,
          targetHeight,
          rimHex,
          signal,
        });
      } catch (err) {
        if (signal?.aborted || isAbortError(err)) {
          throw err;
        }
        // Fall through cleanly
      }
    }
  }

  // 3D Luxury / Arc / Summer / Elbaf Outfit `.glb` override on Base / Human-proportioned forms
  // (Skipped during colossal beast/awakening transformations so fighters still morph into their iconic giant forms!)
  const skinEntry = findSkinEntryById(skinId);
  const cleanOutfitPath = resolveActiveSkinOutfitModelPath(characterId, formKey, skinId);
  let outfitFetchFailed = false;
  if (cleanOutfitPath) {
    const outfitFetchUrl = resolveManifestModelUrl(cleanOutfitPath);
    try {
      return await loadUniversalAnimeAvatar({
        source: outfitFetchUrl,
        fileName: cleanOutfitPath.split('/').pop() ?? `${skinId}.glb`,
        formKey,
        sourceKey: cleanOutfitPath,
        targetHeight,
        rimHex: skinEntry?.primaryHex ?? skinEntry?.previewBadgeColor ?? rimHex,
        signal,
      });
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) {
        throw err;
      }
      outfitFetchFailed = true;
      // Fall through gracefully to the hero's base/form `.glb` so `applySkinVisualOverride` can still transform the outfit!
    }
  }

  if (resolvedModelPath) {
    if (signal?.aborted) {
      throw createAbortError();
    }
    if (resolvedModelPath === LUFFY_BASE_FBX_MODEL_PATH && !isOriginalHeroEdition()) {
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
    const cleanModelPath = stripModelAssetQuery(resolvedModelPath);
    const modelFetchUrl = resolveManifestModelUrl(resolvedModelPath);
    try {
      const baseAvatar = await loadUniversalAnimeAvatar({
        source: modelFetchUrl,
        fileName: cleanModelPath.split('/').pop() ?? `${formKey}.glb`,
        formKey,
        sourceKey: resolvedModelPath,
        targetHeight,
        rimHex,
        signal,
      });
      if (
        !isLuffyGear5FormKey(formKey) &&
        (outfitFetchFailed || isLuffyGear4FormKey(formKey)) &&
        skinEntry?.visualOverride
      ) {
        baseAvatar.applySkinVisualOverride?.(skinEntry.visualOverride);
      }
      return baseAvatar;
    } catch (err) {
      if (signal?.aborted || isAbortError(err)) {
        throw err;
      }
      return null;
    }
  }

  return null;
}

function schedulePrefetchPump(): void {
  if (prefetchPumpScheduled || prefetchQueue.length === 0) return;
  prefetchPumpScheduled = true;
  const run = () => {
    prefetchPumpScheduled = false;
    pumpPrefetchQueue();
  };
  const win = globalThis as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 800 });
  } else {
    setTimeout(run, 60);
  }
}

function pumpPrefetchQueue(): void {
  while (activePrefetchCount < MAX_CONCURRENT_PREFETCHES && prefetchQueue.length > 0) {
    const nextUrl = prefetchQueue.shift();
    if (!nextUrl) continue;
    queuedPrefetchUrls.delete(nextUrl);
    if (
      remoteModelBufferCache.has(nextUrl) ||
      prefetchedGlbUrls.has(nextUrl) ||
      isModelTemporarily404(nextUrl)
    ) {
      continue;
    }
    activePrefetchCount++;
    prefetchedGlbUrls.add(nextUrl);
    void fetchModelBufferDeduplicated(nextUrl)
      .catch(() => {
        prefetchedGlbUrls.delete(nextUrl);
      })
      .finally(() => {
        activePrefetchCount = Math.max(0, activePrefetchCount - 1);
        if (prefetchQueue.length > 0) {
          schedulePrefetchPump();
        }
      });
  }
}

/**
 * Lightweight background `.glb` prefetcher: warms `CacheStorage` (`gbg-glb-cache-v1`) and
 * `remoteModelBufferCache` during idle frames without running Three.js GLTF geometry parsing.
 */
export function prefetchModelUrlToCache(rawUrl: string, urgent = false): void {
  if (!rawUrl || typeof rawUrl !== 'string') return;
  let clean = stripModelAssetQuery(rawUrl).trim();
  if (!clean || !clean.toLowerCase().endsWith('.glb')) return;
  const canonicalVerify = clean.startsWith('/models/outfits_orig/')
    ? fromOriginalOutfitGlbPath(clean)
    : clean;
  if (canonicalVerify.startsWith('/models/outfits/') && !VERIFIED_OUTFIT_GLB_PATHS.has(canonicalVerify)) {
    return;
  }
  if (isOriginalHeroEdition() && canonicalVerify.startsWith('/models/outfits/')) {
    clean = toOriginalOutfitGlbPath(canonicalVerify) ?? clean;
  }
  const fetchUrl = resolveManifestModelUrl(clean);
  if (
    isModelTemporarily404(fetchUrl) ||
    remoteModelBufferCache.has(fetchUrl) ||
    prefetchedGlbUrls.has(fetchUrl) ||
    queuedPrefetchUrls.has(fetchUrl)
  ) {
    return;
  }
  queuedPrefetchUrls.add(fetchUrl);
  if (urgent) prefetchQueue.unshift(fetchUrl);
  else prefetchQueue.push(fetchUrl);
  schedulePrefetchPump();
}

/**
 * Starts downloading the bodies a match opens with. Building them still happens one at a time; without
 * this each download only began when its hero's turn came, and on a slow line the last heroes walked
 * around as a bare health bar for a long while.
 */
export function prefetchMatchModels(heroes: ReadonlyArray<{ id: CharacterId; formId: string; skinId?: string }>): void {
  void loadModelManifest()
    .then((manifest) => {
      for (const { id, formId, skinId } of heroes) {
        const path =
          resolveActiveSkinOutfitModelPath(id, formId, skinId) ?? resolveManifestBaseEntryForForm(manifest, id, formId)?.modelPath;
        if (path) prefetchModelUrlToCache(path);
      }
    })
    .catch(() => {});
}

const prewarmedFormModelKeys = new Set<string>();

/**
 * Asynchronously fetches & parses all transformation `.glb` templates for the active match's
 * fighters during idle frames right after match start so pressing `[1..5]` never stutters!
 */
export function prewarmFighterFormModels(characterIds: CharacterId[]): void {
  if (!Array.isArray(characterIds) || characterIds.length === 0) return;
  const uniqueIds = Array.from(new Set(characterIds));
  void loadModelManifest()
    .then((manifest) => {
      const candidateEntries: Array<{ tier: number; cleanKey: string; fetchUrl: string }> = [];
      const queuedKeys = new Set<string>();
      for (const [formKey, entry] of Object.entries(manifest.forms)) {
        if (!entry || !uniqueIds.includes(entry.characterId) || !entry.modelPath) continue;
        if (entry.modelPath === LUFFY_BASE_FBX_MODEL_PATH) continue;
        const cleanKey = stripModelAssetQuery(entry.modelPath);
        const lower = cleanKey.toLowerCase();
        if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) continue;
        if (
          parsedGltfTemplateCache.has(cleanKey) ||
          prewarmedFormModelKeys.has(cleanKey) ||
          queuedKeys.has(cleanKey)
        ) {
          continue;
        }
        queuedKeys.add(cleanKey);
        const tier =
          formKey.endsWith('_base')
            ? 0
            : formKey.includes('gear2') || formKey.includes('hybrid')
              ? 1
              : 2;
        candidateEntries.push({
          tier,
          cleanKey,
          fetchUrl: resolveManifestModelUrl(entry.modelPath),
        });
      }

      if (candidateEntries.length === 0) return;
      // Prioritize base/low-tier forms and cap queue to 4 models per match so background parsing never stutters combat.
      candidateEntries.sort((a, b) => a.tier - b.tier);
      const queue = candidateEntries.slice(0, 4);

      const scheduleNext = (idx: number) => {
        if (idx >= queue.length) return;
        const runStep = () => {
          const item = queue[idx];
          if (!item) return;
          prewarmedFormModelKeys.add(item.cleanKey);
          void loadOrGetGltfTemplate(item.cleanKey, () =>
            fetchModelBufferDeduplicated(item.fetchUrl)
          )
            .catch(() => {
              // Ignore missing optional form overrides silently
            })
            .finally(() => {
              setTimeout(() => scheduleNext(idx + 1), 900);
            });
        };

        const win = globalThis as unknown as {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        };
        if (typeof win.requestIdleCallback === 'function') {
          win.requestIdleCallback(runStep, { timeout: 1500 });
        } else {
          setTimeout(runStep, 900);
        }
      };

      setTimeout(() => scheduleNext(0), 1200);
    })
    .catch(() => {
      // Safe no-op offline
    });
}

/**
 * Detects forward yaw correction specifically for non-humanoid anime companion pets:
 * - Avoids bogus 180° humanoid arm cross-product flips on standard Blender `+Z`-facing anime pets.
 * - Only rotates `-Math.PI / 2` for Tripo exports, or `Math.PI` if explicit facial/eye geometry is strictly on `-Z`.
 */
function detectPetForwardYawCorrection(
  modelRoot: THREE.Object3D,
  isTripoGenerator: boolean,
  hasTripoHint: boolean
): number {
  if (isTripoGenerator || hasTripoHint) {
    return -Math.PI / 2;
  }
  modelRoot.updateMatrixWorld(true);
  const rootBox = new THREE.Box3().setFromObject(modelRoot);
  const rootCenter = rootBox.getCenter(new THREE.Vector3());
  let faceSamples = 0;
  let maxFaceDeltaZ = -Infinity;

  modelRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const gltfName = String(mesh.userData?.__gltfMeshName ?? '');
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const matNames = mats.map((m) => m?.name ?? '').join(' ');
    const combined = `${mesh.name} ${gltfName} ${matNames}`;
    if (!/(?:^|[_\-\s.])(eye|eyeball|iris|pupil|nose|muzzle|beak|snout|blush|catch|mugiwara)(?:$|[_\-\s.0-9])/i.test(combined)) {
      return;
    }
    if (!mesh.geometry.boundingBox) {
      mesh.geometry.computeBoundingBox();
    }
    if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
      const wb = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      const cz = (wb.min.z + wb.max.z) * 0.5 - rootCenter.z;
      maxFaceDeltaZ = Math.max(maxFaceDeltaZ, cz);
      faceSamples++;
    }
  });

  if (faceSamples > 0 && maxFaceDeltaZ < -0.05) {
    return Math.PI;
  }
  return 0;
}

/**
 * Lightweight zero-lag 3D Companion Pet loader (`~0.95m` normalized height, `+Z` forward,
 * crisp `*Outline*` manga ink shells, `Lv.10+` / `Lv.20` double prestige aura rings,
 * `'idle'` / `'run'` NLA mixer, and lively 60 FPS bobbing/banking alongside `this.p1`).
 */
export async function loadPetCompanion3D(
  petId: string,
  modelPath: string,
  accentHex = '#fbbf24',
  petLevel = 1
): Promise<LoadedPetCompanion3D | null> {
  if (!modelPath) return null;
  try {
    const cleanPetKey = stripModelAssetQuery(modelPath);
    const petFetchUrl = resolveManifestModelUrl(modelPath);
    const { template } = await loadOrGetGltfTemplate(cleanPetKey, () =>
      fetchModelBufferDeduplicated(petFetchUrl)
    );
    if (!template) return null;

    const modelRoot = cloneSkinnedScene(template.scene) as THREE.Group;
    const faceIndent = createFaceIndentUniforms();
    const disposableMaterials = upgradeModelMaterialsToAnimePbr(
      modelRoot,
      accentHex,
      faceIndent
    );

    const isTripoGenerator = Boolean(template.scene.userData.__isTripoGenerator);
    const hasTripoHint =
      Boolean(template.scene.userData.__hasTripoNodes) || /tripo/i.test(modelPath);

    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let runAction: THREE.AnimationAction | null = null;
    let activeAction: THREE.AnimationAction | null = null;

    if (template.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      const sanitizedPetClips = template.animations.map((c) =>
        sanitizeClipRootMotionInPlace(c)
      );
      for (let i = 0; i < sanitizedPetClips.length; i++) {
        const clip = sanitizedPetClips[i];
        const low = clip.name.toLowerCase();
        if (i === 0 || /idle|stand|float|hover|breath|wait/.test(low)) {
          if (!idleAction || /idle|stand|float|hover/.test(low)) {
            idleAction = mixer.clipAction(clip);
          }
        }
        if (/run|walk|move|fly|hop|bounce|trot|dash/.test(low)) {
          runAction = mixer.clipAction(clip);
        }
      }
      const startAction = idleAction ?? mixer.clipAction(sanitizedPetClips[0]);
      if (startAction) {
        startAction.reset();
        startAction.setEffectiveWeight(1);
        startAction.play();
        mixer.update(0);
        activeAction = startAction;
      }
    }

    const yawCorrection = detectPetForwardYawCorrection(
      modelRoot,
      isTripoGenerator,
      hasTripoHint
    );

    const PET_TARGET_HEIGHT = 0.96;
    const isFloatingPet = /zeus|prometheus|laboon|ragnir|sunny/i.test(petId);
    const baseHoverLift = isFloatingPet ? 0.2 : 0;

    const modelHolder = new THREE.Group();
    modelHolder.rotation.y = yawCorrection;
    modelHolder.add(modelRoot);

    const motionPivot = new THREE.Group();
    motionPivot.add(modelHolder);

    const container = new THREE.Group();
    container.name = `pet_companion_${petId}`;
    container.add(motionPivot);
    container.updateMatrixWorld(true);

    const rawBox = computeSkinnedWorldBox(modelHolder);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const rawHeight = Math.max(0.0005, rawSize.y, Math.max(rawSize.x, rawSize.z) * 0.78);
    const scaleFactor = PET_TARGET_HEIGHT / rawHeight;
    modelHolder.scale.setScalar(scaleFactor);
    container.updateMatrixWorld(true);

    const scaledBox = computeSkinnedWorldBox(modelHolder);
    const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
    modelHolder.position.x = -scaledCenter.x;
    modelHolder.position.z = -scaledCenter.z;
    modelHolder.position.y = -scaledBox.min.y + baseHoverLift;
    container.updateMatrixWorld(true);

    const baseAccentCol = new THREE.Color(accentHex);
    const goldPrestigeCol = new THREE.Color('#fde047');

    // Primary Ground / Elemental Aura Ring beneath the companion pet
    const haloGeo = new THREE.RingGeometry(0.27, 0.37, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: baseAccentCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = 0.025;
    haloMesh.castShadow = false;
    haloMesh.receiveShadow = false;
    haloMesh.frustumCulled = true;
    container.add(haloMesh);

    // Outer Double Prestige Aura Ring for Lv.10+ & Lv.20 Max Intimacy Pets!
    const outerPrestigeGeo = new THREE.RingGeometry(0.44, 0.53, 36);
    const outerPrestigeMat = new THREE.MeshBasicMaterial({
      color: baseAccentCol.clone().lerp(goldPrestigeCol, 0.45),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const outerPrestigeMesh = new THREE.Mesh(outerPrestigeGeo, outerPrestigeMat);
    outerPrestigeMesh.rotation.x = -Math.PI / 2;
    outerPrestigeMesh.position.y = 0.028;
    outerPrestigeMesh.castShadow = false;
    outerPrestigeMesh.receiveShadow = false;
    outerPrestigeMesh.frustumCulled = true;
    container.add(outerPrestigeMesh);

    const crestRuneGeo = new THREE.RingGeometry(0.37, 0.42, 6);
    const crestRuneMat = new THREE.MeshBasicMaterial({
      color: goldPrestigeCol,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const crestRuneMesh = new THREE.Mesh(crestRuneGeo, crestRuneMat);
    crestRuneMesh.rotation.x = -Math.PI / 2;
    crestRuneMesh.position.y = 0.031;
    crestRuneMesh.castShadow = false;
    crestRuneMesh.receiveShadow = false;
    crestRuneMesh.frustumCulled = true;
    container.add(crestRuneMesh);

    let currentLevel = Math.max(1, Math.floor(petLevel));
    const applyLevelPrestigeVisuals = (lv: number) => {
      currentLevel = Math.max(1, Math.floor(lv));
      outerPrestigeMesh.visible = currentLevel >= 10;
      crestRuneMesh.visible = currentLevel >= 20;
      if (currentLevel >= 20) {
        outerPrestigeMat.color.copy(goldPrestigeCol);
      } else {
        outerPrestigeMat.color.copy(baseAccentCol).lerp(goldPrestigeCol, 0.42);
      }
    };
    applyLevelPrestigeVisuals(currentLevel);

    let wasMoving = false;

    return {
      petId,
      container,
      setLevel: (lv: number) => {
        applyLevelPrestigeVisuals(lv);
      },
      update: (dt: number, elapsed: number, isMoving: boolean) => {
        const clampedDt = Math.min(0.1, Math.max(0, dt));
        if (mixer) {
          if (isMoving !== wasMoving) {
            const targetClip = isMoving
              ? runAction ?? idleAction
              : idleAction ?? runAction;
            if (targetClip && targetClip !== activeAction) {
              targetClip.reset();
              targetClip.setEffectiveWeight(1);
              targetClip.setEffectiveTimeScale(isMoving ? 1.28 : 1.0);
              targetClip.play();
              if (activeAction) {
                activeAction.crossFadeTo(targetClip, 0.14, false);
              }
              activeAction = targetClip;
            } else if (activeAction) {
              activeAction.setEffectiveTimeScale(isMoving ? 1.32 : 1.0);
            }
          }
          mixer.update(clampedDt);
        }
        wasMoving = isMoving;

        const k = 1 - Math.exp(-14 * clampedDt);
        let targetY: number;
        let targetRotX: number;
        let targetRotY: number;
        let targetRotZ: number;
        let targetScaleXZ: number;
        let targetScaleY: number;

        if (isMoving) {
          if (isFloatingPet) {
            const glidePhase = elapsed * 7.4;
            targetY = 0.08 + Math.sin(glidePhase) * 0.1;
            targetRotX = 0.18 + Math.sin(glidePhase) * 0.05;
            targetRotY = Math.sin(glidePhase * 0.5) * 0.14;
            targetRotZ = Math.cos(glidePhase * 0.5) * 0.14;
            targetScaleY = 1 + Math.sin(glidePhase) * 0.035;
            targetScaleXZ = 1 - Math.sin(glidePhase) * 0.018;
          } else {
            const hopPhase = elapsed * 10.8;
            const hop = Math.abs(Math.sin(hopPhase));
            targetY = 0.06 + hop * 0.15;
            targetRotX = 0.16 + hop * 0.065;
            targetRotY = Math.sin(hopPhase * 0.5) * 0.13;
            targetRotZ = Math.cos(hopPhase) * 0.11;
            targetScaleY = 1 + hop * 0.058 - (1 - hop) * 0.025;
            targetScaleXZ = 1 - hop * 0.026 + (1 - hop) * 0.016;
          }
        } else {
          const bobSpeed = isFloatingPet ? 2.8 : 3.4;
          const bobPhase = elapsed * bobSpeed;
          const bob = (Math.sin(bobPhase) + 1) * 0.5;
          targetY = 0.03 + bob * (isFloatingPet ? 0.095 : 0.068);
          targetRotX = Math.sin(bobPhase) * 0.032;
          targetRotY = Math.sin(elapsed * 1.45) * 0.14;
          targetRotZ = Math.sin(elapsed * 2.15) * (isFloatingPet ? 0.062 : 0.048);
          targetScaleY = 1 + Math.sin(bobPhase) * 0.024;
          targetScaleXZ = 1 - Math.sin(bobPhase) * 0.013;
        }

        motionPivot.position.y = THREE.MathUtils.lerp(motionPivot.position.y, targetY, k);
        motionPivot.rotation.x = THREE.MathUtils.lerp(motionPivot.rotation.x, targetRotX, k);
        motionPivot.rotation.y = THREE.MathUtils.lerp(motionPivot.rotation.y, targetRotY, k);
        motionPivot.rotation.z = THREE.MathUtils.lerp(motionPivot.rotation.z, targetRotZ, k);
        motionPivot.scale.set(
          THREE.MathUtils.lerp(motionPivot.scale.x, targetScaleXZ, k),
          THREE.MathUtils.lerp(motionPivot.scale.y, targetScaleY, k),
          THREE.MathUtils.lerp(motionPivot.scale.z, targetScaleXZ, k)
        );

        const haloPulse = 0.94 + Math.sin(elapsed * 4.2) * 0.07;
        haloMesh.scale.setScalar(haloPulse);
        haloMat.opacity = THREE.MathUtils.clamp(
          0.58 - motionPivot.position.y * 0.75,
          0.28,
          0.66
        );

        if (outerPrestigeMesh.visible) {
          const outerPulse = 0.96 + Math.cos(elapsed * 3.4) * 0.06;
          outerPrestigeMesh.scale.setScalar(outerPulse);
          outerPrestigeMesh.rotation.z = elapsed * 0.65;
          outerPrestigeMat.opacity = currentLevel >= 20 ? 0.62 : 0.46;
        }
        if (crestRuneMesh.visible) {
          crestRuneMesh.rotation.z = -elapsed * 1.05;
        }
      },
      dispose: () => {
        if (mixer) {
          mixer.stopAllAction();
          mixer.uncacheRoot(modelRoot);
        }
        disposableMaterials.forEach((m) => m.dispose());
        modelRoot.traverse((obj) => {
          const skinned = obj as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) {
            skinned.skeleton.dispose();
          }
        });
        haloGeo.dispose();
        haloMat.dispose();
        outerPrestigeGeo.dispose();
        outerPrestigeMat.dispose();
        crestRuneGeo.dispose();
        crestRuneMat.dispose();
      },
    };
  } catch {
    return null;
  }
}

/**
 * Loads, caches, and normalizes an equipped 3D Pirate Flagship (`~16.5m` span) for anchoring
 * offshore in the 3D Lobby & Battle Arena ocean vista:
 * - Preserves Blender 4.2 `*Outline*` manga ink shells as unlit `THREE.FrontSide` `MeshBasicMaterial`.
 * - Enforces `castShadow = false` & `receiveShadow = false` on ALL submeshes (ZERO shadow-map GPU cost!).
 * - Aligns waterline cleanly to `y = 0` with an animated white ocean sea-foam wake ring & broadside salvo flash VFX.
 */
export async function loadNavalFlagship3D(
  shipId: string,
  modelPath: string,
  accentHex = '#fbbf24'
): Promise<LoadedNavalFlagship3D | null> {
  if (!modelPath) return null;
  try {
    const cleanShipKey = stripModelAssetQuery(modelPath);
    const shipFetchUrl = resolveManifestModelUrl(modelPath);
    const { template } = await loadOrGetGltfTemplate(cleanShipKey, () =>
      fetchModelBufferDeduplicated(shipFetchUrl)
    );
    if (!template) return null;

    const modelRoot = cloneSkinnedScene(template.scene) as THREE.Group;
    const disposableMaterials: THREE.Material[] = [];
    const accentColor = new THREE.Color(accentHex);

    modelRoot.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;

      const gltfMeshName = String(mesh.userData?.__gltfMeshName ?? '');
      const meshNameFull = `${mesh.name || ''} ${gltfMeshName}`;
      const isMeshOutline = /outline/i.test(meshNameFull);
      const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

      const upgradedMats = srcMats.map((src) => {
        const std = src as THREE.MeshStandardMaterial;
        const matName = std?.name || '';
        if (isMeshOutline || /outline/i.test(matName) || std.side === THREE.BackSide) {
          const inkCol = std.color ? std.color.clone() : new THREE.Color(0x120e20);
          if (inkCol.r + inkCol.g + inkCol.b > 1.35) {
            inkCol.setHex(0x120e20);
          }
          const outlineMat = new THREE.MeshBasicMaterial({
            name: matName || 'FlagshipMangaOutline',
            color: inkCol,
            side: THREE.FrontSide,
            depthWrite: true,
            transparent: false,
          });
          disposableMaterials.push(outlineMat);
          return outlineMat;
        }

        normalizeTextureAnisotropy(std.map, true);
        normalizeTextureAnisotropy(std.emissiveMap, true);
        normalizeTextureAnisotropy(std.normalMap, false);
        normalizeTextureAnisotropy(std.roughnessMap, false);
        normalizeTextureAnisotropy(std.metalnessMap, false);

        const cloned = std.clone();
        if ('metalness' in cloned && typeof cloned.metalness === 'number') {
          cloned.metalness = Math.min(cloned.metalness, 0.34);
        }
        if ('roughness' in cloned && typeof cloned.roughness === 'number') {
          cloned.roughness = Math.max(cloned.roughness, 0.34);
        }
        if (cloned.map && !cloned.emissiveMap && cloned.emissive) {
          if (
            cloned.emissive.r < 0.02 &&
            cloned.emissive.g < 0.02 &&
            cloned.emissive.b < 0.02
          ) {
            cloned.emissive.setHex(0xffffff);
            cloned.emissiveMap = cloned.map;
            cloned.emissiveIntensity = 0.16;
          }
        }
        disposableMaterials.push(cloned);
        return cloned;
      });

      mesh.material = Array.isArray(mesh.material) ? upgradedMats : upgradedMats[0];
    });

    let mixer: THREE.AnimationMixer | null = null;
    if (template.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      const idleClip =
        template.animations.find((c) => /idle|sail|wave|float/i.test(c.name)) ??
        template.animations[0];
      if (idleClip) {
        const act = mixer.clipAction(idleClip);
        act.play();
        mixer.update(0);
      }
    }

    modelRoot.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(modelRoot);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const rawCenter = rawBox.getCenter(new THREE.Vector3());

    const FLAGSHIP_TARGET_SPAN = 16.5;
    const maxSpan = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const fitScale = FLAGSHIP_TARGET_SPAN / maxSpan;

    // Rebuilt Blender 4.2 ship .glbs author waterline at y = 0 (keel < 0, masts > 0);
    // fallback models with keel at y = 0 submerge lower ~9.5% keel cleanly.
    const hasAuthoredZeroWaterline = rawBox.min.y < -0.04 * rawSize.y;
    const alignedY = hasAuthoredZeroWaterline
      ? 0
      : -rawBox.min.y * fitScale - rawSize.y * fitScale * 0.095;

    const shipHolder = new THREE.Group();
    modelRoot.scale.setScalar(fitScale);
    modelRoot.position.set(-rawCenter.x * fitScale, alignedY, -rawCenter.z * fitScale);
    shipHolder.add(modelRoot);

    const wavePivot = new THREE.Group();
    wavePivot.add(shipHolder);

    const container = new THREE.Group();
    container.name = `naval_flagship_${shipId}`;
    container.add(wavePivot);

    const hullHalfX = Math.max(2.4, rawSize.x * fitScale * 0.54);
    const hullHalfZ = Math.max(2.4, rawSize.z * fitScale * 0.52);
    const lengthAlongZ = rawSize.z >= rawSize.x;

    // Soft Animated White Ocean Sea-Foam Wake Ring at the waterline (zero shadow cost!)
    const wakeInnerGeo = new THREE.RingGeometry(0.9, 1.06, 48);
    wakeInnerGeo.rotateX(-Math.PI / 2);
    const wakeInnerMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wakeInnerRing = new THREE.Mesh(wakeInnerGeo, wakeInnerMat);
    wakeInnerRing.position.y = -0.18;
    wakeInnerRing.castShadow = false;
    wakeInnerRing.receiveShadow = false;
    container.add(wakeInnerRing);

    const wakeOuterGeo = new THREE.RingGeometry(1.14, 1.28, 48);
    wakeOuterGeo.rotateX(-Math.PI / 2);
    const wakeOuterMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xbae6fd), 0.55),
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wakeOuterRing = new THREE.Mesh(wakeOuterGeo, wakeOuterMat);
    wakeOuterRing.position.y = -0.22;
    wakeOuterRing.castShadow = false;
    wakeOuterRing.receiveShadow = false;
    container.add(wakeOuterRing);

    // Pre-allocated Offshore Broadside Cannon Flash & Shockwave Meshes (zero dynamic PointLight, zero GC!)
    const broadsideGroup = new THREE.Group();
    broadsideGroup.visible = false;
    wavePivot.add(broadsideGroup);

    const flashCoreGeo = new THREE.SphereGeometry(0.55, 10, 8);
    const flashHaloGeo = new THREE.SphereGeometry(1.15, 10, 8);
    const shockRingGeo = new THREE.RingGeometry(0.8, 1.35, 28);

    const flashCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 1,
    });
    const flashHaloMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xf97316), 0.35),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shockRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const muzzleFlashes: THREE.Group[] = [];
    const shockRings: THREE.Mesh[] = [];
    const portCount = 4;
    for (let i = 0; i < portCount; i++) {
      const fg = new THREE.Group();
      const cMesh = new THREE.Mesh(flashCoreGeo, flashCoreMat);
      const hMesh = new THREE.Mesh(flashHaloGeo, flashHaloMat);
      cMesh.castShadow = false;
      cMesh.receiveShadow = false;
      hMesh.castShadow = false;
      hMesh.receiveShadow = false;
      fg.add(cMesh);
      fg.add(hMesh);
      broadsideGroup.add(fg);
      muzzleFlashes.push(fg);

      const sr = new THREE.Mesh(shockRingGeo, shockRingMat);
      sr.castShadow = false;
      sr.receiveShadow = false;
      broadsideGroup.add(sr);
      shockRings.push(sr);
    }

    let broadsideTimer = 0;
    const BROADSIDE_DURATION = 1.15;

    return {
      shipId,
      container,
      triggerBroadsideFlash: () => {
        broadsideTimer = BROADSIDE_DURATION;
        broadsideGroup.visible = true;
      },
      update: (dt: number, elapsed: number) => {
        const clampedDt = Math.min(0.1, Math.max(0, dt));
        if (mixer) {
          mixer.update(clampedDt);
        }

        let recoilRoll = 0;
        let recoilHeave = 0;

        if (broadsideTimer > 0) {
          broadsideTimer = Math.max(0, broadsideTimer - clampedDt);
          const p = 1 - broadsideTimer / BROADSIDE_DURATION;
          const env = Math.exp(-p * 3.0);
          recoilRoll = -Math.sin(p * Math.PI * 2.3) * env * 0.14;
          recoilHeave = -Math.sin(p * Math.PI * 1.8) * env * 0.24;

          const beamPos = (lengthAlongZ ? hullHalfX : hullHalfZ) * 0.82;
          const halfLen = (lengthAlongZ ? hullHalfZ : hullHalfX) * 0.58;
          const deckY = 1.85;

          for (let i = 0; i < portCount; i++) {
            const localP = THREE.MathUtils.clamp((p - i * 0.08) / 0.62, 0, 1);
            const isBow = i === portCount - 1;
            const along = isBow
              ? halfLen * 1.42
              : -halfLen + (i / Math.max(1, portCount - 2)) * (halfLen * 1.75);
            const px = lengthAlongZ ? (isBow ? 0 : beamPos) : along;
            const pz = lengthAlongZ ? along : isBow ? 0 : beamPos;

            const active = localP > 0 && localP < 1;
            const fg = muzzleFlashes[i];
            const sr = shockRings[i];
            fg.visible = active && localP < 0.6;
            sr.visible = active;

            if (active) {
              const pop = Math.sin(Math.min(1, localP / 0.6) * Math.PI);
              fg.position.set(px, deckY, pz);
              fg.scale.setScalar(Math.max(0.01, pop * (isBow ? 1.5 : 1.1)));

              sr.position.set(px, deckY, pz);
              sr.lookAt(
                px + (lengthAlongZ ? (isBow ? 0 : 4) : isBow ? 4 : 0.5),
                deckY + 0.3,
                pz + (lengthAlongZ ? (isBow ? 4 : 0.5) : isBow ? 0 : 4)
              );
              sr.scale.setScalar(0.7 + localP * (isBow ? 3.8 : 2.8));
            }
          }

          shockRingMat.opacity = Math.max(0, (1 - p) * 0.9);
          flashHaloMat.opacity = Math.max(0, (1 - p * 0.85) * 0.9);

          if (broadsideTimer <= 0) {
            broadsideGroup.visible = false;
          }
        }

        // Gentle 60-FPS Grand Line ocean wave pitch/roll/heave bobbing
        const bobY = Math.sin(elapsed * 1.42) * 0.18 + recoilHeave;
        wavePivot.position.y = bobY;
        wavePivot.rotation.z =
          Math.sin(elapsed * 1.08) * 0.032 + (lengthAlongZ ? recoilRoll : recoilRoll * 0.3);
        wavePivot.rotation.x =
          Math.cos(elapsed * 0.94) * 0.024 + (lengthAlongZ ? recoilRoll * 0.3 : recoilRoll);

        const wakePulse = 1 + Math.sin(elapsed * 2.05) * 0.05 + (broadsideTimer > 0 ? 0.1 : 0);
        wakeInnerRing.scale.set(hullHalfX * wakePulse, 1, hullHalfZ * wakePulse);
        wakeOuterRing.scale.set(
          hullHalfX * (wakePulse * 1.12),
          1,
          hullHalfZ * (wakePulse * 1.12)
        );
        wakeInnerMat.opacity = 0.52 + Math.sin(elapsed * 2.4) * 0.12;
        wakeOuterMat.opacity = 0.32 + Math.cos(elapsed * 1.9) * 0.08;
      },
      dispose: () => {
        if (mixer) {
          mixer.stopAllAction();
          mixer.uncacheRoot(modelRoot);
        }
        disposableMaterials.forEach((m) => m.dispose());
        modelRoot.traverse((obj) => {
          const skinned = obj as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.skeleton) {
            skinned.skeleton.dispose();
          }
        });
        wakeInnerGeo.dispose();
        wakeInnerMat.dispose();
        wakeOuterGeo.dispose();
        wakeOuterMat.dispose();
        flashCoreGeo.dispose();
        flashHaloGeo.dispose();
        shockRingGeo.dispose();
        flashCoreMat.dispose();
        flashHaloMat.dispose();
        shockRingMat.dispose();
      },
    };
  } catch {
    return null;
  }
}
