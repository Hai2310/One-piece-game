import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt, V3 } from '../minions/kit';
import { seeded } from './noise';
import { design, type Design } from './stamp';

/** Walls are modelled as spans of this size (metres) and stretched a little to fit. */
export const SPAN = { long: 3, deep: 2.4, high: 2.35 } as const;
const { long: L, deep: D, high: H } = SPAN;

export interface SceneryDesigns {
  span: Design[];
  post: Design;
  /** Footprint radius 3, about 3 high. */
  rock: Design[];
  boulder: Design;
  /** About 3.4 high. */
  tree: Design[];
  /** Ruined pillars around the middle: 4.4 and 2.3 high. */
  pillar: [Design, Design];
}

type Rand = () => number;
export const pick = <T,>(r: Rand, list: readonly T[]) => list[Math.floor(r() * list.length)];

/** Courses of uneven blocks as deep as the wall. */
function masonry(s: Sculpt, r: Rand, y0: number, rows: number, high: number, across: number, colors: readonly number[], deep: number) {
  const w = L / across;
  for (let j = 0; j < rows; j++) for (let i = 0; i < across + (j % 2); i++) {
    const half = j % 2 && (i === 0 || i === across), x = j % 2 ? (i === 0 ? -L / 2 + w / 4 : i === across ? L / 2 - w / 4 : -L / 2 + w * i) : -L / 2 + w * (i + 0.5);
    s.box((half ? w / 2 : w) - 0.05, high - 0.045, deep + (r() - 0.5) * 0.2, pick(r, colors), { at: [x, y0 + high * (j + 0.5), 0], low: 0.74 });
  }
}

/** A chipped stone: a ball cut flat by random planes. */
export function stone(s: Sculpt, r: Rand, radius: number, high: number, hex: number, at: V3, detail = 2) {
  const geo = new THREE.IcosahedronGeometry(1, detail), pos = geo.attributes.position, p = new THREE.Vector3();
  const cuts = Array.from({ length: 11 }, () => { const a = r() * 7, y = -0.35 + r() * 1.25, k = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))); return { n: new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k).normalize(), d: 0.66 + r() * 0.2 }; });
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    for (const c of cuts) { const over = p.dot(c.n) - c.d; if (over > 0) p.addScaledVector(c.n, -over); }
    pos.setXYZ(i, p.x * radius, Math.max(-0.2, (p.y + 0.62) * 0.62) * high, p.z * radius);
  }
  geo.computeVertexNormals();
  s.add(geo, hex, { at, low: 0.52 });
}

/** Moss, snow or petals lying on a stone. */
export const cover = (s: Sculpt, radius: number, thick: number, hex: number, at: V3) => s.soft(radius * 2, thick, radius * 1.8, hex, { at, low: 0.72 }, 9);
export const blades = (s: Sculpt, r: Rand, n: number, reach: V3, at: V3, colors: readonly number[], high = 0.34) => {
  for (let i = 0; i < n; i++) s.cone(0.05 + r() * 0.03, high * (0.7 + r() * 0.6), pick(r, colors), { at: [at[0] + (r() - 0.5) * reach[0], at[1] + high * 0.35, at[2] + (r() - 0.5) * reach[2]], rot: [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], ink: 0 }, 4);
};
export const blossoms = (s: Sculpt, r: Rand, n: number, reach: V3, at: V3, colors: readonly number[], size = 0.1) => {
  for (let i = 0; i < n; i++) s.ball(size * (0.8 + r() * 0.5), pick(r, colors), { at: [at[0] + (r() - 0.5) * reach[0], at[1] + (r() - 0.5) * reach[1], at[2] + (r() - 0.5) * reach[2]], scale: [1, 0.7, 1], ink: 0.45 }, 6);
};
/** Round puffs of leaves, lighter towards the top. */
const crown = (s: Sculpt, puffs: ReadonlyArray<readonly [number, number, number, number]>, dark: number, light: number, flat = 0.82) => {
  const a = new THREE.Color(dark), b = new THREE.Color(light), hi = Math.max(...puffs.map((p) => p[1])), lo = Math.min(...puffs.map((p) => p[1]));
  for (const [x, y, z, r] of puffs) s.ball(r, a.clone().lerp(b, (y - lo) / Math.max(0.1, hi - lo)).getHex(), { at: [x, y, z], scale: [1, flat, 1], low: 0.5 }, 9);
};
export const sunflower = (s: Sculpt, x: number, y: number, z: number, high: number, size = 0.26) => {
  s.bar([x, y, z], [x + 0.04, y + high, z + 0.08], 0.035, 0.03, 0x5f8f2f);
  s.group({ at: [x + 0.05, y + high, z + 0.12], rot: [0.95, 0, 0] }, () => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.cone(size * 0.3, size, 0xffc928, { at: [Math.cos(a) * size, 0, Math.sin(a) * size], rot: [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5], ink: 0.4 }, 4); }
    s.cyl(size * 0.66, size * 0.7, 0.09, 0x6b3a17, { at: [0, 0.03, 0] }, 9);
  });
};
export const lampion = (s: Sculpt, at: V3, r: number, hex: number) => s.group({ at }, () => {
  s.lathe([[0.02, -r], [r * 0.72, -r * 0.8], [r, 0], [r * 0.72, r * 0.8], [0.02, r]], hex, { glow: 0.75 }, 9);
  s.cyl(r * 0.5, r * 0.5, 0.06, 0x2a1b22, { at: [0, r * 0.95, 0] }); s.cyl(r * 0.5, r * 0.5, 0.06, 0x2a1b22, { at: [0, -r * 0.95, 0] });
});
/** Anchor badge, 1 high. */
export const anchor = (s: Sculpt, hex: number) => { s.box(0.1, 0.78, 0.06, hex); s.ring(0.12, 0.045, hex, { at: [0, 0.46, 0] }); s.box(0.42, 0.09, 0.06, hex, { at: [0, 0.22, 0] }); s.ring(0.33, 0.055, hex, { at: [0, -0.1, 0], rot: [0, 0, Math.PI] }, Math.PI); };

