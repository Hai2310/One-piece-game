import * as THREE from 'three';
import type { El } from './ultThemes';

/**
 * Everything an R leaves standing for a while: the zone on the floor, the shell around it, and the
 * seals, sights and gauges at a hero's feet and head. One small shader each, a handful of meshes.
 */
const NOISE = /* glsl */ `
  float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return 0.52 * vn(p) + 0.3 * vn(p * 2.13 + 3.7) + 0.18 * vn(p * 4.41 + 9.1); }
  // x: distance to the nearest stone, y: distance to the gap between two, z: which stone.
  vec3 cells(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float a = 9.0, b = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(h1(i + g), h1(i + g + 17.3));
      float d = length(g + 0.12 + 0.76 * o - f);
      if (d < a) { b = a; a = d; id = h1(i + g + 5.1); } else if (d < b) b = d;
    }
    return vec3(a, b - a, id);
  }
  float line(float d, float w) { return 1.0 - smoothstep(w * 0.45, w, abs(d)); }
`;

export const ZoneKind = { Fire: 0, Magma: 1, Ice: 2, Thunder: 3, Venom: 4, Petal: 5, Room: 6, String: 7, Mochi: 8, Gravity: 9, Haki: 10,
  Quake: 11, Dark: 12, Phoenix: 13 } as const;
export const zoneKind: Record<El, number> = {
  rubber: 11, nika: 11, slash: 10, crimson: 10, fire: 0, plasma: 0, phoenix: 13, magma: 1, ice: 2, soul: 2, light: 6, thunder: 3, storm: 3,
  quake: 11, galaxy: 10, buddha: 10, water: 2, dark: 12, venom: 4, string: 7, petal: 5, heart: 5, smoke: 9, mochi: 8, gravity: 9, claw: 11,
  room: 6, cyborg: 6, star: 0, dragon: 3,
};

