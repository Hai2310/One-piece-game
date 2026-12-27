import * as THREE from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import type { UltimateCast } from '../../shared/ultimateTargeting';
import { CHARGE, chargePerfect, chargePower, viewPlan, type StepPlan, type StepPreview, type StepView } from '../../shared/ultimateSteps';
import type { FormSyncProfile } from './FormSyncProfiles';
import type { VFXManager } from './VFXManager';
import { StrikeSurface } from './StrikeSurface';
import { ultimatePulse } from './UltimateEffects';
import { Mark } from './UltimateView';
import { inked } from './vfx/anime/flesh';
import { hardFist } from './vfx/anime/hardFist';
import { holds, leftOf, Remains, Simmer } from './vfx/anime/heroMoves';
import { BentLine, Serpents } from './vfx/anime/serpent';
import { HeroDoubles } from './vfx/heroDoubles';
import { FxShape } from './vfx/ImpactParticles';
import { Badge, BadgePicture, sealEmblem, zoneKind, ZonePicture } from './vfx/stepGround';
import { stepDrawing, StepShape, type Draw } from './vfx/stepShapes';
import { Card, Decal, Scorch } from './vfx/ultLayers';
import { GLYPH_OF, ultLook, type Look } from './vfx/ultThemes';

/** The hero whose R it is, as it stands in this frame. */
export interface StepHero {
  id: FighterId;
  form: number;
  snake: boolean;
  profile: FormSyncProfile;
  root: THREE.Object3D;
  position: THREE.Vector3;
  ground: number;
  height: number;
  facing: number;
  /** The striking hand or foot. */
  source: THREE.Vector3;
  foe: boolean;
  own: boolean;
  /** Colour of the outfit's own effects. */
  tint?: number;
}
export interface StepBody { key: object; uid: string; position: THREE.Vector3; ground: number; height: number; own: boolean }

interface Shown { shape: StepShape; cast: UltimateCast; trail: number; begun: boolean; simmer?: Simmer; remains?: Remains; since: number; last: number }
interface Zone { pic: ZonePicture; x: number; y: number; z: number; radius: number; kind: number; mid: number; hot: number; fade: number;
  rest: number; foe: boolean; ready: boolean; blow: number; spent: boolean; seen: boolean }
interface Tag { pic: BadgePicture; x: number; y: number; z: number; size: number; kind: number; emblem: number; mid: number; hot: number;
  fade: number; fill: number; foe: boolean; seen: boolean }
interface Mind { pressed: number; rest: number; x: number; z: number; anchored: boolean; double?: { end(): void }; waiting?: UltimateCast }

const { sin, cos, PI, max, min } = Math;
const TAU = PI * 2;
/** The colour of the player's own aim, the same as while the R itself is aimed. */
const AIM = 0x23f3e1, AIM_HOT = 0xd8fffa;
const point = new THREE.Vector3(), head = new THREE.Vector3(), look = new THREE.Vector3(), place = new THREE.Matrix4();
const ease = (x: number) => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t); };

/** Pictures of everything an R does after its first press. */
export class StepArt {
  readonly group = new THREE.Group();
  readonly doubles = new HeroDoubles();
  /** Strips of light in the world's own frame, drawn anew every frame. */
  readonly links = new StrikeSurface();
  /** The Snakeman's arm between the shoulder and a fist that waits in the air. */
  private readonly arms = new Serpents(4);
  private readonly fists = new THREE.InstancedMesh(hardFist(), inked(new THREE.MeshStandardMaterial({ color: 0x0b0509 }), 'mamba', true), 4);
  private raised = 0;
  private readonly bend = new BentLine();
  private readonly joints = Array.from({ length: 7 }, () => new THREE.Vector3());
  private readonly shown = new Map<UltimateCast, Shown>();
  private readonly shapes: StepShape[] = [];
  private readonly zones = new Map<object, Zone>();
  private readonly zonePool: ZonePicture[] = [];
  private readonly tags = new Map<string, Tag>();
  private readonly tagPool: BadgePicture[] = [];
  private readonly minds = new Map<object, Mind>();
  private readonly names = new WeakMap<object, number>();
  private named = 0;
  time = 0;
  linked = false;
  private readonly next: Mark[] = [];
  private nextFade = 0;
  private nextSeen = false;