const THEMES: Record<MobaMapThemeId, () => SceneryDesigns> = {
  /** Sea walls of rounded stone under turf, moorings and palms. */
  grandline_classic() {
    const greys = [0x93a0ae, 0xa9b4bf, 0x8290a0, 0xbac4cc], leaf = [0x57b440, 0x7ccc4c, 0xa3de5c];
    const wall = (kind: number) => design((s) => {
      const r = seeded(300 + kind);
      s.box(L, 1.8, D - 0.3, 0x44505e, { at: [0, 0.9, 0] });
      masonry(s, r, -0.2, 3, 0.68, 3, greys, D);
      s.soft(L + 0.16, 0.62, D + 0.34, 0x56ad3f, { at: [0, 2.06, 0], low: 0.62 }, 10);
      for (const z of [1, -1]) for (let i = 0; i < 7; i++) s.cone(0.17, 0.5 + r() * 0.25, pick(r, [0x4a9f3a, 0x5db445]), { at: [-L / 2 + 0.22 + i * 0.43, 1.78 - r() * 0.08, z * (D / 2 + 0.1)], rot: [Math.PI + z * 0.16, 0, 0], ink: 0.4 }, 4);
      blades(s, r, 7, [L - 0.4, 0, D - 0.5], [0, 2.3, 0], leaf);
      if (kind === 1) blossoms(s, r, 7, [L - 0.5, 0.05, D - 0.5], [0, 2.42, 0], [0xfff6dd, 0xffe27a, 0xffb3c9]);
      if (kind === 2) s.group({ at: [0.1, 1.05, D / 2 + 0.17], rot: [-0.12, 0, 0.3] }, () => anchor(s, 0x4c5a6b));
    });
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        const r = seeded(330);
        s.box(0.66, 2.0, D - 0.04, 0x44505e, { at: [0, 0.95, 0] });
        // the end of a wall is seen as often as its side, so it is built of blocks too
        for (let j = 0; j < 3; j++) for (let i = 0; i < 2 + (j % 2); i++) {
          const w = j % 2 ? [0.62, 1.2, 0.62][i] : 1.24, z = j % 2 ? [-0.93, 0, 0.93][i] : (i - 0.5) * 1.26;
          s.box(0.86 + r() * 0.1, 0.65, w - 0.05, pick(r, greys), { at: [0, 0.14 + j * 0.69, z], low: 0.74 });
        }
        s.soft(1.06, 0.56, D + 0.32, 0x63b845, { at: [0, 2.12, 0], low: 0.66 }, 9);
        blades(s, r, 4, [0.6, 0, D - 0.6], [0, 2.32, 0], leaf);
        for (const z of [1, -1]) s.group({ at: [0, 0, z * (D / 2 + 0.12)] }, () => {
          s.cyl(0.25, 0.3, 2.95, 0x8a5c36, { at: [0, 1.25, 0], low: 0.6 }); s.cyl(0.27, 0.25, 0.1, 0xd9ab74, { at: [0, 2.76, 0] });
          s.ring(0.3, 0.06, 0xe9d09a, { at: [0, 1.85, 0], rot: [Math.PI / 2, 0, 0] }); s.ring(0.3, 0.06, 0xd9bc82, { at: [0, 1.99, 0], rot: [Math.PI / 2, 0, 0.4] });
        });
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(340 + k);
        stone(s, r, 2.5, 3.3, 0x8493a3, [0, 0, 0]); stone(s, r, 1.7, 2.1, 0x97a5b3, [k ? 1.4 : -1.5, 0, 1.0]); stone(s, r, 1.35, 1.35, 0x75849a, [k ? -1.5 : 1.7, 0, 1.3], 1);
        cover(s, 1.75, 0.9, 0x5cb443, [0, 2.45, 0]); cover(s, 1.1, 0.6, 0x74c74b, [k ? 1.4 : -1.5, 1.52, 1.0]);
        blades(s, r, 14, [3.0, 0, 2.8], [0, 2.75, 0], leaf, 0.42); blossoms(s, r, 5, [2.4, 0.1, 2.2], [0, 2.95, 0], [0xfff6dd, 0xffd86b], 0.12);
      })),
      boulder: design((s) => { const r = seeded(346); stone(s, r, 1.6, 1.5, 0x8d9bab, [0, 0, 0]); cover(s, 0.95, 0.4, 0x6cc048, [0, 1.05, 0]); blades(s, r, 4, [1.2, 0, 1.2], [0, 1.2, 0], leaf); }),
      tree: [design((s) => {
        // coconut palm leaning into the wind
        s.horn([[0, -0.1, 0], [0.16, 1.1, 0], [0.5, 2.2, 0.05], [0.95, 3.15, 0.1]], 0.21, 0.12, 0xb58a55, { low: 0.7 });
        for (let i = 1; i < 6; i++) s.ring(0.2 - i * 0.012, 0.022, 0x8a6238, { at: [0.02 + i * i * 0.033, i * 0.54, 0.01], rot: [Math.PI / 2, 0.12 * i, 0] });
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2, x = Math.cos(a), z = Math.sin(a), long = 1.35 + (i % 3) * 0.16;
          s.group({ at: [0.97, 3.18, 0.1], rot: [0, -a, 0] }, () => { s.plate([[0, -0.06], [0.45, -0.2], [long * 0.75, -0.16], [long, 0], [long * 0.75, 0.16], [0.45, 0.2], [0, 0.06]], 0.05, i % 2 ? 0x4fae3f : 0x74cb48, { rot: [Math.PI / 2, 0.42 + (i % 2) * 0.18, 0] }); }); void x; void z; }
        for (const [x, z] of [[0.85, 0.24], [1.12, 0.16], [0.94, -0.08]]) s.ball(0.13, 0x7a4d2a, { at: [x, 3.02, z] }, 7);
      }, 0.1), design((s) => {
        s.horn([[0, -0.1, 0], [0.06, 0.9, 0], [-0.05, 1.7, 0]], 0.24, 0.16, 0x8a5c36, { low: 0.6 }); s.bar([0, 1.2, 0], [0.62, 1.95, 0.2], 0.1, 0.07, 0x8a5c36); s.bar([0, 1.3, 0], [-0.6, 2.0, -0.1], 0.1, 0.07, 0x8a5c36);
        crown(s, [[0, 2.35, 0, 0.95], [0.78, 2.12, 0.25, 0.62], [-0.78, 2.15, 0.12, 0.64], [0.1, 2.05, 0.7, 0.58], [0.05, 2.95, -0.05, 0.62]], 0x3f9a3c, 0x9bdc55);
      }, 0.07)],
      pillar: pillars(0xd4d9d8, 0xb3bcc0, 0xe7c465, 0x5cb443, 0),
    };
  },

  /** White plaster and timber under tiled roofs, red lacquer, paper lanterns, cherry trees. */
  wano_onigashima() {
    const slate = 0x474668, wood = 0x3f2832;
    const wall = (kind: number) => design((s) => {
      const r = seeded(400 + kind);
      masonry(s, r, -0.2, 1, 0.74, 3, [0x655b75, 0x766c86, 0x574e67], D + 0.08);
      s.box(L, 1.25, D - 0.42, 0xf5ecdc, { at: [0, 1.14, 0], low: 0.8 });
      s.box(L + 0.02, 0.14, D - 0.3, wood, { at: [0, 1.7, 0] }); s.box(L + 0.02, 0.12, D - 0.32, wood, { at: [0, 0.62, 0] });
      for (const x of kind === 1 ? [-1.44, 1.44] : [-1.44, 0, 1.44]) s.box(0.13, 1.2, D - 0.32, wood, { at: [x, 1.14, 0] });
      for (const z of [1, -1]) s.group({ at: [0, 2.0, z * 0.68], rot: [z * 0.4, 0, 0] }, () => {
        s.box(L + 0.03, 0.12, 1.56, slate, { low: 0.9 });
        for (let i = 0; i < 6; i++) { s.cyl(0.085, 0.085, 1.56, 0x5c5b80, { at: [-1.25 + i * 0.5, 0.08, 0], rot: [Math.PI / 2, 0, 0] }, 6); s.cyl(0.11, 0.11, 0.07, 0xe0ae4a, { at: [-1.25 + i * 0.5, 0.06, z * 0.8], rot: [Math.PI / 2, 0, 0] }, 7); }
      });
      s.box(L + 0.03, 0.2, 0.34, 0x33324f, { at: [0, 2.32, 0] }); s.cyl(0.13, 0.13, L + 0.03, 0x5c5b80, { at: [0, 2.45, 0], rot: [0, 0, Math.PI / 2] }, 7);
      if (kind === 1) for (const z of [1, -1]) s.group({ at: [0, 1.16, z * (D / 2 - 0.2)] }, () => { s.cyl(0.42, 0.42, 0.03, 0xffd48a, { rot: [Math.PI / 2, 0, 0], glow: 0.5 }, 14); s.ring(0.43, 0.06, wood); s.box(0.05, 0.84, 0.06, wood); s.box(0.84, 0.05, 0.06, wood); });
      if (kind === 2) for (const x of [-0.72, 0.72]) s.group({ at: [x, 1.3, D / 2 - 0.1] }, () => { s.box(1.0, 0.62, 0.05, 0xc2303c); s.cyl(0.19, 0.19, 0.07, 0xfff2e6, { rot: [Math.PI / 2, 0, 0] }, 12); s.cyl(0.1, 0.1, 0.09, 0xc2303c, { rot: [Math.PI / 2, 0, 0] }, 10); });
    });
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        s.box(0.7, 0.5, D + 0.2, 0x4d4460, { at: [0, 0.05, 0] }); s.box(0.5, 2.3, D - 0.1, 0xc8323a, { at: [0, 1.35, 0], low: 0.7 });
        s.box(0.58, 0.16, D, 0xe6b552, { at: [0, 0.42, 0] }); s.box(0.58, 0.16, D, 0xe6b552, { at: [0, 2.2, 0] });
        s.box(0.95, 0.18, D + 0.55, 0x33324f, { at: [0, 2.62, 0] }); s.box(0.6, 0.18, D + 0.2, 0x5c5b80, { at: [0, 2.8, 0] });
        lampion(s, [0, 1.72, D / 2 + 0.34], 0.27, 0xffb45a);
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(440 + k);
        stone(s, r, 2.45, 3.4, 0x64567a, [0, 0, 0]); stone(s, r, 1.6, 2.2, 0x76688c, [k ? -1.6 : 1.5, 0, 0.9]); stone(s, r, 1.2, 1.2, 0x584b6c, [k ? 1.6 : -1.7, 0, 1.4], 1);
        cover(s, 1.6, 0.75, 0x3f9470, [0, 2.6, 0]); cover(s, 1.05, 0.5, 0x5cb07c, [k ? -1.6 : 1.5, 1.64, 0.9]);
        blossoms(s, r, 16, [3.0, 0.12, 2.8], [0, 2.92, 0], [0xffc4dc, 0xff9cc4, 0xffe6f0], 0.11);
        if (k) s.group({ at: [0.1, 2.85, 0.5], scale: 0.62 }, () => { for (const x of [-0.6, 0.6]) s.cyl(0.09, 0.11, 1.5, 0xd23a40, { at: [x, 0.7, 0] }); s.box(1.9, 0.15, 0.24, 0x2f2a45, { at: [0, 1.52, 0] }); s.box(1.5, 0.12, 0.16, 0xd23a40, { at: [0, 1.2, 0] }); });
      })),
      boulder: design((s) => { const r = seeded(446); stone(s, r, 1.55, 1.6, 0x6d5f84, [0, 0, 0]); cover(s, 0.9, 0.36, 0x4fa477, [0, 1.12, 0]); blossoms(s, r, 6, [1.2, 0.08, 1.1], [0, 1.3, 0], [0xffc4dc, 0xff9cc4]); }),
      tree: [design((s) => {
        s.horn([[0, -0.1, 0], [0.18, 0.7, 0.05], [-0.08, 1.4, 0], [0.12, 2.0, 0]], 0.27, 0.14, 0x5a3440, { low: 0.6 }); s.bar([0.02, 1.1, 0], [0.85, 1.9, 0.25], 0.12, 0.06, 0x5a3440); s.bar([0, 1.25, 0], [-0.88, 1.95, 0.1], 0.12, 0.06, 0x5a3440);
        crown(s, [[0.1, 2.5, 0, 0.88], [0.95, 2.2, 0.3, 0.66], [-0.95, 2.25, 0.15, 0.68], [0.15, 2.15, 0.82, 0.58], [-0.1, 2.3, -0.7, 0.6], [0.05, 3.02, 0, 0.58]], 0xf088b4, 0xffd9e8, 0.74);
        blossoms(s, seeded(6), 14, [2.6, 1.2, 1.8], [0, 2.5, 0.35], [0xfff0f6, 0xffffff], 0.09);
      }, 0.08), design((s) => {
        // cloud pine
        s.horn([[0, -0.1, 0], [0.3, 0.8, 0], [-0.12, 1.6, 0.05], [0.2, 2.5, 0]], 0.26, 0.1, 0x6a4338, { low: 0.6 }); s.bar([0.12, 1.1, 0], [1.0, 1.5, 0.2], 0.1, 0.05, 0x6a4338); s.bar([-0.05, 1.6, 0], [-0.95, 2.0, 0.1], 0.1, 0.05, 0x6a4338);
        crown(s, [[1.0, 1.62, 0.2, 0.68], [-0.95, 2.12, 0.1, 0.72], [0.22, 2.72, 0, 0.84], [0.1, 3.2, 0, 0.46]], 0x2f7a5a, 0x6fc07a, 0.42);
      }, 0.05)],
      pillar: pillars(0xcf3a40, 0x3a3350, 0xe6b552, 0xffb7d2, 1),
    };
  },

  /** Pale fortress blocks with a blue band, battlements and guns under snow. */
  marineford_bay() {
    const pale = [0xcddbe9, 0xbccbde, 0xdfe9f3, 0xaebfd4], snow = 0xffffff;
    const wall = (kind: number) => design((s) => {
      const r = seeded(500 + kind);
      masonry(s, r, -0.2, 3, 0.66, 2, pale, D);
      s.box(L + 0.02, 0.24, D + 0.14, 0x2f66a8, { at: [0, 1.34, 0] }); s.box(L + 0.03, 0.06, D + 0.18, 0xf1f6fb, { at: [0, 1.5, 0] });
      s.box(L, 0.14, D + 0.22, 0xb4c4d8, { at: [0, 1.84, 0] });
      for (const z of [1, -1]) for (const x of [-0.98, 0.0, 0.98]) { if (kind === 1 && x === 0) continue; s.box(0.62, 0.46, 0.44, 0xd6e2ee, { at: [x, 2.12, z * (D / 2 - 0.14)] }); s.soft(0.76, 0.24, 0.58, snow, { at: [x, 2.38, z * (D / 2 - 0.14)], low: 0.86 }, 7); }
      s.soft(L + 0.05, 0.22, D - 0.9, snow, { at: [0, 1.94, 0], low: 0.85 }, 8);
      for (let i = 0; i < 6; i++) s.cone(0.055, 0.3 + r() * 0.3, 0xd6f0ff, { at: [-1.3 + i * 0.52, 1.64, D / 2 + 0.1], rot: [Math.PI, 0, 0] }, 5);
      if (kind === 1) for (const z of [1, -1]) s.group({ at: [0, 2.12, z * 0.55], rot: [z * Math.PI / 2, 0, 0] }, () => { s.lathe([[0.0, -0.5], [0.22, -0.46], [0.24, 0.0], [0.17, 0.5], [0.22, 0.86], [0.12, 0.88], [0.1, 0.7]], 0x2c3646, {}, 10); s.ring(0.235, 0.035, 0xe6b552, { rot: [Math.PI / 2, 0, 0] }); });
      if (kind === 2) s.group({ at: [0, 0.92, D / 2 + 0.12] }, () => { s.box(0.98, 1.0, 0.05, 0x245596); s.box(1.06, 0.08, 0.08, 0xe6b552, { at: [0, 0.52, 0] }); s.group({ at: [0, 0, 0.05], scale: 0.72 }, () => anchor(s, 0xffffff)); });
    });
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        s.box(1.0, 2.5, D + 0.3, 0xc4d3e4, { at: [0, 1.05, 0], low: 0.7 }); s.box(1.12, 0.22, D + 0.42, 0x2f66a8, { at: [0, 1.95, 0] }); s.box(1.12, 0.16, D + 0.42, 0xeef4fa, { at: [0, 2.32, 0] });
        s.group({ at: [0, 2.72, 0], scale: [1, 1, 2.3] }, () => s.cone(0.82, 0.72, 0x2d62a4, { rot: [0, Math.PI / 4, 0] }, 4));
        s.group({ at: [0, 2.93, 0], scale: [1, 1, 2.3] }, () => s.cone(0.55, 0.42, snow, { rot: [0, Math.PI / 4, 0], low: 0.9 }, 4));
        s.cyl(0.035, 0.035, 0.7, 0xe6b552, { at: [0, 3.3, 0] }); s.plate([[0, 0], [0.55, -0.14], [0, -0.3]], 0.03, 0xf4f8fc, { at: [0, 3.62, 0] });
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(540 + k);
        stone(s, r, 2.45, 3.0, 0x9fb4cb, [0, 0, 0]); stone(s, r, 1.6, 2.0, 0xb4c6da, [k ? 1.5 : -1.5, 0, 1.0]);
        cover(s, 1.95, 1.0, snow, [0, 2.2, 0]); cover(s, 1.25, 0.62, 0xf3f9ff, [k ? 1.5 : -1.5, 1.4, 1.0]);
        for (const [x, z, h, a] of k ? [[-1.7, 1.2, 2.4, 0.22], [-2.2, 0.6, 1.5, 0.45], [-1.1, 1.8, 1.3, -0.1]] : [[1.7, 1.1, 2.3, -0.2], [2.2, 0.3, 1.5, -0.42], [1.2, 1.8, 1.4, 0.1]]) { s.cyl(0.3, 0.36, h * 0.7, 0x9fe0ff, { at: [x, h * 0.35, z], rot: [0.1, 0, a], glow: 0.16 }, 6); s.cone(0.3, h * 0.34, 0xd8f6ff, { at: [x - Math.sin(a) * h * 0.52, h * 0.35 + Math.cos(a) * h * 0.52, z + 0.08], rot: [0.1, 0, a], glow: 0.22 }, 6); }
      })),
      boulder: design((s) => { const r = seeded(546); stone(s, r, 1.55, 1.4, 0xa9bdd3, [0, 0, 0]); cover(s, 1.1, 0.5, snow, [0, 0.98, 0]); }),
      tree: [design((s) => {
        s.cyl(0.17, 0.24, 0.9, 0x6b5148, { at: [0, 0.35, 0] });
        for (const [y, w, h] of [[1.05, 1.15, 1.25], [1.85, 0.9, 1.15], [2.6, 0.62, 1.05]]) { s.cone(w, h, 0x4f86a8, { at: [0, y, 0], low: 0.56 }, 8); s.cone(w * 0.8, h * 0.66, 0xf4faff, { at: [0, y + h * 0.2, 0], low: 0.84, rot: [0, 0.3, 0] }, 8); }
      }, 0.05), design((s) => {
        s.horn([[0, -0.1, 0], [0.08, 0.9, 0], [-0.05, 1.8, 0], [0.1, 2.9, 0]], 0.2, 0.05, 0x8d9db3, { low: 0.7 });
        for (const [y, a, l] of [[1.1, 0.3, 1.0], [1.4, 2.6, 1.05], [1.75, 4.6, 0.95], [2.0, 1.4, 0.85], [2.25, 3.4, 0.75]]) { const x = Math.cos(a) * l, z = Math.sin(a) * l; s.bar([0, y, 0], [x, y + l * 0.75, z], 0.07, 0.025, 0x9fb0c6); s.soft(l * 0.62, 0.2, l * 0.5, 0xffffff, { at: [x * 0.72, y + l * 0.62, z * 0.72], low: 0.86 }, 7); }
        for (const [x, y, z] of [[0.3, 1.55, 0.35], [-0.45, 1.7, 0.4]]) s.cone(0.05, 0.4, 0xc9f0ff, { at: [x, y, z], rot: [Math.PI, 0, 0], glow: 0.2 }, 5);
      }, 0.03)],
      pillar: pillars(0xdbe6f1, 0x2f66a8, 0xf4f8fc, 0xffffff, 0),
    };
  },

  /** Sunny stucco with arches, painted tiles and terracotta roofs; sunflowers everywhere. */
  dressrosa_colosseum() {
    const clay = [0xd8623a, 0xc9532e, 0xe67a4a], petals = [0xffc928, 0xff7f6a, 0xff5f86, 0xfff0d8];
    const wall = (kind: number) => design((s) => {
      const r = seeded(600 + kind);
      masonry(s, r, -0.2, 1, 0.66, 3, [0xc98f5a, 0xd8a26c, 0xb97f4d], D + 0.06);
      s.box(L, 1.35, D - 0.12, 0xf7dfae, { at: [0, 1.1, 0], low: 0.78 });
      for (const z of [1, -1]) for (const x of kind === 1 ? [] : [-0.75, 0.75]) s.group({ at: [x, 0.98, z * (D / 2 - 0.05)] }, () => {
        const arch = (w: number, h: number) => [[-w, -0.5], [w, -0.5], [w, h], [w * 0.7, h + w * 0.5], [0, h + w * 0.72], [-w * 0.7, h + w * 0.5], [-w, h]] as const;
        s.plate(arch(0.46, 0.1), 0.05, 0xfff6e0); s.plate(arch(0.34, 0.06), 0.09, 0x8c4f34);
      });
      s.box(L + 0.02, 0.26, D - 0.02, 0x2b74bf, { at: [0, 1.66, 0] });
      for (const z of [1, -1]) for (let i = 0; i < 6; i++) s.box(0.15, 0.15, 0.04, i % 2 ? 0xffd23f : 0xffffff, { at: [-1.25 + i * 0.5, 1.66, z * D / 2], rot: [0, 0, Math.PI / 4] });
      for (let i = 0; i < 6; i++) for (const z of [1, -1]) s.cyl(0.26, 0.29, D / 2 + 0.3, clay[(i + (z > 0 ? 0 : 1)) % 3], { at: [-1.25 + i * 0.5, 2.0, z * 0.68], rot: [Math.PI / 2 + z * 0.2, 0, 0] }, 7);
      s.cyl(0.2, 0.2, L + 0.02, 0xf08a56, { at: [0, 2.28, 0], rot: [0, 0, Math.PI / 2] }, 7);
      if (kind === 1) { s.box(2.2, 0.32, 0.36, 0x9a5a34, { at: [0, 0.95, D / 2 + 0.12] }); blades(s, r, 9, [2.0, 0, 0.2], [0, 1.08, D / 2 + 0.14], [0x5f8f2f, 0x86b23a], 0.3); blossoms(s, r, 14, [2.0, 0.16, 0.26], [0, 1.32, D / 2 + 0.16], petals, 0.13); }
      if (kind === 2) for (const x of [-1.1, 0, 1.1]) sunflower(s, x, 0.1, D / 2 + 0.18, 1.25 + r() * 0.4);
    });
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        s.box(0.86, 2.35, D + 0.14, 0xfbe8bf, { at: [0, 1.0, 0], low: 0.76 }); s.box(1.04, 0.24, D + 0.32, 0xc98f5a, { at: [0, 0.0, 0] }); s.box(1.04, 0.2, D + 0.32, 0xfff6e0, { at: [0, 2.24, 0] }); s.box(0.9, 0.12, D + 0.18, 0x2b74bf, { at: [0, 1.62, 0] });
        for (const z of [0.8, -0.8]) s.group({ at: [0, 2.32, z] }, () => { s.lathe([[0.16, 0], [0.3, 0.12], [0.34, 0.3], [0.24, 0.42], [0.3, 0.48]], 0xd8623a, {}, 9); blossoms(s, seeded(8 + z), 7, [0.5, 0.2, 0.5], [0, 0.62, 0], petals, 0.13); });
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(640 + k);
        stone(s, r, 2.5, 2.9, 0xc79a63, [0, 0, 0]); stone(s, r, 1.6, 1.9, 0xdab07a, [k ? 1.5 : -1.5, 0, 1.0]); stone(s, r, 1.2, 1.1, 0xb3854f, [k ? -1.7 : 1.7, 0, 1.3], 1);
        cover(s, 1.6, 0.7, 0x8fb03a, [0, 2.2, 0]); blades(s, r, 12, [2.6, 0, 2.4], [0, 2.45, 0], [0x86a835, 0xb3c844, 0xdadb62], 0.42);
        sunflower(s, k ? -0.7 : 0.7, 2.2, 0.7, 1.0, 0.34); sunflower(s, k ? 0.3 : -0.3, 2.3, 0.2, 1.3, 0.36); sunflower(s, k ? 1.6 : -1.7, 1.2, 1.3, 0.9, 0.3);
      })),
      boulder: design((s) => { const r = seeded(646); stone(s, r, 1.6, 1.4, 0xcfa36c, [0, 0, 0]); cover(s, 0.85, 0.32, 0x9bb83c, [0, 1.0, 0]); sunflower(s, 0.2, 1.0, 0.3, 0.7, 0.26); }),
      tree: [design((s) => {
        s.cyl(0.13, 0.18, 0.7, 0x7a5230, { at: [0, 0.25, 0] }); s.lathe([[0.1, 0.4], [0.5, 0.8], [0.58, 1.5], [0.44, 2.5], [0.18, 3.4], [0.02, 3.8]], 0x5c8a34, { low: 0.56 }, 9);
        for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.9 + i * 0.28, w = 0.52 - i * 0.03; s.ball(0.24, i % 2 ? 0x6f9f3a : 0x86b543, { at: [Math.cos(a) * w, y, Math.sin(a) * w], scale: [1, 1.5, 1] }, 6); }
      }, 0.09), design((s) => {
        s.horn([[0, -0.1, 0], [0.1, 0.8, 0], [0, 1.6, 0]], 0.23, 0.15, 0x8a5c36, { low: 0.6 }); s.bar([0.04, 1.0, 0], [0.7, 1.8, 0.15], 0.1, 0.06, 0x8a5c36); s.bar([0.04, 1.1, 0], [-0.68, 1.85, 0.1], 0.1, 0.06, 0x8a5c36);
        const puffs = [[0, 2.25, 0, 0.92], [0.76, 2.05, 0.25, 0.6], [-0.76, 2.08, 0.15, 0.62], [0.05, 1.95, 0.7, 0.54], [0.05, 2.8, 0, 0.56]] as const;
        crown(s, puffs, 0x6d9a30, 0xb6cf48); const r = seeded(9);
        for (let i = 0; i < 13; i++) { const p = puffs[i % 5], a = r() * 7; s.ball(0.12, 0xff9a2e, { at: [p[0] + Math.cos(a) * p[3] * 0.86, p[1] + 0.1 + r() * 0.3, p[2] + Math.abs(Math.sin(a)) * p[3] * 0.86] }, 6); }
      }, 0.07)],
      pillar: pillars(0xfbeac6, 0xd9a868, 0x2b74bf, 0xffc928, 0),
    };
  },

  /** White laboratory shells, light strips and holograms. */
  egghead_future() {
    const white = 0xf0f3fd, lilac = 0xb9c4e8, cyan = 0x3fe6f5, pink = 0xff8df0;
    const wall = (kind: number) => design((s) => {
      s.box(L, 0.5, D + 0.12, 0x5c6fa0, { at: [0, 0.05, 0] }); s.box(L - 0.05, 1.5, D - 0.14, white, { at: [0, 1.05, 0], low: 0.78 });
      for (const z of [1, -1]) s.cyl(0.3, 0.3, L - 0.05, white, { at: [0, 1.78, z * (D / 2 - 0.36)], rot: [0, 0, Math.PI / 2], low: 0.8 }, 10);
      s.box(L - 0.05, 0.56, D - 0.76, 0xfbfcff, { at: [0, 1.8, 0] }); s.box(0.07, 1.6, D - 0.06, lilac, { at: [-L / 2 + 0.03, 1.05, 0] });
      s.box(L, 0.1, D + 0.02, cyan, { at: [0, 0.72, 0], glow: 0.85 }); s.box(L, 0.07, 0.2, cyan, { at: [0, 2.09, 0], glow: 0.9 });
      for (const x of [-0.75, 0.75]) s.cyl(0.26, 0.26, 0.06, x < 0 ? pink : cyan, { at: [x, 2.1, 0], glow: 0.7 }, 6);
      if (kind === 1) for (const z of [1, -1]) { s.box(1.5, 0.66, 0.06, 0x33416b, { at: [0, 1.3, z * (D / 2 - 0.06)] }); for (let i = 0; i < 4; i++) s.box(1.36, 0.06, 0.1, lilac, { at: [0, 1.06 + i * 0.16, z * (D / 2 - 0.05)], rot: [z * 0.5, 0, 0] }); }
      if (kind === 2) for (const z of [1, -1]) s.group({ at: [0, 1.32, z * (D / 2 - 0.05)] }, () => { s.box(1.5, 0.74, 0.06, 0x14365c); for (let i = 0; i < 6; i++) s.box(0.12, 0.14 + ((i * 7) % 5) * 0.09, 0.09, i % 3 ? cyan : pink, { at: [-0.5 + i * 0.2, -0.14 + ((i * 7) % 5) * 0.045, 0], glow: 0.9 }); });
    });
    const crystal = (s: Sculpt, x: number, z: number, h: number, a: number, hex: number) => { s.cyl(0.36, 0.44, h * 0.7, hex, { at: [x, h * 0.34, z], rot: [0.08, 0.3, a], glow: 0.3 }, 5); s.cone(0.36, h * 0.36, 0xe9fbff, { at: [x - Math.sin(a) * h * 0.52, h * 0.34 + Math.cos(a) * h * 0.52, z + 0.05], rot: [0.08, 0.3, a], glow: 0.4 }, 5); };
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        for (const z of [0.72, -0.72]) s.group({ at: [0, 0, z] }, () => { s.lathe([[0.56, -0.2], [0.58, 0.3], [0.46, 0.5], [0.46, 2.0], [0.54, 2.2], [0.5, 2.5], [0.28, 2.72], [0.02, 2.78]], white, { low: 0.74 }, 12); s.ring(0.53, 0.05, cyan, { at: [0, 1.95, 0], rot: [Math.PI / 2, 0, 0], glow: 0.9 }); s.ring(0.5, 0.035, pink, { at: [0, 0.62, 0], rot: [Math.PI / 2, 0, 0], glow: 0.8 }); s.ball(0.2, z > 0 ? cyan : pink, { at: [0, 2.82, 0], glow: 0.9 }, 9); });
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(740 + k);
        stone(s, r, 2.3, 1.8, 0x4a5f92, [0, 0, 0]); stone(s, r, 1.5, 1.2, 0x5d73a8, [k ? 1.6 : -1.6, 0, 1.1]);
        crystal(s, 0, 0, 4.2, k ? 0.1 : -0.08, 0x62dcf0); crystal(s, 0.95, 0.35, 3.1, -0.3, 0x9f8cf5); crystal(s, -0.95, 0.3, 2.9, 0.32, 0xf08be6); crystal(s, 0.3, 1.05, 2.3, -0.1, 0x7fe9f5); crystal(s, -0.5, -0.9, 2.6, 0.16, 0x9f8cf5);
        s.ring(2.35, 0.12, white, { at: [0, 0.55, 0], rot: [Math.PI / 2, 0, 0] }); s.ring(2.36, 0.05, cyan, { at: [0, 0.7, 0], rot: [Math.PI / 2, 0, 0], glow: 0.9 });
      })),
      boulder: design((s) => { const r = seeded(746); stone(s, r, 1.35, 0.9, 0x4a5f92, [0, 0, 0]); crystal(s, 0, 0, 1.9, 0.12, 0x7fe9f5); crystal(s, 0.6, 0.25, 1.3, -0.35, 0xf08be6); }),
      tree: [design((s) => {
        // light tree: glowing discs on a white stem
        s.horn([[0, -0.1, 0], [0.12, 1.0, 0], [-0.04, 2.0, 0], [0.05, 3.1, 0]], 0.2, 0.09, white, { low: 0.72 });
        for (const [y, w, hex] of [[1.35, 1.05, 0x36c9d8], [2.05, 0.86, 0x6fb6ff], [2.7, 0.64, 0xc08cff], [3.2, 0.4, 0xff9df0]] as const) { s.cyl(w * 0.92, w, 0.14, hex, { at: [0.02, y, 0], glow: 0.35 }, 10); s.ring(w, 0.045, 0xe6fdff, { at: [0.02, y + 0.05, 0], rot: [Math.PI / 2, 0, 0], glow: 0.9 }); }
      }, 0.04), design((s) => {
        s.lathe([[0.3, -0.1], [0.34, 0.2], [0.16, 0.36], [0.13, 1.5]], white, {}, 9); s.ball(0.66, 0x7fe9f5, { at: [0, 2.05, 0], glow: 0.35 }, 10); s.ball(0.42, 0xf7a6f2, { at: [0.62, 1.72, 0.2], glow: 0.4 }, 9); s.ball(0.36, 0xa9b8ff, { at: [-0.58, 1.82, 0.15], glow: 0.4 }, 9); s.ring(0.95, 0.04, 0xffffff, { at: [0, 2.05, 0], rot: [1.2, 0.3, 0], glow: 0.9 });
      }, 0.04)],
      pillar: pillars(0xf0f3fd, 0x5c6fa0, 0x3fe6f5, 0xff8df0, 2),
    };
  },

  /** Giants' log walls, painted shields, runestones, mushrooms and golden oaks. */
  elbaf_yggdrasil() {
    const bark = [0x8a5f3c, 0x9a6d46, 0x7b5334], moss = [0x5da844, 0x86c653, 0xb4dd66];
    const rune = (s: Sculpt, k: number, hex: number) => { s.box(0.07, 0.62, 0.05, hex, { glow: 0.9 }); s.box(0.07, 0.36, 0.05, hex, { at: [0.12, k % 2 ? 0.18 : -0.1, 0], rot: [0, 0, k % 2 ? 0.85 : -0.85], glow: 0.9 }); if (k > 1) s.box(0.07, 0.36, 0.05, hex, { at: [-0.12, 0.05, 0], rot: [0, 0, -0.85], glow: 0.9 }); };
    const wall = (kind: number) => design((s) => {
      const r = seeded(800 + kind);
      masonry(s, r, -0.2, 1, 0.56, 3, [0x8b8475, 0x9d9685, 0x777062], D + 0.1);
      for (const [y, z, w] of [[0.74, 0.78, 0.44], [0.74, -0.78, 0.44], [1.5, 0.74, 0.42], [1.5, -0.74, 0.42]]) s.cyl(w, w, L + 0.02, pick(r, bark), { at: [0, y, z], rot: [r() * 6, 0, Math.PI / 2], low: 0.62 }, 9);
      s.box(L, 1.5, 1.0, 0x5a3f2a, { at: [0, 1.0, 0] }); s.soft(L + 0.1, 0.62, D - 0.1, 0x5aa443, { at: [0, 1.98, 0], low: 0.62 }, 10);
      blades(s, r, 8, [L - 0.4, 0, D - 0.7], [0, 2.22, 0], moss); blossoms(s, r, 6, [L - 0.4, 0.05, D - 0.6], [0, 2.3, 0], [0xffd447, 0xf2b233], 0.1);
      for (const x of [-1.05, 1.05]) s.box(0.24, 1.72, D + 0.02, 0x4a3324, { at: [x, 1.05, 0] });
      if (kind === 1) for (const z of [1, -1]) s.group({ at: [0, 1.12, z * (D / 2 + 0.06)], rot: [z * Math.PI / 2, 0, 0] }, () => { s.cyl(0.66, 0.66, 0.1, 0xb8393a, {}, 14); for (const a of [0, Math.PI / 2]) s.box(0.3, 0.13, 1.3, 0xf3e2b8, { rot: [0, a + 0.4, 0] }); s.ring(0.66, 0.06, 0xe2b04a, { rot: [Math.PI / 2, 0, 0] }); s.dome(0.2, 0.5, 0xe2b04a, { at: [0, 0.05, 0] }, 9); });
      if (kind === 2) for (const z of [1, -1]) for (const [i, x] of [-0.55, 0, 0.55].entries()) s.group({ at: [x, 1.14, z * (D / 2 + 0.03)] }, () => { s.box(0.44, 0.92, 0.08, 0x6b4a30); s.group({ at: [0, 0, z * 0.05] }, () => rune(s, i + 1, 0xffd86b)); });
    });
    const mushroom = (s: Sculpt, x: number, y: number, z: number, k: number) => s.group({ at: [x, y, z], scale: k }, () => { s.lathe([[0.2, 0], [0.13, 0.4], [0.16, 0.7]], 0xf6ead0, {}, 8); s.dome(0.5, 0.52, 0xd8433c, { at: [0, 0.58, 0], scale: [1, 0.86, 1] }, 11); for (const [a, h] of [[0, 0.36], [2.1, 0.3], [4.2, 0.34], [1, 0.1], [3.2, 0.12]]) s.ball(0.085, 0xfff6e6, { at: [Math.cos(a) * (h > 0.2 ? 0.26 : 0.43), 0.58 + h, Math.sin(a) * (h > 0.2 ? 0.26 : 0.43)], scale: [1, 0.5, 1] }, 6); });
    return {
      span: [wall(0), wall(1), wall(2)],
      post: design((s) => {
        const r = seeded(830);
        s.group({ scale: [0.5, 1, 1.16] }, () => stone(s, r, 1.16, 4.1, 0x8d8a7c, [0, -0.1, 0]));
        s.soft(0.9, 0.34, D - 0.6, 0x5aa443, { at: [0, 2.9, 0] }, 8);
        for (const z of [1, -1]) s.group({ at: [0, 1.35, z * (D / 2 + 0.0)], scale: 1.25 }, () => rune(s, z > 0 ? 3 : 2, 0xffd86b));
      }),
      rock: [0, 1].map((k) => design((s) => {
        const r = seeded(840 + k);
        stone(s, r, 2.5, 3.2, 0x8c887a, [0, 0, 0]); stone(s, r, 1.65, 2.1, 0x9b9786, [k ? 1.5 : -1.5, 0, 1.0]); stone(s, r, 1.2, 1.2, 0x77735f, [k ? -1.6 : 1.7, 0, 1.3], 1);
        cover(s, 1.85, 1.0, 0x58a444, [0, 2.36, 0]); cover(s, 1.15, 0.62, 0x78bd4e, [k ? 1.5 : -1.5, 1.5, 1.0]); blades(s, r, 12, [2.8, 0, 2.6], [0, 2.72, 0], moss, 0.4);
        mushroom(s, k ? -0.5 : 0.6, 2.62, 0.5, 1.3); mushroom(s, k ? 0.5 : -0.4, 2.68, 0.0, 0.9); mushroom(s, k ? 1.7 : -1.7, 1.66, 1.3, 0.8);
      })),
      boulder: design((s) => { const r = seeded(846); stone(s, r, 1.6, 1.5, 0x908c7d, [0, 0, 0]); cover(s, 1.05, 0.46, 0x66b148, [0, 1.06, 0]); mushroom(s, 0.2, 1.16, 0.2, 0.7); }),
      tree: [design((s) => {
        s.horn([[0, -0.1, 0], [0.1, 0.9, 0], [-0.06, 1.8, 0]], 0.38, 0.22, 0x7b5334, { low: 0.56 }); for (const [a, l] of [[0.4, 0.7], [2.4, 0.66], [4.4, 0.7]]) s.bar([Math.cos(a) * l, -0.05, Math.sin(a) * l], [0, 0.6, 0], 0.09, 0.16, 0x7b5334); s.bar([0, 1.3, 0], [0.82, 2.0, 0.2], 0.14, 0.08, 0x7b5334); s.bar([0, 1.4, 0], [-0.8, 2.05, 0.1], 0.14, 0.08, 0x7b5334);
        crown(s, [[0, 2.55, 0, 1.0], [0.9, 2.3, 0.25, 0.7], [-0.9, 2.32, 0.15, 0.72], [0.1, 2.2, 0.82, 0.62], [0.05, 3.15, 0, 0.64]], 0xd99a24, 0xffe36a);
      }, 0.07), design((s) => { mushroom(s, 0, -0.1, 0, 2.9); mushroom(s, 0.95, -0.1, 0.55, 1.3); mushroom(s, -0.8, -0.1, 0.7, 1.0); blades(s, seeded(3), 9, [2, 0, 1.8], [0, 0, 0.2], moss, 0.45); }, 0.03)],
      pillar: pillars(0xa39c89, 0x7b5334, 0xffd86b, 0x5aa443, 3),
    };
  },
};

