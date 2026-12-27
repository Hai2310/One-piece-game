import * as THREE from 'three';
import type { MobaMapThemeId, MobaTowerClass } from '../../../shared/combatConstants';
import type { Put, Sculpt, V3 } from '../minions/kit';
import { seeded } from './noise';
import { anchor, blades, blossoms, cover, lampion, pick, stone, sunflower } from './props';
import { design, type Design } from './stamp';

/** Towers and main buildings, one style per island; the team shows in cloth, tiles and crystal. */
export interface TowerDesign { body: Design; rubble: Design; gem: Design; /** Height of the crystal that fires. */ eye: number }

export interface Team { main: number; deep: number; pale: number; hot: number }
export const TEAMS: readonly [Team, Team] = [{ main: 0x2f86e6, deep: 0x1d57a6, pale: 0xa9dcff, hot: 0x59c8ff }, { main: 0xe2434c, deep: 0x9c2433, pale: 0xffc2b0, hot: 0xff6a4d }];
const turn = Math.PI * 2, quarter = Math.PI / 2, GOLD = 0xe9ba4c;

/** Repeats a part around the tower; it looks outwards, the first one towards the camera. */
export const around = (s: Sculpt, n: number, r: number, draw: (i: number, a: number) => void, phase = 0, y = 0) => {
  for (let i = 0; i < n; i++) { const a = phase + (i / n) * turn; s.group({ at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0] }, () => draw(i, a)); }
};
const both = (draw: (side: number) => void) => { draw(-1); draw(1); };
/** Round wall of uneven blocks with staggered joints. */
const courses = (s: Sculpt, seed: number, y0: number, rows: number, high: number, from: number, to: number, tones: readonly number[], core: number, wide = 1.05) => {
  const r = seeded(seed);
  s.cyl(to - 0.16, from - 0.16, rows * high, core, { at: [0, y0 + (rows * high) / 2, 0], ink: 0 }, 18);
  for (let j = 0; j < rows; j++) {
    const R = from + ((to - from) * j) / Math.max(1, rows - 1), n = Math.round((turn * R) / wide);
    around(s, n, R - 0.22, () => s.box((turn * R) / n - 0.05, high - 0.045, 0.44 + r() * 0.16, pick(r, tones), { low: 0.72 }), (j % 2) * (Math.PI / n), y0 + high * (j + 0.5));
  }
};
/** Turned shape with flat sides and hard edges: hip roofs, bastions. */
const facet = (s: Sculpt, profile: ReadonlyArray<readonly [number, number]>, hex: number, sides: number, put: Put = {}) => {
  const smooth = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), sides), geo = smooth.toNonIndexed();
  smooth.dispose();
  geo.computeVertexNormals();
  s.add(geo, hex, { rot: [0, Math.PI / sides, 0], ...put });
};
const arch = (w: number, h: number): Array<[number, number]> => { const o: Array<[number, number]> = [[-w / 2, 0], [w / 2, 0]]; for (let i = 0; i <= 7; i++) { const a = (i / 7) * Math.PI; o.push([Math.cos(a) * (w / 2), h - w / 2 + Math.sin(a) * (w / 2)]); } return o; };
/** Dark opening with a lit window behind it. */
const window = (s: Sculpt, w: number, h: number, frame: number, light: number, y = 0) => { s.plate(arch(w + 0.16, h + 0.1), 0.12, frame, { at: [0, y - 0.04, 0] }); s.plate(arch(w, h), 0.1, light, { at: [0, y, 0.05], glow: 0.85, ink: 0 }); s.box(0.04, h, 0.05, frame, { at: [0, y + h / 2, 0.11], ink: 0 }); s.box(w, 0.04, 0.05, frame, { at: [0, y + h * 0.5, 0.11], ink: 0 }); };
const gate = (s: Sculpt, w: number, h: number, frame: number, wood: number, metal: number) => {
  s.plate(arch(w + 0.42, h + 0.24), 0.26, frame, { at: [0, 0, 0] }); s.plate(arch(w, h), 0.2, wood, { at: [0, 0, 0.09], low: 0.6 });
  for (const x of [-0.25, 0, 0.25]) s.box(0.035, h * 0.86, 0.04, 0x2a1b1a, { at: [x * w, h * 0.43, 0.2], ink: 0 });
  for (const y of [0.24, 0.62]) s.box(w * 0.98, 0.09, 0.05, metal, { at: [0, h * y, 0.21], ink: 0.4 }); s.ring(0.12, 0.03, metal, { at: [w * 0.18, h * 0.42, 0.25], ink: 0.4 });
};
/** Cloth hanging down a wall, swallow-tailed, with a round badge. */
export const drape = (s: Sculpt, w: number, h: number, t: Team, badge: () => void) => {
  s.bar([-w * 0.62, 0, 0], [w * 0.62, 0, 0], 0.055, 0.055, GOLD); both((k) => s.ball(0.09, GOLD, { at: [k * w * 0.63, 0, 0] }, 7));
  s.plate([[-w / 2, 0], [w / 2, 0], [w / 2, -h], [0, -h * 0.8], [-w / 2, -h]], 0.07, t.main, { at: [0, 0, 0.05], low: 0.68 });
  both((k) => s.box(0.07, h * 0.94, 0.05, GOLD, { at: [k * (w / 2 - 0.07), -h * 0.48, 0.09], ink: 0 }));
  s.group({ at: [0, -h * 0.4, 0.1], scale: w * 0.84 }, () => { s.cyl(0.42, 0.42, 0.06, 0xfaf6ec, { rot: [quarter, 0, 0], ink: 0.5 }, 16); s.group({ at: [0, 0, 0.05] }, badge); });
};
export const star = (s: Sculpt, r: number, hex: number, points: number, inner = 0.5) => { const o: Array<[number, number]> = []; for (let i = 0; i < points * 2; i++) { const a = (i / (points * 2)) * turn + quarter, q = i % 2 ? r * inner : r; o.push([Math.cos(a) * q, Math.sin(a) * q]); } s.plate(o, 0.05, hex, { ink: 0.4 }); };
const wheel = (s: Sculpt, r: number, wood: number, metal: number) => { s.ring(r, r * 0.1, wood); s.ring(r * 0.42, r * 0.07, metal); for (let i = 0; i < 8; i++) { const a = (i / 8) * turn; s.bar([0, 0, 0], [Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28, 0], r * 0.05, r * 0.075, wood, { ink: 0.5 }, 5); } s.cyl(r * 0.2, r * 0.2, r * 0.3, metal, { rot: [quarter, 0, 0] }, 8); };
/** Fingers that hold the floating crystal. */
const claws = (s: Sculpt, n: number, y: number, r: number, high: number, hex: number, thick: number, tip?: number) => around(s, n, 0, () => { s.horn([[0, y, r * 0.5], [0, y + high * 0.24, r * 1.12], [0, y + high * 0.66, r * 1.16], [0, y + high, r * 0.62]], thick, thick * 0.2, hex, {}, 6); if (tip) s.ball(thick * 0.62, tip, { at: [0, y + high * 0.98, r * 0.62], glow: 0.9, ink: 0.4 }, 6); }, Math.PI / n);
/** Curved tile roof: rows of tiles show as steps, the hips curl up at their ends. */
const pagoda = (s: Sculpt, half: number, y: number, high: number, top: number, tile: number, lit: number) => {
  const R = half * Math.SQRT2, T = top * Math.SQRT2, steps = 4;
  for (let i = 0; i < steps; i++) { const a = i / steps, b = (i + 1) / steps, ra = R + (T - R) * a ** 0.72, rb = R + (T - R) * b ** 0.72; facet(s, [[ra, y + high * a ** 1.35 - 0.06], [ra + 0.03, y + high * a ** 1.35 + 0.05], [rb, y + high * b ** 1.35]], i % 2 ? lit : tile, 4, { low: 0.8, ink: i ? 0.4 : 1 }); }
  facet(s, [[R - 0.1, y - 0.2], [R + 0.02, y - 0.05]], 0x2f2a45, 4, { ink: 0.6 });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * quarter, c = Math.sin(a), d = Math.cos(a); s.horn([[c * T, y + high + 0.04, d * T], [c * (T + (R - T) * 0.5), y + high * 0.36, d * (T + (R - T) * 0.5)], [c * R, y + 0.06, d * R], [c * (R + 0.3), y + 0.36, d * (R + 0.3)]], 0.085, 0.06, 0x474668, {}, 5); s.ball(0.1, GOLD, { at: [c * (R + 0.3), y + 0.4, d * (R + 0.3)] }, 6); }
};
const timber = (s: Sculpt, half: number, y: number, high: number, wall: number, frame: number, lights: number) => {
  s.box(half * 2, high, half * 2, wall, { at: [0, y + high / 2, 0], low: 0.76 });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * quarter; s.box(0.2, high, 0.2, frame, { at: [Math.sin(a) * half * Math.SQRT2, y + high / 2, Math.cos(a) * half * Math.SQRT2] }); }
  around(s, 4, half, (i) => { for (const q of [0.05, 0.95]) s.box(half * 2, 0.13, 0.14, frame, { at: [0, y + high * q, 0], ink: 0.5 }); if (i === 2) return; for (let k = 0; k < lights; k++) { const x = (k - (lights - 1) / 2) * ((half * 1.7) / lights); s.box((half * 1.1) / lights, high * 0.5, 0.1, 0xffd78a, { at: [x, y + high * 0.52, 0], glow: 0.8, ink: 0.7 }); for (let q = -1; q < 2; q++) s.box(0.045, high * 0.5, 0.06, frame, { at: [x + q * ((half * 0.3) / lights), y + high * 0.52, 0.06], ink: 0 }); } });
};
/** Rows of arches between slim columns. */
const arcade = (s: Sculpt, n: number, r: number, y: number, high: number, wall: number, shade: number, lit: number) => {
  s.lathe([[r - 0.05, y], [r - 0.09, y + high]], wall, { low: 0.76 }, n * 2);
  around(s, n, r - 0.07, (i) => { s.plate(arch(((turn * r) / n) * 0.56, high * 0.76), 0.1, i % 3 ? shade : lit, { at: [0, y + 0.06, 0], glow: i % 3 ? 0 : 0.7, ink: 0.5 }); s.plate(arch(((turn * r) / n) * 0.7, high * 0.84), 0.06, 0xfff4da, { at: [0, y + 0.02, -0.03], ink: 0 }); });
  around(s, n, r + 0.02, () => { s.cyl(0.1, 0.13, high * 0.94, 0xfff4da, { at: [0, y + high * 0.47, 0], ink: 0.7 }, 7); s.box(0.32, 0.12, 0.26, wall, { at: [0, y + high * 0.96, 0], ink: 0.6 }); }, Math.PI / n);
};
const skirt = (s: Sculpt, from: number, to: number, y: number, high: number, tile: number, lit: number, ribs: number) => { s.lathe([[from - 0.12, y - 0.14], [from, y], [(from + to) / 2, y + high * 0.42], [to, y + high]], tile, { low: 0.72 }, ribs); around(s, ribs, 0, (i) => s.bar([0, y + 0.03, from + 0.02], [0, y + high + 0.02, to], 0.09, 0.06, i % 2 ? lit : tile, { ink: 0.45 }, 5)); };
const ruin = (seed: number, size: number, tones: readonly number[], core: number, t: Team, extra?: (s: Sculpt) => void) => design((s) => {
  const r = seeded(seed), R = 2.5 * size;
  s.cyl(R * 1.06, R * 1.16, 0.2, core, { at: [0, 0.05, 0] }, 14);
  for (let j = 0; j < 3; j++) { const n = Math.round((turn * R) / 1.05); around(s, n, R - 0.25, () => { if (r() < 0.24 + j * 0.27) return; s.box(0.98, 0.5, 0.52, pick(r, tones), { at: [0, 0, (r() - 0.5) * 0.22], rot: [(r() - 0.5) * 0.24, (r() - 0.5) * 0.24, (r() - 0.5) * 0.2], low: 0.6 }); }, (j % 2) * (Math.PI / n), 0.35 + j * 0.5); }
  for (let i = 0; i < 9; i++) { const a = r() * turn, d = R * (0.2 + r() * 0.7), k = 0.34 + r() * 0.42; s.box(k * 1.5, k, k * 1.1, pick(r, tones), { at: [Math.sin(a) * d, 0.2 + k * 0.4 + (1 - d / R) * 0.7, Math.cos(a) * d], rot: [r(), r() * 3, r()], low: 0.55 }); }
  for (let i = 0; i < 7; i++) { const a = r() * turn, d = R * (0.15 + r() * 0.6); s.cyl(0.03, 0.17 * size, 0.7 + r() * 0.7, i % 2 ? t.hot : t.pale, { at: [Math.sin(a) * d, 0.7, Math.cos(a) * d], rot: [(r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6], glow: 0.55, ink: 0.6 }, 5); }
  for (let i = 0; i < 8; i++) { const a = r() * turn, d = R * r() * 0.85; s.soft(0.5, 0.12, 0.42, i % 2 ? 0xff8a2c : 0xffc24a, { at: [Math.sin(a) * d, 0.22, Math.cos(a) * d], glow: 0.9, ink: 0 }, 6); }
  extra?.(s);
});
const crystal = (t: Team, r: number, ring: number) => design((s) => {
  s.cone(r, r * 1.7, t.pale, { at: [0, r * 0.85, 0], glow: 0.72, ink: 0.8 }, 6); s.cone(r, r * 1.25, t.hot, { at: [0, -r * 0.625, 0], rot: [Math.PI, 0, 0], glow: 0.72, ink: 0.8 }, 6); s.cyl(r * 1.02, r * 1.02, r * 0.1, 0xffffff, { glow: 0.95, ink: 0 }, 6);
  around(s, 4, r * 1.75, (i) => { s.group({ at: [0, (i % 2 ? 0.3 : -0.25) * r, 0], rot: [0.2, i, 0.2] }, () => { s.cone(r * 0.24, r * 0.55, t.pale, { at: [0, r * 0.27, 0], glow: 0.7, ink: 0.5 }, 5); s.cone(r * 0.24, r * 0.4, t.hot, { at: [0, -r * 0.2, 0], rot: [Math.PI, 0, 0], glow: 0.7, ink: 0.5 }, 5); }); });
  s.ring(r * 1.42, r * 0.075, ring, { rot: [quarter - 0.3, 0.12, 0], glow: 0.25, ink: 0.5 });
});

interface Style { tones: readonly number[]; core: number; tower: (s: Sculpt, t: Team, side: number) => number; keep: (s: Sculpt, t: Team, side: number) => number; ring?: number }
const S: Record<MobaMapThemeId, Style> = {
  // harbour lights and the walls of a sea town
  grandline_classic: {
    tones: [0x9aa7b4, 0xb0bbc5, 0x8794a2, 0xc0c9d0], core: 0x5f6b78,
    tower: (s, t, side) => {
      const wood = 0x9a673b, white = 0xf8f3e6;
      s.cyl(2.86, 3.0, 0.2, 0x7e8b99, { at: [0, 0.04, 0] }, 16); courses(s, 11, 0.1, 3, 0.52, 2.56, 2.32, S.grandline_classic.tones, 0x5f6b78);
      s.lathe([[2.12, 1.62], [2.18, 1.74], [1.72, 1.9], [1.5, 3.2], [1.42, 4.6]], white, { low: 0.72 }, 18);
      for (let k = 0; k < 2; k++) s.horn(Array.from({ length: 9 }, (_, i): V3 => { const q = i / 8, a = k * Math.PI + q * turn * 0.92, r = 1.7 - q * 0.28 - (q < 0.1 ? 0.02 : 0); return [Math.sin(a) * r, 1.98 + q * 2.5, Math.cos(a) * r]; }), 0.19, 0.17, t.main, { ink: 0.5 }, 5);
      s.group({ at: [0, 0.12, 2.42] }, () => gate(s, 0.9, 1.42, 0xd4dbe0, wood, GOLD));
      around(s, 5, 1.55, (i) => { if (i) { s.ring(0.27, 0.06, GOLD, { at: [0, 3.0 + (i % 2) * 0.5, 0.04] }); s.cyl(0.24, 0.24, 0.05, 0xffe09a, { at: [0, 3.0 + (i % 2) * 0.5, 0.04], rot: [quarter, 0, 0], glow: 0.85, ink: 0 }, 12); } });
      s.cyl(2.12, 1.5, 0.36, wood, { at: [0, 4.72, 0], low: 0.6 }, 16); s.cyl(2.2, 2.2, 0.1, 0xb9834e, { at: [0, 4.94, 0] }, 16);
      around(s, 12, 2.06, () => s.cyl(0.055, 0.065, 0.62, white, { at: [0, 5.28, 0], ink: 0.6 }, 6)); s.ring(2.06, 0.065, t.main, { at: [0, 5.6, 0], rot: [quarter, 0, 0] }); s.ring(2.06, 0.04, 0xe9d09a, { at: [0, 5.3, 0], rot: [quarter, 0, 0], ink: 0.4 });
      s.cyl(0.92, 0.92, 1.0, 0xffe6a6, { at: [0, 5.46, 0], glow: 0.85, ink: 0 }, 12); around(s, 8, 0.96, () => s.box(0.09, 1.02, 0.09, GOLD, { at: [0, 5.46, 0], ink: 0.6 }));
      s.lathe([[1.42, 5.9], [1.5, 6.02], [0.98, 6.4], [0.46, 6.84], [0.4, 7.02]], t.main, { low: 0.74 }, 12); s.ring(1.45, 0.075, GOLD, { at: [0, 6.0, 0], rot: [quarter, 0, 0] }); around(s, 6, 0, () => s.bar([0, 6.06, 1.46], [0, 6.86, 0.5], 0.05, 0.04, t.pale, { ink: 0.3 }, 5));
      claws(s, 4, 6.86, 0.86, 1.72, GOLD, 0.13);
      s.group({ at: [0, 4.98, 2.24], scale: 0.9 }, () => wheel(s, 0.62, 0xb07a45, GOLD));
      both((k) => s.group({ at: [k * 1.74, 2.5, 0.62], rot: [0, k * 1.2, 0] }, () => { for (let i = 0; i < 4; i++) s.ring(0.34, 0.11, i % 2 ? t.main : 0xffffff, { rot: [0, 0, (i / 4) * turn], ink: 0.6 }, turn / 4); }));
      s.group({ at: [0, 4.42, 1.52], scale: 0.86 }, () => drape(s, 1.0, 1.42, t, () => { if (side) s.group({ scale: 0.36 }, () => wheel(s, 0.8, t.deep, t.main)); else s.group({ scale: 0.72, at: [0, -0.06, 0] }, () => anchor(s, t.deep)); }));
      const r = seeded(3); cover(s, 0.5, 0.16, 0x67b84a, [1.5, 1.72, 1.2]); cover(s, 0.42, 0.14, 0x7cc957, [-1.8, 1.7, 0.5]); around(s, 7, 2.72, (i) => { if (i % 3) blades(s, r, 5, [0.8, 0, 0.3], [0, 0.12, 0], [0x4fa845, 0x8fd65a], 0.42); });
      return 8.05;
    },
    keep: (s, t, side) => {
      const wood = 0x9a673b, white = 0xf8f3e6;
      s.cyl(5.5, 5.7, 0.16, 0x7e8b99, { at: [0, 0.03, 0] }, 24); s.cyl(4.9, 5.05, 0.3, 0x93a0ae, { at: [0, 0.12, 0] }, 24); courses(s, 12, 0.24, 4, 0.66, 4.26, 3.98, S.grandline_classic.tones, 0x5f6b78, 1.3);
      s.cyl(4.16, 4.0, 0.26, 0xd4dbe0, { at: [0, 2.98, 0] }, 24); around(s, 16, 3.92, (i) => { if (i) { s.box(0.86, 0.72, 0.46, i % 2 ? 0xb0bbc5 : 0xc0c9d0, { at: [0, 3.42, 0], low: 0.76 }); s.box(0.92, 0.12, 0.54, t.main, { at: [0, 3.82, 0], ink: 0.6 }); } });
      s.group({ at: [0, 0.2, 4.02] }, () => { gate(s, 1.9, 2.36, 0xe3e8ec, wood, GOLD); s.group({ at: [0, 3.1, 0.12], scale: 1.5 }, () => anchor(s, GOLD)); });
      around(s, 4, 3.2, (i) => {
        s.cyl(0.86, 0.94, 2.7, white, { at: [0, 4.3, 0], low: 0.68 }, 14); s.cyl(0.99, 0.99, 0.2, wood, { at: [0, 5.6, 0] }, 14); s.lathe([[1.24, 5.68], [0.72, 6.3], [0.05, 7.35]], i % 2 ? t.deep : t.main, { low: 0.7 }, 10); s.ring(1.2, 0.07, GOLD, { at: [0, 5.72, 0], rot: [quarter, 0, 0], ink: 0.6 }); s.ball(0.15, GOLD, { at: [0, 7.4, 0] }, 7);
        s.group({ at: [0, 4.3, 0.88] }, () => window(s, 0.42, 0.74, GOLD, 0xffe09a));
      }, Math.PI / 4);
      s.lathe([[2.24, 3.0], [2.02, 4.8], [1.86, 7.0]], white, { low: 0.72 }, 20); s.cyl(2.05, 2.08, 0.42, t.main, { at: [0, 4.72, 0] }, 20); s.ring(2.09, 0.06, GOLD, { at: [0, 4.95, 0], rot: [quarter, 0, 0], ink: 0.5 }); s.ring(2.13, 0.06, GOLD, { at: [0, 4.5, 0], rot: [quarter, 0, 0], ink: 0.5 });
      around(s, 6, 1.94, (i) => { if (i) s.group({ at: [0, 5.5, 0] }, () => window(s, 0.5, 0.86, GOLD, 0xffe09a)); });
      s.cyl(2.7, 1.9, 0.42, wood, { at: [0, 7.14, 0], low: 0.6 }, 18); around(s, 14, 2.6, () => s.cyl(0.06, 0.07, 0.62, white, { at: [0, 7.64, 0], ink: 0.5 }, 6)); s.ring(2.6, 0.075, t.main, { at: [0, 7.96, 0], rot: [quarter, 0, 0] });
      // two masts with full sails stand behind the keep
      both((k) => s.group({ at: [k * 2.5, 0, -1.7] }, () => { s.cyl(0.13, 0.19, 7.6, wood, { at: [0, 6.2, 0], low: 0.6 }, 8); s.bar([-1.25, 9.2, 0.16], [1.25, 9.2, 0.16], 0.08, 0.08, wood); s.soft(2.3, 1.86, 0.62, 0xfff6e2, { at: [0, 8.2, 0.34], low: 0.78 }, 12); s.group({ at: [0, 8.2, 0.68], scale: 0.62 }, () => { if (side) wheel(s, 0.62, t.deep, t.main); else s.group({ scale: 1.5 }, () => anchor(s, t.main)); }); s.plate([[0, 0], [1.05 * k, 0.2], [0, 0.5]], 0.05, t.main, { at: [0, 9.7, 0] }); s.ball(0.12, GOLD, { at: [0, 10.1, 0] }, 6); }));
      s.group({ at: [0, 7.0, 2.6] }, () => drape(s, 1.7, 2.5, t, () => { if (side) s.group({ scale: 0.36 }, () => wheel(s, 0.8, t.deep, t.main)); else s.group({ scale: 0.72, at: [0, -0.06, 0] }, () => anchor(s, t.deep)); }));
      s.lathe([[1.7, 7.35], [1.3, 7.9], [0.9, 8.4], [0.8, 8.7]], t.main, { low: 0.74 }, 14); claws(s, 6, 8.4, 1.75, 3.1, GOLD, 0.22);
      const r = seeded(4); around(s, 9, 4.7, (i) => { if (i) { cover(s, 0.5 + r() * 0.3, 0.2, 0x67b84a, [0, 0.28, 0]); blades(s, r, 6, [1.1, 0, 0.4], [0, 0.26, 0.2], [0x4fa845, 0x8fd65a], 0.5); } });
      return 10.5;
    },
  },

  // watch towers and castle of the samurai land
  wano_onigashima: {
    tones: [0x6d6480, 0x7e7492, 0x5c5470, 0x8c82a0], core: 0x3a344a,
    tower: (s, t) => {
      const plaster = 0xf6edda, frame = 0x46303a;
      s.cyl(2.86, 3.0, 0.18, 0x574e67, { at: [0, 0.04, 0] }, 16); courses(s, 21, 0.08, 4, 0.5, 2.62, 1.98, S.wano_onigashima.tones, 0x3a344a, 0.95);
      timber(s, 1.42, 2.05, 1.5, plaster, frame, 2); pagoda(s, 2.18, 3.62, 0.86, 1.05, t.deep, t.main); timber(s, 1.0, 4.42, 1.12, plaster, frame, 1); pagoda(s, 1.72, 5.6, 1.1, 0.2, t.deep, t.main);
      s.cyl(0.2, 0.32, 0.4, GOLD, { at: [0, 6.8, 0] }, 8);
      // crest of a war helmet holds the crystal
      both((k) => { s.horn([[k * 0.12, 6.86, 0], [k * 0.86, 7.08, 0], [k * 1.24, 7.75, 0], [k * 1.02, 8.85, 0]], 0.16, 0.03, GOLD, {}, 6); s.horn([[0, 6.86, k * 0.1], [0, 7.05, k * 0.72], [0, 7.6, k * 0.92]], 0.1, 0.02, GOLD, {}, 5); });
      for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { s.bar([x * 2.22, 3.86, z * 2.22], [x * 2.22, 3.4, z * 2.22], 0.02, 0.02, 0x2a1b22, { ink: 0 }, 4); lampion(s, [x * 2.22, 3.1, z * 2.22], 0.27, 0xffa94d); }
      s.group({ at: [0, 3.52, 1.55], scale: 0.9 }, () => drape(s, 1.0, 1.36, t, () => { s.cyl(0.24, 0.24, 0.06, t.main, { rot: [quarter, 0, 0], ink: 0 }, 12); star(s, 0.2, 0xfff2e6, 5); }));
      s.ring(2.32, 0.13, 0xead9b0, { at: [0, 1.35, 0], rot: [quarter, 0, 0] }); around(s, 8, 2.44, (i) => { if (i % 2) s.cone(0.12, 0.4, 0xead9b0, { at: [0, 1.1, 0], ink: 0.5 }, 6); else { s.box(0.18, 0.2, 0.03, 0xffffff, { at: [-0.05, 1.12, 0], ink: 0.4 }); s.box(0.18, 0.2, 0.03, 0xffffff, { at: [0.05, 0.94, 0], ink: 0.4 }); } }, 0.2);
      blossoms(s, seeded(6), 12, [2.6, 0.1, 2.6], [0, 4.0, 0.4], [0xffc4dc, 0xff9cc4], 0.1); blossoms(s, seeded(7), 9, [5, 0.05, 5], [0, 0.2, 0], [0xffc4dc, 0xff9cc4], 0.1);
      return 8.05;
    },
    keep: (s, t) => {
      const plaster = 0xf6edda, frame = 0x46303a, bone = 0xe9dcc2;
      s.cyl(5.5, 5.7, 0.16, 0x574e67, { at: [0, 0.03, 0] }, 24); s.cyl(4.9, 5.05, 0.28, 0x6d6480, { at: [0, 0.12, 0] }, 24); courses(s, 22, 0.22, 4, 0.66, 4.32, 3.6, S.wano_onigashima.tones, 0x3a344a, 1.25);
      timber(s, 2.62, 2.8, 1.7, plaster, frame, 4); pagoda(s, 3.66, 4.6, 1.15, 1.95, t.deep, t.main); timber(s, 1.9, 5.7, 1.35, plaster, frame, 3); pagoda(s, 2.82, 7.15, 1.05, 1.3, t.deep, t.main); timber(s, 1.24, 8.12, 0.95, plaster, frame, 2); pagoda(s, 2.0, 9.15, 1.05, 0.3, t.deep, t.main);
      // gable over the entrance
      s.group({ at: [0, 4.75, 2.55] }, () => { s.plate([[-1.35, 0], [1.35, 0], [0, 1.25]], 1.1, plaster, { low: 0.8 }); both((k) => { s.bar([k * 1.62, -0.12, 0.6], [0, 1.42, 0.6], 0.12, 0.1, t.main); s.bar([k * 1.62, -0.12, 0.0], [0, 1.42, 0.0], 0.12, 0.1, t.deep); }); s.cyl(0.3, 0.3, 0.12, GOLD, { at: [0, 0.48, 0.58], rot: [quarter, 0, 0] }, 12); });
      s.group({ at: [0, 0.2, 4.0] }, () => { gate(s, 1.8, 2.2, frame, 0x7a3b3b, GOLD); both((k) => lampion(s, [k * 1.5, 1.9, 0.5], 0.36, 0xffa94d)); s.horn([[-1.7, 2.5, 0.35], [0, 2.24, 0.45], [1.7, 2.5, 0.35]], 0.13, 0.13, 0xead9b0, {}, 7); });
      // the horns of the demon island
      both((k) => s.horn([[k * 3.1, 2.6, -0.5], [k * 4.7, 3.5, -0.5], [k * 5.3, 5.6, -0.4], [k * 4.5, 8.0, -0.2]], 0.72, 0.06, bone, { low: 0.62 }, 10));
      both((k) => { s.horn([[k * 0.2, 10.15, 0], [k * 1.4, 10.4, 0], [k * 2.1, 11.4, 0], [k * 1.75, 13.0, 0]], 0.24, 0.04, GOLD, {}, 7); s.horn([[k * 0.9, 10.14, 0], [k * 1.1, 10.5, 0.1], [k * 0.75, 10.85, 0.1]], 0.16, 0.05, GOLD, {}, 5); }); s.cyl(0.3, 0.5, 0.5, GOLD, { at: [0, 10.3, 0] }, 8);
      s.group({ at: [0, 7.0, 2.05] }, () => drape(s, 1.5, 1.9, t, () => { s.cyl(0.24, 0.24, 0.06, t.main, { rot: [quarter, 0, 0], ink: 0 }, 12); star(s, 0.2, 0xfff2e6, 5); }));
      blossoms(s, seeded(8), 26, [6.6, 0.1, 6.6], [0, 5.2, 0.8], [0xffc4dc, 0xff9cc4, 0xffe2ee], 0.13); blossoms(s, seeded(9), 20, [9, 0.05, 9], [0, 0.3, 0], [0xffc4dc, 0xff9cc4], 0.12);
      return 11.7;
    },
  },

  // the navy's frozen forts
  marineford_bay: {
    tones: [0xdfe7f0, 0xccd7e4, 0xeef4fa, 0xb9c7d8], core: 0x7f92ab, ring: 0xe6f6ff,
    tower: (s, t) => {
      const white = 0xeef3f9, steel = 0x4c5b72, ice = 0xa6e4ff;
      s.cyl(2.86, 3.0, 0.18, 0x9fb0c6, { at: [0, 0.04, 0] }, 16); facet(s, [[2.66, 0.1], [2.5, 1.5], [2.12, 1.62], [1.92, 4.2]], white, 8, { low: 0.7 }); facet(s, [[2.56, 1.5], [2.56, 1.76], [2.2, 1.86]], t.main, 8, { low: 0.85 });
      around(s, 8, 0, () => { s.bar([0, 0.1, 2.68], [0, 1.52, 2.52], 0.13, 0.12, 0xccd7e4, {}, 5); s.bar([0, 1.8, 2.16], [0, 4.2, 1.95], 0.11, 0.1, 0xccd7e4, {}, 5); }, Math.PI / 8);
      around(s, 8, 1.92, (i) => { if (i % 2) s.box(0.16, 0.86, 0.14, 0x9fe6ff, { at: [0, 3.0, 0], glow: 0.8, ink: 0.8 }); });
      facet(s, [[1.9, 4.16], [2.56, 4.7], [2.56, 5.02], [1.6, 5.04]], 0xccd7e4, 8, { low: 0.72 }); s.ring(2.42, 0.07, GOLD, { at: [0, 4.62, 0], rot: [quarter, 0, 0], ink: 0.5 });
      around(s, 8, 2.26, (i) => { if (i % 4) { s.box(0.82, 0.56, 0.42, white, { at: [0, 5.28, 0], low: 0.78 }); s.soft(0.94, 0.24, 0.56, 0xffffff, { at: [0, 5.58, 0], low: 0.88, ink: 0.4 }, 8); } });
      both((k) => s.group({ at: [k * 0.78, 5.24, 1.5], rot: [-0.1, k * 0.16, 0] }, () => { s.box(0.42, 0.4, 0.9, 0x7a5a44, { at: [0, -0.1, -0.1] }); s.cyl(0.2, 0.3, 1.9, steel, { at: [0, 0.14, 0.62], rot: [quarter, 0, 0] }, 10); for (const z of [0.2, 0.9, 1.5]) s.ring(0.27 - z * 0.03, 0.045, GOLD, { at: [0, 0.14, z], ink: 0.5 }); }));
      facet(s, [[1.32, 5.0], [1.2, 6.1]], white, 8, { low: 0.76 }); s.lathe([[1.5, 6.06], [1.42, 6.3], [1.0, 6.72], [0.3, 6.98]], t.main, { low: 0.74 }, 14); s.ring(1.46, 0.08, GOLD, { at: [0, 6.12, 0], rot: [quarter, 0, 0] }); s.soft(1.7, 0.2, 1.5, 0xffffff, { at: [-0.15, 6.92, -0.1], low: 0.88, ink: 0.4 }, 9);
      around(s, 6, 0, (i) => s.horn([[0, 6.6, 0.62], [0, 7.2, 1.16], [0, 7.9 + (i % 2) * 0.35, 1.2]], 0.2, 0.02, i % 2 ? ice : 0xdff6ff, { glow: 0.3 }, 5));
      around(s, 18, 2.5, (i) => { const h = 0.3 + ((i * 7) % 5) * 0.12; s.cone(0.075, h, 0xdff6ff, { at: [0, 4.68 - h / 2, 0], rot: [Math.PI, 0, 0], glow: 0.25, ink: 0.4 }, 5); });
      s.group({ at: [0, 3.02, 2.02] }, () => { s.cyl(0.74, 0.74, 0.14, t.main, { rot: [quarter, 0, 0] }, 18); s.ring(0.74, 0.07, GOLD, { at: [0, 0, 0.05] }); s.group({ scale: 1.02, at: [0, 0.02, 0.12] }, () => anchor(s, 0xffffff)); });
      s.group({ at: [0, 0.1, 2.52], rot: [-0.08, 0, 0] }, () => gate(s, 0.86, 1.2, 0xb9c7d8, steel, GOLD));
      around(s, 6, 2.62, (i) => { if (i) s.soft(1.5, 0.42, 0.8, 0xffffff, { at: [0, 0.16, 0], low: 0.86, ink: 0.4 }, 8); });
      return 8.05;
    },
    keep: (s, t) => {
      const white = 0xeef3f9, steel = 0x4c5b72, ice = 0xa6e4ff;
      s.cyl(5.5, 5.7, 0.16, 0x9fb0c6, { at: [0, 0.03, 0] }, 24); s.cyl(4.9, 5.05, 0.28, 0xb9c7d8, { at: [0, 0.12, 0] }, 24);
      facet(s, [[4.4, 0.2], [4.14, 2.7]], white, 8, { low: 0.68 }); facet(s, [[4.14, 2.62], [4.5, 2.95], [4.5, 3.2], [3.0, 3.22]], 0xccd7e4, 8); facet(s, [[4.4, 0.24], [4.38, 0.62]], t.main, 8, { low: 0.8 }); around(s, 8, 0, () => s.bar([0, 0.2, 4.4], [0, 2.74, 4.16], 0.17, 0.15, 0xccd7e4, {}, 6), Math.PI / 8);
      around(s, 16, 4.12, (i) => { if (i > 1 && i < 15) { s.box(0.9, 0.62, 0.44, white, { at: [0, 3.5, 0], low: 0.78 }); s.soft(1.02, 0.26, 0.58, 0xffffff, { at: [0, 3.84, 0], low: 0.88, ink: 0.4 }, 8); } });
      for (const a of [-0.95, -0.42, 0.42, 0.95]) s.group({ at: [Math.sin(a) * 3.5, 3.5, Math.cos(a) * 3.5], rot: [0, a, 0] }, () => { s.box(0.56, 0.5, 1.1, 0x7a5a44, { at: [0, -0.06, -0.1] }); s.cyl(0.25, 0.38, 2.2, steel, { at: [0, 0.24, 0.7], rot: [quarter - 0.08, 0, 0] }, 11); for (const z of [0.1, 0.9, 1.68]) s.ring(0.36 - z * 0.05, 0.055, GOLD, { at: [0, 0.2 + z * 0.08, z], ink: 0.5 }); });
      facet(s, [[3.0, 3.2], [2.76, 5.4]], white, 8, { low: 0.7 }); around(s, 8, 2.66, (i) => { if (i) s.group({ at: [0, 3.9, 0] }, () => window(s, 0.5, 0.96, steel, 0x9fe6ff)); });
      facet(s, [[3.7, 5.3], [3.74, 5.44], [2.9, 5.9], [2.2, 6.5]], t.main, 8, { low: 0.72 }); s.ring(3.42, 0.09, GOLD, { at: [0, 5.42, 0], rot: [quarter, 0, 0], ink: 0.6 });
      facet(s, [[2.16, 6.4], [2.0, 8.1]], white, 8, { low: 0.72 }); around(s, 8, 1.92, (i) => { if (i) s.group({ at: [0, 6.86, 0] }, () => window(s, 0.4, 0.78, steel, 0x9fe6ff)); }); facet(s, [[2.8, 8.0], [2.84, 8.14], [2.1, 8.6], [1.0, 9.3]], t.main, 8, { low: 0.72 });
      around(s, 20, 3.66, (i) => { const h = 0.4 + ((i * 7) % 5) * 0.15; s.cone(0.1, h, 0xdff6ff, { at: [0, 5.3 - h / 2, 0], rot: [Math.PI, 0, 0], glow: 0.25, ink: 0.4 }, 5); });
      around(s, 6, 0, (i) => s.horn([[0, 8.9, 1.1], [0, 9.8, 2.0], [0, 11.2 + (i % 2) * 0.6, 2.0]], 0.36, 0.03, i % 2 ? ice : 0xdff6ff, { glow: 0.3 }, 6));
      // a frozen breaker towers over the back wall
      for (let i = 0; i < 7; i++) { const x = (i - 3) * 1.24, k = 1 - Math.abs(i - 3) * 0.13; s.horn([[x * 1.05, 0.1, -3.9], [x * 1.12, 3.4 * k, -4.7], [x, 6.6 * k, -4.0], [x * 0.86, 7.9 * k, -2.5]], 0.84 * k, 0.06, i % 2 ? ice : 0xc9efff, { glow: 0.22, low: 0.6 }, 6); }
      s.group({ at: [0, 0.2, 4.1], rot: [-0.1, 0, 0] }, () => { gate(s, 1.8, 2.0, 0xb9c7d8, steel, GOLD); }); s.group({ at: [0, 4.55, 2.98] }, () => { s.cyl(1.12, 1.12, 0.2, t.main, { rot: [quarter, 0, 0] }, 20); s.ring(1.12, 0.1, GOLD, { at: [0, 0, 0.08] }); s.group({ scale: 1.6, at: [0, 0.03, 0.18] }, () => anchor(s, 0xffffff)); });
      around(s, 9, 4.55, (i) => { if (i) s.soft(2.3, 0.6, 1.2, 0xffffff, { at: [0, 0.24, 0], low: 0.86, ink: 0.4 }, 9); });
      return 10.9;
    },
  },

  // arena, roof tiles and sunflowers
  dressrosa_colosseum: {
    tones: [0xf3dcae, 0xe8cb98, 0xfbeac6, 0xd9b681], core: 0xb98a58,
    tower: (s, t) => {
      const cream = 0xfbeac6, clay = 0xd8623a, lit = 0xee8450, r = seeded(31);
      s.cyl(2.86, 3.0, 0.2, 0xc98f5a, { at: [0, 0.04, 0] }, 20); s.cyl(2.6, 2.72, 0.32, cream, { at: [0, 0.24, 0] }, 20); arcade(s, 10, 2.36, 0.38, 2.5, cream, 0x7a4a34, 0xffd27a);
      s.cyl(2.5, 2.44, 0.46, t.main, { at: [0, 3.1, 0] }, 20); s.ring(2.5, 0.06, GOLD, { at: [0, 2.88, 0], rot: [quarter, 0, 0], ink: 0.5 }); around(s, 20, 2.5, (i) => s.box(0.2, 0.2, 0.05, i % 2 ? 0xffd45a : 0xffffff, { at: [0, 3.1, 0], rot: [0, 0, Math.PI / 4], ink: 0 }));
      skirt(s, 2.82, 1.62, 3.4, 0.82, clay, lit, 20); s.lathe([[1.6, 4.1], [1.52, 5.4]], cream, { low: 0.74 }, 16); around(s, 8, 1.54, () => { s.group({ at: [0, 4.42, 0] }, () => window(s, 0.36, 0.7, cream, 0xffd27a)); });
      around(s, 18, 1.66, () => s.ball(0.12, pick(r, [0xffc928, 0xff7f6a, 0xfff0d8]), { at: [0, 5.26 + (r() - 0.5) * 0.08, 0], ink: 0.4 }, 6)); s.ring(1.62, 0.09, 0x6f9330, { at: [0, 5.24, 0], rot: [quarter, 0, 0], ink: 0.5 });
      skirt(s, 1.98, 0.62, 5.46, 0.92, t.deep, t.main, 14); s.cyl(0.42, 0.6, 0.42, GOLD, { at: [0, 6.5, 0] }, 10);
      // a golden sun rises behind the crystal
      s.group({ at: [0, 7.95, -0.5] }, () => { s.ring(1.16, 0.12, GOLD); for (let i = 0; i < 14; i++) { const a = (i / 14) * turn, h = i % 2 ? 0.62 : 0.4; s.cone(0.16, h, i % 2 ? 0xffd45a : GOLD, { at: [Math.cos(a) * (1.24 + h / 2), Math.sin(a) * (1.24 + h / 2), 0], rot: [0, 0, a - quarter], ink: 0.7 }, 4); } s.bar([0, -1.5, 0.3], [0, -1.16, 0], 0.16, 0.12, GOLD); });
      s.group({ at: [0, 0.4, 2.42] }, () => gate(s, 0.94, 1.6, 0xfff4da, 0x8f4a2c, GOLD)); s.group({ at: [0, 5.2, 1.72], scale: 0.86 }, () => drape(s, 0.9, 1.3, t, () => { star(s, 0.36, 0xffc02e, 10, 0.62); s.cyl(0.16, 0.16, 0.09, 0x7a4a24, { rot: [quarter, 0, 0], ink: 0 }, 10); }));
      around(s, 6, 2.78, (i) => { if (i) { sunflower(s, 0, 0.1, 0, 0.8 + (i % 2) * 0.24, 0.24); sunflower(s, 0.36, 0.1, 0.05, 0.56, 0.2); blades(s, r, 5, [0.8, 0, 0.3], [0, 0.12, 0], [0x6f9330, 0xb8d055], 0.4); } });
      return 7.95;
    },
    keep: (s, t) => {
      const cream = 0xfbeac6, clay = 0xd8623a, lit = 0xee8450, r = seeded(32);
      s.cyl(5.5, 5.7, 0.16, 0xc98f5a, { at: [0, 0.03, 0] }, 28); s.cyl(4.9, 5.05, 0.3, cream, { at: [0, 0.12, 0] }, 28); arcade(s, 18, 4.24, 0.26, 2.9, cream, 0x7a4a34, 0xffd27a);
      s.cyl(4.4, 4.34, 0.54, t.main, { at: [0, 3.4, 0] }, 28); around(s, 36, 4.4, (i) => s.box(0.24, 0.24, 0.05, i % 2 ? 0xffd45a : 0xffffff, { at: [0, 3.4, 0], rot: [0, 0, Math.PI / 4], ink: 0 })); s.ring(4.4, 0.08, GOLD, { at: [0, 3.12, 0], rot: [quarter, 0, 0], ink: 0.5 });
      skirt(s, 4.74, 3.2, 3.76, 0.8, clay, lit, 34); arcade(s, 12, 3.06, 4.5, 2.1, cream, 0x7a4a34, 0xffd27a); skirt(s, 3.56, 2.1, 6.72, 0.86, clay, lit, 24);
      around(s, 6, 3.92, () => { s.cyl(0.22, 0.3, 1.1, cream, { at: [0, 4.7, 0] }, 8); s.lathe([[0.12, 5.22], [0.42, 5.4], [0.46, 5.62], [0.1, 5.56]], GOLD, {}, 9); s.cone(0.26, 0.8, t.hot, { at: [0, 5.98, 0], glow: 0.95, ink: 0 }, 6); s.cone(0.15, 0.6, 0xffe9a0, { at: [0, 5.86, 0], glow: 1, ink: 0 }, 5); }, Math.PI / 6);
      s.lathe([[2.06, 7.5], [1.96, 8.3]], cream, { low: 0.78 }, 18); around(s, 24, 2.04, () => s.ball(0.15, pick(r, [0xffc928, 0xff7f6a, 0xfff0d8, 0xff5f86]), { at: [0, 8.22 + (r() - 0.5) * 0.1, 0], ink: 0.4 }, 6)); skirt(s, 2.46, 0.7, 8.4, 1.0, t.deep, t.main, 18); s.cyl(0.5, 0.74, 0.5, GOLD, { at: [0, 9.5, 0] }, 12);
      s.group({ at: [0, 11.4, -0.9] }, () => { s.ring(2.3, 0.2, GOLD); s.ring(1.96, 0.09, 0xffd45a, { ink: 0.5 }); for (let i = 0; i < 18; i++) { const a = (i / 18) * turn, h = i % 2 ? 1.1 : 0.66; s.cone(0.27, h, i % 2 ? 0xffd45a : GOLD, { at: [Math.cos(a) * (2.44 + h / 2), Math.sin(a) * (2.44 + h / 2), 0], rot: [0, 0, a - quarter], ink: 0.7 }, 4); } s.bar([0, -2.0, 0.6], [0, -2.3, 0], 0.26, 0.2, GOLD); });
      s.group({ at: [0, 0.26, 4.26] }, () => gate(s, 1.8, 2.3, 0xfff4da, 0x8f4a2c, GOLD)); s.group({ at: [0, 6.6, 3.22] }, () => drape(s, 1.5, 2.2, t, () => { star(s, 0.36, 0xffc02e, 10, 0.62); s.cyl(0.16, 0.16, 0.09, 0x7a4a24, { rot: [quarter, 0, 0], ink: 0 }, 10); })); both((k) => s.group({ at: [k * 2.7, 3.2, 3.4], rot: [0, k * 0.66, 0] }, () => drape(s, 0.9, 1.7, t, () => star(s, 0.36, 0xffc02e, 10, 0.62))));
      around(s, 12, 4.86, (i) => { if (i % 6) { sunflower(s, 0, 0.24, 0, 1.0 + (i % 3) * 0.2, 0.3); sunflower(s, 0.5, 0.24, 0.05, 0.7, 0.24); sunflower(s, -0.44, 0.24, 0.05, 0.8, 0.26); blades(s, r, 6, [1.2, 0, 0.4], [0, 0.26, 0], [0x6f9330, 0xb8d055], 0.46); } });
      return 11.4;
    },
  },

  // the scientist's island
  egghead_future: {
    tones: [0xe6ebfa, 0xcfd8f0, 0xf4f6ff, 0xb4c0e0], core: 0x5c6fa0, ring: 0xffffff,
    tower: (s, t) => {
      const white = 0xf4f6ff, slate = 0x5c6fa0, dark = 0x33406c;
      s.lathe([[2.96, 0], [2.98, 0.16], [2.62, 0.24], [2.6, 0.62], [2.2, 0.92], [1.5, 1.5], [1.22, 2.7], [1.3, 3.7], [1.86, 4.36], [1.98, 4.72], [1.3, 5.0]], white, { low: 0.66 }, 26);
      s.ring(2.62, 0.075, t.hot, { at: [0, 0.44, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); s.ring(1.94, 0.085, t.hot, { at: [0, 4.54, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); s.ring(1.27, 0.05, t.pale, { at: [0, 2.2, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 });
      around(s, 6, 0, () => { s.bar([0, 1.62, 1.46], [0, 3.62, 1.3], 0.05, 0.05, t.hot, { glow: 0.95, ink: 0 }, 4); }); around(s, 3, 1.96, () => { s.plate([[-0.7, 0], [0.7, 0], [0.4, 1.5], [0.12, 2.5], [-0.12, 2.5], [-0.4, 1.5]], 0.2, slate, { at: [0, 0.3, 0], rot: [-0.32, 0, 0] }); s.box(0.12, 1.5, 0.1, t.hot, { at: [0, 1.3, -0.16], rot: [-0.32, 0, 0], glow: 0.9, ink: 0 }); }, Math.PI);
      s.group({ at: [0, 3.1, 1.34] }, () => { s.cyl(0.66, 0.66, 0.22, slate, { rot: [quarter, 0, 0] }, 6); s.cyl(0.5, 0.5, 0.28, dark, { rot: [quarter, 0, 0], ink: 0.5 }, 6); s.ring(0.3, 0.05, t.hot, { at: [0, 0, 0.15], glow: 0.95, ink: 0 }); s.ball(0.13, t.pale, { at: [0, 0, 0.16], glow: 1, ink: 0 }, 8); });
      s.cyl(1.0, 1.2, 0.36, slate, { at: [0, 5.12, 0] }, 18); s.cyl(0.62, 0.7, 0.5, dark, { at: [0, 5.44, 0] }, 14); s.cyl(0.4, 0.4, 1.1, t.pale, { at: [0, 6.1, 0], glow: 0.9, ink: 0 }, 10); s.ring(0.72, 0.06, t.hot, { at: [0, 5.86, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); s.ring(0.6, 0.05, t.hot, { at: [0, 6.28, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 });
      claws(s, 3, 5.0, 1.32, 3.5, white, 0.25, t.hot); around(s, 3, 1.44, () => s.box(0.09, 0.9, 0.12, t.hot, { at: [0, 6.6, 0.17], glow: 0.95, ink: 0 }), Math.PI / 3);
      around(s, 6, 2.42, () => { s.cyl(0.26, 0.26, 0.1, slate, { at: [0, 0.72, 0], rot: [quarter - 0.6, 0, 0], ink: 0.6 }, 6); s.cyl(0.15, 0.15, 0.13, t.pale, { at: [0, 0.74, 0.01], rot: [quarter - 0.6, 0, 0], glow: 0.9, ink: 0 }, 6); }, Math.PI / 6);
      return 7.7;
    },
    keep: (s, t) => {
      const white = 0xf4f6ff, slate = 0x5c6fa0, dark = 0x33406c;
      s.cyl(5.5, 5.7, 0.16, 0xb4c0e0, { at: [0, 0.03, 0] }, 30); s.ring(5.1, 0.09, t.hot, { at: [0, 0.16, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); s.cyl(4.8, 4.9, 0.3, 0xcfd8f0, { at: [0, 0.12, 0] }, 30);
      // a laboratory in half an eggshell
      s.lathe([[4.1, 0.2], [4.3, 1.2], [4.24, 2.6], [3.86, 4.0], [3.16, 5.3]], white, { low: 0.66 }, 30); around(s, 15, 3.12, (i) => s.plate([[-0.7, -0.3], [0.7, -0.3], [i % 2 ? 0.34 : 0.1, 0.62 + (i % 3) * 0.26], [-0.36, 0.2 + (i % 2) * 0.3]], 0.16, white, { at: [0, 5.34, 0], rot: [-0.5, 0, 0], low: 0.86 }));
      s.cyl(4.38, 4.42, 0.36, slate, { at: [0, 1.5, 0] }, 30); s.ring(4.44, 0.07, t.hot, { at: [0, 1.5, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); around(s, 10, 0, () => s.bar([0, 1.8, 4.32], [0, 4.0, 3.88], 0.05, 0.05, t.hot, { glow: 0.95, ink: 0 }, 4), 0.314);
      around(s, 10, 4.1, (i) => { if (i) { s.cyl(0.42, 0.42, 0.16, slate, { at: [0, 3.0, 0], rot: [quarter - 0.2, 0, 0], ink: 0.7 }, 6); s.cyl(0.3, 0.3, 0.2, i % 3 ? t.pale : 0xffe9a0, { at: [0, 3.0, 0.01], rot: [quarter - 0.2, 0, 0], glow: 0.9, ink: 0 }, 6); } });
      s.cyl(2.7, 2.9, 0.4, dark, { at: [0, 5.1, 0] }, 20); s.cyl(1.5, 1.8, 1.2, slate, { at: [0, 5.8, 0] }, 16); s.cyl(0.72, 0.72, 3.2, t.pale, { at: [0, 7.6, 0], glow: 0.9, ink: 0 }, 12); for (const [y, q] of [[6.5, 1.5], [7.3, 1.3], [8.1, 1.1]]) s.ring(q, 0.1, y > 7 && y < 8 ? white : t.hot, { at: [0, y, 0], rot: [quarter, 0, 0], glow: y > 7 && y < 8 ? 0 : 0.95, ink: 0.4 });
      claws(s, 4, 5.3, 2.5, 6.6, white, 0.46, t.hot); around(s, 4, 2.86, () => s.box(0.14, 1.7, 0.16, t.hot, { at: [0, 8.2, 0.3], glow: 0.95, ink: 0 }), Math.PI / 4);
      both((k) => s.group({ at: [k * 4.1, 0.2, -1.6] }, () => { s.lathe([[1.0, 0], [1.04, 0.9], [0.8, 1.7], [0.05, 2.2]], white, { low: 0.66 }, 16); s.ring(1.04, 0.06, t.hot, { at: [0, 0.8, 0], rot: [quarter, 0, 0], glow: 0.95, ink: 0 }); s.bar([0, 2.1, 0], [0, 3.6, 0], 0.05, 0.03, slate, {}, 5); s.ball(0.17, t.hot, { at: [0, 3.7, 0], glow: 0.95 }, 7); s.group({ at: [0, 1.0, 1.0] }, () => window(s, 0.5, 0.6, slate, t.pale)); }));
      s.group({ at: [0, 0.2, 4.2] }, () => { gate(s, 1.7, 2.1, slate, dark, t.hot); s.ring(0.42, 0.07, t.hot, { at: [0, 1.36, 0.3], glow: 0.95, ink: 0 }); s.ball(0.2, t.pale, { at: [0, 1.36, 0.26], glow: 1, ink: 0 }, 8); }); s.group({ at: [0, 3.7, 3.94], rot: [-0.3, 0, 0] }, () => { s.cyl(0.98, 0.98, 0.26, slate, { rot: [quarter, 0, 0] }, 6); s.cyl(0.78, 0.78, 0.32, dark, { rot: [quarter, 0, 0], ink: 0.5 }, 6); s.group({ at: [0, 0, 0.18] }, () => star(s, 0.56, t.hot, 6, 0.55)); });
      return 10.4;
    },
  },

  // giants' halls: logs, shields and carved serpents
  elbaf_yggdrasil: {
    tones: [0x8d8a7c, 0x9d9988, 0x7c796c, 0xaba692], core: 0x55524a,
    tower: (s, t) => {
      const wood = 0x8a5c3a, pale = 0xb98853, bone = 0xf3e7cb, r = seeded(51);
      s.cyl(2.86, 3.0, 0.18, 0x6f6a5c, { at: [0, 0.04, 0] }, 16); around(s, 9, 2.12, (i) => stone(s, r, 0.72 + r() * 0.16, 1.5 + r() * 0.5, S.elbaf_yggdrasil.tones[i % 4], [0, 0, 0], 1));
      around(s, 12, 1.56, (i) => { s.cyl(0.4, 0.44, 4.1, i % 2 ? wood : 0x9c6b45, { at: [0, 2.7, 0], low: 0.56 }, 9); s.cyl(0.32, 0.36, 0.12, pale, { at: [0, 4.78, 0], ink: 0.5 }, 9); }); s.cyl(1.4, 1.4, 4.0, 0x4a3022, { at: [0, 2.6, 0], ink: 0 }, 12);
      for (const y of [2.1, 3.96]) { s.ring(1.96, 0.13, GOLD, { at: [0, y, 0], rot: [quarter, 0, 0] }); s.ring(1.98, 0.05, 0xc98f2e, { at: [0, y + 0.18, 0], rot: [quarter, 0, 0], ink: 0.4 }); }
      around(s, 7, 2.04, (i) => s.group({ at: [0, 3.02, 0], rot: [-0.06, 0, 0] }, () => { s.cyl(0.62, 0.62, 0.13, i % 2 ? bone : t.main, { rot: [quarter, 0, 0] }, 16); for (const q of [0, quarter]) s.box(0.2, 1.16, 0.15, i % 2 ? t.main : bone, { rot: [0, 0, q + 0.4], ink: 0.3 }); s.ring(0.62, 0.07, GOLD); s.ball(0.17, GOLD, { at: [0, 0, 0.1] }, 8); }));
      s.cyl(2.32, 2.1, 0.24, pale, { at: [0, 4.94, 0], low: 0.7 }, 16); skirt(s, 2.62, 1.14, 5.1, 0.94, t.deep, t.main, 18); s.cyl(1.0, 1.06, 0.34, wood, { at: [0, 6.12, 0] }, 12); skirt(s, 1.5, 0.42, 6.26, 0.72, t.deep, t.main, 12);
      // carved serpents look out from the eaves
      around(s, 4, 0, () => { s.horn([[0, 5.24, 2.2], [0, 5.36, 2.9], [0, 5.9, 3.12], [0, 6.24, 2.86]], 0.2, 0.13, wood, {}, 7); s.soft(0.32, 0.3, 0.56, wood, { at: [0, 6.26, 3.02] }, 8); s.cone(0.07, 0.3, GOLD, { at: [0, 6.42, 2.74], rot: [-0.8, 0, 0] }, 4); both((k) => s.ball(0.055, 0xffd86b, { at: [k * 0.13, 6.34, 3.1], glow: 0.9, ink: 0 }, 5)); }, Math.PI / 4);
      both((k) => s.horn([[k * 0.2, 6.92, 0], [k * 1.16, 7.0, 0], [k * 1.62, 7.7, 0], [k * 1.36, 8.9, 0]], 0.27, 0.03, bone, {}, 8)); s.cyl(0.4, 0.5, 0.34, GOLD, { at: [0, 7.02, 0] }, 10);
      around(s, 4, 1.99, (i) => { s.box(0.09, 0.62, 0.07, t.hot, { at: [0, 4.5 - (i % 2) * 0.06, 0], glow: 0.95, ink: 0 }); s.box(0.09, 0.34, 0.07, t.hot, { at: [0.13, 4.6, 0], rot: [0, 0, i % 2 ? 0.8 : -0.8], glow: 0.95, ink: 0 }); }, 0.3);
      around(s, 8, 2.5, (i) => { cover(s, 0.36, 0.2, i % 2 ? 0x6fb84c : 0x5aa443, [0, 0.9 + (i % 3) * 0.24, -0.2]); blades(s, r, 5, [0.9, 0, 0.3], [0, 0.12, 0.3], [0x4f9f45, 0xa4d558], 0.44); if (i % 3 === 1) s.group({ at: [0.3, 0.12, 0.36], scale: 0.9 }, () => { s.cyl(0.08, 0.1, 0.4, 0xf6ead0, { at: [0, 0.16, 0], ink: 0.5 }, 6); s.dome(0.27, 0.52, 0xe0443c, { at: [0, 0.32, 0] }, 9); }); });
      return 8.1;
    },
    keep: (s, t) => {
      const wood = 0x8a5c3a, pale = 0xb98853, bone = 0xf3e7cb, r = seeded(52);
      s.cyl(5.5, 5.7, 0.16, 0x6f6a5c, { at: [0, 0.03, 0] }, 24); s.cyl(4.9, 5.05, 0.26, 0x8d8a7c, { at: [0, 0.12, 0] }, 24);
      // the hall is cut into the stump of an old world tree
      s.lathe([[4.1, 0.2], [3.7, 1.0], [3.42, 2.8], [3.36, 5.0], [3.6, 5.5]], wood, { low: 0.5 }, 22); around(s, 22, 3.44, (i) => s.bar([0, 0.4, 0.5], [0, 5.2, 0.02], 0.2, 0.12, i % 2 ? 0x9c6b45 : 0x7b5032, { low: 0.55, ink: 0.4 }, 5)); s.cyl(3.5, 3.5, 0.2, pale, { at: [0, 5.48, 0] }, 22); s.ring(2.4, 0.06, 0x9c6b45, { at: [0, 5.6, 0], rot: [quarter, 0, 0], ink: 0 });
      around(s, 9, 0, (i) => { if (i) s.horn([[0, 2.2, 3.1], [0.2, 1.1, 3.9], [i % 2 ? 0.5 : -0.4, 0.4, 4.7], [i % 2 ? 0.9 : -0.8, 0.1, 5.3]], 0.66, 0.14, i % 2 ? wood : 0x7b5032, { low: 0.6 }, 8); });
      s.ring(3.5, 0.17, GOLD, { at: [0, 4.5, 0], rot: [quarter, 0, 0] }); s.ring(3.62, 0.15, GOLD, { at: [0, 2.5, 0], rot: [quarter, 0, 0] });
      around(s, 11, 3.58, (i) => { if (i) s.group({ at: [0, 3.5, 0] }, () => { s.cyl(0.84, 0.84, 0.16, i % 2 ? bone : t.main, { rot: [quarter, 0, 0] }, 18); for (const q of [0, quarter]) s.box(0.28, 1.58, 0.19, i % 2 ? t.main : bone, { rot: [0, 0, q + 0.4], ink: 0.3 }); s.ring(0.84, 0.09, GOLD); s.ball(0.23, GOLD, { at: [0, 0, 0.12] }, 8); }); });
      s.group({ at: [0, 0.22, 3.86] }, () => { gate(s, 1.9, 2.6, bone, 0x6b4028, GOLD); both((k) => s.horn([[k * 1.3, 0, 0.2], [k * 1.42, 1.6, 0.3], [k * 1.1, 3.0, 0.3], [k * 0.3, 3.7, 0.4], [k * -0.16, 3.46, 0.5]], 0.24, 0.11, pale, {}, 7)); for (let i = 0; i < 3; i++) s.box(0.1, 0.5, 0.08, t.hot, { at: [-0.5 + i * 0.5, 2.92, 0.28], rot: [0, 0, (i - 1) * -0.5], glow: 0.95, ink: 0 }); });
      skirt(s, 4.1, 2.3, 5.62, 1.3, t.deep, t.main, 26); s.cyl(2.0, 2.14, 0.9, wood, { at: [0, 7.24, 0], low: 0.7 }, 14); around(s, 8, 2.04, () => s.group({ at: [0, 6.96, 0] }, () => window(s, 0.4, 0.56, pale, 0xffe09a))); skirt(s, 2.76, 0.9, 7.66, 1.3, t.deep, t.main, 18);
      around(s, 4, 0, () => { s.horn([[0, 5.86, 3.5], [0, 6.0, 4.6], [0, 6.9, 4.96], [0, 7.5, 4.5]], 0.32, 0.2, wood, {}, 8); s.soft(0.52, 0.48, 0.94, wood, { at: [0, 7.52, 4.76] }, 9); s.soft(0.4, 0.2, 0.7, pale, { at: [0, 7.34, 4.98] }, 8); s.cone(0.12, 0.5, GOLD, { at: [0, 7.84, 4.3], rot: [-0.8, 0, 0] }, 4); both((k) => { s.ball(0.085, 0xffd86b, { at: [k * 0.2, 7.64, 4.92], glow: 0.9, ink: 0 }, 6); s.horn([[k * 0.14, 7.7, 4.6], [k * 0.4, 7.96, 4.4], [k * 0.42, 8.3, 4.44]], 0.07, 0.02, bone, {}, 5); }); }, Math.PI / 4);
      both((k) => s.horn([[k * 0.3, 8.96, 0], [k * 2.0, 9.1, 0], [k * 2.9, 10.3, 0], [k * 2.4, 12.6, 0]], 0.5, 0.05, bone, { low: 0.66 }, 9)); s.cyl(0.66, 0.86, 0.5, GOLD, { at: [0, 9.12, 0] }, 12);
      // young branches with leaves grow from the back
      both((k) => { s.horn([[k * 2.4, 4.6, -2.0], [k * 3.6, 6.4, -2.4], [k * 3.9, 8.0, -2.2]], 0.34, 0.14, wood, {}, 7); for (const [x, y, z, q, hex] of [[3.8, 8.5, -2.2, 1.2, 0x4f9f45], [4.6, 7.7, -1.8, 0.86, 0x6fb84c], [3.1, 8.0, -2.7, 0.9, 0x3f9142], [3.9, 9.2, -2.3, 0.72, 0xa4d558]] as const) s.ball(q, hex, { at: [k * x, y, z], scale: [1, 0.78, 1], low: 0.5 }, 10); });
      around(s, 10, 4.76, (i) => { if (i % 9) { cover(s, 0.6, 0.26, i % 2 ? 0x6fb84c : 0x5aa443, [0, 0.24, 0]); blades(s, r, 7, [1.2, 0, 0.5], [0, 0.26, 0.2], [0x4f9f45, 0xa4d558], 0.5); if (i % 3 === 1) s.group({ at: [0.5, 0.26, 0.2], scale: 1.5 }, () => { s.cyl(0.08, 0.1, 0.4, 0xf6ead0, { at: [0, 0.16, 0], ink: 0.5 }, 6); s.dome(0.27, 0.52, 0xe0443c, { at: [0, 0.32, 0] }, 9); }); } });
      return 11.0;
    },
  },
};

/** Guard posts around the foot of the towers further back in a lane, one kind per island; `h` is their height. */
const POSTS: Record<MobaMapThemeId, (s: Sculpt, t: Team, h: number) => void> = {
  // mooring posts with a ship's lamp
  grandline_classic: (s, t, h) => {
    s.cyl(0.21, 0.27, h, 0x9a673b, { at: [0, h / 2, 0], low: 0.58 }, 9);
    for (const q of [0.26, 0.38, 0.8]) s.ring(0.24, 0.05, 0xf2e6c8, { at: [0, h * q, 0], rot: [quarter, 0, 0], ink: 0.4 });
    s.cyl(0.34, 0.26, 0.12, GOLD, { at: [0, h + 0.05, 0] }, 10); s.cyl(0.2, 0.22, 0.4, t.hot, { at: [0, h + 0.3, 0], glow: 0.85, ink: 0.5 }, 8);
    s.cone(0.36, 0.3, t.main, { at: [0, h + 0.64, 0] }, 8); s.ball(0.07, GOLD, { at: [0, h + 0.82, 0] }, 6);
  },
  // stone lanterns under a tiled hood
  wano_onigashima: (s, t, h) => {
    s.box(0.62, 0.18, 0.62, 0x5c5470, { at: [0, 0.09, 0] }); s.cyl(0.15, 0.2, h - 0.1, 0x7e7492, { at: [0, h / 2, 0], low: 0.6 }, 8); s.box(0.58, 0.12, 0.58, 0x5c5470, { at: [0, h, 0] });
    s.box(0.42, 0.4, 0.42, t.hot, { at: [0, h + 0.26, 0], glow: 0.8, ink: 0.4 }); for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(0.09, 0.42, 0.09, 0x2f2a45, { at: [x * 0.22, h + 0.26, z * 0.22], ink: 0.4 });
    s.cone(0.66, 0.4, t.deep, { at: [0, h + 0.66, 0], rot: [0, Math.PI / 4, 0] }, 4); s.ball(0.09, GOLD, { at: [0, h + 0.9, 0] }, 6);
  },
  // white pillars that carry a shard of ice
  marineford_bay: (s, t, h) => {
    s.cyl(0.36, 0.4, 0.16, 0xccd7e4, { at: [0, 0.08, 0] }, 10); s.cyl(0.2, 0.25, h, 0xeef4fa, { at: [0, h / 2, 0], low: 0.7 }, 10); s.cyl(0.32, 0.24, 0.16, t.main, { at: [0, h + 0.02, 0] }, 10);
    s.cone(0.23, 0.96, 0xd8f4ff, { at: [0, h + 0.56, 0], glow: 0.4, ink: 0.7 }, 6); both((k) => s.cone(0.13, 0.5, 0xa9e2ff, { at: [k * 0.17, h + 0.3, 0.06], rot: [0, 0, -k * 0.42], glow: 0.35, ink: 0.6 }, 5));
  },
  // columns with a bowl of fire
  dressrosa_colosseum: (s, t, h) => {
    s.box(0.58, 0.18, 0.58, 0xe8cb98, { at: [0, 0.09, 0] }); s.cyl(0.18, 0.21, h, 0xfff4da, { at: [0, h / 2, 0], low: 0.7 }, 10); s.ring(0.2, 0.05, t.main, { at: [0, h * 0.7, 0], rot: [quarter, 0, 0], ink: 0.5 });
    s.lathe([[0.12, h], [0.36, h + 0.14], [0.46, h + 0.34], [0.4, h + 0.36]], GOLD, { low: 0.6 }, 12);
    s.cone(0.3, 0.62, 0xff9130, { at: [0, h + 0.62, 0], glow: 0.92, ink: 0 }, 7); s.cone(0.17, 0.46, 0xffe28a, { at: [0.03, h + 0.52, 0.06], glow: 1, ink: 0 }, 6);
  },
  // pylons that hold a ring of light
  egghead_future: (s, t, h) => {
    s.cyl(0.3, 0.42, 0.18, 0xb4c0e0, { at: [0, 0.09, 0] }, 12); s.lathe([[0.26, 0.16], [0.13, h * 0.42], [0.17, h], [0.05, h + 0.12]], 0xf4f6ff, { low: 0.72 }, 12);
    s.box(0.05, h * 0.7, 0.05, t.hot, { at: [0, h * 0.52, 0.17], glow: 0.95, ink: 0 }); s.ball(0.2, t.hot, { at: [0, h + 0.42, 0], glow: 0.9, ink: 0.5 }, 10); s.ring(0.38, 0.045, 0xffffff, { at: [0, h + 0.42, 0], rot: [quarter - 0.35, 0, 0.2], glow: 0.7, ink: 0.4 });
  },
  // standing stones with a burning rune
  elbaf_yggdrasil: (s, t, h) => {
    s.box(0.62, h, 0.4, 0x8d8a7c, { at: [0, h / 2, 0], rot: [0, 0, 0.03], low: 0.56 }); s.cone(0.4, 0.42, 0x9d9988, { at: [0, h + 0.18, 0], rot: [0, Math.PI / 4, 0.03], scale: [1.08, 1, 0.72] }, 4);
    s.box(0.08, h * 0.52, 0.06, t.hot, { at: [0, h * 0.58, 0.21], glow: 0.95, ink: 0 }); both((k) => s.box(0.07, h * 0.24, 0.06, t.hot, { at: [k * 0.1, h * 0.66, 0.21], rot: [0, 0, -k * 0.75], glow: 0.95, ink: 0 }));
    cover(s, 0.26, 0.14, 0x6fb84c, [0.1, h * 0.96, 0.06]); cover(s, 0.4, 0.16, 0x5aa443, [-0.1, 0.06, 0.16]);
  },
};
/** Flag on a pole that leans outwards; the cloth flies away from the wall, so it shows from the front on both sides. */
const pennant = (s: Sculpt, t: Team, h: number) => {
  s.bar([0, 0, 0], [0, h, 0.4], 0.07, 0.05, GOLD); s.ball(0.12, GOLD, { at: [0, h + 0.06, 0.42] }, 7);
  s.group({ at: [0, h - 0.1, 0.4], rot: [0, -quarter, 0] }, () => {
    s.plate([[0, 0], [1.24, -0.16], [0.92, -0.58], [1.3, -1.02], [0, -1.22]], 0.06, t.main, { low: 0.7 });
    s.plate([[0, 0], [1.24, -0.16], [1.21, -0.27], [0, -0.13]], 0.09, GOLD, { ink: 0 });
  });
};

/** What a tower wears on top of its island's style: the closer to home, the grander. */
const RANKS: Record<MobaTowerClass, { size: number; gem: number; posts: number; high: number }> = {
  outer: { size: 1, gem: 0.6, posts: 0, high: 0 },
  inner: { size: 1.05, gem: 0.68, posts: 4, high: 1.25 },
  base: { size: 1.14, gem: 0.8, posts: 6, high: 1.7 },
  nexus: { size: 1, gem: 1.12, posts: 0, high: 0 },
};

const cache = new Map<string, TowerDesign>();
export function towerDesign(theme: MobaMapThemeId, team: 1 | 2, kind: MobaTowerClass): TowerDesign {
  const key = `${theme}${team}${kind}`;
  let d = cache.get(key);
  if (!d) {
    const id = S[theme] ? theme : 'grandline_classic', style = S[id], t = TEAMS[team - 1], main = kind === 'nexus', rank = RANKS[kind], metal = style.ring ?? GOLD;
    let eye = 0;
    const body = design((s) => {
      s.group({ scale: rank.size }, () => { eye = (main ? style.keep : style.tower)(s, t, team - 1) * rank.size; });
      if (!rank.posts) return;
      around(s, rank.posts, 3.02, (i) => {
        POSTS[id](s, t, rank.high);
        if (kind === 'base' && i % 3 === 1) s.group({ at: [0, 0, -0.5] }, () => pennant(s, t, 3.8));
      }, Math.PI / rank.posts);
      // a crown opens around the crystal
      const n = kind === 'base' ? 8 : 6, r = kind === 'base' ? 1.42 : 1.2, high = kind === 'base' ? 0.86 : 0.46, y = eye - rank.gem * 2.1;
      s.ring(r, 0.075, metal, { at: [0, y, 0], rot: [quarter, 0, 0] });
      around(s, n, 0, () => { s.horn([[0, y - 0.05, r], [0, y + high * 0.5, r * 1.16], [0, y + high, r * 1.05]], 0.1, 0.02, metal, { ink: 0.7 }, 5); if (kind === 'base') s.ball(0.09, t.hot, { at: [0, y + 0.02, r * 1.07], glow: 0.9, ink: 0.4 }, 6); });
    });
    const wide = main ? 1.72 : 1.04 * rank.size;
    cache.set(key, (d = { body, eye, gem: crystal(t, rank.gem, metal), rubble: ruin(team * 7 + (main ? 3 : 0), wide, style.tones, style.core, t) }));
  }
  return d;
}
