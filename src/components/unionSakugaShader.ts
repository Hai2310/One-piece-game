/**
 * The film of a joint ultimate, painted by the graphics card: three slanted panels crash in, each with the sign of its hero's strength
 * burning in the hero's own element and colours (a sign of its own for every hero and form); they are twisted into one whirl, two black-and-white frames strike, and the picture tears open on the battle.
 * It moves on twos (12 to 24 drawings a second) with flat tones and ink edges, like a hand-drawn cut.
 */
export const FILM = { second: 0.34, third: 0.68, whirl: 1.28, strike: 1.68, tear: 1.82, end: 2.2 } as const;

export const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

export const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uBlow; uniform int uStrip;
uniform vec3 uRamp[15]; uniform int uKind[3]; uniform vec3 uSeed;
out vec4 o;
const float TAU = 6.2831853;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), h = vec2(hash(i + g), hash(i + g + 7.7)); float d = length(g + h - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return vec2(a, b - a); }
float out3(float x){ x = 1. - clamp(x, 0., 1.); return 1. - x * x * x; }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

vec3 ramp(int i, float v){ v = clamp(v, 0., 1.) * 4.; int k = int(min(3., floor(v))); return mix(uRamp[i * 5 + k], uRamp[i * 5 + k + 1], v - float(k)); }
/** Flat tones with a soft step between them. */
float flat4(float v){ float s = v * 4., f = fract(s); return (floor(s) + smoothstep(.36, .62, f)) / 4.; }

/** What a hero commands, moving over the plane. */
float element(int k, vec2 p, float t){
  if (k == 0) { vec2 q = p * vec2(1.5, .85) - vec2(0., t * 1.9); q.x += .55 * (fbm(q * 1.2 + t * .3) - .5); float n = fbm(q * 1.7); return smoothstep(.22, .82, n + .16 - .13 * p.y); }
  if (k == 1) { float v = .16 * fbm(p * 1.3 + t); for (int i = 0; i < 4; i++) { float f = float(i), s = floor(t * 14. + f * 3.7), a = .5 + .9 * hash(vec2(f, s)); vec2 q = rot(a) * p; float w = q.x + .9 * (fbm(vec2(q.y * 1.6 + s, f * 9.)) - .5) - 1.6 * (hash(vec2(s, f)) - .5) * 1.7; v += .035 / (abs(w) + .024) * step(.3, hash(vec2(s, f + 5.))); } return clamp(v, 0., 1.); }
  if (k == 2) { vec2 q = rot(.62) * p; float v = .3 * fbm(vec2(q.x * .8 - t * 5., q.y * 9.)); for (int i = 0; i < 3; i++) { float f = float(i), u = fract(t * .85 + f * .37), y = q.y - (f - 1.) * .75 - .18 * q.x * q.x; v += smoothstep(.17 * (1. - u), 0., abs(y)) * smoothstep(0., .25, u) * (1. - u * .5); } return clamp(v, 0., 1.); }
  if (k == 3) { float y = p.y + .26 * sin(p.x * 2.3 + t * 3.4) + .15 * sin(p.x * 5.1 - t * 2.6); float n = fbm(vec2(p.x * 1.4 - t, y * 2.6)); return clamp(.5 * n + .55 * smoothstep(.1, 0., abs(fract(y * 1.35 + n * .7) - .5) - .06), 0., 1.); }
  if (k == 4) { vec2 c = cell(p * 2.1 + vec2(0., t * .25)); return clamp(.35 + .5 * c.x + .55 * smoothstep(.07, .0, c.y), 0., 1.); }
  if (k == 5) { float a = atan(p.y - .2, p.x), r = length(p - vec2(0., .2)), l = noise(vec2(a * 17., floor(t * 18.))); return clamp(.28 + .62 * smoothstep(.55, .8, l) * smoothstep(.35, 1.1, r) + .25 * fbm(p * 2. - t), 0., 1.); }
  if (k == 6) { float v = .34 * fbm(p * 1.1 + t * .5) + .12; for (int i = 0; i < 3; i++) { float f = float(i), s = 2.2 + f; vec2 q = p * s + vec2(t * (1. + .4 * f), t * (.8 + .3 * f)) + f * 5., g = fract(q) - .5; float h = hash(floor(q) + f); g = rot(h * TAU + t * 2.) * g; v += step(.45, h) * smoothstep(.27, .19, length(g * vec2(1., 2.1))) * (.85 - .16 * f); } return clamp(v, 0., 1.); }
  if (k == 7) { vec2 q = p * 1.25; q = rot(.7 * fbm(q + t * .35) + .25 * t) * q; return clamp(smoothstep(.25, .8, fbm(q * 1.8 + fbm(q * 2.4 - t * .8))), 0., 1.); }
  if (k == 8) { float a = atan(p.y - .3, p.x), l = noise(vec2(a * 7. + t * .7, 1.)) * .7 + noise(vec2(a * 19. - t, 4.)) * .5; return clamp(.22 + .85 * smoothstep(.45, .95, l) + .3 / (length(p - vec2(0., .3)) * 2.4 + .6), 0., 1.); }
  if (k == 9) { float v = .22 * fbm(p * 1.5 + t * .4) + .1; for (int i = 0; i < 6; i++) { float f = float(i); vec2 q = rot(f * .53 + .08 * sin(t * 3. + f)) * p; v += smoothstep(.022, 0., abs(fract(q.x * 1.3 + f * .31 + t * .22) - .5) / 1.3) * .75; } return clamp(v, 0., 1.); }
  vec2 c = cell(p * 1.6), d = cell(p * 3.7 + 4.); float beat = .6 + .4 * sin(t * 16.);
  if (k == 10) return clamp(.2 + .2 * fbm(p * 2.) + smoothstep(.09, 0., c.y) * (.55 + .4 * beat) + .4 * smoothstep(.06, 0., d.y), 0., 1.);
  vec2 q = p * 1.35 + vec2(t * .5, 0.); float n = 0.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 z = q * (1. + .45 * f) + f * 3.; float r = length(fract(z) - .5 + .16 * sin(z.yx * 3. + t)); n = max(n, (1. - .2 * f) * smoothstep(.5, .43, r) * (.6 + .4 * smoothstep(.45, .2, r))); }
  return clamp(.25 + .75 * n, 0., 1.);
}

