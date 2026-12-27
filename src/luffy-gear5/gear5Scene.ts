import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { type Gear5ActionId, Gear5CombatAnimator } from './gear5CombatAnimator.ts';
import {
  applyGear5FaceRig,
  type Gear5ExpressionPreset,
  Gear5FaceController,
} from './gear5FaceRig.ts';

export type Gear5Mood = 'moonlight' | 'dawn' | 'studio';
export type Gear5CameraPreset = 'hero' | 'front' | 'face' | 'low' | 'back' | 'reset';
export type { Gear5ActionId, Gear5ExpressionPreset };

export interface Gear5Stats {
  meshes: number;
  vertices: number;
  triangles: number;
  bones: number;
  fps: number;
}

export interface LoadProgressInfo {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

interface ImpactRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface MoodConfig {
  skyTop: number;
  skyMid: number;
  skyBottom: number;
  moonColor: number;
  moonStrength: number;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColorA: number;
  rimIntensityA: number;
  rimPosA: [number, number, number];
  rimColorB: number;
  rimIntensityB: number;
  rimPosB: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  pedestalGlow: number;
  exposure: number;
  envIntensity: number;
}

const MOOD_CONFIGS: Record<Gear5Mood, MoodConfig> = {
  moonlight: {
    skyTop: 0x050816,
    skyMid: 0x101833,
    skyBottom: 0x1c1630,
    moonColor: 0xe0e7ff,
    moonStrength: 0.4,
    fog: 0x0a0d1c,
    hemiSky: 0xc7d2fe,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 0.72,
    keyColor: 0xe2e8f0,
    keyIntensity: 2.0,
    keyPos: [3.2, 5.2, 3.6],
    rimColorA: 0xfbbf24,
    rimIntensityA: 2.75,
    rimPosA: [-3.1, 2.8, -2.6],
    rimColorB: 0xa78bfa,
    rimIntensityB: 1.9,
    rimPosB: [2.8, 2.4, -3.2],
    fillColor: 0x7dd3fc,
    fillIntensity: 0.65,
    pedestalGlow: 0xfbbf24,
    exposure: 1.02,
    envIntensity: 0.64,
  },
  dawn: {
    skyTop: 0x140c1c,
    skyMid: 0x2d182b,
    skyBottom: 0x451f24,
    moonColor: 0xfdba74,
    moonStrength: 0.48,
    fog: 0x1c101b,
    hemiSky: 0xfed7aa,
    hemiGround: 0x3b0764,
    hemiIntensity: 0.78,
    keyColor: 0xffedd5,
    keyIntensity: 2.3,
    keyPos: [3.6, 4.4, 3.2],
    rimColorA: 0xf97316,
    rimIntensityA: 3.0,
    rimPosA: [-3.2, 2.4, -2.8],
    rimColorB: 0xf43f5e,
    rimIntensityB: 1.75,
    rimPosB: [3.0, 2.6, -2.9],
    fillColor: 0xfde68a,
    fillIntensity: 0.72,
    pedestalGlow: 0xfb923c,
    exposure: 1.04,
    envIntensity: 0.66,
  },
  studio: {
    skyTop: 0x090b10,
    skyMid: 0x141923,
    skyBottom: 0x1c222e,
    moonColor: 0xf8fafc,
    moonStrength: 0.16,
    fog: 0x0e121a,
    hemiSky: 0xf1f5f9,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.85,
    keyColor: 0xffffff,
    keyIntensity: 2.1,
    keyPos: [3.4, 5.4, 3.8],
    rimColorA: 0xbae6fd,
    rimIntensityA: 1.8,
    rimPosA: [-3.2, 3.2, -3.0],
    rimColorB: 0xfde68a,
    rimIntensityB: 1.4,
    rimPosB: [2.9, 2.8, -3.0],
    fillColor: 0xe2e8f0,
    fillIntensity: 0.72,
    pedestalGlow: 0xe2e8f0,
    exposure: 1.0,
    envIntensity: 0.7,
  },
};

// Character is rotated so +Z is forward (facing viewer)
const CAMERA_PRESETS: Record<
  Gear5CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { pos: [2.14, 1.38, 2.64], target: [0, 1.08, 0.1] },
  front: { pos: [0, 1.22, 3.12], target: [0, 1.08, 0.08] },
  face: { pos: [0.3, 1.78, 1.18], target: [0, 1.66, 0.08] },
  low: { pos: [2.25, 0.68, 1.72], target: [0, 1.12, 0.16] },
  back: { pos: [-1.72, 1.4, -2.72], target: [0, 1.08, 0] },
  reset: { pos: [2.14, 1.38, 2.64], target: [0, 1.08, 0.1] },
};

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uBottomColor;
  uniform vec3 uMoonColor;
  uniform float uMoonStrength;
  varying vec3 vWorldPos;

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = dir.y;
    vec3 col = mix(uBottomColor, uMidColor, smoothstep(-0.22, 0.16, h));
    col = mix(col, uTopColor, smoothstep(0.16, 0.78, h));

    vec3 moonDir = normalize(vec3(-0.22, 0.36, -0.9));
    float d = max(dot(dir, moonDir), 0.0);
    float halo = pow(d, 10.0) * 0.45 + pow(d, 64.0) * 0.55;
    col += uMoonColor * halo * uMoonStrength;

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createSoftCloudSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.32, 'rgba(236, 233, 254, 0.36)');
  grad.addColorStop(0.68, 'rgba(196, 181, 253, 0.1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNikaEmblemTextures(): { colorTex: THREE.CanvasTexture; emissiveTex: THREE.CanvasTexture } {
  const size = 1024;
  const cColor = document.createElement('canvas');
  cColor.width = size;
  cColor.height = size;
  const ctx = cColor.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  bg.addColorStop(0, '#1e2438');
  bg.addColorStop(0.55, '#111625');
  bg.addColorStop(1, '#090c14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const ringRadii = [470, 445, 385, 290, 175];
  ringRadii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = idx === 0 ? 6 : 3;
    ctx.stroke();
  });

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.beginPath();
    ctx.moveTo(190, 0);
    ctx.quadraticCurveTo(280, 26, 372, 0);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  const cEmissive = document.createElement('canvas');
  cEmissive.width = size;
  cEmissive.height = size;
  const eCtx = cEmissive.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  eCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  eCtx.lineWidth = 5;
  eCtx.beginPath();
  eCtx.arc(cx, cy, 445, 0, Math.PI * 2);
  eCtx.stroke();

  eCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  eCtx.lineWidth = 3;
  eCtx.beginPath();
  eCtx.arc(cx, cy, 290, 0, Math.PI * 2);
  eCtx.stroke();

  const colorTex = new THREE.CanvasTexture(cColor);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 8;

  const emissiveTex = new THREE.CanvasTexture(cEmissive);
  emissiveTex.anisotropy = 8;

  return { colorTex, emissiveTex };
}

