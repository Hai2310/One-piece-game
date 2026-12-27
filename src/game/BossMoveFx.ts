import * as THREE from 'three';
import { BOSS_MOVES, type BossKind, type BossMoveNet, type BossMoveSpec, type CampKind } from '../../shared/bossMoves';

/**
 * Everything the monsters draw around themselves: the whirlpool a river boss rises from, the marked
 * area of an announced attack, and the water, tentacles, waves, lava or dust when it lands.
 * All shapes are animated in the vertex shader; hidden pools cost no draw call.
 */
const TAU = Math.PI * 2;
const SPLASH_CAP = 30;
const TENTACLE_CAP = 9;
const SPOUT_CAP = 30;
const MARK_CAP = 10;

/** What gets thrown up. The number picks the colours in `palette()` below. */
export const FX_INK = { water: 0, violet: 1, teal: 2, molten: 3, storm: 4, lava: 5, ice: 6, dust: 7 } as const;

export function monsterInk(who: BossKind | CampKind, stage = 1): number {
  if (who === 'kraken') return stage >= 3 ? FX_INK.molten : stage === 2 ? FX_INK.teal : FX_INK.violet;
  if (who === 'sea_king') return stage >= 2 ? FX_INK.storm : FX_INK.water;
  return who === 'red_buff' ? FX_INK.lava : who === 'blue_buff' ? FX_INK.ice : FX_INK.dust;
}

/** Runs in the vertex shader: an instance has one set of colours. Linear values. */
const PALETTE = /* glsl */ `
  varying vec3 vDeep, vMid, vPale, vTip;
  void palette(float k) {
    vDeep = vec3(0.00, 0.20, 0.68); vMid = vec3(0.03, 0.50, 0.95); vPale = vec3(0.39, 0.88, 1.00); vTip = vec3(1.0);
    if (k > 6.5) { vDeep = vec3(0.15, 0.075, 0.03); vMid = vec3(0.40, 0.24, 0.10); vPale = vec3(0.72, 0.53, 0.29); vTip = vec3(0.95, 0.84, 0.62); }
    else if (k > 5.5) { vDeep = vec3(0.02, 0.20, 0.50); vMid = vec3(0.17, 0.60, 0.92); vPale = vec3(0.70, 0.94, 1.00); }
    else if (k > 4.5) { vDeep = vec3(0.26, 0.012, 0.0); vMid = vec3(0.92, 0.13, 0.01); vPale = vec3(1.00, 0.55, 0.07); vTip = vec3(1.0, 0.93, 0.60); }
    else if (k > 3.5) { vDeep = vec3(0.045, 0.07, 0.42); vMid = vec3(0.14, 0.33, 0.95); vPale = vec3(0.62, 0.84, 1.00); }
    else if (k > 2.5) { vDeep = vec3(0.075, 0.0, 0.012); vMid = vec3(0.55, 0.02, 0.025); vPale = vec3(1.00, 0.44, 0.04); vTip = vec3(1.0, 0.88, 0.50); }
    else if (k > 1.5) { vDeep = vec3(0.00, 0.075, 0.13); vMid = vec3(0.00, 0.33, 0.34); vPale = vec3(0.13, 0.90, 0.62); vTip = vec3(0.90, 1.0, 0.95); }
    else if (k > 0.5) { vDeep = vec3(0.17, 0.04, 0.55); vMid = vec3(0.48, 0.16, 0.92); vPale = vec3(0.90, 0.56, 1.00); }
  }`;

const NOISE = /* glsl */ `
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }`;

// ------------------------------------------------------------------ whirlpool

/** Where each body rises through the water: x, z, radius in the boss's own space (it looks along +z). */
const COLLARS: Record<'kraken' | 'sea_king', Array<[number, number, number]>> = {
  kraken: [[0, -0.2, 2.75], [2.2, 1.5, 1.0], [-2.2, 1.5, 1.0], [2.4, -1.6, 1.0], [-2.4, -1.6, 1.0]],
  sea_king: [[1.55, -2.9, 1.4], [-2.6, -3.75, 1.25], [-6.8, -1.6, 1.12], [3.85, -4.55, 1.05], [7.05, -1.85, 0.94], [5.95, 0.75, 0.82]],
};

