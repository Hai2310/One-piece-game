/**
 * Damage and gold numbers. All of them, with their stars, bolts and coins, are drawn in one call from
 * one picture sheet, over the finished picture, so they stay sharp and keep their own colours.
 *
 * Hits that keep landing on the same target add up in one growing number instead of covering it.
 * No number stands on a hero: it pops out beside the one who was hit, small, and is gone in half a second.
 */
import * as THREE from 'three';
import { HIT, type MobaGoldReason } from '../../shared/mobaFeed';
import { getAppLanguage } from '../i18n';
import {
  loadSheetFont,
  paintSheet,
  SHEET_SIZE,
  type Cell,
  type Sheet,
  type Sign,
  type Word,
} from './hitNumberSheet';

export type NumberKind =
  | 'plain' | 'skill' | 'burn' | 'soaked' | 'hurt' | 'heal' | 'ward'
  | 'crit' | 'haki' | 'ult' | 'spell' | 'shatter'
  | 'share' | 'gold' | 'bounty';

type Motion = 'toss' | 'slam' | 'rise';

interface KindSpec {
  /** Height of a digit as a share of the picture's height. */
  size: number;
  life: number;
  /** A new hit on the same target within this time is added to the number that is still there. */
  gather: number;
  motion: Motion;
  /** Later ones are drawn over earlier ones; a stronger hit also takes over a gathering number. */
  rank: number;
  word?: Word;
}

export const KINDS: Record<NumberKind, KindSpec> = {
  burn: { size: 0.018, life: 0.6, gather: 0.6, motion: 'toss', rank: 0 },
  share: { size: 0.017, life: 0.8, gather: 0.25, motion: 'rise', rank: 1 },
  plain: { size: 0.024, life: 0.48, gather: 0.11, motion: 'toss', rank: 2 },
  hurt: { size: 0.023, life: 0.5, gather: 0.3, motion: 'toss', rank: 2 },
  soaked: { size: 0.021, life: 0.5, gather: 0.4, motion: 'toss', rank: 3 },
  heal: { size: 0.024, life: 0.7, gather: 0.4, motion: 'rise', rank: 3 },
  /** A shield gained. */
  ward: { size: 0.024, life: 0.7, gather: 0.4, motion: 'rise', rank: 3 },
  skill: { size: 0.03, life: 0.56, gather: 0.42, motion: 'toss', rank: 4 },
  gold: { size: 0.025, life: 1, gather: 0, motion: 'rise', rank: 5 },
  spell: { size: 0.034, life: 0.65, gather: 0, motion: 'slam', rank: 6 },
  shatter: { size: 0.034, life: 0.68, gather: 0.42, motion: 'slam', rank: 7, word: 'shatter' },
  crit: { size: 0.036, life: 0.62, gather: 0.3, motion: 'slam', rank: 8, word: 'crit' },
  ult: { size: 0.04, life: 0.75, gather: 0.7, motion: 'slam', rank: 9, word: 'ult' },
  haki: { size: 0.042, life: 0.8, gather: 0.7, motion: 'slam', rank: 10, word: 'haki' },
  bounty: { size: 0.04, life: 1.6, gather: 0, motion: 'slam', rank: 11, word: 'bounty' },
};

/** What a hit is shown as. The most special thing about it wins. */
export function kindOfHit(f: number, haki: boolean): NumberKind {
  if (haki) return 'haki';
  if (f & HIT.crit) return 'crit';
  if (f & HIT.ult) return 'ult';
  if (f & HIT.shieldBreak) return 'shatter';
  if (f & HIT.spell) return 'spell';
  if (f & HIT.shielded) return 'soaked';
  if (f & HIT.burn) return 'burn';
  return f & HIT.skill ? 'skill' : 'plain';
}

/** Hits of one group on one target are counted together. */
export function groupOf(f: number): string {
  return f & HIT.burn ? 'burn' : f & HIT.ult ? 'ult' : f & HIT.spell ? 'spell' : f & HIT.skill ? 'skill' : 'plain';
}

/** Bigger hits get bigger digits, gently: 100 is normal size, 1000 a fifth larger. */
export function sizeOfAmount(amount: number): number {
  return Math.min(1.32, Math.max(0.88, 1 + 0.2 * (Math.log10(Math.max(1, amount)) - 2)));
}

export interface Pose {
  x: number;
  y: number;
  scale: number;
  alpha: number;
  turn: number;
}

/** Metres from the camera beyond which numbers get smaller. */
const FAR_VIEW = 34;

const outCubic = (t: number) => 1 - (1 - t) ** 3;
const unit = (t: number) => Math.min(1, Math.max(0, t));

/**
 * Where a number is on its way. `age` counts from its birth, `idle` from the last hit added to it.
 * `x`, `y` are shares of the picture's height; `side` (-1..1) is the way it is thrown.
 */
