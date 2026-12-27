import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt } from '../minions/kit';
import { seeded } from './noise';
import { cover, lampion, pick, stone } from './props';
import { design, type Design } from './stamp';

/** One plant of the tall grass, root at the origin and about a metre high; planted by the hundred. */
export interface Shoot {
  pos: Float32Array;
  /** Square root of the linear colour, and how much the point shines by itself. */
  col: Uint8Array;
  /** Height on the plant (0 root, 1 tip), side of the leaf (-1 to 1, 0 on solid parts), share of the tint. */
  leaf: Float32Array;
  idx: Uint16Array;
}

type Three = readonly [number, number, number];
interface Leaf {
  yaw: number; long: number;
  /** Half the width at the widest place, `belly` of the way up; `foot` is the share left at the root. */
  wide: number; belly?: number; foot?: number;
  /** Angle to the vertical at the root and at the tip. */
  from: number; to: number;
  colors: Three;
  at?: Three; steps?: number; tint?: number; glow?: readonly [number, number];
  /** Which part of the plant it covers, from its root to its tip. */
  reach?: readonly [number, number];
}

const A = new THREE.Color(), B = new THREE.Color();
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

class Weave {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly leafs: number[] = [];
  private readonly idx: number[] = [];

  private point(x: number, y: number, z: number, c: THREE.Color, glow: number, along: number, side: number, tint: number) {
    this.pos.push(x, y, z);
    this.col.push(...[c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255)), Math.round(glow * 255));
    this.leafs.push(along, side, tint);
    return this.pos.length / 3 - 1;
  }

  /** A curved, pointed ribbon. */
  leaf({ yaw, long, wide, belly = 0.4, foot = 0.5, from, to, colors, at = [0, 0, 0], steps = 3, tint = 0, glow = [0, 0], reach = [0, 1] }: Leaf) {
    const dx = Math.cos(yaw), dz = Math.sin(yaw), piece = long / steps / 4;
    let [x, y, z] = at, left = -1, right = -1;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, along = reach[0] + (reach[1] - reach[0]) * t, shine = glow[0] + (glow[1] - glow[0]) * t * t;
      if (t < 0.5) A.set(colors[0]).lerp(B.set(colors[1]), t * 2); else A.set(colors[1]).lerp(B.set(colors[2]), t * 2 - 1);
      if (k === steps) this.idx.push(left, right, this.point(x, y, z, A, shine, along, 0, tint));
      else {
        const w = wide * (t < belly ? foot + (1 - foot) * Math.sin((t / belly) * Math.PI * 0.5) : Math.cos(((t - belly) / (1 - belly)) * Math.PI * 0.5) ** 0.75);
        const a = this.point(x + dz * w, y, z - dx * w, A, shine, along, -1, tint), b = this.point(x - dz * w, y, z + dx * w, A, shine, along, 1, tint);
        if (k) this.idx.push(left, right, b, left, b, a);
        left = a; right = b;
      }
      for (let j = 0; j < 4; j++) {
        const bend = from + (to - from) * (t + (j + 0.5) / 4 / steps);
        x += Math.sin(bend) * dx * piece; y += Math.cos(bend) * piece; z += Math.sin(bend) * dz * piece;
      }
    }
    return this;
  }

  /** Solid parts come from the sculpt kit. They are lit from above, so they may stand any way round. */
  solid(paint: (s: Sculpt) => void, at: Three = [0, 0, 0], tint = 0, reach: readonly [number, number] = [0, 1]) {
    const d = design(paint), first = this.pos.length / 3;
    let top = 0.01;
    for (let i = 0; i < d.n; i++) top = Math.max(top, d.pos[i * 3 + 1]);
    for (let i = 0; i < d.n; i++) {
      const lit = d.glow[i] > 0.4 ? 1 : 0.66 + 0.42 * smooth(-0.6, 0.9, d.nor[i * 3 + 1]), h = Math.max(0, d.pos[i * 3 + 1] / top);
      this.point(at[0] + d.pos[i * 3], at[1] + d.pos[i * 3 + 1], at[2] + d.pos[i * 3 + 2], A.setRGB(d.col[i * 3] * lit, d.col[i * 3 + 1] * lit, d.col[i * 3 + 2] * lit), d.glow[i], reach[0] + (reach[1] - reach[0]) * h, 0, tint);
    }
    for (let i = 0; i < d.idx.length; i++) this.idx.push(first + d.idx[i]);
    return this;
  }

  /** Turns and moves everything drawn inside. */
  placed(m: THREE.Matrix4, draw: () => void) {
    const from = this.pos.length, p = new THREE.Vector3();
    draw();
    for (let i = from; i < this.pos.length; i += 3) {
      p.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]).applyMatrix4(m);
      this.pos[i] = p.x; this.pos[i + 1] = p.y; this.pos[i + 2] = p.z;
    }
    return this;
  }

  build(): Shoot {
    return { pos: new Float32Array(this.pos), col: new Uint8Array(this.col), leaf: new Float32Array(this.leafs), idx: new Uint16Array(this.idx) };
  }
}

