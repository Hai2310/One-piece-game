import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/** What a move leaves on the floor. */
export const Mark = {
  /** Charred ground with embers in its cracks. */ Burn: 0,
  /** Melted rock under a dark crust that slowly closes. */ Lava: 1,
  /** A sheet of ice that shoots outward in needles. */ Ice: 2,
  /** Deep cracks with light in them. */ Rift: 3,
  /** The brushed ring of a shock wave. */ Wave: 4,
  /** A splash with a ring of foam. */ Pool: 5,
  /** A turning black hole with a burning rim. */ Void: 6,
  /** Thin wedges flying apart, as drawn behind a heavy blow. */ Rays: 7,
  /** A rolling ring of dust. */ Dust: 8,
  /** A long cut. */ Scar: 9,
  /** Coloured light on the floor. */ Glow: 10,
  /** A spider's web. */ Web: 11,
  /** A spiral that draws everything in. */ Pull: 12,
} as const;
export type MarkKind = (typeof Mark)[keyof typeof Mark];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // place, birth
  attribute vec4 iB; // radius at birth and at the end, life, turn
  attribute vec4 iC; // mark, ramp, generation + seed, strength
  attribute vec4 iD; // length / width, share of its life at which it starts to go, turning speed, –
  varying vec2 vP;
  varying vec4 vF; // t, seed, mark, ramp
  varying vec4 vG; // age, strength, goes from, radius now
  void main() {
    float age = uTime - iA.w, t = age / max(iB.z, 0.001);
    if (age < 0.0 || t >= 1.0 || iC.z < uGen) { gl_Position = GONE; return; }
    vec2 c = position.xy * 2.0 - 1.0;
    float R = mix(iB.x, iB.y, easeOut(t, 3.2)), a = iB.w + iD.z * age, cs = cos(a), sn = sin(a);
    vec2 q = vec2(c.x, c.y * max(iD.x, 0.01)) * R;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(iA.xyz + vec3(cs * q.x + sn * q.y, 0.0, cs * q.y - sn * q.x), 1.0);
    vP = c;
    vF = vec4(t, fract(iC.z), iC.x, iC.y);
    vG = vec4(age, iC.w, iD.y, R);
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec2 vP;
  varying vec4 vF;
  varying vec4 vG;
  void main() {
    vec2 p = vP;
    float t = vF.x, seed = vF.y, kind = vF.z, age = vG.x, r = length(p), ang = atan(p.y, p.x) / 6.2831853;
    float gone = smoothstep(vG.z, 1.0, t), a = 0.0, k = 0.5, cover = 1.0, gain = 1.0;
    if (r > 1.0 && kind != 9.0) discard;
    if (kind < 0.5) {
      vec4 n = nz(p * 0.34 + seed * 5.0), m = nz(p * 0.8 + seed);
      float body = 0.86 - r + (n.a - 0.5) * 0.55 - gone * 0.7;
      a = edge(body) * 0.7;
      float vein = 1.0 - smoothstep(0.03, 0.12 * (1.0 - t), m.b), hem = 1.0 - smoothstep(0.0, 0.05, body);
      float heat = max(vein * (1.0 - smoothstep(0.1, 0.75, t)), hem * (1.0 - smoothstep(0.0, 0.5, t)));
      k = 0.04 + (n.r - 0.4) * 0.1 + heat * 0.75;
      // Soot where it no longer glows: a dark colour of fire alone looks like blood.
      gain = mix(0.035, 1.0, smoothstep(0.02, 0.32, heat));
    } else if (kind < 1.5) {
      vec4 n = nz(p * 0.4 + seed * 5.0 + vec2(age * 0.012, 0.0)), m = nz(p * 0.85 + seed * 2.0 + (n.rg - 0.5) * 0.12);
      float body = 0.88 - r + (n.a - 0.5) * 0.42 - gone * 0.8, cool = smoothstep(vG.z > 0.8 ? 0.6 : 0.05, vG.z > 0.8 ? 1.0 : 0.9, t);
      a = edge(body);
      float melt = 1.0 - smoothstep(0.02, mix(0.62, 0.1, cool), m.b + (n.r - 0.5) * 0.3 + r * 0.25);
      k = max(cel(clamp(0.1 + melt * 0.8 * (1.0 - 0.35 * cool), 0.0, 1.0), 5.0), (1.0 - smoothstep(0.0, 0.05, body)) * 0.55 * (1.0 - cool));
      gain = 1.05;
    } else if (kind < 2.5) {
      vec4 n = nz(p * 0.36 + seed * 5.0), m = nz(p * 0.72 + seed * 3.0);
      float needle = nz(vec2(r * 0.07 + seed, ang * 2.0)).g, front = mix(0.25, 1.0, easeIn(t));
      float body = front * (0.72 + 0.34 * needle) - r - gone * 0.6 * (0.4 + n.r);
      a = edge(body) * mix(0.62, 0.95, smoothstep(0.35, 0.9, r + (m.r - 0.5) * 0.3));
      float crack = 1.0 - smoothstep(0.015, 0.06, m.b), facet = floor(m.b * 3.0) / 3.0;
      k = cel(0.3 + facet * 0.28 + (n.r - 0.5) * 0.3 + r * 0.15, 5.0);
      k = max(k, max(crack * 0.9, 1.0 - smoothstep(0.0, 0.05, body)));
    } else if (kind < 3.5) {
      vec4 n = nz(p * 0.5 + seed * 5.0);
      float spoke = nz(vec2(r * 0.3 + seed * 3.0, seed)).r, ray = abs(fract(ang * 9.0 + (spoke - 0.5) * 0.9 + seed * 5.0) - 0.5) * 2.0;
      float open = smoothstep(0.0, 0.12, t) * 1.02, w = 0.34 * (1.0 - smoothstep(0.0, open, r)) + 0.02;
      float split = max((w * 1.1 - (1.0 - ray)) * 3.0 * r + 0.02 * (1.0 - r), (0.085 * (1.0 - r) + 0.012 - n.b * 0.5) * 2.2);
      split = min(split, open - r);
      a = edge(split) * (1.0 - gone);
      k = mix(0.02, 0.95, smoothstep(0.02, 0.11, split) * (1.0 - smoothstep(0.15, 0.85, t)));
    } else if (kind < 4.5) {
      float w = mix(0.42, 0.1, t), v = (r - (0.94 - w)) / w, f = nz(vec2(ang * 3.0 + seed, v * 0.34 + seed * 3.0)).g, n = nz(vec2(ang * 5.0 + seed, r * 0.8 - t)).a;
      float body = v * 0.95 + (f - 0.5) * 0.9 - 0.2 - t * 0.55;
      a = edge(body) * edge(0.94 - r + (n - 0.5) * 0.05) * step(0.0, v) * (1.0 - smoothstep(0.75, 1.0, t));
      k = cel(clamp(0.15 + v * 0.55 + (f - 0.5) * 0.4, 0.0, 1.0), 5.0) + 0.4 * smoothstep(0.85, 0.95, v) * (1.0 - t);
    } else if (kind < 5.5) {
      vec4 n = nz(p * 0.4 + seed * 4.0 + age * 0.03), c = nz(p * 0.75 + (n.rg - 0.5) * 0.25 - age * 0.05);
      float body = 0.84 - r + (n.a - 0.5) * 0.32 - gone * 0.8;
      a = edge(body) * 0.92;
      float hem = 1.0 - smoothstep(0.03, 0.1, body + (c.a - 0.5) * 0.05), net = 1.0 - smoothstep(0.04, 0.15, c.b);
      float ring = 1.0 - smoothstep(0.0, 0.035, abs(r - fract(age * 0.9 + seed) * 0.9));
      k = max(max(cel(0.2 + n.r * 0.3, 5.0) + net * 0.3, hem), ring * 0.8);
    } else if (kind < 6.5) {
      float turn = ang + age * 0.55 + 0.32 / (r + 0.22);
      vec4 s = nz(vec2(turn * 2.0, r * 0.5 + seed + age * 0.12));
      float body = 0.85 - r + (s.g - 0.5) * 0.34 - gone, rimLight = (1.0 - smoothstep(0.0, 0.34, body));
      a = edge(body);
      k = clamp(1.0 - rimLight * (0.55 + 0.6 * s.g) - 0.3 * smoothstep(0.66, 0.85, s.g) * smoothstep(0.15, 0.5, r), 0.0, 1.0);
    } else if (kind < 7.5) {
      float cell = ang * 34.0 + seed * 11.0, id = mod(floor(cell), 34.0), h = fract(sin(id * 12.9898 + floor(seed * 89.0)) * 43758.5453);
      float x = abs(fract(cell) - 0.5) * 2.0, inner = mix(0.2, 0.62, h) + t * 0.45, w = (r - inner) / max(1.0 - inner, 0.05);
      a = edge((0.2 + 0.5 * h) * w - x * 0.8) * step(inner, r) * (1.0 - smoothstep(0.5, 1.0, t)) * (1.0 - smoothstep(0.88, 1.0, r)) * step(0.3, h);
      k = 0.5 + 0.5 * h;
    } else if (kind < 8.5) {
      vec4 n = nz(vec2(ang * 5.0 + seed, r * 0.7 - age * 0.35)), m = nz(p * 0.55 + seed * 3.0);
      float w = mix(0.3, 0.2, t), body = w - abs(r - 0.76) + (n.r - 0.5) * 0.34 + (m.a - 0.5) * 0.16 - smoothstep(vG.z > 0.8 ? 0.75 : 0.25, 1.0, t) * 0.5;
      a = edge(body) * 0.92;
      k = cel(clamp(0.3 + (n.r - 0.5) * 0.7 + (r - 0.76) * -0.7 + (m.r - 0.5) * 0.3, 0.0, 1.0), 4.0) * mix(0.55, 1.0, smoothstep(0.0, 0.06, body));
    } else if (kind < 9.5) {
      float x = p.y, y = p.x, reach = smoothstep(0.0, 0.1, t) * 2.05 - 1.0, f = nz(vec2(x * 0.3 + seed, y * 0.25 + seed * 3.0)).a;
      float w = (1.0 - x * x) * (0.62 + 0.5 * (f - 0.5)) * (1.0 - gone), body = w - abs(y + (f - 0.5) * 0.16);
      a = edge(body) * step(x, reach);
      k = mix(0.0, 1.0, smoothstep(0.1, 0.55, body) * (1.0 - smoothstep(0.2, 0.9, t)));
    } else if (kind < 10.5) {
      a = exp(-r * r * 3.2) * smoothstep(0.0, 0.07, t) * (1.0 - gone) * (1.0 - smoothstep(0.8, 1.0, r));
      k = 0.5;
      cover = 0.16;
    } else if (kind < 11.5) {
      float n = 16.0, cell = fract(ang * n + 0.5) - 0.5, spoke = abs(cell) * 6.2831853 / n * r;
      float sag = r * (1.0 + 0.55 * cell * cell * 4.0 * 0.28), ring = abs(fract(sag * 6.0) - 0.5) / 6.0, reach = smoothstep(0.0, 0.2, t);
      float line = max(edge(0.007 - spoke), edge(0.0055 - ring) * step(0.1, r));
      a = line * step(r, reach) * (1.0 - gone);
      k = 0.6 + 0.4 * sin(r * 30.0 - age * 12.0);
    } else {
      float turn = ang * 3.0 + 0.9 / (r + 0.2) + age * 0.8;
      vec4 s = nz(vec2(turn * 0.5, r * 0.45 + age * 0.4 + seed));
      float body = s.g - 0.5 - gone * 0.6 - smoothstep(0.7, 1.0, r) * 0.5;
      a = smoothstep(0.0, 0.08, body) * smoothstep(0.0, 0.1, t);
      k = cel(clamp(0.25 + body * 1.9, 0.0, 1.0), 5.0);
      cover = 0.85;
    }
    paint(k, a * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), cover);
  }
`.replace('varying vec2 vP;', 'varying vec2 vP;\n  float easeIn(float t) { return 1.0 - pow(1.0 - clamp(t * 2.4, 0.0, 1.0), 3.0); }');

export const groundSpec = (cap: number): FieldSpec => ({ name: 'Anime marks', cap, order: 2, ...sheet(1, 1), vecs: 4, vert, frag, ground: true });
