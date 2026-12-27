import type { FighterId } from '../../../../shared/economyCatalog';
import { UNION, UNION_GROUND, unionPart, type UnionFinale, type UnionGround } from '../../../../shared/unions';
import type { AnimeFx, Rider } from './AnimeFx';
import { Stroke } from './arcs';
import { Line } from './bolts';
import { brushOf, Kinds, type Brush, type Tone } from './brushes';
import { about, Cast, rnd, TAU, type CastSpec, type Spot } from './cast';
import { Mark } from './ground';
import { Jet } from './jets';
import type { Cue } from './moves';
import type { Stream } from './streams';
import { Puff, type PuffKind } from './puffs';
import { RAMPS } from './ramps';
import { Form, Shell } from './shells';
import { Stuff } from './solids';
import { Matter, type SpiritName } from './spirits';
import { ultimate } from './ultimates';

const { sin, cos, min, max, PI } = Math;

export interface UnionHero {
  id: FighterId; form: number; snake?: boolean; tint?: number;
  /** Where the hero stands: read again and again, so it may move. Nobody here sees it: `hidden`. */
  at: Spot; height: number; hidden?: boolean;
  hand?: () => Spot | null; mouth?: () => Spot | null;
}
export interface UnionShow { heroes: UnionHero[]; finale: UnionFinale; /** Where the blow sets out, and the end of a line or the middle of a disc. */ from: { x: number; z: number }; to: Spot; floor?: CastSpec['floor']; late?: number; /** Other than the ground of the 5v5. */ ground?: UnionGround }

interface Soul { b: Brush; body: SpiritName; a: number }

/** Shapes that beat their wings. */
const FLAP: Partial<Record<SpiritName, number>> = { bird: 5, dragon: 2 };

/** When the three strengths leave their heroes, and when they have become one. */
const LEAVE = 1.75, ONE = UNION.blow - 0.58;

/** What the eye takes a colour for: its hue in degrees, or -1 for white, grey and black. */
export function hueOf(tone: Tone): number {
  const r = typeof tone === 'string' ? RAMPS[tone] : tone, light = (c: number) => max(c >> 16, (c >> 8) & 255, c & 255), hex = light(r[2]) < 110 ? r[0] : r[2];
  const x = (hex >> 16) & 255, y = (hex >> 8) & 255, z = hex & 255, hi = max(x, y, z), d = hi - min(x, y, z);
  if (!hi || d / hi < 0.22) return -1;
  return (60 * (hi === x ? (y - z) / d : hi === y ? 2 + (z - x) / d : 4 + (x - y) / d) + 360) % 360;
}
const between = (a: number, b: number): number => (a < 0 || b < 0 ? (a === b ? 0 : 90) : min(Math.abs(a - b), 360 - Math.abs(a - b)));
const SPARE: Tone[] = ['crimson', 'sun', 'gold', 'emerald', 'volt', 'violetvolt', 'love', 'wind'];
/** Three streams, three colours: the first keeps its own; one that looks the same takes the nearest colour that does not. */
export function threeTones(own: Tone[]): Tone[] {
  const out: Tone[] = [];
  for (const tone of own) {
    const h = hueOf(tone), free = (t: Tone) => out.every((o) => between(hueOf(o), hueOf(t)) >= 38);
    out.push(free(tone) ? tone : [...SPARE].filter(free).sort((a, b) => between(hueOf(a), h) - between(hueOf(b), h))[0] ?? tone);
  }
  return out;
}

type Point = [number, number, number];
/** Where the three meet, and where each of them strikes on its way there. */
interface Way { top: Point; places: Point[]; /** -1, 0, 1: on the left, in the middle, on the right. */ side: number[] }

