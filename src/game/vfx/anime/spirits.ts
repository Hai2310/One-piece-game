import * as THREE from 'three';
import { FRAG_HEAD, FxField, VERT_HEAD, type FieldSpec, type FxUniforms } from './field';

/** Bodies that ride on a move. Modelled by scripts/fx_lab/spirits.py; all look along +z and are about two metres long at size 1. */
export type SpiritName = 'fist' | 'palm' | 'boot' | 'dragon' | 'hound' | 'tiger' | 'bird' | 'hawk' | 'snake' | 'shark' | 'demon' | 'ring' | 'hoof';

/** What a spirit is made of. */
export const Matter = {
  Flame: 0, Lava: 1, Ice: 2, Water: 3, Smoke: 4,
  /** Light with a bright outline: haki, gravity, lightning, gold. */ Ghost: 5,
  /** Drawn like a body: skin, haki-black arms, dough, fur. */ Flesh: 6,
  Metal: 7,
  /** Plumage of Haki: every feather dark at its root and burning along its edge. */ Plume: 8,
} as const;
export type MatterKind = (typeof Matter)[keyof typeof Matter];

const vert = VERT_HEAD + /* glsl */ `
  uniform sampler2D uNoise;
  attribute vec3 facing;
  attribute vec3 piece; // part (100 … 900: along a feather), how far out on a wing, folds above and ridges below zero
  attribute vec4 iA; // from, birth
  attribute vec4 iB; // to, life
  attribute vec4 iC; // yaw, pitch, roll, share of its life until it has arrived
  attribute vec4 iD; // size at birth and later, matter, ramp
  attribute vec4 iE; // generation + seed, strength, share of its life at which it goes, wing beats
  attribute vec4 iF; // bow upward, turns around its way, how far the back trails, ramp of the eyes
  varying vec3 vN, vE, vO;
  varying vec4 vF; // t, seed, matter, ramp
  varying vec4 vG; // age, strength, gone, trail
  varying vec3 vP; // part, ramp of the eyes, fold
  void main() {
    float age = uTime - iA.w, t = age / max(iB.w, 0.001);
    if (age < 0.0 || t >= 1.0 || iE.x < uGen) { gl_Position = GONE; return; }
    float seed = fract(iE.x), matter = iD.z, go = clamp(t / max(iC.w, 0.001), 0.0, 1.0), gone = smoothstep(iE.z, 1.0, t);
    go = mix(go, easeOut(go, 2.0), 0.6);
    vec3 at = mix(iA.xyz, iB.xyz, go);
    at.y += iF.x * 4.0 * go * (1.0 - go);
    // Springs up a little past its size, and swells while it fades.
    float size = mix(iD.x, iD.y, easeOut(age * 7.0, 3.0)) * (1.0 + 0.16 * exp(-age * 11.0) * sin(age * 34.0)) * (1.0 + 0.18 * gone);
    vec3 q = position, n = facing;
    if (iE.w > 0.0) {
      float f = sin(age * iE.w - piece.y * 1.3) * 0.75 * piece.y;
      q.y += abs(q.x) * f;
      n = normalize(n + vec3(-sign(q.x) * f, 0.0, 0.0));
    }
    float back = max(-q.z - 0.25, 0.0);
    if (iF.z > 0.0) {
      q.xy += vec2(sin(q.z * 3.4 + age * 13.0 + seed * 6.0), cos(q.z * 2.9 + age * 11.0)) * 0.1 * back * iF.z;
      q.z -= back * iF.z * 0.75;
    }
    if (matter < 0.5 || (matter > 2.5 && matter < 4.5)) q += n * (texture2D(uNoise, vec2(q.z * 0.3 + age * 1.1, q.y * 0.35 + q.x * 0.3 + seed)).r - 0.5) * 0.17;
    float cy = cos(iC.x), sy = sin(iC.x), cp = cos(iC.y), sp = sin(iC.y), a = iC.z + iF.y * age, cr = cos(a), sr = sin(a);
    vec3 F = vec3(sy * cp, sp, cy * cp), R = vec3(cy, 0.0, -sy), U = cross(F, R), X = R * cr + U * sr, Y = U * cr - R * sr;
    vec4 mv = modelViewMatrix * vec4(at + (X * q.x + Y * q.y + F * q.z) * size, 1.0);
    vN = mat3(modelViewMatrix) * (X * n.x + Y * n.y + F * n.z);
    vE = -mv.xyz;
    vO = position;
    vF = vec4(t, seed, matter, iD.w);
    vG = vec4(age, iE.y, gone, iF.z);
    vP = vec3(piece.x, iF.w, piece.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec3 vN, vE, vO;
  varying vec4 vF;
  varying vec4 vG;
  varying vec3 vP;
  void main() {
    vec3 n = normalize(vN), e = normalize(vE), o = vO;
    if (dot(n, e) < 0.0) n = -n;
    float matter = vF.z, age = vG.x, face = dot(n, e), rim = 1.0 - face, lit = dot(n, normalize(vec3(-0.4, 0.82, 0.42)));
    float flow = matter < 0.5 ? 1.5 : matter < 1.5 ? 0.12 : matter < 2.5 ? 0.0 : 0.8;
    vec2 uv = vec2(o.z * 0.36 + age * flow, o.y * 0.36 + o.x * 0.31 + vF.y);
    vec4 g = nz(uv), h = nz(uv * 2.1 + 0.37);
    float part = vP.x > 50.0 ? 0.0 : floor(vP.x + 0.5), row = vF.w, tail = vG.w > 0.0 ? (1.0 - smoothstep(-1.45, -0.35, o.z)) : 0.0;
    if (g.a * 0.75 + h.r * 0.25 < tail * 0.95 + vG.z * 1.05 - 0.02) discard;
    float hem = smoothstep(0.0, 0.12, g.a * 0.75 + h.r * 0.25 - tail * 0.95 - vG.z * 1.05);
    float k, a = 1.0, gain = 1.0;
    if (matter < 0.5) {
      k = cel(clamp(0.3 + face * 0.3 + lit * 0.16 + (g.a - 0.5) * 0.75, 0.0, 1.0), 5.0) * smoothstep(0.08, 0.3, face);
      gain = 1.07;
    } else if (matter < 1.5) {
      float melt = 1.0 - smoothstep(0.03, 0.24 + 0.3 * tail, h.b + (g.r - 0.5) * 0.24);
      k = max(cel(0.05 + 0.15 * smoothstep(-0.2, 0.9, lit), 8.0), melt * 0.82);
      k = max(k, smoothstep(0.62, 0.85, rim) * 0.55);
      gain = 1.05;
    } else if (matter < 2.5) {
      k = cel(0.24 + 0.4 * smoothstep(-0.3, 0.95, lit) + floor(h.b * 3.0) * 0.06 + (g.r - 0.5) * 0.12, 6.0);
      k = max(max(k, smoothstep(0.45, 0.7, rim) * 0.95), 0.85 * (1.0 - smoothstep(0.02, 0.06, h.b)));
    } else if (matter < 3.5) {
      float net = 1.0 - smoothstep(0.05, 0.17, h.b);
      k = max(cel(0.2 + 0.3 * smoothstep(-0.2, 0.9, lit) + (g.g - 0.5) * 0.2, 5.0) + net * 0.22, smoothstep(0.55, 0.72, rim + (g.a - 0.5) * 0.3));
      k = max(k, 1.0 - hem);
    } else if (matter < 4.5) k = cel(0.32 + 0.42 * smoothstep(-0.3, 0.9, lit) + (g.r - 0.5) * 0.45, 4.0) * mix(0.55, 1.0, smoothstep(0.12, 0.32, face));
    else if (matter < 5.5) {
      float vein = smoothstep(0.62, 0.78, g.g) * 0.35;
      a = clamp(0.42 + 0.75 * rim * rim + vein, 0.0, 1.0);
      k = cel(clamp(0.24 + 0.62 * rim + vein + 0.12 * lit, 0.0, 1.0), 6.0);
      gain = 1.06;
    } else if (matter < 6.5) {
      k = 0.26 + 0.25 * smoothstep(-0.12, 0.0, lit) + 0.18 * smoothstep(0.42, 0.52, lit) + 0.4 * smoothstep(0.84, 0.88, lit);
      k *= smoothstep(0.12, 0.27, face) * (1.0 - 0.7 * smoothstep(0.1, 0.19, vP.z));
    } else if (matter < 7.5) {
      k = 0.18 + 0.28 * smoothstep(-0.1, 0.05, lit) + 0.45 * smoothstep(0.55, 0.62, lit) * (1.0 - smoothstep(0.74, 0.8, lit)) + 0.55 * smoothstep(0.9, 0.93, lit) + 0.25 * smoothstep(0.7, 0.85, rim);
      k = max(k, 0.62 * smoothstep(0.13, 0.2, -vP.z) * smoothstep(-0.35, 0.1, lit)) * (1.0 - 0.85 * smoothstep(0.1, 0.19, vP.z));
      k *= smoothstep(0.1, 0.22, face);
    } else {
      float leaf = step(50.0, vP.x), along = clamp((vP.x - 100.0) / 800.0, 0.0, 1.0), run = fract(abs(o.x) * 0.4 - o.z * 0.14 - age * 1.45);
      k = 0.12 + 0.13 * smoothstep(-0.12, 0.02, lit) + 0.12 * smoothstep(0.5, 0.6, lit);
      k += leaf * (0.34 * smoothstep(0.35, 1.0, along) - 0.1 * (1.0 - smoothstep(0.0, 0.34, along)));
      // Light runs out over the wings.
      k += 0.24 * smoothstep(0.0, 0.1, run) * (1.0 - smoothstep(0.1, 0.42, run));
      k = max(k, mix(0.66 * smoothstep(0.62, 0.86, rim), 0.8 * smoothstep(0.22, 0.34, -vP.z) * (1.0 - 0.55 * smoothstep(0.06, 0.3, fwidth(vP.z))), leaf));
      a = 0.95;
      gain = 1.08;
    }
    if (part > 0.5) {
      if (part < 1.5) { k = 0.94; a = 1.0; row = vP.y; gain = 1.15; }
      else if (part < 2.5) { k = matter < 1.5 && matter > 0.5 ? 0.5 + 0.4 * g.a : matter < 0.5 ? 0.12 + 0.2 * g.a : 0.06; a = max(a, 0.9); }
      else if (part < 3.5) { k = matter > 0.5 && matter < 1.5 ? 0.7 + 0.2 * lit : 0.78 + 0.22 * smoothstep(-0.1, 0.3, lit); a = 1.0; }
      else { k = max(k, 0.72); a = 1.0; }
    }
    // The torn end glows a little.
    if (matter < 1.5 || matter > 7.5) k = mix(min(k + 0.25, 1.0), k, hem);
    paint(k, a * min(vG.y, 1.0), row, gain * max(vG.y, 1.0), 1.0);
  }
`;

