/**
 * Self-contained Official Landing Page Showcase Data for GRAND BATTLE GROUNDS.
 * No imports from the game engine — all IDs and schemas use standalone TypeScript interfaces
 * so the landing showcase compiles cleanly in isolation.
 */

import {
  isOriginalHeroEdition,
  sanitizeOriginalDisplayObject,
} from '../../shared/originalHeroEdition';
import { LANGUAGE_STORAGE_KEY, setAppLanguage, WEB_LANG_EVENT_NAME, WEB_LANG_STORAGE_KEY } from '../i18n';

export type WebLang = 'en' | 'vn';

export { WEB_LANG_EVENT_NAME, WEB_LANG_STORAGE_KEY };

/** The language chosen in the game or on the website, else Vietnamese for browsers that know it, else English. */
export function readInitialWebLang(): WebLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const game = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (game === 'vi' || game === 'en') return game === 'vi' ? 'vn' : 'en';
    const raw = window.localStorage.getItem(WEB_LANG_STORAGE_KEY);
    if (raw === 'vn' || raw === 'en') return raw;
    return window.navigator?.languages?.some((l) => /^vi/i.test(l)) ? 'vn' : 'en';
  } catch {
    return 'en';
  }
}

/** Saves the choice for the website and the game and tells the open pages. */
export function persistWebLang(lang: WebLang): void {
  setAppLanguage(lang === 'vn' ? 'vi' : 'en');
}

export type LandingHeroFactionFilter =
  | 'all'
  | 'sss_yonko'
  | 'strawhat_pre_ts'
  | 'marine_warlord';

export type LandingHpLayerTheme =
  | 'emerald'
  | 'golden'
  | 'crimson_violet'
  | 'mythic_cyan';

export interface LandingHeroFactionTab {
  id: LandingHeroFactionFilter;
  label: string;
  shortLabel: string;
  badgeText: string;
}

export interface LandingHeroFormStage {
  step: 1 | 2 | 3 | 4;
  hotkey: string;
  formName: string;
  shortLabel: string;
  formTier?: string;
  hpPreview: number;
  hpBonusLabel: string;
  hpLayerCount: 1 | 2 | 3 | 4;
  hpLayerBadge: string;
  hpLayerTheme: LandingHpLayerTheme;
  armoredBrackets: boolean;
  portrait?: string;
  combatHighlight: string;
}

export interface LandingKeybindChip {
  /** Tokens for `comboSteps`, which shows the visitor's own keys. */
  keys: string[];
  slotType: 'custom_skill' | 'combo_chain';
  moveName: string;
  effectSummary: string;
  damageTag: string;
  accentHex: string;
}

export interface LandingStrawHatCrewMember {
  id: string;
  name: string;
  roleVi: string;
  epithetVi: string;
  portrait: string;
  signatureMoveVi: string;
}

export interface LandingFeaturedOutfitPreview {
  id: string;
  nameVi: string;
  badgeVi: string;
  portrait: string;
  descVi: string;
}

export interface LandingHeroSpotlight {
  id: string;
  /** Canonical in-game fighter ID when launching directly into match/lobby */
  inGameFighterId: string;
  name: string;
  subtitle: string;
  fullTitle: string;
  tier: string;
  portrait: string;
  awakenedPortrait?: string;
  bountyText: string;
  eraBadge: string;
  factionTags: LandingHeroFactionFilter[];
  accentHex: string;
  secondaryHex: string;
  giftBadge?: string;
  unlockTag: string;
  lore: string;
  formsChainText: string;
  forms: [
    LandingHeroFormStage,
    LandingHeroFormStage,
    LandingHeroFormStage,
    LandingHeroFormStage,
  ];
  keybindChips: LandingKeybindChip[];
  crewGallery?: LandingStrawHatCrewMember[];
  featuredOutfit?: LandingFeaturedOutfitPreview;
}

export interface LandingArenaShowcaseItem {
  id: string;
  nameVi: string;
  arcSubtitleVi: string;
  hazardHighlightVi: string;
  visualSignatureVi: string;
  weatherModeVi: string;
  accentHex: string;
  secondaryHex: string;
}

export type LandingPetCategory =
  | 'STARTER_FREE'
  | 'EVENT_GRIND_FREE'
  | 'VIP_MYTHIC';

export interface LandingPetShowcaseItem {
  id: string;
  nameVi: string;
  arcOriginVi: string;
  category: LandingPetCategory;
  categoryBadgeVi: string;
  rarity: 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';
  rarityLabelVi: string;
  unlockConditionVi: string;
  buffSummaryVi: string;
  loreVi: string;
  favoriteSnackEmoji: string;
  favoriteSnackVi: string;
  accentHex: string;
  secondaryHex: string;
  isFreeGrind: boolean;
}

export interface LandingWantedEmblemPreset {
  id: string;
  heroId: string;
  labelVi: string;
  posterTitleVi: string;
  fleetRankVi: string;
  portrait: string;
  frameTheme: 'classic_parchment' | 'crimson_yonko' | 'imperial_gold' | 'marine_seal';
  accentHex: string;
  stampLabel: string;
}

export const LANDING_HERO_FACTION_TABS: readonly LandingHeroFactionTab[] = [
  {
    id: 'all',
    label: 'Tất Cả Tiêu Điểm',
    shortLabel: 'Tất Cả',
    badgeText: '15 Tiêu Điểm',
  },
  {
    id: 'sss_yonko',
    label: 'Tứ Hoàng & Huyền Thoại',
    shortLabel: 'Tứ Hoàng & SSS+',
    badgeText: 'Bá Vương Đỉnh Cao',
  },
  {
    id: 'strawhat_pre_ts',
    label: 'Băng Mũ Rơm Trước Time-Skip',
    shortLabel: 'Mũ Rơm Pre-TS',
    badgeText: 'Trọn Bộ 9 Thành Viên',
  },
  {
    id: 'marine_warlord',
    label: 'Đô Đốc & Linh Vật Thức Tỉnh',
    shortLabel: 'Đô Đốc & Linh Vật',
    badgeText: 'Công Lý & Cường Giả',
  },
] as const;

export const LANDING_PRE_TS_STRAWHAT_CREW: readonly LandingStrawHatCrewMember[] = [
  {
    id: 'luffy_pre_ts',
    name: 'Monkey D. Luffy',
    roleVi: 'Thuyền Trưởng',
    epithetVi: 'Mũ Rơm Biển Đông',
    portrait: '/assets/portraits/luffy_pre_ts.jpg',
    signatureMoveVi: 'Jet Gatling & Giant Pistol',
  },
  {
    id: 'zoro_pre_ts',
    name: 'Roronoa Zoro',
    roleVi: 'Kiếm Sĩ Tam Kiếm',
    epithetVi: 'Thợ Săn Hải Tặc',
    portrait: '/assets/portraits/zoro_pre_ts.jpg',
    signatureMoveVi: 'Quỷ Khí Kyutoryu: Asura Ichibugin',
  },
  {
    id: 'sanji_pre_ts',
    name: 'Vinsmoke Sanji',
    roleVi: 'Đầu Bếp Chiến Đấu',
    epithetVi: 'Chân Đen Enies Lobby',
    portrait: '/assets/portraits/sanji_pre_ts.jpg',
    signatureMoveVi: 'Ác Ma Cước Diable Jambe: Flambage Shot',
  },
  {
    id: 'nami_pre_ts',
    name: 'Nami',
    roleVi: 'Hoa Tiêu',
    epithetVi: 'Miêu Tặc Clima-Tact',
    portrait: '/assets/portraits/nami_pre_ts.jpg',
    signatureMoveVi: 'Thunder Lance Tempo & Mirage Counter',
  },
  {
    id: 'usopp_sogeking',
    name: 'Sogeking (Usopp)',
    roleVi: 'Xạ Thủ',
    epithetVi: 'Vua Bắn Tỉa Đảo Xạ Thủ',
    portrait: '/assets/portraits/usopp_sogeking.jpg',
    signatureMoveVi: 'Hỏa Điểu Tinh Kabuto — Bắn Cháy Cờ Thế Giới',
  },
  {
    id: 'chopper_pre_ts',
    name: 'Tony Tony Chopper',
    roleVi: 'Bác Sĩ Tàu',
    epithetVi: 'Rumble Ball 7 Biến Hóa',
    portrait: '/assets/portraits/chopper_pre_ts.jpg',
    signatureMoveVi: 'Rumble Ball Monster Point Bạo Tẩu',
  },
  {
    id: 'robin_pre_ts',
    name: 'Nico Robin',
    roleVi: 'Nhà Khảo Cổ',
    epithetVi: 'Đứa Con Của Quỷ Ohara',
    portrait: '/assets/portraits/robin_pre_ts.jpg',
    signatureMoveVi: 'Cien Fleur: Delphinium & Đôi Cánh Hoa',
  },
  {
    id: 'franky_pre_ts',
    name: 'Franky',
    roleVi: 'Thợ Đóng Tàu',
    epithetVi: 'Cyborg Chiến Đấu Water 7',
    portrait: '/assets/portraits/franky_pre_ts.jpg',
    signatureMoveVi: 'Coup de Vent & Strong Right Cola MAX',
  },
  {
    id: 'brook_pre_ts',
    name: 'Brook',
    roleVi: 'Nhạc Công',
    epithetVi: 'Ngân Nga Kiếm Khách Thriller Bark',
    portrait: '/assets/portraits/brook_pre_ts.jpg',
    signatureMoveVi: 'Yahazu Giri: Đếm 3 Bước Chém Băng Hàn',
  },
] as const;

/**
 * 15 Curated Spotlight Fighters from the 43 Canon Anime Roster.
 */