const zoneVertex = /* glsl */ `
  uniform float uR;
  varying vec2 vP;
  void main() {
    vP = position.xy * 1.1;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.0, vP.y * uR, 1.0);
  }
`;
const zoneFragment = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uFade, uRest, uFoe, uReady, uR, uBlow;
  uniform int uKind;
  uniform vec3 uMid, uHot;
  ${NOISE}
  void main() {
    float r = length(vP);
    if (r > 1.08) discard;
    float a = atan(vP.y, vP.x), al = 0.0, t = uTime;
    vec2 w = vP * uR, d = vP / max(r, 0.001);
    vec3 col = uMid, deep = uMid * 0.16;
    if (uKind == 0) {
      float f = fbm(w * 0.62 - d * t * 1.7) + 0.22 * r;
      float heat = smoothstep(0.36, 0.78, f);
      col = mix(vec3(0.2, 0.018, 0.0), mix(uMid, uHot, smoothstep(0.62, 0.98, f)), heat);
      al = mix(0.34, 0.74, heat);
    } else if (uKind == 1) {
      vec3 c = cells(w * 0.62 + vec2(0.0, t * 0.05));
      float gap = smoothstep(0.24, 0.02, c.y), beat = 0.75 + 0.25 * sin(t * 3.0 + c.z * 6.3);
      col = mix(vec3(0.085, 0.03, 0.026) + 0.05 * c.z, mix(vec3(1.0, 0.16, 0.015), vec3(1.0, 0.82, 0.3), smoothstep(0.5, 1.0, gap)), gap * beat);
      al = 0.6 + 0.34 * gap;
    } else if (uKind == 2) {
      vec3 c = cells(w * 0.5);
      float edge = smoothstep(0.1, 0.015, c.y), k = abs(mod(a + 0.5236, 1.0472) - 0.5236) * r;
      float flake = max(line(k, 0.022), max(line(abs(k - (r - 0.34) * 0.6), 0.02) * step(0.34, r) * step(r, 0.56), line(abs(k - (r - 0.62) * 0.6), 0.02) * step(0.62, r) * step(r, 0.84)));
      col = mix(mix(uMid * 0.62, vec3(0.86, 0.97, 1.0), 0.3 + 0.5 * c.z), vec3(1.0), max(edge, flake));
      al = 0.36 + 0.14 * c.z + 0.4 * max(edge * 0.7, flake);
    } else if (uKind == 3) {
      float s = r * 2.6 + t * 0.7;
      vec2 q = mat2(cos(s), -sin(s), sin(s), cos(s)) * w;
      float cloud = fbm(q * 0.42), step1 = floor(t * 11.0);
      float n = fbm(w * 0.55 + vec2(step1 * 3.1, step1 * 1.7));
      float bolt = line(n - 0.5, 0.045) * step(0.35, h1(vec2(step1, 4.0))) + 0.6 * line(n - 0.5, 0.016);
      col = mix(vec3(0.02, 0.035, 0.11), uMid * 0.55, smoothstep(0.35, 0.75, cloud));
      col = mix(col, mix(uMid, vec3(1.0), 0.6), clamp(bolt, 0.0, 1.0));
      al = 0.42 + 0.2 * cloud + 0.45 * clamp(bolt, 0.0, 1.0);
    } else if (uKind == 4) {
      float s = fbm(w * 0.4 + vec2(t * 0.22, -t * 0.1));
      vec3 c = cells(w * 0.8 + vec2(0.0, t * 0.2));
      float size = 0.13 + 0.2 * (0.5 + 0.5 * sin(t * 2.2 + c.z * 12.0)), ring = line(c.x - size, 0.05) * step(0.35, c.z);
      col = mix(uMid * 0.2, uMid * 0.85, smoothstep(0.3, 0.72, s));
      col = mix(col, uHot, ring * 0.85 + 0.35 * smoothstep(size, 0.0, c.x) * step(0.35, c.z));
      al = 0.6 + 0.3 * ring;
    } else if (uKind == 5) {
      float turn = a + 0.12 * t, k = 0.0;
      for (int i = 0; i < 3; i++) {
        float e = float(i), out1 = (0.94 - e * 0.27) * (0.74 + 0.26 * abs(cos((turn * (e == 1.0 ? -1.0 : 1.0) + e * 0.4) * (4.0 - e * 0.5 * 0.0))));
        k = max(k, line(r - out1, 0.026));
        al += 0.1 * step(r, out1);
      }
      vec3 c = cells(w * 0.75 + vec2(t * 0.25, t * 0.15));
      float petal = smoothstep(0.17, 0.13, length((vec2(c.x, 0.0)))) * step(0.55, c.z);
      col = mix(uMid * 0.7, uHot, max(k, petal * 0.8));
      al += 0.12 + 0.6 * k + 0.35 * petal;
    } else if (uKind == 6) {
      vec2 g = abs(fract(w * 0.5) - 0.5);
      float grid = line(min(0.5 - g.x, 0.5 - g.y), 0.035), scan = line(r - fract(t * 0.42), 0.03) * (1.0 - r * 0.5);
      col = mix(uMid * 0.6, uHot, max(scan, grid * 0.4));
      al = 0.13 + 0.26 * grid + 0.5 * scan + 0.1 * r * r;
    } else if (uKind == 7) {
      float sector = 6.28318 / 18.0, m = mod(a, sector) - sector * 0.5, poly = r * cos(m) / cos(sector * 0.5);
      float web = max(line((sector * 0.5 - abs(m)) * r, 0.014), line(fract(poly * 5.0 + 0.06 * sin(t * 3.0)) - 0.5, 0.05));
      col = mix(uMid * 0.4, vec3(1.0, 0.95, 0.98), web);
      al = 0.1 + 0.72 * web;
    } else if (uKind == 8) {
      vec2 q = w * 0.42 + 0.3 * vec2(sin(t * 1.1 + w.y * 0.7), cos(t * 0.9 + w.x * 0.7));
      vec3 c = cells(q);
      float seam = smoothstep(0.1, 0.03, c.y), shine = smoothstep(0.3, 0.05, length(fract(q) - vec2(0.36, 0.62)));
      col = mix(vec3(0.97, 0.91, 0.93) - 0.08 * c.z, uMid * 0.62, seam * 0.8) + 0.05 * shine;
      al = 0.7 + 0.18 * seam;
    } else if (uKind == 9) {
      float ring = fract(r * 4.6 + t * 1.5), streak = vn(vec2(a * 9.0, r * 2.0 + t * 3.0));
      col = mix(deep, uMid, smoothstep(0.62, 0.98, ring));
      col = mix(col, uHot, smoothstep(0.94, 1.0, ring) * 0.8);
      al = 0.34 + 0.4 * smoothstep(0.55, 1.0, ring) + 0.14 * smoothstep(0.62, 0.9, streak);
    } else if (uKind == 10) {
      float n = fbm(w * 0.42 + vec2(t * 0.35, -t * 0.22)), step1 = floor(t * 9.0);
      float vein = line(n - 0.5, 0.05), spark = line(fbm(w * 0.5 + step1 * 2.3) - 0.5, 0.02);
      col = mix(vec3(0.05, 0.0, 0.015), uMid, vein);
      col = mix(col, uHot, spark * 0.8);
      al = 0.36 + 0.42 * vein + 0.3 * spark;
    } else if (uKind == 11) {
      vec3 c = cells(w * 0.36);
      float gap = smoothstep(0.13, 0.02, c.y), beat = 0.5 + 0.5 * sin(t * 5.0 - r * 9.0);
      col = mix(uMid * (0.3 + 0.35 * c.z), vec3(1.0), gap * (0.7 + 0.3 * beat));
      al = 0.2 + 0.12 * c.z + 0.6 * gap;
    } else if (uKind == 12) {
      float arm = sin(a * 3.0 + log(r + 0.04) * 6.5 + t * 3.4), edge = smoothstep(0.35, 0.95, arm);
      col = mix(vec3(0.012, 0.0, 0.026), uMid * 0.75, edge * smoothstep(0.08, 0.3, r));
      col = mix(col, uHot, smoothstep(0.93, 1.0, arm) * 0.5 * smoothstep(0.12, 0.35, r));
      al = 0.86 - 0.18 * edge;
    } else {
      float f = fbm(w * 0.55 - d * t * 1.2) + 0.2 * r, heat = smoothstep(0.38, 0.8, f);
      col = mix(vec3(0.0, 0.1, 0.24), mix(uMid, uHot, smoothstep(0.68, 1.0, f)), heat);
      al = 0.3 + 0.36 * heat;
      // Small crosses rise where the flames heal.
      vec2 q = fract(w * 0.36 + vec2(0.0, t * 0.12)) - 0.5, i = floor(w * 0.36 + vec2(0.0, t * 0.12));
      float plus = min(max(abs(q.x) - 0.045, abs(q.y) - 0.15), max(abs(q.y) - 0.045, abs(q.x) - 0.15));
      float on = smoothstep(0.02, 0.0, plus) * step(0.6, h1(i)) * (0.5 + 0.5 * sin(t * 2.4 + h1(i + 2.0) * 6.3));
      col = mix(col, vec3(0.86, 1.0, 0.92), on);
      al = max(al, on * 0.9);
    }
    al *= smoothstep(1.0, 0.93, r);
    // The rim runs out like a clock. Enemy zones have a red one.
    vec3 rimCol = mix(mix(uMid, uHot, 0.45), vec3(1.0, 0.16, 0.2), uFoe * 0.85);
    float turn = fract(a / 6.28318 + 0.75), on = 1.0 - smoothstep(uRest - 0.004, uRest + 0.004, turn);
    float band = line(r - 0.985, 0.032), glow = smoothstep(0.17, 0.0, abs(r - 0.985));
    float beat = 0.72 + 0.28 * sin(t * 7.0);
    col = mix(col, rimCol, max(band, glow * 0.4));
    al = max(al, max(band * mix(0.34, 0.98, on), glow * mix(0.1, 0.34, on)));
    // Ready to be set off: a slow ring runs inwards.
    float call = line(r - (1.0 - fract(t * 0.8)), 0.03) * uReady;
    col = mix(col, uHot, call * 0.8);
    al = max(al, call * 0.55 * beat);
    // Set off: it flashes and closes.
    col = mix(col, uHot, uBlow * 0.7);
    gl_FragColor = vec4(col, al * uFade);
    #include <colorspace_fragment>
  }
