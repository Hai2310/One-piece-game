/**
 * Shared One Piece Anime Companion Pet & Mascot Sanctuary Catalog (`shared/petsCatalog.ts`)
 * Used identically by Backend (`store.ts`, `services.ts`) and Client (`PetSanctuaryModal.tsx`, `TitleScreen.tsx`, `GameEngine.ts`, `App.tsx`).
 *
 * Features 10 Canon One Piece Mascot Companions strictly categorized into:
 * 1. Starter / Gold (`GOLD_OR_STARTER`): Karoo
 * 2. Event-Exclusive (`EVENT_ONLY` — NEVER directly sold for Gold/Diamonds; earned by completing Anime Events):
 *    Kung-Fu Dugong, Laboon, Bepo, Golden Den Den Mushi
 * 3. Premium Paid / VIP / Cumulative Top-Up Mythics (`PAID_PREMIUM`, `EVENT_TOPUP_EXCLUSIVE`, `VIP_OR_MYTHIC`):
 *    Chopper Chibi, Zeus, Prometheus, Ratatoskr (Elbaf), Thousand Sunny Lion Spirit
 */

export type PetId =
  | 'pet_karoo'
  | 'pet_kungfu_dugong'
  | 'pet_laboon'
  | 'pet_bepo'
  | 'pet_denden_gold'
  | 'pet_chopper_chibi'
  | 'pet_zeus'
  | 'pet_prometheus'
  | 'pet_ragnir_squirrel'
  | 'pet_sunny_spirit';

export const ALL_PET_IDS: readonly PetId[] = [
  'pet_karoo',
  'pet_kungfu_dugong',
  'pet_laboon',
  'pet_bepo',
  'pet_denden_gold',
  'pet_chopper_chibi',
  'pet_zeus',
  'pet_prometheus',
  'pet_ragnir_squirrel',
  'pet_sunny_spirit',
] as const;

export type PetRarity = 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export type PetUnlockSource =
  | 'GOLD_OR_STARTER'
  | 'EVENT_ONLY'
  | 'PAID_PREMIUM'
  | 'EVENT_TOPUP_EXCLUSIVE'
  | 'VIP_OR_MYTHIC';

export type PetUnlockMethod = 'GOLD' | 'DIAMONDS' | 'EVENT' | 'VIP';

export type PetEventRequirementType =
  | 'WINS'
  | 'LOGIN_STREAK'
  | 'INVITE_OR_CODE'
  | 'BOUNTY';

export interface PetEventRequirement {
  type: PetEventRequirementType;
  target: number;
}

export interface PetBaseBonuses {
  bonusHp: number;
  attackPct: number;
  critRatePct: number;
  critDamagePct: number;
  regenHpPerSec: number;
  goldBonusPct: number;
  bountyBonusPct: number;
  moveSpeedPct: number;
  defensePct: number;
  armorPenPct: number;
  rageGainPct: number;
  skillDamagePct: number;
}

export interface PetActiveBonuses {
  bonusHp: number;
  attackPct: number;
  critRatePct: number;
  critDamagePct: number;
  regenHpPerSec: number;
  goldBonusPct: number;
  bountyBonusPct: number;
  moveSpeedPct: number;
  defensePct: number;
  armorPenPct: number;
  rageGainPct: number;
  skillDamagePct: number;
}

export interface PetVisualTheme {
  accentHex: string;
  secondaryHex: string;
  auraHex: string;
  favoriteFoodVi: string;
  favoriteFoodEmoji: string;
  followMotion: 'GROUND_HOP' | 'GROUND_MARTIAL' | 'FLOAT_CLOUD' | 'FLOAT_SPIRIT';
  scale3d: number;
  hoverOffsetY: number;
}

