import * as THREE from 'three';
import { chainMoves, chainStep, type FollowBand, type FollowKind, type FollowPoint, type FollowUpSpec } from '../../shared/followUps';
import type { UltimateCast } from '../../shared/ultimateTargeting';
import type { Fighter } from './Fighter';
import type { StepHero } from './StepArt';
import type { VFXManager } from './VFXManager';
import type { Ride } from './vfx/anime/heroMoves';
import { chainLook, type ChainLook, type Strand } from './vfx/chainLooks';
import { Badge, zoneKind } from './vfx/stepGround';
import { drawing, Tone } from './vfx/stepShapes';
import { Decal } from './vfx/ultLayers';
import { ultLook, type Look } from './vfx/ultThemes';

const { sin, cos, PI, max, min, hypot, atan2 } = Math;

export interface ChainFoe { kind: 'hero' | 'minion' | 'tower' | 'monster'; id: string; x: number; z: number }

/** One empowered strike, a click or a step of a Q/E chain, on its way. */
export interface FollowStrike {
  band: FollowBand;
  spec: FollowUpSpec;
  dirX: number;
  dirZ: number;
  fromX: number;
  fromZ: number;
  impactX: number;
  impactZ: number;
  fxHits: number;
  /** Set for steps of a chain, 0 being the first press after the skill. */
  step?: number;
  /** Seconds from the press to the first blow, and between two blows. */
  startupSec?: number;
  every?: number;
  /** Echo: the way covered since the chain began. */
  path?: FollowPoint[];
  /** Ricochet and swap: who is struck, one after the other. */
  hops?: ChainFoe[];
  hopped?: number;
  /** The first hit has given its rage. */
  paid?: boolean;
}

/** Seconds from the press to the first blow of a step that covers `d` metres. */
export function strikeTime(k: FollowKind, d: number): number {
  switch (k) {
    case 'dash': return max(.12, d / 36);
    case 'return': return max(.12, min(.38, d / 56));
    case 'swap': return max(.13, d / 56);
    case 'slam': return .36;
    case 'shadow': case 'burst': return .2;
    case 'ricochet': return .15;
    case 'echo': return .32;
    case 'guard': return .3;
    case 'field': return .18;
    default: return .11;
  }
}

/** The same strike as others see it, from where it began and where it goes. */
export function strikeSeen(band: FollowBand, step: number, spec: FollowUpSpec, from: FollowPoint, to: FollowPoint, facing: number): FollowStrike {
  let dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz), k = spec.kind;
  if (d < .3) {
    dx = Math.sin(facing);
    dz = Math.cos(facing);
  } else {
    dx /= d;
    dz /= d;
  }
  const at = k === 'dash' || k === 'shadow' || k === 'slam' || k === 'burst' || k === 'field' ? spec.atAnchor ? d : min(d, spec.range + 1.6) : d;
  const x = spec.own ? from.x : from.x + dx * at, z = spec.own ? from.z : from.z + dz * at;
  return { band, step, spec, dirX: dx, dirZ: dz, fromX: from.x, fromZ: from.z, impactX: x, impactZ: z, fxHits: 0, startupSec: strikeTime(k, at),
    ...(k === 'ricochet' || k === 'swap' ? { hops: [{ kind: 'hero' as const, id: '', x, z }] } : {}),
    ...(k === 'echo' ? { path: Array.from({ length: 9 }, (_, i) => ({ x: from.x + (to.x - from.x) * i / 8, z: from.z + (to.z - from.z) * i / 8 })) } : {}) };
}

/** Distance from a place to the way somebody has covered. */
export function offPath(path: readonly FollowPoint[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < path.length; i++) {
    const a = path[i], b = path[i + 1] ?? a, lx = b.x - a.x, lz = b.z - a.z, l2 = lx * lx + lz * lz;
    const u = l2 > 0 ? max(0, min(1, ((x - a.x) * lx + (z - a.z) * lz) / l2)) : 0;
    best = min(best, Math.hypot(x - a.x - lx * u, z - a.z - lz * u));
  }
  return best;
}

