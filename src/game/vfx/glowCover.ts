import * as THREE from 'three';

/**
 * Glows add light, but may also cover part of what is behind them. Over the pale stone and water of the
 * 5v5 map plain addition turns every colour white; with some cover a yellow slash stays yellow and the
 * fighters stay visible. At `cover` 0 the result is exactly additive blending.
 */
export const glowCover: THREE.IUniform<number> = { value: 0 };
/** Thickness of slash ribbons; the far 5v5 camera needs bolder ones than the duel camera. */
export const ribbonBoldness: THREE.IUniform<number> = { value: 1 };
/** Dims all glows together while too many of them pile up. */
export const glowGain: THREE.IUniform<number> = { value: 1 };

/** Blend state shared by all covering glows: premultiplied light over a partly covered background. */
export function setGlowBlending(mat: THREE.Material): void {
  mat.blending = THREE.CustomBlending;
  mat.blendEquation = THREE.AddEquation;
  mat.blendSrc = THREE.OneFactor;
  mat.blendDst = THREE.OneMinusSrcAlphaFactor;
  mat.blendSrcAlpha = THREE.ZeroFactor;
  mat.blendDstAlpha = THREE.OneFactor;
}

/** Wraps a fragment shader written for additive blending; `on` 0 leaves its output alone. */
export function glowFragment(source: string, on = '1.0'): string {
  const at = source.lastIndexOf('void main');
  return `uniform float uGlowCover;\nuniform float uGlowGain;\n${source.slice(0, at)}${source.slice(at).replace(/void\s+main\s*\(\s*(?:void)?\s*\)/, 'void glowBody()')}
void main() {
  glowBody();
  if (${on} > 0.5) {
    vec3 lit = gl_FragColor.rgb * gl_FragColor.a * uGlowGain;
    gl_FragColor = vec4(lit, max(lit.r, max(lit.g, lit.b)) * uGlowCover);
  }
}`;
}

/** Turns an additive shader material into a covering glow. Call before its first use. */
export function coveringGlow<T extends THREE.ShaderMaterial>(mat: T): T {
  mat.uniforms.uGlowCover = glowCover;
  mat.uniforms.uGlowGain = glowGain;
  mat.fragmentShader = glowFragment(mat.fragmentShader);
  setGlowBlending(mat);
  return mat;
}
