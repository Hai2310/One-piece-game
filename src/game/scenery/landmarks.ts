import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt, V3 } from '../minions/kit';
import { seeded } from './noise';
import { anchor, blades, blossoms, cover, lampion, pick, stone, sunflower } from './props';
import { design, type Design } from './stamp';

/** Half the distance between the posts of a gate over a lane. */
const POST = 6.4;
const quarter = Math.PI / 2;

export interface Landmarks {
  /** Straddles a lane: posts at x = ±6.4, nothing hangs lower than 4.6. */
  gate?: Design;
  /** Free-standing arch with posts at x = ±1.6. */
  arch?: Design;
  /** Standing stones or carved posts, footprint 1.6 × 1.0. */
  stones?: Design[];
  /** Crystal group, 1 high and 1 in radius; the builder stretches it. */
  spire?: Design[];
  lantern: Design;
  /** Pole with a flag; 0 = blue team's colours, 1 = red team's, 2 = neutral. */
  banner: Design[];
}

const mirrored = (draw: (side: number) => void) => { draw(-1); draw(1); };
/** Long curved beam: a plate cut along a curve, thickest in the middle. */
export const beam = (s: Sculpt, half: number, y: number, lift: number, thick: number, deep: number, hex: number, low = 0.8) => {
  const top: Array<[number, number]> = [], foot: Array<[number, number]> = [];
  for (let i = 0; i <= 12; i++) { const t = i / 6 - 1, rise = lift * Math.abs(t) ** 2.6; top.push([t * half, rise + thick / 2]); foot.push([t * half * 0.985, rise - thick / 2]); }
  s.plate([...foot, ...top.reverse()], deep, hex, { at: [0, y, 0], low });
};
export const garland = (s: Sculpt, from: V3, to: V3, sag: number, hex: number, thick = 0.05) => s.horn([from, [(from[0] * 3 + to[0]) / 4, (from[1] * 3 + to[1]) / 4 - sag * 0.75, from[2]], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - sag, from[2]], [(from[0] + to[0] * 3) / 4, (from[1] + to[1] * 3) / 4 - sag * 0.75, from[2]], to], thick, thick, hex, { ink: 0.5 }, 5);
export const hang = (a: V3, b: V3, sag: number, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];

/** Cloth in three slightly turned strips, so it looks caught in the wind. */
const flag = (s: Sculpt, w: number, h: number, y: number, field: number, edge: number, draw?: () => void) => {
  for (let i = 0; i < 3; i++) s.box(w / 3 + 0.02, h - (i === 1 ? 0 : 0.18), 0.045, field, { at: [(i - 1) * (w / 3), y - (i === 1 ? 0.09 : 0), 0.24 + (i % 2) * 0.05], rot: [0, (i - 1) * -0.22, 0], low: 0.72 });
  s.box(w + 0.03, 0.12, 0.09, edge, { at: [0, y - h / 2 + 0.12, 0.27], ink: 0.5 });
  if (draw) s.group({ at: [0, y, 0.34] }, draw);
};
const pole = (s: Sculpt, wood: number, metal: number, tip: () => void) => {
  s.cyl(0.42, 0.52, 0.3, 0x5b6472, { at: [0, 0.12, 0] }, 8);
  s.cyl(0.085, 0.13, 5.3, wood, { at: [0, 2.7, 0], low: 0.6 }, 7);
  s.cyl(0.055, 0.055, 1.7, metal, { at: [0, 4.92, 0.2], rot: [0, 0, quarter] }, 6);
  mirrored((k) => s.ball(0.1, metal, { at: [k * 0.86, 4.92, 0.2] }, 7));
  s.group({ at: [0, 5.45, 0] }, tip);
};
const star = (s: Sculpt, r: number, hex: number, points = 5) => { const o: Array<[number, number]> = []; for (let i = 0; i < points * 2; i++) { const a = (i / (points * 2)) * Math.PI * 2 + quarter, q = i % 2 ? r * 0.45 : r; o.push([Math.cos(a) * q, Math.sin(a) * q]); } s.plate(o, 0.05, hex, { ink: 0.5 }); };
export const wheel = (s: Sculpt, r: number, wood: number, metal: number) => {
  s.ring(r, r * 0.09, wood); s.ring(r * 0.42, r * 0.07, metal);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.bar([0, 0, 0], [Math.cos(a) * r * 1.26, Math.sin(a) * r * 1.26, 0], r * 0.05, r * 0.07, wood, { ink: 0.6 }, 6); }
  s.cyl(r * 0.2, r * 0.2, r * 0.3, metal, { rot: [quarter, 0, 0] }, 9);
};