export const LANDING_HERO_SPOTLIGHTS: readonly LandingHeroSpotlight[] = [
  // 1. Monkey D. Luffy — Sau Time-Skip · Đảo Người Cá (SS) -> Gear 2/3/4 (SS) -> Gear 5 Nika (SSS+)
  {
    id: 'luffy_post_ts',
    inGameFighterId: 'luffy_post_ts',
    name: 'Luffy (Sau Time-Skip · Đảo Người Cá)',
    subtitle: 'Hạng SS → Gear 2/3/4 → Gear 5 Nika SSS+',
    fullTitle: 'Luffy (Sau Time-Skip · Đảo Người Cá) — Hạng SS → Gear 2/3/4 → Gear 5 Nika SSS+',
    tier: 'SS → SSS+',
    portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    awakenedPortrait: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
    bountyText: '฿ 3,000,000,000',
    eraBadge: 'Sau Time-Skip · Đảo Người Cá → Tân Thế Giới · Đủ Nhánh Tiến Hóa',
    factionTags: ['sss_yonko'],
    accentHex: '#f59e0b',
    secondaryHex: '#ef4444',
    giftBadge: 'Nạp Đầu Nhận Vĩnh Viễn',
    unlockTag: 'Tướng Gốc Hạng SS → Gear 2/3/4 (SS) → Gear 5 Nika (SSS+) · Có Trang Phục Wano Áo Khoác Onigashima',
    lore:
      'Không chia lẻ thẻ trùng lặp: ngay trên tướng gốc Luffy (Sau Time-Skip · Đảo Người Cá), dạng Base sau 2 năm tu luyện Tam Sắc Haki đã đạt chuẩn Hạng SS, biến đổi linh hoạt qua Gear 2/3 & hai hình thái Gear 4 Boundman / Snakeman (Hạng SS), và khi thức tỉnh Thần Mặt Trời Gear 5 Nika sẽ thăng hoa thẳng lên Hạng SSS+! Đặc biệt hỗ trợ mở khóa Trang Phục 3D Luffy Wano Áo Khoác Onigashima cực kỳ uy nghi.',
    formsChainText:
      'Base Đảo Người Cá (SS) → Gear 2/3 & Gear 4 Boundman (SS) → Gear 4 Snakeman (SS) → Gear 5 Thần Mặt Trời Nika (SSS+)',
    featuredOutfit: {
      id: 'skin_luffy_onigashima_coat',
      nameVi: 'Trang Phục Luffy Wano Áo Khoác Onigashima',
      badgeVi: 'TRANG PHỤC 3D MỞ KHÓA',
      portrait: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
      descVi:
        'Khoác áo choàng đen Tứ Hoàng tung bay trên Đỉnh Đảo Quỷ Onigashima kèm hiệu ứng chớp Haki Bá Vương đỏ-vàng rực lửa!',
    },
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Base Sau Time-Skip · Đảo Người Cá (Tam Sắc Haki)',
        shortLabel: 'Đảo Người Cá (SS)',
        formTier: 'SS',
        hpPreview: 1450,
        hpBonusLabel: 'Hạng SS Chuẩn',
        hpLayerCount: 1,
        hpLayerBadge: 'HẠNG SS · TAM SẮC HAKI',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
        combatHighlight:
          'Khởi hành Tân Thế Giới từ Đảo Người Cá với chuẩn Hạng SS: thông thạo Gear 2/3 tức thời, Hỏa Quyền Red Hawk và Haki Bá Vương trấn áp 50,000 quân!',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Gear 4: Boundman (Đàn Hồi Hạng Nặng)',
        shortLabel: 'Boundman (SS)',
        formTier: 'SS',
        hpPreview: 1890,
        hpBonusLabel: '+30% HP · SS',
        hpLayerCount: 2,
        hpLayerBadge: 'HẠNG SS · GIÁP ĐÀN HỒI',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/forms/luffy_gear4_boundman.jpg',
        combatHighlight:
          'Hình thái Gear 4 Hạng SS chuyên phá khiên hạng nặng với siêu giáp Haki Vũ Trang, Kong Organ và đại pháo King Kong Gun.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Gear 4: Snakeman (Mãng Xà Siêu Tốc)',
        shortLabel: 'Snakeman (SS)',
        formTier: 'SS',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP · SS',
        hpLayerCount: 3,
        hpLayerBadge: 'HẠNG SS · MÃNG XÀ TRUY KÍCH',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/luffy_gear4_snakeman.jpg',
        combatHighlight:
          'Hình thái Gear 4 Hạng SS thiên về tốc độ cực đại: quyền đạo Jet Culverin, Black Mamba và King Cobra bẻ góc tự đuổi mục tiêu.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Gear 5: Thần Mặt Trời Nika (Đột Phá SSS+)',
        shortLabel: 'Gear 5 Nika (SSS+)',
        formTier: 'SSS+',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP · SSS+',
        hpLayerCount: 4,
        hpLayerBadge: 'HẠNG SSS+ · THẦN MẶT TRỜI',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
        combatHighlight:
          'Thăng cấp thẳng lên Hạng SSS+! Nhịp trống Giải Phóng cao su hóa mặt đất, tay trần chộp sấm sét Kaminari và giáng Bajrang Gun cỡ đảo!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Gomu Gomu no Red Roc',
        effectSummary: 'Đại quyền bọc Haki Bá Vương & lửa thái dương phá vỡ thế thủ ngay lập tức.',
        damageTag: '320 ST · Phá Giáp',
        accentHex: '#ef4444',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Snakeman: Black Mamba',
        effectSummary: 'Chuỗi quyền zíc-zắc bẻ góc không thể né bằng lướt thường.',
        damageTag: '285 ST · Tự Đuổi',
        accentHex: '#f59e0b',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Nika Dawn Star & Bajrang Gun',
        effectSummary: 'Tuyệt kỹ Thần Mặt Trời giáng nắm đấm cỡ đảo kèm chớp đen Bá Vương.',
        damageTag: '540 ST · Tuyệt Kỹ',
        accentHex: '#22d3ee',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: 'Thần Tốc 7 Liên Kích · Bá Vương Loạn Đả',
        effectSummary: 'Nối trọn 7 nhịp đánh thường bùng nổ sóng xung kích Bá Vương hất văng.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Liên Chiêu Hỏa Kích Ngắt Nhịp',
        effectSummary: 'Sau 2 đòn thường ngắt trực tiếp sang kỹ năng hỏa quyền hất tung trên không.',
        damageTag: 'Cancel Hất Tung',
        accentHex: '#fb7185',
      },
    ],
  },

  // 2. Luffy Trước Time-Skip — Mũ Rơm Biển Đông
  {
    id: 'luffy_pre_ts',
    inGameFighterId: 'luffy',
    name: 'Luffy Trước Time-Skip',
    subtitle: 'Mũ Rơm Biển Đông',
    fullTitle: 'Luffy Trước Time-Skip — Mũ Rơm Biển Đông',
    tier: 'S',
    portrait: '/assets/portraits/luffy_pre_ts.jpg',
    bountyText: '฿ 300,000,000',
    eraBadge: 'Đông Hải · Alabasta · Enies Lobby',
    factionTags: ['strawhat_pre_ts'],
    accentHex: '#ef4444',
    secondaryHex: '#facc15',
    unlockTag: 'Tướng Khởi Đầu Miễn Phí 100%',
    lore:
      'Chàng thuyền trưởng Mũ Rơm nhiệt huyết xông thẳng vào Tháp Tư Pháp Enies Lobby cứu đồng đội! Lối đánh tốc độ dồn dập chuẩn chất Shonen kinh điển với hơi nước hồng rực của Gear 2 đầu tiên và đòn chân khổng lồ Gear 3.',
    formsChainText: 'Đông Hải -> Gear 2 Enies Lobby -> Gear 3 Khổng Lồ',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Đông Hải Cao Su Nguyên Bản',
        shortLabel: 'Đông Hải',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 THANH NGỌC BÍCH',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/luffy_pre_ts.jpg',
        combatHighlight: 'Gomu Gomu no Pistol, Bazooka tầm xa và phản đòn đạn pháo linh hoạt.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Gear 2 Enies Lobby',
        shortLabel: 'Gear 2 Hơi Nước',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 GIÁP HOÀNG KIM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/forms/luffy_gear2.jpg',
        combatHighlight: 'Bơm máu siêu tốc tỏa hơi nước hồng, mở khóa Jet Pistol không kịp chớp mắt!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Gear 3 Xương Khổng Lồ',
        shortLabel: 'Gear 3 Khổng Lồ',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/luffy_gear3.jpg',
        combatHighlight: 'Thổi phồng khung xương hóa nắm đấm người khổng lồ nghiền nát cổng sắt CP9!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Huyết Chiến Jet Gatling Cực Hạn',
        shortLabel: 'Jet Gatling MAX',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 Ý CHÍ ĐỒNG ĐỘI',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/luffy_pre_ts.jpg',
        combatHighlight: 'Ý chí không gục ngã trước Rob Lucci — mưa đòn Jet Gatling tốc độ cực đại!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Gomu Gomu no Jet Bazooka',
        effectSummary: 'Lao áp sát siêu thanh đẩy văng mục tiêu vào rìa võ đài Ring-Out.',
        damageTag: '265 ST · Đẩy Văng',
        accentHex: '#ef4444',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Giant Axe Giáng Trần',
        effectSummary: 'Gót chân khổng lồ nện từ không trung tạo sóng chấn động diện rộng.',
        damageTag: '295 ST · Phá Thủ',
        accentHex: '#f59e0b',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Enies Lobby: Final Jet Gatling',
        effectSummary: 'Hàng trăm cú đấm siêu tốc giữ chặt kẻ địch trong cơn lốc áp suất.',
        damageTag: '460 ST · Liên Hoàn',
        accentHex: '#38bdf8',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: 'Liên Hoàn 7 Nhịp Mũ Rơm',
        effectSummary: 'Chuỗi đấm đá cao su co giãn 7 nhịp liên tiếp dồn góc đối phương.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Đá Xoáy Gomu Whip Hất Tung',
        effectSummary: 'Ngắt nhịp đánh thường sang cú quét chân cao su mở đầu combo không chiến.',
        damageTag: 'Cancel Mở Giao Tranh',
        accentHex: '#34d399',
      },
    ],
  },

  // 3. Kaido Bách Thú — Sinh Vật Mạnh Nhất
  {
    id: 'kaido',
    inGameFighterId: 'kaido',
    name: 'Kaido Bách Thú',
    subtitle: 'Sinh Vật Mạnh Nhất',
    fullTitle: 'Kaido Bách Thú — Sinh Vật Mạnh Nhất',
    tier: 'SSS',
    portrait: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    awakenedPortrait: '/assets/portraits/forms/kaido_flamedragon.jpg',
    bountyText: '฿ 4,611,100,000',
    eraBadge: 'Tứ Hoàng Wano Quốc · Đỉnh Onigashima',
    factionTags: ['sss_yonko'],
    accentHex: '#a855f7',
    secondaryHex: '#f97316',
    unlockTag: 'Tứ Hoàng Đột Phá · Đúng Chuẩn Sức Mạnh Nguyên Tác',
    lore:
      'Một đối một, hãy đặt cược vào Kaido! Thiết kế biến hình bám sát cốt truyện Wano: dạng Thanh Long càn quét diện rộng, nhưng Dạng Lai Nhân Thú còn mạnh và hiểm hóc hơn cả Rồng nhờ tốc độ chùy Hassaikai bọc Bá Vương, trước khi hóa Hỏa Long Đại Cự thiêu rụi bầu trời!',
    formsChainText:
      'Base -> Thanh Long Khổng Lồ -> Dạng Lai Nhân Thú (Mạnh Hơn Rồng) -> Hỏa Long Đại Cự',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Tổng Đốc Bách Thú Base',
        shortLabel: 'Base Hassaikai',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 VẢY RỒNG CƠ BẢN',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
        combatHighlight: 'Lôi Minh Bát Quái lao chớp nhoáng kèm giáp Bá Vương chống khựng đòn.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Thanh Long Khổng Lồ (Uo Uo)',
        shortLabel: 'Thanh Long',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 LONG LÂN HOÀNG KIM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/forms/kaido_dragon.jpg',
        combatHighlight: 'Bay lượn toàn sân phun Bolo Breath nhiệt hạch & phong nhận Kaifu xé gió.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Dạng Lai Nhân Thú (Mạnh Hơn Rồng)',
        shortLabel: 'Nhân Thú Bá Vương',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/kaido_hybrid.jpg',
        combatHighlight: 'Vượt trội hơn cả dạng Rồng! Càn lướt cận chiến Ragnaraku & Sát Lục Tửu Haki.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Hỏa Long Đại Cự (Kaen Daiko)',
        shortLabel: 'Hỏa Long Đại Cự',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 HỎA LONG DIỆT THẾ',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/kaido_flamedragon.jpg',
        combatHighlight: 'Bao bọc toàn thân bằng đại hỏa rồng dung nham — chạm vào là bốc cháy!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Lôi Minh Bát Quái (Raimei Hakke)',
        effectSummary: 'Lao xuyên đối thủ với chùy sắt bọc tia chớp đen, gây choáng cứng.',
        damageTag: '335 ST · Tia Chớp Đen',
        accentHex: '#a855f7',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Kosanze Ragnaraku',
        effectSummary: 'Bật nhảy lên không trung xoay chùy giáng địa chấn nứt toạc sàn đấu.',
        damageTag: '360 ST · Phá Giáp',
        accentHex: '#ef4444',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Thăng Long Hỏa Diệm Bát Quái',
        effectSummary: 'Hóa Hỏa Long Đại Cự lao nuốt chửng mục tiêu trong biển lửa dung nham.',
        damageTag: '560 ST · Thiêu Đốt',
        accentHex: '#f97316',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Chùy Thiết Bách Thú',
        effectSummary: 'Chuỗi quét chùy sắt nặng ngàn cân không cho đối thủ kịp hồi thể lực.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Ngắt Chùy Phun Bolo Breath',
        effectSummary: 'Sau 2 nhát quật chùy bắn trực diện cột nhiệt hạch đẩy lùi cực xa.',
        damageTag: 'Cancel Tầm Xa',
        accentHex: '#38bdf8',
      },
    ],
  },

  // 4. Hoàng Tử Loki — Chiến Thần Elbaf
  {
    id: 'loki_elbaf',
    inGameFighterId: 'loki_elbaf',
    name: 'Hoàng Tử Loki',
    subtitle: 'Chiến Thần Elbaf',
    fullTitle: 'Hoàng Tử Loki — Chiến Thần Elbaf',
    tier: 'SSS+',
    portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    awakenedPortrait: '/assets/portraits/forms/loki_nidhoggr_dragon.jpg?v=loki3',
    bountyText: '฿ 2,600,000,000 (Truy Nã Đặc Biệt)',
    eraBadge: 'Vương Quốc Khổng Lồ Elbaf · Cây Thế Giới Yggdrasil',
    factionTags: ['sss_yonko'],
    accentHex: '#c084fc',
    secondaryHex: '#facc15',
    unlockTag: 'Siêu Phẩm Arc Elbaf · 4 Tầng Hóa Thần Độc Nhất',
    lore:
      'Hoàng tử bị nguyền rủa của vương quốc chiến binh Elbaf sở hữu Trái Ác Quỷ huyền thoại truyền đời! Giật đứt xiềng xích Đá Biển dưới gốc Yggdrasil, vung thần chùy sấm sét Ragnir và hóa thân thành Hắc Long Níðhöggr nuốt chửng mặt trời.',
    formsChainText: 'Xiềng Xích -> Ragnir -> Bán Thần -> Hắc Long Níðhöggr',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Hoàng Tử Xiềng Xích Minh Giới',
        shortLabel: 'Xiềng Xích',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 CỔ NGỮ ELBAF',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
        combatHighlight: 'Quật dây xích cổ đại tầm rộng kết hợp áp lực Haki Bá Vương bẩm sinh.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Giải Ấn Thần Chùy Ragnir',
        shortLabel: 'Thần Chùy Ragnir',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 GIÁP LÔI HOÀNG',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/forms/loki_ragnir_unchained.jpg?v=loki3',
        combatHighlight: 'Đập nát xiềng xích, triệu hồi bão sét tím-vàng Ragnir giáng thẳng xuống Yggdrasil!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Bán Thần Hoàng Hôn Ragnarok',
        shortLabel: 'Bán Thần',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/loki_nidhoggr_hybrid.jpg?v=loki3',
        combatHighlight: 'Dạng lai Bán Thần mọc sừng và cánh hắc lôi, xuyên thủng mọi lớp khiên phòng ngự.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Hắc Long Thần Thoại Níðhöggr',
        shortLabel: 'Hắc Long Níðhöggr',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 HẮC LONG THẦN THOẠI',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/forms/loki_nidhoggr_dragon.jpg?v=loki3',
        combatHighlight: 'Thức tỉnh toàn diện Hắc Long cổ đại gặm rễ Cây Thế Giới — sấm tối phủ kín bản đồ!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Ragnir: Thiên Lôi Phán Quyết',
        effectSummary: 'Nện búa thần gọi 5 cột sét cổ đại truy kích vị trí đối phương.',
        damageTag: '345 ST · Sét Truy Kích',
        accentHex: '#c084fc',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Xiềng Xích Niflheim Kéo Giật',
        effectSummary: 'Quăng xích hắc kim kéo mục tiêu về sát tầm chùy đập chí mạng.',
        damageTag: '290 ST · Khống Chế',
        accentHex: '#facc15',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Níðhöggr: Hoàng Hôn Của Chư Thần',
        effectSummary: 'Hóa Hắc Long khổng lồ càn quét hắc hỏa & sấm Bá Vương toàn đấu trường.',
        damageTag: '575 ST · Tuyệt Kỹ Thần Thoại',
        accentHex: '#22d3ee',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Chiến Thần Khổng Lồ',
        effectSummary: 'Chuỗi vung Ragnir tầm siêu rộng áp đảo cả đội hình địch.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Chấn Địa Elbaf Hất Tung',
        effectSummary: 'Ngắt đòn thường đập rạn mặt đất hất bổng kẻ địch vào cột sét.',
        damageTag: 'Cancel Phá Giáp',
        accentHex: '#f472b6',
      },
    ],
  },

  // 5. Charlotte Linlin — Tứ Hoàng Big Mom (Awakened Homies Showcase)
  {
    id: 'bigmom_soul',
    inGameFighterId: 'bigmom_soul',
    name: 'Tứ Hoàng Big Mom',
    subtitle: 'Thức Tỉnh Mây Lôi & Mặt Trời',
    fullTitle: 'Charlotte Linlin — Tứ Hoàng Big Mom (Prometheus & Hera/Zeus)',
    tier: 'SSS',
    portrait: '/assets/portraits/bigmom_soul.jpg',
    bountyText: '฿ 4,388,000,000',
    eraBadge: 'Totto Land & Onigashima · Thức Tỉnh Tam Linh Vật 3D',
    factionTags: ['sss_yonko', 'marine_warlord'],
    accentHex: '#ec4899',
    secondaryHex: '#f59e0b',
    unlockTag: 'Thức Tỉnh Linh Vật 3D Chuẩn Sát Anime: Mây Sấm & Thái Dương Quanh Thân',
    lore:
      'Nữ hoàng cai trị Totto Land sở hữu Trái Linh Hồn Soru Soru no Mi! Khi kích hoạt Thức Tỉnh 3D trong trận, Big Mom triệu hồi trực tiếp Thái Dương Prometheus rực lửa và Lôi Vân Hera/Zeus sấm sét bay lượn quanh người chuẩn sát anime Onigashima, kết hợp đại đao Napoleon giáng đòn hủy diệt.',
    formsChainText:
      'Nón Kiếm Napoleon → Triệu Hồi Thái Dương Prometheus → Lôi Vân Hera/Zeus Quanh Thân → Hợp Thể Tam Linh Vật Misery',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Mình Đồng Da Sắt & Đại Đao Napoleon',
        shortLabel: 'Napoleon Kiếm',
        formTier: 'SS',
        hpPreview: 1420,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 DA SẮT BẨM SINH',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/bigmom_soul.jpg',
        combatHighlight: 'Vung đại đao Napoleon phóng kiếm khí Ikoku Sovereignty xuyên thủng địa hình.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Triệu Hồi Thái Dương Prometheus Quanh Vai',
        shortLabel: 'Mặt Trời Prometheus',
        formTier: 'SSS',
        hpPreview: 1850,
        hpBonusLabel: '+32% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 THÁI DƯƠNG HỘ THỂ',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/bigmom_soul.jpg',
        combatHighlight: 'Quả cầu Mặt Trời Prometheus 3D bay rực cháy bên vai, tự phóng hỏa cầu đốt kẻ áp sát.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Thức Tỉnh Đôi Linh Vật: Mây Hera/Zeus & Mặt Trời',
        shortLabel: 'Mây Sét & Mặt Trời',
        formTier: 'SSS',
        hpPreview: 2320,
        hpBonusLabel: '+55% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 LINH VẬT QUANH THÂN',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/bigmom_soul.jpg',
        combatHighlight: 'Chuẩn sát anime: Mây Sấm Hera/Zeus & Thái Dương Prometheus cùng xoay quanh người Big Mom!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Hợp Thể Tam Linh Vật · Maser Cannon & Misery',
        shortLabel: 'Tam Linh Hợp Kích',
        formTier: 'SSS',
        hpPreview: 2880,
        hpBonusLabel: '+78% HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 HỎA LÔI NỮ ĐẾ',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/bigmom_soul.jpg',
        combatHighlight: 'Hợp nhất Lửa Mặt Trời + Mây Sấm Sét + Kiếm Napoleon phóng tia nhiệt điện Maser Cannon!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Heavenly Bonbons & Lôi Vân Tenjin',
        effectSummary: 'Prometheus khạc mưa cầu lửa trong khi mây Hera/Zeus giáng sấm sét vây kín quanh thân.',
        damageTag: '330 ST · Lửa & Sét 3D',
        accentHex: '#f59e0b',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Uy Quốc: Ikoku Sovereignty',
        effectSummary: 'Vung đại đao Napoleon bọc Haki phóng trụ xung kích khổng lồ xuyên thẳng võ đài.',
        damageTag: '355 ST · Phá Khiên',
        accentHex: '#ec4899',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Maser Saber & Hợp Thể Misery',
        effectSummary: 'Tam linh vật Prometheus, Hera và Napoleon hợp thể giáng tia laser hỏa-lôi hủy diệt.',
        damageTag: '570 ST · Tuyệt Kỹ Linh Vật',
        accentHex: '#22d3ee',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Cognac Hỏa Đao & Lôi Chưởng',
        effectSummary: 'Chuỗi chém lửa Napoleon xen kẽ sấm sét từ đám mây linh hồn bay quanh người.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Rút Hồn Soru Soru Nối Đập Mặt Trời',
        effectSummary: 'Áp chế tinh thần mục tiêu rồi gọi Prometheus nện nổ văng từ trên cao.',
        damageTag: 'Cancel Hỏa Bạo',
        accentHex: '#f43f5e',
      },
    ],
  },

  // 6. Silvers Rayleigh — Vua Bóng Tối
  {
    id: 'rayleigh_dark',
    inGameFighterId: 'rayleigh_dark',
    name: 'Silvers Rayleigh',
    subtitle: 'Vua Bóng Tối',
    fullTitle: 'Silvers Rayleigh — Vua Bóng Tối',
    tier: 'SSS+',
    portrait: '/assets/portraits/rayleigh_dark.jpg',
    bountyText: '฿ Huyền Thoại Băng Roger',
    eraBadge: 'Quần Đảo Sabaody · Cánh Tay Phải Vua Hải Tặc',
    factionTags: ['sss_yonko'],
    accentHex: '#94a3b8',
    secondaryHex: '#fbbf24',
    unlockTag: 'Bậc Thầy Tam Sắc Haki Thuần Khiết (Không Trái Ác Quỷ)',
    lore:
      'Phó thuyền trưởng huyền thoại của băng Hải Tặc Roger — người chặn đứng tia sáng Đô Đốc Kizaru chỉ bằng một nhát kiếm và bơi xuyên Vành Đai Tĩnh Lặng! Tinh hoa kiếm thuật kết hợp Haki Vũ Trang Phát Kình nội phá từ bên trong.',
    formsChainText:
      'Kiếm Thuật Sabaody -> Tam Sắc Haki Cực Đại -> Bá Vương Thời Đỉnh Cao',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Kiếm Thuật Sabaody Điềm Tĩnh',
        shortLabel: 'Kiếm Sabaody',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 KIẾM Ý TĨNH LẶNG',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/rayleigh_dark.jpg',
        combatHighlight: 'Phản kiếm tốc độ ánh sáng, không sợ nước biển hay hiệu ứng khóa Trái Ác Quỷ.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Haki Phát Kình Nội Phá (Ryuo)',
        shortLabel: 'Phát Kình Nội Phá',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 HAKI HOÀNG KIM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/rayleigh_dark.jpg',
        combatHighlight: 'Chưởng Haki không chạm thổi bay giáp cứng và phá vòng cổ nổ tức khắc.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Tam Sắc Haki Cực Đại',
        shortLabel: 'Tam Sắc Haki',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/rayleigh_dark.jpg',
        combatHighlight: 'Tỏa áp lực Minh Vương làm chậm chuyển động đối thủ và tăng +35% tỉ lệ chí mạng.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Minh Vương Thời Đỉnh Cao (Prime)',
        shortLabel: 'Bá Vương Đỉnh Cao',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 HUYỀN THOẠI ROGER',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/rayleigh_dark.jpg',
        combatHighlight: 'Tái hiện khí phách thời trẻ sát cánh cùng Gol D. Roger chinh phục Đại Hải Trình!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Minh Vương Trảm Cắt Ánh Sáng',
        effectSummary: 'Lướt chém chéo siêu tốc chặn đứng mọi đòn bắn xa và phản công tức thì.',
        damageTag: '315 ST · Phản Đòn',
        accentHex: '#e2e8f0',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Song Chưởng Haki Nội Phá',
        effectSummary: 'Phóng luồng Haki Vũ Trang cấp cao xuyên qua lá chắn gây sát thương chuẩn.',
        damageTag: '300 ST · Sát Thương Chuẩn',
        accentHex: '#fbbf24',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Bá Vương Áp Chế: Minh Giới Nhất Kiếm',
        effectSummary: 'Giải phóng trường Haki Bá Vương làm tê liệt không gian rồi rút kiếm kết liễu.',
        damageTag: '530 ST · Không Thể Đỡ',
        accentHex: '#38bdf8',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Kiếm Pháp Minh Vương',
        effectSummary: 'Đường kiếm thanh thoát nối liền chưởng Haki đẩy lùi chính xác từng khung hình.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#94a3b8',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Bước Lướt Sabaody Hất Kiếm',
        effectSummary: 'Vòng ra sau lưng đối thủ sau nhịp chém thứ 2 để mở chuỗi không chiến.',
        damageTag: 'Cancel Vòng Lưng',
        accentHex: '#a855f7',
      },
    ],
  },

  // 6. Marshall D. Teach — Tứ Hoàng Râu Đen
  {
    id: 'blackbeard_dark',
    inGameFighterId: 'blackbeard_dark',
    name: 'Marshall D. Teach',
    subtitle: 'Tứ Hoàng Râu Đen',
    fullTitle: 'Marshall D. Teach — Tứ Hoàng Râu Đen',
    tier: 'SSS+',
    portrait: '/assets/portraits/blackbeard_dark.jpg',
    bountyText: '฿ 3,996,000,000',
    eraBadge: 'Đảo Hải Tặc Hachinosu · Kẻ Phá Luật Lịch Sử',
    factionTags: ['sss_yonko', 'marine_warlord'],
    accentHex: '#7c3aed',
    secondaryHex: '#f8fafc',
    unlockTag: 'Kẻ Duy Nhất Sở Hữu Song Trái Ác Quỷ Cùng Lúc',
    lore:
      'Kẻ duy nhất trong lịch sử nắm giữ hai năng lực kinh hoàng nhất thế giới: tay phải tạo hố đen Yami Yami hút chửng và vô hiệu hóa năng lực địch, tay trái đấm vỡ không trung bằng chấn động Gura Gura hủy diệt thế giới!',
    formsChainText:
      'Yami Yami Hắc Ám -> Song Trái Ác Quỷ Yami + Gura Chấn Động',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Yami Yami Hắc Ám Hút Năng Lực',
        shortLabel: 'Yami Hắc Ám',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 VỰC THẲM ĐEN',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/blackbeard_dark.jpg',
        combatHighlight: 'Trải thảm bóng tối Black Hole dưới chân và kéo hút mục tiêu bằng Kurouzu.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Khóa Năng Lực Trái Ác Quỷ',
        shortLabel: 'Vô Hiệu Hóa',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 HẮC GIÁP THÂU TÓM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/blackbeard_dark.jpg',
        combatHighlight: 'Chộp cổ đối thủ khóa hồi chiêu kỹ năng trong 2.5s và cướp thanh Nộ!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Song Trái Ác Quỷ: Yami + Gura',
        shortLabel: 'Song Trái Yami+Gura',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/blackbeard_dark.jpg',
        combatHighlight: 'Tay phải hút sát vào tầm gần, tay trái nện vỡ kính không trung cực mạnh!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Kỷ Nguyên Hỗn Mang Hachinosu',
        shortLabel: 'Chấn Động Diệt Thế',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 SONG QUẢ TỐI THƯỢNG',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/blackbeard_dark.jpg',
        combatHighlight: 'Bùng nổ đồng thời cầu tối Liberation và địa chấn nghiêng đảo toàn màn hình!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Kurouzu: Xoáy Hút Bóng Tối',
        effectSummary: 'Lực hấp dẫn hắc ám cưỡng chế kéo đối thủ từ xa về ngay trước nắm đấm.',
        damageTag: '280 ST · Hút Cưỡng Chế',
        accentHex: '#7c3aed',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Gura Quake Shatter: Nứt Vỡ Không Trung',
        effectSummary: 'Đấm nứt không khí tạo sóng xung kích trắng xóa xuyên thủng mọi đòn đỡ.',
        damageTag: '355 ST · Phá Giáp',
        accentHex: '#e2e8f0',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Zehahaha: Nhật Thực & Đại Địa Chấn',
        effectSummary: 'Nhấn chìm sàn đấu trong hố đen rồi giáng cú đấm chấn động kép kết liễu.',
        damageTag: '565 ST · Song Tuyệt Kỹ',
        accentHex: '#a855f7',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Hắc Trảo & Chấn Quyền',
        effectSummary: 'Xen kẽ đòn hút bóng tối và đấm địa chấn khiến đối thủ không thể thoát góc.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Hút Tối Nối Đấm Vỡ Kính',
        effectSummary: 'Chuỗi thương hiệu của Teach: kéo sát mục tiêu rồi nện văng tới mép vực.',
        damageTag: 'Cancel Sát Thương Cao',
        accentHex: '#22d3ee',
      },
    ],
  },

  // 7. Shanks Tóc Đỏ — Bá Vương Haki
  {
    id: 'shanks_crimson',
    inGameFighterId: 'shanks_crimson',
    name: 'Shanks Tóc Đỏ',
    subtitle: 'Bá Vương Haki',
    fullTitle: 'Shanks Tóc Đỏ — Bá Vương Haki',
    tier: 'SSS+',
    portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    bountyText: '฿ 4,048,900,000',
    eraBadge: 'Tứ Hoàng Đương Đại · Kẻ Sát Haki Quan Sát',
    factionTags: ['sss_yonko'],
    accentHex: '#dc2626',
    secondaryHex: '#fbbf24',
    unlockTag: 'Đỉnh Cao Haki Bá Vương Đỏ Thẫm · Kamusari Nhất Kích',
    lore:
      'Người đàn ông trao lại chiếc Mũ Rơm cho Luffy và một mình chấm dứt đại chiến Marineford! Thanh danh kiếm Gryphon quấn chớp đen-đỏ Bá Vương dày đặc, thấu thị trước 10 giây tương lai và tung nhát chém Thần Tị Kamusari hạ gục Siêu Tân Tinh trong một chiêu.',
    formsChainText: 'Kiếm Khách Tứ Hoàng -> Thần Tị Kamusari',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Kiếm Khách Tứ Hoàng Gryphon',
        shortLabel: 'Gryphon Kiếm',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 HỒNG PHONG KIẾM',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
        combatHighlight: 'Tốc độ rút kiếm chớp nhoáng và Haki Quan Sát nhìn thấu đòn đánh địch.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Haki Sấm Đỏ Viễn Chinh (Wi-Fi Haki)',
        shortLabel: 'Haki Sấm Đỏ',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 BÁ KHÍ HOÀNG KIM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
        combatHighlight: 'Phóng luồng chớp Bá Vương xuyên toàn bản đồ ép đối thủ khựng cứng từ xa!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Sát Haki Quan Sát · Tương Lai 10 Giây',
        shortLabel: 'Thấu Thị 10 Giây',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
        combatHighlight: 'Xóa bỏ khả năng né hoàn hảo của đối phương, mọi nhát chém đều mang tia chớp đen!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Chân Truyền Thần Tị Kamusari',
        shortLabel: 'Thần Tị Kamusari',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 BÁ VƯƠNG ĐỎ THẪM',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
        combatHighlight: 'Bật phóng vạn dặm qua mặt biển tung tuyệt kỹ chân truyền của Vua Hải Tặc!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Gryphon Hồng Liên Trảm',
        effectSummary: 'Kiếm khí lưỡi liềm đỏ rực bay xuyên vật cản với tốc độ cực cao.',
        damageTag: '330 ST · Xuyên Thấu',
        accentHex: '#dc2626',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Uy Áp Bá Vương Xé Toạc Bầu Trời',
        effectSummary: 'Nổ xung kích Haki quanh thân hất văng kẻ địch đang lao vào combo.',
        damageTag: '295 ST · Giải Vây & Choáng',
        accentHex: '#f59e0b',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Thần Tị: Kamusari Nhất Kích',
        effectSummary: 'Lao chớp nhoáng xuyên mục tiêu kèm rồng sét Bá Vương nổ chậm hủy diệt.',
        damageTag: '580 ST · Chí Mạng Tuyệt Đối',
        accentHex: '#ef4444',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Đơn Thủ Thần Kiếm',
        effectSummary: 'Chuỗi chém một tay tốc độ thần sầu tích đầy thanh Nộ trong nháy mắt.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Ảnh Bộ Bá Vương Đột Kích',
        effectSummary: 'Lướt xuyên bóng tối ngay sau nhát thứ 2 để chém hất đối phương lên trời.',
        damageTag: 'Cancel Tốc Biến',
        accentHex: '#f43f5e',
      },
    ],
  },

  // 8. Gol D. Roger — Vua Hải Tặc
  {
    id: 'roger_king',
    inGameFighterId: 'roger_king',
    name: 'Gol D. Roger',
    subtitle: 'Vua Hải Tặc',
    fullTitle: 'Gol D. Roger — Vua Hải Tặc',
    tier: 'SSS+',
    portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
    bountyText: '฿ 5,564,800,000',
    eraBadge: 'Đỉnh Cao Lịch Sử Hải Tặc · Laugh Tale',
    factionTags: ['sss_yonko'],
    accentHex: '#eab308',
    secondaryHex: '#dc2626',
    unlockTag: 'Mức Truy Nã Cao Nhất Lịch Sử · Đỉnh Phong Vô Song',
    lore:
      'Giàu có, danh vọng, quyền lực — người đàn ông nắm giữ tất cả mọi thứ trên thế gian! Không cần bất kỳ Trái Ác Quỷ nào, chỉ riêng thanh Cực Phẩm Đại Bảo Kiếm Ace bọc Haki Bá Vương của Roger đã đủ khuất phục toàn bộ Đại Hải Trình.',
    formsChainText: 'Huyền Thoại Đại Hải Trình -> Bá Vương Tối Thượng Ace',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Thuyền Trưởng Tàu Oro Jackson',
        shortLabel: 'Huyền Thoại',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 KHÍ PHÁCH ĐẾ VƯƠNG',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        combatHighlight: 'Mỗi đòn vung thanh Ace đều phóng tia sét vàng-đen không chạm mặt kiếm.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Va Chạm Không Chạm · Xé Đôi Tầng Mây',
        shortLabel: 'Xé Đôi Bầu Trời',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 HOÀNG KIM ĐẾ GIÁP',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        combatHighlight: 'Kịch chiến ngang ngửa Râu Trắng — tăng mạnh tốc độ di chuyển và xuyên giáp!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Cực Phẩm Đại Bảo Kiếm Ace Thức Tỉnh',
        shortLabel: 'Bảo Kiếm Ace',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        combatHighlight: 'Hào quang hoàng kim rực cháy quanh lưỡi đao, miễn nhiễm hoàn toàn trạng thái khựng nhẹ.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Vua Hải Tặc · Bá Vương Tối Thượng',
        shortLabel: 'Vua Hải Tặc',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 KHO BÁU ONE PIECE',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        combatHighlight: 'Mở đại kỷ nguyên hải tặc — Kamusari nguyên bản đánh bay mọi vật cản trên sân!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Kamusari Nguyên Bản (Thần Tị)',
        effectSummary: 'Nhát vung kiếm cười sảng khoái thổi bay Kozuki Oden xuyên hàng cây đại thụ!',
        damageTag: '350 ST · Hất Văng Xa',
        accentHex: '#eab308',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'God Valley Liên Minh Phá Trận',
        effectSummary: 'Đột kích tầm trung bọc lửa vàng-đen đập tan mọi kỹ năng phòng ngự.',
        damageTag: '340 ST · Phá Khiên 100%',
        accentHex: '#ef4444',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Laugh Tale: Kỷ Nguyên Hải Tặc Bùng Nổ',
        effectSummary: 'Tụ toàn bộ Haki Bá Vương đỉnh cao giáng đòn chém chéo rạn nứt cả bầu trời.',
        damageTag: '600 ST · Tối Thượng',
        accentHex: '#fde047',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Hải Vương Đại Đao',
        effectSummary: 'Chuỗi 7 đòn vung thanh Ace uy dũng kèm chớp Bá Vương nổ liên hoàn.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#f59e0b',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Chấn Kiếm Không Chạm Hất Bổng',
        effectSummary: 'Phóng kình lực không chạm từ mũi kiếm đẩy đối thủ lơ lửng giữa không trung.',
        damageTag: 'Cancel Không Chạm',
        accentHex: '#22d3ee',
      },
    ],
  },

  // 9. Charlotte Katakuri — Tư Lệnh Ngọt
  {
    id: 'katakuri_mochi',
    inGameFighterId: 'katakuri_mochi',
    name: 'Charlotte Katakuri',
    subtitle: 'Tư Lệnh Ngọt',
    fullTitle: 'Charlotte Katakuri — Tư Lệnh Ngọt',
    tier: 'SS',
    portrait: '/assets/portraits/katakuri_mochi.jpg',
    bountyText: '฿ 1,057,000,000',
    eraBadge: 'Thế Giới Gương · Chiến Binh Bất Bại Totto Land',
    factionTags: ['sss_yonko'],
    accentHex: '#ec4899',
    secondaryHex: '#a855f7',
    unlockTag: 'Chuyên Gia Thấu Thị Tương Lai & Paramecia Thức Tỉnh',
    lore:
      'Người đàn ông có tấm lưng chưa từng chạm đất của băng Tứ Hoàng Big Mom! Kết hợp Haki Quan Sát thấu thị tương lai để tự tách cơ thể Mochi né đòn như hệ Logia, xoay thương tam xoa Mogura và triệu hồi vòng bánh Muso Donuts từ hư không.',
    formsChainText:
      'Thấu Thị Tương Lai -> Mochi Thức Tỉnh -> Muso Donuts & Zangiri Mochi',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Thấu Thị Tương Lai & Thương Mogura',
        shortLabel: 'Thấu Thị Tương Lai',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 THẤU THỊ NHÃN',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/katakuri_mochi.jpg',
        combatHighlight: 'Biến đổi hình dạng cơ thể Mochi để tránh đòn đánh ngay trước khi trúng đích.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Mochi Paramecia Thức Tỉnh',
        shortLabel: 'Mochi Thức Tỉnh',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 GIÁP MOCHI CỨNG',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/katakuri_mochi.jpg',
        combatHighlight: 'Hóa mặt sàn Thế Giới Gương thành biển Mochi trói chân và giảm tốc mục tiêu.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Trận Đồ Muso Donuts Lơ Lửng',
        shortLabel: 'Muso Donuts',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/katakuri_mochi.jpg',
        combatHighlight: 'Nắm đấm khổng lồ bọc Haki Vũ Trang góc cạnh phóng ra từ nhiều cổng Donuts!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Quyết Đấu Danh Dự · Zangiri Mochi',
        shortLabel: 'Zangiri Mochi',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 BÁ VƯƠNG ĐỐI ĐẦU',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/katakuri_mochi.jpg',
        combatHighlight: 'Tháo khăn choàng chiến đấu công bằng — lăn bánh xe gai bọc Bá Vương nghiền nát đối thủ!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Kaku Mochi: Thiết Quyền Góc Cạnh',
        effectSummary: 'Nén Mochi siêu cứng bọc Haki làm tê buốt cả hai nắm đấm của đối phương.',
        damageTag: '295 ST · Xuyên Đỡ',
        accentHex: '#ec4899',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Chikara Mochi: Song Quyền Donuts',
        effectSummary: 'Mở hai cổng không gian kẹp nát kẻ địch từ hai phía trái phải cùng lúc.',
        damageTag: '310 ST · Gọng Kìm',
        accentHex: '#a855f7',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Zangiri Mochi Thực Chiến Tối Đa',
        effectSummary: 'Hóa vòng gai tốc độ cực đại cuộn dính mục tiêu rồi đập lún sâu xuống sàn.',
        damageTag: '510 ST · Giữ Chặt & Đập',
        accentHex: '#f43f5e',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Mưa Đâm Thương Mogura',
        effectSummary: 'Đòn đâm xoáy Mochi Tsuki tầm trung liên hoàn ép sát vách gương.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Né Tương Lai Phản Kích Mochi',
        effectSummary: 'Tách thân né đòn phản công và trói dính chân địch tại chỗ.',
        damageTag: 'Cancel Trói Chân',
        accentHex: '#38bdf8',
      },
    ],
  },

  // 10. Chúa Trời Enel — 200 Triệu Volt
  {
    id: 'enel_god',
    inGameFighterId: 'enel_god',
    name: 'Chúa Trời Enel',
    subtitle: '200 Triệu Volt',
    fullTitle: 'Chúa Trời Enel — 200 Triệu Volt',
    tier: 'SS',
    portrait: '/assets/portraits/enel_god.jpg',
    bountyText: '฿ 500,000,000+ (Ước Định Biển Xanh)',
    eraBadge: 'Đảo Trên Trời Skypiea · Thượng Đế Sấm Sét',
    factionTags: ['marine_warlord'],
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    unlockTag: 'Trái Ác Quỷ Goro Goro Bất Khả Chiến Bại Tầm Xa',
    lore:
      'Kẻ tự xưng Chúa Trời cai trị Upper Yard trên độ cao 10,000 mét! Trái Logia Sấm Sét Goro Goro cho phép Enel dịch chuyển tốc độ điện quang, kết hợp sóng tâm linh Mantra bao trùm toàn đảo và hóa Lôi Thần Amaru 200 triệu Volt.',
    formsChainText:
      'Goro Goro Lôi Thần -> Raigo Diệt Đảo -> Lôi Thần Khổng Lồ Amaru',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Goro Goro Điện Quang & Mantra',
        shortLabel: 'Goro Lôi Thần',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 ĐIỆN THẾ 30M VOLT',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/enel_god.jpg',
        combatHighlight: 'Gõ trống Tomoe sau lưng gọi Lôi Điểu Hino và Lôi Thú Kiten phóng xuyên sân.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Phán Quyết Của Thần: El Thor',
        shortLabel: 'El Thor 100M Volt',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 LÔI GIÁP HOÀNG KIM',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/enel_god.jpg',
        combatHighlight: 'Cột phán quyết ánh sáng giáng thẳng từ tầng mây xuống đầu mục tiêu dù ở góc nào!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Cầu Mây Tích Điện Raigo Diệt Đảo',
        shortLabel: 'Raigo Diệt Đảo',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU LÔI ĐẾ',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/enel_god.jpg',
        combatHighlight: 'Tụ mây đen phương thuyền Maxim bao phủ bầu trời, giật sét dây chuyền liên tục.',
      },
      {
        step: 4,
        hotkey: '4',
        formName: '200 Triệu Volt · Lôi Thần Amaru',
        shortLabel: 'Lôi Thần Amaru',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 LÔI THẦN 200M VOLT',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/enel_god.jpg',
        combatHighlight: 'Hóa thân thành đại tượng Lôi Thần khổng lồ bằng điện năng nguyên chất!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'El Thor: Cột Sét Phán Quyết',
        effectSummary: 'Giáng đại trụ lôi điện từ thiên không gây tê liệt và sát thương diện rộng.',
        damageTag: '310 ST · Thiên Lôi Tầm Xa',
        accentHex: '#38bdf8',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: '60 Triệu Volt: Julungul Lôi Long',
        effectSummary: 'Gõ trống triệu hồi rồng sấm uốn lượn truy đuổi mục tiêu trên khắp bản đồ.',
        damageTag: '295 ST · Rồng Sét Đuổi',
        accentHex: '#facc15',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: '200,000,000V Amaru & Raigo',
        effectSummary: 'Thả quả cầu mây sét khổng lồ xóa sổ khu vực giao tranh bằng 200 triệu Volt.',
        damageTag: '535 ST · Hủy Diệt Diện Rộng',
        accentHex: '#22d3ee',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Hoàng Kim Quyền Trượng',
        effectSummary: 'Quét trượng vàng Nonosama nung nóng kết hợp dịch chuyển tia chớp lắt léo.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fde047',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Hóa Sét Dịch Chuyển Giật Ngược',
        effectSummary: 'Hóa thành tia sét xuyên qua cơ thể địch rồi nổ điện 30 triệu Volt sau lưng.',
        damageTag: 'Cancel Dịch Chuyển',
        accentHex: '#67e8f9',
      },
    ],
  },

  // 11. Đô Đốc Fujitora — Trọng Lực Tím
  {
    id: 'fujitora_gravity',
    inGameFighterId: 'fujitora_gravity',
    name: 'Đô Đốc Fujitora',
    subtitle: 'Trọng Lực Tím',
    fullTitle: 'Đô Đốc Fujitora — Trọng Lực Tím',
    tier: 'SS',
    portrait: '/assets/portraits/fujitora_gravity.jpg',
    bountyText: 'Đô Đốc Tổng Bộ (3 Tỷ Cross Guild)',
    eraBadge: 'Tổng Bộ Hải Quân Tân Thế Giới · Dressrosa',
    factionTags: ['marine_warlord'],
    accentHex: '#8b5cf6',
    secondaryHex: '#c084fc',
    unlockTag: 'Kiếm Sĩ Mù Nhân Nghĩa · Triệu Hồi Thiên Thạch Vũ Trụ',
    lore:
      'Đô Đốc Issho tự hủy đôi mắt để không phải nhìn thấy sự mục ruỗng của thế gian! Rút thanh Cực Phẩm Đại Bảo Kiếm Yakuza Kasen điều khiển Trái Trọng Lực Zushi Zushi đè bẹp mặt đất hoặc kéo thiên thạch rực lửa từ tầng bình lưu giáng xuống.',
    formsChainText:
      'Trọng Đao -> Thiên Thạch Địa Ngục -> Ferocious Tiger',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Trọng Đao Cư Hợp Trảm (Iai)',
        shortLabel: 'Trọng Đao',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 TRỌNG LỰC TRẤN ĐỊA',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/fujitora_gravity.jpg',
        combatHighlight: 'Tạo vùng trọng lực tím ghìm chặt bước nhảy và tốc độ lướt của đối phương.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Thiên Thạch Địa Ngục Giáng Trần',
        shortLabel: 'Thiên Thạch',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 GIÁP CÔNG LÝ NHÂN TỪ',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/fujitora_gravity.jpg',
        combatHighlight: 'Kéo liên tiếp thiên thạch bốc cháy từ ngoài vũ trụ nện nổ tung chướng ngại vật!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Moko: Mãnh Hổ Trọng Lực Ngang',
        shortLabel: 'Ferocious Tiger',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU ĐÔ ĐỐC',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/fujitora_gravity.jpg',
        combatHighlight: 'Phóng sóng trọng lực ngang Ferocious Tiger nghiền nát cả vách đá Dressrosa!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Nhấc Bổng Toàn Bộ Đống Đổ Nát Bầu Trời',
        shortLabel: 'Vạn Tượng Thiên Thạch',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 ĐẠI ĐÔ ĐỐC TỬ HỔ',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/fujitora_gravity.jpg',
        combatHighlight: 'Nâng hàng vạn tấn đá vỡ của cả hòn đảo lên không trung rồi úp sập xuống đối thủ!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Jigoku Tabi: Địa Ngục Vạn Cân',
        effectSummary: 'Nhấn chìm đối thủ xuống hố sâu trọng lực làm choáng và giảm 40% tốc chạy.',
        damageTag: '285 ST · Đè Trọng Lực',
        accentHex: '#8b5cf6',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Juriki: Moko (Mãnh Hổ Ngang)',
        effectSummary: 'Rút kiếm phóng xung lực tím khổng lồ đẩy văng mục tiêu thẳng ra khỏi võ đài.',
        damageTag: '325 ST · Siêu Đẩy Văng',
        accentHex: '#c084fc',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Mưa Thiên Thạch Hủy Diệt Hạm Đội',
        effectSummary: 'Triệu hồi đại thiên thạch lửa bao phủ vùng rộng kèm dư chấn trọng lực.',
        damageTag: '545 ST · Thiên Thạch Lửa',
        accentHex: '#f97316',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Trượng Kiếm Yakuza Kasen',
        effectSummary: 'Chuỗi rút kiếm - tra vỏ chuẩn xác kết hợp vòng xoáy phản trọng lực.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#a855f7',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Đảo Trọng Lực Nhấc Bổng',
        effectSummary: 'Làm mất trọng lực dưới chân địch khiến họ lơ lửng không thể đỡ đòn.',
        damageTag: 'Cancel Phản Trọng Lực',
        accentHex: '#38bdf8',
      },
    ],
  },

  // 12. Thủy Sư Đô Đốc Sengoku — Đại Phật Vàng
  {
    id: 'sengoku_buddha',
    inGameFighterId: 'sengoku_buddha',
    name: 'Thủy Sư Đô Đốc Sengoku',
    subtitle: 'Đại Phật Vàng',
    fullTitle: 'Thủy Sư Đô Đốc Sengoku — Đại Phật Vàng',
    tier: 'SSS',
    portrait: '/assets/portraits/sengoku_buddha.jpg',
    bountyText: 'Nguyên Soái Tối Cao Hải Quân',
    eraBadge: 'Tổng Bộ Marineford · Trí Tướng Thời Đại Cũ',
    factionTags: ['marine_warlord', 'sss_yonko'],
    accentHex: '#fbbf24',
    secondaryHex: '#fef08a',
    unlockTag: 'Zoan Thần Thoại Đại Phật Hoàng Kim & Sóng Xung Kích Chưởng',
    lore:
      'Vị Nguyên Soái thống lĩnh toàn quân tại Marineford, từng cùng Garp săn đuổi Roger và Râu Trắng suốt nhiều thập kỷ! Sở hữu Trái Zoan Thần Thoại Hito Hito no Mi, Model: Daibutsu hóa thân thành pho tượng Đại Phật Vàng khổng lồ phát chưởng chấn động vàng rực.',
    formsChainText: 'Thủy Sư Đô Đốc -> Đại Phật Hoàng Kim Daibutsu',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Thủy Sư Đô Đốc Trí Tướng',
        shortLabel: 'Thủy Sư Đô Đốc',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 CHÍNH NGHĨA TRỊ VÌ',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/sengoku_buddha.jpg',
        combatHighlight: 'Sở hữu đầy đủ Tam Sắc Haki của bậc thống soái Hải Quân cùng phòng thủ vững chãi.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Kim Thân Hộ Thể Bá Vương',
        shortLabel: 'Kim Thân Haki',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 KIM CƯƠNG BẤT HOẠI',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/sengoku_buddha.jpg',
        combatHighlight: 'Tỏa hào quang vàng giảm 25% sát thương nhận vào và phản chấn đòn cận chiến.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Đại Phật Hoàng Kim Daibutsu',
        shortLabel: 'Đại Phật Vàng',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU ĐẠI PHẬT',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/sengoku_buddha.jpg',
        combatHighlight: 'Biến hình pho tượng Phật Vàng sừng sững che rợp đài xử tử với siêu giáp hạng nặng!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Như Lai Thần Chưởng Trấn Marineford',
        shortLabel: 'Phật Quang Cực Đại',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 ZOAN THẦN THOẠI',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/sengoku_buddha.jpg',
        combatHighlight: 'Chưởng xung kích hoàng kim đối chọi ngang ngửa chấn động Gura Gura của Râu Đen!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Daibutsu: Phật Quang Xung Kích Chưởng',
        effectSummary: 'Phóng luồng sóng chấn động vàng rực thổi bay toàn bộ đội hình địch phía trước.',
        damageTag: '340 ST · Xung Kích Rộng',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Chuông Vàng Hộ Pháp Bất Hoại',
        effectSummary: 'Tạo khiên kim thân hấp thụ sát thương rồi nổ văng kẻ địch xung quanh.',
        damageTag: '275 ST · Giáp Hấp Thụ',
        accentHex: '#fde047',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Thiên Thủ Đại Phật Trấn Hải Quân',
        effectSummary: 'Hóa Đại Phật cực đại giáng liên hoàn chưởng ấn hoàng kim làm rung chuyển cả vịnh biển.',
        damageTag: '550 ST · Tuyệt Kỹ Phật Tổ',
        accentHex: '#f59e0b',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Kim Cang Quyền Ấn',
        effectSummary: 'Chuỗi quyền chưởng đầm chắc phá thanh thể lực đỡ đòn cực nhanh.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#eab308',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Chưởng Ấn Hất Bổng Hoàng Kim',
        effectSummary: 'Ngắt đòn đấm bằng xung lực lòng bàn tay nâng bổng đối phương lên cao.',
        damageTag: 'Cancel Xung Kích',
        accentHex: '#22d3ee',
      },
    ],
  },

  // 13. Phó Đô Đốc Smoker — Thợ Săn Trắng
  {
    id: 'smoker_white',
    inGameFighterId: 'smoker_white',
    name: 'Phó Đô Đốc Smoker',
    subtitle: 'Thợ Săn Trắng',
    fullTitle: 'Phó Đô Đốc Smoker — Thợ Săn Trắng',
    tier: 'S',
    portrait: '/assets/portraits/smoker_white.jpg',
    bountyText: 'Chỉ Huy Căn Cứ G-5 Tân Thế Giới',
    eraBadge: 'Loguetown -> Alabasta -> Punk Hazard G-5',
    factionTags: ['marine_warlord'],
    accentHex: '#cbd5e1',
    secondaryHex: '#38bdf8',
    unlockTag: 'Khắc Tinh Người Ăn Trái Ác Quỷ Với Mũi Thập Thủ Đá Biển',
    lore:
      'Người lính Hải Quân quả cảm truy đuổi băng Mũ Rơm từ thị trấn khởi đầu Loguetown thẳng tiến vào Tân Thế Giới! Tay cầm Thập Thủ Nanashaku Jitte gắn Đá Biển ở đầu gậy khóa chặt năng lực Trái Ác Quỷ, kết hợp cơ thể khói Logia Moku Moku cơ động.',
    formsChainText:
      'Moku Moku Thập Thủ Đá Biển -> Bạch Yên Logia & Haki Vũ Trang',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Đại Tá Loguetown · Thập Thủ Đá Biển',
        shortLabel: 'Thập Thủ Đá Biển',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 KHẮC TINH ÁC QUỶ',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/smoker_white.jpg',
        combatHighlight: 'Đầu gậy Jitte gắn Đá Biển làm suy yếu sát thương đối thủ sở hữu Trái Ác Quỷ!',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'White Blow & Bạch Xà Trói Buộc',
        shortLabel: 'Bạch Xà Logia',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 KHÓI ĐẶC HỘ THỂ',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/smoker_white.jpg',
        combatHighlight: 'Phóng luồng khói đặc White Snake đuổi bắt và trói cứng mục tiêu giữa không trung.',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Phó Đô Đốc G-5 · Haki Vũ Trang Đen',
        shortLabel: 'G-5 Haki Đen',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU G-5',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/smoker_white.jpg',
        combatHighlight: 'Bọc Haki Vũ Trang lên cả nắm đấm khói phóng tên lửa lẫn thanh Thập Thủ!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Bão Bạch Yên White Launcher Cực Tốc',
        shortLabel: 'Bạch Yên Cực Tốc',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 THỢ SĂN TRẮNG',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/smoker_white.jpg',
        combatHighlight: 'Hóa cơn lốc khói trắng phản lực lao xuyên màn hình ghìm cổ kẻ địch xuống đất!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'White Launcher Đá Biển Đột Kích',
        effectSummary: 'Hóa tên lửa khói áp sát tức thì và chọc đầu gậy Đá Biển khóa năng lực địch.',
        damageTag: '280 ST · Khóa Kỹ Năng',
        accentHex: '#cbd5e1',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'White Vine: Lốc Xoáy Bạch Yên',
        effectSummary: 'Cuốn đối thủ vào cột khói đặc xoay tròn rồi quật mạnh xuống mặt sàn.',
        damageTag: '295 ST · Gom Mục Tiêu',
        accentHex: '#38bdf8',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'G-5 Công Lý Không Khoan Nhượng',
        effectSummary: 'Phủ mù tầm nhìn toàn khu vực bằng sương khói rồi tung liên hoàn Jitte Haki.',
        damageTag: '485 ST · Áp Chế Đá Biển',
        accentHex: '#94a3b8',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Thập Thủ & Quyền Khói',
        effectSummary: 'Tầm đánh trung bình cực kỳ an toàn nhờ cánh tay khói co giãn linh hoạt.',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#e2e8f0',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Hóa Khói Xuyên Thân Phản Trượng',
        effectSummary: 'Biến thân khói lướt xuyên đòn đánh địch và nện gậy từ phía sau.',
        damageTag: 'Cancel Logia Né Đòn',
        accentHex: '#22d3ee',
      },
    ],
  },

  // 14. Vua Bắn Tỉa Sogeking & Băng Mũ Rơm Trước Time-Skip
  {
    id: 'usopp_sogeking',
    inGameFighterId: 'usopp_sogeking',
    name: 'Vua Bắn Tỉa Sogeking',
    subtitle: 'Băng Mũ Rơm Trước Time-Skip',
    fullTitle: 'Vua Bắn Tỉa Sogeking & Băng Mũ Rơm Trước Time-Skip',
    tier: 'A–S',
    portrait: '/assets/portraits/usopp_sogeking.jpg',
    bountyText: '฿ 30,000,000 -> Huyền Thoại Enies Lobby',
    eraBadge: 'Water 7 · Enies Lobby · Thriller Bark · Sabaody',
    factionTags: ['strawhat_pre_ts'],
    accentHex: '#f59e0b',
    secondaryHex: '#22c55e',
    unlockTag: 'Quy Tụ Đủ 9 Thành Viên Kỷ Nguyên Vàng Trước Time-Skip!',
    lore:
      '"Đảo Xạ Thủ nằm ở ngay trong trái tim bạn!" Từ khoảnh khắc Sogeking đứng trên nóc Tháp Tư Pháp bắn cháy lá cờ Chính Phủ Thế Giới tuyên chiến vì Robin — bộ sưu tập Trước Time-Skip tái hiện trọn vẹn cả 9 thành viên Băng Mũ Rơm thời kỳ hoài niệm rực lửa nhất!',
    formsChainText:
      'Trọn Bộ 9 Thành Viên Trước Time-Skip: Luffy, Zoro, Sanji, Nami, Sogeking, Chopper, Robin, Franky, Brook',
    forms: [
      {
        step: 1,
        hotkey: '1',
        formName: 'Sogeking & Hoa Tiêu Bão Tố (Tầm Xa)',
        shortLabel: 'Sogeking / Nami',
        hpPreview: 1250,
        hpBonusLabel: 'Cơ Bản',
        hpLayerCount: 1,
        hpLayerBadge: '×1 ĐỘI HÌNH KHỞI ĐẦU',
        hpLayerTheme: 'emerald',
        armoredBrackets: false,
        portrait: '/assets/portraits/usopp_sogeking.jpg',
        combatHighlight: 'Ná khổng lồ Kabuto bắn Hỏa Điểu Tinh kết hợp sét Clima-Tact kiểm soát sân đấu.',
      },
      {
        step: 2,
        hotkey: '2',
        formName: 'Robin, Franky & Brook (Chiến Thuật)',
        shortLabel: 'Robin / Franky / Brook',
        hpPreview: 1625,
        hpBonusLabel: '+30% HP',
        hpLayerCount: 2,
        hpLayerBadge: '×2 ĐỒNG ĐỘI SÁT CÁNH',
        hpLayerTheme: 'golden',
        armoredBrackets: false,
        portrait: '/assets/portraits/franky_pre_ts.jpg',
        combatHighlight: 'Phối hợp Tag-Team 3 tướng: tay hoa khóa mục tiêu, pháo gió Cola & kiếm băng Yahazu Giri!',
      },
      {
        step: 3,
        hotkey: '3',
        formName: 'Đôi Cánh Quỷ: Zoro Asura & Sanji Diable',
        shortLabel: 'Zoro & Sanji Pre-TS',
        hpPreview: 2180,
        hpBonusLabel: '+50% HP',
        hpLayerCount: 3,
        hpLayerBadge: '×3 GIÁP MÁU BÁ VƯƠNG',
        hpLayerTheme: 'crimson_violet',
        armoredBrackets: true,
        portrait: '/assets/portraits/zoro_pre_ts.jpg',
        combatHighlight: 'Quỷ Khí Cửu Kiếm Asura và Ác Ma Cước Diable Jambe xuyên thủng Tekkai của CP9!',
      },
      {
        step: 4,
        hotkey: '4',
        formName: 'Chopper Monster Point & Cờ Tuyên Chiến',
        shortLabel: '9 Mũ Rơm Bùng Nổ',
        hpPreview: 2850,
        hpBonusLabel: '+75%+ HP',
        hpLayerCount: 4,
        hpLayerBadge: '×4 HUYỀN THOẠI ENIES LOBBY',
        hpLayerTheme: 'mythic_cyan',
        armoredBrackets: true,
        portrait: '/assets/portraits/chopper_pre_ts.jpg',
        combatHighlight: 'Hợp lực 9 thành viên trên nóc Tháp Tư Pháp — hỏa lực đồng đội đẩy sát thương lên đỉnh!',
      },
    ],
    keybindChips: [
      {
        keys: ['KeyJ'],
        slotType: 'custom_skill',
        moveName: 'Hissatsu: Hỏa Điểu Tinh (Firebird Star)',
        effectSummary: 'Phượng hoàng lửa bay vút từ ná Kabuto thiêu cháy mục tiêu ở mọi cự ly.',
        damageTag: '295 ST · Thiêu Đốt Xa',
        accentHex: '#f59e0b',
      },
      {
        keys: ['J', 'L'],
        slotType: 'custom_skill',
        moveName: 'Atlas Suisei & Bẫy Khói Liên Hoàn',
        effectSummary: 'Bắn chùm bốn ngôi sao nổ vây ép góc kèm bước nhảy lùi an toàn.',
        damageTag: '270 ST · Bẫy Chiến Thuật',
        accentHex: '#22c55e',
      },
      {
        keys: ['W+L'],
        slotType: 'custom_skill',
        moveName: 'Tuyên Chiến Enies Lobby: Hợp Kích Mũ Rơm',
        effectSummary: 'Gọi viện binh đồng đội Mũ Rơm dồn hỏa lực kết liễu rực rỡ chất anime.',
        damageTag: '505 ST · Hợp Kích 3 Tướng',
        accentHex: '#ef4444',
      },
      {
        keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
        slotType: 'combo_chain',
        moveName: '7 Nhịp Đạn Chì & Búa Tạ 10 Tấn',
        effectSummary: 'Chuỗi bắn tỉa tầm xa kết thúc bằng cú nện búa 10 tấn đầy bất ngờ!',
        damageTag: 'Combo 7 Nhịp',
        accentHex: '#fbbf24',
      },
      {
        keys: ['J', 'J', 'U'],
        slotType: 'combo_chain',
        moveName: 'Nhảy Lùi Bắn Đạn Nổ Hất Văng',
        effectSummary: 'Vừa lộn nhào giữ khoảng cách vừa găm đạn hỏa tiễn ngay dưới chân địch.',
        damageTag: 'Cancel Giữ Khoảng Cách',
        accentHex: '#38bdf8',
      },
    ],
    crewGallery: [...LANDING_PRE_TS_STRAWHAT_CREW],
  },
] as const;

