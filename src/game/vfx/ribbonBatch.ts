import * as THREE from 'three';
import { glowCover, glowGain, ribbonBoldness, setGlowBlending } from './glowCover';

/**
 * Camera-facing tapered ribbons (slashes, limb trails, bolts), all drawn in one instanced call.
 *
 * The curve of each ribbon is one row of a float texture (xyz and relative width per point), so a new
 * swing only writes a few numbers: no geometry, material or buffer is created during a fight.
 * The outline is built the way `meshline` does it, so ribbons keep the look they had with it.
 */
export interface Ribbon {
  visible: boolean;
  readonly color: THREE.Color;
  opacity: number;
  lineWidth: number;
  /** Share of the ribbon drawn so far, from its tail. */
  visibility: number;
  /** Strength of the white-hot core; 0 paints the ribbon as solid ink. */
  hot: number;
  readonly matrix: THREE.Matrix4;
  /** Row in the point texture and number of points in use. */
  readonly row: number;
  count: number;
}

/** Matrix rows (12), colour and opacity (4), width, shown share, core, row (4), point count (1). */
const STRIDE = 21;

const vertexShader = /* glsl */ `
  uniform sampler2D uPoints;
  uniform float uBoldness;
  attribute vec4 iR0; attribute vec4 iR1; attribute vec4 iR2;
  attribute vec4 iTint; attribute vec4 iLine; attribute float iCount;
  varying vec2 vAlong; varying vec4 vTint; varying vec2 vLook;

  vec4 point(float i) { return texelFetch(uPoints, ivec2(int(i + 0.5), int(iLine.w + 0.5)), 0); }
  vec4 toClip(vec3 p) {
    vec4 q = vec4(p, 1.0);
    return projectionMatrix * modelViewMatrix * vec4(dot(iR0, q), dot(iR1, q), dot(iR2, q), 1.0);
  }
  vec2 onScreen(vec4 clip, float aspect) { return vec2(clip.x / clip.w * aspect, clip.y / clip.w); }
  vec2 heading(vec2 v) { return v / max(length(v), 1e-7); }

  void main() {
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    float last = iCount - 1.0;
    // Points past the end collapse onto the last one and draw nothing.
    float i = min(position.x, last);
    vec4 here = point(i);
    vec4 clip = toClip(here.xyz);
    vec2 cur = onScreen(clip, aspect);
    vec2 dir = vec2(0.0);
    if (i > 0.5) dir += heading(cur - onScreen(toClip(point(i - 1.0).xyz), aspect));
    if (i < last - 0.5) dir += heading(onScreen(toClip(point(i + 1.0).xyz), aspect) - cur);
    dir = heading(dir);
    clip.xy += vec2(-dir.y, dir.x) * (0.5 * uBoldness * iLine.x * here.w * position.y / aspect);
    gl_Position = clip;
    vAlong = vec2(i / max(last, 1.0), position.y > 0.0 ? 0.0 : 1.0);
    vTint = iTint;
    vLook = iLine.yz;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform float uGlowCover; uniform float uGlowGain;
  varying vec2 vAlong; varying vec4 vTint; varying vec2 vLook;

  void main() {
    // The map holds the coloured body in R, the hot core in G and the coverage in A.
    vec4 tx = texture2D(map, vAlong);
    gl_FragColor = vec4(vTint.rgb * tx.r + vec3(tx.g * vLook.y), vTint.a * tx.a);
    if (gl_FragColor.a < 0.01 || vAlong.x > vLook.x) discard;
    #include <colorspace_fragment>
    vec3 lit = gl_FragColor.rgb * gl_FragColor.a;
    if (vLook.y > 0.5) {
      lit *= uGlowGain;
      gl_FragColor = vec4(lit, max(lit.r, max(lit.g, lit.b)) * uGlowCover);
    } else {
      gl_FragColor = vec4(lit, gl_FragColor.a);
    }
  }
`;

