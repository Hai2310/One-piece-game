import * as THREE from 'three';
import { coveringGlow } from './glowCover';
import { batchable } from './shaderBatch';
import { FORM_GLYPH_GLSL, getFormGlyphAtlas } from './formFxAtlas';
import { PAL_PRIMARY, PAL_SECONDARY, type FormAuraTheme } from './formThemes';

/**
 * Persistent form aura detail layers used by `FormAuraRig`:
 * - one instanced quad mesh (24 GPU-animated billboards): rising flame / cloud / mote wisps
 *   plus the hero's element motif (Nika clouds, dragon scales, rosettes, petals, ghost blades ...)
 * - one ground aura ring with flickering flame licks (reads well from the top-down MOBA camera)
 *
 * 2 draw calls per transformed hero, positions computed in the vertex shader from a time
 * uniform, shared geometry and atlas, no per-frame allocations.
 */
const AURA_PARTICLES = 24;
const WISP_SLOTS = 14;

let sharedQuadGeo: THREE.InstancedBufferGeometry | null = null;
let sharedDiscGeo: THREE.PlaneGeometry | null = null;

function quadGeo(): THREE.InstancedBufferGeometry {
  if (sharedQuadGeo) return sharedQuadGeo;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  const rnd = new Float32Array(AURA_PARTICLES * 4);
  const idx = new Float32Array(AURA_PARTICLES);
  let x = 0x2545f491;
  const rand = () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
  for (let i = 0; i < AURA_PARTICLES; i++) {
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = rand();
    idx[i] = i;
  }
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.setAttribute('aIdx', new THREE.InstancedBufferAttribute(idx, 1));
  geo.instanceCount = AURA_PARTICLES;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  sharedQuadGeo = geo;
  return geo;
}

function discGeo(): THREE.PlaneGeometry {
  if (!sharedDiscGeo) {
    sharedDiscGeo = new THREE.PlaneGeometry(2, 2);
    sharedDiscGeo.rotateX(-Math.PI / 2);
  }
  return sharedDiscGeo;
}

