import * as THREE from 'three';
import { FRAG_HEAD, VERT_HEAD, type FxUniforms } from './field';
import { rampRow, type Ramp, type RampName } from './ramps';

/** Places remembered for each stream; the newest comes first. */
const POINTS = 56;

const vert = VERT_HEAD + /* glsl */ `
  uniform sampler2D uWay;
  attribute vec4 iA; // row, half width, seconds a place stays alight, ramp
  attribute vec4 iB; // number of places, seed, strength, -
  varying vec4 vU; // birth, across, how much of it is left, ramp
  varying vec3 vF; // seed, strength, metres from the head / width
  vec4 spot(float i) { return texelFetch(uWay, ivec2(int(clamp(i, 0.0, iB.x - 1.0) + 0.5), int(iA.x + 0.5)), 0); }
  void main() {
    float i = min(position.x, iB.x - 1.0);
    vec4 p = spot(i);
    vec3 d = spot(i - 1.0).xyz - spot(i + 1.0).xyz, eye = normalize(cameraPosition - p.xyz);
    float left = clamp(1.0 - (uTime - p.w) / iA.z, 0.0, 1.0), far = distance(spot(0.0).xyz, p.xyz) / iA.y;
    vec3 across = cross(d, eye);
    across /= max(length(across), 0.0001);
    // Round at the head, a long point at the tail.
    float w = iA.y * pow(left, 0.75) * sqrt(clamp(0.12 + far * 0.8, 0.0, 1.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p.xyz + across * position.y * w, 1.0);
    vU = vec4(p.w, position.y, left, iA.w);
    vF = vec3(iB.y, iB.z, far);
  }
`;
const frag = FRAG_HEAD + /* glsl */ `
  varying vec4 vU;
  varying vec3 vF;
  void main() {
    float x = abs(vU.y), old = 1.0 - vU.z;
    vec4 n = nz(vec2(vU.x * 1.1 + uTime * 0.5, vU.y * 0.24 + vF.x)), m = nz(vec2(vU.x * 2.7 + uTime * 0.9, vU.y * 0.5 + vF.x * 3.0));
    float body = 1.0 - x + (n.g - 0.5) * (0.35 + 0.9 * old) + (m.g - 0.5) * 0.3 - old * old * 0.75;
    float k = cel(clamp(0.1 + body * 0.72 - old * 0.25, 0.0, 1.0), 5.0);
    paint(k, edge(body - 0.1) * smoothstep(0.0, 0.12, vU.z) * vF.y, vU.w, 1.12, 1.0);
  }
`;

/** One of them: told again and again where its head is. */
export interface Stream { to(x: number, y: number, z: number, width?: number): void }

/** Broad burning ribbons that follow whatever flies: one unbroken body each, all in a single draw call. */
export class Streams {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly way: Float32Array;
  private readonly picture: THREE.DataTexture;
  private readonly data: Float32Array;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private readonly owner: number[];
  private readonly until: number[];
  private next = 0;
  private now = 0;

  constructor(uniforms: FxUniforms, private readonly cap = 16) {
    this.way = new Float32Array(POINTS * cap * 4);
    this.picture = new THREE.DataTexture(this.way, POINTS, cap, THREE.RGBAFormat, THREE.FloatType);
    this.picture.needsUpdate = true;
    this.data = new Float32Array(cap * 8);
    this.owner = new Array(cap).fill(0);
    this.until = new Array(cap).fill(0);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, 8, 1).setUsage(THREE.DynamicDrawUsage);
    const geometry = new THREE.InstancedBufferGeometry(), corners: number[] = [], index: number[] = [];
    for (let i = 0; i < POINTS; i++) {
      corners.push(i, 1, 0, i, -1, 0);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners), 3));
    geometry.setIndex(index);
    geometry.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    geometry.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
    geometry.instanceCount = cap;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const material = new THREE.ShaderMaterial({
      name: 'Anime streams', uniforms: { ...uniforms, uWay: { value: this.picture } } as unknown as Record<string, THREE.IUniform>, vertexShader: vert, fragmentShader: frag,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false,
    });
    material.forceSinglePass = true;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Anime streams';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
    this.mesh.onBeforeRender = (renderer) => { uniforms.uLdr.value = renderer.getRenderTarget() ? 0 : 1; };
  }

  /** A new stream; the oldest makes room. `stay`: how long a place it has passed stays alight. */
  open(tone: RampName | Ramp, width: number, stay: number, power = 1): Stream {
    const row = this.next, mine = ++this.owner[row], d = this.data, o = row * 8;
    this.next = (row + 1) % this.cap;
    d.set([row, width, stay, rampRow(tone), 0, Math.random(), power, 0], o);
    return { to: (x, y, z, w) => {
      if (this.owner[row] !== mine) return;
      const a = this.way, s = row * POINTS * 4;
      a.copyWithin(s + 4, s, s + (POINTS - 1) * 4);
      a[s] = x; a[s + 1] = y; a[s + 2] = z; a[s + 3] = this.now;
      d[o + 4] = Math.min(POINTS, d[o + 4] + 1);
      if (w !== undefined) d[o + 1] = w;
      this.until[row] = this.now + stay;
      this.picture.needsUpdate = this.buffer.needsUpdate = true;
    } };
  }

  update(now: number): void {
    this.now = now;
    let alive = false;
    for (let i = 0; i < this.cap; i++) {
      if (this.until[i] > now) alive = true;
      else if (this.data[i * 8 + 4]) { this.data[i * 8 + 4] = 0; this.buffer.needsUpdate = true; }
    }
    this.mesh.visible = alive;
  }
  clear(): void {
    this.until.fill(0);
    for (let i = 0; i < this.cap; i++) { this.owner[i]++; this.data[i * 8 + 4] = 0; }
    this.buffer.needsUpdate = true;
    this.mesh.visible = false;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.picture.dispose();
  }
}
