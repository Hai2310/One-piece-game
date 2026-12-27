import * as THREE from 'three';
import type { FighterId } from '../../../shared/economyCatalog';
import type { UltimateCast } from '../../../shared/ultimateTargeting';
import type { FollowUpSpec } from '../../../shared/followUps';
import type { FormSyncProfile } from '../FormSyncProfiles';
import type { VFXManager } from '../VFXManager';
import { FxShape, ImpactParticles, spawnElementSecondary, type FxElement } from './ImpactParticles';
import { Card, Decal, Glyph, Scorch, UltLayers } from './ultLayers';

/**
 * Anime-climax layer for every hero's R, in three beats:
 *  1. wind-up: a rotating glyph on the hit area, aura column, energy streaming into the
 *     striking hand, rising motes, a sky marker for attacks that fall from above, the
 *     "inhale" ring and a glint right before release;
 *  2. release: white flash, god-ray burst, layered ground and air shock waves, sparks and
 *     the hero's own motif (rubber pop, blade crescents, flames, lava, ice, light rain,
 *     lightning, fractures, claws, hearts, petals, strings, rooms...);
 *  3. aftermath: embers, smoke or mist, scorch / frost / fracture marks and a fading light pool.
 * Channelled R (beams, barrages, eruptions) add a beat accent per pulse and a finale.
 * After-R stances get a following rune ring with charge pips and themed strikes.
 *
 * Counts scale down with `low` and with the number of R in flight (5v5 team fights).
 */
export type El = 'rubber' | 'nika' | 'slash' | 'crimson' | 'fire' | 'plasma' | 'phoenix' | 'magma' | 'ice' |
  'soul' | 'light' | 'thunder' | 'storm' | 'quake' | 'galaxy' | 'buddha' | 'water' | 'dark' | 'venom' |
  'string' | 'petal' | 'heart' | 'smoke' | 'mochi' | 'gravity' | 'claw' | 'room' | 'cyborg' | 'star' | 'dragon';
export interface Look { el: El; mid: number; hot: number; smoke: number }
const look = (el: El, mid: number, hot = 0xfff6e0, smoke = 0x2b2622): Look => ({ el, mid, hot, smoke });

const LOOKS: Partial<Record<FighterId, Look>> = {
  luffy: look('rubber', 0xff5a3c, 0xfff1c2, 0xf2f2f2),
  luffy_post_ts: look('rubber', 0xff2948, 0xfff1c2, 0xf2f2f2),
  zoro: look('slash', 0x34ff92, 0xeafff2), zoro_pre_ts: look('slash', 0x9dff6a, 0xf4ffe8),
  sanji: look('fire', 0xff7a1e, 0xffe7a8), sanji_pre_ts: look('fire', 0xff8a2c, 0xffe7a8),
  nami_pre_ts: look('storm', 0x7fd4ff, 0xf2fbff, 0x39404f), nami_storm: look('thunder', 0x6fd6ff, 0xf4fbff, 0x2f3647),
  usopp_sogeking: look('star', 0xffa83e, 0xfff0b0), usopp_snipe: look('petal', 0x8cff5a, 0xf6ffd8, 0x4d5c3a),
  chopper_pre_ts: look('petal', 0xff8fb8, 0xfff0f6, 0x5c4a50), chopper_monster: look('claw', 0xffad64, 0xfff1dc, 0x6b5a48),
  robin_pre_ts: look('petal', 0xd7a2ff, 0xfbf2ff, 0x4a3d55), robin_bloom: look('petal', 0xff6fc0, 0xfff0fa, 0x4f3a4a),
  franky_pre_ts: look('cyborg', 0x4bdbff, 0xf0fdff), franky_cyborg: look('cyborg', 0x3cffff, 0xf0ffff),
  brook_pre_ts: look('slash', 0xc7edff, 0xffffff), brook_soul: look('soul', 0x8fdcff, 0xf6feff, 0xbfe9ff),
  jinbe_tide: look('water', 0x2cafff, 0xeaf8ff, 0xdff4ff), boa_empress: look('heart', 0xff4fa8, 0xfff0f8, 0x5a3a4c),
  smoker_white: look('smoke', 0xd7f6ff, 0xffffff, 0xd9dde3), law_surgeon: look('room', 0x4fd8ff, 0xf0fdff),
  ace_flame: look('fire', 0xff6a14, 0xffe3a0), enel_god: look('thunder', 0x5fc8ff, 0xfff3a0, 0x2f3647),
  magellan_venom: look('venom', 0xb44cff, 0xf3d9ff, 0x3f2b4f), marco_phoenix: look('phoenix', 0x1fd8ff, 0xfff0a0, 0x1d3340),
  doflamingo_string: look('string', 0xff6fb5, 0xfff2f8), kizaru_light: look('light', 0xffd640, 0xfffbe0),
  akainu_magma: look('magma', 0xff3b12, 0xffd27a, 0x1c1210), aokiji_frost: look('ice', 0x7fe8ff, 0xf4feff, 0xdcf6ff),
  katakuri_mochi: look('mochi', 0xf6a8c9, 0xfff6fa, 0xeadde3), fujitora_gravity: look('gravity', 0xa86bff, 0xf1e6ff, 0x241a33),
  kaido: look('dragon', 0xa95bff, 0xf3e6ff, 0x2a2335), bigmom_soul: look('fire', 0xff4fa6, 0xfff0a0, 0x3a2633),
  lucci_cp0: look('claw', 0xffb52e, 0xfff4d6, 0x6b5a48), loki_elbaf: look('thunder', 0xb07cff, 0xffe27a, 0x2a2335),
  sengoku_buddha: look('buddha', 0xffd23d, 0xfffbe6), shanks_crimson: look('crimson', 0xff1f45, 0xffe0e6, 0x1a0a0e),
  garp_fist: look('galaxy', 0x6aa8ff, 0xfff3c4, 0x5d5348), whitebeard_quake: look('quake', 0xbff6ff, 0xffffff, 0x7d7162),
  blackbeard_dark: look('dark', 0x8a4dff, 0xe6d9ff, 0x0d0712), rayleigh_dark: look('slash', 0xffc24a, 0xffedb0),
  roger_king: look('crimson', 0xd4002a, 0xffd6dc, 0x14060a),
};
const NIKA = look('nika', 0xfff3c0, 0xffffff, 0xf7f7f7);
const GEAR2 = look('rubber', 0xff7a95, 0xfff0f3, 0xf7f0f2);
const GEAR4 = look('rubber', 0xff2a3c, 0xffe9d0, 0x1a1012);
const ASURA = look('slash', 0xb46bff, 0xf6ecff);
const KOH = look('slash', 0x2dff8c, 0xecfff4);
const IFRIT = look('plasma', 0x2fd0ff, 0xf0fbff, 0x1c2b38);
const DIABLE = look('fire', 0xff6518, 0xffe3a0);
const FLAME_DRAGON = look('fire', 0xff5a14, 0xffe7a0, 0x2a1a1a);
const LOKI = [look('thunder', 0x9c72ff, 0xffe27a, 0x2a2335), look('quake', 0xff4b3e, 0xffe08a, 0x3a1d18),
  look('thunder', 0x8f3dff, 0xffdc47, 0x241a33), look('thunder', 0x7a3cff, 0xffe27a, 0x1e1630)];