export interface PetCatalogEntry {
  id: PetId;
  nameVi: string;
  nameEn: string;
  originArcVi: string;
  loreVi: string;
  rarity: PetRarity;
  unlockSource: PetUnlockSource;
  /** 0 when `EVENT_ONLY` or Diamond/VIP exclusive */
  goldPrice: number;
  /** 0 when `EVENT_ONLY` (cannot be directly purchased!) */
  diamondPrice: number;
  /** Optional VIP level that unlocks this pet at no Diamond cost via VIP privilege */
  vipUnlockLevel?: number;
  /** Vietnamese unlock banner for Paid / VIP pets */
  packLabelVi?: string;
  /** Vietnamese event mission title for Event-Exclusive or Cumulative Top-Up Event pets */
  eventTitleVi?: string;
  /** Structured event mission requirement for `EVENT_ONLY` pets */
  eventRequirement?: PetEventRequirement;
  /** 3D `.glb` companion asset path rendered following the hero in 3D Lobby & Arena */
  modelPath: string;
  /** Concise Vietnamese combat & economy buff summary */
  buffSummaryVi: string;
  /** Concise English buff summary */
  buffSummaryEn: string;
  /** Level 1 base combat/economy bonuses (scales up to `PET_MAX_LEVEL = 20`) */
  baseBonuses: PetBaseBonuses;
  /** Styling, favorite snack, and 3D companion movement metadata */
  visual: PetVisualTheme;
}

export const PET_MIN_LEVEL = 1;
export const PET_MAX_LEVEL = 20;
export const PET_SUPER_FEED_LEVEL_STEP = 3;