/**
 * 11 Iconic Multi-World / One Piece Arc 3D Arenas built into Arena.ts.
 */
export const LANDING_ARENAS_LIST: readonly LandingArenaShowcaseItem[] = [
  {
    id: 'onigashima',
    nameVi: 'Đảo Đầu Lâu Onigashima',
    arcSubtitleVi: 'Arc Wano Quốc · Đỉnh Mái Vòm Quyết Chiến',
    hazardHighlightVi:
      'Sấm chớp Haki Bá Vương đỏ-đen giáng nổ vách đá sọ quỷ & khu vực mép vực Ring-Out biển động.',
    visualSignatureVi:
      'Trăng khuyết rực sáng trên hộp sọ khổng lồ cùng hàng trăm lồng đèn Lễ Hội Lửa bay lơ lửng.',
    weatherModeVi: 'Đêm Trăng Máu & Bão Haki',
    accentHex: '#ef4444',
    secondaryHex: '#a855f7',
  },
  {
    id: 'marineford',
    nameVi: 'Tổng Bộ Hải Quân Marineford',
    arcSubtitleVi: 'Arc Thượng Đỉnh Chiến Tranh · Vịnh Bán Nguyệt',
    hazardHighlightVi:
      'Mưa thiên thạch dung nham rực lửa & sóng thần chấn động nứt toạc quảng trường đá.',
    visualSignatureVi:
      'Đài xử tử lịch sử, đại pháo đài Chính Nghĩa uy nghiêm và chiến hạm bao vây ngoài khơi.',
    weatherModeVi: 'Hoàng Hôn Chiến Hỏa',
    accentHex: '#38bdf8',
    secondaryHex: '#f59e0b',
  },
  {
    id: 'enies_lobby',
    nameVi: 'Sảnh Tư Pháp Enies Lobby',
    arcSubtitleVi: 'Arc Đại Chiến CP9 · Đảo Không Bao Giờ Đêm',
    hazardHighlightVi:
      'Vực thác nước không đáy bao quanh 360° — đòn hất văng mạnh dễ tạo KO Ring-Out ngoạn mục!',
    visualSignatureVi:
      'Cổng Công Lý khổng lồ sừng sững giữa bầu trời nắng vĩnh cửu và màn sương bụi nước trắng xóa.',
    weatherModeVi: 'Ánh Dương Vĩnh Cửu',
    accentHex: '#f59e0b',
    secondaryHex: '#fde047',
  },
  {
    id: 'egghead_island',
    nameVi: 'Đảo Tương Lai Egghead',
    arcSubtitleVi: 'Arc Phòng Thí Nghiệm Vegapunk · Tầng Mây Labophase',
    hazardHighlightVi:
      'Vòng lưới laser phòng thủ Frontier Dome & xung năng lượng Hologram khuếch đại tốc độ giao tranh.',
    visualSignatureVi:
      'Kiến trúc khoa học viễn tưởng 500 năm tương lai với vòng Hologram Neon đa tầng xoay lơ lửng.',
    weatherModeVi: 'Hologram Neon Rực Sáng',
    accentHex: '#22d3ee',
    secondaryHex: '#ec4899',
  },
  {
    id: 'elbaf_yggdrasil',
    nameVi: 'Thánh Địa Chiến Binh Elbaf',
    arcSubtitleVi: 'Arc Vương Quốc Khổng Lồ · Cây Thế Giới Yggdrasil',
    hazardHighlightVi:
      'Tia sét cổ đại Ragnir phóng dọc rễ đại thụ & cột đá chiến binh Bắc Âu vỡ vụn khi va chạm mạnh.',
    visualSignatureVi:
      'Đại thụ thần thoại Yggdrasil cao chạm tầng mây kết nối bởi cầu vồng ánh sáng Bifrost hùng vĩ.',
    weatherModeVi: 'Cực Quang Thần Thoại',
    accentHex: '#a855f7',
    secondaryHex: '#facc15',
  },
  {
    id: 'skypiea_shandora',
    nameVi: 'Thành Phố Vàng Shandora — Skypiea',
    arcSubtitleVi: 'Arc Đảo Trên Trời · Biển Mây Trắng 10,000m',
    hazardHighlightVi:
      'Phương thuyền Maxim quay cánh quạt tụ mây tích điện giáng tia chớp El Thor xuống rìa mây.',
    visualSignatureVi:
      'Chuông Vàng Shandora cổ đại tỏa hào quang rực rỡ giữa đại dương mây bồng bềnh bất tận.',
    weatherModeVi: 'Thiên Không Hoàng Kim',
    accentHex: '#facc15',
    secondaryHex: '#38bdf8',
  },
  {
    id: 'impel_down',
    nameVi: 'Đại Ngục Đáy Biển Impel Down',
    arcSubtitleVi: 'Arc Đột Nhập Ngục Tối · Tầng 4 Hỏa Ngục Đỏ Rực',
    hazardHighlightVi:
      'Hồ huyết nham thạch sôi sục bao quanh sàn đấu sắt nung & cột khói nhiệt bốc cao.',
    visualSignatureVi:
      'Kiến trúc pháo đài ngục tù Đá Biển tăm tối rực sáng ánh lửa lò nung địa ngục.',
    weatherModeVi: 'Lò Nung Hỏa Ngục',
    accentHex: '#f97316',
    secondaryHex: '#dc2626',
  },
  {
    id: 'whole_cake_mirror',
    nameVi: 'Thế Giới Gương — Whole Cake Island',
    arcSubtitleVi: 'Arc Totto Land · Không Gian Phản Chiếu Của Brûlée',
    hazardHighlightVi:
      'Các tấm gương lơ lửng vỡ tan khi hứng đòn Siêu Cấp, khép góc nảy tường cực gắt cho combo dài.',
    visualSignatureVi:
      'Chiều không gian ma trận gương pha lê hồng-tím nơi Luffy Gear 4 Snakeman quyết chiến Katakuri.',
    weatherModeVi: 'Phản Quang Pha Lê Dị Giới',
    accentHex: '#ec4899',
    secondaryHex: '#c084fc',
  },
  {
    id: 'dressrosa',
    nameVi: 'Đấu Trường Corrida — Dressrosa',
    arcSubtitleVi: 'Arc Vương Quốc Đam Mê · Giải Đấu Tranh Trái Mera Mera',
    hazardHighlightVi:
      'Đàn Cá Đấu có sừng hung dữ nhảy vọt quanh hào nước & tơ Lồng Chim bao phủ bầu trời.',
    visualSignatureVi:
      'Khán đài La Mã cổ đại cuồng nhiệt ngập tràn cánh hoa hồng bay lượn trong gió nắng Địa Trung Hải.',
    weatherModeVi: 'Nắng Vàng & Mưa Hoa Hồng',
    accentHex: '#fb7185',
    secondaryHex: '#f59e0b',
  },
  {
    id: 'grandline',
    nameVi: 'Vịnh Hải Tặc Đại Hải Trình',
    arcSubtitleVi: 'Arc Khởi Hành Tân Thế Giới · Đảo Nhiệt Đới Tự Do',
    hazardHighlightVi:
      'Thùng thuốc súng, cột đá cổ có thể đập nát vật lý 3D và sóng biển cuộn trào quanh bờ đảo.',
    visualSignatureVi:
      'Chiến hạm hải tặc giương buồm bên thác nước ngọc bích, đàn hải âu bay lượn dưới ráng chiều.',
    weatherModeVi: 'Hoàng Hôn Đại Hải Trình',
    accentHex: '#10b981',
    secondaryHex: '#38bdf8',
  },
  {
    id: 'shibuya_neo',
    nameVi: 'Giao Lộ Ánh Sáng Neo-Shibuya',
    arcSubtitleVi: 'Đấu Trường Giao Thoa Đa Vũ Trụ · Jump Force Crossover',
    hazardHighlightVi:
      'Bão mưa sấm sét đô thị kèm cổng không gian nứt vỡ trên bầu trời đêm hiện đại.',
    visualSignatureVi:
      'Đại lộ tòa nhà chọc trời phủ kín bảng LED rực rỡ phản chiếu xuống mặt đường ướt mưa.',
    weatherModeVi: 'Đêm Mưa Neon Đa Vũ Trụ',
    accentHex: '#818cf8',
    secondaryHex: '#22d3ee',
  },
] as const;