/** Each strength leaves its hero in a colour of its own, flies beside the others, strikes its part of the ground, and climbs to where all three become one. */
function journey(c: Cast, heroes: UnionHero[], souls: Soul[], way: Way, R: number): void {
  const { fx } = c, S = min(6, max(3.3, 0.36 * R)), { top } = way;
  heroes.forEach((h, i) => {
    const s = souls[i], { tone } = s.b, side = way.side[i], [px, py, pz] = way.places[i], t0 = LEAVE + 0.09 * i, hit = UNION.first + UNION.gap * i;
    // Its own light stands over each of them while they gather it.
    c.at(1.05 + 0.08 * i, () => {
      if (h.hidden) return;
      const { x, y, z } = h.at;
      fx.shell(Shell.Light, Form.Column, tone, x, y, z, 0.4, 0.95, 2, 6.5, t0 - c.age + 0.12, { top: 1.15, hold: 0.62, power: 0.42 });
      fx.mark(Mark.Pull, tone, x, y, z, 1.2, 3.2, t0 - c.age, { spin: 5, hold: 0.7 });
      c.with(s.b, () => { for (let k = 0; k < 3; k++) fx.arc(s.b.stroke, tone, x, y + 0.5 + 0.9 * k, z, k * 2.1, 2.2, 1.1, 4.2, t0 - c.age, { width: 0.2, draw: 0.3, spin: 8, vy: 2 }); });
    });
    let from: Point | null = null, bend: Point = [0, 0, 0], tail: Stream | null = null, rider: Rider | null = null, light: Rider | null = null;
    let strands: Stream[] = [];
    const at = (t: number): Point => {
      const p = from!;
      if (t < hit) {
        const u = max(0, (t - t0) / (hit - t0)) ** 1.25, v = 1 - u, one = (k: number, q: number) => v * v * p[k] + 2 * v * u * bend[k] + u * u * q;
        return [one(0, px), one(1, py + 1.5), one(2, pz)];
      }
      // Up again, round the others and closer and closer to them.
      const u = min(1, (t - hit) / (ONE - hit)), e = u * u * (3 - 2 * u), turn = Math.atan2(px - top[0], pz - top[2]) + 1.1 * TAU * (t - UNION.first) / (ONE - UNION.first) * e, r = 0.62 * min(R, 11) * (1 - e) + 0.5;
      const w = min(1, 2.2 * u), k = w * w * (3 - 2 * w), y = py + 1.5 + (top[1] - py - 1.5) * e;
      return [px + (top[0] + sin(turn) * r - px) * k, y, pz + (top[2] + cos(turn) * r - pz) * k];
    };
    c.at(t0, () => {
      const o = h.hand?.() ?? { x: h.at.x, y: h.at.y + 0.65 * h.height, z: h.at.z }, long = Math.hypot(px - o.x, pz - o.z), bow = side * min(9, max(3.4, 0.34 * long));
      from = [o.x, o.y, o.z];
      bend = [(o.x + px) / 2 + c.dz * bow, max(o.y, py) + (side ? 2.4 : 6), (o.z + pz) / 2 - c.dx * bow];
      const span = ONE - t0, solid = s.b.matter >= Matter.Flesh, yaw = Math.atan2(px - o.x, pz - o.z);
      rider = fx.rider(s.body, solid ? Matter.Ghost : s.b.matter, tone, ...from, yaw, S, span / 0.78, { flap: FLAP[s.body], eyes: s.b.eyes });
      light = fx.orb(tone, ...from, 0.3 * S, span / 0.88, 0.85);
      tail = fx.stream(tone, 0.4 * S, 0.85);
      strands = fx.low ? [] : [0, 1].map(() => fx.stream(tone, 0.1 * S, 0.95));
      if (!h.hidden) c.with(s.b, () => { c.star(o.x, o.y, o.z, 2.6); c.hoop(o.x, o.y, o.z, 1.6, tone, 0.35, { grow: 2.2 }); });
    });
    c.each(Math.ceil((ONE - t0) * 60), t0 + 0.017, ONE - t0 - 0.02, (n) => {
      if (!from) return;
      const t = min(ONE, c.age), p = at(t), q = at(min(ONE, t + 0.03)), dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), near = t > hit ? (t - hit) / (ONE - hit) : 0;
      if (flat + Math.abs(dy) > 0.01) rider?.to(...p, yaw, Math.atan2(dy, flat));
      rider?.size(S * (1 - 0.45 * near * near));
      light?.to(...p, yaw);
      // A broad ribbon in its colour, and two thin ones wound round it.
      tail?.to(...p, 0.4 * S * (1 - 0.35 * near));
      strands.forEach((strand, k) => { const a = t * 15 + k * PI, r = 0.5 * S * (1 - 0.4 * near); strand.to(p[0] + cos(yaw) * cos(a) * r, p[1] + sin(a) * r, p[2] - sin(yaw) * cos(a) * r); });
      if (n % 6 === 0) c.with(s.b, () => c.shed(p[0], p[1], p[2], about(2), 1, about(2), 1.4));
    });
    // Its own blow: all of the ground feels it, its own part of it the most.
    c.at(hit, () => c.with(s.b, () => {
      if (c.s.zone!.shape === 'circle') { fx.mark(Mark.Wave, tone, c.tx, c.ty, c.tz, 0.25 * R, 1.04 * R, 0.45); fx.shell(Shell.Skirt, Form.Crown, tone, c.tx, c.ty, c.tz, 0.3 * R, 0.98 * R, 1, 2.4, 0.42, { top: 1.2, rep: 9, hold: 0.4, power: 0.8 }); }
      else c.front(0.34, { tall: 0.7 });
      c.pop(px, py + 1.4, pz, 3);
    }));
    c.at(ONE, () => { rider?.end(0.07); light?.end(0.07); });
  });
  // They become one: a ball in all three colours, one inside the other, that draws everything in.
  const last = UNION.first + UNION.gap * (heroes.length - 1) + 0.12;
  c.at(last, () => {
    const span = ONE - last, g = c.floor(top[0], top[2]);
    fx.mark(Mark.Pull, souls[0].b.tone, top[0], g, top[2], 0.4 * min(R, 11), 0.9 * min(R, 11), span + 0.1, { spin: 6, hold: 0.7, power: 0.8 });
    souls.forEach((s, i) => fx.shell(Shell.Orb, Form.Ball, s.b.tone, ...top, 0.3, 3.4 - 0.85 * i, 0, 0, span + 0.06, { hold: 0.95, delay: 0.03 * i }));
  });
  for (let i = fx.n(14); i-- > 0;) { const a = rnd() * TAU, r = (0.3 + 0.6 * rnd()) * min(R, 11), [m, t] = souls[i % 3].b.solid ?? [Stuff.Rock, 'stone' as Tone]; fx.chunk(m, t, top[0] + sin(a) * r, c.floor(top[0], top[2]), top[2] + cos(a) * r, 0, 5 + 6 * rnd(), 0, 0.35 + 0.5 * rnd(), ONE - last, { g: 0, spin: 4, delay: last - c.age + rnd() * 0.2 }); }
  c.at(ONE - 0.03, () => {
    c.with(souls[0].b, () => c.star(...top, 5));
    souls.forEach((s, i) => fx.arc(s.b.stroke, s.b.tone, ...top, s.a, 1.2, 6.4 - i, 6, 0.5, { width: 0.24, draw: 0.2, spin: 9, roll: (i - 1) * 1.05, delay: 0.03 * i }));
  });
}

