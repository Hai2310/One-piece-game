import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { createAnimeMToonMaterial } from './AnimeCharacterEngine';
import { mergeRigidParts } from './rigidParts';
import type { CharacterId, FighterState, Gear4SubMode } from './types';

const PROMETHEUS_ANIME_GLB_URL = '/models/familiars/prometheus_anime.glb?v=anime2';
const ZEUS_ANIME_GLB_URL = '/models/familiars/zeus_anime.glb?v=anime2';

const ZEUS_CLOUD_CREAMY_WHITE = new THREE.Color(0xffffff);
const ZEUS_CLOUD_CREAMY_EMISSIVE = new THREE.Color(0xffffff);
const ZEUS_CLOUD_STORM_ATTACK = new THREE.Color(0x4338ca);
const ZEUS_CLOUD_STORM_SUPER = new THREE.Color(0x312e81);
const ZEUS_CLOUD_STORM_EMISSIVE = new THREE.Color(0x6366f1);

const BM_ZEUS_EMPEROR_IDLE_COL = new THREE.Color(0x4c1d95);
const BM_ZEUS_EMPEROR_SURGE_COL = new THREE.Color(0x312e81);
const BM_ZEUS_EMPEROR_IDLE_EM = new THREE.Color(0x6366f1);
const BM_ZEUS_EMPEROR_SURGE_EM = new THREE.Color(0x38bdf8);

const RE_BM_MASER_SKILL = /maser|misery|song hợp|heavenly sun|diệt thế|uy quốc/i;
const RE_BM_PROM_SKILL = /prometheus|heavenly fire|solar|cognac/i;
const RE_BM_ZEUS_SKILL = /zeus|hera|tenjin|indra|thunder|fulgora/i;
const RE_BM_SWORD_SKILL = /ikoku|slash|trảm/i;

type BigMomSkillMode =
  | 'idle'
  | 'zeus_mount'
  | 'triple_homie_maser'
  | 'prometheus_fire'
  | 'zeus_thunder'
  | 'napoleon_sword';

let sharedFamiliarDracoLoader: DRACOLoader | null = null;
let sharedFamiliarGltfLoader: GLTFLoader | null = null;
let familiarMeshoptReadyPromise: Promise<void> | null = null;
const familiarGlbTemplateCache = new Map<string, Promise<THREE.Group | null>>();

function ensureFamiliarMeshoptReady(): Promise<void> {
  if (!familiarMeshoptReadyPromise) {
    familiarMeshoptReadyPromise =
      MeshoptDecoder?.supported && MeshoptDecoder.ready
        ? Promise.resolve(MeshoptDecoder.ready).catch(() => {
            // Non-fatal fallback if WASM decoder is unavailable
          })
        : Promise.resolve();
  }
  return familiarMeshoptReadyPromise;
}

function getFamiliarGltfLoader(): GLTFLoader {
  if (!sharedFamiliarGltfLoader) {
    sharedFamiliarGltfLoader = new GLTFLoader();
    if (!sharedFamiliarDracoLoader) {
      sharedFamiliarDracoLoader = new DRACOLoader();
      sharedFamiliarDracoLoader.setDecoderPath('/draco/');
    }
    sharedFamiliarGltfLoader.setDRACOLoader(sharedFamiliarDracoLoader);
    if (MeshoptDecoder?.supported) {
      sharedFamiliarGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
  }
  return sharedFamiliarGltfLoader;
}

function prepareFamiliarGlbTemplate(scene: THREE.Group): THREE.Group {
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat) return;

    if (mesh.name.includes('Outline') || mat.name.includes('Outline')) {
      const std = mat as THREE.MeshStandardMaterial;
      const inkColor = std.color ? std.color.clone() : new THREE.Color(0x1e1b4b);
      mesh.material = new THREE.MeshBasicMaterial({
        name: mat.name || 'FamiliarMangaOutline',
        color: inkColor,
        side: THREE.FrontSide,
      });
      return;
    }

    const std = mat as THREE.MeshStandardMaterial;
    if (std.map) {
      std.map.colorSpace = THREE.SRGBColorSpace;
    }
    if (std.emissiveMap) {
      std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    }
  });
  return scene;
}

function loadFamiliarGlbTemplate(url: string): Promise<THREE.Group | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  const existing = familiarGlbTemplateCache.get(url);
  if (existing) {
    return existing;
  }
  const promise = ensureFamiliarMeshoptReady()
    .then(() => getFamiliarGltfLoader().loadAsync(url))
    .then((gltf) => (gltf?.scene ? prepareFamiliarGlbTemplate(gltf.scene) : null))
    .catch(() => null);
  familiarGlbTemplateCache.set(url, promise);
  return promise;
}

export interface FamiliarUpdateContext {
  formIndex: number;
  formId: string;
  maxFormTier: number;
  isAwakened: boolean;
  subMode: Gear4SubMode;
  state: FighterState;
  formScale: number;
  activeSkillName?: string | null;
  activeSkillType?: string | null;
  activeSkillBurn?: boolean;
  activeSkillLightning?: boolean;
  activeSkillElapsed?: number;
  activeSkillDuration?: number;
  targetDistance?: number;
}

/**
 * Reference-counted shared immutable unit geometries across all active `AwakenedFamiliarsRig` instances.
 * Prevents duplicate GPU VBO uploads across 1v1 / 3v3 squads and releases cleanly when refCount hits 0.
 */
interface SharedFamiliarGeometries {
  sphereSmooth: THREE.SphereGeometry;
  sphereLow: THREE.SphereGeometry;
  sphereHemisphere: THREE.SphereGeometry;
  coneOutward: THREE.ConeGeometry;
  coneCentered: THREE.ConeGeometry;
  cylUnit: THREE.CylinderGeometry;
  octaSpark: THREE.OctahedronGeometry;
  lightningBolt: THREE.BufferGeometry;
  curvedFlameTongue: THREE.BufferGeometry;
  heart3D: THREE.BufferGeometry;
}

let sharedGeoPool: SharedFamiliarGeometries | null = null;
let sharedGeoRefCount = 0;

/**
 * Builds a crisp 3D crossed-ribbon jagged anime lightning bolt extending from `(0, 0, 0)` to `(0, -1, 0)`
 * so bolts have true volumetric thickness from every 360° camera angle (unlike 1px GL_LINES).
 */
