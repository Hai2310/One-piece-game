import type { BreathShape } from '../../../../shared/dragonBreath';
import type { FighterId } from '../../../../shared/economyCatalog';
import type { AnimeFx } from './AnimeFx';
import { Stroke, type StrokeKind } from './arcs';
import { Line } from './bolts';
import { brushOf, type Boom, type Brush, type Tone } from './brushes';
import { Flood, type FloodKind } from './floods';
import { Mark } from './ground';
import { Puff } from './puffs';
import { Form, Shell, type ShellKind } from './shells';
import { Stuff, type StuffKind } from './solids';
import type { UltZone } from './ultimates';

const { sin, cos, min, max, hypot, atan2, PI } = Math;
export const rnd = Math.random;
export const TAU = PI * 2;
export const UP = PI / 2;
/** From −v to v. */
export const about = (v: number) => (rnd() * 2 - 1) * v;

export type Slot = 'Q' | 'WQ' | 'SQ' | 'E' | 'WE' | 'SE' | 'R';
export interface Spot { x: number; y: number; z: number }

/** What a move has to know about the moment it is cast. */
export interface FlightContact { blades?: import("./waveContact").BladeTrace[]; pending: boolean; waited: number }
export interface CastSpec {
  contact?: FlightContact;
  id: FighterId;
  form: number;
  snake?: boolean;
  slot: Slot;
  /** The hero's feet; read again whenever a part of the move begins. */
  at: Spot;
  height: number;
  /** The place on the floor it is aimed at. */
  to: Spot;
  /** Where it was cast, when the hero is not there any more. */
  from?: { x: number; z: number };
  /** Seconds until the blow, and how long the blow goes on. */
  startup: number;
  active: number;
  /** 1 plain … 3 super, 4 ultimate. */
  tier: number;
  /** Radius of what it hits; else as large as the hero makes it. */
  radius?: number;
  /** How far a Q or an E strikes from the hero: everything in a wide fan before it. */
  range?: number;
  /** The ground it strikes: `fan` metres to all sides, and `lane` metres straight ahead, `wide` to each side. Nothing is drawn outside it, because nobody there is hurt. */
  within?: { fan: number; lane: number; wide: number };
  breath?: BreathShape;
  /** Seen from far away, as in the big battle: everything is drawn larger. */
  wide?: boolean;
  kaminariWindup?: boolean;
  /** Size of everything it draws, when that is known better. */
  size?: number;
  /** The ground an ultimate strikes. */
  zone?: UltZone;
  /** The way covered so far, for cuts that open all along it. */
  way?: readonly { x: number; z: number }[];
  /** Another place struck by the same blow: what the hero shows of it is drawn already. */
  echo?: boolean;
  /** Which way it looks when it strikes the ground under its own feet. */
  facing?: number;
  /** Where a ray that is turned while it burns is aimed right now. */
  aim?: () => { x: number; z: number };
  /** Where the foe is now, for a barrage that goes on while both of them move. */
  prey?: () => { x: number; z: number };
  /** Colour of the outfit's own effects. */
  tint?: number;
  floor?: ((x: number, z: number) => number) | null;
  hand?: () => Spot | null;
  /** Where a dragon breathes from. */
  mouth?: () => Spot | null;
}

const ROCK: [StuffKind, Tone] = [Stuff.Rock, 'stone'];
/** How far the near side of the walls of an ultimate opens: whoever is caught inside must stay visible. */
export const CLEAR = 1.28;
/** What runs over the ground a blow strikes: the element, how high it stands, its sheets, how fast it goes, and its colour when that is not the move's own. */
type Flow = [kind: FloodKind, tall: number, sheets: number, speed: number, tone?: Tone];
const FLOWS: Record<Boom, Flow[]> = {
  fire: [[Flood.Flame, 2.7, 4, 20]],
  magma: [[Flood.Rock, 0.8, 2, 0], [Flood.Flame, 2, 4, 9]],
  metal: [[Flood.Smoke, 1.5, 3, 9, 'soot'], [Flood.Flame, 2.3, 3, 14, 'blast']],
  ice: [[Flood.Ice, 1.7, 4, 0]],
  water: [[Flood.Water, 2.2, 4, 15]],
  venom: [[Flood.Water, 1.3, 4, 5]],
  light: [[Flood.Light, 1.1, 3, 32]],
  volt: [[Flood.Volt, 1.8, 4, 20]],
  gold: [[Flood.Rock, 1.1, 3, 0, 'stone'], [Flood.Light, 1.2, 3, 24]],
  galaxy: [[Flood.Rock, 1.5, 4, 0], [Flood.Volt, 1.6, 2, 0, 'haki']],
  haki: [[Flood.Flame, 1.4, 2, 24], [Flood.Flame, 2.7, 4, 28, 'haki']],
  smoke: [[Flood.Smoke, 2.1, 5, 8]],
  cut: [[Flood.Gale, 1.5, 4, 38]],
  claw: [[Flood.Gale, 1.5, 4, 32]],
  quake: [[Flood.Rock, 1.8, 4, 0], [Flood.Gale, 1.2, 2, 30]],
  dark: [[Flood.Flame, 2.2, 5, 7]],
  gravity: [[Flood.Rock, 1.5, 4, 0], [Flood.Gale, 1, 2, 12]],
  petal: [[Flood.Gale, 1.7, 4, 16]],
  leaf: [[Flood.Gale, 1.7, 4, 16]],
  love: [[Flood.Light, 1.3, 3, 15]],
  rubber: [[Flood.Rock, 1.4, 3, 0, 'stone'], [Flood.Gale, 1.2, 3, 34, 'wind']],
  nika: [[Flood.Smoke, 1.9, 5, 9]],
  mochi: [[Flood.Water, 1.4, 4, 7]],
  thread: [[Flood.Gale, 1.7, 4, 22]],
  soul: [[Flood.Flame, 2, 4, 10]],
  rainbow: [],
};
const SOFT = new Set<Boom>(['water', 'venom', 'smoke', 'ice', 'soul', 'petal', 'love', 'nika', 'mochi']);

/** One move being drawn: a clock with things to do, and the pieces every move is put together from. */
export class Cast {
  age = 0;
  /** Size of everything the move draws. */
  k: number;
  readonly T: number;
  readonly D: number;
  x = 0; y = 0; z = 0;
  dx = 0; dz = 1; yaw = 0;
  /** How far away it was aimed at the cast. */
  readonly reach: number;
  tx: number; ty: number; tz: number;
  b: Brush;
  /** Half the width of the ground an ultimate strikes. */
  readonly R: number | undefined;
  /** Below 1 everything flies faster: the blow is due sooner than it would arrive. */
  hurry = 1;
  /** The move covers the ground by itself. */
  flooded = false;
  private todo: { t: number; run: () => void; b: Brush }[] = [];

  /** Where the hero stood when it began. */
  private readonly ox: number; private readonly oz: number;

  constructor(readonly fx: AnimeFx, readonly s: CastSpec) {
    this.ox = s.at.x; this.oz = s.at.z;
    this.b = brushOf(s.id, s.form, s.tint, s.snake);
    this.x = s.at.x; this.y = s.at.y; this.z = s.at.z;
    const o = s.from ?? this, gx = s.to.x - o.x, gz = s.to.z - o.z, l = hypot(gx, gz);
    if (l > 0.05) { this.dx = gx / l; this.dz = gz / l; }
    else if (s.facing !== undefined) { this.dx = sin(s.facing); this.dz = cos(s.facing); }
    this.yaw = atan2(this.dx, this.dz);
    this.reach = s.breath?.length ?? min(max(l, 2.8), s.tier >= 4 ? 125 : 26);
    this.R = s.zone?.radius;
    this.tx = o.x + this.dx * this.reach;
    this.tz = o.z + this.dz * this.reach;
    // Ground that is struck all round a place has its middle right there, even under the hero's feet.
    if (s.zone?.shape === 'circle' || s.zone?.shape === 'ring') { this.tx = s.to.x; this.tz = s.to.z; }
    this.ty = this.floor(this.tx, this.tz);
    this.T = s.startup;
    this.D = s.active;
    let own = min(1.8, max(0.85, s.height / 2.9));
    // In the big battle a Q or an E strikes a fan of nine to twenty-six metres: what is drawn is as large as that is wide.
    if (s.wide) own *= min(2.05, max(1.5, (s.range ?? 9) / 7.2));
    this.k = s.size ?? (s.radius ? min(3.4, max(0.9, s.radius / 2.5)) : own * (0.9 + 0.1 * min(3, s.tier)));
  }