  constructor(private readonly fx: VFXManager) {
    this.group.name = 'StepArt';
    this.links.mesh.renderOrder = 6;
    this.links.mesh.visible = false;
    // One of each picture that otherwise is only made when it is needed. Never shown and never thrown away: a match draws
    // them unseen while it is loading, so that nobody waits for a shader at the first press.
    const unseen = new THREE.Group();
    unseen.visible = false;
    unseen.add(new StepShape().group, new ZonePicture().group, new BadgePicture().mesh);
    this.fists.name = 'Hardened fists';
    this.fists.frustumCulled = false;
    this.fists.count = 0;
    this.fists.visible = false;
    this.group.add(this.doubles.group, this.links.mesh, this.arms.mesh, this.fists, unseen);
  }

  name(o: object): number {
    let n = this.names.get(o);
    if (n === undefined) this.names.set(o, n = ++this.named);
    return n;
  }

  // ---------------------------------------------------------------- strikes

  /** Every frame while a further press of `hero` is on its way, or (with `heldMs`) while an R is held back. `drawn`: the hero's own drawing shows the blow. */
  strike(cast: UltimateCast, hero: StepHero, time: number, heldMs?: number, drawn = false, art: Draw | null = stepDrawing(hero.id, hero.form, hero.snake, cast.stage ?? 2), light?: Look): void {
    const fx = this.fx, lk = light ?? ultLook(hero.id, hero.form, hero.profile), low = fx.reducedStrikeFx, it = this.held(cast);
    if (heldMs === undefined && time > cast.spec.windup + .36) return;
    const power = heldMs === undefined ? undefined : chargePower(heldMs);
    if (heldMs !== undefined && holds(hero.id, hero.form)) it.shape.idle = 0;
    else if (heldMs === undefined && hero.snake && art) this.python(it, hero, cast.origin, cast.target, time, cast.spec.windup);
    else if (art && !drawn) it.shape.draw(art, lk, cast, hero.ground, power === undefined ? time : this.time, hero.source, low, hero.facing, power);
    if (heldMs !== undefined) {
      const full = heldMs >= CHARGE.fullMs, gold = chargePerfect(heldMs), p = hero.position;
      this.tag(`${this.name(cast)}g`, p.x, hero.ground + .1, p.z, 1.7 + .5 * power!, Badge.Gauge, 0, gold ? 0xffd24a : lk.mid, gold ? 0xffffff : lk.hot,
        full ? 1 : power!, hero.foe);
      (it.simmer ??= new Simmer(fx.moves, true)).tick(this.spot(hero), hero.height, hero.source, full ? 1 : power!, min(.1, max(0, this.time - it.last)));
      it.last = this.time;
      return;
    }
    it.simmer?.end();
    if (!it.begun) {
      it.begun = true;
      if (!drawn) this.start(cast, hero, lk, !!light);
    }
    // Rushes leave a short trail of the hero itself.
    const s = cast.spec;
    if (!low && s.motion === 'dash' && time < s.windup && time >= it.trail && Math.hypot(cast.target.x - cast.origin.x, cast.target.z - cast.origin.z) > 3) {
      it.trail = time + max(.06, s.windup * .3);
      this.doubles.leave(hero.root, lk.mid, lk.hot, .3);
    }
  }

  private held(cast: UltimateCast): Shown {
    let it = this.shown.get(cast);
    if (!it) {
      const shape = this.shapes.pop() ?? new StepShape();
      this.group.add(shape.group);
      this.shown.set(cast, it = { shape, cast, trail: 0, begun: false, since: this.time, last: this.time });
    }
    return it;
  }

  /** A thing by itself, for as long as it is drawn every frame; with `size` it hangs at `source`. */
  show(cast: UltimateCast, art: Draw, hero: StepHero, time: number, source = hero.source, facing = hero.facing, size?: number, light?: Look): void {
    this.held(cast).shape.draw(art, light ?? ultLook(hero.id, hero.form, hero.profile), cast, hero.ground, time, source, this.fx.reducedStrikeFx, facing, size);
  }

