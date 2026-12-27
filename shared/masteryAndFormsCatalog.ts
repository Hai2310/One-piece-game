/**
 * Shared Multi-Form Roster Cards Catalog, 100M Bounty Character Mastery (Devil Fruit vs Haki),
 * S-Tier Hero Gacha Pool & Mutual Crew-Invite Events Catalog.
 * Used identically by Backend (`store.ts`, `services.ts`) and Client (`TitleScreen`, `LiveOpsModals`, `HeroShowcaseModal`, `GameEngine`).
 */

import {
  AWAKEN_TIER_COSTS,
  FIGHTER_CATALOG,
  getAwakenTierUnlockCost,
  type ExcitementTier,
  type FighterId,
} from './economyCatalog.ts';

// ============================================================================
// A. MULTI-FORM ROSTER CARDS CATALOG (63 TRANSFORMATION FORMS ACROSS 42 HEROES)
// ============================================================================

export type RosterFormSubMode = 'boundman' | 'snakeman';

export interface RosterFormCardEntry {
  id: string;
  baseFighterId: FighterId;
  formId: string;
  formTierIndex: number;
  /**
   * Matches `loadout.unlockedMaxAwakenTier` (`1` = Base only, `2` = Form Tier 1, `3` = Form Tier 2,
   * `4` = Form Tier 3, `5` = Form Tier 4 / Gear 5 Nika). Always `formTierIndex + 1`.
   */
  requiredUnlockedAwakenTier: number;
  subMode?: RosterFormSubMode;
  displayNameVi: string;
  displayNameEn: string;
  formSubtitleVi: string;
  formSubtitleEn: string;
  tier: ExcitementTier;
  upgradeGoldCost: number;
  upgradeDiamondCost: number;
  accentColor: string;
}

const costGold = (reqAwakenTier: number): number =>
  AWAKEN_TIER_COSTS[reqAwakenTier]?.gold ?? 12_000;
const costDiamonds = (reqAwakenTier: number): number =>
  AWAKEN_TIER_COSTS[reqAwakenTier]?.diamonds ?? 420;

