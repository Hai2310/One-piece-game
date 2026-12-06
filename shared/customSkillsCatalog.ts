import type { FighterId } from './economyCatalog';

export type CustomSkillCategory =
  | 'HAKI'
  | 'DEVIL_FRUIT'
  | 'ELEMENTAL'
  | 'SWORDSMANSHIP'
  | 'ROKUSHIKI';

export type CustomSkillRarity = 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export type CustomSkillVfxArchetype =
  | 'black_mamba_triangle'
  | 'king_cobra_coil'
  | 'red_hawk_meteor'
  | 'gear5_dawn_star'
  | 'haoshoku_sky_split'
  | 'galaxy_impact_dome'
  | 'meteor_volcano'
  | 'glacial_ice_age'
  | 'kizaru_laser_rain'
  | 'ope_gamma_room'
  | 'quake_sea_shatter'
  | 'dragon_slash_vortex'
  | 'ifrit_hell_spiral'
  | 'phoenix_blue_nova'
  | 'ragnir_thunder_fall'
  | 'birdcage_thread_storm'
  | 'rankyaku_tempest'
  | 'rokushiki_shigan_blitz';

export interface CustomSkillBinding {
  skillId: string;
  keyCode: string;
}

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
}

export interface CustomSkillSpec {
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  category: CustomSkillCategory;
  rarity: CustomSkillRarity;
  recommendedFighters?: FighterId[];
  goldPrice: number;
  diamondPrice: number;
  damage: number;
  range: number;
  cd: number;
  rageCost: number;
  hits: number;
  aoeRadius: number;
  knockback: number;
  burn?: boolean;
  hakiLightning?: boolean;
  guardBreak?: boolean;
  unblockable?: boolean;
  accentHex: string;
  secondaryHex: string;
  vfxArchetype: CustomSkillVfxArchetype;
}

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
  },
  {
    id: 'combo_jju',
    sequenceLabel: 'J → J → U',
    keys: ['J', 'J', 'U'],
    name: 'Liên Chiêu Hỏa Kích (J + J + U)',
    nameEn: 'Blazing Cancel Finisher (J + J + U)',
    description:
      'Sau 2 đòn đánh thường bấm ngay [U] để ngắt nhịp tung cú đấm/chém hỏa Haki thiêu đốt, hất tung và gây sát thương cộng thêm!',
    descriptionEn:
      'Press [U] immediately after J→J to cancel into a fiery Haki uppercut burst that burns and launches!',
    rarity: 'EPIC',
    goldPrice: 1_800,
    diamondPrice: 80,
    bonusDamage: 156,
    accentHex: '#fb7185',
  },
  {
    id: 'combo_jjji',
    sequenceLabel: 'J → J → J → I',
    keys: ['J', 'J', 'J', 'I'],
    name: 'Liên Chiêu Bão Sét Haki (J + J + J + I)',
    nameEn: 'Conqueror Storm Cancel (J + J + J + I)',
    description:
      'Sau 3 đòn đánh thường bấm ngay [I] để giải phóng cơn lốc sét Haki đa kích phá vỡ hoàn toàn phòng thủ đối phương!',
    descriptionEn:
      'Press [I] right after J→J→J to unleash a guard-breaking multi-hit Haki lightning cyclone!',
    rarity: 'LEGENDARY',
    goldPrice: 2_600,
    diamondPrice: 115,
    bonusDamage: 196,
    accentHex: '#a855f7',
  },
  {
    id: 'combo_jlu',
    sequenceLabel: 'J → L → U',
    keys: ['J', 'L', 'U'],
    name: 'Liên Chiêu Không Kích Thiên Thạch (J + L + U)',
    nameEn: 'Aerial Meteor Cancel (J + L + U)',
    description:
      'Sau chuỗi J→L bấm [U] để dịch chuyển lên không trung giáng cú đập thiên thạch xuống mặt sàn tạo hố nổ rực lửa!',
    descriptionEn:
      'Press [U] after J→L to warp overhead and slam the opponent into a blazing impact crater!',
    rarity: 'LEGENDARY',
    goldPrice: 2_200,
    diamondPrice: 95,
    bonusDamage: 178,
    accentHex: '#f97316',
  },
] as const;