/**
 * 10 Canon Companion Pets clearly contrasting Free Event-Grind Pets vs VIP/Mythic Pets (+ Starter Karoo).
 */
export const LANDING_PETS_SHOWCASE: readonly LandingPetShowcaseItem[] = [
  // Starter Gold Pet
  {
    id: 'pet_karoo',
    nameVi: 'Vịt Siêu Tốc Karoo',
    arcOriginVi: 'Vương Quốc Cát Alabasta',
    category: 'STARTER_FREE',
    categoryBadgeVi: 'Khởi Đầu Thân Thiện · Mua Bằng Vàng Cày Trận',
    rarity: 'RARE',
    rarityLabelVi: 'HIẾM',
    unlockConditionVi: '3,500 Vàng cày trận (Tân thủ mở cực nhanh)',
    buffSummaryVi: '+4% Tốc Độ Di Chuyển & +6% Vàng Trận',
    loreVi:
      'Đội trưởng Đội Vịt Siêu Tốc trung thành của Vivi, đội mũ len đốm chạy lon ton tiếp sức bên cạnh Thuyền Trưởng.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Nước Mát Oasis & Hạt Ngũ Cốc',
    accentHex: '#facc15',
    secondaryHex: '#38bdf8',
    isFreeGrind: true,
  },

  // 4 Event-Only Free Grind Pets
  {
    id: 'pet_kungfu_dugong',
    nameVi: 'Hải Cẩu Kung-Fu Dugong',
    arcOriginVi: 'Bờ Biển Võ Đường Alabasta',
    category: 'EVENT_GRIND_FREE',
    categoryBadgeVi: 'Sự Kiện Cày Chay Miễn Phí 100%',
    rarity: 'EPIC',
    rarityLabelVi: 'SỬ THI',
    unlockConditionVi: 'Thắng 3 Trận Đấu (Độc quyền Sự Kiện — Không bán KC!)',
    buffSummaryVi: '+6% Công Kích & +8% Phá Giáp',
    loreVi:
      'Đệ tử ruột bái Luffy làm sư phụ! Mang mai rùa lục bảo và tung quyền cước Haki cực sung mỗi khi chủ nhân ra đòn.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Thịt Hải Vương Nướng',
    accentHex: '#10b981',
    secondaryHex: '#ef4444',
    isFreeGrind: true,
  },
  {
    id: 'pet_laboon',
    nameVi: 'Cá Voi Laboon',
    arcOriginVi: 'Mũi Sinh Đôi Reverse Mountain',
    category: 'EVENT_GRIND_FREE',
    categoryBadgeVi: 'Sự Kiện Cày Chay Miễn Phí 100%',
    rarity: 'EPIC',
    rarityLabelVi: 'SỬ THI',
    unlockConditionVi: 'Điểm Danh Đủ 3 Ngày (Sự Kiện Lời Hứa Brook)',
    buffSummaryVi: '+140 Máu Tối Đa & +5% Giáp Phòng Thủ',
    loreVi:
      'Chú cá voi mang hình vẽ Mũ Rơm trên trán, giữ trọn lời hứa 50 năm với Brook và tăng độ trâu bò bền bỉ đầu trận.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Giai Điệu Binks no Sake',
    accentHex: '#38bdf8',
    secondaryHex: '#818cf8',
    isFreeGrind: true,
  },
  {
    id: 'pet_bepo',
    nameVi: 'Gấu Bepo',
    arcOriginVi: 'Hoa Tiêu Băng Heart · Đảo Zou',
    category: 'EVENT_GRIND_FREE',
    categoryBadgeVi: 'Sự Kiện Cày Chay Miễn Phí 100%',
    rarity: 'LEGENDARY',
    rarityLabelVi: 'HUYỀN THOẠI',
    unlockConditionVi: 'Mời 1 Đồng Đội hoặc Nhập Mã Liên Minh Hải Tặc',
    buffSummaryVi: '+8% Tỷ Lệ Chí Mạng & +12% ST Chí Mạng',
    loreVi:
      'Chiến binh tộc Mink mặc đồ bay cam của Law — vừa hay cúi đầu xin lỗi đáng yêu vừa tung cước Sulong chí mạng!',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Kem Đá Tuyết Bắc Cực',
    accentHex: '#f97316',
    secondaryHex: '#f8fafc',
    isFreeGrind: true,
  },
  {
    id: 'pet_denden_gold',
    nameVi: 'Ốc Sên Truyền Tin Vàng',
    arcOriginVi: 'Báu Vật Hoàng Kim Đại Hải Trình',
    category: 'EVENT_GRIND_FREE',
    categoryBadgeVi: 'Sự Kiện Cày Chay Miễn Phí 100%',
    rarity: 'LEGENDARY',
    rarityLabelVi: 'HUYỀN THOẠI',
    unlockConditionVi: 'Cày Hạng Đạt Truy Nã 30,000,000 Beri',
    buffSummaryVi: '+20% Vàng Trận & +12% Tốc Tích Nộ',
    loreVi:
      'Ốc sên đúc bằng vàng ròng nguyên khối phát sóng tài lộc Purupuru — bảo bối cày Vàng và sạc đầy 3 Thanh Nộ siêu tốc.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Lá Bắp Cải Ngọc Lục Bảo',
    accentHex: '#eab308',
    secondaryHex: '#fef08a',
    isFreeGrind: true,
  },

  // 5 VIP / Mythic Sanctuary Pets
  {
    id: 'pet_chopper_chibi',
    nameVi: 'Chopper Chibi',
    arcOriginVi: 'Vương Quốc Hoa Anh Đào Drum · Băng Mũ Rơm',
    category: 'VIP_MYTHIC',
    categoryBadgeVi: 'Đặc Quyền VIP 1+ / Tinh Linh Cao Cấp',
    rarity: 'LEGENDARY',
    rarityLabelVi: 'HUYỀN THOẠI',
    unlockConditionVi: 'Đặc Quyền VIP 1+ hoặc 480 Kim Cương',
    buffSummaryVi: 'Hồi +18 HP mỗi 3 giây trong trận & +180 Máu Tối Đa',
    loreVi:
      'Thần y kẹo bông gòn đội mũ hồng chữ X đi theo rải hoa anh đào Sakura hồi phục sinh lực liên tục suốt giao tranh.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Kẹo Bông Gòn Ngọt Lịm',
    accentHex: '#f472b6',
    secondaryHex: '#38bdf8',
    isFreeGrind: false,
  },
  {
    id: 'pet_zeus',
    nameVi: 'Mây Sét Zeus',
    arcOriginVi: 'Whole Cake Island · Bạn Đồng Hành Clima-Tact',
    category: 'VIP_MYTHIC',
    categoryBadgeVi: 'Thần Thú VIP 2+ / Thần Thoại',
    rarity: 'MYTHIC',
    rarityLabelVi: 'THẦN THOẠI',
    unlockConditionVi: 'Đặc Quyền VIP 2+ hoặc 880 Kim Cương',
    buffSummaryVi: '+12% Sát Thương Kỹ Năng & Giật Sét Hỗ Trợ',
    loreVi:
      'Đám mây linh hồn đội mũ lưỡi trai bay lượn quanh vai chủ nhân, phóng hồ quang sấm sét vạn vôn khuếch đại kỹ năng.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Trứng Mây Sấm Sét Nami',
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    isFreeGrind: false,
  },
  {
    id: 'pet_prometheus',
    nameVi: 'Mặt Trời Prometheus',
    arcOriginVi: 'Lãnh Địa Tứ Hoàng · Đỉnh Onigashima',
    category: 'VIP_MYTHIC',
    categoryBadgeVi: 'Thần Thú VIP 3+ / Thần Thoại',
    rarity: 'MYTHIC',
    rarityLabelVi: 'THẦN THOẠI',
    unlockConditionVi: 'Đặc Quyền VIP 3+ hoặc 1,280 Kim Cương',
    buffSummaryVi: '+15% Công Kích & Đòn Đánh Gây Thiêu Đốt',
    loreVi:
      'Tiểu thái dương rực cháy mang linh hồn Tứ Hoàng tỏa hào quang lửa bất diệt đốt cháy kẻ địch áp sát.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Ngọn Lửa Thái Dương',
    accentHex: '#f97316',
    secondaryHex: '#ef4444',
    isFreeGrind: false,
  },
  {
    id: 'pet_ragnir_squirrel',
    nameVi: 'Sóc Sấm Ragnir',
    arcOriginVi: 'Thánh Địa Elbaf · Cây Thế Giới Yggdrasil',
    category: 'VIP_MYTHIC',
    categoryBadgeVi: 'Sự Kiện Nạp Tích Lũy / VIP 4+',
    rarity: 'MYTHIC',
    rarityLabelVi: 'THẦN THOẠI',
    unlockConditionVi: 'Mốc Nạp Tích Lũy / VIP 4+ hoặc 1,880 Kim Cương',
    buffSummaryVi: '+18% ST Chí Mạng, +15% Hồi Nộ & +250 Máu Tối Đa',
    loreVi:
      'Thần thú sóc sấm sét tím-hoàng kim trên tán cây Yggdrasil ban phát tốc tích Nộ và bạo kích sấm rền.',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Hạt Dẻ Sấm Sét Yggdrasil',
    accentHex: '#a855f7',
    secondaryHex: '#facc15',
    isFreeGrind: false,
  },
  {
    id: 'pet_sunny_spirit',
    nameVi: 'Linh Hồn Tàu Sunny',
    arcOriginVi: 'Chiến Hạm Vua Hải Tặc Tương Lai · Tân Thế Giới',
    category: 'VIP_MYTHIC',
    categoryBadgeVi: 'Thần Thú Tối Thượng VIP 5+',
    rarity: 'MYTHIC',
    rarityLabelVi: 'THẦN THOẠI',
    unlockConditionVi: 'Đặc Quyền VIP 5+ hoặc 2,680 Kim Cương',
    buffSummaryVi: '+350 Máu Tối Đa, +16% Toàn Bộ ST & +30% Truy Nã',
    loreVi:
      'Tinh linh Klabautermann đầu sư tử vàng của chiến hạm Thousand Sunny tỏa hào quang Gaon Cannon hộ mệnh ở cả Sảnh Chờ lẫn Đấu Trường 3D!',
    favoriteSnackEmoji: '',
    favoriteSnackVi: 'Cola Siêu Năng Lượng & Đại Tiệc',
    accentHex: '#fbbf24',
    secondaryHex: '#ef4444',
    isFreeGrind: false,
  },
] as const;

export const LANDING_EVENT_FREE_PETS: readonly LandingPetShowcaseItem[] =
  LANDING_PETS_SHOWCASE.filter((p) => p.category === 'EVENT_GRIND_FREE');

export const LANDING_VIP_MYTHIC_PETS: readonly LandingPetShowcaseItem[] =
  LANDING_PETS_SHOWCASE.filter((p) => p.category === 'VIP_MYTHIC');

export const LANDING_STARTER_PETS: readonly LandingPetShowcaseItem[] =
  LANDING_PETS_SHOWCASE.filter((p) => p.category === 'STARTER_FREE');

/**
 * Starting Emblem & Title Presets for the Interactive Wanted Poster Forger widget.
 */
export const LANDING_WANTED_EMBLEM_PRESETS: readonly LandingWantedEmblemPreset[] = [
  {
    id: 'emblem_straw_hat',
    heroId: 'luffy_post_ts',
    labelVi: 'Luffy (Sau Time-Skip · Đảo Người Cá)',
    posterTitleVi: 'LUFFY ĐẢO NGƯỜI CÁ · SS → NIKA SSS+',
    fleetRankVi: 'THUYỀN TRƯỞNG ĐẠI HẠM ĐỘI TỰ DO',
    portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    frameTheme: 'classic_parchment',
    accentHex: '#f59e0b',
    stampLabel: 'STRAW HAT GRAND FLEET',
  },
  {
    id: 'emblem_crimson_haki',
    heroId: 'shanks_crimson',
    labelVi: 'Bá Vương Tóc Đỏ',
    posterTitleVi: 'KIẾM KHÁCH BÁ VƯƠNG · HAKI ĐỎ',
    fleetRankVi: 'HẠT GIỐNG TỨ HOÀNG TÂN THẾ GIỚI',
    portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    frameTheme: 'crimson_yonko',
    accentHex: '#dc2626',
    stampLabel: 'CONQUEROR HAKI THREAT',
  },
  {
    id: 'emblem_pirate_king',
    heroId: 'roger_king',
    labelVi: 'Hậu Duệ Vua Hải Tặc',
    posterTitleVi: 'KẺ KẾ THỪA KHO BÁU LAUGH TALE',
    fleetRankVi: 'HUYỀN THOẠI ĐẠI HẢI TRÌNH',
    portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
    frameTheme: 'imperial_gold',
    accentHex: '#eab308',
    stampLabel: 'SUPREME BOUNTY EDICT',
  },
  {
    id: 'emblem_oni_emperor',
    heroId: 'kaido',
    labelVi: 'Chiến Thần Bách Thú',
    posterTitleVi: 'LONG HOÀNG ONIGASHIMA · BẤT BẠI',
    fleetRankVi: 'TỔNG ĐỐC QUÂN ĐOÀN QUÁI THÚ',
    portrait: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    frameTheme: 'crimson_yonko',
    accentHex: '#a855f7',
    stampLabel: 'YONKO CALAMITY CLASS',
  },
  {
    id: 'emblem_elbaf_god',
    heroId: 'loki_elbaf',
    labelVi: 'Hoàng Tử Chiến Thần Elbaf',
    posterTitleVi: 'CHIẾN THẦN RAGNIR · YGGDRASIL',
    fleetRankVi: 'KẺ HỦY DIỆT CỔ ĐẠI XỨ ELBAF',
    portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    frameTheme: 'imperial_gold',
    accentHex: '#c084fc',
    stampLabel: 'SPECIAL WORLD THREAT',
  },
  {
    id: 'emblem_admiral_justice',
    heroId: 'fujitora_gravity',
    labelVi: 'Công Lý Đô Đốc',
    posterTitleVi: 'KIẾM SĨ TRỌNG LỰC · CHÍNH NGHĨA',
    fleetRankVi: 'THỢ SĂN HẢI TẶC CẤP ĐÔ ĐỐC',
    portrait: '/assets/portraits/fujitora_gravity.jpg',
    frameTheme: 'marine_seal',
    accentHex: '#38bdf8',
    stampLabel: 'MARINE HEADQUARTERS',
  },
] as const;

export const LANDING_CAPTAIN_NAME_SUGGESTIONS: readonly string[] = [
  'MŨ_RƠM_ĐẠI_HẠM',
  'BÁ_VƯƠNG_ĐÔNG_HẢI',
  'THẦN_MẶT_TRỜI_NIKA',
  'KIẾM_THÁNH_WANO',
  'CHIẾN_THẦN_ELBAF',
] as const;

// ============================================================================
// CINEMATIC WIDESCREEN HERO SLIDESHOW & FEATURED MOTION CAROUSEL DATA
// ============================================================================

export interface LandingHeroSlideCameo {
  id: string;
  nameVi: string;
  tagVi: string;
  portrait: string;
  heroId?: string;
  openTab?: string;
}

export interface LandingHeroSlideSpec {
  id: string;
  indexLabel: string;
  pillTitleVi: string;
  pillSubVi: string;
  sealBadgeVi: string;
  telemetryTag: string;
  headlineTopVi: string;
  headlineBottomVi: string;
  leadBodyVi: string;
  highlightFocusVi: string;
  tailBodyVi: string;
  backdropChain: readonly string[];
  kenBurnsVariant: 'kb-pan-left' | 'kb-pan-right' | 'kb-push-in' | 'kb-drift-up';
  objectPosition: string;
  accentHex: string;
  primaryCtaLabelVi: string;
  primaryAction:
    | { kind: 'ENTER_GAME'; heroId?: string; openTab?: string }
    | { kind: 'SCROLL'; sectionId: string };
  secondaryCtaLabelVi: string;
  secondaryAction:
    | { kind: 'ENTER_GAME'; heroId?: string; openTab?: string }
    | { kind: 'OPEN_AUTH'; tab: 'LOGIN' | 'REGISTER' }
    | { kind: 'SCROLL'; sectionId: string };
  spotlightEyebrowVi: string;
  spotlightBadgeText: string;
  spotlightTitleVi: string;
  spotlightDescVi: string;
  cameos: readonly LandingHeroSlideCameo[];
}