interface LightningArc {
  line: THREE.Line;
  geometry: THREE.BufferGeometry;
  material: THREE.LineBasicMaterial;
  baseAngle: number;
  nextRefreshAt: number;
  visibleUntil: number;
}

export class Gear5ShowcaseController {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly envTexture: THREE.Texture;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLightA: THREE.DirectionalLight;
  private readonly rimLightB: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;

  private pedestalTopMat: THREE.MeshStandardMaterial | null = null;
  private characterGroup: THREE.Group | null = null;
  private skeletonHelper: THREE.SkeletonHelper | null = null;
  private combatAnimator: Gear5CombatAnimator | null = null;
  private readonly faceController = new Gear5FaceController();

  private pendingAction: Gear5ActionId = 'combo';
  private pendingSpeed = 1;
  private pendingPaused = false;

  private originalMaterials: { mesh: THREE.Mesh; mat: THREE.Material | THREE.Material[] }[] = [];
  private clayMaterial: THREE.MeshStandardMaterial;

  private readonly nikaGroup = new THREE.Group();
  private smokePoints: THREE.Points | null = null;
  private smokeAngles: Float32Array = new Float32Array(0);
  private smokeRadii: Float32Array = new Float32Array(0);
  private smokeSpeeds: Float32Array = new Float32Array(0);
  private smokeHeights: Float32Array = new Float32Array(0);
  private lightningArcs: LightningArc[] = [];
  private impactRings: ImpactRing[] = [];
  private readonly ringGeometry = new THREE.RingGeometry(0.18, 0.27, 40);

