import * as THREE from 'three';
import type { FighterId } from '../../../shared/economyCatalog';
import type { UltimateCast } from '../../../shared/ultimateTargeting';
import { StrikeSurface } from '../StrikeSurface';
import { Matter, StepSolids, type MatterId } from './stepSolids';
import type { Look } from './ultThemes';
import type { SkillMotionStyle } from '../Fighter';
import type { StepKind } from '../../../shared/ultimateSteps';
import type { UltimateMotion } from '../../../shared/ultimateTargeting';

/**
 * What the further presses of each R look like in the air: Luffy's second fist, Sanji's leg, Kaido's
 * club, the hydra rising from the poison. One drawing per form of every hero.
 */
type Shape = 'fist' | 'twin' | 'palm' | 'foot' | 'leg' | 'cut' | 'cross' | 'nine' | 'pierce' | 'hands' | 'beast' | 'hydra' | 'wings' |
  'lances' | 'rock' | 'orb' | 'hammer' | 'club' | 'shell' | 'salvo' | 'heart' | 'knife' | 'cloud' | 'sun' | 'soul' | 'pillar' | 'bolt' | 'web' |
  'threads' | 'crack' | 'wave' | 'chain' | 'horns' | 'press' | 'claw' | 'puff' | 'road' | 'python' | 'sparks';
/** hand: moves with the hero · fly: from the start to the target · sky: comes down on it · rise: out of the ground · spot: around it */
type Via = 'hand' | 'fly' | 'sky' | 'rise' | 'spot';
export interface Draw { s: Shape; via: Via; c: number; m?: MatterId; k?: number; n?: number }

const d = (s: Shape, via: Via, c: number, m: MatterId = Matter.Matte, k = 1, n?: number): Draw => ({ s, via, c, m, k, n });
const SKIN = 0xf3bb8c, HAKI = 0x1a1722, BROWN = 0x9a6239, STEEL = 0x8c96a8, WHITE = 0xf7f5f2;
const { Lava, Flame, Ice, Metal, Spirit } = Matter;
export { d as drawing };
export const Tone = { SKIN, HAKI, BROWN, STEEL, WHITE } as const;

const DRAWINGS: Record<FighterId, Draw[]> = {
  luffy: [d('twin', 'fly', SKIN), d('fist', 'hand', SKIN, 0, 1.15), d('fist', 'fly', SKIN, 0, 1.9)],
  luffy_post_ts: [d('fist', 'spot', HAKI, 0, .95), d('fist', 'fly', HAKI, 0, 1.25), d('twin', 'fly', HAKI, 0, 1.6),
    d('fist', 'hand', HAKI, 0, 1.45), d('palm', 'fly', WHITE, 0, 1.3)],
  zoro: [d('cross', 'hand', 0x34ff92), d('nine', 'spot', 0xb46bff), d('cross', 'hand', 0x2dff8c, 0, 1.35)],
  zoro_pre_ts: [d('cut', 'hand', 0x9dff6a), d('cut', 'spot', 0xff7a26, 0, 1.1, 2), d('nine', 'hand', 0xb46bff)],
  sanji: [d('leg', 'hand', 0x17171d), d('leg', 'hand', 0x17171d, 0, 1.1), d('leg', 'fly', 0x17171d, 0, 1.35)],
  sanji_pre_ts: [d('leg', 'fly', 0x17171d, 0, 1.25), d('leg', 'hand', 0x17171d)],
  nami_pre_ts: [d('cloud', 'spot', 0x49506a), d('bolt', 'spot', 0x7fd4ff)],
  nami_storm: [d('bolt', 'spot', 0x6fd6ff, 0, .9), d('cloud', 'spot', 0x2c3150, 0, 1.1, 1)],
  usopp_sogeking: [d('puff', 'spot', 0xdfe3e8), d('shell', 'fly', 0xe2532c, 0, 1.4)],
  usopp_snipe: [d('lances', 'rise', 0x6fae3a, 0, 1.1, 9), d('shell', 'fly', 0x3f9d3a, 0, 1.2)],
  chopper_pre_ts: [d('orb', 'hand', 0xa36b41, 0, 1.2), d('fist', 'hand', BROWN), d('palm', 'fly', BROWN, 0, 1.3)],
  chopper_monster: [d('fist', 'hand', BROWN, 0, 1.2), d('horns', 'fly', 0x7b4a28, 0, 1.3), d('palm', 'fly', BROWN, 0, 1.6)],
  robin_pre_ts: [d('hands', 'spot', SKIN, 0, 1, 6), d('hands', 'spot', SKIN, 0, 1.1, 8)],
  robin_bloom: [d('foot', 'sky', SKIN, 0, 1.5), d('hands', 'spot', 0x55264a, 0, 1.25, 8)],
  franky_pre_ts: [d('orb', 'fly', 0x4bdbff, Spirit), d('fist', 'fly', 0xc93a30, Metal, 1.25)],
  franky_cyborg: [d('orb', 'fly', 0x3cffff, Spirit), d('salvo', 'fly', 0xc93a30, Metal, 1, 7), d('fist', 'sky', 0x2f63c9, Metal, 1.4)],
  brook_pre_ts: [d('pierce', 'hand', 0xc7edff), d('cut', 'spot', 0xc7edff, 0, 1, 2)],
  brook_soul: [d('soul', 'hand', 0x8fdcff, Spirit, 1.2), d('cross', 'spot', 0x8fdcff, 0, 1)],
  jinbe_tide: [d('beast', 'fly', 0x2cafff, Spirit), d('palm', 'spot', 0x2cafff, Spirit, 1.1)],
  boa_empress: [d('heart', 'spot', 0xff4fa8, 0, 1), d('heart', 'fly', 0xff4fa8, 0, 1.3)],
  smoker_white: [d('fist', 'fly', 0xe6edf2, Spirit, 1.4), d('fist', 'hand', 0xe6edf2, Spirit, 1.2)],
  law_surgeon: [d('knife', 'hand', 0x62ffcf, Spirit, 1.2), d('knife', 'sky', 0x4fd8ff, Spirit, 1.4)],
  ace_flame: [d('pillar', 'rise', 0xff6a14), d('sparks', 'spot', 0xb8ff5a, 0, 1, 12), d('orb', 'sky', 0xff8a1c, Flame, 1.6)],
  enel_god: [d('pillar', 'rise', 0x8fdcff, 0, .8), d('orb', 'sky', 0x15224f, 0, 1.5), d('bolt', 'spot', 0x5fc8ff, 0, 1.3)],
  magellan_venom: [d('hydra', 'rise', 0x8d2fd0, Spirit, 1.1, 3), d('hydra', 'rise', 0xc3213d, Spirit, .8, 2)],
  marco_phoenix: [d('wings', 'hand', 0x1fd8ff, 0, 1.2), d('wings', 'hand', 0x1fd8ff), d('wings', 'spot', 0x1fd8ff, 0, 1.6)],
  doflamingo_string: [d('threads', 'fly', 0xff9fd0), d('web', 'spot', 0xffb4dc, 0, 1.2), d('web', 'spot', 0xff6fb5, 0, .9)],
  kizaru_light: [d('leg', 'hand', 0xffe37a, Spirit, 1.15), d('road', 'hand', 0xffd640)],
  akainu_magma: [d('fist', 'sky', 0x4a120a, Lava, 1.5, 3), d('fist', 'hand', 0x4a120a, Lava, 1.6)],
  aokiji_frost: [d('beast', 'sky', 0x9fe9ff, Ice, 1.1), d('lances', 'rise', 0x9fe9ff, Ice, 1, 8)],
  katakuri_mochi: [d('fist', 'fly', 0x2a1f29, 0, 1.35), d('wave', 'spot', 0xf7ebee, 0, 1), d('palm', 'fly', 0xf7ebee, 0, 1.45)],
  fujitora_gravity: [d('press', 'spot', 0xa86bff), d('rock', 'sky', 0x4b3b46, Lava, 1.4), d('rock', 'sky', 0x4b3b46, Lava, 1.9)],
  kaido: [d('club', 'hand', 0x6d6a78, Metal, 1.2), d('beast', 'fly', 0xff5a14, Flame, 1.3), d('club', 'hand', 0x6d6a78, Metal, 1.45),
    d('beast', 'hand', 0xff5a14, Flame, 1.6)],
  bigmom_soul: [d('soul', 'spot', 0xffc7e6, Spirit), d('sun', 'fly', 0xff8a1c, Flame, 1.3)],
  lucci_cp0: [d('pierce', 'hand', 0xffb52e), d('twin', 'hand', HAKI, 0, .9), d('crack', 'spot', 0xffd9a0)],
  loki_elbaf: [d('hammer', 'fly', 0x5a5f73, Metal, 1.4), d('chain', 'fly', 0x7d8494, Metal), d('wings', 'spot', 0x4b1d8f, 0, 1.7),
    d('beast', 'fly', 0x241833, 0, 1.6)],
  sengoku_buddha: [d('palm', 'fly', 0xffc93a, Metal, 1.7), d('palm', 'fly', 0xffc93a, Metal, 2.2)],
  shanks_crimson: [d('crack', 'spot', 0xff1f45), d('cut', 'hand', 0xff1f45, 0, 1.5)],
  garp_fist: [d('fist', 'fly', HAKI, 0, 1.9), d('fist', 'sky', HAKI, 0, 1.45)],
  whitebeard_quake: [d('crack', 'spot', 0xffffff, 0, 1.2), d('wave', 'fly', 0x5fc8ff, Spirit, 1.2), d('crack', 'fly', 0xffffff, 0, 1.3)],
  blackbeard_dark: [d('rock', 'fly', 0x241a30, 0, 1, 6), d('orb', 'spot', 0x0b0512, 0, 1.3)],
  rayleigh_dark: [d('cut', 'hand', 0xffcf66, 0, 1.1), d('cut', 'hand', 0xffcf66, 0, 1.3)],
  roger_king: [d('cut', 'fly', 0xd4002a, 0, 1.6), d('cut', 'hand', 0xd4002a, 0, 1.4)],
};
const PYTHON = d('python', 'fly', HAKI, 0, 1.2);
const ZEUS = d('cloud', 'spot', 0x2c3150, 0, 1.15, 1);

