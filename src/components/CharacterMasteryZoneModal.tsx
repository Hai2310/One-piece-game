import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gem,
  Lock,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  TrendingUp,
  Unlock,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AWAKEN_TIER_COSTS,
  FIGHTER_CATALOG,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import { ROSTER_FORM_CARDS_CATALOG } from '../../shared/masteryAndFormsCatalog';
import { formatBountyCompact } from '../../shared/combatConstants';
import type { Gear4SubMode } from '../game/types';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { AnimeDevilFruitSvg } from './AnimeDevilFruitSvg';
import { DevilFruit3DViewer } from './DevilFruit3DViewer';
import { useI18n } from '../i18n';
import { getLocalizedFighterName, getLocalizedServerNotice } from '../i18n/catalogLocalization';
import { toast } from 'sonner';
import { fireJackpotConfetti, firePirateCelebration } from '../utils/celebrationFx';

export const MASTERY_UNLOCK_BOUNTY_BERI = 100_000_000;
export const MAX_CHARACTER_MASTERY_LEVEL = 10;

export type MasteryPathKind = 'DEVIL_FRUIT' | 'HAKI';

export interface RosterTransformationFormEntry {
  id: string;
  baseId: FighterId;
  formPortraitId: string;
  formTierIndex: number;
  subMode?: Gear4SubMode;
  requiredAwakenTier: number;
  tier: ExcitementTier;
  displayNameVi: string;
  displayNameEn: string;
  formSubtitleVi: string;
  formSubtitleEn: string;
  accentHex: string;
  fallbackUpgradeGold: number;
  fallbackUpgradeKC: number;
}

/**
 * Complete Anime-Accurate Transformation Form Cards for the Fighter Roster (`FIGHTERS` gallery).
 * Derived directly from `ROSTER_FORM_CARDS_CATALOG` so all 42 Base Heroes and their 63 Awakened Forms
 * (including Pre-TS vs Post-TS Luffy, Kaido Dragon -> Hybrid -> Flame Dragon, Smoker, Rayleigh, and Pre-TS Straw Hats)
 * stay 100% synchronized between Client UI and Authoritative Server!
 */
export const ROSTER_TRANSFORMATION_FORMS: readonly RosterTransformationFormEntry[] =
  ROSTER_FORM_CARDS_CATALOG.map((card) => ({
    id: card.formId,
    baseId: card.baseFighterId,
    formPortraitId: card.formId,
    formTierIndex: card.formTierIndex,
    subMode: card.subMode,
    requiredAwakenTier: card.requiredUnlockedAwakenTier,
    tier: card.tier,
    displayNameVi: card.displayNameVi,
    displayNameEn: card.displayNameEn,
    formSubtitleVi: card.formSubtitleVi,
    formSubtitleEn: card.formSubtitleEn,
    accentHex: card.accentColor,
    fallbackUpgradeGold: card.upgradeGoldCost,
    fallbackUpgradeKC: card.upgradeDiamondCost,
  }));

export function resolveFormUpgradeCost(form: RosterTransformationFormEntry): {
  gold: number;
  diamonds: number;
} {
  const tierKey = Math.max(2, Math.min(5, form.requiredAwakenTier));
  const catalogCost = AWAKEN_TIER_COSTS[tierKey];
  if (catalogCost) {
    return {
      gold: catalogCost.gold,
      diamonds: catalogCost.diamonds,
    };
  }
  return {
    gold: form.fallbackUpgradeGold,
    diamonds: form.fallbackUpgradeKC,
  };
}

export interface CharacterMasteryDefinition {
  fighterId: FighterId;
  path: MasteryPathKind;
  powerNameVi: string;
  powerNameEn: string;
  classificationVi: string;
  classificationEn: string;
  loreVi: string;
  loreEn: string;
  accentHex: string;
  secondaryHex: string;
  milestones: {
    lv3Vi: string;
    lv3En: string;
    lv6Vi: string;
    lv6En: string;
    lv10Vi: string;
    lv10En: string;
  };
}

/**
 * 100% Canon One Piece Split across all 42 Playable Characters:
 * - 27 Devil Fruit Users -> Upgrade Devil Fruit Awakening Mode (`DEVIL_FRUIT`)
 * - 15 Non-Devil-Fruit Fighters -> Upgrade Three-Color Haki / Cyborg & Navigator Mastery (`HAKI`)
 */
