import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt } from '../minions/kit';
import { seeded } from './noise';
import { design, type Design } from './stamp';

/** Low plants between the lanes: what grows there, and how often. */
export interface Plant { d: Design; share: number }

const turn = Math.PI * 2;
/** Blades fanning out of one root; three-sided, so they catch the light from every side. */
const grass = (s: Sculpt, seed: number, n: number, high: number, tones: readonly number[], spread = 0.5) => {
  const r = seeded(seed);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * turn + r() * 0.7, h = high * (0.65 + r() * 0.55), lean = spread * (0.45 + r() * 0.75);
    s.cone(0.05 + r() * 0.03, h, tones[Math.floor(r() * tones.length)], { at: [Math.cos(a) * (0.05 + lean * h * 0.42), h * 0.45, Math.sin(a) * (0.05 + lean * h * 0.42)], rot: [Math.sin(a) * lean, 0, -Math.cos(a) * lean], low: 0.55, ink: 0 }, 3);
  }
};
const stalk = (s: Sculpt, x: number, z: number, high: number, hex: number, draw: () => void, tilt = 0) => {
  s.bar([x * 0.35, 0, z * 0.35], [x, high, z], 0.028, 0.02, hex, { ink: 0 }, 4);
  s.group({ at: [x, high, z], rot: [0.32, 0, tilt] }, draw);
};
/** Flat blossom with round lobes, drawn as one fan: it is only ever seen from above. */
const lobes = (s: Sculpt, r: number, n: number, hex: number, notch = 0.46, y = 0, broad = 0.3) => {
  const pos: number[] = [0, 0, 0], idx: number[] = [], step = turn / n, m = n * 4;
  for (let i = 0; i < n; i++) for (const [f, k] of [[-broad, 0.86], [0, 1], [broad, 0.86], [0.5, notch]] as const) { const a = (i + f) * step; pos.push(Math.cos(a) * r * k, (k - 0.5) * r * 0.16, Math.sin(a) * r * k); }
  for (let i = 0; i < m; i++) idx.push(0, 1 + ((i + 1) % m), 1 + i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  s.add(geo, hex, { at: [0, y, 0], ink: 0, low: 0.96 });
};
const daisy = (s: Sculpt, petal: number, heart: number, size: number, n = 6) => { lobes(s, size, n, petal); s.ball(size * 0.36, heart, { at: [0, size * 0.1, 0], scale: [1, 0.6, 1], ink: 0 }, 5); };
const spots = (seed: number, n: number, reach: number) => { const r = seeded(seed); return Array.from({ length: n }, (_, i) => { const a = (i / n) * turn + r(); return [Math.cos(a) * reach * (0.45 + r() * 0.6), Math.sin(a) * reach * (0.45 + r() * 0.6), 0.72 + r() * 0.5] as const; }); };
const flowers = (s: Sculpt, seed: number, n: number, petals: readonly number[], heart: number, stem: number, size: number) => spots(seed, n, 0.34).forEach(([x, z, k], i) => stalk(s, x, z, 0.42 * k, stem, () => daisy(s, petals[i % petals.length], heart, size * k), x));

const PLANTS: Record<MobaMapThemeId, () => Plant[]> = {
  grandline_classic: () => {
    const leaf = [0x4fa845, 0x74c64c, 0xa6e05f, 0x5fb648];
    return [
      { share: 5, d: design((s) => grass(s, 1, 9, 0.62, leaf), 0.1) },
      { share: 3, d: design((s) => grass(s, 2, 6, 0.42, leaf, 0.7), 0.06) },
      { share: 2, d: design((s) => { grass(s, 3, 5, 0.36, leaf); flowers(s, 4, 4, [0xffffff, 0xfff3c4], 0xffb82e, 0x5a9c3e, 0.17); }, 0.09) },
      { share: 2, d: design((s) => { grass(s, 5, 5, 0.34, leaf); flowers(s, 6, 4, [0xff8fb8, 0xffb7d2], 0xffe08a, 0x5a9c3e, 0.16); }, 0.09) },
      { share: 1, d: design((s) => { for (let i = 0; i < 7; i++) s.group({ rot: [0, (i / 7) * turn, 0] }, () => { s.plate([[0, -0.07], [0.42, -0.16], [0.86, 0], [0.42, 0.16], [0, 0.07]], 0.04, i % 2 ? 0x3f9f4a : 0x62bd4f, { rot: [Math.PI / 2, i % 2 ? -0.6 : -0.32, 0], at: [0, 0.05, 0], ink: 0.5 }); }); }, 0.05) },
    ];
  },
  wano_onigashima: () => {
    const leaf = [0x2f8a6c, 0x4fae7c, 0x86d49a, 0x3c9a74];
    return [
      { share: 5, d: design((s) => grass(s, 11, 9, 0.66, leaf, 0.42), 0.12) },
      { share: 3, d: design((s) => grass(s, 12, 6, 0.4, leaf, 0.7), 0.06) },
      // spider lilies: red petals curling back from tall stems
      { share: 3, d: design((s) => { grass(s, 13, 4, 0.3, leaf); spots(14, 4, 0.3).forEach(([x, z, k]) => stalk(s, x, z, 0.62 * k, 0x4d8a4a, () => { lobes(s, 0.27, 8, 0xe01f3a, 0.2, 0, 0.13); lobes(s, 0.19, 7, 0xff4a52, 0.22, 0.05, 0.15); s.ball(0.05, 0xffb2a0, { at: [0, 0.08, 0], ink: 0 }, 5); })); }, 0.12) },
      { share: 1, d: design((s) => { for (const [x, z, h] of [[0, 0, 1.5], [0.24, 0.12, 1.05], [-0.2, 0.16, 1.2]]) { s.cyl(0.055, 0.06, h, 0x8fc76a, { at: [x, h / 2, z], ink: 0.5 }, 6); for (let k = 1; k < 4; k++) s.cyl(0.074, 0.074, 0.035, 0x5f9a4c, { at: [x, (h * k) / 4, z], ink: 0 }, 5); s.cone(0.07, 0.34, 0xb4e08a, { at: [x + 0.12, h * 0.86, z], rot: [0, 0, -1.0], ink: 0 }, 3); s.cone(0.07, 0.3, 0x9ed47a, { at: [x - 0.11, h * 0.7, z + 0.03], rot: [0, 0, 1.0], ink: 0 }, 3); } }, 0.1) },
    ];
  },
  marineford_bay: () => {
    const frost = [0x9cc6e6, 0xcfe8fb, 0xffffff, 0x7fb0d8];
    return [
      { share: 4, d: design((s) => grass(s, 21, 7, 0.46, frost, 0.55), 0.04) },
      { share: 3, d: design((s) => { s.soft(1.15, 0.36, 0.9, 0xffffff, { at: [0, 0.08, 0], low: 0.84, ink: 0.4 }, 7); s.soft(0.6, 0.26, 0.5, 0xf2f8ff, { at: [0.5, 0.05, 0.3], low: 0.84, ink: 0.4 }, 7); }) },
      { share: 2, d: design((s) => { for (const [x, z, h, t] of [[0, 0, 0.85, 0.06], [0.2, 0.1, 0.56, -0.4], [-0.2, 0.06, 0.6, 0.42], [0.04, 0.22, 0.42, 0.1]]) { s.cyl(0.075, 0.1, h * 0.7, 0x8fd8ff, { at: [x, h * 0.34, z], rot: [0.12, 0, t], glow: 0.25, ink: 0.6 }, 5); s.cone(0.075, h * 0.36, 0xe4f8ff, { at: [x - Math.sin(t) * h * 0.5, h * 0.34 + Math.cos(t) * h * 0.5, z + 0.05], rot: [0.12, 0, t], glow: 0.35, ink: 0.4 }, 5); } }) },
      { share: 1, d: design((s) => { s.bar([0, 0, 0], [0.06, 0.8, 0], 0.035, 0.02, 0x6d7f96, { ink: 0.4 }, 5); for (const [x, y, z] of [[0.3, 0.62, 0.05], [-0.24, 0.72, 0.08], [0.08, 0.98, 0]]) { s.bar([0.03, y * 0.6, 0], [x, y, z], 0.022, 0.012, 0x7f92ab, { ink: 0 }, 4); s.ball(0.075, 0xe8433f, { at: [x, y, z], ink: 0.3 }, 6); } }, 0.03) },
    ];
  },
  dressrosa_colosseum: () => {
    const leaf = [0x7fa336, 0xa9c545, 0xd9dd68, 0x92b33c];
    const sunflower = (s: Sculpt, x: number, z: number, high: number, size: number) => stalk(s, x, z, high, 0x6b9a34, () => {
      lobes(s, size * 1.25, 11, 0xffb91f, 0.62, 0, 0.18); lobes(s, size * 1.08, 9, 0xffdc3a, 0.6, 0.03, 0.18);
      s.ball(size * 0.5, 0x8a4f24, { at: [0, size * 0.09, 0], scale: [1, 0.5, 1], ink: 0 }, 7);
    }, x * 0.4);
    const poppy = (s: Sculpt, k: number, hex: number) => {
      lobes(s, 0.19 * k, 4, hex, 0.62, 0, 0.36); lobes(s, 0.13 * k, 4, 0xff8a5c, 0.6, 0.03, 0.36);
      s.ball(0.05 * k, 0xffd45a, { at: [0, 0.05 * k, 0], scale: [1, 0.6, 1], ink: 0 }, 6);
    };
    return [
      { share: 5, d: design((s) => grass(s, 31, 9, 0.6, leaf), 0.1) },
      { share: 3, d: design((s) => grass(s, 32, 6, 0.42, leaf, 0.7), 0.06) },
      { share: 3, d: design((s) => { grass(s, 33, 5, 0.34, leaf); sunflower(s, 0.02, -0.06, 1.0, 0.3); sunflower(s, 0.44, 0.16, 0.7, 0.25); sunflower(s, -0.4, 0.14, 0.82, 0.27); }, 0.12) },
      { share: 2, d: design((s) => { grass(s, 34, 5, 0.32, leaf); spots(35, 5, 0.34).forEach(([x, z, k]) => stalk(s, x, z, 0.42 * k, 0x7a9c3a, () => poppy(s, k * 1.25, k > 0.95 ? 0xff5a3c : 0xf23f45))); }, 0.1) },
    ];
  },
  egghead_future: () => {
    const lamp = (s: Sculpt, x: number, z: number, high: number, r: number, hex: number) => { s.bar([x * 0.3, 0, z * 0.3], [x, high, z], 0.035, 0.022, 0xe6ecfb, { ink: 0.3 }, 5); s.ball(r, hex, { at: [x, high + r * 0.7, z], glow: 0.75, ink: 0 }, 6); };
    return [
      { share: 4, d: design((s) => { lamp(s, 0, 0, 0.66, 0.13, 0x5ff0ff); lamp(s, 0.26, 0.1, 0.42, 0.1, 0xff9df0); lamp(s, -0.24, 0.12, 0.5, 0.1, 0xa9b8ff); }, 0.07) },
      { share: 3, d: design((s) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * turn; s.cone(0.06, 0.5, i % 2 ? 0x3fd8e6 : 0x8f9cf5, { at: [Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16], rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], glow: 0.4, ink: 0 }, 3); } }, 0.06) },
      { share: 2, d: design((s) => { s.cyl(0.3, 0.36, 0.12, 0xf0f3fd, { at: [0, 0.05, 0], ink: 0.6 }, 6); s.cyl(0.22, 0.22, 0.04, 0x3fe6f5, { at: [0, 0.13, 0], glow: 0.9, ink: 0 }, 6); s.cone(0.17, 0.44, 0x9af4ff, { at: [0, 0.4, 0], rot: [Math.PI, 0, 0], glow: 0.5, ink: 0 }, 6); }) },
      { share: 1, d: design((s) => { for (const [x, z, h, t, hex] of [[0, 0, 0.8, 0.05, 0x62dcf0], [0.2, 0.08, 0.52, -0.4, 0x9f8cf5], [-0.18, 0.1, 0.5, 0.42, 0xf08be6]] as const) { s.cyl(0.075, 0.1, h * 0.7, hex, { at: [x, h * 0.34, z], rot: [0.1, 0, t], glow: 0.35, ink: 0.6 }, 5); s.cone(0.075, h * 0.36, 0xe9fbff, { at: [x - Math.sin(t) * h * 0.5, h * 0.34 + Math.cos(t) * h * 0.5, z + 0.04], rot: [0.1, 0, t], glow: 0.45, ink: 0.4 }, 5); } }) },
    ];
  },
  elbaf_yggdrasil: () => {
    const leaf = [0x3f9142, 0x66b148, 0xa4d558, 0x4e9f45];
    const cap = (s: Sculpt, x: number, z: number, k: number, hex: number) => s.group({ at: [x, 0, z], scale: k }, () => { s.cyl(0.07, 0.1, 0.4, 0xf6ead0, { at: [0, 0.18, 0], ink: 0.5 }, 6); s.dome(0.27, 0.52, hex, { at: [0, 0.34, 0], scale: [1, 0.85, 1], ink: 0.6 }, 7); for (const a of [0.8, 2.6]) s.ball(0.05, 0xfff6e6, { at: [Math.cos(a) * 0.15, 0.52, Math.sin(a) * 0.15], scale: [1, 0.5, 1], ink: 0 }, 5); });
    return [
      { share: 5, d: design((s) => grass(s, 51, 9, 0.68, leaf), 0.11) },
      { share: 2, d: design((s) => grass(s, 52, 7, 0.5, [0xffd447, 0xf2b233, 0xc9d455], 0.6), 0.09) },
      { share: 2, d: design((s) => { cap(s, 0, 0, 1.1, 0xe0443c); cap(s, 0.34, 0.14, 0.72, 0xe9663a); cap(s, -0.28, 0.18, 0.6, 0xe0443c); grass(s, 53, 4, 0.3, leaf); }) },
      { share: 1, d: design((s) => { grass(s, 54, 4, 0.3, leaf); flowers(s, 55, 5, [0x9fc4ff, 0xffffff], 0xffe08a, 0x5a9c3e, 0.14); }, 0.08) },
    ];
  },
};

const cache = new Map<MobaMapThemeId, Plant[]>();
export function meadowPlants(theme: MobaMapThemeId): Plant[] {
  let p = cache.get(theme);
  if (!p) cache.set(theme, (p = (PLANTS[theme] ?? PLANTS.grandline_classic)()));
  return p;
}