export function poseOf(motion: Motion, life: number, age: number, idle: number, side: number, out: Pose): Pose {
  out.x = 0;
  out.y = 0;
  out.turn = 0;
  const fade = life * (motion === 'slam' ? 0.24 : 0.3);
  out.alpha = 1 - unit((idle - (life - fade)) / fade);
  const punch = age > idle + 1e-4 ? 0.24 * Math.exp(-idle * 17) : 0;
  if (motion === 'slam') {
    // Comes in large, hits, shakes, stands still, then lifts off.
    const t = age / 0.11;
    out.scale = t < 1 ? 1.7 - 0.7 * t * t : 1 - 0.09 * Math.sin(Math.PI * unit((age - 0.11) / 0.13)) * (age < 0.24 ? 1 : 0);
    const shake = 0.0052 * unit(1 - (age - 0.08) / 0.24) * (age > 0.08 ? 1 : 0) + 0.0024 * unit(1 - idle / 0.12) * (punch > 0 ? 1 : 0);
    out.x = Math.sin(age * 91) * shake;
    out.y = Math.cos(age * 77) * shake + 0.034 * unit((idle - life * 0.55) / (life * 0.45)) ** 2;
    out.turn = 0.035 * side;
    out.scale *= 1 - 0.12 * unit((idle - (life - fade)) / fade);
  } else if (motion === 'rise') {
    const t = unit(age / 0.2);
    out.scale = 0.35 + 0.65 * outCubic(t) + 0.2 * Math.sin(Math.PI * t) * (1 - t * 0.4);
    out.y = 0.07 * outCubic(unit(age / life));
  } else {
    const t = unit(age / 0.15);
    out.scale = 0.4 + 0.6 * outCubic(t) + 0.3 * Math.sin(Math.PI * t) * (1 - t * 0.5);
    out.x = side * (0.01 + 0.034 * outCubic(unit(age / 0.5)));
    out.y = 0.036 * outCubic(unit(age / 0.24)) - 0.05 * Math.max(0, age - 0.26) ** 2;
    out.turn = -0.05 * side;
    out.scale *= 1 - 0.2 * unit((idle - (life - fade)) / fade);
  }
  out.scale *= 1 + punch;
  return out;
}

// --- colours -------------------------------------------------------------------------------------

/** [top, bottom, ink, halo] as 0xRRGGBB, then the shine of the upper half and the halo (minus = dark). */
type Paint = readonly [number, number, number, number, number, number];

const PAINTS = {
  plain: [0xffffff, 0xffe7c0, 0x1f0e05, 0x000000, 0.2, -0.62],
  skill: [0xfff7a8, 0xff8a12, 0x3a0d00, 0x000000, 0.6, -0.68],
  burn: [0xffdf7a, 0xf23c0a, 0x3a0a00, 0x000000, 0.3, -0.4],
  soaked: [0xe9f1fa, 0x90abc6, 0x15263a, 0x000000, 0.35, -0.4],
  hurt: [0xffd0d0, 0xe2283b, 0x34000a, 0x000000, 0.25, -0.45],
  heal: [0xeaffe0, 0x26d567, 0x05321b, 0x000000, 0.45, -0.4],
  ward: [0xf0fcff, 0x52d2ff, 0x06304a, 0x000000, 0.45, -0.4],
  crit: [0xfffcc8, 0xff3a10, 0x560310, 0xff8c1a, 0.75, 0.55],
  haki: [0xffe3e8, 0xe8002c, 0x0c0004, 0xff0a36, 0.35, 0.8],
  ult: [0xffffff, 0x39c2ff, 0x06223f, 0x39c2ff, 0.7, 0.6],
  spell: [0xfffbe0, 0xffae0d, 0x4b2300, 0xffc02e, 0.7, 0.5],
  shatter: [0xf6feff, 0x37b8ff, 0x062443, 0x2aa8ff, 0.7, 0.6],
  gold: [0xfffcd6, 0xf7a600, 0x4c2500, 0x000000, 0.8, -0.45],
  share: [0xf4ecd2, 0xc3a76b, 0x2f2514, 0x000000, 0.2, -0.3],
  bounty: [0xffffff, 0xffb200, 0x5d1f00, 0xffa61c, 0.85, 0.6],
  burstHot: [0xffe552, 0xff4b10, 0x8f0d08, 0xff6a14, 0.7, 0.45],
  burstTheme: [0xffffff, 0x39c2ff, 0x06223f, 0x39c2ff, 0.6, 0.5],
  burstGold: [0xffee9a, 0xff9d00, 0x8a3c00, 0xffb020, 0.7, 0.4],
  burstHaki: [0x2b0410, 0x090002, 0xd3002b, 0xff0030, 0, 0.55],
  boltHaki: [0x0b0003, 0x0b0003, 0xff1f49, 0xff0030, 0, 0.85],
  boltGold: [0xffffff, 0xfff1a8, 0xf59b00, 0xffb52e, 0, 0.7],
  glass: [0xffffff, 0x8adbff, 0x0a4c88, 0x4cc3ff, 0, 0.5],
  spark: [0xffffff, 0xfff3b8, 0xffc23a, 0xffc23a, 0, 0.8],
} as const satisfies Record<string, Paint>;
type PaintName = keyof typeof PAINTS;
const PAINT_NAMES = Object.keys(PAINTS) as PaintName[];
const paintIndex = Object.fromEntries(PAINT_NAMES.map((name, i) => [name, i])) as Record<PaintName, number>;