export const CHARACTER_MASTERY_CATALOG: Record<FighterId, CharacterMasteryDefinition> = {
  // ==================== 27 HỆ TRÁI ÁC QUỶ (DEVIL FRUIT AWAKENING) ====================
  luffy: {
    fighterId: 'luffy',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Gomu Gomu no Mi (Đông Hải & Enies Lobby)',
    powerNameEn: 'Gomu Gomu no Mi (East Blue & Enies Lobby)',
    classificationVi: 'Hệ Paramecia · Huyết Tốc Gear 2 & Cốt Khí Gear 3',
    classificationEn: 'Rubber Paramecia · Gear 2 Soru & Gear 3 Bone Balloon',
    loreVi:
      'Đẩy độ đàn hồi cơ thể cao su lên cực hạn tại Enies Lobby, bơm máu tốc độ siêu thanh Gear 2 và thổi phồng xương cốt khổng lồ Gear 3 đập nát Thiết Khối.',
    loreEn:
      'Pushes rubber elasticity to the limit at Enies Lobby, igniting sonic Gear 2 blood-pump speed and colossal Gear 3 Bone Balloon blows.',
    accentHex: '#fbbf24',
    secondaryHex: '#fb7185',
    milestones: {
      lv3Vi: 'Cấp 3 · Huyết Áp Gear 2 Bốc Khói: Tăng tốc độ lướt Soru & sát thương Jet Gatling EX.',
      lv3En: 'Lv.3 · Gear 2 Steam Pulse: Boosts Soru dash speed & Jet Gatling EX damage.',
      lv6Vi: 'Cấp 6 · Cốt Khí Gear 3 Phá Thành: Tăng mạnh lực phá khiên Gigant Pistol & giáp đứng vững.',
      lv6En: 'Lv.6 · Gear 3 Bone Balloon: Amplifies guard break & poise in Gear 3.',
      lv10Vi: 'Cấp 10 · Siêu Tân Tinh 300 Triệu Beri: Tối đa hóa ST Kỹ Năng & tốc hồi Nộ Enies Lobby!',
      lv10En: 'Lv.10 · Enies Lobby Straw Hat Apex: Unlocks maximum Gear 2 & Gear 3 power!',
    },
  },
  luffy_post_ts: {
    fighterId: 'luffy_post_ts',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hito Hito no Mi, Model: Nika',
    powerNameEn: 'Hito Hito no Mi, Model: Nika',
    classificationVi: 'Zoan Thần Thoại · Thần Mặt Trời Giải Phóng',
    classificationEn: 'Mythical Zoan · Warrior of Liberation',
    loreVi:
      'Đánh thức nhịp trống giải phóng Nika, biến mọi địa hình xung quanh thành cao su đàn hồi tự do và cường hóa cực đại sức công phá từ Red Hawk, Gear 4 tới Bajrang Gun.',
    loreEn:
      'Awakens the Drums of Liberation, rubberizing the battlefield and amplifying elastic force across Gear 4 and Gear 5 Sun God Nika.',
    accentHex: '#fef08a',
    secondaryHex: '#f43f5e',
    milestones: {
      lv3Vi: 'Cấp 3 · Hỏa Quyền Kế Thừa Red Hawk: Tăng tốc độ hồi chiêu & sát thương đòn EX.',
      lv3En: 'Lv.3 · Red Hawk Pulse: Boosts EX damage & elastic Haki mobility.',
      lv6Vi: 'Cấp 6 · Đồng Hóa Mặt Đất Tự Do: Tăng mạnh xuyên giáp & kháng khống chế khi bật Gear 4/5.',
      lv6En: 'Lv.6 · Rubberized Domain: Amplifies guard break & resilience in Gear 4 & 5.',
      lv10Vi: 'Cấp 10 · Thần Mặt Trời Nika Toàn Năng: Bùng nổ tối đa ST Kỹ Năng & tốc hồi Nộ chiến trường!',
      lv10En: 'Lv.10 · Sun God Nika Apex: Unlocks maximum Devil Fruit skill power & Rage surge!',
    },
  },
  kaido: {
    fighterId: 'kaido',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Uo Uo no Mi, Model: Seiryu',
    powerNameEn: 'Uo Uo no Mi, Model: Seiryu',
    classificationVi: 'Zoan Thần Thoại · Thanh Long Thần Thú',
    classificationEn: 'Mythical Zoan · Azure Dragon',
    loreVi:
      'Tinh luyện vảy rồng Thanh Long bất hoại, triệu hồi Diễm Vân nâng cả đảo Quỷ và nung chảy không gian bằng hơi thở Hỏa Long Đại Cự.',
    loreEn:
      'Tempers impenetrable Azure Dragon scales, Flame Clouds, and world-scorching Kaen Daiko breath.',
    accentHex: '#a855f7',
    secondaryHex: '#38bdf8',
    milestones: {
      lv3Vi: 'Cấp 3 · Long Lân Hộ Thể: Gia tăng giáp vảy rồng & uy lực Lôi Minh Bát Quái.',
      lv3En: 'Lv.3 · Dragon Scale Aegis: Increases armor & Thunder Bagua impact.',
      lv6Vi: 'Cấp 6 · Diễm Vân Cuồng Phong: Cường hóa sát thương diện rộng Bolo Breath & Kaifu.',
      lv6En: 'Lv.6 · Flame Cloud Tempest: Boosts AoE thermal & wind-scythe damage.',
      lv10Vi: 'Cấp 10 · Hỏa Long Đại Cự Diệt Thế: Đạt đỉnh cao công thủ Sinh Vật Mạnh Nhất Thế Giới!',
      lv10En: 'Lv.10 · Flame Dragon Torch Sovereign: Peak Mythical Zoan offense & defense!',
    },
  },
  lucci_cp0: {
    fighterId: 'lucci_cp0',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Neko Neko no Mi: Báo Đốm Thức Tỉnh',
    powerNameEn: 'Neko Neko no Mi: Model Leopard (Awakened)',
    classificationVi: 'Hệ Zoan Ăn Thịt Thức Tỉnh · Điệp Viên Tối Thượng CP0',
    classificationEn: 'Awakened Carnivorous Zoan · Supreme CP0 Assassin',
    loreVi:
      'Thiên tài Lục Thức của CP0 thức tỉnh trái Báo Đốm với khăn mây lửa đen Hagoromo, tốc độ Soru cực hạn và xung kích Lục Vương Thương Rokuogan.',
    loreEn:
      'CP0 Rokushiki prodigy who awakened the Leopard Zoan with a swirling black-flame Hagoromo scarf, extreme Soru speed, and Rokuogan shockwaves.',
    accentHex: '#a855f7',
    secondaryHex: '#f59e0b',
    milestones: {
      lv3Vi: 'Cấp 3 · Tinh Thông Lục Thức: Tăng tốc độ Soru & sát thương Chỉ Thương Shigan.',
      lv3En: 'Lv.3 · Rokushiki Mastery: Boosts Soru speed & Shigan piercing damage.',
      lv6Vi: 'Cấp 6 · Bản Năng Báo Đốm Hybrid: Tăng tỷ lệ chí mạng và tầm Lam Cước Rankyaku.',
      lv6En: 'Lv.6 · Leopard Hybrid Instinct: Boosts critical rate & Rankyaku range.',
      lv10Vi: 'Cấp 10 · Thức Tỉnh Hắc Hỏa Hagoromo: Rokuogan phá giáp tuyệt đối kèm sét tím-đỏ.',
      lv10En: 'Lv.10 · Black-Flame Awakening: Rokuogan shatters guard with violet-crimson lightning.',
    },
  },
  loki_elbaf: {
    fighterId: 'loki_elbaf',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Mythical Zoan: Hắc Long Nidhogg',
    powerNameEn: 'Mythical Zoan: Black Dragon Nidhoggr',
    classificationVi: 'Zoan Thần Thoại Cổ Đại · Quốc Bảo Cấm Kỵ Elbaf',
    classificationEn: 'Legendary Mythical Zoan · Cursed Prince of Elbaf',
    loreVi:
      'Giải phóng sức mạnh Trái Ác Quỷ truyền thuyết hoàng tộc Elbaf, hóa thân Hắc Long Nidhogg gặm nhấm rễ cây thế giới Yggdrasil cùng sấm sét Ragnir.',
    loreEn:
      'Unleashes Elbaf’s forbidden royal Devil Fruit, transforming into the apocalyptic Black Dragon Nidhoggr.',
    accentHex: '#c084fc',
    secondaryHex: '#38bdf8',
    milestones: {
      lv3Vi: 'Cấp 3 · Huyết Thống Cự Nhân Cổ Đại: Tăng mạnh Công cơ bản & tầm quét búa Ragnir.',
      lv3En: 'Lv.3 · Ancient Giant Bloodline: Boosts base attack & Ragnir shockwaves.',
      lv6Vi: 'Cấp 6 · Đôi Cánh Hắc Lôi Nidhogg: Bồi thêm sát thương sấm sét tím vào mọi kỹ năng.',
      lv6En: 'Lv.6 · Black-Thunder Dragon Wings: Infuses dark lightning into all specials.',
      lv10Vi: 'Cấp 10 · Hoàng Hôn Ragnarok Cực Hạn: Thức tỉnh toàn phần Hắc Long Nidhogg tối thượng!',
      lv10En: 'Lv.10 · Ragnarok Twilight Awakening: Full Mythical Nidhoggr supremacy!',
    },
  },
  whitebeard_quake: {
    fighterId: 'whitebeard_quake',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Gura Gura no Mi',
    powerNameEn: 'Gura Gura no Mi (Tremor-Tremor Fruit)',
    classificationVi: 'Paramecia Tối Thượng · Sức Mạnh Hủy Diệt Thế Giới',
    classificationEn: 'Supreme Paramecia · World-Shattering Quake',
    loreVi:
      'Nén cầu chấn động Gura Gura vào lưỡi đao Murakumogiri và nắm đấm, bóp nghẹt bầu khí quyển và nghiêng lật cả đại dương.',
    loreEn:
      'Condenses atmospheric quake spheres onto Bisento Murakumogiri, shattering air and tilting seas.',
    accentHex: '#38bdf8',
    secondaryHex: '#f8fafc',
    milestones: {
      lv3Vi: 'Cấp 3 · Không Chấn Vỡ Kính: Tăng sát thương nổ chấn động & phá khiên đối thủ.',
      lv3En: 'Lv.3 · Air-Crack Shockwave: Enhances tremor burst & guard crush.',
      lv6Vi: 'Cấp 6 · Hải Chấn Đại Dương: Giảm hồi chiêu kỹ năng & tăng giáp đứng vững.',
      lv6En: 'Lv.6 · Seaquake Bastion: Reduces skill cooldowns & boosts poise armor.',
      lv10Vi: 'Cấp 10 · Shima Yurashi Cực Hạn: Chấn động nứt vỡ không gian cấp độ Tứ Hoàng Đỉnh Phong!',
      lv10En: 'Lv.10 · Island-Shaking Apex: Maximum Gura Gura cataclysmic output!',
    },
  },
  bigmom_soul: {
    fighterId: 'bigmom_soul',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Soru Soru no Mi',
    powerNameEn: 'Soru Soru no Mi (Soul-Soul Fruit)',
    classificationVi: 'Paramecia Tứ Hoàng · Chúa Tể Linh Hồn & Homies',
    classificationEn: 'Emperor Paramecia · Soul Sovereign',
    loreVi:
      'Cường hóa linh hồn hoàng gia vào Thái Dương Prometheus, Lôi Vân Hera và Đại Kiếm Napoleon, hợp nhất thành thực thể hủy diệt Misery.',
    loreEn:
      'Infuses royal soul lifespan into Prometheus, Hera, and Napoleon to forge the unstoppable Misery.',
    accentHex: '#ec4899',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Cấp 3 · Thu Phục Linh Hồn: Tăng giáp da sắt bẩm sinh & hồi Nộ mỗi đòn trúng.',
      lv3En: 'Lv.3 · Soul Harvest: Strengthens Iron Balloon defense & Rage gain.',
      lv6Vi: 'Cấp 6 · Tam Hợp Homies Hoàng Gia: Tăng mạnh ST kỹ năng lửa điện kết hợp.',
      lv6En: 'Lv.6 · Royal Homies Trinity: Boosts elemental fire & lightning skill damage.',
      lv10Vi: 'Cấp 10 · Misery Linh Hồn Tối Thượng: Hóa thân chúa tể linh hồn càn quét đấu trường!',
      lv10En: 'Lv.10 · Sovereign Misery Awakening: Ultimate Soru Soru dominion!',
    },
  },
  law_surgeon: {
    fighterId: 'law_surgeon',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Ope Ope no Mi',
    powerNameEn: 'Ope Ope no Mi (Op-Op Fruit)',
    classificationVi: 'Paramecia Tối Thượng · Phẫu Thuật Thức Tỉnh K-ROOM',
    classificationEn: 'Ultimate Paramecia · Awakened K-ROOM',
    loreVi:
      'Nén không gian phẫu thuật ROOM bọc trực tiếp quanh thanh quỷ kiếm Kikoku (K-ROOM), phóng sóng xung kích nội chấn xuyên qua mọi lớp phòng ngự.',
    loreEn:
      'Coats Kikoku directly in Awakened K-ROOM, delivering internal Shock & Puncture Wille waves.',
    accentHex: '#22d3ee',
    secondaryHex: '#fbbf24',
    milestones: {
      lv3Vi: 'Cấp 3 · Mở Rộng Bán Kính ROOM: Giảm hồi chiêu Shambles & tăng tốc độ ra đòn.',
      lv3En: 'Lv.3 · Expanded Operating ROOM: Faster cooldowns & teleport precision.',
      lv6Vi: 'Cấp 6 · Phẫu Thuật Nội Chấn: Tăng mạnh sát thương xuyên giáp Gamma Knife & Shock Wille.',
      lv6En: 'Lv.6 · Internal Shock Anesthesia: Boosts armor-piercing skill damage.',
      lv10Vi: 'Cấp 10 · Thức Tỉnh Puncture Wille: Đạt cảnh giới tối cao Trái Ác Quỷ 5 Tỷ Beri!',
      lv10En: 'Lv.10 · Puncture Wille Awakening: Full 5-Billion Beri Ope Ope mastery!',
    },
  },
  marco_phoenix: {
    fighterId: 'marco_phoenix',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Tori Tori no Mi, Model: Phoenix',
    powerNameEn: 'Tori Tori no Mi, Model: Phoenix',
    classificationVi: 'Zoan Thần Thoại · Ngọn Lửa Xanh Tái Sinh Bất Tử',
    classificationEn: 'Mythical Zoan · Immortal Flame of Regeneration',
    loreVi:
      'Thúc đẩy ngọn lửa tái sinh màu lam chạm ngưỡng bất diệt, vừa hồi phục thương tổn tức thì vừa tung cước xung chấn đốt cháy thể lực kẻ địch.',
    loreEn:
      'Stokes undying blue flames of regeneration while unleashing supersonic Phoenix Brand shockwaves.',
    accentHex: '#06b6d4',
    secondaryHex: '#fde047',
    milestones: {
      lv3Vi: 'Cấp 3 · Vũ Dực Tái Sinh: Tăng giáp linh hoạt & hồi Nộ khi không chiến.',
      lv3En: 'Lv.3 · Flames of Restoration: Enhances aerial defense & Rage recovery.',
      lv6Vi: 'Cấp 6 · Xung Chấn Hỏa Điểu: Giảm hồi chiêu & tăng sát thương cước Phượng Hoàng.',
      lv6En: 'Lv.6 · Bluebird Shockwave: Lowers skill cooldowns & boosts talon damage.',
      lv10Vi: 'Cấp 10 · Phượng Hoàng Bất Tử Niết Bàn: Tinh luyện hoàn mỹ Zoan Thần Thoại!',
      lv10En: 'Lv.10 · Undying Nirvana Phoenix: Peak Mythical Zoan awakening!',
    },
  },
  doflamingo_string: {
    fighterId: 'doflamingo_string',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Ito Ito no Mi',
    powerNameEn: 'Ito Ito no Mi (String-String Fruit)',
    classificationVi: 'Paramecia Thức Tỉnh · Ngàn Tơ Hóa Biển Trắng',
    classificationEn: 'Awakened Paramecia · Ever-White String World',
    loreVi:
      'Đồng hóa mọi công trình và mặt đất thành đại dương tơ trắng sắc lẹm, điều khiển 16 mũi đạn tơ thần thánh bọc Haki xuyên thủng bầu trời.',
    loreEn:
      'Converts surrounding terrain into razor-sharp strings, culminating in 16 Holy Bullets: God Thread.',
    accentHex: '#f472b6',
    secondaryHex: '#a855f7',
    milestones: {
      lv3Vi: 'Cấp 3 · Ngũ Sắc Tơ Bén Nhọn: Tăng sát thương kỹ năng cắt rách & tốc độ hồi chiêu.',
      lv3En: 'Lv.3 · Razor Five-Color Strings: Increases slash skill damage & haste.',
      lv6Vi: 'Cấp 6 · Đồng Hóa Ever White: Biến mặt đất thành sóng tơ khống chế toàn diện.',
      lv6En: 'Lv.6 · Ever-White Assimilation: Boosts AoE string control & defense.',
      lv10Vi: 'Cấp 10 · Thức Tỉnh 16 Mũi Đạn Thánh: Cảnh giới Thiên Dạ Xoa thống trị thế giới ngầm!',
      lv10En: 'Lv.10 · 16 Holy Bullets God Thread: Supreme Awakened Paramecia!',
    },
  },
  kizaru_light: {
    fighterId: 'kizaru_light',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Pika Pika no Mi',
    powerNameEn: 'Pika Pika no Mi (Glint-Glint Fruit)',
    classificationVi: 'Hệ Logia · Tốc Độ Ánh Sáng Tuyệt Đối',
    classificationEn: 'Logia · Light-Speed Photon Sovereign',
    loreVi:
      'Hóa toàn thân thành hạt photon di chuyển ở vận tốc ánh sáng, phóng mưa laser xuyên thấu và ngưng tụ thần kiếm Ama no Murakumo.',
    loreEn:
      'Becomes pure light photons, unleashing blinding laser barrages and light-speed kicks.',
    accentHex: '#fde047',
    secondaryHex: '#f59e0b',
    milestones: {
      lv3Vi: 'Cấp 3 · Phản Xạ Gương Yata: Giảm mạnh thời gian hồi chiêu dịch chuyển ánh sáng.',
      lv3En: 'Lv.3 · Yata Mirror Refraction: Cuts photon warp & laser cooldowns.',
      lv6Vi: 'Cấp 6 · Gia Tốc Trọng Lượng Ánh Sáng: Cú đá quang tốc gây sát thương nổ vượt trội.',
      lv6En: 'Lv.6 · Speed-is-Weight Kick: Massively increases light-kick & laser damage.',
      lv10Vi: 'Cấp 10 · Bát Xích Quỳnh Khúc Ngọc Cực Quang: Đạt đỉnh cao Logia Ánh Sáng Đô Đốc!',
      lv10En: 'Lv.10 · Sacred Jewel Starfall: Ultimate Admiral Logia mastery!',
    },
  },
  akainu_magma: {
    fighterId: 'akainu_magma',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Magu Magu no Mi',
    powerNameEn: 'Magu Magu no Mi (Magma-Magma Fruit)',
    classificationVi: 'Hệ Logia · Sức Tấn Công Cao Nhất Dòng Trái Ác Quỷ',
    classificationEn: 'Logia · Highest Offensive Power Devil Fruit',
    loreVi:
      'Biến đổi khí hậu cả vùng biển thành địa ngục núi lửa vĩnh cửu giống Punk Hazard, mỗi cú đấm Minh Cẩu nung chảy mọi vũ khí và khiên chắn.',
    loreEn:
      'Turns the arena into a Punk Hazard volcanic wasteland with armor-melting Hellhound magma fists.',
    accentHex: '#ef4444',
    secondaryHex: '#f97316',
    milestones: {
      lv3Vi: 'Cấp 3 · Nham Thạch Sôi Trào: Tăng mạnh Công cơ bản & sát thương thiêu đốt dung nham.',
      lv3En: 'Lv.3 · Boiling Magma Core: Surges base attack & volcanic burn damage.',
      lv6Vi: 'Cấp 6 · Địa Ngục Punk Hazard: Tăng giáp nham thạch & sức phá đỡ đòn Đại Phun Trào.',
      lv6En: 'Lv.6 · Punk Hazard Cataclysm: Boosts magma armor & Dai Funka guard break.',
      lv10Vi: 'Cấp 10 · Thủy Sư Đô Đốc Dung Nham Tuyệt Đối: Hỏa lực hủy diệt số 1 Hải Quân!',
      lv10En: 'Lv.10 · Fleet Admiral Absolute Justice: Maximum Magu Magu devastation!',
    },
  },
  aokiji_frost: {
    fighterId: 'aokiji_frost',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hie Hie no Mi',
    powerNameEn: 'Hie Hie no Mi (Chilly-Chilly Fruit)',
    classificationVi: 'Hệ Logia · Độ Không Tuyệt Đối Kỷ Băng Hà',
    classificationEn: 'Logia · Absolute Zero Ice Age',
    loreVi:
      'Đóng băng cả sóng thần khổng lồ trong tích tắc và bọc găng băng Ice Glove cùng Haki tạo nên những cú đấm bùng nổ lạnh thấu xương tủy.',
    loreEn:
      'Freezes entire oceans in an instant and combines Ice Glove frost with devastating Haki brawling.',
    accentHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    milestones: {
      lv3Vi: 'Cấp 3 · Sương Giá Xuyên Tâm: Tăng sát thương giáo băng Partisan & giảm hồi chiêu.',
      lv3En: 'Lv.3 · Permafrost Javelin: Boosts Ice Partisan damage & cooldown haste.',
      lv6Vi: 'Cấp 6 · Giáp Băng Vĩnh Cửu: Gia tăng mạnh chống chịu & tốc độ tích Nộ.',
      lv6En: 'Lv.6 · Glacial Armor: Enhances frost defense & Rage generation.',
      lv10Vi: 'Cấp 10 · Kỷ Băng Hà Vĩnh Hằng: Chạm ngưỡng Độ Không Tuyệt Đối đóng băng vạn vật!',
      lv10En: 'Lv.10 · Eternal Ice Age: Absolute Zero Logia awakening!',
    },
  },
  boa_empress: {
    fighterId: 'boa_empress',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Mero Mero no Mi',
    powerNameEn: 'Mero Mero no Mi (Love-Love Fruit)',
    classificationVi: 'Hệ Paramecia · Cước Pháp Hóa Đá Nữ Hoàng Kuja',
    classificationEn: 'Paramecia · Petrifying Kuja Empress',
    loreVi:
      'Mọi đòn tiếp xúc vật lý Perfume Femur và mưa tên Slave Arrow đều hóa đá tức khắc mục tiêu bất kể tâm trí, nghiền vụn kẻ thù thành tượng vỡ.',
    loreEn:
      'Every Perfume Femur kick and Slave Arrow petrifies targets on contact, shattering stone defenses.',
    accentHex: '#f43f5e',
    secondaryHex: '#fbcfe8',
    milestones: {
      lv3Vi: 'Cấp 3 · Mưa Tên Mê Hoặc: Giảm hồi chiêu Slave Arrow & tăng tốc độ liên hoàn cước.',
      lv3En: 'Lv.3 · Captivating Volley: Reduces cooldowns & speeds up kick chains.',
      lv6Vi: 'Cấp 6 · Hương Hoa Hóa Đá: Tăng mạnh sát thương kỹ năng Perfume Femur xuyên thủ.',
      lv6En: 'Lv.6 · Perfume Stone Shatter: Amplifies petrifying kick skill damage.',
      lv10Vi: 'Cấp 10 · Nữ Hoàng Hải Tặc Tuyệt Sắc: Tinh luyện tối đa Mero Mero kết hợp Bá Khí Kuja!',
      lv10En: 'Lv.10 · Pirate Empress Mero Apex: Supreme petrification & Kuja might!',
    },
  },
  robin_bloom: {
    fighterId: 'robin_bloom',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hana Hana no Mi',
    powerNameEn: 'Hana Hana no Mi (Flower-Flower Fruit)',
    classificationVi: 'Hệ Paramecia · Hóa Thân Đại Ác Quỷ Demonio Fleur',
    classificationEn: 'Paramecia · Giant Avatar Demonio Fleur',
    loreVi:
      'Khai nở hàng vạn cánh tay kết tụ thành phân thân khổng lồ Gigante Fleur và Ác Quỷ Demonio Fleur kết hợp Võ Người Cá bẻ gãy mọi thế công.',
    loreEn:
      'Blooms thousands of limbs into Gigante Fleur and the towering Demonio Fleur incarnation.',
    accentHex: '#c084fc',
    secondaryHex: '#ec4899',
    milestones: {
      lv3Vi: 'Cấp 3 · Vạn Hoa Khai Nở: Giảm hồi chiêu khóa khớp Clutch & tăng tầm khống chế.',
      lv3En: 'Lv.3 · Thousand-Petal Bloom: Faster Clutch cooldowns & wider reach.',
      lv6Vi: 'Cấp 6 · Cự Nhân Chưởng Pháp: Tăng mạnh ST kỹ năng Gigantesco Mano & giáp bản thể.',
      lv6En: 'Lv.6 · Gigantesco Palm: Boosts giant-limb skill damage & durability.',
      lv10Vi: 'Cấp 10 · Đại Ác Quỷ Demonio Fleur: Đạt cảnh giới Thức Tỉnh Hana Hana tối thượng!',
      lv10En: 'Lv.10 · Demonio Fleur Awakening: Ultimate Hana Hana avatar power!',
    },
  },
  brook_soul: {
    fighterId: 'brook_soul',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Yomi Yomi no Mi',
    powerNameEn: 'Yomi Yomi no Mi (Revive-Revive Fruit)',
    classificationVi: 'Hệ Paramecia · Linh Hồn Vương Hàn Khí Âm Giới',
    classificationEn: 'Paramecia · Soul King Chill of the Underworld',
    loreVi:
      'Kéo trực tiếp luồng gió băng giá từ Cõi Âm bao phủ thanh kiếm Soul Solid, vừa xuất hồn tốc biến vừa chém đóng băng linh hồn kẻ địch.',
    loreEn:
      'Draws the freezing winds of the Underworld onto Soul Solid for blinding astral sword strikes.',
    accentHex: '#67e8f9',
    secondaryHex: '#a855f7',
    milestones: {
      lv3Vi: 'Cấp 3 · Khúc Nhạc Xuất Hồn: Tăng tốc độ hồi Nộ & giảm hồi chiêu lướt kiếm.',
      lv3En: 'Lv.3 · Astral Soul Melody: Faster Rage gain & dash-slash cooldowns.',
      lv6Vi: 'Cấp 6 · Băng Kiếm Suối Vàng: Tăng mạnh sát thương đóng băng Yahazu Giri.',
      lv6En: 'Lv.6 · Soul Solid Blizzard: Amplifies freezing sword skill damage.',
      lv10Vi: 'Cấp 10 · Linh Hồn Vương Thống Lĩnh Âm Giới: Cảnh giới tối cao Trái Suối Vàng!',
      lv10En: 'Lv.10 · Sovereign Soul King: Peak Yomi Yomi Underworld mastery!',
    },
  },
  chopper_monster: {
    fighterId: 'chopper_monster',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hito Hito no Mi · Monster Point Làm Chủ',
    powerNameEn: 'Hito Hito no Mi · Controlled Monster Point',
    classificationVi: 'Hệ Zoan · Đa Hình Kung-Fu, Horn & Bạo Chúa Khổng Lồ',
    classificationEn: 'Zoan · Kung-Fu, Horn & Controlled Monster Point',
    loreVi:
      'Làm chủ hoàn toàn bước sóng Rumble Ball sau 2 năm luyện tập, chuyển đổi tức thì sang Kung-Fu Point và hóa khổng lồ Monster Point giữ nguyên ý thức.',
    loreEn:
      'Masters Rumble Ball wavelengths post-timeskip, shifting freely from Kung-Fu Point to conscious Monster Point.',
    accentHex: '#fb7185',
    secondaryHex: '#f472b6',
    milestones: {
      lv3Vi: 'Cấp 3 · Võ Thuật Kung-Fu Point: Tăng tốc độ ra đòn liên hoàn & hồi Nộ.',
      lv3En: 'Lv.3 · Kung-Fu Point Agility: Boosts combo haste & Rage build.',
      lv6Vi: 'Cấp 6 · Giáp Lông & Sừng Đại Chiến: Gia tăng mạnh chống chịu & lực húc Horn Point.',
      lv6En: 'Lv.6 · Horn & Guard Resilience: Increases defense & antler impact.',
      lv10Vi: 'Cấp 10 · Monster Point Bạo Chúa Khổng Lồ: Sức mạnh cự nhân Kokutei Palme tối đa!',
      lv10En: 'Lv.10 · Monster Point Sovereign: Maximum giant-palm devastation!',
    },
  },
  enel_god: {
    fighterId: 'enel_god',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Goro Goro no Mi · Lôi Thần 200 Triệu Volt',
    powerNameEn: 'Goro Goro no Mi · 200M Volt Lightning Logia',
    classificationVi: 'Hệ Logia Bất Bại · El Thor, Raigo & Hóa Thân Amaru',
    classificationEn: 'Invincible Logia · El Thor, Raigo & Raijin Amaru',
    loreVi:
      'Nắm giữ một trong những Trái Logia vô địch nhất thế giới, kết hợp tâm võng Mantra bao trùm toàn đảo và hóa thân Lôi Đế 200 Triệu Volt Amaru.',
    loreEn:
      'Commands sky-splitting El Thor pillars, island-erasing Raigo clouds, and pure-lightning 200M Volt Amaru.',
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Cấp 3 · Tâm Võng Mantra Đảo Trời: Giảm mạnh thời gian hồi chiêu dịch chuyển điện.',
      lv3En: 'Lv.3 · Skypiea Mantra Pulse: Cuts lightning blink & El Thor cooldowns.',
      lv6Vi: 'Cấp 6 · Đại Cầu Lôi Vân Raigo: Tăng mạnh ST kỹ năng sấm sét diện rộng.',
      lv6En: 'Lv.6 · Raigo Storm Sphere: Massively amplifies AoE voltage damage.',
      lv10Vi: 'Cấp 10 · 200 Triệu Volt Amaru Lôi Đế: Cảnh giới tối thượng Chúa Trời Skypiea!',
      lv10En: 'Lv.10 · 200M Volt Raijin Amaru: Absolute Goro Goro supremacy!',
    },
  },
  magellan_venom: {
    fighterId: 'magellan_venom',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Doku Doku no Mi · Ác Quỷ Độc Tố Kinjite',
    powerNameEn: 'Doku Doku no Mi · Kinjite Venom Demon',
    classificationVi: 'Hệ Paramecia · Ngục Trưởng Impel Down Bách Độc',
    classificationEn: 'Paramecia · Impel Down Warden Hydra & Venom Demon',
    loreVi:
      'Triệu hồi Tam Đầu Độc Long Hydra làm tê liệt mọi tù nhân khét tiếng và giải phóng cấm chiêu kịch độc đỏ Venom Demon ăn mòn cả đá ngục.',
    loreEn:
      'Unleashes Hydra poison dragons and the forbidden stone-melting crimson giant Venom Demon.',
    accentHex: '#a855f7',
    secondaryHex: '#e11d48',
    milestones: {
      lv3Vi: 'Cấp 3 · Khí Độc Chloro & Hydra: Tăng sát thương ăn mòn liên tục & hồi Nộ.',
      lv3En: 'Lv.3 · Hydra Neurotoxin: Increases poison skill damage & Rage gain.',
      lv6Vi: 'Cấp 6 · Thủy Đạo Độc Long: Gia tăng giáp độc tố & lực phá khiên đối thủ.',
      lv6En: 'Lv.6 · Corrosive Venom Armor: Boosts defense & guard-melting force.',
      lv10Vi: 'Cấp 10 · Venom Demon Phán Quyết Địa Ngục: Thống trị tuyệt đối Đại Ngục Impel Down!',
      lv10En: 'Lv.10 · Jigoku no Shinpan Apex: Unstoppable Kinjite Venom Demon!',
    },
  },
  ace_flame: {
    fighterId: 'ace_flame',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Mera Mera no Mi · Hỏa Quyền Đại Viêm Đế',
    powerNameEn: 'Mera Mera no Mi · Flame Emperor Entei',
    classificationVi: 'Hệ Logia · Đội Trưởng Đội 2 Hải Tặc Râu Trắng',
    classificationEn: 'Logia · Fire Fist Hiken & Solar Entei',
    loreVi:
      'Thắp sáng đại dương bằng Hỏa Quyền Hiken đốt cháy 5 chiến hạm trong nháy mắt và ngưng tụ mặt trời lửa khổng lồ Dai Enkai: Entei.',
    loreEn:
      'Blazes across the seas with ship-obliterating Hiken blasts and the miniature sun Dai Enkai: Entei.',
    accentHex: '#f97316',
    secondaryHex: '#fde047',
    milestones: {
      lv3Vi: 'Cấp 3 · Súng Lửa Higan & Hiken: Giảm hồi chiêu & tăng tốc độ phóng hỏa quyền.',
      lv3En: 'Lv.3 · Blazing Hiken Spark: Reduces cooldowns & boosts fire projectile damage.',
      lv6Vi: 'Cấp 6 · Đom Đóm Lửa Hidaruma: Tăng mạnh ST kỹ năng nổ cháy xuyên phòng ngự.',
      lv6En: 'Lv.6 · Hotarubi Hidaruma: Amplifies explosive burn & guard break.',
      lv10Vi: 'Cấp 10 · Đại Viêm Đế Entei Bất Diệt: Ngọn lửa kiêu hãnh rực sáng nhất Đại Hải Trình!',
      lv10En: 'Lv.10 · Great Flame Emperor Entei: Peak Mera Mera solar devastation!',
    },
  },
  katakuri_mochi: {
    fighterId: 'katakuri_mochi',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Mochi Mochi no Mi · Muso Donuts Thức Tỉnh',
    powerNameEn: 'Mochi Mochi no Mi · Awakened Peerless Donuts',
    classificationVi: 'Paramecia Đặc Biệt Thức Tỉnh · Thấu Thị Tương Lai & Bá Vương',
    classificationEn: 'Awakened Special Paramecia · Future Sight & Zangiri',
    loreVi:
      'Biến đổi cơ thể linh hoạt như Logia nhờ Kiến Văn Sắc nhìn trước tương lai, đồng hóa Thế Giới Gương thành cổng nắm đấm Haki Muso Donuts.',
    loreEn:
      'Morphs effortlessly around attacks with Future Sight while awakening Mirror-World Chikara Mochi portals.',
    accentHex: '#e11d48',
    secondaryHex: '#fbcfe8',
    milestones: {
      lv3Vi: 'Cấp 3 · Phản Xạ Thấu Thị Mochi: Giảm hồi chiêu & tăng tốc tích Nộ khi giao chiến.',
      lv3En: 'Lv.3 · Future-Sight Mochi Slip: Faster cooldowns & heightened Rage gain.',
      lv6Vi: 'Cấp 6 · Thức Tỉnh Muso Donuts: Bùng nổ ST kỹ năng Chikara Mochi bọc Haki cứng.',
      lv6En: 'Lv.6 · Peerless Donuts Awakening: Surges Haki-hardened Mochi skill power.',
      lv10Vi: 'Cấp 10 · Zangiri Mochi Bất Bại: Đỉnh cao Tư Lệnh Ngọt 1 Tỷ Beri Thế Giới Gương!',
      lv10En: 'Lv.10 · Unbeaten Zangiri Sovereign: Maximum Awakened Mochi mastery!',
    },
  },
  fujitora_gravity: {
    fighterId: 'fujitora_gravity',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Zushi Zushi no Mi · Trọng Lực & Vẫn Thạch',
    powerNameEn: 'Zushi Zushi no Mi · Gravity Blade & Meteorites',
    classificationVi: 'Hệ Paramecia Đô Đốc · Mãnh Hổ Trọng Trường & Tengai Shinsei',
    classificationEn: 'Admiral Paramecia · Fierce Tiger & Cosmic Asteroids',
    loreVi:
      'Nén trọng trường vạn cân vào thanh trượng kiếm Shikomizue, nhấc bổng cả đống đổ nát Dressrosa và kéo thiên thạch rực lửa từ tầng vũ trụ.',
    loreEn:
      'Channels crushing gravity waves through his cane-sword and pulls blazing meteorites straight from space.',
    accentHex: '#a855f7',
    secondaryHex: '#e9d5ff',
    milestones: {
      lv3Vi: 'Cấp 3 · Vòng Phản Trọng Lực: Tăng giáp phòng ngự & rút ngắn hồi chiêu kiếm trọng lực.',
      lv3En: 'Lv.3 · Gravity Repulsion Ward: Enhances defense & cuts blade cooldowns.',
      lv6Vi: 'Cấp 6 · Địa Ngục Vạn Cân Moko: Tăng mạnh ST kỹ năng đè bẹp khiên chắn đối phương.',
      lv6En: 'Lv.6 · 100G Fierce Tiger: Boosts gravity skill damage & guard crush.',
      lv10Vi: 'Cấp 10 · Thiên Thạch Vũ Trụ Tengai Shinsei: Quyền năng trọng lực hủy diệt cấp Đô Đốc!',
      lv10En: 'Lv.10 · Cosmic Tengai Shinsei: Supreme Admiral Zushi Zushi dominion!',
    },
  },
  sengoku_buddha: {
    fighterId: 'sengoku_buddha',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hito Hito no Mi, Model: Daibutsu',
    powerNameEn: 'Hito Hito no Mi, Model: Golden Buddha',
    classificationVi: 'Zoan Thần Thoại Hoàng Kim · Thủy Sư Đô Đốc Hải Quân',
    classificationEn: 'Mythical Zoan · Fleet Admiral Shockwave Buddha',
    loreVi:
      'Hóa kim thân Đại Phật Hoàng Kim tỏa hào quang chói lọi tại Marineford, mỗi chưởng Như Lai phóng sóng xung kích đối kháng ngang ngửa chấn động Râu Trắng.',
    loreEn:
      'Ascends into the colossal Golden Buddha, firing sovereign palm shockwaves that rival Gura Gura tremors.',
    accentHex: '#fbbf24',
    secondaryHex: '#fef08a',
    milestones: {
      lv3Vi: 'Cấp 3 · Kim Thân Bất Hoại: Tăng mạnh Giáp Hoàng Kim & tốc độ hồi Nộ.',
      lv3En: 'Lv.3 · Golden Buddha Body: Greatly boosts armor & Rage generation.',
      lv6Vi: 'Cấp 6 · Như Lai Xung Kích Chưởng: Tăng vọt sát thương chưởng khí diện rộng.',
      lv6En: 'Lv.6 · Sovereign Palm Wave: Surges AoE shockwave skill damage.',
      lv10Vi: 'Cấp 10 · Phật Tổ Thống Lĩnh Hải Quân: Đỉnh cao Zoan Thần Thoại Daibutsu!',
      lv10En: 'Lv.10 · Reigning Justice Daibutsu: Peak Mythical Golden Buddha power!',
    },
  },
  blackbeard_dark: {
    fighterId: 'blackbeard_dark',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Yami Yami no Mi & Gura Gura no Mi',
    powerNameEn: 'Dual Fruit: Yami Yami & Gura Gura no Mi',
    classificationVi: 'Song Quả Ác Quỷ Độc Nhất Lịch Sử · Hố Đen & Chấn Động',
    classificationEn: 'Dual Logia & Paramecia · Black Hole & World Quake',
    loreVi:
      'Kẻ duy nhất trong lịch sử sở hữu cùng lúc hai Trái Ác Quỷ mạnh nhất: tay trái Hố Đen Kurouzu phế bỏ mọi năng lực, tay phải Chấn Động Gura Gura đập vỡ thế giới.',
    loreEn:
      'Wields history’s only Dual Devil Fruits — nullifying Black Hole darkness in one hand, world-shattering quakes in the other.',
    accentHex: '#9333ea',
    secondaryHex: '#38bdf8',
    milestones: {
      lv3Vi: 'Cấp 3 · Lực Hút Hố Đen Kurouzu: Tăng sát thương kéo hút & sức chịu đựng Tứ Hoàng.',
      lv3En: 'Lv.3 · Kurouzu Vortex Pull: Boosts dark gravity damage & durability.',
      lv6Vi: 'Cấp 6 · Cộng Hưởng Bóng Tối & Chấn Động: Tăng mạnh ST kỹ năng phá hủy không gian.',
      lv6En: 'Lv.6 · Dual-Fruit Resonance: Massively increases tremor & dark skill output.',
      lv10Vi: 'Cấp 10 · Bá Chúa Tân Thế Giới Zehahaha: Đỉnh cao hủy diệt Song Quả Ác Quỷ!',
      lv10En: 'Lv.10 · Dual-Fruit Apocalypse Emperor: Absolute Yami & Gura supremacy!',
    },
  },
  smoker_white: {
    fighterId: 'smoker_white',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Moku Moku no Mi · Bạch Yên & Thập Thủ Đá Biển',
    powerNameEn: 'Moku Moku no Mi · White Smoke & Seastone Jutte',
    classificationVi: 'Hệ Logia Hải Quân G-5 · Thợ Săn Trắng Truy Kích',
    classificationEn: 'Smoke Logia · Vice Admiral White Hunter',
    loreVi:
      'Hóa thân thành khói trắng cô đặc truy bắt mục tiêu không lối thoát bằng White Snake và White Out, trước khi khóa cứng năng lực đối thủ bằng mũi Thập Thủ Hải Lâu Thạch.',
    loreEn:
      'Morphs into dense white smoke for relentless White Snake pursuit and Sea-Prism Jutte lockdowns.',
    accentHex: '#cbd5e1',
    secondaryHex: '#38bdf8',
    milestones: {
      lv3Vi: 'Cấp 3 · Áp Suất Khói Trắng White Blow: Giảm hồi chiêu & tăng tốc lướt White Launcher.',
      lv3En: 'Lv.3 · Pressurized White Blow: Faster cooldowns & smoke-jet mobility.',
      lv6Vi: 'Cấp 6 · Khóa Cứng Hải Lâu Thạch: Tăng mạnh ST kỹ năng Jutte & phá vỡ thế thủ.',
      lv6En: 'Lv.6 · Sea-Prism Jutte Takedown: Amplifies skill damage & guard crush.',
      lv10Vi: 'Cấp 10 · Phó Đô Đốc G-5 Bạch Yên Haki: Kết hợp hoàn hảo Logia Khói Trắng & Vũ Trang!',
      lv10En: 'Lv.10 · White Hunter G-5 Apex: Peak Moku Moku Logia & Haki Jutte mastery!',
    },
  },
  chopper_pre_ts: {
    fighterId: 'chopper_pre_ts',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hito Hito no Mi · Rumble Ball 7 Biến Hình Enies Lobby',
    powerNameEn: 'Hito Hito no Mi · Enies Lobby 7-Point Rumble Ball',
    classificationVi: 'Hệ Zoan · Scope, Kokutei Roseo & Quái Thú Mất Kiểm Soát',
    classificationEn: 'Zoan · Brain Point Scope, Arm Point & Berserk Monster',
    loreVi:
      'Dùng viên thuốc Rumble Ball làm nhiễu bước sóng Zoan mở ra 7 dạng biến hình, khắc cánh hoa anh đào Kokutei Roseo và hóa Quái Thú khổng lồ nghiền nát CP9 tại Enies Lobby.',
    loreEn:
      'Distorts Zoan wavelengths via Rumble Balls for Scope analysis, cherry-blossom Kokutei strikes, and Enies Lobby Monster Point.',
    accentHex: '#f472b6',
    secondaryHex: '#fb7185',
    milestones: {
      lv3Vi: 'Cấp 3 · Brain Point Scope: Nhìn thấu tử huyệt, tăng Công & hồi chiêu linh hoạt.',
      lv3En: 'Lv.3 · Brain Point Scope: Pinpoints weakspots for higher Attack & haste.',
      lv6Vi: 'Cấp 6 · Mưa Hoa Anh Đào Roseo Metel: Tăng mạnh ST kỹ năng Arm Point xuyên giáp.',
      lv6En: 'Lv.6 · Kokutei Roseo Metel: Surges cloven-hoof skill damage & armor pierce.',
      lv10Vi: 'Cấp 10 · Cắn Viên Rumble Thứ 3 · Monster Point: Bùng nổ sức hủy diệt Quái Thú Enies Lobby!',
      lv10En: 'Lv.10 · Enies Lobby Berserk Monster: Maximum Rumble Ball rampage power!',
    },
  },
  robin_pre_ts: {
    fighterId: 'robin_pre_ts',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Hana Hana no Mi · Cien Fleur Enies Lobby',
    powerNameEn: 'Hana Hana no Mi · Enies Lobby Cien Fleur',
    classificationVi: 'Hệ Paramecia · Trăm Hoa Khai Nở & Đôi Cánh Tự Do',
    classificationEn: 'Paramecia · Hundred-Petal Clutch & Cien Fleur Wing',
    loreVi:
      'Khai nở hàng trăm cánh tay khóa chặt tứ chi đối phương từ mọi góc khuất bằng Seis Fleur Clutch và kết đôi cánh Cien Fleur Wing bay vút giữa bầu trời Enies Lobby.',
    loreEn:
      'Sprouts a hundred arms instantaneously for inescapable Clutches and Cien Fleur Wing flight.',
    accentHex: '#a855f7',
    secondaryHex: '#e879f9',
    milestones: {
      lv3Vi: 'Cấp 3 · Triển Khai Seis Fleur: Giảm hồi chiêu khóa khớp & tăng tốc tích Nộ.',
      lv3En: 'Lv.3 · Rapid Seis Fleur: Cuts Clutch cooldowns & speeds up Rage gain.',
      lv6Vi: 'Cấp 6 · Treinta Fleur Strangle: Tăng mạnh ST kỹ năng khống chế vùng rộng.',
      lv6En: 'Lv.6 · Treinta Fleur Lock: Boosts multi-limb skill damage & defense.',
      lv10Vi: 'Cấp 10 · Cien Fleur Delphinium Tự Do: Đỉnh cao Hana Hana thời kỳ Đại Hải Trình đầu!',
      lv10En: 'Lv.10 · Cien Fleur Liberation: Peak Pre-Timeskip Hana Hana mastery!',
    },
  },
  brook_pre_ts: {
    fighterId: 'brook_pre_ts',
    path: 'DEVIL_FRUIT',
    powerNameVi: 'Yomi Yomi no Mi · Kiếm Nhạc Hanauta',
    powerNameEn: 'Yomi Yomi no Mi · Humming Swordsman Hanauta',
    classificationVi: 'Hệ Paramecia Hồi Sinh · Ba Bước Trảm Yahazu Giri',
    classificationEn: 'Revive Paramecia · Thriller Bark Three-Verse Hum',
    loreVi:
      'Nhờ Trái Suối Vàng hồi sinh trong bộ xương siêu nhẹ, Brook lướt kiếm tốc độ mắt thường không kịp thấy — chỉ khi nghe tiếng tra kiếm "Yahazu Giri" kẻ địch mới đổ gục!',
    loreEn:
      'Revived in a featherlight skeleton body, Brook glides past foes with invisible Three-Verse Humming slashes.',
    accentHex: '#a78bfa',
    secondaryHex: '#67e8f9',
    milestones: {
      lv3Vi: 'Cấp 3 · Khúc Nhạc Ngủ Nemuriuta: Tăng tốc hồi Nộ & giảm hồi chiêu đâm kiếm.',
      lv3En: 'Lv.3 · Lullaby Parry Tempo: Boosts Rage gain & fencing cooldowns.',
      lv6Vi: 'Cấp 6 · Gavotte Bond en Avant: Gia tăng mạnh ST kỹ năng lướt đâm xuyên giáp.',
      lv6En: 'Lv.6 · Gavotte Thrust Blitz: Amplifies high-speed fencing skill damage.',
      lv10Vi: 'Cấp 10 · Hanauta Sancho Yahazu Giri: Tuyệt đỉnh kiếm nhạc quý ông Thriller Bark!',
      lv10En: 'Lv.10 · Three-Verse Humming Apex: Ultimate Thriller Bark swordsmanship!',
    },
  },

  // ==================== 15 HỆ THUẦN HAKI / KHÔNG TRÁI ÁC QUỶ (HAKI MASTERY) ====================
  rayleigh_dark: {
    fighterId: 'rayleigh_dark',
    path: 'HAKI',
    powerNameVi: 'Tam Sắc Haki Cực Đại · Lưu Anh Phá Hủy Nội Tại',
    powerNameEn: 'Dark King Tri-Color Haki · Internal Destruction Ryuo',
    classificationVi: 'Phó Thuyền Trưởng Băng Roger · Vua Bóng Tối Huyền Thoại',
    classificationEn: 'Right Hand of the Pirate King · Pure Haki Grandmaster',
    loreVi:
      'Không ăn bất kỳ Trái Ác Quỷ nào — Vua Bóng Tối Rayleigh bơi xuyên Calm Belt giết Vua Biển, chặn kiếm ánh sáng của Đô Đốc Kizaru và truyền Haki nổ tung vòng cổ từ bên trong.',
    loreEn:
      'Zero Devil Fruit — Silvers Rayleigh intercepts Admiral Kizaru’s light-speed kicks and shatters steel from within via Internal Destruction Haki.',
    accentHex: '#e2e8f0',
    secondaryHex: '#ef4444',
    milestones: {
      lv3Vi: 'Tầng 3 · Kiến Văn Phản Xạ Quang Tốc: Giảm mạnh hồi chiêu chặn kiếm & tăng tốc tích Nộ.',
      lv3En: 'Stage 3 · Light-Intercept Foresight: Cuts saber cooldowns & boosts Rage gain.',
      lv6Vi: 'Tầng 6 · Vũ Trang Cấp Cao Phá Hủy Nội Tại: Tăng vọt ST Chí Mạng xuyên thấu mọi lớp giáp.',
      lv6En: 'Stage 6 · Internal Destruction Ryuo: Massively surges Critical Damage & pierce.',
      lv10Vi: 'Tầng 10 · Uy Áp Vua Bóng Tối Mei-O: Cảnh giới Tam Sắc Haki huyền thoại sánh vai Vua Hải Tặc!',
      lv10En: 'Stage 10 · Dark King Conqueror Nova: Legendary Right-Hand Haki supremacy!',
    },
  },
  zoro_pre_ts: {
    fighterId: 'zoro_pre_ts',
    path: 'HAKI',
    powerNameVi: 'Hơi Thở Vạn Vật Chém Thép & Quỷ Khí Asura',
    powerNameEn: 'Breath of All Things & Enies Lobby Asura',
    classificationVi: 'Tam Kiếm Phái Đông Hải · Tiền Thân Haki Vũ Trang & Bá Vương',
    classificationEn: 'Santoryu Swordsman · Lion’s Song & Nine-Sword Demon',
    loreVi:
      'Cảm nhận "Hơi Thở Vạn Vật" tại Alabasta để chém đứt sắt thép bằng Ittoryu Iai: Shishi Sonson và bộc phát sát khí Cửu Kiếm Asura tại Tháp Tư Pháp Enies Lobby.',
    loreEn:
      'Hears the Breath of All Things to cleave solid steel with Shishi Sonson and manifests Nine-Sword Asura.',
    accentHex: '#22c55e',
    secondaryHex: '#a855f7',
    milestones: {
      lv3Vi: 'Tầng 3 · Hơi Thở Chém Sắt Alabasta: Tăng mạnh Công kiếm pháp & tốc độ tích Nộ.',
      lv3En: 'Stage 3 · Steel-Cutting Focus: Increases sword Attack & Rage generation.',
      lv6Vi: 'Tầng 6 · Khăn Đen Sư Tử Ca: Bùng nổ ST Chí Mạng rút kiếm chém xuyên khiên.',
      lv6En: 'Stage 6 · Black Bandana Shishi Sonson: Surges Critical Iai slash damage.',
      lv10Vi: 'Tầng 10 · Cửu Kiếm Quỷ Thần Asura Ichibugin: Sát khí kiếm hào bất khuất Enies Lobby!',
      lv10En: 'Stage 10 · Enies Lobby Asura Ichibugin: Peak Pre-TS Santoryu might!',
    },
  },
  sanji_pre_ts: {
    fighterId: 'sanji_pre_ts',
    path: 'HAKI',
    powerNameVi: 'Hắc Cước Chân Diễm Diable Jambe & Trực Giác',
    powerNameEn: 'Black Leg Diable Jambe & Chivalry Instinct',
    classificationVi: 'Thuần Cước Pháp Baratie · Ác Quỷ Cước Xuyên Thiết Khối',
    classificationEn: 'Pure Martial Kick Style · Enies Lobby Flambage Shot',
    loreVi:
      'Đôi tay chỉ dùng để nấu ăn — Sanji xoay tít bằng một chân tạo ma sát nung đỏ ống quyển thành Diable Jambe, đá xuyên cả Thiết Khối Tekkai và nướng chín đối thủ tận xương.',
    loreEn:
      'Spins at blistering speed to superheat his leg into Diable Jambe, burning straight through Tekkai iron defense.',
    accentHex: '#f97316',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Tầng 3 · Vũ Điệu Cước Pháp Baratie: Giảm hồi chiêu liên hoàn cước & tăng tốc hồi Nộ.',
      lv3En: 'Stage 3 · Baratie Full-Course Tempo: Cuts kick cooldowns & boosts Rage.',
      lv6Vi: 'Tầng 6 · Ma Sát Diable Nóng Đỏ: Tăng mạnh Công & ST Chí Mạng thiêu đốt.',
      lv6En: 'Stage 6 · Red-Hot Friction Spin: Surges Attack & fiery Critical Damage.',
      lv10Vi: 'Tầng 10 · Flambage Shot Tuyệt Đỉnh: Đòn chân rực lửa mở đường giải cứu đồng đội!',
      lv10En: 'Stage 10 · Supreme Flambage Shot: Peak Pre-TS Black-Leg mastery!',
    },
  },
  nami_pre_ts: {
    fighterId: 'nami_pre_ts',
    path: 'HAKI',
    powerNameVi: 'Khí Tượng Học Clima-Tact & Trực Giác Hoa Tiêu',
    powerNameEn: 'Clima-Tact Meteorology & Navigator Foresight',
    classificationVi: 'Không Ăn Trái Ác Quỷ · Ảo Ảnh Mirage & Thiên Lôi Enies Lobby',
    classificationEn: 'Non-Devil-Fruit · Perfect Clima-Tact Weather Mage',
    loreVi:
      'Dùng trí thông minh thiên tài và nhạy cảm thời tiết siêu phàm điều khiển bong bóng nhiệt, lạnh, điện của Perfect Clima-Tact tạo ảo ảnh Fata Morgana và phóng thương sét Thunder Lance.',
    loreEn:
      'Combines unmatched weather intuition with Dial-enhanced Perfect Clima-Tact mirages and Thunder Lance bolts.',
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Tầng 3 · Bong Bóng Nhiệt Lạnh Clima-Tact: Giảm mạnh thời gian hồi chiêu khí tượng.',
      lv3En: 'Stage 3 · Heat & Cool Ball Mastery: Cuts Clima-Tact skill cooldowns.',
      lv6Vi: 'Tầng 6 · Ảo Ảnh Fata Morgana: Tăng tốc tích Nộ & ST Chí Mạng giật sét.',
      lv6En: 'Stage 6 · Mirage Fata Morgana: Boosts Rage build & Critical lightning burst.',
      lv10Vi: 'Tầng 10 · Thunder Lance Xuyên Tâm: Hoa tiêu thiên tài hạ gục CP9 tại Enies Lobby!',
      lv10En: 'Stage 10 · Dark Cloud Thunder Lance: Ultimate Pre-TS Weather Tactician!',
    },
  },
  usopp_sogeking: {
    fighterId: 'usopp_sogeking',
    path: 'HAKI',
    powerNameVi: 'Tâm Nhãn Xạ Thủ Đảo Bắn Tỉa & Kabuto',
    powerNameEn: 'Sniper King Marksman Sight & Kabuto Dials',
    classificationVi: 'Không Ăn Trái Ác Quỷ · Mặt Nạ Sogeking & Đạn Lửa Siêu Tầm',
    classificationEn: 'Non-Devil-Fruit · Enies Lobby Tower Sniper & Impact Dial',
    loreVi:
      'Khoác lên chiếc mặt nạ Vua Bắn Tỉa Sogeking, lắp ốc xoay Breath Dial vào ná Kabuto bắn rụng binh lính từ khoảng cách không tưởng mà súng trường Hải Quân không thể tới.',
    loreEn:
      'Dons the Sogeking mask and wields the Dial-powered Kabuto slingshot for impossible long-range Firebird shots.',
    accentHex: '#eab308',
    secondaryHex: '#ef4444',
    milestones: {
      lv3Vi: 'Tầng 3 · Ốc Xoay Skypiea & Đạn Thuốc Nổ: Tăng Công bắn tỉa & giảm hồi chiêu đạn tinh.',
      lv3En: 'Stage 3 · Skypiea Dial Spin: Increases sniper Attack & ammo reload speed.',
      lv6Vi: 'Tầng 6 · Phản Chấn Impact Dial: Tăng Giáp phản đòn & ST Chí Mạng tầm xa.',
      lv6En: 'Stage 6 · Impact Dial Recoil Guard: Boosts Defense & Critical headshot damage.',
      lv10Vi: 'Tầng 10 · Hỏa Điểu Tinh Thiêu Cờ Thế Giới: Bách phát bách trúng từ đỉnh Tháp Tư Pháp!',
      lv10En: 'Stage 10 · World-Flag Firebird Star: Legendary King of Snipers precision!',
    },
  },
  franky_pre_ts: {
    fighterId: 'franky_pre_ts',
    path: 'HAKI',
    powerNameVi: 'Cơ Khí Vũ Khí Battle Franky BF-36 & Năng Lượng Cola',
    powerNameEn: 'Battle Franky BF-36 Heavy Steel & Cola Reactor',
    classificationVi: 'Không Ăn Trái Ác Quỷ · Cyborg Đóng Tàu Water 7',
    classificationEn: 'Non-Devil-Fruit Cyborg · Strong Right & Max Cola Cannon',
    loreVi:
      'Học trò cưng của Tom tự cải tạo thân trước bằng thép nguyên khối sau khi đối đầu Tàu Hỏa Biển, nạp 3 bình Cola lạnh phóng đại pháo gió Coup de Vent cực đại.',
    loreEn:
      'Rebuilt his front body with solid battleship steel at Water 7, firing 3-bottle Cola Coup de Vent blasts.',
    accentHex: '#22d3ee',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Tầng 3 · Thân Trước Bọc Thép BF-36: Gia tăng mạnh Giáp phòng thủ & Công cơ khí.',
      lv3En: 'Stage 3 · BF-36 Front Steel Plating: Boosts heavy Armor & punch Attack.',
      lv6Vi: 'Tầng 6 · Chế Độ Nhân Mã Centaur & Fresh Fire: Tăng tốc tích Nộ & ST Chí Mạng.',
      lv6En: 'Stage 6 · Centaur & Fresh Fire Overclock: Increases Rage gain & Critical power.',
      lv10Vi: 'Tầng 10 · Max 70mm Cola Coup de Vent: Cú đại bác khí nén Super mạnh nhất Water 7!',
      lv10En: 'Stage 10 · Max Cola Coup de Vent: Supreme Water 7 Cyborg Shipwright!',
    },
  },
  roger_king: {
    fighterId: 'roger_king',
    path: 'HAKI',
    powerNameVi: 'Tam Sắc Haki Đỉnh Cao Vua Hải Tặc',
    powerNameEn: 'Pirate King Apex Three-Color Haki',
    classificationVi: 'Thuần Haki Tối Thượng · Chinh Phục Đại Hải Trình Không Cần Trái Ác Quỷ',
    classificationEn: 'Pure Haki Sovereign · Conquered the Seas Without a Devil Fruit',
    loreVi:
      'Minh chứng hùng hồn cho câu nói của Kaido: "Chỉ có Haki mới thống trị tất cả!" — Đại kiếm Ace quấn Haki Bá Vương đỏ-đen chém bay mọi cường giả.',
    loreEn:
      'Proof that Haki transcends all — Gol D. Roger’s Supreme Grade blade Ace wreathed in Conqueror lightning.',
    accentHex: '#fbbf24',
    secondaryHex: '#dc2626',
    milestones: {
      lv3Vi: 'Tầng 3 · Tiếng Vọng Vạn Vật: Tăng mạnh Công Haki & tốc độ tích lũy Bá Khí.',
      lv3En: 'Stage 3 · Voice of All Things: Surges Haki Attack & Rage generation.',
      lv6Vi: 'Tầng 6 · Lưu Anh Phá Thiên: Đòn chém không chạm mục tiêu, tăng vọt ST Chí Mạng.',
      lv6En: 'Stage 6 · No-Touch Sky Split: Massively increases Critical Haki damage.',
      lv10Vi: 'Tầng 10 · Bá Vương Khai Mở Kỷ Nguyên: Chạm đỉnh cao Tam Sắc Haki độc tôn Vua Hải Tặc!',
      lv10En: 'Stage 10 · Pirate King Era Sovereign: Absolute pinnacle of Three-Color Haki!',
    },
  },
  shanks_crimson: {
    fighterId: 'shanks_crimson',
    path: 'HAKI',
    powerNameVi: 'Haki Bá Vương Tuyệt Diệt Kiến Văn',
    powerNameEn: 'Observation-Killing Conqueror Haki',
    classificationVi: 'Tam Sắc Haki Đỉnh Phong · Sát Quan Sát & Thần Tị Kamusari',
    classificationEn: 'Emperor Pure Haki · Future Sight & Observation Killer',
    loreVi:
      'Phóng luồng sét Haki Bá Vương xa hàng dặm làm tê liệt Đô Đốc, nhìn trước tương lai 10 giây và dập tắt hoàn toàn Haki Quan Sát của đối thủ.',
    loreEn:
      'Projects Conqueror lightning across miles, sees 10 seconds ahead, and erases enemy Future Sight.',
    accentHex: '#dc2626',
    secondaryHex: '#f59e0b',
    milestones: {
      lv3Vi: 'Tầng 3 · Uy Áp Bá Khí Tứ Hoàng: Tăng tốc hồi Nộ & rút ngắn hồi chiêu kiếm pháp.',
      lv3En: 'Stage 3 · Wi-Fi Conqueror Presence: Faster Rage gain & saber cooldowns.',
      lv6Vi: 'Tầng 6 · Tuyệt Diệt Kiến Văn (Sát Quan Sát): Bùng nổ ST Chí Mạng xuyên thấu phòng ngự.',
      lv6En: 'Stage 6 · Killer of Observation Haki: Surges Critical Damage & pierce.',
      lv10Vi: 'Tầng 10 · Thần Tị Kamusari Nhất Kích: Tôi luyện hoàn mỹ Haki Bá Vương Tóc Đỏ!',
      lv10En: 'Stage 10 · Divine Departure Kamusari: Supreme Red-Haired Haki mastery!',
    },
  },
  garp_fist: {
    fighterId: 'garp_fist',
    path: 'HAKI',
    powerNameVi: 'Thiết Quyền Haki Vũ Trang & Bá Vương',
    powerNameEn: 'Galaxy Iron Fist Armament & Conqueror Haki',
    classificationVi: 'Thuần Thể Thuật & Haki · Anh Hùng Huyền Thoại Hải Quân',
    classificationEn: 'Pure Brawler Haki · Hero of the Marines',
    loreVi:
      'Đấm nát 8 ngọn núi làm bao cát luyện tập, dùng đôi nắm đấm trần quấn Haki Bá Vương & Lưu Anh tạo vụ nổ Ngân Hà Xung Kích san phẳng đảo Hải Tặc.',
    loreEn:
      'Shattered eight mountains to train his bare fists, unleashing island-leveling Galaxy Impact Haki.',
    accentHex: '#f59e0b',
    secondaryHex: '#a855f7',
    milestones: {
      lv3Vi: 'Tầng 3 · Nắm Đấm Nghiền Núi: Tăng mạnh Công vật lý & Giáp Vũ Trang cứng cáp.',
      lv3En: 'Stage 3 · Mountain-Crushing Knuckles: Boosts raw Attack & Armament Defense.',
      lv6Vi: 'Tầng 6 · Xung Chấn Lưu Anh Không Gian: Tăng mạnh ST Chí Mạng & lực phá khiên.',
      lv6En: 'Stage 6 · Emission Shockwave: Amplifies Critical Damage & shield break.',
      lv10Vi: 'Tầng 10 · Galaxy Impact Huyền Thoại: Đỉnh cao Thiết Quyền đối đầu Vua Hải Tặc!',
      lv10En: 'Stage 10 · Legendary Galaxy Impact: Peak Fist of Love Haki!',
    },
  },
  zoro: {
    fighterId: 'zoro',
    path: 'HAKI',
    powerNameVi: 'Diêm Vương Haki Bá Vương & Hắc Đao Enma',
    powerNameEn: 'King of Hell Conqueror Haki & Enma',
    classificationVi: 'Tam Kiếm Phái Haki · Bá Vương Quấn Kiếm & Lưu Anh',
    classificationEn: 'Three-Sword Haki · Conqueror Blade Infusion',
    loreVi:
      'Khuất phục hoàn toàn bảo kiếm Enma bằng cách giải phóng toàn bộ Haki Vũ Trang Lưu Anh và Haki Bá Vương rực lửa lục bảo của Vua Địa Ngục.',
    loreEn:
      'Masters Enma by pouring unconstrained Ryuo Armament and Conqueror Haki into all three blades.',
    accentHex: '#10b981',
    secondaryHex: '#dc2626',
    milestones: {
      lv3Vi: 'Tầng 3 · Thuần Hóa Bảo Đao Enma: Tăng Công kiếm khí & tốc độ hồi Nộ khi giao kiếm.',
      lv3En: 'Stage 3 · Taming Enma: Increases sword Attack & combat Rage gain.',
      lv6Vi: 'Tầng 6 · Hắc Đao Luyện Ngục: Bùng nổ ST Chí Mạng cắt xuyên mọi lớp giáp cứng.',
      lv6En: 'Stage 6 · Purgatory Black Blades: Surges Critical Damage & armor shred.',
      lv10Vi: 'Tầng 10 · Diêm Vương Tam Kiếm Cực Đạo: Tiến sát ngôi vị Đệ Nhất Kiếm Sĩ Thế Giới!',
      lv10En: 'Stage 10 · King of Hell Grandmaster: World’s Strongest Swordsman Haki!',
    },
  },
  sanji: {
    fighterId: 'sanji',
    path: 'HAKI',
    powerNameVi: 'Haki Quan Sát Tốc Độ & Vũ Trang Chân Diễm',
    powerNameEn: 'Speed Observation & Blue-Flame Armament Haki',
    classificationVi: 'Chuyên Gia Haki Quan Sát & Vũ Trang · Hắc Cước Ifrit Jambe',
    classificationEn: 'Observation Specialist & Hardened Armament · Black Leg',
    loreVi:
      'Kết hợp Haki Vũ Trang dày đặc với bộ xương ngoài thức tỉnh để chịu đựng ngọn lửa xanh siêu nhiệt Ifrit Jambe và Haki Quan Sát né đòn tốc độ vô hình.',
    loreEn:
      'Combines dense Armament Haki with awakened toughness to wield plasma-hot Ifrit Jambe kicks.',
    accentHex: '#38bdf8',
    secondaryHex: '#f97316',
    milestones: {
      lv3Vi: 'Tầng 3 · Kiến Văn Phản Xạ Tia Chớp: Giảm hồi chiêu không chiến & tăng tốc tích Nộ.',
      lv3En: 'Stage 3 · Hyper-Reflex Observation: Faster aerial cooldowns & Rage build.',
      lv6Vi: 'Tầng 6 · Vũ Trang Luyện Chân Diễm: Tăng mạnh Công, Giáp & sát thương lửa xanh.',
      lv6En: 'Stage 6 · Tempered Plasma Shins: Boosts Attack, Armor & Critical kick damage.',
      lv10Vi: 'Tầng 10 · Đôi Cánh Vua Hải Tặc · Ifrit Cực Hạn: Tốc độ và cước lực Haki không thể nắm bắt!',
      lv10En: 'Stage 10 · Wings of the Pirate King: Supreme Ifrit Haki velocity & power!',
    },
  },
  jinbe_tide: {
    fighterId: 'jinbe_tide',
    path: 'HAKI',
    powerNameVi: 'Haki Vũ Trang Toàn Thân Kairagi & Võ Người Cá',
    powerNameEn: 'Full-Body Kairagi Armament & Fish-Man Karate',
    classificationVi: 'Đại Tông Sư Haki Vũ Trang & Nội Kình Thủy Triều',
    classificationEn: 'Master Armament Haki & Fish-Man Jujutsu',
    loreVi:
      'Bao phủ Haki Vũ Trang Kairagi cứng như vảy cá mập thép chống đỡ cả đòn đánh Tứ Hoàng, truyền xung chấn nước xuyên thẳng vào cơ thể địch.',
    loreEn:
      'Clads his body in shark-skin Kairagi Armament capable of blocking Emperors while striking internal water.',
    accentHex: '#0284c7',
    secondaryHex: '#38bdf8',
    milestones: {
      lv3Vi: 'Tầng 3 · Thiết Giáp Kairagi: Gia tăng vượt trội Giáp Vũ Trang & sức chịu đựng.',
      lv3En: 'Stage 3 · Shark-Skin Kairagi: Greatly increases Armament Defense & resilience.',
      lv6Vi: 'Tầng 6 · Thủy Kình Nội Phá: Đòn chí mạng Karate Người Cá cộng dồn sát thương cực lớn.',
      lv6En: 'Stage 6 · Internal Tide Shock: Boosts Attack & Critical Karate shockwaves.',
      lv10Vi: 'Tầng 10 · Quỷ Ngói Chính Quyền Tông Sư: Đỉnh cao Vũ Trang Haki Hiệp Sĩ Biển Khơi!',
      lv10En: 'Stage 10 · Demon Brick Fist Grandmaster: Unbreakable First Son of the Sea!',
    },
  },
  nami_storm: {
    fighterId: 'nami_storm',
    path: 'HAKI',
    powerNameVi: 'Haki Quan Sát Khí Tượng & Linh Hồn Zeus',
    powerNameEn: 'Atmospheric Intuition Haki & Zeus Tempo',
    classificationVi: 'Không Ăn Trái Ác Quỷ · Thiên Nhãn Thời Tiết & Lôi Thần Trượng',
    classificationEn: 'Non-Devil-Fruit · Weather Foresight & Thunder Tempo',
    loreVi:
      'Không sở hữu Trái Ác Quỷ nhưng Nami đạt trực giác cảm nhận khí áp thiên bẩm như Haki Quan Sát thời tiết, điều phối linh hồn mây sét Zeus bách phát bách trúng.',
    loreEn:
      'Without a Devil Fruit, Nami hones razor-sharp atmospheric foresight and commands Emperor cloud Zeus.',
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Tầng 3 · Linh Cảm Khí Áp Đại Hải Trình: Giảm mạnh thời gian hồi chiêu Clima-Tact.',
      lv3En: 'Stage 3 · Grand Line Barometric Sense: Cuts Clima-Tact cooldowns.',
      lv6Vi: 'Tầng 6 · Đồng Điệu Lôi Vân Zeus: Tăng mạnh ST Chí Mạng sấm sét & tốc hồi Nộ.',
      lv6En: 'Stage 6 · Zeus Lightning Resonance: Surges Critical thunderbolt damage.',
      lv10Vi: 'Tầng 10 · Nữ Hoàng Khí Tượng Tân Thế Giới: Bão sét chí mạng càn quét toàn chiến trường!',
      lv10En: 'Stage 10 · Cat Burglar Storm Sovereign: Maximum lightning precision & burst!',
    },
  },
  usopp_snipe: {
    fighterId: 'usopp_snipe',
    path: 'HAKI',
    powerNameVi: 'Haki Quan Sát Thần Nhãn Xuyên Không',
    powerNameEn: 'God Sniper Long-Range Observation Haki',
    classificationVi: 'Thức Tỉnh Haki Quan Sát Dressrosa · Xạ Thủ Bách Phát Bách Trúng',
    classificationEn: 'Awakened Observation Haki · King of Snipers',
    loreVi:
      'Thức tỉnh Haki Quan Sát nhìn xuyên qua nhiều lớp tường thành cách xa hàng cây số tại Dressrosa, khóa chặt luồng khí (Aura) của mục tiêu để bắn chí mạng.',
    loreEn:
      'Awakened long-range Observation Haki at Dressrosa, reading enemy auras through walls for pinpoint crits.',
    accentHex: '#84cc16',
    secondaryHex: '#facc15',
    milestones: {
      lv3Vi: 'Tầng 3 · Thấu Thị Hào Quang Tầm Xa: Tăng Công bắn tỉa & tốc độ nạp đạn Pop Green.',
      lv3En: 'Stage 3 · Aura-Sight Lock-On: Boosts sniper Attack & Pop Green reload.',
      lv6Vi: 'Tầng 6 · Điểm Yếu Tử Huyệt: Tăng vọt ST Chí Mạng xuyên giáp từ khoảng cách an toàn.',
      lv6En: 'Stage 6 · Vital Weakpoint Snipe: Massively boosts Critical Damage & pierce.',
      lv10Vi: 'Tầng 10 · Thánh Usopp · Chiến Binh Dũng Cảm Biển Cả: Haki Quan Sát xạ thủ tuyệt đỉnh!',
      lv10En: 'Stage 10 · God Usopp Brave Warrior: Ultimate Sniper Observation Haki!',
    },
  },
  franky_cyborg: {
    fighterId: 'franky_cyborg',
    path: 'HAKI',
    powerNameVi: 'Thiết Giáp Vũ Trang Vegapunk BF-38',
    powerNameEn: 'Vegapunk Wapometal Armament & Radical Core',
    classificationVi: 'Không Ăn Trái Ác Quỷ · Tự Do Bơi Lội & Cơ Khí Tối Tân',
    classificationEn: 'Non-Devil-Fruit Cyborg · Wapometal Shogun Engineering',
    loreVi:
      'Từ chối ăn Trái Mera Mera để giữ năng lực bơi lội, Franky tự nâng cấp cơ thể bằng hợp kim nhớ hình Wapometal và lò phản ứng Laser Vegapunk ngang tầm Pacifista.',
    loreEn:
      'Turned down the Mera Mera no Mi to swim freely, upgrading Wapometal armor and Vegapunk laser cores.',
    accentHex: '#06b6d4',
    secondaryHex: '#ef4444',
    milestones: {
      lv3Vi: 'Tầng 3 · Khung Sườn Hợp Kim Wapometal: Tăng mạnh Giáp cơ khí & Công trọng pháo.',
      lv3En: 'Stage 3 · Wapometal Chassis: Increases mechanical Armor & heavy Attack.',
      lv6Vi: 'Tầng 6 · Lò Phản Ứng Cola Siêu Nạp: Tăng tốc hồi Nộ & sát thương chí mạng Radical Beam.',
      lv6En: 'Stage 6 · Supercharged Cola Reactor: Boosts Rage gain & Critical laser power.',
      lv10Vi: 'Tầng 10 · Đại Tướng Thiết Giáp BF-38 Tối Thượng: Pháo đài khoa học bất khả chiến bại!',
      lv10En: 'Stage 10 · Supreme Iron Pirate BF-38: Apex Vegapunk-grade cyborg might!',
    },
  },
};

