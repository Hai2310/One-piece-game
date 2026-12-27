/**
 * 100% Copyright-Free Original-IP Character Codenames, Element Themes & CharacterProfile Registry
 * (`Grand Battlegrounds · Astral Sea Vanguard`)
 *
 * Ensures ZERO legacy IP filenames or identifiers appear in `model_manifest_orig.json`,
 * `/models/heroes_orig/<codename>.glb`, `/models/outfits_orig/<codename>.glb`, `/assets/portraits_orig/<codename>.jpg`,
 * network requests, or UI showcase labels on the Original-IP Edition (`localhost:3008`).
 */

import type { FighterId } from './economyCatalog.ts';

export type HeroElement =
  | 'flame'
  | 'frost'
  | 'thunder'
  | 'void'
  | 'wind'
  | 'solar'
  | 'astral'
  | 'magma'
  | 'tide'
  | 'jade';

export type HeroRarity = 'SR' | 'SSR' | 'UR' | 'MYTHIC';

export interface CharacterFormProfile {
  codename: string;
  formKey: string;
  tier: number;
  subMode?: 'boundman' | 'snakeman';
  labelVi: string;
  labelEn: string;
  modelPath: string;
  portraitPath: string;
}

export interface CharacterOutfitProfile {
  codename: string;
  skinId: string;
  labelVi: string;
  labelEn: string;
  modelPath: string;
  portraitPath: string;
}

export interface CharacterProfile {
  codename: string;
  fighterId: FighterId;
  displayNameVi: string;
  displayNameEn: string;
  epithetVi: string;
  epithetEn: string;
  roleVi: string;
  roleEn: string;
  rarity: HeroRarity;
  element: HeroElement;
  elementLabelVi: string;
  elementLabelEn: string;
  elementColor: string;
  secondaryColor: string;
  modelPath: string;
  splashPortraitPath: string;
}

export const HERO_ELEMENT_META: Readonly<
  Record<
    HeroElement,
    {
      labelVi: string;
      labelEn: string;
      color: string;
      secondary: string;
    }
  >
> = {
  flame: { labelVi: 'Hỏa Viêm', labelEn: 'Solar Flame', color: '#f97316', secondary: '#ef4444' },
  frost: { labelVi: 'Băng Hàn', labelEn: 'Glacial Frost', color: '#38bdf8', secondary: '#bae6fd' },
  thunder: { labelVi: 'Lôi Đình', labelEn: 'Sky Thunder', color: '#facc15', secondary: '#38bdf8' },
  void: { labelVi: 'Hư Không', labelEn: 'Abyssal Void', color: '#a855f7', secondary: '#ec4899' },
  wind: { labelVi: 'Hải Phong', labelEn: 'Tempest Gale', color: '#ef4444', secondary: '#38bdf8' },
  solar: { labelVi: 'Thánh Quang', labelEn: 'Radiant Zenith', color: '#fbbf24', secondary: '#fef08a' },
  astral: { labelVi: 'Tinh Hà', labelEn: 'Astral Gravity', color: '#c084fc', secondary: '#818cf8' },
  magma: { labelVi: 'Dung Nham', labelEn: 'Volcanic Magma', color: '#ea580c', secondary: '#dc2626' },
  tide: { labelVi: 'Hải Long', labelEn: 'Tidal Drake', color: '#2dd4bf', secondary: '#0284c7' },
  jade: { labelVi: 'Kiếm Khí', labelEn: 'Emerald Blade', color: '#10b981', secondary: '#34d399' },
};

/**
 * Bijective mapping of all 71 legacy hero/form stems -> 100% pure Original-IP codenames.
 */