  /** `calm`: one of many strikes in a row, which takes off with less light than an R. */
  private start(cast: UltimateCast, hero: StepHero, lk: Look, calm = false): void {
    const { origin: o, target: q, spec: s } = cast, fx = this.fx, L = fx.ultimateArt.ult.layers, P = fx.ultimateArt.ult.particles, g = hero.ground;
    const yaw = Math.atan2(q.x - o.x, q.z - o.z), life = s.windup + .06;
    if (s.shape === 'line' || s.shape === 'cone') {
      const len = Math.hypot(q.x - o.x, q.z - o.z);
      L.decal(Decal.Scar, (o.x + q.x) / 2, g, (o.z + q.z) / 2, len / 2, len / 2, life, lk.mid, .5, 0, 0, Math.atan2(q.z - o.z, q.x - o.x));
    } else for (const a of [q, ...(cast.also ?? []).slice(0, 4)])
      L.decal(Decal.Glyph, a.x, g, a.z, s.radius * .62, s.radius * .92, life, lk.mid, .95, GLYPH_OF[lk.el], 1.6);
    if (s.motion !== 'cast') {
      L.decal(Decal.Shock, o.x, g, o.z, .4, calm ? 2.3 : 3.4, .34, calm ? lk.mid : lk.hot, calm ? .85 : 1.1);
      L.card(Card.AirRing, o.x + sin(yaw) * .7, g + 1.3, o.z + cos(yaw) * .7, .4, 1.9, .28, calm ? lk.mid : lk.hot, 1.2, 1, yaw, 0);
      P.smokePuffs(o.x, g + .2, o.z, calm ? 0xd9d5cc : lk.smoke, calm ? 4 : 5, .8, 1.4, calm ? 2 : 2.4, .6, calm ? .3 : .4, .4);
    }
    P.flash(hero.source.x, hero.source.y, hero.source.z, lk.hot, calm ? 1.1 : 1.7, .09, calm ? 1 : 1.5);
  }

  /** The blow lands. */
  land(cast: UltimateCast, hero: StepHero, plan: StepPlan): void {
    const fx = this.fx, { id, form, profile, ground } = hero, lk = ultLook(id, form, profile), s = cast.spec, q = cast.target;
    const yaw = Math.atan2(q.x - cast.origin.x, q.z - cast.origin.z);
    const spots = (cast.also ?? []).slice(0, 4);
    if (plan.kind === 'mark' || plan.kind === 'chain' || plan.kind === 'recall') {
      if (s.shape === 'line') {
        const len = Math.hypot(q.x - cast.origin.x, q.z - cast.origin.z), n = min(3, 1 + Math.floor(len / 9));
        for (let i = 1; i <= n; i++) this.pop(cast.origin.x + (q.x - cast.origin.x) * i / n, cast.origin.z + (q.z - cast.origin.z) * i / n, hero, lk, s.radius * (.7 + .3 * i / n), yaw);
      } else this.pop(q.x, q.z, hero, lk, s.radius, yaw);
    } else ultimatePulse(fx, id, profile, cast, 1, ground, true, form);
    for (const a of spots) this.pop(a.x, a.z, hero, lk, s.radius, yaw);
    if (plan.kind === 'throw') {
      // Where a hero has been thrown to the floor.
      const L = fx.ultimateArt.ult.layers;
      for (const a of [q, ...spots]) {
        L.scorch(Scorch.Cracks, a.x, ground, a.z, 2.2, 2.6, 0x0d0a10, .85);
        L.decal(Decal.Cracks, a.x, ground, a.z, 1.2, 2.6, .8, lk.mid, 1.1);
        fx.spawnRockDebris(point.set(a.x, ground, a.z), fx.reducedStrikeFx ? 4 : 9, lk.mid, .8);
      }
    }
  }