export const ROSTER_FORM_CARDS_CATALOG: readonly RosterFormCardEntry[] = (
  [
  // ==================== MONKEY D. LUFFY PRE-TS (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_luffy_pre_ts_gear2',
    baseFighterId: 'luffy',
    formId: 'luffy_pre_ts_gear2',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Luffy (Pre-TS) · Gear 2 Enies Lobby',
    displayNameEn: 'Luffy (Pre-TS) · Gear 2 Enies Lobby',
    formSubtitleVi: 'Bơm máu Soru cực tốc · Jet Gatling & Twin Jet Pistol',
    formSubtitleEn: 'Enies Lobby Soru Blood-Pump · Jet Gatling & Twin Jet Pistol',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fb7185',
  },
  {
    id: 'formcard_luffy_pre_ts_gear3',
    baseFighterId: 'luffy',
    formId: 'luffy_pre_ts_gear3',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Luffy (Pre-TS) · Gear 3 Bone Balloon',
    displayNameEn: 'Luffy (Pre-TS) · Gear 3 Bone Balloon',
    formSubtitleVi: 'Cốt Khí Khổng Lồ Đập Vỡ Tháp Tư Pháp · Gigant Pistol & Gigant Jet Shell',
    formSubtitleEn: 'Colossal Bone Balloon · Gigant Pistol & Gigant Jet Shell',
    tier: 'SS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#f97316',
  },

  // ==================== MONKEY D. LUFFY POST-TS (5 TRANSFORMATION CARDS: GEAR 2/3/4B/4S/5) ====================
  {
    id: 'formcard_luffy_gear2',
    baseFighterId: 'luffy_post_ts',
    formId: 'luffy_gear2',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Monkey D. Luffy · Gear 2 Red Hawk',
    displayNameEn: 'Monkey D. Luffy · Gear 2 Red Hawk',
    formSubtitleVi: 'Huyết Tốc Jet & Hỏa Quyền Haki Kế Thừa Ý Chí Ace · Red Hawk Gatling',
    formSubtitleEn: 'Jet Speed & Inherited Flame Armament · Red Hawk Gatling',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fb7185',
  },
  {
    id: 'formcard_luffy_gear3',
    baseFighterId: 'luffy_post_ts',
    formId: 'luffy_gear3',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Monkey D. Luffy · Gear 3 Elephant Gun',
    displayNameEn: 'Monkey D. Luffy · Gear 3 Elephant Gun',
    formSubtitleVi: 'Cốt Khí Haki Vũ Trang Đen Tuyền · Elephant Gun, Thor & Grizzly Magnum',
    formSubtitleEn: 'Armament-Hardened Giant Fists · Elephant Gun & Grizzly Magnum',
    tier: 'SS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#f97316',
  },
  {
    id: 'formcard_luffy_gear4_boundman',
    baseFighterId: 'luffy_post_ts',
    formId: 'luffy_gear4_boundman',
    formTierIndex: 3,
    requiredUnlockedAwakenTier: 4,
    subMode: 'boundman',
    displayNameVi: 'Monkey D. Luffy · Gear 4 Boundman',
    displayNameEn: 'Monkey D. Luffy · Gear 4 Boundman',
    formSubtitleVi: 'Cơ Bắp Đàn Hồi Không Chiến · Over Kong Gun & King Kong Gun',
    formSubtitleEn: 'Elastic Muscle Balloon · Over Kong Gun & King Kong Gun',
    tier: 'SS',
    upgradeGoldCost: costGold(4),
    upgradeDiamondCost: costDiamonds(4),
    accentColor: '#ef4444',
  },
  {
    id: 'formcard_luffy_gear4_snakeman',
    baseFighterId: 'luffy_post_ts',
    formId: 'luffy_gear4_snakeman',
    formTierIndex: 3,
    requiredUnlockedAwakenTier: 4,
    subMode: 'snakeman',
    displayNameVi: 'Monkey D. Luffy · Gear 4 Snakeman',
    displayNameEn: 'Monkey D. Luffy · Gear 4 Snakeman',
    formSubtitleVi: 'Mãng Xà Truy Kích Siêu Tốc · Hydra & King Cobra Haki Bá Vương',
    formSubtitleEn: 'Relentless Python Homing · Hydra & Supreme King Cobra',
    tier: 'SS',
    upgradeGoldCost: costGold(4),
    upgradeDiamondCost: costDiamonds(4),
    accentColor: '#e11d48',
  },
  {
    id: 'formcard_luffy_gear5',
    baseFighterId: 'luffy_post_ts',
    formId: 'luffy_gear5',
    formTierIndex: 4,
    requiredUnlockedAwakenTier: 5,
    displayNameVi: 'Monkey D. Luffy · Gear 5 Nika',
    displayNameEn: 'Monkey D. Luffy · Gear 5 Sun God Nika',
    formSubtitleVi: 'Thức Tỉnh Thần Thoại Đỉnh Cao · White Star Gun & Bajrang Gun Cỡ Đảo',
    formSubtitleEn: 'Mythical Sun God Awakening · Island-Scale Bajrang Gun',
    tier: 'SSS+',
    upgradeGoldCost: costGold(5),
    upgradeDiamondCost: costDiamonds(5),
    accentColor: '#fef08a',
  },

  // ==================== RORONOA ZORO (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_zoro_asura',
    baseFighterId: 'zoro',
    formId: 'zoro_asura',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Zoro · Cửu Kiếm Quỷ Thần Asura',
    displayNameEn: 'Zoro · Kyutoryu Demon Asura',
    formSubtitleVi: 'Ảo ảnh 3 Đầu 6 Tay 9 Kiếm · Nhát Chém Tử Nhân',
    formSubtitleEn: 'Nine-Sword Asura Illusion · Dead Man’s Game',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#34d399',
  },
  {
    id: 'formcard_zoro_koh',
    baseFighterId: 'zoro',
    formId: 'zoro_koh',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Zoro · Vua Địa Ngục Enma',
    displayNameEn: 'Zoro · King of Hell Enma',
    formSubtitleVi: 'Diêm Vương Tam Kiếm · Haki Bá Vương Lục Diễm',
    formSubtitleEn: 'En-Oo Santoryu · Conqueror Hellfire',
    tier: 'SSS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#10b981',
  },

  // ==================== VINSMOKE SANJI (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_sanji_diable',
    baseFighterId: 'sanji',
    formId: 'sanji_diable',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Sanji · Ác Quỷ Cước Diable Jambe',
    displayNameEn: 'Sanji · Diable Jambe',
    formSubtitleVi: 'Cước Lửa Đỏ Xoáy Cao Nhiệt · Hell Memories',
    formSubtitleEn: 'Blazing Crimson Spin Kick · Hell Memories',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fb923c',
  },
  {
    id: 'formcard_sanji_ifrit',
    baseFighterId: 'sanji',
    formId: 'sanji_ifrit',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Sanji · Lam Hỏa Ifrit Jambe',
    displayNameEn: 'Sanji · Blue-Flame Ifrit Jambe',
    formSubtitleVi: 'Khung Xương Ngoại Giáp & Lửa Xanh Sét Trắng · Boeuf Burst',
    formSubtitleEn: 'Exoskeleton & Plasma Blue Flame · Boeuf Burst',
    tier: 'SS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#38bdf8',
  },

  // ==================== KAIDO (3 TRANSFORMATION CARDS — DRAGON -> STRONGER HYBRID -> FLAME DRAGON) ====================
  {
    id: 'formcard_kaido_dragon',
    baseFighterId: 'kaido',
    formId: 'kaido_dragon',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Kaido · Uo Uo no Mi — Thanh Long Khổng Lồ',
    displayNameEn: 'Kaido · Full Azure Dragon Seiryu',
    formSubtitleVi: 'Hóa Rồng Khổng Lồ · Bolo Breath & Cuồng Phong Kaifu',
    formSubtitleEn: 'Colossal Serpentine Dragon · Bolo Breath & Kaifu',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },
  {
    id: 'formcard_kaido_hybrid',
    baseFighterId: 'kaido',
    formId: 'kaido_hybrid',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Kaido · Uo Uo no Mi — Dạng Lai Nhân Thú Bá Vương',
    displayNameEn: 'Kaido · Conqueror Hybrid Azure Dragon',
    formSubtitleVi: 'Dạng Chiến Đấu Mạnh Hơn Dạng Rồng · Sát Thần Lôi Minh Bát Quái Tím-Đen',
    formSubtitleEn: 'Stronger Than Full Dragon · Death Destroyer Thunder Bagua',
    tier: 'SSS+',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#a855f7',
  },
  {
    id: 'formcard_kaido_flamedragon',
    baseFighterId: 'kaido',
    formId: 'kaido_flamedragon',
    formTierIndex: 3,
    requiredUnlockedAwakenTier: 4,
    displayNameVi: 'Kaido · Kaen Daiko — Hỏa Long Đại Cự',
    displayNameEn: 'Kaido · Flame Dragon Torch (Kaen Daiko)',
    formSubtitleVi: 'Rồng Dung Nham Thiêu Cháy Onigashima · Shoryu Kaen Hakke',
    formSubtitleEn: 'Magma-Clad Sovereign Dragon · Rising Dragon Blazing Bagua',
    tier: 'SSS+',
    upgradeGoldCost: costGold(4),
    upgradeDiamondCost: costDiamonds(4),
    accentColor: '#f97316',
  },

  // ==================== ROB LUCCI CP0 (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_lucci_hybrid',
    baseFighterId: 'lucci_cp0',
    formId: 'lucci_hybrid',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Rob Lucci · Báo Đốm Hybrid (Nhân Thú)',
    displayNameEn: 'Rob Lucci · Leopard Hybrid Form',
    formSubtitleVi: 'Neko Neko no Mi · Tốc Độ Săn Mồi & Lục Thức Cực Hạn',
    formSubtitleEn: 'Neko Neko no Mi · Predator Speed & Supreme Rokushiki',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f59e0b',
  },
  {
    id: 'formcard_lucci_awakened',
    baseFighterId: 'lucci_cp0',
    formId: 'lucci_awakened',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Rob Lucci · Thức Tỉnh Báo Hắc Hỏa (Egghead)',
    displayNameEn: 'Rob Lucci · Awakened Leopard (Black-Flame Hagoromo)',
    formSubtitleVi: 'Khăn Mây Lửa Đen Hagoromo · Móng Vuốt Haki & Lục Vương Thương',
    formSubtitleEn: 'Black Flame Hagoromo Scarf · Haki Claws & Awakened Rokuogan',
    tier: 'SS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#a855f7',
  },

  // ==================== LOKI ELBAF (3 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_loki_ragnir_unchained',
    baseFighterId: 'loki_elbaf',
    formId: 'loki_ragnir_unchained',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Loki · Giải Ấn Xiềng Xích Ragnir',
    displayNameEn: 'Loki · Unchained Ragnir & Ratatoskr',
    formSubtitleVi: 'Phá Xích Hải Lâu Thạch · Sóc Thần Búa Sấm Ratatoskr',
    formSubtitleEn: 'Broken Seastone Chains · Ratatoskr Thunder Maul',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#c084fc',
  },
  {
    id: 'formcard_loki_nidhoggr_hybrid',
    baseFighterId: 'loki_elbaf',
    formId: 'loki_nidhoggr_hybrid',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Loki · Bán Long Hắc Lôi Nidhogg',
    displayNameEn: 'Loki · Nidhoggr Hybrid Form',
    formSubtitleVi: 'Dạng Lai Rồng Hắc Ám Elbaf · Long Trảo Xé Trời',
    formSubtitleEn: 'Elbaf Dark-Lightning Dragon Hybrid · Sky-Rend Claws',
    tier: 'SSS+',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#a855f7',
  },
  {
    id: 'formcard_loki_nidhoggr_dragon',
    baseFighterId: 'loki_elbaf',
    formId: 'loki_nidhoggr_dragon',
    formTierIndex: 3,
    requiredUnlockedAwakenTier: 4,
    displayNameVi: 'Loki · Hắc Long Thần Thoại Nidhogg',
    displayNameEn: 'Loki · Mythical Black Dragon Nidhoggr',
    formSubtitleVi: 'Thần Thoại Bắc Âu Diệt Thế · Ragnarok Nuốt Chửng Hoàng Hôn',
    formSubtitleEn: 'World-Tree Apocalypse Dragon · Ragnarok Twilight Devour',
    tier: 'SSS+',
    upgradeGoldCost: costGold(4),
    upgradeDiamondCost: costDiamonds(4),
    accentColor: '#9333ea',
  },

  // ==================== WHITEBEARD (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_whitebeard_quake_gura',
    baseFighterId: 'whitebeard_quake',
    formId: 'whitebeard_quake_gura',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Râu Trắng · Song Cầu Hải Chấn Gura',
    displayNameEn: 'Whitebeard · Dual Seaquake Gura',
    formSubtitleVi: 'Hai Quả Cầu Chấn Động · Sóng Thần Marineford',
    formSubtitleEn: 'Twin Tremor Spheres · Marineford Seaquake Tsunami',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#7dd3fc',
  },
  {
    id: 'formcard_whitebeard_quake_prime',
    baseFighterId: 'whitebeard_quake',
    formId: 'whitebeard_quake_prime',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Râu Trắng · Thời Hoàng Kim Nứt Biển',
    displayNameEn: 'Whitebeard · Prime Conqueror Heaven-Split',
    formSubtitleVi: 'Đỉnh Cao Bá Vương & Gura Gura · Đại Địa Chấn Nghiêng Đảo',
    formSubtitleEn: 'Prime Conqueror Bisento · Island-Tilting Shima Yurashi',
    tier: 'SSS+',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#fbbf24',
  },

  // ==================== MARCO (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_marco_phoenix_hybrid',
    baseFighterId: 'marco_phoenix',
    formId: 'marco_phoenix_hybrid',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Marco · Bán Hóa Đôi Cánh Phượng Hoàng',
    displayNameEn: 'Marco · Hybrid Blue-Flame Wings',
    formSubtitleVi: 'Không Chiến Tốc Độ Cao · Dấu Ấn Phượng Hoàng Lửa Xanh',
    formSubtitleEn: 'Aerial Talon Blitz · Hoou-in Phoenix Brand',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#22d3ee',
  },
  {
    id: 'formcard_marco_phoenix_immortal',
    baseFighterId: 'marco_phoenix',
    formId: 'marco_phoenix_immortal',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Marco · Thần Điểu Phượng Hoàng Bất Tử',
    displayNameEn: 'Marco · Immortal Blue Phoenix',
    formSubtitleVi: 'Hóa Thân Lửa Xanh Tái Sinh Toàn Diện · Rebirth Nova',
    formSubtitleEn: 'Full Mythical Phoenix Ascension · Immortal Rebirth Nova',
    tier: 'SSS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#06b6d4',
  },

  // ==================== DOFLAMINGO (2 TRANSFORMATION CARDS) ====================
  {
    id: 'formcard_doflamingo_string_birdcage',
    baseFighterId: 'doflamingo_string',
    formId: 'doflamingo_string_birdcage',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Doflamingo · Lồng Chim Tử Thần Torikago',
    displayNameEn: 'Doflamingo · Torikago Birdcage',
    formSubtitleVi: 'Phân Thân Hắc Kỵ Sĩ & Lồng Tơ Khống Chế Đấu Trường',
    formSubtitleEn: 'Black Knight Clone & Razor Birdcage Arena Lock',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f472b6',
  },
  {
    id: 'formcard_doflamingo_string_awakened',
    baseFighterId: 'doflamingo_string',
    formId: 'doflamingo_string_awakened',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Doflamingo · Thức Tỉnh 16 Mũi Thần Thánh',
    displayNameEn: 'Doflamingo · Awakened 16 Holy Bullets',
    formSubtitleVi: 'Đồng Hóa Mặt Đất Thành Biển Tơ · God Thread Haki',
    formSubtitleEn: 'Ever White String Sea · 16 Holy Bullets God Thread',
    tier: 'SSS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#ec4899',
  },

  // ==================== AWAKENED EMPERORS, LEGENDS & ADMIRALS ====================
  {
    id: 'formcard_roger_king_awakened',
    baseFighterId: 'roger_king',
    formId: 'roger_king_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Gol D. Roger · Bá Vương Vua Hải Tặc Tối Thượng',
    displayNameEn: 'Gol D. Roger · Supreme Pirate King Awakening',
    formSubtitleVi: 'Thanh Đại Đao Ace Rực Sét Đỏ-Đen · Supreme Kamusari',
    formSubtitleEn: 'Crimson-Gold Conqueror Ace · Supreme Kamusari',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fbbf24',
  },
  {
    id: 'formcard_shanks_crimson_awakened',
    baseFighterId: 'shanks_crimson',
    formId: 'shanks_crimson_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Shanks · Bá Vương Tuyệt Diệt Kiến Văn',
    displayNameEn: 'Shanks · Observation-Killer Conqueror',
    formSubtitleVi: 'Xóa Bỏ Tương Lai Đối Thủ · Hồng Trảm Thần Tị Kamusari',
    formSubtitleEn: 'Future-Sight Erasure · Red Sovereign Kamusari',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#dc2626',
  },
  {
    id: 'formcard_garp_fist_awakened',
    baseFighterId: 'garp_fist',
    formId: 'garp_fist_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Monkey D. Garp · Thiết Quyền Ngân Hà Cực Đại',
    displayNameEn: 'Monkey D. Garp · Prime Galaxy Impact',
    formSubtitleVi: 'Nắm Đấm Haki Bá Vương Chia Đôi Hòn Đảo · Galaxy Impact',
    formSubtitleEn: 'Island-Splitting Conqueror Fist · Galaxy Impact',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f59e0b',
  },
  {
    id: 'formcard_bigmom_soul_awakened',
    baseFighterId: 'bigmom_soul',
    formId: 'bigmom_soul_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Big Mom · Hoàng Đế Linh Hồn Tam Hợp Misery',
    displayNameEn: 'Big Mom · Soul Sovereign Misery Fusion',
    formSubtitleVi: 'Hợp Thể Napoleon, Prometheus & Hera · Maser Cannon',
    formSubtitleEn: 'Trinity Homie Fusion · Misery Maser Cannon',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#ec4899',
  },
  {
    id: 'formcard_akainu_magma_awakened',
    baseFighterId: 'akainu_magma',
    formId: 'akainu_magma_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Akainu · Địa Ngục Dung Nham Punk Hazard',
    displayNameEn: 'Akainu · Hellhound Magma Cataclysm',
    formSubtitleVi: 'Thủy Sư Đô Đốc Hoá Dung Nham Tuyệt Đối · Ryusei Kazan',
    formSubtitleEn: 'Fleet Admiral Absolute Magma · Meteor Volcano',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#ef4444',
  },
  {
    id: 'formcard_kizaru_light_awakened',
    baseFighterId: 'kizaru_light',
    formId: 'kizaru_light_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Kizaru · Thức Tỉnh Quang Tốc Cực Đại',
    displayNameEn: 'Kizaru · Light-Speed Photon Awakening',
    formSubtitleVi: 'Phân Thân Ánh Sáng & Mưa Ngọc Yasakani no Magatama',
    formSubtitleEn: 'Light Clones & Golden Photon Starfall',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fde047',
  },
  {
    id: 'formcard_aokiji_frost_awakened',
    baseFighterId: 'aokiji_frost',
    formId: 'aokiji_frost_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Aokiji · Kỷ Băng Hà Độ Không Tuyệt Đối',
    displayNameEn: 'Aokiji · Absolute Zero Ice Age',
    formSubtitleVi: 'Đóng Băng Đại Dương & Găng Băng Haki Hắc Lôi',
    formSubtitleEn: 'Frozen Grand Ocean & Haki Ice Glove Smash',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },

  // ==================== AWAKENED WARLORDS, SUPERNOVAS & STRAW HATS ====================
  {
    id: 'formcard_law_surgeon_awakened',
    baseFighterId: 'law_surgeon',
    formId: 'law_surgeon_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Trafalgar Law · Thức Tỉnh Phẫu Thuật K-ROOM',
    displayNameEn: 'Trafalgar Law · Awakened K-ROOM',
    formSubtitleVi: 'Bọc Kiếm Kikoku Xuyên Thấu · Shock Wille & Puncture Wille',
    formSubtitleEn: 'Internal Anesthesia Blade · Shock & Puncture Wille',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },
  {
    id: 'formcard_boa_empress_awakened',
    baseFighterId: 'boa_empress',
    formId: 'boa_empress_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Boa Hancock · Bá Vương Nữ Đế Kuja',
    displayNameEn: 'Boa Hancock · Kuja Sovereign Empress',
    formSubtitleVi: 'Cước Pháp Bá Vương Hóa Đá · Perfume Femur Tuyệt Đỉnh',
    formSubtitleEn: 'Conqueror Petrify Kick · Sovereign Perfume Femur',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f43f5e',
  },
  {
    id: 'formcard_jinbe_tide_awakened',
    baseFighterId: 'jinbe_tide',
    formId: 'jinbe_tide_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Jinbe · Lục Hải Đại Võ Sư Kairagi',
    displayNameEn: 'Jinbe · Kairagi Master of the Sea',
    formSubtitleVi: 'Haki Vũ Trang Toàn Thân & Quỷ Ngư Ngũ Thiên Ngõa Quyền',
    formSubtitleEn: 'Full-Body Kairagi Haki & Demon Brick Fist',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#0284c7',
  },
  {
    id: 'formcard_robin_bloom_awakened',
    baseFighterId: 'robin_bloom',
    formId: 'robin_bloom_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Nico Robin · Hóa Thân Ác Quỷ Demonio Fleur',
    displayNameEn: 'Nico Robin · Demonio Fleur Incarnate',
    formSubtitleVi: 'Cánh Dơi Khổng Lồ Hắc Ám · Grand Jacuzzi Clutch',
    formSubtitleEn: 'Giant Demoness Bloom · Grand Jacuzzi Clutch',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#c084fc',
  },
  {
    id: 'formcard_brook_soul_awakened',
    baseFighterId: 'brook_soul',
    formId: 'brook_soul_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Brook · Linh Hồn Vương Băng Giá Âm Giới',
    displayNameEn: 'Brook · Soul King Underworld Blizzard',
    formSubtitleVi: 'Triệu Hồi Linh Hồn Khổng Lồ & Kiếm Băng Soul Solid',
    formSubtitleEn: 'Spectral Soul Projection & Soul Solid Freeze',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#67e8f9',
  },
  {
    id: 'formcard_franky_cyborg_awakened',
    baseFighterId: 'franky_cyborg',
    formId: 'franky_cyborg_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Franky · Đại Tướng Thiết Giáp Franky Shogun',
    displayNameEn: 'Franky · Iron Pirate General Shogun',
    formSubtitleVi: 'Giáp Hợp Kim Wapometal & Đại Pháo Radical Beam',
    formSubtitleEn: 'Wapometal Mecha Armor & Hyperion Radical Beam',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#06b6d4',
  },
  {
    id: 'formcard_nami_storm_awakened',
    baseFighterId: 'nami_storm',
    formId: 'nami_storm_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Nami · Thức Tỉnh Thần Mây Sét Zeus',
    displayNameEn: 'Nami · Storm Homie Zeus Awakening',
    formSubtitleVi: 'Gậy Thời Tiết Hợp Thể Zeus · Sét Truy Kích Tận Diệt',
    formSubtitleEn: 'Zeus Clima-Tact Fusion · Homing Raitei Cataclysm',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },
  {
    id: 'formcard_usopp_snipe_awakened',
    baseFighterId: 'usopp_snipe',
    formId: 'usopp_snipe_awakened',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Usopp · Thần Nhãn Haki Quan Sát Dressrosa',
    displayNameEn: 'Usopp · God Sniper Observation Awakening',
    formSubtitleVi: 'Nhìn Xuyên Vạn Dặm & Hắc Kabuto Impact Wolf',
    formSubtitleEn: 'Aura-Seeing Sniper Sight & Impact Wolf Nova',
    tier: 'B',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#84cc16',
  },

  // ==================== 10 NEW ICONIC HERO AWAKENING FORM CARDS ====================
  {
    id: 'formcard_zoro_pre_ts_bandana',
    baseFighterId: 'zoro_pre_ts',
    formId: 'zoro_pre_ts_bandana',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Zoro (Pre-TS) · Khăn Đen Shishi Sonson',
    displayNameEn: 'Zoro (Pre-TS) · Black Bandana Shishi Sonson',
    formSubtitleVi: 'Hơi Thở Vạn Vật Chém Thép · Sư Tử Ca & Phi Long Hỏa Diễm',
    formSubtitleEn: 'Breath of All Things · Lion’s Song & Flying Dragon Blaze',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#4ade80',
  },
  {
    id: 'formcard_zoro_pre_ts_asura',
    baseFighterId: 'zoro_pre_ts',
    formId: 'zoro_pre_ts_asura',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Zoro (Pre-TS) · Cửu Kiếm Quỷ Thần Asura',
    displayNameEn: 'Zoro (Pre-TS) · Enies Lobby Demon Asura',
    formSubtitleVi: 'Quỷ Khí Enies Lobby 3 Đầu 6 Tay · Asura Ichibugin Chém Tan Lục Thức',
    formSubtitleEn: 'Enies Lobby 9-Sword Demon Spirit · Asura Ichibugin',
    tier: 'S',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#22c55e',
  },
  {
    id: 'formcard_sanji_pre_ts_diable',
    baseFighterId: 'sanji_pre_ts',
    formId: 'sanji_pre_ts_diable',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Sanji (Pre-TS) · Diable Jambe Flambage Shot',
    displayNameEn: 'Sanji (Pre-TS) · Diable Jambe Flambage Shot',
    formSubtitleVi: 'Xoay Tròn Nung Đỏ Chân Phải · Đá Nổ Lồng Ngực Thiết Khối',
    formSubtitleEn: 'Friction-Spun Blazing Leg · Enies Lobby Flambage Shot',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f97316',
  },
  {
    id: 'formcard_chopper_horn_guard',
    baseFighterId: 'chopper_monster',
    formId: 'chopper_horn_guard',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Chopper · Horn & Guard Point Rumble Ball',
    displayNameEn: 'Chopper · Horn & Guard Point Rumble Ball',
    formSubtitleVi: 'Cặp Sừng Tuần Lộc Đại Chiến & Cầu Lông Phòng Thủ Bật Nảy',
    formSubtitleEn: 'Colossal Stag Antlers & Impenetrable Fur Barrier',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f472b6',
  },
  {
    id: 'formcard_chopper_monster_point',
    baseFighterId: 'chopper_monster',
    formId: 'chopper_monster_point',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Chopper · Monster Point Bạo Chúa Khổng Lồ',
    displayNameEn: 'Chopper · Colossal Monster Point Rampage',
    formSubtitleVi: '3 Viên Rumble Ball Hóa Khổng Lồ · Kokutei Palme Chấn Động',
    formSubtitleEn: 'Awakened Giant Behemoth · Cloven Palm Earthshatter',
    tier: 'SS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#fb7185',
  },
  {
    id: 'formcard_enel_god_raigo',
    baseFighterId: 'enel_god',
    formId: 'enel_god_raigo',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Enel · Kiten Lôi Thú & Đảo Mây Raigo',
    displayNameEn: 'Enel · Kiten & Raigo Thundercloud',
    formSubtitleVi: '60 Triệu Volt Lôi Long Julungul & Cầu Mây Đen Xóa Sổ Skypiea',
    formSubtitleEn: '60M Volt Thunder Dragon & Island-Erasing Raigo Sphere',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },
  {
    id: 'formcard_enel_god_amaru',
    baseFighterId: 'enel_god',
    formId: 'enel_god_amaru',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Enel · 200 Triệu Volt Amaru Lôi Đế',
    displayNameEn: 'Enel · 200 Million Volt Amaru',
    formSubtitleVi: 'Hóa Thân Lôi Thần Khổng Lồ Thuần Điện Năng · Vạn Lôi Phán Quyết',
    formSubtitleEn: 'Colossal Pure-Lightning Raijin Avatar · Apocalypse El Thor',
    tier: 'SSS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#60a5fa',
  },
  {
    id: 'formcard_magellan_venom_demon',
    baseFighterId: 'magellan_venom',
    formId: 'magellan_venom_demon',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Magellan · Venom Demon Ác Quỷ Độc Tố Địa Ngục',
    displayNameEn: 'Magellan · Kinjite Venom Demon: Hell’s Judgment',
    formSubtitleVi: 'Kịch Độc Đỏ Thẫm Kinjite Ăn Mòn Cả Đá Ngục Impel Down',
    formSubtitleEn: 'Forbidden Crimson Poison Giant · Jigoku no Shinpan',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#e11d48',
  },
  {
    id: 'formcard_ace_flame_hidaruma',
    baseFighterId: 'ace_flame',
    formId: 'ace_flame_hidaruma',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Ace · Hotarubi Hỏa Đạt Ma Hidaruma',
    displayNameEn: 'Ace · Firefly Light: Fiery Doll Hidaruma',
    formSubtitleVi: 'Đom Đóm Lửa Vây Hãm Phát Nổ Liên Hoàn & Song Thương Shiranui',
    formSubtitleEn: 'Homing Firefly Inferno & Saint Elmo’s Twin Spears',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fb923c',
  },
  {
    id: 'formcard_ace_flame_entei',
    baseFighterId: 'ace_flame',
    formId: 'ace_flame_entei',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Ace · Đại Viêm Đế Entei Mặt Trời Lửa',
    displayNameEn: 'Ace · Great Flame Commandment: Flame Emperor Entei',
    formSubtitleVi: 'Ngưng Tụ Thái Dương Hỏa Cầu Khổng Lồ Đốt Cháy Cả Hòn Đảo Banaro',
    formSubtitleEn: 'Miniature Sun Fireball · Island-Searing Entei Cataclysm',
    tier: 'SSS',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#ef4444',
  },
  {
    id: 'formcard_katakuri_mochi_donuts',
    baseFighterId: 'katakuri_mochi',
    formId: 'katakuri_mochi_donuts',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Katakuri · Thức Tỉnh Muso Donuts Vô Song',
    displayNameEn: 'Katakuri · Awakened Peerless Muso Donuts',
    formSubtitleVi: 'Đồng Hóa Đấu Trường Thành Mochi & Cổng Nắm Đấm Haki Khổng Lồ',
    formSubtitleEn: 'Mirror-World Awakening & Floating Chikara Mochi Portals',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f43f5e',
  },
  {
    id: 'formcard_katakuri_mochi_zangiri',
    baseFighterId: 'katakuri_mochi',
    formId: 'katakuri_mochi_zangiri',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Katakuri · Zangiri Mochi Bá Vương',
    displayNameEn: 'Katakuri · Conqueror Zangiri Diced Mochi',
    formSubtitleVi: 'Bánh Xe Gai Mochi Bọc Haki Bá Vương Đỏ-Đen Nghiền Nát Tất Cả',
    formSubtitleEn: 'Spiked Conqueror Mochi Wheel · Unbeaten Zangiri Slam',
    tier: 'SSS+',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#e11d48',
  },
  {
    id: 'formcard_fujitora_gravity_meteor',
    baseFighterId: 'fujitora_gravity',
    formId: 'fujitora_gravity_meteor',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Fujitora · Mưa Vẫn Thạch Địa Ngục Trọng Trường',
    displayNameEn: 'Fujitora · Orbital Meteor Rain & Hell Gravity',
    formSubtitleVi: 'Kéo Hàng Loạt Vẫn Thạch Cháy Rực Giáng Xuống & Đè Nén Vạn Cân',
    formSubtitleEn: 'Blazing Meteor Bombardment & 100G Crushing Field',
    tier: 'SSS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#a855f7',
  },
  {
    id: 'formcard_fujitora_gravity_cosmic',
    baseFighterId: 'fujitora_gravity',
    formId: 'fujitora_gravity_cosmic',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Fujitora · Thiên Thạch Vũ Trụ Tengai Shinsei',
    displayNameEn: 'Fujitora · Cosmic Asteroid Tengai Shinsei',
    formSubtitleVi: 'Nhấc Bổng Toàn Bộ Đá Vụn Đảo Dressrosa & Giáng Thiên Thạch Hủy Diệt',
    formSubtitleEn: 'Island-Wide Rubble Levitation & Cosmic Tengai Shinsei',
    tier: 'SSS+',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#c084fc',
  },
  {
    id: 'formcard_sengoku_buddha_daibutsu',
    baseFighterId: 'sengoku_buddha',
    formId: 'sengoku_buddha_daibutsu',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Sengoku · Đại Phật Hoàng Kim Daibutsu',
    displayNameEn: 'Sengoku · Mythical Golden Buddha Daibutsu',
    formSubtitleVi: 'Kim Thân Khổng Lồ Haki Bá Vương & Như Lai Thần Chưởng Xung Kích',
    formSubtitleEn: 'Colossal Golden Buddha Avatar & Sovereign Shockwave Palm',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#fbbf24',
  },
  {
    id: 'formcard_blackbeard_dual_emperor',
    baseFighterId: 'blackbeard_dark',
    formId: 'blackbeard_dual_emperor',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Râu Đen · Song Quả Bóng Tối & Chấn Động Hủy Diệt',
    displayNameEn: 'Blackbeard · Dual Yami & Gura Apocalypse Emperor',
    formSubtitleVi: 'Tay Trái Hố Đen Hút Vạn Vật · Tay Phải Chấn Động Đập Vỡ Thế Giới',
    formSubtitleEn: 'Left Hand Black Hole · Right Hand World-Shattering Quake',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#9333ea',
  },

  // ==================== SMOKER, RAYLEIGH & PRE-TS STRAW HATS AWAKENING CARDS ====================
  {
    id: 'formcard_smoker_white_logia',
    baseFighterId: 'smoker_white',
    formId: 'smoker_white_logia',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Smoker · Bạch Yên Logia & Thập Thủ Haki G-5',
    displayNameEn: 'Smoker · White Hunter Logia & Haki Jutte',
    formSubtitleVi: 'Hóa Khói Trắng Toàn Thân · White Out & Hải Lâu Thạch Khóa Cứng',
    formSubtitleEn: 'Full Moku Moku Smoke Body · White Launcher & Seastone Lock',
    tier: 'SS',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#cbd5e1',
  },
  {
    id: 'formcard_rayleigh_dark_conqueror',
    baseFighterId: 'rayleigh_dark',
    formId: 'rayleigh_dark_conqueror',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Silvers Rayleigh · Vua Bóng Tối Bá Vương Toàn Thịnh',
    displayNameEn: 'Silvers Rayleigh · Dark King Conqueror Awakening',
    formSubtitleVi: 'Lưu Anh Phá Hủy Nội Tại & Bão Sét Haki Bá Vương Cánh Tay Phải Roger',
    formSubtitleEn: 'Internal Destruction Ryuo & Dark King Conqueror Nova',
    tier: 'SSS+',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#ef4444',
  },
  {
    id: 'formcard_nami_pre_ts_thunderbolt',
    baseFighterId: 'nami_pre_ts',
    formId: 'nami_pre_ts_thunderbolt',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Nami (Pre-TS) · Perfect Clima-Tact Thunderbolt',
    displayNameEn: 'Nami (Pre-TS) · Perfect Clima-Tact Thunderbolt',
    formSubtitleVi: 'Ảo Ảnh Fata Morgana & Đòn Phóng Lôi Thunder Lance Enies Lobby',
    formSubtitleEn: 'Mirage Fata Morgana & Dark Cloud Thunder Lance Tempo',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#38bdf8',
  },
  {
    id: 'formcard_usopp_sogeking_mask',
    baseFighterId: 'usopp_sogeking',
    formId: 'usopp_sogeking_mask',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Sogeking (Pre-TS) · Vua Bắn Tỉa Đảo Xạ Thủ',
    displayNameEn: 'Sogeking (Pre-TS) · Masked King of Snipers',
    formSubtitleVi: 'Đeo Mặt Nạ Sogeking & Ná Kabuto Bắn Cháy Cờ Chính Phủ Thế Giới',
    formSubtitleEn: 'Heroic Sniper Mask & Kabuto Firebird Star Piercer',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#eab308',
  },
  {
    id: 'formcard_chopper_pre_ts_arm',
    baseFighterId: 'chopper_pre_ts',
    formId: 'chopper_pre_ts_arm',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Chopper (Pre-TS) · Rumble Ball Arm Point Kokutei',
    displayNameEn: 'Chopper (Pre-TS) · Rumble Ball Arm Point',
    formSubtitleVi: 'Scope Nhìn Thấu Điểm Yếu & Mưa Móng Guốc Hoa Anh Đào Roseo Metel',
    formSubtitleEn: 'Brain Point Scope & Kokutei Roseo Metel Cherry Blossom',
    tier: 'A',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#f472b6',
  },
  {
    id: 'formcard_chopper_pre_ts_monster',
    baseFighterId: 'chopper_pre_ts',
    formId: 'chopper_pre_ts_monster',
    formTierIndex: 2,
    requiredUnlockedAwakenTier: 3,
    displayNameVi: 'Chopper (Pre-TS) · Berserk Monster Point Enies Lobby',
    displayNameEn: 'Chopper (Pre-TS) · Enies Lobby Berserk Monster Point',
    formSubtitleVi: 'Cắn Viên Rumble Ball Thứ 3 Hóa Quái Thú Mất Kiểm Soát Đập Sập Tháp Tư Pháp',
    formSubtitleEn: '3rd Rumble Ball Rampage · Tower-Crushing Berserk Behemoth',
    tier: 'S',
    upgradeGoldCost: costGold(3),
    upgradeDiamondCost: costDiamonds(3),
    accentColor: '#fb7185',
  },
  {
    id: 'formcard_robin_pre_ts_cien_fleur',
    baseFighterId: 'robin_pre_ts',
    formId: 'robin_pre_ts_cien_fleur',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Robin (Pre-TS) · Cien Fleur Đôi Cánh Enies Lobby',
    displayNameEn: 'Robin (Pre-TS) · Enies Lobby Cien Fleur Wing',
    formSubtitleVi: '"Tôi Muốn Sống!" · Trăm Hoa Cánh Phượng & Đại Khóa Delphinium Clutch',
    formSubtitleEn: 'Hundred-Petal Wing Flight & Delphinium Spine Clutch',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#a855f7',
  },
  {
    id: 'formcard_franky_pre_ts_centaur',
    baseFighterId: 'franky_pre_ts',
    formId: 'franky_pre_ts_centaur',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Franky (Pre-TS) · Franky Centaur & Max Cola BF-36',
    displayNameEn: 'Franky (Pre-TS) · Franky Centaur & Max Cola BF-36',
    formSubtitleVi: 'Biến Hình Nhân Mã Bốn Chân Khóa Địch & Pháo Khí Nén Coup de Vent Cực Đại',
    formSubtitleEn: 'Four-Legged Centaur Lock & Maximum Cola Coup de Vent',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#22d3ee',
  },
  {
    id: 'formcard_brook_pre_ts_hanauta',
    baseFighterId: 'brook_pre_ts',
    formId: 'brook_pre_ts_hanauta',
    formTierIndex: 1,
    requiredUnlockedAwakenTier: 2,
    displayNameVi: 'Brook (Pre-TS) · Kiếm Nhạc Hanauta Yahazu Giri',
    displayNameEn: 'Brook (Pre-TS) · Humming Swordsman Yahazu Giri',
    formSubtitleVi: 'Khúc Ru Ngủ Thriller Bark & Nhát Chém Ba Bước Chân Mới Đổ Gục',
    formSubtitleEn: 'Lullaby Parry & Three-Verse Humming Arrow-Notch Slash',
    tier: 'S',
    upgradeGoldCost: costGold(2),
    upgradeDiamondCost: costDiamonds(2),
    accentColor: '#a78bfa',
  },
] as const
).map((card) => {
  const perFighterCost = getAwakenTierUnlockCost(
    card.baseFighterId,
    card.requiredUnlockedAwakenTier
  );
  if (!perFighterCost) return card;
  return {
    ...card,
    upgradeGoldCost: perFighterCost.gold,
    upgradeDiamondCost: perFighterCost.diamonds,
  };
});

