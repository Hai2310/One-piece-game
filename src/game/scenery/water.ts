import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { RIVER_ISLETS } from '../../../shared/bushLayout';
import { COAST_WAVE, sceneryNoise } from './noise';

/** What runs through the middle of each island. */
const LOOK: Record<MobaMapThemeId, number> = {
  grandline_classic: 0, wano_onigashima: 1, egghead_future: 2, marineford_bay: 3, dressrosa_colosseum: 4, elbaf_yggdrasil: 5,
};

export interface RiverColors { deep: number; shallow: number; foam: number; sun: number }

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise;
uniform vec3 uDeep, uShallow, uFoam, uSun;
varying vec3 vW;
#define N(p) texture2D(uNoise, p)

// leaves, petals: one per cell, turning while they float down the river
float drifters(vec2 p, float share, float slim) {
  vec2 cell = floor(p);
  float seed = fract(sin(dot(cell, vec2(12.7, 31.3))) * 4375.5);
  vec2 q = fract(p) - 0.5 + 0.26 * vec2(sin(seed * 32.0 + uTime * 0.8), cos(seed * 49.0 + uTime * 0.6));
  float a = seed * 6.28 + uTime * 0.5, c = cos(a), s = sin(a);
  q = mat2(c, s, -s, c) * q;
  return (1.0 - smoothstep(0.05, 0.075, abs(q.y) * slim + q.x * q.x * 5.0)) * step(1.0 - share, seed);
}

float isleShore(vec2 p) {
  float best = 99.0;
${RIVER_ISLETS.map((i) => `  { vec2 q = (p - vec2(${((i.x + i.z) * Math.SQRT1_2).toFixed(3)}, ${((i.x - i.z) * Math.SQRT1_2).toFixed(3)})) / vec2(${i.long.toFixed(2)}, ${i.wide.toFixed(2)}); float k = length(q); best = min(best, k * (k - 1.0) / max(0.001, length(q / vec2(${i.long.toFixed(2)}, ${i.wide.toFixed(2)})))); }`).join(' ')}
  return best;
}

