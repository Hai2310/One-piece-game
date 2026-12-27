import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  FileText,
  HelpCircle,
  Keyboard,
  LogIn,
  Menu,
  Pause,
  Play,
  Scale,
  Shield,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Star,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import './landing.css';
import { BrandEmblem, BrandTitleLogo } from '../components/BrandLogo';
import { LobbyMusicToggle } from '../components/LobbyMusicToggle';
import { LOCALIZED_RANK_TIER_META, TOP_RANK_LOOK, rankBadgeSrc } from '../components/RankEmblem';
import {
  DIVISIONS_PER_TIER,
  RANKED_TIERS,
  RP_PER_STAR,
  STARS_PER_DIVISION,
  TOP_RANK_NAME,
  TOP_RANK_SIZE,
  WORLD_KING_ABOVE_STARS,
  WORLD_KING_LOOK,
  WORLD_KING_NAME,
  getRankFromRp,
  getRankMetal,
  getRankName,
} from '../../shared/rankedLadder';
import {
  AtmosphereMoodSwitcher,
  GrandLineAtmosphereCanvas,
} from './GrandLineAtmosphereCanvas';
import { getDocsPathForSection, type DocsSectionId } from './LandingDocsPortal';
import { useLenisSmoothScroll } from './useLenisSmoothScroll';
import {
  InteractiveFeaturedMotionCarousel,
  InteractiveFighterAwakeningDeck,
  InteractiveWantedPosterForger,
} from './InteractiveLandingWidgets';
import {
  isOriginalHeroEdition,
  sanitizeOriginalDisplayObject,
} from '../../shared/originalHeroEdition';
import {
  getLandingHeroSlides,
  getLandingNavalShips,
  getLandingWardrobeEras,
  persistWebLang,
  readInitialWebLang,
  WEB_LANG_EVENT_NAME,
  WEB_LANG_STORAGE_KEY,
  type LandingHeroSlideSpec,
  type LandingNavalShipShowcaseItem,
  type WebLang,
} from './landingData';
import { comboSteps, fillKeys } from '../game/GameSettings';
import {
  COMBO_TECHNIQUE_CATALOG,
  type ComboTechniqueSpec,
  type ComboTechniqueType,
} from '../../shared/comboTechniques';

export interface OfficialLandingPageProps {
  onEnterGame: (opts?: { heroId?: string; captainName?: string; openTab?: string }) => void;
  onOpenAuth?: (tab?: 'LOGIN' | 'REGISTER') => void;
  onOpenAdmin?: () => void;
  onOpenDocs?: (section: DocsSectionId) => void;
}

interface TopCaptainEntry {
  rank: number;
  username: string;
  bounty: number;
  rankTier: string;
  /** Best rank over the ranked queues; null from a server that does not send it. */
  ladder: { look: number; name: string } | null;
  wins: number;
  heroId: string;
  portrait: string;
}

/** What /api/landing-stats sends; nothing on the page is made up when it is missing. */
interface LandingStats {
  isLive: boolean;
  /** Players connected right now. */
  online: number;
  domain: string;
  topCaptains: TopCaptainEntry[];
}

interface PortraitRibbonItem {
  heroId: string;
  name: string;
  nameEn: string;
  epithet: string;
  epithetEn: string;
  bountyLabel: string;
  bountyLabelEn: string;
  eraTag: string;
  eraTagEn: string;
  src: string;
}

interface FormKeybindPreset {
  id: string;
  heroName: string;
  heroNameEn: string;
  portrait: string;
  forms: {
    formId: string;
    formTitle: string;
    formTitleEn: string;
    hpBonusLabel: string;
    hpBonusLabelEn: string;
    /** Keys as `comboSteps` tokens: free ones on the default layout. */
    bindings: { keys: string[]; skillVi: string; skillEn: string; tagVi: string; tagEn: string }[];
  }[];
}

interface BattleItemPreview {
  hotkey: string;
  nameVi: string;
  nameEn: string;
  badgeVi: string;
  badgeEn: string;
  descVi: string;
  descEn: string;
}

interface ArenaArcShowcase {
  id: string;
  arcOrder: string;
  arcOrderEn: string;
  nameVi: string;
  nameEn: string;
  regionVi: string;
  regionEn: string;
  weatherVi: string;
  weatherEn: string;
  spatialHazardVi: string;
  spatialHazardEn: string;
  loreVi: string;
  loreEn: string;
  modesVi: string[];
  modesEn: string[];
  guardianPortrait: string;
  mapArtwork: string;
  heroId: string;
}

const HERO_PORTRAIT_MAP: Record<string, string> = {
  luffy: '/assets/portraits/luffy_pre_ts.jpg',
  luffy_post_ts: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
  zoro: '/assets/portraits/zoro_fishman.jpg?v=fi1',
  zoro_pre_ts: '/assets/portraits/zoro_pre_ts.jpg',
  sanji: '/assets/portraits/sanji_fishman.jpg?v=fi1',
  sanji_pre_ts: '/assets/portraits/sanji_pre_ts.jpg',
  kaido: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
  loki_elbaf: '/assets/portraits/loki_elbaf.jpg?v=loki4',
  lucci_cp0: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
  shanks_crimson: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
  roger_king: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
  rayleigh_dark: '/assets/portraits/rayleigh_dark.jpg',
  blackbeard_dark: '/assets/portraits/blackbeard_yonko.jpg?v=yonko1',
  katakuri_mochi: '/assets/portraits/katakuri_mochi.jpg',
  enel_god: '/assets/portraits/enel_god.jpg',
  sengoku_buddha: '/assets/portraits/sengoku_buddha.jpg',
  fujitora_gravity: '/assets/portraits/fujitora_gravity.jpg',
  ace_flame: '/assets/portraits/ace_flame.jpg',
  magellan_venom: '/assets/portraits/magellan_venom.jpg',
  smoker_white: '/assets/portraits/smoker_white.jpg',
  law_surgeon: '/assets/portraits/law_surgeon_portrait_1796504880489.jpg',
  garp_fist: '/assets/portraits/garp_fist_portrait_1796504878869.jpg',
  whitebeard_quake: '/assets/portraits/whitebeard_quake.jpg',
  akainu_magma: '/assets/portraits/akainu_magma.jpg',
  bigmom_soul: '/assets/portraits/bigmom_soul.jpg',
  kizaru_light: '/assets/portraits/kizaru_light.jpg',
  aokiji_frost: '/assets/portraits/aokiji_frost.jpg',
  doflamingo_string: '/assets/portraits/doflamingo_string.jpg',
  marco_phoenix: '/assets/portraits/marco_phoenix.jpg',
  boa_empress: '/assets/portraits/boa_empress.jpg',
  jinbe_tide: '/assets/portraits/jinbe_tide.jpg',
  usopp_snipe: '/assets/portraits/usopp_fishman.jpg?v=fi1',
  robin_bloom: '/assets/portraits/robin_fishman.jpg?v=fi1',
  franky_cyborg: '/assets/portraits/franky_cyborg.jpg',
  brook_soul: '/assets/portraits/brook_soul.jpg',
  chopper_monster: '/assets/portraits/chopper_monster.jpg',
  usopp_sogeking: '/assets/portraits/usopp_sogeking.jpg',
  chopper_pre_ts: '/assets/portraits/chopper_pre_ts.jpg',
  robin_pre_ts: '/assets/portraits/robin_pre_ts.jpg',
  franky_pre_ts: '/assets/portraits/franky_pre_ts.jpg',
  brook_pre_ts: '/assets/portraits/brook_pre_ts.jpg',
};

const PORTRAIT_RIBBON_ROSTER: PortraitRibbonItem[] = [
  {
    heroId: 'luffy_post_ts',
    name: 'Luffy Đảo Người Cá',
    nameEn: 'Fish-Man Isle Luffy',
    epithet: 'Hạng SS → Gear 4 → Gear 5 Nika SSS+',
    epithetEn: 'Tier SS → Gear 4 → Gear 5 Nika SSS+',
    bountyLabel: '3,000,000,000 ฿',
    bountyLabelEn: '3,000,000,000 ฿',
    eraTag: 'SS → SSS+',
    eraTagEn: 'SS → SSS+',
    src: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
  },
  {
    heroId: 'loki_elbaf',
    name: 'Hoàng Tử Loki Elbaf',
    nameEn: 'Prince Loki Elbaf',
    epithet: 'Búa Ragnir · Hắc Long Níðhöggr',
    epithetEn: 'Hammer Ragnir · Dragon Níðhöggr',
    bountyLabel: '2,600,000,000 ฿',
    bountyLabelEn: '2,600,000,000 ฿',
    eraTag: 'ELBAF SSS+',
    eraTagEn: 'ELBAF SSS+',
    src: '/assets/portraits/loki_elbaf.jpg?v=loki4',
  },
  {
    heroId: 'luffy_post_ts',
    name: 'Luffy Áo Khoác Onigashima',
    nameEn: 'Luffy Onigashima Coat',
    epithet: 'Trang Phục 3D · Tứ Hoàng Đảo Quỷ',
    epithetEn: '3D Skin · Skull Dome Yonko Coat',
    bountyLabel: 'TỦ ĐỒ 3D',
    bountyLabelEn: '3D WARDROBE',
    eraTag: 'SKIN WANO',
    eraTagEn: 'WANO SKIN',
    src: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
  },
  {
    heroId: 'roger_king',
    name: 'Gol D. Roger',
    nameEn: 'Gol D. Roger',
    epithet: 'Kamusari · Vua Hải Tặc',
    epithetEn: 'Kamusari · Pirate King',
    bountyLabel: '5,564,800,000 ฿',
    bountyLabelEn: '5,564,800,000 ฿',
    eraTag: 'SSS+',
    eraTagEn: 'SSS+',
    src: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
  },
  {
    heroId: 'shanks_crimson',
    name: 'Shanks Tóc Đỏ',
    nameEn: 'Red-Haired Shanks',
    epithet: 'Gryphon · Haki Bá Vương',
    epithetEn: 'Gryphon · Conqueror Haki',
    bountyLabel: '4,048,900,000 ฿',
    bountyLabelEn: '4,048,900,000 ฿',
    eraTag: 'SSS+',
    eraTagEn: 'SSS+',
    src: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
  },
  {
    heroId: 'bigmom_soul',
    name: 'Tứ Hoàng Big Mom',
    nameEn: 'Yonko Big Mom',
    epithet: 'Mặt Trời Prometheus & Mây Hera',
    epithetEn: 'Sun Prometheus & Storm Hera',
    bountyLabel: '4,388,000,000 ฿',
    bountyLabelEn: '4,388,000,000 ฿',
    eraTag: 'SSS',
    eraTagEn: 'SSS',
    src: '/assets/portraits/bigmom_soul.jpg',
  },
  {
    heroId: 'kaido',
    name: 'Bách Thú Kaido',
    nameEn: 'Kaido of the Beasts',
    epithet: 'Nhân Thú Hassaikai · Hỏa Long',
    epithetEn: 'Hybrid Hassaikai · Flame Dragon',
    bountyLabel: '4,611,100,000 ฿',
    bountyLabelEn: '4,611,100,000 ฿',
    eraTag: 'SSS',
    eraTagEn: 'SSS',
    src: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
  },
  {
    heroId: 'whitebeard_quake',
    name: 'Edward Newgate',
    nameEn: 'Edward Newgate',
    epithet: 'Gura Gura · Chấn Động Thế Giới',
    epithetEn: 'Gura Gura · World Quake',
    bountyLabel: '5,046,000,000 ฿',
    bountyLabelEn: '5,046,000,000 ฿',
    eraTag: 'SSS+',
    eraTagEn: 'SSS+',
    src: '/assets/portraits/whitebeard_quake.jpg',
  },
  {
    heroId: 'rayleigh_dark',
    name: 'Silvers Rayleigh',
    nameEn: 'Silvers Rayleigh',
    epithet: 'Minh Vương Sabaody · Tam Sắc Haki',
    epithetEn: 'Dark King · Tri-Color Haki',
    bountyLabel: '2,500,000,000 ฿',
    bountyLabelEn: '2,500,000,000 ฿',
    eraTag: 'SSS+',
    eraTagEn: 'SSS+',
    src: '/assets/portraits/rayleigh_dark.jpg',
  },
  {
    heroId: 'blackbeard_dark',
    name: 'Marshall D. Teach',
    nameEn: 'Marshall D. Teach',
    epithet: 'Tứ Hoàng · Song Trái Yami × Gura',
    epithetEn: 'Yonko · Dual Fruits Yami × Gura',
    bountyLabel: '3,996,000,000 ฿',
    bountyLabelEn: '3,996,000,000 ฿',
    eraTag: 'SSS+',
    eraTagEn: 'SSS+',
    src: '/assets/portraits/blackbeard_yonko.jpg?v=yonko1',
  },
  {
    heroId: 'zoro',
    name: 'Roronoa Zoro',
    nameEn: 'Roronoa Zoro',
    epithet: 'Đảo Người Cá · Diêm Vương Tam Kiếm',
    epithetEn: 'Fish-Man Isle · Three-Sword Style',
    bountyLabel: '1,111,000,000 ฿',
    bountyLabelEn: '1,111,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/zoro_fishman.jpg?v=fi1',
  },
  {
    heroId: 'sanji',
    name: 'Vinsmoke Sanji',
    nameEn: 'Vinsmoke Sanji',
    epithet: 'Đảo Người Cá · Ifrit Jambe Lửa Xanh',
    epithetEn: 'Fish-Man Isle · Ifrit Blue Flame',
    bountyLabel: '1,032,000,000 ฿',
    bountyLabelEn: '1,032,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/sanji_fishman.jpg?v=fi1',
  },
  {
    heroId: 'law_surgeon',
    name: 'Trafalgar Law',
    nameEn: 'Trafalgar Law',
    epithet: 'K-ROOM · Tàu Ngầm Polar Tang',
    epithetEn: 'K-ROOM · Polar Tang Sub',
    bountyLabel: '3,000,000,000 ฿',
    bountyLabelEn: '3,000,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/law_surgeon_portrait_1796504880489.jpg',
  },
  {
    heroId: 'katakuri_mochi',
    name: 'Charlotte Katakuri',
    nameEn: 'Charlotte Katakuri',
    epithet: 'Thấu Thị Tương Lai · Mochi Thức Tỉnh',
    epithetEn: 'Future Sight · Awakened Mochi',
    bountyLabel: '1,057,000,000 ฿',
    bountyLabelEn: '1,057,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/katakuri_mochi.jpg',
  },
  {
    heroId: 'sengoku_buddha',
    name: 'Sengoku Đại Phật',
    nameEn: 'Fleet Admiral Sengoku',
    epithet: 'Thủy Sư Đô Đốc Hoàng Kim',
    epithetEn: 'Golden Buddha Daibutsu',
    bountyLabel: 'TỔNG BỘ HẢI QUÂN',
    bountyLabelEn: 'MARINE HQ',
    eraTag: 'SSS',
    eraTagEn: 'SSS',
    src: '/assets/portraits/sengoku_buddha.jpg',
  },
  {
    heroId: 'enel_god',
    name: 'Chúa Trời Enel',
    nameEn: 'God Enel',
    epithet: 'Lôi Thần 200 Triệu Volt Amaru',
    epithetEn: '200M Volt Thunder God Amaru',
    bountyLabel: '500,000,000 ฿',
    bountyLabelEn: '500,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/enel_god.jpg',
  },
  {
    heroId: 'fujitora_gravity',
    name: 'Đô Đốc Fujitora',
    nameEn: 'Admiral Fujitora',
    epithet: 'Trọng Lực Thiên Thạch Zushi',
    epithetEn: 'Zushi Orbital Meteor Gravity',
    bountyLabel: 'ĐÔ ĐỐC HẢI QUÂN',
    bountyLabelEn: 'MARINE ADMIRAL',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/fujitora_gravity.jpg',
  },
  {
    heroId: 'ace_flame',
    name: 'Portgas D. Ace',
    nameEn: 'Portgas D. Ace',
    epithet: 'Hỏa Quyền · Đại Viêm Đế Entei',
    epithetEn: 'Fire Fist · Flame Emperor Entei',
    bountyLabel: '550,000,000 ฿',
    bountyLabelEn: '550,000,000 ฿',
    eraTag: 'SS',
    eraTagEn: 'SS',
    src: '/assets/portraits/ace_flame.jpg',
  },
  {
    heroId: 'nami_storm',
    name: 'Hoa Tiêu Nami',
    nameEn: 'Navigator Nami',
    epithet: 'Clima-Tact · Triệu Hồi Mây Zeus',
    epithetEn: 'Clima-Tact · Summons Zeus',
    bountyLabel: '366,000,000 ฿',
    bountyLabelEn: '366,000,000 ฿',
    eraTag: 'HOMIE 3D',
    eraTagEn: '3D HOMIE',
    src: '/assets/portraits/nami_storm.jpg',
  },
  {
    heroId: 'luffy',
    name: 'Luffy Biển Đông',
    nameEn: 'East Blue Luffy',
    epithet: 'Gear 2 · Gear 3 Enies Lobby',
    epithetEn: 'Gear 2 · Gear 3 Enies Lobby',
    bountyLabel: '300,000,000 ฿',
    bountyLabelEn: '300,000,000 ฿',
    eraTag: 'TÂN THỦ FREE',
    eraTagEn: 'FREE STARTER',
    src: '/assets/portraits/luffy_pre_ts.jpg',
  },
];

/** The combos sold in the shop, exactly as the game has them. */
const SHOP_COMBOS: ComboTechniqueSpec[] = [...COMBO_TECHNIQUE_CATALOG];

const COMBO_KINDS: Record<ComboTechniqueType, readonly [string, string]> = {
  chain_ext: ['Nối dài đòn thường', 'Longer String'],
  skill_cancel: ['Ngắt sang tuyệt kỹ', 'Skill Cancel'],
  aerial: ['Không chiến', 'Aerial'],
  flash_step: ['Thuấn bộ', 'Flash Step'],
  ult_link: ['Nối chiêu cuối', 'Ultimate Link'],
};