export const PETS_CATALOG: readonly PetCatalogEntry[] = [
  // ==================== 1. STARTER / GOLD COMPANION ====================
  {
    id: 'pet_karoo',
    nameVi: 'Vịt Siêu Tốc Karoo (Alabasta)',
    nameEn: 'Super Spot-Billed Duck Karoo',
    originArcVi: 'Vương Quốc Cát Alabasta',
    loreVi:
      'Đội trưởng Đội Vịt Siêu Tốc trung thành bậc nhất của Công chúa Vivi, đội mũ len đốm và đeo bình nước băng qua bão cát để tiếp sức cho chủ nhân.',
    rarity: 'RARE',
    unlockSource: 'GOLD_OR_STARTER',
    goldPrice: 3_500,
    diamondPrice: 120,
    packLabelVi: 'Khởi Đầu Thân Thiện: 3,500 Vàng hoặc 120 KC',
    modelPath: '/models/pets/pet_karoo_duck.glb',
    buffSummaryVi: '+4% Tốc Độ Di Chuyển & +6% Vàng Trận',
    buffSummaryEn: '+4% Move Speed & +6% Match Gold',
    baseBonuses: {
      bonusHp: 45,
      attackPct: 2,
      critRatePct: 0,
      critDamagePct: 0,
      regenHpPerSec: 1,
      goldBonusPct: 6,
      bountyBonusPct: 3,
      moveSpeedPct: 4,
      defensePct: 0,
      armorPenPct: 0,
      rageGainPct: 0,
      skillDamagePct: 0,
    },
    visual: {
      accentHex: '#facc15',
      secondaryHex: '#38bdf8',
      auraHex: '#fde047',
      favoriteFoodVi: 'Nước Mát Oasis & Hạt Ngũ Cốc',
      favoriteFoodEmoji: '🌾',
      followMotion: 'GROUND_HOP',
      scale3d: 0.58,
      hoverOffsetY: 0,
    },
  },

  // ==================== 2–5. EVENT-EXCLUSIVE PETS (NOT DIRECTLY PURCHASABLE!) ====================
  {
    id: 'pet_kungfu_dugong',
    nameVi: 'Hải Cẩu Võ Sư Kung-Fu Dugong',
    nameEn: 'Master Kung-Fu Dugong',
    originArcVi: 'Bờ Biển Võ Đường Alabasta',
    loreVi:
      'Đệ tử ruột bái Luffy làm sư phụ! Mang mai rùa lục bảo sau lưng và đai trán võ đạo, tung quyền cước Haki cực kỳ nhiệt huyết bên cạnh chủ nhân.',
    rarity: 'EPIC',
    unlockSource: 'EVENT_ONLY',
    goldPrice: 0,
    diamondPrice: 0,
    eventTitleVi: 'Sự Kiện Võ Đường Alabasta: Thắng 3 Trận Đấu',
    eventRequirement: {
      type: 'WINS',
      target: 3,
    },
    modelPath: '/models/pets/pet_kungfu_dugong.glb',
    buffSummaryVi: '+6% Công Kích & +8% Phá Giáp',
    buffSummaryEn: '+6% Attack Power & +8% Armor Penetration',
    baseBonuses: {
      bonusHp: 75,
      attackPct: 6,
      critRatePct: 3,
      critDamagePct: 5,
      regenHpPerSec: 1.5,
      goldBonusPct: 4,
      bountyBonusPct: 4,
      moveSpeedPct: 2,
      defensePct: 2,
      armorPenPct: 8,
      rageGainPct: 4,
      skillDamagePct: 4,
    },
    visual: {
      accentHex: '#10b981',
      secondaryHex: '#ef4444',
      auraHex: '#34d399',
      favoriteFoodVi: 'Thịt Hải Vương Nướng Đậm Đà',
      favoriteFoodEmoji: '🍖',
      followMotion: 'GROUND_MARTIAL',
      scale3d: 0.54,
      hoverOffsetY: 0,
    },
  },
  {
    id: 'pet_laboon',
    nameVi: 'Cá Voi Đảo Đôi Laboon',
    nameEn: 'Twin Cape Whale Laboon',
    originArcVi: 'Mũi Sinh Đôi Reverse Mountain',
    loreVi:
      'Chú cá voi khổng lồ mang biểu tượng Mũ Rơm khắc trên trán, giữ trọn lời hứa 50 năm cùng nhạc công Brook và che chắn sóng dữ cho đồng đội.',
    rarity: 'EPIC',
    unlockSource: 'EVENT_ONLY',
    goldPrice: 0,
    diamondPrice: 0,
    eventTitleVi: 'Sự Kiện Lời Hứa Brook: Điểm Danh 3 Ngày',
    eventRequirement: {
      type: 'LOGIN_STREAK',
      target: 3,
    },
    modelPath: '/models/pets/pet_laboon_whale.glb',
    buffSummaryVi: '+140 Máu Tối Đa & +5% Giáp',
    buffSummaryEn: '+140 Max HP & +5% Defense',
    baseBonuses: {
      bonusHp: 140,
      attackPct: 3,
      critRatePct: 0,
      critDamagePct: 0,
      regenHpPerSec: 3,
      goldBonusPct: 5,
      bountyBonusPct: 5,
      moveSpeedPct: 0,
      defensePct: 5,
      armorPenPct: 0,
      rageGainPct: 5,
      skillDamagePct: 0,
    },
    visual: {
      accentHex: '#38bdf8',
      secondaryHex: '#818cf8',
      auraHex: '#7dd3fc',
      favoriteFoodVi: 'Mực Khổng Lồ & Giai Điệu Binks Sake',
      favoriteFoodEmoji: '🎵',
      followMotion: 'FLOAT_SPIRIT',
      scale3d: 0.64,
      hoverOffsetY: 0.25,
    },
  },
  {
    id: 'pet_bepo',
    nameVi: 'Gấu Võ Thuật Bepo (Băng Heart)',
    nameEn: 'Martial Polar Bear Bepo',
    originArcVi: 'Hoa Tiêu Băng Hải Tặc Heart · Zou',
    loreVi:
      'Tộc Mink gấu trắng mặc đồ bay màu cam của Trafalgar Law — vừa đáng yêu hay xin lỗi vừa bùng nổ cước pháp Sulong chí mạng khi chủ nhân lâm nguy!',
    rarity: 'LEGENDARY',
    unlockSource: 'EVENT_ONLY',
    goldPrice: 0,
    diamondPrice: 0,
    eventTitleVi: 'Sự Kiện Liên Minh Hải Tặc: Nhập Mã / Mời 1 Đồng Đội',
    eventRequirement: {
      type: 'INVITE_OR_CODE',
      target: 1,
    },
    modelPath: '/models/pets/pet_bepo_bear.glb',
    buffSummaryVi: '+8% Tỷ Lệ Chí Mạng & +12% ST Chí Mạng',
    buffSummaryEn: '+8% Crit Rate & +12% Crit Damage',
    baseBonuses: {
      bonusHp: 110,
      attackPct: 5,
      critRatePct: 8,
      critDamagePct: 12,
      regenHpPerSec: 2,
      goldBonusPct: 6,
      bountyBonusPct: 8,
      moveSpeedPct: 3,
      defensePct: 2,
      armorPenPct: 4,
      rageGainPct: 6,
      skillDamagePct: 5,
    },
    visual: {
      accentHex: '#f97316',
      secondaryHex: '#f8fafc',
      auraHex: '#fb923c',
      favoriteFoodVi: 'Kem Đá Tuyết Bắc Cực & Cá Hồi',
      favoriteFoodEmoji: '🍧',
      followMotion: 'GROUND_MARTIAL',
      scale3d: 0.58,
      hoverOffsetY: 0,
    },
  },
  {
    id: 'pet_denden_gold',
    nameVi: 'Ốc Sên Truyền Tin Hoàng Kim',
    nameEn: 'Golden Buster Den Den Mushi',
    originArcVi: 'Báu Vật Tổng Bộ & Kho Báu Đại Hải Trình',
    loreVi:
      'Ốc sên truyền tin đúc bằng vàng ròng nguyên khối phát sóng Haki tài lộc Purupuru — nhân bội chiến lợi phẩm Beri và khuếch đại tốc tích Nộ toàn trận!',
    rarity: 'LEGENDARY',
    unlockSource: 'EVENT_ONLY',
    goldPrice: 0,
    diamondPrice: 0,
    eventTitleVi: 'Sự Kiện Thợ Săn Hải Tặc: Đạt Truy Nã 30,000,000 Beri',
    eventRequirement: {
      type: 'BOUNTY',
      target: 30_000_000,
    },
    modelPath: '/models/pets/pet_denden_gold.glb',
    buffSummaryVi: '+20% Vàng Trận & +12% Tốc Tích Nộ',
    buffSummaryEn: '+20% Match Gold & +12% Rage Gain',
    baseBonuses: {
      bonusHp: 95,
      attackPct: 4,
      critRatePct: 3,
      critDamagePct: 6,
      regenHpPerSec: 2.5,
      goldBonusPct: 20,
      bountyBonusPct: 12,
      moveSpeedPct: 0,
      defensePct: 4,
      armorPenPct: 0,
      rageGainPct: 12,
      skillDamagePct: 4,
    },
    visual: {
      accentHex: '#eab308',
      secondaryHex: '#fef08a',
      auraHex: '#facc15',
      favoriteFoodVi: 'Lá Bắp Cải Ngọc Lục Bảo',
      favoriteFoodEmoji: '🥬',
      followMotion: 'GROUND_HOP',
      scale3d: 0.5,
      hoverOffsetY: 0,
    },
  },

  // ==================== 6–10. PREMIUM PAID / VIP / MYTHIC SANCTUARY PETS ====================
  {
    id: 'pet_chopper_chibi',
    nameVi: 'Bác Sĩ Tuần Lộc Chopper Kẹo Bông',
    nameEn: 'Cotton Candy Lover Tony Tony Chopper',
    originArcVi: 'Vương Quốc Hoa Anh Đào Drum · Băng Mũ Rơm',
    loreVi:
      'Thần y tuần Lộc mũi xanh đội mũ hồng chữ X huyền thoại! Đi theo rải phấn hoa anh đào Sakura và túi thuốc Rumble hồi phục sinh lực liên tục trong giao tranh.',
    rarity: 'LEGENDARY',
    unlockSource: 'PAID_PREMIUM',
    goldPrice: 0,
    diamondPrice: 480,
    vipUnlockLevel: 1,
    packLabelVi: 'Mở Khóa Trả Phí: 480 KC hoặc Đặc Quyền VIP 1+',
    modelPath: '/models/pets/pet_chopper_chibi.glb',
    buffSummaryVi: 'Hồi +18 HP mỗi 3 giây trong trận & +180 Máu Tối Đa!',
    buffSummaryEn: 'Regenerates +18 HP every 3s in battle & +180 Max HP!',
    baseBonuses: {
      bonusHp: 180,
      attackPct: 5,
      critRatePct: 3,
      critDamagePct: 6,
      regenHpPerSec: 6, // 6 HP/s === +18 HP every 3 seconds!
      goldBonusPct: 8,
      bountyBonusPct: 8,
      moveSpeedPct: 2,
      defensePct: 4,
      armorPenPct: 0,
      rageGainPct: 6,
      skillDamagePct: 5,
    },
    visual: {
      accentHex: '#f472b6',
      secondaryHex: '#38bdf8',
      auraHex: '#f9a8d4',
      favoriteFoodVi: 'Kẹo Bông Gòn Ngọt Lịm',
      favoriteFoodEmoji: '🍭',
      followMotion: 'GROUND_HOP',
      scale3d: 0.56,
      hoverOffsetY: 0,
    },
  },
  {
    id: 'pet_zeus',
    nameVi: 'Mây Thần Sấm Zeus',
    nameEn: 'Thundercloud Homie Zeus',
    originArcVi: 'Đảo Bánh Whole Cake · Bạn Đồng Hành Clima-Tact',
    loreVi:
      'Đám mây linh hồn đội mũ lưỡi trai tinh nghịch mang dòng điện sấm sét vạn vôn! Bay lượn quanh vai chủ nhân, phóng hồ quang lôi điện cường hóa sát thương kỹ năng.',
    rarity: 'MYTHIC',
    unlockSource: 'PAID_PREMIUM',
    goldPrice: 0,
    diamondPrice: 880,
    vipUnlockLevel: 2,
    packLabelVi: 'Mở Khóa Trả Phí: 880 KC hoặc Đặc Quyền VIP 2+',
    modelPath: '/models/pets/pet_zeus_cloud.glb',
    buffSummaryVi: '+12% Sát Thương Kỹ Năng & Giật Sét Hỗ Trợ!',
    buffSummaryEn: '+12% Skill Damage & Chain Lightning Assist!',
    baseBonuses: {
      bonusHp: 160,
      attackPct: 10,
      critRatePct: 6,
      critDamagePct: 10,
      regenHpPerSec: 3.5,
      goldBonusPct: 10,
      bountyBonusPct: 12,
      moveSpeedPct: 3,
      defensePct: 3,
      armorPenPct: 5,
      rageGainPct: 10,
      skillDamagePct: 12,
    },
    visual: {
      accentHex: '#38bdf8',
      secondaryHex: '#facc15',
      auraHex: '#67e8f9',
      favoriteFoodVi: 'Trứng Mây Sấm Sét Nami',
      favoriteFoodEmoji: '⚡',
      followMotion: 'FLOAT_CLOUD',
      scale3d: 0.62,
      hoverOffsetY: 0.55,
    },
  },
  {
    id: 'pet_prometheus',
    nameVi: 'Mặt Trời Lửa Prometheus',
    nameEn: 'Blazing Sun Homie Prometheus',
    originArcVi: 'Lãnh Địa Tứ Hoàng Totto Land · Onigashima',
    loreVi:
      'Mặt trời rực lửa mang linh hồn Tứ Hoàng với nụ cười rực cháy bất diệt! Tỏa hào quang thái dương thiêu đốt xung quanh đấu sĩ và bứt phá mạnh mẽ Công Kích.',
    rarity: 'MYTHIC',
    unlockSource: 'PAID_PREMIUM',
    goldPrice: 0,
    diamondPrice: 1_280,
    vipUnlockLevel: 3,
    packLabelVi: 'Mở Khóa Trả Phí: 1,280 KC hoặc Đặc Quyền VIP 3+',
    modelPath: '/models/pets/pet_prometheus_sun.glb',
    buffSummaryVi: '+15% Công Kích & Đòn Đánh Gây Thiêu Đốt!',
    buffSummaryEn: '+15% Attack Power & Solar Burn Strikes!',
    baseBonuses: {
      bonusHp: 190,
      attackPct: 15,
      critRatePct: 6,
      critDamagePct: 14,
      regenHpPerSec: 4,
      goldBonusPct: 12,
      bountyBonusPct: 15,
      moveSpeedPct: 3,
      defensePct: 3,
      armorPenPct: 8,
      rageGainPct: 10,
      skillDamagePct: 12,
    },
    visual: {
      accentHex: '#f97316',
      secondaryHex: '#ef4444',
      auraHex: '#fb923c',
      favoriteFoodVi: 'Ngọn Lửa Thái Dương Nguyên Bản',
      favoriteFoodEmoji: '🔥',
      followMotion: 'FLOAT_SPIRIT',
      scale3d: 0.64,
      hoverOffsetY: 0.62,
    },
  },
  {
    id: 'pet_ragnir_squirrel',
    nameVi: 'Sóc Sét Thần Thoại Ratatoskr (Elbaf)',
    nameEn: 'Mythic Thunder Squirrel Ratatoskr',
    originArcVi: 'Thánh Địa Chiến Binh Khổng Lồ Elbaf · Cây Thế Giới Yggdrasil',
    loreVi:
      'Thần thú sóc tím-hoàng kim phóng tia chớp Haki Ragnir trên tán cây Yggdrasil xứ Elbaf! Linh vật độc quyền Sự Kiện Nạp Tích Lũy ban phát tốc hồi Nộ và sát thương chí mạng sấm rền.',
    rarity: 'MYTHIC',
    unlockSource: 'EVENT_TOPUP_EXCLUSIVE',
    goldPrice: 0,
    diamondPrice: 1_880,
    vipUnlockLevel: 4,
    eventTitleVi: 'Sự Kiện Nạp Tích Lũy / Đặc Quyền VIP 4+ hoặc 1,880 KC',
    packLabelVi: 'Sự Kiện Nạp Tích Lũy / Đặc Quyền VIP 4+ hoặc 1,880 KC',
    modelPath: '/models/pets/pet_ragnir_squirrel.glb',
    buffSummaryVi: '+18% ST Chí Mạng, +15% Tốc Hồi Nộ & +250 HP!',
    buffSummaryEn: '+18% Crit Damage, +15% Rage Gain & +250 Max HP!',
    baseBonuses: {
      bonusHp: 250,
      attackPct: 11,
      critRatePct: 8,
      critDamagePct: 18,
      regenHpPerSec: 4.5,
      goldBonusPct: 18,
      bountyBonusPct: 20,
      moveSpeedPct: 5,
      defensePct: 4,
      armorPenPct: 8,
      rageGainPct: 15,
      skillDamagePct: 14,
    },
    visual: {
      accentHex: '#a855f7',
      secondaryHex: '#facc15',
      auraHex: '#c084fc',
      favoriteFoodVi: 'Hạt Dẻ Sấm Sét Yggdrasil',
      favoriteFoodEmoji: '🌰',
      followMotion: 'FLOAT_SPIRIT',
      scale3d: 0.56,
      hoverOffsetY: 0.38,
    },
  },
  {
    id: 'pet_sunny_spirit',
    nameVi: 'Linh Hồn Sư Tử Tàu Thousand Sunny',
    nameEn: 'Thousand Sunny Lion Klabautermann',
    originArcVi: 'Chiến Hạm Vua Hải Tặc Tương Lai · Tân Thế Giới',
    loreVi:
      'Tinh linh Klabautermann hóa thân từ đầu sư tử vàng rực của chiến hạm Thousand Sunny! Tỏa hào quang Gaon Cannon hoàng kim hộ mệnh chủ nhân ở cả Sảnh Chờ lẫn Đấu Trường 3D.',
    rarity: 'MYTHIC',
    unlockSource: 'VIP_OR_MYTHIC',
    goldPrice: 0,
    diamondPrice: 2_680,
    vipUnlockLevel: 5,
    packLabelVi: 'Thần Thú Tối Thượng: 2,680 KC hoặc Đặc Quyền VIP 5+',
    modelPath: '/models/pets/pet_sunny_spirit.glb',
    buffSummaryVi: '+350 Máu Tối Đa, +16% Toàn Bộ Sát Thương & +30% Truy Nã!',
    buffSummaryEn: '+350 Max HP, +16% All Damage & +30% Bounty Gain!',
    baseBonuses: {
      bonusHp: 350,
      attackPct: 16,
      critRatePct: 9,
      critDamagePct: 16,
      regenHpPerSec: 6.5,
      goldBonusPct: 26,
      bountyBonusPct: 30,
      moveSpeedPct: 5,
      defensePct: 6,
      armorPenPct: 10,
      rageGainPct: 16,
      skillDamagePct: 16,
    },
    visual: {
      accentHex: '#fbbf24',
      secondaryHex: '#ef4444',
      auraHex: '#fde047',
      favoriteFoodVi: 'Cola Siêu Năng Lượng Franky & Thịt Đại Tiệc',
      favoriteFoodEmoji: '👑',
      followMotion: 'FLOAT_SPIRIT',
      scale3d: 0.68,
      hoverOffsetY: 0.5,
    },
  },
] as const;

