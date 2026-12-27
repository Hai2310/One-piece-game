import * as THREE from 'three';
import { FORM_GLYPH_GLSL, getFormGlyphAtlas } from './formFxAtlas';
import {
  FORM_DOME,
  FORM_HELIX,
  PAL_PRIMARY,
  PAL_SECONDARY,
  getFormTheme,
  type FormMotif,
  type FormTheme,
} from './formThemes';

/**
 * Pooled, fully GPU-animated anime transformation spectacle.
 *
 * Timeline per burst (VFX clock): gather/implosion (theme.implode s) -> release flash ->
 * ground shock ring, glowing cracks that cool to dark scars, scorch, themed motifs
 * (clouds, scales, rosettes, ghost blades ...), rising helix strands, optional sky dome
 * (Conqueror crack / ROOM / quake glass / Birdcage) and drum ripples (Gear 5).
 *
 * Cost: 4 pooled slots x (particles + ground + core + helix + dome) = at most 5 draw calls
 * per live burst, zero per-frame allocations, no CPU particle loop. A shared time uniform is
 * refreshed from each visible mesh's onBeforeRender, which also retires finished slots, so
 * VFXManager.update needs no hook.
 */
export const FORM_BURST_SLOTS = 4;
const PARTICLES = 128;
const G_SPARK = 40;
const G_MOTIF = 64;
const G_DUST = 104;
const HELIX_STRANDS = 3;
const HELIX_SEGS = 40;