function buildJaggedLightningBoltGeometry(): THREE.BufferGeometry {
  const spine: [number, number, number][] = [
    [0.0, 0.0, 0.0],
    [0.11, -0.2, 0.04],
    [-0.09, -0.42, -0.05],
    [0.13, -0.64, 0.05],
    [-0.06, -0.83, -0.03],
    [0.02, -1.0, 0.0],
  ];
  const widths = [0.048, 0.042, 0.038, 0.032, 0.022, 0.004];

  const positions: number[] = [];
  const indices: number[] = [];

  // Two perpendicular ribbon planes (X-aligned and Z-aligned) for omnidirectional visibility
  for (let plane = 0; plane < 2; plane++) {
    const baseVert = positions.length / 3;
    for (let i = 0; i < spine.length; i++) {
      const [sx, sy, sz] = spine[i];
      const w = widths[i];
      if (plane === 0) {
        positions.push(sx - w, sy, sz, sx + w, sy, sz);
      } else {
        positions.push(sx, sy, sz - w, sx, sy, sz + w);
      }
    }
    for (let i = 0; i < spine.length - 1; i++) {
      const a = baseVert + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth curved 3D anime solar flame tongue extending from `(0, 0, 0)` to `(0, 1, 0)`
 * with an organic S-sweep and tapered curled tip for Prometheus's roaring corona.
 */
function buildCurvedFlameTongueGeometry(): THREE.BufferGeometry {
  const rings = 9;
  const segs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const cx = Math.sin(t * Math.PI * 1.15) * 0.16 * t + t * t * 0.14;
    const cy = t;
    const cz = Math.sin(t * Math.PI * 1.4) * 0.06 * t;

    // Plump lower-mid belly tapering cleanly to a sharp curled flame tip
    const swell =
      Math.sin(Math.min(1, t * 1.18) * Math.PI * 0.84) * 0.36 + (1 - t) * 0.76;
    const tipFade = t > 0.84 ? (1 - t) / 0.16 : 1.0;
    const rx = Math.max(0.012, 0.24 * swell * tipFade);
    const rz = Math.max(0.008, rx * 0.58);

    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const crest = Math.abs(Math.sin(a)) < 0.38 ? 1.18 : 1.0;
      positions.push(
        cx + Math.cos(a) * rx * crest,
        cy,
        cz + Math.sin(a) * rz
      );
    }
  }

  // Tip vertex at index rings * segs
  const tipIdx = rings * segs;
  positions.push(0.26, 1.04, 0.0);

  for (let i = 0; i < rings - 1; i++) {
    const r0 = i * segs;
    const r1 = (i + 1) * segs;
    for (let j = 0; j < segs; j++) {
      const jn = (j + 1) % segs;
      const a = r0 + j;
      const b = r0 + jn;
      const c = r1 + jn;
      const d = r1 + j;
      indices.push(a, b, c, a, c, d);
    }
  }

  const lastRing = (rings - 1) * segs;
  for (let j = 0; j < segs; j++) {
    const jn = (j + 1) % segs;
    indices.push(lastRing + j, lastRing + jn, tipIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted 3D Mero-Mero Heart geometry for Boa Hancock's awakened aura.
 */
function buildHeart3DGeometry(): THREE.BufferGeometry {
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.14);
  heartShape.bezierCurveTo(0, -0.11, -0.16, -0.02, -0.16, 0.08);
  heartShape.bezierCurveTo(-0.16, 0.17, -0.04, 0.2, 0, 0.11);
  heartShape.bezierCurveTo(0.04, 0.2, 0.16, 0.17, 0.16, 0.08);
  heartShape.bezierCurveTo(0.16, -0.02, 0, -0.11, 0, -0.14);

  const extrude = new THREE.ExtrudeGeometry(heartShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  extrude.center();
  return extrude;
}

function acquireSharedGeometries(): SharedFamiliarGeometries {
  sharedGeoRefCount++;
  if (sharedGeoPool) return sharedGeoPool;

  const coneOutward = new THREE.ConeGeometry(1, 1, 7);
  coneOutward.translate(0, 0.5, 0); // Base at origin, tip pointing +Y

  sharedGeoPool = {
    sphereSmooth: new THREE.SphereGeometry(1, 16, 12),
    sphereLow: new THREE.SphereGeometry(1, 10, 8),
    sphereHemisphere: new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    coneOutward,
    coneCentered: new THREE.ConeGeometry(1, 1, 7),
    cylUnit: new THREE.CylinderGeometry(1, 1, 1, 16),
    octaSpark: new THREE.OctahedronGeometry(1, 0),
    lightningBolt: buildJaggedLightningBoltGeometry(),
    curvedFlameTongue: buildCurvedFlameTongueGeometry(),
    heart3D: buildHeart3DGeometry(),
  };
  return sharedGeoPool;
}

function releaseSharedGeometries(): void {
  sharedGeoRefCount = Math.max(0, sharedGeoRefCount - 1);
  if (sharedGeoRefCount === 0 && sharedGeoPool) {
    Object.values(sharedGeoPool).forEach((g) => g.dispose());
    sharedGeoPool = null;
  }
}

const BM_ZEUS_PUFF_BASE_SCALES: readonly [number, number, number][] = [
  [0.50, 0.37, 0.43], // 0: plump central belly
  [0.38, 0.30, 0.35], // 1: mid-left lobe
  [0.38, 0.30, 0.35], // 2: mid-right lobe
  [0.26, 0.21, 0.25], // 3: far-left cheek puff
  [0.26, 0.21, 0.25], // 4: far-right cheek puff
  [0.40, 0.32, 0.35], // 5: upper crown dome (supports Zeus's striped baseball cap)
  [0.31, 0.25, 0.29], // 6: upper-left shoulder puff
  [0.31, 0.25, 0.29], // 7: upper-right shoulder puff
  [0.32, 0.25, 0.28], // 8: rear-left billow
  [0.32, 0.25, 0.28], // 9: rear-right billow
  [0.42, 0.23, 0.34], // 10: lower cushion base
  [0.28, 0.20, 0.26], // 11: lower-left cushion lobe
  [0.28, 0.20, 0.26], // 12: lower-right cushion lobe
  [0.33, 0.24, 0.27], // 13: rear tail puff
];

const SUPPORTED_FAMILIAR_HEROES = new Set<string>([
  'bigmom_soul',
  'nami_storm',
  'enel_god',
  'boa_empress',
  'sengoku_buddha',
  'kaido',
  'magellan_venom',
  'brook_soul',
  'marco_phoenix',
]);

interface DrippingVenomDrop {
  mesh: THREE.Mesh;
  phase: number;
  baseX: number;
  baseY: number;
  baseZ: number;
}

interface HydraHeadRig {
  pivot: THREE.Group;
  jaw: THREE.Group;
  neckSegments: THREE.Mesh[];
  drops: DrippingVenomDrop[];
  side: -1 | 1;
}

/**
 * Canon One Piece 3D Awakened Familiars, Homies & Celestial Clouds Rig (`AwakenedFamiliarsRig`).
 *
 * Attached directly to `Fighter.rig.root` (`Fighter.mesh`) at world-meter scale (with automatic
 * inverse parent-scale compensation) so `.glb` / `.vrm` models loaded via `UniversalAnimeModelLoader`
 * AND procedural rigs alike display 100% anime-accurate orbiting familiars at exact human/Yonko proportions!
 */
export class AwakenedFamiliarsRig {
  public readonly root = new THREE.Group();
  public readonly characterId: CharacterId;
  public readonly handlesCharacter: boolean;

  private readonly geo: SharedFamiliarGeometries;
  private readonly ownedMaterials: THREE.Material[] = [];
  private disposed = false;
  private isCurrentlyActive = false;
  private popScale = 1;
  private lightningTimer = 0;
  private lastSyncMask = -1;

  // --- BIG MOM (`bigmom_soul`): Cognac Napoleon Soul Glint + Prometheus + Anime Zeus + Sovereign Soul Wisps ---
  private bmBaseGlint: THREE.Group | null = null;
  private bmAwakenedGroup: THREE.Group | null = null;
  private prometheusGroup: THREE.Group | null = null;
  private promProceduralBody: THREE.Group | null = null;
  private promGlbRoot: THREE.Group | null = null;
  private promGlbCoronaOuter: THREE.Object3D | null = null;
  private promGlbCoronaInner: THREE.Object3D | null = null;
  private promGlbCoreMat: THREE.MeshStandardMaterial | null = null;
  private promGlbFireMats: THREE.MeshStandardMaterial[] = [];
  private promOuterShell: THREE.Mesh | null = null;
  private promCoronaHalo: THREE.Mesh | null = null;
  private promFlareRingA: THREE.Group | null = null;
  private promFlareRingB: THREE.Group | null = null;
  private promFlareCrown: THREE.Group | null = null;
  private promTongues: { mesh: THREE.Mesh; baseLen: number; baseRotZ: number; phase: number }[] = [];
  private promFlameAuraGroup: THREE.Group | null = null;
  private promAuraOuterRing: THREE.Group | null = null;
  private promAuraInnerRing: THREE.Group | null = null;
  private promAuraTongues: {
    mesh: THREE.Mesh;
    baseLen: number;
    baseRotZ: number;
    phase: number;
    isOuter: boolean;
  }[] = [];
  private promEmberSparks: THREE.Mesh[] = [];
  private promFlareBursts: THREE.Mesh[] = [];
  private promSolarGlowMesh: THREE.Mesh | null = null;
  private promSolarGlowMat: THREE.MeshBasicMaterial | null = null;
  private promPosCurrent = new THREE.Vector3(1.76, 4.28, 0.24);
  private promScaleCurrent = 1.0;

  private bmZeusGroup: THREE.Group | null = null;
  private bmZeusProceduralBody: THREE.Group | null = null;
  private bmZeusProceduralMat: THREE.MeshStandardMaterial | null = null;
  private bmZeusGlbRoot: THREE.Group | null = null;
  private bmZeusGlbCap: THREE.Object3D | null = null;
  private bmZeusGlbCapRestPos = new THREE.Vector3(0.045, 0.352, 0.048);
  private bmZeusGlbCapRestRotZ = -0.087;
  private bmZeusCloudMat: THREE.MeshStandardMaterial | null = null;
  private bmStormAuraGroup: THREE.Group | null = null;
  private bmStormWispGroup: THREE.Group | null = null;
  private bmStormWisps: {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseScale: THREE.Vector3;
    phase: number;
  }[] = [];
  private bmZeusStormEyes: THREE.Mesh[] = [];
  private bmZeusStormGrin: THREE.Group | null = null;
  private bmZeusPuffs: THREE.Mesh[] = [];
  private bmZeusCapGroup: THREE.Group | null = null;
  private bmZeusStormCoreMat: THREE.MeshBasicMaterial | null = null;
  private bmZeusBolts: THREE.Mesh[] = [];
  private bmZeusSparks: THREE.Mesh[] = [];
  private bmZeusPosCurrent = new THREE.Vector3(-1.78, 4.18, 0.24);
  private bmZeusScaleVec = new THREE.Vector3(1, 1, 1);

  private miseryGroup: THREE.Group | null = null;
  private miseryWisps: THREE.Group[] = [];
  private bmCognacGleam: THREE.Group | null = null;

  // --- NAMI (`nami_storm`): Zeus Thundercloud Homie ---
  private zeusGroup: THREE.Group | null = null;
  private namiZeusProceduralBody: THREE.Group | null = null;
  private namiZeusGlbRoot: THREE.Group | null = null;
  private namiZeusGlbCap: THREE.Object3D | null = null;
  private namiZeusGlbCapRestRotZ = -0.087;
  private namiZeusCloudMat: THREE.MeshStandardMaterial | null = null;
  private zeusPuffs: THREE.Mesh[] = [];
  private zeusCapGroup: THREE.Group | null = null;
  private zeusBolts: THREE.Mesh[] = [];

  // --- ENEL (`enel_god`): Twin Raigo Storm Clouds & Sparks (ring-free) ---
  private enelGroup: THREE.Group | null = null;
  private enelRaigoSpheres: THREE.Group[] = [];
  private enelBolts: THREE.Mesh[] = [];

  // --- BOA HANCOCK (`boa_empress`): Salome Spotted Serpent + Floating Mero-Mero Hearts ---
  private boaGroup: THREE.Group | null = null;
  private salomeSegments: { mesh: THREE.Mesh; basePos: THREE.Vector3; baseRadius: number }[] = [];
  private salomeHeadGroup: THREE.Group | null = null;
  private salomeTongue: THREE.Mesh | null = null;
  private boaFloatingHearts: THREE.Mesh[] = [];

  // --- SENGOKU (`sengoku_buddha`): Subtle Golden Buddha Light Motes (ring-free) ---
  private sengokuGroup: THREE.Group | null = null;
  private sengokuMotes: THREE.Mesh[] = [];
  private sengokuGlowMesh: THREE.Mesh | null = null;

  // --- KAIDO (`kaido`): Swirling Homuragumo Flame Clouds (puff clusters only) ---
  private kaidoGroup: THREE.Group | null = null;
  private kaidoUpperClouds: THREE.Group[] = [];
  private kaidoFootClouds: THREE.Group[] = [];
  private kaidoCloudMat: THREE.MeshStandardMaterial | null = null;
  private kaidoRimSparks: THREE.Mesh[] = [];

  // --- MAGELLAN (`magellan_venom`): Twin Venom Hydra Dragon Heads ---
  private magellanGroup: THREE.Group | null = null;
  private magellanHydras: HydraHeadRig[] = [];
  private magellanVenomMat: THREE.MeshStandardMaterial | null = null;
  private magellanDropMat: THREE.MeshBasicMaterial | null = null;

  // --- BROOK (`brook_soul`): Soul King Ice-Teal Ghost Wisps ---
  private brookGroup: THREE.Group | null = null;
  private brookWisps: THREE.Group[] = [];
  private brookFrostSparks: THREE.Mesh[] = [];

  // --- MARCO (`marco_phoenix`): Immortal Cyan-Gold Phoenix Flame Spirits ---
  private marcoGroup: THREE.Group | null = null;
  private marcoSpirits: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh }[] = [];
  private marcoGlowMesh: THREE.Mesh | null = null;

  private mergedGeometries: THREE.BufferGeometry[] = [];

  constructor(characterId: CharacterId) {
    this.characterId = characterId;
    this.handlesCharacter = SUPPORTED_FAMILIAR_HEROES.has(characterId as string);
    this.root.name = `awakened_familiars_${characterId}`;
    this.geo = acquireSharedGeometries();

    if (!this.handlesCharacter) {
      this.root.visible = false;
      return;
    }

    switch (characterId as string) {
      case 'bigmom_soul':
        this.buildBigMomHomies();
        break;
      case 'nami_storm':
        this.buildNamiZeus();
        break;
      case 'enel_god':
        this.buildEnelRaigoClouds();
        break;
      case 'boa_empress':
        this.buildBoaSalome();
        break;
      case 'sengoku_buddha':
        this.buildSengokuGoldenMotes();
        break;
      case 'kaido':
        this.buildKaidoHomuragumo();
        break;
      case 'magellan_venom':
        this.buildMagellanVenomHydras();
        break;
      case 'brook_soul':
        this.buildBrookSoulWisps();
        break;
      case 'marco_phoenix':
        this.buildMarcoPhoenixSpirits();
        break;
      default:
        break;
    }

    // Zero shadow-map overhead for small orbiting familiars, clouds & sparks
    // and freeze local matrices on static non-animated leaf submeshes (e.g. Prometheus face/teeth, Zeus cap stripes)
    const dynamicNodes = this.collectDynamicFamiliarNodes();
    this.root.updateMatrixWorld(true);
    this.root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
      if (!dynamicNodes.has(obj)) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
    this.mergedGeometries = mergeRigidParts(this.root, new Set([...dynamicNodes, ...this.referencedNodes()]));
  }

  /** Every object some field still points at: it may be moved, hidden or recoloured by name later. */
  private referencedNodes(): Set<THREE.Object3D> {
    const found = new Set<THREE.Object3D>();
    const look = (value: unknown): void => {
      if (!value || typeof value !== 'object') return;
      if ((value as THREE.Object3D).isObject3D) found.add(value as THREE.Object3D);
      else if (Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype) Object.values(value).forEach(look);
    };
    Object.values(this).forEach(look);
    return found;
  }

  private collectDynamicFamiliarNodes(): Set<THREE.Object3D> {
    const dyn = new Set<THREE.Object3D>();
    dyn.add(this.root);
    if (this.bmBaseGlint) dyn.add(this.bmBaseGlint);
    if (this.prometheusGroup) dyn.add(this.prometheusGroup);
    if (this.promProceduralBody) dyn.add(this.promProceduralBody);
    if (this.promCoronaHalo) dyn.add(this.promCoronaHalo);
    if (this.promFlareRingA) dyn.add(this.promFlareRingA);
    if (this.promFlareRingB) dyn.add(this.promFlareRingB);
    if (this.promFlareCrown) dyn.add(this.promFlareCrown);
    for (let i = 0; i < this.promTongues.length; i++) dyn.add(this.promTongues[i].mesh);
    if (this.promFlameAuraGroup) dyn.add(this.promFlameAuraGroup);
    if (this.promAuraOuterRing) dyn.add(this.promAuraOuterRing);
    if (this.promAuraInnerRing) dyn.add(this.promAuraInnerRing);
    for (let i = 0; i < this.promAuraTongues.length; i++) dyn.add(this.promAuraTongues[i].mesh);
    for (let i = 0; i < this.promEmberSparks.length; i++) dyn.add(this.promEmberSparks[i]);
    for (let i = 0; i < this.promFlareBursts.length; i++) dyn.add(this.promFlareBursts[i]);
    if (this.promSolarGlowMesh) dyn.add(this.promSolarGlowMesh);
    if (this.bmZeusGroup) dyn.add(this.bmZeusGroup);
    if (this.bmZeusProceduralBody) dyn.add(this.bmZeusProceduralBody);
    if (this.bmStormAuraGroup) dyn.add(this.bmStormAuraGroup);
    if (this.bmStormWispGroup) dyn.add(this.bmStormWispGroup);
    for (let i = 0; i < this.bmStormWisps.length; i++) dyn.add(this.bmStormWisps[i].mesh);
    for (let i = 0; i < this.bmZeusPuffs.length; i++) dyn.add(this.bmZeusPuffs[i]);
    for (let i = 0; i < this.bmZeusStormEyes.length; i++) dyn.add(this.bmZeusStormEyes[i]);
    if (this.bmZeusStormGrin) dyn.add(this.bmZeusStormGrin);
    if (this.bmZeusCapGroup) dyn.add(this.bmZeusCapGroup);
    for (let i = 0; i < this.bmZeusBolts.length; i++) dyn.add(this.bmZeusBolts[i]);
    for (let i = 0; i < this.bmZeusSparks.length; i++) dyn.add(this.bmZeusSparks[i]);
    for (let i = 0; i < this.miseryWisps.length; i++) dyn.add(this.miseryWisps[i]);
    if (this.bmCognacGleam) dyn.add(this.bmCognacGleam);
    if (this.zeusGroup) dyn.add(this.zeusGroup);
    if (this.namiZeusProceduralBody) dyn.add(this.namiZeusProceduralBody);
    if (this.zeusCapGroup) dyn.add(this.zeusCapGroup);
    for (let i = 0; i < this.zeusBolts.length; i++) dyn.add(this.zeusBolts[i]);
    for (let i = 0; i < this.enelRaigoSpheres.length; i++) dyn.add(this.enelRaigoSpheres[i]);
    for (let i = 0; i < this.enelBolts.length; i++) dyn.add(this.enelBolts[i]);
    if (this.boaGroup) dyn.add(this.boaGroup);
    for (let i = 0; i < this.salomeSegments.length; i++) dyn.add(this.salomeSegments[i].mesh);
    if (this.salomeHeadGroup) dyn.add(this.salomeHeadGroup);
    if (this.salomeTongue) dyn.add(this.salomeTongue);
    for (let i = 0; i < this.boaFloatingHearts.length; i++) dyn.add(this.boaFloatingHearts[i]);
    for (let i = 0; i < this.sengokuMotes.length; i++) dyn.add(this.sengokuMotes[i]);
    for (let i = 0; i < this.kaidoUpperClouds.length; i++) dyn.add(this.kaidoUpperClouds[i]);
    for (let i = 0; i < this.kaidoFootClouds.length; i++) dyn.add(this.kaidoFootClouds[i]);
    for (let i = 0; i < this.kaidoRimSparks.length; i++) dyn.add(this.kaidoRimSparks[i]);
    for (let i = 0; i < this.magellanHydras.length; i++) {
      const h = this.magellanHydras[i];
      dyn.add(h.pivot);
      dyn.add(h.jaw);
      for (let d = 0; d < h.drops.length; d++) dyn.add(h.drops[d].mesh);
    }
    if (this.brookGroup) dyn.add(this.brookGroup);
    for (let i = 0; i < this.brookWisps.length; i++) dyn.add(this.brookWisps[i]);
    for (let i = 0; i < this.brookFrostSparks.length; i++) dyn.add(this.brookFrostSparks[i]);
    if (this.marcoGroup) dyn.add(this.marcoGroup);
    for (let i = 0; i < this.marcoSpirits.length; i++) {
      dyn.add(this.marcoSpirits[i].group);
      dyn.add(this.marcoSpirits[i].wingL);
      dyn.add(this.marcoSpirits[i].wingR);
    }
    return dyn;
  }

  public get isActive(): boolean {
    return this.isCurrentlyActive;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  // ============================================================================
  // 1. BIG MOM (`bigmom_soul`) — PROMETHEUS (HEAVENLY SUN) + ZEUS (EMPEROR THUNDERCLOUD) + COGNAC SOUL WISPS
  // ============================================================================
  private buildBigMomHomies(): void {
    // A. Subtle Base Form Napoleon Bicorne Soul Glint (positioned at 5.25m Yonko head/hat height, ring-free)
    const baseGlint = new THREE.Group();
    const soulOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const goldStarMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const glintCore = new THREE.Mesh(this.geo.sphereLow, soulOrbMat);
    glintCore.scale.setScalar(0.085);
    baseGlint.add(glintCore);

    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(this.geo.coneOutward, goldStarMat);
      ray.scale.set(0.026, 0.16, 0.02);
      ray.rotation.z = (i * Math.PI) / 2;
      baseGlint.add(ray);
    }
    baseGlint.position.set(0.46, 4.78, 0.34);
    this.bmBaseGlint = baseGlint;
    this.root.add(baseGlint);

    // B. Awakened Emperor Group (`formIndex >= 1 || isAwakened`)
    // Scaled & positioned strictly for Big Mom's 5.65m Yonko stature (shoulders/head y ~ 3.6m – 4.7m, x ~ ±1.55m – 1.95m)
    const awakened = new THREE.Group();
    awakened.visible = false;
    this.bmAwakenedGroup = awakened;
    this.root.add(awakened);

    // --- 🔥 PROMETHEUS: Heavenly Sun Homie (`radius ~ 0.56m` core + `~1.04m` roaring Toei solar corona) ---
    const prom = new THREE.Group();
    prom.position.copy(this.promPosCurrent);

    // Instant 0ms procedural placeholder body (swapped cleanly once `prometheus_anime.glb` resolves!)
    const promPlaceholder = new THREE.Group();
    this.promProceduralBody = promPlaceholder;
    prom.add(promPlaceholder);

    // Opaque blazing golden-orange anime MToon body (`#fb923c` / `#ffe135`, opacity 1.0 so face never washes out!)
    const promBodyMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xffb703,
        shadeColor: 0xea580c,
        emissive: 0xfacc15,
        emissiveIntensity: 0.72,
        rimColor: 0xfef08a,
        roughness: 0.32,
      })
    );
    const promShell = new THREE.Mesh(this.geo.sphereSmooth, promBodyMat);
    promShell.scale.setScalar(0.56);
    this.promOuterShell = promShell;
    promPlaceholder.add(promShell);

    // Roaring inner corona envelope (`~0.72m`)
    const promCoronaMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff7b00,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const promCorona = new THREE.Mesh(this.geo.sphereSmooth, promCoronaMat);
    promCorona.scale.setScalar(0.72);
    this.promCoronaHalo = promCorona;
    promPlaceholder.add(promCorona);

    // Layer 4: 24 Sculpted Curved 3D Solar Flame Tongues undulating around Prometheus (`~0.95m` corona!)
    const tongueOrangeMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xf97316,
        shadeColor: 0xdc2626,
        emissive: 0xff5500,
        emissiveIntensity: 0.92,
        rimColor: 0xfef08a,
      })
    );
    const tongueGoldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const tongueCrimsonMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
      })
    );

    const ringA = new THREE.Group();
    const ringB = new THREE.Group();
    const crownC = new THREE.Group();

    // 10 Primary outer sculpted curved flame tongues (`0.52m` base + `0.43m` length = `0.95m` corona!)
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const tMesh = new THREE.Mesh(
        this.geo.curvedFlameTongue,
        i % 3 === 0 ? tongueCrimsonMat : tongueOrangeMat
      );
      tMesh.position.set(
        Math.cos(angle) * 0.51,
        Math.sin(angle) * 0.51,
        (i % 2 === 0 ? 1 : -1) * 0.05
      );
      const baseRotZ = angle - Math.PI / 2;
      tMesh.rotation.z = baseRotZ;
      const baseLen = 0.41 + (i % 2) * 0.05;
      tMesh.scale.set(0.38, baseLen, 0.34);
      ringA.add(tMesh);
      this.promTongues.push({ mesh: tMesh, baseLen, baseRotZ, phase: i * 0.72 });
    }

    // 8 Counter-swirling white-gold inner solar prominence tongues
    for (let i = 0; i < 8; i++) {
      const angleB = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const tMesh = new THREE.Mesh(this.geo.curvedFlameTongue, tongueGoldMat);
      tMesh.position.set(
        Math.cos(angleB) * 0.52,
        Math.sin(angleB) * 0.52,
        Math.sin(i * 1.9) * 0.14
      );
      const baseRotZ = angleB - Math.PI / 2;
      tMesh.rotation.z = baseRotZ;
      tMesh.rotation.x = Math.cos(i * 1.4) * 0.24;
      const baseLen = 0.37 + (i % 2) * 0.04;
      tMesh.scale.set(0.32, baseLen, 0.3);
      ringB.add(tMesh);
      this.promTongues.push({ mesh: tMesh, baseLen, baseRotZ, phase: i * 1.15 + 0.5 });
    }

    // 6 Upper & 3D volumetric crown flame tongues so Prometheus roars in full 360° 3D!
    for (let i = 0; i < 6; i++) {
      const yaw = (i / 6) * Math.PI * 2;
      const tMesh = new THREE.Mesh(
        this.geo.curvedFlameTongue,
        i % 2 === 0 ? tongueOrangeMat : tongueGoldMat
      );
      tMesh.position.set(Math.cos(yaw) * 0.34, 0.42, Math.sin(yaw) * 0.34 - 0.06);
      const baseRotZ = -Math.cos(yaw) * 0.48;
      tMesh.rotation.set(Math.sin(yaw) * 0.42 - 0.12, yaw * 0.25, baseRotZ);
      const baseLen = 0.44;
      tMesh.scale.set(0.36, baseLen, 0.34);
      crownC.add(tMesh);
      this.promTongues.push({ mesh: tMesh, baseLen, baseRotZ, phase: i * 0.95 + 1.2 });
    }

    this.promFlareRingA = ringA;
    this.promFlareRingB = ringB;
    this.promFlareCrown = crownC;
    promPlaceholder.add(ringA, ringB, crownC);

    // Expressive Canon Anime Prometheus Face (+Z forward: wide menacing white eyes, fierce flame brows, huge jagged white-hot toothy grin!)
    const promFace = new THREE.Group();
    promFace.position.set(0, 0.02, 0.562);

    const darkOutlineMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x240502 }));
    const scleraWhiteMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const browFlameMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    const cheekRedMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    const toothHotMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfffbeb }));

    for (const side of [-1, 1] as const) {
      // Wide menacing eye outline + bright white sclera + pinpoint black pupil
      const eyeBack = new THREE.Mesh(this.geo.sphereLow, darkOutlineMat);
      eyeBack.position.set(side * 0.19, 0.11, 0.01);
      eyeBack.scale.set(0.13, 0.098, 0.028);
      eyeBack.rotation.z = -side * 0.22;
      promFace.add(eyeBack);

      const eyeWhite = new THREE.Mesh(this.geo.sphereLow, scleraWhiteMat);
      eyeWhite.position.set(side * 0.19, 0.108, 0.026);
      eyeWhite.scale.set(0.112, 0.082, 0.024);
      eyeWhite.rotation.z = -side * 0.22;
      promFace.add(eyeWhite);

      const pupil = new THREE.Mesh(this.geo.sphereLow, darkOutlineMat);
      pupil.position.set(side * 0.175, 0.105, 0.048);
      pupil.scale.set(0.026, 0.03, 0.015);
      promFace.add(pupil);

      // Fierce angled solar-flame eyebrow sweeping sharply outward & upward
      const brow = new THREE.Mesh(this.geo.curvedFlameTongue, browFlameMat);
      brow.position.set(side * 0.095, 0.165, 0.036);
      brow.rotation.z = -side * 1.18;
      brow.scale.set(0.14, 0.23, 0.08);
      promFace.add(brow);

      // Oda's signature crimson-red Prometheus cheek circles
      const cheek = new THREE.Mesh(this.geo.sphereLow, cheekRedMat);
      cheek.position.set(side * 0.315, -0.015, -0.035);
      cheek.scale.set(0.064, 0.055, 0.024);
      promFace.add(cheek);
    }

    // Huge sinister jagged white-hot toothy grin (curved dark cavity + interlocking upper & lower fangs!)
    for (let m = -4; m <= 4; m++) {
      const u = m / 4;
      const mx = u * 0.285;
      const my = -0.175 + u * u * 0.105;
      const mouthH = 0.072 - Math.abs(u) * 0.024;
      const mouthSeg = new THREE.Mesh(this.geo.sphereLow, darkOutlineMat);
      mouthSeg.position.set(mx, my, 0.014);
      mouthSeg.scale.set(0.068, Math.max(0.028, mouthH), 0.024);
      promFace.add(mouthSeg);

      // Upper row of sharp white-hot teeth pointing down
      const upperTooth = new THREE.Mesh(this.geo.coneCentered, toothHotMat);
      upperTooth.position.set(mx, my + mouthH * 0.42, 0.035);
      upperTooth.rotation.z = Math.PI - u * 0.32;
      upperTooth.scale.set(0.028, 0.052 - Math.abs(u) * 0.012, 0.018);
      promFace.add(upperTooth);

      // Interlocking lower row of sharp white-hot teeth pointing up
      if (m < 4) {
        const uLow = (m + 0.5) / 4;
        const lx = uLow * 0.265;
        const ly = -0.175 + uLow * uLow * 0.105;
        const lowH = 0.072 - Math.abs(uLow) * 0.024;
        const lowerTooth = new THREE.Mesh(this.geo.coneCentered, toothHotMat);
        lowerTooth.position.set(lx, ly - lowH * 0.42, 0.034);
        lowerTooth.rotation.z = -uLow * 0.32;
        lowerTooth.scale.set(0.026, 0.048 - Math.abs(uLow) * 0.012, 0.018);
        promFace.add(lowerTooth);
      }
    }
    promPlaceholder.add(promFace);

    // 6 Solar Flare Burst Projectiles/Sparks spat out when Prometheus lunges during Attack / Skill / Ultimate!
    for (let f = 0; f < 6; f++) {
      const burst = new THREE.Mesh(
        this.geo.curvedFlameTongue,
        f % 2 === 0 ? tongueGoldMat : browFlameMat
      );
      burst.visible = false;
      prom.add(burst);
      this.promFlareBursts.push(burst);
    }

    // Persistent Anime Solar Flame Aura directly inside `prometheusGroup` (enhances both procedural & `prometheus_anime.glb`!)
    const promFlameAuraGroup = new THREE.Group();
    const promAuraOuterRing = new THREE.Group();
    const promAuraInnerRing = new THREE.Group();

    const auraCrimsonMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xff4500,
        shadeColor: 0xb91c1c,
        emissive: 0xff4500,
        emissiveIntensity: 0.96,
        rimColor: 0xfde047,
      })
    );
    const auraOrangeMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xf97316,
        shadeColor: 0xdc2626,
        emissive: 0xff6b00,
        emissiveIntensity: 0.92,
        rimColor: 0xfef08a,
      })
    );
    const auraGoldPlumeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const auraWhiteHotPlumeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfffbeb,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const emberGoldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const emberOrangeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    // 12 sculpted curved outer crimson-orange flame tongues (`0xff4500` / `0xf97316`)
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const tMesh = new THREE.Mesh(
        this.geo.curvedFlameTongue,
        i % 2 === 0 ? auraCrimsonMat : auraOrangeMat
      );
      tMesh.position.set(
        Math.cos(angle) * 0.56,
        Math.sin(angle) * 0.56,
        (i % 2 === 0 ? 1 : -1) * 0.08
      );
      const baseRotZ = angle - Math.PI / 2;
      tMesh.rotation.z = baseRotZ;
      tMesh.rotation.x = Math.sin(i * 1.3) * 0.18;
      const baseLen = 0.5 + (i % 3) * 0.06;
      tMesh.scale.set(0.35, baseLen, 0.32);
      promAuraOuterRing.add(tMesh);
      this.promAuraTongues.push({
        mesh: tMesh,
        baseLen,
        baseRotZ,
        phase: i * 0.55,
        isOuter: true,
      });
    }

    // 8 luminous golden-white inner solar prominence plumes (`0xfde047` / `0xfffbeb`, additive, depthWrite: false)
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const tMesh = new THREE.Mesh(
        this.geo.curvedFlameTongue,
        i % 2 === 0 ? auraGoldPlumeMat : auraWhiteHotPlumeMat
      );
      tMesh.position.set(
        Math.cos(angle) * 0.48,
        Math.sin(angle) * 0.48,
        Math.cos(i * 1.7) * 0.12
      );
      const baseRotZ = angle - Math.PI / 2;
      tMesh.rotation.z = baseRotZ;
      tMesh.rotation.x = Math.sin(i * 1.6) * 0.22;
      const baseLen = 0.41 + (i % 2) * 0.05;
      tMesh.scale.set(0.29, baseLen, 0.28);
      promAuraInnerRing.add(tMesh);
      this.promAuraTongues.push({
        mesh: tMesh,
        baseLen,
        baseRotZ,
        phase: i * 0.85 + 0.4,
        isOuter: false,
      });
    }

    // 6 rising hot-gold solar ember sparks swirling upward dynamically
    for (let s = 0; s < 6; s++) {
      const spark = new THREE.Mesh(
        this.geo.octaSpark,
        s % 2 === 0 ? emberGoldMat : emberOrangeMat
      );
      spark.scale.setScalar(0.055);
      promFlameAuraGroup.add(spark);
      this.promEmberSparks.push(spark);
    }

    promFlameAuraGroup.add(promAuraOuterRing, promAuraInnerRing);
    this.promAuraOuterRing = promAuraOuterRing;
    this.promAuraInnerRing = promAuraInnerRing;
    this.promFlameAuraGroup = promFlameAuraGroup;
    prom.add(promFlameAuraGroup);

    // Keep flat brownish translucent halo bubble permanently hidden
    const promSolarGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff9f1c,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const promSolarGlow = new THREE.Mesh(this.geo.sphereSmooth, promSolarGlowMat);
    promSolarGlow.scale.setScalar(0.96);
    promSolarGlow.visible = false;
    this.promSolarGlowMat = promSolarGlowMat;
    this.promSolarGlowMesh = promSolarGlow;
    prom.add(promSolarGlow);

    this.prometheusGroup = prom;
    awakened.add(prom);
    this.mountPrometheusAnimeGlb();

    // --- ⚡ ZEUS: 100% Toei Anime Fluffy Creamy-White Cumulus Homie (`~1.35m` wide + Striped Cap with Golden Visor + Storm Transformation + Flying Mount!) ---
    const bmZeus = new THREE.Group();
    bmZeus.position.copy(this.bmZeusPosCurrent);

    const bmZeusPlaceholder = new THREE.Group();
    this.bmZeusProceduralBody = bmZeusPlaceholder;
    bmZeus.add(bmZeusPlaceholder);

    // Canon Creamy-White Cumulus MToon placeholder material (`#f8fafc` / `#dbe4ff`)
    const zeusStormMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xf8fafc,
        shadeColor: 0xdbe4ff,
        emissive: 0xe0e7ff,
        emissiveIntensity: 0.28,
        rimColor: 0xffffff,
        roughness: 0.48,
      })
    );
    this.bmZeusProceduralMat = zeusStormMat;

    const zeusStormCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.bmZeusStormCoreMat = zeusStormCoreMat;

    // 14 Plump Overlapping Cumulus Lobes (`~1.38m` total span, 0ms placeholder until `zeus_anime.glb` swaps in)
    const zeusPuffPositions: readonly [number, number, number][] = [
      [0.0, 0.0, 0.04],
      [-0.34, -0.02, 0.05],
      [0.34, -0.02, 0.05],
      [-0.54, -0.06, 0.0],
      [0.54, -0.06, 0.0],
      [0.0, 0.19, 0.01],
      [-0.27, 0.14, 0.02],
      [0.27, 0.14, 0.02],
      [-0.22, 0.02, -0.22],
      [0.22, 0.02, -0.22],
      [0.0, -0.12, 0.07],
      [-0.32, -0.12, -0.06],
      [0.32, -0.12, -0.06],
      [0.0, -0.03, -0.28],
    ];
    for (let i = 0; i < zeusPuffPositions.length; i++) {
      const [px, py, pz] = zeusPuffPositions[i];
      const [sx, sy, sz] = BM_ZEUS_PUFF_BASE_SCALES[i];
      const puff = new THREE.Mesh(this.geo.sphereSmooth, zeusStormMat);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      bmZeusPlaceholder.add(puff);
      this.bmZeusPuffs.push(puff);
    }

    const innerLightningFlash = new THREE.Mesh(this.geo.sphereSmooth, zeusStormCoreMat);
    innerLightningFlash.position.set(0, -0.01, 0.08);
    innerLightningFlash.scale.set(0.54, 0.36, 0.42);
    bmZeus.add(innerLightningFlash);

    // Zeus's Iconic Berry-Crimson & White Striped Baseball Cap + Curved Golden-Yellow Visor Brim!
    const zCap = new THREE.Group();
    zCap.position.set(0.03, 0.34, 0.04);
    zCap.rotation.z = -0.13;

    const zCapWhiteMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xf8fafc,
        shadeColor: 0xcbd5e1,
        rimColor: 0xffffff,
      })
    );
    const zCapBerryMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xd61f5a,
        shadeColor: 0x881337,
        emissive: 0x9f1239,
        emissiveIntensity: 0.2,
        rimColor: 0xf472b6,
      })
    );
    const zCapVisorGoldMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xfacc15,
        shadeColor: 0xca8a04,
        rimColor: 0xfef08a,
      })
    );
    const zCapVisorRimMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0x1e1b4b,
        shadeColor: 0x0f172a,
      })
    );

    const zCapDome = new THREE.Mesh(this.geo.sphereHemisphere, zCapWhiteMat);
    zCapDome.scale.set(0.285, 0.24, 0.285);
    zCap.add(zCapDome);

    const zStripeLow = new THREE.Mesh(this.geo.cylUnit, zCapBerryMat);
    zStripeLow.position.y = 0.042;
    zStripeLow.scale.set(0.287, 0.038, 0.287);
    zCap.add(zStripeLow);

    const zStripeMid = new THREE.Mesh(this.geo.cylUnit, zCapBerryMat);
    zStripeMid.position.y = 0.125;
    zStripeMid.scale.set(0.246, 0.034, 0.246);
    zCap.add(zStripeMid);

    const zStripeTop = new THREE.Mesh(this.geo.cylUnit, zCapBerryMat);
    zStripeTop.position.y = 0.195;
    zStripeTop.scale.set(0.165, 0.026, 0.165);
    zCap.add(zStripeTop);

    const zCapButton = new THREE.Mesh(this.geo.sphereLow, zCapBerryMat);
    zCapButton.position.y = 0.242;
    zCapButton.scale.set(0.042, 0.026, 0.042);
    zCap.add(zCapButton);

    // Curved Golden-Yellow front baseball visor brim (+Z forward)
    const zVisorMain = new THREE.Mesh(this.geo.cylUnit, zCapVisorGoldMat);
    zVisorMain.position.set(0, 0.018, 0.205);
    zVisorMain.scale.set(0.23, 0.028, 0.175);
    zVisorMain.rotation.x = 0.16;
    zCap.add(zVisorMain);

    const zVisorLip = new THREE.Mesh(this.geo.cylUnit, zCapVisorRimMat);
    zVisorLip.position.set(0, 0.011, 0.22);
    zVisorLip.scale.set(0.236, 0.016, 0.178);
    zVisorLip.rotation.x = 0.16;
    zCap.add(zVisorLip);

    this.bmZeusCapGroup = zCap;
    bmZeusPlaceholder.add(zCap);

    // Zeus's Iconic Anime Face (+Z forward: big round eyes, rosy pink circular cheeks, mischievous/fierce Homie mouth!)
    const zFace = new THREE.Group();
    zFace.position.set(0, 0.03, 0.445);

    const zDarkMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x090718 }));
    const zRosyPinkMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
    const zMouthInnerMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xbe185d }));

    for (const side of [-1, 1] as const) {
      // Big expressive round anime eye
      const eyeRim = new THREE.Mesh(this.geo.sphereLow, zDarkMat);
      eyeRim.position.set(side * 0.155, 0.065, 0.004);
      eyeRim.scale.set(0.088, 0.092, 0.022);
      zFace.add(eyeRim);

      const eyeSclera = new THREE.Mesh(this.geo.sphereLow, scleraWhiteMat);
      eyeSclera.position.set(side * 0.155, 0.065, 0.016);
      eyeSclera.scale.set(0.075, 0.079, 0.022);
      zFace.add(eyeSclera);

      const eyePupil = new THREE.Mesh(this.geo.sphereLow, zDarkMat);
      eyePupil.position.set(side * 0.146, 0.065, 0.034);
      eyePupil.scale.set(0.036, 0.04, 0.015);
      zFace.add(eyePupil);

      const eyeCatch = new THREE.Mesh(this.geo.sphereLow, scleraWhiteMat);
      eyeCatch.position.set(side * 0.16, 0.084, 0.045);
      eyeCatch.scale.setScalar(0.015);
      zFace.add(eyeCatch);

      // Mischievous angled brow ridge above Zeus's round eyes
      const zBrow = new THREE.Mesh(this.geo.sphereLow, zDarkMat);
      zBrow.position.set(side * 0.148, 0.158, 0.024);
      zBrow.scale.set(0.078, 0.022, 0.018);
      zBrow.rotation.z = -side * 0.24;
      zFace.add(zBrow);

      // Signature rosy pink circular anime cheeks!
      const zCheek = new THREE.Mesh(this.geo.sphereLow, zRosyPinkMat);
      zCheek.position.set(side * 0.275, -0.025, -0.02);
      zCheek.scale.set(0.062, 0.052, 0.022);
      zFace.add(zCheek);
    }

    // Mischievous / fierce wide Homie smile with tiny lightning-white corner fangs
    for (let m = -3; m <= 3; m++) {
      const u = m / 3;
      const mx = u * 0.155;
      const my = -0.092 + u * u * 0.048;
      const lipDot = new THREE.Mesh(
        this.geo.sphereLow,
        Math.abs(m) <= 1 ? zMouthInnerMat : zDarkMat
      );
      lipDot.position.set(mx, my, 0.02);
      lipDot.scale.set(0.042, 0.034 - Math.abs(u) * 0.01, 0.018);
      zFace.add(lipDot);
    }
    for (const side of [-1, 1] as const) {
      const zTooth = new THREE.Mesh(this.geo.coneCentered, scleraWhiteMat);
      zTooth.position.set(side * 0.095, -0.072, 0.034);
      zTooth.rotation.z = Math.PI;
      zTooth.scale.set(0.02, 0.032, 0.014);
      zFace.add(zTooth);
    }
    bmZeusPlaceholder.add(zFace);

    // Persistent Emperor Storm Aura directly inside `bmZeusGroup` (enhances both procedural & `zeus_anime.glb`!)
    const bmStormAuraGroup = new THREE.Group();
    const bmStormWispGroup = new THREE.Group();

    const wispDeepVioletMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x4c1d95,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );
    const wispIndigoMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x6d28d9,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    const wispConfigs: readonly [number, number, number, number, number, number][] = [
      [-0.64, 0.14, 0.08, 0.28, 0.21, 0.25],
      [0.64, 0.14, 0.08, 0.28, 0.21, 0.25],
      [-0.46, 0.32, -0.14, 0.26, 0.2, 0.23],
      [0.46, 0.32, -0.14, 0.26, 0.2, 0.23],
      [-0.56, -0.16, -0.08, 0.27, 0.19, 0.24],
      [0.56, -0.16, -0.08, 0.27, 0.19, 0.24],
      [0.0, 0.36, -0.26, 0.32, 0.22, 0.26],
      [0.0, -0.2, -0.28, 0.34, 0.2, 0.25],
    ];
    for (let w = 0; w < wispConfigs.length; w++) {
      const [wx, wy, wz, sx, sy, sz] = wispConfigs[w];
      const wispMesh = new THREE.Mesh(
        this.geo.sphereLow,
        w % 2 === 0 ? wispDeepVioletMat : wispIndigoMat
      );
      wispMesh.position.set(wx, wy, wz);
      wispMesh.scale.set(sx, sy, sz);
      bmStormWispGroup.add(wispMesh);
      this.bmStormWisps.push({
        mesh: wispMesh,
        basePos: new THREE.Vector3(wx, wy, wz),
        baseScale: new THREE.Vector3(sx, sy, sz),
        phase: w * 0.85,
      });
    }
    bmStormWispGroup.visible = false;
    this.bmStormWispGroup = bmStormWispGroup;
    bmStormAuraGroup.add(bmStormWispGroup);

    // Glowing Electric-Cyan Menacing Storm Eyes (`0x67e8f9`) ignited in Awakened Form OR Attack / Skill / Mount!
    const stormEyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    for (const side of [-1, 1] as const) {
      const sEye = new THREE.Mesh(this.geo.sphereLow, stormEyeMat);
      sEye.position.set(side * 0.148, 0.042, 0.482);
      sEye.rotation.z = -side * 0.24;
      sEye.scale.set(0.056, 0.036, 0.018);
      sEye.visible = false;
      bmStormAuraGroup.add(sEye);
      this.bmZeusStormEyes.push(sEye);
    }

    // Glowing Jagged Cyan-White Lightning Toothy Grin Overlay (`bmZeusStormGrin`)
    const stormGrin = new THREE.Group();
    stormGrin.position.set(0, -0.095, 0.474);
    const stormGrinCyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const stormGrinWhiteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    for (let g = -3; g <= 3; g++) {
      const u = g / 3;
      const gx = u * 0.19;
      const gy = u * u * 0.052;
      const arcSeg = new THREE.Mesh(this.geo.sphereLow, stormGrinCyanMat);
      arcSeg.position.set(gx, gy, 0);
      arcSeg.scale.set(0.036, 0.016, 0.012);
      arcSeg.rotation.z = u * 0.34;
      stormGrin.add(arcSeg);

      const upperFang = new THREE.Mesh(this.geo.coneCentered, stormGrinWhiteMat);
      upperFang.position.set(gx, gy + 0.016, 0.008);
      upperFang.rotation.z = Math.PI - u * 0.28;
      upperFang.scale.set(0.017, 0.034 - Math.abs(u) * 0.008, 0.012);
      stormGrin.add(upperFang);

      if (g < 3) {
        const uLow = (g + 0.5) / 3;
        const lx = uLow * 0.18;
        const ly = uLow * uLow * 0.052;
        const lowerFang = new THREE.Mesh(this.geo.coneCentered, stormGrinWhiteMat);
        lowerFang.position.set(lx, ly - 0.018, 0.008);
        lowerFang.rotation.z = -uLow * 0.28;
        lowerFang.scale.set(0.016, 0.032 - Math.abs(uLow) * 0.008, 0.012);
        stormGrin.add(lowerFang);
      }
    }
    stormGrin.visible = false;
    this.bmZeusStormGrin = stormGrin;
    bmStormAuraGroup.add(stormGrin);

    this.bmStormAuraGroup = bmStormAuraGroup;
    bmZeus.add(bmStormAuraGroup);

    // 10 Crackling 3D Lightning Arcs (`0x38bdf8` cyan, `0xe0f2fe` white-cyan, `0xc084fc` violet) wrapping & firing around Zeus/Hera!
    const boltCyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const boltWhiteCyanMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.97,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const boltVioletMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (let b = 0; b < 10; b++) {
      const bMat =
        b % 3 === 0 ? boltCyanMat : b % 3 === 1 ? boltWhiteCyanMat : boltVioletMat;
      const bolt = new THREE.Mesh(this.geo.lightningBolt, bMat);
      const ang = (b / 10) * Math.PI * 2;
      bolt.position.set(Math.cos(ang) * 0.45, -0.12, Math.sin(ang) * 0.36);
      bolt.scale.set(1.08, 0.96, 1.08);
      bmZeus.add(bolt);
      this.bmZeusBolts.push(bolt);
    }
    this.randomizeBoltList(this.bmZeusBolts, 0.48, 0.72, 1.24);

    for (let s = 0; s < 4; s++) {
      const spark = new THREE.Mesh(
        this.geo.octaSpark,
        s % 2 === 0 ? boltCyanMat : boltVioletMat
      );
      spark.scale.setScalar(0.062);
      bmZeus.add(spark);
      this.bmZeusSparks.push(spark);
    }

    this.bmZeusGroup = bmZeus;
    awakened.add(bmZeus);
    this.mountZeusAnimeGlb('bigmom');

    // --- 🗡️ COGNAC NAPOLEON GLEAM & SOVEREIGN SOUL WISPS (ring-free!) ---
    const soulGroup = new THREE.Group();
    soulGroup.visible = false;

    const soulPinkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const soulGoldMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    // Crisp 4-ray Cognac Napoleon Emperor Blade Star-Gleam (zero rings!)
    const cognacGleam = new THREE.Group();
    const gleamCore = new THREE.Mesh(this.geo.sphereLow, soulGoldMat);
    gleamCore.scale.setScalar(0.085);
    cognacGleam.add(gleamCore);
    for (let r = 0; r < 4; r++) {
      const ray = new THREE.Mesh(this.geo.coneOutward, r % 2 === 0 ? soulGoldMat : soulPinkMat);
      ray.scale.set(0.028, r % 2 === 0 ? 0.24 : 0.16, 0.022);
      ray.rotation.z = (r * Math.PI) / 2 + Math.PI / 4;
      cognacGleam.add(ray);
    }
    cognacGleam.position.set(-1.12, 3.15, 1.08);
    this.bmCognacGleam = cognacGleam;
    awakened.add(cognacGleam);

    // Winged Soru Soru Sovereign Soul Wisps spiraling cleanly around Big Mom (zero torus rings)
    for (let w = 0; w < 3; w++) {
      const wisp = new THREE.Group();
      const core = new THREE.Mesh(
        this.geo.sphereLow,
        w % 2 === 0 ? soulPinkMat : soulGoldMat
      );
      core.scale.setScalar(0.145);
      wisp.add(core);

      for (const side of [-1, 1] as const) {
        const wing = new THREE.Mesh(
          this.geo.coneOutward,
          w % 2 === 0 ? soulGoldMat : soulPinkMat
        );
        wing.scale.set(0.085, 0.4, 0.042);
        wing.rotation.z = side * 1.15;
        wing.rotation.x = -0.25;
        wisp.add(wing);
      }
      const tail = new THREE.Mesh(this.geo.coneOutward, soulPinkMat);
      tail.scale.set(0.09, 0.48, 0.06);
      tail.rotation.z = Math.PI;
      wisp.add(tail);

      soulGroup.add(wisp);
      this.miseryWisps.push(wisp);
    }

    this.miseryGroup = soulGroup;
    awakened.add(soulGroup);
  }

  // ============================================================================
  // 2. NAMI (`nami_storm`) — ZEUS THUNDERCLOUD HOMIE WITH STRIPED PIRATE CAP
  // ============================================================================
  private buildNamiZeus(): void {
    const zeus = new THREE.Group();
    zeus.visible = false;
    zeus.position.set(0.95, 2.02, 0.2);

    const namiPlaceholder = new THREE.Group();
    this.namiZeusProceduralBody = namiPlaceholder;
    zeus.add(namiPlaceholder);

    const cloudMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xffffff,
        shadeColor: 0xdbe4ff,
        emissive: 0xe0e7ff,
        emissiveIntensity: 0.28,
        rimColor: 0x38bdf8,
        roughness: 0.48,
      })
    );

    // 8 Fluffy Pure-White / Soft-Lilac Cumulus Puffs (~0.85m wide placeholder until `zeus_anime.glb` swaps in)
    const puffLayout: [number, number, number, number, number, number][] = [
      [0.0, 0.0, 0.0, 0.31, 0.25, 0.28],
      [-0.24, -0.02, 0.02, 0.22, 0.19, 0.22],
      [0.24, -0.02, 0.02, 0.22, 0.19, 0.22],
      [-0.37, -0.06, -0.01, 0.14, 0.12, 0.14],
      [0.37, -0.06, -0.01, 0.14, 0.12, 0.14],
      [0.0, 0.14, 0.0, 0.24, 0.2, 0.22],
      [-0.16, 0.1, -0.04, 0.19, 0.16, 0.18],
      [0.16, 0.1, -0.04, 0.19, 0.16, 0.18],
    ];
    for (const [px, py, pz, sx, sy, sz] of puffLayout) {
      const p = new THREE.Mesh(this.geo.sphereSmooth, cloudMat);
      p.position.set(px, py, pz);
      p.scale.set(sx, sy, sz);
      namiPlaceholder.add(p);
      this.zeusPuffs.push(p);
    }

    // Zeus's Iconic Striped Baseball Cap with Golden-Yellow Visor perched jauntily on top!
    const cap = new THREE.Group();
    cap.position.set(0.03, 0.21, 0.02);
    cap.rotation.z = -0.14;

    const capWhiteMat = this.trackMat(
      createAnimeMToonMaterial({ color: 0xf8fafc, shadeColor: 0xcbd5e1 })
    );
    const capStripeMat = this.trackMat(
      createAnimeMToonMaterial({ color: 0xd61f5a, shadeColor: 0x831843 })
    );
    const capVisorMat = this.trackMat(
      createAnimeMToonMaterial({ color: 0xfacc15, shadeColor: 0xca8a04 })
    );

    const capDome = new THREE.Mesh(this.geo.sphereHemisphere, capWhiteMat);
    capDome.scale.set(0.205, 0.175, 0.205);
    cap.add(capDome);

    const stripe1 = new THREE.Mesh(this.geo.cylUnit, capStripeMat);
    stripe1.position.y = 0.038;
    stripe1.scale.set(0.206, 0.024, 0.206);
    cap.add(stripe1);

    const stripe2 = new THREE.Mesh(this.geo.cylUnit, capStripeMat);
    stripe2.position.y = 0.095;
    stripe2.scale.set(0.174, 0.02, 0.174);
    cap.add(stripe2);

    const visor = new THREE.Mesh(this.geo.cylUnit, capVisorMat);
    visor.position.set(0, 0.012, 0.135);
    visor.scale.set(0.16, 0.022, 0.12);
    visor.rotation.x = 0.16;
    cap.add(visor);

    this.zeusCapGroup = cap;
    namiPlaceholder.add(cap);

    // Cute-Fierce Round Anime Eyes + Cheerful Homie Smile
    const face = new THREE.Group();
    face.position.set(0, 0.01, 0.275);
    const eyeWhite = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const eyeDark = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    const blushPink = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf472b6 }));

    for (const side of [-1, 1] as const) {
      const rim = new THREE.Mesh(this.geo.sphereLow, eyeDark);
      rim.position.set(side * 0.105, 0.035, 0.0);
      rim.scale.set(0.056, 0.058, 0.016);
      face.add(rim);

      const sclera = new THREE.Mesh(this.geo.sphereLow, eyeWhite);
      sclera.position.set(side * 0.105, 0.035, 0.008);
      sclera.scale.set(0.048, 0.05, 0.016);
      face.add(sclera);

      const pupil = new THREE.Mesh(this.geo.sphereLow, eyeDark);
      pupil.position.set(side * 0.1, 0.036, 0.022);
      pupil.scale.set(0.026, 0.03, 0.012);
      face.add(pupil);

      const catchlight = new THREE.Mesh(this.geo.sphereLow, eyeWhite);
      catchlight.position.set(side * 0.108, 0.048, 0.03);
      catchlight.scale.setScalar(0.01);
      face.add(catchlight);

      const cheek = new THREE.Mesh(this.geo.sphereLow, blushPink);
      cheek.position.set(side * 0.175, -0.018, -0.01);
      cheek.scale.set(0.036, 0.024, 0.014);
      face.add(cheek);
    }

    // Cute curved Zeus smile
    for (let m = -2; m <= 2; m++) {
      const u = m / 2;
      const smileDot = new THREE.Mesh(this.geo.sphereLow, eyeDark);
      smileDot.position.set(u * 0.075, -0.055 + u * u * 0.024, 0.012);
      smileDot.scale.set(0.022, 0.018, 0.012);
      face.add(smileDot);
    }
    namiPlaceholder.add(face);

    // Crackling Cyan-Gold Thunderbolt Tempo Arcs
    const cyanBoltMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const goldBoltMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    for (let b = 0; b < 3; b++) {
      const bolt = new THREE.Mesh(
        this.geo.lightningBolt,
        b === 1 ? goldBoltMat : cyanBoltMat
      );
      bolt.position.set((b - 1) * 0.2, -0.1, 0.04);
      bolt.scale.set(0.85, 0.65, 0.85);
      zeus.add(bolt);
      this.zeusBolts.push(bolt);
    }

    this.zeusGroup = zeus;
    this.root.add(zeus);
    this.mountZeusAnimeGlb('nami');
  }

  /**
   * Asynchronously mounts the sculpted Blender 4.2 `prometheus_anime.glb` into `prometheusGroup`,
   * swapping out the 0ms procedural placeholder and wiring `PromCoronaOuter` & `PromCoronaInner`.
   */
  private mountPrometheusAnimeGlb(): void {
    void loadFamiliarGlbTemplate(PROMETHEUS_ANIME_GLB_URL).then((template) => {
      if (this.disposed || !template || !this.prometheusGroup) return;

      const glbRoot = template.clone(true);
      glbRoot.name = 'PrometheusAnimeGlb';

      let coronaOuter: THREE.Object3D | null = null;
      let coronaInner: THREE.Object3D | null = null;
      let coreMat: THREE.MeshStandardMaterial | null = null;
      const fireMats: THREE.MeshStandardMaterial[] = [];

      glbRoot.traverse((obj) => {
        if (obj.name === 'PromCoronaOuter') coronaOuter = obj;
        else if (obj.name === 'PromCoronaInner') coronaInner = obj;

        const m = obj as THREE.Mesh;
        if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
        if (m.name.includes('Outline') || m.material.name.includes('Outline')) return;

        const pName = obj.parent?.name ?? '';
        const isFirePart =
          obj.name === 'PromCore' ||
          obj.name === 'PromCoronaOuter' ||
          obj.name === 'PromCoronaInner' ||
          pName === 'PromCore' ||
          pName === 'PromCoronaOuter' ||
          pName === 'PromCoronaInner';
        if (!isFirePart) return;

        const cloned = this.trackMat((m.material as THREE.MeshStandardMaterial).clone());
        cloned.color.setHex(0xffc83b);
        cloned.emissive.setHex(0xff5500);
        cloned.emissiveIntensity = 0.95;
        m.material = cloned;
        fireMats.push(cloned);
        if (obj.name === 'PromCore' || pName === 'PromCore') {
          coreMat = cloned;
        }
      });

      if (this.promProceduralBody) {
        this.promProceduralBody.visible = false;
        this.prometheusGroup.remove(this.promProceduralBody);
        this.promProceduralBody = null;
      }
      this.promTongues.length = 0;
      this.promFlareRingA = null;
      this.promFlareRingB = null;
      this.promFlareCrown = null;
      this.promCoronaHalo = null;
      this.promOuterShell = null;

      this.promGlbRoot = glbRoot;
      this.promGlbCoronaOuter = coronaOuter;
      this.promGlbCoronaInner = coronaInner;
      this.promGlbCoreMat = coreMat;
      this.promGlbFireMats = fireMats;
      this.prometheusGroup.add(glbRoot);
      this.lastSyncMask = -1;

      // Keep only animated corona containers unfrozen; freeze static core & outline leaf submeshes for 60 FPS!
      const dynGlb = new Set<THREE.Object3D>([glbRoot]);
      if (coronaOuter) dynGlb.add(coronaOuter);
      if (coronaInner) dynGlb.add(coronaInner);
      glbRoot.updateMatrixWorld(true);
      glbRoot.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = false;
        }
        if (!dynGlb.has(obj)) {
          obj.updateMatrix();
          obj.matrixAutoUpdate = false;
        } else {
          obj.matrixAutoUpdate = true;
        }
      });
    });
  }

  /**
   * Asynchronously mounts the sculpted Blender 4.2 `zeus_anime.glb` into Big Mom's `bmZeusGroup`
   * (or Nami's `zeusGroup` at 0.64x scale), cloning `ZeusCloudBody`'s material so Zeus can
   * dynamically transform between Fluffy Creamy-White (`0xffffff`) and Storm-Charged Dark Thundercloud!
   */
  private mountZeusAnimeGlb(owner: 'bigmom' | 'nami'): void {
    void loadFamiliarGlbTemplate(ZEUS_ANIME_GLB_URL).then((template) => {
      if (this.disposed || !template) return;
      const targetGroup = owner === 'bigmom' ? this.bmZeusGroup : this.zeusGroup;
      if (!targetGroup) return;

      const glbRoot = template.clone(true);
      glbRoot.name = owner === 'bigmom' ? 'BigMomZeusAnimeGlb' : 'NamiZeusAnimeGlb';
      if (owner === 'nami') {
        glbRoot.scale.setScalar(0.64);
      }

      let capNode: THREE.Object3D | null = null;
      let cloudMat: THREE.MeshStandardMaterial | null = null;

      glbRoot.traverse((obj) => {
        if (obj.name === 'ZeusCap') {
          capNode = obj;
        } else if (obj.name === 'ZeusCloudBody') {
          const m = obj as THREE.Mesh;
          if (m.isMesh && m.material && !Array.isArray(m.material)) {
            const cloned = this.trackMat((m.material as THREE.MeshStandardMaterial).clone());
            cloned.color.copy(ZEUS_CLOUD_CREAMY_WHITE);
            cloned.emissive.copy(ZEUS_CLOUD_CREAMY_EMISSIVE);
            cloned.emissiveIntensity = 0.34;
            m.material = cloned;
            cloudMat = cloned;
          }
        }
      });

      if (owner === 'bigmom') {
        if (this.bmZeusProceduralBody) {
          this.bmZeusProceduralBody.visible = false;
          targetGroup.remove(this.bmZeusProceduralBody);
          this.bmZeusProceduralBody = null;
        }
        this.bmZeusPuffs.length = 0;
        this.bmZeusCapGroup = null;
        this.bmZeusGlbRoot = glbRoot;
        this.bmZeusGlbCap = capNode;
        this.bmZeusCloudMat = cloudMat;
        if (capNode) {
          this.bmZeusGlbCapRestPos.copy((capNode as THREE.Object3D).position);
          this.bmZeusGlbCapRestRotZ = (capNode as THREE.Object3D).rotation.z;
        }
      } else {
        if (this.namiZeusProceduralBody) {
          this.namiZeusProceduralBody.visible = false;
          targetGroup.remove(this.namiZeusProceduralBody);
          this.namiZeusProceduralBody = null;
        }
        this.zeusPuffs.length = 0;
        this.zeusCapGroup = null;
        this.namiZeusGlbRoot = glbRoot;
        this.namiZeusGlbCap = capNode;
        this.namiZeusCloudMat = cloudMat;
        if (capNode) {
          this.namiZeusGlbCapRestRotZ = (capNode as THREE.Object3D).rotation.z;
        }
      }

      targetGroup.add(glbRoot);
      this.lastSyncMask = -1;

      const dynGlb = new Set<THREE.Object3D>([glbRoot]);
      if (capNode) dynGlb.add(capNode);
      glbRoot.updateMatrixWorld(true);
      glbRoot.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = false;
          m.receiveShadow = false;
        }
        if (!dynGlb.has(obj)) {
          obj.updateMatrix();
          obj.matrixAutoUpdate = false;
        } else {
          obj.matrixAutoUpdate = true;
        }
      });
    });
  }

  // ============================================================================
  // 3. GOD ENEL (`enel_god`) — FLOATING RAIGO STORM CLOUDS & SPARKS (ZERO RING HOOP)
  // ============================================================================
  private buildEnelRaigoClouds(): void {
    const group = new THREE.Group();
    group.visible = false;

    // 2 Dark Raigo Thundercloud Clusters crackling with 200,000,000 Volt cyan-white lightning
    const raigoCoreMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0x1e1b4b,
        shadeColor: 0x09071a,
        emissive: 0x0284c7,
        emissiveIntensity: 0.68,
        rimColor: 0x7dd3fc,
      })
    );
    const raigoPlasmaMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const voltBoltMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    for (let i = 0; i < 2; i++) {
      const raigo = new THREE.Group();
      const mainSphere = new THREE.Mesh(this.geo.sphereSmooth, raigoCoreMat);
      mainSphere.scale.setScalar(0.28);
      raigo.add(mainSphere);

      for (let p = 0; p < 4; p++) {
        const pa = (p / 4) * Math.PI * 2;
        const subPuff = new THREE.Mesh(this.geo.sphereLow, raigoCoreMat);
        subPuff.position.set(Math.cos(pa) * 0.16, Math.sin(pa) * 0.12, Math.sin(pa * 2) * 0.1);
        subPuff.scale.setScalar(0.15);
        raigo.add(subPuff);
      }

      const plasmaShell = new THREE.Mesh(this.geo.sphereSmooth, raigoPlasmaMat);
      plasmaShell.scale.setScalar(0.36);
      raigo.add(plasmaShell);

      for (let b = 0; b < 2; b++) {
        const bolt = new THREE.Mesh(this.geo.lightningBolt, voltBoltMat);
        bolt.scale.set(0.85, 0.72, 0.85);
        raigo.add(bolt);
        this.enelBolts.push(bolt);
      }

      this.enelRaigoSpheres.push(raigo);
      group.add(raigo);
    }

    this.enelGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 4. BOA HANCOCK (`boa_empress`) — SALOME SERPENT + MERO-MERO HEART RINGS
  // ============================================================================
  private buildBoaSalome(): void {
    const group = new THREE.Group();
    group.visible = false;

    const salomeWhiteMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xfff1f2,
        shadeColor: 0xfbcfe8,
        rimColor: 0xf472b6,
        roughness: 0.35,
      })
    );
    const spotPinkMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xdb2777,
        shadeColor: 0x831843,
        emissive: 0xbe185d,
        emissiveIntensity: 0.25,
      })
    );

    // 15 Sculpted Coiling Body Segments wrapping protectively around Hancock
    const segCount = 46; // dense overlapping beads read as one continuous serpent body
    for (let i = 0; i < segCount; i++) {
      const u = i / (segCount - 1); // 0 = tail near lower left, 1 = neck over right shoulder
      const angle = -Math.PI * 0.85 + u * Math.PI * 1.95;
      const radius = 0.84 - u * 0.12 + Math.sin(u * Math.PI) * 0.14;
      const y = 0.52 + u * 1.76;
      const bx = Math.sin(angle) * radius;
      const bz = Math.cos(angle) * radius * 0.78 - 0.12;
      const segR =
        u < 0.2
          ? 0.065 + (u / 0.2) * 0.085
          : 0.155 - (u - 0.2) * 0.035;

      const segGroup = new THREE.Mesh(this.geo.sphereSmooth, salomeWhiteMat);
      segGroup.position.set(bx, y, bz);
      segGroup.scale.setScalar(segR);
      group.add(segGroup);

      // Crimson-pink diamond spots on Salome's back
      if (i % 3 === 1 && i < segCount - 1) {
        const spot = new THREE.Mesh(this.geo.sphereLow, spotPinkMat);
        spot.position.set(0, 0.72, 0.45);
        spot.scale.set(0.46, 0.35, 0.38);
        segGroup.add(spot);
      }

      this.salomeSegments.push({
        mesh: segGroup,
        basePos: new THREE.Vector3(bx, y, bz),
        baseRadius: segR,
      });
    }

    // Salome Serpent Head + Iconic Skull Crown hovering beside Hancock's right shoulder
    const head = new THREE.Group();
    const lastSeg = this.salomeSegments[this.salomeSegments.length - 1];
    head.position.set(lastSeg.basePos.x + 0.12, lastSeg.basePos.y + 0.1, lastSeg.basePos.z + 0.22);

    const snout = new THREE.Mesh(this.geo.sphereSmooth, salomeWhiteMat);
    snout.scale.set(0.15, 0.115, 0.21);
    head.add(snout);

    // Salome's Skull Crown (pale ice-bone dome + dark sockets + curved crimson horns)
    const skullMat = this.trackMat(
      createAnimeMToonMaterial({ color: 0xe0f2fe, shadeColor: 0x94a3b8 })
    );
    const socketMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    const eyeGoldMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const tongueMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e }));

    const skullHelm = new THREE.Mesh(this.geo.sphereHemisphere, skullMat);
    skullHelm.position.set(0, 0.055, -0.01);
    skullHelm.scale.set(0.165, 0.155, 0.195);
    head.add(skullHelm);

    for (const side of [-1, 1] as const) {
      const skullSocket = new THREE.Mesh(this.geo.sphereLow, socketMat);
      skullSocket.position.set(side * 0.068, 0.105, 0.13);
      skullSocket.scale.set(0.032, 0.035, 0.016);
      head.add(skullSocket);

      const horn = new THREE.Mesh(this.geo.coneOutward, spotPinkMat);
      horn.position.set(side * 0.12, 0.12, -0.02);
      horn.rotation.z = -side * 0.65;
      horn.rotation.x = -0.3;
      horn.scale.set(0.032, 0.15, 0.032);
      head.add(horn);

      const snakeEye = new THREE.Mesh(this.geo.sphereLow, eyeGoldMat);
      snakeEye.position.set(side * 0.105, 0.025, 0.11);
      snakeEye.scale.set(0.03, 0.024, 0.02);
      head.add(snakeEye);
    }

    const tongue = new THREE.Mesh(this.geo.coneOutward, tongueMat);
    tongue.position.set(0, -0.035, 0.19);
    tongue.rotation.x = Math.PI / 2;
    tongue.scale.set(0.022, 0.13, 0.008);
    this.salomeTongue = tongue;
    head.add(tongue);

    this.salomeHeadGroup = head;
    group.add(head);

    // Floating 3D Mero-Mero Hearts (zero torus rings)
    const meroHeartMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf9a8d4,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    for (let h = 0; h < 4; h++) {
      const heart = new THREE.Mesh(this.geo.heart3D, meroHeartMat);
      heart.scale.setScalar(0.75);
      group.add(heart);
      this.boaFloatingHearts.push(heart);
    }

    this.boaGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 5. FLEET ADMIRAL SENGOKU (`sengoku_buddha`) — SUBTLE GOLDEN LIGHT MOTES (ZERO RING)
  // ============================================================================
  private buildSengokuGoldenMotes(): void {
    const group = new THREE.Group();
    group.visible = false;

    const dharmaMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    for (let m = 0; m < 6; m++) {
      const mote = new THREE.Mesh(this.geo.octaSpark, dharmaMoteMat);
      mote.scale.setScalar(0.062);
      group.add(mote);
      this.sengokuMotes.push(mote);
    }

    const sGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sGlow = new THREE.Mesh(this.geo.sphereSmooth, sGlowMat);
    sGlow.position.set(0, 2.6, 0.25);
    sGlow.scale.setScalar(1.35);
    sGlow.visible = false;
    this.sengokuGlowMesh = sGlow;
    group.add(sGlow);

    this.sengokuGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 6. BEAST EMPEROR KAIDO (`kaido`) — SWIRLING HOMURAGUMO FLAME CLOUDS
  // ============================================================================
  private buildKaidoHomuragumo(): void {
    const group = new THREE.Group();
    group.visible = false;

    const flameCloudMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0xf97316,
        shadeColor: 0x7e22ce,
        emissive: 0xdc2626,
        emissiveIntensity: 0.72,
        rimColor: 0xfef08a,
        roughness: 0.4,
      })
    );
    this.kaidoCloudMat = flameCloudMat;

    const violetSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const makeFlameCloudCluster = (scaleMult: number): THREE.Group => {
      const cl = new THREE.Group();
      const offsets: [number, number, number, number][] = [
        [0, 0, 0, 0.24],
        [-0.19, -0.02, 0.03, 0.18],
        [0.19, 0.02, -0.02, 0.18],
        [0.04, 0.11, 0, 0.16],
      ];
      for (const [ox, oy, oz, r] of offsets) {
        const m = new THREE.Mesh(this.geo.sphereSmooth, flameCloudMat);
        m.position.set(ox * scaleMult, oy * scaleMult, oz * scaleMult);
        m.scale.set(r * scaleMult * 1.2, r * scaleMult * 0.82, r * scaleMult);
        cl.add(m);
      }
      // Curled flame-cloud scroll tip
      const tip = new THREE.Mesh(this.geo.coneOutward, flameCloudMat);
      tip.position.set(0.24 * scaleMult, 0.04 * scaleMult, 0);
      tip.rotation.z = -0.85;
      tip.scale.set(0.11 * scaleMult, 0.28 * scaleMult, 0.09 * scaleMult);
      cl.add(tip);
      return cl;
    };

    // 3 Shoulder Homuragumo + 3 Foot Homuragumo
    for (let i = 0; i < 3; i++) {
      const upper = makeFlameCloudCluster(1.12);
      group.add(upper);
      this.kaidoUpperClouds.push(upper);

      const lower = makeFlameCloudCluster(0.92);
      group.add(lower);
      this.kaidoFootClouds.push(lower);
    }

    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(this.geo.octaSpark, violetSparkMat);
      sp.scale.setScalar(0.065);
      group.add(sp);
      this.kaidoRimSparks.push(sp);
    }

    this.kaidoGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 8. MAGELLAN (`magellan_venom`) — TWIN PURPLE/CRIMSON VENOM HYDRA HEADS
  // ============================================================================
  private buildMagellanVenomHydras(): void {
    const group = new THREE.Group();
    group.visible = false;

    const venomMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0x9f1239,
        shadeColor: 0x3b0764,
        emissive: 0xe11d48,
        emissiveIntensity: 0.64,
        rimColor: 0xe879f9,
        roughness: 0.22,
      })
    );
    this.magellanVenomMat = venomMat;

    const eyeToxicMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const fangMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
    const dropMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd946ef,
        transparent: true,
        opacity: 0.88,
      })
    );
    this.magellanDropMat = dropMat;

    for (const side of [-1, 1] as const) {
      const hydraPivot = new THREE.Group();
      hydraPivot.position.set(side * 0.92, 2.25, -0.15);

      const neckSegments: THREE.Mesh[] = [];
      for (let n = 0; n < 5; n++) {
        const u = n / 4;
        const seg = new THREE.Mesh(this.geo.sphereSmooth, venomMat);
        seg.position.set(
          side * u * 0.18,
          u * 0.78,
          -0.12 + u * u * 0.48
        );
        const r = 0.2 - u * 0.025;
        seg.scale.set(r, r * 1.15, r);
        hydraPivot.add(seg);
        neckSegments.push(seg);
      }

      const skull = new THREE.Group();
      skull.position.set(side * 0.2, 0.88, 0.44);

      const cranium = new THREE.Mesh(this.geo.sphereSmooth, venomMat);
      cranium.scale.set(0.22, 0.16, 0.28);
      skull.add(cranium);

      const snout = new THREE.Mesh(this.geo.sphereSmooth, venomMat);
      snout.position.set(0, 0.01, 0.2);
      snout.scale.set(0.16, 0.11, 0.2);
      skull.add(snout);

      for (const eSide of [-1, 1] as const) {
        const eye = new THREE.Mesh(this.geo.sphereLow, eyeToxicMat);
        eye.position.set(eSide * 0.145, 0.055, 0.11);
        eye.scale.set(0.046, 0.032, 0.038);
        eye.rotation.z = -eSide * 0.25;
        skull.add(eye);

        const horn = new THREE.Mesh(this.geo.coneOutward, venomMat);
        horn.position.set(eSide * 0.13, 0.1, -0.06);
        horn.rotation.x = -0.85;
        horn.rotation.z = -eSide * 0.35;
        horn.scale.set(0.055, 0.32, 0.055);
        skull.add(horn);

        const upperFang = new THREE.Mesh(this.geo.coneCentered, fangMat);
        upperFang.position.set(eSide * 0.09, -0.075, 0.28);
        upperFang.rotation.z = Math.PI;
        upperFang.scale.set(0.025, 0.075, 0.025);
        skull.add(upperFang);
      }

      const jaw = new THREE.Group();
      jaw.position.set(0, -0.06, 0.04);
      const jawMesh = new THREE.Mesh(this.geo.sphereSmooth, venomMat);
      jawMesh.position.set(0, -0.02, 0.16);
      jawMesh.scale.set(0.14, 0.075, 0.2);
      jaw.add(jawMesh);
      skull.add(jaw);
      hydraPivot.add(skull);

      // Dripping Venom Orbs
      const drops: DrippingVenomDrop[] = [];
      for (let d = 0; d < 2; d++) {
        const drop = new THREE.Mesh(this.geo.sphereLow, dropMat);
        drop.scale.set(0.045, 0.068, 0.045);
        hydraPivot.add(drop);
        drops.push({
          mesh: drop,
          phase: d * 0.5 + (side > 0 ? 0.25 : 0),
          baseX: side * 0.2 + (d === 0 ? -0.06 : 0.06),
          baseY: 0.76,
          baseZ: 0.68,
        });
      }

      group.add(hydraPivot);
      this.magellanHydras.push({
        pivot: hydraPivot,
        jaw,
        neckSegments,
        drops,
        side,
      });
    }

    this.magellanGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 9. BROOK (`brook_soul`) — ETHEREAL ICE-TEAL SOUL KING GHOST WISPS (RING-FREE)
  // ============================================================================
  private buildBrookSoulWisps(): void {
    const group = new THREE.Group();
    group.visible = false;

    const wispMat = this.trackMat(
      createAnimeMToonMaterial({
        color: 0x99f6e4,
        shadeColor: 0x0d9488,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.75,
        rimColor: 0xe0f2fe,
      })
    );
    wispMat.transparent = true;
    wispMat.opacity = 0.84;

    const ghostEyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x090d16 }));
    const crownGoldMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    const frostMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    for (let i = 0; i < 5; i++) {
      const wisp = new THREE.Group();
      const head = new THREE.Mesh(this.geo.sphereSmooth, wispMat);
      head.scale.setScalar(0.145);
      wisp.add(head);

      for (const side of [-1, 1] as const) {
        const eye = new THREE.Mesh(this.geo.sphereLow, ghostEyeMat);
        eye.position.set(side * 0.052, 0.02, 0.13);
        eye.scale.set(0.026, 0.034, 0.014);
        wisp.add(eye);
      }

      // Lead Soul King Wisp wears a mini golden Soul King crown!
      if (i === 0) {
        for (let c = 0; c < 3; c++) {
          const prong = new THREE.Mesh(this.geo.coneOutward, crownGoldMat);
          prong.position.set((c - 1) * 0.048, 0.135, 0.02);
          prong.rotation.z = (1 - c) * 0.24;
          prong.scale.set(0.025, 0.075, 0.025);
          wisp.add(prong);
        }
      }

      // Wavy tapering ectoplasm tail
      for (let t = 1; t <= 3; t++) {
        const tailBall = new THREE.Mesh(this.geo.sphereLow, wispMat);
        tailBall.position.set(0, -t * 0.085, -t * 0.095);
        tailBall.scale.setScalar(0.13 - t * 0.03);
        wisp.add(tailBall);
      }

      group.add(wisp);
      this.brookWisps.push(wisp);
    }

    for (let f = 0; f < 5; f++) {
      const crystal = new THREE.Mesh(this.geo.octaSpark, frostMat);
      crystal.scale.setScalar(0.05);
      group.add(crystal);
      this.brookFrostSparks.push(crystal);
    }

    this.brookGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // 10. MARCO (`marco_phoenix`) — CYAN-GOLD REGENERATION PHOENIX FLAME SPIRITS (RING-FREE)
  // ============================================================================
  private buildMarcoPhoenixSpirits(): void {
    const group = new THREE.Group();
    group.visible = false;

    const cyanFlameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const goldCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    for (let i = 0; i < 6; i++) {
      const spirit = new THREE.Group();

      const core = new THREE.Mesh(this.geo.sphereLow, goldCoreMat);
      core.scale.set(0.085, 0.095, 0.12);
      spirit.add(core);

      const shell = new THREE.Mesh(this.geo.sphereLow, cyanFlameMat);
      shell.scale.set(0.12, 0.13, 0.18);
      spirit.add(shell);

      const wingL = new THREE.Mesh(this.geo.coneOutward, i % 2 === 0 ? cyanFlameMat : goldCoreMat);
      wingL.scale.set(0.075, 0.34, 0.035);
      wingL.rotation.z = 1.18;
      wingL.rotation.y = -0.25;
      spirit.add(wingL);

      const wingR = new THREE.Mesh(this.geo.coneOutward, i % 2 === 0 ? cyanFlameMat : goldCoreMat);
      wingR.scale.set(0.075, 0.34, 0.035);
      wingR.rotation.z = -1.18;
      wingR.rotation.y = 0.25;
      spirit.add(wingR);

      const plume = new THREE.Mesh(this.geo.coneOutward, goldCoreMat);
      plume.rotation.x = -Math.PI / 2;
      plume.scale.set(0.065, 0.36, 0.055);
      spirit.add(plume);

      group.add(spirit);
      this.marcoSpirits.push({ group: spirit, wingL, wingR });
    }

    const mGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mGlow = new THREE.Mesh(this.geo.sphereSmooth, mGlowMat);
    mGlow.position.set(0, 2.1, 0.2);
    mGlow.scale.setScalar(1.18);
    mGlow.visible = false;
    this.marcoGlowMesh = mGlow;
    group.add(mGlow);

    this.marcoGroup = group;
    this.root.add(group);
  }

  // ============================================================================
  // STATE SYNC & 60 FPS FRAME ANIMATION
  // ============================================================================
  private computeShouldActivate(ctx: FamiliarUpdateContext): boolean {
    const cid = this.characterId as string;
    if (ctx.state === 'ko') return false;
    if (cid === 'kaido') {
      return ctx.formIndex >= 1 || ctx.isAwakened;
    }
    return ctx.formIndex >= 1 || ctx.isAwakened;
  }

  /**
   * Immediately synchronizes visibility, tier scaling, and material colors on form/awakening change
   * so clicking Form Tier 1 / Tier 2 in `Kho Tướng -> Xem 3D` or pressing `[E]` in combat updates on frame 0!
   */
  public syncState(ctx: FamiliarUpdateContext): void {
    if (this.disposed || !this.handlesCharacter) return;

    const cid = this.characterId as string;
    const isKo = ctx.state === 'ko';
    const active = !isKo && this.computeShouldActivate(ctx);
    const isOverdrive =
      active &&
      (ctx.formIndex >= 2 ||
        ctx.isAwakened ||
        ctx.state === 'skill' ||
        ctx.state === 'ultimate');
    const syncMask =
      (isKo ? 1 : 0) |
      (active ? 2 : 0) |
      (ctx.isAwakened ? 4 : 0) |
      (isOverdrive ? 8 : 0) |
      ((ctx.formIndex & 0xff) << 4);
    if (syncMask === this.lastSyncMask) return;
    this.lastSyncMask = syncMask;

    if (isKo) {
      this.root.visible = false;
      this.isCurrentlyActive = false;
      this.disableAllLights();
      return;
    }

    const wasActive = this.isCurrentlyActive;
    this.isCurrentlyActive = active;

    if (active && !wasActive) {
      // Snappy anime summon pop starting at 0.78 -> 1.0 so frame-0 screenshots already look full-scale!
      this.popScale = 0.78;
    }

    if (cid === 'bigmom_soul') {
      this.root.visible = true;
      if (this.bmBaseGlint) {
        this.bmBaseGlint.visible = !active;
      }
      if (this.bmAwakenedGroup) {
        this.bmAwakenedGroup.visible = active;
      }
      if (this.miseryGroup) {
        this.miseryGroup.visible = active;
      }
      if (this.promSolarGlowMesh) {
        this.promSolarGlowMesh.visible = false;
      }
      if (this.promSolarGlowMat) {
        this.promSolarGlowMat.opacity = 0;
      }
      const isEmperorForm = ctx.formIndex >= 1 || ctx.isAwakened;
      if (this.bmZeusGlbCap) {
        this.bmZeusGlbCap.visible = !isEmperorForm;
      }
      if (this.bmZeusCapGroup) {
        this.bmZeusCapGroup.visible = !isEmperorForm;
      }
      return;
    }

    this.root.visible = active;
    if (!active) {
      this.disableAllLights();
      return;
    }

    if (cid === 'nami_storm' && this.zeusGroup) {
      this.zeusGroup.visible = true;
    } else if (cid === 'enel_god' && this.enelGroup) {
      this.enelGroup.visible = true;
    } else if (cid === 'boa_empress' && this.boaGroup) {
      this.boaGroup.visible = true;
    } else if (cid === 'sengoku_buddha' && this.sengokuGroup) {
      this.sengokuGroup.visible = true;
      if (this.sengokuGlowMesh) {
        this.sengokuGlowMesh.visible = true;
      }
    } else if (cid === 'kaido' && this.kaidoGroup) {
      this.kaidoGroup.visible = true;
      if (this.kaidoCloudMat) {
        if (ctx.formIndex >= 3) {
          this.kaidoCloudMat.color.setHex(0xffaa00);
          this.kaidoCloudMat.emissive.setHex(0xff4500);
          this.kaidoCloudMat.emissiveIntensity = 0.95;
        } else {
          this.kaidoCloudMat.color.setHex(0xf97316);
          this.kaidoCloudMat.emissive.setHex(0xdc2626);
          this.kaidoCloudMat.emissiveIntensity = 0.72;
        }
      }
    } else if (cid === 'magellan_venom' && this.magellanGroup) {
      this.magellanGroup.visible = true;
      const isVenomDemon = ctx.formIndex >= 1;
      if (this.magellanVenomMat && this.magellanDropMat) {
        if (isVenomDemon) {
          this.magellanVenomMat.color.setHex(0x9f1239);
          this.magellanVenomMat.emissive.setHex(0xe11d48);
          this.magellanDropMat.color.setHex(0xf43f5e);
        } else {
          this.magellanVenomMat.color.setHex(0x6b21a8);
          this.magellanVenomMat.emissive.setHex(0x9333ea);
          this.magellanDropMat.color.setHex(0xc084fc);
        }
      }
    } else if (cid === 'brook_soul' && this.brookGroup) {
      this.brookGroup.visible = true;
    } else if (cid === 'marco_phoenix' && this.marcoGroup) {
      this.marcoGroup.visible = true;
      if (this.marcoGlowMesh) {
        this.marcoGlowMesh.visible = true;
      }
    }
  }

  private disableAllLights(): void {
    if (this.promSolarGlowMesh) {
      this.promSolarGlowMesh.visible = false;
    }
    if (this.sengokuGlowMesh) {
      this.sengokuGlowMesh.visible = false;
    }
    if (this.marcoGlowMesh) {
      this.marcoGlowMesh.visible = false;
    }
  }

  private randomizeBoltList(bolts: THREE.Mesh[], radiusSpread: number, minLen: number, maxLen: number): void {
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      b.visible = Math.random() < 0.82;
      if (!b.visible) continue;
      const ang = (i / Math.max(1, bolts.length)) * Math.PI * 2 + (Math.random() - 0.5) * 1.2;
      b.position.x = Math.cos(ang) * radiusSpread;
      b.position.z = Math.sin(ang) * radiusSpread;
      b.rotation.set(
        (Math.random() - 0.5) * 0.9,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 0.95
      );
      const len = minLen + Math.random() * (maxLen - minLen);
      b.scale.set(0.9 + Math.random() * 0.35, len, 0.9 + Math.random() * 0.35);
    }
  }

  /**
   * Animates all active 3D familiars, corona spikes, cumulus puffs, and crackling lightning bolts every frame.
   */
  public update(dt: number, elapsed: number, ctx: FamiliarUpdateContext): void {
    if (this.disposed || !this.handlesCharacter) return;

    // Inverse parent-scale compensation so 1.0 unit inside `this.root` is ALWAYS 1.0 world meter
    const parent = this.root.parent;
    if (
      parent &&
      (Math.abs(parent.scale.x - 1) > 0.001 ||
        Math.abs(parent.scale.y - 1) > 0.001 ||
        Math.abs(parent.scale.z - 1) > 0.001)
    ) {
      this.root.scale.set(
        1 / Math.max(0.01, parent.scale.x),
        1 / Math.max(0.01, parent.scale.y),
        1 / Math.max(0.01, parent.scale.z)
      );
    } else {
      this.root.scale.set(1, 1, 1);
    }

    this.syncState(ctx);
    if (!this.root.visible) return;

    this.popScale = THREE.MathUtils.damp(this.popScale, 1.0, 14, dt);
    const isAttacking =
      ctx.state === 'attack' ||
      ctx.state === 'skill' ||
      ctx.state === 'ultimate' ||
      ctx.state === 'transform';
    const exciteMult = isAttacking ? 2.35 : 1.0;

    this.lightningTimer += dt * exciteMult;
    const stepLightning = this.lightningTimer >= 0.058;
    if (stepLightning) {
      this.lightningTimer = 0;
    }

    const cid = this.characterId as string;
    const hScale = 1 + (Math.max(1, ctx.formScale) - 1) * 0.78;

    // 1. BIG MOM (`bigmom_soul`) — 5.65m Yonko Stature (Prometheus + Anime Zeus + Cognac Soul Wisps)
    if (cid === 'bigmom_soul') {
      // Scale position anchor cleanly with `ctx.formScale` while keeping exact 5.65m Yonko shoulder/head proportions!
      const bmPosScale = 1 + (Math.max(1, ctx.formScale) - 1) * 0.62;
      const snapInstant = dt <= 0.0001;

      if (this.bmBaseGlint && this.bmBaseGlint.visible) {
        this.bmBaseGlint.position.set(
          (0.44 + Math.sin(elapsed * 2.4) * 0.08) * bmPosScale,
          (4.78 + Math.sin(elapsed * 3.6) * 0.07) * bmPosScale,
          0.34
        );
        this.bmBaseGlint.rotation.z = elapsed * 1.8;
        const glintPulse = 0.88 + Math.sin(elapsed * 5.2) * 0.22;
        this.bmBaseGlint.scale.setScalar(glintPulse);
      }

      if (this.bmAwakenedGroup && this.bmAwakenedGroup.visible) {
        const isAwakenedForm = ctx.formIndex >= 1 || ctx.isAwakened;
        const isTierBoosted = ctx.formIndex >= 2 || ctx.isAwakened;
        const skillName = ctx.activeSkillName;
        const skillType = ctx.activeSkillType;

        const isMaserSkill =
          ctx.state === 'ultimate' ||
          Boolean(ctx.activeSkillBurn && ctx.activeSkillLightning) ||
          (skillName ? RE_BM_MASER_SKILL.test(skillName) : false) ||
          (skillType ? RE_BM_MASER_SKILL.test(skillType) : false);
        const isPromSkill =
          Boolean(ctx.activeSkillBurn && !ctx.activeSkillLightning) ||
          (skillName ? RE_BM_PROM_SKILL.test(skillName) : false) ||
          (skillType ? RE_BM_PROM_SKILL.test(skillType) : false);
        const isZeusSkill =
          Boolean(ctx.activeSkillLightning && !ctx.activeSkillBurn) ||
          (skillName ? RE_BM_ZEUS_SKILL.test(skillName) : false) ||
          (skillType ? RE_BM_ZEUS_SKILL.test(skillType) : false);
        const isSwordSkill =
          ctx.state === 'attack' ||
          (skillName ? RE_BM_SWORD_SKILL.test(skillName) : false) ||
          (skillType ? RE_BM_SWORD_SKILL.test(skillType) : false);

        let mode: BigMomSkillMode = 'idle';
        if (ctx.state === 'dash' || ctx.state === 'jump' || ctx.state === 'charge_heavy') {
          mode = 'zeus_mount';
        } else if (isMaserSkill) {
          mode = 'triple_homie_maser';
        } else if (isPromSkill) {
          mode = 'prometheus_fire';
        } else if (isZeusSkill) {
          mode = 'zeus_thunder';
        } else if (isSwordSkill || ctx.state === 'skill') {
          mode = 'napoleon_sword';
        }

        const maserProg =
          mode === 'triple_homie_maser'
            ? THREE.MathUtils.clamp(
                (ctx.activeSkillElapsed ?? 0) / Math.max(0.4, ctx.activeSkillDuration ?? 1.2),
                0,
                1
              )
            : 0;
        const isMaserLunge = mode === 'triple_homie_maser' && maserProg >= 0.34 && maserProg < 0.82;
        const isZeusMountMode = mode === 'zeus_mount';
        const isFireActive =
          mode === 'triple_homie_maser' ||
          mode === 'prometheus_fire' ||
          mode === 'napoleon_sword' ||
          isAttacking;
        const isFireIntense =
          mode === 'prometheus_fire' ||
          (mode === 'triple_homie_maser' && maserProg < 0.82);
        const isStormPeak = mode === 'zeus_thunder' || isMaserLunge;
        const isStormActive = isAwakenedForm || mode !== 'idle' || isAttacking;

        const fig8X = Math.sin(elapsed * 1.95) * 0.16;
        const fig8Y = Math.sin(elapsed * 3.9) * 0.18;
        const idlePromX = (1.76 + fig8X) * bmPosScale;
        const idlePromY = (4.32 + fig8Y) * bmPosScale;
        const idlePromZ = 0.24 + Math.cos(elapsed * 1.95) * 0.14;
        const idlePromScale = isTierBoosted ? 1.12 : 1.0;

        const bobY = Math.sin(elapsed * 2.5 + 1.1) * 0.15;
        const swayX = Math.cos(elapsed * 1.65) * 0.14;
        const idleZeusX = (-1.78 + swayX) * bmPosScale;
        const idleZeusY = (4.18 + bobY) * bmPosScale;
        const idleZeusZ = 0.24 + Math.sin(elapsed * 1.65) * 0.14;

        // --- 🔥 PROMETHEUS: Heavenly Sun Homie ---
        if (this.prometheusGroup) {
          let targetPromX = idlePromX;
          let targetPromY = idlePromY;
          let targetPromZ = idlePromZ;
          let targetPromScale = idlePromScale;

          if (mode === 'zeus_mount') {
            targetPromX = (1.76 + fig8X * 0.7) * bmPosScale;
            targetPromY = (4.55 + fig8Y * 0.7) * bmPosScale;
            targetPromZ = 0.42;
            targetPromScale = 1.18;
          } else if (mode === 'triple_homie_maser') {
            if (maserProg < 0.34) {
              const swirlAng = elapsed * 10.5;
              targetPromX = (0.76 + Math.cos(swirlAng) * 0.22) * bmPosScale;
              targetPromY = (3.55 + Math.sin(swirlAng) * 0.22) * bmPosScale;
              targetPromZ = 2.35;
              targetPromScale = 1.65;
            } else if (maserProg < 0.82) {
              targetPromX = 1.15 * bmPosScale;
              targetPromY = 3.55 * bmPosScale;
              targetPromZ = 4.1;
              targetPromScale = 2.1;
            } else {
              const backT = (maserProg - 0.82) / 0.18;
              const smoothT = backT * backT * (3 - 2 * backT);
              targetPromX = THREE.MathUtils.lerp(1.15 * bmPosScale, idlePromX, smoothT);
              targetPromY =
                THREE.MathUtils.lerp(3.55 * bmPosScale, idlePromY, smoothT) +
                Math.sin(smoothT * Math.PI) * 0.45;
              targetPromZ = THREE.MathUtils.lerp(4.1, idlePromZ, smoothT);
              targetPromScale = THREE.MathUtils.lerp(2.1, idlePromScale, smoothT);
            }
          } else if (mode === 'prometheus_fire') {
            targetPromX = 0.55 * bmPosScale;
            targetPromY = 3.45 * bmPosScale;
            targetPromZ = 3.85;
            targetPromScale = 2.05;
          } else if (mode === 'zeus_thunder') {
            targetPromX = (1.68 + fig8X * 0.6) * bmPosScale;
            targetPromY = (4.26 + fig8Y * 0.6) * bmPosScale;
            targetPromZ = 0.55;
            targetPromScale = 1.2;
          } else if (mode === 'napoleon_sword') {
            targetPromX = 1.15 * bmPosScale;
            targetPromY = 3.35 * bmPosScale;
            targetPromZ = 1.65;
            targetPromScale = 1.55;
          }

          targetPromScale *= this.popScale;

          if (snapInstant) {
            this.promPosCurrent.set(targetPromX, targetPromY, targetPromZ);
            this.promScaleCurrent = targetPromScale;
          } else {
            const promLambda = mode === 'idle' ? 16 : 20;
            this.promPosCurrent.x = THREE.MathUtils.damp(
              this.promPosCurrent.x,
              targetPromX,
              promLambda,
              dt
            );
            this.promPosCurrent.y = THREE.MathUtils.damp(
              this.promPosCurrent.y,
              targetPromY,
              promLambda,
              dt
            );
            this.promPosCurrent.z = THREE.MathUtils.damp(
              this.promPosCurrent.z,
              targetPromZ,
              promLambda,
              dt
            );
            this.promScaleCurrent = THREE.MathUtils.damp(
              this.promScaleCurrent,
              targetPromScale,
              16,
              dt
            );
          }

          this.prometheusGroup.position.copy(this.promPosCurrent);
          this.prometheusGroup.scale.setScalar(this.promScaleCurrent);
          this.prometheusGroup.rotation.z = Math.sin(elapsed * 2.6) * 0.08;
          this.prometheusGroup.rotation.x = isFireActive ? 0.16 : 0;

          const promSpinMult = isFireIntense ? 3.2 : isFireActive ? 2.25 : 1.0;

          // Sculpted `prometheus_anime.glb` 60 FPS counter-rotating & pulsing solar flame coronas!
          if (this.promGlbCoronaOuter) {
            this.promGlbCoronaOuter.rotation.z += dt * 1.95 * promSpinMult;
            this.promGlbCoronaOuter.rotation.y = Math.sin(elapsed * 2.9) * 0.11;
            const outerPulse =
              1.0 + Math.sin(elapsed * 11.5) * (isFireIntense ? 0.12 : isFireActive ? 0.088 : 0.042);
            this.promGlbCoronaOuter.scale.setScalar(outerPulse);
          }
          if (this.promGlbCoronaInner) {
            this.promGlbCoronaInner.rotation.z -= dt * 2.85 * promSpinMult;
            this.promGlbCoronaInner.rotation.x = Math.cos(elapsed * 3.6) * 0.09;
            const innerPulse =
              1.0 + Math.cos(elapsed * 14.2) * (isFireIntense ? 0.135 : isFireActive ? 0.105 : 0.05);
            this.promGlbCoronaInner.scale.setScalar(innerPulse);
          }
          const targetPromEm = isFireIntense
            ? 1.55 + Math.sin(elapsed * 16.0) * 0.06
            : isFireActive
              ? 1.28
              : 0.95;
          if (this.promGlbFireMats.length > 0) {
            for (let m = 0; m < this.promGlbFireMats.length; m++) {
              const fMat = this.promGlbFireMats[m];
              fMat.emissiveIntensity = snapInstant
                ? targetPromEm
                : THREE.MathUtils.damp(fMat.emissiveIntensity, targetPromEm, 14, dt);
            }
          } else if (this.promGlbCoreMat) {
            this.promGlbCoreMat.emissiveIntensity = snapInstant
              ? targetPromEm
              : THREE.MathUtils.damp(this.promGlbCoreMat.emissiveIntensity, targetPromEm, 14, dt);
          }

          if (this.promAuraOuterRing) {
            this.promAuraOuterRing.rotation.z -= dt * 1.85 * promSpinMult;
          }
          if (this.promAuraInnerRing) {
            this.promAuraInnerRing.rotation.z += dt * 2.65 * promSpinMult;
          }
          const auraFireBoost = isFireIntense ? 1.28 : isFireActive ? 1.14 : 1.0;
          for (let i = 0; i < this.promAuraTongues.length; i++) {
            const tInfo = this.promAuraTongues[i];
            const wave = Math.sin(elapsed * (tInfo.isOuter ? 12.5 : 15.5) + tInfo.phase);
            tInfo.mesh.scale.y = tInfo.baseLen * auraFireBoost * (0.84 + 0.32 * wave);
            tInfo.mesh.rotation.z = tInfo.baseRotZ + wave * 0.16;
          }
          for (let s = 0; s < this.promEmberSparks.length; s++) {
            const spark = this.promEmberSparks[s];
            const cycle = (elapsed * (isFireIntense ? 1.75 : isFireActive ? 1.3 : 0.95) + s / 6) % 1;
            const ang = elapsed * 3.8 + (s / 6) * Math.PI * 2 + cycle * 2.4;
            const rad = 0.62 - cycle * 0.22;
            spark.position.set(
              Math.cos(ang) * rad,
              -0.32 + cycle * 1.45,
              Math.sin(ang) * rad * 0.7
            );
            const sScale = Math.max(
              0.015,
              Math.sin(cycle * Math.PI) * (isFireIntense ? 0.085 : 0.058)
            );
            spark.scale.set(sScale * 0.8, sScale * 1.5, sScale * 0.8);
            spark.rotation.y = elapsed * 7.5 + s;
          }

          if (this.promFlareRingA) {
            this.promFlareRingA.rotation.z += dt * 2.2 * promSpinMult;
          }
          if (this.promFlareRingB) {
            this.promFlareRingB.rotation.z -= dt * 3.1 * promSpinMult;
          }
          if (this.promFlareCrown) {
            this.promFlareCrown.rotation.y += dt * 1.8 * promSpinMult;
          }
          if (this.promCoronaHalo) {
            const haloPulse = 0.74 + Math.sin(elapsed * 12.5) * 0.055;
            this.promCoronaHalo.scale.setScalar(haloPulse);
          }

          for (let i = 0; i < this.promTongues.length; i++) {
            const tInfo = this.promTongues[i];
            const wave = Math.sin(elapsed * 13.5 + tInfo.phase);
            tInfo.mesh.scale.y = tInfo.baseLen * (0.86 + 0.3 * wave);
            tInfo.mesh.rotation.z = tInfo.baseRotZ + wave * 0.14;
          }

          // Spit dynamic solar flare jets forward during Attack / Fire / Combined Skills!
          for (let f = 0; f < this.promFlareBursts.length; f++) {
            const burst = this.promFlareBursts[f];
            burst.visible = isFireActive;
            if (!isFireActive) continue;
            const prog = (elapsed * (isFireIntense ? 4.8 : 3.8) + f / 6) % 1;
            const bAng = (f / 6) * Math.PI * 2 + elapsed * 4.5;
            const spread = 0.22 + prog * (isFireIntense ? 0.62 : 0.52);
            burst.position.set(
              Math.cos(bAng) * spread,
              Math.sin(bAng) * spread * 0.75,
              0.42 + prog * (isFireIntense ? 1.45 : 1.15)
            );
            burst.rotation.set(Math.PI * 0.44, 0, bAng);
            const bScale = Math.max(0.05, (1 - prog * 0.72) * (isFireIntense ? 0.42 : 0.34));
            burst.scale.set(bScale * 0.7, bScale * 1.3, bScale * 0.7);
          }

          if (this.promSolarGlowMesh) {
            this.promSolarGlowMesh.visible = false;
          }
        }

        // --- ⚡ ZEUS / HERA: Emperor Storm Cloud (`zeus_mount`, `triple_homie_maser`, `zeus_thunder`, `napoleon_sword`, `prometheus_fire`) ---
        if (this.bmZeusGroup) {
          let targetZeusX = idleZeusX;
          let targetZeusY = idleZeusY;
          let targetZeusZ = idleZeusZ;
          let targetScaleX = 1.0;
          let targetScaleY = 1.0;
          let targetScaleZ = 1.0;

          if (isZeusMountMode) {
            // Flying Emperor Thundercloud Mount right underneath Big Mom's feet (`0, 0.36, 0.06`, wide surf cloud `1.45x`)!
            targetZeusX = 0;
            targetZeusY = 0.36 + Math.sin(elapsed * 9.0) * 0.03;
            targetZeusZ = 0.06;
            targetScaleX = 1.45;
            targetScaleY = 1.18;
            targetScaleZ = 1.45;
          } else if (mode === 'triple_homie_maser') {
            if (maserProg < 0.34) {
              const swirlAng = elapsed * 10.5;
              targetZeusX = (-0.76 - Math.cos(swirlAng) * 0.22) * bmPosScale;
              targetZeusY = (3.55 - Math.sin(swirlAng) * 0.22) * bmPosScale;
              targetZeusZ = 2.35;
              targetScaleX = 1.65;
              targetScaleY = 1.65;
              targetScaleZ = 1.65;
            } else if (maserProg < 0.82) {
              targetZeusX = -1.15 * bmPosScale;
              targetZeusY = 3.55 * bmPosScale;
              targetZeusZ = 4.1;
              targetScaleX = 2.1;
              targetScaleY = 2.1;
              targetScaleZ = 2.1;
            } else {
              const backT = (maserProg - 0.82) / 0.18;
              const smoothT = backT * backT * (3 - 2 * backT);
              targetZeusX = THREE.MathUtils.lerp(-1.15 * bmPosScale, idleZeusX, smoothT);
              targetZeusY =
                THREE.MathUtils.lerp(3.55 * bmPosScale, idleZeusY, smoothT) +
                Math.sin(smoothT * Math.PI) * 0.45;
              targetZeusZ = THREE.MathUtils.lerp(4.1, idleZeusZ, smoothT);
              const sBack = THREE.MathUtils.lerp(2.1, 1.0, smoothT);
              targetScaleX = sBack;
              targetScaleY = sBack;
              targetScaleZ = sBack;
            }
          } else if (mode === 'zeus_thunder') {
            targetZeusX = 0;
            targetZeusY = 5.55 * bmPosScale;
            targetZeusZ = 2.65;
            targetScaleX = 2.0;
            targetScaleY = 2.0;
            targetScaleZ = 2.0;
          } else if (mode === 'napoleon_sword') {
            targetZeusX = -1.25 * bmPosScale;
            targetZeusY = 4.05 * bmPosScale;
            targetZeusZ = 1.15;
            targetScaleX = 1.35;
            targetScaleY = 1.35;
            targetScaleZ = 1.35;
          } else if (mode === 'prometheus_fire') {
            targetZeusX = (-1.62 + swayX * 0.6) * bmPosScale;
            targetZeusY = (4.24 + bobY * 0.6) * bmPosScale;
            targetZeusZ = 0.65;
            targetScaleX = 1.18;
            targetScaleY = 1.18;
            targetScaleZ = 1.18;
          }

          targetScaleX *= this.popScale;
          targetScaleY *= this.popScale;
          targetScaleZ *= this.popScale;

          if (snapInstant) {
            this.bmZeusPosCurrent.set(targetZeusX, targetZeusY, targetZeusZ);
            this.bmZeusScaleVec.set(targetScaleX, targetScaleY, targetScaleZ);
          } else {
            const posLambda = isZeusMountMode ? 22 : mode === 'idle' ? 16 : 20;
            this.bmZeusPosCurrent.x = THREE.MathUtils.damp(
              this.bmZeusPosCurrent.x,
              targetZeusX,
              posLambda,
              dt
            );
            this.bmZeusPosCurrent.y = THREE.MathUtils.damp(
              this.bmZeusPosCurrent.y,
              targetZeusY,
              posLambda,
              dt
            );
            this.bmZeusPosCurrent.z = THREE.MathUtils.damp(
              this.bmZeusPosCurrent.z,
              targetZeusZ,
              posLambda,
              dt
            );
            this.bmZeusScaleVec.x = THREE.MathUtils.damp(
              this.bmZeusScaleVec.x,
              targetScaleX,
              16,
              dt
            );
            this.bmZeusScaleVec.y = THREE.MathUtils.damp(
              this.bmZeusScaleVec.y,
              targetScaleY,
              16,
              dt
            );
            this.bmZeusScaleVec.z = THREE.MathUtils.damp(
              this.bmZeusScaleVec.z,
              targetScaleZ,
              16,
              dt
            );
          }

          this.bmZeusGroup.position.copy(this.bmZeusPosCurrent);
          this.bmZeusGroup.scale.copy(this.bmZeusScaleVec);
          this.bmZeusGroup.rotation.z = isZeusMountMode
            ? Math.sin(elapsed * 6.0) * 0.03
            : Math.sin(elapsed * 2.0) * 0.06;

          // Pillowy cumulus breathing + Form-accurate Base cap vs Awakened Emperor Storm transformation!
          if (this.bmZeusGlbRoot) {
            const puffBreath = Math.sin(elapsed * 4.2) * 0.032;
            this.bmZeusGlbRoot.scale.set(
              1 + puffBreath,
              1 - puffBreath * 0.72,
              1 + puffBreath * 0.85
            );
          }
          if (this.bmZeusGlbCap) {
            this.bmZeusGlbCap.visible = !isAwakenedForm;
            if (!isAwakenedForm) {
              this.bmZeusGlbCap.position.set(
                this.bmZeusGlbCapRestPos.x + (isZeusMountMode ? 0.34 : 0),
                this.bmZeusGlbCapRestPos.y + (isZeusMountMode ? -0.11 : 0),
                this.bmZeusGlbCapRestPos.z + (isZeusMountMode ? 0.22 : 0)
              );
              this.bmZeusGlbCap.rotation.z =
                this.bmZeusGlbCapRestRotZ + Math.sin(elapsed * 4.4) * 0.045;
            }
          }

          const cloudTargetCol = isAwakenedForm
            ? isStormPeak || mode === 'triple_homie_maser'
              ? BM_ZEUS_EMPEROR_SURGE_COL
              : BM_ZEUS_EMPEROR_IDLE_COL
            : isStormActive
              ? BM_ZEUS_EMPEROR_SURGE_COL
              : ZEUS_CLOUD_CREAMY_WHITE;
          const cloudTargetEmCol = isAwakenedForm
            ? isStormPeak || mode !== 'idle'
              ? BM_ZEUS_EMPEROR_SURGE_EM
              : BM_ZEUS_EMPEROR_IDLE_EM
            : isStormActive
              ? BM_ZEUS_EMPEROR_IDLE_EM
              : ZEUS_CLOUD_CREAMY_EMISSIVE;
          const cloudTargetEmInt = isAwakenedForm
            ? isStormPeak
              ? 1.25
              : mode !== 'idle' || isAttacking
                ? 0.98
                : 0.72
            : isStormActive
              ? 0.88
              : 0.34;
          const cLerp =
            snapInstant || (!isAwakenedForm && isStormActive)
              ? 1.0
              : 1.0 - Math.exp(-14.0 * dt);

          if (this.bmZeusCloudMat) {
            this.bmZeusCloudMat.color.lerp(cloudTargetCol, cLerp);
            this.bmZeusCloudMat.emissive.lerp(cloudTargetEmCol, cLerp);
            this.bmZeusCloudMat.emissiveIntensity =
              cLerp >= 1.0
                ? cloudTargetEmInt
                : THREE.MathUtils.damp(
                    this.bmZeusCloudMat.emissiveIntensity,
                    cloudTargetEmInt,
                    14,
                    dt
                  );
          }
          if (this.bmZeusProceduralMat) {
            this.bmZeusProceduralMat.color.lerp(cloudTargetCol, cLerp);
            this.bmZeusProceduralMat.emissive.lerp(cloudTargetEmCol, cLerp);
            this.bmZeusProceduralMat.emissiveIntensity =
              cLerp >= 1.0
                ? cloudTargetEmInt
                : THREE.MathUtils.damp(
                    this.bmZeusProceduralMat.emissiveIntensity,
                    cloudTargetEmInt,
                    14,
                    dt
                  );
          }

          if (this.bmStormWispGroup) {
            this.bmStormWispGroup.visible = isStormActive;
            if (isStormActive) {
              const wispSpin = elapsed * (isStormPeak ? 2.4 : 1.35);
              for (let w = 0; w < this.bmStormWisps.length; w++) {
                const wInfo = this.bmStormWisps[w];
                const wave = Math.sin(elapsed * 4.8 + wInfo.phase);
                const pulse = 1.0 + wave * (isStormPeak ? 0.22 : 0.14);
                wInfo.mesh.position.set(
                  wInfo.basePos.x + Math.cos(wispSpin + wInfo.phase) * 0.08,
                  wInfo.basePos.y + Math.sin(elapsed * 3.6 + wInfo.phase) * 0.07,
                  wInfo.basePos.z + Math.sin(wispSpin + wInfo.phase) * 0.06
                );
                wInfo.mesh.scale.set(
                  wInfo.baseScale.x * pulse,
                  wInfo.baseScale.y * pulse,
                  wInfo.baseScale.z * pulse
                );
              }
            }
          }

          for (let e = 0; e < this.bmZeusStormEyes.length; e++) {
            const sEye = this.bmZeusStormEyes[e];
            sEye.visible = isStormActive;
            if (isStormActive) {
              const eyePulse = 1.0 + Math.sin(elapsed * 18.0 + e) * 0.16;
              sEye.scale.set(0.056 * eyePulse, 0.036 * eyePulse, 0.018);
            }
          }

          if (this.bmZeusStormGrin) {
            this.bmZeusStormGrin.visible = isStormActive;
            if (isStormActive) {
              const grinPulse = 1.0 + Math.sin(elapsed * 16.0) * 0.08;
              this.bmZeusStormGrin.scale.set(grinPulse, grinPulse, 1.0);
            }
          }

          if (this.bmZeusCapGroup) {
            this.bmZeusCapGroup.visible = !isAwakenedForm;
            if (!isAwakenedForm) {
              this.bmZeusCapGroup.position.set(
                isZeusMountMode ? 0.36 : 0.03,
                isZeusMountMode ? 0.22 : 0.34,
                isZeusMountMode ? 0.24 : 0.04
              );
              this.bmZeusCapGroup.rotation.z = -0.13 + Math.sin(elapsed * 4.4) * 0.05;
            }
          }

          // Billowing 14-lobe placeholder cloud breathing (0 ops once GLB swaps in)
          for (let i = 0; i < this.bmZeusPuffs.length; i++) {
            const breath = 1 + Math.sin(elapsed * 4.5 + i * 0.78) * 0.058;
            const baseSpec =
              BM_ZEUS_PUFF_BASE_SCALES[Math.min(i, BM_ZEUS_PUFF_BASE_SCALES.length - 1)];
            this.bmZeusPuffs[i].scale.set(
              baseSpec[0] * breath,
              baseSpec[1] * breath,
              baseSpec[2] * breath
            );
          }

          if (stepLightning) {
            const boltSpread = isZeusMountMode ? 0.58 : isStormPeak ? 0.62 : 0.48;
            const minBolt = isStormPeak ? 1.25 : isStormActive ? 0.72 : 0.46;
            const maxBolt = isStormPeak ? 2.05 : isZeusMountMode ? 0.92 : 1.32;
            this.randomizeBoltList(this.bmZeusBolts, boltSpread, minBolt, maxBolt);
            if (isStormPeak) {
              // All 10 lightning bolts firing strongly forward & downward during Thunder / Maser Surge!
              for (let b = 0; b < this.bmZeusBolts.length; b++) {
                const bolt = this.bmZeusBolts[b];
                bolt.visible = true;
                bolt.position.y = -0.14;
                bolt.rotation.x = 0.18 + (Math.random() - 0.5) * 0.36;
                bolt.rotation.z = (Math.random() - 0.5) * 0.42;
                const len = 1.28 + Math.random() * 0.82;
                bolt.scale.set(1.12 + Math.random() * 0.28, len, 1.12 + Math.random() * 0.28);
              }
            } else if (isStormActive) {
              // Keep 6–10 active crackling lightning arcs in Awakened Storm Form!
              for (let b = 0; b < this.bmZeusBolts.length; b++) {
                if (b < 6) {
                  this.bmZeusBolts[b].visible = true;
                }
              }
            } else {
              // Keep fluffy white idle Zeus clean with occasional playful static arcs on 2 bolts!
              for (let b = 2; b < this.bmZeusBolts.length; b++) {
                this.bmZeusBolts[b].visible = false;
              }
            }
            if (this.bmZeusStormCoreMat) {
              this.bmZeusStormCoreMat.opacity = isStormActive
                ? (isStormPeak ? 0.52 : 0.28) + Math.random() * 0.36
                : 0.0;
            }
          }

          for (let s = 0; s < this.bmZeusSparks.length; s++) {
            const ang = elapsed * 5.6 + (s / 4) * Math.PI * 2;
            const spk = this.bmZeusSparks[s];
            spk.visible = isStormActive || s < 2;
            spk.position.set(
              Math.cos(ang) * 0.66,
              Math.sin(elapsed * 7.5 + s) * 0.22,
              Math.sin(ang) * 0.5
            );
            spk.rotation.y = elapsed * 8.5;
          }
        }

        // --- 🗡️ COGNAC NAPOLEON BLADE GLEAM & SOVEREIGN SOUL WISPS ---
        if (this.bmCognacGleam) {
          this.bmCognacGleam.position.set(
            (-1.08 + Math.sin(elapsed * 3.2) * 0.08) * bmPosScale,
            (3.18 + Math.cos(elapsed * 4.1) * 0.1) * bmPosScale,
            1.08 + (isAttacking || mode !== 'idle' ? 0.35 : 0)
          );
          this.bmCognacGleam.rotation.z = elapsed * 3.4;
          const cPulse = (isAttacking || mode !== 'idle' ? 1.45 : 0.95) + Math.sin(elapsed * 9.5) * 0.22;
          this.bmCognacGleam.scale.setScalar(cPulse * this.popScale);
        }

        if (this.miseryGroup && this.miseryGroup.visible) {
          const wispCount = this.miseryWisps.length;
          for (let w = 0; w < wispCount; w++) {
            const wisp = this.miseryWisps[w];
            const ang = elapsed * 2.85 + (w / Math.max(1, wispCount)) * Math.PI * 2;
            const wy = (2.35 + ((elapsed * 1.45 + w * 0.75) % 2.25)) * bmPosScale;
            const wr = (1.62 - ((wy / bmPosScale - 2.35) * 0.16)) * bmPosScale;
            wisp.position.set(Math.cos(ang) * wr, wy, Math.sin(ang) * wr);
            wisp.rotation.y = -ang;
          }
        }
      }
      return;
    }

    // 2. NAMI (`nami_storm`) — ZEUS
    if (cid === 'nami_storm' && this.zeusGroup) {
      this.zeusGroup.position.set(
        0.95 + Math.cos(elapsed * 2.1) * 0.1,
        2.02 + Math.sin(elapsed * 3.1) * 0.13,
        0.2 + Math.sin(elapsed * 1.7) * 0.1 + (isAttacking ? 0.28 : 0)
      );
      this.zeusGroup.scale.setScalar(this.popScale);
      this.zeusGroup.rotation.z = Math.sin(elapsed * 2.6) * 0.07;
      if (this.namiZeusGlbRoot) {
        const nBreath = Math.sin(elapsed * 4.4) * 0.02;
        this.namiZeusGlbRoot.scale.set(
          0.64 + nBreath,
          0.64 - nBreath * 0.7,
          0.64 + nBreath * 0.85
        );
      }
      if (this.namiZeusGlbCap) {
        this.namiZeusGlbCap.rotation.z =
          this.namiZeusGlbCapRestRotZ + Math.sin(elapsed * 4.5) * 0.045;
      }
      if (this.namiZeusCloudMat) {
        const nCol = isAttacking ? ZEUS_CLOUD_STORM_ATTACK : ZEUS_CLOUD_CREAMY_WHITE;
        const nEm = isAttacking ? ZEUS_CLOUD_STORM_EMISSIVE : ZEUS_CLOUD_CREAMY_EMISSIVE;
        const nLerp = 1.0 - Math.exp(-14.0 * dt);
        this.namiZeusCloudMat.color.lerp(nCol, nLerp);
        this.namiZeusCloudMat.emissive.lerp(nEm, nLerp);
        this.namiZeusCloudMat.emissiveIntensity = THREE.MathUtils.damp(
          this.namiZeusCloudMat.emissiveIntensity,
          isAttacking ? 0.68 : 0.34,
          14,
          dt
        );
      }
      if (this.zeusCapGroup) {
        this.zeusCapGroup.rotation.z = -0.14 + Math.sin(elapsed * 4.5) * 0.05;
      }
      if (stepLightning) {
        this.randomizeBoltList(this.zeusBolts, 0.24, 0.48, isAttacking ? 0.95 : 0.68);
        if (!isAttacking && this.zeusBolts.length > 1) {
          this.zeusBolts[1].visible = false;
        }
      }
      return;
    }

    // 3. GOD ENEL (`enel_god`) — FLOATING RAIGO STORM CLOUDS & SPARKS
    if (cid === 'enel_god' && this.enelGroup) {
      const isAmaru = ctx.formIndex >= 2;
      const eScale = (isAmaru ? 1.28 : 1.0) * this.popScale;
      for (let i = 0; i < this.enelRaigoSpheres.length; i++) {
        const side = i === 0 ? -1 : 1;
        const raigo = this.enelRaigoSpheres[i];
        const orbit = elapsed * 2.2 + i * Math.PI;
        raigo.position.set(
          side * 1.12 * hScale + Math.cos(orbit) * 0.14,
          (2.55 + Math.sin(elapsed * 3.2 + i * 1.7) * 0.18) * hScale,
          0.12 + Math.sin(orbit) * 0.18
        );
        raigo.scale.setScalar(eScale);
        raigo.rotation.y = elapsed * 1.8 * side;
      }
      if (stepLightning) {
        this.randomizeBoltList(this.enelBolts, 0.24, 0.55, isAmaru ? 1.15 : 0.82);
      }
      return;
    }

    // 4. BOA HANCOCK (`boa_empress`) — SALOME SERPENT & FLOATING MERO HEARTS
    if (cid === 'boa_empress' && this.boaGroup) {
      this.boaGroup.scale.setScalar(this.popScale);
      for (let i = 0; i < this.salomeSegments.length; i++) {
        const seg = this.salomeSegments[i];
        const wave = Math.sin(elapsed * 3.4 - i * 0.14) * 0.045;
        const bob = Math.cos(elapsed * 2.6 - i * 0.1) * 0.035;
        seg.mesh.position.set(
          seg.basePos.x + wave,
          seg.basePos.y + bob,
          seg.basePos.z + wave * 0.5
        );
      }
      if (this.salomeHeadGroup) {
        const last = this.salomeSegments[this.salomeSegments.length - 1];
        this.salomeHeadGroup.position.set(
          last.mesh.position.x + 0.12,
          last.mesh.position.y + 0.1 + Math.sin(elapsed * 3.4) * 0.03,
          last.mesh.position.z + 0.22 + (isAttacking ? 0.16 : 0)
        );
        this.salomeHeadGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.16;
      }
      if (this.salomeTongue) {
        const flick = Math.max(0, Math.sin(elapsed * 9.5));
        this.salomeTongue.scale.y = 0.04 + flick * 0.11;
      }
      for (let h = 0; h < this.boaFloatingHearts.length; h++) {
        const heart = this.boaFloatingHearts[h];
        const ang = elapsed * 1.9 + (h / 4) * Math.PI * 2;
        const hy = 1.05 + ((elapsed * 0.65 + h * 0.45) % 1.85);
        heart.position.set(Math.cos(ang) * 0.98, hy, Math.sin(ang) * 0.98);
        heart.rotation.y = -ang + Math.PI / 2;
        const hpulse = 0.62 + Math.sin(elapsed * 5.5 + h) * 0.14;
        heart.scale.setScalar(hpulse);
      }
      return;
    }

    // 5. SENGOKU (`sengoku_buddha`) — SUBTLE GOLDEN LIGHT MOTES (RING-FREE)
    if (cid === 'sengoku_buddha' && this.sengokuGroup) {
      for (let m = 0; m < this.sengokuMotes.length; m++) {
        const mote = this.sengokuMotes[m];
        const ang = elapsed * 1.45 + (m / 6) * Math.PI * 2;
        const rad = (0.98 + (m % 2) * 0.18) * hScale;
        const my = (1.15 + ((elapsed * 0.72 + m * 0.35) % 1.95)) * hScale;
        mote.position.set(Math.cos(ang) * rad, my, Math.sin(ang) * rad);
        mote.rotation.set(elapsed * 4.5, elapsed * 5.5, 0);
        const pulse = (0.052 + Math.sin(elapsed * 6.0 + m) * 0.018) * hScale * this.popScale;
        mote.scale.setScalar(pulse);
      }
      return;
    }

    // 6. KAIDO (`kaido`) — HOMURAGUMO FLAME CLOUDS
    if (cid === 'kaido' && this.kaidoGroup) {
      const kScale = Math.min(1.45, hScale) * this.popScale;
      for (let i = 0; i < this.kaidoUpperClouds.length; i++) {
        const ang = elapsed * 1.9 + (i / 3) * Math.PI * 2;
        const cl = this.kaidoUpperClouds[i];
        cl.position.set(
          Math.cos(ang) * 1.28 * kScale,
          (2.55 + Math.sin(elapsed * 3.1 + i * 1.4) * 0.22) * kScale,
          Math.sin(ang) * 1.15 * kScale
        );
        cl.rotation.y = -ang;
        cl.scale.setScalar(kScale);
      }
      for (let i = 0; i < this.kaidoFootClouds.length; i++) {
        const ang = -elapsed * 2.5 + (i / 3) * Math.PI * 2;
        const cl = this.kaidoFootClouds[i];
        cl.position.set(
          Math.cos(ang) * 1.02 * kScale,
          0.32 + Math.sin(elapsed * 4.2 + i) * 0.09,
          Math.sin(ang) * 1.02 * kScale
        );
        cl.rotation.y = -ang;
        cl.scale.setScalar(this.popScale);
      }
      for (let s = 0; s < this.kaidoRimSparks.length; s++) {
        const ang = elapsed * 4.2 + (s / 4) * Math.PI * 2;
        this.kaidoRimSparks[s].position.set(
          Math.cos(ang) * 1.35 * kScale,
          1.45 + Math.sin(elapsed * 5.5 + s) * 0.85,
          Math.sin(ang) * 1.35 * kScale
        );
        this.kaidoRimSparks[s].rotation.y = elapsed * 7;
      }
      return;
    }

    // 8. MAGELLAN (`magellan_venom`) — TWIN VENOM HYDRA HEADS
    if (cid === 'magellan_venom' && this.magellanGroup) {
      const mScale = hScale * this.popScale;
      for (let h = 0; h < this.magellanHydras.length; h++) {
        const hydra = this.magellanHydras[h];
        const sway = Math.sin(elapsed * 2.8 + hydra.side * 0.9) * 0.14;
        hydra.pivot.position.set(
          hydra.side * 0.94 * hScale + sway * 0.4,
          2.22 * hScale + Math.cos(elapsed * 2.4 + h) * 0.08,
          -0.14 + (isAttacking ? 0.35 : 0)
        );
        hydra.pivot.rotation.y = hydra.side * 0.18 + sway;
        hydra.pivot.rotation.x = isAttacking ? 0.24 : Math.sin(elapsed * 2.1 + h) * 0.08;
        hydra.pivot.scale.setScalar(mScale);

        hydra.jaw.rotation.x =
          0.22 + Math.abs(Math.sin(elapsed * (isAttacking ? 9.0 : 3.4) + h)) * 0.32;

        for (let d = 0; d < hydra.drops.length; d++) {
          const drop = hydra.drops[d];
          drop.phase = (drop.phase + dt * 1.15) % 1;
          const fall = drop.phase * drop.phase * 1.15;
          drop.mesh.position.set(drop.baseX, drop.baseY - fall, drop.baseZ);
          const fade = 1 - drop.phase * 0.65;
          drop.mesh.scale.set(0.042 * fade, 0.072 * (0.8 + drop.phase * 0.6), 0.042 * fade);
        }
      }
      return;
    }

    // 9. BROOK (`brook_soul`) — SOUL KING GHOST WISPS
    if (cid === 'brook_soul' && this.brookGroup) {
      this.brookGroup.scale.setScalar(this.popScale);
      for (let i = 0; i < this.brookWisps.length; i++) {
        const wisp = this.brookWisps[i];
        const ang = elapsed * 2.35 + (i / 5) * Math.PI * 2;
        const rad = 1.16 + Math.sin(elapsed * 3.1 + i) * 0.1;
        const wy = 1.82 + Math.sin(ang * 2 + elapsed * 1.5) * 0.36;
        wisp.position.set(Math.cos(ang) * rad, wy, Math.sin(ang) * rad);
        wisp.rotation.y = -ang + Math.PI / 2;
      }
      for (let f = 0; f < this.brookFrostSparks.length; f++) {
        const ang = -elapsed * 1.9 + (f / 5) * Math.PI * 2;
        this.brookFrostSparks[f].position.set(
          Math.cos(ang) * 0.95,
          1.35 + Math.sin(elapsed * 4.2 + f) * 0.65,
          Math.sin(ang) * 0.95
        );
        this.brookFrostSparks[f].rotation.y = elapsed * 6;
      }
      return;
    }

    // 10. MARCO (`marco_phoenix`) — CYAN-GOLD PHOENIX FLAME SPIRITS
    if (cid === 'marco_phoenix' && this.marcoGroup) {
      this.marcoGroup.scale.setScalar(this.popScale);
      for (let i = 0; i < this.marcoSpirits.length; i++) {
        const sp = this.marcoSpirits[i];
        const progress = ((elapsed * 0.62 + i / 6) % 1);
        const ang = elapsed * 3.2 + (i / 6) * Math.PI * 2;
        const rad = 1.08 - Math.abs(progress - 0.5) * 0.25;
        const sy = 0.85 + progress * 2.25;
        sp.group.position.set(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
        sp.group.rotation.y = -ang;
        sp.group.rotation.x = -0.25;

        const flap = Math.sin(elapsed * 14 + i * 1.4) * 0.42;
        sp.wingL.rotation.z = 1.15 + flap;
        sp.wingR.rotation.z = -1.15 - flap;
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.disableAllLights();
    this.root.parent?.remove(this.root);
    for (const mat of this.ownedMaterials) {
      mat.dispose();
    }
    this.ownedMaterials.length = 0;
    for (const geo of this.mergedGeometries) geo.dispose();
    releaseSharedGeometries();
  }
}
