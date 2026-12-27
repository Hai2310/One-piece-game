import * as THREE from 'three';
import { calmLight } from './calmLight';

/**
 * Ultimate-only GPU layers that complement the shared `ImpactParticles` field:
 *  - ground decals (additive): magic-circle glyphs, ground shock rings, glowing
 *    cracks, light pools, claw / slash scars, ripples;
 *  - scorch decals (alpha): burn marks, dark fractures, frost residue, voids;
 *  - cards (additive): flares, god-ray bursts, light pillars, air rings,
 *    crescent / cross / claw slashes, vortex columns, hearts, comic star bursts
 *    and camera-facing axial beams.
 *
 * Every instance is animated in the vertex shader from its spawn parameters
 * (16 floats). Fixed ring buffers, one draw call per layer, no per-frame
 * allocation, nothing touches the DOM (safe to construct under node).
 */
export const Decal = { Shock: 0, Glyph: 1, Cracks: 2, Glow: 3, Claw: 4, Scar: 5, Ripple: 6 } as const;
export const Glyph = { Runes: 0, Rose: 1, Fracture: 2, Snow: 3, Sun: 4, Spiral: 5, Claw: 6, Heart: 7, Room: 8 } as const;
export const Scorch = { Burn: 0, Cracks: 1, Frost: 2, Void: 3 } as const;
export const Card = {
  Flare: 0, Rays: 1, Pillar: 2, AirRing: 3, Crescent: 4, Cross: 5, Claw: 6,
  Vortex: 7, Heart: 8, Comic: 9, Beam: 10,
} as const;

const STRIDE = 16;
const _c = new THREE.Color();

const COMMON = /* glsl */ `
  uniform float uTime;
  uniform float uGen;
  attribute vec4 iA; // position xyz, birth
  attribute vec4 iB; // size0, size1, life, rot (decal) / aspect (card)
  attribute vec4 iC; // linear rgb, intensity (or opacity)
  attribute vec4 iD; // kind, style|yaw, spin|pitch, seed
  varying vec2 vP;
  varying float vT;
  varying float vAge;
  varying vec3 vCol;
  varying float vI;
  varying vec4 vInfo;
  // 0 for small layers, 1 for the widest: those keep their bright lines but lose the fill that would hide the fight.
  varying float vWide;
`;

/**
 * End of both light shaders. Every layer covers part of what lies below it, the wide ones most of it, so on pale stone,
 * sand or snow they show their own colour instead of adding up to white. `cover`: the share a small layer covers at
 * least; more on the ground, where nobody can disappear behind it. `uLdr`: straight to the screen.
 */
const paint = (cover: string) => /* glsl */ `
    float al = min(alpha, 1.0);
    // The hottest core still carries a good part of the colour around it.
    vec3 core = mix(vec3(1.0), vCol / max(0.08, max(vCol.r, max(vCol.g, vCol.b))), 0.6);
    gl_FragColor = vec4(vCol * vI + core * (hot * (1.0 - 0.6 * vWide)), 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(mix(gl_FragColor.rgb, min(gl_FragColor.rgb, vec3(1.0)), uLdr) * al, al * max(0.9 * vWide, ${cover}));
`;

