import * as THREE from 'three';
import type { FighterId } from '../../../shared/economyCatalog';
import type { FormSyncProfile } from '../FormSyncProfiles';
import { FxShape, type FxShapeId, type ImpactParticles } from './ImpactParticles';
import { Card, Decal, Glyph, Scorch, UltLayers } from './ultLayers';
import { ultLook } from './ultThemes';

/**
 * Rift "moment" effects, styled per hero:
 *  - recall: a persistent channel per hero (rune circle that fills with progress, rising motes,
 *    the hero's motif, final charge), then a departure column and an arrival seal at base;
 *  - hero kill: finisher burst at the victim in the killer's style (bigger for multi-kill,
 *    first blood, shutdown);
 *  - boss slain: the monster dissolves into energy that streams into the killer and allies,
 *    then a team-coloured buff halo follows each of them for a moment;
 *  - tower / nexus destroyed: collapse shock, debris, smoke column, cracks, embers.
 *
 * No bloom in the MOBA view, so everything is additive with hot white cores. One private
 * `UltLayers` (3 instanced draw calls, hidden when idle) plus the shared `ImpactParticles`
 * field; fixed slot arrays, no allocation per frame.
 */
type Look = ReturnType<typeof ultLook>;
type El = Look['el'];

const TAU = Math.PI * 2;
const WHITE = 0xffffff;
const ALLY = 0x38bdf8;
const ENEMY = 0xff4d4d;

const GLYPH: Record<El, number> = {
  rubber: Glyph.Sun, nika: Glyph.Sun, slash: Glyph.Runes, crimson: Glyph.Fracture, fire: Glyph.Sun,
  plasma: Glyph.Sun, phoenix: Glyph.Rose, magma: Glyph.Fracture, ice: Glyph.Snow, soul: Glyph.Snow,
  light: Glyph.Runes, thunder: Glyph.Fracture, storm: Glyph.Spiral, quake: Glyph.Fracture, galaxy: Glyph.Sun,
  buddha: Glyph.Rose, water: Glyph.Spiral, dark: Glyph.Spiral, venom: Glyph.Spiral, string: Glyph.Runes,
  petal: Glyph.Rose, heart: Glyph.Heart, smoke: Glyph.Spiral, mochi: Glyph.Rose, gravity: Glyph.Spiral,
  claw: Glyph.Claw, room: Glyph.Room, cyborg: Glyph.Runes, star: Glyph.Sun, dragon: Glyph.Fracture,
};
/** Mote shape rising through the recall channel. */
const MOTE: Record<El, FxShapeId> = {
  rubber: FxShape.Ember, nika: FxShape.Ember, slash: FxShape.Spark, crimson: FxShape.Spark, fire: FxShape.Ember,
  plasma: FxShape.Ember, phoenix: FxShape.Ember, magma: FxShape.Ember, ice: FxShape.Shard, soul: FxShape.Glow,
  light: FxShape.Spark, thunder: FxShape.Spark, storm: FxShape.Spark, quake: FxShape.Shard, galaxy: FxShape.Ember,
  buddha: FxShape.Ember, water: FxShape.Shard, dark: FxShape.Glow, venom: FxShape.Glow, string: FxShape.Spark,
  petal: FxShape.Shard, heart: FxShape.Glow, smoke: FxShape.Glow, mochi: FxShape.Glow, gravity: FxShape.Shard,
  claw: FxShape.Spark, room: FxShape.Spark, cyborg: FxShape.Spark, star: FxShape.Ember, dragon: FxShape.Ember,
};
const SCORCH: Partial<Record<El, number>> = {
  fire: Scorch.Burn, plasma: Scorch.Burn, phoenix: Scorch.Burn, magma: Scorch.Burn, dragon: Scorch.Burn,
  ice: Scorch.Frost, soul: Scorch.Frost, quake: Scorch.Cracks, thunder: Scorch.Cracks, galaxy: Scorch.Cracks,
  crimson: Scorch.Cracks, dark: Scorch.Void, venom: Scorch.Void, gravity: Scorch.Void,
};

interface Channel {
  active: boolean;
  uid: string;
  x: number; y: number; z: number;
  lk: Look;
  light: boolean;
  progress: number;
  lastTick: number;
  nextSeal: number;
  nextMotif: number;
  moteAcc: number;
  pulse: number;
  stage: number;
}
interface Stream {
  active: boolean;
  t: number;
  sx: number; sy: number; sz: number;
  targets: THREE.Vector3[];
  arrived: number;
  lk: Look;
  team: number;
  acc: number;
  nextHalo: number;
}

const MAX_CHANNELS = 12;
const MAX_STREAMS = 2;
const STREAM_TRAVEL = 0.85;
const STREAM_LIFE = 3.4;

export class MobaMomentFx {
  readonly layers = new UltLayers();
  readonly group = this.layers.group;
  low = false;
  private now = 0;
  private readonly channels: Channel[] = [];
  private readonly streams: Stream[] = [];
  private lastTowerX = 1e9;
  private lastTowerZ = 1e9;
  private lastTowerAt = -10;

  constructor(private readonly particles: ImpactParticles) {
    this.group.name = 'MobaMomentFx';
    const lk = ultLook('luffy', 0);
    for (let i = 0; i < MAX_CHANNELS; i++) {
      this.channels.push({
        active: false, uid: '', x: 0, y: 0, z: 0, lk, light: false, progress: 0, lastTick: 0,
        nextSeal: 0, nextMotif: 0, moteAcc: 0, pulse: 0, stage: 0,
      });
    }
    for (let i = 0; i < MAX_STREAMS; i++) {
      this.streams.push({
        active: false, t: 0, sx: 0, sy: 0, sz: 0, targets: [], arrived: 0, lk, team: ALLY, acc: 0, nextHalo: 0,
      });
    }
  }