export interface ChainHost {
  readonly vfx: VFXManager;
  hero(f: Fighter): StepHero;
  /** Enemies of the player around a place, nearest first. */
  foes(x: number, z: number, r: number, max: number): ChainFoe[];
  /** The player's own strike meets them. */
  land(s: FollowStrike, foes: ChainFoe[], from: FollowPoint): void;
  /** For strikes that are not the player's: a hero they would catch there. */
  prey(f: Fighter, x: number, z: number, r: number): FollowPoint | null;
  /** The others are to see what the player has left there. */
  planted(band: 'Q' | 'E', at: FollowPoint): void;
  shake(amount: number): void;
}

interface Live {
  f: Fighter;
  s: FollowStrike;
  own: boolean;
  look: ChainLook;
  cast: UltimateCast;
  T: number;
  every: number;
  count: number;
  age: number;
  blows: number;
  /** The thing in flight, and how it is drawn. */
  ride?: Ride;
  x: number;
  z: number;
  far: number;
  back: number;
  turnX: number;
  turnZ: number;
  met: Set<string>;
}
interface Plant { f: Fighter; band: 'Q' | 'E'; x: number; z: number; age: number; of: number; look: ChainLook; radius: number; cast: UltimateCast; double?: { end(): void }; foe: boolean }

const TAU = PI * 2;
const HOOK_SPEED = 42, THROW_SPEED = 36;
const at3 = new THREE.Vector3();
const unit = (v: number) => max(0, min(1, v));
/** The hands of a rubber hero, holding on where it took off. */
const GRIP = drawing('twin', 'hand', Tone.SKIN, 0, .5);
const GRIP_CAST: UltimateCast = { origin: { x: 0, z: 0 }, target: { x: 0, z: 1 }, stage: 2,
  spec: { cooldownSec: 0, shape: 'circle', range: 1, radius: 2.6, windup: 1, motion: 'cast', theme: 'nova', cc: { kind: 'slow', durationMs: 0 } } };

const lights = new WeakMap<ChainLook, Map<Look, Look>>();
/** Chains strike several times within a second: their cores keep the hero's colour instead of burning white. */
function lightOf(h: StepHero, look: ChainLook): Look {
  const lk = ultLook(h.id, h.form, h.profile);
  let own = lights.get(look);
  if (!own) lights.set(look, own = new Map());
  let out = own.get(lk);
  if (!out) {
    const mid = look.mid ?? lk.mid, hot = look.hot ?? new THREE.Color(mid).lerp(new THREE.Color(lk.hot), .55).getHex();
    own.set(lk, out = { ...lk, mid, hot });
  }
  return out;
}

/** What a blow of each kind does to the player's own camera. */
const JOLT: Partial<Record<FollowKind, number>> = { slam: .24, nova: .2, echo: .16, return: .12, reach: .1, swap: .1, cleave: .08 };

/**
 * Everything the steps of the Q/E chains do on the field: what flies, what stays and whom it meets. The strikes themselves
 * are drawn by the kit (`vfx/anime/heroChains.ts`); here is what lasts between them: ways home, plants, strands, zones.
 */
export class ChainStrikes {
  private live: Live[] = [];
  private readonly plants = new Map<string, Plant>();
  private time = 0;

  constructor(private readonly host: ChainHost) {}

  private get fx(): VFXManager { return this.host.vfx; }

  begin(f: Fighter, s: FollowStrike, own: boolean): void {
    if (s.band === 'R' || s.step === undefined) return;
    const sp = s.spec, k = sp.kind, T = max(.06, s.startupSec ?? .16), count = s.hops ? max(1, s.hops.length) : k === 'field' ? sp.hits : k === 'boomerang' ? 1 : sp.hits;
    const line = k === 'dash' || k === 'return' || k === 'pierce' || k === 'reach' || k === 'wave' || k === 'hook' || k === 'boomerang';
    const every = s.every ?? sp.every ?? .17;
    const cast = (windup: number): UltimateCast => ({
      origin: { x: s.fromX, z: s.fromZ }, target: { x: s.impactX, z: s.impactZ }, stage: s.step! + 2,
      spec: { cooldownSec: 0, shape: line ? 'line' : 'circle', range: max(1, sp.range), radius: max(1.4, line ? sp.radius * 1.5 : sp.radius), windup,
        motion: chainMoves(k) && k !== 'swap' ? 'dash' : 'cast', theme: 'nova', cc: { kind: 'slow', durationMs: 0 } },
    });
    this.live.push({ f, s, own, look: chainLook(f.spec.id, s.band, s.step), cast: cast(k === 'ricochet' ? T * count : k === 'field' ? T + every * count : T),
      T, every, count, age: 0, blows: 0, x: s.fromX, z: s.fromZ, far: 0, back: -1, turnX: 0, turnZ: 0, met: new Set() });
    if (this.live.length > 24) this.live.shift()!.ride?.end();
    f.drawFollow(s, T, count, every);
    if (sp.atAnchor || k === 'return') this.lift(f, s.band);
  }

