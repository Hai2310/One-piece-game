/**
 * Shared Commercial Catalog, 42-Fighter Combat Stats, Crit Passives, Luxury 3D Outfits & 18-Rune Board System
 * Used identically by both Backend (`server.ts` authoritative validation) and Client (`3D Live Lobby` & `GameEngine`).
 */

import type { BountyRankTier } from './combatConstants.ts';
import { CANON_EXTRA_SKINS } from './canonExtraSkins';
import {
  isOriginalHeroEdition,
  ORIG_HERO_META,
  resolveOriginalOutfitPortrait,
  sanitizeOriginalIpText,
  toOriginalOutfitGlbPath,
} from './originalHeroEdition.ts';

export type FighterId =
  | 'nami_storm'
  | 'usopp_snipe'
  | 'franky_cyborg'
  | 'robin_bloom'
  | 'brook_soul'
  | 'nami_pre_ts'
  | 'chopper_pre_ts'
  | 'usopp_sogeking'
  | 'brook_pre_ts'
  | 'franky_pre_ts'
  | 'robin_pre_ts'
  | 'chopper_monster'
  | 'sanji_pre_ts'
  | 'zoro_pre_ts'
  | 'sanji'
  | 'boa_empress'
  | 'jinbe_tide'
  | 'luffy'
  | 'zoro'
  | 'smoker_white'
  | 'law_surgeon'
  | 'marco_phoenix'
  | 'doflamingo_string'
  | 'enel_god'
  | 'magellan_venom'
  | 'ace_flame'
  | 'kizaru_light'
  | 'akainu_magma'
  | 'aokiji_frost'
  | 'katakuri_mochi'
  | 'fujitora_gravity'
  | 'kaido'
  | 'bigmom_soul'
  | 'luffy_post_ts'
  | 'lucci_cp0'
  | 'loki_elbaf'
  | 'sengoku_buddha'
  | 'shanks_crimson'
  | 'garp_fist'
  | 'whitebeard_quake'
  | 'blackbeard_dark'
  | 'rayleigh_dark'
  | 'roger_king';

export const ALL_FIGHTER_IDS: readonly FighterId[] = [
  'luffy',
  'luffy_post_ts',
  'zoro',
  'zoro_pre_ts',
  'sanji',
  'sanji_pre_ts',
  'nami_pre_ts',
  'usopp_sogeking',
  'chopper_pre_ts',
  'robin_pre_ts',
  'franky_pre_ts',
  'brook_pre_ts',
  'chopper_monster',
  'nami_storm',
  'usopp_snipe',
  'franky_cyborg',
  'robin_bloom',
  'brook_soul',
  'jinbe_tide',
  'boa_empress',
  'smoker_white',
  'law_surgeon',
  'ace_flame',
  'enel_god',
  'magellan_venom',
  'marco_phoenix',
  'doflamingo_string',
  'kizaru_light',
  'akainu_magma',
  'aokiji_frost',
  'katakuri_mochi',
  'fujitora_gravity',
  'kaido',
  'bigmom_soul',
  'lucci_cp0',
  'loki_elbaf',
  'sengoku_buddha',
  'shanks_crimson',
  'garp_fist',
  'whitebeard_quake',
  'blackbeard_dark',
  'rayleigh_dark',
  'roger_king',
] as const;

export type ExcitementTier = 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS' | 'SSS+';

export const EXCITEMENT_TIER_ORDER: readonly ExcitementTier[] = [
  'C',
  'B',
  'A',
  'S',
  'SS',
  'SSS',
  'SSS+',
] as const;

export type BaseRigArchetype = 'luffy' | 'zoro' | 'sanji' | 'kaido';

export type PropWeaponStyle =
  | 'none'
  | 'straw_hat'
  | 'triple_katana'
  | 'kanabo'
  | 'clima_tact'
  | 'slingshot_kabuto'
  | 'cyborg_arms'
  | 'demonio_wings'
  | 'cane_sword_ice'
  | 'empress_cape'
  | 'karate_tide'
  | 'nodachi_room'
  | 'light_sword_admiral'
  | 'magma_fist_admiral'
  | 'ice_sabre_admiral'
  | 'napoleon_homies'
  | 'ragnir_thunder_hammer'
  | 'gryphon_red_saber'
  | 'galaxy_iron_fist'
  | 'ace_supreme_cutlass'
  | 'bisento_quake'
  | 'phoenix_wings'
  | 'feather_strings';

export type CritPassiveEffectId =
  | 'RAGE_SURGE'
  | 'ARMOR_SHRED'
  | 'BLUE_BURN'
  | 'CONQUEROR_STAGGER'
  | 'QUAKE_SHOCKWAVE'
  | 'PHOENIX_HEAL'
  | 'STRING_BLEED_PULL'
  | 'ROOM_PIERCE'
  | 'FUTURE_LOCK'
  | 'LIGHTNING_CHAIN'
  | 'FROST_SLOW'
  | 'SOUL_DRAIN';

export interface FighterCombatStats {
  baseHp: number;
  attackPower: number;
  defensePct: number;
  moveSpeed: number;
  /** Critical hit chance in percent (e.g. 22 = 22%) */
  critRatePct: number;
  /** Critical hit damage multiplier (e.g. 1.75 = 175% damage) */
  critDamageMult: number;
  /** Rage gain multiplier (e.g. 1.15 = +15% faster Rage build) */
  rageGainMult: number;
  /** Cooldown reduction percent (e.g. 8 = 8% faster skill cooldown) */
  cooldownHastePct: number;
  critPassive: {
    effectId: CritPassiveEffectId;
    name: string;
    description: string;
  };
}

export interface FighterVisualBlueprint {
  rigArchetype: BaseRigArchetype;
  propStyle: PropWeaponStyle;
  bodyScale: number;
  skinHex: number;
  outfitPrimaryHex: number;
  outfitSecondaryHex: number;
  accentHex: number;
  hairHex: number;
  auraOuterHex: number;
  auraCoreHex: number;
  hakiLightningHex: number;
}

export interface FighterCatalogEntry {
  id: FighterId;
  /** Anime character display name */
  commercialName: string;
  /** Anime epithet / title */
  epithet: string;
  tier: ExcitementTier;
  archetypeLabel: string;
  loreBounty: number;
  isFreeStarter: boolean;
  goldPrice: number;
  diamondPrice: number;
  accentColor: string;
  combatStats: FighterCombatStats;
  visual: FighterVisualBlueprint;
  signatureMoves: {
    ex: string;
    super1: string;
    super2: string;
    ultimate: string;
    awakenName: string;
  };
}