  /** A blow of the hero's own kind, small enough for five of them at once. */
  pop(x: number, z: number, hero: StepHero, lk: Look, r: number, yaw: number, power = 4): void {
    const fx = this.fx, L = fx.ultimateArt.ult.layers, P = fx.ultimateArt.ult.particles, g = hero.ground, low = fx.reducedStrikeFx;
    const y = g + 1.3, n = low ? .5 : 1;
    L.decal(Decal.Shock, x, g, z, .4, r * 1.12, .4, lk.hot, 1.15);
    L.decal(Decal.Glow, x, g, z, r * .5, r * .85, .5, lk.mid, .55);
    fx.strikes.burst(hero.id, hero.profile, point.set(x, y, z), yaw, 1, power, low, power > 3 ? 'finish' : 'hit');
    switch (lk.el) {
      case 'slash': case 'crimson': case 'claw':
        for (let i = 0; i < 3; i++) L.card(lk.el === 'claw' ? Card.Claw : Card.Crescent, x, y + .1 * i, z, r * .3, r * .72, .34, i % 2 ? lk.hot : lk.mid, 1.3, .55, yaw + (i - 1) * 1.1, (i - 1) * .5, i * .04);
        L.decal(lk.el === 'claw' ? Decal.Claw : Decal.Scar, x, g, z, r * .6, r * .75, 1.2, lk.mid, 1, 1, 0, yaw + .8);
        break;
      case 'ice': case 'soul':
        P.shards(x, y, z, lk.hot, 12 * n, 9, .8);
        L.scorch(Scorch.Frost, x, g, z, r * .8, 2.4, lk.mid, .7);
        break;
      case 'fire': case 'plasma': case 'phoenix': case 'magma': case 'star':
        L.card(Card.Pillar, x, g, z, r * .16, r * .32, .5, lk.mid, 1.1, 5);
        P.embers(x, g + .3, z, lk.mid, 14 * n, r * .5);
        L.scorch(Scorch.Burn, x, g, z, r * .7, 2.2, lk.smoke, .7);
        break;
      case 'thunder': case 'storm': case 'dragon': case 'cyborg': case 'light': case 'room': {
        const top = new THREE.Vector3(x + .8, g + 13, z - .6);
        fx.spawnSimplexLightningBolt(top, new THREE.Vector3(x, g + .2, z), { colorHex: lk.mid, coreHex: 0xffffff, segments: 13, displacement: 1, width: .36, duration: .26, branches: low ? 0 : 2 });
        L.decal(Decal.Cracks, x, g, z, r * .4, r * .8, .6, lk.mid, 1.1);
        break;
      }
      case 'petal': case 'heart': case 'mochi':
        L.card(lk.el === 'heart' ? Card.Heart : Card.Comic, x, y, z, r * .2, r * .6, .36, lk.mid, 1.2);
        for (let i = 0; i < 12 * n; i++) {
          const a = i * 2.4, w = 3 + (i % 4);
          P.emit(FxShape.Shard, x, y, z, cos(a) * w, 2.5 + (i % 3), sin(a) * w, .8, .22, .1, i % 3 ? lk.mid : lk.hot, { gravity: 5, drag: 1.4, intensity: 1.1 });
        }
        break;
      default:
        L.card(Card.Comic, x, y, z, r * .2, r * .62, .3, lk.hot, 1.1);
        L.decal(Decal.Cracks, x, g, z, r * .4, r * .85, .8, lk.mid, .9);
        L.scorch(Scorch.Cracks, x, g, z, r * .6, 2, 0x0d0a10, .6);
        P.sparks(x, y, z, lk.hot, 14 * n, 11, .42);
    }
  }

  // ---------------------------------------------------------------- what stays

