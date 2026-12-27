import * as THREE from 'three';

const N = 256;

/** How far the sea bites into the straight edge of the island here, 0 to 1.9 metres. The shaders below share the formula. */
export const coastWave = (x: number, z: number): number => 0.95 + 0.55 * Math.sin(x * 0.31 + z * 0.27) + 0.4 * Math.sin(x * 0.47 - z * 0.53 + 1.7);
export const COAST_WAVE = 'float coastWave(vec2 p) { return 0.95 + 0.55 * sin(p.x * 0.31 + p.y * 0.27) + 0.4 * sin(p.x * 0.47 - p.y * 0.53 + 1.7); }';

let shared: THREE.DataTexture | null = null;

/** Small repeatable random generator, so every player sees the same map. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clouds(out: Float32Array, cells: number, octaves: number, rand: () => number) {
  let amp = 0.5, sum = 0;
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const lattice = Float32Array.from({ length: cells * cells }, rand), k = cells / N;
    for (let y = 0; y < N; y++) {
      const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < N; x++) {
        const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
        const a = lattice[r0 + x0] + (lattice[r0 + x1] - lattice[r0 + x0]) * sx;
        out[y * N + x] += amp * (a + (lattice[r1 + x0] + (lattice[r1 + x1] - lattice[r1 + x0]) * sx - a) * sy);
      }
    }
    sum += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
}

/**
 * One repeating texture feeds every painted surface of the map, instead of noise computed per pixel:
 * R distance to the nearest cell centre, G distance to the cell border, B soft clouds, A fine clouds.
 */
export function sceneryNoise(): THREE.DataTexture {
  if (shared) return shared;
  const rand = seeded(90210), cells = 8, size = N / cells, data = new Uint8Array(N * N * 4);
  const cx = Float32Array.from({ length: cells * cells }, (_, i) => ((i % cells) + 0.12 + rand() * 0.76) * size);
  const cy = Float32Array.from({ length: cells * cells }, (_, i) => (Math.floor(i / cells) + 0.12 + rand() * 0.76) * size);
  const soft = new Float32Array(N * N), fine = new Float32Array(N * N);
  clouds(soft, 4, 4, rand);
  clouds(fine, 16, 3, rand);
  for (let y = 0; y < N; y++) {
    const gy = Math.floor(y / size);
    for (let x = 0; x < N; x++) {
      const gx = Math.floor(x / size);
      let near = 1e9, next = 1e9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const c = ((gy + j + cells) % cells) * cells + ((gx + i + cells) % cells);
        let dx = Math.abs(cx[c] - x), dy = Math.abs(cy[c] - y);
        if (dx > N / 2) dx = N - dx;
        if (dy > N / 2) dy = N - dy;
        const d = dx * dx + dy * dy;
        if (d < near) { next = near; near = d; } else if (d < next) next = d;
      }
      const f1 = Math.sqrt(near) / size, f2 = Math.sqrt(next) / size, k = (y * N + x) * 4;
      data[k] = Math.min(255, f1 * 230);
      data[k + 1] = Math.min(255, (f2 - f1) * 255);
      data[k + 2] = soft[y * N + x] * 255;
      data[k + 3] = fine[y * N + x] * 255;
    }
  }
  shared = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping;
  shared.minFilter = THREE.LinearMipmapLinearFilter;
  shared.magFilter = THREE.LinearFilter;
  shared.generateMipmaps = true;
  shared.needsUpdate = true;
  return shared;
}