export const FIGHTER_CATALOG: Record<FighterId, FighterCatalogEntry> = {
  // ==================== TIER C (Tactical Tricksters) ====================
  nami_storm: {
    id: 'nami_storm',
    commercialName: 'Nami',
    epithet: 'Miêu Tặc · Hoa Tiêu Bão Tố',
    tier: 'A',
    archetypeLabel: 'Pháp Sư Thời Tiết · Giật Sét Diện Rộng',
    loreBounty: 366_000_000,
    isFreeStarter: false,
    goldPrice: 3_200,
    diamondPrice: 140,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 980,
      attackPower: 108,
      defensePct: 12,
      moveSpeed: 1.14,
      critRatePct: 24,
      critDamageMult: 1.72,
      rageGainMult: 1.15,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Tia Sét Zeus Liên Hoàn',
        description: 'Đòn chí mạng giật thêm sét Zeus gây +22 sát thương chuẩn và làm khựng địch.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'clima_tact',
      bodyScale: 0.94,
      skinHex: 0xf1c2a0,
      outfitPrimaryHex: 0x0ea5e9,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0xfacc15,
      hairHex: 0xf97316,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x38bdf8,
    },
    signatureMoves: {
      ex: 'Thunderbolt Tempo EX',
      super1: 'Mirage Tempo Counter',
      super2: 'Zeus Breeze Homing Storm',
      ultimate: 'Zeus Raitei: Sky Cataclysm',
      awakenName: 'Thức Tỉnh Thần Mây Zeus',
    },
  },
  usopp_snipe: {
    id: 'usopp_snipe',
    commercialName: 'Usopp',
    epithet: 'Thánh Usopp · Vua Bắn Tỉa',
    tier: 'S',
    archetypeLabel: 'Xạ Thủ Chí Mạng Cao · Bẫy Cây Pop Green',
    loreBounty: 500_000_000,
    isFreeStarter: false,
    goldPrice: 3_800,
    diamondPrice: 160,
    accentColor: '#84cc16',
    combatStats: {
      baseHp: 990,
      attackPower: 106,
      defensePct: 13,
      moveSpeed: 1.12,
      critRatePct: 30,
      critDamageMult: 1.82,
      rageGainMult: 1.12,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'ARMOR_SHRED',
        name: 'Xuyên Tâm Thần Nhãn',
        description: 'Đòn chí mạng bắn trúng điểm yếu, xuyên giáp +25% và đẩy lùi đối thủ.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'slingshot_kabuto',
      bodyScale: 0.98,
      skinHex: 0xd89d72,
      outfitPrimaryHex: 0xd97706,
      outfitSecondaryHex: 0x3f6212,
      accentHex: 0xfacc15,
      hairHex: 0x171717,
      auraOuterHex: 0x65a30d,
      auraCoreHex: 0xfde047,
      hakiLightningHex: 0x84cc16,
    },
    signatureMoves: {
      ex: 'Pop Green: Devil Vine Trap EX',
      super1: 'Firebird Star Piercer',
      super2: 'Skull Exploding Grass Barrage',
      ultimate: 'God Sniper: Impact Wolf Nova',
      awakenName: 'Haki Quan Sát Thần Nhãn',
    },
  },

  // ==================== TIER B (Grand Line Veterans) ====================
  franky_cyborg: {
    id: 'franky_cyborg',
    commercialName: 'Franky',
    epithet: 'Người Máy Cyborg · Đại Tướng Thiết Giáp',
    tier: 'S',
    archetypeLabel: 'Đấu Sĩ Giáp Cứng · Pháo Laser Radical',
    loreBounty: 394_000_000,
    isFreeStarter: false,
    goldPrice: 7_800,
    diamondPrice: 290,
    accentColor: '#06b6d4',
    combatStats: {
      baseHp: 1180,
      attackPower: 114,
      defensePct: 24,
      moveSpeed: 0.96,
      critRatePct: 17,
      critDamageMult: 1.78,
      rageGainMult: 1.05,
      cooldownHastePct: 8,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Quá Tải Cola Bùng Nổ',
        description: 'Đòn chí mạng kích nổ khí nén Coup de Vent phá mạnh thể lực phòng thủ địch.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'cyborg_arms',
      bodyScale: 0.92,
      skinHex: 0xe2a47b,
      outfitPrimaryHex: 0xdc2626,
      outfitSecondaryHex: 0x0284c7,
      accentHex: 0xfacc15,
      hairHex: 0x38bdf8,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x22d3ee,
    },
    signatureMoves: {
      ex: 'Strong Right Rocket Chain EX',
      super1: 'Coup de Vent Shock Cannon',
      super2: 'Weapons Left Missile Salvo',
      ultimate: 'Franky Radical Beam: Hyperion',
      awakenName: 'Chế Độ Đại Tướng Giáp Sắt',
    },
  },
  robin_bloom: {
    id: 'robin_bloom',
    commercialName: 'Nico Robin',
    epithet: 'Đứa Con Của Quỷ · Demonio Fleur',
    tier: 'S',
    archetypeLabel: 'Khống Chế Vùng Rộng · Bẻ Khóa Ác Quỷ',
    loreBounty: 930_000_000,
    isFreeStarter: false,
    goldPrice: 9_500,
    diamondPrice: 350,
    accentColor: '#c084fc',
    combatStats: {
      baseHp: 1030,
      attackPower: 112,
      defensePct: 16,
      moveSpeed: 1.08,
      critRatePct: 23,
      critDamageMult: 1.76,
      rageGainMult: 1.14,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'STRING_BLEED_PULL',
        name: 'Khóa Khớp Hoa Quỷ',
        description: 'Đòn chí mạng triệu hồi cánh tay khóa chặt địch và rút thêm sinh lực.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'demonio_wings',
      bodyScale: 0.96,
      skinHex: 0xf2cab1,
      outfitPrimaryHex: 0x581c87,
      outfitSecondaryHex: 0x1e1b4b,
      accentHex: 0xec4899,
      hairHex: 0x0f172a,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf5d0fe,
      hakiLightningHex: 0xc084fc,
    },
    signatureMoves: {
      ex: 'Mil Fleur: Spank Wave EX',
      super1: 'Gigantesco Mano: Twin Stomp',
      super2: 'Clutch Blossom Lock',
      ultimate: 'Demonio Fleur: Grand Jacuzzi Clutch',
      awakenName: 'Hóa Thân Ác Quỷ Demonio',
    },
  },
  brook_soul: {
    id: 'brook_soul',
    commercialName: 'Brook',
    epithet: 'Linh Hồn Vương · Kiếm Sĩ Băng Hồn',
    tier: 'S',
    archetypeLabel: 'Kiếm Khách Tốc Độ Cực Nhanh · Băng Âm Giới',
    loreBounty: 383_000_000,
    isFreeStarter: false,
    goldPrice: 8_600,
    diamondPrice: 320,
    accentColor: '#67e8f9',
    combatStats: {
      baseHp: 1010,
      attackPower: 110,
      defensePct: 14,
      moveSpeed: 1.24,
      critRatePct: 27,
      critDamageMult: 1.74,
      rageGainMult: 1.16,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'FROST_SLOW',
        name: 'Hàn Khí Âm Giới',
        description: 'Đòn chí mạng đóng băng nhẹ bước chân địch và tăng tốc độ di chuyển bản thân.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'cane_sword_ice',
      bodyScale: 1.05,
      skinHex: 0xf1f5f9,
      outfitPrimaryHex: 0x111827,
      outfitSecondaryHex: 0x312e81,
      accentHex: 0xf59e0b,
      hairHex: 0x090b10,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xe0f2fe,
      hakiLightningHex: 0x67e8f9,
    },
    signatureMoves: {
      ex: 'Aubade Coup Droit Ice Thrust EX',
      super1: 'Soul Parade: Freeze Counter',
      super2: 'Swallow Banderole Blitz',
      ultimate: 'Three-Verse Humming: Arrow Notch Slash',
      awakenName: 'Linh Hồn Âm Giới Băng Giá',
    },
  },
  nami_pre_ts: {
    id: 'nami_pre_ts',
    commercialName: 'Nami (Trước Time-Skip · Hoa Tiêu Clima-Tact)',
    epithet: 'Miêu Tặc Đông Hải · Mirage, Cyclone & Thunderbolt Tempo',
    tier: 'B',
    archetypeLabel: 'Ảo Ảnh Khí Tượng Clima-Tact · Mây Đen Sấm Sét Enies Lobby',
    loreBounty: 16_000_000,
    isFreeStarter: false,
    goldPrice: 12_500,
    diamondPrice: 460,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 1005,
      attackPower: 111,
      defensePct: 14,
      moveSpeed: 1.16,
      critRatePct: 25,
      critDamageMult: 1.75,
      rageGainMult: 1.16,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Bong Bóng Sét Perfect Clima-Tact',
        description: 'Đòn chí mạng kích nổ Điện Quang Bong Bóng gây thêm +22 sát thương chuẩn và làm tê liệt địch.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'clima_tact',
      bodyScale: 0.94,
      skinHex: 0xf1c2a0,
      outfitPrimaryHex: 0x2563eb,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      hairHex: 0xf97316,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x60a5fa,
    },
    signatureMoves: {
      ex: 'Thunder Charge: Swing Arm EX',
      super1: 'Mirage Tempo: Fata Morgana',
      super2: 'Cyclone & Thunderbolt Tempo',
      ultimate: 'Dark Cloud Tempo: Thunder Lance Tempo!',
      awakenName: 'Clima-Tact -> Perfect Clima-Tact Thunderbolt',
    },
  },
  chopper_pre_ts: {
    id: 'chopper_pre_ts',
    commercialName: 'Tony Tony Chopper (Trước Time-Skip · Rumble Ball)',
    epithet: 'Bác Sĩ Đảo Drum · Rumble Ball 7 Biến Hình & Monster Point Enies Lobby',
    tier: 'B',
    archetypeLabel: 'Phân Tích Điểm Yếu Scope · Arm Point & Quái Thú Enies Lobby',
    loreBounty: 50,
    isFreeStarter: false,
    goldPrice: 13_500,
    diamondPrice: 490,
    accentColor: '#f472b6',
    combatStats: {
      baseHp: 1095,
      attackPower: 113,
      defensePct: 19,
      moveSpeed: 1.11,
      critRatePct: 23,
      critDamageMult: 1.76,
      rageGainMult: 1.15,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'ARMOR_SHRED',
        name: 'Brain Point: Scope Điểm Yếu',
        description: 'Đòn chí mạng nhìn thấu kẽ hở phòng ngự, xuyên 25% giáp và dồn sát thương móng guốc Kokutei.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'karate_tide',
      bodyScale: 0.76,
      skinHex: 0xc08457,
      outfitPrimaryHex: 0xf43f5e,
      outfitSecondaryHex: 0x78350f,
      accentHex: 0xfbcfe8,
      hairHex: 0x713f12,
      auraOuterHex: 0xf472b6,
      auraCoreHex: 0xfce7f3,
      hakiLightningHex: 0xfb7185,
    },
    signatureMoves: {
      ex: 'Heavy Gong & Jumping Point EX',
      super1: 'Brain Point Scope -> Kokutei Cross',
      super2: 'Kokutei Roseo Metel (Mưa Hoa Anh Đào)',
      ultimate: 'Enies Lobby Berserk Monster Point!',
      awakenName: 'Brain/Heavy -> Arm Point -> Berserk Monster Point',
    },
  },

  // ==================== TIER A (Commander Vanguard & Pre-TS Legends) ====================
  usopp_sogeking: {
    id: 'usopp_sogeking',
    commercialName: 'Usopp / Sogeking (Trước Time-Skip · Vua Bắn Tỉa)',
    epithet: 'Vua Bắn Tỉa Từ Đảo Xạ Thủ · Impact Dial & Hỏa Điểu Tinh Kabuto',
    tier: 'A',
    archetypeLabel: 'Xạ Thủ Giàn Ná Kabuto · Phản Chấn Impact Dial & Đạn Lửa',
    loreBounty: 30_000_000,
    isFreeStarter: false,
    goldPrice: 15_800,
    diamondPrice: 580,
    accentColor: '#eab308',
    combatStats: {
      baseHp: 1035,
      attackPower: 115,
      defensePct: 15,
      moveSpeed: 1.14,
      critRatePct: 29,
      critDamageMult: 1.84,
      rageGainMult: 1.15,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'BLUE_BURN',
        name: 'Hỏa Điểu Tinh Bắn Cháy Cờ Thế Giới',
        description: 'Đòn chí mạng khai hỏa đạn lửa Kabuto thiêu đốt mục tiêu và xuyên phá thế thủ tầm xa.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'slingshot_kabuto',
      bodyScale: 0.98,
      skinHex: 0xd89d72,
      outfitPrimaryHex: 0xb91c1c,
      outfitSecondaryHex: 0x78350f,
      accentHex: 0xfacc15,
      hairHex: 0x171717,
      auraOuterHex: 0xeab308,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xf59e0b,
    },
    signatureMoves: {
      ex: 'Kayaku Boshi Triple Volley EX',
      super1: 'Kemuri Boshi & Impact Dial Counter',
      super2: 'Atlas Suisei (Sao Chổi Bốn Sừng)',
      ultimate: 'Kabuto: Hi no Tori Boshi (Hỏa Điểu Tinh)!',
      awakenName: 'Xạ Thủ Usopp -> Mặt Nạ Vua Bắn Tỉa Sogeking',
    },
  },
  brook_pre_ts: {
    id: 'brook_pre_ts',
    commercialName: 'Brook (Trước Time-Skip · Nhạc Công Thriller Bark)',
    epithet: 'Kiếm Sĩ Ngân Nga Hanauta · Yahazu Giri Ba Bước Trảm',
    tier: 'A',
    archetypeLabel: 'Kiếm Pháp Đấu Kiếm Tốc Biến · Khúc Ru Ngủ Nemuriuta',
    loreBounty: 33_000_000,
    isFreeStarter: false,
    goldPrice: 16_200,
    diamondPrice: 590,
    accentColor: '#a78bfa',
    combatStats: {
      baseHp: 1030,
      attackPower: 116,
      defensePct: 15,
      moveSpeed: 1.24,
      critRatePct: 27,
      critDamageMult: 1.8,
      rageGainMult: 1.16,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'RAGE_SURGE',
        name: 'Khúc Ngân Nga Ba Bước Trảm',
        description: 'Đòn chí mạng tốc độ chớp nhoáng cộng +14 Nộ tức thì khi tra kiếm vào vỏ gậy.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'cane_sword_ice',
      bodyScale: 1.05,
      skinHex: 0xf1f5f9,
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x4c1d95,
      accentHex: 0xe2e8f0,
      hairHex: 0x090b10,
      auraOuterHex: 0x8b5cf6,
      auraCoreHex: 0xede9fe,
      hakiLightningHex: 0xa78bfa,
    },
    signatureMoves: {
      ex: 'Aubade Coup Droit Thrust EX',
      super1: 'Gavotte Bond en Avant Blitz',
      super2: 'Nemuriuta Flanc (Khúc Hát Ru Ngủ)',
      ultimate: 'Hanauta Sancho: Yahazu Giri (Ba Bước Trảm)!',
      awakenName: 'Nhạc Công Gentleman -> Kiếm Nhạc Hanauta Tốc Biến',
    },
  },
  franky_pre_ts: {
    id: 'franky_pre_ts',
    commercialName: 'Franky (Trước Time-Skip · Cyborg Water 7)',
    epithet: 'Đại Ca Thợ Đóng Tàu BF-36 · Franky Centaur & Max Cola Coup de Vent',
    tier: 'A',
    archetypeLabel: 'Pháo Đài Cơ Khí Cola · Strong Right, Fresh Fire & Coup de Vent',
    loreBounty: 44_000_000,
    isFreeStarter: false,
    goldPrice: 16_500,
    diamondPrice: 610,
    accentColor: '#22d3ee',
    combatStats: {
      baseHp: 1185,
      attackPower: 117,
      defensePct: 23,
      moveSpeed: 0.99,
      critRatePct: 20,
      critDamageMult: 1.8,
      rageGainMult: 1.12,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Nạp Đầy 3 Chai Cola Super!',
        description: 'Đòn chí mạng nổ khí nén Cola cực mạnh phá khiên đối thủ và tạo xung chấn diện rộng.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'cyborg_arms',
      bodyScale: 0.93,
      skinHex: 0xe2a47b,
      outfitPrimaryHex: 0x0284c7,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      hairHex: 0x38bdf8,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x22d3ee,
    },
    signatureMoves: {
      ex: 'Weapons Left & Beans Left Volley EX',
      super1: 'Strong Right Chain Grapple',
      super2: 'Fresh Fire & Franky Boxing',
      ultimate: 'Max 70mm Cola: Coup de Vent!',
      awakenName: 'BF-36 Cyborg -> Franky Centaur & Max Cola Overdrive',
    },
  },
  robin_pre_ts: {
    id: 'robin_pre_ts',
    commercialName: 'Nico Robin (Trước Time-Skip · Enies Lobby)',
    epithet: 'Nhà Khảo Cổ Ohara · Seis Fleur Clutch & Cien Fleur Wing',
    tier: 'A',
    archetypeLabel: 'Khống Chế Tầm Trung Hana Hana · Bẻ Khớp Liên Hoàn Cien Fleur',
    loreBounty: 80_000_000,
    isFreeStarter: false,
    goldPrice: 17_500,
    diamondPrice: 640,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1050,
      attackPower: 116,
      defensePct: 16,
      moveSpeed: 1.1,
      critRatePct: 25,
      critDamageMult: 1.79,
      rageGainMult: 1.15,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'STRING_BLEED_PULL',
        name: 'Hana Hana: Cien Fleur Khóa Cứng',
        description: 'Đòn chí mạng mọc cánh tay trói chân mục tiêu, rút máu và kéo vào tầm Clutch.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'demonio_wings',
      bodyScale: 0.96,
      skinHex: 0xf2cab1,
      outfitPrimaryHex: 0x1e1b4b,
      outfitSecondaryHex: 0x6b21a8,
      accentHex: 0xe879f9,
      hairHex: 0x090b10,
      auraOuterHex: 0xa855f7,
      auraCoreHex: 0xf5d0fe,
      hakiLightningHex: 0xc084fc,
    },
    signatureMoves: {
      ex: 'Veinte Fleur Calendula & Slap EX',
      super1: 'Seis Fleur: Clutch Bone Snap',
      super2: 'Treinta Fleur: Strangle Sweep',
      ultimate: 'Cien Fleur: Wing & Delphinium Takedown!',
      awakenName: 'Hana Hana -> Cien Fleur Đôi Cánh Tự Do Enies Lobby',
    },
  },
  chopper_monster: {
    id: 'chopper_monster',
    commercialName: 'Tony Tony Chopper',
    epithet: 'Bác Sĩ Tuần Lộc · Kung-Fu, Horn/Guard & Monster Point Bạo Chúa',
    tier: 'A',
    archetypeLabel: 'Đa Hình Rumble Ball · Hóa Khổng Lồ Monster Point',
    loreBounty: 1_000,
    isFreeStarter: false,
    goldPrice: 14_800,
    diamondPrice: 540,
    accentColor: '#fb7185',
    combatStats: {
      baseHp: 1130,
      attackPower: 114,
      defensePct: 21,
      moveSpeed: 1.12,
      critRatePct: 21,
      critDamageMult: 1.76,
      rageGainMult: 1.16,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'CONQUEROR_STAGGER',
        name: 'Xung Lực Rumble Ball Bạo Chúa',
        description: 'Đòn chí mạng tạo chấn động Kokutei làm choáng mạnh và tăng nhanh Thanh Nộ hóa Monster Point.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'karate_tide',
      bodyScale: 0.78,
      skinHex: 0xc08457,
      outfitPrimaryHex: 0xe11d48,
      outfitSecondaryHex: 0x0284c7,
      accentHex: 0xf9a8d4,
      hairHex: 0x78350f,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfbcfe8,
      hakiLightningHex: 0xfb7185,
    },
    signatureMoves: {
      ex: 'Kung-Fu Jugon Flurry EX',
      super1: 'Kokutei Cross (Cloven Rose)',
      super2: 'Horn Point: Roseo Colonnade',
      ultimate: 'Monster Point: Bạo Chúa Nghiền Nát',
      awakenName: 'Horn/Guard Point -> Monster Point Bạo Chúa Khổng Lồ',
    },
  },
  sanji_pre_ts: {
    id: 'sanji_pre_ts',
    commercialName: 'Vinsmoke Sanji (Trước Time-Skip · Baratie)',
    epithet: 'Hắc Cước Đông Hải · Diable Jambe Flambage Shot',
    tier: 'S',
    archetypeLabel: 'Cước Pháp Tốc Độ · Ác Quỷ Cước Enies Lobby',
    loreBounty: 77_000_000,
    isFreeStarter: false,
    goldPrice: 16_800,
    diamondPrice: 620,
    accentColor: '#f97316',
    combatStats: {
      baseHp: 1060,
      attackPower: 116,
      defensePct: 16,
      moveSpeed: 1.2,
      critRatePct: 24,
      critDamageMult: 1.76,
      rageGainMult: 1.14,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'BLUE_BURN',
        name: 'Ma Sát Ác Quỷ Cước',
        description: 'Đòn chí mạng nung đỏ gót chân thiêu đốt mục tiêu và phá vỡ thế thủ đối phương.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'none',
      bodyScale: 0.99,
      skinHex: 0xe8b58e,
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x1d4ed8,
      accentHex: 0xf59e0b,
      hairHex: 0xfacc15,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xfb923c,
    },
    signatureMoves: {
      ex: 'Mouton Shot / Frit Assorti EX',
      super1: 'Anti-Manner Kick Course',
      super2: 'Veau Shot Combo Blitz',
      ultimate: 'Diable Jambe: Flambage Shot!',
      awakenName: 'Hắc Cước -> Diable Jambe Flambage Shot',
    },
  },
  zoro_pre_ts: {
    id: 'zoro_pre_ts',
    commercialName: 'Roronoa Zoro (Trước Time-Skip · Enies Lobby)',
    epithet: 'Thợ Săn Hải Tặc Đông Hải · Sư Tử Ca & Cửu Kiếm Asura',
    tier: 'S',
    archetypeLabel: 'Tam Kiếm Sát Khí · Đột Kích Shishi Sonson & Asura',
    loreBounty: 120_000_000,
    isFreeStarter: false,
    goldPrice: 18_500,
    diamondPrice: 680,
    accentColor: '#22c55e',
    combatStats: {
      baseHp: 1085,
      attackPower: 120,
      defensePct: 17,
      moveSpeed: 1.11,
      critRatePct: 27,
      critDamageMult: 1.86,
      rageGainMult: 1.13,
      cooldownHastePct: 9,
      critPassive: {
        effectId: 'ARMOR_SHRED',
        name: 'Hơi Thở Vạn Vật Chém Thép',
        description: 'Đòn chí mạng cắt xuyên 25% giáp phòng ngự như chém sắt của Mr. 1 tại Alabasta.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'triple_katana',
      bodyScale: 1.0,
      skinHex: 0xdba076,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x14532d,
      accentHex: 0x166534,
      hairHex: 0x2ecc71,
      auraOuterHex: 0x22c55e,
      auraCoreHex: 0xc084fc,
      hakiLightningHex: 0x4ade80,
    },
    signatureMoves: {
      ex: '108 Pound Phoenix EX',
      super1: 'Ittoryu Iai: Shishi Sonson',
      super2: 'Rashomon & Yaki Oni Giri',
      ultimate: 'Kyutoryu Asura: Ichibugin!',
      awakenName: 'Khăn Đen Shishi Sonson -> Cửu Kiếm Quỷ Thần Asura',
    },
  },
  sanji: {
    id: 'sanji',
    commercialName: 'Vinsmoke Sanji',
    epithet: 'Hắc Cước Đảo Người Cá · Áo Vest Đen Tân Thế Giới & Ifrit Jambe',
    tier: 'SS',
    archetypeLabel: 'Bản Gốc Đảo Người Cá Tân Thế Giới · Sát Thủ Không Chiến & Lam Hỏa Cước',
    loreBounty: 1_032_000_000,
    isFreeStarter: false,
    goldPrice: 15_800,
    diamondPrice: 580,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 1090,
      attackPower: 118,
      defensePct: 18,
      moveSpeed: 1.22,
      critRatePct: 25,
      critDamageMult: 1.78,
      rageGainMult: 1.14,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'BLUE_BURN',
        name: 'Hỏa Cước Ifrit Thiêu Đốt',
        description: 'Đòn chí mạng thiêu đốt mục tiêu bằng lửa xanh siêu nhiệt trong 3 giây.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'none',
      bodyScale: 1.0,
      skinHex: 0xe8b58e,
      outfitPrimaryHex: 0x181c28,
      outfitSecondaryHex: 0x141824,
      accentHex: 0x7f1d32,
      hairHex: 0xfacc15,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0x7dd3fc,
      hakiLightningHex: 0x38bdf8,
    },
    signatureMoves: {
      ex: 'Diable Mouton Shot EX',
      super1: 'Spectre Meteor Rain',
      super2: 'Hell Memories Ignited Blitz',
      ultimate: 'Ifrit Jambe: Boeuf Burst Plasma',
      awakenName: 'Diable -> Ifrit Jambe Lửa Xanh',
    },
  },
  // ==================== TIER S (Warlords & Supernova Legends — Luffy Free Starter!) ====================
  boa_empress: {
    id: 'boa_empress',
    commercialName: 'Boa Hancock',
    epithet: 'Nữ Hoàng Hải Tặc · Mero Mero Hóa Đá',
    tier: 'S',
    archetypeLabel: 'Cước Pháp Hóa Đá · Khống Chế Chí Mạng',
    loreBounty: 1_659_000_000,
    isFreeStarter: false,
    goldPrice: 30_000,
    diamondPrice: 1_080,
    accentColor: '#f43f5e',
    combatStats: {
      baseHp: 1060,
      attackPower: 120,
      defensePct: 17,
      moveSpeed: 1.16,
      critRatePct: 26,
      critDamageMult: 1.82,
      rageGainMult: 1.12,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'FROST_SLOW',
        name: 'Hóa Đá Mê Hoặc',
        description: 'Đòn chí mạng làm hóa đá khoảnh khắc ngắn, kéo dài choáng và mở chuỗi combo.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'empress_cape',
      bodyScale: 0.99,
      skinHex: 0xf5cbb4,
      outfitPrimaryHex: 0xbe123c,
      outfitSecondaryHex: 0x4c0519,
      accentHex: 0xfbbf24,
      hairHex: 0x090b10,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfbcfe8,
      hakiLightningHex: 0xfb7185,
    },
    signatureMoves: {
      ex: 'Slave Arrow Volley EX',
      super1: 'Mero Mero Petrify Beam',
      super2: 'Pistol Kiss Teleport Kick',
      ultimate: 'Perfume Femur: Sovereign Stone Shatter',
      awakenName: 'Bá Vương Nữ Đế Kuja',
    },
  },
  jinbe_tide: {
    id: 'jinbe_tide',
    commercialName: 'Jinbe',
    epithet: 'Hiệp Sĩ Biển Khơi · Đại Võ Sư Người Cá',
    tier: 'S',
    archetypeLabel: 'Karate Người Cá · Phản Đòn Phá Giáp',
    loreBounty: 1_100_000_000,
    isFreeStarter: false,
    goldPrice: 28_000,
    diamondPrice: 980,
    accentColor: '#0284c7',
    combatStats: {
      baseHp: 1210,
      attackPower: 116,
      defensePct: 26,
      moveSpeed: 0.98,
      critRatePct: 18,
      critDamageMult: 1.75,
      rageGainMult: 1.1,
      cooldownHastePct: 8,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Nội Kình Thủy Triều',
        description: 'Đòn chí mạng truyền sóng nước xuyên qua phòng thủ và hồi phục thể lực đỡ đòn.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'karate_tide',
      bodyScale: 0.9,
      skinHex: 0x0284c7,
      outfitPrimaryHex: 0xea580c,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      hairHex: 0x0f172a,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0xbae6fd,
      hakiLightningHex: 0x38bdf8,
    },
    signatureMoves: {
      ex: 'Five Thousand Brick Fist EX',
      super1: 'Uchimizu Ocean Spear',
      super2: 'Samehada Palm Shockwave',
      ultimate: 'Demon Brick Fist: Abyssal Whirlpool',
      awakenName: 'Lục Hải Đại Võ Sư',
    },
  },

  luffy: {
    id: 'luffy',
    commercialName: 'Monkey D. Luffy (Trước Time-Skip · Đông Hải / Enies Lobby)',
    epithet: 'Tân Binh Đông Hải · Enies Lobby Gear 2 & Gear 3 Cốt Khí',
    tier: 'S',
    archetypeLabel: 'Cao Su Nguyên Bản · Gear 2 Huyết Tốc & Gear 3 Bone Balloon',
    loreBounty: 300_000_000,
    isFreeStarter: true,
    goldPrice: 0,
    diamondPrice: 0,
    accentColor: '#fbbf24',
    combatStats: {
      baseHp: 1120,
      attackPower: 120,
      defensePct: 18,
      moveSpeed: 1.15,
      critRatePct: 24,
      critDamageMult: 1.8,
      rageGainMult: 1.16,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'RAGE_SURGE',
        name: 'Ý Chí Mũ Rơm Enies Lobby',
        description: 'Đòn chí mạng cộng thêm +14 Nộ tức thì giúp bật nhanh Gear 2 Huyết Tốc & Gear 3 Bone Balloon.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'straw_hat',
      bodyScale: 1.0,
      skinHex: 0xe2a47b,
      outfitPrimaryHex: 0xd92626,
      outfitSecondaryHex: 0x1e4fd6,
      accentHex: 0xfbbf24,
      hairHex: 0x141722,
      auraOuterHex: 0xfb7185,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0xef4444,
    },
    signatureMoves: {
      ex: 'Gomu Gomu no Gatling EX / Jet Gatling EX',
      super1: 'Gomu Gomu no Bazooka / Twin Jet Pistol',
      super2: 'Gomu Gomu no Rifle / Gigant Whip',
      ultimate: 'Gomu Gomu no Gigant Jet Shell!',
      awakenName: 'Base -> Gear 2 Enies Lobby -> Gear 3 Bone Balloon',
    },
  },
  zoro: {
    id: 'zoro',
    commercialName: 'Roronoa Zoro',
    epithet: 'Thợ Săn Hải Tặc Đảo Người Cá · Áo Choàng Lục Tân Thế Giới & Tam Kiếm',
    tier: 'SS',
    archetypeLabel: 'Bản Gốc Đảo Người Cá Tân Thế Giới · Kiếm Sĩ Chí Mạng Xuyên Giáp',
    loreBounty: 1_111_000_000,
    isFreeStarter: false,
    goldPrice: 32_000,
    diamondPrice: 1_180,
    accentColor: '#10b981',
    combatStats: {
      baseHp: 1120,
      attackPower: 128,
      defensePct: 18,
      moveSpeed: 1.1,
      critRatePct: 29,
      critDamageMult: 1.95,
      rageGainMult: 1.12,
      cooldownHastePct: 8,
      critPassive: {
        effectId: 'ARMOR_SHRED',
        name: 'Hắc Kiếm Enma Chém Giáp',
        description: 'Đòn chí mạng gây xuyên giáp +25% và chém vỡ mạnh thanh thể lực phòng thủ địch.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'triple_katana',
      bodyScale: 1.01,
      skinHex: 0xdba076,
      outfitPrimaryHex: 0x14532d,
      outfitSecondaryHex: 0x131926,
      accentHex: 0x991b1b,
      hairHex: 0x2ecc71,
      auraOuterHex: 0x10b981,
      auraCoreHex: 0x86efac,
      hakiLightningHex: 0x22c55e,
    },
    signatureMoves: {
      ex: '1080 Pound Phoenix EX',
      super1: 'Purgatory Onigiri Blitz',
      super2: 'Billion-Fold World Trichiliocosm',
      ultimate: 'King of Hell: Three-Sword Dragon Damnation',
      awakenName: 'Asura 9 Kiếm -> Diêm Vương Haki',
    },
  },
  law_surgeon: {
    id: 'law_surgeon',
    commercialName: 'Trafalgar Law',
    epithet: 'Bác Sĩ Tử Thần · Trái Ope Ope K-ROOM',
    tier: 'SS',
    archetypeLabel: 'Dịch Chuyển ROOM · Đâm Xuyên Nội Tạng',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 36_000,
    diamondPrice: 1_280,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 1080,
      attackPower: 124,
      defensePct: 16,
      moveSpeed: 1.15,
      critRatePct: 26,
      critDamageMult: 1.88,
      rageGainMult: 1.16,
      cooldownHastePct: 15,
      critPassive: {
        effectId: 'ROOM_PIERCE',
        name: 'Dao Mổ Gamma Xuyên Tâm',
        description: 'Đòn chí mạng bỏ qua 35% giáp phòng thủ và rút ngắn hồi chiêu ROOM.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'nodachi_room',
      bodyScale: 1.0,
      skinHex: 0xe2ab84,
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xfacc15,
      hairHex: 0x090b10,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0xe0f2fe,
      hakiLightningHex: 0x38bdf8,
    },
    signatureMoves: {
      ex: 'ROOM: Shambles Tact Slash EX',
      super1: 'Gamma Knife Internal Rupture',
      super2: 'K-ROOM: Shock Wille Surge',
      ultimate: 'Awakened K-ROOM: Puncture Wille Abyss',
      awakenName: 'Thức Tỉnh Phẫu Thuật K-ROOM',
    },
  },
  smoker_white: {
    id: 'smoker_white',
    commercialName: 'Phó Đô Đốc Smoker (Thợ Săn Trắng)',
    epithet: 'Thợ Săn Trắng Hải Quân G-5 · Moku Moku Bạch Yên & Thập Thủ Đá Biển',
    tier: 'S',
    archetypeLabel: 'Logia Khói Trắng Truy Kích · Khóa Năng Lực Bằng Đá Biển Jutte',
    loreBounty: 820_000_000,
    isFreeStarter: false,
    goldPrice: 32_000,
    diamondPrice: 1_180,
    accentColor: '#cbd5e1',
    combatStats: {
      baseHp: 1170,
      attackPower: 123,
      defensePct: 22,
      moveSpeed: 1.16,
      critRatePct: 25,
      critDamageMult: 1.84,
      rageGainMult: 1.15,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'FUTURE_LOCK',
        name: 'Đầu Thập Thủ Hải Lâu Thạch (Sea-Prism Jutte)',
        description: 'Đòn chí mạng đập mũi Đá Biển triệt tiêu 16 Nộ của đối phương và khóa nhịp thoát thân.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'kanabo',
      bodyScale: 0.96,
      skinHex: 0xdca480,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x0f766e,
      accentHex: 0x94a3b8,
      hairHex: 0xe2e8f0,
      auraOuterHex: 0xcbd5e1,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0x38bdf8,
    },
    signatureMoves: {
      ex: 'White Blow Smoke Fist EX',
      super1: 'White Snake Homing Pursuit',
      super2: 'Sea-Prism Jutte Haki Takedown',
      ultimate: 'White Out & White Launcher Tornado!',
      awakenName: 'Thợ Săn Trắng -> Hóa Khói Logia Bạch Yên & Haki G-5',
    },
  },

  // ==================== NEW HEROES + TIER SS ====================
  marco_phoenix: {
    id: 'marco_phoenix',
    commercialName: 'Marco',
    epithet: 'Phượng Hoàng Lửa Xanh · Đội Trưởng Đội 1 Râu Trắng',
    tier: 'SS',
    archetypeLabel: 'Không Chiến Bất Tử · Hồi Máu Lửa Xanh',
    loreBounty: 1_374_000_000,
    isFreeStarter: false,
    goldPrice: 56_000,
    diamondPrice: 1_980,
    accentColor: '#22d3ee',
    combatStats: {
      baseHp: 1150,
      attackPower: 121,
      defensePct: 21,
      moveSpeed: 1.24,
      critRatePct: 24,
      critDamageMult: 1.72,
      rageGainMult: 1.18,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'PHOENIX_HEAL',
        name: 'Tái Sinh Lửa Xanh Phượng Hoàng',
        description: 'Mỗi đòn chí mạng tự hồi phục 3.5% HP tối đa bằng ngọn lửa bất tử và cộng +8 Nộ.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'phoenix_wings',
      bodyScale: 1.02,
      skinHex: 0xe8b58e,
      outfitPrimaryHex: 0x581c87,
      outfitSecondaryHex: 0x1e1b4b,
      accentHex: 0xfacc15,
      hairHex: 0xfacc15,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x22d3ee,
    },
    signatureMoves: {
      ex: 'Bluebird Phoenix Charge EX',
      super1: 'Phoenix Brand Shockwave',
      super2: 'Crane Talon Aerial Dive',
      ultimate: 'Immortal Blue Phoenix: Rebirth Nova',
      awakenName: 'Bán Hóa Phượng Hoàng -> Bất Tử Lửa Xanh',
    },
  },
  doflamingo_string: {
    id: 'doflamingo_string',
    commercialName: 'Donquixote Doflamingo',
    epithet: 'Thiên Dạ Xoa · Vua Ngầm Dressrosa (Ito Ito)',
    tier: 'SS',
    archetypeLabel: 'Sát Thủ Chí Mạng Tơ Sắc · Khống Chế Lồng Chim',
    loreBounty: 340_000_000,
    isFreeStarter: false,
    goldPrice: 58_000,
    diamondPrice: 2_080,
    accentColor: '#f472b6',
    combatStats: {
      baseHp: 1100,
      attackPower: 126,
      defensePct: 17,
      moveSpeed: 1.2,
      critRatePct: 31,
      critDamageMult: 1.88,
      rageGainMult: 1.16,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'STRING_BLEED_PULL',
        name: 'Tơ Cắt Huyết Mạch',
        description: 'Đòn chí mạng cắt sâu gây sát thương chảy máu + kéo địch vào tầm nối combo vô tận.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'feather_strings',
      bodyScale: 1.07,
      skinHex: 0xe6af8a,
      outfitPrimaryHex: 0xdb2777,
      outfitSecondaryHex: 0x18181b,
      accentHex: 0xf9a8d4,
      hairHex: 0xfde047,
      auraOuterHex: 0xec4899,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0xf472b6,
    },
    signatureMoves: {
      ex: 'Goshikito (Ngũ Sắc Tơ) EX',
      super1: 'Overheat Flame Whip String',
      super2: 'Athlete & Parasite Marionette',
      ultimate: 'God Thread: 16 Holy Bullets Awakening',
      awakenName: 'Lồng Chim Tử Thần -> Thức Tỉnh 16 Mũi Thần Thánh',
    },
  },
  kizaru_light: {
    id: 'kizaru_light',
    commercialName: 'Kizaru (Borsalino)',
    epithet: 'Đô Đốc Ánh Sáng · Trái Pika Pika no Mi',
    tier: 'SS',
    archetypeLabel: 'Tốc Độ Ánh Sáng · Mưa Laser Chí Mạng',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 64_000,
    diamondPrice: 2_320,
    accentColor: '#fde047',
    combatStats: {
      baseHp: 1120,
      attackPower: 125,
      defensePct: 18,
      moveSpeed: 1.26,
      critRatePct: 28,
      critDamageMult: 1.84,
      rageGainMult: 1.15,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Phản Xạ Quang Tốc',
        description: 'Đòn chí mạng nổ thêm tia laser thứ hai gây +26 sát thương tức thì.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'light_sword_admiral',
      bodyScale: 1.07,
      skinHex: 0xdca078,
      outfitPrimaryHex: 0xeab308,
      outfitSecondaryHex: 0x713f12,
      accentHex: 0xf8fafc,
      hairHex: 0x171717,
      auraOuterHex: 0xfacc15,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0xfde047,
    },
    signatureMoves: {
      ex: 'Yata no Kagami Light Warp EX',
      super1: 'Ama no Murakumo Photon Slash',
      super2: 'Light-Speed Kick: Horizon',
      ultimate: 'Yasakani no Magatama: Golden Starfall',
      awakenName: 'Thức Tỉnh Quang Tốc Cực Đại',
    },
  },
  akainu_magma: {
    id: 'akainu_magma',
    commercialName: 'Akainu (Sakazuki)',
    epithet: 'Thủy Sư Đô Đốc · Dung Nham Tuyệt Đối',
    tier: 'SS',
    archetypeLabel: 'Sát Thương Thiêu Đốt Khủng · Phun Trào Núi Lửa',
    loreBounty: 5_000_000_000,
    isFreeStarter: false,
    goldPrice: 68_000,
    diamondPrice: 2_480,
    accentColor: '#ef4444',
    combatStats: {
      baseHp: 1200,
      attackPower: 134,
      defensePct: 24,
      moveSpeed: 1.0,
      critRatePct: 22,
      critDamageMult: 1.92,
      rageGainMult: 1.1,
      cooldownHastePct: 8,
      critPassive: {
        effectId: 'BLUE_BURN',
        name: 'Dung Nham Minh Cẩu',
        description: 'Đòn chí mạng đốt cháy mục tiêu dữ dội và thiêu rụi thể lực đỡ đòn.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'magma_fist_admiral',
      bodyScale: 0.94,
      skinHex: 0xd2916c,
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0x1f2937,
      accentHex: 0xf8fafc,
      hairHex: 0x111827,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfbbf24,
      hakiLightningHex: 0xf97316,
    },
    signatureMoves: {
      ex: 'Dai Funka Giant Magma Fist EX',
      super1: 'Inugami Guren Hound Bite',
      super2: 'Meigo Hellhound Core Rip',
      ultimate: 'Ryusei Kazan: Meteor Volcano Apocalypse',
      awakenName: 'Địa Ngục Dung Nham Tuyệt Đối',
    },
  },
  aokiji_frost: {
    id: 'aokiji_frost',
    commercialName: 'Aokiji (Kuzan)',
    epithet: 'Cựu Đô Đốc Băng Giá · Kỷ Băng Hà',
    tier: 'SS',
    archetypeLabel: 'Đóng Băng Toàn Sân · Kiếm Băng Haki',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 62_000,
    diamondPrice: 2_240,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 1160,
      attackPower: 124,
      defensePct: 22,
      moveSpeed: 1.08,
      critRatePct: 23,
      critDamageMult: 1.82,
      rageGainMult: 1.12,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'FROST_SLOW',
        name: 'Đóng Băng Tuyệt Đối',
        description: 'Đòn chí mạng phủ băng làm chậm địch rõ rệt và tăng sát thương đòn đánh kế tiếp.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'ice_sabre_admiral',
      bodyScale: 1.07,
      skinHex: 0xc98a63,
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0xe0f2fe,
      hairHex: 0x090b10,
      auraOuterHex: 0x0ea5e9,
      auraCoreHex: 0xf0f9ff,
      hakiLightningHex: 0x7dd3fc,
    },
    signatureMoves: {
      ex: 'Partisan Ice Javelin Volley EX',
      super1: 'Ice Glove Haki Smash',
      super2: 'Pheasant Beak Glacial Charge',
      ultimate: 'Ice Age: Frozen Grand Ocean',
      awakenName: 'Kỷ Băng Hà Độ Không Tuyệt Đối',
    },
  },
  magellan_venom: {
    id: 'magellan_venom',
    commercialName: 'Ngục Trưởng Magellan (Impel Down)',
    epithet: 'Chúa Tể Độc Dược · Hydra Tam Đầu Độc Long & Venom Demon',
    tier: 'SS',
    archetypeLabel: 'Khống Chế Vùng Độc · Ác Quỷ Kinjite Ăn Mòn Giáp',
    loreBounty: 1_150_000_000,
    isFreeStarter: false,
    goldPrice: 64_000,
    diamondPrice: 2_280,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1210,
      attackPower: 128,
      defensePct: 24,
      moveSpeed: 0.99,
      critRatePct: 22,
      critDamageMult: 1.86,
      rageGainMult: 1.15,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'SOUL_DRAIN',
        name: 'Kịch Độc Kinjite Ăn Mòn',
        description: 'Đòn chí mạng rút sinh lực kịch độc từ đối thủ, hồi 2.5% HP và tăng Thanh Nộ.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'demonio_wings',
      bodyScale: 1.06,
      skinHex: 0xc9967a,
      outfitPrimaryHex: 0x1e1b4b,
      outfitSecondaryHex: 0x4c1d95,
      accentHex: 0xdc2626,
      hairHex: 0x090b10,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf43f5e,
      hakiLightningHex: 0xc026d3,
    },
    signatureMoves: {
      ex: 'Chloro Ball Poison Volley EX',
      super1: 'Hydra: Tam Đầu Độc Long',
      super2: 'Doku Fugu & Venom Road',
      ultimate: 'Venom Demon: Jigoku no Shinpan',
      awakenName: 'Hydra Độc Long -> Venom Demon Địa Ngục',
    },
  },
  enel_god: {
    id: 'enel_god',
    commercialName: 'Chúa Trời Enel (Skypiea)',
    epithet: 'Lôi Thần Đảo Trời · El Thor, Raigo & 200 Triệu Volt Amaru',
    tier: 'S',
    archetypeLabel: 'Logia Sấm Sét Diện Rộng · Tốc Biến Mantra Toàn Sân',
    loreBounty: 500_000_000,
    isFreeStarter: false,
    goldPrice: 66_000,
    diamondPrice: 2_380,
    accentColor: '#38bdf8',
    combatStats: {
      baseHp: 1110,
      attackPower: 130,
      defensePct: 18,
      moveSpeed: 1.25,
      critRatePct: 29,
      critDamageMult: 1.9,
      rageGainMult: 1.18,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: '200 Triệu Volt Thiên Phạt',
        description: 'Đòn chí mạng giáng cột sét El Thor phụ trợ gây +26 sát thương chuẩn và tê liệt thoáng chốc.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'clima_tact',
      bodyScale: 1.05,
      skinHex: 0xe6b692,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0xea580c,
      accentHex: 0xfacc15,
      hairHex: 0xfde047,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0x60a5fa,
    },
    signatureMoves: {
      ex: '30M Volt Sango Lightning EX',
      super1: 'El Thor (Phán Quyết Của Chúa)',
      super2: '60M Volt Julungul & Kiten',
      ultimate: '200 Triệu Volt Amaru: Đại Lôi Nghinh Raigo',
      awakenName: 'Kiten & Raigo -> 200 Triệu Volt Amaru Lôi Đế',
    },
  },
  ace_flame: {
    id: 'ace_flame',
    commercialName: 'Portgas D. Ace (Hỏa Quyền)',
    epithet: 'Đội Trưởng Đội 2 Râu Trắng · Hiken, Hỏa Đạt Ma & Đại Viêm Đế Entei',
    tier: 'S',
    archetypeLabel: 'Xạ Kích & Bùng Nổ Lửa Đỏ · Mặt Trời Lửa Entei',
    loreBounty: 550_000_000,
    isFreeStarter: false,
    goldPrice: 68_000,
    diamondPrice: 2_480,
    accentColor: '#f97316',
    combatStats: {
      baseHp: 1140,
      attackPower: 131,
      defensePct: 19,
      moveSpeed: 1.19,
      critRatePct: 28,
      critDamageMult: 1.9,
      rageGainMult: 1.17,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'BLUE_BURN',
        name: 'Viêm Đế Bất Diệt',
        description: 'Đòn chí mạng bùng nổ hỏa cầu Mera Mera thiêu đốt kéo dài và xuyên phá khiên chắn.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'magma_fist_admiral',
      bodyScale: 1.02,
      skinHex: 0xe0a57c,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0xea580c,
      accentHex: 0xdc2626,
      hairHex: 0x090b10,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xef4444,
    },
    signatureMoves: {
      ex: 'Higan (Súng Lửa Liên Thanh) EX',
      super1: 'Hiken (Hỏa Quyền Xuyên Phá)',
      super2: 'Hotarubi: Hidaruma (Hỏa Đạt Ma)',
      ultimate: 'Dai Enkai: Entei (Đại Viêm Đế Mặt Trời Lửa)',
      awakenName: 'Hotarubi Hỏa Đạt Ma -> Đại Viêm Đế Entei',
    },
  },

  // ==================== TIER SSS (Emperors, Admirals & First Commanders) ====================
  fujitora_gravity: {
    id: 'fujitora_gravity',
    commercialName: 'Đô Đốc Fujitora (Issho)',
    epithet: 'Đô Đốc Hổ Tím · Trọng Lực Đao Zushi & Thiên Thạch Tengai Shinsei',
    tier: 'SSS',
    archetypeLabel: 'Khống Chế Trọng Trường · Triệu Hồi Vẫn Thạch Vũ Trụ',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 108_000,
    diamondPrice: 3_980,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1240,
      attackPower: 132,
      defensePct: 26,
      moveSpeed: 1.04,
      critRatePct: 24,
      critDamageMult: 1.92,
      rageGainMult: 1.15,
      cooldownHastePct: 12,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Áp Lực Trọng Trường Vạn Cân',
        description: 'Đòn chí mạng đè nén trọng lực Zushi nghiền vỡ phòng thủ và gây nổ chấn động mặt đất.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'cane_sword_ice',
      bodyScale: 1.06,
      skinHex: 0xd69e78,
      outfitPrimaryHex: 0x581c87,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xc084fc,
      hairHex: 0x0f172a,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0xe9d5ff,
      hakiLightningHex: 0xa855f7,
    },
    signatureMoves: {
      ex: 'Gravito: Vòng Trọng Trường EX',
      super1: 'Juryokuto: Moko (Mãnh Hổ Trọng Lực)',
      super2: 'Mưa Vẫn Thạch Dressrosa',
      ultimate: 'Thiên Thạch Vũ Trụ: Tengai Shinsei!',
      awakenName: 'Mưa Vẫn Thạch -> Thiên Thạch Vũ Trụ Tengai Shinsei',
    },
  },
  katakuri_mochi: {
    id: 'katakuri_mochi',
    commercialName: 'Charlotte Katakuri',
    epithet: 'Tư Lệnh Ngọt Tối Cao · Thấu Thị Tương Lai, Muso Donuts & Zangiri Mochi',
    tier: 'SSS',
    archetypeLabel: 'Kiến Văn Thấu Thị Tương Lai · Đinh Ba Mogura & Mochi Bá Vương',
    loreBounty: 1_057_000_000,
    isFreeStarter: false,
    goldPrice: 112_000,
    diamondPrice: 4_080,
    accentColor: '#e11d48',
    combatStats: {
      baseHp: 1230,
      attackPower: 135,
      defensePct: 24,
      moveSpeed: 1.18,
      critRatePct: 30,
      critDamageMult: 1.96,
      rageGainMult: 1.18,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'FUTURE_LOCK',
        name: 'Thấu Thị Tương Lai Bất Bại',
        description: 'Đòn chí mạng nhìn thấu sơ hở, hút bớt Nộ đối phương và khóa chặt nhịp phản công.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'bisento_quake',
      bodyScale: 1.09,
      skinHex: 0xdca482,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xbe123c,
      hairHex: 0x9f1239,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfce7f3,
      hakiLightningHex: 0xf43f5e,
    },
    signatureMoves: {
      ex: 'Yanagi Mochi / Chikara Mochi EX',
      super1: 'Mogura Thrust & Yaki Mochi',
      super2: 'Muso Donuts: Song Quyền Vô Song',
      ultimate: 'Zangiri Mochi: Bá Vương Nghiền Nát!',
      awakenName: 'Muso Donuts -> Zangiri Mochi Bá Vương',
    },
  },
  kaido: {
    id: 'kaido',
    commercialName: 'Kaido Bách Thú',
    epithet: 'Sinh Vật Mạnh Nhất Thế Giới · Thanh Long & Hỏa Long',
    tier: 'SSS',
    archetypeLabel: 'Hóa Rồng 3D Toàn Thân · Haki Bá Vương Tím-Đen',
    loreBounty: 4_611_100_000,
    isFreeStarter: false,
    goldPrice: 118_000,
    diamondPrice: 4_280,
    accentColor: '#9333ea',
    combatStats: {
      baseHp: 1280,
      attackPower: 134,
      defensePct: 28,
      moveSpeed: 1.02,
      critRatePct: 23,
      critDamageMult: 1.94,
      rageGainMult: 1.14,
      cooldownHastePct: 8,
      critPassive: {
        effectId: 'CONQUEROR_STAGGER',
        name: 'Lôi Minh Bá Vương Tím-Đen',
        description: 'Đòn chí mạng nổ sét Haki Tím-Đen làm choáng mạnh và ép lùi mục tiêu.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'kanabo',
      bodyScale: 1.0,
      skinHex: 0xb87352,
      outfitPrimaryHex: 0x4c1d95,
      outfitSecondaryHex: 0x141624,
      accentHex: 0x6d28d9,
      hairHex: 0x090b10,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xe879f9,
      hakiLightningHex: 0x9333ea,
    },
    signatureMoves: {
      ex: 'Raimei Hakke (Lôi Minh Bát Quái) EX',
      super1: 'Kosanze Ragnaraku Sky Slam',
      super2: 'Bolo Breath / Tatsumaki Kaifu',
      ultimate: 'Shoryu: Kaen Hakke (Hỏa Long Đại Cự)',
      awakenName: 'Thanh Long 3D -> Dạng Lai Nhân Thú -> Hỏa Long',
    },
  },
  bigmom_soul: {
    id: 'bigmom_soul',
    commercialName: 'Big Mom (Linlin)',
    epithet: 'Tứ Hoàng Linh Hồn · Soru Soru no Mi',
    tier: 'SSS',
    archetypeLabel: 'Triệu Hồi Prometheus & Hera · Trảm Kiếm Napoleon',
    loreBounty: 4_388_000_000,
    isFreeStarter: false,
    goldPrice: 98_000,
    diamondPrice: 3_600,
    accentColor: '#ec4899',
    combatStats: {
      baseHp: 1260,
      attackPower: 131,
      defensePct: 27,
      moveSpeed: 0.96,
      critRatePct: 20,
      critDamageMult: 1.88,
      rageGainMult: 1.14,
      cooldownHastePct: 9,
      critPassive: {
        effectId: 'SOUL_DRAIN',
        name: 'Thu Hoạch Linh Hồn',
        description: 'Đòn chí mạng hút sinh lực hồi 2.5% HP và tăng mạnh Thanh Nộ Tứ Hoàng.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'napoleon_homies',
      bodyScale: 1.06,
      skinHex: 0xf4c2b8,
      outfitPrimaryHex: 0xdb2777,
      outfitSecondaryHex: 0x831843,
      accentHex: 0xfacc15,
      hairHex: 0xf472b6,
      auraOuterHex: 0xec4899,
      auraCoreHex: 0xfef08a,
      hakiLightningHex: 0xdb2777,
    },
    signatureMoves: {
      ex: 'Ikoku Sovereignty Shockwave EX',
      super1: 'Stolen Fire: Prometheus Nova',
      super2: 'Tenjin Hera Lightning Storm',
      ultimate: 'Napoleon · Uy Quốc Đại Trảm',
      awakenName: 'Hợp Thể 3 Homies Tối Thượng',
    },
  },

  // ==================== LUFFY POST-TS (SS BASE · AWAKENS TO GEAR 4 SS & GEAR 5 NIKA SSS+) ====================
  luffy_post_ts: {
    id: 'luffy_post_ts',
    commercialName: 'Monkey D. Luffy Sau Time-Skip — Đảo Người Cá',
    epithet: 'Mũ Rơm Đảo Người Cá · Full Gear 2/3/4/5',
    tier: 'SS',
    archetypeLabel: 'Đấu Sĩ Tam Đại Haki · Trọn Bộ Gear 2 / 3 / 4 & Gear 5 Nika',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 88_000,
    diamondPrice: 2_980,
    accentColor: '#fbbf24',
    combatStats: {
      baseHp: 1280,
      attackPower: 141,
      defensePct: 25,
      moveSpeed: 1.2,
      critRatePct: 30,
      critDamageMult: 2.02,
      rageGainMult: 1.24,
      cooldownHastePct: 13,
      critPassive: {
        effectId: 'RAGE_SURGE',
        name: 'Nhịp Trống Giải Phóng Thần Mặt Trời',
        description: 'Đòn chí mạng bùng nổ Haki Bá Vương cộng +16 Nộ tức thì để thức tỉnh Gear 2, Gear 3, Boundman, Snakeman & Gear 5 Nika.',
      },
    },
    visual: {
      rigArchetype: 'luffy',
      propStyle: 'straw_hat',
      bodyScale: 1.02,
      skinHex: 0xe2a47b,
      outfitPrimaryHex: 0xb91c1c,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0xfacc15,
      hairHex: 0x141722,
      auraOuterHex: 0xfef08a,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0xdc2626,
    },
    signatureMoves: {
      ex: 'Hawk Gatling EX / Dawn Gatling EX',
      super1: 'Red Hawk / Elephant Gun / White Star Gun',
      super2: 'Grizzly Magnum / Over Kong Gun / Hydra / Kaminari',
      ultimate: 'Gomu Gomu no Bajrang Gun: Đảo Thần Quyền!',
      awakenName: 'Gear 2 -> Gear 3 -> Gear 4 (Boundman/Snakeman) -> Gear 5 Nika',
    },
  },
  sengoku_buddha: {
    id: 'sengoku_buddha',
    commercialName: 'Thủy Sư Đô Đốc Sengoku',
    epithet: 'Phật Tổ Hải Quân · Đại Phật Hoàng Kim Daibutsu Sóng Xung Kích',
    tier: 'SSS+',
    archetypeLabel: 'Zoan Thần Thoại Hoàng Kim · Chưởng Xung Kích Diện Rộng',
    loreBounty: 3_800_000_000,
    isFreeStarter: false,
    goldPrice: 278_000,
    diamondPrice: 10_400,
    accentColor: '#fbbf24',
    combatStats: {
      baseHp: 1330,
      attackPower: 139,
      defensePct: 29,
      moveSpeed: 1.04,
      critRatePct: 24,
      critDamageMult: 2.0,
      rageGainMult: 1.17,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Như Lai Hoàng Kim Xung Kích',
        description: 'Đòn chí mạng phóng sóng xung kích vàng ròng xuyên thấu khiên và đẩy bật đối thủ.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'galaxy_iron_fist',
      bodyScale: 1.05,
      skinHex: 0xd9a17c,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xf59e0b,
      hairHex: 0x111827,
      auraOuterHex: 0xfbbf24,
      auraCoreHex: 0xfef9c3,
      hakiLightningHex: 0xfacc15,
    },
    signatureMoves: {
      ex: 'Golden Palm Shockwave EX',
      super1: 'Daibutsu: Như Lai Thần Chưởng',
      super2: 'Twin Buddha Heaven-Split Wave',
      ultimate: 'Đại Phật Hoàng Kim: Daibutsu Sóng Xung Kích!',
      awakenName: 'Nguyên Soái -> Đại Phật Hoàng Kim Daibutsu',
    },
  },
  blackbeard_dark: {
    id: 'blackbeard_dark',
    commercialName: 'Tứ Hoàng Râu Đen (Teach)',
    epithet: 'Tứ Hoàng Tân Thế Giới · Bá Chúa Hachinosu · Song Quả Yami × Gura',
    tier: 'SSS+',
    archetypeLabel: 'Song Quả Ác Quỷ Độc Nhất · Hút Hố Đen & Đấm Vỡ Không Gian',
    loreBounty: 3_996_000_000,
    isFreeStarter: false,
    goldPrice: 358_000,
    diamondPrice: 13_600,
    accentColor: '#9333ea',
    combatStats: {
      baseHp: 1360,
      attackPower: 143,
      defensePct: 28,
      moveSpeed: 1.0,
      critRatePct: 25,
      critDamageMult: 2.05,
      rageGainMult: 1.2,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'SOUL_DRAIN',
        name: 'Hố Đen Kurouzu Phế Năng Lực',
        description: 'Đòn chí mạng hút sinh lực bằng bóng tối Yami Yami kèm dư chấn Gura Gura hủy diệt.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'galaxy_iron_fist',
      bodyScale: 1.08,
      skinHex: 0xb97a56,
      outfitPrimaryHex: 0x18181b,
      outfitSecondaryHex: 0x581c87,
      accentHex: 0xfacc15,
      hairHex: 0x090b10,
      auraOuterHex: 0x581c87,
      auraCoreHex: 0x38bdf8,
      hakiLightningHex: 0x9333ea,
    },
    signatureMoves: {
      ex: 'Kurouzu Dark Matter Pull EX',
      super1: 'Black Hole & Liberation',
      super2: 'Song Quyền: Tay Trái Yami · Tay Phải Gura',
      ultimate: 'Song Quả Bóng Tối & Chấn Động Hủy Diệt!',
      awakenName: 'Hố Đen Yami -> Song Quả Yami & Gura Tứ Hoàng',
    },
  },
  lucci_cp0: {
    id: 'lucci_cp0',
    commercialName: 'Rob Lucci · CP0 Lục Thức',
    epithet: 'Sát Thủ Tối Thượng CP0 · Neko Neko no Mi: Báo Đốm Thức Tỉnh',
    tier: 'SS',
    archetypeLabel: 'Sát Thủ Tốc Độ Lục Thức · Thức Tỉnh Báo Hắc Hỏa Egghead',
    loreBounty: 1_600_000_000,
    isFreeStarter: false,
    goldPrice: 78_000,
    diamondPrice: 2_680,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1260,
      attackPower: 146,
      defensePct: 24,
      moveSpeed: 1.28,
      critRatePct: 34,
      critDamageMult: 2.12,
      rageGainMult: 1.24,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Lục Thức · Xé Giáp Hắc Hỏa Báo',
        description: 'Đòn chí mạng xuyên giáp Haki Vũ Trang, giật sét hắc hỏa tím-đỏ và phá thế thủ mục tiêu.',
      },
    },
    visual: {
      rigArchetype: 'sanji',
      propStyle: 'none',
      bodyScale: 1.05,
      skinHex: 0xebbfa0,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xdc2626,
      hairHex: 0x090b10,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0xf43f5e,
      hakiLightningHex: 0xa855f7,
    },
    signatureMoves: {
      ex: 'Shugan: Madara (Liên Hoàn Chỉ Thương Báo)',
      super1: 'Soru: Hand Pistol (Chỉ Súng Thức Tỉnh)',
      super2: 'Rankyaku: Gaicho (Lam Cước Phượng Hoàng)',
      ultimate: 'Sai Dai Rin: Rokuogan Hắc Hỏa!',
      awakenName: 'Neko Neko no Mi · Báo Đốm Hybrid -> Thức Tỉnh Hắc Hỏa',
    },
  },
  loki_elbaf: {
    id: 'loki_elbaf',
    commercialName: 'Loki Elbaf',
    epithet: 'Hoàng Tử Bị Nguyền Elbaf · Rồng Thần Thoại Nidhoggr',
    tier: 'SSS+',
    archetypeLabel: 'Người Khổng Lồ Cổ Đại · Trái Ác Quỷ Thần Thoại Nidhoggr & Búa Sóc Ratatoskr',
    loreBounty: 2_600_000_000,
    isFreeStarter: false,
    goldPrice: 450_000,
    diamondPrice: 16_800,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1340,
      attackPower: 142,
      defensePct: 27,
      moveSpeed: 1.06,
      critRatePct: 26,
      critDamageMult: 2.0,
      rageGainMult: 1.18,
      cooldownHastePct: 11,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Sét Nguyền Ragnir · Hủy Diệt Nidhoggr',
        description: 'Đòn chí mạng gọi sấm sét tím Ratatoskr giáng xuống phá vỡ thế thủ và cộng sát thương rồng nổ.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'ragnir_thunder_hammer',
      bodyScale: 1.14,
      skinHex: 0xdcb094,
      outfitPrimaryHex: 0x311042,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xf59e0b,
      hairHex: 0xc026d3,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0x38bdf8,
      hakiLightningHex: 0xa855f7,
    },
    signatureMoves: {
      ex: 'Ragnir: Liên Hoàn Búa Sấm',
      super1: 'Ratatoskr: Sóc Thần Phóng Lôi',
      super2: 'Nidhoggr: Hơi Thở Rồng Diệt Thế',
      ultimate: 'Ragnarok: Nidhoggr Nuốt Chửng Hoàng Hôn',
      awakenName: 'Giải Ấn Xiềng Xích · Rồng Thần Thoại',
    },
  },
  shanks_crimson: {
    id: 'shanks_crimson',
    commercialName: 'Shanks Tóc Đỏ',
    epithet: 'Tứ Hoàng Tóc Đỏ · Thần Tị Kamusari',
    tier: 'SSS+',
    archetypeLabel: 'Bá Vương Sát Quan Sát · Tỷ Lệ Chí Mạng Đỉnh Cao',
    loreBounty: 4_048_900_000,
    isFreeStarter: false,
    goldPrice: 328_000,
    diamondPrice: 12_400,
    accentColor: '#dc2626',
    combatStats: {
      baseHp: 1180,
      attackPower: 138,
      defensePct: 21,
      moveSpeed: 1.22,
      critRatePct: 33,
      critDamageMult: 2.02,
      rageGainMult: 1.22,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'FUTURE_LOCK',
        name: 'Sát Quan Sát Bá Vương',
        description: 'Đòn chí mạng rút bớt 18 Nộ của đối thủ và tăng +15 Nộ cho Shanks.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'gryphon_red_saber',
      bodyScale: 1.02,
      skinHex: 0xe2a884,
      outfitPrimaryHex: 0x11131c,
      outfitSecondaryHex: 0x334155,
      accentHex: 0xb91c1c,
      hairHex: 0xb91c1c,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0x090212,
      hakiLightningHex: 0xdc2626,
    },
    signatureMoves: {
      ex: 'Wi-Fi Conqueror Haki Stun Wave EX',
      super1: 'Observation Killer: Future Erase',
      super2: 'Gryphon Crimson Crescent',
      ultimate: 'Kamusari (Thần Tị): Red Sovereign Slash',
      awakenName: 'Bá Vương Tuyệt Đỉnh Sát Quan Sát',
    },
  },
  garp_fist: {
    id: 'garp_fist',
    commercialName: 'Monkey D. Garp',
    epithet: 'Anh Hùng Hải Quân · Thiết Quyền Ngân Hà',
    tier: 'SSS+',
    archetypeLabel: 'Nắm Đấm Haki Hủy Diệt · Phá Khiên Tuyệt Đối',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 265_000,
    diamondPrice: 9_800,
    accentColor: '#f59e0b',
    combatStats: {
      baseHp: 1240,
      attackPower: 139,
      defensePct: 26,
      moveSpeed: 1.12,
      critRatePct: 26,
      critDamageMult: 2.0,
      rageGainMult: 1.16,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'CONQUEROR_STAGGER',
        name: 'Thiết Quyền Nghiền Nát',
        description: 'Đòn chí mạng tạo xung chấn Galaxy phá 45% khiên và đánh bay mục tiêu cực mạnh.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'galaxy_iron_fist',
      bodyScale: 0.96,
      skinHex: 0xd49673,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfbbf24,
      hairHex: 0xd1d5db,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xfbbf24,
      hakiLightningHex: 0xc084fc,
    },
    signatureMoves: {
      ex: 'Blue Hole Abyssal Grab Slam EX',
      super1: 'Galaxy Divide Island Splitter',
      super2: 'Fist of Love Meteor Rush',
      ultimate: 'Galaxy Impact (Ngân Hà Xung Kích)',
      awakenName: 'Hào Quang Anh Hùng Hải Quân',
    },
  },
  whitebeard_quake: {
    id: 'whitebeard_quake',
    commercialName: 'Edward Newgate (Râu Trắng)',
    epithet: 'Người Đàn Ông Mạnh Nhất Thế Giới · Trái Chấn Động Gura Gura',
    tier: 'SSS+',
    archetypeLabel: 'Chấn Động Nứt Không Gian · Đại Đao Bisento',
    loreBounty: 5_046_000_000,
    isFreeStarter: false,
    goldPrice: 338_000,
    diamondPrice: 12_800,
    accentColor: '#f8fafc',
    combatStats: {
      baseHp: 1320,
      attackPower: 140,
      defensePct: 29,
      moveSpeed: 0.98,
      critRatePct: 22,
      critDamageMult: 2.02,
      rageGainMult: 1.16,
      cooldownHastePct: 9,
      critPassive: {
        effectId: 'QUAKE_SHOCKWAVE',
        name: 'Chấn Động Nứt Không Gian',
        description: 'Đòn chí mạng đập vỡ không khí tạo dư chấn Gura Gura phá khiên + gây thêm +32 ST nổ.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'bisento_quake',
      bodyScale: 1.1,
      skinHex: 0xdba078,
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      hairHex: 0xf8fafc,
      auraOuterHex: 0xe2e8f0,
      auraCoreHex: 0x38bdf8,
      hakiLightningHex: 0xffffff,
    },
    signatureMoves: {
      ex: 'Kaishin (Hải Chấn Nứt Không Gian) EX',
      super1: 'Bisento Murakumogiri Quake Cleave',
      super2: 'Kabutowari (Cú Đấm Nghiền Sọ Chấn Động)',
      ultimate: 'Shima Yurashi: Đại Địa Chấn Marineford',
      awakenName: 'Gura Gura Chấn Động -> Đỉnh Cao Marineford',
    },
  },
  roger_king: {
    id: 'roger_king',
    commercialName: 'Gol D. Roger',
    epithet: 'Vua Hải Tặc Tối Thượng · Đại Kiếm Ace',
    tier: 'SSS+',
    archetypeLabel: 'Kiếm Bá Vương Khai Mở Kỷ Nguyên · Toàn Diện Đỉnh Cao',
    loreBounty: 5_564_800_000,
    isFreeStarter: false,
    goldPrice: 420_000,
    diamondPrice: 15_800,
    accentColor: '#fbbf24',
    combatStats: {
      baseHp: 1220,
      attackPower: 142,
      defensePct: 24,
      moveSpeed: 1.18,
      critRatePct: 34,
      critDamageMult: 2.08,
      rageGainMult: 1.24,
      cooldownHastePct: 14,
      critPassive: {
        effectId: 'RAGE_SURGE',
        name: 'Bá Khí Vua Hải Tặc',
        description: 'Đòn chí mạng nổ Haki Đỏ-Đen cộng +18 Nộ và tăng mạnh lực phá giáp mọi kỹ năng.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'ace_supreme_cutlass',
      bodyScale: 1.05,
      skinHex: 0xd8966e,
      outfitPrimaryHex: 0xb91c1c,
      outfitSecondaryHex: 0x1e1b4b,
      accentHex: 0xfacc15,
      hairHex: 0x090b10,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfacc15,
      hakiLightningHex: 0xfbbf24,
    },
    signatureMoves: {
      ex: 'Ace Supreme Clash Shockwave EX',
      super1: 'Laugh Tale Conqueror Burst',
      super2: 'God Valley Blitz',
      ultimate: 'Supreme Kamusari: Dawn of the Grand Sea',
      awakenName: 'Bá Vương Vua Hải Tặc Tối Thượng',
    },
  },
  rayleigh_dark: {
    id: 'rayleigh_dark',
    commercialName: 'Vua Bóng Tối Silvers Rayleigh',
    epithet: 'Phó Thuyền Trưởng Băng Vua Hải Tặc · Tam Sắc Haki Cực Đại & Lưu Anh Phá Hủy Nội Tại',
    tier: 'SSS+',
    archetypeLabel: 'Kiếm Thánh Phản Xạ Quang Tốc · Haki Vũ Trang Phá Hủy Nội Tại & Bá Vương',
    loreBounty: 3_880_000_000,
    isFreeStarter: false,
    goldPrice: 295_000,
    diamondPrice: 11_200,
    accentColor: '#e2e8f0',
    combatStats: {
      baseHp: 1230,
      attackPower: 141,
      defensePct: 24,
      moveSpeed: 1.24,
      critRatePct: 34,
      critDamageMult: 2.06,
      rageGainMult: 1.23,
      cooldownHastePct: 15,
      critPassive: {
        effectId: 'ARMOR_SHRED',
        name: 'Haki Lưu Anh Cấp Cao · Phá Hủy Nội Tại',
        description: 'Đòn chí mạng truyền Haki nổ từ bên trong mục tiêu, bỏ qua 30% giáp và phá nát thế thủ.',
      },
    },
    visual: {
      rigArchetype: 'zoro',
      propStyle: 'gryphon_red_saber',
      bodyScale: 1.03,
      skinHex: 0xdba27c,
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0x334155,
      accentHex: 0xfbbf24,
      hairHex: 0xe2e8f0,
      auraOuterHex: 0x94a3b8,
      auraCoreHex: 0xdc2626,
      hakiLightningHex: 0xef4444,
    },
    signatureMoves: {
      ex: 'Light-Speed Saber Intercept EX',
      super1: 'Internal Destruction Ryuo Palm',
      super2: 'Sabaody Sea-King Abyss Slash',
      ultimate: 'Dark King Conqueror Nova: Mei-O Awakening!',
      awakenName: 'Kiếm Sĩ Ẩn Danh Sabaody -> Vua Bóng Tối Bá Vương Toàn Thịnh',
    },
  },
};

// ==================== RUNE / GEM BOARD SYSTEM (BẢNG NGỌC 6 Ô — MUA & LÀM NHIỆM VỤ) ====================

export type RuneColor = 'RED' | 'PURPLE' | 'GREEN';
export type RuneRarity = 'STARTER' | 'EPIC' | 'LEGENDARY' | 'MYTHIC_QUEST';

export interface RuneStatBonuses {
  attackPct?: number;
  critRatePct?: number;
  critDamagePct?: number;
  hpBonus?: number;
  defensePct?: number;
  moveSpeedPct?: number;
  rageGainPct?: number;
  cooldownHastePct?: number;
  lifestealPct?: number;
}

export interface RuneCatalogEntry {
  id: string;
  name: string;
  color: RuneColor;
  tierLevel: 1 | 2 | 3 | 4;
  rarity: RuneRarity;
  description: string;
  /** null means cannot be bought with Gold (Diamond or Quest-only) */
  goldPrice: number | null;
  /** null means Quest-only Mythic Rune! */
  diamondPrice: number | null;
  /** If set, this rune is rewarded exclusively by completing & claiming the matching Quest ID */
  questUnlockId?: string;
  questHint?: string;
  accentHex: string;
  bonuses: RuneStatBonuses;
}

export type RuneRing = 0 | 1 | 2;

export interface RuneBoardSlotDef {
  slotIndex: number;
  ring: RuneRing;
  color: RuneColor;
  angleDeg: number;
  label: string;
}

export const RUNE_SLOT_COUNT = 18;

const RING_ROMAN: Record<RuneRing, string> = { 0: 'I', 1: 'II', 2: 'III' };
const COLOR_PAIR_SPEC: readonly {
  color: RuneColor;
  labelVi: string;
  centerDeg: number;
}[] = [
  { color: 'RED', labelVi: 'Ngọc Đỏ', centerDeg: -90 },
  { color: 'PURPLE', labelVi: 'Ngọc Tím', centerDeg: 30 },
  { color: 'GREEN', labelVi: 'Ngọc Xanh', centerDeg: 150 },
];

export const RUNE_BOARD_SLOTS: readonly RuneBoardSlotDef[] = ([0, 1, 2] as const).flatMap(
  (ring) =>
    COLOR_PAIR_SPEC.flatMap((spec) => [
      {
        slotIndex:
          ring * 6 +
          (spec.color === 'RED' ? 0 : spec.color === 'PURPLE' ? 2 : 4),
        ring,
        color: spec.color,
        angleDeg: spec.centerDeg - 22,
        label: `Vòng ${RING_ROMAN[ring]} · ${spec.labelVi} A`,
      },
      {
        slotIndex:
          ring * 6 +
          (spec.color === 'RED' ? 1 : spec.color === 'PURPLE' ? 3 : 5),
        ring,
        color: spec.color,
        angleDeg: spec.centerDeg + 22,
        label: `Vòng ${RING_ROMAN[ring]} · ${spec.labelVi} B`,
      },
    ])
);

export const RUNE_RING_CONFIG: readonly {
  ring: RuneRing;
  name: string;
  efficiency: number;
  resonanceAttackPct: number;
  resonanceHp: number;
  unlockGold: number;
  unlockDiamonds: number;
}[] = [
  {
    ring: 0,
    name: 'Vòng I · Khai Mở Haki',
    efficiency: 1.0,
    resonanceAttackPct: 3,
    resonanceHp: 60,
    unlockGold: 0,
    unlockDiamonds: 0,
  },
  {
    ring: 1,
    name: 'Vòng II · Thức Tỉnh',
    efficiency: 0.8,
    resonanceAttackPct: 5,
    resonanceHp: 100,
    unlockGold: 6000,
    unlockDiamonds: 240,
  },
  {
    ring: 2,
    name: 'Vòng III · Bá Vương',
    efficiency: 0.65,
    resonanceAttackPct: 8,
    resonanceHp: 160,
    unlockGold: 18000,
    unlockDiamonds: 620,
  },
] as const;

export const RUNE_MAX_LEVEL = 5;

export const RUNE_UPGRADE_COSTS: Record<
  2 | 3 | 4 | 5,
  { gold: number; diamonds: number }
> = {
  2: { gold: 800, diamonds: 35 },
  3: { gold: 2000, diamonds: 80 },
  4: { gold: 4500, diamonds: 160 },
  5: { gold: 9000, diamonds: 320 },
};

export function getRuneUpgradeCost(
  rune: RuneCatalogEntry,
  nextLevel: number
): { gold: number; diamonds: number } | null {
  if (nextLevel < 2 || nextLevel > RUNE_MAX_LEVEL) return null;
  const base = RUNE_UPGRADE_COSTS[nextLevel as 2 | 3 | 4 | 5];
  if (!base) return null;
  const mult = rune.rarity === 'MYTHIC_QUEST' ? 1.5 : 1.0;
  return {
    gold: Math.round(base.gold * mult),
    diamonds: Math.round(base.diamonds * mult),
  };
}

export function getRuneLevelMultiplier(level?: number): number {
  const clamped = Math.max(1, Math.min(RUNE_MAX_LEVEL, Math.floor(level ?? 1)));
  return 1 + 0.25 * (clamped - 1);
}

export function normalizeRuneSlots(
  ids?: readonly (string | null)[] | null
): (string | null)[] {
  const out: (string | null)[] = new Array(RUNE_SLOT_COUNT).fill(null);
  if (!Array.isArray(ids)) return out;
  for (let i = 0; i < Math.min(RUNE_SLOT_COUNT, ids.length); i++) {
    out[i] = typeof ids[i] === 'string' && ids[i]!.trim() ? ids[i]! : null;
  }
  return out;
}

export const RUNE_CATALOG: readonly RuneCatalogEntry[] = [
  // ---------- RED RUNES (Attack & Crit Rate) ----------
  {
    id: 'rune_red_starter',
    name: 'Ngọc Đỏ Cấp I · Haki Vũ Trang',
    color: 'RED',
    tierLevel: 1,
    rarity: 'STARTER',
    description: 'Ngọc khởi đầu miễn phí tăng Công kích và Tỷ lệ Chí mạng cơ bản.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#f87171',
    bonuses: { attackPct: 4, critRatePct: 3 },
  },
  {
    id: 'rune_red_swordsman',
    name: 'Ngọc Đỏ Cấp II · Hắc Kiếm Sắc Bén',
    color: 'RED',
    tierLevel: 2,
    rarity: 'EPIC',
    description: 'Gia tăng tỷ lệ ra đòn chí mạng sắc bén trong mọi chuỗi combo.',
    goldPrice: 1_400,
    diamondPrice: 60,
    accentHex: '#ef4444',
    bonuses: { attackPct: 6, critRatePct: 6 },
  },
  {
    id: 'rune_red_enma',
    name: 'Ngọc Đỏ Cấp III · Cuồng Nộ Enma',
    color: 'RED',
    tierLevel: 3,
    rarity: 'LEGENDARY',
    description: 'Ép Haki cực đại giúp tăng mạnh Công kích và Tỷ lệ Chí mạng.',
    goldPrice: 3_600,
    diamondPrice: 145,
    accentHex: '#dc2626',
    bonuses: { attackPct: 11, critRatePct: 9 },
  },
  {
    id: 'rune_red_kamusari',
    name: 'Ngọc Đỏ Cấp IV · Kiếm Khí Thần Tị',
    color: 'RED',
    tierLevel: 4,
    rarity: 'LEGENDARY',
    description: 'Đỉnh cao tấn công Tứ Hoàng: bùng nổ Công, Chí Mạng & ST Chí Mạng.',
    goldPrice: 6_800,
    diamondPrice: 260,
    accentHex: '#b91c1c',
    bonuses: { attackPct: 14, critRatePct: 12, critDamagePct: 12 },
  },
  {
    id: 'rune_red_nika_quest',
    name: 'Ngọc Thần Thoại · Mặt Trời Nika',
    color: 'RED',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: tăng cực mạnh Chí Mạng và Tốc độ tích Nộ.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'dq_combo_15',
    questHint: 'Hoàn thành nhiệm vụ "Đạt chuỗi Combo từ 15 Hits trở lên"',
    accentHex: '#fbbf24',
    bonuses: { attackPct: 12, critRatePct: 14, rageGainPct: 12 },
  },
  {
    id: 'rune_red_quake_quest',
    name: 'Ngọc Thần Thoại · Chấn Động Râu Trắng',
    color: 'RED',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: tối đa hóa Công kích và Sát thương Chí mạng.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'dq_damage_2500',
    questHint: 'Hoàn thành nhiệm vụ "Gây tổng cộng 2,500 sát thương"',
    accentHex: '#f59e0b',
    bonuses: { attackPct: 16, critDamagePct: 24 },
  },

  // ---------- PURPLE RUNES (Crit Damage, Speed, Rage, Lifesteal) ----------
  {
    id: 'rune_purple_starter',
    name: 'Ngọc Tím Cấp I · Thần Hành Soru',
    color: 'PURPLE',
    tierLevel: 1,
    rarity: 'STARTER',
    description: 'Ngọc khởi đầu miễn phí tăng Tốc độ di chuyển và Sát thương Chí mạng.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#c084fc',
    bonuses: { moveSpeedPct: 4, critDamagePct: 8 },
  },
  {
    id: 'rune_purple_string',
    name: 'Ngọc Tím Cấp II · Tơ Huyết Doflamingo',
    color: 'PURPLE',
    tierLevel: 2,
    rarity: 'EPIC',
    description: 'Tăng sát thương chí mạng cùng khả năng hút máu mỗi đòn đánh.',
    goldPrice: 1_500,
    diamondPrice: 65,
    accentHex: '#e879f9',
    bonuses: { critDamagePct: 16, lifestealPct: 3 },
  },
  {
    id: 'rune_purple_conqueror',
    name: 'Ngọc Tím Cấp III · Haki Bá Vương Tím-Đen',
    color: 'PURPLE',
    tierLevel: 3,
    rarity: 'LEGENDARY',
    description: 'Tăng mạnh tốc độ tích Thanh Nộ và Sát thương Chí mạng.',
    goldPrice: 3_800,
    diamondPrice: 155,
    accentHex: '#a855f7',
    bonuses: { rageGainPct: 18, critDamagePct: 22, moveSpeedPct: 5 },
  },
  {
    id: 'rune_purple_lightspeed',
    name: 'Ngọc Tím Cấp IV · Quang Tốc Pika Pika',
    color: 'PURPLE',
    tierLevel: 4,
    rarity: 'LEGENDARY',
    description: 'Lướt nhanh như ánh sáng, liên tục nổ Chí Mạng và Hồi Chiêu.',
    goldPrice: 6_500,
    diamondPrice: 250,
    accentHex: '#9333ea',
    bonuses: { moveSpeedPct: 11, critRatePct: 8, critDamagePct: 24 },
  },
  {
    id: 'rune_purple_phoenix_quest',
    name: 'Ngọc Thần Thoại · Lửa Xanh Phượng Hoàng',
    color: 'PURPLE',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: Hút máu bền bỉ, tăng Tốc độ và Tích Nộ thần tốc.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'wq_matches_5',
    questHint: 'Hoàn thành nhiệm vụ tuần "Hoàn thành 5 trận đại chiến"',
    accentHex: '#22d3ee',
    bonuses: { lifestealPct: 6, rageGainPct: 16, moveSpeedPct: 8 },
  },
  {
    id: 'rune_purple_crit_quest',
    name: 'Ngọc Thần Thoại · Thần Nhãn Chí Mạng',
    color: 'PURPLE',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: Tăng vọt Tỷ lệ và Sát thương Chí Mạng.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'dq_play_1',
    questHint: 'Hoàn thành nhiệm vụ ngày "Tham chiến 1 trận bất kỳ"',
    accentHex: '#d946ef',
    bonuses: { critRatePct: 10, critDamagePct: 28 },
  },

  // ---------- GREEN RUNES (HP, Defense & Cooldown Haste) ----------
  {
    id: 'rune_green_starter',
    name: 'Ngọc Xanh Cấp I · Thiết Khối Tekkai',
    color: 'GREEN',
    tierLevel: 1,
    rarity: 'STARTER',
    description: 'Ngọc khởi đầu miễn phí tăng Máu tối đa và Giảm hồi chiêu.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#4ade80',
    bonuses: { hpBonus: 70, cooldownHastePct: 4 },
  },
  {
    id: 'rune_green_room',
    name: 'Ngọc Xanh Cấp II · Không Gian ROOM',
    color: 'GREEN',
    tierLevel: 2,
    rarity: 'EPIC',
    description: 'Giảm sâu thời gian hồi chiêu để spam kỹ năng liên tục.',
    goldPrice: 1_400,
    diamondPrice: 60,
    accentHex: '#22c55e',
    bonuses: { cooldownHastePct: 9, hpBonus: 90 },
  },
  {
    id: 'rune_green_dragonscale',
    name: 'Ngọc Xanh Cấp III · Long Lân Bách Thú',
    color: 'GREEN',
    tierLevel: 3,
    rarity: 'LEGENDARY',
    description: 'Vảy Rồng Kaido gia tăng Máu khổng lồ và Kháng sát thương.',
    goldPrice: 3_600,
    diamondPrice: 145,
    accentHex: '#10b981',
    bonuses: { hpBonus: 190, defensePct: 8 },
  },
  {
    id: 'rune_green_marineford',
    name: 'Ngọc Xanh Cấp IV · Ý Chí Marineford',
    color: 'GREEN',
    tierLevel: 4,
    rarity: 'LEGENDARY',
    description: 'Bền bỉ tuyệt đối: Máu cao, Giáp cứng và Hồi chiêu siêu nhanh.',
    goldPrice: 6_400,
    diamondPrice: 245,
    accentHex: '#059669',
    bonuses: { hpBonus: 240, defensePct: 10, cooldownHastePct: 10 },
  },
  {
    id: 'rune_green_yonko_quest',
    name: 'Ngọc Thần Thoại · Hộ Thể Tứ Hoàng',
    color: 'GREEN',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: Máu cực đại kèm Giáp và Hồi chiêu đỉnh cao.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'wq_boss_or_rush_2',
    questHint: 'Hoàn thành nhiệm vụ tuần "Tham gia 2 trận Săn Boss / 2v2"',
    accentHex: '#34d399',
    bonuses: { hpBonus: 280, defensePct: 11, cooldownHastePct: 12 },
  },
  {
    id: 'rune_green_victory_quest',
    name: 'Ngọc Thần Thoại · Hào Quang Chiến Thắng',
    color: 'GREEN',
    tierLevel: 4,
    rarity: 'MYTHIC_QUEST',
    description: 'Ngọc Nhiệm Vụ Độc Quyền: Cân bằng Máu, Hồi chiêu và Hút máu chiến đấu.',
    goldPrice: null,
    diamondPrice: null,
    questUnlockId: 'dq_win_1',
    questHint: 'Hoàn thành nhiệm vụ ngày "Giành 1 chiến thắng trong ngày"',
    accentHex: '#2dd4bf',
    bonuses: { hpBonus: 180, cooldownHastePct: 11, lifestealPct: 4 },
  },
] as const;

export const DEFAULT_STARTER_RUNE_IDS = [
  'rune_red_starter',
  'rune_purple_starter',
  'rune_green_starter',
] as const;

export function getRuneById(id: string | null | undefined): RuneCatalogEntry | null {
  if (!id) return null;
  return RUNE_CATALOG.find((r) => r.id === id) ?? null;
}

export interface ComputedRuneTotals {
  attackPct: number;
  critRatePct: number;
  critDamagePct: number;
  hpBonus: number;
  defensePct: number;
  moveSpeedPct: number;
  rageGainPct: number;
  cooldownHastePct: number;
  lifestealPct: number;
  activeResonanceRings: number[];
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

export function computeEquippedRuneTotals(
  equippedRuneIds?: readonly (string | null)[] | null,
  runeLevels: Record<string, number> = {},
  unlockedRings = 3
): ComputedRuneTotals {
  const totals: ComputedRuneTotals = {
    attackPct: 0,
    critRatePct: 0,
    critDamagePct: 0,
    hpBonus: 0,
    defensePct: 0,
    moveSpeedPct: 0,
    rageGainPct: 0,
    cooldownHastePct: 0,
    lifestealPct: 0,
    activeResonanceRings: [],
  };
  if (!equippedRuneIds) return totals;

  const ringFilledCount: [number, number, number] = [0, 0, 0];
  const slots = normalizeRuneSlots(equippedRuneIds);

  for (let i = 0; i < RUNE_SLOT_COUNT; i++) {
    const expectedSlot = RUNE_BOARD_SLOTS[i];
    if (!expectedSlot || expectedSlot.ring >= unlockedRings) continue;
    const rune = getRuneById(slots[i]);
    if (!rune || rune.color !== expectedSlot.color) continue;

    const ringCfg = RUNE_RING_CONFIG[expectedSlot.ring];
    const mult = getRuneLevelMultiplier(runeLevels[rune.id]) * (ringCfg?.efficiency ?? 1);

    totals.attackPct += (rune.bonuses.attackPct ?? 0) * mult;
    totals.critRatePct += (rune.bonuses.critRatePct ?? 0) * mult;
    totals.critDamagePct += (rune.bonuses.critDamagePct ?? 0) * mult;
    totals.hpBonus += (rune.bonuses.hpBonus ?? 0) * mult;
    totals.defensePct += (rune.bonuses.defensePct ?? 0) * mult;
    totals.moveSpeedPct += (rune.bonuses.moveSpeedPct ?? 0) * mult;
    totals.rageGainPct += (rune.bonuses.rageGainPct ?? 0) * mult;
    totals.cooldownHastePct += (rune.bonuses.cooldownHastePct ?? 0) * mult;
    totals.lifestealPct += (rune.bonuses.lifestealPct ?? 0) * mult;

    ringFilledCount[expectedSlot.ring] += 1;
  }

  for (const ringCfg of RUNE_RING_CONFIG) {
    if (ringCfg.ring < unlockedRings && ringFilledCount[ringCfg.ring] === 6) {
      totals.activeResonanceRings.push(ringCfg.ring);
      totals.attackPct += ringCfg.resonanceAttackPct;
      totals.hpBonus += ringCfg.resonanceHp;
    }
  }

  totals.attackPct = round1(totals.attackPct);
  totals.critRatePct = round1(totals.critRatePct);
  totals.critDamagePct = round1(totals.critDamagePct);
  totals.hpBonus = Math.round(totals.hpBonus);
  totals.defensePct = Math.min(35, round1(totals.defensePct));
  totals.moveSpeedPct = round1(totals.moveSpeedPct);
  totals.rageGainPct = round1(totals.rageGainPct);
  totals.cooldownHastePct = Math.min(40, round1(totals.cooldownHastePct));
  totals.lifestealPct = Math.min(18, round1(totals.lifestealPct));
  return totals;
}

// ==================== COSMETIC SKINS (Real 3D Shader & VFX Overrides!) ====================

export type SkinRarity = 'DEFAULT' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export type OutfitKitId =
  | 'wano_kimono'
  | 'egghead_future'
  | 'conqueror_cape'
  | 'emperor_gold_suit'
  | 'summer_beach'
  | 'film_red_coat'
  | 'dressrosa_gladiator'
  | 'whole_cake_tux'
  | 'winter_drum'
  | 'marineford_war';

export interface SkinCatalogEntry {
  id: string;
  name: string;
  rarity: SkinRarity;
  /** Optional canon tier classification ('S' | 'SS' | 'SSS' | 'SSS+') */
  tier?: ExcitementTier;
  /** Optional canon arc lore description in Vietnamese */
  description?: string;
  targetFighter: FighterId | 'ALL';
  /** Optional 3D outfit .glb model path for luxury / arc / summer 3D skins */
  modelPath?: string;
  /** Optional dedicated anime portrait thumbnail for outfit preview cards */
  previewImage?: string;
  /** Optional shared era compatibility (e.g. Pre-TS & Post-TS Luffy / Zoro / Sanji) */
  compatibleFighters?: readonly FighterId[];
  goldPrice: number | null;
  diamondPrice: number;
  vipExclusive?: boolean;
  passTierUnlock?: number;
  referralMilestone?: number;
  previewBadgeColor: string;
  outfitKit?: OutfitKitId;
  arcLabel?: string;
  kitPieces?: string[];
  visualOverride: {
    outfitPrimaryHex?: number;
    outfitSecondaryHex?: number;
    accentHex?: number;
    auraOuterHex?: number;
    auraCoreHex?: number;
    vfxPrimaryHex?: number;
  } | null;
}

export const SKIN_CATALOG: readonly SkinCatalogEntry[] = [
  {
    id: 'skin_default',
    name: 'Nguyên Bản Đại Hải Trình',
    rarity: 'DEFAULT',
    targetFighter: 'ALL',
    goldPrice: 0,
    diamondPrice: 0,
    arcLabel: 'Nguyên Bản',
    previewBadgeColor: '#94a3b8',
    visualOverride: null,
  },
  {
    id: 'skin_wano_crimson',
    name: 'Chiến Bào Onigashima Đỏ Thẫm (Wano Quốc)',
    rarity: 'EPIC',
    targetFighter: 'usopp_snipe',
    compatibleFighters: ['usopp_snipe', 'franky_cyborg', 'brook_soul'],
    goldPrice: 4_500,
    diamondPrice: 180,
    outfitKit: 'wano_kimono',
    arcLabel: 'Arc Wano',
    kitPieces: ['Áo Haori Sóng Biển', 'Đai Lưng Shimenawa', 'Thước Giáp Samurai'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0x111827,
      accentHex: 0xfacc15,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xef4444,
    },
  },
  {
    id: 'skin_azure_cyber',
    name: 'Chiến Phục Tương Lai SSG (Egghead)',
    rarity: 'LEGENDARY',
    targetFighter: 'franky_cyborg',
    compatibleFighters: ['franky_cyborg', 'sanji', 'nami_storm', 'brook_soul', 'jinbe_tide'],
    goldPrice: 9_500,
    diamondPrice: 380,
    referralMilestone: 3,
    outfitKit: 'egghead_future',
    arcLabel: 'Arc Egghead',
    kitPieces: ['Kính Holo Tương Lai', 'Áo Giáp Photon', 'Giày Đẩy Đệm Khí'],
    previewBadgeColor: '#06b6d4',
    visualOverride: {
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x0284c7,
      accentHex: 0x22d3ee,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x22d3ee,
    },
  },
  {
    id: 'skin_summer_beach',
    name: 'Sơ Mi Nhiệt Đới Sabaody & East Blue',
    rarity: 'EPIC',
    targetFighter: 'nami_pre_ts',
    compatibleFighters: ['nami_pre_ts', 'luffy', 'usopp_sogeking', 'chopper_pre_ts', 'franky_pre_ts'],
    goldPrice: 4_800,
    diamondPrice: 190,
    outfitKit: 'summer_beach',
    arcLabel: 'Mùa Hè',
    kitPieces: ['Áo Sơ Mi Hoa Nhiệt Đới', 'Kính Râm Mùa Hè', 'Vòng Hoa & Phao Bơi'],
    previewBadgeColor: '#fb7185',
    visualOverride: {
      outfitPrimaryHex: 0x0ea5e9,
      outfitSecondaryHex: 0xfde047,
      accentHex: 0xf43f5e,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef9c3,
      vfxPrimaryHex: 0x0ea5e9,
    },
  },
  {
    id: 'skin_film_red',
    name: 'Film Red Concert · Băng Mũ Rơm',
    rarity: 'LEGENDARY',
    targetFighter: 'brook_soul',
    compatibleFighters: ['luffy_post_ts', 'brook_soul'],
    goldPrice: 8_800,
    diamondPrice: 350,
    outfitKit: 'film_red_coat',
    arcLabel: 'Film Red',
    kitPieces: ['Áo Khoác Đuôi Dài Đỏ Đen', 'Khăn Choàng Sân Khấu', 'Đai Vàng Ca Sĩ'],
    previewBadgeColor: '#e11d48',
    visualOverride: {
      outfitPrimaryHex: 0x881337,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xfbbf24,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfde047,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_dressrosa_lucy',
    name: 'Đấu Sĩ Lucy Đấu Trường Corrida (Dressrosa)',
    rarity: 'EPIC',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_lucy_dressrosa_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_lucy_dressrosa.jpg',
    goldPrice: 5_200,
    diamondPrice: 210,
    outfitKit: 'dressrosa_gladiator',
    arcLabel: 'Dressrosa',
    kitPieces: ['Mũ Đấu Sĩ Chùm Lông', 'Giáp Vai Đồng', 'Áo Choàng Đấu Trường'],
    previewBadgeColor: '#f59e0b',
    visualOverride: {
      outfitPrimaryHex: 0xb45309,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfbbf24,
      auraOuterHex: 0xd97706,
      auraCoreHex: 0xfef3c7,
      vfxPrimaryHex: 0xf59e0b,
    },
  },
  {
    id: 'skin_whole_cake_tux',
    name: 'Lễ Phục Tiệc Trà Whole Cake',
    rarity: 'EPIC',
    targetFighter: 'brook_soul',
    compatibleFighters: ['brook_soul', 'jinbe_tide'],
    goldPrice: 5_400,
    diamondPrice: 220,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Whole Cake',
    kitPieces: ['Mũ Phớt Chóp Cao', 'Nơ Bướm Lụa', 'Đuôi Áo Vest Hoàng Gia'],
    previewBadgeColor: '#ec4899',
    visualOverride: {
      outfitPrimaryHex: 0x4c0519,
      outfitSecondaryHex: 0x090d16,
      accentHex: 0xf472b6,
      auraOuterHex: 0xdb2777,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xec4899,
    },
  },
  {
    id: 'skin_winter_drum',
    name: 'Áo Khoác Tuyết Vương Quốc Drum',
    rarity: 'EPIC',
    targetFighter: 'luffy',
    compatibleFighters: ['luffy', 'zoro_pre_ts', 'sanji_pre_ts', 'nami_pre_ts', 'usopp_sogeking', 'chopper_pre_ts'],
    goldPrice: 4_600,
    diamondPrice: 185,
    outfitKit: 'winter_drum',
    arcLabel: 'Mùa Đông',
    kitPieces: ['Mũ Lông Cừu Tuyết', 'Khăn Len Quàng Cổ', 'Găng Tay Giữ Ấm'],
    previewBadgeColor: '#7dd3fc',
    visualOverride: {
      outfitPrimaryHex: 0x1d4ed8,
      outfitSecondaryHex: 0xf1f5f9,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x60a5fa,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_marineford_war',
    name: 'Chiến Y Đột Kích Tổng Bộ Marineford',
    rarity: 'LEGENDARY',
    targetFighter: 'luffy',
    compatibleFighters: ['luffy', 'jinbe_tide', 'marco_phoenix'],
    goldPrice: 7_800,
    diamondPrice: 310,
    outfitKit: 'marineford_war',
    arcLabel: 'Marineford',
    kitPieces: ['Băng Gạc Ngực Chiến Trường', 'Áo Choàng Rách Khói Lửa', 'Sẹo Chiến Tích'],
    previewBadgeColor: '#ea580c',
    visualOverride: {
      outfitPrimaryHex: 0x7c2d12,
      outfitSecondaryHex: 0x1c1917,
      accentHex: 0xfb923c,
      auraOuterHex: 0xea580c,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf97316,
    },
  },
  {
    id: 'skin_void_conqueror',
    name: 'Minh Vương Hắc Áo Bá Khí (Sabaody)',
    rarity: 'MYTHIC',
    targetFighter: 'rayleigh_dark',
    compatibleFighters: ['rayleigh_dark'],
    goldPrice: null,
    diamondPrice: 680,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Quần Đảo Sabaody',
    kitPieces: ['Áo Choàng Xám Minh Vương', 'Kiếm Bạc Hắc Lôi Bá Vương', 'Vòng Hào Quang Haki'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x1e1035,
      outfitSecondaryHex: 0x090212,
      accentHex: 0xe879f9,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf5d0fe,
      vfxPrimaryHex: 0xa855f7,
    },
  },
  {
    id: 'skin_golden_sovereign',
    name: 'Vua Hải Tặc Roger · Đại Bào Hoàng Kim (Pass Tier 30)',
    rarity: 'MYTHIC',
    targetFighter: 'roger_king',
    compatibleFighters: ['roger_king'],
    goldPrice: null,
    diamondPrice: 780,
    passTierUnlock: 30,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Laugh Tale · Vua Hải Tặc',
    kitPieces: ['Mũ Thuyền Trưởng Huyền Thoại', 'Áo Khoác Đô Đốc Hải Tặc Viền Vàng', 'Danh Kiếm Ace Hắc Kim'],
    previewBadgeColor: '#fbbf24',
    visualOverride: {
      outfitPrimaryHex: 0xf59e0b,
      outfitSecondaryHex: 0x1c1917,
      accentHex: 0xfef08a,
      auraOuterHex: 0xfbbf24,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },

  // ==================== CANON SABAODY -> ELBAF 3D ARC WARDROBE (GLB MODEL PATHS) ====================
  // ---------- LUFFY: COMPLETE SABAODY -> ELBAF CANON ARC WARDROBE ----------
  {
    id: 'skin_luffy_sabaody_return',
    name: 'Luffy · Tái Hợp Sabaody & Đảo Người Cá',
    rarity: 'EPIC',
    tier: 'SS',
    description:
      'Chiến y mở màn Tân Thế Giới sau 2 năm khổ luyện Haki cùng Vua Bóng Tối Rayleigh tại đảo Rusukaina: cardigan đỏ dài tay mở ngực lộ vết sẹo chữ X và đai lụa vàng.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_sabaody_return_v2.glb',
    previewImage: '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
    goldPrice: 24_000,
    diamondPrice: 720,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Tái Hợp Sabaody & Đảo Người Cá',
    kitPieces: ['Áo Cardigan Đỏ Dài Tay Tân Thế Giới', 'Đai Lụa Vàng Hông', 'Mũ Rơm Lịch Sử Shanks Trao'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0xdc2626,
      outfitSecondaryHex: 0x1d4ed8,
      accentHex: 0xfacc15,
      auraOuterHex: 0xef4444,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xfbbf24,
    },
  },
  {
    id: 'skin_luffy_punk_hazard',
    name: 'Luffy · Áo Choàng Tuyết Punk Hazard',
    rarity: 'EPIC',
    tier: 'SS',
    description:
      'Áo khoác choàng lông mùa đông kẻ sọc đỏ-vàng rực rỡ giữa vùng đất băng giá Punk Hazard, đánh dấu sự ra đời của Liên Minh Hải Tặc Luffy – Law.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_punk_hazard_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_punk_hazard.jpg',
    goldPrice: 26_000,
    diamondPrice: 780,
    outfitKit: 'winter_drum',
    arcLabel: 'Đảo Băng Lửa Punk Hazard',
    kitPieces: ['Áo Khoác Lông Sọc Đỏ-Vàng Chắn Tuyết', 'Mũ Trùm Lông Bắc Cực', 'Bốt Đi Tuyết Chống Hàn Khí'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0xb91c1c,
      outfitSecondaryHex: 0xfef08a,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x0ea5e9,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0xf97316,
    },
  },
  {
    id: 'skin_luffy_lucy_dressrosa',
    name: 'Luffy · Đấu Sĩ Lucy Hoa Hướng Dương (Dressrosa)',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Cải trang thành giác đấu sĩ bí ẩn số 0556 "Lucy" với sơ mi hoa hướng dương, mũ giáp Viking vàng, áo choàng đỏ và chòm râu trắng quyết đoạt lại Trái Mera Mera của Ace.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_lucy_dressrosa_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_lucy_dressrosa.jpg',
    goldPrice: 32_000,
    diamondPrice: 980,
    outfitKit: 'dressrosa_gladiator',
    arcLabel: 'Đấu Trường Corrida · Dressrosa',
    kitPieces: ['Mũ Sắt Giác Đấu Sĩ Vàng', 'Râu Giả Cải Trang Lucy', 'Áo Sơ Mi Hoa Hướng Dương & Áo Choàng Đỏ'],
    previewBadgeColor: '#f59e0b',
    visualOverride: {
      outfitPrimaryHex: 0xd97706,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xfef08a,
      auraOuterHex: 0xf59e0b,
      auraCoreHex: 0xfef9c3,
      vfxPrimaryHex: 0xfbbf24,
    },
  },
  {
    id: 'skin_luffy_whole_cake_suit',
    name: 'Luffy · Bố Già Mafia Totto Land (Whole Cake)',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Bộ vest đỏ huyết dụ phối mũ phớt đen và áo khoác choàng vai phong cách Bố Già Mafia khi Luffy liên thủ Bege đại náo Tiệc Trà Tứ Hoàng Big Mom đón Sanji trở về.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_whole_cake_suit_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_whole_cake_suit.jpg',
    goldPrice: 35_000,
    diamondPrice: 1_120,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Đảo Bánh Ngọt Whole Cake',
    kitPieces: ['Mũ Phớt Đen Bố Già Totto Land', 'Áo Vest Đỏ Rượu Chát & Hoa Hồng Ngực', 'Áo Khoác Mafia Choàng Vai'],
    previewBadgeColor: '#e11d48',
    visualOverride: {
      outfitPrimaryHex: 0x881337,
      outfitSecondaryHex: 0x090b10,
      accentHex: 0xf43f5e,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_luffy_luffytaro_yukata',
    name: 'Luffy · Kiếm Sĩ Luffytaro Wano Quốc',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Yukata đỏ hoa văn truyền thống Wano Quốc kèm thanh yêu đao Đệ Nhị Quỷ Triệt (Nidai Kitetsu) giắt hông khi hóa thân thành lãng khách Luffytaro bảo vệ bé Otama.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_wano_yukata_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_luffytaro_yukata.jpg',
    goldPrice: 36_000,
    diamondPrice: 1_160,
    outfitKit: 'wano_kimono',
    arcLabel: 'Wano Quốc · Kuri & Udon',
    kitPieces: ['Yukata Đỏ Chắp Vá Võ Sĩ Luffytaro', 'Yêu Đao Nidai Kitetsu Vỏ Tím', 'Đai Lưng Vải Vàng & Dép Rơm Zori'],
    previewBadgeColor: '#f97316',
    visualOverride: {
      outfitPrimaryHex: 0xc2410c,
      outfitSecondaryHex: 0x581c87,
      accentHex: 0xfacc15,
      auraOuterHex: 0xea580c,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf97316,
    },
  },
  {
    id: 'skin_luffy_onigashima_coat',
    name: 'Luffy · Áo Choàng Đen Tứ Hoàng Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Áo choàng thuyền trưởng đen tuyền khoác hờ trên vai cùng đai lưng tím-vàng uy nghi, khắc họa khoảnh khắc Luffy bước lên tầng thượng Onigashima đối đầu Tứ Hoàng Kaido & Big Mom.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_onigashima_cape.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
    goldPrice: null,
    diamondPrice: 1_680,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Wano · Đỉnh Onigashima',
    kitPieces: ['Áo Choàng Đen Khoác Vai Tứ Hoàng', 'Áo Cardigan Đỏ Mở Ngực', 'Đai Lưng Lụa Tím-Vàng'],
    previewBadgeColor: '#fbbf24',
    visualOverride: {
      outfitPrimaryHex: 0x111827,
      outfitSecondaryHex: 0xb91c1c,
      accentHex: 0xfacc15,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xfbbf24,
    },
  },
  {
    id: 'skin_luffy_egghead_astro',
    name: 'Luffy · Chiến Giáp Tương Lai SSG Egghead',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Trang phục công nghệ tương lai 500 năm của Tiến Sĩ Vegapunk với áo khoác hoodie đỏ-cam phát sáng, tai nghe liên lạc Holo và đôi ủng phản lực bay DOM Shoes.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_egghead_astro_v4.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_egghead_astro.jpg',
    goldPrice: null,
    diamondPrice: 1_780,
    outfitKit: 'egghead_future',
    arcLabel: 'Đảo Tương Lai Egghead',
    kitPieces: ['Áo Hoodie Tương Lai Vegapunk', 'Tai Nghe Liên Lạc Holo', 'Ủng Phản Lực DOM Shoes'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0xea580c,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0x22d3ee,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_luffy_elbaf_viking',
    name: 'Luffy · Chiến Binh Hải Tặc Viking Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Chiến giáp Viking Bắc Âu tại Vương Quốc Người Khổng Lồ Elbaf với mũ sừng chiến binh, áo choàng lông thú trắng-đỏ, giáp da nạm đồng và rìu chiến khổng lồ sau lưng.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_elbaf_viking_v4.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_elbaf_viking.jpg',
    goldPrice: null,
    diamondPrice: 1_980,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Vương Quốc Chiến Binh Elbaf',
    kitPieces: ['Mũ Sừng Chiến Binh Elbaf & Mũ Rơm', 'Áo Choàng Lông Sói Bắc Âu Đỏ Thẫm', 'Rìu Chiến Khổng Lồ & Đai Da Đồng'],
    previewBadgeColor: '#facc15',
    visualOverride: {
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      auraOuterHex: 0xf59e0b,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_luffy_white_fur_jacket',
    name: 'Luffy · Áo Khoác Lông Trắng',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Áo khoác trắng viền lông mở ngực, quần short đỏ viền lông, đai vàng và Mũ Rơm đeo sau lưng. Bộ đồ phiêu lưu mới của Thuyền Trưởng Mũ Rơm.',
    targetFighter: 'luffy_post_ts',
    compatibleFighters: ['luffy_post_ts', 'luffy'],
    modelPath: '/models/outfits/luffy_white_fur_jacket_v4.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_white_fur_jacket.jpg',
    goldPrice: null,
    diamondPrice: 1_480,
    outfitKit: 'egghead_future',
    arcLabel: 'Hành Trình Mới',
    kitPieces: ['Áo Khoác Lông Trắng', 'Quần Short Đỏ Viền Lông', 'Mũ Rơm Sau Lưng'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0xb91c1c,
      accentHex: 0xfacc15,
      auraOuterHex: 0xef4444,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_luffy_enies_captain',
    name: 'Thuyền Trưởng Lịch Lãm Strong World',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    targetFighter: 'luffy',
    compatibleFighters: ['luffy', 'luffy_post_ts'],
    modelPath: '/models/outfits/luffy_strong_world_suit_v3.glb',
    previewImage: '/assets/portraits/outfits/skin_luffy_enies_captain_v2.jpg',
    goldPrice: 30_000,
    diamondPrice: 960,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Strong World',
    kitPieces: ['Áo Vest Đen Mafia Hải Tặc', 'Cà Vạt Đỏ Thẫm', 'Áo Choàng Vai Đại Đội Trưởng'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xfacc15,
      auraOuterHex: 0xef4444,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xdc2626,
    },
  },

  // ---------- ZORO, SANJI, NAMI, ROBIN, LAW, BOA, SHANKS & LOKI CANON 3D OUTFITS ----------
  {
    id: 'skin_zoro_onigashima_coat',
    name: 'Zoro · Hắc Y Kiếm Hào Đột Kích Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Hắc y võ sĩ đạo thắt đai đỏ thẫm của Vua Địa Ngục Roronoa Zoro trong đêm đại chiến Onigashima, khi danh đao Enma bộc phát Haki Bá Vương quấn quanh tam kiếm.',
    targetFighter: 'zoro',
    compatibleFighters: ['zoro'],
    modelPath: '/models/outfits/zoro_onigashima_coat.glb',
    previewImage: '/assets/portraits/outfits/skin_zoro_onigashima_coat.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_580,
    outfitKit: 'wano_kimono',
    arcLabel: 'Đột Kích Onigashima',
    kitPieces: ['Hắc Y Choàng Dài Kiếm Hào', 'Đai Bụng Đỏ Thẫm Thắt Nơ', 'Tam Đao Enma Tỏa Hắc Hỏa'],
    previewBadgeColor: '#10b981',
    visualOverride: {
      outfitPrimaryHex: 0x090d16,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0x22c55e,
      auraOuterHex: 0x10b981,
      auraCoreHex: 0xa7f3d0,
      vfxPrimaryHex: 0x22c55e,
    },
  },
  {
    id: 'skin_zoro_egghead_ssg',
    name: 'Zoro · Chiến Giáp Hắc Vũ SSG Egghead',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Bộ chiến phục công nghệ cao SSG đen-vàng cổ dựng của Cánh Tay Phải Tứ Hoàng tại đảo Egghead, kết hợp ủng từ trường DOM Shoes khi giao chiến Lucci Thức Tỉnh và Ngũ Lão Tinh.',
    targetFighter: 'zoro',
    compatibleFighters: ['zoro'],
    modelPath: '/models/outfits/zoro_egghead_ssg.glb',
    goldPrice: null,
    diamondPrice: 1_780,
    outfitKit: 'egghead_future',
    arcLabel: 'Đảo Tương Lai Egghead',
    kitPieces: ['Áo Khoác Hắc Vũ SSG Cổ Dựng', 'Ủng Khóa Từ Trường DOM Shoes', 'Tam Kiếm Lục Hỏa Địa Ngục'],
    previewBadgeColor: '#22c55e',
    visualOverride: {
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0x16a34a,
      accentHex: 0xfacc15,
      auraOuterHex: 0x22c55e,
      auraCoreHex: 0xdcfce7,
      vfxPrimaryHex: 0x4ade80,
    },
  },
  {
    id: 'skin_zoro_elbaf_viking',
    name: 'Zoro · Kiếm Thánh Bắc Âu Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Giáp da chéo ngực phủ lông sói Bắc Âu, kính bảo hộ cổ điển và tam danh đao đeo hông của Kiếm Thánh Zoro khi đặt chân lên đại thụ Yggdrasil xứ Elbaf.',
    targetFighter: 'zoro',
    compatibleFighters: ['zoro'],
    modelPath: '/models/outfits/zoro_elbaf_viking.glb',
    previewImage: '/assets/portraits/outfits/skin_zoro_elbaf_viking.jpg',
    goldPrice: null,
    diamondPrice: 1_960,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Vương Quốc Chiến Binh Elbaf',
    kitPieces: ['Áo Choàng Lông Thú Bắc Âu Đen-Xanh', 'Kính Chiến Binh Elbaf & Đai Chéo Da', 'Tam Bảo Đao Quấn Chớp Đen Haki'],
    previewBadgeColor: '#4ade80',
    visualOverride: {
      outfitPrimaryHex: 0x14532d,
      outfitSecondaryHex: 0x1c1917,
      accentHex: 0xfbbf24,
      auraOuterHex: 0x10b981,
      auraCoreHex: 0xecfccb,
      vfxPrimaryHex: 0x22c55e,
    },
  },
  {
    id: 'skin_zoro_pre_ts_skypiea',
    name: 'Kiếm Sĩ Kính Bay Đảo Trời Skypiea',
    rarity: 'EPIC',
    tier: 'SS',
    targetFighter: 'zoro_pre_ts',
    compatibleFighters: ['zoro_pre_ts', 'zoro'],
    modelPath: '/models/outfits/zoro_skypiea_goggles.glb',
    goldPrice: 19_000,
    diamondPrice: 580,
    outfitKit: 'summer_beach',
    arcLabel: 'Arc Skypiea',
    kitPieces: ['Áo Ba Lỗ Xanh Navy Thợ Săn', 'Kính Phi Công Đảo Trời', 'Băng Tay Đen Chiến Đấu'],
    previewBadgeColor: '#4ade80',
    visualOverride: {
      outfitPrimaryHex: 0x1e3a8a,
      outfitSecondaryHex: 0x14532d,
      accentHex: 0xfacc15,
      auraOuterHex: 0x22c55e,
      auraCoreHex: 0xdcfce7,
      vfxPrimaryHex: 0x4ade80,
    },
  },
  {
    id: 'skin_sanji_stealth_black',
    name: 'Sanji · Chiến Giáp Tàng Hình Germa 66 Stealth Black',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Chiến giáp khoa học tối tân Raid Suit Số 3 "Stealth Black" của Vinsmoke với áo choàng chắn đạn, kính tàng hình quang học và ủng gia tốc phản lực trên không.',
    targetFighter: 'sanji',
    compatibleFighters: ['sanji'],
    modelPath: '/models/outfits/sanji_stealth_black.glb',
    previewImage: '/assets/portraits/outfits/skin_sanji_stealth_black.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'egghead_future',
    arcLabel: 'Raid Suit Số 3 · Wano',
    kitPieces: ['Áo Choàng Chắn Đạn Số 3', 'Mặt Nạ & Kính Tàng Hình Germa', 'Ủng Phản Lực Nổi Trên Không'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_sanji_whole_cake_suit',
    name: 'Sanji · Âu Phục Hoàng Gia Đảo Bánh Whole Cake',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Âu phục hoàng gia trắng tinh khôi phối áo choàng đỏ lộng lẫy của Chú Rể Vinsmoke Sanji tại Đảo Bánh Whole Cake, tôn vinh khí chất quý tộc Germa và ngọn lửa tình nghĩa Băng Mũ Rơm.',
    targetFighter: 'sanji',
    compatibleFighters: ['sanji'],
    modelPath: '/models/outfits/sanji_whole_cake_suit.glb',
    previewImage: '/assets/portraits/outfits/skin_sanji_whole_cake_suit.jpg?v=bd1',
    goldPrice: 28_000,
    diamondPrice: 880,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Đảo Bánh Whole Cake',
    kitPieces: [
      'Âu Phục Trắng Hoàng Gia Đảo Bánh',
      'Áo Choàng Đỏ Khoác Vai Quý Tộc',
      'Hoa Cài Ngực & Nơ Bướm Lễ Cưới Whole Cake',
    ],
    previewBadgeColor: '#f43f5e',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xfacc15,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf97316,
    },
  },
  {
    id: 'skin_sanji_onigashima_suit',
    name: 'Sanji · Hồng Rượu Hoàng Gia Onigashima',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Bộ âu phục đỏ rượu vang Burgundy phối sơ mi đen, cà vạt hồng đào và đôi găng tay da đen lịch lãm khi Sanji thức tỉnh Ma Thần Phong Cước Ifrit Jambe hạ gục Queen.',
    targetFighter: 'sanji',
    compatibleFighters: ['sanji'],
    modelPath: '/models/outfits/sanji_onigashima_suit.glb',
    previewImage: '/assets/portraits/sanji_anime_portrait_1796452152394.jpg',
    goldPrice: 34_000,
    diamondPrice: 1_120,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Đột Kích Onigashima',
    kitPieces: ['Âu Phục Đỏ Rượu Vang Hai Hàng Khuy', 'Găng Tay Da Đen Đầu Bếp Chiến Trường', 'Lửa Xanh Ma Thần Ifrit Jambe'],
    previewBadgeColor: '#f43f5e',
    visualOverride: {
      outfitPrimaryHex: 0x881337,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x0ea5e9,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_sanji_elbaf_viking',
    name: 'Sanji · Kỵ Sĩ Bắc Âu Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Áo choàng lông thú hoàng gia khoác lệch vai, giáp thắt lưng Viking khảm bạc và chiến y kỵ sĩ xứ Elbaf tôn vinh đôi chân rực lửa xanh của Đôi Cánh Vua Hải Tặc.',
    targetFighter: 'sanji',
    compatibleFighters: ['sanji'],
    modelPath: '/models/outfits/sanji_elbaf_viking.glb',
    goldPrice: null,
    diamondPrice: 1_920,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Vương Quốc Chiến Binh Elbaf',
    kitPieces: ['Áo Choàng Lông Thú Kỵ Sĩ Bắc Âu', 'Đai Lưng Khảm Cổ Ngữ Bạc', 'Ủng Chiến Giáp Lửa Xanh Bắc Cực'],
    previewBadgeColor: '#60a5fa',
    visualOverride: {
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      auraOuterHex: 0x3b82f6,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x60a5fa,
    },
  },
  {
    id: 'skin_sanji_wano_sangoro',
    name: 'Sanji · Tiệm Mì Soba Sangoro Hoa Đô Wano',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Y phục đầu bếp tiệm mì Ohako Soba của Sangoro tại Hoa Đô Wano với yukata đen thắt đai đỏ, khăn buộc đầu truyền thống và cước pháp Hỏa Cước rực cháy.',
    targetFighter: 'sanji',
    compatibleFighters: ['sanji'],
    modelPath: '/models/outfits/sanji_wano_sangoro.glb',
    previewImage: '/assets/portraits/outfits/skin_sanji_wano_sangoro.jpg?v=bd1',
    goldPrice: 32_000,
    diamondPrice: 980,
    outfitKit: 'wano_kimono',
    arcLabel: 'Hoa Đô Wano',
    kitPieces: [
      'Yukata Đầu Bếp Tiệm Mì Sangoro',
      'Đai Lưng Lụa Đỏ & Quần Hakama Wano',
      'Hào Quang Hỏa Cước Diable Jambe',
    ],
    previewBadgeColor: '#f59e0b',
    visualOverride: {
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xf59e0b,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef3c7,
      vfxPrimaryHex: 0xf59e0b,
    },
  },
  {
    id: 'skin_sanji_pre_ts_mr_prince',
    name: 'Mr. Prince Điệp Viên Cát Alabasta',
    rarity: 'EPIC',
    tier: 'SS',
    targetFighter: 'sanji_pre_ts',
    compatibleFighters: ['sanji_pre_ts', 'sanji'],
    modelPath: '/models/outfits/sanji_mr_prince.glb',
    goldPrice: 18_500,
    diamondPrice: 560,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Arc Alabasta',
    kitPieces: ['Kính Tròn Xanh Mr. Prince', 'Áo Choàng Sa Mạc Rainbase', 'Vest Đen Lịch Lãm Đông Hải'],
    previewBadgeColor: '#fb923c',
    visualOverride: {
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0xf59e0b,
      accentHex: 0x38bdf8,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef3c7,
      vfxPrimaryHex: 0xfb923c,
    },
  },
  {
    id: 'skin_nami_bikini_summer',
    name: 'Nami · Chiến Đấu Bikini Đảo Người Cá & Mùa Hè',
    rarity: 'MYTHIC',
    tier: 'SSS',
    description:
      'Trang phục kinh điển của Hoa Tiêu Nami ngày tái hợp Sabaody và Đảo Người Cá: bikini xanh ngọc trắng, quần jeans cạp thấp giắt gậy Sorcery Clima-Tact và Log Pose Tân Thế Giới.',
    targetFighter: 'nami_storm',
    compatibleFighters: ['nami_storm', 'nami_pre_ts'],
    modelPath: '/models/outfits/nami_bikini_summer.glb',
    previewImage: '/assets/portraits/outfits/skin_nami_bikini_summer.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_680,
    outfitKit: 'summer_beach',
    arcLabel: 'Đảo Người Cá & Mùa Hè',
    kitPieces: ['Bikini Xanh Ngọc Đảo Người Cá', 'Quần Jeans Cạp Thấp Log Pose', 'Gậy Clima-Tact Sét Vàng'],
    previewBadgeColor: '#22d3ee',
    visualOverride: {
      outfitPrimaryHex: 0x06b6d4,
      outfitSecondaryHex: 0x1d4ed8,
      accentHex: 0xfacc15,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef9c3,
      vfxPrimaryHex: 0x22d3ee,
    },
  },
  {
    id: 'skin_nami_kunoichi_wano',
    name: 'Nami · Kunoichi Onigashima Wano Quốc',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Y phục Kunoichi O-Nami xanh ngọc điểm hoa anh đào, thắt đai Obi đỏ rực cùng Thần Mây Sấm Sét Zeus hợp nhất bên trong gậy thời tiết tại chiến trường Onigashima.',
    targetFighter: 'nami_storm',
    compatibleFighters: ['nami_storm'],
    modelPath: '/models/outfits/nami_onigashima_kunoichi.glb',
    goldPrice: 28_000,
    diamondPrice: 880,
    outfitKit: 'wano_kimono',
    arcLabel: 'Đột Kích Onigashima',
    kitPieces: ['Y Phục Kunoichi Xanh Biển', 'Đai Lưng Lụa Đỏ Obi', 'Trâm Cài Tóc Hoa Anh Đào'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x7dd3fc,
      outfitSecondaryHex: 0xbe123c,
      accentHex: 0xfbbf24,
      auraOuterHex: 0x0ea5e9,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_nami_elbaf_valkyrie',
    name: 'Nami · Nữ Chiến Thần Valkyrie Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Chiến giáp Nữ Chiến Thần Valkyrie xứ Elbaf với vương miện cánh bạc, áo giáp kẻ caro thắt đai xích vàng, áo choàng lông thú và thanh kiếm Viking bên hông.',
    targetFighter: 'nami_storm',
    compatibleFighters: ['nami_storm'],
    modelPath: '/models/outfits/nami_elbaf_valkyrie.glb',
    previewImage: '/assets/portraits/outfits/skin_nami_elbaf_valkyrie.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Vương Quốc Chiến Binh Elbaf',
    kitPieces: ['Vương Miện Cánh Bạc Valkyrie', 'Áo Choàng Lông & Đai Xích Vàng Elbaf', 'Trượng Sấm Zeus & Kiếm Bắc Âu'],
    previewBadgeColor: '#fbbf24',
    visualOverride: {
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0xfacc15,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_nami_whole_cake_pink',
    name: 'Nami · Váy Lụa Hồng Rừng Quyến Rũ Whole Cake',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Bộ váy lụa hồng tiểu thư tinh tế của Hoa Tiêu Nami trong chiến dịch giải cứu Sanji tại Đảo Bánh Whole Cake, phối cùng Sorcery Clima-Tact và mây sét Zeus.',
    targetFighter: 'nami_storm',
    compatibleFighters: ['nami_storm'],
    modelPath: '/models/outfits/nami_whole_cake_pink.glb',
    previewImage: '/assets/portraits/outfits/skin_nami_whole_cake_pink.jpg?v=bd1',
    goldPrice: 30_000,
    diamondPrice: 960,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Đảo Bánh Whole Cake',
    kitPieces: [
      'Váy Lụa Hồng Whole Cake Island',
      'Giày Cao Gót & Vòng Tay Hoàng Kim',
      'Gậy Clima-Tact Chiêu Dụ Zeus',
    ],
    previewBadgeColor: '#f472b6',
    visualOverride: {
      outfitPrimaryHex: 0xec4899,
      outfitSecondaryHex: 0xfdf2f8,
      accentHex: 0xfacc15,
      auraOuterHex: 0xf472b6,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf472b6,
    },
  },
  {
    id: 'skin_robin_summer_resort',
    name: 'Robin · Bikini & Kính Râm Mùa Hè Dressrosa',
    rarity: 'MYTHIC',
    tier: 'SSS',
    description:
      'Phong cách nghỉ dưỡng quyến rũ của Nhà Khảo Cổ Nico Robin với bikini tím nhiệt đới, khăn sarong hoa văn cổ đại và kính râm thời thượng cài trên mái tóc đen huyền.',
    targetFighter: 'robin_bloom',
    compatibleFighters: ['robin_bloom'],
    modelPath: '/models/outfits/robin_summer_resort.glb',
    previewImage: '/assets/portraits/outfits/skin_robin_summer_resort.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_680,
    outfitKit: 'summer_beach',
    arcLabel: 'Mùa Hè Dressrosa',
    kitPieces: ['Bikini Tím Hoa Hồng Nhiệt Đới', 'Khăn Sarong Biển Dressrosa', 'Kính Râm Thời Thượng'],
    previewBadgeColor: '#e879f9',
    visualOverride: {
      outfitPrimaryHex: 0xa21caf,
      outfitSecondaryHex: 0xfdf4ff,
      accentHex: 0xf43f5e,
      auraOuterHex: 0xd946ef,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xe879f9,
    },
  },
  {
    id: 'skin_robin_wano_geisha',
    name: 'Robin · O-Robi Geisha Đảo Quỷ Wano',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Kimono trắng thêu hoa trà đỏ sang trọng của Geisha O-Robi thâm nhập dinh thự Tướng Quân Orochi trước khi khai nở Hóa Thân Ác Quỷ Demonio Fleur tại Onigashima.',
    targetFighter: 'robin_bloom',
    compatibleFighters: ['robin_bloom'],
    modelPath: '/models/outfits/robin_wano_geisha.glb',
    goldPrice: 26_000,
    diamondPrice: 840,
    outfitKit: 'wano_kimono',
    arcLabel: 'Arc Wano',
    kitPieces: ['Kimono Trắng Hoa Trà Đỏ', 'Quạt Giấy Nghệ Nhân', 'Trâm Cài Oiran Vàng'],
    previewBadgeColor: '#c084fc',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x9f1239,
      accentHex: 0xfacc15,
      auraOuterHex: 0xa855f7,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xc084fc,
    },
  },
  {
    id: 'skin_robin_elbaf_scholar',
    name: 'Robin · Học Giả Cổ Ngữ Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Trang phục Học Giả Cổ Ngữ Bắc Âu tại Thư Viện Cú Mèo Elbaf kết hợp kiểu tóc mái bằng hoài niệm thời tiền Time-Skip khi Robin xúc động đoàn tụ Jaguar D. Saul.',
    targetFighter: 'robin_bloom',
    compatibleFighters: ['robin_bloom'],
    modelPath: '/models/outfits/robin_elbaf_scholar.glb',
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'winter_drum',
    arcLabel: 'Thư Viện Cú Mèo Elbaf',
    kitPieces: ['Áo Choàng Lông Học Giả Ohara – Elbaf', 'Kiểu Tóc Mái Bằng Ký Ức Saul', 'Sách Cổ Ngữ Thế Kỷ Trống'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x4c1d95,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xf472b6,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf5d0fe,
      vfxPrimaryHex: 0xc084fc,
    },
  },
  {
    id: 'skin_robin_demonio_armor',
    name: 'Robin · Hóa Thân Ác Quỷ Demonio Fleur Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Hình thái thức tỉnh tối thượng Demonio Fleur của Nico Robin tại Onigashima với đôi cánh dơi khổng lồ, sừng quỷ và chiến giáp hắc ám nghiền nát Black Maria.',
    targetFighter: 'robin_bloom',
    compatibleFighters: ['robin_bloom'],
    modelPath: '/models/outfits/robin_demonio_armor.glb',
    previewImage: '/assets/portraits/outfits/skin_robin_demonio_armor.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_980,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Đột Kích Onigashima',
    kitPieces: [
      'Đôi Cánh Dơi Khổng Lồ Demonio Fleur',
      'Chiến Giáp Hắc Ám & Sừng Quỷ Onigashima',
      'Hào Quang Hoa Đỏ Tử Thần',
    ],
    previewBadgeColor: '#e11d48',
    visualOverride: {
      outfitPrimaryHex: 0x3b0764,
      outfitSecondaryHex: 0x881337,
      accentHex: 0xf43f5e,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_law_onigashima_cloak',
    name: 'Law · Áo Choàng Lông Vũ Liên Minh Onigashima',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Áo choàng lông vũ đen-vàng tưởng nhớ ân nhân Corazon khoác ngoài hoodie vàng Heart Pirates, khi Bác Sĩ Tử Thần thức tỉnh K-ROOM đánh bại Tứ Hoàng Big Mom.',
    targetFighter: 'law_surgeon',
    compatibleFighters: ['law_surgeon'],
    modelPath: '/models/outfits/law_onigashima_cloak.glb',
    previewImage: '/assets/portraits/outfits/skin_law_onigashima_cloak.jpg?v=bd1',
    goldPrice: 34_000,
    diamondPrice: 1_120,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Liên Minh Onigashima',
    kitPieces: ['Áo Choàng Lông Đen Vàng Corazon', 'Mũ Lông Đốm Tuyết Bắc Hải', 'Thanh Đại Đao Kikoku Bọc ROOM'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0xeab308,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_law_punk_hazard_coat',
    name: 'Law · Áo Choàng Thất Vũ Hải Punk Hazard',
    rarity: 'MYTHIC',
    tier: 'SSS',
    description:
      'Áo khoác dạ đen dài chấm gót in huy hiệu Hải Tặc Trái Tim cùng mũ lông đốm Bắc Hải và đại đao Kikoku từng chém đôi cả dãy núi băng Punk Hazard.',
    targetFighter: 'law_surgeon',
    compatibleFighters: ['law_surgeon'],
    modelPath: '/models/outfits/law_punk_hazard_coat.glb',
    goldPrice: null,
    diamondPrice: 1_520,
    outfitKit: 'winter_drum',
    arcLabel: 'Punk Hazard',
    kitPieces: ['Áo Dài Đen Huy Hiệu Trái Tim', 'Mũ Lông Trắng Tuyết Lạnh', 'Hào Quang Phẫu Thuật Tím Xanh'],
    previewBadgeColor: '#06b6d4',
    visualOverride: {
      outfitPrimaryHex: 0x090d16,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0x22d3ee,
      auraOuterHex: 0x06b6d4,
      auraCoreHex: 0xf0f9ff,
      vfxPrimaryHex: 0x22d3ee,
    },
  },
  {
    id: 'skin_boa_summer_empress',
    name: 'Boa Hancock · Nữ Đế Bikini Hoàng Kim Amazon Lily',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Bikini lụa đỏ thêu kim tuyến hoàng kim cùng khuyên tai Xà Vương và khăn voan lộng lẫy của Nữ Hoàng Hải Tặc Boa Hancock trên bờ biển Calm Belt.',
    targetFighter: 'boa_empress',
    compatibleFighters: ['boa_empress'],
    modelPath: '/models/outfits/boa_summer_empress.glb',
    previewImage: '/assets/portraits/outfits/skin_boa_summer_empress.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_980,
    outfitKit: 'summer_beach',
    arcLabel: 'Amazon Lily Mùa Hè',
    kitPieces: ['Bikini Lụa Đỏ Viền Hoàng Kim', 'Khăn Choàng Voan Nữ Đế', 'Khuyên Tai Xà Vương Vàng'],
    previewBadgeColor: '#fb7185',
    visualOverride: {
      outfitPrimaryHex: 0xe11d48,
      outfitSecondaryHex: 0xfacc15,
      accentHex: 0xfef08a,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfef9c3,
      vfxPrimaryHex: 0xfb7185,
    },
  },
  {
    id: 'skin_boa_amazon_purple',
    name: 'Boa Hancock · Sườn Xám Tím Amazon Lily & Salome',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Lễ phục Sườn Xám xẻ tà tím hoàng gia thêu quốc huy Cửu Xà Kuja kèm đại xà vương Salome uốn lượn hộ vệ quanh thân Nữ Đế tại chiến trường Marineford.',
    targetFighter: 'boa_empress',
    compatibleFighters: ['boa_empress'],
    modelPath: '/models/outfits/boa_amazon_purple.glb',
    goldPrice: null,
    diamondPrice: 2_080,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Cửu Xà Quốc & Marineford',
    kitPieces: ['Sườn Xám Tím Hoàng Gia Amazon Lily', 'Đại Xà Vương Salome Đội Đầu Lâu', 'Áo Choàng Trắng Thất Vũ Hải Kuja'],
    previewBadgeColor: '#ec4899',
    visualOverride: {
      outfitPrimaryHex: 0x7e22ce,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      auraOuterHex: 0xec4899,
      auraCoreHex: 0xfdf2f8,
      vfxPrimaryHex: 0xf472b6,
    },
  },
  {
    id: 'skin_boa_stampede_gown',
    name: 'Nữ Đế Boa Lễ Phục Tím Stampede',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    targetFighter: 'boa_empress',
    compatibleFighters: ['boa_empress'],
    modelPath: '/models/outfits/boa_stampede_gown.glb',
    previewImage: '/assets/portraits/outfits/skin_boa_stampede_gown.jpg?v=bd1',
    goldPrice: 32_000,
    diamondPrice: 980,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Stampede',
    kitPieces: ['Sườn Xám Xẻ Tà Tím Thẫm', 'Áo Choàng Lông Trắng Kuja', 'Vương Miện Xà Hoàng'],
    previewBadgeColor: '#f43f5e',
    visualOverride: {
      outfitPrimaryHex: 0x6b21a8,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfbbf24,
      auraOuterHex: 0xec4899,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_shanks_elbaf_cape',
    name: 'Shanks · Hoàng Đế Tóc Đỏ Bến Cảng Elbaf',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Áo choàng đen bá vương tung bay trước gió biển Elbaf, sơ mi trắng phanh ngực và danh kiếm Gryphon bộc phát Kamusari hủy diệt toàn bộ hạm đội Kid trong một nhát chém.',
    targetFighter: 'shanks_crimson',
    compatibleFighters: ['shanks_crimson'],
    modelPath: '/models/outfits/shanks_elbaf_cape.glb',
    previewImage: '/assets/portraits/outfits/skin_shanks_elbaf_cape.jpg?v=bd2',
    goldPrice: null,
    diamondPrice: 2_280,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Bến Cảng Hoàng Gia Elbaf',
    kitPieces: ['Áo Choàng Đen Tứ Hoàng Bến Cảng Elbaf', 'Quần Hoa Viễn Chinh & Dép Hải Tặc', 'Danh Kiếm Gryphon Tụ Chớp Đỏ Kamusari'],
    previewBadgeColor: '#dc2626',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xf59e0b,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xef4444,
    },
  },
  {
    id: 'skin_loki_golden_jotun',
    name: 'Loki Elbaf · Hoàng Kim Cổ Tộc Chiến Vương',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Chiến giáp Hoàng Kim Cổ Tộc Jotun của Hoàng Tử Nguyền Rủa Loki dưới gốc cây thế giới Yggdrasil: mũ sừng khổng lồ mạ vàng, băng mắt cổ ngữ và thần chùy sấm sét Ragnir.',
    targetFighter: 'loki_elbaf',
    compatibleFighters: ['loki_elbaf'],
    modelPath: '/models/outfits/loki_golden_jotun.glb',
    goldPrice: null,
    diamondPrice: 2_380,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Minh Giới Vương Quốc Elbaf',
    kitPieces: ['Mũ Sừng Hoàng Kim Cổ Tộc Jotun', 'Xiềng Xích Hải Lâu Thạch Dát Vàng', 'Thần Chùy Hắc Lôi Ragnir'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0xf59e0b,
      outfitSecondaryHex: 0x3b0764,
      accentHex: 0xfef08a,
      auraOuterHex: 0xa855f7,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xc084fc,
    },
  },

  // ==================== EPIC / LEGENDARY / MYTHIC 3D OUTFITS FOR NEW HEROES ====================
  {
    id: 'skin_enel_moon_emperor',
    name: 'Lôi Đế Vương Quốc Mặt Trăng Fairy Vearth',
    rarity: 'MYTHIC',
    targetFighter: 'enel_god',
    compatibleFighters: ['enel_god'],
    modelPath: '/models/outfits/enel_moon_emperor.glb',
    goldPrice: null,
    diamondPrice: 1_780,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Fairy Vearth',
    kitPieces: ['Vòng Trống Lôi Thần Bạch Kim', 'Áo Choàng Đế Vương Mặt Trăng', 'Trượng Hoàng Kim Nonosama'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x0284c7,
      accentHex: 0xfacc15,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0x60a5fa,
    },
  },
  {
    id: 'skin_enel_skypiea_gold',
    name: 'Chúa Trời Hoàng Kim Đền Thượng Skypiea',
    rarity: 'EPIC',
    targetFighter: 'enel_god',
    compatibleFighters: ['enel_god'],
    modelPath: '/models/outfits/enel_skypiea_gold.glb',
    goldPrice: 24_000,
    diamondPrice: 760,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Đảo Trời Skypiea',
    kitPieces: ['Khăn Trùm Đầu Trắng Chúa Trời', 'Quần Thụng Cam Hoa Văn Shandora', 'Vòng Vàng Cổ Tay Đúc Nóng'],
    previewBadgeColor: '#facc15',
    visualOverride: {
      outfitPrimaryHex: 0xf59e0b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0x38bdf8,
      auraOuterHex: 0xfacc15,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0xfde047,
    },
  },
  {
    id: 'skin_katakuri_crimson_biker',
    name: 'Chiến Thần Da Thuộc Gai Tím Bá Vương',
    rarity: 'MYTHIC',
    targetFighter: 'katakuri_mochi',
    compatibleFighters: ['katakuri_mochi'],
    modelPath: '/models/outfits/katakuri_crimson_biker.glb',
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Thế Giới Gương',
    kitPieces: ['Giáp Vai Đinh Nhọn Hắc Kim', 'Hình Xăm Cánh Dơi Đỏ Lộ Ngực', 'Đinh Ba Mogura Quấn Haki Đỏ-Đen'],
    previewBadgeColor: '#e11d48',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0x881337,
      accentHex: 0xf43f5e,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_katakuri_tea_party',
    name: 'Tư Lệnh Tiệc Trà Khăn Lông Trắng',
    rarity: 'EPIC',
    targetFighter: 'katakuri_mochi',
    compatibleFighters: ['katakuri_mochi'],
    modelPath: '/models/outfits/katakuri_tea_party.glb',
    goldPrice: 26_000,
    diamondPrice: 820,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Whole Cake Island',
    kitPieces: ['Khăn Choàng Lông Trắng Che Miệng', 'Găng Tay Da Tư Lệnh Ngọt', 'Ủng Chiến Binh Cựa Sắt'],
    previewBadgeColor: '#f472b6',
    visualOverride: {
      outfitPrimaryHex: 0x3b0764,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xec4899,
      auraOuterHex: 0xdb2777,
      auraCoreHex: 0xfdf2f8,
      vfxPrimaryHex: 0xf472b6,
    },
  },
  {
    id: 'skin_chopper_samurai_armor',
    name: 'Chiến Giáp Võ Sĩ Chopperemon Wano',
    rarity: 'MYTHIC',
    targetFighter: 'chopper_monster',
    compatibleFighters: ['chopper_monster'],
    modelPath: '/models/outfits/chopper_samurai_armor.glb',
    goldPrice: null,
    diamondPrice: 1_380,
    outfitKit: 'wano_kimono',
    arcLabel: 'Arc Wano',
    kitPieces: ['Mũ Giáp Sừng Vàng Kabuto', 'Giáp Lụa Xanh Lá Ninja Chopperemon', 'Hào Quang Hoa Anh Đào Drum'],
    previewBadgeColor: '#fb7185',
    visualOverride: {
      outfitPrimaryHex: 0x15803d,
      outfitSecondaryHex: 0xdc2626,
      accentHex: 0xfacc15,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xfb7185,
    },
  },
  {
    id: 'skin_chopper_egghead_astro',
    name: 'Bác Sĩ Tương Lai Phi Hành Gia Egghead',
    rarity: 'EPIC',
    targetFighter: 'chopper_monster',
    compatibleFighters: ['chopper_monster'],
    modelPath: '/models/outfits/chopper_egghead_astro.glb',
    goldPrice: 18_000,
    diamondPrice: 560,
    outfitKit: 'egghead_future',
    arcLabel: 'Đảo Egghead',
    kitPieces: ['Mũ Bảo Hộ Sừng Holo Hồng', 'Áo Khoác Phòng Thí Nghiệm Vegapunk', 'Ba Lô Y Tế Phản Lực'],
    previewBadgeColor: '#f472b6',
    visualOverride: {
      outfitPrimaryHex: 0xec4899,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xf472b6,
    },
  },
  {
    id: 'skin_chopper_wano_monster',
    name: 'Chopper · Quái Thú Khổng Lồ Monster Point Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Hình thái Quái Thú Monster Point cường hóa từ Rumble Ball 30 phút của Chopperemon tại chiến trường Onigashima với gạc sừng khổng lồ và áo choàng Wano tả xung hữu đột.',
    targetFighter: 'chopper_monster',
    compatibleFighters: ['chopper_monster'],
    modelPath: '/models/outfits/chopper_wano_monster.glb',
    previewImage: '/assets/portraits/outfits/skin_chopper_wano_monster.jpg?v=bd1',
    goldPrice: null,
    diamondPrice: 1_780,
    outfitKit: 'wano_kimono',
    arcLabel: 'Đột Kích Onigashima',
    kitPieces: [
      'Hình Thái Monster Point Khổng Lồ Wano',
      'Mũ Hồng Chopperemon & Gạc Sừng Bá Vương',
      'Bàn Tay Khắc Ấn Hoa Anh Đào Kokutei',
    ],
    previewBadgeColor: '#fb7185',
    visualOverride: {
      outfitPrimaryHex: 0x7c2d12,
      outfitSecondaryHex: 0xe11d48,
      accentHex: 0xf472b6,
      auraOuterHex: 0xf43f5e,
      auraCoreHex: 0xfce7f3,
      vfxPrimaryHex: 0xfb7185,
    },
  },
  {
    id: 'skin_fujitora_nebula_admiral',
    name: 'Đại Đô Đốc Áo Choàng Tinh Vân Vũ Trụ',
    rarity: 'MYTHIC',
    targetFighter: 'fujitora_gravity',
    compatibleFighters: ['fujitora_gravity'],
    modelPath: '/models/outfits/fujitora_nebula_admiral.glb',
    goldPrice: null,
    diamondPrice: 1_820,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Thánh Địa Mary Geoise',
    kitPieces: ['Áo Choàng Công Lý Thêu Tinh Vân', 'Trượng Đao Hắc Kim Yakuza', 'Vòng Vẫn Thạch Bay Quanh Thân'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x3b0764,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xf3e8ff,
      vfxPrimaryHex: 0xc084fc,
    },
  },
  {
    id: 'skin_fujitora_dressrosa_yukata',
    name: 'Kiếm Khách Mù Lãng Tử Dressrosa',
    rarity: 'EPIC',
    targetFighter: 'fujitora_gravity',
    compatibleFighters: ['fujitora_gravity'],
    modelPath: '/models/outfits/fujitora_dressrosa_yukata.glb',
    goldPrice: 25_000,
    diamondPrice: 780,
    outfitKit: 'wano_kimono',
    arcLabel: 'Arc Dressrosa',
    kitPieces: ['Yukata Tím Trầm Lãng Khách', 'Băng Cổ Tay Quấn Vải Trắng', 'Guốc Gỗ Geta Truyền Thống'],
    previewBadgeColor: '#c084fc',
    visualOverride: {
      outfitPrimaryHex: 0x6b21a8,
      outfitSecondaryHex: 0x1e1b4b,
      accentHex: 0xe9d5ff,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0xf5d0fe,
      vfxPrimaryHex: 0xa855f7,
    },
  },
  {
    id: 'skin_magellan_crimson_warden',
    name: 'Diêm Vương Độc Long Kinjite Đỏ Thẫm',
    rarity: 'MYTHIC',
    targetFighter: 'magellan_venom',
    compatibleFighters: ['magellan_venom'],
    modelPath: '/models/outfits/magellan_crimson_warden.glb',
    goldPrice: null,
    diamondPrice: 1_680,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Tầng 6 Vĩnh Ngục',
    kitPieces: ['Đôi Cánh Quỷ Đỏ Rực Kinjite', 'Sừng Ác Ma Bọc Kịch Độc', 'Quân Phục Ngục Trưởng Đen Viền Vàng'],
    previewBadgeColor: '#e11d48',
    visualOverride: {
      outfitPrimaryHex: 0x7f1d1d,
      outfitSecondaryHex: 0x090b10,
      accentHex: 0xf43f5e,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfda4af,
      vfxPrimaryHex: 0xe11d48,
    },
  },
  {
    id: 'skin_magellan_iron_warden',
    name: 'Thiết Giáp Ngục Trưởng Impel Down',
    rarity: 'EPIC',
    targetFighter: 'magellan_venom',
    compatibleFighters: ['magellan_venom'],
    modelPath: '/models/outfits/magellan_iron_warden.glb',
    goldPrice: 23_000,
    diamondPrice: 720,
    outfitKit: 'marineford_war',
    arcLabel: 'Đại Ngục Impel Down',
    kitPieces: ['Cầu Vai Đầu Lâu Hải Quân Ngục Tối', 'Áo Khoác Da Chống Axit', 'Xiềng Xích Hải Lâu Thạch'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x1e1b4b,
      outfitSecondaryHex: 0x581c87,
      accentHex: 0xc084fc,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xe9d5ff,
      vfxPrimaryHex: 0xa855f7,
    },
  },
  {
    id: 'skin_sengoku_golden_nirvana',
    name: 'Phật Tổ Niết Bàn Giáp Hoàng Kim',
    rarity: 'MYTHIC',
    targetFighter: 'sengoku_buddha',
    compatibleFighters: ['sengoku_buddha'],
    modelPath: '/models/outfits/sengoku_golden_nirvana.glb',
    goldPrice: null,
    diamondPrice: 1_980,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Tổng Bộ Marineford',
    kitPieces: ['Vòng Hào Quang Chín Mặt Trời', 'Áo Choàng Thủy Sư Đô Đốc Dát Vàng', 'Chuỗi Tràng Hạt Hoàng Kim'],
    previewBadgeColor: '#fbbf24',
    visualOverride: {
      outfitPrimaryHex: 0xf59e0b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfef08a,
      auraOuterHex: 0xfbbf24,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_sengoku_prime_admiral',
    name: 'Đô Đốc Sengoku Thời Hoàng Kim Edd War',
    rarity: 'LEGENDARY',
    targetFighter: 'sengoku_buddha',
    compatibleFighters: ['sengoku_buddha'],
    modelPath: '/models/outfits/sengoku_prime_admiral.glb',
    goldPrice: 36_000,
    diamondPrice: 1_160,
    outfitKit: 'marineford_war',
    arcLabel: 'Kỷ Nguyên Roger & Garp',
    kitPieces: ['Lễ Phục Đen Đô Đốc Thời Trẻ', 'Mũ Hải Quân Chim Hải Âu', 'Găng Tay Chiến Lược Haki Đen'],
    previewBadgeColor: '#f59e0b',
    visualOverride: {
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfbbf24,
      auraOuterHex: 0xd97706,
      auraCoreHex: 0xfef3c7,
      vfxPrimaryHex: 0xf59e0b,
    },
  },
  {
    id: 'skin_ace_wano_ronin',
    name: 'Hỏa Quyền Du Hiệp Nón Trúc Wano',
    rarity: 'MYTHIC',
    targetFighter: 'ace_flame',
    compatibleFighters: ['ace_flame'],
    modelPath: '/models/outfits/ace_wano_ronin.glb',
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'wano_kimono',
    arcLabel: 'Ký Ức Làng Amigasa',
    kitPieces: ['Nón Trúc Đan Tay Kasa Đỏ', 'Áo Haori Lửa Xoáy Hiken', 'Vòng Cổ Hạt Đỏ & Dao Găm Hải Tặc'],
    previewBadgeColor: '#f97316',
    visualOverride: {
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0x18181b,
      accentHex: 0xfacc15,
      auraOuterHex: 0xf97316,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xef4444,
    },
  },
  {
    id: 'skin_ace_alabasta_cloak',
    name: 'Lữ Khách Sa Mạc Áo Choàng Alabasta',
    rarity: 'EPIC',
    targetFighter: 'ace_flame',
    compatibleFighters: ['ace_flame'],
    modelPath: '/models/outfits/ace_alabasta_cloak.glb',
    goldPrice: 25_000,
    diamondPrice: 790,
    outfitKit: 'dressrosa_gladiator',
    arcLabel: 'Arc Alabasta',
    kitPieces: ['Áo Choàng Trắng Chắn Bão Cát', 'Mũ Cao Bồi Cam Biểu Tượng Cười-Buồn', 'Đai Lưng Chữ A Bạc'],
    previewBadgeColor: '#fb923c',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0xc2410c,
      accentHex: 0xfbbf24,
      auraOuterHex: 0xea580c,
      auraCoreHex: 0xfef3c7,
      vfxPrimaryHex: 0xf97316,
    },
  },
  {
    id: 'skin_blackbeard_hachinosu_king',
    name: 'Bá Chúa Đảo Hải Tặc Hachinosu',
    rarity: 'MYTHIC',
    targetFighter: 'blackbeard_dark',
    compatibleFighters: ['blackbeard_dark'],
    modelPath: '/models/outfits/blackbeard_hachinosu_king.glb',
    previewImage: '/assets/portraits/outfits/skin_blackbeard_hachinosu_king.jpg?v=bd2',
    goldPrice: null,
    diamondPrice: 2_180,
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Đảo Hải Tặc Hachinosu',
    kitPieces: ['Mũ Ba Góc Đính Lông Vũ Tứ Hoàng', 'Áo Khoác Lông Thú Đen Viền Vàng', 'Mười Chiếc Nhẫn Bảo Ngọc Cướp Biển'],
    previewBadgeColor: '#9333ea',
    visualOverride: {
      outfitPrimaryHex: 0x1e1035,
      outfitSecondaryHex: 0xb91c1c,
      accentHex: 0xfacc15,
      auraOuterHex: 0x7e22ce,
      auraCoreHex: 0x38bdf8,
      vfxPrimaryHex: 0x9333ea,
    },
  },
  {
    id: 'skin_blackbeard_marineford_coat',
    name: 'Thuyền Trưởng Áo Choàng Đen Marineford',
    rarity: 'LEGENDARY',
    targetFighter: 'blackbeard_dark',
    compatibleFighters: ['blackbeard_dark'],
    modelPath: '/models/outfits/blackbeard_marineford_coat.glb',
    goldPrice: 38_000,
    diamondPrice: 1_220,
    outfitKit: 'marineford_war',
    arcLabel: 'Đỉnh Chiến Marineford',
    kitPieces: ['Áo Choàng Thuyền Trưởng Đen Tuyền', 'Ba Khẩu Súng Ngắn Giắt Đai Đỏ', 'Quả Cầu Chấn Động & Khói Đen Yami'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xfbbf24,
      auraOuterHex: 0x581c87,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0xa855f7,
    },
  },
  {
    id: 'skin_blackbeard_pre_ts_marineford',
    name: 'Râu Đen · Áo Đỏ Jaya & Đỉnh Chiến Marineford (Trước TS)',
    rarity: 'EPIC',
    tier: 'SS',
    description:
      'Trang phục kinh điển của Marshall D. Teach trước Time-Skip từ Đảo Trời Jaya đến Tổng Bộ Marineford: sơ mi trắng mở ngực, đai lụa đỏ giắt ba khẩu súng đá lửa và khăn trùm đầu đen.',
    targetFighter: 'blackbeard_dark',
    compatibleFighters: ['blackbeard_dark'],
    modelPath: '/models/outfits/blackbeard_pre_ts.glb',
    previewImage: '/assets/portraits/blackbeard_dark.jpg',
    goldPrice: 24_000,
    diamondPrice: 760,
    outfitKit: 'marineford_war',
    arcLabel: 'Marineford',
    kitPieces: ['Sơ Mi Trắng Mở Ngực Đai Đỏ Jaya', 'Ba Khẩu Súng Đá Lửa & Chuỗi Hạt', 'Khăn Trùm Đầu Đen Hải Tặc Teach'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0x991b1b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfacc15,
      auraOuterHex: 0x581c87,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xa855f7,
    },
  },

  // ==================== STRICT CANON SKINS: SENGOKU, USOPP, ROBIN, ADMIRALS & YONKO ====================
  {
    id: 'skin_sengoku_post_ts_inspector',
    name: 'Sengoku · Tổng Thanh Tra Hải Quân (Tóc Bạc · Áo Hoa)',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Diện mạo thanh thản hậu Time-Skip của Cựu Thủy Sư Đô Đốc Sengoku tại Dressrosa: mái tóc bạc trắng, áo sơ mi hoa nhiệt đới xanh trời và áo choàng Công Lý Tổng Thanh Tra.',
    targetFighter: 'sengoku_buddha',
    compatibleFighters: ['sengoku_buddha'],
    previewImage: '/assets/portraits/sengoku_buddha.jpg',
    goldPrice: 32_000,
    diamondPrice: 980,
    outfitKit: 'marineford_war',
    arcLabel: 'Hậu Time-Skip · Dressrosa',
    kitPieces: ['Áo Sơ Mi Hoa Nhiệt Đới Xanh Trời', 'Áo Choàng Công Lý Tổng Thanh Tra', 'Tóc Bạc & Chòm Râu Tết Hậu TS'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x0ea5e9,
      outfitSecondaryHex: 0xe2e8f0,
      accentHex: 0x38bdf8,
      auraOuterHex: 0xfacc15,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_usopp_egghead_ssg',
    name: 'Usopp · Chiến Giáp Xạ Thủ SSG Egghead',
    rarity: 'MYTHIC',
    tier: 'SSS',
    description:
      'Trang phục khoa học tương lai của Thần Bắn Tỉa Usopp tại Đảo Egghead với áo khoác SSG chống đạn, kính ngắm Holo Vegapunk và đôi ủng DOM Shoes.',
    targetFighter: 'usopp_snipe',
    compatibleFighters: ['usopp_snipe'],
    modelPath: '/models/outfits/usopp_egghead_ssg.glb',
    goldPrice: null,
    diamondPrice: 1_580,
    outfitKit: 'egghead_future',
    arcLabel: 'Đảo Tương Lai Egghead',
    kitPieces: ['Áo Khoác Xạ Thủ SSG Vegapunk', 'Kính Bắn Tỉa Holo Quan Sát', 'Ủng Phản Lực DOM Shoes'],
    previewBadgeColor: '#84cc16',
    visualOverride: {
      outfitPrimaryHex: 0x65a30d,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xfacc15,
      auraOuterHex: 0x84cc16,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xa3e635,
    },
  },
  {
    id: 'skin_robin_holiday_violet',
    name: 'Nico Robin · Kỳ Nghỉ Tím Hoàng Gia Sabaody',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Trang phục tái hợp kinh điển của Nico Robin tại Quần Đảo Sabaody & Đảo Người Cá: áo khoác gile da xanh-tím mở vai, váy hồng thướt tha và kính râm cài tóc.',
    targetFighter: 'robin_bloom',
    compatibleFighters: ['robin_bloom'],
    modelPath: '/models/outfits/robin_holiday_violet.glb',
    goldPrice: 28_000,
    diamondPrice: 880,
    outfitKit: 'summer_beach',
    arcLabel: 'Tái Hợp Sabaody & Đảo Người Cá',
    kitPieces: ['Áo Gile Tím Hoàng Gia Sabaody', 'Váy Lụa Hồng Hoa Văn Cổ Điển', 'Kính Râm Cài Tóc Đen Huyền'],
    previewBadgeColor: '#c084fc',
    visualOverride: {
      outfitPrimaryHex: 0x7e22ce,
      outfitSecondaryHex: 0xf43f5e,
      accentHex: 0xe879f9,
      auraOuterHex: 0xa855f7,
      auraCoreHex: 0xf5d0fe,
      vfxPrimaryHex: 0xc084fc,
    },
  },
  {
    id: 'skin_akainu_fleet_admiral_white',
    name: 'Thủy Sư Đô Đốc Sakazuki · Âu Phục Trắng New Marineford',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Bộ âu phục trắng tinh khôi cầu vai vàng của Thủy Sư Đô Đốc Akainu sau khi thắng Kuzan tại Punk Hazard và dời Tổng Bộ Hải Quân sang Tân Thế Giới.',
    targetFighter: 'akainu_magma',
    compatibleFighters: ['akainu_magma'],
    goldPrice: null,
    diamondPrice: 1_680,
    outfitKit: 'marineford_war',
    arcLabel: 'New Marineford · Hậu Time-Skip',
    kitPieces: ['Âu Phục Trắng Thủy Sư Đô Đốc', 'Áo Choàng Công Lý Chính Nghĩa Tuyệt Đối', 'Hoa Hồng Ngực & Hắc Nham Ryusei Kazan'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x991b1b,
      accentHex: 0xfacc15,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xef4444,
    },
  },
  {
    id: 'skin_aokiji_post_ts_wanderer',
    name: 'Kuzan · Lãng Khách Áo Choàng Băng (Băng Râu Đen)',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Trang phục hậu Time-Skip của Cựu Đô Đốc Kuzan khi rời Hải Quân, khoác áo choàng xanh thẫm, kính mát xanh và chân trái tạo bằng băng vĩnh cửu.',
    targetFighter: 'aokiji_frost',
    compatibleFighters: ['aokiji_frost'],
    goldPrice: 32_000,
    diamondPrice: 1_020,
    outfitKit: 'winter_drum',
    arcLabel: 'Punk Hazard & Hachinosu',
    kitPieces: ['Áo Choàng Lãng Khách Xanh Đậm', 'Kính Râm Xanh & Băng Quấn Cổ', 'Chân Băng Vĩnh Cửu Hie Hie'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x0c4a6e,
      outfitSecondaryHex: 0xe0f2fe,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x0284c7,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_kizaru_egghead_admiral',
    name: 'Borsalino · Đô Đốc Áo Choàng Hải Quân Egghead',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Âu phục kẻ sọc vàng đặc trưng kèm áo choàng Công Lý của Đô Đốc Kizaru khi dẫn hạm đội Buster Call áp sát Đảo Egghead đối đầu Gear 5 Nika.',
    targetFighter: 'kizaru_light',
    compatibleFighters: ['kizaru_light'],
    goldPrice: null,
    diamondPrice: 1_580,
    outfitKit: 'marineford_war',
    arcLabel: 'Đảo Tương Lai Egghead',
    kitPieces: ['Vest Sọc Vàng & Cà Vạt Đỏ', 'Áo Choàng Đô Đốc Công Lý Bất Định', 'Thiên Tùng Vân Kiếm Ánh Sáng'],
    previewBadgeColor: '#facc15',
    visualOverride: {
      outfitPrimaryHex: 0xf59e0b,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xfef08a,
      auraOuterHex: 0xfacc15,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfde047,
    },
  },
  {
    id: 'skin_whitebeard_prime_rocks',
    name: 'Edward Newgate · Thời Hoàng Kim Tóc Vàng (Wano & Rocks)',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Râu Trắng thời đỉnh cao phong độ với mái tóc vàng óng xõa dài dưới băng rôn hải tặc, áo khoác trắng thuyền trưởng và đại đao Murakumogiri va chạm ngang ngửa Roger.',
    targetFighter: 'whitebeard_quake',
    compatibleFighters: ['whitebeard_quake'],
    goldPrice: null,
    diamondPrice: 1_980,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Thời Hoàng Kim · Tân Thế Giới',
    kitPieces: ['Mái Tóc Vàng Thời Đỉnh Cao', 'Áo Choàng Băng Hải Tặc Râu Trắng', 'Thanh Murakumogiri Haki Bá Vương'],
    previewBadgeColor: '#facc15',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e293b,
      accentHex: 0xfacc15,
      auraOuterHex: 0x38bdf8,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0x7dd3fc,
    },
  },
  {
    id: 'skin_whitebeard_marineford_cape',
    name: 'Râu Trắng · Bố Già Đỉnh Chiến Marineford',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Khoảnh khắc bất tử của Người Đàn Ông Mạnh Nhất Thế Giới tại Tổng Bộ Marineford: áo choàng trắng tung bay giữa biển lửa dù mang hàng trăm vết thương vì giải cứu Ace.',
    targetFighter: 'whitebeard_quake',
    compatibleFighters: ['whitebeard_quake'],
    goldPrice: 36_000,
    diamondPrice: 1_160,
    outfitKit: 'marineford_war',
    arcLabel: 'Marineford',
    kitPieces: ['Áo Choàng Thuyền Trưởng Bố Già', 'Khăn Trùm Đầu Đen Râu Trắng', 'Hào Quang Chấn Động Gura Gura'],
    previewBadgeColor: '#60a5fa',
    visualOverride: {
      outfitPrimaryHex: 0xe2e8f0,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x60a5fa,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0x93c5fd,
    },
  },
  {
    id: 'skin_garp_hachinosu_hero',
    name: 'Anh Hùng Hải Quân Garp · Vest Đen Hachinosu',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Trang phục chiến đấu của Trung Tướng Monkey D. Garp khi đơn thương độc mã đột kích Đảo Hải Tặc Hachinosu tung Galaxy Impact giải cứu Koby.',
    targetFighter: 'garp_fist',
    compatibleFighters: ['garp_fist'],
    goldPrice: null,
    diamondPrice: 1_780,
    outfitKit: 'marineford_war',
    arcLabel: 'Đảo Hải Tặc Hachinosu',
    kitPieces: ['Vest Đen & Sơ Mi Trắng Anh Hùng', 'Áo Choàng Hải Quân Công Lý', 'Thiết Quyền Haki Bá Vương Galaxy'],
    previewBadgeColor: '#60a5fa',
    visualOverride: {
      outfitPrimaryHex: 0x0f172a,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x2563eb,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0x60a5fa,
    },
  },
  {
    id: 'skin_garp_prime_god_valley',
    name: 'Garp Thời Trẻ · Áo Sơ Mi Trắng Thung Lũng Thần',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Monkey D. Garp thời đỉnh cao sức mạnh cùng Roger đánh bại Băng Rocks tại God Valley, từng đấm nát 8 ngọn núi để rèn luyện nắm đấm.',
    targetFighter: 'garp_fist',
    compatibleFighters: ['garp_fist'],
    goldPrice: 34_000,
    diamondPrice: 1_080,
    outfitKit: 'marineford_war',
    arcLabel: 'Thung Lũng Thần God Valley',
    kitPieces: ['Áo Sơ Mi Mở Ngực Thời Trẻ', 'Áo Choàng Hải Quân Cổ Cao', 'Nắm Đấm Đen Bọc Bá Khí'],
    previewBadgeColor: '#fbbf24',
    visualOverride: {
      outfitPrimaryHex: 0xf8fafc,
      outfitSecondaryHex: 0x1e3a8a,
      accentHex: 0xfacc15,
      auraOuterHex: 0x3b82f6,
      auraCoreHex: 0xffffff,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  {
    id: 'skin_bigmom_onigashima_kimono',
    name: 'Tứ Hoàng Big Mom · Kimono Đỏ Đột Kích Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Bộ Kimono đỏ rực hoa văn hoàng gia của Charlotte Linlin khi liên minh cùng Kaido trên mái vòm Onigashima, triệu hồi thần hỏa Prometheus và thần sét Hera.',
    targetFighter: 'bigmom_soul',
    compatibleFighters: ['bigmom_soul'],
    goldPrice: null,
    diamondPrice: 1_880,
    outfitKit: 'wano_kimono',
    arcLabel: 'Wano · Đỉnh Onigashima',
    kitPieces: ['Kimono Đỏ Hoàng Gia Onigashima', 'Mũ Hai Sừng Napoleon Thức Tỉnh', 'Hỏa Thần Prometheus & Lôi Thần Hera'],
    previewBadgeColor: '#f43f5e',
    visualOverride: {
      outfitPrimaryHex: 0xbe123c,
      outfitSecondaryHex: 0xfacc15,
      accentHex: 0xf97316,
      auraOuterHex: 0xe11d48,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf43f5e,
    },
  },
  {
    id: 'skin_bigmom_whole_cake_gown',
    name: 'Nữ Hoàng Charlotte Linlin · Lễ Phục Hồng Tiệc Trà',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Chiếc váy hồng hoa văn Totto Land đặc trưng của Tứ Hoàng Big Mom trong Tiệc Trà Đảo Bánh Whole Cake cùng Zeus và Prometheus.',
    targetFighter: 'bigmom_soul',
    compatibleFighters: ['bigmom_soul'],
    goldPrice: 35_000,
    diamondPrice: 1_120,
    outfitKit: 'whole_cake_tux',
    arcLabel: 'Đảo Bánh Whole Cake',
    kitPieces: ['Váy Hồng Hoàng Hậu Totto Land', 'Mũ Thuyền Trưởng Napoleon Hồng', 'Quần Áo Lụa & Nhẫn Bảo Ngọc'],
    previewBadgeColor: '#ec4899',
    visualOverride: {
      outfitPrimaryHex: 0xdb2777,
      outfitSecondaryHex: 0xfdf2f8,
      accentHex: 0xfacc15,
      auraOuterHex: 0xec4899,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xf472b6,
    },
  },
  {
    id: 'skin_kaido_onigashima_king',
    name: 'Kaido Bách Thú · Áo Choàng Lông Tím Đỉnh Onigashima',
    rarity: 'MYTHIC',
    tier: 'SSS+',
    description:
      'Chiến bào Tứ Hoàng uy nghi nhất của Kaido Sinh Vật Mạnh Nhất Thế Giới với áo choàng lông thú tím thẫm, dây thừng Shimenawa và chùy sắt Hassaikai bọc Haki Bá Vương.',
    targetFighter: 'kaido',
    compatibleFighters: ['kaido'],
    goldPrice: null,
    diamondPrice: 1_960,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Wano · Đỉnh Onigashima',
    kitPieces: ['Áo Choàng Lông Tím Bách Thú', 'Đai Thừng Shimenawa Khổng Lồ', 'Chùy Sắt Hassaikai Bọc Chớp Đen'],
    previewBadgeColor: '#a855f7',
    visualOverride: {
      outfitPrimaryHex: 0x4c1d95,
      outfitSecondaryHex: 0x090b10,
      accentHex: 0xe879f9,
      auraOuterHex: 0x9333ea,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xc084fc,
    },
  },
  {
    id: 'skin_kaido_rocks_pirates',
    name: 'Kaido Thời Trẻ · Tân Binh Băng Hải Tặc Rocks',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Diện mạo thanh niên đầy kiêu hãnh của Kaido tại Thung Lũng Thần God Valley trước khi nhận Trái Ác Quỷ Uo Uo no Mi từ Big Mom.',
    targetFighter: 'kaido',
    compatibleFighters: ['kaido'],
    goldPrice: 36_000,
    diamondPrice: 1_160,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Thung Lũng Thần God Valley',
    kitPieces: ['Giáp Vai Đinh Tán Thời Trẻ', 'Áo Choàng Hải Tặc Băng Rocks', 'Chùy Sắt Chiến Binh'],
    previewBadgeColor: '#38bdf8',
    visualOverride: {
      outfitPrimaryHex: 0x1e293b,
      outfitSecondaryHex: 0x7c2d12,
      accentHex: 0x38bdf8,
      auraOuterHex: 0x0ea5e9,
      auraCoreHex: 0xe0f2fe,
      vfxPrimaryHex: 0x38bdf8,
    },
  },
  {
    id: 'skin_shanks_marineford_ceasefire',
    name: 'Tứ Hoàng Shanks · Áo Choàng Đen Đình Chiến Marineford',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Khoảnh khắc Shanks Tóc Đỏ xuất hiện chấn động Tổng Bộ Marineford với áo choàng đen và thanh Gryphon chặn đứng cú đấm dung nham của Akainu để kết thúc chiến tranh.',
    targetFighter: 'shanks_crimson',
    compatibleFighters: ['shanks_crimson'],
    goldPrice: 38_000,
    diamondPrice: 1_220,
    outfitKit: 'marineford_war',
    arcLabel: 'Marineford',
    kitPieces: ['Áo Choàng Đen Tứ Hoàng Băng Tóc Đỏ', 'Sơ Mi Trắng & Quần Kẻ Sọc', 'Danh Kiếm Gryphon Khí Phách Bá Vương'],
    previewBadgeColor: '#dc2626',
    visualOverride: {
      outfitPrimaryHex: 0x090b10,
      outfitSecondaryHex: 0xf8fafc,
      accentHex: 0xef4444,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xef4444,
    },
  },
  {
    id: 'skin_roger_oro_jackson_coat',
    name: 'Gol D. Roger · Áo Khoác Đỏ Đại Thuyền Trưởng Oro Jackson',
    rarity: 'LEGENDARY',
    tier: 'SSS',
    description:
      'Chiếc áo khoác đỏ huyền thoại cùng bộ râu cong và danh kiếm Ace của Vua Hải Tặc Gol D. Roger khi dong buồm trên tàu Oro Jackson chinh phục Tân Thế Giới.',
    targetFighter: 'roger_king',
    compatibleFighters: ['roger_king'],
    goldPrice: 38_000,
    diamondPrice: 1_240,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Hành Trình Laugh Tale',
    kitPieces: ['Áo Khoác Đỏ Thuyền Trưởng Roger', 'Mũ Cướp Biển Biểu Tượng Đầu Lâu', 'Danh Kiếm Hắc Kim Ace'],
    previewBadgeColor: '#ef4444',
    visualOverride: {
      outfitPrimaryHex: 0xb91c1c,
      outfitSecondaryHex: 0x0f172a,
      accentHex: 0xfacc15,
      auraOuterHex: 0xdc2626,
      auraCoreHex: 0xfef08a,
      vfxPrimaryHex: 0xfacc15,
    },
  },
  ...CANON_EXTRA_SKINS,
] as const;

export function isSkinCompatibleWithFighter(
  skin: SkinCatalogEntry,
  fighterId: FighterId
): boolean {
  if (skin.id === 'skin_default') return true;
  if (skin.compatibleFighters) {
    return skin.compatibleFighters.includes(fighterId);
  }
  return skin.targetFighter === 'ALL' || skin.targetFighter === fighterId;
}

/**
 * Returns the canonical primary hero owner for a skin, or `'universal'`
 * for the default / all-hero skin. Used by Shop / Wardrobe hero-portrait grouping.
 */
export function getSkinHeroOwnerId(skin: SkinCatalogEntry): FighterId | 'universal' {
  if (skin.id === 'skin_default' || skin.targetFighter === 'ALL') {
    return 'universal';
  }
  return skin.targetFighter;
}

/**
 * Deterministic hero-scoped skin list:
 * - ALWAYS includes `skin_default` first.
 * - Includes ONLY skins compatible with `fighterId` (never skins of other heroes).
 * - Orders dedicated primary skins for `fighterId` ahead of shared/multi-era compatible skins.
 */
export function getSkinsForFighter(fighterId: FighterId | string): SkinCatalogEntry[] {
  const fid = fighterId as FighterId;
  const matched = SKIN_CATALOG.filter((sk) => isSkinCompatibleWithFighter(sk, fid));
  return matched.sort((a, b) => {
    if (a.id === 'skin_default') return -1;
    if (b.id === 'skin_default') return 1;
    const aPrimary = a.targetFighter === fid ? 1 : 0;
    const bPrimary = b.targetFighter === fid ? 1 : 0;
    if (aPrimary !== bPrimary) return bPrimary - aPrimary;
    const aHas3d = a.modelPath ? 1 : 0;
    const bHas3d = b.modelPath ? 1 : 0;
    if (aHas3d !== bHas3d) return bHas3d - aHas3d;
    return 0;
  });
}

/**
 * Strips redundant hero-name prefixes (e.g. "Luffy · ", "Zoro · ", "Vua Hải Tặc Roger · ")
 * so outfit cards inside a hero-scoped strip stay concise and scannable.
 */
export function formatShortSkinName(skin: SkinCatalogEntry): string {
  if (skin.id === 'skin_default') return 'Nguyên Bản';
  const sepIdx = skin.name.indexOf(' · ');
  if (sepIdx > 0) {
    const prefix = skin.name.slice(0, sepIdx).trim();
    const suffix = skin.name.slice(sepIdx + 3).trim();
    if (prefix.toLowerCase() === 'film red concert') {
      return prefix;
    }
    if (suffix.length >= 4) {
      return suffix;
    }
  }
  return skin.name;
}

// ==================== SIDEGRADE SKILL VARIANTS ====================

export interface SkillVariantEntry {
  id: string;
  slot: 1 | 2;
  name: string;
  playstyleTag: string;
  description: string;
  goldPrice: number;
  diamondPrice: number;
  rangeMult: number;
  damageMult: number;
  cooldownMult: number;
}

export type ScrollSlot = 'W_U' | 'S_U' | 'S_I';

export interface SkillScrollEntry {
  id: string;
  fighterId: FighterId;
  slot: ScrollSlot;
  name: string;
  description: string;
  animeTag: 'Canon' | 'Sáng Tạo';
  rarity: 'EPIC' | 'LEGENDARY';
  damage: number;
  range: number;
  cd: number;
  type: string;
  hits?: number;
  burn?: boolean;
  hakiLightning?: boolean;
  guardBreak?: boolean;
  aoeRadius?: number;
  knockback?: number;
  minFormTier: number;
  goldPrice: number;
  diamondPrice: number;
  accentHex: string;
}

export const SKILL_SCROLL_CATALOG: readonly SkillScrollEntry[] = [
  // Luffy (2)
  {
    id: 'scroll_luffy_hawk_whip',
    fighterId: 'luffy',
    slot: 'S_U',
    name: 'Gomu Gomu no Hawk Whip',
    description: 'Quất chân bọc Haki lửa quét vòng tròn 360° cực nhanh, hất văng đối thủ áp sát.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 185,
    range: 9.5,
    cd: 4.0,
    type: 'elastic_whip_fire_360',
    burn: true,
    hakiLightning: true,
    aoeRadius: 8.5,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_600,
    diamondPrice: 120,
    accentHex: '#ef4444',
  },
  {
    id: 'scroll_luffy_kong_organ',
    fighterId: 'luffy',
    slot: 'S_I',
    name: 'Gomu Gomu no Kong Organ',
    description: 'Dàn nắm đấm Đại Pháo bọc Haki (mở ở Gear 3) bắn liên hoàn tầm rộng phá vỡ phòng thủ đối phương.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 228,
    range: 11.5,
    cd: 5.2,
    type: 'bazooka_gatling_organ',
    hits: 14,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 6.5,
    knockback: 26,
    minFormTier: 2,
    goldPrice: 4_500,
    diamondPrice: 200,
    accentHex: '#dc2626',
  },
  // Zoro (2)
  {
    id: 'scroll_zoro_shishi_sonson',
    fighterId: 'zoro',
    slot: 'W_U',
    name: 'Ittoryu Iai: Shishi Sonson',
    description: 'Tốc biến cưỡi kiếm chém dứt khoát xuyên qua người địch với nhát cắt Haki sắc lẹm.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 192,
    range: 13.5,
    cd: 4.2,
    type: 'iaijutsu_soru_crescent',
    hakiLightning: true,
    guardBreak: true,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 2_800,
    diamondPrice: 130,
    accentHex: '#22c55e',
  },
  {
    id: 'scroll_zoro_rengoku_onigiri',
    fighterId: 'zoro',
    slot: 'S_I',
    name: 'Santoryu: Rengoku Onigiri',
    description: 'Chữ thập luyện ngục ba kiếm xoáy Haki Bá Vương thiêu đốt và hất tung kẻ thù.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 224,
    range: 11.0,
    cd: 5.4,
    type: 'flame_cross_dragon_slash',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 6.2,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 4_200,
    diamondPrice: 190,
    accentHex: '#10b981',
  },
  // Sanji (2)
  {
    id: 'scroll_sanji_concasse',
    fighterId: 'sanji',
    slot: 'W_U',
    name: 'Diable Jambe: Concassé',
    description: 'Phi thân lộn không trung đáp gót búa lửa giáng thẳng xuống đầu làm choáng diện rộng.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 190,
    range: 10.5,
    cd: 4.4,
    type: 'aerial_fire_kick_slam',
    burn: true,
    guardBreak: true,
    aoeRadius: 6.8,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 2_600,
    diamondPrice: 120,
    accentHex: '#f97316',
  },
  {
    id: 'scroll_sanji_party_table',
    fighterId: 'sanji',
    slot: 'S_U',
    name: 'Party Table Kick Course',
    description: 'Trồng cây chuối xoay tròn càn quét liên hoàn đá 360° hất tung mọi kẻ địch quanh thân.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 208,
    range: 9.2,
    cd: 4.8,
    type: 'handstand_fire_vortex_tornado',
    hits: 8,
    burn: true,
    aoeRadius: 7.5,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#38bdf8',
  },
  // Nami (2)
  {
    id: 'scroll_nami_thunderbolt_tempo',
    fighterId: 'nami_storm',
    slot: 'W_U',
    name: 'Thunderbolt Tempo',
    description: 'Triệu hồi mây tích điện giáng tia sét tầm xa chính xác xuyên giáp địch.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 168,
    range: 13.5,
    cd: 3.8,
    type: 'lightning_beam_wave',
    hakiLightning: true,
    aoeRadius: 6.0,
    knockback: 16,
    minFormTier: 0,
    goldPrice: 2_200,
    diamondPrice: 100,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_nami_zeus_breeze',
    fighterId: 'nami_storm',
    slot: 'S_I',
    name: 'Zeus Breeze Tempo',
    description: 'Hợp lực Zeus phóng cuồng phong lôi điện diện rộng liên hoàn áp chế toàn sàn.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 215,
    range: 13.0,
    cd: 5.5,
    type: 'lightning_tornado_aoe',
    hits: 6,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.0,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 3_900,
    diamondPrice: 175,
    accentHex: '#facc15',
  },
  // Usopp (2)
  {
    id: 'scroll_usopp_midori_devil',
    fighterId: 'usopp_snipe',
    slot: 'S_U',
    name: 'Hissatsu Midori Boshi: Devil',
    description: 'Bắn hạt giống ăn thịt khổng lồ bùng nổ trói và giật văng đối phương áp sát.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 165,
    range: 12.5,
    cd: 4.1,
    type: 'ground_slam_aoe',
    guardBreak: true,
    aoeRadius: 6.5,
    knockback: 19,
    minFormTier: 0,
    goldPrice: 2_200,
    diamondPrice: 100,
    accentHex: '#22c55e',
  },
  {
    id: 'scroll_usopp_firebird_star',
    fighterId: 'usopp_snipe',
    slot: 'W_U',
    name: 'Kabuto Firebird Star',
    description: 'Bắn mũi tên Phượng Hoàng Lửa rực cháy xuyên dọc chiến trường gây bỏng nặng.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 204,
    range: 14.0,
    cd: 4.8,
    type: 'fire_beam_wave',
    burn: true,
    knockback: 21,
    minFormTier: 0,
    goldPrice: 3_400,
    diamondPrice: 155,
    accentHex: '#f97316',
  },
  // Franky (2)
  {
    id: 'scroll_franky_radical_beam',
    fighterId: 'franky_cyborg',
    slot: 'W_U',
    name: 'Franky Radical Beam',
    description: 'Khai hỏa tia laser Kizaru phá giáp cực mạnh xuyên suốt chiến trường.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 220,
    range: 14.0,
    cd: 5.2,
    type: 'beam_cannon_laser',
    guardBreak: true,
    burn: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_800,
    diamondPrice: 170,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_franky_fireball',
    fighterId: 'franky_cyborg',
    slot: 'S_I',
    name: 'Fresh Fire: Cyborg Nova',
    description: 'Phun hỏa cầu cao áp quét diện rộng kết hợp búa sắt General Franky.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 182,
    range: 10.5,
    cd: 4.2,
    type: 'fire_wide_sweep_aoe',
    burn: true,
    aoeRadius: 7.0,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 2_500,
    diamondPrice: 115,
    accentHex: '#0ea5e9',
  },
  // Robin (2)
  {
    id: 'scroll_robin_clutch',
    fighterId: 'robin_bloom',
    slot: 'S_U',
    name: 'Cien Fleur: Clutch',
    description: 'Mọc trăm cánh tay khóa chặt và bẻ gãy thế thủ từ mọi khoảng cách.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 178,
    range: 12.5,
    cd: 4.4,
    type: 'teleport_ground_slam',
    guardBreak: true,
    aoeRadius: 5.8,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 2_500,
    diamondPrice: 115,
    accentHex: '#c084fc',
  },
  {
    id: 'scroll_robin_gigantesco_mano',
    fighterId: 'robin_bloom',
    slot: 'S_I',
    name: 'Mil Fleur: Gigantesco Mano',
    description: 'Triệu hồi song chưởng khổng lồ nghiền nát cả khu vực mục tiêu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 218,
    range: 12.0,
    cd: 5.4,
    type: 'ground_slam_aoe',
    guardBreak: true,
    hakiLightning: true,
    aoeRadius: 8.8,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 4_000,
    diamondPrice: 180,
    accentHex: '#a855f7',
  },
  // Brook (2)
  {
    id: 'scroll_brook_soul_solid',
    fighterId: 'brook_soul',
    slot: 'S_I',
    name: 'Soul Solid: Cold Blizzard',
    description: 'Hồn kiếm Băng Giá Minh Giới chém xoáy đóng băng không khí xung quanh.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 180,
    range: 10.5,
    cd: 4.3,
    type: 'tornado_crescent',
    aoeRadius: 7.2,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 2_600,
    diamondPrice: 120,
    accentHex: '#2dd4bf',
  },
  {
    id: 'scroll_brook_yahazu_giri',
    fighterId: 'brook_soul',
    slot: 'W_U',
    name: 'Hanauta Sancho: Yahazu Giri',
    description: 'Lướt xuyên qua đối thủ nhanh như chớp trước khi ngân nga ba nốt kiếm khí.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 205,
    range: 13.8,
    cd: 4.5,
    type: 'soru_dash_punch_crescent',
    hakiLightning: true,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#67e8f9',
  },
  // Jinbe (2)
  {
    id: 'scroll_jinbe_buraikan',
    fighterId: 'jinbe_tide',
    slot: 'W_U',
    name: 'Gyojin Karate: Buraikan',
    description: 'Phóng đại pháo thủy kình nén xuyên thấu cơ thể và phá vỡ mọi tư thế đỡ đòn.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 222,
    range: 13.5,
    cd: 5.0,
    type: 'beam_wave_guard_break',
    guardBreak: true,
    hakiLightning: true,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 3_900,
    diamondPrice: 175,
    accentHex: '#0ea5e9',
  },
  {
    id: 'scroll_jinbe_yarinami',
    fighterId: 'jinbe_tide',
    slot: 'S_U',
    name: 'Kairyu Ipponzeoi & Yarinami',
    description: 'Ném luồng nước xoáy biển sâu quật ngã và đẩy lùi kẻ thù tầm trung.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 184,
    range: 12.0,
    cd: 4.2,
    type: 'wave_wide_sweep',
    aoeRadius: 7.4,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_700,
    diamondPrice: 125,
    accentHex: '#38bdf8',
  },
  // Boa (2)
  {
    id: 'scroll_boa_mero_mellow',
    fighterId: 'boa_empress',
    slot: 'W_U',
    name: 'Mero Mero Mellow Beam',
    description: 'Bắn sóng trái tim hóa đá tầm xa làm gián đoạn và xuyên giáp kẻ thù.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 176,
    range: 13.5,
    cd: 4.1,
    type: 'beam_wave',
    guardBreak: true,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 2_600,
    diamondPrice: 120,
    accentHex: '#f472b6',
  },
  {
    id: 'scroll_boa_slave_arrow',
    fighterId: 'boa_empress',
    slot: 'S_I',
    name: 'Slave Arrow Volleys',
    description: 'Mưa mũi tên Mero Mero bắn liên hoàn diện rộng áp chế không trung.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 212,
    range: 12.5,
    cd: 5.1,
    type: 'gatling_wave_aoe',
    hits: 10,
    hakiLightning: true,
    aoeRadius: 7.8,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 3_700,
    diamondPrice: 170,
    accentHex: '#ec4899',
  },
  // Law (2)
  {
    id: 'scroll_law_gamma_knife',
    fighterId: 'law_surgeon',
    slot: 'W_U',
    name: 'ROOM: Gamma Knife',
    description: 'Tạo dao bức xạ xanh lao thẳng đâm xuyên nội tạng bỏ qua giáp phòng thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 226,
    range: 12.5,
    cd: 5.0,
    type: 'dash_punch_lightning',
    hakiLightning: true,
    guardBreak: true,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 4_100,
    diamondPrice: 185,
    accentHex: '#22d3ee',
  },
  {
    id: 'scroll_law_shambles',
    fighterId: 'law_surgeon',
    slot: 'S_U',
    name: 'Takt & Shambles Cut',
    description: 'Dịch chuyển tức thời trong ROOM rồi chém vòng cung hất văng đối thủ.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 186,
    range: 13.5,
    cd: 3.9,
    type: 'teleport_dragon_slash',
    aoeRadius: 6.4,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 2_900,
    diamondPrice: 135,
    accentHex: '#06b6d4',
  },
  // Marco (2)
  {
    id: 'scroll_marco_phoenix_brand',
    fighterId: 'marco_phoenix',
    slot: 'W_U',
    name: 'Fujin Ho-o: Phoenix Brand',
    description: 'Lao cánh phượng hoàng xanh rực giáng cước sóng chấn động thiêu đốt kẻ thù.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 216,
    range: 13.0,
    cd: 4.7,
    type: 'fire_dash_punch_blitz',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 4_000,
    diamondPrice: 180,
    accentHex: '#06b6d4',
  },
  {
    id: 'scroll_marco_aoi_tori',
    fighterId: 'marco_phoenix',
    slot: 'S_U',
    name: 'Aoi Tori · Blue Bird Blast',
    description: 'Xoáy cánh ngọn lửa xanh hồi sinh phóng luồng xung kích Phượng Hoàng tầm trung.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 192,
    range: 11.5,
    cd: 4.1,
    type: 'fire_tornado_wave',
    burn: true,
    aoeRadius: 7.2,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#38bdf8',
  },
  // Doflamingo (2)
  {
    id: 'scroll_doflamingo_overheat',
    fighterId: 'doflamingo_string',
    slot: 'W_U',
    name: 'Ito Ito: Overheat Whip',
    description: 'Quất roi tơ trắng nung nóng đỏ rực chém xé toạc cả đường thẳng chiến trường.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 198,
    range: 14.0,
    cd: 4.3,
    type: 'fire_beam_wave',
    burn: true,
    guardBreak: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 3_200,
    diamondPrice: 145,
    accentHex: '#f472b6',
  },
  {
    id: 'scroll_doflamingo_goshikito',
    fighterId: 'doflamingo_string',
    slot: 'S_I',
    name: 'Goshikito · Ngũ Sắc Tơ Haki',
    description: 'Năm sợi tơ sắc bén phủ Haki Vũ Trang phóng xoáy liên hoàn xé giáp đối thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 224,
    range: 11.8,
    cd: 5.0,
    type: 'dragon_slash_gatling',
    hits: 8,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 6.5,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 4_300,
    diamondPrice: 195,
    accentHex: '#ec4899',
  },
  // Kizaru (2)
  {
    id: 'scroll_kizaru_yata_kagami',
    fighterId: 'kizaru_light',
    slot: 'W_U',
    name: 'Yata no Kagami Light Kick',
    description: 'Phản xạ tia sáng tức biến xuất hiện ngay trước mặt tung cước tốc độ ánh sáng.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 215,
    range: 14.0,
    cd: 4.2,
    type: 'teleport_blitz_lightning',
    hakiLightning: true,
    guardBreak: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 4_200,
    diamondPrice: 190,
    accentHex: '#facc15',
  },
  {
    id: 'scroll_kizaru_ama_murakumo',
    fighterId: 'kizaru_light',
    slot: 'S_U',
    name: 'Ama no Murakumo Cleave',
    description: 'Ngưng tụ thanh kiếm ánh sáng Pika Pika quét vòng sáng rộng chói lòa.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 190,
    range: 10.5,
    cd: 4.0,
    type: 'wide_sweep_crescent',
    aoeRadius: 7.4,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#fde047',
  },
  // Akainu (2)
  {
    id: 'scroll_akainu_inugami',
    fighterId: 'akainu_magma',
    slot: 'W_U',
    name: 'Inugami Guren · Khuyển Dung Nham',
    description: 'Phóng làn sóng dung nham hình đầu chó điên cắn xé và thiêu cháy mục tiêu.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 204,
    range: 13.5,
    cd: 4.5,
    type: 'fire_beam_wave',
    burn: true,
    guardBreak: true,
    knockback: 25,
    minFormTier: 0,
    goldPrice: 3_400,
    diamondPrice: 155,
    accentHex: '#ef4444',
  },
  {
    id: 'scroll_akainu_meigo',
    fighterId: 'akainu_magma',
    slot: 'S_I',
    name: 'Meigo · Minh Cẩu Xuyên Phá',
    description: 'Tập trung dung nham tối cao vào nắm đấm đấm bùng nổ xuyên giáp đối phương.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 230,
    range: 10.5,
    cd: 5.5,
    type: 'dash_punch_ground_slam',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 6.8,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 4_600,
    diamondPrice: 210,
    accentHex: '#dc2626',
  },
  // Aokiji (2)
  {
    id: 'scroll_aokiji_ice_time',
    fighterId: 'aokiji_frost',
    slot: 'S_U',
    name: 'Ice Time Capsule · Băng Ngục',
    description: 'Đóng băng mặt đất xung quanh với gai băng khổng lồ chặn mọi đợt lao tới.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 188,
    range: 11.5,
    cd: 4.3,
    type: 'ground_slam_aoe',
    guardBreak: true,
    aoeRadius: 8.2,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_aokiji_partisan',
    fighterId: 'aokiji_frost',
    slot: 'W_U',
    name: 'Ice Block: Partisan',
    description: 'Triệu hồi hàng loạt giáo băng Hie Hie phóng xối xả tầm xa xuyên mục tiêu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 214,
    range: 13.8,
    cd: 4.9,
    type: 'gatling_wave',
    hits: 9,
    hakiLightning: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 4_100,
    diamondPrice: 185,
    accentHex: '#67e8f9',
  },
  // Kaido (2)
  {
    id: 'scroll_kaido_bolo_breath',
    fighterId: 'kaido',
    slot: 'W_U',
    name: 'Thanh Long: Bolo Breath',
    description: 'Khạc chùm hỏa tiễn nhiệt Long Tức quét sạch mặt đất và làm nổ tung khu vực rộng.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 225,
    range: 14.0,
    cd: 5.1,
    type: 'dragon_fire_beam',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 7.5,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 4_500,
    diamondPrice: 205,
    accentHex: '#f97316',
  },
  {
    id: 'scroll_kaido_kaifu_ragnaraku',
    fighterId: 'kaido',
    slot: 'S_U',
    name: 'Kaifu · Lốc Kiếm Gió Haki',
    description: 'Quét lưỡi gió Thanh Long kết hợp vung chùy Bá Vương hất tung kẻ thù.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 200,
    range: 12.0,
    cd: 4.5,
    type: 'tornado_wind_blades',
    hakiLightning: true,
    aoeRadius: 7.8,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#a855f7',
  },
  // Big Mom (2)
  {
    id: 'scroll_bigmom_heavenly_fire',
    fighterId: 'bigmom_soul',
    slot: 'W_U',
    name: 'Prometheus: Heavenly Fire',
    description: 'Thả Thái Dương Prometheus lao xuống phát nổ cầu lửa khổng lồ thiêu đốt diện rộng.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 196,
    range: 13.0,
    cd: 4.6,
    type: 'fire_ground_slam_aoe',
    burn: true,
    aoeRadius: 8.5,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 3_500,
    diamondPrice: 160,
    accentHex: '#f472b6',
  },
  {
    id: 'scroll_bigmom_ikoku',
    fighterId: 'bigmom_soul',
    slot: 'S_I',
    name: 'Ikoku Sovereignty · Uy Quốc',
    description: 'Vung Napoleon phóng luồng kiếm khí Người Khổng Lồ Elbaf xuyên phá toàn màn hình.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 228,
    range: 14.0,
    cd: 5.5,
    type: 'beam_dragon_slash',
    hakiLightning: true,
    guardBreak: true,
    knockback: 32,
    minFormTier: 0,
    goldPrice: 4_700,
    diamondPrice: 215,
    accentHex: '#ec4899',
  },
  // Rob Lucci CP0 (2 Canon Rokushiki & Awakened Leopard moves)
  {
    id: 'scroll_lucci_hand_pistol',
    fighterId: 'lucci_cp0',
    slot: 'W_U',
    name: 'Shugan: Hand Pistol (Chỉ Súng CP0)',
    description: 'Lướt Soru áp sát trong chớp mắt và đâm xuyên phòng thủ bằng Chỉ Súng Haki Báo Đốm.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 210,
    range: 14.5,
    cd: 4.0,
    type: 'soru_teleport_strike',
    hakiLightning: true,
    guardBreak: true,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_400,
    diamondPrice: 155,
    accentHex: '#f59e0b',
  },
  {
    id: 'scroll_lucci_rokuogan_awakened',
    fighterId: 'lucci_cp0',
    slot: 'S_I',
    name: 'Sai Dai Rin: Rokuogan (Lục Vương Thương)',
    description: 'Chụm hai tay phóng sóng xung kích nội công Lục Thức Hắc Hỏa nghiền nát mọi lớp phòng thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 248,
    range: 13.5,
    cd: 4.9,
    type: 'conqueror_ground_slam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.2,
    knockback: 32,
    minFormTier: 0,
    goldPrice: 4_600,
    diamondPrice: 210,
    accentHex: '#a855f7',
  },
  // Loki (2 Elbaf Mythical Zoan & Ragnir Ratatoskr moves)
  {
    id: 'scroll_loki_mjolnir_tempest',
    fighterId: 'loki_elbaf',
    slot: 'W_U',
    name: 'Ratatoskr · Sóc Thần Búa Sấm',
    description: 'Búa Ragnir hóa Sóc Thần Ratatoskr phóng lôi điện xuyên kích giáng xuống đấu trường.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 215,
    range: 13.0,
    cd: 4.4,
    type: 'lightning_ground_slam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 8.2,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_800,
    diamondPrice: 175,
    accentHex: '#a855f7',
  },
  {
    id: 'scroll_loki_yggr_frost_volt',
    fighterId: 'loki_elbaf',
    slot: 'S_I',
    name: 'Nidhoggr · Bão Rồng Hắc Lôi Yggdrasil',
    description: 'Triệu hồi cuồng phong hắc lôi Nidhoggr gặm rễ Cây Thế Giới Yggdrasil quét sạch mọi phòng thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 242,
    range: 12.5,
    cd: 5.2,
    type: 'lightning_tornado_aoe',
    hits: 7,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.5,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#c084fc',
  },
  // Shanks (2)
  {
    id: 'scroll_shanks_divine_slash',
    fighterId: 'shanks_crimson',
    slot: 'W_U',
    name: 'Kamusari · Thần Tỵ Trảm',
    description: 'Vung Gryphon phóng sóng kiếm khí Bá Vương đỏ sẫm phá nát mọi phòng thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 230,
    range: 14.0,
    cd: 5.0,
    type: 'dragon_slash_blitz',
    hakiLightning: true,
    guardBreak: true,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#dc2626',
  },
  {
    id: 'scroll_shanks_haoshoku_burst',
    fighterId: 'shanks_crimson',
    slot: 'S_U',
    name: 'Haoshoku Observation Crush',
    description: 'Bùng nổ sóng Haki Bá Vương hủy diệt sát khí và hất văng kẻ địch quanh thân.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 198,
    range: 11.0,
    cd: 4.3,
    type: 'ground_slam_aoe',
    hakiLightning: true,
    aoeRadius: 8.8,
    knockback: 25,
    minFormTier: 0,
    goldPrice: 3_700,
    diamondPrice: 170,
    accentHex: '#ef4444',
  },
  // Garp (2)
  {
    id: 'scroll_garp_fist_of_love',
    fighterId: 'garp_fist',
    slot: 'W_U',
    name: 'Ái Quyền · Fist of Love',
    description: 'Bứt tốc áp sát tung cú đấm tình yêu bọc Haki đen xuyên thẳng lớp giáp.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 202,
    range: 12.2,
    cd: 4.1,
    type: 'dash_punch_blitz',
    hakiLightning: true,
    guardBreak: true,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#facc15',
  },
  {
    id: 'scroll_garp_fist_meteor',
    fighterId: 'garp_fist',
    slot: 'S_I',
    name: 'Galaxy Divide · Phá Đảo',
    description: 'Nhảy cao tung cú nện chấn động chia cắt hòn đảo tạo sóng Haki diện rộng.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 229,
    range: 11.8,
    cd: 5.4,
    type: 'ground_slam_aoe',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.0,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_700,
    diamondPrice: 215,
    accentHex: '#eab308',
  },
  // Whitebeard (2)
  {
    id: 'scroll_whitebeard_kabutowari',
    fighterId: 'whitebeard_quake',
    slot: 'W_U',
    name: 'Gura Gura: Kabutowari',
    description: 'Bóp nứt không khí ngay mặt đối thủ gây sóng xung kích chấn động cực mạnh.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 208,
    range: 11.5,
    cd: 4.6,
    type: 'ground_slam_aoe',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 8.5,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 3_800,
    diamondPrice: 175,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_whitebeard_shima_yurashi',
    fighterId: 'whitebeard_quake',
    slot: 'S_I',
    name: 'Shima Yurashi · Rung Chuyển Đảo',
    description: 'Vung Murakumogiri kéo nghiêng cả mặt biển tạo địa chấn hất tung toàn sàn đấu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 230,
    range: 13.0,
    cd: 5.6,
    type: 'wide_sweep_ground_slam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 10.0,
    knockback: 32,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#e2e8f0',
  },
  // Roger (2)
  {
    id: 'scroll_roger_kamusari_wave',
    fighterId: 'roger_king',
    slot: 'W_U',
    name: 'Ace: Kamusari Wave',
    description: 'Vung thanh đại đao Ace phóng sóng chém Bá Vương hoàng kim thổi bay mọi vật cản.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 230,
    range: 14.0,
    cd: 5.0,
    type: 'dragon_slash_beam',
    hakiLightning: true,
    guardBreak: true,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#fbbf24',
  },
  {
    id: 'scroll_roger_haoshoku_crack',
    fighterId: 'roger_king',
    slot: 'S_I',
    name: 'Pirate King: Heaven Split',
    description: 'Tụ Haki Vua Hải Tặc xé toạc bầu trời giáng đòn chém chấn động diện rộng.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 212,
    range: 11.5,
    cd: 4.6,
    type: 'tornado_dragon_slash',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 8.6,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 4_100,
    diamondPrice: 185,
    accentHex: '#f59e0b',
  },
  // Luffy Post-TS (2)
  {
    id: 'scroll_luffy_post_ts_red_roc',
    fighterId: 'luffy_post_ts',
    slot: 'W_U',
    name: 'Gomu Gomu no Red Roc Blitz',
    description: 'Lao tới tung nắm đấm khổng lồ bọc lửa Haki Lưu Anh nổ tung phòng tuyến địch.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 232,
    range: 13.5,
    cd: 4.6,
    type: 'red_hawk_fire_dash_punch',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 215,
    accentHex: '#ef4444',
  },
  {
    id: 'scroll_luffy_post_ts_dawn_whip',
    fighterId: 'luffy_post_ts',
    slot: 'S_I',
    name: 'Gomu Gomu no Dawn Whip 360°',
    description: 'Xoáy cước đàn hồi ánh trắng Thần Mặt Trời quét văng mọi đối thủ áp sát.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 210,
    range: 11.5,
    cd: 4.2,
    type: 'wide_sweep_tornado',
    hakiLightning: true,
    aoeRadius: 8.8,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_900,
    diamondPrice: 175,
    accentHex: '#fef08a',
  },
  // Zoro Pre-TS (2)
  {
    id: 'scroll_zoro_pre_ts_tatsumaki',
    fighterId: 'zoro_pre_ts',
    slot: 'S_U',
    name: 'Santoryu: Tatsumaki (Long Quyển Phong)',
    description: 'Xoay tam kiếm tạo lốc xoáy kiếm khí hất bổng mục tiêu lên không trung.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 184,
    range: 10.5,
    cd: 4.2,
    type: 'tornado_wind_blades',
    aoeRadius: 7.4,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_600,
    diamondPrice: 120,
    accentHex: '#22c55e',
  },
  {
    id: 'scroll_zoro_pre_ts_hiryuu_kaen',
    fighterId: 'zoro_pre_ts',
    slot: 'W_U',
    name: 'Ittoryu: Hiryuu Kaen',
    description: 'Nhảy bổ chém nhát đao Phi Long Hỏa Diễm đốt cháy kẻ địch bằng lửa xanh như ở Thriller Bark.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 212,
    range: 13.0,
    cd: 4.7,
    type: 'fire_dragon_slash_blitz',
    burn: true,
    guardBreak: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#4ade80',
  },
  // Sanji Pre-TS (2)
  {
    id: 'scroll_sanji_pre_ts_veau_shot',
    fighterId: 'sanji_pre_ts',
    slot: 'W_U',
    name: 'Veau Shot · Phi Cước Phá Giáp',
    description: 'Lao vút trên không tung cú đá xuyên tâm chấn vỡ giáp ngực như hạ Jabra tại Enies Lobby.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 182,
    range: 12.5,
    cd: 4.0,
    type: 'dash_punch_blitz',
    guardBreak: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_500,
    diamondPrice: 115,
    accentHex: '#f97316',
  },
  {
    id: 'scroll_sanji_pre_ts_frit_assorti',
    fighterId: 'sanji_pre_ts',
    slot: 'S_I',
    name: 'Diable Jambe: Frit Assorti',
    description: 'Tung ba luồng sóng lửa xoáy bùng nổ lên trời chặn đứng mọi đợt tập kích.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 208,
    range: 12.8,
    cd: 4.8,
    type: 'grill_cross_fire_wave',
    burn: true,
    aoeRadius: 7.5,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_500,
    diamondPrice: 160,
    accentHex: '#fb923c',
  },
  // Chopper (2)
  {
    id: 'scroll_chopper_kokutei_roseo',
    fighterId: 'chopper_monster',
    slot: 'W_U',
    name: 'Kokutei Roseo · Cánh Hoa Anh Đào',
    description: 'Lao mạnh bằng Arm Point khắc dấu móng guốc hoa anh đào xuyên phá thế thủ.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 180,
    range: 12.0,
    cd: 4.0,
    type: 'dash_punch_blitz',
    guardBreak: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_400,
    diamondPrice: 110,
    accentHex: '#fb7185',
  },
  {
    id: 'scroll_chopper_kokutei_palme',
    fighterId: 'chopper_monster',
    slot: 'S_I',
    name: 'Monster Kokutei Palme',
    description: 'Vung chưởng khổng lồ tạo sóng chấn động hất tung toàn bộ khu vực xung quanh.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 214,
    range: 11.5,
    cd: 4.9,
    type: 'ground_slam_aoe',
    guardBreak: true,
    aoeRadius: 8.4,
    knockback: 27,
    minFormTier: 0,
    goldPrice: 3_400,
    diamondPrice: 155,
    accentHex: '#f43f5e',
  },
  // Enel (2)
  {
    id: 'scroll_enel_el_thor',
    fighterId: 'enel_god',
    slot: 'W_U',
    name: 'Goro Goro: El Thor',
    description: 'Phóng cột lôi điện khổng lồ của Chúa Trời giáng xuyên chiến trường từ xa.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 224,
    range: 14.5,
    cd: 4.8,
    type: 'throw_lightning_beam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 7.2,
    knockback: 25,
    minFormTier: 0,
    goldPrice: 4_300,
    diamondPrice: 195,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_enel_kari_burst',
    fighterId: 'enel_god',
    slot: 'S_U',
    name: 'Kari · Sấm Nổ Nhiệt Quang',
    description: 'Đốt nóng không khí quanh thân phát nổ sóng xung kích điện từ đẩy bật mọi đòn đánh.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 194,
    range: 10.5,
    cd: 4.1,
    type: 'wide_sweep_shockwave',
    hakiLightning: true,
    aoeRadius: 8.2,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 3_200,
    diamondPrice: 145,
    accentHex: '#facc15',
  },
  // Magellan (2)
  {
    id: 'scroll_magellan_hydra_wave',
    fighterId: 'magellan_venom',
    slot: 'W_U',
    name: 'Doku Doku: Hydra Surge',
    description: 'Phóng đầu rồng độc tím khổng lồ càn quét đường thẳng và rút máu mục tiêu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 220,
    range: 13.8,
    cd: 4.9,
    type: 'dragon_slash_wave',
    burn: true,
    guardBreak: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 4_200,
    diamondPrice: 190,
    accentHex: '#a855f7',
  },
  {
    id: 'scroll_magellan_venom_road',
    fighterId: 'magellan_venom',
    slot: 'S_I',
    name: 'Venom Road · Thủy Đạo Độc Long',
    description: 'Trượt tốc biến bên trong thân rồng độc áp sát đập nát thế thủ đối phương.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 196,
    range: 13.0,
    cd: 4.3,
    type: 'soru_ground_slam',
    burn: true,
    guardBreak: true,
    aoeRadius: 7.0,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 3_200,
    diamondPrice: 145,
    accentHex: '#c026d3',
  },
  // Ace (2)
  {
    id: 'scroll_ace_hiken_cannon',
    fighterId: 'ace_flame',
    slot: 'W_U',
    name: 'Mera Mera: Hiken (Hỏa Quyền)',
    description: 'Biến nắm đấm thành đại bác lửa khổng lồ thiêu rụi năm chiến hạm trong một đòn.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 226,
    range: 14.2,
    cd: 4.7,
    type: 'red_hawk_fire_beam',
    burn: true,
    guardBreak: true,
    aoeRadius: 7.4,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 4_400,
    diamondPrice: 200,
    accentHex: '#f97316',
  },
  {
    id: 'scroll_ace_enkai_hibashira',
    fighterId: 'ace_flame',
    slot: 'S_U',
    name: 'Enkai: Hibashira (Hỏa Trụ)',
    description: 'Xoáy vòng lửa quanh thân rồi bốc thẳng thành cột hỏa diễm khổng lồ chống áp sát.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 198,
    range: 10.5,
    cd: 4.2,
    type: 'fire_tornado_aoe',
    burn: true,
    aoeRadius: 8.2,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_300,
    diamondPrice: 150,
    accentHex: '#ef4444',
  },
  // Katakuri (2)
  {
    id: 'scroll_katakuri_muso_donuts',
    fighterId: 'katakuri_mochi',
    slot: 'W_U',
    name: 'Muso Donuts: Chikara Mochi',
    description: 'Mở vòng Mochi giữa không trung phóng nắm đấm vuông bọc Haki cứng hơn sắt thép.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 228,
    range: 14.0,
    cd: 4.7,
    type: 'compressed_cannon_wave',
    hakiLightning: true,
    guardBreak: true,
    knockback: 27,
    minFormTier: 0,
    goldPrice: 4_600,
    diamondPrice: 210,
    accentHex: '#e11d48',
  },
  {
    id: 'scroll_katakuri_zangiri_spin',
    fighterId: 'katakuri_mochi',
    slot: 'S_I',
    name: 'Zangiri Mochi · Bánh Xe Gai Haki',
    description: 'Cuộn tròn thành bánh xe Mochi gai tốc độ cao lăn nghiền nát đối thủ xuống mặt đất.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 206,
    range: 13.0,
    cd: 4.4,
    type: 'tornado_ground_slam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 7.8,
    knockback: 25,
    minFormTier: 0,
    goldPrice: 3_700,
    diamondPrice: 170,
    accentHex: '#f43f5e',
  },
  // Fujitora (2)
  {
    id: 'scroll_fujitora_moko_wave',
    fighterId: 'fujitora_gravity',
    slot: 'W_U',
    name: 'Juryokuto: Moko (Mãnh Hổ Trọng Lực)',
    description: 'Rút trượng đao phóng sóng trọng lực ngang đẩy bật mọi chướng ngại vật trên đường đi.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 204,
    range: 14.0,
    cd: 4.4,
    type: 'dragon_slash_wave',
    hakiLightning: true,
    guardBreak: true,
    knockback: 28,
    minFormTier: 0,
    goldPrice: 3_600,
    diamondPrice: 165,
    accentHex: '#a855f7',
  },
  {
    id: 'scroll_fujitora_meteor_drop',
    fighterId: 'fujitora_gravity',
    slot: 'S_I',
    name: 'Zushi Zushi: Triệu Hồi Vẫn Thạch',
    description: 'Kéo thẳng thiên thạch rực lửa từ tầng khí quyển đập nổ khu vực mục tiêu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 230,
    range: 13.5,
    cd: 5.3,
    type: 'fire_ground_slam_aoe',
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.2,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_600,
    diamondPrice: 210,
    accentHex: '#c084fc',
  },
  // Sengoku (2)
  {
    id: 'scroll_sengoku_buddha_palm',
    fighterId: 'sengoku_buddha',
    slot: 'W_U',
    name: 'Daibutsu: Hoàng Kim Xung Kích Chưởng',
    description: 'Đẩy chưởng Đại Phật phóng luồng sóng xung kích vàng ròng xuyên nát mọi phòng thủ.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 232,
    range: 13.8,
    cd: 4.9,
    type: 'cannon_beam_wave',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 8.6,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#fbbf24',
  },
  {
    id: 'scroll_sengoku_nirvana_quake',
    fighterId: 'sengoku_buddha',
    slot: 'S_I',
    name: 'Phật Quang Trấn Áp Marineford',
    description: 'Dậm chân tỏa hào quang kim thân Đại Phật làm nổ chấn động diện rộng quanh mình.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 208,
    range: 11.5,
    cd: 4.5,
    type: 'ground_slam_aoe',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.0,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_900,
    diamondPrice: 180,
    accentHex: '#f59e0b',
  },
  // Blackbeard (2)
  {
    id: 'scroll_blackbeard_kurouzu_pull',
    fighterId: 'blackbeard_dark',
    slot: 'W_U',
    name: 'Yami Yami: Kurouzu Crush',
    description: 'Tạo lực hút hố đen kéo phăng mục tiêu vào nắm đấm chấn động Gura Gura cận chiến.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 212,
    range: 13.5,
    cd: 4.5,
    type: 'compressed_dash_punch',
    hakiLightning: true,
    guardBreak: true,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 4_000,
    diamondPrice: 185,
    accentHex: '#9333ea',
  },
  {
    id: 'scroll_blackbeard_dual_cataclysm',
    fighterId: 'blackbeard_dark',
    slot: 'S_I',
    name: 'Song Quả: Hắc Ám Hải Chấn',
    description: 'Bung tỏa bóng tối Black Hole dưới đất đồng thời đập nứt không khí hất tung toàn sân.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 236,
    range: 12.8,
    cd: 5.4,
    type: 'ground_slam_aoe',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 9.8,
    knockback: 32,
    minFormTier: 0,
    goldPrice: 4_900,
    diamondPrice: 225,
    accentHex: '#7e22ce',
  },
  // Smoker (2)
  {
    id: 'scroll_smoker_white_snake',
    fighterId: 'smoker_white',
    slot: 'W_U',
    name: 'Moku Moku: White Snake',
    description: 'Phóng đại xà khói trắng truy đuổi mục tiêu liên tục và cuốn chặt vào tầm Thập Thủ.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 196,
    range: 14.5,
    cd: 4.2,
    type: 'python_homing_wave',
    guardBreak: true,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#cbd5e1',
  },
  {
    id: 'scroll_smoker_jutte_seastone',
    fighterId: 'smoker_white',
    slot: 'S_I',
    name: 'Nanashaku Jutte: Khóa Đá Biển',
    description: 'Lao vút bằng White Launcher rồi ghim thẳng mũi Thập Thủ Hải Lâu Thạch phá vỡ phòng ngự.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 222,
    range: 13.0,
    cd: 4.8,
    type: 'soru_ground_slam',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 7.8,
    knockback: 27,
    minFormTier: 0,
    goldPrice: 4_100,
    diamondPrice: 185,
    accentHex: '#94a3b8',
  },
  // Rayleigh (2)
  {
    id: 'scroll_rayleigh_internal_palm',
    fighterId: 'rayleigh_dark',
    slot: 'W_U',
    name: 'Ryuo Cấp Cao: Phá Hủy Nội Tại',
    description: 'Áp sát chớp nhoáng truyền Haki Vũ Trang phát nổ từ bên trong phá tan mọi lớp giáp.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 234,
    range: 13.5,
    cd: 4.6,
    type: 'compressed_dash_punch',
    hakiLightning: true,
    guardBreak: true,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 4_900,
    diamondPrice: 220,
    accentHex: '#e2e8f0',
  },
  {
    id: 'scroll_rayleigh_light_intercept',
    fighterId: 'rayleigh_dark',
    slot: 'S_I',
    name: 'Mei-O: Kiếm Chặn Quang Tốc',
    description: 'Cắt ngang đường tấn công nhanh như chặn đứng Đô Đốc Kizaru tại quần đảo Sabaody.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 214,
    range: 14.2,
    cd: 4.3,
    type: 'dragon_slash_blitz',
    hakiLightning: true,
    guardBreak: true,
    aoeRadius: 8.4,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 4_100,
    diamondPrice: 185,
    accentHex: '#ef4444',
  },
  // Pre-TS Straw Hats (Nami, Usopp/Sogeking, Chopper, Robin, Franky, Brook)
  {
    id: 'scroll_nami_pre_ts_thunderbolt',
    fighterId: 'nami_pre_ts',
    slot: 'W_U',
    name: 'Thunderbolt Tempo · Thiên Lôi Giáng',
    description: 'Phóng Điện Quang Bong Bóng kích hoạt mây đen đánh sét thẳng xuống đầu đối thủ.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 182,
    range: 14.0,
    cd: 4.2,
    type: 'throw_lightning_beam',
    guardBreak: true,
    aoeRadius: 7.2,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_200,
    diamondPrice: 100,
    accentHex: '#38bdf8',
  },
  {
    id: 'scroll_usopp_sogeking_firebird',
    fighterId: 'usopp_sogeking',
    slot: 'W_U',
    name: 'Kabuto: Hi no Tori Boshi',
    description: 'Bắn phượng hoàng lửa khổng lồ từ ná Kabuto năm chạc thiêu rụi mục tiêu từ xa.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 206,
    range: 16.0,
    cd: 4.7,
    type: 'red_hawk_fire_beam',
    burn: true,
    guardBreak: true,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#eab308',
  },
  {
    id: 'scroll_chopper_pre_ts_roseo',
    fighterId: 'chopper_pre_ts',
    slot: 'W_U',
    name: 'Arm Point: Kokutei Roseo Metel',
    description: 'Dồn cơ bắp Arm Point tung mưa đấm móng guốc khắc ấn hoa anh đào Dr. Hiriluk.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 186,
    range: 12.2,
    cd: 4.1,
    type: 'dash_punch_blitz',
    hits: 6,
    guardBreak: true,
    knockback: 23,
    minFormTier: 0,
    goldPrice: 2_300,
    diamondPrice: 105,
    accentHex: '#f472b6',
  },
  {
    id: 'scroll_robin_pre_ts_cien_fleur',
    fighterId: 'robin_pre_ts',
    slot: 'S_I',
    name: 'Cien Fleur: Delphinium Clutch',
    description: 'Khai nở một trăm cánh tay cuốn lăn đối thủ rồi khóa bẻ sống lưng dứt điểm.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 194,
    range: 13.5,
    cd: 4.4,
    type: 'ground_slam_aoe',
    guardBreak: true,
    aoeRadius: 7.8,
    knockback: 24,
    minFormTier: 0,
    goldPrice: 2_700,
    diamondPrice: 125,
    accentHex: '#a855f7',
  },
  {
    id: 'scroll_franky_pre_ts_coup_de_vent',
    fighterId: 'franky_pre_ts',
    slot: 'W_U',
    name: 'BF-36: Max Cola Coup de Vent',
    description: 'Nối ống chữ T giữa hai tay phóng đại bác khí nén thổi bay cả xưởng đóng tàu.',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 210,
    range: 15.0,
    cd: 4.8,
    type: 'cannon_beam_wave',
    guardBreak: true,
    aoeRadius: 8.2,
    knockback: 30,
    minFormTier: 0,
    goldPrice: 3_200,
    diamondPrice: 145,
    accentHex: '#22d3ee',
  },
  {
    id: 'scroll_brook_pre_ts_yahazu_giri',
    fighterId: 'brook_pre_ts',
    slot: 'W_U',
    name: 'Hanauta Sancho: Yahazu Giri',
    description: 'Lướt kiếm tốc độ vô hình qua đối thủ — ba bước chân sau vết chém mới phát nổ!',
    animeTag: 'Canon',
    rarity: 'LEGENDARY',
    damage: 208,
    range: 14.5,
    cd: 4.5,
    type: 'soru_teleport_strike',
    guardBreak: true,
    knockback: 26,
    minFormTier: 0,
    goldPrice: 3_100,
    diamondPrice: 140,
    accentHex: '#a78bfa',
  },
  {
    id: 'scroll_nami_pre_ts_mirage_cyclone',
    fighterId: 'nami_pre_ts',
    slot: 'S_U',
    name: 'Mirage & Cyclone Tempo',
    description: 'Tạo ảo ảnh khúc xạ nhiệt kết hợp lốc xoáy boomerang đánh bật mục tiêu áp sát.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 164,
    range: 11.5,
    cd: 3.8,
    type: 'tornado_slash_aoe',
    aoeRadius: 6.4,
    knockback: 18,
    minFormTier: 0,
    goldPrice: 1_800,
    diamondPrice: 80,
    accentHex: '#0ea5e9',
  },
  {
    id: 'scroll_usopp_sogeking_atlas_impact',
    fighterId: 'usopp_sogeking',
    slot: 'S_I',
    name: 'Impact Dial & Atlas Suisei',
    description: 'Hấp thụ xung lực bằng Vỏ Ốc Impact Dial Skypiea rồi bắn sao chổi bọ cánh cứng khổng lồ.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 188,
    range: 13.8,
    cd: 4.3,
    type: 'cannon_beam_wave',
    guardBreak: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_400,
    diamondPrice: 110,
    accentHex: '#f59e0b',
  },
  {
    id: 'scroll_chopper_pre_ts_horn_colon',
    fighterId: 'chopper_pre_ts',
    slot: 'S_U',
    name: 'Horn Point: Roseo Colonnade',
    description: 'Biến hình sừng tuần lộc khổng lồ húc tung hàng loạt mục tiêu lên không trung.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 170,
    range: 11.0,
    cd: 3.9,
    type: 'dash_punch_blitz',
    knockback: 21,
    minFormTier: 0,
    goldPrice: 1_900,
    diamondPrice: 85,
    accentHex: '#ec4899',
  },
  {
    id: 'scroll_robin_pre_ts_wing_slap',
    fighterId: 'robin_pre_ts',
    slot: 'S_U',
    name: 'Cien Fleur: Wing & Ocho Clutch',
    description: 'Đôi cánh hoa trăm tay nâng bổng cơ thể né đòn rồi khóa vặn đối thủ từ trên cao.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 174,
    range: 12.0,
    cd: 4.0,
    type: 'ground_slam_aoe',
    aoeRadius: 6.6,
    knockback: 19,
    minFormTier: 0,
    goldPrice: 2_100,
    diamondPrice: 95,
    accentHex: '#c084fc',
  },
  {
    id: 'scroll_franky_pre_ts_strong_right',
    fighterId: 'franky_pre_ts',
    slot: 'S_U',
    name: 'Strong Right & Fresh Fire',
    description: 'Phóng nắm đấm xích sắt kéo mục tiêu lại gần rồi phun bão lửa nhiệt độ cao.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 186,
    range: 12.8,
    cd: 4.1,
    type: 'red_hawk_fire_beam',
    burn: true,
    knockback: 22,
    minFormTier: 0,
    goldPrice: 2_400,
    diamondPrice: 110,
    accentHex: '#06b6d4',
  },
  {
    id: 'scroll_brook_pre_ts_lullaby_flanc',
    fighterId: 'brook_pre_ts',
    slot: 'S_I',
    name: 'Nemuriuta Flanc · Khúc Hát Ru Ngủ',
    description: 'Gảy vĩ cầm trên thanh kiếm ru mê đối thủ trước khi tung nhát đâm băng giá chuẩn xác.',
    animeTag: 'Canon',
    rarity: 'EPIC',
    damage: 184,
    range: 12.5,
    cd: 4.2,
    type: 'tornado_slash_aoe',
    aoeRadius: 6.8,
    knockback: 20,
    minFormTier: 0,
    goldPrice: 2_350,
    diamondPrice: 108,
    accentHex: '#2dd4bf',
  },
] as const;

export const ADVANCED_OBSERVATION_HAKI_ITEM_ID = 'scroll_future_sight_kenbunshoku' as const;
export const ADVANCED_OBSERVATION_HAKI_GOLD_PRICE = 6_800 as const;
export const ADVANCED_OBSERVATION_HAKI_DIAMOND_PRICE = 280 as const;

export const ADVANCED_OBSERVATION_HAKI_SCROLL_ENTRY: SkillScrollEntry = {
  id: ADVANCED_OBSERVATION_HAKI_ITEM_ID,
  fighterId: 'katakuri_mochi',
  slot: 'S_I',
  name: 'Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai',
  description:
    'Mở khóa khả năng nhìn trước tương lai trong đấu 1v1: Khi đối thủ tung Chiêu Cuối (Ultimate) và bạn đủ ≥ 150 Nộ, cho phép kích hoạt QTE Thấu Thị Tương Lai để né hoàn toàn sát thương Chiêu Cuối!',
  animeTag: 'Canon',
  rarity: 'LEGENDARY',
  damage: 0,
  range: 18.0,
  cd: 0,
  type: 'future_sight_ultimate_dodge',
  hakiLightning: true,
  minFormTier: 0,
  goldPrice: ADVANCED_OBSERVATION_HAKI_GOLD_PRICE,
  diamondPrice: ADVANCED_OBSERVATION_HAKI_DIAMOND_PRICE,
  accentHex: '#e11d48',
};

export function isAdvancedObservationHakiOwned(
  profile:
    | {
        ownedSkillScrolls?: readonly string[] | null;
        ownedScrolls?: readonly string[] | null;
        ownedCosmetics?: readonly string[] | null;
      }
    | null
    | undefined
): boolean {
  if (!profile) return false;
  return Boolean(
    profile.ownedSkillScrolls?.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID) ||
      profile.ownedScrolls?.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID) ||
      profile.ownedCosmetics?.includes(ADVANCED_OBSERVATION_HAKI_ITEM_ID)
  );
}

export function getScrollsForFighter(id: FighterId): SkillScrollEntry[] {
  return SKILL_SCROLL_CATALOG.filter((s) => s.fighterId === id);
}

export function getScrollById(id: string | null | undefined): SkillScrollEntry | null {
  if (!id) return null;
  if (id === ADVANCED_OBSERVATION_HAKI_ITEM_ID) {
    return ADVANCED_OBSERVATION_HAKI_SCROLL_ENTRY;
  }
  return SKILL_SCROLL_CATALOG.find((s) => s.id === id) ?? null;
}

export const SKILL_VARIANTS: readonly SkillVariantEntry[] = [
  {
    id: 'skill1_default',
    slot: 1,
    name: 'Lối Đánh Chuẩn (Balanced Core)',
    playstyleTag: 'Cân Bằng',
    description: 'Tốc độ ra đòn, tầm đánh và sát thương tiêu chuẩn cân bằng mọi kèo đấu.',
    goldPrice: 0,
    diamondPrice: 0,
    rangeMult: 1.0,
    damageMult: 1.0,
    cooldownMult: 1.0,
  },
  {
    id: 'skill1_blitz',
    slot: 1,
    name: 'Biến Thể Áp Sát (Close-Quarters Rush)',
    playstyleTag: 'Áp Sát Nhanh',
    description: 'Giảm 15% hồi chiêu để nối combo liên tục, đổi lại giảm 12% tầm vươn.',
    goldPrice: 2_400,
    diamondPrice: 110,
    rangeMult: 0.88,
    damageMult: 0.96,
    cooldownMult: 0.85,
  },
  {
    id: 'skill1_sniper',
    slot: 1,
    name: 'Biến Thể Tầm Xa (Long-Range Poke)',
    playstyleTag: 'Cấu Rỉa Xa',
    description: 'Tăng 22% tầm chưởng khí / vươn đòn, đổi lại tăng 14% thời gian hồi chiêu.',
    goldPrice: 2_400,
    diamondPrice: 110,
    rangeMult: 1.22,
    damageMult: 0.95,
    cooldownMult: 1.14,
  },
  {
    id: 'skill2_default',
    slot: 2,
    name: 'Tuyệt Kỹ Chuẩn (Standard Super)',
    playstyleTag: 'Cân Bằng',
    description: 'Sát thương phá giáp và độ đẩy lùi chuẩn mực khi tốn Thanh Nộ.',
    goldPrice: 0,
    diamondPrice: 0,
    rangeMult: 1.0,
    damageMult: 1.0,
    cooldownMult: 1.0,
  },
  {
    id: 'skill2_breaker',
    slot: 2,
    name: 'Biến Thể Xuyên Giáp (Guard Crusher)',
    playstyleTag: 'Phá Khiên',
    description: 'Tăng 8% lực công kích cận chiến nhưng thu hẹp 10% bán kính nổ.',
    goldPrice: 2_800,
    diamondPrice: 130,
    rangeMult: 0.9,
    damageMult: 1.06,
    cooldownMult: 1.08,
  },
  {
    id: 'skill2_vortex',
    slot: 2,
    name: 'Biến Thể Xoáy Rộng (Wide Arena Control)',
    playstyleTag: 'Diện Rộng',
    description: 'Mở rộng 20% vùng ảnh hưởng khống chế nhóm, sát thương đơn mục tiêu giảm 8%.',
    goldPrice: 2_800,
    diamondPrice: 130,
    rangeMult: 1.2,
    damageMult: 0.92,
    cooldownMult: 1.04,
  },
] as const;

// ==================== K.O. FINISHERS & WANTED POSTER FRAMES ====================

export interface CosmeticItemEntry {
  id: string;
  category: 'KO_EFFECT' | 'POSTER_FRAME' | 'HAKI_MASTERY';
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  goldPrice: number | null;
  diamondPrice: number;
  vipIncluded?: boolean;
  accentHex: string;
}

export const COSMETIC_ITEMS: readonly CosmeticItemEntry[] = [
  // ---- 6 K.O. FINISHERS ----
  {
    id: 'ko_default',
    category: 'KO_EFFECT',
    name: 'Chấn Động Hải Trình',
    nameEn: 'Grand Line Shockwave',
    description: 'Hiệu ứng sóng xung kích đại dương & ánh kim K.O. mặc định.',
    descriptionEn: 'Classic oceanic golden shockwave & bold K.O. impact burst.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#f59e0b',
  },
  {
    id: 'ko_conqueror_lightning',
    category: 'KO_EFFECT',
    name: 'Sét Bá Vương Tím-Đen K.O.',
    nameEn: "Conqueror's Haki Black Lightning",
    description: 'Cột sét Haki Đỏ-Đen xé toạc bầu trời kèm sóng xung kích Bá Vương khi hạ gục đối thủ.',
    descriptionEn: 'Crimson-black Conqueror Haki lightning arcs tearing across the arena on K.O.',
    goldPrice: 3_800,
    diamondPrice: 160,
    accentHex: '#ef4444',
  },
  {
    id: 'ko_sun_nika_drums',
    category: 'KO_EFFECT',
    name: 'Nhịp Trống Giải Phóng Nika K.O.',
    nameEn: 'Drums of Liberation Sun Burst',
    description: 'Bùng nổ hào quang Mặt Trời Gear 5, vòng mây trắng và nhịp trống Giải Phóng quanh màn hình K.O.',
    descriptionEn: 'Radiant Gear 5 Nika sunbeams, cloud rings, and liberation drumbeat shockwaves.',
    goldPrice: null,
    diamondPrice: 260,
    accentHex: '#fde047',
  },
  {
    id: 'ko_magma_meteor',
    category: 'KO_EFFECT',
    name: 'Mưa Thiên Thạch Dung Nham K.O.',
    nameEn: 'Ryusei Kazan Magma Eruption',
    description: 'Miệng núi lửa dung nham bùng cháy cùng mưa thiên thạch rực lửa nghiền nát chiến trường.',
    descriptionEn: 'Molten volcanic crater eruption with blazing magma meteors and rising embers.',
    goldPrice: 4_800,
    diamondPrice: 220,
    accentHex: '#f97316',
  },
  {
    id: 'ko_ice_age_shatter',
    category: 'KO_EFFECT',
    name: 'Kỷ Băng Hà Vỡ Vụn K.O.',
    nameEn: 'Ice Age Glacial Shatter',
    description: 'Đóng băng toàn bộ khoảnh khắc hạ gục trong tinh thể băng giá rồi vỡ tan thành bão tuyết.',
    descriptionEn: 'Sub-zero frost nova encasing the finisher in crystalline shards that shatter on impact.',
    goldPrice: 4_600,
    diamondPrice: 210,
    accentHex: '#38bdf8',
  },
  {
    id: 'ko_ragnarok_nidhoggr',
    category: 'KO_EFFECT',
    name: 'Lôi Ấn Hắc Long Ragnarok K.O.',
    nameEn: 'Nidhoggr Ragnarok Cataclysm',
    description: 'Cổ ngữ Bắc Âu Elbaf bừng sáng cùng Hắc Lôi Thần Long giáng đòn kết liễu hủy diệt.',
    descriptionEn: 'Glowing Elbaf Nordic runes channeling black-violet dragon lightning cataclysm.',
    goldPrice: null,
    diamondPrice: 340,
    accentHex: '#c084fc',
  },

  // ---- 6 WANTED POSTER FRAMES ----
  {
    id: 'frame_parchment',
    category: 'POSTER_FRAME',
    name: 'Giấy Truy Nã Cổ Điển',
    nameEn: 'Classic Marine Parchment',
    description: 'Tấm giấy truy nã cổ điển với đinh tán đồng chuẩn Tổng Bộ Hải Quân.',
    descriptionEn: 'Aged Marine bounty parchment framed with classic bronze corner rivets.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#d6b887',
  },
  {
    id: 'frame_yonko_crimson',
    category: 'POSTER_FRAME',
    name: 'Viền Tứ Hoàng Hắc Hỏa',
    nameEn: 'Emperor Crimson Flame',
    description: 'Khung Truy Nã rực lửa đỏ đen Tứ Hoàng dành cho cao thủ thống trị Tân Thế Giới.',
    descriptionEn: 'Blazing crimson-black Emperor flame aura reserved for New World legends.',
    goldPrice: 4_200,
    diamondPrice: 180,
    accentHex: '#dc2626',
  },
  {
    id: 'frame_vip_gold',
    category: 'POSTER_FRAME',
    name: 'Khung Hoàng Kim Thẻ Tháng VIP',
    nameEn: 'Imperial VIP 24K Gold',
    description: 'Khung Truy Nã vương miện mạ vàng 24K đặc quyền Hải Tặc VIP (hoặc mở khóa Kim Cương).',
    descriptionEn: '24K gilded crown bevel Wanted frame included with VIP Monthly Pass.',
    goldPrice: null,
    diamondPrice: 320,
    vipIncluded: true,
    accentHex: '#fbbf24',
  },
  {
    id: 'frame_nika_cloud',
    category: 'POSTER_FRAME',
    name: 'Khung Mây Bạch Quang Nika',
    nameEn: 'Sun God Cloud Halo Frame',
    description: 'Vòng mây bạch kim lơ lửng cùng tia nắng Thần Mặt Trời bao bọc lệnh truy nã.',
    descriptionEn: 'Luminous white-gold Gear 5 hagoromo cloud wreath glowing around your bounty poster.',
    goldPrice: 5_200,
    diamondPrice: 240,
    accentHex: '#fef08a',
  },
  {
    id: 'frame_elbaf_runes',
    category: 'POSTER_FRAME',
    name: 'Khung Cổ Ngữ Cự Nhân Elbaf',
    nameEn: 'Elbaf Giant Runic Frame',
    description: 'Khắc cổ ngữ chiến binh Elbaf phát sáng tím huyền bí trên nền đá cổ đại.',
    descriptionEn: 'Ancient Elbaf warrior stone frame etched with glowing violet runic sigils.',
    goldPrice: 5_600,
    diamondPrice: 260,
    accentHex: '#a855f7',
  },
  {
    id: 'frame_marine_justice',
    category: 'POSTER_FRAME',
    name: 'Khung Công Lý Nguyên Soái',
    nameEn: 'Fleet Admiral Justice Gold',
    description: 'Huy hiệu Công Lý Hải Quân mạ vàng & viền xanh lam uy nghiêm của Nguyên Soái.',
    descriptionEn: 'Prestigious Navy Fleet Admiral crest with azure steel and gilded justice trim.',
    goldPrice: 4_400,
    diamondPrice: 200,
    accentHex: '#60a5fa',
  },
  // ---- GLOBAL ACCOUNT COMBAT MASTERY: ADVANCED OBSERVATION HAKI (FUTURE SIGHT) ----
  {
    id: ADVANCED_OBSERVATION_HAKI_ITEM_ID,
    category: 'HAKI_MASTERY',
    name: 'Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai',
    nameEn: 'Advanced Observation Haki · Future Sight',
    description:
      'Mở khóa khả năng nhìn trước tương lai trong đấu 1v1: Khi đối thủ tung Chiêu Cuối (Ultimate) và bạn đủ ≥ 150 Nộ, cho phép kích hoạt QTE Thấu Thị Tương Lai để né hoàn toàn sát thương Chiêu Cuối!',
    descriptionEn:
      'Unlocks Future Sight in 1v1 duels: When your opponent unleashes their Ultimate and you have ≥ 150 Rage, trigger Future Sight QTE to completely evade their Ultimate!',
    goldPrice: ADVANCED_OBSERVATION_HAKI_GOLD_PRICE,
    diamondPrice: ADVANCED_OBSERVATION_HAKI_DIAMOND_PRICE,
    accentHex: '#e11d48',
  },
] as const;

// ==================== AWAKEN TIER UNLOCK COSTS ====================

export const AWAKEN_TIER_COSTS: Record<number, { gold: number; diamonds: number; label: string }> = {
  2: {
    gold: 12_000,
    diamonds: 420,
    label: 'Thức Tỉnh Cấp 2 (Gear 2 / Asura / Diable / Thanh Long / Thức Tỉnh)',
  },
  3: {
    gold: 28_000,
    diamonds: 980,
    label: 'Thức Tỉnh Cấp 3 (Gear 3 / Vua Địa Ngục / Ifrit Jambe / Nhân Thú Hybrid)',
  },
  4: {
    gold: 58_000,
    diamonds: 1_980,
    label: 'Thức Tỉnh Cấp 4 (Gear 4 Boundman & Snakeman / Hỏa Long / Nidhogg)',
  },
  5: {
    gold: 388_000,
    diamonds: 14_800,
    label: 'Thức Tỉnh Thần Mặt Trời Nika (Gear 5 · SSS+)',
  },
};

export function getAwakenTierUnlockCost(
  fighterId: FighterId | string,
  nextTier: number
): { gold: number; diamonds: number; label: string } | null {
  if (!Number.isInteger(nextTier) || nextTier < 2 || !AWAKEN_TIER_COSTS[nextTier]) {
    return null;
  }

  // Luffy Gear 5 Sun God Nika (SSS+ Apex Awakening)
  if ((fighterId === 'luffy' || fighterId === 'luffy_post_ts') && nextTier === 5) {
    return {
      gold: 388_000,
      diamonds: 14_800,
      label: 'Thức Tỉnh Thần Mặt Trời Nika (Gear 5 · SSS+)',
    };
  }

  // Loki Elbaf (SSS+ 4-Form Sovereign + Winged Black Dragon Níðhöggr)
  if (fighterId === 'loki_elbaf') {
    if (nextTier === 2) {
      return {
        gold: 135_000,
        diamonds: 4_980,
        label: 'Giải Ấn Búa Sét Ragnir · SSS+',
      };
    }
    if (nextTier === 3) {
      return {
        gold: 245_000,
        diamonds: 8_980,
        label: 'Bán Hắc Long Níðhöggr · SSS+',
      };
    }
    if (nextTier === 4) {
      return {
        gold: 398_000,
        diamonds: 14_980,
        label: 'Hắc Long Thần Thoại Níðhöggr · SSS+',
      };
    }
  }

  // Other SSS+ Mythic Sovereigns (Roger, Shanks, Whitebeard, Blackbeard, Garp, Sengoku, Rayleigh)
  const fighter = FIGHTER_CATALOG[fighterId as FighterId];
  if (fighter?.tier === 'SSS+') {
    if (nextTier === 2) {
      return {
        gold: 118_000,
        diamonds: 4_280,
        label: 'Thức Tỉnh Cấp 2 · Bá Vương SSS+',
      };
    }
    if (nextTier === 3) {
      return {
        gold: 218_000,
        diamonds: 7_880,
        label: 'Thức Tỉnh Cấp 3 · Huyền Thoại SSS+',
      };
    }
    if (nextTier === 4) {
      return {
        gold: 328_000,
        diamonds: 11_880,
        label: 'Thức Tỉnh Cấp 4 · Tối Thượng SSS+',
      };
    }
    if (nextTier === 5) {
      return {
        gold: 388_000,
        diamonds: 14_800,
        label: 'Thức Tỉnh Thần Thoại Cấp 5 · SSS+',
      };
    }
  }

  return AWAKEN_TIER_COSTS[nextTier] ?? null;
}

// ==================== 12-TIER VIP SYSTEM (VIP 0 -> VIP 12) & VIP MONTHLY CLUB ====================

export type VipLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export const MAX_VIP_LEVEL = 12;

export interface VipTierDefinition {
  level: VipLevel;
  titleVi: string;
  titleEn: string;
  badgeHex: string;
  /** Cumulative VIP points required from top-ups, VIP Club, Bounty Pass & collection unlocks */
  minVipPoints: number;
  dailyGold: number;
  dailyDiamonds: number;
  bountyBoostPct: number;
  goldBoostPct: number;
  shopDiscountPct: number;
  freeWheelSpinsPerDay: number;
  perksVi: string[];
  perksEn: string[];
}

export const VIP_TIERS_CATALOG: readonly VipTierDefinition[] = [
  {
    level: 0,
    titleVi: 'Tân Binh Hải Tặc',
    titleEn: 'East Blue Sailor',
    badgeHex: '#94a3b8',
    minVipPoints: 0,
    dailyGold: 0,
    dailyDiamonds: 0,
    bountyBoostPct: 0,
    goldBoostPct: 0,
    shopDiscountPct: 0,
    freeWheelSpinsPerDay: 1,
    perksVi: [
      '1 lượt Vòng Quay Kho Báu miễn phí mỗi ngày',
      'Tham gia đầy đủ Sự Kiện Cày Vàng & Mốc Truy Nã Miễn Phí',
    ],
    perksEn: [
      '1 Free Daily Treasure Wheel spin',
      'Full access to Free Bounty Milestones & LiveOps Gold Events',
    ],
  },
  {
    level: 1,
    titleVi: 'VIP 1 Tân Tinh',
    titleEn: 'VIP 1 Rising Rookie',
    badgeHex: '#38bdf8',
    minVipPoints: 100,
    dailyGold: 500,
    dailyDiamonds: 8,
    bountyBoostPct: 10,
    goldBoostPct: 15,
    shopDiscountPct: 5,
    freeWheelSpinsPerDay: 1,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +500 Vàng & +8 Kim Cương',
      'Tăng +10% Tiền Truy Nã (Beri) & +15% Vàng sau mọi trận đấu',
      'Giảm giá -5% Cửa Hàng Skin, Bí Kíp & Bảng Ngọc',
      'Huy hiệu xanh Tân Tinh cạnh tên ở sảnh & hồ sơ',
    ],
    perksEn: [
      'Daily VIP Supply: +500 Gold & +8 Diamonds',
      '+10% Match Bounty gain & +15% Match Gold bonus',
      '5% Shop discount on Skins, Scrolls & Runes',
      'Sky-blue Rookie badge next to your name in the lobby & profile',
    ],
  },
  {
    level: 2,
    titleVi: 'VIP 2 Siêu Tân Tinh',
    titleEn: 'VIP 2 Supernova',
    badgeHex: '#22d3ee',
    minVipPoints: 300,
    dailyGold: 900,
    dailyDiamonds: 15,
    bountyBoostPct: 20,
    goldBoostPct: 30,
    shopDiscountPct: 8,
    freeWheelSpinsPerDay: 2,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +900 Vàng & +15 Kim Cương',
      'Tăng +20% Tiền Truy Nã & +30% Vàng thưởng trận đấu',
      'Giảm giá -8% toàn Cửa Hàng + 2 lượt Quay Kho Báu miễn phí/ngày',
      'Mở khóa Khung Truy Nã Hoàng Kim & Huy hiệu Siêu Tân Tinh Sabaody',
    ],
    perksEn: [
      'Daily VIP Supply: +900 Gold & +15 Diamonds',
      '+20% Match Bounty gain & +30% Match Gold bonus',
      '8% Shop discount + 2 Free Treasure Wheel spins/day',
      'Unlocks Golden VIP Wanted Poster Frame & Supernova Crest',
    ],
  },
  {
    level: 3,
    titleVi: 'VIP 3 Thất Vũ Hải',
    titleEn: 'VIP 3 Warlord of the Sea',
    badgeHex: '#a855f7',
    minVipPoints: 700,
    dailyGold: 1_500,
    dailyDiamonds: 25,
    bountyBoostPct: 30,
    goldBoostPct: 45,
    shopDiscountPct: 12,
    freeWheelSpinsPerDay: 2,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +1,500 Vàng & +25 Kim Cương',
      'Tăng +30% Tiền Truy Nã & +45% Vàng thưởng trận đấu',
      'Giảm giá -12% Cửa Hàng + 2 lượt Quay Kho Báu miễn phí/ngày',
      'Ấn Thất Vũ Hải cạnh tên ở sảnh & hồ sơ',
    ],
    perksEn: [
      'Daily VIP Supply: +1,500 Gold & +25 Diamonds',
      '+30% Match Bounty gain & +45% Match Gold bonus',
      '12% Shop discount + 2 Free Treasure Wheel spins/day',
      'Warlord crest next to your name in the lobby & profile',
    ],
  },
  {
    level: 4,
    titleVi: 'VIP 4 Tư Lệnh Hoàng Đế',
    titleEn: 'VIP 4 Yonko Commander',
    badgeHex: '#f97316',
    minVipPoints: 1_400,
    dailyGold: 2_400,
    dailyDiamonds: 40,
    bountyBoostPct: 42,
    goldBoostPct: 60,
    shopDiscountPct: 15,
    freeWheelSpinsPerDay: 3,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +2,400 Vàng & +40 Kim Cương',
      'Tăng +42% Tiền Truy Nã & +60% Vàng thưởng trận đấu',
      'Giảm giá -15% Cửa Hàng + 3 lượt Quay Kho Báu miễn phí/ngày',
      'Khung tên Tư Lệnh Hoàng Đế lửa đỏ ở sảnh & hồ sơ',
    ],
    perksEn: [
      'Daily VIP Supply: +2,400 Gold & +40 Diamonds',
      '+42% Match Bounty gain & +60% Match Gold bonus',
      '15% Shop discount + 3 Free Treasure Wheel spins/day',
      'Blazing Yonko Commander name frame in the lobby & profile',
    ],
  },
  {
    level: 5,
    titleVi: 'VIP 5 Đô Đốc Hải Quân',
    titleEn: 'VIP 5 Marine Admiral',
    badgeHex: '#eab308',
    minVipPoints: 2_600,
    dailyGold: 3_600,
    dailyDiamonds: 60,
    bountyBoostPct: 55,
    goldBoostPct: 80,
    shopDiscountPct: 18,
    freeWheelSpinsPerDay: 3,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +3,600 Vàng & +60 Kim Cương',
      'Tăng +55% Tiền Truy Nã & +80% Vàng thưởng trận đấu',
      'Giảm giá -18% Cửa Hàng + 3 lượt Quay Kho Báu miễn phí/ngày',
      'Áo Choàng Công Lý Đô Đốc Tổng Bộ Marineford rực sáng',
    ],
    perksEn: [
      'Daily VIP Supply: +3,600 Gold & +60 Diamonds',
      '+55% Match Bounty gain & +80% Match Gold bonus',
      '18% Shop discount + 3 Free Treasure Wheel spins/day',
      'Marineford Golden Justice Admiral Mantle insignia',
    ],
  },
  {
    level: 6,
    titleVi: 'VIP 6 Thủy Sư Đô Đốc',
    titleEn: 'VIP 6 Fleet Admiral',
    badgeHex: '#f59e0b',
    minVipPoints: 4_200,
    dailyGold: 5_200,
    dailyDiamonds: 85,
    bountyBoostPct: 68,
    goldBoostPct: 100,
    shopDiscountPct: 21,
    freeWheelSpinsPerDay: 4,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +5,200 Vàng & +85 Kim Cương',
      'Tăng +68% Tiền Truy Nã & X2 (+100%) Vàng thưởng trận đấu',
      'Giảm giá -21% toàn Cửa Hàng + 4 lượt Quay Kho Báu miễn phí/ngày',
      'Ấn Thống Soái Thủy Sư Đô Đốc Tổng Bộ Hải Quân',
    ],
    perksEn: [
      'Daily VIP Supply: +5,200 Gold & +85 Diamonds',
      '+68% Match Bounty gain & 2X (+100%) Match Gold bonus',
      '21% Shop discount + 4 Free Treasure Wheel spins/day',
      'Supreme Fleet Admiral Command Seal & Golden Banner',
    ],
  },
  {
    level: 7,
    titleVi: 'VIP 7 Ngũ Hoàng Tân Thế Giới',
    titleEn: 'VIP 7 Fifth Emperor',
    badgeHex: '#10b981',
    minVipPoints: 6_500,
    dailyGold: 7_200,
    dailyDiamonds: 115,
    bountyBoostPct: 82,
    goldBoostPct: 120,
    shopDiscountPct: 24,
    freeWheelSpinsPerDay: 4,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +7,200 Vàng & +115 Kim Cương',
      'Tăng +82% Tiền Truy Nã & +120% Vàng thưởng trận đấu',
      'Giảm giá -24% toàn Cửa Hàng + 4 lượt Quay Kho Báu miễn phí/ngày',
      'Hào quang Ngọc Lục Bảo Ngũ Hoàng Tân Thế Giới',
    ],
    perksEn: [
      'Daily VIP Supply: +7,200 Gold & +115 Diamonds',
      '+82% Match Bounty gain & +120% Match Gold bonus',
      '24% Shop discount + 4 Free Treasure Wheel spins/day',
      'Emerald-Cyan Fifth Emperor New World Crown Aura',
    ],
  },
  {
    level: 8,
    titleVi: 'VIP 8 Tứ Hoàng Bá Chủ',
    titleEn: 'VIP 8 Supreme Yonko',
    badgeHex: '#ef4444',
    minVipPoints: 9_500,
    dailyGold: 9_800,
    dailyDiamonds: 150,
    bountyBoostPct: 96,
    goldBoostPct: 145,
    shopDiscountPct: 27,
    freeWheelSpinsPerDay: 5,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +9,800 Vàng & +150 Kim Cương',
      'Tăng +96% Tiền Truy Nã & +145% Vàng thưởng trận đấu',
      'Giảm giá -27% toàn Cửa Hàng + 5 lượt Quay Kho Báu miễn phí/ngày',
      'Sét Hắc Hỏa Haki Bá Vương Tứ Hoàng chẻ đôi bầu trời',
    ],
    perksEn: [
      'Daily VIP Supply: +9,800 Gold & +150 Diamonds',
      '+96% Match Bounty gain & +145% Match Gold bonus',
      '27% Shop discount + 5 Free Treasure Wheel spins/day',
      'Sky-Splitting Crimson Conqueror Haki Yonko Emblem',
    ],
  },
  {
    level: 9,
    titleVi: 'VIP 9 Huyền Thoại God Valley',
    titleEn: 'VIP 9 God Valley Legend',
    badgeHex: '#c084fc',
    minVipPoints: 13_500,
    dailyGold: 13_000,
    dailyDiamonds: 195,
    bountyBoostPct: 110,
    goldBoostPct: 170,
    shopDiscountPct: 30,
    freeWheelSpinsPerDay: 5,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +13,000 Vàng & +195 Kim Cương',
      'Tăng +110% Tiền Truy Nã & +170% Vàng thưởng trận đấu',
      'Giảm giá -30% toàn Cửa Hàng + 5 lượt Quay Kho Báu miễn phí/ngày',
      'Tinh vân Thạch Anh Tím Huyền Thoại God Valley bất diệt',
    ],
    perksEn: [
      'Daily VIP Supply: +13,000 Gold & +195 Diamonds',
      '+110% Match Bounty gain & +170% Match Gold bonus',
      '30% Shop discount + 5 Free Treasure Wheel spins/day',
      'Amethyst Starlight God Valley Mythic Legend Crest',
    ],
  },
  {
    level: 10,
    titleVi: 'VIP 10 Vua Hải Tặc Laugh Tale',
    titleEn: 'VIP 10 Pirate King of Laugh Tale',
    badgeHex: '#67e8f9',
    minVipPoints: 18_500,
    dailyGold: 16_800,
    dailyDiamonds: 245,
    bountyBoostPct: 125,
    goldBoostPct: 195,
    shopDiscountPct: 33,
    freeWheelSpinsPerDay: 6,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +16,800 Vàng & +245 Kim Cương',
      'Tăng +125% Tiền Truy Nã & +195% Vàng thưởng trận đấu',
      'Giảm giá -33% toàn Cửa Hàng + 6 lượt Quay Kho Báu miễn phí/ngày',
      'Vương miện Kim Cương Ngũ Sắc Vua Hải Tặc Laugh Tale',
    ],
    perksEn: [
      'Daily VIP Supply: +16,800 Gold & +245 Diamonds',
      '+125% Match Bounty gain & +195% Match Gold bonus',
      '33% Shop discount + 6 Free Treasure Wheel spins/day',
      'Iridescent Diamond Crown of Laugh Tale Pirate King',
    ],
  },
  {
    level: 11,
    titleVi: 'VIP 11 Thần Mặt Trời Nika',
    titleEn: 'VIP 11 Sun God Nika',
    badgeHex: '#fde047',
    minVipPoints: 25_000,
    dailyGold: 21_500,
    dailyDiamonds: 310,
    bountyBoostPct: 140,
    goldBoostPct: 220,
    shopDiscountPct: 36,
    freeWheelSpinsPerDay: 7,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +21,500 Vàng & +310 Kim Cương',
      'Tăng +140% Tiền Truy Nã & +220% Vàng thưởng trận đấu',
      'Giảm giá -36% toàn Cửa Hàng + 7 lượt Quay Kho Báu miễn phí/ngày',
      'Hào quang Mây Trắng Hoàng Kim Thần Mặt Trời Nika thức tỉnh',
    ],
    perksEn: [
      'Daily VIP Supply: +21,500 Gold & +310 Diamonds',
      '+140% Match Bounty gain & +220% Match Gold bonus',
      '36% Shop discount + 7 Free Treasure Wheel spins/day',
      'Awakened Solar-White Gold Sun God Nika Divine Halo',
    ],
  },
  {
    level: 12,
    titleVi: 'VIP 12 Bá Vương Thế Giới Tối Thượng',
    titleEn: 'VIP 12 Supreme World Sovereign',
    badgeHex: '#f43f5e',
    minVipPoints: 34_000,
    dailyGold: 28_000,
    dailyDiamonds: 400,
    bountyBoostPct: 160,
    goldBoostPct: 250,
    shopDiscountPct: 40,
    freeWheelSpinsPerDay: 8,
    perksVi: [
      'Quà đặc quyền mỗi ngày: +28,000 Vàng & +400 Kim Cương',
      'Tăng +160% Tiền Truy Nã & +250% (X3.5) Vàng thưởng trận đấu',
      'Giảm giá -40% toàn Cửa Hàng + 8 lượt Quay Kho Báu miễn phí/ngày',
      'Ngai Vàng Hồng Ngọc Vũ Trụ Bá Vương Thế Giới Tối Thượng độc tôn',
    ],
    perksEn: [
      'Daily VIP Supply: +28,000 Gold & +400 Diamonds',
      '+160% Match Bounty gain & +250% (3.5X) Match Gold bonus',
      '40% Shop discount + 8 Free Treasure Wheel spins/day',
      'Cosmic Ruby-Gold Supreme World Sovereign Throne Insignia',
    ],
  },
] as const;

export function getVipTierMeta(level: number): VipTierDefinition {
  const clamped = Math.max(0, Math.min(12, Math.floor(level))) as VipLevel;
  return VIP_TIERS_CATALOG[clamped] ?? VIP_TIERS_CATALOG[0];
}

export interface PlayerVipResolutionInput {
  vipPoints?: number;
  vipExpiresAtMs?: number;
  vipActive?: boolean;
  isPremiumPass?: boolean;
  firstTopUpCount?: number;
  firstTopUpPackagesUsed?: readonly string[];
  ownedSkinsCount?: number;
  ownedSkins?: readonly string[];
  ownedFightersCount?: number;
  ownedFighters?: readonly string[];
  nowMs?: number;
}

export interface ResolvedPlayerVipStatus {
  vipLevel: VipLevel;
  vipPoints: number;
  nextLevelPoints: number;
  pointsToNextLevel: number;
  progressPct: number;
  subscriptionActive: boolean;
  currentTier: VipTierDefinition;
  nextTier: VipTierDefinition | null;
  titleVi: string;
  titleEn: string;
  badgeHex: string;
  dailyGold: number;
  dailyDiamonds: number;
  bountyBoostPct: number;
  goldBoostPct: number;
  shopDiscountPct: number;
  freeWheelSpinsPerDay: number;
  perksVi: string[];
  perksEn: string[];
}

const TOPUP_PACKAGE_VIP_POINTS: Record<string, number> = {
  pack_diamonds_120: 140,
  pack_vip_monthly: 350,
  pack_bounty_growth_fund: 620,
  pack_diamonds_680: 680,
  pack_diamonds_1980: 1_980,
  pack_diamonds_6480: 4_500,
};

const TOPUP_COUNT_FALLBACK_POINTS = [0, 140, 490, 1_170, 2_850, 6_500] as const;

/**
 * Resolves a player's VIP 0–12 tier, cumulative VIP points, progress bar percentage & active multipliers
 * directly from existing `ClientUserProfile` / `ServerUserAccount` fields (including explicit `vipPoints`)!
 */
export function resolvePlayerVipStatus(
  opts: PlayerVipResolutionInput = {}
): ResolvedPlayerVipStatus {
  const now = opts.nowMs ?? Date.now();
  const expiresAt = opts.vipExpiresAtMs ?? 0;
  const subscriptionActive = Boolean(opts.vipActive) || expiresAt > now;

  let basePoints = 0;

  // 1. VIP Monthly Subscription standing
  if (subscriptionActive) {
    basePoints += 350;
  } else if (expiresAt > 0) {
    basePoints += 200;
  }

  // 2. Premium Bounty Pass standing
  if (opts.isPremiumPass) {
    basePoints += 320;
  }

  // 3. First-time / Top-up packages redeemed (including Admin CRM VIP point tokens)
  let explicitAdminSetPoints: number | null = null;
  let postSetAdditions = 0;
  let packPts = 0;

  if (Array.isArray(opts.firstTopUpPackagesUsed) && opts.firstTopUpPackagesUsed.length > 0) {
    for (const pkgId of opts.firstTopUpPackagesUsed) {
      if (pkgId.startsWith('admin_vip_pts_set_')) {
        const parsed = Number(pkgId.slice('admin_vip_pts_set_'.length));
        if (Number.isFinite(parsed) && parsed >= 0) {
          explicitAdminSetPoints = Math.round(parsed);
          postSetAdditions = 0;
        }
        continue;
      }

      let itemPts = 0;
      if (pkgId.startsWith('admin_vip_pts_add_')) {
        const parsed = Number(pkgId.slice('admin_vip_pts_add_'.length));
        itemPts = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
      } else if (pkgId.startsWith('admin_vip_pts_')) {
        itemPts = 220;
      } else if (pkgId === 'pack_vip_monthly' && (subscriptionActive || expiresAt > 0)) {
        // Avoid double-counting initial VIP monthly grant while rewarding loyal multi-pack buyers
        itemPts = 60;
      } else {
        itemPts = TOPUP_PACKAGE_VIP_POINTS[pkgId] ?? 220;
      }

      packPts += itemPts;
      if (explicitAdminSetPoints !== null) {
        postSetAdditions += itemPts;
      }
    }
  } else {
    const count = Math.max(0, Math.floor(opts.firstTopUpCount ?? 0));
    if (count > 0) {
      const idx = Math.min(TOPUP_COUNT_FALLBACK_POINTS.length - 1, count);
      packPts += TOPUP_COUNT_FALLBACK_POINTS[idx];
      if (count >= TOPUP_COUNT_FALLBACK_POINTS.length) {
        packPts += (count - (TOPUP_COUNT_FALLBACK_POINTS.length - 1)) * 1_200;
      }
    }
  }

  // 4. Roster & Skin collection investment (lets dedicated grinders edge toward VIP 1 & rewards collectors)
  const skinsCount = opts.ownedSkinsCount ?? opts.ownedSkins?.length ?? 1;
  const fightersCount = opts.ownedFightersCount ?? opts.ownedFighters?.length ?? 1;
  const extraSkins = Math.max(0, skinsCount - 1);
  const extraFighters = Math.max(0, fightersCount - 1);
  const collectionPts = extraSkins * 85 + extraFighters * 35;

  const derivedPoints = basePoints + packPts + collectionPts;

  let points =
    explicitAdminSetPoints !== null ? explicitAdminSetPoints + postSetAdditions : derivedPoints;

  if (typeof opts.vipPoints === 'number' && Number.isFinite(opts.vipPoints)) {
    const cleanExplicit = Math.max(0, Math.round(opts.vipPoints));
    if (explicitAdminSetPoints !== null) {
      points = Math.max(cleanExplicit, points);
    } else if (cleanExplicit > 0) {
      points = Math.max(cleanExplicit, derivedPoints);
    }
  }

  const vipPoints = Math.max(0, Math.round(points));

  let currentIdx = 0;
  for (let i = VIP_TIERS_CATALOG.length - 1; i >= 0; i--) {
    if (vipPoints >= VIP_TIERS_CATALOG[i].minVipPoints) {
      currentIdx = i;
      break;
    }
  }

  const currentTier = VIP_TIERS_CATALOG[currentIdx];
  const nextTier =
    currentIdx + 1 < VIP_TIERS_CATALOG.length ? VIP_TIERS_CATALOG[currentIdx + 1] : null;
  const nextLevelPoints = nextTier ? nextTier.minVipPoints : currentTier.minVipPoints;
  const pointsToNextLevel = nextTier ? Math.max(0, nextTier.minVipPoints - vipPoints) : 0;

  let progressPct = 100;
  if (nextTier) {
    const span = Math.max(1, nextTier.minVipPoints - currentTier.minVipPoints);
    progressPct = Math.max(
      0,
      Math.min(100, Math.round(((vipPoints - currentTier.minVipPoints) / span) * 1000) / 10)
    );
  }

  return {
    vipLevel: currentTier.level,
    vipPoints,
    nextLevelPoints,
    pointsToNextLevel,
    progressPct,
    subscriptionActive,
    currentTier,
    nextTier,
    titleVi: currentTier.titleVi,
    titleEn: currentTier.titleEn,
    badgeHex: currentTier.badgeHex,
    dailyGold: currentTier.dailyGold,
    dailyDiamonds: currentTier.dailyDiamonds,
    bountyBoostPct: currentTier.bountyBoostPct,
    goldBoostPct: currentTier.goldBoostPct,
    shopDiscountPct: currentTier.shopDiscountPct,
    freeWheelSpinsPerDay: currentTier.freeWheelSpinsPerDay,
    perksVi: [...currentTier.perksVi],
    perksEn: [...currentTier.perksEn],
  };
}

export const VIP_MONTHLY_CONFIG = {
  durationDays: 30,
  priceVnd: 99_000,
  priceUsd: 4.99,
  diamondPurchasePrice: 480,
  instantDiamonds: 300,
  dailyDiamonds: 25,
  matchGoldBonusMultiplier: 1.3,
  extraDailyQuestSlots: 1,
  grantedFrameId: 'frame_vip_gold',
} as const;

export const BOUNTY_PASS_CONFIG = {
  seasonId: 'SEASON_1_ELBAF_DAWN',
  seasonName: 'Mùa 1: Bình Minh Elbaf & Marineford',
  premiumDiamondCost: 680,
  xpPerTier: 300,
  maxTier: 30,
} as const;

export interface BountyPassTierReward {
  tier: number;
  freeGold: number;
  freeDiamonds: number;
  premiumGold: number;
  premiumDiamonds: number;
  premiumCosmeticId?: string;
  premiumLabel?: string;
}

export const BOUNTY_PASS_TIERS: readonly BountyPassTierReward[] = Array.from(
  { length: 30 },
  (_, idx) => {
    const tier = idx + 1;
    const isMilestone = tier % 5 === 0;
    return {
      tier,
      freeGold: isMilestone ? 1_000 : 350,
      freeDiamonds: tier % 10 === 0 ? 15 : tier % 5 === 0 ? 6 : 0,
      premiumGold: isMilestone ? 1_800 : 600,
      premiumDiamonds: isMilestone ? 75 : 22,
      premiumCosmeticId:
        tier === 10
          ? 'ko_conqueror_lightning'
          : tier === 20
            ? 'frame_yonko_crimson'
            : tier === 30
              ? 'skin_golden_sovereign'
              : undefined,
      premiumLabel:
        tier === 10
          ? 'Hiệu ứng K.O. Sét Bá Vương'
          : tier === 20
            ? 'Khung Truy Nã Tứ Hoàng'
            : tier === 30
              ? 'Skin Mythic Hoàng Kim Đế Vương'
              : undefined,
    };
  }
);

// ==================== 7–30 DAY GRAND LINE LOGIN CALENDAR (MAX TIER-S HERO GIFTS!), QUESTS & REFERRAL ====================

export interface LoginDayReward {
  day: number;
  gold: number;
  diamonds: number;
  bountyBonus?: number;
  accountXp?: number;
  rewardFighterId?: FighterId;
  rewardRuneId?: string;
  duplicateHeroGold?: number;
  duplicateHeroDiamonds?: number;
  isMajorMilestone?: boolean;
  label: string;
  labelEn?: string;
}

export const MAX_LOGIN_REWARD_HERO_TIER = 'S' as const;
/** The one gift above that cap: the jackpot of the 30th day. */
export const LOGIN_JACKPOT_FIGHTER_ID: FighterId = 'law_surgeon';

export const ALLOWED_LOGIN_REWARD_HERO_TIERS = new Set<ExcitementTier>(['C', 'B', 'A', 'S']);

export function isAllowedLoginGiftFighter(fighterId: FighterId): boolean {
  const entry = FIGHTER_CATALOG[fighterId];
  return Boolean(entry && ALLOWED_LOGIN_REWARD_HERO_TIERS.has(entry.tier));
}

/**
 * 30-Day Grand Line Monthly Treasure & Free Hero Calendar:
 * - Ordinary days scale smoothly from 800 -> 6,500 Gold, 5 -> 45 Seastone Gems, +1.5M -> +25M Wanted Bounty, and 40 -> 180 Account XP,
 *   plus Starter, Epic & Legendary Runes on Days 5, 10, 14, 18, and 25.
 * - Strictly capped at MAX Tier `S` (NEVER `SS`, `SSS`, or `SSS+`), with Tier `S` heroes gifted EXCLUSIVELY on Day 7 and Day 30 (only 2 Tier-S heroes in 30 days!):
 *   Day 3: `robin_bloom` (Tier B) · Day 7: `zoro` (Tier S) · Day 14: Enma Legendary Rune Treasure Chest · Day 21: `sanji` (Tier A) · Day 30: `law_surgeon` (Tier S).
 */
export const THIRTY_DAY_LOGIN_REWARDS: readonly LoginDayReward[] = [
  {
    day: 1,
    gold: 900,
    diamonds: 0,
    bountyBonus: 1_500_000,
    accountXp: 40,
    label: 'Khởi Hành Biển Đông',
    labelEn: 'East Blue Departure',
  },
  {
    day: 2,
    gold: 1150,
    diamonds: 0,
    bountyBonus: 2_000_000,
    accountXp: 45,
    label: 'Tiếp Tế Làng Foosha',
    labelEn: 'Foosha Village Resupply',
  },
  {
    day: 3,
    gold: 1850,
    diamonds: 10,
    bountyBonus: 8_000_000,
    accountXp: 75,
    rewardFighterId: 'robin_bloom',
    duplicateHeroGold: 3_500,
    duplicateHeroDiamonds: 20,
    isMajorMilestone: true,
    label: 'Mốc 3 Ngày · Tặng Tướng Nico Robin',
    labelEn: 'Day 3 Gift · Free Hero Nico Robin',
  },
  {
    day: 4,
    gold: 1500,
    diamonds: 0,
    bountyBonus: 3_000_000,
    accountXp: 55,
    label: 'Hải Đồ Reverse Mountain',
    labelEn: 'Reverse Mountain Sea Chart',
  },
  {
    day: 5,
    gold: 1850,
    diamonds: 0,
    bountyBonus: 4_000_000,
    accountXp: 60,
    rewardRuneId: 'rune_red_starter',
    label: 'Ngọc Khởi Đầu · Haki Vũ Trang',
    labelEn: 'Starter Rune · Armament Haki',
  },
  {
    day: 6,
    gold: 2200,
    diamonds: 0,
    bountyBonus: 5_000_000,
    accountXp: 65,
    label: 'Chiến Lợi Phẩm Alabasta',
    labelEn: 'Alabasta War Spoils',
  },
  {
    day: 7,
    gold: 3500,
    diamonds: 30,
    bountyBonus: 25_000_000,
    accountXp: 130,
    rewardFighterId: 'zoro_pre_ts', // the S-tier Zoro; `zoro` is SS
    duplicateHeroGold: 8_000,
    duplicateHeroDiamonds: 50,
    isMajorMilestone: true,
    label: 'Mốc 7 Ngày · Tặng Tướng Xịn Hạng S Roronoa Zoro!',
    labelEn: 'Day 7 Milestone · Free S-Tier Hero Roronoa Zoro!',
  },
  {
    day: 8,
    gold: 2400,
    diamonds: 0,
    bountyBonus: 6_000_000,
    accountXp: 70,
    label: 'Chuông Vàng Đảo Trời Skypiea',
    labelEn: 'Skypiea Golden Bell',
  },
  {
    day: 9,
    gold: 2650,
    diamonds: 0,
    bountyBonus: 7_000_000,
    accountXp: 75,
    label: 'Kho Đóng Tàu Water 7',
    labelEn: 'Water 7 Shipyard Vault',
  },
  {
    day: 10,
    gold: 3000,
    diamonds: 0,
    bountyBonus: 8_500_000,
    accountXp: 85,
    rewardRuneId: 'rune_red_swordsman',
    label: 'Ngọc Sử Thi · Hắc Kiếm Sắc Bén',
    labelEn: 'Epic Rune · Razor Black Blade',
  },
  {
    day: 11,
    gold: 3200,
    diamonds: 0,
    bountyBonus: 9_500_000,
    accountXp: 90,
    label: 'Đột Phá Tháp Công Lý Enies Lobby',
    labelEn: 'Enies Lobby Tower Breakthrough',
  },
  {
    day: 12,
    gold: 3500,
    diamonds: 0,
    bountyBonus: 10_500_000,
    accountXp: 95,
    label: 'Báu Vật Thriller Bark',
    labelEn: 'Thriller Bark Shadow Hoard',
  },
  {
    day: 13,
    gold: 3800,
    diamonds: 0,
    bountyBonus: 12_000_000,
    accountXp: 100,
    label: 'Quần Đảo Sabaody Dậy Sóng',
    labelEn: 'Sabaody Supernova Surge',
  },
  {
    day: 14,
    gold: 5000,
    diamonds: 50,
    bountyBonus: 40_000_000,
    accountXp: 175,
    rewardRuneId: 'rune_red_enma',
    isMajorMilestone: true,
    label: 'Đại Rương 14 Ngày · Ngọc Huyền Thoại Cuồng Nộ Enma + 45 KC!',
    labelEn: 'Day 14 Treasure Chest · Legendary Enma Fury Rune + 45 Gems!',
  },
  {
    day: 15,
    gold: 4050,
    diamonds: 0,
    bountyBonus: 13_000_000,
    accountXp: 105,
    label: 'Vượt Ngục Đại Hải Ngục Impel Down',
    labelEn: 'Impel Down Great Breakout',
  },
  {
    day: 16,
    gold: 4300,
    diamonds: 0,
    bountyBonus: 14_000_000,
    accountXp: 110,
    label: 'Chiến Hào Tổng Bộ Marineford',
    labelEn: 'Marineford Summit Supply',
  },
  {
    day: 17,
    gold: 4650,
    diamonds: 0,
    bountyBonus: 15_000_000,
    accountXp: 115,
    label: 'Rương San Hô Đảo Người Cá',
    labelEn: 'Fish-Man Island Coral Chest',
  },
  {
    day: 18,
    gold: 5000,
    diamonds: 0,
    bountyBonus: 16_500_000,
    accountXp: 125,
    rewardRuneId: 'rune_purple_string',
    label: 'Ngọc Sử Thi · Tơ Huyết Doflamingo',
    labelEn: 'Epic Rune · Crimson String',
  },
  {
    day: 19,
    gold: 5250,
    diamonds: 0,
    bountyBonus: 17_500_000,
    accountXp: 130,
    label: 'Phòng Thí Nghiệm Punk Hazard',
    labelEn: 'Punk Hazard Research Vault',
  },
  {
    day: 20,
    gold: 5600,
    diamonds: 0,
    bountyBonus: 18_500_000,
    accountXp: 135,
    label: 'Đấu Trường Corrida Dressrosa',
    labelEn: 'Dressrosa Colosseum Prize',
  },
  {
    day: 21,
    gold: 7500,
    diamonds: 70,
    bountyBonus: 60_000_000,
    accountXp: 220,
    rewardFighterId: 'sanji_pre_ts', // the S-tier Sanji; `sanji` is SS
    duplicateHeroGold: 6_500,
    duplicateHeroDiamonds: 40,
    isMajorMilestone: true,
    label: 'Mốc 21 Ngày · Tặng Tướng Vinsmoke Sanji + 65 KC!',
    labelEn: 'Day 21 Milestone · Free Hero Vinsmoke Sanji + 65 Gems!',
  },
  {
    day: 22,
    gold: 5850,
    diamonds: 0,
    bountyBonus: 19_500_000,
    accountXp: 140,
    label: 'Phiến Đá Đỏ Đảo Zou',
    labelEn: 'Zou Road Poneglyph Tribute',
  },
  {
    day: 23,
    gold: 6100,
    diamonds: 0,
    bountyBonus: 20_500_000,
    accountXp: 145,
    label: 'Lâu Đài Đảo Bánh Whole Cake',
    labelEn: 'Whole Cake Chateau Chest',
  },
  {
    day: 24,
    gold: 6450,
    diamonds: 0,
    bountyBonus: 21_500_000,
    accountXp: 150,
    label: 'Hội Nghị Thế Giới Reverie',
    labelEn: 'Levely Royal Treasury',
  },
  {
    day: 25,
    gold: 6800,
    diamonds: 0,
    bountyBonus: 22_500_000,
    accountXp: 160,
    rewardRuneId: 'rune_green_room',
    label: 'Ngọc Sử Thi · Không Gian ROOM',
    labelEn: 'Epic Rune · Spatial ROOM',
  },
  {
    day: 26,
    gold: 7000,
    diamonds: 0,
    bountyBonus: 23_000_000,
    accountXp: 165,
    label: 'Kho Vàng Hoa Đô Wano Quốc',
    labelEn: 'Wano Flower Capital Gold',
  },
  {
    day: 27,
    gold: 7250,
    diamonds: 0,
    bountyBonus: 23_800_000,
    accountXp: 170,
    label: 'Đêm Hỏa Lễ Đảo Quỷ Onigashima',
    labelEn: 'Onigashima Fire Festival',
  },
  {
    day: 28,
    gold: 7450,
    diamonds: 0,
    bountyBonus: 24_400_000,
    accountXp: 175,
    label: 'Kho Công Nghệ Đảo Tương Lai Egghead',
    labelEn: 'Egghead Future Lab Cache',
  },
  {
    day: 29,
    gold: 7600,
    diamonds: 0,
    bountyBonus: 25_000_000,
    accountXp: 180,
    label: 'Chiến Bào Chiến Binh Khổng Lồ Elbaf',
    labelEn: 'Elbaf Giant Warrior Tribute',
  },
  {
    day: 30,
    gold: 12000,
    diamonds: 140,
    bountyBonus: 120_000_000,
    accountXp: 320,
    rewardFighterId: 'law_surgeon',
    duplicateHeroGold: 12_000,
    duplicateHeroDiamonds: 80,
    isMajorMilestone: true,
    label: 'Đại Kho Báu 30 Ngày · Tặng Tướng Đỉnh Cao Trafalgar Law!',
    labelEn: 'Day 30 Grand Jackpot · Free Apex Hero Trafalgar Law!',
  },
] as const;

export const SEVEN_DAY_LOGIN_REWARDS: readonly LoginDayReward[] = THIRTY_DAY_LOGIN_REWARDS.slice(0, 7);

export interface QuestTemplate {
  id: string;
  period: 'DAILY' | 'WEEKLY';
  title: string;
  target: number;
  activityPoints: number;
  rewardGold: number;
  rewardDiamonds: number;
  rewardPassXp: number;
  rewardRuneId?: string;
}

export const QUEST_TEMPLATES: readonly QuestTemplate[] = [
  {
    id: 'dq_play_1',
    period: 'DAILY',
    title: 'Tham chiến 1 trận bất kỳ (Đấu Hạng / Boss / 2v2 / AI)',
    target: 1,
    activityPoints: 25,
    rewardGold: 950,
    rewardDiamonds: 0,
    rewardPassXp: 130,
    rewardRuneId: 'rune_purple_crit_quest',
  },
  {
    id: 'dq_win_1',
    period: 'DAILY',
    title: 'Giành 1 chiến thắng trong ngày (Tăng Tiền Truy Nã!)',
    target: 1,
    activityPoints: 25,
    rewardGold: 1000,
    rewardDiamonds: 5,
    rewardPassXp: 165,
    rewardRuneId: 'rune_green_victory_quest',
  },
  {
    id: 'dq_combo_15',
    period: 'DAILY',
    title: 'Đạt chuỗi Combo từ 15 Hits trở lên trong trận',
    target: 15,
    activityPoints: 25,
    rewardGold: 1050,
    rewardDiamonds: 0,
    rewardPassXp: 150,
    rewardRuneId: 'rune_red_nika_quest',
  },
  {
    id: 'dq_damage_2500',
    period: 'DAILY',
    title: 'Gây tổng cộng 2,500 sát thương lên đối thủ / Boss',
    target: 2_500,
    activityPoints: 25,
    rewardGold: 1450,
    rewardDiamonds: 0,
    rewardPassXp: 185,
    rewardRuneId: 'rune_red_quake_quest',
  },
  {
    id: 'wq_matches_5',
    period: 'WEEKLY',
    title: 'Hoàn thành 5 trận đại chiến trong tuần',
    target: 5,
    activityPoints: 0,
    rewardGold: 3300,
    rewardDiamonds: 15,
    rewardPassXp: 620,
    rewardRuneId: 'rune_purple_phoenix_quest',
  },
  {
    id: 'wq_boss_or_rush_2',
    period: 'WEEKLY',
    title: 'Tham gia 2 trận Săn Boss Tứ Hoàng hoặc 2v2 Cướp Kho Báu',
    target: 2,
    activityPoints: 0,
    rewardGold: 2950,
    rewardDiamonds: 10,
    rewardPassXp: 520,
    rewardRuneId: 'rune_green_yonko_quest',
  },
] as const;

export const ACTIVITY_CHEST_THRESHOLDS = [
  { threshold: 25, gold: 600, diamonds: 0 },
  { threshold: 50, gold: 950, diamonds: 0 },
  { threshold: 75, gold: 1_450, diamonds: 0 },
  { threshold: 100, gold: 2_000, diamonds: 8 },
] as const;

export const REFERRAL_CONFIG = {
  inviteeWelcomeGold: 2_000,
  inviteeWelcomeDiamonds: 35,
  matchesRequiredToQualify: 3,
  inviterPerQualifiedGold: 2_500,
  inviterPerQualifiedDiamonds: 45,
  milestones: [
    { count: 1, gold: 2_500, diamonds: 45, label: '1 Đồng Đội Đủ Điều Kiện' },
    { count: 3, gold: 4_500, diamonds: 110, skinId: 'skin_azure_cyber', label: '3 Đồng Đội · Tặng Skin Lửa Xanh Cyber!' },
    { count: 5, gold: 7_000, diamonds: 180, label: '5 Đồng Đội Ra Khơi' },
    { count: 10, gold: 15_000, diamonds: 420, label: '10 Đồng Đội · Hạm Đội Đại Hải Tặc!' },
  ],
} as const;

// ==================== TOP-UP PACKAGES ====================

export interface TopUpPackage {
  id: string;
  name: string;
  kind: 'DIAMONDS' | 'VIP_MONTHLY';
  diamonds: number;
  bonusDiamondsFirstTime: number;
  priceVnd: number;
  priceUsd: number;
  badge?: string;
  vipPointsGranted?: number;
}

export const TOPUP_PACKAGES: readonly TopUpPackage[] = [
  {
    id: 'pack_vip_monthly',
    name: 'Thẻ Tháng Hải Tặc VIP (30 Ngày · Lên VIP 2)',
    kind: 'VIP_MONTHLY',
    diamonds: 300,
    bonusDiamondsFirstTime: 0,
    priceVnd: 99_000,
    priceUsd: 4.99,
    badge: 'ĐÁNG MUA NHẤT · LÊN VIP 2 +25 KC/NGÀY',
    vipPointsGranted: 350,
  },
  {
    id: 'pack_diamonds_120',
    name: 'Gói Nạp Đầu Tân Binh (Mở VIP 1)',
    kind: 'DIAMONDS',
    diamonds: 120,
    bonusDiamondsFirstTime: 120,
    priceVnd: 25_000,
    priceUsd: 0.99,
    badge: 'X2 NẠP ĐẦU · MỞ VIP 1',
    vipPointsGranted: 140,
  },
  {
    id: 'pack_bounty_growth_fund',
    name: 'Quỹ Trưởng Thành Truy Nã (Trả Dần 3,520 KC)',
    kind: 'DIAMONDS',
    diamonds: 380,
    bonusDiamondsFirstTime: 580,
    priceVnd: 129_000,
    priceUsd: 5.99,
    badge: 'TRẢ DẦN THEO MỐC TRUY NÃ',
    vipPointsGranted: 620,
  },
  {
    id: 'pack_diamonds_680',
    name: 'Rương Kim Cương Siêu Tân Tinh',
    kind: 'DIAMONDS',
    diamonds: 680,
    bonusDiamondsFirstTime: 680,
    priceVnd: 129_000,
    priceUsd: 5.99,
    badge: 'X2 NẠP ĐẦU · MỞ BOUNTY PASS',
    vipPointsGranted: 680,
  },
  {
    id: 'pack_diamonds_1980',
    name: 'Kho Báu Tứ Hoàng (Lên VIP 4)',
    kind: 'DIAMONDS',
    diamonds: 1_980,
    bonusDiamondsFirstTime: 1_980,
    priceVnd: 349_000,
    priceUsd: 14.99,
    badge: 'LÊN THẲNG VIP 4 · X2 NẠP ĐẦU',
    vipPointsGranted: 1_980,
  },
  {
    id: 'pack_diamonds_6480',
    name: 'Kho Báu Laugh Tale Tối Thượng (Lên VIP 6)',
    kind: 'DIAMONDS',
    diamonds: 6_480,
    bonusDiamondsFirstTime: 6_480,
    priceVnd: 999_000,
    priceUsd: 44.99,
    badge: 'X2 KHỦNG · ĐẶC QUYỀN VUA HẢI TẶC',
    vipPointsGranted: 4_500,
  },
] as const;

/** Somebody who has not signed in may only train: with the heroes of the account and these ones. */
export const GUEST_TRAINING_FIGHTERS: readonly FighterId[] = ['zoro'];

// ==================== ORIGINAL-IP HERO & OUTFIT EDITION OVERLAY (LOCALHOST) ====================
if (isOriginalHeroEdition()) {
  for (const fid of ALL_FIGHTER_IDS) {
    const entry = FIGHTER_CATALOG[fid];
    const orig = ORIG_HERO_META[fid];
    if (!entry || !orig) continue;
    entry.commercialName = orig.nameVi;
    entry.epithet = orig.epithetVi;
    entry.archetypeLabel = orig.archetypeVi;
    if (entry.combatStats?.critPassive) {
      entry.combatStats.critPassive.name = orig.critNameVi;
      entry.combatStats.critPassive.description = orig.critDescVi;
    }
  }

  for (const skin of SKIN_CATALOG) {
    skin.name = sanitizeOriginalIpText(skin.name, 'vi');
    if (skin.description) {
      skin.description = sanitizeOriginalIpText(skin.description, 'vi');
    }
    if (skin.arcLabel) {
      skin.arcLabel = sanitizeOriginalIpText(skin.arcLabel, 'vi');
    }
    if (skin.kitPieces) {
      skin.kitPieces = skin.kitPieces.map((piece) => sanitizeOriginalIpText(piece, 'vi'));
    }
    if (skin.modelPath) {
      skin.modelPath = toOriginalOutfitGlbPath(skin.modelPath) ?? skin.modelPath;
      skin.previewImage =
        resolveOriginalOutfitPortrait(skin.modelPath) ?? skin.previewImage;
    }
  }
}