  /** Every frame for each visible hero; `marked` are the heroes its R has hit. */
  hero(key: object, h: StepHero, v: StepView | null | undefined, marked: StepBody[], dt: number): void {
    let mind = this.minds.get(key);
    if (!v) {
      if (mind) {
        mind.double?.end();
        this.minds.delete(key);
        const zone = this.zones.get(key);
        if (zone) zone.spent = true;
      }
      return;
    }
    const plan = viewPlan(h.id, v), lk = ultLook(h.id, h.form, h.profile), low = this.fx.reducedStrikeFx, p = h.position;
    if (!mind) this.minds.set(key, mind = { pressed: v.p, rest: v.s, x: p.x, z: p.z, anchored: false });
    mind.rest = Math.abs(mind.rest - v.s) > .28 ? v.s : max(0, mind.rest - dt);
    const rest = v.of > 0 ? min(1, mind.rest / v.of) : 0, ready = v.s > 0 && h.own;

    if (v.p > mind.pressed) {
      mind.pressed = v.p;
      if (plan.kind === 'swap' && v.p === 1) this.shambles(mind.x, mind.z, p.x, p.z, h, lk);
      if (plan.kind === 'guard') this.fx.moves.shield(this.spot(h), h.height);
    }
    mind.x = p.x;
    mind.z = p.z;

    if (plan.zone && v.x !== undefined && v.z !== undefined && v.p < (plan.kind === 'swap' ? 2 : 1)) {
      const at = plan.zone.own ? p : plan.zone.follows && marked[0] ? marked[0].position : { x: v.x, z: v.z };
      this.zone(key, at.x, h.ground, at.z, plan.zone.radius, zoneKind[lk.el], lk.mid, lk.hot, rest, h.foe, ready);
    } else {
      const zone = this.zones.get(key);
      if (zone && v.p) zone.spent = true;
    }

    if (v.g) {
      const id = `${this.name(key)}w`;
      this.tag(id, p.x, h.ground + .11, p.z, 1.75, Badge.Ward, 0, lk.mid, lk.hot, 1, h.foe);
    }

    if (!v.p) for (const m of marked) {
      const id = `${this.name(key)}:${this.name(m.key)}`, a = m.position;
      if (plan.kind === 'mark') {
        const ripe = min(1, max(0, v.of - mind.rest) / 1.4);
        this.tag(`${id}s`, a.x, m.ground + a.y + m.height + 1.55, a.z, .62, Badge.Sigil, sealEmblem[lk.el], lk.mid, lk.hot, ripe, h.foe);
        this.tag(`${id}o`, a.x, m.ground + .1, a.z, 1.5, Badge.Orbit, 0, lk.mid, lk.hot, ripe, h.foe);
      } else if (plan.kind === 'chase') {
        if (h.own || m.own) this.tag(`${id}c`, a.x, m.ground + .1, a.z, 1.65, Badge.Sight, 0, lk.mid, lk.hot, rest, h.foe);
      } else if (plan.kind === 'throw') {
        this.tag(`${id}h`, a.x, m.ground + .1, a.z, 1.5, Badge.Held, 0, lk.mid, lk.hot, rest, h.foe);
        this.link(h.source, a.x, m.ground + a.y + m.height * .55, a.z, lk, low);
      }
    }

    // A weapon that waits to be called back, or the body a soul has left behind.
    if ((plan.kind === 'recall' || plan.kind === 'bend') && v.x !== undefined && v.z !== undefined && !v.p) {
      if (plan.self) {
        if (!mind.anchored) mind.double = this.doubles.leave(h.root, lk.mid, lk.hot, v.of + .5, true, { x: v.x, z: v.z });
      } else {
        mind.waiting ??= { origin: { x: p.x, z: p.z }, target: { x: v.x, z: v.z }, spec: { ...plan.strikes[0], range: 1 }, stage: 2 };
        this.wait(mind.waiting, h, lk, max(mind.rest, v.of) + 1);
      }
      this.tag(`${this.name(key)}a`, v.x, h.ground + .1, v.z, 1.7, Badge.Orbit, 0, lk.mid, lk.hot, rest, h.foe);
      mind.anchored = true;
    }
  }