`;

const wallVertex = /* glsl */ `
  uniform float uR, uH, uDome;
  varying vec2 vU;
  varying vec3 vN, vE;
  void main() {
    float b = uv.y * 1.5708;
    vec3 wall = vec3(position.x * uR, uv.y * uH, position.z * uR);
    vec3 dome = vec3(position.x * uR * cos(b), sin(b) * uH, position.z * uR * cos(b));
    vec3 p = mix(wall, dome, uDome);
    vN = normalMatrix * mix(vec3(position.x, 0.0, position.z), vec3(position.x * cos(b), sin(b) * uR / uH, position.z * cos(b)), uDome);
    vec4 at = modelViewMatrix * vec4(p, 1.0);
    vE = -at.xyz;
    vU = uv;
    gl_Position = projectionMatrix * at;
  }
`;
const wallFragment = /* glsl */ `
  varying vec2 vU;
  varying vec3 vN, vE;
  uniform float uTime, uFade, uFoe;
  uniform int uKind;
  uniform vec3 uMid, uHot;
  ${NOISE}
  void main() {
    float t = uTime, y = vU.y, x = vU.x, al = 0.0;
    float face = abs(dot(normalize(vN), normalize(vE))), rim = pow(1.0 - face, 2.0);
    vec3 col = uMid;
    if (uKind == 0 || uKind == 1 || uKind == 13 || uKind == 4) {
      // A low wall of flames (or fumes) stands on the rim.
      float n = vn(vec2(x * 46.0, y * 2.4 - t * 2.6)) * 0.6 + vn(vec2(x * 92.0 + 3.0, y * 5.0 - t * 4.2)) * 0.4;
      float tongue = smoothstep(0.0, 0.34, n - y * 0.86);
      col = mix(uMid, uHot, smoothstep(0.25, 0.7, n - y * 0.5));
      al = tongue * (1.0 - y) * (uKind == 4 ? 0.42 : 0.72);
    } else if (uKind == 7) {
      float s = abs(fract(x * 30.0) - 0.5), hoop = abs(fract(y * 4.0 + 0.5) - 0.5);
      float web = max(line(0.5 - s, 0.055), line(hoop, 0.03) * 0.5);
      col = mix(uMid, vec3(1.0, 0.96, 0.99), 0.7);
      al = web * (0.72 - 0.35 * y);
    } else if (uKind == 6) {
      float grid = max(line(fract(x * 24.0) - 0.5, 0.03), line(fract(y * 7.0) - 0.5, 0.045)), scan = line(y - fract(t * 0.4), 0.05);
      col = mix(uMid, uHot, rim);
      al = 0.05 + 0.34 * rim + 0.09 * grid + 0.16 * scan;
    } else if (uKind == 5 || uKind == 8 || uKind == 11) {
      // Petals, dough drops or splinters drift up along the rim.
      vec2 q = vec2(x * 26.0, y * 5.0 - t * 0.9), i = floor(q);
      vec2 f = fract(q) - 0.5 - 0.24 * vec2(sin(t * 2.0 + h1(i) * 6.3), 0.0);
      float k = h1(i + 3.0), e = uKind == 8 ? length(f * vec2(0.8, 1.0)) : abs(f.x * 0.9 + f.y * (k - 0.5)) + abs(f.y) * 0.7;
      col = mix(uMid, uHot, k);
      al = smoothstep(0.24, 0.17, e) * step(0.55, k) * (1.0 - y) * 0.85;
    } else {
      float n = fbm(vec2(x * 16.0, y * 5.0 - t * 0.7)), step1 = floor(t * 10.0);
      float vein = line(fbm(vec2(x * 15.0 + step1, y * 4.0)) - 0.5, 0.025);
      col = mix(uMid, uHot, max(vein, rim * 0.5));
      al = (0.24 * rim + 0.14 * n * (1.0 - y) + 0.34 * vein * (1.0 - y * 0.6)) * (1.0 - 0.5 * y);
    }
    col = mix(col, vec3(1.0, 0.24, 0.26), uFoe * 0.22);
    gl_FragColor = vec4(col, al * uFade);
    #include <colorspace_fragment>
  }