export const CUSTOM_SKILL_CATALOG: readonly CustomSkillSpec[] = [
  {
    id: 'cskill_red_hawk_meteor',
    name: 'Gomu Gomu no Red Hawk Meteor',
    nameEn: 'Gomu Gomu no Red Hawk Meteor',
    description:
      'Bộc phát nắm đấm Haki rực lửa lao xuyên không gian với vệt cầu lửa hình ưng và vụ nổ nhiệt cực đại.',
    descriptionEn:
      'Ignites a Haki fist in blazing flames, rocketing forward into an explosive phoenix-fire shockwave.',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy'],
    goldPrice: 1_600,
    diamondPrice: 70,
    damage: 208,
    range: 13.5,
    cd: 4.4,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.4,
    knockback: 22,
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ef4444',
    secondaryHex: '#facc15',
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'cskill_black_mamba_rain',
    name: 'Black Mamba: Mưa Đấm Tam Giác',
    nameEn: 'Black Mamba: Triangle Sky Barrage',
    description:
      'Phóng đôi tay cao su bẻ góc tam giác sắc bén lên không trung rồi trút mưa đấm Haki đỏ-tím liên hoàn từ trên trời giáng xuống!',
    descriptionEn:
      'Fires elastic Haki arms upward that ricochet off sharp triangle vertices, raining rapid crimson-violet punches from above!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy'],
    goldPrice: 2_800,
    diamondPrice: 120,
    damage: 256,
    range: 15.0,
    cd: 5.5,
    rageCost: 50,
    hits: 10,
    aoeRadius: 8.5,
    knockback: 20,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#f43f5e',
    secondaryHex: '#e879f9',
    vfxArchetype: 'black_mamba_triangle',
  },
  {
    id: 'cskill_king_cobra_coil',
    name: 'King Cobra: Rắn Chúa Phản Xạ',
    nameEn: 'King Cobra: Ricochet Python Fang',
    description:
      'Cuộn cánh tay khổng lồ bật góc zic-zac siêu thanh trên không trước khi tung cú đớp King Cobra không thể đỡ!',
    descriptionEn:
      'Coils a colossal serpent fist across supersonic mid-air ricochet angles into an unblockable King Cobra strike!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy'],
    goldPrice: 3_200,
    diamondPrice: 140,
    damage: 288,
    range: 15.5,
    cd: 6.2,
    rageCost: 100,
    hits: 4,
    aoeRadius: 7.4,
    knockback: 30,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#e11d48',
    secondaryHex: '#c084fc',
    vfxArchetype: 'king_cobra_coil',
  },
  {
    id: 'cskill_dawn_star_gun',
    name: 'Gear 5: Gomu Gomu no White Star Gun',
    nameEn: 'Gear 5: White Star Gun',
    description:
      'Xoáy người tốc độ ánh sáng tung cú đấm Nika bùng nổ sao trắng-vàng làm choáng váng và biến dạng mặt sàn!',
    descriptionEn:
      'Spins at blistering speed into a radiant Sun God punch that explodes in cartoon white-gold stars!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy'],
    goldPrice: 3_600,
    diamondPrice: 160,
    damage: 295,
    range: 14.5,
    cd: 6.0,
    rageCost: 100,
    hits: 3,
    aoeRadius: 8.8,
    knockback: 32,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#fef08a',
    secondaryHex: '#ffffff',
    vfxArchetype: 'gear5_dawn_star',
  },
  {
    id: 'cskill_dragon_damnation',
    name: 'En-O Santoryu: Hỏa Long Đại Trảm',
    nameEn: 'King of Hell: Dragon Damnation',
    description:
      'Quét xoáy 3 tầng kiếm khí lục-đen bọc Haki Bá Vương tạo cơn lốc rồng chém nát diện rộng!',
    descriptionEn:
      'Unleashes a triple-tier emerald-black Conqueror sword vortex that tears through the entire battlefield!',
    category: 'SWORDSMANSHIP',
    rarity: 'MYTHIC',
    recommendedFighters: ['zoro', 'shanks_crimson', 'roger_king'],
    goldPrice: 3_100,
    diamondPrice: 135,
    damage: 274,
    range: 14.2,
    cd: 5.4,
    rageCost: 50,
    hits: 6,
    aoeRadius: 8.2,
    knockback: 26,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#22c55e',
    secondaryHex: '#bef264',
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'cskill_kamusari_sky_split',
    name: 'Thần Tị · Kamusari Xé Toạc Bầu Trời',
    nameEn: 'Divine Departure · Sky Split',
    description:
      'Phóng luồng kiếm khí Haki Bá Vương đỏ-đen khổng lồ xé đôi tầng mây, không thể phòng thủ!',
    descriptionEn:
      'Launches a cataclysmic crimson-black Conqueror slash wave that splits the heavens and ignores guard!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['shanks_crimson', 'roger_king', 'zoro'],
    goldPrice: 3_500,
    diamondPrice: 155,
    damage: 305,
    range: 16.5,
    cd: 6.4,
    rageCost: 100,
    hits: 3,
    aoeRadius: 9.0,
    knockback: 34,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#dc2626',
    secondaryHex: '#fde047',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_galaxy_impact_dome',
    name: 'Galaxy Impact · Chấn Cầu Ngân Hà',
    nameEn: 'Galaxy Impact · Conqueror Sphere',
    description:
      'Bật nhảy cao giáng cú đấm Haki không chạm tạo quả cầu sóng xung kích vàng-đen nổ tung cả đấu trường!',
    descriptionEn:
      'Leaps skyward and slams an emission Haki shock-sphere that obliterates everything inside its blast dome!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['garp_fist', 'luffy'],
    goldPrice: 3_400,
    diamondPrice: 150,
    damage: 298,
    range: 14.0,
    cd: 6.2,
    rageCost: 100,
    hits: 2,
    aoeRadius: 10.5,
    knockback: 34,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#fbbf24',
    secondaryHex: '#f97316',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_ryusei_kazan',
    name: 'Ryusei Kazan · Mưa Thiên Thạch Dung Nham',
    nameEn: 'Ryusei Kazan · Magma Meteor Rain',
    description:
      'Triệu hồi loạt thiên thạch nham thạch rực cháy trút từ bầu trời xuống đốt cháy và đập nát vùng mục tiêu!',
    descriptionEn:
      'Summons a barrage of molten magma boulders raining diagonally from the sky with fiery ground explosions!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['akainu_magma', 'kaido'],
    goldPrice: 2_600,
    diamondPrice: 115,
    damage: 242,
    range: 15.5,
    cd: 5.2,
    rageCost: 50,
    hits: 7,
    aoeRadius: 8.8,
    knockback: 22,
    burn: true,
    guardBreak: true,
    accentHex: '#f97316',
    secondaryHex: '#dc2626',
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'cskill_ice_age_spears',
    name: 'Ice Age · Rừng Giáo Băng Vĩnh Cửu',
    nameEn: 'Ice Age · Glacial Spire Eruption',
    description:
      'Đóng băng mặt sàn khiến hàng loạt mũi giáo tinh thể băng xanh sắc lẹm trồi lên đâm xuyên đối thủ!',
    descriptionEn:
      'Flash-freezes the battlefield, erupting a ring of razor-sharp translucent glacial spires beneath the enemy!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['aokiji_frost', 'brook_soul'],
    goldPrice: 2_400,
    diamondPrice: 105,
    damage: 228,
    range: 14.5,
    cd: 4.9,
    rageCost: 0,
    hits: 5,
    aoeRadius: 8.6,
    knockback: 20,
    guardBreak: true,
    accentHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    vfxArchetype: 'glacial_ice_age',
  },
  {
    id: 'cskill_yasakani_laser_rain',
    name: 'Yasakani · Mưa Quang Tiễn Ánh Sáng',
    nameEn: 'Yasakani · Sacred Photon Rain',
    description:
      'Phóng hàng chục tia laser hoàng kim tốc độ ánh sáng dội mưa xuống từ trên cao gây vụ nổ chói lòa!',
    descriptionEn:
      'Fires dozens of golden photon laser beams plunging down from the sky in rapid blinding detonations!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['kizaru_light', 'franky_cyborg'],
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 236,
    range: 16.5,
    cd: 5.0,
    rageCost: 50,
    hits: 9,
    aoeRadius: 8.2,
    knockback: 18,
    accentHex: '#facc15',
    secondaryHex: '#fef9c3',
    vfxArchetype: 'kizaru_laser_rain',
  },
  {
    id: 'cskill_ope_gamma_room',
    name: 'K-ROOM · Không Gian Dao Gamma',
    nameEn: 'K-ROOM · Gamma Spatial Blade',
    description:
      'Mở vòm không gian ROOM màu ngọc lam rồi phóng lưỡi dao bức xạ xanh xuyên thẳng qua giáp đối phương!',
    descriptionEn:
      'Expands a translucent cyan ROOM dome and drives a glowing gamma plasma blade straight through armor!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['law_surgeon'],
    goldPrice: 2_700,
    diamondPrice: 120,
    damage: 248,
    range: 15.0,
    cd: 5.1,
    rageCost: 50,
    hits: 4,
    aoeRadius: 8.4,
    knockback: 22,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#06b6d4',
    secondaryHex: '#67e8f9',
    vfxArchetype: 'ope_gamma_room',
  },
  {
    id: 'cskill_gura_sea_shatter',
    name: 'Gura Gura · Chấn Động Nứt Không Gian',
    nameEn: 'Gura Gura · Air-Shattering Quake',
    description:
      'Đấm vỡ bầu không khí tạo chấn cầu trắng-xanh cực đại làm rung chuyển mặt đất và phá tan mọi phòng thủ!',
    descriptionEn:
      'Cracks the air itself with twin quake spheres, sending seismic shockwaves that shatter any guard!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['whitebeard_quake'],
    goldPrice: 3_300,
    diamondPrice: 145,
    damage: 286,
    range: 15.0,
    cd: 5.9,
    rageCost: 100,
    hits: 3,
    aoeRadius: 10.2,
    knockback: 32,
    guardBreak: true,
    accentHex: '#e2e8f0',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'cskill_ifrit_hell_spiral',
    name: 'Ifrit Jambe · Lam Hỏa Xoáy Địa Ngục',
    nameEn: 'Ifrit Jambe · Blue Plasma Spiral',
    description:
      'Xoáy liên hoàn cước lửa plasma xanh-trắng nhiệt độ cực hạn đốt cháy đối phương bằng 8 cú đá liên tiếp!',
    descriptionEn:
      'Unleashes an 8-hit blue plasma flaming kick tornado that incinerates targets with scorching speed!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['sanji'],
    goldPrice: 2_400,
    diamondPrice: 105,
    damage: 234,
    range: 12.2,
    cd: 4.6,
    rageCost: 0,
    hits: 8,
    aoeRadius: 6.8,
    knockback: 22,
    burn: true,
    hakiLightning: true,
    accentHex: '#38bdf8',
    secondaryHex: '#facc15',
    vfxArchetype: 'ifrit_hell_spiral',
  },
  {
    id: 'cskill_phoenix_blue_nova',
    name: 'Phượng Hoàng Bất Tử · Lam Diễm Nova',
    nameEn: 'Immortal Phoenix · Blue Flame Nova',
    description:
      'Bung đôi cánh ngọn lửa xanh hồi sinh tung sóng xung kích hình phượng hoàng thiêu rụi kẻ thù xung quanh!',
    descriptionEn:
      'Spreads blazing azure phoenix wings to release an expanding ring of regenerating blue flames!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['marco_phoenix'],
    goldPrice: 1_900,
    diamondPrice: 85,
    damage: 204,
    range: 13.0,
    cd: 4.5,
    rageCost: 0,
    hits: 4,
    aoeRadius: 7.8,
    knockback: 20,
    burn: true,
    accentHex: '#06b6d4',
    secondaryHex: '#fbbf24',
    vfxArchetype: 'phoenix_blue_nova',
  },
  {
    id: 'cskill_ragnir_thunder_fall',
    name: 'Elbaf Ragnir · Thiên Lôi Thế Giới Rồng',
    nameEn: 'Elbaf Ragnir · Nidhogg Sky Fall',
    description:
      'Giáng cột sét tím-vàng khổng lồ từ tầng mây Elbaf xuống mặt đất làm nổ tung sóng Haki Bá Vương!',
    descriptionEn:
      'Calls down a colossal violet-gold Elbaf lightning pillar that detonates in a dragon-thunder shockwave!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['loki_elbaf', 'kaido'],
    goldPrice: 3_500,
    diamondPrice: 155,
    damage: 302,
    range: 15.8,
    cd: 6.3,
    rageCost: 100,
    hits: 4,
    aoeRadius: 9.6,
    knockback: 32,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#a855f7',
    secondaryHex: '#fde047',
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'cskill_god_thread_cage',
    name: 'Thập Lục Thánh Đạn · Lồng Tơ Hắc Ám',
    nameEn: 'Sixteen Holy Bullets · Thread Cage',
    description:
      'Triệu hồi 16 mũi tơ bọc Haki sắc lẹm đan chéo khóa chặt không gian và xé rách đối phương!',
    descriptionEn:
      'Weaves sixteen razor Haki-coated strings from all angles to slice and trap targets inside a deadly cage!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['doflamingo_string', 'robin_bloom'],
    goldPrice: 2_100,
    diamondPrice: 95,
    damage: 218,
    range: 14.5,
    cd: 4.8,
    rageCost: 0,
    hits: 8,
    aoeRadius: 7.6,
    knockback: 20,
    hakiLightning: true,
    accentHex: '#ec4899',
    secondaryHex: '#f9a8d4',
    vfxArchetype: 'birdcage_thread_storm',
  },
  {
    id: 'cskill_rankyaku_tempest',
    name: 'Lục Thức · Lam Cước Cuồng Phong (Rankyaku)',
    nameEn: 'Rokushiki · Rankyaku Tempest Wave',
    description:
      'Vung chân siêu thanh phóng 3 luồng lưỡi gió sắc bén quét tầm xa — phù hợp mở chuỗi combo cho mọi tướng!',
    descriptionEn:
      'Whips supersonic air-blade crescents across mid-range — a sleek opener usable by any fighter!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    goldPrice: 900,
    diamondPrice: 40,
    damage: 162,
    range: 14.0,
    cd: 3.4,
    rageCost: 0,
    hits: 3,
    aoeRadius: 5.5,
    knockback: 16,
    accentHex: '#38bdf8',
    secondaryHex: '#ffffff',
    vfxArchetype: 'rankyaku_tempest',
  },
  {
    id: 'cskill_shigan_crimson_blitz',
    name: 'Lục Thức · Chỉ Súng Bão Đạn (Shigan Madara)',
    nameEn: 'Rokushiki · Shigan Crimson Blitz',
    description:
      'Lướt Soru áp sát tung mưa đòn đâm siêu tốc bọc Haki Vũ Trang dồn sát thương cực nhanh!',
    descriptionEn:
      'Soru-dashes in and unleashes a blinding Arms-Haki finger-pistol barrage at point-blank speed!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    goldPrice: 1_100,
    diamondPrice: 50,
    damage: 174,
    range: 10.5,
    cd: 3.6,
    rageCost: 0,
    hits: 7,
    aoeRadius: 5.0,
    knockback: 14,
    hakiLightning: true,
    accentHex: '#fb7185',
    secondaryHex: '#fef08a',
    vfxArchetype: 'rokushiki_shigan_blitz',
  },
  {
    id: 'cskill_ryuo_internal_rupture',
    name: 'Haki Ryuo · Nội Phá Chấn Ba',
    nameEn: 'Ryuo Haki · Internal Rupture Wave',
    description:
      'Truyền Haki Lưu Anh xuyên qua lớp giáp gây nổ từ bên trong, phá vỡ phòng thủ tuyệt đối!',
    descriptionEn:
      'Channels flowing Wano Ryuo Haki straight through armor to detonate from within and shatter guard!',
    category: 'HAKI',
    rarity: 'EPIC',
    goldPrice: 1_700,
    diamondPrice: 75,
    damage: 212,
    range: 11.2,
    cd: 4.3,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.6,
    knockback: 24,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#f59e0b',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_geppo_meteor_stomp',
    name: 'Nguyệt Bộ · Không Kích Thiên Thạch',
    nameEn: 'Geppo · Sky Meteor Stomp',
    description:
      'Đạp không trung bật vọt lên cao rồi lao xuống tạo vụ nổ địa chấn diện rộng hất tung kẻ thù!',
    descriptionEn:
      'Sky-walks upward and plunges down like a blazing comet, blasting foes away in a ground crater!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    goldPrice: 1_000,
    diamondPrice: 45,
    damage: 172,
    range: 12.0,
    cd: 3.9,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.8,
    knockback: 22,
    burn: true,
    accentHex: '#fb923c',
    secondaryHex: '#fef08a',
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'cskill_zeus_raitei_drop',
    name: 'Lôi Thần Zeus · Thiên Lôi Giáng Thế',
    nameEn: 'Thunder God Zeus · Raitei Drop',
    description:
      'Gọi đám mây sấm sét khổng lồ giáng chuỗi tia chớp hoàng kim dày đặc xuống vị trí đối thủ!',
    descriptionEn:
      'Summons a towering thunderhead that rains crackling golden-cyan lightning bolts directly onto the target!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['nami_storm', 'bigmom_soul'],
    goldPrice: 1_950,
    diamondPrice: 85,
    damage: 214,
    range: 15.5,
    cd: 4.7,
    rageCost: 0,
    hits: 5,
    aoeRadius: 8.0,
    knockback: 20,
    hakiLightning: true,
    accentHex: '#facc15',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'cskill_ocean_vagabond_drill',
    name: 'Ngư Nhân Không Thủ · Hải Lưu Cực Đại',
    nameEn: 'Fish-Man Karate · Abyssal Spiral',
    description:
      'Xoáy dòng hải lưu xanh thẳm nén thành đại pháo nước băng khoan thủng thế thủ đối phương!',
    descriptionEn:
      'Compresses deep-sea currents into a spiraling aquatic lance that drills right through guards!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['jinbe_tide'],
    goldPrice: 1_850,
    diamondPrice: 80,
    damage: 206,
    range: 14.0,
    cd: 4.4,
    rageCost: 0,
    hits: 4,
    aoeRadius: 7.4,
    knockback: 26,
    guardBreak: true,
    accentHex: '#0ea5e9',
    secondaryHex: '#bae6fd',
    vfxArchetype: 'glacial_ice_age',
  },
  {
    id: 'cskill_ashura_phantom_cross',
    name: 'Quỷ Khí · Thập Tự Huyễn Trảm',
    nameEn: 'Demon Aura · Phantom Cross Slash',
    description:
      'Tạo dư ảnh chém chữ X tím-đen tốc độ ma quỷ cắt xuyên không gian và gây sát thương đa kích!',
    descriptionEn:
      'Dashes in a demonic violet afterimage, carving a glowing phantom X-slash across the target!',
    category: 'SWORDSMANSHIP',
    rarity: 'LEGENDARY',
    recommendedFighters: ['zoro', 'brook_soul', 'law_surgeon'],
    goldPrice: 2_300,
    diamondPrice: 100,
    damage: 232,
    range: 13.5,
    cd: 4.7,
    rageCost: 0,
    hits: 5,
    aoeRadius: 7.2,
    knockback: 22,
    hakiLightning: true,
    accentHex: '#a855f7',
    secondaryHex: '#f0abfc',
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'cskill_haoshoku_conqueror_roar',
    name: 'Haki Bá Vương · Đế Vương Áp Chế',
    nameEn: 'Conqueror Haki · Emperor Pulse',
    description:
      'Giải phóng vầng sóng Haki Bá Vương 360° hất văng mọi đối thủ xung quanh và phá tan thế thủ!',
    descriptionEn:
      'Unleashes a 360° Conqueror Haki shockwave dome that blows back nearby enemies and shatters guard!',
    category: 'HAKI',
    rarity: 'EPIC',
    goldPrice: 1_600,
    diamondPrice: 70,
    damage: 192,
    range: 11.0,
    cd: 4.6,
    rageCost: 0,
    hits: 2,
    aoeRadius: 9.2,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ef4444',
    secondaryHex: '#a855f7',
    vfxArchetype: 'galaxy_impact_dome',
  },
] as const;