  static look(id: FighterId | undefined, form = 0, profile?: FormSyncProfile): Look {
    return ultLook(id ?? 'luffy', form, profile);
  }

  // ---------------------------------------------------------------- recall

  /**
   * Call every frame while a visible hero channels recall. `light` = enemy / remote (fewer motes).
   * The channel ends by itself (fizzle) when ticks stop without `recallComplete`.
   */
  tickRecall(uid: string, x: number, y: number, z: number, lk: Look, progress: number, light: boolean): void {
    let ch: Channel | undefined;
    let free: Channel | undefined;
    for (let i = 0; i < MAX_CHANNELS; i++) {
      const c = this.channels[i];
      if (c.active && c.uid === uid) { ch = c; break; }
      if (!c.active && !free) free = c;
    }
    if (!ch) {
      if (!free) return;
      ch = free;
      ch.active = true;
      ch.uid = uid;
      ch.nextSeal = this.now;
      ch.nextMotif = this.now + 0.15;
      ch.moteAcc = 0;
      ch.pulse = 0;
      ch.stage = 0;
      this.recallOpen(x, y, z, lk, light);
    }
    ch.x = x; ch.y = y; ch.z = z;
    ch.lk = lk;
    ch.light = light;
    ch.progress = THREE.MathUtils.clamp(progress, 0, 1);
    ch.lastTick = this.now;
  }

  /** Departure at the channel spot (if it was shown) and arrival seal at base. */
  recallComplete(uid: string, lk: Look, bx: number, by: number, bz: number, showDeparture: boolean, light: boolean): void {
    for (let i = 0; i < MAX_CHANNELS; i++) {
      const c = this.channels[i];
      if (!c.active || c.uid !== uid) continue;
      c.active = false;
      if (showDeparture) this.recallDepart(c.x, c.y, c.z, lk, light);
    }
    this.recallArrive(bx, by, bz, lk, light);
  }

  /** One-shot themed seal (legacy pulse API). */
  recallPulse(x: number, y: number, z: number, lk: Look, progress: number, pulse: number): void {
    this.seal(x, y, z, lk, progress, 0.8, false);
    this.motif(x, y, z, lk, progress, pulse, false);
  }

  private recallOpen(x: number, y: number, z: number, lk: Look, light: boolean): void {
    const L = this.layers, P = this.particles;
    L.decal(Decal.Shock, x, y, z, 2.6, 0.6, 0.45, lk.mid, 1.1);
    P.ring(x, y + 0.3, z, lk.hot, 2.4, 0.5, 0.32, 1.1, 0.7);
    if (!light) P.glow(x, y + 1, z, lk.mid, 2.2, 0.4, 0.7);
  }

  private seal(x: number, y: number, z: number, lk: Look, p: number, life: number, light: boolean): void {
    const L = this.layers;
    const g = GLYPH[lk.el];
    const r = 1.55 + p * 0.55;
    const k = 0.55 + p * 0.85;
    // Main rune circle, a counter-spinning inner ring that "fills" with progress, and a soft pool.
    L.decal(Decal.Glyph, x, y, z, r * 0.96, r, life, lk.mid, k, g, 0.9, this.now * 0.9);
    if (!light) L.decal(Decal.Glyph, x, y, z, r * 0.52, r * 0.55 + p * 0.25, life, lk.hot, 0.35 + p * 0.9, Glyph.Runes, -1.6, -this.now * 1.6);
    L.decal(Decal.Glow, x, y, z, r * 0.9, r * 1.05, life, lk.mid, 0.25 + p * 0.45);
    // Light column grows taller and hotter as the channel completes.
    L.card(Card.Pillar, x, y, z, 0.55 + p * 0.25, 0.7 + p * 0.35, life, lk.mid, 0.35 + p * 0.7, 4 + p * 9);
    if (p > 0.45) L.card(Card.Pillar, x, y, z, 0.16, 0.24, life, WHITE, 0.4 + p, 7 + p * 14);
  }

