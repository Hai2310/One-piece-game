import type { AnimeFx } from './AnimeFx';
import { Stroke } from './arcs';
import { Line } from './bolts';
import type { Boom } from './brushes';
import { about, Cast, CLEAR, rnd, TAU, type CastSpec } from './cast';
import { Mark } from './ground';
import type { Cue } from './moves';
import { Puff, type PuffKind } from './puffs';
import { Form, Shell } from './shells';
import { Stuff } from './solids';
import { stepOff } from './signs';

const { sin, cos, min, max, hypot, ceil, sqrt } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));

/** The ground an ultimate strikes, and when. */
export interface UltZone {
  shape: 'circle' | 'line' | 'cone' | 'ring';
  motion: 'cast' | 'dash' | 'flight';
  radius: number;
  range: number;
  /** Metres it strikes past the point it is aimed at. */
  tail?: number;
  /** Half the breadth of a cone where it begins. */
  mouth?: number;
  /** Seconds until the first blow; then `beats` blows, `gap` seconds apart. */
  windup: number;
  beats: number;
  gap: number;
  /** A ray that goes on burning from the first blow to the last. */
  stream?: boolean;
}
export interface UltSpec extends Omit<CastSpec, 'slot' | 'startup' | 'active' | 'tier' | 'radius' | 'size' | 'zone'> {
  zone: UltZone;
  /** Seconds of it that are already over: a cast this machine heard of late. */
  late?: number;
  /** 2 and up: a further press of the same ultimate. */
  stage?: number;
  /** More places the same blow strikes. */
  also?: { x: number; z: number }[];
  /** Nobody here sees the hero: only the ground that is struck is drawn. */
  hidden?: boolean;
  /** Where the hero is after a part of the wind-up, when the ultimate carries it across the field. */
  path?: (part: number) => { x: number; y: number; z: number };
}

// ───── timing ─────
/** Plays a move without drawing it, to learn when its blows land. */
class Rehearsal extends Cast {
  airborne = false;
  first = Infinity;
  main = Infinity;
  /** Size of the largest burst. */
  top = 0;
  override pop(): void { this.first = min(this.first, this.age); }
  override boom(_x: number, _y: number, _z: number, s: number): void {
    if (this.age + 1e-6 >= this.firstArrival) this.airborne = true;
    this.pop();
    if (s > this.top * 1.02) { this.top = s; this.main = this.age; }
  }
}
const NOTHING = (() => { const none = () => {}, led = () => ({ to: none, size: none, end: none }); return { low: false, eye: { x: 0, y: 30, z: 30 }, n: (n: number) => n, puff: none, arc: none, shell: none, mark: none, spike: none, lance: none, chunk: none, line: none, spirit: none, flood: none, jet: none, orb: led, rider: led, reins: led, stream: led } as unknown as AnimeFx; })();
export function rehearse(cue: Cue, s: CastSpec, startup: number, active: number, until: number, path?: (t: number) => { x: number; y: number; z: number }, hurry = 1): Rehearsal {
  const o = s.from ?? s.at, at = { x: o.x, y: s.at.y, z: o.z }, r = new Rehearsal(NOTHING, { ...s, at, contact: undefined, hand: undefined, mouth: undefined, aim: undefined, prey: undefined, startup, active });
  r.hurry = hurry;
  cue(r);
  for (let t = 0; t < until; t += 1 / 60) {
    if (path) Object.assign(at, path(t));
    if (!r.step(1 / 60)) break;
  }
  return r;
}
interface Timing { airborne: boolean; startup: number; active: number; hurry: number; top: number }
const known = new WeakMap<Cue, Map<string, Timing>>();