export const TRANSFORMATION_CARDS: readonly RosterFormCardEntry[] = ROSTER_FORM_CARDS_CATALOG;

/**
 * Dedicated Roster Form Cards curated specifically for the Main Fighter Roster (`Kho Tướng`):
 * Includes ONLY Luffy's 3 signature Post-TS Gear awakenings (`Gear 5 Nika` at `SSS+`,
 * `Gear 4 Boundman` at `SS`, and `Gear 4 Snakeman` at `SS`) alongside the 42 Base Heroes (= 45 clean cards),
 * while keeping `ROSTER_FORM_CARDS_CATALOG` intact for `CharacterMasteryZoneModal`.
 */
export const LUFFY_ROSTER_FORM_CARDS: readonly RosterFormCardEntry[] =
  ROSTER_FORM_CARDS_CATALOG.filter(
    (card) =>
      card.id === 'formcard_luffy_gear5' ||
      card.id === 'formcard_luffy_gear4_boundman' ||
      card.id === 'formcard_luffy_gear4_snakeman'
  );

export function getRosterFormCardsForFighter(fighterId: FighterId): RosterFormCardEntry[] {
  return ROSTER_FORM_CARDS_CATALOG.filter((card) => card.baseFighterId === fighterId);
}

export function getRosterFormCardsByTier(tier: ExcitementTier): RosterFormCardEntry[] {
  return ROSTER_FORM_CARDS_CATALOG.filter((card) => card.tier === tier);
}