  private motif(x: number, y: number, z: number, lk: Look, p: number, pulse: number, light: boolean): void {
    const L = this.layers, P = this.particles;
    const mid = lk.mid, hot = lk.hot;
    const yaw = pulse * 1.37;
    const n = (v: number) => (light || this.low ? Math.max(1, Math.ceil(v * 0.45)) : v);
    const cy = y + 1.1;
    switch (lk.el) {
      case 'rubber':
        // Rubber band rings snapping round the hero + straw-hat red/gold swirl.
        L.card(Card.AirRing, x, y + 0.4 + (pulse % 3) * 0.55, z, 0.5, 1.7, 0.42, pulse % 2 ? 0xffd23d : mid, 1.1, 1, yaw, Math.PI / 2);
        P.swirl(x, cy, z, pulse % 2 ? 0xffd23d : mid, n(8), 1.2, 5.5, 0.5);
        break;
      case 'nika':
      case 'star':
        L.card(Card.Comic, x, cy + 0.6, z, 0.4, 1.3, 0.32, WHITE, 0.9);
        P.embers(x, y + 0.3, z, hot, n(8), 1.2, 3.2, 1.0, 0.16);
        break;
      case 'slash':
      case 'crimson':
        // Sword-wind circle: three crescents orbiting at different tilts.
        for (let i = 0; i < 3; i++) {
          L.card(Card.Crescent, x, cy + i * 0.25, z, 0.8, 1.6, 0.36, i === 1 ? hot : mid, 1.2, 0.5, yaw + (i * TAU) / 3, 1.2, i * 0.05);
        }
        P.swirl(x, cy, z, mid, n(8), 1.4, 7, 0.4);
        if (lk.el === 'crimson') P.sparks(x, cy, z, 0x1a0006, n(5), 6, 1, 0, 0.6, 0, 0.14, 0.3, 4, 0.2, 1.1);
        break;
      case 'fire':
      case 'plasma':
        L.card(Card.Pillar, x, y, z, 0.7, 1.0, 0.5, mid, 0.9, 5);
        P.embers(x, y + 0.2, z, mid, n(10), 1.1, 4.2, 0.9, 0.18);
        P.embers(x, y + 0.2, z, hot, n(4), 0.6, 5.0, 0.7, 0.12);
        break;
      case 'phoenix':
        for (const side of [-1, 1]) {
          L.card(Card.Crescent, x, cy + 0.5, z, 0.8, 1.7, 0.45, side < 0 ? mid : 0xffd86b, 1.2, 0.55, yaw + side * 1.2, 0.9);
        }
        P.embers(x, y + 0.2, z, mid, n(8), 1.0, 3.8, 1.0, 0.16);
        P.embers(x, y + 0.2, z, 0xffd86b, n(4), 0.8, 3.0, 0.8, 0.12);
        break;
      case 'magma':
        if (pulse % 2 === 0) L.decal(Decal.Cracks, x, y, z, 1.2, 1.8 + p, 0.9, mid, 1.1, 1);
        P.embers(x, y + 0.1, z, mid, n(9), 1.3, 2.6, 1.1, 0.2);
        if (!light && !this.low) P.smokePuffs(x, y + 0.4, z, lk.smoke, 2, 1.0, 0.8, 2.0, 1.2, 0.45, 1.6);
        break;
      case 'ice':
        // Ice bloom: snowflake glyph + crystals flaring up.
        L.decal(Decal.Glyph, x, y, z, 0.6, 1.4 + p * 0.6, 0.6, hot, 0.8, Glyph.Snow, 0.4);
        P.shards(x, y + 0.2, z, mid, n(7), 4.5, 0.22, 0.6, 6, 1.1);
        break;
      case 'soul':
      case 'smoke':
      case 'mochi':
        if (!light && !this.low) P.smokePuffs(x, y + 0.2, z, lk.smoke, 3, 1.1, 0.9, 2.2, 1.3, 0.35, 1.8);
        P.swirl(x, cy, z, mid, n(7), 1.3, 4, 0.6, 0.15, 0.9);
        break;
      case 'light':
        // Light motes raining down into a laser-thin column.
        L.card(Card.Beam, x, y + 9, z, 0.12, 0.2, 0.25, hot, 1.6, 9 / 0.2, 0, -Math.PI / 2);
        P.sparks(x, y + 6, z, hot, n(8), 14, 0.2, 0, -1, 0, 0.12, 0.35, 0, 0.9, 1.4, 0.06);
        break;
      case 'thunder':
      case 'storm':
      case 'dragon': {
        const a = Math.random() * TAU;
        L.card(Card.Beam, x + Math.cos(a) * 0.9, y + 7, z + Math.sin(a) * 0.9, 0.18, 0.3, 0.12, hot, 1.8, 7 / 0.3, 0, -Math.PI / 2);
        P.sparks(x, y + 0.3, z, mid, n(6), 9, 1, 0, 0.6, 0, 0.12, 0.2, 2);
        if (lk.el !== 'thunder' && !light && !this.low) P.smokePuffs(x, y + 3.5, z, lk.smoke, 2, 1.4, 1.4, 3, 1.4, 0.4, 0.3);
        if (lk.el === 'dragon') L.card(Card.Vortex, x, y, z, 0.6, 1.0, 0.6, mid, 0.6, 4);
        break;
      }
      case 'quake':
      case 'galaxy':
      case 'cyborg':
        L.card(Card.AirRing, x, cy, z, 0.4, 1.8, 0.3, hot, 1.1, 1, yaw, Math.PI / 2);
        if (pulse % 2 === 0) L.decal(Decal.Cracks, x, y, z, 1.0, 1.6, 0.7, mid, 0.9, 2);
        P.shards(x, y + 0.2, z, lk.el === 'cyborg' ? mid : 0xcbd5e1, n(4), 4, 0.2, 0.5, 14, 0.9);
        break;
      case 'buddha':
        L.card(Card.Rays, x, cy + 0.8, z, 0.8, 2.0, 0.45, mid, 0.8);
        P.embers(x, y + 0.2, z, mid, n(7), 1.2, 3, 1.0, 0.16);
        break;
      case 'water':
        L.decal(Decal.Ripple, x, y, z, 0.6, 2.2, 0.8, mid, 1.0);
        P.sparks(x, y + 0.3, z, hot, n(6), 5, 0.4, 0, 1, 0, 0.12, 0.45, 12, 0.5, 1.1);
        break;
      case 'dark':
      case 'venom':
      case 'gravity':
        L.card(Card.Vortex, x, y, z, 0.7, 1.1, 0.55, mid, 0.8, 3.5);
        if (lk.el === 'gravity') P.shards(x, y + 4.5, z, mid, n(4), 3, 0.2, 0.5, 30, -0.4, 1.2);
        else P.swirl(x, cy, z, mid, n(8), 1.5, -5, 0.55);
        break;
      case 'string':
        // Threads drawn from the sky onto the hero.
        for (let i = 0; i < 3; i++) {
          const a = yaw + (i * TAU) / 3;
          L.card(Card.Beam, x + Math.cos(a) * 2.4, y + 7, z + Math.sin(a) * 2.4, 0.05, 0.07, 0.4, i ? mid : hot, 1.6, 7.4 / 0.07,
            Math.atan2(-Math.cos(a), -Math.sin(a)), -1.24);
        }
        break;
      case 'petal':
      case 'heart':
        if (lk.el === 'heart') L.card(Card.Heart, x + Math.cos(yaw) * 0.8, cy + 0.5, z + Math.sin(yaw) * 0.8, 0.2, 0.5, 0.6, mid, 1.1);
        P.shards(x, y + 0.4, z, mid, n(6), 2.5, 0.2, 1.1, -1.5, 0.8, 1.0);
        P.swirl(x, cy, z, hot, n(4), 1.2, 3, 0.6);
        break;
      case 'claw':
        // Geppo air steps: rings stepping upward round the hero.
        L.card(Card.AirRing, x + Math.cos(yaw) * 0.7, y + 0.5 + (pulse % 4) * 0.6, z + Math.sin(yaw) * 0.7, 0.2, 0.75, 0.32, WHITE, 1.2, 1, yaw, Math.PI / 2);
        P.swirl(x, cy, z, mid, n(6), 1.2, 6, 0.35);
        break;
      case 'room':
        // ROOM sphere: rings at several pitches suggest a dome.
        for (let i = 0; i < 3; i++) {
          L.card(Card.AirRing, x, y + 1.0, z, 1.6, 2.0 + p * 0.5, 0.5, i ? mid : hot, 0.7, 1, yaw + (i * Math.PI) / 3, 0.3 + i * 0.4);
        }
        L.decal(Decal.Glyph, x, y, z, 1.8, 2.2 + p * 0.5, 0.6, mid, 0.7, Glyph.Room, 0.3);
        break;
      default:
        P.embers(x, y + 0.2, z, mid, n(7), 1.2, 3, 1.0, 0.16);
        break;
    }
  }

