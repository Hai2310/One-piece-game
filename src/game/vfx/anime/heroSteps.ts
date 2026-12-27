import type { FighterId } from '../../../../shared/economyCatalog';
import {
  after, all, arcBolt, as, beam, cage, cloud, coil, cross, dash, donuts, flurry, forest, guard, gust, hands, hole, hurl, iai, jabs, kamusari, kicks, meteor, pillar, pound, punch, quake, rain, roar,
  room, scatter, send, shots, slam, slash, spears, spin, stand, storm, strike, strings, tide, torrent, twister, within, zap, type Cue,
} from './moves';
import { Puff } from './puffs';
import { Shell } from './shells';
import { Stuff, type StuffKind } from './solids';
import { Matter } from './spirits';
import type { Tone } from './brushes';

type Of = [StuffKind, Tone];
const ICE: Of = [Stuff.Ice, 'ice'], EARTH: Of = [Stuff.Rock, 'earth'], STONE: Of = [Stuff.Rock, 'stone'], LEAF: Of = [Stuff.Candy, 'leaf'], ROCKET: Of = [Stuff.Metal, 'redmetal'];
const demon = (size = 1.7): Cue => stand('demon', size);
const flying = (what: Parameters<typeof scatter>[0], n = 14, size = 1.2): Cue => scatter(what, n, size, { end: 0 });

/**
 * What an ultimate does when R is pressed again, as named in `shared/ultimateSteps.ts`: one drawing per form, or one for
 * every press of a chain. Nothing where the R itself is held back and let go: that is drawn as the R.
 */
