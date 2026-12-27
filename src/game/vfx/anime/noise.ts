import * as THREE from 'three';

/**
 * The one picture all drawn effects are made from: fire, smoke, water, brush strokes, cracks and ice.
 * It repeats without a seam, so a shader may slide and stretch it as it likes. One look into it costs a graphics card
 * far less than working the same noise out for every pixel.
 *
 *  R soft clouds · G brush fibres that run along u · B distance to the border of a cell (0 on the crack) · A torn, licking noise
 */
const SIZE = 256;

/** Random directions on a grid that closes on itself, blended smoothly between the grid points. */
function waves(cols: number, rows: number, seed: number): Float32Array {
  let s = (seed * 2654435761) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  const gx = new Float32Array(cols * rows), gy = new Float32Array(cols * rows);
  for (let i = 0; i < gx.length; i++) {
    const a = next() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const v = (y / SIZE) * rows, y0 = Math.floor(v), fy = v - y0, r0 = (y0 % rows) * cols, r1 = ((y0 + 1) % rows) * cols;
    const wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE) * cols, x0 = Math.floor(u), fx = u - x0, c0 = x0 % cols, c1 = (x0 + 1) % cols;
      const wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
      const a = gx[r0 + c0] * fx + gy[r0 + c0] * fy, b = gx[r0 + c1] * (fx - 1) + gy[r0 + c1] * fy;
      const c = gx[r1 + c0] * fx + gy[r1 + c0] * (fy - 1), d = gx[r1 + c1] * (fx - 1) + gy[r1 + c1] * (fy - 1);
      const top = a + (b - a) * wx, low = c + (d - c) * wx;
      out[y * SIZE + x] = top + (low - top) * wy;
    }
  }
  return out;
}

/** Spreads the values over the whole range, without the few extremes. */
function level(field: Float32Array, low = 0.02, high = 0.98): Float32Array {
  const sorted = Float32Array.from(field).sort(), a = sorted[Math.floor(low * (field.length - 1))], b = sorted[Math.floor(high * (field.length - 1))];
  const k = 1 / Math.max(1e-6, b - a);
  for (let i = 0; i < field.length; i++) field[i] = Math.max(0, Math.min(1, (field[i] - a) * k));
  return field;
}

function clouds(): Float32Array {
  const out = new Float32Array(SIZE * SIZE);
  for (let o = 0, n = 4, k = 1; o < 4; o++, n *= 2, k *= 0.52) {
    const w = waves(n, n, 11 + o);
    for (let i = 0; i < out.length; i++) out[i] += w[i] * k;
  }
  return level(out);
}

/** Long hairs with gaps, as a dry brush leaves them. */
function fibres(): Float32Array {
  const a = waves(2, 26, 31), b = waves(3, 58, 32), c = waves(5, 118, 33), press = waves(3, 5, 34), out = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < out.length; i++) out[i] = a[i] + b[i] * 0.75 + c[i] * 0.45 + press[i] * 0.5;
  return level(out);
}

function cells(): Float32Array {
  const n = 7, px = new Float32Array(n * n), py = new Float32Array(n * n), out = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < n * n; i++) {
    const h = Math.sin(i * 127.1 + 3.7) * 43758.5453, g = Math.sin(i * 269.5 + 8.3) * 28001.8384;
    px[i] = 0.12 + 0.76 * (h - Math.floor(h));
    py[i] = 0.12 + 0.76 * (g - Math.floor(g));
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE) * n, v = (y / SIZE) * n, cu = Math.floor(u), cv = Math.floor(v);
      let near = 9, second = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const k = ((cv + j + n) % n) * n + ((cu + i + n) % n), dx = cu + i + px[k] - u, dy = cv + j + py[k] - v, d = Math.sqrt(dx * dx + dy * dy);
          if (d < near) {
            second = near;
            near = d;
          } else if (d < second) second = d;
        }
      }
      out[y * SIZE + x] = second - near;
    }
  }
  return level(out, 0, 0.97);
}

/** Ridges bent by a slower noise: the outline of flames, torn cloth and spray. */
function tongues(): Float32Array {
  const bendX = waves(4, 4, 51), bendY = waves(4, 4, 52), sum = new Float32Array(SIZE * SIZE), out = new Float32Array(SIZE * SIZE);
  for (let o = 0, n = 5, k = 1; o < 3; o++, n *= 2, k *= 0.55) {
    const w = waves(n, n, 61 + o);
    for (let i = 0; i < sum.length; i++) sum[i] += (1 - Math.abs(w[i]) * 2.1) * k;
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, u = Math.round(x + bendX[i] * 26) & (SIZE - 1), v = Math.round(y + bendY[i] * 26) & (SIZE - 1);
      out[i] = sum[v * SIZE + u];
    }
  }
  return level(out);
}

let shared: THREE.DataTexture | undefined;
export function fxNoise(): THREE.DataTexture {
  if (shared) return shared;
  const data = new Uint8Array(SIZE * SIZE * 4);
  [clouds(), fibres(), cells(), tongues()].forEach((field, c) => {
    for (let i = 0; i < field.length; i++) data[i * 4 + c] = Math.round(field[i] * 255);
  });
  shared = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  shared.name = 'fx noise';
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.magFilter = THREE.LinearFilter;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.generateMipmaps = true;
  shared.anisotropy = 2;
  shared.needsUpdate = true;
  return shared;
}