  private recallDepart(x: number, y: number, z: number, lk: Look, light: boolean): void {
    const L = this.layers, P = this.particles;
    const mid = lk.mid, hot = lk.hot;
    // Collapse inward, then a white-hot column shoots up (teleport).
    L.decal(Decal.Shock, x, y, z, 2.8, 0.3, 0.3, mid, 1.3);
    L.card(Card.Pillar, x, y, z, 1.0, 0.25, 0.55, mid, 1.4, 26, 0, 0, 0.12);
    L.card(Card.Pillar, x, y, z, 0.4, 0.08, 0.45, WHITE, 1.9, 40, 0, 0, 0.12);
    L.card(Card.Flare, x, y + 1.2, z, 0.6, 2.6, 0.28, hot, 1.5, 1, 0, 0, 0.12);
    P.flash(x, y + 1.1, z, hot, 3.2, 0.1, 1.8, 0.12);
    P.sparks(x, y + 0.4, z, hot, light ? 6 : 16, 18, 0.25, 0, 1, 0, 0.14, 0.45, -4, 0.9, 1.5, 0.07);
    if (!light) {
      L.decal(Decal.Glyph, x, y, z, 1.8, 2.6, 0.7, mid, 1.3, GLYPH[lk.el], 2.5);
      this.motif(x, y, z, lk, 1, 7, false);
    }
  }

  private recallArrive(x: number, y: number, z: number, lk: Look, light: boolean): void {
    const L = this.layers, P = this.particles;
    const mid = lk.mid, hot = lk.hot;
    // Column lands from the sky, seal stamps outward, embers settle.
    L.card(Card.Beam, x, y + 14, z, 0.6, 0.9, 0.32, mid, 1.5, 14 / 0.9, 0, -Math.PI / 2);
    L.card(Card.Beam, x, y + 14, z, 0.2, 0.3, 0.26, WHITE, 1.9, 14 / 0.3, 0, -Math.PI / 2);
    L.decal(Decal.Shock, x, y, z, 0.6, 4.2, 0.5, mid, 1.3, 0, 0, 0, 0.1);
    L.decal(Decal.Glyph, x, y, z, 2.0, 2.4, 1.1, mid, 1.2, GLYPH[lk.el], -1.2, Math.random() * TAU, 0.08);
    L.decal(Decal.Glow, x, y, z, 1.8, 2.6, 0.9, hot, 0.7, 0, 0, 0, 0.1);
    P.flash(x, y + 1, z, hot, 2.8, 0.09, 1.7, 0.1);
    P.ring(x, y + 0.4, z, hot, 0.6, 4.5, 0.36, 1.2, 0.8, 0.1);
    if (!light) {
      L.card(Card.AirRing, x, y + 0.5, z, 0.5, 3.6, 0.4, WHITE, 1.1, 1, 0, Math.PI / 2, 0.12);
      P.embers(x, y + 2, z, mid, 12, 1.6, -0.6, 1.2, 0.18);
      this.motif(x, y, z, lk, 1, 3, false);
    }
  }

  // ---------------------------------------------------------------- hero kill

