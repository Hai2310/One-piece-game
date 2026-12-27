/**
 * Shared Pirate Ship Hangar, Pre-Match Solo/Team Voting, Full-Rage Active Cannon Bombardment
 * & Lv.1 -> Lv.10 Upgrade Catalog.
 * Used identically by Backend (`server.ts`, `rooms.ts`, `store.ts`, `services.ts`, `adminService.ts`)
 * and Client (`ShipDockModal.tsx`, `TitleScreen.tsx`, `RankedSubScreens.tsx`, `OnlineDraftOverlay.tsx`, `GameEngine.ts`, `CombatHUD.tsx`).
 */

import type { ExcitementTier, FighterId } from './economyCatalog.ts';

export type ShipId =
  | 'ship_going_merry'
  | 'ship_polar_tang'
  | 'ship_moby_dick'
  | 'ship_red_force'
  | 'ship_queen_mama_chanter'
  | 'ship_thousand_sunny'
  | 'ship_oro_jackson'
  | 'ship_naglfar_elbaf';

export const DEFAULT_STARTER_SHIP_ID: ShipId = 'ship_going_merry';
export const MAX_SHIP_LEVEL = 10;
export const MAX_SHIP_RAGE = 100;

export type ShipNavalSupportType =
  | 'merry_breeze_heal'
  | 'polar_room_tactical'
  | 'moby_quake_bastion'
  | 'red_force_haki_surge'
  | 'chanter_homie_chorus'
  | 'sunny_gaon_cannon'
  | 'oro_jackson_conqueror'
  | 'naglfar_ragnarok_thunder';

export type ShipCannonArchetype =
  | 'HEAL_SPEED'
  | 'POISON_ARMOR_BREAK'
  | 'ARMOR_SHIELD_QUAKE'
  | 'ATK_HAKI_BUFF'
  | 'BURN_POISON_DRAIN'
  | 'HEAVY_GAON_CANNON'
  | 'TRUE_CRIT_BARRAGE'
  | 'THUNDER_STUN_COLOSSUS';

export interface ShipActiveCannonSpec {
  archetype: ShipCannonArchetype;
  roleBadgeVi: string;
  cannonName: string;
  shortSummary: string;
  /** Direct cannon bombardment damage as % of target Max HP (scaled by ship level; capped fairly in Ranked PvP) */
  directDamageMaxHpPct: number;
  /** Poison / Burn DoT total Max HP % over `dotDurationSec` */
  dotTotalMaxHpPct: number;
  dotDurationSec: number;
  /** Instant HP heal % of owner Max HP when cannon fires */
  healMaxHpPct: number;
  /** Temporary Armor / Damage-Reduction % granted to allied team */
  armorBuffPct: number;
  /** Temporary Attack % buff granted to allied team */
  atkBuffPct: number;
  /** Temporary Move Speed % buff granted to allied team */
  speedBuffPct: number;
  /** Instant fighter Rage (0..300 scale) granted to allied active fighter */
  bonusFighterRage: number;
  /** Enemy Defense shred % applied on cannon hit */
  enemyDefShredPct: number;
  /** Short stun / hitstun seconds applied if unblocked */
  stunSec: number;
  /** Buff / debuff duration in seconds */
  effectDurationSec: number;
  /** Number of visual 3D artillery shells / beams rained onto the arena */
  salvoCount: number;
}

export interface ShipCatalogEntry {
  id: ShipId;
  /** Strict Weakest -> Strongest rank order (1 = starter S, 8 = apex SSS+) for Team Voting & Fleet Sorting */
  powerRankOrder: number;
  name: string;
  subtitle: string;
  crewOrigin: string;
  tier: ExcitementTier;
  modelPath: string;
  imagePath: string;
  accentHex: string;
  secondaryHex: string;
  unlockGold: number;
  unlockDiamonds: number;
  isStarterFree?: boolean;
  synergyFighters: FighterId[];
  /** Base Level 1 percentage / flat combat bonuses */
  baseStats: {
    hpPct: number;
    atkPct: number;
    defPct: number;
    speedPct: number;
    startingRage: number;
    ultDmgPct: number;
  };
  /** Per-level gain from Lv.2 through Lv.10 */
  perLevelGain: {
    hpPct: number;
    atkPct: number;
    defPct: number;
    speedPct: number;
    startingRage: number;
    ultDmgPct: number;
  };
  navalSupportType: ShipNavalSupportType;
  navalSupportName: string;
  navalSupportDesc: string;
  /** Full-Rage (100/100 Nộ Chiến Hạm) Automatic Naval Cannon Bombardment Spec */
  activeCannon: ShipActiveCannonSpec;
  lore: string;
}