const PREMULT: Partial<THREE.ShaderMaterialParameters> = {
  transparent: true,
  depthWrite: false,
  depthTest: true,
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

const NOISE_GLSL = /* glsl */ `
  float fxH11(float n) { return fract(sin(n * 127.1) * 43758.5453123); }
  float fxN11(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(fxH11(i), fxH11(i + 1.0), u);
  }
  // Radial jagged crack field: ang in [0, 2pi), r in [0, 1]. Returns line mask.
  float fxCrack(float ang, float r, float n, float seed, float grow, float wBase, float rStart) {
    float sec = ang / 6.2831853 * n;
    float best = 0.0;
    for (int k = -1; k <= 1; k++) {
      float id = floor(sec) + float(k);
      float hid = mod(id, n);
      float jit = fxH11(hid * 7.13 + seed);
      float center = id + 0.5 + (jit - 0.5) * 0.7;
      float wig = (fxN11(r * 9.0 + hid * 3.7 + seed) - 0.5) * 0.9 + (fxN11(r * 23.0 + hid * 1.3) - 0.5) * 0.35;
      float dist = abs(sec - center - wig * 0.35) * 6.2831853 / n * max(r, 0.02);
      float len = (0.45 + 0.55 * fxH11(hid * 3.1 + seed * 1.7)) * grow;
      float w = wBase * (1.0 - smoothstep(0.0, max(len, 0.001), r) * 0.75);
      float on = step(rStart, r) * (1.0 - smoothstep(len * 0.88, len, r));
      best = max(best, (1.0 - smoothstep(w * 0.45, w, dist)) * on);
    }
    return best;
  }
`;

// ---------------------------------------------------------------------------
// Particles: streaks (implode -> burst), sparks, two themed motifs, ground dust.
// ---------------------------------------------------------------------------
const PARTICLE_VS = /* glsl */ `
  attribute vec4 aRnd;
  attribute vec3 aDir;
  attribute float aIdx;
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uScale;
  uniform float uHeight;
  uniform float uDensity;
  uniform float uSparkGlyph;
  uniform vec3 uOrigin;
  uniform vec3 uStreak;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec4 uAa; uniform vec4 uAb; uniform vec2 uAc; uniform vec3 uAcol; uniform vec3 uAout;
  uniform vec4 uBa; uniform vec4 uBb; uniform vec2 uBc; uniform vec3 uBcol; uniform vec3 uBout;
  uniform vec4 uDa; uniform vec4 uDb; uniform vec2 uDc; uniform vec3 uDcol; uniform vec3 uDout;
  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vOutline;
  varying vec4 vMat;

  const float TAU = 6.2831853;

  void evalMotif(vec4 ma, vec4 mb, vec2 mc, float local, float t, float tr, vec3 C,
      out vec3 P, out vec3 V, out float size, out float alpha, out float rot) {
    float s = uScale;
    float motion = ma.y;
    float cnt = max(ma.z, 1.0);
    bool isOrbit = motion > 2.5 && motion < 3.5;
    bool isFall = motion > 3.5 && motion < 4.5;
    bool isJet = motion > 5.5;
    float st = isJet ? t - aRnd.x * 0.3 : (isFall ? tr - aRnd.x * 0.35 : tr - aRnd.x * 0.12);
    float life = isOrbit ? 1.35 + aRnd.z * 0.3 : (isFall ? 1.5 + aRnd.z * 0.4 : 0.85 + aRnd.z * 0.55);
    float k = st / life;
    P = C; V = vec3(0.0); size = 0.0; alpha = 0.0; rot = 0.0;
    if (st < 0.0 || k > 1.0) return;
    float baseSize = ma.x > -1.0 ? mb.x * s * (0.75 + aRnd.y * 0.5) : 0.0;
    float lo = mc.x * uHeight;
    float hi = mc.y * uHeight;
    float spinDir = aRnd.x > 0.5 ? 1.0 : -1.0;
    rot = aRnd.y * TAU + mb.z * st * spinDir;
    alpha = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.62, 1.0, k));
    size = baseSize;
    if (motion < 0.5) {
      vec3 d = normalize(vec3(aDir.x, aDir.y * 0.45 + 0.18, aDir.z));
      float reach = (1.8 + aRnd.y * 2.8) * s;
      float e = exp(-3.8 * st);
      P = C + d * reach * (1.0 - e) + vec3(0.0, 0.5 * st * s, 0.0);
      V = d * reach * 3.8 * e;
      size = baseSize * (0.55 + 0.75 * (1.0 - exp(-5.0 * st)));
    } else if (motion < 1.5) {
      float th = aRnd.y * TAU + st * (3.2 + aRnd.z * 2.2) * spinDir;
      float r = (0.85 + 0.4 * aRnd.z + 1.5 * k) * s;
      float y = mix(lo, hi, aRnd.w) + k * 0.45 * uHeight;
      P = uOrigin + vec3(cos(th) * r, y, sin(th) * r);
    } else if (motion < 2.5) {
      float th = aRnd.y * TAU;
      float r = (0.35 + 0.55 * aRnd.z) * s * (1.0 + 0.8 * k);
      float y = mix(lo, hi, aRnd.w) * 0.85 + k * (1.2 + aRnd.x * 1.2) * s * 1.4;
      float sway = sin(st * 4.5 + aRnd.x * 6.0) * 0.22 * s;
      P = uOrigin + vec3(cos(th) * r + sway, y, sin(th) * r);
      size = baseSize * (0.6 + 0.8 * k);
    } else if (isOrbit) {
      float th = (local / cnt) * TAU + aRnd.z * 0.3 + st * mb.z * 0.6;
      float r = (1.45 + 0.3 * aRnd.z) * s * (1.0 + 0.12 * k);
      float y = mix(lo, hi, fract(local * 0.618 + aRnd.w * 0.35));
      P = uOrigin + vec3(cos(th) * r, y, sin(th) * r);
      float pop = smoothstep(0.0, 0.16, st);
      size = baseSize * pop * (1.0 + 0.35 * exp(-st * 7.0) * sin(st * 24.0));
      rot = sin(th) * 0.3 + (aRnd.y - 0.5) * 0.4;
      alpha = pop * (1.0 - smoothstep(0.7, 1.0, k));
    } else if (isFall) {
      float reach = (0.8 + 2.2 * aRnd.y) * s;
      float x = aDir.x * reach + sin(st * 3.6 + aRnd.x * 6.0) * 0.45 * s;
      float z = aDir.z * reach + cos(st * 3.1 + aRnd.z * 6.0) * 0.45 * s;
      float y = (1.12 + aRnd.w * 0.4) * uHeight - st * (1.0 + aRnd.z) * s * 1.2;
      P = uOrigin + vec3(x, max(0.1, y), z);
      rot = sin(st * 2.8 + aRnd.y * 6.0) * 1.3;
    } else if (motion < 5.5) {
      float th = aRnd.y * TAU;
      float reach = (2.6 + 2.2 * aRnd.z) * s;
      float e = exp(-3.0 * st);
      vec3 d = vec3(cos(th), 0.0, sin(th));
      P = uOrigin + d * (0.5 * s + reach * (1.0 - e)) + vec3(0.0, (0.22 + 0.35 * k) * s, 0.0);
      V = d * reach * 3.0 * e;
      size = baseSize * (0.55 + 1.0 * k);
    } else {
      float th = aRnd.y * TAU;
      float y0 = mix(max(lo, 0.2 * uHeight), hi, aRnd.w);
      vec3 d = normalize(vec3(cos(th), 0.45 + aRnd.x * 0.6, sin(th)));
      float reach = (2.6 + aRnd.z * 2.0) * s;
      float e = exp(-4.5 * st);
      P = uOrigin + vec3(cos(th) * 0.35 * s, y0, sin(th) * 0.35 * s) + d * reach * (1.0 - e);
      V = d * reach * 4.5 * e;
      size = baseSize * (0.35 + 1.15 * (1.0 - exp(-3.0 * st)));
    }
  }

  void main() {
    float t = uTime - uStart;
    float tr = t - uImplode;
    float s = uScale;
    vec3 C = uOrigin + vec3(0.0, uHeight * 0.55, 0.0);
    vec3 P = C;
    vec3 V = vec3(0.0);
    float size = 0.0;
    float alpha = 0.0;
    float rot = 0.0;
    float stretch = 0.0;
    vec3 col = vec3(1.0);
    vec3 outl = vec3(0.0);
    float glyph = 0.0;
    float ink = 0.0;
    float core = 0.6;
    float idx = aIdx;
    bool dense = aRnd.w <= uDensity;

    if (idx < ${G_SPARK.toFixed(1)}) {
      if (dense) {
        float delay = aRnd.x * uImplode * 0.45;
        if (tr < 0.0) {
          float k = clamp((t - delay) / max(0.05, uImplode - delay), 0.0, 1.0);
          float r0 = (3.2 + aRnd.y * 2.6) * s;
          float e = k * k;
          P = C + aDir * mix(r0, 0.25 * s, e);
          V = -aDir * r0 * 2.0 * k / max(0.05, uImplode);
          alpha = t < delay ? 0.0 : smoothstep(0.0, 0.25, k);
          size = (0.07 + aRnd.z * 0.07) * s;
          col = mix(uStreak, vec3(1.0), 0.35);
        } else {
          float life = 0.38 + aRnd.z * 0.3;
          float k = tr / life;
          if (k < 1.0) {
            float r1 = (5.5 + aRnd.y * 4.0) * s;
            float e = 1.0 - pow(1.0 - k, 3.0);
            P = C + aDir * mix(0.3 * s, r1, e);
            V = aDir * r1 * 3.0 * pow(1.0 - k, 2.0);
            alpha = 1.0 - k;
            size = (0.09 + aRnd.z * 0.08) * s;
            col = mix(vec3(1.0), uStreak, clamp(k * 1.4, 0.0, 1.0));
          }
        }
        stretch = 0.045;
      }
    } else if (idx < ${G_MOTIF.toFixed(1)}) {
      float st = tr - aRnd.x * 0.06;
      float life = 0.55 + aRnd.z * 0.45;
      float k = st / life;
      if (dense && st >= 0.0 && k < 1.0) {
        vec3 d = normalize(aDir + vec3(0.0, 0.6, 0.0));
        float v0 = (7.0 + aRnd.y * 9.0) * s;
        float e = exp(-3.0 * st);
        P = C + d * v0 * (1.0 - e) / 3.0 - vec3(0.0, 2.2 * st * st * s, 0.0);
        V = d * v0 * e - vec3(0.0, 4.4 * st * s, 0.0);
        alpha = 1.0 - k * k;
        size = (0.08 + aRnd.z * 0.1) * s * (1.0 - k * 0.5);
        col = mix(vec3(1.0), aRnd.w > 0.5 ? uPrimary : uSecondary, 0.25 + k * 0.6);
        glyph = uSparkGlyph;
        stretch = glyph < 0.5 ? 0.02 : 0.0;
        rot = aRnd.y * TAU + st * 6.0;
      }
    } else if (idx < ${G_DUST.toFixed(1)}) {
      float local = idx - ${G_MOTIF.toFixed(1)};
      bool keep = aRnd.w <= uDensity + 0.3;
      if (keep && local < uAa.z) {
        evalMotif(uAa, uAb, uAc, local, t, tr, C, P, V, size, alpha, rot);
        col = uAcol; outl = uAout; glyph = uAa.x; ink = uAa.w; core = uAb.y; stretch = uAb.w;
      } else if (keep && local - uAa.z < uBa.z) {
        float lb = local - uAa.z;
        evalMotif(uBa, uBb, uBc, lb, t, tr, C, P, V, size, alpha, rot);
        col = uBcol; outl = uBout; glyph = uBa.x; ink = uBa.w; core = uBb.y; stretch = uBb.w;
      }
      col = mix(col, vec3(1.0), (aRnd.z - 0.5) * 0.18 * (1.0 - ink));
    } else {
      float local = idx - ${G_DUST.toFixed(1)};
      if (dense && local < uDa.z) {
        evalMotif(uDa, uDb, uDc, local, t, tr, C, P, V, size, alpha, rot);
        col = uDcol; outl = uDout; glyph = uDa.x; ink = uDa.w; core = uDb.y; stretch = 0.0;
        alpha *= 0.85;
      }
    }

    if (alpha <= 0.001 || size <= 0.0001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vUv = vec2(0.0); vColor = vec3(0.0); vOutline = vec3(0.0); vMat = vec4(0.0);
      return;
    }

    vec4 mv = viewMatrix * vec4(P, 1.0);
    vec2 corner = position.xy;
    vec2 vv = (mat3(viewMatrix) * V).xy;
    float sp = length(vv);
    vec2 offs;
    if (stretch > 0.0001 && sp > 0.0001) {
      vec2 d2 = vv / sp;
      float along = size + sp * stretch;
      offs = d2 * corner.y * along + vec2(-d2.y, d2.x) * corner.x * size;
    } else {
      float c = cos(rot);
      float sn = sin(rot);
      offs = vec2(corner.x * c - corner.y * sn, corner.x * sn + corner.y * c) * size;
    }
    mv.xy += offs;
    gl_Position = projectionMatrix * mv;
    vUv = corner + 0.5;
    vColor = col;
    vOutline = outl;
    vMat = vec4(glyph, ink, core, alpha);
  }
`;

const PARTICLE_FS = /* glsl */ `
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
    vec3 col = mix(vColor, vec3(1.0), m.g * vMat.z);
    col = mix(col, vOutline, ol);
    float gain = mix(1.35, 1.0, vMat.y);
    gl_FragColor = vec4(col * cover * gain, cover * vMat.y);
  }
`;

// ---------------------------------------------------------------------------
// Ground: gather ring, shock ring, glowing cracks cooling to dark scars, scorch, drum ripples.
// ---------------------------------------------------------------------------
const GROUND_VS = /* glsl */ `
  uniform vec3 uOrigin;
  uniform float uRadius;
  varying vec2 vP;
  void main() {
    vP = position.xy;
    vec3 wp = uOrigin + vec3(position.x * uRadius, 0.05, -position.y * uRadius);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const GROUND_FS = /* glsl */ `
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uLife;
  uniform float uCrack;
  uniform float uScorch;
  uniform float uSeed;
  uniform vec3 uPrimary;
  uniform vec3 uCrackCol;
  uniform vec3 uBeatCol;
  uniform vec3 uHot;
  uniform vec4 uBeats;
  varying vec2 vP;
  ${NOISE_GLSL}
  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float ang = atan(vP.y, vP.x) + 3.14159265;
    float t = uTime - uStart;
    float tr = t - uImplode;
    float lifeFade = 1.0 - smoothstep(uLife * 0.7, uLife, t);
    vec3 col = vec3(0.0);
    float a = 0.0;
    if (tr < 0.0) {
      float k = clamp(t / max(uImplode, 0.01), 0.0, 1.0);
      float ri = mix(0.55, 0.03, k * k);
      col += uPrimary * exp(-pow((r - ri) / 0.018, 2.0)) * (0.6 + k);
      col += uPrimary * exp(-r * r * 40.0) * k * 0.8;
    } else {
      float rs = 1.0 - exp(-tr * 4.2);
      float wid = 0.012 + 0.05 * rs;
      col += mix(uHot, uPrimary, clamp(rs * 1.3, 0.0, 1.0)) * exp(-pow((r - rs) / wid, 2.0)) * exp(-tr * 2.2) * 1.5;
      col += uPrimary * (1.0 - smoothstep(rs - 0.25, rs, r)) * step(r, rs) * exp(-tr * 4.0) * 0.25;
      col += uHot * exp(-r * r * 30.0) * exp(-tr * 5.0) * 1.4;
      if (uCrack > 0.01) {
        float grow = (1.0 - exp(-tr * 10.0)) * uCrack;
        float c1 = fxCrack(ang, r, 11.0, uSeed, grow * 0.95, 0.03, 0.04);
        float c2 = fxCrack(mod(ang + 0.37, 6.2831853), r, 23.0, uSeed + 5.1, grow * 0.62, 0.016, 0.16);
        float cr = max(c1, c2 * 0.8);
        float heat = exp(-tr * 1.6);
        col += mix(uCrackCol, uHot, heat * 0.6) * cr * (0.35 + 1.4 * heat) * lifeFade;
        a += cr * 0.85 * lifeFade * (1.0 - heat * 0.6);
      }
      if (uScorch > 0.01) {
        float edge = 0.32 + (fxN11(ang * 3.0 + uSeed) - 0.5) * 0.12;
        float sc = (1.0 - smoothstep(edge * 0.5, edge, r)) * smoothstep(0.0, 0.08, tr);
        a += sc * uScorch * 0.5 * lifeFade;
      }
    }
    for (int i = 0; i < 4; i++) {
      float b = uBeats[i];
      if (b < 0.0) continue;
      float bt = t - b;
      if (bt < 0.0 || bt > 0.7) continue;
      float rr = 0.08 + bt * 1.25;
      float bw = 0.02 + bt * 0.03;
      float wob = sin(ang * 9.0 + bt * 12.0) * 0.008;
      col += uBeatCol * exp(-pow((r - rr - wob) / bw, 2.0)) * (1.0 - bt / 0.7) * 1.2;
    }
    a = clamp(a, 0.0, 0.92);
    gl_FragColor = vec4(col * lifeFade, a);
  }