export class RibbonBatch extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private readonly points: Float32Array;
  private readonly pointTexture: THREE.DataTexture;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private readonly ribbons: Array<Ribbon | null>;
  private dirty = false;

  constructor(map: THREE.Texture, private readonly capacity: number, private readonly maxPoints: number, name: string) {
    const points = new Float32Array(capacity * maxPoints * 4);
    const pointTexture = new THREE.DataTexture(points, maxPoints, capacity, THREE.RGBAFormat, THREE.FloatType);
    pointTexture.needsUpdate = true;
    const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * STRIDE), STRIDE);
    buffer.setUsage(THREE.DynamicDrawUsage);

    const geo = new THREE.InstancedBufferGeometry();
    const strip = new Float32Array(maxPoints * 6);
    const index: number[] = [];
    for (let i = 0; i < maxPoints; i++) {
      strip.set([i, 1, 0, i, -1, 0], i * 6);
      if (i < maxPoints - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(strip, 3));
    geo.setIndex(index);
    geo.setAttribute('iR0', new THREE.InterleavedBufferAttribute(buffer, 4, 0));
    geo.setAttribute('iR1', new THREE.InterleavedBufferAttribute(buffer, 4, 4));
    geo.setAttribute('iR2', new THREE.InterleavedBufferAttribute(buffer, 4, 8));
    geo.setAttribute('iTint', new THREE.InterleavedBufferAttribute(buffer, 4, 12));
    geo.setAttribute('iLine', new THREE.InterleavedBufferAttribute(buffer, 4, 16));
    geo.setAttribute('iCount', new THREE.InterleavedBufferAttribute(buffer, 1, 20));
    geo.instanceCount = 0;

    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uPoints: { value: pointTexture }, uBoldness: ribbonBoldness, uGlowCover: glowCover, uGlowGain: glowGain },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Ribbons glow on their own where there is no bloom pass: no tone compression.
      toneMapped: false,
    });
    setGlowBlending(mat);

    super(geo, mat);
    this.name = name;
    this.frustumCulled = false;
    this.visible = false;
    this.points = points;
    this.pointTexture = pointTexture;
    this.buffer = buffer;
    this.ribbons = new Array(capacity).fill(null);
  }

  /** A free ribbon, or null when all are in use. */
  acquire(): Ribbon | null {
    const row = this.ribbons.indexOf(null);
    if (row < 0) return null;
    const ribbon: Ribbon = {
      visible: false, color: new THREE.Color(), opacity: 1, lineWidth: 0.3, visibility: 1, hot: 1.25,
      matrix: new THREE.Matrix4(), row, count: 0,
    };
    this.ribbons[row] = ribbon;
    return ribbon;
  }

  release(ribbon: Ribbon): void {
    if (this.ribbons[ribbon.row] === ribbon) this.ribbons[ribbon.row] = null;
    ribbon.visible = false;
    this.touch();
  }

  /** Writes the curve: `count` points as flat xyz, `width` gives the relative width along it (0..1). */
  setPoints(ribbon: Ribbon, flat: ArrayLike<number>, count: number, width: (along: number) => number): void {
    const n = Math.min(count, this.maxPoints);
    let o = ribbon.row * this.maxPoints * 4;
    for (let i = 0; i < n; i++, o += 4) {
      this.points[o] = flat[i * 3];
      this.points[o + 1] = flat[i * 3 + 1];
      this.points[o + 2] = flat[i * 3 + 2];
      this.points[o + 3] = width(i / (n - 1));
    }
    ribbon.count = n;
    this.pointTexture.needsUpdate = true;
    this.touch();
  }

  /**
   * Call after changing the colour, size, place or visibility of any ribbon. The mesh is shown until the
   * next update decides, because the game does not visit hidden objects.
   */
  touch(): void {
    this.dirty = true;
    this.visible = true;
  }

  /** Runs once per frame right before drawing, whatever the order in which effects were spawned. */
  override updateMatrixWorld(force?: boolean): void {
    if (this.dirty) this.flush();
    super.updateMatrixWorld(force);
  }

  private flush(): void {
    this.dirty = false;
    const data = this.buffer.array as Float32Array;
    let n = 0;
    for (const r of this.ribbons) {
      if (!r || !r.visible || r.count < 2 || r.opacity <= 0.003) continue;
      const e = r.matrix.elements;
      const o = n * STRIDE;
      for (let k = 0; k < 3; k++) {
        data[o + k * 4] = e[k];
        data[o + k * 4 + 1] = e[4 + k];
        data[o + k * 4 + 2] = e[8 + k];
        data[o + k * 4 + 3] = e[12 + k];
      }
      data[o + 12] = r.color.r;
      data[o + 13] = r.color.g;
      data[o + 14] = r.color.b;
      data[o + 15] = r.opacity;
      data[o + 16] = r.lineWidth;
      data[o + 17] = r.visibility;
      data[o + 18] = r.hot;
      data[o + 19] = r.row;
      data[o + 20] = r.count;
      n++;
    }
    this.geometry.instanceCount = n;
    this.visible = n > 0;
    if (n === 0) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, n * STRIDE);
    this.buffer.needsUpdate = true;
  }

  dispose(): void {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.pointTexture.dispose();
  }
}
