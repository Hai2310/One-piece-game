import { FRAG_HEAD, sheet, VERT_HEAD, type FieldSpec } from './field';

/**
 * A torrent with a real body: a great tube that breaks out of a mouth or a hand, swells to its full girth and rushes along the
 * ground to its end. `iC.w` counts the generation like everywhere else. The heart is nearly white-hot, the skin of it is torn into
 * the element; the head of it is a blunt wave, and when the source dries up its tail runs after it.
 */
const vert = VERT_HEAD + /* glsl */ `
  uniform sampler2D uNoise;
  attribute vec4 iA; // the mouth, birth
  attribute vec4 iB; // yaw, length, girth at the mouth, full girth
  attribute vec4 iC; // life, share of it until the head arrives, share at which the source dries up, generation + seed
  attribute vec4 iD; // element, ramp, height of the mouth above the ground, how flat it lies (1: as tall as wide)
  attribute vec4 iE; // strength, speed of the flow, share of the length at which it is as wide as it gets, how far it winds round itself
  varying vec4 vP; // round and along in metres, along (0 to 1), facing
  varying vec4 vF; // t, seed, element, ramp
  varying vec4 vG; // age, strength, how near the head, how much the tail has left of it
  varying vec2 vH; // speed, girth here
  void main() {
    float age = uTime - iA.w, t = age / max(iC.x, 0.001);
    if (age < 0.0 || t >= 1.0 || iC.w < uGen) { gl_Position = GONE; return; }
    float L = iB.y, seed = fract(iC.w), th = position.x * 6.2831853, v = position.y, h = iD.z;
    vec3 ahead = vec3(sin(iB.x), 0.0, cos(iB.x)), right = vec3(ahead.z, 0.0, -ahead.x);
    float reach = L * easeOut(t / max(iC.y, 0.01), 1.6), tail = mix(-0.35, 1.25, smoothstep(iC.z, 1.0, t)) * L, s = v * min(reach, L);
    float open = iE.z > 0.99 ? s / L : sin(min(s / (L * iE.z), 1.0) * 1.5708), R = mix(iB.z, iB.w, open);
    // The head of it swells and is round; behind the source it thins out.
    float head = clamp((reach - s) / max(0.9 * R, 0.01), 0.0, 1.0), blunt = sqrt(1.0 - (1.0 - head) * (1.0 - head)), left = smoothstep(0.0, 0.28 * L, s - tail);
    float c = cos(th), k = sin(th);
    // A travelling compression wave. The two tubes move at different speeds.
    float crest = max(0.0, cos(0.84 * s - age * iE.y * 0.48));
    float beat = 0.985 + 0.095 * crest * crest * crest * crest;
    float lick = textureLod(uNoise, vec2(position.x * 2.0 + seed, s * 0.035 - age * iE.y * 0.028), 1.0).a - 0.45;
    float r = R * blunt * beat * mix(0.12, 1.0, left) * (1.0 + 0.34 * lick * smoothstep(0.0, 0.2, open));
    float land = clamp(s / max(min(1.4 * h + 1.5, 0.7 * L), 0.01), 0.0, 1.0), flat3 = mix(1.0, iD.w, open);
    float axis = mix(0.0, 0.34 * R * flat3 - h, land * land * (3.0 - 2.0 * land));
    vec3 p = iA.xyz + ahead * s + right * c * r;
    p.y = max(p.y + axis + k * r * flat3, iA.y - h + 0.1);
    vec3 n = normalize(right * c * flat3 + vec3(0.0, k, 0.0) + ahead * (1.0 - blunt) * 1.4), eye = normalize(cameraPosition - (modelMatrix * vec4(p, 1.0)).xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vP = vec4(position.x, s, s / L, dot(n, eye));
    vF = vec4(t, seed, iD.x, iD.y);
    vG = vec4(age, iE.x, 1.0 - head, left);
    vH = vec2(iE.y, iE.w);
  }
`;

const frag = FRAG_HEAD + /* glsl */ `
  varying vec4 vP;
  varying vec4 vF;
  varying vec4 vG;
  varying vec2 vH;
  void main() {
    if (vP.w <= 0.0) discard;
    float s = vP.y, seed = vF.y, kind = vF.z, run = vG.x * vH.x, face = vP.w, a, k, gain = 1.05;
    // It winds round itself while it runs.
    float round = vP.x * 3.0 + s * vH.y;
    vec4 n = nz(vec2(round + seed, s * 0.021 - run * 0.021)), m = nz(vec2(round * 2.0 - seed, s * 0.05 - run * 0.06) + (n.rr - 0.5) * 0.12);
    vec4 q = nz(vec2(s * 0.018 - run * 0.026, round * 0.5 + seed));
    float thin = (1.0 - vG.w) * 0.8 + smoothstep(0.86, 1.0, vF.x);
    if (kind < 0.5) {
      // Fire: tongues at the skin, glowing cloth inside, a hot heart along the middle.
      float body = 0.1 + 1.02 * face + (n.a - 0.5) * 0.85 + (m.a - 0.5) * 0.4 - 0.32 - thin + 0.12 * vG.z;
      a = edge(body);
      k = cel(clamp(0.04 + body * 0.72 + (q.g - 0.5) * 0.42 + 0.14 * vG.z, 0.0, 1.0), 6.0) * mix(0.5, 1.0, smoothstep(0.0, 0.07, body));
    } else if (kind < 1.5) {
      // Water: rolled cords with nets of foam.
      float body = 0.2 + face + (n.r - 0.5) * 0.7 - 0.28 - thin;
      a = edge(body) * 0.94;
      float foam = 1.0 - smoothstep(0.03, 0.2, body + (m.a - 0.5) * 0.2), net = 1.0 - smoothstep(0.05, 0.16, m.b);
      k = max(cel(clamp(0.1 + body * 0.36 + (q.g - 0.5) * 0.5, 0.0, 1.0), 5.0) + net * 0.24, max(foam, vG.z * 0.8));
    } else {
      // Light: fibres that race along, clean bands round a white heart.
      float body = 0.16 + 1.05 * face + (q.g - 0.5) * 0.75 + (m.g - 0.5) * 0.25 - 0.3 - thin;
      a = smoothstep(0.0, 0.07, body);
      k = cel(clamp(0.05 + body * 0.62 + 0.16 * vG.z, 0.0, 1.0), 6.0);
      gain = 1.05;
    }
    // Two broken strands of the original palette roll around the rim. Fade them at grazing pixels.
    float phase = 6.2831853 * (2.0 * vP.x + 0.047 * s - 0.041 * run + 0.19 * m.r);
    float filament = smoothstep(0.79, 0.98, cos(phase)) * (1.0 - smoothstep(0.28, 0.88, face));
    k = mix(k, 0.86, 0.58 * filament * (1.0 - smoothstep(0.6, 2.4, fwidth(phase))));
    paint(k, a * min(vG.y, 1.0), vF.w, gain * max(vG.y, 1.0), 1.0);
  }
`;

export const Jet = { Flame: 0, Water: 1, Light: 2 } as const;
export type JetKind = (typeof Jet)[keyof typeof Jet];

export const jetSpec = (cap: number): FieldSpec => ({ name: 'Anime jets', cap, order: 4.8, ...sheet(28, 34), vecs: 5, vert, frag, veil: 0.9 });
