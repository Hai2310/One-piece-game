import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { seeded } from './noise';

/** Painted ground tiles: what grows between the lanes ("lush") and what the trails are made of ("bare"). */
const PX = 1024;
type Ctx = CanvasRenderingContext2D;
type Rand = () => number;
type Stamp = (x: number, y: number, reach: number, draw: () => void) => void;

interface Brush { ctx: Ctx; rand: Rand; stamp: Stamp }

/** A canvas without seams: whatever crosses an edge comes in again on the other side. */
function tile(seed: number, base: string, draw: (b: Brush) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, PX, PX);
  ctx.lineCap = ctx.lineJoin = 'round';
  const stamp: Stamp = (x, y, reach, paint) => {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const px = x + i * PX, py = y + j * PX;
      if (px < -reach || px > PX + reach || py < -reach || py > PX + reach) continue;
      ctx.setTransform(1, 0, 0, 1, px, py);
      paint();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  draw({ ctx, rand: seeded(seed), stamp });
  return canvas;
}

const pick = <T,>(r: Rand, list: readonly T[]): T => list[Math.floor(r() * list.length)];

/** Soft light and dark patches below everything else. */
function patches({ ctx, rand, stamp }: Brush, n: number, colors: readonly string[], min: number, max: number) {
  for (let i = 0; i < n; i++) {
    const r = min + rand() * (max - min), c = pick(rand, colors), sx = 0.7 + rand() * 0.8, a = rand() * Math.PI;
    stamp(rand() * PX, rand() * PX, r * 1.6, () => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, c);
      g.addColorStop(1, `${c.slice(0, 7)}00`);
      ctx.rotate(a); ctx.scale(sx, 1);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    });
  }
}

/** Fans of pointed blades. The camera never turns, so blades that point up read as standing grass. */
function tufts({ ctx, rand, stamp }: Brush, n: number, size: number, tones: readonly string[], root: string, lean = 0) {
  const spots = Array.from({ length: n }, () => [rand() * PX, rand() * PX] as const).sort((a, b) => a[1] - b[1]);
  for (const [x, y] of spots) {
    const s = size * (0.7 + rand() * 0.65), blades = 4 + Math.floor(rand() * 4), tone = Math.floor(rand() * tones.length);
    const fan = Array.from({ length: blades }, (_, i) => ({
      a: ((i + 0.5) / blades - 0.5) * 2 + (rand() - 0.5) * 0.3 + lean, l: s * (0.72 + rand() * 0.5), w: s * (0.09 + rand() * 0.06), c: tones[Math.min(tones.length - 1, Math.max(0, tone + Math.floor(rand() * 3) - 1))],
    }));
    stamp(x, y, s * 1.4, () => {
      ctx.fillStyle = root;
      ctx.beginPath(); ctx.ellipse(0, 1, s * 0.42, s * 0.17, 0, 0, 7); ctx.fill();
      for (const b of fan) {
        const tx = Math.sin(b.a) * b.l, ty = -Math.cos(b.a) * b.l * 0.92, mx = tx * 0.34, my = ty * 0.62;
        ctx.fillStyle = b.c;
        ctx.beginPath(); ctx.moveTo(-b.w, 0); ctx.quadraticCurveTo(mx - b.w, my, tx, ty); ctx.quadraticCurveTo(mx + b.w, my, b.w, 0); ctx.fill();
      }
    });
  }
}

function flowers({ ctx, rand, stamp }: Brush, n: number, r: number, petals: readonly string[], heart: string, count = 5) {
  for (let i = 0; i < n; i++) {
    const s = r * (0.75 + rand() * 0.6), c = pick(rand, petals), a = rand() * 7;
    stamp(rand() * PX, rand() * PX, s * 2.4, () => {
      ctx.fillStyle = 'rgba(8,24,20,.35)'; ctx.beginPath(); ctx.ellipse(1.5, 3, s * 1.5, s * 1.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = c;
      for (let p = 0; p < count; p++) { const t = a + (p / count) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(t) * s * 0.78, Math.sin(t) * s * 0.78, s * 0.72, s * 0.46, t, 0, 7); ctx.fill(); }
      ctx.fillStyle = heart; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fill();
    });
  }
}