const TAU = Math.PI * 2;
type Rand = () => number;
/** Whorls of leaves around one root: the outer ones hang over, the inner ones stand up and catch the light. */
function tuft(r: Rand, whorls: ReadonlyArray<Omit<Leaf, 'yaw' | 'at'> & { count: number; off?: number; vary?: number }>) {
  const w = new Weave();
  for (const { count, off = 0.05, vary = 0.16, ...leaf } of whorls) {
    const turn = r() * TAU;
    for (let i = 0; i < count; i++) {
      const yaw = turn + ((i + (r() - 0.5) * 0.55) / count) * TAU, k = 1 + (r() - 0.5) * 2 * vary;
      w.leaf({ ...leaf, yaw, long: leaf.long * k, to: leaf.to * (1 + (r() - 0.5) * vary), at: [Math.cos(yaw) * off, 0, Math.sin(yaw) * off] });
    }
  }
  return w;
}

/** Open flower: a ring of petals around a heart, tilted towards `yaw`. */
function flower(w: Weave, at: Three, size: number, petals: number, colors: Three, heart: number, opts: { tint?: number; wide?: number; open?: number; droop?: number; rings?: number } = {}) {
  const { tint = 1, wide = 0.42, open = 0.95, droop = 1.7, rings = 1 } = opts;
  for (let k = 0; k < rings; k++) for (let i = 0; i < petals; i++) {
    w.leaf({ yaw: ((i + k * 0.5) / petals) * TAU + at[0] * 9, long: size * (1 - k * 0.22), wide: size * wide, belly: 0.62, foot: 0.3, from: open - k * 0.35, to: droop - k * 0.4, at: [at[0], at[1] + k * 0.012, at[2]], steps: 3, tint, colors, reach: [0.96, 1] });
  }
  w.solid((s) => s.ball(size * 0.2, heart, { at: [0, size * 0.1, 0], scale: [1, 0.8, 1], ink: 0 }, 6), at, 0, [1, 1]);
}

const stem = (w: Weave, foot: Three, high: number, yaw: number, lean: number, hex: number, wide = 0.02) => {
  w.leaf({ yaw, long: high, wide, belly: 0.1, foot: 1, from: 0, to: lean, at: foot, steps: 3, colors: [hex, hex, hex] });
  // where a stalk of this bend ends
  let x = foot[0], y = foot[1], z = foot[2];
  for (let j = 0; j < 12; j++) { const a = lean * ((j + 0.5) / 12); x += Math.sin(a) * Math.cos(yaw) * high / 12; y += Math.cos(a) * high / 12; z += Math.sin(a) * Math.sin(yaw) * high / 12; }
  return [x, y, z] as const;
};

export interface Accent {
  shoot: Shoot;
  /** Colours it comes in; white leaves the painted colour alone. */
  tints: readonly number[];
  /** How many on ten square metres. */
  dense: number;
  where: 'rim' | 'heart' | 'all';
  /** Stands in a few groups instead of evenly. */
  groups?: boolean;
  /** Faces the sun and the player instead of any way round. */
  sunny?: boolean;
  scale?: number;
  /** Follows the height of the bed; plants on the ground keep their own. */
  low?: boolean;
}