/** When a move has to begin, and how long it must go on, for its blows to land with the harm it does. */
export function timing(cue: Cue, s: CastSpec, windup: number, hold: number, path?: UltSpec['path']): Timing {
  const o = s.from ?? s.at, far = Math.round(hypot(s.to.x - o.x, s.to.z - o.z)), key = `${far}|${windup}|${hold}|${s.size}`;
  let seen = known.get(cue);
  if (!seen) known.set(cue, seen = new Map());
  const old = seen.get(key);
  if (old) return old;
  const play = (startup: number, active: number): Rehearsal => rehearse(cue, s, startup, active, windup + hold + 2.5, path && ((t) => path(t / windup)));
  const span = max(hold, 0.3), blow = (r: Rehearsal) => (hold ? r.first : r.main), quick = play(0, span);
  const soonest = blow(quick), slope = (blow(play(windup, span)) - soonest) / windup;
  const out: Timing = { airborne: quick.airborne, startup: windup * 0.85, active: span, hurry: 1, top: quick.top };
  if (Number.isFinite(soonest) && Number.isFinite(slope)) {
    out.startup = slope > 0.2 ? (windup - soonest) / slope : windup - soonest;
    if (out.startup < 0.04) { out.startup = 0.04; out.hurry = clamp((windup - 0.04) / max(0.05, soonest), 0.35, 1); }
    if (hold) {
      const end = play(out.startup, span).main, per = (end - play(out.startup, span * 0.8).main) / (span * 0.2);
      if (per > 0.3) out.active = clamp(span + (windup + hold - end) / per, 0.2, span * 1.4);
    }
  }
  if (seen.size > 40) seen.clear();
  seen.set(key, out);
  return out;
}

const struck = new WeakMap<Cue, Map<string, { startup: number; hurry: number; airborne: boolean }>>();
/** When a Q or an E has to begin for its blow to fall at the end of the wind-up, together with the harm. Of a whole row of blows it is the first. */
export function onTime(cue: Cue, s: CastSpec): { startup: number; hurry: number; airborne: boolean } {
  const o = s.from ?? s.at, W = max(0.05, s.startup), key = `${Math.round(hypot(s.to.x - o.x, s.to.z - o.z))}|${W.toFixed(2)}|${s.active.toFixed(1)}`;
  let seen = struck.get(cue);
  if (!seen) struck.set(cue, seen = new Map());
  const old = seen.get(key);
  if (old) return old;
  const until = W + s.active + 2.5, quick = rehearse(cue, s, 0, s.active, until), blow = quick.main - quick.first > 0.2 ? 'first' : 'main', soonest = quick[blow];
  const slope = (rehearse(cue, s, W, s.active, until)[blow] - soonest) / W, out = { startup: s.startup, hurry: 1, airborne: quick.airborne };
  if (Number.isFinite(soonest) && Number.isFinite(slope)) {
    out.startup = slope > 0.2 ? (W - soonest) / slope : W - soonest;
    if (out.startup < 0.03) { out.startup = 0.03; out.hurry = clamp((W - 0.03) / max(0.05, soonest), 0.4, 1); }
  }
  if (seen.size > 40) seen.clear();
  seen.set(key, out);
  return out;
}