const channels = (hex: number): [number, number, number] => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

function writePaint(target: Float32Array, index: number, p: Paint): void {
  const o = index * 16;
  target.set([...channels(p[0]), p[4], ...channels(p[1]), 1, ...channels(p[2]), 1, ...channels(p[3]), p[5]], o);
}

/** The hero's own colour for the ultimate: light enough to read, with a dark ink of the same hue. */
export function themedPaint(accent: number): Paint {
  const c = new THREE.Color().setHex(accent, THREE.LinearSRGBColorSpace);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl, THREE.LinearSRGBColorSpace);
  const of = (s: number, l: number) => new THREE.Color().setHSL(hsl.h, s, l, THREE.LinearSRGBColorSpace).getHex(THREE.LinearSRGBColorSpace);
  const s = hsl.s < 0.12 ? hsl.s : Math.max(0.75, hsl.s);
  return [0xffffff, of(s, 0.56), of(Math.min(0.9, s), 0.1), of(s, 0.55), 0.7, 0.6];
}

// --- the numbers ---------------------------------------------------------------------------------

interface Num {
  kind: NumberKind;
  key: string;
  group: string;
  at: THREE.Vector3;
  value: number;
  shown: number;
  age: number;
  idle: number;
  side: number;
  size: number;
  /** Shares of the picture's height by which this one steps aside for more important ones. */
  px: number;
  py: number;
  word: Word | null;
  coin: boolean;
  plus: boolean;
  born: number;
}

interface Coin {
  at: THREE.Vector3;
  from: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  wait: number;
  spin: number;
}

export interface HitSpec {
  /** Names the target; hits on it are added up while they keep coming. */
  key: string;
  at: { x: number; y: number; z: number };
  dmg: number;
  /** Sum of `HIT` values. */
  f: number;
  haki?: boolean;
  /** Colour of the hero's ultimate. */
  accent?: number;
  /** Way of the blow on the screen, -1 to the left, 1 to the right. */
  side?: number;
  /** Size of the target: minions get smaller numbers, bosses larger ones. */
  weight?: number;
  /** Shown as this instead of what the flags say. */
  kind?: NumberKind;
  /** Without its emphasis word. */
  quiet?: boolean;
}

export interface GoldSpec {
  at: { x: number; y: number; z: number };
  gold: number;
  why: MobaGoldReason;
  /** Coins jump out of the fallen one and fly to the hero. */
  coins?: number;
}

const GOLD_LOOK: Record<MobaGoldReason, { kind: NumberKind; word: Word | null; size: number }> = {
  share: { kind: 'share', word: null, size: 1 },
  minion: { kind: 'gold', word: null, size: 1 },
  camp: { kind: 'gold', word: null, size: 1.25 },
  assist: { kind: 'gold', word: 'assist', size: 1.25 },
  tower: { kind: 'bounty', word: 'tower', size: 0.85 },
  nexus: { kind: 'bounty', word: null, size: 1 },
  boss: { kind: 'bounty', word: 'treasure', size: 1 },
  hero: { kind: 'bounty', word: 'bounty', size: 1 },
};

const MAX_NUMBERS = 40;
const MAX_COINS = 48;
const MAX_QUADS = 620;
/** Floats per quad: place 3, shift 2, rectangle 4, picture 4, look 4 (scale, turn, alpha, paint). */
const STRIDE = 17;
const COIN_FLIGHT = 0.95;
/** The same word is not shouted again before this many seconds. */
const WORD_PAUSE: Record<Word, number> = { crit: 0.8, haki: 1.5, ult: 1.7, shatter: 1.2, bounty: 0, assist: 0, treasure: 0, tower: 0 };
const WORD_SIZE = 0.47;