`;

/** Emblem of a seal. */
export const sealEmblem: Record<El, number> = {
  rubber: 0, nika: 0, slash: 1, crimson: 1, fire: 2, plasma: 2, phoenix: 2, magma: 2, ice: 3, soul: 3, light: 0, thunder: 4, storm: 4,
  quake: 5, galaxy: 0, buddha: 6, water: 7, dark: 5, venom: 8, string: 5, petal: 6, heart: 9, smoke: 7, mochi: 6, gravity: 5, claw: 10,
  room: 4, cyborg: 0, star: 0, dragon: 4,
};
/** What a badge shows. Sigil: a seal ripening over a head · Orbit: its ring at the feet · Sight: a hero that can be flown after ·
 *  Held: a hero hanging in the air · Gauge: an R being held back · Ward: the stance. */
export const Badge = { Sigil: 0, Orbit: 1, Sight: 2, Held: 3, Gauge: 4, Ward: 5 } as const;

const badgeVertex = /* glsl */ `
  uniform float uSize, uFlat;
  varying vec2 vP;
  void main() {
    vP = position.xy;
    vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec4 card = at + vec4(vP * uSize, 0.0, 0.0);
    vec4 floor1 = modelViewMatrix * vec4(vP.x * uSize, 0.0, -vP.y * uSize, 1.0);
    gl_Position = projectionMatrix * mix(card, floor1, uFlat);
  }