const DECAL_VERT = COMMON + /* glsl */ `
  void main() {
    float age = uTime - iA.w;
    float t = age / max(iB.z, 0.001);
    vT = t; vAge = age; vCol = iC.rgb; vI = iC.a; vInfo = iD;
    vWide = smoothstep(2.5, 10.0, max(iB.x, iB.y));
    vec2 c = position.xy * 2.0;
    vP = c;
    if (age < 0.0 || t >= 1.0 || iD.w < uGen) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float shock = iD.x < 0.5 ? 1.0 : 0.0;
    float grow = shock > 0.5 ? 1.0 - pow(1.0 - t, 3.0) : smoothstep(0.0, 0.16, t);
    float pad = 1.0 + 0.25 * shock;
    float R = mix(iB.x, iB.y, grow) * pad;
    vP = c * pad;
    float ang = iB.w + iD.z * age;
    float cs = cos(ang), sn = sin(ang);
    vec2 q = c * R;
    vec3 wp = iA.xyz + vec3(cs * q.x - sn * q.y, 0.0, sn * q.x + cs * q.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const NOISE = /* glsl */ `
  float hsh(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float vn(float x) { float i = floor(x); float f = fract(x); return mix(hsh(i), hsh(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  float lineAA(float d, float w) { float aa = fwidth(d) + 0.002; return 1.0 - smoothstep(w, w + aa, abs(d)); }
  float dot2(vec2 v) { return dot(v, v); }
  float sdHeart(vec2 p) {
    p.x = abs(p.x);
    if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - 0.35355;
    return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
  }
  float crackField(float r, float a, float n, float seed, float t) {
    float j = (vn(r * 6.0 + seed * 13.0) - 0.5) * 0.6 + (vn(r * 19.0 + seed * 5.0) - 0.5) * 0.2;
    float sa = a * n / 6.2831853 + j + seed * 3.0;
    float id = floor(sa);
    float len = 0.55 + 0.45 * hsh(id + seed * 11.0);
    float d = (fract(sa) - 0.5) * 6.2831853 / n * r;
    float w = 0.026 * (1.0 - r / max(len, 0.01)) + 0.005;
    return lineAA(d, w) * step(r, smoothstep(0.0, 0.2, t) * len) * step(0.035, r);
  }
`;

const DECAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLdr;
  varying vec2 vP;
  varying float vT;
  varying float vAge;
  varying vec3 vCol;
  varying float vI;
  varying vec4 vInfo;
  varying float vWide;
  ${NOISE}
  float glyphMotif(vec2 p, float r, float a, float style, float seed) {
    float m = 0.0;
    if (style < 0.5) {
      float s3 = 2.0943951;
      float f1 = mod(a + s3 * 0.5, s3) - s3 * 0.5;
      float f2 = mod(a, s3) - s3 * 0.5;
      float f3 = mod(a + 0.5235988, 1.0471976) - 0.5235988;
      m = max(lineAA(r * cos(f1) - 0.42, 0.007), lineAA(r * cos(f2) - 0.42, 0.007));
      m = max(m, lineAA(r * cos(f3) - 0.7275, 0.006) * 0.8);
    } else if (style < 1.5) {
      m = max(lineAA(r - 0.82 * abs(cos(a * 3.0)), 0.011), lineAA(r - 0.56 * abs(cos(a * 3.0 + 0.5236)), 0.009) * 0.8);
    } else if (style < 2.5) {
      float j = (vn(r * 8.0 + seed * 9.0) - 0.5) * 0.35;
      float sa = (a + j) * 9.0 / 6.2831853 + seed;
      m = lineAA((fract(sa) - 0.5) * 0.6981317 * r, 0.006 + 0.01 * (1.0 - r)) * step(0.1, r);
    } else if (style < 3.5) {
      float f = mod(a + 0.5235988, 1.0471976) - 0.5235988;
      vec2 q = r * vec2(cos(f), abs(sin(f)));
      m = lineAA(q.y, 0.01);
      for (int i = 0; i < 2; i++) {
        float xn = 0.34 + 0.24 * float(i);
        float inb = step(xn, q.x) * step(q.x, xn + 0.15);
        m = max(m, lineAA((q.x - xn) * 0.866 - q.y * 0.5, 0.008) * inb);
      }
      m = max(m, lineAA(r * cos(f) - 0.5, 0.006) * 0.7);
    } else if (style < 4.5) {
      float tri = abs(fract(a * 16.0 / 6.2831853) - 0.5) * 2.0;
      m = lineAA(r - mix(0.86, 0.52, tri), 0.01) * step(0.45, r);
      m = max(m, lineAA(r - 0.46, 0.008));
    } else if (style < 5.5) {
      float sp = fract(a * 3.0 / 6.2831853 + r * 1.4);
      m = lineAA((sp - 0.5) * r * 1.6, 0.018) * step(0.15, r);
    } else if (style < 6.5) {
      vec2 q = vec2(p.x * 0.7071 + p.y * 0.7071, -p.x * 0.7071 + p.y * 0.7071);
      for (int i = 0; i < 3; i++) {
        float fi = float(i) - 1.0;
        float taper = max(0.0, 1.0 - q.x * q.x * 1.6);
        m = max(m, lineAA(q.y - fi * 0.24 - 0.16 * (1.0 - q.x * q.x), 0.03 * taper) * step(abs(q.x), 0.8));
      }
    } else if (style < 7.5) {
      vec2 q = vec2(p.x, p.y + 0.62) * vec2(0.62, 0.62);
      m = max(lineAA(sdHeart(q), 0.01), lineAA(sdHeart(q * 1.5 + vec2(0.0, -0.18)), 0.012) * 0.7);
    } else {
      float gx = abs(fract(p.x * 3.0) - 0.5), gy = abs(fract(p.y * 3.0) - 0.5);
      m = max(lineAA((0.5 - gx) / 3.0, 0.003), lineAA((0.5 - gy) / 3.0, 0.003)) * 0.5;
      m = max(m, max(lineAA(p.x, 0.006), lineAA(p.y, 0.006)));
    }
    return m;
  }
  void main() {
    float t = vT;
    if (t >= 1.0) discard;
    vec2 p = vP;
    float r = length(p);
    float a = atan(p.y, p.x);
    float kind = vInfo.x, style = vInfo.y, seed = vInfo.w;
    float alpha = 0.0, hot = 0.0;
    if (kind < 0.5) {
      float w = mix(0.15, 0.035, t);
      float d = r - 1.0;
      float band = exp(-d * d / (w * w));
      float trail = d < 0.0 ? (1.0 - smoothstep(0.0, 0.55, -d)) * 0.35 * (1.0 - 0.8 * vWide) : 0.0;
      alpha = (band + trail) * (1.0 - t * t);
      hot = exp(-d * d / (w * w * 0.12)) * (1.0 - t) * 0.9;
    } else if (kind < 1.5) {
      if (r > 1.0) discard;
      float g = max(lineAA(r - 0.97, 0.013), lineAA(r - 0.885, 0.008) * 0.85);
      g = max(g, lineAA(r - 0.34, 0.007) * 0.7);
      float ab = a + 2.0 * vInfo.z * vAge;
      float u = (ab / 6.2831853 + 0.5) * 40.0;
      float fx = fract(u), fy = (r - 0.9) / 0.06;
      float h = hsh(floor(u) + seed * 37.0);
      float rune = h < 0.3 ? step(abs(fx - 0.5), 0.1) * step(0.15, fy) * step(fy, 0.85)
        : h < 0.6 ? step(abs(fy - 0.5), 0.12) * step(abs(fx - 0.5), 0.32)
        : h < 0.8 ? step(length(vec2(fx - 0.5, (fy - 0.5) * 0.6)), 0.18)
        : max(step(abs(fx - 0.25), 0.07) * step(0.2, fy), step(abs(fx - 0.72), 0.07) * step(fy, 0.8));
      g = max(g, rune * step(0.0, fy) * step(fy, 1.0));
      g = max(g, glyphMotif(p, r, a, style, seed) * step(r, 0.88));
      float env = smoothstep(0.0, 0.1, t) * (0.5 + 0.5 * t) * (1.0 - smoothstep(0.92, 1.0, t));
      float hl = pow(max(0.0, cos(a - vAge * 3.2)), 6.0);
      float fill = ((1.0 - r) * 0.07 + exp(-r * r * 5.0) * 0.12 * t) * (1.0 - 0.5 * vWide);
      alpha = (g * (0.72 + 0.28 * hl) + fill) * env;
      hot = g * (0.2 + 0.8 * hl) * env * (0.3 + 0.7 * t) * 0.85;
    } else if (kind < 2.5) {
      float crack = crackField(r, a, 7.0 + style * 3.0, seed, t);
      float ring = lineAA(r - 0.4 - 0.07 * vn(a * 4.0 + seed), 0.009) * step(hsh(floor(a * 2.0 + seed * 3.0)), 0.6) * smoothstep(0.08, 0.2, t);
      float env = 1.0 - smoothstep(0.4, 1.0, t);
      alpha = (crack + ring * 0.6) * env + exp(-r * r * 5.0) * 0.35 * (1.0 - t) * (1.0 - 0.7 * vWide);
      hot = crack * (1.0 - smoothstep(0.0, 0.6, t)) * 0.9;
    } else if (kind < 3.5) {
      alpha = exp(-r * r * 2.8) * smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.5) * (1.0 - 0.6 * vWide);
    } else if (kind < 4.5) {
      float m = 0.0;
      float sweep = mix(-1.1, 1.1, smoothstep(0.0, 0.14, t));
      for (int i = 0; i < 3; i++) {
        float fi = float(i) - 1.0;
        float taper = max(0.0, 1.0 - p.x * p.x);
        float d = p.y - fi * 0.3 - 0.2 * p.x * p.x;
        m = max(m, lineAA(d, 0.055 * taper + 0.002) * step(p.x, sweep + fi * 0.08));
      }
      m *= step(abs(p.x), 1.0);
      float env = 1.0 - smoothstep(0.45, 1.0, t);
      alpha = m * env;
      hot = m * (1.0 - smoothstep(0.0, 0.5, t));
    } else if (kind < 5.5) {
      float m = 0.0;
      float sweep = mix(-1.1, 1.1, smoothstep(0.0, 0.12, t));
      vec2 q = p;
      float taper = max(0.0, 1.0 - abs(q.x));
      m = lineAA(q.y, 0.05 * taper + 0.002) * step(q.x, sweep);
      if (style > 0.5) {
        vec2 q2 = vec2(p.y, -p.x);
        float taper2 = max(0.0, 1.0 - abs(q2.x));
        m = max(m, lineAA(q2.y, 0.05 * taper2 + 0.002) * step(q2.x, sweep - 0.25));
      }
      float env = 1.0 - smoothstep(0.4, 1.0, t);
      alpha = m * env;
      hot = m * (1.0 - smoothstep(0.0, 0.45, t));
    } else {
      float dir = style < 0.5 ? 1.0 : -1.0;
      float w = fract(r * 3.5 - vAge * 2.4 * dir);
      float band = exp(-pow((w - 0.5) * 6.0, 2.0));
      alpha = band * (1.0 - smoothstep(0.6, 1.0, r)) * smoothstep(0.0, 0.1, t) * (1.0 - t);
      hot = band * band * 0.4 * (1.0 - t);
    }
    if (alpha < 0.003) discard;
    ${paint('0.62')}
  }
`;

const SCORCH_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vP;
  varying float vT;
  varying float vAge;
  varying vec3 vCol;
  varying float vI;
  varying vec4 vInfo;
  varying float vWide;
  ${NOISE}
  void main() {
    float t = vT;
    if (t >= 1.0) discard;
    vec2 p = vP;
    float r = length(p);
    float a = atan(p.y, p.x);
    float kind = vInfo.x, seed = vInfo.w;
    float n = vn(a * 5.0 + seed * 7.0) * 0.6 + vn(a * 13.0 + seed * 3.0) * 0.4;
    float edge = 0.6 + 0.32 * n;
    float disc = 1.0 - smoothstep(edge - 0.28, edge, r);
    float speck = vn(p.x * 9.0 + seed * 4.0) * vn(p.y * 9.0 - seed * 2.0);
    float alpha;
    if (kind < 0.5) alpha = disc * (0.5 + 0.35 * speck);
    else if (kind < 1.5) alpha = max(crackField(r, a, 9.0, seed, 1.0) * 0.85, disc * 0.22);
    else if (kind < 2.5) alpha = disc * (0.22 + 0.5 * speck);
    else alpha = (1.0 - smoothstep(0.48, 0.7, r + (n - 0.5) * 0.12)) * 0.92;
    alpha *= smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.55, 1.0, t));
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vCol, min(1.0, alpha * vI));
    #include <colorspace_fragment>
  }
`;

const CARD_VERT = COMMON + /* glsl */ `
  void main() {
    float age = uTime - iA.w;
    float t = age / max(iB.z, 0.001);
    vT = t; vAge = age; vCol = iC.rgb; vI = iC.a; vInfo = iD;
    vWide = smoothstep(2.5, 10.0, max(iB.x, iB.y));
    vec2 c = position.xy * 2.0;
    vP = c;
    if (age < 0.0 || t >= 1.0 || iD.w < uGen) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float kind = iD.x;
    bool steady = (kind > 1.5 && kind < 2.5) || (kind > 6.5 && kind < 7.5) || kind > 9.5;
    float S = mix(iB.x, iB.y, steady ? smoothstep(0.0, 0.14, t) : 1.0 - pow(1.0 - t, 2.2));
    float aspect = iB.w;
    vec3 wp = (modelMatrix * vec4(iA.xyz, 1.0)).xyz;
    if (kind < 1.5 || (kind > 7.5 && kind < 9.5)) {
      vec4 mv = viewMatrix * vec4(wp, 1.0);
      float ang = iD.w * 6.2831853 + (kind > 0.5 && kind < 1.5 ? age * 0.5 : 0.0);
      float cs = cos(ang), sn = sin(ang);
      vec2 q = c * vec2(S, S * aspect);
      // Lift toward the camera so the floor or the hero do not slice the card.
      float dist = max(length(mv.xyz), 0.001);
      mv.xyz *= (dist - min(S * 0.4, dist * 0.35)) / dist;
      mv.xy += vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
      gl_Position = projectionMatrix * mv;
    } else if (steady && kind < 9.5) {
      vec3 toCam = cameraPosition - wp;
      vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(1e-4, 0.0, 0.0));
      vec3 w = wp + right * c.x * S + vec3(0.0, (c.y * 0.5 + 0.5) * S * aspect, 0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    } else if (kind > 9.5) {
      float yaw = iD.y, pitch = iD.z;
      vec3 dir = vec3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
      vec3 mid = wp + dir * (c.y * 0.5 + 0.5) * S * aspect;
      vec3 side = normalize(cross(dir, normalize(cameraPosition - mid)) + vec3(1e-4));
      gl_Position = projectionMatrix * viewMatrix * vec4(mid + side * c.x * S, 1.0);
    } else {
      float yaw = iD.y, pitch = iD.z;
      vec3 R = vec3(cos(yaw), 0.0, -sin(yaw));
      vec3 N0 = vec3(sin(yaw), 0.0, cos(yaw));
      vec3 U = vec3(0.0, cos(pitch), 0.0) + N0 * sin(pitch);
      gl_Position = projectionMatrix * viewMatrix * vec4(wp + R * c.x * S + U * c.y * S * aspect, 1.0);
    }
  }
`;

const CARD_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uLdr;
  varying vec2 vP;
  varying float vT;
  varying float vAge;
  varying vec3 vCol;
  varying float vI;
  varying vec4 vInfo;
  varying float vWide;
  ${NOISE}
  float crescent(vec2 p, float t) {
    float d1 = length(p - vec2(0.0, -0.7)) - 1.55;
    float d2 = length(p - vec2(0.0, -16.0)) - 16.53;
    float cres = max(d1, -d2);
    float sx = mix(-1.15, 1.15, smoothstep(0.0, 0.2, t));
    float tx = mix(-1.45, 1.15, smoothstep(0.32, 1.0, t));
    float rev = (1.0 - smoothstep(sx - 0.22, sx, p.x)) * smoothstep(tx - 0.3, tx, p.x);
    float fill = 1.0 - smoothstep(-0.005, 0.02, cres);
    // Wide blades are drawn by their edge: a thin bright line with a see-through body behind it.
    float edge = exp(-abs(d1) * 26.0) * fill;
    return (fill * mix(0.85, 0.13, vWide) + edge * 0.75 * vWide + exp(-max(cres, 0.0) * 14.0) * 0.45 * (1.0 - 0.75 * vWide)) * rev;
  }
  float slashLine(vec2 q, float t, float t0) {
    float head = mix(-1.05, 1.05, clamp((t - t0) / 0.13, 0.0, 1.0));
    float tail = mix(-1.3, 1.05, smoothstep(0.35 + t0, 1.0, t));
    float taper = max(0.0, 1.0 - abs(q.x));
    float w = 0.055 * taper + 0.001;
    float d = abs(q.y);
    float body = 1.0 - smoothstep(w * 0.45, w + fwidth(d), d);
    float glow = exp(-d / w * 0.9) * taper * 0.55;
    return (body + glow) * step(q.x, head) * step(tail, q.x) * step(abs(q.x), 1.0);
  }
  void main() {
    float t = vT;
    if (t >= 1.0) discard;
    vec2 p = vP;
    float r = length(p);
    float a = atan(p.y, p.x);
    float kind = vInfo.x, seed = vInfo.w;
    float alpha = 0.0, hot = 0.0;
    if (kind < 0.5) {
      vec2 q = abs(p);
      // The heart of a wide flare stays as small as that of a middling one, its arms as thin.
      float slim = 1.0 + 2.6 * vWide;
      float core = exp(-r * r * 10.0 * slim * slim);
      float star = exp(-q.x * 16.0 * slim) * exp(-q.y * 2.2) + exp(-q.y * 16.0 * slim) * exp(-q.x * 2.2);
      float streak = exp(-q.y * 55.0) * exp(-q.x * 0.9) * 0.75;
      float halo = exp(-pow((r - 0.58) * 8.0, 2.0)) * 0.22 * (1.0 - 0.75 * vWide);
      float env = (1.0 - t) * (1.0 - t) * (1.0 - smoothstep(0.7, 1.0, max(q.x, q.y)));
      alpha = (core + star * 0.85 + streak + halo) * env;
      hot = core * env * 1.3;
    } else if (kind < 1.5) {
      float n1 = pow(abs(sin(a * 9.0 + seed * 7.0)), 24.0) * (0.5 + 0.5 * vn(a * 12.0 + seed * 20.0));
      float n2 = pow(abs(sin(a * 5.0 - seed * 3.0)), 40.0);
      float fall = (1.0 - smoothstep(0.1, 1.0, r)) * step(r, 0.3 + t * 2.2);
      float env = smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.25, 1.0, t));
      alpha = (max(n1, n2) * fall * (0.6 + 0.4 * (1.0 - r)) * (1.0 - 0.6 * vWide) + exp(-r * r * 16.0 * (1.0 + 8.0 * vWide)) * 0.6) * env;
      hot = exp(-r * r * 36.0) * env;
    } else if (kind < 2.5) {
      float y = p.y * 0.5 + 0.5;
      float core = exp(-p.x * p.x * 45.0);
      float flow = 0.62 + 0.38 * sin(y * 16.0 - vAge * 20.0 + seed * 9.0 + p.x * 3.0);
      float vert = smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(0.5, 1.0, y));
      float env = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t));
      alpha = (exp(-p.x * p.x * 5.0) * flow * 0.7 + core) * vert * env;
      hot = core * vert * env * 0.9;
    } else if (kind < 3.5) {
      float w = mix(0.1, 0.025, t);
      float d = r - 0.88;
      alpha = exp(-d * d / (w * w)) * (1.0 - t) * (0.8 + 0.2 * sin(a * 7.0 + seed * 9.0));
      hot = exp(-d * d / (w * w * 0.15)) * (1.0 - t) * 0.8;
    } else if (kind < 4.5) {
      alpha = crescent(p, t);
      float d1 = length(p - vec2(0.0, -0.7)) - 1.55;
      hot = exp(-abs(d1) * 40.0) * alpha * 1.3;
    } else if (kind < 5.5) {
      vec2 q1 = vec2(p.x + p.y, p.y - p.x) * 0.7071;
      vec2 q2 = vec2(p.x - p.y, p.y + p.x) * 0.7071;
      alpha = max(slashLine(q1, t, 0.0), slashLine(q2, t, 0.1));
      hot = alpha * alpha * 0.9;
    } else if (kind < 6.5) {
      for (int i = 0; i < 3; i++) {
        float fi = float(i) - 1.0;
        vec2 q = vec2(p.x, p.y - fi * 0.32 - 0.22 * (1.0 - p.x * p.x));
        alpha = max(alpha, slashLine(q, t, 0.04 * (fi + 1.0)));
      }
      hot = alpha * alpha * 0.9;
    } else if (kind < 7.5) {
      float y = p.y * 0.5 + 0.5;
      float wd = mix(0.35, 1.0, y);
      float xn = p.x / wd;
      float inside = 1.0 - smoothstep(0.75, 1.0, abs(xn));
      float bands = pow(0.5 + 0.5 * sin(xn * 2.6 + y * 18.0 - vAge * 16.0 + seed * 7.0), 3.0);
      float rim = exp(-pow((abs(xn) - 0.82) * 6.0, 2.0));
      float vert = smoothstep(0.0, 0.06, y) * (1.0 - smoothstep(0.7, 1.0, y));
      float env = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.6, 1.0, t));
      alpha = (bands * 0.6 + rim * 0.5) * inside * vert * env;
      hot = rim * bands * vert * env * 0.5;
    } else if (kind < 8.5) {
      float d = sdHeart(vec2(p.x, p.y + 0.92) * 0.6);
      float env = (1.0 - smoothstep(0.4, 1.0, t)) * smoothstep(0.0, 0.05, t);
      alpha = ((1.0 - smoothstep(-0.01, 0.02, d)) * 0.7 + exp(-max(d, 0.0) * 22.0) * 0.5) * env;
      hot = clamp(-d * 5.0, 0.0, 1.0) * 0.6 * env + exp(-abs(d) * 50.0) * env;
    } else if (kind < 9.5) {
      float u = (a + seed * 6.2831853) * 12.0 / 6.2831853;
      float spike = mix(1.0, 0.55, abs(fract(u) - 0.5) * 2.0) * (0.84 + 0.16 * hsh(floor(u) + seed * 9.0));
      float d = r - spike * 0.92;
      float env = t < 0.08 ? 1.0 : 1.0 - smoothstep(0.3, 1.0, t);
      float fill = 1.0 - smoothstep(-0.01, 0.02, d);
      alpha = (fill * mix(0.75, 0.2, vWide) + exp(-abs(d) * 30.0) * 0.6) * env;
      hot = ((1.0 - smoothstep(0.0, 0.5, r)) * fill * (1.0 - vWide) + exp(-abs(d) * 30.0) * 0.5) * env;
    } else {
      float y = p.y;
      float reveal = step(y, mix(-1.0, 1.0, smoothstep(0.0, 0.16, t)));
      float ends = smoothstep(-1.0, -0.8, y) * (1.0 - smoothstep(0.82, 1.0, y));
      float core = exp(-p.x * p.x * 40.0);
      float pulse = 0.75 + 0.25 * sin(y * 12.0 - vAge * 30.0 + seed * 5.0);
      float env = 1.0 - smoothstep(0.35, 1.0, t);
      alpha = (exp(-p.x * p.x * 5.0) * 0.6 * pulse + core) * ends * reveal * env;
      hot = core * ends * reveal * env;
    }
    if (alpha < 0.003) discard;
    ${paint('0.3')}
  }
`;

class Field {
  readonly geo = new THREE.InstancedBufferGeometry();
  readonly arr: Float32Array;
  readonly buf: THREE.InstancedInterleavedBuffer;
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private cursor = 0;
  private lo = Number.POSITIVE_INFINITY;
  private hi = -1;
  private high = 0;
  aliveUntil = 0;
  constructor(readonly cap: number, vert: string, frag: string, blending: THREE.Blending,
    renderOrder: number, uniforms: Record<string, THREE.IUniform>, ground: boolean) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(
      [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.arr = new Float32Array(cap * STRIDE);
    this.buf = new THREE.InstancedInterleavedBuffer(this.arr, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    const names = ['iA', 'iB', 'iC', 'iD'];
    for (let i = 0; i < 4; i++) {
      this.geo.setAttribute(names[i], new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4));
    }
    this.geo.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
      depthTest: true, blending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false,
      polygonOffset: ground, polygonOffsetFactor: ground ? -2 : 0, polygonOffsetUnits: ground ? -4 : 0,
    });
    material.forceSinglePass = true;
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    this.mesh.onBeforeRender = (renderer) => { uniforms.uLdr.value = renderer.getRenderTarget() ? 0 : 1; };
  }
  /** Reserves the next ring slot and returns its float offset. */
  slot(birth: number, life: number): number {
    const i = this.cursor;
    this.cursor = (i + 1) % this.cap;
    if (i < this.lo) this.lo = i;
    if (i > this.hi) this.hi = i;
    if (i + 1 > this.high) this.high = i + 1;
    this.aliveUntil = Math.max(this.aliveUntil, birth + life);
    return i * STRIDE;
  }
  flush(now: number): void {
    if (this.hi >= this.lo) {
      this.buf.clearUpdateRanges();
      this.buf.addUpdateRange(this.lo * STRIDE, (this.hi - this.lo + 1) * STRIDE);
      this.buf.needsUpdate = true;
      this.geo.instanceCount = this.high;
      this.lo = Number.POSITIVE_INFINITY;
      this.hi = -1;
    }
    this.mesh.visible = now < this.aliveUntil;
  }
  reset(): void {
    this.aliveUntil = 0;
    this.mesh.visible = false;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mesh.material.dispose();
  }
}