const AURA_VS = /* glsl */ `
  attribute vec4 aRnd;
  attribute float aIdx;
  uniform float uTime;
  uniform float uHeight;
  uniform float uWidth;
  uniform float uIntensity;
  uniform float uPulse;
  uniform vec4 uWisp;   // glyph, ink, count, size
  uniform vec4 uElem;   // glyph, motion, count, ink
  uniform vec4 uElem2;  // size, lo, hi, 0
  uniform vec3 uWispCol;
  uniform vec3 uWispOut;
  uniform vec3 uElemCol;
  uniform vec3 uElemOut;
  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vOutline;
  varying vec4 vMat;
  const float TAU = 6.2831853;

  void main() {
    vec3 P = vec3(0.0);
    float size = 0.0;
    float alpha = 0.0;
    float rot = 0.0;
    vec3 col = vec3(1.0);
    vec3 outl = vec3(0.0);
    float glyph = 0.0;
    float ink = 0.0;
    float dir = aRnd.x > 0.5 ? 1.0 : -1.0;
    float H = uHeight;
    if (aIdx < ${WISP_SLOTS.toFixed(1)}) {
      if (aIdx < uWisp.z) {
        float ph = fract(uTime * (0.34 + aRnd.z * 0.22) * uPulse + aRnd.x);
        float th = aRnd.y * TAU + uTime * (1.1 + aRnd.z * 0.8) * dir + ph * 1.6;
        float r = (0.6 + 0.24 * aRnd.w + 0.1 * sin(ph * 3.14159)) * uWidth;
        P = vec3(cos(th) * r, mix(0.04, 1.04, ph) * H, sin(th) * r);
        float env = sin(ph * 3.14159);
        size = uWisp.w * uWidth * (0.6 + 0.6 * aRnd.w) * (0.55 + 0.45 * env);
        alpha = pow(env, 0.8);
        rot = sin(uTime * 3.0 + aRnd.x * 6.0) * 0.22;
        col = uWispCol;
        outl = uWispOut;
        glyph = uWisp.x;
        ink = uWisp.y;
      }
    } else {
      float local = aIdx - ${WISP_SLOTS.toFixed(1)};
      if (local < uElem.z) {
        float motion = uElem.y;
        float lo = uElem2.y * H;
        float hi = uElem2.z * H;
        float cnt = max(uElem.z, 1.0);
        size = uElem2.x * uWidth * (0.8 + 0.4 * aRnd.w);
        if (motion > 2.5 && motion < 3.5) {
          float th = (local / cnt) * TAU + uTime * 0.7 * dir;
          float r = (0.95 + 0.15 * aRnd.z) * uWidth;
          P = vec3(cos(th) * r, mix(lo, hi, 0.5 + 0.45 * sin(uTime * 0.9 + local * 1.7)), sin(th) * r);
          alpha = 0.75 + 0.25 * sin(uTime * 2.3 + local);
          rot = sin(th) * 0.3;
        } else if (motion > 3.5 && motion < 4.5) {
          float ph = fract(uTime * (0.16 + aRnd.z * 0.1) + aRnd.x);
          float th = aRnd.y * TAU + ph * 2.0 * dir;
          float r = (0.75 + 0.45 * aRnd.w) * uWidth;
          P = vec3(cos(th) * r + sin(ph * 9.0 + aRnd.x * 6.0) * 0.18 * uWidth, mix(hi * 1.05, lo, ph), sin(th) * r);
          alpha = sin(ph * 3.14159);
          rot = sin(ph * 8.0 + aRnd.y * 6.0) * 1.2;
        } else if (motion > 0.5 && motion < 1.5) {
          float ph = fract(uTime * 0.12 + aRnd.w);
          float th = aRnd.y * TAU + uTime * 1.8 * dir;
          float r = (0.82 + 0.2 * aRnd.z) * uWidth;
          P = vec3(cos(th) * r, mix(lo, hi, ph), sin(th) * r);
          alpha = sin(ph * 3.14159);
          rot = th * 0.5;
        } else {
          float ph = fract(uTime * (0.2 + aRnd.z * 0.12) * uPulse + aRnd.x);
          float th = aRnd.y * TAU + uTime * 0.6 * dir;
          float r = (0.7 + 0.35 * aRnd.w) * uWidth;
          P = vec3(cos(th) * r, mix(lo, hi, ph), sin(th) * r);
          alpha = sin(ph * 3.14159);
          size *= 0.7 + 0.5 * ph;
          rot = aRnd.y * TAU + uTime * 0.8 * dir;
        }
        col = uElemCol;
        outl = uElemOut;
        glyph = uElem.x;
        ink = uElem.w;
      }
    }
    // Keep the face readable: thin out anything floating in front of the head.
    float headBand = smoothstep(0.66 * H, 0.76 * H, P.y) * (1.0 - smoothstep(0.92 * H, 1.02 * H, P.y));
    alpha *= 1.0 - 0.65 * headBand * smoothstep(0.0, 0.6, P.z / max(0.001, length(P.xz)));
    alpha *= uIntensity;
    if (alpha <= 0.002 || size <= 0.0001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0); vColor = vec3(0.0); vOutline = vec3(0.0); vMat = vec4(0.0);
      return;
    }
    vec4 mv = modelViewMatrix * vec4(P, 1.0);
    float c = cos(rot);
    float sn = sin(rot);
    vec2 corner = position.xy;
    mv.xy += vec2(corner.x * c - corner.y * sn, corner.x * sn + corner.y * c) * size;
    gl_Position = projectionMatrix * mv;
    vUv = corner + 0.5;
    vColor = col;
    vOutline = outl;
    vMat = vec4(glyph, ink, 0.55, min(alpha, 1.0));
  }
`;

const AURA_FS = /* glsl */ `
  uniform sampler2D uAtlas;
  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vOutline;
  varying vec4 vMat;
  ${FORM_GLYPH_GLSL}
  void main() {
    vec3 m = formGlyph(uAtlas, vMat.x, vUv);
    float inkOn = step(0.05, vMat.y);
    float ol = m.b * inkOn;
    float cover = max(m.r, ol) * vMat.w;
    if (cover < 0.004) discard;
    vec3 col = mix(vColor, vec3(1.0), m.g * vMat.z * (1.0 - vMat.y * 0.6));
    col = mix(col, vOutline, ol);
    gl_FragColor = vec4(col * cover * mix(1.25, 1.0, vMat.y), cover * vMat.y * 0.92);
  }
`;