  /** Something is left behind until its chain comes back to it. */
  plant(f: Fighter, band: 'Q' | 'E', first: FollowUpSpec, x: number, z: number, foe: boolean): void {
    const id = this.idOf(f, band), h = this.host.hero(f), look = chainLook(f.spec.id, band, 0), lk = lightOf(h, look);
    this.lift(f, band);
    this.plants.set(id, { f, band, x, z, age: 0, of: first.windowSec, look, radius: first.radius, foe,
      cast: { origin: { x, z: z - .02 }, target: { x, z }, stage: 2, spec: { cooldownSec: 0, shape: 'circle', range: 1, radius: 1.5, windup: 1, motion: 'cast', theme: 'nova', cc: { kind: 'slow', durationMs: 0 } } },
      ...(first.plant === 'double' ? { double: this.fx.stepArt.doubles.leave(h.root, lk.mid, lk.hot, first.windowSec + .4, true, { x, z }) } : {}) });
    const L = this.fx.ultimateArt.ult.layers;
    L.decal(Decal.Shock, x, h.ground, z, .3, 2.2, .34, lk.hot, 1);
  }

  private idOf(f: Fighter, band: FollowBand): string { return `${this.fx.stepArt.name(f)}${band}`; }

  private lift(f: Fighter, band: FollowBand): void {
    const id = this.idOf(f, band), p = this.plants.get(id);
    p?.double?.end();
    this.plants.delete(id);
  }

  update(dt: number, me: Fighter | null): void {
    this.time += dt;
    if (me) this.own(me);
    for (const p of this.plants.values()) this.drawPlant(p, dt);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.age += dt;
      if (!l.f.rig.root.visible || l.f.hp <= 0 || !this.tick(l, dt)) {
        l.ride?.end();
        this.live.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const p of this.plants.values()) p.double?.end();
    this.plants.clear();
    this.live = [];
  }

  // ---------------------------------------------------------------- the player's open chains

  private own(me: Fighter): void {
    const A = this.fx.stepArt;
    for (const band of ['Q', 'E'] as const) {
      const c = me.openChain(band), id = this.idOf(me, band);
      if (!c) {
        if (this.plants.has(id)) this.lift(me, band);
        continue;
      }
      if (c.anchor && !c.shown) {
        c.shown = true;
        this.plant(me, band, c.first, c.anchor.x, c.anchor.z, false);
        this.host.planted(band, c.anchor);
      }
      const h = this.host.hero(me), look = chainLook(h.id, band, 0), lk = lightOf(h, look), p = h.position;
      const next = chainStep(c.first, c.step), goes = c.first.then?.some((x) => x.kind === 'return');
      const far = hypot(p.x - c.home.x, p.z - c.home.z);
      // Only once it has shot itself away: during the skill itself the hands are busy.
      if (goes && next && c.step > 0 && far > 1.4 && look.strand === 'rubber') this.arms(c.home, h, unit(far / 16));
      if (next?.kind === 'return' && far > 1.2) {
        A.way(p.x, h.ground, p.z, c.home.x, h.ground, c.home.z, 0);
        if (!this.plants.has(id)) A.tag(`${id}h`, c.home.x, h.ground + .1, c.home.z, 1.4, Badge.Orbit, 0, lk.mid, lk.hot, .98, false);
      }
    }
  }

