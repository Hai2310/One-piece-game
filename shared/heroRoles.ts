import type { FighterId } from './economyCatalog';

export type HeroRole = 'ASSASSIN' | 'FIGHTER' | 'MARKSMAN' | 'MAGE' | 'TANK' | 'SUPPORT';

export const HERO_ROLES: readonly HeroRole[] = [
  'ASSASSIN',
  'FIGHTER',
  'MARKSMAN',
  'MAGE',
  'TANK',
  'SUPPORT',
];

export const HERO_ROLE_META: Record<
  HeroRole,
  { vi: string; en: string; icon: string; color: string }
> = {
  ASSASSIN: { vi: 'Sát Thủ', en: 'Assassin', icon: '🗡️', color: '#f87171' },
  FIGHTER: { vi: 'Đấu Sĩ', en: 'Fighter', icon: '⚔️', color: '#fb923c' },
  MARKSMAN: { vi: 'Xạ Thủ', en: 'Marksman', icon: '🎯', color: '#facc15' },
  MAGE: { vi: 'Pháp Sư', en: 'Mage', icon: '🔮', color: '#a78bfa' },
  TANK: { vi: 'Đỡ Đòn', en: 'Tank', icon: '🛡️', color: '#38bdf8' },
  SUPPORT: { vi: 'Hỗ Trợ', en: 'Support', icon: '💚', color: '#4ade80' },
};

/** Primary role of every hero (used by hero-select filters & badges). */
export const HERO_ROLE_BY_FIGHTER: Record<FighterId, HeroRole> = {
  luffy: 'FIGHTER',
  luffy_post_ts: 'FIGHTER',
  zoro: 'ASSASSIN',
  zoro_pre_ts: 'ASSASSIN',
  sanji: 'ASSASSIN',
  sanji_pre_ts: 'ASSASSIN',
  nami_pre_ts: 'MAGE',
  usopp_sogeking: 'MARKSMAN',
  chopper_pre_ts: 'SUPPORT',
  robin_pre_ts: 'MAGE',
  franky_pre_ts: 'TANK',
  brook_pre_ts: 'ASSASSIN',
  chopper_monster: 'TANK',
  nami_storm: 'MAGE',
  usopp_snipe: 'MARKSMAN',
  franky_cyborg: 'TANK',
  robin_bloom: 'SUPPORT',
  brook_soul: 'ASSASSIN',
  jinbe_tide: 'TANK',
  boa_empress: 'ASSASSIN',
  smoker_white: 'FIGHTER',
  law_surgeon: 'ASSASSIN',
  ace_flame: 'MARKSMAN',
  enel_god: 'MAGE',
  magellan_venom: 'TANK',
  marco_phoenix: 'SUPPORT',
  doflamingo_string: 'ASSASSIN',
  kizaru_light: 'MARKSMAN',
  akainu_magma: 'MAGE',
  aokiji_frost: 'MAGE',
  katakuri_mochi: 'FIGHTER',
  fujitora_gravity: 'MAGE',
  kaido: 'FIGHTER',
  bigmom_soul: 'FIGHTER',
  lucci_cp0: 'ASSASSIN',
  loki_elbaf: 'FIGHTER',
  sengoku_buddha: 'FIGHTER',
  shanks_crimson: 'ASSASSIN',
  garp_fist: 'FIGHTER',
  whitebeard_quake: 'FIGHTER',
  blackbeard_dark: 'MAGE',
  rayleigh_dark: 'ASSASSIN',
  roger_king: 'ASSASSIN',
};

export function getHeroRole(id: FighterId): HeroRole {
  return HERO_ROLE_BY_FIGHTER[id] ?? 'FIGHTER';
}