export const DEVIL_FRUIT_FIGHTER_IDS: readonly FighterId[] = [
  'luffy',
  'luffy_post_ts',
  'kaido',
  'lucci_cp0',
  'loki_elbaf',
  'whitebeard_quake',
  'bigmom_soul',
  'sengoku_buddha',
  'blackbeard_dark',
  'katakuri_mochi',
  'fujitora_gravity',
  'ace_flame',
  'enel_god',
  'magellan_venom',
  'law_surgeon',
  'smoker_white',
  'marco_phoenix',
  'doflamingo_string',
  'kizaru_light',
  'akainu_magma',
  'aokiji_frost',
  'boa_empress',
  'chopper_monster',
  'chopper_pre_ts',
  'robin_pre_ts',
  'brook_pre_ts',
  'robin_bloom',
  'brook_soul',
] as const;

export const HAKI_FIGHTER_IDS: readonly FighterId[] = [
  'roger_king',
  'rayleigh_dark',
  'shanks_crimson',
  'garp_fist',
  'zoro',
  'zoro_pre_ts',
  'sanji',
  'sanji_pre_ts',
  'jinbe_tide',
  'usopp_sogeking',
  'franky_pre_ts',
  'nami_pre_ts',
  'nami_storm',
  'usopp_snipe',
  'franky_cyborg',
] as const;

