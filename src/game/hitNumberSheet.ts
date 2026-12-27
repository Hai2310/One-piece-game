/**
 * The picture sheet of the fight numbers: digits, words and small signs, painted once with Canvas 2D.
 *
 * Every channel is a mask of its own, so a single draw call can show any of them in any colours:
 * R the shape, G the ink around it, B a soft halo further out, A the light on its upper half.
 */

export const SHEET_SIZE = 1024;

/** Emphasis words, Vietnamese first. */
export const WORDS = {
  crit: ['CHÍ MẠNG!', 'CRITICAL!'],
  haki: ['HAKI BÁ VƯƠNG!', "CONQUEROR'S HAKI!"],
  ult: ['TUYỆT KỸ!', 'ULTIMATE!'],
  shatter: ['VỠ KHIÊN!', 'SHIELD BREAK!'],
  bounty: ['TIỀN TRUY NÃ!', 'BOUNTY!'],
  assist: ['HỖ TRỢ', 'ASSIST'],
  treasure: ['KHO BÁU!', 'TREASURE!'],
  tower: ['PHÁ TRỤ', 'TOWER DOWN'],
} as const;
export type Word = keyof typeof WORDS;

export const SIGNS = ['burst', 'shards', 'bolt0', 'bolt1', 'bolt2', 'coin', 'glint', 'shield', 'flame'] as const;
export type Sign = (typeof SIGNS)[number];

export const DIGITS = '0123456789+-';

/** One picture on the sheet. Sizes are in heights of a digit (or of a word's capitals). */
export interface Cell {
  u: number;
  v: number;
  us: number;
  vs: number;
  w: number;
  h: number;
  /** How far the next character starts after this one. */
  step: number;
  /** Middle of the capitals, measured from the middle of the cell (up is positive). */
  mid: number;
}

export interface Sheet {
  digits: Record<string, Cell>;
  words: Record<Word, [Cell, Cell]>;
  signs: Record<Sign, Cell>;
}

/** Sizes of a piece of text in pixels: its advance, its capitals, what sticks out above and below them. */
export interface TextBox {
  width: number;
  cap: number;
  over: number;
  under: number;
}

const DIGIT_PX = 104;
const WORD_PX = 46;
const DIGIT_PAD = 24;
const WORD_PAD = 13;
/** Every character leans this much to the right. */
const LEAN = 0.17;
const SIGN_PX: Record<Sign, readonly [number, number]> = {
  burst: [232, 216],
  shards: [216, 200],
  bolt0: [256, 128],
  bolt1: [256, 128],
  bolt2: [256, 128],
  coin: [112, 112],
  glint: [96, 96],
  shield: [96, 104],
  flame: [96, 104],
};

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface TextSlot extends Slot {
  text: string;
  px: number;
  pad: number;
  box: TextBox;
}
interface Plan {
  digits: TextSlot[];
  words: Array<{ word: Word; lang: 0 | 1; slot: TextSlot }>;
  signs: Array<{ sign: Sign; slot: Slot }>;
  used: number;
}

/** Lays everything out in rows, highest pictures first. */
export function planSheet(measure: (text: string, px: number) => TextBox): Plan {
  const plan: Plan = { digits: [], words: [], signs: [], used: 0 };
  const todo: Slot[] = [];
  const text = (value: string, px: number, pad: number): TextSlot => {
    const box = measure(value, px);
    const h = Math.ceil(box.cap + box.over + box.under + 2 * pad);
    const slot = { text: value, px, pad, box, x: 0, y: 0, w: Math.ceil(box.width + LEAN * h + 2 * pad), h };
    todo.push(slot);
    return slot;
  };
  for (const c of DIGITS) plan.digits.push(text(c, DIGIT_PX, DIGIT_PAD));
  for (const word of Object.keys(WORDS) as Word[]) {
    for (const lang of [0, 1] as const) plan.words.push({ word, lang, slot: text(WORDS[word][lang], WORD_PX, WORD_PAD) });
  }
  for (const sign of SIGNS) {
    const [w, h] = SIGN_PX[sign];
    const slot = { x: 0, y: 0, w, h };
    plan.signs.push({ sign, slot });
    todo.push(slot);
  }
  todo.sort((a, b) => b.h - a.h || b.w - a.w);
  const rows: Array<{ y: number; h: number; x: number }> = [];
  for (const slot of todo) {
    let row = rows.find((r) => r.x + slot.w <= SHEET_SIZE && slot.h <= r.h);
    if (!row) {
      row = { y: plan.used, h: slot.h, x: 0 };
      rows.push(row);
      plan.used += slot.h + 1;
    }
    slot.x = row.x;
    slot.y = row.y;
    row.x += slot.w + 1;
  }
  return plan;
}