export function getRosterFormCardById(id: string): RosterFormCardEntry | null {
  return ROSTER_FORM_CARDS_CATALOG.find((card) => card.id === id || card.formId === id) ?? null;
}

export function isRosterFormCardUnlocked(
  card: RosterFormCardEntry,
  isBaseOwned: boolean,
  unlockedMaxAwakenTier: number
): boolean {
  if (!isBaseOwned) return false;
  return unlockedMaxAwakenTier >= card.requiredUnlockedAwakenTier;
}

// ============================================================================
// B. 100M BOUNTY CHARACTER MASTERY SYSTEM (DEVIL FRUIT vs HAKI — CANON 42/42)
// ============================================================================

export const MASTERY_UNLOCK_BOUNTY = 100_000_000;
export const MASTERY_MAX_LEVEL = 10;

export type MasteryTrack = 'DEVIL_FRUIT' | 'HAKI';

export interface CharacterMasterySpec {
  fighterId: FighterId;
  masteryTrack: MasteryTrack;
  trackBadgeVi: string;
  trackBadgeEn: string;
  masteryTitleVi: string;
  masteryTitleEn: string;
  loreSummaryVi: string;
  loreSummaryEn: string;
  accentColor: string;
  perLevelScaling: {
    attackPct: number;
    skillDamagePct: number;
    critDamagePct: number;
    defensePct: number;
    cooldownHastePct: number;
    rageGainPct: number;
  };
}