export const LANDING_CINEMATIC_HERO_SLIDES: readonly LandingHeroSlideSpec[] = [
  {
    id: 'slide-grandline-legends',
    indexLabel: '01',
    pillTitleVi: '43 Đấu Sĩ Chuẩn Anime',
    pillSubVi: 'Luffy Đảo Người Cá SS → Gear 5 SSS+',
    sealBadgeVi: 'GRAND BATTLE GROUNDS · WEBRTC & WEBGL2',
    telemetryTag: '60 FPS · KHÔNG CẦN CÀI ĐẶT',
    headlineTopVi: 'Đại Chiến Hải Tặc 3D',
    headlineBottomVi: '43 Huyền Thoại Trên Trình Duyệt',
    leadBodyVi:
      'Vào trận tức thì ở 60 FPS không cần tải bộ cài. Điều khiển trọn vẹn 43 Đấu Sĩ chuẩn nguyên tác tích hợp đủ 4 tầng biến hình ngay trên tướng gốc:',
    highlightFocusVi:
      'Luffy (Đảo Người Cá) Hạng SS → Gear 4 Boundman / Snakeman → Gear 5 Nika SSS+',
    tailBodyVi:
      'cùng hệ thống gắn phím kỹ năng riêng cho từng hình thái và Lệnh Truy Nã 1,000,000 Beri khởi đầu.',
    backdropChain: [
      '/assets/landing/hero_grandline_clash.jpg',
      '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
    ],
    kenBurnsVariant: 'kb-pan-left',
    objectPosition: '58% 22%',
    accentHex: '#E5B84B',
    primaryCtaLabelVi: 'Chơi Ngay Trên Trình Duyệt — Không Cần Cài Đặt',
    primaryAction: { kind: 'ENTER_GAME', heroId: 'luffy_post_ts' },
    secondaryCtaLabelVi: 'Đăng Ký Nhận Ngay Going Merry & Luffy',
    secondaryAction: { kind: 'OPEN_AUTH', tab: 'REGISTER' },
    spotlightEyebrowVi: 'Hồ Sơ Đấu Sĩ Tiêu Điểm',
    spotlightBadgeText: 'SS → SSS+',
    spotlightTitleVi: 'Luffy Đảo Người Cá & Áo Khoác Onigashima',
    spotlightDescVi:
      'Từ trang phục khởi hành Tân Thế Giới Đảo Người Cá lên Gear 4 & Thần Mặt Trời Nika, kèm Áo Choàng Tứ Hoàng Wano 3D.',
    cameos: [
      {
        id: 'c-luffy-fmi',
        nameVi: 'Luffy Đảo Người Cá',
        tagVi: 'Tướng Gốc · Hạng SS',
        portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
        heroId: 'luffy_post_ts',
      },
      {
        id: 'c-luffy-nika',
        nameVi: 'Gear 5 Thần Nika',
        tagVi: 'Thức Tỉnh · SSS+',
        portrait: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
        heroId: 'luffy_post_ts',
      },
      {
        id: 'c-luffy-cape',
        nameVi: 'Áo Khoác Onigashima',
        tagVi: 'Tủ Đồ Wano 3D',
        portrait: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
        openTab: 'SHOP',
      },
    ],
  },
  {
    id: 'slide-yonko-awakening-pets',
    indexLabel: '02',
    pillTitleVi: 'Hoàng Tử Loki & Tứ Hoàng',
    pillSubVi: 'Ragnir · Níðhöggr · Prometheus & Hera',
    sealBadgeVi: 'ARC ELBAF MỚI NHẤT · GIÁP MÁU 2,850 HP',
    telemetryTag: '4 TẦNG HÓA THẦN · 3D HOMIES',
    headlineTopVi: 'Hoàng Tử Loki Elbaf',
    headlineBottomVi: '& Tứ Hoàng Thức Tỉnh 3D',
    leadBodyVi:
      'Đột phá Giáp Máu Đa Tầng vượt ngưỡng 2,000+ HP trong những pha đối kháng thượng đỉnh:',
    highlightFocusVi:
      'Hoàng Tử Loki vung búa Ragnir hóa Hắc Long Níðhöggr SSS+, Big Mom gọi Prometheus & Hera, Kaido Hỏa Long',
    tailBodyVi:
      'cùng Tủ Đồ 3D xuyên suốt từ Quần Đảo Sabaody, Đảo Người Cá tới Đỉnh Onigashima và Elbaf.',
    backdropChain: [
      '/assets/landing/pets_and_awakening_keyart.jpg',
      '/assets/landing/hero_grandline_clash.jpg',
    ],
    kenBurnsVariant: 'kb-pan-right',
    objectPosition: '52% 28%',
    accentHex: '#D93829',
    primaryCtaLabelVi: 'Thử Nghiệm Hoàng Tử Loki & Tứ Hoàng',
    primaryAction: { kind: 'SCROLL', sectionId: 'fighters' },
    secondaryCtaLabelVi: 'Đăng Ký Nhận Ngay Going Merry & Luffy',
    secondaryAction: { kind: 'OPEN_AUTH', tab: 'REGISTER' },
    spotlightEyebrowVi: 'Tam Cường Thần Thoại',
    spotlightBadgeText: '2,850 HP',
    spotlightTitleVi: 'Hắc Long Elbaf & Linh Vật Hộ Thể',
    spotlightDescVi:
      'Chân dung nguyên bản không cắt xén cùng mô hình thực thể 3D bay quanh thân thời gian thực ở 60 FPS.',
    cameos: [
      {
        id: 'c-loki',
        nameVi: 'Hoàng Tử Loki Elbaf',
        tagVi: 'Búa Ragnir · SSS+',
        portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
        heroId: 'loki_elbaf',
      },
      {
        id: 'c-bigmom',
        nameVi: 'Tứ Hoàng Big Mom',
        tagVi: 'Prometheus & Hera',
        portrait: '/assets/portraits/bigmom_soul.jpg',
        heroId: 'bigmom_soul',
      },
      {
        id: 'c-kaido',
        nameVi: 'Kaido Nhân Thú',
        tagVi: 'Chùy Hassaikai · SSS',
        portrait: '/assets/portraits/forms/kaido_hybrid.jpg',
        heroId: 'kaido',
      },
    ],
  },
  {
    id: 'slide-naval-flagships-arenas',
    indexLabel: '03',
    pillTitleVi: '8 Kỳ Hạm & Đại Pháo 100% Nộ',
    pillSubVi: 'Going Merry → Sunny → Naglfar Elbaf',
    sealBadgeVi: 'HỘI ĐỒNG BỎ PHIẾU TÀU 2V2 / 5V5',
    telemetryTag: '8 CHIẾN HẠM · 11 VÙNG BIỂN',
    headlineTopVi: '8 Kỳ Hạm Huyền Thoại',
    headlineBottomVi: '& Đại Pháo Khai Hỏa 100% Nộ',
    leadBodyVi:
      'Nâng cấp chiến hạm từ Lv.1 lên Lv.10, bỏ phiếu chọn kỳ hạm chủ lực trước trận 2v2 / 5v5 và tự động giáng hỏa lực khi đầy 100% Nộ Thuyền:',
    highlightFocusVi:
      'Quang Pháo Gaon Cannon, Ngư Lôi Độc Polar Tang, Khiên Chấn Động Moby Dick & Hắc Lôi Ragnarok',
    tailBodyVi:
      'trên khắp 11 Đại Đấu Trường từ Đảo Người Cá, Marineford tới Đại Thụ Yggdrasil Elbaf.',
    backdropChain: [
      '/assets/landing/arenas_world_panorama.jpg',
      '/assets/landing/hero_grandline_clash.jpg',
    ],
    kenBurnsVariant: 'kb-push-in',
    objectPosition: '50% 34%',
    accentHex: '#E5B84B',
    primaryCtaLabelVi: 'Xem 8 Kỳ Hạm & Pháo Kích 100% Nộ',
    primaryAction: { kind: 'SCROLL', sectionId: 'ships' },
    secondaryCtaLabelVi: 'Khám Phá 11 Đại Đấu Trường 3D',
    secondaryAction: { kind: 'SCROLL', sectionId: 'arenas' },
    spotlightEyebrowVi: 'Hạm Đội Chiến Thuật',
    spotlightBadgeText: 'LV.1 → LV.10',
    spotlightTitleVi: 'Từ Going Merry Tới Naglfar Elbaf',
    spotlightDescVi:
      'Mỗi con tàu cộng thẳng HP, ATK, Giáp, Nộ khởi đầu và sở hữu loạt đại pháo độc quyền xoay chuyển cục diện.',
    cameos: [
      {
        id: 'c-ship-sunny',
        nameVi: 'Thousand Sunny',
        tagVi: 'Gaon Cannon · SSS+',
        portrait: '/assets/portraits/franky_cyborg.jpg',
        heroId: 'franky_cyborg',
      },
      {
        id: 'c-ship-oro',
        nameVi: 'Oro Jackson',
        tagVi: 'Pháo Bá Vương · SSS+',
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        heroId: 'roger_king',
      },
      {
        id: 'c-ship-naglfar',
        nameVi: 'Naglfar Elbaf',
        tagVi: 'Hắc Lôi Ragnarok · SSS+',
        portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
        heroId: 'loki_elbaf',
      },
    ],
  },
  {
    id: 'slide-ranked-seat-lobby',
    indexLabel: '04',
    pillTitleVi: 'Đấu Hạng 6★ & Ghép Ghế',
    pillSubVi: '1v1 · 2v2 · 5v5 & Lưu Đám Mây',
    sealBadgeVi: 'THÁP VINH QUANG 6 SAO · LIVE SERVER',
    telemetryTag: '100 RP = +1★ · KHIÊN HỘ MỆNH',
    headlineTopVi: 'Tháp Vinh Quang 6 Sao',
    headlineBottomVi: '& Phòng Chờ Ghép Ghế Tổ Đội',
    leadBodyVi:
      'Leo hạng công bằng bằng thực lực với cơ chế Điểm Bản Lĩnh RP và Khiên Bảo Hộ Sao ở mốc 60 RP:',
    highlightFocusVi:
      'Phòng Chờ Ngồi Ghế Trực Quan 1v1 / 2v2 / 5v5, Tự Ghép Chiến Hữu & Khu Tinh Luyện 100,000,000 ฿',
    tailBodyVi:
      'lưu trữ toàn bộ Tướng, Tàu Chiến và Tiền Truy Nã an toàn trên tài khoản Đám Mây.',
    backdropChain: [
      '/assets/landing/auth_portal_grandline.jpg',
      '/assets/landing/hero_grandline_clash.jpg',
    ],
    kenBurnsVariant: 'kb-drift-up',
    objectPosition: '50% 26%',
    accentHex: '#D93829',
    primaryCtaLabelVi: 'Chơi Ngay Trên Trình Duyệt — Không Cần Cài Đặt',
    primaryAction: { kind: 'ENTER_GAME', openTab: 'RANKED' },
    secondaryCtaLabelVi: 'Đăng Ký Nhận Ngay Going Merry & Luffy',
    secondaryAction: { kind: 'OPEN_AUTH', tab: 'REGISTER' },
    spotlightEyebrowVi: 'Lộ Trình Leo Hạng Chuẩn',
    spotlightBadgeText: '1v1 · 2v2 · 5v5',
    spotlightTitleVi: 'Đấu Hạng 6★ & Bảng Vàng Truy Nã',
    spotlightDescVi:
      'Tạo phòng mời đồng đội ngồi ghế trực tiếp hoặc bật Tự Ghép Chiến Hữu vào trận trong vài giây.',
    cameos: [
      {
        id: 'c-rank-roger',
        nameVi: 'Vua Hải Tặc 6★',
        tagVi: '5,564,800,000 ฿',
        portrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
        openTab: 'RANKED',
      },
      {
        id: 'c-rank-shanks',
        nameVi: 'Phòng Ghép Ghế Live',
        tagVi: '1v1 · 2v2 · 5v5',
        portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
        openTab: 'RANKED',
      },
      {
        id: 'c-rank-rayleigh',
        nameVi: 'Tinh Luyện 100M ฿',
        tagVi: 'Tam Sắc Haki',
        portrait: '/assets/portraits/rayleigh_dark.jpg',
        heroId: 'rayleigh_dark',
      },
    ],
  },
] as const;

export interface LandingFeaturedMotionItem {
  id: string;
  categoryBadgeVi: string;
  eraTagVi: string;
  titleVi: string;
  subtitleVi: string;
  descriptionVi: string;
  statPillVi: string;
  portrait: string;
  backdropSrc: string;
  accentHex: string;
  ctaLabelVi: string;
  heroId?: string;
  openTab?: string;
}

export const LANDING_FEATURED_MOTION_SHOWCASE: readonly LandingFeaturedMotionItem[] = [
  {
    id: 'feat-luffy-fishman',
    categoryBadgeVi: 'TƯỚNG GỐC ĐỦ DẠNG TIẾN HÓA',
    eraTagVi: 'ĐẢO NGƯỜI CÁ → EGGHEAD',
    titleVi: 'Luffy (Sau Time-Skip · Đảo Người Cá)',
    subtitleVi: 'Hạng SS → Gear 2/3/4 (SS) → Gear 5 Nika (SSS+)',
    descriptionVi:
      'Tái xuất sau 2 năm luyện tập với áo đỏ kinh điển tại Đảo Người Cá! Tích hợp sẵn Hỏa Quyền Red Hawk, Gear 4 Boundman/Snakeman và thức tỉnh Thần Mặt Trời Nika trong duy nhất 1 tướng gốc.',
    statPillVi: '฿ 3,000,000,000 · SS → SSS+',
    portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    backdropSrc: '/assets/landing/hero_grandline_clash.jpg',
    accentHex: '#E5B84B',
    ctaLabelVi: 'Xuất Trận Cùng Luffy (Đảo Người Cá)',
    heroId: 'luffy_post_ts',
  },
  {
    id: 'feat-luffy-onigashima-cape',
    categoryBadgeVi: 'TỦ ĐỒ SABAODY → ELBAF',
    eraTagVi: 'ĐỈNH ĐẢO QUỶ WANO',
    titleVi: 'Trang Phục Luffy Wano Áo Khoác Onigashima',
    subtitleVi: 'Áo Choàng Tứ Hoàng Đen Khoác Vai Chuẩn Anime',
    descriptionVi:
      'Ngoại hình 3D mở khóa độc quyền dành cho Luffy: áo choàng đen quyền uy tung bay theo từng cú đấm Ryuo và tia chớp đen-đỏ Haki Bá Vương trên nóc vòm Onigashima.',
    statPillVi: 'MỞ KHÓA TỦ ĐỒ 3D · MYTHIC',
    portrait: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
    backdropSrc: '/assets/landing/pets_and_awakening_keyart.jpg',
    accentHex: '#D93829',
    ctaLabelVi: 'Mở Tủ Đồ Trang Phục 3D',
    openTab: 'SHOP',
  },
  {
    id: 'feat-bigmom-homies',
    categoryBadgeVi: 'THỰC THỂ HỘ CHIẾN 3D',
    eraTagVi: 'TOTTO LAND × ONIGASHIMA',
    titleVi: 'Tứ Hoàng Big Mom · Prometheus & Hera',
    subtitleVi: 'Triệu Hồi Mặt Trời & Mây Sét Xoay Quanh Thân',
    descriptionVi:
      'Khi kích hoạt Thức Tỉnh trong trận, cả Thái Dương Prometheus rực cháy lẫn Lôi Vân Hera/Zeus sấm sét hiện hình 3D bay quanh Big Mom và phối hợp phóng đại pháo Maser Cannon.',
    statPillVi: '฿ 4,388,000,000 · HẠNG SSS',
    portrait: '/assets/portraits/bigmom_soul.jpg',
    backdropSrc: '/assets/landing/pets_and_awakening_keyart.jpg',
    accentHex: '#E5B84B',
    ctaLabelVi: 'Triệu Hồi Linh Vật Big Mom',
    heroId: 'bigmom_soul',
  },
  {
    id: 'feat-loki-elbaf',
    categoryBadgeVi: 'ARC ELBAF MỚI NHẤT',
    eraTagVi: 'ĐẠI THỤ YGGDRASIL ELBAF',
    titleVi: 'Hoàng Tử Loki · Hắc Long Níðhöggr',
    subtitleVi: 'Thần Chùy Ragnir & 4 Tầng Hóa Thần Cổ Đại',
    descriptionVi:
      'Phá tan xiềng xích Hải Lâu Thạch dưới gốc Đại Thụ Yggdrasil, triệu hồi bão sấm Bắc Âu Ragnir và hóa Hắc Long Níðhöggr che khuất bầu trời với thanh Giáp Máu 2,850 HP.',
    statPillVi: '฿ 2,600,000,000 · HẠNG SSS+',
    portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    backdropSrc: '/assets/landing/arenas_world_panorama.jpg',
    accentHex: '#38BDF8',
    ctaLabelVi: 'Chinh Chiến Cùng Hoàng Tử Loki',
    heroId: 'loki_elbaf',
  },
  {
    id: 'feat-ranked-lobby',
    categoryBadgeVi: 'THÁP VINH QUANG 6 SAO',
    eraTagVi: 'PHÒNG CHỜ GHÉP GHẾ LIVE',
    titleVi: 'Đấu Hạng 6 Sao & Tổ Đội 1v1 / 2v2 / 5v5',
    subtitleVi: 'Điểm Bản Lĩnh RP · Khiên Bảo Hộ · Tự Ghép Chiến Hữu',
    descriptionVi:
      'Ngồi vào ghế chiến đấu trực quan cùng đồng đội, bỏ phiếu chọn Kỳ Hạm 100% Nộ và leo từ Tân Binh Biển Đông lên Vua Hải Tặc Tối Thượng ở tốc độ 60 FPS.',
    statPillVi: '100 RP = +1 SAO THƯỞNG',
    portrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    backdropSrc: '/assets/landing/auth_portal_grandline.jpg',
    accentHex: '#D93829',
    ctaLabelVi: 'Vào Đấu Hạng & Phòng Ghép Ghế',
    openTab: 'RANKED',
  },
] as const;

// ============================================================================
// 8 LEGENDARY PIRATE FLAGSHIPS & 100% RAGE ARTILLERY CATALOG (`#ships`)
// ============================================================================

export interface LandingNavalShipShowcaseItem {
  id: string;
  imagePath: string;
  rankOrder: number;
  name: string;
  subtitleVi: string;
  crewOriginVi: string;
  tier: 'S' | 'SS' | 'SSS' | 'SSS+';
  unlockLabelVi: string;
  isStarterFree: boolean;
  accentHex: string;
  captainNameVi: string;
  captainPortrait: string;
  synergyHeroId: string;
  cannonArchetypeTagVi: string;
  cannonNameVi: string;
  cannonSummaryVi: string;
  lv1Stats: {
    hpPct: number;
    atkPct: number;
    defPct: number;
    startingRage: number;
    ultDmgPct: number;
  };
  lv10Stats: {
    hpPct: number;
    atkPct: number;
    defPct: number;
    startingRage: number;
    ultDmgPct: number;
  };
  salvoCount: number;
  directDmgMaxHpPct: number;
  tacticalEffectLabelVi: string;
}

export const LANDING_NAVAL_SHIPS_SHOWCASE: readonly LandingNavalShipShowcaseItem[] = [
  {
    id: 'ship_going_merry',
    imagePath: '/assets/ships/ship_going_merry.jpg',
    rankOrder: 1,
    name: 'Going Merry',
    subtitleVi: 'Caravel Đầu Cừu Khởi Hành Đông Hải',
    crewOriginVi: 'Băng Mũ Rơm · East Blue',
    tier: 'S',
    unlockLabelVi: 'Tặng Miễn Phí 100% Khi Vào Game',
    isStarterFree: true,
    accentHex: '#38BDF8',
    captainNameVi: 'Luffy Mũ Rơm',
    captainPortrait: '/assets/portraits/luffy_pre_ts.jpg',
    synergyHeroId: 'luffy',
    cannonArchetypeTagVi: 'HỒI MÁU & TĂNG TỐC ĐỘI HÌNH',
    cannonNameVi: 'Pháo Gió Biển Merry & Linh Hồn Klabautermann',
    cannonSummaryVi:
      'Khi đầy 100/100 Nộ Thuyền: Nã 3 loạt đạn pháo đẩy lùi mục tiêu, lập tức hồi 12% HP tối đa và tăng +20% Tốc độ chạy trong 6 giây.',
    lv1Stats: { hpPct: 4.0, atkPct: 3.0, defPct: 3.0, startingRage: 8, ultDmgPct: 4.0 },
    lv10Stats: { hpPct: 13.0, atkPct: 9.3, defPct: 9.3, startingRage: 22, ultDmgPct: 11.2 },
    salvoCount: 3,
    directDmgMaxHpPct: 5.5,
    tacticalEffectLabelVi: 'Hồi +12% HP · +20% Tốc chạy (6s)',
  },
  {
    id: 'ship_polar_tang',
    imagePath: '/assets/ships/ship_polar_tang.jpg',
    rankOrder: 2,
    name: 'Polar Tang',
    subtitleVi: 'Tàu Ngầm Phẫu Thuật Tối Tân',
    crewOriginVi: 'Băng Hải Tặc Heart · Trafalgar Law',
    tier: 'SS',
    unlockLabelVi: '48,000 Vàng hoặc 680 Kim Cương',
    isStarterFree: false,
    accentHex: '#E5B84B',
    captainNameVi: 'Trafalgar Law',
    captainPortrait: '/assets/portraits/law_surgeon_portrait_1796504880489.jpg',
    synergyHeroId: 'law_surgeon',
    cannonArchetypeTagVi: 'NGƯ LÔI ĐỘC & PHÁ GIÁP',
    cannonNameVi: 'Ngư Lôi Khí Độc K-ROOM & Giải Phẫu Chiến Thuật',
    cannonSummaryVi:
      'Phóng 4 ngư lôi hóa học rút 9% HP theo thời gian (Độc 6s), xuyên giảm 22% Giáp phòng thủ đối phương và hồi 6% HP chủ nhân.',
    lv1Stats: { hpPct: 6.0, atkPct: 5.5, defPct: 4.5, startingRage: 12, ultDmgPct: 6.0 },
    lv10Stats: { hpPct: 15.9, atkPct: 13.6, defPct: 11.7, startingRage: 30, ultDmgPct: 15.0 },
    salvoCount: 4,
    directDmgMaxHpPct: 6.5,
    tacticalEffectLabelVi: 'Rút Độc 9% HP · Phá -22% Giáp địch',
  },
  {
    id: 'ship_moby_dick',
    imagePath: '/assets/ships/ship_moby_dick.jpg',
    rankOrder: 3,
    name: 'Moby Dick',
    subtitleVi: 'Đại Kình Hạm Chấn Động Marineford',
    crewOriginVi: 'Băng Hải Tặc Râu Trắng · Tứ Hoàng',
    tier: 'SSS',
    unlockLabelVi: '95,000 Vàng hoặc 1,650 Kim Cương',
    isStarterFree: false,
    accentHex: '#60A5FA',
    captainNameVi: 'Edward Newgate',
    captainPortrait: '/assets/portraits/whitebeard_quake.jpg',
    synergyHeroId: 'whitebeard_quake',
    cannonArchetypeTagVi: 'KHIÊN CHẤN ĐỘNG & SIÊU GIÁP',
    cannonNameVi: 'Đại Pháo Sóng Thần Gura Gura & Khiên Bạch Kình',
    cannonSummaryVi:
      'Nã 5 quả đại pháo chấn động gây choáng 0.75s, dựng Khiên Chấn Động giảm 38% sát thương nhận vào trong 7 giây và hồi 8% HP toàn đội.',
    lv1Stats: { hpPct: 10.0, atkPct: 6.5, defPct: 8.5, startingRage: 14, ultDmgPct: 8.0 },
    lv10Stats: { hpPct: 24.4, atkPct: 15.1, defPct: 20.7, startingRage: 32, ultDmgPct: 18.8 },
    salvoCount: 5,
    directDmgMaxHpPct: 8.5,
    tacticalEffectLabelVi: 'Khiên -38% ST nhận vào · Choáng 0.75s',
  },
  {
    id: 'ship_red_force',
    imagePath: '/assets/ships/ship_red_force.jpg',
    rankOrder: 4,
    name: 'Red Force',
    subtitleVi: 'Chiến Hạm Đầu Rồng Haki Bá Vương',
    crewOriginVi: 'Băng Hải Tặc Tóc Đỏ · Shanks',
    tier: 'SSS',
    unlockLabelVi: '108,000 Vàng hoặc 1,850 Kim Cương',
    isStarterFree: false,
    accentHex: '#D93829',
    captainNameVi: 'Shanks Tóc Đỏ',
    captainPortrait: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    synergyHeroId: 'shanks_crimson',
    cannonArchetypeTagVi: 'CƯỜNG HÓA ATK & BƠM NỘ TỨC THÌ',
    cannonNameVi: 'Pháo Kích Rồng Đỏ Haki Bá Vương',
    cannonSummaryVi:
      'Khai hỏa 5 viên đạn rồng tẩm Haki Bá Vương phá phòng thủ, tăng vọt +30% Công Kích (ATK) trong 7 giây và nạp ngay +65 Nộ kỹ năng.',
    lv1Stats: { hpPct: 7.5, atkPct: 9.0, defPct: 5.5, startingRage: 18, ultDmgPct: 10.0 },
    lv10Stats: { hpPct: 18.3, atkPct: 21.2, defPct: 13.2, startingRage: 41, ultDmgPct: 23.1 },
    salvoCount: 5,
    directDmgMaxHpPct: 9.5,
    tacticalEffectLabelVi: '+30% Công Kích (ATK) · +65 Nộ Tướng',
  },
  {
    id: 'ship_queen_mama_chanter',
    imagePath: '/assets/ships/ship_queen_mama_chanter.jpg',
    rankOrder: 5,
    name: 'Queen Mama Chanter',
    subtitleVi: 'Đại Chiến Hạm Homie Hát Ca',
    crewOriginVi: 'Băng Tứ Hoàng Big Mom · Totto Land',
    tier: 'SSS',
    unlockLabelVi: '112,000 Vàng hoặc 1,920 Kim Cương',
    isStarterFree: false,
    accentHex: '#E5B84B',
    captainNameVi: 'Charlotte Linlin',
    captainPortrait: '/assets/portraits/bigmom_soul.jpg',
    synergyHeroId: 'bigmom_soul',
    cannonArchetypeTagVi: 'ĐỘC LỬA KÉP & HÚT SINH LỰC',
    cannonNameVi: 'Hợp Xướng Đại Pháo Kẹo Độc Totto Land',
    cannonSummaryVi:
      'Rải 6 loạt pháo kẹo nhiệt diễm gây Độc + Thiêu Đốt rút 11% HP trong 6.5 giây, đồng thời hút sinh lực hồi 9% HP về cho đồng minh.',
    lv1Stats: { hpPct: 9.5, atkPct: 8.0, defPct: 7.5, startingRage: 15, ultDmgPct: 9.5 },
    lv10Stats: { hpPct: 23.0, atkPct: 18.8, defPct: 17.9, startingRage: 35, ultDmgPct: 21.7 },
    salvoCount: 6,
    directDmgMaxHpPct: 8.0,
    tacticalEffectLabelVi: 'Độc Lửa 11% HP · Hút hồi +9% HP',
  },
  {
    id: 'ship_thousand_sunny',
    imagePath: '/assets/ships/ship_thousand_sunny.jpg',
    rankOrder: 6,
    name: 'Thousand Sunny',
    subtitleVi: 'Chiến Hạm Sư Tử Mặt Trời · Gỗ Adam',
    crewOriginVi: 'Băng Tứ Hoàng Mũ Rơm · Tân Thế Giới',
    tier: 'SSS+',
    unlockLabelVi: '148,000 Vàng hoặc 2,600 Kim Cương',
    isStarterFree: false,
    accentHex: '#E5B84B',
    captainNameVi: 'Luffy Đảo Người Cá',
    captainPortrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    synergyHeroId: 'luffy_post_ts',
    cannonArchetypeTagVi: 'SIÊU QUANG PHÁO GAON CANNON',
    cannonNameVi: 'Siêu Pháo Năng Lượng Mặt Trời Gaon Cannon',
    cannonSummaryVi:
      'Đầu Sư Tử khai hỏa chùm quang pháo Gaon Cannon gây sát thương bùng nổ 13.5% HP tối đa, hất tung phá 20% Giáp và kích Coup de Burst +22% Tốc & ATK.',
    lv1Stats: { hpPct: 10.5, atkPct: 10.0, defPct: 8.0, startingRage: 22, ultDmgPct: 12.0 },
    lv10Stats: { hpPct: 24.5, atkPct: 23.1, defPct: 18.4, startingRage: 47, ultDmgPct: 26.9 },
    salvoCount: 6,
    directDmgMaxHpPct: 13.5,
    tacticalEffectLabelVi: 'Nổ 13.5% HP · +22% ATK & Tốc độ',
  },
  {
    id: 'ship_oro_jackson',
    imagePath: '/assets/ships/ship_oro_jackson.jpg',
    rankOrder: 7,
    name: 'Oro Jackson',
    subtitleVi: 'Kỳ Hạm Vua Hải Tặc Chinh Phục Laugh Tale',
    crewOriginVi: 'Băng Hải Tặc Roger · Bảo Thụ Adam',
    tier: 'SSS+',
    unlockLabelVi: '175,000 Vàng hoặc 3,200 Kim Cương',
    isStarterFree: false,
    accentHex: '#E5B84B',
    captainNameVi: 'Gol D. Roger',
    captainPortrait: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
    synergyHeroId: 'roger_king',
    cannonArchetypeTagVi: 'PHÁO HOÀNG KIM XUYÊN GIÁP',
    cannonNameVi: 'Hải Pháo Hoàng Kim Laugh Tale · Bá Vương Phá',
    cannonSummaryVi:
      'Nã 7 loạt đại pháo chớp đen Bá Vương xuyên thẳng 30% Giáp, giáng 14.5% HP sát thương trực diện và tăng +34% Sát thương Công Kích suốt 8 giây.',
    lv1Stats: { hpPct: 11.0, atkPct: 11.5, defPct: 8.5, startingRage: 24, ultDmgPct: 14.0 },
    lv10Stats: { hpPct: 25.4, atkPct: 26.4, defPct: 19.3, startingRage: 51, ultDmgPct: 30.7 },
    salvoCount: 7,
    directDmgMaxHpPct: 14.5,
    tacticalEffectLabelVi: 'Xuyên -30% Giáp · +34% ATK (8s)',
  },
  {
    id: 'ship_naglfar_elbaf',
    imagePath: '/assets/ships/ship_naglfar_elbaf.jpg',
    rankOrder: 8,
    name: 'Naglfar Elbaf',
    subtitleVi: 'Đại Chiến Thuyền Rồng Đen Hoàng Gia Elbaf',
    crewOriginVi: 'Vương Quốc Khổng Lồ Elbaf · Hoàng Tử Loki',
    tier: 'SSS+',
    unlockLabelVi: '185,000 Vàng hoặc 3,400 Kim Cương',
    isStarterFree: false,
    accentHex: '#D93829',
    captainNameVi: 'Hoàng Tử Loki Elbaf',
    captainPortrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    synergyHeroId: 'loki_elbaf',
    cannonArchetypeTagVi: 'HẮC LÔI RAGNAROK TÊ LIỆT',
    cannonNameVi: 'Đại Pháo Hắc Lôi Ragnarok · Cơn Thịnh Nộ Elbaf',
    cannonSummaryVi:
      'Giáng 8 cột sấm sét Hắc Long gây Tê Liệt 1.1 giây, sát thương 13% HP + rút điện 5% HP, đồng thời hồi 8% HP và dựng +26% Giáp Khổng Lồ.',
    lv1Stats: { hpPct: 12.0, atkPct: 11.0, defPct: 9.0, startingRage: 25, ultDmgPct: 15.0 },
    lv10Stats: { hpPct: 27.8, atkPct: 25.4, defPct: 20.7, startingRage: 52, ultDmgPct: 32.6 },
    salvoCount: 8,
    directDmgMaxHpPct: 13.0,
    tacticalEffectLabelVi: '8 Cột Sấm Tê Liệt 1.1s · +26% Giáp',
  },
] as const;