  floor(x: number, z: number): number { return this.s.floor?.(x, z) ?? 0; }
  /** How far the target still is: many heroes rush forward while they strike. */
  get len(): number { return max(1.7, (this.tx - this.x) * this.dx + (this.tz - this.z) * this.dz); }
  /** How far a blade of this move goes: over whoever is met first, to the end of what the move reaches. */
  get far(): number { return min(24, max(this.len, this.s.range ?? 0)); }
  /** How much larger than its owner a stroke is drawn, for the wide fan that a Q or an E strikes. */
  get swing(): number { return this.R ? 1.25 : this.s.wide ? (this.b.boom === 'cut' || this.b.boom === 'claw' ? 1.35 : 1.15) : 1.25; }
  /** Radius of the fan for area skills. Leave duels, targeted ultimates and self buffs alone. */
  get fanReach(): number {
    return this.s.wide && this.s.range && !this.s.zone && this.s.tier < 4 ? min(26, this.s.range, this.s.within?.fan ?? 26) : 0;
  }
  /** Accent strokes within the sector. Interleave centre, left and right instead of random clusters. */
  fanPoint(i: number, radius: number, spread = 0.52): [number, number] {
    const lane = [0, -1, 1, -0.48, 0.48][i % 5];
    const angle = this.yaw + lane * spread;
    return [this.x + sin(angle) * radius, this.z + cos(angle) * radius];
  }
  private look(): void {
    this.x = this.s.at.x; this.y = this.s.at.y; this.z = this.s.at.z;
    if (this.s.breath) {
      this.tx = this.x + this.dx * this.reach;
      this.tz = this.z + this.dz * this.reach;
      this.ty = this.floor(this.tx, this.tz);
      return;
    }
    const { aim, prey } = this.s, q = (aim ?? prey)?.();
    if (!q) return;
    const gx = q.x - this.x, gz = q.z - this.z, l = hypot(gx, gz), far = aim ? this.reach : max(1.7, l);
    if (l < 0.5) return;
    this.dx = gx / l; this.dz = gz / l;
    this.yaw = atan2(this.dx, this.dz);
    this.tx = this.x + this.dx * far;
    this.tz = this.z + this.dz * far;
    this.ty = this.floor(this.tx, this.tz);
  }
  /** Something to do `t` seconds after the cast. */
  at(t: number, run: () => void): void {
    if (t <= this.age) run();
    else this.todo.push({ t, run, b: this.b });
  }
  /** The same thing `n` times between `from` and `from + span`. */
  each(n: number, from: number, span: number, run: (i: number, u: number) => void): void {
    for (let i = 0; i < n; i++) this.at(from + (n > 1 ? (span * i) / (n - 1) : 0), () => run(i, n > 1 ? i / (n - 1) : 1));
  }
  /** Holds what is drawn next to the ground that this move strikes. Always to be let go again. */
  fence(on: boolean): void {
    const { within } = this.s, back = min(0, (this.x - this.ox) * this.dx + (this.z - this.oz) * this.dz);
    this.fx.within = on && within ? { x: this.x - back * this.dx, z: this.z - back * this.dz, r: Math.max(within.fan, within.lane), fan: within.fan, wide: within.wide, dx: this.dx, dz: this.dz } : null;
  }
  /** True while there is something left to do. */
  step(dt: number): boolean {
    this.age += dt;
    this.look();
    this.fence(true);
    this.fx.clear = this.s.tier >= 4 ? CLEAR : 0.8;
    for (let i = 0; i < this.todo.length; i++) {
      const job = this.todo[i];
      if (job.t > this.age) continue;
      this.todo.splice(i--, 1);
      const own = this.b;
      this.b = job.b;
      job.run();
      this.b = own;
    }
    this.fx.clear = 0.8;
    this.fence(false);
    return this.todo.length > 0;
  }
  /** Draws a part of the move with another material. */
  with(b: Brush, run: () => void): void {
    const own = this.b;
    this.b = b;
    run();
    this.b = own;
  }

  hand(): Spot {
    const h = this.s.hand?.();
    if (h && hypot(h.x - this.x, h.z - this.z) < this.s.height * 1.3 && h.y > this.y + 0.2) return h;
    const r = 0.26 * this.s.height;
    return { x: this.x + this.dx * r, y: this.y + 0.52 * this.s.height, z: this.z + this.dz * r };
  }
  /** `f` metres ahead and `r` to the right of a place. */
  ahead(f: number, r = 0, x = this.x, z = this.z): [number, number] { return [x + this.dx * f + this.dz * r, z + this.dz * f - this.dx * r]; }
  /** The same place `d` further away from the camera: what lies there does not cover who stands in front of it. */
  behind(x: number, z: number, d: number): [number, number] {
    const ex = x - this.fx.eye.x, ez = z - this.fx.eye.z, l = max(0.01, hypot(ex, ez));
    return [x + (ex / l) * d, z + (ez / l) * d];
  }
  /** How high something solid may stand here. In front of whoever an ultimate is aimed at it stays low enough to look over. */
  under(x: number, z: number, h: number): number {
    if (!this.R) return h;
    const ex = this.fx.eye.x - this.tx, ez = this.fx.eye.z - this.tz, l = max(0.01, hypot(ex, ez)), px = x - this.tx, pz = z - this.tz, d = (px * ex + pz * ez) / l;
    return d < -0.35 || Math.abs(px * ez - pz * ex) / l > 1.5 ? h : min(h, 0.45 + 0.95 * max(0, d));
  }
  /** A needle out of the floor. */
  spike(m: StuffKind, t: Tone, x: number, z: number, yaw: number, lean: number, long: number, girth: number, life: number, delay = 0): void {
    const h = this.under(x, z, long);
    this.fx.spike(m, t, x, this.floor(x, z), z, yaw, lean, h, girth * Math.sqrt(h / long), life, { delay });
  }
  /** How long something takes to fly `d` metres: as long as the shot that does the harm. */
  hasWave = false;
  firstArrival = Infinity;
  flight(d: number, v = 24): number {
    const duration = min(this.s.tier >= 4 ? 0.42 : 0.75, max(0.13, d / v)) * this.hurry;
    this.firstArrival = min(this.firstArrival, this.age + duration);
    return duration;
  }
  /** Turn of a floor mark that lies along the aim. */
  get lie(): number { return atan2(-this.dz, this.dx); }