export interface MasteryNodeStatBonus {
  level: number;
  atkPct: number;
  specialOrCritPct: number;
  defPct: number;
  cdrPct: number;
  ragePct: number;
}

export function computeMasteryStatBonus(path: MasteryPathKind, level: number): MasteryNodeStatBonus {
  const lv = Math.max(0, Math.min(MAX_CHARACTER_MASTERY_LEVEL, Math.floor(level)));
  if (path === 'DEVIL_FRUIT') {
    return {
      level: lv,
      atkPct: Number((lv * 2.5).toFixed(1)),
      specialOrCritPct: Number((lv * 3.2).toFixed(1)),
      defPct: Number((lv * 1.2).toFixed(1)),
      cdrPct: Number((lv * 1.0).toFixed(1)),
      ragePct: Number((lv * 2.0).toFixed(1)),
    };
  }
  return {
    level: lv,
    atkPct: Number((lv * 2.8).toFixed(1)),
    specialOrCritPct: Number((lv * 3.5).toFixed(1)),
    defPct: Number((lv * 1.4).toFixed(1)),
    cdrPct: Number((lv * 0.9).toFixed(1)),
    ragePct: Number((lv * 2.2).toFixed(1)),
  };
}

const MASTERY_UPGRADE_COSTS: readonly { level: number; gold: number; diamonds: number }[] = [
  { level: 1, gold: 6_500, diamonds: 180 },
  { level: 2, gold: 10_000, diamonds: 280 },
  { level: 3, gold: 15_000, diamonds: 420 },
  { level: 4, gold: 22_000, diamonds: 620 },
  { level: 5, gold: 30_000, diamonds: 880 },
  { level: 6, gold: 40_000, diamonds: 1_180 },
  { level: 7, gold: 52_000, diamonds: 1_520 },
  { level: 8, gold: 66_000, diamonds: 1_920 },
  { level: 9, gold: 82_000, diamonds: 2_380 },
  { level: 10, gold: 98_000, diamonds: 2_880 },
] as const;

