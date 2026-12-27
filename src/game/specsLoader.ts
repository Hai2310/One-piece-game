import { SKY_RAIN } from '../../shared/skyRain';
import { DRAGON_BREATH } from '../../shared/dragonBreath';
import { skillDamage } from '../../shared/skillDamage';
import { ultimateSpec, usesRageForSkills } from '../../shared/ultimateTargeting';
import { ASSETS } from './assetsManifest';
import type {
  CharacterId,
  CharacterSpec,
  CharactersData,
  CombosData,
  ConditionalSkillId,
  Gear4SubMode,
  SkillSlot,
  SkillSpec,
} from './types';
import { ALL_FIGHTER_IDS, FIGHTER_CATALOG } from '../../shared/economyCatalog';
import {
  isOriginalHeroEdition,
  ORIG_HERO_META,
  resolveOriginalCharacterPortrait,
  sanitizeOriginalIpText,
} from '../../shared/originalHeroEdition';

import charactersJson from '../../public/assets/aistudio/characters_f5c27c9a.json';
import combosJson from '../../public/assets/aistudio/combos_and_inputs_98e7473a.json';

const EXTENDED_PORTRAIT_PATHS: Partial<Record<CharacterId, string>> = {
  luffy: '/assets/portraits/luffy_pre_ts.jpg',
  luffy_post_ts: '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
  zoro: ASSETS.portraits.zoro,
  sanji: ASSETS.portraits.sanji,
  zoro_pre_ts: '/assets/portraits/zoro_pre_ts.jpg',
  sanji_pre_ts: '/assets/portraits/sanji_pre_ts.jpg',
  nami_pre_ts: '/assets/portraits/nami_pre_ts.jpg',
  usopp_sogeking: '/assets/portraits/usopp_sogeking.jpg',
  chopper_pre_ts: '/assets/portraits/chopper_pre_ts.jpg',
  robin_pre_ts: '/assets/portraits/robin_pre_ts.jpg',
  franky_pre_ts: '/assets/portraits/franky_pre_ts.jpg',
  brook_pre_ts: '/assets/portraits/brook_pre_ts.jpg',
  smoker_white: '/assets/portraits/smoker_white.jpg',
  rayleigh_dark: '/assets/portraits/rayleigh_dark.jpg',
  chopper_monster: '/assets/portraits/chopper_monster.jpg',
  enel_god: '/assets/portraits/enel_god.jpg',
  magellan_venom: '/assets/portraits/magellan_venom.jpg',
  ace_flame: '/assets/portraits/ace_flame.jpg',
  katakuri_mochi: '/assets/portraits/katakuri_mochi.jpg',
  lucci_cp0: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
  fujitora_gravity: '/assets/portraits/fujitora_gravity.jpg',
  sengoku_buddha: '/assets/portraits/sengoku_buddha.jpg',
  blackbeard_dark: '/assets/portraits/blackbeard_yonko.jpg?v=yonko1',
  usopp_snipe: ASSETS.portraits.usopp_snipe,
  robin_bloom: ASSETS.portraits.robin_bloom,
};

function resolveSpecPortrait(fid: CharacterId): string {
  if (isOriginalHeroEdition()) {
    return resolveOriginalCharacterPortrait(fid);
  }
  return (
    EXTENDED_PORTRAIT_PATHS[fid] ??
    (ASSETS.portraits as Record<string, string>)[fid] ??
    ASSETS.portraits.luffy
  );
}

/**
 * Form-specific 6th signature skill (S + I, Normal Cooldown Breaker) across core transformations.
 */
const FORM_SI_SKILLS: Record<string, SkillSpec> = {
  // Luffy Pre-TS & Post-TS forms
  luffy_base: {
    name: 'Gomu Gomu no Stamp',
    damage: 98,
    range: 9.5,
    knockback: 18,
    cd: 4.5,
    rageCost: 0,
    tier: 'normal',
    guardBreak: true,
    type: 'stretch_kick_breaker',
  },
  luffy_pre_ts_gear2: {
    name: 'Jet Whip Sweep 360°',
    damage: 132,
    range: 11.5,
    cd: 4.2,
    rageCost: 0,
    tier: 'normal',
    spin: true,
    type: 'instant_wide_sweep',
  },
  luffy_pre_ts_gear3: {
    name: 'Gomu Gomu no Gigant Rifle',
    damage: 192,
    range: 10.5,
    knockback: 26,
    guardBreak: true,
    cd: 5.6,
    rageCost: 0,
    tier: 'normal',
    type: 'gear3_gigant_rifle',
  },
  luffy_post_ts_base: {
    name: 'Gomu Gomu no Hawk Stamp',
    damage: 148,
    range: 11.0,
    knockback: 22,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.4,
    rageCost: 0,
    tier: 'normal',
    type: 'stretch_kick_breaker',
  },
  luffy_gear2: {
    name: 'Gomu Gomu no Roc Rifle',
    damage: 205,
    range: 12.5,
    knockback: 28,
    burn: true,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.8,
    rageCost: 0,
    tier: 'normal',
    type: 'corkscrew_rifle_punch',
  },
  luffy_post_ts_redhawk: {
    name: 'Gomu Gomu no Roc Rifle',
    damage: 205,
    range: 12.5,
    knockback: 28,
    burn: true,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.8,
    rageCost: 0,
    tier: 'normal',
    type: 'corkscrew_rifle_punch',
  },
  luffy_gear3: {
    name: 'Gomu Gomu no Gigant Haki Rifle',
    damage: 222,
    range: 13.5,
    knockback: 30,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.6,
    rageCost: 0,
    tier: 'normal',
    type: 'gear3_gigant_rifle',
  },
  luffy_gear4: {
    name: 'Gomu Gomu no Rhino Schneider',
    damage: 195,
    range: 11.5,
    knockback: 28,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.8,
    rageCost: 0,
    tier: 'normal',
    type: 'stretch_kick_breaker',
  },
  luffy_gear5: {
    name: 'Gomu Gomu no Gigant Stomp (Thần Nika Hóa Khổng Lồ)!',
    damage: 278,
    range: 10.5,
    aoeRadius: 10.5,
    knockback: 30,
    reflectsProjectiles: true,
    guardBreak: true,
    hakiLightning: true,
    cd: 4.5,
    rageCost: 0,
    tier: 'normal',
    type: 'gear5_gigant_stomp',
  },

  // Zoro (3 forms)
  zoro_base: {
    name: 'Rashomon (Cross Wind Slash)',
    damage: 128,
    range: 13.0,
    cd: 4.5,
    rageCost: 0,
    tier: 'normal',
    type: 'double_crescent_wave',
  },
  zoro_asura: {
    name: 'Asura: Kirigetsu (Blink Counter)',
    damage: 195,
    aoeRadius: 7.5,
    cd: 5.0,
    rageCost: 0,
    tier: 'normal',
    type: 'nine_blade_counter_slash',
  },
  zoro_koh: {
    name: 'En-Oo Santoryu: Purgatory',
    damage: 265,
    aoeRadius: 8.5,
    hakiLightning: true,
    guardBreak: true,
    cd: 5.8,
    rageCost: 0,
    tier: 'normal',
    type: 'conqueror_ground_eruption',
  },

  // Sanji (3 forms)
  sanji_base: {
    name: 'Collier Hook Sweep',
    damage: 112,
    range: 8.5,
    guardBreak: true,
    cd: 4.2,
    rageCost: 0,
    tier: 'normal',
    type: 'high_neck_kick_launcher',
  },
  sanji_diable: {
    name: 'Diable: Sky-Walk Dive Kick',
    damage: 178,
    range: 11.5,
    knockback: 22,
    burn: true,
    guardBreak: true,
    cd: 4.8,
    rageCost: 0,
    tier: 'normal',
    type: 'sky_dive_fire_kick',
  },
  sanji_ifrit: {
    name: 'Ifrit: Basse Côte Blitz',
    damage: 242,
    hits: 8,
    burn: true,
    hakiLightning: true,
    cd: 5.2,
    rageCost: 0,
    tier: 'normal',
    type: 'blue_plasma_dash_flurry',
  },

  // Kaido (4 forms: Base -> Dragon -> Stronger Hybrid -> Flame Dragon)
  kaido_base: {
    name: 'Warai Jogo (Anchor Slam)',
    damage: 150,
    range: 12.0,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.0,
    rageCost: 0,
    tier: 'normal',
    type: 'wild_kanabo_counter_slam',
  },
  kaido_dragon: {
    name: 'Tatsumaki Kaifu Slash',
    damage: 218,
    range: 17.5,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.2,
    rageCost: 0,
    tier: 'normal',
    type: 'dragon_wind_scythes',
  },
  kaido_hybrid: {
    name: 'Gundari: Meteor Shower',
    damage: 256,
    hits: 6,
    aoeRadius: 8.6,
    guardBreak: true,
    hakiLightning: true,
    cd: 5.2,
    rageCost: 0,
    tier: 'normal',
    type: 'conqueror_ground_slam_flurry',
  },
  kaido_flamedragon: {
    name: 'Kaen Daiko: Magma Tail Sweep',
    damage: 276,
    aoeRadius: 9.8,
    burn: true,
    guardBreak: true,
    cd: 5.6,
    rageCost: 0,
    tier: 'normal',
    type: 'lava_tail_whirlwind',
  },
};

/**
 * Character Conditional Skills:
 * - Y_awakened: Unlocked when HP <= 35% ("THỨC TỈNH"), costs 1 Rage Bar (100)
 * - P_desperation: Unlocked when HP <= 15% ("ĐƯỜNG CÙNG"), costs 0 Rage, usable 1x per match!
 * - F_finisher: Unlocked when Combo >= 20 Hits, costs 0 Rage, explosive combo ender!
 */
const CHARACTER_CONDITIONAL_SKILLS: Partial<
  Record<CharacterId, Record<ConditionalSkillId, SkillSpec>>
