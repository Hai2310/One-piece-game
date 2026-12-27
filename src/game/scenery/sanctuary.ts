import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt, V3 } from '../minions/kit';
import { harbor } from './harbor';
import { beam, garland, hang, wheel } from './landmarks';
import { seeded } from './noise';
import { anchor, blades, blossoms, cover, lampion, pick, stone, sunflower } from './props';
import { design, StampField, type Design, type SceneryMaterials } from './stamp';
import { around, drape, star, TEAMS, type Team } from './towers';

/** The shrine behind a spawn pool, one per island. It looks towards +z and stands on the side away from the camera. */
interface Shrine { draw: (s: Sculpt, t: Team) => void; /** Height of the crystal that floats above it. */ crest: number }

const quarter = Math.PI / 2, GOLD = 0xe9ba4c;
const both = (draw: (side: number) => void) => { draw(-1); draw(1); };
const plinth = (s: Sculpt, half: number, foot: number, top: number) => { s.box(half * 2 + 0.7, 0.28, 3.1, foot, { at: [0, 0.2, 0] }); s.box(half * 2, 0.26, 2.4, top, { at: [0, 0.44, -0.06] }); };
const coins = (s: Sculpt, at: V3, seed: number) => { const r = seeded(seed); for (let i = 0; i < 9; i++) s.cyl(0.13, 0.13, 0.05, i % 3 ? 0xffd257 : 0xffe99a, { at: [at[0] + (r() - 0.5) * 0.8, at[1] + r() * 0.12, at[2] + (r() - 0.5) * 0.42], rot: [r(), 0, r()], ink: 0.4 }, 8); };

