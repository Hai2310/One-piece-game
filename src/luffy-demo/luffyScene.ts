import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { parseFbx6100Animation } from './fbx6100AnimationParser.ts';

export type AnimationId =
  | 'standing'
  | 'walk'
  | 'run'
  | 'punch'
  | 'wave'
  | 'jumpUp'
  | 'jumpDown'
  | 'strafeLeft'
  | 'strafeRight';

export type LightingPreset = 'studio' | 'sunset' | 'night';
export type CameraPreset = 'hero' | 'front' | 'face' | 'back' | 'reset';

export interface AnimationCatalogEntry {
  id: AnimationId;
  label: string;
  url: string;
  format: 'fbx7500' | 'fbx6100';
  shortcut: string;
}

export const ANIMATION_CATALOG: AnimationCatalogEntry[] = [
  { id: 'standing', label: 'Đứng chờ', url: '/models/luffy/animations/standing.fbx', format: 'fbx6100', shortcut: '1' },
  { id: 'walk', label: 'Đi bộ', url: '/models/luffy/animations/walk.fbx', format: 'fbx6100', shortcut: '2' },
  { id: 'run', label: 'Chạy', url: '/models/luffy/animations/run.fbx', format: 'fbx6100', shortcut: '3' },
  { id: 'punch', label: 'Đấm', url: '/models/luffy/animations/punch.fbx', format: 'fbx7500', shortcut: '4' },
  { id: 'wave', label: 'Vẫy tay', url: '/models/luffy/animations/wave.fbx', format: 'fbx7500', shortcut: '5' },
  { id: 'jumpUp', label: 'Nhảy lên', url: '/models/luffy/jumpUp.fbx', format: 'fbx6100', shortcut: '6' },
  { id: 'jumpDown', label: 'Tiếp đất', url: '/models/luffy/animations/jumpDown.fbx', format: 'fbx6100', shortcut: '7' },
  { id: 'strafeLeft', label: 'Né trái', url: '/models/luffy/animations/strafeLeft.fbx', format: 'fbx6100', shortcut: '8' },
  { id: 'strafeRight', label: 'Né phải', url: '/models/luffy/animations/strafeRight.fbx', format: 'fbx6100', shortcut: '9' },
];

export interface ModelStats {
  meshes: number;
  vertices: number;
  triangles: number;
  bones: number;
}

export interface ViewerTelemetry {
  fps: number;
  currentTime: number;
  duration: number;
  activeAnimation: AnimationId;
  loadedClips: AnimationId[];
  failedClips: AnimationId[];
  stats: ModelStats;
}

interface ClipPair {
  raw: THREE.AnimationClip;
  inPlace: THREE.AnimationClip;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [1.74, 1.34, 2.74], target: [0, 1.04, 0] },
  front: { pos: [0, 1.16, 3.05], target: [0, 1.04, 0] },
  face: { pos: [0.18, 1.82, 0.98], target: [0, 1.74, 0] },
  back: { pos: [0, 1.22, -3.02], target: [0, 1.04, 0] },
  reset: { pos: [1.74, 1.34, 2.74], target: [0, 1.04, 0] },
};

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    bg: number;
    fog: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    keyPos: [number, number, number];
    rimColor: number;
    rimIntensity: number;
    rimPos: [number, number, number];
    fillColor: number;
    fillIntensity: number;
    exposure: number;
  }