  private nikaEffectsEnabled = true;
  private bloomEnabled = true;
  private wireframe = false;
  private cameraGoal: CameraGoal | null = null;

  private rafId: number | null = null;
  private lastFrameMs = performance.now();
  private elapsedSec = 0;
  private fpsFrames = 0;
  private fpsAccumMs = 0;
  private currentFps = 60;
  private lastTelemetryMs = 0;
  private disposed = false;

  private stats: Gear5Stats = { meshes: 0, vertices: 0, triangles: 0, bones: 0, fps: 60 };

  private readonly resizeObserver: ResizeObserver;
  private readonly onProgress?: (progress: LoadProgressInfo) => void;
  private readonly onReady?: (stats: Gear5Stats) => void;
  private readonly onStats?: (stats: Gear5Stats) => void;
  private readonly onError?: (message: string) => void;

  constructor(options: {
    container: HTMLElement;
    onProgress?: (progress: LoadProgressInfo) => void;
    onReady?: (stats: Gear5Stats) => void;
    onStats?: (stats: Gear5Stats) => void;
    onError?: (message: string) => void;
  }) {
    this.container = options.container;
    this.onProgress = options.onProgress;
    this.onReady = options.onReady;
    this.onStats = options.onStats;
    this.onError = options.onError;

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = MOOD_CONFIGS.moonlight.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(MOOD_CONFIGS.moonlight.fog, 0.032);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = MOOD_CONFIGS.moonlight.envIntensity;

    this.camera = new THREE.PerspectiveCamera(39, width / height, 0.08, 80);
    this.camera.position.set(2.35, 1.48, 2.86);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.hero.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.minDistance = 0.72;
    this.controls.maxDistance = 8.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 1.25;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraGoal = null;
    });

    const renderTarget = new THREE.WebGLRenderTarget(
      Math.round(width * pixelRatio),
      Math.round(height * pixelRatio),
      {
        type: THREE.HalfFloatType,
        samples: 4,
      },
    );
    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.26,
      0.52,
      0.93,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    const skyGeo = new THREE.SphereGeometry(28, 36, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(MOOD_CONFIGS.moonlight.skyTop) },
        uMidColor: { value: new THREE.Color(MOOD_CONFIGS.moonlight.skyMid) },
        uBottomColor: { value: new THREE.Color(MOOD_CONFIGS.moonlight.skyBottom) },
        uMoonColor: { value: new THREE.Color(MOOD_CONFIGS.moonlight.moonColor) },
        uMoonStrength: { value: MOOD_CONFIGS.moonlight.moonStrength },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMaterial));

    const cfg = MOOD_CONFIGS.moonlight;
    this.hemiLight = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(cfg.keyColor, cfg.keyIntensity);
    this.keyLight.position.set(...cfg.keyPos);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 16;
    const sb = 2.6;
    this.keyLight.shadow.camera.left = -sb;
    this.keyLight.shadow.camera.right = sb;
    this.keyLight.shadow.camera.top = sb;
    this.keyLight.shadow.camera.bottom = -sb;
    this.keyLight.shadow.bias = -0.00035;
    this.scene.add(this.keyLight);

    this.rimLightA = new THREE.DirectionalLight(cfg.rimColorA, cfg.rimIntensityA);
    this.rimLightA.position.set(...cfg.rimPosA);
    this.scene.add(this.rimLightA);

    this.rimLightB = new THREE.DirectionalLight(cfg.rimColorB, cfg.rimIntensityB);
    this.rimLightB.position.set(...cfg.rimPosB);
    this.scene.add(this.rimLightB);

    this.fillLight = new THREE.DirectionalLight(cfg.fillColor, cfg.fillIntensity);
    this.fillLight.position.set(-2.4, 1.3, 2.9);
    this.scene.add(this.fillLight);

    this.clayMaterial = new THREE.MeshStandardMaterial({
      color: 0xe7e3dc,
      roughness: 0.54,
      metalness: 0.04,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    });
    applyGear5FaceRig(this.clayMaterial, this.faceController.uniforms);

    this.buildNikaPedestal();
    this.buildNikaAuraEffects();
    this.scene.add(this.nikaGroup);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.startLoop();
    void this.loadModel();
  }

  private buildNikaPedestal(): void {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(10, 64),
      new THREE.ShadowMaterial({ opacity: 0.48 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.145;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const lowerPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.54, 0.055, 72),
      new THREE.MeshStandardMaterial({
        color: 0x0b0f1b,
        roughness: 0.52,
        metalness: 0.65,
      }),
    );
    lowerPlinth.position.y = -0.117;
    lowerPlinth.receiveShadow = true;
    this.scene.add(lowerPlinth);

    const upperPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.28, 0.09, 72),
      new THREE.MeshStandardMaterial({
        color: 0x131829,
        roughness: 0.42,
        metalness: 0.58,
      }),
    );
    upperPlinth.position.y = -0.045;
    upperPlinth.receiveShadow = true;
    this.scene.add(upperPlinth);

    const { colorTex, emissiveTex } = createNikaEmblemTextures();
    this.pedestalTopMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      emissiveMap: emissiveTex,
      emissive: new THREE.Color(MOOD_CONFIGS.moonlight.pedestalGlow),
      emissiveIntensity: 1.2,
      roughness: 0.36,
      metalness: 0.42,
    });
    const topDisc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 72), this.pedestalTopMat);
    topDisc.rotation.x = -Math.PI / 2;
    topDisc.position.y = 0.001;
    topDisc.receiveShadow = true;
    this.scene.add(topDisc);

    const goldRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.185, 0.015, 16, 96),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.88,
      }),
    );
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = -0.002;
    this.scene.add(goldRim);
  }

  private buildNikaAuraEffects(): void {
    const count = 56;
    const positions = new Float32Array(count * 3);
    this.smokeAngles = new Float32Array(count);
    this.smokeRadii = new Float32Array(count);
    this.smokeSpeeds = new Float32Array(count);
    this.smokeHeights = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.62 + Math.random() * 0.68;
      const y = Math.random() * 2.18;
      this.smokeAngles[i] = angle;
      this.smokeRadii[i] = radius;
      this.smokeSpeeds[i] = 0.16 + Math.random() * 0.28;
      this.smokeHeights[i] = y;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }

    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const smokeMat = new THREE.PointsMaterial({
      size: 0.28,
      map: createSoftCloudSpriteTexture(),
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xe0e7ff,
    });
    this.smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.nikaGroup.add(this.smokePoints);

    const arcCount = 5;
    const segments = 14;
    for (let i = 0; i < arcCount; i++) {
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((segments + 1) * 3), 3),
      );
      const isGold = i % 2 === 0;
      const arcMat = new THREE.LineBasicMaterial({
        color: isGold ? new THREE.Color(2.2, 1.75, 0.72) : new THREE.Color(1.45, 1.35, 2.35),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(arcGeo, arcMat);
      line.visible = false;
      this.nikaGroup.add(line);

      this.lightningArcs.push({
        line,
        geometry: arcGeo,
        material: arcMat,
        baseAngle: (i / arcCount) * Math.PI * 2,
        nextRefreshAt: 0.3 + i * 0.28,
        visibleUntil: 0,
      });
    }
  }

  private spawnImpactRing(kind: 'punch' | 'kick' | 'smash', worldPos: THREE.Vector3): void {
    if (!this.nikaEffectsEnabled) return;

    const color =
      kind === 'kick'
        ? new THREE.Color(1.6, 1.35, 2.6)
        : new THREE.Color(2.5, 1.85, 0.75);

    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeometry, mat);
    mesh.position.copy(worldPos);

    if (kind === 'smash') {
      mesh.position.y = 0.04;
      mesh.rotation.x = -Math.PI / 2;
    } else {
      // Face shockwave along strike direction (+Z)
      mesh.position.z += 0.14;
    }

    this.scene.add(mesh);
    this.impactRings.push({
      mesh,
      material: mat,
      age: 0,
      maxAge: kind === 'smash' ? 0.55 : 0.36,
      maxScale: kind === 'smash' ? 5.2 : 2.8,
    });
  }

  private refreshLightningArc(arc: LightningArc): void {
    const posAttr = arc.geometry.getAttribute('position') as THREE.BufferAttribute;
    const count = posAttr.count;

    const a0 = arc.baseAngle + (Math.random() - 0.5) * 0.75;
    const a1 = a0 + (Math.random() - 0.5) * 1.15;
    const r0 = 0.62 + Math.random() * 0.35;
    const r1 = 0.65 + Math.random() * 0.42;
    const y0 = 0.12 + Math.random() * 1.25;
    const y1 = Math.min(2.05, y0 + 0.35 + Math.random() * 0.65);

    const pStart = new THREE.Vector3(Math.cos(a0) * r0, y0, Math.sin(a0) * r0);
    const pEnd = new THREE.Vector3(Math.cos(a1) * r1, y1, Math.sin(a1) * r1);
    const tmp = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      tmp.lerpVectors(pStart, pEnd, t);
      if (i > 0 && i < count - 1) {
        const jitter = Math.sin(t * Math.PI) * 0.14;
        tmp.x += (Math.random() - 0.5) * jitter;
        tmp.y += (Math.random() - 0.5) * jitter;
        tmp.z += (Math.random() - 0.5) * jitter;
      }
      posAttr.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    posAttr.needsUpdate = true;
  }

  private async loadModel(): Promise<void> {
    const loader = new GLTFLoader();
    try {
      const gltf = await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>(
        (resolve, reject) => {
          loader.load(
            '/models/luffy-gear5/luffy-gear5-fast.glb',
            resolve,
            (xhr) => {
              const total = xhr.total || 1343720;
              const percent = Math.min(100, Math.round((xhr.loaded / total) * 100));
              this.onProgress?.({ loadedBytes: xhr.loaded, totalBytes: total, percent });
            },
            reject,
          );
        },
      );

      if (this.disposed) return;

      const root = gltf.scene;
      let meshes = 0;
      let vertices = 0;
      let triangles = 0;
      let primarySkinned: THREE.SkinnedMesh | null = null;
      const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        meshes += 1;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && !primarySkinned) {
          primarySkinned = mesh as THREE.SkinnedMesh;
        }

        const geo = mesh.geometry;
        if (geo) {
          const posAttr = geo.getAttribute('position');
          if (posAttr) vertices += posAttr.count;
          if (geo.index) triangles += Math.floor(geo.index.count / 3);
          else if (posAttr) triangles += Math.floor(posAttr.count / 3);
        }

        const refineMat = (mat: THREE.Material): THREE.Material => {
          const std = mat as THREE.MeshStandardMaterial;
          if (std.isMeshStandardMaterial) {
            if (std.map) {
              std.map.colorSpace = THREE.SRGBColorSpace;
              std.map.anisotropy = maxAniso;
              std.map.needsUpdate = true;
            }
            std.roughness = Math.min(std.roughness ?? 1, 0.62);
            std.metalness = Math.max(std.metalness ?? 0, 0.05);
            std.envMapIntensity = 0.78;
            std.side = THREE.DoubleSide;
            std.wireframe = this.wireframe;
            applyGear5FaceRig(std, this.faceController.uniforms);
          }
          return mat;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(refineMat);
        } else if (mesh.material) {
          mesh.material = refineMat(mesh.material);
        }

        this.originalMaterials.push({ mesh, mat: mesh.material });
      });

      const group = new THREE.Group();
      group.add(root);

      // Rotate character so native +X front faces standard +Z toward camera
      root.rotation.y = -Math.PI / 2;
      group.updateMatrixWorld(true);

      const computeSkinnedBox = (targetObj: THREE.Object3D): THREE.Box3 => {
        targetObj.updateMatrixWorld(true);
        const b = new THREE.Box3();
        const v = new THREE.Vector3();
        let anyVerts = false;
        targetObj.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          const posAttr = m.geometry.getAttribute('position');
          if (!posAttr || posAttr.count === 0) return;
          const cnt = posAttr.count;
          const stride = cnt <= 16000 ? 1 : Math.max(1, Math.floor(cnt / 8000));
          const sm = m as THREE.SkinnedMesh;
          if (sm.isSkinnedMesh && sm.skeleton) {
            sm.skeleton.update();
            for (let i = 0; i < cnt; i += stride) {
              sm.getVertexPosition(i, v).applyMatrix4(sm.matrixWorld);
              if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
                b.expandByPoint(v);
                anyVerts = true;
              }
            }
          } else {
            for (let i = 0; i < cnt; i += stride) {
              v.fromBufferAttribute(posAttr, i).applyMatrix4(m.matrixWorld);
              if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) {
                b.expandByPoint(v);
                anyVerts = true;
              }
            }
          }
        });
        return anyVerts && !b.isEmpty() ? b : new THREE.Box3().setFromObject(targetObj);
      };

      const box = computeSkinnedBox(group);
      const size = new THREE.Vector3();
      box.getSize(size);
      const targetHeight = 2.16;
      const scale = size.y > 0.001 ? targetHeight / size.y : 1;
      root.scale.setScalar(scale);
      root.updateMatrixWorld(true);

      const scaledBox = computeSkinnedBox(root);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);

      root.position.x = -center.x;
      root.position.z = -center.z;
      root.position.y = -scaledBox.min.y;
      group.updateMatrixWorld(true);

      this.characterGroup = group;
      this.scene.add(group);

      let boneCount = 0;
      if (primarySkinned) {
        const sm = primarySkinned as THREE.SkinnedMesh;
        boneCount = sm.skeleton.bones.length;
        this.combatAnimator = new Gear5CombatAnimator(sm.skeleton, (kind, worldPos) => {
          this.spawnImpactRing(kind, worldPos);
        });
        this.combatAnimator.setAction(this.pendingAction);
        this.combatAnimator.setSpeed(this.pendingSpeed);
        this.combatAnimator.setPaused(this.pendingPaused);

        this.skeletonHelper = new THREE.SkeletonHelper(root);
        this.skeletonHelper.visible = false;
        this.scene.add(this.skeletonHelper);
      }

      this.stats = { meshes, vertices, triangles, bones: boneCount, fps: this.currentFps };
      this.onReady?.(this.stats);
      this.onStats?.(this.stats);

      this.setCameraPreset('hero');
    } catch (err) {
      if (!this.disposed) {
        const message = err instanceof Error ? err.message : 'Không thể tải tệp GLB.';
        this.onError?.(message);
      }
    }
  }

  public setAction(action: Gear5ActionId): void {
    this.pendingAction = action;
    this.combatAnimator?.setAction(action);
  }

  public setActionSpeed(speed: number): void {
    this.pendingSpeed = speed;
    this.combatAnimator?.setSpeed(speed);
  }

  public setActionPaused(paused: boolean): void {
    this.pendingPaused = paused;
    this.combatAnimator?.setPaused(paused);
  }

  public setExpressionPreset(preset: Gear5ExpressionPreset): void {
    this.faceController.setPreset(preset);
  }

  public setShowSkeleton(enabled: boolean): void {
    if (this.skeletonHelper) {
      this.skeletonHelper.visible = enabled;
    }
  }

  public setMood(mood: Gear5Mood): void {
    const cfg = MOOD_CONFIGS[mood];
    this.skyMaterial.uniforms.uTopColor.value.setHex(cfg.skyTop);
    this.skyMaterial.uniforms.uMidColor.value.setHex(cfg.skyMid);
    this.skyMaterial.uniforms.uBottomColor.value.setHex(cfg.skyBottom);
    this.skyMaterial.uniforms.uMoonColor.value.setHex(cfg.moonColor);
    this.skyMaterial.uniforms.uMoonStrength.value = cfg.moonStrength;

    this.scene.fog = new THREE.FogExp2(cfg.fog, 0.032);
    this.scene.environmentIntensity = cfg.envIntensity;
    this.renderer.toneMappingExposure = cfg.exposure;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;
    this.keyLight.position.set(...cfg.keyPos);

    this.rimLightA.color.setHex(cfg.rimColorA);
    this.rimLightA.intensity = cfg.rimIntensityA;
    this.rimLightA.position.set(...cfg.rimPosA);

    this.rimLightB.color.setHex(cfg.rimColorB);
    this.rimLightB.intensity = cfg.rimIntensityB;
    this.rimLightB.position.set(...cfg.rimPosB);

    this.fillLight.color.setHex(cfg.fillColor);
    this.fillLight.intensity = cfg.fillIntensity;

    if (this.pedestalTopMat) {
      this.pedestalTopMat.emissive.setHex(cfg.pedestalGlow);
    }
  }

  public setCameraPreset(preset: Gear5CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public setNikaEffects(enabled: boolean): void {
    this.nikaEffectsEnabled = enabled;
    this.nikaGroup.visible = enabled;
  }

  public setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
    this.bloomPass.enabled = enabled;
  }

  public setClayMode(enabled: boolean): void {
    this.clayMaterial.wireframe = this.wireframe;
    for (const entry of this.originalMaterials) {
      entry.mesh.material = enabled ? this.clayMaterial : entry.mat;
    }
  }

  public setWireframe(enabled: boolean): void {
    this.wireframe = enabled;
    this.clayMaterial.wireframe = enabled;
    for (const entry of this.originalMaterials) {
      if (Array.isArray(entry.mat)) {
        entry.mat.forEach((m) => {
          if ('wireframe' in m) (m as THREE.MeshStandardMaterial).wireframe = enabled;
        });
      } else if ('wireframe' in entry.mat) {
        (entry.mat as THREE.MeshStandardMaterial).wireframe = enabled;
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, (now - this.lastFrameMs) / 1000);
      this.lastFrameMs = now;
      this.elapsedSec += dt;

      // Drive real 22-bone skeleton combat animations & GPU facial rig
      if (this.combatAnimator) {
        this.combatAnimator.update(dt);
        this.faceController.update(dt, this.combatAnimator.getFaceTarget());
      }

      // Update expanding Haki shockwave rings
      for (let i = this.impactRings.length - 1; i >= 0; i--) {
        const ring = this.impactRings[i];
        ring.age += dt;
        const p = ring.age / ring.maxAge;
        if (p >= 1) {
          this.scene.remove(ring.mesh);
          ring.material.dispose();
          this.impactRings.splice(i, 1);
        } else {
          const ease = 1 - Math.pow(1 - p, 3);
          ring.mesh.scale.setScalar(0.35 + ease * ring.maxScale);
          ring.material.opacity = (1 - p) * 0.85;
        }
      }

      // FPS counter
      this.fpsFrames += 1;
      this.fpsAccumMs += dt * 1000;
      if (this.fpsAccumMs >= 500) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / this.fpsAccumMs);
        this.fpsFrames = 0;
        this.fpsAccumMs = 0;
        if (now - this.lastTelemetryMs >= 500) {
          this.lastTelemetryMs = now;
          this.stats = { ...this.stats, fps: this.currentFps };
          this.onStats?.(this.stats);
        }
      }

      if (this.nikaEffectsEnabled) {
        if (this.smokePoints) {
          const posAttr = this.smokePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < this.smokeAngles.length; i++) {
            this.smokeAngles[i] += this.smokeSpeeds[i] * dt;
            this.smokeHeights[i] += 0.26 * dt;
            if (this.smokeHeights[i] > 2.24) {
              this.smokeHeights[i] = 0.04;
            }
            const r = this.smokeRadii[i] + Math.sin(this.elapsedSec * 1.6 + i) * 0.05;
            arr[i * 3] = Math.cos(this.smokeAngles[i]) * r;
            arr[i * 3 + 1] = this.smokeHeights[i];
            arr[i * 3 + 2] = Math.sin(this.smokeAngles[i]) * r;
          }
          posAttr.needsUpdate = true;
        }

        for (const arc of this.lightningArcs) {
          if (this.elapsedSec >= arc.nextRefreshAt) {
            this.refreshLightningArc(arc);
            arc.visibleUntil = this.elapsedSec + 0.06 + Math.random() * 0.08;
            arc.nextRefreshAt = this.elapsedSec + 0.24 + Math.random() * 0.72;
          }
          arc.line.visible = this.elapsedSec <= arc.visibleUntil;
        }
      }

      if (this.cameraGoal) {
        const alpha = 1 - Math.exp(-5.2 * dt);
        this.camera.position.lerp(this.cameraGoal.position, alpha);
        this.controls.target.lerp(this.cameraGoal.target, alpha);
        if (
          this.camera.position.distanceTo(this.cameraGoal.position) < 0.01 &&
          this.controls.target.distanceTo(this.cameraGoal.target) < 0.01
        ) {
          this.camera.position.copy(this.cameraGoal.position);
          this.controls.target.copy(this.cameraGoal.target);
          this.cameraGoal = null;
        }
      }

      this.controls.update();

      if (this.bloomEnabled) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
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
    this.envTexture.dispose();
    this.clayMaterial.dispose();
    this.ringGeometry.dispose();
    this.composer.dispose();

    for (const ring of this.impactRings) {
      ring.material.dispose();
    }
    this.impactRings = [];

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