`;

// ---------------------------------------------------------------------------
// Core: compressing energy shell / inflating Gear 3 balloon / void, then the release flash.
// ---------------------------------------------------------------------------
const CORE_VS = /* glsl */ `
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uScale;
  uniform float uHeight;
  uniform float uStyle;
  uniform vec3 uOrigin;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float t = uTime - uStart;
    float tr = t - uImplode;
    bool balloon = uStyle > 0.5 && uStyle < 1.5;
    float rad;
    if (tr < 0.0) {
      float k = clamp(t / max(uImplode, 0.01), 0.0, 1.0);
      rad = balloon ? mix(0.7, 1.75, k * k) : mix(1.9, 0.42, k * k);
    } else {
      rad = balloon ? 1.75 + 2.6 * (1.0 - exp(-tr * 12.0)) : 0.42 + 3.6 * (1.0 - exp(-tr * 9.0));
    }
    if (tr > 0.65) rad = 0.0;
    vec3 p = position * rad * uScale;
    p += normal * sin(position.y * 7.0 + uTime * 13.0) * 0.04 * uScale * rad;
    vec4 mv = viewMatrix * vec4(uOrigin + vec3(0.0, uHeight * 0.55, 0.0) + p, 1.0);
    vN = normalize(mat3(viewMatrix) * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const CORE_FS = /* glsl */ `
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uStyle;
  uniform vec3 uColor;
  uniform vec3 uRim;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float t = uTime - uStart;
    float tr = t - uImplode;
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
    vec3 col;
    float a = 0.0;
    bool balloon = uStyle > 0.5 && uStyle < 1.5;
    bool voidCore = uStyle > 1.5;
    if (tr < 0.0) {
      float k = clamp(t / max(uImplode, 0.01), 0.0, 1.0);
      if (balloon) {
        // A skin of air: seen at its rim, clear in the middle.
        col = uColor * (0.06 + 0.7 * fres) * smoothstep(0.0, 0.3, k);
        a = (0.05 + 0.45 * fres) * smoothstep(0.0, 0.3, k);
      } else if (voidCore) {
        col = uRim * fres * 1.3 * k;
        a = (1.0 - fres) * 0.6 * k;
      } else {
        col = (uRim * fres * 1.6 + uColor * 0.08) * smoothstep(0.0, 0.4, k);
      }
    } else {
      float f = exp(-tr * 7.0);
      // White part peaks at 0.5 and is gone after 0.16 s; the rim colour takes over.
      float w = clamp(tr * 6.25, 0.0, 1.0);
      col = (vec3(0.1 + fres * 0.4) * (1.0 - w) + uRim * (0.15 + fres * 1.6) * w) * f;
      if (voidCore) a = (1.0 - fres) * 0.5 * exp(-tr * 5.0);
    }
    // The transformation shot passes right by the hero: nothing may cover the lens.
    gl_FragColor = vec4(col, a) * smoothstep(0.5, 3.2, length(vV));
  }
`;

// ---------------------------------------------------------------------------
// Helix strands rising around the hero after the release.
// ---------------------------------------------------------------------------
const HELIX_VS = /* glsl */ `
  attribute vec3 aHelix;
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uScale;
  uniform float uHeight;
  uniform float uHelixH;
  uniform vec3 uOrigin;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    float tr = uTime - uStart - uImplode;
    float head = clamp(tr / 0.55, 0.0, 1.0) * 1.3;
    float tail = head - 0.6;
    float v = clamp(aHelix.x, max(tail, 0.0), min(head, 1.0));
    float span = max(min(head, 1.0) - max(tail, 0.0), 0.001);
    float u = aHelix.y;
    float strand = aHelix.z;
    float dir = mod(strand, 2.0) > 0.5 ? -1.0 : 1.0;
    float ang = strand * 2.0943951 + v * 1.6 * 6.2831853 * dir + tr * 4.5 * dir;
    float r = (0.95 - 0.25 * v + 0.35 * max(tr, 0.0)) * uScale;
    float wv = sin(clamp((v - tail) / 0.6, 0.0, 1.0) * 3.14159265);
    vec3 radial = vec3(cos(ang), 0.0, sin(ang));
    vec3 p = uOrigin + radial * r + vec3(0.0, v * uHeight * uHelixH, 0.0)
      + (vec3(0.0, 0.8, 0.0) + radial * 0.3) * u * 0.22 * uScale * wv;
    vUv = vec2(u * 0.5 + 0.5, (v - max(tail, 0.0)) / span);
    vFade = (tr < 0.0 || tr > 1.2) ? 0.0 : (1.0 - smoothstep(0.75, 1.2, tr));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const HELIX_FS = /* glsl */ `
  uniform float uTime;
  uniform float uStyle;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  varying float vFade;
  ${NOISE_GLSL}
  void main() {
    if (vFade <= 0.001) discard;
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float env = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y)) * vFade;
    vec3 col = uA;
    float cover = 0.0;
    float ink = 0.0;
    if (uStyle < 1.5) {
      float n = fxN11(vUv.y * 9.0 - uTime * 7.0 + vUv.x * 3.0) * 0.6 + fxN11(vUv.y * 21.0 - uTime * 11.0) * 0.4;
      cover = smoothstep(0.25, 0.6, across * 0.8 + n * 0.5);
      col = mix(uA, uB, smoothstep(0.55, 0.95, across + n * 0.2)) * 1.4;
    } else if (uStyle < 2.5) {
      vec2 g = vec2(vUv.x * 2.0, vUv.y * 14.0);
      g.x += floor(g.y) * 0.5;
      vec2 f = fract(g) - vec2(0.5, 0.0);
      float d = length(f * vec2(1.0, 1.4));
      float rim = smoothstep(0.5, 0.42, d) - smoothstep(0.42, 0.3, d);
      cover = smoothstep(0.05, 0.2, across);
      col = mix(uA * 0.8, uB * 1.5, rim);
      ink = 0.7;
    } else if (uStyle < 3.5) {
      float coreBand = smoothstep(0.35, 0.75, across);
      float edge = smoothstep(0.05, 0.35, across) * (1.0 - coreBand);
      cover = max(coreBand, edge);
      col = uA * coreBand + uB * edge * 1.8;
      ink = coreBand * 0.9 / max(cover, 0.001);
    } else if (uStyle < 4.5) {
      float scallop = across - 0.2 * abs(sin(vUv.y * 28.0));
      cover = smoothstep(0.1, 0.3, scallop);
      col = mix(uB, uA, smoothstep(0.3, 0.7, scallop));
      ink = 0.85;
    } else {
      cover = pow(across, 1.5);
      col = mix(uA, vec3(1.0), pow(across, 4.0) * 0.6) * 1.3;
    }
    cover *= env;
    if (cover < 0.004) discard;
    gl_FragColor = vec4(col * cover, cover * ink);
  }
