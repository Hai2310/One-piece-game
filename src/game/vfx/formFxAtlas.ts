import * as THREE from 'three';

/**
 * Procedural anime glyph atlas shared by the form transformation and form aura effects.
 *
 * One 512x512 texture, a 4x4 grid of 128px cells. Each channel is a separate mask so a
 * single draw call can render cel-shaded motifs (clouds, flames, scales, rosettes ...):
 * - R: silhouette fill
 * - G: hot core / highlight
 * - B: ink outline drawn just outside the silhouette
 *
 * Built once with Canvas 2D in the browser. Under node (tests) a 1x1 data texture is
 * returned instead, so importing this module never touches the DOM.
 */
export const FORM_GLYPH = {
  Dot: 0,
  Shard: 1,
  Cloud: 2,
  Flame: 3,
  Rosette: 4,
  Scale: 5,
  Blade: 6,
  Hand: 7,
  Heart: 8,
  Petal: 9,
  Snow: 10,
  Star: 11,
  Feather: 12,
  Note: 13,
  Chain: 14,
  Ring: 15,
} as const;
export type FormGlyphId = (typeof FORM_GLYPH)[keyof typeof FORM_GLYPH];

export const FORM_ATLAS_GRID = 4;
const CELL = 128;
const OUTLINE_PX = 7;

/** GLSL helper: sample glyph `g` (0..15) of the atlas at quad uv (0..1, v up). */
export const FORM_GLYPH_GLSL = /* glsl */ `
  vec3 formGlyph(sampler2D atlas, float g, vec2 quv) {
    float col = mod(g, 4.0);
    float row = floor(g / 4.0 + 0.001);
    vec2 cuv = clamp(quv, 0.02, 0.98);
    vec2 uv = (vec2(col, 3.0 - row) + cuv) * 0.25;
    return texture2D(atlas, uv).rgb;
  }
`;

type Ctx = CanvasRenderingContext2D;

interface GlyphDef {
  /** Adds the silhouette subpaths to the current path. */
  path(c: Ctx): void;
  /** Stroke width when the silhouette is a stroke (snowflake, chain, bubble). */
  stroke?: number;
  /** Draws the hot core / highlight mask in white. */
  core(c: Ctx): void;
  /** Soft additive halo instead of a crisp fill (no outline). */
  soft?: boolean;
  /** Skip the ink outline. */
  noOutline?: boolean;
}

function circle(c: Ctx, x: number, y: number, r: number): void {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function radial(c: Ctx, x: number, y: number, r: number, stops: readonly [number, number][]): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.beginPath();
  circle(c, x, y, r);
  c.fill();
  c.fillStyle = '#fff';
}

const CLOUD_PUFFS: readonly [number, number, number][] = [
  [64, 54, 30],
  [38, 72, 24],
  [90, 68, 25],
  [52, 90, 22],
  [80, 90, 23],
  [24, 90, 14],
  [106, 88, 15],
];

function flamePath(c: Ctx, cx: number, base: number, w: number, h: number): void {
  const top = base - h;
  c.moveTo(cx, top);
  c.bezierCurveTo(cx + w * 0.42, top + h * 0.28, cx + w * 0.62, top + h * 0.5, cx + w * 0.5, top + h * 0.76);
  c.bezierCurveTo(cx + w * 0.42, base - h * 0.04, cx + w * 0.18, base, cx, base);
  c.bezierCurveTo(cx - w * 0.18, base, cx - w * 0.42, base - h * 0.04, cx - w * 0.5, top + h * 0.76);
  c.bezierCurveTo(cx - w * 0.62, top + h * 0.5, cx - w * 0.18, top + h * 0.36, cx, top);
  c.closePath();
}

function heartPath(c: Ctx, cx: number, cy: number, s: number): void {
  c.moveTo(cx, cy + s * 0.92);
  c.bezierCurveTo(cx - s * 1.25, cy + s * 0.1, cx - s * 0.95, cy - s * 0.98, cx, cy - s * 0.38);
  c.bezierCurveTo(cx + s * 0.95, cy - s * 0.98, cx + s * 1.25, cy + s * 0.1, cx, cy + s * 0.92);
  c.closePath();
}

