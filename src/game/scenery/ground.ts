import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { COAST_WAVE, coastWave, sceneryNoise } from './noise';
import { bareTile, lushTile } from './paint';

const N = 512;
const WORLD = 240;
/** Where a shadow of something one metre high ends: the sun stands to the right and in front. */
const CAST = [-0.78, -0.5] as const;

/** Painted by the map builder, read by the ground shader. R trail, G light, B home ground of a team, A shore. */
export class GroundMap {
  private readonly data = new Uint8Array(N * N * 4);
  readonly texture = new THREE.DataTexture(this.data, N, N, THREE.RGBAFormat);

  constructor() {
    for (let i = 1; i < this.data.length; i += 4) this.data[i] = 255;
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
  }

  private each(x0: number, z0: number, x1: number, z1: number, draw: (x: number, z: number, k: number) => void) {
    const at = (v: number) => ((v + WORLD / 2) / WORLD) * N - 0.5;
    const i0 = Math.max(0, Math.floor(at(x0))), i1 = Math.min(N - 1, Math.ceil(at(x1))), j0 = Math.max(0, Math.floor(at(z0))), j1 = Math.min(N - 1, Math.ceil(at(z1)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) draw(((i + 0.5) / N) * WORLD - WORLD / 2, ((j + 0.5) / N) * WORLD - WORLD / 2, (j * N + i) * 4);
    this.texture.needsUpdate = true;
  }

  private raise(k: number, v: number) { this.data[k] = Math.max(this.data[k], Math.min(1, Math.max(0, v)) * 255); }

  trail(points: ReadonlyArray<readonly [number, number]>, half: number, soft: number) {
    for (let s = 0; s < points.length - 1; s++) {
      const [ax, az] = points[s], [bx, bz] = points[s + 1], dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz || 1, r = half + soft;
      this.each(Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r, (x, z, k) => {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len));
        this.raise(k, (r - Math.hypot(x - ax - dx * t, z - az - dz * t)) / soft);
      });
    }
  }

  disc(x0: number, z0: number, r: number, soft: number) {
    this.each(x0 - r - soft, z0 - r - soft, x0 + r + soft, z0 + r + soft, (x, z, k) => this.raise(k, (r + soft - Math.hypot(x - x0, z - z0)) / soft));
  }

  home(x0: number, z0: number, r: number, soft: number) {
    this.disc(x0, z0, r, soft);
    this.each(x0 - r - soft, z0 - r - soft, x0 + r + soft, z0 + r + soft, (x, z, k) => { this.data[k + 2] = Math.max(this.data[k + 2], Math.min(1, Math.max(0, (r + soft - Math.hypot(x - x0, z - z0)) / soft)) * 255); });
  }

  /** Bank of the diagonal river: `half` metres from the middle, plus round pits in it. Grass grows on its sandbanks. */
  shore(half: number, soft: number, pits: ReadonlyArray<readonly [number, number, number]>, isle: (x: number, z: number) => number) {
    this.each(-WORLD / 2, -WORLD / 2, WORLD / 2, WORLD / 2, (x, z, k) => {
      let d = Math.abs(x - z) * Math.SQRT1_2 - half;
      for (const [px, pz, r] of pits) d = Math.min(d, Math.hypot(x - px, z - pz) - r);
      const v = Math.min(1, Math.max(0, (soft - d) / soft), Math.max(0, 1 + (isle(x, z) + 0.9) / 1.3));
      if (v <= 0) return;
      this.raise(k, v);
      this.data[k + 3] = v * 255;
    });
  }

  /** Beach all around the island, from `inner` metres outwards. */
  coast(inner: number, soft: number) {
    this.each(-WORLD / 2, -WORLD / 2, WORLD / 2, WORLD / 2, (x, z, k) => {
      const v = Math.min(1, (Math.max(Math.abs(x), Math.abs(z)) + coastWave(x, z) - inner) / soft);
      if (v <= 0) return;
      this.raise(k, v);
      this.data[k + 3] = Math.max(this.data[k + 3], v * 255);
    });
  }

  /** Soft shadow of a box or, with equal sides, of something round; it falls away from the sun. */
  shade(cx: number, cz: number, halfW: number, halfD: number, rotY: number, high: number, dark: number, round = false) {
    const c = Math.cos(rotY), s = Math.sin(rotY), soft = 0.75 + high * 0.3, reach = Math.hypot(halfW, halfD) + soft + high;
    this.each(cx - reach, cz - reach, cx + reach, cz + reach, (x, z, k) => {
      let cover = 0;
      for (let t = 0; t <= 4; t++) {
        const f = t / 4, dx = x - cx - CAST[0] * high * f, dz = z - cz - CAST[1] * high * f;
        const lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c);
        const d = round ? Math.hypot(dx, dz) - halfW : Math.hypot(Math.max(0, lx - halfW), Math.max(0, lz - halfD));
        cover = Math.max(cover, 1 - d / soft);
      }
      if (cover <= 0) return;
      cover = Math.min(1, cover);
      this.data[k + 1] = Math.min(this.data[k + 1], 255 * (1 - dark * cover * cover * (3 - 2 * cover)));
    });
  }

  dispose() { this.texture.dispose(); }
}