/** What they have become comes down: one body in three colours, and three ribbons wound round its way. */
function asOne(c: Cast, souls: Soul[], from: Point, to: Point, size: number, body: SpiritName | null): void {
  const { fx } = c, T = UNION.blow - ONE, dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], flat = Math.hypot(dx, dz), yaw = flat > 0.5 ? Math.atan2(dx, dz) : c.yaw, pitch = Math.atan2(dy, flat), lead = souls[0];
  c.at(ONE, () => {
    // Its own body in the middle, the other two round it as light.
    const skins = body ? souls.map((s, i) => fx.rider(body, i ? Matter.Ghost : lead.b.matter, i ? s.b.tone : lead.b.skin ?? lead.b.tone, ...from, yaw, size, (T + 0.1) / 0.8, { eyes: s.b.eyes, flap: FLAP[body] })) : [];
    const balls = souls.map((s, i) => fx.orb(s.b.tone, ...from, (0.5 - 0.11 * i) * size, T / 0.88));
    const tails = souls.map((s) => fx.stream(s.b.tone, 0.26 * size, 0.75)), side: Point = [cos(yaw), 0, -sin(yaw)], up: Point = [-sin(pitch) * sin(yaw), cos(pitch), -sin(pitch) * cos(yaw)];
    c.each(Math.ceil(T * 60), ONE, T, (n, u) => {
      // It draws back for a moment, then nothing holds it.
      const v = max(0, (u - 0.3) / 0.7), e = v ** 1.7 - 0.05 * sin(PI * min(1, u / 0.3)), p: Point = [from[0] + dx * e, from[1] + dy * e, from[2] + dz * e];
      for (const b of balls) b.to(...p, yaw);
      skins.forEach((k, i) => { k?.to(...p, yaw, pitch); k?.size(size * (1 + 0.2 * i) * (0.55 + 0.6 * min(1, u * 2.2))); });
      souls.forEach((_, i) => { const a = 11 * u + (i / 3) * TAU, r = (0.75 - 0.2 * v) * size, q: Point = [0, 1, 2].map((k) => p[k] + (side[k] * cos(a) + up[k] * sin(a)) * r) as Point; tails[i].to(...q); });
      if (n % 6 === 3) c.hoop(...p, 0.9 * size, souls[(n / 6 | 0) % 3].b.tone, 0.3);
    });
  });
}