`;
const badgeFragment = /* glsl */ `
  varying vec2 vP;
  uniform float uTime, uFade, uFill, uFoe;
  uniform int uKind, uMark;
  uniform vec3 uMid, uHot;
  float line(float d, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(d)); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, s = b - a; return length(q - s * clamp(dot(q, s) / dot(s, s), 0.0, 1.0)); }
  float emblem(vec2 p) {
    float r = length(p), a = atan(p.x, p.y);
    if (uMark == 1) return min(seg(p, vec2(-0.46, -0.46), vec2(0.46, 0.46)), seg(p, vec2(0.46, -0.46), vec2(-0.46, 0.46))) - 0.085 * (1.0 - r * 0.9);
    if (uMark == 2) { vec2 q = p + vec2(0.05 * sin(p.y * 7.0 + uTime * 6.0), 0.12); return length(vec2(q.x * (1.0 + max(q.y, 0.0) * 1.7), q.y * 0.8)) - 0.36; }
    if (uMark == 3) { float k = abs(mod(a, 1.0472) - 0.5236), x = r * sin(0.5236 - k), y = r * cos(0.5236 - k);
      return min(max(x - 0.045, y - 0.58), min(seg(vec2(x, y), vec2(0.0, 0.26), vec2(0.16, 0.42)), seg(vec2(x, y), vec2(0.0, 0.1), vec2(0.12, 0.22))) - 0.036); }
    if (uMark == 4) return min(seg(p, vec2(0.16, 0.56), vec2(-0.16, 0.02)), min(seg(p, vec2(-0.16, 0.02), vec2(0.17, 0.04)), seg(p, vec2(0.17, 0.04), vec2(-0.12, -0.56)))) - 0.075;
    if (uMark == 5) { float d = 9.0; for (int i = 0; i < 5; i++) { float b = float(i) * 1.2566 + 0.3; vec2 m = vec2(sin(b), cos(b));
      d = min(d, min(seg(p, vec2(0.0), m * 0.3 + 0.07 * m.yx), seg(p, m * 0.3 + 0.07 * m.yx, m * 0.58))); } return d - 0.05; }
    if (uMark == 6) return max(r - (0.32 + 0.24 * abs(cos(a * 2.5))), 0.1 - r);
    if (uMark == 7) { vec2 q = p + vec2(0.0, 0.12); return length(vec2(q.x * (1.0 + max(q.y, 0.0) * 2.1), q.y * 0.78)) - 0.36; }
    if (uMark == 8) { float skull = min(length(p - vec2(0.0, 0.1)) - 0.4, max(abs(p.x) - 0.22, abs(p.y + 0.32) - 0.2));
      float eye = min(length(p - vec2(-0.16, 0.06)), length(p - vec2(0.16, 0.06))) - 0.105; return max(max(skull, -eye), -(max(abs(abs(p.x) - 0.08) - 0.018, abs(p.y + 0.42) - 0.09))); }
    if (uMark == 9) { vec2 q = vec2(abs(p.x), p.y + 0.42) / 0.86; return (q.y + q.x > 1.0 ? length(q - vec2(0.25, 0.75)) - 0.35355 : max(q.x - 0.5, 0.7071 * abs(q.x - q.y) - 0.0) - 0.0 + (q.y < q.x ? (q.x - q.y) * 0.7071 : -0.05)) * 0.86; }
    if (uMark == 10) { float d = 9.0; for (int i = -1; i <= 1; i++) { float o = float(i) * 0.26; d = min(d, seg(p, vec2(o - 0.13, 0.5), vec2(o + 0.13, -0.5))); } return d - 0.055 * (1.0 - abs(p.y) * 1.1); }
    return r - (0.24 + 0.3 * pow(abs(cos(a * 4.0)), 5.0));
  }
  void main() {
    float r = length(vP);
    if (r > 1.0) discard;
    float a = atan(vP.x, vP.y), turn = fract(a / 6.28318 + 1.0), t = uTime, al = 0.0;
    float ripe = step(0.995, uFill), beat = 0.5 + 0.5 * sin(t * 11.0);
    vec3 gold = vec3(1.0, 0.8, 0.26), tone = mix(uMid, gold, ripe), col = tone;
    float lit = 1.0 - smoothstep(uFill - 0.006, uFill + 0.006, turn);
    if (uKind == 0) {
      float plate = smoothstep(0.8, 0.77, r), e = emblem(vP * 1.22 / (1.0 + 0.1 * ripe * beat));
      float body = smoothstep(0.02, -0.02, e), edge = smoothstep(0.1, 0.0, e);
      col = mix(vec3(0.035, 0.025, 0.06), tone, edge * 0.8);
      col = mix(col, mix(uHot, vec3(1.0, 0.98, 0.84), ripe), body);
      al = plate * 0.9;
      float ring = line(r - 0.86, 0.085);
      col = mix(col, mix(tone * 0.35, mix(tone, vec3(1.0), 0.35), lit), ring);
      al = max(al, ring * mix(0.75, 1.0, lit));
      float ray = ripe * smoothstep(0.55, 1.0, cos(a * 8.0 + t * 2.0)) * smoothstep(1.0, 0.9, r) * step(0.9, r);
      al = max(al, ray * 0.9);
    } else if (uKind == 1) {
      float ring = line(r - 0.88, 0.05), inner = line(r - 0.72, 0.022) * step(0.5, fract(turn * 14.0 + t * 0.4));
      al = max(ring * mix(0.22, 0.95, lit), inner * 0.6);
      al = max(al, smoothstep(0.9, 0.5, r) * 0.1 + ripe * (0.16 + 0.14 * beat) * smoothstep(0.3, 0.9, r) * step(r, 0.88));
    } else if (uKind == 2) {
      // Four corners close in on the hero.
      float q = abs(fract(turn * 4.0 + 0.5 + t * 0.08) - 0.5), size = 0.86 - 0.05 * beat;
      float mark = line(r - size, 0.075) * step(q, 0.19), hair = line(q * r, 0.018) * step(0.62, r) * step(r, 0.98);
      col = mix(vec3(1.0, 0.28, 0.24), gold, 0.5 + 0.5 * beat);
      al = max(mark, max(hair * 0.8, line(r - 0.66, 0.02) * 0.4));
    } else if (uKind == 3) {
      float spin = fract(turn * 3.0 - t * 0.9 + r * 0.8), ring = line(r - 0.86, 0.07) * smoothstep(0.2, 0.95, spin);
      col = mix(tone, uHot, smoothstep(0.7, 1.0, spin));
      al = max(ring, max(line(r - 0.6, 0.03) * 0.4 * smoothstep(0.9, 0.2, spin), lit * line(r - 0.97, 0.03) * 0.8));
    } else if (uKind == 4) {
      // Gauge of a held R: it fills once round and turns gold for the moment worth waiting for.
      float ring = line(r - 0.88, 0.1), tick = line(fract(turn * 12.0) - 0.0, 0.08) * step(0.72, r) * step(r, 0.82);
      col = mix(tone * 0.3, mix(tone, uHot, 0.3 + 0.7 * ripe * beat), lit);
      al = max(ring * mix(0.4, 1.0, lit), tick * 0.5);
      al = max(al, smoothstep(0.86, 0.2, r) * (0.08 + 0.18 * uFill + 0.2 * ripe * beat));
      col = mix(col, uHot, smoothstep(0.7, 0.0, r) * 0.3);
    } else {
      float hex = abs(fract(a / 1.0472) - 0.5) * 1.0472, side = r * cos(hex) / 0.866;
      float ring = line(side - 0.94, 0.07), inner = line(side - 0.7 - 0.05 * sin(t * 9.0), 0.03);
      col = mix(tone, uHot, max(ring, inner));
      al = max(ring * 0.95, max(inner * 0.6, smoothstep(0.95, 0.4, side) * 0.16));
    }
    col = mix(col, vec3(1.0, 0.24, 0.26), uFoe * 0.35 * (1.0 - ripe));
    gl_FragColor = vec4(col, al * uFade);
    #include <colorspace_fragment>
  }