/** Columns around the old stone in the middle. kind: 0 fluted stone, 1 lacquered posts, 2 light pylons, 3 runestones. */
function pillars(main: number, dark: number, trim: number, growth: number, kind: number): [Design, Design] {
  const one = (high: number, broken: boolean) => design((s) => {
    const r = seeded(high * 100 + kind), sides = kind === 1 ? 10 : 12;
    if (kind === 3) { s.group({ scale: [0.7, 1, 0.5] }, () => stone(s, r, 1.15, high * 1.55, main, [0, -0.1, 0])); for (const z of [1, -1]) for (let i = 0; i < (broken ? 1 : 3); i++) { s.box(0.09, 0.5, 0.05, trim, { at: [0, high * 0.3 + i * 0.75, z * 0.5], glow: 0.9 }); s.box(0.09, 0.32, 0.05, trim, { at: [0.12, high * 0.34 + i * 0.75, z * 0.5], rot: [0, 0, 0.8], glow: 0.9 }); } cover(s, 0.5, 0.3, growth, [0, high * 0.94, 0]); return; }
    s.box(1.55, 0.26, 1.55, dark, { at: [0, 0.13, 0] }); s.cyl(0.68, 0.78, 0.24, main, { at: [0, 0.38, 0] }, sides);
    const top = broken ? high - 0.3 : high - 0.62;
    s.cyl(0.5, 0.58, top - 0.5, main, { at: [0, 0.5 + (top - 0.5) / 2, 0], low: 0.7 }, sides);
    if (kind === 0) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.bar([Math.cos(a) * 0.57, 0.55, Math.sin(a) * 0.57], [Math.cos(a) * 0.5, top, Math.sin(a) * 0.5], 0.07, 0.06, main, { low: 0.8 }, 5); }
    s.ring(0.57, 0.07, trim, { at: [0, 0.86, 0], rot: [Math.PI / 2, 0, 0], glow: kind === 2 ? 0.9 : 0 });
    if (broken) { stone(s, r, 0.52, 0.72, main, [0, top - 0.12, 0], 1); cover(s, 0.36, 0.2, growth, [0.05, top + 0.36, 0]); }
    else { s.ring(0.53, 0.07, trim, { at: [0, top - 0.12, 0], rot: [Math.PI / 2, 0, 0], glow: kind === 2 ? 0.9 : 0 }); s.cyl(0.78, 0.52, 0.3, main, { at: [0, top + 0.12, 0] }, sides); s.box(1.45, 0.26, 1.45, kind === 1 ? dark : main, { at: [0, top + 0.4, 0] }); if (kind === 2) s.ball(0.3, growth, { at: [0, top + 0.82, 0], glow: 0.8 }, 10); else cover(s, 0.62, 0.24, growth, [0, top + 0.56, 0]); }
    blades(s, r, 5, [1.5, 0, 1.5], [0, 0.2, 0], [growth, growth]);
  });
  return [one(4.4, false), one(2.3, true)];
}

const cache = new Map<MobaMapThemeId, SceneryDesigns>();
export function sceneryDesigns(theme: MobaMapThemeId): SceneryDesigns {
  let d = cache.get(theme);
  if (!d) cache.set(theme, (d = (THEMES[theme] ?? THEMES.grandline_classic)()));
  return d;
}
