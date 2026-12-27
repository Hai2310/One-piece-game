import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/** What a stroke through the air is drawn with. */
export const Stroke = {
  /** A clean blade: burning edge, brushed body. */ Blade: 0,
  /** Wet ink: torn, dark, heavy. */ Ink: 1,
  Flame: 2, Water: 3,
  /** Only thin lines of air. */ Wind: 4,
  /** Three or four rips side by side. */ Claw: 5,
  /** A blade that crackles. */ Volt: 6,
} as const;
export type StrokeKind = (typeof Stroke)[keyof typeof Stroke];

const vert = VERT_HEAD + /* glsl */ `
  attribute vec4 iA; // middle, birth
  attribute vec4 iB; // velocity, life
  attribute vec4 iC; // yaw, pitch, roll, sweep (its sign is the way it is drawn)
  attribute vec4 iD; // radius at birth and at the end, width as a share of it, stroke
  attribute vec4 iE; // ramp, generation + seed, turn, strength
  attribute vec4 iF; // share of its life until it is fully drawn, until it starts to go, drag, turning speed
  varying vec2 vU;
  varying vec4 vF; // t, seed, stroke, ramp
  varying vec4 vG; // age, strength, drawn until, goes from
  varying float vLong;
  void main() {
    float age = uTime - iA.w, t = age / max(iB.w, 0.001);
    if (age < 0.0 || t >= 1.0 || iE.y < uGen) { gl_Position = GONE; return; }
    float u = position.x, v = position.y, cp = cos(iC.y), drag = max(iF.z, 0.001);
    vec3 F = vec3(sin(iC.x) * cp, sin(iC.y), cos(iC.x) * cp), R0 = vec3(cos(iC.x), 0.0, -sin(iC.x)), U0 = cross(F, R0);
    vec3 R = cos(iC.z) * R0 + sin(iC.z) * U0, N = cross(F, R);
    float th = (u - 0.5) * iC.w + iE.z + iF.w * age, cs = cos(th), sn = sin(th);
    float r = mix(iD.x, iD.y, easeOut(t, 2.6));
    vec3 radial = F * cs + R * sn;
    vec3 p = iA.xyz + iB.xyz * ((1.0 - exp(-drag * age)) / drag) + radial * r;
    vec3 eye = normalize(cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz), side = cross(R * cs - F * sn, eye);
    side = normalize(side + radial * 0.0001);
    if (dot(side, radial) > 0.0) side = -side;
    // Seen from its edge a stroke would vanish: there it turns to the camera like a ribbon.
    vec3 inward = normalize(mix(side, -radial, smoothstep(0.12, 0.6, abs(dot(N, eye)))));
    float full = pow(max(sin(3.14159 * u), 0.0), 0.55) * mix(0.5, 1.0, smoothstep(0.0, 0.7, u));
    p += inward * (1.0 - v) * iD.z * r * full;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vU = vec2(u, v);
    vF = vec4(t, fract(iE.y), iD.w, iE.x);
    vG = vec4(age, iE.w, max(iF.x, 0.001), iF.y);
    vLong = abs(iC.w) / max(iD.z, 0.05) * 0.16;
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec2 vU;
  varying vec4 vF;
  varying vec4 vG;
  varying float vLong;
  void main() {
    float u = vU.x, v = vU.y, t = vF.x, seed = vF.y, kind = vF.z, age = vG.x;
    float head = clamp(t / vG.z, 0.0, 1.0) * 1.08, gone = smoothstep(vG.w, 1.0, t);
    if (u > head) discard;
    float lead = smoothstep(head - 0.4, head, u) * (1.0 - smoothstep(vG.z, vG.z * 1.8, t));
    vec4 f = nz(vec2(u * vLong - age * 0.7, v * 0.42 + seed)), n = nz(vec2(u * vLong * 0.8 + seed * 3.0 - age * 1.1, v * 0.36 + seed));
    float tips = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.95, 1.0, u));
    float k, a, cover = 1.0, gain = 1.0;
    // Old strokes break up from their beginning toward the head, and from the inside out.
    float eat = gone * (1.45 - u * 0.35) + (1.0 - u) * 0.16;
    if (kind < 0.5 || kind > 5.5) {
      float body = v * 1.1 + (f.g - 0.5) * 0.85 - 0.3 - eat;
      a = edge(body);
      k = 0.12 + 0.5 * pow(v, 1.4) + (f.g - 0.5) * 0.35 + lead * 0.3;
      // A thin dark line sets the burning edge off from the body.
      k -= 0.3 * smoothstep(0.74, 0.79, v) * (1.0 - smoothstep(0.8, 0.85, v));
      k = mix(cel(clamp(k, 0.0, 1.0), 6.0), 1.0, smoothstep(0.84, 0.9, v));
      a *= mix(0.8, 1.0, smoothstep(0.5, 0.9, v));
      gain = 1.05 + 0.15 * smoothstep(0.84, 0.9, v);
      if (kind > 5.5) {
        float zig = abs(nz(vec2(u * vLong * 1.3 + seed * 7.0, seed + floor(age * 22.0) * 0.37)).r - v) ;
        float arc = 1.0 - smoothstep(0.02, 0.07, zig);
        k = max(k, arc);
        a = max(a, arc * (1.0 - gone));
      }
    } else if (kind < 1.5) {
      float body = v * 0.9 + (f.g - 0.5) * 1.25 - 0.16 - eat * 1.1;
      a = edge(body);
      k = cel(clamp(0.1 + body * 0.75 + (n.r - 0.5) * 0.25, 0.0, 1.0), 4.0) + 0.75 * smoothstep(0.88, 0.95, v) + lead * 0.2;
    } else if (kind < 2.5) {
      float body = v * 1.25 + (n.a - 0.6) * 1.15 - 0.34 - eat * 1.15;
      a = edge(body);
      k = cel(clamp(body * 0.95 + 0.06 + lead * 0.25 - gone * 0.3, 0.0, 1.0), 5.0);
      gain = 1.08;
    } else if (kind < 3.5) {
      vec4 c = nz(vec2(u * vLong * 1.5 - age * 0.9, v * 0.5 + seed));
      float body = v * 1.15 + (n.r - 0.5) * 0.7 - 0.24 - eat;
      a = edge(body);
      float foam = smoothstep(0.7, 0.86, v + (c.a - 0.5) * 0.35), net = 1.0 - smoothstep(0.05, 0.16, c.b);
      k = max(cel(clamp(0.16 + body * 0.42 + (f.g - 0.5) * 0.24, 0.0, 1.0), 5.0) + net * 0.16, foam);
      k = max(k, 1.0 - smoothstep(0.0, 0.07, body));
    } else if (kind < 4.5) {
      float lines = smoothstep(0.62, 0.72, f.g + (v - 0.6) * 0.35 - eat * 0.6) + 0.9 * smoothstep(0.9, 0.95, v) * step(eat * 0.7, f.g);
      a = min(lines, 1.0) * smoothstep(0.0, 0.25, v);
      k = 0.4 + 0.5 * v;
      cover = 0.8;
    } else {
      float row = v * 3.999, id = floor(row), x = abs(fract(row) - 0.5) * 2.0, off = 0.09 * id;
      float span = smoothstep(0.02 + off, 0.3 + off, u) * (1.0 - smoothstep(0.86 - off * 0.4, 1.0, u));
      float body = span * 0.86 - x + (f.g - 0.5) * 0.4 - eat * 0.9;
      a = edge(body);
      k = cel(clamp(0.15 + body * 1.2 + lead * 0.25, 0.0, 1.0), 5.0);
      gain = 1.08;
    }
    paint(k, a * tips * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), cover);
  }
`;

export const arcSpec = (cap: number): FieldSpec => ({ name: 'Anime strokes', cap, order: 8, ...sheet(28, 3), vecs: 6, vert, frag, veil: 0.45 });
