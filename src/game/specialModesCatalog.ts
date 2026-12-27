import { ALL_FIGHTER_IDS, type FighterId } from '../../shared/economyCatalog';
import { ALL_SHIP_IDS, type ShipId } from '../../shared/shipsCatalog';
import type { AIDifficulty, GameMode, StageId, TeamFormat, WeatherId } from './types';

export const LAUNCH_SPECIAL_MODE_EVENT = 'gld:launch-special-mode' as const;
export const STORY_SAGA_UPDATED_EVENT = 'gld:story-saga-updated' as const;
export const STORY_SAGA_STORAGE_KEY = 'gld3d_story_saga_v1' as const;

export type SpecialModeId =
  | 'NONE'
  | 'BOSS_RAID_SOLO'
  | 'BOSS_RAID_COOP'
  | 'URF_HYPER_HAKI'
  | 'GRAND_LINE_SAGA'
  | 'MYSTERY_ALL_RANDOM_3V3'
  | 'IMPEL_SURVIVAL';

export type ModesCategoryFilterId =
  | 'ALL'
  | 'SPECIAL'
  | 'CAMPAIGN'
  | 'BOSS_RAID'
  | 'CLASSIC_PRIVATE';

export interface ModesCategoryTabMeta {
  id: ModesCategoryFilterId;
  labelVi: string;
  labelEn: string;
}

export const MODES_CATEGORY_TABS: readonly ModesCategoryTabMeta[] = [
  {
    id: 'ALL',
    labelVi: 'Tất Cả Chế Độ',
    labelEn: 'All Modes',
  },
  {
    id: 'SPECIAL',
    labelVi: '🔥 Chế Độ Đặc Biệt (URF & Ngẫu Nhiên)',
    labelEn: '🔥 Special Modes (URF & Roulette)',
  },
  {
    id: 'CAMPAIGN',
    labelVi: '🗺️ Chiến Dịch 8 Đảo',
    labelEn: '🗺️ 8-Island Campaign',
  },
  {
    id: 'BOSS_RAID',
    labelVi: '🐉 Săn Boss Tứ Hoàng',
    labelEn: '🐉 Yonko Boss Raid',
  },
  {
    id: 'CLASSIC_PRIVATE',
    labelVi: '⚔️ Đấu Tập · 2P · Phòng Riêng',
    labelEn: '⚔️ Practice · 2P · Private Room',
  },
] as const;

export interface UrfHyperHakiModifiers {
  /** 3-Bar Rage Gauge filled to 300/300 immediately at round start */
  startingRage: number;
  /** Automatically transform into peak awakened form at round start */
  autoMaxAwakenAtStart: boolean;
  /** Cooldown multiplier (0.2 = 80% cooldown reduction) */
  cooldownMultiplier: number;
  /** Energy / stamina regeneration speed multiplier */
  energyRegenMultiplier: number;
  /** Rage buildup multiplier on hit / block */
  rageGainMultiplier: number;
  /** Pirate Ship naval rage buildup multiplier for rapid cannon broadsides */
  shipRageGainMultiplier: number;
}

export const URF_HYPER_HAKI_MODIFIERS: UrfHyperHakiModifiers = {
  startingRage: 300,
  autoMaxAwakenAtStart: true,
  cooldownMultiplier: 0.2,
  energyRegenMultiplier: 5.0,
  rageGainMultiplier: 4.0,
  shipRageGainMultiplier: 3.5,
};

export interface BossRaidModifiers {
  bossHp: number;
  bossScaleMultiplier: number;
  bossStartFormTier: number;
  goldBonusPct: number;
  roundDurationSec: number;
}

export interface StorySagaModifiers {
  chapterNumber: number;
  chapterId: string;
  bossHpMultiplier: number;
  bossStartFormTier: number;
  rewardGold: number;
  rewardDiamonds: number;
}

export interface ImpelSurvivalModifiers {
  waveStartHpMultiplier: number;
  healPerWavePct: number;
  goldBonusPct: number;
}