export interface ComputedShipCombatBonuses {
  shipId: ShipId;
  shipName: string;
  powerRankOrder: number;
  level: number;
  hpMultiplier: number;
  atkMultiplier: number;
  defMultiplier: number;
  speedMultiplier: number;
  startingRageBonus: number;
  ultDmgMultiplier: number;
  navalSupportType: ShipNavalSupportType;
  navalSupportName: string;
  activeCannon: ShipActiveCannonSpec;
  /** Scaled cannon potency factor (`1.0` at Lv.1 -> `1.36` at Lv.10) */
  cannonLevelScale: number;
  accentHex: string;
  secondaryHex: string;
  combatPowerScore: number;
}

export const SHIPS_CATALOG: Record<ShipId, ShipCatalogEntry> = {
  ship_going_merry: {
    id: 'ship_going_merry',
    powerRankOrder: 1,
    name: 'Going Merry',
    subtitle: 'Caravel Đầu Cừu Huyền Thoại',
    crewOrigin: 'Băng Mũ Rơm · East Blue',
    tier: 'S',
    modelPath: '/models/ships/going_merry.glb',
    imagePath: '/assets/ships/ship_going_merry.jpg',
    accentHex: '#38bdf8',
    secondaryHex: '#f8fafc',
    unlockGold: 0,
    unlockDiamonds: 0,
    isStarterFree: true,
    synergyFighters: ['luffy', 'zoro_pre_ts', 'sanji_pre_ts', 'nami_pre_ts', 'usopp_sogeking', 'chopper_pre_ts'],
    baseStats: {
      hpPct: 4,
      atkPct: 3,
      defPct: 3,
      speedPct: 3,
      startingRage: 8,
      ultDmgPct: 4,
    },
    perLevelGain: {
      hpPct: 1.0,
      atkPct: 0.7,
      defPct: 0.7,
      speedPct: 0.4,
      startingRage: 1.5,
      ultDmgPct: 0.8,
    },
    navalSupportType: 'merry_breeze_heal',
    navalSupportName: 'Linh Hồn Klabautermann Hộ Mệnh',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Bắn pháo yểm trợ + Hồi ngay Sinh Lực (HP) và tăng Tốc Chạy cho toàn đội.',
    activeCannon: {
      archetype: 'HEAL_SPEED',
      roleBadgeVi: 'BUFF HP & TỐC ĐỘ',
      cannonName: 'Pháo Gió Biển Merry & Hồi Phục Klabautermann',
      shortSummary: 'Nã 3 loạt đạn pháo đẩy lùi mục tiêu, lập tức hồi 12% HP tối đa và tăng +20% Tốc chạy trong 6 giây.',
      directDamageMaxHpPct: 5.5,
      dotTotalMaxHpPct: 0,
      dotDurationSec: 0,
      healMaxHpPct: 12.0,
      armorBuffPct: 10,
      atkBuffPct: 0,
      speedBuffPct: 20,
      bonusFighterRage: 25,
      enemyDefShredPct: 0,
      stunSec: 0.35,
      effectDurationSec: 6.0,
      salvoCount: 3,
    },
    lore: 'Con thuyền đầu tiên chở ước mơ của Băng Mũ Rơm vượt qua Reverse Mountain tới Enies Lobby.',
  },
  ship_polar_tang: {
    id: 'ship_polar_tang',
    powerRankOrder: 2,
    name: 'Polar Tang',
    subtitle: 'Tàu Ngầm Phẫu Thuật Tối Tân',
    crewOrigin: 'Băng Hải Tặc Heart · Trafalgar Law',
    tier: 'SS',
    modelPath: '/models/ships/polar_tang.glb',
    imagePath: '/assets/ships/ship_polar_tang.jpg',
    accentHex: '#facc15',
    secondaryHex: '#10b981',
    unlockGold: 48_000,
    unlockDiamonds: 680,
    synergyFighters: ['law_surgeon', 'luffy_post_ts', 'chopper_monster', 'robin_bloom', 'magellan_venom'],
    baseStats: {
      hpPct: 6,
      atkPct: 5.5,
      defPct: 4.5,
      speedPct: 4.5,
      startingRage: 12,
      ultDmgPct: 6,
    },
    perLevelGain: {
      hpPct: 1.1,
      atkPct: 0.9,
      defPct: 0.8,
      speedPct: 0.55,
      startingRage: 2.0,
      ultDmgPct: 1.0,
    },
    navalSupportType: 'polar_room_tactical',
    navalSupportName: 'Ngư Lôi Độc Dược & Giải Phẫu ROOM',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Phóng ngư lôi hóa học gây Trúng Độc rút máu liên tục, xuyên giảm Giáp địch & hồi nhẹ HP.',
    activeCannon: {
      archetype: 'POISON_ARMOR_BREAK',
      roleBadgeVi: 'PHÁO ĐỘC & PHÁ GIÁP',
      cannonName: 'Ngư Lôi Khí Độc K-ROOM & Phẫu Thuật Chiến Thuật',
      shortSummary: 'Phóng 4 ngư lôi độc chất rút 9% HP theo thời gian (Độc 6s), giảm 22% Giáp đối thủ và hồi 6% HP chủ nhân.',
      directDamageMaxHpPct: 6.5,
      dotTotalMaxHpPct: 9.0,
      dotDurationSec: 6.0,
      healMaxHpPct: 6.0,
      armorBuffPct: 0,
      atkBuffPct: 10,
      speedBuffPct: 12,
      bonusFighterRage: 30,
      enemyDefShredPct: 22,
      stunSec: 0.45,
      effectDurationSec: 6.0,
      salvoCount: 4,
    },
    lore: 'Chiến hạm ngầm thép vàng lừng danh của Bác Sĩ Tử Thần Law, thoắt ẩn thoắt hiện dưới đáy Tân Thế Giới.',
  },
  ship_moby_dick: {
    id: 'ship_moby_dick',
    powerRankOrder: 3,
    name: 'Moby Dick',
    subtitle: 'Đại Kình Hạm Chấn Động Thế Giới',
    crewOrigin: 'Băng Hải Tặc Râu Trắng · Tứ Hoàng',
    tier: 'SSS',
    modelPath: '/models/ships/moby_dick.glb',
    imagePath: '/assets/ships/ship_moby_dick.jpg',
    accentHex: '#60a5fa',
    secondaryHex: '#e2e8f0',
    unlockGold: 95_000,
    unlockDiamonds: 1_650,
    synergyFighters: ['whitebeard_quake', 'marco_phoenix', 'ace_flame', 'jinbe_tide'],
    baseStats: {
      hpPct: 10,
      atkPct: 6.5,
      defPct: 8.5,
      speedPct: 3,
      startingRage: 14,
      ultDmgPct: 8,
    },
    perLevelGain: {
      hpPct: 1.6,
      atkPct: 0.95,
      defPct: 1.35,
      speedPct: 0.4,
      startingRage: 2.0,
      ultDmgPct: 1.2,
    },
    navalSupportType: 'moby_quake_bastion',
    navalSupportName: 'Pháo Đài Chấn Động Marineford',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Nã đại pháo chấn động Gura Gura hất tung diện rộng và Buff Siêu Giáp + Hồi HP cho cả đội.',
    activeCannon: {
      archetype: 'ARMOR_SHIELD_QUAKE',
      roleBadgeVi: 'BUFF SIÊU GIÁP & CHẤN ĐỘNG',
      cannonName: 'Đại Pháo Sóng Thần Gura Gura & Khiên Bạch Kình',
      shortSummary: 'Nã 5 quả pháo chấn động gây choáng nhẹ, cấp Khiên Giáp giảm 38% sát thương nhận vào trong 7s và hồi 8% HP.',
      directDamageMaxHpPct: 8.5,
      dotTotalMaxHpPct: 0,
      dotDurationSec: 0,
      healMaxHpPct: 8.0,
      armorBuffPct: 38,
      atkBuffPct: 8,
      speedBuffPct: 0,
      bonusFighterRage: 35,
      enemyDefShredPct: 12,
      stunSec: 0.75,
      effectDurationSec: 7.0,
      salvoCount: 5,
    },
    lore: 'Kỳ hạm cá voi trắng khổng lồ từng rẽ sóng trồi lên giữa vịnh Marineford cứu Portgas D. Ace.',
  },
  ship_red_force: {
    id: 'ship_red_force',
    powerRankOrder: 4,
    name: 'Red Force',
    subtitle: 'Chiến Hạm Đầu Rồng Haki Bá Vương',
    crewOrigin: 'Băng Hải Tặc Tóc Đỏ · Shanks',
    tier: 'SSS',
    modelPath: '/models/ships/red_force.glb',
    imagePath: '/assets/ships/ship_red_force.jpg',
    accentHex: '#ef4444',
    secondaryHex: '#f59e0b',
    unlockGold: 108_000,
    unlockDiamonds: 1_850,
    synergyFighters: ['shanks_crimson', 'luffy_post_ts', 'usopp_snipe', 'rayleigh_dark'],
    baseStats: {
      hpPct: 7.5,
      atkPct: 9.0,
      defPct: 5.5,
      speedPct: 5.0,
      startingRage: 18,
      ultDmgPct: 10,
    },
    perLevelGain: {
      hpPct: 1.2,
      atkPct: 1.35,
      defPct: 0.85,
      speedPct: 0.6,
      startingRage: 2.5,
      ultDmgPct: 1.45,
    },
    navalSupportType: 'red_force_haki_surge',
    navalSupportName: 'Uy Áp Haki Bá Vương Đỏ Thẫm',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Khai hỏa pháo rồng đỏ tẩm Haki Bá Vương, Buff mạnh Công Kích (ATK) và bơm đầy Nộ kỹ năng.',
    activeCannon: {
      archetype: 'ATK_HAKI_BUFF',
      roleBadgeVi: 'BUFF CÔNG KÍCH & NỘ HAKI',
      cannonName: 'Pháo Kích Rồng Đỏ Haki Bá Vương',
      shortSummary: 'Khai hỏa 5 viên đạn rồng Haki phá phòng thủ, tăng vọt +30% Công Kích (ATK) trong 7s và nạp ngay +65 Nộ Tướng.',
      directDamageMaxHpPct: 9.5,
      dotTotalMaxHpPct: 0,
      dotDurationSec: 0,
      healMaxHpPct: 0,
      armorBuffPct: 12,
      atkBuffPct: 30,
      speedBuffPct: 14,
      bonusFighterRage: 65,
      enemyDefShredPct: 18,
      stunSec: 0.6,
      effectDurationSec: 7.0,
      salvoCount: 5,
    },
    lore: 'Kỳ hạm đầu rồng đỏ rực mang uy danh Tứ Hoàng Shanks làm rung chuyển cả bầu trời Tân Thế Giới.',
  },
  ship_queen_mama_chanter: {
    id: 'ship_queen_mama_chanter',
    powerRankOrder: 5,
    name: 'Queen Mama Chanter',
    subtitle: 'Đại Chiến Hạm Homie Hát Ca',
    crewOrigin: 'Băng Hải Tặc Big Mom · Totto Land',
    tier: 'SSS',
    modelPath: '/models/ships/queen_mama_chanter.glb',
    imagePath: '/assets/ships/ship_queen_mama_chanter.jpg',
    accentHex: '#ec4899',
    secondaryHex: '#a855f7',
    unlockGold: 112_000,
    unlockDiamonds: 1_920,
    synergyFighters: ['bigmom_soul', 'katakuri_mochi', 'kaido', 'boa_empress'],
    baseStats: {
      hpPct: 9.5,
      atkPct: 8.0,
      defPct: 7.5,
      speedPct: 3.5,
      startingRage: 15,
      ultDmgPct: 9.5,
    },
    perLevelGain: {
      hpPct: 1.5,
      atkPct: 1.2,
      defPct: 1.15,
      speedPct: 0.45,
      startingRage: 2.2,
      ultDmgPct: 1.35,
    },
    navalSupportType: 'chanter_homie_chorus',
    navalSupportName: 'Mưa Đại Pháo Kẹo Độc & Lửa Linh Hồn',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Mưa đạn kẹo nhiệt diễm gây Thiêu Đốt + Độc Linh Hồn rút máu kép và hút Sinh Lực về cho đội.',
    activeCannon: {
      archetype: 'BURN_POISON_DRAIN',
      roleBadgeVi: 'ĐỘC LỬA KÉP & HÚT MÁU',
      cannonName: 'Hợp Xướng Đại Pháo Kẹo Độc Totto Land',
      shortSummary: 'Rải 6 loạt pháo kẹo lửa gây Độc + Thiêu Đốt rút 11% HP trong 6.5s, đồng thời hút sinh lực hồi 9% HP cho đội.',
      directDamageMaxHpPct: 8.0,
      dotTotalMaxHpPct: 11.0,
      dotDurationSec: 6.5,
      healMaxHpPct: 9.0,
      armorBuffPct: 15,
      atkBuffPct: 14,
      speedBuffPct: 0,
      bonusFighterRage: 40,
      enemyDefShredPct: 15,
      stunSec: 0.55,
      effectDurationSec: 6.5,
      salvoCount: 6,
    },
    lore: 'Đại chiến hạm sống khổng lồ cao gấp chục lần tàu thường của Tứ Hoàng Charlotte Linlin.',
  },
  ship_thousand_sunny: {
    id: 'ship_thousand_sunny',
    powerRankOrder: 6,
    name: 'Thousand Sunny',
    subtitle: 'Chiến Hạm Sư Tử Mặt Trời · Gỗ Adam',
    crewOrigin: 'Băng Tứ Hoàng Mũ Rơm · Franky Đóng',
    tier: 'SSS+',
    modelPath: '/models/ships/thousand_sunny.glb',
    imagePath: '/assets/ships/ship_thousand_sunny.jpg',
    accentHex: '#fbbf24',
    secondaryHex: '#ef4444',
    unlockGold: 148_000,
    unlockDiamonds: 2_600,
    synergyFighters: [
      'luffy_post_ts',
      'zoro',
      'sanji',
      'franky_cyborg',
      'nami_storm',
      'usopp_snipe',
      'robin_bloom',
      'brook_soul',
      'jinbe_tide',
      'chopper_monster',
    ],
    baseStats: {
      hpPct: 10.5,
      atkPct: 10.0,
      defPct: 8.0,
      speedPct: 6.5,
      startingRage: 22,
      ultDmgPct: 12,
    },
    perLevelGain: {
      hpPct: 1.55,
      atkPct: 1.45,
      defPct: 1.15,
      speedPct: 0.75,
      startingRage: 2.8,
      ultDmgPct: 1.65,
    },
    navalSupportType: 'sunny_gaon_cannon',
    navalSupportName: 'Siêu Đại Pháo Gaon Cannon & Coup de Burst',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Đầu Sư Tử khai hỏa chùm tia Gaon Cannon hủy diệt diện rộng, phá giáp & kích tốc Coup de Burst.',
    activeCannon: {
      archetype: 'HEAVY_GAON_CANNON',
      roleBadgeVi: 'SIÊU PHÁO CÔNG KÍCH DIỆN RỘNG',
      cannonName: 'Siêu Pháo Năng Lượng Mặt Trời Gaon Cannon',
      shortSummary: 'Bắn cột quang pháo Gaon Cannon gây sát thương bùng nổ 13.5% HP tối đa, hất tung phá giáp và tăng +22% Tốc độ & ATK.',
      directDamageMaxHpPct: 13.5,
      dotTotalMaxHpPct: 0,
      dotDurationSec: 0,
      healMaxHpPct: 5.0,
      armorBuffPct: 18,
      atkBuffPct: 22,
      speedBuffPct: 22,
      bonusFighterRage: 50,
      enemyDefShredPct: 20,
      stunSec: 0.85,
      effectDurationSec: 7.0,
      salvoCount: 6,
    },
    lore: 'Tuyệt tác chiến hạm đóng từ Bảo Thụ Adam vô giá, đưa Băng Mũ Rơm chinh phục nghìn trùng biển cả.',
  },
  ship_oro_jackson: {
    id: 'ship_oro_jackson',
    powerRankOrder: 7,
    name: 'Oro Jackson',
    subtitle: 'Kỳ Hạm Vua Hải Tặc Chinh Phục Laugh Tale',
    crewOrigin: 'Băng Hải Tặc Roger · Bảo Thụ Adam',
    tier: 'SSS+',
    modelPath: '/models/ships/oro_jackson.glb',
    imagePath: '/assets/ships/ship_oro_jackson.jpg',
    accentHex: '#f59e0b',
    secondaryHex: '#dc2626',
    unlockGold: 175_000,
    unlockDiamonds: 3_200,
    synergyFighters: ['roger_king', 'rayleigh_dark', 'shanks_crimson', 'garp_fist', 'sengoku_buddha'],
    baseStats: {
      hpPct: 11.0,
      atkPct: 11.5,
      defPct: 8.5,
      speedPct: 6.0,
      startingRage: 24,
      ultDmgPct: 14,
    },
    perLevelGain: {
      hpPct: 1.6,
      atkPct: 1.65,
      defPct: 1.2,
      speedPct: 0.7,
      startingRage: 3.0,
      ultDmgPct: 1.85,
    },
    navalSupportType: 'oro_jackson_conqueror',
    navalSupportName: 'Đại Pháo Đôi Vua Hải Tặc Xuyên Giáp',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Loạt đại pháo hoàng kim rực chớp đen Haki Bá Vương gây sát thương xuyên giáp & cường hóa Chí Mạng.',
    activeCannon: {
      archetype: 'TRUE_CRIT_BARRAGE',
      roleBadgeVi: 'CÔNG KÍCH XUYÊN GIÁP & CHÍ MẠNG',
      cannonName: 'Hải Pháo Hoàng Kim Laugh Tale · Bá Vương Phá',
      shortSummary: 'Nã 7 loạt đại pháo chớp đen xuyên 30% Giáp, gây 14.5% HP sát thương trực diện và tăng +34% Sát thương Công Kích.',
      directDamageMaxHpPct: 14.5,
      dotTotalMaxHpPct: 0,
      dotDurationSec: 0,
      healMaxHpPct: 0,
      armorBuffPct: 16,
      atkBuffPct: 34,
      speedBuffPct: 16,
      bonusFighterRage: 60,
      enemyDefShredPct: 30,
      stunSec: 0.9,
      effectDurationSec: 8.0,
      salvoCount: 7,
    },
    lore: 'Con tàu duy nhất trong lịch sử từng đi tới tận cùng Đại Hải Trình — hòn đảo cuối cùng Laugh Tale.',
  },
  ship_naglfar_elbaf: {
    id: 'ship_naglfar_elbaf',
    powerRankOrder: 8,
    name: 'Naglfar Elbaf',
    subtitle: 'Đại Chiến Thuyền Rồng Đen Hoàng Gia Elbaf',
    crewOrigin: 'Vương Quốc Chiến Binh Khổng Lồ Elbaf · Loki',
    tier: 'SSS+',
    modelPath: '/models/ships/naglfar_elbaf.glb',
    imagePath: '/assets/ships/ship_naglfar_elbaf.jpg',
    accentHex: '#a855f7',
    secondaryHex: '#facc15',
    unlockGold: 185_000,
    unlockDiamonds: 3_400,
    synergyFighters: ['loki_elbaf', 'kaido', 'blackbeard_dark', 'akainu_magma', 'enel_god'],
    baseStats: {
      hpPct: 12.0,
      atkPct: 11.0,
      defPct: 9.0,
      speedPct: 5.5,
      startingRage: 25,
      ultDmgPct: 15,
    },
    perLevelGain: {
      hpPct: 1.75,
      atkPct: 1.6,
      defPct: 1.3,
      speedPct: 0.65,
      startingRage: 3.0,
      ultDmgPct: 1.95,
    },
    navalSupportType: 'naglfar_ragnarok_thunder',
    navalSupportName: 'Mưa Pháo Hắc Lôi Ragnarok & Hắc Long',
    navalSupportDesc: 'Khi đầy 100% Nộ Thuyền: Giáng mưa đạn sấm sét Hắc Long gây Tê Liệt / Choáng, rút máu lôi hỏa và Buff Giáp + HP Khổng Lồ.',
    activeCannon: {
      archetype: 'THUNDER_STUN_COLOSSUS',
      roleBadgeVi: 'SẤM SÉT TÊ LIỆT & BUFF GIÁP/HP',
      cannonName: 'Đại Pháo Hắc Lôi Ragnarok · Cơn Thịnh Nộ Elbaf',
      shortSummary: 'Giáng 8 cột pháo sấm sét Hắc Long gây Tê Liệt 1.1s, sát thương 13% HP + rút điện 5% HP, hồi 8% HP và tăng +26% Giáp.',
      directDamageMaxHpPct: 13.0,
      dotTotalMaxHpPct: 5.0,
      dotDurationSec: 4.5,
      healMaxHpPct: 8.0,
      armorBuffPct: 26,
      atkBuffPct: 24,
      speedBuffPct: 12,
      bonusFighterRage: 55,
      enemyDefShredPct: 24,
      stunSec: 1.1,
      effectDurationSec: 7.5,
      salvoCount: 8,
    },
    lore: 'Đại chiến thuyền thần thoại Bắc Âu của Vương Quốc Elbaf, rền vang tiếng sấm Ragnir giữa bão tố.',
  },
};