export interface LandingWardrobeEraItem {
  id: string;
  arcStageVi: string;
  outfitTitleVi: string;
  fighterNameVi: string;
  rarityVi: string;
  portrait: string;
  heroId: string;
  detailVi: string;
}

export const LANDING_WARDROBE_ERAS: readonly LandingWardrobeEraItem[] = [
  {
    id: 'wardrobe-sabaody',
    arcStageVi: 'CHẶNG 1 · SABAODY',
    outfitTitleVi: 'Áo Choàng Minh Vương & Bãi Biển Sabaody',
    fighterNameVi: 'Silvers Rayleigh & Nami',
    rarityVi: 'SỬ THI → HUYỀN THOẠI',
    portrait: '/assets/portraits/rayleigh_dark.jpg',
    heroId: 'rayleigh_dark',
    detailVi: 'Phong thái ẩn sĩ tráng thuyền quần đảo Sabaody cùng hiệu ứng kiếm khí Phát Kình nội phá.',
  },
  {
    id: 'wardrobe-fishman',
    arcStageVi: 'CHẶNG 2 · ĐẢO NGƯỜI CÁ',
    outfitTitleVi: 'Trang Phục Khởi Hành Tân Thế Giới',
    fighterNameVi: 'Luffy (Sau Time-Skip · SS → SSS+)',
    rarityVi: 'CHUẨN NGUYÊN TÁC',
    portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    heroId: 'luffy_post_ts',
    detailVi: 'Áo khoác đỏ mở ngực vết sẹo chữ X, khăn đai vàng Đảo Người Cá chuyển mượt lên Gear 4 & Nika.',
  },
  {
    id: 'wardrobe-onigashima',
    arcStageVi: 'CHẶNG 3 · ĐỈNH ONIGASHIMA',
    outfitTitleVi: 'Áo Choàng Đen Tứ Hoàng Đảo Quỷ 3D',
    fighterNameVi: 'Luffy · Zoro · Law · Sanji Stealth Black',
    rarityVi: 'THẦN THOẠI 3D',
    portrait: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
    heroId: 'luffy_post_ts',
    detailVi: 'Áo choàng thuyền trưởng tung bay vật lý 3D trên mái vòm sọ quỷ kèm chớp Haki Bá Vương.',
  },
  {
    id: 'wardrobe-elbaf',
    arcStageVi: 'CHẶNG 4 · VƯƠNG QUỐC ELBAF',
    outfitTitleVi: 'Chiến Giáp Hoàng Tử Bị Nguyền & Búa Ragnir',
    fighterNameVi: 'Hoàng Tử Loki Elbaf',
    rarityVi: 'THẦN THOẠI MỚI',
    portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    heroId: 'loki_elbaf',
    detailVi: 'Mũ sừng Bắc Âu, xiềng xích Hải Lâu Thạch và 4 tầng biến hình Hắc Long Níðhöggr.',
  },
] as const;


// ============================================================================
// BILINGUAL ENGLISH (EN) OVERLAYS & SELECTORS (DEFAULT WEB LANG: 'en')
// ============================================================================

const LANDING_HERO_FACTION_TABS_EN: readonly LandingHeroFactionTab[] = [
  {
    id: 'all',
    label: 'All Spotlights',
    shortLabel: 'All',
    badgeText: '15 Spotlights',
  },
  {
    id: 'sss_yonko',
    label: 'Yonko & Legends',
    shortLabel: 'Yonko & SSS+',
    badgeText: 'Apex Conquerors',
  },
  {
    id: 'strawhat_pre_ts',
    label: 'Straw Hats Pre-TS',
    shortLabel: 'Straw Hats Pre-TS',
    badgeText: 'Full 9 Crewmates',
  },
  {
    id: 'marine_warlord',
    label: 'Admirals & Awakened',
    shortLabel: 'Admirals & Spirits',
    badgeText: 'Justice & Power',
  },
] as const;

const LANDING_PRE_TS_STRAWHAT_CREW_EN: Record<
  string,
  Pick<LandingStrawHatCrewMember, 'roleVi' | 'epithetVi' | 'signatureMoveVi'>
> = {
  luffy_pre_ts: {
    roleVi: 'Captain',
    epithetVi: 'East Blue Straw Hat',
    signatureMoveVi: 'Jet Gatling & Giant Pistol',
  },
  zoro_pre_ts: {
    roleVi: 'Three-Sword Master',
    epithetVi: 'Pirate Hunter',
    signatureMoveVi: 'Kyutoryu: Asura Ichibugin',
  },
  sanji_pre_ts: {
    roleVi: 'Combat Chef',
    epithetVi: 'Black Leg Enies Lobby',
    signatureMoveVi: 'Diable Jambe: Flambage Shot',
  },
  nami_pre_ts: {
    roleVi: 'Navigator',
    epithetVi: 'Cat Burglar Clima-Tact',
    signatureMoveVi: 'Thunder Lance Tempo & Mirage Counter',
  },
  usopp_sogeking: {
    roleVi: 'Sniper',
    epithetVi: 'King of Sniper Island',
    signatureMoveVi: 'Kabuto Firebird Star — Piercing the World Flag',
  },
  chopper_pre_ts: {
    roleVi: 'Ship Doctor',
    epithetVi: 'Rumble Ball 7 Points',
    signatureMoveVi: 'Rumble Ball Monster Point Rampage',
  },
  robin_pre_ts: {
    roleVi: 'Archaeologist',
    epithetVi: 'Devil Child of Ohara',
    signatureMoveVi: 'Cien Fleur: Delphinium & Wings of Bloom',
  },
  franky_pre_ts: {
    roleVi: 'Shipwright',
    epithetVi: 'Water 7 Battle Cyborg',
    signatureMoveVi: 'Coup de Vent & Strong Right Cola MAX',
  },
  brook_pre_ts: {
    roleVi: 'Musician',
    epithetVi: 'Humming Swordsman Thriller Bark',
    signatureMoveVi: 'Yahazu Giri: Three-Pace Frost Slash',
  },
};

interface HeroSpotlightEnOverride {
  name: string;
  subtitle: string;
  fullTitle: string;
  bountyText?: string;
  eraBadge: string;
  giftBadge?: string;
  unlockTag: string;
  lore: string;
  formsChainText: string;
  featuredOutfit?: { nameVi: string; badgeVi: string; descVi: string };
  forms: readonly {
    formName: string;
    shortLabel: string;
    hpBonusLabel: string;
    hpLayerBadge: string;
    combatHighlight: string;
  }[];
  keybindChips: readonly {
    moveName: string;
    effectSummary: string;
    damageTag: string;
  }[];
}

