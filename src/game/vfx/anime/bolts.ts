import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/** Lines through the air. */
export const Line = {
  /** Jagged lightning that jumps to a new path again and again. */ Bolt: 0,
  /** A straight ray with streaming light. */ Ray: 1,
  /** A thin taut thread. */ Thread: 2,
  /** Rope of fire, water or smoke that waves. */ Rope: 3,
} as const;
export type LineKind = (typeof Line)[keyof typeof Line];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // from, birth
  attribute vec4 iB; // to, life
  attribute vec4 iC; // half width, how far it strays, ramp, generation + seed
  attribute vec4 iD; // line, jumps per second, share of its life until it has arrived, strength
  attribute vec4 iE; // bow upward, share of its life at which it goes, width of its end, velocity along itself
  varying vec4 vU; // along, across, how far from the rounded start and end
  varying vec4 vF; // t, seed, line, ramp
  varying vec4 vG; // age, strength, goes from, length / width
  float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453) - 0.5; }
  float zig(float x, float s) { float i = floor(x), f = x - i; return mix(h1(i + s), h1(i + 1.0 + s), f); }
  vec3 path(float u, vec3 a, vec3 b, vec3 X, vec3 Y, float jump) {
    float kind = iD.x, seed = fract(iC.w) * 57.0 + jump, env = pow(max(sin(3.14159 * clamp(u, 0.0, 1.0)), 0.0), 0.6);
    vec3 p = mix(a, b, u);
    p.y += iE.x * 4.0 * u * (1.0 - u);
    if (kind < 0.5) {
      float x = zig(u * 5.0, seed) + 0.5 * zig(u * 11.0, seed + 7.0) + 0.24 * zig(u * 23.0, seed + 13.0);
      float y = zig(u * 5.0, seed + 31.0) + 0.5 * zig(u * 11.0, seed + 43.0) + 0.24 * zig(u * 23.0, seed + 59.0);
      p += (X * x + Y * y) * iC.y * env * 1.4;
    } else if (kind > 2.5) {
      float w = uTime * 9.0;
      p += (X * sin(u * 9.0 - w + seed) + Y * cos(u * 7.0 - w * 0.8 + seed)) * iC.y * 0.5 * env;
    }
    return p;
  }
  void main() {
    float age = uTime - iA.w, t = age / max(iB.w, 0.001);
    if (age < 0.0 || t >= 1.0 || iC.w < uGen) { gl_Position = GONE; return; }
    float reach = clamp(t / max(iD.z, 0.001), 0.0, 1.0), u = position.x * reach, side = position.y * 2.0 - 1.0;
    vec3 a = iA.xyz, b = iB.xyz, way = b - a;
    float len = max(length(way), 0.001);
    vec3 A = way / len, X = normalize(cross(A, abs(A.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), Y = cross(X, A);
    float jump = iD.y > 0.0 ? floor(age * iD.y) * 3.7 : 0.0;
    vec3 p = path(u, a, b, X, Y, jump), q = path(u + 0.02, a, b, X, Y, jump);
    vec3 eye = normalize(cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz), across = normalize(cross(q - p, eye) + X * 0.0001);
    float w = iC.x * mix(1.0, iE.z, position.x);
    if (iD.x < 0.5) w *= 0.65 + 0.7 * abs(h1(floor(position.x * 14.0) + jump));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p + across * side * w, 1.0);
    float far = len * reach / max(iC.x, 0.02);
    vU = vec4(position.x, side, position.x * far / min(2.4, 0.3 * far + 0.01), (1.0 - position.x) * far / min(max(iE.z, 0.1), 0.3 * far + 0.01));
    vF = vec4(t, fract(iC.w), iD.x, iC.z);
    vG = vec4(age, iD.w, iE.y, len / max(iC.x, 0.02));
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec4 vU; // along, across, how far from the rounded start and end
  varying vec4 vF;
  varying vec4 vG;
  void main() {
    float u = vU.x, x = abs(vU.y), t = vF.x, seed = vF.y, kind = vF.z, age = vG.x, gone = smoothstep(vG.z, 1.0, t), a, k, cover = 1.0, gain = 1.1;
    if (kind < 0.5) {
      float body = 1.0 - x - gone * 0.8;
      a = smoothstep(0.0, 0.3, body) * (0.75 + 0.25 * sin(age * 90.0 + seed * 20.0));
      k = 0.12 + smoothstep(0.3, 0.75, body);
    } else if (kind < 1.5) {
      vec4 n = nz(vec2(u * vG.w * 0.035 - age * 2.6, vU.y * 0.22 + seed));
      // It leaves its source as a drop and ends round.
      x = length(vec2(x, 1.0 - clamp(min(vU.z, vU.w), 0.0, 1.0)));
      float body = 1.0 - x + (n.g - 0.5) * 0.5 * smoothstep(0.2, 0.7, x) - gone * 1.1;
      a = smoothstep(0.02, 0.16, body) * (1.0 - smoothstep(0.82, 1.0, x));
      k = cel(clamp(0.1 + body * 0.85 + (n.g - 0.5) * 0.35, 0.0, 1.0), 6.0);
      gain = 1.14;
    } else if (kind < 2.5) {
      a = (1.0 - smoothstep(0.35, 1.0, x)) * (1.0 - gone);
      k = 0.55 + 0.45 * sin(u * 16.0 - age * 22.0 + seed * 30.0);
    } else {
      vec4 n = nz(vec2(u * vG.w * 0.05 - age * 1.3, vU.y * 0.3 + seed));
      float body = (1.0 - x) + (n.a - 0.62) * 0.9 - gone * 1.1 - smoothstep(0.75, 1.0, u) * 0.4;
      a = edge(body);
      k = cel(clamp(body * 0.95 + 0.1, 0.0, 1.0), 5.0);
    }
    paint(k, a * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), cover);
  }
`;

export const boltSpec = (cap: number): FieldSpec => ({ name: 'Anime lines', cap, order: 9, ...sheet(24, 1), vecs: 5, vert, frag, veil: 0.4 });