/** Fallen petals and leaves: a pointed oval with a lighter half. */
function litter({ ctx, rand, stamp }: Brush, n: number, r: number, colors: readonly string[], slim = 0.5) {
  for (let i = 0; i < n; i++) {
    const s = r * (0.6 + rand() * 0.8), c = pick(rand, colors), a = rand() * 7;
    stamp(rand() * PX, rand() * PX, s * 1.5, () => {
      ctx.rotate(a);
      const leaf = (k: number) => { ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * slim * 2 * k, s, 0); ctx.quadraticCurveTo(0, s * slim * 2, -s, 0); ctx.fill(); };
      ctx.fillStyle = 'rgba(10,14,26,.3)'; ctx.translate(1.5, 2.5); leaf(1); ctx.translate(-1.5, -2.5);
      ctx.fillStyle = c; leaf(1);
      ctx.fillStyle = 'rgba(255,255,255,.28)'; leaf(0.05);
    });
  }
}

/** Rounded stones on a loose grid, lit from the upper left. */
function stones({ ctx, rand, stamp }: Brush, across: number, fill: number, colors: readonly string[], round = 0.42, chance = 1) {
  const cell = PX / across;
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    if (rand() > chance) continue;
    const w = cell * fill * (0.74 + rand() * 0.34), h = cell * fill * (0.66 + rand() * 0.34), a = (rand() - 0.5) * 0.5, c = pick(rand, colors);
    const x = (i + 0.5 + (j % 2) * 0.5 + (rand() - 0.5) * 0.18) * cell, y = (j + 0.5 + (rand() - 0.5) * 0.18) * cell, r = Math.min(w, h) * round;
    stamp(x, y, cell, () => {
      ctx.rotate(a);
      const slab = (dx: number, dy: number, g: number) => { ctx.beginPath(); ctx.roundRect(-w / 2 + dx + g, -h / 2 + dy + g, w - g * 2, h - g * 2, Math.max(2, r - g)); ctx.fill(); };
      const k = cell * 0.045;
      ctx.fillStyle = 'rgba(16,14,26,.5)'; slab(k * 0.6, k * 1.5, -k * 0.3);
      ctx.fillStyle = c; slab(0, 0, 0);
      ctx.fillStyle = 'rgba(12,16,34,.2)'; slab(k * 0.9, k * 1.1, k * 0.6);
      ctx.fillStyle = c; slab(-k * 0.35, -k * 0.35, k * 1.15);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; slab(-k * 0.8, -k * 0.9, k * 2.3);
    });
  }
}

/** Long soft strokes: wind on snow, raked gravel, sand ripples. */
function strokes({ ctx, rand, stamp }: Brush, n: number, length: number, width: number, colors: readonly string[], angle: number, bend: number) {
  for (let i = 0; i < n; i++) {
    const l = length * (0.5 + rand() * 0.8), a = angle + (rand() - 0.5) * 0.35, w = width * (0.5 + rand()), c = pick(rand, colors), b = (rand() - 0.5) * bend * l;
    stamp(rand() * PX, rand() * PX, l, () => {
      ctx.rotate(a); ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(-l / 2, 0); ctx.quadraticCurveTo(0, b, l / 2, 0); ctx.stroke();
    });
  }
}

function dots({ ctx, rand, stamp }: Brush, n: number, r: number, colors: readonly string[]) {
  for (let i = 0; i < n; i++) {
    const s = r * (0.5 + rand()), c = pick(rand, colors);
    stamp(rand() * PX, rand() * PX, s * 2, () => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); });
  }
}

/** Zigzag cracks with a light lower lip. */
function cracks({ ctx, rand, stamp }: Brush, n: number, length: number, dark: string, light: string) {
  for (let i = 0; i < n; i++) {
    let a = rand() * 7;
    const pts: Array<[number, number]> = [[0, 0]];
    for (let k = 0; k < 5; k++) { a += (rand() - 0.5) * 1.3; const l = (length / 5) * (0.6 + rand() * 0.8), p = pts[k]; pts.push([p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]); }
    stamp(rand() * PX, rand() * PX, length * 1.4, () => {
      for (const [c, w, d] of [[light, 3.2, 1.8], [dark, 2.4, 0]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] + d);
        for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1] + d);
        ctx.stroke();
      }
    });
  }
}

