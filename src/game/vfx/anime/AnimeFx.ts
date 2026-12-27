import * as THREE from 'three';
import { arcSpec, type StrokeKind } from './arcs';
import { boltSpec, type LineKind } from './bolts';
import { FxField, fxUniforms, watch, type Seen } from './field';
import { floodSpec, type FloodKind } from './floods';
import { groundSpec, type MarkKind } from './ground';
import { jetSpec, type JetKind } from './jets';
import { Puff, puffSpec, type PuffKind } from './puffs';
import { rampRow, type Ramp, type RampName } from './ramps';
import { Form, Shell, shellSpec, type FormKind, type ShellKind } from './shells';
import { lumpSpec, Move, needleSpec, type MoveKind, type StuffKind } from './solids';
import { Streams, type Stream } from './streams';
import { Matter, Spirits, type MatterKind, type SpiritName } from './spirits';

type Tone = RampName | Ramp;
const rnd = Math.random;
/** A body that somebody steers: said each frame where it is, until it is let go. */
export interface Rider {
  /** `elevation`: how steeply a jet or a flood climbs; of a body, how far it leans over. */
  to(x: number, y: number, z: number, yaw: number, pitch?: number, elevation?: number, length?: number): void;
  /** How large it is from now on. */
  size(s: number): void;
  /** Lets it go. Gone `fade` seconds later, or the slower the longer it has been there. */
  end(fade?: number): void;
}
/** Where a led thing keeps its numbers. */
interface Slots { goal: number; life: number; elevation?: number; r0: number; r1: number; from: number; hold: number; yaw?: number; pitch?: number }
const BODY: Slots = { goal: 4, life: 7, yaw: 8, pitch: 9, elevation: 10, r0: 12, r1: 13, from: 0.6, hold: 18 }, BALL: Slots = { goal: 0, life: 6, r0: 8, r1: 9, from: 1, hold: 18 };
const WALL: Slots = { ...BALL, yaw: 4, pitch: 5 }, FLOOR: Slots = { goal: 0, life: 6, r0: 4, r1: 5, from: 1, hold: 13 }, RIVER: Slots = { goal: 0, life: 8, yaw: 4, r0: 6, r1: 7, from: 0.62, hold: 10, elevation: 19 };
const JET: Slots = { ...RIVER, elevation: 14 };

/**
 * The drawing kit of all hero moves: puffs, strokes, round walls, marks on the floor, real bodies and lines.
 * Each kind is one draw call however many there are; whatever is written once moves by itself on the graphics card.
 * All places are in the world, all lengths in metres, all angles in radians; yaw 0 looks along +z.
 */
export class AnimeFx {
  readonly group = new THREE.Group();
  /** Fewer puffs, for weak machines. */
  low = false;
  /** How far the near side of a wall opens toward the camera. */
  clear = 0.8;
  /**
   * The ground a blow can strike: `fan` metres round (x, z), and `r` metres along (dx, dz), `wide` to each side. While it is set
   * nothing is drawn further out, so whoever is not hit does not see a blade or a flame go over them either.
   */
  within: { x: number; z: number; r: number; fan: number; wide: number; dx: number; dz: number } | null = null;
  /** Where the camera is: big clouds are put behind whoever stands in them. */
  readonly eye = new THREE.Vector3(0, 30, 30);
  /** The fighters nobody may lose sight of: in front of them everything drawn thins out. */
  seen: readonly Seen[] = [];
  private readonly uniforms = fxUniforms();
  private readonly back: FxField;
  private readonly front: FxField;
  private readonly arcs: FxField;
  private readonly shells: FxField;
  private readonly marks: FxField;
  private readonly needles: FxField;
  private readonly lumps: FxField;
  private readonly bolts: FxField;
  private readonly floods: FxField;
  private readonly jets: FxField;
  private readonly fields: FxField[];
  private readonly spirits: Spirits;
  private readonly streams: Streams;
  private now = 0;
  private gen = 0;