const FORM_KEYBIND_PRESETS: FormKeybindPreset[] = [
  {
    id: 'luffy',
    heroName: 'Luffy Đảo Người Cá',
    heroNameEn: 'Fish-Man Isle Luffy',
    portrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    forms: [
      {
        formId: 'boundman',
        formTitle: 'Gear 4: Boundman & Snakeman (SS)',
        formTitleEn: 'Gear 4: Boundman & Snakeman (SS)',
        hpBonusLabel: '+50% Máu & Giáp Vũ Trang',
        hpBonusLabelEn: '+50% HP & Armament Guard',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Kong Gun Phá Giáp', skillEn: 'Kong Gun Guard Break', tagVi: 'Đấm Nén Khí', tagEn: 'Air-Compressed Fist' },
          { keys: ['J', 'L'], skillVi: 'Black Mamba Liên Kích', skillEn: 'Black Mamba Rush', tagVi: 'Snakeman Siêu Tốc', tagEn: 'Snakeman Speed' },
          { keys: ['L', 'J'], skillVi: 'Jet Culverin Đuổi Bắt', skillEn: 'Jet Culverin Pursuit', tagVi: 'Bẻ Góc Tự Đuổi', tagEn: 'Homing Ricochet' },
          { keys: ['W+L'], skillVi: 'Kong Organ Liên Hoàn', skillEn: 'Kong Organ Volley', tagVi: 'Bão Đấm', tagEn: 'Fist Storm' },
          { keys: ['S+L'], skillVi: 'King Cobra Xuyên Phá', skillEn: 'King Cobra Pierce', tagVi: 'Tầm Xa', tagEn: 'Long Range' },
          { keys: ['Comma'], skillVi: 'King Kong Gun Tối Thượng', skillEn: 'King Kong Gun Ult', tagVi: 'Hủy Diệt', tagEn: 'Colossal Smash' },
        ],
      },
      {
        formId: 'nika',
        formTitle: 'Gear 5: Thần Mặt Trời Nika (SSS+)',
        formTitleEn: 'Gear 5: Sun God Nika (SSS+)',
        hpBonusLabel: '+75%+ Máu Thần Thoại',
        hpBonusLabelEn: '+75%+ Mythic HP',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Dawn Rocket Phóng Tốc', skillEn: 'Dawn Rocket Launch', tagVi: 'Cao Su Hóa', tagEn: 'Rubberize' },
          { keys: ['J', 'L'], skillVi: 'Dawn Whip Quét Sân', skillEn: 'Dawn Whip Arena Sweep', tagVi: 'Đàn Hồi Toàn Bản Đồ', tagEn: 'Arena-Wide Elastic' },
          { keys: ['L', 'J'], skillVi: 'Gomu Gomu no Kaminari', skillEn: 'Gomu Gomu no Kaminari', tagVi: 'Nắm Sấm Sét', tagEn: 'Lightning Grab' },
          { keys: ['W+L'], skillVi: 'Mogura Pistol Trồi Đất', skillEn: 'Mogura Pistol', tagVi: 'Đánh Bất Ngờ', tagEn: 'Ground Ambush' },
          { keys: ['S+L'], skillVi: 'Star Gun Xuyên Thấu', skillEn: 'White Star Gun', tagVi: 'Chớp Đen Bá Vương', tagEn: 'Black Lightning' },
          { keys: ['Comma'], skillVi: 'Bajrang Gun Thần Mặt Trời', skillEn: 'Sun God Bajrang Gun', tagVi: 'Cỡ Đảo · SSS+', tagEn: 'Island Scale · SSS+' },
        ],
      },
    ],
  },
  {
    id: 'loki',
    heroName: 'Hoàng Tử Loki Elbaf',
    heroNameEn: 'Prince Loki Elbaf',
    portrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    forms: [
      {
        formId: 'ragnir',
        formTitle: 'Búa Thần Ragnir Xiềng Xích Băng Lôi',
        formTitleEn: 'Hammer Ragnir Ice-Thunder Chains',
        hpBonusLabel: '+46% Máu Người Khổng Lồ Cổ Đại',
        hpBonusLabelEn: '+46% Ancient Giant HP',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Ragnir Giáng Lôi Chấn', skillEn: 'Ragnir Thunder Slam', tagVi: 'Sấm Elbaf', tagEn: 'Elbaf Bolt' },
          { keys: ['J', 'L'], skillVi: 'Xiềng Xích Hải Lâu Quật Ngã', skillEn: 'Seastone Chain Toss', tagVi: 'Khống Chế', tagEn: 'Crowd Control' },
          { keys: ['L', 'J'], skillVi: 'Băng Hà Jotunheim', skillEn: 'Jotunheim Glacier', tagVi: 'Làm Chậm', tagEn: 'Frost Slow' },
          { keys: ['W+L'], skillVi: 'Cú Bổ Đại Thụ Yggdrasil', skillEn: 'Yggdrasil Cleave', tagVi: 'Phá Sàn', tagEn: 'Floor Shatter' },
          { keys: ['S+L'], skillVi: 'Bão Sét Bắc Âu', skillEn: 'Nordic Lightning Tempest', tagVi: 'Xung Điện', tagEn: 'Shock Surge' },
          { keys: ['Comma'], skillVi: 'Hoàng Hôn Chư Thần Ragnarok', skillEn: 'Ragnarok Twilight', tagVi: 'Thần Phạt', tagEn: 'Divine Verdict' },
        ],
      },
      {
        formId: 'nidhoggr',
        formTitle: 'Hắc Long Níðhöggr Thức Tỉnh (SSS+)',
        formTitleEn: 'Awakened Black Dragon Níðhöggr (SSS+)',
        hpBonusLabel: '+75%+ Máu & Giáp Hắc Hỏa',
        hpBonusLabelEn: '+75%+ HP & Dark Flame Guard',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Hơi Thở Hắc Ám Níðhöggr', skillEn: 'Níðhöggr Abyssal Breath', tagVi: 'Thiêu Đốt', tagEn: 'Dark Burn' },
          { keys: ['J', 'L'], skillVi: 'Vuốt Rồng Xé Không Gian', skillEn: 'Rift-Rending Dragon Claw', tagVi: 'Chảy Máu', tagEn: 'Bleed Shred' },
          { keys: ['L', 'J'], skillVi: 'Đôi Cánh Che Khuất Mặt Trời', skillEn: 'Sun-Eclipsing Wings', tagVi: 'Không Chiến', tagEn: 'Air Dominance' },
          { keys: ['W+L'], skillVi: 'Sấm Đen Bá Vương Elbaf', skillEn: 'Elbaf Black Conqueror Bolt', tagVi: 'Xuyên Giáp', tagEn: 'Armor Pierce' },
          { keys: ['S+L'], skillVi: 'Nanh Độc Gặm Rễ Thế Giới', skillEn: 'World-Root Venom Fang', tagVi: 'Hút Sinh Lực', tagEn: 'Lifesteal' },
          { keys: ['Comma'], skillVi: 'Thái Cổ Hắc Long Tuyệt Diệt', skillEn: 'Primordial Dragon Extinction', tagVi: 'Tối Thượng', tagEn: 'Mythic Ult' },
        ],
      },
    ],
  },
  {
    id: 'kaido',
    heroName: 'Bách Thú Kaido',
    heroNameEn: 'Kaido of the Beasts',
    portrait: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    forms: [
      {
        formId: 'dragon',
        formTitle: 'Dạng Thanh Long Khổng Lồ',
        formTitleEn: 'Giant Azure Dragon Form',
        hpBonusLabel: '+58% Máu Vảy Rồng Thần Thoại',
        hpBonusLabelEn: '+58% Mythic Dragon Scale HP',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Bolo Breath Hủy Diệt', skillEn: 'Destructive Bolo Breath', tagVi: 'Tia Nhiệt', tagEn: 'Thermal Beam' },
          { keys: ['J', 'L'], skillVi: 'Kaifu Phong Nhận Vũ', skillEn: 'Kaifu Wind Blades', tagVi: 'Lưỡi Gió', tagEn: 'Slicing Gale' },
          { keys: ['L', 'J'], skillVi: 'Tatsumaki Cuồng Phong', skillEn: 'Dragon Twister', tagVi: 'Lốc Xoáy', tagEn: 'Cyclone' },
          { keys: ['W+L'], skillVi: 'Mưa Thiên Thạch Lửa', skillEn: 'Meteor Flame Rain', tagVi: 'Diện Rộng', tagEn: 'Wide AoE' },
          { keys: ['S+L'], skillVi: 'Thăng Long Vẫy Đuôi', skillEn: 'Rising Dragon Tail Whip', tagVi: 'Quét Sân', tagEn: 'Arena Sweep' },
          { keys: ['Comma'], skillVi: 'Kaen Daiko Hỏa Long Đại Cự', skillEn: 'Kaen Daiko Flame Dragon', tagVi: 'Dung Nham', tagEn: 'Magma Ult' },
        ],
      },
      {
        formId: 'hybrid',
        formTitle: 'Dạng Nhân Thú Bá Vương (Hybrid)',
        formTitleEn: 'Conqueror Hybrid Form',
        hpBonusLabel: '+65% Máu & Siêu Giáp Cận Chiến',
        hpBonusLabelEn: '+65% HP & Melee Super-Armor',
        bindings: [
          { keys: ['KeyJ'], skillVi: 'Lôi Minh Bát Quái Tốc Biến', skillEn: 'Flash Thunder Bagua', tagVi: 'Đột Kích', tagEn: 'Blitz Dash' },
          { keys: ['J', 'L'], skillVi: 'Kosanze Ragnaraku', skillEn: 'Kosanze Ragnaraku', tagVi: 'Bổ Nhào Haki', tagEn: 'Haki Slam' },
          { keys: ['L', 'J'], skillVi: 'Kundali Dragon Swarm', skillEn: 'Kundali Dragon Swarm', tagVi: 'Liên Chùy', tagEn: 'Club Flurry' },
          { keys: ['W+L'], skillVi: 'Gundari Ryuseigun', skillEn: 'Gundari Meteor Shower', tagVi: 'Phá Khiên', tagEn: 'Shield Break' },
          { keys: ['S+L'], skillVi: 'Haki Bá Vương Rống Gầm', skillEn: 'Conqueror Roar', tagVi: 'Làm Choáng', tagEn: 'Stun Wave' },
          { keys: ['Comma'], skillVi: 'Đại Uy Đức Lôi Minh Bát Quái', skillEn: 'Death Destroyer Bagua', tagVi: 'Đoạt Mạng', tagEn: 'Lethal Finisher' },
        ],
      },
    ],
  },
];

const BATTLE_SHOP_ITEMS: BattleItemPreview[] = [
  {
    hotkey: '[6]',
    nameVi: 'Đùi Thịt Hải Vương Sanji',
    nameEn: 'Sanji’s Sea King Roast',
    badgeVi: '+36% Máu Tức Thì',
    badgeEn: '+36% Instant HP',
    descVi: 'Hồi phục sinh lực khẩn cấp ngay giữa hiệp quyết định.',
    descEn: 'Emergency mid-round health restore during clutch trades.',
  },
  {
    hotkey: '[7]',
    nameVi: 'Thuốc Tiên Anh Đào Chopper',
    nameEn: 'Chopper’s Sakura Elixir',
    badgeVi: 'Giải Đốt + Hồi Thể Lực',
    badgeEn: 'Cleanse + Stamina',
    descVi: 'Xóa hiệu ứng thiêu đốt và bơm lại thể lực lướt né.',
    descEn: 'Clears burn debuffs and refills dash evasion stamina.',
  },
  {
    hotkey: '[8]',
    nameVi: 'Tinh Chất Bộc Phát Haki',
    nameEn: 'Haki Surge Essence',
    badgeVi: '+150 Nộ Thức Tỉnh',
    badgeEn: '+150 Awakening Rage',
    descVi: 'Kích hoạt sớm biến hình Gear 5 / Hắc Long đầu hiệp.',
    descEn: 'Unlocks early Gear 5 / Black Dragon awakening off the rip.',
  },
  {
    hotkey: '[9]',
    nameVi: 'Khiên Đá Biển Hải Quân',
    nameEn: 'Marine Seastone Aegis',
    badgeVi: '+24% Giáp & Siêu Giáp',
    badgeEn: '+24% DEF & Armor',
    descVi: 'Chống khựng đòn trước các chuỗi ép góc liên hoàn.',
    descEn: 'Resists hitstun against relentless corner pressure.',
  },
  {
    hotkey: '[0]',
    nameVi: 'Cuồng Nộ Tân Thế Giới',
    nameEn: 'New World Fury Tonic',
    badgeVi: '+25% ATK & +14% Tốc',
    badgeEn: '+25% ATK & +14% SPD',
    descVi: 'Khuếch đại toàn bộ sát thương kỹ năng trong 12 giây.',
    descEn: 'Amplifies all skill damage and movement speed for 12s.',
  },
  {
    hotkey: 'AUTO',
    nameVi: 'Lông Vũ Phượng Hoàng Marco',
    nameEn: 'Marco’s Phoenix Plume',
    badgeVi: 'Tái Sinh Giữa Hiệp',
    badgeEn: 'Mid-Round Rebirth',
    descVi: 'Tự động bùng lửa xanh hồi sinh khi chạm 0 HP.',
    descEn: 'Automatically erupts in blue flames to revive at 0 HP.',
  },
];

const ELEVEN_ARC_ARENAS: ArenaArcShowcase[] = [
  {
    id: 'onigashima',
    arcOrder: 'VÙNG 01',
    arcOrderEn: 'ZONE 01',
    nameVi: 'Đỉnh Onigashima',
    nameEn: 'Onigashima Rooftop',
    regionVi: 'Wano Quốc · Mái Vòm Hộp Sọ Quỷ',
    regionEn: 'Wano Country · Skull Dome Summit',
    weatherVi: 'Trăng Tròn Máu & Bão Sét Haki Bá Vương',
    weatherEn: 'Blood Full Moon & Conqueror Haki Storm',
    spatialHazardVi: 'Đòn Tuyệt Kỹ làm nứt toạc nền đá mái vòm, phóng thích tia sét đỏ-đen rung chuyển bầu trời.',
    spatialHazardEn: 'Ultimate attacks fracture the stone dome, unleashing crimson-black lightning across the sky.',
    loreVi: 'Nơi diễn ra trận đại chiến Tứ Hoàng lịch sử giữa Luffy Gear 5 Nika và Bách Thú Kaido giữa biển mây rực lửa.',
    loreEn: 'Site of the historic Yonko showdown between Gear 5 Sun God Nika and Kaido amidst blazing clouds.',
    modesVi: ['1v1 Đấu Hạng', 'Đổi Tướng 3 Người', 'Đột Kích Boss Kaido'],
    modesEn: ['1v1 Ranked', '3-Hero Tag Team', 'Kaido Boss Raid'],
    guardianPortrait: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    mapArtwork: '/assets/maps/map_onigashima.jpg',
    heroId: 'kaido',
  },
  {
    id: 'elbaf',
    arcOrder: 'VÙNG 02',
    arcOrderEn: 'ZONE 02',
    nameVi: 'Đại Thụ Yggdrasil Elbaf',
    nameEn: 'Yggdrasil Elbaf',
    regionVi: 'Vương Quốc Khổng Lồ · Tân Thế Giới',
    regionEn: 'Giant Kingdom · New World',
    weatherVi: 'Bình Minh Bắc Âu & Cầu Vồng Bifrost',
    weatherEn: 'Nordic Dawn & Bifrost Aurora',
    spatialHazardVi: 'Búa thần Ragnir giáng sấm băng cổ đại làm rung chuyển các tầng cành đại thụ cao vút tầng mây.',
    spatialHazardEn: 'Ragnir drops ancient frost-thunder bolts shaking massive World Tree boughs above the clouds.',
    loreVi: 'Thánh địa của những chiến binh kiêu hãnh nhất biển cả và nơi giam giữ Hoàng Tử bị nguyền rủa Loki.',
    loreEn: 'Sacred homeland of the proudest warriors on the sea and prison of cursed Prince Loki.',
    modesVi: ['1v1 Thần Thoại', 'Đột Kích Hắc Long Loki'],
    modesEn: ['1v1 Mythic Duel', 'Loki Dragon Raid'],
    guardianPortrait: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    mapArtwork: '/assets/maps/map_elbaf_yggdrasil.jpg',
    heroId: 'loki_elbaf',
  },
  {
    id: 'marineford',
    arcOrder: 'VÙNG 03',
    arcOrderEn: 'ZONE 03',
    nameVi: 'Quảng Trường Marineford',
    nameEn: 'Marineford Plaza',
    regionVi: 'Tổng Bộ Hải Quân · Vịnh Trăng Khuyết',
    regionEn: 'Marine HQ · Crescent Bay',
    weatherVi: 'Khói Lửa Chiến Tranh & Sóng Thần Băng Giá',
    weatherEn: 'War Smoke & Frozen Tsunami',
    spatialHazardVi: 'Chấn động Gura Gura nghiêng lệch mặt biển và xé nứt không trung như tấm kính vỡ vụn.',
    spatialHazardEn: 'Gura Gura quakes tilt the surrounding bay and shatter the air like fractured glass.',
    loreVi: 'Đài xử tử huyền thoại nơi Râu Trắng, Sengoku Đại Phật và 3 Đô Đốc Hải Quân phô diễn sức mạnh tối thượng.',
    loreEn: 'Iconic summit war plaza where Whitebeard, Buddha Sengoku, and the Admirals clashed at full power.',
    modesVi: ['1v1 Đấu Hạng', '2v2 Tổ Đội', '5v5 Tổng Lực Chiến'],
    modesEn: ['1v1 Ranked', '2v2 Squads', '5v5 All-Out War'],
    guardianPortrait: '/assets/portraits/sengoku_buddha.jpg',
    mapArtwork: '/assets/maps/map_marineford.jpg',
    heroId: 'sengoku_buddha',
  },
  {
    id: 'grandline',
    arcOrder: 'VÙNG 04',
    arcOrderEn: 'ZONE 04',
    nameVi: 'Đảo Người Cá & Hải Trình',
    nameEn: 'Fish-Man Isle & Grand Line',
    regionVi: 'Cửa Ngõ Tân Thế Giới · Rạn San Hô Eve',
    regionEn: 'New World Gateway · Sunlight Tree Eve',
    weatherVi: 'Ánh Nắng Đại Dương · Bão Tố · Trăng Bạc',
    weatherEn: 'Ocean Sunlight · Tempest · Silver Moon',
    spatialHazardVi: 'Sóng biển vỗ tung bọt trắng và bong bóng san hô phản chiếu ánh sáng 60 FPS sắc nét.',
    spatialHazardEn: 'Crashing ocean surf and coral bubbles rendered with crisp 60 FPS WebGL2 reflections.',
    loreVi: 'Điểm khởi hành Tân Thế Giới của Băng Mũ Rơm sau 2 năm tu luyện và là võ đài chuẩn cho Đấu Hạng 6 Sao.',
    loreEn: 'The Straw Hats’ New World departure point after 2 years of training and standard 6-Star Ranked stage.',
    modesVi: ['1v1 Chuẩn Giải Đấu', '5v5 Đấu Hạng Liên Minh'],
    modesEn: ['1v1 Tournament Standard', '5v5 Alliance Ranked'],
    guardianPortrait: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
    mapArtwork: '/assets/maps/map_grandline.jpg',
    heroId: 'luffy_post_ts',
  },
  {
    id: 'egghead',
    arcOrder: 'VÙNG 05',
    arcOrderEn: 'ZONE 05',
    nameVi: 'Đảo Tương Lai Egghead',
    nameEn: 'Future Island Egghead',
    regionVi: 'Tầng Mây Labophase · 500 Năm Tương Lai',
    regionEn: 'Labophase Cloud Tier · 500 Years Ahead',
    weatherVi: 'Cực Quang Hologram & Frontier Dome',
    weatherEn: 'Hologram Aurora & Frontier Dome',
    spatialHazardVi: 'Vòng năng lượng Laser Vegapunk và sóng ánh sáng Kizaru phản chiếu trên bề mặt kim loại tương lai.',
    spatialHazardEn: 'Vegapunk laser grids and Kizaru light beams reflect across sleek futuristic alloy.',
    loreVi: 'Thành phố khoa học tối tân nơi Tứ Hoàng Mũ Rơm đụng độ Đô Đốc Ánh Sáng.',
    loreEn: 'Hyper-advanced science island where Yonko Straw Hat clashes with Admiral Kizaru.',
    modesVi: ['1v1 Đấu Hạng 60 FPS', '2v2 Công Nghệ Cao'],
    modesEn: ['1v1 60 FPS Ranked', '2v2 Hi-Tech Squads'],
    guardianPortrait: '/assets/portraits/kizaru_light.jpg',
    mapArtwork: '/assets/maps/map_egghead_island.jpg',
    heroId: 'kizaru_light',
  },
  {
    id: 'enies_lobby',
    arcOrder: 'VÙNG 06',
    arcOrderEn: 'ZONE 06',
    nameVi: 'Tháp Tư Pháp Enies Lobby',
    nameEn: 'Enies Lobby Tower',
    regionVi: 'Đảo Không Đêm · Cổng Công Lý Chính Phủ',
    regionEn: 'Daytime Island · Gates of Justice',
    weatherVi: 'Nắng Hoàng Hôn Vĩnh Cửu & Xoáy Nước Vực Thẳm',
    weatherEn: 'Eternal Sunlit Sky & Bottomless Abyss',
    spatialHazardVi: 'Cầu nối Tháp Tư Pháp sụp đổ dưới sức ép Buster Call, mở mép vực Ring-Out 360 độ.',
    spatialHazardEn: 'Justice Tower bridges crumble under Buster Call impact, opening 360-degree Ring-Out edges.',
    loreVi: 'Nơi băng Mũ Rơm tuyên chiến với Thế Giới, đốt cháy lá cờ Chính Phủ và thức tỉnh Gear 2 & Asura.',
    loreEn: 'Where the Straw Hats declared war on the World Government and awakened Gear 2 & Asura.',
    modesVi: ['1v1 Đấu Đơn 3 Hiệp', '3 Tướng Thời Kỳ Pre-TS'],
    modesEn: ['1v1 Best-of-3', '3-Hero Pre-TS Classic'],
    guardianPortrait: '/assets/portraits/luffy_pre_ts.jpg',
    mapArtwork: '/assets/maps/map_enies_lobby.jpg',
    heroId: 'luffy',
  },
  {
    id: 'skypiea',
    arcOrder: 'VÙNG 07',
    arcOrderEn: 'ZONE 07',
    nameVi: 'Thánh Địa Vàng Skypiea',
    nameEn: 'Golden City Skypiea',
    regionVi: 'Thượng Giới Upper Yard · Độ Cao 10,000m',
    regionEn: 'Upper Yard Sky Sea · 10,000m Altitude',
    weatherVi: 'Biển Mây Trắng & Mưa Sét Phán Quyết Raigo',
    weatherEn: 'White Sea of Clouds & Raigo Judgment',
    spatialHazardVi: 'Cột Lôi Thần 200 Triệu Volt giáng xuống tháp Chuông Vàng Shandora tạo vùng điện từ lan tỏa.',
    spatialHazardEn: '200M-Volt thunder pillars strike the Shandora Golden Belfry, radiating electric shock fields.',
    loreVi: 'Vương quốc trên mây vang vọng tiếng chuông vàng 400 năm giữa đại chiến chống Chúa Trời Enel.',
    loreEn: 'Sky kingdom ringing with the 400-year Golden Bell amidst the battle against God Enel.',
    modesVi: ['1v1 Không Chiến', '2v2 Kho Báu Vàng'],
    modesEn: ['1v1 Sky Duel', '2v2 Golden Relic'],
    guardianPortrait: '/assets/portraits/enel_god.jpg',
    mapArtwork: '/assets/maps/map_skypiea_shandora.jpg',
    heroId: 'enel_god',
  },
  {
    id: 'impel_down',
    arcOrder: 'VÙNG 08',
    arcOrderEn: 'ZONE 08',
    nameVi: 'Đại Ngục Impel Down',
    nameEn: 'Impel Down Prison',
    regionVi: 'Tầng 6 Địa Ngục Vĩnh Cửu · Vành Đai Tĩnh Lặng',
    regionEn: 'Level 6 Eternal Hell · Calm Belt',
    weatherVi: 'Hơi Nóng Huyết Ngục & Sương Độc Đỏ Thẫm',
    weatherEn: 'Blazing Hell Heat & Crimson Venom Mist',
    spatialHazardVi: 'Rồng độc Hydra và dung nham tầng ngục ép hai đối thủ vào những pha cận chiến sinh tử.',
    spatialHazardEn: 'Hydra venom pools and inferno vents force relentless close-quarters brawling.',
    loreVi: 'Pháo đài ngầm bất khả xâm phạm dưới đáy biển giam giữ những tội phạm nguy hiểm nhất lịch sử.',
    loreEn: 'Impenetrable underwater fortress holding the most dangerous pirates in history.',
    modesVi: ['1v1 Sinh Tử Chiến', 'Vượt Ngục Liên Hoàn'],
    modesEn: ['1v1 Deathmatch', 'Prison Breakout'],
    guardianPortrait: '/assets/portraits/magellan_venom.jpg',
    mapArtwork: '/assets/maps/map_impel_down.jpg',
    heroId: 'magellan_venom',
  },
  {
    id: 'whole_cake',
    arcOrder: 'VÙNG 09',
    arcOrderEn: 'ZONE 09',
    nameVi: 'Thế Giới Gương Whole Cake',
    nameEn: 'Whole Cake Mirro-World',
    regionVi: 'Lãnh Địa Tứ Hoàng Big Mom · Mirro-World',
    regionEn: 'Big Mom Territory · Mirro-World',
    weatherVi: 'Không Gian Phản Chiếu & Haki Quan Sát',
    weatherEn: 'Reflective Dimension & Observation Haki',
    spatialHazardVi: 'Các khung gương khổng lồ nứt vỡ theo từng cú đấm đối kháng giữa Mochi Thức Tỉnh và Snakeman.',
    spatialHazardEn: 'Giant crystal mirrors fracture with every clash between Awakened Mochi and Snakeman.',
    loreVi: 'Đấu trường khép kín nơi chỉ kẻ sở hữu Haki Quan Sát nhìn thấu tương lai mới đứng vững.',
    loreEn: 'Enclosed mirror dimension where only Future-Sight Observation masters endure.',
    modesVi: ['1v1 Đối Kháng Đỉnh Cao', 'Phòng Tập Phản Xạ'],
    modesEn: ['1v1 High-Skill Duel', 'Reflex Dojo'],
    guardianPortrait: '/assets/portraits/katakuri_mochi.jpg',
    mapArtwork: '/assets/maps/map_whole_cake_mirror.jpg',
    heroId: 'katakuri_mochi',
  },
  {
    id: 'dressrosa',
    arcOrder: 'VÙNG 10',
    arcOrderEn: 'ZONE 10',
    nameVi: 'Đấu Trường Dressrosa',
    nameEn: 'Corrida Colosseum Dressrosa',
    regionVi: 'Đấu Trường La Mã Corrida · Vương Quốc Đam Mê',
    regionEn: 'Corrida Colosseum · Land of Passion',
    weatherVi: 'Nắng Địa Trung Hải & Lồng Chim Tơ Trời',
    weatherEn: 'Mediterranean Sun & Birdcage Strings',
    spatialHazardVi: 'Vòng nước Cá Đấu Sĩ bao quanh khán đài cùng thiên thạch Fujitora lao thẳng từ tầng khí quyển.',
    spatialHazardEn: 'Fighting Fish moat surrounds the ring beneath Fujitora’s falling orbital meteors.',
    loreVi: 'Võ đài danh vọng quy tụ các hào kiệt Tân Thế Giới tranh đoạt Trái Ác Quỷ Mera Mera.',
    loreEn: 'Famed colosseum drawing New World champions vying for the Mera Mera no Mi.',
    modesVi: ['1v1 Giải Đấu Võ Đài', '2v2 Giao Tranh Tổ Đội'],
    modesEn: ['1v1 Colosseum Cup', '2v2 Squad Clash'],
    guardianPortrait: '/assets/portraits/fujitora_gravity.jpg',
    mapArtwork: '/assets/maps/map_dressrosa.jpg',
    heroId: 'fujitora_gravity',
  },
  {
    id: 'shibuya_neo',
    arcOrder: 'VÙNG 11',
    arcOrderEn: 'ZONE 11',
    nameVi: 'Shibuya Neo',
    nameEn: 'Shibuya Neo Crossing',
    regionVi: 'Giao Lộ Đêm Đa Vũ Trụ · Phá Vỡ Không Gian',
    regionEn: 'Multiverse Night Crossing · Space Fracture',
    weatherVi: 'Mưa Đêm Ánh Đèn & Dị Thường Thứ Nguyên',
    weatherEn: 'Neon Night Rain & Dimensional Rift',
    spatialHazardVi: 'Màn hình quảng trường đô thị chập điện khi Haki Bá Vương bùng phát tạo tương phản điện ảnh.',
    spatialHazardEn: 'Urban plaza LED monoliths flicker under Conqueror Haki surges for dramatic contrast.',
    loreVi: 'Đấu trường giao thoa không gian đặc biệt hỗ trợ cả đối kháng 2 người chung bàn phím.',
    loreEn: 'Special dimensional crossover arena supporting local 2-player shared-keyboard duels.',
    modesVi: ['1v1 Biểu Diễn Combo', '2P Chung Bàn Phím'],
    modesEn: ['1v1 Combo Showcase', '2P Shared Keyboard'],
    guardianPortrait: '/assets/portraits/blackbeard_yonko.jpg?v=yonko1',
    mapArtwork: '/assets/maps/map_shibuya_neo.jpg',
    heroId: 'blackbeard_dark',
  },
];