void main() {
  float across = (vW.x - vW.z) * 0.70710678, along = (vW.x + vW.z) * 0.70710678;
#if LOOK == 1
  float speed = 0.5;
#elif LOOK == 3
  float speed = 0.16;
#else
  float speed = 1.5;
#endif
  vec2 p = vec2(across, along - uTime * speed);
  vec4 n1 = N(p * 0.041);
  vec4 n2 = N(p.yx * 0.063 + uTime * vec2(0.010, -0.006));
  // metres to an uneven shoreline
  float bank = 11.1 - abs(across) + (n1.b - 0.5) * 2.8 + (n2.b - 0.5) * 1.2;
  // the sandbanks have a shore of their own
  bank = min(bank, isleShore(vec2(along, across)) + (n1.b - 0.5) * 1.1 + (n2.b - 0.5) * 0.6);
  float deep = clamp(bank / 7.0, 0.0, 1.0);
  vec2 wob = (n1.ba - 0.5) * 0.11;
  vec3 c;
  float alpha = smoothstep(0.0, 0.2, bank);

#if LOOK == 1
  // lava: open streams of molten rock between crust that is whole in cool places and broken up in hot ones
  float grain = N(p * 0.17).a;
  float cool = smoothstep(0.40, 0.60, N(vec2(p.x * 0.026, p.y * 0.015) + 0.23).b + (n2.b - 0.5) * 0.3);
  float plate = N(vec2(p.x * 0.037, p.y * 0.024) + wob * 1.3).g + (grain - 0.5) * 0.07;
  float open = mix(0.27, 0.022, cool);
  float solid = smoothstep(open, open + 0.035, plate) * smoothstep(0.2, 1.3, bank);
  float flow = N(vec2(p.x * 0.082, p.y * 0.019) + wob * 1.1).a * 0.72 + n2.a * 0.28;
  vec3 molten = mix(vec3(0.62, 0.028, 0.006), vec3(1.5, 0.27, 0.018), smoothstep(0.30, 0.52, flow));
  molten = mix(molten, vec3(2.5, 1.25, 0.24), smoothstep(0.56, 0.76, flow));
  molten += vec3(0.5, 0.10, 0.01) * (0.5 + 0.5 * sin(uTime * 0.9 + n1.b * 14.0));
  vec3 crust = mix(vec3(0.028, 0.012, 0.022), vec3(0.15, 0.052, 0.062), grain * smoothstep(0.03, 0.34, plate));
  crust += vec3(0.85, 0.10, 0.012) * smoothstep(open + 0.15, open + 0.03, plate);
  crust += vec3(0.9, 0.13, 0.02) * smoothstep(0.045, 0.0, N(p * 0.088 + wob * 2.0).g) * cool * smoothstep(0.4, 0.7, n1.a);
  c = mix(molten, crust, solid);
  c += vec3(2.2, 0.9, 0.2) * smoothstep(0.90, 0.95, N(p * 0.29 + uTime * 0.01).a) * (1.0 - cool);
#elif LOOK == 3
  // sea ice: drifting floes with frosted tops over dark water
  vec2 q = vec2(across * 0.029, along * 0.021) + wob * 0.6 + uTime * vec2(0.0004, 0.0011);
  vec4 f = N(q);
  float whole = smoothstep(0.43, 0.50, N(q * 0.41 + 0.31).b + 0.05 + smoothstep(2.4, 0.4, bank) * 0.2);
  float top = smoothstep(0.075, 0.095, f.g) * whole;
  float side = smoothstep(0.075, 0.095, N(q + vec2(0.006, 0.012)).g) * whole;
  float web = smoothstep(0.15, 0.03, N(p * 0.06 + wob).g);
  vec3 sea = mix(uDeep * 0.62, uShallow * 0.75, smoothstep(0.55, 0.15, deep + (n2.b - 0.5) * 0.4)) + uShallow * web * 0.16;
  float frost = N(q * 2.3).b;
  vec3 ice = mix(vec3(0.50, 0.72, 0.90), vec3(0.93, 0.98, 1.0), smoothstep(0.36, 0.62, frost));
  ice = mix(ice, vec3(0.36, 0.62, 0.86), smoothstep(0.07, 0.02, N(q * 1.9 + 0.4).g) * 0.55);
  ice = mix(ice, vec3(1.0), smoothstep(0.16, 0.10, f.g) * 0.7);
  // crushed ice drifts in the open lead
  float brash = smoothstep(0.20, 0.25, N(q * 3.1 + 0.17).g) * (1.0 - whole) * smoothstep(0.50, 0.58, N(q * 1.3 + 0.6).b);
  sea = mix(sea, vec3(0.74, 0.88, 0.97), brash);
  c = mix(mix(sea, vec3(0.16, 0.42, 0.68), side), ice, top);
  c = mix(c, vec3(0.95, 0.99, 1.0), smoothstep(1.1, 0.3, bank));
  c += vec3(1.0) * smoothstep(0.93, 0.97, N(vec2(across, along) * 0.33).a) * (0.5 + 0.5 * sin(uTime * 3.0 + across * 5.0 + along * 3.0)) * top * 0.7;
#else
  float tone = deep + (n2.b - 0.5) * 0.5;
  c = mix(uShallow, uDeep, smoothstep(0.16, 0.24, tone) * 0.36 + smoothstep(0.44, 0.54, tone) * 0.34 + smoothstep(0.76, 0.88, tone) * 0.3);
  // light on the river bed: two nets of light slide over each other
  float web = smoothstep(0.15, 0.015, N(vec2(p.x * 0.056, p.y * 0.036) + wob * 1.2).g) * smoothstep(0.60, 0.10, N(p * 0.031 - wob + uTime * vec2(-0.006, 0.009)).g);
  c += mix(uShallow, uSun, 0.35) * web * (0.50 - 0.32 * deep) * (0.25 + 0.95 * smoothstep(0.38, 0.62, n1.b));
  // long strokes of foam show where the current runs
  float run = N(vec2(p.x * 0.052, p.y * 0.0085) + wob * 0.2).a;
  c = mix(c, mix(uShallow, uFoam, 0.7), smoothstep(0.60, 0.645, run) * smoothstep(0.40, 0.62, n1.b) * 0.62);
  #if LOOK == 2
  // cooling channel: honeycomb light travels downstream in pulses
  vec2 r = vec2(1.0, 1.7320508), g = vec2(across, along) * 0.52, a = mod(g, r) - r * 0.5, b = mod(g - r * 0.5, r) - r * 0.5;
  vec2 h = dot(a, a) < dot(b, b) ? a : b;
  float cell = max(abs(h.x), dot(abs(h), r * 0.5));
  float pulse = pow(0.5 + 0.5 * sin(along * 0.17 - uTime * 1.6 + n1.b * 3.0), 6.0);
  c += mix(vec3(0.10, 0.85, 1.0), vec3(1.0, 0.36, 0.92), 0.5 + 0.5 * sin(along * 0.05 + uTime * 0.3)) * smoothstep(0.455, 0.49, cell) * (0.10 + 1.1 * pulse);
  #elif LOOK == 4
  c = mix(c, vec3(1.0, 0.40, 0.42), drifters(vec2(across, along - uTime * 0.9) * 0.42, 0.30, 2.0));
  #elif LOOK == 5
  c = mix(c, vec3(1.0, 0.62, 0.08), drifters(vec2(across, along - uTime * 0.9) * 0.36, 0.34, 2.6));
  c += vec3(0.9, 0.75, 0.2) * smoothstep(0.86, 0.95, n2.a) * 0.35;
  #endif
  // surf: lines of foam roll up the bank and break into lace
  float lace = smoothstep(0.03, 0.22, N(p * 0.13 + wob * 1.4).g);
  float roll = fract(bank * 0.40 + uTime * 0.20 + n1.b * 0.6);
  float surf = smoothstep(0.0, 0.10, roll) * smoothstep(0.34, 0.14, roll) * smoothstep(3.6, 0.8, bank) * (1.0 - 0.6 * lace);
  surf = max(surf, smoothstep(0.75, 0.35, bank));
  c = mix(c, uFoam, clamp(surf, 0.0, 1.0) * 0.9);
  c += uSun * smoothstep(0.915, 0.96, N(p * 0.23).a) * (0.5 + 0.5 * sin(uTime * 4.0 + across * 6.0 + along * 4.0)) * deep * 0.9;
  alpha *= mix(0.74, 0.95, deep);
#endif
  gl_FragColor = vec4(c, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function riverMaterial(theme: MobaMapThemeId, colors: RiverColors): THREE.ShaderMaterial {
  const color = (hex: number) => ({ value: new THREE.Color(hex) });
  return new THREE.ShaderMaterial({
    defines: { LOOK: LOOK[theme] ?? 0 },
    uniforms: { uTime: { value: 0 }, uNoise: { value: sceneryNoise() }, uDeep: color(colors.deep), uShallow: color(colors.shallow), uFoam: color(colors.foam), uSun: color(colors.sun) },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += sin(w.x * 0.31 + w.z * 0.22 + uTime * 1.7) * 0.04 + cos(w.x * 0.24 - w.z * 0.35 - uTime * 1.3) * 0.03;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
}

const SEA = /* glsl */ `
${COAST_WAVE}
uniform float uTime;
uniform sampler2D uNoise;
uniform vec3 uDeep, uShallow, uFoam, uSun;
varying vec3 vW;
#define N(p) texture2D(uNoise, p)

void main() {
  vec2 p = vW.xz;
  vec4 n1 = N(p * 0.0125 + uTime * vec2(0.0021, 0.0013));
  vec4 n2 = N(p.yx * 0.0215 - uTime * vec2(0.0016, 0.0024));
  vec2 wob = (n1.ba - 0.5) * 0.10;
  // metres from the waterline; the beach is a rounded square
  vec2 q = max(abs(p) - 112.0, 0.0);
  float off = max(max(abs(p.x), abs(p.y)) + (abs(p.x) < 121.0 && abs(p.y) < 121.0 ? coastWave(p) : 0.0) - 119.2, length(q) - 9.2) + (n2.b - 0.5) * 2.0;
  float deep = clamp(off / 15.0, 0.0, 1.0), swell = n1.b * 0.62 + n2.b * 0.38;
  float tone = deep + (swell - 0.5) * 0.7;
  vec3 c = mix(mix(uShallow, uSun, 0.30), uShallow, smoothstep(0.10, 0.26, tone));
  c = mix(c, mix(uShallow, uDeep, 0.62), smoothstep(0.40, 0.58, tone));
  c = mix(c, uDeep, smoothstep(0.74, 0.98, tone) * 0.8);
  // long backs of the swell run across the wind
  float run = N(vec2(dot(p, vec2(0.80, 0.60)) * 0.0082, dot(p, vec2(-0.60, 0.80)) * 0.034 - uTime * 0.016) + wob * 0.5).a;
  c = mix(c, mix(uShallow, uSun, 0.35), smoothstep(0.55, 0.60, run) * 0.34);
  float cap = smoothstep(0.665, 0.70, run) * smoothstep(0.50, 0.62, n2.a + (n1.a - 0.5) * 0.4);
  // light on the sea bed near the shore
  float web = smoothstep(0.15, 0.015, N(p * 0.047 + wob * 1.2).g) * smoothstep(0.60, 0.10, N(p * 0.027 - wob + uTime * vec2(-0.005, 0.007)).g);
  c += uSun * web * mix(0.42, 0.05, deep);
#if LOOK == 3
  // pack ice, whole near the island and broken up further out
  vec4 f = N(p * 0.0205 + wob * 0.5 + uTime * vec2(0.0006, 0.0004));
  float whole = smoothstep(0.44, 0.52, N(p * 0.0085 + 0.31).b + 0.16 - 0.22 * deep);
  float top = smoothstep(0.085, 0.105, f.g) * whole, side = smoothstep(0.085, 0.105, N(p * 0.0205 + wob * 0.5 + uTime * vec2(0.0006, 0.0004) + vec2(0.0, 0.011)).g) * whole;
  vec3 ice = mix(vec3(0.56, 0.76, 0.92), vec3(0.94, 0.98, 1.0), smoothstep(0.34, 0.60, N(p * 0.051).b));
  c = mix(mix(c, vec3(0.16, 0.40, 0.64), side), ice, top);
  cap *= 1.0 - top;
#elif LOOK == 1
  // embers of the burning island drift out to sea
  c += vec3(1.6, 0.35, 0.04) * smoothstep(0.90, 0.95, N(p * 0.19 + uTime * vec2(0.012, 0.006)).a) * (0.5 + 0.5 * sin(uTime * 2.0 + p.x * 3.0)) * smoothstep(26.0, 4.0, off);
#elif LOOK == 2
  // light cables on the sea bed, pulses run away from the island
  float cable = smoothstep(0.045, 0.012, N(p * 0.0172 + 0.4).g);
  c += mix(vec3(0.10, 0.85, 1.0), vec3(1.0, 0.36, 0.92), n1.b) * cable * (0.12 + 0.9 * pow(0.5 + 0.5 * sin(off * 0.22 - uTime * 1.8), 8.0));
#endif
  c = mix(c, uFoam, cap * 0.75);
  // breakers roll in and fall apart into lace
  float lace = smoothstep(0.03, 0.24, N(p * 0.10 + wob * 1.4).g);
  float roll = fract(off * 0.155 + uTime * 0.105 + n1.b * 0.9);
  float surf = smoothstep(0.0, 0.07, roll) * smoothstep(0.34, 0.09, roll) * smoothstep(11.0, 2.5, off) * (1.0 - 0.66 * lace);
  surf = max(surf, smoothstep(0.55, -0.1, off + 0.45 * sin(uTime * 0.8 + n1.b * 9.0)) * (1.0 - 0.5 * lace));
  c = mix(c, uFoam, clamp(surf, 0.0, 1.0) * 0.92);
  c += uSun * smoothstep(0.915, 0.96, N(p * 0.17).a) * (0.5 + 0.5 * sin(uTime * 3.4 + p.x * 4.0 + p.y * 3.0)) * deep * 0.7;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The sea around the island. `deep` far out, `shallow` over the shelf, `sun` where light breaks through. */
export function seaMaterial(theme: MobaMapThemeId, colors: RiverColors): THREE.ShaderMaterial {
  const color = (hex: number) => ({ value: new THREE.Color(hex) });
  return new THREE.ShaderMaterial({
    defines: { LOOK: LOOK[theme] ?? 0 },
    uniforms: { uTime: { value: 0 }, uNoise: { value: sceneryNoise() }, uDeep: color(colors.deep), uShallow: color(colors.shallow), uFoam: color(colors.foam), uSun: color(colors.sun) },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float open = smoothstep(120.0, 150.0, max(abs(w.x), abs(w.z)));
        w.y += (sin(w.x * 0.045 + uTime * 1.15) * 0.45 + cos(w.z * 0.055 - uTime * 0.95) * 0.35) * mix(0.35, 1.0, open);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: SEA,
  });
}
