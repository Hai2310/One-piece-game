/**
 * The hands of the captains' duel, drawn on a canvas. A hand points to the right with its palm towards the
 * viewer; every finger is four joints, so any two poses blend into each other.
 */
import type { RpsThrow } from '../../../shared/mapDuel';

type Pt = readonly [number, number];
type Finger = readonly [Pt, Pt, Pt, Pt];

export interface HandPose {
  /** pinky, ring, middle, index */
  fingers: readonly [Finger, Finger, Finger, Finger];
  thumb: readonly [Pt, Pt, Pt];
}

const WIDTH = [18, 21, 22.5, 21.5] as const;
const BASE: readonly Pt[] = [[82, 32], [92, 11.5], [95, -11], [89, -33]];
const LONG = [62, 84, 92, 82] as const;

const straight = (i: number, deg: number): Finger => {
  const a = (deg * Math.PI) / 180, [x, y] = BASE[i], c = Math.cos(a), s = Math.sin(a), l = LONG[i];
  return [[x, y], [x + c * l * 0.42, y + s * l * 0.42], [x + c * l * 0.73, y + s * l * 0.73], [x + c * l, y + s * l]];
};
const curled = (i: number): Finger => {
  const [x, y] = BASE[i];
  return [[x - 6, y], [x + 13, y + 0.5], [x + 1, y + 1.5], [x - 33 + (i === 0 ? 5 : 0), y + 1]];
};
/** A finger knocked back out of its joint, for a blade that lost. */
const bent = (i: number, up: number): Finger => {
  const [x, y] = BASE[i];
  return [[x, y], [x + 26, y + up * 12], [x + 22, y + up * 44], [x + 2, y + up * 62]];
};

const FIST: HandPose = {
  fingers: [curled(0), curled(1), curled(2), curled(3)],
  thumb: [[24, -30], [54, -37], [84, -21]],
};
export const POSES: Record<RpsThrow | 'BROKEN' | 'LIMP', HandPose> = {
  ROCK: FIST,
  PAPER: {
    fingers: [straight(0, 17), straight(1, 5), straight(2, -5), straight(3, -15)],
    thumb: [[22, -30], [40, -68], [62, -96]],
  },
  SCISSORS: {
    fingers: [curled(0), curled(1), straight(2, 11), straight(3, -14)],
    thumb: [[24, -28], [48, -10], [74, 11]],
  },
  BROKEN: {
    fingers: [curled(0), curled(1), bent(2, 1), bent(3, -1)],
    thumb: [[24, -28], [46, -34], [66, -52]],
  },
  LIMP: {
    fingers: [straight(0, 52), straight(1, 40), straight(2, 34), straight(3, 26)],
    thumb: [[22, -26], [48, -40], [76, -36]],
  },
};

const mixPt = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export function mixPose(a: HandPose, b: HandPose, k: number): HandPose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return {
    fingers: a.fingers.map((f, i) => f.map((p, j) => mixPt(p, b.fingers[i][j], k))) as unknown as HandPose['fingers'],
    thumb: a.thumb.map((p, j) => mixPt(p, b.thumb[j], k)) as unknown as HandPose['thumb'],
  };
}

/** Opens and closes the two blades. `open` 0…1. */
export function snipPose(open: number): HandPose {
  return {
    ...POSES.SCISSORS,
    fingers: [curled(0), curled(1), straight(2, 1 + open * 15), straight(3, -3 - open * 17)],
  };
}

export interface HandLook {
  /** Sleeve of the coat and its trim. */
  coat: string;
  coatDark: string;
  trim: string;
  /** 0 = skin … 1 = the whole hand turned to black iron. */
  iron?: number;
  /** Light along the blades of the two long fingers, 0…1. */
  edge?: number;
}