const PET_MAP_BY_ID: ReadonlyMap<string, PetCatalogEntry> = new Map(
  PETS_CATALOG.map((pet) => [pet.id, pet])
);

export function isValidPetId(id: unknown): id is PetId {
  return typeof id === 'string' && PET_MAP_BY_ID.has(id);
}

export function getPetById(petId: PetId | string | null | undefined): PetCatalogEntry | undefined {
  if (!petId) return undefined;
  return PET_MAP_BY_ID.get(petId);
}

export function clampPetLevel(level: number | null | undefined): number {
  if (typeof level !== 'number' || !Number.isFinite(level)) {
    return PET_MIN_LEVEL;
  }
  return Math.max(PET_MIN_LEVEL, Math.min(PET_MAX_LEVEL, Math.floor(level)));
}

/**
 * Level scaling multiplier (`Lv.1 = 1.00x` -> `Lv.20 = 2.14x`, +6% per feeding level).
 */
export function getPetLevelMultiplier(level: number): number {
  const clamped = clampPetLevel(level);
  return Number((1 + (clamped - 1) * 0.06).toFixed(4));
}

export interface PetFeedCost {
  currentLevel: number;
  isMaxLevel: boolean;
  /** Standard Berry feeding cost (+1 Pet Level) */
  goldCost: number;
  /** Sea King Royal Feast Diamond cost (+3 Pet Levels instantly, clamped to `PET_MAX_LEVEL`) */
  diamondSuperFeedCost: number;
  goldLevelsGain: number;
  diamondLevelsGain: number;
}