const vertexShader = /* glsl */ `
  attribute vec3 iAt;
  attribute vec2 iShift;
  attribute vec4 iRect;
  attribute vec4 iPic;
  attribute vec4 iLook;
  uniform vec4 paint[${PAINT_NAMES.length * 4}];
  uniform float aspect;
  varying vec2 vPic;
  varying float vDown;
  varying float vAlpha;
  varying vec4 vTop;
  varying vec4 vLow;
  varying vec4 vInk;
  varying vec4 vHalo;
  void main() {
    vec4 spot = projectionMatrix * viewMatrix * vec4(iAt, 1.0);
    vec2 p = iRect.xy + position.xy * iRect.zw;
    float c = cos(iLook.y), s = sin(iLook.y);
    p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * iLook.x + iShift;
    spot.xy += vec2(p.x / aspect, p.y) * 2.0 * spot.w;
    gl_Position = spot.w > 0.1 ? vec4(spot.xy, 0.0, spot.w) : vec4(2.0, 2.0, 2.0, 1.0);
    vPic = iPic.xy + vec2(position.x + 0.5, 0.5 - position.y) * iPic.zw;
    vDown = 0.5 - position.y;
    vAlpha = iLook.z;
    int k = int(iLook.w + 0.5) * 4;
    vTop = paint[k]; vLow = paint[k + 1]; vInk = paint[k + 2]; vHalo = paint[k + 3];
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D sheet;
  varying vec2 vPic;
  varying float vDown;
  varying float vAlpha;
  varying vec4 vTop;
  varying vec4 vLow;
  varying vec4 vInk;
  varying vec4 vHalo;
  void main() {
    vec4 mask = texture2D(sheet, vPic);
    vec3 body = mix(vTop.rgb, vLow.rgb, smoothstep(0.26, 0.76, vDown));
    body = mix(body, vec3(1.0), mask.a * vTop.a);
    // Colours carry their own cover, so the halo can be a dark shade or added light.
    float dark = max(0.0, -vHalo.a) * mask.b;
    float glow = max(0.0, vHalo.a) * mask.b;
    vec4 sum = vec4(vHalo.rgb * (dark + glow), dark + glow * 0.22);
    sum = vec4(vInk.rgb, 1.0) * mask.g + sum * (1.0 - mask.g);
    sum = vec4(body, 1.0) * mask.r + sum * (1.0 - mask.r);
    gl_FragColor = sum * vAlpha;
  }
`;

const pose: Pose = { x: 0, y: 0, scale: 1, alpha: 1, turn: 0 };
const _spot = { x: 0, y: 0 };
const _eye = new THREE.Vector3();

/** Middle and half sizes of a number on the screen, in shares of the picture's height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Places tried for a number, in its own half widths and heights: up first, then sideways, down last. */
const STEPS: readonly (readonly [number, number])[] = [
  [0, 0], [0, 1], [1, 0.5], [-1, 0.5], [0, 2], [2, 0], [-2, 0], [2, 1], [-2, 1], [1, 1.5], [-1, 1.5],
  [0, 3], [2, 2], [-2, 2], [0, -1], [1, -1], [-1, -1], [3, 1], [-3, 1], [0, 4], [2, 3], [-2, 3],
];
const _goal = new THREE.Vector3();

/** A hero no number may stand on: where the feet are and how tall the figure is, in metres. */
export interface Body {
  foot: THREE.Vector3;
  height: number;
  /** A life bar and a name float over the head. */
  bar: boolean;
}

const overlap = (x: number, y: number, w: number, h: number, b: Box) =>
  Math.max(0, w + b.w - Math.abs(x - b.x)) * Math.max(0, h + b.h - Math.abs(y - b.y));

export class HitNumbers {
  readonly scene = new THREE.Scene();
  /** Fewer coins on weak computers. */
  lite = false;
  private sheet: Sheet | null = null;
  private readonly nums: Num[] = [];
  private readonly coins: Coin[] = [];
  private readonly data = new Float32Array(MAX_QUADS * STRIDE);
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly paints = new Float32Array(PAINT_NAMES.length * 16);
  private texture: THREE.DataTexture | null = null;
  private quads = 0;
  private clock = 0;
  private births = 0;
  private spreadAt = 0;
  private accent = -1;
  private readonly wordAt = new Map<Word, number>();
  private readonly hero = new THREE.Vector3();
  private warmUp = true;
  /** The heroes in the picture; set before each drawing. */
  readonly bodies: Body[] = [];
  private disposed = false;