const STEPS: Partial<Record<FighterId, (Cue | Cue[] | null)[]>> = {
  // The straw hats before and after the two years.
  luffy: [all(punch(2, { n: 2 }), roar(1.1, { cone: true })), all(slam(1.8), after(0.04, roar(0.7))), null],
  luffy_post_ts: [
    as('gear4', within(1.4, { of: STONE, n: 6 })),
    as('redhawk', all(punch(2), send('bird', 1.8, { matter: Matter.Flame, tone: 'fire', flap: 5, boom: 0.6 }))),
    null,
    [as('gear4', all(slam(1.9), zap(1.1))), as('gear4', all(slam(2.1), roar(1.1), zap(1.2)))],
    all(hurl(1.9), as('goldvolt', after(0.02, zap(0.9))), flying(Puff.Glint, 12)),
  ],
  zoro: [
    [all(iai(1.4), cross(1.5)), all(iai(1.4), spin(1.1), cross(1.8))],
    all(demon(2), slash(6, { size: 1.3 }), after(0.05, cross(1.5))),
    all(slash(3, { size: 1.5, flat: true }), twister(1.1, { body: 'dragon', end: 0.5 }), after(0.05, cross(1.9))),
  ],
  zoro_pre_ts: [
    all(iai(1.9), slash(1, { size: 1.4 })),
    as('fire', all(slash(3, { size: 1.3 }), within(1.4))),
    [all(demon(1.5), iai(1.3), slash(5, { size: 1.15 })), all(demon(1.7), slash(6, { size: 1.3 }), after(0.04, cross(1.6)))],
  ],
  sanji: [
    all(spin(1.1), slam(1.8, { body: 'boot' })),
    [all(slam(1.8, { body: 'boot' }), pillar(1, 1.1)), all(slam(1.9, { body: 'boot' }), pillar(4, 1))],
    all(hurl(1.8), kicks(6, 1.1, 0.5), pillar(1, 1.3)),
  ],
  sanji_pre_ts: [all(send('boot', 2), roar(0.9, { cone: true })), all(kicks(12, 1.25, 1.2), pillar(1, 1))],
  nami_pre_ts: [as('goldvolt', strike(8, 1.45)), all(as('water', cloud(1)), as('goldvolt', strike(4, 1.35)))],
  nami_storm: [all(within(1.2), strike(3, 1.5, { cloud: false })), all(strike(9, 1.6), pillar(1, 1.2, { shell: Shell.Volt }))],
  usopp_sogeking: [all(as('gale', cloud(1.5)), as('fire', after(0.05, pillar(1, 0.9)))), null],
  usopp_snipe: [all(forest(16, 1.5, LEAF), flying(Puff.Leaf, 12)), all(as('powder', shots(1, { size: 2.4, v: 42 })), as('fire', within(1.1)))],
  chopper_pre_ts: [
    all(guard({ size: 1.5 }), send('hoof', 1.7), flying(Puff.Petal, 16)),
    [all(slam(1.7, { body: 'hoof' }), flying(Puff.Petal)), all(slam(1.9, { body: 'hoof' }), roar(1), flying(Puff.Petal, 20))],
    all(hurl(2), roar(0.9)),
  ],
  chopper_monster: [
    all(flurry(9, 1, 'hoof', { end: 0.4 }), slam(1.6, { body: 'hoof' }), flying(Puff.Petal, 12)),
    all(forest(9, 1.4, EARTH, { end: 0.6 }), jabs(4, 1.6, { kind: 'claw', end: 1.3 }), roar(1, { cone: true })),
    all(hurl(2.1), slam(1.7, { body: 'hoof' })),
  ],
  robin_pre_ts: [all(hands(6, 1, { end: 0.4 }), within(1.2)), all(hurl(1.6), hands(9, 1, { end: 0.6 }))],
  robin_bloom: [
    all(slam(2.1, { body: 'boot', matter: Matter.Flesh, tone: 'skin', n: 2 }), flying(Puff.Petal, 20, 1.4)),
    all(stand('demon', 1.9, { matter: Matter.Ghost, tone: 'orchid' }), hands(2, 1.45, { giant: true, end: 0.7 }), within(1.2)),
  ],
  franky_pre_ts: [null, all(send('fist', 2, { hoops: 3 }), as('metal', shots(3, { size: 0.9, end: 0.4 })))],
  franky_cyborg: [null, all(as('metal', spears(12, ROCKET, 1.3, { bow: 0.5, end: 1.3 })), gust(1.7)), all(send('fist', 2.2, { hoops: 3 }), as('laser', within(0.9)))],
  brook_pre_ts: [all(iai(1.6), jabs(5, 1.2, { end: 0.4 }), flying(Puff.Note)), all(slash(3, { size: 1.3 }), within(1), flying(Puff.Note, 10))],
  brook_soul: [all(slash(2, { size: 1.2 }), as('ice', within(1.3, { of: ICE, n: 8 }))), all(iai(1.8), flying(Puff.Skull, 9))],
  jinbe_tide: [all(hurl(1.8), twister(1.2, { shell: Shell.Water, body: 'shark', end: 0.6 })), all(within(1.4), pillar(1, 1, { shell: Shell.Water }), roar(0.7, { cone: true }))],
  boa_empress: [all(within(1.4, { of: STONE, n: 14 }), flying(Puff.Heart, 12)), null],
  smoker_white: [all(hurl(1.8), coil(3, 1.1, { end: 0.4 })), all(dash({ size: 1.8, end: 0 }), send('fist', 1.9, { hoops: 3 }))],
  law_surgeon: [all(room(0.9), iai(1.2), within(1.5)), all(within(1.5), pillar(1, 1.1, { shell: Shell.Light }), arcBolt(1, 1.2))],

  // Marines and other powers.
  ace_flame: [all(pillar(1, 2, { tall: 7 }), after(0.04, pillar(6, 1))), all(flying(Puff.Glint, 18), within(1.4), pillar(1, 1)), null],
  enel_god: [
    [all(pillar(1, 1.6, { shell: Shell.Volt }), strike(2, 1.4)), all(pillar(1, 1.8, { shell: Shell.Volt }), strike(4, 1.6)), all(pillar(1, 2.1, { shell: Shell.Volt }), strike(6, 1.9), zap(1.2))],
    all(meteor(2.3, { sun: true }), after(0.08, strike(9, 1.6))),
    all(strike(5, 1.8), zap(1.4)),
  ],
  magellan_venom: [all(send('dragon', 1.9, { n: 3, spread: 1.9, from: 'under' }), pillar(5, 0.9, { shell: Shell.Water })), all(within(1.6), cloud(1.1, { skull: true }))],
  marco_phoenix: [
    all(dash({ body: 'bird', size: 1.7, flap: 8, end: 0 }), slam(1.7), flying(Puff.Feather, 16)),
    all(guard({ size: 1.6, shell: Shell.Flame }), send('bird', 1.8, { flap: 8 }), flying(Puff.Feather, 16)),
    all(send('bird', 2.6, { from: 'under', flap: 5, boom: 0.7 }), pillar(7, 1.1), flying(Puff.Feather, 22, 1.5)),
  ],
  doflamingo_string: [all(strings(9, { size: 1.4 }), slash(3, { size: 1.2 })), all(cage(1.3), storm(0.9, { shell: Shell.Threads })), all(strings(10, { fall: true, size: 1.4, end: 0.5 }), after(0.03, cross(1.6)))],
  kizaru_light: [all(slam(1.8, { body: 'boot' }), pillar(1, 1.3, { shell: Shell.Light })), [all(iai(1.6), beam(0.9, { life: 0.3 })), all(iai(1.6), rain(16, 'light', 1.1, { end: 1.3 }))]],
  akainu_magma: [all(send('fist', 2.8, { from: 'under' }), pillar(6, 1.1)), all(send('fist', 1.8), pillar(1, 1.6))],
  aokiji_frost: [all(send('bird', 2.3, { flap: 4 }), forest(16, 1.4, ICE)), within(1.6, { of: ICE, n: 16 })],
  katakuri_mochi: [
    all(donuts(3, 1.4, { iron: true }), roar(0.8, { cone: true })),
    all(tide(1.5), rain(9, 'fist', 1.1, { matter: Matter.Flesh, tone: 'iron', end: 0.8 })),
    all(hurl(2), coil(3, 1.2, { end: 0.4 })),
  ],
  fujitora_gravity: [all(hole(1.7, { ball: false }), slam(1.8)), [meteor(1.8), meteor(1.3, { n: 4 })], null],
  kaido: [
    all(slam(2), zap(1.3), strike(3, 1.4, { cloud: false, end: 0.6 })),
    torrent(1.9, { boom: 1.4 }),
    [all(slam(2.1), zap(1.3)), all(slam(2.2, { n: 2 }), roar(1.3), zap(1.2))],
    all(dash({ body: 'dragon', size: 1.9, end: 0 }), slam(2), pillar(6, 1.2)),
  ],
  bigmom_soul: [all(stand('demon', 1.8, { matter: Matter.Ghost, tone: 'love' }), within(1.5), flying(Puff.Skull, 9)), [as('sun', all(meteor(1.8, { sun: true }), pillar(4, 1))), as('goldvolt', all(strike(7, 1.7), zap(1)))]],
  lucci_cp0: [
    [all(iai(1.4), jabs(6, 1.25, { end: 0.4 })), all(iai(1.4), jabs(10, 1.45, { kind: 'claw', end: 1.3 }))],
    all(punch(2, { n: 2, steam: false }), roar(1.2)),
    all(within(1.5, { of: STONE, n: 10 }), as('quake', after(0.04, within(1)))),
  ],
  loki_elbaf: [
    all(spears(1, [Stuff.Metal, 'gold'], 3.2, { end: 1.3 }), arcBolt(3, 1.5)),
    all(hurl(2), strike(4, 1.6, { end: 0.7 })),
    all(as('blackflame', storm(1.15)), strike(7, 1.6, { cloud: false, end: 0.6 })),
    as('blackflame', all(torrent(2, { boom: 1.4 }), strike(5, 1.8, { cloud: false, end: 0.6 }))),
  ],
  sengoku_buddha: [all(guard({ size: 1.6, shell: Shell.Light }), send('palm', 2.2), roar(0.9, { cone: true })), null],
  shanks_crimson: [all(roar(2), storm(0.9, { shell: Shell.Skirt })), all(iai(1.9), after(0.03, cross(1.4)), roar(0.8, { cone: true }))],
  garp_fist: [null, [send('fist', 2, { from: 'sky', hoops: 3 }), send('fist', 1.6, { from: 'sky', n: 3, spread: 1.3, gap: 0.05 }), all(send('fist', 2.7, { from: 'sky', hoops: 3 }), roar(1))]],
  whitebeard_quake: [all(quake(1.45, { n: 3 }), within(1.4)), all(as('water', tide(1.9)), quake(1.2)), all(hurl(2), quake(1.6))],
  blackbeard_dark: [all(hurl(1.9), cloud(1.1)), all(hole(1.9), as('quake', after(0.2, quake(1.7, { n: 2 }))))],
  rayleigh_dark: [[iai(1.8), all(iai(1.5), after(0.03, cross(1.8)))], all(iai(1.9), as('crimson', roar(1, { cone: true })))],
  roger_king: [null, [all(iai(1.8), roar(1, { cone: true })), all(kamusari(1.1), after(0.03, cross(1.7)), roar(1.2, { cone: true }))]],
};
/** The fist of the Snakeman turns in the air and strikes somewhere else. The arm and the fist themselves: `StepArt.python`. */
const PYTHON: Cue = all(pound(1.8, { end: 1.5 }), zap(0.9));

/** `stage`: 2 for the first further press, 3 for the one after it. */
export function stepOf(id: FighterId, form: number, stage: number, snake = false): Cue | null {
  if (snake && id === 'luffy_post_ts' && form === 3) return PYTHON;
  const row = STEPS[id], q = row?.[Math.min(row.length - 1, Math.max(0, form))] ?? null;
  return Array.isArray(q) ? q[Math.min(q.length, Math.max(1, stage - 1)) - 1] : q;
}