const INK = '#1c0f1c';
const lerpHex = (a: string, b: string, k: number): string => {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join(',')})`;
};

function trace(c: CanvasRenderingContext2D, pts: readonly Pt[], dx = 0, dy = 0) {
  c.beginPath();
  c.moveTo(pts[0][0] + dx, pts[0][1] + dy);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const last = i === pts.length - 2;
    c.quadraticCurveTo(x + dx, y + dy, (last ? nx : (x + nx) / 2) + dx, (last ? ny : (y + ny) / 2) + dy);
  }
}

/** Draws arm, sleeve and hand with the wrist at 0,0. One unit is one pixel at scale 1; the hand is about 190 long. */
export function drawHand(c: CanvasRenderingContext2D, pose: HandPose, look: HandLook, arm = 620): void {
  const iron = Math.min(1, Math.max(0, look.iron ?? 0));
  const mid = lerpHex('#f2b287', '#2d3046', iron);
  const light = lerpHex('#ffdcb8', '#5b6284', iron);
  const dark = lerpHex('#c97a5c', '#12131f', iron);
  const shine = lerpHex('#fff3e2', '#c9d2ff', iron);
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  // forearm
  c.beginPath();
  c.moveTo(-130, -37); c.quadraticCurveTo(-50, -34, 6, -28); c.lineTo(6, 29); c.quadraticCurveTo(-50, 38, -130, 42); c.closePath();
  c.fillStyle = mid; c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.fill();
  c.save(); c.clip();
  c.fillStyle = dark; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(-140, 22); c.quadraticCurveTo(-40, 20, 12, 14); c.lineTo(12, 50); c.lineTo(-140, 54); c.fill();
  c.globalAlpha = 1; c.restore();

  // coat sleeve with a wide turned-back cuff
  const sleeve = c.createLinearGradient(0, -70, 0, 78);
  sleeve.addColorStop(0, look.coat); sleeve.addColorStop(0.62, look.coat); sleeve.addColorStop(0.64, look.coatDark); sleeve.addColorStop(1, look.coatDark);
  c.beginPath();
  c.moveTo(-arm, -72); c.quadraticCurveTo(-260, -66, -112, -54); c.lineTo(-112, 60); c.quadraticCurveTo(-260, 74, -arm, 82); c.closePath();
  c.fillStyle = sleeve; c.stroke(); c.fill();
  c.strokeStyle = look.coatDark; c.lineWidth = 5;
  for (const [x, b] of [[-190, 16], [-262, 22], [-350, 26]] as const) { c.beginPath(); c.moveTo(x, -42); c.quadraticCurveTo(x + b, -6, x - 6, 34); c.stroke(); }
  c.beginPath();
  c.moveTo(-150, -66); c.lineTo(-74, -57); c.quadraticCurveTo(-64, 2, -74, 62); c.lineTo(-150, 72); c.quadraticCurveTo(-160, 2, -150, -66); c.closePath();
  c.fillStyle = look.trim; c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(60,20,10,.35)'; c.fillRect(-170, 30, 120, 60);
  c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-86, -70); c.quadraticCurveTo(-76, 2, -86, 74); c.stroke();
  c.restore();
  for (const y of [-34, 2, 38]) {
    c.beginPath(); c.arc(-122, y, 8.5, 0, Math.PI * 2); c.fillStyle = '#fff1b8'; c.strokeStyle = INK; c.lineWidth = 4.5; c.stroke(); c.fill();
    c.beginPath(); c.arc(-124.5, y - 2.5, 2.6, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
  }

  // palm
  const palm = () => {
    c.beginPath();
    c.moveTo(-4, -28);
    c.bezierCurveTo(22, -40, 56, -50, 88, -46);
    c.bezierCurveTo(106, -42, 110, -20, 109, 0);
    c.bezierCurveTo(108, 20, 102, 42, 84, 45);
    c.bezierCurveTo(54, 50, 18, 42, -4, 29);
    c.closePath();
  };
  palm(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.fillStyle = mid; c.fill();
  c.save(); palm(); c.clip();
  c.fillStyle = light; c.beginPath(); c.ellipse(58, -14, 58, 30, 0.12, 0, Math.PI * 2); c.fill();
  c.fillStyle = dark; c.globalAlpha = 0.4; c.beginPath(); c.moveTo(-10, 22); c.quadraticCurveTo(50, 40, 112, 26); c.lineTo(112, 60); c.lineTo(-10, 60); c.fill(); c.globalAlpha = 1;
  c.strokeStyle = dark; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(84, -34); c.quadraticCurveTo(46, -26, 34, 26); c.stroke();
  c.beginPath(); c.moveTo(96, -4); c.quadraticCurveTo(66, -2, 44, 8); c.stroke();
  c.beginPath(); c.moveTo(96, 15); c.quadraticCurveTo(70, 18, 52, 26); c.stroke();
  c.restore();

  // fingers, the index finger on top
  const limb = (pts: readonly Pt[], w: number) => {
    trace(c, pts); c.strokeStyle = INK; c.lineWidth = w + 7; c.stroke();
    trace(c, pts); c.strokeStyle = mid; c.lineWidth = w; c.stroke();
    trace(c, pts, 0, w * 0.2); c.strokeStyle = dark; c.globalAlpha = 0.42; c.lineWidth = w * 0.52; c.stroke(); c.globalAlpha = 1;
    trace(c, pts, 0, -w * 0.12); c.strokeStyle = light; c.lineWidth = w * 0.56; c.stroke();
    if (iron > 0.4) { trace(c, pts, 0, -w * 0.24); c.strokeStyle = shine; c.globalAlpha = iron * 0.75; c.lineWidth = w * 0.13; c.stroke(); c.globalAlpha = 1; }
  };
  pose.fingers.forEach((f, i) => {
    const w = WIDTH[i];
    limb(f, w);
    // creases show only on a finger that is stretched out
    const reach = Math.hypot(f[3][0] - f[0][0], f[3][1] - f[0][1]) / LONG[i];
    if (reach > 0.8) {
      const nx = -(f[3][1] - f[0][1]) / (LONG[i] * reach), ny = (f[3][0] - f[0][0]) / (LONG[i] * reach);
      c.strokeStyle = dark; c.lineWidth = 2.6;
      for (const k of [1, 2] as const) { const [x, y] = f[k]; c.beginPath(); c.moveTo(x - nx * w * 0.32, y - ny * w * 0.32); c.lineTo(x + nx * w * 0.3, y + ny * w * 0.3); c.stroke(); }
    }
  });
  if (look.edge) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = look.edge;
    for (const i of [2, 3] as const) {
      const f = pose.fingers[i], out = i === 3 ? -1 : 1;
      trace(c, f, 4, out * WIDTH[i] * 0.42); c.strokeStyle = '#38e1ff'; c.lineWidth = 9; c.stroke();
      trace(c, f, 5, out * WIDTH[i] * 0.44); c.strokeStyle = '#ffffff'; c.lineWidth = 3.4; c.stroke();
    }
    c.restore();
  }
  limb([pose.thumb[0], pose.thumb[1], pose.thumb[2]], 25);
  c.restore();
}

/** An old sheet of paper with a compass drawn on it. `wrap` 0 = flat … 1 = pulled tight around a fist at 0,0. */
export function drawSheet(c: CanvasRenderingContext2D, size: number, t: number, wrap = 0): void {
  const w = size * 0.78, h = size, n = 6;
  const at = (u: number, v: number): Pt => {
    const flut = Math.sin(t * 7 + v * 3.4 + u * 2) * size * 0.035;
    const x = (u - 0.5) * w + flut, y = (v - 0.5) * h + Math.cos(t * 5 + u * 4) * size * 0.02;
    if (!wrap) return [x, y];
    const a = Math.atan2(y, x), r = size * (0.43 + 0.05 * Math.sin(a * 5 + 1) + 0.025 * Math.sin(a * 9));
    return [x + (Math.cos(a) * r - x) * wrap, y + (Math.sin(a) * r * 0.86 - y) * wrap];
  };
  const edge: Pt[] = [];
  for (let i = 0; i < n; i++) edge.push(at(i / n, 0));
  for (let i = 0; i < n; i++) edge.push(at(1, i / n));
  for (let i = 0; i < n; i++) edge.push(at(1 - i / n, 1));
  for (let i = 0; i < n; i++) edge.push(at(0, 1 - i / n));
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  c.strokeStyle = INK; c.lineWidth = Math.max(4, size * 0.035); c.stroke();
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, '#fff4d2'); g.addColorStop(0.55, '#f3d79a'); g.addColorStop(1, '#c99a57');
  c.fillStyle = g; c.fill();
  c.clip();
  const flat = 1 - wrap;
  if (flat > 0.05) {
    c.globalAlpha = flat; c.strokeStyle = '#8a5a2b'; c.lineWidth = Math.max(1.5, size * 0.014);
    c.beginPath(); [at(0.09, 0.07), at(0.91, 0.07), at(0.91, 0.93), at(0.09, 0.93)].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke();
    const [cx, cy] = at(0.5, 0.45), r = size * 0.24;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, r * 0.8, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, l = i % 2 ? r * 0.55 : r * 1.12;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.lineTo(cx + Math.cos(a + 0.5) * r * 0.2, cy + Math.sin(a + 0.5) * r * 0.2); c.lineTo(cx + Math.cos(a - 0.5) * r * 0.2, cy + Math.sin(a - 0.5) * r * 0.2); c.closePath();
      c.fillStyle = i % 2 ? '#b98342' : '#8a3b22'; c.fill();
    }
    for (const v of [0.8, 0.86]) { const a = at(0.22, v), b = at(0.78, v); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.globalAlpha = 1;
  }
  if (wrap > 0.05) {
    c.globalAlpha = wrap; c.strokeStyle = '#a8743b'; c.lineWidth = size * 0.022;
    for (const [a, b] of [[-0.9, 0.5], [-0.3, 1.2], [0.4, 2.1], [1.4, 2.9], [2.6, 3.9], [3.7, 4.9]] as const) {
      c.beginPath(); c.moveTo(Math.cos(a) * size * 0.4, Math.sin(a) * size * 0.34); c.quadraticCurveTo(Math.cos((a + b) / 2) * size * 0.1, Math.sin((a + b) / 2) * size * 0.1, Math.cos(b) * size * 0.4, Math.sin(b) * size * 0.34); c.stroke();
    }
    c.strokeStyle = '#6b3a1d'; c.lineWidth = size * 0.05; c.beginPath(); c.moveTo(-size * 0.2, -size * 0.42); c.quadraticCurveTo(-size * 0.1, 0, -size * 0.22, size * 0.42); c.stroke();
    c.strokeStyle = '#e2b06a'; c.lineWidth = size * 0.02; c.setLineDash([size * 0.04, size * 0.03]); c.stroke(); c.setLineDash([]);
    c.globalAlpha = 1;
  }
  c.restore();
}