  constructor() {
    this.group.name = 'AnimeFx';
    this.group.matrixAutoUpdate = false;
    const add = (spec: ConstructorParameters<typeof FxField>[0]) => {
      const f = new FxField(spec, this.uniforms, spec.veil ? (renderer, camera) => watch(this.uniforms, this.seen, renderer, camera) : undefined);
      this.group.add(f.mesh);
      return f;
    };
    this.marks = add(groundSpec(256));
    this.needles = add(needleSpec(160));
    this.lumps = add(lumpSpec(160));
    this.floods = add(floodSpec(28));
    this.jets = add(jetSpec(16));
    this.back = add(puffSpec('Anime smoke', 512, 6));
    this.shells = add(shellSpec(96));
    this.arcs = add(arcSpec(320));
    this.front = add(puffSpec('Anime puffs', 1024, 9));
    this.bolts = add(boltSpec(128));
    this.spirits = new Spirits(this.group, this.uniforms, (renderer, camera) => watch(this.uniforms, this.seen, renderer, camera));
    this.streams = new Streams(this.uniforms);
    this.group.add(this.streams.mesh);
    this.fields = [this.marks, this.needles, this.lumps, this.back, this.shells, this.arcs, this.front, this.bolts, this.floods, this.jets];
  }

  get time(): number { return this.now; }
  /** The spirits' bodies have been loaded. */
  get ready(): Promise<void> { return this.spirits.ready; }