/** Ordered strictly from Weakest (`Going Merry` #1) -> Strongest (`Naglfar Elbaf` #8) */
export const SHIPS_WEAKEST_TO_STRONGEST: readonly ShipCatalogEntry[] = Object.values(
  SHIPS_CATALOG
).sort((a, b) => a.powerRankOrder - b.powerRankOrder);

export const ALL_SHIP_IDS: readonly ShipId[] = SHIPS_WEAKEST_TO_STRONGEST.map((s) => s.id);

export function isValidShipId(id: unknown): id is ShipId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(SHIPS_CATALOG, id);
}

export function clampShipLevel(level: unknown): number {
  const n = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
  return Math.max(1, Math.min(MAX_SHIP_LEVEL, n));
}

export function getShipUpgradeCost(
  shipId: ShipId,
  currentLevel: number
): { gold: number; diamonds: number } | null {
  const lvl = clampShipLevel(currentLevel);
  if (lvl >= MAX_SHIP_LEVEL) return null;
  const entry = SHIPS_CATALOG[shipId] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
  const tierFactor =
    entry.tier === 'SSS+'
      ? 2.2
      : entry.tier === 'SSS'
        ? 1.75
        : entry.tier === 'SS'
          ? 1.35
          : 1.0;
  const gold = Math.round((8_500 + lvl * 6_500) * tierFactor);
  const diamonds = lvl >= 6 ? Math.round((45 + (lvl - 5) * 40) * tierFactor) : 0;
  return { gold, diamonds };
}