export interface MasteryUpgradeCost {
  level: number;
  gold: number;
  diamonds: number;
  labelVi: string;
  labelEn: string;
}

export interface CharacterMasteryBonuses {
  level: number;
  attackPct: number;
  skillDamagePct: number;
  critDamagePct: number;
  defensePct: number;
  cooldownHastePct: number;
  rageGainPct: number;
  stageNameVi: string;
  stageNameEn: string;
}

const DF_SCALING_OFFENSE = {
  attackPct: 1.7,
  skillDamagePct: 2.4,
  critDamagePct: 2.2,
  defensePct: 0.9,
  cooldownHastePct: 1.1,
  rageGainPct: 1.9,
} as const;

const DF_SCALING_JUGGERNAUT = {
  attackPct: 1.8,
  skillDamagePct: 2.3,
  critDamagePct: 2.1,
  defensePct: 1.2,
  cooldownHastePct: 0.9,
  rageGainPct: 1.8,
} as const;

const DF_SCALING_TACTICAL = {
  attackPct: 1.6,
  skillDamagePct: 2.5,
  critDamagePct: 2.2,
  defensePct: 0.9,
  cooldownHastePct: 1.3,
  rageGainPct: 2.0,
} as const;

const HAKI_SCALING_CONQUEROR = {
  attackPct: 2.0,
  skillDamagePct: 2.1,
  critDamagePct: 2.8,
  defensePct: 1.0,
  cooldownHastePct: 0.9,
  rageGainPct: 1.8,
} as const;

const HAKI_SCALING_VANGUARD = {
  attackPct: 1.8,
  skillDamagePct: 2.0,
  critDamagePct: 2.4,
  defensePct: 1.2,
  cooldownHastePct: 1.0,
  rageGainPct: 1.7,
} as const;