> = {
  studio: {
    bg: 0x0b101b,
    fog: 0x0b101b,
    hemiSky: 0xdbeafe,
    hemiGround: 0x1e293b,
    hemiIntensity: 1.05,
    keyColor: 0xfff5e4,
    keyIntensity: 2.35,
    keyPos: [3.4, 5.6, 3.8],
    rimColor: 0x38bdf8,
    rimIntensity: 1.35,
    rimPos: [-3.2, 3.2, -3.4],
    fillColor: 0xfde68a,
    fillIntensity: 0.75,
    exposure: 1.08,
  },
  sunset: {
    bg: 0x18101c,
    fog: 0x18101c,
    hemiSky: 0xfdba74,
    hemiGround: 0x2e1065,
    hemiIntensity: 0.95,
    keyColor: 0xff8c42,
    keyIntensity: 2.7,
    keyPos: [4.2, 3.1, 2.8],
    rimColor: 0xf43f5e,
    rimIntensity: 1.6,
    rimPos: [-3.0, 2.8, -3.2],
    fillColor: 0xa855f7,
    fillIntensity: 0.7,
    exposure: 1.12,
  },
  night: {
    bg: 0x050811,
    fog: 0x050811,
    hemiSky: 0x60a5fa,
    hemiGround: 0x090d16,
    hemiIntensity: 0.78,
    keyColor: 0x93c5fd,
    keyIntensity: 1.85,
    keyPos: [2.6, 5.2, 3.2],
    rimColor: 0xf59e0b,
    rimIntensity: 1.9,
    rimPos: [-2.8, 2.6, -3.0],
    fillColor: 0x38bdf8,
    fillIntensity: 0.65,
    exposure: 1.04,
  },
};