// ───── before the blow ─────
/** The hero draws its strength together: the ground trembles, its element climbs round it and runs into the hand. */
function gatherUp(c: Cast, W: number): void {
  const { fx, b } = c, h = c.s.height, k = clamp(h / 2.6, 0.9, 2.2), still = c.s.zone?.motion === 'cast', x = c.x, z = c.z, g = max(c.floor(x, z), c.y);
  if (W > 0.6) fx.mark(Mark.Rays, b.spark, x, g, z, 0.8 * k, 2.5 * k, 0.32);
  fx.mark(Mark.Wave, b.tone, x, g, z, 2.6 * k, 0.8 * k, max(0.25, W * 0.7));
  if (still) fx.mark(Mark.Glow, b.tone, x, g, z, 0.9 * k, 2.1 * k, W + 0.12, { power: 0.75, hold: 0.85 });
  c.dust(x, z, 0.8 * k);
  // Strokes that climb the body, tighter and faster.
  const turns = clamp(Math.round(W / 0.13), 1, 7);
  c.each(turns, 0.02, W * 0.78, (i, u) => fx.arc(b.stroke, i % 3 === 2 ? b.spark : b.tone, c.x, max(c.y, g) + (0.08 + 0.8 * u) * h, c.z, rnd() * TAU, (1.75 - 0.75 * u) * k, (1.2 - 0.6 * u) * k, 4.6, 0.32,
    { width: 0.3, draw: 0.34, hold: 0.45, spin: 8 + 5 * u, roll: about(0.2), vy: 1.6 }));
  c.each(ceil(W * 24), 0, W * 0.86, (i, u) => {
    const a = i * 2.4 + about(0.5), r = (1.75 - 0.95 * u) * k, y = max(c.y, g);
    c.shed(c.x + sin(a) * r, y + 0.1 + rnd() * 0.5 * h * u, c.z + cos(a) * r, cos(a) * 3.4 - sin(a) * 1.6, 2.6 + 4 * u, -sin(a) * 3.4 - cos(a) * 1.6, (0.62 + 0.3 * u) * k);
  });
  if (still && W > 0.65) {
    // What lies on the ground loses its weight.
    for (let i = fx.n(8); i-- > 0;) {
      const a = rnd() * TAU, r = (0.9 + rnd() * 1.1) * k, T = W * (0.55 + rnd() * 0.4);
      fx.chunk(b.solid?.[0] ?? Stuff.Rock, b.solid?.[1] ?? 'stone', x + sin(a) * r, g, z + cos(a) * r, 0, (0.7 + rnd() * 1.2) * k / T, 0, (0.12 + rnd() * 0.16) * k, T, { g: 0, spin: 2.5, hold: 0.9, delay: W - T });
    }
    fx.shell(b.wall === Shell.Film || b.wall === Shell.Glass || b.wall === Shell.Threads ? Shell.Skirt : b.wall, Form.Crown, b.tone, x, g, z, 0.8 * k, 1.1 * k, 0.35 * h, 1.05 * h, W + 0.1, { top: 1.3, hold: 0.8, rep: 4, twist: 0.8, power: 0.6 });
  }
  c.at(W * 0.22, () => c.gather(c.hand(), 1.15 * k, W * 0.68, 12));
  if (b.volt) c.each(max(2, Math.round(W * 5)), W * 0.15, W * 0.7, () => c.crawl(2, c.x, max(c.y, g) + 0.45 * h, c.z, 1.5 * k, b.volt!, 0.15 * k));
  // One breath of silence, a glint, and it goes.
  c.at(W - 0.13, () => {
    const p = c.hand();
    fx.puff(Puff.Glint, b.spark, p.x, p.y, p.z, 0, 0, 0, 0.24, 3 * k, 0.5 * k, { near: 1, spin: 5 });
    fx.arc(Stroke.Blade, b.spark, p.x, p.y, p.z, rnd() * TAU, 1.5 * k, 0.35 * k, TAU * 0.95, 0.2, { width: 0.16, draw: 0.1, roll: about(0.5), pitch: about(0.4) });
  });
}

/** The hero crosses the field: its element is torn out behind it, on the ground or in the air. */
function travel(c: Cast, W: number): void {
  const { fx, b } = c, h = 0.42 * c.s.height, k = clamp(c.s.height / 2.6, 0.9, 2.2);
  let px = c.x, py = c.y, pz = c.z, run = 0, last = [px, py, pz], old = last;
  c.each(ceil(W / 0.03), 0, W, (i) => {
    const step = hypot(c.x - px, c.y - py, c.z - pz);
    if (step < 0.12) return;
    if (!run++) stepOff(c, false);
    const vx = (c.x - px) / step, vy = (c.y - py) / step, vz = (c.z - pz) / step;
    for (let j = fx.n(3); j-- > 0;) { const u = rnd(); c.shed(px + (c.x - px) * u + about(0.45) * k, py + (c.y - py) * u + h + about(0.7) * k, pz + (c.z - pz) * u + about(0.45) * k, -vx * 3, 0.3 - vy * 2, -vz * 3, 0.95 * k); }
    // Long strokes, each beginning in the middle of the one before.
    if (hypot(c.x - last[0], c.y - last[1], c.z - last[2]) > 1.5 * k) { fx.line(Line.Ray, b.tone, old[0], old[1] + h, old[2], c.x, c.y + h, c.z, 0.5 * k, 0.34, { reach: 0.05, tip: 1.15, hold: 0.2, power: 0.75 }); old = last; last = [c.x, c.y, c.z]; }
    if (i & 1) fx.puff(Puff.Streak, 'wind', c.x + about(0.9) * k, c.y + h + about(0.9) * k, c.z + about(0.9) * k, vx * 15, vy * 15, vz * 15, 0.2, 0.14 * k, 0.05, { stretch: 0.1, drag: 3 });
    if (run % 4 === 1) c.hoop(c.x, c.y + h, c.z, 1.25 * k, run % 8 === 1 ? 'wind' : b.tone, 0.26, { kind: b.stroke === Stroke.Flame ? Stroke.Flame : Stroke.Wind });
    px = c.x; py = c.y; pz = c.z;
  });
}