/** Where the pictures ended up, in the units the numbers are laid out in. */
export function sheetOf(plan: Plan): Sheet {
  const cell = (s: Slot, unit: number, step: number, mid: number): Cell => ({
    u: s.x / SHEET_SIZE, v: s.y / SHEET_SIZE, us: s.w / SHEET_SIZE, vs: s.h / SHEET_SIZE,
    w: s.w / unit, h: s.h / unit, step: step / unit, mid: mid / unit,
  });
  const textCell = (s: TextSlot) => {
    const capMiddle = s.pad + s.box.over + s.box.cap / 2;
    return cell(s, s.box.cap, s.box.width, s.h / 2 - capMiddle);
  };
  const digits: Record<string, Cell> = {};
  for (const s of plan.digits) digits[s.text] = textCell(s);
  const words = {} as Record<Word, [Cell, Cell]>;
  for (const { word, lang, slot } of plan.words) (words[word] ??= [] as unknown as [Cell, Cell])[lang] = textCell(slot);
  const signs = {} as Record<Sign, Cell>;
  // Signs are placed by their own size: one unit is the height of the picture.
  for (const { sign, slot } of plan.signs) signs[sign] = cell(slot, slot.h, slot.w, 0);
  return { digits, words, signs };
}

const FAMILY = 'Oswald, "Arial Narrow", Impact, "Plus Jakarta Sans", sans-serif';
const fontOf = (px: number) => `700 ${px}px ${FAMILY}`;

type Layer = 'fill' | 'ink' | 'halo' | 'light';
const LAYERS: readonly Layer[] = ['fill', 'ink', 'halo', 'light'];
type Ctx = CanvasRenderingContext2D;

/** Small repeatable randomness: the sheet looks the same on every computer. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function paintText(c: Ctx, layer: Layer, s: TextSlot): void {
  c.transform(1, 0, -LEAN, 1, s.pad + LEAN * (s.pad + s.box.over + s.box.cap), s.pad + s.box.over + s.box.cap);
  c.font = fontOf(s.px);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  const px = s.px;
  if (layer === 'fill' || layer === 'light') {
    c.lineWidth = px * 0.035;
    c.strokeText(s.text, 0, 0);
    c.fillText(s.text, 0, 0);
    if (layer === 'light') {
      // Only the upper part shines, with a hard lower edge like a varnished sign.
      const g = c.createLinearGradient(0, -s.box.cap, 0, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.45)');
      g.addColorStop(0.47, 'rgba(255,255,255,0)');
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = g;
      c.fillRect(-px * 2, -px * 2, s.w + px * 4, px * 4);
    }
  } else if (layer === 'ink') {
    // The outline is thicker below, as if the letters were cut from a board.
    c.lineWidth = px * 0.2;
    for (const drop of [0, 0.035, 0.07]) c.strokeText(s.text, 0, px * drop);
    c.fillText(s.text, 0, 0);
  } else {
    c.shadowColor = '#fff';
    c.shadowBlur = s.pad * 0.72;
    c.lineWidth = px * 0.24;
    c.strokeText(s.text, 0, px * 0.04);
  }
}

function star(c: Ctx, cx: number, cy: number, rx: number, ry: number, points: number, inner: number, seed: number): void {
  const roll = dice(seed);
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2 + (roll() - 0.5) * 0.09;
    const r = i % 2 ? inner * (0.86 + roll() * 0.28) : 0.74 + roll() * 0.26;
    c.lineTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
  }
  c.closePath();
}

/** A forked bolt from left to right. */
function bolt(c: Ctx, w: number, h: number, seed: number, thick: number): void {
  const roll = dice(seed);
  c.lineJoin = 'miter';
  c.miterLimit = 6;
  c.lineCap = 'butt';
  const trunk: Array<[number, number]> = [];
  const steps = 9;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    trunk.push([w * (0.07 + 0.86 * t), h * (0.5 + (i % 2 ? -1 : 1) * (0.08 + roll() * 0.2) * Math.sin(Math.PI * Math.min(0.92, t + 0.08)))]);
  }
  const line = (pts: Array<[number, number]>, size: number) => {
    for (let i = 1; i < pts.length; i++) {
      const taper = 1 - Math.abs((i - 0.5) / (pts.length - 1) - 0.42) * 1.35;
      c.lineWidth = thick * size * Math.max(0.32, taper);
      c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.lineTo(pts[i][0], pts[i][1]);
      c.stroke();
      c.beginPath();
      c.arc(pts[i][0], pts[i][1], c.lineWidth * 0.5, 0, Math.PI * 2);
      c.fill();
    }
  };
  line(trunk, 1);
  for (const at of [2, 4, 5, 7]) {
    const up = roll() < 0.5 ? -1 : 1;
    const twig: Array<[number, number]> = [trunk[at]];
    let [x, y] = trunk[at];
    for (let i = 0; i < 3; i++) {
      x += w * (0.03 + roll() * 0.06) * (i === 1 ? -0.4 : 1);
      y += h * up * (0.09 + roll() * 0.07);
      if (y < h * 0.06 || y > h * 0.94) break;
      twig.push([x, y]);
    }
    if (twig.length > 1) line(twig, 0.6);
  }
}