/** Honeycomb panels. `cols` must be even for the tile to repeat. */
function honeycomb({ ctx, rand }: Brush, cols: number, colors: readonly string[], seam: string, lamp: readonly string[]) {
  const w = PX / cols, rows = Math.round(PX / (w * 0.866)), h = PX / rows;
  for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) {
    const cx = (i + (Math.abs(j) % 2) * 0.5 + 0.5) * w, cy = (j + 0.5) * h, s = seeded(((i + cols) % cols) * 97 + ((j + rows) % rows) * 389 + 11);
    const hex = (k: number) => { ctx.beginPath(); for (let p = 0; p < 6; p++) { const a = Math.PI / 6 + (p * Math.PI) / 3; ctx.lineTo(cx + Math.cos(a) * w * 0.577 * k, cy + Math.sin(a) * h * 0.667 * k); } ctx.closePath(); };
    ctx.fillStyle = seam; hex(1.01); ctx.fill();
    ctx.fillStyle = pick(s, colors); hex(0.94); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.07)'; hex(0.72); ctx.fill();
    if (s() < 0.13) { ctx.fillStyle = pick(s, lamp); hex(0.2); ctx.fill(); ctx.strokeStyle = pick(s, lamp); ctx.lineWidth = 2.5; hex(0.46); ctx.stroke(); }
  }
  void rand;
}

const LUSH: Record<MobaMapThemeId, () => HTMLCanvasElement> = {
  grandline_classic: () => tile(11, '#74bf52', (b) => {
    patches(b, 26, ['#55a94a99', '#93d25c99', '#a9dc6277'], 70, 190);
    tufts(b, 1150, 27, ['#54a648', '#66b64d', '#83ca55', '#a5dc62', '#cdee7e'], '#4c9a4877');
    flowers(b, 26, 6.5, ['#fffdf2', '#ffe98a', '#ffd3e2'], '#ffb52e');
  }),
  wano_onigashima: () => tile(12, '#458f74', (b) => {
    patches(b, 26, ['#33756999', '#5daa7e99', '#79bd8766'], 70, 190);
    tufts(b, 1100, 26, ['#357c69', '#418f72', '#55a67b', '#76bf87', '#9bd696'], '#2b665f88', 0.12);
    litter(b, 190, 8, ['#ffd0e2', '#ffb0cf', '#ff8fbb', '#fff0f6'], 0.42);
  }),
  marineford_bay: () => tile(13, '#b9d3ea', (b) => {
    patches(b, 34, ['#e9f4ffbb', '#8fb4d899', '#a5c6e4aa', '#f7fbffbb'], 60, 200);
    strokes(b, 200, 150, 7, ['#ffffff66', '#e4f1ff77', '#86abd04d'], -0.18, 0.5);
    cracks(b, 13, 200, '#6f9cc7aa', '#ffffffcc');
    tufts(b, 46, 20, ['#6f97b8', '#8db4d0', '#dcefff'], '#7ba0c288');
    dots(b, 230, 2.6, ['#ffffff', '#f3faff']);
  }),
  dressrosa_colosseum: () => tile(14, '#92aa35', (b) => {
    patches(b, 28, ['#6d8f2e99', '#c3c44a99', '#dccf5a77'], 70, 190);
    tufts(b, 1200, 27, ['#6f9330', '#8aa935', '#a8bf3e', '#c7d04a', '#e6de6a'], '#5c7a2a99', -0.1);
    flowers(b, 60, 8, ['#ffcb2e', '#ffdf57', '#ff9b3d'], '#6b3a17', 8);
    litter(b, 46, 6, ['#ff7f6a', '#ffd0c2'], 0.45);
  }),
  egghead_future: () => tile(15, '#1d6a78', (b) => {
    honeycomb(b, 14, ['#1f7482', '#23808b', '#1b6877', '#2a8f97', '#1f6f86'], '#0f4358', ['#7ff6ff', '#ff9df0', '#c9fbff']);
    patches(b, 16, ['#5fe3df22', '#0a2f4a55', '#b48cff22'], 90, 220);
    dots(b, 90, 2.4, ['#9ff8ff', '#ffc2f5']);
  }),
  elbaf_yggdrasil: () => tile(16, '#5a9c46', (b) => {
    patches(b, 30, ['#3f823c99', '#83b94c99', '#b3cf5566'], 70, 200);
    tufts(b, 980, 25, ['#3f8a3e', '#529b43', '#70b04a', '#94c655', '#c2dd68'], '#36763a88');
    dots(b, 260, 9, ['#4c9c3fcc', '#6db548cc', '#2f7a37cc']);
    litter(b, 210, 11, ['#ffd447', '#f2b233', '#e8912f', '#fff0a0'], 0.5);
  }),
};

