import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/** Small drawn things that always turn to the camera. */
export const Puff = {
  /** One licking tongue of fire. */ Flame: 0,
  /** Billowing smoke, steam, dust or foam made of round lobes. */ Cloud: 1,
  /** An explosion: a cloud that begins white-hot and ends as smoke. */ Blast: 2,
  /** A blob or splash that stretches along its flight. */ Drop: 3,
  /** A spark: hot head, long tail. */ Streak: 4,
  /** A four-pointed glint. */ Glint: 5,
  /** Soft light. */ Halo: 6,
  /** The jagged star of a heavy blow. */ Burst: 7,
  Petal: 8, Feather: 9, Heart: 10, Note: 11, Bubble: 12,
  /** A splinter of glass or ice. */ Shard: 13,
  Leaf: 14,
  /** A curl of wind. */ Curl: 15,
  Skull: 16,
  /** The air itself breaks like glass. */ Crack: 17,
} as const;
export type PuffKind = (typeof Puff)[keyof typeof Puff];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // place, birth
  attribute vec4 iB; // velocity, life
  attribute vec4 iC; // size at birth, size at the end, stretch, spin
  attribute vec4 iD; // ramp, shape, generation + seed, gravity
  attribute vec4 iE; // drag, strength, tone shift, how far it comes toward the camera
  varying vec2 vP;
  varying vec4 vF; // t, seed, shape, ramp
  varying vec4 vG; // age, strength, tone shift, near
  void main() {
    float age = uTime - iA.w, t = age / max(iB.w, 0.001);
    if (age < 0.0 || t >= 1.0 || iD.z < uGen) { gl_Position = GONE; return; }
    float shape = iD.y, seed = fract(iD.z), drag = max(iE.x, 0.001), decay = exp(-drag * age);
    vec3 p = iA.xyz + iB.xyz * ((1.0 - decay) / drag), vel = iB.xyz * decay;
    p.y -= 0.5 * iD.w * age * age;
    vel.y -= iD.w * age;
    float size = mix(iC.x, iC.y, easeOut(t, shape > 6.5 && shape < 7.5 ? 5.0 : 2.4));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(length(mv.xyz), 0.001);
    // Nothing fills the whole picture: what is wide for its distance to the camera thins out.
    float near = smoothstep(0.4, 1.4, dist / max(size, 0.001));
    float keep = (dist - min(size * iE.w, dist * 0.4)) / dist;
    mv.xyz *= keep;
    size *= keep;
    vec2 c = position.xy * 2.0 - 1.0;
    vP = c;
    if (shape < 0.5) {
      // Fire stands up, and leans the way it is blown.
      vec2 d = (mat3(modelViewMatrix) * (vel + vec3(0.0, 1.5, 0.0))).xy;
      vec2 up = d / max(length(d), 0.0001);
      float pop = smoothstep(0.0, 0.14, t) * mix(1.0, 0.72, smoothstep(0.5, 1.0, t));
      mv.xy += (vec2(up.y, -up.x) * c.x * 0.5 + up * (c.y * 0.5 + 0.34) * iC.z) * size * pop;
    } else if (shape > 2.5 && shape < 4.5) {
      vec2 d = (mat3(modelViewMatrix) * vel).xy;
      float speed = length(d);
      vec2 way = speed > 0.0001 ? d / speed : vec2(0.0, 1.0);
      float thick = size * (1.0 - 0.55 * t * t), len = thick + speed * iC.z;
      mv.xy += vec2(way.y, -way.x) * c.x * 0.5 * thick + way * ((c.y * 0.5 - 0.5) * len + 0.5 * thick);
    } else {
      float a = seed * 6.2831853 + iC.w * age, cs = cos(a), sn = sin(a);
      vec2 q = c;
      // Light flat things turn over while they fall.
      if (shape > 7.5 && shape < 9.5 || shape > 12.5 && shape < 14.5) q.x *= mix(1.0, cos(age * (3.0 + 5.0 * seed) + seed * 30.0), 0.75);
      if (shape > 9.5 && shape < 11.5 || shape > 15.5) { cs = cos(sin(age * 4.0 + seed * 9.0) * 0.25); sn = sin(sin(age * 4.0 + seed * 9.0) * 0.25); }
      mv.xy += vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs) * 0.5 * size;
    }
    gl_Position = projectionMatrix * mv;
    vF = vec4(t, seed, shape, iD.x);
    vG = vec4(age, iE.y, iE.z, near);
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec2 vP;
  varying vec4 vF;
  varying vec4 vG;
  vec2 hash2(float n) { return fract(sin(vec2(n * 12.9898, n * 39.346)) * 43758.5453); }
  // Six balls leaning on each other; N is the way the nearest one faces.
  float lobes(vec2 p, float seed, out vec3 N) {
    float d = 9.0, top = -9.0;
    N = vec3(0.0, 0.0, 1.0);
    for (int i = 0; i < 6; i++) {
      float f = float(i);
      vec2 h = hash2(f + 1.0 + floor(seed * 97.0) * 7.0);
      float a = f * 1.2566 + h.x * 1.1 + seed * 6.28;
      vec2 q = p - (i == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * (0.34 + 0.16 * h.y));
      float r = i == 0 ? 0.52 : 0.24 + 0.17 * h.x, l = length(q), z = r * r - l * l;
      d = min(d, l - r);
      float high = z > 0.0 ? sqrt(z) : -l;
      if (high > top) { top = high; N = vec3(q, sqrt(max(z, 0.0))) / r; }
    }
    return d;
  }
  float heart(vec2 p) {
    p = vec2(abs(p.x), p.y + 0.62) * 0.72;
    if (p.y + p.x > 1.0) return length(p - vec2(0.25, 0.75)) - 0.35355;
    vec2 a = p - vec2(0.0, 1.0), b = p - 0.5 * max(p.x + p.y, 0.0);
    return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y);
  }
  void main() {
    vec2 p = vP;
    float t = vF.x, seed = vF.y, shape = vF.z, row = vF.w, age = vG.x, power = vG.y, shift = vG.z;
    float k = 0.5, a = 0.0, cover = 1.0, gain = 1.0;
    // Stars, sparks and glints are small and gone at once: they may flash on a body.
    if (shape > 3.5 && shape < 7.5) veil = 0.3;
    if (shape < 0.5) {
      float y = p.y * 0.5 + 0.5;
      float bend = (nz(vec2(seed * 5.0, y * 0.35 - age * 0.8)).r - 0.5) * 1.5 * y;
      float x = p.x + bend;
      vec4 n = nz(vec2(x * 0.22 + seed * 7.0, y * 0.3 - age * 0.95 + seed));
      float w = 0.92 * pow(max(1.0 - y, 0.0), 0.7) * smoothstep(-0.08, 0.26, y);
      float body = w - abs(x) + (n.a - 0.62) * (0.35 + y * 0.8) - smoothstep(0.3, 1.0, t) * (0.25 + 0.75 * n.r);
      a = edge(body);
      k = cel(clamp(body * 1.55 + 0.1 + (0.5 - y) * 0.35 + shift - 0.25 * t, 0.0, 1.0), 5.0);
      gain = 1.08;
    } else if (shape < 2.5) {
      vec4 n = nz(p * 0.21 + seed * 5.0 + vec2(0.0, -age * 0.06));
      vec3 N;
      float d = lobes(p * 1.04 + (vec2(n.r, n.a) - 0.5) * 0.3, seed, N);
      float grain = nz(p * 0.42 + seed * 3.0).r, gone = smoothstep(shape < 1.5 ? 0.32 : 0.5, 1.0, t);
      a = edge(-d) * smoothstep(gone * 1.2 - 0.16, gone * 1.2 - 0.04, grain * 0.8 + min(-d, 0.45) * 0.6);
      float lit = dot(N, vec3(-0.36, 0.78, 0.5)) + (grain - 0.5) * 0.35, line = smoothstep(0.0, 0.07, -d);
      if (shape < 1.5) k = cel(0.24 + 0.6 * smoothstep(-0.35, 0.95, lit), 4.0) * mix(0.35, 1.0, line) + shift;
      else {
        float heat = 1.05 - t * 1.75;
        k = cel(clamp(heat * 0.85 + (grain - 0.5) * 0.6 + lit * 0.22 + min(-d, 0.4) * 0.5, 0.0, 1.0), 5.0) * mix(0.3, 1.0, line) + shift;
        gain = 1.0 + 0.12 * max(heat, 0.0);
      }
    } else if (shape < 3.5) {
      float y = p.y * 0.5 + 0.5, x = p.x + (nz(vec2(seed * 3.0, y * 0.3)).r - 0.5) * 0.5 * (1.0 - y);
      float w = 0.86 * pow(y, 0.75) * sqrt(max(0.0, 1.0 - pow(y, 5.0)));
      float body = w - abs(x) - 0.3 * smoothstep(0.7, 1.0, t);
      a = edge(body);
      float shine = 1.0 - smoothstep(0.0, 0.2, length(vec2(x + 0.24, (y - 0.74) * 1.4)));
      k = cel(0.2 + body * 0.75 + 0.18 * y, 4.0) + shine * 0.5 + shift;
    } else if (shape < 4.5) {
      float y = p.y * 0.5 + 0.5, w = pow(y, 1.4) * sqrt(max(0.0, 1.0 - pow(y, 9.0))), body = w - abs(p.x);
      a = smoothstep(0.0, 0.35, body + 0.05) * (1.0 - t * t);
      k = 0.3 + 0.75 * smoothstep(0.05, 0.7, body) * (0.45 + 0.55 * y) + shift;
      gain = 1.15;
    } else if (shape < 5.5) {
      vec2 q = sqrt(abs(p));
      float body = 1.0 - q.x - q.y;
      a = smoothstep(0.0, 0.1, body) * (1.0 - smoothstep(0.55, 1.0, t)) + 0.4 * exp(-dot(p, p) * 7.0) * (1.0 - t);
      k = 0.45 + body * 1.3 + shift;
      gain = 1.15;
    } else if (shape < 6.5) {
      float r2 = dot(p, p);
      a = exp(-r2 * 3.6) * (1.0 - smoothstep(0.6, 1.0, r2)) * smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t);
      k = 0.46 + 0.34 * exp(-r2 * 7.0) + shift;
      cover = 0.3;
    } else if (shape < 7.5) {
      float r = length(p), ang = atan(p.x, p.y), cell = ang * (15.0 / 6.2831853) + seed * 9.0, id = mod(floor(cell), 15.0);
      float h = hash2(id + floor(seed * 97.0)).x, tongue = 1.0 - abs(fract(cell) - 0.5) * 2.0;
      float rim = mix(0.24, 0.46 + 0.5 * h, pow(tongue, 2.4)), hole = 1.02 * t * t;
      float body = rim - r;
      a = edge(body) * edge(r - hole * rim * 1.05) * (1.0 - smoothstep(0.8, 1.0, t));
      k = 0.2 + 2.4 * body / max(rim, 0.05) * (1.0 - 0.4 * t) + shift;
      k = cel(clamp(k, 0.0, 1.0), 5.0);
      gain = 1.1;
    } else if (shape < 8.5) {
      // A petal with the notch of a cherry blossom.
      float y = p.y * 0.5 + 0.5, w = 0.74 * sin(3.1416 * pow(y, 0.8)) + 0.02;
      float body = min(w - abs(p.x), (0.93 - y) + abs(p.x) * 0.55);
      a = edge(body) * (1.0 - smoothstep(0.75, 1.0, t));
      k = 0.3 + 0.55 * y - 0.18 * (1.0 - smoothstep(0.0, 0.05, abs(p.x))) + shift;
    } else if (shape < 9.5) {
      float y = p.y * 0.5 + 0.5, x = p.x + 0.35 * (y - 0.5) * (y - 0.5) * 4.0 - 0.18;
      float barb = nz(vec2((y + abs(x) * 0.8) * 1.4, seed)).g, w = 0.44 * pow(sin(3.1416 * pow(y, 0.75)), 0.7);
      float body = w - abs(x) - 0.14 * (1.0 - smoothstep(0.2, 0.45, barb));
      a = edge(body) * (1.0 - smoothstep(0.7, 1.0, t));
      k = 0.32 + 0.5 * y + 0.25 * (1.0 - smoothstep(0.02, 0.06, abs(x))) + shift;
    } else if (shape < 10.5) {
      float d = heart(p);
      a = edge(-d) * (1.0 - smoothstep(0.75, 1.0, t));
      float shine = 1.0 - smoothstep(0.1, 0.17, length(p - vec2(-0.34, 0.3)));
      k = cel(0.18 + clamp(-d * 2.6, 0.0, 0.5) + 0.12 * p.y, 5.0) + 0.5 * shine + shift;
    } else if (shape < 11.5) {
      // Two joined notes.
      float d = min(length((p - vec2(-0.5, -0.52)) * vec2(0.8, 1.15)) - 0.2, length((p - vec2(0.34, -0.36)) * vec2(0.8, 1.15)) - 0.2);
      d = min(d, max(abs(p.x + 0.29) - 0.045, max(-0.5 - p.y, p.y - 0.62 - 0.17 * (p.x + 0.29))));
      d = min(d, max(abs(p.x - 0.55) - 0.045, max(-0.34 - p.y, p.y - 0.62 - 0.17 * (p.x + 0.29))));
      d = min(d, max(max(-0.33 - p.x, p.x - 0.59), abs(p.y - 0.58 - 0.17 * (p.x + 0.29)) - 0.12));
      a = (edge(0.05 - d) * 0.9 + exp(-max(d, 0.0) * 9.0) * 0.25) * smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.7, 1.0, t));
      k = 0.3 + 0.6 * (1.0 - smoothstep(-0.03, 0.02, d)) + shift;
    } else if (shape < 12.5) {
      float r = length(p), rim = smoothstep(0.62, 0.9, r) * edge(0.92 - r);
      float shine = 1.0 - smoothstep(0.1, 0.18, length(p - vec2(-0.36, 0.4)));
      a = (0.22 * edge(0.92 - r) + rim * 0.8 + shine) * (1.0 - smoothstep(0.85, 1.0, t));
      k = 0.35 + 0.4 * rim + shine + shift;
    } else if (shape < 13.5) {
      vec2 h = hash2(floor(seed * 89.0)) * 0.5 + 0.35;
      float body = min(min(p.y * h.x + 0.62 - p.x, p.y * h.y + 0.5 + p.x), 0.8 - p.y - 0.4 * p.x * h.x);
      a = edge(body) * (1.0 - smoothstep(0.7, 1.0, t));
      k = 0.4 + 0.35 * step(0.0, p.x * 0.8 + p.y * 0.35 - 0.05) + 0.4 * (1.0 - smoothstep(0.03, 0.09, body)) + shift;
    } else if (shape < 14.5) {
      float y = p.y * 0.5 + 0.5, w = 0.52 * sin(3.1416 * pow(y, 0.7)), vein = min(abs(p.x), abs(fract(y * 5.0 - abs(p.x) * 1.6) - 0.5) * 0.25 + 0.04);
      a = edge(w - abs(p.x)) * (1.0 - smoothstep(0.75, 1.0, t));
      k = 0.36 + 0.34 * step(0.0, p.x) + 0.25 * (1.0 - smoothstep(0.02, 0.05, vein)) + shift;
    } else if (shape < 15.5) {
      float r = length(p), ang = atan(p.y, p.x), sp = fract((ang + r * 5.0 - age * 9.0) / 6.2831853 + seed);
      float w = 0.16 * (1.0 - r) + 0.02, body = w - abs(sp - 0.5) * r * 1.4;
      a = smoothstep(0.0, 0.05, body) * smoothstep(0.12, 0.3, r) * (1.0 - smoothstep(0.75, 1.0, r)) * sin(3.1416 * t);
      k = 0.4 + body * 4.0 + shift;
    } else if (shape > 16.5) {
      float r = length(p), ang = atan(p.y, p.x) / 6.2831853, reach = smoothstep(0.0, 0.22, t);
      vec4 n = nz(p * 0.42 + seed * 5.0), m = nz(p * 0.8 + seed * 2.0);
      float bend = nz(vec2(r * 0.4 + seed * 3.0, seed)).r - 0.5, ray = abs(fract(ang * 9.0 + bend * 1.1 + seed * 5.0) - 0.5) * 2.0, thin = 1.0 - smoothstep(0.0, 1.0, r);
      float body = 0.085 * thin * sqrt(thin) + 0.011 - (1.0 - ray) * r * 1.1;
      body = max(body, max(0.05 * thin + 0.005 - n.b * 0.34, 0.03 * thin - m.b * 0.3 - step(0.62, r)));
      // Thin white lines in panes of dark air: the darker the glass, the less light it takes to see the cracks.
      float line = edge(min(body, reach - r)), fade = 1.0 - smoothstep(0.45, 1.0, t), pane = step(r, reach * 0.94) * (1.0 - smoothstep(0.3, 0.95, r + (n.a - 0.5) * 0.3));
      a = max(line, pane * (0.24 + 0.2 * n.r)) * fade;
      k = mix(0.06 + 0.2 * m.r, 1.0, line * smoothstep(0.0, 0.03, body + 0.008));
    } else {
      vec2 q = p * vec2(1.0, 0.95);
      float d = min(length(q - vec2(0.0, 0.16)) - 0.62, max(abs(q.x) - 0.34, abs(q.y + 0.5) - 0.3));
      vec2 e = vec2(abs(q.x) - 0.26, q.y - 0.06);
      float eye = length(e * vec2(1.0, 0.85 + 0.6 * step(0.0, e.y))) - 0.17, nose = max(abs(q.x) * 1.7 + q.y + 0.2, -0.33 - q.y);
      float teeth = max(abs(q.y + 0.58) - 0.11, 0.03 - abs(fract(q.x * 4.6) - 0.5) * 0.2);
      float hollow = min(min(eye, nose), max(teeth, abs(q.x) - 0.3));
      float grain = nz(p * 0.3 + seed * 3.0 - vec2(0.0, age * 0.2)).a;
      a = edge(-d) * smoothstep(0.0, 0.12, t) * smoothstep(smoothstep(0.45, 1.0, t) * 1.1 - 0.12, smoothstep(0.45, 1.0, t) * 1.1, grain);
      k = mix(0.08, cel(0.5 + 0.3 * q.y + 0.25 * (grain - 0.5) + min(-d, 0.2), 4.0), edge(hollow)) + shift;
    }
    paint(k, a * vG.w * min(power, 1.0), row, gain * max(power, 1.0), cover);
  }
`;

export const puffSpec = (name: string, cap: number, order: number): FieldSpec => ({
  name, cap, order, ...sheet(1, 1), vecs: 5, vert, frag, veil: 0.88,
});