type Fall = (c: Cast, souls: Soul[], F: number, R: number) => void;
const spots = (c: Cast, souls: Soul[], r: number, turn = 0): [Soul, number, number, number][] => souls.map((s) => { const x = c.tx + sin(s.a + turn) * r, z = c.tz + cos(s.a + turn) * r; return [s, x, c.floor(x, z), z]; });
const FALLS: Record<UnionFinale, Fall> = {
  // Three blades as broad as the ground race down its whole length, one behind the other, and leave their cuts in it.
  cross: (c, souls, F, R) => {
    const L = c.field.long;
    souls.forEach((s, i) => c.at(F - 0.26 + 0.07 * i, () => c.with(s.b, () => {
      c.cleave(0.3, { y: 0.9 + 1.1 * i });
      c.gash(...along(c, 0.5, (i - 1) * 0.3 * R, 2), 0.5 + (i * PI) / 3, 1.7 * R, s.b.tone, { life: 0.5, width: 0.5, back: !!(i & 1), delay: 0.1 });
    })));
    c.each(6, F - 0.18, 0.24, (n, u) => { const s = souls[n % 3], [x, y, z] = along(c, 0.1 + 0.85 * u, 0, 0); c.fx.mark(Mark.Scar, s.b.tone, x, y, z, 0.8 * R, 1.15 * R, 2, { rot: c.yaw + (n & 1 ? 0.75 : -0.75), wide: 0.13, hold: 0.6 }); c.with(s.b, () => c.gash(x, y + 1.5, z, n & 1 ? 0.8 : -0.8, 0.09 * L + 1.5 * R, s.b.tone, { life: 0.42, width: 0.46 })); });
  },
  // One giant fist (or boot) in all three colours out of the sky.
  meteor: (c, souls, F, R) => {
    c.at(F, () => { c.fx.mark(Mark.Rift, souls[0].b.tone, c.tx, c.ty, c.tz, 0.5 * R, R, 2.2, { hold: 0.6 }); c.rocks(c.fx.n(16), c.tx, c.tz, 13, 1.9, [Stuff.Rock, 'stone']); });
  },
  // All three beasts break loose side by side and run the fan down to its border.
  beasts: (c, souls, F, R) => lanes(c, souls, R).forEach(([s, l]) => c.at(F - 0.34, () => c.with(s.b, () => {
    const { x, z, long } = l.field, y = c.floor(x, z), ex = x + l.dx * long, ez = z + l.dz * long, ey = c.floor(ex, ez);
    c.fx.spirit(s.body, s.b.matter, s.b.skin ?? s.b.tone, x, y + 2, z, ex, ey + 2.4, ez, l.yaw, 0.32 * R, 0.86, { arrive: 0.66, hold: 0.74, from: 0.5, eyes: s.b.eyes, flap: FLAP[s.body], trail: 0.5 });
    c.wake(x, y + 1.5, z, ex, ey + 1.5, ez, 0.56, 0.2 * R, 18);
    l.with(s.b, () => l.front(0.5, { tall: 0.8 }));
  }))),
  // Three beams wind round one another down the whole length and become a single one.
  rays: (c, souls, F, R) => {
    const { x, z, long } = c.field, y = c.floor(x, z) + 2.4, kind = (b: Brush) => (b.boom === 'fire' || b.boom === 'magma' ? Jet.Flame : b.boom === 'water' || b.boom === 'ice' || b.boom === 'venom' ? Jet.Water : Jet.Light);
    lanes(c, souls, R).forEach(([s, l], i) => c.at(F - 0.4 + 0.05 * i, () => c.fx.jet(kind(s.b), s.b.tone, l.field.x, y, l.field.z, l.yaw, long, 0.6, 0.2 * R, 0.5, { reach: 0.4, dry: 0.75, speed: 26, twist: i & 1 ? -2 : 2 })));
    c.at(F - 0.08, () => {
      souls.forEach((s, i) => c.fx.jet(kind(s.b), s.b.tone, x, y, z, c.yaw, long, 0.5 * R * (1 - 0.28 * i), 0.66 * R * (1 - 0.28 * i), 0.95, { reach: 0.09, dry: 0.6, speed: 34, twist: i & 1 ? -3 : 3, power: i ? 0.8 : 1 }));
      c.each(6, c.age, 0.2, (n, u) => { const s = souls[n % 3], [px, py, pz] = along(c, 0.12 + 0.86 * u, 0, 2.2); c.with(s.b, () => c.hoop(px, py, pz, 0.62 * R, s.b.tone, 0.4)); });
    });
  },
  // One whirlwind out of three elements, one inside the other.
  tempest: (c, souls, F, R) => {
    c.at(F - 0.25, () => {
      souls.forEach((s, i) => c.with(s.b, () => {
        const r = (0.92 - 0.24 * i) * R, wall = s.b.wall === Shell.Film || s.b.wall === Shell.Glass ? Shell.Gale : s.b.wall;
        c.fx.shell(wall, Form.Funnel, s.b.tone, c.tx, c.ty, c.tz, 0.35 * r, 0.62 * r, 6, 13 - i, 1.55, { twist: i & 1 ? -3 : 3, top: 1.6, hold: 0.6, rep: 6, power: 0.75 });
        c.each(4, c.age, 0.8, (n, u) => c.fx.arc(s.b.stroke, s.b.tone, c.tx, c.ty + 0.8 + 6 * u + i, c.tz, rnd() * TAU, 0.7 * r, r, 4.4, 0.5, { width: 0.2, draw: 0.3, spin: 9, roll: about(0.1) }));
      }));
    });
    c.each(9, F - 0.1, 0.7, (i) => { const s = souls[i % 3], a = i * 2.4, r = R * (0.3 + 0.6 * rnd()), x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z); c.with(s.b, () => { if (s.b.volt) { c.bolt(x + about(2), g + 15, z, x, g, z, 0.6, s.b.volt, { life: 0.3 }); c.pop(x, g + 0.6, z, 2); } else c.boom(x, g + 1, z, 1.3); }); });
  },
  // The ground breaks open before the three and the crack runs on, throwing up what lies below.
  rift: (c, souls, F, R) => c.each(8, F - 0.32, 0.4, (n, u) => {
    const s = souls[n % 3], [x, y, z] = along(c, 0.06 + 0.9 * u, (n & 1 ? 0.22 : -0.22) * R, 0);
    c.fx.mark(Mark.Rift, s.b.tone, x, y, z, 0.6 * R, 1.02 * R, 2.4, { hold: 0.65, rot: c.yaw + about(0.5) });
    c.with(s.b, () => {
      c.fx.shell(Shell.Skirt, Form.Crown, s.b.tone, x, y, z, 0.25 * R, 0.62 * R, 2, 7, 0.55, { top: 1.3, rep: 6, hold: 0.45 });
      c.rocks(c.fx.n(6), x, z, 13, 1.9, [Stuff.Rock, 'stone']);
      c.pop(x, y + 1.6, z, 3);
    });
  }),
  // The sky itself splits: black lightning with red edges over all of it.
  king: (c, souls, F, R) => {
    c.each(16, F - 0.3, 0.75, (i, u) => { const a = i * 2.4, r = R * Math.sqrt((i + 0.5) / 16), x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z); c.bolt(x + about(4), g + 18, z - 2, x, g, z, 0.55 + 0.4 * u, i % 3 ? 'haki' : souls[i % 3].b.volt ?? souls[i % 3].b.tone, { life: 0.36, stray: 1.3 }); c.crawl(3, x, g + 0.4, z, 3, 'haki', 0.22); });
    c.at(F, () => {
      c.fx.mark(Mark.Rift, 'crimson', c.tx, c.ty, c.tz, 0.6 * R, R, 2.2, { hold: 0.6 });
      souls.forEach((s, i) => { c.fx.shell(Shell.Skirt, Form.Crown, s.b.tone, c.tx, c.ty, c.tz, 0.2 * R, (1.05 - 0.2 * i) * R, 1.5, 4.5 - i, 0.6, { top: 1.3, rep: 9, hold: 0.45, delay: 0.09 * i }); c.with(s.b, () => c.gash(c.tx, c.ty + 5, c.tz, PI / 2 + (i - 1) * 0.35, 1.5 * R, s.b.tone, { life: 0.5, width: 0.4, delay: 0.05 * i, kind: Stroke.Ink })); });
    });
  },
  // The whole ground comes alive: giant shapes break out of it, and what they are made of rains down.
  garden: (c, souls, F, R) => {
    const what = (b: Brush): PuffKind => (b.boom === 'love' ? Puff.Heart : b.boom === 'soul' ? Puff.Note : b.boom === 'leaf' ? Puff.Leaf : b.boom === 'mochi' ? Puff.Drop : Puff.Petal);
    c.each(9, F - 0.28, 0.3, (i) => { const s = souls[i % 3], a = s.a + (i / 9) * 0.9 + i * 0.7, r = (0.35 + 0.5 * ((i % 3) / 2)) * R, x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z); c.with(s.b, () => {
      c.fx.spirit(s.body, s.b.matter, s.b.skin ?? s.b.tone, x, g - 3, z, c.tx + (x - c.tx) * 0.7, g + 3.6, c.tz + (z - c.tz) * 0.7, a + PI, 0.17 * R, 0.75, { pitch: -0.3, arrive: 0.4, hold: 0.7, from: 0.6, eyes: s.b.eyes, trail: 0 });
      c.dust(x, z, 1.8); c.pop(x, g + 1, z, 1.8);
    }); });
    c.at(F, () => { for (let i = c.fx.n(66); i-- > 0;) { const s = souls[i % 3], a = rnd() * TAU, r = R * Math.sqrt(rnd()); c.fx.puff(what(s.b), s.b.tone, c.tx + sin(a) * r * 0.5, c.ty + 1 + 3 * rnd(), c.tz + cos(a) * r * 0.5, sin(a) * r, 5 + 5 * rnd(), cos(a) * r, 1.3 + 0.6 * rnd(), 0.9, 0.6, { g: 6, drag: 1.4, spin: about(5) }); } });
    souls.forEach((s, i) => c.at(F + 0.05 * i, () => c.fx.shell(s.b.wall, Form.Dome, s.b.tone, c.tx, c.ty, c.tz, 0.3 * R, (0.98 - 0.16 * i) * R, 3, 0.4 * R, 0.6, { hold: 0.4, rep: 8, power: 0.6 })));
  },
  // The light they became never reaches the ground: it bursts in mid-air, and its splinters rain down on everything below.
  nova: (c, souls, F, R) => {
    const y = c.ty + min(13, 7 + 0.45 * R);
// A sun in three colours swells over the ground, three rings race round it.
    c.at(ONE - 0.05, () => {
      souls.forEach((s, i) => {
        c.fx.shell(Shell.Orb, Form.Ball, s.b.tone, c.tx, y, c.tz, (0.5 - 0.12 * i) * 0.5 * R, (0.5 - 0.12 * i) * R, 0, 0, F - ONE + 0.07, { hold: 0.95 });
        c.fx.arc(s.b.stroke, s.b.tone, c.tx, y, c.tz, s.a, 0.42 * R, 0.62 * R, 6, F - ONE + 0.1, { width: 0.22, draw: 0.25, spin: 12, roll: (i - 1) * 1.05 });
      });
      c.fx.mark(Mark.Pull, souls[1].b.tone, c.tx, c.ty, c.tz, 0.6 * R, R, F - ONE, { spin: 8, hold: 0.8 });
    });
    c.at(F, () => {
      c.with(souls[0].b, () => c.star(c.tx, y, c.tz, 6));
      souls.forEach((s, i) => {
        c.fx.shell(s.b.wall === Shell.Film ? Shell.Gale : s.b.wall, Form.Ball, s.b.tone, c.tx, y, c.tz, 0.4 * R, (0.86 - 0.13 * i) * R, 0, 0, 0.5, { hold: 0.35, power: 0.7, delay: 0.05 * i });
        c.fx.arc(s.b.stroke, s.b.tone, c.tx, y, c.tz, s.a, 0.5 * R, 0.86 * R, 6, 0.55, { width: 0.2, draw: 0.2, spin: 7, roll: (i - 1) * 0.7, delay: 0.04 * i });
      });
    });
    c.each(18, F, 0.26, (i) => { const s = souls[i % 3], a = i * 2.4, r = R * Math.sqrt((i + 0.6) / 18) * 0.95, x = c.tx + sin(a) * r, z = c.tz + cos(a) * r, g = c.floor(x, z); c.fx.line(Line.Ray, s.b.tone, c.tx, y, c.tz, x, g, z, 0.7, 0.3, { tip: 0.2, reach: 0.3 }); c.with(s.b, () => { if (i % 2) c.pop(x, g + 1, z, 2.6); }); });
  },
};

