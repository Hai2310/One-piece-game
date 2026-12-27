/**
 * The 3D rank emblems: a turntable of the six tiers, Vua Thế Giới and Hải Thần with the star row underneath.
 *
 * Plain three.js on its own transparent canvas. Models come from scripts/build_rank_emblems.py
 * (`/models/ranks/e0..e7.glb`, `shared2.glb`); parts are found by name (`t3_wingL`, `t5_halo`, ...).
 * Every part knows the steps at which it is worn (`lo`..`hi`, 0 = VI ... 5 = I) and every material its worn
 * state (`dull`, `dullRough`), so one model per tier shows all of its six steps.
 * Nothing changes slide by itself: only `show()` does.
 */
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface RankSlide {
  /** Roman numeral on the banner; a star stands there on the emblems without divisions. */
  numeral: string;
  /** How ornate the emblem is: 0 (VI, plain and worn) to 5 (I). In Legend it grows with the stars. */
  step: number;
  /** Lit stars, 0 to 6. */
  stars: number;
  /** Past the last division the ladder has no cap: one big star and this count. */
  endless?: number;
}

export interface RankStageOptions {
  slides: readonly RankSlide[];
  index: number;
  reducedMotion?: boolean;
  /** A neighbouring emblem was clicked, or the stage was swiped. */
  onPick: (index: number) => void;
}

const TIERS = 8;
const STARS = 6;
const EMBLEM_Y = 0.2;
const STAR_Y = -1.2;
const COUNT_FONT = '700 136px Oswald';

/** Polish of the metal per step (the same numbers as POLISH in the Blender script). */
const POLISH: readonly (readonly number[])[] = [
  [0, 0.36, 0.6, 0.78, 0.9, 1],
  [0.04, 0.4, 0.62, 0.8, 0.91, 1],
  [0.12, 0.46, 0.66, 0.82, 0.92, 1],
  [0.24, 0.52, 0.7, 0.84, 0.93, 1],
  [0.34, 0.58, 0.74, 0.86, 0.94, 1],
  [0.92, 0.94, 0.95, 0.97, 0.99, 1],
];
const polishOf = (tier: number, step: number) => POLISH[tier]?.[step] ?? 1;
/** Share of the tier's light, rays and dust that a step gets. */
const liftOf = (tier: number, step: number) => (tier < 5 ? [0.08, 0.26, 0.45, 0.65, 0.84, 1.05][step] : tier === 5 ? 0.74 + 0.07 * step : 1.15);

interface TierLook {
  /** Rim light left / right, aura inner / outer, dust. */
  rimA: number;
  rimB: number;
  glow: number;
  halo: number;
  gem: number;
  dust: number;
  dust2: number;
  rays: number;
  ring: number;
  rise: number;
  swirl: number;
  specks: number;
  bolts: number;
}

const LOOKS: readonly TierLook[] = [
  { rimA: 0x5fc7ff, rimB: 0xffb066, glow: 0xff9a3d, halo: 0x2b86b8, gem: 0xff9a1c, dust: 0xffc07a, dust2: 0x7fdcff, rays: 0.25, ring: 0.35, rise: 0.7, swirl: 0.2, specks: 0.35, bolts: 0 },
  { rimA: 0x7fc4ff, rimB: 0xdce9ff, glow: 0x6fb2ff, halo: 0x2b5fd0, gem: 0x3f8cff, dust: 0xe8f4ff, dust2: 0x7fc4ff, rays: 0.3, ring: 0.9, rise: 0.55, swirl: 0.55, specks: 0.45, bolts: 0 },
  { rimA: 0xffd27a, rimB: 0xff7a3c, glow: 0xffb020, halo: 0xe0561a, gem: 0xff7418, dust: 0xffe08a, dust2: 0xff9a4a, rays: 0.85, ring: 0.35, rise: 1.0, swirl: 0.3, specks: 0.7, bolts: 0 },
  { rimA: 0x5fe6ff, rimB: 0x8fa8ff, glow: 0x35dcff, halo: 0x3f63ff, gem: 0x22d6ff, dust: 0xc9fbff, dust2: 0x9db4ff, rays: 0.55, ring: 0.7, rise: 0.6, swirl: 0.9, specks: 0.8, bolts: 0 },
  { rimA: 0xc07bff, rimB: 0xff5fae, glow: 0xa845ff, halo: 0xff3d8a, gem: 0xb052ff, dust: 0xe3b0ff, dust2: 0xff7ac0, rays: 0.6, ring: 0.45, rise: 0.9, swirl: 1.2, specks: 0.85, bolts: 1 },
  { rimA: 0xffb84a, rimB: 0xff4a4a, glow: 0xffa51e, halo: 0xff2a1a, gem: 0xff1436, dust: 0xffd36a, dust2: 0xff5a2a, rays: 1.0, ring: 0.6, rise: 1.6, swirl: 0.7, specks: 1.0, bolts: 0.45 },
  { rimA: 0x8fc0ff, rimB: 0xffd27a, glow: 0xffd670, halo: 0x2f6dff, gem: 0x4a9bff, dust: 0xfff0b8, dust2: 0x8fc0ff, rays: 1.1, ring: 0.85, rise: 1.4, swirl: 1.0, specks: 1.0, bolts: 0.3 },
  { rimA: 0x5ff0ff, rimB: 0xffc89a, glow: 0x2fe0d8, halo: 0x1668ff, gem: 0x1ff0d0, dust: 0xd8fff8, dust2: 0xffd98a, rays: 0.85, ring: 0.8, rise: 1.5, swirl: 1.4, specks: 1.0, bolts: 0 },
];

/** Where the stones shine: x, y, z, size, first step, own colour. */
const GEM_GLOWS: readonly (readonly (readonly [number, number, number, number, number?, number?])[])[] = [
  [[0, 0.32, 0.35, 0.5, 3], [0, 0.84, 0.3, 0.45, 5]],
  [[0, 0, 0.45, 0.9, 1], [0, 0.95, 0.3, 0.4, 3]],
  [[0, 0.02, 0.4, 0.95, 1], [0, 0.7, 0.3, 0.45, 5]],
  [[0, 0, 0.42, 1.1], [0, 0.66, 0.3, 0.5, 5]],
  [[0, -0.03, 0.5, 1.5], [0, 0.67, 0.3, 0.5, 5]],
  [[0.135, -0.04, 0.5, 0.42], [-0.135, -0.04, 0.5, 0.42], [0, -0.585, 0.35, 0.45]],
  [
    [0, -0.12, 0.6, 1.5],
    ...([0xff9a4a, 0xdfeaff, 0xffd23a, 0x3ae6ff, 0xc06bff, 0xff3350] as const).map((tint, i) => {
      const a = ((150 - 24 * i) * Math.PI) / 180;
      return [Math.cos(a), Math.sin(a), 0.05, 0.42, 0, tint] as const;
    }),
  ],
  [[0, 0.5, 0.42, 0.9], [0, -0.36, 0.66, 0.8, 0, 0xffe8f0]],
];

/** Parts that turn behind the emblem: radians per second, or a slow sway for those that must stay upright. */
const TURNING: Readonly<Record<string, readonly [turn: number, sway: number]>> = {
  rays: [0.05, 0],
  burst: [0, 0.1],
  nova: [-0.045, 0],
  ice: [0.07, 0],
  ring: [0.08, 0],
  storm: [0, 0.035],
  halo: [0.09, 0],
  sun: [-0.05, 0],
  surf: [-0.13, 0],
};