export const HERO_STEM_TO_ORIG_CODENAME: Readonly<Record<string, string>> = {
  ace_flame: 'ignis_pyro_brawler',
  akainu_magma: 'vulcan_magma_warden',
  aokiji_frost: 'glacius_frost_arbiter',
  bigmom_soul: 'astralia_eclipse_empress',
  bigmom_awakened: 'astralia_eclipse_awakened',
  blackbeard_yonko: 'malphas_void_sovereign',
  boa_empress: 'seraphina_ruby_empress',
  brook_pre_ts: 'noctis_phantom_duelist',
  brook_soul: 'noctis_frost_reaper',
  chopper_base: 'poko_spirit_fawn',
  chopper_pre_ts: 'poko_celestial_healer',
  chopper_monster: 'poko_primal_fenrir',
  doflamingo_string: 'vesper_crimson_puppeteer',
  enel_god: 'raijin_thunder_deity',
  enel_amaru: 'raijin_storm_avatar',
  franky_pre_ts: 'magnus_aether_engineer',
  franky_cyborg: 'magnus_neon_cyborg',
  franky_general_shogun: 'magnus_centurion_mecha',
  fujitora_gravity: 'seijuro_gravity_kensai',
  garp_fist: 'titanus_galaxy_paragon',
  jinbe_tide: 'taidon_tide_monk',
  kaido_base: 'drakonis_azure_drake',
  kaido_hybrid: 'drakonis_drake_hybrid',
  kaido_dragon: 'drakonis_sky_dragon',
  kaido_flamedragon: 'drakonis_solar_dragon',
  katakuri_mochi: 'morvain_crimson_lancer',
  kizaru_light: 'solarius_photon_arbiter',
  law_surgeon: 'kurogane_spatial_savant',
  loki_base: 'valen_frost_prince',
  loki_ragnir: 'valen_thunder_hammer',
  loki_hybrid: 'valen_wyvern_hybrid',
  loki_dragon: 'valen_abyssal_wyvern',
  lucci_base: 'caelum_white_aegis',
  lucci_hybrid: 'caelum_panther_hybrid',
  lucci_awakened: 'caelum_void_panther',
  luffy_pre_ts: 'kaelen_rookie_vanguard',
  luffy_post_ts: 'kaelen_gale_vanguard',
  luffy_gear2_pre_ts: 'kaelen_rookie_pulse',
  luffy_gear3_pre_ts: 'kaelen_rookie_titan',
  luffy_gear2: 'kaelen_crimson_pulse',
  luffy_gear3: 'kaelen_colossal_fist',
  luffy_gear4_boundman: 'kaelen_storm_juggernaut',
  luffy_gear4_snakeman: 'kaelen_viper_overdrive',
  'luffy-gear5-fast': 'kaelen_solar_zenith',
  magellan_venom: 'malakor_venom_warden',
  magellan_demon: 'malakor_plague_archdemon',
  marco_phoenix: 'aurelius_phoenix_paladin',
  nami_pre_ts: 'lyra_sky_navigator',
  nami_storm: 'lyra_storm_valkyrie',
  rayleigh_dark: 'silvanus_silver_grandmaster',
  rayleigh_haki: 'silvanus_sovereign_sage',
  robin_pre_ts: 'selene_night_lotus',
  robin_fishman: 'selene_astral_archivist',
  roger_king: 'aurelion_supreme_sovereign',
  sanji_pre_ts: 'veyron_azure_cavalier',
  sanji_pre_ts_classic: 'veyron_blaze_cavalier',
  sanji_fishman: 'veyron_sky_chevalier',
  sengoku_base: 'auron_zenith_paladin',
  sengoku_buddha: 'auron_golden_seraph',
  shanks_crimson: 'valerius_scarlet_sovereign',
  smoker_white: 'vane_mist_enforcer',
  smoker_logia: 'vane_spectral_avatar',
  usopp_sogeking: 'zephyr_hawk_marksman',
  usopp_fishman: 'zephyr_sylvan_deadeye',
  whitebeard_quake: 'atlas_quake_patriarch',
  zoro_pre_ts: 'raizen_young_ronin',
  zoro_pre_ts_classic: 'raizen_iai_ronin',
  zoro_asura: 'raizen_phantom_ronin',
  zoro_fishman: 'raizen_jade_samurai',
  zoro_asura_fishman: 'raizen_nine_blade_phantom',
  zoro_koh_fishman: 'raizen_abyssal_sovereign',
};