const SHRINES: Record<MobaMapThemeId, Shrine> = {
  // the helm of a great ship between two masts
  grandline_classic: {
    crest: 7.2,
    draw: (s, t) => {
      const wood = 0x9a673b, dark = 0x6f4526, white = 0xfff6e2, rope = 0xe9d09a;
      plinth(s, 4.9, 0x7e8b99, 0xb0bbc5);
      both((k) => s.group({ at: [k * 3.75, 0.5, -0.3], rot: [0, 0, -k * 0.025] }, () => {
        s.cyl(0.5, 0.62, 0.5, 0x8794a2, { at: [0, 0.2, 0] }, 10); s.cyl(0.16, 0.25, 7.0, wood, { at: [0, 3.7, 0], low: 0.6 }, 9); for (const y of [1.25, 1.42, 1.59]) s.ring(0.25, 0.07, rope, { at: [0, y, 0], rot: [quarter, 0, 0], ink: 0.5 });
        s.bar([-1.35, 5.7, 0.2], [1.35, 5.7, 0.2], 0.09, 0.09, dark); s.soft(2.35, 2.1, 0.62, white, { at: [0, 4.6, 0.4], low: 0.78 }, 11); s.soft(2.4, 0.5, 0.68, t.main, { at: [0, 4.28, 0.42], low: 0.8, ink: 0.5 }, 11); s.bar([-1.1, 3.62, 0.24], [1.1, 3.62, 0.24], 0.06, 0.06, dark);
        s.cyl(0.56, 0.42, 0.42, wood, { at: [0, 6.5, 0] }, 10); s.ring(0.56, 0.05, GOLD, { at: [0, 6.72, 0], rot: [quarter, 0, 0], ink: 0.5 }); s.ball(0.14, GOLD, { at: [0, 7.3, 0] }, 8); s.plate([[0, 0.28], [1.2, 0.02], [0, -0.28]], 0.05, t.main, { at: [0.08, 6.98, 0], rot: [0, -0.35, 0.05] });
      }));
      s.box(1.5, 0.5, 1.1, dark, { at: [0, 0.76, 0.2] }); both((k) => s.bar([k * 0.52, 0.9, 0.2], [k * 0.2, 3.0, 0.12], 0.2, 0.15, wood)); s.group({ at: [0, 3.35, 0.36], scale: 1.62 }, () => wheel(s, 1, 0xb07a45, GOLD));
      s.group({ at: [0, 3.35, 0.68] }, () => { s.cyl(0.56, 0.56, 0.12, t.main, { rot: [quarter, 0, 0] }, 16); s.ring(0.56, 0.07, GOLD); s.group({ scale: 0.86, at: [0, 0, 0.1] }, () => anchor(s, 0xfff6e2)); });
      const a: V3 = [-3.5, 6.2, 0.5], b: V3 = [3.5, 6.2, 0.5]; garland(s, a, b, 0.5, rope, 0.035); for (let i = 1; i < 6; i++) lampion(s, hang(a, b, 0.55, i / 6), 0.17, 0xffcf7a);
      // what the crew left on the steps
      s.group({ at: [2.05, 0.56, 1.0], rot: [0, -0.5, 0] }, () => { s.box(0.98, 0.48, 0.62, wood, { at: [0, 0.24, 0] }); s.cyl(0.32, 0.32, 0.98, dark, { at: [0, 0.6, -0.26], rot: [0.9, 0, quarter] }, 10); both((k) => s.box(0.09, 0.52, 0.66, GOLD, { at: [k * 0.36, 0.25, 0], ink: 0.5 })); }); coins(s, [2.02, 1.08, 1.08], 31);
      s.group({ at: [-2.15, 0.56, 0.95] }, () => { s.cyl(0.34, 0.34, 0.8, wood, { at: [0, 0.4, 0], low: 0.6 }, 10); for (const y of [0.16, 0.64]) s.ring(0.35, 0.04, 0x4a5563, { at: [0, y, 0], rot: [quarter, 0, 0], ink: 0.5 }); s.ring(0.4, 0.09, rope, { at: [0.72, 0.08, 0.12], rot: [quarter, 0, 0] }); s.ring(0.34, 0.09, 0xd9bc82, { at: [0.72, 0.22, 0.12], rot: [quarter, 0, 0] }); });
      const r = seeded(41); both((k) => { cover(s, 0.6, 0.24, 0x67b84a, [k * 4.8, 0.56, 0.6]); blades(s, r, 9, [1.4, 0, 0.8], [k * 4.8, 0.5, 0.8], [0x4fa845, 0x8fd65a], 0.6); });
    },
  },

  // a vermilion gate under two cherry trees
  wano_onigashima: {
    crest: 8.3,
    draw: (s, t) => {
      const red = 0xd23a40, ink = 0x2f2a45, rope = 0xead9b0;
      plinth(s, 5.0, 0x574e67, 0x7e7492);
      both((k) => {
        s.group({ at: [k * 3.05, 0.5, 0], rot: [0, 0, k * 0.03] }, () => { s.cyl(0.62, 0.72, 0.5, 0x6d6480, { at: [0, 0.2, 0] }, 12); s.cyl(0.47, 0.5, 0.66, ink, { at: [0, 0.72, 0] }, 12); s.cyl(0.35, 0.44, 4.9, red, { at: [0, 3.3, 0], low: 0.68 }, 12); s.cyl(0.5, 0.42, 0.22, GOLD, { at: [0, 1.12, 0] }, 12); });
        s.box(0.3, 0.7, 0.7, red, { at: [k * 1.5, 5.62, 0] }); lampion(s, [k * 1.95, 4.35, 0.1], 0.36, 0xffa94d); s.bar([k * 1.95, 4.7, 0.1], [k * 1.95, 5.0, 0.1], 0.03, 0.03, ink, { ink: 0 }, 4);
        // cherry tree
        s.horn([[k * 4.75, 0.5, -0.5], [k * 4.95, 1.9, -0.6], [k * 4.6, 3.2, -0.5], [k * 5.0, 4.3, -0.4]], 0.32, 0.12, 0x5a3a3f, { low: 0.6 }, 7); s.horn([[k * 4.7, 2.9, -0.5], [k * 5.5, 3.6, -0.2], [k * 5.9, 4.2, 0]], 0.15, 0.06, 0x5a3a3f, {}, 6);
        ([[4.9, 4.7, -0.4, 2.3], [5.85, 4.3, 0.1, 1.55], [4.05, 4.15, -0.5, 1.4], [5.2, 5.5, -0.5, 1.5]] as const).forEach(([x, y, z, w], i) => s.soft(w, w * 0.72, w * 0.86, [0xffb3d1, 0xffc9de, 0xff9fc6, 0xffd9e8][i], { at: [k * x, y, z], low: 0.74 }, 9));
        s.group({ at: [k * 1.75, 0.5, 1.0] }, () => { s.cyl(0.2, 0.3, 0.7, 0x8c82a0, { at: [0, 0.32, 0] }, 7); s.box(0.52, 0.42, 0.52, 0x7e7492, { at: [0, 0.86, 0] }); s.box(0.3, 0.26, 0.54, 0xffb45a, { at: [0, 0.86, 0.01], glow: 0.85, ink: 0 }); s.cone(0.56, 0.36, 0x6d6480, { at: [0, 1.24, 0], rot: [0, Math.PI / 4, 0] }, 4); });
      });
      s.box(7.6, 0.42, 0.44, red, { at: [0, 5.12, 0] }); beam(s, 4.35, 6.12, 0.5, 0.48, 0.74, red); beam(s, 4.75, 6.48, 0.6, 0.26, 1.04, ink); beam(s, 4.45, 6.66, 0.58, 0.14, 0.78, 0x5c5b80);
      s.group({ at: [0, 5.62, 0.28] }, () => { s.box(1.1, 0.98, 0.18, ink); s.box(0.92, 0.8, 0.22, GOLD); s.cyl(0.3, 0.3, 0.28, t.main, { rot: [quarter, 0, 0] }, 12); s.group({ at: [0, 0, 0.17] }, () => star(s, 0.22, 0xfff2e6, 5)); });
      const a: V3 = [-2.75, 4.85, 0.42], b: V3 = [2.75, 4.85, 0.42]; garland(s, a, b, 0.55, rope, 0.15);
      for (let i = 1; i < 6; i++) { const [x, y] = hang(a, b, 0.55, i / 6); if (i % 2) for (let q = 0; q < 3; q++) s.box(0.2, 0.2, 0.03, 0xffffff, { at: [x + (q % 2 ? 0.09 : -0.05), y - 0.16 - q * 0.17, 0.46], ink: 0.4 }); else s.cone(0.14, 0.44, rope, { at: [x, y - 0.34, 0.44], ink: 0.5 }, 7); }
      both((k) => s.group({ at: [k * 3.05, 4.0, 0.5], scale: 0.9 }, () => drape(s, 0.86, 1.9, t, () => { s.cyl(0.24, 0.24, 0.06, t.main, { rot: [quarter, 0, 0], ink: 0 }, 12); star(s, 0.2, 0xfff2e6, 5); })));
      blossoms(s, seeded(51), 26, [11, 0.04, 2.6], [0, 0.6, 0.4], [0xffc4dc, 0xff9cc4, 0xffe2ee], 0.12);
    },
  },

  // a marble arch in front of a frozen wave
  marineford_bay: {
    crest: 7.6,
    draw: (s, t) => {
      const white = 0xeef3f9, shade = 0xccd7e4, ice = 0xa6e4ff;
      plinth(s, 4.9, 0x9fb0c6, 0xdfe7f0);
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.08, k = 1 - Math.abs(i - 4) * 0.12; s.horn([[x, 0.4, -0.9], [x * 1.08, 2.8 * k, -1.5], [x * 1.02, 5.2 * k, -1.0], [x * 0.92, 6.1 * k, 0.1]], 0.66 * k + 0.1, 0.05, i % 2 ? ice : 0xc9efff, { glow: 0.22, low: 0.7 }, 6); }
      both((k) => {
        s.box(1.34, 0.44, 1.3, shade, { at: [k * 2.65, 0.76, 0.2] }); s.box(1.02, 3.3, 1.0, white, { at: [k * 2.65, 2.6, 0.2], low: 0.72 }); s.box(1.26, 0.3, 1.22, shade, { at: [k * 2.65, 4.34, 0.2] }); s.box(1.1, 0.16, 1.08, t.main, { at: [k * 2.65, 4.06, 0.2], ink: 0.6 });
        s.group({ at: [k * 2.65, 3.75, 0.74] }, () => drape(s, 0.8, 2.1, t, () => { s.group({ scale: 0.72, at: [0, -0.06, 0] }, () => anchor(s, t.deep)); }));
        s.group({ at: [k * 4.35, 0.5, 0.35] }, () => { for (let i = 0; i < 4; i++) { const a = i * 1.7, h = [2.6, 1.5, 1.2, 0.9][i], d = i ? 0.42 : 0; s.cone(0.4 - i * 0.05, h, i % 2 ? ice : 0xdff6ff, { at: [Math.cos(a) * d, h / 2, Math.sin(a) * d], rot: [Math.sin(a) * 0.22 * d, 0, -Math.cos(a) * 0.5 * d], glow: 0.28 }, 5); } s.soft(1.9, 0.34, 1.5, 0xffffff, { at: [0, 0.08, 0], low: 0.86, ink: 0.4 }, 8); });
      });
      s.ring(2.62, 0.44, white, { at: [0, 4.3, 0.2] }, Math.PI); s.ring(2.62, 0.13, GOLD, { at: [0, 4.3, 0.62], ink: 0.5 }, Math.PI); s.ring(2.1, 0.08, t.main, { at: [0, 4.3, 0.5], ink: 0.4 }, Math.PI);
      s.group({ at: [0, 6.75, 0.55], scale: 1.05 }, () => { s.cyl(0.92, 0.92, 0.2, t.main, { rot: [quarter, 0, 0] }, 18); s.ring(0.92, 0.1, GOLD, { at: [0, 0, 0.06] }); s.group({ scale: 1.28, at: [0, 0.02, 0.16] }, () => anchor(s, 0xffffff)); });
      for (let i = 0; i < 9; i++) { const a = 0.3 + (i / 8) * (Math.PI - 0.6), h = 0.35 + ((i * 7) % 5) * 0.12; s.cone(0.08, h, 0xdff6ff, { at: [Math.cos(a) * 2.2, 4.3 + Math.sin(a) * 2.2 - h / 2, 0.3], rot: [Math.PI, 0, 0], glow: 0.25, ink: 0.4 }, 5); }
      s.soft(3.4, 0.32, 1.0, 0xffffff, { at: [0, 6.98, 0.0], low: 0.88, ink: 0.4 }, 9); both((k) => { s.soft(1.5, 0.28, 1.3, 0xffffff, { at: [k * 2.7, 4.6, 0.1], low: 0.88, ink: 0.4 }, 8); s.soft(2.0, 0.36, 1.2, 0xffffff, { at: [k * 1.5, 0.66, 0.9], low: 0.86, ink: 0.4 }, 8); });
    },
  },

  // three arches of an arena, crowned by the sun
  dressrosa_colosseum: {
    crest: 7.9,
    draw: (s, t) => {
      const marble = 0xfff1d6, warm = 0xecd2a2, tile = 0xd4633f, lit = 0xe98358;
      plinth(s, 4.9, 0xb58d5c, 0xf0dcb4);
      for (let i = 0; i < 4; i++) { const x = -4.05 + i * 2.7; s.box(0.86, 0.3, 0.86, warm, { at: [x, 0.7, 0] }); s.cyl(0.29, 0.36, 3.0, marble, { at: [x, 2.3, 0], low: 0.74 }, 12); for (let q = 0; q < 6; q++) { const a = (q / 6) * Math.PI * 2; s.bar([x + Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35], [x + Math.cos(a) * 0.29, 3.7, Math.sin(a) * 0.29], 0.035, 0.03, warm, { ink: 0 }, 4); } s.box(0.92, 0.28, 0.92, marble, { at: [x, 3.94, 0] }); }
      for (let i = 0; i < 3; i++) { const x = -2.7 + i * 2.7; s.ring(1.16, 0.2, marble, { at: [x, 4.06, 0] }, Math.PI); s.ring(1.0, 0.07, GOLD, { at: [x, 4.06, 0.2], ink: 0.4 }, Math.PI); if (i !== 1) s.group({ at: [x, 3.75, -0.2] }, () => drape(s, 1.5, 2.5, t, () => { star(s, 0.42, 0xffc93d, 9); s.cyl(0.18, 0.18, 0.08, 0x8a4b22, { rot: [quarter, 0, 0], ink: 0.4 }, 10); })); }
      s.box(9.3, 0.72, 1.1, marble, { at: [0, 5.35, 0], low: 0.8 }); s.box(9.6, 0.2, 1.34, warm, { at: [0, 5.76, 0] }); s.box(9.32, 0.12, 1.14, t.main, { at: [0, 5.2, 0], ink: 0.4 });
      both((z) => s.box(9.7, 0.12, 0.95, tile, { at: [0, 6.06, z * 0.4], rot: [z * 0.55, 0, 0], low: 0.76 })); for (let i = 0; i < 17; i++) both((z) => s.bar([-4.7 + i * 0.587, 5.86, z * 0.82], [-4.7 + i * 0.587, 6.36, z * 0.04], 0.1, 0.09, i % 2 ? lit : tile, { ink: 0.3 }, 5)); s.bar([-4.85, 6.4, 0], [4.85, 6.4, 0], 0.13, 0.13, lit);
      // sun crown over the middle arch
      s.group({ at: [0, 5.95, 0.72], scale: 1.12 }, () => { star(s, 1.35, GOLD, 14, 0.72); s.cyl(0.82, 0.82, 0.18, 0xffd76a, { rot: [quarter, 0, 0], at: [0, 0, 0.06] }, 18); s.ring(0.82, 0.09, GOLD, { at: [0, 0, 0.14] }); s.cyl(0.52, 0.52, 0.14, t.main, { rot: [quarter, 0, 0], at: [0, 0, 0.14] }, 14); s.group({ at: [0, 0, 0.24] }, () => star(s, 0.36, 0xfff4da, 8)); });
      const r = seeded(61); both((k) => { s.cyl(0.44, 0.3, 0.6, 0xc96f45, { at: [k * 4.75, 0.86, 1.0] }, 10); s.ring(0.44, 0.06, 0xe98358, { at: [k * 4.75, 1.16, 1.0], rot: [quarter, 0, 0] }); for (let i = 0; i < 4; i++) sunflower(s, k * 4.75 + (r() - 0.5) * 0.6, 1.1, 1.0 + (r() - 0.5) * 0.5, 0.7 + r() * 0.5, 0.27); });
      blossoms(s, seeded(62), 22, [9, 0.04, 2.2], [0, 0.6, 0.5], [0xffc93d, 0xff7d5a, 0xffffff], 0.11);
    },
  },

  // a ring that bends space, held by three clamps
  egghead_future: {
    crest: 7.6,
    draw: (s, t) => {
      const shell = 0xf3f6fb, grey = 0xb9c4d6, navy = 0x3a4a7c, cyan = 0x7df0ff;
      plinth(s, 4.7, navy, 0xd9e1ee); s.box(9.1, 0.07, 0.1, t.hot, { at: [0, 0.6, 1.16], glow: 0.9, ink: 0 });
      s.group({ at: [0, 3.55, 0] }, () => {
        s.ring(2.72, 0.36, shell, { low: 0.78 }); s.ring(2.72, 0.13, t.hot, { at: [0, 0, 0.34], glow: 0.9, ink: 0 }); s.ring(2.3, 0.1, navy, { at: [0, 0, 0.12] });
        s.cyl(2.3, 2.3, 0.05, t.deep, { rot: [quarter, 0, 0], glow: 0.35, ink: 0 }, 28); for (const [r, hex, z] of [[1.8, t.main, 0.05], [1.25, t.hot, 0.08], [0.72, t.pale, 0.11], [0.3, 0xffffff, 0.14]] as const) s.cyl(r, r, 0.04, hex, { at: [0, 0, z], rot: [quarter, 0, 0], glow: 0.62, ink: 0 }, 24);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.horn([[Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.17], [Math.cos(a + 0.5) * 1.2, Math.sin(a + 0.5) * 1.2, 0.15], [Math.cos(a + 1.1) * 2.0, Math.sin(a + 1.1) * 2.0, 0.12]], 0.11, 0.02, 0xffffff, { glow: 0.95, ink: 0 }, 5); }
        for (const a of [quarter, quarter + 2.1, quarter - 2.1]) s.group({ rot: [0, 0, a] }, () => { s.box(1.0, 1.1, 1.0, grey, { at: [2.95, 0, 0], low: 0.76 }); s.box(0.5, 0.72, 1.1, navy, { at: [3.05, 0, 0], ink: 0.6 }); s.box(0.16, 0.42, 1.14, cyan, { at: [3.05, 0, 0], glow: 0.9, ink: 0 }); });
      });
      both((k) => {
        s.horn([[k * 1.9, 0.5, 0.1], [k * 3.3, 1.0, 0.1], [k * 3.1, 2.2, 0.05]], 0.36, 0.26, grey, {}, 8);
        s.cyl(0.42, 0.56, 3.6, shell, { at: [k * 4.35, 2.3, -0.2], low: 0.72 }, 10); s.cyl(0.6, 0.6, 0.2, navy, { at: [k * 4.35, 1.2, -0.2] }, 10); for (const y of [2.0, 2.6, 3.2]) s.ring(0.5, 0.06, t.hot, { at: [k * 4.35, y, -0.2], rot: [quarter, 0, 0], glow: 0.9, ink: 0 }); s.dome(0.5, 0.5, t.main, { at: [k * 4.35, 4.1, -0.2] }); s.ball(0.17, cyan, { at: [k * 4.35, 4.75, -0.2], glow: 0.9 }, 8); s.bar([k * 4.35, 4.5, -0.2], [k * 4.35, 4.7, -0.2], 0.05, 0.05, grey, {}, 5);
        s.horn([[k * 4.0, 0.9, 0.3], [k * 3.2, 0.62, 0.9], [k * 2.3, 0.7, 0.7]], 0.11, 0.11, navy, { ink: 0.6 }, 6); s.horn([[k * 4.6, 0.8, 0.3], [k * 3.6, 0.58, 1.1], [k * 2.4, 0.62, 0.9]], 0.08, 0.08, t.main, { ink: 0.5 }, 6);
      });
      s.group({ at: [0, 0.56, 1.1], rot: [-0.35, 0, 0] }, () => { s.box(1.7, 0.5, 0.6, shell, { at: [0, 0.3, 0] }); s.box(1.4, 0.05, 0.42, 0x1e2a4a, { at: [0, 0.57, 0], ink: 0 }); for (let i = 0; i < 6; i++) s.box(0.12, 0.06, 0.1 + ((i * 5) % 4) * 0.07, i % 2 ? cyan : t.hot, { at: [-0.5 + i * 0.2, 0.6, 0], glow: 0.9, ink: 0 }); });
    },
  },

  // giants' stones in the arms of the world tree
  elbaf_yggdrasil: {
    crest: 8.0,
    draw: (s, t) => {
      const greys = [0x8f9a8c, 0xa3ad9d, 0x7d897c], bark = 0x7a5030, leaf = [0x55b04a, 0x6fca55, 0x3f9646];
      const r = seeded(71); plinth(s, 4.8, 0x6d776b, 0x98a292);
      both((k) => {
        s.group({ at: [k * 2.5, 0.5, 0], rot: [0, k * 0.12, -k * 0.05] }, () => { s.cyl(0.78, 1.1, 4.5, greys[k > 0 ? 0 : 1], { at: [0, 2.2, 0], low: 0.62 }, 6); s.group({ at: [0, 2.5, 0.92], rot: [-0.07, 0, 0] }, () => { s.cyl(0.74, 0.74, 0.14, t.main, { rot: [quarter, 0, 0] }, 16); s.ring(0.74, 0.09, GOLD, { at: [0, 0, 0.05] }); for (let i = 0; i < 4; i++) s.box(1.3, 0.13, 0.05, 0xfff2d8, { at: [0, 0, 0.1], rot: [0, 0, (i / 4) * Math.PI], ink: 0.3 }); s.dome(0.24, 0.5, GOLD, { at: [0, 0, 0.1], rot: [quarter, 0, 0] }, 10); }); for (const [x, y, a] of [[-0.18, 0.95, 0.5], [0.16, 0.95, -0.5], [0, 1.25, 0]]) s.box(0.07, 0.5, 0.05, 0x9dffb0, { at: [x, y, 1.02], rot: [0, 0, a], glow: 0.9, ink: 0 }); });
        // roots climb the stones and carry the crown
        s.horn([[k * 5.2, 0.4, 0.6], [k * 4.3, 1.5, 0.2], [k * 3.7, 3.4, -0.3], [k * 3.0, 5.4, -0.2], [k * 1.4, 6.3, 0.1]], 0.46, 0.2, bark, { low: 0.6 }, 8); s.horn([[k * 4.6, 0.4, -0.9], [k * 3.8, 2.4, -1.0], [k * 2.4, 4.6, -0.8], [k * 0.5, 6.1, -0.4]], 0.36, 0.16, 0x8d6038, { low: 0.62 }, 7); s.horn([[k * 3.1, 5.3, -0.1], [k * 4.0, 5.9, 0.1], [k * 4.6, 6.6, 0.1]], 0.17, 0.07, bark, {}, 6);
        ([[4.5, 6.8, 0.1, 1.9], [3.3, 6.75, -0.4, 1.7], [5.0, 6.0, 0.3, 1.2], [2.0, 6.95, -0.3, 1.5]] as const).forEach(([x, y, z, w], i) => s.soft(w, w * 0.66, w * 0.84, leaf[i % 3], { at: [k * x, y, z], low: 0.7 }, 9));
        stone(s, r, 0.55, 0.6, 0x7d897c, [k * 4.4, 0.5, 1.0]); cover(s, 0.4, 0.14, 0x6fb84a, [k * 4.4, 1.02, 1.0]);
        for (let i = 0; i < 3; i++) { const x = k * (1.3 + i * 0.4), h = 0.34 + (i % 2) * 0.2; s.cyl(0.07, 0.09, h, 0xfff2dc, { at: [x, 0.56 + h / 2, 1.0 - i * 0.1] }, 6); s.dome(0.24, 0.5, 0xe2434c, { at: [x, 0.52 + h, 1.0 - i * 0.1] }, 9); }
      });
      s.group({ at: [0, 5.35, 0], rot: [0, 0, 0.02] }, () => { s.soft(7.4, 1.15, 1.7, greys[1], { low: 0.68 }, 12); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.9; s.box(0.09, 0.56, 0.05, 0x9dffb0, { at: [x, -0.02, 0.86], glow: 0.9, ink: 0 }); s.box(0.08, 0.3, 0.05, 0x9dffb0, { at: [x + 0.11, i % 2 ? 0.14 : -0.12, 0.86], rot: [0, 0, i % 2 ? 0.8 : -0.8], glow: 0.9, ink: 0 }); } }); cover(s, 1.5, 0.3, 0x6fb84a, [0.5, 5.95, 0]);
      both((k) => s.horn([[k * 0.25, 6.0, 0.4], [k * 1.0, 6.2, 0.5], [k * 1.55, 6.9, 0.45], [k * 1.35, 7.7, 0.4]], 0.24, 0.04, 0xf0e2c2, {}, 7)); s.group({ at: [0, 6.1, 0.55] }, () => { s.cyl(0.42, 0.42, 0.2, GOLD, { rot: [quarter, 0, 0] }, 12); s.cyl(0.24, 0.24, 0.26, t.hot, { rot: [quarter, 0, 0], glow: 0.6 }, 8); });
      blades(s, r, 26, [9, 0, 1.6], [0, 0.55, 0.9], [0x4fa845, 0x8fd65a, 0x3c8c3d], 0.5); blossoms(s, r, 14, [9, 0.05, 1.8], [0, 0.66, 0.8], [0xffffff, 0xffe27a], 0.1);
    },
  },
};