// ───── the ground it strikes ─────
type Place = [x: number, z: number, u: number];
/** Places spread evenly over the zone; `u` is how late the blow reaches them. The middle of a ring stays empty: whoever stands there is safe. */
function places(c: Cast, zone: UltZone): Place[] {
  const out: Place[] = [], { radius: R, shape } = zone, L = c.reach;
  if (shape === 'circle' || shape === 'ring') {
    const n = clamp(Math.round(5 + 1.5 * R), 8, 22), a0 = rnd() * TAU, inner = shape === 'ring' ? 0.5 : 0.3;
    for (let i = 0; i < n; i++) {
      const u = sqrt(inner * inner + (0.95 - inner * inner) * ((i + 0.5) / n)), a = a0 + i * 2.4;
      out.push([c.tx + sin(a) * u * R, c.tz + cos(a) * u * R, shape === 'ring' ? rnd() * 0.5 : u]);
    }
    return out;
  }
  const x0 = c.tx - c.dx * L, z0 = c.tz - c.dz * L, far = L + (zone.tail ?? 1.6) - 0.6, n = clamp(Math.round(shape === 'line' ? 5 + 0.7 * far : 4 + 1.1 * far), 7, 22);
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n, u = shape === 'cone' ? sqrt(0.04 + 0.96 * v) : 0.1 + 0.9 * v, w = 0.86 * (shape === 'cone' ? (zone.mouth ?? 0) + ((R - (zone.mouth ?? 0)) * u * far) / zone.range : R), side = (((i * 0.618) % 1) * 2 - 1) * w;
    out.push([...c.ahead(u * far, side, x0, z0), u] as Place);
  }
  return out;
}

