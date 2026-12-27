import { MIXED_PACKS, MOUSE_SKILLS, MOUSE_LIMIT, type MouseRoute } from './mouseCombos.ts';
import type { FighterId } from './economyCatalog';
import { COMBO_TECHNIQUE_CATALOG, type ComboTechniqueSpec } from './comboTechniques.ts';

export { COMBO_TECHNIQUE_CATALOG };
export type { ComboTechniqueSpec, ComboTechniqueType } from './comboTechniques.ts';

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

export type CustomSkillSubMode = 'boundman' | 'snakeman';

export interface CustomSkillBinding {
  skillId: string;
  keyCode: string;
}

export interface CustomSkillSpec {
  route?: MouseRoute;
  packTier?: number;
  id: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  category: CustomSkillCategory;
  rarity: CustomSkillRarity;
  recommendedFighters?: FighterId[];
  /** Canonical form key when specific to a form (e.g. 'luffy_gear4_snakeman'), or 'ALL'/omitted for universal skills */
  formKey?: string;
  /** 0 = Base, 1 = Form 2, 2 = Form 3, 3 = Form 4, 4 = Form 5 */
  formTier?: number;
  subMode?: CustomSkillSubMode;
  formBadgeVi?: string;
  formBadgeEn?: string;
  /** Choreography hint for Fighter 3D animation execution */
  motionStyle?: string;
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

/**
 * 14 Buy-Once Universal Combo Chains ("combo thì mua một lần" — unlocked account-wide for all heroes & forms)
 */
/**
 * 96 Per-Form & Universal Anime Skills ("skill thì có mua skill cho từng dạng")
 * Covers every transformation across Luffy (6 forms), Zoro (3), Sanji (3), Kaido (4), Loki (4),
 * Whitebeard (3), Marco (3), Doflamingo (3), plus Base & Awakened forms of all remaining fighters,
 * and universal Rokushiki / Haki techniques.
 */
export const CUSTOM_SKILL_CATALOG: readonly CustomSkillSpec[] = [
  // ============================================================================
  // MONKEY D. LUFFY — BASE FORM (luffy_base · Tier 0)
  // ============================================================================
  {
    id: 'cskill_luffy_base_pistol_whip',
    name: 'Gomu Gomu no Pistol Whip',
    nameEn: 'Gomu Gomu no Pistol Whip',
    description:
      'Kéo giãn cánh tay cao su bọc Haki đấm xuyên tầm xa rồi quất ngang thành roi quét văng mọi kẻ địch cản đường!',
    descriptionEn:
      'Snaps an elastic Haki Pistol punch forward before whipping laterally in a wide knockback arc!',
    category: 'DEVIL_FRUIT',
    rarity: 'RARE',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_base',
    formTier: 0,
    formBadgeVi: 'Dạng Cơ Bản · Mũ Rơm',
    formBadgeEn: 'Base Form · Straw Hat',
    motionStyle: 'stretch_whip_combo',
    goldPrice: 1_150,
    diamondPrice: 50,
    damage: 178,
    range: 13.5,
    cd: 3.6,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.2,
    knockback: 20,
    accentHex: '#ef4444',
    secondaryHex: '#fbbf24',
    vfxArchetype: 'rankyaku_tempest',
  },
  {
    id: 'cskill_luffy_base_rocket_slam',
    name: 'Gomu Gomu no Rocket',
    nameEn: 'Gomu Gomu no Rocket',
    description:
      'Phóng toàn thân như đầu đạn cao su siêu tốc lao thẳng vào đối thủ, húc văng và mở đầu chuỗi áp sát cực nhanh!',
    descriptionEn:
      'Slingshots Luffy across the arena like a high-velocity rubber torpedo, crashing into foes with explosive momentum!',
    category: 'DEVIL_FRUIT',
    rarity: 'RARE',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_base',
    formTier: 0,
    formBadgeVi: 'Dạng Cơ Bản · Mũ Rơm',
    formBadgeEn: 'Base Form · Straw Hat',
    motionStyle: 'elastic_rocket_lunge',
    goldPrice: 1_250,
    diamondPrice: 55,
    damage: 186,
    range: 15.0,
    cd: 3.8,
    rageCost: 0,
    hits: 2,
    aoeRadius: 5.8,
    knockback: 24,
    guardBreak: true,
    accentHex: '#f97316',
    secondaryHex: '#fef08a',
    vfxArchetype: 'rokushiki_shigan_blitz',
  },
  {
    id: 'cskill_luffy_base_stamp_barrage',
    name: 'Gomu Gomu no Stamp Barrage',
    nameEn: 'Gomu Gomu no Stamp Barrage',
    description:
      'Tung mưa cước gót chân cao su dồn dập kết thúc bằng cú đạp Haki phá toạc khiên chắn của đối phương!',
    descriptionEn:
      'Unleashes a rapid elastic heel-kick volley ending in a heavy guard-crushing Haki stamp!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_base',
    formTier: 0,
    formBadgeVi: 'Dạng Cơ Bản · Mũ Rơm',
    formBadgeEn: 'Base Form · Straw Hat',
    motionStyle: 'rapid_stamp_kicks',
    goldPrice: 1_550,
    diamondPrice: 68,
    damage: 202,
    range: 12.2,
    cd: 4.2,
    rageCost: 0,
    hits: 6,
    aoeRadius: 6.0,
    knockback: 22,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#dc2626',
    secondaryHex: '#fde047',
    vfxArchetype: 'red_hawk_meteor',
  },

  // ============================================================================
  // MONKEY D. LUFFY — GEAR 2 (luffy_gear2 · Tier 1)
  // ============================================================================
  {
    id: 'cskill_luffy_g2_jet_bazooka',
    name: 'Gomu Gomu no Jet Bazooka',
    nameEn: 'Gomu Gomu no Jet Bazooka',
    description:
      'Biến mất trong làn hơi nước hồng rực của Gear 2 rồi áp sát tung song chưởng siêu thanh đánh bay đối thủ!',
    descriptionEn:
      'Vanishes in pink Gear 2 steam and slams twin supersonic palms into the target’s chest for massive knockback!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear2',
    formTier: 1,
    formBadgeVi: 'Dạng Gear 2',
    formBadgeEn: 'Gear 2 Form',
    motionStyle: 'soru_twin_palm_blast',
    goldPrice: 1_750,
    diamondPrice: 78,
    damage: 218,
    range: 14.0,
    cd: 4.1,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.4,
    knockback: 30,
    guardBreak: true,
    accentHex: '#fb7185',
    secondaryHex: '#fecdd3',
    vfxArchetype: 'rokushiki_shigan_blitz',
  },
  {
    id: 'cskill_luffy_g2_jet_gatling_od',
    name: 'Jet Gatling Overdrive',
    nameEn: 'Jet Gatling Overdrive',
    description:
      'Đốt cháy huyết áp Gear 2 tới cực hạn, tung hàng chục cú đấm chân không vô hình tạo bão xung kích đỏ hồng!',
    descriptionEn:
      'Pushes Gear 2 blood-pump speed past the limit, firing a blinding wall of sonic vacuum punches!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear2',
    formTier: 1,
    formBadgeVi: 'Dạng Gear 2',
    formBadgeEn: 'Gear 2 Form',
    motionStyle: 'hyper_jet_gatling',
    goldPrice: 2_350,
    diamondPrice: 105,
    damage: 244,
    range: 13.5,
    cd: 4.8,
    rageCost: 50,
    hits: 12,
    aoeRadius: 6.8,
    knockback: 22,
    hakiLightning: true,
    accentHex: '#f43f5e',
    secondaryHex: '#fda4af',
    vfxArchetype: 'black_mamba_triangle',
  },
  {
    id: 'cskill_red_hawk_meteor',
    name: 'Gomu Gomu no Red Hawk Meteor',
    nameEn: 'Gomu Gomu no Red Hawk Meteor',
    description:
      'Bộc phát nắm đấm Haki rực lửa trong trạng thái Gear 2 lao xuyên không gian với vệt cầu lửa phượng hoàng cực đại!',
    descriptionEn:
      'Ignites a Gear 2 Haki fist in blazing flames, rocketing forward into an explosive fire-tunnel shockwave!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear2',
    formTier: 1,
    formBadgeVi: 'Dạng Gear 2',
    formBadgeEn: 'Gear 2 Form',
    motionStyle: 'jet_fire_hook',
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

  // ============================================================================
  // MONKEY D. LUFFY — GEAR 3 (luffy_gear3 · Tier 2)
  // ============================================================================
  {
    id: 'cskill_luffy_g3_elephant_gatling',
    name: 'Gomu Gomu no Elephant Gatling',
    nameEn: 'Gomu Gomu no Elephant Gatling',
    description:
      'Thổi phồng cả hai nắm đấm khổng lồ đen tuyền Haki Vũ Trang, giáng mưa búa tạ nghiền nát cả đấu trường!',
    descriptionEn:
      'Inflates dual colossal Armament-coated fists and pummels the arena with earth-shattering giant blows!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear3',
    formTier: 2,
    formBadgeVi: 'Dạng Gear 3 · Bone Balloon',
    formBadgeEn: 'Gear 3 · Bone Balloon',
    motionStyle: 'giant_fist_gatling',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 258,
    range: 13.8,
    cd: 5.4,
    rageCost: 50,
    hits: 8,
    aoeRadius: 8.6,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#7c3aed',
    secondaryHex: '#f43f5e',
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'cskill_luffy_g3_grizzly_magnum',
    name: 'Gomu Gomu no Grizzly Magnum',
    nameEn: 'Gomu Gomu no Grizzly Magnum',
    description:
      'Kéo căng song chưởng khổng lồ bọc Haki cứng như thép rồi đẩy bật đối thủ bay xuyên qua ranh giới võ đài!',
    descriptionEn:
      'Draws back two colossal Haki-hardened giant palms and launches a devastating double-palm shockwave!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear3',
    formTier: 2,
    formBadgeVi: 'Dạng Gear 3 · Bone Balloon',
    formBadgeEn: 'Gear 3 · Bone Balloon',
    motionStyle: 'giant_double_palm',
    goldPrice: 2_000,
    diamondPrice: 90,
    damage: 232,
    range: 13.2,
    cd: 4.9,
    rageCost: 0,
    hits: 2,
    aoeRadius: 7.8,
    knockback: 34,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#9333ea',
    secondaryHex: '#f59e0b',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_luffy_g3_thor_elephant',
    name: 'Gomu Gomu no Thor Elephant Gun',
    nameEn: 'Gomu Gomu no Thor Elephant Gun',
    description:
      'Bật nhảy vút lên tầng mây tích tụ sấm sét khí quyển vào nắm đấm khổng lồ rồi giáng lôi chưởng sập mặt đất!',
    descriptionEn:
      'Vaults skyward to charge atmospheric lightning into a giant Haki fist before slamming down in a thunderous crater!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy'],
    formKey: 'luffy_pre_ts_gear3',
    formTier: 2,
    formBadgeVi: 'Dạng Gear 3 · Bone Balloon',
    formBadgeEn: 'Gear 3 · Bone Balloon',
    motionStyle: 'aerial_giant_thunder_slam',
    goldPrice: 2_900,
    diamondPrice: 128,
    damage: 276,
    range: 14.5,
    cd: 5.8,
    rageCost: 100,
    hits: 3,
    aoeRadius: 9.2,
    knockback: 32,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#38bdf8',
    secondaryHex: '#fde047',
    vfxArchetype: 'ragnir_thunder_fall',
  },

  // ============================================================================
  // MONKEY D. LUFFY — GEAR 4: BOUNDMAN (luffy_gear4_boundman · Tier 3 · boundman)
  // ============================================================================
  {
    id: 'cskill_luffy_g4b_kong_organ',
    name: 'Gomu Gomu no Kong Organ',
    nameEn: 'Gomu Gomu no Kong Organ',
    description:
      'Nén hai cánh tay vào cơ bắp Boundman rồi khai hỏa giàn đại bác nắm đấm Haki đỏ sẫm dội nát phòng tuyến đối thủ!',
    descriptionEn:
      'Compresses heavy Boundman arms like pistons to fire an overwhelming multi-row Kong Organ cannon barrage!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_boundman',
    formTier: 3,
    subMode: 'boundman',
    formBadgeVi: 'Dạng Gear 4: Boundman',
    formBadgeEn: 'Gear 4: Boundman',
    motionStyle: 'boundman_kong_organ',
    goldPrice: 2_950,
    diamondPrice: 130,
    damage: 272,
    range: 14.0,
    cd: 5.4,
    rageCost: 50,
    hits: 9,
    aoeRadius: 8.2,
    knockback: 26,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#be123c',
    secondaryHex: '#fb7185',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_luffy_g4b_leo_bazooka',
    name: 'Gomu Gomu no Leo Bazooka',
    nameEn: 'Gomu Gomu no Leo Bazooka',
    description:
      'Rút cả hai nắm đấm vào khuỷu tay nén khí cực đại rồi phóng cú đúp chưởng Sư Tử Vương nổ tung không gian!',
    descriptionEn:
      'Retracts both fists into pressurized Boundman forearms and unleashes a cannon-like double-palm blast!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_boundman',
    formTier: 3,
    subMode: 'boundman',
    formBadgeVi: 'Dạng Gear 4: Boundman',
    formBadgeEn: 'Gear 4: Boundman',
    motionStyle: 'boundman_leo_bazooka',
    goldPrice: 2_550,
    diamondPrice: 112,
    damage: 254,
    range: 13.5,
    cd: 5.0,
    rageCost: 50,
    hits: 2,
    aoeRadius: 7.6,
    knockback: 35,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#e11d48',
    secondaryHex: '#f59e0b',
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'cskill_luffy_g4b_rhino_schneider',
    name: 'Gomu Gomu no Rhino Schneider',
    nameEn: 'Gomu Gomu no Rhino Schneider',
    description:
      'Nén hai chân vào thân hình nảy đàn hồi rồi lao vút tới tung cú song phi cước phá vỡ mọi loại khiên chắn!',
    descriptionEn:
      'Retracts both legs and rockets forward with a devastating twin Haki dropkick that obliterates shields!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_boundman',
    formTier: 3,
    subMode: 'boundman',
    formBadgeVi: 'Dạng Gear 4: Boundman',
    formBadgeEn: 'Gear 4: Boundman',
    motionStyle: 'boundman_dropkick_blitz',
    goldPrice: 2_100,
    diamondPrice: 92,
    damage: 228,
    range: 15.0,
    cd: 4.4,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.5,
    knockback: 30,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#f43f5e',
    secondaryHex: '#fde047',
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'cskill_luffy_g4b_culverin_cannon',
    name: 'Gomu Gomu no Culverin Cannon',
    nameEn: 'Gomu Gomu no Culverin Cannon',
    description:
      'Phóng cú đấm đại pháo tự động bẻ góc truy đuổi mục tiêu dù đối phương lướt né trên không hay dưới đất!',
    descriptionEn:
      'Fires a heavy compressed fist that bends mid-flight like a guided cannonball to chase dodging enemies!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_boundman',
    formTier: 3,
    subMode: 'boundman',
    formBadgeVi: 'Dạng Gear 4: Boundman',
    formBadgeEn: 'Gear 4: Boundman',
    motionStyle: 'boundman_homing_culverin',
    goldPrice: 2_400,
    diamondPrice: 105,
    damage: 242,
    range: 16.5,
    cd: 4.7,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 26,
    hakiLightning: true,
    accentHex: '#9f1239',
    secondaryHex: '#fb7185',
    vfxArchetype: 'king_cobra_coil',
  },

  // ============================================================================
  // MONKEY D. LUFFY — GEAR 4: SNAKEMAN (luffy_gear4_snakeman · Tier 3 · snakeman)
  // ============================================================================
  {
    id: 'cskill_luffy_g4s_jet_culverin',
    name: 'Gomu Gomu no Jet Culverin',
    nameEn: 'Gomu Gomu no Jet Culverin',
    description:
      'Tung cú đấm mãng xà càng bẻ góc càng tăng tốc độ, truy sát mục tiêu ở cự ly cực xa trong chớp mắt!',
    descriptionEn:
      'Snaps a razor-fast serpent punch that accelerates with every sharp mid-air turn to snipe distant targets!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_snakeman',
    formTier: 3,
    subMode: 'snakeman',
    formBadgeVi: 'Dạng Gear 4: Snakeman',
    formBadgeEn: 'Gear 4: Snakeman',
    motionStyle: 'snakeman_jet_culverin',
    goldPrice: 2_450,
    diamondPrice: 108,
    damage: 240,
    range: 17.5,
    cd: 4.2,
    rageCost: 0,
    hits: 4,
    aoeRadius: 6.4,
    knockback: 22,
    hakiLightning: true,
    accentHex: '#e11d48',
    secondaryHex: '#f0abfc',
    vfxArchetype: 'king_cobra_coil',
  },
  {
    id: 'cskill_luffy_g4s_python_fang',
    name: 'Python Twin Fang',
    nameEn: 'Python Twin Fang',
    description:
      'Phóng đồng thời hai đầu rắn Haki từ hai mạn sườn kẹp chặt đối thủ trong đòn ngoạm chữ X xuyên thủng phòng ngự!',
    descriptionEn:
      'Launches twin ricocheting Python arms from both flanks that converge in a guard-piercing pincer strike!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_snakeman',
    formTier: 3,
    subMode: 'snakeman',
    formBadgeVi: 'Dạng Gear 4: Snakeman',
    formBadgeEn: 'Gear 4: Snakeman',
    motionStyle: 'snakeman_twin_pincer',
    goldPrice: 2_600,
    diamondPrice: 115,
    damage: 252,
    range: 16.5,
    cd: 4.8,
    rageCost: 50,
    hits: 6,
    aoeRadius: 7.2,
    knockback: 24,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#f43f5e',
    secondaryHex: '#c084fc',
    vfxArchetype: 'black_mamba_triangle',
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
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_snakeman',
    formTier: 3,
    subMode: 'snakeman',
    formBadgeVi: 'Dạng Gear 4: Snakeman',
    formBadgeEn: 'Gear 4: Snakeman',
    motionStyle: 'snakeman_sky_barrage',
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
    nameEn: 'King Cobra: Overdrive Fang',
    description:
      'Cuộn cánh tay khổng lồ bật góc zic-zac siêu thanh vòng quanh võ đài trước khi tung cú đớp King Cobra không thể đỡ!',
    descriptionEn:
      'Coils a colossal serpent fist across supersonic mid-air ricochet angles into an unblockable King Cobra strike!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear4_snakeman',
    formTier: 3,
    subMode: 'snakeman',
    formBadgeVi: 'Dạng Gear 4: Snakeman',
    formBadgeEn: 'Gear 4: Snakeman',
    motionStyle: 'king_cobra_ricochet',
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

  // ============================================================================
  // MONKEY D. LUFFY — GEAR 5 SUN GOD NIKA (luffy_gear5 · Tier 4)
  // ============================================================================
  {
    id: 'cskill_luffy_g5_dawn_whip',
    name: 'Gear 5: Gomu Gomu no Dawn Whip',
    nameEn: 'Gear 5: Dawn Whip',
    description:
      'Xoáy tít như lốc xoáy hoạt hình trắng bạc bọc mây Hagoromo, quất cú đá roi bình minh uốn cong cả không gian!',
    descriptionEn:
      'Spins like a rubber-hose white cyclone wreathed in Nika clouds, snapping an arena-wide Dawn Whip kick!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear5',
    formTier: 4,
    formBadgeVi: 'Dạng Nika Gear 5',
    formBadgeEn: 'Sun God Gear 5',
    motionStyle: 'nika_cartoon_whip_spin',
    goldPrice: 2_750,
    diamondPrice: 120,
    damage: 258,
    range: 14.5,
    cd: 4.5,
    rageCost: 0,
    hits: 4,
    aoeRadius: 8.4,
    knockback: 26,
    hakiLightning: true,
    accentHex: '#f8fafc',
    secondaryHex: '#fde047',
    vfxArchetype: 'gear5_dawn_star',
  },
  {
    id: 'cskill_luffy_g5_dawn_rocket',
    name: 'Gear 5: Gomu Gomu no Dawn Rocket',
    nameEn: 'Gear 5: Dawn Rocket',
    description:
      'Búng mình từ mặt sàn cao su lao đi với vận tốc chớp trắng, đấm lún ngực đối phương kèm hiệu ứng sao nảy tung tóe!',
    descriptionEn:
      'Rebounds off rubberized terrain at blinding white speed, driving a Sun God punch bursting with cartoon stars!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear5',
    formTier: 4,
    formBadgeVi: 'Dạng Nika Gear 5',
    formBadgeEn: 'Sun God Gear 5',
    motionStyle: 'nika_dawn_rocket',
    goldPrice: 2_850,
    diamondPrice: 125,
    damage: 268,
    range: 16.5,
    cd: 4.8,
    rageCost: 50,
    hits: 3,
    aoeRadius: 7.8,
    knockback: 30,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#fef08a',
    secondaryHex: '#f43f5e',
    vfxArchetype: 'gear5_dawn_star',
  },
  {
    id: 'cskill_luffy_g5_gigant_stamp',
    name: 'Gear 5: Gomu Gomu no Gigant Stamp',
    nameEn: 'Gear 5: Gigant Sun God Stamp',
    description:
      'Hóa khổng lồ như vị thần cổ đại trên bầu trời rồi giáng bàn chân trắng rực sét Bá Vương biến mặt đất thành bạt nhún!',
    descriptionEn:
      'Grows to titanic Sun God scale mid-air and stomps down with Conqueror lightning, bouncing the entire stage!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear5',
    formTier: 4,
    formBadgeVi: 'Dạng Nika Gear 5',
    formBadgeEn: 'Sun God Gear 5',
    motionStyle: 'nika_gigant_stomp',
    goldPrice: 3_400,
    diamondPrice: 150,
    damage: 290,
    range: 14.0,
    cd: 5.8,
    rageCost: 100,
    hits: 2,
    aoeRadius: 10.2,
    knockback: 34,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ffffff',
    secondaryHex: '#ef4444',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_luffy_g5_kaminari_hurl',
    name: 'Gear 5: Kaminari Lightning Hurl',
    nameEn: 'Gear 5: Kaminari Lightning Hurl',
    description:
      'Chộp lấy tia sét thật trên bầu trời biến nó thành ngọn giáo cao su rồi ném thẳng gây nổ lôi điện chói lòa!',
    descriptionEn:
      'Grabs a live lightning bolt straight out of the clouds and hurls it downward in a cataclysmic thunder blast!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear5',
    formTier: 4,
    formBadgeVi: 'Dạng Nika Gear 5',
    formBadgeEn: 'Sun God Gear 5',
    motionStyle: 'nika_lightning_javelin',
    goldPrice: 3_500,
    diamondPrice: 155,
    damage: 296,
    range: 18.0,
    cd: 5.9,
    rageCost: 100,
    hits: 4,
    aoeRadius: 9.4,
    knockback: 30,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#38bdf8',
    secondaryHex: '#2563eb',
    vfxArchetype: 'ragnir_thunder_fall',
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
    recommendedFighters: ['luffy_post_ts'],
    formKey: 'luffy_gear5',
    formTier: 4,
    formBadgeVi: 'Dạng Nika Gear 5',
    formBadgeEn: 'Sun God Gear 5',
    motionStyle: 'nika_spin_punch',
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

  // ============================================================================
  // RORONOA ZORO — BASE / ASURA / KING OF HELL
  // ============================================================================
  {
    id: 'cskill_zoro_base_rengoku_onigiri',
    name: 'Santoryu: Rengoku Onigiri',
    nameEn: 'Santoryu: Purgatory Onigiri',
    description:
      'Lao vút qua mục tiêu với thế chém chéo 3 thanh kiếm đen rực kiếm áp làm nổ tung mặt đất phía sau lưng!',
    descriptionEn:
      'Crosses three blackened katanas and blitzes straight through the enemy with a delayed shockwave eruption!',
    category: 'SWORDSMANSHIP',
    rarity: 'EPIC',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_base',
    formTier: 0,
    formBadgeVi: 'Dạng Tam Kiếm Phái',
    formBadgeEn: 'Santoryu Base Form',
    motionStyle: 'cross_iaijutsu_dash',
    goldPrice: 1_750,
    diamondPrice: 78,
    damage: 214,
    range: 13.8,
    cd: 4.2,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 24,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#10b981',
    secondaryHex: '#a855f7',
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'cskill_zoro_base_kokujo_tatsumaki',
    name: 'Kokujo: O Tatsumaki',
    nameEn: 'Black Rope Dragon Twister',
    description:
      'Xoay tròn ba thanh danh kiếm tạo vòi rồng kiếm khí xanh ngọc cuốn phăng kẻ địch và tiếp tục cắt xé trên không!',
    descriptionEn:
      'Spins three Haki-coated blades to conjure a towering emerald sword-twister that shreds and launches foes!',
    category: 'SWORDSMANSHIP',
    rarity: 'LEGENDARY',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_base',
    formTier: 0,
    formBadgeVi: 'Dạng Tam Kiếm Phái',
    formBadgeEn: 'Santoryu Base Form',
    motionStyle: 'sword_tornado_spin',
    goldPrice: 2_250,
    diamondPrice: 98,
    damage: 234,
    range: 13.0,
    cd: 4.8,
    rageCost: 50,
    hits: 6,
    aoeRadius: 8.2,
    knockback: 26,
    accentHex: '#22c55e',
    secondaryHex: '#6ee7b7',
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'cskill_ashura_phantom_cross',
    name: 'Quỷ Khí Asura · Thập Tự Huyễn Trảm',
    nameEn: 'Asura · Phantom Nine-Blade Cross',
    description:
      'Bộc phát quỷ khí 3 đầu 6 tay tạo dư ảnh tím-đen tốc độ ma quỷ, khắc vết chém 9 lưỡi kiếm xuyên không gian!',
    descriptionEn:
      'Manifests nine spectral Asura blades in a demonic violet blur, carving a multi-hit phantom cross slash!',
    category: 'SWORDSMANSHIP',
    rarity: 'LEGENDARY',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_asura',
    formTier: 1,
    formBadgeVi: 'Dạng Asura Cửu Kiếm',
    formBadgeEn: 'Asura 9-Sword Form',
    motionStyle: 'nine_blade_blink_cross',
    goldPrice: 2_300,
    diamondPrice: 100,
    damage: 248,
    range: 14.2,
    cd: 4.7,
    rageCost: 50,
    hits: 9,
    aoeRadius: 7.6,
    knockback: 24,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#a855f7',
    secondaryHex: '#f0abfc',
    vfxArchetype: 'birdcage_thread_storm',
  },
  {
    id: 'cskill_zoro_asura_bakkei',
    name: 'Asura Bakkei: Moja no Tawamure',
    nameEn: 'Asura Blades Drawn: Dead Man’s Game',
    description:
      'Đỉnh cao Cửu Kiếm Phái — lao xuyên qua đối thủ với tia chớp Bá Vương để lại vết sẹo chém chí mạng!',
    descriptionEn:
      'Draws all nine spectral swords empowered by Conqueror Haki for a blinding blitz slash that ignores guard!',
    category: 'SWORDSMANSHIP',
    rarity: 'MYTHIC',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_asura',
    formTier: 1,
    formBadgeVi: 'Dạng Asura Cửu Kiếm',
    formBadgeEn: 'Asura 9-Sword Form',
    motionStyle: 'asura_dead_mans_blitz',
    goldPrice: 3_150,
    diamondPrice: 138,
    damage: 282,
    range: 15.5,
    cd: 5.8,
    rageCost: 100,
    hits: 9,
    aoeRadius: 8.0,
    knockback: 30,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#9333ea',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_dragon_damnation',
    name: 'En-O Santoryu: Hỏa Long Đại Trảm',
    nameEn: 'King of Hell: Dragon Damnation',
    description:
      'Quét xoáy 3 tầng kiếm khí lục-đen bọc Haki Bá Vương của Enma tạo cơn lốc rồng chém nát diện rộng!',
    descriptionEn:
      'Unleashes a triple-tier emerald-black Conqueror sword vortex that tears through the entire battlefield!',
    category: 'SWORDSMANSHIP',
    rarity: 'MYTHIC',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_koh',
    formTier: 2,
    formBadgeVi: 'Dạng Diêm Vương Haki',
    formBadgeEn: 'King of Hell Form',
    motionStyle: 'three_sword_dragon_lunge',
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
    id: 'cskill_zoro_koh_103_mercies',
    name: 'En-O Santoryu: 103 Mercies Phi Long',
    nameEn: 'King of Hell: 103 Mercies Dragon',
    description:
      'Bật nhảy trên không trung phóng luồng trảm kích Diêm Vương xanh lục rực sét đỏ chẻ đôi bầu trời!',
    descriptionEn:
      'Soars aloft wreathed in emerald Enma flames and cleaves the sky with a Conqueror dragon slash!',
    category: 'SWORDSMANSHIP',
    rarity: 'MYTHIC',
    recommendedFighters: ['zoro'],
    formKey: 'zoro_koh',
    formTier: 2,
    formBadgeVi: 'Dạng Diêm Vương Haki',
    formBadgeEn: 'King of Hell Form',
    motionStyle: 'aerial_emerald_sky_split',
    goldPrice: 3_550,
    diamondPrice: 155,
    damage: 304,
    range: 16.5,
    cd: 6.2,
    rageCost: 100,
    hits: 4,
    aoeRadius: 9.2,
    knockback: 34,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#16a34a',
    secondaryHex: '#dc2626',
    vfxArchetype: 'haoshoku_sky_split',
  },

  // ============================================================================
  // VINSMOKE SANJI — BASE / DIABLE JAMBE / IFRIT JAMBE
  // ============================================================================
  {
    id: 'cskill_sanji_base_party_table',
    name: 'Party Table Kick Course',
    nameEn: 'Party Table Kick Course',
    description:
      'Chống hai tay xuống đất xoay người như cơn lốc quét giò 360° hất văng mọi đối thủ áp sát!',
    descriptionEn:
      'Drops into a lightning-fast handstand spin, sweeping a 360° hurricane kick across nearby foes!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    recommendedFighters: ['sanji'],
    formKey: 'sanji_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hắc Cước',
    formBadgeEn: 'Black Leg Base',
    motionStyle: 'handstand_helicopter_kick',
    goldPrice: 1_300,
    diamondPrice: 58,
    damage: 188,
    range: 10.5,
    cd: 3.7,
    rageCost: 0,
    hits: 5,
    aoeRadius: 7.0,
    knockback: 22,
    accentHex: '#facc15',
    secondaryHex: '#f8fafc',
    vfxArchetype: 'rankyaku_tempest',
  },
  {
    id: 'cskill_sanji_base_anti_manner',
    name: 'Anti-Manner Kick Course',
    nameEn: 'Anti-Manner Kick Course',
    description:
      'Tung cú đá dọc thẳng đứng cao 180° với lực chân khủng khiếp đập vỡ khiên và hất bổng mục tiêu khổng lồ!',
    descriptionEn:
      'Delivers a vertical 180° axe-split kick capable of launching giant opponents and shattering guard!',
    category: 'ROKUSHIKI',
    rarity: 'EPIC',
    recommendedFighters: ['sanji'],
    formKey: 'sanji_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hắc Cước',
    formBadgeEn: 'Black Leg Base',
    motionStyle: 'vertical_split_launcher',
    goldPrice: 1_650,
    diamondPrice: 72,
    damage: 208,
    range: 11.2,
    cd: 4.1,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.0,
    knockback: 28,
    guardBreak: true,
    accentHex: '#f59e0b',
    secondaryHex: '#fef08a',
    vfxArchetype: 'rokushiki_shigan_blitz',
  },
  {
    id: 'cskill_sanji_diable_flambage',
    name: 'Diable Jambe: Flambage Shot',
    nameEn: 'Diable Jambe: Flambage Shot',
    description:
      'Đạp Nguyệt Bộ lao vút trên không trung rồi tung cú sút chân rực lửa đỏ cam nổ tung khi va chạm!',
    descriptionEn:
      'Sky-walks into range and strikes with a white-hot Diable Jambe kick that detonates on impact!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['sanji'],
    formKey: 'sanji_diable',
    formTier: 1,
    formBadgeVi: 'Dạng Diable Jambe',
    formBadgeEn: 'Diable Jambe Form',
    motionStyle: 'aerial_flame_side_kick',
    goldPrice: 1_950,
    diamondPrice: 86,
    damage: 222,
    range: 13.5,
    cd: 4.3,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 24,
    burn: true,
    guardBreak: true,
    accentHex: '#f97316',
    secondaryHex: '#fde047',
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'cskill_sanji_diable_hell_memories',
    name: 'Diable Jambe: Hell Memories',
    nameEn: 'Diable Jambe: Hell Memories',
    description:
      'Bùng cháy toàn thân trong ngọn lửa phẫn nộ, lao tới tung cú đá bộc hỏa nhấn chìm toàn bộ mục tiêu trong biển lửa!',
    descriptionEn:
      'Engulfs Sanji’s entire frame in roaring flames before delivering an inferno kick that incinerates the target!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['sanji'],
    formKey: 'sanji_diable',
    formTier: 1,
    formBadgeVi: 'Dạng Diable Jambe',
    formBadgeEn: 'Diable Jambe Form',
    motionStyle: 'inferno_rising_kick',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 254,
    range: 13.8,
    cd: 5.1,
    rageCost: 50,
    hits: 5,
    aoeRadius: 8.0,
    knockback: 28,
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ea580c',
    secondaryHex: '#fef08a',
    vfxArchetype: 'meteor_volcano',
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
    formKey: 'sanji_ifrit',
    formTier: 2,
    formBadgeVi: 'Dạng Ifrit Jambe',
    formBadgeEn: 'Ifrit Jambe Form',
    motionStyle: 'blue_flame_spin_kick',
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
    id: 'cskill_sanji_ifrit_boeuf_burst',
    name: 'Ifrit Jambe: Boeuf Burst',
    nameEn: 'Ifrit Jambe: Boeuf Burst',
    description:
      'Di chuyển nhanh đến mức tàng hình rồi tung chuỗi cước plasma xanh kèm tia sét trắng đánh bay đối phương xuyên tường!',
    descriptionEn:
      'Moves fast enough to vanish, chaining exoskeleton-boosted blue plasma kicks into an unblockable Boeuf Burst!',
    category: 'ELEMENTAL',
    rarity: 'MYTHIC',
    recommendedFighters: ['sanji'],
    formKey: 'sanji_ifrit',
    formTier: 2,
    formBadgeVi: 'Dạng Ifrit Jambe',
    formBadgeEn: 'Ifrit Jambe Form',
    motionStyle: 'invisible_plasma_flurry',
    goldPrice: 3_350,
    diamondPrice: 148,
    damage: 292,
    range: 14.8,
    cd: 5.8,
    rageCost: 100,
    hits: 10,
    aoeRadius: 8.2,
    knockback: 34,
    burn: true,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#0ea5e9',
    secondaryHex: '#e0f2fe',
    vfxArchetype: 'ifrit_hell_spiral',
  },

  // ============================================================================
  // KAIDO OF THE BEASTS — BASE / HYBRID / AZURE DRAGON / FLAME DRAGON
  // ============================================================================
  {
    id: 'cskill_kaido_base_thunder_bagua',
    name: 'Raimei Hakke · Lôi Minh Bát Quái',
    nameEn: 'Thunder Bagua · Emperor Blitz',
    description:
      'Lao ngang tốc độ tia chớp vung chùy Hassaikai quấn Haki Bá Vương tím-đen đánh gục đối thủ chỉ trong một nhịp!',
    descriptionEn:
      'Blurs horizontally in dark-crimson Conqueror lightning, swinging Hassaikai with devastating one-stroke force!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_base',
    formTier: 0,
    formBadgeVi: 'Dạng Đế Vương Chùy Sắt',
    formBadgeEn: 'Emperor Base Form',
    motionStyle: 'kanabo_lightning_blitz',
    goldPrice: 2_400,
    diamondPrice: 105,
    damage: 246,
    range: 15.5,
    cd: 4.5,
    rageCost: 0,
    hits: 2,
    aoeRadius: 7.2,
    knockback: 30,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#a855f7',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_kaido_base_ragnaraku',
    name: 'Kosanze: Ragnaraku',
    nameEn: 'Conqueror of Three Worlds: Ragnaraku',
    description:
      'Nhảy vọt lên không trung xoay chùy Hassaikai giáng thẳng xuống đầu đối thủ làm sụp đổ cả sàn đấu!',
    descriptionEn:
      'Leaps high above the arena spinning Hassaikai overhead before smashing foes deep into a lightning crater!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_base',
    formTier: 0,
    formBadgeVi: 'Dạng Đế Vương Chùy Sắt',
    formBadgeEn: 'Emperor Base Form',
    motionStyle: 'aerial_kanabo_crater_slam',
    goldPrice: 3_100,
    diamondPrice: 135,
    damage: 278,
    range: 13.8,
    cd: 5.6,
    rageCost: 50,
    hits: 2,
    aoeRadius: 9.0,
    knockback: 32,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#9333ea',
    secondaryHex: '#dc2626',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_kaido_hybrid_death_destroyer',
    name: 'Horai Hakke · Sát Thần Bát Quái',
    nameEn: 'Death Destroyer Thunder Bagua',
    description:
      'Trong dạng Nhân Thú Thanh Long, bẻ cong không gian bằng cú vung chùy Bá Vương tối thượng xuyên thủng mọi phòng ngự!',
    descriptionEn:
      'Channels Hybrid Dragon strength and supreme Conqueror Haki into an unblockable Death Destroyer club strike!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_hybrid',
    formTier: 2,
    formBadgeVi: 'Dạng Lai Nhân Thú Bá Vương',
    formBadgeEn: 'Conqueror Hybrid Form',
    motionStyle: 'hybrid_death_destroyer_rush',
    goldPrice: 3_450,
    diamondPrice: 152,
    damage: 298,
    range: 16.0,
    cd: 5.9,
    rageCost: 100,
    hits: 3,
    aoeRadius: 8.6,
    knockback: 34,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#0ea5e9',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_kaido_hybrid_kundali',
    name: 'Gundari: Ryuseigun',
    nameEn: 'Kundali Dragon Swarm',
    description:
      'Đứng trụ vững chắc vung chùy liên hoàn tạo cơn mưa sao băng sét đen đỏ dội thẳng vào đối phương!',
    descriptionEn:
      'Unleashes a ferocious multi-angle flurry of Conqueror-imbued kanabo strikes like falling meteors!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_hybrid',
    formTier: 2,
    formBadgeVi: 'Dạng Lai Nhân Thú Bá Vương',
    formBadgeEn: 'Conqueror Hybrid Form',
    motionStyle: 'kanabo_meteor_flurry',
    goldPrice: 2_650,
    diamondPrice: 116,
    damage: 256,
    range: 14.0,
    cd: 5.0,
    rageCost: 50,
    hits: 8,
    aoeRadius: 8.0,
    knockback: 24,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#38bdf8',
    secondaryHex: '#a855f7',
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'cskill_kaido_dragon_bolo_breath',
    name: 'Thanh Long: Bolo Breath Cực Nhiệt',
    nameEn: 'Azure Dragon: Bolo Breath',
    description:
      'Nén nhiệt lượng trong miệng rồng thần rồi phun cột lửa hủy diệt xuyên suốt chiều dài toàn bộ đấu trường!',
    descriptionEn:
      'Charges colossal draconic heat and fires a mountain-vaporizing thermal blast across the entire arena!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_dragon',
    formTier: 1,
    formBadgeVi: 'Dạng Thanh Long Khổng Lồ',
    formBadgeEn: 'Full Azure Dragon',
    motionStyle: 'dragon_thermal_beam',
    goldPrice: 2_750,
    diamondPrice: 120,
    damage: 266,
    range: 19.5,
    cd: 5.1,
    rageCost: 50,
    hits: 5,
    aoeRadius: 8.8,
    knockback: 28,
    burn: true,
    guardBreak: true,
    accentHex: '#f97316',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'cskill_kaido_dragon_kaifu_storm',
    name: 'Tatsumaki Kaifu · Long Quyển Phong Nhận',
    nameEn: 'Dragon Twister Demolition Gust',
    description:
      'Cuộn thân rồng xanh tạo lốc xoáy khổng lồ phóng hàng chục lưỡi liềm gió sắc bén cắt nát không gian!',
    descriptionEn:
      'Coils the serpentine dragon body to whip up giant tornadoes launching crescent wind-scythes in all directions!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_dragon',
    formTier: 1,
    formBadgeVi: 'Dạng Thanh Long Khổng Lồ',
    formBadgeEn: 'Full Azure Dragon',
    motionStyle: 'dragon_coil_wind_scythes',
    goldPrice: 2_550,
    diamondPrice: 112,
    damage: 248,
    range: 17.0,
    cd: 4.8,
    rageCost: 0,
    hits: 7,
    aoeRadius: 9.2,
    knockback: 24,
    accentHex: '#06b6d4',
    secondaryHex: '#bae6fd',
    vfxArchetype: 'dragon_slash_vortex',
  },
  {
    id: 'cskill_kaido_flame_shoryu_hakke',
    name: 'Kaen Daiko: Shoryu Hỏa Long Bát Quái',
    nameEn: 'Flame Dragon Torch: Rising Dragon Bagua',
    description:
      'Hóa thành đại hỏa long dung nham nung chảy vạn vật, lao vút xuyên mây kèm sét Bá Vương không thể cản phá!',
    descriptionEn:
      'Cloaks the colossal dragon in magma-hot flames and surges forward in an unblockable Conqueror firestorm!',
    category: 'ELEMENTAL',
    rarity: 'MYTHIC',
    recommendedFighters: ['kaido'],
    formKey: 'kaido_flamedragon',
    formTier: 3,
    formBadgeVi: 'Dạng Hỏa Long Đại Cự',
    formBadgeEn: 'Flame Dragon Torch',
    motionStyle: 'magma_dragon_cataclysm',
    goldPrice: 3_750,
    diamondPrice: 165,
    damage: 312,
    range: 18.0,
    cd: 6.4,
    rageCost: 100,
    hits: 6,
    aoeRadius: 10.8,
    knockback: 36,
    burn: true,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#ea580c',
    secondaryHex: '#fde047',
    vfxArchetype: 'meteor_volcano',
  },

  // ============================================================================
  // PRINCE LOKI OF ELBAF — BASE / RAGNIR / NIDHOGGR HYBRID / NIDHOGGR DRAGON
  // ============================================================================
  {
    id: 'cskill_loki_base_ragnir_quake',
    name: 'Elbaf Base · Búa Thần Ragnir Nứt Đất',
    nameEn: 'Elbaf Base · Ragnir Earthshatter',
    description:
      'Vung đại chùy cổ đại Ragnir quấn xích Hải Lâu Thạch đập nát mặt đất và giật tung đối phương bằng sét tím!',
    descriptionEn:
      'Swings the colossal Ragnir warhammer down onto the stage, sending chained violet thunder fissures outward!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['loki_elbaf'],
    formKey: 'loki_elbaf_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hoàng Tử Elbaf',
    formBadgeEn: 'Elbaf Base Form',
    motionStyle: 'giant_hammer_fissure',
    goldPrice: 2_450,
    diamondPrice: 108,
    damage: 246,
    range: 14.5,
    cd: 4.6,
    rageCost: 0,
    hits: 3,
    aoeRadius: 8.4,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#a855f7',
    secondaryHex: '#facc15',
    vfxArchetype: 'quake_sea_shatter',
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
    recommendedFighters: ['loki_elbaf'],
    formKey: 'loki_ragnir_unchained',
    formTier: 1,
    formBadgeVi: 'Dạng Ragnir Sóc Sấm',
    formBadgeEn: 'Ragnir Squirrel Lightning',
    motionStyle: 'ragnir_sky_hammer',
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
    id: 'cskill_loki_ragnir_ratatoskr_blitz',
    name: 'Ratatoskr · Sóc Sấm Ragnir Truy Kích',
    nameEn: 'Ratatoskr · Squirrel Lightning Blitz',
    description:
      'Giải phóng linh thú sóc thần Ratatoskr của búa Ragnir phóng lôi liên hoàn зиc-zac khóa cứng đường lui kẻ thù!',
    descriptionEn:
      'Unleashes Ragnir’s awakened Ratatoskr lightning spirit in a zig-zagging thunderbolt rush across the arena!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['loki_elbaf'],
    formKey: 'loki_ragnir_unchained',
    formTier: 1,
    formBadgeVi: 'Dạng Ragnir Sóc Sấm',
    formBadgeEn: 'Ragnir Squirrel Lightning',
    motionStyle: 'ratatoskr_zigzag_thunder',
    goldPrice: 2_700,
    diamondPrice: 118,
    damage: 260,
    range: 16.5,
    cd: 4.9,
    rageCost: 50,
    hits: 6,
    aoeRadius: 8.2,
    knockback: 25,
    hakiLightning: true,
    accentHex: '#fde047',
    secondaryHex: '#c084fc',
    vfxArchetype: 'kizaru_laser_rain',
  },
  {
    id: 'cskill_loki_hybrid_black_lightning_claw',
    name: 'Nidhoggr Hybrid · Hắc Lôi Long Trảo',
    nameEn: 'Nidhoggr Hybrid · Black Thunder Claw',
    description:
      'Vỗ đôi cánh bán rồng Nidhoggr lao bổ xuống xé toạc không gian bằng móng vuốt sét đen Bá Vương!',
    descriptionEn:
      'Beats Nidhoggr hybrid wings to dive-slash with Conqueror black-lightning dragon claws!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['loki_elbaf'],
    formKey: 'loki_nidhoggr_hybrid',
    formTier: 2,
    formBadgeVi: 'Dạng Lai Nidhogg',
    formBadgeEn: 'Nidhoggr Hybrid Form',
    motionStyle: 'hybrid_dragon_claw_dive',
    goldPrice: 3_400,
    diamondPrice: 150,
    damage: 294,
    range: 16.2,
    cd: 5.7,
    rageCost: 100,
    hits: 5,
    aoeRadius: 9.0,
    knockback: 32,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#7e22ce',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_loki_dragon_world_serpent',
    name: 'Nidhoggr · Hoàng Hôn Hắc Long Diệt Thế',
    nameEn: 'Nidhoggr World Serpent · Ragnarok Breath',
    description:
      'Hóa thân Hắc Long thần thoại gặm nhấm rễ Yggdrasil, phun bão lôi hỏa tím-đen nuốt trọn toàn bộ võ đài!',
    descriptionEn:
      'Assumes full World Serpent Nidhoggr form and unleashes an apocalyptic dark-thunder breath cataclysm!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['loki_elbaf'],
    formKey: 'loki_nidhoggr_dragon',
    formTier: 3,
    formBadgeVi: 'Dạng Hắc Long Nidhogg',
    formBadgeEn: 'Nidhoggr World Serpent',
    motionStyle: 'world_serpent_cataclysm',
    goldPrice: 3_800,
    diamondPrice: 168,
    damage: 316,
    range: 19.0,
    cd: 6.5,
    rageCost: 100,
    hits: 6,
    aoeRadius: 11.0,
    knockback: 36,
    burn: true,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#581c87',
    secondaryHex: '#fde047',
    vfxArchetype: 'ragnir_thunder_fall',
  },

  // ============================================================================
  // SHANKS & GOL D. ROGER — CONQUEROR LEGENDS (PER-FORM + SHARED KAMUSARI)
  // ============================================================================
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
    recommendedFighters: ['shanks_crimson', 'roger_king'],
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng · Bá Vương Kiếm',
    formBadgeEn: 'All Forms · Sovereign Saber',
    motionStyle: 'kamusari_slash_dash',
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
    id: 'cskill_shanks_gryphon_crimson_wave',
    name: 'Thanh Kiếm Gryphon · Xích Long Trảm',
    nameEn: 'Gryphon Saber · Crimson Flame Arc',
    description:
      'Vung thanh danh kiếm Gryphon bốc lửa Haki đỏ thẫm tạo vòng cung kiếm áp đẩy lùi và thiêu đốt kẻ địch!',
    descriptionEn:
      'Sweeps Gryphon in a blazing crimson Haki arc that scorches and knocks back opponents across mid-range!',
    category: 'SWORDSMANSHIP',
    rarity: 'LEGENDARY',
    recommendedFighters: ['shanks_crimson'],
    formKey: 'shanks_crimson_base',
    formTier: 0,
    formBadgeVi: 'Dạng Tứ Hoàng Tóc Đỏ',
    formBadgeEn: 'Red-Haired Base Form',
    motionStyle: 'crimson_saber_arc',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 248,
    range: 15.0,
    cd: 4.6,
    rageCost: 0,
    hits: 3,
    aoeRadius: 7.6,
    knockback: 26,
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ef4444',
    secondaryHex: '#fca5a5',
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'cskill_shanks_wifi_haoshoku_judgment',
    name: 'Sát Kiến Văn · Bá Vương Viễn Chinh',
    nameEn: 'Observation Killer · Sovereign Bolt',
    description:
      'Phóng tia sét Haki Bá Vương xuyên không gian khóa chặt giác quan đối thủ từ cự ly cực xa!',
    descriptionEn:
      'Projects a long-range Conqueror lightning beam across the stage that stuns and shatters future sight!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['shanks_crimson'],
    formKey: 'shanks_crimson_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thức Tỉnh Bá Vương Đỏ',
    formBadgeEn: 'Awakened Crimson Haki',
    motionStyle: 'conqueror_beam_projection',
    goldPrice: 3_600,
    diamondPrice: 160,
    damage: 306,
    range: 18.5,
    cd: 6.1,
    rageCost: 100,
    hits: 4,
    aoeRadius: 9.2,
    knockback: 32,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#b91c1c',
    secondaryHex: '#fef08a',
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'cskill_roger_ace_sovereign_cleave',
    name: 'Thanh Đao Ace · Vua Hải Tặc Phá Trận',
    nameEn: 'Supreme Cutlass Ace · Pirate King Cleave',
    description:
      'Nén Haki tối thượng vào thanh Cực Phẩm Đại Bảo Kiếm Ace, chém tung sóng xung kích vàng-đen không chạm!',
    descriptionEn:
      'Channels emission Conqueror Haki into supreme cutlass Ace for a contactless gold-crimson shockwave cleave!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['roger_king'],
    formKey: 'roger_king_base',
    formTier: 0,
    formBadgeVi: 'Dạng Vua Hải Tặc Chuẩn',
    formBadgeEn: 'Pirate King Base Form',
    motionStyle: 'supreme_cutlass_cleave',
    goldPrice: 2_650,
    diamondPrice: 115,
    damage: 258,
    range: 15.2,
    cd: 4.8,
    rageCost: 50,
    hits: 3,
    aoeRadius: 8.0,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#eab308',
    secondaryHex: '#dc2626',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_roger_god_valley_eclipse',
    name: 'Huyền Thoại God Valley · Bá Vương Nhật Thực',
    nameEn: 'God Valley Legend · Sovereign Eclipse',
    description:
      'Giải phóng toàn bộ Haki của Vua Hải Tặc tạo mái vòm sấm sét hoàng kim nổ tung cả hòn đảo!',
    descriptionEn:
      'Unleashes the full Conqueror fury of God Valley in an island-shaking golden-crimson Haki detonation!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['roger_king'],
    formKey: 'roger_king_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thức Tỉnh Vua Hải Tặc',
    formBadgeEn: 'Awakened Pirate King',
    motionStyle: 'god_valley_dome_burst',
    goldPrice: 3_750,
    diamondPrice: 165,
    damage: 314,
    range: 16.8,
    cd: 6.4,
    rageCost: 100,
    hits: 4,
    aoeRadius: 10.6,
    knockback: 36,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#facc15',
    secondaryHex: '#ef4444',
    vfxArchetype: 'galaxy_impact_dome',
  },

  // ============================================================================
  // MONKEY D. GARP — BASE & AWAKENED
  // ============================================================================
  {
    id: 'cskill_garp_blue_hole_slam',
    name: 'Blue Hole · Thiết Quyền Xuyên Đáy Biển',
    nameEn: 'Blue Hole · Abyssal Iron Fist',
    description:
      'Túm chặt mục tiêu bằng sức mạnh Anh Hùng Hải Quân rồi nện thẳng xuống sàn tạo hố sâu địa chấn!',
    descriptionEn:
      'Seizes the opponent with monstrous Marine Hero strength and drives them straight into a seafloor crater!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['garp_fist'],
    formKey: 'garp_fist_base',
    formTier: 0,
    formBadgeVi: 'Dạng Anh Hùng Hải Quân',
    formBadgeEn: 'Marine Hero Base',
    motionStyle: 'blue_hole_ground_drive',
    goldPrice: 2_400,
    diamondPrice: 105,
    damage: 248,
    range: 12.8,
    cd: 4.6,
    rageCost: 0,
    hits: 2,
    aoeRadius: 8.2,
    knockback: 30,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#38bdf8',
    secondaryHex: '#fbbf24',
    vfxArchetype: 'quake_sea_shatter',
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
    recommendedFighters: ['garp_fist'],
    formKey: 'garp_fist_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thiết Quyền Bá Vương',
    formBadgeEn: 'Awakened Galaxy Fist',
    motionStyle: 'aerial_galaxy_slam',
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
    id: 'cskill_garp_galaxy_divide',
    name: 'Galaxy Divide · Thiết Quyền Chẻ Đảo',
    nameEn: 'Galaxy Divide · Island Splitter',
    description:
      'Lao thẳng từ không trung bổ dọc nắm đấm Bá Vương xẻ đôi mặt đất bằng luồng chấn kích hoàng kim!',
    descriptionEn:
      'Rockets forward and cleaves the arena in half with a vertical Conqueror Haki fist shockwave!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['garp_fist'],
    formKey: 'garp_fist_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thiết Quyền Bá Vương',
    formBadgeEn: 'Awakened Galaxy Fist',
    motionStyle: 'vertical_fist_sky_split',
    goldPrice: 3_550,
    diamondPrice: 156,
    damage: 304,
    range: 16.0,
    cd: 6.0,
    rageCost: 100,
    hits: 3,
    aoeRadius: 9.4,
    knockback: 34,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#f59e0b',
    secondaryHex: '#ef4444',
    vfxArchetype: 'haoshoku_sky_split',
  },

  // ============================================================================
  // EDWARD NEWGATE (WHITEBEARD) — 3 FORMS (BASE / GURA / PRIME)
  // ============================================================================
  {
    id: 'cskill_wb_murakumogiri_quake',
    name: 'Murakumogiri · Đại Đao Bọc Chấn Cầu',
    nameEn: 'Murakumogiri · Quake-Wrapped Cleave',
    description:
      'Nén quả cầu chấn động trắng tinh vào lưỡi đại đao Murakumogiri rồi chém ngang làm nứt toạc không trung!',
    descriptionEn:
      'Condenses a glowing Gura quake sphere around supreme naginata Murakumogiri and cleaves space apart!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['whitebeard_quake'],
    formKey: 'whitebeard_quake_base',
    formTier: 0,
    formBadgeVi: 'Dạng Bố Già · Đại Đao Bisento',
    formBadgeEn: 'Emperor Bisento Base',
    motionStyle: 'bisento_quake_sweep',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 252,
    range: 15.0,
    cd: 4.8,
    rageCost: 0,
    hits: 3,
    aoeRadius: 8.6,
    knockback: 28,
    guardBreak: true,
    accentHex: '#e2e8f0',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'cskill_gura_sea_shatter',
    name: 'Gura Gura · Chấn Động Nứt Không Gian',
    nameEn: 'Gura Gura · Air-Shattering Quake',
    description:
      'Đấm vỡ bầu không khí bằng hai tay tạo chấn cầu trắng-xanh cực đại làm rung chuyển mặt đất và phá tan mọi phòng thủ!',
    descriptionEn:
      'Cracks the air itself with twin quake spheres, sending seismic shockwaves that shatter any guard!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['whitebeard_quake'],
    formKey: 'whitebeard_quake_gura',
    formTier: 1,
    formBadgeVi: 'Dạng Song Cầu Hải Chấn',
    formBadgeEn: 'Twin Quake Form',
    motionStyle: 'twin_quake_punch',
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
    id: 'cskill_wb_prime_shima_yurashi',
    name: 'Prime Shima Yurashi · Nghiêng Biển Đảo Lộn',
    nameEn: 'Prime Shima Yurashi · Island Tilt',
    description:
      'Sức mạnh thời hoàng kim kết hợp Haki Bá Vương và Gura Gura nắm lấy cả không gian giật nghiêng mặt biển!',
    descriptionEn:
      'Prime Whitebeard grips the air itself with Conqueror Haki and tilts the entire battlefield in a cataclysmic quake!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['whitebeard_quake'],
    formKey: 'whitebeard_quake_prime',
    formTier: 2,
    formBadgeVi: 'Dạng Thời Hoàng Kim',
    formBadgeEn: 'Prime Sovereign Form',
    motionStyle: 'island_tilt_cataclysm',
    goldPrice: 3_700,
    diamondPrice: 162,
    damage: 312,
    range: 16.5,
    cd: 6.3,
    rageCost: 100,
    hits: 4,
    aoeRadius: 11.0,
    knockback: 36,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#fef08a',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'galaxy_impact_dome',
  },

  // ============================================================================
  // TRAFALGAR LAW — BASE & AWAKENED K-ROOM
  // ============================================================================
  {
    id: 'cskill_ope_gamma_room',
    name: 'ROOM · Không Gian Dao Gamma',
    nameEn: 'ROOM · Gamma Knife Spatial Blade',
    description:
      'Mở vòm không gian ROOM màu ngọc lam rồi dịch chuyển Shambles đâm lưỡi dao bức xạ xanh xuyên qua giáp đối phương!',
    descriptionEn:
      'Expands a translucent cyan ROOM dome and teleports in to drive a gamma plasma blade straight through armor!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['law_surgeon'],
    formKey: 'law_surgeon_base',
    formTier: 0,
    formBadgeVi: 'Dạng ROOM Chuẩn',
    formBadgeEn: 'Standard ROOM Form',
    motionStyle: 'room_spatial_thrust',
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
    id: 'cskill_law_puncture_wille',
    name: 'K-ROOM: Puncture Wille · Xuyên Địa Tầng',
    nameEn: 'Awakened K-ROOM: Puncture Wille',
    description:
      'Thức tỉnh Ope Ope kéo dài thanh Kikoku khổng lồ đâm xuyên qua người mục tiêu xuống tận mạch dung nham rồi kích nổ sóng xung kích!',
    descriptionEn:
      'Extends an awakened K-ROOM blade to gigantic length, pinning the foe and detonating an internal shockwave abyss!',
    category: 'DEVIL_FRUIT',
    rarity: 'MYTHIC',
    recommendedFighters: ['law_surgeon'],
    formKey: 'law_surgeon_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thức Tỉnh K-ROOM',
    formBadgeEn: 'Awakened K-ROOM Form',
    motionStyle: 'kroom_giant_blade_pierce',
    goldPrice: 3_450,
    diamondPrice: 152,
    damage: 296,
    range: 17.0,
    cd: 6.0,
    rageCost: 100,
    hits: 5,
    aoeRadius: 9.5,
    knockback: 32,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#22d3ee',
    secondaryHex: '#a855f7',
    vfxArchetype: 'ope_gamma_room',
  },

  // ============================================================================
  // THREE ADMIRALS: KIZARU, AKAINU, AOKIJI — BASE & AWAKENED
  // ============================================================================
  {
    id: 'cskill_kizaru_yata_mirror_kick',
    name: 'Yata no Kagami · Cước Tốc Ánh Sáng',
    nameEn: 'Yata Mirror · Lightspeed Kick',
    description:
      'Phản xạ tia sáng zic-zac vòng ra sau lưng địch trong 0.1 giây rồi tung cú sút tốc độ ánh sáng nổ chói lòa!',
    descriptionEn:
      'Refracts along a golden Yata Mirror light path behind the target and delivers a blinding photon roundhouse!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['kizaru_light'],
    formKey: 'kizaru_light_base',
    formTier: 0,
    formBadgeVi: 'Dạng Đô Đốc Ánh Sáng',
    formBadgeEn: 'Light Admiral Base',
    motionStyle: 'photon_warp_roundhouse',
    goldPrice: 2_100,
    diamondPrice: 92,
    damage: 226,
    range: 16.5,
    cd: 4.2,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 26,
    guardBreak: true,
    accentHex: '#fde047',
    secondaryHex: '#fef9c3',
    vfxArchetype: 'kizaru_laser_rain',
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
    recommendedFighters: ['kizaru_light'],
    formKey: 'kizaru_light_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Quang Tốc Cực Hạn',
    formBadgeEn: 'Awakened Light God',
    motionStyle: 'aerial_photon_volley',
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
    id: 'cskill_kizaru_light_clones_blitz',
    name: 'Ama no Murakumo · Quang Phân Thân Trảm',
    nameEn: 'Ama no Murakumo · Light Clone Legion',
    description:
      'Tách ánh sáng thành đội quân phân thân hoàng kim đồng loạt lao vào chém kiếm ánh sáng từ mọi góc độ!',
    descriptionEn:
      'Splits into a squadron of dazzling holograms wielding Ama no Murakumo light swords for an omnidirectional blitz!',
    category: 'SWORDSMANSHIP',
    rarity: 'MYTHIC',
    recommendedFighters: ['kizaru_light'],
    formKey: 'kizaru_light_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Quang Tốc Cực Hạn',
    formBadgeEn: 'Awakened Light God',
    motionStyle: 'light_clone_omnislash',
    goldPrice: 3_300,
    diamondPrice: 145,
    damage: 288,
    range: 17.5,
    cd: 5.7,
    rageCost: 100,
    hits: 8,
    aoeRadius: 9.0,
    knockback: 28,
    unblockable: true,
    accentHex: '#facc15',
    secondaryHex: '#ffffff',
    vfxArchetype: 'kizaru_laser_rain',
  },
  {
    id: 'cskill_akainu_meigo_hellhound',
    name: 'Meigo · Minh Cẩu Dung Nham Xuyên Tim',
    nameEn: 'Meigo · Hellhound Magma Claw',
    description:
      'Lao ập tới hóa cánh tay thành đầu chó săn địa ngục rực nham thạch xé toạc khiên và thiêu đốt chí mạng!',
    descriptionEn:
      'Lunges forward with a concentrated molten hellhound claw that melts straight through blocks!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['akainu_magma'],
    formKey: 'akainu_magma_base',
    formTier: 0,
    formBadgeVi: 'Dạng Thủy Sư Đô Đốc',
    formBadgeEn: 'Fleet Admiral Base',
    motionStyle: 'magma_claw_thrust',
    goldPrice: 2_350,
    diamondPrice: 102,
    damage: 244,
    range: 13.5,
    cd: 4.5,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.8,
    knockback: 26,
    burn: true,
    guardBreak: true,
    accentHex: '#dc2626',
    secondaryHex: '#f97316',
    vfxArchetype: 'red_hawk_meteor',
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
    recommendedFighters: ['akainu_magma'],
    formKey: 'akainu_magma_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Địa Ngục Dung Nham',
    formBadgeEn: 'Awakened Magma Hell',
    motionStyle: 'magma_sky_barrage',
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
    id: 'cskill_akainu_dai_funka',
    name: 'Dai Funka · Đại Phun Trào Punk Hazard',
    nameEn: 'Dai Funka · Great Magma Eruption',
    description:
      'Hóa nắm đấm dung nham khổng lồ cỡ chiến hạm đấm bùng núi lửa nhấn chìm cả khu vực trong biển lửa!',
    descriptionEn:
      'Erupts a battleship-sized molten magma fist that turns the entire stage into an exploding caldera!',
    category: 'ELEMENTAL',
    rarity: 'MYTHIC',
    recommendedFighters: ['akainu_magma'],
    formKey: 'akainu_magma_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Địa Ngục Dung Nham',
    formBadgeEn: 'Awakened Magma Hell',
    motionStyle: 'giant_magma_fist_eruption',
    goldPrice: 3_400,
    diamondPrice: 150,
    damage: 298,
    range: 16.0,
    cd: 6.0,
    rageCost: 100,
    hits: 4,
    aoeRadius: 10.0,
    knockback: 34,
    burn: true,
    guardBreak: true,
    accentHex: '#ef4444',
    secondaryHex: '#facc15',
    vfxArchetype: 'meteor_volcano',
  },
  {
    id: 'cskill_aokiji_pheasant_beak',
    name: 'Pheasant Beak · Băng Điểu Xung Kích',
    nameEn: 'Pheasant Beak · Glacial Hawk Surge',
    description:
      'Phóng đại bàng băng khổng lồ sải cánh lướt băng giá đóng băng tức thì mọi mục tiêu trên đường bay!',
    descriptionEn:
      'Launches agiant sculpted ice pheasant forward in a freezing wave that shatters enemy footing!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['aokiji_frost'],
    formKey: 'aokiji_frost_base',
    formTier: 0,
    formBadgeVi: 'Dạng Đô Đốc Băng Giá',
    formBadgeEn: 'Frost Admiral Base',
    motionStyle: 'ice_bird_projectile',
    goldPrice: 2_050,
    diamondPrice: 90,
    damage: 220,
    range: 16.0,
    cd: 4.3,
    rageCost: 0,
    hits: 3,
    aoeRadius: 7.4,
    knockback: 22,
    accentHex: '#38bdf8',
    secondaryHex: '#bae6fd',
    vfxArchetype: 'glacial_ice_age',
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
    recommendedFighters: ['aokiji_frost'],
    formKey: 'aokiji_frost_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Kỷ Băng Hà',
    formBadgeEn: 'Awakened Glacial Zero',
    motionStyle: 'ice_ground_stomp',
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
    id: 'cskill_aokiji_ice_glove_impact',
    name: 'Ice Glove · Thiết Quyền Băng Hà Haki',
    nameEn: 'Ice Glove · Subzero Haki Impact',
    description:
      'Bọc găng băng dày đặc kết hợp Haki Vũ Trang thượng thừa của đệ tử Garp tung cú đấm nổ băng chấn thiên!',
    descriptionEn:
      'Encases his fist in dense glacial armor and Armament Haki for a Garp-trained subzero explosion punch!',
    category: 'HAKI',
    rarity: 'MYTHIC',
    recommendedFighters: ['aokiji_frost'],
    formKey: 'aokiji_frost_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Kỷ Băng Hà',
    formBadgeEn: 'Awakened Glacial Zero',
    motionStyle: 'ice_haki_smash',
    goldPrice: 3_350,
    diamondPrice: 148,
    damage: 292,
    range: 14.2,
    cd: 5.8,
    rageCost: 100,
    hits: 3,
    aoeRadius: 9.2,
    knockback: 34,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#0284c7',
    secondaryHex: '#e0f2fe',
    vfxArchetype: 'galaxy_impact_dome',
  },

  // ============================================================================
  // CHARLOTTE LINLIN (BIG MOM) — BASE & AWAKENED
  // ============================================================================
  {
    id: 'cskill_bigmom_ikoku_sovereignty',
    name: 'Ikoku · Uy Quyền Đại Kiếm Napoleon',
    nameEn: 'Ikoku Sovereignty · Napoleon Beam',
    description:
      'Vung đại đao Napoleon phóng luồng sóng xung kích hồng-tím khổng lồ xuyên thủng mọi chướng ngại vật!',
    descriptionEn:
      'Swings giant bicorne blade Napoleon to fire a colossal Elbaf spear-wave that blasts through guards!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['bigmom_soul'],
    formKey: 'bigmom_soul_base',
    formTier: 0,
    formBadgeVi: 'Dạng Tứ Hoàng Big Mom',
    formBadgeEn: 'Yonko Linlin Base',
    motionStyle: 'napoleon_spear_wave',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 254,
    range: 17.5,
    cd: 4.9,
    rageCost: 50,
    hits: 3,
    aoeRadius: 8.6,
    knockback: 30,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#ec4899',
    secondaryHex: '#fde047',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_bigmom_misery_maser',
    name: 'Maser Cannon & Misery · Tam Thần Hồn',
    nameEn: 'Maser Cannon & Misery · Triple Homie',
    description:
      'Hợp nhất Prometheus, Hera và Napoleon thành nữ thần lôi hỏa Misery bắn tia plasma xuyên giáp đối phương!',
    descriptionEn:
      'Fuses Prometheus, Hera, and Napoleon into blazing thunder-fire titan Misery for an unblockable Maser beam!',
    category: 'ELEMENTAL',
    rarity: 'MYTHIC',
    recommendedFighters: ['bigmom_soul'],
    formKey: 'bigmom_soul_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Chúa Tể Linh Hồn',
    formBadgeEn: 'Awakened Soul Queen',
    motionStyle: 'triple_homie_maser_beam',
    goldPrice: 3_500,
    diamondPrice: 155,
    damage: 302,
    range: 18.0,
    cd: 6.2,
    rageCost: 100,
    hits: 6,
    aoeRadius: 9.8,
    knockback: 32,
    burn: true,
    hakiLightning: true,
    unblockable: true,
    accentHex: '#f43f5e',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'ragnir_thunder_fall',
  },

  // ============================================================================
  // DONQUIXOTE DOFLAMINGO — 3 FORMS (BASE / BIRDCAGE / AWAKENED)
  // ============================================================================
  {
    id: 'cskill_doffy_overheat_whip',
    name: 'Overheat · Roi Tơ Lửa Xuyên Tầng Mây',
    nameEn: 'Overheat · Thermal String Whip',
    description:
      'Phóng sợi dây tơ dày nén nhiệt đỏ rực từ lòng bàn tay quất nổ xuyên suốt chiều dài đấu trường!',
    descriptionEn:
      'Lashes a thick superheated rope of compressed strings across the stage in a scorching explosion!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['doflamingo_string'],
    formKey: 'doflamingo_string_base',
    formTier: 0,
    formBadgeVi: 'Dạng Thiên Dạ Xoa',
    formBadgeEn: 'Heavenly Demon Base',
    motionStyle: 'overheat_flame_whip',
    goldPrice: 1_950,
    diamondPrice: 86,
    damage: 218,
    range: 16.5,
    cd: 4.3,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 24,
    burn: true,
    guardBreak: true,
    accentHex: '#fb7185',
    secondaryHex: '#f97316',
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'cskill_doffy_black_knight_slice',
    name: 'Black Knight · Phân Thân Tơ Liên Trảm',
    nameEn: 'Black Knight · String Clone Ambush',
    description:
      'Triệu hồi phân thân tơ Black Knight kẹp hai đầu cùng tung Ngũ Sắc Tơ cắt nát đối thủ từ hai phía!',
    descriptionEn:
      'Conjures a string double to pincer-attack the enemy with synchronized Five-Color String slashes!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['doflamingo_string'],
    formKey: 'doflamingo_string_birdcage',
    formTier: 1,
    formBadgeVi: 'Dạng Lồng Chim Torikago',
    formBadgeEn: 'Birdcage Torikago Form',
    motionStyle: 'clone_pincer_strings',
    goldPrice: 2_450,
    diamondPrice: 108,
    damage: 244,
    range: 15.0,
    cd: 4.8,
    rageCost: 50,
    hits: 7,
    aoeRadius: 7.8,
    knockback: 22,
    hakiLightning: true,
    accentHex: '#ec4899',
    secondaryHex: '#fbcfe8',
    vfxArchetype: 'birdcage_thread_storm',
  },
  {
    id: 'cskill_god_thread_cage',
    name: 'Thập Lục Thánh Đạn · Lồng Tơ Hắc Ám',
    nameEn: 'Sixteen Holy Bullets · God Thread',
    description:
      'Triệu hồi 16 mũi tơ thức tỉnh bọc Haki sắc lẹm đan chéo khóa chặt không gian và xé rách đối phương!',
    descriptionEn:
      'Weaves sixteen razor Haki-coated awakened strings from all angles to slice and pierce targets!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['doflamingo_string'],
    formKey: 'doflamingo_string_awakened',
    formTier: 2,
    formBadgeVi: 'Dạng Thức Tỉnh 16 Thánh Đạn',
    formBadgeEn: 'Awakened God Thread',
    motionStyle: 'awakened_thread_barrage',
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

  // ============================================================================
  // MARCO THE PHOENIX — 3 FORMS (BASE / HYBRID / IMMORTAL)
  // ============================================================================
  {
    id: 'cskill_marco_bluebird_lance',
    name: 'Bluebird · Xung Thương Phượng Hoàng Xanh',
    nameEn: 'Bluebird · Azure Phoenix Sonic Thrust',
    description:
      'Nén quả cầu lửa xanh tái sinh rồi phóng vút đi như chim bói cá nổ sóng chấn động tốc độ cao!',
    descriptionEn:
      'Compresses azure flames of regeneration and rockets forward in a high-velocity shockwave kick!',
    category: 'ELEMENTAL',
    rarity: 'RARE',
    recommendedFighters: ['marco_phoenix'],
    formKey: 'marco_phoenix_base',
    formTier: 0,
    formBadgeVi: 'Dạng Đội Trưởng Đội 1',
    formBadgeEn: '1st Division Base Form',
    motionStyle: 'bluebird_sonic_kick',
    goldPrice: 1_550,
    diamondPrice: 68,
    damage: 196,
    range: 14.2,
    cd: 3.9,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.4,
    knockback: 22,
    burn: true,
    accentHex: '#22d3ee',
    secondaryHex: '#fde047',
    vfxArchetype: 'phoenix_blue_nova',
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
    formKey: 'marco_phoenix_hybrid',
    formTier: 1,
    formBadgeVi: 'Dạng Bán Hóa Phượng Hoàng',
    formBadgeEn: 'Hybrid Phoenix Form',
    motionStyle: 'phoenix_wing_burst',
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
    id: 'cskill_marco_undying_talon_drop',
    name: 'Hoou-in · Ấn Chưởng Thần Điểu Bất Diệt',
    nameEn: 'Phoenix Brand · Undying Sky Dive',
    description:
      'Hóa thân toàn phần Thần Điểu Lửa Xanh lao bổ từ thiên không giáng móng vuốt xuyên giáp cực đại!',
    descriptionEn:
      'Soars as the full Immortal Azure Phoenix and plunges down with a guard-shattering talon shockwave!',
    category: 'ELEMENTAL',
    rarity: 'MYTHIC',
    recommendedFighters: ['marco_phoenix'],
    formKey: 'marco_phoenix_immortal',
    formTier: 2,
    formBadgeVi: 'Dạng Thần Điểu Bất Tử',
    formBadgeEn: 'Immortal Phoenix Form',
    motionStyle: 'immortal_phoenix_dive',
    goldPrice: 3_200,
    diamondPrice: 140,
    damage: 284,
    range: 16.5,
    cd: 5.6,
    rageCost: 100,
    hits: 5,
    aoeRadius: 9.2,
    knockback: 30,
    burn: true,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#06b6d4',
    secondaryHex: '#fef08a',
    vfxArchetype: 'phoenix_blue_nova',
  },

  // ============================================================================
  // BOA HANCOCK, JINBE, BROOK, ROBIN, FRANKY, USOPP, NAMI — BASE & AWAKENED
  // ============================================================================
  {
    id: 'cskill_boa_slave_arrow_storm',
    name: 'Slave Arrow · Mưa Tên Mê Hoặc Hóa Đá',
    nameEn: 'Slave Arrow · Petrifying Heart Volley',
    description:
      'Kéo căng trái tim hồng Mero Mero bắn hàng loạt mũi tên tình yêu khóa cứng và làm nứt vỡ đối phương!',
    descriptionEn:
      'Draws a giant glowing Mero Mero heart bow to loose a storm of petrifying pink arrows!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['boa_empress'],
    formKey: 'boa_empress_base',
    formTier: 0,
    formBadgeVi: 'Dạng Nữ Hoàng Hải Tặc',
    formBadgeEn: 'Pirate Empress Base',
    motionStyle: 'heart_arrow_volley',
    goldPrice: 1_850,
    diamondPrice: 82,
    damage: 212,
    range: 16.0,
    cd: 4.3,
    rageCost: 0,
    hits: 6,
    aoeRadius: 7.4,
    knockback: 18,
    accentHex: '#f43f5e',
    secondaryHex: '#fbcfe8',
    vfxArchetype: 'birdcage_thread_storm',
  },
  {
    id: 'cskill_boa_perfume_femur_shatter',
    name: 'Perfume Femur · Cước Nữ Đế Vỡ Tượng Đá',
    nameEn: 'Perfume Femur · Kuja Sovereign Shatter',
    description:
      'Nhào lộn tốc độ cao tung cú đá bọc Haki Bá Vương Kuja hóa đá phần va chạm rồi đập vụn thành mảnh vỡ!',
    descriptionEn:
      'Cartwheels in with Conqueror Haki to petrify on contact and shatter enemy defenses into rubble!',
    category: 'HAKI',
    rarity: 'LEGENDARY',
    recommendedFighters: ['boa_empress'],
    formKey: 'boa_empress_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Bá Vương Nữ Đế Kuja',
    formBadgeEn: 'Awakened Kuja Empress',
    motionStyle: 'acrobatic_petrify_kick',
    goldPrice: 2_600,
    diamondPrice: 115,
    damage: 256,
    range: 13.8,
    cd: 5.0,
    rageCost: 50,
    hits: 4,
    aoeRadius: 7.6,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#e11d48',
    secondaryHex: '#fde047',
    vfxArchetype: 'haoshoku_sky_split',
  },
  {
    id: 'cskill_jinbe_brick_fist_wave',
    name: 'Ngũ Thiên Ngói Chân Quyền · Thủy Chấn',
    nameEn: 'Five Thousand Brick Fist · Tidal Shock',
    description:
      'Đấm chấn động hơi nước trong không khí truyền nội kình Karate Người Cá xuyên thẳng vào trong cơ thể địch!',
    descriptionEn:
      'Strikes moisture in the air itself with Fish-Man Karate, sending an armor-ignoring shockwave forward!',
    category: 'HAKI',
    rarity: 'RARE',
    recommendedFighters: ['jinbe_tide'],
    formKey: 'jinbe_tide_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hiệp Sĩ Biển Khơi',
    formBadgeEn: 'First Son of the Sea Base',
    motionStyle: 'karate_palm_shock',
    goldPrice: 1_500,
    diamondPrice: 65,
    damage: 198,
    range: 12.5,
    cd: 4.0,
    rageCost: 0,
    hits: 2,
    aoeRadius: 6.8,
    knockback: 26,
    guardBreak: true,
    accentHex: '#0284c7',
    secondaryHex: '#bae6fd',
    vfxArchetype: 'quake_sea_shatter',
  },
  {
    id: 'cskill_ocean_vagabond_drill',
    name: 'Ngư Nhân Không Thủ · Hải Lưu Cực Đại',
    nameEn: 'Fish-Man Karate · Vagabond Drill',
    description:
      'Xoáy dòng hải lưu xanh thẳm nén thành đại pháo nước băng khoan thủng thế thủ đối phương!',
    descriptionEn:
      'Compresses deep-sea currents into a spiraling aquatic lance that drills right through guards!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['jinbe_tide'],
    formKey: 'jinbe_tide_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Lục Hải Đại Võ Sư',
    formBadgeEn: 'Awakened Master of Tides',
    motionStyle: 'karate_water_drill',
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
    id: 'cskill_brook_hanauta_sanchou',
    name: 'Hanauta Sanchou: Yahazu Giri',
    nameEn: 'Three-Verse Humming: Arrow-Notch Slash',
    description:
      'Lướt qua đối thủ nhanh như một cơn gió lạnh, tra kiếm vào vỏ rồi vết chém băng giá mới nổ tung!',
    descriptionEn:
      'Glides past the foe faster than the eye can see; as Soul Solid sheathes, freezing slashes erupt!',
    category: 'SWORDSMANSHIP',
    rarity: 'EPIC',
    recommendedFighters: ['brook_soul'],
    formKey: 'brook_soul_base',
    formTier: 0,
    formBadgeVi: 'Dạng Kiếm Sĩ Băng Hồn',
    formBadgeEn: 'Soul King Base Form',
    motionStyle: 'sheathe_delayed_freeze_slash',
    goldPrice: 1_750,
    diamondPrice: 76,
    damage: 210,
    range: 15.5,
    cd: 4.1,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.6,
    knockback: 20,
    accentHex: '#67e8f9',
    secondaryHex: '#f8fafc',
    vfxArchetype: 'glacial_ice_age',
  },
  {
    id: 'cskill_brook_soul_king_blizzard',
    name: 'Soul Solid · Khúc Nhạc Bão Tuyết Âm Giới',
    nameEn: 'Soul King · Underworld Blizzard Sonata',
    description:
      'Triệu hồi linh hồn xanh ngọc khổng lồ tấu vang giai điệu băng giá đóng băng toàn bộ kẻ địch trong vùng!',
    descriptionEn:
      'Manifests Brook’s towering spectral Soul King aura, unleashing an underworld blizzard vortex!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['brook_soul'],
    formKey: 'brook_soul_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Linh Hồn Âm Giới',
    formBadgeEn: 'Awakened Underworld Soul',
    motionStyle: 'soul_blizzard_concert',
    goldPrice: 2_450,
    diamondPrice: 108,
    damage: 246,
    range: 15.0,
    cd: 4.9,
    rageCost: 50,
    hits: 6,
    aoeRadius: 8.8,
    knockback: 24,
    guardBreak: true,
    accentHex: '#22d3ee',
    secondaryHex: '#c084fc',
    vfxArchetype: 'glacial_ice_age',
  },
  {
    id: 'cskill_robin_gigantesco_stomp',
    name: 'Gigantesco Mano · Song Cước Hoa Khổng Lồ',
    nameEn: 'Gigantesco Mano · Twin Blossom Stomp',
    description:
      'Nở rộ hai bàn chân khổng lồ từ cánh hoa anh đào giẫm sập mặt đất khiến đối thủ không kịp trở tay!',
    descriptionEn:
      'Blooms twin colossal flower-petal legs directly over the enemy to crush them into the ground!',
    category: 'DEVIL_FRUIT',
    rarity: 'EPIC',
    recommendedFighters: ['robin_bloom'],
    formKey: 'robin_bloom_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hoa Hana Hana',
    formBadgeEn: 'Hana-Hana Base Form',
    motionStyle: 'petal_giant_stomp',
    goldPrice: 1_800,
    diamondPrice: 80,
    damage: 214,
    range: 15.0,
    cd: 4.4,
    rageCost: 0,
    hits: 2,
    aoeRadius: 8.2,
    knockback: 24,
    guardBreak: true,
    accentHex: '#ec4899',
    secondaryHex: '#f5d0fe',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_robin_demonio_clutch',
    name: 'Demonio Fleur · Grand Jacuzzi Clutch',
    nameEn: 'Demonio Fleur · Grand Jacuzzi Clutch',
    description:
      'Hiện nguyên hình Ác Quỷ có cánh đen sẫm khóa chặt toàn thân đối phương trong vòng tay hoa hắc ám!',
    descriptionEn:
      'Manifests winged dark-aura Demonio Fleur to ensnare and snap enemy defenses without mercy!',
    category: 'DEVIL_FRUIT',
    rarity: 'LEGENDARY',
    recommendedFighters: ['robin_bloom'],
    formKey: 'robin_bloom_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Ác Quỷ Demonio',
    formBadgeEn: 'Awakened Demonio Fleur',
    motionStyle: 'demonio_wing_clutch',
    goldPrice: 2_650,
    diamondPrice: 116,
    damage: 258,
    range: 15.5,
    cd: 5.2,
    rageCost: 50,
    hits: 5,
    aoeRadius: 8.6,
    knockback: 26,
    unblockable: true,
    accentHex: '#9333ea',
    secondaryHex: '#f472b6',
    vfxArchetype: 'birdcage_thread_storm',
  },
  {
    id: 'cskill_franky_coup_de_vent',
    name: 'Coup de Vent · Đại Pháo Khí Nén Cola',
    nameEn: 'Coup de Vent · Cola Shockwave Cannon',
    description:
      'Ghép hai cánh tay Cyborg bằng ống chữ T bắn luồng gió siêu áp suất thổi bay cả đội hình địch!',
    descriptionEn:
      'Locks both cyborg forearms with a T-pipe to blast a massive compressed-Cola air shockwave!',
    category: 'ELEMENTAL',
    rarity: 'RARE',
    recommendedFighters: ['franky_cyborg'],
    formKey: 'franky_cyborg_base',
    formTier: 0,
    formBadgeVi: 'Dạng Cyborg BF-37',
    formBadgeEn: 'Cyborg BF-37 Base',
    motionStyle: 'cyborg_air_cannon',
    goldPrice: 1_450,
    diamondPrice: 64,
    damage: 196,
    range: 15.5,
    cd: 4.1,
    rageCost: 0,
    hits: 2,
    aoeRadius: 7.4,
    knockback: 32,
    guardBreak: true,
    accentHex: '#06b6d4',
    secondaryHex: '#facc15',
    vfxArchetype: 'rankyaku_tempest',
  },
  {
    id: 'cskill_franky_radical_laser_sweep',
    name: 'Franky Radical Beam · Siêu Pháo Laser',
    nameEn: 'General Franky · Radical Laser Beam',
    description:
      'Tích tụ năng lượng công nghệ Vegapunk bắn chùm tia laser vàng rực xuyên thấu tạo hố nổ nhiệt khổng lồ!',
    descriptionEn:
      'Charges Vegapunk-grade photon cells and fires a searing Radical Beam across the entire stage!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['franky_cyborg'],
    formKey: 'franky_cyborg_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Đại Tướng Thiết Giáp',
    formBadgeEn: 'General Franky Shogun',
    motionStyle: 'radical_beam_posture',
    goldPrice: 2_500,
    diamondPrice: 110,
    damage: 252,
    range: 18.0,
    cd: 5.0,
    rageCost: 50,
    hits: 5,
    aoeRadius: 8.4,
    knockback: 28,
    burn: true,
    guardBreak: true,
    accentHex: '#facc15',
    secondaryHex: '#22d3ee',
    vfxArchetype: 'kizaru_laser_rain',
  },
  {
    id: 'cskill_usopp_firebird_star',
    name: 'Hi no Tori Boshi · Đạn Phượng Hoàng Lửa',
    nameEn: 'Firebird Star · Kabuto Snipe',
    description:
      'Giương ná Kuro Kabuto bắn viên đạn hóa chim phượng hoàng lửa sải cánh đốt cháy mục tiêu từ xa!',
    descriptionEn:
      'Fires a blazing phoenix-shaped projectile from Black Kabuto that ignites enemies from afar!',
    category: 'ELEMENTAL',
    rarity: 'RARE',
    recommendedFighters: ['usopp_snipe'],
    formKey: 'usopp_snipe_base',
    formTier: 0,
    formBadgeVi: 'Dạng Vua Bắn Tỉa',
    formBadgeEn: 'Sniper King Base',
    motionStyle: 'slingshot_firebird_snipe',
    goldPrice: 1_350,
    diamondPrice: 60,
    damage: 192,
    range: 18.5,
    cd: 3.8,
    rageCost: 0,
    hits: 3,
    aoeRadius: 6.8,
    knockback: 20,
    burn: true,
    accentHex: '#f97316',
    secondaryHex: '#84cc16',
    vfxArchetype: 'red_hawk_meteor',
  },
  {
    id: 'cskill_usopp_impact_wolf_shock',
    name: 'Pop Green: Impact Wolf · Sói Xung Kích',
    nameEn: 'Pop Green: Impact Wolf Detonation',
    description:
      'Bắn hạt giống Pop Green mọc thành sói cỏ khổng lồ lao tới phát nổ sóng xung kích đường kính 3 mét!',
    descriptionEn:
      'Sprouts a giant Pop Green wolf that charges forward and unleashes a devastating Impact Dial shockwave!',
    category: 'ELEMENTAL',
    rarity: 'LEGENDARY',
    recommendedFighters: ['usopp_snipe'],
    formKey: 'usopp_snipe_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thần Nhãn Quan Sát',
    formBadgeEn: 'God Usopp Observation',
    motionStyle: 'pop_green_impact_wolf',
    goldPrice: 2_350,
    diamondPrice: 102,
    damage: 244,
    range: 17.5,
    cd: 4.8,
    rageCost: 50,
    hits: 3,
    aoeRadius: 8.6,
    knockback: 30,
    guardBreak: true,
    accentHex: '#84cc16',
    secondaryHex: '#fde047',
    vfxArchetype: 'galaxy_impact_dome',
  },
  {
    id: 'cskill_nami_thunderbolt_tempo',
    name: 'Thunderbolt Tempo · Gậy Thời Tiết Gọi Bão',
    nameEn: 'Sorcery Clima-Tact · Thunderbolt Tempo',
    description:
      'Xoay gậy Sorcery Clima-Tact ngưng tụ mây đen hạ áp rồi giáng chùm tia sét xanh vàng chuẩn xác!',
    descriptionEn:
      'Twirls the Sorcery Clima-Tact to seed storm clouds and strike foes with homing thunderbolts!',
    category: 'ELEMENTAL',
    rarity: 'RARE',
    recommendedFighters: ['nami_storm'],
    formKey: 'nami_storm_base',
    formTier: 0,
    formBadgeVi: 'Dạng Hoa Tiêu Bão Tố',
    formBadgeEn: 'Cat Burglar Base',
    motionStyle: 'clima_tact_twirl_bolt',
    goldPrice: 1_350,
    diamondPrice: 60,
    damage: 190,
    range: 16.5,
    cd: 3.8,
    rageCost: 0,
    hits: 4,
    aoeRadius: 7.2,
    knockback: 18,
    accentHex: '#38bdf8',
    secondaryHex: '#fde047',
    vfxArchetype: 'ragnir_thunder_fall',
  },
  {
    id: 'cskill_zeus_raitei_drop',
    name: 'Lôi Thần Zeus · Thiên Lôi Giáng Thế',
    nameEn: 'Thunder God Zeus · Raitei Drop',
    description:
      'Gọi thần mây sấm sét Zeus hóa chùy gai truy đuổi rồi giáng chuỗi tia chớp hoàng kim dày đặc xuống đối thủ!',
    descriptionEn:
      'Commands thundercloud homie Zeus to rain crackling golden-cyan lightning bolts directly onto the target!',
    category: 'ELEMENTAL',
    rarity: 'EPIC',
    recommendedFighters: ['nami_storm'],
    formKey: 'nami_storm_awakened',
    formTier: 1,
    formBadgeVi: 'Dạng Thần Mây Zeus',
    formBadgeEn: 'Awakened Zeus Clima-Tact',
    motionStyle: 'clima_thunder_call',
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

  // ============================================================================
  // UNIVERSAL ROKUSHIKI & HAKI TECHNIQUES (ALL FIGHTERS · ALL FORMS)
  // ============================================================================
  {
    id: 'cskill_rankyaku_tempest',
    name: 'Lục Thức · Lam Cước Cuồng Phong (Rankyaku)',
    nameEn: 'Rokushiki · Rankyaku Tempest Wave',
    description:
      'Vung chân siêu thanh phóng 3 luồng lưỡi gió sắc bén quét tầm xa — phù hợp mở chuỗi combo cho mọi tướng và mọi dạng!',
    descriptionEn:
      'Whips supersonic air-blade crescents across mid-range — a sleek opener usable in every form!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'crescent_sweep_kick',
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
      'Lướt Soru áp sát tung mưa đòn đâm siêu tốc bọc Haki Vũ Trang dồn sát thương cực nhanh ở mọi trạng thái!',
    descriptionEn:
      'Soru-dashes in and unleashes a blinding Armament-Haki finger-pistol barrage at point-blank speed!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'soru_rapid_jab',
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
    id: 'cskill_geppo_meteor_stomp',
    name: 'Nguyệt Bộ · Không Kích Thiên Thạch',
    nameEn: 'Geppo · Sky Meteor Stomp',
    description:
      'Đạp không trung bật vọt lên cao rồi lao xuống tạo vụ nổ địa chấn diện rộng hất tung kẻ thù!',
    descriptionEn:
      'Sky-walks upward and plunges down like a blazing comet, blasting foes away in a ground crater!',
    category: 'ROKUSHIKI',
    rarity: 'RARE',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'skywalk_dive_stomp',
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
    id: 'cskill_ryuo_internal_rupture',
    name: 'Haki Ryuo · Nội Phá Chấn Ba',
    nameEn: 'Ryuo Haki · Internal Rupture Wave',
    description:
      'Truyền Haki Lưu Anh xuyên qua lớp giáp gây nổ từ bên trong, phá vỡ phòng thủ tuyệt đối!',
    descriptionEn:
      'Channels flowing Wano Ryuo Haki straight through armor to detonate from within and shatter guard!',
    category: 'HAKI',
    rarity: 'EPIC',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'ryuo_palm_blast',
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
    id: 'cskill_haoshoku_conqueror_roar',
    name: 'Haki Bá Vương · Đế Vương Áp Chế',
    nameEn: 'Conqueror Haki · Emperor Pulse',
    description:
      'Giải phóng vầng sóng Haki Bá Vương 360° hất văng mọi đối thủ xung quanh và phá tan thế thủ!',
    descriptionEn:
      'Unleashes a 360° Conqueror Haki shockwave dome that blows back nearby enemies and shatters guard!',
    category: 'HAKI',
    rarity: 'EPIC',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'conqueror_roar_pulse',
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
  {
    id: 'cskill_rokuogan_shockwave',
    name: 'Lục Thức Bí Truyền · Lục Vương Súng (Rokuogan)',
    nameEn: 'Ultimate Rokushiki · Rokuogan Impact',
    description:
      'Đặt hai nắm đấm chồng trước ngực phóng luồng xung kích tối thượng của Lục Thức xuyên thủng lục phủ ngũ tạng!',
    descriptionEn:
      'Stacks both fists at point-blank range to fire the secret seventh Rokushiki internal shockwave!',
    category: 'ROKUSHIKI',
    rarity: 'LEGENDARY',
    formKey: 'ALL',
    formBadgeVi: 'Mọi Dạng',
    formBadgeEn: 'All Forms',
    motionStyle: 'rokuogan_twin_fist_pulse',
    goldPrice: 2_300,
    diamondPrice: 100,
    damage: 238,
    range: 11.5,
    cd: 4.8,
    rageCost: 50,
    hits: 3,
    aoeRadius: 7.0,
    knockback: 28,
    hakiLightning: true,
    guardBreak: true,
    accentHex: '#fbbf24',
    secondaryHex: '#38bdf8',
    vfxArchetype: 'quake_sea_shatter',
  },
  ...MOUSE_SKILLS,
  ...MIXED_PACKS,
] as const;

export function getComboTechById(id: string): ComboTechniqueSpec | undefined {
  return COMBO_TECHNIQUE_CATALOG.find((c) => c.id === id);
}

export function getCustomSkillById(id: string): CustomSkillSpec | undefined {
  return CUSTOM_SKILL_CATALOG.find((s) => s.id === id);
}

// ============================================================================
// CANONICAL FORM KEY RESOLUTION & PER-FORM SKILL FILTERING
// ============================================================================

const FIGHTER_CANONICAL_FORM_KEYS: Record<FighterId, readonly string[]> = {
  luffy: ['luffy_base', 'luffy_pre_ts_gear2', 'luffy_pre_ts_gear3'],
  luffy_post_ts: ['luffy_post_ts_base', 'luffy_gear2', 'luffy_gear3', 'luffy_gear4', 'luffy_gear5'],
  zoro: ['zoro_base', 'zoro_asura', 'zoro_koh'],
  zoro_pre_ts: ['zoro_pre_ts_base', 'zoro_pre_ts_bandana', 'zoro_pre_ts_asura'],
  sanji: ['sanji_base', 'sanji_diable', 'sanji_ifrit'],
  sanji_pre_ts: ['sanji_pre_ts_base', 'sanji_pre_ts_diable'],
  nami_pre_ts: ['nami_pre_ts_base', 'nami_pre_ts_thunderbolt'],
  usopp_sogeking: ['usopp_pre_ts_base', 'usopp_sogeking_mask'],
  chopper_pre_ts: ['chopper_pre_ts_base', 'chopper_pre_ts_arm', 'chopper_pre_ts_monster'],
  robin_pre_ts: ['robin_pre_ts_base', 'robin_pre_ts_cien_fleur'],
  franky_pre_ts: ['franky_pre_ts_base', 'franky_pre_ts_centaur'],
  brook_pre_ts: ['brook_pre_ts_base', 'brook_pre_ts_hanauta'],
  chopper_monster: ['chopper_kungfu_heavy', 'chopper_horn_guard', 'chopper_monster_point'],
  smoker_white: ['smoker_white_base', 'smoker_white_logia'],
  rayleigh_dark: ['rayleigh_dark_base', 'rayleigh_dark_conqueror'],
  enel_god: ['enel_god_base', 'enel_god_raigo', 'enel_god_amaru'],
  magellan_venom: ['magellan_venom_base', 'magellan_venom_demon'],
  ace_flame: ['ace_flame_base', 'ace_flame_hidaruma', 'ace_flame_entei'],
  katakuri_mochi: ['katakuri_mochi_base', 'katakuri_mochi_donuts', 'katakuri_mochi_zangiri'],
  fujitora_gravity: ['fujitora_gravity_base', 'fujitora_gravity_meteor', 'fujitora_gravity_cosmic'],
  sengoku_buddha: ['sengoku_buddha_base', 'sengoku_buddha_daibutsu'],
  blackbeard_dark: ['blackbeard_dark_base', 'blackbeard_dual_emperor'],
  kaido: ['kaido_base', 'kaido_dragon', 'kaido_hybrid', 'kaido_flamedragon'],
  lucci_cp0: ['lucci_base', 'lucci_hybrid', 'lucci_awakened'],
  loki_elbaf: [
    'loki_elbaf_base',
    'loki_ragnir_unchained',
    'loki_nidhoggr_hybrid',
    'loki_nidhoggr_dragon',
  ],
  whitebeard_quake: [
    'whitebeard_quake_base',
    'whitebeard_quake_gura',
    'whitebeard_quake_prime',
  ],
  marco_phoenix: [
    'marco_phoenix_base',
    'marco_phoenix_hybrid',
    'marco_phoenix_immortal',
  ],
  doflamingo_string: [
    'doflamingo_string_base',
    'doflamingo_string_birdcage',
    'doflamingo_string_awakened',
  ],
  shanks_crimson: ['shanks_crimson_base', 'shanks_crimson_awakened'],
  garp_fist: ['garp_fist_base', 'garp_fist_awakened'],
  roger_king: ['roger_king_base', 'roger_king_awakened'],
  law_surgeon: ['law_surgeon_base', 'law_surgeon_awakened'],
  kizaru_light: ['kizaru_light_base', 'kizaru_light_awakened'],
  akainu_magma: ['akainu_magma_base', 'akainu_magma_awakened'],
  aokiji_frost: ['aokiji_frost_base', 'aokiji_frost_awakened'],
  bigmom_soul: ['bigmom_soul_base', 'bigmom_soul_awakened'],
  boa_empress: ['boa_empress_base', 'boa_empress_awakened'],
  jinbe_tide: ['jinbe_tide_base', 'jinbe_tide_awakened'],
  brook_soul: ['brook_soul_base', 'brook_soul_awakened'],
  robin_bloom: ['robin_bloom_base', 'robin_bloom_awakened'],
  franky_cyborg: ['franky_cyborg_base', 'franky_cyborg_awakened'],
  usopp_snipe: ['usopp_snipe_base', 'usopp_snipe_awakened'],
  nami_storm: ['nami_storm_base', 'nami_storm_awakened'],
};

const FORM_KEY_ALIASES: Record<string, string> = {
  loki_base: 'loki_elbaf_base',
  loki_ragnir: 'loki_ragnir_unchained',
  loki_hybrid: 'loki_nidhoggr_hybrid',
  loki_dragon: 'loki_nidhoggr_dragon',
  whitebeard_base: 'whitebeard_quake_base',
  whitebeard_gura: 'whitebeard_quake_gura',
  whitebeard_prime: 'whitebeard_quake_prime',
  marco_base: 'marco_phoenix_base',
  marco_hybrid: 'marco_phoenix_hybrid',
  marco_immortal: 'marco_phoenix_immortal',
  doflamingo_base: 'doflamingo_string_base',
  doflamingo_birdcage: 'doflamingo_string_birdcage',
  doflamingo_awakened: 'doflamingo_string_awakened',
  shanks_base: 'shanks_crimson_base',
  shanks_awakened: 'shanks_crimson_awakened',
  garp_base: 'garp_fist_base',
  garp_awakened: 'garp_fist_awakened',
  roger_base: 'roger_king_base',
  roger_awakened: 'roger_king_awakened',
  rayleigh_base: 'rayleigh_dark_base',
  rayleigh_awakened: 'rayleigh_dark_conqueror',
  rayleigh_dark_awakened: 'rayleigh_dark_conqueror',
  smoker_base: 'smoker_white_base',
  smoker_awakened: 'smoker_white_logia',
  smoker_white_awakened: 'smoker_white_logia',
  law_base: 'law_surgeon_base',
  law_awakened: 'law_surgeon_awakened',
  kizaru_base: 'kizaru_light_base',
  kizaru_awakened: 'kizaru_light_awakened',
  akainu_base: 'akainu_magma_base',
  akainu_awakened: 'akainu_magma_awakened',
  aokiji_base: 'aokiji_frost_base',
  aokiji_awakened: 'aokiji_frost_awakened',
  bigmom_base: 'bigmom_soul_base',
  bigmom_awakened: 'bigmom_soul_awakened',
  boa_base: 'boa_empress_base',
  boa_awakened: 'boa_empress_awakened',
  jinbe_base: 'jinbe_tide_base',
  jinbe_awakened: 'jinbe_tide_awakened',
  brook_base: 'brook_soul_base',
  brook_awakened: 'brook_soul_awakened',
  robin_base: 'robin_bloom_base',
  robin_awakened: 'robin_bloom_awakened',
  franky_base: 'franky_cyborg_base',
  franky_awakened: 'franky_cyborg_awakened',
  usopp_base: 'usopp_snipe_base',
  usopp_awakened: 'usopp_snipe_awakened',
  usopp_sogeking_base: 'usopp_pre_ts_base',
  usopp_sogeking_awakened: 'usopp_sogeking_mask',
  nami_base: 'nami_storm_base',
  nami_awakened: 'nami_storm_awakened',
  nami_pre_ts_awakened: 'nami_pre_ts_thunderbolt',
  robin_pre_ts_awakened: 'robin_pre_ts_cien_fleur',
  franky_pre_ts_awakened: 'franky_pre_ts_centaur',
  brook_pre_ts_awakened: 'brook_pre_ts_hanauta',
  chopper_monster_base: 'chopper_kungfu_heavy',
  chopper_monster_awakened: 'chopper_monster_point',
  enel_base: 'enel_god_base',
  enel_awakened: 'enel_god_amaru',
  magellan_base: 'magellan_venom_base',
  magellan_awakened: 'magellan_venom_demon',
  ace_base: 'ace_flame_base',
  ace_awakened: 'ace_flame_entei',
  katakuri_base: 'katakuri_mochi_base',
  katakuri_awakened: 'katakuri_mochi_zangiri',
  fujitora_base: 'fujitora_gravity_base',
  fujitora_awakened: 'fujitora_gravity_cosmic',
  sengoku_base: 'sengoku_buddha_base',
  sengoku_awakened: 'sengoku_buddha_daibutsu',
  blackbeard_base: 'blackbeard_dark_base',
  blackbeard_awakened: 'blackbeard_dual_emperor',
};

/**
 * Normalizes shorthand or sub-mode form keys into the canonical form key used across
 * `specsLoader.ts`, `HeroShowcaseModal.tsx`, `UniversalAnimeModelLoader.ts`, and `Fighter.ts`.
 */
export function normalizeShowcaseFormKey(
  rawFormKey: string,
  subMode?: CustomSkillSubMode
): string {
  const clean = (rawFormKey || '').trim();
  if (!clean) return '';
  if (clean.toUpperCase() === 'ALL') return 'ALL';
  if (clean === 'luffy_gear4') {
    return subMode === 'snakeman' ? 'luffy_gear4_snakeman' : 'luffy_gear4_boundman';
  }
  const lower = clean.toLowerCase();
  return FORM_KEY_ALIASES[lower] ?? lower;
}

/**
 * Resolves the canonical form key for any `(fighterId, formTier, subMode)` combination.
 */
export function resolveCanonicalShowcaseFormKey(
  fighterId: FighterId,
  formTier: number,
  subMode?: CustomSkillSubMode
): string {
  const forms = FIGHTER_CANONICAL_FORM_KEYS[fighterId];
  if (!forms || forms.length === 0) {
    return formTier <= 0 ? `${fighterId}_base` : `${fighterId}_awakened`;
  }
  const safeTier = Math.max(0, Math.min(forms.length - 1, Math.trunc(formTier || 0)));
  const rawId = forms[safeTier];
  if (rawId === 'luffy_gear4') {
    return subMode === 'snakeman' ? 'luffy_gear4_snakeman' : 'luffy_gear4_boundman';
  }
  return rawId;
}

/**
 * Checks whether a skill can be equipped/executed in the specified `(fighterId, formKey, formTier, subMode)`.
 */
export function isSkillCompatibleWithForm(
  skill: CustomSkillSpec,
  fighterId: FighterId,
  formKey: string,
  formTier: number,
  subMode?: CustomSkillSubMode
): boolean {
  const rec = skill.recommendedFighters;
  if (rec && rec.length > 0 && !rec.includes(fighterId)) {
    return false;
  }

  const effectiveSubMode = subMode ?? 'boundman';
  const rawSkillForm = skill.formKey?.trim();
  const isAllForms = !rawSkillForm || rawSkillForm.toUpperCase() === 'ALL';
  if (isAllForms) {
    if (skill.formTier !== undefined && skill.formTier !== formTier) {
      return false;
    }
    return true;
  }

  const targetCanonical =
    formKey && formKey.trim() && formKey.trim().toUpperCase() !== 'ALL'
      ? normalizeShowcaseFormKey(formKey, effectiveSubMode)
      : resolveCanonicalShowcaseFormKey(fighterId, formTier, effectiveSubMode);
  const skillCanonical = normalizeShowcaseFormKey(
    rawSkillForm,
    skill.subMode ?? effectiveSubMode
  );
  if (skillCanonical !== targetCanonical) return false;
  if (
    (fighterId === 'luffy' || fighterId === 'luffy_post_ts') &&
    targetCanonical.startsWith('luffy_gear4') &&
    skill.subMode &&
    skill.subMode !== effectiveSubMode
  ) {
    return false;
  }
  return true;
}

/**
 * Returns all buyable & equippable skills for a specific `(fighterId, formKey, formTier, subMode)`,
 * ordered with Form-Specific signature skills first, followed by Fighter-Wide skills, then Universal skills.
 */
export function getSkillsForFighterAndForm(
  fighterId: FighterId,
  formKey: string,
  formTier: number,
  subMode?: CustomSkillSubMode
): CustomSkillSpec[] {
  const effectiveSubMode = subMode ?? 'boundman';
  const targetCanonical =
    formKey && formKey.trim() && formKey.trim().toUpperCase() !== 'ALL'
      ? normalizeShowcaseFormKey(formKey, effectiveSubMode)
      : resolveCanonicalShowcaseFormKey(fighterId, formTier, effectiveSubMode);

  const formSpecific: CustomSkillSpec[] = [];
  const fighterUniversal: CustomSkillSpec[] = [];
  const globalUniversal: CustomSkillSpec[] = [];

  for (const skill of CUSTOM_SKILL_CATALOG) {
    const rec = skill.recommendedFighters;
    const isFighterMatch = !rec || rec.length === 0 || rec.includes(fighterId);
    if (!isFighterMatch) continue;

    const rawSkillForm = skill.formKey?.trim();
    const isAllForms = !rawSkillForm || rawSkillForm.toUpperCase() === 'ALL';

    if (!isAllForms) {
      const skillCanonical = normalizeShowcaseFormKey(
        rawSkillForm,
        skill.subMode ?? effectiveSubMode
      );
      if (skillCanonical !== targetCanonical) continue;
      if (
        (fighterId === 'luffy' || fighterId === 'luffy_post_ts') &&
        targetCanonical.startsWith('luffy_gear4') &&
        skill.subMode &&
        skill.subMode !== effectiveSubMode
      ) {
        continue;
      }
      formSpecific.push(skill);
    } else if (rec && rec.length > 0 && rec.includes(fighterId)) {
      if (skill.formTier !== undefined && skill.formTier !== formTier) continue;
      fighterUniversal.push(skill);
    } else {
      globalUniversal.push(skill);
    }
  }

  return [...formSpecific, ...fighterUniversal, ...globalUniversal];
}

/**
 * Merges active custom skill bindings for a given form (`equippedFormSkills[formKey]` + compatible global `equippedCustomSkills`).
 * Form-specific bindings take priority over global bindings when the same `skillId` appears in both.
 */
export function getActiveFormCustomSkillBindings(
  globalBindings: readonly CustomSkillBinding[] | undefined,
  equippedFormSkills: Record<string, readonly CustomSkillBinding[]> | undefined,
  formKey?: string,
  subMode?: CustomSkillSubMode
): CustomSkillBinding[] {
  const normalizedTarget = formKey ? normalizeShowcaseFormKey(formKey, subMode) : '';
  const result: CustomSkillBinding[] = [];
  const seenSkillIds = new Set<string>();

  if (equippedFormSkills && normalizedTarget && normalizedTarget !== 'ALL') {
    for (const [k, list] of Object.entries(equippedFormSkills)) {
      if (!Array.isArray(list)) continue;
      if (normalizeShowcaseFormKey(k, subMode) === normalizedTarget) {
        for (const b of list) {
          if (!b || !b.skillId || !b.keyCode || seenSkillIds.has(b.skillId)) continue;
          seenSkillIds.add(b.skillId);
          result.push(b);
        }
      }
    }
  }

  if (Array.isArray(globalBindings)) {
    for (const b of globalBindings) {
      if (!b || !b.skillId || !b.keyCode || seenSkillIds.has(b.skillId)) continue;
      if (normalizedTarget && normalizedTarget !== 'ALL') {
        const sk = getCustomSkillById(b.skillId);
        const rawSkForm = sk?.formKey?.trim();
        if (rawSkForm && rawSkForm.toUpperCase() !== 'ALL') {
          const skNorm = normalizeShowcaseFormKey(rawSkForm, sk?.subMode ?? subMode);
          if (skNorm !== normalizedTarget) {
            continue;
          }
        }
      }
      seenSkillIds.add(b.skillId);
      result.push(b);
    }
  }

  return result;
}

// ============================================================================
// KEY VALIDATION & SUGGESTION (SINGLE KEYS + OPTIONAL CHORD KEYS, PER-FORM)
// ============================================================================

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

const ALLOWED_CHORD_MODIFIERS = new Set([
  'W',
  'S',
  'A',
  'D',
  'Shift',
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
]);

const DIRECTIONAL_CORE_CONFLICT_ACTIONS = new Set([
  'p1_light',
  'p1_heavy',
  'p1_guard',
  'p1_skill1',
  'p1_skill2',
  'p1_ult',
]);

/**
 * Keys with a job of their own that the settings page does not list. A skill bound to one
 * hides that job, so they are offered last and the player is told: [Vietnamese, English].
 */
export const FIXED_KEY_JOBS: Readonly<Record<string, readonly [string, string]>> = {
  KeyH: ['bắn pháo tàu', 'the ship cannon'],
  KeyN: ['nói với đồng đội', 'team voice'],
  KeyP: ['mở cửa hàng 5v5', 'the 5v5 shop'],
  KeyY: ['khóa góc nhìn 5v5', 'the 5v5 camera lock'],
  Home: ['đặt lại góc nhìn 5v5', 'resetting the 5v5 camera'],
  Digit6: ['dùng vật phẩm giữa hiệp', 'round items'],
  Digit7: ['dùng vật phẩm giữa hiệp', 'round items'],
  Digit8: ['dùng vật phẩm giữa hiệp', 'round items'],
  Digit9: ['dùng vật phẩm giữa hiệp', 'round items'],
  Digit0: ['dùng vật phẩm giữa hiệp', 'round items'],
  Backquote: ['tạm dừng', 'pausing'],
  F4: ['mở bảng đo tốc độ', 'the speed panel'],
};

/** Free keys in the order they are offered: near the left hand first, keys with a fixed job last. */
export const SUGGESTED_FREE_KEYS: readonly string[] = [
  'KeyJ',
  'KeyZ',
  'KeyX',
  'KeyC',
  'KeyV',
  'KeyG',
  'KeyT',
  'KeyK',
  'KeyL',
  'KeyU',
  'KeyI',
  'KeyO',
  'KeyB',
  'KeyM',
  'Comma',
  'Period',
  'Semicolon',
  'Quote',
  'Minus',
  'Equal',
  'W+KeyJ',
  'S+KeyJ',
  'Shift+KeyJ',
  'NumpadAdd',
  'NumpadSubtract',
  'NumpadMultiply',
  'NumpadDivide',
  'Insert',
  'PageUp',
  'Delete',
  'End',
  'PageDown',
  'W+KeyZ',
  'S+KeyZ',
  'Shift+KeyZ',
  'KeyN',
  'KeyH',
  'Digit0',
  'Digit9',
  'Digit8',
  'Digit7',
  'Digit6',
  'W+KeyH',
  'S+KeyH',
  'Shift+KeyH',
  'W+KeyN',
  'S+KeyN',
  'Shift+KeyN',
];

function canonicalizeChordModifier(mod: string): string {
  if (mod === 'KeyW') return 'W';
  if (mod === 'KeyS') return 'S';
  if (mod === 'KeyA') return 'A';
  if (mod === 'KeyD') return 'D';
  if (mod === 'ShiftLeft' || mod === 'ShiftRight') return 'Shift';
  return mod;
}

export function normalizeCustomKeyCode(rawCode: string): string {
  const clean = (rawCode || '').trim();
  if (!clean.includes('+')) return clean;
  const parts = clean.split('+').map((p) => p.trim());
  if (parts.length === 2) parts[0] = canonicalizeChordModifier(parts[0]);
  return parts.join('+');
}

export function isValidKeyCodeString(code: string): boolean {
  if (typeof code !== 'string') return false;
  const clean = code.trim();
  if (clean.length < 2 || clean.length > 21 * MOUSE_LIMIT - 1) return false;
  if (clean.includes('+')) {
    const parts = clean.split('+').map((p) => p.trim());
    if (parts.every(p => p === 'MouseLeft' || p === 'MouseRight')) {
      const left = parts.filter(p => p === 'MouseLeft').length;
      const right = parts.length - left;
      // Legacy three-click bindings also support alternating or identical buttons.
      return parts.length === 3 || (left > 0 && right > 0 && left <= MOUSE_LIMIT &&
        right <= MOUSE_LIMIT && (parts.length === 2 || parts.indexOf('MouseRight') === left));
    }
    if (parts.length !== 2 || clean.length > 32) return false;
    const [mod, base] = parts;
    const isMouseBase = base === 'MouseLeft' || base === 'MouseRight';
    if (!ALLOWED_CHORD_MODIFIERS.has(mod) || (!isMouseBase && (
      base.length < 2 ||
      base.length > 24 ||
      !/^[A-Za-z0-9]+$/.test(base) ||
      DISALLOWED_BIND_KEYS.has(base)
    ))) {
      return false;
    }
    if (isMouseBase) return true;
    const canonMod = canonicalizeChordModifier(mod);
    if (
      (canonMod === 'W' && base === 'KeyW') ||
      (canonMod === 'S' && base === 'KeyS') ||
      (canonMod === 'A' && base === 'KeyA') ||
      (canonMod === 'D' && base === 'KeyD') ||
      (canonMod === 'Shift' && (base === 'ShiftLeft' || base === 'ShiftRight'))
    ) {
      return false;
    }
    return true;
  }

  return clean.length <= 32 && /^[A-Za-z0-9]+$/.test(clean) && !DISALLOWED_BIND_KEYS.has(clean);
}

export interface CustomKeyValidationResult {
  valid: boolean;
  reason?: 'invalid_key' | 'core_conflict' | 'custom_conflict';
  conflictLabel?: string;
}

/**
 * Validates that a custom skill hotkey does NOT collide with:
 * 1. Reserved OS/menu keys (`Escape`, `Tab`, `Meta`, `Alt`, `ControlLeft`)
 * 2. Any core gameplay binding in `coreBindings` (or built-in directional skills like W+U / S+I)
 * 3. Any other custom skill active in the **same form** (so e.g. `[Z]` on `luffy_base` and `[Z]` on `luffy_gear5`
 *    do NOT conflict with each other, while two skills in the SAME form cannot share `[Z]`).
 */
export function validateCustomSkillKey(
  keyCode: string,
  coreBindings: Record<string, string>,
  coreActionLabels: Record<string, string>,
  existingBindings: readonly CustomSkillBinding[],
  ignoreSkillId?: string,
  activeFormKey?: string,
  equippedFormSkills?: Record<string, readonly CustomSkillBinding[]>
): CustomKeyValidationResult {
  const rawClean = (keyCode || '').trim();
  if (!isValidKeyCodeString(rawClean)) {
    return {
      valid: false,
      reason: 'invalid_key',
      conflictLabel: 'Phím hệ thống không thể gán cho chiêu thức.',
    };
  }
  const clean = normalizeCustomKeyCode(rawClean);

  if (clean.includes('+')) {
    const [mod, base] = clean.split('+');
    for (const [action, boundCode] of Object.entries(coreBindings)) {
      if (normalizeCustomKeyCode(boundCode) === clean) {
        return {
          valid: false,
          reason: 'core_conflict',
          conflictLabel: coreActionLabels[action] ?? action,
        };
      }
      if (
        base !== 'MouseLeft' &&
        base !== 'MouseRight' &&
        (mod === 'W' || mod === 'S') &&
        DIRECTIONAL_CORE_CONFLICT_ACTIONS.has(action) &&
        boundCode === base
      ) {
        return {
          valid: false,
          reason: 'core_conflict',
          conflictLabel: `${mod} + ${coreActionLabels[action] ?? action}`,
        };
      }
    }
  } else {
    for (const [action, boundCode] of Object.entries(coreBindings)) {
      if (boundCode === clean) {
        return {
          valid: false,
          reason: 'core_conflict',
          conflictLabel: coreActionLabels[action] ?? action,
        };
      }
    }
  }

  const normalizedActiveForm = activeFormKey ? normalizeShowcaseFormKey(activeFormKey) : '';
  const targetSkill = ignoreSkillId ? getCustomSkillById(ignoreSkillId) : undefined;
  const targetExplicitForm =
    targetSkill?.formKey && targetSkill.formKey.toUpperCase() !== 'ALL'
      ? normalizeShowcaseFormKey(targetSkill.formKey, targetSkill.subMode)
      : '';

  const candidateList: readonly CustomSkillBinding[] =
    equippedFormSkills && normalizedActiveForm && normalizedActiveForm !== 'ALL'
      ? getActiveFormCustomSkillBindings(existingBindings, equippedFormSkills, normalizedActiveForm)
      : existingBindings;

  for (const existing of candidateList) {
    if (!existing) continue;
    if (ignoreSkillId && existing.skillId === ignoreSkillId) continue;

    // If validating for a specific active form (without equippedFormSkills passed), ignore bindings exclusive to another form
    const existingSkill = getCustomSkillById(existing.skillId);
    const existingExplicitForm =
      existingSkill?.formKey && existingSkill.formKey.toUpperCase() !== 'ALL'
        ? normalizeShowcaseFormKey(existingSkill.formKey, existingSkill.subMode)
        : '';

    if (
      normalizedActiveForm &&
      normalizedActiveForm !== 'ALL' &&
      !equippedFormSkills &&
      existingExplicitForm &&
      existingExplicitForm !== normalizedActiveForm
    ) {
      continue;
    }

    // Also if rebinding a form-specific skill (`ignoreSkillId`) against a combined list, two different explicit forms never collide
    if (
      !normalizedActiveForm &&
      targetExplicitForm &&
      existingExplicitForm &&
      targetExplicitForm !== existingExplicitForm
    ) {
      continue;
    }

    if (normalizeCustomKeyCode(existing.keyCode) === clean) {
      return {
        valid: false,
        reason: 'custom_conflict',
        conflictLabel: existingSkill?.name ?? existing.skillId,
      };
    }
  }

  return { valid: true };
}

export function suggestFreeKeyCode(
  coreBindings: Record<string, string>,
  existingBindings: readonly CustomSkillBinding[],
  activeFormKey?: string,
  equippedFormSkills?: Record<string, readonly CustomSkillBinding[]>
): string | null {
  const normalizedActiveForm = activeFormKey ? normalizeShowcaseFormKey(activeFormKey) : '';
  const scopedBindings: readonly CustomSkillBinding[] =
    equippedFormSkills && normalizedActiveForm && normalizedActiveForm !== 'ALL'
      ? getActiveFormCustomSkillBindings(existingBindings, equippedFormSkills, normalizedActiveForm)
      : normalizedActiveForm && normalizedActiveForm !== 'ALL'
        ? existingBindings.filter((b) => {
            const sk = getCustomSkillById(b.skillId);
            const rawForm = sk?.formKey?.trim();
            if (!rawForm || rawForm.toUpperCase() === 'ALL') return true;
            return normalizeShowcaseFormKey(rawForm, sk?.subMode) === normalizedActiveForm;
          })
        : existingBindings;

  const used = new Set<string>([
    ...Object.values(coreBindings).map((k) => normalizeCustomKeyCode(k)),
    ...scopedBindings.map((b) => normalizeCustomKeyCode(b.keyCode)),
  ]);

  // Mark built-in directional combat chords (W/S + core attack/skill keys) as used
  for (const [action, boundCode] of Object.entries(coreBindings)) {
    if (DIRECTIONAL_CORE_CONFLICT_ACTIONS.has(action) && boundCode) {
      used.add(`W+${boundCode}`);
      used.add(`S+${boundCode}`);
    }
  }

  for (const candidate of SUGGESTED_FREE_KEYS) {
    if (!used.has(normalizeCustomKeyCode(candidate))) return candidate;
  }
  return null;
}
