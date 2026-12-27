import type * as THREE from 'three';
import { rampRow, rampTexture, type Ramp, type RampName } from './ramps';

type Tone = RampName | Ramp;

/**
 * Paints a lit material the way the kit paints its bodies: a few flat tones out of one colour row, light from the upper
 * left of the picture, an ink line where the surface turns away. Instances, bones and shadows stay what they were.
 * A long limb whose `uv` runs from 2 to 3 round it, and along it with its length, also gets the pen strokes of something fast.
 * A hand whose `uv` lies about -1 tells its folds and ridges by it, and gets the lines between its fingers.
 * Steel (`uv.x` -4) stays black but for its polish, whatever the light; its cut edges (-3) glow: see `hardFist`.
 */
export function inked<T extends THREE.MeshStandardMaterial>(m: T, tone: Tone, shiny = false): T {
  const row = { value: 0 }, shine = { value: 0 }, ramp = { value: rampTexture() };
  // Drawn once while a match loads, although it is not a shader of its own: see firstDraw.
  m.userData.firstDraw = true;
  m.userData.ink = { row, shine };
  inkTone(m, tone, shiny);
  // Drawn colours are final, as everywhere in the kit.
  m.toneMapped = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { inkRow: row, inkShine: shine, inkRamp: ramp });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInk;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvInk = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vInk;\nuniform sampler2D inkRamp;\nuniform float inkRow, inkShine;')
      .replace('#include <opaque_fragment>', /* glsl */ `
        {
          vec3 n = normalize(normal), e = normalize(vViewPosition);
          float face = abs(dot(n, e)), lit = dot(n, normalize(vec3(-0.4, 0.82, 0.42)));
          float skin = 0.26 + 0.25 * smoothstep(-0.12, 0.0, lit) + 0.09 * smoothstep(0.42, 0.52, lit) + 0.34 * smoothstep(0.88, 0.92, lit);
          float armour = 0.18 + 0.28 * smoothstep(-0.1, 0.05, lit) + 0.45 * smoothstep(0.55, 0.62, lit) * (1.0 - smoothstep(0.74, 0.8, lit)) + 0.55 * smoothstep(0.9, 0.93, lit) + 0.25 * (1.0 - smoothstep(0.15, 0.3, face));
          float k = mix(skin, armour, inkShine);
          if (vInk.x > 1.5) {
            float lane = (vInk.x - 2.0) * 20.0, r = fract(sin(floor(lane) * 91.7) * 437.5), f = fract(vInk.y * 0.8 + r * 7.0), thin = fwidth(lane);
            float dash = step(0.42, r) * smoothstep(0.0, 0.1, f) * (1.0 - smoothstep(0.3 + 0.4 * r, 0.42 + 0.4 * r, f)) * (1.0 - smoothstep(0.2, 0.34, abs(fract(lane) - 0.5)));
            k += dash * (1.0 - smoothstep(0.3, 0.7, thin)) * mix(-0.17, 0.24, inkShine);
          }
          if (vInk.x < -2.5) {
            float band = smoothstep(0.42, 0.46, vInk.y) - smoothstep(0.62, 0.66, vInk.y) + 0.6 * (smoothstep(0.7, 0.72, vInk.y) - smoothstep(0.76, 0.78, vInk.y));
            float steel = 0.04 + 0.1 * smoothstep(-0.25, -0.05, lit) + 0.13 * smoothstep(0.3, 0.5, lit) + band * (0.08 + 0.34 * smoothstep(0.0, 0.55, lit));
            k = mix(steel, 0.62 + 0.24 * smoothstep(-0.4, 0.6, lit), step(-3.5, vInk.x));
          } else if (vInk.x < -0.5) {
            float fold = (vInk.x + 1.0) / 0.45, ridge = smoothstep(0.13, 0.2, -fold) * smoothstep(-0.35, 0.1, lit);
            k = max(k, mix(0.0, 0.62, inkShine) * ridge) * (1.0 - mix(0.7, 0.85, inkShine) * smoothstep(0.1, 0.19, fold));
          }
          k = clamp(k * (vInk.x < -2.5 ? 1.0 : smoothstep(0.1, 0.25, face)), 0.0, 1.0);
          outgoingLight = texture2D(inkRamp, vec2(k * 0.984375 + 0.0078125, (inkRow + 0.5) / float(textureSize(inkRamp, 0).y))).rgb;
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'inked';
  return m;
}
/** Another colour for a material that `inked` paints. */
export function inkTone(m: THREE.Material, tone: Tone, shiny = false): void {
  m.userData.ink.row.value = rampRow(tone);
  m.userData.ink.shine.value = shiny ? 1 : 0;
}