export function getComboTechById(id: string): ComboTechniqueSpec | undefined {
  return COMBO_TECHNIQUE_CATALOG.find((c) => c.id === id);
}

export function getCustomSkillById(id: string): CustomSkillSpec | undefined {
  return CUSTOM_SKILL_CATALOG.find((s) => s.id === id);
}

const DISALLOWED_BIND_KEYS = new Set([
  'Escape',
  'MetaLeft',
  'MetaRight',
  'AltLeft',
  'AltRight',
  'ControlLeft',
  'CapsLock',
  'Tab',
  'ContextMenu',
  'PrintScreen',
]);

const SUGGESTED_FREE_KEYS: readonly string[] = [
  'KeyZ',
  'KeyH',
  'KeyN',
  'Digit6',
  'Digit7',
  'Digit8',
  'Digit9',
  'Digit0',
  'Minus',
  'Equal',
  'Comma',
  'Period',
  'Semicolon',
  'Quote',
  'Backquote',
  'F1',
  'F2',
  'F3',
  'F4',
  'F6',
  'F7',
  'F8',
  'F10',
  'NumpadAdd',
  'NumpadSubtract',
  'NumpadMultiply',
  'NumpadDivide',
  'Insert',
  'Home',
  'PageUp',
  'Delete',
  'End',
  'PageDown',
];