export interface BushLook {
  leaf: Shoot;
  /** Metres from one plant to the next, and the height of the bed in its middle. */
  gap: number; high: number;
  accents: Accent[];
  soil: number;
  /** Colour of the light that runs over the tips in the wind. */
  sheen: number;
  /** How much of the shade is lit by the plant itself. */
  glow: number;
  /** Low wall around the beds on the plaza, 0.9 m long, running along x. */
  curb: Design;
  /** Pieces for the shore of the sandbanks and the edge of the terraces. */
  shore: Design[];
}

const shoreOf = (seed: number, rock: number, moss: number, extra?: (s: Sculpt, r: Rand) => void) => {
  const r = seeded(seed);
  return [
    design((s) => { stone(s, r, 0.85, 0.75, rock, [0, 0, 0]); stone(s, r, 0.42, 0.36, rock, [0.95, 0, 0.35]); cover(s, 0.5, 0.16, moss, [-0.05, 0.62, 0]); }),
    design((s) => { stone(s, r, 0.55, 0.45, rock, [0, 0, 0]); stone(s, r, 0.32, 0.26, rock, [-0.62, 0, 0.3]); }),
    design((s) => { stone(s, r, 0.62, 0.95, rock, [0, 0, 0]); cover(s, 0.36, 0.14, moss, [0, 0.82, 0]); extra?.(s, r); }),
  ];
};