function buildInPlaceClip(rawClip: THREE.AnimationClip): THREE.AnimationClip {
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

function alignClipBoneTracks(clip: THREE.AnimationClip, skeletonBoneNames: Set<string>): THREE.AnimationClip {
  const cloned = clip.clone();
  for (const track of cloned.tracks) {
    const dotIdx = track.name.indexOf('.');
    if (dotIdx === -1) continue;
    const nodeName = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx);
    if (skeletonBoneNames.has(nodeName)) continue;

    // Fallback: strip or add mixamorig prefix if needed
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

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

export class LuffyViewerController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly gridHelper: THREE.GridHelper;

  private readonly loadingManager: THREE.LoadingManager;
  private readonly fbxLoader: FBXLoader;
  private readonly textureLoader: THREE.TextureLoader;

  private characterRoot: THREE.Group | null = null;
  private skeletonHelper: THREE.SkeletonHelper | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private activeAction: THREE.AnimationAction | null = null;
  private activeAnimationId: AnimationId = 'standing';

  private readonly clipCache = new Map<AnimationId, ClipPair>();
  private readonly loadedClips = new Set<AnimationId>();
  private readonly failedClips = new Set<AnimationId>();
  private readonly boneNames = new Set<string>();
  private readonly managedMaterials: THREE.MeshStandardMaterial[] = [];

  private modelStats: ModelStats = { meshes: 0, vertices: 0, triangles: 0, bones: 0 };

  private isPaused = false;
  private playbackSpeed = 1;
  private lockRootXZ = true;
  private wireframe = false;
  private cameraGoal: CameraGoal | null = null;

  private rafId: number | null = null;
  private lastFrameMs = performance.now();
  private fpsFrames = 0;
  private fpsAccumMs = 0;
  private currentFps = 60;
  private lastTelemetryEmitMs = 0;
  private disposed = false;

  private readonly onTelemetry?: (telemetry: ViewerTelemetry) => void;
  private readonly onReady?: () => void;
  private readonly onError?: (message: string) => void;
  private readonly resizeObserver: ResizeObserver;

  constructor(options: {
    container: HTMLElement;
    onTelemetry?: (telemetry: ViewerTelemetry) => void;
    onReady?: () => void;
    onError?: (message: string) => void;
  }) {
    this.container = options.container;
    this.onTelemetry = options.onTelemetry;
    this.onReady = options.onReady;
    this.onError = options.onError;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_CONFIGS.studio.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LIGHTING_CONFIGS.studio.bg);
    this.scene.fog = new THREE.FogExp2(LIGHTING_CONFIGS.studio.fog, 0.045);

    this.camera = new THREE.PerspectiveCamera(39, width / height, 0.08, 60);
    this.camera.position.set(...CAMERA_PRESETS.hero.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.hero.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.75;
    this.controls.maxDistance = 7.5;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });

    // Studio lights
    this.hemiLight = new THREE.HemisphereLight(
      LIGHTING_CONFIGS.studio.hemiSky,
      LIGHTING_CONFIGS.studio.hemiGround,
      LIGHTING_CONFIGS.studio.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      LIGHTING_CONFIGS.studio.keyColor,
      LIGHTING_CONFIGS.studio.keyIntensity,
    );
    this.keyLight.position.set(...LIGHTING_CONFIGS.studio.keyPos);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    const shadowBound = 2.4;
    this.keyLight.shadow.camera.left = -shadowBound;
    this.keyLight.shadow.camera.right = shadowBound;
    this.keyLight.shadow.camera.top = shadowBound;
    this.keyLight.shadow.camera.bottom = -shadowBound;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIGS.studio.rimColor,
      LIGHTING_CONFIGS.studio.rimIntensity,
    );
    this.rimLight.position.set(...LIGHTING_CONFIGS.studio.rimPos);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(
      LIGHTING_CONFIGS.studio.fillColor,
      LIGHTING_CONFIGS.studio.fillIntensity,
    );
    this.fillLight.position.set(-2.2, 1.4, 2.8);
    this.scene.add(this.fillLight);

    // Pedestal + Floor + Grid
    this.buildStage();

    this.gridHelper = new THREE.GridHelper(10, 20, 0x334155, 0x1e293b);
    this.gridHelper.position.y = -0.105;
    this.gridHelper.visible = false;
    this.scene.add(this.gridHelper);

    // LoadingManager remaps Mixamo's absolute/relative texture paths to public/models/luffy/textures/
    this.loadingManager = new THREE.LoadingManager();
    this.loadingManager.setURLModifier((url) => {
      const lower = url.toLowerCase();
      if (lower.endsWith('luffy_d.png')) {
        return '/models/luffy/textures/luffy_d.png';
      }
      if (lower.endsWith('eye_d.png')) {
        return '/models/luffy/textures/eye_d.png';
      }
      return url;
    });

    this.fbxLoader = new FBXLoader(this.loadingManager);
    this.textureLoader = new THREE.TextureLoader(this.loadingManager);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.startLoop();
    void this.initScene();
  }

  private buildStage(): void {
    // Shadow-catching studio floor beneath pedestal
    const floorGeo = new THREE.CircleGeometry(8.5, 64);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.11;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Pedestal base (top surface aligns cleanly at y = 0)
    const baseHeight = 0.11;
    const baseGeo = new THREE.CylinderGeometry(1.05, 1.18, baseHeight, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.48,
      metalness: 0.55,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -baseHeight / 2;
    baseMesh.receiveShadow = true;
    this.scene.add(baseMesh);

    // Subtle Straw-Hat gold outer bevel ring
    const goldRingGeo = new THREE.TorusGeometry(1.06, 0.012, 16, 96);
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.85,
    });
    const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = -0.004;
    this.scene.add(goldRing);

    // Inner crimson accent ring
    const innerRingGeo = new THREE.RingGeometry(0.84, 0.865, 64);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.001;
    this.scene.add(innerRing);
  }

  private async loadFallbackTextures(): Promise<{ body: THREE.Texture; eye: THREE.Texture }> {
    const loadTex = (url: string): Promise<THREE.Texture> =>
      new Promise((resolve, reject) => {
        this.textureLoader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          reject,
        );
      });

    const [body, eye] = await Promise.all([
      loadTex('/models/luffy/textures/luffy_d.png'),
      loadTex('/models/luffy/textures/eye_d.png'),
    ]);
    return { body, eye };
  }

  private normalizeModelMaterials(
    root: THREE.Object3D,
    fallback: { body: THREE.Texture; eye: THREE.Texture },
  ): ModelStats {
    let meshes = 0;
    let vertices = 0;
    let triangles = 0;
    let bones = 0;

    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        bones += 1;
        if (obj.name) {
          this.boneNames.add(obj.name);
        }
      }

      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;

      meshes += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }

      const geo = mesh.geometry;
      if (geo) {
        const posAttr = geo.getAttribute('position');
        if (posAttr) vertices += posAttr.count;
        if (geo.index) triangles += Math.floor(geo.index.count / 3);
        else if (posAttr) triangles += Math.floor(posAttr.count / 3);
      }

      const convertMat = (srcMat: THREE.Material): THREE.MeshStandardMaterial => {
        const anyMat = srcMat as THREE.MeshPhongMaterial & THREE.MeshStandardMaterial;
        const matName = (anyMat.name || mesh.name || '').toLowerCase();

        let diffuseMap: THREE.Texture | null = anyMat.map ?? null;
        if (!diffuseMap) {
          diffuseMap = matName.includes('eye') ? fallback.eye : fallback.body;
        } else {
          diffuseMap.colorSpace = THREE.SRGBColorSpace;
          diffuseMap.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
          diffuseMap.needsUpdate = true;
        }

        const stdMat = new THREE.MeshStandardMaterial({
          name: anyMat.name,
          map: diffuseMap,
          color: 0xffffff,
          roughness: matName.includes('eye') ? 0.35 : 0.72,
          metalness: 0.04,
          side: THREE.DoubleSide,
          transparent: false,
          opacity: 1,
          wireframe: this.wireframe,
        });

        srcMat.dispose();
        this.managedMaterials.push(stdMat);
        return stdMat;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(convertMat);
      } else if (mesh.material) {
        mesh.material = convertMat(mesh.material);
      }
    });

    return { meshes, vertices, triangles, bones };
  }

  private computeSkinnedWorldBox(root: THREE.Object3D): THREE.Box3 {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    let hasVerts = false;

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
          skinned.getVertexPosition(i, v).applyMatrix4(skinned.matrixWorld);
          if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
            box.expandByPoint(v);
            hasVerts = true;
          }
        }
      } else {
        for (let i = 0; i < count; i += stride) {
          v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
          if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
            box.expandByPoint(v);
            hasVerts = true;
          }
        }
      }
    });

    return hasVerts && !box.isEmpty() ? box : new THREE.Box3().setFromObject(root);
  }

  private fitAndGroundCharacter(root: THREE.Group): void {
    root.position.set(0, 0, 0);
    root.scale.setScalar(1);
    root.updateMatrixWorld(true);

    const box = this.computeSkinnedWorldBox(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const targetHeight = 2.12;
    const scale = size.y > 0.001 ? targetHeight / size.y : 1;
    root.scale.setScalar(scale);
    root.updateMatrixWorld(true);

    const scaledBox = this.computeSkinnedWorldBox(root);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    root.position.x = -center.x;
    root.position.z = -center.z;
    root.position.y = -scaledBox.min.y;
    root.updateMatrixWorld(true);
  }

  private async initScene(): Promise<void> {
    try {
      const [fallbackTextures, baseFbx] = await Promise.all([
        this.loadFallbackTextures(),
        this.fbxLoader.loadAsync('/models/luffy/animations/punch.fbx'),
      ]);

      if (this.disposed) {
        disposeObjectTree(baseFbx);
        return;
      }

      this.modelStats = this.normalizeModelMaterials(baseFbx, fallbackTextures);

      const root = new THREE.Group();
      root.add(baseFbx);
      this.characterRoot = root;
      this.scene.add(root);

      this.mixer = new THREE.AnimationMixer(baseFbx);

      // Register punch clip immediately from the FBX 7500 base model
      if (baseFbx.animations.length > 0) {
        const rawPunch = alignClipBoneTracks(baseFbx.animations[0], this.boneNames);
        rawPunch.name = 'punch';
        this.registerClip('punch', rawPunch);
      }

      // Load standing.fbx (FBX 6100) right away so the initial view shows idle standing pose
      const standingEntry = ANIMATION_CATALOG.find((e) => e.id === 'standing')!;
      await this.loadAnimationEntry(standingEntry);
      if (this.disposed) return;

      this.playClipImmediate('standing');
      this.mixer.update(0);
      this.fitAndGroundCharacter(root);

      this.skeletonHelper = new THREE.SkeletonHelper(baseFbx);
      this.skeletonHelper.visible = false;
      this.scene.add(this.skeletonHelper);

      this.emitTelemetry(true);
      this.onReady?.();

      // Background preload the remaining 7 animations
      const remaining = ANIMATION_CATALOG.filter((e) => e.id !== 'punch' && e.id !== 'standing');
      void Promise.allSettled(remaining.map((entry) => this.loadAnimationEntry(entry))).then(() => {
        if (!this.disposed) {
          this.emitTelemetry(true);
        }
      });
    } catch (err) {
      if (!this.disposed) {
        const msg = err instanceof Error ? err.message : 'Không thể tải mô hình 3D Luffy.';
        this.onError?.(msg);
      }
    }
  }

  private registerClip(id: AnimationId, rawClip: THREE.AnimationClip): void {
    const aligned = alignClipBoneTracks(rawClip, this.boneNames);
    aligned.name = id;
    this.clipCache.set(id, {
      raw: aligned,
      inPlace: buildInPlaceClip(aligned),
    });
    this.loadedClips.add(id);
    this.failedClips.delete(id);
  }

  private async loadAnimationEntry(entry: AnimationCatalogEntry): Promise<void> {
    if (this.clipCache.has(entry.id) || this.disposed) return;
    try {
      if (entry.format === 'fbx7500') {
        const fbx = await this.fbxLoader.loadAsync(entry.url);
        if (this.disposed) {
          disposeObjectTree(fbx);
          return;
        }
        if (fbx.animations.length === 0) {
          throw new Error(`No animation clip found in ${entry.url}`);
        }
        this.registerClip(entry.id, fbx.animations[0]);
        disposeObjectTree(fbx);
      } else {
        const res = await fetch(entry.url);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading ${entry.url}`);
        }
        const buffer = await res.arrayBuffer();
        if (this.disposed) return;
        const clip = parseFbx6100Animation(buffer, entry.id);
        this.registerClip(entry.id, clip);
      }
      this.emitTelemetry(true);
    } catch (err) {
      console.error(`[LuffyViewer] Failed loading animation "${entry.id}":`, err);
      this.failedClips.add(entry.id);
      this.emitTelemetry(true);
    }
  }

  private getActiveClipPair(id: AnimationId): THREE.AnimationClip | null {
    const pair = this.clipCache.get(id);
    if (!pair) return null;
    return this.lockRootXZ ? pair.inPlace : pair.raw;
  }

  private playClipImmediate(id: AnimationId): void {
    if (!this.mixer) return;
    const clip = this.getActiveClipPair(id);
    if (!clip) return;

    const action = this.mixer.clipAction(clip);
    action.reset();
    action.setEffectiveTimeScale(this.playbackSpeed);
    action.setEffectiveWeight(1);
    action.paused = this.isPaused;
    action.play();

    this.activeAction = action;
    this.activeAnimationId = id;
  }

  public async selectAnimation(id: AnimationId): Promise<void> {
    if (this.disposed || !this.mixer) return;

    if (!this.clipCache.has(id)) {
      const entry = ANIMATION_CATALOG.find((e) => e.id === id);
      if (entry) {
        await this.loadAnimationEntry(entry);
      }
    }

    const nextClip = this.getActiveClipPair(id);
    if (!nextClip || this.disposed) return;

    const nextAction = this.mixer.clipAction(nextClip);
    if (nextAction === this.activeAction && id === this.activeAnimationId) {
      return;
    }

    nextAction.reset();
    nextAction.setEffectiveTimeScale(this.playbackSpeed);
    nextAction.setEffectiveWeight(1);
    nextAction.paused = this.isPaused;
    nextAction.play();

    if (this.activeAction && this.activeAction !== nextAction) {
      this.activeAction.crossFadeTo(nextAction, 0.22, true);
    }

    this.activeAction = nextAction;
    this.activeAnimationId = id;
    this.emitTelemetry(true);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (this.activeAction) {
      this.activeAction.paused = paused;
    }
    this.emitTelemetry(true);
  }

  public setSpeed(speed: number): void {
    this.playbackSpeed = speed;
    if (this.activeAction) {
      this.activeAction.setEffectiveTimeScale(speed);
    }
  }

  public seekNormalized(ratio: number): void {
    if (!this.activeAction || !this.mixer) return;
    const clip = this.activeAction.getClip();
    const clamped = Math.max(0, Math.min(1, ratio));
    this.activeAction.time = clamped * clip.duration;
    this.mixer.update(0);
    this.emitTelemetry(true);
  }

  public setLockRootXZ(lock: boolean): void {
    if (this.lockRootXZ === lock) return;
    this.lockRootXZ = lock;
    if (!this.mixer || !this.activeAction) return;

    const prevClip = this.activeAction.getClip();
    const normTime = prevClip.duration > 0 ? this.activeAction.time / prevClip.duration : 0;
    const nextClip = this.getActiveClipPair(this.activeAnimationId);
    if (!nextClip) return;

    this.activeAction.stop();
    const nextAction = this.mixer.clipAction(nextClip);
    nextAction.reset();
    nextAction.time = normTime * nextClip.duration;
    nextAction.setEffectiveTimeScale(this.playbackSpeed);
    nextAction.setEffectiveWeight(1);
    nextAction.paused = this.isPaused;
    nextAction.play();
    this.activeAction = nextAction;
    this.mixer.update(0);
  }

  public setWireframe(enabled: boolean): void {
    this.wireframe = enabled;
    for (const mat of this.managedMaterials) {
      mat.wireframe = enabled;
    }
  }

  public setShowSkeleton(enabled: boolean): void {
    if (this.skeletonHelper) {
      this.skeletonHelper.visible = enabled;
    }
  }

  public setShowGrid(enabled: boolean): void {
    this.gridHelper.visible = enabled;
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public setLightingPreset(preset: LightingPreset): void {
    const cfg = LIGHTING_CONFIGS[preset];
    this.scene.background = new THREE.Color(cfg.bg);
    this.scene.fog = new THREE.FogExp2(cfg.fog, 0.045);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;
    this.keyLight.position.set(...cfg.keyPos);
    this.rimLight.color.setHex(cfg.rimColor);
    this.rimLight.intensity = cfg.rimIntensity;
    this.rimLight.position.set(...cfg.rimPos);
    this.fillLight.color.setHex(cfg.fillColor);
    this.fillLight.intensity = cfg.fillIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private emitTelemetry(force = false): void {
    if (!this.onTelemetry) return;
    const now = performance.now();
    if (!force && now - this.lastTelemetryEmitMs < 80) return;
    this.lastTelemetryEmitMs = now;

    const clip = this.activeAction?.getClip();
    const duration = clip?.duration ?? 0;
    const rawTime = this.activeAction?.time ?? 0;
    const currentTime = duration > 0 ? ((rawTime % duration) + duration) % duration : 0;

    this.onTelemetry({
      fps: this.currentFps,
      currentTime,
      duration,
      activeAnimation: this.activeAnimationId,
      loadedClips: Array.from(this.loadedClips),
      failedClips: Array.from(this.failedClips),
      stats: this.modelStats,
    });
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.1, (now - this.lastFrameMs) / 1000);
      this.lastFrameMs = now;

      this.fpsFrames += 1;
      this.fpsAccumMs += dt * 1000;
      if (this.fpsAccumMs >= 500) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / this.fpsAccumMs);
        this.fpsFrames = 0;
        this.fpsAccumMs = 0;
      }

      if (this.mixer && !this.isPaused) {
        this.mixer.update(dt);
      }

      if (this.cameraGoal) {
        const lerpAlpha = 1 - Math.exp(-8 * dt);
        this.camera.position.lerp(this.cameraGoal.position, lerpAlpha);
        this.controls.target.lerp(this.cameraGoal.target, lerpAlpha);
        if (
          this.camera.position.distanceTo(this.cameraGoal.position) < 0.015 &&
          this.controls.target.distanceTo(this.cameraGoal.target) < 0.015
        ) {
          this.camera.position.copy(this.cameraGoal.position);
          this.controls.target.copy(this.cameraGoal.target);
          this.cameraGoal = null;
        }
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.emitTelemetry(false);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.controls.dispose();
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
    if (this.characterRoot) {
      disposeObjectTree(this.characterRoot);
    }
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
      else if (mesh.material) mesh.material.dispose();
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