/**
 * Computes Gold (+1 Lv) and Super-Feed Diamond (+3 Lv) feeding costs for `currentLevel` (`1..20`).
 */
export function getPetFeedCost(currentLevel: number): PetFeedCost {
  const clamped = clampPetLevel(currentLevel);
  if (clamped >= PET_MAX_LEVEL) {
    return {
      currentLevel: PET_MAX_LEVEL,
      isMaxLevel: true,
      goldCost: 0,
      diamondSuperFeedCost: 0,
      goldLevelsGain: 0,
      diamondLevelsGain: 0,
    };
  }

  const step = clamped - 1;
  const goldCost = Math.round(450 + step * 240 + Math.pow(step, 1.45) * 42);
  const diamondLevelsGain = Math.min(PET_SUPER_FEED_LEVEL_STEP, PET_MAX_LEVEL - clamped);
  const fullSuperCost = Math.round(32 + step * 8.5);
  const diamondSuperFeedCost = Math.max(
    15,
    Math.round((fullSuperCost * diamondLevelsGain) / PET_SUPER_FEED_LEVEL_STEP)
  );

  return {
    currentLevel: clamped,
    isMaxLevel: false,
    goldCost,
    diamondSuperFeedCost,
    goldLevelsGain: 1,
    diamondLevelsGain,
  };
}