interface Tones { sun: number[]; shade: number[]; shore: number[]; blue: number[]; red: number[]; tile: [number, number] }
const TONES: Record<MobaMapThemeId, Tones> = {
  grandline_classic: { sun: [1.14, 1.08, 0.86], shade: [0.72, 0.86, 0.84], shore: [1.12, 1.06, 0.92], blue: [1.06, 1.02, 0.9], red: [0.6, 0.66, 0.8], tile: [13, 9] },
  wano_onigashima: { sun: [1.2, 1.12, 0.92], shade: [0.62, 0.74, 0.92], shore: [0.36, 0.25, 0.27], blue: [1.1, 0.96, 0.82], red: [0.56, 0.44, 0.58], tile: [13, 10] },
  marineford_bay: { sun: [1.1, 1.08, 1.02], shade: [0.72, 0.84, 1.0], shore: [1.3, 1.24, 1.16], blue: [0.96, 1.04, 1.12], red: [1.02, 1.02, 1.04], tile: [15, 9] },
  dressrosa_colosseum: { sun: [1.16, 1.08, 0.84], shade: [0.72, 0.84, 0.72], shore: [1.2, 1.1, 0.92], blue: [1.08, 1.02, 0.9], red: [1.02, 0.84, 0.76], tile: [13, 9] },
  egghead_future: { sun: [1.24, 1.2, 1.1], shade: [0.62, 0.7, 0.92], shore: [0.86, 0.94, 1.06], blue: [0.86, 1.0, 1.1], red: [1.06, 0.86, 1.06], tile: [14, 11] },
  elbaf_yggdrasil: { sun: [1.22, 1.1, 0.74], shade: [0.64, 0.78, 0.7], shore: [0.92, 0.96, 0.8], blue: [1.02, 1.04, 0.92], red: [0.86, 0.72, 0.62], tile: [13, 10] },
};

/** Slow cloud shadows, the same on grass, lanes and plazas. */
const CLOUDS = /* glsl */ `
  float sky = texture2D(uNoise, arenaXZ * 0.0056 + arenaTime * vec2(0.0017, 0.0009)).b;
  diffuseColor.rgb *= mix(vec3(0.7, 0.79, 0.92), vec3(1.1, 1.06, 1.0), smoothstep(0.36, 0.6, sky));`;

const passPosition = (shader: { vertexShader: string }) => {
  shader.vertexShader = `varying vec2 arenaXZ;\n${shader.vertexShader.replace('#include <project_vertex>', 'arenaXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>')}`;
};

const painted = (canvas: HTMLCanvasElement, repeat: boolean) => {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
  return tex;
};

