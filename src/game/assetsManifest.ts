/**
 * Exact paths to all bundled textures, JSON specs, and high-resolution anime character portraits
 * served from /public/assets/ so both Vite dev and production builds load with zero 404s.
 */
export const ASSETS = {
  specs: {
    characters: '/assets/aistudio/characters_f5c27c9a.json',
    combos: '/assets/aistudio/combos_and_inputs_98e7473a.json',
    vfxAudio: '/assets/aistudio/vfx_and_audio_9dd75a19.json',
  },
  textures: {
    toonGradient3: '/assets/aistudio/toon_gradient_3_c2eae40c.png',
    toonGradient5: '/assets/aistudio/toon_gradient_5_cb0180cb.png',
    arenaStone: '/assets/aistudio/arena_stone_diffuse_098a01ab.png',
    oceanWater: '/assets/aistudio/ocean_water_diffuse_df87db6c.png',
    woodCrate: '/assets/aistudio/wood_crate_diffuse_a3be5241.png',
    skyGrandLine: '/assets/aistudio/sky_grandline_69aa8c53.png',
  },
  vfx: {
    slashArc: '/assets/aistudio/vfx_slash_arc_d4905d30.png',
    hakiLightning: '/assets/aistudio/vfx_haki_lightning_f616f177.png',
    fireBurst: '/assets/aistudio/vfx_fire_burst_49ed0e62.png',
    nikaCloud: '/assets/aistudio/vfx_nika_cloud_8df7636e.png',
    impactStar: '/assets/aistudio/vfx_impact_star_c1af4f5a.png',
    shockwaveRing: '/assets/aistudio/vfx_shockwave_ring_4677a6f4.png',
  },
  ui: {
    logo: '/assets/aistudio/logo_grand_line_duel_8030fa93.png',
    parchment: '/assets/aistudio/hud_bg_parchment_f6d5c825.png',
    wantedLuffy: '/assets/aistudio/wanted_luffy_958d788f.png',
    wantedZoro: '/assets/aistudio/wanted_zoro_55f87273.png',
    wantedSanji: '/assets/aistudio/wanted_sanji_0bd0763c.png',
    wantedKaido: '/assets/aistudio/wanted_kaido_20b71684.png',
    iconGear2: '/assets/aistudio/icon_gear2_91bb73cd.png',
    iconGear3: '/assets/aistudio/icon_gear3_d91c130c.png',
    iconGear4: '/assets/aistudio/icon_gear4_e2b85875.png',
    iconGear5: '/assets/aistudio/icon_gear5_fed02e37.png',
    iconFire: '/assets/aistudio/icon_fire_e9a2229c.png',
    iconSlash: '/assets/aistudio/icon_slash_a6e92020.png',
    iconHaki: '/assets/aistudio/icon_haki_1fd3a485.png',
    iconUlt: '/assets/aistudio/icon_ult_7195d3aa.png',
  },
  portraits: {
    luffy: '/assets/portraits/luffy_anime_portrait_1796452148649.jpg',
    luffyGear5: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
    zoro: '/assets/portraits/zoro_anime_portrait_1796452151725.jpg',
    sanji: '/assets/portraits/sanji_anime_portrait_1796452152394.jpg',
    kaido: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    shanks_crimson: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    roger_king: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
    garp_fist: '/assets/portraits/garp_fist_portrait_1796504878869.jpg',
    law_surgeon: '/assets/portraits/law_surgeon_portrait_1796504880489.jpg',
    whitebeard_quake: '/assets/portraits/whitebeard_quake.jpg',
    marco_phoenix: '/assets/portraits/marco_phoenix.jpg',
    doflamingo_string: '/assets/portraits/doflamingo_string.jpg',
    akainu_magma: '/assets/portraits/akainu_magma.jpg',
    kizaru_light: '/assets/portraits/kizaru_light.jpg',
    aokiji_frost: '/assets/portraits/aokiji_frost.jpg',
    bigmom_soul: '/assets/portraits/bigmom_soul.jpg',
    nami_storm: '/assets/portraits/nami_storm.jpg',
    robin_bloom: '/assets/portraits/robin_bloom.jpg',
    boa_empress: '/assets/portraits/boa_empress.jpg',
    jinbe_tide: '/assets/portraits/jinbe_tide.jpg',
    usopp_snipe: '/assets/portraits/usopp_snipe.jpg',
    franky_cyborg: '/assets/portraits/franky_cyborg.jpg',
    brook_soul: '/assets/portraits/brook_soul.jpg',
    loki_elbaf: '/assets/portraits/loki_elbaf.jpg',
  },
  formPortraits: {
    luffy_base: '/assets/portraits/luffy_anime_portrait_1796452148649.jpg',
    luffy_gear2: '/assets/portraits/forms/luffy_gear2.jpg',
    luffy_gear3: '/assets/portraits/forms/luffy_gear3.jpg',
    luffy_gear4_boundman: '/assets/portraits/forms/luffy_gear4_boundman.jpg',
    luffy_gear4_snakeman: '/assets/portraits/forms/luffy_gear4_snakeman.jpg',
    luffy_gear5: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
    zoro_base: '/assets/portraits/zoro_anime_portrait_1796452151725.jpg',
    zoro_asura: '/assets/portraits/forms/zoro_asura.jpg',
    zoro_koh: '/assets/portraits/forms/zoro_koh.jpg',
    sanji_base: '/assets/portraits/sanji_anime_portrait_1796452152394.jpg',
    sanji_diable: '/assets/portraits/forms/sanji_diable.jpg',
    sanji_ifrit: '/assets/portraits/forms/sanji_ifrit.jpg',
    kaido_base: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
    kaido_hybrid: '/assets/portraits/forms/kaido_hybrid.jpg',
    kaido_dragon: '/assets/portraits/forms/kaido_dragon.jpg',
    kaido_flamedragon: '/assets/portraits/forms/kaido_flamedragon.jpg',
    loki_elbaf_base: '/assets/portraits/loki_elbaf.jpg',
    loki_ragnir_unchained: '/assets/portraits/forms/loki_ragnir_unchained.jpg',
    loki_nidhoggr_hybrid: '/assets/portraits/forms/loki_nidhoggr_hybrid.jpg',
    loki_nidhoggr_dragon: '/assets/portraits/forms/loki_nidhoggr_dragon.jpg',
  },
} as const;

export function resolveSpecAssetPath(rawPath?: string | null): string | null {
  if (!rawPath) return null;
  if (rawPath.includes('wanted_luffy')) return ASSETS.ui.wantedLuffy;
  if (rawPath.includes('wanted_zoro')) return ASSETS.ui.wantedZoro;
  if (rawPath.includes('wanted_sanji')) return ASSETS.ui.wantedSanji;
  if (rawPath.includes('wanted_kaido')) return ASSETS.ui.wantedKaido;
  if (rawPath.includes('icon_gear2')) return ASSETS.ui.iconGear2;
  if (rawPath.includes('icon_gear3')) return ASSETS.ui.iconGear3;
  if (rawPath.includes('icon_gear4')) return ASSETS.ui.iconGear4;
  if (rawPath.includes('icon_gear5')) return ASSETS.ui.iconGear5;
  if (rawPath.includes('icon_fire')) return ASSETS.ui.iconFire;
  if (rawPath.includes('icon_slash')) return ASSETS.ui.iconSlash;
  if (rawPath.includes('icon_haki')) return ASSETS.ui.iconHaki;
  if (rawPath.includes('icon_ult')) return ASSETS.ui.iconUlt;
  return rawPath;
}