export interface SpecialModeLaunchDetail {
  specialMode: SpecialModeId;
  stage?: StageId;
  weather?: WeatherId;
  gameMode?: GameMode;
  teamFormat?: TeamFormat;
  teamSize?: 1 | 2 | 3;
  difficulty?: AIDifficulty;
  bossId?: FighterId;
  bossFormId?: string;
  p1SquadIds?: [FighterId, FighterId, FighterId];
  p2SquadIds?: [FighterId, FighterId, FighterId];
  p1ShipId?: ShipId;
  p2ShipId?: ShipId;
  p1ShipLevel?: number;
  p2ShipLevel?: number;
  chapterNumber?: number;
  chapterId?: string;
  bannerTitleVi?: string;
  bannerTitleEn?: string;
  bannerSubtitleVi?: string;
  bannerSubtitleEn?: string;
  bannerAccentHex?: string;
  urfModifiers?: UrfHyperHakiModifiers;
  bossModifiers?: BossRaidModifiers;
  storyModifiers?: StorySagaModifiers;
  survivalModifiers?: ImpelSurvivalModifiers;
}

export function dispatchSpecialModeLaunch(detail: SpecialModeLaunchDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<SpecialModeLaunchDetail>(LAUNCH_SPECIAL_MODE_EVENT, { detail })
  );
}

/* ============================================================================
 * 1. BOSS_RAID_GAUNTLET — 4 Selectable Colossal Yonko & Mythic Raid Bosses
 * ========================================================================== */

export interface RaidBossCatalogEntry {
  id: string;
  bossId: FighterId;
  portraitFormId?: string;
  stage: StageId;
  weather: WeatherId;
  mapBannerUrl: string;
  nameVi: string;
  nameEn: string;
  epithetVi: string;
  epithetEn: string;
  arenaLabelVi: string;
  arenaLabelEn: string;
  descVi: string;
  descEn: string;
  goldBonusPct: number;
  goldBadgeVi: string;
  goldBadgeEn: string;
  raidHp: number;
  bossScaleMultiplier: number;
  bossStartFormTier: number;
  accentHex: string;
  gradientFrom: string;
  commanderSquadIds: [FighterId, FighterId, FighterId];
}

