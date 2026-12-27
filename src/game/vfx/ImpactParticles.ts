import * as THREE from 'three';
import { calmLight } from './calmLight';
import { coveringGlow } from './glowCover';

/**
 * Shared GPU impact layer: glow cards, core flashes, velocity-stretched sparks,
 * embers, smoke puffs, crystal shards and camera-facing shock rings.
 *
 * Every particle lives in one instanced ring buffer and is animated entirely in
 * the vertex shader from its spawn parameters, so the CPU only writes 20 floats
 * per particle at spawn time. Two draw calls in total (additive + alpha smoke),
 * no per-frame allocations, a hard per-frame write budget and a fixed capacity.
 *
 * The additive field glows on its own, so effects stay bright when the
 * post-processing composer (bloom) is bypassed (MOBA maps, low/medium quality).
 * Hot cores are written above 1.0 so they still feed bloom when it is on.
 */
export const FxShape = {
  /** Soft radial halo that fakes bloom. */
  Glow: 0,
  /** 1-3 frame hot white star/core flash. */
  Flash: 1,
  /** Velocity-stretched streak with a white-hot spine. */
  Spark: 2,
  /** Small flickering mote that drifts upward. */
  Ember: 3,
  /** Soft lumpy puff, alpha blended (dark smoke, dust, mist). */
  Smoke: 4,
  /** Crystal / droplet / debris diamond stretched along its velocity. */
  Shard: 5,
  /** Camera-facing shock ring that thins as it expands. */
  Ring: 6,
  /** Uneven tongues of light thrown along the blow, hollowing out from the middle. */
  Burst: 7,
} as const;
export type FxShapeId = (typeof FxShape)[keyof typeof FxShape];

export type FxElement =
  | 'fire'
  | 'magma'
  | 'ice'
  | 'lightning'
  | 'water'
  | 'dark'
  | 'haki'
  | 'nika'
  | 'wind'
  | 'neutral';

const STRIDE = 20;
const TAU = Math.PI * 2;