  /** The nearest place within the ground that may be struck. */
  private inside(x: number, z: number, pad = 0): [number, number] {
    const w = this.within;
    if (!w) return [x, z];
    const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz), far = Math.max(0.5, w.fan - pad);
    if (d <= far) return [x, z];
    // Out of the fan there is only the lane straight ahead.
    const f = Math.min(dx * w.dx + dz * w.dz, Math.max(0.5, w.r - pad)), side = dx * w.dz - dz * w.dx;
    if (f > 0.8 * far && Math.abs(side) < 2.2 * w.wide) { const s = Math.max(-w.wide, Math.min(w.wide, side)); return [w.x + w.dx * f + w.dz * s, w.z + w.dz * f - w.dx * s]; }
    return [w.x + (dx * far) / d, w.z + (dz * far) / d];
  }
  /** What is left of a radius round (x, z). */
  private fit(x: number, z: number, r: number, least = 0.8): number {
    const w = this.within;
    if (!w) return r;
    const dx = x - w.x, dz = z - w.z, f = dx * w.dx + dz * w.dz, ahead = f > 0 ? Math.min(w.r - f, 1.3 * w.wide - Math.abs(dx * w.dz - dz * w.dx)) : 0;
    return Math.min(r, Math.max(least, w.fan - Math.hypot(dx, dz), ahead));
  }
  /** How many of `long` metres along (ux, uz) stay within it. */
  private run(x: number, z: number, ux: number, uz: number, long: number, pad = 0): number {
    const w = this.within;
    if (!w) return long;
    const dx = x - w.x, dz = z - w.z, b = dx * ux + dz * uz, lane = Math.abs((dx + ux * w.r) * w.dz - (dz + uz * w.r) * w.dx) < 1.3 * w.wide && ux * w.dx + uz * w.dz > 0, r = Math.max(0.5, (lane ? w.r : w.fan) - pad), q = b * b - dx * dx - dz * dz + r * r;
    return q <= 0 ? 0 : Math.max(0, Math.min(long, Math.sqrt(q) - b));
  }

  /** How many of `n` to draw on this machine. */
  n(n: number): number { return this.low ? Math.ceil(n * 0.45) : n; }

  puff(kind: PuffKind, tone: Tone, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number,
    o: { stretch?: number; spin?: number; g?: number; drag?: number; power?: number; tone?: number; near?: number; delay?: number; back?: boolean } = {}): void {
    if (this.within) {
      [x, z] = this.inside(x, z);
      const v = Math.hypot(vx, vz), drag = o.drag ?? 1.5, far = drag > 0.01 ? (v * (1 - Math.exp(-drag * life))) / drag : v * life;
      if (far > 0.5) { const k = Math.min(1, (this.run(x, z, vx / v, vz / v, far) + 0.3) / far); vx *= k; vz *= k; }
    }
    const f = o.back ?? (kind === Puff.Cloud) ? this.back : this.front, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life;
    a[i + 8] = s0; a[i + 9] = s1; a[i + 10] = o.stretch ?? (kind === Puff.Flame ? 1.5 : 0.06); a[i + 11] = o.spin ?? 0;
    a[i + 12] = rampRow(tone); a[i + 13] = kind; a[i + 14] = this.gen + rnd() * 0.999; a[i + 15] = o.g ?? 0;
    a[i + 16] = o.drag ?? 1.5; a[i + 17] = o.power ?? 1; a[i + 18] = o.tone ?? 0; a[i + 19] = o.near ?? 0.3;
  }

  /** A stroke along a circle round (x, y, z). Roll 0 lies flat, ±90° stands upright; the sign of `sweep` is the way it is drawn. */
  arc(kind: StrokeKind, tone: Tone, x: number, y: number, z: number, yaw: number, r0: number, r1: number, sweep: number, life: number,
    o: { traces?: import("./waveContact").BladeTrace[]; pitch?: number; roll?: number; width?: number; vx?: number; vy?: number; vz?: number; turn?: number; draw?: number; hold?: number; drag?: number; spin?: number; power?: number; delay?: number } = {}): void {
    if (this.within) {
      const vx = o.vx ?? 0, vz = o.vz ?? 0, v = Math.hypot(vx, vz), drag = o.drag ?? 0, big = Math.max(r0, r1);
      [x, z] = this.inside(x, z);
      if (v > 0.5) {
        // A blade that flies is gone where its reach ends: sooner, or, when that would be a mere flicker, also slower.
        const way = drag > 0.01 ? (v * (1 - Math.exp(-drag * life))) / drag : v * life, left = this.run(x, z, vx / v, vz / v, way, Math.min(big, 0.6 * this.within.r));
        if (left < way) {
          const u = Math.max(0.05, left / way), short = Math.max(Math.min(life, 0.16), life * u), k = Math.min(1, (u * life) / short);
          life = short;
          o = { ...o, vx: vx * k, vz: vz * k };
        }
        const q = left / v, room = this.fit(x + vx * q, z + vz * q, big, 0.6 * Math.min(big, this.within.r)) / big;
        r0 *= room; r1 *= room;
      } else { const room = this.fit(x, z, big) / big; r0 *= room; r1 *= room; }
    }
    o.traces?.push({ now: () => this.time, birth: this.now + (o.delay ?? 0), life, x, z,
      yaw, roll: o.roll ?? 0, speed: Math.hypot(o.vx ?? 0, o.vz ?? 0), start: r0, end: r1 });
    const f = this.arcs, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = o.vx ?? 0; a[i + 5] = o.vy ?? 0; a[i + 6] = o.vz ?? 0; a[i + 7] = life;
    a[i + 8] = yaw; a[i + 9] = o.pitch ?? 0; a[i + 10] = o.roll ?? 0; a[i + 11] = sweep;
    a[i + 12] = r0; a[i + 13] = r1; a[i + 14] = o.width ?? 0.3; a[i + 15] = kind;
    a[i + 16] = rampRow(tone); a[i + 17] = this.gen + rnd() * 0.999; a[i + 18] = o.turn ?? 0; a[i + 19] = o.power ?? 1;
    a[i + 20] = o.draw ?? 0.3; a[i + 21] = o.hold ?? 0.45; a[i + 22] = o.drag ?? 0; a[i + 23] = o.spin ?? 0;
  }

  /** A round wall from (x, y, z) along yaw/pitch (pitch 90° = upright, the default). */
  shell(kind: ShellKind, form: FormKind, tone: Tone, x: number, y: number, z: number, r0: number, r1: number, h0: number, h1: number, life: number,
    o: { yaw?: number; pitch?: number; twist?: number; top?: number; power?: number; hold?: number; rep?: number; vx?: number; vy?: number; vz?: number; open?: number; delay?: number } = {}): void {
    if (this.within) {
      const pitch = o.pitch ?? Math.PI / 2, lies = Math.cos(pitch), yaw = o.yaw ?? 0, vx = o.vx ?? 0, vz = o.vz ?? 0, v = Math.hypot(vx, vz);
      [x, z] = this.inside(x, z);
      r0 = this.fit(x, z, r0); r1 = this.fit(x, z, r1);
      if (lies > 0.4) { const long = this.run(x, z, Math.sin(yaw), Math.cos(yaw), Math.max(h0, h1) * lies) / lies; h0 = Math.min(h0, long); h1 = Math.min(h1, long); }
      if (v > 0.5) life = Math.max(Math.min(life, 0.14), Math.min(life, this.run(x, z, vx / v, vz / v, v * life, Math.min(r1, 1.5)) / v));
    }
    const f = this.shells, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = o.yaw ?? 0; a[i + 5] = o.pitch ?? Math.PI / 2; a[i + 6] = life; a[i + 7] = this.gen + rnd() * 0.999;
    a[i + 8] = r0; a[i + 9] = r1; a[i + 10] = h0; a[i + 11] = h1;
    a[i + 12] = kind; a[i + 13] = rampRow(tone); a[i + 14] = o.twist ?? 0; a[i + 15] = form;
    a[i + 16] = o.top ?? 1; a[i + 17] = o.power ?? 1; a[i + 18] = o.hold ?? 0.5; a[i + 19] = o.rep ?? 3;
    a[i + 20] = o.vx ?? 0; a[i + 21] = o.vy ?? 0; a[i + 22] = o.vz ?? 0; a[i + 23] = o.open ?? this.clear;
  }

  /** A mark on the floor; `long` stretches it along `rot` (0 = +x). */
  mark(kind: MarkKind, tone: Tone, x: number, y: number, z: number, r0: number, r1: number, life: number,
    o: { rot?: number; wide?: number; hold?: number; spin?: number; power?: number; delay?: number; lift?: number } = {}): void {
    if (this.within) { [x, z] = this.inside(x, z, 0.5); r0 = this.fit(x, z, r0); r1 = this.fit(x, z, r1); }
    const f = this.marks, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y + (o.lift ?? 0.06); a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = r0; a[i + 5] = r1; a[i + 6] = life; a[i + 7] = o.rot ?? rnd() * 6.283;
    a[i + 8] = kind; a[i + 9] = rampRow(tone); a[i + 10] = this.gen + rnd() * 0.999; a[i + 11] = o.power ?? 1;
    a[i + 12] = o.wide ?? 1; a[i + 13] = o.hold ?? 0.55; a[i + 14] = o.spin ?? 0; a[i + 15] = 0;
  }

  /**
   * An element that runs over the ground from (x, y, z) along `yaw` for `long` metres, `w0` to `w1` wide to each side; `disc`: outward
   * to all sides from an empty middle of that share instead. `reach`, `dry`: the shares of its life at which the front has arrived
   * and the source dries up. `full`: at which share of the way it is as wide as it gets (1: a fan). `from`: how high above the ground it
   * comes out, as a jet from a mouth.
   */
  flood(kind: FloodKind, tone: Tone, x: number, y: number, z: number, yaw: number, long: number, w0: number, w1: number, life: number,
    o: { tall?: number; sheets?: number; reach?: number; dry?: number; speed?: number; full?: number; disc?: number; from?: number; power?: number; delay?: number } = {}): void {
    if (this.within) {
      if (o.disc === undefined) { const l = Math.max(1, this.run(x, z, Math.sin(yaw), Math.cos(yaw), long)); w1 *= Math.max(0.5, l / long); long = l; }
      else { const k = this.fit(x, z, long) / long; long *= k; w0 *= k; w1 *= k; }
    }
    const f = this.floods, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = yaw; a[i + 5] = long; a[i + 6] = w0; a[i + 7] = w1;
    a[i + 8] = life; a[i + 9] = o.reach ?? 0.3; a[i + 10] = o.dry ?? 0.6; a[i + 11] = this.gen + rnd() * 0.999;
    a[i + 12] = kind; a[i + 13] = rampRow(tone); a[i + 14] = o.tall ?? 2; a[i + 15] = Math.min(o.sheets ?? 4, this.low ? 3 : 5);
    a[i + 16] = o.power ?? 1; a[i + 17] = o.speed ?? 18; a[i + 18] = o.disc === undefined ? Math.max(0.05, o.full ?? 0.25) : -1; a[i + 19] = o.disc ?? o.from ?? 0;
  }

  /**
   * A great tube of an element out of a mouth at (x, y, z), `up` metres above the ground, along `yaw` for `long` metres; `r0` and `r1`
   * its girth at the mouth and in full. `reach`, `dry`, `full` as for a flood; `flat`: how tall it is for its breadth.
   */
  jet(kind: JetKind, tone: Tone, x: number, y: number, z: number, yaw: number, long: number, r0: number, r1: number, life: number,
    o: { up?: number; reach?: number; dry?: number; speed?: number; full?: number; flat?: number; twist?: number; power?: number; delay?: number } = {}): void {
    long = this.within ? Math.max(1, this.run(x, z, Math.sin(yaw), Math.cos(yaw), long)) : long;
    const f = this.jets, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = yaw; a[i + 5] = long; a[i + 6] = r0; a[i + 7] = r1;
    a[i + 8] = life; a[i + 9] = o.reach ?? 0.2; a[i + 10] = o.dry ?? 0.6; a[i + 11] = this.gen + rnd() * 0.999;
    a[i + 12] = kind; a[i + 13] = rampRow(tone); a[i + 14] = o.up ?? 1.5; a[i + 15] = o.flat ?? 0.8;
    a[i + 16] = o.power ?? 1; a[i + 17] = o.speed ?? 34; a[i + 18] = Math.max(0.05, o.full ?? 0.35); a[i + 19] = o.twist ?? 0.03;
  }

  private body(f: FxField, stuff: StuffKind, tone: Tone, move: MoveKind, x: number, y: number, z: number, vx: number, vy: number, vz: number,
    life: number, yaw: number, lean: number, long: number, girth: number, o: { g?: number; spin?: number; hold?: number; power?: number; delay?: number }): void {
    if (this.within) {
      [x, z] = this.inside(x, z, 0.4);
      const v = Math.hypot(vx, vz);
      if (v > 0.5) {
        const left = this.run(x, z, vx / v, vz / v, v * life);
        // What is thrown up falls down within it; what flies point first ends there.
        if (move === Move.Lance) life = Math.max(Math.min(life, 0.1), left / v);
        else { const k = Math.min(1, (left + 0.3) / (v * life)); vx *= k; vz *= k; }
      }
    }
    const birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = birth;
    a[i + 4] = vx; a[i + 5] = vy; a[i + 6] = vz; a[i + 7] = life;
    a[i + 8] = yaw; a[i + 9] = lean; a[i + 10] = long; a[i + 11] = girth;
    a[i + 12] = stuff; a[i + 13] = rampRow(tone); a[i + 14] = move; a[i + 15] = this.gen + rnd() * 0.999;
    a[i + 16] = o.g ?? 0; a[i + 17] = o.spin ?? 0; a[i + 18] = o.hold ?? 0.72; a[i + 19] = o.power ?? 1;
  }

  /** A needle of ice, rock or steel that shoots out of the ground, leaning by `lean` toward `yaw`. */
  spike(stuff: StuffKind, tone: Tone, x: number, y: number, z: number, yaw: number, lean: number, long: number, girth: number, life: number,
    o: { hold?: number; power?: number; delay?: number } = {}): void {
    this.body(this.needles, stuff, tone, Move.Grow, x, y, z, 0, 0, 0, life, yaw, lean, long, girth, o);
  }
  /** A needle that flies point first. */
  lance(stuff: StuffKind, tone: Tone, x: number, y: number, z: number, vx: number, vy: number, vz: number, long: number, girth: number, life: number,
    o: { g?: number; spin?: number; hold?: number; power?: number; delay?: number } = {}): void {
    this.body(this.needles, stuff, tone, Move.Lance, x, y, z, vx, vy, vz, life, 0, 0, long, girth, o);
  }
  /** A thrown lump. */
  chunk(stuff: StuffKind, tone: Tone, x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number,
    o: { g?: number; spin?: number; hold?: number; power?: number; delay?: number } = {}): void {
    this.body(this.lumps, stuff, tone, Move.Throw, x, y, z, vx, vy, vz, life, 0, 0, size, size, { g: 22, spin: 9, ...o });
  }

  /** A line from a to b. */
  line(kind: LineKind, tone: Tone, ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, life: number,
    o: { stray?: number; jumps?: number; reach?: number; power?: number; bow?: number; hold?: number; tip?: number; delay?: number } = {}): void {
    if (this.within) { [ax, az] = this.inside(ax, az); [bx, bz] = this.inside(bx, bz); }
    const f = this.bolts, birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = ax; a[i + 1] = ay; a[i + 2] = az; a[i + 3] = birth;
    a[i + 4] = bx; a[i + 5] = by; a[i + 6] = bz; a[i + 7] = life;
    a[i + 8] = width; a[i + 9] = o.stray ?? 1; a[i + 10] = rampRow(tone); a[i + 11] = this.gen + rnd() * 0.999;
    a[i + 12] = kind; a[i + 13] = o.jumps ?? 18; a[i + 14] = o.reach ?? 0.12; a[i + 15] = o.power ?? 1;
    a[i + 16] = o.bow ?? 0; a[i + 17] = o.hold ?? 0.5; a[i + 18] = o.tip ?? 0.4; a[i + 19] = 0;
  }

  /** A spirit that goes from a to b looking along yaw/pitch; `trail` lets its back stream away as flame, smoke or spray. */
  spirit(name: SpiritName, matter: MatterKind, tone: Tone, ax: number, ay: number, az: number, bx: number, by: number, bz: number, yaw: number, size: number, life: number,
    o: { pitch?: number; roll?: number; spin?: number; from?: number; arrive?: number; hold?: number; flap?: number; bow?: number; trail?: number; power?: number; eyes?: Tone; delay?: number } = {}): void {
    if (this.within) { [ax, az] = this.inside(ax, az); [bx, bz] = this.inside(bx, bz, Math.min(0.45 * size, 0.4 * this.within.r)); }
    const f = this.spirits.fields.get(name);
    if (!f) return;
    const birth = this.now + (o.delay ?? 0), i = f.slot(birth, life), a = f.at;
    a[i] = ax; a[i + 1] = ay; a[i + 2] = az; a[i + 3] = birth;
    a[i + 4] = bx; a[i + 5] = by; a[i + 6] = bz; a[i + 7] = life;
    a[i + 8] = yaw; a[i + 9] = o.pitch ?? 0; a[i + 10] = o.roll ?? 0; a[i + 11] = o.arrive ?? 0.6;
    a[i + 12] = size * (o.from ?? 0.35); a[i + 13] = size; a[i + 14] = matter; a[i + 15] = rampRow(tone);
    a[i + 16] = this.gen + rnd() * 0.999; a[i + 17] = o.power ?? 1; a[i + 18] = o.hold ?? 0.65; a[i + 19] = o.flap ?? 0;
    a[i + 20] = o.bow ?? 0; a[i + 21] = o.spin ?? 0; a[i + 22] = o.trail ?? (matter < Matter.Flesh ? 1 : 0); a[i + 23] = rampRow(o.eyes ?? tone);
  }

  /** A spirit without a way of its own. It vanishes `life` seconds from now, or as soon as it is let go. */
  rider(name: SpiritName, matter: MatterKind, tone: Tone, x: number, y: number, z: number, yaw: number, size: number, life: number, o: { flap?: number; spin?: number; eyes?: Tone } = {}): Rider | null {
    const f = this.spirits.fields.get(name);
    if (!f) return null;
    this.spirit(name, matter, tone, x, y, z, x, y, z, yaw, size, life, { ...o, from: 0.6, arrive: 1, hold: 0.8 });
    return this.led(f, BODY);
  }
  /** A broad burning ribbon behind something that flies. `stay`: how long it remains where it has been. */
  stream(tone: Tone, width: number, stay: number, power = 1): Stream { return this.streams.open(tone, width, stay, power); }
  /** A ball of light, led the same way. */
  orb(tone: Tone, x: number, y: number, z: number, r: number, life: number, power = 1): Rider {
    this.shell(Shell.Orb, Form.Ball, tone, x, y, z, r, r, 0, 0, life, { hold: 0.9, power });
    return this.led(this.shells, BALL);
  }
  /** The reins of the wall, of the mark on the floor, of the flood or of the jet that was drawn last. */
  reins(of: 'wall' | 'mark' | 'flood' | 'jet'): Rider { return of === 'wall' ? this.led(this.shells, WALL) : of === 'mark' ? this.led(this.marks, FLOOR) : of === 'jet' ? this.led(this.jets, JET) : this.led(this.floods, RIVER); }
  /** The reins of what was written last. */
  private led(f: FxField, at: Slots): Rider {
    const a = f.at, i = f.last, birth = a[i + 3], version = f.revision(i), { hold } = at, change = (go: () => void) => {
      // Its place may have been given to something else.
      if (f.revision(i) !== version) return;
      go();
      f.touch(i);
    };
    return {
      to: (x, y, z, yaw, pitch = 0, elevation, length) => change(() => {
        a[i] = a[i + at.goal] = x; a[i + 1] = a[i + at.goal + 1] = y; a[i + 2] = a[i + at.goal + 2] = z;
        if (at.yaw) a[i + at.yaw] = yaw;
        if (at.pitch) a[i + at.pitch] = pitch;
        if (length !== undefined && (at === JET || at === RIVER)) a[i + 5] = length;
        if (at.elevation && elevation !== undefined) a[i + at.elevation] = elevation;
      }),
      size: (s) => change(() => { a[i + at.r0] = s * at.from; a[i + at.r1] = s; }),
      end: (fade) => change(() => {
        const age = Math.max(0.05, this.now - birth);
        if (fade === undefined) { a[i + at.life] = Math.min(a[i + at.life], age / a[i + hold]); return; }
        a[i + at.life] = age + fade;
        a[i + hold] = age / (age + fade);
      }),
    };
  }

  update(dt: number): void {
    this.now += Math.max(0, Math.min(0.1, dt));
    this.uniforms.uTime.value = this.now;
    for (const f of this.fields) f.flush(this.now);
    this.streams.update(this.now);
    for (const f of this.spirits.fields.values()) f.flush(this.now);
  }
  /** Ends everything that is still in the air. */
  reset(): void {
    this.uniforms.uGen.value = ++this.gen;
    for (const f of this.fields) f.clear();
    this.streams.clear();
    for (const f of this.spirits.fields.values()) f.clear();
  }
  dispose(): void {
    for (const f of this.fields) f.dispose();
    this.spirits.dispose();
    this.streams.dispose();
    this.group.clear();
  }
}