export const CHARACTER_MASTERY_CATALOG: Record<FighterId, CharacterMasterySpec> = {
  // ==================== 27 DEVIL FRUIT MASTERY FIGHTERS ====================
  luffy: {
    fighterId: 'luffy',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Gomu Gomu no Mi · Cao Su Đàn Hồi Enies Lobby',
    masteryTitleEn: 'Gomu Gomu no Mi · Enies Lobby Elastic Overdrive',
    loreSummaryVi: 'Đẩy giới hạn cơ thể cao su kích phát Huyết Tốc Gear 2 và Cốt Khí Khổng Lồ Gear 3.',
    loreSummaryEn: 'Pushes rubber elasticity to ignite Enies Lobby Gear 2 speed and Gear 3 Bone Balloon power.',
    accentColor: FIGHTER_CATALOG.luffy.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  luffy_post_ts: {
    fighterId: 'luffy_post_ts',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Trái Thần Thoại Hito Hito no Mi, Model: Nika',
    masteryTitleEn: 'Mythical Zoan Hito Hito no Mi, Model: Nika',
    loreSummaryVi: 'Cộng hưởng Nhịp Trống Giải Phóng cường hóa trọn bộ Gear 2 Red Hawk, Gear 3 Elephant Gun, Boundman, Snakeman và Thần Mặt Trời Gear 5 Nika.',
    loreSummaryEn: 'Drums of Liberation resonance amplifying Gear 2 Red Hawk, Gear 3 Elephant Gun, Boundman, Snakeman, and Mythical Sun God Nika.',
    accentColor: FIGHTER_CATALOG.luffy_post_ts.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  chopper_monster: {
    fighterId: 'chopper_monster',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Hito Hito no Mi · Rumble Ball Monster Point',
    masteryTitleEn: 'Hito Hito no Mi · Rumble Ball Monster Point',
    loreSummaryVi: 'Tinh chế bước sóng Rumble Ball mở khóa Kung-Fu, Horn/Guard và kiểm soát hoàn toàn Bạo Chúa Monster Point.',
    loreSummaryEn: 'Refines Rumble Ball wavelengths across Kung-Fu, Horn/Guard, and Colossal Monster Point.',
    accentColor: FIGHTER_CATALOG.chopper_monster.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  enel_god: {
    fighterId: 'enel_god',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Goro Goro no Mi · Lôi Thần 200 Triệu Volt',
    masteryTitleEn: 'Goro Goro no Mi · 200 Million Volt Lightning Logia',
    loreSummaryVi: 'Khuếch đại điện áp El Thor, cầu lôi mây Raigo và hóa thân Lôi Đế 200 Triệu Volt Amaru bất khả xâm phạm.',
    loreSummaryEn: 'Amplifies El Thor voltage, Raigo storm clouds, and 200M Volt Amaru Raijin ascension.',
    accentColor: FIGHTER_CATALOG.enel_god.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  magellan_venom: {
    fighterId: 'magellan_venom',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Doku Doku no Mi · Kịch Độc Địa Ngục Kinjite',
    masteryTitleEn: 'Doku Doku no Mi · Forbidden Kinjite Venom',
    loreSummaryVi: 'Cô đặc bách độc Tam Đầu Long Hydra thành Ác Quỷ Độc Tố Đỏ Venom Demon ăn mòn mọi lớp giáp.',
    loreSummaryEn: 'Concentrates Hydra neurotoxins into corrosive crimson Venom Demon: Hell’s Judgment.',
    accentColor: FIGHTER_CATALOG.magellan_venom.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  ace_flame: {
    fighterId: 'ace_flame',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Mera Mera no Mi · Hỏa Quyền Đại Viêm Đế',
    masteryTitleEn: 'Mera Mera no Mi · Flame Emperor Entei',
    loreSummaryVi: 'Bùng cháy ngọn lửa kiêu hãnh Đội Trưởng Đội 2 từ Hiken, Hỏa Đạt Ma tới Mặt Trời Lửa Entei.',
    loreSummaryEn: 'Ignites 2nd Division solar flames from Hiken and Hidaruma to Great Flame Emperor Entei.',
    accentColor: FIGHTER_CATALOG.ace_flame.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  katakuri_mochi: {
    fighterId: 'katakuri_mochi',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Mochi Mochi no Mi · Paramecia Đặc Biệt Thức Tỉnh',
    masteryTitleEn: 'Mochi Mochi no Mi · Awakened Special Paramecia',
    loreSummaryVi: 'Đồng hóa chiến trường thành Muso Donuts kết hợp Thấu Thị Tương Lai và Zangiri Mochi Bá Vương.',
    loreSummaryEn: 'Transmutes the arena into Peerless Donuts paired with Future Sight and Zangiri Mochi.',
    accentColor: FIGHTER_CATALOG.katakuri_mochi.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  fujitora_gravity: {
    fighterId: 'fujitora_gravity',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Zushi Zushi no Mi · Trọng Lực Vẫn Thạch Vũ Trụ',
    masteryTitleEn: 'Zushi Zushi no Mi · Cosmic Gravity & Meteorites',
    loreSummaryVi: 'Điều khiển trường hấp dẫn vạn cân trên lưỡi đao và triệu hồi đại thiên thạch Tengai Shinsei từ vũ trụ.',
    loreSummaryEn: 'Commands crushing gravitational blades and pulls Tengai Shinsei asteroids from orbit.',
    accentColor: FIGHTER_CATALOG.fujitora_gravity.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  sengoku_buddha: {
    fighterId: 'sengoku_buddha',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Trái Thần Thoại Hito Hito no Mi, Model: Daibutsu',
    masteryTitleEn: 'Mythical Zoan Hito Hito no Mi, Model: Daibutsu',
    loreSummaryVi: 'Hóa kim thân Đại Phật Hoàng Kim khổng lồ phóng chưởng sóng xung kích trấn áp cả Tổng Bộ Marineford.',
    loreSummaryEn: 'Ascends into the colossal Golden Buddha unleashing sovereign palm shockwaves.',
    accentColor: FIGHTER_CATALOG.sengoku_buddha.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  blackbeard_dark: {
    fighterId: 'blackbeard_dark',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG SONG QUẢ ÁC QUỶ',
    trackBadgeEn: 'DUAL DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Yami Yami no Mi & Gura Gura no Mi · Song Quả Độc Tôn',
    masteryTitleEn: 'Yami Yami no Mi & Gura Gura no Mi · Dual Fruit Sovereign',
    loreSummaryVi: 'Dung hợp Hố Đen Kurouzu phế bỏ mọi năng lực với quả cầu Chấn Động Gura Gura hủy diệt thế giới.',
    loreSummaryEn: 'Wields Black Hole gravity in one hand and world-shattering Gura Gura tremors in the other.',
    accentColor: FIGHTER_CATALOG.blackbeard_dark.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  kaido: {
    fighterId: 'kaido',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Trái Thần Thoại Uo Uo no Mi, Model: Thanh Long',
    masteryTitleEn: 'Mythical Zoan Uo Uo no Mi, Model: Seiryu',
    loreSummaryVi: 'Tôi luyện Vảy Rồng Bất Hoại, Hơi Thở Bolo Breath và Hỏa Long Đại Cự hủy diệt.',
    loreSummaryEn: 'Tempers Dragon Scales, Bolo Breath firepower, and Flame Dragon Torch devastation.',
    accentColor: FIGHTER_CATALOG.kaido.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  lucci_cp0: {
    fighterId: 'lucci_cp0',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Neko Neko no Mi · Báo Đốm Thức Tỉnh & Lục Thức',
    masteryTitleEn: 'Neko Neko no Mi · Awakened Leopard & Rokushiki',
    loreSummaryVi: 'Đỉnh cao sát thủ CP0 kết hợp Lục Thức Soru/Shigan/Rokuogan với dạng Thức Tỉnh Báo Hắc Hỏa tại đảo Egghead.',
    loreSummaryEn: 'Peak CP0 assassin combining master Rokushiki with Egghead Black-Flame Awakened Leopard.',
    accentColor: FIGHTER_CATALOG.lucci_cp0.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  loki_elbaf: {
    fighterId: 'loki_elbaf',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Trái Thần Thoại Elbaf: Hắc Long Nidhogg',
    masteryTitleEn: 'Elbaf Mythical Zoan: Black Dragon Nidhoggr',
    loreSummaryVi: 'Khơi dậy huyết thống Hắc Long cổ đại Elbaf và sấm sét hủy diệt Ragnarok.',
    loreSummaryEn: 'Awakens forbidden Elbaf Black Dragon bloodline and Ragnarok thunderbolts.',
    accentColor: FIGHTER_CATALOG.loki_elbaf.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  whitebeard_quake: {
    fighterId: 'whitebeard_quake',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Gura Gura no Mi · Chấn Động',
    masteryTitleEn: 'Gura Gura no Mi · Tremor Quake',
    loreSummaryVi: 'Khuếch đại biên độ nứt vỡ không gian và dư chấn đại dương trên mỗi nhát đại đao.',
    loreSummaryEn: 'Amplifies air-cracking quake shockwaves and island-tilting seaquake force.',
    accentColor: FIGHTER_CATALOG.whitebeard_quake.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  bigmom_soul: {
    fighterId: 'bigmom_soul',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Soru Soru no Mi · Linh Hồn',
    masteryTitleEn: 'Soru Soru no Mi · Sovereign Soul',
    loreSummaryVi: 'Cường hóa sinh mệnh Homies Napoleon, Prometheus & Hera cùng lớp da sắt bẩm sinh.',
    loreSummaryEn: 'Empowers Emperor Homies Napoleon, Prometheus & Hera with iron-balloon resilience.',
    accentColor: FIGHTER_CATALOG.bigmom_soul.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  law_surgeon: {
    fighterId: 'law_surgeon',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Ope Ope no Mi · K-ROOM',
    masteryTitleEn: 'Ope Ope no Mi · Awakened K-ROOM',
    loreSummaryVi: 'Mở rộng biên giới phẫu thuật ROOM và sát thương xung kích xuyên nội tạng K-ROOM.',
    loreSummaryEn: 'Expands surgical ROOM mastery and internal-rupture K-ROOM shockwaves.',
    accentColor: FIGHTER_CATALOG.law_surgeon.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  marco_phoenix: {
    fighterId: 'marco_phoenix',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Tori Tori no Mi, Model: Phượng Hoàng',
    masteryTitleEn: 'Tori Tori no Mi, Model: Immortal Phoenix',
    loreSummaryVi: 'Bùng cháy ngọn lửa xanh bất tử giúp giảm hồi chiêu và tăng lực cước không chiến.',
    loreSummaryEn: 'Stokes immortal azure flames for faster skill cycling and diving talon burst.',
    accentColor: FIGHTER_CATALOG.marco_phoenix.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  doflamingo_string: {
    fighterId: 'doflamingo_string',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Ito Ito no Mi · Tơ Thức Tỉnh',
    masteryTitleEn: 'Ito Ito no Mi · Awakened God Thread',
    loreSummaryVi: 'Đồng hóa vạn vật thành tơ sắc bén phủ Haki, tăng chí mạng và sát thương kỹ năng.',
    loreSummaryEn: 'Transmutes the arena into Haki-coated razor threads with lethal crit burst.',
    accentColor: FIGHTER_CATALOG.doflamingo_string.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  kizaru_light: {
    fighterId: 'kizaru_light',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Pika Pika no Mi · Quang Tốc',
    masteryTitleEn: 'Pika Pika no Mi · Glint Light-Speed',
    loreSummaryVi: 'Tối ưu hóa tốc độ photon, rút ngắn hồi chiêu và tăng uy lực chùm tia laser.',
    loreSummaryEn: 'Refines photon acceleration, skill haste, and explosive laser barrage power.',
    accentColor: FIGHTER_CATALOG.kizaru_light.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  akainu_magma: {
    fighterId: 'akainu_magma',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Magu Magu no Mi · Dung Nham',
    masteryTitleEn: 'Magu Magu no Mi · Absolute Magma',
    loreSummaryVi: 'Đẩy nhiệt độ dung nham lên cực hạn, gia tăng sức công phá tuyệt đối mỗi cú đấm.',
    loreSummaryEn: 'Pushes volcanic magma heat to the apex for unmatched offensive destruction.',
    accentColor: FIGHTER_CATALOG.akainu_magma.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },
  aokiji_frost: {
    fighterId: 'aokiji_frost',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Hie Hie no Mi · Băng Hà',
    masteryTitleEn: 'Hie Hie no Mi · Glacial Ice Age',
    loreSummaryVi: 'Hạ nhiệt độ xuống Độ Không Tuyệt Đối, vừa kiên cố phòng ngự vừa bùng nổ sát thương băng.',
    loreSummaryEn: 'Drops the battlefield to absolute zero with glacial armor and shattering frost.',
    accentColor: FIGHTER_CATALOG.aokiji_frost.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  boa_empress: {
    fighterId: 'boa_empress',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Mero Mero no Mi · Hóa Đá',
    masteryTitleEn: 'Mero Mero no Mi · Sovereign Petrify',
    loreSummaryVi: 'Gia tăng ma lực hóa đá và cước pháp Kuja khiến mục tiêu vỡ vụn ngay khi trúng đòn.',
    loreSummaryEn: 'Heightens petrifying Mero Mero charm and stone-shattering Perfume Femur kicks.',
    accentColor: FIGHTER_CATALOG.boa_empress.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  robin_bloom: {
    fighterId: 'robin_bloom',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Hana Hana no Mi · Demonio Fleur',
    masteryTitleEn: 'Hana Hana no Mi · Demonio Fleur',
    loreSummaryVi: 'Nở rộ hàng ngàn cánh tay khổng lồ khóa chặt địch và kích hoạt hóa thân Ác Quỷ.',
    loreSummaryEn: 'Blooms giant limbs across the arena with Demonio Fleur dark-wing power.',
    accentColor: FIGHTER_CATALOG.robin_bloom.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  brook_soul: {
    fighterId: 'brook_soul',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Yomi Yomi no Mi · Hàn Khí Âm Giới',
    masteryTitleEn: 'Yomi Yomi no Mi · Underworld Chill',
    loreSummaryVi: 'Dẫn truyền hàn khí cõi âm vào từng đường kiếm tốc độ cao của Linh Hồn Vương.',
    loreSummaryEn: 'Channels freezing underworld soul energy into lightning-fast cane-sword slashes.',
    accentColor: FIGHTER_CATALOG.brook_soul.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  smoker_white: {
    fighterId: 'smoker_white',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Moku Moku no Mi · Bạch Yên & Thập Thủ Đá Biển',
    masteryTitleEn: 'Moku Moku no Mi · White Smoke Logia & Seastone Jutte',
    loreSummaryVi: 'Cô đặc khói trắng Logia truy kích tốc độ cao và ghim chặt đối thủ bằng mũi Thập Thủ Hải Lâu Thạch.',
    loreSummaryEn: 'Condenses high-density Moku Moku smoke tendrils paired with Sea-Prism Jutte lockdowns.',
    accentColor: FIGHTER_CATALOG.smoker_white.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  chopper_pre_ts: {
    fighterId: 'chopper_pre_ts',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Hito Hito no Mi · Rumble Ball 7 Biến Hình Enies Lobby',
    masteryTitleEn: 'Hito Hito no Mi · Enies Lobby 7-Point Rumble Ball',
    loreSummaryVi: 'Biến đổi linh hoạt 7 dạng Rumble Ball từ Scope dò điểm yếu, Kokutei Roseo tới Quái Thú Monster Point.',
    loreSummaryEn: 'Cycles seven Rumble Ball wavelengths from Scope analysis and Arm Point to Berserk Monster Point.',
    accentColor: FIGHTER_CATALOG.chopper_pre_ts.accentColor,
    perLevelScaling: DF_SCALING_JUGGERNAUT,
  },
  robin_pre_ts: {
    fighterId: 'robin_pre_ts',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Hana Hana no Mi · Cien Fleur',
    masteryTitleEn: 'Hana Hana no Mi · Enies Lobby Cien Fleur',
    loreSummaryVi: 'Khai nở hàng trăm cánh tay khóa khớp Seis Fleur Clutch và tung đôi cánh Cien Fleur tự do.',
    loreSummaryEn: 'Blooms a hundred limbs across the battlefield for Cien Fleur wings and bone-snapping Clutches.',
    accentColor: FIGHTER_CATALOG.robin_pre_ts.accentColor,
    perLevelScaling: DF_SCALING_TACTICAL,
  },
  brook_pre_ts: {
    fighterId: 'brook_pre_ts',
    masteryTrack: 'DEVIL_FRUIT',
    trackBadgeVi: 'TINH THÔNG TRÁI ÁC QUỶ',
    trackBadgeEn: 'DEVIL FRUIT MASTERY',
    masteryTitleVi: 'Yomi Yomi no Mi · Kiếm Nhạc Hanauta',
    masteryTitleEn: 'Yomi Yomi no Mi · Humming Swordsmanship Hanauta',
    loreSummaryVi: 'Thân thể hài cốt hồi sinh nhẹ bẫng cho phép lướt kiếm Ba Bước Trảm Yahazu Giri nhanh như chớp.',
    loreSummaryEn: 'Revived skeleton agility enabling blinding Three-Verse Humming Yahazu Giri sword draws.',
    accentColor: FIGHTER_CATALOG.brook_pre_ts.accentColor,
    perLevelScaling: DF_SCALING_OFFENSE,
  },

  // ==================== 15 CANON NON-DEVIL-FRUIT HAKI & COMBAT MASTERY FIGHTERS ====================
  rayleigh_dark: {
    fighterId: 'rayleigh_dark',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG TAM SẮC HAKI',
    trackBadgeEn: 'DARK KING SUPREME HAKI',
    masteryTitleVi: 'Tam Sắc Haki Cực Đại · Haki Vũ Trang Phá Hủy Nội Tại & Bá Vương',
    masteryTitleEn: 'Apex Tri-Color Haki · Internal Destruction Ryuo & Conqueror',
    loreSummaryVi: 'Bậc thầy truyền dạy Haki cho Luffy — truyền Lưu Anh nổ tung từ bên trong và chém ngang tốc độ ánh sáng.',
    loreSummaryEn: 'Master of all three Haki types — unleashes Internal Destruction Ryuo and light-intercepting swordplay.',
    accentColor: FIGHTER_CATALOG.rayleigh_dark.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  nami_pre_ts: {
    fighterId: 'nami_pre_ts',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG KHÍ TƯỢNG & TRỰC GIÁC',
    trackBadgeEn: 'CLIMA-TACT & NAVIGATOR SENSE',
    masteryTitleVi: 'Khí Tượng Học Clima-Tact & Trực Giác Hoa Tiêu',
    masteryTitleEn: 'Clima-Tact Meteorology & Navigator Foresight',
    loreSummaryVi: 'Kết hợp trí tuệ khí tượng thiên bẩm và gậy Perfect Clima-Tact tạo ảo ảnh Mirage và sét Thunderbolt.',
    loreSummaryEn: 'Combines uncanny weather intuition with Perfect Clima-Tact mirages and thunderbolts.',
    accentColor: FIGHTER_CATALOG.nami_pre_ts.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  usopp_sogeking: {
    fighterId: 'usopp_sogeking',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG TÂM NHÃN XẠ THỦ',
    trackBadgeEn: 'SNIPER KING MARKSMANSHIP',
    masteryTitleVi: 'Tâm Nhãn Xạ Thủ Đảo Bắn Tỉa & Kabuto',
    masteryTitleEn: 'Sogeking Marksman Instinct & Kabuto Dials',
    loreSummaryVi: 'Chuẩn xác tuyệt đối từ đỉnh Tháp Tư Pháp Enies Lobby kết hợp Impact Dial và đạn Hỏa Điểu Tinh.',
    loreSummaryEn: 'Pinpoint Enies Lobby sniping powered by Skypiea Dials and the five-pronged Kabuto slingshot.',
    accentColor: FIGHTER_CATALOG.usopp_sogeking.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  franky_pre_ts: {
    fighterId: 'franky_pre_ts',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG CƠ KHÍ COLA',
    trackBadgeEn: 'BATTLE FRANKY BF-36 ARMAMENT',
    masteryTitleVi: 'Cơ Khí Vũ Khí Battle Franky BF-36 & Năng Lượng Cola',
    masteryTitleEn: 'Battle Franky BF-36 Heavy Cyborg & Cola Drive',
    loreSummaryVi: 'Cường hóa thân trước bọc thép bất hoại Water 7, nắm đấm xích Strong Right và đại pháo Coup de Vent.',
    loreSummaryEn: 'Reinforces front-heavy steel plating, Strong Right chains, and high-pressure Cola cannons.',
    accentColor: FIGHTER_CATALOG.franky_pre_ts.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  zoro_pre_ts: {
    fighterId: 'zoro_pre_ts',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG KIẾM TÂM & HAKI',
    trackBadgeEn: 'BREATH OF ALL THINGS & ASURA',
    masteryTitleVi: 'Hơi Thở Vạn Vật Chém Thép & Quỷ Khí Cửu Kiếm Asura',
    masteryTitleEn: 'Breath of All Things & Nine-Sword Asura Spirit',
    loreSummaryVi: 'Lĩnh ngộ cảnh giới chém đứt sắt thép Alabasta và giải phóng sát khí Cửu Kiếm Quỷ Thần Asura tại Enies Lobby.',
    loreSummaryEn: 'Masters steel-cutting Breath of All Things and Enies Lobby Nine-Sword Asura manifestation.',
    accentColor: FIGHTER_CATALOG.zoro_pre_ts.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  sanji_pre_ts: {
    fighterId: 'sanji_pre_ts',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG HẮC CƯỚC & HAKI',
    trackBadgeEn: 'DIABLE JAMBE & CHIVALRY HAKI',
    masteryTitleVi: 'Cước Pháp Hắc Cước Chân Diễm & Trực Giác Chiến Đấu',
    masteryTitleEn: 'Blazing Diable Jambe & Black-Leg Combat Instinct',
    loreSummaryVi: 'Tăng tốc xoay ma sát đốt cháy gót chân Diable Jambe xuyên thủng Thiết Khối Tekkai.',
    loreSummaryEn: 'Accelerates blazing Diable Jambe friction kicks to shatter Tekkai iron defense.',
    accentColor: FIGHTER_CATALOG.sanji_pre_ts.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  roger_king: {
    fighterId: 'roger_king',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG TAM SẮC HAKI',
    trackBadgeEn: 'SUPREME HAKI MASTERY',
    masteryTitleVi: 'Tam Sắc Haki Đỉnh Cao Vua Hải Tặc',
    masteryTitleEn: 'Supreme Tri-Color Pirate King Haki',
    loreSummaryVi: 'Không cần Trái Ác Quỷ — chỉ bằng Haki Bá Vương tối thượng khuất phục cả Đại Hải Trình!',
    loreSummaryEn: 'Conquered the entire Grand Line through transcendent Haki alone, zero Devil Fruit!',
    accentColor: FIGHTER_CATALOG.roger_king.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  shanks_crimson: {
    fighterId: 'shanks_crimson',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG TAM SẮC HAKI',
    trackBadgeEn: 'SUPREME HAKI MASTERY',
    masteryTitleVi: 'Haki Bá Vương Tuyệt Diệt Kiến Văn',
    masteryTitleEn: 'Observation-Killing Conqueror Haki',
    loreSummaryVi: 'Áp chế hoàn toàn Kiến Văn Sắc của kẻ thù và dồn sát khí đỏ thẫm vào thanh Gryphon.',
    loreSummaryEn: 'Extinguishes enemy Future Sight and infuses Gryphon with crimson Conqueror lightning.',
    accentColor: FIGHTER_CATALOG.shanks_crimson.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  garp_fist: {
    fighterId: 'garp_fist',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG TAM SẮC HAKI',
    trackBadgeEn: 'SUPREME HAKI MASTERY',
    masteryTitleVi: 'Thiết Quyền Haki Vũ Trang & Bá Vương',
    masteryTitleEn: 'Galaxy Iron Fist Armament & Conqueror Haki',
    loreSummaryVi: 'Đấm nát tám ngọn núi làm bao cát — đỉnh cao quyền thuật Haki thuần khiết Hải Quân.',
    loreSummaryEn: 'Shattered mountains as punching bags — pure Armament and Conqueror fist supremacy.',
    accentColor: FIGHTER_CATALOG.garp_fist.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  zoro: {
    fighterId: 'zoro',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG KIẾM ĐẠO HAKI',
    trackBadgeEn: 'CONQUEROR BLADE HAKI',
    masteryTitleVi: 'Diêm Vương Haki Bá Vương & Hắc Đao Enma',
    masteryTitleEn: 'King of Hell Conqueror Haki & Enma Black Blade',
    loreSummaryVi: 'Giải phóng toàn bộ Haki Vũ Trang Lưu Anh và Bá Vương quấn quanh tam kiếm.',
    loreSummaryEn: 'Unleashes full Ryuo Armament and Conqueror infusion across all three blades.',
    accentColor: FIGHTER_CATALOG.zoro.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  sanji: {
    fighterId: 'sanji',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG HAKI & HỎA CƯỚC',
    trackBadgeEn: 'OBSERVATION & IFRIT HAKI',
    masteryTitleVi: 'Haki Quan Sát Cực Nhạy & Vũ Trang Chân Diễm',
    masteryTitleEn: 'Hyper-Observation & Ifrit Armament Haki',
    loreSummaryVi: 'Kết hợp Kiến Văn Sắc siêu nhạy và Vũ Trang Sắc chịu nhiệt kích phát lửa xanh Ifrit.',
    loreSummaryEn: 'Fuses razor-sharp Observation Haki with hardened Armament to ignite blue plasma.',
    accentColor: FIGHTER_CATALOG.sanji.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  jinbe_tide: {
    fighterId: 'jinbe_tide',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG HAKI & VÕ ĐẠO',
    trackBadgeEn: 'KAIRAGI HAKI & KARATE',
    masteryTitleVi: 'Haki Vũ Trang Toàn Thân Kairagi & Võ Người Cá',
    masteryTitleEn: 'Full-Body Kairagi Armament & Fish-Man Karate',
    loreSummaryVi: 'Hợp nhất nội kình sóng biển với giáp Haki Kairagi cứng tựa kim cương.',
    loreSummaryEn: 'Combines abyssal ocean shockwaves with diamond-hard Kairagi Armament defense.',
    accentColor: FIGHTER_CATALOG.jinbe_tide.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  nami_storm: {
    fighterId: 'nami_storm',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG KHÍ TƯỢNG & HAKI',
    trackBadgeEn: 'STORM SENSE & HAKI',
    masteryTitleVi: 'Haki Quan Sát Khí Tượng & Linh Hồn Sét Zeus',
    masteryTitleEn: 'Weather-Sense Observation & Storm Homie Zeus',
    loreSummaryVi: 'Trực giác thiên tài dự báo mọi luồng khí quyển kết hợp sấm sét hủy diệt từ Zeus.',
    loreSummaryEn: 'Pinpoint atmospheric intuition paired with Zeus’s homing thunderbolts.',
    accentColor: FIGHTER_CATALOG.nami_storm.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
  usopp_snipe: {
    fighterId: 'usopp_snipe',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG HAKI QUAN SÁT',
    trackBadgeEn: 'GOD SNIPER HAKI',
    masteryTitleVi: 'Haki Quan Sát Thần Nhãn Xuyên Không',
    masteryTitleEn: 'God Sniper Long-Range Observation Haki',
    loreSummaryVi: 'Cảm nhận hào quang mục tiêu xuyên tường vạn dặm, bách phát bách trúng chí mạng.',
    loreSummaryEn: 'Senses target auras across miles for pinpoint armor-piercing critical shots.',
    accentColor: FIGHTER_CATALOG.usopp_snipe.accentColor,
    perLevelScaling: HAKI_SCALING_CONQUEROR,
  },
  franky_cyborg: {
    fighterId: 'franky_cyborg',
    masteryTrack: 'HAKI',
    trackBadgeVi: 'TINH THÔNG VŨ TRANG CƠ GIỚI',
    trackBadgeEn: 'VEGAPUNK MECHA ARMAMENT',
    masteryTitleVi: 'Vũ Trang Thiết Giáp Vegapunk BF-38',
    masteryTitleEn: 'Vegapunk BF-38 Heavy Mecha Armament',
    loreSummaryVi: 'Nâng cấp lõi năng lượng Cola, giáp Wapometal và công suất pháo laser Radical Beam.',
    loreSummaryEn: 'Overclocks Wapometal armor plating, Cola reactor output, and Radical Beam cannons.',
    accentColor: FIGHTER_CATALOG.franky_cyborg.accentColor,
    perLevelScaling: HAKI_SCALING_VANGUARD,
  },
};

export const MASTERY_UPGRADE_COSTS: Record<number, MasteryUpgradeCost> = {
  1: { level: 1, gold: 6_500, diamonds: 180, labelVi: 'Khai Mở Tinh Thông Cấp 1', labelEn: 'Unlock Mastery Lv.1' },
  2: { level: 2, gold: 10_000, diamonds: 280, labelVi: 'Đột Phá Tinh Thông Cấp 2', labelEn: 'Mastery Lv.2' },
  3: { level: 3, gold: 15_000, diamonds: 420, labelVi: 'Đột Phá Tinh Thông Cấp 3', labelEn: 'Mastery Lv.3' },
  4: { level: 4, gold: 22_000, diamonds: 620, labelVi: 'Đột Phá Tinh Thông Cấp 4', labelEn: 'Mastery Lv.4' },
  5: { level: 5, gold: 30_000, diamonds: 880, labelVi: 'Đại Thành Tinh Thông Cấp 5', labelEn: 'Mastery Milestone Lv.5' },
  6: { level: 6, gold: 40_000, diamonds: 1_180, labelVi: 'Đột Phá Tinh Thông Cấp 6', labelEn: 'Mastery Lv.6' },
  7: { level: 7, gold: 52_000, diamonds: 1_520, labelVi: 'Cực Cảnh Tinh Thông Cấp 7', labelEn: 'Mastery Lv.7' },
  8: { level: 8, gold: 66_000, diamonds: 1_920, labelVi: 'Cực Cảnh Tinh Thông Cấp 8', labelEn: 'Mastery Lv.8' },
  9: { level: 9, gold: 82_000, diamonds: 2_380, labelVi: 'Bán Thần Tinh Thông Cấp 9', labelEn: 'Mastery Lv.9' },
  10: { level: 10, gold: 98_000, diamonds: 2_880, labelVi: 'Viên Mãn Tối Thượng Cấp 10', labelEn: 'Apex Mastery Lv.10' },
};

export function isMasterySystemUnlocked(highestBounty: number): boolean {
  return Math.max(0, Math.floor(highestBounty || 0)) >= MASTERY_UNLOCK_BOUNTY;
}

export function getMasteryUpgradeCost(nextLevel: number): MasteryUpgradeCost | null {
  const lv = Math.floor(nextLevel);
  if (lv < 1 || lv > MASTERY_MAX_LEVEL) return null;
  return MASTERY_UPGRADE_COSTS[lv] ?? null;
}

const round1 = (val: number): number => Math.round(val * 10) / 10;

function resolveMasteryStageNames(
  track: MasteryTrack,
  level: number
): { stageNameVi: string; stageNameEn: string } {
  if (level <= 0) {
    return {
      stageNameVi: 'Chưa Khai Mở Tinh Thông',
      stageNameEn: 'Unawakened Mastery',
    };
  }
  if (track === 'DEVIL_FRUIT') {
    if (level <= 2) {
      return { stageNameVi: 'Sơ Ngộ Năng Lực Ác Quỷ', stageNameEn: 'Devil Fruit Initiate' };
    }
    if (level <= 4) {
      return { stageNameVi: 'Thuần Thục Huyết Thống', stageNameEn: 'Lineage Factor Adept' };
    }
    if (level <= 6) {
      return { stageNameVi: 'Cộng Hưởng Thức Tỉnh', stageNameEn: 'Awakening Resonance' };
    }
    if (level <= 9) {
      return { stageNameVi: 'Cực Cảnh Đồng Hóa', stageNameEn: 'Transcendent Assimilation' };
    }
    return {
      stageNameVi: 'Thần Thoại Thức Tỉnh Viên Mãn',
      stageNameEn: 'Mythic Devil Fruit Apex',
    };
  }

  if (level <= 2) {
    return { stageNameVi: 'Ngưng Tụ Bá Khí', stageNameEn: 'Haki Tempering' };
  }
  if (level <= 4) {
    return { stageNameVi: 'Lưu Anh Xuyên Giáp', stageNameEn: 'Flowing Ryuo Mastery' };
  }
  if (level <= 6) {
    return { stageNameVi: 'Thấu Thị Tương Lai', stageNameEn: 'Future-Sight Dominion' };
  }
  if (level <= 9) {
    return { stageNameVi: 'Quấn Bá Vương Hắc Lôi', stageNameEn: 'Conqueror Infusion' };
  }
  return {
    stageNameVi: 'Tam Sắc Bá Vương Độc Tôn',
    stageNameEn: 'Supreme Haki Sovereign',
  };
}

export function computeCharacterMasteryBonuses(
  fighterId: FighterId,
  level: number
): CharacterMasteryBonuses {
  const safeLevel = Math.max(0, Math.min(MASTERY_MAX_LEVEL, Math.floor(level || 0)));
  const spec = CHARACTER_MASTERY_CATALOG[fighterId] ?? CHARACTER_MASTERY_CATALOG.luffy;
  const { stageNameVi, stageNameEn } = resolveMasteryStageNames(spec.masteryTrack, safeLevel);

  if (safeLevel === 0) {
    return {
      level: 0,
      attackPct: 0,
      skillDamagePct: 0,
      critDamagePct: 0,
      defensePct: 0,
      cooldownHastePct: 0,
      rageGainPct: 0,
      stageNameVi,
      stageNameEn,
    };
  }

  // Milestone surges at Lv.5 and Lv.10 make major breakthroughs feel extra impactful
  const milestoneFactor = (safeLevel >= 5 ? 1 : 0) + (safeLevel >= 10 ? 1.5 : 0);
  const effectiveSteps = safeLevel + milestoneFactor * 0.6;
  const s = spec.perLevelScaling;

  return {
    level: safeLevel,
    attackPct: round1(s.attackPct * effectiveSteps),
    skillDamagePct: round1(s.skillDamagePct * effectiveSteps),
    critDamagePct: round1(s.critDamagePct * effectiveSteps),
    defensePct: round1(s.defensePct * effectiveSteps),
    cooldownHastePct: round1(s.cooldownHastePct * effectiveSteps),
    rageGainPct: round1(s.rageGainPct * effectiveSteps),
    stageNameVi,
    stageNameEn,
  };
}

// ============================================================================
// C. S-TIER HERO GACHA POOL & MUTUAL CREW-INVITE EVENTS
// ============================================================================

export const FORBIDDEN_HIGHER_TIER_GACHA_IDS: ReadonlySet<FighterId> = new Set<FighterId>([
  'luffy_post_ts',
  'roger_king',
  'whitebeard_quake',
  'shanks_crimson',
  'garp_fist',
  'loki_elbaf',
  'sengoku_buddha',
  'blackbeard_dark',
  'rayleigh_dark',
  'kaido',
  'bigmom_soul',
  'katakuri_mochi',
  'lucci_cp0',
  'fujitora_gravity',
]);

/**
 * Strictly the 5 summonable S-Tier legends (`luffy` is already every captain's free S-Tier starter!).
 */
export const S_TIER_HERO_GACHA_POOL: readonly FighterId[] = [
  'zoro',
  'law_surgeon',
  'boa_empress',
  'jinbe_tide',
  'smoker_white',
] as const;

export const S_TIER_CHEST_DUPLICATE_FALLBACK = {
  gold: 18_000,
  diamonds: 320,
} as const;

/**
 * Smart S-Tier Random Hero Chest roller:
 * Prioritizes unowned S-Tier heroes first so players always get an exciting new S-Tier legend
 * until they own all 4 (`zoro`, `law_surgeon`, `boa_empress`, `jinbe_tide`), then grants a random
 * S-Tier pull with duplicate compensation metadata.
 */
export function rollSTierHeroGacha(
  ownedFighters: readonly FighterId[] = [],
  rng: () => number = Math.random
): {
  fighterId: FighterId;
  isNewUnlock: boolean;
  duplicateGold: number;
  duplicateDiamonds: number;
} {
  const ownedSet = new Set<FighterId>(ownedFighters);
  const unownedPool = S_TIER_HERO_GACHA_POOL.filter((id) => !ownedSet.has(id));
  const pool = unownedPool.length > 0 ? unownedPool : S_TIER_HERO_GACHA_POOL;
  const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(rng() * pool.length)));
  const picked = pool[idx] ?? 'zoro';
  const isNewUnlock = unownedPool.length > 0;
  return {
    fighterId: picked,
    isNewUnlock,
    duplicateGold: isNewUnlock ? 0 : S_TIER_CHEST_DUPLICATE_FALLBACK.gold,
    duplicateDiamonds: isNewUnlock ? 0 : S_TIER_CHEST_DUPLICATE_FALLBACK.diamonds,
  };
}

export type MutualInviteEventId =
  | 'inv_enter_partner_code'
  | 'inv_share_1'
  | 'inv_share_2'
  | 'inv_share_3'
  | 'inv_share_5';

export type MutualInviteEventKind = 'ENTER_PARTNER_CODE' | 'INVITE_MILESTONE';

export interface MutualInviteEventDef {
  id: MutualInviteEventId;
  kind: MutualInviteEventKind;
  /** Required partner code redemptions (1) or invited crewmates who used your code (1, 2, 3, 5) */
  targetCount: number;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  badgeVi: string;
  badgeEn: string;
  /** Grants Random S-Tier Hero Summon Tickets (`Zoro` / `Law` / `Boa Hancock` / `Jinbe`) */
  sHeroTickets: number;
  gold: number;
  diamonds: number;
  accentHex: string;
}

export const MUTUAL_INVITE_EVENTS: readonly MutualInviteEventDef[] = [
  {
    id: 'inv_enter_partner_code',
    kind: 'ENTER_PARTNER_CODE',
    targetCount: 1,
    titleVi: 'Kết Nghĩa Chén Rượu · Nhập Mã Mời Đồng Đội',
    titleEn: 'Sakazuki Oath · Enter Partner Invite Code',
    descriptionVi:
      'Nhập mã mời của một Thuyền Trưởng khác để kết minh — nhận ngay 1 Vé Quay Tướng S Ngẫu Nhiên + Vàng & Kim Cương khởi hành!',
    descriptionEn:
      'Enter another Captain’s invite code to forge an alliance — instantly earn 1 Random S-Tier Hero Ticket + Gold & Diamonds!',
    badgeVi: 'NHẬP MÃ · +1 VÉ TƯỚNG S',
    badgeEn: 'ENTER CODE · +1 S-HERO TICKET',
    sHeroTickets: 1,
    gold: 5_000,
    diamonds: 25,
    accentHex: '#38bdf8',
  },
  {
    id: 'inv_share_1',
    kind: 'INVITE_MILESTONE',
    targetCount: 1,
    titleVi: 'Chiêu Mộ Đồng Đội Đầu Tiên (1 Hải Tặc)',
    titleEn: 'Recruit First Crewmate (1 Pirate)',
    descriptionVi:
      'Có 1 người chơi nhập mã mời của bạn — nhận ngay 1 Vé Quay Tướng S Ngẫu Nhiên cùng chiến phí Đại Hải Trình!',
    descriptionEn:
      'Have 1 friend redeem your invite code — claim 1 Random S-Tier Hero Ticket plus Grand Line war funds!',
    badgeVi: 'MỜI 1 BẠN · +1 VÉ TƯỚNG S',
    badgeEn: '1 INVITE · +1 S-HERO TICKET',
    sHeroTickets: 1,
    gold: 6_500,
    diamonds: 35,
    accentHex: '#10b981',
  },
  {
    id: 'inv_share_2',
    kind: 'INVITE_MILESTONE',
    targetCount: 2,
    titleVi: 'Song Kiếm Hợp Bích (2 Đồng Đội)',
    titleEn: 'Twin Supernova Alliance (2 Crewmates)',
    descriptionVi:
      'Có 2 người chơi nhập mã mời của bạn — thưởng thêm 1 Vé Quay Tướng S Ngẫu Nhiên + 9,500 Vàng & 55 KC!',
    descriptionEn:
      'Have 2 friends redeem your invite code — earn 1 Random S-Tier Hero Ticket + 9,500 Gold & 55 Diamonds!',
    badgeVi: 'MỜI 2 BẠN · +1 VÉ TƯỚNG S',
    badgeEn: '2 INVITES · +1 S-HERO TICKET',
    sHeroTickets: 1,
    gold: 9_500,
    diamonds: 55,
    accentHex: '#a855f7',
  },
  {
    id: 'inv_share_3',
    kind: 'INVITE_MILESTONE',
    targetCount: 3,
    titleVi: 'Liên Minh Siêu Tân Tinh (3 Đồng Đội)',
    titleEn: 'Worst Generation Fleet (3 Crewmates)',
    descriptionVi:
      'Có 3 người chơi nhập mã mời của bạn — rinh tiếp 1 Vé Quay Tướng S Ngẫu Nhiên + 14,000 Vàng & 85 KC!',
    descriptionEn:
      'Have 3 friends redeem your invite code — claim 1 Random S-Tier Hero Ticket + 14,000 Gold & 85 Diamonds!',
    badgeVi: 'MỜI 3 BẠN · +1 VÉ TƯỚNG S',
    badgeEn: '3 INVITES · +1 S-HERO TICKET',
    sHeroTickets: 1,
    gold: 14_000,
    diamonds: 85,
    accentHex: '#f97316',
  },
  {
    id: 'inv_share_5',
    kind: 'INVITE_MILESTONE',
    targetCount: 5,
    titleVi: 'Đại Hạm Đội Tứ Hoàng (5 Đồng Đội)',
    titleEn: 'Yonko Grand Armada (5 Crewmates)',
    descriptionVi:
      'Có 5 người chơi nhập mã mời của bạn — nổ hũ 2 Vé Quay Tướng S Ngẫu Nhiên + 25,000 Vàng & 150 KC danh giá!',
    descriptionEn:
      'Have 5 friends redeem your invite code — unlock 2 Random S-Tier Hero Tickets + 25,000 Gold & 150 Diamonds!',
    badgeVi: 'MỜI 5 BẠN · +2 VÉ TƯỚNG S',
    badgeEn: '5 INVITES · +2 S-HERO TICKETS',
    sHeroTickets: 2,
    gold: 25_000,
    diamonds: 150,
    accentHex: '#fbbf24',
  },
] as const;

export function getMutualInviteEventById(
  id: string
): MutualInviteEventDef | null {
  return MUTUAL_INVITE_EVENTS.find((evt) => evt.id === id) ?? null;
}