  constructor() {
    this.scene.matrixWorldAutoUpdate = false;
    PAINT_NAMES.forEach((name, i) => writePaint(this.paints, i, PAINTS[name]));
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geometry.setAttribute('position', quad.getAttribute('position'));
    this.geometry.setIndex(quad.getIndex());
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    let at = 0;
    for (const [name, size] of [['iAt', 3], ['iShift', 2], ['iRect', 4], ['iPic', 4], ['iLook', 4]] as const) {
      this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, size, at));
      at += size;
    }
    this.geometry.instanceCount = 0;
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { sheet: { value: null }, paint: { value: this.paints }, aspect: { value: 1.6 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquation: THREE.AddEquation,
    });
    const mesh = new THREE.Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    this.scene.add(mesh);
  }

  /** Paints the sheet. Numbers asked for before it is ready are simply not shown. */
  async prepare(): Promise<void> {
    await loadSheetFont();
    if (this.disposed) return;
    const painted = paintSheet();
    if (painted) this.useSheet(painted.sheet, painted.pixels);
  }

  useSheet(sheet: Sheet, pixels?: Uint8Array): void {
    this.sheet = sheet;
    if (!pixels) return;
    this.texture?.dispose();
    const t = new THREE.DataTexture(pixels as Uint8Array<ArrayBuffer>, SHEET_SIZE, SHEET_SIZE, THREE.RGBAFormat);
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    this.texture = t;
    this.material.uniforms.sheet.value = t;
  }

  get active(): number {
    return this.nums.length + this.coins.length;
  }

  hit(o: HitSpec): void {
    if (!this.sheet || !(o.dmg > 0)) return;
    const kind = o.kind ?? kindOfHit(o.f, !!o.haki);
    const group = o.kind ?? groupOf(o.f);
    const spec = KINDS[kind];
    if (o.accent !== undefined && o.accent !== this.accent) {
      this.accent = o.accent;
      const themed = themedPaint(o.accent);
      writePaint(this.paints, paintIndex.ult, themed);
      writePaint(this.paints, paintIndex.burstTheme, themed);
    }
    let n = this.nums.find((m) => m.key === o.key && m.group === group && m.idle < Math.max(spec.gather, KINDS[m.kind].gather));
    if (n) {
      n.value += o.dmg;
      n.idle = 0;
      n.at.lerp(_goal.set(o.at.x, o.at.y, o.at.z), 0.5);
      if (spec.rank > KINDS[n.kind].rank) {
        n.kind = kind;
        n.word = (o.quiet ? null : this.claimWord(spec.word)) ?? n.word;
      }
    } else {
      n = this.take(kind, o.key, group, o.at);
      n.value = o.dmg;
      n.shown = spec.motion === 'slam' ? o.dmg : o.dmg * 0.6;
      n.word = o.quiet ? null : this.claimWord(spec.word);
      const turn = this.births % 2 ? 1 : -1;
      n.side = spec.motion === 'toss' ? THREE.MathUtils.clamp((o.side ?? 0) * 0.7 + turn * (0.45 + (this.births % 3) * 0.2), -1.3, 1.3) : turn;
    }
    n.size = sizeOfAmount(n.value) * (o.weight ?? 1);
  }

  gold(o: GoldSpec): void {
    if (!this.sheet || !(o.gold > 0)) return;
    const look = GOLD_LOOK[o.why];
    const n = this.take(look.kind, 'gold', o.why, o.at);
    n.value = n.shown = Math.round(o.gold);
    n.word = look.word;
    n.size = look.size;
    n.coin = n.plus = true;
    n.side = 0;
    const coins = this.lite ? Math.ceil((o.coins ?? 0) / 2) : o.coins ?? 0;
    for (let i = 0; i < coins && this.coins.length < MAX_COINS; i++) {
      const a = (i / coins) * Math.PI * 2 + this.births;
      const out = 1.6 + ((i * 7) % 5) * 0.55;
      this.coins.push({
        at: new THREE.Vector3(o.at.x, Math.max(0.6, o.at.y - 1), o.at.z),
        from: new THREE.Vector3(),
        vel: new THREE.Vector3(Math.cos(a) * out, 6.5 + ((i * 3) % 4) * 0.8, Math.sin(a) * out),
        age: 0,
        wait: i * 0.022,
        spin: a * 2,
      });
    }
  }

  private take(kind: NumberKind, key: string, group: string, at: { x: number; y: number; z: number }): Num {
    if (this.nums.length >= MAX_NUMBERS) {
      // Full: the least important, oldest one makes room.
      let worst = 0;
      const dull = (m: Num) => KINDS[m.kind].rank * 10 - m.idle / KINDS[m.kind].life;
      for (let i = 1; i < this.nums.length; i++) if (dull(this.nums[i]) < dull(this.nums[worst])) worst = i;
      this.nums.splice(worst, 1);
    }
    const n: Num = {
      kind, key, group, at: new THREE.Vector3(at.x, at.y, at.z), value: 0, shown: 0, age: 0, idle: 0, side: 0, size: 1,
      px: 0, py: 0, word: null, coin: false, plus: false, born: this.births++,
    };
    this.nums.push(n);
    return n;
  }

  private claimWord(word: Word | undefined): Word | null {
    if (!word) return null;
    const last = this.wordAt.get(word);
    if (last !== undefined && this.clock - last < WORD_PAUSE[word]) return null;
    this.wordAt.set(word, this.clock);
    return word;
  }

  /** `hero` is where the coins fly to. */
  update(dt: number, hero?: { x: number; y: number; z: number } | null): void {
    if (dt <= 0 || (!this.nums.length && !this.coins.length)) return;
    const step = Math.min(dt, 0.1);
    this.clock += step;
    if (hero) this.hero.set(hero.x, hero.y, hero.z);
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.age += step;
      n.idle += step;
      if (n.idle >= KINDS[n.kind].life) {
        this.nums.splice(i, 1);
        continue;
      }
      n.shown += (n.value - n.shown) * (1 - Math.exp(-24 * step));
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += step;
      const t = c.age - c.wait;
      if (t < 0) continue;
      if (t >= COIN_FLIGHT) {
        this.coins.splice(i, 1);
        continue;
      }
      if (t < 0.42 || !hero) {
        c.vel.y -= 19 * step;
        c.at.addScaledVector(c.vel, step);
        c.at.y = Math.max(0.35, c.at.y);
        c.from.copy(c.at);
      } else {
        const k = ((t - 0.42) / (COIN_FLIGHT - 0.42)) ** 2;
        c.at.lerpVectors(c.from, this.hero, k);
        c.at.y += Math.sin(Math.PI * k) * 0.8;
      }
    }
  }

  private put(at: THREE.Vector3, sx: number, sy: number, x: number, y: number, w: number, h: number, cell: Cell, scale: number, turn: number, alpha: number, paint: number): void {
    if (this.quads >= MAX_QUADS) return;
    const d = this.data;
    let o = this.quads++ * STRIDE;
    d[o++] = at.x; d[o++] = at.y; d[o++] = at.z;
    d[o++] = sx; d[o++] = sy;
    d[o++] = x; d[o++] = y; d[o++] = w; d[o++] = h;
    d[o++] = cell.u; d[o++] = cell.v; d[o++] = cell.us; d[o++] = cell.vs;
    d[o++] = scale; d[o++] = turn; d[o++] = alpha; d[o] = paint;
  }

  /** Turns the live numbers into quads. `zoom` keeps them readable on small screens. */
  layOut(zoom = 1, en = getAppLanguage() === 'en'): number {
    this.quads = 0;
    const sheet = this.sheet;
    if (!sheet) return 0;
    const coin = sheet.signs.coin;
    for (const c of this.coins) {
      const t = c.age - c.wait;
      if (t < 0) continue;
      const turn = Math.cos(c.spin + c.age * 15);
      const k = Math.max(0, (t - 0.42) / (COIN_FLIGHT - 0.42));
      this.put(c.at, 0, 0, 0, 0, coin.w * Math.max(0.16, Math.abs(turn)), 1, coin, 0.034 * zoom * (1 - 0.35 * k * k), 0, Math.min(1, t * 9), paintIndex.gold);
      if (k > 0.93) {
        const g = sheet.signs.glint;
        this.put(this.hero, 0, 0, 0, 0, g.w, g.h, g, 0.07 * zoom, c.spin, (1 - k) * 12, paintIndex.spark);
      }
    }
    this.nums.sort((a, b) => KINDS[a.kind].rank - KINDS[b.kind].rank || a.born - b.born);
    for (const n of this.nums) this.layNumber(n, sheet, zoom, en ? 1 : 0);
    return this.quads;
  }

  /**
   * Keeps numbers apart on the screen. The most important one stays where it is, the others step to the
   * nearest free place beside or above it. `spotOf` gives a place in shares of the picture's height,
   * with 0,0 in the middle. `clear` are the places of the heroes, which stay free as well.
   */
  spread(spotOf: (at: THREE.Vector3, out: { x: number; y: number }) => boolean, aspect: number, zoom = 1, ease = 1, clear: readonly Box[] = []): Box[] {
    const taken: Box[] = [];
    const sheet = this.sheet;
    if (!sheet) return taken;
    const order = [...this.nums].sort((a, b) => KINDS[b.kind].rank - KINDS[a.kind].rank || b.born - a.born);
    for (const n of order) {
      if (!spotOf(n.at, _spot)) continue;
      const spec = KINDS[n.kind];
      const p = poseOf(spec.motion, spec.life, n.age, n.idle, n.side, pose);
      if (p.alpha < 0.12) continue;
      const em = spec.size * n.size * zoom;
      let wide = n.coin || n.kind === 'soaked' || n.kind === 'ward' || n.kind === 'burn' ? 1.12 : 0;
      for (const c of `${n.plus || n.kind === 'heal' || n.kind === 'ward' ? '+' : ''}${Math.max(1, Math.round(n.value))}`) wide += sheet.digits[c].step;
      const w = (wide * em) / 2 + 0.004;
      const h = em * (n.word ? 0.95 : 0.56) + 0.002;
      const middle = n.word ? em * 0.4 : 0;
      const x0 = _spot.x + p.x * zoom;
      const y0 = _spot.y + p.y * zoom + middle;
      let best = { x: x0, y: y0, w, h };
      let cost = Infinity;
      const fresh = n.age < 0.04;
      // Beside or above the hero it would cover, before the places around it.
      const places: [number, number, boolean][] = [];
      for (const b of clear) {
        if (overlap(x0, y0, w, h, b) <= 0) continue;
        for (const up of [0, 1, 2]) {
          const y = y0 + up * h * 2.02;
          places.push([b.x + b.w + w + 0.004, y, false], [b.x - b.w - w - 0.004, y, false]);
        }
        places.push([x0, b.y + b.h + h + 0.004, false]);
      }
      for (const [sx, sy] of STEPS) places.push([x0 + sx * w * 1.1, y0 + sy * h * 2.02, sy < 0]);
      for (const [px, py, below] of places) {
        const x = THREE.MathUtils.clamp(px, w - aspect / 2 + 0.01, aspect / 2 - w - 0.01);
        const y = Math.min(py, 0.4 - h);
        let over = 0;
        for (const b of taken) over += overlap(x, y, w, h, b);
        for (const b of clear) over += overlap(x, y, w, h, b);
        // Out on the side the blow went to, and no change of sides on the way.
        const far = Math.hypot(x - x0, y - y0) + (below ? 0.02 : 0) + ((x - x0) * n.side < -1e-4 ? 0.012 : 0)
          + (fresh ? 0 : 0.6 * Math.hypot(x - x0 - n.px, y - y0 - n.py));
        const c = over * 400 + far;
        if (c < cost) {
          cost = c;
          best = { x, y, w, h };
          if (over === 0 && far < 1e-6) break;
        }
      }
      taken.push(best);
      // A new number is born in its free place; one already on the screen glides there.
      const k = fresh ? 1 : ease;
      n.px += (best.x - x0 - n.px) * k;
      n.py += (best.y - y0 - n.py) * k;
    }
    return taken;
  }

  private layNumber(n: Num, sheet: Sheet, zoom: number, lang: 0 | 1): void {
    const spec = KINDS[n.kind];
    const p = poseOf(spec.motion, spec.life, n.age, n.idle, n.side, pose);
    if (p.alpha <= 0) return;
    const em = spec.size * n.size * zoom;
    const scale = em * p.scale;
    const sx = p.x * zoom + n.px;
    const sy = p.y * zoom + n.py;
    const paint = paintIndex[(n.kind in PAINTS ? n.kind : 'plain') as PaintName];
    const text = (n.plus || n.kind === 'heal' || n.kind === 'ward' ? '+' : '') + Math.max(1, Math.round(n.shown));
    let width = 0;
    for (const c of text) width += sheet.digits[c].step;
    const sign: Sign | null = n.coin ? 'coin' : n.kind === 'soaked' || n.kind === 'ward' ? 'shield' : n.kind === 'burn' ? 'flame' : null;
    const signW = sign ? 1.12 : 0;
    const total = width + signW;
    const hot = Math.min(1, n.age / 0.09);

    // Behind the digits.
    if (n.kind === 'crit' || n.kind === 'ult' || n.kind === 'bounty') {
      const c = sheet.signs.burst;
      const grow = (0.6 + 0.4 * outCubic(hot)) * (1 + 0.05 * Math.sin(n.age * 19));
      this.put(n.at, sx, sy, 0, 0, (total * 1.2 + 0.9) * grow, 2.2 * grow, c, scale, p.turn + 0.06 * Math.sin(n.age * 5), p.alpha * 0.92 * hot,
        paintIndex[n.kind === 'crit' ? 'burstHot' : n.kind === 'ult' ? 'burstTheme' : 'burstGold']);
    } else if (n.kind === 'shatter') {
      const c = sheet.signs.shards;
      const grow = 0.55 + 0.75 * outCubic(unit(n.age / 0.5));
      this.put(n.at, sx, sy, 0, 0, (total * 1.25 + 1) * grow, 2.5 * grow, c, scale, n.age * 0.4, p.alpha * unit(1.7 - n.age * 2.4), paintIndex.glass);
    } else if (n.kind === 'haki' || n.kind === 'spell') {
      if (n.kind === 'haki') {
        const c = sheet.signs.burst;
        this.put(n.at, sx, sy, 0, 0, total * 1.2 + 1, 2.2, c, scale, p.turn + n.side * 0.09, p.alpha * 0.9 * hot, paintIndex.burstHaki);
      }
      // Lightning jumps to another shape many times a second.
      const beat = Math.floor(n.age * 15) + n.born;
      const live = n.kind === 'haki' ? 3 : 2;
      for (let i = 0; i < live; i++) {
        const c = sheet.signs[(['bolt0', 'bolt1', 'bolt2'] as const)[(beat + i) % 3]];
        const flip = (beat + i) % 2 ? 1 : -1;
        const flicker = (beat * 7 + i * 3) % 5 ? 1 : 0.35;
        this.put(n.at, sx, sy, 0, (i - (live - 1) / 2) * 0.55, (total * 1.3 + 1.5) * flip, 1.8 * (i % 2 ? -1 : 1), c, scale, 0.1 * (i - 1) + p.turn, p.alpha * flicker,
          paintIndex[n.kind === 'haki' ? 'boltHaki' : 'boltGold']);
      }
    }

    let x = -total / 2;
    if (sign) {
      const c = sheet.signs[sign];
      const turn = sign === 'coin' ? Math.max(0.2, Math.abs(Math.cos(n.age * 5.5))) : 1;
      this.put(n.at, sx, sy, x + 0.5, 0, c.w * 1.32 * turn, 1.32, c, scale, p.turn, p.alpha, sign === 'coin' ? paintIndex.gold : paint);
      x += signW;
    }
    for (const ch of text) {
      const c = sheet.digits[ch];
      this.put(n.at, sx, sy, x + c.step / 2, -c.mid, c.w, c.h, c, scale, p.turn, p.alpha, paint);
      x += c.step;
    }
    if (n.word) {
      const c = sheet.words[n.word][lang];
      const pop = 1 + 0.5 * (1 - outCubic(unit((n.age - 0.05) / 0.16)));
      const k = WORD_SIZE * pop;
      const show = unit((n.age - 0.05) / 0.06);
      this.put(n.at, sx, sy, 0, 0.98 - c.mid * k, c.w * k, c.h * k, c, scale, p.turn, p.alpha * show, paint);
    }
    if (n.kind === 'bounty' || n.kind === 'crit') {
      const c = sheet.signs.glint;
      for (let i = 0; i < 2; i++) {
        const t = (n.age * 1.5 + i * 0.5) % 1;
        const s = Math.sin(Math.PI * t) * 0.95;
        this.put(n.at, sx, sy, (i ? 0.52 : -0.5) * total, i ? 0.5 : -0.35, c.w * s, c.h * s, c, scale, t * 1.4, p.alpha, paintIndex.spark);
      }
    }
  }

  /** Draws over the finished picture. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (!this.texture) return;
    if (!this.nums.length && !this.coins.length && !this.warmUp) return;
    const box = renderer.domElement;
    const height = box.clientHeight || box.height || 720;
    // seen from high above, as while a held ultimate is aimed, full-size digits would cover the whole blow
    const near = this.nums.reduce((least, n) => Math.min(least, camera.position.distanceTo(n.at)), Infinity);
    const zoom = THREE.MathUtils.clamp(620 / height, 1, 1.7) * (this.nums.length ? THREE.MathUtils.clamp(FAR_VIEW / near, 0.55, 1) : 1);
    const aspect = (camera as THREE.PerspectiveCamera).aspect || box.width / Math.max(1, box.height);
    if (this.nums.length) {
      const now = this.clock;
      const ease = 1 - Math.exp(-16 * Math.max(0, now - this.spreadAt));
      this.spreadAt = now;
      const spotOf = (at: THREE.Vector3, out: { x: number; y: number }): boolean => {
        _eye.copy(at).project(camera);
        out.x = (_eye.x * aspect) / 2;
        out.y = _eye.y / 2;
        return _eye.z < 1;
      };
      const clear: Box[] = [];
      for (const b of this.bodies) {
        if (!spotOf(b.foot, _spot)) continue;
        const { x, y } = _spot;
        if (!spotOf(_goal.copy(b.foot).setY(b.foot.y + b.height), _spot)) continue;
        const h = Math.abs(_spot.y - y) / 2;
        clear.push({ x: (x + _spot.x) / 2, y: (y + _spot.y) / 2, w: h * 0.5, h });
        if (b.bar) clear.push({ x: _spot.x, y: _spot.y + h * 0.7, w: h * 1.6, h: h * 0.5 });
      }
      this.spread(spotOf, aspect, zoom, ease, clear);
    }
    this.layOut(zoom);
    if (this.warmUp) {
      // One invisible quad: the sheet and the shader are on the graphics card before the first hit.
      this.warmUp = false;
      if (!this.quads) this.put(this.hero, 0, 0, 0, 0, 0, 0, this.sheet!.signs.coin, 0, 0, 0, 0);
    }
    if (!this.quads) return;
    this.geometry.instanceCount = this.quads;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, this.quads * STRIDE);
    this.buffer.needsUpdate = true;
    this.material.uniforms.aspect.value = aspect;
    const keepClear = renderer.autoClear;
    const keepReset = renderer.info.autoReset;
    renderer.autoClear = false;
    renderer.info.autoReset = false;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, camera);
    renderer.autoClear = keepClear;
    renderer.info.autoReset = keepReset;
  }

  clear(): void {
    this.nums.length = 0;
    this.coins.length = 0;
    this.wordAt.clear();
  }

  dispose(): void {
    this.disposed = true;
    this.clear();
    this.geometry.dispose();
    this.material.dispose();
    this.texture?.dispose();
    this.texture = null;
  }
}