export function computeShipCombatBonuses(
  shipIdInput?: string | null,
  levelInput?: number | null,
  fighterId?: FighterId | null
): ComputedShipCombatBonuses {
  const shipId: ShipId = isValidShipId(shipIdInput) ? shipIdInput : DEFAULT_STARTER_SHIP_ID;
  const entry = SHIPS_CATALOG[shipId];
  const level = clampShipLevel(levelInput ?? 1);
  const extraLv = level - 1;
  const hasCrewSynergy = Boolean(fighterId && entry.synergyFighters.includes(fighterId));
  const synergyMul = hasCrewSynergy ? 1.12 : 1.0;

  const hpPct = (entry.baseStats.hpPct + entry.perLevelGain.hpPct * extraLv) * synergyMul;
  const atkPct = (entry.baseStats.atkPct + entry.perLevelGain.atkPct * extraLv) * synergyMul;
  const defPct = (entry.baseStats.defPct + entry.perLevelGain.defPct * extraLv) * synergyMul;
  const speedPct = (entry.baseStats.speedPct + entry.perLevelGain.speedPct * extraLv) * synergyMul;
  const startingRage = Math.round(
    (entry.baseStats.startingRage + entry.perLevelGain.startingRage * extraLv) * synergyMul
  );
  const ultDmgPct = (entry.baseStats.ultDmgPct + entry.perLevelGain.ultDmgPct * extraLv) * synergyMul;
  const cannonLevelScale = 1 + extraLv * 0.04;

  const combatPowerScore = Math.round(
    hpPct * 120 +
      atkPct * 165 +
      defPct * 130 +
      speedPct * 110 +
      ultDmgPct * 140 +
      startingRage * 22 +
      entry.powerRankOrder * 180
  );

  return {
    shipId,
    shipName: entry.name,
    powerRankOrder: entry.powerRankOrder,
    level,
    hpMultiplier: 1 + hpPct / 100,
    atkMultiplier: 1 + atkPct / 100,
    defMultiplier: 1 + defPct / 100,
    speedMultiplier: 1 + Math.min(0.18, speedPct / 100),
    startingRageBonus: startingRage,
    ultDmgMultiplier: 1 + ultDmgPct / 100,
    navalSupportType: entry.navalSupportType,
    navalSupportName: entry.navalSupportName,
    activeCannon: entry.activeCannon,
    cannonLevelScale,
    accentHex: entry.accentHex,
    secondaryHex: entry.secondaryHex,
    combatPowerScore,
  };
}

