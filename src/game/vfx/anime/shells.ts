import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/** Round walls that stand, roll outward or shoot along a line. */
export const Shell = {
  /** Fire climbing up, torn into tongues at the top. */ Flame: 0,
  /** Slanting streaks: whirlwinds and cyclones. */ Gale: 1,
  Water: 2,
  /** Upright streaks thrown outward along the ground by a blow. */ Skirt: 3,
  /** Clean light with a white heart. */ Light: 4,
  /** Only crackling lines. */ Volt: 5,
  /** A thin film, bright at its border: rooms, bubbles, shields. */ Film: 6,
  /** Rolling clouds. */ Smoke: 7,
  /** Hanging threads. */ Threads: 8,
  /** Cracks in the air itself, like broken glass. */ Glass: 9,
  /** A full churning ball: suns, black spheres, balls of water. */ Orb: 10,
} as const;
export type ShellKind = (typeof Shell)[keyof typeof Shell];

/** How wide it is at which height. */
export const Form = {
  /** Straight, `top` times as wide at its upper end. */ Column: 0,
  /** Swaying and widening like a tornado. */ Funnel: 1,
  Dome: 2, Ball: 3,
  /** Curling outward like a splash. */ Crown: 4,
  /** A breaking wave across yaw (pitch 0): radius = half its breadth, length = its height. */ Wave: 5,
} as const;
export type FormKind = (typeof Form)[keyof typeof Form];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // foot, birth
  attribute vec4 iB; // yaw, pitch, life, generation + seed
  attribute vec4 iC; // radius and length at birth and at the end: r0, r1, h0, h1
  attribute vec4 iD; // matter, ramp, twist, form
  attribute vec4 iE; // width of the top, strength, share of its life at which it starts to go, streaks around
  attribute vec4 iF; // velocity, how much of the near side is left out
  varying vec2 vU;
  varying vec4 vF; // t, seed, matter, ramp
  varying vec4 vG; // age, strength, goes from, streaks
  varying vec4 vH; // facing, twist, near side, length / girth
  varying vec3 vO;
  void main() {
    float age = uTime - iA.w, t = age / max(iB.z, 0.001);
    if (age < 0.0 || t >= 1.0 || iB.w < uGen) { gl_Position = GONE; return; }
    float u = position.x, v = position.y, form = iD.w, cp = cos(iB.y), th = u * 6.2831853;
    vec3 A = vec3(sin(iB.x) * cp, sin(iB.y), cos(iB.x) * cp), X = vec3(cos(iB.x), 0.0, -sin(iB.x)), Y = cross(A, X);
    float grow = easeOut(t, 3.0), R = mix(iC.x, iC.y, grow), H = mix(iC.z, iC.w, grow), w = 1.0, up = v;
    vec3 radial = X * cos(th) + Y * sin(th), n = radial, foot = iA.xyz + iF.xyz * age;
    if (iD.x > 9.5) { H = R * 2.0; foot -= A * R; }
    if (form < 0.5) w = mix(1.0, iE.x, v);
    else if (form < 1.5) {
      w = mix(0.3, 1.0, pow(v, 0.8)) * mix(1.0, iE.x, v) * (1.0 + 0.13 * sin(v * 9.0 - age * 11.0 + th * 2.0));
      foot += (X * sin(v * 3.5 - age * 5.0) + Y * cos(v * 3.1 - age * 4.3)) * R * 0.28 * v;
    } else if (form < 2.5) {
      w = cos(v * 1.5708); up = sin(v * 1.5708);
      n = normalize(radial * w + A * up);
    } else if (form < 3.5) {
      w = sin(v * 3.1416); up = 0.5 - 0.5 * cos(v * 3.1416);
      n = normalize(radial * w - A * cos(v * 3.1416));
    } else {
      w = 1.0 + (iE.x - 1.0) * v * v; up = v * (1.35 - 0.35 * v);
      n = normalize(radial - A * v);
    }
    vec3 p = foot + radial * R * w + A * H * up;
    if (form > 4.5) {
      float x = u * 2.0 - 1.0, tall = H * (1.0 - 0.55 * x * x * abs(x)) * (0.9 + 0.1 * sin(x * 7.0 + age * 5.0));
      p = foot + X * x * R + Y * tall * sin(min(v * 1.95, 1.75)) + A * tall * (0.95 * v * v * v - 0.42 * (1.0 - v) * (1.0 - v) - 0.35 * x * x);
      n = normalize(A * (1.0 - 1.5 * v) + Y * (0.3 + v));
    }
    vec3 eye = normalize(cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vU = vec2(u, v);
    vF = vec4(t, fract(iB.w), iD.x, iD.y);
    vG = vec4(age, iE.y, iE.z, max(iE.w, 1.0));
    vO = normalMatrix * n;
    vH = vec4(dot(n, eye), iD.z, form > 4.5 ? iF.w * 0.4 : iF.w, H / max(R * 6.28, 0.01));
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec2 vU;
  varying vec4 vF;
  varying vec4 vG;
  varying vec4 vH;
  varying vec3 vO;
  void main() {
    float u = vU.x, v = vU.y, t = vF.x, seed = vF.y, kind = vF.z, age = vG.x, rep = vG.w, face = abs(vH.x), rim = 1.0 - face;
    float gone = smoothstep(vG.z, 1.0, t), born = smoothstep(0.0, 0.1, t), a, k, cover = 1.0, gain = 1.0;
    // The near side is thinner than the far one: whoever stands inside stays visible.
    float open = vH.x > 0.0 ? mix(1.0, 0.25 + 0.75 * rim * rim, vH.z) : 1.0;
    float x = u * rep + v * vH.y;
    if (kind < 0.5) {
      vec4 n = nz(vec2(x * 0.5 + seed, v * 0.42 * vH.w * 3.0 - age * 1.25)), m = nz(vec2(x + seed * 3.0, v * 0.3 - age * 0.8));
      float body = 0.62 + (n.a - 0.5) * 0.95 + (m.r - 0.5) * 0.4 - v * 1.12 - gone * 1.1 - (1.0 - born) * v;
      a = edge(body);
      k = cel(clamp(body * 1.15 + 0.12, 0.0, 1.0), 5.0);
      gain = 1.06;
    } else if (kind < 1.5) {
      vec4 n = nz(vec2(x * 0.5 - age * 0.9, v * 0.8 + seed));
      float line = n.g + (nz(vec2(x * 0.25 - age * 0.5, v * 0.5)).r - 0.5) * 0.5;
      float body = line - 0.52 - gone * 0.6 + rim * 0.12;
      a = smoothstep(0.0, 0.05, body) * smoothstep(0.0, 0.06, v) * (1.0 - smoothstep(0.8, 1.0, v)) * born;
      k = cel(clamp(0.24 + body * 2.1 + rim * 0.16, 0.0, 1.0), 5.0);
    } else if (kind < 2.5) {
      vec4 n = nz(vec2(x * 0.5 - age * 0.55, v * 0.5 * vH.w * 2.0 + seed - age * 0.35)), c = nz(vec2(x * 0.7 + seed - age * 0.4, v * vH.w * 1.6 - age * 0.7));
      float body = 0.72 + (n.a - 0.5) * 0.65 - v * 0.95 - gone * 1.1 - (1.0 - born) * v;
      a = edge(body);
      float foam = 1.0 - smoothstep(0.04, 0.2, body + (c.a - 0.5) * 0.16), net = 1.0 - smoothstep(0.05, 0.17, c.b);
      k = max(cel(clamp(0.18 + (n.g - 0.5) * 0.35 + v * 0.3 + rim * 0.12, 0.0, 1.0), 5.0) + net * 0.2, foam);
      k = max(k, (1.0 - smoothstep(0.02, 0.12, v + (n.a - 0.5) * 0.1)) * 0.95);
    } else if (kind < 3.5) {
      vec4 n = nz(vec2(v * 0.22 - age * 0.25 + seed, x * 0.5)), m = nz(vec2(x * 0.35 + seed, v * 0.35 - age * 0.5));
      float body = 0.78 + (n.g - 0.5) * 0.9 + (m.a - 0.5) * 0.5 - v * 1.15 - t * 0.95;
      a = smoothstep(0.0, 0.08, body) * (1.0 - gone);
      k = cel(clamp(body * 1.05 + 0.14, 0.0, 1.0), 5.0);
    } else if (kind < 4.5) {
      float flow = nz(vec2(v * 0.14 * vH.w - age * 1.6, x * 0.5 + seed)).g;
      float body = pow(face, 1.6) * 1.15 + (flow - 0.5) * 0.5 - gone * 1.2;
      a = smoothstep(0.02, 0.3, body) * smoothstep(0.0, 0.03, v) * (1.0 - smoothstep(0.86, 1.0, v)) * smoothstep(0.0, 0.05, t);
      k = cel(clamp(0.18 + body * 0.75, 0.0, 1.0), 6.0);
      gain = 1.15;
      open = 1.0;
    } else if (kind < 5.5) {
      float jump = floor(age * 20.0) * 0.23;
      float n = abs(nz(vec2(x * 0.4 + jump, v * 0.35 * vH.w * 2.0 + seed + jump)).r - 0.5), m = abs(nz(vec2(x * 0.7 - jump, v * vH.w + jump * 1.7)).r - 0.5);
      float line = max(1.0 - n * 22.0, 0.8 - m * 24.0);
      a = clamp(line * 1.5, 0.0, 1.0) * (1.0 - gone) * (1.0 - smoothstep(0.75, 1.0, v));
      k = 0.35 + line * 0.7;
      gain = 1.15;
    } else if (kind < 6.5) {
      vec4 n = nz(vec2(x * 0.5 + age * 0.05, v * 0.5 - age * 0.12 + seed));
      float film = pow(rim, 2.6), sheen = smoothstep(0.62, 0.8, n.g) * 0.28 + smoothstep(0.45, 0.6, abs(fract(v * 2.0 - age * 0.9 + n.r * 0.4) - 0.5) * 2.0 - 0.38) * 0.1;
      a = clamp(film * 1.15 + sheen + 0.05, 0.0, 1.0) * born * (1.0 - gone);
      k = 0.3 + film * 0.75 + sheen * 0.6;
      cover = 0.7;
    } else if (kind < 7.5) {
      vec4 n = nz(vec2(x * 0.42 + seed, v * 0.4 * vH.w * 2.0 - age * 0.42)), m = nz(vec2(x * 0.8 - age * 0.1, v * vH.w * 1.5 - age * 0.6 + seed));
      float body = 0.75 + (n.r - 0.5) * 1.1 + (m.r - 0.5) * 0.35 - v * 0.95 - gone * 1.15 - (1.0 - born) * v;
      a = edge(body);
      k = cel(clamp(0.2 + (n.r - 0.35) * 0.7 + (m.r - 0.5) * 0.4 + v * 0.22, 0.0, 1.0), 4.0) * mix(0.4, 1.0, smoothstep(0.0, 0.1, body));
    } else if (kind < 8.5) {
      float w = 0.05 + 0.04 * v, id = floor(u * rep), h = fract(sin(id * 12.9898 + seed * 40.0) * 43758.5453), at = fract(u * rep) - 0.5;
      float drawn = smoothstep(0.0, 0.25, t - h * 0.12) , body = w - abs(at + (h - 0.5) * 0.5);
      a = edge(body) * step(1.0 - v, drawn) * (1.0 - smoothstep(h * 0.4, h * 0.4 + 0.6, gone));
      k = 0.45 + 0.55 * h + 0.3 * smoothstep(0.9, 1.0, sin(v * 9.0 - age * 14.0 + h * 40.0));
    } else if (kind > 9.5) {
      if (vH.x < 0.0) discard;
      vec2 q = vO.xy / (0.55 + face) * 0.36;
      float ca = cos(age * 0.7), sa = sin(age * 0.7);
      q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) * (0.9 + rep * 0.03);
      vec4 n = nz(q + vec2(seed, seed * 3.0 - age * 0.16)), m = nz(q * 2.1 + vec2(seed * 5.0, age * 0.23) + (n.rr - 0.5) * 0.3);
      float body = 0.1 + 0.6 * face + (n.a - 0.5) * 0.6 + (m.a - 0.5) * 0.34 - (1.0 - smoothstep(0.03, 0.16, m.b)) * 0.16 - gone * 0.2;
      a = edge(face - 0.05 - (1.0 - n.a) * 0.16) * edge(n.r * 0.8 + 0.2 - gone * 1.1);
      k = cel(clamp(body, 0.0, 1.0), 6.0);
      gain = 1.08;
      open = 1.0;
    } else {
      float c = nz(vec2(x * 0.42 + seed, v * 0.42 + seed * 2.0)).b, fine = nz(vec2(x * 0.9 + seed * 2.0, v * 0.9)).b;
      float wave = smoothstep(0.0, 0.3, t), line = max(1.0 - smoothstep(0.03, 0.09, c), 0.6 * (1.0 - smoothstep(0.03, 0.12, fine)));
      a = (line * wave + pow(rim, 3.0) * 0.7 + 0.07) * (1.0 - gone);
      k = 0.4 + 0.6 * line + 0.3 * rim;
    }
    paint(k, a * open * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), cover);
  }
`;

export const shellSpec = (cap: number): FieldSpec => ({ name: 'Anime shells', cap, order: 5, ...sheet(30, 9), vecs: 6, vert, frag, veil: 0.75 });