/** A shape with n arms: \`inner\` is the depth of the notches, \`pw\` their curve (small: petals, large: thorns), \`turn\` winds it up. */
float arms(vec2 p, float n, float inner, float pw, float turn){ float r = length(p), a = atan(p.x, p.y) + turn * r, f = 1. - abs(fract(a / TAU * n) - .5) * 2.; f = 1. - f; return r - mix(inner, 1., pow(f, pw)); }
float moon(vec2 p){ return max(length(p) - .95, .86 - length(p - vec2(.34, .1))); }

/** The sign of one hero's strength, below zero inside. The seed gives every hero and form another number of arms and another wind. */
float emblem(int k, vec2 p, float seed, float t){
  float s = floor(seed * 4.), w = seed * 2. - 1.;
  if (k == 0) return arms(p + .05 * vec2(sin(p.y * 7. - t * 9.), 0.), 5. + s, .42, 1.5, 1.1 + .7 * w);
  if (k == 1) { float r = length(p), z = .3 * (abs(fract(r * 3.2 + seed) - .5) - .25); return arms(rot(z / max(.25, r)) * p, 4. + s, .16, 2.6, 0.); }
  if (k == 2) { float d = 9.; for (int i = 0; i < 3; i++) d = min(d, moon(rot(float(i) * TAU / 3. + .5 * w + t * .5) * (p * (1. + .12 * float(i))))); return d; }
  if (k == 3) return arms(p, 3. + s, .4, .8, 3.1 + w);
  if (k == 4) return min(arms(p, 6., .2, 2.4, 0.), arms(rot(TAU / 12.) * p * (1.45 + .25 * w), 6., .3, 1.6, 0.));
  if (k == 5) { vec2 a = abs(rot(.785 * step(.5, seed) + .1) * p), b = abs(rot(.785 * step(.5, seed) + .885) * p); float x = max(a.x, a.y) - .72, y = max(b.x, b.y) - .72; return s < 2. ? min(x, y) : max(x, y - .1); }
  if (k == 6) return arms(p, 5. + s, .3, .45, .35 * w);
  if (k == 7) return min(length(p) - .55, arms(p, 9. + s, .5, 1.8, 2.6 * (w < 0. ? -1. : 1.)));
  if (k == 8) return min(arms(p, 4. + s, .14, 4., 0.), arms(rot(TAU / (8. + 2. * s)) * p * 1.35, 4. + s, .2, 3., 0.));
  if (k == 9) { float n = 6. + s, r = length(p), a = fract(atan(p.x, p.y) / TAU * n) - .5, q = r * cos(a * TAU / n) / cos(3.14159 / n); return max(r - 1., min(abs(a) * r * TAU / n - .022, abs(fract(q * 3.5 + .5 * seed) - .5) / 3.5 - .02)); }
  if (k == 10) { vec2 c = cell(p * (2. + .4 * s) + seed * 9.); return max(length(p) - .92, .07 - c.y); }
  return min(length(p) - .42, max(arms(p, 7. + s, .5, .9, -1.8 * (w < 0. ? -1. : 1.)), .52 - length(p)));
}
float seedOf(int i){ return i == 0 ? uSeed.x : i == 1 ? uSeed.y : uSeed.z; }