const vertexShader = /* glsl */ `
  uniform float uTime;
  attribute vec4 iA; // start position xyz, birth time
  attribute vec4 iB; // velocity xyz, life
  attribute vec4 iC; // linear rgb, shape + hot (fraction)
  attribute vec4 iD; // size start, size end, stretch, gravity
  attribute vec4 iE; // drag, seed, spin, intensity
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vShape;
  varying float vHot;
  varying float vT;
  varying float vSeed;
  varying float vIntensity;
  varying float vLean;

  void main() {
    float age = uTime - iA.w;
    float life = max(iB.w, 0.001);
    float t = age / life;
    if (age < 0.0 || t >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float shape = floor(iC.w + 0.001);
    float hot = iC.w - shape;
    float drag = max(iE.x, 0.001);
    float decay = exp(-drag * age);
    vec3 vel = iB.xyz * decay;
    vec3 p = iA.xyz + iB.xyz * ((1.0 - decay) / drag);
    p.y -= 0.5 * iD.w * age * age;
    vel.y -= iD.w * age;

    float size;
    float alpha;
    if (shape < 0.5) {
      // Glow: fast in, slow quadratic out while it swells.
      size = mix(iD.x, iD.y, 1.0 - pow(1.0 - t, 3.0));
      alpha = smoothstep(0.0, 0.07, t) * (1.0 - t) * (1.0 - t);
    } else if (shape < 1.5) {
      // Flash: full brightness on the first frame, gone in 2-3 frames.
      size = mix(iD.x, iD.y, 1.0 - (1.0 - t) * (1.0 - t));
      alpha = 1.0 - t * t;
    } else if (shape < 2.5) {
      size = iD.x * (1.0 - 0.6 * t);
      alpha = pow(1.0 - t, 1.25);
    } else if (shape < 3.5) {
      size = iD.x * (1.0 - t * t);
      alpha = smoothstep(0.0, 0.1, t) * (1.0 - t) * (0.6 + 0.4 * sin(uTime * 29.0 + iE.y * 61.0));
    } else if (shape < 4.5) {
      size = mix(iD.x, iD.y, 1.0 - (1.0 - t) * (1.0 - t));
      alpha = smoothstep(0.0, 0.16, t) * pow(1.0 - t, 1.6);
    } else if (shape < 5.5) {
      size = iD.x * (1.0 - 0.35 * t);
      alpha = 1.0 - smoothstep(0.55, 1.0, t);
    } else if (shape < 6.5) {
      size = mix(iD.x, iD.y, 1.0 - pow(1.0 - t, 4.0));
      alpha = pow(1.0 - t, 1.4);
    } else {
      size = mix(iD.x, iD.y, 1.0 - pow(1.0 - t, 5.0));
      alpha = 1.0 - smoothstep(0.7, 1.0, t);
    }

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // No light or puff ever fills the whole picture: one that is wide for its distance to the camera thins out.
    alpha *= smoothstep(0.35, 1.3, length(mv.xyz) / max(size, 0.001));
    if (shape < 1.5 || shape > 5.5) {
      // Pull halos, flashes and rings toward the camera (keeping their on-screen size)
      // so the body or floor they hit does not slice them in half.
      float dist = max(length(mv.xyz), 0.001);
      // a contact burst comes out in front of even the widest body
      float keep = (dist - min(size * 0.45 + step(6.5, shape) * 1.1, dist * 0.4)) / dist;
      mv.xyz *= keep;
      size *= keep;
    }
    vec2 c = position.xy * 2.0;
    if ((shape > 1.5 && shape < 2.5) || (shape > 4.5 && shape < 5.5)) {
      // Stretch along the projected velocity: head at the particle, tail behind it.
      vec2 d = (mat3(modelViewMatrix) * vel).xy;
      float sp = length(d);
      vec2 dir = sp > 0.0001 ? d / sp : vec2(0.0, 1.0);
      vec2 nrm = vec2(-dir.y, dir.x);
      float len = size + sp * iD.z;
      float u = c.y * 0.5 + 0.5;
      mv.xy += nrm * (c.x * 0.5 * size) + dir * ((u - 1.0) * len + 0.5 * size);
    } else if (shape > 6.5 && iD.z > 0.0) {
      // Turned so that "up" in the picture is the way the blow goes, and pushed a little that way.
      vec2 d = (mat3(modelViewMatrix) * iB.xyz).xy;
      vec2 dir = d / max(length(d), 0.000001);
      mv.xy += (vec2(dir.y, -dir.x) * c.x + dir * (c.y + 0.24 * iD.z)) * (0.5 * size);
    } else {
      float a = iE.y * 6.2831853 + iE.z * age;
      float cs = cos(a);
      float sn = sin(a);
      mv.xy += vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs) * (0.5 * size);
    }
    gl_Position = projectionMatrix * mv;
    vQ = c;
    vColor = iC.rgb;
    vAlpha = alpha;
    vShape = shape;
    vHot = hot;
    vT = t;
    vSeed = iE.y;
    vIntensity = iE.w;
    vLean = iD.z;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec2 vQ;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vShape;
  varying float vHot;
  varying float vT;
  varying float vSeed;
  varying float vIntensity;
  varying float vLean;

  void main() {
    float r2 = dot(vQ, vQ);
    float a;
    float white = 0.0;
    vec3 col = vColor;
    if (vShape < 0.5) {
      a = exp(-r2 * 4.6) * (1.0 - smoothstep(0.55, 1.0, r2));
      white = vHot * exp(-r2 * 22.0);
    } else if (vShape < 1.5) {
      vec2 q = abs(vQ);
      float rays = exp(-q.x * 22.0 - q.y * 2.2) + exp(-q.y * 22.0 - q.x * 2.2);
      vec2 qd = abs(vec2(vQ.x + vQ.y, vQ.x - vQ.y)) * 0.7071;
      rays += 0.45 * (exp(-qd.x * 26.0 - qd.y * 3.4) + exp(-qd.y * 26.0 - qd.x * 3.4));
      float core = exp(-r2 * 16.0);
      a = clamp(core + rays * 0.9, 0.0, 1.0) * (1.0 - smoothstep(0.72, 1.0, r2));
      white = clamp(exp(-r2 * 30.0) + rays * 0.5, 0.0, 1.0) * max(vHot, 0.55);
    } else if (vShape < 2.5) {
      float across = abs(vQ.x);
      float along = vQ.y * 0.5 + 0.5;
      a = exp(-across * across * 4.2) * smoothstep(0.0, 0.42, along) *
        (1.0 - smoothstep(0.9, 1.0, along)) * mix(0.4, 1.0, along);
      white = vHot * exp(-across * across * 20.0) * smoothstep(0.2, 0.85, along);
    } else if (vShape < 3.5) {
      a = exp(-r2 * 4.6) * (1.0 - smoothstep(0.6, 1.0, r2));
      white = vHot * exp(-r2 * 16.0);
    } else if (vShape < 4.5) {
      float ang = atan(vQ.y, vQ.x);
      float lump = 0.11 * sin(ang * 3.0 + vSeed * 40.0) + 0.07 * sin(ang * 5.0 - vSeed * 23.0 + vT * 3.0);
      float r = sqrt(r2) + lump;
      // vHot carries the puff opacity for smoke.
      a = (1.0 - smoothstep(0.2, 1.0, r)) * vHot;
      col *= 0.72 + 0.4 * clamp(1.0 - r, 0.0, 1.0);
    } else if (vShape < 5.5) {
      vec2 q = abs(vQ);
      a = 1.0 - smoothstep(0.74, 1.0, q.x * 1.55 + q.y);
      white = vHot * (1.0 - smoothstep(0.0, 0.42, abs(vQ.x + 0.22 * vQ.y)));
    } else if (vShape > 6.5) {
      float r = sqrt(r2);
      float ang = atan(vQ.x, vQ.y);
      float cell = ang * (13.0 / 6.2831853) + vSeed * 7.0;
      float id = mod(floor(cell), 13.0);
      float h = fract(sin(id * 12.9898 + floor(vSeed * 97.0)) * 43758.5453);
      float tongue = 1.0 - abs(fract(cell) - 0.5) * 2.0;
      float ahead = 1.0 + 0.44 * vLean * cos(ang);
      float edge = mix(0.2, 0.36 + 0.32 * h, tongue * tongue) * ahead;
      float soft = fwidth(r) * 1.3 + 0.012;
      // the middle burns out first; what is left are splinters flying on
      float hole = 0.62 * vT * vT * ahead;
      a = (1.0 - smoothstep(edge - soft, edge + soft, r)) * smoothstep(hole - 0.03, hole + 0.1, r + 0.03);
      if (vIntensity < 0.0) a *= vHot;
      else white = vHot * (1.0 - smoothstep(edge * 0.42, edge * 0.86, r)) * (1.0 - 0.75 * vT);
    } else {
      float r = sqrt(r2);
      float w = max(mix(0.15, 0.045, vT), fwidth(r) * 1.5);
      a = exp(-pow((r - 0.82) / w, 2.0)) + 0.22 * exp(-pow((r - 0.64) / (w * 2.4), 2.0));
      a *= 1.0 - smoothstep(0.94, 1.0, r);
      white = vHot * exp(-pow((r - 0.85) / (w * 0.45), 2.0));
    }
    a *= vAlpha;
    if (a < 0.004) discard;
    col = mix(col, vec3(1.0), clamp(white, 0.0, 1.0)) * abs(vIntensity);
    gl_FragColor = vec4(col, min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

const _color = new THREE.Color();
const _white = new THREE.Color(0xffffff);

/** One instanced ring buffer of particles sharing a blending mode. */
class ParticleField {
  readonly geometry = new THREE.InstancedBufferGeometry();
  readonly data: THREE.InstancedInterleavedBuffer;
  readonly material: THREE.ShaderMaterial;
  readonly mesh: THREE.Mesh;
  private cursor = 0;
  private written = 0;
  private clock = 0;
  private aliveUntil = 0;

  constructor(readonly capacity: number, blending: THREE.Blending, renderOrder: number, name: string) {
    this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * STRIDE), STRIDE)
      .setUsage(THREE.DynamicDrawUsage);
    const quad = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(quad, 3));
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const names = ['iA', 'iB', 'iC', 'iD', 'iE'];
    for (let i = 0; i < names.length; i++) {
      this.geometry.setAttribute(names[i], new THREE.InterleavedBufferAttribute(this.data, 4, i * 4));
    }
    this.geometry.instanceCount = 0;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.material.forceSinglePass = true;
    if (blending === THREE.AdditiveBlending) coveringGlow(this.material);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    // Never pickable: the unit quad sits at the origin.
    this.mesh.raycast = () => {};
  }

  write(
    shape: number, x: number, y: number, z: number,
    vx: number, vy: number, vz: number, life: number,
    size0: number, size1: number, stretch: number, gravity: number, drag: number,
    r: number, g: number, b: number, hot: number, intensity: number, spin: number, delay: number,
    seed = Math.random()
  ): void {
    const slot = this.cursor;
    this.cursor = slot + 1 >= this.capacity ? 0 : slot + 1;
    const i = slot * STRIDE;
    const a = this.data.array as Float32Array;
    const birth = this.clock + delay;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life;
    a[i + 8] = r; a[i + 9] = g; a[i + 10] = b;
    a[i + 11] = shape + (hot < 0 ? 0 : hot > 0.98 ? 0.98 : hot);
    a[i + 12] = size0; a[i + 13] = size1; a[i + 14] = stretch; a[i + 15] = gravity;
    a[i + 16] = drag; a[i + 17] = seed; a[i + 18] = spin; a[i + 19] = intensity;
    const ranges = this.data.updateRanges;
    const last = ranges.length > 0 ? ranges[ranges.length - 1] : undefined;
    if (last && last.start + last.count === i) last.count += STRIDE;
    else this.data.addUpdateRange(i, STRIDE);
    this.data.needsUpdate = true;
    if (this.written < this.capacity) {
      this.written++;
      this.geometry.instanceCount = this.written;
    }
    if (birth + life > this.aliveUntil) this.aliveUntil = birth + life;
    this.mesh.visible = true;
  }

  get active(): boolean {
    return this.mesh.visible;
  }

  update(dt: number): void {
    if (!this.mesh.visible) return;
    this.clock += dt;
    this.material.uniforms.uTime.value = this.clock;
    if (this.clock > this.aliveUntil + 0.05) {
      // Everything has expired: hide and rewind so the buffer and clock stay small.
      this.mesh.visible = false;
      this.clock = 0;
      this.aliveUntil = 0;
      this.cursor = 0;
      this.written = 0;
      this.geometry.instanceCount = 0;
      this.material.uniforms.uTime.value = 0;
    }
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Stable API shared by the skill, basic-attack, ultimate and form effect code.
 * Positions are world space; sizes are full widths in world units.
 */
export class ImpactParticles {
  readonly group = new THREE.Group();
  /** Mirror of `VFXManager.reducedStrikeFx`: fewer particles, no secondary layers. */
  lowDetail = false;
  /** Particles accepted per frame across both fields; extra requests are dropped. */
  frameBudget = 900;
  private readonly additive: ParticleField;
  private readonly smoke: ParticleField;
  private frameWrites = 0;
  private frameImpacts = 0;
  private clock = 0;
  private blowCursor = 0;
  /** The latest lights, see `lightShare`. */
  private readonly lit = Array.from({ length: 32 }, () => ({ kind: -1, x: 0, y: 0, z: 0, t: -9, power: 0 }));
  private litCursor = 0;
  private readonly blows = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, w: -1, t: -9, run: 0 }));

  constructor(additiveCapacity = 4096, smokeCapacity = 640) {
    this.group.name = 'ImpactParticles';
    this.smoke = new ParticleField(smokeCapacity, THREE.NormalBlending, 3, 'Impact smoke');
    this.additive = new ParticleField(additiveCapacity, THREE.AdditiveBlending, 9, 'Impact glow');
    this.group.add(this.smoke.mesh, this.additive.mesh);
  }

  /** Requested count scaled for quality and clipped to the remaining frame budget. */
  scaled(count: number): number {
    const want = this.lowDetail ? Math.ceil(count * 0.45) : Math.round(count);
    const left = this.frameBudget - this.frameWrites;
    return want <= 0 || left <= 0 ? 0 : Math.min(want, left);
  }

  /** Raw single-particle emit for callers that need full control. */
  emit(
    shape: FxShapeId, x: number, y: number, z: number,
    vx: number, vy: number, vz: number, life: number,
    size0: number, size1: number, colorHex: number,
    opts: {
      stretch?: number; gravity?: number; drag?: number; hot?: number;
      intensity?: number; spin?: number; delay?: number; whiten?: number;
    } = {}
  ): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites++;
    _color.setHex(colorHex);
    if (opts.whiten) _color.lerp(_white, opts.whiten);
    const field = shape === FxShape.Smoke ? this.smoke : this.additive;
    field.write(shape, x, y, z, vx, vy, vz, life, size0, size1, opts.stretch ?? 0.04,
      opts.gravity ?? 0, opts.drag ?? 0.001, _color.r, _color.g, _color.b,
      opts.hot ?? 0.5, opts.intensity ?? 1, opts.spin ?? 0, opts.delay ?? 0);
  }

  /** Soft additive halo that fakes bloom; swells from 55% to full size. */
  glow(x: number, y: number, z: number, colorHex: number, size: number, life = 0.3,
    intensity = 0.8, hot = 0.45, delay = 0): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites++;
    _color.setHex(colorHex);
    // A late afterglow belongs to a light that is already counted.
    const kept = (delay > 0 ? 1 : this.lightShare(0, x, y, z, intensity * size)) * calmLight(_color, size * 0.4);
    this.additive.write(FxShape.Glow, x, y, z, 0, 0, 0, life, size * 0.55, size, 0, 0, 0.001,
      _color.r, _color.g, _color.b, hot, intensity * kept, 0, delay);
  }

  /** 1-3 frame white-hot star flash tinted at the rim. */
  flash(x: number, y: number, z: number, colorHex: number, size: number, life = 0.075,
    intensity = 1.7, delay = 0): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites++;
    _color.setHex(colorHex).lerp(_white, 0.3);
    const kept = this.lightShare(1, x, y, z, intensity * size) * calmLight(_color, size * 0.5);
    this.additive.write(FxShape.Flash, x, y, z, 0, 0, 0, life, size * 0.6, size * 1.12, 0, 0, 0.001,
      _color.r, _color.g, _color.b, 0.9, intensity * kept, 0, delay);
  }

  /**
   * The moment of contact: a jagged burst in the hero's colour with a white core, thrown along (dirX, dirZ).
   * A dark copy behind it keeps its outline readable over pale stone, snow and water.
   */
  burst(x: number, y: number, z: number, colorHex: number, size: number, life: number,
    dirX = 0, dirZ = 0, intensity = 1.45): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites += 2;
    const far = Math.hypot(dirX, dirZ), k = far > 0.01 ? 0.01 / far : 0, lean = k ? 1 : 0, seed = Math.random();
    _color.setHex(colorHex).multiplyScalar(0.1);
    this.smoke.write(FxShape.Burst, x, y, z, dirX * k, 0, dirZ * k, life * 1.12, size * 0.72, size * 1.15, lean, 0, 0.001,
      _color.r, _color.g, _color.b, 0.62, -1, 0, 0, seed);
    _color.setHex(colorHex);
    const kept = this.lightShare(1, x, y, z, intensity * size);
    this.additive.write(FxShape.Burst, x, y, z, dirX * k, 0, dirZ * k, life, size * 0.6, size, lean, 0, 0.001,
      _color.r, _color.g, _color.b, 0.95, intensity * kept, 0, 0, seed);
  }

  /**
   * One blow of a quick run: the same jagged strike painted over the picture instead of added as light,
   * so twenty of them on one spot still read as separate blows and never turn the place white.
   */
  jab(x: number, y: number, z: number, colorHex: number, size: number, life: number, dirX = 0, dirZ = 0): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites += 2;
    const far = Math.hypot(dirX, dirZ), k = far > 0.01 ? 0.01 / far : 0, lean = k ? 1 : 0, seed = Math.random();
    _color.setHex(colorHex).multiplyScalar(0.1);
    this.smoke.write(FxShape.Burst, x, y, z, dirX * k, 0, dirZ * k, life * 1.05, size * 0.72, size * 1.16, lean, 0, 0.001,
      _color.r, _color.g, _color.b, 0.5, -1, 0, 0, seed);
    _color.setHex(colorHex);
    this.smoke.write(FxShape.Burst, x, y, z, dirX * k, 0, dirZ * k, life, size * 0.6, size, lean, 0, 0.001,
      _color.r, _color.g, _color.b, 0.85, 1, 0, 0, seed);
  }

  /** Camera-facing shock ring; reads from any camera angle, including top-down MOBA. */
  ring(x: number, y: number, z: number, colorHex: number, size0: number, size1: number,
    life = 0.24, intensity = 1.1, hot = 0.7, delay = 0): void {
    if (this.frameWrites >= this.frameBudget) return;
    this.frameWrites++;
    _color.setHex(colorHex);
    this.additive.write(FxShape.Ring, x, y, z, 0, 0, 0, life, size0, size1, 0, 0, 0.001,
      _color.r, _color.g, _color.b, hot, intensity, 0, delay);
  }

  /**
   * Velocity-stretched sparks. `spread` 1 = sphere around (dirX, dirY, dirZ) bias,
   * small values = tight cone along the direction.
   */
  sparks(x: number, y: number, z: number, colorHex: number, count: number, speed: number,
    spread = 1, dirX = 0, dirY = 0.35, dirZ = 0, size = 0.15, life = 0.34, gravity = 15,
    hot = 0.85, intensity = 1.3, stretch = 0.045): void {
    const n = this.scaled(count);
    if (n <= 0) return;
    _color.setHex(colorHex);
    const r0 = _color.r, g0 = _color.g, b0 = _color.b;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * TAU;
      const s = Math.sqrt(1 - u * u);
      let dx = dirX + s * Math.cos(th) * spread;
      let dy = dirY + u * spread;
      let dz = dirZ + s * Math.sin(th) * spread;
      const len = Math.hypot(dx, dy, dz) || 1;
      const sp = speed * (0.45 + Math.random() * 0.8);
      dx = (dx / len) * sp; dy = (dy / len) * sp; dz = (dz / len) * sp;
      // Every third spark burns whiter for a richer, less flat palette.
      const w = i % 3 === 0 ? 0.45 : 0;
      this.frameWrites++;
      this.additive.write(FxShape.Spark, x, y, z, dx, dy, dz, life * (0.6 + Math.random() * 0.6),
        size * (0.7 + Math.random() * 0.6), 0, stretch, gravity, 2.4,
        r0 + (1 - r0) * w, g0 + (1 - g0) * w, b0 + (1 - b0) * w, hot, intensity, 0, 0);
    }
  }

  /** Lingering embers that drift upward and flicker out. */
  embers(x: number, y: number, z: number, colorHex: number, count: number, radius = 0.8,
    rise = 2.2, life = 0.95, size = 0.13, intensity = 1.35, delay = 0.03): void {
    const n = this.scaled(count);
    if (n <= 0) return;
    _color.setHex(colorHex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const rr = radius * Math.sqrt(Math.random());
      this.frameWrites++;
      this.additive.write(FxShape.Ember,
        x + Math.cos(a) * rr, y + (Math.random() - 0.3) * radius * 0.6, z + Math.sin(a) * rr,
        Math.cos(a) * (0.6 + Math.random() * 1.6), rise * (0.55 + Math.random() * 0.8), Math.sin(a) * (0.6 + Math.random() * 1.6),
        life * (0.6 + Math.random() * 0.7), size * (0.7 + Math.random() * 0.7), 0, 0, -1.2, 1.4,
        _color.r, _color.g, _color.b, 0.75, intensity, 0, delay + Math.random() * 0.08);
    }
  }

  /** Alpha-blended puffs (dark smoke, dust, steam, mist). `opacity` <= 0.98. */
  smokePuffs(x: number, y: number, z: number, colorHex: number, count: number, radius = 0.9,
    size0 = 1.1, size1 = 2.8, life = 0.9, opacity = 0.5, rise = 1.1, delay = 0.02): void {
    const n = this.scaled(count);
    if (n <= 0) return;
    _color.setHex(colorHex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const rr = radius * (0.35 + Math.random() * 0.65);
      this.frameWrites++;
      this.smoke.write(FxShape.Smoke,
        x + Math.cos(a) * rr * 0.5, y + Math.random() * 0.4, z + Math.sin(a) * rr * 0.5,
        Math.cos(a) * rr * 2.4, rise * (0.5 + Math.random() * 0.8), Math.sin(a) * rr * 2.4,
        life * (0.75 + Math.random() * 0.5), size0 * (0.8 + Math.random() * 0.4), size1 * (0.8 + Math.random() * 0.45),
        0, -0.4, 2.2, _color.r, _color.g, _color.b, opacity, 1, (Math.random() - 0.5) * 1.6,
        delay + Math.random() * 0.06);
    }
  }

  /** Crystal shards, droplets or glowing debris flung outward with gravity. */
  shards(x: number, y: number, z: number, colorHex: number, count: number, speed: number,
    size = 0.24, life = 0.55, gravity = 20, upBias = 0.55, intensity = 1.15, hot = 0.6): void {
    const n = this.scaled(count);
    if (n <= 0) return;
    _color.setHex(colorHex);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * TAU;
      const up = upBias + Math.random() * 0.7;
      const sp = speed * (0.5 + Math.random() * 0.7);
      const h = Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, up * up)));
      this.frameWrites++;
      this.additive.write(FxShape.Shard, x, y, z,
        Math.cos(th) * h * sp, up * sp, Math.sin(th) * h * sp,
        life * (0.65 + Math.random() * 0.6), size * (0.65 + Math.random() * 0.7), 0, 0.022, gravity, 1.1,
        _color.r, _color.g, _color.b, hot, intensity, 0, 0);
    }
  }

  /** Swirling streaks around a vertical axis (wind / tornado / dash wakes). */
  swirl(x: number, y: number, z: number, colorHex: number, count: number, radius: number,
    speed: number, life = 0.38, size = 0.13, intensity = 1.2): void {
    const n = this.scaled(count);
    if (n <= 0) return;
    _color.setHex(colorHex);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + Math.random() * 0.6;
      const rr = radius * (0.6 + Math.random() * 0.5);
      const px = x + Math.cos(a) * rr;
      const pz = z + Math.sin(a) * rr;
      const sp = speed * (0.7 + Math.random() * 0.5);
      this.frameWrites++;
      this.additive.write(FxShape.Spark, px, y + (Math.random() - 0.2) * radius * 0.8, pz,
        -Math.sin(a) * sp + Math.cos(a) * sp * 0.25, sp * (0.15 + Math.random() * 0.35), Math.cos(a) * sp + Math.sin(a) * sp * 0.25,
        life * (0.7 + Math.random() * 0.5), size, 0, 0.05, 0, 3.2,
        _color.r, _color.g, _color.b, 0.7, intensity, 0, Math.random() * 0.04);
    }
  }

  /** Counts a layered impact this frame; true when the frame is already crowded. */
  noteImpact(): boolean {
    this.frameImpacts++;
    return this.frameImpacts > (this.lowDetail ? 4 : 9);
  }

  /**
   * The place of this blow in a run of quick blows, at least as heavy, on the same spot (0 = it opens the run).
   * A flurry shows its first blow in full and the rest as small, quick strikes, so the light never piles up
   * into a white ball over the fighters.
   */
  flurry(x: number, y: number, z: number, weight: number): number {
    let run = 0;
    for (const b of this.blows) {
      if (this.clock - b.t < 0.32 && b.w >= weight && Math.abs(b.y - y) < 3
        && (b.x - x) ** 2 + (b.z - z) ** 2 < 2.6 * 2.6) run = Math.max(run, b.run + 1);
    }
    const b = this.blows[this.blowCursor++ % this.blows.length];
    b.x = x; b.y = y; b.z = z; b.w = weight; b.t = this.clock; b.run = run;
    return run;
  }

  /**
   * The part of its light a new glow (kind 0) or white-hot core (kind 1) keeps: a spot that was lit a moment
   * ago takes less of the next one. Fists, cuts, floor lights and landed blows all bring their own light;
   * on one spot they now stay about as bright as two instead of burning the fighters away.
   */
  private lightShare(kind: number, x: number, y: number, z: number, power: number): number {
    let before = 0;
    for (const l of this.lit) {
      const age = this.clock - l.t;
      if (l.kind === kind && age < 0.2 && (l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2 < 2.2 * 2.2) {
        before += l.power * (1 - age / 0.2);
      }
    }
    const share = power > 0 ? power / (power + 1.5 * before) : 1;
    const l = this.lit[this.litCursor++ % this.lit.length];
    l.kind = kind; l.x = x; l.y = y; l.z = z; l.t = this.clock; l.power = power * share;
    return share;
  }

  get active(): boolean {
    return this.additive.active || this.smoke.active;
  }

  update(dt: number): void {
    this.clock += dt;
    this.frameWrites = 0;
    this.frameImpacts = 0;
    this.additive.update(dt);
    this.smoke.update(dt);
  }

  dispose(): void {
    this.additive.dispose();
    this.smoke.dispose();
    this.group.clear();
  }
}

const _hsl = { h: 0, s: 0, l: 0 };

/** Rough element guess from an accent colour (sRGB hue/lightness), for hits that carry no element. */
export function elementFromColor(hex: number): FxElement {
  _color.setHex(hex).getHSL(_hsl, THREE.SRGBColorSpace);
  const h = _hsl.h * 360, s = _hsl.s, l = _hsl.l;
  if (l < 0.1) return 'dark';
  if (s < 0.22 || l > 0.9) return 'neutral';
  if (h >= 340 || h < 4) return 'haki';
  if (h < 48) return l > 0.68 ? 'neutral' : h < 18 ? 'magma' : 'fire';
  if (h < 70) return 'nika';
  if (h < 165) return 'wind';
  if (h < 200) return l > 0.72 ? 'ice' : 'water';
  if (h < 240) return l > 0.7 ? 'lightning' : 'water';
  if (h < 300) return 'dark';
  return 'neutral';
}

/** True for red..yellow accents, where the stock fire palette blends in. */
function isWarm(hex: number): boolean {
  _color.setHex(hex).getHSL(_hsl, THREE.SRGBColorSpace);
  const h = _hsl.h * 360;
  return _hsl.s < 0.2 || h < 62 || h > 335;
}

const HERO_FX_ELEMENT: Record<string, FxElement> = {
  nami_storm: 'lightning', nami_pre_ts: 'lightning', enel_god: 'lightning', loki_elbaf: 'lightning',
  law_surgeon: 'lightning', franky_cyborg: 'lightning',
  usopp_snipe: 'fire', usopp_sogeking: 'fire', franky_pre_ts: 'fire', sanji: 'fire', sanji_pre_ts: 'fire',
  ace_flame: 'fire', marco_phoenix: 'fire', kaido: 'fire', bigmom_soul: 'fire',
  akainu_magma: 'magma',
  brook_soul: 'ice', brook_pre_ts: 'ice', aokiji_frost: 'ice', whitebeard_quake: 'ice',
  jinbe_tide: 'water',
  zoro: 'wind', zoro_pre_ts: 'wind', smoker_white: 'wind', lucci_cp0: 'wind',
  magellan_venom: 'dark', fujitora_gravity: 'dark', blackbeard_dark: 'dark',
  kizaru_light: 'nika', sengoku_buddha: 'nika',
  shanks_crimson: 'haki', garp_fist: 'haki', rayleigh_dark: 'haki', roger_king: 'haki', luffy_post_ts: 'haki',
};

/** Element used for a hero's generic skill layers ('neutral' = accent-coloured sparks only). */
export function heroFxElement(heroId: string): FxElement {
  return HERO_FX_ELEMENT[heroId] ?? 'neutral';
}

/**
 * Element-specific secondary layer: embers + smoke for fire, shards + mist for ice,
 * crackle for lightning, spray for water, smoke wisps for dark, black-red sparks for haki.
 * `k` is the visual scale (about 0.5 light hit .. 2.2 ultimate).
 */
export function spawnElementSecondary(p: ImpactParticles, element: FxElement,
  x: number, y: number, z: number, k: number, accentHex = 0xffffff): void {
  const s = Math.max(0.4, Math.min(2.6, k));
  const n = (base: number) => Math.max(1, Math.round(base * s));
  switch (element) {
    case 'fire': {
      // Blue/green flames (Marco, custom skins) keep their own hue instead of stock orange.
      const warm = isWarm(accentHex);
      p.sparks(x, y, z, warm ? 0xffb347 : accentHex, n(6), 9 * s, 1, 0, 0.6, 0, 0.14, 0.42, 9, 0.8, 1.4);
      p.embers(x, y, z, warm ? 0xff7a1a : accentHex, n(6), 0.9 * s, 2.6 * s, 1.0);
      if (!p.lowDetail) p.smokePuffs(x, y + 0.2, z, 0x2a211d, n(2), 0.9 * s, 0.9 * s, 2.6 * s, 1.0, 0.42, 1.4);
      break;
    }
    case 'magma':
      p.shards(x, y, z, 0xff5a12, n(6), 8.5 * s, 0.26 * s, 0.7, 24, 0.7, 1.4, 0.5);
      p.embers(x, y, z, 0xff4400, n(7), 1.0 * s, 2.0 * s, 1.15);
      if (!p.lowDetail) p.smokePuffs(x, y + 0.2, z, 0x1d1513, n(3), 1.1 * s, 1.1 * s, 3.2 * s, 1.2, 0.55, 1.2);
      break;
    case 'ice':
      p.shards(x, y, z, 0xbff4ff, n(8), 9.5 * s, 0.3 * s, 0.6, 16, 0.5, 1.25, 0.8);
      p.sparks(x, y, z, 0xe8fbff, n(4), 6 * s, 1, 0, 0.3, 0, 0.1, 0.5, 2, 0.9, 1.5);
      if (!p.lowDetail) p.smokePuffs(x, y, z, 0xd9f5ff, n(2), 1.0 * s, 1.2 * s, 3.0 * s, 0.8, 0.22, 0.5);
      break;
    case 'lightning': {
      p.sparks(x, y, z, 0xd4f1ff, n(9), 17 * s, 1, 0, 0.1, 0, 0.1, 0.18, 4, 0.95, 1.7, 0.03);
      const pops = p.lowDetail ? 1 : n(2);
      for (let i = 0; i < pops; i++) {
        const a = Math.random() * TAU;
        const d = (0.6 + Math.random() * 0.9) * s;
        p.flash(x + Math.cos(a) * d, y + (Math.random() - 0.2) * s, z + Math.sin(a) * d,
          0x9fdcff, 0.9 * s, 0.06, 1.6, 0.03 + i * 0.045);
      }
      break;
    }
    case 'water':
      p.shards(x, y, z, 0x8fdcff, n(9), 8.5 * s, 0.2 * s, 0.6, 22, 0.85, 1.05, 0.55);
      if (!p.lowDetail) p.smokePuffs(x, y, z, 0xe3f7ff, n(3), 1.0 * s, 1.0 * s, 3.0 * s, 0.75, 0.3, 0.8);
      break;
    case 'dark':
      p.sparks(x, y, z, 0xb26bff, n(6), 7 * s, 1, 0, 0.2, 0, 0.14, 0.4, 3, 0.55, 1.2);
      p.smokePuffs(x, y, z, 0x14081f, n(4), 1.2 * s, 1.2 * s, 3.4 * s, 1.1, 0.62, 0.6);
      p.embers(x, y, z, 0x8b3dff, n(4), 1.0 * s, 1.4 * s, 0.9);
      break;
    case 'haki':
      p.sparks(x, y, z, 0xff1e3c, n(8), 13 * s, 1, 0, 0.25, 0, 0.15, 0.3, 8, 0.6, 1.45);
      p.smokePuffs(x, y, z, 0x0a0206, n(3), 0.9 * s, 0.8 * s, 2.4 * s, 0.6, 0.6, 0.9);
      break;
    case 'nika':
      p.sparks(x, y, z, 0xfff3a8, n(7), 10 * s, 1, 0, 0.5, 0, 0.13, 0.45, 6, 0.9, 1.5);
      p.embers(x, y, z, 0xffffff, n(5), 1.0 * s, 1.8 * s, 0.8, 0.16);
      if (!p.lowDetail) p.smokePuffs(x, y + 0.3, z, 0xffffff, n(2), 1.0 * s, 1.2 * s, 2.8 * s, 0.7, 0.55, 1.3);
      break;
    case 'wind':
      p.swirl(x, y, z, 0xd9fff4, n(8), 1.2 * s, 11 * s, 0.4, 0.12, 1.3);
      if (!p.lowDetail) p.smokePuffs(x, Math.max(0.1, y - 0.6), z, 0xe7e5e4, n(2), 1.2 * s, 0.9 * s, 2.6 * s, 0.6, 0.25, 0.4);
      break;
    default:
      p.sparks(x, y, z, accentHex, n(5), 9 * s, 1, 0, 0.3, 0, 0.13, 0.32, 10, 0.85, 1.3);
      break;
  }
}

/** Impact weight tiers: 0 light hit, 1 heavy hit, 2 skill, 3 ultimate. */
export type ImpactWeight = 0 | 1 | 2 | 3;

const W_BURST_SIZE = [1.9, 3.1, 4.0, 5.8];
const W_BURST_LIFE = [0.15, 0.2, 0.24, 0.32];
const W_GLOW_SIZE = [2.2, 3.4, 4.6, 7.2];
const W_GLOW_LIFE = [0.2, 0.28, 0.36, 0.5];
const W_GLOW_INT = [0.42, 0.52, 0.6, 0.72];
const W_RING_S0 = [0.5, 0.7, 0.9, 1.3];
const W_RING_S1 = [2.6, 4.2, 5.6, 8.5];
const W_RING_LIFE = [0.16, 0.22, 0.28, 0.36];
const W_SPARKS = [7, 12, 16, 24];
const W_SPARK_SPEED = [10, 13, 15, 18];
const W_EMBERS = [0, 4, 6, 10];
const W_DUST = [0, 2, 3, 5];
const W_K = [0.55, 0.9, 1.25, 1.8];

/**
 * The shared layered impact: core flash, glow card, camera-facing shock ring,
 * directional sparks, element secondaries, an afterglow and lingering embers/dust.
 * (dirX, dirZ) biases the spark spray along the hit direction; 0,0 = radial.
 * Degrades to flash + glow + a few sparks when many impacts land in one frame.
 * Returns how many blows had just landed on the same spot (see `flurry`).
 */
export function spawnLayeredImpact(p: ImpactParticles, x: number, y: number, z: number,
  accentHex: number, weight: ImpactWeight, element: FxElement = elementFromColor(accentHex),
  dirX = 0, dirZ = 0, scale = 1): number {
  const w = weight;
  const s = Math.max(0.35, Math.min(2.5, scale));
  const crowded = p.noteImpact();
  const run = p.flurry(x, y, z, w);
  if (run > 0) {
    // One of many quick blows: a small strike a little beside the last one, no glow, no ring.
    const a = Math.random() * Math.PI * 2, r = 0.35 * s;
    const bx = x + Math.cos(a) * r, by = y + (Math.random() - 0.5) * 0.8, bz = z + Math.sin(a) * r;
    p.jab(bx, by, bz, accentHex, W_BURST_SIZE[w] * s * 0.56, W_BURST_LIFE[w] * 0.85, dirX, dirZ);
    p.sparks(bx, by, bz, accentHex, 3 + w, W_SPARK_SPEED[w], 0.7, dirX, 0.3, dirZ, 0.12, 0.26, 14);
    return run;
  }
  p.burst(x, y, z, accentHex, W_BURST_SIZE[w] * s, W_BURST_LIFE[w], dirX, dirZ);
  p.glow(x, y, z, accentHex, W_GLOW_SIZE[w] * s, W_GLOW_LIFE[w], W_GLOW_INT[w] * 0.8, 0.25);
  const dl = Math.hypot(dirX, dirZ);
  const bx = dl > 0.01 ? dirX / dl : 0;
  const bz = dl > 0.01 ? dirZ / dl : 0;
  // Sparks fly on with the blow, or all around when it has no direction.
  const spread = dl > 0.01 ? 0.62 : 1;
  if (crowded) {
    p.sparks(x, y, z, accentHex, 3 + w, W_SPARK_SPEED[w], spread, bx, 0.3, bz, 0.14, 0.26, 14);
    return 0;
  }
  if (w > 0) p.ring(x, y, z, accentHex, W_RING_S0[w] * s, W_RING_S1[w] * s, W_RING_LIFE[w], 0.8, 0.5);
  p.sparks(x, y, z, accentHex, W_SPARKS[w], W_SPARK_SPEED[w] * Math.sqrt(s), spread, bx, 0.3, bz,
    0.12 + 0.03 * w, 0.28 + 0.05 * w, 14, 0.85, 1.35);
  if (w === 0) return 0;
  spawnElementSecondary(p, element, x, y, z, W_K[w] * s, accentHex);
  // Slow, wide, dim afterglow so the hit lingers a beat after the flash.
  p.glow(x, y, z, accentHex, W_GLOW_SIZE[w] * s * 1.4, W_GLOW_LIFE[w] * 2, 0.2, 0.1, 0.035);
  if (p.lowDetail) return 0;
  if (w === 3) {
    // Second, white-hot ring a beat later: the "double shock" of a landed ultimate.
    p.ring(x, y, z, 0xffffff, W_RING_S0[w] * s * 0.6, W_RING_S1[w] * s * 0.62, W_RING_LIFE[w] * 0.8, 0.85, 0.9, 0.045);
  }
  const lingering = element === 'neutral' || element === 'haki' || element === 'wind' || element === 'lightning';
  if (lingering && W_EMBERS[w] > 0) {
    p.embers(x, y, z, accentHex, W_EMBERS[w], 0.8 * s, 1.8 * s, 0.75, 0.12, 1.25);
  }
  if (y < 2.6 && W_DUST[w] > 0) {
    p.smokePuffs(x, Math.max(0.12, y - 0.9), z, 0x6b625a, W_DUST[w], 1.0 * s, 1.0 * s, 2.8 * s, 0.85, 0.3, 0.5);
  }
  return 0;
}

let softGlowTexture: THREE.DataTexture | null = null;

/** Cached 64x64 white radial falloff (alpha) for tinted ground light pools and halos. */
export function getSoftGlowTexture(): THREE.DataTexture {
  if (softGlowTexture) return softGlowTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size * 2 - 1;
      const dy = (y + 0.5) / size * 2 - 1;
      const r2 = dx * dx + dy * dy;
      const a = Math.exp(-r2 * 3.2) * Math.max(0, 1 - r2);
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  softGlowTexture = tex;
  return tex;
}