  /**
   * Finisher burst at the victim in the killer's style. `tier` 1 = single kill; the caller
   * raises it for multi-kill / first blood / shutdown. `badge` adds the event ring colour.
   */
  heroKill(x: number, y: number, z: number, lk: Look, tier: number, multi: number, badge: number | null): void {
    const L = this.layers, P = this.particles;
    const mid = lk.mid, hot = lk.hot;
    const k = THREE.MathUtils.clamp(tier, 1, 2.2);
    const low = this.low;
    const cy = y + 1.1;
    const yaw = Math.random() * TAU;

    // Hot core + god rays + shock.
    P.flash(x, cy, z, hot, 3.2 * k, 0.1, 1.9);
    P.glow(x, cy, z, mid, 4 * k, 0.5, 0.9);
    L.card(Card.Rays, x, cy + 0.3, z, 1.2 * k, 3.4 * k, 0.55, mid, 1.2);
    L.card(Card.Flare, x, cy, z, 0.5, 2.2 * k, 0.22, WHITE, 1.4);
    L.decal(Decal.Shock, x, y, z, 0.5, 4.5 * k, 0.5, mid, 1.3);
    L.decal(Decal.Glyph, x, y, z, 1.9 * k, 2.3 * k, 1.3, mid, 1.1, GLYPH[lk.el], 1.4);
    const sc = SCORCH[lk.el];
    if (sc !== undefined) L.scorch(sc, x, y, z, 2.2 * k, 3.2, lk.smoke, 0.7);
    // The fallen hero's spirit column, in the killer's colour.
    L.card(Card.Pillar, x, y, z, 0.8 * k, 0.3, 0.75, mid, 1.2, 12 * k, 0, 0, 0.05);
    L.card(Card.Pillar, x, y, z, 0.25 * k, 0.1, 0.6, WHITE, 1.6, 18 * k, 0, 0, 0.05);
    P.sparks(x, cy, z, hot, Math.round(14 * k), 15 * k, 1, 0, 0.4, 0, 0.16, 0.38, 12);

    switch (lk.el) {
      case 'slash':
      case 'crimson':
        L.card(Card.Cross, x, cy + 0.3, z, 1.2 * k, 2.6 * k, 0.4, mid, 1.6, 1, yaw);
        L.card(Card.Crescent, x, cy, z, 1.1, 3 * k, 0.32, hot, 1.5, 0.6, yaw + 0.8, 0.4, 0.06);
        if (lk.el === 'crimson') P.sparks(x, cy, z, 0x14000a, 10, 12, 1, 0, 0.3, 0, 0.2, 0.4, 6, 0.1, 1.3);
        break;
      case 'claw':
        L.card(Card.Claw, x, cy + 0.2, z, 1.1 * k, 2.4 * k, 0.4, mid, 1.6, 1, yaw);
        L.decal(Decal.Claw, x, y, z, 1.5 * k, 2.2 * k, 1.6, mid, 1.1);
        break;
      case 'rubber':
      case 'nika':
      case 'star':
        L.card(Card.Comic, x, cy + 0.6, z, 0.8, 2.6 * k, 0.36, lk.el === 'nika' ? WHITE : 0xffd23d, 1.5);
        L.card(Card.AirRing, x, cy, z, 0.4, 3 * k, 0.4, WHITE, 1.2, 1, 0, Math.PI / 2);
        break;
      case 'fire':
      case 'plasma':
      case 'phoenix':
      case 'magma':
        L.card(Card.Pillar, x, y, z, 1.2 * k, 1.8 * k, 0.7, mid, 1.2, 6);
        P.embers(x, y + 0.4, z, mid, Math.round(18 * k), 2 * k, 5, 1.3, 0.2);
        if (lk.el === 'magma') L.decal(Decal.Cracks, x, y, z, 2 * k, 3 * k, 2.4, mid, 1.3, 1);
        if (!low) P.smokePuffs(x, y + 0.6, z, lk.smoke, 4, 1.6, 1.4, 3.6, 1.5, 0.45, 2);
        break;
      case 'ice':
      case 'soul':
        L.decal(Decal.Glyph, x, y, z, 1.0, 3 * k, 1.4, hot, 1, Glyph.Snow, 0.5);
        P.shards(x, y + 0.5, z, mid, Math.round(16 * k), 9 * k, 0.3, 0.8, 18, 0.8, 1.2);
        if (!low) P.smokePuffs(x, y + 0.3, z, lk.smoke, 3, 1.6, 1.2, 3.2, 1.2, 0.35, 0.6);
        break;
      case 'light':
        L.card(Card.Beam, x, y + 16, z, 0.6, 1.1, 0.3, hot, 1.9, 16 / 1.1, 0, -Math.PI / 2);
        P.sparks(x, y + 0.5, z, hot, 18, 20, 0.5, 0, 0.4, 0, 0.12, 0.3, 4, 0.9, 1.6);
        break;
      case 'thunder':
      case 'storm':
      case 'dragon':
      case 'room':
      case 'cyborg':
        for (let i = 0; i < (low ? 2 : 4); i++) {
          const a = yaw + (i * TAU) / 4;
          L.card(Card.Beam, x + Math.cos(a) * 1.2, y + 11, z + Math.sin(a) * 1.2, 0.25, 0.45, 0.16, i ? mid : WHITE, 1.9,
            11 / 0.45, 0, -Math.PI / 2, i * 0.05);
        }
        if (lk.el === 'room') L.decal(Decal.Glyph, x, y, z, 2.6 * k, 3.2 * k, 1.1, mid, 1, Glyph.Room, -0.8);
        break;
      case 'quake':
      case 'galaxy':
        L.decal(Decal.Cracks, x, y, z, 2.4 * k, 3.6 * k, 2.4, mid, 1.4, 2);
        L.card(Card.AirRing, x, cy, z, 0.6, 3.6 * k, 0.4, hot, 1.3, 1, yaw, 0);
        P.shards(x, y + 0.3, z, 0xcbd5e1, Math.round(10 * k), 10, 0.3, 0.7, 24, 0.8, 0.9);
        break;
      case 'dark':
      case 'venom':
      case 'gravity':
        L.card(Card.Vortex, x, y, z, 1.2 * k, 0.4, 0.8, mid, 1.1, 4);
        L.decal(Decal.Shock, x, y, z, 4 * k, 0.6, 0.6, mid, 1.1, 0, 0, 0, 0.1);
        if (!low) P.smokePuffs(x, y + 0.4, z, lk.smoke, 4, 1.4, 1.2, 3.4, 1.4, 0.55, 1.2);
        break;
      case 'string':
        for (let i = 0; i < 5; i++) {
          const a = yaw + (i * TAU) / 5;
          L.card(Card.Beam, x + Math.cos(a) * 3.5, y + 7, z + Math.sin(a) * 3.5, 0.06, 0.08, 0.5, i % 2 ? mid : hot, 1.8,
            7.8 / 0.08, Math.atan2(-Math.cos(a), -Math.sin(a)), -1.1, i * 0.03);
        }
        break;
      case 'petal':
      case 'heart':
      case 'mochi':
      case 'buddha':
      case 'water':
      case 'smoke':
        if (lk.el === 'heart') {
          for (let i = 0; i < 4; i++) {
            const a = yaw + (i * TAU) / 4;
            L.card(Card.Heart, x + Math.cos(a) * 1.4, cy + 0.4, z + Math.sin(a) * 1.4, 0.3, 0.8, 0.7, mid, 1.3, 1, 0, 0, i * 0.04);
          }
        } else if (lk.el === 'water') {
          L.decal(Decal.Ripple, x, y, z, 1, 4.5 * k, 1, mid, 1.2);
        } else if (lk.el === 'buddha') {
          L.card(Card.Rays, x, cy + 1, z, 1.6, 4.4 * k, 0.7, 0xffd23d, 1.2, 1, 0, 0, 0.06);
        }
        P.shards(x, y + 0.6, z, mid, Math.round(12 * k), 5, 0.24, 1.2, 2, 0.9, 1.1);
        break;
    }

    // Extra concentric rings per multi-kill, plus the event badge ring (first blood / shutdown).
    const rings = Math.min(4, Math.max(0, multi - 1));
    for (let i = 0; i < rings; i++) {
      L.decal(Decal.Shock, x, y, z, 0.6, (3.6 + i * 1.3) * k, 0.55, i % 2 ? hot : mid, 1.2, 0, 0, 0, 0.1 + i * 0.09);
      P.ring(x, cy, z, i % 2 ? WHITE : mid, 0.6, (3 + i) * k, 0.3, 1.1, 0.8, 0.1 + i * 0.09);
    }
    if (badge !== null) {
      L.decal(Decal.Shock, x, y, z, 0.5, 6 * k, 0.65, badge, 1.5, 0, 0, 0, 0.06);
      L.card(Card.AirRing, x, cy, z, 0.6, 4.5 * k, 0.5, badge, 1.3, 1, 0, Math.PI / 2, 0.08);
      P.embers(x, y + 0.5, z, badge, 14, 2.2, 3.5, 1.2, 0.18);
    }
  }