  /** Rubber: the hands still hold on where the hero took off. */
  private arms(home: FollowPoint, h: StepHero, tight: number): void {
    const p = h.position, dx = p.x - home.x, dz = p.z - home.z, len = hypot(dx, dz) || 1, sx = -dz / len, sz = dx / len;
    const y = h.ground + p.y + h.height * .62;
    for (const side of [-1, 1]) this.strand('rubber', home.x + sx * .5 * side, h.ground + .55, home.z + sz * .5 * side, p.x + sx * .28 * side, y, p.z + sz * .28 * side, 1, ultLook(h.id, h.form, h.profile), tight, side);
    GRIP_CAST.origin.x = home.x;
    GRIP_CAST.origin.z = home.z;
    GRIP_CAST.target.x = home.x - dx / len;
    GRIP_CAST.target.z = home.z - dz / len;
    this.fx.stepArt.show(GRIP_CAST, GRIP, h, .5, at3.set(home.x, h.ground + .5, home.z), 0, .4);
  }

  private drawPlant(p: Plant, dt: number): void {
    const h = this.host.hero(p.f), lk = lightOf(h, p.look), A = this.fx.stepArt;
    p.age += dt;
    const rest = unit(1 - p.age / p.of);
    if (rest <= 0 || p.f.hp <= 0) return this.lift(p.f, p.band);
    A.tag(`${this.idOf(p.f, p.band)}p`, p.x, h.ground + .1, p.z, 1.45, Badge.Orbit, 0, lk.mid, lk.hot, rest, p.foe);
    if (p.look.seed) A.show(p.cast, p.look.seed, h, min(.62, p.age * 2.4) + .03 * sin(this.time * 6));
  }

  // ---------------------------------------------------------------- one strike

  private tick(l: Live, dt: number): boolean {
    const h = this.host.hero(l.f);
    switch (l.s.spec.kind) {
      case 'hook': return this.hook(l, dt, h);
      case 'boomerang': return this.boomerang(l, dt, h);
      case 'field': return this.field(l, h);
      default: return this.stroke(l, h);
    }
  }

  private stroke(l: Live, h: StepHero): boolean {
    const { s, T, look } = l, k = s.spec.kind, gap = k === 'ricochet' ? T : l.every;
    // Only the doubles a rushing hero leaves behind.
    this.fx.stepArt.strike(l.cast, h, l.age, undefined, true, null, lightOf(h, look));
    if (k === 'return' && look.strand === 'rubber' && l.age < T) this.arms({ x: s.impactX, z: s.impactZ }, h, 1);
    while (l.blows < l.count && l.age >= T + l.blows * gap) {
      l.blows++;
      if (l.own && l.blows === 1 && JOLT[k]) this.host.shake(JOLT[k]!);
    }
    return l.age < T + (l.count - 1) * gap + .42;
  }

  /** Begins to draw what has left the hero's hand. */
  private thrown(l: Live, h: StepHero, y: number, yaw: number): Ride {
    return l.ride ??= this.fx.moves.ride({ id: h.id, form: h.form, tint: h.tint, floor: this.fx.floorAt, at: { x: l.x, y, z: l.z }, yaw }, l.s.band, l.s.step!, l.s.spec.kind);
  }