/**
 * Bijective mapping of all 56 legacy outfit stems -> 100% pure Original-IP codenames.
 */
export const OUTFIT_STEM_TO_ORIG_CODENAME: Readonly<Record<string, string>> = {
  ace_alabasta_cloak: 'ignis_desert_nomad',
  ace_wano_ronin: 'ignis_cloudblade_ronin',
  blackbeard_hachinosu_king: 'malphas_dreadhaven_king',
  blackbeard_marineford_coat: 'malphas_starfall_eclipse',
  blackbeard_pre_ts: 'malphas_dual_core_raider',
  boa_amazon_purple: 'seraphina_serpent_sovereign',
  boa_stampede_gown: 'seraphina_astral_gala',
  boa_summer_empress: 'seraphina_solar_resort',
  chopper_egghead_astro: 'poko_aether_astro',
  chopper_samurai_armor: 'poko_little_shogun',
  chopper_wano_monster: 'poko_armored_fenrir',
  enel_moon_emperor: 'raijin_lunar_emperor',
  enel_skypiea_gold: 'raijin_celestia_gold',
  fujitora_dressrosa_yukata: 'seijuro_solaria_ronin',
  fujitora_nebula_admiral: 'seijuro_cosmic_nebula',
  katakuri_crimson_biker: 'morvain_crimson_rider',
  katakuri_tea_party: 'morvain_crystal_lancer',
  law_onigashima_cloak: 'kurogane_dragonspire_cloak',
  law_punk_hazard_coat: 'kurogane_frostfire_trench',
  loki_elbaf_prince: 'valen_jotun_royal',
  loki_golden_jotun: 'valen_golden_sun_jotun',
  luffy_egghead_astro_v4: 'kaelen_aether_astro',
  luffy_elbaf_viking_v4: 'kaelen_jotun_viking',
  luffy_lucy_dressrosa_v3: 'kaelen_solaria_gladiator',
  luffy_onigashima_cape: 'kaelen_sovereign_mantle',
  luffy_punk_hazard_v3: 'kaelen_frostfire_parka',
  luffy_sabaody_return_v2: 'kaelen_prism_explorer',
  luffy_strong_world_suit_v3: 'kaelen_astral_gala_suit',
  luffy_wano_yukata_v3: 'kaelen_cloudblade_yukata',
  luffy_white_fur_jacket_v4: 'kaelen_white_storm_coat',
  luffy_whole_cake_suit_v3: 'kaelen_crimson_syndicate',
  magellan_crimson_warden: 'malakor_blood_warden',
  magellan_iron_warden: 'malakor_iron_bastion',
  nami_bikini_summer: 'lyra_coral_resort',
  nami_elbaf_valkyrie: 'lyra_jotun_valkyrie',
  nami_onigashima_kunoichi: 'lyra_storm_kunoichi',
  nami_whole_cake_pink: 'lyra_crystal_rose',
  robin_demonio_armor: 'selene_abyssal_lotus',
  robin_elbaf_scholar: 'selene_jotun_scholar',
  robin_holiday_violet: 'selene_starlight_winter',
  robin_summer_resort: 'selene_solaria_resort',
  robin_wano_geisha: 'selene_blossom_shrine',
  sanji_elbaf_viking: 'veyron_nordic_knight',
  sanji_mr_prince: 'veyron_mirage_tactician',
  sanji_onigashima_suit: 'veyron_crimson_wine_suit',
  sanji_stealth_black: 'veyron_phantom_exo',
  sanji_wano_sangoro: 'veyron_cloudblade_yukata',
  sanji_whole_cake_suit: 'veyron_royal_prince_gala',
  sengoku_golden_nirvana: 'auron_seraphim_plate',
  sengoku_prime_admiral: 'auron_prime_starfall',
  shanks_elbaf_cape: 'valerius_jotun_cape',
  usopp_egghead_ssg: 'zephyr_aether_sniper',
  zoro_egghead_ssg: 'raizen_aether_cyber',
  zoro_elbaf_viking: 'raizen_jotun_runeblade',
  zoro_onigashima_coat: 'raizen_dragonspire_coat',
  zoro_skypiea_goggles: 'raizen_celestia_skyblade',
};

