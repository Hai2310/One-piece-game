import type { FighterId } from '../../../../shared/economyCatalog';
import type { Tone } from './brushes';
import { Stroke, type StrokeKind } from './arcs';
import { Line } from './bolts';
import { about, rnd, TAU } from './cast';
import { Mark, type MarkKind } from './ground';
import { all, as, room, stand, type Cue } from './moves';
import { Puff, type PuffKind } from './puffs';
import { Form, Shell, type ShellKind } from './shells';
import { Stuff, type StuffKind } from './solids';

/**
 * The sign of a hero's passive at the moment it wakes: small, round the hero, gone within a second, and the hero stands free in its middle.
 */
const { sin, cos, PI } = Math;
type Of = [StuffKind, Tone];
const ICE: Of = [Stuff.Ice, 'ice'], ROCK: Of = [Stuff.Rock, 'stone'], LEAF: Of = [Stuff.Candy, 'leaf'], LAVA: Of = [Stuff.Lava, 'magma'], SCALE: Of = [Stuff.Metal, 'scales'];

/** Strokes of the hero's brush that wind round the body. */
const bands = (n = 3, o: { kind?: StrokeKind; tone?: Tone; r?: number; up?: number; lean?: number; wide?: number } = {}): Cue => (c) => {
  const { fx, b, k } = c, g = c.floor(c.x, c.z), h = c.s.height, r = (o.r ?? 1.5) * k;
  for (let i = 0; i < n; i++) {
    const way = i & 1 ? -1 : 1;
    fx.arc(o.kind ?? b.stroke, i % 3 === 1 ? b.spark : o.tone ?? b.tone, c.x, g + (0.16 + (0.7 * i) / n) * h, c.z, (i * TAU) / n + rnd(), 0.7 * r, r * (1.12 - (0.24 * i) / n), way * 4.6, 0.55, { width: (o.wide ?? 0.28) * k, draw: 0.3, hold: 0.45, spin: way * 6, roll: way * (o.lean ?? 0.16), vy: o.up ?? 0.7, delay: i * 0.045 });
  }
};
/** Small things of one kind that whirl up round the hero and hang in the air. */
const whirl = (what: PuffKind, n = 12, o: { size?: number; tone?: Tone; up?: number; out?: number } = {}): Cue => (c) => {
  const { fx, b, k } = c, g = c.floor(c.x, c.z), s = (o.size ?? 1) * k, out = o.out ?? 1.4;
  for (let i = fx.n(n); i-- > 0;) {
    const a = i * 2.4 + about(0.3), r = (1.15 + 0.45 * rnd()) * k, w = 3.4;
    fx.puff(what, i % 4 === 3 ? b.spark : o.tone ?? b.tone, c.x + sin(a) * r, g + 0.3 + rnd() * 1.1, c.z + cos(a) * r, cos(a) * w + sin(a) * out, (o.up ?? 2.6) + rnd(), -sin(a) * w + cos(a) * out, 0.7 + rnd() * 0.4, 0.28 * s, 0.6 * s, { drag: 1.9, spin: about(3), delay: rnd() * 0.16 });
  }
};
/** What shows on the floor. */
const sole = (mark: MarkKind, o: { tone?: Tone; r?: number; life?: number; spin?: number } = {}): Cue => (c) => {
  const R = (o.r ?? 2.1) * c.k, g = c.floor(c.x, c.z);
  c.fx.mark(mark, o.tone ?? c.b.tone, c.x, g, c.z, 0.5 * R, R, o.life ?? 0.75, { spin: o.spin });
};
/** Rings that run out over the floor, one after another. */
const beats = (n = 2, o: { tone?: Tone; r?: number; gap?: number } = {}): Cue => (c) => {
  const R = (o.r ?? 2.5) * c.k, g = c.floor(c.x, c.z);
  for (let i = 0; i < n; i++) c.fx.mark(Mark.Wave, i & 1 ? c.b.spark : o.tone ?? c.b.tone, c.x, g, c.z, 0.35 * R, R * (1 - 0.1 * (n - 1 - i)), 0.42, { delay: i * (o.gap ?? 0.12) });
};
/** Teeth of the hero's own stuff that shoot up all round and lean away. */
const teeth = (n = 7, o: { of?: Of; size?: number; lean?: number; r?: number } = {}): Cue => (c) => {
  const [m, t] = o.of ?? c.b.solid ?? ROCK;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + about(0.12), r = (o.r ?? 1.6) * c.k, q = (0.8 + 0.4 * rnd()) * (o.size ?? 1) * c.k;
    c.spike(m, t, c.x + sin(a) * r, c.z + cos(a) * r, a, o.lean ?? 0.45, 1.5 * q, 0.36 * q, 0.7 + rnd() * 0.2, rnd() * 0.08);
  }
};
/** A wall of the element that opens like a flower. */
const bloom = (shell?: ShellKind, o: { tone?: Tone; r?: number; tall?: number } = {}): Cue => (c) => {
  const R = (o.r ?? 1.9) * c.k, g = c.floor(c.x, c.z), tall = (o.tall ?? 1.5) * c.k;
  c.fx.shell(shell ?? c.b.wall, Form.Crown, o.tone ?? c.b.tone, c.x, g, c.z, 0.5 * R, R, 0.35 * tall, tall, 0.5, { top: 1.25, twist: 1.5, hold: 0.42, rep: 6 });
};
/** Cuts that hang in the air before the hero for a moment. */
const cuts = (leans: readonly number[], o: { kind?: StrokeKind; size?: number; wide?: number } = {}): Cue => (c) => {
  const s = (o.size ?? 1) * c.k, x = c.x + c.dx * 1.2 * c.k, z = c.z + c.dz * 1.2 * c.k, y = c.y + 0.5 * c.s.height;
  leans.forEach((a, i) => c.gash(x, y, z, a, 3 * s, i & 1 ? c.b.spark : c.b.tone, { kind: o.kind ?? Stroke.Blade, life: 0.36, width: (o.wide ?? 0.3) * s, delay: i * 0.055, back: !!(i & 1) }));
};
/** Lightning that comes down in a ring and leaves the hero alone. */
const struck = (n = 3): Cue => (c) => {
  for (let i = 0; i < n; i++) {
    const a = c.yaw + ((i + 0.5) / n) * TAU, r = 1.8 * c.k, x = c.x + sin(a) * r, z = c.z + cos(a) * r, g = c.floor(x, z);
    c.bolt(x + about(1.5), g + 7, z + about(1), x, g, z, 0.2 * c.k, undefined, { life: 0.26, delay: i * 0.07 });
    c.fx.mark(Mark.Burn, c.b.tone, x, g, z, 0.3 * c.k, 0.8 * c.k, 0.6, { delay: i * 0.07 });
    c.sparks(4, x, g + 0.3, z, 6, { up: 3, delay: i * 0.07 });
  }
};
/** The will of a king runs over the ground in black and red. */
const will = (n = 4): Cue => (c) => c.crawl(n, c.x, c.y + 0.45 * c.s.height, c.z, 2.1 * c.k, c.b.volt ?? 'haki', 0.19 * c.k);
/** Clouds that roll away along the floor. */
const fog = (n = 12): Cue => (c) => {
  const g = c.floor(c.x, c.z);
  for (let i = c.fx.n(n); i-- > 0;) {
    const a = (i / n) * TAU + about(0.2), r = 1.2 * c.k;
    c.fx.puff(Puff.Cloud, c.b.boom === 'smoke' || c.b.boom === 'dark' ? c.b.tone : 'whitesmoke', c.x + sin(a) * r, g + 0.4, c.z + cos(a) * r, sin(a) * 4.5, 0.5, cos(a) * 4.5, 0.6 + rnd() * 0.25, 0.55 * c.k, 1.25 * c.k, { drag: 3, spin: about(1), near: 0 });
  }
};
/** Hands that rise out of the floor and close toward the hero. */
const palms = (n = 5, size = 0.55): Cue => (c) => {
  for (let i = 0; i < n; i++) {
    const a = c.yaw + ((i + 0.5) / n) * TAU, r = 1.75 * c.k, x = c.x + sin(a) * r, z = c.z + cos(a) * r, g = c.floor(x, z), s = size * c.k;
    c.fx.spirit('palm', c.b.matter, c.b.skin ?? c.b.tone, x, g - 0.5 * s, z, x, g + 0.9 * s, z, a + PI, s, 0.7, { pitch: -0.3, arrive: 0.35, hold: 0.7, trail: 0 });
  }
};
/** Stones that lose their weight. */
const afloat = (n = 8, of: Of = ROCK): Cue => (c) => {
  for (let i = c.fx.n(n); i-- > 0;) {
    const a = i * 2.4, r = (1.3 + 0.7 * rnd()) * c.k, x = c.x + sin(a) * r, z = c.z + cos(a) * r;
    c.fx.chunk(of[0], of[1], x, c.floor(x, z) + 0.2, z, cos(a) * 1.2, 2.4 + rnd(), -sin(a) * 1.2, (0.16 + 0.2 * rnd()) * c.k, 0.85, { g: 1.2 });
  }
};
/** Threads from the sky down to a ring. */
const threads = (n = 8): Cue => (c) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 1.9 * c.k, x = c.x + sin(a) * r, z = c.z + cos(a) * r;
    c.fx.line(Line.Thread, i % 3 ? c.b.tone : c.b.spark, c.x + sin(a) * 0.5, c.y + 6.5, c.z + cos(a) * 0.5, x, c.floor(x, z), z, 0.08, 0.75, { reach: 0.2, hold: 0.6, bow: 0.4 });
  }
};
/** The golden wheel behind a Buddha. */
const wheel: Cue = (c) => { for (const i of [0, 1]) c.hoop(c.x - c.dx * 0.6, c.y + 0.72 * c.s.height, c.z - c.dz * 0.6, (1.25 - 0.4 * i) * c.k, i ? c.b.spark : c.b.tone, 0.8, { grow: 1.12, delay: 0.05 * i }); };
/** The eyes light up. */
const glare: Cue = (c) => c.fx.puff(Puff.Glint, c.b.eyes ?? c.b.spark, c.x + c.dx * 0.5, c.y + 0.86 * c.s.height, c.z + c.dz * 0.5, 0, 0, 0, 0.4, 2 * c.k, 0.4 * c.k, { near: 1 });