/** One panel: the sign before its element. \`p\` from the middle of the panel, \`age\` since it came. */
vec3 panel(int i, vec2 p, float age, float t, float half_){
  float seed = seedOf(i), side = i == 1 ? -1. : 1., hit = exp(-age * 9.), big = uStrip == 1 ? .86 : .62;
  vec2 shake = .06 * hit * vec2(sin(t * 91.), cos(t * 77.)), at = p + shake - vec2(0., uStrip == 1 ? 0. : .16);
  float v = element(uKind[i], p * (uStrip == 1 ? .8 : 1.15) + float(i) * 7.3, t);
  vec3 c = ramp(i, flat4(v * .6));
  // Rings of pressure leave the sign, one after the other.
  float r = length(at), wave = fract(age * 1.7), ring = abs(r - .5 - 1.5 * wave);
  c = mix(c, ramp(i, .75), smoothstep(.09 * (1. - wave), .06 * (1. - wave), ring + .05 * noise(at * 6.)) * .8);
  // The sign: slams in from very large, turns slowly, breathes with the element inside it.
  vec2 q = rot(side * (.1 + .34 * age + 1.6 * hit)) * at / (big * (1. + 1.7 * hit + .05 * sin(t * 13.)));
  float d = emblem(uKind[i], q, seed, t), in_ = element(uKind[i], q * 1.5 + float(i) * 3., t * 1.4);
  float glow = smoothstep(.55, 0., d) * (.55 + .25 * noise(q * 5. - t * 3.));
  c = mix(c, ramp(i, .62), flat4(glow) * .85);
  c = mix(c, vec3(.02, .012, .035), smoothstep(.085, .06, d));
  float body = .5 + .45 * in_ + .28 * smoothstep(-.02, -.3, d) + .16 * (q.y - q.x);
  c = mix(c, ramp(i, flat4(clamp(body, .3, 1.))), smoothstep(.012, -.012, d));
  c = mix(c, uRamp[i * 5 + 4], smoothstep(-.02, -.035, d) * smoothstep(-.085, -.07, d) * step(0., q.y - q.x * .6));
  // The element licks over the lower part and the sides.
  float fore = element(uKind[i], p * 1.7 + vec2(3.1, float(i) * 3.), t * 1.35), low = smoothstep(-.35, -1.05, p.y) + .7 * smoothstep(.55 * half_, 1.1 * half_, abs(p.x));
  c = mix(c, ramp(i, flat4(.4 + .5 * fore)), smoothstep(.56, .64, fore * (.5 + .62 * clamp(low, 0., 1.))) * .9);
  // Lines of speed that run toward the sign, redrawn every other frame.
  float an = atan(at.y, at.x), l = noise(vec2(an * 26., floor(t * 12.) * 3.1 + float(i)));
  c = mix(c, uRamp[i * 5 + 4], smoothstep(.7, .8, l) * smoothstep(.85, 1.5, r) * .8);
  // The blow of its entrance: two flat tones.
  if (age < .085) c = mix(vec3(.02), uRamp[i * 5 + 3], step(.36, dot(c, vec3(.3, .59, .11))));
  return c;
}