const GROUND_VS = /* glsl */ `
  uniform float uRadius;
  varying vec2 vP;
  void main() {
    vP = position.xz;
    vec3 p = vec3(position.x * uRadius, 0.035, position.z * uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const GROUND_FS = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vP;
  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float ang = atan(vP.y, vP.x);
    float lick = 0.5 + 0.5 * sin(ang * 9.0 + uTime * 5.0 + sin(ang * 4.0 - uTime * 3.0) * 1.5);
    float breathe = 0.82 + 0.18 * sin(uTime * 2.6);
    float ringR = 0.56 + 0.04 * sin(uTime * 2.4);
    float ring = exp(-pow((r - ringR) / (0.045 + 0.04 * lick), 2.0));
    float tongue = step(ringR, r) * (1.0 - smoothstep(ringR, ringR + 0.1 + 0.3 * lick, r));
    float fill = (1.0 - smoothstep(0.0, ringR, r)) * 0.22;
    vec3 col = mix(uA, uB, ring * 0.45) * (ring * 1.05 + tongue * 0.55 * lick + fill);
    col *= uIntensity * breathe;
    if (max(col.r, max(col.g, col.b)) < 0.003) discard;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function resolveHex(hex: number, primary: number, secondary: number): number {
  if (hex === PAL_PRIMARY) return primary;
  if (hex === PAL_SECONDARY) return secondary;
  return hex;
}

export class FormAuraLayers {
  readonly particles: THREE.Mesh;
  readonly ground: THREE.Mesh;
  private readonly pu: Record<string, THREE.IUniform>;
  private readonly gu: Record<string, THREE.IUniform>;
  private readonly materials: THREE.ShaderMaterial[];

  constructor() {
    this.pu = {
      uTime: { value: 0 },
      uHeight: { value: 3.2 },
      uWidth: { value: 1 },
      uIntensity: { value: 1 },
      uPulse: { value: 1 },
      uWisp: { value: new THREE.Vector4(3, 0, 10, 0.2) },
      uElem: { value: new THREE.Vector4(0, 2, 6, 0) },
      uElem2: { value: new THREE.Vector4(0.2, 0.05, 1, 0) },
      uWispCol: { value: new THREE.Color() },
      uWispOut: { value: new THREE.Color() },
      uElemCol: { value: new THREE.Color() },
      uElemOut: { value: new THREE.Color() },
      uAtlas: { value: getFormGlyphAtlas() },
    };
    this.gu = {
      uTime: this.pu.uTime,
      uIntensity: { value: 0.5 },
      uRadius: { value: 1.5 },
      uA: { value: new THREE.Color() },
      uB: { value: new THREE.Color() },
    };
    const pm = new THREE.ShaderMaterial({
      uniforms: this.pu,
      vertexShader: AURA_VS,
      fragmentShader: AURA_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    const gm = new THREE.ShaderMaterial({
      uniforms: this.gu,
      vertexShader: GROUND_VS,
      fragmentShader: GROUND_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    batchable(coveringGlow(gm), 'aura_ground', ['uTime', 'uIntensity', 'uRadius', 'uA', 'uB']);
    pm.name = 'form_aura_wisps';
    gm.name = 'form_aura_ground';
    this.materials = [pm, gm];
    this.particles = new THREE.Mesh(quadGeo(), pm);
    this.ground = new THREE.Mesh(discGeo(), gm);
    for (const m of [this.particles, this.ground]) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
    }
    this.particles.renderOrder = 4;
    this.ground.renderOrder = 1;
  }

  /** Call when the hero's form / palette changes (not every frame). */
  setTheme(aura: FormAuraTheme, primaryHex: number, secondaryHex: number, steamOnly: boolean): void {
    const wispCount = steamOnly ? 8 : 12;
    (this.pu.uWisp.value as THREE.Vector4).set(aura.wisp, aura.wispInk, wispCount, aura.wisp === 0 ? 0.16 : 0.24);
    (this.pu.uElem.value as THREE.Vector4).set(aura.glyph, aura.motion, Math.min(10, aura.count), aura.ink);
    (this.pu.uElem2.value as THREE.Vector4).set(aura.size, aura.lo, aura.hi, 0);
    (this.pu.uWispCol.value as THREE.Color).setHex(resolveHex(aura.wispHex, primaryHex, secondaryHex));
    (this.pu.uWispOut.value as THREE.Color).setHex(resolveHex(aura.wispOutline, primaryHex, secondaryHex));
    (this.pu.uElemCol.value as THREE.Color).setHex(resolveHex(aura.color, primaryHex, secondaryHex));
    (this.pu.uElemOut.value as THREE.Color).setHex(resolveHex(aura.outline, primaryHex, secondaryHex));
    (this.gu.uA.value as THREE.Color).setHex(resolveHex(aura.groundHex, primaryHex, secondaryHex));
    (this.gu.uB.value as THREE.Color).setHex(secondaryHex);
  }

  update(elapsed: number, height: number, widthScale: number, intensity: number, pulse: number, flash: number): void {
    this.pu.uTime.value = elapsed;
    this.pu.uHeight.value = height;
    this.pu.uWidth.value = widthScale;
    this.pu.uIntensity.value = Math.min(1.25, intensity * (1 + flash * 0.4));
    this.pu.uPulse.value = pulse;
    this.gu.uIntensity.value = Math.min(1.1, 0.42 * intensity * pulse * (1 + flash * 0.8));
    this.gu.uRadius.value = 1.55 * widthScale * (1 + flash * 0.25);
  }

  dispose(): void {
    for (const m of this.materials) m.dispose();
    this.particles.parent?.remove(this.particles);
    this.ground.parent?.remove(this.ground);
  }
}