  // ---------------------------------------------------------------- boss capture

  /**
   * Boss dissolves at (x, z) and streams to `targets` (the killer first, then allies).
   * Target vectors are read live every frame (pass the heroes' rig.root.position references).
   */
  bossCapture(x: number, y: number, z: number, monsterHex: number, lk: Look, team: number, targets: THREE.Vector3[]): void {
    const L = this.layers, P = this.particles;
    const low = this.low;
    const cy = y + 2.2;
    // Dissolve: implosion ring, vortex, rising shards, big hot core.
    P.flash(x, cy, z, WHITE, 6, 0.14, 2);
    P.glow(x, cy, z, monsterHex, 8, 0.9, 1);
    L.decal(Decal.Shock, x, y, z, 9, 0.8, 0.7, monsterHex, 1.4);
    L.decal(Decal.Shock, x, y, z, 0.6, 10, 0.7, lk.mid, 1.3, 0, 0, 0, 0.62);
    L.decal(Decal.Glyph, x, y, z, 4.5, 5.5, 2.2, team, 1.2, GLYPH[lk.el], 0.7);
    L.card(Card.Vortex, x, y, z, 3, 0.6, 1.1, monsterHex, 1.2, 3.5);
    L.card(Card.Pillar, x, y, z, 2.4, 0.4, 1.0, monsterHex, 1.3, 9);
    L.card(Card.Pillar, x, y, z, 0.6, 0.2, 0.9, WHITE, 1.8, 24, 0, 0, 0.6);
    L.card(Card.Rays, x, cy + 1, z, 2, 7, 0.9, lk.mid, 1.3, 1, 0, 0, 0.6);
    P.shards(x, y + 0.6, z, monsterHex, 26, 8, 0.32, 1.2, -2, 1.2, 1.2);
    P.sparks(x, cy, z, lk.hot, 24, 18, 1, 0, 0.3, 0, 0.16, 0.5, 8, 0.85, 1.4, 0.05);
    if (!low) P.smokePuffs(x, y + 0.5, z, 0x1e293b, 6, 3, 2, 5, 1.8, 0.5, 1.5, 0.3);

    if (targets.length === 0) return;
    const s = this.streams.find((v) => !v.active) ?? this.streams[0];
    s.active = true;
    s.t = 0;
    s.sx = x; s.sy = cy; s.sz = z;
    s.targets = targets.slice(0, 5);
    s.arrived = 0;
    s.lk = lk;
    s.team = team;
    s.acc = 0;
    s.nextHalo = 0;
  }

