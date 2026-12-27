import { Stroke, type StrokeKind } from './arcs';
import { Line } from './bolts';
import { Kinds, type Boom, type BrushName, type Tone } from './brushes';
import { about, rnd, TAU, UP, type Cast, type Spot } from './cast';
import { Flood, type FloodKind } from './floods';
import { Jet, type JetKind } from './jets';
import { Mark, type MarkKind } from './ground';
import { Puff, type PuffKind } from './puffs';
import { Form, Shell, type ShellKind } from './shells';
import { Stuff, type StuffKind } from './solids';
import { Matter, type MatterKind, type SpiritName } from './spirits';

const { sin, cos, min, max, hypot, atan2, PI } = Math;

/** A way to draw a move. It uses the hero's own material unless told otherwise. */
export type Cue = (c: Cast) => void;

/** Several things at once. */
export const all = (...cues: Cue[]): Cue => (c) => { for (const q of cues) q(c); };
/** Something `t` seconds later than it would be. */
export const after = (t: number, q: Cue): Cue => (c) => {
  const T = c.T;
  (c as { T: number }).T = T + t * c.hurry;
  q(c);
  (c as { T: number }).T = T;
};
/** An ultimate of several blows: the move again for each of them, the last one in its own way. */
export const volley = (q: Cue, last: Cue = q): Cue => (c) => {
  const z = c.s.zone, n = z?.beats ?? 1;
  for (let i = 0; i < n; i++) (i ? after(i * z!.gap, i === n - 1 ? last : q) : n > 1 ? q : last)(c);
};
/** The whole move larger. */
export const grow = (f: number, q: Cue): Cue => (c) => { c.k *= f; q(c); };
/** Drawn with the material of something else. */
export const as = (name: BrushName, q: Cue): Cue => (c) => c.with(Kinds[name], () => q(c));

const from = (c: Cast, f = 0.7, up = 0.5): Spot => { const [x, z] = c.ahead(f * c.k); return { x, y: c.y + up * c.s.height, z }; };
/** The heart of a ray: golden only where the ray itself is light. */
const glare = (c: Cast): Tone => (c.b.boom === 'light' || c.b.boom === 'gold' || c.b.tone === 'fire' || c.b.tone === 'sun' ? 'light' : 'wind');
const aim = (c: Cast, up = 1.25): Spot => ({ x: c.tx, y: c.ty + up * min(c.k, 1.5), z: c.tz });

// ───── bodies that fly ─────
interface Send { n?: number; matter?: MatterKind; tone?: Tone; flap?: number; spin?: number; bow?: number; roll?: number; gap?: number; spread?: number; boom?: number; from?: 'hand' | 'sky' | 'floor' | 'back' | 'under'; trail?: number; v?: number; hoops?: number; up?: number }
/** A body leaves the hero, grows, and breaks on the target. */
export const send = (name: SpiritName, size = 1, o: Send = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1, m = o.matter ?? b.matter, solid = m >= Matter.Flesh;
  c.flare(0.9);
  c.gather(c.hand(), 0.8 * s, max(0.12, c.T));
  c.each(n, c.T * 0.85, (n - 1) * (o.gap ?? 0.07), (i) => {
    const side = (i - (n - 1) / 2) * (o.spread ?? 1.2) * s, a = o.from === 'back' ? from(c, -0.9, 0.95) : !o.from && c.s.mouth ? { ...lips(c) } : o.from === 'floor' ? { ...from(c, 1, 0), y: c.y - 0.4 * s } : from(c, 0.7 + 0.4 * size), e = aim(c, 1.1 + (o.up ?? 0));
    if (o.from === 'sky') { a.x = e.x - c.dx * 3 * s; a.z = e.z - c.dz * 3 * s; a.y = e.y + 7 * s; }
    // It breaks out of the ground beneath the target and rears up over it.
    if (o.from === 'under') { a.x = e.x - c.dx * 1.6 * s; a.z = e.z - c.dz * 1.6 * s; a.y = c.ty - 2.2 * s; e.y += 1.4 * s; }
    const [ax, az] = c.ahead(0, side * 0.7, a.x, a.z), [bx, bz] = c.ahead(-0.35 * s, side * 0.45, e.x, e.z);
    const d = hypot(bx - ax, e.y - a.y, bz - az), T = c.flight(d, o.v ?? 24), life = T / 0.7;
    fx.spirit(name, m, o.tone ?? b.skin ?? b.tone, ax, a.y, az, bx, e.y, bz, atan2(bx - ax, bz - az), s, life, {
      pitch: Math.asin(max(-1, min(1, (e.y - a.y) / max(0.1, d)))) * (o.from === 'floor' ? 0.5 : 1), arrive: 0.7, hold: 0.72, from: 0.45, flap: o.flap, spin: o.spin, roll: o.roll, bow: o.bow, eyes: b.eyes, trail: o.trail ?? (solid ? 0 : 1),
    });
    c.wake(ax, a.y, az, bx, e.y, bz, T, 1.1 * s, 10);
    for (let h = 0; h < (o.hoops ?? (n > 2 ? 0 : 2)); h++) {
      const u = 0.12 + h * 0.36;
      c.hoop(ax + (bx - ax) * u, a.y + (e.y - a.y) * u, az + (bz - az) * u, (1.15 + 0.15 * h) * s, 'wind', 0.26, { delay: u * T });
    }
    c.at(c.age + T * 0.93, () => c.boom(bx, e.y, bz, (o.boom ?? 0.85) * s));
  });
};
/** The floor tears open beneath something that flies over it, wider and wider. Goes with `send`. */
export const plough = (size = 1): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.at(c.T * 0.85, () => {
    const T = c.flight(c.len, 24), n = 5, g = c.floor(c.x, c.z);
    for (let j = 1; j <= n; j++) {
      const u = j / (n + 0.6), w = 0.55 + 0.75 * u, delay = u * T, [x, z] = c.ahead(c.len * u);
      fx.mark(Mark.Rift, b.tone, x, g, z, 0.7 * w * s, 1.5 * w * s, 1, { rot: c.lie, wide: 0.6, delay });
      c.rocks(3, x, z, 5.5, 0.85 * w * s, b.solid, delay);
      c.dust(x, z, 0.75 * w * s, undefined, delay);
      for (const side of [-1, 1]) c.sparks(3, x, g + 0.3, z, 13 * w, { tone: 'wind', way: c.yaw + side * 1.2, spread: 0.25, up: 0.25, s: w, delay });
    }
  });
};
/** A body made of light that stands behind the hero for a moment. */
export const stand = (name: SpiritName, size = 1.6, o: { matter?: MatterKind; tone?: Tone; flap?: number; life?: number; up?: number } = {}): Cue => (c) => {
  if (c.s.echo) return;
  const s = size * max(c.k, c.s.zone ? 1.35 : 0), [bx, bz] = c.behind(c.x - c.dx * 0.6 * s, c.z - c.dz * 0.6 * s, 0.9), y = c.y + (o.up ?? 0.75) * c.s.height, life = o.life ?? c.T + c.D + 0.35;
  c.fx.spirit(name, o.matter ?? c.b.matter, o.tone ?? c.b.skin ?? c.b.tone, bx, y - 0.4 * s, bz, bx, y + 0.35 * s, bz, c.yaw, s, life, { from: 0.4, arrive: 0.3, hold: 0.6, eyes: c.b.eyes, flap: o.flap, trail: 0 });
  c.smoke(4, bx, y - 0.3 * s, bz, 0.8 * s, c.b.tone, { up: 1.6, life: 0.6 });
};

