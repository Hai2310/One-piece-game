import * as THREE from 'three';

/**
 * Camera-facing anime strike marks (hit flashes, glints, stretched sparks, cut lines,
 * claw rakes, shock puffs...). One instanced quad mesh, one draw call, no textures.
 *
 * Blending is premultiplied ("additive with occlusion"): rgb adds light, alpha darkens
 * what is behind. Bright marks glow without bloom (MOBA renders without the composer),
 * a little occlusion keeps them readable on sand or snow, and ink marks (negative gain)
 * draw a black core with a coloured rim for Haki and darkness.
 */
export const Spark = {
  Flash: 0, Glint: 1, Streak: 2, Ring: 3, Star: 4, Claw: 5,
  Ember: 6, Shard: 7, Puff: 8, Bolt: 9, Cut: 10,
} as const;
export type SparkKind = (typeof Spark)[keyof typeof Spark];

const CAPACITY = 1024;
const STRIDE = 20;

const vertexShader = /* glsl */ `
  uniform float uClock;
  attribute vec4 iPos;   // xyz, start time
  attribute vec4 iVel;   // velocity or fixed axis, life
  attribute vec4 iCol;   // linear rgb, kind
  attribute vec4 iShape; // half size, stretch, seed, gain (< 0: ink core)
  attribute vec4 iMove;  // drag, gravity, spin, fixed axis flag
  varying vec2 vUv;
  varying vec3 vRgb;
  varying vec4 vInfo;
  void main() {
    float life = max(iVel.w, .001);
    float t = uClock - iPos.w;
    float age = t / life;
    if (t < 0. || age >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    int kind = int(iCol.w + .5);
    bool fixedAxis = iMove.w > .5;
    vec3 p = iPos.xyz;
    vec3 v = iVel.xyz;
    if (!fixedAxis) {
      float k = max(iMove.x, .001);
      float decay = exp(-k * t);
      p += v * (1. - decay) / k;
      p.y -= .5 * iMove.y * t * t;
      v = v * decay - vec3(0., iMove.y * t, 0.);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float depth = projectionMatrix[3][3] > .5 ? 1. : max(-mv.z, .05);
    float ndc = projectionMatrix[1][1] / depth;
    float size = iShape.x;
    float pop = 1. - pow(1. - min(age * 4., 1.), 3.);
    vec2 lim = vec2(.02, .3);
    bool oriented = false;
    float wid = 1.;
    if (kind == 0) { size *= .55 + .55 * pop; lim = vec2(.02, .28); }
    else if (kind == 1) { size *= age < .16 ? mix(.3, 1.15, age / .16) : mix(1.15, .45, (age - .16) / .84); lim = vec2(.032, .3); }
    else if (kind == 2) { oriented = true; wid = .2; lim = vec2(.02, .45); }
    else if (kind == 3) { size *= .22 + .9 * (1. - pow(1. - age, 2.6)); lim = vec2(.03, .46); }
    else if (kind == 4) { size *= .35 + .75 * pop; lim = vec2(.034, .34); }
    else if (kind == 5) { oriented = true; wid = .62; lim = vec2(.05, .4); }
    else if (kind == 6) { oriented = true; wid = .34; size *= 1. - .45 * age; lim = vec2(.008, .12); }
    else if (kind == 7) { size *= 1. - .35 * age; lim = vec2(.013, .13); }
    else if (kind == 8) { size *= .42 + .72 * (1. - pow(1. - age, 2.2)); lim = vec2(.034, .4); }
    else if (kind == 9) { oriented = true; wid = .42; lim = vec2(.03, .34); }
    else { oriented = true; wid = .14; lim = vec2(.05, .6); }
    size = clamp(size, lim.x / ndc, lim.y / ndc);
    vec2 axis;
    float len = size;
    if (oriented) {
      vec3 dir = mat3(modelViewMatrix) * v;
      float planar = length(dir.xy);
      axis = planar > 1e-5 ? dir.xy / planar : vec2(1., 0.);
      float fore = planar / max(length(dir), 1e-5);
      float stretch = fixedAxis ? 1. + iShape.y : 1. + iShape.y * length(v) * .06;
      len = size * stretch * mix(.3, 1., fore);
    } else {
      float a = iShape.z * 6.2831853 + iMove.z * t;
      axis = vec2(cos(a), sin(a));
    }
    float w = size * wid;
    if (kind == 2 || kind == 6) w = max(w, .0032 / ndc);
    // Sit in front of the struck body instead of half inside it.
    mv.xyz += normalize(-mv.xyz) * min(1.4, size * .7);
    mv.xy += axis * position.x * len + vec2(-axis.y, axis.x) * position.y * w;
    gl_Position = projectionMatrix * mv;
    vUv = position.xy;
    vRgb = iCol.rgb;
    vInfo = vec4(float(kind), age, iShape.z, iShape.w);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uHot;
  varying vec2 vUv;
  varying vec3 vRgb;
  varying vec4 vInfo;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  // Thin line across y with a minimum on-screen width; energy is kept when widened.
  float line(float d, float w) {
    float px = max(fwidth(d) * 1.3, w);
    return exp(-d * d / (px * px)) * (w / px);
  }
  float spike(vec2 p) {
    float ax = abs(p.x);
    if (ax >= 1.) return 0.;
    return line(p.y, .07 * pow(1. - ax, 1.6) + .004) * (1. - ax);
  }
  void main() {
    int kind = int(vInfo.x + .5);
    float age = vInfo.y, seed = vInfo.z, gain = abs(vInfo.w);
    vec2 q = vUv;
    float r = length(q);
    float core = 0., glow = 0., fade = 1.;
    if (kind == 0) {
      core = exp(-r * r * 18.);
      glow = exp(-r * r * 4.2) * (1. - smoothstep(.72, 1., r));
      fade = (1. - age) * (1. - age);
    } else if (kind == 1) {
      vec2 d = mat2(.7071, .7071, -.7071, .7071) * q * 1.75;
      float s = spike(q) + spike(q.yx) + .5 * (spike(d) + spike(d.yx));
      core = exp(-r * r * 46.) + s * .85;
      glow = s * .6 + exp(-r * r * 7.) * .32;
      fade = pow(1. - age, 1.3);
    } else if (kind == 2 || kind == 6) {
      float u = q.x * .5 + .5;
      float wv = mix(kind == 2 ? .16 : .38, 1., pow(u, .65));
      float d = abs(q.y) / wv;
      float body = exp(-d * d * 2.4) * smoothstep(0., .35, u) * (1. - smoothstep(.84, 1., u));
      float flick = kind == 6 ? .62 + .38 * sin(age * 47. + seed * 31.) : 1.;
      glow = body * flick;
      core = body * smoothstep(.35, .95, u) * exp(-d * d * 5.) * flick * (kind == 6 ? 1. - age : 1.);
      fade = kind == 2 ? 1. - age * age : 1. - age;
    } else if (kind == 3) {
      float wr = mix(.15, .04, age);
      float d = (r - .78) / wr;
      glow = exp(-d * d);
      core = exp(-d * d * 5.) * (1. - age);
      fade = pow(1. - age, 1.4);
    } else if (kind == 4) {
      float a = atan(q.y, q.x) / 6.2831853 + .5;
      float cell = floor(a * 9.);
      float f = fract(a * 9.) - .5;
      float tip = mix(.2, .55 + .45 * hash(cell + seed * 37.), pow(1. - abs(f) * 2., 3.));
      float body = 1. - smoothstep(tip - .07, tip, r);
      glow = body * smoothstep(age * .7 - .08, age * .7 + .02, r);
      core = glow * (1. - age) * (1. - .55 * r / max(tip, .01));
      fade = 1. - smoothstep(.5, 1., age);
    } else if (kind == 5) {
      float u = q.x * .5 + .5;
      float head = min(1., age / .26) * 1.15;
      float tail = max(0., (age - .32) / .68) * 1.15;
      float span = smoothstep(tail - .1, tail + .04, u) * (1. - smoothstep(head - .12, head, u));
      float m = 0.;
      for (int i = -1; i <= 1; i++) {
        float y0 = float(i) * .52 + .2 * (q.x * q.x - .35);
        m = max(m, line(q.y - y0, .1 * (1. - q.x * q.x) + .012));
      }
      glow = m * span;
      core = m * m * span;
      fade = 1. - smoothstep(.6, 1., age);
    } else if (kind == 7) {
      float d = abs(q.x) * .62 + abs(q.y) * 1.55;
      float body = 1. - smoothstep(.84, 1., d);
      float edge = smoothstep(.6, .92, d) * body;
      glow = body * .7 + edge * .5;
      core = line(q.y, .05) * body * .9 + edge * .35;
      fade = 1. - smoothstep(.55, 1., age);
    } else if (kind == 8) {
      float a = atan(q.y, q.x);
      float rr = .8 + .07 * sin(a * 5. + seed * 17.) + .05 * sin(a * 9. - seed * 11.);
      float body = 1. - smoothstep(rr - .1, rr, r);
      glow = body * smoothstep(age * .9 - .22, age * .9 + .02, r);
      core = glow * (1. - age) * (1. - age);
      fade = 1. - smoothstep(.45, 1., age);
    } else if (kind == 9) {
      float x = q.x * .5 + .5;
      float seg = x * 6.;
      float i0 = floor(seg);
      float taper = sin(3.14159 * x);
      float y = mix(hash(i0 + seed * 91.) - .5, hash(i0 + 1. + seed * 91.) - .5, fract(seg)) * .9 * taper;
      float l = line(q.y - y, .06);
      float blink = step(.25, fract(age * 9. + seed * 5.));
      glow = (l + exp(-(q.y - y) * (q.y - y) * 30.) * .4) * taper * blink;
      core = l * taper * blink;
      fade = 1. - age;
    } else {
      float u = q.x * .5 + .5;
      float head = min(1., age / .2) * 1.1;
      float tail = max(0., (age - .3) / .7) * 1.1;
      float span = smoothstep(tail - .08, tail + .04, u) * (1. - smoothstep(head - .06, head, u));
      float taper = pow(max(0., 1. - q.x * q.x), .6);
      float l = line(q.y, .2 * taper + .01);
      glow = (l + exp(-q.y * q.y * 3.) * .22 * taper) * span;
      core = line(q.y, .08 * taper + .006) * span;
      fade = 1. - smoothstep(.6, 1., age);
    }
    vec3 hue = kind == 6 ? vRgb * (1. - .5 * age) : vRgb;
    vec3 col = hue * glow * gain + vec3(core * uHot * gain);
    float occl = clamp(glow * .26, 0., .6);
    if (vInfo.w < 0.) {
      float dark = clamp(core * 1.3 + glow * .35, 0., 1.);
      col = hue * glow * gain * 1.6 * (1. - dark);
      occl = dark * .9;
    }
    gl_FragColor = vec4(col * fade, occl * fade);
    #include <colorspace_fragment>
  }
`;