/** The island's floor. `inlay` holds emblems painted over it (premultiplied canvas, transparent elsewhere). */
export function groundMaterial(theme: MobaMapThemeId, map: GroundMap, inlay: HTMLCanvasElement, time: { value: number }) {
  const t = TONES[theme] ?? TONES.grandline_classic, v = (n: number[]) => ({ value: new THREE.Vector3(...n) });
  const lush = painted(lushTile(theme), true), bare = painted(bareTile(theme), true), emblems = painted(inlay, false);
  emblems.premultiplyAlpha = true;
  emblems.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      arenaTime: time, uNoise: { value: sceneryNoise() }, uSplat: { value: map.texture }, uLush: { value: lush }, uBare: { value: bare }, uInlay: { value: emblems },
      uSun: v(t.sun), uShade: v(t.shade), uShore: v(t.shore), uBlue: v(t.blue), uRed: v(t.red), uTile: { value: new THREE.Vector2(1 / t.tile[0], 1 / t.tile[1]) },
    });
    passPosition(shader);
    shader.fragmentShader = `
      varying vec2 arenaXZ;
      uniform float arenaTime;
      uniform sampler2D uNoise, uSplat, uLush, uBare, uInlay;
      uniform vec3 uSun, uShade, uShore, uBlue, uRed;
      uniform vec2 uTile;
      ${COAST_WAVE}
      ${shader.fragmentShader.replace('#include <map_fragment>', `
        vec2 up = vec2(arenaXZ.x, -arenaXZ.y);
        vec4 lay = texture2D(uSplat, arenaXZ / ${WORLD}.0 + 0.5);
        float broad = texture2D(uNoise, arenaXZ * 0.0117).b, near = texture2D(uNoise, arenaXZ * 0.067).b;
        vec3 grass = texture2D(uLush, up * uTile.x).rgb, soil = texture2D(uBare, up * uTile.y).rgb;
        // the trail eats into the grass stone by stone instead of ending in a ruled line
        float edge = lay.r + (near - 0.5) * 0.62 + dot(soil - grass, vec3(0.12));
        float path = smoothstep(0.43, 0.57, edge) * step(0.004, lay.r);
        grass *= mix(uShade, uSun, smoothstep(0.32, 0.7, broad + (near - 0.5) * 0.3));
        soil *= mix(mix(vec3(1.0), uShore, lay.a), arenaXZ.x < arenaXZ.y ? uBlue : uRed, lay.b);
        vec3 floorCol = mix(grass, soil, path);
        floorCol *= 1.0 - 0.36 * smoothstep(0.3, 0.47, edge) * (1.0 - smoothstep(0.5, 0.74, edge)) * step(0.004, lay.r);
        // the beach is dark and shiny where the surf has just been
        floorCol *= mix(vec3(1.0), vec3(0.56, 0.62, 0.7), smoothstep(117.0, 119.0, max(abs(arenaXZ.x), abs(arenaXZ.y)) + coastWave(arenaXZ) + (near - 0.5) * 2.2));
        vec4 emblem = texture2D(uInlay, up / ${WORLD}.0 + 0.5);
        floorCol = mix(floorCol, pow(emblem.rgb / max(emblem.a, 0.004), vec3(2.2)), emblem.a);
        diffuseColor.rgb *= floorCol * mix(vec3(0.34, 0.4, 0.56), vec3(1.0), lay.g);
        ${CLOUDS}`)}`;
  };
  mat.customProgramCacheKey = () => 'moba-ground';
  return { mat, textures: [lush, bare, emblems] as THREE.Texture[] };
}

/** Cloud shadows and fine grain on paving that has its own texture. */
export function paintGroundLight(mat: THREE.MeshStandardMaterial, time: { value: number }) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.arenaTime = time;
    shader.uniforms.uNoise = { value: sceneryNoise() };
    passPosition(shader);
    shader.fragmentShader = `varying vec2 arenaXZ;\nuniform float arenaTime;\nuniform sampler2D uNoise;\n${shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec4 grit = texture2D(uNoise, arenaXZ * 0.113);
      diffuseColor.rgb *= 0.86 + 0.22 * grit.a + 0.08 * grit.b;
      ${CLOUDS}`)}`;
  };
}
