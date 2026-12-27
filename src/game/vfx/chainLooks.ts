import type { FighterId } from '../../../shared/economyCatalog';
import type { SkillMotionStyle } from '../Fighter';
import { drawing as d, stepMotion, Tone, type Draw } from './stepShapes';
import { Matter } from './stepSolids';

/** What ties a hero to the thing it has thrown, the foe it has caught or the place it will return to. */
export type Strand = 'rubber' | 'links' | 'smoke' | 'string' | 'dark' | 'water' | 'thunder';

/** The picture of one step of a Q/E chain. */
export interface ChainLook {
  /** In the hand, thrown, or standing over an area for as long as it lasts. */
  art?: Draw;
  /** Comes again with every blow of an area. */
  beat?: Draw;
  /** What waits where a seed was planted. */
  seed?: Draw;
  strand?: Strand;
  motion?: SkillMotionStyle;
  /** Own colours of the light, when those of the hero's R would not do: its body and its core. */
  mid?: number;
  hot?: number;
}

const { SKIN, HAKI, BROWN, STEEL, WHITE } = Tone;
const { Lava, Flame, Ice, Metal, Spirit } = Matter;

const LOOKS: Partial<Record<FighterId, { q?: ChainLook[]; e?: ChainLook[] }>> = {
  luffy: { q: [{ art: d('fist', 'hand', SKIN, 0, .85), strand: 'rubber', motion: 'rocket_slingshot' }, { art: d('twin', 'hand', SKIN, 0, .9), strand: 'rubber' }] },
  luffy_post_ts: { q: [{ art: d('orb', 'hand', WHITE, 0, 1.25), motion: 'spin_tornado' }, { art: d('hammer', 'sky', WHITE, 0, 1.5), motion: 'overhead_cleave' }] },
  zoro: { e: [{ art: d('cross', 'hand', 0x34ff92, 0, .8), motion: 'sword_slash' }, { art: d('nine', 'hand', 0x34ff92, 0, .8), motion: 'sword_iaido' }] },
  zoro_pre_ts: { q: [{ art: d('cross', 'hand', 0x9dff6a) }, { art: d('nine', 'spot', 0x9dff6a), motion: 'storm_spiral' }] },
  sanji: { q: [{ motion: 'rocket_slingshot' }, { art: d('pillar', 'rise', 0xff7a1e, 0, .8), motion: 'overhead_cleave' }] },
  sanji_pre_ts: { e: [{ motion: 'handstand_spin' }] },
  nami_pre_ts: { e: [{ art: d('bolt', 'spot', 0x7fd4ff, 0, 1.1) }] },
  nami_storm: { e: [{ art: d('cloud', 'spot', 0x2c3150, 0, 1, 1), beat: d('bolt', 'spot', 0x6fd6ff, 0, .8) }] },
  usopp_sogeking: { q: [{ beat: d('lances', 'rise', STEEL, Metal, .34, 9), motion: 'combo_sweep_low' }] },
  usopp_snipe: { e: [{ art: d('beast', 'fly', 0x4fbf4a, Spirit, 1.05), seed: d('lances', 'rise', 0x6fae3a, 0, .3, 5) }] },
  chopper_pre_ts: { q: [{ art: d('palm', 'hand', BROWN, 0, 1.05) }] },
  chopper_monster: { e: [{ art: d('orb', 'hand', 0xc58a55, 0, 1.7), motion: 'combo_uppercut' }, { art: d('horns', 'hand', 0x7b4a28, 0, 1.1), mid: 0xffb36b, hot: 0xfff0d8 }] },
  robin_pre_ts: { q: [{ beat: d('hands', 'spot', SKIN, 0, .9, 8), motion: 'sky_summon_ult' }] },
  robin_bloom: { e: [{ art: d('hands', 'spot', SKIN, 0, .9, 7) }] },
  franky_pre_ts: { q: [{ art: d('fist', 'fly', 0xc93a30, Metal, 1.1), strand: 'links' }] },
  franky_cyborg: { q: [{ art: d('salvo', 'fly', 0xc93a30, Metal, .8, 3) }] },
  brook_pre_ts: { q: [{ motion: 'sword_iaido' }] },
  brook_soul: { e: [{ art: d('soul', 'hand', 0x8fdcff, Spirit, 1.05) }, { art: d('soul', 'hand', 0x8fdcff, Spirit, 1.05) }] },
  jinbe_tide: { q: [{ art: d('beast', 'fly', 0x2cafff, Spirit, 1), strand: 'water' }] },
  boa_empress: { q: [{ art: d('heart', 'fly', 0xff4fa8, 0, .8) }] },
  smoker_white: { q: [{ art: d('fist', 'fly', 0xe6edf2, Spirit, 1.1), strand: 'smoke' }] },
  law_surgeon: { q: [{ art: d('knife', 'hand', 0x62ffcf, Spirit, 1) }, { art: d('knife', 'hand', 0x62ffcf, Spirit, 1.05) }] },
  ace_flame: { q: [{ art: d('pillar', 'rise', 0xff6a14), seed: d('sparks', 'spot', 0xb8ff5a, 0, .7, 9), motion: 'sky_summon_ult' }] },
  enel_god: { q: [{ motion: 'spin_tornado' }, { art: d('bolt', 'spot', 0x5fc8ff, 0, 1.15) }] },
  magellan_venom: { q: [{ beat: d('hydra', 'rise', 0x7a22c4, Spirit, .8, 1), mid: 0x8b2be2, hot: 0xb8ff3a }] },
  marco_phoenix: { q: [{ art: d('wings', 'hand', 0x1fd8ff, 0, 1.1) }, { art: d('wings', 'spot', 0x1fd8ff, 0, 1.2), motion: 'spin_tornado' }] },
  doflamingo_string: { e: [{ art: d('threads', 'fly', 0xff9fd0), strand: 'string' }] },
  kizaru_light: { q: [{ art: d('road', 'hand', 0xffd640) }], e: [{ art: d('orb', 'fly', 0xffe37a, Spirit, .6), motion: 'beam_cast' }] },
  akainu_magma: { q: [{ beat: d('fist', 'rise', 0x4a120a, Lava, .8) }] },
  aokiji_frost: { e: [{ beat: d('lances', 'rise', 0x9fe9ff, Ice, .6, 7), motion: 'ground_slam' }] },
  katakuri_mochi: { e: [{ art: d('orb', 'hand', 0xf7ebee, 0, 1.5), motion: 'combo_uppercut' }, { art: d('fist', 'hand', 0x2a1f29, 0, 1.15) }] },
  fujitora_gravity: { e: [{ art: d('press', 'spot', 0xa86bff), motion: 'overhead_cleave' }] },
  kaido: { q: [{ art: d('club', 'hand', 0x6d6a78, Metal, 1.1), motion: 'thunder_bagua_blitz' }] },
  bigmom_soul: { e: [{ art: d('sun', 'sky', 0xff8a1c, Flame, .8), motion: 'sky_summon_ult' }, { art: d('sun', 'fly', 0xff8a1c, Flame, 1) }] },
  lucci_cp0: { q: [{ art: d('claw', 'hand', 0xff7a1c, 0, .95), motion: 'combo_lunge_pierce', mid: 0xff6414, hot: 0xffc24a }], e: [{ art: d('claw', 'spot', 0xff7a1c, 0, 1.3), motion: 'twin_bazooka', mid: 0xff6414, hot: 0xffc24a }] },
  loki_elbaf: { e: [{ art: d('hammer', 'fly', 0x5a5f73, Metal, 1.2), strand: 'thunder' }] },
  sengoku_buddha: { e: [{ art: d('palm', 'hand', 0xffc93a, Metal, 1.2), motion: 'twin_bazooka' }, { art: d('palm', 'fly', 0xffc93a, Metal, 1.5), motion: 'twin_bazooka' }] },
  shanks_crimson: { q: [{ art: d('cut', 'hand', 0xff1f45, 0, 1.1) }, { art: d('cut', 'fly', 0xff1f45, 0, 1.2) }] },
  garp_fist: { e: [{ art: d('fist', 'fly', HAKI, 0, 1.15) }] },
  whitebeard_quake: { q: [{ beat: d('crack', 'spot', 0xffffff, 0, .9), motion: 'twin_bazooka' }] },
  blackbeard_dark: { q: [{ art: d('orb', 'fly', 0x0b0512, 0, .9), strand: 'dark' }, { art: d('crack', 'spot', 0xffffff, 0, .9), motion: 'twin_bazooka' }] },
  rayleigh_dark: { q: [{ art: d('cut', 'hand', 0xffcf66, 0, 1.05) }] },
  roger_king: { e: [{ art: d('cut', 'hand', 0xd4002a, 0, 1.05) }, { art: d('cut', 'hand', 0xd4002a, 0, 1.45) }] },
};


const PLAIN: ChainLook = {};
export function chainLook(id: FighterId, band: 'Q' | 'E', step: number): ChainLook {
  const row = LOOKS[id]?.[band === 'Q' ? 'q' : 'e'];
  return row ? row[Math.min(row.length - 1, Math.max(0, step))] : PLAIN;
}
/** How the hero moves its body for this step; nothing when any of its own strokes will do. */
export function chainMotion(id: FighterId, band: 'Q' | 'E', step: number, moves: boolean): SkillMotionStyle | undefined {
  const look = chainLook(id, band, step), art = look.art ?? look.beat;
  return look.motion ?? (art ? stepMotion(art, 'chain', moves ? 'dash' : 'cast') : undefined);
}