  /** Where the next press of the player's own R would land, and the way there. */
  aim(v: StepPreview, h: StepHero, heightAt: (x: number, z: number) => number): void {
    const { cast, spot } = v, name = this.name(h.root);
    this.nextSeen = true;
    let n = 0;
    if (cast) {
      const s = cast.spec, spots = s.shape === 'line' || s.shape === 'cone' ? [cast.target] : [cast.target, ...(cast.also ?? []).slice(0, 4)];
      for (const q of spots) {
        let m = this.next[n];
        if (!m) {
          this.next.push(m = new Mark());
          m.mesh.material.depthTest = true;
          m.mesh.renderOrder = 3;
          this.group.add(m.mesh);
        }
        m.set(s, cast.origin, q, heightAt(q.x, q.z), AIM);
        m.tick(this.time);
        n++;
      }
    }
    for (let i = n; i < this.next.length; i++) this.next[i].mesh.visible = false;
    if (spot) this.tag(`${name}n`, spot.x, heightAt(spot.x, spot.z) + .12, spot.z, 1.5, Badge.Orbit, 0, AIM, AIM_HOT, .98, false);
    for (const w of v.ways) this.way(w.from.x, heightAt(w.from.x, w.from.z), w.from.z, w.to.x, heightAt(w.to.x, w.to.z), w.to.z, w.high);
  }