/** A place on the way from the beginning (0) to the end (1) of a line or a fan, `side` metres off its middle and `up` above the floor. */
function along(c: Cast, u: number, side: number, up: number): [number, number, number] {
  const f = c.field, [x, z] = c.ahead(u * (f.long - 1.5), side, f.x, f.z);
  return [x, c.floor(x, z) + up, z];
}
/** A line or a fan divided among the three: side by side, each with a part of its breadth. */
function lanes(c: Cast, souls: Soul[], R: number): [Soul, Cast][] {
  const { s: spec } = c, zone = spec.zone!, o = spec.from!, L = Math.hypot(c.tx - o.x, c.tz - o.z), fan = zone.shape === 'cone';
  return souls.map((s, i) => {
    const off = (i - 1) * 0.6 * R, from = fan ? o : { x: o.x + c.dz * off, z: o.z - c.dx * off }, a = c.yaw + (fan ? Math.atan2(off, L) : 0);
    const l = new Cast(c.fx, { ...spec, from, to: { x: from.x + sin(a) * L, y: c.ty, z: from.z + cos(a) * L }, zone: { ...zone, radius: 0.44 * R } });
    l.b = s.b;
    return [s, l];
  });
}

/** The great blow on a line or a fan: all of it at once, and each element keeps its own lane. */
function settleAhead(c: Cast, souls: Soul[], F: number, R: number): void {
  lanes(c, souls, R).forEach(([s, l], i) => c.at(F + 0.02 * i, () => l.with(s.b, () => { l.flood(1.6, { reach: 0.14, dry: 0.7, tall: 1.3, plain: true }); l.front(0.4, { delay: 0.04 * i, tall: 1.1 }); })));
  c.each(5, F, 0.2, (n, u) => { const s = souls[n % 3], [x, y, z] = along(c, 0.16 + 0.8 * u, c.s.zone!.shape === 'cone' ? about(0.4 * R * u) : about(0.25 * R), 1.8); c.with(s.b, () => c.boom(x, y, z, 3.2)); });
  c.at(F + 0.16, () => { const [x, y, z] = along(c, 1, 0, 0); souls.forEach((s, i) => c.fx.mark(Mark.Wave, s.b.tone, x, y, z, 0.2 * R, (0.9 + 0.1 * i) * R, 0.5, { delay: 0.07 * i })); c.rocks(c.fx.n(12), x, z, 13, 1.7); });
}