const MAKE: Record<MobaMapThemeId, () => Landmarks> = {
  grandline_classic: () => {
    const greys = [0x93a0ae, 0xa9b4bf, 0x8290a0, 0xbac4cc], wood = 0x8a5c36, gold = 0xe7b84c, rope = 0xe9d09a;
    const cloth = (k: number) => design((s) => {
      pole(s, wood, gold, () => { s.ball(0.19, gold, {}, 9); s.cone(0.08, 0.34, gold, { at: [0, 0.3, 0] }, 6); });
      flag(s, 1.45, 2.6, 3.5, [0x2478c8, 0xd8323f, 0xf4f1e6][k], gold, () => { if (k === 0) s.group({ scale: 1.15, at: [0, 0.1, 0] }, () => anchor(s, 0xffffff)); else s.group({ scale: 0.5, at: [0, 0.1, 0] }, () => wheel(s, 1, 0xffffff, 0xffe28a)); });
    }, 0.06);
    return {
      gate: design((s) => {
        const r = seeded(910);
        mirrored((k) => s.group({ at: [k * POST, 0, 0] }, () => {
          s.box(1.8, 0.5, 1.8, 0x6f7d8c, { at: [0, 0.18, 0] });
          for (let j = 0; j < 6; j++) { const flip = j % 2, w = 1.46 - j * 0.035; mirrored((q) => s.box(flip ? w / 2 - 0.03 : w, 0.74, flip ? w : w / 2 - 0.03, pick(r, greys), { at: flip ? [q * (w / 4 + 0.01), 0.78 + j * 0.78, 0] : [0, 0.78 + j * 0.78, q * (w / 4 + 0.01)], low: 0.76 })); }
          s.box(1.75, 0.3, 1.75, 0xc7d0d8, { at: [0, 5.22, 0] }); s.soft(1.5, 0.3, 1.5, 0x63b845, { at: [k * 0.1, 5.42, 0] }, 8);
          // ship's lantern on top
          s.cyl(0.3, 0.36, 0.2, gold, { at: [0, 5.62, 0] }, 8); s.cyl(0.27, 0.27, 0.56, 0xffd98a, { at: [0, 5.98, 0], glow: 0.85 }, 8); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; s.bar([Math.cos(a) * 0.3, 5.7, Math.sin(a) * 0.3], [Math.cos(a) * 0.3, 6.28, Math.sin(a) * 0.3], 0.035, 0.035, 0x3b4250, { ink: 0.4 }, 5); } s.cone(0.46, 0.4, gold, { at: [0, 6.46, 0] }, 8); s.ball(0.09, gold, { at: [0, 6.7, 0] }, 6);
          s.group({ at: [0, 2.6, 0.8] }, () => { s.cyl(0.52, 0.52, 0.1, wood, { rot: [quarter, 0, 0] }, 14); s.ring(0.52, 0.06, gold); s.group({ scale: 0.72, at: [0, 0, 0.08] }, () => anchor(s, 0xf4f1e6)); });
        }));
        // a ship's yard with its sails furled
        s.horn([[-POST - 0.9, 5.05, 0], [-3.4, 5.42, 0], [0, 5.55, 0], [3.4, 5.42, 0], [POST + 0.9, 5.05, 0]], 0.2, 0.2, wood, { low: 0.7 }, 8);
        for (let i = 0; i < 6; i++) { const x = -4.75 + i * 1.9, y = 5.18 - Math.abs(x) * 0.055; s.soft(1.86, 0.5, 0.56, i % 2 ? 0xfff8e8 : 0xf1e8d2, { at: [x, y, 0.12], low: 0.72 }, 9); s.ring(0.3, 0.045, rope, { at: [x + 0.95, y + 0.06, 0.08], rot: [0, quarter, 0], ink: 0.5 }); }
        const a: V3 = [-POST + 0.7, 5.0, 0.42], m: V3 = [0, 5.1, 0.42], b: V3 = [POST - 0.7, 5.0, 0.42];
        for (const [p, q] of [[a, m], [m, b]] as const) { garland(s, p, q, 0.55, rope, 0.03); for (let i = 1; i < 8; i++) { const [x, y] = hang(p, q, 0.55, i / 8); s.plate([[-0.17, 0], [0.17, 0], [0, -0.42]], 0.03, [0x2f8fe0, 0xffffff, 0xe8434c, 0xffc93d][i % 4], { at: [x, y, 0.42], ink: 0.4 }); } }
        s.group({ at: [0, 6.35, 0.05] }, () => wheel(s, 0.82, 0xa06a3a, gold));
      }),
      lantern: design((s) => {
        s.cyl(0.36, 0.46, 0.34, 0x7f8d9c, { at: [0, 0.14, 0] }, 8); s.cyl(0.15, 0.2, 2.9, wood, { at: [0, 1.6, 0], low: 0.6 }, 7); s.ring(0.2, 0.05, rope, { at: [0, 1.1, 0], rot: [quarter, 0, 0], ink: 0.5 }); s.ring(0.2, 0.05, 0xd9bc82, { at: [0, 1.2, 0], rot: [quarter, 0, 0.4], ink: 0.5 });
        s.bar([0, 2.95, 0], [0.62, 3.2, 0], 0.07, 0.05, wood); s.bar([0.05, 2.5, 0], [0.42, 3.08, 0], 0.045, 0.045, wood, { ink: 0.6 });
        s.group({ at: [0.62, 2.72, 0] }, () => { s.ring(0.1, 0.025, gold, { at: [0, 0.42, 0], ink: 0.4 }); s.cone(0.3, 0.22, gold, { at: [0, 0.28, 0] }, 8); s.cyl(0.19, 0.19, 0.38, 0xffd98a, { glow: 0.9 }, 8); s.cyl(0.24, 0.24, 0.08, gold, { at: [0, -0.22, 0] }, 8); });
      }, 0.02),
      banner: [cloth(0), cloth(1), cloth(2)],
    };
  },

  wano_onigashima: () => {
    const red = 0xd23a40, ink = 0x2f2a45, gold = 0xe6b552, rope = 0xead9b0;
    const nobori = (k: number) => design((s) => {
      s.cyl(0.36, 0.46, 0.3, 0x574e67, { at: [0, 0.12, 0] }, 8); s.cyl(0.075, 0.11, 5.5, 0x3f2832, { at: [0, 2.8, 0], low: 0.6 }, 7); s.ball(0.15, gold, { at: [0, 5.62, 0] }, 8); s.bar([0, 5.2, 0], [1.02, 5.2, 0], 0.045, 0.045, ink, {}, 5);
      const field = [0x2c5fa8, 0xc8323a, 0xf6ecdc][k];
      for (let i = 0; i < 4; i++) s.box(0.86, 0.98, 0.045, i === 0 || i === 3 ? 0xf6ecdc : field, { at: [0.55, 4.66 - i * 0.96, 0.03 * (i % 2 ? 1 : -1)], rot: [0.05 * (i % 2 ? 1 : -1), 0.06 * i, 0], low: 0.8 });
      s.group({ at: [0.56, 3.72, 0.1] }, () => { s.cyl(0.27, 0.27, 0.05, 0xfff2e6, { rot: [quarter, 0, 0] }, 12); s.cyl(0.13, 0.13, 0.08, field, { rot: [quarter, 0, 0] }, 9); });
    }, 0.08);
    return {
      gate: design((s) => {
        mirrored((k) => {
          s.group({ at: [k * POST, 0, 0], rot: [0, 0, k * 0.03] }, () => { s.box(1.5, 0.5, 1.5, 0x574e67, { at: [0, 0.16, 0] }); s.cyl(0.56, 0.62, 0.8, ink, { at: [0, 0.72, 0] }, 12); s.cyl(0.42, 0.54, 5.6, red, { at: [0, 3.7, 0], low: 0.68 }, 12); s.cyl(0.6, 0.5, 0.3, gold, { at: [0, 1.2, 0] }, 12); s.box(1.05, 0.3, 1.05, ink, { at: [0, 6.32, 0] }); });
          lampion(s, [k * 3.4, 4.72, 0], 0.42, 0xffa94d); s.bar([k * 3.4, 5.1, 0], [k * 3.4, 5.4, 0], 0.03, 0.03, ink, { ink: 0 }, 4);
          s.box(0.34, 0.8, 0.8, red, { at: [k * 1.9, 5.98, 0] });
        });
        s.box(POST * 2 + 2.0, 0.5, 0.5, red, { at: [0, 5.52, 0] });
        beam(s, POST + 1.9, 6.72, 0.62, 0.56, 0.86, red); beam(s, POST + 2.35, 7.14, 0.74, 0.3, 1.2, ink); beam(s, POST + 2.0, 7.36, 0.72, 0.16, 0.9, 0x5c5b80);
        s.group({ at: [0, 6.1, 0.3] }, () => { s.box(1.25, 1.1, 0.2, ink); s.box(1.05, 0.9, 0.24, gold); s.cyl(0.32, 0.32, 0.3, red, { rot: [quarter, 0, 0] }, 12); s.cyl(0.15, 0.15, 0.36, 0xfff2e6, { rot: [quarter, 0, 0] }, 9); });
        // sacred rope with paper streamers and tassels
        const a: V3 = [-POST + 0.5, 5.2, 0.5], b: V3 = [POST - 0.5, 5.2, 0.5]; garland(s, a, b, 0.42, rope, 0.13);
        for (let i = 1; i < 8; i++) { const [x, y] = hang(a, b, 0.42, i / 8); if (i % 2) { let py = y - 0.12; for (let q = 0; q < 3; q++) { s.box(0.2, 0.2, 0.03, 0xffffff, { at: [x + (q % 2 ? 0.09 : -0.05), py, 0.52], ink: 0.4 }); py -= 0.17; } } else s.cone(0.13, 0.42, rope, { at: [x, y - 0.3, 0.5], ink: 0.5 }, 7); }
        blossoms(s, seeded(12), 16, [POST * 2, 0.1, 1.0], [0, 7.5, 0], [0xffc4dc, 0xff9cc4], 0.12);
      }),
      lantern: design((s) => {
        s.box(0.7, 0.3, 0.7, 0x574e67, { at: [0, 0.1, 0] }); s.box(0.2, 2.9, 0.2, red, { at: [0, 1.6, 0], low: 0.66 }); s.box(0.3, 0.16, 0.3, gold, { at: [0, 0.42, 0] }); s.box(1.1, 0.12, 0.16, ink, { at: [0.24, 3.0, 0] }); s.group({ at: [0, 3.22, 0], scale: [1, 1, 1] }, () => { s.cone(0.52, 0.3, 0x474668, { rot: [0, Math.PI / 4, 0] }, 4); });
        lampion(s, [0.62, 2.55, 0], 0.3, 0xffa94d);
      }, 0.02),
      banner: [nobori(0), nobori(1), nobori(2)],
    };
  },

  marineford_bay: () => {
    const blue = 0x2f66a8, steel = 0x6d7f96, gold = 0xe6b552, snow = 0xffffff;
    const cloth = (k: number) => design((s) => {
      pole(s, steel, gold, () => { s.group({ scale: 0.72 }, () => anchor(s, gold)); });
      flag(s, 1.5, 2.6, 3.5, [0x2456a4, 0xc62f3e, 0xf4f8fc][k], k === 2 ? blue : 0xf4f8fc, () => { s.group({ scale: 1.15, at: [0, 0.12, 0] }, () => anchor(s, k === 2 ? 0x2456a4 : 0xffffff)); mirrored((q) => s.group({ at: [q * 0.5, -0.86, 0] }, () => star(s, 0.13, gold))); });
      s.soft(0.9, 0.24, 0.8, snow, { at: [0, 0.22, 0], low: 0.86, ink: 0.4 }, 7); s.soft(1.6, 0.12, 0.16, snow, { at: [0, 5.0, 0.2], low: 0.9, ink: 0.3 }, 7);
    }, 0.06);
    return {
      spire: [0, 1, 2].map((k) => design((s) => {
        const r = seeded(930 + k), hues = [0x8fdcff, 0x6cc4f5, 0xb4ecff];
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + r(), d = i ? 0.42 + r() * 0.2 : 0, h = i ? 0.36 + r() * 0.34 : 1, w = i ? 0.24 : 0.42, t = i ? 0.3 : 0.05; s.group({ at: [Math.cos(a) * d, 0, Math.sin(a) * d], rot: [Math.sin(a) * t, r() * 3, -Math.cos(a) * t] }, () => { s.cyl(w * 0.8, w, h * 0.72, pick(r, hues), { at: [0, h * 0.34, 0], low: 0.62, glow: 0.12 }, 6); s.cone(w * 0.8, h * 0.32, 0xe8faff, { at: [0, h * 0.86, 0], glow: 0.24 }, 6); }); }
        s.soft(1.9, 0.14, 1.7, snow, { at: [0, 0.03, 0.05], low: 0.86, ink: 0.4 }, 8);
      })),
      lantern: design((s) => {
        s.cyl(0.36, 0.48, 0.32, 0xb4c4d8, { at: [0, 0.12, 0] }, 8); s.cyl(0.1, 0.16, 2.6, 0x3d4b60, { at: [0, 1.5, 0], low: 0.7 }, 8); s.ring(0.17, 0.045, gold, { at: [0, 0.9, 0], rot: [quarter, 0, 0], ink: 0.5 }); s.cyl(0.3, 0.16, 0.22, 0x3d4b60, { at: [0, 2.86, 0] }, 6); s.cyl(0.26, 0.24, 0.5, 0xbfeaff, { at: [0, 3.2, 0], glow: 0.9 }, 6); s.cone(0.42, 0.34, blue, { at: [0, 3.6, 0] }, 6); s.soft(0.74, 0.2, 0.74, snow, { at: [0, 3.68, 0], low: 0.88, ink: 0.4 }, 7); s.ball(0.07, gold, { at: [0, 3.86, 0] }, 6);
      }),
      banner: [cloth(0), cloth(1), cloth(2)],
    };
  },

  dressrosa_colosseum: () => {
    const cream = 0xfbeac6, clay = 0xd8623a, gold = 0xffc02e, blue = 0x2b74bf, petals = [0xffc928, 0xff7f6a, 0xff5f86, 0xfff0d8];
    const cloth = (k: number) => design((s) => {
      pole(s, 0x8a5c36, gold, () => sunflower(s, 0, -0.1, 0, 0.35, 0.26));
      flag(s, 1.45, 2.5, 3.55, [0x2b74bf, 0xd63f4a, 0xfff2d6][k], gold, () => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; s.cone(0.12, 0.34, gold, { at: [Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0], rot: [0, 0, a - quarter], ink: 0.3 }, 4); } s.cyl(0.28, 0.28, 0.08, 0x7a4a24, { rot: [quarter, 0, 0], ink: 0.5 }, 10); });
    }, 0.06);
    return {
      arch: design((s) => {
        const r = seeded(940);
        mirrored((k) => s.group({ at: [k * 1.6, 0, 0] }, () => { s.box(1.35, 0.4, 1.35, 0xc98f5a, { at: [0, 0.14, 0] }); s.cyl(0.56, 0.64, 0.26, cream, { at: [0, 0.46, 0] }, 12); s.cyl(0.42, 0.5, 3.9, cream, { at: [0, 2.5, 0], low: 0.72 }, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.bar([Math.cos(a) * 0.49, 0.6, Math.sin(a) * 0.49], [Math.cos(a) * 0.42, 4.4, Math.sin(a) * 0.42], 0.06, 0.05, 0xfff6e0, { ink: 0 }, 4); } s.ring(0.5, 0.07, gold, { at: [0, 0.72, 0], rot: [quarter, 0, 0] }); s.ring(0.46, 0.07, gold, { at: [0, 4.3, 0], rot: [quarter, 0, 0] }); s.cyl(0.66, 0.44, 0.34, cream, { at: [0, 4.6, 0] }, 12); s.box(1.25, 0.24, 1.25, clay, { at: [0, 4.88, 0] }); }));
        s.box(4.7, 0.5, 1.0, cream, { at: [0, 5.24, 0], low: 0.8 }); s.box(4.72, 0.2, 1.04, blue, { at: [0, 5.24, 0], ink: 0 }); for (let i = 0; i < 9; i++) mirrored((z) => s.box(0.15, 0.15, 0.04, i % 2 ? gold : 0xffffff, { at: [-2.0 + i * 0.5, 5.24, z * 0.53], rot: [0, 0, Math.PI / 4], ink: 0 }));
        for (let i = 0; i < 9; i++) mirrored((z) => s.cyl(0.25, 0.28, 0.78, [clay, 0xc9532e, 0xe67a4a][(i + (z > 0 ? 0 : 1)) % 3], { at: [-2.12 + i * 0.53, 5.62, z * 0.36], rot: [quarter + z * 0.32, 0, 0] }, 7)); s.cyl(0.17, 0.17, 4.9, 0xf08a56, { at: [0, 5.82, 0], rot: [0, 0, quarter] }, 7);
        const a: V3 = [-1.25, 4.75, 0.55], b: V3 = [1.25, 4.75, 0.55]; garland(s, a, b, 0.5, 0x6f9330, 0.09); for (let i = 0; i <= 12; i++) { const [x, y, z] = hang(a, b, 0.5, i / 12); s.ball(0.13, pick(r, petals), { at: [x, y, z + 0.07], ink: 0.4 }, 6); }
        s.group({ at: [0, 6.3, 0.1], rot: [quarter - 0.3, 0, 0] }, () => { for (let i = 0; i < 12; i++) { const q = (i / 12) * Math.PI * 2; s.cone(0.15, 0.46, i % 2 ? 0xffcf2e : 0xffb71f, { at: [Math.cos(q) * 0.52, 0, Math.sin(q) * 0.52], rot: [Math.sin(q) * 1.5, 0, -Math.cos(q) * 1.5], ink: 0.5 }, 4); } s.cyl(0.36, 0.38, 0.14, 0x6b3a17, { at: [0, 0.04, 0] }, 12); });
      }),
      lantern: design((s) => {
        s.cyl(0.36, 0.48, 0.34, 0xc98f5a, { at: [0, 0.12, 0] }, 8); s.cyl(0.09, 0.14, 2.7, 0x3a3240, { at: [0, 1.5, 0], low: 0.7 }, 7); s.ring(0.17, 0.035, gold, { at: [0.2, 2.72, 0], ink: 0.5 }); s.bar([0, 2.84, 0], [0.66, 2.84, 0], 0.05, 0.04, 0x3a3240, { ink: 0.6 }, 5);
        s.group({ at: [0.62, 2.44, 0] }, () => { s.cone(0.27, 0.22, clay, { at: [0, 0.28, 0] }, 8); s.ball(0.21, 0xffcf6b, { at: [0, 0.05, 0], glow: 0.9 }, 9); s.cyl(0.1, 0.14, 0.09, gold, { at: [0, -0.18, 0] }, 7); });
        s.group({ at: [-0.02, 2.0, 0.24] }, () => { s.dome(0.27, 0.5, 0x9a5a34, { rot: [Math.PI, 0, 0] }, 9); blossoms(s, seeded(5), 11, [0.5, 0.16, 0.46], [0, 0.08, 0], petals, 0.1); });
      }, 0.01),
      banner: [cloth(0), cloth(1), cloth(2)],
    };
  },

  egghead_future: () => {
    const white = 0xf0f3fd, slate = 0x5c6fa0, cyan = 0x3fe6f5, pink = 0xff8df0;
    const panel = (k: number) => design((s) => {
      const hue = [0x4aa8ff, 0xff5a72, cyan][k];
      s.lathe([[0.5, 0], [0.5, 0.24], [0.2, 0.42], [0.12, 0.9], [0.12, 4.9], [0.02, 5.1]], white, { low: 0.74 }, 10); s.ring(0.42, 0.045, hue, { at: [0, 0.3, 0], rot: [quarter, 0, 0], glow: 0.9 }); s.ball(0.17, hue, { at: [0, 5.3, 0], glow: 0.9 }, 9);
      // hologram: a frame of light around a faint pane
      s.box(1.5, 0.05, 0.05, hue, { at: [0, 4.6, 0.32], glow: 0.9, ink: 0 }); s.box(1.5, 0.05, 0.05, hue, { at: [0, 2.3, 0.32], glow: 0.9, ink: 0 }); mirrored((q) => s.box(0.05, 2.3, 0.05, hue, { at: [q * 0.74, 3.45, 0.32], glow: 0.9, ink: 0 })); s.box(1.4, 2.2, 0.03, 0x1c3a66, { at: [0, 3.45, 0.3], glow: 0.2, ink: 0 });
      s.cyl(0.42, 0.42, 0.05, hue, { at: [0, 3.75, 0.35], rot: [quarter, 0, 0], glow: 0.8, ink: 0 }, 6); s.cyl(0.26, 0.26, 0.06, 0x1c3a66, { at: [0, 3.75, 0.37], rot: [quarter, 0, 0], glow: 0.2, ink: 0 }, 6); for (let i = 0; i < 5; i++) s.box(0.14, 0.12 + ((i * 3) % 4) * 0.1, 0.05, i % 2 ? white : hue, { at: [-0.44 + i * 0.22, 2.6 + ((i * 3) % 4) * 0.05, 0.35], glow: 0.9, ink: 0 });
    });
    return {
      gate: design((s) => {
        mirrored((k) => s.group({ at: [k * POST, 0, 0] }, () => { s.lathe([[0.95, -0.1], [0.98, 0.35], [0.72, 0.6], [0.62, 1.5], [0.62, 1.7]], white, { low: 0.72 }, 14); s.ring(0.86, 0.07, cyan, { at: [0, 0.5, 0], rot: [quarter, 0, 0], glow: 0.9 }); s.box(0.5, 0.9, 0.06, slate, { at: [0, 1.15, 0.62], ink: 0.6 }); for (let i = 0; i < 3; i++) s.box(0.36, 0.08, 0.05, i === 1 ? pink : cyan, { at: [0, 0.9 + i * 0.24, 0.67], glow: 0.9, ink: 0 }); }));
        const arc = (r: number, y: number, z: number): V3[] => Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (1 - i / 10), c = Math.cos(a), t = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.62 * r, 1.5 + t ** 0.8 * y, z]; });
        s.horn(arc(POST, 5.3, 0), 0.5, 0.5, white, { low: 0.8 }, 10); s.horn(arc(POST - 0.42, 4.98, 0), 0.13, 0.13, cyan, { glow: 0.95, ink: 0 }, 6); mirrored((z) => s.horn(arc(POST + 0.02, 5.32, z * 0.46), 0.075, 0.075, z > 0 ? pink : cyan, { glow: 0.9, ink: 0 }, 5));
        s.group({ at: [0, 7.35, 0.1] }, () => { s.cyl(0.86, 0.86, 0.24, slate, { rot: [quarter, 0, 0] }, 6); s.cyl(0.66, 0.66, 0.32, cyan, { rot: [quarter, 0, 0], glow: 0.8 }, 6); s.cyl(0.4, 0.4, 0.4, white, { rot: [quarter, 0, 0] }, 6); s.cyl(0.16, 0.16, 0.48, pink, { rot: [quarter, 0, 0], glow: 0.9 }, 6); });
        for (const x of [-4.4, -2.6, 2.6, 4.4]) s.cyl(0.34, 0.34, 0.06, x % 1 > 0.5 || x < -3 ? pink : cyan, { at: [x, 7.4 - Math.abs(x) * 0.12, 0], rot: [quarter, 0, 0], glow: 0.7, ink: 0.4 }, 6);
      }),
      lantern: design((s) => {
        s.lathe([[0.44, 0], [0.46, 0.2], [0.18, 0.36], [0.1, 0.8], [0.09, 2.7], [0.2, 2.86], [0.05, 2.95]], white, { low: 0.74 }, 10); s.ring(0.34, 0.04, cyan, { at: [0, 0.27, 0], rot: [quarter, 0, 0], glow: 0.9, ink: 0 }); s.ball(0.3, 0xbdf7ff, { at: [0, 3.38, 0], glow: 0.9 }, 10); s.ring(0.47, 0.035, pink, { at: [0, 3.38, 0], rot: [quarter - 0.35, 0, 0.2], glow: 0.9, ink: 0.4 }); s.ring(0.55, 0.03, cyan, { at: [0, 3.38, 0], rot: [quarter + 0.3, 0.2, 0], glow: 0.9, ink: 0.4 });
      }),
      banner: [panel(0), panel(1), panel(2)],
    };
  },

  elbaf_yggdrasil: () => {
    const wood = 0x7b5334, pale = 0xa9794c, gold = 0xe2b04a, moss = [0x5da844, 0x86c653, 0xb4dd66];
    const rune = (s: Sculpt, k: number, hex: number) => { s.box(0.08, 0.6, 0.06, hex, { glow: 0.9, ink: 0 }); s.box(0.08, 0.36, 0.06, hex, { at: [0.13, k % 2 ? 0.18 : -0.1, 0], rot: [0, 0, k % 2 ? 0.85 : -0.85], glow: 0.9, ink: 0 }); if (k > 1) s.box(0.08, 0.36, 0.06, hex, { at: [-0.13, 0.05, 0], rot: [0, 0, -0.85], glow: 0.9, ink: 0 }); };
    const shield = (s: Sculpt, r: number, a: number, b: number) => { s.cyl(r, r, 0.12, a, { rot: [quarter, 0, 0] }, 14); for (const q of [0, quarter]) s.box(r * 0.42, r * 1.9, 0.14, b, { rot: [0, 0, q + 0.4], ink: 0.4 }); s.ring(r, r * 0.1, gold); s.ball(r * 0.27, gold, { at: [0, 0, 0.08], scale: [1, 1, 0.6] }, 8); };
    const cloth = (k: number) => design((s) => {
      pole(s, wood, gold, () => { s.horn([[0, 0, 0], [0.3, 0.12, 0], [0.42, 0.5, 0]], 0.1, 0.02, 0xf0e2c0); s.horn([[0, 0, 0], [-0.3, 0.12, 0], [-0.42, 0.5, 0]], 0.1, 0.02, 0xf0e2c0); s.ball(0.15, gold, {}, 8); });
      flag(s, 1.5, 2.6, 3.5, [0x2f6f9e, 0xa83232, 0xe8d9b0][k], pale, () => s.group({ scale: 1.7 }, () => rune(s, 3, k === 2 ? 0xa8762c : 0xffe08a)));
    }, 0.06);
    return {
      stones: [design((s) => {
        const r = seeded(950); s.group({ scale: [0.66, 1, 0.44] }, () => stone(s, r, 1.32, 5.6, 0x8d8a7c, [0, -0.1, 0]));
        for (let i = 0; i < 4; i++) s.group({ at: [i % 2 ? 0.08 : -0.06, 1.1 + i * 0.86, 0.5] }, () => rune(s, (i % 3) + 1, i % 2 ? 0xffd86b : 0x8dffa8)); s.soft(1.3, 0.5, 0.9, 0x5aa443, { at: [0, 4.35, 0], low: 0.64 }, 8); cover(s, 0.75, 0.3, 0x6fb84c, [0.3, 0.1, 0.4]); blades(s, r, 10, [2.2, 0, 1.6], [0, 0.1, 0.1], moss, 0.5);
      }), design((s) => {
        // longship prow carved as a serpent
        s.box(1.5, 0.4, 1.1, 0x777062, { at: [0, 0.1, 0] }); s.horn([[0, 0.1, 0], [0.12, 1.5, 0], [-0.1, 2.9, 0], [0.05, 4.1, 0], [0.62, 4.75, 0]], 0.42, 0.27, wood, { low: 0.6 }, 9);
        for (let i = 0; i < 7; i++) s.ring(0.42 - i * 0.022, 0.05, i % 2 ? gold : pale, { at: [0.02 + Math.sin(i * 1.0) * 0.08, 0.6 + i * 0.52, 0], rot: [quarter, 0.1 * Math.cos(i), 0], ink: 0.5 });
        s.group({ at: [0.78, 4.86, 0], rot: [0, 0, -0.25] }, () => { s.soft(0.98, 0.56, 0.6, wood, { low: 0.7 }, 9); s.soft(0.72, 0.3, 0.46, pale, { at: [0.42, -0.1, 0] }, 8); mirrored((z) => { s.ball(0.095, 0xffd86b, { at: [0.18, 0.14, z * 0.27], glow: 0.9 }, 7); s.horn([[-0.2, 0.2, z * 0.16], [-0.55, 0.5, z * 0.24], [-0.6, 0.9, z * 0.2]], 0.1, 0.02, 0xf0e2c0); s.cone(0.055, 0.2, 0xfff6e6, { at: [0.62, -0.26, z * 0.14], rot: [Math.PI, 0, 0], ink: 0.4 }, 5); }); for (let i = 0; i < 4; i++) s.cone(0.12, 0.34, gold, { at: [-0.34 - i * 0.15, 0.24 - i * 0.24, 0], rot: [0, 0, 0.9 + i * 0.2] }, 4); });
        s.group({ at: [0, 1.5, 0.46] }, () => shield(s, 0.52, 0xb8393a, 0xf3e2b8)); blades(s, seeded(4), 8, [1.9, 0, 1.4], [0, 0.1, 0.1], moss, 0.45);
      })],
      lantern: design((s) => {
        s.cyl(0.4, 0.5, 0.3, 0x8b8475, { at: [0, 0.1, 0] }, 7); s.horn([[0, 0, 0], [0.08, 1.2, 0], [0.0, 2.3, 0], [0.34, 3.0, 0], [0.72, 3.0, 0]], 0.17, 0.07, wood, { low: 0.6 }, 7); s.ring(0.19, 0.04, gold, { at: [0.06, 0.9, 0], rot: [quarter, 0, 0], ink: 0.5 });
        s.group({ at: [0.72, 2.5, 0] }, () => { s.bar([0, 0.24, 0], [0, 0.48, 0], 0.025, 0.025, gold, { ink: 0 }, 4); s.cone(0.3, 0.2, pale, { at: [0, 0.24, 0] }, 6); s.cyl(0.19, 0.22, 0.4, 0xffe08a, { at: [0, -0.04, 0], glow: 0.9 }, 6); s.cyl(0.26, 0.2, 0.09, pale, { at: [0, -0.28, 0] }, 6); });
        for (const [x, z] of [[0.2, 0.16], [-0.18, 0.2]]) s.group({ at: [x, 0.24, z], scale: 0.5 }, () => { s.cyl(0.08, 0.1, 0.4, 0xf6ead0, { at: [0, 0.16, 0], ink: 0.5 }, 6); s.dome(0.27, 0.52, 0xe0443c, { at: [0, 0.32, 0] }, 8); });
      }, 0.01),
      banner: [cloth(0), cloth(1), cloth(2)],
    };
  },
};

const cache = new Map<MobaMapThemeId, Landmarks>();
export function landmarks(theme: MobaMapThemeId): Landmarks {
  let l = cache.get(theme);
  if (!l) cache.set(theme, (l = (MAKE[theme] ?? MAKE.grandline_classic)()));
  return l;
}
