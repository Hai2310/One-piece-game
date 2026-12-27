import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/**
 * Ground that an element runs over: a river along a line, a fan, or a disc that opens from its middle. It lies over exactly the
 * ground a blow strikes. Several sheets stand one above the other, each with less of the element left in it, so that seen from
 * above the flames have a body and tongues instead of being a carpet. One that comes out of a mouth or a hand falls to the ground
 * first: on that way its sheets cross each other round the line it flies along, and make a jet that is round from every side.
 */
export const Flood = {
  /** Fire: burnt ground with embers below, tongues above. */ Flame: 0,
  Water: 1,
  /** Torn streaks that race along: wind and the will of a king. */ Gale: 2,
  /** Clean light. */ Light: 3,
  /** Crackling lines over darkened ground. */ Volt: 4,
  /** Rolling clouds. */ Smoke: 5,
  /** A sheet of ice that grows and stays. */ Ice: 6,
  /** Ground that breaks up, with light in its cracks and dust at its border. */ Rock: 7,
} as const;
export type FloodKind = (typeof Flood)[keyof typeof Flood];

const SHEETS = 5;

const vert = VERT_HEAD + /* glsl */ `
  uniform sampler2D uNoise;
  attribute vec4 iA; // where it begins, birth
  attribute vec4 iB; // yaw, length (of a disc: its radius), half its width at the beginning and at the end
  attribute vec4 iC; // life, share of it until the front arrives, share at which the source dries up, generation + seed
  attribute vec4 iD; // element, ramp, height, sheets
  attribute vec4 iE; // strength, speed of the flow, share of the length at which it is as wide as it gets (below 0: a disc), inner share of a disc that stays empty; of a line: how high above the ground it begins
  varying vec4 vP; // across and along in metres, distance to the border, which sheet (0 to 1)
  varying vec4 vF; // t, seed, element, ramp
  varying vec4 vG; // age, strength, front, end of the flow
  varying vec4 vH; // speed, how near the front, how far from where it reaches the ground, how near the side
  varying vec3 vQ; // the floor itself in metres, for what does not flow; how much of a jet it still is
  varying float vP2; // over how many metres its side is torn
  void main() {
    float age = uTime - iA.w, t = age / max(iC.x, 0.001), l = position.z, n = max(iD.w, 1.0);
    if (age < 0.0 || t >= 1.0 || iC.w < uGen || l > n - 0.5) { gl_Position = GONE; return; }
    float L = iB.y, seed = fract(iC.w), u = position.x * 2.0 - 1.0, v = position.y, disc = step(iE.z, 0.0), up = l / max(n - 1.0, 1.0);
    vec3 ahead = vec3(sin(iB.x), 0.0, cos(iB.x)), right = vec3(ahead.z, 0.0, -ahead.x), base = iA.xyz;
    float s, x, border, bank, since = 9.0, jet = 0.0, drop = 0.0, w = 1.0, reach = L * 1.06 * easeOut(t / max(iC.y, 0.01), 1.8), tail = -1.0;
    vec3 way, off;
    if (disc > 0.5) {
      float th = u * 3.14159265, c = cos(th), k = sin(th);
      way = ahead * c + right * k;
      off = way;
      v = mix(iE.w, 1.0, v);
      s = v * L;
      x = position.x * 13.3333 * max(1.0, floor(L * 0.3 + 0.5));
      border = min(L - s, (s - iE.w * L) * step(0.01, iE.w) + 9.0 * step(iE.w, 0.01));
      bank = smoothstep(0.55, 0.95, v);
      base += way * s;
      tail = mix(-1.0, L * 1.1, smoothstep(iC.z, 1.0, t));
    } else {
      way = ahead;
      // A jet has few squares on its way down unless they are drawn closer together there.
      float land = iE.w > 0.01 ? min(1.3 * iE.w + 1.0, 0.6 * L) / L : 0.0;
      if (land > 0.0) { v = v < 0.4 ? v / 0.4 * land : land + (v - 0.4) / 0.6 * (1.0 - land); drop = clamp(v / land, 0.0, 1.0); jet = 1.0 - smoothstep(0.55, 1.0, drop); }
      w = mix(iB.z, iB.w, iE.z > 0.99 ? v : sin(min(v / iE.z, 1.0) * 1.5708));
      s = v * L;
      since = s - land * L;
      x = u * w;
      border = w - abs(x);
      bank = smoothstep(0.6, 0.97, abs(u));
      off = right * sign(u);
      base += ahead * s + right * x;
      tail = mix(-1.0, L * 1.1, smoothstep(iC.z, 1.0, t));
    }
    float roll = textureLod(uNoise, vec2(x * 0.0375 + seed, s * 0.03 - age * iE.y * 0.03), 2.0).r;
    float crest = exp(-pow((s - reach + 0.8) / (1.1 + 0.05 * L), 2.0)) * (1.0 - smoothstep(0.75, 1.0, reach / (L * 1.06)) * 0.8);
    float h = iD.z * (0.25 + 0.75 * roll) * (0.42 + 0.58 * bank + 1.1 * crest) * smoothstep(-0.5, 2.5, s - tail) * (1.0 - 0.6 * smoothstep(0.7, 1.0, t));
    float y = 0.07 + h * up * (1.0 - jet);
    base += vec3(0.0, y, 0.0) + (way * 0.4 + off * bank * 0.35) * h * up * (1.0 - jet);
    if (jet > 0.0) {
      float turn = 3.14159 * l / n, line = iE.w * (1.0 - drop * drop), high = min(1.0, (line + 0.25) / max(w * 0.8, 0.01));
      vec3 flat3 = iA.xyz + ahead * s + vec3(0.0, line, 0.0);
      flat3 += right * x * cos(turn) + vec3(0.0, 1.0, 0.0) * x * sin(turn) * high * (0.9 + 0.2 * roll);
      base = mix(base, flat3, jet);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(base, 1.0);
    vP = vec4(x, s, border, up);
    vF = vec4(t, seed, iD.x, iD.y);
    vG = vec4(age, iE.x, reach, tail);
    vH = vec4(iE.y, crest, since, bank);
    vQ = vec3(dot(base - iA.xyz, right), dot(base - iA.xyz, ahead), jet);
    vP.w = mix(up, 0.12, jet);
    vP2 = min(1.5, 0.7 * w + 0.05);
    if (disc > 0.5) vP2 = 1.5;
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec4 vP;
  varying vec4 vF;
  varying vec4 vG;
  varying vec4 vH;
  varying vec3 vQ;
  varying float vP2;
  void main() {
    float x = vP.x, s = vP.y, l = vP.w, t = vF.x, seed = vF.y, kind = vF.z, age = vG.x, run = age * vH.x, crest = vH.y;
    float low = step(l, 0.01) * step(vQ.z, 0.02), a = 0.0, k = 0.5, gain = 1.0, cover = 1.0;
    // How much there is of it: less near the border, at the front and where the source has dried up.
    float side = clamp(vP.z / vP2, 0.0, 1.0), front = clamp((vG.z - s) / 1.8, 0.0, 1.0), back = clamp((s - vG.w) / 3.5, 0.0, 1.0);
    // Marks on the ground begin torn as well, not along a ruler.
    float open = min(min(side, front), clamp(vH.z / 2.2, 0.0, 1.0));
    float rest = 1.0 - min(side, front), dry = 1.0 - back, late = smoothstep(0.86, 1.0, t) + smoothstep(0.86, 1.0, rest);
    if (kind < 0.5) {
      vec4 n = nz(vec2(x * 0.075 + seed, s * 0.026 - run * 0.026)), m = nz(vec2(x * 0.15 - seed, s * 0.055 - run * 0.07) + (n.rr - 0.5) * 0.16);
      float body = n.a * 0.66 + m.a * 0.34 - 0.3 - l * 0.4 - rest * 0.6 - dry * (0.9 + 0.3 * l) - late + crest * 0.1;
      a = edge(body);
      k = cel(clamp(0.07 + body * 1.25 + l * 0.3 + crest * 0.16, 0.0, 1.0), 5.0) * mix(0.55, 1.0, smoothstep(0.0, 0.05, body));
      if (low > 0.5) {
        // The ground under it is burnt, and glows in its cracks for a while.
        vec4 g = nz(vQ.xy * 0.12 + seed * 3.0);
        float burnt = edge(open - 0.24 + (g.a - 0.5) * 0.5) * (1.0 - smoothstep(0.72, 1.0, t)), ember = (1.0 - smoothstep(0.03, 0.13, g.b)) * (1.0 - smoothstep(0.35, 0.95, t));
        k = mix(0.03 + ember * 0.72, k, a);
        gain = mix(mix(0.06, 1.0, smoothstep(0.1, 0.5, ember)), 1.0, a);
        a = max(a, burnt * 0.66);
      }
      gain *= 1.05;
    } else if (kind < 1.5) {
      vec4 n = nz(vec2(x * 0.075 + seed, s * 0.05 - run * 0.03)), c = nz(vec2(x * 0.15 + seed, s * 0.12 - run * 0.075) + (n.rg - 0.5) * 0.2);
      float body = 0.5 + (n.r - 0.5) * 0.75 - 0.12 - l * 0.42 - rest * 0.55 - dry * 0.8 - late * 0.8;
      a = edge(body) * mix(0.86, 0.96, l);
      float foam = 1.0 - smoothstep(0.03, 0.15, body + (c.a - 0.5) * 0.14), net = 1.0 - smoothstep(0.05, 0.15, c.b);
      k = max(cel(clamp(0.16 + (n.g - 0.5) * 0.35 + l * 0.34 + crest * 0.2, 0.0, 1.0), 5.0) + net * 0.22, foam * 0.95);
    } else if (kind < 2.5) {
      // Fibres of the picture run along u: here along the flow.
      vec4 n = nz(vec2(s * 0.022 - run * 0.03, x * 0.075 + seed)), m = nz(vec2(s * 0.05 - run * 0.065, x * 0.15 + seed * 2.0) + (n.rr - 0.5) * 0.06);
      float body = n.g * 0.62 + m.a * 0.38 - 0.4 - l * 0.26 - rest * 0.5 - dry - late + crest * 0.16;
      a = edge(body);
      k = cel(clamp(0.06 + body * 2.0 + l * 0.1 + crest * 0.12, 0.0, 1.0), 5.0);
      if (low > 0.5) {
        float shade = edge(open - 0.2 + (m.a - 0.5) * 0.5) * (1.0 - smoothstep(0.55, 1.0, t)) * (1.0 - dry);
        k = mix(0.02, k, a);
        gain = mix(0.12, 1.0, a);
        a = max(a, shade * 0.45);
      }
    } else if (kind < 3.5) {
      vec4 n = nz(vec2(s * 0.016 - run * 0.03, x * 0.075 + seed));
      float body = 0.62 + (n.g - 0.5) * 0.9 - l * 0.45 - rest * 0.8 - dry * 0.9 - late;
      a = smoothstep(0.0, 0.16, body) * mix(0.62, 0.8, l);
      k = cel(clamp(0.12 + body * 0.75 + crest * 0.25, 0.0, 1.0), 6.0);
      gain = 1.1;
    } else if (kind < 4.5) {
      float jump = floor(age * 18.0) * 0.271;
      vec2 q = vec2(x * 0.075, s * 0.06) + seed;
      float p = abs(nz(q + vec2(jump, jump * 0.7)).r - 0.5), o = abs(nz(q * 2.0 - vec2(jump * 1.3, jump)).r - 0.5);
      // It never crackles everywhere at once: the places where it does jump about.
      float here = smoothstep(0.5, 0.6, nz(vec2(x * 0.03 + jump * 3.1, s * 0.026 - jump * 1.7) + seed).r);
      float line = max(1.0 - p * 20.0, 0.8 - o * 22.0) - rest * 0.8 - dry - l * 0.2 - 1.3 * (1.0 - here);
      a = clamp(line * 1.6, 0.0, 1.0) * (1.0 - late);
      k = 0.35 + line * 0.7;
      gain = 1.15;
      if (low > 0.5) {
        float shade = edge(open - 0.2 + (nz(q).a - 0.5) * 0.5) * (1.0 - smoothstep(0.6, 1.0, t)) * 0.5;
        k = mix(0.02, k, a);
        gain = mix(0.14, 1.15, a);
        a = max(a, shade);
      }
    } else if (kind < 5.5) {
      vec4 n = nz(vec2(x * 0.075 + seed, s * 0.06 - run * 0.02)), m = nz(vec2(x * 0.15 + seed, s * 0.13 - run * 0.04));
      float body = 0.52 + (n.r - 0.5) * 0.9 + (m.r - 0.5) * 0.35 - 0.1 - l * 0.4 - rest * 0.55 - dry * 0.8 - late * 0.9;
      a = edge(body) * mix(0.8, 1.0, l);
      k = cel(clamp(0.12 + (n.r - 0.35) * 0.6 + (m.r - 0.5) * 0.35 + l * 0.38, 0.0, 1.0), 4.0) * mix(0.5, 1.0, smoothstep(0.0, 0.09, body));
    } else if (kind < 6.5) {
      vec4 n = nz(vQ.xy * 0.06 + seed), m = nz(vQ.xy * 0.13 + seed * 3.0);
      float body = min(side, front) - 0.18 + (n.a - 0.5) * 0.5 - l * (0.9 - m.r * 0.7) - late * 1.2;
      a = edge(body) * mix(0.82, 0.95, l);
      float crack = 1.0 - smoothstep(0.015, 0.07, m.b), facet = floor(m.b * 4.0) / 4.0;
      k = max(cel(clamp(0.1 + facet * 0.26 + (n.r - 0.5) * 0.4 + l * 0.3 + crest * 0.3, 0.0, 1.0), 5.0), max(crack * 0.86, 1.0 - smoothstep(0.0, 0.06, body)));
    } else {
      vec4 n = nz(vQ.xy * 0.055 + seed), m = nz(vQ.xy * 0.12 + seed * 2.0);
      float heat = 1.0 - smoothstep(0.1, 0.8, t);
      if (low > 0.5) {
        float split = (0.1 * open + 0.02) - n.b * 0.55, fine = 0.05 * open - m.b * 0.6;
        float gap = max(split, fine);
        a = max(edge(gap) * step(0.05, open), edge(open - 0.3 + (m.a - 0.5) * 0.4) * 0.42) * (1.0 - smoothstep(0.6, 1.0, t));
        k = mix(0.02, 0.25 + 0.7 * smoothstep(0.0, 0.07, gap), step(0.0, gap) * heat);
        gain = mix(0.1, 1.0, step(0.0, gap));
      } else {
        float body = m.r * 0.6 + n.r * 0.4 - 0.62 - l * 0.12 + vH.w * 0.34 + crest * 0.42 - rest * 0.45 - t * 0.55;
        a = edge(body) * 0.9;
        k = cel(clamp(0.3 + (m.r - 0.5) * 0.7 + l * 0.3, 0.0, 1.0), 4.0) * mix(0.6, 1.0, smoothstep(0.0, 0.08, body));
      }
    }
    paint(k, a * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), cover);
  }
`;

/** Sheets of cols × rows squares; the third number of a corner says which sheet it belongs to. */
function pile(cols: number, rows: number): { corners: number[]; index: number[] } {
  const one = sheet(cols, rows), corners: number[] = [], index: number[] = [], size = one.corners.length / 3;
  for (let l = 0; l < SHEETS; l++) {
    for (let i = 0; i < one.corners.length; i += 3) corners.push(one.corners[i], one.corners[i + 1], l);
    for (const i of one.index) index.push(i + l * size);
  }
  return { corners, index };
}

export const floodSpec = (cap: number): FieldSpec => ({ name: 'Anime floods', cap, order: 4.5, ...pile(20, 30), vecs: 5, vert, frag, veil: 0.86 });
