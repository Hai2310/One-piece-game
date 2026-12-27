import * as THREE from 'three';

// Bake the centre lines only on emission. All live strokes share one draw call.
// The vertex shader faces each cross section toward the camera (also for overhead views).
const SLOTS = 128;
const STEPS = 48;
const VERTICES = (STEPS + 1) * 2;
const STRIDE = 20;
const vertexShader = /* glsl */ `
  uniform float clockSec;
  attribute vec3 direction;
  attribute vec4 stroke;
  attribute vec3 edge;
  attribute vec3 core;
  attribute vec4 shape;
  varying vec3 vEdge;
  varying vec3 vCore;
  varying vec3 vPhase;
  varying vec3 vShape;
  void main() {
    float age = (clockSec - stroke.z) / max(stroke.w, 0.001);
    float t = stroke.x;
    float even = pow(max(0.0, 4.0*t*(1.0-t)), 0.54);
    // Swing taper: a needle tail and the full body just behind the leading edge.
    float swing = min(1.0, pow(max(t, 0.0), 0.55) * pow(max(1.0-t, 0.0), 0.18) * 1.5);
    float taper = mix(even, swing, shape.x);
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vec3 tangentView = mat3(modelViewMatrix) * direction;
    vec3 across = cross(tangentView, -p.xyz);
    across /= max(length(across), 0.0001);
    // Fast in, slow out: full width almost at once, then a long thinning fade.
    float envelope = smoothstep(0., 0.06, age) * (1.-smoothstep(0.3, 1., age));
    p.xyz += across * stroke.y * taper * envelope;
    gl_Position = projectionMatrix * p;
    vPhase = vec3(t, sign(stroke.y), age);
    vEdge = edge;
    vCore = core;
    vShape = shape.yzw;
  }
`;
const fragmentShader = /* glsl */ `
  varying vec3 vEdge;
  varying vec3 vCore;
  varying vec3 vPhase;
  varying vec3 vShape;
  void main() {
    float t = vPhase.x;
    float age = vPhase.z;
    float head = 1.16 * (1. - pow(1. - min(age * 3.4 * vShape.z, 1.), 2.));
    float tail = max(-0.16, (age-0.42)*2.);
    float visibleBand = smoothstep(tail,tail+0.16,t) * (1.-smoothstep(head-0.14,head,t));
    float d = abs(vPhase.y);
    float glow = (1.-d)*(1.-d);
    float aa = min(0.32, 0.65*fwidth(d));
    float band = 1.-smoothstep(0.3-aa,0.46+aa,d);
    float spine = 1.-smoothstep(0.05-aa,0.16+aa,d);
    float filament = 1.-smoothstep(0.005,0.06+aa,abs(vPhase.y-0.59+0.1*sin(t*7.+age*4.)));
    float fade = visibleBand * (1.-smoothstep(0.42,1.,age)) * vShape.y;
    vec3 col;
    float occl;
    if (vCore.r < 0.) {
      // Black core with a glowing coloured rim (Haki, darkness).
      col = vEdge * (glow*1.5 + band*0.3) * (1.-spine);
      occl = max(spine*0.95, band*0.55);
    } else {
      // Saturated rim, white-hot spine; the leading edge burns hottest (HDR for bloom).
      float lead = smoothstep(head-0.35, head-0.05, t);
      vec3 body = mix(vEdge, abs(vCore), 0.42*glow);
      col = body*(glow*0.95 + band*0.5) + vec3(spine*0.98 + filament*0.21)*(1.+vShape.x*(0.6+0.6*lead));
      occl = band*0.3;
    }
    // Premultiplied: rgb adds light, alpha darkens the ground behind for contrast.
    gl_FragColor = vec4(col*fade, occl*fade);
    #include <colorspace_fragment>
  }
`;

export class ComboRibbons {
  private readonly data = new THREE.InterleavedBuffer(
    new Float32Array(SLOTS * VERTICES * STRIDE), STRIDE
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { clockSec: { value: 0 } },
    vertexShader, fragmentShader, side: THREE.DoubleSide, transparent: true,
    depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private readonly point = new THREE.Vector3();
  private readonly edge = new THREE.Color();
  private readonly core = new THREE.Color();
  private cursor = 0;
  private clock = 0;
  private end = 0;

  constructor() {
    const attribute = (name: string, size: number, offset: number) =>
      this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, size, offset));
    attribute('position', 3, 0);
    attribute('direction', 3, 3);
    attribute('stroke', 4, 6);
    attribute('edge', 3, 10);
    attribute('core', 3, 13);
    attribute('shape', 4, 16);
    const indices = [];
    for (let i = 0; i < SLOTS; i++) {
      for (let j = 0; j < STEPS; j++) {
        const k = i * VERTICES + 2 * j;
        indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    }
    this.geometry.setIndex(indices);
    this.mesh.name = 'Combo strokes';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.material.forceSinglePass = true;
  }

  /**
   * taper: 0 even, 1 swing (needle tail, thick head). hot: extra white-hot core (HDR).
   * alpha: overall strength (afterimages). sweep: speed of the reveal along the stroke.
   */
  emit(edge: number, core: number, width: number, duration: number, delay: number,
       path: (t: number, out: THREE.Vector3) => void, taper = 0, hot = .6, alpha = 1, sweep = 1) {
    const start = (this.cursor++ % SLOTS) * VERTICES * STRIDE;
    const a = this.data.array;
    this.edge.setHex(edge);
    this.core.setHex(Math.abs(core));
    // The sign carries the black lightning core flag without another vertex attribute.
    if (core < 0) this.core.r = -Math.max(this.core.r, 0.001);
    for (let j = 0; j <= STEPS; j++) {
      const t = j / STEPS;
      path(t, this.point);
      for (let k = 0; k < 2; k++) {
        const i = start + (j * 2 + k) * STRIDE;
        this.point.toArray(a, i);
        a[i + 6] = t;
        a[i + 7] = k ? width : -width;
        a[i + 8] = this.clock + delay;
        a[i + 9] = duration;
        this.edge.toArray(a, i + 10);
        this.core.toArray(a, i + 13);
        a[i + 16] = taper;
        a[i + 17] = hot;
        a[i + 18] = alpha;
        a[i + 19] = sweep;
      }
    }
    for (let j = 0; j <= STEPS; j++) {
      const i = start + j * 2 * STRIDE;
      const prev = j === 0 ? i : i - 2 * STRIDE;
      const next = j === STEPS ? i : i + 2 * STRIDE;
      for (let k = 0; k < 3; k++) {
        a[i + k + 3] = a[i + k + 3 + STRIDE] = a[next + k] - a[prev + k];
      }
    }
    this.data.addUpdateRange(start, VERTICES * STRIDE);
    this.data.needsUpdate = true;
    this.geometry.setDrawRange(0, Math.min(SLOTS, this.cursor) * STEPS * 6);
    this.mesh.visible = true;
    this.end = Math.max(this.end, this.clock + delay + duration);
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    this.clock += dt;
    if (this.clock >= this.end) {
      this.mesh.visible = false;
      this.clock = this.end = this.cursor = 0;
      this.data.clearUpdateRanges();
    }
    this.material.uniforms.clockSec.value = this.clock;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