/** A small outbreak of the hero's element. Many of them make up the ground an ultimate strikes. */
function tuft(c: Cast, x: number, z: number, q: number, delay: number): void {
  const { fx, b } = c, { tone, spark, smoke } = b, g = c.floor(x, z);
  const up = (kind: PuffKind, t: typeof tone, n: number, v: number, life: number, s0: number, s1: number, o: Parameters<AnimeFx['puff']>[11] = {}) => {
    for (let i = fx.n(n); i-- > 0;) fx.puff(kind, t, x + about(0.55) * q, g + 0.15 + rnd() * 0.3, z + about(0.55) * q, about(1.5) * q, v * (0.7 + rnd() * 0.6), about(1.5) * q, life * (0.8 + rnd() * 0.4), s0 * q, s1 * q, { delay: delay + rnd() * 0.05, ...o });
  };
  const rocks = (n: number) => { for (let i = fx.n(n); i-- > 0;) fx.chunk(b.solid?.[0] ?? Stuff.Rock, b.solid?.[1] ?? 'stone', x, g + 0.1, z, about(2.4) * q, 4 + rnd() * 4 * q, about(2.4) * q, (0.16 + rnd() * 0.26) * q, 0.55 + rnd() * 0.3, { delay }); };
  switch (b.boom) {
    case 'fire': up(Puff.Flame, tone, 3, 3.4, 0.5, 1.5, 0.5); up(Puff.Streak, spark, 1, 8, 0.4, 0.2, 0.06, { stretch: 0.07, g: 9 }); break;
    case 'magma': up(Puff.Flame, tone, 2, 2.6, 0.5, 1.3, 0.5); up(Puff.Drop, tone, 3, 7, 0.55, 0.45, 0.18, { g: 16, stretch: 0.05 }); if (rnd() < 0.4) fx.mark(Mark.Lava, tone, x, g, z, 0.5 * q, 1.1 * q, 1.7, { delay }); break;
    case 'metal': up(Puff.Blast, 'blast', 1, 1.2, 0.5, 0.8, 1.7); up(Puff.Streak, spark, 2, 9, 0.35, 0.2, 0.06, { stretch: 0.08, g: 10 }); rocks(1); break;
    case 'ice':
      for (let i = fx.n(2); i-- > 0;) c.spike(Stuff.Ice, tone, x + about(0.45) * q, z + about(0.45) * q, rnd() * TAU, 0.15 + rnd() * 0.35, (1.1 + rnd() * 1.2) * q, 0.5 * q, 0.85 + rnd() * 0.35, delay);
      up(Puff.Shard, spark, 1, 5, 0.5, 0.4, 0.16, { g: 11, spin: 6 });
      break;
    case 'water': up(Puff.Drop, tone, 4, 6.5, 0.55, 0.44, 0.15, { g: 15, stretch: 0.055 }); if (rnd() < 0.5) up(Puff.Cloud, 'steam', 1, 0.8, 0.5, 0.6, 1.4, { near: 0 }); break;
    case 'venom': up(Puff.Drop, tone, 2, 5.5, 0.55, 0.45, 0.16, { g: 14, stretch: 0.05 }); up(Puff.Bubble, tone, 2, 1.1, 0.8, 0.18, 0.5); if (rnd() < 0.4) up(Puff.Cloud, smoke, 1, 1, 0.8, 0.8, 1.7, { near: 0 }); break;
    case 'light': case 'gold': fx.line(Line.Ray, tone, x, g, z, x + about(0.5), g + (1.7 + rnd() * 1.6) * q, z + about(0.5), 0.17 * q, 0.26, { tip: 0.05, reach: 0.25, delay }); up(Puff.Glint, spark, 2, 1.4, 0.45, 1, 0.2, { spin: 2 }); if (b.boom === 'gold') rocks(1); break;
    case 'volt': case 'galaxy': case 'haki':
      c.bolt(x + about(1.2) * q, g + (1.8 + rnd() * 1.4) * q, z + about(1.2) * q, x, g, z, 0.2 * q, b.volt ?? tone, { delay, life: 0.22 });
      up(Puff.Streak, spark, 2, 8, 0.35, 0.2, 0.06, { stretch: 0.075, g: 10 });
      if (b.boom === 'galaxy') up(Puff.Glint, spark, 1, 2, 0.5, 0.8, 0.2);
      if (b.solid) rocks(1);
      break;
    case 'smoke': up(Puff.Cloud, tone, 2, 1.4, 0.7, 0.8, 1.9, { near: 0, spin: 1 }); if (rnd() < 0.5) up(Puff.Curl, 'steel', 1, 0.8, 0.45, 0.8, 1.4, { spin: 4 }); break;
    case 'cut': case 'claw': c.gash(x, g + 0.9 * q, z, about(1.2), 2.5 * q, rnd() < 0.3 ? spark : tone, { life: 0.24, width: 0.3, delay, back: rnd() < 0.5 }); fx.mark(Mark.Scar, tone, x, g, z, 0.7 * q, 1.35 * q, 1.1, { rot: c.lie + about(0.8), wide: 0.2, delay }); break;
    case 'quake': rocks(2); up(Puff.Shard, tone, 1, 4, 0.5, 0.5, 0.2, { g: 8, spin: 5 }); up(Puff.Cloud, smoke, 1, 0.7, 0.5, 0.5, 1.4, { near: 0 }); break;
    case 'gravity': rocks(1); up(Puff.Streak, spark, 2, -14, 0.24, 0.22, 0.08, { stretch: 0.09, drag: 0.1 }); break;
    case 'dark': up(Puff.Cloud, tone, 2, 1.6, 0.65, 0.8, 1.7, { near: 0, spin: 1.6 }); if (rnd() < 0.4) c.crawl(1, x, g + 0.4, z, 1.3 * q, b.volt ?? tone, 0.14 * q, delay); break;
    case 'petal': up(Puff.Petal, tone, 4, 4.4, 1, 0.5, 0.4, { g: 3, drag: 2, spin: 5 }); break;
    case 'leaf': up(Puff.Leaf, tone, 3, 4.4, 1, 0.55, 0.42, { g: 3, drag: 2, spin: 5 }); if (rnd() < 0.5) c.spike(Stuff.Candy, 'leaf', x, z, rnd() * TAU, 0.4, (1.2 + rnd()) * q, 0.34 * q, 0.9, delay); break;
    case 'love': up(Puff.Heart, tone, 2, 3, 0.75, 0.4, 0.75, { drag: 2 }); if (rnd() < 0.35) rocks(1); break;
    case 'rubber': case 'nika': up(Puff.Cloud, b.boom === 'nika' ? 'nika' : 'dust', 2, 1.6, 0.5, 0.6, 1.5, { near: 0 }); if (b.solid && rnd() < 0.6) rocks(1); if (b.boom === 'nika') up(Puff.Glint, 'sun', 1, 3, 0.5, 0.8, 0.3, { spin: 4 }); break;
    case 'mochi': up(Puff.Drop, tone, 3, 5.5, 0.55, 0.62, 0.3, { g: 15, stretch: 0.035 }); break;
    case 'thread': fx.line(Line.Thread, rnd() < 0.4 ? spark : tone, x, g, z, x + about(1.4) * q, g + (2 + rnd() * 1.8) * q, z + about(1.4) * q, 0.07 * q, 0.5, { reach: 0.16, hold: 0.55, delay }); up(Puff.Streak, spark, 1, 7, 0.3, 0.18, 0.05, { stretch: 0.08 }); break;
    case 'soul': up(Puff.Flame, tone, 2, 2.6, 0.55, 1, 0.3); if (rnd() < 0.5) up(Puff.Note, spark, 1, 2, 0.9, 0.6, 0.8, { drag: 1.5 }); break;
    case 'rainbow': up(Puff.Glint, 'pop', 2, 3, 0.6, 0.9, 0.2); break;
  }
}

