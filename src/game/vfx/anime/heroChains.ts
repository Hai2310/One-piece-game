import type { FighterId } from '../../../../shared/economyCatalog';
import type { FollowBand, FollowKind } from '../../../../shared/followUps';
import type { BrushName, Tone } from './brushes';
import {
  after, all, arcBolt, as, bed, blink, breath, cloud, cross, dash, donuts, forest, guard, gust, hands, hole, hop, iai, jabs, nova, overcast, pillar, quake, rain, roar, room, scatter, send, shots, slam, slash, spears, spin, strike, sun, sweep, trace, trade, twister, wave, within, zap, type Cue,
} from './moves';
import { Stroke } from './arcs';
import { oniGiri, rashomon, sonson, tatsumaki } from './santoryu';
import { Mark } from './ground';
import { Puff } from './puffs';
import { Shell } from './shells';
import { Stuff, type StuffKind } from './solids';
import { Matter, type MatterKind, type SpiritName } from './spirits';

type Of = [StuffKind, Tone];
/** A thing that is thrown and that the game itself steers: out to a foe, or out and home again. */
export interface Flown { body?: SpiritName; size?: number; matter?: MatterKind; tone?: Tone; flap?: number; spin?: number }
/** One press of a chain. */
export interface ChainStep {
  /** When the key is pressed; its greatest blow falls with the harm. */
  go?: Cue;
  /** Each blow of an area, each hop from foe to foe. */
  beat?: Cue;
  flown?: Flown;
}
type Step = Cue | ChainStep;

const ICE: Of = [Stuff.Ice, 'ice'], EARTH: Of = [Stuff.Rock, 'earth'], STONE: Of = [Stuff.Rock, 'stone'], LEAF: Of = [Stuff.Candy, 'leaf'], STEEL: Of = [Stuff.Metal, 'steel'], ROCKET: Of = [Stuff.Metal, 'redmetal'];
const HEART: Of = [Stuff.Candy, 'love'], SILK: Of = [Stuff.Glass, 'thread'], IRON: Of = [Stuff.Metal, 'iron'];
const strewn = (what: Parameters<typeof scatter>[0], n = 10, size = 1.1): Cue => scatter(what, n, size, { end: 0 });
/** The golden wheel behind a Buddha. */
const halo: Cue = (c) => { for (const i of [0, 1]) c.hoop(c.x - c.dx * 0.6, c.y + 0.72 * c.s.height, c.z - c.dz * 0.6, (1.25 - 0.4 * i) * c.k, i ? c.b.spark : c.b.tone, 0.85, { grow: 1.12, delay: 0.05 * i }); };
/** In the hero's own fire once its form burns, before that in plain flames. */
const burning = (q: Cue, by: BrushName = 'fire'): Cue => { const lit = as(by, q); return (c) => (c.b.boom === 'fire' ? q : lit)(c); };
const shut = (o: Parameters<typeof guard>[0] = {}): Cue => guard({ back: false, ...o });

