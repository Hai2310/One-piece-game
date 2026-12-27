import * as THREE from 'three';
import { fxNoise } from './noise';
import { RAMP_ROWS, rampTexture } from './ramps';

/** Clock, pictures and screen kind, shared by every drawn layer. */
export type FxUniforms = {
  uTime: THREE.IUniform<number>; uGen: THREE.IUniform<number>; uLdr: THREE.IUniform<number>;
  uNoise: THREE.IUniform<THREE.Texture>; uRamp: THREE.IUniform<THREE.Texture>;
  uWho: THREE.IUniform<THREE.Vector4[]>; uTall: THREE.IUniform<number>;
};
export const fxUniforms = (): FxUniforms => ({
  uTime: { value: 0 }, uGen: { value: 0 }, uLdr: { value: 1 }, uNoise: { value: fxNoise() }, uRamp: { value: rampTexture() },
  uWho: { value: Array.from({ length: MOST_SEEN }, () => new THREE.Vector4(0, 0, 1, 0)) }, uTall: { value: 1.6 },
});

/** Whoever has to stay visible: where he stands and how tall he is. */
export type Seen = { readonly foot: THREE.Vector3; readonly height: number };
/** So many fighters at once get a clear view. */
export const MOST_SEEN = 4;
const _view = new THREE.Vector3();
const _port = new THREE.Vector4();

/** Finds the fighters on the picture of the camera that is drawing: flames, smoke and light in front of them thin out there. */
export function watch(u: FxUniforms, seen: readonly Seen[], renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
  const world = camera.matrixWorldInverse.elements, lens = camera.projectionMatrix.elements;
  renderer.getCurrentViewport(_port);
  for (let i = 0; i < MOST_SEEN; i++) {
    const who = seen[i], out = u.uWho.value[i];
    if (who) _view.copy(who.foot).setY(who.foot.y + who.height * 0.5).applyMatrix4(camera.matrixWorldInverse);
    const far = -_view.z;
    if (!who || far < 0.5) { out.set(0, 0, 1, 0); continue; }
    out.set(_port.x + (lens[0] * _view.x / far * 0.5 + 0.5) * _port.z, _port.y + (lens[5] * _view.y / far * 0.5 + 0.5) * _port.w,
      0.38 * who.height * lens[0] / far * 0.5 * _port.z, far);
  }
  // Seen from above a body is shorter and as deep as it is wide.
  u.uTall.value = Math.hypot(0.66 * world[5], 0.38 * world[6]) / 0.38;
}

export const VERT_HEAD = /* glsl */ `
  uniform float uTime, uGen;
  const vec4 GONE = vec4(2.0, 2.0, 2.0, 1.0);
  float easeOut(float t, float p) { return 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), p); }
`;

/**
 * `edge`: a hard outline without steps. `cel`: a soft value cut into the few flat tones of a drawing.
 * `paint`: tone k of a ramp at strength a. A drawn spot hides part of what lies behind it (its ramp says how much), so fire
 * stays orange on snow and does not end as white. `uLdr`: straight to the screen, nothing brighter than white.
 */
export const FRAG_HEAD = /* glsl */ `
  uniform sampler2D uNoise, uRamp;
  uniform float uTime, uLdr;
  vec4 nz(vec2 p) { return texture2D(uNoise, p); }
  float edge(float d) { return clamp(d / max(fwidth(d), 0.0001) + 0.5, 0.0, 1.0); }
#ifdef VEIL
  uniform vec4 uWho[4]; // a fighter's middle in pixels, half his width, how far away he is
  uniform float uTall;
  float veil = VEIL; // how much of this is taken away in front of a fighter
  float clearView() {
    float k = 1.0, far = 1.0 / gl_FragCoord.w;
    for (int i = 0; i < 4; i++) {
      vec2 d = (gl_FragCoord.xy - uWho[i].xy) / vec2(uWho[i].z, uWho[i].z * uTall);
      k = min(k, 1.0 - veil * (1.0 - smoothstep(0.35, 1.0, dot(d, d))) * smoothstep(0.15, 0.7, uWho[i].w - far));
    }
    return k;
  }
#endif
  float cel(float k, float n) {
    float s = k * n, w = 0.07 + min(fwidth(s), 0.4), f = fract(s);
    return (floor(s) + smoothstep(0.5 - w, 0.5 + w, f)) / n;
  }
  void paint(float k, float a, float row, float gain, float cover) {
  #ifdef VEIL
    a = min(a, 1.0) * clearView();
  #endif
    if (a < 0.004) discard;
    vec4 c = texture2D(uRamp, vec2(clamp(k, 0.0, 1.0) * 0.984375 + 0.0078125, (row + 0.5) / ${RAMP_ROWS}.0));
    gl_FragColor = vec4(c.rgb * gain, 1.0);
    #include <colorspace_fragment>
    a = min(a, 1.0);
    gl_FragColor = vec4(mix(gl_FragColor.rgb, min(gl_FragColor.rgb, vec3(1.0)), uLdr) * a, a * c.a * cover);
  }
`;