const X = [0.62, PI - 0.62] as const;

const SIGNS: Record<FighterId, Cue> = {
  // A spring of rubber; the drums of liberation.
  luffy: all(bands(5, { lean: 0.02, up: 0.2, wide: 0.24 }), beats(1), sole(Mark.Rays)),
  luffy_post_ts: all(beats(3, { gap: 0.15 }), bands(2), sole(Mark.Rays), glare),
  zoro: all(cuts([...X, PI / 2], { size: 1.1 }), sole(Mark.Rays), beats(1), glare),
  zoro_pre_ts: all(cuts(X), beats(1), whirl(Puff.Glint, 5)),
  sanji: all(bands(3, { kind: Stroke.Flame }), bloom(Shell.Flame), sole(Mark.Burn)),
  sanji_pre_ts: all(bands(2, { r: 1.7 }), beats(1), whirl(Puff.Curl, 6)),
  nami_pre_ts: all(bloom(Shell.Gale), whirl(Puff.Bubble, 9), sole(Mark.Pull, { spin: -5 })),
  nami_storm: all(struck(2), sole(Mark.Glow), beats(1)),
  usopp_sogeking: all(fog(13), whirl(Puff.Glint, 6)),
  usopp_snipe: all(teeth(6, { of: LEAF, size: 0.75 }), whirl(Puff.Leaf, 13), beats(1)),
  chopper_pre_ts: all(sole(Mark.Glow, { tone: 'leaf' }), whirl(Puff.Heart, 9, { tone: 'love' }), beats(1, { tone: 'leaf' })),
  chopper_monster: all(cuts([0.8], { kind: Stroke.Claw, wide: 0.6 }), whirl(Puff.Petal, 16, { tone: 'sakura' }), sole(Mark.Rift)),
  robin_pre_ts: all(palms(4), whirl(Puff.Petal, 12)),
  robin_bloom: all(palms(6, 0.65), whirl(Puff.Petal, 16), sole(Mark.Glow)),
  franky_pre_ts: all(whirl(Puff.Bubble, 14, { up: 4 }), bloom(Shell.Water), glare),
  franky_cyborg: all(bloom(Shell.Flame), whirl(Puff.Streak, 14, { up: 6, size: 0.6 }), beats(2)),
  brook_pre_ts: all(whirl(Puff.Note, 10, { size: 1.2 }), cuts([0.3]), beats(1)),
  brook_soul: all(whirl(Puff.Note, 9, { size: 1.2 }), teeth(7, { of: ICE, size: 0.8 }), sole(Mark.Ice)),
  jinbe_tide: all(bloom(Shell.Water, { r: 2.1 }), bands(2, { kind: Stroke.Water, r: 1.8, wide: 0.4 }), whirl(Puff.Bubble, 8), sole(Mark.Pool)),
  boa_empress: all(whirl(Puff.Heart, 12), sole(Mark.Glow), beats(2)),
  smoker_white: all(fog(14), bands(3, { kind: Stroke.Ink })),
  law_surgeon: all(room(0.78, { own: true, cuts: 3 }), whirl(Puff.Glint, 5)),
  ace_flame: all(bloom(Shell.Flame, { tall: 1.9 }), whirl(Puff.Flame, 14), sole(Mark.Burn)),
  enel_god: all(struck(4), sole(Mark.Rays), wheel),
  magellan_venom: all(bloom(), whirl(Puff.Skull, 4, { size: 1.3 }), whirl(Puff.Bubble, 9), sole(Mark.Pool)),
  marco_phoenix: all(stand('bird', 1.5, { flap: 5, life: 0.8 }), whirl(Puff.Feather, 14), bloom(Shell.Flame)),
  doflamingo_string: all(threads(9), sole(Mark.Web), glare),
  kizaru_light: all(sole(Mark.Rays, { r: 2.6 }), whirl(Puff.Glint, 14), bloom(Shell.Light, { tall: 1.1 })),
  akainu_magma: all(teeth(7, { of: LAVA }), sole(Mark.Lava), whirl(Puff.Drop, 9, { up: 5 })),
  aokiji_frost: all(teeth(9, { of: ICE }), sole(Mark.Ice), whirl(Puff.Shard, 8)),
  katakuri_mochi: all(bands(3, { kind: Stroke.Ink }), beats(1), as('crimson', glare)),
  fujitora_gravity: all(afloat(10), sole(Mark.Pull, { spin: 5 }), bands(2, { lean: 0.45 })),
  kaido: all(teeth(9, { of: SCALE, lean: -0.35, size: 0.9 }), sole(Mark.Rift), will(3)),
  bigmom_soul: all(whirl(Puff.Flame, 12, { tone: 'soul' }), bands(3), sole(Mark.Glow, { tone: 'soul' })),
  lucci_cp0: all(cuts([0.8, PI - 0.8], { kind: Stroke.Claw, wide: 0.6 }), sole(Mark.Rays), beats(1), glare),
  loki_elbaf: all(struck(3), teeth(5), sole(Mark.Rift)),
  sengoku_buddha: all(wheel, palms(2, 0.9), sole(Mark.Glow)),
  shanks_crimson: all(will(6), beats(3, { gap: 0.09 }), glare),
  garp_fist: all(sole(Mark.Rift), beats(2), afloat(8), will(2)),
  whitebeard_quake: all((c) => { for (const q of [-1, 1]) { const [x, z] = c.ahead(0.2, q * 1.7 * c.k, c.x, c.z); c.fx.puff(Puff.Crack, c.b.tone, x, c.y + 0.5 * c.s.height, z, 0, 0, 0, 0.7, 1.2 * c.k, 2 * c.k, { near: 0.4 }); } }, sole(Mark.Rift), beats(2)),
  blackbeard_dark: all(sole(Mark.Void, { spin: 5, r: 2.4 }), fog(9), bands(2)),
  rayleigh_dark: all(bands(1, { kind: Stroke.Blade, r: 2.2, lean: 0.04, up: 0, wide: 0.2 }), beats(1), glare),
  roger_king: all(will(5), cuts(X, { size: 1.1 }), sole(Mark.Rift), beats(1)),
};
export const signOf = (id: FighterId): Cue | null => SIGNS[id] ?? null;
