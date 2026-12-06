/**
 * Shared Commercial Catalog, 23-Fighter Combat Stats, Crit Passives & 18-Rune Board System
 * Used identically by both Backend (`server.ts` authoritative validation) and Client (`3D Live Lobby` & `GameEngine`).
 */

export type FighterId =
  | 'nami_storm'
  | 'usopp_snipe'
  | 'franky_cyborg'
  | 'robin_bloom'
  | 'brook_soul'
  | 'sanji'
  | 'boa_empress'
  | 'jinbe_tide'
  | 'luffy'
  | 'zoro'
  | 'law_surgeon'
  | 'marco_phoenix'
  | 'doflamingo_string'
  | 'kizaru_light'
  | 'akainu_magma'
  | 'aokiji_frost'
  | 'kaido'
  | 'bigmom_soul'
  | 'loki_elbaf'
  | 'shanks_crimson'
  | 'garp_fist'
  | 'whitebeard_quake'
  | 'roger_king';

export const ALL_FIGHTER_IDS: readonly FighterId[] = [
  'luffy',
  'zoro',
  'sanji',
  'nami_storm',
  'usopp_snipe',
  'franky_cyborg',
  'robin_bloom',
  'brook_soul',
  'jinbe_tide',
  'boa_empress',
  'law_surgeon',
  'marco_phoenix',
  'doflamingo_string',
  'kizaru_light',
  'akainu_magma',
  'aokiji_frost',
  'kaido',
  'bigmom_soul',
  'loki_elbaf',
  'shanks_crimson',
  'garp_fist',
  'whitebeard_quake',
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
    tier: 'C',
    archetypeLabel: 'Pháp Sư Thời Tiết · Giật Sét Diện Rộng',
    loreBounty: 366_000_000,
    isFreeStarter: false,
    goldPrice: 1_800,
    diamondPrice: 90,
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
    tier: 'C',
    archetypeLabel: 'Xạ Thủ Chí Mạng Cao · Bẫy Cây Pop Green',
    loreBounty: 500_000_000,
    isFreeStarter: false,
    goldPrice: 1_800,
    diamondPrice: 90,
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
    tier: 'B',
    archetypeLabel: 'Đấu Sĩ Giáp Cứng · Pháo Laser Radical',
    loreBounty: 394_000_000,
    isFreeStarter: false,
    goldPrice: 3_200,
    diamondPrice: 150,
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
    tier: 'B',
    archetypeLabel: 'Khống Chế Vùng Rộng · Bẻ Khóa Ác Quỷ',
    loreBounty: 930_000_000,
    isFreeStarter: false,
    goldPrice: 3_500,
    diamondPrice: 160,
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
    tier: 'B',
    archetypeLabel: 'Kiếm Khách Tốc Độ Cực Nhanh · Băng Âm Giới',
    loreBounty: 383_000_000,
    isFreeStarter: false,
    goldPrice: 3_500,
    diamondPrice: 160,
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

  // ==================== TIER A (Warlords & Commander Vanguard) ====================
  sanji: {
    id: 'sanji',
    commercialName: 'Vinsmoke Sanji',
    epithet: 'Hắc Cước · Ifrit Jambe Lửa Xanh',
    tier: 'A',
    archetypeLabel: 'Sát Thủ Không Chiến · Liên Hoàn Cước Lửa',
    loreBounty: 1_032_000_000,
    isFreeStarter: false,
    goldPrice: 4_800,
    diamondPrice: 220,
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
  boa_empress: {
    id: 'boa_empress',
    commercialName: 'Boa Hancock',
    epithet: 'Nữ Hoàng Hải Tặc · Mero Mero Hóa Đá',
    tier: 'A',
    archetypeLabel: 'Cước Pháp Hóa Đá · Khống Chế Chí Mạng',
    loreBounty: 1_659_000_000,
    isFreeStarter: false,
    goldPrice: 5_200,
    diamondPrice: 240,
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
    tier: 'A',
    archetypeLabel: 'Karate Người Cá · Phản Đòn Phá Giáp',
    loreBounty: 1_100_000_000,
    isFreeStarter: false,
    goldPrice: 5_000,
    diamondPrice: 230,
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

  // ==================== TIER S (Supernova Legends — Luffy Free Starter!) ====================
  luffy: {
    id: 'luffy',
    commercialName: 'Monkey D. Luffy',
    epithet: 'Mũ Rơm · Thần Mặt Trời Nika (5 Dạng)',
    tier: 'S',
    archetypeLabel: 'Đa Biến Hình · Cao Su Đàn Hồi Toàn Diện',
    loreBounty: 3_000_000_000,
    isFreeStarter: true,
    goldPrice: 0,
    diamondPrice: 0,
    accentColor: '#fbbf24',
    combatStats: {
      baseHp: 1140,
      attackPower: 122,
      defensePct: 19,
      moveSpeed: 1.15,
      critRatePct: 24,
      critDamageMult: 1.82,
      rageGainMult: 1.18,
      cooldownHastePct: 10,
      critPassive: {
        effectId: 'RAGE_SURGE',
        name: 'Nhịp Trống Giải Phóng',
        description: 'Đòn chí mạng cộng thêm +14 Nộ tức thì giúp kích hoạt Gear 2–5 và Bajrang Gun thần tốc.',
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
      auraOuterHex: 0xfbbf24,
      auraCoreHex: 0xffffff,
      hakiLightningHex: 0xef4444,
    },
    signatureMoves: {
      ex: 'Gatling Storm EX / Dawn Gatling',
      super1: 'Red Hawk / White Star Gun (Lún Mặt 3D)',
      super2: 'Elephant Gun / Kaminari (Ném Sét)',
      ultimate: 'Bajrang Gun: Island-Size Fist',
      awakenName: 'Gear 2 -> Gear 3 -> Gear 4 -> Gear 5 Nika',
    },
  },
  zoro: {
    id: 'zoro',
    commercialName: 'Roronoa Zoro',
    epithet: 'Thợ Săn Hải Tặc · Diêm Vương Tam Kiếm',
    tier: 'S',
    archetypeLabel: 'Kiếm Sĩ Bùng Nổ Chí Mạng · Xuyên Giáp Enma',
    loreBounty: 1_111_000_000,
    isFreeStarter: false,
    goldPrice: 6_500,
    diamondPrice: 290,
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
    tier: 'S',
    archetypeLabel: 'Dịch Chuyển ROOM · Đâm Xuyên Nội Tạng',
    loreBounty: 3_000_000_000,
    isFreeStarter: false,
    goldPrice: 7_200,
    diamondPrice: 320,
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

  // ==================== NEW HEROES + TIER SS ====================
  marco_phoenix: {
    id: 'marco_phoenix',
    commercialName: 'Marco',
    epithet: 'Phượng Hoàng Lửa Xanh · Đội Trưởng Đội 1 Râu Trắng',
    tier: 'SS',
    archetypeLabel: 'Không Chiến Bất Tử · Hồi Máu Lửa Xanh',
    loreBounty: 1_374_000_000,
    isFreeStarter: false,
    goldPrice: 8_800,
    diamondPrice: 380,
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
    goldPrice: 9_200,
    diamondPrice: 395,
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
    goldPrice: 9_800,
    diamondPrice: 420,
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
    goldPrice: 10_500,
    diamondPrice: 450,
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
    goldPrice: 9_800,
    diamondPrice: 420,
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

  // ==================== TIER SSS (Emperors of the Sea & Elbaf) ====================
  kaido: {
    id: 'kaido',
    commercialName: 'Kaido Bách Thú',
    epithet: 'Sinh Vật Mạnh Nhất Thế Giới · Thanh Long & Hỏa Long',
    tier: 'SSS',
    archetypeLabel: 'Hóa Rồng 3D Toàn Thân · Haki Bá Vương Tím-Đen',
    loreBounty: 4_611_100_000,
    isFreeStarter: false,
    goldPrice: 14_500,
    diamondPrice: 580,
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
      awakenName: 'Dạng Lai -> Thanh Long 3D -> Hỏa Long',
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
    goldPrice: 14_000,
    diamondPrice: 560,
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
      ultimate: 'Maser Cannon: Misery Tam Hợp',
      awakenName: 'Hợp Thể 3 Homies Tối Thượng',
    },
  },
  loki_elbaf: {
    id: 'loki_elbaf',
    commercialName: 'Loki Elbaf',
    epithet: 'Hoàng Tử Bị Nguyền Elbaf · Búa Sét Ragnir',
    tier: 'SSS',
    archetypeLabel: 'Người Khổng Lồ Cổ Đại · Chấn Động Sấm Sét',
    loreBounty: 2_600_000_000,
    isFreeStarter: false,
    goldPrice: 15_500,
    diamondPrice: 620,
    accentColor: '#a855f7',
    combatStats: {
      baseHp: 1270,
      attackPower: 135,
      defensePct: 25,
      moveSpeed: 1.04,
      critRatePct: 25,
      critDamageMult: 1.94,
      rageGainMult: 1.15,
      cooldownHastePct: 9,
      critPassive: {
        effectId: 'LIGHTNING_CHAIN',
        name: 'Sét Nguyền Ragnir',
        description: 'Đòn chí mạng gọi tia sét tím giáng xuống phá vỡ thế thủ và cộng sát thương nổ.',
      },
    },
    visual: {
      rigArchetype: 'kaido',
      propStyle: 'ragnir_thunder_hammer',
      bodyScale: 1.12,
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
      ex: 'Ragnir Thunder Maul Sweep EX',
      super1: 'World Tree Root Shatter',
      super2: 'Chained Sun God Roar',
      ultimate: 'Elbaf Ragnarok: Twilight of the Gods',
      awakenName: 'Giải Ấn Xiềng Xích Hải Lâu Thạch',
    },
  },

  // ==================== TIER SSS+ (Mythic Apex Sovereigns) ====================
  shanks_crimson: {
    id: 'shanks_crimson',
    commercialName: 'Shanks Tóc Đỏ',
    epithet: 'Tứ Hoàng Tóc Đỏ · Thần Tị Kamusari',
    tier: 'SSS+',
    archetypeLabel: 'Bá Vương Sát Quan Sát · Tỷ Lệ Chí Mạng Đỉnh Cao',
    loreBounty: 4_048_900_000,
    isFreeStarter: false,
    goldPrice: 22_000,
    diamondPrice: 880,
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
    goldPrice: 22_000,
    diamondPrice: 880,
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
    goldPrice: 24_000,
    diamondPrice: 940,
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
    goldPrice: 25_000,
    diamondPrice: 980,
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

export const RUNE_BOARD_SLOTS: readonly {
  slotIndex: number;
  color: RuneColor;
  label: string;
}[] = [
  { slotIndex: 0, color: 'RED', label: 'Ngọc Đỏ I · Công / Chí Mạng' },
  { slotIndex: 1, color: 'RED', label: 'Ngọc Đỏ II · Công / Chí Mạng' },
  { slotIndex: 2, color: 'PURPLE', label: 'Ngọc Tím I · Tốc Độ / ST Chí Mạng / Nộ' },
  { slotIndex: 3, color: 'PURPLE', label: 'Ngọc Tím II · Tốc Độ / ST Chí Mạng / Nộ' },
  { slotIndex: 4, color: 'GREEN', label: 'Ngọc Xanh I · Máu / Giáp / Hồi Chiêu' },
  { slotIndex: 5, color: 'GREEN', label: 'Ngọc Xanh II · Máu / Giáp / Hồi Chiêu' },
] as const;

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
}

export function computeEquippedRuneTotals(
  equippedRuneIds?: readonly (string | null)[] | null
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
  };
  if (!equippedRuneIds) return totals;
  for (let i = 0; i < Math.min(6, equippedRuneIds.length); i++) {
    const rune = getRuneById(equippedRuneIds[i]);
    if (!rune) continue;
    const expectedSlot = RUNE_BOARD_SLOTS[i];
    if (expectedSlot && rune.color !== expectedSlot.color) continue;
    totals.attackPct += rune.bonuses.attackPct ?? 0;
    totals.critRatePct += rune.bonuses.critRatePct ?? 0;
    totals.critDamagePct += rune.bonuses.critDamagePct ?? 0;
    totals.hpBonus += rune.bonuses.hpBonus ?? 0;
    totals.defensePct += rune.bonuses.defensePct ?? 0;
    totals.moveSpeedPct += rune.bonuses.moveSpeedPct ?? 0;
    totals.rageGainPct += rune.bonuses.rageGainPct ?? 0;
    totals.cooldownHastePct += rune.bonuses.cooldownHastePct ?? 0;
    totals.lifestealPct += rune.bonuses.lifestealPct ?? 0;
  }
  // Cap cooldown haste and defense reasonably to keep combat fluid and balanced
  totals.cooldownHastePct = Math.min(40, totals.cooldownHastePct);
  totals.defensePct = Math.min(35, totals.defensePct);
  totals.lifestealPct = Math.min(18, totals.lifestealPct);
  return totals;
}

// ==================== COSMETIC SKINS (Real 3D Shader & VFX Overrides!) ====================

export type SkinRarity = 'DEFAULT' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export interface SkinCatalogEntry {
  id: string;
  name: string;
  rarity: SkinRarity;
  targetFighter: FighterId | 'ALL';
  goldPrice: number | null;
  diamondPrice: number;
  vipExclusive?: boolean;
  passTierUnlock?: number;
  referralMilestone?: number;
  previewBadgeColor: string;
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
    previewBadgeColor: '#94a3b8',
    visualOverride: null,
  },
  {
    id: 'skin_wano_crimson',
    name: 'Chiến Bào Onigashima Đỏ Thẫm',
    rarity: 'EPIC',
    targetFighter: 'ALL',
    goldPrice: 4_500,
    diamondPrice: 180,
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
    name: 'Hải Tặc Lửa Xanh Cyber (Egghead)',
    rarity: 'LEGENDARY',
    targetFighter: 'ALL',
    goldPrice: 9_500,
    diamondPrice: 380,
    referralMilestone: 3,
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
    id: 'skin_void_conqueror',
    name: 'Hư Không Bá Vương Tím-Đen (Mythic VFX)',
    rarity: 'MYTHIC',
    targetFighter: 'ALL',
    goldPrice: null,
    diamondPrice: 680,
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
    name: 'Hoàng Kim Đế Vương (Mythic Pass Tier 30)',
    rarity: 'MYTHIC',
    targetFighter: 'ALL',
    goldPrice: null,
    diamondPrice: 780,
    passTierUnlock: 30,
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
] as const;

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
  category: 'KO_EFFECT' | 'POSTER_FRAME';
  name: string;
  description: string;
  goldPrice: number | null;
  diamondPrice: number;
  vipIncluded?: boolean;
  accentHex: string;
}

export const COSMETIC_ITEMS: readonly CosmeticItemEntry[] = [
  {
    id: 'ko_default',
    category: 'KO_EFFECT',
    name: 'Chấn Động Hải Trình',
    description: 'Hiệu ứng sóng xung kích K.O. mặc định.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#f59e0b',
  },
  {
    id: 'ko_conqueror_lightning',
    category: 'KO_EFFECT',
    name: 'Sét Bá Vương Tím-Đen K.O.',
    description: 'Cột sét Haki Tím-Đen xé toạc bầu trời khi hạ gục đối thủ.',
    goldPrice: 3_800,
    diamondPrice: 160,
    accentHex: '#9333ea',
  },
  {
    id: 'ko_sun_nika_drums',
    category: 'KO_EFFECT',
    name: 'Nhịp Trống Giải Phóng K.O.',
    description: 'Bùng nổ hào quang Mặt Trời và sao nảy 3D quanh màn hình chiến thắng.',
    goldPrice: null,
    diamondPrice: 260,
    accentHex: '#fde047',
  },
  {
    id: 'frame_parchment',
    category: 'POSTER_FRAME',
    name: 'Giấy Truy Nã Cổ Điển',
    description: 'Tấm giấy truy nã chuẩn Hải Quân Đại Hải Trình.',
    goldPrice: 0,
    diamondPrice: 0,
    accentHex: '#d6b887',
  },
  {
    id: 'frame_yonko_crimson',
    category: 'POSTER_FRAME',
    name: 'Viền Tứ Hoàng Hắc Hỏa',
    description: 'Khung Truy Nã rực lửa đỏ đen dành cho cao thủ săn tiền thưởng.',
    goldPrice: 4_200,
    diamondPrice: 180,
    accentHex: '#dc2626',
  },
  {
    id: 'frame_vip_gold',
    category: 'POSTER_FRAME',
    name: 'Khung Hoàng Kim Thẻ Tháng VIP',
    description: 'Khung Truy Nã mạ vàng ròng đặc quyền Hải Tặc VIP (hoặc mở khóa Kim Cương).',
    goldPrice: null,
    diamondPrice: 320,
    vipIncluded: true,
    accentHex: '#fbbf24',
  },
] as const;

// ==================== AWAKEN TIER UNLOCK COSTS ====================

export const AWAKEN_TIER_COSTS: Record<number, { gold: number; diamonds: number; label: string }> = {
  2: { gold: 2_200, diamonds: 95, label: 'Thức Tỉnh Cấp 2 (Gear 3 / Asura / Diable / Bán Hóa)' },
  3: { gold: 4_500, diamonds: 190, label: 'Thức Tỉnh Cấp 3 (Gear 4 / King of Hell / Thanh Long)' },
  4: { gold: 7_500, diamonds: 310, label: 'Thức Tỉnh Tối Thượng (Gear 5 Nika / Hỏa Long / Marineford)' },
};

// ==================== VIP MONTHLY CLUB & 30-TIER BOUNTY PASS ====================

export const VIP_MONTHLY_CONFIG = {
  durationDays: 30,
  priceVnd: 99_000,
  priceUsd: 4.99,
  diamondPurchasePrice: 480,
  instantDiamonds: 500,
  dailyDiamonds: 60,
  matchGoldBonusMultiplier: 1.3,
  extraDailyQuestSlots: 1,
  grantedFrameId: 'frame_vip_gold',
} as const;

export const BOUNTY_PASS_CONFIG = {
  seasonId: 'SEASON_1_ELBAF_DAWN',
  seasonName: 'Mùa 1: Bình Minh Elbaf & Marineford',
  premiumDiamondCost: 800,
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
      freeGold: isMilestone ? 800 : 250,
      freeDiamonds: tier % 10 === 0 ? 40 : 0,
      premiumGold: isMilestone ? 1_500 : 500,
      premiumDiamonds: isMilestone ? 80 : 25,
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

// ==================== 7-DAY LOGIN, DAILY/WEEKLY QUESTS (WITH RUNE REWARDS!) & REFERRAL ====================

export interface LoginDayReward {
  day: number;
  gold: number;
  diamonds: number;
  label: string;
}

export const SEVEN_DAY_LOGIN_REWARDS: readonly LoginDayReward[] = [
  { day: 1, gold: 600, diamonds: 20, label: 'Khởi Hành Ra Khơi' },
  { day: 2, gold: 900, diamonds: 25, label: 'Tiếp Tế Đại Hải Trình' },
  { day: 3, gold: 1_400, diamonds: 40, label: 'Rương Tân Thế Giới' },
  { day: 4, gold: 1_800, diamonds: 45, label: 'Kho Báu Đảo Trời' },
  { day: 5, gold: 2_400, diamonds: 60, label: 'Lệnh Truy Nã Siêu Tân Tinh' },
  { day: 6, gold: 3_200, diamonds: 80, label: 'Chiến Lợi Phẩm Wano' },
  { day: 7, gold: 5_000, diamonds: 180, label: 'Đại Kho Báu Tuần Lễ!' },
] as const;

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
    rewardGold: 450,
    rewardDiamonds: 15,
    rewardPassXp: 120,
    rewardRuneId: 'rune_purple_crit_quest',
  },
  {
    id: 'dq_win_1',
    period: 'DAILY',
    title: 'Giành 1 chiến thắng trong ngày',
    target: 1,
    activityPoints: 25,
    rewardGold: 650,
    rewardDiamonds: 20,
    rewardPassXp: 160,
    rewardRuneId: 'rune_green_victory_quest',
  },
  {
    id: 'dq_combo_15',
    period: 'DAILY',
    title: 'Đạt chuỗi Combo từ 15 Hits trở lên trong trận',
    target: 15,
    activityPoints: 25,
    rewardGold: 550,
    rewardDiamonds: 15,
    rewardPassXp: 140,
    rewardRuneId: 'rune_red_nika_quest',
  },
  {
    id: 'dq_damage_2500',
    period: 'DAILY',
    title: 'Gây tổng cộng 2,500 sát thương lên đối thủ / Boss',
    target: 2_500,
    activityPoints: 25,
    rewardGold: 700,
    rewardDiamonds: 25,
    rewardPassXp: 180,
    rewardRuneId: 'rune_red_quake_quest',
  },
  {
    id: 'wq_matches_5',
    period: 'WEEKLY',
    title: 'Hoàn thành 5 trận đại chiến trong tuần',
    target: 5,
    activityPoints: 0,
    rewardGold: 2_500,
    rewardDiamonds: 90,
    rewardPassXp: 600,
    rewardRuneId: 'rune_purple_phoenix_quest',
  },
  {
    id: 'wq_boss_or_rush_2',
    period: 'WEEKLY',
    title: 'Tham gia 2 trận Săn Boss Tứ Hoàng hoặc 2v2 Cướp Kho Báu',
    target: 2,
    activityPoints: 0,
    rewardGold: 2_200,
    rewardDiamonds: 80,
    rewardPassXp: 500,
    rewardRuneId: 'rune_green_yonko_quest',
  },
] as const;

export const ACTIVITY_CHEST_THRESHOLDS = [
  { threshold: 25, gold: 300, diamonds: 10 },
  { threshold: 50, gold: 500, diamonds: 20 },
  { threshold: 75, gold: 800, diamonds: 30 },
  { threshold: 100, gold: 1_500, diamonds: 60 },
] as const;

export const REFERRAL_CONFIG = {
  inviteeWelcomeGold: 2_000,
  inviteeWelcomeDiamonds: 80,
  matchesRequiredToQualify: 3,
  inviterPerQualifiedGold: 2_500,
  inviterPerQualifiedDiamonds: 100,
  milestones: [
    { count: 1, gold: 2_500, diamonds: 100, label: '1 Đồng Đội Đủ Điều Kiện' },
    { count: 3, gold: 4_000, diamonds: 200, skinId: 'skin_azure_cyber', label: '3 Đồng Đội · Tặng Skin Lửa Xanh Cyber!' },
    { count: 5, gold: 6_500, diamonds: 400, label: '5 Đồng Đội Ra Khơi' },
    { count: 10, gold: 12_000, diamonds: 1_000, label: '10 Đồng Đội · Hạm Đội Đại Hải Tặc!' },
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
}

export const TOPUP_PACKAGES: readonly TopUpPackage[] = [
  {
    id: 'pack_vip_monthly',
    name: 'Thẻ Tháng Hải Tặc VIP (30 Ngày)',
    kind: 'VIP_MONTHLY',
    diamonds: 500,
    bonusDiamondsFirstTime: 0,
    priceVnd: 99_000,
    priceUsd: 4.99,
    badge: 'ĐÁNG MUA NHẤT · +60 KC/NGÀY',
  },
  {
    id: 'pack_diamonds_120',
    name: 'Túi Kim Cương Tân Binh',
    kind: 'DIAMONDS',
    diamonds: 120,
    bonusDiamondsFirstTime: 120,
    priceVnd: 25_000,
    priceUsd: 0.99,
    badge: 'X2 NẠP ĐẦU',
  },
  {
    id: 'pack_diamonds_680',
    name: 'Rương Kim Cương Siêu Tân Tinh',
    kind: 'DIAMONDS',
    diamonds: 680,
    bonusDiamondsFirstTime: 680,
    priceVnd: 129_000,
    priceUsd: 5.99,
    badge: 'MỞ BOUNTY PASS',
  },
  {
    id: 'pack_diamonds_1980',
    name: 'Kho Báu Tứ Hoàng',
    kind: 'DIAMONDS',
    diamonds: 1_980,
    bonusDiamondsFirstTime: 1_980,
    priceVnd: 349_000,
    priceUsd: 14.99,
    badge: 'PHỔ BIẾN',
  },
  {
    id: 'pack_diamonds_6480',
    name: 'Kho Báu Laugh Tale Tối Thượng',
    kind: 'DIAMONDS',
    diamonds: 6_480,
    bonusDiamondsFirstTime: 6_480,
    priceVnd: 999_000,
    priceUsd: 44.99,
    badge: 'X2 NẠP ĐẦU KHỦNG',
  },
] as const;

export function getWeeklyFreeRotationFighters(nowMs = Date.now()): [FighterId, FighterId] {
  const pool = ALL_FIGHTER_IDS.filter((id) => id !== 'luffy');
  const weekIndex = Math.floor(nowMs / (7 * 24 * 60 * 60 * 1000));
  const first = pool[weekIndex % pool.length];
  const second = pool[(weekIndex * 7 + 5) % pool.length];
  if (first === second) {
    return [first, pool[(weekIndex + 1) % pool.length]];
  }
  return [first, second];
}