export interface FieldSpec {
  name: string;
  /** How many can be alive at once; the oldest makes room. */
  cap: number;
  /** One corner list for all: (u, v, 0) or the points of a body. */
  corners: ArrayLike<number>;
  index: ArrayLike<number>;
  /** More that belongs to each corner. */
  extra?: Record<string, THREE.BufferAttribute>;
  /** Number of vec4 attributes iA, iB, … */
  vecs: number;
  vert: string;
  frag: string;
  order: number;
  ground?: boolean;
  /** Real bodies: hide what is behind them and each other. */
  solid?: boolean;
  /** How much of it goes away where it lies in front of a fighter, 0 to 1. */
  veil?: number;
}

const NAMES = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'];

/** A ring of drawn things that share one shape and one draw call. The graphics card moves them; here they are only written down once. */
export class FxField {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly at: Float32Array;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private readonly stride: number;
  // The packed vertex data (including colour, age and random seed) can be identical on reuse.
  // Keep ownership on the CPU so an expired cast cannot steer a later occupant.
  private readonly revisions: Uint32Array;
  revision(at: number): number { return this.revisions[at / this.stride]; }
  private cursor = 0;
  private low = Infinity;
  private high = -1;
  private most = 0;
  private until = 0;
  /** What `slot` gave last. */
  last = 0;

  constructor(private readonly spec: FieldSpec, uniforms: FxUniforms, before?: (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spec.corners), 3));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(spec.index), 1));
    for (const [name, a] of Object.entries(spec.extra ?? {})) geometry.setAttribute(name, a);
    this.stride = spec.vecs * 4;
    this.revisions = new Uint32Array(spec.cap);
    this.at = new Float32Array(spec.cap * this.stride);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.at, this.stride, 1).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < spec.vecs; i++) geometry.setAttribute(NAMES[i], new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    geometry.instanceCount = 0;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const material = new THREE.ShaderMaterial({
      name: spec.name, defines: spec.veil ? { VEIL: spec.veil.toFixed(2) } : {}, uniforms: uniforms as unknown as Record<string, THREE.IUniform>, vertexShader: spec.vert, fragmentShader: spec.frag,
      transparent: true, depthTest: true, depthWrite: !!spec.solid, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: !!spec.ground, polygonOffsetFactor: spec.ground ? -2 : 0, polygonOffsetUnits: spec.ground ? -5 : 0,
    });
    material.forceSinglePass = true;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = spec.name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = spec.order;
    this.mesh.visible = false;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    this.mesh.raycast = () => {};
    this.mesh.onBeforeRender = (renderer, _scene, camera) => {
      uniforms.uLdr.value = renderer.getRenderTarget() ? 0 : 1;
      before?.(renderer, camera);
    };
  }

  /** Where the next thing is written, and that it lives from `birth` for `life` seconds. */
  slot(birth: number, life: number): number {
    const i = this.cursor;
    this.cursor = (i + 1) % this.spec.cap;
    this.revisions[i]++;
    if (i < this.low) this.low = i;
    if (i > this.high) this.high = i;
    if (i >= this.most) this.most = i + 1;
    if (birth + life > this.until) this.until = birth + life;
    return (this.last = i * this.stride);
  }

  /** Something written earlier has been changed by hand. `at` is what `slot` gave. */
  touch(at: number): void {
    const i = at / this.stride;
    if (i < this.low) this.low = i;
    if (i > this.high) this.high = i;
  }

  flush(now: number): void {
    if (this.high >= this.low) {
      // The renderer forgets the ranges once they are sent. Two updates before one picture must both arrive.
      if (this.buffer.updateRanges.length > 24) { this.buffer.clearUpdateRanges(); this.low = 0; this.high = this.spec.cap - 1; }
      this.buffer.addUpdateRange(this.low * this.stride, (this.high - this.low + 1) * this.stride);
      this.buffer.needsUpdate = true;
      this.mesh.geometry.instanceCount = this.most;
      this.low = Infinity;
      this.high = -1;
    }
    this.mesh.visible = now < this.until;
    // Nothing alive: the next effect starts at the front again, so that only few corners are looked at.
    if (!this.mesh.visible && this.most) {
      this.cursor = this.most = 0;
      this.mesh.geometry.instanceCount = 0;
    }
  }

  clear(): void {
    this.until = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A sheet of cols × rows little squares whose corners carry (u, v) from 0 to 1. */
export function sheet(cols: number, rows: number): { corners: number[]; index: number[] } {
  const corners: number[] = [], index: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) corners.push(i / cols, j / rows, 0);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      index.push(a, b, d, a, d, c);
    }
  }
  return { corners, index };
}