const GLYPHS: readonly GlyphDef[] = [
  // 0 Dot: soft glow mote
  {
    soft: true,
    noOutline: true,
    path: (c) => circle(c, 64, 64, 60),
    core: (c) => radial(c, 64, 64, 26, [[0, 1], [0.6, 0.55], [1, 0]]),
  },
  // 1 Shard: crystal / rock / ice splinter
  {
    path: (c) => {
      c.moveTo(66, 6);
      c.lineTo(88, 50);
      c.lineTo(76, 100);
      c.lineTo(62, 122);
      c.lineTo(46, 92);
      c.lineTo(40, 48);
      c.closePath();
    },
    core: (c) => {
      c.beginPath();
      c.moveTo(66, 14);
      c.lineTo(74, 52);
      c.lineTo(64, 104);
      c.lineTo(60, 52);
      c.closePath();
      c.fill();
    },
  },
  // 2 Cloud: anime cumulus puff
  {
    path: (c) => {
      for (const [x, y, r] of CLOUD_PUFFS) circle(c, x, y, r);
    },
    core: (c) => {
      c.globalAlpha = 0.85;
      c.beginPath();
      for (const [x, y, r] of CLOUD_PUFFS) circle(c, x - r * 0.22, y - r * 0.3, r * 0.6);
      c.fill();
      c.globalAlpha = 1;
    },
  },
  // 3 Flame: cel flame tongue with a side flick
  {
    path: (c) => {
      flamePath(c, 62, 122, 70, 112);
      flamePath(c, 92, 104, 26, 58);
    },
    core: (c) => {
      c.beginPath();
      flamePath(c, 62, 120, 34, 62);
      c.fill();
    },
  },
  // 4 Rosette: leopard spot ring (outline channel = dark blobs, core = golden centre)
  {
    noOutline: true,
    path: (c) => {
      ellipse(c, 64, 64, 30, 26, 0.3);
      const blobs: readonly [number, number, number, number, number][] = [
        [64, 26, 17, 9, 0.1],
        [100, 50, 15, 9, 1.3],
        [96, 92, 16, 9, 2.1],
        [58, 104, 14, 9, 3.0],
        [26, 78, 15, 10, 4.3],
        [30, 40, 11, 8, 5.4],
      ];
      for (const [x, y, rx, ry, rot] of blobs) ellipse(c, x, y, rx, ry, rot);
    },
    core: (c) => {
      c.beginPath();
      ellipse(c, 64, 64, 26, 22, 0.3);
      c.fill();
    },
  },
  // 5 Scale: dragon scale with ridge
  {
    path: (c) => {
      c.moveTo(14, 34);
      c.quadraticCurveTo(64, 2, 114, 34);
      c.lineTo(112, 62);
      c.quadraticCurveTo(104, 102, 64, 124);
      c.quadraticCurveTo(24, 102, 16, 62);
      c.closePath();
    },
    core: (c) => {
      radial(c, 64, 44, 40, [[0, 0.95], [0.7, 0.35], [1, 0]]);
      c.fillRect(61, 30, 6, 80);
    },
  },
  // 6 Blade: katana, tip up, with guard and grip
  {
    path: (c) => {
      c.moveTo(70, 4);
      c.quadraticCurveTo(78, 46, 71, 90);
      c.lineTo(58, 90);
      c.quadraticCurveTo(64, 44, 70, 4);
      c.closePath();
      ellipse(c, 64, 94, 16, 5);
      c.rect(59, 98, 10, 28);
    },
    core: (c) => {
      c.lineWidth = 3;
      c.strokeStyle = '#fff';
      c.beginPath();
      c.moveTo(70, 10);
      c.quadraticCurveTo(75, 48, 69, 88);
      c.stroke();
    },
  },
  // 7 Hand: open ghost palm (Asura arms, Robin's blooming hands)
  {
    path: (c) => {
      ellipse(c, 64, 80, 23, 24);
      c.rect(52, 96, 24, 30);
      const fingers: readonly [number, number, number, number][] = [
        [47, 66, 38, 22],
        [58, 62, 54, 14],
        [70, 62, 76, 14],
        [81, 66, 92, 26],
      ];
      for (const [x0, y0, x1, y1] of fingers) {
        // capsule as a fat polygon around the bone line
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * 6;
        const ny = (dx / len) * 6;
        c.moveTo(x0 + nx, y0 + ny);
        c.lineTo(x1 + nx, y1 + ny);
        c.arc(x1, y1, 6, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, true);
        c.lineTo(x0 - nx, y0 - ny);
        c.closePath();
      }
      // thumb
      c.moveTo(44, 92);
      c.lineTo(22, 70);
      c.arc(26, 66, 6, Math.PI * 0.75, Math.PI * 1.75, false);
      c.lineTo(48, 82);
      c.closePath();
    },
    core: (c) => radial(c, 64, 82, 22, [[0, 0.9], [1, 0]]),
  },
  // 8 Heart
  {
    path: (c) => heartPath(c, 64, 68, 50),
    core: (c) => {
      c.beginPath();
      ellipse(c, 46, 50, 12, 8, -0.6);
      c.fill();
    },
  },
  // 9 Petal: sakura petal with a notch
  {
    path: (c) => {
      c.moveTo(64, 124);
      c.bezierCurveTo(22, 98, 18, 40, 48, 10);
      c.lineTo(64, 24);
      c.lineTo(80, 10);
      c.bezierCurveTo(110, 40, 106, 98, 64, 124);
      c.closePath();
    },
    core: (c) => radial(c, 64, 112, 60, [[0, 0.9], [0.5, 0.35], [1, 0]]),
  },
  // 10 Snow: six-armed snowflake
  {
    stroke: 7,
    noOutline: true,
    path: (c) => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        c.moveTo(64, 64);
        c.lineTo(64 + ca * 56, 64 + sa * 56);
        for (const d of [26, 42]) {
          const bx = 64 + ca * d;
          const by = 64 + sa * d;
          for (const s of [-1, 1]) {
            const ba = a + s * 0.75;
            c.moveTo(bx, by);
            c.lineTo(bx + Math.cos(ba) * 14, by + Math.sin(ba) * 14);
          }
        }
      }
    },
    core: (c) => radial(c, 64, 64, 22, [[0, 1], [1, 0]]),
  },
  // 11 Star: four-point sparkle
  {
    noOutline: true,
    path: (c) => {
      c.moveTo(64, 2);
      c.quadraticCurveTo(70, 58, 126, 64);
      c.quadraticCurveTo(70, 70, 64, 126);
      c.quadraticCurveTo(58, 70, 2, 64);
      c.quadraticCurveTo(58, 58, 64, 2);
      c.closePath();
    },
    core: (c) => radial(c, 64, 64, 30, [[0, 1], [0.5, 0.6], [1, 0]]),
  },
  // 12 Feather: phoenix / flamingo feather
  {
    path: (c) => {
      c.moveTo(64, 4);
      c.bezierCurveTo(98, 30, 94, 92, 64, 120);
      c.bezierCurveTo(34, 92, 30, 30, 64, 4);
      c.closePath();
    },
    core: (c) => {
      c.lineWidth = 4;
      c.strokeStyle = '#fff';
      c.beginPath();
      c.moveTo(64, 10);
      c.lineTo(64, 126);
      c.stroke();
    },
  },
  // 13 Note: eighth note (Brook)
  {
    path: (c) => {
      ellipse(c, 50, 100, 19, 13, -0.35);
      c.rect(62, 22, 7, 78);
      c.moveTo(66, 22);
      c.bezierCurveTo(84, 30, 102, 44, 92, 76);
      c.bezierCurveTo(90, 56, 80, 48, 66, 46);
      c.closePath();
    },
    core: (c) => {
      c.beginPath();
      ellipse(c, 44, 96, 7, 4, -0.35);
      c.fill();
    },
  },
  // 14 Chain: chain link (Loki unchained)
  {
    stroke: 15,
    path: (c) => {
      c.moveTo(44, 36);
      c.arc(64, 36, 20, Math.PI, 0);
      c.lineTo(84, 92);
      c.arc(64, 92, 20, 0, Math.PI);
      c.closePath();
    },
    core: (c) => {
      c.lineWidth = 4;
      c.strokeStyle = '#fff';
      c.beginPath();
      c.arc(64, 36, 15, Math.PI * 1.1, Math.PI * 1.6);
      c.stroke();
    },
  },
  // 15 Ring: bubble / donut / shock ring
  {
    stroke: 9,
    noOutline: true,
    path: (c) => circle(c, 64, 64, 50),
    core: (c) => {
      c.lineWidth = 7;
      c.strokeStyle = '#fff';
      c.beginPath();
      c.arc(64, 64, 38, Math.PI * 1.05, Math.PI * 1.45);
      c.stroke();
    },
  },
];

