import * as THREE from 'three';

const MOST = 9000;
const STRIDE = 11;
const { sin, cos, PI, abs, sign } = Math;
const TAU = PI * 2;

/** What a drawn thing is made of (see the fragment shader). */
export const Matter = { Matte: 0, Lava: 1, Flame: 2, Ice: 3, Metal: 4, Spirit: 5 } as const;
export type MatterId = (typeof Matter)[keyof typeof Matter];

const vertexShader = /* glsl */ `
  attribute vec3 facing;
  attribute vec4 tint;
  attribute float matter;
  varying vec3 vN, vE, vL;
  varying vec4 vC;
  varying float vM;
  void main() {
    vec4 at = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * facing;
    vE = -at.xyz;
    vL = position;
    vC = tint;
    vM = matter;
    gl_Position = projectionMatrix * at;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vN, vE, vL;
  varying vec4 vC;
  varying float vM;
  uniform float uTime, uFade;
  uniform vec3 uRim;
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main() {
    vec3 n = normalize(vN), e = normalize(vE);
    if (dot(n, e) < 0.0) n = -n;
    float face = dot(n, e);
    float light = dot(n, normalize(vec3(-0.38, 0.82, 0.44)));
    // Two hard steps, as in a drawn film.
    float lit = 0.5 * smoothstep(0.0, 0.1, light) + 0.5 * smoothstep(0.5, 0.58, light);
    vec3 col = vC.rgb * mix(0.42, 1.08, lit);
    float a = vC.a, ink = 0.85;
    if (vM > 4.5) {
      float skin = pow(1.0 - face, 1.3);
      col = mix(vC.rgb * (0.8 + 0.3 * lit), uRim, skin);
      a *= mix(0.45, 0.96, skin);
      ink = 0.0;
    } else if (vM > 3.5) {
      float shine = smoothstep(0.6, 0.68, light) + 0.5 * smoothstep(0.16, 0.22, light) * (1.0 - smoothstep(0.3, 0.36, light));
      col = vC.rgb * (0.4 + 0.45 * lit + 0.75 * shine) + vec3(0.3) * smoothstep(0.86, 0.92, light);
    } else if (vM > 2.5) {
      float cut = floor((light + grain(vL * 1.7) * 0.7) * 4.0) / 4.0;
      col = mix(vC.rgb * 0.72, vec3(0.94, 1.0, 1.0), clamp(cut * 0.75 + pow(1.0 - face, 2.2), 0.0, 1.0));
      ink = 0.25;
    } else if (vM > 1.5) {
      float f = grain(vL * vec3(2.2, 1.3, 2.2) - vec3(0.0, uTime * 5.5, uTime * 2.5));
      col = mix(vC.rgb, uRim, smoothstep(0.42, 0.86, f + 0.28 * face)) * 1.16;
      a *= smoothstep(0.05, 0.38, face * 0.75 + f * 0.6);
      ink = 0.0;
    } else if (vM > 0.5) {
      float v = abs(grain(vL * 2.0 + vec3(0.0, uTime * 0.4, 0.0)) - 0.5) * 2.0;
      float crack = smoothstep(0.26, 0.03, v);
      col = mix(col * 0.62, mix(vec3(1.0, 0.17, 0.012), vec3(1.0, 0.8, 0.24), smoothstep(0.45, 1.0, crack)) * 1.3, crack);
    }
    col = mix(col, uRim, pow(1.0 - face, 3.0) * 0.5);
    col = mix(col, vec3(0.03, 0.02, 0.045), smoothstep(0.3, 0.17, face) * ink);
    gl_FragColor = vec4(col, a * uFade);
    #include <colorspace_fragment>
  }
`;

/**
 * Things with a body for the further presses of an R: fists, palms, beasts, hammers. They are built
 * from a few round pieces every frame and shaded in two steps with an ink edge, like the heroes.
 */