  /** Thrown at the first hero or monster on the line; whoever hangs on it comes along. */
  private hook(l: Live, dt: number, h: StepHero): boolean {
    const { s, look } = l, sp = s.spec, A = this.fx.stepArt, lk = lightOf(h, look), y = h.ground + 1.25, p = h.position, yaw = atan2(s.dirX, s.dirZ);
    if (l.age < l.T) return true;
    if (l.back < 0) {
      const step = HOOK_SPEED * dt, mx = l.x + s.dirX * step / 2, mz = l.z + s.dirZ * step / 2, r = step / 2 + sp.radius + .5;
      if (l.far === 0) {
        l.x = p.x;
        l.z = p.z;
      }
      l.x += s.dirX * step;
      l.z += s.dirZ * step;
      l.far += step;
      const foe = l.own ? this.host.foes(mx, mz, r, 4).find((t) => t.kind === 'hero' || t.kind === 'monster') : this.host.prey(l.f, mx, mz, r);
      if (foe) {
        l.x = foe.x;
        l.z = foe.z;
        if (l.own) this.host.land(s, [foe as ChainFoe], p);
        this.fx.heroHit({ id: h.id, form: h.form, tint: h.tint, at: { x: foe.x, y, z: foe.z }, yaw, power: 2, haki: false });
        if (l.own) this.host.shake(.2);
      }
      if (foe || l.far >= sp.range) {
        l.back = foe ? 0 : .06;
        l.turnX = l.x;
        l.turnZ = l.z;
      }
    } else {
      l.back += dt;
      const u = unit(l.back / .3) ** 1.4;
      l.x = l.turnX + (p.x + s.dirX * 1.2 - l.turnX) * u;
      l.z = l.turnZ + (p.z + s.dirZ * 1.2 - l.turnZ) * u;
    }
    const gone = unit((l.back - .26) / .12);
    if (gone >= 1) return false;
    if (look.strand) this.strand(look.strand, h.source.x, h.source.y, h.source.z, l.x, y, l.z, 1 - gone, lk, l.back >= 0 ? 1 : .55);
    if (gone <= 0) {
      this.thrown(l, h, y, yaw).to(l.x, y, l.z, yaw);
      if (look.art?.s === 'threads') {
        l.cast.origin.x = p.x;
        l.cast.origin.z = p.z;
        l.cast.target.x = l.x;
        l.cast.target.z = l.z;
        A.show(l.cast, look.art, h, l.T * .92);
      } else if (look.art?.s === 'orb') A.show(l.cast, look.art, h, l.age, at3.set(l.x, y, l.z), yaw, .5);
    } else l.ride?.end();
    return true;
  }

  /** Out and home again, through everybody on both ways. */
  private boomerang(l: Live, dt: number, h: StepHero): boolean {
    const { s, look } = l, sp = s.spec, A = this.fx.stepArt, lk = lightOf(h, look), p = h.position, yaw = atan2(s.dirX, s.dirZ);
    if (l.age < l.T) return true;
    const step = THROW_SPEED * dt;
    if (l.far === 0) {
      l.x = p.x;
      l.z = p.z;
    }
    const ox = l.x, oz = l.z;
    if (l.back < 0) {
      // Slows down towards the turn, as something thrown does.
      const slow = max(.35, 1 - (l.far / sp.range) ** 3 * .7);
      l.x += s.dirX * step * slow;
      l.z += s.dirZ * step * slow;
      l.far += step * slow;
      if (l.far >= sp.range) {
        l.back = 0;
        l.met.clear();
      }
    } else {
      l.back += dt;
      const dx = p.x - l.x, dz = p.z - l.z, d = hypot(dx, dz) || 1, go = min(d, step * (1 + l.back * 1.6));
      l.x += dx / d * go;
      l.z += dz / d * go;
      if (d < 1.1 || l.back > 1.3) return false;
    }
    if (l.own) {
      const hit = this.host.foes((ox + l.x) / 2, (oz + l.z) / 2, hypot(l.x - ox, l.z - oz) / 2 + sp.radius, 5).filter((t) => t.kind !== 'tower' && !l.met.has(t.kind + t.id));
      for (const t of hit) l.met.add(t.kind + t.id);
      if (hit.length) this.host.land(s, hit, { x: ox, z: oz });
    }
    const y = h.ground + 1.35;
    if (look.strand) this.strand(look.strand, h.source.x, h.source.y, h.source.z, l.x, y, l.z, 1, lk, .6);
    this.thrown(l, h, y, yaw).to(l.x, y, l.z, l.back < 0 ? yaw : atan2(l.x - ox, l.z - oz));
    if (look.art?.s === 'hammer') A.show(l.cast, look.art, h, l.age, at3.set(l.x, y, l.z), l.age * 17, .5);
    return true;
  }

  /** Stays where it was put, or with the hero, and strikes again and again. */
  private field(l: Live, h: StepHero): boolean {
    const { s, look, T, every, count } = l, sp = s.spec, lk = lightOf(h, look);
    const x = sp.own ? h.position.x : s.impactX, z = sp.own ? h.position.z : s.impactZ, end = T + (count - 1) * every + .2;
    if (l.age < end) this.fx.stepArt.zone(l, x, h.ground, z, sp.radius, zoneKind[lk.el], lk.mid, lk.hot, unit(1 - (l.age - T) / (end - T)), h.foe, false);
    while (l.blows < count && l.age >= T + l.blows * every) {
      l.blows++;
      if (l.own) {
        const hit = this.host.foes(x, z, sp.radius, 5).filter((t) => t.kind !== 'tower');
        if (hit.length) this.host.land(s, hit, { x, z });
      }
    }
    return l.age < end + .1;
  }