function drawChannel(c: Ctx, def: GlyphDef, channel: 0 | 1 | 2): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fillRect(0, 0, CELL, CELL);
  c.fillStyle = '#fff';
  c.strokeStyle = '#fff';
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (channel === 0) {
    if (def.soft) {
      radial(c, 64, 64, 62, [[0, 1], [0.22, 0.85], [0.5, 0.36], [0.78, 0.1], [1, 0]]);
      return;
    }
    c.beginPath();
    def.path(c);
    if (def.stroke) {
      c.lineWidth = def.stroke;
      c.stroke();
      // faint film inside bubbles / rings
      if (def === GLYPHS[FORM_GLYPH.Ring]) {
        c.globalAlpha = 0.22;
        c.fill();
        c.globalAlpha = 1;
      }
    } else {
      c.fill();
    }
    return;
  }

  if (channel === 1) {
    def.core(c);
    return;
  }

  if (def.noOutline && def !== GLYPHS[FORM_GLYPH.Rosette]) return;
  if (def === GLYPHS[FORM_GLYPH.Rosette]) {
    // Rosette: outline channel carries the dark spots (every blob except the centre ellipse)
    c.beginPath();
    def.path(c);
    c.fill();
    c.fillStyle = '#000';
    c.beginPath();
    ellipse(c, 64, 64, 30, 26, 0.3);
    c.fill();
    return;
  }
  c.beginPath();
  def.path(c);
  if (def.stroke) {
    c.lineWidth = def.stroke + OUTLINE_PX * 2;
    c.stroke();
    c.strokeStyle = '#000';
    c.lineWidth = def.stroke;
    c.beginPath();
    def.path(c);
    c.stroke();
  } else {
    c.lineWidth = OUTLINE_PX * 2;
    c.stroke();
    c.fillStyle = '#000';
    c.beginPath();
    def.path(c);
    c.fill();
  }
}