/** Whose blows are blades as wide as the ground they strike. */
const BLADES = new Set<Boom>(['cut', 'claw', 'haki', 'thread']);
/** What tears the ground open all along a line or a cone. */
const CUTS = new Set<Boom>(['cut', 'claw', 'thread', 'haki', 'fire', 'magma', 'dark', 'gold']);
/** The blow runs on over all the ground it strikes. */
function spread(c: Cast, zone: UltZone, lead: number): void {
  const { fx, b } = c, { shape } = zone, round = shape === 'circle' || shape === 'ring', R = c.R ?? zone.radius, q = clamp(0.8 + 0.08 * R, 0.95, 1.7), T = zone.motion === 'cast' ? 0.3 : 0.2;
  // Its element runs right to the border: what is struck is what is seen.
  if (!zone.stream) c.flood(zone.beats > 1 ? 1.15 : BLADES.has(b.boom) ? 1.1 : 1.4, { reach: T });
  if (zone.stream) gulp(c, zone);
  else c.front(T + 0.06);
  if (BLADES.has(b.boom)) c.cleave(T, { n: 2 });
  // Whatever runs over long ground bursts out of it all the way, not only at its far end.
  if (!round && c.reach > 12) for (const [i, u] of [0.3, 0.62].entries()) {
    const w = shape === 'line' ? R : max(2, R * u), side = (i ? 0.4 : -0.4) * w, [x, z] = c.ahead(u * c.reach, side, c.tx - c.dx * c.reach, c.tz - c.dz * c.reach);
    c.at(c.age + lead * 0.5 + 0.1 * u, () => c.boom(x, c.floor(x, z) + 0.9, z, clamp(0.3 * w, 0.9, 1.9)));
  }
  for (const [x, z, u] of places(c, zone)) tuft(c, x, z, q * (0.85 + rnd() * 0.35), lead * (0.4 + 0.6 * u) + 0.08 * u);
  if (round) {
    fx.mark(Mark.Wave, b.tone, c.tx, c.ty, c.tz, 0.3 * R, 1.08 * R, 0.42);
    fx.mark(Mark.Wave, 'wind', c.tx, c.ty, c.tz, 0.2 * R, 0.95 * R, 0.5, { delay: 0.08, power: 0.6 });
    if (shape === 'circle') { const plain = b.mark === Mark.Wave || b.mark === Mark.Scar || b.mark === Mark.Rays || b.mark === Mark.Dust; fx.mark(plain ? Mark.Dust : b.mark, !plain ? b.tone : c.soil, c.tx, c.ty, c.tz, 0.6 * R, 0.96 * R, plain ? 0.7 : 1.3, { hold: 0.45, spin: b.mark === Mark.Void || b.mark === Mark.Pull ? 3 : 0 }); }
  } else {
    const L = c.reach, x0 = c.tx - c.dx * L, z0 = c.tz - c.dz * L, [mx, mz] = c.ahead(0.52 * L, 0, x0, z0), wide = shape === 'line' ? R : 0.6 * R;
    if (CUTS.has(b.boom)) fx.mark(Mark.Scar, b.tone, mx, c.floor(mx, mz), mz, 0.3 * L, 0.56 * L, 1.2, { rot: c.lie, wide: clamp(wide / L, 0.08, 0.5), hold: 0.4 });
    else if (c.soil === 'dust') for (const u of [0.3, 0.55, 0.8]) { const [x, z] = c.ahead(u * L, 0, x0, z0); fx.mark(Mark.Dust, c.soil, x, c.floor(x, z), z, 0.3 * R, min(0.8 * R, 3.6), 0.6, { delay: 0.16 * u }); }
    if (b.mark !== Mark.Scar && b.mark !== Mark.Wave && b.mark !== Mark.Rays && b.mark !== Mark.Dust) for (let i = 0, n = clamp(Math.round(L / (1.7 * wide)), 1, 5); i < n; i++) {
      const u = (i + 0.7) / n, r = (shape === 'line' ? R : (R * u)) * 0.95, [x, z] = c.ahead(u * L, 0, x0, z0);
      fx.mark(b.mark, b.tone, x, c.floor(x, z), z, 0.5 * r, r, 1.2, { delay: 0.16 * u, hold: 0.45 });
    }
  }
}
/** A beam does harm in gulps: with each of them a ring of the element runs along it. */
function gulp(c: Cast, zone: UltZone): void {
  const { b } = c, f = c.field, r = 0.68 * (c.R ?? zone.radius), y = c.floor(f.x, f.z) + 0.3 * r, T = 0.3;
  c.hoop(f.x + c.dx, y, f.z + c.dz, r, b.tone, T + 0.08, { kind: b.stroke, v: f.long / T, grow: zone.shape === 'line' ? 1.15 : 1.4, width: 0.36 });
  c.hoop(f.x + c.dx, y, f.z + c.dz, 0.9 * r, 'wind', T + 0.12, { v: (0.92 * f.long) / T, grow: zone.shape === 'line' ? 1.15 : 1.4, width: 0.22, delay: 0.03 });
}
/** One of many blows of the same ultimate: only a part of the ground answers. */
function ripple(c: Cast, zone: UltZone, first = false, lead = 0): void {
  const all = places(c, zone), R = c.R ?? zone.radius, q = clamp(0.75 + 0.065 * R, 0.85, 1.5), hold = (zone.beats - 1) * zone.gap;
  if (first && !zone.stream) c.flood(hold + 0.9, { reach: 0.3, dry: hold + 0.1, tall: 0.85 });
  if (zone.stream) gulp(c, zone);
  else c.front(0.36, { tall: 0.8 });
  if (BLADES.has(c.b.boom)) c.cleave(0.28);
  for (let i = min(all.length, c.fx.n(5)); i-- > 0;) { const [x, z] = all.splice(Math.floor(rnd() * all.length), 1)[0]; tuft(c, x, z, q, lead * 0.7 + rnd() * 0.08); }
  if (zone.shape === 'circle' || zone.shape === 'ring') c.fx.mark(Mark.Wave, c.b.tone, c.tx, c.ty, c.tz, 0.35 * R, 0.95 * R, 0.34, { power: 0.6 });
}