export function stepDrawing(id: FighterId, form: number, snake: boolean, stage: number): Draw {
  if (id === 'luffy_post_ts' && form === 3 && snake) return PYTHON;
  // Big Mom's two companions take turns.
  if (id === 'bigmom_soul' && form === 1 && stage % 2) return ZEUS;
  const bank = DRAWINGS[id];
  return bank[Math.max(0, Math.min(bank.length - 1, form))];
}

const MOVES: Partial<Record<Shape, SkillMotionStyle>> = {
  fist: 'combo_lunge_pierce', twin: 'twin_bazooka', palm: 'twin_bazooka', foot: 'overhead_cleave', leg: 'vertical_split_kick', cut: 'sword_iaido',
  cross: 'sword_slash', nine: 'storm_spiral', pierce: 'combo_lunge_pierce', hands: 'sky_summon_ult', beast: 'roar_mouth_beam', hydra: 'ground_slam',
  wings: 'spin_tornado', lances: 'ground_slam', rock: 'sky_summon_ult', orb: 'beam_cast', hammer: 'overhead_cleave', club: 'thunder_bagua_blitz',
  shell: 'beam_cast', salvo: 'beam_cast', heart: 'beam_cast', knife: 'combo_lunge_pierce', cloud: 'sky_summon_ult', sun: 'sky_summon_ult',
  soul: 'sword_iaido', pillar: 'ground_slam', bolt: 'sky_summon_ult', web: 'combo_spin_backfist', threads: 'combo_spin_backfist', crack: 'twin_bazooka',
  wave: 'twin_bazooka', chain: 'combo_hook_left', horns: 'rocket_slingshot', press: 'overhead_cleave', claw: 'sword_slash', puff: 'spin_sweep',
  road: 'vertical_split_kick', python: 'corkscrew_rifle', sparks: 'sky_summon_ult',
};
/** How the hero moves while this picture is drawn. */
export function stepMotion(art: Draw, kind: StepKind, motion: UltimateMotion): SkillMotionStyle {
  if (kind === 'throw') return art.s === 'leg' ? 'giant_leg_axe' : 'overhead_cleave';
  if (art.via === 'sky' && motion === 'cast' && art.s !== 'foot') return 'sky_summon_ult';
  if (motion === 'flight' && art.s !== 'leg' && art.s !== 'club' && art.s !== 'wings') return 'sky_meteor_drop';
  return MOVES[art.s] ?? 'combo_lunge_pierce';
}

const { sin, cos, PI, max, min, hypot } = Math;
const TAU = PI * 2;
const unit = (v: number) => max(0, min(1, v));
const ease = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);
const white = 0xfffdf2;

export class StepShape {
  readonly group = new THREE.Group();
  private readonly solid = new StepSolids();
  private readonly glow = new StrikeSurface();
  idle = 0;

  constructor() {
    this.group.add(this.solid.mesh, this.glow.mesh);
  }

