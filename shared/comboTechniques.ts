import type { CustomSkillRarity, CustomSkillVfxArchetype } from './customSkillsCatalog.ts';

export type ComboTechniqueType =
  | 'chain_ext'
  | 'skill_cancel'
  | 'aerial'
  | 'flash_step'
  | 'ult_link';

export interface ComboTechniqueSpec {
  id: string;
  sequenceLabel: string;
  keys: string[];
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  rarity: CustomSkillRarity;
  goldPrice: number;
  diamondPrice: number;
  bonusDamage: number;
  accentHex: string;
  comboType?: ComboTechniqueType;
  hits?: number;
  guardBreak?: boolean;
  launch?: boolean;
  vfxArchetype?: CustomSkillVfxArchetype;
}

/** The combos sold in the shop. In a file of its own so the website can list them without loading every skill. */
export const COMBO_TECHNIQUE_CATALOG: readonly ComboTechniqueSpec[] = [
  {
    id: 'combo_5_hit',
    sequenceLabel: 'J → J → J → J → J',
    keys: ['J', 'J', 'J', 'J', 'J'],
    name: 'Liên Hoàn 5 Đòn · Cuồng Phong Blitz',
    nameEn: '5-Hit Storm Flurry Combo',
    description:
      'Mở rộng chuỗi đánh thường lên đòn thứ 5 tốc độ cao, quét sóng xung kích bán nguyệt và kéo đối thủ vào tầm kết liễu.',
    descriptionEn:
      'Extends your basic attack chain to a blistering 5th strike with a crescent shockwave and combo extension.',
    rarity: 'RARE',
    goldPrice: 1_200,
    diamondPrice: 55,
    bonusDamage: 92,
    accentHex: '#38bdf8',
    comboType: 'chain_ext',
    hits: 5,
    vfxArchetype: 'rankyaku_tempest',
  },
  {
    id: 'combo_6_hit',
    sequenceLabel: 'J → J → J → J → J → J',
    keys: ['J', 'J', 'J', 'J', 'J', 'J'],
    name: 'Cực Hạn 6 Liên Kích · Phá Thiên Chấn',
    nameEn: '6-Hit Apex Haki Crusher',
    description:
      'Mở khóa đòn thứ 6 cực đại bọc Haki Bá Vương làm nứt mặt sàn, hất tung đối thủ và hồi mạnh thanh Nộ.',
    descriptionEn:
      'Unlocks a devastating 6th Conqueror-coated apex blow that shatters the arena floor and surges Rage.',
    rarity: 'EPIC',
    goldPrice: 2_400,
    diamondPrice: 105,
    bonusDamage: 142,
    accentHex: '#f59e0b',
    comboType: 'chain_ext',
    hits: 6,
    guardBreak: true,
    launch: true,
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'combo_7_gatling',
    sequenceLabel: 'J → J → J → J → J → J → J',
    keys: ['J', 'J', 'J', 'J', 'J', 'J', 'J'],
    name: 'Thần Tốc 7 Liên Kích · Bá Vương Loạn Đả',
    nameEn: '7-Hit Conqueror Gatling Finisher',
    description:
      'Đỉnh cao chuỗi đánh thường 7 nhịp: bùng nổ mưa đòn Bá Vương xé gió kết thúc bằng cú nổ chấn động phá giáp tuyệt đối!',
    descriptionEn:
      'Pushes basic chains to a 7th Conqueror Gatling barrage that shatters guard and blasts enemies across the stage!',
    rarity: 'MYTHIC',
    goldPrice: 3_400,
    diamondPrice: 150,
    bonusDamage: 215,
    accentHex: '#ef4444',
    comboType: 'chain_ext',
    hits: 7,
    guardBreak: true,
    launch: true,
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'combo_jju',
    sequenceLabel: 'J → J → U',
    keys: ['J', 'J', 'U'],
    name: 'Liên Chiêu Hỏa Kích',
    nameEn: 'Blazing Cancel Finisher',
    description:
      'Sau 2 đòn đánh thường, tung ngay Tuyệt Kỹ 1 để ngắt nhịp bằng cú đấm/chém hỏa Haki thiêu đốt, hất tung và gây thêm sát thương!',
    descriptionEn:
      'Cancel your second basic hit into Special 1: a fiery Haki uppercut burst that burns and launches!',
    rarity: 'EPIC',
    goldPrice: 1_800,
    diamondPrice: 80,
    bonusDamage: 156,
    accentHex: '#fb7185',
    comboType: 'skill_cancel',
    hits: 3,
    launch: true,
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'combo_jji',
    sequenceLabel: 'J → J → I',
    keys: ['J', 'J', 'I'],
    name: 'Liên Chiêu Xuyên Tâm Haki',
    nameEn: 'Swift Haki Pierce Cancel',
    description:
      'Sau 2 đòn đánh thường, tung ngay Tuyệt Kỹ 2: mũi đâm Haki Lưu Anh xuyên thẳng qua thế thủ đối phương!',
    descriptionEn:
      'Cancel your second basic hit into Special 2: a lightning-fast Ryuo Haki thrust that pierces armor and breaks guard!',
    rarity: 'EPIC',
    goldPrice: 1_950,
    diamondPrice: 85,
    bonusDamage: 168,
    accentHex: '#22d3ee',
    comboType: 'skill_cancel',
    hits: 3,
    guardBreak: true,
    vfxArchetype: 'rokushiki_shigan_blitz',
  },
  {
    id: 'combo_jjju',
    sequenceLabel: 'J → J → J → U',
    keys: ['J', 'J', 'J', 'U'],
    name: 'Liên Chiêu Thăng Long Phá',
    nameEn: 'Rising Dragon Launcher',
    description:
      'Sau 3 đòn đánh thường, tung Tuyệt Kỹ 1 cuốn đối thủ lên không trung bằng xoáy rồng Haki để mở chuỗi không chiến!',
    descriptionEn:
      'After three basic hits, Special 1 spirals upward in a dragon vortex that launches foes sky-high!',
    rarity: 'LEGENDARY',
    goldPrice: 2_300,
    diamondPrice: 100,
    bonusDamage: 182,
    accentHex: '#10b981',
    comboType: 'skill_cancel',
    hits: 4,
    launch: true,
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'combo_jjji',
    sequenceLabel: 'J → J → J → I',
    keys: ['J', 'J', 'J', 'I'],
    name: 'Liên Chiêu Bão Sét Haki',
    nameEn: 'Conqueror Storm Cancel',
    description:
      'Sau 3 đòn đánh thường, tung ngay Tuyệt Kỹ 2 để giải phóng cơn lốc sét Haki đa kích phá vỡ hoàn toàn phòng thủ đối phương!',
    descriptionEn:
      'After three basic hits, Special 2 unleashes a guard-breaking, multi-hit Haki lightning cyclone!',
    rarity: 'LEGENDARY',
    goldPrice: 2_600,
    diamondPrice: 115,
    bonusDamage: 196,
    accentHex: '#a855f7',
    comboType: 'skill_cancel',
    hits: 6,
    guardBreak: true,
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'combo_jlu',
    sequenceLabel: 'J → L → U',
    keys: ['J', 'L', 'U'],
    name: 'Liên Chiêu Không Kích Thiên Thạch',
    nameEn: 'Aerial Meteor Cancel',
    description:
      'Sau một đòn thường và một đòn nặng, tung Tuyệt Kỹ 1 để dịch chuyển lên không trung, giáng cú đập thiên thạch xuống mặt sàn tạo hố nổ rực lửa!',
    descriptionEn:
      'After a basic and a heavy hit, Special 1 warps overhead and slams the opponent into a blazing crater!',
    rarity: 'LEGENDARY',
    goldPrice: 2_200,
    diamondPrice: 95,
    bonusDamage: 178,
    accentHex: '#f97316',
    comboType: 'aerial',
    hits: 3,
    guardBreak: true,
    launch: true,
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'combo_wjju',
    sequenceLabel: 'W + J → J → U',
    keys: ['W+J', 'J', 'U'],
    name: 'Nguyệt Bộ Không Chiến Liên Hoàn',
    nameEn: 'Sky Walk Aerial Rave',
    description:
      'Lao tới hất tung bằng đòn tiến, truy kích trên không rồi tung Tuyệt Kỹ 1: xoáy cước/đấm lửa giữ mục tiêu lơ lửng!',
    descriptionEn:
      'Open with an advancing launcher, juggle with a basic hit, then finish with Special 1 in a blazing Sky Walk rave!',
    rarity: 'LEGENDARY',
    goldPrice: 2_500,
    diamondPrice: 110,
    bonusDamage: 188,
    accentHex: '#38bdf8',
    comboType: 'aerial',
    hits: 5,
    launch: true,
    vfxArchetype: 'ifrit_hell_spiral',
  },
  {
    id: 'combo_sjji',
    sequenceLabel: 'S + J → J → I',
    keys: ['S+J', 'J', 'I'],
    name: 'Địa Chấn Quét Hạ Bàn',
    nameEn: 'Tectonic Low-Sweep Crusher',
    description:
      'Quét ngã tầm thấp bằng đòn lùi, nối một đòn thường rồi tung Tuyệt Kỹ 2: chấn động nứt toạc mặt đất dưới chân địch!',
    descriptionEn:
      'Sweep low while stepping back, follow with a basic hit, then detonate Special 2: a seismic eruption that shatters low guards!',
    rarity: 'EPIC',
    goldPrice: 2_100,
    diamondPrice: 90,
    bonusDamage: 174,
    accentHex: '#eab308',
    comboType: 'skill_cancel',
    hits: 4,
    guardBreak: true,
    launch: true,
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'combo_kju',
    sequenceLabel: 'K → J → U',
    keys: ['K', 'J', 'U'],
    name: 'Soru Phản Kích Chớp Nhoáng',
    nameEn: 'Soru Flash-Step Ambush',
    description:
      'Từ thế thủ, lướt Soru ra sau lưng địch bằng đòn thường rồi Tuyệt Kỹ 1, đánh úp bất ngờ như tia chớp!',
    descriptionEn:
      'Cancel your guard into a blinding Soru flash-step: a basic hit, then Special 1, from the enemy blind spot!',
    rarity: 'EPIC',
    goldPrice: 2_000,
    diamondPrice: 88,
    bonusDamage: 166,
    accentHex: '#facc15',
    comboType: 'flash_step',
    hits: 4,
    vfxArchetype: 'kizaru_laser_rain',
  },
  {
    id: 'combo_jki',
    sequenceLabel: 'J → K → I',
    keys: ['J', 'K', 'I'],
    name: 'Ảo Ảnh Nhử Đòn Phá Giáp',
    nameEn: 'Mirage Feint Guard-Break',
    description:
      'Ra đòn thường nhử địch giơ khiên, nhấp phòng thủ để biến ảnh lách sườn rồi đâm xuyên phòng thủ bằng Tuyệt Kỹ 2!',
    descriptionEn:
      'Bait the enemy guard with a basic hit, feint with a tap of guard, then pierce straight through with Special 2!',
    rarity: 'LEGENDARY',
    goldPrice: 2_450,
    diamondPrice: 108,
    bonusDamage: 190,
    accentHex: '#06b6d4',
    comboType: 'flash_step',
    hits: 4,
    guardBreak: true,
    vfxArchetype: 'ope_gamma_room',
  },
  {
    id: 'combo_ui_chain',
    sequenceLabel: 'U → I',
    keys: ['U', 'I'],
    name: 'Song Tuyệt Kỹ Liên Kích',
    nameEn: 'Twin Signature Arts Cancel',
    description:
      'Cho phép hủy hậu chiêu của Tuyệt Kỹ 1 sang Tuyệt Kỹ 2, tạo chuỗi dồn sát thương kép không kẽ hở!',
    descriptionEn:
      'Cancels the recovery of Special 1 straight into Special 2 for a seamless double-signature burst!',
    rarity: 'MYTHIC',
    goldPrice: 3_200,
    diamondPrice: 140,
    bonusDamage: 224,
    accentHex: '#ec4899',
    comboType: 'skill_cancel',
    hits: 5,
    guardBreak: true,
    vfxArchetype: 'black_mamba_triangle',
  },
  {
    id: 'combo_jjlo',
    sequenceLabel: 'J → J → L → O',
    keys: ['J', 'J', 'L', 'O'],
    name: 'Thức Tỉnh Tuyệt Kỹ Tối Thượng',
    nameEn: 'Awakening Ultimate Link',
    description:
      'Hai đòn thường và một đòn nặng phá khiên, nối thẳng vào Chiêu Cuối không thể né tránh kèm sát thương Thần Thoại!',
    descriptionEn:
      'Two basic hits and a heavy guard-crush link straight into your Ultimate, with a guaranteed hit and Mythic bonus damage!',
    rarity: 'MYTHIC',
    goldPrice: 3_800,
    diamondPrice: 165,
    bonusDamage: 260,
    accentHex: '#fef08a',
    comboType: 'ult_link',
    hits: 6,
    guardBreak: true,
    launch: true,
    vfxArchetype: 'gear5_dawn_star',
  },
] as const;