> = {
  luffy: {
    Y_awakened: {
      name: 'Enies Lobby Overdrive: Gigant Jet Shell',
      damage: 280,
      range: 11.5,
      knockback: 28,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_giant_fire_punch',
    },
    P_desperation: {
      name: 'Ý Chí Mũ Rơm: Jet Gatling Tuyệt Mệnh',
      damage: 435,
      hits: 18,
      aoeRadius: 12.0,
      knockback: 34,
      guardBreak: true,
      spin: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_elastic_cyclone',
    },
    F_finisher: {
      name: 'Gomu Gomu no Golden Rifle (Chuông Vàng Skypiea)',
      damage: 242,
      range: 10.5,
      knockback: 30,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_twin_hammer',
    },
  },
  luffy_post_ts: {
    Y_awakened: {
      name: 'Haki Bá Vương: Gomu Gomu no Supreme Red Roc',
      damage: 325,
      range: 13.0,
      knockback: 31,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_giant_fire_punch',
    },
    P_desperation: {
      name: 'Nhịp Trống Giải Phóng: Dawn Star Storm',
      damage: 485,
      hits: 16,
      aoeRadius: 14.0,
      knockback: 36,
      guardBreak: true,
      lightning: true,
      hakiLightning: true,
      spin: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_elastic_cyclone',
    },
    F_finisher: {
      name: 'Over Kong & White Star Execution',
      damage: 272,
      range: 11.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_twin_hammer',
    },
  },
  zoro_pre_ts: {
    Y_awakened: {
      name: 'Ittoryu Iai: Shishi Sonson (Chém Thép)',
      damage: 288,
      range: 13.5,
      knockback: 27,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'iaijutsu_soru_crescent',
    },
    P_desperation: {
      name: 'Kyutoryu Asura: Makyusen Bão Kiếm',
      damage: 442,
      hits: 12,
      aoeRadius: 11.5,
      knockback: 34,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_hundred_slash',
    },
    F_finisher: {
      name: 'Santoryu: Sanzen Sekai Execution',
      damage: 248,
      range: 10.5,
      knockback: 29,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_cross_slash',
    },
  },
  sanji_pre_ts: {
    Y_awakened: {
      name: 'Diable Jambe: Premier Hachis Blaze',
      damage: 282,
      range: 11.5,
      knockback: 26,
      burn: true,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'fire_dash_punch_blitz',
    },
    P_desperation: {
      name: 'Tinh Thần Hiệp Sĩ: Flambage Shot Tuyệt Đỉnh',
      damage: 432,
      hits: 10,
      aoeRadius: 11.0,
      knockback: 33,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_lightning_cage',
    },
    F_finisher: {
      name: 'Anti-Manner Sky Drop Kick',
      damage: 238,
      range: 9.8,
      knockback: 28,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  chopper_monster: {
    Y_awakened: {
      name: 'Rumble Overdose: Monster Cloven Crush',
      damage: 292,
      aoeRadius: 9.8,
      knockback: 30,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'ground_slam_aoe',
    },
    P_desperation: {
      name: 'Monster Point: Cuồng Nộ Đảo Tư Pháp',
      damage: 448,
      hits: 10,
      aoeRadius: 13.0,
      knockback: 35,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'island_scale_ult',
    },
    F_finisher: {
      name: 'Kokutei Roseo Metel Finisher',
      damage: 245,
      range: 10.5,
      knockback: 28,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'dash_punch_blitz',
    },
  },
  enel_god: {
    Y_awakened: {
      name: '200 Triệu Volt: Divine El Thor Pillar',
      damage: 312,
      range: 16.0,
      aoeRadius: 9.5,
      knockback: 30,
      lightning: true,
      hakiLightning: true,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'throw_lightning_beam',
    },
    P_desperation: {
      name: 'Mamaragan & Đại Lôi Nghinh Raigo Xóa Đảo',
      damage: 472,
      hits: 14,
      aoeRadius: 15.0,
      knockback: 36,
      lightning: true,
      hakiLightning: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Gloam Paddling: Đinh Ba Lôi Nhiệt Xuyên Tâm',
      damage: 258,
      range: 12.0,
      knockback: 29,
      burn: true,
      lightning: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'soru_teleport_strike',
    },
  },
  magellan_venom: {
    Y_awakened: {
      name: 'Kinjite Awakening: Crimson Hydra Surge',
      damage: 306,
      range: 14.5,
      knockback: 28,
      burn: true,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'dragon_slash_wave',
    },
    P_desperation: {
      name: 'Venom Demon: Đại Hồng Thủy Tầng 6 Impel Down',
      damage: 468,
      hits: 12,
      aoeRadius: 14.2,
      knockback: 34,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Jigoku no Shinpan: Độc Chưởng Ăn Mòn',
      damage: 254,
      aoeRadius: 8.8,
      knockback: 29,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  ace_flame: {
    Y_awakened: {
      name: 'Ý Chí Hỏa Quyền: Kyokaen & Hiken Burst',
      damage: 314,
      range: 15.0,
      knockback: 30,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'red_hawk_fire_beam',
    },
    P_desperation: {
      name: 'Dai Enkai: Entei Mặt Trời Lửa Cuối Cùng',
      damage: 476,
      hits: 10,
      aoeRadius: 15.0,
      knockback: 36,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Jujika & Shiranui Thập Tự Lửa',
      damage: 258,
      range: 12.5,
      knockback: 29,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'grill_cross_fire_wave',
    },
  },
  katakuri_mochi: {
    Y_awakened: {
      name: 'Thấu Thị Tương Lai: Muso Chikara Mochi',
      damage: 320,
      range: 13.5,
      knockback: 31,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_dash_punch',
    },
    P_desperation: {
      name: 'Zangiri Mochi Bá Vương: Thế Giới Gương Sụp Đổ',
      damage: 480,
      hits: 12,
      aoeRadius: 13.8,
      knockback: 36,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Mogura & Yaki Mochi Nổ Cháy',
      damage: 266,
      range: 12.0,
      knockback: 30,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'dash_punch_blitz',
    },
  },
  fujitora_gravity: {
    Y_awakened: {
      name: 'Juryokuto: Moko Phá Vỡ Không Gian',
      damage: 318,
      range: 15.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'dragon_slash_wave',
    },
    P_desperation: {
      name: 'Tengai Shinsei: Song Tinh Vẫn Thạch Diệt Thế',
      damage: 482,
      hits: 10,
      aoeRadius: 15.5,
      knockback: 37,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Abare Himatsuri: Nén Trọng Trường 100G',
      damage: 264,
      aoeRadius: 9.5,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  sengoku_buddha: {
    Y_awakened: {
      name: 'Daibutsu: Hoàng Kim Bá Vương Chưởng',
      damage: 328,
      aoeRadius: 11.0,
      knockback: 33,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'cannon_beam_wave',
    },
    P_desperation: {
      name: 'Phật Tổ Nộ Khí: Đại Xung Kích Marineford',
      damage: 488,
      hits: 10,
      aoeRadius: 15.2,
      knockback: 38,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Kim Thân Như Lai Trấn Áp',
      damage: 270,
      aoeRadius: 9.8,
      knockback: 31,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  blackbeard_dark: {
    Y_awakened: {
      name: 'Kurouzu & Gura: Nắm Đấm Phế Năng Lực',
      damage: 334,
      range: 14.0,
      aoeRadius: 10.5,
      knockback: 34,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_dash_punch',
    },
    P_desperation: {
      name: 'Zehahaha! Song Quả Hủy Diệt Tân Thế Giới',
      damage: 495,
      hits: 12,
      aoeRadius: 16.0,
      knockback: 39,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Black Hole Liberation & Hải Chấn',
      damage: 276,
      aoeRadius: 10.2,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  smoker_white: {
    Y_awakened: {
      name: 'Bạch Yên Trói Buộc: White Out & Sea-Prism Slam',
      damage: 298,
      range: 14.5,
      aoeRadius: 9.6,
      knockback: 29,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_dash_punch',
    },
    P_desperation: {
      name: 'Công Lý G-5: White Launcher Đại Bão Khói Đá Biển',
      damage: 458,
      hits: 14,
      aoeRadius: 13.8,
      knockback: 35,
      guardBreak: true,
      hakiLightning: true,
      spin: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Nanashaku Jutte: Khóa Cứng Hải Lâu Thạch',
      damage: 252,
      range: 11.5,
      knockback: 29,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  rayleigh_dark: {
    Y_awakened: {
      name: 'Lưu Anh Đỉnh Phong: Internal Destruction Ryuo Burst',
      damage: 332,
      range: 13.5,
      knockback: 33,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_ground_slam',
    },
    P_desperation: {
      name: 'Vua Bóng Tối Toàn Thịnh: Dark King Conqueror Nova!',
      damage: 492,
      hits: 14,
      aoeRadius: 15.8,
      knockback: 38,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Sabaody Light-Speed Sea-King Execution',
      damage: 274,
      range: 13.5,
      knockback: 31,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_cross_slash',
    },
  },
  nami_pre_ts: {
    Y_awakened: {
      name: 'Mirage Fata Morgana: Năm Ảo Ảnh Giật Sét',
      damage: 276,
      range: 14.5,
      aoeRadius: 9.2,
      knockback: 26,
      lightning: true,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'throw_lightning_beam',
    },
    P_desperation: {
      name: 'Dark Cloud Tempo: Thunder Lance Xuyên Thủng Enies Lobby!',
      damage: 428,
      hits: 10,
      aoeRadius: 13.0,
      knockback: 33,
      lightning: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Cyclone & Thunderbolt Tempo Finisher',
      damage: 234,
      range: 12.5,
      knockback: 27,
      lightning: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'soru_teleport_strike',
    },
  },
  usopp_sogeking: {
    Y_awakened: {
      name: 'Skypiea Impact Dial: Mười Lần Phản Chấn!',
      damage: 286,
      range: 11.5,
      knockback: 31,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_ground_slam',
    },
    P_desperation: {
      name: 'Sogeking Tháp Tư Pháp: Kabuto Hỏa Điểu Tinh Thiêu Cờ!',
      damage: 440,
      hits: 10,
      aoeRadius: 13.5,
      knockback: 35,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Kayaku & Atlas Suisei Sniper Barrage',
      damage: 242,
      range: 15.0,
      knockback: 28,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'red_hawk_fire_beam',
    },
  },
  chopper_pre_ts: {
    Y_awakened: {
      name: 'Brain Point Scope -> Kokutei Roseo Metel!',
      damage: 280,
      range: 12.5,
      hits: 10,
      knockback: 28,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'dash_punch_blitz',
    },
    P_desperation: {
      name: 'Viên Rumble Ball Thứ 3: Berserk Monster Point Nổi Điên!',
      damage: 445,
      hits: 12,
      aoeRadius: 13.8,
      knockback: 36,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'island_scale_ult',
    },
    F_finisher: {
      name: 'Heavy Point: Heavy Gong Knockout',
      damage: 238,
      range: 10.5,
      knockback: 29,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'ground_slam_aoe',
    },
  },
  robin_pre_ts: {
    Y_awakened: {
      name: 'Ochenta Fleur: Cuatro Mano Clutch!',
      damage: 288,
      aoeRadius: 9.8,
      knockback: 28,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'ground_slam_aoe',
    },
    P_desperation: {
      name: 'Ý Chí Ohara Enies Lobby: Cien Fleur Delphinium!',
      damage: 442,
      hits: 12,
      aoeRadius: 13.2,
      knockback: 34,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Seis Fleur: Clutch Bẻ Cột Sống',
      damage: 244,
      range: 12.5,
      knockback: 27,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'heavy_breaker',
    },
  },
  franky_pre_ts: {
    Y_awakened: {
      name: 'Franky Centaur & Ultimate Hammer Smash!',
      damage: 290,
      range: 12.0,
      knockback: 30,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'conqueror_ground_slam',
    },
    P_desperation: {
      name: '3 Bình Lạnh BF-36: Max 1.5 Liter Coup de Vent!',
      damage: 448,
      hits: 8,
      aoeRadius: 14.0,
      knockback: 37,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'cannon_beam_wave',
    },
    F_finisher: {
      name: 'Strong Right -> Fresh Fire Combo',
      damage: 246,
      range: 13.0,
      knockback: 29,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'red_hawk_fire_beam',
    },
  },
  brook_pre_ts: {
    Y_awakened: {
      name: 'Nemuriuta Flanc -> Gavotte Bond en Avant!',
      damage: 286,
      range: 14.5,
      knockback: 28,
      guardBreak: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'soru_teleport_strike',
    },
    P_desperation: {
      name: 'Bink’s Sake Thriller Bark: Hanauta Sancho Yahazu Giri!',
      damage: 444,
      hits: 12,
      aoeRadius: 13.0,
      knockback: 34,
      guardBreak: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_hundred_slash',
    },
    F_finisher: {
      name: 'Aubade Coup Droit (Kiếm Khí Xuyên Thấu)',
      damage: 242,
      range: 14.0,
      knockback: 28,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'dragon_slash',
    },
  },
  zoro: {
    Y_awakened: {
      name: 'King of Hell: Dragon Damnation',
      damage: 305,
      range: 12.5,
      knockback: 29,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_triple_dragon_slash',
    },
    P_desperation: {
      name: 'Asura: Hundred-Slash Maelstrom',
      damage: 455,
      hits: 12,
      aoeRadius: 11.5,
      knockback: 35,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_hundred_slash',
    },
    F_finisher: {
      name: 'Santoryu Ogi: Cross Execution',
      damage: 255,
      range: 10.0,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_cross_slash',
    },
  },
  sanji: {
    Y_awakened: {
      name: 'Ifrit Jambe: Hell Memories Blaze',
      damage: 290,
      range: 11.0,
      knockback: 27,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_blue_flame_burst',
    },
    P_desperation: {
      name: 'Boeuf Burst: Lightning Flame Cage',
      damage: 435,
      hits: 10,
      aoeRadius: 11.0,
      knockback: 33,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_lightning_cage',
    },
    F_finisher: {
      name: 'Concassé Meteor Drop',
      damage: 240,
      range: 9.5,
      knockback: 29,
      burn: true,
      guardBreak: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_meteor_kick',
    },
  },
  kaido: {
    Y_awakened: {
      name: 'Destroyer of Death: Thunder Bagua',
      damage: 325,
      range: 12.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_thunder_bagua',
    },
    P_desperation: {
      name: 'Ocean Sovereign: Cataclysm Surge',
      damage: 470,
      hits: 10,
      aoeRadius: 13.5,
      knockback: 36,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_tsunami_dragon',
    },
    F_finisher: {
      name: 'Ragnaraku Skull Crusher',
      damage: 265,
      range: 10.5,
      knockback: 32,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_kanabo_slam',
    },
  },
  bigmom_soul: {
    Y_awakened: {
      name: 'Song Hợp Prometheus & Zeus: Heavenly Sun & Thunder Raid',
      damage: 326,
      range: 14.5,
      aoeRadius: 10.2,
      knockback: 32,
      burn: true,
      lightning: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'compressed_cannon_wave',
    },
    P_desperation: {
      name: 'Mama-mamama! Đại Hoàng Hậu Prometheus, Zeus & Cognac Diệt Thế',
      damage: 492,
      hits: 14,
      aoeRadius: 15.5,
      knockback: 38,
      burn: true,
      lightning: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'awakened_island_ult',
    },
    F_finisher: {
      name: 'Cognac Napoleon: Haki Bá Vương Hoàng Đế Trảm',
      damage: 272,
      range: 12.5,
      knockback: 31,
      burn: true,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_cross_slash',
    },
  },
};

/** "Half phoenix -> Immortal blue flame" lists the stages of an awakening; its moves are named after the last one. */
const awakeningPeak = (awakenName: string) => awakenName.split(' -> ').pop() ?? awakenName;

function getConditionalSkillsForFighter(
  charId: CharacterId
): Record<ConditionalSkillId, SkillSpec> {
  const preset = CHARACTER_CONDITIONAL_SKILLS[charId];
  if (preset) {
    return JSON.parse(JSON.stringify(preset));
  }
  const entry = FIGHTER_CATALOG[charId] ?? FIGHTER_CATALOG.luffy;
  return {
    Y_awakened: {
      name: `${awakeningPeak(entry.signatureMoves.awakenName)}: Bùng Nổ`,
      damage: 295,
      range: 12.0,
      knockback: 28,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 100,
      tier: 'awakened_super',
      type: 'awakened_conqueror_burst',
    },
    P_desperation: {
      name: `Final ${entry.signatureMoves.ultimate}`,
      damage: 450,
      hits: 10,
      aoeRadius: 12.0,
      knockback: 34,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'desperation',
      type: 'desperation_cataclysm',
    },
    F_finisher: {
      name: 'Đòn Kết Liễu',
      damage: 250,
      range: 10.5,
      knockback: 30,
      guardBreak: true,
      hakiLightning: true,
      rageCost: 0,
      tier: 'combo_finisher',
      type: 'combo_finisher_slam',
    },
  };
}

/**
 * Distinct Gear 4 Boundman vs. Snakeman full 7-skill movesets when toggling [R]!
 */
const GEAR4_SUBMODE_SKILLS: Record<Gear4SubMode, Record<SkillSlot, SkillSpec>> = {
  boundman: {
    U_neutral: {
      name: 'Kong Organ Gatling EX',
      damage: 245,
      range: 12.5,
      hits: 40,
      guardBreak: true,
      cd: 3.5,
      rageCost: 100,
      tier: 'ex',
      type: 'gatling_storm_ex',
    },
    W_U: {
      name: 'Gomu Gomu no Kong Gun',
      damage: 185,
      range: 11.5,
      knockback: 28.0,
      guardBreak: true,
      hakiLightning: true,
      cd: 4.2,
      rageCost: 0,
      tier: 'normal',
      type: 'elastic_kong_gun_dash',
    },
    S_U: {
      name: 'Leo Bazooka',
      damage: 215,
      knockback: 32.0,
      guardBreak: true,
      cd: 5.4,
      rageCost: 0,
      tier: 'normal',
      type: 'double_palm_combo_ender',
    },
    I_neutral: {
      name: 'Twin Kong Hammer',
      damage: 295,
      hits: 6,
      cd: 5.5,
      rageCost: 200,
      tier: 'super',
      guardBreak: true,
      hakiLightning: true,
      type: 'twin_twist_hammer_super',
    },
    W_I: {
      name: 'Over Kong Gun',
      damage: 285,
      hakiLightning: true,
      guardBreak: true,
      cd: 6.0,
      rageCost: 200,
      tier: 'super',
      type: 'conqueror_ground_slam',
    },
    S_I: {
      name: 'Gomu Gomu no Rhino Schneider',
      damage: 195,
      range: 11.5,
      knockback: 28,
      guardBreak: true,
      hakiLightning: true,
      cd: 4.8,
      rageCost: 0,
      tier: 'normal',
      type: 'stretch_kick_breaker',
    },
    O_ult: {
      name: 'Gomu Gomu no King Kong Gun',
      damage: 445,
      cost: 100,
      rageCost: 300,
      tier: 'ultimate',
      aoeRadius: 11.5,
      type: 'island_scale_ult',
    },
  },
  snakeman: {
    U_neutral: {
      name: 'Gomu Gomu no Black Mamba',
      damage: 245,
      range: SKY_RAIN.range,
      hits: SKY_RAIN.waves * SKY_RAIN.arms,
      aoeRadius: SKY_RAIN.radius,
      cd: 3.2,
      rageCost: 100,
      tier: 'ex',
      type: 'black_mamba_sky_rain',
    },
    W_U: {
      name: 'Jetonomi Speed Blitz',
      damage: 182,
      range: 22.0,
      cd: 3.4,
      rageCost: 0,
      tier: 'normal',
      type: 'teleport_strike_dash',
    },
    S_U: {
      name: 'Gomu Gomu no Jet Culverin',
      damage: 205,
      range: 28.0,
      homing: true,
      hakiLightning: true,
      cd: 4.5,
      rageCost: 0,
      tier: 'normal',
      type: 'snakeman_jet_culverin',
    },
    I_neutral: {
      name: 'Gomu Gomu no Hydra',
      damage: 298,
      range: 26.0,
      hits: 18,
      homing: true,
      aoeRadius: 5.2,
      hakiLightning: true,
      cd: 5.5,
      rageCost: 200,
      tier: 'super',
      type: 'snakeman_hydra_flurry',
    },
    W_I: {
      name: 'Python Twin Fang',
      damage: 272,
      range: 24.0,
      homing: true,
      aoeRadius: 4.4,
      hakiLightning: true,
      cd: 5.8,
      rageCost: 200,
      tier: 'super',
      type: 'conqueror_dash_punch',
    },
    S_I: {
      name: 'Gomu Gomu no Jet Culverin Upper',
      damage: 188,
      range: 24.0,
      homing: true,
      knockback: 22,
      guardBreak: true,
      hakiLightning: true,
      cd: 4.2,
      rageCost: 0,
      tier: 'normal',
      type: 'anti_air_launcher',
    },
    O_ult: {
      name: 'Gomu Gomu no King Cobra',
      damage: 435,
      range: 52,
      hits: 1,
      cost: 100,
      rageCost: 300,
      tier: 'ultimate',
      aoeRadius: 4,
      hakiLightning: true,
      type: 'snakeman_king_cobra',
    },
  },
};

function assignTierAndRageCost(charId: CharacterId, formId: string, slot: SkillSlot, sk: SkillSpec): void {
  const isPreTsGear2 = formId === 'luffy_pre_ts_gear2' || (charId === 'luffy' && formId === 'luffy_gear2');
  const isPreTsGear3 = formId === 'luffy_pre_ts_gear3' || (charId === 'luffy' && formId === 'luffy_gear3');

  if (slot === 'W_U' || slot === 'S_U' || slot === 'S_I') {
    sk.tier = 'normal';
    sk.rageCost = 0;
    sk.cd = sk.cd ? Math.max(3.0, Math.min(6.0, sk.cd)) : 4.2;
    if (charId === 'luffy') {
      if (formId === 'luffy_base' && slot === 'W_U') {
        sk.name = 'Gomu Gomu no Rocket';
        sk.type = 'elastic_rocket_dash';
      } else if (formId === 'luffy_base' && slot === 'S_U') {
        sk.name = 'Gomu Gomu no Whip 360°';
        sk.spin = true;
        sk.type = 'elastic_whip_360';
      } else if (isPreTsGear2 && slot === 'W_U') {
        sk.name = 'Soru Jet Bullet';
        sk.type = 'soru_teleport_strike';
      } else if (isPreTsGear2 && slot === 'S_U') {
        sk.name = 'Gomu Gomu no Jet Stamp';
        sk.type = 'jet_aerial_stamp';
      } else if (isPreTsGear2 && slot === 'S_I') {
        sk.name = 'Jet Whip Sweep 360°';
        sk.spin = true;
        sk.type = 'instant_wide_sweep';
      } else if (isPreTsGear3 && slot === 'W_U') {
        sk.name = 'Gomu Gomu no Gigant Pistol';
        sk.damage = 192;
        sk.range = 12.0;
        sk.knockback = 28.0;
        sk.guardBreak = true;
        sk.type = 'gear3_elephant_gun';
      } else if (isPreTsGear3 && slot === 'S_U') {
        sk.name = 'Gomu Gomu no Gigant Axe';
        sk.damage = 188;
        sk.aoeRadius = 8.5;
        sk.guardBreak = true;
        sk.type = 'gear3_gigant_axe';
      } else if (isPreTsGear3 && slot === 'S_I') {
        sk.name = 'Gomu Gomu no Gigant Rifle';
        sk.type = 'gear3_gigant_rifle';
      }
    }
  } else if (slot === 'U_neutral') {
    sk.tier = 'ex';
    sk.rageCost = 100;
    sk.cd = 3.2;
    if (charId === 'luffy') {
      sk.hits = 40;
      sk.range = Math.max(sk.range ?? 11.5, 11.5);
      sk.damage = Math.max(sk.damage, 215);
      if (formId === 'luffy_base') {
        sk.name = 'Gomu Gomu no Gatling EX';
        sk.type = 'gatling_storm_ex';
      } else if (isPreTsGear2) {
        sk.name = 'Gomu Gomu no Jet Gatling EX';
        sk.type = 'gatling_storm_ex';
      } else if (isPreTsGear3) {
        sk.name = 'Gomu Gomu no Gigant Gatling EX';
        sk.damage = 262;
        sk.guardBreak = true;
        sk.type = 'gear3_elephant_gatling_ex';
      }
    }
  } else if (slot === 'I_neutral' || slot === 'W_I') {
    sk.tier = 'super';
    sk.rageCost = 200;
    sk.cd = 5.0;
    sk.damage = Math.max(sk.damage, 250);
    sk.guardBreak = true;
    if (charId === 'luffy') {
      if (formId === 'luffy_base' && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Bazooka';
        sk.knockback = 30.0;
        sk.type = 'twin_bazooka_palms';
      } else if (formId === 'luffy_base' && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Rifle';
        sk.knockback = 26.0;
        sk.type = 'corkscrew_rifle_punch';
      } else if (isPreTsGear2 && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Twin Jet Pistol';
        sk.type = 'twin_jet_sonic_pistols';
      } else if (isPreTsGear2 && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Jet Bazooka';
        sk.knockback = 32.0;
        delete sk.burn;
        sk.type = 'twin_bazooka_palms';
      } else if (isPreTsGear3 && slot === 'I_neutral') {
        sk.name = 'Gomu Gomu no Gigant Bazooka';
        sk.damage = 290;
        sk.knockback = 34.0;
        sk.type = 'gear3_grizzly_magnum';
      } else if (isPreTsGear3 && slot === 'W_I') {
        sk.name = 'Gomu Gomu no Gigant Whip';
        sk.damage = 282;
        sk.aoeRadius = 9.5;
        sk.spin = true;
        delete sk.lightning;
        sk.type = 'instant_wide_sweep';
      }
    }
  } else if (slot === 'O_ult') {
    sk.tier = 'ultimate';
    sk.rageCost = 300;
    sk.cost = 100;
    sk.damage = Math.max(sk.damage, 420);
    if (charId === 'luffy') {
      if (formId === 'luffy_base') {
        sk.name = 'Gomu Gomu no Storm (Bão Quyền Alabasta)';
        sk.hits = 24;
        sk.type = 'gatling_storm_ex';
      } else if (isPreTsGear2) {
        sk.name = 'Gomu Gomu no Jet Gatling!';
        sk.damage = 465;
        sk.hits = 36;
        sk.type = 'luffy_gear2_overdrive_ult';
      } else if (isPreTsGear3) {
        sk.name = 'Gomu Gomu no Gigant Pistol!';
        sk.damage = 505;
        sk.range = 14.0;
        sk.aoeRadius = 8.0;
        sk.guardBreak = true;
        sk.type = 'gear3_elephant_gatling_ult';
      }
    }
  }

  // Strictly enforce ZERO Haki lightning on Pre-Timeskip Luffy
  if (charId === 'luffy') {
    delete sk.hakiLightning;
  }
}

function buildWhitebeardMarcoDoffySpec(fid: 'whitebeard_quake' | 'marco_phoenix' | 'doflamingo_string'): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = (ASSETS.portraits as Record<string, string>)[fid] ?? ASSETS.portraits.luffy;
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'whitebeard_quake') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 110, speed: baseSpeed, jump: 15.2, weight: 1.45 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'whitebeard_quake_base',
          name: 'Bố Già Râu Trắng · Đại Đao Bisento',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.04, speed: 1.0, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Kaishin: Hải Chấn Nứt Không Gian EX', damage: 240, range: 14.5, hits: 6, cd: 3.3, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'quake_shockwave_ex' },
            W_U: { name: 'Murakumogiri Quake Charge', damage: 165, range: 13.5, knockback: 22, cd: 3.9, rageCost: 0, tier: 'normal', type: 'thunder_bagua_blitz' },
            S_U: { name: 'Gura Crescent Sweep 360°', damage: 172, aoeRadius: 8.5, knockback: 24, cd: 4.4, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Bisento Murakumogiri Quake Cleave', damage: 292, range: 15.0, knockback: 30, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Kabutowari: Cú Đấm Nghiền Sọ', damage: 302, aoeRadius: 9.8, knockback: 32, guardBreak: true, hakiLightning: true, cd: 5.2, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Gura Air-Crack Breaker', damage: 185, range: 12.0, guardBreak: true, cd: 4.5, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Kaishin: Nứt Vỡ Không Gian', damage: 465, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_kaishin_ult' },
          },
        },
        {
          tier: 1,
          id: 'whitebeard_quake_gura',
          name: 'Hải Chấn Đôi · Song Cầu Gura Gura',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.24, speed: 1.12, armor: 0.28, scale: 1.05 },
          skills: {
            U_neutral: { name: 'Song Cầu Chấn Động Liên Hoàn EX', damage: 270, range: 15.5, hits: 10, cd: 3.1, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Gura Flash Leap Slam', damage: 192, range: 15.0, knockback: 25, cd: 3.6, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Tsunami Ring Counter', damage: 202, aoeRadius: 9.5, knockback: 26, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Kinh Thiên Động Địa Trảm', damage: 325, range: 16.0, knockback: 34, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Sóng Thần Địa Chấn Đôi', damage: 335, aoeRadius: 11.0, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Hải Chấn Phá Khiên Tối Thượng', damage: 222, aoeRadius: 9.0, guardBreak: true, hakiLightning: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Seaquake Tsunami: Sóng Thần Marineford', damage: 500, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_tsunami_ult' },
          },
        },
        {
          tier: 2,
          id: 'whitebeard_quake_prime',
          name: 'Thời Hoàng Kim · Bá Vương Nứt Biển',
          hotkey: '3',
          hakiCost: 80,
          drainPerSec: 1.9,
          multipliers: { damage: 1.44, speed: 1.2, armor: 0.36, scale: 1.08 },
          skills: {
            U_neutral: { name: 'Bá Vương Gura Barrage EX', damage: 295, range: 16.0, hits: 14, cd: 2.9, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Prime Bisento Sonic Cleave', damage: 215, range: 16.0, knockback: 28, cd: 3.4, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'thunder_bagua_blitz' },
            S_U: { name: 'Quake Dome Shatter', damage: 220, aoeRadius: 10.5, knockback: 28, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Divine Bisento: Heaven Split', damage: 350, range: 17.0, knockback: 36, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Tectonic Cataclysm Crush', damage: 365, aoeRadius: 12.0, knockback: 38, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Conqueror Quake Stomp', damage: 245, aoeRadius: 9.8, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Shima Yurashi: Đại Địa Chấn Nghiêng Đảo', damage: 535, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'whitebeard_shima_yurashi_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'marco_phoenix') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 120, speed: baseSpeed, jump: 18.0, weight: 0.96 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'marco_phoenix_base',
          name: 'Đội Trưởng Đội 1 · Lửa Xanh Phượng Hoàng',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.0, speed: 1.06, armor: 0.1, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Bluebird Phoenix Charge EX', damage: 228, range: 14.0, hits: 10, cd: 3.0, rageCost: 100, tier: 'ex', burn: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Phoenix Flash Talon', damage: 154, range: 14.5, knockback: 18, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Blue Flame Wing Sweep', damage: 162, aoeRadius: 8.0, knockback: 20, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Phoenix Brand Shockwave', damage: 282, range: 15.0, knockback: 28, guardBreak: true, burn: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Crane Talon Aerial Dive', damage: 288, aoeRadius: 9.2, knockback: 30, guardBreak: true, burn: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Onglaze Feather Breaker', damage: 178, range: 12.0, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Bluebird: Hỏa Cước Xuyên Phá', damage: 450, aoeRadius: 12.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_bluebird_ult' },
          },
        },
        {
          tier: 1,
          id: 'marco_phoenix_hybrid',
          name: 'Bán Hóa Phượng Hoàng · Đôi Cánh Lửa Xanh',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.3,
          multipliers: { damage: 1.22, speed: 1.22, armor: 0.2, scale: 1.03 },
          skills: {
            U_neutral: { name: 'Twin Wing Bluebird Barrage EX', damage: 260, range: 15.0, hits: 14, cd: 2.8, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Sky-Soar Talon Blitz', damage: 185, range: 16.0, knockback: 22, cd: 3.2, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Healing Flame Whirlwind', damage: 192, aoeRadius: 9.0, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Hoou-in: Dấu Ấn Phượng Hoàng', damage: 315, range: 16.0, knockback: 32, guardBreak: true, burn: true, hakiLightning: true, cd: 4.5, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Blue Pyre Meteor Kick', damage: 322, aoeRadius: 10.5, knockback: 34, guardBreak: true, burn: true, hakiLightning: true, cd: 4.7, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Azure Wing Guard Crush', damage: 215, aoeRadius: 8.5, guardBreak: true, burn: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Phoenix Brand: Xung Chấn Lửa Xanh', damage: 485, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_brand_ult' },
          },
        },
        {
          tier: 2,
          id: 'marco_phoenix_immortal',
          name: 'Thần Điểu Bất Tử · Tái Sinh Lửa Xanh',
          hotkey: '3',
          hakiCost: 80,
          drainPerSec: 1.7,
          multipliers: { damage: 1.4, speed: 1.32, armor: 0.3, scale: 1.06 },
          skills: {
            U_neutral: { name: 'Immortal Talon Storm EX', damage: 286, range: 16.0, hits: 18, cd: 2.7, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Supersonic Blue Phoenix Warp', damage: 208, range: 16.5, knockback: 24, cd: 3.1, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Nashimukaze Wing Tempest', damage: 216, aoeRadius: 9.8, knockback: 26, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'blue_fire_vortex' },
            I_neutral: { name: 'Solar Azure Flare Kick', damage: 342, range: 17.0, knockback: 34, guardBreak: true, burn: true, hakiLightning: true, cd: 4.3, rageCost: 200, tier: 'super', type: 'sky_dive_fire_kick' },
            W_I: { name: 'Heavenly Rebirth Descent', damage: 350, aoeRadius: 11.5, knockback: 36, guardBreak: true, burn: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'blue_inferno' },
            S_I: { name: 'Eternal Cyan Feather Impact', damage: 238, aoeRadius: 9.5, guardBreak: true, burn: true, cd: 4.0, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Immortal Blue Phoenix: Rebirth Nova', damage: 515, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'marco_rebirth_ult' },
          },
        },
      ],
    };
  }

  // Doflamingo (3 forms)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 115, speed: baseSpeed, jump: 17.5, weight: 1.0 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'doflamingo_string_base',
        name: 'Thiên Dạ Xoa · Trái Ito Ito no Mi',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.02, speed: 1.05, armor: 0.08, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Goshikito (Ngũ Sắc Tơ) EX', damage: 235, range: 14.0, hits: 10, cd: 3.1, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Sky-String Spider Leap', damage: 158, range: 14.5, knockback: 19, cd: 3.6, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Tamaito (Đạn Tơ Xoáy)', damage: 164, aoeRadius: 8.2, knockback: 22, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Overheat Flame Whip String', damage: 288, range: 16.0, knockback: 28, guardBreak: true, burn: true, hakiLightning: true, cd: 4.9, rageCost: 200, tier: 'super', type: 'fire_beam' },
          W_I: { name: 'Athlete & Parasite Marionette', damage: 294, aoeRadius: 9.5, knockback: 30, guardBreak: true, hakiLightning: true, cd: 5.1, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Fulbright Thread Piercer', damage: 182, range: 13.0, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Overheat: Roi Tơ Siêu Nhiệt', damage: 455, aoeRadius: 12.8, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, hakiLightning: true, type: 'doffy_overheat_ult' },
        },
      },
      {
        tier: 1,
        id: 'doflamingo_string_birdcage',
        name: 'Lồng Chim Tử Thần · Torikago',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.4,
        multipliers: { damage: 1.24, speed: 1.18, armor: 0.18, scale: 1.03 },
        skills: {
          U_neutral: { name: 'Black Knight String Flurry EX', damage: 266, range: 15.0, hits: 16, cd: 2.9, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Kumo no Sugaki Flash Cut', damage: 188, range: 16.0, knockback: 22, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Flap Thread Razor Cage', damage: 196, aoeRadius: 9.2, knockback: 25, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Ever White: Đồng Hóa Đấu Trường', damage: 320, range: 16.5, knockback: 32, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Break White: Sóng Tơ Khổng Lồ', damage: 328, aoeRadius: 10.8, knockback: 34, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Off White String Trap', damage: 218, aoeRadius: 8.8, guardBreak: true, hakiLightning: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Torikago: Lồng Chim Tử Thần', damage: 492, aoeRadius: 14.0, cost: 100, rageCost: 300, tier: 'ultimate', hakiLightning: true, type: 'doffy_birdcage_ult' },
        },
      },
      {
        tier: 2,
        id: 'doflamingo_string_awakened',
        name: 'Thức Tỉnh Ito Ito · 16 Mũi Thần Thánh',
        hotkey: '3',
        hakiCost: 85,
        drainPerSec: 1.8,
        multipliers: { damage: 1.42, speed: 1.28, armor: 0.28, scale: 1.06 },
        skills: {
          U_neutral: { name: 'Billow White Storm Barrage EX', damage: 292, range: 16.0, hits: 20, cd: 2.7, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Awakened Goshikito Blitz', damage: 212, range: 16.5, knockback: 26, cd: 3.1, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'thunder_bagua_blitz' },
          S_U: { name: 'Parasite Tornado Cut', damage: 220, aoeRadius: 10.0, knockback: 27, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Thousand Arrows: Flap Thread', damage: 346, range: 17.0, knockback: 35, guardBreak: true, hakiLightning: true, cd: 4.4, rageCost: 200, tier: 'super', type: 'dragon_slash' },
          W_I: { name: 'Ever White Abyss Crush', damage: 358, aoeRadius: 11.8, knockback: 36, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Heavenly Demon String Shatter', damage: 240, aoeRadius: 9.5, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'God Thread: 16 Mũi Tơ Thần Thánh', damage: 525, hits: 16, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', hakiLightning: true, type: 'doffy_god_thread_ult' },
        },
      },
    ],
  };
}

function buildLokiSpec(): CharacterSpec {
  const entry = FIGHTER_CATALOG.loki_elbaf;
  const portrait = ASSETS.portraits.loki_elbaf ?? ASSETS.portraits.luffy;
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));
  return {
    id: 'loki_elbaf',
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 124,
      speed: baseSpeed,
      jump: 16.8,
      weight: 1.52,
    },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'loki_elbaf_base',
        name: 'Hoàng Tử Bị Nguyền Bịt Mắt · Búa Thần Ragnir (5.65m)',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        visual: {
          auraVfx: 'haki_smoke',
          emissive: '#a855f7',
        },
        multipliers: { damage: 1.05, speed: 1.02, armor: 0.18, scale: 1.12 },
        skills: {
          U_neutral: { name: 'Ragnir: Liên Hoàn Búa Sấm Elbaf EX', damage: 240, range: 14.2, hits: 12, cd: 3.1, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Ragnir: Phóng Búa Lôi Đình Elbaf', damage: 165, range: 18.5, knockback: 23, cd: 3.7, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'throw_lightning_bolt' },
          S_U: { name: 'Xiềng Xích Hải Lâu Thạch Quét Ngang', damage: 172, aoeRadius: 8.6, knockback: 23, cd: 4.3, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Ragnir Thunder Maul Rush', damage: 298, range: 15.5, knockback: 31, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'lightning_dash_club' },
          W_I: { name: 'Minh Giới Elbaf: Đập Vỡ Cây Thế Giới', damage: 308, aoeRadius: 10.2, knockback: 33, guardBreak: true, lightning: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Ragnir Hắc Lôi Phá Giáp', damage: 194, range: 12.8, aoeRadius: 8.8, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Ragnir: Thiên Phạt Sấm Sét Yggdrasil!', damage: 472, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'loki_ragnir_unchained',
        name: 'Giải Ấn Xiềng Xích · Hắc Lôi Bá Vương Ragnir (5.88m)',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.3,
        visual: {
          auraVfx: 'haki_smoke',
          emissive: '#ef4444',
        },
        multipliers: { damage: 1.25, speed: 1.14, armor: 0.26, scale: 1.18 },
        skills: {
          U_neutral: { name: 'Ragnir Unchained: Vạn Lôi Chùy Kích EX', damage: 276, range: 15.5, hits: 16, cd: 2.9, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Lôi Chùy Xung Kích Xé Rách Minh Giới', damage: 198, range: 16.2, knockback: 26, cd: 3.4, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'lightning_dash_club' },
          S_U: { name: 'Bão Xoáy Hắc Lôi Ragnir 360°', damage: 206, aoeRadius: 9.8, knockback: 27, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, lightning: true, hakiLightning: true, type: 'tornado_launcher' },
          I_neutral: { name: 'Thương Sấm Hoàng Kim Phóng Xuất', damage: 332, range: 20.0, knockback: 34, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
          W_I: { name: 'Chấn Động Rễ Cây Thần Yggdrasil', damage: 345, aoeRadius: 11.6, knockback: 36, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Cột Sét Đen Phán Quyết Elbaf', damage: 226, aoeRadius: 9.4, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Ragnir Thức Tỉnh: Lôi Đình Ragnarok!', damage: 510, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 2,
        id: 'loki_nidhoggr_hybrid',
        name: 'Bán Hắc Long Níðhöggr · Cánh Dơi & Bờm Gai Đen (6.28m)',
        hotkey: '3',
        hakiCost: 70,
        drainPerSec: 1.6,
        visual: {
          eyeColor: '#FACC15',
          auraVfx: 'haki_smoke',
          emissive: '#eab308',
        },
        multipliers: { damage: 1.44, speed: 1.24, armor: 0.35, scale: 1.28 },
        skills: {
          U_neutral: { name: 'Hắc Long Trảo & Kim Nhãn Lôi Kích EX', damage: 304, range: 16.5, hits: 18, cd: 2.7, rageCost: 100, tier: 'ex', burn: true, lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Đôi Cánh Dơi Hắc Long Cuồng Phong', damage: 218, range: 17.0, knockback: 29, cd: 3.2, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'tornado_launcher' },
          S_U: { name: 'Đuôi Gai Hắc Long Quét Phăng Chiến Tuyến', damage: 226, aoeRadius: 11.0, knockback: 29, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, lightning: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Sừng Trái Quấn Băng · Hắc Hỏa Lôi Xung', damage: 358, range: 17.5, knockback: 37, burn: true, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.4, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Bán Long Giáng Thế Nghiền Nát Đại Địa', damage: 372, aoeRadius: 12.4, knockback: 39, burn: true, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Mắt Lửa Hoàng Kim · Hắc Lôi Bộc Phá', damage: 245, aoeRadius: 10.2, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.0, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Nidhoggr Hybrid: Hắc Dực Hoàng Nhãn Hủy Diệt!', damage: 544, aoeRadius: 16.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 3,
        id: 'loki_nidhoggr_dragon',
        name: 'Hắc Long Níðhöggr Có Cánh · Mày Lửa Vàng & Sừng Quấn Băng (10.60m)',
        hotkey: '4',
        hakiCost: 95,
        drainPerSec: 2.0,
        visual: {
          eyeColor: '#FEF08A',
          auraVfx: 'haki_smoke',
          emissive: '#facc15',
        },
        multipliers: { damage: 1.64, speed: 1.3, armor: 0.44, scale: 1.62 },
        skills: {
          U_neutral: { name: 'Nidhoggr Hắc Long Nha & Kim Nhãn Lôi Bão EX', damage: 336, range: DRAGON_BREATH.U_neutral.range, hits: 22, cd: 2.6, rageCost: 100, tier: 'ex', burn: true, lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Hắc Long Nidhoggr Sải Cánh Bổ Nhào', damage: 244, range: 18.5, knockback: 33, cd: 3.1, rageCost: 0, tier: 'normal', burn: true, lightning: true, hakiLightning: true, type: 'sky_magma_crash' },
          S_U: { name: 'Cánh Dơi Khổng Lồ · Bão Lửa Đen Ragnarok', damage: 252, aoeRadius: 12.4, knockback: 33, cd: 3.6, rageCost: 0, tier: 'normal', spin: true, burn: true, lightning: true, type: 'tornado_launcher' },
          I_neutral: { name: 'Nidhoggr: Hơi Thở Hắc Diễm & Sét Hoàng Kim', damage: 396, range: DRAGON_BREATH.I_neutral.range, knockback: 42, burn: true, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.2, rageCost: 200, tier: 'super', type: 'giant_magma_beam' },
          W_I: { name: 'Sừng Băng Trắng Hắc Long · Gặm Nát Rễ Yggdrasil', damage: 410, aoeRadius: 14.2, knockback: 44, burn: true, guardBreak: true, lightning: true, hakiLightning: true, cd: 4.5, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Bờm Gai Đen & Bụng Xương Trắng Chấn Nộ', damage: 274, aoeRadius: 11.4, burn: true, guardBreak: true, lightning: true, hakiLightning: true, cd: 3.9, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Ragnarok: Hắc Long Nidhoggr Có Cánh Nuốt Chửng Bầu Trời!', damage: 592, aoeRadius: 18.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, lightning: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
    ],
  };
}

function buildLucciCp0Spec(): CharacterSpec {
  const entry = FIGHTER_CATALOG.lucci_cp0;
  const portrait = resolveSpecPortrait('lucci_cp0');
  const baseSpeed = Number((12.4 * entry.combatStats.moveSpeed).toFixed(2));
  return {
    id: 'lucci_cp0',
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 130,
      speed: baseSpeed,
      jump: 17.5,
      weight: 1.0,
    },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'lucci_base',
        name: 'CP0 · Áo Choàng Trắng & Hattori',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.08, speed: 1.12, armor: 0.14, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Shigan: Bachi (Liên Hoàn Chỉ Thương EX)', damage: 248, range: 13.5, hits: 28, cd: 3.1, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Soru: Shigan (Chỉ Thương Tốc Biến)', damage: 174, range: 15.0, knockback: 22, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Rankyaku: Hyobi (Lam Cước Đuôi Báo)', damage: 180, aoeRadius: 9.2, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Tobu Shigan (Phi Chỉ Thương Haki)', damage: 296, range: 15.5, knockback: 30, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'corkscrew_rifle_punch' },
          W_I: { name: 'Rokuogan (Lục Vương Thương)', damage: 312, aoeRadius: 9.8, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Tekkai: Utsugi (Thiết Khối Phản Đòn)', damage: 162, range: 10.5, knockback: 24, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'stretch_kick_breaker' },
          O_ult: { name: 'Rankyaku · Lam Cước Bạch Phong', damage: 492, hits: 1, range: 24, aoeRadius: 11, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'instant_wide_sweep' },
        },
      },
      {
        tier: 1,
        id: 'lucci_hybrid',
        name: 'Báo Đốm Hybrid · Neko Neko no Mi',
        hotkey: '2',
        iconAsset: '/assets/portraits/forms/lucci_hybrid.jpg',
        hakiCost: 40,
        drainPerSec: 1.5,
        multipliers: { damage: 1.34, speed: 1.32, armor: 0.24, scale: 1.12 },
        visual: {
          skinColor: '#E5A93C',
          auraVfx: 'haki_smoke',
          afterimage: true,
          emissive: '#F59E0B',
        },
        skills: {
          U_neutral: { name: 'Shigan: Madara (Liên Hoàn Vuốt Báo EX)', damage: 282, range: 14.8, hits: 36, cd: 3.0, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Kamisori: Shigan Oren (Soru + Geppo)', damage: 198, range: 16.2, knockback: 26, cd: 3.2, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Rankyaku: Gaicho (Lam Cước Khải Điểu)', damage: 206, aoeRadius: 10.4, knockback: 28, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, guardBreak: true, hakiLightning: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Shigan: Q (Xuyên Tâm Báo Đốm)', damage: 326, range: 16.0, knockback: 32, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Sai Dai Rin: Rokuogan (Cực Đại Luân)', damage: 344, aoeRadius: 11.2, knockback: 36, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Kamie: Săn Mồi Xé Giáp', damage: 188, range: 12.0, knockback: 26, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'double_crescent_wave' },
          O_ult: { name: 'Soru · Báo Trảo Xuyên Kích', damage: 538, hits: 1, range: 29, aoeRadius: 3.6, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'soru_teleport_strike' },
        },
      },
      {
        tier: 2,
        id: 'lucci_awakened',
        name: 'Thức Tỉnh Báo Hắc Hỏa · Egghead',
        hotkey: '3',
        iconAsset: '/assets/portraits/forms/lucci_awakened.jpg?v=lucci6',
        hakiCost: 85,
        drainPerSec: 2.0,
        multipliers: { damage: 1.66, speed: 1.48, armor: 0.36, scale: 1.18 },
        visual: {
          skinColor: '#B87A2A',
          armamentHakiLimb: '#0F0A18',
          hagoromoCloudScarf: true,
          auraVfx: 'haki_smoke',
          afterimage: true,
          emissive: '#A855F7',
        },
        skills: {
          U_neutral: { name: 'Shugan: Madara Hắc Hỏa EX', damage: 318, range: 16.5, hits: 40, cd: 2.9, rageCost: 100, tier: 'ex', burn: true, guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Shugan: Hand Pistol (Chỉ Súng Thức Tỉnh)', damage: 232, range: 18.0, knockback: 30, cd: 3.1, rageCost: 0, tier: 'normal', guardBreak: true, hakiLightning: true, type: 'hyper_lightning_dash' },
          S_U: { name: 'Hắc Lam Cước: Cuồng Bão Báo Đêm', damage: 238, aoeRadius: 12.0, knockback: 32, cd: 3.6, rageCost: 0, tier: 'normal', spin: true, guardBreak: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Shugan: Spot Slash (Vuốt Haki Hắc Lôi)', damage: 364, range: 17.5, knockback: 36, burn: true, guardBreak: true, hakiLightning: true, cd: 4.6, rageCost: 200, tier: 'super', type: 'conqueror_dragon_slash' },
          W_I: { name: 'Rokuogan: Xung Kích Thức Tỉnh CP0', damage: 382, aoeRadius: 13.0, knockback: 40, burn: true, guardBreak: true, hakiLightning: true, cd: 4.8, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Soru: Đoạt Mệnh Hắc Mây', damage: 218, range: 14.0, knockback: 28, guardBreak: true, hakiLightning: true, cd: 4.0, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'THỨC TỈNH HẮC HỎA: ROKUOGAN TỐI THƯỢNG!', damage: 590, hits: 4, range: 0, aoeRadius: 8.8, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildLuffyPostTsSpec(): CharacterSpec {
  const entry = FIGHTER_CATALOG.luffy_post_ts;
  const portrait = resolveSpecPortrait('luffy_post_ts');
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));
  return {
    id: 'luffy_post_ts',
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 120,
      speed: baseSpeed,
      jump: 16.5,
      weight: 1.04,
    },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'luffy_post_ts_base',
        name: 'Đảo Người Cá · Haki Bá Vương',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.06, speed: 1.05, armor: 0.12, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Gomu Gomu no Hawk Gatling EX', damage: 242, range: 14.0, hits: 40, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Soru Jet Pistol (One-Shot Pacifista)', damage: 168, range: 15.0, knockback: 22, cd: 3.5, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Gomu Gomu no Hawk Whip 360°', damage: 174, aoeRadius: 8.6, knockback: 24, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, burn: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Gomu Gomu no Hawk Rifle', damage: 292, range: 14.5, knockback: 30, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'corkscrew_rifle_punch' },
          W_I: { name: 'Gomu Gomu no Eagle Bazooka', damage: 304, aoeRadius: 9.6, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: FORM_SI_SKILLS.luffy_post_ts_base,
          O_ult: { name: 'Gomu Gomu no Red Roc!', damage: 478, hits: 1, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
      {
        tier: 1,
        id: 'luffy_gear2',
        name: 'Gear 2 · Jet & Red Hawk',
        hotkey: '2',
        iconAsset: './assets/ui/icon_gear2.png',
        hakiCost: 25,
        drainPerSec: 1.4,
        multipliers: { damage: 1.24, speed: 1.38, armor: 0.18, scale: 1.02 },
        visual: {
          skinColor: '#FF8C94',
          vestColor: '#B91C1C',
          shortsColor: '#1E3A8A',
          sashColor: '#FACC15',
          auraVfx: 'white_steam_burst',
          afterimage: true,
          emissive: '#FF4D6D',
        },
        skills: {
          U_neutral: { name: 'Gomu Gomu no Jet Hawk Gatling EX', damage: 268, range: 15.0, hits: 40, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Soru Red Bullet Blitz', damage: 190, range: 16.0, knockback: 25, cd: 3.4, rageCost: 0, tier: 'normal', burn: true, hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Gomu Gomu no Roc Stamp', damage: 196, aoeRadius: 9.2, knockback: 26, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, burn: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Gomu Gomu no Red Hawk', damage: 320, range: 12.0, knockback: 32, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_elastic_punch' },
          W_I: { name: 'Gomu Gomu no Twin Jet Hawk Bazooka', damage: 328, aoeRadius: 10.4, knockback: 34, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'twin_bazooka_palms' },
          S_I: FORM_SI_SKILLS.luffy_gear2,
          O_ult: { name: 'Gomu Gomu no Red Hawk Gatling!', damage: 505, hits: 32, aoeRadius: 14.2, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
      {
        tier: 2,
        id: 'luffy_gear3',
        name: 'Gear 3 · Elephant Gun & Grizzly Magnum',
        hotkey: '3',
        iconAsset: './assets/ui/icon_gear3.png',
        hakiCost: 45,
        drainPerSec: 1.7,
        multipliers: { damage: 1.38, speed: 1.12, armor: 0.28, scale: 1.08 },
        visual: {
          skinColor: '#E5B28B',
          armamentHakiLimb: '#1B1224',
          auraVfx: 'haki_smoke',
          emissive: '#4A154B',
        },
        skills: {
          U_neutral: { name: 'Gomu Gomu no Elephant Gatling EX', damage: 284, range: 15.0, hits: 40, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gear3_elephant_gatling_ex' },
          W_U: { name: 'Gomu Gomu no Elephant Gun', damage: 208, range: 14.5, knockback: 30, cd: 3.8, rageCost: 0, tier: 'normal', guardBreak: true, hakiLightning: true, type: 'gear3_elephant_gun' },
          S_U: { name: 'Gomu Gomu no Gigant Thor Axe', damage: 214, aoeRadius: 9.6, knockback: 28, cd: 4.2, rageCost: 0, tier: 'normal', lightning: true, guardBreak: true, hakiLightning: true, type: 'gear3_gigant_axe' },
          I_neutral: { name: 'Gomu Gomu no Roc Gun (Ryuo)', damage: 338, range: 15.5, knockback: 35, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'gear3_grizzly_magnum' },
          W_I: { name: 'Gomu Gomu no Thor Elephant Gun', damage: 348, aoeRadius: 11.2, knockback: 36, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: FORM_SI_SKILLS.luffy_gear3,
          O_ult: { name: 'Gomu Gomu no Grizzly Magnum!', damage: 530, hits: 1, range: 16.5, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'gear3_grizzly_magnum_ult' },
        },
      },
      {
        tier: 3,
        id: 'luffy_gear4',
        name: 'Gear 4 · Boundman & Snakeman',
        hotkey: '4',
        iconAsset: './assets/ui/icon_gear4.png',
        hakiCost: 70,
        drainPerSec: 1.9,
        subModes: ['boundman', 'snakeman'],
        multipliers: { damage: 1.56, speed: 1.38, armor: 0.36, scale: 1.32 },
        skills: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.boundman)),
        subModeSkills: {
          boundman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.boundman)),
          snakeman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.snakeman)),
        },
      },
      {
        tier: 4,
        id: 'luffy_gear5',
        name: 'Gear 5 · Thần Mặt Trời Nika',
        hotkey: '5',
        iconAsset: './assets/ui/icon_gear5.png',
        hakiCost: 100,
        drainPerSec: 2.2,
        multipliers: { damage: 1.78, speed: 1.52, armor: 0.42, scale: 1.06 },
        visual: {
          hairColor: '#FFFFFF',
          clothesColor: '#F8FAFC',
          eyeColor: '#F43F5E',
          hagoromoCloudScarf: true,
          cartoonSquashStretch: true,
          drumsOfLiberationAudio: true,
          auraVfx: 'nika_clouds_and_haki',
        },
        skills: {
          U_neutral: {
            name: 'Gomu Gomu no Dawn Gatling!',
            damage: 318,
            range: 16.5,
            hits: 40,
            cd: 3.2,
            rageCost: 100,
            tier: 'ex',
            hakiLightning: true,
            type: 'gear5_dawn_gatling_ex',
          },
          W_U: {
            name: 'Gomu Gomu no Dawn Whip!',
            damage: 232,
            range: 11.5,
            aoeRadius: 9.5,
            knockback: 28,
            cd: 3.4,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            hakiLightning: true,
            type: 'gear5_dawn_whip_spin',
          },
          S_U: {
            name: 'Gomu Gomu no Mole Pistol (Đất Cao Su Đột Kích)!',
            damage: 224,
            range: 24.0,
            aoeRadius: 6.8,
            knockback: 26,
            guardBreak: true,
            hakiLightning: true,
            cd: 4.0,
            rageCost: 0,
            tier: 'normal',
            type: 'gear5_mole_pistol',
          },
          I_neutral: {
            name: 'Gomu Gomu no White Star Gun!',
            damage: 372,
            range: 17.5,
            knockback: 38,
            guardBreak: true,
            burn: true,
            hakiLightning: true,
            spin: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'white_star_gun_indent',
          },
          W_I: {
            name: 'Gomu Gomu no Kaminari (Nắm Sấm Sét Ném Tầm Xa)!',
            damage: 385,
            range: 45.0,
            aoeRadius: 12.0,
            knockback: 38,
            lightning: true,
            guardBreak: true,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'gear5_kaminari_throw_lightning',
          },
          S_I: FORM_SI_SKILLS.luffy_gear5,
          O_ult: {
            name: 'Gomu Gomu no Bajrang Gun!',
            damage: 595,
            range: 34,
            aoeRadius: 23.5,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            guardBreak: true,
            burn: true,
            hakiLightning: true,
            type: 'gear5_bajrang_sky_ult',
          },
        },
      },
    ],
  };
}

function buildPreTsTrioAndChopperSpec(
  fid: 'zoro_pre_ts' | 'sanji_pre_ts' | 'chopper_monster'
): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = resolveSpecPortrait(fid);
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'zoro_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 110, speed: baseSpeed, jump: 15.8, weight: 1.02 },
      devilFruitWeakness: false,
      forms: [
        {
          tier: 0,
          id: 'zoro_pre_ts_base',
          name: 'Tam Kiếm Phái Đông Hải (Santoryu)',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.02, speed: 1.0, armor: 0.08, scale: 1.0 },
          skills: {
            U_neutral: { name: '108 Pound Phoenix EX', damage: 226, range: 14.5, hits: 9, cd: 3.2, rageCost: 100, tier: 'ex', type: 'crescent_wave' },
            W_U: { name: 'Santoryu: Oni Giri (Quỷ Trảm)', damage: 155, range: 13.0, knockback: 20, cd: 3.7, rageCost: 0, tier: 'normal', type: 'dash_punch_blitz' },
            S_U: { name: 'Tatsumaki (Long Quyển Phong)', damage: 162, aoeRadius: 7.8, knockback: 22, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'tornado_wind_blades' },
            I_neutral: { name: 'Tora Gari & Ul-Tora Gari', damage: 276, range: 13.5, knockback: 28, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Yaki Oni Giri (Hỏa Quỷ Trảm)', damage: 284, aoeRadius: 8.8, knockback: 30, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Nitoryu: Rashomon', damage: 174, range: 12.5, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'double_crescent_wave' },
            O_ult: { name: 'Santoryu Ogi: Sanzen Sekai!', damage: 448, aoeRadius: 12.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'zoro_pre_ts_bandana',
          name: 'Khăn Đen Huyết Chiến · Iai Shishi Sonson',
          hotkey: '2',
          hakiCost: 40,
          drainPerSec: 1.3,
          multipliers: { damage: 1.22, speed: 1.15, armor: 0.18, scale: 1.02 },
          skills: {
            U_neutral: { name: '360 Pound Cannon Volley EX', damage: 254, range: 15.5, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', type: 'double_crescent_wave' },
            W_U: { name: 'Nitoryu Iai: Rashomon Blitz', damage: 180, range: 14.5, knockback: 23, cd: 3.4, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Sai Kuru (Tê Giác Xoáy)', damage: 186, aoeRadius: 8.6, knockback: 24, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Ittoryu Iai: Shishi Sonson (Sư Tử Ca)', damage: 308, range: 15.5, knockback: 32, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Ichi Gorilla & Ni Gorilla Nigori-Zake', damage: 314, aoeRadius: 9.5, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Taka Nami (Ưng Ba)', damage: 202, range: 13.5, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'wind_blades' },
            O_ult: { name: 'Hiryuu Kaen: Phi Long Hỏa Diễm!', damage: 482, aoeRadius: 13.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, type: 'awakened_island_ult' },
          },
        },
        {
          tier: 2,
          id: 'zoro_pre_ts_asura',
          name: 'Cửu Kiếm Phái · Quỷ Thần Asura Enies Lobby',
          hotkey: '3',
          hakiCost: 75,
          drainPerSec: 1.7,
          multipliers: { damage: 1.42, speed: 1.25, armor: 0.26, scale: 1.05 },
          skills: {
            U_neutral: { name: 'Asura: Ugui (Chín Đao Xuyên Sương) EX', damage: 282, range: 16.0, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
            W_U: { name: 'Asura: Kirigetsu Blink Slash', damage: 204, range: 15.5, knockback: 25, cd: 3.3, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Nine-Sword Demon Cyclone', damage: 212, aoeRadius: 9.5, knockback: 26, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Kyutoryu Asura: Makyusen', damage: 336, range: 16.0, hits: 9, knockback: 34, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Asura: Senjin (Cửu Nhận Trảm)', damage: 345, aoeRadius: 10.8, knockback: 35, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Asura Demon Aura Break', damage: 226, aoeRadius: 9.0, guardBreak: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Kyutoryu Asura: Ichibugin (Nhất Vụ Ngân)!', damage: 518, aoeRadius: 14.5, hits: 9, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'sanji_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 118, speed: baseSpeed, jump: 17.5, weight: 0.96 },
      devilFruitWeakness: false,
      forms: [
        {
          tier: 0,
          id: 'sanji_pre_ts_base',
          name: 'Hắc Cước Baratie (Black Leg Style)',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.0, speed: 1.08, armor: 0.06, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Mouton Shot Combo EX', damage: 224, range: 13.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
            W_U: { name: 'Collier & Épaule Rush', damage: 152, range: 13.8, knockback: 19, cd: 3.5, rageCost: 0, tier: 'normal', type: 'dash_punch_blitz' },
            S_U: { name: 'Party Table Kick Course 360°', damage: 160, aoeRadius: 8.2, knockback: 21, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Veau Shot (Bê Cước Xuyên Tâm)', damage: 274, range: 14.0, knockback: 28, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Anti-Manner Kick Course', damage: 284, aoeRadius: 9.0, knockback: 32, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Concassé Heel Drop', damage: 172, range: 11.5, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Trois Points Découpage Full Course!', damage: 442, aoeRadius: 12.2, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'sanji_pre_ts_diable',
          name: 'Diable Jambe · Flambage Shot Enies Lobby',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.28, speed: 1.24, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Diable Jambe: Frit Assorti EX', damage: 258, range: 11.5, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, type: 'flurry_fire_kicks' },
            W_U: { name: 'Premier Hachis Blazing Blitz', damage: 184, range: 15.0, knockback: 23, cd: 3.4, rageCost: 0, tier: 'normal', burn: true, type: 'dash_punch_blitz' },
            S_U: { name: 'Extra Hachis Fire Spin', damage: 192, aoeRadius: 9.0, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Jenga Ho Flame Cannon Kick', damage: 312, range: 12.0, knockback: 31, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'blazing_dash_kick' },
            W_I: { name: 'Diable Jambe: Concassé Meteor', damage: 320, aoeRadius: 10.2, knockback: 34, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Flambage Heel Breaker', damage: 208, aoeRadius: 8.5, burn: true, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Diable Jambe: Flambage Shot!', damage: 498, aoeRadius: 14.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  // Tony Tony Chopper (3 Rumble Ball forms: Kung-Fu/Heavy -> Horn/Guard -> Monster Point!)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 115, speed: baseSpeed, jump: 17.2, weight: 0.92 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'chopper_kungfu_heavy',
        name: 'Kung-Fu & Heavy Point',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.0, speed: 1.06, armor: 0.12, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Kung-Fu Point: Jugon Flurry EX', damage: 222, range: 12.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
          W_U: { name: 'Walk Point Agile Leap', damage: 150, range: 13.5, knockback: 18, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Kung-Fu Tornado Spin Kick', damage: 158, aoeRadius: 7.8, knockback: 20, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Arm Point: Kokutei Cross (Cloven Rose)', damage: 278, range: 13.0, knockback: 29, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Heavy Point: Heavy Gong Smash', damage: 286, aoeRadius: 9.2, knockback: 31, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Brain Point: Scope Weakspot Strike', damage: 176, range: 11.5, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Kokutei Roseo Metel (Mưa Hoa Anh Đào)!', damage: 446, hits: 14, aoeRadius: 12.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'chopper_horn_guard',
        name: 'Horn & Guard Point · Rumble Ball',
        hotkey: '2',
        hakiCost: 40,
        drainPerSec: 1.3,
        multipliers: { damage: 1.22, speed: 1.15, armor: 0.28, scale: 1.15 },
        skills: {
          U_neutral: { name: 'Horn Point: Kakuho Antler Rush EX', damage: 254, range: 14.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
          W_U: { name: 'Horn Tunnel Underground Ambush', damage: 182, range: 14.8, knockback: 24, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Guard Point: Fur Shield Bounce', damage: 188, aoeRadius: 9.0, knockback: 26, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Horn Point: Roseo Colonnade Toss', damage: 306, range: 15.0, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Jumping Point: Sky Hoof Meteor', damage: 314, aoeRadius: 10.2, knockback: 34, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Stag Antler Uppercut Breaker', damage: 206, range: 12.5, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
          O_ult: { name: 'Rumble Ball: Seven-Point Combination!', damage: 486, aoeRadius: 13.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
        },
      },
      {
        tier: 2,
        id: 'chopper_monster_point',
        name: 'Monster Point · Bạo Chúa Khổng Lồ',
        hotkey: '3',
        hakiCost: 80,
        drainPerSec: 1.9,
        multipliers: { damage: 1.54, speed: 1.04, armor: 0.42, scale: 1.68, giantLimbScale: 1.8 },
        skills: {
          U_neutral: { name: 'Monster Cloven Palm Gatling EX', damage: 288, range: 15.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Monster Colossal Leap Quake', damage: 212, range: 15.5, knockback: 28, cd: 3.6, rageCost: 0, tier: 'normal', guardBreak: true, type: 'dash_punch_blitz' },
          S_U: { name: 'Bạo Chúa Gầm Vang (Monster Roar)', damage: 220, aoeRadius: 10.8, knockback: 30, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Kokutei: Palme (Bạo Chưởng Khổng Lồ)', damage: 348, range: 12.5, knockback: 38, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Monster Double-Fist Earthshatter', damage: 358, aoeRadius: 12.2, knockback: 40, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Colossal Hoof Stomp', damage: 242, aoeRadius: 10.0, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
          O_ult: { name: 'Monster Point: Bạo Chúa Nghiền Nát!', damage: 535, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildEnelMagellanAceSpec(
  fid: 'enel_god' | 'magellan_venom' | 'ace_flame'
): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = resolveSpecPortrait(fid);
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'enel_god') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 120, speed: baseSpeed, jump: 18.0, weight: 0.95 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'enel_god_base',
          name: 'Chúa Trời Skypiea · Lôi Thần El Thor',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.04, speed: 1.08, armor: 0.08, scale: 1.0 },
          skills: {
            U_neutral: { name: '30M Volt Sango Lightning EX', damage: 238, range: 15.5, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Goro Goro Lightning Blink', damage: 162, range: 16.0, knockback: 20, cd: 3.3, rageCost: 0, tier: 'normal', lightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Kari (Sấm Nổ Nhiệt Quang 360°)', damage: 170, aoeRadius: 8.6, knockback: 23, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'instant_wide_sweep' },
            I_neutral: { name: '30 Million Volt Hino (Lôi Điểu)', damage: 294, range: 17.5, knockback: 30, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
            W_I: { name: 'El Thor (Phán Quyết Của Chúa)', damage: 306, aoeRadius: 10.5, knockback: 33, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Gloam Paddling: Trượng Vàng Nóng Chảy', damage: 184, range: 12.8, burn: true, lightning: true, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Mamaragan: Vạn Lôi Thiên Phạt!', damage: 468, aoeRadius: 14.0, hits: 12, cost: 100, rageCost: 300, tier: 'ultimate', lightning: true, guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'enel_god_raigo',
          name: 'Kiten Lôi Thú & Đảo Mây Raigo',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.26, speed: 1.22, armor: 0.18, scale: 1.04 },
          skills: {
            U_neutral: { name: '60M Volt Thunder Drum Volley EX', damage: 268, range: 16.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Mantra Omniscient Flash Counter', damage: 190, range: 16.5, knockback: 24, cd: 3.2, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Deathpiea Storm Cloud Vortex', damage: 198, aoeRadius: 9.6, knockback: 26, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Kiten (Lôi Thú Bách Vũ)', damage: 326, range: 17.5, knockback: 34, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
            W_I: { name: '60 Million Volt Julungul (Lôi Long)', damage: 338, range: 18.0, aoeRadius: 11.2, knockback: 36, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            S_I: { name: 'Ark Maxim Discharge Pillar', damage: 220, aoeRadius: 9.2, lightning: true, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Raigo: Đại Cầu Lôi Vân Xóa Đảo!', damage: 508, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', lightning: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
        {
          tier: 2,
          id: 'enel_god_amaru',
          name: '200 Triệu Volt Amaru · Lôi Đế Hóa Thân',
          hotkey: '3',
          hakiCost: 85,
          drainPerSec: 1.9,
          multipliers: { damage: 1.48, speed: 1.32, armor: 0.34, scale: 1.42 },
          skills: {
            U_neutral: { name: '200M Volt Amaru Plasma Barrage EX', damage: 298, range: 17.5, hits: 22, cd: 3.2, rageCost: 100, tier: 'ex', lightning: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Raijin Lightspeed Descent', damage: 216, range: 17.5, knockback: 28, cd: 3.2, rageCost: 0, tier: 'normal', lightning: true, hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: '200M Volt Electromagnetic Nova', damage: 224, aoeRadius: 11.0, knockback: 29, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, lightning: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Max 200M Volt: Divine El Thor', damage: 358, range: 19.0, knockback: 38, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
            W_I: { name: 'Twin Julungul & Hino Cataclysm', damage: 368, aoeRadius: 12.5, knockback: 39, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Amaru Colossal Thunder Palm', damage: 248, aoeRadius: 10.2, lightning: true, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: '200 Triệu Volt Amaru: Đại Lôi Nghinh Raigo!', damage: 552, aoeRadius: 17.0, cost: 100, rageCost: 300, tier: 'ultimate', lightning: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'magellan_venom') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 112, speed: baseSpeed, jump: 15.4, weight: 1.38 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'magellan_venom_base',
          name: 'Ngục Trưởng Impel Down · Tam Đầu Độc Long Hydra',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.04, speed: 1.0, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Chloro Ball (Đạn Khí Độc Nổ) EX', damage: 234, range: 14.5, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, type: 'fire_kick_rain' },
            W_U: { name: 'Venom Road (Thủy Đạo Độc Long)', damage: 162, range: 14.8, knockback: 21, cd: 3.6, rageCost: 0, tier: 'normal', burn: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Doku Gumo (Mây Mù Độc Nhện)', damage: 170, aoeRadius: 8.8, knockback: 22, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Hydra: Tam Đầu Độc Long Xung Kích', damage: 292, range: 16.0, knockback: 30, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Doku Fugu (Đại Độc Cầu Cá Nóc)', damage: 300, aoeRadius: 10.0, knockback: 32, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Warden Horn Venom Cleave', damage: 184, range: 12.2, burn: true, guardBreak: true, cd: 4.4, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Hydra Flood: Đại Hồng Thủy Địa Ngục Impel Down!', damage: 466, aoeRadius: 14.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'magellan_venom_demon',
          name: 'Venom Demon · Ác Quỷ Độc Tố Địa Ngục Kinjite',
          hotkey: '2',
          hakiCost: 55,
          drainPerSec: 1.6,
          multipliers: { damage: 1.36, speed: 1.12, armor: 0.34, scale: 1.36 },
          skills: {
            U_neutral: { name: 'Kinjite Crimson Venom Wave EX', damage: 274, range: 16.0, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Crimson Venom Road Rush', damage: 196, range: 15.8, knockback: 25, cd: 3.5, rageCost: 0, tier: 'normal', burn: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Corrosive Stone-Melting Nova', damage: 206, aoeRadius: 10.4, knockback: 26, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Kinjite: Crimson Hydra Trio', damage: 334, range: 17.0, knockback: 35, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Jigoku no Shinpan (Phán Quyết Địa Ngục)', damage: 348, aoeRadius: 12.0, knockback: 36, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Venom Demon Giant Fist Crush', damage: 230, aoeRadius: 9.6, burn: true, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Venom Demon: Jigoku no Shinpan Apocalypse!', damage: 528, aoeRadius: 16.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  // Portgas D. Ace (3 forms: Hiken -> Hotarubi Hidaruma -> Dai Enkai Entei!)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 118, speed: baseSpeed, jump: 17.4, weight: 0.98 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'ace_flame_base',
        name: 'Hỏa Quyền Ace · Hiken Bùng Cháy',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.04, speed: 1.05, armor: 0.1, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Higan (Súng Lửa Liên Thanh) EX', damage: 238, range: 15.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, type: 'fire_kick_rain' },
          W_U: { name: 'Mera Mera Flame Jet Dash', damage: 162, range: 15.0, knockback: 20, cd: 3.5, rageCost: 0, tier: 'normal', burn: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Enkai: Hibashira (Hỏa Trụ Xoáy)', damage: 172, aoeRadius: 8.6, knockback: 23, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Hiken (Hỏa Quyền Xuyên Phá)', damage: 296, range: 16.5, knockback: 32, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
          W_I: { name: 'Jujika (Thập Tự Hỏa Phán Quyết)', damage: 304, aoeRadius: 9.8, knockback: 32, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'grill_cross_fire_wave' },
          S_I: { name: 'Shinka: Shiranui (Song Thương Lửa)', damage: 186, range: 13.5, burn: true, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Kyokaen & Hiken: Đại Hỏa Hải!', damage: 470, aoeRadius: 13.8, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'ace_flame_hidaruma',
        name: 'Hotarubi · Hỏa Đạt Ma Hidaruma',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.4,
        multipliers: { damage: 1.26, speed: 1.2, armor: 0.2, scale: 1.03 },
        skills: {
          U_neutral: { name: 'Hotarubi Firefly Swarm EX', damage: 268, range: 16.0, hits: 20, homing: true, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'fire_kick_rain' },
          W_U: { name: 'Kagero (Dương Viêm Phá Kích)', damage: 192, range: 15.8, knockback: 24, cd: 3.4, rageCost: 0, tier: 'normal', burn: true, type: 'dash_punch_blitz' },
          S_U: { name: 'Enjomo (Tường Lửa Vây Thành)', damage: 200, aoeRadius: 9.8, knockback: 25, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Hotarubi: Hidaruma (Hỏa Đạt Ma Nổ)', damage: 328, range: 16.8, knockback: 34, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'grill_cross_fire_wave' },
          W_I: { name: 'Saint Elmo’s Fire Twin Lances', damage: 336, aoeRadius: 11.0, knockback: 35, burn: true, lightning: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Hibashira Sky Eruption', damage: 218, aoeRadius: 9.0, burn: true, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
          O_ult: { name: 'Hidaruma: Vạn Đom Đóm Lửa Tận Diệt!', damage: 508, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
      {
        tier: 2,
        id: 'ace_flame_entei',
        name: 'Đại Viêm Đế · Entei Mặt Trời Lửa',
        hotkey: '3',
        hakiCost: 85,
        drainPerSec: 1.8,
        multipliers: { damage: 1.48, speed: 1.3, armor: 0.3, scale: 1.06 },
        skills: {
          U_neutral: { name: 'Solar Hiken Barrage EX', damage: 298, range: 17.0, hits: 22, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Conqueror Flame Warp Strike', damage: 216, range: 16.8, knockback: 27, cd: 3.2, rageCost: 0, tier: 'normal', burn: true, hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Dai Enkai: Solar Corona Ring', damage: 224, aoeRadius: 10.8, knockback: 28, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, burn: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Sovereign Hiken: Niềm Kiêu Hãnh Râu Trắng', damage: 356, range: 18.0, knockback: 37, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
          W_I: { name: 'Twin Solar Pillars Crash', damage: 366, aoeRadius: 12.2, knockback: 38, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Entei Core Compression Blast', damage: 245, aoeRadius: 9.8, burn: true, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
          O_ult: { name: 'Dai Enkai: Entei (Đại Viêm Đế Mặt Trời Lửa)!', damage: 555, aoeRadius: 17.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildApexQuartetSpec(
  fid: 'katakuri_mochi' | 'fujitora_gravity' | 'sengoku_buddha' | 'blackbeard_dark'
): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = resolveSpecPortrait(fid);
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'katakuri_mochi') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 120, speed: baseSpeed, jump: 17.0, weight: 1.12 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'katakuri_mochi_base',
          name: 'Đinh Ba Mogura & Thấu Thị Tương Lai',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.05, speed: 1.06, armor: 0.14, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Yanagi Mochi (Mưa Chân Mochi) EX', damage: 242, range: 14.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Future-Sight Phase Slip Thrust', damage: 168, range: 15.0, knockback: 22, cd: 3.4, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Nagare Mochi Sweep Trap', damage: 175, aoeRadius: 8.6, knockback: 24, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Mogura: Mochi Thrust (Xuyên Tâm Đinh Ba)', damage: 300, range: 16.0, knockback: 32, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Yaki Mochi (Nắm Đấm Mochi Nổ Cháy)', damage: 308, range: 16.5, knockback: 33, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
            S_I: { name: 'Kaku Mochi (Phương Khối Haki Cứng)', damage: 192, range: 12.5, guardBreak: true, hakiLightning: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Muso Mogura & Kaku Mochi Execution!', damage: 478, aoeRadius: 13.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'katakuri_mochi_donuts',
          name: 'Thức Tỉnh Mochi · Muso Donuts Vô Song',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.26, speed: 1.18, armor: 0.24, scale: 1.03 },
          skills: {
            U_neutral: { name: 'Muso Donuts: Chikara Gatling EX', damage: 274, range: 15.8, hits: 20, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Mirror-World Donut Ambush', damage: 196, range: 16.0, knockback: 25, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Kagami Mochi (Sập Tường Gương)', damage: 204, aoeRadius: 9.6, knockback: 26, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Muso Donuts: Song Quyền Chikara Mochi', damage: 334, range: 13.5, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Kashiwa Mochi Sky Crush', damage: 344, aoeRadius: 11.2, knockback: 36, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Mochi Anemone Tentacle Slam', damage: 224, aoeRadius: 9.2, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Awakened Muso Donuts: Thế Giới Mochi!', damage: 518, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
        {
          tier: 2,
          id: 'katakuri_mochi_zangiri',
          name: 'Zangiri Mochi · Haki Bá Vương Bất Bại',
          hotkey: '3',
          hakiCost: 85,
          drainPerSec: 1.8,
          multipliers: { damage: 1.5, speed: 1.3, armor: 0.34, scale: 1.06 },
          skills: {
            U_neutral: { name: 'Conqueror Kaku Mochi Storm EX', damage: 304, range: 16.5, hits: 24, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Spiked Donut Sonic Wheel', damage: 220, range: 17.0, knockback: 28, cd: 3.2, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'wide_sweep_tornado' },
            S_U: { name: 'Supreme Conqueror Clash Wave', damage: 228, aoeRadius: 10.6, knockback: 29, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Diced Mochi: Zangiri Spin Crush', damage: 362, range: 17.5, knockback: 38, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Emperor Chikara Mochi Twin Drop', damage: 372, aoeRadius: 12.2, knockback: 39, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Mogura Spiral Drill Shatter', damage: 248, range: 12.0, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Zangiri Mochi: Bá Vương Nghiền Nát!', damage: 562, aoeRadius: 16.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'fujitora_gravity') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 115, speed: baseSpeed, jump: 16.0, weight: 1.24 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'fujitora_gravity_base',
          name: 'Đô Đốc Hổ Tím · Trọng Lực Đao Zushi',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.05, speed: 1.0, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Gravito: Vòng Trọng Trường EX', damage: 240, range: 14.5, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Shikomizue Iai Gravity Step', damage: 166, range: 14.8, knockback: 22, cd: 3.6, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Gravity Repulsion Shield 360°', damage: 174, aoeRadius: 8.8, knockback: 26, reflectsProjectiles: true, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Juryokuto: Moko (Mãnh Hổ Trọng Lực)', damage: 298, range: 16.5, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'Gravity Well: Hố Sâu Vạn Cân', damage: 308, aoeRadius: 10.4, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Abare Himatsuri Rubble Wave', damage: 190, range: 13.5, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'double_crescent_wave' },
            O_ult: { name: 'Juryokuto: Horizon Fierce Tiger!', damage: 476, aoeRadius: 14.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'fujitora_gravity_meteor',
          name: 'Mưa Vẫn Thạch · Trọng Trường Địa Ngục',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.26, speed: 1.14, armor: 0.26, scale: 1.03 },
          skills: {
            U_neutral: { name: 'Orbital Meteor Shower EX', damage: 272, range: 16.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, guardBreak: true, hakiLightning: true, type: 'purple_vortex' },
            W_U: { name: 'Abare Himatsuri: Cưỡi Đá Lướt Tới', damage: 194, range: 15.8, knockback: 25, cd: 3.4, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Singularity Pull Cyclone', damage: 202, aoeRadius: 9.8, knockback: 26, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Twin Burning Meteorites Drop', damage: 334, range: 17.0, aoeRadius: 10.8, knockback: 35, burn: true, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_crush' },
            W_I: { name: 'Jigoku Tabi: Trọng Trường Địa Ngục 100G', damage: 342, aoeRadius: 11.5, knockback: 36, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Crushing Horizon Blade', damage: 224, range: 14.0, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'dragon_slash' },
            O_ult: { name: 'Mưa Vẫn Thạch Dressrosa: Thiên Phạt!', damage: 516, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
        {
          tier: 2,
          id: 'fujitora_gravity_cosmic',
          name: 'Thiên Thạch Vũ Trụ · Tengai Shinsei',
          hotkey: '3',
          hakiCost: 85,
          drainPerSec: 1.8,
          multipliers: { damage: 1.5, speed: 1.24, armor: 0.36, scale: 1.06 },
          skills: {
            U_neutral: { name: 'Dressrosa Island-Rubble Storm EX', damage: 302, range: 17.0, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Astral Iai Space-Warp Cut', damage: 218, range: 16.8, knockback: 28, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Event Horizon Gravity Dome', damage: 226, aoeRadius: 11.0, knockback: 30, reflectsProjectiles: true, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Supreme Moko: Hổ Trảm Xé Không Gian', damage: 360, range: 18.0, knockback: 38, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
            W_I: { name: 'All-Island Rubble Avalanche', damage: 370, aoeRadius: 12.8, knockback: 40, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Zero-G Launch & 500G Slam', damage: 248, aoeRadius: 10.2, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Thiên Thạch Vũ Trụ: Tengai Shinsei!', damage: 565, aoeRadius: 17.5, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'sengoku_buddha') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 118, speed: baseSpeed, jump: 15.8, weight: 1.42 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'sengoku_buddha_base',
          name: 'Nguyên Soái Hải Quân · Chiến Lược Gia Tối Cao',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.06, speed: 1.02, armor: 0.18, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Golden Palm Shockwave Volley EX', damage: 244, range: 14.5, hits: 10, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Fleet Admiral Soru Palm Thrust', damage: 170, range: 14.5, knockback: 23, cd: 3.6, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Reigning Justice Shockwave Ring', damage: 178, aoeRadius: 8.8, knockback: 25, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Conqueror Golden Shockwave Cannon', damage: 304, range: 16.0, knockback: 33, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'cannon_beam_wave' },
            W_I: { name: 'Marineford Execution Platform Slam', damage: 314, aoeRadius: 10.5, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Supreme Tekkai Counter Crush', damage: 196, range: 12.2, guardBreak: true, hakiLightning: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Công Lý Quân Vương: Golden Conqueror Impact!', damage: 482, aoeRadius: 14.2, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'sengoku_buddha_daibutsu',
          name: 'Đại Phật Hoàng Kim · Daibutsu Sóng Xung Kích',
          hotkey: '2',
          hakiCost: 65,
          drainPerSec: 1.7,
          multipliers: { damage: 1.48, speed: 1.14, armor: 0.42, scale: 1.48 },
          skills: {
            U_neutral: { name: 'Daibutsu Nirvana Palm Barrage EX', damage: 294, range: 16.5, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Colossal Golden Buddha Leap', damage: 218, range: 16.0, knockback: 29, cd: 3.5, rageCost: 0, tier: 'normal', guardBreak: true, hakiLightning: true, type: 'dash_punch_blitz' },
            S_U: { name: 'Golden Halo Repulsion Nova', damage: 226, aoeRadius: 11.2, knockback: 30, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Daibutsu: Như Lai Thần Chưởng Xung Kích', damage: 362, range: 18.0, knockback: 39, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'cannon_beam_wave' },
            W_I: { name: 'Twin Buddha Palms: Nứt Đôi Quảng Trường', damage: 374, aoeRadius: 12.8, knockback: 40, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Sovereign Buddha Earth Stomp', damage: 252, aoeRadius: 10.6, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Đại Phật Hoàng Kim: Daibutsu Sóng Xung Kích!', damage: 575, aoeRadius: 17.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  // Marshall D. Teach — Blackbeard (2 forms: Yami Yami Kurouzu -> Dual Yami & Gura Apocalypse Emperor!)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 118, speed: baseSpeed, jump: 15.2, weight: 1.46 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'blackbeard_dark_base',
        name: 'Yami Yami no Mi · Hố Đen Kurouzu',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.06, speed: 1.0, armor: 0.18, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Kurouzu Dark Matter Pull EX', damage: 246, range: 15.0, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Kurouzu: Hút Ác Quỷ Cận Chiến', damage: 172, range: 14.0, knockback: 22, cd: 3.6, rageCost: 0, tier: 'normal', type: 'dash_punch_blitz' },
          S_U: { name: 'Yami Mire: Đầm Lầy Bóng Tối 360°', damage: 180, aoeRadius: 9.2, knockback: 24, cd: 4.2, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Liberation (Giải Phóng Phế Tích Hố Đen)', damage: 308, range: 16.5, knockback: 33, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'cannon_beam_wave' },
          W_I: { name: 'Kurouzu: Bóp Cổ Phế Năng Lực & Đập Đất', damage: 318, aoeRadius: 10.6, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Three-Claw Scar Ripper', damage: 198, range: 12.2, guardBreak: true, hakiLightning: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Black Hole: Bóng Tối Nuốt Chửng Vạn Vật!', damage: 486, aoeRadius: 14.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'blackbeard_dual_emperor',
        name: 'Song Quả Tứ Hoàng · Bóng Tối Yami & Chấn Động Gura',
        hotkey: '2',
        hakiCost: 70,
        drainPerSec: 1.8,
        multipliers: { damage: 1.54, speed: 1.15, armor: 0.4, scale: 1.12 },
        skills: {
          U_neutral: { name: 'Dual Yami-Gura Cataclysm Barrage EX', damage: 302, range: 16.5, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Kurouzu Pull -> Gura Air-Crack Fist', damage: 224, range: 14.5, knockback: 30, cd: 3.4, rageCost: 0, tier: 'normal', guardBreak: true, hakiLightning: true, type: 'conqueror_dash_punch' },
          S_U: { name: 'Black Hole & Seaquake Vortex', damage: 232, aoeRadius: 11.2, knockback: 31, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Tay Trái Bóng Tối · Tay Phải Chấn Động', damage: 368, range: 17.5, knockback: 39, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'cannon_beam_wave' },
          W_I: { name: 'Hachinosu Island-Tilting Quake Crush', damage: 380, aoeRadius: 13.0, knockback: 42, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Zehahaha! Conqueror Quake Shatter', damage: 256, aoeRadius: 10.6, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
          O_ult: { name: 'Song Quả Bóng Tối & Chấn Động Hủy Diệt!', damage: 588, aoeRadius: 18.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildSmokerAndRayleighSpec(
  fid: 'smoker_white' | 'rayleigh_dark'
): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = resolveSpecPortrait(fid);
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'smoker_white') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 116, speed: baseSpeed, jump: 16.8, weight: 1.16 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'smoker_white_base',
          name: 'Thợ Săn Trắng · Thập Thủ Hải Lâu Thạch',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.03, speed: 1.04, armor: 0.14, scale: 1.0 },
          skills: {
            U_neutral: { name: 'White Blow (Bạch Quyền Khói Trắng) EX', damage: 232, range: 14.5, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
            W_U: { name: 'White Launcher (Phản Lực Khói Trắng)', damage: 160, range: 15.2, knockback: 21, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'White Vine (Vòng Xoáy Khói Bắt Giữ)', damage: 168, aoeRadius: 8.5, knockback: 22, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'White Snake (Bạch Xà Truy Đuổi)', damage: 288, range: 16.5, homing: true, knockback: 30, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'python_homing_wave' },
            W_I: { name: 'Sea-Prism Jutte Takedown (Đập Đá Biển)', damage: 296, aoeRadius: 9.4, knockback: 32, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Nanashaku Jutte Throat Pin', damage: 184, range: 12.2, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'White Out: Khói Trắng Khóa Chặt & Hải Lâu Thạch!', damage: 462, aoeRadius: 13.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'smoker_white_logia',
          name: 'Bạch Yên Logia G-5 · Haki Vũ Trang Thập Thủ',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.28, speed: 1.22, armor: 0.26, scale: 1.04 },
          skills: {
            U_neutral: { name: 'Haki White Blow Barrage EX', damage: 266, range: 15.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Logia Smoke Phase Blitz', damage: 190, range: 16.2, knockback: 24, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'White Spark Cyclone 360°', damage: 198, aoeRadius: 9.6, knockback: 25, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Twin White Snake & Haki Elbow', damage: 324, range: 17.0, homing: true, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'G-5 Vice Admiral: Sea-Prism Jutte Crush', damage: 334, aoeRadius: 10.8, knockback: 36, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Moku Moku Suffocation Slam', damage: 218, aoeRadius: 9.0, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'White Out & White Launcher Tornado!', damage: 508, aoeRadius: 15.2, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  // Silvers Rayleigh — Dark King (2 forms: Sabaody Swordmaster -> Prime Dark King Conqueror!)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 122, speed: baseSpeed, jump: 17.6, weight: 1.04 },
    devilFruitWeakness: false,
    forms: [
      {
        tier: 0,
        id: 'rayleigh_dark_base',
        name: 'Vua Bóng Tối Sabaody · Kiếm Thuật & Lưu Anh',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.06, speed: 1.08, armor: 0.14, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Light-Speed Saber Intercept EX', damage: 246, range: 15.0, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Light-Speed Intercept (Chặn Đứng Kizaru)', damage: 174, range: 16.0, knockback: 23, cd: 3.3, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Haoshoku Wave: Pinpoint Knockdown', damage: 182, aoeRadius: 9.2, knockback: 25, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Internal Destruction Palm (Lưu Anh Nổ Nội Tại)', damage: 308, range: 12.5, knockback: 34, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Sabaody Sea-King Slash (Trảm Vua Biển)', damage: 318, range: 17.0, aoeRadius: 10.4, knockback: 35, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
          S_I: { name: 'Collar-Shatter Ryuo Flick', damage: 198, range: 12.8, guardBreak: true, hakiLightning: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Mei-O: Kiếm Bá Vương Cánh Tay Phải Vua Hải Tặc!', damage: 488, aoeRadius: 14.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'rayleigh_dark_conqueror',
        name: 'Vua Bóng Tối Toàn Thịnh · Tam Sắc Bá Vương Cực Đại',
        hotkey: '2',
        hakiCost: 65,
        drainPerSec: 1.7,
        multipliers: { damage: 1.5, speed: 1.32, armor: 0.34, scale: 1.04 },
        skills: {
          U_neutral: { name: 'Prime Dark King Conqueror Flurry EX', damage: 304, range: 16.5, hits: 22, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, hakiLightning: true, type: 'gatling_storm_ex' },
          W_U: { name: 'God Valley Flash Saber Cut', damage: 222, range: 17.0, knockback: 28, cd: 3.2, rageCost: 0, tier: 'normal', hakiLightning: true, type: 'soru_teleport_strike' },
          S_U: { name: 'Supreme Haoshoku Dome Pulse', damage: 230, aoeRadius: 11.0, knockback: 30, cd: 3.8, rageCost: 0, tier: 'normal', spin: true, hakiLightning: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Twin Internal Destruction Ryuo Cannon', damage: 368, range: 13.5, knockback: 39, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
          W_I: { name: 'Calm Belt Abyssal Conqueror Cleave', damage: 378, range: 18.0, aoeRadius: 12.5, knockback: 40, guardBreak: true, hakiLightning: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'No-Touch Conqueror Saber Break', damage: 254, aoeRadius: 10.2, guardBreak: true, hakiLightning: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
          O_ult: { name: 'Dark King Conqueror Nova!', damage: 585, aoeRadius: 17.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, hakiLightning: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildPreTsStrawHatsRemainingSpec(
  fid:
    | 'nami_pre_ts'
    | 'usopp_sogeking'
    | 'chopper_pre_ts'
    | 'robin_pre_ts'
    | 'franky_pre_ts'
    | 'brook_pre_ts'
): CharacterSpec {
  const entry = FIGHTER_CATALOG[fid];
  const portrait = resolveSpecPortrait(fid);
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));

  if (fid === 'nami_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 112, speed: baseSpeed, jump: 16.8, weight: 0.88 },
      devilFruitWeakness: false,
      forms: [
        {
          tier: 0,
          id: 'nami_pre_ts_base',
          name: 'Hoa Tiêu Clima-Tact · Alabasta & Skypiea',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.0, speed: 1.05, armor: 0.06, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Heat, Cool & Thunder Ball EX', damage: 218, range: 14.0, hits: 12, cd: 3.2, rageCost: 100, tier: 'ex', lightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Mirage Tempo (Ảo Ảnh Khúc Xạ)', damage: 148, range: 14.5, knockback: 18, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Fog & Rain Tempo Sweep', damage: 154, aoeRadius: 8.0, knockback: 20, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Cyclone Tempo (Lốc Xoáy Boomerang)', damage: 268, range: 15.5, knockback: 28, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'wide_sweep_tornado' },
            W_I: { name: 'Thunderbolt Tempo (Sấm Sét Trời Giáng)', damage: 278, aoeRadius: 9.4, knockback: 30, lightning: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
            S_I: { name: 'Thunder Charge: Swing Arm', damage: 170, range: 12.0, lightning: true, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Tornado Tempo: Mũi Khoan Gió Xoáy Alabasta!', damage: 438, aoeRadius: 12.8, cost: 100, rageCost: 300, tier: 'ultimate', lightning: true, guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'nami_pre_ts_thunderbolt',
          name: 'Perfect Clima-Tact · Thunderbolt Enies Lobby',
          hotkey: '2',
          hakiCost: 40,
          drainPerSec: 1.3,
          multipliers: { damage: 1.24, speed: 1.18, armor: 0.16, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Perfect Thunder Ball Storm EX', damage: 252, range: 15.5, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', lightning: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Mirage Tempo: Fata Morgana (5 Phân Thân)', damage: 180, range: 15.5, knockback: 22, cd: 3.4, rageCost: 0, tier: 'normal', lightning: true, type: 'soru_teleport_strike' },
            S_U: { name: 'Cool Charge Cyclone Shield', damage: 188, aoeRadius: 9.0, knockback: 24, reflectsProjectiles: true, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Dark Cloud Tempo (Mây Đen Lôi Tích)', damage: 306, range: 16.5, knockback: 32, lightning: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'throw_lightning_bolt' },
            W_I: { name: 'Super Thunderbolt Tempo Cataclysm', damage: 316, aoeRadius: 10.6, knockback: 33, lightning: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Electric Bubble Discharge', damage: 204, aoeRadius: 8.6, lightning: true, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Dark Cloud: Thunder Lance Tempo!', damage: 488, aoeRadius: 14.5, cost: 100, rageCost: 300, tier: 'ultimate', lightning: true, guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'usopp_sogeking') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 114, speed: baseSpeed, jump: 16.9, weight: 0.92 },
      devilFruitWeakness: false,
      forms: [
        {
          tier: 0,
          id: 'usopp_pre_ts_base',
          name: 'Xạ Thủ Usopp · Túi Đạn Chiến Thuật & Skypiea Dial',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.02, speed: 1.05, armor: 0.08, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Kayaku Boshi Sanrenpatsu (Đạn Nổ Liên Hoàn) EX', damage: 224, range: 16.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, type: 'shockwave_cannon' },
            W_U: { name: 'Usopp Wagomu &Kemuri Boshi Evasion', damage: 152, range: 15.0, knockback: 19, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Makibishi Jigoku (Bẫy Đinh Sắt & Khói Mù)', damage: 160, aoeRadius: 8.2, knockback: 21, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Kaen Boshi & Kemuri Boshi Blast', damage: 276, range: 16.5, knockback: 28, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
            W_I: { name: 'Impact Dial: Phản Chấn Mười Lần Water 7!', damage: 288, aoeRadius: 9.0, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: '10-Ton Usopp Golden Pound!', damage: 174, range: 11.5, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Breath Dial & Kayaku Star Bombardment!', damage: 446, aoeRadius: 13.0, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'usopp_sogeking_mask',
          name: 'Sogeking · Vua Bắn Tỉa Giàn Ná Kabuto',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.3,
          multipliers: { damage: 1.28, speed: 1.2, armor: 0.18, scale: 1.02 },
          skills: {
            U_neutral: { name: 'Kabuto: Ryuseigun (Mưa Sao Băng Thuốc Nổ) EX', damage: 258, range: 17.5, hits: 18, homing: true, cd: 3.2, rageCost: 100, tier: 'ex', burn: true, type: 'shockwave_cannon' },
            W_U: { name: 'Sogeking Cape Grapple & Snipe', damage: 184, range: 16.5, knockback: 23, cd: 3.4, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Flash Dial Blind & Smoke Bomb', damage: 192, aoeRadius: 9.2, knockback: 24, reflectsProjectiles: true, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Kabuto: Atlas Suisei (Bốn Sao Chổi Xung Kích)', damage: 314, range: 18.0, hits: 4, knockback: 32, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'cannon_beam_wave' },
            W_I: { name: 'Chou Kemuri Boshi & Impact Recoil', damage: 322, aoeRadius: 10.6, knockback: 34, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Himawari Boshi (Ngũ Tinh Bộc Phá)', damage: 208, range: 15.5, burn: true, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Kabuto: Hi no Tori Boshi (Hỏa Điểu Tinh)!', damage: 502, range: 19.0, aoeRadius: 14.8, cost: 100, rageCost: 300, tier: 'ultimate', burn: true, guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'chopper_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 114, speed: baseSpeed, jump: 17.0, weight: 0.9 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'chopper_pre_ts_base',
          name: 'Brain & Heavy Point · Bác Sĩ Đảo Drum',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.0, speed: 1.05, armor: 0.12, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Heavy Gong Barrage EX', damage: 220, range: 12.5, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
            W_U: { name: 'Jumping Point Sky Bound', damage: 150, range: 14.0, knockback: 19, cd: 3.5, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Guard Point Fur Cushion 360°', damage: 158, aoeRadius: 8.2, knockback: 22, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Heavy Point: Heavy Gong!', damage: 272, range: 13.0, knockback: 29, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Horn Point: Roseo Colonnade', damage: 280, aoeRadius: 9.2, knockback: 31, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Brain Point: Scope (Dò Điểm Yếu)', damage: 172, range: 11.5, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Scope -> Kokutei Cross (Móng Guốc Chữ Thập)!', damage: 440, aoeRadius: 12.4, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'chopper_pre_ts_arm',
          name: 'Rumble Ball · Arm Point Kokutei Roseo',
          hotkey: '2',
          hakiCost: 40,
          drainPerSec: 1.3,
          multipliers: { damage: 1.24, speed: 1.16, armor: 0.22, scale: 1.12 },
          skills: {
            U_neutral: { name: 'Kokutei Roseo Metel (Mưa Hoa Anh Đào) EX', damage: 254, range: 13.8, hits: 20, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Walk & Jumping Point Blitz', damage: 182, range: 14.8, knockback: 23, cd: 3.4, rageCost: 0, tier: 'normal', type: 'dash_punch_blitz' },
            S_U: { name: 'Horn Spin Antler Sweep', damage: 188, aoeRadius: 8.8, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Kokutei Roseo (Khắc Ấn Anh Đào)', damage: 306, range: 14.5, knockback: 32, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Kokutei Diamond Shatter', damage: 316, aoeRadius: 10.0, knockback: 34, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Rumble Wavelength Counter', damage: 204, range: 12.2, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Kokutei Roseo Metel: Toàn Lực Đảo Drum!', damage: 484, hits: 16, aoeRadius: 13.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
          },
        },
        {
          tier: 2,
          id: 'chopper_pre_ts_monster',
          name: '3 Rumble Balls · Enies Lobby Berserk Monster Point',
          hotkey: '3',
          hakiCost: 80,
          drainPerSec: 2.1,
          multipliers: { damage: 1.52, speed: 1.05, armor: 0.4, scale: 1.66, giantLimbScale: 1.8 },
          skills: {
            U_neutral: { name: 'Berserk Monster Rampage Swipes EX', damage: 286, range: 15.0, hits: 14, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Tower-Wall Leap Smash', damage: 210, range: 15.5, knockback: 28, cd: 3.5, rageCost: 0, tier: 'normal', guardBreak: true, type: 'dash_punch_blitz' },
            S_U: { name: 'Enies Lobby Monster Roar Shockwave', damage: 218, aoeRadius: 10.8, knockback: 30, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'wide_sweep_tornado' },
            I_neutral: { name: 'Berserk Cloven Throw (Ném Bay Kumadori)', damage: 344, range: 12.5, knockback: 38, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'heavy_breaker' },
            W_I: { name: 'Judicial Tower Crushing Slam', damage: 354, aoeRadius: 12.0, knockback: 40, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Unstoppable Hoof Tremor', damage: 238, aoeRadius: 9.8, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'conqueror_ground_eruption' },
            O_ult: { name: 'Enies Lobby Berserk Monster Point!', damage: 530, aoeRadius: 15.5, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'robin_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 114, speed: baseSpeed, jump: 16.8, weight: 0.92 },
      devilFruitWeakness: true,
      forms: [
        {
          tier: 0,
          id: 'robin_pre_ts_base',
          name: 'Miss All Sunday / Ohara · Hana Hana no Mi',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.02, speed: 1.04, armor: 0.08, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Dieziseis Fleur Slap Volley EX', damage: 226, range: 14.5, hits: 16, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
            W_U: { name: 'Ocho Fleur: Flip & Ambush', damage: 154, range: 14.5, knockback: 19, cd: 3.6, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Veinte Fleur: Calendula Shield', damage: 162, aoeRadius: 8.4, knockback: 21, reflectsProjectiles: true, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Seis Fleur: Clutch (Khóa Bẻ Cột Sống)', damage: 280, range: 15.0, knockback: 29, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_dash_punch' },
            W_I: { name: 'Treinta Fleur: Strangle (Siết Hàng Loạt)', damage: 288, aoeRadius: 9.8, knockback: 30, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Doce Fleur: Twist Ankle Lock', damage: 176, range: 13.0, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: 'Treinta Fleur: Hang & Grand Clutch!', damage: 448, aoeRadius: 13.2, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'robin_pre_ts_cien_fleur',
          name: 'Enies Lobby · Cien Fleur Wing & Delphinium',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.28, speed: 1.18, armor: 0.2, scale: 1.02 },
          skills: {
            U_neutral: { name: 'Cien Fleur: Hundred-Hand Storm EX', damage: 260, range: 15.5, hits: 22, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Cien Fleur: Wing Glide Strike', damage: 186, range: 15.8, knockback: 23, cd: 3.4, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
            S_U: { name: 'Cien Fleur: Spider Net Defense', damage: 194, aoeRadius: 9.4, knockback: 25, reflectsProjectiles: true, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Ochenta Fleur: Cuatro Mano Shock', damage: 316, range: 13.0, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'wide_sweep_tornado' },
            W_I: { name: 'Cien Fleur: Big Tree Slam', damage: 324, aoeRadius: 10.8, knockback: 35, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Slap & Bridge Spine Breaker', damage: 210, aoeRadius: 8.8, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'tornado_launcher' },
            O_ult: { name: 'Cien Fleur: Wing & Delphinium Clutch!', damage: 500, aoeRadius: 14.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  if (fid === 'franky_pre_ts') {
    return {
      id: fid,
      name: entry.commercialName,
      title: entry.epithet,
      bounty: entry.loreBounty,
      posterAsset: portrait,
      baseStats: { hp: entry.combatStats.baseHp, stamina: 112, speed: baseSpeed, jump: 15.6, weight: 1.32 },
      devilFruitWeakness: false,
      forms: [
        {
          tier: 0,
          id: 'franky_pre_ts_base',
          name: 'Battle Franky BF-36 · Cyborg Water 7',
          hotkey: '1',
          hakiCost: 0,
          drainPerSec: 0,
          multipliers: { damage: 1.03, speed: 1.0, armor: 0.18, scale: 1.0 },
          skills: {
            U_neutral: { name: 'Weapons Left & Beans Left Volley EX', damage: 228, range: 14.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
            W_U: { name: 'Strong Right (Nắm Đấm Xích Thép)', damage: 158, range: 15.0, knockback: 22, cd: 3.6, rageCost: 0, tier: 'normal', guardBreak: true, type: 'dash_punch_blitz' },
            S_U: { name: 'Coup de Boo Jet Sweep', damage: 164, aoeRadius: 8.4, knockback: 24, cd: 4.1, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Fresh Fire (Súng Phun Lửa Miệng)', damage: 282, range: 14.8, knockback: 29, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
            W_I: { name: 'Strong Hammer (Thiết Quyền Bóc Găng)', damage: 292, aoeRadius: 9.2, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Master Nail & Steel Belly Guard', damage: 180, range: 12.0, guardBreak: true, cd: 4.3, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
            O_ult: { name: '70mm Cola: Coup de Vent (Phong Lai Pháo)!', damage: 454, range: 16.5, aoeRadius: 13.2, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
          },
        },
        {
          tier: 1,
          id: 'franky_pre_ts_centaur',
          name: 'Franky Centaur & 3-Bottle Max Cola Overdrive',
          hotkey: '2',
          hakiCost: 45,
          drainPerSec: 1.4,
          multipliers: { damage: 1.28, speed: 1.15, armor: 0.3, scale: 1.06 },
          skills: {
            U_neutral: { name: 'Franky Boxing: Heavy Machinegun EX', damage: 262, range: 14.5, hits: 22, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
            W_U: { name: 'Franky Centaur: Lao Húc Bốn Chân!', damage: 188, range: 15.2, knockback: 25, cd: 3.5, rageCost: 0, tier: 'normal', guardBreak: true, type: 'dash_punch_blitz' },
            S_U: { name: 'Franky Invincible & Star Shield', damage: 196, aoeRadius: 9.2, knockback: 26, reflectsProjectiles: true, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
            I_neutral: { name: 'Ouch Finger & Fresh Fire Inferno', damage: 318, range: 16.0, knockback: 33, burn: true, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'red_hawk_fire_beam' },
            W_I: { name: 'Centaur Lock: Ultimate Hammer!', damage: 330, aoeRadius: 10.6, knockback: 36, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
            S_I: { name: 'Heavy Nunchaku Pillar Smash', damage: 214, aoeRadius: 9.0, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'ground_slam_aoe' },
            O_ult: { name: 'Max 1.5L Cola: Super Coup de Vent!', damage: 506, range: 18.0, aoeRadius: 15.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
          },
        },
      ],
    };
  }

  // Brook (Pre-TS · Thriller Bark Gentleman Musician)
  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: { hp: entry.combatStats.baseHp, stamina: 118, speed: baseSpeed, jump: 18.2, weight: 0.78 },
    devilFruitWeakness: true,
    forms: [
      {
        tier: 0,
        id: 'brook_pre_ts_base',
        name: 'Nhạc Công Quý Ông · Kiếm Trượng Shikomizue',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.02, speed: 1.1, armor: 0.06, scale: 1.0 },
        skills: {
          U_neutral: { name: 'Polka Remise (Liên Hoàn Đâm Kiếm) EX', damage: 226, range: 14.5, hits: 18, cd: 3.2, rageCost: 100, tier: 'ex', type: 'gatling_storm_ex' },
          W_U: { name: 'Gavotte Bond en Avant (Lướt Đâm Tốc Độ)', damage: 156, range: 15.5, knockback: 20, cd: 3.4, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Nemuriuta Flanc (Violin Khúc Ru Ngủ)', damage: 162, aoeRadius: 8.6, knockback: 21, cd: 4.0, rageCost: 0, tier: 'normal', spin: true, type: 'instant_wide_sweep' },
          I_neutral: { name: 'Aubade Coup Droit (Kiếm Khí Xuyên Không)', damage: 280, range: 16.5, knockback: 29, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
          W_I: { name: 'Swallow Bond en Avant (Én Liệng Bổ Nhào)', damage: 288, aoeRadius: 9.4, knockback: 31, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: 'Prelude Au Fer (Phá Kiếm Phòng Ngự)', damage: 176, range: 12.5, guardBreak: true, cd: 4.2, rageCost: 0, tier: 'normal', type: 'heavy_breaker' },
          O_ult: { name: 'Requiem La Banderole!', damage: 448, aoeRadius: 13.0, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'cinematic_ult' },
        },
      },
      {
        tier: 1,
        id: 'brook_pre_ts_hanauta',
        name: 'Kiếm Nhạc Hanauta · Ba Bước Trảm Yahazu Giri',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.3,
        multipliers: { damage: 1.28, speed: 1.28, armor: 0.16, scale: 1.02 },
        skills: {
          U_neutral: { name: 'Aubade Coup Droit Rapid Volley EX', damage: 260, range: 15.8, hits: 20, cd: 3.2, rageCost: 100, tier: 'ex', guardBreak: true, type: 'gatling_storm_ex' },
          W_U: { name: 'Featherlight Skeleton Water-Run Dash', damage: 186, range: 16.5, knockback: 23, cd: 3.2, rageCost: 0, tier: 'normal', type: 'soru_teleport_strike' },
          S_U: { name: 'Bink’s Sake Encore Spin Slash', damage: 194, aoeRadius: 9.2, knockback: 24, cd: 3.9, rageCost: 0, tier: 'normal', spin: true, type: 'wide_sweep_tornado' },
          I_neutral: { name: 'Gavotte & Nemuriuta Encore Pierce', damage: 316, range: 17.0, knockback: 33, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'dragon_slash' },
          W_I: { name: 'Thriller Bark Moonlight Sky Drop', damage: 324, aoeRadius: 10.4, knockback: 34, guardBreak: true, cd: 5.0, rageCost: 200, tier: 'super', type: 'conqueror_ground_slam' },
          S_I: { name: ' Cane-Sheath Click Delayed Burst', damage: 210, range: 14.0, guardBreak: true, cd: 4.1, rageCost: 0, tier: 'normal', type: 'double_crescent_wave' },
          O_ult: { name: 'Hanauta Sancho: Yahazu Giri (Three-Verse Hum)!', damage: 504, aoeRadius: 14.8, cost: 100, rageCost: 300, tier: 'ultimate', guardBreak: true, type: 'awakened_island_ult' },
        },
      },
    ],
  };
}

function buildFrankyCyborgSpec(): CharacterSpec {
  const entry = FIGHTER_CATALOG.franky_cyborg;
  const portrait = resolveSpecPortrait('franky_cyborg');
  const baseSpeed = Number((12.2 * entry.combatStats.moveSpeed).toFixed(2));
  return {
    id: 'franky_cyborg',
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: 112,
      speed: baseSpeed,
      jump: 15.8,
      weight: 1.38,
    },
    devilFruitWeakness: false,
    forms: [
      {
        tier: 0,
        id: 'franky_cyborg_base',
        name: 'Battle Franky BF-37 · Cyborg Tân Thế Giới',
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: { damage: 1.0, speed: 1.0, armor: 0.16, scale: 1.0 },
        skills: {
          U_neutral: {
            name: 'Strong Right Rocket Chain EX',
            damage: 226,
            range: 14.0,
            hits: 14,
            cd: 3.2,
            rageCost: 100,
            tier: 'ex',
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: 'Franky Flash Rush & Nipple Light',
            damage: 150,
            range: 13.5,
            knockback: 20,
            cd: 3.8,
            rageCost: 0,
            tier: 'normal',
            type: 'dash_punch_blitz',
          },
          S_U: {
            name: 'Weapons Left Missile Sweep',
            damage: 158,
            aoeRadius: 8.0,
            knockback: 22,
            cd: 4.3,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: 'Coup de Vent (Phong Lai Pháo)',
            damage: 280,
            range: 15.5,
            knockback: 30,
            guardBreak: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'cannon_beam_wave',
          },
          W_I: {
            name: 'Franky Fireball & Heavy Iron Hammer',
            damage: 288,
            aoeRadius: 9.4,
            knockback: 32,
            burn: true,
            guardBreak: true,
            cd: 5.2,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: 'Franky Strong Shield Breaker',
            damage: 178,
            range: 11.8,
            guardBreak: true,
            cd: 4.5,
            rageCost: 0,
            tier: 'normal',
            type: 'heavy_breaker',
          },
          O_ult: {
            name: 'Franky Radical Beam: Pháo Laser Hyperion!',
            damage: 452,
            range: 18.0,
            aoeRadius: 12.8,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            burn: true,
            guardBreak: true,
            type: 'cinematic_ult',
          },
        },
      },
      {
        tier: 1,
        id: 'franky_cyborg_awakened',
        name: 'Quá Tải Super Cola · Kurosai & Brachio Tank',
        hotkey: '2',
        hakiCost: 45,
        drainPerSec: 1.3,
        multipliers: { damage: 1.26, speed: 1.12, armor: 0.28, scale: 1.1 },
        skills: {
          U_neutral: {
            name: 'Overdrive Weapons Left Salvo EX',
            damage: 258,
            range: 15.0,
            hits: 18,
            cd: 3.0,
            rageCost: 100,
            tier: 'ex',
            guardBreak: true,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: 'Kurosai FR-U IV Turbo Charge',
            damage: 182,
            range: 15.2,
            knockback: 24,
            cd: 3.5,
            rageCost: 0,
            tier: 'normal',
            guardBreak: true,
            type: 'dash_punch_blitz',
          },
          S_U: {
            name: 'Brachio Tank V Spinning Turret',
            damage: 190,
            aoeRadius: 9.0,
            knockback: 25,
            reflectsProjectiles: true,
            cd: 4.1,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: 'Super Coup de Vent (Đại Phong Pháo)',
            damage: 312,
            range: 16.5,
            knockback: 34,
            guardBreak: true,
            cd: 4.8,
            rageCost: 200,
            tier: 'super',
            type: 'cannon_beam_wave',
          },
          W_I: {
            name: 'Franky Boxing: Cola Meteor Slam',
            damage: 320,
            aoeRadius: 10.6,
            knockback: 35,
            burn: true,
            guardBreak: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: 'Battle Franky Armor Piercer',
            damage: 214,
            aoeRadius: 8.6,
            guardBreak: true,
            cd: 4.4,
            rageCost: 0,
            tier: 'normal',
            type: 'ground_slam_aoe',
          },
          O_ult: {
            name: 'Max Cola Overdrive: Double Radical Beam!',
            damage: 492,
            range: 19.0,
            aoeRadius: 14.2,
            hits: 8,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            burn: true,
            guardBreak: true,
            type: 'awakened_island_ult',
          },
        },
      },
      {
        tier: 2,
        id: 'franky_general_shogun',
        name: 'Đại Tướng Franky · Iron Pirate BF-38 Shogun',
        hotkey: '3',
        iconAsset: ASSETS.formPortraits.franky_general_shogun,
        hakiCost: 75,
        drainPerSec: 1.8,
        multipliers: { scale: 1.48, damage: 1.48, speed: 0.95, armor: 0.44, giantLimbScale: 1.35 },
        skills: {
          U_neutral: {
            name: 'General Left (Hỏa Tiễn Nắm Đấm)',
            damage: 288,
            range: 16.0,
            hits: 16,
            cd: 3.1,
            rageCost: 100,
            tier: 'ex',
            guardBreak: true,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: 'General Shield Tackle',
            damage: 206,
            range: 15.8,
            knockback: 28,
            guardBreak: true,
            cd: 3.6,
            rageCost: 0,
            tier: 'normal',
            type: 'dash_punch_blitz',
          },
          S_U: {
            name: 'Franky General Bomber!',
            damage: 214,
            aoeRadius: 10.5,
            knockback: 28,
            burn: true,
            cd: 4.1,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: 'Franken Shogun Blade Cleave',
            damage: 342,
            range: 16.5,
            knockback: 36,
            guardBreak: true,
            hakiLightning: true,
            cd: 4.8,
            rageCost: 200,
            tier: 'super',
            type: 'double_crescent_wave',
          },
          W_I: {
            name: 'General Weight Meteor Drop',
            damage: 354,
            aoeRadius: 12.2,
            knockback: 40,
            guardBreak: true,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: 'Gaon General Beam!',
            damage: 238,
            range: 18.0,
            knockback: 30,
            burn: true,
            guardBreak: true,
            cd: 4.4,
            rageCost: 0,
            tier: 'normal',
            type: 'cannon_beam_wave',
          },
          O_ult: {
            name: 'General Cannon: Đại Pháo Thiết Giáp BF-38!',
            damage: 515,
            range: 20.0,
            aoeRadius: 15.6,
            hits: 8,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            burn: true,
            guardBreak: true,
            hakiLightning: true,
            type: 'awakened_island_ult',
          },
        },
      },
    ],
  };
}

function buildCatalogCharacterSpec(fid: CharacterId): CharacterSpec {
  if (fid === 'luffy_post_ts') {
    return buildLuffyPostTsSpec();
  }
  if (fid === 'franky_cyborg') {
    return buildFrankyCyborgSpec();
  }
  if (fid === 'smoker_white' || fid === 'rayleigh_dark') {
    return buildSmokerAndRayleighSpec(fid);
  }
  if (
    fid === 'nami_pre_ts' ||
    fid === 'usopp_sogeking' ||
    fid === 'chopper_pre_ts' ||
    fid === 'robin_pre_ts' ||
    fid === 'franky_pre_ts' ||
    fid === 'brook_pre_ts'
  ) {
    return buildPreTsStrawHatsRemainingSpec(fid);
  }
  if (fid === 'zoro_pre_ts' || fid === 'sanji_pre_ts' || fid === 'chopper_monster') {
    return buildPreTsTrioAndChopperSpec(fid);
  }
  if (fid === 'enel_god' || fid === 'magellan_venom' || fid === 'ace_flame') {
    return buildEnelMagellanAceSpec(fid);
  }
  if (
    fid === 'katakuri_mochi' ||
    fid === 'fujitora_gravity' ||
    fid === 'sengoku_buddha' ||
    fid === 'blackbeard_dark'
  ) {
    return buildApexQuartetSpec(fid);
  }
  if (fid === 'lucci_cp0') {
    return buildLucciCp0Spec();
  }
  if (fid === 'loki_elbaf') {
    return buildLokiSpec();
  }
  if (fid === 'whitebeard_quake' || fid === 'marco_phoenix' || fid === 'doflamingo_string') {
    return buildWhitebeardMarcoDoffySpec(fid);
  }
  const entry = FIGHTER_CATALOG[fid];
  const isHeavy = entry.visual.rigArchetype === 'kaido';
  const isSwift = entry.visual.rigArchetype === 'sanji';
  const portrait = resolveSpecPortrait(fid);
  const isDevilFruit =
    fid === 'robin_bloom' ||
    fid === 'brook_soul' ||
    fid === 'boa_empress' ||
    fid === 'law_surgeon' ||
    fid === 'kizaru_light' ||
    fid === 'akainu_magma' ||
    fid === 'aokiji_frost' ||
    fid === 'bigmom_soul';
  const isBigMom = fid === 'bigmom_soul';
  const isRoger = fid === 'roger_king';
  const isFire = fid === 'akainu_magma' || isBigMom;
  const isLightning =
    fid === 'nami_storm' ||
    fid === 'shanks_crimson' ||
    fid === 'garp_fist' ||
    fid === 'roger_king' ||
    isBigMom;

  return {
    id: fid,
    name: entry.commercialName,
    title: entry.epithet,
    bounty: entry.loreBounty,
    posterAsset: portrait,
    baseStats: {
      hp: entry.combatStats.baseHp,
      stamina: isBigMom ? 118 : 105,
      speed: Number((12.2 * entry.combatStats.moveSpeed).toFixed(2)),
      jump: isSwift ? 17.5 : 16.2,
      weight: isBigMom ? 1.48 : isHeavy ? 1.35 : 1.0,
    },
    devilFruitWeakness: isDevilFruit,
    forms: [
      {
        tier: 0,
        id: `${fid}_base`,
        name: isBigMom
          ? 'Charlotte Linlin · Tứ Hoàng Big Mom (Napoleon, Prometheus & Zeus)'
          : `${entry.commercialName} (Chuẩn)`,
        hotkey: '1',
        hakiCost: 0,
        drainPerSec: 0,
        multipliers: {
          damage: isBigMom ? 1.04 : 1.0,
          speed: 1.0,
          armor: isBigMom ? 0.2 : isHeavy ? 0.14 : 0.06,
          scale: isBigMom ? 1.16 : 1.0,
        },
        skills: {
          U_neutral: {
            name: entry.signatureMoves.ex,
            damage: 225,
            range: 13.0,
            hits: 12,
            cd: 3.2,
            rageCost: 100,
            tier: 'ex',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: isLightning,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: `${entry.commercialName}: Flash Rush`,
            damage: 148,
            range: 13.5,
            knockback: 18,
            cd: 3.8,
            rageCost: 0,
            tier: 'normal',
            type: 'soru_teleport_strike',
          },
          S_U: {
            name: `${entry.commercialName}: Rising Guard Counter`,
            damage: 156,
            aoeRadius: 7.5,
            knockback: 20,
            cd: 4.4,
            rageCost: 0,
            tier: 'normal',
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: entry.signatureMoves.super1,
            damage: 278,
            range: 14.5,
            knockback: 28,
            guardBreak: true,
            burn: isFire,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_dash_punch',
          },
          W_I: {
            name: isBigMom
              ? 'Zeus Breeze: Tenjin Thundercloud Storm'
              : entry.signatureMoves.super2,
            damage: 286,
            aoeRadius: 9.2,
            knockback: 30,
            guardBreak: true,
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            cd: 5.2,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: `${entry.commercialName}: Heavy Armor Breaker`,
            damage: 175,
            range: 11.5,
            guardBreak: true,
            cd: 4.6,
            rageCost: 0,
            tier: 'normal',
            type: 'heavy_breaker',
          },
          O_ult: {
            name: isRoger ? 'Kamusari: Haki Bá Vương Đỏ — Xích Diễm Trảm!' : entry.signatureMoves.ultimate,
            damage: isRoger ? 548 : isBigMom ? 475 : 458,
            range: isRoger ? 50 : isBigMom ? 30 : 46,
            aoeRadius: isBigMom ? 10.4 : fid === 'aokiji_frost' || fid === 'garp_fist' ? 20.5 : 17.0,
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            guardBreak: true,
            burn: isFire || isRoger,
            lightning: isLightning,
            hakiLightning: true,
            type: isBigMom ? 'bigmom_napoleon_cleave_ult' : isRoger ? 'roger_kamusari_burn_ult' : 'cinematic_ult',
          },
        },
      },
      {
        tier: 1,
        id: `${fid}_awakened`,
        name: isBigMom
          ? 'Hoàng Hậu Linh Hồn · Song Hợp Prometheus & Zeus'
          : entry.signatureMoves.awakenName,
        hotkey: '2',
        hakiCost: 50,
        drainPerSec: 1.4,
        multipliers: {
          damage: isBigMom ? 1.32 : 1.24,
          speed: 1.15,
          armor: isBigMom ? 0.36 : isHeavy ? 0.28 : 0.18,
          scale: isBigMom ? 1.24 : 1.04,
        },
        skills: {
          U_neutral: {
            name: isBigMom
              ? 'Cognac Napoleon: Ikoku Sovereignty Shockwave EX'
              : `Awakened ${entry.signatureMoves.ex}`,
            damage: 255,
            range: 14.5,
            hits: 18,
            cd: 3.0,
            rageCost: 100,
            tier: 'ex',
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            type: 'gatling_storm_ex',
          },
          W_U: {
            name: isBigMom
              ? 'Cưỡi Lôi Vân Zeus: Emperor Thunder Raid'
              : `${entry.commercialName}: Awakened Soru Blitz`,
            damage: 178,
            range: 15.0,
            knockback: 22,
            cd: 3.5,
            rageCost: 0,
            tier: 'normal',
            lightning: isLightning,
            hakiLightning: true,
            type: 'soru_teleport_strike',
          },
          S_U: {
            name: isBigMom
              ? 'Prometheus & Cognac: Solar Emperor Sweep'
              : `${entry.commercialName}: Awakened Tempest Sweep`,
            damage: 188,
            aoeRadius: 8.8,
            knockback: 24,
            cd: 4.2,
            rageCost: 0,
            tier: 'normal',
            burn: isFire,
            spin: true,
            type: 'instant_wide_sweep',
          },
          I_neutral: {
            name: isBigMom
              ? 'Heavenly Fire: Prometheus Stolen Fire Nova'
              : `Overdrive ${entry.signatureMoves.super1}`,
            damage: 308,
            range: 15.5,
            knockback: 32,
            guardBreak: true,
            burn: isFire,
            hakiLightning: true,
            cd: 4.8,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_dash_punch',
          },
          W_I: {
            name: isBigMom
              ? 'Raitei: Zeus & Big Mom Lôi Hoàng Giáng Thế'
              : `Overdrive ${entry.signatureMoves.super2}`,
            damage: 316,
            aoeRadius: 10.5,
            knockback: 34,
            guardBreak: true,
            burn: isFire,
            lightning: isLightning,
            hakiLightning: true,
            cd: 5.0,
            rageCost: 200,
            tier: 'super',
            type: 'conqueror_ground_slam',
          },
          S_I: {
            name: isBigMom
              ? 'Cognac Napoleon: Haki Bá Vương Chấn Địa'
              : `${awakeningPeak(entry.signatureMoves.awakenName)}: Shatter Impact`,
            damage: 215,
            aoeRadius: 8.5,
            guardBreak: true,
            burn: isFire,
            hakiLightning: true,
            cd: 4.5,
            rageCost: 0,
            tier: 'normal',
            type: 'conqueror_ground_eruption',
          },
          O_ult: {
            name: isBigMom
              ? 'Uy Quốc Bá Hải: Misery Hồng Liên Đại Trảm!'
              : isRoger
                ? 'Kamusari Tối Thượng: Haki Bá Vương Đỏ · Thiêu Cháy Chân Trời!'
                : `${entry.signatureMoves.awakenName}: ${entry.signatureMoves.ultimate}`,
            damage: isBigMom ? 552 : isRoger ? 592 : 512,
            range: isBigMom ? 50 : isRoger ? 52 : 48,
            aoeRadius: isBigMom
              ? 20.5
              : fid === 'aokiji_frost' || fid === 'garp_fist'
                ? 21.5
                : 18.5,
            ...(isBigMom ? {} : { hits: 8 }),
            cost: 100,
            rageCost: 300,
            tier: 'ultimate',
            guardBreak: true,
            burn: isFire || isRoger,
            lightning: isLightning,
            hakiLightning: true,
            type: isBigMom ? 'bigmom_awakened_sovereign_slash_ult' : isRoger ? 'roger_kamusari_burn_ult' : 'awakened_island_ult',
          },
        },
      },
    ],
  };
}

function enrichCharactersData(raw: CharactersData): CharactersData {
  const cloned: CharactersData = JSON.parse(JSON.stringify(raw));

  // Pre-Timeskip Luffy ('luffy') canonically has strictly 3 forms:
  // Base (East Blue / Enies Lobby) -> Gear 2 -> Gear 3 Bone Balloon.
  // Gear 4 (Boundman/Snakeman) & Gear 5 (Nika) belong exclusively to 'luffy_post_ts'.
  const luffyPreTsSpec = cloned.characters.find((c) => c.id === 'luffy');
  if (luffyPreTsSpec) {
    luffyPreTsSpec.name = FIGHTER_CATALOG.luffy.commercialName;
    luffyPreTsSpec.title = FIGHTER_CATALOG.luffy.epithet;
    luffyPreTsSpec.bounty = FIGHTER_CATALOG.luffy.loreBounty;
    luffyPreTsSpec.posterAsset = resolveSpecPortrait('luffy');
    luffyPreTsSpec.forms = luffyPreTsSpec.forms
      .filter(
        (f) =>
          f.id === 'luffy_base' ||
          f.id === 'luffy_gear2' ||
          f.id === 'luffy_gear3' ||
          f.id === 'luffy_pre_ts_gear2' ||
          f.id === 'luffy_pre_ts_gear3'
      )
      .map((f, idx) => {
        const isG2 = f.id === 'luffy_gear2' || f.id === 'luffy_pre_ts_gear2';
        const isG3 = f.id === 'luffy_gear3' || f.id === 'luffy_pre_ts_gear3';
        const resolvedId = isG2 ? 'luffy_pre_ts_gear2' : isG3 ? 'luffy_pre_ts_gear3' : 'luffy_base';
        return {
          ...f,
          id: resolvedId,
          tier: idx,
          hotkey: String(idx + 1),
          name:
            resolvedId === 'luffy_base'
              ? 'Đông Hải / Enies Lobby · Mũ Rơm'
              : resolvedId === 'luffy_pre_ts_gear2'
                ? 'Gear 2 · Huyết Tốc Enies Lobby'
                : 'Gear 3 · Bone Balloon Cốt Khí',
          visual: isG2
            ? {
                skinColor: '#FF8C94',
                vestColor: '#D62828',
                shortsColor: '#1D4ED8',
                sashColor: '#F59E0B',
                hat: true,
                auraVfx: 'white_steam_burst',
                afterimage: true,
                emissive: '#FF4D6D',
              }
            : isG3
              ? {
                  skinColor: '#F2C6A0',
                  vestColor: '#D62828',
                  shortsColor: '#1D4ED8',
                  sashColor: '#F59E0B',
                  hat: true,
                  auraVfx: 'white_steam_burst',
                  emissive: '#000000',
                }
              : {
                  skinColor: '#F2C6A0',
                  vestColor: '#D62828',
                  shortsColor: '#1D4ED8',
                  sashColor: '#F59E0B',
                  hat: true,
                  auraVfx: null,
                  emissive: '#000000',
                },
        };
      });
  }

  const zoroSpec = cloned.characters.find((c) => c.id === 'zoro');
  if (zoroSpec) {
    zoroSpec.posterAsset = resolveSpecPortrait('zoro');
  }
  const sanjiSpec = cloned.characters.find((c) => c.id === 'sanji');
  if (sanjiSpec) {
    sanjiSpec.posterAsset = resolveSpecPortrait('sanji');
    // Canon Sanji Black Leg / Diable Jambe normalization: close-mid blazing kicks, ZERO detached fireballs or sword waves!
    const diableForm = sanjiSpec.forms.find((f) => f.id === 'sanji_diable');
    if (diableForm) {
      if (diableForm.skills.U_neutral) {
        diableForm.skills.U_neutral.type = 'flurry_fire_kicks';
        diableForm.skills.U_neutral.range = 10.5;
        diableForm.skills.U_neutral.hits = 14;
        diableForm.skills.U_neutral.burn = true;
      }
      if (diableForm.skills.S_U) {
        diableForm.skills.S_U.type = 'grill_shot_kick';
        diableForm.skills.S_U.range = 10.5;
        diableForm.skills.S_U.burn = true;
        diableForm.skills.S_U.guardBreak = true;
      }
    }
  }

  // Reorder & calibrate Kaido's 4 forms:
  // [1] kaido_base -> [2] kaido_dragon -> [3] kaido_hybrid (STRONGER than Dragon!) -> [4] kaido_flamedragon
  const kaidoSpec = cloned.characters.find((c) => c.id === 'kaido');
  if (kaidoSpec) {
    const rawBase = kaidoSpec.forms.find((f) => f.id === 'kaido_base');
    const rawHybrid = kaidoSpec.forms.find((f) => f.id === 'kaido_hybrid');
    const rawFlame = kaidoSpec.forms.find((f) => f.id === 'kaido_flamedragon');
    const existingDragon = kaidoSpec.forms.find((f) => f.id === 'kaido_dragon');

    const azureDragonForm = existingDragon ?? {
      tier: 1,
      id: 'kaido_dragon',
      name: 'Uo Uo no Mi — Thanh Long Khổng Lồ',
      hotkey: '2',
      hakiCost: 35,
      drainPerSec: 1.4,
      multipliers: {
        damage: 1.24,
        speed: 1.12,
        armor: 0.28,
        scale: 1.08,
      },
      skills: {
        U_neutral: {
          name: 'Bolo Breath Thermal Beam EX',
          damage: 256,
          range: 20.0,
          burn: true,
          guardBreak: true,
          cd: 3.4,
          rageCost: 100,
          tier: 'ex' as const,
          type: 'bolo_breath_beam',
        },
        W_U: {
          name: 'Azure Dragon Sky Swoop',
          damage: 186,
          range: 16.5,
          knockback: 25,
          cd: 4.0,
          rageCost: 0,
          tier: 'normal' as const,
          type: 'dragon_swoop_dash',
        },
        S_U: {
          name: 'Homuragumo Coiling Barrier',
          damage: 182,
          aoeRadius: 9.0,
          knockback: 24,
          burn: true,
          cd: 4.5,
          rageCost: 0,
          tier: 'normal' as const,
          spin: true,
          type: 'instant_wide_sweep',
        },
        I_neutral: {
          name: 'Kaifu Wind Scythe Storm',
          damage: 298,
          range: 18.5,
          hits: 10,
          guardBreak: true,
          hakiLightning: true,
          cd: 5.0,
          rageCost: 200,
          tier: 'super' as const,
          type: 'double_crescent_wave',
        },
        W_I: {
          name: 'Tatsumaki Demolition Twister',
          damage: 306,
          aoeRadius: 11.0,
          knockback: 34,
          guardBreak: true,
          hakiLightning: true,
          cd: 5.2,
          rageCost: 200,
          tier: 'super' as const,
          type: 'conqueror_ground_slam',
        },
        S_I: FORM_SI_SKILLS.kaido_dragon,
        O_ult: {
          name: 'Bolo Breath',
          damage: 495,
          range: 56,
          aoeRadius: 16.5,
          burn: true,
          guardBreak: true,
          hakiLightning: true,
          cost: 100,
          rageCost: 300,
          tier: 'ultimate' as const,
          type: 'bolo_breath_beam',
        },
      },
    };

    azureDragonForm.name = 'Uo Uo no Mi — Thanh Long Khổng Lồ';
    azureDragonForm.hakiCost = 35;
    azureDragonForm.drainPerSec = 1.4;
    azureDragonForm.multipliers = {
      damage: 1.24,
      speed: 1.12,
      armor: 0.28,
      scale: azureDragonForm.multipliers?.scale ?? 1.08,
    };

    if (rawBase) {
      rawBase.name = 'Kaido — Sinh Vật Mạnh Nhất';
      rawBase.hakiCost = 0;
    }

    if (rawHybrid) {
      rawHybrid.name = 'Uo Uo no Mi — Dạng Lai Nhân Thú Bá Vương';
      rawHybrid.hakiCost = 65;
      rawHybrid.drainPerSec = 1.7;
      rawHybrid.multipliers = {
        damage: 1.40,
        speed: 1.25,
        armor: 0.36,
        scale: rawHybrid.multipliers?.scale ?? 1.42,
      };
      // Ensure Hybrid skill base damages also exceed Full Dragon form!
      rawHybrid.skills.U_neutral.damage = Math.max(rawHybrid.skills.U_neutral.damage, 286);
      rawHybrid.skills.U_neutral.hakiLightning = true;
      rawHybrid.skills.U_neutral.guardBreak = true;
      rawHybrid.skills.W_U.damage = Math.max(rawHybrid.skills.W_U.damage, 212);
      rawHybrid.skills.S_U.damage = Math.max(rawHybrid.skills.S_U.damage, 204);
      rawHybrid.skills.I_neutral.damage = Math.max(rawHybrid.skills.I_neutral.damage, 336);
      rawHybrid.skills.I_neutral.hakiLightning = true;
      rawHybrid.skills.W_I.damage = Math.max(rawHybrid.skills.W_I.damage, 346);
      rawHybrid.skills.W_I.hakiLightning = true;
      rawHybrid.skills.S_I = FORM_SI_SKILLS.kaido_hybrid;
      rawHybrid.skills.O_ult.damage = Math.max(rawHybrid.skills.O_ult.damage, 518);
      rawHybrid.skills.O_ult.hakiLightning = true;
    }

    if (rawFlame) {
      rawFlame.name = 'Kaen Daiko — Hỏa Long Đại Cự';
      rawFlame.hakiCost = 95;
      rawFlame.drainPerSec = 2.0;
      rawFlame.multipliers = {
        damage: 1.56,
        speed: 1.28,
        armor: 0.44,
        scale: rawFlame.multipliers?.scale ?? 1.75,
      };
      rawFlame.skills.U_neutral.damage = Math.max(rawFlame.skills.U_neutral.damage, 308);
      rawFlame.skills.I_neutral.damage = Math.max(rawFlame.skills.I_neutral.damage, 366);
      rawFlame.skills.W_I.damage = Math.max(rawFlame.skills.W_I.damage, 378);
      rawFlame.skills.S_I = FORM_SI_SKILLS.kaido_flamedragon;
      rawFlame.skills.O_ult.name = 'Kaen Daiko — Bolo Breath Đại Uy Long';
      rawFlame.skills.O_ult.damage = Math.max(rawFlame.skills.O_ult.damage, 620);
      rawFlame.skills.O_ult.range = 74;
      rawFlame.skills.O_ult.aoeRadius = 25.0;
      rawFlame.skills.O_ult.knockback = 36;
      rawFlame.skills.O_ult.burn = true;
      rawFlame.skills.O_ult.guardBreak = true;
      rawFlame.skills.O_ult.hakiLightning = true;
    }

    const orderedForms = [rawBase, azureDragonForm, rawHybrid, rawFlame].filter(
      (f): f is NonNullable<typeof f> => Boolean(f)
    );
    kaidoSpec.forms = orderedForms.map((f, idx) => ({
      ...f,
      tier: idx,
      hotkey: String(idx + 1),
    }));
  }

  // Append all additional Grand Sea Clash fighters from FIGHTER_CATALOG!
  for (const fid of ALL_FIGHTER_IDS) {
    if (!cloned.characters.some((c) => c.id === fid)) {
      cloned.characters.push(buildCatalogCharacterSpec(fid));
    }
  }

  for (const char of cloned.characters) {
    const usesRage = usesRageForSkills(char.id);
    for (let formIdx = 0; formIdx < char.forms.length; formIdx++) {
      const form = char.forms[formIdx];
      if (!form.skills.S_I) {
        form.skills.S_I = FORM_SI_SKILLS[form.id] ?? {
          name: `${form.name} Breaker`,
          damage: 145,
          cd: 4.8,
          rageCost: 0,
          tier: 'normal',
          guardBreak: true,
          type: 'heavy_breaker',
        };
      }
      (Object.keys(form.skills) as SkillSlot[]).forEach((slot) => {
        assignTierAndRageCost(char.id, form.id, slot, form.skills[slot]);
      });
      calibrateUltimateReachAndScale(char.id, form.id, formIdx, form.skills.O_ult);
      if (form.id === 'luffy_gear4') {
        form.subModeSkills = {
          boundman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.boundman)),
          snakeman: JSON.parse(JSON.stringify(GEAR4_SUBMODE_SKILLS.snakeman)),
        };
      }
      const ult = ultimateSpec(char.id, formIdx);
      form.skills.O_ult.cd = ult.cooldownSec;
      if (ult.rageCost !== undefined) form.skills.O_ult.rageCost = ult.rageCost;
      if (form.subModeSkills) {
        for (const mode of ['boundman', 'snakeman'] as const) {
          const skill = form.subModeSkills[mode]?.O_ult;
          if (!skill) continue;
          const variant = ultimateSpec(char.id, formIdx, mode === 'snakeman');
          skill.cd = variant.cooldownSec;
          if (variant.rageCost !== undefined) skill.rageCost = variant.rageCost;
        }
      }
      const progress=formIdx/Math.max(1,char.forms.length-1);
      // Some directional skills are shared templates. Never rebalance them in place.
      const balance=(skills:typeof form.skills,snake=false)=>{
        const spec=ultimateSpec(char.id,formIdx,snake);
        for(const slot of Object.keys(skills) as SkillSlot[]){
          const sk=skills[slot];
          skills[slot]={...sk,damage:skillDamage(char.id,progress,slot,sk.damage,spec)};
        }
      };
      balance(form.skills);
      if(form.subModeSkills?.boundman)balance(form.subModeSkills.boundman);
      if(form.subModeSkills?.snakeman)balance(form.subModeSkills.snakeman,true);
      form.conditionalSkills = getConditionalSkillsForFighter(char.id);
      if (!usesRage) {
        for (const skill of Object.values(form.skills)) skill.rageCost = 0;
        for (const variant of Object.values(form.subModeSkills ?? {})) {
          for (const skill of Object.values(variant)) skill.rageCost = 0;
        }
        form.conditionalSkills.Y_awakened.rageCost = 0;
      }
    }
  }

  if (isOriginalHeroEdition()) {
    cloned.gameTitle = 'ASTRAL SEA CLASH';
    for (const char of cloned.characters) {
      const orig = ORIG_HERO_META[char.id];
      if (orig) {
        char.name = orig.nameVi;
        char.title = orig.epithetVi;
        char.posterAsset = resolveOriginalCharacterPortrait(char.id);
      }
      for (const form of char.forms) {
        form.name = sanitizeOriginalIpText(form.name, 'vi');
      }
    }
  }

  return cloned;
}

function calibrateUltimateReachAndScale(
  charId: string,
  formId: string,
  formIdx: number,
  ult: SkillSpec
): void {
  ult.guardBreak = true;
  if (formId === 'luffy_gear5') {
    ult.damage = Math.max(ult.damage, 595);
    ult.range = Math.max(ult.range ?? 0, 34);
    ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 23.5);
    ult.burn = true;
    ult.hakiLightning = true;
    ult.type = 'gear5_bajrang_sky_ult';
    return;
  }
  switch (charId) {
    case 'whitebeard_quake':
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 20.5 : 22.0);
      ult.range = Math.max(ult.range ?? 0, 48);
      break;
    case 'blackbeard_dark':
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 19.5 : 22.0);
      ult.range = Math.max(ult.range ?? 0, 48);
      break;
    case 'sengoku_buddha':
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 19.0 : 21.5);
      ult.range = Math.max(ult.range ?? 0, 48);
      break;
    case 'fujitora_gravity':
      if (formIdx === 0) {
        ult.range = Math.max(ult.range ?? 0, 50);
        ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.0);
      } else {
        ult.range = Math.max(ult.range ?? 0, 54);
        ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 21.0);
      }
      break;
    case 'enel_god':
      ult.range = Math.max(ult.range ?? 0, formIdx === 0 ? 50 : 54);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 18.5 : 21.5);
      break;
    case 'ace_flame':
      ult.range = Math.max(ult.range ?? 0, formIdx >= 2 ? 54 : 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx >= 2 ? 21.5 : 18.0);
      ult.burn = true;
      break;
    case 'zoro':
      ult.range = Math.max(ult.range ?? 0, formIdx === 0 ? 48 : 52);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 16.5 : 18.5);
      break;
    case 'zoro_pre_ts':
      ult.range = Math.max(ult.range ?? 0, formIdx === 0 ? 46 : 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 0 ? 15.5 : 17.5);
      break;
    case 'rayleigh_dark':
      ult.range = Math.max(ult.range ?? 0, 52);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.5);
      break;
    case 'loki_elbaf':
      ult.range = Math.max(ult.range ?? 0, formIdx >= 2 ? 56 : 52);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx >= 2 ? 22.0 : 19.5);
      break;
    case 'kaido':
      if (formIdx === 1 || formIdx === 3) {
        ult.range = Math.max(ult.range ?? 0, formIdx === 3 ? 56 : 54);
        ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 3 ? 22.0 : 19.5);
      } else {
        ult.range = Math.max(ult.range ?? 0, 38);
        ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, formIdx === 2 ? 19.5 : 18.5);
      }
      break;
    case 'franky_cyborg':
      ult.range = Math.max(ult.range ?? 0, 54);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 17.5);
      break;
    case 'franky_pre_ts':
      ult.range = Math.max(ult.range ?? 0, 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 17.0);
      break;
    case 'usopp_sogeking':
      ult.range = Math.max(ult.range ?? 0, 52);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 16.5);
      break;
    case 'magellan_venom':
      ult.range = Math.max(ult.range ?? 0, 48);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.0);
      break;
    case 'smoker_white':
      ult.range = Math.max(ult.range ?? 0, 48);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 17.5);
      break;
    case 'doflamingo_string':
      ult.range = Math.max(ult.range ?? 0, 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.5);
      break;
    case 'marco_phoenix':
      ult.range = Math.max(ult.range ?? 0, 48);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.0);
      break;
    case 'nami_pre_ts':
      ult.range = Math.max(ult.range ?? 0, 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 18.0);
      break;
    case 'brook_pre_ts':
      ult.range = Math.max(ult.range ?? 0, 50);
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 17.0);
      break;
    default:
      ult.aoeRadius = Math.max(ult.aoeRadius ?? 0, 16.0);
      break;
  }
}

function enrichCombosData(raw: CombosData): CombosData {
  const cloned: CombosData = JSON.parse(JSON.stringify(raw));
  const extraCombos = [
    {
      sequence: 'J -> J -> J -> J',
      name: '4-Hit Anime Rush Finisher',
      effect: 'Extended 4-strike anime combo ending in explosive knockback (+6 Rage per hit).',
    },
    {
      sequence: 'U (1 Rage Bar = 100)',
      name: 'EX Burst Skill (Gatling Storm EX)',
      effect: 'Spends 1 Rage Bar: 40-hit elastic fist storm / EX rapid barrage.',
    },
    {
      sequence: 'I / W + I (2 Rage Bars = 200)',
      name: 'Super Art',
      effect: 'Spends 2 Rage Bars: Unblockable twin-twist hammer / heavy super strike.',
    },
    {
      sequence: 'R',
      name: 'Cinematic Ultimate',
      effect: 'Aim your ultimate. Rage cost, recovery and passive requirements depend on the form.',
    },
    {
      sequence: 'Y (HP ≤ 35% · THỨC TỈNH)',
      name: 'Awakened Crisis Super',
      effect: 'Unlocked at ≤35% HP (+15% DMG, 1.5x Rage gain) — blazing Crisis Super!',
    },
    {
      sequence: 'P (HP ≤ 15% · ĐƯỜNG CÙNG)',
      name: 'Desperation Art (0 Rage · 1x/Match)',
      effect: 'Unlocked once per match at ≤15% HP — costs 0 Rage, massive comeback vortex!',
    },
    {
      sequence: 'F (Combo ≥ 20 Hits)',
      name: '20-Hit Combo Execution Finisher',
      effect: 'Unlocked during any 20+ Hit combo (e.g. Gatling EX) for an instant execution slam!',
    },
  ];
  for (const entry of extraCombos) {
    if (!cloned.comboTree.some((c) => c.sequence === entry.sequence)) {
      cloned.comboTree.push(entry);
    }
  }
  return cloned;
}

let cachedCharacters: CharactersData = enrichCharactersData(
  charactersJson as unknown as CharactersData
);
let cachedCombos: CombosData = enrichCombosData(
  combosJson as unknown as CombosData
);

export function getCharactersData(): CharactersData {
  return cachedCharacters;
}

export function getCombosData(): CombosData {
  return cachedCombos;
}

export function getCharacterSpec(id: CharacterId): CharacterSpec {
  const found = cachedCharacters.characters.find((c) => c.id === id);
  if (!found) {
    return cachedCharacters.characters[0];
  }
  return found;
}

export async function preloadRuntimeSpecs(): Promise<{
  characters: CharactersData;
  combos: CombosData;
}> {
  try {
    const [charRes, comboRes] = await Promise.all([
      fetch(ASSETS.specs.characters),
      fetch(ASSETS.specs.combos),
    ]);
    if (charRes.ok) {
      const json = (await charRes.json()) as CharactersData;
      cachedCharacters = enrichCharactersData(json);
    }
    if (comboRes.ok) {
      const json = (await comboRes.json()) as CombosData;
      cachedCombos = enrichCombosData(json);
    }
  } catch {
    // Bundled enriched JSON fallback already initialized
  }
  return { characters: cachedCharacters, combos: cachedCombos };
}