  /**
   * `source` is the hero's striking hand or foot. `held` (0..1) draws an R that is being kept back:
   * the thing grows in the hand instead of flying.
   */
  draw(art: Draw, lk: Look, cast: UltimateCast, ground: number, time: number, source: THREE.Vector3, low: boolean, facing: number, held?: number) {
    this.idle = 0;
    const { origin: o, target: q, spec: s } = cast, g = this.solid, f = this.glow as StrikeSurface & { n: number; k: number };
    g.low = low;
    g.begin();
    f.n = f.k = 0;
    const span = hypot(q.x - o.x, q.z - o.z), yaw = span > .2 ? Math.atan2(q.x - o.x, q.z - o.z) : facing;
    this.group.position.set(o.x, ground, o.z);
    this.group.rotation.y = yaw;
    const cy = cos(yaw), sy = sin(yaw);
    const local = (x: number, z: number) => ({ x: cy * (x - o.x) - sy * (z - o.z), z: sy * (x - o.x) + cy * (z - o.z) });
    const hand = local(source.x, source.z), y0 = source.y - ground;
    const charging = held !== undefined;
    const p = charging ? .2 + .5 * held : unit(time / s.windup), tail = charging ? 0 : max(0, time - s.windup);
    const t = ease(p, .16, 1), r = max(1.3, min(9, s.radius * (s.shape === 'cone' ? span / s.range : 1)));
    const spots = [local(q.x, q.z), ...(cast.also ?? []).slice(0, 4).map((a) => local(a.x, a.z))];
    const { c, m = Matter.Matte } = art, mid = lk.mid, hot = lk.hot, side = (cast.stage ?? 2) % 2 ? -1 : 1;
    const grow = charging ? .5 + .8 * held : ease(p, 0, .34);
    const big = (art.k ?? 1) * max(.85, min(1.9, r * .3)) * grow;
    /** Where the thing is now, for each place it goes to. */
    const place = (each: (x: number, y: number, z: number, k: number, i: number) => void) => {
      // A held meteor hangs over the place it will hit.
      if (charging && art.s === 'rock') return each(spots[0].x, 11 - 2.5 * held, spots[0].z, big * 1.7, 0);
      if (charging) return each(hand.x, y0 + .35 * big + (art.via === 'sky' ? 2.6 : 0), hand.z + .2, big, 0);
      if (art.via === 'hand') return each(hand.x, y0, hand.z + .5 * big, big, 0);
      if (art.via === 'fly') return each(hand.x * (1 - t), y0 + (1.5 - y0) * t, max(0, hand.z) * (1 - t) + span * t, big, 0);
      spots.forEach((at, i) => each(at.x, art.via === 'sky' ? 13 * (1 - t) ** 1.4 + .75 * big : 0, at.z, spots.length > 1 ? big * .8 : big, i));
    };

    // ------------------------------------------------------------- strips of light
    const strip = (steps: number, rows: number, write: (u: number, v: number, j: number) => void) => f.grid(low ? Math.ceil(steps * .55) : steps, rows, write);
    /** Flames or wind torn off something that moves along +Z. */
    const plume = (x: number, y: number, z: number, long: number, wide: number, color: number, core: number, n = 7) => {
      for (let i = 0; i < (low ? 4 : n); i++) strip(12, 2, (u, v, j) => {
        const a = i * 2.4 + u * 2.6 - time * 10, w = wide * (1 - .55 * u) * (.75 + .3 * sin(a * 2 + i));
        f.vertex(x + cos(a) * w + (v - .5) * .34 * wide * (1 - u), y + sin(a) * w, z - u * long * (.7 + .3 * sin(i * 3)), j === 1 ? core : color,
          (1 - u) * (j === 1 ? .95 : .22));
      });
    };
    /** Curved blade with a dark back and a hot edge. */
    const cut = (a: number, w: number, x: number, y: number, z: number, color: number, depth: number, alpha = 1) => strip(26, 5, (u, v, j) => {
      const k = 2 * u - 1, arc = 1 - k * k, h = w * .19 * arc * (v - .5);
      f.vertex(x + cos(a) * k * w - sin(a) * h, y + sin(a) * k * w + cos(a) * h, z - depth * k * k - depth * .42 * (1 - v) * arc,
        j === 0 ? 0x120a26 : j >= 4 ? white : color, alpha * min(1, arc * 7) * (j === 0 ? 0 : j === 5 ? .5 : j === 1 ? .5 : .97));
    });
    const hoop = (x: number, y: number, z: number, size: number, color: number, lay = 0, alpha = 1) => strip(28, 2, (u, v, j) => {
      const b = u * TAU, w = size * (.86 + .14 * v);
      f.vertex(x + cos(b) * w, y + sin(b) * w * cos(lay), z + sin(b) * w * sin(lay), j === 1 ? white : color, alpha * (j === 1 ? .9 : .22));
    });
    const zig = (seed: number, color: number, wide: number, path: (u: number, j: number, side: number, c: number, a: number) => void) =>
      strip(26, 4, (u, v, j) => {
        const b = seed * 36 + Math.floor(time * 18) * 4.7;
        path(u, (.56 * sin(u * 331 + b) + .44 * sin(u * 96 + b * 3) + .3 * sin(u * 37 - b)) * sin(PI * u), (v - .5) * wide, j === 2 ? white : color, j === 0 || j === 4 ? 0 : 1);
      });

    // ------------------------------------------------------------- things with a body
    const fist = (color: number, mat: MatterId, arm = 2.6) => {
      g.blob(0, 0, 0, .66, .6, .6, color, mat, .5);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .335, h = .1 - .05 * Math.abs(i - 1.5);
        g.blob(x, h, .5, .185, .33, .3, color, mat, .35).blob(x, -.27, .42, .17, .2, .27, color, mat, .35);
      }
      g.blob(-.24, -.37, .62, .42, .17, .2, color, mat, .2);
      if (arm) g.tube((u, v) => v.set(0, 0, -.35 - u * arm), (u) => .45 - .07 * sin(PI * u), color, mat, (u) => 1 - u ** 1.6, 8, 12);
    };
    const palm = (color: number, mat: MatterId, arm = 2) => {
      g.blob(0, -.08, 0, .64, .68, .24, color, mat, .5);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .34, h = [.72, .92, .88, .64][i];
        g.tube((u, v) => v.set(x * (1 + .16 * u), .42 + u * h, .02 + .16 * u * u), (u) => .165 * Math.sqrt(max(0, 1 - u ** 6)), color, mat, undefined, 7, 8);
      }
      g.tube((u, v) => v.set(-.46 - u * .55, -.34 + u * .62, .06), (u) => .17 * Math.sqrt(max(0, 1 - u ** 6)), color, mat, undefined, 7, 8);
      if (arm) g.tube((u, v) => v.set(0, -.55 - u * arm * .35, -.1 - u * arm), (u) => .36 + .08 * u, color, mat, (u) => 1 - u ** 1.6, 7, 10);
    };
    /** Standing leg, sole on the floor, toes to +Z. */
    const leg = (color: number, mat: MatterId, shoe: boolean, long = 4.6) => {
      g.tube((u, v) => v.set(0, .3 + u * long, -.34 + .22 * u), (u) => .33 + .2 * u, color, mat, (u) => 1 - u ** 2.4, 9, 12);
      g.blob(0, .2, .26, .4, .27, .92, shoe ? 0x0c0c10 : color, shoe ? Matter.Metal : mat, .4);
      if (!shoe) for (let i = 0; i < 5; i++) g.blob((i - 2) * .185, .13, 1.12 - .045 * i * i * .5, .11, .12, .15, color, mat);
    };
    const head = (color: number, mat: MatterId, horns: number, open: number) => {
      g.blob(0, .08, .1, .56, .46, .72, color, mat, .2).blob(0, .02, .86, .38, .28, .56, color, mat, .4);
      g.blob(0, -.3 - .22 * open, .62, .32, .12, .6, color, mat, .4);
      for (const x of [-1, 1]) {
        g.blob(x * .36, .3, .52, .1, .1, .12, 0xffe75a, Matter.Metal);
        g.tube((u, v) => v.set(x * (.26 + .42 * u), .4 + .62 * u, -.05 - .95 * u * u), (u) => .13 * (1 - u) + .01, horns, Matter.Matte, undefined, 7, 7);
        for (let i = 0; i < 3; i++) g.blob(x * (.1 + i * .1), -.16, 1.28 - i * .2, .045, .13, .05, WHITE);
      }
    };
    const face = (y: number, z: number, k: number) => {
      for (const x of [-1, 1]) g.blob(x * .36 * k, y + .14 * k, z, .2 * k, .27 * k, .12 * k, WHITE).blob(x * .33 * k, y + .1 * k, z + .1 * k, .08 * k, .12 * k, .06 * k, 0x111118);
      g.tube((u, v) => v.set((u - .5) * 1.05 * k, y - .22 * k - .26 * k * sin(PI * u), z + .02), () => .075 * k, WHITE, 0, undefined, 9, 6);
    };

    switch (art.s) {
      case 'fist': case 'twin': place((x, y, z, k, i) => {
        const from = art.via === 'sky' || art.via === 'spot';
        // Struck from the front at a seal: the hand comes in low from the caster's side.
        if (art.via === 'spot') y = 1.35;
        const pitch = art.via === 'sky' ? PI / 2 : 0;
        const list = art.s === 'twin' ? [-1, 1] : art.via === 'sky' && art.n ? [0, 1, 2] : [0];
        for (const j of list) {
          const dx = art.s === 'twin' ? j * .82 * k : j ? (j === 1 ? -1 : 1) * r * .46 : 0;
          const late = art.via === 'sky' && j ? .16 * j : 0, yy = late ? y + 13 * max(0, late - tail) * 5 * (1 - unit(tail * 5)) : y;
          g.pose(x + dx, yy, z + (from && art.via === 'spot' ? -2.4 * k * (1 - t) - .6 * k : 0) + (j && art.via === 'sky' ? (j - 1.5) * r * .5 : 0), 0, pitch, side * .2 + j * .1, k);
          fist(c, m, art.via === 'spot' ? 1.6 : 2.8);
          if (art.via === 'sky') for (let n = 0; n < 5; n++) strip(10, 2, (u, v, q2) => {
            const a = n * 1.26 + time * 5;
            f.vertex(x + dx + cos(a) * .8 * k * (1 - .4 * u) + (v - .5) * .4, yy + u * 5 * k, z + sin(a) * .8 * k * (1 - .4 * u), q2 === 1 ? hot : mid, (1 - u) * (q2 === 1 ? .9 : .2));
          });
        }
        if (art.via !== 'sky') plume(x, y, z - .8 * k, 3.4 * k, .75 * k, mid, hot, i ? 4 : 7);
      }); break;

      case 'palm': place((x, y, z, k) => {
        if (art.via === 'spot') { y = 1.3; z -= 1.8 * k * (1 - t) + .4 * k; }
        g.pose(x, y + .1 * k, z, 0, 0, side * .12, k);
        palm(c, m);
        hoop(x, y, z + .3 * k, 1.5 * k * (.6 + .5 * t), mid);
        plume(x, y, z - .4 * k, 2.8 * k, .7 * k, mid, hot, 5);
      }); break;

      case 'leg': place((x, y, z, k) => {
        // The leg lies along the way, sole first.
        g.pose(x, y, z, side * .25, -PI / 2 + .12, side * .5, k * .92);
        leg(c, m, m === Matter.Matte, 3.4);
        plume(x, y, z + .2 * k, 3.8 * k, .72 * k, mid, hot, 9);
        cut(side * (.5 + 1.1 * t), 1.9 * k * (.4 + .6 * t), x, y, z + .4 * k, mid, 1.7 * k);
      }); break;

      case 'foot': place((x, y, z, k) => {
        g.pose(x, y - .75 * big, z - .3 * k, 0, 0, 0, k * 1.35);
        leg(c, m, false, 6);
        hoop(x, .16, z, r * (.4 + .6 * t), mid, PI / 2);
      }); break;

      case 'horns': place((x, y, z, k) => {
        g.pose(x, y - .2 * k, z, 0, .3, 0, k);
        for (const j of [-1, 1]) {
          g.tube((u, v) => v.set(j * (.35 + 1.5 * u), .2 + 1.5 * u * u, .2 + 1.5 * sin(PI * u * .8)), (u) => .24 * (1 - .75 * u), c, m, undefined, 10, 8);
          for (let i = 1; i < 4; i++) g.tube((u, v) => v.set(j * (.35 + 1.5 * i * .26 + .3 * u), .2 + 1.5 * (i * .26) ** 2 + .75 * u, .2 + 1.5 * sin(PI * i * .21) + .5 * u), (u) => .13 * (1 - u) + .01, c, m, undefined, 5, 6);
        }
        plume(x, y, z - .4 * k, 3 * k, 1.2 * k, mid, hot, 7);
      }); break;

      case 'cut': case 'cross': case 'nine': place((x, y, z, k, i) => {
        const at = art.via === 'spot' ? 1.4 : max(1.2, y), w = r * (art.via === 'spot' ? .95 : .62) * (art.k ?? 1);
        const n = art.s === 'nine' ? 9 : art.s === 'cross' ? 3 : art.n ?? 1;
        for (let j = 0; j < n; j++) {
          const group = Math.floor(j / 3), late = art.s === 'nine' ? group * .14 : 0;
          const phase = ease(p, .1 + late, .8 + late * .5), lane = art.s === 'nine' ? j % 3 - 1 : 0;
          const a = art.s === 'nine' ? group * PI / 3 - .9 + lane * .1 + (1 - phase) * 1.7 :
            art.s === 'cross' ? [.72, -.72, .02][j] * side + (1 - phase) * 1.5 * side : side * (j ? .75 : -.5) + (1 - phase) * 2 * side;
          cut(a, w * (.12 + .88 * phase), x + lane * .4, at + lane * .5, z + (art.via === 'spot' ? .2 : .6) - j * .1, [c, mid, hot][group % 3] ?? c, w * .8, art.s === 'nine' ? .92 : 1);
          // The blow leaves a fading echo behind the hero.
          if (art.via === 'hand' && !low && j < 3) cut(a - side * .16, w * .9 * phase, x, at, z - 1.1, c, w * .9, .32);
        }
        if (lk.el === 'crimson') for (let j = 0; j < 4; j++) zig(j + i, c, .3, (u, e, v, col, al) =>
          f.vertex(x + (j % 2 ? 1 : -1) * w * u * .9 + e * .5, at + (j < 2 ? 1 : -.4) * w * .5 * u + e * .6 + v, z - w * .3 * u, col === white ? 0xff4058 : 0x24000a, al * (1 - u)));
      }); break;

      case 'pierce': place((x, y, z, k) => {
        const long = 4.5 * k * (.3 + .7 * t);
        g.pose(x, y, z, 0, PI / 2, 0, 1);
        g.tube((u, v) => v.set(0, (u - .35) * long, 0), (u) => .17 * k * sin(PI * min(1, u * .72 + .02)) * (1 - u) + .02, hot, Spirit, undefined, 10, 7);
        for (let i = 0; i < 4; i++) hoop(x, y, z - i * .95 * k + (time * 9 % .95), .42 * k * (1 + i * .34), mid, 0, 1 - i * .22);
        plume(x, y, z, 4.4 * k, .3 * k, mid, hot, 6);
      }); break;

      case 'hands': spots.forEach((at) => {
        const n = low ? 5 : art.n ?? 6, wide = min(4.2, r * .72) * (art.k ?? 1), h = wide * .9;
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n + .3, up = ease(p, i * .03, .55), shut = ease(p, .5, 1);
          const path = (u: number, v: THREE.Vector3) => {
            const w = wide * (1 - (.28 + .5 * shut) * u ** 1.4);
            v.set(cos(a + shut * .5 * u) * w, sin(min(1, u * .9) * PI * .62) * h * up, sin(a + shut * .5 * u) * w);
          };
          g.pose(at.x, 0, at.z);
          g.tube(path, (u) => .23 - .08 * u, c, m, undefined, 9, 8);
          const tip = new THREE.Vector3();
          path(1, tip);
          g.pose(at.x + tip.x, tip.y, at.z + tip.z, -a - PI / 2 - shut * .5, .5 + shut * .5, 0, .46);
          palm(c, m, 0);
        }
        // Petals drift out of the ring the arms grew from.
        for (let i = 0; i < (low ? 5 : 12); i++) strip(4, 1, (u, v) => {
          const a = i * 2.4 + time * 1.4, w = wide * (.5 + .7 * ((i * .618 + time * .7) % 1)), y = .3 + 2.4 * ((i * .37 + time * .8) % 1);
          f.vertex(at.x + cos(a) * w + (u - .5) * .42, y + sin(PI * u) * (v - .5) * .3, at.z + sin(a) * w + (v - .5) * .3, i % 3 ? mid : hot, .9);
        });
      }); break;

      case 'beast': case 'python': place((x, y, z, k) => {
        const sky = art.via === 'sky', back = (art.via === 'hand' ? 5.5 : 7) * (.3 + .7 * p);
        const body = (u: number, v: THREE.Vector3) => {
          const w = art.s === 'python' ? .5 : .85;
          if (sky) v.set(sin(u * 7 + time * 6) * .8 * k * u, y + u * 6 * k, u * 1.5 * k);
          else v.set(sin(u * 6.5 - time * 9) * w * k * u + (x - 0) * 1, y + cos(u * 5 - time * 7) * .55 * k * u, z - u * back * k * .62);
        };
        g.pose(sky ? x : 0, 0, sky ? z : 0);
        g.tube(body, (u) => k * (art.s === 'python' ? .4 : .52 * (1 - .72 * u)), c, m, (u) => 1 - u ** 3, 22, 11);
        if (art.s === 'python') {
          g.pose(x, y, z, 0, 0, 0, k);
          fist(c, m, 0);
        } else {
          // A ridge of spines runs down its back.
          if (m !== Matter.Spirit) for (let i = 1; i < 8; i++) {
            const at = new THREE.Vector3();
            body(i / 9, at);
            g.pose((sky ? x : 0) + at.x, at.y + .46 * k * (1 - i / 11), (sky ? z : 0) + at.z, 0, -.5, 0, k * (1 - i / 12));
            g.tube((u, v) => v.set(0, u * .55, -u * .4), (u) => .14 * (1 - u) + .01, m === Matter.Ice ? 0xe8fdff : hot, 0, undefined, 3, 5);
          }
          g.pose(x, y, z, 0, sky ? PI / 2 - .2 : 0, sin(time * 8) * .1, k * 1.05);
          head(c, m, m === Matter.Ice ? 0xe8fdff : lk.el === 'water' ? 0xdff6ff : 0xffe2a0, .4 + .6 * sin(p * PI));
        }
        if (!sky) plume(x, y, z - .6 * k, 4 * k, .8 * k, mid, hot, 7);
      }); break;

      case 'hydra': spots.forEach((at) => {
        const n = spots.length > 1 ? 1 : art.n ?? 3, k = big * .95;
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n + .5, up = ease(p, i * .08, .9), h = (4.2 + (i % 2)) * k * up;
          const w = n > 1 ? r * .36 : 0;
          const body = (u: number, v: THREE.Vector3) => v.set(cos(a) * w * (1 - .5 * u) + sin(u * 5 + time * 5 + i) * .5 * k, u * h, sin(a) * w * (1 - .5 * u) + cos(u * 4 + time * 4 + i) * .45 * k);
          g.pose(at.x, 0, at.z);
          g.tube(body, (u) => k * (.72 - .26 * u), c, m, undefined, 14, 10);
          const tip = new THREE.Vector3();
          body(1, tip);
          g.pose(at.x + tip.x, tip.y, at.z + tip.z, a * .4 + sin(time * 3 + i) * .4, .35, 0, k * .92);
          head(c, m, 0xf0b8ff, .5 + .5 * sin(time * 9 + i));
        }
        for (let i = 0; i < 3; i++) hoop(at.x, .2 + i * .1, at.z, r * (.4 + .25 * i) * (.5 + .5 * p), mid, PI / 2, .8);
      }); break;

      case 'wings': place((x, y, z, k) => {
        const spot = art.via === 'spot', y1 = spot ? 1.6 : y, w = (spot ? r * .8 : 2.6 * k) * ease(p, 0, .6), shut = spot ? ease(p, .3, 1) : 0;
        const dark = lk.el !== 'phoenix';
        for (const j of [-1, 1]) for (let i = 0; i < 9; i++) strip(14, 3, (u, v, e) => {
          const long = w * (.45 + i * .075), a = (1 - shut * .75) * (.32 + i * .05);
          const px = j * long * u * cos(shut * u * 1.6), pz = -u * (9 - i) * .34 * (w / 2.6) + long * u * sin(shut * u * 1.6);
          f.vertex(x + px, y1 + long * u * (sin(9 * time) * .16 * (1 - shut) + a) + sin(PI * u) * (v - .5) * .62 * (w / 3), z + pz + sin(PI * u) * v * .5,
            e === 2 ? (dark ? 0xffd85c : white) : e === 1 ? mid : dark ? 0x1a0733 : i % 2 ? 0x0a8cff : c, e === 0 ? .1 : .9 * (1 - .25 * u));
        });
        plume(x, y1, z, 3.2 * k, .5 * k, mid, hot, 6);
      }); break;

      case 'lances': spots.forEach((at) => {
        const n = low ? 5 : spots.length > 1 ? 6 : art.n ?? 8;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4, w = i ? r * (.2 + .62 * (i / n)) : 0, h = (2.4 + 2.6 * Math.abs(sin(i * 7.3))) * (art.k ?? 1) * (.6 + r * .08) * ease(p, .25 + i * .05, .95);
          g.pose(at.x + cos(a) * w, -.05, at.z + sin(a) * w, 0, sin(a) * .28, -cos(a) * .28);
          g.tube((u, v) => v.set(0, u * h, 0), (u) => (m === Matter.Ice ? .46 : .26) * (1 - u ** 2.2) + .01, c, m, undefined, m === Matter.Ice ? 5 : 9, m === Matter.Ice ? 6 : 8);
          if (m !== Matter.Ice) for (let e = 1; e < 4; e++) g.blob(0, h * e / 4.4, 0, .3 * (1 - (e / 5) ** 2), .07, .3 * (1 - (e / 5) ** 2), 0xb9e07a);
        }
        hoop(at.x, .16, at.z, r * (.4 + .6 * t), mid, PI / 2);
      }); break;

      case 'rock': place((x, y, z, k) => {
        const n = art.n ?? 1;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4, w = n > 1 ? r * .3 * (.5 + t) : 0, s2 = n > 1 ? k * (.36 + .1 * (i % 3)) : k * 1.05;
          const px = x + cos(a) * w, py = (n > 1 ? y + sin(a) * w * .6 : y), pz = z + sin(a * 1.7) * w;
          g.pose(px, py, pz, time * 3 + i, time * 4.2 + i, 0, s2);
          g.blob(0, 0, 0, 1, .92, 1, c, m, .3, 1, .085);
          if (art.via === 'sky') for (let e = 0; e < (low ? 5 : 10); e++) strip(12, 2, (u, v, j) => {
            const b = e * 2.4 + time * 6, rr = s2 * (1.05 - .5 * u) * (.85 + .2 * sin(b * 2 + u * 6));
            f.vertex(px + cos(b + u) * rr + (v - .5) * .5 * s2 * (1 - u), py + u * 4.6 * s2, pz + sin(b + u) * rr, j === 1 ? 0xffd97a : 0xff5a14, (1 - u) * (j === 1 ? .95 : .25));
          });
        }
        if (art.via !== 'sky') plume(x, y, z, 3.4 * k, r * .3, mid, hot, 6);
        else if (!charging) hoop(x, .16, z, r * (1.4 - .5 * t), 0xff7a2a, PI / 2);
      }); break;

      case 'orb': case 'sun': place((x, y, z, k) => {
        if (art.via === 'spot') y = 1.4;
        const s2 = k * (art.s === 'sun' ? 1.05 : 1);
        g.pose(x, y, z, 0, 0, 0, s2);
        g.blob(0, 0, 0, 1, 1, 1, c, m);
        if (art.s === 'sun') face(.05, .92, 1);
        for (let i = 0; i < (low ? 2 : 4); i++) hoop(x, y, z, s2 * (1.22 + .14 * i + .06 * sin(time * 12 + i)), i % 2 ? hot : mid, i * .8 + time * 3, .85);
        if (lk.el === 'thunder' || lk.el === 'dark') for (let i = 0; i < (low ? 3 : 7); i++) zig(i, mid, .26, (u, e, v, col, al) => {
          const a = i * 2.4 + u * 2.2, w = s2 * (1.06 + .1 * e);
          f.vertex(x + cos(a) * w * sin(.5 + i) + v, y + sin(a) * w + e * .2, z + cos(a + i) * w * .8, col, al);
        });
        if (m === Matter.Flame || art.s === 'sun') for (let i = 0; i < (low ? 6 : 14); i++) strip(8, 2, (u, v, j) => {
          const a = i * TAU / 14 + time * .9, w = s2 * (1 + u * (.5 + .3 * sin(time * 9 + i * 2))), e = (v - .5) * .55 * s2 * (1 - u);
          f.vertex(x + cos(a) * w - sin(a) * e, y + sin(a) * w + cos(a) * e, z, j === 1 ? hot : mid, (1 - u) * (j === 1 ? 1 : .3));
        });
      }); break;

      case 'cloud': spots.forEach((at) => {
        const k = big * .9, y = 3.4 + .3 * sin(time * 5), n = low ? 4 : 7;
        g.pose(at.x, y, at.z, 0, 0, 0, k);
        for (let i = 0; i < n; i++) g.blob(cos(i * 2.4) * .95 * (i ? 1 : 0), sin(i * 3.1) * .22, sin(i * 2.4) * .6 * (i ? 1 : 0), .82 - .05 * i, .58, .66, c, m);
        if (art.n) face(.02, .78, .92);
        for (let i = 0; i < (low ? 2 : 5); i++) zig(i, mid, .3, (u, e, v, col, al) => {
          const a = i * 2.4, w = r * .5 * u * (i ? 1 : 0);
          f.vertex(at.x + cos(a) * w + e * .7 + v, (y - .4 * k) * (1 - u), at.z + sin(a) * w + e * .5, col, al * ease(p, .35, .8));
        });
      }); break;

      case 'hammer': place((x, y, z, k) => {
        const spin = time * 17;
        g.pose(x, y, z, 0, spin, 0, k * .92);
        g.blob(0, 0, 0, .62, .56, 1.08, c, m, .92);
        for (const e of [-.72, .72]) g.blob(0, 0, e, .68, .62, .13, 0xe8b13c, Matter.Metal, .92);
        g.tube((u, v) => v.set(0, -.4 - u * 2.5, 0), () => .12, 0x6b4630, 0, undefined, 4, 8).blob(0, -2.95, 0, .2, .2, .2, 0xe8b13c, Matter.Metal);
        for (let i = 0; i < (low ? 1 : 3); i++) strip(24, 2, (u, v, j) => {
          const a = -spin + u * 4.4 + i * .5, w = k * (2.5 - i * .5) * (.86 + .14 * v);
          f.vertex(x + (i - 1) * .16, y + sin(a) * w, z + cos(a) * w, j === 1 ? white : mid, (1 - u) * (j === 1 ? .85 : .25));
        });
        for (let i = 0; i < 4; i++) zig(i, mid, .22, (u, e, v, col, al) => f.vertex(x + sin(i * 2) * 1.4 * k * u + e * .5, y + cos(i * 2) * 1.5 * k * u + e * .5 + v, z - u * 2.4 * k, col, al));
      }); break;

      case 'club': place((x, y, z, k) => {
        const swing = -2.1 + 2.9 * ease(p, .3, 1);
        g.pose(x, y, z - .3, side * .35 * (1 - t), swing, side * .3, k);
        g.tube((u, v) => v.set(0, -.5 + u * 3.7, 0), (u) => .13 + .4 * ease(u, .22, .6) * (1 - .12 * u), c, m, undefined, 12, 8);
        for (let ring = 0; ring < 5; ring++) for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 + ring * .6;
          g.blob(cos(a) * .52, 1.15 + ring * .46, sin(a) * .52, .12, .12, .12, 0xd9c27a, Matter.Metal);
        }
        g.tube((u, v) => v.set(cos(u * TAU) * .14, -.1, sin(u * TAU) * .14), () => .06, 0x8a2435, 0, undefined, 8, 5);
        for (let i = 0; i < (low ? 1 : 3); i++) strip(22, 2, (u, v, j) => {
          const a = swing - u * 1.9 * ease(p, .35, .8), w = k * (3.3 - i * .55) * (.88 + .12 * v);
          f.vertex(x + (i - 1) * .2, y + cos(a) * w, z - .3 + sin(a) * w, j === 1 ? white : i === 1 ? 0xff2e52 : mid, (1 - u) * (j === 1 ? .9 : .3));
        });
        for (let i = 0; i < (low ? 2 : 5); i++) zig(i, i % 2 ? 0xff2e52 : mid, .24, (u, e, v, col, al) => {
          const w = k * (1 + 2.2 * u);
          f.vertex(x + e * .8 + v, y + cos(swing) * w + e * .5, z + sin(swing) * w + sin(i * 2) * .5, col, al);
        });
      }); break;

      case 'shell': case 'salvo': place((x, y, z, k) => {
        const n = art.n ?? 1;
        for (let i = 0; i < n; i++) {
          const w = n > 1 ? r * .32 : 0, a = i * 2.4 + time * 2, px = x + cos(a) * w, py = y + sin(a) * w * .5 + (n > 1 ? sin(PI * t) * 1.6 : 0), pz = z - (i % 3) * .8, s2 = n > 1 ? k * .52 : k * .9;
          g.pose(px, py, pz, 0, 0, time * 9, s2);
          g.blob(0, 0, 0, .42, .42, .82, c, m, .3).blob(0, 0, .74, .3, .3, .42, n > 1 ? 0xf0f3f6 : hot, m);
          for (let e = 0; e < 3; e++) g.blob(cos(e * TAU / 3) * .42, sin(e * TAU / 3) * .42, -.66, .16, .16, .34, 0xf0d27a, Matter.Metal, .8);
          plume(px, py, pz - .6 * s2, 4.2 * s2, .36 * s2, mid, hot, n > 1 ? 3 : 8);
        }
        if (n === 1) for (let i = 0; i < 3; i++) hoop(x, y, z - 1.2 - i * 1.4, (.7 + .3 * i) * k, mid, 0, .8 - .2 * i);
      }); break;

      case 'heart': place((x, y, z, k, i) => {
        if (art.via === 'spot') y = 1.9 + .2 * sin(time * 9 + i);
        // Drawn like a bow it is held out in front, and leans back so that it is seen as a heart from above.
        if (charging) { k *= .6; z += 1.1 * k; }
        const beat = 1 + .1 * sin(time * 16), s2 = k * .078 * beat * 1.15;
        g.pose(x, y, z, 0, art.via === 'fly' ? -.8 : 0, sin(time * 4 + i) * .1, 1);
        g.medal((a, o2) => { o2.x = 16 * sin(a) ** 3 * s2; o2.y = (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) * s2; }, .5 * k, c, m);
        if (art.via === 'fly' || charging) {
          g.pose(x, y, z, 0, PI / 2, 0, k);
          g.tube((u, v) => v.set(0, -1.4 + u * 3.5, 0), () => .06, 0xffe6f2, Matter.Metal, undefined, 4, 6);
          g.tube((u, v) => v.set(0, 2.05 + u * .7, 0), (u) => .24 * (1 - u) + .01, 0xfff4fa, Matter.Metal, undefined, 3, 6);
        }
        for (let e = 0; e < 3; e++) hoop(x, y, z - .1 * e, 1.2 * k * (1 + e * .24), mid, 0, .75 - .2 * e);
        plume(x, y, z, 3.4 * k, .4 * k, mid, hot, 5);
      }); break;

      case 'knife': place((x, y, z, k) => {
        if (art.via === 'sky') {
          g.pose(x, y + .6 * k, z, 0, PI, 0, k * 1.1);
          g.tube((u, v) => v.set(0, u * 2.6, 0), (u) => .3 * (1 - u) + .01, c, m, undefined, 6, 6).blob(0, -.05, 0, .62, .09, .2, 0xe9f1f5, Matter.Metal, .8).tube((u, v) => v.set(0, -.1 - u * 1.1, 0), () => .1, 0x2b2f3a, 0, undefined, 3, 7);
          for (let i = 0; i < 5; i++) zig(i, mid, .24, (u, e, v, col, al) => f.vertex(x + cos(i * 1.3) * r * .7 * u + e * .5, .3 + (1 - u) * 2.4 * t + e * .4 + v, z + sin(i * 1.3) * r * .7 * u, col, al * t));
        } else {
          // A short blade of light pushed into the chest, and the cross of light it opens.
          g.pose(x, y, z, 0, PI / 2, 0, k);
          g.tube((u, v) => v.set(0, u * 1.9, 0), (u) => .16 * (1 - u ** 3) + .01, c, m, undefined, 7, 7);
          const flash = unit(tail / .12) * (1 - unit((tail - .12) / .2));
          for (const a of [0, PI / 2]) strip(20, 2, (u, v, j) => {
            const e = (2 * u - 1) * r * (.35 + .8 * flash), h = (v - .5) * .5 * (1 - Math.abs(2 * u - 1));
            f.vertex(x + cos(a) * e - sin(a) * h, y + sin(a) * e + cos(a) * h, z + 1.5 * k, j === 1 ? white : c, (.35 + .65 * flash) * (j === 1 ? 1 : .3));
          });
          plume(x, y, z + .6, 2.8 * k, .3 * k, c, white, 6);
        }
        // The film of the Room stays around the place.
        if (art.via === 'sky') hoop(x, .16, z, r * (.5 + .5 * t), mid, PI / 2);
      }); break;

      case 'soul': place((x, y, z, k, i) => {
        const n = art.via === 'hand' ? 1 : low ? 2 : 3;
        for (let e = 0; e < n; e++) {
          const a = e * 2.1 + time * 2.4, up = art.via === 'hand' ? y : .8 + 3.2 * ((p + tail * 1.4) * .7 + e * .16), w = art.via === 'hand' ? 0 : .9 - .2 * e;
          const px = x + cos(a) * w, pz = z + sin(a) * w, s2 = k * (n > 1 ? .5 : .85);
          g.pose(px, up, pz, art.via === 'hand' ? 0 : a, art.via === 'hand' ? .35 : 0, sin(time * 6 + e) * .15, s2);
          g.blob(0, .1, 0, .62, .68, .56, art.via === 'hand' ? 0xf4f8ff : c, m);
          g.tube((u, v) => v.set(sin(u * 5 + time * 8) * .28 * u, -.2 - u * (art.via === 'hand' ? .7 : 1.8), -u * (art.via === 'hand' ? 3.2 : .2)), (u) => .52 * (1 - u) ** .8 + .01, c, m, undefined, 10, 9);
          for (const j of [-1, 1]) g.blob(j * .24, .16, .5, .13, .2, .1, 0x141020);
          if (art.via === 'hand') g.blob(0, .82, -.1, .82, .62, .72, 0x17161f, 0, 0, 1, .05);
          else g.blob(0, -.12, .52, .14, .09, .06, 0x141020);
        }
        plume(x, art.via === 'hand' ? y : 1.4 + i * 0, z, 3 * k, .5 * k, mid, hot, 6);
      }); break;

      case 'pillar': spots.forEach((at) => {
        const h = 12 * ease(p, .35, 1), w = min(3.2, r * .5) * (art.k ?? 1) * (.4 + .6 * t) * (1 + .5 * unit(tail * 5));
        strip(20, 2, (u, v, j) => f.vertex(at.x + (v - .5) * 2 * w * (.5 + .5 * u) * (.85 + .15 * sin(u * 9 - time * 22)), u * h, at.z, j === 1 ? white : mid, (1 - u ** 3) * (j === 1 ? .92 : .1)));
        for (let i = 0; i < (low ? 4 : 9); i++) strip(18, 2, (u, v, j) => {
          const a = i * TAU / 9 + u * 3.4 - time * 7, e = w * (.55 + .5 * u + .16 * sin(u * 13 + i - time * 14)) + v * .35;
          f.vertex(at.x + cos(a) * e, u * h * (.72 + .28 * sin(i * 5) ** 2), at.z + sin(a) * e * .8, j === 1 ? hot : i % 3 ? mid : c, (1 - u) ** .7 * (j === 1 ? .9 : .22));
        });
        if (lk.el === 'thunder') for (let i = 0; i < 4; i++) zig(i, mid, .4, (u, e, v, col, al) => f.vertex(at.x + e * 1.6 + v + sin(i) * w * .6, 13 * (1 - u), at.z + e, col, al * t));
        hoop(at.x, .18, at.z, r * (.35 + .65 * t), mid, PI / 2);
      }); break;

      case 'bolt': spots.forEach((at) => {
        const n = low ? 3 : 6;
        for (let i = 0; i < n; i++) zig(i, i % 2 ? mid : c, i ? .42 : .95 * (art.k ?? 1), (u, e, v, col, al) => {
          const a = i * 2.4, w = i ? r * .7 * max(0, u - .45) * 1.8 : 0;
          f.vertex(at.x + cos(a) * w + e * 1.3 + v, 14 * (1 - u), at.z + sin(a) * w + e * .8, col, al * ease(p, .5, .85));
        });
        hoop(at.x, .16, at.z, r * (1.25 - .55 * p), mid, PI / 2);
        hoop(at.x, 13.5, at.z, 1.8 * p, mid, PI / 2, .8);
      }); break;

      case 'web': spots.forEach((at) => {
        const w = r * (.35 + .65 * t), n = low ? 8 : 14;
        for (let i = 0; i < n; i++) strip(12, 2, (u, v, j) => {
          const a = i * TAU / n, e = (v - .5) * .11, h = art.k && art.k > 1 ? 7 * sin(u * PI * .5) : 3.2 * sin(PI * u);
          const k = art.k && art.k > 1 ? w * cos(u * PI * .5) : w * u;
          f.vertex(at.x + cos(a) * k - sin(a) * e, .1 + h * p, at.z + sin(a) * k + cos(a) * e, j === 1 ? white : mid, j === 1 ? .95 : .3);
        });
        for (let e = 1; e < 5; e++) strip(n, 2, (u, v, j) => {
          const a = u * TAU, k = w * e / 4.4 + (v - .5) * .1;
          f.vertex(at.x + cos(a) * k, .14 + .06 * e, at.z + sin(a) * k, j === 1 ? white : mid, j === 1 ? .9 : .25);
        });
      }); break;

      case 'threads': for (let i = 0; i < (low ? 5 : 11); i++) strip(24, 2, (u, v, j) => {
        const x = (i - 5) * r * .17, sway = sin(u * 8 + i * 1.7 - time * 16) * .35 * sin(PI * u);
        f.vertex(x * (1 - .75 * u) + sway + (v - .5) * .12, .5 + (y0 - .5) * u + sin(PI * u) * (1 + .4 * sin(i * 2)), span * u, j === 1 ? white : mid,
          (j === 1 ? .95 : .28) * ease(p, 0, .2) * (u > t - .5 ? 1 : .25));
      }); break;

      case 'crack': (art.via === 'fly' ? [{ x: 0, z: span * t }] : spots).forEach((at) => {
        // The air itself breaks like glass.
        const n = low ? 7 : 13, y = 1.9, w = r * .92 * (art.k ?? 1) * ease(p, .2, 1);
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n + .2 * sin(i * 3);
          strip(8, 2, (u, v, j) => {
            const bend = .1 * sin(i * 5 + Math.floor(u * 4) * 2.1), e = (v - .5) * .34 * (1 - u * .8);
            f.vertex(at.x + cos(a + bend) * w * u - sin(a) * e, y + sin(a + bend) * w * .62 * u + cos(a) * e, at.z - .5 * u * u, j === 1 ? white : mid, (j === 1 ? 1 : .35) * (1 - .55 * u));
          });
          if (!low) strip(5, 2, (u, v, j) => {
            const k = (.35 + .4 * (i % 2)) * w, b = a + u * TAU / n;
            f.vertex(at.x + cos(b) * k, y + sin(b) * k * .62 + (v - .5) * .16, at.z - .2, j === 1 ? white : mid, j === 1 ? .9 : .25);
          });
        }
        if (lk.el === 'crimson') for (let i = 0; i < 6; i++) zig(i, 0xff1f3f, .36, (u, e, v, col, al) => f.vertex(at.x + cos(i * 1.05) * r * u + e * .8, .5 + 2.4 * sin(PI * u) + e * .8 + v, at.z + sin(i * 1.05) * r * u, col === white ? 0xff3a55 : 0x1c0008, al));
        hoop(at.x, .18, at.z, r * (.3 + .7 * t), mid, PI / 2);
      }); break;

      case 'wave': {
        const z1 = art.via === 'fly' ? span * t : spots[0].z, h = (2.6 + r * .22) * ease(p, 0, .5) * (1 - .5 * unit(tail * 3));
        for (let i = 0; i < 3; i++) strip(26, 10, (u, v) => {
          const x = u * 2 - 1, b = v * PI * 1.24, crest = h * (1 - i * .2) * (1 + .12 * sin(12 * u + time * 8));
          f.vertex((art.via === 'fly' ? 0 : spots[0].x) + x * r, crest * (1 - cos(b)) * .52, z1 - i * 1.4 - sin(b) * 1.5 - x * x * 1.3, v > .82 ? white : v > .5 ? mid : c, .82);
        });
        for (let i = 0; i < (low ? 5 : 11); i++) g.pose((art.via === 'fly' ? 0 : spots[0].x) + (i / 10 * 2 - 1) * r * .95, h * .98 + .18 * sin(i * 4 + time * 9), z1 + .55 - ((i / 10 * 2 - 1) ** 2) * 1.3).blob(0, 0, 0, .34, .28, .3, WHITE, Matter.Matte, 0, .95);
        break;
      }

      case 'chain': {
        const n = low ? 9 : 15;
        for (let i = 0; i < n; i++) {
          const u = i / n * t, x = hand.x * (1 - u), y = y0 + (1.6 - y0) * u + sin(PI * u) * .8, z = span * u;
          g.pose(x, y, z, 0, 0, i % 2 ? PI / 2 : 0, .62 * (art.k ?? 1));
          g.tube((w, v) => v.set(cos(w * TAU) * .32, 0, sin(w * TAU) * .56), () => .11, c, m, undefined, 10, 5);
        }
        for (let i = 0; i < 3; i++) zig(i, mid, .22, (u, e, v, col, al) => f.vertex(e * .7 + v, 1.7 + e * .7, span * t * u, col, al));
        hoop(0, 1.6, span * t, 1.1, mid);
        break;
      }

      case 'press': spots.forEach((at) => {
        // Weight falls in rings and pins everything to the floor.
        for (let i = 0; i < (low ? 3 : 6); i++) {
          const u = (i / 6 + time * 1.7) % 1;
          hoop(at.x, 8 * (1 - u) * (1 - .4 * p) + .15, at.z, r * (.72 + .28 * u), i % 2 ? hot : mid, PI / 2, .35 + .65 * u);
        }
        for (let i = 0; i < (low ? 8 : 18); i++) strip(3, 2, (u, v, j) => {
          const a = i * 2.4, w = r * .92 * Math.sqrt((i + .5) / 18), y = 7 * (1 - ((i * .618 + time * 2.6) % 1));
          f.vertex(at.x + cos(a) * w + (v - .5) * .14, max(.1, y + u * 1.8), at.z + sin(a) * w, j === 1 ? white : mid, u * (j === 1 ? .9 : .3) * p);
        });
      }); break;

      case 'claw': place((x, y, z, k) => {
        for (let i = -1; i < 2; i++) cut(side * .8, r * .6 * ease(p, .1, .9), x + i * .6 * k, y, z, c, 1.6 * k);
      }); break;

      case 'sparks': spots.forEach((at) => {
        for (let i = 0; i < (low ? 6 : art.n ?? 12); i++) {
          const a = i * 2.4 + time * 2, shut = 1 - ease(p, .45, 1) * .92, w = r * .85 * shut, y = 1 + 1.3 * Math.abs(sin(i * 2.7 + time * 3));
          g.pose(at.x + cos(a) * w, y, at.z + sin(a) * w).blob(0, 0, 0, .17, .17, .17, c, Matter.Flame);
          strip(6, 2, (u, v, j) => f.vertex(at.x + cos(a - u * .5) * w, y + (v - .5) * .2, at.z + sin(a - u * .5) * w, j === 1 ? hot : c, (1 - u) * (j === 1 ? .9 : .25)));
        }
        if (tail > 0) for (let i = 0; i < 7; i++) strip(10, 2, (u, v, j) => {
          const a = i * .9 + u * 2, w = r * .5 * unit(tail * 6) * (1 - .4 * u);
          f.vertex(at.x + cos(a) * w + (v - .5) * .4, u * 5, at.z + sin(a) * w, j === 1 ? hot : mid, (1 - u) * (j === 1 ? .95 : .25));
        });
      }); break;

      case 'puff': spots.forEach((at) => {
        const n = low ? 5 : 10;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4, w = r * .62 * Math.sqrt((i + .5) / n) * (.4 + .6 * t), k = (.8 + .5 * sin(i * 3) ** 2) * (.4 + .6 * t);
          g.pose(at.x + cos(a) * w, .7 + .7 * Math.abs(sin(i * 5)) * t, at.z + sin(a) * w, 0, 0, 0, k).blob(0, 0, 0, 1, .82, 1, i % 3 ? c : 0xb9c0c9, 0, 0, .92, .03);
        }
      }); break;

      case 'road': place((x, y, z, k) => {
        for (let i = 0; i < (low ? 2 : 5); i++) strip(20, 2, (u, v, j) => {
          const a = i * 2.4 + u * 5 - time * 9, w = i ? .55 * sin(PI * u) : 0;
          f.vertex(x * u + cos(a) * w + (v - .5) * (i ? .16 : 1.3) * u, 1.2 + (y - 1.2) * u + sin(a) * w, z * u, j === 1 ? white : c, u * (j === 1 ? 1 : i ? .2 : .32));
        });
        for (let i = 0; i < 8; i++) strip(5, 2, (u, v, j) => {
          const a = i * TAU / 8 + time * 5, w = k * (.5 + u * (i % 2 ? .9 : 1.6)), e = (v - .5) * .3 * (1 - u);
          f.vertex(x + cos(a) * w - sin(a) * e, y + sin(a) * w + cos(a) * e, z, j === 1 ? white : c, (1 - u) * (j === 1 ? 1 : .3));
        });
        hoop(x, y, z + .4, 1.1 * k, c);
      }); break;
    }

    g.mat.uniforms.uTime.value = time;
    (g.mat.uniforms.uRim.value as THREE.Color).setHex(hot);
    const fade = 1 - unit((tail - .1) / .24);
    g.mat.uniforms.uFade.value = fade;
    // See-through and fading things must not hide what stands behind them.
    g.mat.depthWrite = fade > .98;
    g.upload();
    f.upload();
    const u = f.mesh.material.uniforms;
    u.clock.value = time;
    u.heat.value = 0;
    u.fade.value = fade;
  }

  dispose() {
    this.group.removeFromParent();
    this.solid.dispose();
    this.glow.geo.dispose();
    this.glow.mesh.material.dispose();
  }
}