function shieldPath(c: Ctx, w: number, h: number, inset: number): void {
  const l = w * 0.2 + inset, r = w * 0.8 - inset, t = h * 0.17 + inset, b = h * 0.86 - inset * 1.4;
  c.beginPath();
  c.moveTo(w / 2, t - h * 0.03);
  c.quadraticCurveTo(w * 0.66, t + h * 0.06, r, t + h * 0.05);
  c.quadraticCurveTo(r + w * 0.02, h * 0.62, w / 2, b);
  c.quadraticCurveTo(l - w * 0.02, h * 0.62, l, t + h * 0.05);
  c.quadraticCurveTo(w * 0.34, t + h * 0.06, w / 2, t - h * 0.03);
  c.closePath();
}

function flamePath(c: Ctx, w: number, h: number, size: number): void {
  const x = (v: number) => w * (0.5 + (v - 0.5) * size);
  const y = (v: number) => h * (0.86 + (v - 0.86) * size);
  c.beginPath();
  c.moveTo(x(0.52), y(0.12));
  c.bezierCurveTo(x(0.6), y(0.32), x(0.86), y(0.42), x(0.8), y(0.68));
  c.bezierCurveTo(x(0.76), y(0.84), x(0.62), y(0.88), x(0.5), y(0.88));
  c.bezierCurveTo(x(0.34), y(0.88), x(0.2), y(0.8), x(0.19), y(0.64));
  c.bezierCurveTo(x(0.18), y(0.52), x(0.27), y(0.46), x(0.3), y(0.34));
  c.bezierCurveTo(x(0.36), y(0.44), x(0.4), y(0.46), x(0.43), y(0.46));
  c.bezierCurveTo(x(0.48), y(0.36), x(0.45), y(0.22), x(0.52), y(0.12));
  c.closePath();
}

function paintSign(c: Ctx, layer: Layer, sign: Sign, w: number, h: number): void {
  c.lineJoin = 'round';
  const soft = (blur: number) => {
    c.shadowColor = '#fff';
    c.shadowBlur = blur;
  };
  if (sign === 'burst') {
    const size = layer === 'fill' ? 0.4 : layer === 'light' ? 0.25 : layer === 'ink' ? 0.45 : 0.4;
    if (layer === 'halo') soft(20);
    star(c, w / 2, h / 2, w * size, h * size, 15, layer === 'light' ? 0.42 : 0.56, 11);
    c.fill();
  } else if (sign === 'shards') {
    const roll = dice(29);
    if (layer === 'light') return;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + roll() * 0.3;
      const far = 0.24 + roll() * 0.17, size = 0.045 + roll() * 0.05, spin = roll() * 6.3;
      c.beginPath();
      for (let k = 0; k < 3; k++) {
        const r = size * (k === 0 ? 1.7 : 0.8);
        c.lineTo(w * (0.5 + Math.cos(a) * far + Math.cos(spin + k * 2.1) * r), h * (0.5 + Math.sin(a) * far + Math.sin(spin + k * 2.1) * r));
      }
      c.closePath();
      if (layer === 'halo') soft(12);
      if (layer !== 'fill') {
        c.lineWidth = 7;
        c.stroke();
      }
      c.fill();
    }
  } else if (sign === 'bolt0' || sign === 'bolt1' || sign === 'bolt2') {
    if (layer === 'light') return;
    if (layer === 'halo') soft(12);
    bolt(c, w, h, sign === 'bolt0' ? 5 : sign === 'bolt1' ? 17 : 43, layer === 'fill' ? 8 : layer === 'ink' ? 15 : 13);
  } else if (sign === 'coin') {
    const x = w / 2, y = h / 2 - 1, r = w * 0.37;
    c.beginPath();
    if (layer === 'light') {
      c.arc(x, y, r * 0.97, 0, Math.PI * 2);
      c.arc(x + r * 0.26, y + r * 0.3, r * 1.02, 0, Math.PI * 2, true);
      c.fill('evenodd');
      c.globalCompositeOperation = 'destination-in';
      c.beginPath();
      c.arc(x, y, r * 0.97, 0, Math.PI * 2);
      c.fill();
      return;
    }
    if (layer === 'halo') soft(9);
    if (layer === 'ink') {
      c.arc(x, y, r + 6, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(x, y + 5, r + 6, 0, Math.PI * 2);
      c.fill();
      return;
    }
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    if (layer === 'fill') {
      // The rim and the Beli sign are cut out, so the ink below draws them.
      c.globalCompositeOperation = 'destination-out';
      c.lineWidth = w * 0.03;
      c.beginPath();
      c.arc(x, y, r * 0.78, 0, Math.PI * 2);
      c.stroke();
      c.font = fontOf(w * 0.42);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('B', x, y + w * 0.02);
      c.lineWidth = w * 0.035;
      c.beginPath();
      c.moveTo(x - w * 0.01, y - r * 0.68);
      c.lineTo(x - w * 0.01, y + r * 0.68);
      c.stroke();
    }
  } else if (sign === 'glint') {
    if (layer === 'light') return;
    if (layer === 'halo') soft(12);
    const k = layer === 'fill' ? 0.36 : layer === 'ink' ? 0.38 : 0.3;
    const x = w / 2, y = h / 2, thin = 0.045;
    c.beginPath();
    c.moveTo(x, y - h * k);
    c.quadraticCurveTo(x + w * thin, y - h * thin, x + w * k, y);
    c.quadraticCurveTo(x + w * thin, y + h * thin, x, y + h * k);
    c.quadraticCurveTo(x - w * thin, y + h * thin, x - w * k, y);
    c.quadraticCurveTo(x - w * thin, y - h * thin, x, y - h * k);
    c.fill();
  } else if (sign === 'shield') {
    if (layer === 'halo') soft(8);
    shieldPath(c, w, h, layer === 'light' ? w * 0.09 : 0);
    if (layer === 'ink' || layer === 'halo') {
      c.lineWidth = 12;
      c.stroke();
    }
    c.fill();
    if (layer === 'fill') {
      c.globalCompositeOperation = 'destination-out';
      shieldPath(c, w, h, w * 0.075);
      c.lineWidth = w * 0.035;
      c.stroke();
    } else if (layer === 'light') {
      c.globalCompositeOperation = 'destination-out';
      c.fillRect(w / 2, 0, w / 2, h);
    }
  } else {
    if (layer === 'halo') soft(9);
    flamePath(c, w, h, layer === 'light' ? 0.52 : 1);
    if (layer === 'ink' || layer === 'halo') {
      c.lineWidth = 11;
      c.stroke();
    }
    c.fill();
  }
}