const FALLBACK = look('star', 0xffd27a, 0xffffff);

export const GLYPH_OF: Record<El, number> = {
  rubber: Glyph.Sun, nika: Glyph.Sun, slash: Glyph.Runes, crimson: Glyph.Fracture, fire: Glyph.Sun,
  plasma: Glyph.Sun, phoenix: Glyph.Rose, magma: Glyph.Fracture, ice: Glyph.Snow, soul: Glyph.Snow,
  light: Glyph.Runes, thunder: Glyph.Fracture, storm: Glyph.Spiral, quake: Glyph.Fracture, galaxy: Glyph.Sun,
  buddha: Glyph.Rose, water: Glyph.Spiral, dark: Glyph.Spiral, venom: Glyph.Spiral, string: Glyph.Runes,
  petal: Glyph.Rose, heart: Glyph.Heart, smoke: Glyph.Spiral, mochi: Glyph.Rose, gravity: Glyph.Spiral,
  claw: Glyph.Claw, room: Glyph.Room, cyborg: Glyph.Runes, star: Glyph.Sun, dragon: Glyph.Fracture,
};
const SECONDARY: Record<El, FxElement> = {
  rubber: 'neutral', nika: 'nika', slash: 'wind', crimson: 'haki', fire: 'fire', plasma: 'fire', phoenix: 'fire',
  magma: 'magma', ice: 'ice', soul: 'ice', light: 'nika', thunder: 'lightning', storm: 'lightning', quake: 'neutral',
  galaxy: 'haki', buddha: 'nika', water: 'water', dark: 'dark', venom: 'dark', string: 'wind', petal: 'neutral',
  heart: 'neutral', smoke: 'wind', mochi: 'neutral', gravity: 'dark', claw: 'haki', room: 'lightning',
  cyborg: 'lightning', star: 'fire', dragon: 'lightning',
};
const SKY = new Set<El>(['light', 'thunder', 'storm', 'galaxy', 'gravity', 'magma', 'buddha', 'nika']);

export function ultLook(id: FighterId, form: number, profile?: FormSyncProfile): Look {
  const mode = profile?.luffyFormMode;
  if (mode === 'gear5') return NIKA;
  if (mode === 'gear2') return GEAR2;
  if (mode === 'boundman' || mode === 'snakeman') return GEAR4;
  switch (profile?.vfxTheme) {
    case 'zoro_asura_nine': return ASURA;
    case 'zoro_koh_hellfire_haki': return KOH;
    case 'sanji_ifrit_plasma': return IFRIT;
    case 'sanji_diable_flame': return DIABLE;
    case 'kaido_dragon_flame': return FLAME_DRAGON;
  }
  if (id === 'loki_elbaf') return LOKI[Math.max(0, Math.min(3, form))];
  return LOOKS[id] ?? FALLBACK;
}

/** Per-cast bookkeeping, owned by the caller (one per pooled UltimateArt surface). */
export interface UltCastState {
  ultCast?: UltimateCast;
  ultLast: number;
  ultAcc: number;
  ultAcc2: number;
  ultBeat: number;
}
export function resetUltState(s: UltCastState, cast: UltimateCast, time: number) {
  s.ultCast = cast;
  s.ultLast = time;
  s.ultAcc = s.ultAcc2 = 0;
  s.ultBeat = -1;
}

const TAU = Math.PI * 2;
const rnd = Math.random;
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _white = 0xffffff;
const emitOpts = { stretch: 0.05, gravity: 0, drag: 4.2, hot: 0.8, intensity: 1.6, spin: 0, delay: 0, whiten: 0 };
const boltOpts = { colorHex: 0xffffff, coreHex: 0xffffff, width: 0.3, displacement: 1, duration: 0.24, segments: 12, branches: 0 };