export const RAID_BOSS_GAUNTLET_CATALOG: readonly RaidBossCatalogEntry[] = [
  {
    id: 'raid_kaido',
    bossId: 'kaido',
    stage: 'onigashima',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_onigashima.jpg',
    nameVi: 'Kaido Bách Thú',
    nameEn: 'Kaido of the Beasts',
    epithetVi: 'Tứ Hoàng · Sinh Vật Mạnh Nhất Thế Giới',
    epithetEn: 'Yonko · Strongest Creature Alive',
    arenaLabelVi: 'Đỉnh Sọ Quỷ Onigashima',
    arenaLabelEn: 'Onigashima Skull Dome',
    descVi:
      'Đại chiến Boss 3 giai đoạn: Nhân Thú Haki Bá Vương → Thanh Long 3D Khổng Lồ → Hỏa Long Đại Đế càn quét toàn sân.',
    descEn:
      '3-phase Colossal Raid: Conqueror Hybrid → Giant 3D Azure Dragon → Flame Bagua arena-wide cataclysm.',
    goldBonusPct: 35,
    goldBadgeVi: '+35% Vàng',
    goldBadgeEn: '+35% Gold',
    raidHp: 24_000,
    bossScaleMultiplier: 1.18,
    bossStartFormTier: 1,
    accentHex: '#c084fc',
    gradientFrom: 'from-purple-950/90 via-fuchsia-950/75 to-slate-950',
    commanderSquadIds: ['kaido', 'doflamingo_string', 'katakuri_mochi'],
  },
  {
    id: 'raid_bigmom',
    bossId: 'bigmom_soul',
    stage: 'whole_cake_mirror',
    weather: 'moonlight',
    mapBannerUrl: '/assets/maps/map_whole_cake_mirror.jpg',
    nameVi: 'Big Mom · Prometheus & Zeus',
    nameEn: 'Big Mom · Prometheus & Zeus',
    epithetVi: 'Tứ Hoàng · Nữ Hoàng Vạn Quốc Totto Land',
    epithetEn: 'Yonko · Queen of Totto Land',
    arenaLabelVi: 'Thế Giới Gương Whole Cake',
    arenaLabelEn: 'Whole Cake Mirror World',
    descVi:
      'Triệu hồi song linh hồn tối thượng mặt trời Prometheus & mây sét Zeus, kết hợp kiếm Ikoku xuyên thủng mọi lớp giáp.',
    descEn:
      'Commands solar Homie Prometheus & thundercloud Zeus alongside Ikoku Sovereignty shockwaves inside Mirror World.',
    goldBonusPct: 35,
    goldBadgeVi: '+35% Vàng',
    goldBadgeEn: '+35% Gold',
    raidHp: 23_500,
    bossScaleMultiplier: 1.18,
    bossStartFormTier: 1,
    accentHex: '#f472b6',
    gradientFrom: 'from-fuchsia-950/90 via-rose-950/75 to-slate-950',
    commanderSquadIds: ['bigmom_soul', 'katakuri_mochi', 'doflamingo_string'],
  },
  {
    id: 'raid_loki',
    bossId: 'loki_elbaf',
    portraitFormId: 'loki_nidhoggr_dragon',
    stage: 'elbaf_yggdrasil',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_elbaf_yggdrasil.jpg',
    nameVi: 'Hoàng Tử Loki · Hắc Long Nidhogg',
    nameEn: 'Prince Loki · Black Dragon Nidhogg',
    epithetVi: 'Thần Thoại Elbaf · Ác Thần Đại Thụ Yggdrasil',
    epithetEn: 'Mythic Elbaf · World-Tree Destroyer',
    arenaLabelVi: 'Đại Thụ Thần Giới Elbaf',
    arenaLabelEn: 'Elbaf Sacred Yggdrasil',
    descVi:
      'Búa thần sấm Ragnir thức tỉnh hóa thân Hắc Long Nidhogg nuốt chửng bầu trời Bắc Âu. Thử thách khó nhất — thưởng Vàng cao nhất!',
    descEn:
      'Wields thunder-hammer Ragnir and transforms into Mythic World-Serpent Nidhogg beneath Yggdrasil. Highest Gold Bounty!',
    goldBonusPct: 45,
    goldBadgeVi: '+45% Vàng',
    goldBadgeEn: '+45% Gold',
    raidHp: 26_500,
    bossScaleMultiplier: 1.22,
    bossStartFormTier: 2,
    accentHex: '#a3e635',
    gradientFrom: 'from-emerald-950/90 via-lime-950/75 to-slate-950',
    commanderSquadIds: ['loki_elbaf', 'kaido', 'shanks_crimson'],
  },
  {
    id: 'raid_blackbeard',
    bossId: 'blackbeard_dark',
    stage: 'marineford',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_marineford.jpg',
    nameVi: 'Râu Đen · Song Quả Tứ Hoàng',
    nameEn: 'Blackbeard · Dual-Fruit Yonko',
    epithetVi: 'Tứ Hoàng · Bóng Tối Yami & Chấn Động Gura',
    epithetEn: 'Yonko · Darkness & Tremor Cataclysm',
    arenaLabelVi: 'Quảng Trường Tổng Bộ Marineford',
    arenaLabelEn: 'Marineford Summit Plaza',
    descVi:
      'Hố đen Kurouzu hút chặt mục tiêu vô hiệu hóa né tránh, bồi tiếp cú đấm Chấn Động làm nứt toạc cả bầu trời Marineford!',
    descEn:
      'Pulls hunters into Black Vortex Kurouzu before shattering the sky with Gura Gura seaquakes across Marineford Plaza!',
    goldBonusPct: 40,
    goldBadgeVi: '+40% Vàng',
    goldBadgeEn: '+40% Gold',
    raidHp: 25_000,
    bossScaleMultiplier: 1.16,
    bossStartFormTier: 1,
    accentHex: '#fb923c',
    gradientFrom: 'from-orange-950/90 via-red-950/75 to-slate-950',
    commanderSquadIds: ['blackbeard_dark', 'aokiji_frost', 'magellan_venom'],
  },
] as const;

/* ============================================================================
 * 2. GRAND_LINE_SAGA — 8-Island Canon Story Campaign Tower + localStorage
 * ========================================================================== */

export type StoryChapterStatus = 'CLEARED' | 'CURRENT' | 'LOCKED';