/** The great blow itself: the whole ground at once, a pillar where all three meet, and each element keeps its own part of the ground. */
function settle(c: Cast, souls: Soul[], F: number, R: number): void {
  const { fx, tx, tz } = c, g = c.ty, lead = souls[0].b;
  for (const [i, [s, x, y, z]] of spots(c, souls, 0.46 * R).entries()) c.at(F + 0.02 * i, () => c.with(s.b, () => {
    c.flood(1.6, { part: 0.68, at: { x, z }, reach: 0.16, dry: 0.7, tall: 1.35, plain: true });
    c.boom(x, y + 1.8, z, 3);
  }));
  c.at(F, () => {
    c.boom(tx, g + 2.4, tz, 4.4);
    // Three winding bands climb the pillar; the pillar is of the first, its heart of the second.
    fx.shell(Shell.Light, Form.Column, lead.tone, tx, g, tz, 0.1 * R, 0.24 * R, 16, 26, 0.85, { top: 1.2, hold: 0.55, power: 0.9 });
    souls.forEach((s, i) => {
      for (let k = 0; k < 3; k++) fx.arc(s.b.stroke, s.b.tone, tx, g + 1.2 + 3.4 * k + 1.1 * i, tz, s.a + k, 0.22 * R, (0.42 - 0.05 * k) * R, 4.4, 0.62, { width: 0.3, draw: 0.28, spin: 9, delay: 0.05 * k });
      // Three walls run outwards one behind the other, up to the very edge.
      fx.shell(Shell.Skirt, Form.Crown, s.b.tone, tx, g, tz, 0.25 * R, (1.06 - 0.05 * i) * R, 2, 6.5 - 1.2 * i, 0.62, { top: 1.22, rep: 9, hold: 0.45, delay: 0.09 * i, power: 0.9 });
      fx.mark(Mark.Wave, s.b.tone, tx, g, tz, 0.2 * R, (1.12 + 0.1 * i) * R, 0.5 + 0.06 * i, { delay: 0.08 * i });
    });
    fx.mark(Mark.Dust, 'dust', tx, g, tz, 0.6 * R, 1.1 * R, 0.9, { power: 0.5 });
    c.rocks(fx.n(16), tx, tz, 14, 1.8);
  });
  // Struck a second time by its own echo, so that the eye has time to see it.
  c.each(6, F + 0.22, 0.3, (i) => { const s = souls[i % 3], a = s.a + 0.55 + (i > 2 ? 1.05 : 0), x = tx + sin(a) * 0.72 * R, z = tz + cos(a) * 0.72 * R; c.with(s.b, () => c.pop(x, c.floor(x, z) + 1.4, z, 3)); });
}