export function getMasteryNextLevelCost(nextLevel: number): { gold: number; diamonds: number } {
  const clamped = Math.max(1, Math.min(10, Math.floor(nextLevel)));
  return MASTERY_UPGRADE_COSTS[clamped - 1] ?? MASTERY_UPGRADE_COSTS[9];
}

interface CharacterMasteryZoneModalProps {
  isOpen: boolean;
  initialFighterId?: FighterId;
  profile: ClientUserProfile | null;
  onClose: () => void;
  onInspectHero: (id: FighterId) => void;
  onGoToRanked?: () => void;
}

export const CharacterMasteryZoneModal: React.FC<CharacterMasteryZoneModalProps> = ({
  isOpen,
  initialFighterId,
  profile,
  onClose,
  onInspectHero,
  onGoToRanked,
}) => {
  const { lang, isEn } = useI18n();
  const [pathFilter, setPathFilter] = useState<'DEVIL_FRUIT' | 'HAKI' | 'ALL'>('DEVIL_FRUIT');
  const [selectedId, setSelectedId] = useState<FighterId>(initialFighterId ?? 'luffy');
  const [inspectedNode, setInspectedNode] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [fruit3DInspectOpen, setFruit3DInspectOpen] = useState(false);
  const [fruitAutoRotate, setFruitAutoRotate] = useState(true);
  const [fruitShowOutline, setFruitShowOutline] = useState(true);
  const [fruitZoomStep, setFruitZoomStep] = useState<{ dir: 1 | -1; seq: number } | null>(null);
  const [fruitResetSeq, setFruitResetSeq] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setFruit3DInspectOpen(false);
      return;
    }
    const startId = initialFighterId ?? 'luffy';
    setSelectedId(startId);
    const meta = CHARACTER_MASTERY_CATALOG[startId];
    if (meta) {
      setPathFilter(meta.path);
    }
    setFeedback(null);
  }, [isOpen, initialFighterId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (fruit3DInspectOpen) {
          setFruit3DInspectOpen(false);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, fruit3DInspectOpen, onClose]);

  const rawProfile = profile as
    | (ClientUserProfile & { masteryLevels?: Record<string, number> })
    | null;
  const masteryLevelsMap = rawProfile?.masteryLevels ?? {};

  const ownedFighters = useMemo(
    () => new Set<FighterId>(['luffy', ...(profile?.ownedFighters ?? [])]),
    [profile?.ownedFighters]
  );

  const highestBounty = Math.max(profile?.bountyElo ?? 0, profile?.highestBounty ?? 0);
  const isBountyUnlocked = highestBounty >= MASTERY_UNLOCK_BOUNTY_BERI;
  const bountyProgressPct = Math.min(
    100,
    Math.max(0, (highestBounty / MASTERY_UNLOCK_BOUNTY_BERI) * 100)
  );

  const visibleFighterIds: readonly FighterId[] = useMemo(() => {
    if (pathFilter === 'DEVIL_FRUIT') return DEVIL_FRUIT_FIGHTER_IDS;
    if (pathFilter === 'HAKI') return HAKI_FIGHTER_IDS;
    return [...DEVIL_FRUIT_FIGHTER_IDS, ...HAKI_FIGHTER_IDS];
  }, [pathFilter]);

  const currentLevel = Math.max(
    0,
    Math.min(MAX_CHARACTER_MASTERY_LEVEL, Math.floor(masteryLevelsMap[selectedId] ?? 0))
  );

  useEffect(() => {
    setInspectedNode(Math.min(MAX_CHARACTER_MASTERY_LEVEL, Math.max(1, currentLevel + 1)));
  }, [selectedId, currentLevel]);

  if (!isOpen) return null;

  const meta = CHARACTER_MASTERY_CATALOG[selectedId] ?? CHARACTER_MASTERY_CATALOG.luffy;
  const catalogEntry = FIGHTER_CATALOG[selectedId] ?? FIGHTER_CATALOG.luffy;
  const selectedFighterName = getLocalizedFighterName(selectedId, lang);
  const isHeroOwned = ownedFighters.has(selectedId);
  const isMaxLevel = currentLevel >= MAX_CHARACTER_MASTERY_LEVEL;
  const nextLevel = Math.min(MAX_CHARACTER_MASTERY_LEVEL, currentLevel + 1);
  const nextCost = getMasteryNextLevelCost(nextLevel);

  const curBonus = computeMasteryStatBonus(meta.path, currentLevel);
  const nextBonus = computeMasteryStatBonus(meta.path, isMaxLevel ? currentLevel : nextLevel);
  const inspectedBonus = computeMasteryStatBonus(meta.path, inspectedNode);

  const canUpgrade = isBountyUnlocked && isHeroOwned && !isMaxLevel && !busy;

  const handleSwitchPathTab = (nextTab: 'DEVIL_FRUIT' | 'HAKI' | 'ALL') => {
    setPathFilter(nextTab);
    setFeedback(null);
    if (nextTab === 'DEVIL_FRUIT' && CHARACTER_MASTERY_CATALOG[selectedId]?.path !== 'DEVIL_FRUIT') {
      setSelectedId(DEVIL_FRUIT_FIGHTER_IDS[0]);
    } else if (nextTab === 'HAKI' && CHARACTER_MASTERY_CATALOG[selectedId]?.path !== 'HAKI') {
      setSelectedId(HAKI_FIGHTER_IDS[0]);
    }
  };

  const handleUpgradeMastery = async (currency: 'GOLD' | 'DIAMONDS') => {
    if (!canUpgrade) return;
    setBusy(true);
    setFeedback(null);
    try {
      const clientWithMastery = liveOpsClient as unknown as {
        upgradeCharacterMastery?: (fid: FighterId, cur: 'GOLD' | 'DIAMONDS') => Promise<unknown>;
      };
      if (typeof clientWithMastery.upgradeCharacterMastery === 'function') {
        await clientWithMastery.upgradeCharacterMastery(selectedId, currency);
      } else {
        const res = await fetch('/api/mastery/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ fighterId: selectedId, currency }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(
            (payload.error && getLocalizedServerNotice(payload.error, lang)) ||
              (isEn ? 'Failed to upgrade mastery level.' : 'Không thể nâng cấp Tinh Luyện lúc này.')
          );
        }
      }
      const successMsg = isEn
        ? `Successfully refined ${selectedFighterName} (${meta.powerNameEn}) to Lv.${nextLevel}!`
        : `Đã tinh luyện thành công ${selectedFighterName} (${meta.powerNameVi}) lên Cấp ${nextLevel}/10!`;
      setFeedback({
        ok: true,
        msg: successMsg,
      });
      if (nextLevel === 3 || nextLevel === 6 || nextLevel === 10) {
        fireJackpotConfetti();
      } else {
        firePirateCelebration();
      }
      toast.success(successMsg);
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Mastery upgrade failed.'
            : 'Tinh luyện thất bại, vui lòng kiểm tra tài nguyên.';
      setFeedback({
        ok: false,
        msg: errMsg,
      });
      toast.error(errMsg);
    } finally {
      setBusy(false);
    }
  };

  // Precompute 10 orbital node coordinates around center (210, 210) with radius 152
  const altarNodes = Array.from({ length: 10 }, (_, idx) => {
    const lv = idx + 1;
    const angleRad = ((-90 + idx * 36) * Math.PI) / 180;
    const cx = 210 + Math.cos(angleRad) * 150;
    const cy = 210 + Math.sin(angleRad) * 150;
    const isMilestone = lv === 3 || lv === 6 || lv === 10;
    return { lv, cx, cy, isMilestone };
  });

  return (
    <div
      data-testid="character-mastery-zone-modal"
      className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-black/92 p-2.5 sm:p-5"
    >
      <div className="relative flex flex-col w-full max-w-7xl max-h-[92vh] overflow-hidden rounded-2xl border-2 border-amber-400/55 bg-gradient-to-b from-[#090d1c] via-[#0c1226] to-[#080b18] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.92)]">
        {/* ==================== MODAL HEADER & CURRENCIES ==================== */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/30 bg-gradient-to-r from-[#120d24] via-[#131b36] to-[#120d24] px-4 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-orange-500 to-rose-600 text-stone-950 shadow-[0_0_20px_rgba(251,191,36,0.5)]">
              <Flame className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-wider text-amber-300">
                <span>
                  {isEn
                    ? 'HIGH-LEVEL MASTERY SANCTUM · UNLOCKS AT 100,000,000 BERI'
                    : 'VÙNG NÂNG CẤP TINH LUYỆN CAO CẤP · MỞ KHÓA TRUY NÃ 100,000,000 BERI'}
                </span>
              </div>
              <h2 className="font-display text-lg sm:text-2xl font-black text-white truncate">
                {isEn
                  ? 'Devil Fruit Awakening & Three-Color Haki Sanctuary'
                  : 'Thánh Địa Thức Tỉnh Trái Ác Quỷ & Tôi Luyện Tam Sắc Haki'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-950/85 px-3.5 py-1.5 font-mono-num text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <Coins className="h-3.5 w-3.5 shrink-0" />
                {(profile?.gold ?? 2400).toLocaleString('en-US')}
              </span>
              <span className="text-slate-600">|</span>
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                <Gem className="h-3.5 w-3.5 shrink-0" />
                {(profile?.diamonds ?? 160).toLocaleString('en-US')}
              </span>
            </div>
            <button
              type="button"
              data-testid="close-mastery-zone-btn"
              onClick={onClose}
              aria-label={isEn ? 'Close Mastery Zone' : 'Đóng vùng tinh luyện'}
              className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400 p-2 text-slate-200 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* ==================== 100,000,000 BERI BOUNTY GATE BANNER ==================== */}
        <div
          data-testid="mastery-bounty-gate-banner"
          className={`shrink-0 px-4 sm:px-6 py-2.5 border-b ${
            isBountyUnlocked
              ? 'border-emerald-400/35 bg-gradient-to-r from-emerald-950/65 via-teal-950/45 to-slate-950/80'
              : 'border-rose-500/40 bg-gradient-to-r from-rose-950/65 via-amber-950/35 to-slate-950/85'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
              {isBountyUnlocked ? (
                <>
                  <Unlock className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="text-emerald-200">
                    {isEn
                      ? `Unsealed! Highest Bounty: ${highestBounty.toLocaleString('en-US')} ฿ (≥ 100,000,000 ฿) — Full Devil Fruit & Haki Refinement Unlocked!`
                      : `Đã Giải Phong Ấn Hải Lâu Thạch! Truy Nã Đỉnh Cao: ${highestBounty.toLocaleString('en-US')} ฿ (≥ 100,000,000 ฿) — Mở khóa toàn bộ Tinh Luyện!`}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="text-amber-100">
                    {isEn ? (
                      <>
                        Sea-Prism Bounty Seal (
                        <strong className="text-rose-300">
                          Locked · Current Bounty: {highestBounty.toLocaleString('en-US')} / 100,000,000 ฿
                        </strong>
                        ) — Browse all {DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length} canon paths now; reach 100M ฿ to refine!
                      </>
                    ) : (
                      <>
                        Phong Ấn Hải Lâu Thạch (
                        <strong className="text-amber-300">
                          Đang Khóa · Truy Nã Hiện Tại: {highestBounty.toLocaleString('en-US')} / 100,000,000 ฿
                        </strong>
                        ) — Xem trước toàn bộ {DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length} lộ trình; đạt 100M ฿ để mở khóa nâng cấp!
                      </>
                    )}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="flex-1 sm:w-56 h-2.5 rounded-full bg-slate-900/95 border border-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isBountyUnlocked
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                  }`}
                  style={{ width: `${Math.max(4, bountyProgressPct)}%` }}
                />
              </div>
              <span className="font-mono-num text-xs font-black text-amber-300 shrink-0">
                {bountyProgressPct.toFixed(0)}%
              </span>
              {!isBountyUnlocked && onGoToRanked && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToRanked();
                  }}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black whitespace-nowrap cursor-pointer transition-colors"
                >
                  {isEn ? 'Climb Bounty →' : 'Đấu Hạng Tăng Truy Nã →'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ==================== ANIME-ACCURATE PATH FILTER TABS ==================== */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b1122] px-4 sm:px-6 py-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="mastery-tab-devil-fruit"
              onClick={() => handleSwitchPathTab('DEVIL_FRUIT')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all cursor-pointer ${
                pathFilter === 'DEVIL_FRUIT'
                  ? 'border border-purple-300 bg-purple-400 text-stone-950 shadow-[0_4px_16px_rgba(192,132,252,0.3)]'
                  : 'border border-purple-400/35 bg-slate-900/90 text-purple-200 hover:border-purple-400'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isEn
                  ? `Devil Fruit Path (${DEVIL_FRUIT_FIGHTER_IDS.length} Heroes — Devil Fruit Awakening)`
                  : `Hệ Trái Ác Quỷ (${DEVIL_FRUIT_FIGHTER_IDS.length} Nhân Vật — Nâng Cấp Thức Tỉnh)`}
              </span>
            </button>

            <button
              type="button"
              data-testid="mastery-tab-haki"
              onClick={() => handleSwitchPathTab('HAKI')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all cursor-pointer ${
                pathFilter === 'HAKI'
                  ? 'border border-rose-300 bg-rose-500 text-white shadow-[0_4px_16px_rgba(244,63,94,0.3)]'
                  : 'border border-rose-400/35 bg-slate-900/90 text-rose-200 hover:border-rose-400'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isEn
                  ? `Pure Haki / Non-DF Path (${HAKI_FIGHTER_IDS.length} Heroes — Three-Color Haki)`
                  : `Hệ Thuần Haki / Không Trái Ác Quỷ (${HAKI_FIGHTER_IDS.length} Nhân Vật — Tam Sắc Haki)`}
              </span>
            </button>

            <button
              type="button"
              data-testid="mastery-tab-all"
              onClick={() => handleSwitchPathTab('ALL')}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                pathFilter === 'ALL'
                  ? 'bg-amber-400 text-stone-950 font-black'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {isEn
                ? `All ${DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length} Heroes`
                : `Tất Cả (${DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length})`}
            </button>
          </div>

          <div className="text-[11px] font-semibold text-slate-400">
            {meta.path === 'DEVIL_FRUIT'
              ? isEn
                ? 'Canon Rule: Devil Fruit eaters awaken their Fruit Domain'
                : 'Chuẩn Anime: Người ăn Trái Ác Quỷ nâng cấp Chế Độ Thức Tỉnh Trái Ác Quỷ'
              : isEn
                ? 'Canon Rule: Non-Fruit fighters temper Three-Color Haki & Armament'
                : 'Chuẩn Anime: Người không ăn Trái Ác Quỷ tôi luyện cảnh giới Haki'}
          </div>
        </div>

        {feedback && (
          <div
            className={`shrink-0 px-6 py-2 text-xs font-bold border-b ${
              feedback.ok
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {/* ==================== MAIN 3-COLUMN SANCTUM BODY ==================== */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 sm:p-4">
          {/* LEFT COLUMN (4 cols): CHARACTER SELECTOR ROSTER */}
          <div className="lg:col-span-4 flex flex-col min-h-0 lg:overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1428]/90 p-3">
            <div className="shrink-0 flex items-center justify-between gap-2 text-xs font-bold text-slate-300 mb-2 px-1">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {pathFilter === 'DEVIL_FRUIT' ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-purple-300 shrink-0" />
                    <span className="truncate">
                      {isEn
                        ? `${DEVIL_FRUIT_FIGHTER_IDS.length} Devil Fruit Users`
                        : `${DEVIL_FRUIT_FIGHTER_IDS.length} Nhân Vật Sở Hữu Trái Ác Quỷ`}
                    </span>
                  </>
                ) : pathFilter === 'HAKI' ? (
                  <>
                    <Zap className="h-3.5 w-3.5 text-rose-300 shrink-0" />
                    <span className="truncate">
                      {isEn
                        ? `${HAKI_FIGHTER_IDS.length} Pure Haki / Non-DF Fighters`
                        : `${HAKI_FIGHTER_IDS.length} Nhân Vật Thuần Haki / Không Trái Ác Quỷ`}
                    </span>
                  </>
                ) : (
                  <span className="truncate">
                    {isEn
                      ? `All ${DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length} Grand Line Fighters`
                      : `Toàn Bộ ${DEVIL_FRUIT_FIGHTER_IDS.length + HAKI_FIGHTER_IDS.length} Đấu Sĩ Đại Hải Trình`}
                  </span>
                )}
              </span>
              <span className="text-amber-300 font-mono-num shrink-0">{visibleFighterIds.length}</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1 max-h-[260px] lg:max-h-none">
              {visibleFighterIds.map((fid) => {
                const itemMeta = CHARACTER_MASTERY_CATALOG[fid];
                const fCat = FIGHTER_CATALOG[fid];
                const lv = Math.max(
                  0,
                  Math.min(MAX_CHARACTER_MASTERY_LEVEL, Math.floor(masteryLevelsMap[fid] ?? 0))
                );
                const owned = ownedFighters.has(fid);
                const active = selectedId === fid;

                return (
                  <button
                    key={fid}
                    type="button"
                    data-testid={`mastery-hero-item-${fid}`}
                    onClick={() => {
                      setSelectedId(fid);
                      setFeedback(null);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl border p-2 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-[#16203a] ring-1 ring-amber-400/50 shadow-lg'
                        : 'border-slate-800 bg-[#101930]/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="relative h-12 w-11 shrink-0 overflow-hidden rounded-lg border border-white/15">
                      <CharacterPortrait
                        id={fid}
                        className="h-full w-full"
                        imgClassName="w-full h-full object-cover object-[50%_16%]"
                      />
                      {!owned && (
                        <div className="absolute bottom-0.5 right-0.5 rounded bg-black/80 p-0.5 text-amber-300">
                          <Lock className="h-2.5 w-2.5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-display text-sm font-black text-white truncate">
                          {getLocalizedFighterName(fid, lang)}
                        </span>
                        <span
                          className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-black"
                          style={{
                            backgroundColor: `${itemMeta.accentHex}24`,
                            color: itemMeta.accentHex,
                          }}
                        >
                          {isEn ? `Tier ${fCat.tier}` : `Hạng ${fCat.tier}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        {itemMeta.path === 'DEVIL_FRUIT' && (
                          <AnimeDevilFruitSvg
                            fighterId={fid}
                            accentHex={itemMeta.accentHex}
                            secondaryHex={itemMeta.secondaryHex}
                            masteryLevel={lv}
                            size="sm"
                            className="w-6 h-6 shrink-0"
                          />
                        )}
                        <span className="text-[11px] font-semibold text-amber-200/90 truncate">
                          {isEn ? itemMeta.powerNameEn : itemMeta.powerNameVi}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          {itemMeta.path === 'DEVIL_FRUIT' ? (
                            <>
                              <Sparkles className="h-2.5 w-2.5 text-purple-300 shrink-0" />
                              <span>{isEn ? 'Devil Fruit' : 'Trái Ác Quỷ'}</span>
                            </>
                          ) : (
                            <>
                              <Zap className="h-2.5 w-2.5 text-rose-300 shrink-0" />
                              <span>{isEn ? 'Pure Haki' : 'Thuần Haki'}</span>
                            </>
                          )}
                        </span>
                        <span className="font-mono-num font-bold text-cyan-300">
                          Lv.{lv}/10
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* CENTER COLUMN (4 cols): 10-NODE AWAKENING / HAKI CONSTELLATION ALTAR */}
          <div className="lg:col-span-4 flex flex-col items-center justify-between min-h-0 lg:overflow-y-auto rounded-xl border border-slate-800 bg-gradient-to-b from-[#0b1022] via-[#110e28] to-[#0a0f1f] p-3">
            <div className="w-full text-center">
              <div
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-black uppercase tracking-wider"
                style={{
                  borderColor: `${meta.accentHex}66`,
                  backgroundColor: `${meta.accentHex}1f`,
                  color: meta.accentHex,
                }}
              >
                {meta.path === 'DEVIL_FRUIT' ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {isEn
                        ? 'Devil Fruit Awakening Altar'
                        : 'Đài Tinh Luyện Thức Tỉnh Trái Ác Quỷ'}
                    </span>
                  </>
                ) : (
                  <>
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                      {isEn
                        ? 'Three-Color Haki Forge Altar'
                        : 'Đài Tôi Luyện Lôi Ấn Tam Sắc Haki'}
                    </span>
                  </>
                )}
              </div>
              <h3 className="mt-1.5 font-display text-lg font-black text-white">
                {isEn ? meta.powerNameEn : meta.powerNameVi}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isEn ? meta.classificationEn : meta.classificationVi}
              </p>
            </div>

            {/* Interactive 10-Node SVG Constellation Altar */}
            <div className="relative my-1.5 w-full max-w-[270px] aspect-square flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 420 420"
                className="w-full h-full select-none drop-shadow-[0_0_24px_rgba(251,191,36,0.2)]"
                role="img"
                aria-label={
                  meta.path === 'DEVIL_FRUIT'
                    ? 'Devil Fruit Awakening 10-Node Constellation'
                    : 'Conqueror Haki 10-Node Constellation'
                }
              >
                <defs>
                  <radialGradient id="masteryCoreGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={meta.accentHex} stopOpacity="0.48" />
                    <stop offset="60%" stopColor={meta.secondaryHex} stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#090d1c" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Ambient Core Halo */}
                <circle cx="210" cy="210" r="175" fill="url(#masteryCoreGlow)" />
                <circle
                  cx="210"
                  cy="210"
                  r="150"
                  fill="none"
                  stroke={meta.accentHex}
                  strokeOpacity="0.25"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <circle
                  cx="210"
                  cy="210"
                  r="96"
                  fill="#0a0f20"
                  stroke={meta.accentHex}
                  strokeOpacity="0.55"
                  strokeWidth="2"
                />

                {/* Constellation Connecting Lines (1 -> 10) */}
                {altarNodes.map((n, i) => {
                  const next = altarNodes[(i + 1) % altarNodes.length];
                  const lit = n.lv <= currentLevel && (i === 9 ? currentLevel === 10 : next.lv <= currentLevel);
                  return (
                    <g key={`edge-${n.lv}`}>
                      <line
                        x1="210"
                        y1="210"
                        x2={n.cx}
                        y2={n.cy}
                        stroke={n.lv <= currentLevel ? meta.accentHex : '#334155'}
                        strokeOpacity={n.lv <= currentLevel ? '0.45' : '0.2'}
                        strokeWidth="1.2"
                      />
                      {i < altarNodes.length - 1 && (
                        <line
                          x1={n.cx}
                          y1={n.cy}
                          x2={next.cx}
                          y2={next.cy}
                          stroke={lit ? meta.accentHex : '#334155'}
                          strokeWidth={lit ? '3' : '1.6'}
                          strokeOpacity={lit ? '0.9' : '0.45'}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Custom Center Emblem: Bespoke Canon Anime Devil Fruit vs Haki Lightning */}
                {meta.path === 'DEVIL_FRUIT' ? (
                  <g transform="translate(210, 210)">
                    <text
                      x="0"
                      y="78"
                      textAnchor="middle"
                      fill="#fde047"
                      fontSize="11"
                      fontWeight="900"
                    >
                      LV.{currentLevel}/10
                    </text>
                  </g>
                ) : (
                  <g transform="translate(210, 210)">
                    {/* Armament Octagon Core */}
                    <polygon
                      points="0,-56 39,-39 56,0 39,39 0,56 -39,39 -56,0 -39,-39"
                      fill="#140712"
                      stroke={meta.accentHex}
                      strokeWidth="3"
                    />
                    {/* Conqueror Haki Crimson-Black Lightning Bolts */}
                    <path
                      d="M -38 -48 L -10 -12 L -24 -4 L 16 46 L 4 8 L 22 0 L -14 -44 Z"
                      fill={meta.secondaryHex}
                      fillOpacity="0.88"
                      stroke="#fef08a"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M 42 -36 L 12 -6 L 26 4 L -26 42"
                      fill="none"
                      stroke={meta.accentHex}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    <text
                      x="0"
                      y="76"
                      textAnchor="middle"
                      fill="#fca5a5"
                      fontSize="11"
                      fontWeight="900"
                    >
                      HAKI {currentLevel}/10
                    </text>
                  </g>
                )}

                {/* 10 Clickable Constellation Nodes */}
                {altarNodes.map((n) => {
                  const unlocked = n.lv <= currentLevel;
                  const isNext = n.lv === currentLevel + 1;
                  const isFocused = inspectedNode === n.lv;
                  const r = n.isMilestone ? 23 : 18;

                  return (
                    <g
                      key={n.lv}
                      onClick={() => setInspectedNode(n.lv)}
                      className="cursor-pointer"
                    >
                      {isFocused && (
                        <circle
                          cx={n.cx}
                          cy={n.cy}
                          r={r + 6}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2.2"
                        />
                      )}
                      <circle
                        cx={n.cx}
                        cy={n.cy}
                        r={r}
                        fill={
                          unlocked
                            ? meta.accentHex
                            : isNext
                              ? '#1e293b'
                              : '#0f172a'
                        }
                        stroke={
                          unlocked
                            ? '#ffffff'
                            : isNext
                              ? '#fbbf24'
                              : '#475569'
                        }
                        strokeWidth={n.isMilestone ? '3' : '2'}
                      />
                      <text
                        x={n.cx}
                        y={n.cy + 4}
                        textAnchor="middle"
                        fill={unlocked ? '#090d16' : isNext ? '#fde047' : '#94a3b8'}
                        fontSize={n.isMilestone ? '13' : '11'}
                        fontWeight="900"
                      >
                        {n.lv}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {meta.path === 'DEVIL_FRUIT' && (
                <div
                  data-testid="mastery-anime-fruit-art"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center pb-1"
                >
                  <div
                    className="pointer-events-auto relative flex items-center justify-center w-[100px] h-[100px] rounded-full overflow-hidden transition-transform duration-300"
                    title={
                      isEn
                        ? 'Drag to rotate 3D Devil Fruit'
                        : 'Kéo chuột để xoay Trái Ác Quỷ 3D'
                    }
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2 rounded-full blur-xl opacity-55 animate-pulse"
                      style={{
                        background: `radial-gradient(circle, ${meta.accentHex}, ${meta.secondaryHex}66, transparent 70%)`,
                      }}
                    />
                    <DevilFruit3DViewer
                      fighterId={selectedId}
                      accentHex={meta.accentHex}
                      secondaryHex={meta.secondaryHex}
                      masteryLevel={currentLevel}
                      variant="altar"
                      autoRotate={fruitAutoRotate}
                      showOutline={fruitShowOutline}
                      className="relative z-10 w-full h-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {meta.path === 'DEVIL_FRUIT' && (
              <div className="flex flex-wrap items-center justify-center gap-2 -mt-0.5 mb-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                  <RotateCw className="h-3 w-3 text-amber-300" />
                  {isEn ? 'Drag fruit to spin 360°' : 'Kéo trên trái để xoay 360°'}
                </span>
                <button
                  type="button"
                  data-testid="open-fruit-3d-inspector-btn"
                  onClick={() => setFruit3DInspectOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/15 hover:bg-amber-400/25 px-2.5 py-0.5 text-[11px] font-black text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.2)] transition cursor-pointer"
                >
                  <Maximize2 className="h-3 w-3 shrink-0" />
                  <span>{isEn ? 'Inspect 3D' : 'Soi 3D Chi Tiết'}</span>
                </button>
              </div>
            )}

            {/* Milestone Inspector Strip (Lv.3 / Lv.6 / Lv.10 + Clicked Node) */}
            <div className="w-full rounded-xl border border-slate-800 bg-slate-950/85 p-2.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2 font-bold text-amber-300">
                <span>
                  {isEn ? `Inspecting Node Lv.${inspectedNode}` : `Đang Xem Nút Tinh Luyện Cấp ${inspectedNode}/10`}
                </span>
                <span className="font-mono text-[11px] text-cyan-300">
                  +{inspectedBonus.atkPct}% {isEn ? 'ATK' : 'Công'} · +{inspectedBonus.specialOrCritPct}%{' '}
                  {meta.path === 'DEVIL_FRUIT'
                    ? isEn
                      ? 'Skill DMG'
                      : 'ST Kỹ Năng'
                    : isEn
                      ? 'Crit DMG'
                      : 'ST Chí Mạng'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {isEn ? meta.loreEn : meta.loreVi}
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN (4 cols): COMBAT STAT BONUSES, PREREQUISITES & UPGRADE CTAs */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-2.5 min-h-0 lg:overflow-y-auto rounded-xl border border-slate-800 bg-[#0d1428]/90 p-3">
            <div className="space-y-2.5">
              {/* Hero Summary Header */}
              <div className="flex items-center gap-3 pb-2.5 border-b border-slate-800">
                <CharacterPortrait
                  id={selectedId}
                  className="h-14 w-12 rounded-xl border border-amber-400/50 shrink-0"
                  imgClassName="w-full h-full object-cover object-[50%_15%]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                    <Crown className="h-3.5 w-3.5 shrink-0" />
                    <span>{isEn ? `Tier ${catalogEntry.tier}` : `Hạng ${catalogEntry.tier}`}</span>
                    <span>·</span>
                    <span>
                      {meta.path === 'DEVIL_FRUIT'
                        ? isEn
                          ? 'Devil Fruit Awakening'
                          : 'Thức Tỉnh Trái Ác Quỷ'
                        : isEn
                          ? 'Three-Color Haki'
                          : 'Tôi Luyện Tam Sắc Haki'}
                    </span>
                  </div>
                  <h4 className="font-display text-lg sm:text-xl font-black text-white truncate">
                    {selectedFighterName}
                  </h4>
                  <div className="text-xs font-bold text-cyan-300">
                    {isEn
                      ? `Current Mastery: Lv.${currentLevel} / 10`
                      : `Cấp Tinh Luyện Hiện Tại: ${currentLevel} / 10`}
                  </div>
                </div>
              </div>

              {/* 5 Combat Stat Bonuses Table */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-black text-amber-300">
                  <span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {isEn ? 'Mastery Combat Bonuses' : 'Chỉ Số Cộng Thêm Khi Chiến Đấu'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Lv.{currentLevel} {!isMaxLevel ? `→ Lv.${nextLevel}` : '(MAX)'}
                  </span>
                </div>

                {[
                  {
                    label: isEn ? '+Attack Power' : '+Công Cơ Bản',
                    cur: `+${curBonus.atkPct}%`,
                    nxt: `+${nextBonus.atkPct}%`,
                    color: 'text-amber-300',
                  },
                  {
                    label:
                      meta.path === 'DEVIL_FRUIT'
                        ? isEn
                          ? '+Devil Fruit Skill DMG'
                          : '+ST Kỹ Năng Trái Ác Quỷ'
                        : isEn
                          ? '+Haki Critical DMG'
                          : '+ST Chí Mạng Haki',
                    cur: `+${curBonus.specialOrCritPct}%`,
                    nxt: `+${nextBonus.specialOrCritPct}%`,
                    color: 'text-rose-300',
                  },
                  {
                    label: isEn ? '+Defense / Armor' : '+Giáp Phòng Thủ',
                    cur: `+${curBonus.defPct}%`,
                    nxt: `+${nextBonus.defPct}%`,
                    color: 'text-emerald-300',
                  },
                  {
                    label: isEn ? '-Skill Cooldown' : '-Hồi Chiêu Kỹ Năng',
                    cur: `-${curBonus.cdrPct}%`,
                    nxt: `-${nextBonus.cdrPct}%`,
                    color: 'text-sky-300',
                  },
                  {
                    label: isEn ? '+Rage Gain Speed' : '+Tốc Hồi Nộ',
                    cur: `+${curBonus.ragePct}%`,
                    nxt: `+${nextBonus.ragePct}%`,
                    color: 'text-purple-300',
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between text-xs py-1 border-b border-slate-800/70 last:border-b-0"
                  >
                    <span className="text-slate-300">{row.label}</span>
                    <div className="font-mono font-bold">
                      <span className="text-slate-400">{row.cur}</span>
                      {!isMaxLevel && (
                        <>
                          <span className="mx-1.5 text-slate-600">→</span>
                          <span className={row.color}>{row.nxt}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* 3 Canon Awakening / Haki Milestones */}
              <div className="space-y-1.5 text-[11px]">
                {[
                  { req: 3, text: isEn ? meta.milestones.lv3En : meta.milestones.lv3Vi },
                  { req: 6, text: isEn ? meta.milestones.lv6En : meta.milestones.lv6Vi },
                  { req: 10, text: isEn ? meta.milestones.lv10En : meta.milestones.lv10Vi },
                ].map((m) => {
                  const activeMilestone = currentLevel >= m.req;
                  return (
                    <div
                      key={m.req}
                      className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 ${
                        activeMilestone
                          ? 'border-emerald-400/40 bg-emerald-950/30 text-emerald-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400'
                      }`}
                    >
                      {activeMilestone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                      ) : (
                        <Shield className="h-3.5 w-3.5 shrink-0 text-slate-500 mt-0.5" />
                      )}
                      <span>{m.text}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Prerequisites Check + Upgrade Buttons */}
            <div className="pt-2.5 border-t border-slate-800 space-y-2 shrink-0">
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-2.5 space-y-1.5 text-xs">
                <div className="font-bold text-slate-300">
                  {isEn ? 'Refinement Prerequisites:' : 'Điều Kiện Tinh Luyện Cao Cấp:'}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 min-w-0 ${
                      isHeroOwned ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'
                    }`}
                  >
                    {isHeroOwned ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    )}
                    <span className="break-words">
                      {isHeroOwned
                        ? isEn
                          ? `Base Hero Owned (${selectedFighterName})`
                          : `Đã sở hữu tướng gốc (${selectedFighterName})`
                        : isEn
                          ? `Requires Base Hero (${selectedFighterName})`
                          : `Cần sở hữu nhân vật gốc (${selectedFighterName})`}
                    </span>
                  </span>
                  {!isHeroOwned && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onInspectHero(selectedId);
                      }}
                      className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10px] font-black whitespace-nowrap cursor-pointer shrink-0"
                    >
                      {isEn ? 'Unlock Hero' : 'Mở Tướng Gốc'}
                    </button>
                  )}
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 min-w-0 ${
                    isBountyUnlocked ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'
                  }`}
                >
                  {isBountyUnlocked ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                  )}
                  <span className="break-words">
                    {isBountyUnlocked
                      ? isEn
                        ? `Bounty ≥ 100,000,000 ฿ (Reached ${formatBountyCompact(highestBounty, lang)})`
                        : `Truy Nã ≥ 100,000,000 ฿ (Đạt ${formatBountyCompact(highestBounty, lang)})`
                      : isEn
                        ? `Bounty ≥ 100,000,000 ฿ (Current: ${highestBounty.toLocaleString('en-US')} ฿)`
                        : `Truy Nã ≥ 100,000,000 ฿ (Hiện tại: ${highestBounty.toLocaleString('en-US')} ฿)`}
                  </span>
                </div>
              </div>

              {isMaxLevel ? (
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 py-3 px-4 text-center font-display text-sm font-black text-emerald-200">
                  <Crown className="h-4 w-4 text-amber-300 shrink-0" />
                  <span>
                    {isEn
                      ? 'MAX MASTERY REACHED (LV.10/10)'
                      : 'ĐÃ ĐẠT CẢNH GIỚI TINH LUYỆN TỐI ĐA (CẤP 10/10)'}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="mastery-upgrade-gold-btn"
                    disabled={!canUpgrade}
                    onClick={() => void handleUpgradeMastery('GOLD')}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2.5 px-3 text-xs font-black transition-all whitespace-nowrap ${
                      canUpgrade
                        ? 'border border-amber-200 bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-[0_4px_16px_rgba(251,191,36,0.28)] cursor-pointer'
                        : 'bg-slate-800/80 border border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Coins className="h-3.5 w-3.5 shrink-0" />
                      <span>{isEn ? 'Refine with Gold' : 'Tinh Luyện Bằng Vàng'}</span>
                    </span>
                    <span className="font-mono-num text-[11px]">
                      {nextCost.gold.toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="mastery-upgrade-kc-btn"
                    disabled={!canUpgrade}
                    onClick={() => void handleUpgradeMastery('DIAMONDS')}
                    className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2.5 px-3 text-xs font-black transition-all whitespace-nowrap ${
                      canUpgrade
                        ? 'border border-cyan-200 bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-[0_4px_16px_rgba(34,211,238,0.28)] cursor-pointer'
                        : 'bg-slate-800/80 border border-slate-700 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Gem className="h-3.5 w-3.5 shrink-0" />
                      <span>{isEn ? 'Refine with Gems' : 'Tinh Luyện Bằng KC'}</span>
                    </span>
                    <span className="font-mono-num text-[11px]">
                      {nextCost.diamonds} {isEn ? 'Gems' : 'KC'}
                    </span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInspectHero(selectedId);
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400/60 py-2 px-3 text-xs font-bold text-slate-200 cursor-pointer text-center leading-snug"
              >
                <Swords className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <span>
                  {isEn
                    ? `View 3D Model, Forms & Runes for ${selectedFighterName}`
                    : `Xem Mô Hình 3D, Dạng Biến Hình & Bảng Ngọc Của ${selectedFighterName}`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* ==================== EXPANDED 3D DEVIL FRUIT INSPECTOR OVERLAY ==================== */}
        {fruit3DInspectOpen && meta.path === 'DEVIL_FRUIT' && (
          <div
            data-testid="devil-fruit-3d-inspector-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-6"
          >
            <div className="relative flex flex-col w-full max-w-md rounded-2xl border-2 border-amber-400/65 bg-gradient-to-b from-[#0b1228] via-[#090d1f] to-[#070a16] shadow-[0_24px_80px_rgba(0,0,0,0.95)] overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 bg-slate-900/70">
                <div className="min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                    {isEn ? meta.classificationEn : meta.classificationVi}
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-white truncate">
                    {isEn ? meta.powerNameEn : meta.powerNameVi} · {selectedFighterName}
                  </h3>
                </div>
                <button
                  type="button"
                  data-testid="close-fruit-3d-inspector-btn"
                  onClick={() => setFruit3DInspectOpen(false)}
                  aria-label={isEn ? 'Close 3D Inspector' : 'Đóng soi 3D'}
                  className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400 p-2 text-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative w-full h-[250px] sm:h-[290px] flex items-center justify-center overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-64 h-64 rounded-full blur-3xl opacity-35"
                  style={{
                    background: `radial-gradient(circle, ${meta.accentHex}, ${meta.secondaryHex}55, transparent 70%)`,
                  }}
                />
                <DevilFruit3DViewer
                  fighterId={selectedId}
                  accentHex={meta.accentHex}
                  secondaryHex={meta.secondaryHex}
                  masteryLevel={currentLevel}
                  variant="stage"
                  autoRotate={fruitAutoRotate}
                  showOutline={fruitShowOutline}
                  zoomStepSignal={fruitZoomStep}
                  resetSignal={fruitResetSeq}
                  className="w-full h-full"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/90 px-4 py-3">
                <span className="text-xs text-slate-300 font-semibold">
                  {isEn
                    ? 'Drag 360° to orbit · Scroll wheel or buttons to zoom'
                    : 'Kéo chuột xoay 360° · Lăn chuột hoặc nhấn nút để phóng to/thu nhỏ'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFruitAutoRotate((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      fruitAutoRotate
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {fruitAutoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isEn ? (fruitAutoRotate ? 'Pause Spin' : 'Auto Spin') : fruitAutoRotate ? 'Tạm Dừng' : 'Tự Xoay'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFruitShowOutline((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      fruitShowOutline
                        ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span>{isEn ? 'Anime Ink' : 'Viền Anime'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFruitZoomStep((prev) => ({ dir: 1, seq: (prev?.seq ?? 0) + 1 }))}
                    aria-label={isEn ? 'Zoom in' : 'Phóng to'}
                    className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400 p-1.5 text-slate-200 cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFruitZoomStep((prev) => ({ dir: -1, seq: (prev?.seq ?? 0) + 1 }))}
                    aria-label={isEn ? 'Zoom out' : 'Thu nhỏ'}
                    className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400 p-1.5 text-slate-200 cursor-pointer"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFruitResetSeq((n) => n + 1)}
                    aria-label={isEn ? 'Reset angle' : 'Đặt lại góc nhìn'}
                    className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-amber-400 p-1.5 text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