/**
 * How deep every corner lies between its neighbours: above zero in a fold, such as between two fingers, below it on a ridge.
 * There the pen of a drawing leaves its lines.
 */
export function folds(corners: ArrayLike<number>, facing: ArrayLike<number>, index: ArrayLike<number>): Float32Array {
  const out = new Float32Array(corners.length / 3), met = new Uint8Array(out.length);
  for (let t = 0; t < index.length; t += 3) for (let i = 0; i < 3; i++) for (const j of [(i + 1) % 3, (i + 2) % 3]) {
    const a = index[t + i], b = index[t + j], x = corners[b * 3] - corners[a * 3], y = corners[b * 3 + 1] - corners[a * 3 + 1], z = corners[b * 3 + 2] - corners[a * 3 + 2];
    out[a] += (x * facing[a * 3] + y * facing[a * 3 + 1] + z * facing[a * 3 + 2]) / (Math.hypot(x, y, z) || 1);
    met[a]++;
  }
  for (let i = 0; i < out.length; i++) out[i] /= met[i] || 1;
  return out;
}

interface Entry { name: SpiritName; corners: number; index: number; at: number; big: number }
let models: Promise<Map<SpiritName, Pick<FieldSpec, 'corners' | 'index' | 'extra'>>> | undefined;

function load() {
  return (models ??= (async () => {
    const res = await fetch('/assets/fx/spirits.bin');
    if (!res.ok) throw new Error(`spirits.bin: ${res.status}`);
    const data = await res.arrayBuffer(), size = new DataView(data).getUint32(0, true), out = new Map<SpiritName, Pick<FieldSpec, 'corners' | 'index' | 'extra'>>();
    for (const e of JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as Entry[]) {
      const at = 4 + size + e.at, place = new Int16Array(data, at, e.corners * 4), turn = new Int8Array(data, at + e.corners * 8, e.corners * 4);
      const corners = new Float32Array(e.corners * 3), facing = new Float32Array(e.corners * 3), piece = new Float32Array(e.corners * 3), index = new Uint16Array(data, at + e.corners * 12, e.index);
      for (let i = 0; i < e.corners; i++) {
        for (let c = 0; c < 3; c++) {
          corners[i * 3 + c] = (place[i * 4 + c] / 32000) * e.big;
          facing[i * 3 + c] = turn[i * 4 + c] / 127;
        }
        piece[i * 3] = place[i * 4 + 3];
        piece[i * 3 + 1] = turn[i * 4 + 3] / 127;
      }
      folds(corners, facing, index).forEach((f, i) => { piece[i * 3 + 2] = f; });
      out.set(e.name, {
        corners, index,
        extra: { facing: new THREE.BufferAttribute(facing, 3), piece: new THREE.BufferAttribute(piece, 3) },
      });
    }
    return out;
  })());
}