export interface StorySagaChapterEntry {
  chapterNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  chapterId: string;
  arcBadgeVi: string;
  arcBadgeEn: string;
  titleVi: string;
  titleEn: string;
  bossId: FighterId;
  bossFormId?: string;
  bossNameVi: string;
  bossNameEn: string;
  stage: StageId;
  weather: WeatherId;
  mapBannerUrl: string;
  difficulty: AIDifficulty;
  difficultyLabelVi: string;
  difficultyLabelEn: string;
  descVi: string;
  descEn: string;
  bossHpMultiplier: number;
  bossStartFormTier: number;
  rewardGold: number;
  rewardDiamonds: number;
  accentHex: string;
  enemySquadIds: [FighterId, FighterId, FighterId];
}

export const GRAND_LINE_SAGA_CHAPTERS: readonly StorySagaChapterEntry[] = [
  {
    chapterNumber: 1,
    chapterId: 'ch1_east_blue_dawn',
    arcBadgeVi: 'ĐẢO 01 · BÌNH MINH RA KHƠI',
    arcBadgeEn: 'ISLAND 01 · ROMANCE DAWN',
    titleVi: 'Biển Đông & Cửa Ngõ Đại Hải Trình',
    titleEn: 'East Blue & Dawn Reef',
    bossId: 'smoker_white',
    bossNameVi: 'Đại Tá Smoker · Thợ Săn Trắng',
    bossNameEn: 'Captain Smoker · White Hunter',
    stage: 'grandline',
    weather: 'sunset',
    mapBannerUrl: '/assets/maps/map_grandline.jpg',
    difficulty: 'rookie',
    difficultyLabelVi: 'Tân Binh',
    difficultyLabelEn: 'Rookie',
    descVi:
      'Vượt chốt chặn Hải Quân tại cửa ngõ Đại Hải Trình trước làn khói Moku Moku và thập thủ Đá Biển của Smoker!',
    descEn:
      'Break through the Navy blockade at the Grand Line entrance against Smoker’s White Blow & Seastone Jitte!',
    bossHpMultiplier: 0.95,
    bossStartFormTier: 0,
    rewardGold: 300,
    rewardDiamonds: 10,
    accentHex: '#38bdf8',
    enemySquadIds: ['smoker_white', 'nami_pre_ts', 'zoro_pre_ts'],
  },
  {
    chapterNumber: 2,
    chapterId: 'ch2_skypiea_shandora',
    arcBadgeVi: 'ĐẢO 02 · ĐẢO TRỜI 10.000M',
    arcBadgeEn: 'ISLAND 02 · SKY ISLAND',
    titleVi: 'Thánh Địa Shandora · Chúa Trời Sấm Sét',
    titleEn: 'Skypiea Thunder God',
    bossId: 'enel_god',
    bossNameVi: 'Chúa Trời Enel · 200 Triệu Volt',
    bossNameEn: 'God Enel · 200M Volt Amaru',
    stage: 'skypiea_shandora',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_skypiea_shandora.jpg',
    difficulty: 'rookie',
    difficultyLabelVi: 'Tân Binh+',
    difficultyLabelEn: 'Rookie+',
    descVi:
      'Giữa tàn tích vàng Shandora rền vang sấm chớp, đánh bại lôi thần Enel và thắp sáng tiếng chuông vàng lịch sử!',
    descEn:
      'Clash atop golden Shandora amidst thunderclouds to topple Lightning God Enel and ring the Golden Belfry!',
    bossHpMultiplier: 1.05,
    bossStartFormTier: 1,
    rewardGold: 400,
    rewardDiamonds: 15,
    accentHex: '#facc15',
    enemySquadIds: ['enel_god', 'chopper_pre_ts', 'robin_pre_ts'],
  },
  {
    chapterNumber: 3,
    chapterId: 'ch3_enies_lobby',
    arcBadgeVi: 'ĐẢO 03 · THÁP TƯ PHÁP',
    arcBadgeEn: 'ISLAND 03 · JUDICIAL TOWER',
    titleVi: 'Enies Lobby · Huyết Chiến Gear 2',
    titleEn: 'Enies Lobby Tower',
    bossId: 'luffy',
    bossFormId: 'luffy_gear2',
    bossNameVi: 'Luffy Gear 2 · Tuyên Chiến Thế Giới',
    bossNameEn: 'Luffy Gear 2 · Jet Gatling Reckoning',
    stage: 'enies_lobby',
    weather: 'sunset',
    mapBannerUrl: '/assets/maps/map_enies_lobby.jpg',
    difficulty: 'warlord',
    difficultyLabelVi: 'Thất Vũ Hải',
    difficultyLabelEn: 'Warlord',
    descVi:
      'Bắn cháy lá cờ Chính Phủ Thế Giới! Đối đầu tốc độ siêu thanh của Luffy Gear 2 trên đỉnh Tháp Tư Pháp!',
    descEn:
      'Burn the World Government flag and test your reflexes against supersonic Gear 2 Jet Gatling atop the Tower of Law!',
    bossHpMultiplier: 1.12,
    bossStartFormTier: 1,
    rewardGold: 500,
    rewardDiamonds: 20,
    accentHex: '#60a5fa',
    enemySquadIds: ['luffy', 'zoro_pre_ts', 'sanji_pre_ts'],
  },
  {
    chapterNumber: 4,
    chapterId: 'ch4_impel_down',
    arcBadgeVi: 'ĐẢO 04 · ĐẠI NGỤC NGẦM',
    arcBadgeEn: 'ISLAND 04 · UNDERSEA PRISON',
    titleVi: 'Impel Down · Địa Ngục Độc Dược',
    titleEn: 'Impel Down Venom Hell',
    bossId: 'magellan_venom',
    bossNameVi: 'Tổng Giám Ngục Magellan · Hydra Độc',
    bossNameEn: 'Warden Magellan · Venom Demon',
    stage: 'impel_down',
    weather: 'moonlight',
    mapBannerUrl: '/assets/maps/map_impel_down.jpg',
    difficulty: 'warlord',
    difficultyLabelVi: 'Thất Vũ Hải',
    difficultyLabelEn: 'Warlord',
    descVi:
      'Phá ngục tầng 6 dưới đáy biển sâu — sinh tồn trước rồng độc Hydra và Ác Quỷ Độc Dược đỏ thẫm của Magellan!',
    descEn:
      'Break out from Level 6 of the Great Gaol while dodging corrosive Hydra waves and Magellan’s crimson Venom Demon!',
    bossHpMultiplier: 1.2,
    bossStartFormTier: 1,
    rewardGold: 650,
    rewardDiamonds: 20,
    accentHex: '#ef4444',
    enemySquadIds: ['magellan_venom', 'jinbe_tide', 'ace_flame'],
  },
  {
    chapterNumber: 5,
    chapterId: 'ch5_marineford_war',
    arcBadgeVi: 'ĐẢO 05 · THƯỢNG ĐỈNH CHIẾN',
    arcBadgeEn: 'ISLAND 05 · SUMMIT WAR',
    titleVi: 'Tổng Bộ Marineford · Cơn Mưa Dung Nham',
    titleEn: 'Marineford Summit War',
    bossId: 'akainu_magma',
    bossNameVi: 'Đô Đốc Akainu · Công Lý Tuyệt Đối',
    bossNameEn: 'Admiral Akainu · Meteor Volcano',
    stage: 'marineford',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_marineford.jpg',
    difficulty: 'warlord',
    difficultyLabelVi: 'Thất Vũ Hải+',
    difficultyLabelEn: 'Warlord+',
    descVi:
      'Giữa chiến trường vĩ đại nhất lịch sử, vượt qua mưa thiên thạch dung nham Dai Funka của Thủy Sư Đô Đốc Akainu!',
    descEn:
      'Stand amidst the greatest war in pirate history and survive Admiral Akainu’s relentless Meteor Volcano magma fists!',
    bossHpMultiplier: 1.3,
    bossStartFormTier: 1,
    rewardGold: 800,
    rewardDiamonds: 25,
    accentHex: '#f97316',
    enemySquadIds: ['akainu_magma', 'kizaru_light', 'aokiji_frost'],
  },
  {
    chapterNumber: 6,
    chapterId: 'ch6_dressrosa_colosseum',
    arcBadgeVi: 'ĐẢO 06 · TÂN THẾ GIỚI',
    arcBadgeEn: 'ISLAND 06 · CORRIDA ARENA',
    titleVi: 'Đấu Trường Dressrosa · Phá Hủy Lồng Chim',
    titleEn: 'Dressrosa Colosseum',
    bossId: 'doflamingo_string',
    bossNameVi: 'Thiên Dạ Xoa Doflamingo · Tơ Thức Tỉnh',
    bossNameEn: 'Donquixote Doflamingo · Awakened Threads',
    stage: 'dressrosa',
    weather: 'sunset',
    mapBannerUrl: '/assets/maps/map_dressrosa.jpg',
    difficulty: 'yonko',
    difficultyLabelVi: 'Tứ Hoàng',
    difficultyLabelEn: 'Yonko',
    descVi:
      'Lồng Chim đang khép lại! Nghiền nát 16 mũi tên Thần Thánh Trắng thức tỉnh của Thiên Dạ Xoa tại Corrida!',
    descEn:
      'The Birdcage is closing! Shatter Doflamingo’s 16 Holy Bullets of awakened God Thread inside Corrida Colosseum!',
    bossHpMultiplier: 1.38,
    bossStartFormTier: 1,
    rewardGold: 1000,
    rewardDiamonds: 30,
    accentHex: '#fbbf24',
    enemySquadIds: ['doflamingo_string', 'fujitora_gravity', 'law_surgeon'],
  },
  {
    chapterNumber: 7,
    chapterId: 'ch7_onigashima_roof',
    arcBadgeVi: 'ĐẢO 07 · QUỐC ĐỘ WANO',
    arcBadgeEn: 'ISLAND 07 · WANO ROOFTOP',
    titleVi: 'Đỉnh Onigashima · Quyết Tử Tứ Hoàng',
    titleEn: 'Onigashima Skull Roof',
    bossId: 'kaido',
    bossNameVi: 'Tứ Hoàng Kaido · Lôi Minh Bát Quái',
    bossNameEn: 'Emperor Kaido · Thunder Bagua',
    stage: 'onigashima',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_onigashima.jpg',
    difficulty: 'yonko',
    difficultyLabelVi: 'Tứ Hoàng',
    difficultyLabelEn: 'Yonko',
    descVi:
      'Đêm lễ hội lửa Wano — đối đầu trực diện chùy Lôi Minh Bát Quái quấn Haki Bá Vương của Tứ Hoàng Kaido!',
    descEn:
      'Under Wano’s Fire Festival storm, clash Conqueror’s Haki head-on against Emperor Kaido’s roaring Thunder Bagua!',
    bossHpMultiplier: 1.5,
    bossStartFormTier: 2,
    rewardGold: 1250,
    rewardDiamonds: 40,
    accentHex: '#c084fc',
    enemySquadIds: ['kaido', 'bigmom_soul', 'katakuri_mochi'],
  },
  {
    chapterNumber: 8,
    chapterId: 'ch8_elbaf_yggdrasil',
    arcBadgeVi: 'ĐẢO 08 · CHƯƠNG CUỐI HUYỀN THOẠI',
    arcBadgeEn: 'ISLAND 08 · FINAL MYTHIC ARC',
    titleVi: 'Đại Thụ Elbaf · Hoàng Tử Bị Nguyền Loki',
    titleEn: 'Elbaf World Tree Yggdrasil',
    bossId: 'loki_elbaf',
    bossFormId: 'loki_nidhoggr_dragon',
    bossNameVi: 'Hoàng Tử Loki · Hắc Long Nidhogg',
    bossNameEn: 'Accursed Prince Loki · Black Dragon Nidhogg',
    stage: 'elbaf_yggdrasil',
    weather: 'storm',
    mapBannerUrl: '/assets/maps/map_elbaf_yggdrasil.jpg',
    difficulty: 'yonko',
    difficultyLabelVi: 'Thần Thoại',
    difficultyLabelEn: 'Mythic Yonko',
    descVi:
      'Đặt chân tới Vương Quốc Chiến Binh Elbaf — khuất phục Hoàng Tử Loki cùng Hắc Long Nidhogg dưới gốc cây thế giới Yggdrasil!',
    descEn:
      'Reach the fabled Warland of Elbaf and conquer Accursed Prince Loki’s Black Dragon Nidhogg beneath Yggdrasil!',
    bossHpMultiplier: 1.65,
    bossStartFormTier: 2,
    rewardGold: 1600,
    rewardDiamonds: 60,
    accentHex: '#a3e635',
    enemySquadIds: ['loki_elbaf', 'shanks_crimson', 'roger_king'],
  },
] as const;