const CHANNELS: readonly (0 | 1 | 2)[] = [0, 1, 2];

function buildCanvasAtlas(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const size = CELL * FORM_ATLAS_GRID;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const octx = out.getContext('2d');
  const tmp = document.createElement('canvas');
  tmp.width = CELL;
  tmp.height = CELL;
  const c = tmp.getContext('2d', { willReadFrequently: true });
  if (!octx || !c) return null;

  const img = octx.createImageData(size, size);
  const dst = img.data;
  for (let i = 3; i < dst.length; i += 4) dst[i] = 255;

  for (let g = 0; g < GLYPHS.length; g++) {
    const ox = (g % FORM_ATLAS_GRID) * CELL;
    const oy = Math.floor(g / FORM_ATLAS_GRID) * CELL;
    for (const ch of CHANNELS) {
      drawChannel(c, GLYPHS[g], ch);
      const src = c.getImageData(0, 0, CELL, CELL).data;
      for (let y = 0; y < CELL; y++) {
        let si = y * CELL * 4;
        let di = ((oy + y) * size + ox) * 4 + ch;
        for (let x = 0; x < CELL; x++) {
          dst[di] = src[si];
          si += 4;
          di += 4;
        }
      }
    }
  }
  octx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(out);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 2;
  tex.name = 'form_glyph_atlas';
  tex.needsUpdate = true;
  return tex;
}

let atlas: THREE.Texture | null = null;

/** Shared glyph atlas (built lazily, never disposed: one 1 MB texture for the whole app). */
export function getFormGlyphAtlas(): THREE.Texture {
  if (atlas) return atlas;
  let built: THREE.Texture | null = null;
  try {
    built = buildCanvasAtlas();
  } catch {
    built = null;
  }
  if (!built) {
    const data = new Uint8Array([255, 255, 0, 255]);
    const fallback = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    fallback.needsUpdate = true;
    built = fallback;
  }
  atlas = built;
  return atlas;
}
