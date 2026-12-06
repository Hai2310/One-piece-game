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

  // ==================== TIER SSS+ (Mythic Apex Sovereigns) ====================
  loki_elbaf: {
    id: 'loki_elbaf',
    commercialName: 'Loki Elbaf',
    epithet: 'Hoàng Tử Bị Nguyền Elbaf · Rồng Thần Thoại Nidhoggr',
    tier: 'SSS+',
    archetypeLabel: 'Người Khổng Lồ Cổ Đại · Trái Ác Quỷ Thần Thoại Nidhoggr & Búa Sóc Ratatoskr',
    loreBounty: 2_600_000_000,
    isFreeStarter: false,
    goldPrice: 22_000,
    diamondPrice: 880,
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
  targetFighter: FighterId | 'ALL';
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
    name: 'Chiến Bào Onigashima Đỏ Thẫm',
    rarity: 'EPIC',
    targetFighter: 'ALL',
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
    name: 'Hải Tặc Lửa Xanh Cyber (Egghead)',
    rarity: 'LEGENDARY',
    targetFighter: 'ALL',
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
    name: 'Mùa Hè Bãi Biển Sabaody',
    rarity: 'EPIC',
    targetFighter: 'ALL',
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
    name: 'Film Red Concert',
    rarity: 'LEGENDARY',
    targetFighter: 'ALL',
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
    name: 'Đấu Sĩ Lucy Dressrosa',
    rarity: 'EPIC',
    targetFighter: 'ALL',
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
    name: 'Tiệc Trà Whole Cake',
    rarity: 'EPIC',
    targetFighter: 'ALL',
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
    name: 'Mùa Đông Drum Island',
    rarity: 'EPIC',
    targetFighter: 'ALL',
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
    name: 'Chiến Tranh Marineford',
    rarity: 'LEGENDARY',
    targetFighter: 'ALL',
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
    name: 'Hư Không Bá Vương Tím-Đen (Mythic VFX)',
    rarity: 'MYTHIC',
    targetFighter: 'ALL',
    goldPrice: null,
    diamondPrice: 680,
    outfitKit: 'conqueror_cape',
    arcLabel: 'Hư Không',
    kitPieces: ['Vương Miện Sừng Hư Không', 'Áo Choàng Bá Vương', 'Vòng Hào Quang Haki'],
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
    outfitKit: 'emperor_gold_suit',
    arcLabel: 'Đế Vương',
    kitPieces: ['Vương Miện Hoàng Kim', 'Áo Choàng Lông Tứ Hoàng', 'Giáp Vai Đế Vương'],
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
    description: 'Dàn nắm đấm Đại Pháo Gear 4 bắn liên hoàn tầm rộng phá vỡ phòng thủ đối phương.',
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
    minFormTier: 3,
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
] as const;

export function getScrollsForFighter(id: FighterId): SkillScrollEntry[] {
  return SKILL_SCROLL_CATALOG.filter((s) => s.fighterId === id);
}

export function getScrollById(id: string | null | undefined): SkillScrollEntry | null {
  if (!id) return null;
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