`;

// ---------------------------------------------------------------------------
// Dome: Conqueror sky crack, ROOM grid, quake glass, Birdcage strings.
// ---------------------------------------------------------------------------
const DOME_VS = /* glsl */ `
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uRadius;
  uniform vec3 uOrigin;
  varying vec3 vDir;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float tr = uTime - uStart - uImplode;
    float rad = tr < 0.0 ? 0.0 : uRadius * (0.35 + 0.65 * (1.0 - exp(-tr * 6.0)));
    vDir = normalize(position);
    vec4 mv = viewMatrix * vec4(uOrigin + position * rad, 1.0);
    vN = normalize(mat3(viewMatrix) * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const DOME_FS = /* glsl */ `
  uniform float uTime;
  uniform float uStart;
  uniform float uImplode;
  uniform float uStyle;
  uniform float uSeed;
  uniform vec3 uColor;
  varying vec3 vDir;
  varying vec3 vN;
  varying vec3 vV;
  ${NOISE_GLSL}
  void main() {
    float tr = uTime - uStart - uImplode;
    if (tr < 0.0 || tr > 1.1) discard;
    float fade = smoothstep(0.0, 0.06, tr) * (1.0 - smoothstep(0.7, 1.1, tr));
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
    float az = atan(vDir.z, vDir.x) + 3.14159265;
    float el = asin(clamp(vDir.y, -1.0, 1.0));
    float fromApex = 1.0 - el / 1.5707963;
    vec3 col = vec3(0.0);
    float a = 0.0;
    if (uStyle < 1.5) {
      float grow = 1.0 - exp(-tr * 9.0);
      float cr = fxCrack(az, fromApex, 9.0, uSeed, grow * 1.05, 0.05, 0.0);
      float cr2 = fxCrack(mod(az + 0.5, 6.2831853), fromApex, 17.0, uSeed + 3.0, grow * 0.7, 0.03, 0.25);
      float c = max(cr, cr2 * 0.8);
      float flick = 0.75 + 0.25 * fxN11(uTime * 40.0 + uSeed);
      col = uColor * (c * 1.8 * flick + fres * 0.35);
      a = (c * 0.55 + 0.12) * fade;
    } else if (uStyle < 2.5) {
      float gA = abs(fract(az / 6.2831853 * 24.0) - 0.5);
      float gE = abs(fract(fromApex * 8.0) - 0.5);
      float lines = max(1.0 - smoothstep(0.0, 0.04, gA), 1.0 - smoothstep(0.0, 0.05, gE));
      col = uColor * (lines * 0.8 + fres * 0.7);
      a = 0.05 * fade;
    } else if (uStyle < 3.5) {
      float grow = 1.0 - exp(-tr * 12.0);
      float cr = fxCrack(az, fromApex, 13.0, uSeed, grow * 1.05, 0.035, 0.0);
      float ring = fxCrack(mod(fromApex * 6.2831853 * 1.7 + az * 0.15, 6.2831853), 0.6, 5.0, uSeed + 9.0, grow, 0.05, 0.0);
      float c = max(cr, ring * 0.6);
      col = uColor * (c * 1.7 + fres * 0.45);
      a = c * 0.18 * fade;
    } else {
      float g = abs(fract(az / 6.2831853 * 36.0) - 0.5);
      float line = 1.0 - smoothstep(0.0, 0.035, g);
      col = uColor * (line * 1.3 * (0.6 + 0.4 * fromApex) + fres * 0.25);
    }
    col *= fade;
    if (max(max(col.r, col.g), max(col.b, a)) < 0.003) discard;
    gl_FragColor = vec4(col, a);
  }
`;

// ---------------------------------------------------------------------------
// Shared geometries
// ---------------------------------------------------------------------------
let sharedParticleGeo: THREE.InstancedBufferGeometry | null = null;
let sharedHelixGeo: THREE.BufferGeometry | null = null;
let sharedGroundGeo: THREE.PlaneGeometry | null = null;
let sharedCoreGeo: THREE.SphereGeometry | null = null;
let sharedDomeGeo: THREE.SphereGeometry | null = null;

function seeded(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

function particleGeo(): THREE.InstancedBufferGeometry {
  if (sharedParticleGeo) return sharedParticleGeo;
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  const rnd = new Float32Array(PARTICLES * 4);
  const dir = new Float32Array(PARTICLES * 3);
  const idx = new Float32Array(PARTICLES);
  const rand = seeded(0x5eed1234);
  for (let i = 0; i < PARTICLES; i++) {
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = rand();
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const sxy = Math.sqrt(1 - u * u);
    dir[i * 3] = sxy * Math.cos(th);
    dir[i * 3 + 1] = u * 0.75;
    dir[i * 3 + 2] = sxy * Math.sin(th);
    const len = Math.hypot(dir[i * 3], dir[i * 3 + 1], dir[i * 3 + 2]) || 1;
    dir[i * 3] /= len;
    dir[i * 3 + 1] /= len;
    dir[i * 3 + 2] /= len;
    idx[i] = i;
  }
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3));
  geo.setAttribute('aIdx', new THREE.InstancedBufferAttribute(idx, 1));
  geo.instanceCount = PARTICLES;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  sharedParticleGeo = geo;
  return geo;
}