/** Pairs of wings: name, beat, reach of the flap, delay. */
const WINGS = [
  ['wing', 1.4, 0.08, 0],
  ['wing2', 1.25, 0.06, 0.08],
  ['wing3', 1.1, 0.045, 0.16],
  ['plume', 1.5, 0.04, 0.12],
] as const;
const SIDES = [['R', 1], ['L', -1]] as const;
/** The little world of Vua Thế Giới is tilted, as it was built: 14 degrees back, then 16 to the side. */
const GLOBE_AXIS = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler((-14 * Math.PI) / 180, 0, (-16 * Math.PI) / 180, 'ZYX'));

interface Shine {
  uShade: { value: number };
  /** 0 = polished, 1 = nobody has touched it for years. */
  uWear: { value: number };
  uSweep: { value: number };
  uSweepTint: { value: THREE.Color };
  uCentre: { value: THREE.Vector2 };
  uRim: { value: THREE.Color };
}

/** A material with both of its ends: worn and polished. */
interface Paint {
  mat: THREE.MeshPhysicalMaterial;
  full: THREE.Color;
  dull: THREE.Color;
  rough: number;
  dullRough: number;
  emissive: number;
  env: number;
}

interface TierModel {
  root: THREE.Group;
  paints: Paint[];
  step: number;
  polish: number;
  lift: number;
  parts: Record<string, THREE.Object3D>;
  home: Map<THREE.Object3D, THREE.Vector3>;
  numeral: THREE.Object3D | null;
  numeralText: string;
  crystals: THREE.Object3D[];
  /** Soft light over the stones. */
  glows: { sprite: THREE.Sprite; lo: number }[];
  shine: Shine;
  /** Spots that may glint: a part and a point on it. */
  spots: { part: THREE.Object3D; owner: THREE.Object3D; at: THREE.Vector3 }[];
  /** Seconds since it came to the middle. */
  since: number;
  /** Value of `since` at which a part was put on; parts worn from the start are not in here. */
  born: Map<THREE.Object3D, number>;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Overshoots a little, then settles at 1. */
const pop = (time: number, delay: number, length: number) => {
  const t = clamp01((time - delay) / length) - 1;
  return 1 + 2.70158 * t * t * t + 1.70158 * t * t;
};

let draco: DRACOLoader | null = null;
function loader(): GLTFLoader {
  if (!draco) {
    draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
  }
  return new GLTFLoader().setDRACOLoader(draco);
}

/** A jeweller's window: soft boxes for the metal and many pin lights so that facets flash when they turn. */
function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(vec3(.05,.045,.06), vec3(.10,.13,.22), smoothstep(-.5,.9,h)); c += vec3(.20,.19,.22)*exp(-abs(h-.05)*9.); gl_FragColor = vec4(c, 1.); }',
    })
  );
  room.add(dome);
  const box = (x: number, y: number, z: number, w: number, h: number, power: number, tint: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  box(-8, 10, 11, 9, 4.5, 7.5, 0xfff4e2);
  box(11, 3, 9, 1.8, 11, 6, 0xffffff);
  box(-13, -1, 2, 1.6, 12, 4.5, 0xbfd9ff);
  box(0, 15, 1, 16, 4, 5, 0xffffff);
  box(1, -11, 8, 11, 2, 1.8, 0xffcf9a);
  box(12, 6, -9, 3, 8, 3, 0xffd9b0);
  // A dim card behind the camera, or everything flat and polished would mirror a black room.
  box(0, 3, 17, 26, 12, 0.6, 0xf4f6ff);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.399963;
    const y = 1 - (i / 25) * 1.5;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    box(Math.cos(a) * r * 17, y * 15, Math.sin(a) * r * 17, 0.75, 0.75, 34, i % 3 ? 0xffffff : 0xfff0cf);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.006, 0.1, 100);
  pmrem.dispose();
  room.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose();
  });
  return target;
}

function softDotTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (g) {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.25, 'rgba(255,255,255,.42)');
    fade.addColorStop(0.6, 'rgba(255,255,255,.1)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

function newShine(): Shine {
  return {
    uShade: { value: 1 },
    uWear: { value: 0 },
    uSweep: { value: -9 },
    uSweepTint: { value: new THREE.Color(0xffffff) },
    uCentre: { value: new THREE.Vector2() },
    uRim: { value: new THREE.Color(0x000000) },
  };
}

/** Light band that travels over the emblem, coloured edge light, and the dimming of the side slides. */
function addShine(material: THREE.MeshPhysicalMaterial, shine: Shine, occlusion = 1): void {
  const uOcclusion = { value: occlusion };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shine, { uOcclusion });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOwn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vOwn = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uShade; uniform float uSweep; uniform vec3 uSweepTint; uniform vec2 uCentre; uniform vec3 uRim; uniform float uOcclusion; uniform float uWear;
        varying vec3 vOwn;
        float spot(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float blotch(vec3 x){
          vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
          return mix(mix(mix(spot(i), spot(i + vec3(1,0,0)), f.x), mix(spot(i + vec3(0,1,0)), spot(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(spot(i + vec3(0,0,1)), spot(i + vec3(1,0,1)), f.x), mix(spot(i + vec3(0,1,1)), spot(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#ifdef USE_COLOR
          diffuseColor.rgb *= mix(vec3(1.), vColor.rgb, uOcclusion);
        #endif
        float tarnish = uWear < .01 ? 0. : uWear * smoothstep(.25, .75, blotch(vOwn * 6.) * .6 + blotch(vOwn * 21.) * .4);
        diffuseColor.rgb *= 1. - tarnish * .36;`
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = min(1., roughnessFactor + tarnish * .2);')
      .replace(
        '#include <opaque_fragment>',
        `{
          vec2 e = -vViewPosition.xy - uCentre;
          float along = e.x + e.y * .42 - uSweep;
          float band = exp(-along * along * 38.) + .45 * exp(-(along + .3) * (along + .3) * 160.);
          float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          outgoingLight += uSweepTint * band * (.12 + .9 * diffuseColor.rgb) * (.55 + .75 * metalnessFactor);
          outgoingLight += uRim * edge;
          float grey = dot(outgoingLight, vec3(.3, .59, .11));
          outgoingLight = mix(vec3(grey), outgoingLight, .55 + .45 * uShade) * uShade;
        }
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'rank-shine-3';
}

const GLOW_BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneFactor,
  // Leaves the canvas alpha alone, so light is added to the page behind it instead of covering it.
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

export class RankStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, 1, 0.5, 40);
  private readonly models: (TierModel | null)[] = Array.from({ length: TIERS }, () => null);
  private readonly loading = new Map<number, Promise<void>>();
  private readonly env: THREE.WebGLRenderTarget;
  private readonly softDot = softDotTexture();
  private readonly rimA = new THREE.DirectionalLight(0xffffff, 3.2);
  private readonly rimB = new THREE.DirectionalLight(0xffffff, 3.2);
  private readonly aura: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly glints: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly glintLife: { model: TierModel | null; spot: number; age: number; length: number; size: number; free?: THREE.Vector3 }[] = [];
  private readonly bolts: Bolts;
  private readonly starRow = new THREE.Group();
  private readonly starSlots: { star: THREE.Object3D; socket: THREE.Object3D; lit: boolean }[] = [];
  private readonly starShine = newShine();
  private bigStar: THREE.Object3D | null = null;
  private countLabel: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private countText = '';
  private glyphs: { I: THREE.Object3D; V: THREE.Object3D; star: THREE.Object3D } | null = null;
  private slides: readonly RankSlide[];
  private index: number;
  private cursor: number;
  private cursorSpeed = 0;
  private starsSince = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private visible = true;
  private disposed = false;
  private sweepAt = 0.5;
  private readonly pointer = { inside: false, x: 0, y: 0, down: false, id: -1, startX: 0, startY: 0, lastX: 0, moved: 0, touch: false, at: 0 };
  private yaw = 0;
  private yawSpeed = 0;
  private pitch = 0;
  private spacing = 2.3;
  /** How many slides away an emblem is still drawn: two on wide stages, one on narrow ones. */
  private reach = 1.85;
  private readonly cleanups: (() => void)[] = [];
  private readonly reduced: boolean;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: RankStageOptions
  ) {
    this.slides = options.slides;
    this.index = options.index;
    this.cursor = options.index;
    this.reduced = options.reducedMotion ?? false;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;';
    host.appendChild(canvas);

    this.env = studioEnvironment(this.renderer);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.95;
    const key = new THREE.DirectionalLight(0xfff3df, 1.5);
    key.position.set(-2.4, 3.6, 5);
    this.rimA.position.set(-4, 1.2, -3.2);
    this.rimB.position.set(4, 0.6, -3.2);
    this.scene.add(key, this.rimA, this.rimB);

    this.aura = this.makeAura();
    this.dust = this.makeDust();
    this.glints = this.makeGlints();
    this.bolts = new Bolts();
    this.scene.add(this.aura, this.dust, this.glints, this.bolts.mesh, this.starRow);
    this.applyLook(1);

    this.listen(canvas);
    this.resize();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1]?.isIntersecting ?? true;
      this.wake();
    });
    io.observe(host);
    const onVis = () => this.wake();
    document.addEventListener('visibilitychange', onVis);
    this.cleanups.push(() => ro.disconnect(), () => io.disconnect(), () => document.removeEventListener('visibilitychange', onVis));
  }

  /** Resolves once the first emblem can be drawn; its neighbours follow. */
  async load(): Promise<void> {
    const first = this.index;
    const shared = loader().loadAsync('/models/ranks/shared2.glb').then((gltf) => {
      if (!this.disposed) this.addStars(gltf.scene);
    });
    // The number of Legend stars is drawn at once and again when its font has arrived.
    void document.fonts?.load(COUNT_FONT, '× 0123456789').then(() => {
      const text = this.countText;
      this.countText = '';
      if (this.disposed || !text) return;
      this.setCount(text);
      this.wake();
    }, () => undefined);
    await Promise.all([shared, this.loadTier(first)]);
    if (this.disposed) return;
    this.wake();
    void this.loadAround();
  }

  /** The emblems that stand next to the middle one. Those further away wait until the player turns to them. */
  private async loadAround(): Promise<void> {
    const at = this.index;
    for (const d of [0, 1, -1, 2, -2]) {
      const i = at + d;
      if (i < 0 || i >= TIERS || Math.abs(d) > this.reach) continue;
      await this.loadTier(i).catch(() => undefined);
      if (this.disposed || at !== this.index) return;
    }
  }

  setSlides(slides: readonly RankSlide[]): void {
    const before = this.slides[this.index];
    this.slides = slides;
    this.models.forEach((m, i) => {
      if (!m) return;
      this.setNumeral(m, slides[i]?.numeral ?? '');
      if (!this.setStep(m, i, slides[i]?.step ?? 0) || i !== this.index || this.reduced) return;
      this.flash = 0.25 + m.step * 0.11;
      this.sweepAt = this.time + 0.3;
      this.burst(4 + m.step * 3);
    });
    const now = slides[this.index];
    if (before?.stars !== now?.stars || before?.endless !== now?.endless || before?.numeral !== now?.numeral) this.setStars();
    this.wake();
  }

  show(index: number): void {
    const next = Math.max(0, Math.min(TIERS - 1, index));
    if (next === this.index) return;
    this.index = next;
    if (this.reduced) this.cursor = next;
    const model = this.models[next];
    if (model) {
      model.since = this.reduced ? 9 : 0;
      model.born.clear();
    }
    void this.loadAround();
    this.sweepAt = this.time + 0.45;
    this.setStars();
    this.wake();
  }

  /** One turn with a burst of sparkles. */
  flourish(): void {
    if (this.reduced) return;
    this.yawSpeed += 9.5;
    this.sweepAt = this.time;
    this.burst(16);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((fn) => fn());
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        (mat as THREE.MeshBasicMaterial).map?.dispose();
        mat.dispose();
      }
    });
    this.env.dispose();
    this.softDot.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ------------------------------------------------------------------ building

  private loadTier(i: number): Promise<void> {
    let job = this.loading.get(i);
    if (!job) {
      job = loader()
        .loadAsync(`/models/ranks/e${i}.glb`)
        .then((gltf) => {
          if (this.disposed) return;
          this.models[i] = this.buildTier(i, gltf.scene);
          this.setNumeral(this.models[i]!, this.slides[i]?.numeral ?? '');
          this.wake();
        });
      job.catch(() => this.loading.delete(i));
      this.loading.set(i, job);
    }
    return job;
  }

  private buildTier(i: number, source: THREE.Group): TierModel {
    const shine = newShine();
    const look = LOOKS[i];
    shine.uRim.value.set(look.rimA).multiplyScalar(0.32);
    shine.uSweepTint.value.set(0xffffff).lerp(new THREE.Color(look.rimB), 0.25).multiplyScalar(0.85);
    const materials = new Map<string, Paint>();
    const root = new THREE.Group();
    const parts: Record<string, THREE.Object3D> = {};
    const home = new Map<THREE.Object3D, THREE.Vector3>();
    const top = source.getObjectByName(`t${i}`) ?? source;
    for (const child of [...top.children]) {
      const name = child.name.replace(`t${i}_`, '');
      parts[name] = child;
      home.set(child, child.position.clone());
      root.add(child);
    }
    const spots: TierModel['spots'] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const role = (mesh.material as THREE.Material).name.replace(`t${i}_`, '');
      let paint = materials.get(role);
      if (!paint) {
        paint = this.material(role, mesh.material as THREE.MeshPhysicalMaterial, shine, look);
        materials.set(role, paint);
      }
      (mesh.material as THREE.Material).dispose();
      mesh.material = paint.mat;
      if (role === 'gem' || role === 'gem_hi' || role === 'glass') mesh.renderOrder = 3;
      let owner: THREE.Object3D = mesh;
      while (owner.parent && owner.parent !== root) owner = owner.parent;
      this.pickSpots(mesh, owner, role, spots);
    });
    const crystals: THREE.Object3D[] = [];
    if (parts.crystal) {
      for (let c = 0; c < 7; c++) {
        const copy = parts.crystal.clone();
        copy.userData = { ...parts.crystal.userData };
        crystals.push(copy);
        root.add(copy);
      }
      parts.crystal.visible = false;
    }
    const glows = GEM_GLOWS[i].map(([x, y, z, size, lo = 0, tint = look.gem]) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ ...GLOW_BLEND, map: this.softDot, color: tint }));
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(size);
      sprite.renderOrder = 4;
      root.add(sprite);
      return { sprite, lo };
    });
    root.visible = false;
    this.scene.add(root);
    const model: TierModel = {
      root,
      paints: [...materials.values()],
      step: -1,
      polish: 1,
      lift: 1,
      parts,
      home,
      numeral: null,
      numeralText: '',
      crystals,
      glows,
      shine,
      spots,
      since: i === this.index && !this.reduced ? 0 : 9,
      born: new Map(),
    };
    this.setStep(model, i, this.slides[i]?.step ?? 0);
    return model;
  }

  /** Shows the ornaments of a step and polishes the metal to match. True when something changed. */
  private setStep(m: TierModel, tier: number, wanted: number): boolean {
    const step = Math.max(0, Math.min(5, Math.round(wanted)));
    if (m.step === step) return false;
    m.step = step;
    m.polish = polishOf(tier, step);
    m.lift = liftOf(tier, step);
    const worn = (o: THREE.Object3D) => step >= ((o.userData.lo as number | undefined) ?? 0) && step <= ((o.userData.hi as number | undefined) ?? 5);
    for (const [name, o] of Object.entries(m.parts)) {
      const on = name !== 'crystal' && worn(o);
      // The new ornaments grow in place, so the player sees what this step adds.
      if (on && !o.visible) m.born.set(o, m.since);
      o.visible = on;
    }
    for (const c of m.crystals) {
      if (worn(c) && !c.visible) m.born.set(c, m.since);
      c.visible = worn(c);
    }
    for (const g of m.glows) g.sprite.visible = step >= g.lo;
    const k = m.polish;
    m.shine.uWear.value = 1 - k;
    m.shine.uRim.value.set(LOOKS[tier].rimA).multiplyScalar(0.32 * Math.min(1.1, m.lift + 0.1));
    for (const p of m.paints) {
      p.mat.color.copy(p.dull).lerp(p.full, k);
      p.mat.roughness = mix(p.dullRough, p.rough, k);
      p.mat.emissiveIntensity = p.emissive * k * k;
      p.mat.envMapIntensity = p.env * mix(0.95, 1, k);
    }
    return true;
  }

  private material(role: string, from: THREE.MeshPhysicalMaterial, shine: Shine, look: TierLook): Paint {
    const m = new THREE.MeshPhysicalMaterial({
      name: role,
      color: from.color.clone(),
      metalness: from.metalness,
      roughness: Math.max(0.06, from.roughness),
      emissive: from.emissive.clone(),
      emissiveIntensity: from.emissiveIntensity,
      clearcoat: from.clearcoat ?? 0,
      clearcoatRoughness: 0.06,
      vertexColors: true,
    });
    const clear = role === 'gem' || role === 'gem_hi' || role === 'glass';
    const dull = new THREE.Color((from.userData.dull as string | undefined) ?? '#777777');
    if (clear) {
      // The cut stone on top: almost clear, but its reflections are drawn at full strength.
      m.color.multiplyScalar(0.12);
      m.metalness = 0;
      m.roughness = 0.03;
      m.clearcoat = 0;
      m.ior = role === 'glass' ? 1.7 : 2.1;
      if (role !== 'glass') m.specularColor.set(look.gem).lerp(new THREE.Color(0xffffff), 0.3);
      m.vertexColors = false;
      m.transparent = true;
      m.opacity = role === 'gem_hi' ? 0.3 : 0.1;
      m.depthWrite = false;
      m.blending = THREE.CustomBlending;
      m.blendSrc = THREE.OneFactor;
      m.blendDst = THREE.OneMinusSrcAlphaFactor;
      m.envMapIntensity = role === 'glass' ? 0.9 : 1.5;
    } else if (role === 'gem_back' || role === 'gem_dark') {
      m.color.lerp(new THREE.Color(look.gem), 0.5);
      m.emissive.copy(m.color);
      m.emissiveIntensity = role === 'gem_back' ? 0.75 : 0.3;
      m.metalness = 0.8;
      m.envMapIntensity = 1.6;
      m.vertexColors = false;
    } else if (/^q\d$/.test(role)) {
      m.emissive.copy(m.color);
      m.emissiveIntensity = 0.6;
      m.envMapIntensity = 1.6;
      m.vertexColors = false;
    } else if (role === 'blade' || role === 'metal' || role === 'gold') {
      m.envMapIntensity = 1.25;
    }
    // Occlusion is stored per corner; on wide flat enamel it would spread into dark streaks.
    addShine(m, shine, role.startsWith('enamel') || role === 'sea' ? 0.12 : 0.8);
    return {
      mat: m,
      full: m.color.clone(),
      dull: clear ? m.color.clone().multiplyScalar(0.5) : dull,
      rough: m.roughness,
      dullRough: clear ? 0.12 : ((from.userData.dullRough as number | undefined) ?? 0.55),
      emissive: m.emissiveIntensity,
      env: m.envMapIntensity,
    };
  }

  private pickSpots(mesh: THREE.Mesh, owner: THREE.Object3D, role: string, out: TierModel['spots']): void {
    if (!/^(metal|gold|gem|gem_hi|blade|leaf|pearl|enamel2|feather|foam|q\d)$/.test(role)) return;
    const pos = mesh.geometry.getAttribute('position');
    const nor = mesh.geometry.getAttribute('normal');
    if (!pos || !nor) return;
    const want = role.startsWith('gem') ? 14 : 9;
    // A part with one material is a mesh itself, one with several is a group of meshes.
    for (let tries = 0, got = 0; tries < 90 && got < want; tries++) {
      const k = Math.floor(Math.random() * pos.count);
      if (nor.getZ(k) < 0.35) continue;
      out.push({ part: mesh, owner, at: new THREE.Vector3(pos.getX(k), pos.getY(k), pos.getZ(k) + 0.015) });
      got++;
    }
  }

  private setNumeral(model: TierModel, text: string): void {
    const anchor = model.parts.num;
    if (!this.glyphs || !anchor || model.numeralText === text) return;
    model.numeral?.removeFromParent();
    const group = new THREE.Group();
    if (text === '★') {
      const star = this.glyphs.star.clone();
      star.scale.setScalar(0.135);
      star.position.z = 0.02;
      group.add(star);
    }
    const advance = { I: 0.125, V: 0.255 } as const;
    const chars = [...text].filter((c): c is 'I' | 'V' => c === 'I' || c === 'V');
    let x = -chars.reduce((sum, c) => sum + advance[c], 0) / 2;
    for (const c of chars) {
      const glyph = this.glyphs[c].clone();
      glyph.position.set(x + advance[c] / 2, 0, 0);
      x += advance[c];
      group.add(glyph);
    }
    anchor.add(group);
    model.numeral = group;
    model.numeralText = text;
  }

  private addStars(shared: THREE.Object3D): void {
    const plain = new Map<string, THREE.MeshPhysicalMaterial>();
    this.starShine.uRim.value.set(0x000000);
    shared.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const from = mesh.material as THREE.MeshPhysicalMaterial;
      let m = plain.get(from.name);
      if (!m) {
        m = new THREE.MeshPhysicalMaterial({
          name: from.name,
          color: from.color,
          metalness: from.metalness,
          roughness: Math.max(0.08, from.roughness),
          emissive: from.emissive,
          emissiveIntensity: from.emissiveIntensity,
          envMapIntensity: 1.25,
        });
        if (from.name === 's_star' || from.name === 's_star2') {
          m.emissive.set(0xff8a00);
          m.emissiveIntensity = 0.16;
        } else if (from.name === 's_num') {
          m.color.set(0xffdf94);
          m.metalness = 0.85;
          m.emissiveIntensity = 0.14;
        }
        addShine(m, this.starShine);
        plain.set(from.name, m);
      }
      mesh.material = m;
    });
    const part = (name: string) => {
      const o = shared.getObjectByName(name);
      if (!o) throw new Error(`rank emblems: ${name} is missing`);
      o.removeFromParent();
      o.position.set(0, 0, 0);
      return o;
    };
    const star = part('s_star');
    this.glyphs = { I: part('s_num_I'), V: part('s_num_V'), star };
    const socket = part('s_socket');
    for (let i = 0; i < STARS; i++) {
      const slot = { star: star.clone(), socket: socket.clone(), lit: false };
      const k = i - (STARS - 1) / 2;
      for (const o of [slot.star, slot.socket]) {
        o.position.set(k * 0.46, 0.024 * k * k, 0.35);
        o.rotation.z = k * 0.05;
        this.starRow.add(o);
      }
      this.starSlots.push(slot);
    }
    this.bigStar = star.clone();
    this.bigStar.visible = false;
    this.starRow.add(this.bigStar);
    this.starRow.position.y = STAR_Y;
    this.models.forEach((m, i) => m && this.setNumeral(m, this.slides[i]?.numeral ?? ''));
    this.setStars();
  }

  private setStars(): void {
    const slide = this.slides[this.index];
    if (!slide || !this.starSlots.length) return;
    this.starsSince = this.reduced ? 9 : 0;
    const endless = slide.endless !== undefined;
    this.starSlots.forEach((slot, i) => {
      slot.lit = i < slide.stars;
      slot.star.visible = !endless && slot.lit;
      slot.socket.visible = !endless && !slot.lit;
    });
    if (this.bigStar) this.bigStar.visible = endless;
    if (endless) this.setCount(`× ${slide.endless}`);
    if (this.countLabel) this.countLabel.visible = endless;
  }

  private setCount(text: string): void {
    if (this.countText === text) return;
    this.countText = text;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.font = `${COUNT_FONT}, "Arial Narrow", sans-serif`;
    g.textBaseline = 'middle';
    const fill = g.createLinearGradient(0, 30, 0, 165);
    fill.addColorStop(0, '#fffbe0');
    fill.addColorStop(0.5, '#ffd24a');
    fill.addColorStop(1, '#e07a12');
    g.lineJoin = 'round';
    g.lineWidth = 16;
    g.strokeStyle = '#3a1604';
    g.strokeText(text, 14, 100);
    g.fillStyle = fill;
    g.fillText(text, 14, 100);
    const width = g.measureText(text).width + 28;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    if (!this.countLabel) {
      this.countLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(1.44, 0.54),
        new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })
      );
      this.starRow.add(this.countLabel);
    } else {
      this.countLabel.material.map?.dispose();
      this.countLabel.material.map = map;
    }
    const wide = (width / 512) * 1.44;
    const left = -(0.62 + wide) / 2;
    this.bigStar?.position.set(left + 0.3, 0.07, 0.35);
    this.countLabel.position.set(left + 0.62 + 0.72, 0.05, 0.42);
  }

  private makeAura(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.ShaderMaterial({
        ...GLOW_BLEND,
        uniforms: {
          uTime: { value: 0 },
          uGlow: { value: new THREE.Color() },
          uHalo: { value: new THREE.Color() },
          uRays: { value: 0 },
          uRing: { value: 0 },
          uLift: { value: 1 },
          uFlash: { value: 0 },
        },
        vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `
          varying vec2 vP; uniform float uTime, uRays, uRing, uLift, uFlash; uniform vec3 uGlow, uHalo;
          float dash(float a, float n, float duty){ float f = abs(fract(a * n / 6.2831853) - .5) * 2.; return smoothstep(duty, duty - .12, f); }
          void main(){
            float r = length(vP); float a = atan(vP.y, vP.x);
            float glow = exp(-r * r * 9.);
            float wide = exp(-r * r * 3.2);
            float rays = .5 + .22 * sin(a * 9. + uTime * .31) + .2 * sin(a * 14. - uTime * .23) + .16 * sin(a * 5. + uTime * .17);
            rays = pow(clamp(rays, 0., 1.), 2.6) * smoothstep(.12, .3, r) * exp(-r * 3.1) * 2.6;
            float w = fwidth(r) * 1.2;
            float ringA = smoothstep(w, 0., abs(r - .455)) * dash(a + uTime * .10, 24., .72);
            float ringB = smoothstep(w, 0., abs(r - .485)) * dash(a - uTime * .07, 6., .86) * .8;
            float marks = smoothstep(.05, .0, abs(fract((a + uTime * .10) * 12. / 6.2831853) - .5) * .5) * smoothstep(.016, .0, abs(r - .47));
            float light = glow * (.55 * uLift + .5 * uFlash * uLift) + wide * (.16 + .2 * uFlash) * (.25 + .75 * uLift);
            vec3 c = uGlow * (light + rays * uRays * (.55 + uFlash)) + uHalo * (wide * .22 * (.3 + .7 * uLift) + rays * uRays * .4);
            c += mix(uGlow, vec3(1.), .35) * (ringA * .5 + ringB * .45 + marks * .5) * uRing;
            c *= smoothstep(1., .62, r) * smoothstep(-.52, -.3, vP.y) * smoothstep(.46, .3, vP.y);
            gl_FragColor = vec4(c, 1.);
          }`,
      })
    );
    mesh.position.set(0, EMBLEM_Y, -3.1);
    mesh.renderOrder = -5;
    return mesh;
  }

  private makeDust(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const count = 110;
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        ...GLOW_BLEND,
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 1 },
          uRise: { value: 1 },
          uTurn: { value: 0 },
          uAmount: { value: 1 },
          uA: { value: new THREE.Color() },
          uB: { value: new THREE.Color() },
        },
        vertexShader: `
          attribute vec4 aSeed; uniform float uTime, uPx, uRise, uTurn, uAmount; uniform vec3 uA, uB; varying vec3 vC; varying float vK;
          void main(){
            float life = fract(aSeed.x + uRise * (.35 + .65 * aSeed.y));
            float a = aSeed.z * 6.2831853 + uTurn * (.35 + .65 * aSeed.w) + life * 1.4;
            float r = mix(.55, 1.75, sqrt(aSeed.w));
            vec3 p = vec3(cos(a) * r, mix(-1.25, 1.75, life), sin(a) * r * .8 - .1);
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            float tw = .5 + .5 * sin(uTime * (2.5 + 5. * aSeed.y) + aSeed.z * 50.);
            vK = smoothstep(0., .14, life) * smoothstep(1., .62, life) * (.25 + .75 * tw) * step(aSeed.w * .999, uAmount);
            vC = mix(uA, uB, step(.62, aSeed.y));
            gl_PointSize = uPx * mix(.05, .13, aSeed.x * aSeed.x) / -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vC; varying float vK;
          void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); float k = exp(-d * 5.) + .8 * exp(-d * 40.); gl_FragColor = vec4(mix(vC, vec3(1.), exp(-d * 30.) * .7) * k * vK, 1.); }`,
      })
    );
    points.frustumCulled = false;
    points.renderOrder = 4;
    return points;
  }

  private makeGlints(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const count = 34;
    for (let i = 0; i < count; i++) this.glintLife.push({ model: null, spot: 0, age: 1, length: 0, size: 1 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLook', new THREE.BufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        ...GLOW_BLEND,
        depthTest: false,
        uniforms: { uPx: { value: 1 }, uTint: { value: new THREE.Color(0xffffff) } },
        vertexShader:
          'attribute vec2 aLook; uniform float uPx; varying float vK; varying float vR; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vK = aLook.x; vR = aLook.y; gl_PointSize = uPx * .62 * aLook.x / -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `
          varying float vK; varying float vR; uniform vec3 uTint;
          void main(){
            vec2 p = gl_PointCoord * 2. - 1.; float c = cos(vR), s = sin(vR); p = mat2(c, -s, s, c) * p;
            float r = length(p);
            float star = exp(-abs(p.x) * 26.) * exp(-abs(p.y) * 3.6) + exp(-abs(p.y) * 26.) * exp(-abs(p.x) * 3.6);
            float core = exp(-r * r * 46.);
            float k = (star + core * 1.6 + exp(-r * 5.5) * .22) * smoothstep(1., .55, r) * min(1., vK * 1.6);
            gl_FragColor = vec4(mix(uTint, vec3(1.), clamp(star + core, 0., 1.)) * k, 1.);
          }`,
      })
    );
    points.frustumCulled = false;
    points.renderOrder = 6;
    return points;
  }

  // ------------------------------------------------------------------ input

  private listen(canvas: HTMLCanvasElement): void {
    const p = this.pointer;
    const place = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      p.x = ((e.clientX - box.left) / Math.max(1, box.width)) * 2 - 1;
      p.y = 1 - ((e.clientY - box.top) / Math.max(1, box.height)) * 2;
    };
    const move = (e: PointerEvent) => {
      place(e);
      p.inside = true;
      if (p.down && e.pointerId === p.id) {
        const dx = e.clientX - p.lastX;
        p.lastX = e.clientX;
        p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.startX, e.clientY - p.startY));
        if (!p.touch && p.moved > 5) {
          this.yaw += dx * 0.013;
          this.yawSpeed = dx * 0.7;
        }
      }
      canvas.style.cursor = p.down ? 'grabbing' : this.hit() === this.index ? 'grab' : this.hit() >= 0 ? 'pointer' : 'default';
    };
    const down = (e: PointerEvent) => {
      place(e);
      Object.assign(p, { down: true, id: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, moved: 0, touch: e.pointerType === 'touch', at: performance.now() });
      canvas.setPointerCapture(e.pointerId);
    };
    const up = (e: PointerEvent) => {
      if (!p.down || e.pointerId !== p.id) return;
      place(e);
      p.down = false;
      const dx = e.clientX - p.startX;
      if (p.touch && Math.abs(dx) > 42) {
        const next = this.index + (dx < 0 ? 1 : -1);
        if (next >= 0 && next < TIERS) this.options.onPick(next);
      } else if (p.moved < 7) {
        const hit = this.hit();
        if (hit === this.index) this.flourish();
        else if (hit >= 0) this.options.onPick(hit);
      }
      if (p.touch) p.inside = false;
    };
    const leave = () => {
      p.inside = false;
    };
    const cancel = () => {
      p.down = false;
      p.inside = false;
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointercancel', cancel);
  }

  /** Index of the emblem under the pointer, or -1. */
  private hit(): number {
    const v = new THREE.Vector3();
    let best = -1;
    let near = Infinity;
    this.models.forEach((m, i) => {
      if (!m?.root.visible) return;
      v.copy(m.root.position).project(this.camera);
      const dy = (this.pointer.y - v.y) / (m.root.scale.x * 0.72);
      const dx = ((this.pointer.x - v.x) * this.camera.aspect) / (m.root.scale.x * 0.74);
      const d = dx * dx + dy * dy;
      if (d < 1 && d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  }

  // ------------------------------------------------------------------ frame

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const span = 2 * Math.tan(THREE.MathUtils.degToRad(13));
    const distance = Math.max(3.16 / span, 3.1 / (span * aspect));
    this.camera.position.set(0, 0.1, distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    const half = (span * distance * aspect) / 2;
    this.spacing = Math.max(1.75, Math.min(2.75, half - 0.55));
    this.reach = half > 4.2 ? 2.85 : 1.85;
    const px = (h * this.renderer.getPixelRatio()) / span;
    this.dust.material.uniforms.uPx.value = px;
    this.glints.material.uniforms.uPx.value = px;
    this.wake();
  }

  private wake(): void {
    if (this.disposed || this.raf || !this.visible || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    if (this.disposed || !this.visible || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.step(dt);
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Advances the stage and draws it once. */
  step(dt: number): void {
    this.time += dt;
    this.starsSince += dt;
    const t = this.time;
    this.cursorSpeed += ((this.index - this.cursor) * 95 - this.cursorSpeed * 16) * dt;
    this.cursor += this.cursorSpeed * dt;
    if (Math.abs(this.index - this.cursor) < 0.0004 && Math.abs(this.cursorSpeed) < 0.002) this.cursor = this.index;

    // Spin eases back to the nearest front view; hovering leans the emblem towards the pointer.
    const p = this.pointer;
    if (!p.down) {
      const front = Math.round((this.yaw + this.yawSpeed * 0.22) / (Math.PI * 2)) * Math.PI * 2;
      this.yawSpeed += ((front - this.yaw) * 26 - this.yawSpeed * 6.2) * dt;
      this.yaw += this.yawSpeed * dt;
    }
    const lean = p.inside && (!p.down || p.touch) ? 1 : 0;
    const swipe = p.down && p.touch ? (p.lastX - p.startX) * 0.004 : 0;
    this.pitch += ((lean ? -p.y * 0.2 : 0) - this.pitch) * Math.min(1, dt * 7);
    const idle = this.reduced ? 0 : 1;
    const sway = Math.sin(t * 0.8) * 0.13 * idle + (lean ? p.x * 0.3 : 0) + swipe;

    this.applyLook(Math.min(1, dt * 5));
    this.scene.environmentRotation.y = (Math.sin(t * 0.5) * 0.55 + this.yaw * 0.12) * (idle || 0.2);
    if (idle && t > this.sweepAt + 1.5) this.sweepAt = t + 2.6;
    const sweep = mix(-1.9, 2.2, clamp01((t - this.sweepAt) / 1.15));

    this.models.forEach((m, i) => {
      if (!m) return;
      const a = i - this.cursor;
      const far = Math.abs(a);
      m.root.visible = far < this.reach;
      if (!m.root.visible) return;
      const near = clamp01(1 - far);
      const side = Math.min(1, far);
      m.since += dt;
      m.root.position.set(Math.sign(a) * (side * this.spacing + Math.max(0, far - 1) * 2.35), EMBLEM_Y - side * 0.1 + Math.sin(t * 1.15 + i) * 0.022 * idle, -side * 1.5 - Math.max(0, far - 1) * 1.2);
      // A plain emblem has no rays around it: it stands a little closer, and still looks smaller than a rich one.
      const size = i < 5 ? 1.02 - m.step * 0.022 : i === 5 ? 0.92 : 0.9;
      m.root.scale.setScalar((mix(0.6, 1, near) - Math.max(0, far - 1) * 0.1) * size * clamp01((this.reach - far) * 4));
      m.root.rotation.set(this.pitch * near + 0.02, (this.yaw + sway) * near - a * 0.42, 0);
      m.shine.uShade.value = mix(0.42, 1, near * near) - Math.max(0, far - 1) * 0.16;
      m.shine.uSweep.value = i === this.index ? sweep : -9;
      m.shine.uCentre.value.set(m.root.position.x, m.root.position.y - this.camera.position.y + 0.1);
      this.pose(i, m, t * idle, m.since);
    });
    this.poseStars(t * idle);

    const u = this.aura.material.uniforms;
    u.uTime.value = t * idle;
    this.flash *= Math.exp(-dt * 3.2);
    u.uFlash.value = Math.max(this.flash, Math.exp(-(this.models[this.index]?.since ?? 9) * 3.2));
    this.dust.visible = idle > 0;
    this.dust.material.uniforms.uTime.value = t;
    if (idle) this.moveGlints(dt);
    this.bolts.update(dt, this.reduced ? 0 : this.look.bolts * clamp01(this.lift * 1.4 - 0.4), EMBLEM_Y);
    this.renderer.render(this.scene, this.camera);
  }

  private readonly look = { rays: 0, ring: 0, rise: 1, swirl: 0, specks: 0, bolts: 0 };
  /** Light of the step in the middle, eased from one slide to the next. */
  private lift = 0.5;
  /** Flash behind the emblem when it takes on another step. */
  private flash = 0;

  private applyLook(k: number): void {
    const to = LOOKS[this.index];
    const lift = liftOf(this.index, Math.max(0, Math.min(5, this.slides[this.index]?.step ?? 0)));
    this.lift = mix(this.lift, lift, k);
    this.rimA.intensity = this.rimB.intensity = 3.2 * mix(0.3, 1.08, this.lift);
    this.scene.environmentIntensity = 0.95 * mix(0.74, 1.03, this.lift);
    const c = new THREE.Color();
    this.rimA.color.lerp(c.set(to.rimA), k);
    this.rimB.color.lerp(c.set(to.rimB), k);
    const a = this.aura.material.uniforms;
    a.uGlow.value.lerp(c.set(to.glow), k);
    a.uHalo.value.lerp(c.set(to.halo), k);
    const l = this.look;
    for (const key of ['rays', 'ring', 'rise', 'swirl', 'specks', 'bolts'] as const) l[key] = mix(l[key], to[key], k);
    a.uRays.value = l.rays * this.lift;
    a.uRing.value = l.ring * this.lift;
    a.uLift.value = this.lift;
    const d = this.dust.material.uniforms;
    d.uA.value.lerp(c.set(to.dust), k);
    d.uB.value.lerp(c.set(to.dust2), k);
    d.uAmount.value = l.specks * this.lift;
    d.uRise.value += l.rise * 0.0024 * (k === 1 ? 0 : 1);
    d.uTurn.value += l.swirl * 0.006;
    this.glints.material.uniforms.uTint.value.lerp(c.set(to.dust), k);
    this.bolts.tint(c.set(to.rimA), k);
  }

  /** Every emblem builds itself up when it comes to the middle, then keeps moving a little. */
  private pose(i: number, m: TierModel, t: number, e: number): void {
    /** Only what is worn at this step moves. */
    const at = (name: string) => {
      const o = m.parts[name];
      return o?.visible ? o : undefined;
    };
    const home = (o: THREE.Object3D) => m.home.get(o)!;
    const age = (o: THREE.Object3D) => e - (m.born.get(o) ?? 0);
    const grow = (name: string, from: number, delay: number, length: number) => {
      const o = at(name);
      if (o) o.scale.setScalar(mix(from, 1, pop(age(o), delay, length)));
    };
    for (const [name, beat, power, late] of WINGS) {
      const flap = Math.sin(t * beat + late * 6);
      for (const [side, s] of SIDES) {
        const o = at(name + side);
        if (!o) continue;
        const g = pop(age(o), 0.08 + late, 0.75);
        o.rotation.set(0, s * ((1 - g) * 1.35 + flap * power), s * ((1 - g) * -0.5 + flap * power * 0.35));
      }
    }
    for (const name of ['banner', 'banner2', 'plate']) {
      const o = at(name);
      if (o) o.scale.set(mix(0.25, 1, pop(age(o), 0.18, 0.5)), mix(0.6, 1, clamp01((age(o) - 0.1) * 4)), 1);
    }
    if (m.numeral) m.numeral.scale.setScalar(1.05 * Math.max(0.001, pop(e, 0.42, 0.42)));
    for (const name of ['crown', 'crown2', 'crest', 'shell']) {
      const o = at(name);
      if (!o || (i === 7 && name === 'shell')) continue;
      const h = home(o);
      o.position.set(h.x, h.y + (1 - pop(age(o), 0.26, 0.55)) * 0.55 + Math.sin(t * 1.4) * 0.007, h.z);
      o.rotation.z = Math.sin(t * 0.9) * 0.018;
    }
    for (const name of ['sword', 'oar']) {
      for (const [side, s] of SIDES) {
        const o = at(name + side);
        if (o) o.rotation.z = s * (1 - pop(age(o), 0.12, 0.6)) * -1.15 + s * Math.sin(t * 0.8) * 0.012;
      }
    }
    for (const name in TURNING) {
      const o = at(name);
      if (!o) continue;
      const [turn, sway] = TURNING[name];
      o.rotation.z = t * turn + Math.sin(t * 0.3) * sway + (1 - pop(age(o), 0, 0.95)) * 1.4;
      o.scale.setScalar(mix(0.35, 1, pop(age(o), 0, 0.7)));
    }
    for (const name of ['laurel', 'kelp', 'waves', 'coral', 'arch', 'frost', 'tusks']) grow(name, 0.7, 0.16, 0.5);
    const beatGem = 1 + Math.sin(t * 2.1) * 0.012;
    const light = (0.34 + 0.14 * Math.sin(t * 2.1) + 0.9 * Math.exp(-Math.max(0, e - 0.35) * 4) * clamp01(e * 6)) * m.shine.uShade.value * mix(0.15, 1, m.polish);
    for (const g of m.glows) g.sprite.material.opacity = light;
    if (m.crystals[0]?.visible) {
      const open = pop(age(m.crystals[0]), 0.1, 0.9);
      m.crystals.forEach((c, k) => {
        const a = (k / m.crystals.length) * Math.PI * 2 + t * 0.55;
        const r = 1.28 * open;
        c.position.set(Math.cos(a) * r, 0.08 + Math.sin(a) * 0.3 + Math.sin(t * 1.7 + k) * 0.04, Math.sin(a) * r * 0.75);
        c.rotation.set(Math.sin(t + k) * 0.3, t * 1.1 + k, 0.35);
        c.scale.setScalar((0.75 + 0.3 * ((k * 37) % 5) * 0.25) * Math.max(0.001, open));
      });
    }
    const rise = at('trident');
    if (rise) rise.position.y = home(rise).y - (1 - pop(age(rise), 0.2, 0.6)) * 0.75 + Math.sin(t * 1.2) * 0.01;
    if (i === 0) {
      const swing = Math.sin(t * 1.25) * 0.055 + (1 - pop(e, 0.05, 0.9)) * 0.9;
      for (const name of ['anchor', 'gem']) {
        const o = at(name);
        if (o) o.rotation.z = swing;
      }
      const rope = at('rope');
      if (rope) rope.rotation.z = t * 0.12;
      const sea = at('sea');
      if (sea) sea.position.y = Math.sin(t * 1.6) * 0.012;
    } else if (i === 1) {
      const turn = Math.sin(t * 0.42) * 0.42 - (1 - pop(e, 0, 1.1)) * 3.2;
      for (const name of ['wheel', 'wheelgem', 'chain']) {
        const o = at(name);
        if (o) o.rotation.z = turn;
      }
      const needle = at('needle');
      if (needle) needle.rotation.z = Math.sin(t * 1.1) * 0.24 + Math.sin(t * 2.9) * 0.07 + (1 - pop(age(needle), 0.1, 1.5)) * 7;
      grow('rose', 0.4, 0.1, 0.6);
    } else if (i === 4) {
      grow('horns', 0.72, 0.05, 0.6);
      at('gem')?.scale.setScalar(beatGem * mix(0.5, 1, pop(e, 0.22, 0.5)));
    } else if (i === 5) {
      const fire = at('fire');
      if (fire) fire.scale.set(mix(0.5, 1, pop(age(fire), 0.1, 0.5)), mix(0.2, 1, pop(age(fire), 0.1, 0.6)) * (1 + Math.sin(t * 7.3) * 0.018 + Math.sin(t * 4.1) * 0.02), 1);
    } else if (i === 6) {
      at('globe')?.quaternion.setFromAxisAngle(GLOBE_AXIS, t * 0.28 + (1 - pop(e, 0, 1.2)) * -4);
      const hoop = at('hoop');
      if (hoop) hoop.rotation.z = Math.sin(t * 0.6) * 0.05;
    } else if (i === 7) {
      grow('shell', 0.35, 0.12, 0.6);
      const pearl = at('pearl');
      if (pearl) {
        pearl.position.y = home(pearl).y + Math.sin(t * 1.5) * 0.012;
        pearl.scale.setScalar(beatGem * Math.max(0.001, pop(e, 0.35, 0.45)));
      }
    }
  }

  private poseStars(t: number): void {
    const s = this.starsSince;
    this.starSlots.forEach((slot, i) => {
      const g = Math.max(0.001, pop(s, 0.22 + i * 0.075, 0.42));
      slot.socket.scale.setScalar(0.18 * Math.max(0.001, clamp01(s * 4)));
      const wave = clamp01(((t - i * 0.12) % 5.5) / 0.7);
      slot.star.scale.setScalar(0.215 * g * (1 + Math.sin(wave * Math.PI) * 0.12));
      slot.star.rotation.y = (1 - clamp01((s - 0.22 - i * 0.075) / 0.6)) * -4 + wave * Math.PI * 2 + Math.sin(t * 1.3 + i * 0.7) * 0.16;
    });
    if (this.bigStar?.visible) {
      this.bigStar.scale.setScalar(0.27 * Math.max(0.001, pop(s, 0.25, 0.5)) * (1 + Math.sin(t * 2.4) * 0.025));
      this.bigStar.rotation.y = Math.sin(t * 0.9) * 0.5;
    }
    this.starShine.uSweep.value = mix(-1.9, 2.2, clamp01((this.time - this.sweepAt - 0.25) / 1.15));
    this.starShine.uCentre.value.set(0, STAR_Y - this.camera.position.y);
  }

  private burst(count: number): void {
    const model = this.models[this.index];
    if (!model?.spots.length) return;
    for (const g of this.glintLife) {
      if (count <= 0) break;
      if (g.age < g.length) continue;
      count--;
      const spot = Math.floor(Math.random() * model.spots.length);
      if (!model.spots[spot].owner.visible) continue;
      Object.assign(g, { model, spot, age: -Math.random() * 0.5, length: 0.45 + Math.random() * 0.4, size: 0.7 + Math.random() * 0.8 });
    }
  }

  private moveGlints(dt: number): void {
    const model = this.models[this.index];
    if (model?.spots.length && Math.random() < dt * mix(1.5, 26, this.look.specks * this.lift)) this.burst(1);
    const pos = this.glints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const look = this.glints.geometry.getAttribute('aLook') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    this.glintLife.forEach((g, i) => {
      g.age += dt;
      const k = g.age / Math.max(0.01, g.length);
      let on = 0;
      if (g.model && k > 0 && k < 1) {
        const spot = g.model.spots[g.spot];
        v.copy(spot.at).applyMatrix4(spot.part.matrixWorld);
        pos.setXYZ(i, v.x, v.y, v.z);
        on = Math.sin(k * Math.PI) * g.size * (g.model.root.visible ? g.model.root.scale.x : 0);
      }
      look.setXY(i, on, 0.25 + k * 0.9);
    });
    pos.needsUpdate = true;
    look.needsUpdate = true;
  }
}

/** Forked discharges around the emblem (Yonko, and faintly the Pirate King). */
class Bolts {
  private static readonly COUNT = 5;
  private static readonly STEPS = 12;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly life = Array.from({ length: Bolts.COUNT }, () => ({ left: 0, wait: Math.random(), length: 1 }));

  constructor() {
    const verts = Bolts.COUNT * Bolts.STEPS * 2;
    const geo = new THREE.BufferGeometry();
    const side = new Float32Array(verts);
    for (let i = 0; i < verts; i++) side[i] = i % 2 ? 1 : -1;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    geo.setAttribute('aPower', new THREE.BufferAttribute(new Float32Array(verts), 1).setUsage(THREE.DynamicDrawUsage));
    const index: number[] = [];
    for (let b = 0; b < Bolts.COUNT; b++) {
      for (let s = 0; s < Bolts.STEPS - 1; s++) {
        const k = (b * Bolts.STEPS + s) * 2;
        index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
    geo.setIndex(index);
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        ...GLOW_BLEND,
        side: THREE.DoubleSide,
        uniforms: { uTint: { value: new THREE.Color(0xc07bff) } },
        vertexShader:
          'attribute float aSide, aPower; varying float vS, vP; void main(){ vS = aSide; vP = aPower; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader:
          'varying float vS, vP; uniform vec3 uTint; void main(){ float d = vS * vS; gl_FragColor = vec4((vec3(1.) * exp(-d * 60.) + uTint * (exp(-d * 9.) * .9 + (1. - d) * .12)) * vP, 1.); }',
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  tint(c: THREE.Color, k: number): void {
    this.mesh.material.uniforms.uTint.value.lerp(c, k);
  }

  update(dt: number, power: number, centreY: number): void {
    this.mesh.visible = power > 0.05;
    if (!this.mesh.visible) return;
    const strength = this.mesh.geometry.getAttribute('aPower') as THREE.BufferAttribute;
    this.life.forEach((l, b) => {
      l.left -= dt;
      if (l.left <= 0) {
        l.wait -= dt * power;
        if (l.wait <= 0) {
          this.strike(b, centreY);
          l.left = l.length = 0.14 + Math.random() * 0.16;
          l.wait = 0.12 + Math.random() * 0.9;
        }
      }
      const k = l.left > 0 ? (l.left / l.length) * (0.6 + Math.random() * 0.4) : 0;
      for (let s = 0; s < Bolts.STEPS; s++) {
        const taper = Math.sin(((s + 0.5) / Bolts.STEPS) * Math.PI) ** 0.5;
        const v = (b * Bolts.STEPS + s) * 2;
        strength.setX(v, k * taper);
        strength.setX(v + 1, k * taper);
      }
    });
    strength.needsUpdate = true;
  }

  private strike(b: number, centreY: number): void {
    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a0 = Math.random() * Math.PI * 2;
    const a1 = a0 + (Math.random() - 0.5) * 1.6;
    const r0 = 0.5 + Math.random() * 0.35;
    const r1 = 1.2 + Math.random() * 0.35;
    const from = new THREE.Vector2(Math.cos(a0) * r0, Math.sin(a0) * r0 * 0.85);
    const to = new THREE.Vector2(Math.cos(a1) * r1, Math.sin(a1) * r1 * 0.85);
    const along = to.clone().sub(from);
    const across = new THREE.Vector2(-along.y, along.x).normalize();
    let off = 0;
    for (let s = 0; s < Bolts.STEPS; s++) {
      const k = s / (Bolts.STEPS - 1);
      off += (Math.random() - 0.5) * 0.19;
      const bend = off * Math.sin(k * Math.PI);
      const x = from.x + along.x * k + across.x * bend;
      const y = centreY + from.y + along.y * k + across.y * bend;
      const w = 0.055 * (1 - k * 0.55);
      const v = (b * Bolts.STEPS + s) * 2;
      pos.setXYZ(v, x - across.x * w, y - across.y * w, 0.45);
      pos.setXYZ(v + 1, x + across.x * w, y + across.y * w, 0.45);
    }
    pos.needsUpdate = true;
  }
}