export const ORIG_CODENAME_TO_HERO_STEM: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(HERO_STEM_TO_ORIG_CODENAME).map(([k, v]) => [v, k]))
);

export const ORIG_CODENAME_TO_OUTFIT_STEM: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(Object.entries(OUTFIT_STEM_TO_ORIG_CODENAME).map(([k, v]) => [v, k]))
);

export const VERIFIED_ORIG_OUTFIT_GLB_PATHS: ReadonlySet<string> = new Set(
  Object.values(OUTFIT_STEM_TO_ORIG_CODENAME).map((code) => `/models/outfits_orig/${code}.glb`)
);

/**
 * Per-fighter Elemental Theme & Rarity metadata for 3D Fresnel Rim Light, Selective Bloom,
 * Elemental GPU Particle Aura, and HeroShowcase filter tabs.
 */
export const FIGHTER_ELEMENT_PROFILE: Readonly<
  Record<
    FighterId,
    {
      codename: string;
      element: HeroElement;
      rarity: HeroRarity;
      roleVi: string;
      roleEn: string;
    }
  >
> = {
  luffy: { codename: 'kaelen_rookie_vanguard', element: 'wind', rarity: 'SSR', roleVi: 'Đấu Sĩ Xung Kích', roleEn: 'Tempest Brawler' },
  luffy_post_ts: { codename: 'kaelen_gale_vanguard', element: 'wind', rarity: 'MYTHIC', roleVi: 'Chiến Thần Hải Phong', roleEn: 'Zenith Vanguard' },
  zoro: { codename: 'raizen_jade_samurai', element: 'jade', rarity: 'UR', roleVi: 'Kiếm Thánh Tam Đao', roleEn: 'Tri-Blade Kensai' },
  zoro_pre_ts: { codename: 'raizen_young_ronin', element: 'jade', rarity: 'SSR', roleVi: 'Lãng Khách Tam Đao', roleEn: 'Gale Ronin' },
  sanji: { codename: 'veyron_sky_chevalier', element: 'flame', rarity: 'UR', roleVi: 'Kỵ Sĩ Thiên Hỏa', roleEn: 'Sky-Flame Chevalier' },
  sanji_pre_ts: { codename: 'veyron_blaze_cavalier', element: 'flame', rarity: 'SSR', roleVi: 'Kỵ Sĩ Lam Cước', roleEn: 'Blaze Cavalier' },
  nami_pre_ts: { codename: 'lyra_sky_navigator', element: 'thunder', rarity: 'SR', roleVi: 'Pháp Sư Khí Tượng', roleEn: 'Tempest Mage' },
  nami_storm: { codename: 'lyra_storm_valkyrie', element: 'thunder', rarity: 'SSR', roleVi: 'Nữ Vũ Thần Sấm Sét', roleEn: 'Storm Valkyrie' },
  usopp_sogeking: { codename: 'zephyr_hawk_marksman', element: 'jade', rarity: 'SR', roleVi: 'Xạ Thủ Ưng Tinh', roleEn: 'Hawk Marksman' },
  usopp_snipe: { codename: 'zephyr_sylvan_deadeye', element: 'jade', rarity: 'SSR', roleVi: 'Thần Tiễn Linh Mộc', roleEn: 'Sylvan Deadeye' },
  chopper_pre_ts: { codename: 'poko_celestial_healer', element: 'tide', rarity: 'SR', roleVi: 'Linh Thú Hộ Mệnh', roleEn: 'Spirit Alchemist' },
  chopper_monster: { codename: 'poko_spirit_fawn', element: 'tide', rarity: 'SSR', roleVi: 'Thánh Thú Biến Hình', roleEn: 'Fenrir Shifter' },
  robin_pre_ts: { codename: 'selene_night_lotus', element: 'astral', rarity: 'SSR', roleVi: 'Pháp Sư Cổ Ngữ', roleEn: 'Rune Scholar' },
  robin_bloom: { codename: 'selene_astral_archivist', element: 'astral', rarity: 'UR', roleVi: 'Nữ Tư Tế Tinh Hoa', roleEn: 'Astral Archivist' },
  franky_pre_ts: { codename: 'magnus_aether_engineer', element: 'thunder', rarity: 'SR', roleVi: 'Chiến Binh Cơ Khí', roleEn: 'Aether Brawler' },
  franky_cyborg: { codename: 'magnus_neon_cyborg', element: 'thunder', rarity: 'UR', roleVi: 'Thiết Giáp Chiến Thần', roleEn: 'Centurion Mecha' },
  brook_pre_ts: { codename: 'noctis_phantom_duelist', element: 'frost', rarity: 'SSR', roleVi: 'Kiếm Sĩ Bóng Đêm', roleEn: 'Phantom Duelist' },
  brook_soul: { codename: 'noctis_frost_reaper', element: 'frost', rarity: 'UR', roleVi: 'Tử Thần Băng Kiếm', roleEn: 'Frost Reaper' },
  jinbe_tide: { codename: 'taidon_tide_monk', element: 'tide', rarity: 'UR', roleVi: 'Võ Sư Hải Long', roleEn: 'Sea-Dragon Monk' },
  boa_empress: { codename: 'seraphina_ruby_empress', element: 'void', rarity: 'UR', roleVi: 'Nữ Đế Hồng Ngọc', roleEn: 'Ruby Empress' },
  smoker_white: { codename: 'vane_mist_enforcer', element: 'frost', rarity: 'SSR', roleVi: 'Chấp Pháp Bạch Sương', roleEn: 'Mist Enforcer' },
  law_surgeon: { codename: 'kurogane_spatial_savant', element: 'astral', rarity: 'UR', roleVi: 'Kiếm Sư Không Gian', roleEn: 'Spatial Savant' },
  ace_flame: { codename: 'ignis_pyro_brawler', element: 'flame', rarity: 'UR', roleVi: 'Quyền Vương Liệt Hỏa', roleEn: 'Pyro Brawler' },
  enel_god: { codename: 'raijin_thunder_deity', element: 'thunder', rarity: 'UR', roleVi: 'Thiên Thần Lôi Đình', roleEn: 'Thunder Deity' },
  magellan_venom: { codename: 'malakor_venom_warden', element: 'void', rarity: 'SSR', roleVi: 'Cai Ngục Độc Long', roleEn: 'Venom Warden' },
  marco_phoenix: { codename: 'aurelius_phoenix_paladin', element: 'tide', rarity: 'UR', roleVi: 'Thánh Kỵ Phượng Hoàng', roleEn: 'Phoenix Paladin' },
  doflamingo_string: { codename: 'vesper_crimson_puppeteer', element: 'void', rarity: 'UR', roleVi: 'Bá Tước Huyết Tuyến', roleEn: 'Crimson Puppeteer' },
  kizaru_light: { codename: 'solarius_photon_arbiter', element: 'solar', rarity: 'UR', roleVi: 'Phán Quan Quang Tốc', roleEn: 'Photon Arbiter' },
  akainu_magma: { codename: 'vulcan_magma_warden', element: 'magma', rarity: 'UR', roleVi: 'Nguyên Soái Dung Nham', roleEn: 'Magma Warden' },
  aokiji_frost: { codename: 'glacius_frost_arbiter', element: 'frost', rarity: 'UR', roleVi: 'Phán Quan Tuyệt Băng', roleEn: 'Frost Arbiter' },
  katakuri_mochi: { codename: 'morvain_crimson_lancer', element: 'void', rarity: 'UR', roleVi: 'Chiến Thần Không Thương', roleEn: 'Dimensional Lancer' },
  fujitora_gravity: { codename: 'seijuro_gravity_kensai', element: 'astral', rarity: 'UR', roleVi: 'Kiếm Thánh Trọng Lực', roleEn: 'Gravity Kensai' },
  kaido: { codename: 'drakonis_azure_drake', element: 'tide', rarity: 'MYTHIC', roleVi: 'Đế Vương Thanh Long', roleEn: 'Azure Drake Sovereign' },
  bigmom_soul: { codename: 'astralia_eclipse_empress', element: 'astral', rarity: 'MYTHIC', roleVi: 'Nữ Hoàng Nhật Thực', roleEn: 'Eclipse Empress' },
  lucci_cp0: { codename: 'caelum_white_aegis', element: 'solar', rarity: 'UR', roleVi: 'Sát Thủ Bạch Khiên', roleEn: 'White-Aegis Assassin' },
  loki_elbaf: { codename: 'valen_frost_prince', element: 'frost', rarity: 'MYTHIC', roleVi: 'Hoàng Tử Cự Thần Băng Lôi', roleEn: 'Jotun Frost Prince' },
  sengoku_buddha: { codename: 'auron_zenith_paladin', element: 'solar', rarity: 'UR', roleVi: 'Đại Thánh Kỵ Sĩ', roleEn: 'Zenith Paladin' },
  shanks_crimson: { codename: 'valerius_scarlet_sovereign', element: 'flame', rarity: 'MYTHIC', roleVi: 'Đế Vương Xích Kiếm', roleEn: 'Scarlet Sovereign' },
  garp_fist: { codename: 'titanus_galaxy_paragon', element: 'astral', rarity: 'MYTHIC', roleVi: 'Anh Hùng Ngân Hà Quyền', roleEn: 'Galaxy-Fist Paragon' },
  whitebeard_quake: { codename: 'atlas_quake_patriarch', element: 'tide', rarity: 'MYTHIC', roleVi: 'Đại Đế Chấn Thiên', roleEn: 'Quake Patriarch' },
  blackbeard_dark: { codename: 'malphas_void_sovereign', element: 'void', rarity: 'MYTHIC', roleVi: 'Bạo Chúa Hắc Thực', roleEn: 'Void-Eclipse Tyrant' },
  rayleigh_dark: { codename: 'silvanus_silver_grandmaster', element: 'solar', rarity: 'UR', roleVi: 'Kiếm Tổ Ngân Hà', roleEn: 'Silver Blade Sage' },
  roger_king: { codename: 'aurelion_supreme_sovereign', element: 'solar', rarity: 'MYTHIC', roleVi: 'Tối Thượng Hải Vương', roleEn: 'Supreme Sea Sovereign' },
};