const ZERO_PET_BONUSES: PetActiveBonuses = {
  bonusHp: 0,
  attackPct: 0,
  critRatePct: 0,
  critDamagePct: 0,
  regenHpPerSec: 0,
  goldBonusPct: 0,
  bountyBonusPct: 0,
  moveSpeedPct: 0,
  defensePct: 0,
  armorPenPct: 0,
  rageGainPct: 0,
  skillDamagePct: 0,
};

/**
 * Computes the active combat & LiveOps bonuses granted by an equipped companion pet at `level` (`1..20`).
 * Safely returns all-zero bonuses when `petId` is `null` / `undefined` or unrecognized.
 */
export function computePetActiveBonuses(
  petId: PetId | string | null | undefined,
  level = 1
): PetActiveBonuses {
  const pet = getPetById(petId);
  if (!pet) {
    return { ...ZERO_PET_BONUSES };
  }

  const clamped = clampPetLevel(level);
  const mult = getPetLevelMultiplier(clamped);
  const growthLv = clamped - 1;
  const base = pet.baseBonuses;

  const round1 = (val: number): number => Math.round(val * 10) / 10;

  return {
    bonusHp: Math.round(base.bonusHp * mult + growthLv * 6),
    attackPct: round1(base.attackPct * mult),
    critRatePct: round1(base.critRatePct * mult),
    critDamagePct: round1(base.critDamagePct * mult),
    regenHpPerSec: round1(base.regenHpPerSec * mult),
    goldBonusPct: Math.round(base.goldBonusPct * mult),
    bountyBonusPct: Math.round(base.bountyBonusPct * mult),
    moveSpeedPct: round1(base.moveSpeedPct * mult),
    defensePct: round1(base.defensePct * mult),
    armorPenPct: round1(base.armorPenPct * mult),
    rageGainPct: round1(base.rageGainPct * mult),
    skillDamagePct: round1(base.skillDamagePct * mult),
  };
}