const HERO_SPOTLIGHT_EN: Record<string, HeroSpotlightEnOverride> = {
  luffy_post_ts: {
    name: 'Luffy (Post-TS · Fish-Man Island)',
    subtitle: 'Tier SS → Gear 2/3/4 → Gear 5 Nika SSS+',
    fullTitle: 'Luffy (Post-TS · Fish-Man Island) — Tier SS → Gear 2/3/4 → Gear 5 Nika SSS+',
    eraBadge: 'Post-Time-Skip · Fish-Man Island → New World · Full Evolution Tree',
    giftBadge: 'First Top-Up Permanent',
    unlockTag:
      'Base Tier SS → Gear 2/3/4 (SS) → Gear 5 Nika (SSS+) · Includes Wano Onigashima Coat 3D Skin',
    lore:
      'No duplicate card splitting: on the single base Luffy (Post-TS · Fish-Man Island), two years of Tri-Color Haki training already start at Tier SS, shift fluidly through Gear 2/3 and both Gear 4 Boundman / Snakeman forms, and ascend straight to Tier SSS+ upon awakening Sun God Gear 5 Nika! Supports the unlockable 3D Wano Onigashima Emperor Coat.',
    formsChainText:
      'Fish-Man Island Base (SS) → Gear 2/3 & Gear 4 Boundman (SS) → Gear 4 Snakeman (SS) → Gear 5 Sun God Nika (SSS+)',
    featuredOutfit: {
      nameVi: 'Luffy Wano Onigashima Coat Outfit',
      badgeVi: 'UNLOCKABLE 3D SKIN',
      descVi:
        'Drapes the black Yonko captain coat billowing across Onigashima Rooftop with blazing red-gold Conqueror Haki lightning!',
    },
    forms: [
      {
        formName: 'Post-TS Base · Fish-Man Island (Tri-Color Haki)',
        shortLabel: 'Fish-Man Isle (SS)',
        hpBonusLabel: 'Standard SS',
        hpLayerBadge: 'TIER SS · TRI-COLOR HAKI',
        combatHighlight:
          'Sets sail into the New World at Tier SS: instant Gear 2/3 strikes, blazing Red Hawk, and Conqueror burst crushing 50,000 foes.',
      },
      {
        formName: 'Gear 4: Boundman (Heavy Muscle Balloon)',
        shortLabel: 'Boundman (SS)',
        hpBonusLabel: '+30% HP · SS',
        hpLayerBadge: 'TIER SS · BOUNCE ARMOR',
        combatHighlight:
          'Heavy guard-breaking Gear 4 form armed with Armament super-armor, Kong Organ barrages, and King Kong Gun.',
      },
      {
        formName: 'Gear 4: Snakeman (Hyper-Speed Python)',
        shortLabel: 'Snakeman (SS)',
        hpBonusLabel: '+50% HP · SS',
        hpLayerBadge: 'TIER SS · PYTHON PURSUIT',
        combatHighlight:
          'Maximum velocity Gear 4 form: Jet Culverin, Black Mamba, and King Cobra ricochet sharply to hunt down dodging targets.',
      },
      {
        formName: 'Gear 5: Sun God Nika (SSS+ Breakthrough)',
        shortLabel: 'Gear 5 Nika (SSS+)',
        hpBonusLabel: '+75%+ HP · SSS+',
        hpLayerBadge: 'TIER SSS+ · SUN GOD',
        combatHighlight:
          'Ascends straight to Tier SSS+! Drums of Liberation rubberize the arena, snatch lightning mid-air for Kaminari, and drop an island-sized Bajrang Gun!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Gomu Gomu no Red Roc',
        effectSummary: 'Conqueror-infused solar giant fist that shatters enemy guard instantly.',
        damageTag: '320 DMG · Guard Break',
      },
      {
        moveName: 'Snakeman: Black Mamba',
        effectSummary: 'Ricochet zig-zag punch flurry impossible to evade with standard dashes.',
        damageTag: '285 DMG · Homing',
      },
      {
        moveName: 'Nika Dawn Star & Bajrang Gun',
        effectSummary: 'Sun God ultimate slamming an island-scale fist with black Conqueror lightning.',
        damageTag: '540 DMG · Ultimate',
      },
      {
        moveName: '7-Hit Conqueror Barrage',
        effectSummary: 'Complete 7-hit light combo unleashing a Conqueror shockwave knockback.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Solar Fist Cancel Launcher',
        effectSummary: 'Cancel after 2 basic strikes directly into an aerial fire-fist launch.',
        damageTag: 'Aerial Cancel',
      },
    ],
  },
  luffy_pre_ts: {
    name: 'Luffy Pre-Time-Skip',
    subtitle: 'East Blue Straw Hat',
    fullTitle: 'Luffy Pre-Time-Skip — East Blue Straw Hat',
    eraBadge: 'East Blue · Alabasta · Enies Lobby',
    unlockTag: '100% Free Starter Fighter',
    lore:
      'The fearless Straw Hat captain storming Enies Lobby Tower of Justice to save his crew! Classic shonen rushdown fueled by pink steam Gear 2 speed and colossal Gear 3 bone inflation.',
    formsChainText: 'East Blue -> Gear 2 Enies Lobby -> Gear 3 Giant',
    forms: [
      {
        formName: 'East Blue Original Rubber',
        shortLabel: 'East Blue',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 EMERALD BAR',
        combatHighlight: 'Classic Gomu Gomu no Pistol, long-range Bazooka, and cannonball deflection.',
      },
      {
        formName: 'Gear 2 Enies Lobby',
        shortLabel: 'Gear 2 Steam',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 GOLDEN ARMOR',
        combatHighlight: 'Turbo blood-pumping pink steam unlocking blink-speed Jet Pistol!',
      },
      {
        formName: 'Gear 3 Giant Bone Balloon',
        shortLabel: 'Gear 3 Giant',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Inflates giant fists to crush CP9 iron gates and heavy guards!',
      },
      {
        formName: 'Enies Lobby Jet Gatling MAX',
        shortLabel: 'Jet Gatling MAX',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 NAKAMA WILL',
        combatHighlight: 'Unbreakable resolve against Rob Lucci — supersonic Jet Gatling barrage!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Gomu Gomu no Jet Bazooka',
        effectSummary: 'Supersonic dash palm strike blasting rivals toward arena ring-out edges.',
        damageTag: '265 DMG · Knockback',
      },
      {
        moveName: 'Descending Giant Axe',
        effectSummary: 'Colossal heel stomp from mid-air creating a wide seismic shockwave.',
        damageTag: '295 DMG · Guard Crush',
      },
      {
        moveName: 'Enies Lobby: Final Jet Gatling',
        effectSummary: 'Hundreds of rapid-fire punches trapping enemies inside a pressure storm.',
        damageTag: '460 DMG · Multi-Hit',
      },
      {
        moveName: '7-Hit Straw Hat Rush',
        effectSummary: 'Elastic 7-beat rubber melee string cornering opponents relentlessly.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Gomu Whip Spin Cancel',
        effectSummary: 'Cancel basic hits into a sweeping rubber kick to start air combos.',
        damageTag: 'Combo Starter',
      },
    ],
  },
  kaido: {
    name: 'Kaido of the Beasts',
    subtitle: 'Strongest Creature',
    fullTitle: 'Kaido of the Beasts — Strongest Creature',
    eraBadge: 'Wano Yonko · Onigashima Rooftop',
    unlockTag: 'Canon-Accurate Yonko Awakening · Hybrid Exceeds Dragon',
    lore:
      'In a one-on-one, always bet on Kaido! True to Wano canon: Azure Dragon dominates long-range airspace, while Beast-Human Hybrid surpasses the Dragon in lethal speed and Conqueror Hassaikai swings before igniting Flaming Drum Dragon!',
    formsChainText: 'Base -> Azure Dragon -> Hybrid Form (Stronger Than Dragon) -> Flaming Drum Dragon',
    forms: [
      {
        formName: 'King of the Beasts Base',
        shortLabel: 'Base Hassaikai',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 DRAGON SCALES',
        combatHighlight: 'Lightning-fast Thunder Bagua dashes backed by Conqueror super-armor.',
      },
      {
        formName: 'Azure Dragon (Uo Uo)',
        shortLabel: 'Azure Dragon',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 IMPERIAL SCALES',
        combatHighlight: 'Soars across the arena firing thermal Bolo Breath and slicing Kaifu wind blades.',
      },
      {
        formName: 'Beast-Human Hybrid (Stronger Than Dragon)',
        shortLabel: 'Conqueror Hybrid',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Surpasses the full Dragon form! Aggressive Ragnaraku slams & Drunken Bagua Haki.',
      },
      {
        formName: 'Flaming Drum Dragon (Kaen Daiko)',
        shortLabel: 'Flame Dragon',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 APOCALYPSE FLAME',
        combatHighlight: 'Shrouded in colossal magma dragon flames — searing everything on contact!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Thunder Bagua (Raimei Hakke)',
        effectSummary: 'Blinding club dash trailing black Conqueror lightning with hard stun.',
        damageTag: '335 DMG · Black Lightning',
      },
      {
        moveName: 'Kosanze Ragnaraku',
        effectSummary: 'Aerial spinning Hassaikai slam cracking the arena floor wide open.',
        damageTag: '360 DMG · Guard Break',
      },
      {
        moveName: 'Rising Dragon Flame Bagua',
        effectSummary: 'Transforms into Flaming Drum Dragon engulfing rivals in volcanic magma.',
        damageTag: '560 DMG · Burn',
      },
      {
        moveName: '7-Hit Beast Club Cleave',
        effectSummary: 'Crushing iron kanabo sweeps draining enemy guard stamina rapidly.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Club Cancel Bolo Breath',
        effectSummary: 'Cancel two heavy swings straight into a point-blank thermal beam.',
        damageTag: 'Ranged Cancel',
      },
    ],
  },
  loki_elbaf: {
    name: 'Prince Loki',
    subtitle: 'War God of Elbaf',
    fullTitle: 'Prince Loki — War God of Elbaf',
    bountyText: '฿ 2,600,000,000 (Special Bounty)',
    eraBadge: 'Elbaf Giant Kingdom · World Tree Yggdrasil',
    unlockTag: 'Elbaf Arc Showcase · Unique 4-Stage Mythic Ascension',
    lore:
      'The cursed prince of the warrior nation Elbaf wielding a legendary Devil Fruit! Shatter the Seastone chains beneath Yggdrasil, swing thunder warhammer Ragnir, and awaken into Black Dragon Níðhöggr.',
    formsChainText: 'Chained -> Ragnir -> Demigod -> Black Dragon Níðhöggr',
    forms: [
      {
        formName: 'Underworld Chained Prince',
        shortLabel: 'Chained Prince',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 ELBAF RUNES',
        combatHighlight: 'Wide ancient chain sweeps paired with innate Conqueror pressure.',
      },
      {
        formName: 'Unchained Hammer Ragnir',
        shortLabel: 'Hammer Ragnir',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 THUNDER ARMOR',
        combatHighlight: 'Shatters Seastone cuffs and summons purple-gold Ragnir lightning down Yggdrasil!',
      },
      {
        formName: 'Twilight Demigod Ragnarok',
        shortLabel: 'Demigod',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Hybrid form sprouting dark-lightning horns and wings to pierce all defenses.',
      },
      {
        formName: 'Mythical Black Dragon Níðhöggr',
        shortLabel: 'Dragon Níðhöggr',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 MYTHIC DRAGON',
        combatHighlight: 'Full awakening of the ancient root-gnawing dragon — dark thunder fills the sky!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Ragnir: Sky Thunder Verdict',
        effectSummary: 'Slams warhammer to summon 5 tracking ancient lightning pillars.',
        damageTag: '345 DMG · Tracking Bolt',
      },
      {
        moveName: 'Niflheim Chain Pull',
        effectSummary: 'Hurls dark-steel chains dragging enemies right into critical hammer range.',
        damageTag: '290 DMG · Pull & CC',
      },
      {
        moveName: 'Níðhöggr: Twilight of the Gods',
        effectSummary: 'Assumes colossal Black Dragon form sweeping dark flame across the map.',
        damageTag: '575 DMG · Mythic Ult',
      },
      {
        moveName: '7-Hit Giant War-God Swing',
        effectSummary: 'Massive Ragnir arc sweeping through entire enemy formations.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Elbaf Earthshaker Launch',
        effectSummary: 'Cancel melee hits with a seismic stomp launching rivals into thunder.',
        damageTag: 'Armor Break Cancel',
      },
    ],
  },
  bigmom_soul: {
    name: 'Yonko Big Mom',
    subtitle: 'Awakened Sun & Storm Homies',
    fullTitle: 'Charlotte Linlin — Yonko Big Mom (Prometheus & Hera/Zeus)',
    eraBadge: 'Totto Land & Onigashima · 3D Orbiting Homies',
    unlockTag: 'Canon 3D Homies Awakening: Orbiting Sun & Thundercloud',
    lore:
      'Ruler of Totto Land wielding the Soru Soru no Mi! Upon 3D Awakening in battle, Big Mom summons blazing Sun Prometheus and stormcloud Hera/Zeus orbiting her shoulders true to Onigashima canon alongside giant blade Napoleon.',
    formsChainText:
      'Blade Napoleon → Sun Prometheus → Orbiting Hera/Zeus & Prometheus → Tri-Homie Misery',
    forms: [
      {
        formName: 'Iron Balloon & Blade Napoleon',
        shortLabel: 'Blade Napoleon',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 IRON BALLOON',
        combatHighlight: 'Swings giant bicorne blade Napoleon launching terrain-piercing Ikoku waves.',
      },
      {
        formName: 'Orbiting Sun Prometheus',
        shortLabel: 'Sun Prometheus',
        hpBonusLabel: '+32% HP',
        hpLayerBadge: '×2 SOLAR GUARD',
        combatHighlight: '3D blazing Sun Prometheus orbits her shoulder, hurling homing fireballs.',
      },
      {
        formName: 'Twin Homie Awakening: Hera/Zeus & Prometheus',
        shortLabel: 'Storm & Sun',
        hpBonusLabel: '+55% HP',
        hpLayerBadge: '×3 ORBITING HOMIES',
        combatHighlight: 'True to anime: Hera/Zeus stormcloud & Prometheus orbit Big Mom simultaneously!',
      },
      {
        formName: 'Tri-Homie Fusion · Maser Cannon & Misery',
        shortLabel: 'Tri-Homie Misery',
        hpBonusLabel: '+78% HP',
        hpLayerBadge: '×4 EMPRESS FURY',
        combatHighlight: 'Unites Sun Fire + Lightning Cloud + Napoleon into a devastating Maser Cannon beam!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Heavenly Bonbons & Tenjin',
        effectSummary: 'Prometheus spits fireballs while Hera/Zeus rains surrounding thunderbolts.',
        damageTag: '330 DMG · 3D Fire & Bolt',
      },
      {
        moveName: 'Ikoku Sovereignty',
        effectSummary: 'Haki-imbued Napoleon slash firing a colossal shockwave pillar.',
        damageTag: '355 DMG · Shield Break',
      },
      {
        moveName: 'Maser Saber & Misery Fusion',
        effectSummary: 'All three Homies merge to fire a blinding thermo-electric laser.',
        damageTag: '570 DMG · Homie Ult',
      },
      {
        moveName: '7-Hit Cognac Flame & Storm',
        effectSummary: 'Blazing Napoleon slashes woven with lightning strikes from orbiting clouds.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Soul Pocus Solar Slam',
        effectSummary: 'Intimidates targets then calls Prometheus to detonate from overhead.',
        damageTag: 'Solar Burst Cancel',
      },
    ],
  },
  rayleigh_dark: {
    name: 'Silvers Rayleigh',
    subtitle: 'Dark King',
    fullTitle: 'Silvers Rayleigh — Dark King',
    bountyText: '฿ Legend of Roger Pirates',
    eraBadge: 'Sabaody Archipelago · Right Hand of the Pirate King',
    unlockTag: 'Master of Pure Tri-Color Haki (No Devil Fruit)',
    lore:
      'Legendary first mate of the Roger Pirates — who halted Admiral Kizaru with a single blade and swam across the Calm Belt! Pure sword mastery fused with Internal Destruction Ryuo Haki.',
    formsChainText: 'Sabaody Swordplay -> Tri-Color Haki MAX -> Prime Dark King',
    forms: [
      {
        formName: 'Calm Sabaody Swordsman',
        shortLabel: 'Sabaody Blade',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 CALM BLADE',
        combatHighlight: 'Light-speed parries immune to Seastone or Devil Fruit suppression.',
      },
      {
        formName: 'Internal Destruction Haki (Ryuo)',
        shortLabel: 'Internal Ryuo',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 GOLDEN HAKI',
        combatHighlight: 'No-touch Haki blasts bypass tough armor and shatter collars from within.',
      },
      {
        formName: 'Tri-Color Haki Mastery',
        shortLabel: 'Tri-Color Haki',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Dark King aura slows rival movements and grants +35% critical strike rate.',
      },
      {
        formName: 'Prime Dark King (Roger Era)',
        shortLabel: 'Prime Dark King',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 ROGER LEGEND',
        combatHighlight: 'Unleashes his youthful prime fighting beside Gol D. Roger across the Grand Line!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Dark King Light-Intercept Slash',
        effectSummary: 'Diagonal dash slash cutting projectiles out of the air and countering.',
        damageTag: '315 DMG · Counter',
      },
      {
        moveName: 'Twin Internal Ryuo Palm',
        effectSummary: 'Projects high-grade Armament waves through blocks for true damage.',
        damageTag: '300 DMG · True Damage',
      },
      {
        moveName: 'Conqueror Freeze: Abyssal Cut',
        effectSummary: 'Freezes the arena with Conqueror pressure before a lethal draw strike.',
        damageTag: '530 DMG · Unblockable',
      },
      {
        moveName: '7-Hit Dark King Swordplay',
        effectSummary: 'Crisp blade arcs chained with Haki palm blasts for frame-tight knockback.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Sabaody Backstep Launch',
        effectSummary: 'Slips behind the opponent after strike two to open aerial combos.',
        damageTag: 'Backstab Cancel',
      },
    ],
  },
  blackbeard_dark: {
    name: 'Marshall D. Teach',
    subtitle: 'Yonko Blackbeard',
    fullTitle: 'Marshall D. Teach — Yonko Blackbeard',
    eraBadge: 'Hachinosu Pirate Island · Breaker of History',
    unlockTag: 'Only Fighter Wielding Dual Devil Fruits Simultaneously',
    lore:
      'The sole pirate in history to wield two terrifying powers at once: his right hand pulls and nullifies Devil Fruits with Yami Yami darkness, while his left shatters space with Gura Gura quakes!',
    formsChainText: 'Yami Yami Darkness -> Dual Fruits Yami + Gura Quake',
    forms: [
      {
        formName: 'Yami Yami Power-Draining Darkness',
        shortLabel: 'Yami Darkness',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 BLACK VORTEX',
        combatHighlight: 'Spreads Black Hole across the floor and drags targets in with Kurouzu.',
      },
      {
        formName: 'Devil Fruit Nullification',
        shortLabel: 'Nullify Seal',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 DARK ARMOR',
        combatHighlight: 'Grabs enemies to lock skill cooldowns for 2.5s and steal Rage!',
      },
      {
        formName: 'Dual Fruits: Yami + Gura Quake',
        shortLabel: 'Dual Yami+Gura',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Right hand pulls rivals into point-blank range, left hand cracks the air!',
      },
      {
        formName: 'Hachinosu Age of Chaos',
        shortLabel: 'World-Shatter',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 DUAL FRUIT APEX',
        combatHighlight: 'Detonates Liberation dark spheres alongside screen-tilting island quakes!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Kurouzu: Black Vortex',
        effectSummary: 'Dark gravity forcibly yanks distant rivals straight into your fist.',
        damageTag: '280 DMG · Forced Pull',
      },
      {
        moveName: 'Gura Quake Shatter',
        effectSummary: 'Cracks the air with white shockwaves piercing through guard stances.',
        damageTag: '355 DMG · Guard Break',
      },
      {
        moveName: 'Zehahaha: Eclipse & Mega Quake',
        effectSummary: 'Submerges the arena in darkness before a double-quake finisher.',
        damageTag: '565 DMG · Dual Ult',
      },
      {
        moveName: '7-Hit Dark Claw & Quake Fist',
        effectSummary: 'Alternating darkness pulls and quake punches keeping targets locked.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Vortex Into Air-Crack Slam',
        effectSummary: 'Teach’s signature string: pull close and blast rivals to the edge.',
        damageTag: 'High-DMG Cancel',
      },
    ],
  },
  shanks_crimson: {
    name: 'Red-Haired Shanks',
    subtitle: 'Conqueror Haki',
    fullTitle: 'Red-Haired Shanks — Conqueror Haki',
    eraBadge: 'Current Yonko · Killer of Observation Haki',
    unlockTag: 'Apex Crimson Conqueror Haki · One-Hit Kamusari',
    lore:
      'The man who entrusted the Straw Hat to Luffy and ended the Marineford War single-handedly! Sabre Gryphon crackles with dense crimson-black Conqueror lightning, peering 10 seconds ahead to unleash Divine Departure.',
    formsChainText: 'Yonko Swordsman -> Divine Departure Kamusari',
    forms: [
      {
        formName: 'Yonko Swordsman Gryphon',
        shortLabel: 'Gryphon Blade',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 CRIMSON EDGE',
        combatHighlight: 'Blinding draw speed paired with Future-Sight Observation Haki.',
      },
      {
        formName: 'Long-Range Crimson Conqueror (Wi-Fi Haki)',
        shortLabel: 'Crimson Bolt',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 EMPEROR HAKI',
        combatHighlight: 'Projects Conqueror lightning across the entire arena to stun from afar!',
      },
      {
        formName: 'Observation Killer · 10s Future Sight',
        shortLabel: '10s Foresight',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Disables enemy perfect dodges while every slash crackles with black lightning!',
      },
      {
        formName: 'True Divine Departure: Kamusari',
        shortLabel: 'Kamusari',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 CRIMSON EMPEROR',
        combatHighlight: 'Leaps across the waves to unleash the Pirate King’s signature technique!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Gryphon Crimson Crescent',
        effectSummary: 'Blazing red crescent wave cutting through obstacles at extreme speed.',
        damageTag: '330 DMG · Piercing',
      },
      {
        moveName: 'Sky-Splitting Conqueror Burst',
        effectSummary: 'Radial Haki explosion blowing away enemies mid-combo.',
        damageTag: '295 DMG · Peel & Stun',
      },
      {
        moveName: 'Divine Departure: Kamusari',
        effectSummary: 'Blink slash with delayed black-crimson Conqueror dragon detonation.',
        damageTag: '580 DMG · True Crit',
      },
      {
        moveName: '7-Hit One-Arm Sword Tempest',
        effectSummary: 'Rapid single-arm cuts charging the Rage gauge in seconds.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Conqueror Flash Launch',
        effectSummary: 'Shadow-steps behind foes after hit two for an upward launcher.',
        damageTag: 'Blink Cancel',
      },
    ],
  },
  roger_king: {
    name: 'Gol D. Roger',
    subtitle: 'Pirate King',
    fullTitle: 'Gol D. Roger — Pirate King',
    eraBadge: 'Pinnacle of Pirate History · Laugh Tale',
    unlockTag: 'Highest Bounty in History · Unmatched Supremacy',
    lore:
      'Wealth, fame, power — the man who attained everything this world has to offer! Needing no Devil Fruit, Supreme Grade cutlass Ace coated in Roger’s Conqueror Haki alone brought the Grand Line to its knees.',
    formsChainText: 'Grand Line Legend -> Supreme Conqueror Ace',
    forms: [
      {
        formName: 'Captain of the Oro Jackson',
        shortLabel: 'Legend',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 KING SPIRIT',
        combatHighlight: 'Every swing of Ace fires no-touch gold-and-black lightning arcs.',
      },
      {
        formName: 'No-Touch Clash · Sky-Splitter',
        shortLabel: 'Sky-Splitter',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 IMPERIAL GOLD',
        combatHighlight: 'Clashes evenly with Whitebeard — huge speed and armor penetration boost!',
      },
      {
        formName: 'Awakened Supreme Blade Ace',
        shortLabel: 'Supreme Blade Ace',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Golden aura blazes along the cutlass edge, granting light-hit stagger immunity.',
      },
      {
        formName: 'Pirate King · Supreme Conqueror',
        shortLabel: 'Pirate King',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 ONE PIECE APEX',
        combatHighlight: 'Ushers in the Great Pirate Era — original Kamusari blasts away all defenses!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Original Divine Departure (Kamusari)',
        effectSummary: 'Joyful one-handed slash sending Kozuki Oden flying through giant trees!',
        damageTag: '350 DMG · Far Knockback',
      },
      {
        moveName: 'God Valley Breaker',
        effectSummary: 'Mid-range gold-black blitz shattering every defensive skill.',
        damageTag: '340 DMG · 100% Guard Break',
      },
      {
        moveName: 'Laugh Tale: Great Pirate Era',
        effectSummary: 'Gathers apex Conqueror Haki for a diagonal slash that fractures the sky.',
        damageTag: '600 DMG · Supreme Ult',
      },
      {
        moveName: '7-Hit Pirate King Cutlass',
        effectSummary: 'Seven regal swings of Ace laced with cascading Conqueror sparks.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'No-Touch Shockwave Lift',
        effectSummary: 'Projects pure Haki force from the blade tip suspending rivals mid-air.',
        damageTag: 'No-Touch Cancel',
      },
    ],
  },
  katakuri_mochi: {
    name: 'Charlotte Katakuri',
    subtitle: 'Sweet Commander',
    fullTitle: 'Charlotte Katakuri — Sweet Commander',
    eraBadge: 'Mirror World · Undefeated Totto Land Warrior',
    unlockTag: 'Future-Sight & Paramecia Awakening Specialist',
    lore:
      'The undefeated Big Mom Commander whose back has never touched the ground! Reshapes his Mochi body with Future-Sight Observation Haki like a Logia, spins trident Mogura, and summons floating Muso Donuts.',
    formsChainText: 'Future Sight -> Mochi Awakening -> Muso Donuts & Zangiri Mochi',
    forms: [
      {
        formName: 'Future Sight & Trident Mogura',
        shortLabel: 'Future Sight',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 FUTURE SIGHT',
        combatHighlight: 'Morphs his Mochi body around incoming strikes before they land.',
      },
      {
        formName: 'Paramecia Mochi Awakening',
        shortLabel: 'Mochi Awakening',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 HARDENED MOCHI',
        combatHighlight: 'Turns the Mirror World floor into adhesive Mochi slowing rival movement.',
      },
      {
        formName: 'Floating Muso Donuts Array',
        shortLabel: 'Muso Donuts',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Square Armament-hardened fists erupt from floating Donut portals!',
      },
      {
        formName: 'Honorable Duel · Zangiri Mochi',
        shortLabel: 'Zangiri Mochi',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 CONQUEROR CLASH',
        combatHighlight: 'Removes his scarf for a fair duel — spinning spiked Conqueror wheel crush!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Kaku Mochi: Block Punch',
        effectSummary: 'Compressed square Armament Mochi fist bruising both blocking hands.',
        damageTag: '295 DMG · Block Crush',
      },
      {
        moveName: 'Chikara Mochi: Twin Donuts',
        effectSummary: 'Opens dual portals slamming foes simultaneously from left and right.',
        damageTag: '310 DMG · Pincer',
      },
      {
        moveName: 'Zangiri Mochi Overdrive',
        effectSummary: 'Transforms into a high-speed spiked wheel smashing targets into the floor.',
        damageTag: '510 DMG · Grab & Slam',
      },
      {
        moveName: '7-Hit Mogura Drill Thrust',
        effectSummary: 'Twisting Mochi Tsuki thrusts pinning enemies against mirror walls.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Future-Sight Morph Counter',
        effectSummary: 'Shifts around attacks to counter and snare enemy ankles.',
        damageTag: 'Snare Cancel',
      },
    ],
  },
  enel_god: {
    name: 'God Enel',
    subtitle: '200 Million Volts',
    fullTitle: 'God Enel — 200 Million Volts',
    bountyText: '฿ 500,000,000+ (Blue Sea Estimate)',
    eraBadge: 'Skypiea Sky Island · Lightning Deity',
    unlockTag: 'Goro Goro Logia · Unrivaled Long-Range Zoning',
    lore:
      'The self-proclaimed God ruling Upper Yard 10,000 meters in the sky! The Goro Goro Logia grants lightning-speed teleportation, island-wide Mantra foresight, and the 200-Million-Volt Amaru avatar.',
    formsChainText: 'Goro Goro Lightning -> Island-Breaker Raigo -> 200M Volt Amaru',
    forms: [
      {
        formName: 'Goro Goro Lightning & Mantra',
        shortLabel: 'Goro Lightning',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 30M VOLT CHARGE',
        combatHighlight: 'Strikes back-drums to unleash Hino Thunderbirds and Kiten wolves.',
      },
      {
        formName: 'God’s Judgment: El Thor',
        shortLabel: 'El Thor 100M V',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 GOLDEN VOLTAGE',
        combatHighlight: 'Calls a blinding pillar of lightning directly onto targets anywhere on the map!',
      },
      {
        formName: 'Raigo Island-Annihilation Sphere',
        shortLabel: 'Raigo Sphere',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 THUNDER ARMOR',
        combatHighlight: 'Maxim stormclouds blanket the sky chaining continuous high-voltage arcs.',
      },
      {
        formName: '200 Million Volts · Amaru Avatar',
        shortLabel: '200M V Amaru',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 200M VOLT GOD',
        combatHighlight: 'Ascends into a colossal deity composed of pure incandescent electricity!',
      },
    ],
    keybindChips: [
      {
        moveName: 'El Thor: Pillar of Judgment',
        effectSummary: 'Drops a massive sky-to-ground lightning beam causing AoE paralysis.',
        damageTag: '310 DMG · Long-Range',
      },
      {
        moveName: '60 Million Volt: Julungul Dragon',
        effectSummary: 'Summons a winding lightning dragon hunting foes across the arena.',
        damageTag: '295 DMG · Homing Dragon',
      },
      {
        moveName: '200,000,000V Amaru & Raigo',
        effectSummary: 'Drops a colossal storm sphere vaporizing the zone with 200M Volts.',
        damageTag: '535 DMG · Arena Nuke',
      },
      {
        moveName: '7-Hit Golden Staff Strike',
        effectSummary: 'Superheated Nonosama Bo sweeps chained with tricky lightning blinks.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Lightning Warp Shock',
        effectSummary: 'Turns into electricity passing through rivals and bursting 30M Volts behind.',
        damageTag: 'Teleport Cancel',
      },
    ],
  },
  fujitora_gravity: {
    name: 'Admiral Fujitora',
    subtitle: 'Violet Gravity',
    fullTitle: 'Admiral Fujitora — Violet Gravity',
    bountyText: 'Marine Admiral (3B Cross Guild)',
    eraBadge: 'New World Marine HQ · Dressrosa',
    unlockTag: 'Honorable Blind Swordsman · Orbital Meteor Summoner',
    lore:
      'Admiral Issho blinded himself so he would never witness the world’s corruption! Draws Supreme Grade shikomizue Yakuza Kasen to bend Zushi Zushi gravity and pull flaming meteors from orbit.',
    formsChainText: 'Gravity Blade -> Hell Meteor -> Ferocious Tiger',
    forms: [
      {
        formName: 'Gravity Iai Quick-Draw',
        shortLabel: 'Gravity Blade',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 GRAVITY FIELD',
        combatHighlight: 'Projects violet gravity fields pinning rival jumps and dashes.',
      },
      {
        formName: 'Descending Orbital Meteors',
        shortLabel: 'Meteor Strike',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 HUMANE JUSTICE',
        combatHighlight: 'Pulls flaming space rocks straight through cover and defenses!',
      },
      {
        formName: 'Moko: Horizontal Ferocious Tiger',
        shortLabel: 'Ferocious Tiger',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 ADMIRAL ARMOR',
        combatHighlight: 'Launches horizontal gravity shockwaves capable of carving Dressrosa cliffs!',
      },
      {
        formName: 'Skyward Rubble Apocalypse',
        shortLabel: 'Rubble Meteor',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 PURPLE TIGER',
        combatHighlight: 'Levitates thousands of tons of island debris overhead and crushes the arena!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Jigoku Tabi: Gravity Pit',
        effectSummary: 'Crushes enemies into a deep gravity crater with stun and -40% speed.',
        damageTag: '285 DMG · Gravity Pin',
      },
      {
        moveName: 'Juriki: Ferocious Tiger',
        effectSummary: 'Sweeps blade unleashing violet force blasting foes straight out of bounds.',
        damageTag: '325 DMG · Mega Knockback',
      },
      {
        moveName: 'Fleet-Breaker Meteor Rain',
        effectSummary: 'Summons a blazing giant meteor followed by crushing gravity aftershocks.',
        damageTag: '545 DMG · Meteor Blast',
      },
      {
        moveName: '7-Hit Yakuza Kasen Draw',
        effectSummary: 'Crisp iaijutsu slashes paired with anti-gravity vortexes.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Reverse-Gravity Lift',
        effectSummary: 'Inverts gravity underfoot suspending targets helplessly in mid-air.',
        damageTag: 'Zero-G Cancel',
      },
    ],
  },
  sengoku_buddha: {
    name: 'Fleet Admiral Sengoku',
    subtitle: 'Golden Buddha',
    fullTitle: 'Fleet Admiral Sengoku — Golden Buddha',
    bountyText: 'Supreme Marine Fleet Admiral',
    eraBadge: 'Marineford HQ · Master Strategist',
    unlockTag: 'Mythical Zoan Daibutsu & Golden Shockwave Palm',
    lore:
      'The Supreme Fleet Admiral commanding Marineford who pursued Roger and Whitebeard for decades! Transforms via the Mythical Zoan Hito Hito no Mi, Model: Daibutsu into a colossal golden Buddha firing shockwave palms.',
    formsChainText: 'Fleet Admiral -> Golden Buddha Daibutsu',
    forms: [
      {
        formName: 'Fleet Admiral Strategist',
        shortLabel: 'Fleet Admiral',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 REIGNING JUSTICE',
        combatHighlight: 'Commands all three Haki types with rock-solid Marine defensive poise.',
      },
      {
        formName: 'Golden Body Conqueror Ward',
        shortLabel: 'Golden Ward',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 ADAMANTINE GOLD',
        combatHighlight: 'Radiates golden aura reducing incoming damage by 25% with melee recoil.',
      },
      {
        formName: 'Golden Buddha Daibutsu',
        shortLabel: 'Golden Buddha',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 BUDDHA ARMOR',
        combatHighlight: 'Towers over the execution platform as a gleaming statue with heavy super-armor!',
      },
      {
        formName: 'Marineford Shockwave Palm',
        shortLabel: 'Max Buddha Palm',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 MYTHICAL ZOAN',
        combatHighlight: 'Golden shockwave blasts clashing evenly against Blackbeard’s Gura Gura quakes!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Daibutsu: Golden Shockwave Palm',
        effectSummary: 'Fires a sweeping golden blast knocking back entire enemy frontlines.',
        damageTag: '340 DMG · Wide Wave',
      },
      {
        moveName: 'Indestructible Golden Bell',
        effectSummary: 'Raises an absorbing golden barrier that detonates outward on impact.',
        damageTag: '275 DMG · Absorb Shield',
      },
      {
        moveName: 'Thousand-Palm Buddha Verdict',
        effectSummary: 'Grows to apex Daibutsu scale slamming rapid golden shockwaves across the bay.',
        damageTag: '550 DMG · Daibutsu Ult',
      },
      {
        moveName: '7-Hit Vajra Palm Strikes',
        effectSummary: 'Heavy, disciplined strikes that shred blocking stamina quickly.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Golden Palm Lift Cancel',
        effectSummary: 'Cancels punches with an upward shockwave lifting targets skyward.',
        damageTag: 'Shockwave Cancel',
      },
    ],
  },
  smoker_white: {
    name: 'Vice Admiral Smoker',
    subtitle: 'White Hunter',
    fullTitle: 'Vice Admiral Smoker — White Hunter',
    bountyText: 'G-5 New World Base Commander',
    eraBadge: 'Loguetown -> Alabasta -> Punk Hazard G-5',
    unlockTag: 'Devil Fruit Counter With Seastone-Tipped Jitte',
    lore:
      'The relentless Marine chasing the Straw Hats from Loguetown straight into the New World! Wields the Seastone-tipped Nanashaku Jitte to nullify Devil Fruit powers alongside mobile Moku Moku smoke.',
    formsChainText: 'Moku Moku Seastone Jitte -> White Smoke Logia & Black Armament',
    forms: [
      {
        formName: 'Loguetown Captain · Seastone Jitte',
        shortLabel: 'Seastone Jitte',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 FRUIT COUNTER',
        combatHighlight: 'Seastone tip weakens attacks from Devil Fruit opponents on hit!',
      },
      {
        formName: 'White Blow & White Snake Bind',
        shortLabel: 'White Snake',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 SMOKE SHROUD',
        combatHighlight: 'Launches dense tracking smoke plumes binding enemies mid-air.',
      },
      {
        formName: 'G-5 Vice Admiral · Black Armament',
        shortLabel: 'G-5 Armament',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 G-5 ARMOR',
        combatHighlight: 'Coats rocket smoke punches and the Jitte in hardened black Armament Haki!',
      },
      {
        formName: 'Hyper-Jet White Launcher Storm',
        shortLabel: 'White Launcher',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 WHITE HUNTER',
        combatHighlight: 'Turns into a roaring white smoke jet pinning rivals straight to the floor!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Seastone White Launcher',
        effectSummary: 'Smoke-jet rush closing the gap instantly to seal Devil Fruit abilities.',
        damageTag: '280 DMG · Skill Seal',
      },
      {
        moveName: 'White Vine Cyclone',
        effectSummary: 'Traps foes in a dense swirling smoke column before slamming them down.',
        damageTag: '295 DMG · Vortex Pin',
      },
      {
        moveName: 'G-5 Unyielding Justice',
        effectSummary: 'Blanks the zone in smoke fog before a rapid Haki Jitte beatdown.',
        damageTag: '485 DMG · Seastone Rush',
      },
      {
        moveName: '7-Hit Jitte & Smoke Fist',
        effectSummary: 'Safe mid-range pokes via extensible smoke arms.',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Logia Smoke Phase Counter',
        effectSummary: 'Dissolves into smoke through attacks to strike with the Jitte from behind.',
        damageTag: 'Logia Phase Cancel',
      },
    ],
  },
  usopp_sogeking: {
    name: 'Sniper King Sogeking',
    subtitle: 'Straw Hats Pre-Time-Skip',
    fullTitle: 'Sniper King Sogeking & Pre-TS Straw Hat Crew',
    bountyText: '฿ 30,000,000 -> Enies Lobby Legend',
    eraBadge: 'Water 7 · Enies Lobby · Thriller Bark · Sabaody',
    unlockTag: 'Unites All 9 Classic Pre-Time-Skip Straw Hat Crewmates!',
    lore:
      '"Sniper Island is right inside your heart!" From Sogeking firing the Firebird Star to ignite the World Government flag for Robin — the Pre-TS collection brings back all 9 beloved Straw Hats at their nostalgic peak!',
    formsChainText:
      'Full 9 Pre-TS Crew: Luffy, Zoro, Sanji, Nami, Sogeking, Chopper, Robin, Franky, Brook',
    forms: [
      {
        formName: 'Sogeking & Storm Navigator Nami',
        shortLabel: 'Sogeking / Nami',
        hpBonusLabel: 'Base',
        hpLayerBadge: '×1 OPENING LINEUP',
        combatHighlight: 'Giant slingshot Kabuto Firebird Star paired with Clima-Tact lightning control.',
      },
      {
        formName: 'Robin, Franky & Brook (Tactical Trio)',
        shortLabel: 'Robin / Franky / Brook',
        hpBonusLabel: '+30% HP',
        hpLayerBadge: '×2 CREW SYNERGY',
        combatHighlight: '3-hero Tag synergy: flower clutches, Cola Coup de Vent & Yahazu Giri frost cuts!',
      },
      {
        formName: 'Wings of the Captain: Zoro Asura & Sanji Diable',
        shortLabel: 'Zoro & Sanji Pre-TS',
        hpBonusLabel: '+50% HP',
        hpLayerBadge: '×3 CONQUEROR ARMOR',
        combatHighlight: 'Nine-Sword Asura and Diable Jambe shatter CP9’s Iron Body Tekkai!',
      },
      {
        formName: 'Chopper Monster Point & Enies Lobby Stand',
        shortLabel: '9 Straw Hats Unite',
        hpBonusLabel: '+75%+ HP',
        hpLayerBadge: '×4 ENIES LOBBY LEGEND',
        combatHighlight: 'All 9 crewmates unite atop the Tower of Justice for peak team firepower!',
      },
    ],
    keybindChips: [
      {
        moveName: 'Hissatsu: Firebird Star',
        effectSummary: 'Blazing phoenix projectile launched from Kabuto across any distance.',
        damageTag: '295 DMG · Long Burn',
      },
      {
        moveName: 'Atlas Comet & Smoke Trap',
        effectSummary: 'Fires four explosive stars in formation while leaping safely backward.',
        damageTag: '270 DMG · Zone Trap',
      },
      {
        moveName: 'Enies Lobby: Straw Hat Barrage',
        effectSummary: 'Calls Straw Hat crewmates for an anime-faithful combined finisher.',
        damageTag: '505 DMG · 3-Hero Volley',
      },
      {
        moveName: '7-Hit Lead Star & 10-Ton Hammer',
        effectSummary: 'Long-range snipes capped with a hilarious 10-ton hammer slam!',
        damageTag: '7-Hit Combo',
      },
      {
        moveName: 'Backflip Explosive Shot',
        effectSummary: 'Tumbles backward firing an explosive pellet right at enemy feet.',
        damageTag: 'Kite Cancel',
      },
    ],
  },
};

const LANDING_WANTED_EMBLEM_PRESETS_EN: Record<
  string,
  Pick<LandingWantedEmblemPreset, 'labelVi' | 'posterTitleVi' | 'fleetRankVi'>
> = {
  emblem_straw_hat: {
    labelVi: 'Luffy (Post-TS · Fish-Man Isle)',
    posterTitleVi: 'FISH-MAN ISLE LUFFY · SS → NIKA SSS+',
    fleetRankVi: 'CAPTAIN OF THE GRAND FLEET OF FREEDOM',
  },
  emblem_crimson_haki: {
    labelVi: 'Red-Haired Conqueror',
    posterTitleVi: 'CONQUEROR SWORDSMAN · CRIMSON HAKI',
    fleetRankVi: 'NEW WORLD YONKO CONTENDER',
  },
  emblem_pirate_king: {
    labelVi: 'Heir to the Pirate King',
    posterTitleVi: 'HEIR TO THE TREASURE OF LAUGH TALE',
    fleetRankVi: 'GRAND LINE LEGEND',
  },
  emblem_oni_emperor: {
    labelVi: 'War God of the Beasts',
    posterTitleVi: 'ONIGASHIMA DRAGON EMPEROR · INVINCIBLE',
    fleetRankVi: 'GOVERNOR-GENERAL OF THE BEAST PIRATES',
  },
  emblem_elbaf_god: {
    labelVi: 'Prince of Elbaf',
    posterTitleVi: 'RAGNIR WAR GOD · YGGDRASIL',
    fleetRankVi: 'ANCIENT DESTROYER OF ELBAF',
  },
  emblem_admiral_justice: {
    labelVi: 'Admiral Justice',
    posterTitleVi: 'GRAVITY SWORDSMAN · HUMANE JUSTICE',
    fleetRankVi: 'ADMIRAL-CLASS PIRATE HUNTER',
  },
};