const STONES: Record<MobaMapThemeId, readonly number[]> = {
  grandline_classic: [0x9aa7b4, 0xb0bbc5, 0x8794a2], wano_onigashima: [0x6d6480, 0x7e7492, 0x5c5470], marineford_bay: [0xdfe7f0, 0xccd7e4, 0xeef4fa],
  dressrosa_colosseum: [0xf0dcb4, 0xe3c795, 0xfff1d6], egghead_future: [0xd9e1ee, 0xb9c4d6, 0xf3f6fb], elbaf_yggdrasil: [0x8f9a8c, 0xa3ad9d, 0x7d897c],
};
/** Flagstones around the pool; every fourth one carries an inlay in the team's colour. */
const paving = (theme: MobaMapThemeId, team: 1 | 2) => design((s) => {
  const r = seeded(91), tones = STONES[theme] ?? STONES.grandline_classic, t = TEAMS[team - 1];
  around(s, 32, 11.12, (i) => {
    s.box(2.06, 0.14, 1.46, pick(r, tones), { at: [0, 0.185 + r() * 0.02, 0], rot: [0, (r() - 0.5) * 0.02, 0], low: 0.8, ink: 0.7 });
    if (i % 4 === 0) { s.box(0.86, 0.05, 0.86, GOLD, { at: [0, 0.262, 0], rot: [0, Math.PI / 4, 0], ink: 0.4 }); s.box(0.6, 0.05, 0.6, t.main, { at: [0, 0.282, 0], rot: [0, Math.PI / 4, 0], glow: 0.35, ink: 0 }); }
  });
});