void main(){
  float asp = uRes.x / uRes.y, t = uT, tt = floor(t * 24.) / 24.;
  vec2 q0 = (gl_FragCoord.xy / uRes * 2. - 1.) * vec2(asp, 1.), q = q0;
  bool strip = uStrip == 1;
  // ───── the last blow, long after the film: ink and light round the middle of the screen, two drawings only ─────
  if (t > ${FILM.end.toFixed(2)}) {
    float u = t - uBlow; if (u < 0. || u > .2 || strip) { o = vec4(0.); return; }
    float r = length(q0 * vec2(.62, 1.)), an = atan(q0.y, q0.x), fr = floor(u * 20.), l = noise(vec2(an * 21., fr * 7.)) * .65 + noise(vec2(an * 55., fr * 3.)) * .4;
    float a = smoothstep(.0, .1, r - .72 - .75 * l * (1. - u * 2.));
    vec3 c = mod(fr, 2.) < 1. ? vec3(.02, .01, .04) : ramp(int(mod(floor((an + 3.1416) / TAU * 9.), 3.)), .8);
    a *= 1. - u / .2 * .55; o = vec4(c * a, a); return;
  }
  // ───── the whirl ─────
  float w = strip ? 0. : clamp((t - ${FILM.whirl}) / ${(FILM.strike - FILM.whirl).toFixed(2)}, 0., 1.), rad = length(q);
  if (w > 0.) { q = rot(w * w * 5.5 / (rad + .28)) * q * (1. + .9 * w * w); }
  float K = strip ? .5 : .22, A = asp + K, x = q.x - q.y * K;
  float e1 = out3((t - ${FILM.second}) / .16), e2 = out3((t - ${FILM.third}) / .16);
  float b1 = mix(mix(A, 0., e1), -A / 3., e2), b2 = mix(A, A / 3., e2);
  if (strip) { b1 = -A / 3.; b2 = A / 3.; }
  int i = x < b1 ? 0 : x < b2 ? 1 : 2;
  if (w > 0.) { float m = mod(x + A, 2. * A) - A; i = m < b1 ? 0 : m < b2 ? 1 : 2; x = m; }
  float L = i == 0 ? -A : i == 1 ? b1 : b2, R = i == 0 ? b1 : i == 1 ? b2 : A, mid = .5 * (L + R), half_ = max(.3, .5 * (R - L));
  float born = strip ? float(i) * .09 : i == 0 ? 0. : i == 1 ? ${FILM.second} : ${FILM.third};
  vec3 c = panel(i, vec2(x - mid + (strip ? 0. : 0.), q.y), max(0., t - born), tt, half_);
  // Ink between the panels, thick and torn, with a hot line along it.
  float d = min(i == 0 ? 9. : x - L, i == 2 ? 9. : R - x), ink = .03 + .03 * noise(vec2(q.y * 7., tt * 9.));
  c = mix(uRamp[i * 5 + 3], c, smoothstep(ink + .012, ink + .035, d)); c = mix(vec3(.015, .01, .03), c, smoothstep(ink, ink + .012, d));
  c *= 1. - .55 * smoothstep(.55, 1.05, -q0.y) * (1. - w);
  if (strip) {
    float a = smoothstep(0., .02, (out3(t / .2) * (asp + 1.2) - abs(q0.x - q0.y * K))) * (1. - smoothstep(1.78, 1.98, t - .12 * (q0.x / asp)));
    float rim = smoothstep(.93, .87, abs(q0.y) + .05 * noise(vec2(q0.x * 4., tt * 6.))) * smoothstep(0., .06, asp - .55 - abs(q0.x - q0.y * K));
    c = mix(vec3(.02, .01, .04), c, rim); o = vec4(c * a, a); return;
  }
  if (w > 0.) {
    // Three arms of three elements wind into one light.
    float an = atan(q0.y, q0.x) + 6. * w * w / (rad + .3); int k = int(mod(floor((an / TAU + 2.) * 3.), 3.));
    float v = element(uKind[k], vec2(an * 1.6, rad * 2.2 + tt * 5.), tt);
    c = mix(c, ramp(k, flat4(.2 + .8 * v)), smoothstep(.15, .85, w) * .88);
    float core = .16 + .85 * w * w * w; vec3 hot = (uRamp[4] + uRamp[9] + uRamp[14]) / 3.;
    c = mix(c, ramp(k, .86), smoothstep(core * 1.5, core * 1.2, rad + .06 * noise(vec2(an * 5., tt * 20.)))); c = mix(c, hot, smoothstep(core, core * .85, rad + .05 * noise(vec2(an * 7., tt * 22.))));
  }
  // The very first drawing: a cut across a black picture opens into the first panel.
  float open = out3(t / .17), slit = abs(q0.y * .97 + q0.x * .24); float gate = smoothstep(0., .02, open * (1.35 + .24 * asp) - slit); float alpha = max(gate, smoothstep(0., .06, t) * .82);
  c = mix(vec3(.015, .01, .03), c, gate); c = mix(vec3(1.), c, clamp(smoothstep(0., .035, abs(open * (1.35 + .24 * asp) - slit)) + step(.17, t), 0., 1.));
  // ───── two frames of nothing but ink ─────
  if (t > ${FILM.strike}) {
    float an = atan(q0.y, q0.x), fr = floor((t - ${FILM.strike}) / .048), l = noise(vec2(an * 24., fr * 5.)) * .6 + noise(vec2(an * 71., fr * 9.)) * .4, burst = step(.42 + .1 * fr, rad * .62 + .5 * (l - .5));
    vec2 z = vec2(q0.x - q0.y * K, q0.y); int j = z.x < -A / 3. ? 0 : z.x < A / 3. ? 1 : 2; vec2 u = vec2(z.x - (float(j) - 1.) * A * .6667, z.y - .1);
    float two = step(emblem(uKind[j], u / .8, seedOf(j), 0.), 0.);
    if (fr < 1.) c = vec3(1. - burst); else if (fr < 2.) c = mix(uRamp[j * 5 + 3], vec3(.01), 1. - two); else c = mix(vec3(.01, 0., .03), ramp(j, .9), burst);
    alpha = 1.;
  }
  // ───── the picture tears open on the battle ─────
  if (t > ${FILM.tear}) {
    float u = (t - ${FILM.tear}) / ${(FILM.end - FILM.tear).toFixed(2)}, an = atan(q0.y, q0.x), l = noise(vec2(an * 9., 3.)) * .7 + noise(vec2(an * 27., floor(t * 18.))) * .35, r = rad / (1. + .4 * asp);
    float hole = out3(u) * 1.75 - .28 + .3 * l * u, g = r - hole; int k = int(mod(floor((an / TAU + 1.) * 9.), 3.));
    alpha = smoothstep(0., .015, g); c = g < .07 ? uRamp[k * 5 + 4] : g < .2 ? ramp(k, .62) : g < .3 ? ramp(k, .3) : mix(vec3(.01, 0., .03), ramp(k, .2), .5 * l);
  }
  o = vec4(c * alpha, alpha);
}`;