export interface StorySagaProgressState {
  version: 1;
  unlockedUpToChapter: number;
  clearedChapters: number[];
  activeChapter: number;
  bestClearTimesSec: Record<number, number>;
  totalClears: number;
  updatedAtMs: number;
}

function createDefaultStorySagaProgress(): StorySagaProgressState {
  return {
    version: 1,
    unlockedUpToChapter: 1,
    clearedChapters: [],
    activeChapter: 1,
    bestClearTimesSec: {},
    totalClears: 0,
    updatedAtMs: Date.now(),
  };
}

function clampChapterNumber(n: unknown): number {
  const num = typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 1;
  return Math.max(1, Math.min(GRAND_LINE_SAGA_CHAPTERS.length, num));
}

export function loadStorySagaProgress(): StorySagaProgressState {
  if (typeof window === 'undefined') {
    return createDefaultStorySagaProgress();
  }
  try {
    const raw = window.localStorage.getItem(STORY_SAGA_STORAGE_KEY);
    if (!raw) return createDefaultStorySagaProgress();
    const parsed = JSON.parse(raw) as Partial<StorySagaProgressState> | null;
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultStorySagaProgress();
    }
    const clearedSet = new Set<number>();
    if (Array.isArray(parsed.clearedChapters)) {
      for (const ch of parsed.clearedChapters) {
        if (typeof ch === 'number' && ch >= 1 && ch <= GRAND_LINE_SAGA_CHAPTERS.length) {
          clearedSet.add(Math.floor(ch));
        }
      }
    }
    const maxCleared = clearedSet.size > 0 ? Math.max(...Array.from(clearedSet)) : 0;
    const unlockedUpToChapter = Math.max(
      clampChapterNumber(parsed.unlockedUpToChapter ?? 1),
      Math.min(GRAND_LINE_SAGA_CHAPTERS.length, maxCleared + 1)
    );
    const activeChapter = Math.min(
      unlockedUpToChapter,
      clampChapterNumber(parsed.activeChapter ?? unlockedUpToChapter)
    );
    const bestClearTimesSec: Record<number, number> = {};
    if (parsed.bestClearTimesSec && typeof parsed.bestClearTimesSec === 'object') {
      for (const [k, v] of Object.entries(parsed.bestClearTimesSec)) {
        const ch = Number(k);
        if (
          Number.isInteger(ch) &&
          ch >= 1 &&
          ch <= GRAND_LINE_SAGA_CHAPTERS.length &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v > 0
        ) {
          bestClearTimesSec[ch] = Math.round(v * 10) / 10;
        }
      }
    }
    return {
      version: 1,
      unlockedUpToChapter,
      clearedChapters: Array.from(clearedSet).sort((a, b) => a - b),
      activeChapter,
      bestClearTimesSec,
      totalClears:
        typeof parsed.totalClears === 'number' && Number.isFinite(parsed.totalClears)
          ? Math.max(clearedSet.size, Math.floor(parsed.totalClears))
          : clearedSet.size,
      updatedAtMs:
        typeof parsed.updatedAtMs === 'number' && Number.isFinite(parsed.updatedAtMs)
          ? parsed.updatedAtMs
          : Date.now(),
    };
  } catch {
    return createDefaultStorySagaProgress();
  }
}