const LOOKS: Record<MobaMapThemeId, () => BushLook> = {
  // Palm-green leaves of a southern island with hibiscus along the rim
  grandline_classic: () => {
    const r = seeded(511), bloom = new Weave();
    for (const [a, high] of [[0.4, 0.92], [2.5, 1.06], [4.6, 0.84]] as const) {
      const top = stem(bloom, [Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06], high, a, 0.75, 0x2c7a35);
      flower(bloom, top, 0.2, 5, [0xc9c9c9, 0xffffff, 0xffffff], 0xffe27a, { wide: 0.46 });
    }
    return {
      leaf: tuft(r, [
        { count: 6, long: 1.22, wide: 0.115, belly: 0.45, from: 0.22, to: 1.5, colors: [0x123f2c, 0x2b8f42, 0x7fd544], steps: 4 },
        { count: 5, long: 1.16, wide: 0.095, belly: 0.42, from: 0.06, to: 0.78, colors: [0x174d31, 0x3aa94a, 0xb4e85a] },
      ]).build(),
      gap: 0.92, high: 1.3,
      accents: [{ shoot: bloom.build(), tints: [0xff4d63, 0xff8a3a, 0xffd23f], dense: 1.5, where: 'rim', groups: true }],
      soil: 0x2b5a2f, sheen: 0xeaff9a, glow: 0.05,
      curb: design((s) => { s.box(0.92, 0.3, 0.4, 0xc9b48a, { at: [0, 0.1, 0], low: 0.7 }); s.box(0.96, 0.09, 0.5, 0xefe2bd, { at: [0, 0.29, 0], low: 0.9 }); }),
      shore: shoreOf(61, 0x9c8f78, 0x5fae4b, (s) => { s.bar([-0.9, 0.1, 0.5], [0.9, 0.2, 0.9], 0.13, 0.08, 0x8a6642); }),
    };
  },
  // Pampas grass of the wide plains, with red spider lilies
  wano_onigashima: () => {
    const r = seeded(727), plume = new Weave(), lily = new Weave();
    for (const [a, high, lean] of [[0.3, 1.32, 0.5], [2.3, 1.46, 0.35], [4.4, 1.2, 0.6]] as const) {
      const top = stem(plume, [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], high, a, lean, 0xb29a5a, 0.016);
      // a feather that hangs to one side, not a star
      for (let i = 0; i < 5; i++) plume.leaf({ yaw: a + (i - 2) * 0.2, long: 0.78 - Math.abs(i - 2) * 0.11, wide: 0.085, belly: 0.45, foot: 0.35, from: lean * 0.6, to: 1.6 + (i % 2) * 0.3, at: top, colors: [0xb99a5c, 0xeed9a4, 0xfff6de], steps: 4, reach: [0.88, 1] });
    }
    for (const [a, high] of [[1, 0.86], [3.6, 1.02]] as const) {
      const top = stem(lily, [Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09], high, a, 0.25, 0x3f7a44, 0.016);
      for (let i = 0; i < 7; i++) {
        const yaw = (i / 7) * TAU + a;
        lily.leaf({ yaw, long: 0.27, wide: 0.034, belly: 0.5, foot: 0.7, from: 0.5, to: 3.1, at: top, colors: [0x9d1226, 0xe8263c, 0xff6a55], reach: [0.96, 1] });
        lily.leaf({ yaw: yaw + 0.45, long: 0.33, wide: 0.009, belly: 0.5, foot: 1, from: 1.35, to: 0.35, at: top, colors: [0xc81f35, 0xff5a4a, 0xffd08a], steps: 2, reach: [0.96, 1] });
      }
    }
    return {
      leaf: tuft(r, [
        { count: 7, long: 1.42, wide: 0.064, belly: 0.3, foot: 0.7, from: 0.12, to: 1.9, colors: [0x12342f, 0x3b7f5c, 0xb9b76a], steps: 4 },
        { count: 6, long: 1.32, wide: 0.058, belly: 0.3, foot: 0.7, from: 0.03, to: 0.95, colors: [0x16403a, 0x4f9a68, 0xdcd488] },
      ]).build(),
      gap: 0.86, high: 1.3,
      accents: [
        { shoot: plume.build(), tints: [0xffffff], dense: 1.9, where: 'heart', groups: true },
        { shoot: lily.build(), tints: [0xffffff], dense: 1.5, where: 'rim', groups: true },
      ],
      soil: 0x2a4a3c, sheen: 0xffedb0, glow: 0.05,
      curb: design((s) => { s.box(0.94, 0.3, 0.38, 0x4b4f5c, { at: [0, 0.1, 0], low: 0.7 }); s.box(0.98, 0.09, 0.46, 0x9c2b26, { at: [0, 0.29, 0], low: 0.85 }); s.box(0.12, 0.11, 0.5, 0xd9a441, { at: [0.45, 0.29, 0] }); }),
      shore: shoreOf(62, 0x626775, 0x4e8a5b, (s) => { s.cyl(0.05, 0.06, 1.3, 0x7a2a24, { at: [0.55, 0.6, 0.3] }, 6); lampion(s, [0.55, 1.32, 0.3], 0.2, 0xff9a4a); }),
    };
  },
  // Reeds caught by the great freeze of the bay
  marineford_bay: () => {
    const r = seeded(303), ice = new Weave();
    ice.solid((s) => {
      for (const [x, z, h, w, lean] of [[0, 0, 0.92, 0.13, 0.08], [0.2, 0.09, 0.58, 0.1, -0.42], [-0.17, 0.12, 0.66, 0.1, 0.4], [0.02, -0.19, 0.5, 0.09, 0.2]] as const) {
        s.group({ at: [x, 0, z], rot: [z * 1.6, 0, lean] }, () => {
          s.cyl(w, w * 0.8, h * 0.72, 0x45b4f2, { at: [0, h * 0.36, 0], low: 0.62, glow: 0.3 }, 6);
          s.cone(w, h * 0.3, 0xe2f8ff, { at: [0, h * 0.86, 0], glow: 0.5 }, 6);
        });
      }
    });
    return {
      leaf: tuft(r, [
        { count: 7, long: 1.2, wide: 0.062, belly: 0.35, from: 0.3, to: 0.95, colors: [0x0f3f6b, 0x2c8cc4, 0xc4eeff], steps: 3 },
        { count: 6, long: 1.28, wide: 0.056, belly: 0.35, from: 0.06, to: 0.34, colors: [0x164c7d, 0x4fb0e0, 0xf6fdff], steps: 3 },
      ]).build(),
      gap: 0.86, high: 1.28,
      accents: [{ shoot: ice.build(), tints: [0xffffff], dense: 1.5, where: 'rim', groups: true, low: true, scale: 1.45 }],
      soil: 0x2c6396, sheen: 0xffffff, glow: 0.06,
      curb: design((s) => { s.box(0.92, 0.3, 0.4, 0xb9c7d6, { at: [0, 0.1, 0], low: 0.72 }); s.box(0.96, 0.09, 0.5, 0xf4f9ff, { at: [0, 0.29, 0], low: 0.9 }); s.box(0.94, 0.07, 0.42, 0x2f5487, { at: [0, 0.16, 0] }); }),
      shore: shoreOf(63, 0x8ea4b8, 0xf1f8ff),
    };
  },
  // A piece of the sunflower field, its heads turned to the light
  dressrosa_colosseum: () => {
    const r = seeded(909), sun = new Weave();
    const top = stem(sun, [0, 0, 0], 1.32, Math.PI / 2, 0.5, 0x4c8a2c, 0.028);
    for (const [yaw, y] of [[0.2, 0.5], [2.9, 0.74]] as const) sun.leaf({ yaw, long: 0.42, wide: 0.13, belly: 0.4, foot: 0.3, from: 0.9, to: 1.9, at: [0, y, y * 0.12], colors: [0x2c6a2e, 0x4f9c36, 0x9ad24a], reach: [0.5, 0.75] });
    // the head leans towards +z
    sun.placed(new THREE.Matrix4().makeRotationX(0.82).setPosition(...top), () => {
      for (let i = 0; i < 12; i++) sun.leaf({ yaw: (i / 12) * TAU, long: 0.36, wide: 0.092, belly: 0.45, foot: 0.5, from: 1.45, to: 1.85, steps: 2, colors: [0xe08a12, 0xffbf1f, 0xffe25a], reach: [1, 1] });
      sun.solid((s) => { s.cyl(0.115, 0.13, 0.07, 0x6b3a17, { at: [0, 0.035, 0] }, 10); s.cyl(0.075, 0.08, 0.03, 0x8a5522, { at: [0, 0.08, 0] }, 8); }, [0, 0, 0], 0, [1, 1]);
    });
    return {
      leaf: tuft(r, [
        { count: 6, long: 0.98, wide: 0.15, belly: 0.42, foot: 0.35, from: 0.3, to: 1.7, colors: [0x1d4a22, 0x3f8f34, 0x93cf48], steps: 4 },
        { count: 4, long: 0.98, wide: 0.12, belly: 0.42, foot: 0.35, from: 0.08, to: 0.9, colors: [0x235726, 0x57a83a, 0xc3e45c] },
      ]).build(),
      gap: 0.9, high: 1.22,
      accents: [{ shoot: sun.build(), tints: [0xffffff], dense: 5.2, where: 'all', sunny: true, scale: 1.05 }],
      soil: 0x3b5a24, sheen: 0xfff2a0, glow: 0.05,
      curb: design((s) => { s.box(0.92, 0.3, 0.4, 0xc9774a, { at: [0, 0.1, 0], low: 0.72 }); s.box(0.96, 0.09, 0.5, 0xf6ead2, { at: [0, 0.29, 0], low: 0.9 }); s.box(0.3, 0.12, 0.43, 0x3f7f9c, { at: [0, 0.12, 0] }); }),
      shore: shoreOf(64, 0xb08a66, 0x7dab3e),
    };
  },
  // Fibre-optic grass of the island of the future
  egghead_future: () => {
    const r = seeded(404), orb = new Weave();
    for (const [a, high, size] of [[0.5, 1.12, 0.13], [3.4, 0.86, 0.095]] as const) {
      const top = stem(orb, [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05], high, a, 0.5, 0x7a8fc4, 0.014);
      orb.solid((s) => { s.ball(size, 0xffffff, { at: [0, size, 0], glow: 1, ink: 0 }, 9); s.ring(size * 1.5, size * 0.13, 0xffffff, { at: [0, size, 0], rot: [1.25, 0.3, 0], glow: 0.7, ink: 0 }); }, top, 1, [1, 1]);
    }
    return {
      leaf: tuft(r, [
        { count: 8, long: 1.28, wide: 0.046, belly: 0.3, foot: 0.8, from: 0.16, to: 1.5, colors: [0x142a63, 0x2384c9, 0xff86dc], steps: 4, glow: [0, 0.55] },
        { count: 6, long: 1.24, wide: 0.04, belly: 0.3, foot: 0.8, from: 0.04, to: 0.62, colors: [0x18357a, 0x2fb3dd, 0x9dfff2], glow: [0, 0.6] },
      ]).build(),
      gap: 0.86, high: 1.28,
      accents: [{ shoot: orb.build(), tints: [0x6ff2ff, 0xff8fe0, 0xfff08a], dense: 1.5, where: 'all', groups: true }],
      soil: 0x25407c, sheen: 0xd9f6ff, glow: 0.12,
      curb: design((s) => { s.box(0.93, 0.32, 0.42, 0xdfe7f4, { at: [0, 0.11, 0], low: 0.76 }); s.box(0.97, 0.05, 0.46, 0x35d6ff, { at: [0, 0.22, 0], glow: 0.8 }); s.box(0.95, 0.07, 0.48, 0xffffff, { at: [0, 0.31, 0], low: 0.95 }); }),
      shore: shoreOf(65, 0x9db4d8, 0x7fe0e6),
    };
  },
  // Leaves as large as shields and mushrooms as tall as men: everything grows big in the land of giants
  elbaf_yggdrasil: () => {
    const r = seeded(1207), shroom = new Weave();
    shroom.solid((s) => {
      for (const [x, z, h, w] of [[0, 0, 0.62, 0.27], [0.33, 0.14, 0.4, 0.19], [-0.23, 0.24, 0.3, 0.15]] as const) {
        s.cyl(w * 0.24, w * 0.34, h, 0xf2e3c2, { at: [x, h / 2, z] }, 5);
        s.dome(w, 0.5, 0xff8f2e, { at: [x, h * 0.9, z], scale: [1, 0.86, 1], low: 0.72, glow: 0.22 }, 9);
        s.cyl(w * 0.97, w * 0.6, 0.05, 0xffdf9a, { at: [x, h * 0.88, z], glow: 0.35 }, 9);
        for (const [a, d] of [[0.6, 0.55], [2.6, 0.5], [4.6, 0.6]] as const) s.ball(w * 0.17, 0xfff4d6, { at: [x + Math.cos(a) * w * d, h * 0.9 + w * 0.68, z + Math.sin(a) * w * d], scale: [1, 0.5, 1], ink: 0 }, 4);
      }
    });
    return {
      leaf: tuft(r, [
        { count: 5, long: 1.26, wide: 0.235, belly: 0.56, foot: 0.13, from: 0.34, to: 1.8, colors: [0x23552a, 0x3a8a38, 0x93c94a], steps: 5 },
        { count: 4, long: 1.2, wide: 0.19, belly: 0.56, foot: 0.13, from: 0.1, to: 1.05, colors: [0x2b642e, 0x55a63e, 0xcdea68], steps: 4 },
      ]).build(),
      gap: 0.98, high: 1.3,
      accents: [{ shoot: shroom.build(), tints: [0xffffff], dense: 0.8, where: 'rim', groups: true, low: true, scale: 1.85 }],
      soil: 0x30502a, sheen: 0xf4ff9c, glow: 0.05,
      curb: design((s) => { s.cyl(0.19, 0.19, 0.96, 0x7f5430, { at: [0, 0.12, 0], rot: [0, 0, Math.PI / 2], low: 0.7 }, 9); s.cyl(0.21, 0.21, 0.12, 0x5d6672, { at: [0.42, 0.12, 0], rot: [0, 0, Math.PI / 2] }, 9); s.cyl(0.12, 0.12, 0.94, 0x9a6a3c, { at: [0, 0.32, 0.02], rot: [0, 0, Math.PI / 2] }, 8); }),
      shore: shoreOf(66, 0x7a8076, 0x6fa446, (s, q) => { s.ball(0.16, pick(q, [0xff8f2e, 0xffb347]), { at: [0.5, 0.3, 0.35], scale: [1, 0.7, 1], glow: 0.2 }, 8); }),
    };
  },
};

const made = new Map<MobaMapThemeId, BushLook>();
export function bushLook(theme: MobaMapThemeId): BushLook {
  let look = made.get(theme);
  if (!look) made.set(theme, (look = LOOKS[theme]()));
  return look;
}