const whirlVertex = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const whirlFragment = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uYaw, uAwake, uRadius, uBody;
  uniform vec3 uDeep, uMid, uFoam, uGold;
  uniform vec3 uCollar[6];
  uniform int uCollars;
  ${NOISE}
  void main() {
    float r = length(vP) / uRadius;
    if (r > 1.0) discard;
    float a = atan(vP.y, vP.x);
    float turn = a + 2.6 * log(r + 0.10) + uTime * 0.55;
    float grain = vnoise(vec2(turn * 2.2, r * 7.0 + uTime * 0.35));
    // spiral arms of foam, thinner towards the rim
    float arm = sin(turn * 4.0 + grain * 2.4);
    float wide = smoothstep(0.60, 0.66, arm) * smoothstep(0.92, 0.55, r);
    float foam = smoothstep(0.925, 0.955, arm) * smoothstep(0.96, 0.62, r) * 0.9;
    foam = max(foam, smoothstep(0.965, 0.985, sin(turn * 9.0 - uTime * 0.7 + grain * 3.0)) * smoothstep(0.9, 0.5, r) * 0.6);
    vec3 col = mix(uMid, uDeep, smoothstep(0.95, 0.35, r + (grain - 0.5) * 0.10));
    col = mix(col, uDeep * 0.62, step(r + (grain - 0.5) * 0.08, 0.42));
    col = mix(col, mix(uMid, uFoam, 0.25), wide * 0.6);
    // water breaks white around every part of the body
    float c = cos(uYaw), s = sin(uYaw);
    vec2 q = vec2(vP.x * c - vP.y * s, vP.x * s + vP.y * c);
    float white = 0.0;
    for (int i = 0; i < 6; i++) {
      if (i >= uCollars) break;
      vec2 d2 = q - uCollar[i].xy;
      float d = length(d2) - uCollar[i].z * uBody;
      float wob = 0.10 * sin(atan(d2.y, d2.x) * 7.0 + uTime * 3.0 + float(i));
      white = max(white, smoothstep(0.42, 0.30, d + wob) * smoothstep(-0.95, -0.55, d - wob * 2.0));
      white = max(white, 0.75 * smoothstep(0.07, 0.03, abs(d + wob - 0.55 - 0.45 * fract(uTime * 0.7 + float(i) * 0.37))) * (1.0 - fract(uTime * 0.7 + float(i) * 0.37)));
    }
    float gold = uAwake * smoothstep(0.955, 0.985, sin(turn * 4.0 + grain * 5.0 + uTime * 1.5)) * smoothstep(0.98, 0.7, r);
    float rim = smoothstep(0.035, 0.015, abs(r - 0.90 - 0.018 * sin(a * 9.0 + uTime * 1.6))) * (0.55 + 0.45 * sin(a * 5.0 - uTime));
    foam = max(max(foam, white), rim * 0.8);
    col = mix(col, uFoam, clamp(foam, 0.0, 1.0));
    col = mix(col, uGold, gold);
    float alpha = smoothstep(1.0, 0.74, r) * 0.80;
    alpha = max(alpha, max(foam * 0.95, gold) * smoothstep(1.0, 0.95, r));
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }`;

/** Deep water, shallow water, foam, glints. */
const POOL_LOOKS: Record<'kraken' | 'sea_king', Record<1 | 2 | 3, [number, number, number, number]>> = {
  kraken: { 1: [0x24106b, 0x3f6fe0, 0xf3ecff, 0xff5fd0], 2: [0x03303f, 0x17a39c, 0xe6fff6, 0x4dffc8], 3: [0x2c0310, 0x93162a, 0xffdca0, 0xffb52e] },
  sea_king: { 1: [0x063a7d, 0x12a5cf, 0xeafcff, 0xffc93a], 2: [0x141c66, 0x4a7df0, 0xffffff, 0xffd25a], 3: [0x141c66, 0x4a7df0, 0xffffff, 0xffd25a] },
};

export class BossWhirlpool {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor(private readonly kind: 'kraken' | 'sea_king') {
    const look = POOL_LOOKS[kind][1];
    const radius = 11;
    const geo = new THREE.CircleGeometry(radius, 48);
    geo.rotateX(-Math.PI / 2);
    const collars = COLLARS[kind].map(([x, z, r]) => new THREE.Vector3(x, z, r));
    while (collars.length < 6) collars.push(new THREE.Vector3(0, 0, -9));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uYaw: { value: 0 }, uAwake: { value: 0 }, uRadius: { value: radius }, uBody: { value: 1 },
        uDeep: { value: new THREE.Color(look[0]) },
        uMid: { value: new THREE.Color(look[1]) },
        uFoam: { value: new THREE.Color(look[2]) },
        uGold: { value: new THREE.Color(look[3]) },
        uCollar: { value: collars }, uCollars: { value: COLLARS[kind].length },
      },
      vertexShader: whirlVertex,
      fragmentShader: whirlFragment,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'BossWhirlpool';
    this.mesh.position.y = 0.1;
    this.mesh.renderOrder = 4;
    this.mesh.frustumCulled = false;
  }

  /** The water takes the colours of the boss's form. */
  wear(stage: 1 | 2 | 3): void {
    const u = this.mat.uniforms;
    [u.uDeep, u.uMid, u.uFoam, u.uGold].forEach((c, i) => (c.value as THREE.Color).setHex(POOL_LOOKS[this.kind][stage][i]));
  }

  /** `body` 0..1: how much of the boss still stands in the water. */
  update(dt: number, yaw: number, stirred: boolean, awake: boolean, body = 1): void {
    const u = this.mat.uniforms;
    u.uTime.value += dt * (stirred ? 2.1 : 1);
    u.uYaw.value = yaw;
    u.uBody.value = body;
    u.uAwake.value = THREE.MathUtils.damp(u.uAwake.value, awake ? 1 : 0, 3, dt);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

// ------------------------------------------------------------------ marked areas

const markVertex = /* glsl */ `
  attribute vec2 aP;
  varying vec2 vP;
  void main() { vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** vP: disc -1..1, or (across -1..1, along 0..1) for a lane. */
const markFragment = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uFill, uShow, uLane, uAspect;
  uniform vec3 uTint;
  void main() {
    vec3 hot = vec3(1.0, 0.045, 0.03);
    float edge, fill, pattern;
    if (uLane > 0.5) {
      float ex = 1.0 - abs(vP.x), ey = min(vP.y, 1.0 - vP.y) * uAspect;
      edge = min(ex, ey);
      fill = smoothstep(uFill + 0.012, uFill - 0.012, vP.y);
      float chev = fract(vP.y * uAspect * 0.42 + abs(vP.x) * 0.32 - uTime * 1.7);
      pattern = smoothstep(0.62, 0.68, chev) * smoothstep(0.98, 0.92, chev) * smoothstep(0.10, 0.22, ex);
    } else {
      float r = length(vP), a = atan(vP.y, vP.x);
      edge = 1.0 - r;
      if (edge < 0.0) discard;
      fill = smoothstep(uFill + 0.02, uFill - 0.02, r);
      float spiral = sin(a * 3.0 + 6.5 * log(r + 0.12) + uTime * 5.0);
      pattern = smoothstep(0.55, 0.68, spiral) * smoothstep(0.10, 0.26, edge) * smoothstep(0.08, 0.2, r);
      // notched rim, turning
      float notch = step(0.24, fract(a / 6.2831853 * 14.0 + uTime * 0.35));
      edge = mix(edge, max(edge, 0.10), (1.0 - notch) * step(edge, 0.10));
    }
    float rim = smoothstep(0.075, 0.055, edge) ;
    float ink = smoothstep(0.125, 0.105, edge) * (1.0 - rim);
    float late = smoothstep(0.80, 1.0, uFill);
    vec3 col = mix(vec3(0.34, 0.0, 0.03), hot, fill);
    col = mix(col, mix(uTint, vec3(1.0, 0.75, 0.3), 0.35), pattern * 0.6);
    float alpha = mix(0.46, 0.78, fill) + pattern * 0.12;
    col = mix(col, vec3(0.10, 0.02, 0.06), ink * 0.8); alpha = max(alpha, ink * 0.75);
    col = mix(col, mix(vec3(1.0, 0.86, 0.36), vec3(1.0), late), rim); alpha = max(alpha, rim * 0.98);
    col = mix(col, vec3(1.0, 0.95, 0.85), late * 0.28 * (0.5 + 0.5 * sin(uTime * 42.0)));
    gl_FragColor = vec4(col, alpha * uShow);
    #include <colorspace_fragment>
  }`;

interface Mark {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  lane: boolean;
}

/** Flat grid whose heights follow the ground: rings x spokes for a disc, across x along for a lane. */
function markGeometry(lane: boolean): THREE.BufferGeometry {
  const [m, n] = lane ? [4, 18] : [5, 40];
  const p: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= m; i++) {
    for (let k = 0; k <= n; k++) {
      if (lane) p.push((i / m) * 2 - 1, k / n);
      else p.push((i / m) * Math.cos((k / n) * TAU), (i / m) * Math.sin((k / n) * TAU));
    }
  }
  for (let i = 0; i < m; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * (n + 1) + k;
      idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('aP', new THREE.Float32BufferAttribute(p, 2));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((p.length / 2) * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx);
  return geo;
}

// ------------------------------------------------------------------ splashes, tentacles, beam, wave

const TOON = /* glsl */ `
  float bands(float l) { return l > 0.62 ? 1.0 : l > 0.28 ? 0.80 : 0.56; }`;

/** Crown of water: position = (angle, height 0..1, 0). iA: xyz + birth, iB: radius, height, life, ink + seed. */
const splashVertex = /* glsl */ `
  attribute vec4 iA, iB;
  uniform float uTime;
  varying vec2 vS; varying float vQ, vSeed;
  ${NOISE}
  ${PALETTE}
  void main() {
    float q = clamp((uTime - iA.w) / iB.z, 0.0, 1.0);
    float a = position.x, v = position.y;
    vSeed = fract(iB.w);
    palette(floor(iB.w));
    float s = vSeed * 40.0;
    float spike = 0.80 + 0.26 * sin(a * 5.0 + s) + 0.17 * sin(a * 8.0 - s * 1.7) + 0.06 * sin(a * 13.0 + s * 2.3);
    float grow = 1.0 - pow(1.0 - q, 3.0);
    float up = sin(3.1416 * pow(q, 0.62));
    float r = iB.x * (0.30 + 0.70 * grow) * (1.0 + v * 0.06 + v * v * (0.16 + 0.36 * q) * spike);
    float y = iB.y * spike * up * sin(v * (1.55 + 0.75 * q));
    vS = vec2(a, v); vQ = q;
    gl_Position = q >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(iA.xyz + vec3(cos(a) * r, y, sin(a) * r), 1.0);
  }`;

const splashFragment = /* glsl */ `
  varying vec2 vS; varying float vQ, vSeed;
  varying vec3 vDeep, vMid, vPale, vTip;
  ${NOISE}
  void main() {
    float n = vnoise(vec2(vS.x * 3.6 + vSeed * 7.0, vS.y * 2.4 - vQ * 3.0));
    float gone = vQ * 1.25 - 0.40 + 0.22 * vS.y;
    if (n < gone) discard;
    float streak = vnoise(vec2(vS.x * 9.0, vS.y * 1.2 - vQ * 5.0 + vSeed * 3.0));
    vec3 col = mix(vDeep, vMid, step(0.36, streak + vS.y * 0.22));
    col = mix(col, vPale, step(0.74, streak * 0.55 + vS.y * 0.55));
    col = mix(col, vTip, step(0.84, vS.y + 0.22 * (streak - 0.5)));
    col = mix(col, vTip, smoothstep(0.075, 0.045, n - gone) * step(0.3, vQ));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/**
 * Column of water that carries somebody up and sinks away again: position = (angle, 0..1 up, 0).
 * iA: xyz + birth, iB: radius, height, life, ink + seed.
 */
const spoutVertex = /* glsl */ `
  attribute vec4 iA, iB;
  uniform float uTime;
  varying vec2 vS; varying float vQ, vSeed, vLit, vRim;
  ${PALETTE}
  void main() {
    float q = (uTime - iA.w) / iB.z;
    float a = position.x, v = position.y;
    float seed = fract(iB.w), turn = uTime * 2.6 + seed * 40.0;
    // the head keeps pace with the flight of whoever stands on it
    float top = iB.y * sin(3.1416 * clamp(q, 0.0, 1.0));
    // a foot spread over the ground, a slim waist, a head that curls over in five tongues
    float foot = 1.0 - smoothstep(0.0, 0.28, v), head = smoothstep(0.68, 1.0, v), curl = smoothstep(0.86, 1.0, v);
    float tongue = sin(a * 5.0 + seed * 30.0 + turn * 0.5);
    float w = 0.64 + 0.85 * foot * foot + 0.14 * smoothstep(0.3, 0.7, v) + head * (0.60 + 0.24 * tongue);
    w *= 1.0 + 0.06 * sin(a * 3.0 + v * 5.0 - turn * 2.0);
    w *= smoothstep(0.0, 0.10, q) * (1.0 - 0.5 * smoothstep(0.80, 1.0, q));
    float sway = 0.16 * sin(v * 3.4 - uTime * 5.0 + seed * 20.0) * v * (1.0 - v) * 4.0;
    vec3 n = vec3(cos(a), 0.0, sin(a));
    float y = top * min(1.0, v / 0.88) - curl * curl * (0.46 + 0.24 * tongue) * iB.x;
    vec3 p = iA.xyz + n * (w * iB.x) + vec3(sway, max(y, 0.02), sway * 0.6);
    vS = vec2(a, v); vQ = q; vSeed = seed; palette(floor(iB.w));
    vec3 e = cameraPosition - p; e.y = 0.0;
    vRim = abs(dot(n, normalize(e)));
    vLit = dot(n, vec3(-0.55, 0.0, 0.835));
    gl_Position = q >= 1.0 || q <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

const spoutFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vS; varying float vQ, vSeed, vLit, vRim;
  varying vec3 vDeep, vMid, vPale, vTip;
  void main() {
    float a = vS.x, v = vS.y, s = vSeed * 40.0;
    // it falls apart from the head down, in long tears
    float gone = smoothstep(0.74, 1.0, vQ) * (0.80 + 0.5 * v);
    float tear = 0.5 + 0.32 * sin(a * 3.0 + v * 6.0 - uTime * 4.0 + s) + 0.18 * sin(a * 7.0 - v * 5.0 + s);
    if (tear < gone) discard;
    // long folds that wind upwards, three flat tones by the light
    float fold = 0.60 * sin(a * 3.0 + v * 4.5 - uTime * 6.5 + s) + 0.40 * sin(a * 5.0 - v * 2.5 - uTime * 8.0 + s * 1.7);
    float shade = vLit * 0.62 + fold * 0.36;
    vec3 col = mix(vDeep, vMid, step(-0.30, shade));
    col = mix(col, vPale, step(0.42, shade));
    // bright threads run up along the folds
    float thread = sin(a * 4.0 + v * 7.0 - uTime * 5.0 + s);
    col = mix(col, vTip, step(0.955, thread) * step(0.16, v));
    col = mix(col, vDeep * 0.5, step(vRim, 0.15) * step(v, 0.84));
    // foam: the rim of the head and the ring on the ground
    col = mix(col, vTip, step(0.925, v + 0.022 * sin(a * 9.0 + uTime * 7.0 + s)));
    col = mix(col, vTip, step(v, 0.045 + 0.022 * sin(a * 6.0 - uTime * 5.0 + s)));
    col = mix(col, vTip, step(tear - gone, 0.06) * step(0.76, vQ));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** Arm out of the ground: position = (cos, 0..1 along, sin). iA: xyz + birth, iB: length, life, ink + seed, yaw. */
const tentacleVertex = /* glsl */ `
  attribute vec4 iA, iB;
  uniform float uTime, uInk;
  varying vec3 vN, vV; varying vec2 vT; varying float vSide, vForm;
  float bend(float s, float hook, float t, float seed) {
    return hook * s * s + sin(t * 7.0 + seed * 20.0 - s * 4.5) * 0.30 * s;
  }
  void main() {
    float age = uTime - iA.w, life = iB.y, seed = fract(iB.z);
    vForm = floor(iB.z);
    float q = age / life;
    float rise = 1.0 - pow(1.0 - clamp(age / 0.20, 0.0, 1.0), 3.0);
    rise += 0.10 * sin(clamp(age / 0.45, 0.0, 1.0) * 3.1416);
    float sink = smoothstep(0.66, 1.0, q);
    float hook = mix(-1.1, 3.4, smoothstep(0.10, 0.46, age)) + 1.4 * sink;
    float s = position.y;
    vec2 p = vec2(0.0); vec2 dir = vec2(0.0, 1.0);
    float ds = s / 12.0;
    for (int i = 0; i < 12; i++) {
      float b = bend((float(i) + 0.5) * ds, hook, age, seed);
      dir = vec2(sin(b), cos(b));
      p += dir * ds;
    }
    float len = iB.x;
    float rad = len * (0.115 * pow(1.0 - s, 0.72) + 0.006) * (1.0 + 0.05 * sin(s * 60.0));
    vec3 fwd = vec3(sin(iB.w), 0.0, cos(iB.w)), side = vec3(cos(iB.w), 0.0, -sin(iB.w));
    vec3 inner = fwd * dir.y - vec3(0.0, dir.x, 0.0);
    vec3 n = normalize(side * position.x + inner * position.z);
    vec3 w = iA.xyz + fwd * (p.x * len) + vec3(0.0, p.y * len * rise - len * (0.10 + 1.05 * sink), 0.0) + n * (rad + uInk);
    vN = n; vT = vec2(s, position.z); vSide = position.x;
    vec4 mv = viewMatrix * vec4(w, 1.0);
    vV = normalize(cameraPosition - w);
    gl_Position = q >= 1.0 || age < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  }`;

const tentacleFragment = /* glsl */ `
  uniform float uInk;
  varying vec3 vN, vV; varying vec2 vT; varying float vSide, vForm;
  ${TOON}
  void main() {
    if (uInk > 0.0) { gl_FragColor = vec4(0.035, 0.015, 0.06, 1.0); return; }
    vec3 n = normalize(vN);
    float light = bands(dot(n, normalize(vec3(0.4, 0.8, 0.45))) * 0.5 + 0.5);
    float teal = step(1.5, vForm) * step(vForm, 2.5), molten = step(2.5, vForm);
    vec3 root = mix(mix(vec3(0.115, 0.020, 0.36), vec3(0.0, 0.055, 0.13), teal), vec3(0.030, 0.003, 0.010), molten);
    vec3 tip = mix(mix(vec3(0.50, 0.05, 0.62), vec3(0.0, 0.30, 0.31), teal), vec3(0.30, 0.010, 0.016), molten);
    vec3 mark = mix(mix(vec3(0.62, 0.30, 0.98), vec3(0.08, 0.90, 0.62), teal), vec3(1.0, 0.36, 0.03), molten);
    vec3 back = mix(root, tip, smoothstep(0.0, 0.85, vT.x));
    vec2 ring = vec2(fract(vT.x * 6.0) - 0.5, vSide * 1.1);
    float d = length(ring * vec2(0.62, 1.0));
    back = mix(back, mark, smoothstep(0.05, 0.03, abs(d - 0.22)) * step(vT.y, 0.1));
    float belly = smoothstep(0.18, 0.36, vT.y);
    vec3 under = mix(vec3(0.98, 0.44, 0.40), vec3(1.0, 0.72, 0.46), smoothstep(0.35, 0.85, vT.y));
    under = mix(under, under * vec3(1.0, 0.72, 0.30), molten);
    vec2 cup = vec2(fract(vT.x * 11.0) - 0.5, (abs(vSide) - 0.42) * 1.5);
    float c = length(cup);
    under = mix(under, vec3(0.30, 0.05, 0.24), smoothstep(0.30, 0.26, c));
    under = mix(under, vec3(0.86, 0.36, 0.44), smoothstep(0.17, 0.13, c));
    vec3 col = mix(back, under, belly) * light;
    col += mix(mix(vec3(0.35, 0.22, 0.62), vec3(0.08, 0.44, 0.40), teal), vec3(0.95, 0.30, 0.04), molten) * smoothstep(0.32, 0.12, dot(n, normalize(vV))) * 0.5;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** Jet of water along +z, unit length: position = (cos, sin, 0..1). */
const beamVertex = /* glsl */ `
  uniform float uTime, uGrow, uFade;
  varying vec2 vB; varying float vF;
  void main() {
    float z = min(position.z, uGrow);
    float w = mix(0.34, 1.0, smoothstep(0.0, 0.55, z)) * (1.0 - uFade * 0.8);
    float a = atan(position.y, position.x);
    w *= 1.0 + 0.16 * sin(a * 2.0 + z * 26.0 - uTime * 34.0) + 0.07 * sin(z * 70.0 - uTime * 60.0);
    vec3 p = vec3(position.xy * w, z);
    vB = vec2(a, z);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * vec3(position.xy, 0.0));
    vF = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;

const beamFragment = /* glsl */ `
  uniform float uTime, uFade, uStorm;
  varying vec2 vB; varying float vF;
  ${NOISE}
  void main() {
    float n = vnoise(vec2(vB.x * 3.2 + vB.y * 5.0, vB.y * 4.5 - uTime * 11.0)) * 0.6 + vnoise(vec2(vB.x * 7.0 + vB.y * 9.0 + 3.0, vB.y * 9.0 - uTime * 19.0)) * 0.4;
    if (n < uFade * 1.1) discard;
    float wind = sin(vB.x * 2.0 + vB.y * 26.0 - uTime * 34.0);
    vec3 col = mix(vec3(0.01, 0.20, 0.72), vec3(0.06, 0.07, 0.50), uStorm);
    col = mix(col, mix(vec3(0.02, 0.52, 0.98), vec3(0.20, 0.34, 1.0), uStorm), step(0.36, n + wind * 0.12));
    col = mix(col, mix(vec3(0.30, 0.90, 1.0), vec3(0.72, 0.84, 1.0), uStorm), step(0.58, n + wind * 0.10));
    col = mix(col, vec3(1.0), step(0.86, vF + (n - 0.5) * 0.34));
    col = mix(col, vec3(1.0), step(0.80, n + smoothstep(0.75, 1.0, vB.y) * 0.25));
    col = mix(col, vec3(0.01, 0.06, 0.26), smoothstep(0.30, 0.16, vF));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** Breaking wave that runs once around the boss: position = (angle, 0..1 across the wave, 0). */
const waveVertex = /* glsl */ `
  uniform float uQ, uRadius;
  varying vec2 vW; varying float vTrail;
  void main() {
    float a = position.x, v = position.y;
    float head = 1.95 - uQ * 9.5;
    float trail = mod(a - head, 6.2831853) / 6.2831853;
    float tall = pow(1.0 - trail, 1.6);
    float grow = 1.0 - pow(1.0 - min(1.0, uQ * 1.25), 2.4);
    float ripple = sin(a * 9.0 + 2.0) * 0.5 + sin(a * 17.0) * 0.3 + sin(a * 31.0 + 1.0) * 0.2;
    float r = uRadius * mix(0.30, 0.86, grow) + (1.55 * v + 0.9 * v * v) * (0.55 + 0.45 * grow) + 0.16 * ripple * v;
    float y = (0.9 + 2.5 * tall + 0.35 * ripple) * sin(3.1416 * pow(v, 1.45) * 0.90) * sin(3.1416 * (0.10 + 0.90 * pow(uQ, 0.7)));
    vW = vec2(a, v); vTrail = trail;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, max(0.05, y), cos(a) * r, 1.0);
  }`;

const waveFragment = /* glsl */ `
  uniform float uQ, uStorm;
  varying vec2 vW; varying float vTrail;
  ${NOISE}
  void main() {
    float n = vnoise(vec2(vW.x * 6.0, vW.y * 4.0 - uQ * 4.0));
    if (n < smoothstep(0.50, 1.0, uQ) * 1.1 - 0.15 * vW.y) discard;
    float streak = vnoise(vec2(vW.x * 22.0, vW.y * 2.0 - uQ * 5.0));
    vec3 col = mix(mix(vec3(0.00, 0.22, 0.52), vec3(0.05, 0.07, 0.42), uStorm), mix(vec3(0.03, 0.55, 0.78), vec3(0.15, 0.33, 0.95), uStorm), step(0.34, n + vW.y * 0.25));
    col = mix(col, mix(vec3(0.20, 0.88, 0.86), vec3(0.62, 0.82, 1.0), uStorm), step(0.62, streak * 0.7 + vW.y * 0.45));
    col = mix(col, vec3(0.95, 1.0, 1.0), step(0.80, vW.y + 0.42 * (streak - 0.5)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/** Pool of equal shapes drawn in one call. */
class Pool {
  readonly mesh: THREE.Mesh;
  readonly outline: THREE.Mesh | null = null;
  readonly mat: THREE.ShaderMaterial;
  private readonly a: THREE.InstancedBufferAttribute;
  private readonly b: THREE.InstancedBufferAttribute;
  private readonly until: Float32Array;
  private readonly inkMat: THREE.ShaderMaterial | null = null;

  constructor(base: THREE.BufferGeometry, private readonly cap: number, vertexShader: string, fragmentShader: string, private readonly lifeSlot: 1 | 2, ink = false) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', base.getAttribute('position'));
    geo.setIndex(base.getIndex());
    geo.instanceCount = cap;
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4).fill(-1e6), 4).setUsage(THREE.DynamicDrawUsage);
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', this.a);
    geo.setAttribute('iB', this.b);
    this.until = new Float32Array(cap);
    const make = (inkWidth: number) => new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uInk: { value: inkWidth } },
      vertexShader, fragmentShader,
      side: ink ? (inkWidth > 0 ? THREE.BackSide : THREE.FrontSide) : THREE.DoubleSide,
    });
    this.mat = make(0);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    if (ink) {
      this.inkMat = make(0.07);
      this.outline = new THREE.Mesh(geo, this.inkMat);
      this.outline.frustumCulled = false;
      this.mesh.add(this.outline);
    }
  }

  spawn(now: number, x: number, y: number, z: number, b: [number, number, number, number]): void {
    let slot = 0;
    for (let i = 1; i < this.cap; i++) if (this.until[i] < this.until[slot]) slot = i;
    this.until[slot] = now + b[this.lifeSlot];
    this.a.setXYZW(slot, x, y, z, now);
    this.b.setXYZW(slot, ...b);
    this.a.needsUpdate = this.b.needsUpdate = true;
  }

  update(now: number): void {
    let live = false;
    for (let i = 0; i < this.cap; i++) live ||= this.until[i] > now;
    this.mesh.visible = live;
    this.mat.uniforms.uTime.value = now;
    if (this.inkMat) this.inkMat.uniforms.uTime.value = now;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.inkMat?.dispose();
  }
}

/** Grid of (angle, 0..1) points, closed around the angle. */
function ringGrid(spokes: number, rows: number, point: (a: number, v: number) => [number, number, number]): THREE.BufferGeometry {
  const p: number[] = [];
  const idx: number[] = [];
  for (let k = 0; k <= rows; k++) for (let i = 0; i <= spokes; i++) p.push(...point((i / spokes) * TAU, k / rows));
  for (let k = 0; k < rows; k++) {
    for (let i = 0; i < spokes; i++) {
      const a = k * (spokes + 1) + i;
      idx.push(a, a + spokes + 1, a + 1, a + 1, a + spokes + 1, a + spokes + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setIndex(idx);
  return geo;
}

/** The camera looks north: what goes up in front of a boss stays low, so nobody disappears behind it. */
const tall = (a: number, back: number, front: number): number => back + (front - back) * (0.5 + 0.5 * Math.cos(a));
/** The first kraken throws up plain sea water around its violet arms. */
const foamOf = (ink: number): number => (ink === FX_INK.violet ? FX_INK.water : ink);

interface LiveMove {
  net: BossMoveNet;
  spec: BossMoveSpec;
  ink: number;
  windup: number;
  t: number;
  /** Next bubble of a throw, on the same clock as t. */
  boil: number;
  marks: Mark[];
  ground: (x: number, z: number) => number;
}

export type BossCue = (kind: 'warn' | 'land', move: BossMoveNet, spec: BossMoveSpec) => void;

export class BossMoveFx {
  readonly group = new THREE.Group();
  /** Sound, camera shake and particles belong to the engine. */
  onCue: BossCue | null = null;
  /** World position of a boss's mouth, for the breath. */
  mouthOf: ((monsterId: string, out: THREE.Vector3) => boolean) | null = null;

  private now = 0;
  private readonly marks: Mark[] = [];
  private readonly live: LiveMove[] = [];
  private readonly splash: Pool;
  private readonly arms: Pool;
  private readonly spouts: Pool;
  private throws: Array<{ x: number; z: number; r: number; ink: number; at: number }> = [];
  private readonly beam: THREE.Mesh;
  private readonly beamMat: THREE.ShaderMaterial;
  private beamT = -1;
  private beamFrom = '';
  private readonly beamEnd = new THREE.Vector3();
  private readonly wave: THREE.Mesh;
  private readonly waveMat: THREE.ShaderMaterial;
  private waveT = -1;
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.group.name = 'BossMoveFx';
    for (let i = 0; i <= MARK_CAP; i++) {
      const lane = i === MARK_CAP;
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 }, uFill: { value: 0 }, uShow: { value: 0 }, uLane: { value: lane ? 1 : 0 }, uAspect: { value: 4 },
          uTint: { value: new THREE.Color(0xffffff) },
        },
        vertexShader: markVertex, fragmentShader: markFragment,
      });
      const mesh = new THREE.Mesh(markGeometry(lane), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.marks.push({ mesh, mat, lane });
    }
    this.splash = new Pool(ringGrid(88, 5, (a, v) => [a, v, 0]), SPLASH_CAP, splashVertex, splashFragment, 2);
    this.arms = new Pool(ringGrid(9, 22, (a, v) => [Math.cos(a), v, Math.sin(a)]), TENTACLE_CAP, tentacleVertex, tentacleFragment, 1, true);
    this.spouts = new Pool(ringGrid(24, 18, (a, v) => [a, v, 0]), SPOUT_CAP, spoutVertex, spoutFragment, 2);
    this.group.add(this.splash.mesh, this.arms.mesh, this.spouts.mesh);

    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 0 }, uStorm: { value: 0 } },
      vertexShader: beamVertex, fragmentShader: beamFragment, side: THREE.DoubleSide,
    });
    this.beam = new THREE.Mesh(ringGrid(14, 26, (a, v) => [Math.cos(a), Math.sin(a), v]), this.beamMat);
    this.waveMat = new THREE.ShaderMaterial({
      uniforms: { uQ: { value: 0 }, uRadius: { value: BOSS_MOVES.sweep.radius }, uStorm: { value: 0 } },
      vertexShader: waveVertex, fragmentShader: waveFragment, side: THREE.DoubleSide,
    });
    this.wave = new THREE.Mesh(ringGrid(96, 7, (a, v) => [a, v, 0]), this.waveMat);
    for (const m of [this.beam, this.wave]) {
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  start(net: BossMoveNet, ground: (x: number, z: number) => number): void {
    const spec = BOSS_MOVES[net.move];
    if (!spec || !net.zones.length) return;
    this.cancel(net.monsterId);
    const lane = spec.shape === 'line';
    const free = this.marks.filter((m) => m.lane === lane && !m.mesh.visible);
    const marks: Mark[] = [];
    for (const [x, z] of net.zones) {
      const mark = free.shift();
      if (!mark) break;
      this.lay(mark, spec, x, z, net.yaw, ground);
      marks.push(mark);
    }
    this.live.push({ net, spec, ink: monsterInk(spec.boss, net.stage), windup: Math.max(0.2, net.windupMs / 1000), t: 0, boil: 0.1, marks, ground });
    this.onCue?.('warn', net, spec);
  }

  /** Attack called off (boss slain or everybody left). */
  cancel(monsterId: string): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      if (this.live[i].net.monsterId !== monsterId) continue;
      for (const m of this.live[i].marks) m.mesh.visible = false;
      this.live.splice(i, 1);
    }
  }

  /** Water thrown up at a point, e.g. when a boss surfaces or goes under. */
  burst(x: number, y: number, z: number, radius: number, height: number, life = 0.85, ink: number = FX_INK.water): void {
    this.splash.spawn(this.now, x, y, z, [radius, height, life, ink + Math.random() * 0.98]);
  }

  /** Column of water under somebody who is thrown up: it rises and sinks with a flight of `life` seconds, `height` high. */
  spout(x: number, y: number, z: number, radius: number, height: number, life: number, ink: number = FX_INK.water, delay = 0): void {
    this.spouts.spawn(this.now + delay, x, y, z, [radius, height, life, ink + Math.random() * 0.98]);
  }

  /** An arm of the kraken breaks out of the ground, bending towards `yaw`. */
  private arm(x: number, y: number, z: number, length: number, life: number, yaw: number, ink: number, delay = 0): void {
    this.arms.spawn(this.now + delay, x, y, z, [length, life, ink + Math.random() * 0.98, yaw]);
  }

  /** What the throw that goes off around this point right now sends up (`FX_INK`), or null. */
  thrownBy(x: number, z: number): number | null {
    for (const t of this.throws) if (this.now - t.at < 0.7 && Math.hypot(x - t.x, z - t.z) < t.r) return foamOf(t.ink);
    for (const m of this.live) {
      const [cx, cz] = m.net.zones[0];
      if (m.spec.thrower && m.net.windupMs / 1000 - m.t < 0.45 && Math.hypot(x - cx, z - cz) < m.spec.radius + 1) return foamOf(m.ink);
    }
    return null;
  }

  /** Puts something down at `n` even steps around a point. */
  private ring(m: LiveMove, pit: { x: number; z: number }, n: number, r: number, turn: number, put: (x: number, y: number, z: number, a: number, i: number) => void): void {
    for (let i = 0; i < n; i++) {
      const a = m.net.yaw + turn + (i / n) * TAU;
      const x = pit.x + Math.sin(a) * r;
      const z = pit.z + Math.cos(a) * r;
      put(x, m.ground(x, z), z, a, i);
    }
  }

  /** A boss takes on its next form: the sea goes up around it. */
  evolve(x: number, y: number, z: number, ink: number, big: number): void {
    const foam = foamOf(ink);
    this.burst(x, y, z, 8.6 * big, 5.4 * big, 1.35, foam);
    this.burst(x, y, z, 5.2 * big, 7.4 * big, 1.5, foam);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      this.spout(x + Math.sin(a) * 5.8 * big, y, z + Math.cos(a) * 5.8 * big, 1.15 * big, (tall(a, 9.4, 2.4) - (i % 3) * 0.6) * big, 1.6, ink, (i % 3) * 0.08);
    }
  }

  /** The ground around the boss goes up all at once. */
  private heave(m: LiveMove, pit: { x: number; y: number; z: number }): void {
    const { spec, ink } = m;
    const R = spec.radius;
    const foam = foamOf(ink);
    this.throws = [...this.throws.slice(-3), { x: pit.x, z: pit.z, r: R + 1, ink, at: this.now }];
    if (spec.camp) {
      const buff = ink !== FX_INK.dust;
      this.burst(pit.x, pit.y, pit.z, R * 0.92, 1.5, 0.75, ink);
      this.burst(pit.x, pit.y, pit.z, R * 0.55, 2.2, 0.85, ink);
      this.ring(m, pit, buff ? 6 : 5, R * 0.62, 0, (x, y, z, _a, i) => this.spout(x, y, z, buff ? 0.6 : 0.5, (buff ? 3.1 : 2.1) + (i % 2) * 0.5, 0.8, ink, (i % 2) * 0.05));
      return;
    }
    this.burst(pit.x, pit.y, pit.z, R, 2.3, 1.05, foam);
    this.burst(pit.x, pit.y, pit.z, R * 0.55, 3.2, 1.1, foam);
    if (spec.boss === 'kraken') {
      this.ring(m, pit, 8, R * 0.86, TAU / 16, (x, y, z, a, i) => this.arm(x, y, z, tall(a, 8.2, 4.6) - (i % 2) * 0.8, 1.5, a, ink, (i % 2) * 0.05));
    } else {
      this.ring(m, pit, 10, R * 0.88, TAU / 20, (x, y, z, a, i) => {
        if (Math.cos(a) < 0.5) this.spout(x, y, z, 1.05, tall(a, 7.6, 2.0) - (i % 2) * 0.7, 1.2, ink, (i % 3) * 0.05);
      });
    }
  }

  /** A camp beats the ground: a low wall of whatever it stands on runs outwards. */
  private quake(m: LiveMove, pit: { x: number; y: number; z: number }): void {
    const R = m.spec.radius;
    this.burst(pit.x, pit.y, pit.z, R, 1.25, 0.7, m.ink);
    this.burst(pit.x, pit.y, pit.z, R * 0.6, 1.0, 0.55, m.ink);
    if (m.ink === FX_INK.dust) return;
    this.ring(m, pit, 7, R * 0.82, TAU / 14, (x, y, z, _a, i) => this.burst(x, y, z, 0.75, 1.5 + (i % 2) * 0.5, 0.6, m.ink));
  }

  private lay(mark: Mark, spec: BossMoveSpec, x: number, z: number, yaw: number, ground: (x: number, z: number) => number): void {
    const geo = mark.mesh.geometry;
    const p = geo.getAttribute('aP');
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const len = spec.length ?? 0;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    for (let i = 0; i < p.count; i++) {
      let wx: number;
      let wz: number;
      if (mark.lane) {
        const across = p.getX(i) * spec.radius;
        const along = p.getY(i) * len;
        wx = x + sin * along + cos * across;
        wz = z + cos * along - sin * across;
      } else {
        wx = x + p.getX(i) * spec.radius;
        wz = z + p.getY(i) * spec.radius;
      }
      pos.setXYZ(i, wx, ground(wx, wz) + 0.14, wz);
    }
    pos.needsUpdate = true;
    const u = mark.mat.uniforms;
    u.uFill.value = 0;
    u.uShow.value = 0;
    u.uTime.value = Math.random() * 3;
    u.uAspect.value = len / Math.max(0.1, spec.radius);
    (u.uTint.value as THREE.Color).setHex(spec.color);
    mark.mesh.visible = true;
  }

  private land(m: LiveMove): void {
    const { net, spec, ground, ink } = m;
    const foam = foamOf(ink);
    const at = net.zones.map(([x, z]) => ({ x, z, y: ground(x, z) }));
    const pit = at[0];
    this.beamMat.uniforms.uStorm.value = this.waveMat.uniforms.uStorm.value = ink === FX_INK.storm ? 1 : 0;
    if (spec.thrower) {
      this.heave(m, pit);
    } else if (spec.camp) {
      this.quake(m, pit);
    } else if (spec.id === 'slam') {
      for (const c of at) {
        this.arm(c.x, c.y, c.z, 6.8, 1.5, Math.random() * TAU, ink);
        this.burst(c.x, c.y, c.z, spec.radius * 0.95, 1.7, 0.85, foam);
        this.burst(c.x, c.y, c.z, spec.radius * 0.46, 2.5, 0.6, foam);
      }
    } else if (spec.id === 'whirl') {
      this.burst(pit.x, pit.y, pit.z, spec.radius, 3.4, 1.0, foam);
      this.burst(pit.x, pit.y, pit.z, spec.radius * 0.68, 2.6, 0.8, foam);
      // hooks bend inwards, dragging everybody towards the boss
      this.ring(m, pit, 5, spec.radius * 0.82, TAU / 10, (x, y, z, a, i) => this.arm(x, y, z, 5, 1.25, a + Math.PI, ink, i * 0.03));
    } else if (spec.id === 'breath') {
      const len = spec.length ?? 15;
      this.beamT = 0;
      this.beamFrom = net.monsterId;
      const ex = pit.x + Math.sin(net.yaw) * len;
      const ez = pit.z + Math.cos(net.yaw) * len;
      this.beamEnd.set(ex, ground(ex, ez) + 0.5, ez);
      for (const [along, r, h] of [[0.52, 1.7, 1.5], [0.76, 2.0, 1.9], [0.98, 2.6, 2.8]] as const) {
        const x = pit.x + Math.sin(net.yaw) * len * along;
        const z = pit.z + Math.cos(net.yaw) * len * along;
        this.burst(x, ground(x, z), z, r, h, 0.7 + along * 0.25, foam);
      }
    } else {
      this.waveT = 0;
      this.wave.position.set(pit.x, pit.y, pit.z);
      this.wave.rotation.y = net.yaw;
      const x = pit.x + Math.sin(net.yaw) * spec.radius * 0.8;
      const z = pit.z + Math.cos(net.yaw) * spec.radius * 0.8;
      this.burst(x, ground(x, z), z, 2.4, 2.4, 0.85, foam);
    }
    this.onCue?.('land', net, spec);
  }

  update(dt: number): void {
    this.now += dt;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i];
      m.t += dt;
      const fill = Math.min(1, m.t / m.windup);
      for (const mark of m.marks) {
        const u = mark.mat.uniforms;
        u.uTime.value += dt;
        u.uFill.value = fill;
        u.uShow.value = Math.min(1, m.t / 0.12);
      }
      // The ground inside the circle begins to boil before a throw.
      if (m.spec.thrower && fill < 0.96 && m.t > m.boil) {
        m.boil = m.t + 0.17 - 0.09 * fill;
        const [cx, cz] = m.net.zones[0];
        const a = Math.random() * TAU;
        const r = m.spec.radius * (0.35 + 0.58 * Math.sqrt(Math.random()));
        const x = cx + Math.sin(a) * r;
        const z = cz + Math.cos(a) * r;
        const small = m.spec.camp ? 0.62 : 1;
        this.burst(x, m.ground(x, z), z, (0.5 + 0.55 * fill) * small, (0.5 + 1.3 * fill) * small, 0.42, foamOf(m.ink));
      }
      if (fill < 1) continue;
      for (const mark of m.marks) mark.mesh.visible = false;
      this.live.splice(i, 1);
      this.land(m);
    }
    this.splash.update(this.now);
    this.arms.update(this.now);
    this.spouts.update(this.now);

    if (this.beamT >= 0) {
      this.beamT += dt;
      const has = this.mouthOf?.(this.beamFrom, this.tmp) ?? false;
      this.beam.visible = has && this.beamT < 0.95;
      if (this.beam.visible) {
        this.beam.position.copy(this.tmp);
        this.beam.lookAt(this.beamEnd);
        const len = this.tmp.distanceTo(this.beamEnd);
        this.beam.scale.set(BOSS_MOVES.breath.radius * 0.88, BOSS_MOVES.breath.radius * 0.88, len);
        const u = this.beamMat.uniforms;
        u.uTime.value = this.now;
        u.uGrow.value = Math.min(1, this.beamT / 0.12);
        u.uFade.value = THREE.MathUtils.smoothstep(this.beamT, 0.62, 0.95);
      } else if (this.beamT >= 0.95) {
        this.beamT = -1;
      }
    }
    if (this.waveT >= 0) {
      this.waveT += dt;
      const q = this.waveT / 0.72;
      this.wave.visible = q < 1;
      this.waveMat.uniforms.uQ.value = q;
      if (q >= 1) this.waveT = -1;
    }
  }

  dispose(): void {
    this.live.length = 0;
    for (const m of this.marks) {
      m.mesh.geometry.dispose();
      m.mat.dispose();
    }
    this.splash.dispose();
    this.arms.dispose();
    this.spouts.dispose();
    for (const m of [this.beam, this.wave]) m.geometry.dispose();
    this.beamMat.dispose();
    this.waveMat.dispose();
    this.group.removeFromParent();
  }
}