export function saveStorySagaProgress(
  next: StorySagaProgressState
): StorySagaProgressState {
  const normalized: StorySagaProgressState = {
    ...next,
    version: 1,
    unlockedUpToChapter: clampChapterNumber(next.unlockedUpToChapter),
    activeChapter: clampChapterNumber(next.activeChapter),
    clearedChapters: Array.from(new Set(next.clearedChapters))
      .filter((c) => c >= 1 && c <= GRAND_LINE_SAGA_CHAPTERS.length)
      .sort((a, b) => a - b),
    updatedAtMs: Date.now(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORY_SAGA_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(
        new CustomEvent<StorySagaProgressState>(STORY_SAGA_UPDATED_EVENT, {
          detail: normalized,
        })
      );
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }
  return normalized;
}

export function markStorySagaChapterCleared(
  chapterNumber: number,
  clearTimeSec?: number
): StorySagaProgressState {
  const prev = loadStorySagaProgress();
  const ch = clampChapterNumber(chapterNumber);
  const clearedSet = new Set<number>(prev.clearedChapters);
  clearedSet.add(ch);
  const nextChapter = Math.min(GRAND_LINE_SAGA_CHAPTERS.length, ch + 1);
  const unlockedUpToChapter = Math.max(prev.unlockedUpToChapter, nextChapter);
  const bestClearTimesSec = { ...prev.bestClearTimesSec };
  if (typeof clearTimeSec === 'number' && Number.isFinite(clearTimeSec) && clearTimeSec > 0) {
    const prevBest = bestClearTimesSec[ch];
    if (prevBest === undefined || clearTimeSec < prevBest) {
      bestClearTimesSec[ch] = Math.round(clearTimeSec * 10) / 10;
    }
  }
  return saveStorySagaProgress({
    version: 1,
    unlockedUpToChapter,
    clearedChapters: Array.from(clearedSet).sort((a, b) => a - b),
    activeChapter: nextChapter,
    bestClearTimesSec,
    totalClears: prev.totalClears + 1,
    updatedAtMs: Date.now(),
  });
}

export function setActiveStorySagaChapter(chapterNumber: number): StorySagaProgressState {
  const prev = loadStorySagaProgress();
  const ch = Math.min(prev.unlockedUpToChapter, clampChapterNumber(chapterNumber));
  return saveStorySagaProgress({
    ...prev,
    activeChapter: ch,
  });
}

export function getStoryChapterStatus(
  progress: StorySagaProgressState,
  chapterNumber: number
): StoryChapterStatus {
  if (progress.clearedChapters.includes(chapterNumber)) {
    return 'CLEARED';
  }
  if (chapterNumber <= progress.unlockedUpToChapter) {
    return 'CURRENT';
  }
  return 'LOCKED';
}

/* ============================================================================
 * 3. MYSTERY_ALL_RANDOM_3V3 — All-Random 3v3 Squads + Ship + Arena Generator
 * ========================================================================== */

const ROULETTE_STAGE_POOL: readonly StageId[] = [
  'onigashima',
  'marineford',
  'elbaf_yggdrasil',
  'egghead_island',
  'enies_lobby',
  'skypiea_shandora',
  'impel_down',
  'whole_cake_mirror',
  'dressrosa',
  'grandline',
  'shibuya_neo',
];

const ROULETTE_WEATHER_POOL: readonly WeatherId[] = [
  'storm',
  'sunset',
  'moonlight',
  'storm',
];

export interface MysteryRoulette3v3Roll {
  p1SquadIds: [FighterId, FighterId, FighterId];
  p2SquadIds: [FighterId, FighterId, FighterId];
  p1ShipId: ShipId;
  p2ShipId: ShipId;
  shipLevel: number;
  stage: StageId;
  weather: WeatherId;
}

export function rollMysteryAllRandom3v3(): MysteryRoulette3v3Roll {
  const pool = [...ALL_FIGHTER_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const p1SquadIds: [FighterId, FighterId, FighterId] = [
    pool[0] ?? 'luffy_post_ts',
    pool[1] ?? 'zoro',
    pool[2] ?? 'sanji',
  ];
  const p2SquadIds: [FighterId, FighterId, FighterId] = [
    pool[3] ?? 'kaido',
    pool[4] ?? 'shanks_crimson',
    pool[5] ?? 'blackbeard_dark',
  ];

  const shipPool = ALL_SHIP_IDS.length > 0 ? ALL_SHIP_IDS : (['ship_going_merry'] as const);
  const p1ShipId = shipPool[Math.floor(Math.random() * shipPool.length)] ?? 'ship_going_merry';
  const p2ShipId = shipPool[Math.floor(Math.random() * shipPool.length)] ?? 'ship_thousand_sunny';
  const stage =
    ROULETTE_STAGE_POOL[Math.floor(Math.random() * ROULETTE_STAGE_POOL.length)] ?? 'onigashima';
  const weather =
    ROULETTE_WEATHER_POOL[Math.floor(Math.random() * ROULETTE_WEATHER_POOL.length)] ?? 'storm';

  return {
    p1SquadIds,
    p2SquadIds,
    p1ShipId,
    p2ShipId,
    shipLevel: 8,
    stage,
    weather,
  };
}