export const MANIFEST_FORM_KEY_TO_ORIG_CODENAME: Readonly<Record<string, string>> = {
  "luffy_base": "kaelen_base",
  "luffy_pre_ts_base": "kaelen_rookie_base",
  "luffy_pre_ts_gear2": "kaelen_rookie_tier2_pulse",
  "luffy_pre_ts_gear3": "kaelen_rookie_tier3_titan",
  "luffy_post_ts_base": "kaelen_gale_base",
  "luffy_gear2": "kaelen_tier2_pulse",
  "luffy_post_ts_redhawk": "kaelen_crimson_falcon",
  "luffy_gear3": "kaelen_tier3_titan",
  "luffy_gear4_boundman": "kaelen_tier4_juggernaut",
  "luffy_gear4_snakeman": "kaelen_tier4_viper",
  "luffy_gear5": "kaelen_solar_zenith",
  "zoro_base": "raizen_base",
  "zoro_asura": "raizen_nine_blade",
  "zoro_koh": "raizen_abyssal",
  "zoro_pre_ts_base": "raizen_ronin_base",
  "zoro_pre_ts_bandana": "raizen_ronin_iai",
  "zoro_pre_ts_asura": "raizen_ronin_phantom",
  "sanji_base": "veyron_base",
  "sanji_diable": "veyron_crimson_heel",
  "sanji_ifrit": "veyron_plasma_heel",
  "sanji_pre_ts_base": "veyron_young_base",
  "sanji_pre_ts_diable": "veyron_young_blaze",
  "chopper_kungfu_heavy": "poko_martial_form",
  "chopper_horn_guard": "poko_antler_guard",
  "chopper_monster_point": "poko_fenrir_behemoth",
  "chopper_pre_ts_base": "poko_healer_base",
  "chopper_pre_ts_arm": "poko_healer_arm",
  "chopper_pre_ts_monster": "poko_healer_fenrir",
  "chopper_pre_ts_awakened": "poko_healer_awakened",
  "nami_storm_base": "lyra_valkyrie_base",
  "nami_storm_awakened": "lyra_valkyrie_awakened",
  "nami_pre_ts_base": "lyra_navigator_base",
  "nami_pre_ts_thunderbolt": "lyra_navigator_thunderbolt",
  "nami_pre_ts_awakened": "lyra_navigator_awakened",
  "usopp_snipe_base": "zephyr_sylvan_base",
  "usopp_snipe_awakened": "zephyr_sylvan_awakened",
  "usopp_sogeking_base": "zephyr_hawk_base",
  "usopp_sogeking_awakened": "zephyr_hawk_awakened",
  "usopp_pre_ts_base": "zephyr_rookie_base",
  "usopp_sogeking_mask": "zephyr_hawk_visor",
  "robin_bloom_base": "selene_archivist_base",
  "robin_bloom_awakened": "selene_archivist_awakened",
  "robin_pre_ts_base": "selene_scholar_base",
  "robin_pre_ts_cien_fleur": "selene_scholar_lotus",
  "robin_pre_ts_awakened": "selene_scholar_awakened",
  "franky_cyborg_base": "magnus_cyborg_base",
  "franky_cyborg_awakened": "magnus_cyborg_awakened",
  "franky_general_shogun": "magnus_centurion_mecha",
  "franky_pre_ts_base": "magnus_engineer_base",
  "franky_pre_ts_centaur": "magnus_engineer_vanguard",
  "franky_pre_ts_awakened": "magnus_engineer_awakened",
  "brook_soul_base": "noctis_reaper_base",
  "brook_soul_awakened": "noctis_reaper_awakened",
  "brook_pre_ts_base": "noctis_duelist_base",
  "brook_pre_ts_hanauta": "noctis_duelist_nocturne",
  "brook_pre_ts_awakened": "noctis_duelist_awakened",
  "jinbe_tide_base": "taidon_tide_base",
  "jinbe_tide_awakened": "taidon_tide_awakened",
  "boa_empress_base": "seraphina_ruby_base",
  "boa_empress_awakened": "seraphina_ruby_awakened",
  "law_surgeon_base": "kurogane_spatial_base",
  "law_surgeon_awakened": "kurogane_spatial_awakened",
  "ace_flame_base": "ignis_pyro_base",
  "ace_flame_hidaruma": "ignis_pyro_flare",
  "ace_flame_entei": "ignis_pyro_supernova",
  "enel_god_base": "raijin_thunder_base",
  "enel_god_raigo": "raijin_thunder_judgment",
  "enel_god_amaru": "raijin_storm_avatar",
  "magellan_venom_base": "malakor_venom_base",
  "magellan_venom_demon": "malakor_plague_archdemon",
  "smoker_white_base": "vane_mist_base",
  "smoker_white_logia": "vane_mist_avatar",
  "smoker_white_awakened": "vane_mist_awakened",
  "rayleigh_dark_base": "silvanus_silver_base",
  "rayleigh_dark_conqueror": "silvanus_silver_sovereign",
  "rayleigh_dark_awakened": "silvanus_silver_awakened",
  "marco_phoenix_base": "aurelius_phoenix_base",
  "marco_phoenix_hybrid": "aurelius_phoenix_hybrid",
  "marco_phoenix_immortal": "aurelius_phoenix_immortal",
  "doflamingo_string_base": "vesper_crimson_base",
  "doflamingo_string_birdcage": "vesper_crimson_cage",
  "doflamingo_string_awakened": "vesper_crimson_awakened",
  "katakuri_mochi_base": "morvain_lancer_base",
  "katakuri_mochi_donuts": "morvain_lancer_rings",
  "katakuri_mochi_zangiri": "morvain_lancer_vortex",
  "fujitora_gravity_base": "seijuro_gravity_base",
  "fujitora_gravity_meteor": "seijuro_gravity_meteor",
  "fujitora_gravity_cosmic": "seijuro_gravity_cosmic",
  "kizaru_light_base": "solarius_photon_base",
  "kizaru_light_awakened": "solarius_photon_awakened",
  "akainu_magma_base": "vulcan_magma_base",
  "akainu_magma_awakened": "vulcan_magma_awakened",
  "aokiji_frost_base": "glacius_frost_base",
  "aokiji_frost_awakened": "glacius_frost_awakened",
  "sengoku_buddha_base": "auron_zenith_base",
  "sengoku_buddha_daibutsu": "auron_golden_seraph",
  "kaido_base": "drakonis_base",
  "kaido_hybrid": "drakonis_drake_hybrid",
  "kaido_dragon": "drakonis_sky_dragon",
  "kaido_flamedragon": "drakonis_solar_dragon",
  "bigmom_soul_base": "astralia_eclipse_base",
  "bigmom_soul_awakened": "astralia_eclipse_awakened",
  "loki_elbaf_base": "valen_jotun_base",
  "loki_ragnir_unchained": "valen_thunder_unchained",
  "loki_nidhoggr_hybrid": "valen_wyvern_awakened",
  "loki_nidhoggr_dragon": "valen_abyssal_dragon",
  "loki_base": "valen_base",
  "loki_ragnir": "valen_thunder_hammer",
  "loki_hybrid": "valen_wyvern_hybrid",
  "loki_dragon": "valen_abyssal_wyvern",
  "shanks_crimson_base": "valerius_scarlet_base",
  "shanks_crimson_awakened": "valerius_scarlet_awakened",
  "garp_fist_base": "titanus_galaxy_base",
  "garp_fist_awakened": "titanus_galaxy_awakened",
  "whitebeard_quake_base": "atlas_quake_base",
  "whitebeard_quake_gura": "atlas_quake_cataclysm",
  "whitebeard_quake_prime": "atlas_quake_prime",
  "blackbeard_dark_base": "malphas_void_base",
  "blackbeard_dual_emperor": "malphas_eclipse_sovereign",
  "roger_king_base": "aurelion_sovereign_base",
  "roger_king_awakened": "aurelion_sovereign_awakened",
  "lucci_base": "caelum_base",
  "lucci_hybrid": "caelum_hybrid",
  "lucci_awakened": "caelum_awakened",
};

export const ORIG_MANIFEST_FORM_KEY_TO_LEGACY: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(
    Object.entries(MANIFEST_FORM_KEY_TO_ORIG_CODENAME).map(([k, v]) => [v, k])
  )
);