class StanceRing {
  readonly mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uFade: { value: 0 }, uCharges: { value: 0 }, uMax: { value: 1 },
      uColor: { value: new THREE.Color() }, uHot: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    // Drawn with a brush: one stroke for every blow that is left, thick where the brush lands and thin where it lifts off.
    fragmentShader: /* glsl */ `
      uniform float uTime, uFade, uCharges, uMax;
      uniform vec3 uColor, uHot;
      varying vec2 vUv;
      float edge(float v) { return clamp(v / (fwidth(v) + 1e-4) + 0.5, 0.0, 1.0); }
      void main() {
        float r = length(vUv), turn = fract(atan(vUv.y, vUv.x) / 6.2831853 + uTime * 0.11);
        if (r > 1.0) discard;
        float seg = turn * uMax, x = clamp((fract(seg) - 0.07) / 0.86, 0.0, 1.0), lit = step(floor(seg) + 0.5, uCharges);
        float hair = sin(turn * 151.0 + r * 40.0) * 0.5 + sin(turn * 67.0 - r * 90.0) * 0.5;
        float w = 0.085 * pow(sin(3.14159 * pow(x, 0.55)), 0.75) * (0.35 + 0.65 * lit), body = w - abs(r - 0.86 + 0.012 * hair) - 0.012 * abs(hair);
        float ink = edge(body + 0.014), fill = edge(body), heart = edge(body - 0.03) * lit, line = edge(0.006 - abs(r - 0.7)) * 0.4;
        vec3 col = mix(uColor * 0.22, mix(uColor * mix(0.6, 1.0, lit), mix(uColor, uHot, 0.7), heart), fill);
        float alpha = max(ink * mix(0.45, 0.95, lit), line) * uFade;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(ink > line ? col : uColor, alpha);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
  key: object | null = null;
  fade = 0;
  constructor() {
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.mat.forceSinglePass = true;
  }
}

export class UltFx {
  readonly group = new THREE.Group();
  readonly layers = new UltLayers();
  readonly particles = new ImpactParticles(3072, 384);
  private readonly rings: StanceRing[] = [];
  private fx?: VFXManager;
  /** Concurrency factor (1 solo .. 0.4 in a crowded team fight). */
  private load = 1;
  // Per-call context (scratch, no allocation).
  private lk: Look = FALLBACK;
  private ox = 0; private oz = 0; private qx = 0; private qz = 0; private gy = 0;
  private dx = 0; private dz = 1; private len = 0; private yaw = 0;
  private r = 3; private cx = 0; private cz = 0; private cr = 3;
  private line = false; private cone = false; private ring = false; private self = false; private sky = false;
  private low = false;
  private px = 0; private pz = 0;

  constructor() {
    this.group.name = 'UltFx';
    this.particles.frameBudget = 1400;
    this.group.add(this.layers.group, this.particles.group);
    for (let i = 0; i < 4; i++) {
      const s = new StanceRing();
      this.rings.push(s);
      this.group.add(s.mesh);
    }
  }

  /** `active` = number of R currently in flight. */
  setLoad(active: number, low: boolean) {
    this.low = low;
    this.layers.low = low;
    this.particles.lowDetail = low;
    this.load = active <= 2 ? 1 : Math.max(0.4, Math.pow(2 / active, 0.75));
  }
  private n(base: number) { return Math.max(1, Math.round(base * this.load)); }

  private bind(fx: VFXManager | undefined, cast: UltimateCast, id: FighterId, form: number, profile: FormSyncProfile | undefined, ground: number) {
    if (fx) this.fx = fx;
    this.lk = ultLook(id, form, profile);
    const { origin: o, target: q, spec: s } = cast;
    this.ox = o.x; this.oz = o.z; this.qx = q.x; this.qz = q.z; this.gy = ground;
    const ddx = q.x - o.x, ddz = q.z - o.z;
    this.len = Math.hypot(ddx, ddz);
    if (this.len > 0.01) { this.dx = ddx / this.len; this.dz = ddz / this.len; }
    else { this.dx = 0; this.dz = 1; }
    this.yaw = Math.atan2(this.dx, this.dz);
    this.line = s.shape === 'line';
    this.cone = s.shape === 'cone';
    this.ring = s.shape === 'ring';
    this.self = !!s.self;
    const radius = this.cone ? s.radius * this.len / Math.max(1, s.range) : s.radius;
    this.r = Math.max(2, Math.min(15, radius));
    if (this.cone) {
      this.cx = o.x + this.dx * this.len * 0.62;
      this.cz = o.z + this.dz * this.len * 0.62;
      this.cr = Math.max(this.r * 0.7, Math.min(14, this.len * 0.3));
    } else {
      this.cx = q.x; this.cz = q.z;
      this.cr = this.line ? Math.max(2.4, Math.min(8, this.r * 1.3)) : this.r;
    }
    this.sky = !this.line && !this.cone && (SKY.has(this.lk.el) || s.theme === 'comet' || s.theme === 'bolt');
  }

  /** Random point inside the hit area (disk, annulus, strip or wedge) into px/pz. */
  private pick(spread = 0.92) {
    if (this.line || this.cone) {
      const t = this.cone ? 0.18 + 0.82 * rnd() : rnd();
      const w = (rnd() * 2 - 1) * this.r * (this.cone ? t : 0.8);
      const along = this.len * t;
      this.px = this.ox + this.dx * along + this.dz * w;
      this.pz = this.oz + this.dz * along - this.dx * w;
      return;
    }
    const a = rnd() * TAU;
    const rr = this.ring ? this.r * (0.5 + 0.48 * rnd()) : this.r * spread * Math.sqrt(rnd());
    this.px = this.qx + Math.cos(a) * rr;
    this.pz = this.qz + Math.sin(a) * rr;
  }

  private bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number,
    core: number, width: number, duration: number, branches: number) {
    _a.set(x0, y0, z0);
    _b.set(x1, y1, z1);
    boltOpts.colorHex = color; boltOpts.coreHex = core; boltOpts.width = width;
    boltOpts.duration = duration; boltOpts.branches = this.low ? 0 : branches;
    boltOpts.displacement = Math.min(1.6, 0.35 + Math.abs(y0 - y1) * 0.08);
    boltOpts.segments = this.low ? 8 : 14;
    this.fx?.spawnSimplexLightningBolt(_a, _b, boltOpts);
  }

  // ---------------------------------------------------------------- wind-up
  chargeStart(fx: VFXManager | undefined, cast: UltimateCast, id: FighterId, form: number, profile: FormSyncProfile,
    ground: number, remaining: number, source: THREE.Vector3) {
    if (remaining < 0.08) return;
    this.bind(fx, cast, id, form, profile, ground);
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy;
    const glyph = GLYPH_OF[lk.el];
    const spin = (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.5);
    const life = remaining + 0.08;
    if (this.line || this.cone) {
      L.decal(Decal.Glyph, this.ox, gy, this.oz, 2.4, 2.9, life, lk.mid, 1.15, glyph, spin);
      if (!this.low) L.decal(Decal.Scar, this.ox + this.dx * this.len * 0.5, gy, this.oz + this.dz * this.len * 0.5,
        this.len * 0.5, this.len * 0.5, life, lk.mid, 0.35, 0, 0, Math.atan2(this.dz, this.dx));
    } else {
      L.decal(Decal.Glyph, this.qx, gy, this.qz, this.r * 0.9, this.r, life, lk.mid, 1.2, glyph, spin);
      if (!this.low && !this.self) L.decal(Decal.Glyph, this.ox, gy, this.oz, 1.8, 2.2, life, lk.hot, 0.8, Glyph.Runes, -spin * 1.5);
    }
    // Aura column at the caster: a soft sheath and a white-hot core.
    L.card(Card.Pillar, this.ox, gy, this.oz, 0.9, 1.35, remaining + 0.18, lk.mid, 0.85, 7);
    L.card(Card.Pillar, this.ox, gy, this.oz, 0.3, 0.48, remaining + 0.1, lk.hot, 1.15, 13);
    if (lk.el === 'smoke' || lk.el === 'storm' || lk.el === 'water' || lk.el === 'dark')
      L.card(Card.Vortex, this.ox, gy, this.oz, 1.2, 1.8, remaining + 0.15, lk.mid, 0.7, 4);
    if (this.sky) {
      // Readable "incoming from above" marker over the target.
      L.card(Card.Pillar, this.qx, gy, this.qz, 0.22, 0.7, remaining + 0.04, lk.mid, 0.8, 30);
      L.card(Card.Flare, this.qx, gy + 15, this.qz, 1, 3.8, remaining + 0.1, lk.mid, 1.3);
      if (lk.el === 'thunder' || lk.el === 'storm')
        P.smokePuffs(this.qx, gy + 13, this.qz, lk.smoke, this.n(5), this.r * 0.7, 3, 6, remaining + 0.9, 0.55, 0.2);
    }
    if (lk.el === 'dark' || lk.el === 'gravity' || lk.el === 'venom')
      L.decal(Decal.Ripple, this.cx, gy, this.cz, this.cr, this.cr, life, lk.mid, 0.8, 1);
    if (lk.el === 'fire' || lk.el === 'magma' || lk.el === 'plasma' || lk.el === 'phoenix')
      L.decal(Decal.Glow, this.ox, gy, this.oz, 3, 3.6, remaining + 0.2, lk.mid, 0.6);
    // The inhale ring and the glint right before the release.
    L.decal(Decal.Shock, this.ox, gy, this.oz, 5.5, 0.4, remaining * 0.45, lk.hot, 1.05, 0, 0, 0, remaining * 0.55);
    P.flash(source.x, source.y, source.z, lk.hot, 2.4, 0.11, 2, remaining * 0.82);
    L.card(Card.Flare, source.x, source.y, source.z, 0.5, 2.3, 0.26, _white, 1.5, 1, 0, 0, remaining * 0.78);
    if (this.self) {
      // Take-off: dust kick and a Geppo burst under the feet.
      L.decal(Decal.Shock, this.ox, gy, this.oz, 0.5, 4.5, 0.42, lk.hot, 1.2);
      P.smokePuffs(this.ox, gy + 0.2, this.oz, 0x8a7d6c, this.n(6), 1.4, 1.2, 3.2, 0.9, 0.42, 0.6);
      P.sparks(this.ox, gy + 0.4, this.oz, lk.hot, this.n(16), 14, 0.35, 0, 1, 0, 0.16, 0.4, 6);
    }
  }

  /** Per-frame wind-up stream; `dt` is real frame time, `time` the cast clock. */
  chargeTick(fx: VFXManager | undefined, cast: UltimateCast, id: FighterId, form: number, profile: FormSyncProfile,
    ground: number, time: number, dt: number, source: THREE.Vector3, st: UltCastState) {
    this.bind(fx, cast, id, form, profile, ground);
    const P = this.particles, lk = this.lk, gy = this.gy;
    const windup = cast.spec.windup;
    const p = Math.min(1, time / Math.max(0.05, windup));
    st.ultAcc += dt * (this.low ? 34 : 86) * this.load * (0.6 + 0.6 * p);
    let count = Math.min(8, Math.floor(st.ultAcc));
    st.ultAcc -= count;
    emitOpts.drag = 4.2; emitOpts.gravity = 0; emitOpts.stretch = 0.05; emitOpts.hot = 0.8;
    emitOpts.intensity = 1.6; emitOpts.delay = 0; emitOpts.whiten = 0;
    while (count-- > 0) {
      // Energy converging on the striking hand / weapon.
      const u = rnd() * 2 - 1, th = rnd() * TAU, sq = Math.sqrt(1 - u * u);
      const R = 2.2 + rnd() * 2.4;
      const ex = sq * Math.cos(th), ey = u * 0.75, ez = sq * Math.sin(th);
      const k = 4.2, life = 0.42 + rnd() * 0.12;
      const reach = R / (1 - Math.exp(-k * life));
      emitOpts.whiten = count % 3 === 0 ? 0.5 : 0;
      P.emit(FxShape.Spark, source.x + ex * R, source.y + ey * R, source.z + ez * R,
        -ex * reach * k, -ey * reach * k, -ez * reach * k, life, 0.15 + rnd() * 0.08, 0,
        count % 2 ? lk.mid : lk.hot, emitOpts);
      // Motes rising off the hit area.
      this.pick();
      const shape = lk.el === 'ice' || lk.el === 'soul' ? FxShape.Shard
        : lk.el === 'thunder' || lk.el === 'storm' || lk.el === 'cyborg' ? FxShape.Spark : FxShape.Ember;
      emitOpts.drag = 0.8; emitOpts.gravity = shape === FxShape.Ember ? -1.5 : -0.4; emitOpts.whiten = 0;
      P.emit(shape, this.px, gy + 0.15, this.pz, (rnd() - 0.5) * 0.6, 2.2 + rnd() * 2.6 * (0.5 + p), (rnd() - 0.5) * 0.6,
        0.6 + rnd() * 0.5, 0.13 + rnd() * 0.1, 0.04, lk.mid, emitOpts);
      emitOpts.drag = 4.2; emitOpts.gravity = 0;
    }
    st.ultAcc2 += dt;
    if (this.self && st.ultAcc2 > 0.13 && p < 0.6) {
      // Geppo sky-steps under the rising hero.
      st.ultAcc2 = 0;
      this.layers.card(Card.AirRing, source.x, source.y - 1.1, source.z, 0.4, 1.9, 0.3, _white, 1.2, 1, this.yaw, Math.PI / 2);
    } else if ((lk.el === 'thunder' || lk.el === 'storm') && st.ultAcc2 > 0.2 && !this.low && p > 0.25) {
      st.ultAcc2 = 0;
      this.pick(0.8);
      this.bolt(this.px + (rnd() - 0.5) * 3, gy + 13, this.pz + (rnd() - 0.5) * 3, this.px, gy + 0.2, this.pz,
        lk.mid, lk.hot, 0.18, 0.14, 1);
    } else if (st.ultAcc2 > 0.3) st.ultAcc2 = 0;
  }

  // ---------------------------------------------------------------- channel beats
  beat(fx: VFXManager | undefined, cast: UltimateCast, id: FighterId, form: number, profile: FormSyncProfile, ground: number, index: number) {
    this.bind(fx, cast, id, form, profile, ground);
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy;
    if (this.line && cast.spec.theme === 'beam') {
      const t = 0.72 + 0.28 * rnd();
      this.px = this.ox + this.dx * this.len * t;
      this.pz = this.oz + this.dz * this.len * t;
    } else this.pick(0.75);
    const x = this.px, z = this.pz;
    P.flash(x, gy + 1, z, lk.mid, 2.4, 0.07, 1.8);
    L.decal(Decal.Shock, x, gy, z, 0.3, Math.min(7, this.cr * 0.55), 0.34, lk.mid, 1.1);
    P.sparks(x, gy + 0.8, z, lk.hot, this.n(10), 12, 1, 0, 0.5, 0, 0.14, 0.32, 12);
    switch (lk.el) {
      case 'rubber': case 'nika':
        L.card(Card.Comic, x, gy + 1.4, z, 0.6, 2.2, 0.22, index % 2 ? _white : lk.mid, 1.2);
        break;
      case 'slash': case 'crimson':
        L.card(Card.Crescent, x, gy + 1.3, z, 1, 2.8, 0.3, lk.mid, 1.4, 0.6, rnd() * TAU, (rnd() - 0.5) * 1.2);
        break;
      case 'magma': case 'fire': case 'plasma': case 'phoenix':
        P.shards(x, gy + 0.5, z, lk.mid, this.n(8), 11, 0.3, 0.8, 22, 0.8, 1.3, 0.7);
        P.embers(x, gy + 0.3, z, lk.mid, this.n(6), 1.4, 3, 0.9);
        break;
      case 'light':
        L.card(Card.Pillar, x, gy, z, 0.35, 0.6, 0.26, lk.hot, 1.7, 30);
        break;
      case 'thunder': case 'storm': case 'dragon':
        this.bolt(x + (rnd() - 0.5) * 2, gy + 14, z + (rnd() - 0.5) * 2, x, gy + 0.2, z, lk.mid, lk.hot, 0.26, 0.2, 1);
        break;
      case 'claw':
        L.card(Card.Claw, x, gy + 1.4, z, 1.2, 2.6, 0.3, lk.mid, 1.4, 0.8, rnd() * TAU, (rnd() - 0.5) * 0.8);
        break;
      case 'cyborg':
        P.ring(x, gy + 1, z, lk.mid, 0.6, 3.4, 0.2, 1.2);
        break;
    }
  }

  // ---------------------------------------------------------------- release + aftermath
  release(fx: VFXManager | undefined, cast: UltimateCast, id: FighterId, form: number, profile: FormSyncProfile | undefined,
    ground: number, finale: boolean) {
    this.bind(fx, cast, id, form, profile, ground);
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy, low = this.low;
    const big = finale ? 1.15 : 1;
    const cr = this.cr * big, cx = this.cx, cz = this.cz, mid = lk.mid, hot = lk.hot;
    const flare = Math.min(13, Math.max(3.2, cr * 1.15));
    // 1. Flash, colour flare and god rays.
    P.flash(cx, gy + 1.3, cz, _white, flare * 1.2, 0.1, 2.3);
    L.card(Card.Flare, cx, gy + 1.5, cz, flare * 0.45, flare * 1.7, 0.4, mid, 1.6);
    if (!low) L.card(Card.Rays, cx, gy + 1.6, cz, flare, flare * 2.2, 0.62, mid, 1.25);
    P.glow(cx, gy + 1, cz, mid, flare * 2.4, 0.6, 0.75);
    // 2. Layered shock waves on the ground and in the air.
    L.decal(Decal.Shock, cx, gy, cz, cr * 0.15, cr * 1.45, 0.5, hot, 1.5);
    L.decal(Decal.Shock, cx, gy, cz, cr * 0.1, cr * 1.05, 0.66, mid, 1.15, 0, 0, 0, 0.06);
    if (!low) L.decal(Decal.Shock, cx, gy, cz, cr * 0.3, cr * 2, 0.9, mid, 0.6, 0, 0, 0, 0.13);
    L.card(Card.AirRing, cx, gy + 0.7, cz, cr * 0.3, cr * 1.5, 0.42, _white, 1.1, 1, 0, Math.PI / 2);
    P.ring(cx, gy + 1.2, cz, mid, cr * 0.4, cr * 2.2, 0.36, 1.1);
    L.decal(Decal.Glow, cx, gy, cz, cr * 1.1, cr * 1.3, 1.7, mid, 0.55);
    // 3. Sparks and motes.
    P.sparks(cx, gy + 0.8, cz, hot, this.n(34), 13 + cr, 1, 0, 0.45, 0, 0.18, 0.55, 12);
    P.sparks(cx, gy + 0.8, cz, mid, this.n(18), 9 + cr * 0.6, 1, 0, 0.7, 0, 0.14, 0.7, 9);
    if (this.line) this.pathRelease();
    if (this.ring) {
      for (let i = 0; i < (low ? 3 : 6); i++) {
        this.pick();
        P.flash(this.px, gy + 1, this.pz, mid, 2.6, 0.08, 1.7, i * 0.03);
        P.sparks(this.px, gy + 0.6, this.pz, hot, this.n(5), 10, 1, 0, 0.6, 0, 0.14, 0.4, 12);
      }
    }
    spawnElementSecondary(P, SECONDARY[lk.el], cx, gy + 1, cz, Math.min(2.6, 1.2 + cr * 0.12), mid);
    // 4. Hero motif.
    this.motif(cr, cx, cz);
    // 5. Aftermath: lingering embers, smoke and a fading mark.
    this.aftermath(cr, cx, cz);
  }

  private pathRelease() {
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy;
    const mx = this.ox + this.dx * this.len * 0.5, mz = this.oz + this.dz * this.len * 0.5;
    L.decal(Decal.Scar, mx, gy, mz, this.len * 0.5, this.len * 0.52, 1.5, lk.mid, 1.2, 0, 0, Math.atan2(this.dz, this.dx));
    L.card(Card.Beam, this.ox, gy + 1.2, this.oz, 0.7, 1, 0.34, lk.hot, 1.4, Math.max(1, this.len), this.yaw, 0);
    const steps = this.low ? 3 : 6;
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      const x = this.ox + this.dx * this.len * t, z = this.oz + this.dz * this.len * t;
      P.sparks(x, gy + 1, z, lk.hot, this.n(5), 9, 1, 0, 0.6, 0, 0.14, 0.4, 10);
      P.glow(x, gy + 1, z, lk.mid, 3.2, 0.32, 0.5, 0.4);
    }
  }

  private motif(cr: number, cx: number, cz: number) {
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy, low = this.low;
    const mid = lk.mid, hot = lk.hot, yaw = this.yaw;
    switch (lk.el) {
      case 'rubber': case 'nika': {
        L.card(Card.Comic, cx, gy + 1.6, cz, cr * 0.4, cr * 1.15, 0.34, lk.el === 'nika' ? _white : hot, 1.5);
        for (let i = 0; i < 3; i++) {
          L.card(Card.AirRing, cx, gy + 1.4, cz, cr * 0.2, cr * (0.9 + 0.35 * i), 0.36 + 0.06 * i, i ? mid : _white, 1.2, 1,
            yaw + i * 1.05, (i - 1) * 0.45, i * 0.05);
        }
        P.smokePuffs(cx, gy + 0.4, cz, lk.smoke, this.n(9), cr * 0.6, 1.6, 4.2, 1.2, 0.55, 1);
        if (lk.el === 'nika') {
          emitOpts.drag = 1.6; emitOpts.gravity = 3; emitOpts.stretch = 0; emitOpts.hot = 0.9; emitOpts.intensity = 1.8;
          for (let i = 0, n = this.n(low ? 10 : 22); i < n; i++) {
            const a = rnd() * TAU, s = 6 + rnd() * 9;
            emitOpts.delay = rnd() * 0.12;
            P.emit(FxShape.Flash, cx, gy + 1.5, cz, Math.cos(a) * s, 4 + rnd() * 7, Math.sin(a) * s, 0.7 + rnd() * 0.5,
              0.7, 0.35, i % 3 ? 0xfff2a8 : _white, emitOpts);
          }
          emitOpts.delay = 0;
        }
        break;
      }
      case 'slash': case 'crimson': {
        const n = low ? 2 : lk === ASURA ? 6 : 4;
        for (let i = 0; i < n; i++) {
          L.card(Card.Crescent, cx, gy + 1.3 + (i % 2) * 0.5, cz, cr * 0.5, cr * (1.05 + 0.1 * i), 0.42, i % 2 ? hot : mid, 1.5,
            0.6, yaw + (i - n / 2) * 0.9, i % 2 ? 0.55 : -0.35, i * 0.045);
        }
        L.card(Card.Cross, cx, gy + 1.6, cz, cr * 0.7, cr * 1.2, 0.5, mid, 1.5, 1, yaw + Math.PI / 2, 0, 0.08);
        L.decal(Decal.Scar, cx, gy, cz, cr * 0.9, cr, 1.8, mid, 1.1, 1, 0, yaw + 0.785);
        if (lk.el === 'crimson') {
          for (let i = 0; i < (low ? 1 : 3); i++) {
            this.pick(0.6);
            this.bolt(this.px, gy + 15, this.pz, cx + (rnd() - 0.5) * 2, gy + 0.3, cz + (rnd() - 0.5) * 2, mid, 0x08020c, 0.42, 0.34, 2);
          }
          L.card(Card.Pillar, cx, gy, cz, 0.5, 1.1, 0.5, mid, 1.4, 34);
        }
        break;
      }
      case 'fire': case 'plasma': case 'phoenix': case 'star': {
        emitOpts.drag = 1.1; emitOpts.gravity = -7; emitOpts.stretch = 0.02; emitOpts.hot = 0.75; emitOpts.intensity = 1.6;
        emitOpts.whiten = 0;
        for (let i = 0, n = this.n(low ? 14 : 34); i < n; i++) {
          this.pick(0.85);
          emitOpts.delay = rnd() * 0.18;
          P.emit(FxShape.Glow, this.px, gy + 0.3, this.pz, (rnd() - 0.5) * 1.5, 2 + rnd() * 4, (rnd() - 0.5) * 1.5,
            0.55 + rnd() * 0.5, 1 + rnd() * 1.1, 0.25, i % 3 ? mid : hot, emitOpts);
        }
        emitOpts.delay = 0;
        L.card(Card.Pillar, cx, gy, cz, cr * 0.25, cr * 0.45, 0.7, mid, 1.3, 5);
        L.card(Card.Vortex, cx, gy, cz, cr * 0.3, cr * 0.5, 0.75, hot, 0.8, 3.5);
        if (lk.el === 'phoenix') {
          for (const side of [-1, 1]) L.card(Card.Crescent, cx, gy + 2.2, cz, cr * 0.5, cr * 1.2, 0.5, side < 0 ? mid : hot,
            1.5, 0.7, yaw + side * 1.2, -0.5 * side);
        }
        if (lk.el === 'star') L.card(Card.Comic, cx, gy + 1.5, cz, cr * 0.4, cr, 0.3, hot, 1.4);
        if (isFlameDragon(lk)) this.dragonBolts(cx, cz, cr);
        break;
      }
      case 'magma': {
        L.decal(Decal.Cracks, cx, gy, cz, cr * 0.95, cr * 1.05, 2.6, mid, 1.3, 1);
        P.shards(cx, gy + 0.6, cz, 0xff7a24, this.n(26), 15, 0.4, 1.2, 22, 0.9, 1.5, 0.75);
        P.smokePuffs(cx, gy + 0.6, cz, lk.smoke, this.n(10), cr * 0.7, 2, 5.5, 2.4, 0.7, 1.6, 0.1);
        L.card(Card.Pillar, cx, gy, cz, cr * 0.3, cr * 0.5, 0.8, mid, 1.4, 5);
        break;
      }
      case 'ice': case 'soul': {
        P.shards(cx, gy + 0.4, cz, lk.el === 'ice' ? 0xc8f6ff : lk.mid, this.n(30), 14, 0.34, 0.9, 18, 1, 1.3, 0.6);
        L.decal(Decal.Glyph, cx, gy, cz, cr * 0.8, cr * 1.05, 1.1, hot, 1, Glyph.Snow, 0.4);
        P.smokePuffs(cx, gy + 0.3, cz, lk.smoke, this.n(8), cr * 0.7, 2, 5, 2, 0.34, 0.4);
        if (lk.el === 'soul') P.embers(cx, gy + 0.5, cz, lk.mid, this.n(20), cr * 0.7, 3, 1.6, 0.2, 1.2, 0.1);
        break;
      }
      case 'light': {
        for (let i = 0, n = low ? 5 : 12; i < n; i++) {
          this.pick(0.9);
          const d = i * 0.045;
          L.card(Card.Pillar, this.px, gy, this.pz, 0.3, 0.75, 0.32, i % 3 ? mid : hot, 1.8, 32, 0, 0, d);
          P.flash(this.px, gy + 0.6, this.pz, hot, 2.4, 0.08, 1.8, d);
        }
        emitOpts.drag = 1.4; emitOpts.gravity = 1; emitOpts.stretch = 0; emitOpts.hot = 0.9; emitOpts.intensity = 1.7;
        for (let i = 0, n = this.n(low ? 8 : 20); i < n; i++) {
          this.pick(0.9);
          emitOpts.delay = rnd() * 0.4;
          P.emit(FxShape.Flash, this.px, gy + 0.5 + rnd() * 3, this.pz, 0, 0.6, 0, 0.45, 0.6, 0.2, hot, emitOpts);
        }
        emitOpts.delay = 0;
        break;
      }
      case 'thunder': case 'storm': case 'dragon': case 'cyborg': {
        const bolts = lk.el === 'cyborg' ? 0 : low ? 2 : 5;
        for (let i = 0; i < bolts; i++) {
          this.pick(0.85);
          this.bolt(this.px + (rnd() - 0.5) * 4, gy + 15 + rnd() * 3, this.pz + (rnd() - 0.5) * 4, this.px, gy + 0.2, this.pz,
            i % 2 ? mid : hot, _white, 0.4, 0.32, 2);
        }
        L.decal(Decal.Cracks, cx, gy, cz, cr * 0.8, cr, 0.9, mid, 1.2, 1);
        P.sparks(cx, gy + 0.6, cz, _white, this.n(24), 22, 1, 0, 0.2, 0, 0.1, 0.22, 2);
        if (lk.el === 'storm') P.smokePuffs(cx, gy + 11, cz, lk.smoke, this.n(6), cr * 0.8, 3, 7, 1.8, 0.5, 0.2);
        if (lk.el === 'dragon') { this.dragonBolts(cx, cz, cr); this.debris(cx, cz, cr, 0x5a4a63); }
        if (lk.el === 'cyborg') {
          L.card(Card.Beam, cx, gy + 0.2, cz, 0.9, 1.4, 0.5, lk.mid, 1.4, 14 / 1.4, 0, Math.PI / 2);
          P.ring(cx, gy + 1.2, cz, hot, 1, cr * 1.6, 0.3, 1.3, 0.8, 0.08);
        }
        break;
      }
      case 'quake': case 'galaxy': case 'buddha': {
        L.decal(Decal.Cracks, cx, gy, cz, cr, cr * 1.15, 2.4, mid, 1.4, 2);
        for (let i = 0; i < (low ? 1 : 3); i++) {
          L.card(Card.AirRing, cx, gy + 1.8, cz, cr * 0.3, cr * (1.2 + 0.4 * i), 0.5, i ? mid : _white, 1.25, 1,
            yaw + i * 1.3, 0.2 * i, i * 0.07);
        }
        if (lk.el !== 'buddha') this.debris(cx, cz, cr, lk.el === 'galaxy' ? 0x6b5e52 : 0x7d7162);
        if (lk.el === 'buddha') {
          L.decal(Decal.Glyph, cx, gy, cz, cr * 0.9, cr * 1.15, 1.2, hot, 1.2, Glyph.Rose, 0.5);
          L.card(Card.Pillar, cx, gy, cz, cr * 0.4, cr * 0.7, 0.8, mid, 1.3, 6);
        }
        if (lk.el === 'galaxy') {
          L.card(Card.Flare, cx, gy + 2, cz, cr * 0.8, cr * 2.2, 0.55, 0xffb02e, 1.4);
          P.embers(cx, gy + 1, cz, 0xffd27a, this.n(16), cr * 0.8, 4, 1.3, 0.18, 1.5);
        }
        break;
      }
      case 'water': {
        P.shards(cx, gy + 0.5, cz, 0x9fe4ff, this.n(34), 15, 0.26, 0.9, 20, 1.1, 1.1, 0.5);
        L.decal(Decal.Ripple, cx, gy, cz, cr * 1.1, cr * 1.2, 1.6, mid, 1, 0);
        L.card(Card.Vortex, cx, gy, cz, cr * 0.3, cr * 0.55, 0.8, mid, 1, 3.2);
        P.smokePuffs(cx, gy + 0.3, cz, lk.smoke, this.n(8), cr * 0.6, 1.6, 4, 1.1, 0.4, 0.8);
        break;
      }
      case 'dark': case 'gravity': case 'venom': {
        // Implosion: motes pulled into the core, then the void lingers.
        emitOpts.drag = 3.2; emitOpts.gravity = 0; emitOpts.stretch = 0.06; emitOpts.hot = 0.6; emitOpts.intensity = 1.5;
        for (let i = 0, n = this.n(low ? 12 : 28); i < n; i++) {
          const a = rnd() * TAU, R = cr * (0.7 + rnd() * 0.5), life = 0.5 + rnd() * 0.2;
          const sp = R / (1 - Math.exp(-3.2 * life)) * 3.2;
          emitOpts.delay = rnd() * 0.12;
          P.emit(FxShape.Spark, cx + Math.cos(a) * R, gy + 0.5 + rnd() * 2.5, cz + Math.sin(a) * R,
            -Math.cos(a) * sp, 0, -Math.sin(a) * sp, life, 0.2, 0, i % 2 ? mid : hot, emitOpts);
        }
        emitOpts.delay = 0;
        L.decal(Decal.Ripple, cx, gy, cz, cr, cr * 1.1, 1.4, mid, 1.1, 1);
        if (lk.el === 'venom') {
          emitOpts.drag = 0.6; emitOpts.gravity = -2; emitOpts.stretch = 0; emitOpts.intensity = 1.2;
          for (let i = 0, n = this.n(18); i < n; i++) {
            this.pick(0.8);
            emitOpts.delay = rnd() * 0.5;
            P.emit(FxShape.Ring, this.px, gy + 0.3, this.pz, 0, 1 + rnd() * 1.5, 0, 0.9 + rnd() * 0.5, 0.3, 0.5,
              i % 2 ? 0x8cff6a : mid, emitOpts);
          }
          emitOpts.delay = 0;
        }
        if (lk.el === 'gravity') {
          for (let i = 0; i < (low ? 2 : 5); i++) {
            this.pick(0.7);
            L.card(Card.Beam, this.px - 3, gy + 16, this.pz - 2, 0.5, 0.8, 0.3, 0xff9a3c, 1.5, 22, Math.atan2(3, 2), -1.2, i * 0.06);
          }
          this.debris(cx, cz, cr, 0x3a2f45);
        }
        break;
      }
      case 'string': {
        for (let i = 0, n = low ? 8 : 16; i < n; i++) {
          const a = (i / n) * TAU;
          L.card(Card.Pillar, cx + Math.cos(a) * cr * 0.95, gy, cz + Math.sin(a) * cr * 0.95, 0.07, 0.12, 1, i % 2 ? hot : mid,
            1.6, 140, 0, 0, i * 0.012);
        }
        P.sparks(cx, gy + 1.2, cz, hot, this.n(20), 26, 0.4, 0, 0, 0, 0.06, 0.4, 0, 0.9, 1.6, 0.09);
        break;
      }
      case 'petal': case 'heart': case 'mochi': {
        const shape = lk.el === 'mochi' ? FxShape.Glow : FxShape.Shard;
        emitOpts.drag = 1.5; emitOpts.gravity = lk.el === 'mochi' ? 12 : 1.4; emitOpts.stretch = 0.01;
        emitOpts.hot = 0.5; emitOpts.intensity = 1.35; emitOpts.spin = 2;
        for (let i = 0, n = this.n(low ? 12 : 30); i < n; i++) {
          const a = rnd() * TAU, s = 4 + rnd() * 8;
          emitOpts.delay = rnd() * 0.15;
          P.emit(shape, cx, gy + 1.2, cz, Math.cos(a) * s, 3 + rnd() * 6, Math.sin(a) * s, 0.9 + rnd() * 0.8,
            lk.el === 'mochi' ? 1.1 : 0.42, 0.2, i % 3 ? mid : hot, emitOpts);
        }
        emitOpts.delay = 0; emitOpts.spin = 0;
        if (lk.el === 'heart') {
          L.card(Card.Heart, cx, gy + 2.2, cz, cr * 0.4, cr * 1.1, 0.6, mid, 1.5);
          for (let i = 0; i < (low ? 3 : 7); i++) {
            this.pick(0.8);
            L.card(Card.Heart, this.px, gy + 1 + rnd() * 2, this.pz, 0.4, 1.2, 0.55, i % 2 ? hot : mid, 1.4, 1, 0, 0, 0.05 + i * 0.04);
          }
        } else L.decal(Decal.Glyph, cx, gy, cz, cr * 0.85, cr * 1.05, 1.2, mid, 1, Glyph.Rose, 0.6);
        break;
      }
      case 'smoke': {
        L.card(Card.Vortex, cx, gy, cz, cr * 0.35, cr * 0.7, 1.1, mid, 1, 3.6);
        P.smokePuffs(cx, gy + 0.6, cz, lk.smoke, this.n(16), cr * 0.8, 2.2, 6, 2, 0.6, 2.4);
        P.swirl(cx, gy + 1.5, cz, _white, this.n(24), cr * 0.6, 14, 0.6, 0.14, 1.2);
        break;
      }
      case 'claw': {
        // Rokuogan / Rankyaku: radial claw scars and a double air-pressure ring.
        for (let i = 0; i < (low ? 2 : 4); i++) {
          const a = yaw + (i / 4) * TAU + 0.4;
          L.decal(Decal.Claw, cx + Math.cos(a) * cr * 0.45, gy, cz + Math.sin(a) * cr * 0.45, cr * 0.55, cr * 0.6, 1.6, mid, 1.3, 0, 0, a + 1.57);
          L.card(Card.Claw, cx, gy + 1.5, cz, cr * 0.4, cr * 0.95, 0.36, i % 2 ? hot : mid, 1.5, 0.8, a, (rnd() - 0.5) * 0.9, i * 0.04);
        }
        L.card(Card.AirRing, cx, gy + 1.4, cz, cr * 0.2, cr * 1.7, 0.45, _white, 1.4, 1, yaw, Math.PI / 2, 0.04);
        L.card(Card.AirRing, cx, gy + 1.6, cz, cr * 0.2, cr * 1.3, 0.4, hot, 1.2, 1, yaw + 1.57, 0, 0.08);
        this.debris(cx, cz, cr, 0x7d6a55);
        break;
      }
      case 'room': {
        L.decal(Decal.Glyph, cx, gy, cz, cr * 0.95, cr * 1.05, 1.3, mid, 1.2, Glyph.Room, 0.3);
        L.card(Card.AirRing, cx, gy + 0.1, cz, cr, cr * 1.05, 0.9, mid, 1, 1, 0, Math.PI / 2);
        for (let i = 0; i < (low ? 2 : 4); i++) {
          L.card(Card.Cross, cx, gy + 1.5, cz, cr * 0.6, cr * 0.9, 0.4, i % 2 ? hot : mid, 1.4, 1, yaw + i * 0.8, (i - 1.5) * 0.4, i * 0.05);
        }
        P.shards(cx, gy + 1, cz, hot, this.n(20), 10, 0.3, 0.8, 9, 0.6, 1.3, 0.7);
        break;
      }
    }
  }

  private dragonBolts(cx: number, cz: number, cr: number) {
    const gy = this.gy;
    for (let i = 0; i < (this.low ? 1 : 3); i++) {
      const a = rnd() * TAU;
      this.bolt(cx + Math.cos(a) * cr * 0.8, gy + 0.5, cz + Math.sin(a) * cr * 0.8,
        cx + Math.cos(a + 0.8) * cr, gy + 9 + rnd() * 5, cz + Math.sin(a + 0.8) * cr, 0xa855f7, 0xf3e8ff, 0.36, 0.36, 2);
    }
  }

  private debris(cx: number, cz: number, cr: number, dust: number) {
    const P = this.particles, gy = this.gy;
    P.shards(cx, gy + 0.4, cz, 0xd8c4a8, this.n(18), 12 + cr * 0.5, 0.36, 1, 24, 1, 0.8, 0.3);
    P.smokePuffs(cx, gy + 0.2, cz, dust, this.n(8), cr * 0.8, 1.8, 5, 1.6, 0.5, 0.6, 0.05);
  }

  private aftermath(cr: number, cx: number, cz: number) {
    const L = this.layers, P = this.particles, lk = this.lk, gy = this.gy, el = lk.el;
    const warm = el === 'fire' || el === 'magma' || el === 'plasma' || el === 'phoenix' || el === 'star';
    P.embers(cx, gy + 0.3, cz, warm ? 0xff8a2a : lk.mid, this.n(warm ? 26 : 16), cr * 0.85, 2.2, 2, 0.15, 1.35, 0.25);
    if (warm || el === 'quake' || el === 'galaxy' || el === 'rubber' || el === 'claw' || el === 'dragon' || el === 'crimson')
      P.smokePuffs(cx, gy + 0.5, cz, lk.smoke, this.n(warm ? 8 : 5), cr * 0.7, 2.2, 5.5, 2.8,
        el === 'rubber' ? 0.32 : 0.48, 0.9, 0.35);
    const mark = el === 'ice' || el === 'soul' ? Scorch.Frost
      : el === 'quake' || el === 'galaxy' || el === 'claw' || el === 'thunder' || el === 'dragon' ? Scorch.Cracks
      : el === 'dark' || el === 'gravity' ? Scorch.Void : Scorch.Burn;
    const tint = mark === Scorch.Frost ? 0xdff7ff : mark === Scorch.Void ? 0x07030c : el === 'magma' ? 0x1a0805 : 0x15100d;
    if (el !== 'heart' && el !== 'petal' && el !== 'string' && el !== 'smoke' && el !== 'room')
      L.scorch(mark, cx, gy, cz, cr * 0.85, mark === Scorch.Void ? 2.6 : 5, tint, mark === Scorch.Frost ? 0.6 : 0.72);
    if (warm) L.decal(Decal.Glow, cx, gy, cz, cr * 0.8, cr * 0.9, 2.8, el === 'plasma' || el === 'phoenix' ? lk.mid : 0xff5a14, 0.45, 0, 0, 0, 0.3);
  }

  // ---------------------------------------------------------------- after-R stance
  /**
   * Call every frame for each hero; `spec` null (or charges 0) fades the stance out.
   * `key` identifies the hero (the Fighter instance).
   */
  stanceTick(key: object, id: FighterId, form: number, spec: FollowUpSpec | null, charges: number,
    x: number, y: number, z: number, height: number, dt: number) {
    let ring = this.rings.find((s) => s.key === key);
    if (!ring && spec && charges > 0) ring = this.rings.find((s) => !s.key) ?? undefined;
    if (!ring) return;
    ring.key = key;
    const on = !!spec && charges > 0;
    ring.fade = Math.max(0, Math.min(1, ring.fade + (on ? dt * 5 : -dt * 4)));
    const u = ring.mat.uniforms;
    if (!on && ring.fade <= 0) {
      ring.key = null;
      ring.mesh.visible = false;
      return;
    }
    const lk = ultLook(id, form);
    const color = spec?.color ?? lk.mid;
    if (spec) {
      u.uColor.value.setHex(color);
      u.uHot.value.setHex(lk.hot);
      u.uMax.value = Math.max(1, spec.charges);
      u.uCharges.value = Math.max(0, charges);
    }
    u.uTime.value += dt;
    u.uFade.value = ring.fade;
    const size = 1.5 + Math.min(1.5, height * 0.18);
    ring.mesh.visible = true;
    ring.mesh.position.set(x, y + 0.09, z);
    ring.mesh.scale.setScalar(size);
  }

  update(dt: number) {
    this.layers.update(dt);
    this.particles.update(dt);
  }
  reset() {
    this.layers.reset();
    for (const r of this.rings) { r.key = null; r.fade = 0; r.mesh.visible = false; }
  }
  dispose() {
    this.layers.dispose();
    this.particles.dispose();
    for (const r of this.rings) { r.mesh.geometry.dispose(); r.mat.dispose(); }
    this.group.clear();
  }
}

function isFlameDragon(lk: Look) { return lk === FLAME_DRAGON; }