/** A storm of fists (or whatever hits). `body` null: the hero's own limbs are the fists, only the air is drawn. */
export const flurry = (n: number, size = 0.8, body: SpiritName | null = 'fist', o: { matter?: MatterKind; tone?: Tone; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, span = max(0.3, c.D * 0.85), m = o.matter ?? b.matter;
  c.flare(0.9);
  c.each(fx.n(n), c.T * 0.8, span, (i, u) => {
    const a = from(c, 0.5, 0.42 + rnd() * 0.3), e = aim(c, 0.7 + rnd() * 1.2), r = about(0.8) * c.k, q = about(0.9) * c.k;
    // Alternate the outside strikes with contacts on the actual victim. The last fist always lands centrally.
    const side = c.fanReach && u < 1 && i % 3 !== 0;
    const [ax, az] = c.ahead(0, r, a.x, a.z);
    const [bx, bz] = side ? c.fanPoint(i, c.fanReach * (0.62 + 0.31 * rnd())) : c.ahead(-0.2 - rnd() * 0.6, u === 1 ? 0 : q, e.x, e.z);
    const T = c.flight(hypot(bx - ax, bz - az), 34);
    if (side) {
      e.y += c.floor(bx, bz) - c.ty;
      // A narrow, moving crescent of compressed air, leaving the animated arm visible between strokes.
      const angle = atan2(bx - ax, bz - az), wing = min(2.5, s * 0.95);
      fx.arc(b.stroke, b.tone, ax, a.y, az, angle, 0.32 * wing, wing, (i & 1 ? -1 : 1) * 2.1, T + 0.07,
        { vx: (bx - ax) * 0.8 / T, vz: (bz - az) * 0.8 / T, roll: (i & 1 ? 1 : -1) * 0.55, width: 0.27, draw: 0.2, hold: 0.53 });
    }
    if (body) fx.spirit(body, m, o.tone ?? b.skin ?? b.tone, ax, a.y, az, bx, e.y, bz, atan2(bx - ax, bz - az), s, T / 0.8, { arrive: 0.8, hold: 0.8, from: 0.6, eyes: b.eyes, trail: m < Matter.Flesh ? 1 : 0 });
    for (let j = 0; j < 2; j++) fx.puff(Puff.Streak, j ? 'wind' : b.spark, ax + about(0.3), a.y + about(0.3), az + about(0.3), ((bx - ax) / T) * 0.9, ((e.y - a.y) / T) * 0.9, ((bz - az) / T) * 0.9, T, 0.14 * c.k, 0.05 * c.k, { stretch: 0.06, drag: 0.2 });
    c.at(c.age + T, () => {
      c.pop(bx, e.y, bz, 1.25 * s + 0.35);
      if (i % 3 === 1) c.hoop(bx, e.y, bz, 1.1 * s + 0.5, 'wind', 0.22);
      if (u === 1) c.boom(c.tx, c.ty + 1.25 * c.k, c.tz, (o.end ?? 0.95) * c.k);
    });
  });
};
/** Luffy's own arm flies: rings of torn air on its way and a full blow at the end. */
export const punch = (size = 1, o: { n?: number; twist?: boolean; steam?: boolean; boom?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1;
  c.flare(0.9);
  if (o.steam !== false) c.smoke(4, c.x - c.dx * 0.5, c.y + 1.2 * c.k, c.z - c.dz * 0.5, 0.7 * c.k, b.smoke, { up: 1.4, out: 1.4, life: 0.6 });
  c.each(n, c.T * 0.9, (n - 1) * 0.12, () => {
    const a = from(c, 0.9), e = aim(c), T = c.flight(hypot(e.x - a.x, e.z - a.z), 28);
    for (let h = 0; h < 4; h++) {
      const u = 0.08 + h * 0.24;
      c.hoop(a.x + (e.x - a.x) * u, a.y + (e.y - a.y) * u, a.z + (e.z - a.z) * u, (0.85 + 0.2 * h) * s, h & 1 ? b.tone : 'wind', 0.28, { delay: u * T, kind: h & 1 ? Stroke.Ink : Stroke.Wind, width: 0.28 });
    }
    if (o.twist) fx.shell(Shell.Gale, Form.Column, b.tone, a.x, a.y, a.z, 0.5 * s, 0.8 * s, 0.5, hypot(e.x - a.x, e.z - a.z), T + 0.22, { yaw: c.yaw, pitch: 0, twist: 5, top: 0.8 });
    if (c.fanReach) {
      const reach = c.fanReach, g = c.floor(c.x, c.z);
      // A pair of broken pressure wings separates from the knuckles, continuing beyond a close target.
      for (const side of [-1, 1]) {
        fx.arc(Stroke.Ink, b.tone, c.x, g + 0.86, c.z, c.yaw + side * 0.38, 0.22 * reach, 0.96 * reach,
          side * 0.74, T + 0.2, { delay: 0.04, width: 0.19, draw: 0.22, hold: 0.55, roll: side * 0.13 });
      }
      c.at(c.age + T, () => c.hoop(e.x, e.y, e.z, min(0.33 * reach, 1.25 * s), b.tone, 0.32, { v: 5, grow: 1.45, width: 0.19 }));
    }
    c.wake(a.x, a.y, a.z, e.x, e.y, e.z, T, s, 8);
    c.sparks(10, a.x, a.y, a.z, 24, { tone: 'wind', way: c.yaw, spread: 0.12, up: 0.1, g: 0, life: 0.24, s: 0.9 });
    c.at(c.age + T, () => c.boom(e.x, e.y, e.z, (o.boom ?? 0.95) * s));
  });
};

/**
 * Luffy's own hardened arms come down on the whole place he aims at: here the ground breaks under them, wave upon wave, in red and black.
 * `end`: how large the last blow is.
 */
export const pound = (size = 1, o: { end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, h = c.s.height, g = c.floor(c.x, c.z);
  c.flare(1);
  // He braces himself: the will bursts out of him.
  fx.shell(Shell.Skirt, Form.Crown, b.tone, c.x, g, c.z, 0.8 * c.k, 2 * c.k, 0.5 * h, 0.95 * h, 0.34, { top: 1.5 });
  c.crawl(4, c.x, c.y + 0.5 * h, c.z, 2.1 * c.k, b.volt, 0.18 * c.k);
  // The first contact is the damaging frame. The following two are aftershocks, not the cue to start the hit.
  c.each(3, c.T, max(0.1, c.D * 0.75), (i, u) => {
    if (i === 0) c.pop(c.tx, c.ty + min(1.65, c.s.height * 0.48), c.tz, 0.95 * s);
    const [x, z] = c.ahead(0.55 + 0.2 * i, about(0.8) * s, c.tx, c.tz), f = c.floor(x, z);
    fx.mark(Mark.Rays, i & 1 ? 'wind' : b.spark, c.tx, c.ty, c.tz, (1 + 0.25 * i) * s, (2.4 + 0.45 * i) * s, 0.26);
    fx.mark(Mark.Rift, b.tone, x, f, z, 1 * s, (1.7 + 0.3 * i) * s, 1.1);
    c.rocks(4, x, z, 6, 0.8 * s);
    c.crawl(3, c.tx, c.ty + 1.2 * c.k, c.tz, 2.2 * s, b.volt, 0.2 * s);
    if (u === 1) c.boom(c.tx, c.ty + 1.25 * c.k, c.tz, (o.end ?? 1) * s);
  });
};

/** Small shots, one after another, out of the hand. */
export const shots = (n: number, o: { size?: number; kind?: PuffKind; lance?: [StuffKind, Tone]; spread?: number; end?: number; v?: number; bow?: number; span?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = (o.size ?? 0.85) * c.k, v = o.v ?? 27;
  c.flare(0.75);
  c.each(fx.n(n), c.T * 0.85, o.span ?? max(0.24, c.D * 0.8), (i, u) => {
    const h = c.hand(), q = ((i % 3) - 1) * (o.spread ?? 0.7) * c.k + about(0.25);
    const side = c.fanReach && n >= 3 && i % 3 !== 0 && u < 1;
    const [bx, bz] = side ? c.fanPoint(i, c.fanReach * (0.72 + 0.21 * rnd()), 0.46)
      : c.ahead(about(0.6), c.fanReach && u === 1 ? 0 : q, c.tx, c.tz);
    const by = c.floor(bx, bz) + (0.7 + rnd()) * min(1.6, c.k);
    const d = hypot(bx - h.x, by - h.y, bz - h.z), T = max(0.1, d / v), vx = (bx - h.x) / T, vz = (bz - h.z) / T, g = o.bow ? (8 * o.bow) / (T * T) : 0, vy = (by - h.y) / T + 0.5 * g * T;
    if (o.lance) {
      // A long one is thrust out past its owner: it never lies across him, and there is always some way left to fly.
      const long = min(2.6 * s, max(2.2, 0.72 * d)), out = g ? 0 : max(0, 0.6 * long - 0.9) / d, left = 1 - out;
      fx.lance(o.lance[0], o.lance[1], h.x + (bx - h.x) * out, h.y + (by - h.y) * out, h.z + (bz - h.z) * out, vx * left, vy * left, vz * left, long, 0.23 * long, T + 0.06, { g, hold: 0.85 });
    }
    else if (o.kind === undefined) {
      fx.puff(Puff.Streak, b.spark, h.x, h.y, h.z, vx, vy, vz, T, 0.42 * s, 0.4 * s, { stretch: 0.05, drag: 0.001, g });
      fx.puff(Puff.Halo, b.tone, h.x, h.y, h.z, vx, vy, vz, T, 1 * s, 1.2 * s, { drag: 0.001, g, power: 0.8 });
    } else fx.puff(o.kind, b.tone, h.x, h.y, h.z, vx, vy, vz, T, 1.1 * s, 1.35 * s, { drag: 0.001, g, spin: 6 });
    c.wake(h.x, h.y, h.z, bx, by, bz, T, 0.75 * s + 0.12, 6);
    fx.puff(Puff.Burst, b.spark, h.x, h.y, h.z, 0, 0, 0, 0.1, 0.5 * s + 0.2, 1.4 * s, { near: 0.4 });
    c.at(c.age + T, () => { if (u === 1) c.boom(c.tx, c.ty + 1.1 * c.k, c.tz, (o.end ?? 0.85) * c.k); else c.pop(bx, by, bz, 1.2 * s + 0.35); });
  });
};
/** Flying needles: ice javelins, arrows, spears of flame. */
export const spears = (n: number, of?: [StuffKind, Tone], size = 1, o: { end?: number; bow?: number } = {}): Cue => (c) => shots(n, { size, lance: of ?? c.b.solid ?? [Stuff.Metal, c.b.tone], v: 30, spread: 0.9, ...o })(c);

// ───── blades ─────
/** Cuts in front of the hero, each thrown on into the target. */
export const slash = (n = 2, o: { size?: number; end?: number; flat?: boolean; kind?: StrokeKind } = {}): Cue => (c) => {
  const { fx } = c, s = (o.size ?? 1) * c.k, r = 3 * s * c.swing;
  c.flare(0.7);
  c.each(n, c.T * 0.7, max(0.06 * n, c.D * 0.5) * (n > 1 ? 1 : 0), (i) => {
    const dir = i & 1 ? -1 : 1, roll = o.flat ? dir * 0.12 : [0.42, -0.42, 0.08, 0.75, -0.75][i % 5], y = c.y + 0.44 * c.s.height;
    c.blade(c.x + c.dx * 0.35, y, c.z + c.dz * 0.35, c.yaw + about(0.12), 0.64 * r, r, dir * 2.7, 0.38, { roll, width: 0.55, draw: 0.2, hold: 0.45, kind: o.kind });
    fx.arc(Stroke.Wind, 'wind', c.x + c.dx * 0.45, y, c.z + c.dz * 0.45, c.yaw, 0.75 * r, 1.14 * r, dir * 2.3, 0.3, { roll, width: 0.2, draw: 0.2, delay: 0.03 });
    const [px, pz] = c.ahead(0.66 * r);
    c.sparks(6, px, y, pz, 13, { way: c.yaw + dir * 0.5, spread: 0.8, s: 1.2 });
  });
  c.at(c.T, () => {
    const e = aim(c);
    c.each(n, c.age, 0.05 * n, (i) => c.gash(e.x + about(0.4), e.y + about(0.4), e.z, [0.55, 2.5, 0.05, 1.1, 2][i % 5], (5 + 1.2 * rnd()) * s * c.swing, c.b.tone, { back: !!(i & 1), life: 0.32, width: 0.46, kind: o.kind }));
    c.boom(e.x, e.y, e.z, (o.end ?? 0.8) * s);
  });
};
/** A blade of air (or fire, or water) that leaves the weapon and runs over the field, through whoever is met first and on. */
/** `great`: so much wider than others may throw it; `trio`: two more blades follow the first, and the floor is torn open beneath them. */
export const wave = (n = 1, o: { size?: number; roll?: number; v?: number; end?: number; gap?: number; kind?: StrokeKind; tone?: Tone; fan?: number; great?: number; trio?: boolean } = {}): Cue => (c) => {
  const { fx, b } = c, s = (o.size ?? 1) * c.k, tone = o.tone ?? b.tone, kind = o.kind ?? b.stroke, r = min(c.s.contact ? (c.s.wide ? 4.4 : 3) * (o.great ?? 1) : Infinity, 2.9 * s * c.swing), h = c.s.mouth ? lips(c).y - c.y : 0.42 * c.s.height;
  c.hasWave = true;
  if (c.s.contact) c.s.contact.blades ??= [];
  c.flare(0.8);
  c.blade(c.x, c.y + h, c.z, c.yaw, 0.5 * r, 0.72 * r, 3, 0.28, { tone, kind, roll: o.roll ?? 0.35, width: 0.42, draw: 0.3, delay: c.T * 0.4 });
  c.each(n, c.T, (n - 1) * (o.gap ?? 0.11), (i) => {
    const roll = o.roll ?? [0.26, -0.26, 0][i % 3], swing = (i - (n - 1) / 2) * (o.fan ?? 0), way = c.yaw + swing, wx = sin(way), wz = cos(way);
    const y = c.y + h * 0.95, d = c.len, T = c.flight(d, o.v ?? 28), v = d / T, back = 0.5 * r, on = min(max(d, c.far), d + 9), L = (T * on) / d;
    const o0 = c.s.mouth ? lips(c) : c, ax = o0.x + wx * (0.8 - back), az = o0.z + wz * (0.8 - back), ex = c.x + wx * d, ez = c.z + wz * d;
    c.blade(ax, y, az, way, 0.66 * r, r, (i & 1 ? -1 : 1) * 2.4, L + 0.1, { tone, kind, roll, width: 0.6, draw: 0.1, hold: 0.8, vx: wx * v, vz: wz * v });
    fx.arc(Stroke.Wind, 'wind', ax - wx * 0.3 * r, y, az - wz * 0.3 * r, way, 0.6 * r, 0.92 * r, 2.2, L + 0.04, { roll, width: 0.3, draw: 0.1, hold: 0.7, vx: wx * v, vz: wz * v });
    if (o.trio) {
      for (const j of [1, 2]) fx.arc(kind, j === 1 ? tone : b.spark, ax - wx * 0.3 * j * r, y + (j === 1 ? 0.5 : -0.35), az - wz * 0.3 * j * r, way, 0.54 * r, (1 - 0.15 * j) * r, (i & 1 ? -1 : 1) * (2.4 - 0.15 * j), L + 0.08,
        { roll: roll + (j === 1 ? 0.18 : -0.18), width: 0.32, draw: 0.1, hold: 0.75, vx: wx * v, vz: wz * v, delay: 0.02 * j });
      for (let j = 1; j < 5; j++) { const [x, z] = [c.x + wx * on * (j / 5), c.z + wz * on * (j / 5)]; fx.mark(Mark.Rift, tone, x, c.floor(x, z), z, 0.3 * r, 0.52 * r, 0.9, { rot: atan2(-wz, wx), wide: 0.6, delay: (j / 5) * L }); c.rocks(2, x, z, 6, 0.8 * min(s, 1.8), undefined, (j / 5) * L); }
    }
    const g = c.floor(c.x, c.z);
    fx.mark(Mark.Scar, tone, c.x + wx * on * 0.5, g, c.z + wz * on * 0.5, on * 0.3, on * 0.54, 1.1, { rot: atan2(-wz, wx), wide: min(0.4, (0.9 * s) / on), delay: L * 0.3, hold: 0.4 });
    for (let j = fx.n(12); j-- > 0;) {
      const q = about(0.8) * r, u = rnd() * 0.85, px = c.x + wx * on * u + wz * q, pz = c.z + wz * on * u - wx * q;
      c.shed(px, y + about(0.8), pz, wx * 11, 0.4, wz * 11, 0.9 * s, u * L);
    }
    for (let j = 1; j < 4; j++) { const [x, z] = [c.x + wx * on * (j / 4), c.z + wz * on * (j / 4)]; c.dust(x, z, 0.75 * s, undefined, (j / 4) * L); }
    c.at(c.age + T, () => c.boom(ex, c.ty + 1.2 * min(c.k, 1.5), ez, (o.end ?? 0.9) * s));
  });
};
/** The king's cut: the sky splits from the hero to the end of the land, and black lightning follows the blade. */
export const kamusari = (size = 1): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, f = c.field, R = c.R ?? 3 * s, g = c.floor(c.x, c.z);
  c.at(c.T, () => {
    // It stands upright, higher than a house, and runs on through everything.
    const r = min(9, 3.4 * s + 0.3 * R), T = 0.26, v = f.long / T;
    c.blade(f.x - c.dx * 0.5 * r, g + 0.35 * r, f.z - c.dz * 0.5 * r, c.yaw, 0.7 * r, r, 2.5, T + 0.22, { roll: UP - 0.08, width: 0.55, draw: 0.12, hold: 0.68, vx: c.dx * v, vz: c.dz * v, kind: Stroke.Ink });
    c.blade(f.x - c.dx * 0.7 * r, g + 0.3 * r, f.z - c.dz * 0.7 * r, c.yaw, 0.6 * r, 0.86 * r, 2.3, T + 0.26, { roll: UP + 0.16, width: 0.42, draw: 0.12, hold: 0.62, vx: c.dx * v, vz: c.dz * v, kind: Stroke.Flame, delay: 0.03 });
    // The ground gapes along its way.
    const [mx, mz] = c.ahead(0.52 * f.long, 0, f.x, f.z);
    fx.mark(Mark.Scar, b.tone, mx, g, mz, 0.36 * f.long, 0.56 * f.long, 1.7, { rot: c.lie, wide: min(0.3, 2.2 / f.long), hold: 0.55 });
    c.each(fx.n(12), c.age, T + 0.24, (i, u) => {
      const side = about(0.9) * R * (0.3 + 0.7 * u), [x, z] = c.ahead(f.long * min(1, 0.12 + u), side, f.x, f.z), y = c.floor(x, z);
      c.bolt(x + about(2.5), y + 9 + 3 * rnd(), z + about(2.5) - 1, x, y, z, (0.34 + 0.2 * rnd()) * s, 'haki', { life: 0.32, stray: 1.3 });
      c.crawl(2, x, y + 0.3, z, 2.2 * s, 'haki', 0.16 * s);
      c.rocks(2, x, z, 7, 1.1 * s);
    });
  });
  c.at(c.T + 0.2, () => { const e = aim(c); for (const i of [0, 1]) c.gash(e.x, e.y + 0.4, e.z, i ? PI - 0.62 : 0.62, min(17, 1.9 * R + 4), b.tone, { back: !!i, life: 0.5, width: 0.44, delay: i * 0.05 }); c.boom(e.x, e.y, e.z, 1.2 * s); });
};
/** Two blades crossing on the target. */
export const cross = (size = 1, o: { kind?: StrokeKind; end?: number } = {}): Cue => (c) => {
  const s = size * c.k;
  slash(2, { size: 0.9 * size, end: 0, kind: o.kind })(c);
  c.at(c.T + 0.06, () => {
    const e = aim(c);
    for (const i of [0, 1]) {
      c.gash(e.x, e.y, e.z, i ? PI - 0.75 : 0.75, 7.6 * s * c.swing, c.b.tone, { back: !!i, life: 0.46, width: 0.46, delay: i * 0.05, kind: o.kind });
      c.fx.mark(Mark.Scar, c.b.tone, c.tx, c.ty, c.tz, 2.6 * s, 4 * s * c.swing, 1.3, { rot: c.lie + (i ? 0.78 : -0.78), wide: 0.2 });
    }
    c.boom(e.x, e.y, e.z, (o.end ?? 1) * s);
  });
};
/**
 * All the ground an ultimate strikes is cut to pieces: crescents higher than a house stand up and race to its end, side by side over
 * its whole breadth; cuts as wide as the ground follow one another behind them, and the last two cross over the middle.
 */
export const sunder = (size = 1, o: { n?: number; cuts?: number; kind?: StrokeKind; tone?: Tone } = {}): Cue => (c) => {
  const { fx, b } = c, f = c.field, R = c.R ?? 3 * c.k, g = c.floor(f.x, f.z), tone = o.tone ?? b.tone, kind = o.kind, round = f.disc !== undefined, cuts = o.cuts ?? 5;
  /** Half the breadth of the ground at a share of its length. */
  const half = (u: number) => (round ? R : f.w0 + (f.w1 - f.w0) * u);
  c.at(c.T, () => {
    if (!round) {
      const n = o.n ?? 3, cone = f.w0 < 0.5 * f.w1 && c.s.zone?.shape === 'cone', T = min(0.42, 0.16 + 0.008 * f.long), v = f.long / T;
      for (let i = 0; i < n; i++) {
        const side = n > 1 ? (2 * i) / (n - 1) - 1 : 0, way = c.yaw + (cone ? 0.66 * side * atan2(f.w1, f.long) : 0), wx = sin(way), wz = cos(way), r = min(8.5, 2.4 + 0.5 * R) * size * (side ? 0.82 : 1);
        const [x, z] = c.ahead(-0.3 * r, cone ? 0 : 0.55 * side * R, f.x, f.z);
        c.blade(x, g + 0.32 * r, z, way, 0.66 * r, r, 2.5, T + 0.2, { tone, kind, roll: UP - 0.2 * side, width: 0.5, draw: 0.1, hold: 0.7, vx: wx * v, vz: wz * v, delay: side ? 0.05 : 0 });
        fx.arc(Stroke.Wind, 'wind', x - wx * 0.5 * r, g + 0.32 * r, z - wz * 0.5 * r, way, 0.6 * r, 0.9 * r, 2.2, T + 0.12, { roll: UP - 0.2 * side, width: 0.24, draw: 0.1, hold: 0.6, vx: wx * v, vz: wz * v, delay: 0.04 });
        fx.mark(Mark.Scar, tone, x + wx * f.long * 0.52, g, z + wz * f.long * 0.52, 0.3 * f.long, 0.52 * f.long, 1.4, { rot: atan2(-wz, wx), wide: min(0.3, 1.7 / f.long), hold: 0.5 });
      }
    }
    c.each(cuts, c.age + 0.02, 0.075 * cuts, (i) => {
      const u = (i + 0.55) / cuts, w = max(2.4, half(u)), [x, z] = round ? [c.tx + sin(i * 2.4) * 0.42 * R, c.tz + cos(i * 2.4) * 0.42 * R] : c.ahead(u * f.long, (i & 1 ? -0.16 : 0.16) * w, f.x, f.z);
      c.gash(x, c.floor(x, z) + 1.3, z, i & 1 ? PI - 0.5 - 0.14 * (i % 3) : 0.5 + 0.14 * (i % 3), min(20, 2.1 * w + 2) * size, i % 3 === 2 ? b.spark : tone, { back: !!(i & 1), life: 0.5, width: 0.46, kind });
      c.rocks(2, x, z, 6, c.k);
      c.sparks(4, x, c.floor(x, z) + 1, z, 15, { spread: 1.4, s: 1.3 });
    });
  });
  c.at(c.T + 0.075 * cuts + 0.06, () => {
    // Over whoever stands near, not over the empty far end.
    const u = round ? 0 : min(0.5, 11 / f.long), [x, z] = round ? [c.tx, c.tz] : c.ahead(u * f.long, 0, f.x, f.z), y = c.floor(x, z), long = min(23, round ? 2.1 * R : 2 * half(u) + 7) * size;
    for (const i of [0, 1]) {
      c.gash(x, y + 1.7, z, i ? PI - 0.68 : 0.68, long, tone, { back: !!i, life: 0.75, width: 0.52, delay: 0.05 * i, kind });
      fx.mark(Mark.Scar, tone, x, y, z, 0.26 * long, 0.42 * long, 1.5, { rot: c.lie + (i ? 0.78 : -0.78), wide: 0.16, hold: 0.45 });
    }
    c.boom(x, y + 1.2, z, 1.15 * size * c.k);
  });
};
/** Lightning comes down all along the ground an ultimate strikes, blow after blow to its end, and what lies between is one crawling net. */
export const stormway = (size = 1, o: { n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, f = c.field, R = c.R ?? 3 * c.k, volt = b.volt ?? 'volt', n = o.n ?? 6, s = size * min(1.7, c.k);
  c.at(c.T, () => {
    const g = c.floor(f.x, f.z), at = (u: number, side: number): [number, number] => c.ahead(u * f.long, side * (f.w0 + (f.w1 - f.w0) * u), f.x, f.z);
    // The bolt itself, thick as a mast, runs the whole way; two thinner ones wind along its sides.
    for (const side of [0, -0.62, 0.62]) {
      const [ax, az] = at(0.03, 0.3 * side), [ex, ez] = at(1, side);
      c.bolt(ax, g + 1.5, az, ex, c.floor(ex, ez) + 1.2, ez, (side ? 0.42 : 1.05) * s, side ? volt : b.tone, { life: 0.55, stray: side ? 1.8 : 1.1, delay: side ? 0.04 : 0 });
    }
    c.each(n, c.age, 0.055 * n, (i, u) => {
      for (const side of i & 1 ? [-0.5, 0.4] : [0.05]) {
        const [x, z] = at(0.1 + 0.86 * u, side + about(0.12)), y = c.floor(x, z);
        c.bolt(x + about(3), y + 15, z + about(3) - 2, x, y, z, (side === 0.05 ? 0.8 : 0.5) * s, i % 3 === 1 ? 'goldvolt' : volt, { life: 0.4, stray: 1.6 });
        fx.mark(Mark.Rift, volt, x, y, z, 0.3 * R, 0.62 * R, 0.8, { hold: 0.4 });
        c.crawl(4, x, y + 0.4, z, 0.75 * R, volt, 0.2 * s);
        c.pop(x, y + 0.8, z, 1.7 * s);
        c.rocks(2, x, z, 6.5, s);
      }
    });
  });
};
/** The hero passes through its foe with one drawn line; the cut opens a breath later. */
export const iai = (size = 1): Cue => (c) => {
  const s = size * c.k, sx = c.x, sz = c.z, y = c.y + 0.42 * c.s.height;
  c.flare(0.8);
  c.at(c.T, () => {
    const [ex, ez] = c.ahead(c.reach + 2.5, 0, sx, sz), long = c.reach + 2.5;
    c.fx.line(Line.Ray, c.b.tone, sx, y, sz, ex, y, ez, 0.75 * s, 0.4, { tip: 0.3, reach: 0.28 });
    c.fx.line(Line.Ray, glare(c), sx, y + 0.04, sz, ex, y + 0.04, ez, 0.16 * s, 0.34, { tip: 0.3, reach: 0.28 });
    // The air is cut open on both sides of the line, further and further.
    for (const i of [1, -1]) c.blade(sx + c.dx * long * 0.45, y, sz + c.dz * long * 0.45, c.yaw + i * 0.16, 0.42 * long, 0.62 * long, i * 1.15, 0.36, { roll: i * 0.16, width: 0.2, draw: 0.2, hold: 0.4 });
    c.blade(c.x, y, c.z, c.yaw, 1.7 * s, 2.7 * s * c.swing, 2.8, 0.32, { roll: 0.2, width: 0.42, draw: 0.2 });
    c.fx.mark(Mark.Scar, c.b.tone, (sx + ex) / 2, c.floor(sx, sz), (sz + ez) / 2, long * 0.4, long * 0.62, 1.1, { rot: c.lie, wide: min(0.4, (0.8 * s) / long) });
    c.wake(sx, y, sz, ex, y, ez, 0.1, 1.2 * s, 14);
  });
  c.at(c.T + 0.16, () => { const e = aim(c); c.gash(e.x, e.y, e.z, 0.35, 7.6 * s * c.swing, c.b.tone, { life: 0.42, width: 0.4 }); c.gash(e.x, e.y, e.z, 2.6, 6 * s, c.b.spark, { life: 0.34, width: 0.28, delay: 0.05, back: true }); c.boom(e.x, e.y, e.z, 0.95 * s); });
};
/** Round the hero in one sweep. */
export const spin = (size = 1, o: { shell?: ShellKind; n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(0.8);
  c.at(c.T * 0.7, () => {
    const y = max(c.y, c.floor(c.x, c.z)), h = c.s.height;
    for (let i = 0; i < (o.n ?? 3); i++) fx.arc(b.stroke, b.tone, c.x, y + (0.18 + 0.24 * i) * h, c.z, c.yaw + i * 2.1, (1.7 + 0.15 * i) * s, (3.1 - 0.25 * i) * s, 5.2, 0.42, { roll: about(0.14), pitch: about(0.1), width: 0.42, draw: 0.3, hold: 0.45, spin: 5, delay: i * 0.05 });
    fx.shell(o.shell ?? Shell.Gale, Form.Crown, b.tone, c.x, y, c.z, 1.1 * s, 2.3 * s, 0.7 * h, 0.95 * h, 0.42, { twist: 2.4, top: 1.25, power: 0.75 });
    c.dust(c.x, c.z, 1.15 * s);
    c.ring(c.x, c.z, 1.1 * s);
    for (let i = fx.n(14); i-- > 0;) {
      const a = rnd() * TAU, r = 1.6 * s;
      c.shed(c.x + sin(a) * r, y + rnd() * 0.7 * h, c.z + cos(a) * r, cos(a) * 7 + sin(a) * 3, 0.8, -sin(a) * 7 + cos(a) * 3, 0.9 * s, rnd() * 0.15);
    }
  });
  c.at(c.T + 0.12, () => { if (c.len < 5) c.pop(c.tx, c.ty + 1.2 * c.k, c.tz, 1.1 * s); });
};
/** A whirlwind on the target, or one that runs there. */
export const twister = (size = 1, o: { shell?: ShellKind; run?: boolean; body?: SpiritName; tall?: number; end?: number; own?: boolean } = {}): Cue => (c) => {
  // Over the ground an ultimate strikes it is so wide that whoever is caught stands in its eye.
  const { fx, b } = c, s = size * c.k, tall = (o.tall ?? 4.2) * s, w = c.R && !o.own ? max(1, (0.5 * c.R) / (1.55 * s)) : 1;
  c.flare(0.9);
  c.at(c.T * 0.8, () => {
    const T = o.run ? c.flight(c.len, 15) : 0, life = 0.95 + T, x0 = o.run || o.own ? c.x : c.tx, z0 = o.run || o.own ? c.z : c.tz, v = o.run ? c.len / T : 0, g = c.floor(x0, z0), sh = o.shell ?? Shell.Gale;
    const ex = o.run ? c.tx : x0, ez = o.run ? c.tz : z0;
    // It runs, and goes on turning where it arrives.
    if (o.run) fx.shell(sh, Form.Funnel, b.tone, x0, g, z0, 0.7 * s, 1.3 * s, 0.6 * tall, tall, T + 0.06, { twist: 3, top: 1.5, hold: 0.9, rep: 4, vx: c.dx * v, vz: c.dz * v });
    const still = { twist: 3, top: 1.5, hold: 0.62, rep: 4, delay: T };
    fx.shell(sh, Form.Funnel, b.tone, ex, g, ez, (o.run ? 1.25 : 0.9) * s * w, 1.55 * s * w, (o.run ? 0.95 : 0.6) * tall, tall, life - T, still);
    fx.shell(Shell.Gale, Form.Funnel, 'wind', ex, g, ez, 1.2 * s * w, 2 * s * w, 0.4 * tall, 0.8 * tall, (life - T) * 0.9, { ...still, twist: -2.6, top: 1.6, hold: 0.45, power: 0.32 });
    c.each(6, c.age, life * 0.6, (i, u) => {
      const m = o.run ? min(1, (u * life * 0.6) / T) : 1, px = x0 + (ex - x0) * m, pz = z0 + (ez - z0) * m;
      fx.arc(b.stroke, b.tone, px, g + (0.12 + 0.75 * u) * tall, pz, rnd() * TAU, (0.8 + u) * s * w, (1.3 + 1.1 * u) * s * w, 4.2, 0.34, { width: 0.34 / w, draw: 0.35, spin: 8, roll: about(0.12) });
      for (let j = fx.n(4); j-- > 0;) { const a = rnd() * TAU, r = (0.9 + u) * s * w; c.shed(px + sin(a) * r, g + rnd() * 0.7 * tall, pz + cos(a) * r, cos(a) * 6, 3.4, -sin(a) * 6, 0.9 * s); }
      c.dust(px, pz, 0.6 * s, b.boom === 'fire' ? b.smoke : undefined);
    });
    if (o.body) fx.spirit(o.body, b.matter, b.skin ?? b.tone, ex, g, ez, ex, g + tall, ez, c.yaw, 0.95 * s, life * 0.9, { pitch: 1.1, spin: 5, arrive: 0.8, hold: 0.75, eyes: b.eyes, trail: 1 });
    c.at(c.age + T + 0.1, () => c.boom(ex, g + 1.2 * s, ez, (o.end ?? 0.8) * s));
  });
};

// ───── out of the ground and the sky ─────
/** Columns of the hero's element. */
export const pillar = (n = 1, size = 1, o: { shell?: ShellKind; tall?: number; path?: boolean; tone?: Tone } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, tall = (o.tall ?? 5.5) * s;
  c.flare(0.9);
  c.each(n, c.T * 0.9, c.R ? min(0.2, (n - 1) * 0.06) : (n - 1) * 0.09, (i, u) => {
    const r = c.R ? 0.66 * c.R : 1.7 * s, [x, z] = o.path ? c.ahead(c.len * (0.3 + 0.7 * u)) : n > 1 ? c.ahead(cos((i / n) * TAU) * r, sin((i / n) * TAU) * r, c.tx, c.tz) : [c.tx, c.tz], g = c.floor(x, z), q = n > 1 ? 0.72 * s : s;
    // A column between the camera and the target stays low enough to look over.
    const ex = fx.eye.x - c.tx, ez = fx.eye.z - c.tz, nearer = ((x - c.tx) * ex + (z - c.tz) * ez) / max(0.01, hypot(ex, ez)), h = n > 1 && nearer > 0.4 ? min(tall, 1.2 + 0.85 * nearer) : tall;
    fx.shell(o.shell ?? b.wall, Form.Column, o.tone ?? b.tone, x, g, z, 0.7 * q, 1.15 * q, 0.45 * h, h, 0.62, { top: 1.25, twist: 1.2, hold: 0.42, rep: 3 });
    fx.shell(Shell.Light, Form.Column, b.spark, x, g, z, 0.35 * q, 0.5 * q, 0.7 * h, h, 0.3, { top: 0.8, power: 0.85 });
    c.boom(x, g + 1.1 * q, z, (n > 3 ? 0.55 : n > 1 ? 0.7 : 0.85) * q);
    for (let j = fx.n(7); j-- > 0;) { const a = rnd() * TAU; c.shed(x + sin(a) * 0.8 * q, g + rnd() * 0.5 * h, z + cos(a) * 0.8 * q, sin(a), 7 + rnd() * 5, cos(a), n > 3 ? 0.7 * q : q, rnd() * 0.2); }
  });
};
/** Needles break out of the ground toward the target, or all round the hero. */
export const spikes = (n = 9, size = 1, o: { ring?: boolean; of?: [StuffKind, Tone]; end?: number } = {}): Cue => (c) => {
  const { b } = c, s = size * c.k, [m, t] = o.of ?? b.solid ?? [Stuff.Rock, 'stone' as Tone];
  c.flare(0.9);
  c.each(n, c.T * 0.8, o.ring ? 0.1 : 0.2, (i, u) => {
    const a = (i / n) * TAU, [x, z] = o.ring ? [c.x + sin(a) * 1.9 * s, c.z + cos(a) * 1.9 * s] : c.ahead(1.1 + ((c.fanReach ? 0.83 * c.fanReach : c.len) - 1.1) * u, about(0.45) * s), g = c.floor(x, z), q = (o.ring ? 1 : 0.65 + 0.7 * u) * s;
    for (const side of o.ring ? [0] : [-1, 0, 1]) {
      const [px, pz] = c.ahead(0, side * (c.fanReach && !o.ring ? max(0.55 * q, 0.36 * c.fanReach * u) : 0.55 * q), x, z);
      c.spike(m, t, px, pz, o.ring ? a : c.yaw + side * 0.9, 0.35 + rnd() * 0.25, (side ? 1.3 : 2) * q * (0.85 + rnd() * 0.3), 0.55 * q, 0.85 + rnd() * 0.25);
    }
    c.smoke(1, x, g + 0.2, z, 0.6 * q, b.smoke, { life: 0.55 });
    if (rnd() < 0.6) c.shed(x, g + 0.6, z, about(3), 3, about(3), q);
    if (u === 1 && !o.ring) c.boom(c.tx, c.ty + 1.1 * s, c.tz, (o.end ?? 0.95) * s);
  });
  if (o.ring) c.at(c.T, () => { c.boom(c.x, c.floor(c.x, c.z) + 0.6, c.z, 0.9 * s); });
};
/** Things falling from the sky all over the target. */
export const rain = (n: number, what: 'light' | 'lance' | 'rock' | 'bolt' | SpiritName, size = 1, o: { of?: [StuffKind, Tone]; wide?: number; span?: number; end?: number; matter?: MatterKind; tone?: Tone } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, R = c.R ? 0.9 * c.R : (o.wide ?? 2) * c.k, span = o.span ?? max(0.35, c.D);
  c.flare(0.9);
  c.at(c.T * 0.4, () => { fx.mark(Mark.Glow, b.tone, c.tx, c.ty, c.tz, R, 1.5 * R, span + 0.4, { power: 0.7 }); });
  c.each(fx.n(n), c.T * 0.6, span, (i, u) => {
    const a = i * 2.4 + about(0.3), r = R * Math.sqrt((i + 0.4) / n);
    const [x, z] = c.fanReach && u < 1 ? c.fanPoint(i, (0.4 + 0.56 * Math.sqrt(u)) * c.fanReach, 0.65)
      : [c.tx + sin(a) * r, c.tz + cos(a) * r];
    const g = c.floor(x, z), h = 8.5 * max(1, 0.8 * s), lx = x - c.dx * 2.4, lz = z - c.dz * 2.4;
    let T = 0.2;
    if (what === 'light') { T = 0.07; fx.line(Line.Ray, b.tone, lx, g + h, lz, x, g, z, 0.2 * s, 0.24, { tip: 0.7, reach: 0.3 }); }
    else if (what === 'bolt') { T = 0.02; c.bolt(lx, g + h, lz, x, g, z, 0.34 * s, b.volt ?? b.tone, { life: 0.3 }); }
    else if (what === 'lance') { const [m, t] = o.of ?? b.solid ?? [Stuff.Metal, b.tone]; fx.lance(m, t, lx, g + h, lz, (x - lx) / T, -h / T, (z - lz) / T, 2.6 * s, 0.6 * s, T + 0.02, { hold: 0.95 }); c.spike(m, t, x, z, c.yaw + PI, 0.28, 1.5 * s, 0.42 * s, 0.7, T); c.wake(lx, g + h, lz, x, g, z, T, 0.6 * s, 5); }
    else if (what === 'rock') { T = 0.3; const [m, t] = o.of ?? b.solid ?? [Stuff.Rock, 'stone' as Tone]; fx.chunk(m, t, lx, g + h, lz, (x - lx) / T, -h / T, (z - lz) / T, 1.25 * s, T + 0.02, { g: 0, hold: 0.97 }); c.with(b.boom === 'gravity' ? Kinds.fire : b, () => c.wake(lx, g + h, lz, x, g, z, T, 1.1 * s, 10)); }
    else { T = 0.22; const m = o.matter ?? b.matter; fx.spirit(what, m, o.tone ?? b.skin ?? b.tone, lx, g + h, lz, x, g + 0.5 * s, z, atan2(x - lx, z - lz), s, T / 0.8, { pitch: -1.15, arrive: 0.8, hold: 0.85, from: 0.7, eyes: b.eyes, trail: m < Matter.Flesh ? 1 : 0 }); c.wake(lx, g + h, lz, x, g, z, T, s, 7); }
    c.at(c.age + T, () => {
      if (u === 1) c.boom(c.tx, c.ty + 1.1 * c.k, c.tz, (o.end ?? 1.1) * c.k);
      else if (what === 'rock' || (what !== 'light' && what !== 'lance' && what !== 'bolt')) c.boom(x, g + 0.6 * s, z, 0.62 * s);
      else { c.pop(x, g + 0.4, z, 0.9 * s + 0.2); fx.mark(b.mark, b.tone, x, g, z, 0.5 * s, 0.95 * s, 0.8); }
    });
  });
};
/** Lightning out of a clear sky, or out of a thundercloud. */
export const strike = (n = 3, size = 1, o: { cloud?: boolean; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, volt = b.volt ?? b.tone, top = (c.R ? 9.5 : 7.5) * max(1, 0.75 * s);
  c.flare(0.9);
  if (o.cloud !== false) c.at(c.T * 0.1, () => {
    // A whirl of storm clouds with an open eye: nobody below disappears under it.
    const r = c.R ? 0.62 * c.R : 2 * s, life = c.T * 0.9 + 0.55, y = c.ty + top * 0.62;
    for (const q of [1, -1]) fx.shell(Shell.Smoke, Form.Column, 'storm', c.tx, y + (q > 0 ? 0 : 0.5), c.tz, 0.7 * r, (q > 0 ? 1 : 0.72) * r, 0.5 * s, 1.5 * s, life, { twist: 2.2 * q, top: 1.35, hold: 0.7, rep: 6, power: 0.85 });
    c.each(max(3, Math.round(life * 9)), c.age, life * 0.75, () => { const a = rnd() * TAU, q = r * (0.7 + 0.4 * rnd()); c.bolt(c.tx + sin(a) * q, y + rnd() * s, c.tz + cos(a) * q, c.tx + sin(a + 0.9) * q, y + rnd() * s, c.tz + cos(a + 0.9) * q, 0.13 * s, volt, { life: 0.14 }); });
  });
  // A further press of an ultimate leaves no time for a long thunderstorm: all of it falls at once.
  c.each(n, c.T, max(0.05, min((n - 1) * 0.1, (c.s.zone?.windup ?? 9) * 0.55)), (i, u) => {
    const a = i * 2.4 + about(0.4), r = u === 1 ? 0 : c.R ? (0.35 + 0.55 * rnd()) * c.R : (0.7 + rnd()) * s, x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z), w = (u === 1 ? 0.5 : 0.3) * s;
    c.bolt(x + about(1), c.ty + top, z - 0.5, x, g, z, w, volt, { life: 0.32, stray: 0.85 });
    c.bolt(x + about(1.4), c.ty + top, z - 0.5, x, g, z, 0.5 * w, b.spark, { life: 0.24, stray: 1.2, delay: 0.04 });
    if (u === 1) c.boom(x, g + 1.1 * s, z, (o.end ?? 1.05) * s);
    else { c.pop(x, g + 0.5, z, 1.2 * s); c.crawl(4, x, g + 0.3, z, 1.4 * s, volt, 0.16 * s); }
  });
};
/** A great rock (or a sun) comes down. */
export const meteor = (size = 1, o: { of?: [StuffKind, Tone]; n?: number; sun?: boolean } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1;
  c.flare(0.9);
  c.each(n, c.T * 0.5, (n - 1) * (c.R ? 0.05 : 0.16), (i) => {
    // Several of them leave the middle of an ultimate's ground open, and the way the camera looks at it.
    const side = (i - (n - 1) / 2) * 2.2 * s, turn = atan2(c.tx - fx.eye.x, c.tz - fx.eye.z) + i * ((2 * TAU) / 3 / max(1, n - 1)) - TAU / 3;
    const [x, z] = !c.R || n < 2 ? c.ahead(0, side, c.tx, c.tz) : [c.tx + sin(turn) * 0.52 * c.R, c.tz + cos(turn) * 0.52 * c.R], g = c.floor(x, z), T = 0.34 * max(0.6, c.hurry), h = 9 * max(1, 0.8 * s), [ax, az] = c.R ? c.behind(x, z, 4 * s) : [x - c.dx * 5 * s, z - c.dz * 5 * s];
    if (o.sun) fx.shell(Shell.Orb, Form.Ball, b.tone, ax, g + h, az, 1.1 * s, 1.5 * s, 0, 0, T + 0.05, { vx: (x - ax) / T, vy: -h / T, vz: (z - az) / T, hold: 0.95 });
    else { const [m, t] = o.of ?? (b.boom === 'gravity' ? [Stuff.Lava, 'magma' as Tone] : b.solid) ?? [Stuff.Lava, 'magma' as Tone]; fx.chunk(m, t, ax, g + h, az, (x - ax) / T, -h / T, (z - az) / T, 2.5 * s, T + 0.03, { g: 0, spin: 5, hold: 0.97 }); }
    c.with(o.of?.[0] === Stuff.Rock || b.boom === 'gravity' ? Kinds.fire : b, () => { c.wake(ax, g + h, az, x, g, z, T, 2 * s, 18); });
    fx.mark(Mark.Glow, b.tone, x, g, z, 0.6 * s, 2.2 * s, T + 0.1);
    c.at(c.age + T, () => { const q = c.R && n > 1 ? 0.62 : 1; c.boom(x, g + 1.1 * s, z, 1.15 * q * s); if (b.boom === 'gravity') c.with(Kinds.magma, () => c.boom(x, g + s, z, 0.9 * q * s)); });
  });
};

// ───── rays and breath ─────
const lips = (c: Cast): Spot => c.s.mouth?.() ?? from(c, 0.55, 0.82);
/** What a breath of each element is made of. */
const JETS: Partial<Record<Boom, FloodKind>> = {
  water: Flood.Water, venom: Flood.Water, mochi: Flood.Water, light: Flood.Light, gold: Flood.Light, love: Flood.Light, volt: Flood.Volt, galaxy: Flood.Light, smoke: Flood.Smoke, nika: Flood.Smoke, ice: Flood.Smoke, cut: Flood.Gale, claw: Flood.Gale, quake: Flood.Gale, petal: Flood.Gale, leaf: Flood.Gale, thread: Flood.Gale, rubber: Flood.Gale, gravity: Flood.Gale,
};
const TUBES: Partial<Record<FloodKind, JetKind>> = { [Flood.Water]: Jet.Water, [Flood.Light]: Jet.Light, [Flood.Volt]: Jet.Light, [Flood.Gale]: Jet.Light };
/**
 * A torrent of the hero's element: it gathers between the jaws (or in the hand) and breaks out as a great round beam that lies down on
 * the ground, while the element itself runs over all of it that is struck, right to the border. It burns on as long as it does harm
 * and turns with the head.
 */
export const torrent = (size = 1, o: { mouth?: boolean; wide?: number; boom?: number; volt?: Tone; girth?: number } = {}): Cue => (c) => {
  const stream = c.s.breath;
  const { fx, b } = c, s = size * (stream ? min(1.65, c.k) : c.k), zone = c.s.zone, core = b.core ?? b.spark, volt = o.volt ?? (c.s.id === 'kaido' && (c.s.form === 1 || c.s.form === 3) ? 'violetvolt' : b.boom === 'volt' ? undefined : b.volt), kind = JETS[b.boom] ?? Flood.Flame, burn = stream ? c.D : max(c.D, zone ? 0.35 : 0.42);
  const out = () => o.mouth === false ? c.hand() : lips(c), gape = min(1.5, 0.16 * c.s.height + 0.25) * min(1.3, size);
  c.flooded = true;
  c.flare(0.9);
  const p0 = out(), ball = fx.orb(core, p0.x, p0.y, p0.z, 0.12, c.T + 0.12, 1.1), growing = Math.ceil(c.T / 0.03);
  c.gather(p0, 1.5 * gape + 0.6, max(0.12, c.T), 16);
  c.each(growing, 0, c.T, (i, u) => {
    const p = out();
    ball.size((0.2 + 0.6 * u) * gape);
    ball.to(p.x, p.y, p.z, 0);
    if (i % 2) c.shed(p.x + about(gape), p.y + about(0.6 * gape), p.z + about(gape), 0, 1, 0, 0.8 * gape);
    if (volt && i % 3 === 0) c.bolt(p.x, p.y, p.z, p.x + about(2.4 * gape), p.y + about(1.6 * gape), p.z + about(2.4 * gape), 0.12 * gape, volt, { life: 0.16 });
  });
  // It sets off early enough to be at the target when it hurts.
  const lead = stream ? min(c.T, 0.14) : min(0.14, 0.25 * c.T);
  c.at(c.T, () => { const e = aim(c, 0.8); c.boom(e.x, e.y, e.z, 0.8 * s); });
  c.at(c.T - lead, () => {
    const line = zone?.shape === 'line', p = out(), g = max(c.floor(p.x, p.z), c.ty), R = stream?.endWidth ?? (c.R ? max(c.R, line ? 0 : min(5, 1.3 * c.R)) : min(5.6, max(1.9, 0.26 * c.far)) * (o.wide ?? 1));
    const long = () => { const q = out(); return (zone || stream ? hypot(c.tx - q.x, c.tz - q.z) + (stream ? 0 : 1.6) : max(c.far, c.len + 1.5) - 0.5); }, L = max(3, long()), life = burn + lead + (stream ? 0.22 : 0.85), reach = (stream ? lead : max(0.14, min(0.3, L / 85))) / life, dry = (burn + lead + (stream ? 0 : 0.08)) / life;
    const turn = () => { const q = out(), a = c.s.aim || stream ? atan2(c.tx - q.x, c.tz - q.z) : c.yaw; return { q, a }; }, high = min(1.3, 0.62 + 0.07 * R), full = line ? min(0.5, 7 / L) : 1, more = { reach, dry, full, from: max(0.3, p.y - g) };
    const { a: way } = turn(), run = (k: FloodKind, tone: Tone, wide: number, tall: number, sheets: number, speed: number, up = 0) => {
      // The footprint is independent of the height or lateral swing of the jaw.
      if (stream) fx.flood(k, tone, c.x, g + up, c.z, c.yaw, stream.length, stream.baseWidth * wide, R * wide,
        life, { ...more, from: 0, tall: tall * 0.62, sheets, speed });
      else fx.flood(k, tone, p.x, g + up, p.z, way, L, (0.3 + 0.3 * wide) * gape, wide * R, life, { ...more, tall: tall * high, sheets, speed });
      return fx.reins('flood');
    };
    const led = [run(kind, b.tone, 1, 2.4, 5, 36)];
    if (volt) led.push(run(Flood.Volt, volt, 0.95, 2.2, 3, 0, 0.3));
    // The beam itself: a skin of the element and a hot heart, wound round each other.
    // Over a broad cone it is broad soon after the jaws, or it would be a thread in the middle of all that is struck.
    const broad = !line && (stream || zone), throat = max(0.62 * gape, broad ? 0.36 * (stream?.baseWidth ?? zone?.mouth ?? 0) : 0);
    const thick = (o.girth ?? (line ? 0.6 : broad ? 0.64 : 0.56)) * R, tube = (tone: Tone, part: number, twist: number, speed: number, power = 1) => {
      fx.jet(TUBES[kind] ?? Jet.Flame, tone, p.x, p.y, p.z, way, L, throat * part, thick * part, life, { up: p.y - g, reach, dry, speed, full: line ? min(0.55, (2.2 * thick) / L) : broad ? 0.7 : 1, flat: min(0.95, 2.6 / thick + 0.35), twist, power });
      return fx.reins('jet');
    }, beams = [tube(b.tone, 1, 0.035, 38), tube(core, 0.6, -0.05, 52)];
    if (c.s.aim || c.s.mouth) c.each(Math.ceil(burn * 40), c.age, burn + lead, () => {
      const { q, a } = turn();
      for (let i = 0; i < led.length; i++) {
        if (stream) led[i].to(c.x, g + 0.3 * i, c.z, c.yaw);
        else led[i].to(q.x, g + 0.3 * i, q.z, a, 0, max(0.3, q.y - g - 0.3 * i));
      }
      const length = stream ? hypot(c.tx - q.x, c.tz - q.z) : undefined;
      for (const r of beams) r.to(q.x, q.y, q.z, a, 0, max(0, q.y - g), length);
    });
    const [sx, sz] = [sin(way), cos(way)];
    if (!zone && !stream) fx.shell(b.wall === Shell.Volt || b.wall === Shell.Smoke || b.wall === Shell.Water ? b.wall : Shell.Flame, Form.Wave, b.tone, p.x + sx, g, p.z + sz, 0.25 * R, R, 0.5 * R, 0.8 * R, L / 34 + 0.1, { yaw: way, pitch: 0, hold: 0.7, vx: sx * 32, vz: sz * 32 });
    const at = (u: number, side: number): [number, number] => {
      if (stream) return c.ahead(u * stream.length, side * (stream.baseWidth + u * (R - stream.baseWidth)));
      const { q, a } = turn(), w = R * (line ? 1 : u); return [q.x + sin(a) * L * u + cos(a) * side * w, q.z + cos(a) * L * u - sin(a) * side * w]; };
    // Forks travel down the outer skin, alternating sides. Keep the bright core clear.
    if (volt && c.s.mouth && L > 4) {
      const pulses = fx.n(Math.min(16, Math.ceil(burn * 8)));
      c.each(pulses, c.age + 0.08, burn, (i) => {
        const u = 0.14 + 0.17 * (i % 4), side = i % 2 ? -1 : 1;
        const [ax, az] = at(u, side * 0.58), [bx, bz] = at(u + 0.27, side * 0.89);
        const y = g + min(2.6, 0.54 * thick);
        c.bolt(ax, y + 0.55, az, bx, y, bz, min(0.4, 0.13 + 0.038 * R), volt,
          { life: 0.18, stray: min(1.15, 0.16 * R) });
      });
    }
    // Out of the jaws it comes in gulps, with torn rings of air round it.
    c.each(Math.ceil(burn / 0.03), c.age, burn, (i) => {
      const { q, a } = turn(), v = 26 + 12 * rnd(), dive = -(q.y - g) / max(4, 1.3 * (q.y - g) + 1), w = a + about(0.16);
      fx.puff(kind === Flood.Flame ? Puff.Flame : kind === Flood.Water ? Puff.Drop : Puff.Cloud, i % 3 ? b.tone : core, q.x, q.y, q.z, sin(w) * v, (dive + about(0.12)) * v, cos(w) * v, 0.3 + 0.12 * rnd(), 0.9 * gape, 2.6 * gape, { drag: 1.6, stretch: 1.2, near: 0 });
      if (i % 6 === 0) { fx.puff(Puff.Halo, core, q.x, q.y, q.z, 0, 0, 0, 0.26, 1.8 * gape, 2.6 * gape, { power: 0.75 }); c.hoop(q.x + sin(a) * gape, q.y + dive * gape, q.z + cos(a) * gape, 1.25 * gape, i % 12 ? b.tone : 'wind', 0.26, { v: 9, kind: i % 12 ? b.stroke : Stroke.Wind }); }
    });
    // Everywhere under it the ground breaks out.
    c.each(fx.n(Math.ceil((burn * (4 + 0.09 * L * R)) / 0.55)), c.age + 0.08, burn, (i) => {
      // On both sides of the beam, that is: its own body stays clean.
      const u = Math.sqrt(0.06 + 0.94 * rnd()), [x, z] = at(u, (i % 2 ? 1 : -1) * (0.58 + 0.36 * rnd())), f = c.floor(x, z), q = (0.7 + 0.5 * rnd()) * min(1.7, 0.8 + 0.09 * R);
      for (let j = fx.n(3); j-- > 0;) c.shed(x + about(0.8) * q, f + 0.3, z + about(0.8) * q, sin(way) * 5, 4 + rnd() * 5, cos(way) * 5, 1.5 * q);
      if (i % 4 === 0) c.pop(x, f + 0.7, z, 1.1 * q);
      if (volt) c.bolt(x + about(1.5) * q, f + (4 + 3 * rnd()) * q, z + about(1.5) * q, x, f, z, 0.24 * q, volt, { life: 0.2 });
    });
  });
  c.at(c.T + burn, () => { const e = aim(c, 0.9); c.boom(e.x, e.y, e.z, (o.boom ?? 1.15) * s); });
};
/** Jaws that snap shut on the target: fangs from above and from below, and the bite of them in the air. */
export const bite = (size = 1, o: { tone?: Tone; end?: number; at?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * (c.s.breath ? min(1.46, c.k) : c.k), tone = o.tone ?? 'bone', shut = 0.13;
  c.at(max(0, c.T - shut), () => {
    const g = c.ty, y = g + 3.4 * s;
    for (const i of [1, -1]) {
      const [x, z] = c.ahead(-0.9 * s, 0, c.tx, c.tz);
      c.blade(x, g + (i > 0 ? 3 : 0.5) * s, z, c.yaw, 2.4 * s, 2.9 * s, i * 2.9, 0.4, { roll: i * 0.1, width: 0.42, draw: 0.24, hold: 0.5 });
    }
    for (let i = 0; i < 9; i++) {
      const q = (i - 4) / 4, r = 2.5 * s, [x, z] = c.ahead(cos(q * 1.35) * r - 0.9 * s, sin(q * 1.35) * r, c.tx, c.tz), long = (i % 2 ? 1.9 : 2.7) * s, girth = 0.5 * s, delay = 0.012 * i;
      fx.spike(Stuff.Metal, tone, x, y, z, c.yaw + PI, PI - 0.16, long, girth, 0.42, { delay, hold: 0.6 });
      const [lx, lz] = c.ahead(0, 0.3 * s, x, z);
      c.spike(Stuff.Metal, tone, lx, lz, c.yaw + PI, 0.16, 0.8 * long, girth, 0.42, delay);
    }
  });
  c.at(c.T, () => { c.star(c.tx, c.ty + 1.4 * s, c.tz, 0.9 * s, b.spark); c.boom(c.tx, c.ty + 1.2 * s, c.tz, (o.end ?? 0.9) * s); });
};
/** One thick ray from hand, eye or mouth to the target. */
export const beam = (size = 1, o: { n?: number; mouth?: boolean; twist?: boolean; life?: number } = {}): Cue => (c) => {
  // Over the ground an ultimate strikes, or out of a dragon's jaws, a ray would be a thread: it is a torrent there.
  if (c.s.zone?.stream || o.mouth && c.s.mouth) { torrent(size, { mouth: !!o.mouth })(c); return; }
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1, life = o.life ?? max(0.42, c.D + 0.15);
  c.flare(0.9);
  const h0 = o.mouth ? lips(c) : c.hand();
  c.gather(h0, s, max(0.12, c.T));
  c.at(c.T, () => {
    for (let i = 0; i < n; i++) {
      const h = o.mouth ? lips(c) : c.hand(), side = (i - (n - 1) / 2) * 1.1 * s, [ax, az] = c.ahead(0, side, h.x, h.z), e = aim(c, 0.9), d = hypot(e.x - ax, e.z - az);
      fx.line(Line.Ray, b.tone, ax, h.y, az, e.x, e.y, e.z, 0.62 * s, life, { tip: 1.35, reach: 0.18, hold: 0.62 });
      fx.line(Line.Ray, b.spark, ax, h.y, az, e.x, e.y, e.z, 0.26 * s, life * 0.9, { tip: 1.2, reach: 0.18, hold: 0.55 });
      fx.line(Line.Ray, glare(c), ax, h.y, az, e.x, e.y, e.z, 0.11 * s, life * 0.85, { tip: 1.1, reach: 0.18, hold: 0.55 });
      if (o.twist !== false) fx.shell(b.wall === Shell.Flame ? Shell.Flame : Shell.Gale, Form.Column, b.tone, ax, h.y, az, 0.16 * s, 0.26 * s, 0.6 * d, d, life, { yaw: c.yaw, pitch: Math.asin(max(-0.9, min(0.9, (e.y - h.y) / d))), twist: 4, top: 4, hold: 0.5, power: 0.8 });
      fx.puff(Puff.Halo, b.spark, ax, h.y, az, 0, 0, 0, life, 1.6 * s, 2.2 * s, { power: 0.8 });
      c.hoop(ax, h.y, az, 1.1 * s, b.tone, 0.3, { kind: Stroke.Blade });
      c.wake(ax, h.y, az, e.x, e.y, e.z, 0.12, s, 9);
      fx.mark(Mark.Scar, b.tone, (c.x + c.tx) / 2, c.floor(c.x, c.z), (c.z + c.tz) / 2, d * 0.4, d * 0.55, 1.2, { rot: c.lie, wide: (0.7 * s) / d, delay: 0.05 });
    }
    c.at(c.age + 0.07, () => { const e = aim(c, 0.9); c.boom(e.x, e.y, e.z, s); });
    c.each(3, c.age + 0.16, life * 0.45, () => { const e = aim(c, 0.9); c.pop(e.x + about(0.6), e.y + about(0.5), e.z + about(0.6), 1.3 * s); });
  });
};
/** Fire, steam or wind blown out in a widening cone. */
export const breath = (size = 1, o: { kind?: PuffKind; wide?: number; mouth?: boolean; n?: number } = {}): Cue => (c) => {
  if (o.mouth !== false && c.s.mouth && !o.kind) { torrent(size, { wide: 1.15 })(c); return; }
  const { fx, b } = c, s = size * c.k, wide = o.wide ?? 0.34, kind = o.kind ?? (b.boom === 'fire' || b.boom === 'magma' || b.boom === 'soul' ? Puff.Flame : Puff.Cloud), span = max(0.34, c.D);
  c.flare(0.9);
  c.at(c.T, () => {
    const h = o.mouth === false ? c.hand() : lips(c), pitch = Math.asin(max(-0.8, min(0.8, (c.ty + 0.9 - h.y) / c.len)));
    fx.shell(b.wall === Shell.Flame ? Shell.Flame : b.wall === Shell.Water ? Shell.Water : Shell.Gale, Form.Crown, b.tone, h.x, h.y, h.z, 0.16 * s, 0.3 * s, 0.5 * c.len, 1.02 * c.len, span + 0.16, { yaw: c.yaw, pitch, twist: 2, top: 5.4, hold: 0.55, rep: 4, power: 0.7 });
    c.each(o.n ?? 30 + Math.round(34 * max(0, span - 0.34)), c.age, span, (i) => {
      const a = c.yaw + about(wide), p = pitch + about(wide * 0.5), v = (c.len / 0.26) * (0.8 + rnd() * 0.45), cp = cos(p);
      fx.puff(kind, i % 4 === 3 && kind === Puff.Flame ? b.spark : b.tone, h.x, h.y, h.z, sin(a) * cp * v, sin(p) * v + 0.6, cos(a) * cp * v, 0.36 + rnd() * 0.18, 0.5 * s, 2 * s, { drag: 1.4, stretch: 1.3, near: 0 });
      if (i % 3 === 0) c.shed(h.x, h.y, h.z, sin(a) * cp * v, sin(p) * v, cos(a) * cp * v, 0.9 * s);
    });
    c.at(c.age + 0.22, () => c.boom(c.tx, c.ty + s, c.tz, s));
    for (const u of [0.4, 0.7]) { const [x, z] = c.ahead(c.len * u); fx.mark(b.mark, b.tone, x, c.floor(x, z), z, 0.7 * s, (0.8 + u) * s, 1.3, { delay: 0.12 + u * 0.2 }); }
  });
};

// ───── places ─────
/** A clear dome with a hero's rule inside. */
export const room = (size = 1, o: { own?: boolean; cuts?: number } = {}): Cue => (c) => {
  const { fx, b } = c, R = o.own || !c.R ? 2.7 * size * c.k : c.R, x = o.own ? c.x : c.tx, z = o.own ? c.z : c.tz, g = c.floor(x, z), life = c.R ? c.T + 0.75 : 1;
  fx.shell(Shell.Film, Form.Dome, b.tone, x, g, z, 0.4 * R, R, 0.4 * R, 0.95 * R, life, { hold: 0.7, rep: 4 });
  fx.mark(Mark.Glow, b.tone, x, g, z, 0.5 * R, 1.15 * R, life, { hold: 0.6, power: 0.7 });
  fx.mark(Mark.Wave, b.tone, x, g, z, 0.3 * R, 1.05 * R, 0.4);
  if (o.cuts) c.each(o.cuts, c.T, 0.26, (i) => { const y = g + (0.6 + rnd() * 1.4) * c.k; c.gash(x + about(0.5 * R), y, z + about(0.4 * R), about(0.5) + (i & 1 ? PI : 0), 1.3 * R, i % 3 === 2 ? b.spark : b.tone, { life: 0.26, width: 0.2, bend: 0.8, kind: Stroke.Blade }); });
};
/** A hole of darkness (or crushing weight) that draws everything in, then bursts. */
export const hole = (size = 1, o: { own?: boolean; ball?: boolean } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, x = o.own ? c.x : c.tx, z = o.own ? c.z : c.tz, g = c.floor(x, z), T = c.T + 0.24;
  c.flare(0.9);
  fx.mark(b.boom === 'dark' ? Mark.Void : Mark.Pull, b.tone, x, g, z, 0.8 * s, o.own || !c.R ? 2.7 * s : c.R, T + 0.7, { spin: 5, hold: 0.6 });
  if (o.ball !== false) fx.shell(Shell.Orb, Form.Ball, b.tone, x, g + 2.3 * s, z - 0.5, 0.25 * s, 0.72 * s, 0, 0, T + 0.05, { hold: 0.9 });
  c.each(3, 0, T * 0.8, (i) => fx.arc(b.stroke, b.tone, x, g + (0.3 + 0.4 * i) * s, z, rnd() * TAU, 3 * s, 1 * s, 4, 0.36, { width: 0.4, draw: 0.35, spin: 7, roll: about(0.2) }));
  for (let i = fx.n(22); i-- > 0;) {
    const a = rnd() * TAU, d = (2.4 + rnd() * 1.6) * s, y = 0.3 + rnd() * 2, L = T * (0.6 + rnd() * 0.4), v = (d / L) * 1.2;
    if (i % 3) fx.puff(Puff.Streak, b.spark, x + sin(a) * d, g + y, z + cos(a) * d, -sin(a) * v, (2.2 * s - y) / L, -cos(a) * v, L, 0.18 * s, 0.05 * s, { drag: 0.4, stretch: 0.06, delay: rnd() * 0.12 });
    else if (b.solid) fx.chunk(b.solid[0], b.solid[1], x + sin(a) * d, g + 0.3, z + cos(a) * d, -sin(a) * v, 3, -cos(a) * v, (0.2 + rnd() * 0.3) * s, L, { g: 5 });
  }
  // Round the hero itself the blow falls on the rim: nobody disappears in it.
  if (o.own) c.each(5, T, 0.1, (i) => { const a = c.yaw + (i / 5) * TAU, r = 1.9 * s; c.boom(x + sin(a) * r, g + 0.8, z + cos(a) * r, 0.42 * s); });
  else c.at(T, () => c.boom(x, g + 1.3 * s, z, 1.05 * s));
};
/** The hero strikes the air and it breaks. */
export const quake = (size = 1, o: { tide?: boolean; n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1;
  c.flare(1);
  c.each(n, c.T, (n - 1) * 0.16, (i) => {
    const p = from(c, 1.2 + 0.2 * i, 0.5), [px, pz] = c.ahead(0, (i - (n - 1) / 2) * 1.6 * s, p.x, p.z);
    const w = s * (1 - 0.16 * i);
    fx.puff(Puff.Crack, b.tone, px, p.y + 0.3, pz, 0, 0, 0, 0.8, 2.6 * w, 3.4 * w, { near: 0.8 });
    c.star(px, p.y, pz, 0.6 * w);
    c.hoop(px, p.y, pz, 1.7 * s, b.tone, 0.32, { kind: Stroke.Wind });
    fx.mark(Mark.Rift, b.tone, (c.x + c.tx) / 2, c.floor(c.x, c.z), (c.z + c.tz) / 2, c.len * 0.34, c.len * 0.62, 1.5, { rot: c.lie, wide: 0.42 });
    for (let j = 1; j <= 3; j++) { const [x, z] = c.ahead(c.len * (j / 3.4)); c.hoop(x, p.y, z, (0.9 + 0.35 * j) * s, 'wind', 0.26, { delay: j * 0.035 }); c.rocks(3, x, z, 5, 0.8 * s, b.solid, j * 0.035); }
  });
  c.at(c.T + 0.12, () => c.boom(c.tx, c.ty + 1.3 * c.k, c.tz, 1.05 * s));
  if (o.tide) after(0.15, as('water', tide(1.1 * size, { quiet: true })))(c);
};
/** A wave higher than a house. */
export const tide = (size = 1, o: { quiet?: boolean; body?: SpiritName } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  if (!o.quiet) c.flare(1);
  c.at(c.T * 0.8, () => {
    const T = c.flight(c.len, 15), v = c.len / T, [ax, az] = c.ahead(0.8), g = c.floor(c.x, c.z);
    fx.shell(Shell.Water, Form.Wave, b.tone, ax, g, az, 1.6 * s, 2.5 * s, 1.1 * s, 2.6 * s, T + 0.14, { yaw: c.yaw, pitch: 0, vx: c.dx * v * 0.92, vz: c.dz * v * 0.92, hold: 0.82, rep: 3 });
    for (let i = 0; i < fx.n(18); i++) { const u = rnd(), [x, z] = c.ahead(c.len * u + 0.6, about(2) * s); fx.puff(Puff.Drop, b.tone, x, g + (0.6 + rnd() * 1.6) * s, z, c.dx * v * 0.7 + about(2), 3 + rnd() * 3, c.dz * v * 0.7 + about(2), 0.6, 0.4 * s, 0.14 * s, { g: 14, stretch: 0.05, delay: u * T }); }
    c.each(5, c.age, T, (i, u) => { const [x, z] = c.ahead(c.len * u); c.smoke(2, x, g + 0.2, z, 0.8 * s, 'steam', { life: 0.5, out: 2 }); fx.mark(Mark.Pool, b.tone, x, g, z, 0.8 * s, 1.7 * s, 0.9); });
    if (o.body) { const e = aim(c); fx.spirit(o.body, b.matter, b.tone, ax, g + 1.1 * s, az, e.x, e.y, e.z, c.yaw, 1.1 * s, T / 0.8, { arrive: 0.8, hold: 0.85, eyes: b.eyes, bow: 0.8, trail: 1 }); }
    c.at(c.age + T, () => c.boom(c.tx, c.ty + s, c.tz, 1.1 * s));
  });
};
/** Rolling smoke, poison or mist that swallows the place. */
export const cloud = (size = 1, o: { own?: boolean; skull?: boolean; life?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(0.9);
  c.at(c.T * 0.7, () => {
    const x = o.own ? c.x : c.tx, z = o.own ? c.z : c.tz, g = c.floor(x, z), life = o.life ?? 0.95;
    const wide = !o.own && c.R, out = wide ? 1.2 : 2.6;
    for (let i = fx.n(20); i-- > 0;) {
      const a = i * 2.4, r = wide ? (0.42 + 0.5 * rnd()) * wide : (0.8 + rnd() * 0.7) * s, [px, pz] = c.behind(x + sin(a) * r, z + cos(a) * r, 0.35 * s), q = wide ? s * (0.5 + 0.3 * rnd()) : s;
      fx.puff(Puff.Cloud, b.boom === 'smoke' || b.boom === 'dark' ? b.tone : b.smoke, px, g + rnd() * (wide ? 0.5 : 1.1) * s, pz, sin(a) * out * s, 0.4 + rnd(), cos(a) * out * s, life * (0.75 + rnd() * 0.4) * (wide ? 0.75 : 1), 0.8 * q, 2 * q, { drag: 2.4, spin: about(1), delay: rnd() * 0.12, near: 0 });
    }
    for (let i = 0; i < 3; i++) fx.arc(Stroke.Ink, b.tone, x, g + (0.4 + 0.5 * i) * s, z, rnd() * TAU, 1.4 * s, 2.5 * s, 4.4, 0.5, { width: 0.3, draw: 0.4, spin: 4, delay: i * 0.07, roll: about(0.15) });
    if (o.skull) for (let i = 0; i < 3; i++) fx.puff(Puff.Skull, b.tone, x + about(1.4) * s, g + 1.6 * s, z + about(0.8) * s, 0, 1.3, 0, life, 0.7 * s, 1.5 * s, { delay: 0.1 + i * 0.13, near: 0.3 });
    c.boom(x, g + 1 * s, z, 0.75 * s);
  });
};
/** Bands of the hero's element that close round the target and hold it. */
export const coil = (n = 5, size = 1, o: { end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(0.9);
  c.each(n, c.T * 0.85, 0.14, (i) => {
    const way = i & 1 ? -1 : 1, y = c.ty + (0.25 + (1.7 * i) / n) * s, lean = about(0.22);
    fx.arc(b.stroke, b.tone, c.tx, y, c.tz, i * 2.1, 3.2 * s, 1.05 * s, way * 5.2, 0.7, { width: 0.5, draw: 0.28, hold: 0.62, spin: way * 6, roll: lean });
    fx.arc(b.stroke, b.spark, c.tx, y + 0.1 * s, c.tz, i * 2.1 + 0.5, 3.4 * s, 1.2 * s, way * 4, 0.55, { width: 0.16, draw: 0.3, hold: 0.5, spin: way * 7, roll: lean });
  });
  c.at(c.T + 0.12, () => c.boom(c.tx, c.ty + s, c.tz, (o.end ?? 0.6) * s));
};
/** The eye of a storm: a wall of the hero's element turns round the place and leaves its middle alone. */
export const storm = (size = 1, o: { shell?: ShellKind; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, R = c.R ?? 3 * size * c.k, tall = (2.2 + 0.42 * R) * size, g = c.ty, life = 0.85;
  c.flare(1);
  c.at(c.T * 0.6, () => {
    fx.shell(o.shell ?? b.wall, Form.Crown, b.tone, c.tx, g, c.tz, 0.45 * R, 0.74 * R, 0.5 * tall, tall, c.T * 0.4 + life, { twist: 2.6, top: 1.22, hold: 0.62, rep: 7 });
    fx.mark(Mark.Pull, b.tone, c.tx, g, c.tz, 0.7 * R, R, c.T * 0.4 + life, { spin: -5, hold: 0.55, power: 0.55 });
    c.each(10, c.age, c.T * 0.4 + 0.55 * life, (i, u) => {
      const r = (0.6 + 0.3 * rnd()) * R;
      fx.arc(b.stroke, i % 3 === 2 ? b.spark : b.tone, c.tx, g + (0.12 + 0.75 * rnd()) * tall, c.tz, rnd() * TAU, r, 1.12 * r, 1.9 + rnd(), 0.42, { width: 0.13, draw: 0.35, hold: 0.45, spin: 5, roll: about(0.1) });
      for (let j = fx.n(3); j-- > 0;) { const a = rnd() * TAU, q = (0.55 + 0.35 * rnd()) * R; c.shed(c.tx + sin(a) * q, g + rnd() * (0.3 + 0.5 * u) * tall, c.tz + cos(a) * q, cos(a) * 9, 1.5, -sin(a) * 9, 1.1 * c.k); }
    });
  });
  c.at(c.T, () => c.boom(c.tx, g + 1.1 * c.k, c.tz, (o.end ?? 1) * c.k));
};
/** Lightning in every direction out of the hero's body. */
export const zap = (size = 1, o: { n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, volt = b.volt ?? b.tone;
  c.flare(1);
  c.at(c.T * 0.8, () => {
    const y = c.y + 0.45 * c.s.height, g = c.floor(c.x, c.z);
    fx.shell(Shell.Volt, Form.Dome, volt, c.x, g, c.z, 0.8 * s, 2.7 * s, 0.8 * s, 2.7 * s, 0.42, { rep: 5 });
    fx.mark(Mark.Glow, volt, c.x, g, c.z, 1 * s, 3 * s, 0.5);
    c.ring(c.x, c.z, 1.2 * s, volt);
    c.crawl(o.n ?? 9, c.x, y, c.z, 2.9 * s, volt, 0.26 * s);
    c.crawl(6, c.x, y, c.z, 2.3 * s, b.spark, 0.18 * s, 0.15);
    c.sparks(14, c.x, y, c.z, 12, { s });
    c.star(c.x, y, c.z, 0.8 * s);
    if (c.len < 6) c.at(c.age + 0.06, () => { c.bolt(c.x, y, c.z, c.tx, c.ty + 1.2, c.tz, 0.26 * s, volt); c.pop(c.tx, c.ty + 1.2, c.tz, 1.4 * s); });
  });
};
/** A bolt from the hand straight into the target. */
export const arcBolt = (n = 1, size = 1): Cue => (c) => {
  const s = size * c.k, volt = c.b.volt ?? c.b.tone;
  c.flare(0.9);
  c.gather(c.hand(), 0.8 * s, max(0.12, c.T));
  c.each(n, c.T, (n - 1) * 0.1, (i, u) => {
    const h = c.hand(), e = aim(c);
    for (const w of [0.42, 0.2]) c.bolt(h.x, h.y, h.z, e.x, e.y, e.z, w * s, w > 0.3 ? volt : c.b.spark, { life: 0.3, stray: w > 0.3 ? 0.55 : 0.95 });
    c.star(h.x, h.y, h.z, 0.55 * s);
    if (u === 1) c.boom(e.x, e.y, e.z, 0.95 * s); else c.pop(e.x, e.y, e.z, 1.3 * s);
  });
};
/** A shout that rolls outward in rings. */
export const roar = (size = 1, o: { cone?: boolean } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(1.1);
  c.each(3, c.T * 0.8, 0.2, (i) => {
    const m = from(c, 0.5, 0.8), g = c.floor(c.x, c.z);
    if (o.cone) c.hoop(m.x, m.y, m.z, (1 + 0.5 * i) * s, i & 1 ? b.tone : 'wind', 0.36, { grow: 2.6, v: c.len / 0.4, kind: i & 1 ? Stroke.Ink : Stroke.Wind });
    else { fx.shell(Shell.Skirt, Form.Crown, b.tone, c.x, g, c.z, 0.9 * s, (2.6 + 0.5 * i) * s, 0.7 * s, 1.7 * s, 0.42, { top: 1.5 }); c.ring(c.x, c.z, (1.1 + 0.3 * i) * s, i & 1 ? b.spark : b.tone); }
    fx.mark(Mark.Rays, i & 1 ? b.spark : b.tone, c.x, g, c.z, (o.cone ? 0.8 : 1.4) * s, (o.cone ? 1.7 + 0.3 * i : 3 + 0.6 * i) * s, 0.34);
    if (b.volt) c.crawl(4, c.x, m.y, c.z, 2.7 * s, b.volt, 0.22 * s);
  });
  c.at(c.T + 0.1, () => { c.dust(c.x, c.z, 1.3 * s); c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, 0.8 * s); });
};

// ───── the hero itself ─────
/** A dash: the hero's element is torn out behind it. */
export const dash = (o: { end?: number; size?: number; body?: SpiritName; flap?: number; matter?: MatterKind; tone?: Tone } = {}): Cue => (c) => {
  const { fx, b } = c, s = (o.size ?? 1) * c.k, y = 0.4 * c.s.height;
  let px = c.x, pz = c.z;
  c.flare(0.8);
  c.hoop(c.x - c.dx * 0.4, c.y + y, c.z - c.dz * 0.4, 1.5 * s, 'wind', 0.3);
  c.dust(c.x, c.z, 0.8 * s);
  if (o.body) fx.spirit(o.body, o.matter ?? b.matter, o.tone ?? b.skin ?? b.tone, c.x, c.y + y, c.z, ...((): [number, number, number] => { const [x, z] = c.ahead(min(c.len, 7)); return [x, c.y + y, z]; })(), c.yaw, 1.25 * s, 0.46, { arrive: 0.75, hold: 0.7, flap: o.flap, eyes: b.eyes, trail: 1 });
  c.each(9, 0.03, 0.3, (i) => {
    const step = hypot(c.x - px, c.z - pz), h = c.y + y;
    for (let j = fx.n(3); j-- > 0;) { const [sx, sz] = c.ahead(-0.2 - rnd() * max(0.4, step), about(0.5) * s); c.shed(sx, h + about(0.8), sz, -c.dx * 3, 0.3, -c.dz * 3, 0.95 * s); }
    const [lx, lz] = c.ahead(-0.4, about(0.9) * s);
    fx.puff(Puff.Streak, i & 1 ? 'wind' : b.spark, lx, h + about(0.9), lz, c.dx * 16, 0, c.dz * 16, 0.2, 0.13 * s, 0.05 * s, { stretch: 0.1, drag: 3 });
    if (step > 0.35) fx.line(Line.Ray, b.tone, px, h, pz, c.x, h, c.z, 0.5 * s, 0.26, { reach: 0.05, tip: 1, hold: 0.2, power: 0.6 });
    if (i % 4 === 2) c.hoop(c.x, h, c.z, 1.2 * s, b.tone, 0.24, { kind: b.stroke === Stroke.Flame ? Stroke.Flame : Stroke.Wind });
    px = c.x; pz = c.z;
  });
  if (o.end !== 0) c.at(max(0.3, c.T + 0.08), () => c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, (o.end ?? 0.75) * s));
};
/** Gone here, there the next moment. */
export const blink = (o: { end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = c.k, x0 = c.x, z0 = c.z, y0 = c.y, puffOut = (x: number, y: number, z: number, k: number) => {
    fx.shell(Shell.Light, Form.Column, b.tone, x, y, z, 0.55 * k, 0.12 * k, 1.2 * c.s.height, 1.7 * c.s.height, 0.26, { top: 0.6, power: 0.9 });
    fx.mark(Mark.Rays, b.tone, x, y, z, 0.8 * k, 1.9 * k, 0.3);
    c.ring(x, z, 0.7 * k);
    for (let i = fx.n(8); i-- > 0;) { const a = rnd() * TAU; c.shed(x + sin(a) * 0.5, y + rnd() * c.s.height, z + cos(a) * 0.5, sin(a) * 5, 1, cos(a) * 5, 0.85 * k); }
  };
  puffOut(x0, y0, z0, s);
  c.at(0.22, () => {
    const d = hypot(c.x - x0, c.z - z0), h = 0.45 * c.s.height;
    if (d > 1) fx.line(b.boom === 'volt' ? Line.Bolt : Line.Ray, b.volt ?? b.tone, x0, y0 + h, z0, c.x, c.y + h, c.z, 0.3 * s, 0.28, { stray: 0.7, reach: 0.1, tip: 1 });
    puffOut(c.x, c.y, c.z, 1.1 * s);
  });
  if (o.end !== 0) c.at(0.32, () => c.boom(c.tx, c.ty + 1.2 * s, c.tz, (o.end ?? 0.7) * s));
};
/** From above, straight into the ground. */
export const slam = (size = 1, o: { body?: SpiritName; matter?: MatterKind; tone?: Tone; own?: boolean; n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, n = o.n ?? 1;
  c.flare(0.9);
  c.each(n, c.T * 0.8, (n - 1) * 0.16, (i) => {
    const near = o.own ? 1.3 : max(1.4, c.len - 0.2), [x, z] = c.ahead(near, (i - (n - 1) / 2) * 1.5 * s), g = c.floor(x, z), [cx, cz] = c.ahead(near - 2.1 * s, 0, x - c.dx * near, z - c.dz * near);
    fx.arc(b.stroke, b.tone, cx, g + 0.6 * s, cz, c.yaw, 2.3 * s, 2.7 * s, -2.1, 0.32, { roll: UP, turn: 0.75, width: 0.42, draw: 0.3, hold: 0.45 });
    if (o.body) { const m = o.matter ?? b.matter; fx.spirit(o.body, m, o.tone ?? b.skin ?? b.tone, x - c.dx * 1.6 * s, g + 5 * s, z - c.dz * 1.6 * s, x, g + 0.6 * s, z, c.yaw, 1.15 * s, 0.26, { pitch: -1.2, arrive: 0.6, hold: 0.8, eyes: b.eyes, trail: m < Matter.Flesh ? 1 : 0 }); }
    else for (let j = fx.n(8); j-- > 0;) fx.puff(Puff.Streak, 'wind', x + about(0.9) * s, g + (2.5 + rnd() * 2) * s, z + about(0.9) * s, 0, -22, 0, 0.16, 0.16 * s, 0.06 * s, { stretch: 0.07, drag: 0.1 });
    c.at(c.age + 0.14, () => {
      if (c.fanReach && !o.own) {
        const wave = min(0.43 * c.fanReach, 2.2 * s);
        fx.mark(Mark.Wave, b.tone, x, g, z, 0.3 * wave, wave, 0.33, { hold: 0.22 });
        for (const dir of [-1, 1]) {
          const [px, pz] = c.ahead(-0.18 * wave, dir * 0.72 * wave, x, z);
          c.rocks(3, px, pz, 6.5, 0.55 * s, b.solid, 0.06);
        }
      }
      c.boom(x, g + 0.7 * s, z, 1.05 * s);
      fx.mark(Mark.Rift, b.tone, x, g, z, 1.4 * s, 2.4 * s, 1.4);
      fx.shell(Shell.Skirt, Form.Crown, 'dust', x, g, z, 0.8 * s, 2 * s, 0.7 * s, 1.5 * s, 0.42, { top: 1.6 });
      c.rocks(7, x, z, 6, s);
      c.dust(x, z, 1.15 * s);
    });
  });
};
/** A shield round the hero that throws the blow back. */
export const guard = (o: { size?: number; back?: boolean; shell?: ShellKind } = {}): Cue => (c) => {
  const { fx, b } = c, s = (o.size ?? 1) * c.k, h = c.s.height, g = c.floor(c.x, c.z);
  c.flare(1);
  fx.shell(o.shell ?? Shell.Film, Form.Ball, b.tone, c.x, g - 0.1 * h, c.z, 0.8 * s, 1.55 * s, 0.9 * h, 1.3 * h, 0.75, { hold: 0.6, rep: 4 });
  for (let i = 0; i < 2; i++) fx.arc(b.stroke, b.tone, c.x, g + 0.45 * h, c.z, i * PI, 1.4 * s, 1.75 * s, 3, 0.55, { width: 0.26, draw: 0.3, spin: 7, roll: i ? 0.3 : -0.3 });
  fx.puff(Puff.Glint, b.spark, c.x + c.dx, g + 0.7 * h, c.z + c.dz, 0, 0, 0, 0.35, 2.2 * s, 0.4 * s, { near: 1 });
  if (o.back !== false) c.at(c.T + 0.1, () => {
    c.ring(c.x, c.z, 1.25 * s);
    c.dust(c.x, c.z, 1.05 * s);
    fx.shell(Shell.Skirt, Form.Crown, b.tone, c.x, g, c.z, 1 * s, 2.3 * s, 0.7 * s, 1.5 * s, 0.4, { top: 1.6 });
    if (c.len < 5) c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, 0.7 * s);
    else for (let i = fx.n(10); i-- > 0;) { const a = rnd() * TAU; c.shed(c.x + sin(a) * s, g + rnd() * h * 0.7, c.z + cos(a) * s, sin(a) * 8, 1.5, cos(a) * 8, s); }
  });
};
/** Thrusts too fast to count: fingers, rapiers, claws. */
export const jabs = (n = 9, size = 1, o: { kind?: 'point' | 'claw' | 'kick'; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, span = max(0.3, c.D * 0.9);
  c.flare(0.8);
  c.each(fx.n(n), c.T * 0.75, span, (i, u) => {
    const a = from(c, 0.8, 0.4 + rnd() * 0.3), q = about(0.75) * s, e = aim(c, 0.6 + rnd() * 1.2);
    const side = c.fanReach && u < 1 && i % 3 !== 0;
    const [bx, bz] = side ? c.fanPoint(i, (0.65 + 0.25 * u) * c.fanReach) : c.ahead(-0.1, u === 1 ? 0 : q, e.x, e.z);
    const [ax, az] = c.ahead(0, q * 0.4, a.x, a.z);
    if (side && o.kind === 'kick') {
      // Sanji's kicks carve alternating rising and falling arcs; flames follow the boot colour.
      const dir = i & 1 ? 1 : -1;
      c.blade(ax, a.y, az, atan2(bx - ax, bz - az), 0.18 * c.fanReach, 0.75 * c.fanReach, dir * 1.25,
        0.24, { roll: dir * 0.48, width: 0.25, draw: 0.32, hold: 0.43 });
    }
    else if (o.kind === 'kick') fx.arc(b.stroke, b.tone, c.x + c.dx * 0.3, a.y, c.z + c.dz * 0.3, c.yaw + about(0.25), 1.7 * s, 2.3 * s, (i & 1 ? -1 : 1) * 2.1, 0.24, { roll: about(1.1), width: 0.42, draw: 0.3, hold: 0.4 });
    else if (o.kind !== 'claw') fx.line(Line.Ray, b.tone, ax, a.y, az, bx, e.y, bz, 0.27 * s, 0.2, { tip: 0.2, reach: 0.35, hold: 0.42 });
    if (o.kind === 'claw' || (o.kind === 'kick' && i % 3 === 0)) c.gash(bx, e.y, bz, (i & 1 ? 0.7 : 2.4) + about(0.4), 2.7 * s, b.tone, { kind: o.kind === 'claw' ? Stroke.Claw : b.stroke, life: 0.24, width: 0.42, back: !!(i & 1) });
    if (i % 3 === 0) c.hoop((ax + bx) / 2, (a.y + e.y) / 2, (az + bz) / 2, 0.75 * s, 'wind', 0.2);
    c.at(c.age + 0.05, () => { c.pop(bx, e.y, bz, 0.95 * s); if (u === 1) c.boom(c.tx, c.ty + 1.25 * c.k, c.tz, (o.end ?? 0.85) * s); });
  });
};
/** Kicks that burn, blow after blow. */
export const kicks = (n = 6, size = 1, end = 0.9): Cue => jabs(n, size, { kind: 'kick', end });

// ───── moves put together ─────
/** A dash that ends in something. */
export const rush = (then: Cue, o: Parameters<typeof dash>[0] = {}, t = 0.08): Cue => all(dash({ end: 0, ...o }), after(t, then));
/** Gone, and there with a blow. */
export const warp = (then: Cue, t = 0.18): Cue => all(blink({ end: 0 }), after(t, then));
/** A gust from the chest or a gun: rings of torn air. */
export const gust = (size: number): Cue => as('gale', all(breath(size, { mouth: false, kind: Puff.Cloud, wide: 0.24, n: 24 }), roar(size, { cone: true })));

// ───── what follows on an ultimate ─────
/** Something that waits on the foe goes off from the inside. `of`: what breaks off it. */
export const within = (size = 1, o: { of?: [StuffKind, Tone]; n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, e = aim(c, 1.2);
  // It beats twice, tighter each time, and draws everything in.
  c.each(2, 0, c.T * 0.55, (i) => {
    fx.arc(b.stroke, i ? b.spark : b.tone, e.x, e.y + about(0.2), e.z, rnd() * TAU, (2.1 - 0.5 * i) * s, 0.55 * s, 5.2, 0.3, { width: 0.32, draw: 0.3, hold: 0.45, spin: 9, roll: about(0.35) });
    fx.puff(Puff.Halo, b.tone, e.x, e.y, e.z, 0, 0, 0, 0.24, 1.9 * s, 0.6 * s, { power: 0.75 });
  });
  c.gather(e, 1.4 * s, max(0.12, c.T), 12);
  c.at(c.T, () => {
    c.boom(e.x, e.y, e.z, s);
    fx.mark(Mark.Rays, b.spark, e.x, c.ty, e.z, 1.1 * s, 2.9 * s, 0.34);
    for (const lean of [0, 1]) fx.arc(Stroke.Wind, lean ? b.tone : 'wind', e.x, e.y, e.z, rnd() * TAU, 0.6 * s, 2.7 * s, TAU * 0.97, 0.3, { width: 0.24, draw: 0.05, hold: 0.35, roll: lean ? 0.5 : -0.35, pitch: 0.25 });
    if (b.volt) c.crawl(5, e.x, e.y, e.z, 2.5 * s, b.volt, 0.2 * s);
    if (o.of) c.rocks(o.n ?? 10, e.x, e.z, 7, 0.95 * s, o.of);
  });
};
/** Whoever the hero holds is hurled from where the move starts, high through the air, into the ground at its end. */
export const hurl = (size = 1): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, o = c.s.from ?? c.s.at, ax = o.x, az = o.z, dx = c.tx - ax, dz = c.tz - az, ay = c.floor(ax, az) + 1.2, top = 1.7 + 0.18 * hypot(dx, dz);
  const way = (u: number): [number, number, number] => [ax + dx * u, ay + (c.ty + 0.7 - ay) * u + 4 * top * u * (1 - u), az + dz * u];
  c.flare(1);
  let last = way(0);
  c.each(9, 0.02, max(0, c.T - 0.03), (i, u) => {
    const p = last, q = way(u);
    last = q;
    if (i) fx.line(Line.Ray, b.tone, ...p, ...q, 0.42 * s, 0.34, { reach: 0.05, tip: 1.15, hold: 0.25, power: 0.8 });
    for (let j = fx.n(3); j-- > 0;) c.shed(q[0] + about(0.6) * s, q[1] + about(0.6) * s, q[2] + about(0.6) * s, -dx * 0.6, 0.6, -dz * 0.6, 0.95 * s);
    if (i % 3 === 1) c.hoop(q[0], q[1], q[2], 1.1 * s, 'wind', 0.28);
  });
  c.at(c.T, () => {
    const { tx, ty, tz } = c;
    c.boom(tx, ty + 0.8 * s, tz, 1.05 * s);
    fx.mark(Mark.Rift, b.tone, tx, ty, tz, 1.5 * s, 2.5 * s, 1.5);
    fx.shell(Shell.Skirt, Form.Crown, 'dust', tx, ty, tz, 0.9 * s, 2.1 * s, 0.7 * s, 1.5 * s, 0.42, { top: 1.6 });
    c.rocks(9, tx, tz, 6.5, s);
    c.dust(tx, tz, 1.2 * s);
  });
};
/** Needles break out all over the ground that is struck. */
export const forest = (n = 14, size = 1, of?: [StuffKind, Tone], o: { end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, R = c.R ?? 2.5 * s, [m, t] = of ?? b.solid ?? [Stuff.Rock, 'stone' as Tone];
  c.flare(0.9);
  c.each(fx.n(n), c.T * 0.8, 0.16, (i) => {
    const r = R * Math.sqrt(0.14 + (0.74 * (i + 0.5)) / n), a = i * 2.4 + about(0.3), x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, q = (0.8 + rnd() * 0.5) * s;
    c.spike(m, t, x, z, a, 0.1 + rnd() * 0.28, 2.7 * q, 0.55 * q, 0.95 + rnd() * 0.3);
    c.smoke(1, x, c.floor(x, z) + 0.2, z, 0.6 * q, b.smoke, { life: 0.5 });
    c.shed(x, c.ty + 1.2 * q, z, about(2), 5, about(2), q);
  });
  c.at(c.T, () => c.boom(c.tx, c.ty + 1.1 * s, c.tz, (o.end ?? 1) * s));
};

// ───── steps of a chain ─────
/** Everything round the hero is struck at once; the hero stands in the calm middle. */
export const nova = (size = 1, o: { shell?: ShellKind; of?: [StuffKind, Tone]; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, R = (c.s.radius ?? 4) * size, q = 0.24 * R;
  c.flare(1);
  c.at(c.T * 0.7, () => {
    const { x, z } = c, g = c.floor(x, z), tall = 0.8 + 0.3 * R;
    fx.shell(o.shell ?? b.wall, Form.Crown, b.tone, x, g, z, 0.32 * R, 0.9 * R, 0.5 * tall, tall, 0.52, { top: 1.22, twist: 1.6, hold: 0.42, rep: 6 });
    fx.shell(Shell.Skirt, Form.Crown, b.spark, x, g, z, 0.25 * R, 1.04 * R, 0.4, 1.1, 0.36, { top: 1.4, rep: 5, power: 0.8 });
    fx.mark(Mark.Wave, b.tone, x, g, z, 0.2 * R, 1.08 * R, 0.42);
    fx.mark(Mark.Wave, b.spark, x, g, z, 0.15 * R, 0.86 * R, 0.46, { delay: 0.07, power: 0.7 });
    fx.mark(Mark.Rays, b.tone, x, g, z, 0.5 * R, 1.05 * R, 0.34);
    for (let i = 0; i < 3; i++) fx.arc(b.stroke, i & 1 ? b.spark : b.tone, x, g + 0.45 + 0.5 * i, z, rnd() * TAU, 0.34 * R, (0.98 - 0.12 * i) * R, (i & 1 ? -1 : 1) * 5.2, 0.4, { width: 0.2, draw: 0.32, hold: 0.42, spin: i & 1 ? -5 : 5, roll: about(0.1), delay: i * 0.03 });
  });
  c.each(6, c.T, 0.07, (i) => {
    const a = c.yaw + (i / 6) * TAU, x = c.x + sin(a) * 0.72 * R, z = c.z + cos(a) * 0.72 * R, g = c.floor(x, z);
    if (i & 1) c.pop(x, g + 0.8, z, 1.5 * q, a); else c.boom(x, g + 0.75, z, (o.end ?? 0.72) * q);
    if (o.of) c.spike(o.of[0], o.of[1], x, z, a, 0.35, 2.1 * q, 0.5 * q, 0.8);
  });
};
/** One wide cut (or kick, or swing of a club) across everything in front. */
export const sweep = (size = 1, o: { kind?: StrokeKind; end?: number; n?: number } = {}): Cue => (c) => {
  const { fx, b } = c, L = c.reach * size, kind = o.kind ?? b.stroke;
  c.flare(0.8);
  c.each(o.n ?? 1, c.T * 0.6, 0.1 * ((o.n ?? 1) - 1), (i) => {
    const dir = i & 1 ? -1 : 1, x = c.x + c.dx * 0.2, y = c.y + 0.4 * c.s.height, z = c.z + c.dz * 0.2;
    fx.arc(kind, b.tone, x, y, z, c.yaw, 0.55 * L, 0.86 * L, dir * 2.9, 0.38, { roll: dir * 0.1, width: 0.4, draw: 0.26, hold: 0.42 });
    fx.arc(kind, b.spark, x, y + 0.12, z, c.yaw, 0.4 * L, 0.6 * L, dir * 2.5, 0.3, { roll: dir * 0.17, width: 0.24, draw: 0.28, hold: 0.4, delay: 0.03 });
    fx.arc(Stroke.Wind, 'wind', x, y, z, c.yaw, 0.7 * L, 1.02 * L, dir * 2.7, 0.3, { roll: dir * 0.08, width: 0.2, draw: 0.24, delay: 0.02 });
    for (let m = fx.n(12), j = 0; j < m; j++) {
      const u = (j + rnd()) / m, a = c.yaw + dir * (-1.4 + 2.8 * u), r = (0.7 + 0.2 * rnd()) * L, w = dir * 7;
      c.shed(c.x + sin(a) * r, y + about(0.4), c.z + cos(a) * r, sin(a) * 3 + cos(a) * w, 0.6, cos(a) * 3 - sin(a) * w, 0.85 * c.k, 0.02 + u * 0.1);
    }
    const [mx, mz] = c.ahead(0.55 * L);
    fx.mark(Mark.Scar, b.tone, mx, c.floor(mx, mz), mz, 0.3 * L, 0.56 * L, 1.1, { rot: c.lie + UP + dir * 0.25, wide: 0.2, delay: 0.05 });
  });
  c.at(c.T, () => {
    for (const side of [-0.85, 0, 0.85]) {
      const a = c.yaw + side, x = c.x + sin(a) * 0.68 * L, z = c.z + cos(a) * 0.68 * L, y = c.floor(x, z) + 1.1;
      if (side) c.pop(x, y, z, 1.4 * c.k, a); else c.boom(x, y, z, (o.end ?? 0.8) * c.k);
    }
  });
};
/** From one foe to the next: a line through the air and a blow where it ends. */
export const hop = (size = 1, o: { end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, a = c.s.from ?? c.s.at, ax = a.x, az = a.z, ay = c.floor(ax, az) + 0.42 * c.s.height, by = c.ty + 0.42 * c.s.height;
  c.hoop(ax, ay, az, 1.2 * s, 'wind', 0.26);
  c.dust(ax, az, 0.55 * s);
  if (b.volt) for (const w of [0.42, 0.2]) c.bolt(ax, ay, az, c.tx, by, c.tz, w * s, w > 0.3 ? b.volt : b.spark, { life: c.T + 0.24, stray: w > 0.3 ? 0.5 : 0.9 });
  else fx.line(Line.Ray, b.tone, ax, ay, az, c.tx, by, c.tz, 0.42 * s, c.T + 0.22, { reach: 0.4, tip: 1.1, hold: 0.4, power: 0.8 });
  c.wake(ax, ay, az, c.tx, by, c.tz, c.T, s, 9);
  c.at(c.T, () => { c.hoop(c.tx, by, c.tz, 1.3 * s, b.tone, 0.24); c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, (o.end ?? 0.85) * s); });
};
/** The blade is home before the cuts open, all along the way the hero came. */
export const trace = (size = 1): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, at = c.s.from ?? c.s.at, way = c.s.way && c.s.way.length > 1 ? c.s.way : [at, c.s.to], cuts: [number, number][] = [];
  let run = 1;
  for (let i = 1; i < way.length; i++) {
    const p = way[i - 1], q = way[i], l = hypot(q.x - p.x, q.z - p.z);
    if (l < 0.05) continue;
    fx.line(Line.Ray, b.spark, p.x, c.floor(p.x, p.z) + 1.1, p.z, q.x, c.floor(q.x, q.z) + 1.1, q.z, 0.12 * s, c.T + 0.16, { reach: 0.1, tip: 1, hold: 0.7, power: 0.8, delay: (0.4 * c.T * i) / way.length });
    for (run += l; run >= 1.25; run -= 1.25) { const u = 1 - (run - 1.25) / l; cuts.push([p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u]); }
  }
  c.at(c.T - 0.1, () => { const h = c.hand(); fx.puff(Puff.Glint, b.spark, h.x, h.y, h.z, 0, 0, 0, 0.26, 2.6 * s, 0.4 * s, { near: 1, spin: 5 }); });
  const n = min(cuts.length, 12);
  c.each(n, c.T, 0.016 * n, (i) => {
    const [x, z] = cuts[Math.floor((i * cuts.length) / n)], g = c.floor(x, z), y = g + 0.9 + 0.5 * rnd();
    c.gash(x, y, z, [0.55, 2.5, 0.05, 1.1, 2][i % 5], (3.2 + rnd()) * s, i % 3 === 2 ? b.spark : b.tone, { life: 0.34, width: 0.32, back: !!(i & 1) });
    fx.mark(Mark.Scar, b.tone, x, g, z, 0.9 * s, 1.6 * s, 1.1, { rot: rnd() * TAU, wide: 0.2 });
    if (i % 3) c.pop(x, y, z, 1.1 * s); else c.boom(x, y, z, 0.6 * s);
  });
};
/** Two places change: what stood here stands there. */
export const trade = (size = 1): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, a = c.s.from ?? c.s.at, ax = a.x, az = a.z, bx = c.tx, bz = c.tz, d = hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2, g = c.floor(mx, mz), R = 0.5 * d + 2;
  fx.shell(Shell.Film, Form.Dome, b.tone, mx, g, mz, 0.5 * R, R, 0.4 * R, 0.8 * R, c.T + 0.5, { hold: 0.6, rep: 4 });
  fx.mark(Mark.Glow, b.tone, mx, g, mz, 0.5 * R, 1.1 * R, c.T + 0.5, { hold: 0.5, power: 0.6 });
  // Two half circles, one from here to there and one from there to here.
  for (const side of [-1, 1]) fx.arc(Stroke.Blade, side > 0 ? b.tone : b.spark, mx, g + 1.2, mz, c.yaw + side * UP, 0.5 * d, 0.52 * d, 3, c.T + 0.16, { width: 0.16, draw: 0.5, hold: 0.55 });
  for (const [x, z] of [[ax, az], [bx, bz]]) c.at(c.T * 0.8, () => {
    const y = c.floor(x, z), h = c.s.height;
    fx.shell(Shell.Light, Form.Column, b.tone, x, y, z, 0.6 * s, 0.14 * s, 1.1 * h, 1.6 * h, 0.28, { top: 0.6, power: 0.9 });
    fx.mark(Mark.Rays, b.tone, x, y, z, 0.8 * s, 1.9 * s, 0.3);
    c.ring(x, z, 0.8 * s);
    for (let i = fx.n(7); i-- > 0;) { const q = rnd() * TAU; c.shed(x + sin(q) * 0.5, y + rnd() * h, z + cos(q) * 0.5, sin(q) * 5, 1, cos(q) * 5, 0.85 * s); }
  });
  c.at(c.T, () => { const e = aim(c); c.gash(e.x, e.y, e.z, 0.5, 4.6 * s, b.tone, { life: 0.3, width: 0.24 }); c.boom(e.x, e.y, e.z, 0.7 * s); });
};
/** The ground belongs to the hero for as long as the area lasts; `up`: how much rises from it. */
export const bed = (mark: MarkKind, o: { tone?: Tone; spin?: number; up?: number; edge?: boolean } = {}): Cue => (c) => {
  const { fx, b } = c, R = c.s.radius ?? 3 * c.k, life = c.T + c.D + 0.4, { tx: x, ty: g, tz: z } = c;
  c.flare(0.8);
  fx.mark(mark, o.tone ?? b.tone, x, g, z, 0.72 * R, 0.98 * R, life, { hold: 0.86, spin: o.spin });
  fx.mark(Mark.Wave, b.tone, x, g, z, 0.3 * R, 1.06 * R, 0.4);
  if (o.edge !== false) fx.shell(Shell.Skirt, Form.Crown, b.tone, x, g, z, 0.7 * R, 0.96 * R, 0.3, 0.8, life * 0.8, { top: 1.12, hold: 0.7, rep: 6, power: 0.6 });
  c.each(Math.ceil(life * 9 * (o.up ?? 1)), 0.04, life * 0.82, (i) => { const a = i * 2.4 + about(0.3), r = (0.35 + 0.6 * rnd()) * R; c.shed(x + sin(a) * r, g + 0.15, z + cos(a) * r, sin(a) * 0.8, 1.6 + rnd() * 1.6, cos(a) * 0.8, 0.9 * c.k); });
};
/** A thundercloud that hangs over the place for as long as the area lasts. */
export const overcast = (size = 1): Cue => (c) => {
  const { fx, b } = c, R = 0.8 * size * (c.s.radius ?? 3 * c.k), life = c.T + c.D + 0.3;
  for (let i = fx.n(18); i-- > 0;) {
    const a = i * 2.4, r = Math.sqrt((i + 0.5) / 18) * R, delay = rnd() * 0.16;
    fx.puff(Puff.Cloud, 'storm', c.tx + sin(a) * r, c.ty + 5.4 + about(0.35), c.tz + cos(a) * r - 0.4, sin(a) * 0.25, 0, cos(a) * 0.25, life - delay - rnd() * 0.12, 1 * c.k, 2.3 * c.k, { delay, spin: about(0.5), drag: 0.6, near: 0 });
  }
  if (b.volt) c.each(Math.ceil(life * 5), 0.1, life * 0.8, () => { const a = rnd() * TAU, x = c.tx + sin(a) * 0.6 * R, z = c.tz + cos(a) * 0.6 * R; c.bolt(x, c.ty + 5.6, z, x + about(1.8), c.ty + 5 + about(0.5), z + about(1.2), 0.16 * c.k, b.volt!, { life: 0.16 }); });
};
/** A blow breaks on a stance. */
export const parry: Cue = (c) => {
  const { fx, b } = c, h = c.s.height, [x, z] = c.ahead(0.9), y = c.y + 0.5 * h, k = c.k;
  c.star(x, y, z, 0.9 * k);
  c.hoop(x, y, z, 1.5 * k, b.tone, 0.3);
  c.hoop(c.x, y, c.z, 1.9 * k, 'wind', 0.34);
  c.sparks(12, x, y, z, 11, { way: c.yaw, spread: 1.3 });
  c.ring(c.x, c.z, 1.2 * k);
  fx.shell(Shell.Film, Form.Ball, b.spark, c.x, c.y - 0.1 * h, c.z, 1.4 * k, 1.8 * k, 1.1 * h, 1.35 * h, 0.3, { rep: 4 });
  if (b.volt) c.crawl(4, x, y, z, 1.8 * k, b.volt, 0.17 * k);
};

// ───── signatures ─────
/** Strings that cut like wire. */
export const strings = (n = 5, o: { size?: number; tones?: Tone[]; fall?: boolean; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = (o.size ?? 1) * c.k, tones = o.tones ?? [b.tone];
  c.flare(0.8);
  c.each(n, c.T * 0.8, 0.12, (i) => {
    const h = c.hand(), q = (i - (n - 1) / 2) * 0.7 * s, [bx, bz] = c.ahead(1.2 * s, q, c.tx, c.tz), g = c.floor(bx, bz), a = o.fall ? { x: bx - c.dx * 4, y: g + 8, z: bz - c.dz * 4 } : h, t = tones[i % tones.length];
    fx.line(Line.Thread, t, a.x, a.y, a.z, bx, g + 0.1, bz, 0.11 * s, 0.5, { reach: 0.2, hold: 0.5, bow: o.fall ? 0 : 0.5 });
    fx.line(Line.Ray, t, a.x, a.y, a.z, bx, g + 0.1, bz, 0.13 * s, 0.24, { reach: 0.35, tip: 0.4 });
    fx.mark(Mark.Scar, t, bx - c.dx * 0.8 * s, g, bz - c.dz * 0.8 * s, 0.9 * s, 1.7 * s, 1, { rot: c.lie, wide: 0.12, delay: 0.08 });
  });
  c.at(c.T + 0.1, () => { const e = aim(c); for (let i = 0; i < min(5, n); i++) c.gash(e.x, e.y + (i - 2) * 0.22 * s, e.z, 0.6, 3.6 * s, tones[i % tones.length], { kind: Stroke.Blade, life: 0.3, width: 0.07, bend: 0.8, delay: i * 0.012 }); c.boom(e.x, e.y, e.z, (o.end ?? 0.85) * s); });
};
/** The birdcage: strings from one point in the sky all round the place. */
export const cage = (size = 1): Cue => (c) => {
  const { fx, b } = c, R = c.R ?? 2.9 * size * c.k, g = c.ty, top = g + min(2.1 * R, 14), n = fx.low ? 9 : 16;
  c.flare(1);
  fx.shell(Shell.Threads, Form.Dome, b.tone, c.tx, g, c.tz, 0.9 * R, R, 0.8 * (top - g), 0.95 * (top - g), 1.25, { rep: 26, hold: 0.7, open: 0.3 });
  c.each(n, 0.04, 0.2, (i) => { const a = (i / n) * TAU; fx.line(Line.Thread, i % 4 ? b.tone : b.spark, c.tx, top, c.tz, c.tx + sin(a) * R, c.floor(c.tx + sin(a) * R, c.tz + cos(a) * R), c.tz + cos(a) * R, 0.07, 1.1, { reach: 0.16, hold: 0.7, bow: 0.55 * R }); });
  fx.mark(Mark.Web, b.tone, c.tx, g, c.tz, 0.8 * R, 1.05 * R, 1.3, { hold: 0.7 });
  fx.mark(Mark.Wave, b.spark, c.tx, g, c.tz, 0.4 * R, 1.1 * R, 0.45);
  c.each(5, c.T + 0.1 * c.hurry, 0.4 * c.hurry, (i) => c.gash(c.tx + about(0.5 * R), g + (0.7 + rnd()) * c.k, c.tz + about(0.4 * R), about(0.8) + (i & 1 ? PI : 0), 1.5 * R, b.tone, { kind: Stroke.Claw, life: 0.26, width: 0.16, bend: 0.8 }));
  c.at(c.T + 0.42 * c.hurry, () => c.boom(c.tx, g + 1.2 * c.k, c.tz, 1.1 * size * c.k));
};
/** Hands bloom out of the ground, one after another. */
export const hands = (n = 7, size = 0.8, o: { giant?: boolean; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(0.9);
  c.each(n, c.T * 0.6, (o.giant ? 0.1 : 0.3) * c.hurry, (i) => {
    const a = o.giant ? c.yaw + (i ? -UP : UP) : (i / n) * TAU + about(0.3), r = (o.giant ? 1.7 : 1.35) * s;
    const [x, z] = c.fanReach && !o.giant && i % 3 ? c.fanPoint(i, (0.55 + 0.35 * i / n) * c.fanReach, 0.6)
      : [c.tx + sin(a) * r, c.tz + cos(a) * r];
    const g = c.floor(x, z);
    fx.spirit('palm', b.matter, b.skin ?? b.tone, x, g - 0.6 * s, z, x - sin(a) * 0.55 * r, g + 1 * s, z - cos(a) * 0.55 * r, a + PI, s, o.giant ? 0.6 : 0.46, { pitch: -0.35, arrive: 0.55, hold: 0.7, bow: 0.5 * s, trail: 0 });
    for (let j = fx.n(5); j-- > 0;) { const q = rnd() * TAU; fx.puff(Puff.Petal, b.tone, x, g + 0.3, z, sin(q) * 2.6, 2 + rnd() * 2.4, cos(q) * 2.6, 0.8 + rnd() * 0.4, 0.42 * s, 0.32 * s, { g: 2.4, drag: 2, spin: about(4) }); }
    fx.mark(Mark.Dust, b.smoke, x, g, z, 0.3 * s, 0.9 * s, 0.4);
    c.at(c.age + 0.2, () => c.pop(c.tx + sin(a) * 0.3, c.ty + (0.8 + rnd() * 0.8) * c.k, c.tz + cos(a) * 0.3, 0.8 * s, a + PI));
  });
  c.at(c.T + (o.giant ? 0.24 : 0.34) * c.hurry, () => c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, (o.end ?? 0.9) * c.k * max(1, 0.7 * size)));
};
/** Things that fly from the hero in a fan and stay in the air: petals, hearts, notes, feathers. */
export const scatter = (what: PuffKind, n = 16, size = 1, o: { tone?: Tone; end?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k;
  c.flare(0.8);
  c.each(fx.n(n), c.T * 0.6, 0.22, (i) => {
    const h = c.hand(), a = c.yaw + about(0.5), T = c.flight(c.len, 16), v = (c.len / T) * (0.8 + rnd() * 0.6);
    fx.puff(what, i % 4 ? o.tone ?? b.tone : b.spark, h.x, h.y + about(0.4), h.z, sin(a) * v, 0.8 + rnd() * 1.4, cos(a) * v, 0.75 + rnd() * 0.4, 0.5 * s, 0.8 * s, { drag: 1.6, spin: about(3), g: 0.6 });
  });
  for (let i = 0; i < 2; i++) fx.arc(b.stroke, b.tone, c.x, c.y + 0.45 * c.s.height, c.z, c.yaw, 1.4 * s, 2.6 * s, i ? -2 : 2, 0.36, { roll: i ? -0.2 : 0.2, width: 0.3, draw: 0.3, delay: c.T * 0.7 + i * 0.07, vx: c.dx * 8, vz: c.dz * 8 });
  c.at(c.T + c.flight(c.len, 20), () => c.boom(c.tx, c.ty + 1.2 * c.k, c.tz, (o.end ?? 0.9) * s));
};
/** Vines that shoot up and close round the foe. */
export const vines = (n = 9, size = 1): Cue => (c) => {
  const { fx } = c, s = size * c.k;
  c.flare(0.8);
  c.each(n, c.T * 0.7, 0.16, (i) => {
    const a = (i / n) * TAU + about(0.2), r = (0.9 + (i % 3) * 0.4) * s, x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z);
    c.spike(Stuff.Candy, 'leaf', x, z, a + PI, 0.5 + rnd() * 0.25, (2 + rnd()) * s, 0.42 * s, 1 + rnd() * 0.3);
    fx.line(Line.Rope, 'leaf', x, g, z, c.tx - sin(a) * 0.3, g + (1.4 + rnd()) * s, c.tz - cos(a) * 0.3, 0.13 * s, 0.9, { stray: 0.6, reach: 0.25, bow: 0.6 * s, hold: 0.7 });
    for (let j = fx.n(3); j-- > 0;) c.shed(x, g + 0.4, z, sin(a) * 2, 3, cos(a) * 2, s);
  });
  c.at(c.T + 0.2, () => c.boom(c.tx, c.ty + 1.1 * s, c.tz, 0.95 * s));
  fx.mark(Mark.Dust, 'earth', c.tx, c.ty, c.tz, s, 2.2 * s, 0.7, { delay: c.T * 0.7 });
};
/** A sun grows over the hero and is thrown. */
export const sun = (size = 1, o: { tone?: Tone; hold?: number } = {}): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, up = c.s.height + 1.5 * s, hold = o.hold ?? c.T;
  c.flare(1);
  fx.shell(Shell.Orb, Form.Ball, o.tone ?? b.tone, c.x, c.y + up, c.z, 0.2 * s, 1.5 * s, 0, 0, hold + 0.04, { hold: 0.96 });
  c.each(8, 0, hold, (i, u) => { for (let j = fx.n(3); j-- > 0;) { const a = rnd() * TAU, r = (0.4 + 1.3 * u) * s; c.shed(c.x + sin(a) * r, c.y + up + about(r), c.z + cos(a) * r, cos(a) * 4, 1, -sin(a) * 4, 1.2 * s); } });
  c.at(hold, () => {
    const e = aim(c, 0.8), T = c.flight(c.len, 17), ax = c.x, ay = c.y + up, az = c.z;
    fx.shell(Shell.Orb, Form.Ball, o.tone ?? b.tone, ax, ay, az, 1.5 * s, 1.7 * s, 0, 0, T + 0.04, { vx: (e.x - ax) / T, vy: (e.y - ay) / T, vz: (e.z - az) / T, hold: 0.95 });
    c.wake(ax, ay, az, e.x, e.y, e.z, T, 2.2 * s, 18);
    c.at(c.age + T, () => c.boom(e.x, e.y, e.z, 1.35 * s));
  });
};
/** Rings of dough with fists inside. */
export const donuts = (n = 3, size = 1, o: { iron?: boolean } = {}): Cue => (c) => {
  const { fx } = c, s = size * c.k;
  c.flare(0.9);
  c.each(n, 0, 0.08 * n, (i) => {
    const a = ((i - (n - 1) / 2) / max(1, n)) * 2.4, [x, z] = c.ahead(-0.5 * s, sin(a) * 2 * s), y = c.y + 0.5 * c.s.height + cos(a) * 1.5 * s, e = aim(c, 0.9 + rnd() * 0.6), way = atan2(e.x - x, e.z - z);
    fx.spirit('ring', Matter.Flesh, 'mochi', x, y, z, x, y, z, way, 0.95 * s, 0.75 + c.T, { arrive: 0.2, hold: 0.75, spin: 3, trail: 0 });
    c.at(c.T + 0.05 + i * (c.R ? min(0.035, 0.12 / n) : 0.09), () => {
      const T = c.flight(hypot(e.x - x, e.z - z), 30);
      fx.spirit('fist', Matter.Flesh, o.iron ? 'iron' : 'mochi', x, y, z, e.x, e.y, e.z, way, 0.95 * s, T / 0.75, { arrive: 0.75, hold: 0.78, pitch: Math.asin(max(-0.9, min(0.9, (e.y - y) / max(1, c.len)))), trail: 0 });
      fx.line(Line.Rope, o.iron ? 'iron' : 'mochi', x, y, z, e.x, e.y, e.z, 0.32 * s, T + 0.2, { stray: 0.1, reach: 0.5, hold: 0.5 });
      c.wake(x, y, z, e.x, e.y, e.z, T, s, 5);
      c.at(c.age + T, () => (i === n - 1 ? c.boom(e.x, e.y, e.z, 1.05 * s) : c.pop(e.x, e.y, e.z, 1.4 * s)));
    });
  });
};
/** The ground itself rises and is hurled. */
export const rubble = (size = 1, n = 9): Cue => (c) => {
  const { fx, b } = c, s = size * c.k, [m, t] = b.solid ?? [Stuff.Rock, 'stone' as Tone];
  c.flare(1);
  for (let i = 0; i < fx.n(n); i++) {
    const a = rnd() * TAU, r = (0.9 + rnd() * 1.4) * s, x = c.x + sin(a) * r, z = c.z + cos(a) * r, g = c.floor(x, z), T0 = c.T + 0.02 * i, T = c.flight(c.len, 20), e = aim(c, rnd() * 1.6), q = (0.55 + rnd() * 0.6) * s, y1 = g + (1.4 + rnd() * 1.6) * s;
    fx.chunk(m, t, x, g, z, 0, (y1 - g) / T0, 0, q, T0, { g: 0, spin: 2, hold: 0.99 });
    fx.chunk(m, t, x, y1, z, (e.x + about(1) * s - x) / T, (e.y - y1) / T, (e.z + about(1) * s - z) / T, q, T + 0.02, { g: 0, spin: 7, hold: 0.98, delay: T0 });
  }
  c.dust(c.x, c.z, 1.1 * s);
  c.each(4, c.T + c.flight(c.len, 20), 0.16, (i) => c.pop(c.tx + about(s), c.ty + rnd() * 1.6 * s, c.tz + about(s), 1.4 * s));
  c.at(c.T + c.flight(c.len, 20) + 0.05, () => { c.boom(c.tx, c.ty + s, c.tz, s); c.rocks(8, c.tx, c.tz, 6, s, [m, t]); });
};