export class StepSolids {
  private readonly data = new THREE.InterleavedBuffer(new Float32Array(MOST * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
  private readonly index = new THREE.BufferAttribute(new Uint16Array(MOST * 6), 1).setUsage(THREE.DynamicDrawUsage);
  readonly geo = new THREE.BufferGeometry();
  readonly mat = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uFade: { value: 1 }, uRim: { value: new THREE.Color(0xffffff) } },
  });
  readonly mesh = new THREE.Mesh(this.geo, this.mat);
  private readonly at = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix3();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly quat = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly over = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private n = 0;
  private k = 0;
  low = false;

  constructor() {
    const part = (name: string, size: number, offset: number) =>
      this.geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, size, offset));
    part('position', 3, 0);
    part('facing', 3, 3);
    part('tint', 4, 6);
    part('matter', 1, 10);
    this.geo.setIndex(this.index);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mat.forceSinglePass = true;
  }

  begin(): void {
    this.n = this.k = 0;
    this.pose(0, 0, 0);
  }

  /** The following pieces are built in their own frame: +Z forward, +Y up. */
  pose(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, scale = 1): this {
    this.quat.setFromEuler(this.euler.set(pitch, yaw, roll));
    this.at.compose(this.p.set(x, y, z), this.quat, this.s.setScalar(scale));
    this.turn.setFromMatrix4(this.at);
    return this;
  }

  private put(nx: number, ny: number, nz: number, hex: number, alpha: number, matter: number): void {
    const v = this.p.applyMatrix4(this.at);
    const w = this.q.set(nx, ny, nz).applyMatrix3(this.turn).normalize();
    const c = this.color.setHex(hex), a = this.data.array, j = this.n++ * STRIDE;
    a[j] = v.x; a[j + 1] = v.y; a[j + 2] = v.z;
    a[j + 3] = w.x; a[j + 4] = w.y; a[j + 5] = w.z;
    a[j + 6] = c.r; a[j + 7] = c.g; a[j + 8] = c.b; a[j + 9] = alpha;
    a[j + 10] = matter;
  }

  private weave(cols: number, rows: number, write: (u: number, v: number) => void): void {
    if (this.n + (cols + 1) * (rows + 1) > MOST) return;
    const a = this.index.array;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
      const p = this.n;
      write(i / cols, j / rows);
      if (i && j) {
        a[this.k++] = p - rows - 2; a[this.k++] = p - 1; a[this.k++] = p;
        a[this.k++] = p; a[this.k++] = p - rows - 1; a[this.k++] = p - rows - 2;
      }
    }
  }

  /** Egg, or a rounded box the nearer `box` comes to 1. `rough` breaks the surface up like rock. */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, hex: number, matter: MatterId = 0,
    box = 0, alpha = 1, rough = 0): this {
    const small = Math.max(rx, ry, rz) * this.s.x < 0.45 || this.low;
    const f = 1 - box * 0.62, bend = (v: number) => sign(v) * abs(v) ** f;
    this.weave(small ? 9 : 18, small ? 7 : 12, (u, v) => {
      const a = TAU * u, b = PI * v, nx = cos(a) * sin(b), ny = cos(b), nz = sin(a) * sin(b);
      const k = rough ? 1 + rough * (sin(5 * a + 2) * sin(4 * b) + 0.6 * sin(9 * b + 3 * a) * sin(b)) : 1;
      this.p.set(x + bend(cos(a)) * bend(sin(b)) * rx * k, y + bend(ny) * ry * k, z + bend(sin(a)) * bend(sin(b)) * rz * k);
      this.put(nx / rx, ny / ry, nz / rz, hex, alpha, matter);
    });
    return this;
  }

  /** A limb, a body or a handle along a path; `alpha` may fade it out. */
  tube(path: (u: number, out: THREE.Vector3) => void, radius: (u: number) => number, hex: number, matter: MatterId = 0,
    alpha: (u: number) => number = () => 1, steps = 12, sides = 10): this {
    const cols = this.low ? Math.max(5, Math.round(steps * 0.6)) : steps, ring = this.low ? 7 : sides;
    const from = new THREE.Vector3(), to = new THREE.Vector3();
    this.weave(cols, ring, (u, v) => {
      const h = 0.02;
      path(Math.max(0, u - h), from);
      path(Math.min(1, u + h), to);
      this.dir.subVectors(to, from).normalize();
      this.right.set(0, 1, 0);
      if (abs(this.dir.y) > 0.94) this.right.set(0, 0, 1);
      this.right.cross(this.dir).normalize();
      this.over.crossVectors(this.dir, this.right);
      const a = TAU * v, c = cos(a), d = sin(a), r = radius(u);
      const nx = this.right.x * c + this.over.x * d, ny = this.right.y * c + this.over.y * d, nz = this.right.z * c + this.over.z * d;
      path(u, this.p);
      this.p.set(this.p.x + nx * r, this.p.y + ny * r, this.p.z + nz * r);
      this.put(nx, ny, nz, hex, alpha(u), matter);
    });
    return this;
  }

  /** Flat thing with an outline: r(angle) in its XY plane, bulging towards both sides. */
  medal(outline: (a: number, out: { x: number; y: number }) => void, depth: number, hex: number, matter: MatterId = 0, alpha = 1): this {
    const o = { x: 0, y: 0 };
    this.weave(this.low ? 18 : 32, 8, (u, v) => {
      outline(TAU * u, o);
      const b = PI * v, k = sin(b);
      this.p.set(o.x * k, o.y * k, cos(b) * depth);
      this.put(o.x * k, o.y * k, cos(b) * 1.6, hex, alpha, matter);
    });
    return this;
  }

  upload(): void {
    this.geo.setDrawRange(0, this.k);
    this.data.clearUpdateRanges(); this.data.addUpdateRange(0, this.n * STRIDE); this.data.needsUpdate = true;
    this.index.clearUpdateRanges(); this.index.addUpdateRange(0, this.k); this.index.needsUpdate = true;
    this.mesh.visible = this.k > 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}