export class UltLayers {
  readonly group = new THREE.Group();
  private readonly uniforms = { uTime: { value: 0 }, uGen: { value: 0 }, uLdr: { value: 1 } };
  private readonly decals: Field;
  private readonly scorches: Field;
  private readonly cards: Field;
  /** Mirrors `VFXManager.reducedStrikeFx`. */
  low = false;
  private now = 0;
  private gen = 0;
  constructor() {
    this.group.name = 'UltLayers';
    this.scorches = new Field(48, DECAL_VERT, SCORCH_FRAG, THREE.NormalBlending, 2, this.uniforms, true);
    this.decals = new Field(160, DECAL_VERT, DECAL_FRAG, THREE.CustomBlending, 3, this.uniforms, true);
    this.cards = new Field(192, CARD_VERT, CARD_FRAG, THREE.CustomBlending, 8, this.uniforms, false);
    this.group.add(this.scorches.mesh, this.decals.mesh, this.cards.mesh);
  }
  get time(): number { return this.now; }

  private put(f: Field, x: number, y: number, z: number, delay: number, s0: number, s1: number,
    life: number, rot: number, hex: number, intensity: number, kind: number, a: number, b: number) {
    const birth = this.now + Math.max(0, delay);
    const o = f.slot(birth, life);
    const v = f.arr;
    _c.setHex(hex);
    if (f !== this.scorches) intensity *= calmLight(_c, Math.max(s0, s1));
    v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + 3] = birth;
    v[o + 4] = s0; v[o + 5] = s1; v[o + 6] = life; v[o + 7] = rot;
    v[o + 8] = _c.r; v[o + 9] = _c.g; v[o + 10] = _c.b; v[o + 11] = intensity;
    v[o + 12] = kind; v[o + 13] = a; v[o + 14] = b; v[o + 15] = this.gen + Math.random() * 0.999;
  }
  /** Ground decal; radii in metres, `spin` in rad/s. */
  decal(kind: number, x: number, y: number, z: number, r0: number, r1: number, life: number,
    hex: number, intensity = 1, style = 0, spin = 0, rot = Math.random() * 6.283, delay = 0): void {
    this.put(this.decals, x, y + 0.07, z, delay, r0, r1, life, rot, hex, intensity, kind, style, spin);
  }
  /** Alpha-blended ground mark (burn, fracture, frost, void). */
  scorch(kind: number, x: number, y: number, z: number, radius: number, life: number,
    hex: number, opacity = 0.8, rot = Math.random() * 6.283, delay = 0): void {
    this.put(this.scorches, x, y + 0.05, z, delay, radius * 0.82, radius, life, rot, hex, opacity, kind, 0, 0);
  }
  /**
   * Card. Camera-facing kinds take `size` as half width; pillars/vortex/beams as half width
   * with `aspect` = full length / half width; oriented kinds face `yaw`, tilted by `pitch`.
   */
  card(kind: number, x: number, y: number, z: number, s0: number, s1: number, life: number,
    hex: number, intensity = 1, aspect = 1, yaw = 0, pitch = 0, delay = 0): void {
    this.put(this.cards, x, y, z, delay, s0, s1, life, aspect, hex, intensity, kind, yaw, pitch);
  }
  update(dt: number): void {
    this.now += Math.max(0, Math.min(0.1, dt));
    this.uniforms.uTime.value = this.now;
    this.scorches.flush(this.now);
    this.decals.flush(this.now);
    this.cards.flush(this.now);
  }
  /** Kills everything alive (match restart) while keeping the GPU programs warm. */
  reset(): void {
    // Instances carry their generation in the seed; older generations stop drawing.
    this.uniforms.uGen.value = ++this.gen;
    this.scorches.reset();
    this.decals.reset();
    this.cards.reset();
  }
  dispose(): void {
    this.scorches.dispose();
    this.decals.dispose();
    this.cards.dispose();
    this.group.clear();
  }
}