/** Angles, from the shrine, at which small fire bowls stand: the ways to the lanes stay open, and nothing tall is in front. */
const BOWLS = [0.86, -0.86, 2.15, -2.15, 2.7, -2.7];
const made = new Map<string, Design>();

/** Shrine and fire bowls around a spawn pool, turned so that the shrine is behind it as the camera sees it. */
export function sanctuary(theme: MobaMapThemeId, team: 1 | 2, materials: SceneryMaterials) {
  const shrine = SHRINES[theme] ?? SHRINES.grandline_classic, key = `${theme}${team}`;
  let piece = made.get(key);
  if (!piece) made.set(key, piece = design((s) => shrine.draw(s, TEAMS[team - 1])));
  const field = new StampField(80), side = team === 1 ? Math.PI / 4 : -Math.PI / 4, bowl = harbor(theme).brazier[team - 1];
  const at = (a: number, r: number): [number, number] => [-Math.sin(side + a) * r, -Math.cos(side + a) * r];
  const [x, z] = at(0, 10.6), middle = 40; // all of it in one cell of the field: two draw calls
  field.put(piece, x + middle, 0, z + middle, side);
  field.put(paving(theme, team), middle, 0, middle);
  for (const a of BOWLS) { const [bx, bz] = at(a, 11.5); field.put(bowl, bx + middle, 0.1, bz + middle, 0, 0.62); }
  const meshes = field.bake(materials, 'Sanctuary');
  for (const mesh of meshes) { mesh.position.set(-middle, 0, -middle); mesh.updateMatrix(); }
  return { meshes, crest: { x, y: shrine.crest, z, yaw: side } };
}