export interface PetEventProfileSnapshot {
  wins?: number;
  loginStreak?: number;
  referredByUid?: string | null;
  qualifiedInviteesCount?: number;
  mutualInviteCount?: number;
  appliedFriendCodes?: readonly string[];
  claimedInviteEventIds?: readonly string[];
  highestBounty?: number;
  bountyElo?: number;
}

export interface PetEventMissionStatus {
  isEventExclusive: boolean;
  requirementType: PetEventRequirementType | null;
  current: number;
  target: number;
  progressPct: number;
  completed: boolean;
  progressLabelVi: string;
}

/**
 * Evaluates live Event Mission progress for `EVENT_ONLY` pets directly from `ClientUserProfile` / `ServerUserAccount`.
 */
export function evaluatePetEventMission(
  pet: PetCatalogEntry,
  profile: PetEventProfileSnapshot | null | undefined
): PetEventMissionStatus {
  const req = pet.eventRequirement;
  if (!req) {
    return {
      isEventExclusive: pet.unlockSource === 'EVENT_ONLY',
      requirementType: null,
      current: 0,
      target: 1,
      progressPct: 0,
      completed: false,
      progressLabelVi: '',
    };
  }

  let current = 0;
  switch (req.type) {
    case 'WINS': {
      current = Math.max(0, Math.floor(profile?.wins ?? 0));
      break;
    }
    case 'LOGIN_STREAK': {
      current = Math.max(0, Math.floor(profile?.loginStreak ?? 0));
      break;
    }
    case 'INVITE_OR_CODE': {
      const inviteCount = Math.max(0, Math.floor(profile?.qualifiedInviteesCount ?? 0));
      const mutualCount = Math.max(0, Math.floor(profile?.mutualInviteCount ?? 0));
      const hasReferrer = profile?.referredByUid ? 1 : 0;
      const appliedCount = profile?.appliedFriendCodes?.length ?? 0;
      const claimedEvents = profile?.claimedInviteEventIds?.length ?? 0;
      current = inviteCount + mutualCount + hasReferrer + appliedCount + claimedEvents;
      break;
    }
    case 'BOUNTY': {
      current = Math.max(
        0,
        Math.floor(Math.max(profile?.highestBounty ?? 0, profile?.bountyElo ?? 0))
      );
      break;
    }
  }

  const target = Math.max(1, req.target);
  const completed = current >= target;
  const progressPct = Math.max(0, Math.min(100, Math.round((Math.min(current, target) / target) * 100)));

  let progressLabelVi = `${Math.min(current, target)} / ${target}`;
  if (req.type === 'WINS') {
    progressLabelVi = `${Math.min(current, target)} / ${target} Trận Thắng`;
  } else if (req.type === 'LOGIN_STREAK') {
    progressLabelVi = `${Math.min(current, target)} / ${target} Ngày Điểm Danh`;
  } else if (req.type === 'INVITE_OR_CODE') {
    progressLabelVi = `${Math.min(current, target)} / ${target} Đồng Đội Liên Minh`;
  } else if (req.type === 'BOUNTY') {
    progressLabelVi = `${Math.min(current, target).toLocaleString('en-US')} / ${target.toLocaleString('en-US')} ฿`;
  }

  return {
    isEventExclusive: pet.unlockSource === 'EVENT_ONLY',
    requirementType: req.type,
    current,
    target,
    progressPct,
    completed,
    progressLabelVi,
  };
}

export function isPetDirectPurchasable(pet: PetCatalogEntry): boolean {
  return pet.unlockSource !== 'EVENT_ONLY';
}

export function canUnlockPetViaVip(pet: PetCatalogEntry, playerVipLevel: number): boolean {
  return typeof pet.vipUnlockLevel === 'number' && playerVipLevel >= pet.vipUnlockLevel;
}