function helixGeo(): THREE.BufferGeometry {
  if (sharedHelixGeo) return sharedHelixGeo;
  const verts = HELIX_STRANDS * (HELIX_SEGS + 1) * 2;
  const pos = new Float32Array(verts * 3);
  const helix = new Float32Array(verts * 3);
  const index: number[] = [];
  let vi = 0;
  for (let s = 0; s < HELIX_STRANDS; s++) {
    const base = vi;
    for (let i = 0; i <= HELIX_SEGS; i++) {
      for (const u of [-1, 1]) {
        helix[vi * 3] = i / HELIX_SEGS;
        helix[vi * 3 + 1] = u;
        helix[vi * 3 + 2] = s;
        vi++;
      }
    }
    for (let i = 0; i < HELIX_SEGS; i++) {
      const a = base + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aHelix', new THREE.Float32BufferAttribute(helix, 3));
  geo.setIndex(index);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  sharedHelixGeo = geo;
  return geo;
}

function groundGeo(): THREE.PlaneGeometry {
  if (!sharedGroundGeo) {
    sharedGroundGeo = new THREE.PlaneGeometry(2, 2);
    sharedGroundGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  }
  return sharedGroundGeo;
}

function coreGeo(): THREE.SphereGeometry {
  if (!sharedCoreGeo) {
    sharedCoreGeo = new THREE.SphereGeometry(1, 20, 14);
    sharedCoreGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  }
  return sharedCoreGeo;
}

function domeGeo(): THREE.SphereGeometry {
  if (!sharedDomeGeo) {
    sharedDomeGeo = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    sharedDomeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  }
  return sharedDomeGeo;
}

// ---------------------------------------------------------------------------
type Uniforms = Record<string, THREE.IUniform>;

interface BurstSlot {
  active: boolean;
  start: number;
  end: number;
  origin: THREE.Vector3;
  group: THREE.Group;
  particleU: Uniforms;
  groundU: Uniforms;
  coreU: Uniforms;
  helixU: Uniforms;
  domeU: Uniforms;
  helixMesh: THREE.Mesh;
  domeMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  materials: THREE.ShaderMaterial[];
}

const _col = new THREE.Color();

function resolveHex(hex: number, primary: number, secondary: number): number {
  if (hex === PAL_PRIMARY) return primary;
  if (hex === PAL_SECONDARY) return secondary;
  return hex;
}

function makeMotifUniforms(prefix: string): Uniforms {
  return {
    [`u${prefix}a`]: { value: new THREE.Vector4() },
    [`u${prefix}b`]: { value: new THREE.Vector4() },
    [`u${prefix}c`]: { value: new THREE.Vector2(0.1, 0.9) },
    [`u${prefix}col`]: { value: new THREE.Color() },
    [`u${prefix}out`]: { value: new THREE.Color() },
  };
}

function writeMotif(u: Uniforms, prefix: string, m: FormMotif, primary: number, secondary: number, countScale: number): void {
  (u[`u${prefix}a`].value as THREE.Vector4).set(m.glyph, m.motion, Math.round(m.count * countScale), m.ink);
  (u[`u${prefix}b`].value as THREE.Vector4).set(m.size, m.core, m.spin, m.stretch);
  (u[`u${prefix}c`].value as THREE.Vector2).set(m.lo, m.hi);
  (u[`u${prefix}col`].value as THREE.Color).setHex(resolveHex(m.color, primary, secondary));
  (u[`u${prefix}out`].value as THREE.Color).setHex(resolveHex(m.outline, primary, secondary));
}

const CATACLYSM_THEME_DOME: FormTheme = (() => {
  const base = getFormTheme('conqueror');
  return {
    ...base,
    key: 'cataclysm',
    a: { ...base.a, count: 8, outline: PAL_PRIMARY },
    b: { ...base.b, color: PAL_PRIMARY },
    helix: FORM_HELIX.None,
    coreHex: PAL_PRIMARY,
    crackHex: PAL_PRIMARY,
    domeHex: PAL_PRIMARY,
    streakHex: PAL_PRIMARY,
    implode: 0.05,
    lightning: 0,
  };
})();
const CATACLYSM_THEME_FLAT: FormTheme = { ...CATACLYSM_THEME_DOME, key: 'cataclysm_flat', dome: FORM_DOME.None };

export class FormTransformFx {
  readonly group = new THREE.Group();
  /** Mirror of VFXManager.reducedStrikeFx: half the particles, no sky dome. */
  lowDetail = false;
  private readonly time: THREE.IUniform<number> = { value: 0 };
  private readonly atlas: THREE.IUniform<THREE.Texture>;
  private readonly slots: BurstSlot[] = [];
  private seedCounter = 1;
  private readonly onTick: () => void;

  constructor(private readonly clock: () => number) {
    this.group.name = 'form_transform_fx';
    this.atlas = { value: getFormGlyphAtlas() };
    this.onTick = () => this.tick();
    for (let i = 0; i < FORM_BURST_SLOTS; i++) this.slots.push(this.createSlot());
  }

  private createSlot(): BurstSlot {
    const group = new THREE.Group();
    group.visible = false;
    const origin = new THREE.Vector3();
    const common = {
      uTime: this.time,
      uStart: { value: 0 },
      uImplode: { value: 0.22 },
      uScale: { value: 1 },
      uHeight: { value: 3.2 },
      uOrigin: { value: origin },
    };
    const particleU: Uniforms = {
      ...common,
      uStart: common.uStart,
      uDensity: { value: 1 },
      uSparkGlyph: { value: 0 },
      uStreak: { value: new THREE.Color() },
      uPrimary: { value: new THREE.Color() },
      uSecondary: { value: new THREE.Color() },
      uAtlas: this.atlas,
      ...makeMotifUniforms('A'),
      ...makeMotifUniforms('B'),
      ...makeMotifUniforms('D'),
    };
    const groundU: Uniforms = {
      uTime: this.time,
      uStart: common.uStart,
      uImplode: common.uImplode,
      uOrigin: common.uOrigin,
      uRadius: { value: 7 },
      uLife: { value: 1.9 },
      uCrack: { value: 0.5 },
      uScorch: { value: 0.3 },
      uSeed: { value: 1 },
      uPrimary: particleU.uPrimary,
      uCrackCol: { value: new THREE.Color() },
      uBeatCol: { value: new THREE.Color() },
      uHot: { value: new THREE.Color(0xffffff) },
      uBeats: { value: new THREE.Vector4(-1, -1, -1, -1) },
    };
    const coreU: Uniforms = {
      ...common,
      uStart: common.uStart,
      uStyle: { value: 0 },
      uColor: { value: new THREE.Color() },
      uRim: { value: new THREE.Color() },
    };
    const helixU: Uniforms = {
      ...common,
      uStart: common.uStart,
      uHelixH: { value: 1.15 },
      uStyle: { value: 5 },
      uA: { value: new THREE.Color() },
      uB: { value: new THREE.Color() },
    };
    const domeU: Uniforms = {
      uTime: this.time,
      uStart: common.uStart,
      uImplode: common.uImplode,
      uOrigin: common.uOrigin,
      uRadius: { value: 7 },
      uStyle: { value: 1 },
      uSeed: { value: 1 },
      uColor: { value: new THREE.Color() },
    };

    const particleMat = new THREE.ShaderMaterial({ ...PREMULT, uniforms: particleU, vertexShader: PARTICLE_VS, fragmentShader: PARTICLE_FS });
    const groundMat = new THREE.ShaderMaterial({ ...PREMULT, uniforms: groundU, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, side: THREE.DoubleSide });
    const coreMat = new THREE.ShaderMaterial({ ...PREMULT, uniforms: coreU, vertexShader: CORE_VS, fragmentShader: CORE_FS });
    const helixMat = new THREE.ShaderMaterial({ ...PREMULT, uniforms: helixU, vertexShader: HELIX_VS, fragmentShader: HELIX_FS, side: THREE.DoubleSide });
    const domeMat = new THREE.ShaderMaterial({ ...PREMULT, uniforms: domeU, vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.DoubleSide });
    particleMat.name = 'form_burst_particles';
    groundMat.name = 'form_burst_ground';

    const ground = new THREE.Mesh(groundGeo(), groundMat);
    ground.renderOrder = 1;
    const coreMesh = new THREE.Mesh(coreGeo(), coreMat);
    coreMesh.renderOrder = 2;
    const helixMesh = new THREE.Mesh(helixGeo(), helixMat);
    helixMesh.renderOrder = 3;
    const domeMesh = new THREE.Mesh(domeGeo(), domeMat);
    domeMesh.renderOrder = 4;
    const particles = new THREE.Mesh(particleGeo(), particleMat);
    particles.renderOrder = 5;
    for (const m of [ground, coreMesh, helixMesh, domeMesh, particles]) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      m.onBeforeRender = this.onTick;
      group.add(m);
    }
    group.matrixAutoUpdate = false;
    this.group.add(group);
    return {
      active: false,
      start: 0,
      end: 0,
      origin,
      group,
      particleU,
      groundU,
      coreU,
      helixU,
      domeU,
      helixMesh,
      domeMesh,
      coreMesh,
      materials: [particleMat, groundMat, coreMat, helixMat, domeMat],
    };
  }

  private tick(): void {
    const now = this.clock();
    this.time.value = now;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && now > s.end) {
        s.active = false;
        s.group.visible = false;
      }
    }
  }

  private acquire(): BurstSlot {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return this.slots[i];
    }
    let oldest = this.slots[0];
    for (let i = 1; i < this.slots.length; i++) {
      if (this.slots[i].start < oldest.start) oldest = this.slots[i];
    }
    return oldest;
  }

  /** Spawns the themed spectacle. Returns the release delay in seconds (for syncing extras). */
  burst(pos: THREE.Vector3, theme: FormTheme, primaryHex: number, secondaryHex: number, heroHeight: number): number {
    this.spawn(pos, theme, primaryHex, secondaryHex, heroHeight);
    return theme.implode;
  }

  private spawn(pos: THREE.Vector3, theme: FormTheme, primaryHex: number, secondaryHex: number, heroHeight: number): BurstSlot {
    const slot = this.acquire();
    const now = this.clock();
    this.time.value = now;
    const h = Math.max(1.8, heroHeight || 3.2);
    const s = THREE.MathUtils.clamp(h / 3.2, 0.85, 2.5);
    const low = this.lowDetail;
    const pal = (hex: number) => resolveHex(hex, primaryHex, secondaryHex);

    slot.active = true;
    slot.start = now;
    slot.end = now + theme.implode + 1.75;
    slot.origin.set(pos.x, pos.y, pos.z);

    const pu = slot.particleU;
    pu.uStart.value = now;
    pu.uImplode.value = theme.implode;
    pu.uScale.value = s;
    pu.uHeight.value = h;
    pu.uDensity.value = low ? 0.5 : 1;
    pu.uSparkGlyph.value = theme.sparkGlyph;
    (pu.uStreak.value as THREE.Color).setHex(pal(theme.streakHex));
    (pu.uPrimary.value as THREE.Color).setHex(primaryHex);
    (pu.uSecondary.value as THREE.Color).setHex(secondaryHex);
    const motifScale = low ? 0.6 : 1;
    writeMotif(pu, 'A', theme.a, primaryHex, secondaryHex, motifScale);
    const aCount = (pu.uAa.value as THREE.Vector4).z;
    const bScale = Math.min(motifScale, Math.max(0, (G_DUST - G_MOTIF - aCount) / Math.max(1, theme.b.count)));
    writeMotif(pu, 'B', theme.b, primaryHex, secondaryHex, bScale);
    writeMotif(pu, 'D', theme.dust, primaryHex, secondaryHex, 1);
    (pu.uDa.value as THREE.Vector4).z = Math.min(PARTICLES - G_DUST, (pu.uDa.value as THREE.Vector4).z);

    const gu = slot.groundU;
    gu.uRadius.value = THREE.MathUtils.clamp(6.5 * s, 5, 13);
    gu.uLife.value = theme.implode + 1.7;
    gu.uCrack.value = theme.crack;
    gu.uScorch.value = theme.scorch;
    gu.uSeed.value = (this.seedCounter++ * 1.618) % 97;
    (gu.uCrackCol.value as THREE.Color).setHex(pal(theme.crackHex));
    (gu.uBeatCol.value as THREE.Color).setHex(pal(theme.beatHex));
    (gu.uHot.value as THREE.Color).setHex(theme.flashHex);
    (gu.uBeats.value as THREE.Vector4).set(theme.beats[0], theme.beats[1], theme.beats[2], theme.beats[3]);

    const cu = slot.coreU;
    cu.uStyle.value = theme.core;
    (cu.uColor.value as THREE.Color).setHex(pal(theme.coreHex));
    (cu.uRim.value as THREE.Color).setHex(pal(theme.coreHex)).lerp(_col.setHex(theme.flashHex), 0.25);

    const hu = slot.helixU;
    hu.uStyle.value = theme.helix;
    hu.uHelixH.value = theme.helixHeight;
    (hu.uA.value as THREE.Color).setHex(pal(theme.helixA));
    (hu.uB.value as THREE.Color).setHex(pal(theme.helixB));
    slot.helixMesh.visible = theme.helix !== FORM_HELIX.None;

    this.setDome(slot, low ? FORM_DOME.None : theme.dome, pal(theme.domeHex), 5.8 * s);
    slot.group.visible = true;
    return slot;
  }

  private setDome(slot: BurstSlot, style: number, hex: number, radius: number): void {
    slot.domeMesh.visible = style !== FORM_DOME.None;
    if (!slot.domeMesh.visible) return;
    slot.domeU.uStyle.value = style;
    slot.domeU.uRadius.value = THREE.MathUtils.clamp(radius, 4.5, 12);
    slot.domeU.uSeed.value = (this.seedCounter++ * 2.399) % 89;
    (slot.domeU.uColor.value as THREE.Color).setHex(hex);
  }

  /**
   * Conqueror cataclysm add-on: upgrades a burst spawned at the same spot in the last 0.3 s
   * (heavier cracks, sky dome) or spawns a short crack + dome slot on its own.
   */
  cataclysm(pos: THREE.Vector3, radius: number, glowHex: number, withDome: boolean): void {
    const now = this.clock();
    const dome = withDome && !this.lowDetail;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active || now - s.start > 0.3) continue;
      const dx = s.origin.x - pos.x;
      const dz = s.origin.z - pos.z;
      if (dx * dx + dz * dz > 2.25) continue;
      s.groundU.uCrack.value = Math.max(s.groundU.uCrack.value as number, 1);
      s.groundU.uScorch.value = Math.max(s.groundU.uScorch.value as number, 0.7);
      s.groundU.uRadius.value = Math.max(s.groundU.uRadius.value as number, Math.min(13, radius * 0.85));
      if (dome && !s.domeMesh.visible) this.setDome(s, FORM_DOME.Crack, glowHex, radius * 0.7);
      return;
    }
    const slot = this.spawn(pos, dome ? CATACLYSM_THEME_DOME : CATACLYSM_THEME_FLAT, glowHex, 0xfef08a, 3.2);
    slot.groundU.uRadius.value = THREE.MathUtils.clamp(radius * 0.85, 5, 13);
    if (dome) this.setDome(slot, FORM_DOME.Crack, glowHex, radius * 0.7);
  }

  dispose(): void {
    for (const s of this.slots) for (const m of s.materials) m.dispose();
    this.group.parent?.remove(this.group);
  }
}

const systems = new WeakMap<object, FormTransformFx>();

export function getFormTransformFx(owner: object): FormTransformFx | undefined {
  return systems.get(owner);
}

export function createFormTransformFx(owner: object, parent: THREE.Object3D, clock: () => number): FormTransformFx {
  const existing = systems.get(owner);
  if (existing) return existing;
  const fx = new FormTransformFx(clock);
  parent.add(fx.group);
  systems.set(owner, fx);
  return fx;
}

/** Optional cleanup hook for VFXManager.dispose(). */
export function disposeFormTransformFx(owner: object): void {
  systems.get(owner)?.dispose();
  systems.delete(owner);
}