/** Which of the finales are one giant body; the others come down as a ball of all three lights. */
const BODY: Partial<Record<UnionFinale, true>> = { meteor: true, beasts: true, rift: true, garden: true, cross: true };

/** The joint ultimate over the whole ground it strikes: three strengths in three colours, each with its hero's own art, then all three as one. */
export function union(fx: AnimeFx, s: UnionShow, artOf: (id: FighterId, form: number, snake?: boolean) => Cue | null): Cast[] {
  const { to, from, floor, late = 0 } = s, { shape, radius: R, range } = s.ground ?? UNION_GROUND[s.finale], out: Cast[] = [], disc = shape === 'circle', [lead] = s.heroes;
  const base = Math.atan2(to.x - from.x, to.z - from.z) + PI, brushes = s.heroes.map((h) => brushOf(h.id, h.form, undefined, h.snake) ?? Kinds.blade), tones = threeTones(brushes.map((b) => b.tone));
  const souls = s.heroes.map((h, i): Soul => ({ b: { ...brushes[i], tone: tones[i] }, body: unionPart(h.id, h.form, h.snake).body, a: base + (i / 3) * TAU }));
  // Two heroes: the first of them counts twice.
  while (souls.length < 3) souls.push({ ...souls[0], a: base + (souls.length / 3) * TAU });
  const c = new Cast(fx, { id: lead.id, form: lead.form, snake: lead.snake, slot: 'R', tier: 4, at: { ...to }, to, from, height: 3, size: 2.2, startup: UNION.blow, active: 0, floor,
    zone: { shape, motion: 'cast', radius: R, range, windup: UNION.blow, beats: 1, gap: 0 } } as CastSpec);
  c.age = late;
  // Whoever stands on the left flies on the left.
  const across = s.heroes.map((h) => (h.at.x - from.x) * c.dz - (h.at.z - from.z) * c.dx), order = across.map((_, i) => i).sort((a, b) => across[a] - across[b]);
  const side = s.heroes.map((_, i) => (order.length < 3 ? (order.indexOf(i) ? 1 : -1) : order.indexOf(i) - 1)), long = c.field.long;
  const places = side.map((k): Point => {
    if (!disc) return along(c, 0.74, k * (shape === 'cone' ? 0.42 : 0.55) * R, 0);
    const x = c.tx + (c.dz * 0.55 * k + (k ? -0.2 : 0.5) * c.dx) * R, z = c.tz + (-c.dx * 0.55 * k + (k ? -0.2 : 0.5) * c.dz) * R;
    return [x, c.floor(x, z), z];
  });
  const top: Point = disc ? [to.x, to.y + min(13, 7 + 0.45 * R), to.z] : along(c, min(0.3, 9 / long), 0, 5.4);
  s.heroes.forEach((h, i) => {
    const cue = artOf(h.id, h.form, h.snake), [x, y, z] = places[i], off = side[i] * 0.55 * R;
    if (!cue) return;
    const start = shape === 'line' ? { x: from.x + c.dz * off, z: from.z - c.dx * off } : from, end = disc ? [x, z] : c.ahead(long, 0, start.x, start.z), turn = shape === 'cone' ? side[i] * 0.3 * (R / long) : 0;
    const goal = disc ? { x, y, z } : { x: start.x + sin(c.yaw + turn) * Math.hypot(end[0] - start.x, end[1] - start.z), y: to.y, z: start.z + cos(c.yaw + turn) * Math.hypot(end[0] - start.x, end[1] - start.z) };
    out.push(...ultimate(fx, { id: h.id, form: h.form, snake: h.snake, tint: h.tint, at: h.at, from: start, to: goal, height: h.height, floor, hand: h.hand, mouth: h.mouth, hidden: h.hidden, late,
      zone: { shape, motion: 'cast', radius: (disc ? 0.5 : 0.48) * R, range, windup: UNION.first + UNION.gap * i, beats: 1, gap: 0 } }, cue));
  });
  if (late < UNION.first) journey(c, s.heroes, souls, { top, places, side }, R);
  if (late < ONE && s.finale !== 'nova') asOne(c, souls, top, disc ? [to.x, to.y + 0.12 * R, to.z] : along(c, 0.96, 0, 2.6), disc ? min(9, max(5.4, 0.55 * R)) : min(6, max(3.6, 0.42 * R)), BODY[s.finale] ? souls[0].body : null);
  FALLS[s.finale](c, souls, UNION.blow, R);
  (disc ? settle : settleAhead)(c, souls, UNION.blow, R);
  out.push(c);
  return out;
}
/** The least time a machine that hears of it late still draws it for. */
export const UNION_END = max(UNION.blow + 0.3, min(5, UNION.blow + 1));