`;

const DOME = new Set<number>([ZoneKind.Room, ZoneKind.String, ZoneKind.Thunder, ZoneKind.Haki, ZoneKind.Dark, ZoneKind.Gravity, ZoneKind.Ice]);

const plane = new THREE.PlaneGeometry(2, 2);
const shell = new THREE.CylinderGeometry(1, 1, 1, 56, 8, true);
const common = { transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false } as const;
const colours = () => ({ uMid: { value: new THREE.Color() }, uHot: { value: new THREE.Color() } });

/** A zone on the floor with the shell around it. */
export class ZonePicture {
  readonly group = new THREE.Group();
  private readonly floor = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...common, vertexShader: zoneVertex, fragmentShader: zoneFragment,
    uniforms: { ...colours(), uTime: { value: 0 }, uFade: { value: 0 }, uRest: { value: 1 }, uFoe: { value: 0 }, uReady: { value: 0 }, uR: { value: 5 },
      uBlow: { value: 0 }, uKind: { value: 0 } } }));
  private readonly wall = new THREE.Mesh(shell, new THREE.ShaderMaterial({ ...common, vertexShader: wallVertex, fragmentShader: wallFragment,
    uniforms: { ...colours(), uTime: { value: 0 }, uFade: { value: 0 }, uFoe: { value: 0 }, uR: { value: 5 }, uH: { value: 2 }, uDome: { value: 0 }, uKind: { value: 0 } } }));
  constructor() {
    this.floor.renderOrder = 2;
    this.wall.renderOrder = 4;
    this.floor.frustumCulled = this.wall.frustumCulled = false;
    this.group.add(this.floor, this.wall);
  }
  set(x: number, y: number, z: number, radius: number, kind: number, mid: number, hot: number, time: number, fade: number, rest: number,
    foe: boolean, ready: boolean, blow: number, low: boolean) {
    this.group.visible = fade > .01;
    this.group.position.set(x, y, z);
    this.floor.position.y = .075;
    const a = this.floor.material.uniforms, b = this.wall.material.uniforms, dome = DOME.has(kind);
    // It grows out of the middle and, when set off, closes on it.
    const r = radius * (.35 + .65 * Math.min(1, fade * 1.15)) * (1 - .22 * blow);
    for (const u of [a, b]) {
      u.uMid.value.setHex(mid);
      u.uHot.value.setHex(hot);
      u.uTime.value = time;
      u.uFade.value = fade;
      u.uFoe.value = foe ? 1 : 0;
      u.uR.value = r;
      u.uKind.value = kind;
    }
    a.uRest.value = rest;
    a.uReady.value = ready ? 1 : 0;
    a.uBlow.value = blow;
    b.uDome.value = dome ? 1 : 0;
    b.uH.value = kind === ZoneKind.String ? r * 1.05 : dome ? r * .62 : 2.3;
    this.wall.visible = !low;
  }
  dispose() {
    this.group.removeFromParent();
    this.floor.material.dispose();
    this.wall.material.dispose();
  }
}

export class BadgePicture {
  readonly mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...common, vertexShader: badgeVertex, fragmentShader: badgeFragment,
    uniforms: { ...colours(), uTime: { value: 0 }, uFade: { value: 0 }, uFill: { value: 0 }, uFoe: { value: 0 }, uSize: { value: 1 }, uFlat: { value: 0 },
      uKind: { value: 0 }, uMark: { value: 0 } } }));
  constructor() { this.mesh.frustumCulled = false; }
  set(x: number, y: number, z: number, size: number, kind: number, emblem: number, mid: number, hot: number, time: number, fade: number,
    fill: number, foe: boolean) {
    const flat = kind !== Badge.Sigil, u = this.mesh.material.uniforms;
    this.mesh.visible = fade > .01;
    this.mesh.position.set(x, y, z);
    this.mesh.renderOrder = flat ? 3 : 9;
    this.mesh.material.depthTest = flat;
    u.uMid.value.setHex(mid);
    u.uHot.value.setHex(hot);
    u.uTime.value = time;
    u.uFade.value = fade;
    u.uFill.value = fill;
    u.uFoe.value = foe ? 1 : 0;
    u.uSize.value = size * (1.35 - .35 * Math.min(1, fade));
    u.uFlat.value = flat ? 1 : 0;
    u.uKind.value = kind;
    u.uMark.value = emblem;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
  }
}