export interface CustomKeyValidationResult {
  valid: boolean;
  reason?: 'invalid_key' | 'core_conflict' | 'custom_conflict';
  conflictLabel?: string;
}

/**
 * Validates that a custom skill hotkey does NOT collide with:
 * 1. Reserved OS/menu keys (`Escape`, `Tab`, `Meta`, `Alt`, `ControlLeft`)
 * 2. Any core gameplay binding in `coreBindings` (P1/P2/System)
 * 3. Any other custom skill already equipped on the same fighter
 * Allows UNLIMITED custom skills per character as long as each key is unique!
 */
export function validateCustomSkillKey(
  keyCode: string,
  coreBindings: Record<string, string>,
  coreActionLabels: Record<string, string>,
  existingBindings: readonly CustomSkillBinding[],
  ignoreSkillId?: string
): CustomKeyValidationResult {
  const clean = (keyCode || '').trim();
  if (!clean || clean.length > 24 || DISALLOWED_BIND_KEYS.has(clean)) {
    return {
      valid: false,
      reason: 'invalid_key',
      conflictLabel: 'Phím hệ thống không thể gán cho chiêu thức.',
    };
  }

  for (const [action, boundCode] of Object.entries(coreBindings)) {
    if (boundCode === clean) {
      return {
        valid: false,
        reason: 'core_conflict',
        conflictLabel: coreActionLabels[action] ?? action,
      };
    }
  }

  for (const existing of existingBindings) {
    if (ignoreSkillId && existing.skillId === ignoreSkillId) continue;
    if (existing.keyCode === clean) {
      const skill = getCustomSkillById(existing.skillId);
      return {
        valid: false,
        reason: 'custom_conflict',
        conflictLabel: skill?.name ?? existing.skillId,
      };
    }
  }

  return { valid: true };
}

export function suggestFreeKeyCode(
  coreBindings: Record<string, string>,
  existingBindings: readonly CustomSkillBinding[]
): string | null {
  const used = new Set<string>([
    ...Object.values(coreBindings),
    ...existingBindings.map((b) => b.keyCode),
  ]);
  for (const candidate of SUGGESTED_FREE_KEYS) {
    if (!used.has(candidate)) return candidate;
  }
  return null;
}

export function isValidKeyCodeString(code: string): boolean {
  return (
    typeof code === 'string' &&
    code.length >= 2 &&
    code.length <= 24 &&
    /^[A-Za-z0-9]+$/.test(code) &&
    !DISALLOWED_BIND_KEYS.has(code)
  );
}