  // ---------------------------------------------------------------- strips of light

  /** `tight` 0..1: how hard it is being pulled. */
  private strand(kind: Strand, ax: number, ay: number, az: number, bx: number, by: number, bz: number, a: number, lk: Look, tight: number, seed = 1): void {
    const A = this.fx.stepArt, f = A.links, dx = bx - ax, dy = by - ay, dz = bz - az, len = hypot(dx, dz), t = this.time, low = this.fx.reducedStrikeFx;
    if (len < .3 || a <= .01) return;
    A.linked = true;
    const sx = -dz / len, sz = dx / len, sag = (1 - tight) * min(1.1, len * .08);
    const put = (u: number, side: number, up: number, color: number, alpha: number) => f.vertex(ax + dx * u + sx * side, ay + dy * u - sag * sin(PI * u) + up, az + dz * u + sz * side, color, alpha * a);
    switch (kind) {
      case 'rubber': {
        // An arm pulled far too long; it hums the harder it is stretched.
        const hum = (u: number) => .09 * tight * sin(PI * u) * sin(t * 46 + u * 9 + seed);
        const w = (u: number) => .3 - .14 * sin(PI * u) * (.4 + .6 * tight);
        f.grid(24, 4, (u, v, j) => put(u, hum(u) + (v - .5) * w(u), hum(u) + (j === 2 ? .04 : 0), j === 2 ? 0xffe3c4 : j === 1 || j === 3 ? Tone.SKIN : 0xb97a4e, 1));
        f.grid(24, 2, (u, v) => put(u, hum(u), hum(u) + (v - .5) * w(u), Tone.SKIN, 1));
        break;
      }
      case 'links': {
        const n = Math.ceil(len / .55);
        for (let i = 0; i < n; i++) {
          const u0 = (i + .08) / n, u1 = (i + .92) / n, flat = i % 2;
          f.grid(3, 2, (u, v, j) => {
            const q = u0 + (u1 - u0) * u, w = (.2 + .1 * sin(PI * u)) * (v - .5);
            put(q, flat ? w * 1.4 : w * .35, flat ? 0 : w * 1.4, j === 1 ? 0x4a5160 : 0xc9d2e0, 1);
          });
        }
        break;
      }
      case 'thunder':
        for (let i = 0; i < 2; i++) f.grid(22, 2, (u, v, j) => {
          const b = i * 31 + Math.floor(t * 18) * 5.1, k = (.6 * sin(u * 331 + b) + .4 * sin(u * 96 + b * 2)) * sin(PI * u) * .55;
          put(u, k + (v - .5) * .2, k * .5 + (v - .5) * .1, j === 1 ? 0xffffff : lk.mid, j === 1 ? 1 : .35);
        });
        break;
      default: {
        const thick = { smoke: .85, string: .07, dark: .5, water: .6 }[kind], n = kind === 'string' ? (low ? 4 : 7) : low ? 2 : 4;
        const core = kind === 'smoke' ? 0xffffff : kind === 'dark' ? 0x08030f : lk.hot, edge = kind === 'smoke' ? 0xb9c4cc : lk.mid;
        for (let i = 0; i < n; i++) f.grid(20, 2, (u, v, j) => {
          const b = i * TAU / n + u * (kind === 'string' ? 2 : 7) - t * (kind === 'string' ? 2 : 11), k = sin(PI * u) * (kind === 'string' ? .34 * (1 - tight * .8) + .06 : .26), w = thick * (.55 + .45 * sin(PI * u)) * (v - .5);
          put(u, cos(b) * k + w, sin(b) * k + w * .5, j === 1 ? core : edge, j === 1 ? (kind === 'smoke' ? .72 : 1) : kind === 'dark' ? .55 : .14);
        });
      }
    }
  }

  /** A stance has met a blow. */
  struck(h: StepHero): void {
    const p = h.position;
    this.fx.moves.parry({ id: h.id, form: h.form, tint: h.tint, floor: this.fx.floorAt, at: { x: p.x, y: h.ground + p.y, z: p.z }, yaw: h.facing });
  }
}