const LANDING_CAPTAIN_NAME_SUGGESTIONS_EN: readonly string[] = [
  'STRAW_HAT_FLEET',
  'EAST_BLUE_EMPEROR',
  'SUN_GOD_NIKA',
  'WANO_BLADE_SAINT',
  'ELBAF_WAR_GOD',
] as const;

const LANDING_HERO_SLIDES_EN: Record<
  string,
  Omit<
    LandingHeroSlideSpec,
    'id' | 'indexLabel' | 'backdropChain' | 'kenBurnsVariant' | 'objectPosition' | 'accentHex' | 'primaryAction' | 'secondaryAction' | 'spotlightBadgeText' | 'cameos'
  > & {
    cameos: Record<string, { nameVi: string; tagVi: string }>;
  }
> = {
  'slide-grandline-legends': {
    pillTitleVi: '43 Canon Fighters',
    pillSubVi: 'Fish-Man Isle Luffy SS → Gear 5 SSS+',
    sealBadgeVi: 'GRAND BATTLE GROUNDS · WEBRTC & WEBGL2',
    telemetryTag: '60 FPS · ZERO DOWNLOAD',
    headlineTopVi: '3D Pirate Arena Clash',
    headlineBottomVi: '43 Legends Live In Browser',
    leadBodyVi:
      'Drop straight into 60 FPS combat with zero installation. Master all 43 anime-faithful fighters, each packing all 4 transformation tiers on a single base unit:',
    highlightFocusVi:
      'Luffy (Fish-Man Island) Tier SS → Gear 4 Boundman / Snakeman → Gear 5 Nika SSS+',
    tailBodyVi:
      'with dedicated per-form skill keybinds and a 1,000,000 Beri starter Wanted Bounty.',
    primaryCtaLabelVi: 'Play Now In Browser — Zero Install',
    secondaryCtaLabelVi: 'Register For Free Going Merry & Luffy',
    spotlightEyebrowVi: 'Featured Fighter Dossier',
    spotlightTitleVi: 'Fish-Man Isle Luffy & Onigashima Coat',
    spotlightDescVi:
      'Evolve from the iconic New World Fish-Man Island vest up to Gear 4 & Sun God Nika, plus the 3D Wano Yonko Coat.',
    cameos: {
      'c-luffy-fmi': { nameVi: 'Fish-Man Isle Luffy', tagVi: 'Base Unit · Tier SS' },
      'c-luffy-nika': { nameVi: 'Gear 5 Sun God Nika', tagVi: 'Awakened · SSS+' },
      'c-luffy-cape': { nameVi: 'Onigashima Coat', tagVi: '3D Wano Wardrobe' },
    },
  },
  'slide-yonko-awakening-pets': {
    pillTitleVi: 'Prince Loki & Yonko',
    pillSubVi: 'Ragnir · Níðhöggr · Prometheus & Hera',
    sealBadgeVi: 'NEW ELBAF ARC · 2,850 HP ARMORED BAR',
    telemetryTag: '4-STAGE ASCENSION · 3D HOMIES',
    headlineTopVi: 'Prince Loki of Elbaf',
    headlineBottomVi: '& 3D Yonko Awakenings',
    leadBodyVi:
      'Shatter limits with Multi-Layer Armored HP Bars exceeding 2,000+ HP in high-stakes clashes:',
    highlightFocusVi:
      'Prince Loki swinging Ragnir into Black Dragon Níðhöggr SSS+, Big Mom summoning Prometheus & Hera, Flame Dragon Kaido',
    tailBodyVi:
      'paired with a 3D Wardrobe spanning Sabaody Archipelago, Fish-Man Island, Onigashima Rooftop, and Elbaf.',
    primaryCtaLabelVi: 'Test Prince Loki & Yonko Forms',
    secondaryCtaLabelVi: 'Register For Free Going Merry & Luffy',
    spotlightEyebrowVi: 'Mythic Power Trio',
    spotlightTitleVi: 'Elbaf Black Dragon & Orbiting Homies',
    spotlightDescVi:
      'Uncropped character portraits paired with real-time 3D orbiting companions rendered smoothly at 60 FPS.',
    cameos: {
      'c-loki': { nameVi: 'Prince Loki Elbaf', tagVi: 'Ragnir · SSS+' },
      'c-bigmom': { nameVi: 'Yonko Big Mom', tagVi: 'Prometheus & Hera' },
      'c-kaido': { nameVi: 'Hybrid Kaido', tagVi: 'Hassaikai · SSS' },
    },
  },
  'slide-naval-flagships-arenas': {
    pillTitleVi: '8 Ships & 100% Rage',
    pillSubVi: 'Going Merry → Sunny → Naglfar Elbaf',
    sealBadgeVi: '2V2 / 5V5 SHIP COUNCIL VOTING',
    telemetryTag: '8 FLAGSHIPS · 11 ARENAS',
    headlineTopVi: '8 Legendary Flagships',
    headlineBottomVi: '& 100% Rage Naval Broadside',
    leadBodyVi:
      'Upgrade warships from Lv.1 to Lv.10, vote on your squad’s flagship before 2v2 / 5v5 battles, and trigger automatic artillery barrages at 100% Ship Rage:',
    highlightFocusVi:
      'Gaon Cannon, Polar Tang Venom Torpedoes, Moby Dick Quake Shield & Ragnarok Black Thunder',
    tailBodyVi:
      'across 11 destructible arenas from Fish-Man Island and Marineford to Yggdrasil Elbaf.',
    primaryCtaLabelVi: 'Explore 8 Flagships & 100% Rage Cannons',
    secondaryCtaLabelVi: 'Explore 11 3D Arenas',
    spotlightEyebrowVi: 'Tactical Naval Fleet',
    spotlightTitleVi: 'From Going Merry To Naglfar Elbaf',
    spotlightDescVi:
      'Every flagship directly boosts HP, ATK, DEF, and Starting Rage while unleashing signature 3D artillery volleys.',
    cameos: {
      'c-ship-sunny': { nameVi: 'Thousand Sunny', tagVi: 'Gaon Cannon · SSS+' },
      'c-ship-oro': { nameVi: 'Oro Jackson', tagVi: 'Conqueror Salvo · SSS+' },
      'c-ship-naglfar': { nameVi: 'Naglfar Elbaf', tagVi: 'Ragnarok Bolt · SSS+' },
    },
  },
  'slide-ranked-seat-lobby': {
    pillTitleVi: '6★ Ranked & Draft',
    pillSubVi: '1v1 · 2v2 · 5v5 & Cloud Save',
    sealBadgeVi: '6-STAR PRESTIGE TOWER · LIVE SERVER',
    telemetryTag: '100 RP = +1★ · STAR SHIELD',
    headlineTopVi: '6-Star Prestige Road',
    headlineBottomVi: '& Live Waiting-Seat Lobby',
    leadBodyVi:
      'Climb fairly on pure skill with Brave Points (RP) and automatic Star Protection Shields at 60 RP:',
    highlightFocusVi:
      'Interactive 1v1 / 2v2 / 5v5 Seat Lobby, 2-Phase Match Draft & 100,000,000 ฿ Mastery Sanctum',
    tailBodyVi:
      'with full Cloud synchronization for Fighters, Flagships, Outfits, and Bounty across PC & Mobile.',
    primaryCtaLabelVi: 'Play Now In Browser — Zero Install',
    secondaryCtaLabelVi: 'Register For Free Going Merry & Luffy',
    spotlightEyebrowVi: 'Competitive Ladder',
    spotlightTitleVi: '6★ Ranked & Top Wanted Ledger',
    spotlightDescVi:
      'Take seats with squadmates, run 2-phase Draft & Flagship votes, or solo-queue into battle in seconds.',
    cameos: {
      'c-rank-roger': { nameVi: 'Pirate King 6★', tagVi: '5,564,800,000 ฿' },
      'c-rank-shanks': { nameVi: 'Live Seat Lobby', tagVi: '1v1 · 2v2 · 5v5' },
      'c-rank-rayleigh': { nameVi: '100M ฿ Mastery', tagVi: 'Tri-Color Haki' },
    },
  },
};

const LANDING_FEATURED_MOTION_EN: Record<
  string,
  Pick<
    LandingFeaturedMotionItem,
    'categoryBadgeVi' | 'eraTagVi' | 'titleVi' | 'subtitleVi' | 'descriptionVi' | 'statPillVi' | 'ctaLabelVi'
  >
> = {
  'feat-luffy-fishman': {
    categoryBadgeVi: 'ALL-IN-ONE BASE EVOLUTION',
    eraTagVi: 'FISH-MAN ISLAND → EGGHEAD',
    titleVi: 'Luffy (Post-TS · Fish-Man Island)',
    subtitleVi: 'Tier SS → Gear 2/3/4 (SS) → Gear 5 Nika (SSS+)',
    descriptionVi:
      'Returns from 2 years of training in his iconic Fish-Man Island crimson vest! Houses Red Hawk, Gear 4 Boundman/Snakeman, and Sun God Nika awakening on one unified fighter.',
    statPillVi: '฿ 3,000,000,000 · SS → SSS+',
    ctaLabelVi: 'Fight With Luffy (Fish-Man Isle)',
  },
  'feat-luffy-onigashima-cape': {
    categoryBadgeVi: 'SABAODY → ELBAF WARDROBE',
    eraTagVi: 'ONIGASHIMA ROOFTOP · WANO',
    titleVi: 'Luffy Wano Onigashima Coat Skin',
    subtitleVi: 'Anime-Faithful Draped Black Yonko Cape',
    descriptionVi:
      'Exclusive unlockable 3D look for Luffy: physics-draped black captain coat billowing with every Ryuo punch and red-black Conqueror lightning flash.',
    statPillVi: '3D WARDROBE UNLOCK · MYTHIC',
    ctaLabelVi: 'Open 3D Outfit Wardrobe',
  },
  'feat-bigmom-homies': {
    categoryBadgeVi: '3D ORBITING COMPANIONS',
    eraTagVi: 'TOTTO LAND × ONIGASHIMA',
    titleVi: 'Yonko Big Mom · Prometheus & Hera',
    subtitleVi: 'Summons Orbiting Sun & Stormcloud In Battle',
    descriptionVi:
      'Upon Awakening mid-match, blazing Sun Prometheus and stormcloud Hera/Zeus materialize in 3D around Big Mom to unleash combined Maser Cannon salvos.',
    statPillVi: '฿ 4,388,000,000 · TIER SSS',
    ctaLabelVi: 'Summon Big Mom’s Homies',
  },
  'feat-loki-elbaf': {
    categoryBadgeVi: 'NEWEST ELBAF ARC',
    eraTagVi: 'YGGDRASIL WORLD TREE · ELBAF',
    titleVi: 'Prince Loki · Black Dragon Níðhöggr',
    subtitleVi: 'Hammer Ragnir & 4-Stage Ancient Ascension',
    descriptionVi:
      'Break Seastone chains beneath Yggdrasil, call down Nordic Ragnir lightning storms, and transform into Black Dragon Níðhöggr with a 2,850 HP Armored Bar.',
    statPillVi: '฿ 2,600,000,000 · TIER SSS+',
    ctaLabelVi: 'Battle As Prince Loki',
  },
  'feat-ranked-lobby': {
    categoryBadgeVi: '6-STAR PRESTIGE TOWER',
    eraTagVi: 'LIVE WAITING-SEAT LOBBY',
    titleVi: '6★ Ranked & 1v1 / 2v2 / 5v5 Squads',
    subtitleVi: 'Brave Points RP · Star Shield · Auto-Matchmaking',
    descriptionVi:
      'Claim lobby seats with allies, vote on 100% Rage flagships during 2-phase Draft, and climb from East Blue Rookie to Supreme Pirate King at 60 FPS.',
    statPillVi: '100 RP = +1 BONUS STAR',
    ctaLabelVi: 'Enter Ranked & Seat Lobby',
  },
};

const LANDING_NAVAL_SHIPS_EN: Record<
  string,
  Pick<
    LandingNavalShipShowcaseItem,
    | 'subtitleVi'
    | 'crewOriginVi'
    | 'unlockLabelVi'
    | 'captainNameVi'
    | 'cannonArchetypeTagVi'
    | 'cannonNameVi'
    | 'cannonSummaryVi'
    | 'tacticalEffectLabelVi'
  >
> = {
  ship_going_merry: {
    subtitleVi: 'East Blue Sheep-Head Caravel',
    crewOriginVi: 'Straw Hat Pirates · East Blue',
    unlockLabelVi: '100% Free Starter Ship Upon Entry',
    captainNameVi: 'Straw Hat Luffy',
    cannonArchetypeTagVi: 'SQUAD HEAL & SPEED SURGE',
    cannonNameVi: 'Merry Sea-Breeze Volley & Klabautermann Spirit',
    cannonSummaryVi:
      'At 100/100 Ship Rage: Fires 3 knockback cannon shells, instantly heals 12% Max HP, and grants +20% Move Speed for 6s.',
    tacticalEffectLabelVi: 'Heal +12% HP · +20% Speed (6s)',
  },
  ship_polar_tang: {
    subtitleVi: 'Tactical Surgical Submarine',
    crewOriginVi: 'Heart Pirates · Trafalgar Law',
    unlockLabelVi: '48,000 Gold or 680 Diamonds',
    captainNameVi: 'Trafalgar Law',
    cannonArchetypeTagVi: 'VENOM TORPEDO & ARMOR SHRED',
    cannonNameVi: 'K-ROOM Venom Torpedoes & Surgical Strike',
    cannonSummaryVi:
      'Launches 4 chemical torpedoes dealing 9% HP Poison DoT over 6s, shredding 22% enemy DEF, and healing 6% owner HP.',
    tacticalEffectLabelVi: '9% HP Poison · -22% Enemy DEF',
  },
  ship_moby_dick: {
    subtitleVi: 'Marineford Quake Flagship',
    crewOriginVi: 'Whitebeard Pirates · Yonko',
    unlockLabelVi: '95,000 Gold or 1,650 Diamonds',
    captainNameVi: 'Edward Newgate',
    cannonArchetypeTagVi: 'QUAKE SHIELD & SUPER ARMOR',
    cannonNameVi: 'Gura Gura Tidal Cannons & White Whale Bastion',
    cannonSummaryVi:
      'Rains 5 quake shells inflicting 0.75s stun, raises a -38% Damage Taken shield for 7s, and heals 8% allied HP.',
    tacticalEffectLabelVi: 'Shield -38% DMG Taken · 0.75s Stun',
  },
  ship_red_force: {
    subtitleVi: 'Conqueror Dragon-Head Galleon',
    crewOriginVi: 'Red Hair Pirates · Shanks',
    unlockLabelVi: '108,000 Gold or 1,850 Diamonds',
    captainNameVi: 'Red-Haired Shanks',
    cannonArchetypeTagVi: 'ATK SURGE & INSTANT RAGE',
    cannonNameVi: 'Red Dragon Conqueror Haki Broadside',
    cannonSummaryVi:
      'Fires 5 Conqueror-infused dragon shells piercing guard, surging ATK by +30% for 7s and injecting +65 Fighter Rage.',
    tacticalEffectLabelVi: '+30% Attack (ATK) · +65 Fighter Rage',
  },
  ship_queen_mama_chanter: {
    subtitleVi: 'Singing Homie Super-Ship',
    crewOriginVi: 'Big Mom Pirates · Totto Land',
    unlockLabelVi: '112,000 Gold or 1,920 Diamonds',
    captainNameVi: 'Charlotte Linlin',
    cannonArchetypeTagVi: 'DUAL BURN/POISON & LIFESTEAL',
    cannonNameVi: 'Totto Land Homie Candy Broadside Chorus',
    cannonSummaryVi:
      'Drops 6 blazing candy salvos applying 11% HP Burn + Poison over 6.5s while siphoning 9% HP back to allies.',
    tacticalEffectLabelVi: '11% HP Burn/Poison · +9% HP Siphon',
  },
  ship_thousand_sunny: {
    subtitleVi: 'Treasure Tree Adam Lion Flagship',
    crewOriginVi: 'Straw Hat Grand Fleet · New World',
    unlockLabelVi: '148,000 Gold or 2,600 Diamonds',
    captainNameVi: 'Fish-Man Isle Luffy',
    cannonArchetypeTagVi: 'SOLAR BEAM GAON CANNON',
    cannonNameVi: 'Solar-Powered Lion Roar Gaon Cannon',
    cannonSummaryVi:
      'Figurehead blasts the Gaon Cannon beam for 13.5% Max HP burst, shreds 20% DEF, and triggers +22% Speed & ATK.',
    tacticalEffectLabelVi: '13.5% HP Burst · +22% ATK & Speed',
  },
  ship_oro_jackson: {
    subtitleVi: 'Pirate King’s Laugh Tale Vessel',
    crewOriginVi: 'Roger Pirates · Treasure Tree Adam',
    unlockLabelVi: '175,000 Gold or 3,200 Diamonds',
    captainNameVi: 'Gol D. Roger',
    cannonArchetypeTagVi: 'ARMOR-PIERCING GOLDEN SALVO',
    cannonNameVi: 'Laugh Tale Golden Broadside · Conqueror Break',
    cannonSummaryVi:
      'Fires 7 black-lightning salvos ignoring 30% DEF, dealing 14.5% Max HP direct damage and +34% ATK for 8 seconds.',
    tacticalEffectLabelVi: 'Ignore 30% DEF · +34% ATK (8s)',
  },
  ship_naglfar_elbaf: {
    subtitleVi: 'Royal Elbaf Black Dragon Longship',
    crewOriginVi: 'Giant Kingdom of Elbaf · Prince Loki',
    unlockLabelVi: '185,000 Gold or 3,400 Diamonds',
    captainNameVi: 'Prince Loki Elbaf',
    cannonArchetypeTagVi: 'RAGNAROK THUNDER PARALYSIS',
    cannonNameVi: 'Ragnarok Black Thunder · Wrath of Elbaf',
    cannonSummaryVi:
      'Drops 8 Black Dragon lightning pillars paralyzing foes for 1.1s (13% HP + 5% shock), heals 8% HP, and grants +26% DEF.',
    tacticalEffectLabelVi: '8 Thunder Pillars 1.1s Stun · +26% DEF',
  },
};

const LANDING_WARDROBE_ERAS_EN: Record<
  string,
  Pick<LandingWardrobeEraItem, 'arcStageVi' | 'outfitTitleVi' | 'fighterNameVi' | 'rarityVi' | 'detailVi'>
> = {
  'wardrobe-sabaody': {
    arcStageVi: 'STOP 1 · SABAODY',
    outfitTitleVi: 'Dark King Cloak & Sabaody Breeze',
    fighterNameVi: 'Silvers Rayleigh & Nami',
    rarityVi: 'EPIC → LEGENDARY',
    detailVi: 'Coating mechanic hermit styling paired with internal-destruction Ryuo sword trails.',
  },
  'wardrobe-fishman': {
    arcStageVi: 'STOP 2 · FISH-MAN ISLE',
    outfitTitleVi: 'New World Departure Vest',
    fighterNameVi: 'Luffy (Post-TS · SS → SSS+)',
    rarityVi: 'CANON BASELINE',
    detailVi: 'Open crimson vest revealing the X-scar and yellow sash — evolves smoothly into Gear 4 & Nika.',
  },
  'wardrobe-onigashima': {
    arcStageVi: 'STOP 3 · ONIGASHIMA',
    outfitTitleVi: '3D Wano Yonko Black Coat',
    fighterNameVi: 'Luffy · Zoro · Law · Sanji Stealth Black',
    rarityVi: '3D MYTHIC',
    detailVi: 'Physics-draped captain coat billowing atop Skull Dome amid Conqueror lightning.',
  },
  'wardrobe-elbaf': {
    arcStageVi: 'STOP 4 · ELBAF KINGDOM',
    outfitTitleVi: 'Cursed Prince Armor & Ragnir',
    fighterNameVi: 'Prince Loki of Elbaf',
    rarityVi: 'NEW MYTHIC',
    detailVi: 'Horned Nordic helm, Seastone chains, and 4-stage Black Dragon Níðhöggr transformation.',
  },
};

export function getLandingHeroFactionTabs(lang: WebLang): readonly LandingHeroFactionTab[] {
  const base = lang === 'en' ? LANDING_HERO_FACTION_TABS_EN : LANDING_HERO_FACTION_TABS;
  return isOriginalHeroEdition()
    ? sanitizeOriginalDisplayObject(base, lang === 'en' ? 'en' : 'vi')
    : base;
}

export function getLandingHeroSpotlights(lang: WebLang): readonly LandingHeroSpotlight[] {
  const wrapOrig = (list: readonly LandingHeroSpotlight[]) =>
    isOriginalHeroEdition()
      ? sanitizeOriginalDisplayObject(list, lang === 'en' ? 'en' : 'vi')
      : list;
  if (lang === 'vn') return wrapOrig(LANDING_HERO_SPOTLIGHTS);
  return wrapOrig(LANDING_HERO_SPOTLIGHTS.map((hero) => {
    const en = HERO_SPOTLIGHT_EN[hero.id];
    if (!en) return hero;
    const translatedCrew = hero.crewGallery?.map((member) => {
      const mEn = LANDING_PRE_TS_STRAWHAT_CREW_EN[member.id];
      return mEn ? { ...member, ...mEn } : member;
    });
    return {
      ...hero,
      name: en.name,
      subtitle: en.subtitle,
      fullTitle: en.fullTitle,
      bountyText: en.bountyText ?? hero.bountyText,
      eraBadge: en.eraBadge,
      giftBadge: en.giftBadge ?? hero.giftBadge,
      unlockTag: en.unlockTag,
      lore: en.lore,
      formsChainText: en.formsChainText,
      featuredOutfit:
        hero.featuredOutfit && en.featuredOutfit
          ? { ...hero.featuredOutfit, ...en.featuredOutfit }
          : hero.featuredOutfit,
      forms: hero.forms.map((f, idx) => ({
        ...f,
        ...(en.forms[idx] ?? {}),
      })) as LandingHeroSpotlight['forms'],
      keybindChips: hero.keybindChips.map((chip, idx) => ({
        ...chip,
        ...(en.keybindChips[idx] ?? {}),
      })),
      crewGallery: translatedCrew,
    };
  }));
}

export function getLandingWantedEmblemPresets(
  lang: WebLang
): readonly LandingWantedEmblemPreset[] {
  const out =
    lang === 'vn'
      ? LANDING_WANTED_EMBLEM_PRESETS
      : LANDING_WANTED_EMBLEM_PRESETS.map((item) => ({
          ...item,
          ...(LANDING_WANTED_EMBLEM_PRESETS_EN[item.id] ?? {}),
        }));
  return isOriginalHeroEdition()
    ? sanitizeOriginalDisplayObject(out, lang === 'en' ? 'en' : 'vi')
    : out;
}

export function getLandingCaptainNameSuggestions(lang: WebLang): readonly string[] {
  return lang === 'en'
    ? LANDING_CAPTAIN_NAME_SUGGESTIONS_EN
    : LANDING_CAPTAIN_NAME_SUGGESTIONS;
}

export function getLandingHeroSlides(lang: WebLang): readonly LandingHeroSlideSpec[] {
  const wrapOrig = (list: readonly LandingHeroSlideSpec[]) =>
    isOriginalHeroEdition()
      ? sanitizeOriginalDisplayObject(list, lang === 'en' ? 'en' : 'vi')
      : list;
  if (lang === 'vn') return wrapOrig(LANDING_CINEMATIC_HERO_SLIDES);
  return wrapOrig(LANDING_CINEMATIC_HERO_SLIDES.map((slide) => {
    const en = LANDING_HERO_SLIDES_EN[slide.id];
    if (!en) return slide;
    return {
      ...slide,
      pillTitleVi: en.pillTitleVi,
      pillSubVi: en.pillSubVi,
      sealBadgeVi: en.sealBadgeVi,
      telemetryTag: en.telemetryTag,
      headlineTopVi: en.headlineTopVi,
      headlineBottomVi: en.headlineBottomVi,
      leadBodyVi: en.leadBodyVi,
      highlightFocusVi: en.highlightFocusVi,
      tailBodyVi: en.tailBodyVi,
      primaryCtaLabelVi: en.primaryCtaLabelVi,
      secondaryCtaLabelVi: en.secondaryCtaLabelVi,
      spotlightEyebrowVi: en.spotlightEyebrowVi,
      spotlightTitleVi: en.spotlightTitleVi,
      spotlightDescVi: en.spotlightDescVi,
      cameos: slide.cameos.map((c) => ({
        ...c,
        ...(en.cameos[c.id] ?? {}),
      })),
    };
  }));
}

export function getLandingFeaturedMotionShowcase(
  lang: WebLang
): readonly LandingFeaturedMotionItem[] {
  const out =
    lang === 'vn'
      ? LANDING_FEATURED_MOTION_SHOWCASE
      : LANDING_FEATURED_MOTION_SHOWCASE.map((item) => ({
          ...item,
          ...(LANDING_FEATURED_MOTION_EN[item.id] ?? {}),
        }));
  return isOriginalHeroEdition()
    ? sanitizeOriginalDisplayObject(out, lang === 'en' ? 'en' : 'vi')
    : out;
}

export function getLandingNavalShips(lang: WebLang): readonly LandingNavalShipShowcaseItem[] {
  if (lang === 'vn') return LANDING_NAVAL_SHIPS_SHOWCASE;
  return LANDING_NAVAL_SHIPS_SHOWCASE.map((ship) => ({
    ...ship,
    ...(LANDING_NAVAL_SHIPS_EN[ship.id] ?? {}),
  }));
}

export function getLandingWardrobeEras(lang: WebLang): readonly LandingWardrobeEraItem[] {
  const out =
    lang === 'vn'
      ? LANDING_WARDROBE_ERAS
      : LANDING_WARDROBE_ERAS.map((era) => ({
          ...era,
          ...(LANDING_WARDROBE_ERAS_EN[era.id] ?? {}),
        }));
  return isOriginalHeroEdition()
    ? sanitizeOriginalDisplayObject(out, lang === 'en' ? 'en' : 'vi')
    : out;
}