  private updateStream(s: Stream, dt: number): void {
    s.t += dt;
    if (s.t >= STREAM_LIFE) { s.active = false; return; }
    const P = this.particles, L = this.layers;
    const lk = s.lk;
    const flowing = s.t < STREAM_TRAVEL + 0.5;
    if (flowing) {
      s.acc += dt * (this.low ? 40 : 90);
      while (s.acc >= 1) {
        s.acc -= 1;
        const ti = (Math.random() * s.targets.length) | 0;
        const tg = s.targets[ti];
        // Point along a lifted, spiralling quadratic curve from the boss to the hero.
        const u = Math.random() * Math.min(1, s.t / STREAM_TRAVEL);
        const mx = (s.sx + tg.x) * 0.5, mz = (s.sz + tg.z) * 0.5, my = Math.max(s.sy, tg.y) + 4;
        const a = 1 - u;
        const px = a * a * s.sx + 2 * a * u * mx + u * u * tg.x;
        const py = a * a * s.sy + 2 * a * u * my + u * u * (tg.y + 1.2);
        const pz = a * a * s.sz + 2 * a * u * mz + u * u * tg.z;
        const sw = u * 14 + s.t * 8 + ti;
        const rr = 0.5 * Math.sin(u * Math.PI);
        const hot = (s.acc * 7) % 1 < 0.3;
        P.emit(FxShape.Ember, px + Math.cos(sw) * rr, py, pz + Math.sin(sw) * rr, 0, 0.4, 0, 0.45,
          0.32, 0.05, hot ? lk.hot : ti === 0 ? lk.mid : s.team, { hot: 0.8, intensity: 1.6 });
      }
    }
    // Arrival bursts as the stream head reaches each target, then a following buff halo.
    const nArrive = Math.min(s.targets.length, Math.floor(Math.max(0, s.t - STREAM_TRAVEL) / 0.08) + 1);
    if (s.t >= STREAM_TRAVEL) {
      while (s.arrived < nArrive) {
        const tg = s.targets[s.arrived];
        const main = s.arrived === 0;
        P.flash(tg.x, tg.y + 1.2, tg.z, lk.hot, main ? 3.4 : 2.2, 0.1, 1.8);
        L.card(Card.Pillar, tg.x, tg.y, tg.z, main ? 1.1 : 0.8, 0.5, 0.7, main ? lk.mid : s.team, 1.4, main ? 14 : 9);
        L.decal(Decal.Shock, tg.x, tg.y, tg.z, 0.4, main ? 4 : 2.8, 0.45, s.team, 1.3);
        L.decal(Decal.Glyph, tg.x, tg.y, tg.z, 1.5, 1.9, 1.0, main ? lk.mid : s.team, 1.1, GLYPH[lk.el], 1.5);
        P.embers(tg.x, tg.y + 0.5, tg.z, s.team, main ? 14 : 8, 1.2, 3.5, 1.1, 0.18);
        s.arrived++;
      }
      if (this.now >= s.nextHalo) {
        s.nextHalo = this.now + 0.35;
        const fade = 1 - (s.t - STREAM_TRAVEL) / (STREAM_LIFE - STREAM_TRAVEL);
        for (let i = 0; i < s.arrived; i++) {
          const tg = s.targets[i];
          L.decal(Decal.Glow, tg.x, tg.y, tg.z, 1.2, 1.4, 0.45, s.team, 0.6 * fade);
          L.decal(Decal.Glyph, tg.x, tg.y, tg.z, 1.1, 1.25, 0.45, i === 0 ? lk.mid : s.team, 0.7 * fade, Glyph.Runes, 1.4, this.now);
          P.embers(tg.x, tg.y + 0.3, tg.z, i === 0 ? lk.hot : s.team, 3, 0.9, 2.6, 0.8, 0.14);
        }
      }
    }
  }

  // ---------------------------------------------------------------- tower / nexus

  /** Tower collapse. Deduplicated: a second call at the same spot within 3 s is ignored. */
  towerCollapse(x: number, y: number, z: number, nexus: boolean, lk: Look | null, team: number): boolean {
    if (this.now - this.lastTowerAt < 3 && Math.abs(x - this.lastTowerX) < 2.5 && Math.abs(z - this.lastTowerZ) < 2.5) return false;
    this.lastTowerAt = this.now;
    this.lastTowerX = x;
    this.lastTowerZ = z;
    const L = this.layers, P = this.particles;
    const low = this.low;
    const k = nexus ? 2.1 : 1;
    const mid = lk?.mid ?? 0xf97316;
    const hot = lk?.hot ?? 0xfff1c2;
    const stone = 0x8b8f99;
    const cy = y + 2.5 * k;

    P.flash(x, cy, z, hot, 5 * k, 0.13, 2);
    P.glow(x, cy, z, 0xff9a3c, 7 * k, 0.8, 1);
    // Ground shock, theme ring, wide cracks, burn + fracture marks.
    L.decal(Decal.Shock, x, y, z, 1, 11 * k, 0.6, 0xffd27a, 1.4);
    L.decal(Decal.Shock, x, y, z, 1, 8 * k, 0.75, mid, 1.3, 0, 0, 0, 0.12);
    L.decal(Decal.Cracks, x, y, z, 3.5 * k, 5 * k, 4.5, 0xff7a2c, 1.4, 2);
    L.scorch(Scorch.Cracks, x, y, z, 5 * k, 7, 0x1a1210, 0.8);
    L.scorch(Scorch.Burn, x, y, z, 3.6 * k, 7, 0x120c0a, 0.75);
    L.card(Card.AirRing, x, y + 0.6, z, 1, 10 * k, 0.55, WHITE, 1.2, 1, 0, Math.PI / 2, 0.04);
    L.card(Card.Rays, x, cy, z, 2 * k, 6 * k, 0.65, mid, 1.3);
    L.card(Card.Pillar, x, y, z, 2.2 * k, 3 * k, 0.9, 0xff7a2c, 1.2, 8);
    L.card(Card.Pillar, x, y, z, 0.7 * k, 0.3, 0.7, WHITE, 1.7, 26 * k);
    // Debris + embers + a tall smoke column built from delayed layers.
    P.shards(x, y + 2, z, stone, Math.round(22 * k), 14 * k, 0.42 * k, 1.3, 22, 0.9, 0.7, 0.25);
    P.shards(x, y + 2, z, 0xff8a3c, Math.round(10 * k), 11 * k, 0.24, 1.0, 18, 0.8, 1.4);
    P.sparks(x, cy, z, hot, Math.round(26 * k), 22 * k, 1, 0, 0.4, 0, 0.18, 0.5, 12);
    P.embers(x, y + 1, z, 0xff9a3c, Math.round(24 * k), 3.5 * k, 4, 2.2, 0.22);
    const layers = low ? 2 : nexus ? 6 : 4;
    for (let i = 0; i < layers; i++) {
      P.smokePuffs(x, y + 1 + i * 1.6 * k, z, i < 2 ? 0x3b3330 : 0x57504c, low ? 2 : 4, 2.2 * k, 2 * k, 5.5 * k,
        2.4 + i * 0.3, 0.6 - i * 0.05, 2.6, i * 0.16);
    }
    // Killer's theme accent.
    if (lk) {
      switch (lk.el) {
        case 'slash': case 'crimson':
          L.card(Card.Cross, x, cy, z, 2 * k, 5 * k, 0.45, mid, 1.6, 1, Math.random() * TAU); break;
        case 'claw':
          L.card(Card.Claw, x, cy, z, 2 * k, 5 * k, 0.45, mid, 1.6, 1, Math.random() * TAU); break;
        case 'rubber': case 'nika': case 'star': case 'cyborg':
          L.card(Card.Comic, x, cy + 1, z, 1.5, 5 * k, 0.4, lk.el === 'rubber' ? 0xffd23d : WHITE, 1.5); break;
        case 'thunder': case 'storm': case 'dragon': case 'light':
          L.card(Card.Beam, x, y + 18, z, 1.2, 1.8 * k, 0.3, hot, 1.9, 18 / (1.8 * k), 0, -Math.PI / 2); break;
        case 'ice': case 'soul':
          P.shards(x, y + 1, z, mid, 14, 10, 0.3, 0.9, 16, 0.9, 1.3); break;
        case 'heart': case 'petal':
          L.card(Card.Heart, x, cy + 1, z, 0.8, 2.6 * k, 0.8, mid, 1.3); break;
        default:
          P.embers(x, y + 1, z, mid, 14, 2.5 * k, 4, 1.6, 0.2); break;
      }
    }
    if (nexus) {
      // Second, bigger detonation + crystal heart shattering + team-coloured shock.
      L.decal(Decal.Shock, x, y, z, 2, 22, 0.9, team, 1.5, 0, 0, 0, 0.4);
      L.card(Card.Flare, x, cy, z, 2, 9, 0.4, WHITE, 1.6, 1, 0, 0, 0.4);
      L.card(Card.Beam, x, y, z, 1.6, 2.6, 1.4, hot, 1.8, 50 / 2.6, 0, Math.PI / 2, 0.4);
      L.decal(Decal.Glyph, x, y, z, 7, 9, 2.4, team, 1.1, Glyph.Fracture, 0.5, 0, 0.4);
      P.flash(x, cy, z, WHITE, 9, 0.16, 2, 0.4);
      P.shards(x, cy, z, team, 30, 18, 0.35, 1.4, 16, 0.6, 1.5);
      P.ring(x, cy, z, WHITE, 2, 20, 0.6, 1.3, 0.8, 0.4);
    }
    return true;
  }

