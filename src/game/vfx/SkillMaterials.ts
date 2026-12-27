import * as THREE from 'three';
import { getSoftGlowTexture } from './ImpactParticles';

/**
 * Analytic shader patches for pooled skill meshes. They replace pre-coloured textures
 * (pink/orange shockwave ring art, cyan slash crescent) that turned muddy when tinted
 * with other accents, so every accent stays saturated with a white-hot core.
 * Each material keeps its own uniforms in `userData`; all patched materials of one kind
 * share a single compiled program.
 */

export const RING_FRAGMENT = /* glsl */ `
#ifdef USE_MAP
  vec2 rq = vMapUv * 2.0 - 1.0;
  float rr = length(rq);
  float rw = max(mix(0.12, 0.04, uRingT), fwidth(rr) * 1.5);
  float band = exp(-pow((rr - 0.85) / rw, 2.0));
  float haze = 0.3 * smoothstep(0.2, 0.85, rr) * (1.0 - smoothstep(0.85, 0.9, rr)) * (1.0 - uRingT);
  float ang = atan(rq.y, rq.x);
  float streak = 0.72 + 0.28 * sin(ang * 9.0 + uRingSeed) * sin(ang * 5.0 - uRingSeed * 1.7);
  float hotMask = exp(-pow((rr - 0.87) / (rw * 0.45), 2.0)) * (1.0 - 0.7 * uRingT);
  diffuseColor.rgb = mix(diffuseColor.rgb * 1.45, vec3(1.25), clamp(hotMask * 0.6, 0.0, 1.0));
  diffuseColor.a *= clamp((band * streak + haze) * (1.0 - smoothstep(0.95, 1.0, rr)), 0.0, 1.0);
#endif
`;

/** Shock ring: thick soft band that thins as it expands, white-hot front, faint inner haze. */
export function installAnalyticRing(mat: THREE.MeshBasicMaterial): void {
  const ringT = { value: 0 };
  const ringSeed = { value: Math.random() * 6.28 };
  mat.userData.ringT = ringT;
  mat.userData.ringSeed = ringSeed;
  // Neutral placeholder: only enables the UV varying, never sampled.
  mat.map = getSoftGlowTexture();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRingT = ringT;
    shader.uniforms.uRingSeed = ringSeed;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRingT;\nuniform float uRingSeed;')
      .replace('#include <map_fragment>', RING_FRAGMENT);
  };
  mat.customProgramCacheKey = () => 'vfx-analytic-ring-v1';
  mat.needsUpdate = true;
}

/** Sets the patched ring's life fraction (0..1); no-op on unpatched materials. */
export function setRingProgress(mat: THREE.Material, t: number, reseed = false): void {
  const u = mat.userData.ringT as { value: number } | undefined;
  if (!u) return;
  u.value = t;
  if (reseed) (mat.userData.ringSeed as { value: number }).value = Math.random() * 6.28;
}

export const SLASH_FRAGMENT = /* glsl */ `
#ifdef USE_MAP
  vec2 sp = (vMapUv * 2.0 - 1.0) * uSlashGeo.y;
  float sr = length(sp);
  float sb = clamp((sr - uSlashGeo.x) / (uSlashGeo.y - uSlashGeo.x), 0.0, 1.0);
  float sa = clamp((atan(sp.y, sp.x) - uSlashGeo.z) / uSlashGeo.w, 0.0, 1.0);
  float taper = pow(max(sin(sa * 3.14159265), 0.0), 0.7);
  // The blade sweeps in along the arc during the first 30% of life; its tail erodes after it.
  float head = smoothstep(0.0, 0.3, uSlashT) * 1.15;
  float tail = smoothstep(0.25, 1.0, uSlashT) * 1.1 - 0.08;
  float sweep = (1.0 - smoothstep(head - 0.12, head, sa)) * smoothstep(tail, tail + 0.22, sa);
  float d = abs(sb - 0.55) / max(0.05, 0.45 * taper);
  float rim = exp(-d * d * 2.4);
  float core = exp(-d * d * 26.0) * taper;
  float lead = 1.0 + 0.7 * (1.0 - smoothstep(0.0, 0.22, head - sa));
  diffuseColor.rgb = mix(diffuseColor.rgb * 1.5, vec3(1.35), clamp(core, 0.0, 1.0)) * lead;
  diffuseColor.a *= clamp(rim * sweep * (0.35 + 0.65 * taper), 0.0, 1.0);
#endif
`;

/**
 * Slash crescent core on a RingGeometry(inner, outer, ..., thetaStart, thetaLength):
 * white-hot spine, saturated rim in `material.color`, sweep-in and tail erosion.
 */
export function installAnalyticSlashCore(mat: THREE.MeshBasicMaterial, inner: number, outer: number,
  thetaStart: number, thetaLength: number): void {
  const slashT = { value: 0 };
  const slashGeo = { value: new THREE.Vector4(inner, outer, thetaStart, thetaLength) };
  mat.userData.slashT = slashT;
  mat.userData.slashGeo = slashGeo;
  mat.map = getSoftGlowTexture();
  mat.toneMapped = false;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSlashT = slashT;
    shader.uniforms.uSlashGeo = slashGeo;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSlashT;\nuniform vec4 uSlashGeo;')
      .replace('#include <map_fragment>', SLASH_FRAGMENT);
  };
  mat.customProgramCacheKey = () => 'vfx-analytic-slash-v1';
  mat.needsUpdate = true;
}

/** Sets the patched slash core's life fraction (0..1); no-op on unpatched materials. */
export function setSlashProgress(mat: THREE.Material, t: number): void {
  const u = mat.userData.slashT as { value: number } | undefined;
  if (u) u.value = t;
}

const _accent = new THREE.Color();
const _whiteC = new THREE.Color(0xffffff);

/** Rim colour for a slash core: the accent, nudged toward white so dark accents still glow. */
export function slashRimColor(target: THREE.Color, accentHex: number): THREE.Color {
  _accent.setHex(accentHex);
  return target.copy(_accent).lerp(_whiteC, 0.12);
}