/** Every press after a Q or an E, and every charged click, as named in `shared/followUps.ts`. */
const CHAINS: Partial<Record<FighterId, Partial<Record<FollowBand, Step[]>>>> = {
  // The straw hats before and after the two years.
  luffy: { Q: [all(dash({ size: 1.15, end: 0.7 }), roar(0.42, { cone: true })), all(dash({ size: 1.3, end: 0.95 }), after(0.03, roar(0.55, { cone: true })))] },
  luffy_post_ts: {
    Q: [{ beat: hop(1.05) }, slam(1.12, { body: 'fist' })],
    R: [all(slam(1.15, { body: 'fist' }), as('goldvolt', zap(0.45, { n: 5 })))],
  },
  zoro: {
    Q: [wave(3, { size: 1.8, gap: 0.05, fan: 0.12, great: 1.5, trio: true })],
    E: [all(shut(), rashomon(0.86)), all(iai(1.7), sonson(1))],
    R: [wave(3, { size: 1.9, gap: 0.045, fan: 0.17, v: 34, great: 1.55, trio: true })],
  },
  zoro_pre_ts: { Q: [all(iai(1.2), oniGiri(0.9)), tatsumaki(0.95, true)], E: [all(iai(1.4), sonson(0.96))] },
  sanji: {
    Q: [all(dash({ size: 1.05, end: 0.7 }), as('gale', roar(0.4, { cone: true }))), burning(slam(1.1, { body: 'boot' }))],
    E: [burning(nova(1, { shell: Shell.Flame }))],
    R: [burning(all(spin(0.95, { shell: Shell.Flame, n: 5 }), jabs(4, 0.8, { kind: 'kick', end: 0.5 })))],
  },
  sanji_pre_ts: { Q: [sweep(1.05, { end: 0.9 })], E: [all(spin(0.95, { n: 5 }), jabs(4, 0.85, { kind: 'kick', end: 0.5 }))] },
  nami_pre_ts: { Q: [as('goldvolt', arcBolt(2, 0.85))], E: [all(strike(3, 1.05, { end: 0.95 }), as('water', cloud(0.55)))] },
  nami_storm: { E: [{ go: all(overcast(1), bed(Mark.Glow, { tone: 'storm', up: 0.3, edge: false })), beat: strike(2, 0.85, { cloud: false, end: 0.75 }) }] },
  usopp_sogeking: {
    Q: [{ go: all(bed(Mark.Dust, { tone: 'earth', up: 0.3, edge: false }), forest(13, 0.42, STEEL, { end: 0.4 })), beat: forest(7, 0.42, STEEL, { end: 0.45 }) }],
    E: [as('fire', all(shots(1, { size: 1.9, v: 44, end: 1 }), send('bird', 0.8, { flap: 7, boom: 0.4, v: 40 })))],
  },
  usopp_snipe: { E: [all(send('hound', 1.45, { matter: Matter.Ghost, tone: 'leaf', from: 'under', boom: 1.05 }), forest(9, 0.9, LEAF, { end: 0.5 }))] },
  chopper_pre_ts: { Q: [all(slam(1.1, { body: 'hoof' }), strewn(Puff.Petal, 12))] },
  chopper_monster: { Q: [all(sweep(1.1, { end: 1 }), strewn(Puff.Petal, 8))], E: [all(shut({ size: 1.1 }), strewn(Puff.Petal, 8)), nova(1, { of: EARTH })] },
  robin_pre_ts: { Q: [{ go: bed(Mark.Dust, { up: 1.1, edge: false }), beat: hands(5, 0.72, { end: 0.55 }) }] },
  robin_bloom: { E: [all(blink({ end: 0 }), hands(6, 0.85, { end: 0.95 }), strewn(Puff.Petal, 12))] },
  franky_pre_ts: { Q: [{ go: gust(0.6), flown: { body: 'fist', size: 1.15 } }] },
  franky_cyborg: { Q: [spears(3, ROCKET, 0.85, { bow: 0.5, end: 0.95 })], E: [as('laser', nova(1, { shell: Shell.Light }))] },
  brook_pre_ts: { Q: [trace(1)] },
  brook_soul: {
    E: [all(iai(1.05), strewn(Puff.Note, 8)), all(dash({ size: 1.2, end: 0.9 }), strewn(Puff.Skull, 5))],
    R: [as('ice', all(cross(1), forest(6, 0.8, ICE, { end: 0.4 })))],
  },
  jinbe_tide: { Q: [{ go: as('water', gust(0.5)), flown: { body: 'shark', size: 1.35 } }] },
  boa_empress: {
    Q: [shots(1, { kind: Puff.Heart, size: 1.7, v: 38, end: 0.9 })],
    E: [all(slam(1.08, { body: 'boot' }), forest(6, 0.85, STONE, { end: 0.4 }))],
    R: [all(spears(3, HEART, 0.95, { end: 0.8 }), strewn(Puff.Heart, 5))],
  },
  smoker_white: { Q: [{ go: gust(0.6), flown: { body: 'snake', size: 1.2 } }], E: [nova(1, { shell: Shell.Smoke })] },
  law_surgeon: { Q: [trade(1), all(blink({ end: 0 }), cross(0.95))], R: [all(room(0.5), cross(1.05))] },

  // Marines and other powers.
  ace_flame: {
    Q: [all(within(0.95), pillar(1, 0.95), strewn(Puff.Glint, 6))],
    E: [slam(1.15, { body: 'fist' })],
    R: [shots(3, { size: 1.05, v: 42, end: 0.8, spread: 0.35, span: 0.07 })],
  },
  enel_god: {
    Q: [{ beat: hop(1.05) }, all(pillar(1, 1, { shell: Shell.Volt }), strike(2, 1, { cloud: false, end: 0.9 }))],
    R: [arcBolt(2, 1)],
  },
  magellan_venom: { Q: [{ go: all(bed(Mark.Pool), send('dragon', 1.15, { from: 'under', boom: 0.5 })), beat: pillar(1, 0.55, { shell: Shell.Water, tall: 3 }) }] },
  marco_phoenix: {
    Q: [dash({ body: 'bird', size: 1.25, flap: 8, end: 0.95 }), all(nova(1, { shell: Shell.Flame }), strewn(Puff.Feather, 10))],
    R: [all(wave(1, { size: 1.25, v: 34 }), send('bird', 0.95, { flap: 9, boom: 0.5, v: 30 }))],
  },
  doflamingo_string: { E: [{ go: slash(1, { size: 0.7, end: 0 }), flown: {} }], R: [spears(3, SILK, 0.95, { end: 0.85 })] },
  kizaru_light: {
    Q: [all(blink({ end: 0 }), iai(1))],
    E: [rain(9, 'light', 0.85, { wide: 0.9, span: 0.12, end: 0.95 })],
    R: [iai(1.15)],
  },
  akainu_magma: {
    Q: [{ go: bed(Mark.Lava), beat: send('fist', 0.95, { from: 'under', boom: 0.62 }) }],
    E: [slam(1.15, { body: 'fist' })],
    R: [send('fist', 1.3, { from: 'sky', boom: 0.95, v: 34 })],
  },
  aokiji_frost: {
    Q: [all(sweep(1, { end: 0.8 }), forest(5, 0.75, ICE, { end: 0.4 }))],
    E: [{ go: bed(Mark.Ice, { up: 0.6 }), beat: forest(9, 0.82, ICE, { end: 0.6 }) }],
    R: [spears(1, ICE, 2, { end: 1 })],
  },
  katakuri_mochi: { E: [shut(), all(blink({ end: 0 }), donuts(2, 1.05, { iron: true }))], R: [spears(1, IRON, 2.1, { end: 1 })] },
  fujitora_gravity: { E: [{ go: all(bed(Mark.Pull, { spin: 5 }), hole(0.75, { ball: false })), beat: slam(0.82) }] },
  kaido: { Q: [all(iai(1.25), after(0.02, zap(0.6, { n: 6 })))], E: [all(slam(1.2), zap(0.6, { n: 6 }))], R: [all(sweep(1.02, { end: 1 }), zap(0.5, { n: 5 }))] },
  bigmom_soul: {
    Q: [as('sun', spin(1.05, { shell: Shell.Flame, n: 5 }))],
    E: [{ go: overcast(0.55), beat: all(as('sun', nova(0.9, { shell: Shell.Flame, end: 0.5 })), as('goldvolt', strike(1, 0.8, { cloud: false, end: 0.6 }))) }, as('sun', sun(0.85, { hold: 0 }))],
  },
  lucci_cp0: { Q: [all(iai(1.05), jabs(3, 1, { kind: 'claw', end: 0.95 }))], E: [all(slam(1.08), after(0.02, roar(0.55)))], R: [wave(2, { size: 1.05, kind: Stroke.Blade, fan: 0.1, gap: 0.04, v: 36 })] },
  loki_elbaf: { Q: [all(slam(1.2), forest(7, 1, EARTH, { end: 0.4 }))], E: [{ go: arcBolt(1, 0.5), flown: {} }] },
  sengoku_buddha: { Q: [nova(1, { shell: Shell.Light })], E: [all(shut({ size: 1.15 }), halo), all(send('palm', 1.45, { boom: 0.62, v: 34 }), roar(0.42, { cone: true }))] },
  shanks_crimson: { Q: [iai(1.1), all(wave(1, { size: 1.55, v: 38, end: 0.9 }), roar(0.5, { cone: true }))], E: [nova(1)], R: [wave(1, { size: 1.55, v: 40, end: 0.8 })] },
  garp_fist: { Q: [send('fist', 1.35, { v: 36, boom: 0.8 })], E: [send('fist', 1.1, { v: 40, hoops: 3, boom: 0.9 })], R: [send('fist', 1.55, { v: 38, hoops: 3, boom: 0.66 })] },
  whitebeard_quake: { Q: [{ go: bed(Mark.Rift, { up: 0.5 }), beat: all(quake(0.85), as('water', pillar(1, 0.7, { shell: Shell.Water, tall: 4 }))) }], E: [quake(0.82)], R: [quake(0.9)] },
  blackbeard_dark: { Q: [{ go: all(breath(0.45, { mouth: false, wide: 0.2, n: 18 }), roar(0.36, { cone: true })), flown: {} }, as('quake', quake(0.8))], E: [hole(1.25, { own: true, ball: false })] },
  rayleigh_dark: { Q: [all(blink({ end: 0 }), cross(1))], E: [sweep(1, { end: 0.9 })] },
  roger_king: { Q: [all(slam(1.15), roar(0.5))], E: [sweep(1, { end: 0.85 }), all(slam(1.15), cross(1, { end: 0.7 }))], R: [all(sweep(1.02, { end: 1 }), roar(0.55, { cone: true }))] },
};
/** For a step nobody has drawn yet: its shape in the hero's own element. */
const PLAIN: Record<FollowKind, Step> = {
  dash: dash({ end: 0.8 }), return: dash({ size: 1.2, end: 0.9 }), swap: trade(1), slam: slam(1.1), shadow: cross(1), burst: pillar(1, 0.95), ricochet: { beat: hop(1) }, echo: trace(1), guard: shut(),
  field: { go: bed(Mark.Glow), beat: within(0.8) }, spin: spin(1, { n: 5 }), nova: nova(1), cleave: sweep(1), wave: wave(1, { size: 1.2 }), pierce: shots(1, { size: 1.8, v: 40 }), reach: slash(1, { size: 1.2 }),
  hook: { go: gust(0.5), flown: {} }, boomerang: { go: gust(0.5), flown: {} }, chain: arcBolt(2, 0.9),
};
const steps = new Map<Cue, ChainStep>();

/** `step` 0 is the first press after the skill. */
export function chainOf(id: FighterId, band: FollowBand, step: number, kind: FollowKind): ChainStep {
  const row = CHAINS[id]?.[band], s = row?.[Math.min(row.length - 1, Math.max(0, step))] ?? PLAIN[kind];
  if (typeof s !== 'function') return s;
  let out = steps.get(s);
  if (!out) steps.set(s, out = { go: s });
  return out;
}
/** Which presses have a drawing of their own. */
export const chainDrawn = (id: FighterId, band: FollowBand): number => CHAINS[id]?.[band]?.length ?? 0;
