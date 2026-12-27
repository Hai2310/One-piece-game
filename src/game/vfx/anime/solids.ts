import { FRAG_HEAD, VERT_HEAD, type FieldSpec } from './field';

/** What a real body is made of. */
export const Stuff = { Rock: 0, Lava: 1, Ice: 2, Metal: 3, Glass: 4, Candy: 5 } as const;
export type StuffKind = (typeof Stuff)[keyof typeof Stuff];
/** How it moves: grows out of the ground and falls apart, is thrown and tumbles, or flies point first. */
export const Move = { Grow: 0, Throw: 1, Lance: 2 } as const;
export type MoveKind = (typeof Move)[keyof typeof Move];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // place, birth
  attribute vec4 iB; // velocity, life
  attribute vec4 iC; // yaw, lean, length, girth
  attribute vec4 iD; // stuff, ramp, move, generation + seed
  attribute vec4 iE; // gravity, spin, share of its life at which it goes, strength
  varying vec3 vV; // seen from the camera
  varying vec3 vO; // on the body itself
  varying vec4 vF; // t, seed, stuff, ramp
  varying vec2 vG; // gone, strength
  void main() {
    float age = uTime - iA.w, t = age / max(iB.w, 0.001);
    if (age < 0.0 || t >= 1.0 || iD.w < uGen) { gl_Position = GONE; return; }
    float seed = fract(iD.w), move = iD.z, gone = smoothstep(iE.z, 1.0, t);
    vec3 q = position;
    // No two are alike, but a boulder stays round.
    float odd = move > 0.5 && move < 1.5 ? 0.09 : 0.3;
    q.xz *= 1.0 + odd * sin(q.y * 7.0 + seed * 40.0 + atan(q.z, q.x) * 2.0);
    q.x += (seed - 0.5) * 1.17 * odd * q.y * q.y;
    vO = q * vec3(iC.w, iC.z, iC.w);
    vec3 foot = iA.xyz, A;
    float len = iC.z, wide = iC.w;
    if (move < 0.5) {
      // Shoots up past its length and settles, then crumbles back into the ground.
      float g = clamp(age / 0.13, 0.0, 1.0), up = 1.0 + 1.9 * pow(g - 1.0, 3.0) + 0.9 * pow(g - 1.0, 2.0);
      len *= up * (1.0 - 0.75 * gone);
      wide *= mix(0.55, 1.0, g) * (1.0 - 0.6 * gone);
      A = vec3(sin(iC.x) * sin(iC.y), cos(iC.y), cos(iC.x) * sin(iC.y));
    } else {
      foot += iB.xyz * age;
      foot.y -= 0.5 * iE.x * age * age;
      float shrink = 1.0 - gone;
      len *= shrink;
      wide *= shrink;
      if (move < 1.5) {
        float a = iE.y * age + seed * 6.28, b = seed * 40.0;
        A = normalize(vec3(sin(a) * cos(b), cos(a), sin(a) * sin(b)));
        q.y -= 0.5;
      } else {
        vec3 w = iB.xyz;
        w.y -= iE.x * age;
        A = normalize(w + vec3(0.0, 0.0001, 0.0));
        q.y -= 0.6;
      }
    }
    vec3 X = normalize(cross(A, abs(A.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), Z = cross(X, A);
    float tw = seed * 6.28 + (move > 1.5 ? iE.y * age : 0.0), cs = cos(tw), sn = sin(tw);
    vec2 r = vec2(q.x * cs - q.z * sn, q.x * sn + q.z * cs) * wide;
    vec4 mv = modelViewMatrix * vec4(foot + X * r.x + Z * r.y + A * q.y * len, 1.0);
    vV = mv.xyz;
    vF = vec4(t, seed, iD.x, iD.y);
    vG = vec2(gone, iE.w);
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec3 vV;
  varying vec3 vO;
  varying vec4 vF;
  varying vec2 vG;
  void main() {
    vec3 n = normalize(cross(dFdx(vV), dFdy(vV))), e = normalize(-vV);
    if (dot(n, e) < 0.0) n = -n;
    float kind = vF.z, seed = vF.y, face = dot(n, e), lit = dot(n, normalize(vec3(-0.42, 0.8, 0.42))), rim = pow(1.0 - face, 2.0);
    vec4 g = nz(vO.xy * 0.42 + vO.z * 0.31 + seed * 3.0);
    if (g.r * 0.9 + 0.1 < vG.x) discard;
    float k, a = 1.0, gain = 1.0;
    if (kind < 0.5) k = cel(0.26 + 0.42 * smoothstep(-0.2, 0.9, lit) + (g.r - 0.5) * 0.2, 4.0) + rim * 0.25;
    else if (kind < 1.5) {
      float melt = 1.0 - smoothstep(0.03, 0.26, g.b + (g.r - 0.5) * 0.2);
      k = max(cel(0.06 + 0.16 * smoothstep(-0.2, 0.9, lit), 8.0), melt * 0.85);
      k = max(k, rim * 0.5);
      gain = 1.05;
    } else if (kind < 2.5) {
      float facet = smoothstep(-0.3, 0.95, lit), inside = floor(g.b * 3.0) / 3.0;
      k = cel(0.2 + facet * 0.5 + inside * 0.14, 6.0);
      k = max(k, smoothstep(0.35, 0.6, rim) * 0.95);
      k = max(k, 0.85 * (1.0 - smoothstep(0.02, 0.05, g.b)));
      a = 0.94;
    } else if (kind < 3.5) {
      k = 0.16 + 0.3 * smoothstep(-0.2, 0.7, lit) + 0.5 * smoothstep(0.7, 0.78, lit) + rim * 0.3;
    } else if (kind < 4.5) {
      k = 0.4 + 0.6 * smoothstep(0.2, 0.7, abs(lit)) + rim * 0.4;
      a = 0.35 + 0.6 * rim + 0.4 * smoothstep(0.55, 0.62, lit);
    } else k = cel(0.3 + 0.55 * smoothstep(-0.3, 0.8, lit), 4.0) + 0.4 * smoothstep(0.88, 0.92, lit);
    paint(k, a, vF.w, gain * vG.y, 1.0);
  }
`;

/** A six-sided needle with a cut point, standing on the origin, one long. */
function needle(): { corners: number[]; index: number[] } {
  const corners: number[] = [], index: number[] = [], rings: [number, number][] = [[0, 0.42], [0.3, 0.5], [0.72, 0.34]], n = 6;
  for (const [y, r] of rings) for (let i = 0; i < n; i++) corners.push(Math.cos((i / n) * 6.2831853) * r, y, Math.sin((i / n) * 6.2831853) * r);
  corners.push(0.04, 1, -0.03, 0, 0, 0);
  const tip = rings.length * n;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n;
    index.push(a, c, d, a, d, b);
  }
  for (let i = 0; i < n; i++) index.push((rings.length - 1) * n + i, tip, (rings.length - 1) * n + ((i + 1) % n), i, (i + 1) % n, tip + 1);
  return { corners, index };
}

/** A boulder with chipped sides, one across, its middle at half height. */
function lump(): { corners: number[]; index: number[] } {
  const g = (1 + Math.sqrt(5)) / 2, way = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((v) => v.map((q) => q / Math.hypot(1, g)));
  const base = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const index: number[] = [], half = new Map<string, number>(), middle = (a: number, b: number) => {
    const key = a < b ? `${a}.${b}` : `${b}.${a}`;
    let at = half.get(key);
    if (at === undefined) {
      const v = way[a].map((q, i) => q + way[b][i]), l = Math.hypot(...v);
      half.set(key, at = way.push(v.map((q) => q / l)) - 1);
    }
    return at;
  };
  for (let t = 0; t < base.length; t += 3) {
    const [a, b, c] = base.slice(t, t + 3), p = middle(a, b), q = middle(b, c), r = middle(c, a);
    index.push(a, p, r, p, b, q, r, q, c, p, q, r);
  }
  // Some sides are struck off flat, and single corners stand out or are missing.
  const cuts = [[0.8, 0.45, 0.4, 0.8], [-0.62, 0.7, -0.35, 0.84], [-0.3, -0.75, 0.6, 0.8], [0.35, -0.3, -0.89, 0.78], [-0.9, -0.1, 0.42, 0.86]];
  const corners = way.flatMap((v, i) => {
    let k = 0.88 + 0.16 * Math.sin(i * 7.3 + 1);
    for (const [x, y, z, d] of cuts) { const u = (v[0] * x + v[1] * y + v[2] * z) / Math.hypot(x, y, z); if (u * k > d) k = d / u; }
    return [v[0] * k * 0.5, v[1] * k * 0.44 + 0.5, v[2] * k * 0.5];
  });
  return { corners, index };
}

export const needleSpec = (cap: number): FieldSpec => ({ name: 'Anime needles', cap, order: 4, ...needle(), vecs: 5, vert, frag, solid: true });
export const lumpSpec = (cap: number): FieldSpec => ({ name: 'Anime lumps', cap, order: 4, ...lump(), vecs: 5, vert, frag, solid: true });