/** The points of one body, for whoever builds something of his own from it. */
export const spiritBody = (name: SpiritName) => load().then((all) => all.get(name));

/** One field for each body, made as soon as the models have arrived. Until then moves go without them. */
export class Spirits {
  readonly fields = new Map<SpiritName, FxField>();
  readonly ready: Promise<void>;
  private closed = false;
  constructor(group: THREE.Group, uniforms: FxUniforms, before?: (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void) {
    // One empty body from the start, so that the shader can be made ready before the models are here.
    const none = (n: number) => new THREE.BufferAttribute(new Float32Array(3 * n), n);
    group.add(new FxField({ corners: [0, 0, 0, 0, 0, 0, 0, 0, 0], index: [0, 1, 2], extra: { facing: none(3), piece: none(3) }, name: 'Anime spirit', cap: 1, vecs: 6, vert, frag, order: 5, solid: true }, uniforms).mesh);
    this.ready = typeof document === 'undefined' ? Promise.resolve() : load().then((all) => {
      if (this.closed) return;
      for (const [name, body] of all) {
        // The hawk is wider than the ground that is struck: it thins out in front of a fighter.
        const veil = name === 'hawk' ? 0.72 : undefined, f = new FxField({ ...body, name: `Anime ${name}`, cap: name === 'fist' ? 32 : 16, vecs: 6, vert, frag, order: 5, solid: true, veil }, uniforms, veil ? before : undefined);
        this.fields.set(name, f);
        group.add(f.mesh);
      }
    }).catch((e) => console.warn('[fx] spirits are missing', e));
  }
  dispose(): void {
    this.closed = true;
    for (const f of this.fields.values()) f.dispose();
    this.fields.clear();
  }
}