export interface TeamShipCandidateItem {
  candidateKey: string;
  shipId: ShipId;
  level: number;
  ownerUid: string;
  ownerName: string;
  powerRankOrder: number;
  combatPowerScore: number;
}

/**
 * Aggregates & sorts all ships owned across team members strictly from Weakest -> Strongest
 * (`powerRankOrder` ascending, then `level` ascending, deduplicating by `shipId` keeping highest member level).
 */
export function buildSortedTeamShipPool(
  members: ReadonlyArray<{
    uid: string;
    username: string;
    ownedShips?: readonly string[];
    shipLevels?: Readonly<Record<string, number>>;
    equippedShipId?: string | null;
    equippedShipLevel?: number;
  }>
): TeamShipCandidateItem[] {
  const bestByShip = new Map<ShipId, TeamShipCandidateItem>();

  for (const m of members) {
    const rawList =
      m.ownedShips && m.ownedShips.length > 0
        ? m.ownedShips
        : [m.equippedShipId && isValidShipId(m.equippedShipId) ? m.equippedShipId : DEFAULT_STARTER_SHIP_ID];
    for (const rawId of rawList) {
      if (!isValidShipId(rawId)) continue;
      const lv = clampShipLevel(
        m.shipLevels?.[rawId] ?? (m.equippedShipId === rawId ? m.equippedShipLevel : 1) ?? 1
      );
      const bonuses = computeShipCombatBonuses(rawId, lv, null);
      const prev = bestByShip.get(rawId);
      if (!prev || lv > prev.level || (lv === prev.level && bonuses.combatPowerScore > prev.combatPowerScore)) {
        bestByShip.set(rawId, {
          candidateKey: `${rawId}:lv${lv}`,
          shipId: rawId,
          level: lv,
          ownerUid: m.uid,
          ownerName: m.username,
          powerRankOrder: bonuses.powerRankOrder,
          combatPowerScore: bonuses.combatPowerScore,
        });
      }
    }
  }

  if (bestByShip.size === 0) {
    const starter = computeShipCombatBonuses(DEFAULT_STARTER_SHIP_ID, 1, null);
    bestByShip.set(DEFAULT_STARTER_SHIP_ID, {
      candidateKey: `${DEFAULT_STARTER_SHIP_ID}:lv1`,
      shipId: DEFAULT_STARTER_SHIP_ID,
      level: 1,
      ownerUid: 'team',
      ownerName: 'Mặc Định Đội',
      powerRankOrder: starter.powerRankOrder,
      combatPowerScore: starter.combatPowerScore,
    });
  }

  return Array.from(bestByShip.values()).sort(
    (a, b) => a.powerRankOrder - b.powerRankOrder || a.level - b.level
  );
}