  /** A dashed way that runs towards its end. */
  way(ax: number, ay: number, az: number, bx: number, by: number, bz: number, high: number): void {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 1.2) return;
    const sx = -dz / len, sz = dx / len, top = min(high, len * .3), dashes = max(2, Math.round(len / 1.5));
    this.linked = true;
    this.links.grid(dashes * 6, 1, (u, v1) => {
      const on = (u * dashes - this.time * 2.4) % 1, k = on < 0 ? on + 1 : on;
      const w = (v1 - .5) * .42 * (1 - .55 * k), rise = .22 + 4 * top * u * (1 - u);
      this.links.vertex(ax + dx * u + sx * w, ay + (by - ay) * u + rise, az + dz * u + sz * w, k < .2 ? AIM_HOT : AIM,
        k < .58 ? .8 * min(1, u * 7, (1 - u) * 7) : 0);
    });
  }

  /** The weapon itself lies where the R ended. */
  private wait(cast: UltimateCast, h: StepHero, lk: Look, stay: number): void {
    const it = this.held(cast), left = leftOf(h.id, h.form);
    it.begun = true;
    if (h.snake) { this.python(it, h, cast.target, null, this.time - it.since); return; }
    if (left) {
      const { x, z } = cast.target, at = { x, y: this.floor(x, z, h), z };
      (it.remains ??= new Remains(this.fx.moves, left)).tick(this.spot(h), h.height, at, h.source, stay, min(.1, max(0, this.time - it.last)));
      it.last = this.time;
      if (it.remains.whole) { it.shape.idle = 0; return; }
    }
    point.set(cast.target.x, h.ground + 1.1 + .12 * sin(this.time * 4), cast.target.z);
    const from = { x: cast.target.x - (cast.target.x - h.position.x) * .01, z: cast.target.z - (cast.target.z - h.position.z) * .01 };
    cast.origin.x = from.x;
    cast.origin.z = from.z;
    it.shape.draw(stepDrawing(h.id, h.form, h.snake, 2), lk, cast, h.ground, .4, point, true, Math.atan2(h.position.x - cast.target.x, h.position.z - cast.target.z), .42);
  }

  /**
   * The Snakeman's fist over `at`, held there at the end of an arm of hardened Haki. With `to` it turns in the air and strikes there:
   * `time` seconds after the press, the blow falling at `span`.
   */
  private python(it: Shown, h: StepHero, at: { x: number; z: number }, to: { x: number; z: number } | null, time: number, span = 0): void {
    const { joints: J, bend, fists } = this, s = h.source, k = min(1.7, max(.9, h.height / 2.6)), dx = at.x - s.x, dz = at.z - s.z, far = max(.6, Math.hypot(dx, dz)), ax = dx / far, az = dz / far;
    const side = min(1.9, .7 + far * .16) * k, low = this.floor(at.x, at.z, h), wait = low + 2.9 * k + (to ? 0 : .05 * k * sin(time * 5));
    it.shape.idle = 0;
    // Out, ahead, back in and up: the fist hangs over the place like a hammer.
    J[0].copy(s);
    J[1].set(s.x - az * side, s.y, s.z + ax * side);
    J[2].set(at.x - ax * .95 * k - az * side, s.y, at.z - az * .95 * k + ax * side);
    J[3].set(at.x - ax * .95 * k, s.y, at.z - az * .95 * k);
    J[4].set(J[3].x, wait, J[3].z);
    J[5].set(at.x, wait, at.z);
    let n = 6;
    if (to) {
      J[5].set(to.x, wait, to.z);
      J[6].set(to.x, this.floor(to.x, to.z, h) + .75 * k, to.z);
      n = 7;
    }
    bend.set(J, n, 0);
    const back = to ? ease((time - span) / .34) : 0, turn = to ? bend.bends[3] + .95 * k : bend.length;
    const tip = !to ? turn * ease(time / .24 + .3) : time < span ? turn + (bend.length - turn) * ease(time / span) ** 1.6 : bend.length * (1 - back);
    if (tip < .5 || this.raised >= 4) return;
    this.arms.forge(bend, 0, tip, .27 * k * (1 - .4 * back));
    bend.at(tip, head);
    const size = 1.75 * k * (1 - .45 * back) * (to && time < span + .1 ? 1.15 : 1);
    fists.setMatrixAt(this.raised++, place.compose(head, this.arms.fist, look.setScalar(size)));
    fists.instanceMatrix.needsUpdate = true;
  }

  private floor(x: number, z: number, h: StepHero): number { return this.fx.floorAt?.(x, z) ?? h.ground; }

  /** Where this hero stands (or `x`, `z`), for the drawing kit. */
  private spot(h: StepHero, x = h.position.x, z = h.position.z) {
    return { id: h.id, form: h.form, snake: h.snake, tint: h.tint, floor: this.fx.floorAt, at: { x, y: h.ground + h.position.y, z }, yaw: h.facing };
  }

  /** Two bodies have traded places. */
  shambles(ax: number, az: number, bx: number, bz: number, h: StepHero, lk: Look): void {
    for (const [x, z] of [[ax, az], [bx, bz]]) this.fx.moves.step({ ...this.spot(h, x, z), gone: true });
    this.doubles.leave(h.root, lk.mid, lk.hot, .4, false, { x: ax, z: az });
  }

  /** The double a decoy leaves where the hero stood. */
  double(cast: UltimateCast, h: StepHero): void {
    const lk = ultLook(h.id, h.form, h.profile);
    this.doubles.leave(h.root, lk.mid, lk.hot, cast.spec.windup + .12, true, cast.origin);
  }

  /** A strand between the hero and somebody it holds in the air. */
  link(from: THREE.Vector3, x: number, y: number, z: number, lk: Look, low: boolean): void {
    const f = this.links;
    this.linked = true;
    const dx = x - from.x, dz = z - from.z, len = Math.hypot(dx, dz) || 1, sx = -dz / len, sz = dx / len;
    for (let i = 0; i < (low ? 1 : 3); i++) f.grid(16, 2, (u, v, j) => {
      const a = i * 2.1 + u * 9 - this.time * 9, w = .22 * sin(PI * u) * (i ? 1 : .3), e = (v - .5) * (i ? .16 : .34) * (1.2 - .4 * sin(PI * u));
      f.vertex(from.x + dx * u + sx * (cos(a) * w + e), from.y + (y - from.y) * u + sin(a) * w + sin(PI * u) * min(1.4, len * .1), from.z + dz * u + sz * (cos(a) * w + e),
        j === 1 ? lk.hot : lk.mid, j === 1 ? .9 : .2);
    });
    // A loop turns around whoever hangs there.
    for (let k = 0; k < (low ? 1 : 2); k++) f.grid(20, 2, (u, v, j) => {
      const a = u * TAU + this.time * 4, r = .95 + .1 * v;
      f.vertex(x + cos(a) * r, y + (k ? .35 : -.35) + .18 * sin(a + k * 2) + (v - .5) * .16, z + sin(a) * r, j === 1 ? lk.hot : lk.mid, j === 1 ? .85 : .2);
    });
  }

  zone(key: object, x: number, y: number, z: number, radius: number, kind: number, mid: number, hot: number, rest: number, foe: boolean, ready: boolean): void {
    let it = this.zones.get(key);
    if (!it) {
      const pic = this.zonePool.pop() ?? new ZonePicture();
      this.group.add(pic.group);
      this.zones.set(key, it = { pic, x, y, z, radius, kind, mid, hot, fade: 0, rest, foe, ready, blow: 0, spent: false, seen: true });
    }
    // Zones that follow a hero glide; the others stay put.
    const far = Math.hypot(x - it.x, z - it.z), k = far > 6 ? 1 : .35;
    it.x += (x - it.x) * k;
    it.z += (z - it.z) * k;
    it.y = y;
    Object.assign(it, { radius, kind, mid, hot, rest, foe, ready, seen: true, spent: false, blow: 0 });
  }

  tag(id: string, x: number, y: number, z: number, size: number, kind: number, emblem: number, mid: number, hot: number, fill: number, foe: boolean): void {
    let it = this.tags.get(id);
    if (!it) {
      const pic = this.tagPool.pop() ?? new BadgePicture();
      this.group.add(pic.mesh);
      this.tags.set(id, it = { pic, x, y, z, size, kind, emblem, mid, hot, fade: 0, fill, foe, seen: true });
    }
    Object.assign(it, { x, y, z, size, kind, emblem, mid, hot, fill, foe, seen: true });
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    for (const [cast, it] of this.shown) {
      if ((it.shape.idle += dt) < .12) continue;
      it.simmer?.end();
      it.remains?.end();
      it.shape.group.removeFromParent();
      this.shown.delete(cast);
      this.shapes.push(it.shape);
    }
    for (const [key, it] of this.zones) {
      it.fade = it.seen ? min(1, it.fade + dt * 4) : max(0, it.fade - dt * (it.spent ? 3.4 : 5));
      if (!it.seen && it.spent) it.blow = min(1, it.blow + dt * 6);
      it.seen = false;
      it.pic.set(it.x, it.y, it.z, it.radius, it.kind, it.mid, it.hot, t, it.fade, it.rest, it.foe, it.ready, it.blow, this.fx.reducedStrikeFx);
      if (it.fade > 0) continue;
      it.pic.group.removeFromParent();
      this.zones.delete(key);
      this.zonePool.push(it.pic);
    }
    for (const [id, it] of this.tags) {
      it.fade = it.seen ? min(1, it.fade + dt * 9) : max(0, it.fade - dt * 7);
      it.seen = false;
      it.pic.set(it.x, it.y, it.z, it.size, it.kind, it.emblem, it.mid, it.hot, t, it.fade, it.fill, it.foe);
      if (it.fade > 0) continue;
      it.pic.mesh.removeFromParent();
      this.tags.delete(id);
      this.tagPool.push(it.pic);
    }
    this.nextFade = this.nextSeen ? min(1, this.nextFade + dt * 8) : max(0, this.nextFade - dt * 10);
    this.nextSeen = false;
    for (const m of this.next) {
      m.strength = .9 * this.nextFade;
      if (this.nextFade <= 0) m.mesh.visible = false;
    }
    const f = this.links as StrikeSurface & { n: number; k: number };
    if (this.linked) f.upload();
    else f.mesh.visible = false;
    this.linked = false;
    f.n = f.k = 0;
    this.arms.end();
    this.arms.begin(this.time);
    this.fists.count = this.raised;
    this.fists.visible = this.raised > 0;
    this.raised = 0;
    this.doubles.update(dt);
  }

  clear(): void {
    for (const it of this.shown.values()) { it.remains?.end(); it.shape.dispose(); }
    for (const it of this.shapes) it.dispose();
    for (const it of this.zones.values()) it.pic.dispose();
    for (const it of this.zonePool) it.dispose();
    for (const it of this.tags.values()) it.pic.dispose();
    for (const it of this.tagPool) it.dispose();
    this.shown.clear();
    this.zones.clear();
    this.tags.clear();
    this.minds.clear();
    this.shapes.length = this.zonePool.length = this.tagPool.length = 0;
    for (const m of this.next) m.dispose();
    this.next.length = 0;
    this.nextFade = 0;
    this.doubles.clear();
  }

  dispose(): void {
    this.clear();
    this.links.geo.dispose();
    this.links.mesh.material.dispose();
    this.arms.dispose();
    // The fist itself belongs to all of them.
    this.fists.material.dispose();
    this.fists.dispose();
    this.group.removeFromParent();
  }
}