/** Half the width of what is struck at the place aimed at. */
export const reachOf = (z: UltZone, len: number): number => (z.shape === 'cone' ? clamp((z.mouth ?? 0) + ((z.radius - (z.mouth ?? 0)) * (len + (z.tail ?? 1.6) - 0.6)) / z.range, 2.4, z.radius) : z.radius);

/** An ultimate from the first breath to the last blow. */
export function ultimate(fx: AnimeFx, s: UltSpec, cue: Cue): Cast[] {
  const { zone, late, hidden, path, also, stage: _, ...rest } = s, { windup: W, beats, gap } = zone, hold = (beats - 1) * gap, o = s.from ?? s.at;
  const len = hypot(s.to.x - o.x, s.to.z - o.z), R = reachOf(zone, len);
  const spec: CastSpec = { ...rest, zone: { ...zone, radius: R }, slot: 'R', tier: 4, size: clamp(R / 2.8, 1.25, 2.6), startup: W, active: hold };
  const ground = new Cast(fx, spec);
  ground.age = late ?? 0;
  // What runs over the ground sets off a little earlier, to arrive together with the harm.
  const lead = zone.motion === 'cast' ? min(0.2, 0.3 * W) : 0.06;
  for (let i = 0; i < beats - 1; i++) ground.at(W + i * gap - lead, () => ripple(ground, zone, !i, lead));
  // Napoleon supplies its own leading edge. Keep the impact scar without a second wave.
  if (s.id === 'bigmom_soul' && !s.form && !s.stage && !hidden) {
    ground.at(W, () => {
      const f = ground.field;
      for (const side of [-1, 1]) {
        const x = f.x + ground.dx*f.long*.5 + side*ground.dz*R*.54;
        const z = f.z + ground.dz*f.long*.5 - side*ground.dx*R*.54;
        fx.mark(Mark.Scar, 'soot', x, ground.floor(x,z), z, f.long*.38, f.long*.5, 1.25,
          { rot: Math.atan2(-ground.dz,ground.dx), wide: .085, hold: .44 });
      }
    });
  } else ground.at(W + hold - lead, () => spread(ground, zone, lead));
  if (hidden) return [ground];
  if (ground.age < W * 0.6) gatherUp(ground, W);
  if (zone.motion !== 'cast') travel(ground, W);
  // Its largest burst fills the ground it strikes, and no more.
  const size = clamp((spec.size! * clamp(0.36 * R, 1.25, 3.5)) / (timing(cue, spec, W, hold, path).top || 1), 0.8, 2.6), t = timing(cue, { ...spec, size }, W, hold, path), move = new Cast(fx, { ...spec, size, startup: t.startup, active: t.active });
  move.hurry = t.hurry;
  move.age = ground.age;
  fx.clear = CLEAR;
  cue(move);
  const out = [move, ground];
  // The same blow at other places: the first of them in full, a burst for the rest.
  for (const [i, a] of (also ?? []).slice(0, 4).entries()) {
    const to = { x: a.x, y: s.floor?.(a.x, a.z) ?? s.to.y, z: a.z }, more = new Cast(fx, { ...spec, to, echo: true, size: (i < 2 ? 0.85 : 0.75) * size, startup: t.startup, active: t.active });
    more.hurry = t.hurry;
    more.age = ground.age;
    if (i < 2) cue(more);
    else more.at(W, () => more.boom(to.x, to.y + 1.2, to.z, 0.8 * more.k));
    more.at(W, () => ripple(more, { ...zone, shape: 'circle', radius: R }, true));
    out.push(more);
  }
  fx.clear = 0.8;
  return out;
}