  // ---------------------------------------------------------------- frame

  update(dt: number): void {
    this.now += Math.max(0, Math.min(0.1, dt));
    this.layers.low = this.low;
    for (let i = 0; i < MAX_CHANNELS; i++) {
      const c = this.channels[i];
      if (!c.active) continue;
      if (this.now - c.lastTick > 0.3) {
        // Interrupted: the seal cracks and fizzles.
        c.active = false;
        this.layers.decal(Decal.Shock, c.x, c.y, c.z, 2.0, 2.8, 0.3, c.lk.mid, 0.7);
        this.particles.sparks(c.x, c.y + 0.4, c.z, c.lk.mid, 6, 5, 1, 0, 0.3, 0, 0.12, 0.3, 10);
        continue;
      }
      const p = c.progress;
      const light = c.light || this.low;
      if (this.now >= c.nextSeal) {
        c.nextSeal = this.now + 0.5;
        this.seal(c.x, c.y, c.z, c.lk, p, 0.62, light);
      }
      if (this.now >= c.nextMotif) {
        c.nextMotif = this.now + (light ? 1.0 : 0.62 - p * 0.2);
        this.motif(c.x, c.y, c.z, c.lk, p, c.pulse++, light);
      }
      // Quarter marks: an inward "inhale" ring as the circle fills.
      const stage = Math.floor(p * 4);
      if (stage > c.stage && stage < 4) {
        c.stage = stage;
        this.layers.decal(Decal.Shock, c.x, c.y, c.z, 2.6, 1.2, 0.35, c.lk.hot, 0.9 + stage * 0.2);
        if (!light) this.particles.ring(c.x, c.y + 1, c.z, c.lk.mid, 2.6, 0.8, 0.3, 1.0, 0.7);
      }
      // Rising motes, denser near completion; converge into the column.
      c.moteAcc += dt * (light ? 5 : 16) * (0.35 + p * 1.1);
      const shape = MOTE[c.lk.el];
      while (c.moteAcc >= 1) {
        c.moteAcc -= 1;
        const a = Math.random() * TAU;
        const r = 1.2 + Math.random() * 0.6;
        const px = c.x + Math.cos(a) * r, pz = c.z + Math.sin(a) * r;
        const v = 1.2 + p * 1.6;
        this.particles.emit(shape, px, c.y + 0.15, pz, -Math.cos(a) * r * 0.9, v * 1.8, -Math.sin(a) * r * 0.9,
          0.85, shape === FxShape.Glow ? 0.5 : 0.16, 0.04, Math.random() < 0.3 ? c.lk.hot : c.lk.mid,
          { stretch: 0.05, drag: 1.2, hot: 0.75, intensity: 1.3 + p * 0.4, gravity: shape === FxShape.Shard ? -1 : 0 });
      }
      if (p > 0.82 && !light && (c.pulse & 1) === 0 && Math.random() < dt * 6) {
        this.particles.glow(c.x, c.y + 1.2, c.z, c.lk.hot, 1.6 + (p - 0.82) * 6, 0.25, 0.8);
      }
    }
    for (let i = 0; i < MAX_STREAMS; i++) {
      const s = this.streams[i];
      if (s.active) this.updateStream(s, dt);
    }
    this.layers.update(dt);
  }

  reset(): void {
    for (const c of this.channels) c.active = false;
    for (const s of this.streams) { s.active = false; s.targets = []; }
    this.layers.reset();
  }

  dispose(): void {
    this.reset();
    this.layers.dispose();
  }
}

export const MOBA_TEAM_HEX = { ally: ALLY, enemy: ENEMY } as const;