  // ───── pieces ─────
  /** The flash of a blow: a star for a few frames, a soft light, glints. */
  star(x: number, y: number, z: number, s: number, tone: Tone = this.b.spark, soft: Tone = this.b.tone): void {
    const f = this.fx;
    f.puff(Puff.Halo, soft, x, y, z, 0, 0, 0, 0.26, 1.7 * s, 3 * s, { power: 0.6, near: 0.1 });
    f.puff(Puff.Burst, tone, x, y, z, 0, 0, 0, 0.19, 1.2 * s, 2.7 * s, { near: 0.5 });
    for (let i = f.n(3); i-- > 0;) {
      const a = rnd() * TAU, r = (0.5 + rnd()) * s;
      f.puff(Puff.Glint, tone, x + cos(a) * r, y + about(0.7) * s, z + sin(a) * r, 0, 0.4, 0, 0.26 + rnd() * 0.24, 0.95 * s, 0.3 * s, { delay: rnd() * 0.14, spin: about(2) });
    }
  }
  /** Sparks to all sides, or only along `way`. */
  sparks(n: number, x: number, y: number, z: number, v: number, o: { tone?: Tone; up?: number; way?: number; spread?: number; s?: number; life?: number; g?: number; delay?: number } = {}): void {
    const f = this.fx, s = o.s ?? 1;
    for (let i = f.n(n); i-- > 0;) {
      const a = o.way === undefined ? rnd() * TAU : o.way + about(o.spread ?? 0.5), e = (rnd() - 0.12) * (o.up ?? 1.1), w = v * (0.5 + rnd() * 0.8), c = cos(e) * w;
      f.puff(Puff.Streak, o.tone ?? this.b.spark, x, y, z, sin(a) * c, sin(e) * w, cos(a) * c, (o.life ?? 0.36) * (0.7 + rnd() * 0.7), 0.2 * s, 0.06 * s,
        { stretch: 0.075, g: o.g ?? 7, drag: 3, delay: o.delay });
    }
  }
  rocks(n: number, x: number, z: number, v: number, s: number, of: [StuffKind, Tone] = this.b.solid ?? ROCK, delay = 0): void {
    const y = this.floor(x, z);
    for (let i = this.fx.n(n); i-- > 0;) {
      const a = rnd() * TAU, w = v * (0.35 + rnd() * 0.75);
      this.fx.chunk(of[0], of[1], x + sin(a) * 0.5 * s, y + 0.2, z + cos(a) * 0.5 * s, sin(a) * w, v * (0.8 + rnd()), cos(a) * w, (0.2 + rnd() * 0.32) * s, 0.65 + rnd() * 0.45, { delay });
    }
  }
  smoke(n: number, x: number, y: number, z: number, s: number, tone: Tone = this.b.smoke, o: { delay?: number; up?: number; out?: number; life?: number; big?: number } = {}): void {
    const out = o.out ?? 1.4, wide = this.s.tier >= 4 ? 0.9 : 0.2;
    for (let i = this.fx.n(n); i-- > 0;) {
      const a = (i / n) * TAU + rnd(), r = (wide + rnd() * 0.5) * s, [px, pz] = this.behind(x + sin(a) * r, z + cos(a) * r, 0.55 * s);
      this.fx.puff(Puff.Cloud, tone, px, y + rnd() * 0.5 * s, pz, sin(a) * out * s, (o.up ?? 1) * (0.5 + rnd()), cos(a) * out * s, (o.life ?? 0.8) * (0.8 + rnd() * 0.4), 0.9 * s, (o.big ?? 1.9) * s,
        { delay: (o.delay ?? 0) + rnd() * 0.08, spin: about(0.8), drag: 2.2, near: 0 });
    }
  }
  /** What flies up where this hero's blows meet the floor: earth, unless its element covers the ground. */
  get soil(): Tone { return SOFT.has(this.b.boom) ? this.b.smoke : 'dust'; }
  /** Dust thrown outward along the floor. */
  dust(x: number, z: number, s: number, tone: Tone = this.soil, delay = 0): void {
    const y = this.floor(x, z), n = this.fx.n(7);
    this.fx.mark(Mark.Dust, tone, x, y, z, 0.6 * s, 2.1 * s, 0.6, { delay });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 1.6, r = (0.2 + rnd() * 0.75) * s, v = (3 + rnd() * 4) * s, q = (0.65 + rnd() * 0.75) * s;
      this.fx.puff(Puff.Cloud, tone, x + sin(a) * r, y + 0.12 * s, z + cos(a) * r, sin(a) * v, 0.5 + rnd() * 0.7, cos(a) * v, 0.38 + rnd() * 0.3, 0.4 * q, 1.15 * q, { drag: 3.6, delay: delay + rnd() * 0.06, spin: about(1), near: 0 });
    }
  }
  /** The ring of a shock wave on the floor. */
  ring(x: number, z: number, s: number, tone: Tone = this.b.tone, delay = 0): void {
    this.fx.mark(Mark.Wave, tone, x, this.floor(x, z), z, 0.5 * s, 2.7 * s, 0.42, { delay });
  }
  /** A ring of torn air standing across the aim. */
  hoop(x: number, y: number, z: number, r: number, tone: Tone = 'wind', life = 0.3, o: { kind?: StrokeKind; grow?: number; delay?: number; v?: number; width?: number } = {}): void {
    // Turned a little toward the camera: seen exactly from the side a ring is only a bar.
    const e = this.fx.eye, l = max(0.01, hypot(e.x - x, e.y - y, e.z - z)), vx = (e.x - x) / l, vz = (e.z - z) / l, d = vx * this.dx + vz * this.dz;
    const ax = this.dx + 0.62 * (vx - d * this.dx), ay = (0.62 * (e.y - y)) / l, az = this.dz + 0.62 * (vz - d * this.dz);
    this.fx.arc(o.kind ?? Stroke.Wind, tone, x, y, z, atan2(ax, az), r * 0.5, r * (o.grow ?? 1.25), TAU * 0.98, life,
      { pitch: UP + Math.asin(ay / hypot(ax, ay, az)), width: o.width ?? 0.34, draw: 0.05, hold: 0.4, turn: rnd() * TAU, delay: o.delay, vx: this.dx * (o.v ?? 0), vz: this.dz * (o.v ?? 0) });
  }
  /** Lightning between two places. */
  bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, tone: Tone = this.b.volt ?? this.b.tone, o: { life?: number; delay?: number; stray?: number } = {}): void {
    this.fx.line(Line.Bolt, tone, ax, ay, az, bx, by, bz, w, o.life ?? 0.28, { stray: o.stray ?? max(0.35, hypot(bx - ax, by - ay, bz - az) * 0.11), delay: o.delay, reach: 0.06, hold: 0.45 });
  }
  /** Lightning that crawls outward over the floor. */
  crawl(n: number, x: number, y: number, z: number, r: number, tone: Tone = this.b.volt ?? this.b.tone, w = 0.2, delay = 0): void {
    for (let i = this.fx.n(n), a0 = rnd() * TAU; i-- > 0;) {
      const a = a0 + (i / n) * TAU + about(0.4), d = r * (0.65 + rnd() * 0.5), px = x + sin(a) * d, pz = z + cos(a) * d;
      this.bolt(x + sin(a) * 0.25 * r, y, z + cos(a) * 0.25 * r, px, this.floor(px, pz) + 0.1 + rnd() * 0.7, pz, w, tone, { delay: delay + rnd() * 0.12, life: 0.2 + rnd() * 0.14 });
    }
  }
  /** A cut straight through a place, laid across the picture whatever way the camera looks; `lean` turns it like the hand of a clock. */
  gash(x: number, y: number, z: number, lean: number, long: number, tone: Tone = this.b.tone, o: { kind?: StrokeKind; life?: number; delay?: number; width?: number; back?: boolean; bend?: number } = {}): void {
    const e = this.fx.eye, vx = x - e.x, vy = y - e.y, vz = z - e.z, l = max(0.01, hypot(vx, vy, vz)), h = max(0.001, hypot(vx, vz));
    const v = [vx / l, vy / l, vz / l], r = [-vz / h, 0, vx / h], u = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]];
    const c = cos(lean), n = sin(lean), S = [0, 1, 2].map((i) => r[i] * c + u[i] * n), F = [0, 1, 2].map((i) => u[i] * c - r[i] * n);
    const sweep = o.bend ?? 1.5, rad = long / (2 * sin(sweep / 2)), yaw = atan2(F[0], F[2]), pitch = Math.asin(max(-1, min(1, F[1])));
    const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw), f = [sy * cp, sp, cy * cp], R0 = [cy, 0, -sy];
    const U0 = [f[1] * R0[2] - f[2] * R0[1], f[2] * R0[0] - f[0] * R0[2], f[0] * R0[1] - f[1] * R0[0]];
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mid = rad * (0.5 + 0.5 * cos(sweep / 2));
    const roll = atan2(dot(S, U0), dot(S, R0)), w = o.width ?? 0.2, life = o.life ?? 0.3, way = o.back ? -sweep : sweep, line = (kind: StrokeKind, t: Tone, r: number, width: number, last: number, power = 1) =>
      this.fx.arc(kind, t, x - F[0] * mid, y - F[1] * mid, z - F[2] * mid, yaw, r * 0.97, r * 1.03, way, last, { pitch, roll, width, draw: 0.22, hold: 0.4, delay: o.delay, power });
    if (long > 5) line(Stroke.Ink, 'soot', rad * 0.985, 1.3 * w, life * 1.06, 0.65);
    line(o.kind ?? this.b.stroke, tone, rad, w, life);
    if (long > 5) line(Stroke.Blade, tone, rad * 1.008, 0.16 * w, life * 0.9, 1.25);
  }
  /** One piece of the hero's own matter: what trails, wakes and gatherings are made of. */
  shed(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, delay = 0): void {
    const f = this.fx, { tone, spark, smoke } = this.b, life = 0.32 + rnd() * 0.22, spin = about(3);
    switch (this.b.boom) {
      case 'fire': case 'magma':
        f.puff(Puff.Flame, tone, x, y, z, vx, vy + 1.2, vz, life, 0.95 * s, 0.4 * s, { delay });
        if (rnd() < 0.35) f.puff(Puff.Cloud, smoke, x, y, z, vx * 0.4, 1, vz * 0.4, life + 0.2, 0.5 * s, 1.1 * s, { delay: delay + 0.1, near: 0 });
        break;
      case 'soul': f.puff(Puff.Flame, tone, x, y, z, vx, vy + 0.8, vz, life, 0.7 * s, 0.25 * s, { delay }); break;
      case 'ice':
        f.puff(Puff.Shard, tone, x, y, z, vx, vy, vz, life + 0.1, 0.42 * s, 0.2 * s, { delay, g: 5, spin });
        if (rnd() < 0.6) f.puff(Puff.Cloud, smoke, x, y, z, vx * 0.5, 0.2, vz * 0.5, life + 0.1, 0.5 * s, 1.1 * s, { delay, near: 0 });
        break;
      case 'water': case 'venom':
        f.puff(Puff.Drop, tone, x, y, z, vx, vy + 1.5, vz, life + 0.1, 0.42 * s, 0.14 * s, { delay, g: 11, stretch: 0.05 });
        if (rnd() < 0.4) f.puff(Puff.Bubble, tone, x, y, z, vx * 0.3, 0.8, vz * 0.3, life + 0.2, 0.25 * s, 0.4 * s, { delay });
        break;
      case 'light': case 'gold':
        f.puff(Puff.Streak, tone, x, y, z, vx, vy, vz, life, 0.22 * s, 0.06 * s, { delay, stretch: 0.09 });
        if (rnd() < 0.5) f.puff(Puff.Glint, spark, x, y, z, 0, 0.3, 0, life, 0.7 * s, 0.2 * s, { delay: delay + rnd() * 0.1 });
        break;
      case 'volt': case 'galaxy':
        f.puff(Puff.Streak, spark, x, y, z, vx, vy, vz, life, 0.18 * s, 0.05 * s, { delay, stretch: 0.08 });
        if (rnd() < 0.4) this.bolt(x, y, z, x + about(0.9) * s, y + about(0.8) * s, z + about(0.9) * s, 0.1 * s, this.b.volt ?? spark, { life: 0.14, delay });
        break;
      case 'smoke': case 'rubber': case 'nika': case 'mochi': case 'metal':
        f.puff(Puff.Cloud, smoke, x, y, z, vx * 0.6, vy * 0.6 + 0.5, vz * 0.6, life + 0.08, 0.5 * s, 0.95 * s, { delay, spin: about(1), near: 0 });
        break;
      case 'petal': f.puff(Puff.Petal, tone, x, y, z, vx, vy + 0.6, vz, life + 0.35, 0.34 * s, 0.26 * s, { delay, g: 1.5, spin, drag: 2.4 }); break;
      case 'leaf': f.puff(Puff.Leaf, tone, x, y, z, vx, vy + 0.6, vz, life + 0.35, 0.38 * s, 0.3 * s, { delay, g: 2.5, spin, drag: 2.4 }); break;
      case 'love': f.puff(Puff.Heart, tone, x, y, z, vx, vy + 0.7, vz, life + 0.2, 0.35 * s, 0.5 * s, { delay, drag: 2 }); break;
      case 'dark':
        f.puff(Puff.Cloud, tone, x, y, z, vx * 0.7, vy * 0.7 + 0.3, vz * 0.7, life + 0.1, 0.7 * s, 0.95 * s, { delay, spin: about(1.5), near: 0 });
        break;
      default:
        f.puff(Puff.Streak, spark, x, y, z, vx, vy, vz, life, 0.18 * s, 0.05 * s, { delay, stretch: 0.09 });
        if (rnd() < 0.3) f.puff(Puff.Curl, 'wind', x, y, z, vx * 0.2, 0.2, vz * 0.2, life, 0.7 * s, 1 * s, { delay, spin });
    }
  }
  /** What stays in the air behind something that flies from a to b in `T` seconds. */
  wake(ax: number, ay: number, az: number, bx: number, by: number, bz: number, T: number, s: number, n = 9): void {
    const l = max(0.01, hypot(bx - ax, bz - az)), ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let m = this.fx.n(n), i = 0; i < m; i++) {
      const u = (i + rnd() * 0.6) / m, a = rnd() * TAU, r = 0.55 * s * rnd();
      this.shed(ax + (bx - ax) * u + uz * cos(a) * r, ay + (by - ay) * u + sin(a) * r, az + (bz - az) * u - ux * cos(a) * r, -ux * 2 + about(1), about(0.6), -uz * 2 + about(1), s, u * T);
    }
  }
  /** Strength drawn together at a place during `T` seconds. */
  gather(p: Spot, s: number, T: number, n = 10): void {
    for (let i = this.fx.n(n); i-- > 0;) {
      const a = rnd() * TAU, e = about(0.9), d = (1.2 + rnd()) * s, v = (d / T) * 1.25, c = cos(e);
      this.fx.puff(Puff.Streak, this.b.tone, p.x + sin(a) * c * d, p.y + sin(e) * d, p.z + cos(a) * c * d, -sin(a) * c * v, -sin(e) * v, -cos(a) * c * v, T, 0.16 * s, 0.05 * s, { stretch: 0.05, drag: 0.4, delay: rnd() * T * 0.4 });
    }
    this.fx.puff(Puff.Halo, this.b.tone, p.x, p.y, p.z, 0, 0, 0, T * 1.5, 0.3 * s, 1.5 * s, { power: 0.7 });
  }
  /** The hero plants its feet: a ring on the floor and its own matter flaring up round it. */
  flare(s = 1): void {
    if (this.s.echo) return;
    const { fx: f, b } = this, k = this.k * s, y = max(this.floor(this.x, this.z), this.y);
    f.mark(Mark.Wave, b.tone, this.x, y, this.z, 0.5 * k, 1.9 * k, 0.34);
    f.shell(Shell.Skirt, Form.Crown, b.tone, this.x, y, this.z, 0.6 * k, 1.15 * k, 0.4 * k, 0.95 * k, 0.32, { top: 1.5, power: 0.85 });
    for (let i = f.n(6), a0 = rnd() * TAU; i-- > 0;) {
      const a = a0 + (i / 6) * TAU;
      this.shed(this.x + sin(a) * 0.75 * k, y + 0.2, this.z + cos(a) * 0.75 * k, sin(a) * 1.6, 1.8, cos(a) * 1.6, 0.7 * k, rnd() * 0.06);
    }
  }

  // ───── over the whole ground that is struck ─────
  /** Where that ground begins, how long it is, half its width there and at its end; a disc round (x, z) has an empty middle of the share `disc`. */
  get field(): { x: number; z: number; long: number; w0: number; w1: number; full: number; disc?: number } {
    const shape = this.s.zone?.shape, R = this.R ?? 2.6 * this.k, L = this.reach, tail = this.s.zone?.tail ?? 1.6;
    if (shape === 'circle' || shape === 'ring') return { x: this.tx, z: this.tz, long: R, w0: 0, w1: 0, full: 1, disc: shape === 'ring' ? 0.48 : 0 };
    const [x, z] = this.ahead(-L, 0, this.tx, this.tz);
    return shape === 'line' ? { x, z, long: L + tail, w0: 0.6 * R, w1: R, full: 0.22 } : { x, z, long: L + tail - 0.2, w0: this.s.zone?.mouth ?? 0.4, w1: R, full: 1 };
  }
  /**
   * The hero's element runs over all of it. `part`: how much of its breadth; `from`: how high above the ground it comes out, as a
   * jet; `reach`: seconds until its front has arrived; `dry`: seconds until its source dries up.
   */
  flood(life: number, o: { part?: number; tall?: number; power?: number; reach?: number; dry?: number; from?: number; at?: { x: number; z: number }; delay?: number; flows?: Flow[]; lift?: number; /** All of it in the one colour of the move. */ plain?: boolean } = {}): void {
    const { fx, b } = this, f = this.field, R = this.R ?? 2.6 * this.k, part = o.part ?? 1, high = min(1.35, max(0.7, 0.55 + 0.07 * R)) * (o.tall ?? 1), [mx, mz] = f.disc === undefined ? this.ahead(0.5 * f.long, 0, f.x, f.z) : [f.x, f.z];
    const { x, z } = o.at ?? f, y = max(this.floor(x, z), this.floor(mx, mz)) + (o.lift ?? 0), reach = min(0.9, (o.reach ?? 0.3) / life), dry = min(0.95, max(reach, (o.dry ?? 0.6 * life) / life));
    for (const [i, [kind, tall, sheets, speed, tone]] of (o.flows ?? FLOWS[b.boom]).entries()) {
      fx.flood(kind, (o.plain ? undefined : tone) ?? b.tone, x, y + 0.05 * i, z, this.yaw, f.disc === undefined ? f.long : f.long * part, f.w0 * part, f.w1 * part, life,
        { tall: tall * high, sheets, reach, dry, speed, full: f.full, disc: f.disc, from: o.from, power: o.power, delay: o.delay });
    }
  }
  /** A wall of the element that runs over it in `T` seconds, right to its border. */
  front(T: number, o: { tall?: number; tone?: Tone; shell?: ShellKind; delay?: number; power?: number } = {}): void {
    const { fx, b } = this, f = this.field, R = this.R ?? 2.6 * this.k, h = (1.2 + 0.24 * R) * (o.tall ?? 1), shell = o.shell ?? b.wall, tone = o.tone ?? b.tone, more = { delay: o.delay, power: o.power };
    if (f.disc !== undefined) {
      fx.shell(shell, Form.Crown, tone, f.x, this.floor(f.x, f.z), f.z, max(0.3, f.disc) * R, 0.86 * R, 0.45 * h, h, T + 0.2, { ...more, top: 1.18, hold: 0.45, rep: max(4, Math.round(0.9 * R)), twist: 0.6 });
      return;
    }
    // Crests as broad as the ground, one behind the other, that race to its end.
    for (let i = 0; i < 3; i++) this.crest(i ? (i === 2 ? b.spark : tone) : tone, 0.35 + 0.5 * i, T, (o.delay ?? 0) + 0.035 * i, o.power, 1 - 0.14 * i);
  }
  /** One stroke of the element across the whole breadth of the ground, running to its end. */
  private crest(tone: Tone, up: number, T: number, delay: number, power = 1, part = 1, kind: StrokeKind = this.b.stroke): void {
    const f = this.field, R = (this.R ?? 2.6 * this.k) * part, y = this.floor(f.x, f.z) + up;
    if (this.s.zone?.shape === 'line') {
      const r = 1.04 * R, way = f.long - r;
      this.fx.arc(kind, tone, f.x + this.dx * (0.8 - 0.4 * r), y, f.z + this.dz * (0.8 - 0.4 * r), this.yaw, 0.8 * r, r, (rnd() < 0.5 ? -1 : 1) * 2.8, T + 0.14, { width: 0.42, draw: 0.1, hold: 0.7, vx: (this.dx * (way + 0.4 * r)) / T, vz: (this.dz * (way + 0.4 * r)) / T, roll: about(0.05), delay, power });
    } else this.fx.arc(kind, tone, f.x, y, f.z, this.yaw, 0.22 * f.long, f.long * (0.9 + 0.1 * part), (rnd() < 0.5 ? -1 : 1) * 2.1 * atan2(f.w1, f.long), T + 0.22, { width: 0.24, draw: 0.14, hold: 0.55, roll: about(0.04), delay, power });
  }
  /** What a Q or an E tears up in the wide fan that it strikes: short, and thin enough to look through. */
  fan(): void {
    const flow = FLOWS[this.b.boom][0], L = this.fanReach || min(15, this.far), g = max(this.floor(this.x, this.z), this.ty);
    if (!flow) return;
    const [kind, tall, sheets, speed, tone] = flow, o = this.s.from ?? this;
    this.fx.flood(kind, tone ?? this.b.tone, o.x + this.dx * 0.6, g, o.z + this.dz * 0.6, this.yaw, max(1, 0.82 * L - 0.6), 0.7, 0.54 * L, 0.62, { tall: 0.5 * tall, sheets: min(3, sheets), reach: 0.36, dry: 0.4, speed: max(speed, 10), full: 1, power: 0.85 });
    this.fx.arc(Stroke.Wind, 'wind', o.x, g + 0.6, o.z, this.yaw, 0.25 * L, L, 1.45, 0.4, { width: 0.12, draw: 0.14, hold: 0.5 });
  }
  /** One stroke of a blade: the ink of its shadow, the blade itself, and a line of light along its edge. */
  blade(x: number, y: number, z: number, yaw: number, r0: number, r1: number, sweep: number, life: number, o: { tone?: Tone; kind?: StrokeKind; roll?: number; pitch?: number; width?: number; draw?: number; hold?: number; vx?: number; vz?: number; spin?: number; delay?: number; turn?: number } = {}): void {
    const { fx, b } = this, tone = o.tone ?? b.tone, w = o.width ?? 0.5, { delay = 0, kind = b.stroke } = o;
    fx.arc(Stroke.Ink, 'soot', x, y - 0.06, z, yaw, r0 * 0.97, r1 * 0.97, sweep, life * 1.08, { ...o, width: 1.2 * w, delay: delay + 0.015, power: 0.7 });
    fx.arc(kind, tone, x, y, z, yaw, r0, r1, sweep, life, { ...o, width: w, delay, traces: this.hasWave && (o.vx || o.vz) ? this.s.contact?.blades : undefined });
    fx.arc(Stroke.Blade, tone, x, y + 0.04, z, yaw, r0 * 1.012, r1 * 1.012, sweep * 0.96, life * 0.85, { ...o, width: 0.15 * w, delay, power: 1.25 });
  }
  /** Blades as wide as the ground they strike run over it in `T` seconds. */
  cleave(T: number, o: { n?: number; tone?: Tone; kind?: StrokeKind; delay?: number; y?: number } = {}): void {
    const f = this.field, R = this.R ?? 2.6 * this.k, y = this.floor(f.x, f.z) + (o.y ?? 1.1), n = o.n ?? 1, { tone, kind } = o;
    for (let i = 0; i < n; i++) {
      const delay = (o.delay ?? 0) + i * 0.09, dir = i & 1 ? -1 : 1, roll = dir * 0.1;
      if (f.disc !== undefined) this.blade(f.x, y + 0.5 * i, f.z, this.yaw + i * 2.4, 0.4 * R, 0.98 * R, dir * TAU * 0.96, T + 0.3, { tone, kind, delay, roll: about(0.06), width: 0.36, draw: 0.3, hold: 0.42, spin: dir * 3 });
      else if (this.s.zone?.shape === 'line') {
        const r = 1.04 * R, way = f.long - r;
        this.blade(f.x + this.dx * (0.8 - 0.4 * r), y, f.z + this.dz * (0.8 - 0.4 * r), this.yaw, 0.8 * r, r, dir * 2.75, T + 0.14, { tone, kind, delay, roll, width: 0.55, draw: 0.12, hold: 0.72, vx: (this.dx * (way + 0.4 * r)) / T, vz: (this.dz * (way + 0.4 * r)) / T });
      } else this.blade(f.x, y, f.z, this.yaw, 0.22 * f.long, f.long, dir * 2.1 * atan2(f.w1, f.long), T + 0.22, { tone, kind, delay, roll: 0.5 * roll, width: 0.3, draw: 0.16, hold: 0.55 });
    }
  }

  // ───── blows ─────
  /** A light blow: one of many. */
  pop(x: number, y: number, z: number, s: number, way = this.yaw): void {
    const f = this.fx, { tone, spark } = this.b;
    f.puff(Puff.Burst, spark, x, y, z, 0, 0, 0, 0.15, 0.7 * s, 1.7 * s, { near: 0.5 });
    this.sparks(3, x, y, z, 8 * s, { way, spread: 1.1, s: 0.8 * s, life: 0.24 });
    for (let i = f.n(2); i-- > 0;) this.shed(x, y, z, sin(way) * 3 + about(2), 1 + rnd() * 1.5, cos(way) * 3 + about(2), 0.75 * s);
    if (rnd() < 0.4) f.puff(Puff.Halo, tone, x, y, z, 0, 0, 0, 0.18, 1 * s, 1.8 * s, { power: 0.5 });
  }

  /** A blow landing on a body: the light burst, and the trace of whoever struck. */
  blow(x: number, y: number, z: number, s: number, heavy: boolean, haki: boolean): void {
    const { boom, tone, spark } = this.b;
    this.pop(x, y, z, s);
    if (boom === 'cut' || boom === 'claw' || boom === 'thread' || boom === 'haki') this.gash(x, y, z, about(0.9), (heavy ? 3.6 : 2.6) * s, tone, { width: 0.32, life: 0.24, back: rnd() < 0.5 });
    else this.hoop(x, y, z, (heavy ? 1.2 : 0.85) * s, heavy ? tone : 'wind', 0.22);
    if (heavy) {
      this.fx.puff(Puff.Halo, tone, x, y, z, 0, 0, 0, 0.22, 1.5 * s, 2.6 * s, { power: 0.55, near: 0.1 });
      // The contact is instantaneous. The recoil follows it, then the fragments catch up.
      // Use the existing instanced pools and the victim's position, never a screen-wide flash.
      const blade = boom === 'cut' || boom === 'claw' || this.s.id === 'roger_king';
      const delay = blade ? 0.034 : 0.058;
      this.hoop(x, y, z, 1.34 * s, tone, 0.24, { kind: this.b.stroke, delay, grow: 1.38, width: 0.16, v: 4.5 });
      if (blade) {
        for (const side of [-1, 1]) {
          this.sparks(3, x, y, z, 14 * s, { way: this.yaw + side * 1.08, spread: 0.32, up: 0.4, s, tone: spark, delay });
        }
      } else {
        this.sparks(6, x, y, z, 11 * s, { way: this.yaw, spread: 1.2, s, tone: spark, delay });
        if (y - this.floor(x, z) < 2.5 && (boom === 'rubber' || boom === 'haki' || boom === 'quake')) {
          this.rocks(3, x, z, 4.6, 0.54 * s, this.b.solid, delay);
        }
      }
    }
    if (haki) this.crawl(heavy ? 4 : 2, x, y, z, 1.7 * s, 'haki', 0.17 * s);
  }

  /** A full blow, breaking the way the hero's element does. `s` = 1 fills about three metres. */
  boom(x: number, y: number, z: number, s: number, kind: Boom = this.b.boom): void {
    if (this.s.contact && this.age + 1e-6 >= this.firstArrival) this.s.contact.pending = false;
    const band = this.s.zone?.shape === 'ring' ? this.R! : 0;
    if (band && hypot(x - this.tx, z - this.tz) < 0.4 * band) {
      // Whoever stands in the middle of a ring is safe: the blow breaks out all along the band instead.
      for (let i = 0, a0 = this.yaw + 0.3; i < 5; i++) { const a = a0 + (i / 5) * TAU, px = this.tx + sin(a) * 0.72 * band, pz = this.tz + cos(a) * 0.72 * band; this.boom(px, y - this.ty + this.floor(px, pz), pz, 0.62 * s, kind); }
      return;
    }
    const f = this.fx, b = this.b, { tone, spark, smoke } = b, g = this.floor(x, z), low = max(g + 0.1, y - 0.6 * s), way = this.yaw;
    const onFloor = y - g < 3 * s;
    // A great blaze opens in the middle: smaller flames further out, so whoever is struck can still be seen.
    const great = min(1, max(0, (s - 1.3) / 1.1)), q = s * (1 - 0.34 * great), r = s * (1 + 0.5 * great);
    const out = (n: number, v: number, run: (sx: number, cz: number, w: number, i: number) => void) => {
      const m = f.n(n), a0 = rnd() * TAU;
      for (let i = 0; i < m; i++) { const a = a0 + (i / m) * TAU + about(0.25); run(sin(a), cos(a), v * (0.7 + rnd() * 0.6), i); }
    };
    this.star(x, y, z, s);
    switch (kind) {
      case 'fire': case 'magma': case 'metal': {
        const lava = kind === 'magma', ball: Tone = tone === 'fire' || tone === 'magma' || kind === 'metal' ? 'blast' : tone;
        if (onFloor) {
          f.mark(lava ? Mark.Lava : b.mark, tone, x, g, z, 1 * s, 1.65 * s, lava ? 2.1 : 1.5);
          f.mark(Mark.Glow, tone, x, g, z, 1.6 * s, 2.8 * s, 0.5, { power: 0.8 });
          this.ring(x, z, s, spark);
          if (kind !== 'metal') f.shell(Shell.Flame, Form.Crown, tone, x, g, z, 0.75 * s, 1.4 * s, 0.8 * s, 1.7 * s, 0.6, { top: 1.55, hold: 0.35, rep: 4 });
        }
        out(6, 2.4, (sx, cz, v, i) => {
          const [px, pz] = this.behind(x + sx * 0.55 * r, z + cz * 0.55 * r, 0.35 * r);
          f.puff(Puff.Blast, ball, px, y + about(0.35) * s, pz, sx * v * s, 1.2 * s + rnd() * s, cz * v * s, 0.5 + rnd() * 0.25, 0.85 * q, 1.75 * q, { delay: i * 0.018, spin: about(0.7), drag: 2.5, near: 0 });
        });
        if (kind !== 'metal') out(11 + 5 * great, 3.2, (sx, cz, v) => f.puff(Puff.Flame, tone, x + sx * 0.7 * r, low + rnd() * 0.5 * q, z + cz * 0.7 * r, sx * v * s, 1.4 + rnd() * 2.4 * q, cz * v * s, 0.42 + rnd() * 0.3, 1.15 * q, 0.45 * q, { drag: 2, delay: rnd() * 0.08 }));
        this.sparks(lava ? 8 : 12, x, y, z, 10 * s, { s, g: 9 });
        if (lava) {
          out(9, 4.2, (sx, cz, v) => f.puff(Puff.Drop, 'magma', x + sx * 0.4 * s, y, z + cz * 0.4 * s, sx * v * s, 4 + rnd() * 4 * s, cz * v * s, 0.6 + rnd() * 0.3, 0.5 * s, 0.22 * s, { g: 15, stretch: 0.05 }));
          this.rocks(6, x, z, 5.5, s);
        } else if (kind === 'metal') this.rocks(6, x, z, 5, 0.8 * s, [Stuff.Metal, 'steel']);
        else out(8, 1.2, (sx, cz, v) => f.puff(Puff.Drop, spark, x + sx * s, low + rnd() * s, z + cz * s, sx * v, 1.5 + rnd() * 1.5, cz * v, 0.9 + rnd() * 0.5, 0.13 * s, 0.05 * s, { g: -1.4, stretch: 0.02, delay: 0.1 + rnd() * 0.2 }));
        this.smoke(4, x, low, z, 0.9 * s, smoke, { delay: 0.2, up: 2.2, out: 0.8 });
        break;
      }
      case 'ice':
        if (onFloor) {
          f.mark(Mark.Ice, tone, x, g, z, 1.2 * s, 2.2 * s, 1.9);
          out(8 + 4 * great, 1, (sx, cz, v, i) => this.spike(Stuff.Ice, tone, x + sx * 0.75 * r, z + cz * 0.75 * r, atan2(sx, cz), 0.5 + rnd() * 0.3, (1 + rnd() * 0.9) * s, 0.5 * s, 0.95 + rnd() * 0.3, i * 0.012));
        }
        out(12, 5, (sx, cz, v) => f.puff(Puff.Shard, tone, x, y, z, sx * v * s, 2 + rnd() * 3.5, cz * v * s, 0.5 + rnd() * 0.35, 0.5 * s, 0.22 * s, { g: 10, spin: about(6) }));
        this.smoke(5, x, low, z, 0.75 * s, smoke, { up: 0.4, out: 2.4, life: 0.75 });
        this.ring(x, z, s, 'frost');
        break;
      case 'water':
        if (onFloor) {
          f.mark(Mark.Pool, tone, x, g, z, 1 * s, 2.3 * s, 1.1);
          f.shell(Shell.Water, Form.Crown, tone, x, g, z, 0.6 * r, 1.35 * r, 1 * q, 2.1 * q, 0.6, { top: 1.7, hold: 0.45, rep: 4 });
        } else f.shell(Shell.Water, Form.Ball, tone, x, y - s, z, 0.5 * s, 1.2 * s, 1 * s, 2.4 * s, 0.4, { rep: 4 });
        out(15, 3.4, (sx, cz, v) => f.puff(Puff.Drop, tone, x + sx * 0.7 * r, low, z + cz * 0.7 * r, sx * v * s, 4 + rnd() * 4.5, cz * v * s, 0.65 + rnd() * 0.3, 0.42 * s, 0.14 * s, { g: 15, stretch: 0.055 }));
        out(4, 1.4, (sx, cz, v) => f.puff(Puff.Bubble, tone, x + sx * s, low + rnd() * s, z + cz * s, sx * v, 1.2, cz * v, 0.7 + rnd() * 0.4, 0.3 * s, 0.5 * s, { delay: 0.1 }));
        this.smoke(4, x, low, z, 0.7 * s, 'steam', { up: 1, out: 2, life: 0.6 });
        break;
      case 'venom':
        if (onFloor) {
          f.mark(Mark.Pool, tone, x, g, z, 1 * s, 2 * s, 1.9, { hold: 0.7 });
          f.shell(Shell.Water, Form.Crown, tone, x, g, z, 0.6 * r, 1.2 * r, 0.8 * q, 1.6 * q, 0.6, { top: 1.6, hold: 0.4, rep: 4 });
        }
        out(11, 3, (sx, cz, v) => f.puff(Puff.Drop, tone, x + sx * 0.6 * great * r, low + 0.3, z + cz * 0.6 * great * r, sx * v * s, 3 + rnd() * 4, cz * v * s, 0.6 + rnd() * 0.3, 0.5 * s, 0.2 * s, { g: 13, stretch: 0.05 }));
        out(6, 1.2, (sx, cz, v) => f.puff(Puff.Bubble, tone, x + sx * s, g + 0.2, z + cz * s, 0, 0.9 + rnd(), 0, 0.8 + rnd() * 0.6, 0.18 * s, 0.5 * s, { delay: 0.15 + rnd() * 0.4 }));
        this.smoke(5, x, low, z, 0.85 * s, smoke, { up: 1.4, out: 1.2, life: 0.95 });
        f.puff(Puff.Skull, tone, x, y + 1.5 * s, z, 0, 1.4, 0, 0.8, 0.7 * s, 1.5 * s, { delay: 0.12, drag: 1, near: 0.4 });
        break;
      case 'light':
        if (onFloor) {
          f.mark(Mark.Glow, tone, x, g, z, 1.4 * s, 2.6 * s, 0.55);
          f.mark(Mark.Rays, tone, x, g, z, 1 * s, 2.7 * s, 0.36);
          this.ring(x, z, s);
        }
        f.shell(Shell.Orb, Form.Ball, tone, ...this.lift(x, y, z, 0.3 * s), 0.35 * s, 0.95 * s, 0, 0, 0.26);
        out(9, 1, (sx, cz) => { const r = (1.8 + rnd() * 1.3) * s; f.line(Line.Ray, tone, x + sx * 0.4 * s, y, z + cz * 0.4 * s, x + sx * r, y + (0.2 + rnd() * 1.1) * s, z + cz * r, 0.14 * s, 0.24 + rnd() * 0.1, { tip: 0.05, reach: 0.25 }); });
        out(9, 1.2, (sx, cz, v) => f.puff(Puff.Glint, spark, x + sx * rnd() * 1.9 * s, y + about(0.9) * s, z + cz * rnd() * 1.9 * s, 0, 0.5, 0, 0.35 + rnd() * 0.35, 0.9 * s, 0.2 * s, { delay: rnd() * 0.25 }));
        this.sparks(12, x, y, z, 12 * s, { s, g: 2 });
        break;
      case 'volt':
        if (onFloor) {
          f.mark(Mark.Burn, 'soot', x, g, z, 0.8 * s, 1.35 * s, 1.1);
          f.mark(Mark.Glow, b.volt ?? tone, x, g, z, 1.4 * s, 2.6 * s, 0.4);
        }
        f.shell(Shell.Volt, Form.Dome, b.volt ?? tone, x, low, z, 0.6 * s, 1.6 * s, 0.7 * s, 1.9 * s, 0.34, { rep: 4 });
        f.shell(Shell.Skirt, Form.Crown, b.volt ?? tone, x, g, z, 0.7 * s, 1.7 * s, 0.6 * s, 1.3 * s, 0.36, { top: 1.6 });
        this.crawl(8, x, y, z, 2.5 * s, b.volt ?? tone, 0.27 * s);
        this.crawl(5, x, y, z, 1.9 * s, spark, 0.2 * s, 0.14);
        this.ring(x, z, s, b.volt ?? tone);
        this.sparks(16, x, y, z, 11 * s, { s, g: 10 });
        this.smoke(3, x, low, z, 0.7 * s, smoke, { delay: 0.12, up: 1.6, out: 0.8 });
        break;
      case 'smoke':
        this.dust(x, z, s, smoke);
        // It rolls away along the floor: standing there it would only hide who has been struck.
        this.smoke(7, x, low, z, 0.8 * s, smoke, { up: 0.4, out: 3, life: 0.62, big: 1.7 });
        out(5, 2, (sx, cz, v) => f.puff(Puff.Curl, 'steel', x + sx * 0.8 * s, y, z + cz * 0.8 * s, sx * v, 0.6, cz * v, 0.4, 0.8 * s, 1.5 * s, { spin: about(5) }));
        break;
      case 'cut': case 'claw': {
        const lean = 0.5 + about(0.2);
        this.gash(x, y, z, lean, 4.4 * s, tone, { life: 0.3, width: kind === 'claw' ? 0.42 : 0.26 });
        this.gash(x, y, z, PI - lean, 4.4 * s, tone, { life: 0.32, delay: 0.05, back: true, width: kind === 'claw' ? 0.42 : 0.26 });
        if (kind === 'cut') this.gash(x, y, z, about(0.15), 3.4 * s, spark, { life: 0.26, delay: 0.1, width: 0.16, kind: Stroke.Blade });
        if (onFloor) {
          f.mark(Mark.Scar, tone, x, g, z, 1.4 * s, 2.3 * s, 1.1, { rot: this.lie + 0.35, wide: 0.24 });
          f.mark(Mark.Scar, tone, x, g, z, 1.3 * s, 2.1 * s, 1.1, { rot: this.lie - 0.4, wide: 0.22, delay: 0.05 });
        }
        this.sparks(13, x, y, z, 12 * s, { s, way, spread: 1.4 });
        this.dust(x, z, 0.8 * s);
        if (b.volt) this.crawl(4, x, y, z, 1.9 * s, b.volt, 0.16 * s);
        break;
      }
      case 'quake':
        f.puff(Puff.Crack, tone, x, y + 0.3 * s, z, 0, 0, 0, 0.85, 3.2 * s, 4 * s, { near: 0.8 });
        if (onFloor) {
          f.mark(Mark.Rift, tone, x, g, z, 1.6 * s, 2.6 * s, 1.6);
          f.shell(Shell.Skirt, Form.Crown, 'dust', x, g, z, 0.8 * s, 2 * s, 0.6 * s, 1.5 * s, 0.45, { top: 1.7 });
        }
        this.ring(x, z, 1.1 * s);
        this.ring(x, z, 1.4 * s, 'wind', 0.09);
        out(9, 5, (sx, cz, v) => f.puff(Puff.Shard, tone, x + sx * 0.5 * s, y + about(0.8) * s, z + cz * 0.5 * s, sx * v * s, 1 + rnd() * 3, cz * v * s, 0.5 + rnd() * 0.3, 0.55 * s, 0.25 * s, { g: 7, spin: about(5) }));
        this.rocks(8, x, z, 6, s);
        this.dust(x, z, 1.1 * s, 'dust', 0.06);
        break;
      case 'dark':
        if (onFloor) f.mark(Mark.Void, tone, x, g, z, 1.4 * s, 2.3 * s, 1.1, { spin: 4 });
        f.shell(Shell.Orb, Form.Ball, tone, ...this.lift(x, y + 0.9 * s, z, 0.7 * s), 0.25 * s, 0.75 * s, 0, 0, 0.46, { hold: 0.35 });
        out(8, 2.6, (sx, cz, v) => { const [px, pz] = this.behind(x + sx * 0.7 * r, z + cz * 0.7 * r, 0.3 * r); f.puff(Puff.Cloud, tone, px, y + about(0.5) * s, pz, sx * v * s, 0.8 + rnd(), cz * v * s, 0.6 + rnd() * 0.3, 0.7 * q, 1.6 * q, { drag: 2.4, spin: about(1.6), near: 0 }); });
        this.crawl(6, x, y, z, 2.2 * s, b.volt ?? 'blackvolt', 0.2 * s);
        this.sparks(10, x, y, z, 9 * s, { s, tone: 'gravity' });
        this.rocks(5, x, z, 5, 0.9 * s);
        break;
      case 'petal': case 'leaf':
        f.shell(Shell.Gale, Form.Funnel, tone, x, g, z, 0.8 * s, 1.3 * s, 1.2 * s, 2.2 * s, 0.55, { twist: 2, top: 1.3, power: 0.8 });
        out(18, 3.4, (sx, cz, v) => f.puff(kind === 'leaf' ? Puff.Leaf : Puff.Petal, tone, x + sx * 0.4 * s, y + about(0.6) * s, z + cz * 0.4 * s, sx * v * s, 1.5 + rnd() * 3, cz * v * s, 0.9 + rnd() * 0.6, 0.62 * s, 0.46 * s, { g: 2.6, drag: 2.2, spin: about(5) }));
        if (onFloor) this.dust(x, z, 0.9 * s, smoke);
        this.ring(x, z, s);
        this.sparks(6, x, y, z, 8 * s, { s });
        break;
      case 'love':
        if (onFloor) f.mark(Mark.Glow, tone, x, g, z, 1.2 * s, 2.4 * s, 0.6);
        this.ring(x, z, s);
        f.puff(Puff.Heart, tone, ...this.lift(x, y + 0.7 * s, z, 0.9 * s), 0, 0.8, 0, 0.42, 1 * s, 2.7 * s, { near: 0 });
        out(9, 3, (sx, cz, v) => f.puff(Puff.Heart, tone, x + sx * 0.4 * s, y, z + cz * 0.4 * s, sx * v * s, 1.4 + rnd() * 2, cz * v * s, 0.65 + rnd() * 0.4, 0.4 * s, 0.7 * s, { drag: 2.4 }));
        this.rocks(6, x, z, 4.5, 0.8 * s);
        this.smoke(4, x, low, z, 0.75 * s, smoke, { up: 0.8, out: 1.6 });
        break;
      case 'rubber': case 'nika':
        if (onFloor) f.mark(Mark.Rays, kind === 'nika' ? 'soul' : spark, x, g, z, 1.2 * s, 2.9 * s, 0.32);
        this.hoop(x, y, z, 1.5 * s, 'wind', 0.32);
        this.hoop(x - this.dx * 0.5 * s, y, z - this.dz * 0.5 * s, 1.05 * s, tone, 0.26, { kind: b.stroke === Stroke.Flame ? Stroke.Flame : Stroke.Ink });
        this.ring(x, z, s);
        this.dust(x, z, s, kind === 'nika' ? 'nika' : 'dust');
        this.smoke(kind === 'nika' ? 7 : 4, x, low, z, 0.8 * s, smoke, { up: 1.2, out: 1.9, life: 0.65 });
        this.sparks(10, x, y, z, 10 * s, { s, way, spread: 1.5 });
        if (kind === 'nika') out(5, 3, (sx, cz, v) => f.puff(Puff.Glint, 'sun', x + sx * s, y + rnd() * s, z + cz * s, sx * v, 1.6, cz * v, 0.5, 0.9 * s, 0.4 * s, { delay: rnd() * 0.12, spin: about(4) }));
        else if (s > 1.15) this.rocks(6, x, z, 5, 0.9 * s);
        if (b.volt) this.crawl(4, x, y, z, 2 * s, b.volt, 0.17 * s);
        break;
      case 'gold':
        if (onFloor) {
          f.mark(Mark.Rays, tone, x, g, z, 1.3 * s, 2.8 * s, 0.4);
          f.shell(Shell.Skirt, Form.Crown, tone, x, g, z, 0.8 * s, 1.9 * s, 0.7 * s, 1.5 * s, 0.42, { top: 1.7 });
          f.mark(Mark.Rift, tone, x, g, z, 1.2 * s, 1.9 * s, 1.3);
        }
        this.ring(x, z, s);
        this.ring(x, z, 1.35 * s, spark, 0.08);
        this.hoop(x, y, z, 1.6 * s, tone, 0.36, { kind: Stroke.Blade });
        this.sparks(14, x, y, z, 11 * s, { s, g: 4 });
        out(6, 1, (sx, cz) => f.puff(Puff.Glint, spark, x + sx * rnd() * 1.8 * s, y + about(s), z + cz * rnd() * 1.8 * s, 0, 0.6, 0, 0.5, 0.9 * s, 0.2 * s, { delay: rnd() * 0.25 }));
        this.rocks(6, x, z, 5.5, 0.9 * s);
        this.dust(x, z, s);
        break;
      case 'mochi':
        if (onFloor) f.mark(Mark.Pool, tone, x, g, z, 0.9 * s, 1.8 * s, 1.2, { hold: 0.7 });
        this.hoop(x, y, z, 1.4 * s, 'wind', 0.3);
        out(10, 3.6, (sx, cz, v) => f.puff(Puff.Drop, tone, x, y, z, sx * v * s, 2.5 + rnd() * 4, cz * v * s, 0.6 + rnd() * 0.3, 0.6 * s, 0.3 * s, { g: 14, stretch: 0.035 }));
        out(4, 3, (sx, cz, v) => f.chunk(Stuff.Candy, tone, x, y, z, sx * v * s, 3 + rnd() * 3, cz * v * s, 0.42 * s, 0.7));
        this.smoke(5, x, low, z, 0.8 * s, smoke, { up: 0.8, out: 2, life: 0.6 });
        this.ring(x, z, s, spark);
        if (b.volt) { this.crawl(4, x, y, z, 2 * s, b.volt, 0.18 * s); this.rocks(4, x, z, 5, 0.8 * s); }
        break;
      case 'gravity':
        if (onFloor) {
          f.mark(Mark.Pull, tone, x, g, z, 2.4 * s, 1.5 * s, 0.9, { spin: 5 });
          f.mark(Mark.Rift, tone, x, g, z, 1.5 * s, 2 * s, 1.5);
        }
        f.shell(Shell.Skirt, Form.Column, tone, x, g, z, 1.5 * s, 1.7 * s, 3.4 * s, 2.2 * s, 0.4, { top: 1.02, rep: 5, power: 0.9 });
        out(9, 1, (sx, cz) => { const r = (0.4 + rnd() * 1.2) * s; f.puff(Puff.Streak, spark, x + sx * r, g + (3 + rnd()) * s, z + cz * r, 0, -13 * s, 0, 0.26, 0.2 * s, 0.08 * s, { stretch: 0.09, drag: 0.1, delay: rnd() * 0.12 }); });
        out(8, 1, (sx, cz) => { const r = (0.5 + rnd() * 1.3) * s; f.chunk(b.solid?.[0] ?? Stuff.Rock, 'stone', x + sx * r, g + 0.1, z + cz * r, sx * 0.6, 3 + rnd() * 2, cz * 0.6, (0.2 + rnd() * 0.3) * s, 0.9, { g: 7, delay: 0.05 }); });
        this.ring(x, z, s);
        this.dust(x, z, s);
        break;
      case 'thread': {
        if (onFloor) f.mark(Mark.Web, tone, x, g, z, 1.6 * s, 2.3 * s, 1);
        out(9, 1, (sx, cz, v, i) => f.line(Line.Thread, i % 3 ? tone : spark, x + sx * 2.1 * s, g + 0.05, z + cz * 2.1 * s, x - sx * 0.7 * s, y + (1 + rnd()) * s, z - cz * 0.7 * s, 0.05 * s, 0.5 + rnd() * 0.2, { reach: 0.14, hold: 0.55 }));
        for (let i = 0; i < 2; i++) this.gash(x, y, z, i ? PI - 0.6 : 0.6, 3.8 * s, tone, { kind: Stroke.Claw, life: 0.3, delay: i * 0.05, back: !!i, width: 0.42 });
        this.sparks(12, x, y, z, 9 * s, { s });
        this.dust(x, z, 0.8 * s);
        break;
      }
      case 'soul':
        if (onFloor) f.mark(Mark.Ice, tone, x, g, z, 0.9 * s, 1.7 * s, 1.4);
        out(8, 2, (sx, cz, v) => f.puff(Puff.Flame, tone, x + sx * 0.6 * s, low, z + cz * 0.6 * s, sx * v * s, 1.5 + rnd() * 2, cz * v * s, 0.5 + rnd() * 0.3, 0.85 * s, 0.3 * s));
        out(5, 2.2, (sx, cz, v) => f.puff(Puff.Note, spark, x + sx * 0.5 * s, y, z + cz * 0.5 * s, sx * v, 1.4 + rnd(), cz * v, 0.85 + rnd() * 0.3, 0.6 * s, 0.75 * s, { drag: 2 }));
        out(8, 4, (sx, cz, v) => f.puff(Puff.Shard, 'ice', x, y, z, sx * v * s, 1.5 + rnd() * 3, cz * v * s, 0.45, 0.4 * s, 0.18 * s, { g: 9, spin: about(5) }));
        this.smoke(3, x, low, z, 0.7 * s, smoke, { up: 0.5, out: 1.8 });
        this.ring(x, z, s);
        break;
      case 'galaxy':
        if (onFloor) {
          f.mark(Mark.Rift, tone, x, g, z, 1.6 * s, 2.7 * s, 1.7);
          f.mark(Mark.Rays, tone, x, g, z, 1.3 * s, 2.9 * s, 0.4);
          f.shell(Shell.Skirt, Form.Crown, tone, x, g, z, 0.9 * s, 2.1 * s, 0.8 * s, 1.8 * s, 0.45, { top: 1.7 });
        }
        f.shell(Shell.Orb, Form.Ball, tone, ...this.lift(x, y, z, 0.4 * s), 0.4 * s, 1.2 * s, 0, 0, 0.32, { hold: 0.25 });
        this.ring(x, z, 1.2 * s);
        out(12, 3, (sx, cz, v) => f.puff(Puff.Glint, spark, x + sx * 0.6 * s, y + about(0.8) * s, z + cz * 0.6 * s, sx * v * s, 1 + rnd() * 2, cz * v * s, 0.55 + rnd() * 0.5, 0.75 * s, 0.25 * s, { drag: 2.4, spin: about(3) }));
        this.crawl(5, x, y, z, 2.3 * s, 'haki', 0.2 * s);
        this.rocks(9, x, z, 6.5, s);
        this.dust(x, z, 1.1 * s);
        break;
      case 'haki':
        if (onFloor) {
          f.mark(Mark.Rift, tone, x, g, z, 1.4 * s, 2.3 * s, 1.5);
          f.shell(Shell.Skirt, Form.Crown, tone, x, g, z, 0.8 * s, 1.9 * s, 0.7 * s, 1.6 * s, 0.42, { top: 1.7 });
        }
        this.ring(x, z, s);
        for (let i = 0; i < 2; i++) this.gash(x, y, z, i ? PI - 0.55 : 0.6, 4.6 * s, tone, { life: 0.32, delay: i * 0.05, back: !!i, width: 0.3 });
        this.crawl(7, x, y, z, 2.5 * s, 'haki', 0.24 * s);
        this.crawl(4, x, y, z, 1.9 * s, 'haki', 0.18 * s, 0.16);
        this.sparks(12, x, y, z, 11 * s, { s });
        this.rocks(6, x, z, 5.5, 0.9 * s);
        this.dust(x, z, 0.9 * s);
        break;
      case 'rainbow':
        out(14, 3, (sx, cz, v, i) => f.puff(i & 1 ? Puff.Petal : Puff.Glint, (['pop', 'leaf', 'volt', 'love', 'light'] as Tone[])[i % 5], x, y, z, sx * v * s, 2 + rnd() * 2, cz * v * s, 0.8, 0.5 * s, 0.3 * s, { g: 3, drag: 2 }));
        this.ring(x, z, s);
        break;
    }
  }
  private lift(x: number, y: number, z: number, d: number): [number, number, number] { const [px, pz] = this.behind(x, z, d); return [px, y, pz]; }
}