/** The road of ranks with the emblems a tier grows through. All numbers come from the ladder itself. */
const RANK_ROAD: ReadonlyArray<{ nameVi: string; nameEn: string; subVi: string; subEn: string; looks: readonly number[] }> = [
  ...RANKED_TIERS.map((tier, i) => {
    const legend = i === RANKED_TIERS.length - 1;
    const from = tier.minRp / RP_PER_STAR;
    const first = i * DIVISIONS_PER_TIER;
    const meta = LOCALIZED_RANK_TIER_META[tier.id];
    return {
      nameVi: getRankMetal(i, 'vi') + (legend ? '' : ' VI → I'),
      nameEn: getRankMetal(i, 'en') + (legend ? '' : ' VI → I'),
      subVi: legend ? `Từ ${from} sao, tích sao không giới hạn` : `${meta.titleVi} · từ ${from} sao`,
      subEn: legend ? `From ${from} stars, no star limit` : `${meta.titleEn} · from ${from} stars`,
      looks: [first, first + 3, first + 5],
    };
  }),
  {
    nameVi: WORLD_KING_NAME.vi,
    nameEn: WORLD_KING_NAME.en,
    subVi: `Trên ${WORLD_KING_ABOVE_STARS} sao Huyền Thoại`,
    subEn: `More than ${WORLD_KING_ABOVE_STARS} Legend stars`,
    looks: [WORLD_KING_LOOK],
  },
  {
    nameVi: TOP_RANK_NAME.vi,
    nameEn: TOP_RANK_NAME.en,
    subVi: `${TOP_RANK_SIZE} người đứng đầu bảng xếp hạng`,
    subEn: `The first ${TOP_RANK_SIZE} of the rank board`,
    looks: [TOP_RANK_LOOK],
  },
];

if (isOriginalHeroEdition()) {
  const replaceInPlace = <T,>(arr: T[]) => {
    const clean = sanitizeOriginalDisplayObject(arr);
    arr.splice(0, arr.length, ...clean);
  };
  replaceInPlace(PORTRAIT_RIBBON_ROSTER);
  replaceInPlace(SHOP_COMBOS);
  replaceInPlace(FORM_KEYBIND_PRESETS);
  replaceInPlace(BATTLE_SHOP_ITEMS);
  replaceInPlace(ELEVEN_ARC_ARENAS);
}

function formatBeri(amount: number): string {
  return `${Math.max(0, Math.round(amount)).toLocaleString('en-US')} ฿`;
}

/** Bounty titles as the game names them (`BOUNTY_RANK_TIERS`): Vietnamese, English. */
const BOUNTY_TITLES: Record<string, readonly [string, string]> = {
  ROOKIE: ['Tân Binh', 'Rookie'],
  RISING_STAR: ['Tân Tinh', 'Rising Star'],
  SUPERNOVA: ['Siêu Tân Tinh', 'Supernova'],
  FIFTH_EMPEROR: ['Ngũ Hoàng', 'Fifth Emperor'],
  EMPEROR: ['Tứ Hoàng', 'Emperor of the Sea'],
  PIRATE_KING: ['Vua Hải Tặc', 'Pirate King'],
};

function readLandingStats(raw: unknown, lang: WebLang): LandingStats {
  const data = (raw ?? {}) as {
    domain?: string;
    online?: { connectedSockets?: number };
    topPirates?: Array<{
      username?: string;
      bountyElo?: number;
      rankTier?: string;
      rankRp?: number;
      wins?: number;
      showcaseFighterId?: string;
    }>;
  };
  return {
    isLive: true,
    online: Math.max(0, Number(data.online?.connectedSockets) || 0),
    domain: data.domain || 'grandline.voxadub.indevs.in',
    topCaptains: (data.topPirates ?? []).slice(0, 5).map((row, idx) => {
      const heroId = row.showcaseFighterId ?? 'luffy';
      const ladder = typeof row.rankRp === 'number' ? getRankFromRp(row.rankRp) : null;
      return {
        rank: idx + 1,
        username: row.username || (lang === 'en' ? 'Captain' : 'Thuyền Trưởng'),
        bounty: Number(row.bountyElo) || 1_000_000,
        rankTier: (BOUNTY_TITLES[row.rankTier ?? ''] ?? BOUNTY_TITLES.ROOKIE)[lang === 'en' ? 1 : 0],
        ladder: ladder && { look: ladder.look, name: getRankName(ladder, lang === 'en' ? 'en' : 'vi') },
        wins: Math.max(0, Number(row.wins) || 0),
        heroId,
        portrait: HERO_PORTRAIT_MAP[heroId] ?? '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
      };
    }),
  };
}

const StatCountUpNumber = React.memo(function StatCountUpNumber({
  target,
  durationMs = 1100,
}: {
  target: number;
  durationMs?: number;
}): React.ReactElement {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const animatedOnceRef = useRef<boolean>(false);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;
    if (animatedOnceRef.current || typeof window === 'undefined') {
      el.textContent = String(target);
      return;
    }
    animatedOnceRef.current = true;

    let rafId = 0;
    let lastShown = -1;
    const start = performance.now();
    el.textContent = '0';

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(target * eased);
      if (next !== lastShown) {
        lastShown = next;
        el.textContent = String(next);
      }
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return <span ref={spanRef}>{target}</span>;
});

const NavalBroadsideRageDemo = React.memo(function NavalBroadsideRageDemo({
  isEn,
  salvoCount,
  accentHex,
}: {
  isEn: boolean;
  salvoCount: number;
  accentHex: string;
}): React.ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pct, setPct] = useState<number>(68);
  const [paused, setPaused] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(
    () => typeof window === 'undefined' || !('IntersectionObserver' in window)
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '240px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !inView) return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      setPct((prev) => (prev >= 100 ? 0 : Math.min(100, prev + 4)));
    }, 180);
    return () => window.clearInterval(interval);
  }, [paused, inView]);

  const isFull = pct >= 100;

  return (
    <div
      ref={containerRef}
      className="mt-4 rounded-lg border border-[#e5b84b]/25 bg-[#0b111e] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
          {isEn
            ? 'Naval Broadside Rage Charge Demo (0% → 100%)'
            : 'Mô Phỏng Tích Nộ Đại Pháo Chiến Hạm (0% → 100%)'}
        </span>
        <div className="flex items-center gap-2">
          <span
            className={`gld-font-telemetry rounded px-2 py-0.5 text-[11px] font-black ${
              isFull
                ? 'gld-broadside-ready bg-[#d93829] text-[#f8f5ee]'
                : 'bg-[#070b14] text-[#e5b84b] border border-[#e5b84b]/35'
            }`}
          >
            {isFull
              ? isEn
                ? `100% · ${salvoCount}× SALVO FIRED!`
                : `100% · KHAI HỎA ${salvoCount} LOẠT!`
              : `${pct}% / 100%`}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="rounded border border-[#e5b84b]/30 bg-[#070b14] px-2 py-0.5 text-[10px] font-bold text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
          >
            {paused ? (isEn ? 'Play' : 'Chạy') : isEn ? 'Pause' : 'Dừng'}
          </button>
        </div>
      </div>
      <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-[#050811] border border-[#e5b84b]/30">
        <div
          className="h-full w-full origin-left transition-transform duration-150 ease-linear"
          style={{
            transform: `scaleX(${(pct / 100).toFixed(4)})`,
            willChange: 'transform',
            background: isFull
              ? 'linear-gradient(90deg, #e5b84b 0%, #d93829 65%, #facc15 100%)'
              : `linear-gradient(90deg, ${accentHex} 0%, #e5b84b 100%)`,
          }}
        />
      </div>
    </div>
  );
});

const NavalTrajectoryDiagram = React.memo(function NavalTrajectoryDiagram({
  salvoCount,
  accentHex,
  lang,
}: {
  salvoCount: number;
  accentHex: string;
  lang: WebLang;
}): React.ReactElement {
  const isEn = lang === 'en';
  return (
    <svg
      viewBox="0 0 560 128"
      fill="none"
      aria-hidden="true"
      className="w-full h-auto block"
    >
      <line x1="16" y1="108" x2="544" y2="108" stroke="rgba(229,184,75,0.28)" strokeWidth="1" />
      <line
        x1="16"
        y1="108"
        x2="544"
        y2="108"
        stroke="rgba(229,184,75,0.45)"
        strokeWidth="1"
        strokeDasharray="4 8"
      />
      {/* Flagship Hull Geometry (Left) */}
      <path
        d="M28 96 L94 96 L108 78 L22 78 Z"
        stroke="#E5B84B"
        strokeWidth="1.5"
        fill="rgba(229,184,75,0.10)"
      />
      <line x1="62" y1="78" x2="62" y2="42" stroke="#E5B84B" strokeWidth="1.5" />
      <path
        d="M62 44 L92 58 L62 68 Z"
        stroke="#E5B84B"
        strokeWidth="1.5"
        fill="rgba(229,184,75,0.16)"
      />
      {/* Ballistic Parabolic Arcs (100% Rage Barrage -> Arena Target Zone) */}
      <path d="M106 76 Q 290 8 468 92" stroke={accentHex} strokeWidth="2" />
      <path
        d="M106 76 Q 305 24 494 94"
        stroke="#E5B84B"
        strokeWidth="1.25"
        strokeDasharray="5 5"
      />
      <path d="M106 76 Q 272 -2 442 94" stroke="#E5B84B" strokeWidth="1" opacity="0.65" />
      {/* Target Impact Zone (Right) */}
      <circle cx="470" cy="96" r="22" stroke={accentHex} strokeWidth="1.5" opacity="0.85" />
      <circle cx="470" cy="96" r="9" fill={accentHex} fillOpacity="0.28" stroke="#F8F5EE" strokeWidth="1.2" />
      <text
        x="28"
        y="26"
        fill="#E5B84B"
        fontSize="11"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {isEn
          ? `100/100 SHIP RAGE · AUTO BROADSIDE (${salvoCount} 3D SALVOS)`
          : `100/100 NỘ CHIẾN HẠM · TỰ ĐỘNG KHAI HỎA (${salvoCount} LOẠT ĐẠN 3D)`}
      </text>
      <text
        x="408"
        y="62"
        fill="#F8F5EE"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {isEn ? 'ARENA IMPACT ZONE' : 'VÙNG HỎA LỰC SÂN ĐẤU'}
      </text>
    </svg>
  );
});

const AuroraHorizonDivider = React.memo(function AuroraHorizonDivider(): React.ReactElement {
  return (
    <div aria-hidden="true" className="gld-aurora-divider">
      <div className="gld-aurora-divider-track">
        <div className="gld-aurora-divider-glow" />
        <div className="gld-aurora-divider-sweep" />
      </div>
      <span className="gld-aurora-divider-gem" />
    </div>
  );
});

const HeroAstrolabeAura = React.memo(function HeroAstrolabeAura(): React.ReactElement {
  return (
    <>
      <div aria-hidden="true" className="gld-hero-haki-halo" />
      <div aria-hidden="true" className="gld-hero-astrolabe-stage">
        <svg
          viewBox="0 0 320 320"
          fill="none"
          className="gld-hero-astrolabe-ring"
        >
          <circle
            cx="160"
            cy="160"
            r="150"
            stroke="rgba(229,184,75,0.28)"
            strokeWidth="1"
          />
          <circle
            cx="160"
            cy="160"
            r="141"
            stroke="rgba(229,184,75,0.42)"
            strokeWidth="1"
            strokeDasharray="3 7"
          />
          <path
            d="M160 4v14M160 302v14M4 160h14M302 160h14M49.7 49.7l10 10M260.3 260.3l10 10M270.3 49.7l-10 10M59.7 260.3l-10 10"
            stroke="rgba(229,184,75,0.62)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <polygon
            points="160,12 164,22 160,19 156,22"
            fill="rgba(229,184,75,0.75)"
          />
          <polygon
            points="160,308 164,298 160,301 156,298"
            fill="rgba(229,184,75,0.75)"
          />
          <g className="gld-hero-astrolabe-inner">
            <circle
              cx="160"
              cy="160"
              r="118"
              stroke="rgba(56,189,248,0.24)"
              strokeWidth="1"
              strokeDasharray="8 6"
            />
            <circle
              cx="160"
              cy="160"
              r="104"
              stroke="rgba(229,184,75,0.22)"
              strokeWidth="0.9"
            />
            <circle cx="160" cy="42" r="2.6" fill="#E5B84B" />
            <circle cx="160" cy="278" r="2.6" fill="#E5B84B" />
            <circle cx="42" cy="160" r="2.6" fill="#38BDF8" />
            <circle cx="278" cy="160" r="2.6" fill="#38BDF8" />
          </g>
        </svg>
      </div>
    </>
  );
});