export class StrikeSparks {
  private readonly buffer = new THREE.InstancedInterleavedBuffer(
    new Float32Array(CAPACITY * STRIDE), STRIDE,
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { uClock: { value: 0 }, uHot: { value: 2.3 } },
    vertexShader, fragmentShader,
    transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private readonly color = new THREE.Color();
  private cursor = 0;
  private clock = 0;
  private end = 0;
  private seed = 0x2f6b3a1;
  /** Recent emissions with a 0.4 s decay; callers thin their bursts when it is high. */
  load = 0;

  constructor() {
    this.geometry.setAttribute('position', new THREE.BufferAttribute(
      new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3));
    this.geometry.setIndex([0, 1, 2, 2, 1, 3]);
    ['iPos', 'iVel', 'iCol', 'iShape', 'iMove'].forEach((name, i) =>
      this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    this.geometry.instanceCount = 0;
    this.mesh.name = 'Strike sparks';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 8;
  }

  get active() { return this.end > 0; }
  /** 0 when idle, about 1 once a 5v5 brawl keeps the pool busy. */
  get busy() { return Math.min(1, this.load / 260); }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** Low level writer. Gain > 1 brightens (HDR core), < 0 draws an ink (black core) mark. */
  emit(kind: SparkKind, p: THREE.Vector3, vx: number, vy: number, vz: number, life: number,
       color: number, size: number, gain = 1, delay = 0, stretch = 0, drag = 0, gravity = 0,
       spin = 0, fixedAxis = false) {
    const slot = this.cursor++ % CAPACITY;
    const i = slot * STRIDE;
    const a = this.buffer.array as Float32Array;
    a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = this.clock + delay;
    a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life;
    this.color.setHex(color).toArray(a, i + 8);
    a[i + 11] = kind;
    a[i + 12] = size; a[i + 13] = stretch; a[i + 14] = this.random(); a[i + 15] = gain;
    a[i + 16] = drag; a[i + 17] = gravity; a[i + 18] = spin; a[i + 19] = fixedAxis ? 1 : 0;
    const ranges = this.buffer.updateRanges;
    const last = ranges[ranges.length - 1];
    if (last && last.start + last.count === i) last.count += STRIDE;
    else this.buffer.addUpdateRange(i, STRIDE);
    this.buffer.needsUpdate = true;
    this.geometry.instanceCount = Math.min(CAPACITY, this.cursor);
    this.mesh.visible = true;
    this.end = Math.max(this.end, this.clock + delay + life);
    this.load += 1;
  }

  /** Fixed-axis mark (cut, claw, bolt): (ax, ay, az) is its world direction. */
  mark(kind: SparkKind, p: THREE.Vector3, ax: number, ay: number, az: number, life: number,
       color: number, size: number, gain = 1, delay = 0, stretch = 0) {
    this.emit(kind, p, ax, ay, az, life, color, size, gain, delay, stretch, 0, 0, 0, true);
  }

  /** Radial or cone spray of moving sparks. Direction (dx, dy, dz) biases the cone. */
  spray(kind: SparkKind, p: THREE.Vector3, n: number, color: number, alt: number, speed: number,
        size: number, life: number, dx = 0, dy = 0, dz = 0, cone = 1, gain = 1, gravity = 9,
        drag = 4, spin = 0) {
    for (let k = 0; k < n; k++) {
      const u = this.random() * 2 - 1;
      const phi = this.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      let x = s * Math.cos(phi), y = u * .8 + .2, z = s * Math.sin(phi);
      x = x * cone + dx; y = y * cone + dy; z = z * cone + dz;
      const l = Math.hypot(x, y, z) || 1;
      const v = speed * (.55 + .6 * this.random());
      this.emit(kind, p, x / l * v, y / l * v, z / l * v, life * (.7 + .5 * this.random()),
        k % 3 === 0 ? alt : color, size * (.7 + .5 * this.random()), gain, k * .004, 1, drag,
        gravity, spin * (this.random() - .5));
    }
  }

  update(dt: number) {
    this.load *= Math.exp(-dt / .4);
    if (!this.mesh.visible) return;
    this.clock += dt;
    if (this.clock >= this.end) {
      this.mesh.visible = false;
      this.clock = this.end = this.cursor = this.geometry.instanceCount = 0;
      this.buffer.clearUpdateRanges();
    }
    this.material.uniforms.uClock.value = this.clock;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.material.dispose();
    this.geometry.dispose();
  }
}