const BARE: Record<MobaMapThemeId, () => HTMLCanvasElement> = {
  grandline_classic: () => tile(21, '#dcb878', (b) => {
    patches(b, 30, ['#c79a5b99', '#f0d59a99', '#e6c587aa'], 50, 170);
    strokes(b, 150, 120, 6, ['#f6e2b066', '#c0935744'], 0.12, 0.5);
    stones(b, 13, 0.36, ['#b98f5c', '#cdaa74', '#a98256', '#e4cb97', '#98a0a8'], 0.5, 0.5);
    dots(b, 420, 3, ['#a87f4e', '#f7e6bb', '#8d9098']);
  }),
  wano_onigashima: () => tile(22, '#a898a6', (b) => {
    patches(b, 24, ['#8b7a9199', '#c6b6bf99'], 60, 180);
    strokes(b, 240, 190, 5, ['#d9ccd588', '#7c6b8455'], 0.05, 0.22);
    stones(b, 6, 0.6, ['#6f6480', '#80748f', '#5f5570'], 0.5, 0.42);
    dots(b, 520, 3, ['#cfc2cc', '#736580', '#e6dbe2']);
    litter(b, 110, 8, ['#ffc4dc', '#ff9cc4'], 0.42);
  }),
  marineford_bay: () => tile(23, '#7f9dbd', (b) => {
    stones(b, 9, 0.93, ['#8facca', '#9cb8d4', '#86a3c3', '#a9c3dc'], 0.2);
    patches(b, 26, ['#f4faffbb', '#ffffffaa', '#dcebf999'], 26, 96);
    dots(b, 170, 3, ['#ffffff', '#dfeeff']);
  }),
  dressrosa_colosseum: () => tile(24, '#a8683f', (b) => {
    stones(b, 12, 0.94, ['#d99a63', '#e7b37c', '#cb8450', '#f0c795', '#bd7347'], 0.36);
    patches(b, 18, ['#ffe6b244', '#7a3f2433'], 60, 170);
    litter(b, 40, 7, ['#ffcb2e', '#ff8a5c'], 0.45);
  }),
  egghead_future: () => tile(25, '#8fa5c4', (b) => {
    stones(b, 6, 0.965, ['#e4ebf7', '#d3ddef', '#efe6fa', '#dbe8f5'], 0.14);
    const { ctx, rand, stamp } = b;
    for (let i = 0; i < 26; i++) { const w = 30 + rand() * 60, c = rand() < 0.6 ? '#35d7ec' : '#e98df0', flip = rand() < 0.5; stamp(rand() * PX, rand() * PX, 100, () => { if (flip) ctx.rotate(Math.PI / 2); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(0, 0); ctx.lineTo(14, 14); ctx.lineTo(w * 0.7, 14); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(-w, 0, 6, 0, 7); ctx.fill(); }); }
  }),
  elbaf_yggdrasil: () => tile(26, '#a57f4f', (b) => {
    patches(b, 24, ['#7d5a3699', '#c9a36b99'], 60, 180);
    strokes(b, 300, 130, 9, ['#c49a6177', '#7a573677', '#dcb98066'], 0, 0.25);
    stones(b, 9, 0.5, ['#8c8577', '#a39b89', '#776f62', '#6f8f4a'], 0.46, 0.46);
    litter(b, 120, 11, ['#ffd447', '#e8912f', '#7fae45'], 0.5);
  }),
};

const cache = new Map<string, HTMLCanvasElement>();
const once = (key: string, make: () => HTMLCanvasElement) => cache.get(key) ?? (cache.set(key, make()), cache.get(key)!);
export const lushTile = (theme: MobaMapThemeId) => once(`l${theme}`, LUSH[theme] ?? LUSH.grandline_classic);
export const bareTile = (theme: MobaMapThemeId) => once(`b${theme}`, BARE[theme] ?? BARE.grandline_classic);