export interface PaintedSheet {
  sheet: Sheet;
  /** SHEET_SIZE × SHEET_SIZE × RGBA, first row at the top. */
  pixels: Uint8Array;
}

/** Fetches the letters the sheet needs; without them the browser's narrow fonts are used. */
export async function loadSheetFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  const text = DIGITS + Object.values(WORDS).flat().join('');
  try {
    await Promise.race([document.fonts.load(fontOf(48), text), new Promise((done) => setTimeout(done, 6000))]);
  } catch {
    // The fallback fonts are good enough.
  }
}

export function paintSheet(): PaintedSheet | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET_SIZE;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) return null;
  const measure = (text: string, px: number): TextBox => {
    c.font = fontOf(px);
    c.textBaseline = 'alphabetic';
    const m = c.measureText(text);
    const cap = c.measureText('8').actualBoundingBoxAscent || px * 0.8;
    return {
      width: m.width,
      cap,
      over: text.length > 1 ? Math.max(0, (m.actualBoundingBoxAscent || cap) - cap) : 0,
      under: text.length > 1 ? Math.max(0, m.actualBoundingBoxDescent || 0) : 0,
    };
  };
  const plan = planSheet(measure);
  const pixels = new Uint8Array(SHEET_SIZE * SHEET_SIZE * 4);
  const inCell = (s: Slot, paint: () => void) => {
    c.save();
    c.beginPath();
    c.rect(s.x, s.y, s.w, s.h);
    c.clip();
    c.translate(s.x, s.y);
    c.fillStyle = c.strokeStyle = '#fff';
    paint();
    c.restore();
  };
  LAYERS.forEach((layer, channel) => {
    c.clearRect(0, 0, SHEET_SIZE, SHEET_SIZE);
    for (const s of plan.digits) inCell(s, () => paintText(c, layer, s));
    for (const { slot } of plan.words) inCell(slot, () => paintText(c, layer, slot));
    for (const { sign, slot } of plan.signs) inCell(slot, () => paintSign(c, layer, sign, slot.w, slot.h));
    const read = c.getImageData(0, 0, SHEET_SIZE, SHEET_SIZE).data;
    for (let i = 3, o = channel; i < read.length; i += 4, o += 4) pixels[o] = read[i];
  });
  return { sheet: sheetOf(plan), pixels };
}