export const OfficialLandingPage: React.FC<OfficialLandingPageProps> = ({
  onEnterGame,
  onOpenAuth,
  onOpenAdmin,
  onOpenDocs,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const { scrollTo } = useLenisSmoothScroll(true, {
    wrapperRef: viewportRef,
    contentRef,
  });
  const [lang, setLang] = useState<WebLang>(() => readInitialWebLang());
  const isEn = lang === 'en';
  const [revealArmed, setRevealArmed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMarqueePaused, setIsMarqueePaused] = useState(false);

  const [arenaImgFallback, setArenaImgFallback] = useState<Record<string, boolean>>({});
  const [petsArtSrc, setPetsArtSrc] = useState('/assets/landing/pets_and_awakening_keyart.jpg');
  const [shipImgFallback, setShipImgFallback] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Sync EN/VN preference across `/welcome` and `/login`
  useEffect(() => {
    const handleCustomLang = (evt: Event) => {
      const next = (evt as CustomEvent<WebLang>).detail;
      if (next === 'en' || next === 'vn') {
        setLang(next);
      }
    };
    const handleStorage = (evt: StorageEvent) => {
      if (evt.key === WEB_LANG_STORAGE_KEY && (evt.newValue === 'en' || evt.newValue === 'vn')) {
        setLang(evt.newValue);
      }
    };
    window.addEventListener(WEB_LANG_EVENT_NAME, handleCustomLang as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WEB_LANG_EVENT_NAME, handleCustomLang as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleToggleLang = useCallback((nextLang: WebLang) => {
    setLang(nextLang);
    persistWebLang(nextLang);
  }, []);

  const heroSlides = useMemo(() => getLandingHeroSlides(lang), [lang]);
  const navalShips = useMemo(() => getLandingNavalShips(lang), [lang]);
  const wardrobeEras = useMemo(() => getLandingWardrobeEras(lang), [lang]);

  // 60 FPS GPU Auto-Advancing Hero Slideshow State (clean automatic rotation, no progress bar)
  const [heroSlideIdx, setHeroSlideIdx] = useState<number>(0);
  const [heroSlideFallbackIdx, setHeroSlideFallbackIdx] = useState<Record<string, number>>({});

  const selectHeroSlide = useCallback(
    (nextIdx: number) => {
      const count = heroSlides.length;
      const normalized = ((nextIdx % count) + count) % count;
      setHeroSlideIdx(normalized);
    },
    [heroSlides.length]
  );

  useEffect(() => {
    const HERO_DURATION_MS = 5000;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
      }
    }, HERO_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroSlideIdx]);

  const [stats, setStats] = useState<LandingStats>(() => ({
    isLive: false,
    online: 0,
    domain: 'grandline.voxadub.indevs.in',
    topCaptains: [],
  }));

  const spotlightRafRef = useRef<number>(0);
  const pendingSpotlightsRef = useRef<Map<HTMLElement, readonly [number, number]>>(new Map());

  useEffect(() => {
    const pending = pendingSpotlightsRef.current;
    return () => {
      if (spotlightRafRef.current) {
        window.cancelAnimationFrame(spotlightRafRef.current);
        spotlightRafRef.current = 0;
      }
      pending.clear();
    };
  }, []);

  const handleSpotlightPointerMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    pendingSpotlightsRef.current.set(target, [x, y]);
    if (!spotlightRafRef.current) {
      spotlightRafRef.current = window.requestAnimationFrame(() => {
        spotlightRafRef.current = 0;
        const pending = pendingSpotlightsRef.current;
        pending.forEach(([sx, sy], el) => {
          el.style.setProperty('--spot-x', `${sx}px`);
          el.style.setProperty('--spot-y', `${sy}px`);
        });
        pending.clear();
      });
    }
  }, []);

  // Interactive Naval Flagship Showcase State (`#ships`)
  const [selectedShipId, setSelectedShipId] = useState<string>('ship_thousand_sunny');
  const [shipPreviewLevel, setShipPreviewLevel] = useState<1 | 10>(10);

  // Interactive Combat Console State (`#combat`)
  const [selectedComboIndex, setSelectedComboIndex] = useState(SHOP_COMBOS.length - 1);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [selectedFormIdx, setSelectedFormIdx] = useState(1);

  // Interactive 11-Arc World Atlas State (`#arenas`)
  const [selectedArenaId, setSelectedArenaId] = useState<string>('onigashima');

  useEffect(() => {
    let cancelled = false;

    const loadStats = async () => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4500);
        const res = await fetch('/api/landing-stats', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (!res.ok) return;
        const json: unknown = await res.json();
        if (!cancelled) {
          setStats(readLandingStats(json, lang));
        }
      } catch {
        // Offline: keep what was shown last
      }
    };

    void loadStats();
    const pollId = window.setInterval(() => {
      void loadStats();
    }, 25_000);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [lang]);

  useEffect(() => {
    const rootEl = viewportRef.current;
    if (!rootEl || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setRevealArmed(false);
      return;
    }

    const targets = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;

    // Immediately mark elements already visible in the initial viewport so above-the-fold never flashes
    const rootHeight = rootEl.clientHeight || window.innerHeight;
    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      if (rect.top < rootHeight * 0.94 && rect.bottom > 0) {
        el.setAttribute('data-revealed', 'true');
      }
    }

    setRevealArmed(true);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
            (entry.target as HTMLElement).setAttribute('data-revealed', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      {
        root: rootEl,
        rootMargin: '0px 0px -5% 0px',
        threshold: 0.06,
      }
    );

    targets.forEach((el) => {
      if (el.getAttribute('data-revealed') !== 'true') {
        observer.observe(el);
      }
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      setMobileMenuOpen(false);
      const rootEl = viewportRef.current;
      if (!rootEl) return;
      const target = rootEl.querySelector<HTMLElement>(`#${sectionId}`);
      if (target) {
        scrollTo(target, { offset: -76 });
      }
    },
    [scrollTo]
  );

  const handleOpenDocsClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, section: DocsSectionId) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      if (onOpenDocs) {
        e.preventDefault();
        setMobileMenuOpen(false);
        onOpenDocs(section);
      }
    },
    [onOpenDocs]
  );

  const openRegisterFlow = useCallback(() => {
    if (onOpenAuth) {
      onOpenAuth('REGISTER');
    } else {
      onEnterGame({ openTab: 'AUTH' });
    }
  }, [onEnterGame, onOpenAuth]);

  const handleLaunchWithHero = useCallback(
    (heroId: string) => {
      onEnterGame({ heroId });
    },
    [onEnterGame]
  );

  const handleFeaturedMotionAction = useCallback(
    ({ heroId, openTab }: { heroId?: string; openTab?: string }) => {
      onEnterGame({ heroId, openTab });
    },
    [onEnterGame]
  );

  const handleLaunchWithCaptainName = useCallback(
    (captainName: string) => {
      onEnterGame({ captainName });
    },
    [onEnterGame]
  );

  const activeHeroSlide: LandingHeroSlideSpec =
    heroSlides[heroSlideIdx] ?? heroSlides[0];

  const triggerSlideAction = useCallback(
    (
      action:
        | { kind: 'ENTER_GAME'; heroId?: string; openTab?: string }
        | { kind: 'OPEN_AUTH'; tab: 'LOGIN' | 'REGISTER' }
        | { kind: 'SCROLL'; sectionId: string }
    ) => {
      if (action.kind === 'SCROLL') {
        scrollToSection(action.sectionId);
        return;
      }
      if (action.kind === 'OPEN_AUTH') {
        if (onOpenAuth) {
          onOpenAuth(action.tab);
        } else {
          onEnterGame({ openTab: 'AUTH' });
        }
        return;
      }
      onEnterGame({ heroId: action.heroId, openTab: action.openTab });
    },
    [onEnterGame, onOpenAuth, scrollToSection]
  );

  const handleHeroKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectHeroSlide(heroSlideIdx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectHeroSlide(heroSlideIdx + 1);
      }
    },
    [heroSlideIdx, selectHeroSlide]
  );

  const activeShip: LandingNavalShipShowcaseItem = useMemo(
    () =>
      navalShips.find((s) => s.id === selectedShipId) ??
      navalShips[5],
    [selectedShipId, navalShips]
  );

  const activeShipStats = shipPreviewLevel === 10 ? activeShip.lv10Stats : activeShip.lv1Stats;

  const activeCombo = SHOP_COMBOS[selectedComboIndex] ?? SHOP_COMBOS[0];
  const activePreset = FORM_KEYBIND_PRESETS[selectedPresetIdx] ?? FORM_KEYBIND_PRESETS[0];
  const activeForm = activePreset.forms[selectedFormIdx] ?? activePreset.forms[0];
  const activeArena = useMemo(
    () => ELEVEN_ARC_ARENAS.find((a) => a.id === selectedArenaId) ?? ELEVEN_ARC_ARENAS[0],
    [selectedArenaId]
  );

  const navItems = isEn
    ? [
        { id: 'fighters', label: 'Fighters & 3D Skins' },
        { id: 'ships', label: '8 Ships & Broadsides' },
        { id: 'combat', label: 'Combos & Keybinds' },
        { id: 'arenas', label: '11 Arenas' },
        { id: 'ranked', label: '6★ Ranked & Draft' },
        { id: 'poster', label: 'Wanted Poster' },
      ]
    : [
        { id: 'fighters', label: 'Đấu Sĩ & Tủ Đồ' },
        { id: 'ships', label: '8 Kỳ Hạm & Đại Pháo' },
        { id: 'combat', label: 'Combo & Đặt Phím' },
        { id: 'arenas', label: '11 Vùng Biển' },
        { id: 'ranked', label: 'Đấu Hạng 6★' },
        { id: 'poster', label: 'Lệnh Truy Nã' },
      ];

  return (
    <div
      ref={viewportRef}
      data-reveal-armed={revealArmed ? 'true' : 'false'}
      className="gld-landing-root gld-landing-viewport gld-font-body"
    >
      <div ref={contentRef} className="min-h-full">
      {/* ====================================================================
          1. ARCHITECTURAL STUDIO NAVIGATION BAR (Plain Bar — Zero Floating Glass)
          ==================================================================== */}
      <header className="sticky top-0 z-50 border-b border-[#e5b84b]/20 bg-[#070b14]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => scrollTo(0, { immediate: false })}
            className="flex shrink-0 items-center gap-2.5 text-left cursor-pointer"
          >
            <BrandEmblem className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(229,184,75,0.4)]" />
            <div className="hidden min-[500px]:block">
              <div className="gld-font-headline text-sm sm:text-base font-bold uppercase tracking-wide text-[#f8f5ee]">
                GRAND BATTLE GROUNDS
              </div>
              <div className="gld-font-telemetry flex items-center gap-1.5 text-[11px] text-[#b7b1a4]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="font-bold text-[#f8f5ee]">
                  {stats.online > 0
                    ? `${stats.online.toLocaleString('en-US')} Online`
                    : isEn
                      ? 'Server open'
                      : 'Máy chủ đang mở'}
                </span>
                <span>·</span>
                <span className="text-[#e5b84b] font-semibold">60 FPS</span>
              </div>
            </div>
          </button>

          <nav
            aria-label={isEn ? 'Portal navigation' : 'Điều hướng cổng thông tin'}
            className="hidden lg:flex items-center gap-0.5 xl:gap-1.5"
          >
            {navItems.map((item) => {
              const visibilityClass =
                item.id === 'poster'
                  ? 'hidden'
                  : item.id === 'combat' || item.id === 'arenas'
                    ? 'hidden min-[1400px]:inline-flex'
                    : 'inline-flex';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`${visibilityClass} items-center rounded px-2 py-1.5 text-xs font-bold text-[#b7b1a4] hover:text-[#f8f5ee] transition-colors whitespace-nowrap cursor-pointer`}
                >
                  {item.label}
                </button>
              );
            })}
            <span className="mx-1 h-4 w-px bg-[#e5b84b]/25 shrink-0" aria-hidden="true" />
            <a
              href={getDocsPathForSection('guide')}
              data-testid="landing-nav-guide"
              onClick={(e) => handleOpenDocsClick(e, 'guide')}
              className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-bold text-[#e5b84b] hover:bg-[#e5b84b]/10 hover:text-[#f3cf72] transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span>{isEn ? 'Guide' : 'Hướng Dẫn'}</span>
            </a>
            <a
              href={getDocsPathForSection('privacy')}
              data-testid="landing-nav-policies"
              onClick={(e) => handleOpenDocsClick(e, 'privacy')}
              className="hidden xl:inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-bold text-[#b7b1a4] hover:bg-[#e5b84b]/10 hover:text-[#f8f5ee] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Scale className="h-3.5 w-3.5 shrink-0 text-[#e5b84b]/80" strokeWidth={1.75} />
              <span>{isEn ? 'Policies' : 'Chính Sách'}</span>
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {/* Sleek EN | VN Language Switcher */}
            <div
              role="group"
              aria-label="Language toggle"
              data-testid="landing-lang-toggle"
              className="inline-flex items-center rounded-lg border border-[#e5b84b]/40 bg-[#0b111e] p-0.5"
            >
              {(['en', 'vn'] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    data-testid={`landing-lang-${code}`}
                    onClick={() => handleToggleLang(code)}
                    className={`rounded-md px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5b84b] text-[#120e05]'
                        : 'text-[#b7b1a4] hover:text-[#f8f5ee]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="landing-login-btn"
              onClick={() => (onOpenAuth ? onOpenAuth('LOGIN') : onEnterGame({ openTab: 'AUTH' }))}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#0b111e] px-3 py-2 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
              <span>{isEn ? 'Log In' : 'Đăng Nhập'}</span>
            </button>

            <button
              type="button"
              data-testid="landing-play-cta"
              onClick={() => onEnterGame()}
              className="gld-cta-gold inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide whitespace-nowrap cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span>{isEn ? 'PLAY NOW' : 'CHƠI NGAY'}</span>
            </button>

            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={isEn ? 'Open navigation menu' : 'Mở danh mục trang'}
              className="flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/35 bg-[#0b111e] text-[#e5b84b] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            data-lenis-prevent
            className="lg:hidden max-h-[calc(100vh-4.5rem)] overflow-y-auto border-t border-[#e5b84b]/20 bg-[#0b111e] px-4 py-3"
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="rounded-lg border border-[#e5b84b]/20 bg-[#070b14] px-3 py-2 text-left text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <a
                href={getDocsPathForSection('guide')}
                onClick={(e) => handleOpenDocsClick(e, 'guide')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/40 bg-[#101829] px-3 py-2 text-xs font-bold text-[#e5b84b] hover:border-[#e5b84b] cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>{isEn ? 'Game Guide' : 'Hướng Dẫn Chơi'}</span>
              </a>
              <a
                href={getDocsPathForSection('privacy')}
                onClick={(e) => handleOpenDocsClick(e, 'privacy')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/25 bg-[#070b14] px-3 py-2 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
              >
                <Scale className="h-3.5 w-3.5 shrink-0 text-[#e5b84b]" strokeWidth={1.75} />
                <span>{isEn ? 'Policies & Legal' : 'Chính Sách & Pháp Lý'}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openRegisterFlow();
                }}
                className="col-span-2 sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e5b84b]/45 bg-[#101829] px-3 py-2.5 text-xs font-bold text-[#e5b84b] cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>
                  {isEn
                    ? 'Register For Free Going Merry & Luffy'
                    : 'Đăng Ký Nhận Ngay Going Merry & Luffy'}
                </span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ====================================================================
          2. FULL-BLEED 60 FPS MOTION HERO STAGE + MARITIME TELEMETRY LEDGER
          ==================================================================== */}
      <section
        data-testid="landing-hero-slideshow"
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label={
          isEn
            ? 'GRAND BATTLE GROUNDS 3D Cinematic Showcase'
            : 'Trình Chiếu Điện Ảnh GRAND BATTLE GROUNDS 3D'
        }
        onKeyDown={handleHeroKeyDown}
        className="relative overflow-hidden border-b border-[#e5b84b]/25 bg-[#070b14] focus:outline-none"
      >
        {/* Flanking Desktop Prev/Next Slide Arrows: only where the margin is wide enough not to cover the text */}
        {heroSlides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => selectHeroSlide(heroSlideIdx - 1)}
              aria-label={isEn ? 'Previous slide' : 'Chuyển slide trước'}
              className="hidden min-[1540px]:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full border border-[#e5b84b]/45 bg-[#070b14]/80 text-[#e5b84b] shadow-lg backdrop-blur-sm transition hover:border-[#e5b84b] hover:bg-[#0e1729] hover:scale-105 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => selectHeroSlide(heroSlideIdx + 1)}
              aria-label={isEn ? 'Next slide' : 'Chuyển slide tiếp theo'}
              className="hidden min-[1540px]:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 h-11 w-11 items-center justify-center rounded-full border border-[#e5b84b]/45 bg-[#070b14]/80 text-[#e5b84b] shadow-lg backdrop-blur-sm transition hover:border-[#e5b84b] hover:bg-[#0e1729] hover:scale-105 cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Full-Bleed Widescreen Key Art Reel (GPU opacity + Ken Burns transform only) */}
        <div className="absolute inset-0" aria-hidden="true">
          {heroSlides.map((slide, idx) => {
            const isActive = idx === heroSlideIdx;
            const fbIdx = heroSlideFallbackIdx[slide.id] ?? 0;
            const resolvedSrc =
              slide.backdropChain[Math.min(fbIdx, slide.backdropChain.length - 1)];

            return (
              <div
                key={slide.id}
                className={`gld-hero-slide-layer ${isActive ? 'is-active' : ''}`}
              >
                <img
                  src={resolvedSrc}
                  alt=""
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 ? 'high' : undefined}
                  decoding="async"
                  onError={() => {
                    setHeroSlideFallbackIdx((prev) => {
                      const curr = prev[slide.id] ?? 0;
                      if (curr + 1 < slide.backdropChain.length) {
                        return { ...prev, [slide.id]: curr + 1 };
                      }
                      return prev;
                    });
                  }}
                  style={{ objectPosition: slide.objectPosition }}
                  className={`gld-hero-kb-img ${slide.kenBurnsVariant}`}
                />
              </div>
            );
          })}

          {/* Neutral Directional Scrim — Preserves Right-Half Artwork Clarity */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(7,11,20,0.96) 0%, rgba(7,11,20,0.85) 45%, rgba(7,11,20,0.34) 76%, rgba(7,11,20,0.72) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,11,20,0.35) 0%, rgba(7,11,20,0.05) 38%, rgba(7,11,20,0.92) 88%, #070b14 100%)',
            }}
          />
        </div>

        {/* Hero Foreground Asymmetric Lockup */}
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16 lg:pt-16">
          <div className="grid items-end gap-8 lg:grid-cols-12">
            {/* LEFT 7 COLS: Monumental Oswald H1, Supporting Proof & High-Converting Dual CTAs */}
            <div key={`hero-copy-${activeHeroSlide.id}`} className="lg:col-span-7">
              <BrandTitleLogo
                priority
                className="gld-slide-caption-enter mb-4 h-16 sm:h-20 lg:h-[88px] w-auto max-w-[320px] sm:max-w-[420px] object-contain object-left drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]"
              />
              <div
                className="gld-slide-caption-enter mb-4 flex items-center gap-3 text-xs font-bold tracking-wider text-[#e5b84b] uppercase"
                style={{ '--slide-delay': '0ms' } as React.CSSProperties}
              >
                <span className="h-px w-8 bg-[#e5b84b]" aria-hidden="true" />
                <span>{activeHeroSlide.sealBadgeVi}</span>
                <span className="text-[#8a8477]">·</span>
                <span className="gld-font-telemetry text-[#f8f5ee]">
                  {activeHeroSlide.telemetryTag}
                </span>
              </div>

              <h1
                className="gld-font-headline gld-hero-title-shadow gld-slide-caption-enter text-4xl font-bold uppercase leading-[1.02] text-[#f8f5ee] sm:text-5xl lg:text-[58px] xl:text-[64px]"
                style={{ '--slide-delay': '45ms' } as React.CSSProperties}
              >
                <span className="block text-[#e5b84b]">{activeHeroSlide.headlineTopVi}</span>
                <span className="mt-1 block text-[#f8f5ee]">
                  {activeHeroSlide.headlineBottomVi}
                </span>
              </h1>

              <p
                className="gld-slide-caption-enter mt-5 max-w-[62ch] text-base leading-relaxed text-[#f8f5ee]/92 sm:text-[17px]"
                style={{ '--slide-delay': '95ms' } as React.CSSProperties}
              >
                {activeHeroSlide.leadBodyVi}{' '}
                <strong className="font-bold text-[#e5b84b]">
                  {activeHeroSlide.highlightFocusVi}
                </strong>{' '}
                {activeHeroSlide.tailBodyVi}
              </p>

              {/* High-Contrast Primary & Registration CTAs */}
              <div
                className="gld-slide-caption-enter mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
                style={{ '--slide-delay': '140ms' } as React.CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => triggerSlideAction(activeHeroSlide.primaryAction)}
                  className="gld-cta-gold inline-flex items-center justify-center gap-2.5 rounded-lg px-6 py-4 text-sm sm:text-base font-extrabold uppercase tracking-wide cursor-pointer"
                >
                  <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{activeHeroSlide.primaryCtaLabelVi}</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerSlideAction(activeHeroSlide.secondaryAction)}
                  className="gld-cta-crimson inline-flex items-center justify-center gap-2 rounded-lg px-5 py-4 text-sm sm:text-base font-bold cursor-pointer"
                >
                  <Anchor className="h-4 w-4 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
                  <span>{activeHeroSlide.secondaryCtaLabelVi}</span>
                </button>
              </div>

              <div
                className="gld-slide-caption-enter mt-4 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-[#b7b1a4]"
                style={{ '--slide-delay': '185ms' } as React.CSSProperties}
              >
                <span>
                  {isEn
                    ? 'Launch & battle in 2 seconds · PC & Mobile'
                    : 'Mở trình duyệt chiến ngay sau 2 giây · PC & Mobile'}
                </span>
                <span>
                  {isEn ? 'Cloud account sync at ' : 'Đồng bộ tài khoản Cloud tại '}
                  <strong className="text-[#f8f5ee]">{stats.domain}</strong>
                </span>
              </div>
            </div>

            {/* RIGHT 5 COLS: Uncropped 3:4 Chapter Cameo Dossier + Rotating Astrolabe & Haki Aura */}
            <div
              key={`hero-card-${activeHeroSlide.id}`}
              className="gld-slide-caption-enter lg:col-span-5 lg:flex lg:justify-end"
              style={{ '--slide-delay': '85ms' } as React.CSSProperties}
            >
              <div className="gld-hero-centerpiece-wrap w-full max-w-md">
                <HeroAstrolabeAura />
                <div
                  onMouseMove={handleSpotlightPointerMove}
                  className="gld-hero-showcase-levitate gld-spotlight-card w-full rounded-xl border border-[#e5b84b]/35 bg-[#0b111e]/95 p-4 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.88)]"
                >
                  <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#e5b84b]/20 pb-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                      {activeHeroSlide.spotlightTitleVi}
                    </span>
                    <span className="gld-font-telemetry rounded border border-[#e5b84b]/40 bg-[#070b14] px-2 py-0.5 text-[11px] font-bold text-[#e5b84b]">
                      {activeHeroSlide.spotlightBadgeText}
                    </span>
                  </div>

                  <p className="relative z-10 mt-2 text-xs leading-relaxed text-[#b7b1a4]">
                    {activeHeroSlide.spotlightDescVi}
                  </p>

                  {/* 3 Uncropped 3:4 Cameo Portraits */}
                  <div className="relative z-10 mt-3.5 grid grid-cols-3 gap-2.5">
                    {activeHeroSlide.cameos.map((cameo) => (
                      <button
                        key={cameo.id}
                        type="button"
                        onMouseMove={handleSpotlightPointerMove}
                        onClick={() =>
                          onEnterGame({ heroId: cameo.heroId, openTab: cameo.openTab })
                        }
                        className="gld-tactile-btn gld-spotlight-card group flex flex-col overflow-hidden rounded-lg border border-[#e5b84b]/20 bg-[#070b14] text-left hover:border-[#e5b84b] cursor-pointer"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#050811]">
                          <img
                            src={cameo.portrait}
                            alt={cameo.nameVi}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                        <div className="relative z-10 p-2">
                          <div className="truncate text-[11px] font-bold text-[#f8f5ee] group-hover:text-[#e5b84b]">
                            {cameo.nameVi}
                          </div>
                          <div className="truncate text-[10px] text-[#b7b1a4]">{cameo.tagVi}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Tactile Slide Switcher Controls inside Hero Dossier Card */}
                  {heroSlides.length > 1 && (
                    <div className="relative z-10 mt-3.5 flex items-center justify-between gap-2 border-t border-[#e5b84b]/20 pt-2.5">
                      <button
                        type="button"
                        data-testid="landing-hero-prev-slide"
                        aria-label={isEn ? 'Previous slide' : 'Slide trước'}
                        onClick={() => selectHeroSlide(heroSlideIdx - 1)}
                        className="gld-tactile-btn inline-flex items-center gap-1 rounded-lg border border-[#e5b84b]/35 bg-[#070b14] px-2.5 py-1 text-[11px] font-bold text-[#e5b84b] hover:border-[#e5b84b] hover:bg-[#11192d] cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Prev' : 'Trước'}</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {heroSlides.map((slide, idx) => {
                          const isCurrent = idx === heroSlideIdx;
                          return (
                            <button
                              key={slide.id}
                              type="button"
                              aria-label={
                                isEn
                                  ? `Go to slide ${idx + 1}: ${slide.pillTitleVi}`
                                  : `Chuyển tới slide ${idx + 1}: ${slide.pillTitleVi}`
                              }
                              aria-current={isCurrent ? 'true' : undefined}
                              title={slide.pillTitleVi}
                              onClick={() => selectHeroSlide(idx)}
                              className={`h-2 rounded-full transition-all cursor-pointer ${
                                isCurrent
                                  ? 'w-6 bg-[#e5b84b] shadow-[0_0_10px_rgba(229,184,75,0.65)]'
                                  : 'w-2 bg-[#e5b84b]/30 hover:bg-[#e5b84b]/65'
                              }`}
                            />
                          );
                        })}
                        <span className="gld-font-telemetry ml-1 text-[10px] font-bold text-[#b7b1a4]">
                          {String(heroSlideIdx + 1).padStart(2, '0')}/
                          {String(heroSlides.length).padStart(2, '0')}
                        </span>
                      </div>

                      <button
                        type="button"
                        data-testid="landing-hero-next-slide"
                        aria-label={isEn ? 'Next slide' : 'Slide tiếp'}
                        onClick={() => selectHeroSlide(heroSlideIdx + 1)}
                        className="gld-tactile-btn inline-flex items-center gap-1 rounded-lg border border-[#e5b84b]/35 bg-[#070b14] px-2.5 py-1 text-[11px] font-bold text-[#e5b84b] hover:border-[#e5b84b] hover:bg-[#11192d] cursor-pointer"
                      >
                        <span>{isEn ? 'Next' : 'Tiếp'}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Architectural Maritime Telemetry Ledger Strip with Animated Count-Up Numbers */}
        <div className="relative z-10 border-t border-[#e5b84b]/20 bg-[#0b111e]/95">
          <div className="mx-auto grid max-w-[1440px] grid-cols-2 divide-y divide-[#e5b84b]/15 px-4 sm:grid-cols-5 sm:divide-x sm:divide-y-0 sm:px-6 lg:px-8">
            <div className="py-3.5 sm:pr-4">
              <div className="text-[11px] font-semibold text-[#b7b1a4]">
                {isEn ? 'Server Status' : 'Trạng Thái Máy Chủ'}
              </div>
              <div className="gld-font-telemetry mt-0.5 text-sm font-extrabold text-[#f8f5ee]">
                {stats.online > 0
                  ? `ONLINE · ${stats.online.toLocaleString('en-US')} ${isEn ? (stats.online === 1 ? 'player' : 'players') : 'người chơi'}`
                  : 'ONLINE · 60 FPS'}
              </div>
            </div>
            <div className="py-3.5 sm:px-4">
              <div className="text-[11px] font-semibold text-[#b7b1a4]">
                {isEn ? 'Pirate Roster' : 'Quân Đoàn Hải Tặc'}
              </div>
              <div className="gld-font-telemetry mt-0.5 text-sm font-extrabold text-[#e5b84b]">
                <StatCountUpNumber target={43} durationMs={1050} />{' '}
                {isEn ? 'Fighters · 4-Stage Forms' : 'Đấu Sĩ · 4 Tầng Biến Hình'}
              </div>
            </div>
            <div className="py-3.5 sm:px-4">
              <div className="text-[11px] font-semibold text-[#b7b1a4]">
                {isEn ? 'Naval Flagships & Wardrobe' : 'Hạm Đội & Tủ Đồ 3D'}
              </div>
              <div className="gld-font-telemetry mt-0.5 text-sm font-extrabold text-[#f8f5ee]">
                <StatCountUpNumber target={8} durationMs={850} /> {isEn ? 'Ships' : 'Kỳ Hạm'} ·{' '}
                <StatCountUpNumber target={103} durationMs={1100} />+{' '}
                {isEn ? '3D Outfits' : 'Trang Phục'}
              </div>
            </div>
            <div className="py-3.5 sm:px-4">
              <div className="text-[11px] font-semibold text-[#b7b1a4]">
                {isEn ? 'World Arenas' : 'Bản Đồ Thế Giới'}
              </div>
              <div className="gld-font-telemetry mt-0.5 text-sm font-extrabold text-[#f8f5ee]">
                <StatCountUpNumber target={11} durationMs={950} />{' '}
                {isEn ? 'WebGL2 Arenas' : 'Vùng Biển WebGL2'}
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 py-3.5 sm:pl-4">
              <div className="text-[11px] font-semibold text-[#b7b1a4]">
                {isEn ? 'Starter Welcome Gift' : 'Quà Khởi Hành'}
              </div>
              <div className="gld-font-telemetry mt-0.5 text-sm font-extrabold text-[#e5b84b]">
                {isEn ? 'Going Merry & 1,000,000 ฿' : 'Tàu Going Merry & 1,000,000 ฿'}
              </div>
            </div>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          3. SECTION 1 (`#fighters`): INTERACTIVE ROSTER & SABAODY → ELBAF WARDROBE
          ==================================================================== */}
      <section
        id="fighters"
        className="gld-abyss-section gld-cv-section relative border-b border-[#e5b84b]/20 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#f8f5ee] sm:text-4xl lg:text-[46px]">
                {isEn
                  ? '43 Canon Anime Fighters & 4-Stage In-Match Awakening'
                  : '43 Đấu Sĩ Chuẩn Anime & Biến Hình 4 Tầng Trong Trận'}
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-[#b7b1a4] max-w-[68ch]">
                {isEn ? (
                  <>
                    Zero duplicate card splits: every transformation lives on the single base unit —{' '}
                    <strong className="text-[#f8f5ee]">Fish-Man Isle Luffy (Tier SS)</strong> evolves
                    directly through Gear 4 Boundman / Snakeman into{' '}
                    <strong className="text-[#e5b84b]">Gear 5 Nika (SSS+)</strong>, and{' '}
                    <strong className="text-[#f8f5ee]">Prince Loki of Elbaf</strong> shatters his
                    chains into{' '}
                    <strong className="text-[#e5b84b]">Black Dragon Níðhöggr (2,850 HP)</strong>.
                  </>
                ) : (
                  <>
                    Không chia lẻ thẻ tướng trùng lặp: toàn bộ hình thái nằm trọn trên tướng gốc —{' '}
                    <strong className="text-[#f8f5ee]">Luffy Đảo Người Cá (Hạng SS)</strong> biến đổi
                    trực tiếp qua Gear 4 Boundman / Snakeman lên{' '}
                    <strong className="text-[#e5b84b]">Gear 5 Nika (SSS+)</strong>, và{' '}
                    <strong className="text-[#f8f5ee]">Hoàng Tử Loki Elbaf</strong> giật đứt xiềng xích
                    hóa <strong className="text-[#e5b84b]">Hắc Long Níðhöggr (2,850 HP)</strong>.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={openRegisterFlow}
              className="gld-cta-crimson self-start rounded-lg px-5 py-3 text-xs sm:text-sm font-bold cursor-pointer shrink-0"
            >
              {isEn
                ? 'Register For Free Going Merry & Luffy'
                : 'Đăng Ký Nhận Ngay Going Merry & Luffy'}
            </button>
          </div>
        </div>

        {/* Marquee Header + Explicit Play / Pause Controls */}
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>
              {isEn
                ? 'Live Roster Strip · Click Any Moving Portrait To Deploy'
                : 'Dải Chân Dung Trực Tiếp · Bấm Vào Tướng Bất Kỳ Để Xuất Trận'}
            </span>
          </div>

          <button
            type="button"
            data-testid="landing-marquee-toggle"
            aria-pressed={isMarqueePaused}
            onClick={() => setIsMarqueePaused((p) => !p)}
            className="gld-tactile-btn inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#0b111e] px-3 py-1.5 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
          >
            {isMarqueePaused ? (
              <>
                <Play className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
                <span>{isEn ? 'Resume Strip Motion' : 'Chạy Dải Chân Dung'}</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
                <span>{isEn ? 'Pause Strip Motion' : 'Tạm Dừng Dải Ảnh'}</span>
              </>
            )}
          </button>
        </div>

        {/* Seamless Uncropped 3:4 Portrait Filmstrip Marquee */}
        <div className="mb-12">
          <div className="gld-marquee-viewport py-1.5">
            <div className={`gld-marquee-track gap-3.5 px-2 ${isMarqueePaused ? 'is-paused' : ''}`}>
              {[0, 1].map((copyIdx) => (
                <div
                  key={copyIdx}
                  aria-hidden={copyIdx === 1 ? 'true' : undefined}
                  className={`flex items-stretch gap-3.5 ${
                    copyIdx === 1 ? 'gld-marquee-duplicate' : ''
                  }`}
                >
                  {PORTRAIT_RIBBON_ROSTER.map((fighter, itemIdx) => (
                    <button
                      key={`${copyIdx}-${fighter.heroId}-${itemIdx}`}
                      type="button"
                      tabIndex={copyIdx === 1 ? -1 : 0}
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => onEnterGame({ heroId: fighter.heroId })}
                      className="gld-portrait-reel-card gld-spotlight-card group relative flex w-44 shrink-0 flex-col overflow-hidden rounded-lg border border-[#e5b84b]/25 bg-[#0b111e] text-left cursor-pointer"
                    >
                      {/* Native 3:4 Portrait Window — ZERO Clipped Heads! */}
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#050811]">
                        <img
                          src={fighter.src}
                          alt={isEn ? fighter.nameEn : fighter.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />
                        <span className="gld-font-telemetry absolute left-2 top-2 rounded border border-[#e5b84b]/45 bg-[#070b14]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#e5b84b]">
                          {isEn ? fighter.eraTagEn : fighter.eraTag}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-2.5">
                        <div>
                          <div className="truncate text-xs font-bold text-[#f8f5ee] group-hover:text-[#e5b84b]">
                            {isEn ? fighter.nameEn : fighter.name}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-[11px] text-[#b7b1a4]">
                            {isEn ? fighter.epithetEn : fighter.epithet}
                          </div>
                        </div>
                        <div className="gld-font-telemetry mt-2 border-t border-[#e5b84b]/15 pt-1.5 text-[11px] font-bold text-[#e5b84b]">
                          {isEn ? fighter.bountyLabelEn : fighter.bountyLabel}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Crisp Animated Grand Line Wave / Energy Rail beneath Marquee */}
          <div className="gld-energy-rail mt-3" aria-hidden="true">
            <div className="gld-energy-rail-pulse" />
          </div>
        </div>

        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Interactive Fighter Awakening & 2,000+ HP Deck */}
          <div data-reveal>
            <InteractiveFighterAwakeningDeck
              lang={lang}
              onLaunchWithHero={handleLaunchWithHero}
            />
          </div>

          {/* Editorial Asymmetric Split: Sabaody → Elbaf 3D Wardrobe Lookbook & 10 Companions */}
          <div
            data-reveal
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-4"
          >
            {/* LEFT 7 COLS: Sabaody → Elbaf Wardrobe Lookbook (Uncropped 3:4 Editorial Plates) */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <h3 className="gld-font-headline text-2xl sm:text-3xl font-bold uppercase text-[#f8f5ee] leading-tight">
                  {isEn
                    ? 'Grand Line 3D Wardrobe: Sabaody → Elbaf'
                    : 'Tủ Đồ 3D Xuyên Đại Hải Trình: Sabaody → Elbaf'}
                </h3>
                <p className="mt-2 text-sm text-[#b7b1a4] leading-relaxed max-w-[64ch]">
                  {isEn
                    ? 'Every outfit transforms the live 3D character mesh, cloth cloak physics, and Haki aura in WebGL2 arenas — from Sabaody Archipelago and Fish-Man Island to Onigashima and Elbaf.'
                    : 'Mỗi bộ trang phục thay đổi trực tiếp mô hình 3D, áo choàng vật lý và sắc độ Haki trên đấu trường WebGL2 — từ Quần Đảo Sabaody, Đảo Người Cá, Đỉnh Onigashima đến Chiến Giáp Elbaf.'}
                </p>

                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {wardrobeEras.map((era, eraIdx) => (
                    <button
                      key={era.id}
                      type="button"
                      data-reveal
                      style={{ '--reveal-delay': `${eraIdx * 65}ms` } as React.CSSProperties}
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => onEnterGame({ heroId: era.heroId, openTab: 'SHOP' })}
                      className="gld-tactile-btn gld-spotlight-card group flex flex-col overflow-hidden rounded-lg border border-[#e5b84b]/25 bg-[#0b111e] text-left hover:border-[#e5b84b] cursor-pointer"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#050811]">
                        <img
                          src={era.portrait}
                          alt={era.outfitTitleVi}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="absolute bottom-2 left-2 right-2 rounded bg-[#070b14]/90 border border-[#e5b84b]/35 px-1.5 py-0.5 text-[9.5px] font-bold text-[#e5b84b] truncate">
                          {era.arcStageVi}
                        </span>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="text-xs font-bold text-[#f8f5ee] leading-snug line-clamp-2 group-hover:text-[#e5b84b]">
                            {era.outfitTitleVi}
                          </div>
                          <p className="mt-1 text-[10.5px] text-[#b7b1a4] line-clamp-2">
                            {era.detailVi}
                          </p>
                        </div>
                        <span className="mt-2 text-[10px] font-bold text-[#e5b84b]">
                          {era.rarityVi}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onEnterGame({ openTab: 'SHOP' })}
                  className="gld-cta-crimson inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Shirt className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                  <span>
                    {isEn
                      ? 'Open 103+ 3D Outfits Wardrobe In Lobby'
                      : 'Mở Tủ Đồ 103+ Trang Phục 3D Trong Sảnh'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onEnterGame({ openTab: 'EVENTS' })}
                  className="gld-tactile-btn inline-flex items-center gap-2 rounded-lg border border-[#e5b84b]/25 bg-[#0b111e] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
                >
                  <Users className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                  <span>
                    {isEn
                      ? 'Redeem Crew Code For S-Tier Ticket'
                      : 'Nhập Mã Đồng Đội Nhận Vé Tướng Hạng S'}
                  </span>
                </button>
              </div>
            </div>

            {/* RIGHT 5 COLS: 10 3D Companions & Homies Sanctuary Ledger */}
            <div
              data-reveal
              style={{ '--reveal-delay': '110ms' } as React.CSSProperties}
              onMouseMove={handleSpotlightPointerMove}
              className="lg:col-span-5 gld-dossier-surface gld-spotlight-card rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#050811]">
                  <img
                    src={petsArtSrc}
                    alt={
                      isEn
                        ? '10 3D Companions Sanctuary — Chibi Chopper, Dugong, Laboon, Zeus, Prometheus, Sunny Spirit'
                        : 'Khu Bảo Tồn 10 Linh Vật 3D — Chopper Chibi, Dugong, Laboon, Zeus, Prometheus, Linh Hồn Tàu Sunny'
                    }
                    loading="lazy"
                    decoding="async"
                    onError={() => {
                      if (petsArtSrc !== '/assets/portraits/chopper_pre_ts.jpg') {
                        setPetsArtSrc('/assets/portraits/chopper_pre_ts.jpg');
                      }
                    }}
                    className="h-full w-full object-cover object-center"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, transparent 35%, rgba(11,17,30,0.98) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h4 className="gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
                      {isEn
                        ? '10 3D Companions & Homies Sanctuary'
                        : 'Khu Bảo Tồn 10 Linh Vật & Homies 3D'}
                    </h4>
                  </div>
                </div>

                <div className="p-4 sm:p-5 divide-y divide-[#e5b84b]/15 text-xs">
                  <div className="pb-3">
                    <div className="flex items-center justify-between font-bold text-[#e5b84b]">
                      <span>
                        {isEn
                          ? '5 100% Free Event-Grind Companions'
                          : '5 Linh Vật Cày Sự Kiện Miễn Phí 100%'}
                      </span>
                      <span className="gld-font-telemetry">
                        {isEn ? '0 DIAMONDS' : '0 KIM CƯƠNG'}
                      </span>
                    </div>
                    <p className="mt-1 text-[#b7b1a4] leading-relaxed">
                      <strong className="text-[#f8f5ee]">
                        {isEn
                          ? 'Karoo · Kung-Fu Dugong · Laboon · Bepo · Golden Den Den'
                          : 'Vịt Karoo · Kung-Fu Dugong · Cá Voi Laboon · Gấu Bepo · Ốc Sên Vàng'}
                      </strong>{' '}
                      {isEn
                        ? '— unlocked via match wins, 3-day check-in, and crew invites.'
                        : '— mở khóa qua thắng trận, điểm danh 3 ngày và mời đồng đội.'}
                    </p>
                  </div>
                  <div className="pt-3">
                    <div className="flex items-center justify-between font-bold text-[#f8f5ee]">
                      <span>
                        {isEn
                          ? '5 Mythic Beasts & Orbiting Spirits'
                          : '5 Thần Thú & Linh Hồn Hộ Thể 3D'}
                      </span>
                      <span className="gld-font-telemetry text-[#e5b84b]">
                        {isEn ? 'MYTHIC' : 'THẦN THOẠI'}
                      </span>
                    </div>
                    <p className="mt-1 text-[#b7b1a4] leading-relaxed">
                      <strong className="text-[#f8f5ee]">
                        {isEn
                          ? 'Chibi Chopper · Cloud Zeus · Sun Prometheus · Thunder Ragnir · Sunny Spirit'
                          : 'Chopper Chibi · Mây Zeus · Mặt Trời Prometheus · Sóc Sấm Ragnir · Linh Hồn Sunny'}
                      </strong>{' '}
                      {isEn
                        ? 'orbit your shoulder, healing HP and striking with live lightning.'
                        : 'bay quanh vai chủ nhân, hồi máu và giật sét trợ chiến thời gian thực.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                <button
                  type="button"
                  onClick={() => onEnterGame({ openTab: 'PETS' })}
                  className="gld-cta-gold w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
                >
                  <span>
                    {isEn ? 'Enter 3D Pet Sanctuary' : 'Vào Khu Bảo Tồn Thú Cưng 3D'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Motion Highlight Reel */}
          <div data-reveal>
            <InteractiveFeaturedMotionCarousel
              lang={lang}
              onAction={handleFeaturedMotionAction}
            />
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          4. SECTION 2 (`#ships`): 8 LEGENDARY PIRATE FLAGSHIPS,
             2V2/5V5 COUNCIL VOTING & 100% RAGE ARTILLERY SHOWCASE BAND
          ==================================================================== */}
      <section
        id="ships"
        data-testid="landing-naval-ships-showcase"
        className="gld-obsidian-band gld-cv-section relative border-b border-[#e5b84b]/25 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#f8f5ee] sm:text-4xl lg:text-[46px]">
                {isEn
                  ? '8 Legendary Pirate Flagships & 100% Rage Broadsides'
                  : '8 Kỳ Hạm Huyền Thoại & Đại Pháo Khai Hỏa 100% Nộ'}
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-[#b7b1a4] max-w-[68ch]">
                {isEn ? (
                  <>
                    Warships fight directly instead of sitting idle in dock: upgrade from{' '}
                    <strong className="text-[#f8f5ee]">Lv.1 → Lv.10</strong>, vote on your team’s
                    flagship before <strong className="text-[#e5b84b]">2v2 / 5v5</strong> clashes,
                    and unleash automatic artillery barrages at{' '}
                    <strong className="text-[#f8f5ee]">100/100 Ship Rage</strong>.
                  </>
                ) : (
                  <>
                    Chiến hạm trực tiếp tham chiến thay vì nằm im ở sảnh: nâng cấp từ{' '}
                    <strong className="text-[#f8f5ee]">Lv.1 → Lv.10</strong>, bỏ phiếu chọn tàu chủ
                    lực cùng đồng đội trước trận <strong className="text-[#e5b84b]">2v2 / 5v5</strong>
                    , và tự động dội đại pháo xuống võ đài ngay khi chạm{' '}
                    <strong className="text-[#f8f5ee]">100/100 Nộ Thuyền</strong>.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterGame({ heroId: activeShip.synergyHeroId })}
              className="gld-cta-gold self-start inline-flex items-center gap-2 rounded-lg px-5 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer shrink-0"
            >
              <Anchor className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>
                {isEn ? `Set Sail With ${activeShip.name}` : `Ra Khơi Cùng ${activeShip.name}`}
              </span>
            </button>
          </div>

          {/* 8-Ship Progression Selector Bar (#1 Going Merry -> #8 Naglfar Elbaf) */}
          <div
            data-reveal
            role="tablist"
            aria-label={
              isEn
                ? '8 Pirate Flagships from Going Merry to Naglfar Elbaf'
                : 'Danh sách 8 Kỳ Hạm từ Going Merry đến Naglfar Elbaf'
            }
            className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2"
          >
            {navalShips.map((ship, shipIdx) => {
              const isSelected = ship.id === activeShip.id;
              const shipThumbSrc = shipImgFallback[ship.id]
                ? ship.captainPortrait
                : ship.imagePath;
              return (
                <button
                  key={ship.id}
                  type="button"
                  role="tab"
                  data-reveal
                  style={{ '--reveal-delay': `${shipIdx * 45}ms` } as React.CSSProperties}
                  aria-selected={isSelected}
                  onMouseMove={handleSpotlightPointerMove}
                  onClick={() => setSelectedShipId(ship.id)}
                  className={`gld-tactile-btn gld-spotlight-card group rounded-lg border p-2 text-left cursor-pointer ${
                    isSelected
                      ? 'border-[#e5b84b] bg-[#101829] text-[#f8f5ee]'
                      : 'border-[#e5b84b]/18 bg-[#070b14] text-[#b7b1a4] hover:border-[#e5b84b]/50 hover:text-[#f8f5ee]'
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded border border-[#e5b84b]/25 bg-[#050811] mb-1.5">
                    <img
                      src={shipThumbSrc}
                      alt={ship.name}
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setShipImgFallback((prev) =>
                          prev[ship.id] ? prev : { ...prev, [ship.id]: true }
                        )
                      }
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="gld-font-telemetry text-[10px] font-bold text-[#e5b84b]">
                      #{ship.rankOrder} · {ship.tier}
                    </span>
                    {ship.isStarterFree && (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                        FREE
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-xs font-extrabold text-[#f8f5ee]">
                    {ship.name}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-[#b7b1a4]">
                    {ship.captainNameVi}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Asymmetric Naval Artillery Console (7 Cols Left) + Council Voting & 4 Cannon Archetypes (5 Cols Right) */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* LEFT 7 COLS: Active Ship Lv.1 -> Lv.10 Telemetry, Ship Artwork & 100% Rage Ballistic Console */}
            <div
              data-reveal
              onMouseMove={handleSpotlightPointerMove}
              className="gld-spotlight-card lg:col-span-7 rounded-xl border border-[#e5b84b]/30 bg-[#070b14] p-5 sm:p-6 flex flex-col justify-between"
            >
              <div className="relative z-10">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#e5b84b]/20 pb-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-24 sm:w-28 aspect-[16/10] shrink-0 overflow-hidden rounded-lg border border-[#e5b84b]/55 bg-[#050811]">
                      <img
                        src={
                          shipImgFallback[activeShip.id]
                            ? activeShip.captainPortrait
                            : activeShip.imagePath
                        }
                        alt={activeShip.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setShipImgFallback((prev) =>
                            prev[activeShip.id] ? prev : { ...prev, [activeShip.id]: true }
                          )
                        }
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#e5b84b] px-2 py-0.5 gld-font-telemetry text-[11px] font-black text-[#120e05]">
                          {isEn
                            ? `TIER ${activeShip.tier} · FLAGSHIP #${activeShip.rankOrder}/8`
                            : `HẠNG ${activeShip.tier} · KỲ HẠM #${activeShip.rankOrder}/8`}
                        </span>
                        <span className="text-xs font-bold text-[#e5b84b]">
                          {activeShip.crewOriginVi}
                        </span>
                      </div>
                      <h3 className="gld-font-headline mt-1.5 text-2xl sm:text-3xl font-bold uppercase text-[#f8f5ee]">
                        {activeShip.name} — {activeShip.subtitleVi}
                      </h3>
                      <p className="mt-1 text-xs text-[#b7b1a4]">
                        {isEn ? 'Unlock:' : 'Điều kiện sở hữu:'}{' '}
                        <strong className="text-[#f8f5ee]">{activeShip.unlockLabelVi}</strong> ·{' '}
                        {isEn ? '+12% synergy bonus with' : 'Cộng hưởng +12% chỉ số khi đi cùng'}{' '}
                        <strong className="text-[#e5b84b]">{activeShip.captainNameVi}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Lv.1 vs Lv.10 Stat Toggle */}
                  <div className="flex shrink-0 items-center rounded-lg border border-[#e5b84b]/30 bg-[#0b111e] p-1 self-start">
                    {([1, 10] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setShipPreviewLevel(lvl)}
                        className={`gld-font-telemetry rounded px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          shipPreviewLevel === lvl
                            ? 'bg-[#e5b84b] text-[#120e05]'
                            : 'text-[#b7b1a4] hover:text-[#f8f5ee]'
                        }`}
                      >
                        Lv.{lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tabular-Nums Combat Stat Strip */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#e5b84b]/15 rounded-lg border border-[#e5b84b]/20 bg-[#0b111e]">
                  <div className="p-3">
                    <div className="text-[10.5px] text-[#b7b1a4]">
                      {isEn ? 'Max HP' : 'Máu Tối Đa'}
                    </div>
                    <div className="gld-font-telemetry mt-0.5 text-base font-extrabold text-[#f8f5ee]">
                      +{activeShipStats.hpPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10.5px] text-[#b7b1a4]">
                      {isEn ? 'Attack (ATK)' : 'Công Kích (ATK)'}
                    </div>
                    <div className="gld-font-telemetry mt-0.5 text-base font-extrabold text-[#e5b84b]">
                      +{activeShipStats.atkPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10.5px] text-[#b7b1a4]">
                      {isEn ? 'Defense (DEF)' : 'Giáp Phòng Thủ'}
                    </div>
                    <div className="gld-font-telemetry mt-0.5 text-base font-extrabold text-[#f8f5ee]">
                      +{activeShipStats.defPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="text-[10.5px] text-[#b7b1a4]">
                      {isEn ? 'Starting Rage' : 'Nộ Khởi Đầu'}
                    </div>
                    <div className="gld-font-telemetry mt-0.5 text-base font-extrabold text-[#f8f5ee]">
                      +{activeShipStats.startingRage} {isEn ? 'Rage' : 'Nộ'}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 p-3">
                    <div className="text-[10.5px] text-[#b7b1a4]">
                      {isEn ? 'Ultimate DMG' : 'ST Đại Tuyệt Kỹ'}
                    </div>
                    <div className="gld-font-telemetry mt-0.5 text-base font-extrabold text-[#e5b84b]">
                      +{activeShipStats.ultDmgPct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* Animated 0% -> 100% Naval Broadside Rage Charge Demo Bar (self-contained so OfficialLandingPage never re-renders at 5.5Hz) */}
                <NavalBroadsideRageDemo
                  isEn={isEn}
                  salvoCount={activeShip.salvoCount}
                  accentHex={activeShip.accentHex}
                />

                {/* Crisp Vector Artillery Trajectory Diagram */}
                <div className="mt-3 rounded-lg border border-[#e5b84b]/20 bg-[#0b111e] px-3 pt-3 pb-2">
                  <NavalTrajectoryDiagram
                    salvoCount={activeShip.salvoCount}
                    accentHex={activeShip.accentHex}
                    lang={lang}
                  />
                </div>
              </div>

              {/* 100% Rage Active Cannon Readout */}
              <div className="relative z-10 mt-4 border-t border-[#e5b84b]/20 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#e5b84b]">
                    {activeShip.cannonArchetypeTagVi}: {activeShip.cannonNameVi}
                  </span>
                  <span className="gld-font-telemetry rounded border border-[#e5b84b]/35 bg-[#0b111e] px-2.5 py-0.5 text-xs font-bold text-[#f8f5ee]">
                    {activeShip.tacticalEffectLabelVi}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#f8f5ee]/90">
                  {activeShip.cannonSummaryVi}
                </p>
              </div>
            </div>

            {/* RIGHT 5 COLS: Team 2v2/5v5 Ship Council Voting & 4 Signature Artillery Archetypes */}
            <div
              data-reveal
              onMouseMove={handleSpotlightPointerMove}
              style={{ '--reveal-delay': '80ms' } as React.CSSProperties}
              className="gld-spotlight-card lg:col-span-5 rounded-xl border border-[#e5b84b]/25 bg-[#070b14] p-5 sm:p-6 flex flex-col justify-between"
            >
              <div className="relative z-10">
                <div className="border-b border-[#e5b84b]/20 pb-4">
                  <h3 className="gld-font-headline text-xl sm:text-2xl font-bold uppercase text-[#f8f5ee]">
                    {isEn
                      ? '2v2 & 5v5 Squad Flagship Council Voting'
                      : 'Hội Đồng Bỏ Phiếu Kỳ Hạm Tổ Đội 2v2 & 5v5'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#b7b1a4]">
                    {isEn ? (
                      <>
                        In 2v2 / 5v5 lobbies, all squadmates pool their unlocked fleet and{' '}
                        <strong className="text-[#f8f5ee]">vote on the active Flagship</strong>. On
                        a tie, the system automatically deploys the highest-tier, highest-level ship
                        so the whole team shares 100% Rage Broadsides.
                      </>
                    ) : (
                      <>
                        Trong phòng ghép đội 2v2 / 5v5, toàn bộ thành viên mở kho tàu chung và{' '}
                        <strong className="text-[#f8f5ee]">
                          bỏ phiếu biểu quyết Kỳ Hạm xuất trận
                        </strong>
                        . Nếu số phiếu hòa, hệ thống tự động chọn con tàu có cấp cường hóa và bậc
                        sức mạnh cao nhất của đội để cả tổ đội cùng hưởng Đại Pháo 100% Nộ.
                      </>
                    )}
                  </p>
                </div>

                {/* 4 Signature Naval Artillery Archetypes Ledger */}
                <div className="mt-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#e5b84b] mb-2.5">
                    {isEn
                      ? '4 Game-Turning Artillery Archetypes'
                      : '4 Chuẩn Pháo Kích Xoay Chuyển Giao Tranh'}
                  </div>

                  <div className="divide-y divide-[#e5b84b]/15 border-t border-b border-[#e5b84b]/15">
                    {[
                      {
                        shipId: 'ship_thousand_sunny',
                        title: isEn
                          ? 'Gaon Cannon (Thousand Sunny)'
                          : 'Gaon Cannon (Thousand Sunny)',
                        stat: isEn ? '13.5% HP + 22% ATK/SPD' : '13.5% HP + 22% ATK/Tốc',
                        desc: isEn
                          ? 'Solar energy beam shredding 20% DEF and boosting Coup de Burst speed.'
                          : 'Cột quang pháo năng lượng Mặt Trời phá 20% Giáp và kích tốc Coup de Burst.',
                      },
                      {
                        shipId: 'ship_polar_tang',
                        title: isEn
                          ? 'K-ROOM Venom Torpedo (Polar Tang)'
                          : 'Ngư Lôi Độc K-ROOM (Polar Tang)',
                        stat: isEn ? '9% HP Poison · -22% DEF' : 'Độc 9% HP · -22% Giáp',
                        desc: isEn
                          ? '4 chemical torpedoes draining HP over 6s — hard-counters tanky armor.'
                          : '4 ngư lôi hóa học rút máu liên tục 6 giây, khắc chế cứng các tướng trâu giáp.',
                      },
                      {
                        shipId: 'ship_moby_dick',
                        title: isEn
                          ? 'Quake Bastion Shield (Moby Dick)'
                          : 'Khiên Chấn Động (Moby Dick)',
                        stat: isEn ? '-38% DMG Taken · 0.75s Stun' : '-38% ST nhận · Choáng 0.75s',
                        desc: isEn
                          ? '5 Gura Gura quake volleys knocking foes skyward with squad damage reduction.'
                          : '5 loạt pháo Gura Gura hất tung diện rộng và bọc siêu giáp bảo toàn đồng đội.',
                      },
                      {
                        shipId: 'ship_naglfar_elbaf',
                        title: isEn
                          ? 'Ragnarok Black Thunder (Naglfar Elbaf)'
                          : 'Hắc Lôi Ragnarok (Naglfar Elbaf)',
                        stat: isEn ? '8 Bolts · 1.1s Stun' : '8 Cột Sấm · Tê Liệt 1.1s',
                        desc: isEn
                          ? 'Black Dragon lightning barrage locking down enemies, healing 8% HP + 26% DEF.'
                          : 'Mưa sấm Hắc Long khóa cứng đối thủ trên sân, hồi 8% HP và tăng +26% Giáp.',
                      },
                    ].map((row) => {
                      const active = activeShip.id === row.shipId;
                      return (
                        <button
                          key={row.shipId}
                          type="button"
                          onClick={() => setSelectedShipId(row.shipId)}
                          className={`w-full py-3 px-2 text-left transition-colors cursor-pointer ${
                            active ? 'bg-[#101829]' : 'hover:bg-[#0b111e]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs sm:text-sm font-bold ${
                                active ? 'text-[#e5b84b]' : 'text-[#f8f5ee]'
                              }`}
                            >
                              {row.title}
                            </span>
                            <span className="gld-font-telemetry shrink-0 text-[11px] font-bold text-[#e5b84b]">
                              {row.stat}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#b7b1a4]">{row.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-5 pt-2">
                <button
                  type="button"
                  onClick={openRegisterFlow}
                  className="gld-cta-crimson w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  <Anchor className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                  <span>
                    {isEn
                      ? 'Register For Free Going Merry & Luffy'
                      : 'Đăng Ký Nhận Ngay Going Merry & Luffy'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          5. SECTION 3 (`#combat`): THE SHOP'S COMBOS, PER-FORM KEYBINDS & BO3 LEDGER
          ==================================================================== */}
      <section
        id="combat"
        className="gld-abyss-section gld-cv-section relative border-b border-[#e5b84b]/20 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#f8f5ee] sm:text-4xl lg:text-[46px]">
                {isEn
                  ? `${SHOP_COMBOS.length} Extra Combos & Per-Form Skill Keys`
                  : `${SHOP_COMBOS.length} Liên Chiêu Mở Rộng & Đặt Phím Riêng Từng Dạng`}
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-[#b7b1a4] max-w-[68ch]">
                {isEn
                  ? 'Every fighter already has the basic combos. The extra ones below are sold in the shop: buy one once and every hero can use it. Bought skills go on any free key or mouse combo, and each form keeps its own set.'
                  : 'Tướng nào cũng có sẵn các combo cơ bản. Những liên chiêu dưới đây bán trong Cửa Hàng: mua một lần, tướng nào cũng dùng được. Chiêu mua thêm gán được vào phím trống hoặc tổ hợp chuột, và mỗi dạng nhớ một bộ phím riêng.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterGame()}
              className="gld-cta-gold inline-flex items-center gap-2 self-start rounded-lg px-5 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer shrink-0"
            >
              <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>
                {isEn ? 'Enter 60 FPS Combo Practice Dojo' : 'Vào Phòng Tập Thử Combo 60 FPS'}
              </span>
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 6 Cols: the shop's combos */}
            <div
              data-reveal
              onMouseMove={handleSpotlightPointerMove}
              className="gld-dossier-surface gld-spotlight-card flex flex-col justify-between rounded-xl p-5 sm:p-6 lg:col-span-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#e5b84b]/20 pb-3">
                  <div>
                    <h3 className="gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
                      {isEn
                        ? 'Extra Combos From the Shop'
                        : 'Liên Chiêu Mở Rộng Trong Cửa Hàng'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#b7b1a4]">
                      {isEn
                        ? 'Pick a chain to see what it does'
                        : 'Chọn một chuỗi phím để xem hiệu quả'}
                    </p>
                  </div>
                  <span className="gld-font-telemetry shrink-0 rounded border border-[#e5b84b]/40 bg-[#070b14] px-2.5 py-1 text-xs font-bold text-[#e5b84b]">
                    {isEn ? 'BUY ONCE · ALL HEROES' : 'MUA 1 LẦN · MỌI TƯỚNG'}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {SHOP_COMBOS.map((combo, idx) => {
                    const active = idx === selectedComboIndex;
                    return (
                      <button
                        key={combo.id}
                        type="button"
                        onClick={() => setSelectedComboIndex(idx)}
                        className={`gld-kbd-key rounded border px-2.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'border-[#f3cf72] bg-[#e5b84b] text-[#120e05]'
                            : 'border-[#e5b84b]/20 bg-[#070b14] text-[#f8f5ee] hover:border-[#e5b84b]/60'
                        }`}
                      >
                        {comboSteps(combo.keys, isEn).join(' → ')}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 rounded-lg border border-[#e5b84b]/25 bg-[#070b14] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold text-[#f8f5ee]">
                      {isEn ? activeCombo.nameEn : activeCombo.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-[#d93829]/50 bg-[#1c0b09] px-2 py-0.5 text-[11px] font-bold text-[#f8f5ee]">
                        {COMBO_KINDS[activeCombo.comboType ?? 'skill_cancel'][isEn ? 1 : 0]}
                      </span>
                      <span className="gld-font-telemetry rounded border border-[#e5b84b]/40 bg-[#101829] px-2 py-0.5 text-[11px] font-bold text-[#e5b84b]">
                        {isEn
                          ? `${activeCombo.goldPrice.toLocaleString('en-US')} gold or ${activeCombo.diamondPrice} diamonds`
                          : `${activeCombo.goldPrice.toLocaleString('vi-VN')} vàng hoặc ${activeCombo.diamondPrice} kim cương`}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {comboSteps(activeCombo.keys, isEn).map((step, i) => (
                      <React.Fragment key={`${activeCombo.id}-${i}`}>
                        {i > 0 && (
                          <span className="gld-kbd-key text-xs font-bold text-[#8a8477]">→</span>
                        )}
                        <span className="gld-kbd-key inline-flex h-10 min-w-[40px] items-center justify-center rounded border border-[#e5b84b]/60 bg-[#101829] px-2.5 text-sm font-bold text-[#e5b84b]">
                          {step}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#b7b1a4]">
                    {isEn ? activeCombo.descriptionEn : activeCombo.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 border-t border-[#e5b84b]/15 pt-4 flex items-center justify-between text-xs text-[#b7b1a4]">
                <span>
                  {isEn
                    ? 'Supports light-to-ultimate animation cancels'
                    : 'Hỗ trợ hủy động tác (Cancel) từ đòn đánh thường sang Tuyệt Kỹ'}
                </span>
                <span className="gld-font-telemetry font-bold text-[#e5b84b]">60Hz Input Buffer</span>
              </div>
            </div>

            {/* Right 6 Cols: Per-Form Unlimited Keybind Matrix */}
            <div
              data-reveal
              onMouseMove={handleSpotlightPointerMove}
              style={{ '--reveal-delay': '80ms' } as React.CSSProperties}
              className="gld-dossier-surface gld-spotlight-card flex flex-col justify-between rounded-xl p-5 sm:p-6 lg:col-span-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#e5b84b]/20 pb-3">
                  <div>
                    <h3 className="gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
                      {isEn
                        ? 'Independent Keybind Matrix Per Form'
                        : 'Bảng Phím Độc Lập Cho Từng Hình Thái'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#b7b1a4]">
                      {isEn
                        ? 'Each evolution form saves its own skill keybinds and switches instantly'
                        : 'Mỗi dạng biến hình lưu một bộ phím kỹ năng riêng, tự chuyển ngay khi đột phá'}
                    </p>
                  </div>
                  <SlidersHorizontal className="h-5 w-5 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
                </div>

                {/* 3 Fighter Presets with Uncropped 3:4 Avatars */}
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {FORM_KEYBIND_PRESETS.map((preset, pIdx) => {
                    const isSelected = pIdx === selectedPresetIdx;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPresetIdx(pIdx);
                          setSelectedFormIdx(0);
                        }}
                        className={`flex items-center gap-2.5 rounded-lg border p-2 text-left cursor-pointer ${
                          isSelected
                            ? 'border-[#e5b84b] bg-[#101829] text-[#f8f5ee]'
                            : 'border-[#e5b84b]/15 bg-[#070b14] text-[#b7b1a4] hover:border-[#e5b84b]/45'
                        }`}
                      >
                        <div className="w-9 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/35 bg-[#050811]">
                          <img
                            src={preset.portrait}
                            alt={isEn ? preset.heroNameEn : preset.heroName}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <span className="truncate text-xs font-bold">
                          {isEn ? preset.heroNameEn : preset.heroName}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Form A vs Form B Switcher */}
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activePreset.forms.map((formItem, fIdx) => {
                    const active = fIdx === selectedFormIdx;
                    return (
                      <button
                        key={formItem.formId}
                        type="button"
                        onClick={() => setSelectedFormIdx(fIdx)}
                        className={`rounded-lg border px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#e5b84b] bg-[#101829] text-[#f8f5ee]'
                            : 'border-[#e5b84b]/15 bg-[#070b14] text-[#b7b1a4] hover:text-[#f8f5ee]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#f8f5ee]">
                          {isEn ? formItem.formTitleEn : formItem.formTitle}
                        </div>
                        <div className="mt-0.5 text-[11px] font-semibold text-[#e5b84b]">
                          {isEn ? formItem.hpBonusLabelEn : formItem.hpBonusLabel}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 6 Keybind Slots */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activeForm.bindings.map((slot) => (
                    <div
                      key={`${activeForm.formId}-${slot.keys.join()}`}
                      className="flex items-center gap-3 rounded-lg border border-[#e5b84b]/18 bg-[#070b14] p-2.5"
                    >
                      <span className="gld-kbd-key flex h-9 min-w-9 shrink-0 items-center justify-center rounded border border-[#e5b84b]/55 bg-[#101829] px-2 text-xs font-bold text-[#e5b84b]">
                        {comboSteps(slot.keys, isEn).join(' → ')}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs sm:text-sm font-bold text-[#f8f5ee]">
                          {isEn ? slot.skillEn : slot.skillVi}
                        </div>
                        <div className="text-[11px] text-[#b7b1a4]">
                          {isEn ? slot.tagEn : slot.tagVi}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Unified Horizontal BO3 Tactical Item Ledger Strip */}
          <div
            data-reveal
            onMouseMove={handleSpotlightPointerMove}
            style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
            className="gld-spotlight-card mt-6 rounded-xl border border-[#e5b84b]/20 bg-[#0b111e] p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#e5b84b]/15">
              <h3 className="gld-font-headline text-lg sm:text-xl font-bold uppercase text-[#f8f5ee]">
                {isEn
                  ? '1v1 Best-Of-3 Duels & 6 Mid-Round Tactical Relics (Keys [6]–[0])'
                  : 'Đấu Đơn 1v1 3 Hiệp (BO3) & 6 Bảo Vật Chiến Thuật Giữa Hiệp (Phím [6]–[0])'}
              </h3>
              <span className="gld-font-telemetry text-xs font-bold text-[#e5b84b]">
                {isEn ? 'MID-ROUND COUNTERPLAY' : 'KHẮC CHẾ GIỮA HIỆP ĐẤU'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 lg:divide-x lg:divide-[#e5b84b]/15">
              {BATTLE_SHOP_ITEMS.map((item, idx) => (
                <div key={item.hotkey} className={idx > 0 ? 'lg:pl-4' : ''}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="gld-kbd-key rounded border border-[#e5b84b]/45 bg-[#070b14] px-1.5 py-0.5 text-[11px] font-bold text-[#e5b84b]">
                      {item.hotkey}
                    </span>
                    <span className="text-[10.5px] font-bold text-[#e5b84b]">
                      {isEn ? item.badgeEn : item.badgeVi}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-[#f8f5ee]">
                    {isEn ? item.nameEn : item.nameVi}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#b7b1a4]">
                    {isEn ? item.descEn : item.descVi}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          6. SECTION 4 (`#arenas`): 11 ICONIC ARENAS WIDESCREEN WORLD ATLAS
          ==================================================================== */}
      <section
        id="arenas"
        className="gld-obsidian-band gld-cv-section relative border-b border-[#e5b84b]/25 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-10 max-w-3xl">
            <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#f8f5ee] sm:text-4xl lg:text-[46px]">
              {isEn
                ? '11 Grand Line Arenas & Spatial Fracture'
                : '11 Vùng Biển Đại Hải Trình & Phá Vỡ Không Gian'}
            </h2>
            <p className="mt-3.5 text-base leading-relaxed text-[#b7b1a4] max-w-[68ch]">
              {isEn
                ? 'Every battlefield features dynamic weather, real-time WebGL2 lighting, sky-fracturing Ultimates, and 360-degree Ring-Out edges.'
                : 'Mỗi sân đấu vận hành thời tiết động, ánh sáng WebGL2 thời gian thực và hiệu ứng nứt vỡ bầu trời hoặc đánh văng Ring-Out khi tung Đại Tuyệt Kỹ.'}
            </p>
          </div>

          <div
            data-reveal
            onMouseMove={handleSpotlightPointerMove}
            className="gld-spotlight-card overflow-hidden rounded-xl border border-[#e5b84b]/30 bg-[#070b14]"
          >
            {/* Widescreen 16:9 Live Selected Arena Showcase Frame */}
            <div className="relative h-72 w-full sm:h-88 lg:h-[420px]">
              <img
                key={activeArena.id}
                src={
                  arenaImgFallback[activeArena.id]
                    ? '/assets/landing/arenas_world_panorama.jpg'
                    : activeArena.mapArtwork
                }
                alt={
                  isEn
                    ? `${activeArena.nameEn} — ${activeArena.regionEn}`
                    : `${activeArena.nameVi} — ${activeArena.regionVi}`
                }
                loading="lazy"
                decoding="async"
                onError={() =>
                  setArenaImgFallback((prev) =>
                    prev[activeArena.id] ? prev : { ...prev, [activeArena.id]: true }
                  )
                }
                className="h-full w-full object-cover object-center transition-opacity duration-300"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(7,11,20,0.18) 0%, rgba(7,11,20,0.52) 52%, rgba(7,11,20,0.98) 100%)',
                }}
              />

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 lg:p-8">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                  <div className="max-w-2xl">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                      <span className="gld-font-telemetry">
                        {isEn ? activeArena.arcOrderEn : activeArena.arcOrder}
                      </span>
                      <span>·</span>
                      <span>{isEn ? activeArena.regionEn : activeArena.regionVi}</span>
                    </div>
                    <h3 className="gld-font-headline mt-1 text-3xl font-bold uppercase text-[#f8f5ee] sm:text-4xl">
                      {isEn ? activeArena.nameEn : activeArena.nameVi}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#f8f5ee]/90">
                      {isEn ? activeArena.loreEn : activeArena.loreVi}
                    </p>
                  </div>

                  {/* Uncropped 3:4 Guardian Portrait + Launch CTA */}
                  <div className="flex items-end gap-3.5 self-start lg:self-end">
                    <div className="w-16 aspect-[3/4] shrink-0 overflow-hidden rounded-lg border border-[#e5b84b]/60 bg-[#050811]">
                      <img
                        src={activeArena.guardianPortrait}
                        alt={isEn ? activeArena.nameEn : activeArena.nameVi}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterGame({ heroId: activeArena.heroId })}
                      className="gld-cta-gold inline-flex items-center gap-2 rounded-lg px-5 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide cursor-pointer"
                    >
                      <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span>
                        {isEn
                          ? `Battle At ${activeArena.nameEn}`
                          : `Quyết Chiến Tại ${activeArena.nameVi}`}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Brass-Divided Telemetry Readout */}
            <div className="grid gap-5 border-t border-[#e5b84b]/20 bg-[#0b111e] p-5 sm:grid-cols-3 sm:divide-x sm:divide-[#e5b84b]/15 sm:p-6">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                  {isEn ? 'Spatial Fracture & Hazards' : 'Tương Tác Phá Vỡ Không Gian'}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#f8f5ee]/90">
                  {isEn ? activeArena.spatialHazardEn : activeArena.spatialHazardVi}
                </p>
              </div>
              <div className="sm:pl-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                  {isEn ? 'Dynamic Weather & WebGL2 Lighting' : 'Thời Tiết & Ánh Sáng WebGL2'}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[#f8f5ee]/90">
                  {isEn ? activeArena.weatherEn : activeArena.weatherVi}
                </p>
              </div>
              <div className="sm:pl-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#e5b84b]">
                  {isEn ? 'Supported Arena Modes' : 'Chế Độ Đấu Trường Hỗ Trợ'}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(isEn ? activeArena.modesEn : activeArena.modesVi).map((m) => (
                    <span
                      key={m}
                      className="rounded border border-[#e5b84b]/35 bg-[#070b14] px-2.5 py-1 text-xs font-bold text-[#f8f5ee]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 11-Arc Visual Artwork Selector Strip */}
            <div className="relative z-10 border-t border-[#e5b84b]/20 bg-[#070b14] p-5 sm:p-6">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {ELEVEN_ARC_ARENAS.map((arena, arenaIdx) => {
                  const isSelected = arena.id === activeArena.id;
                  return (
                    <button
                      key={arena.id}
                      type="button"
                      data-reveal
                      style={{ '--reveal-delay': `${arenaIdx * 35}ms` } as React.CSSProperties}
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => setSelectedArenaId(arena.id)}
                      className={`gld-tactile-btn gld-spotlight-card group overflow-hidden rounded-lg border text-left cursor-pointer ${
                        isSelected
                          ? 'border-[#e5b84b] bg-[#101829] text-[#f8f5ee] shadow-[0_0_18px_rgba(229,184,75,0.28)]'
                          : 'border-[#e5b84b]/18 bg-[#0b111e] text-[#b7b1a4] hover:border-[#e5b84b]/55 hover:text-[#f8f5ee]'
                      }`}
                    >
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#050811]">
                        <img
                          src={
                            arenaImgFallback[arena.id]
                              ? '/assets/landing/arenas_world_panorama.jpg'
                              : arena.mapArtwork
                          }
                          alt={isEn ? arena.nameEn : arena.nameVi}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setArenaImgFallback((prev) =>
                              prev[arena.id] ? prev : { ...prev, [arena.id]: true }
                            )
                          }
                          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#070b14]/85 via-transparent to-transparent" />
                        <span className="gld-font-telemetry absolute left-2 bottom-1 text-[9.5px] font-bold text-[#e5b84b]">
                          {isEn ? arena.arcOrderEn : arena.arcOrder}
                        </span>
                      </div>
                      <div className="relative z-10 px-2.5 py-2">
                        <div className="truncate text-xs font-bold">
                          {isEn ? arena.nameEn : arena.nameVi}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          7. SECTION 5 (`#ranked`): IMPERIAL PARCHMENT EDITORIAL SPREAD (#F4EFE6)
             HARDCORE 6-STAR RANKED ROAD, 2-PHASE MATCH DRAFT & TOP 5 BOUNTY LEDGER
          ==================================================================== */}
      <section id="ranked" className="gld-parchment-section gld-cv-section relative py-20 sm:py-24">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#12100c] sm:text-4xl lg:text-[46px]">
                {isEn
                  ? '6-Star Prestige Road & 2-Phase Match Draft'
                  : 'Tháp Vinh Quang 6 Sao & Draft Chiến Thuật 2 Pha'}
              </h2>
              <p className="mt-3.5 text-base leading-relaxed text-[#3d362b] font-medium max-w-[68ch]">
                {isEn ? (
                  <>
                    Competitive <strong>6★</strong> ladder across <strong>1v1 · 2v2 · 5v5</strong>:
                    claim seats with friends, run the <strong>2-Phase Match Draft</strong>{' '}
                    (Fighter Pick/Ban + Flagship & Form Loadout), earn{' '}
                    <strong>Brave Points (RP)</strong> star shields, and unlock the{' '}
                    <strong className="gld-font-telemetry">100,000,000 ฿</strong> Mastery Sanctum.
                  </>
                ) : (
                  <>
                    Lộ trình leo hạng chuẩn đối kháng <strong>6★</strong> cho cả{' '}
                    <strong>1v1 · 2v2 · 5v5</strong>: ngồi ghế chọn vị trí cùng bạn bè, vào{' '}
                    <strong>Draft 2 Pha</strong> (Cấm/Chọn Tướng + Bỏ Phiếu Kỳ Hạm & Hình Thái),
                    tích lũy <strong>Điểm Bản Lĩnh RP</strong> bảo vệ sao và mở khóa Khu Tinh Luyện{' '}
                    <strong className="gld-font-telemetry">100,000,000 ฿</strong>.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onEnterGame({ openTab: 'RANKED' })}
              className="inline-flex items-center gap-2 self-start rounded-lg border border-[#12100c] bg-[#12100c] px-5 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#e5b84b] hover:bg-[#221e17] transition-colors cursor-pointer shrink-0"
            >
              <Trophy className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>
                {isEn
                  ? 'Enter Seat Lobby & 6★ Ranked'
                  : 'Vào Phòng Ghép Ghế & Leo Hạng 6★'}
              </span>
            </button>
          </div>

          {/* Asymmetric Broadsheet Spread */}
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            {/* LEFT 7 COLS */}
            <div data-reveal className="lg:col-span-7 space-y-8">
              {/* 3 Pillar Rules Separated by Crisp Ink Hairlines */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t-2 border-b border-[#12100c] py-5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#991b1b]">
                    <Star className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>{isEn ? '100 RP = +1 Shard' : '100 RP = +1 Ấn'}</span>
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#3d362b]">
                    {isEn ? (
                      <>
                        Win streaks and Match MVP (+20 RP) fill the{' '}
                        <strong className="gld-font-telemetry">100 RP</strong> gauge to grant a
                        bonus shard. Six shards make a star.
                      </>
                    ) : (
                      <>
                        Chuỗi thắng liên tiếp và MVP Trận Đấu (+20 RP) tích đầy thanh{' '}
                        <strong className="gld-font-telemetry">100 RP</strong> để cộng thêm 1 Ấn.
                        Đủ 6 Ấn là thêm 1 Sao.
                      </>
                    )}
                  </p>
                </div>

                <div className="sm:border-l sm:border-[#12100c]/20 sm:pl-5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#12100c]">
                    <Shield className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>{isEn ? '60 RP = Star Shield' : '60 RP = Khiên Hộ Sao'}</span>
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#3d362b]">
                    {isEn ? (
                      <>
                        At <strong className="gld-font-telemetry">60 RP</strong> or higher, a defeat
                        costs 60 RP instead of shards, so your current star is safe.
                      </>
                    ) : (
                      <>
                        Từ mốc <strong className="gld-font-telemetry">60 RP</strong>, một trận thua
                        chỉ tốn 60 RP thay vì mất Ấn, nên Sao hiện tại được giữ nguyên.
                      </>
                    )}
                  </p>
                </div>

                <div className="sm:border-l sm:border-[#12100c]/20 sm:pl-5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#12100c]">
                    <Users className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>{isEn ? '2-Phase Draft (1v1–5v5)' : 'Draft 2 Pha (1v1–5v5)'}</span>
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#3d362b]">
                    {isEn ? (
                      <>
                        <strong>Phase 1:</strong> Fighter Ban/Pick &amp; Seat Order.{' '}
                        <strong>Phase 2:</strong> Squad Flagship Vote, Pet &amp; Keybind Lock.
                      </>
                    ) : (
                      <>
                        <strong>Pha 1:</strong> Cấm/Chọn Tướng &amp; thứ tự ghế.{' '}
                        <strong>Pha 2:</strong> Bỏ phiếu Kỳ Hạm, Thú Cưng &amp; khóa bộ phím.
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Road of ranks */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-2.5 border-b-2 border-[#12100c]">
                  <h3 className="gld-font-headline text-xl font-bold uppercase text-[#12100c]">
                    {isEn ? 'The Road Of Ranks' : 'Lộ Trình Thăng Hạng'}
                  </h3>
                  <span className="text-xs font-bold text-[#991b1b]">
                    {isEn
                      ? `${DIVISIONS_PER_TIER} steps per rank, ${STARS_PER_DIVISION} stars per step`
                      : `Mỗi hạng ${DIVISIONS_PER_TIER} bậc, mỗi bậc ${STARS_PER_DIVISION} sao`}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {RANK_ROAD.map((row) => (
                    <div
                      key={row.nameVi}
                      className="flex items-center gap-3 border-b border-[#12100c]/18 py-2"
                    >
                      <span className="flex w-[126px] shrink-0 items-center justify-center rounded bg-[#12100c] px-1.5 py-1">
                        {row.looks.map((look) => (
                          <img
                            key={look}
                            src={rankBadgeSrc(look)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-[38px] w-[38px]"
                          />
                        ))}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-extrabold text-[#12100c]">
                          {isEn ? row.nameEn : row.nameVi}
                        </span>
                        <span className="block text-xs font-semibold text-[#574c3b]">
                          {isEn ? row.subEn : row.subVi}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 100,000,000 Beri Mastery Dual-Branch Editorial Split */}
              <div className="border-t-2 border-[#12100c] pt-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="gld-font-headline text-xl font-bold uppercase text-[#12100c]">
                    {isEn
                      ? 'Mastery Sanctum Unlocked At 100,000,000 ฿'
                      : 'Khu Tinh Luyện Mở Khóa Tại Mốc 100,000,000 ฿'}
                  </h3>
                  <span className="gld-font-telemetry text-xs font-extrabold text-[#574c3b]">
                    {isEn ? '2 ENDGAME BREAKTHROUGH PATHS' : '2 NHÁNH ĐỘT PHÁ CUỐI TRẬN'}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#991b1b]">
                      {isEn
                        ? 'Path 1 · Devil Fruit & Homies Awakening'
                        : 'Nhánh 1 · Thức Tỉnh Trái Ác Quỷ & Homies'}
                    </div>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#3d362b]">
                      {isEn ? (
                        <>
                          For <strong>Luffy Nika, Loki Elbaf, Big Mom, Kaido, Katakuri, Sengoku, Enel</strong>:
                          extends SSS+ form duration and amplifies 3D companion damage.
                        </>
                      ) : (
                        <>
                          Dành cho <strong>Luffy Nika, Loki Elbaf, Big Mom, Kaido, Katakuri, Sengoku, Enel</strong>:
                          kéo dài thời gian duy trì hình thái SSS+ và tăng sát thương thực thể 3D.
                        </>
                      )}
                    </p>
                  </div>
                  <div className="sm:border-l sm:border-[#12100c]/20 sm:pl-6">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#12100c]">
                      {isEn
                        ? 'Path 2 · Pure Tri-Color Haki Mastery'
                        : 'Nhánh 2 · Tinh Thông Tam Sắc Haki Thuần Khiết'}
                    </div>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed text-[#3d362b]">
                      {isEn ? (
                        <>
                          For <strong>Gol D. Roger, Shanks, Rayleigh, Garp, Zoro, Sanji</strong>:
                          coats strikes in armor-piercing black Conqueror lightning and boosts counter crits.
                        </>
                      ) : (
                        <>
                          Dành cho <strong>Gol D. Roger, Shanks, Rayleigh, Garp, Zoro, Sanji</strong>:
                          bọc chớp đen Bá Vương xuyên giáp và khuếch đại sát thương phản kích chí mạng.
                        </>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT 5 COLS: Marine HQ Top 5 Live Wanted Captains Registry */}
            <div
              data-reveal
              style={{ '--reveal-delay': '90ms' } as React.CSSProperties}
              className="gld-parchment-ledger rounded-xl p-5 sm:p-6 lg:col-span-5"
            >
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#12100c] pb-3.5">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#991b1b]">
                    MARINE HQ · TOP BOUNTY REGISTRY
                  </div>
                  <h3 className="gld-font-headline text-2xl font-bold uppercase text-[#12100c]">
                    {isEn
                      ? 'Top 5 Highest Wanted Captains'
                      : 'Top 5 Thuyền Trưởng Truy Nã Cao Nhất'}
                  </h3>
                </div>
                <span className="rounded bg-[#12100c] px-2.5 py-1 text-[10.5px] font-bold text-[#e5b84b]">
                  {stats.isLive
                    ? isEn
                      ? 'LIVE'
                      : 'TRỰC TUYẾN'
                    : isEn
                      ? 'HALL OF FAME'
                      : 'BẢNG VÀNG'}
                </span>
              </div>

              <div className="divide-y divide-[#12100c]/18">
                {stats.topCaptains.length === 0 && (
                  <p className="py-6 text-sm font-semibold text-[#574c3b]">
                    {isEn
                      ? 'Nobody is on the board yet. Win a ranked match and be the first.'
                      : 'Chưa có ai ghi danh. Thắng một trận Đấu Hạng để là người đầu tiên.'}
                  </p>
                )}
                {stats.topCaptains.map((cap, idx) => (
                  <div
                    key={`${cap.username}-${idx}`}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`gld-font-telemetry flex h-7 w-7 shrink-0 items-center justify-center rounded text-xs font-black ${
                          idx === 0
                            ? 'bg-[#e5b84b] text-[#12100c] border border-[#12100c]'
                            : 'bg-[#12100c] text-[#f8f5ee]'
                        }`}
                      >
                        #{cap.rank}
                      </span>

                      <div className="w-11 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#12100c] bg-[#070b14]">
                        <img
                          src={cap.portrait}
                          alt={cap.username}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-[#12100c]">
                            {cap.username}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#574c3b]">
                          {cap.ladder && (
                            <span className="shrink-0 rounded bg-[#12100c] p-0.5">
                              <img src={rankBadgeSrc(cap.ladder.look)} alt="" loading="lazy" decoding="async" className="h-6 w-6" />
                            </span>
                          )}
                          <span className="truncate">
                            {cap.ladder?.name ?? cap.rankTier} · {cap.wins} {isEn ? 'Wins' : 'Thắng'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-bold uppercase text-[#574c3b]">WANTED</div>
                      <div className="gld-font-telemetry text-xs sm:text-sm font-extrabold text-[#991b1b]">
                        {formatBeri(cap.bounty)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t-2 border-[#12100c] pt-4">
                <div className="flex items-center justify-between text-xs font-bold text-[#12100c]">
                  <span>
                    {isEn ? 'Rookie Starting Bounty:' : 'Mức Truy Nã Khởi Điểm Tân Thủ:'}
                  </span>
                  <span className="gld-font-telemetry text-sm font-extrabold">1,000,000 ฿</span>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterGame({ openTab: 'RANKED' })}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#d93829] px-4 py-3.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#f8f5ee] hover:bg-[#c22e20] transition-colors cursor-pointer"
                >
                  <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>
                    {isEn
                      ? 'Challenge Ranked & Claim The Ledger'
                      : 'Thách Đấu Xếp Hạng & Ghi Danh Bảng Vàng'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          8. SECTION 6 (`#poster`): PERSONAL 1,000,000 BERI WANTED POSTER FORGER
          ==================================================================== */}
      <section
        id="poster"
        className="gld-abyss-section gld-cv-section relative border-b border-[#e5b84b]/25 py-20 sm:py-24"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-10 max-w-3xl">
            <h2 className="gld-font-headline text-3xl font-bold uppercase leading-[1.06] text-[#f8f5ee] sm:text-4xl lg:text-[46px]">
              {isEn
                ? 'Forge Your 1,000,000 ฿ Wanted Poster & Set Sail'
                : 'Khắc Lệnh Truy Nã 1,000,000 ฿ & Căng Buồm Ra Khơi'}
            </h2>
            <p className="mt-3.5 text-base leading-relaxed text-[#b7b1a4] max-w-[66ch]">
              {isEn
                ? 'Create an official Marine HQ Wanted Poster bearing your callsign and sail straight into 3D arenas aboard the free Going Merry.'
                : 'Tạo tờ lệnh truy nã mang tên riêng của bạn theo chuẩn Tổng Bộ Hải Quân và bước thẳng vào Đại Hải Trình 3D cùng thuyền Going Merry miễn phí.'}
            </p>
          </div>

          <div data-reveal>
            <InteractiveWantedPosterForger
              lang={lang}
              onLaunchWithCaptainName={handleLaunchWithCaptainName}
            />
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          8B. QUICK-ACCESS GAME GUIDE, CONTROLS & TRUST POLICY HUB
          ==================================================================== */}
      <section
        aria-label={isEn ? 'Game Guide and Official Policies' : 'Cẩm Nang & Chính Sách Chính Thức'}
        className="gld-obsidian-band gld-cv-section relative border-b border-[#e5b84b]/20 py-14 sm:py-16"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div data-reveal className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="gld-font-telemetry text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#e5b84b]">
                {isEn ? 'OFFICIAL CODEX & PLAYER TRUST CENTER' : 'CẨM NANG CHIẾN THUẬT & CHÍNH SÁCH MINH BẠCH'}
              </div>
              <h2 className="mt-1.5 gld-font-headline text-2xl sm:text-3xl font-bold uppercase text-[#f8f5ee]">
                {isEn
                  ? 'Master The Grand Line & Review Our Official Policies'
                  : 'Làm Chủ Đại Hải Trình & Tra Cứu Quy Chuẩn Chính Thức'}
              </h2>
            </div>
            <a
              href={getDocsPathForSection('guide')}
              onClick={(e) => handleOpenDocsClick(e, 'guide')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/40 bg-[#070b14] px-3.5 py-2 text-xs font-bold text-[#e5b84b] hover:border-[#e5b84b] hover:bg-[#101829] transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span>{isEn ? 'Open Full Codex Portal' : 'Mở Toàn Bộ Cẩm Nang'}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <a
              href={getDocsPathForSection('guide')}
              data-testid="landing-quick-guide-card"
              data-reveal
              style={{ '--reveal-delay': '0ms' } as React.CSSProperties}
              onMouseMove={handleSpotlightPointerMove}
              onClick={(e) => handleOpenDocsClick(e, 'guide')}
              className="gld-docs-card gld-docs-card-interactive gld-spotlight-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/35 bg-[#101829] text-[#e5b84b]">
                    <BookOpen className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="gld-kbd-key text-[10.5px] font-bold text-[#8a8477]">/guide</span>
                </div>
                <h3 className="mt-4 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee] group-hover:text-[#e5b84b] transition-colors">
                  {isEn ? 'Combat & Awakening Guide' : 'Hướng Dẫn Chiến Đấu & Haki'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b7b1a4]">
                  {isEn
                    ? '60s WebGL2 quickstart, 43 canon heroes, 103+ 3D outfits, URF Hyper Haki, 8-Island Saga, 4 Raid Bosses & 8 Pirate Ships.'
                    : 'Bắt đầu trong 60 giây, 43 đấu sĩ, 103+ trang phục 3D, URF Vô Cực, Chiến Dịch 8 Đảo, 4 Boss Tứ Hoàng & 8 Kỳ Hạm.'}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#e5b84b]">
                <span>{isEn ? 'Read Guide' : 'Xem Hướng Dẫn'}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>

            <a
              href={getDocsPathForSection('controls')}
              data-testid="landing-quick-controls-card"
              data-reveal
              style={{ '--reveal-delay': '60ms' } as React.CSSProperties}
              onMouseMove={handleSpotlightPointerMove}
              onClick={(e) => handleOpenDocsClick(e, 'controls')}
              className="gld-docs-card gld-docs-card-interactive gld-spotlight-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/35 bg-[#101829] text-[#e5b84b]">
                    <Keyboard className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="gld-kbd-key text-[10.5px] font-bold text-[#8a8477]">/controls</span>
                </div>
                <h3 className="mt-4 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee] group-hover:text-[#e5b84b] transition-colors">
                  {isEn ? 'Controls, Tag & Combos' : 'Bản Đồ Phím & Combo'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b7b1a4]">
                  {fillKeys(
                    isEn
                      ? 'Interactive P1 & P2 local keycaps, [{tag}]/[{tag_alt}] Tag-Switch, [{kenbunshoku}] Observation QTE Dodge, [{skill1}+{skill2}+{ult}] Team Ult & [F9] Video Capture.'
                      : 'Bản đồ phím P1 & P2 trực quan, đổi tướng [{tag}]/[{tag_alt}], né Haki Quan Sát [{kenbunshoku}], Hợp Kích [{skill1}+{skill2}+{ult}] & quay clip [F9].',
                    isEn,
                    undefined,
                    false
                  )}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#e5b84b]">
                <span>{isEn ? 'View Keybinds' : 'Tra Cứu Phím'}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>

            <a
              href={getDocsPathForSection('fair-play')}
              data-testid="landing-quick-fairplay-card"
              data-reveal
              style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
              onMouseMove={handleSpotlightPointerMove}
              onClick={(e) => handleOpenDocsClick(e, 'fair-play')}
              className="gld-docs-card gld-docs-card-interactive gld-spotlight-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/35 bg-[#101829] text-[#e5b84b]">
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="gld-kbd-key text-[10.5px] font-bold text-[#8a8477]">/fair-play</span>
                </div>
                <h3 className="mt-4 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee] group-hover:text-[#e5b84b] transition-colors">
                  {isEn ? 'Ranked & Fair Play Rules' : 'Đấu Hạng & Chống Gian Lận'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b7b1a4]">
                  {isEn
                    ? '2-Phase 20s Ship Draft, 2,250 HP Ranked normalization, 15s disconnect forfeit rule, and 4-tier anti-cheat enforcement.'
                    : 'Bầu chọn Chiến Hạm 20s, chuẩn hóa 2,250 HP không Pay-to-Win, luật xử thua 15s và khung phạt gian lận 4 cấp.'}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#e5b84b]">
                <span>{isEn ? 'Fair Play Seal' : 'Xem Chính Sách'}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>

            <a
              href={getDocsPathForSection('refund')}
              data-testid="landing-quick-policies-card"
              data-reveal
              style={{ '--reveal-delay': '180ms' } as React.CSSProperties}
              onMouseMove={handleSpotlightPointerMove}
              onClick={(e) => handleOpenDocsClick(e, 'refund')}
              className="gld-docs-card gld-docs-card-interactive gld-spotlight-card group flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/35 bg-[#101829] text-[#e5b84b]">
                    <CreditCard className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="gld-kbd-key text-[10.5px] font-bold text-[#8a8477]">/refund</span>
                </div>
                <h3 className="mt-4 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee] group-hover:text-[#e5b84b] transition-colors">
                  {isEn ? 'Privacy, Terms & Billing' : 'Bảo Mật, Điều Khoản & Nạp'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b7b1a4]">
                  {isEn
                    ? 'PayPal (USD) & VietQR/MB Bank (VND) instant fulfillment, 7-day refund guarantee, Privacy Policy & Support FAQ.'
                    : 'Thanh toán PayPal (USD) & VietQR/MB Bank (VND) tự động, cam kết hoàn tiền 7 ngày, Bảo mật & FAQ hỗ trợ.'}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#e5b84b]">
                <span>{isEn ? 'View Policies' : 'Xem Pháp Lý'}</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </a>
          </div>
        </div>
      </section>

      <AuroraHorizonDivider />

      {/* ====================================================================
          9. ARCHITECTURAL STUDIO FOOTER & MONUMENTAL CLOSING WORDMARK
          ==================================================================== */}
      <footer className="gld-cv-section bg-[#050810] pt-16 pb-12 text-[#b7b1a4]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          {/* Final Conversion Bar */}
          <div data-reveal className="mb-12 flex flex-col items-start justify-between gap-6 border-b border-[#e5b84b]/20 pb-12 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <h3 className="gld-font-headline text-2xl sm:text-4xl font-bold uppercase text-[#f8f5ee] leading-tight">
                {isEn
                  ? 'Ready To Become The Next Pirate King?'
                  : 'Sẵn Sàng Trở Thành Tân Vua Hải Tặc Tiếp Theo?'}
              </h3>
              <p className="mt-2 text-sm sm:text-base text-[#b7b1a4]">
                {isEn
                  ? 'Battle live at 60 FPS across Chrome, Edge, Safari & mobile browsers — zero download, 100% Cloud progression.'
                  : 'Vào trận trực tiếp ở 60 FPS trên Chrome, Edge, Safari & Cốc Cốc — không tải bộ cài, bảo toàn 100% tiến trình trên Đám Mây.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onEnterGame()}
                className="gld-cta-gold inline-flex items-center justify-center gap-2 rounded-lg px-6 py-4 text-sm font-extrabold uppercase tracking-wide cursor-pointer"
              >
                <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>
                  {isEn
                    ? 'Play Now In Browser — Zero Install'
                    : 'Chơi Ngay Trên Trình Duyệt — Không Cần Cài Đặt'}
                </span>
              </button>
              <button
                type="button"
                onClick={openRegisterFlow}
                className="gld-cta-crimson inline-flex items-center justify-center gap-2 rounded-lg px-5 py-4 text-sm font-bold cursor-pointer"
              >
                <Anchor className="h-4 w-4 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
                <span>
                  {isEn
                    ? 'Register For Free Going Merry & Luffy'
                    : 'Đăng Ký Nhận Ngay Going Merry & Luffy'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <BrandTitleLogo className="h-14 w-auto max-w-[260px] object-contain object-left mb-2" />
              <div className="flex items-center gap-2.5 text-[#f8f5ee]">
                <BrandEmblem className="h-7 w-7 shrink-0 object-contain" />
                <span className="gld-font-headline text-lg font-bold uppercase tracking-wide">
                  GRAND BATTLE GROUNDS
                </span>
              </div>
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#b7b1a4] max-w-[54ch]">
                {isEn
                  ? 'Multi-form 3D browser anime arena fighter featuring 43 canon fighters, 103+ 3D outfits, 8 100%-Rage flagships, and 11 WebGL2 arenas.'
                  : 'Tựa game đối kháng hải tặc 3D đa hình thái trên trình duyệt quy tụ 43 Đấu Sĩ nguyên tác, 103+ trang phục 3D, 8 Kỳ Hạm 100% Nộ và 11 Vùng Biển WebGL2.'}
              </p>
              <div className="mt-3 gld-font-telemetry text-xs font-bold text-[#e5b84b]">
                {isEn ? 'Official Server:' : 'Máy chủ chính thức:'} https://{stats.domain}
              </div>
              <div className="mt-1 text-xs text-[#8a8477]">
                {isEn ? 'Player Support:' : 'Hỗ trợ người chơi:'}{' '}
                <a
                  href="mailto:support@grandbattlegrounds.com"
                  className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                >
                  support@grandbattlegrounds.com
                </a>
              </div>
            </div>

            <div className="lg:col-span-3">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                <Keyboard className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                <span>{isEn ? 'Combat Controls' : 'Phím Điều Khiển Chiến Đấu'}</span>
              </h4>
              <div className="mt-3 divide-y divide-[#e5b84b]/12 text-xs">
                <div className="flex items-center justify-between py-1.5">
                  <span>{isEn ? 'Move / Jump' : 'Di chuyển / Bật nhảy'}</span>
                  <span className="gld-kbd-key font-bold text-[#f8f5ee]">WASD / Space</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span>{isEn ? 'Attack / Guard Break' : 'Đánh thường / Phá giáp'}</span>
                  <span className="gld-kbd-key font-bold text-[#f8f5ee]">J / L</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span>{isEn ? 'Skills & Combined Ult' : 'Kỹ năng & Hợp kích'}</span>
                  <span className="gld-kbd-key font-bold text-[#e5b84b]">U / I / O</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span>{isEn ? 'Tag-Switch & Assist' : 'Đổi tướng & Hỗ trợ'}</span>
                  <span className="gld-kbd-key font-bold text-[#f8f5ee]">V · Q · C</span>
                </div>
              </div>
              <a
                href={getDocsPathForSection('controls')}
                onClick={(e) => handleOpenDocsClick(e, 'controls')}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#e5b84b] hover:underline"
              >
                <span>{isEn ? 'Full Controls & P2 Keybinds →' : 'Xem toàn bộ phím P1 & P2 →'}</span>
              </a>
            </div>

            <div className="lg:col-span-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                <Compass className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                <span>{isEn ? 'Portal Directory' : 'Mục Lục Trang Chủ'}</span>
              </h4>
              <ul className="mt-3 space-y-1.5 text-xs">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="text-[#b7b1a4] hover:text-[#e5b84b] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#f8f5ee]">
                <BookOpen className="h-4 w-4 text-[#e5b84b]" strokeWidth={1.5} />
                <span>{isEn ? 'Guide & Support' : 'Hướng Dẫn & Hỗ Trợ'}</span>
              </h4>
              <ul className="mt-3 space-y-1.5 text-xs">
                <li>
                  <a
                    href={getDocsPathForSection('guide')}
                    onClick={(e) => handleOpenDocsClick(e, 'guide')}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                  >
                    <span>{isEn ? 'Game Guide' : 'Hướng Dẫn Chiến Đấu'}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={getDocsPathForSection('controls')}
                    onClick={(e) => handleOpenDocsClick(e, 'controls')}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                  >
                    <span>{isEn ? 'Controls & Combos' : 'Bàn Phím & Combo'}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={getDocsPathForSection('ranked')}
                    onClick={(e) => handleOpenDocsClick(e, 'ranked')}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                  >
                    <span>{isEn ? 'Ranked & Ship Draft' : 'Đấu Hạng & Chọn Thuyền'}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={getDocsPathForSection('fair-play')}
                    onClick={(e) => handleOpenDocsClick(e, 'fair-play')}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                  >
                    <span>{isEn ? 'Ranked & Fair Play' : 'Công Bằng & Chống Gian Lận'}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={getDocsPathForSection('faq')}
                    onClick={(e) => handleOpenDocsClick(e, 'faq')}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-[#e5b84b]/80 shrink-0" strokeWidth={1.5} />
                    <span>{isEn ? 'FAQ & Support' : 'FAQ & Hỗ Trợ'}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Dedicated Legal & Policies Bar */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e5b84b]/18 bg-[#090e1a] px-4 py-3.5 text-xs">
            <div className="flex items-center gap-2 font-extrabold uppercase tracking-wider text-[#f8f5ee]">
              <FileText className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
              <span>{isEn ? 'Legal & Policies' : 'Chính Sách & Pháp Lý'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a
                href={getDocsPathForSection('privacy')}
                data-testid="landing-footer-privacy"
                onClick={(e) => handleOpenDocsClick(e, 'privacy')}
                className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
              >
                {isEn ? 'Privacy Policy' : 'Chính Sách Bảo Mật'}
              </a>
              <a
                href={getDocsPathForSection('terms')}
                data-testid="landing-footer-terms"
                onClick={(e) => handleOpenDocsClick(e, 'terms')}
                className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
              >
                {isEn ? 'Terms of Service' : 'Điều Khoản Sử Dụng'}
              </a>
              <a
                href={getDocsPathForSection('fair-play')}
                data-testid="landing-footer-fair-play"
                onClick={(e) => handleOpenDocsClick(e, 'fair-play')}
                className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
              >
                {isEn ? 'Fair Play & Anti-Cheat' : 'Công Bằng & Chống Gian Lận'}
              </a>
              <a
                href={getDocsPathForSection('refund')}
                data-testid="landing-footer-refund"
                onClick={(e) => handleOpenDocsClick(e, 'refund')}
                className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
              >
                {isEn ? 'Payment & Refund Policy' : 'Thanh Toán & Hoàn Tiền'}
              </a>
              <a
                href={getDocsPathForSection('faq')}
                data-testid="landing-footer-support"
                onClick={(e) => handleOpenDocsClick(e, 'faq')}
                className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
              >
                {isEn ? 'FAQ & Support' : 'FAQ & Hỗ Trợ'}
              </a>
            </div>
          </div>

          {/* Monumental Full-Width Studio Closing Wordmark */}
          <div className="mt-12 border-t border-[#e5b84b]/15 pt-8">
            <div
              aria-hidden="true"
              className="gld-font-headline select-none text-center text-[10vw] sm:text-[9vw] lg:text-[104px] font-bold uppercase leading-[0.88] tracking-tight text-[#f8f5ee]/[0.06]"
            >
              GRAND BATTLE GROUNDS
            </div>

            <div className="mt-6 flex flex-col items-center justify-between gap-3 text-xs text-[#8a8477] sm:flex-row">
              <span>
                © {new Date().getFullYear()} GRAND BATTLE GROUNDS · Official Browser 3D Anime Arena Fighter.
              </span>
              <div className="flex flex-wrap items-center justify-center gap-5">
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('LOGIN')}
                    className="inline-flex items-center gap-1.5 text-[#f8f5ee] hover:text-[#e5b84b] font-semibold cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.5} />
                    <span>{isEn ? 'Account Portal' : 'Cổng Tài Khoản'}</span>
                  </button>
                )}
                {onOpenAdmin && (
                  <button
                    type="button"
                    data-testid="landing-admin-link"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 text-[#b7b1a4] hover:text-[#e5b84b] font-semibold cursor-pointer"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{isEn ? 'Admin' : 'Quản Trị'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </footer>
      </div>

      {/* Full-Page 60 FPS Grand Line Atmospheric Particle Canvas, Weather Mode Switcher & Lobby BGM */}
      <GrandLineAtmosphereCanvas />
      <div className="fixed bottom-3 right-2 z-40 flex flex-col items-end gap-2">
        <AtmosphereMoodSwitcher isEn={isEn} variant="menu" />
        <LobbyMusicToggle lang={isEn ? 'en' : 'vi'} round />
      </div>
    </div>
  );
};

export default OfficialLandingPage;
