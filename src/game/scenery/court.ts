import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { seeded } from './noise';

type Ctx = CanvasRenderingContext2D;
export interface CourtColors { stone: string; joint: string; star: string; trim: string }

const PX = 1024, C = PX / 2;
/** Pixels per metre: the picture covers the round court of 24 metres. */
const M = C / 24;
const TAU = Math.PI * 2;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`; };

/** One ornament of the frieze, drawn around the origin with the rim upwards; one unit is a metre. */
const FRIEZE: Record<MobaMapThemeId, (c: Ctx, i: number, trim: string, pale: string) => void> = {
  grandline_classic: (c, i, trim, pale) => {
    const long = i % 2 ? 0.55 : 0.95;
    for (const [turn, k] of [[0, 1], [Math.PI / 2, 0.8]] as const) { c.save(); c.rotate(turn); for (const s of [1, -1]) { c.fillStyle = s > 0 ? trim : pale; c.beginPath(); c.moveTo(0, long * k); c.lineTo(0.2 * s * k, 0); c.lineTo(0, -long * k); c.fill(); } c.restore(); }
    c.fillStyle = pale; for (const x of [-1.05, 1.05]) { c.beginPath(); c.arc(x * 1.02, 0, 0.13, 0, TAU); c.fill(); }
  },
  wano_onigashima: (c, i, trim, pale) => {
    c.lineWidth = 0.13;
    for (const [r, k] of [[1.05, trim], [0.72, pale], [0.38, trim]] as const) { c.strokeStyle = k; c.beginPath(); c.arc(0, -0.72, r, 0.12, Math.PI - 0.12); c.stroke(); }
    if (i % 2) { c.fillStyle = pale; for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU; c.beginPath(); c.ellipse(2.05 + Math.cos(a) * 0.24, 0.2 + Math.sin(a) * 0.24, 0.24, 0.15, a, 0, TAU); c.fill(); } }
  },
  marineford_bay: (c, i, trim, pale) => {
    c.strokeStyle = i % 2 ? pale : trim; c.lineWidth = 0.17; c.lineCap = 'round';
    if (i % 2) { for (const y of [-0.4, 0.05, 0.5]) { c.beginPath(); c.moveTo(-0.7, y - 0.2); c.quadraticCurveTo(-0.35, y + 0.3, 0, y); c.quadraticCurveTo(0.35, y - 0.3, 0.7, y + 0.2); c.stroke(); } return; }
    c.beginPath(); c.moveTo(0, 0.5); c.lineTo(0, -0.7); c.moveTo(-0.36, 0.3); c.lineTo(0.36, 0.3); c.stroke();
    c.beginPath(); c.arc(0, 0.7, 0.2, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, -0.05, 0.66, Math.PI + 0.25, TAU - 0.25); c.stroke();
  },
  dressrosa_colosseum: (c, i, trim, pale) => {
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { c.fillStyle = k % 2 ? pale : trim; c.beginPath(); c.ellipse(s * (0.42 + k * 0.42), -0.38 + k * 0.34, 0.46, 0.17, s * (0.95 - k * 0.12), 0, TAU); c.fill(); }
    c.fillStyle = i % 2 ? pale : trim; c.beginPath(); c.arc(0, -0.5, 0.22, 0, TAU); c.fill();
  },
  egghead_future: (c, i, trim, pale) => {
    const up = i % 2 ? 1 : -1; c.strokeStyle = trim; c.lineWidth = 0.12;
    c.beginPath(); c.moveTo(-1.95, -0.5 * up); c.lineTo(-0.7, -0.5 * up); c.lineTo(0.1, 0.4 * up); c.lineTo(1.15, 0.4 * up); c.stroke();
    c.fillStyle = pale; c.beginPath(); c.arc(1.35, 0.4 * up, 0.2, 0, TAU); c.fill();
    c.strokeStyle = pale; c.beginPath(); c.moveTo(-0.2, -0.62 * up); c.lineTo(1.7, -0.62 * up); c.stroke();
  },
  elbaf_yggdrasil: (c, i, trim, pale) => {
    c.strokeStyle = i % 3 ? pale : trim; c.lineWidth = 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.82); c.lineTo(0, 0.82);
    const twigs = [[[0, 0.7, 0.55, 0.3], [0, 0.2, 0.55, -0.2]], [[0, 0.1, 0.5, 0.65], [0, 0.1, -0.5, 0.65]], [[0, 0.8, 0.5, 0.35], [0.5, 0.35, 0, -0.1]], [[-0.45, 0.4, 0.45, -0.1]], [[0, -0.2, 0.5, -0.75], [0, -0.2, -0.5, -0.75], [0, 0.75, 0.4, 0.4]]][i % 5];
    for (const [x0, y0, x1, y1] of twigs) { c.moveTo(x0, y0); c.lineTo(x1, y1); }
    c.stroke();
  },
};

/**
 * Floor of a home court: courses of cut stone with a star laid in lighter slabs, a frieze of the island's own
 * ornament and a rim in the colours of the team. Painted for the top of a cylinder, so +z is right and +x is up.
 */
export function courtFloor(theme: MobaMapThemeId, team: 1 | 2, colors: CourtColors): HTMLCanvasElement {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = PX;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const r = seeded(4400 + team), side = team === 1 ? 1 : -1, tint = team === 1 ? '#3f8fd8' : '#d0494f';
  const joint = mix(colors.joint, colors.stone, 0.24), hex = (t: string, u: string, k: number) => mix(t, u, k);
  c.fillStyle = joint; c.fillRect(0, 0, PX, PX);
  c.setTransform(M, 0, 0, M, C, C);

  // a slab between two radii and two angles, lit from the right and from in front like everything on the island
  const slab = (inner: number, outer: number, a0: number, a1: number, fill: string) => {
    const gap = 0.055, i = Math.max(inner + gap, 0.02), o = outer - gap;
    c.save();
    c.beginPath(); c.arc(0, 0, o, a0 + gap / o, a1 - gap / o); c.arc(0, 0, i, a1 - gap / i, a0 + gap / i, true); c.closePath();
    c.fillStyle = fill; c.fill(); c.clip(); c.lineWidth = 0.24;
    c.strokeStyle = 'rgba(14,18,38,.26)'; c.translate(0.07, -0.07); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.translate(-0.14, 0.14); c.stroke();
    c.restore();
  };

  const rings = [20.1, 17.7, 15.3, 12.9, 10.5, 8.1, 5.7, 3.3, 0];
  for (let k = 0; k < rings.length - 1; k++) {
    const outer = rings[k], inner = rings[k + 1], mid = (outer + inner) / 2, n = Math.max(6, Math.round((mid * TAU) / 2.9)), shift = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a0 = shift + (i / n) * TAU, a1 = a0 + TAU / n, a = (a0 + a1) / 2;
      const ray = Math.abs(((((a / TAU) * 8) % 1) + 1) % 1 - 0.5) * 2, inStar = mid < 6 + 14 * ray ** 2.2;
      const base = inStar ? hex(colors.stone, colors.star, 0.72) : hex(colors.stone, tint, 0.13);
      const v = (r() - 0.5) * 0.3;
      slab(inner, outer, a0, a1, base);
      slab(inner, outer, a0, a1, v > 0 ? `rgba(255,255,255,${v.toFixed(3)})` : `rgba(14,18,38,${(-v).toFixed(3)})`);
      if (r() < 0.16) {
        const q = inner + 0.5 + r() * 1.1; c.strokeStyle = 'rgba(14,18,38,.34)'; c.lineWidth = 0.075;
        c.beginPath(); c.moveTo(Math.cos(a) * q, Math.sin(a) * q); c.lineTo(Math.cos(a + 0.03) * (q + 0.5), Math.sin(a + 0.03) * (q + 0.5)); c.lineTo(Math.cos(a - 0.02) * (q + 1), Math.sin(a - 0.02) * (q + 1)); c.stroke();
      }
    }
  }

  // the frieze lies in a darker course between two lines of metal
  c.lineWidth = 2.6; c.strokeStyle = hex(colors.joint, colors.stone, 0.42); c.beginPath(); c.arc(0, 0, 21.45, 0, TAU); c.stroke();
  const pale = hex(colors.star, '#ffffff', 0.35);
  for (let i = 0; i < 32; i++) { c.save(); c.rotate((i / 32) * TAU); c.translate(0, -21.45); c.scale(1, -1); FRIEZE[theme](c, i, colors.trim, pale); c.restore(); }
  c.lineWidth = 0.17; c.strokeStyle = colors.trim; for (const q of [20.16, 22.74]) { c.beginPath(); c.arc(0, 0, q, 0, TAU); c.stroke(); }
  for (let i = 0; i < 64; i++) slab(22.86, 24.4, (i / 64) * TAU, ((i + 1) / 64) * TAU, i % 4 ? hex(colors.stone, tint, 0.2) : hex(colors.stone, tint, 0.78));

  // what the wind brought in
  if (theme === 'wano_onigashima') for (let i = 0; i < 120; i++) { const a = r() * TAU, q = 4 + r() * 19; c.fillStyle = r() < 0.6 ? '#fbcfe8' : '#f7a8cd'; c.beginPath(); c.ellipse(Math.cos(a) * q, Math.sin(a) * q, 0.17, 0.09, r() * 3, 0, TAU); c.fill(); }
  const heaps = theme === 'marineford_bay' ? ['rgba(246,251,255,.75)', 46] as const : theme === 'elbaf_yggdrasil' ? ['rgba(104,152,58,.5)', 60] as const : null;
  if (heaps) for (let i = 0; i < heaps[1]; i++) {
    const a = r() * TAU, q = 18 + r() * 6; c.fillStyle = heaps[0];
    for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(Math.cos(a) * q + (r() - 0.5) * 1.3, Math.sin(a) * q + (r() - 0.5) * 1.3, 0.3 + r() * 0.5, 0.2 + r() * 0.3, r() * 3, 0, TAU); c.fill(); }
  }

  // soft shadow around the healing pool and the main building, and towards the rim
  const shade = (x: number, y: number, from: number, to: number, k: number) => {
    const g = c.createRadialGradient(x, y, from, x, y, to); g.addColorStop(0, `rgba(10,14,34,${k})`); g.addColorStop(1, 'rgba(10,14,34,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, to, 0, TAU); c.fill();
  };
  shade(12 * side, 12 * side, 11.4, 15, 0.42);
  shade(-6 * side, -6 * side, 4.4, 8.2, 0.46);
  return canvas;
}
