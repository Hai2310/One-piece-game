import { LIVE_SAKUGA_SECONDS as LIVE_CUTSCENE_DURATION, sakugaProgress } from '../../shared/ultimateTargeting';
import { useEffect, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { CharacterId, CinematicCutInState, Gear4SubMode } from '../game/types';
import { getCharacterSpec } from '../game/specsLoader';
import { resolveUltimateVideoUrl } from '../game/UniversalAnimeModelLoader';
import { getCharacterPortraitSrc } from './FighterEmblem';
import { useI18n } from '../i18n';
import {
  ensurePureEnglish,
  getLocalizedFightText,
  getLocalizedFighterName,
  getLocalizedSkillName,
} from '../i18n/catalogLocalization';

interface UltimateSakugaCinemaProps {
  cinematic: CinematicCutInState;
  isTraining: boolean;
  onSkip: () => void;
  previewMode?: boolean;
}

const SQUAD_UNION_CUTIN_DURATION = 1.05;
const PREVIEW_CUTSCENE_DURATION = 2.35;

export type SakugaVariantId =
  // Post-Timeskip Luffy (6 distinct Haki/Ryuo/Nika punching choreographies)
  | 'luffy_base_red_roc'
  | 'luffy_gear2_overdrive'
  | 'luffy_gear3_grizzly_magnum'
  | 'luffy_gear4_king_kong'
  | 'luffy_gear4_king_cobra'
  | 'luffy_gear5_bajrang'
  // Pre-Timeskip Luffy (ZERO black Haki on hands — warm natural rubber skin + wind/steam!)
  | 'luffy_pre_storm'
  | 'luffy_pre_jet_gatling'
  | 'luffy_pre_gigant_shell'
  // Zoro & Sanji (Post-TS & Pre-TS)
  | 'zoro_base_sanzen'
  | 'zoro_asura_nine'
  | 'zoro_koh_dragon'
  | 'zoro_pre_sanzen_sekai'
  | 'zoro_pre_hiryuu_kaen'
  | 'zoro_pre_asura_ichibugin'
  | 'sanji_base_spectre'
  | 'sanji_diable_hell'
  | 'sanji_ifrit_plasma'
  | 'sanji_pre_trois_points'
  | 'sanji_pre_flambage_shot'
  // Straw Hat Crew (Post-TS & Pre-TS — Base vs Awakened differentiated)
  | 'nami_mirage_gust_tempo'
  | 'nami_zeus_breeze_tempo'
  | 'nami_tornado_tempo'
  | 'nami_thunderbolt_tempo'
  | 'usopp_pop_green_sargasso'
  | 'usopp_impact_wolf'
  | 'usopp_kayaku_dial_barrage'
  | 'usopp_firebird_star'
  | 'chopper_kokutei_cross'
  | 'chopper_kokutei_sakura'
  | 'chopper_horn_antler_storm'
  | 'chopper_monster_rampage'
  | 'robin_mil_fleur_gigantesco'
  | 'robin_demonio_fleur'
  | 'robin_treinta_clutch'
  | 'robin_cien_fleur'
  | 'franky_radical_cannon'
  | 'franky_shogun_strong_right'
  | 'franky_general_cannon'
  | 'franky_coup_de_vent'
  | 'franky_centaur_fresh_fire'
  | 'brook_soul_parade_freeze'
  | 'brook_requiem_banderole'
  | 'brook_hanauta_ice_slash'
  | 'jinbe_samehada_shotei'
  | 'jinbe_vagabond_drill'
  // Emperors, Admirals, Warlords & Legends (Base vs Awakened differentiated)
  | 'kaido_base_ragnaraku'
  | 'kaido_hybrid_bagua'
  | 'kaido_dragon_breath'
  | 'kaido_flame_dragon'
  | 'bigmom_ikoku_spear'
  | 'bigmom_maser_misery'
  | 'blackbeard_black_hole'
  | 'blackbeard_yami_gura_eclipse'
  | 'whitebeard_quake_shatter'
  | 'whitebeard_tsunami'
  | 'whitebeard_shima_yurashi'
  | 'shanks_gryphon_cleave'
  | 'sovereign_kamusari'
  | 'roger_ace_gale'
  | 'roger_divine_departure'
  | 'rayleigh_ryuo_intercept'
  | 'rayleigh_dark_king_slash'
  | 'loki_ragnir_base'
  | 'loki_ragnir_unchained'
  | 'loki_hybrid_storm'
  | 'loki_nidhoggr_cataclysm'
  | 'garp_blue_hole'
  | 'garp_galaxy_impact'
  | 'sengoku_base_fleet_justice'
  | 'sengoku_buddha_shockwave'
  | 'akainu_meigo_claw'
  | 'akainu_ryusei_kazan'
  | 'kizaru_murakumo_sword'
  | 'kizaru_yasakani'
  | 'aokiji_pheasant_beak'
  | 'aokiji_ice_age'
  | 'fujitora_horizon_tiger'
  | 'fujitora_gravity_meteor'
  | 'fujitora_cosmic_tengai'
  | 'ace_hiken_tunnel'
  | 'ace_hotarubi_hidaruma'
  | 'ace_dai_enkai_entei'
  | 'katakuri_mogura_peerless'
  | 'katakuri_power_mochi_gatling'
  | 'katakuri_zangiri_mogura'
  | 'law_gamma_knife'
  | 'law_kroom_puncture'
  | 'marco_bluebird_kick'
  | 'marco_phoenix_brand'
  | 'marco_blue_phoenix'
  | 'doflamingo_overheat_whip'
  | 'doflamingo_torikago_cage'
  | 'doflamingo_birdcage_godthread'
  | 'boa_slave_arrow'
  | 'boa_perfume_femur'
  | 'smoker_white_out_jitte'
  | 'smoker_white_launcher'
  | 'enel_el_thor_pillar'
  | 'enel_raigo_cloud_sphere'
  | 'enel_amaru_raigo'
  | 'magellan_hydra_surge'
  | 'magellan_venom_demon'
  | 'thunder_storm_nova';

export function resolveSakugaVariant(
  characterId: CharacterId,
  formIndex: number,
  subMode: Gear4SubMode
): SakugaVariantId {
  // 1. Post-Timeskip Luffy (`luffy_post_ts`) — Full Haki / Ryuo / Gear 4 / Gear 5 Nika!
  if (characterId === 'luffy_post_ts') {
    const postSpec = getCharacterSpec('luffy_post_ts');
    const matchedForm = postSpec?.forms?.[formIndex];
    if (matchedForm?.id === 'luffy_gear5' || formIndex >= 4) {
      return 'luffy_gear5_bajrang';
    }
    if (
      matchedForm?.id === 'luffy_gear4' ||
      matchedForm?.subModes?.includes('snakeman') ||
      formIndex === 3
    ) {
      return subMode === 'snakeman' ? 'luffy_gear4_king_cobra' : 'luffy_gear4_king_kong';
    }
    if (formIndex === 1) return 'luffy_gear2_overdrive';
    if (formIndex === 2) return 'luffy_gear3_grizzly_magnum';
    return 'luffy_base_red_roc';
  }

  // 2. Pre-Timeskip Luffy (`luffy`) — ZERO Black Haki! Natural warm skin rubber fists!
  if (characterId === 'luffy') {
    if (formIndex === 1) return 'luffy_pre_jet_gatling';
    if (formIndex >= 2) return 'luffy_pre_gigant_shell';
    return 'luffy_pre_storm';
  }

  // 3. Zoro & Sanji (Post-TS & Pre-TS)
  if (characterId === 'zoro') {
    if (formIndex === 1) return 'zoro_asura_nine';
    if (formIndex >= 2) return 'zoro_koh_dragon';
    return 'zoro_base_sanzen';
  }
  if (characterId === 'zoro_pre_ts') {
    if (formIndex >= 2) return 'zoro_pre_asura_ichibugin';
    if (formIndex === 1) return 'zoro_pre_hiryuu_kaen';
    return 'zoro_pre_sanzen_sekai';
  }
  if (characterId === 'sanji') {
    if (formIndex === 1) return 'sanji_diable_hell';
    if (formIndex >= 2) return 'sanji_ifrit_plasma';
    return 'sanji_base_spectre';
  }
  if (characterId === 'sanji_pre_ts') {
    return formIndex >= 1 ? 'sanji_pre_flambage_shot' : 'sanji_pre_trois_points';
  }

  // 4. Straw Hat Crew (Post-TS & Pre-TS — Every Form Distinct)
  if (characterId === 'nami_storm') {
    return formIndex >= 1 ? 'nami_zeus_breeze_tempo' : 'nami_mirage_gust_tempo';
  }
  if (characterId === 'nami_pre_ts') {
    return formIndex >= 1 ? 'nami_thunderbolt_tempo' : 'nami_tornado_tempo';
  }
  if (characterId === 'usopp_snipe') {
    return formIndex >= 1 ? 'usopp_impact_wolf' : 'usopp_pop_green_sargasso';
  }
  if (characterId === 'usopp_sogeking') {
    return formIndex >= 1 ? 'usopp_firebird_star' : 'usopp_kayaku_dial_barrage';
  }
  if (characterId === 'chopper_monster') {
    if (formIndex >= 2) return 'chopper_monster_rampage';
    if (formIndex === 1) return 'chopper_horn_antler_storm';
    return 'chopper_kokutei_sakura';
  }
  if (characterId === 'chopper_pre_ts') {
    if (formIndex >= 2) return 'chopper_monster_rampage';
    if (formIndex === 1) return 'chopper_kokutei_sakura';
    return 'chopper_kokutei_cross';
  }
  if (characterId === 'robin_bloom') {
    return formIndex >= 1 ? 'robin_demonio_fleur' : 'robin_mil_fleur_gigantesco';
  }
  if (characterId === 'robin_pre_ts') {
    return formIndex >= 1 ? 'robin_cien_fleur' : 'robin_treinta_clutch';
  }
  if (characterId === 'franky_cyborg') {
    if (formIndex >= 2) return 'franky_general_cannon';
    if (formIndex === 1) return 'franky_shogun_strong_right';
    return 'franky_radical_cannon';
  }
  if (characterId === 'franky_pre_ts') {
    return formIndex >= 1 ? 'franky_centaur_fresh_fire' : 'franky_coup_de_vent';
  }
  if (characterId === 'brook_soul') {
    return formIndex >= 1 ? 'brook_hanauta_ice_slash' : 'brook_soul_parade_freeze';
  }
  if (characterId === 'brook_pre_ts') {
    return formIndex >= 1 ? 'brook_hanauta_ice_slash' : 'brook_requiem_banderole';
  }
  if (characterId === 'jinbe_tide') {
    return formIndex >= 1 ? 'jinbe_vagabond_drill' : 'jinbe_samehada_shotei';
  }

  // 5. Kaido, Loki & Multi-Form Emperors
  if (characterId === 'kaido') {
    const kaidoForm = getCharacterSpec('kaido')?.forms?.[formIndex];
    if (kaidoForm?.id === 'kaido_flamedragon' || formIndex >= 3) return 'kaido_flame_dragon';
    if (kaidoForm?.id === 'kaido_hybrid') return 'kaido_hybrid_bagua';
    if (kaidoForm?.id === 'kaido_dragon') return 'kaido_dragon_breath';
    if (formIndex === 1) return 'kaido_dragon_breath';
    if (formIndex === 2) return 'kaido_hybrid_bagua';
    return 'kaido_base_ragnaraku';
  }
  if (characterId === 'loki_elbaf') {
    if (formIndex >= 3) return 'loki_nidhoggr_cataclysm';
    if (formIndex === 2) return 'loki_hybrid_storm';
    if (formIndex === 1) return 'loki_ragnir_unchained';
    return 'loki_ragnir_base';
  }

  // 6. All Remaining Yonko, Admirals, Warlords & Legends (Base vs Awakened Distinct)
  if (characterId === 'bigmom_soul') {
    return formIndex >= 1 ? 'bigmom_maser_misery' : 'bigmom_ikoku_spear';
  }
  if (characterId === 'blackbeard_dark') {
    return formIndex >= 1 ? 'blackbeard_yami_gura_eclipse' : 'blackbeard_black_hole';
  }
  if (characterId === 'whitebeard_quake') {
    if (formIndex >= 2) return 'whitebeard_shima_yurashi';
    if (formIndex === 1) return 'whitebeard_tsunami';
    return 'whitebeard_quake_shatter';
  }
  if (characterId === 'shanks_crimson') {
    return formIndex >= 1 ? 'sovereign_kamusari' : 'shanks_gryphon_cleave';
  }
  if (characterId === 'roger_king') {
    return formIndex >= 1 ? 'roger_divine_departure' : 'roger_ace_gale';
  }
  if (characterId === 'rayleigh_dark') {
    return formIndex >= 1 ? 'rayleigh_dark_king_slash' : 'rayleigh_ryuo_intercept';
  }
  if (characterId === 'garp_fist') {
    return formIndex >= 1 ? 'garp_galaxy_impact' : 'garp_blue_hole';
  }
  if (characterId === 'sengoku_buddha') {
    return formIndex >= 1 ? 'sengoku_buddha_shockwave' : 'sengoku_base_fleet_justice';
  }
  if (characterId === 'law_surgeon') {
    return formIndex >= 1 ? 'law_kroom_puncture' : 'law_gamma_knife';
  }
  if (characterId === 'marco_phoenix') {
    if (formIndex >= 2) return 'marco_blue_phoenix';
    if (formIndex === 1) return 'marco_phoenix_brand';
    return 'marco_bluebird_kick';
  }
  if (characterId === 'doflamingo_string') {
    if (formIndex >= 2) return 'doflamingo_birdcage_godthread';
    if (formIndex === 1) return 'doflamingo_torikago_cage';
    return 'doflamingo_overheat_whip';
  }
  if (characterId === 'akainu_magma') {
    return formIndex >= 1 ? 'akainu_ryusei_kazan' : 'akainu_meigo_claw';
  }
  if (characterId === 'kizaru_light') {
    return formIndex >= 1 ? 'kizaru_yasakani' : 'kizaru_murakumo_sword';
  }
  if (characterId === 'aokiji_frost') {
    return formIndex >= 1 ? 'aokiji_ice_age' : 'aokiji_pheasant_beak';
  }
  if (characterId === 'fujitora_gravity') {
    if (formIndex >= 2) return 'fujitora_cosmic_tengai';
    if (formIndex === 1) return 'fujitora_gravity_meteor';
    return 'fujitora_horizon_tiger';
  }
  if (characterId === 'ace_flame') {
    if (formIndex >= 2) return 'ace_dai_enkai_entei';
    if (formIndex === 1) return 'ace_hotarubi_hidaruma';
    return 'ace_hiken_tunnel';
  }
  if (characterId === 'katakuri_mochi') {
    if (formIndex >= 2) return 'katakuri_zangiri_mogura';
    if (formIndex === 1) return 'katakuri_power_mochi_gatling';
    return 'katakuri_mogura_peerless';
  }
  if (characterId === 'boa_empress') {
    return formIndex >= 1 ? 'boa_perfume_femur' : 'boa_slave_arrow';
  }
  if (characterId === 'smoker_white') {
    return formIndex >= 1 ? 'smoker_white_launcher' : 'smoker_white_out_jitte';
  }
  if (characterId === 'enel_god') {
    if (formIndex >= 2) return 'enel_amaru_raigo';
    if (formIndex === 1) return 'enel_raigo_cloud_sphere';
    return 'enel_el_thor_pillar';
  }
  if (characterId === 'magellan_venom') {
    return formIndex >= 1 ? 'magellan_venom_demon' : 'magellan_hydra_surge';
  }

  return 'thunder_storm_nova';
}

function variantUsesBlackConquerorHaki(variant: SakugaVariantId): boolean {
  switch (variant) {
    case 'luffy_base_red_roc':
    case 'luffy_gear2_overdrive':
    case 'luffy_gear3_grizzly_magnum':
    case 'luffy_gear4_king_kong':
    case 'luffy_gear4_king_cobra':
    case 'luffy_gear5_bajrang':
    case 'zoro_base_sanzen':
    case 'zoro_asura_nine':
    case 'zoro_koh_dragon':
    case 'sanji_ifrit_plasma':
    case 'kaido_base_ragnaraku':
    case 'kaido_hybrid_bagua':
    case 'kaido_dragon_breath':
    case 'kaido_flame_dragon':
    case 'bigmom_ikoku_spear':
    case 'bigmom_maser_misery':
    case 'blackbeard_black_hole':
    case 'blackbeard_yami_gura_eclipse':
    case 'whitebeard_quake_shatter':
    case 'whitebeard_tsunami':
    case 'whitebeard_shima_yurashi':
    case 'shanks_gryphon_cleave':
    case 'sovereign_kamusari':
    case 'roger_ace_gale':
    case 'roger_divine_departure':
    case 'rayleigh_ryuo_intercept':
    case 'rayleigh_dark_king_slash':
    case 'loki_ragnir_base':
    case 'loki_ragnir_unchained':
    case 'loki_hybrid_storm':
    case 'loki_nidhoggr_cataclysm':
    case 'garp_blue_hole':
    case 'garp_galaxy_impact':
    case 'sengoku_base_fleet_justice':
    case 'sengoku_buddha_shockwave':
    case 'katakuri_mogura_peerless':
    case 'katakuri_power_mochi_gatling':
    case 'katakuri_zangiri_mogura':
    case 'doflamingo_overheat_whip':
    case 'doflamingo_torikago_cage':
    case 'doflamingo_birdcage_godthread':
    case 'fujitora_cosmic_tengai':
    case 'smoker_white_launcher':
    case 'boa_perfume_femur':
      return true;
    default:
      return false;
  }
}

function drawRadialSpeedLines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  innerR: number,
  outerR: number,
  phase: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2 + phase * 0.35;
    const jitter = Math.sin(i * 19.7 + phase * 18) * 0.02;
    const a = baseAngle + jitter;
    const spread = 0.012 + ((i * 7) % 5) * 0.005;
    const r0 = innerR * (0.78 + ((i * 13 + Math.floor(phase * 30)) % 7) * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a - spread) * outerR, cy + Math.sin(a - spread) * outerR);
    ctx.lineTo(cx + Math.cos(a + spread) * outerR, cy + Math.sin(a + spread) * outerR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHakiLightningBolt2D(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  coreColor: string,
  glowColor: string,
  width: number
): void {
  const segs = 7;
  const pts: Array<[number, number]> = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const nx = -dy / (Math.hypot(dx, dy) || 1);
  const ny = dx / (Math.hypot(dx, dy) || 1);

  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jag = Math.sin(seed * 13.3 + i * 9.1) * 28 * Math.sin(t * Math.PI);
    pts.push([x0 + dx * t + nx * jag, y0 + dy * t + ny * jag]);
  }
  pts.push([x1, y1]);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = width * 2.4;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.strokeStyle = coreColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
  ctx.restore();
}

type FistSkinMode = 'haki' | 'gear5' | 'natural_skin' | 'jet_pink_skin';

function drawAnimeColossalFist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isGear5: boolean,
  accent: string,
  impactBW: boolean,
  t: number,
  rotAngle = 0,
  useNaturalSkinFist = false,
  jetPinkTint = false
): void {
  const mode: FistSkinMode = useNaturalSkinFist
    ? jetPinkTint
      ? 'jet_pink_skin'
      : 'natural_skin'
    : isGear5
      ? 'gear5'
      : 'haki';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotAngle);
  ctx.scale(scale, scale);

  // Forearm / wrist behind the colossal fist
  ctx.fillStyle = impactBW
    ? '#000000'
    : mode === 'natural_skin'
      ? '#eab086'
      : mode === 'jet_pink_skin'
        ? '#f4a59e'
        : mode === 'gear5'
          ? '#f8fafc'
          : '#16071c';
  ctx.strokeStyle = impactBW
    ? '#ffffff'
    : mode === 'natural_skin'
      ? '#431407'
      : mode === 'jet_pink_skin'
        ? '#be123c'
        : mode === 'gear5'
          ? '#fef08a'
          : accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, 95);
  ctx.quadraticCurveTo(-55, 45, -76, 12);
  ctx.lineTo(76, 12);
  ctx.quadraticCurveTo(55, 45, 18, 95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Supersonic wind / Haki compression shock-cones around fist
  for (let r = 0; r < 3; r++) {
    const ringR = 96 + r * 26 + ((t * 160) % 24);
    ctx.strokeStyle = impactBW
      ? r % 2 === 0
        ? '#ffffff'
        : '#000000'
      : mode === 'natural_skin'
        ? r === 0
          ? '#ffffff'
          : '#bae6fd'
        : mode === 'jet_pink_skin'
          ? r === 0
            ? '#ffffff'
            : '#fda4af'
          : r === 0
            ? '#ffffff'
            : accent;
    ctx.lineWidth = 4 - r;
    ctx.beginPath();
    ctx.ellipse(0, 0, ringR * 1.15, ringR * 0.85, t * 5 + r, 0, Math.PI * 1.65);
    ctx.stroke();
  }

  // Main knuckles & fist block gradient
  const fistGrad = ctx.createRadialGradient(-22, -26, 10, 0, 0, 105);
  if (impactBW) {
    fistGrad.addColorStop(0, '#ffffff');
    fistGrad.addColorStop(0.55, '#ffffff');
    fistGrad.addColorStop(1, '#000000');
  } else if (mode === 'natural_skin') {
    fistGrad.addColorStop(0, '#ffe4c4');
    fistGrad.addColorStop(0.42, '#f6c39b');
    fistGrad.addColorStop(0.78, '#eab086');
    fistGrad.addColorStop(1, '#b8764c');
  } else if (mode === 'jet_pink_skin') {
    fistGrad.addColorStop(0, '#ffe4e6');
    fistGrad.addColorStop(0.4, '#f8b4a8');
    fistGrad.addColorStop(0.78, '#ee8d82');
    fistGrad.addColorStop(1, '#be4b49');
  } else if (mode === 'gear5') {
    fistGrad.addColorStop(0, '#ffffff');
    fistGrad.addColorStop(0.45, '#fef08a');
    fistGrad.addColorStop(0.82, '#3b0764');
    fistGrad.addColorStop(1, '#09030f');
  } else {
    fistGrad.addColorStop(0, '#fb7185');
    fistGrad.addColorStop(0.28, '#9f1239');
    fistGrad.addColorStop(0.68, '#1e0826');
    fistGrad.addColorStop(1, '#07030c');
  }

  ctx.fillStyle = fistGrad;
  ctx.strokeStyle = impactBW
    ? '#000000'
    : mode === 'natural_skin' || mode === 'jet_pink_skin'
      ? '#291308'
      : '#ffffff';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.roundRect(-92, -74, 184, 146, 36);
  ctx.fill();
  ctx.stroke();

  // Four curled anime fingers
  const fingerW = 41;
  for (let f = 0; f < 4; f++) {
    const fx = -82 + f * 42;
    const fy = -58 + Math.abs(f - 1.5) * 5;
    ctx.fillStyle = impactBW
      ? '#000000'
      : mode === 'natural_skin'
        ? '#eab086'
        : mode === 'jet_pink_skin'
          ? '#f29c94'
          : mode === 'gear5'
            ? '#1e1b4b'
            : '#120518';
    ctx.strokeStyle = impactBW
      ? '#ffffff'
      : mode === 'natural_skin' || mode === 'jet_pink_skin'
        ? '#3b180c'
        : mode === 'gear5'
          ? '#fef08a'
          : '#fb7185';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fingerW, 84, 15);
    ctx.fill();
    ctx.stroke();

    // Knuckle specular shine
    ctx.fillStyle = impactBW
      ? '#ffffff'
      : mode === 'natural_skin' || mode === 'jet_pink_skin'
        ? '#fff7ed'
        : mode === 'gear5'
          ? '#ffffff'
          : '#fda4af';
    ctx.beginPath();
    ctx.roundRect(fx + 7, fy + 10, fingerW - 16, 18, 7);
    ctx.fill();
  }

  // Thumb tucked cleanly across curled fingers
  ctx.fillStyle = impactBW
    ? '#ffffff'
    : mode === 'natural_skin'
      ? '#f6c39b'
      : mode === 'jet_pink_skin'
        ? '#fbc4bc'
        : mode === 'gear5'
          ? '#fef9c3'
          : '#2a0926';
  ctx.strokeStyle = impactBW
    ? '#000000'
    : mode === 'natural_skin' || mode === 'jet_pink_skin'
      ? '#3b180c'
      : '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-72, 14, 122, 42, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function resolveSakugaImpactCallout(variant: SakugaVariantId): string {
  switch (variant) {
    case 'luffy_gear5_bajrang':
      return '猿神銃!!';
    case 'luffy_gear4_king_kong':
    case 'luffy_gear4_king_cobra':
      return '覇王弾!!';
    case 'luffy_base_red_roc':
    case 'luffy_gear2_overdrive':
      return '業火拳銃!!';
    case 'luffy_gear3_grizzly_magnum':
      return 'グリズリーマグナム!!';
    case 'bigmom_maser_misery':
      return '覇海・威国!!';
    case 'bigmom_ikoku_spear':
      return '鳴光砲!!';
    case 'sovereign_kamusari':
    case 'roger_divine_departure':
      return '神避!!';
    case 'shanks_gryphon_cleave':
    case 'roger_ace_gale':
    case 'rayleigh_dark_king_slash':
      return '覇王閃!!';
    case 'zoro_koh_dragon':
      return '閻王三刀流!!';
    case 'zoro_asura_nine':
    case 'zoro_pre_asura_ichibugin':
      return '阿修羅!!';
    case 'zoro_base_sanzen':
    case 'zoro_pre_sanzen_sekai':
      return '三千世界!!';
    case 'zoro_pre_hiryuu_kaen':
      return '飛竜火焔!!';
    case 'sanji_ifrit_plasma':
      return '魔神風脚!!';
    case 'sanji_diable_hell':
    case 'sanji_pre_flambage_shot':
      return '悪魔風脚!!';
    case 'kaido_dragon_breath':
      return '熱息・壊滅!!';
    case 'kaido_flame_dragon':
      return '熱息・壊滅!!';
    case 'kaido_hybrid_bagua':
    case 'kaido_base_ragnaraku':
      return '雷鳴八卦!!';
    case 'franky_radical_cannon':
      return 'ラディカル!!';
    case 'franky_general_cannon':
      return '将軍砲!!';
    case 'fujitora_cosmic_tengai':
    case 'fujitora_gravity_meteor':
      return '天涯神星!!';
    case 'fujitora_horizon_tiger':
      return '猛虎!!';
    case 'enel_raigo_cloud_sphere':
    case 'enel_amaru_raigo':
      return '雷迎!!';
    case 'enel_el_thor_pillar':
      return '神の裁き!!';
    case 'ace_dai_enkai_entei':
      return '大炎戒・炎帝!!';
    case 'ace_hiken_tunnel':
      return '火拳!!';
    case 'akainu_ryusei_kazan':
      return '流星火山!!';
    case 'akainu_meigo_claw':
      return '冥狗!!';
    case 'kizaru_yasakani':
      return '八尺瓊勾玉!!';
    case 'kizaru_murakumo_sword':
      return '天叢雲剣!!';
    case 'aokiji_ice_age':
      return '氷河時代!!';
    case 'usopp_firebird_star':
      return '火の鳥星!!';
    case 'loki_nidhoggr_cataclysm':
      return '黒龍ラグナロク!!';
    case 'loki_hybrid_storm':
      return '黒翼ニーズホッグ!!';
    case 'loki_ragnir_unchained':
      return '解鎖・覇王雷槌!!';
    case 'loki_ragnir_base':
      return '雷槌ラグニル!!';
    case 'garp_galaxy_impact':
      return '拳骨衝突!!';
    case 'whitebeard_quake_shatter':
    case 'whitebeard_tsunami':
    case 'whitebeard_shima_yurashi':
      return '天地鳴動!!';
    case 'blackbeard_yami_gura_eclipse':
    case 'blackbeard_black_hole':
      return '闇水・震破!!';
    case 'law_kroom_puncture':
      return 'K・ROOM!!';
    case 'sengoku_buddha_shockwave':
      return '仏衝撃波!!';
    default:
      return 'ドォォォン!!';
  }
}

function drawParallaxSakugaBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  cx: number,
  cy: number,
  t: number,
  accent: string,
  secondaryHex: string,
  intensity: number,
  impactBW: boolean,
  bwInvert = false
): void {
  if (!impactBW) {
    // Deep radial atmospheric sakuga glow bloom (zero shadowBlur overhead)
    const bloomR = Math.max(W, H) * (0.48 + intensity * 0.16);
    const bloom = ctx.createRadialGradient(cx, cy, 12, cx, cy, bloomR);
    bloom.addColorStop(0, secondaryHex);
    bloom.addColorStop(0.32, accent);
    bloom.addColorStop(1, 'rgba(5, 7, 15, 0)');
    ctx.save();
    ctx.globalAlpha = 0.24 + intensity * 0.14;
    ctx.fillStyle = bloom;
    ctx.fillRect(-40, -40, W + 80, H + 80);
    ctx.restore();
  }

  // Mid-plane wide parallax speed lines
  drawRadialSpeedLines(
    ctx,
    cx,
    cy,
    54,
    82,
    720,
    t * 0.95,
    impactBW ? (bwInvert ? '#000000' : '#ffffff') : accent,
    impactBW ? 0.55 : 0.36 * intensity
  );

  // Foreground high-velocity razor speed lines
  drawRadialSpeedLines(
    ctx,
    cx,
    cy,
    46,
    52,
    780,
    -t * 1.85,
    impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#ffffff',
    impactBW ? 0.92 : 0.44 * intensity
  );

  // Parallax flying sakuga energy sparks / embers
  if (!impactBW) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.sin(i * 4.7) * 0.28;
      const travel = ((t * (1.8 + (i % 3) * 0.55) + i * 0.19) % 1);
      const r0 = 54 + travel * 440;
      const r1 = r0 + 24 + (i % 3) * 16;
      ctx.globalAlpha = (1 - travel * 0.75) * 0.72 * intensity;
      ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : accent;
      ctx.lineWidth = 2.2 + (i % 2) * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.68);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawMangaImpactCallout(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  accent: string,
  impactBW: boolean,
  bwInvert: boolean,
  angle = -0.11
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Jagged anime manga scream-burst backing spikes
  ctx.fillStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#05070f';
  ctx.strokeStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const spikes = 14;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rx = i % 2 === 0 ? 118 : 88;
    const ry = i % 2 === 0 ? 38 : 24;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.globalAlpha = 0.86;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();

  ctx.font = '900 30px "Impact", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  // Outer heavy ink stroke
  ctx.strokeStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#05020a';
  ctx.lineWidth = 9;
  ctx.strokeText(text, 0, 1);

  // Mid accent stroke
  ctx.strokeStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : accent;
  ctx.lineWidth = 4;
  ctx.strokeText(text, 0, 1);

  // Crisp hot-gold/white fill
  ctx.fillStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#fef9c3';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawWidescreenCinemaPolish(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  u: number,
  accent: string,
  impactBW: boolean,
  bwInvert: boolean,
  beatFlashPoints: [number, number] = [0.24, 0.6]
): void {
  ctx.save();

  // Punchy Cut-transition anamorphic flash at Cut 1 -> Cut 2 & Cut 2 -> Cut 3
  const distCut2 = Math.abs(u - beatFlashPoints[0]);
  const distCut3 = Math.abs(u - beatFlashPoints[1]);
  if (distCut2 < 0.028 || distCut3 < 0.036) {
    const fAlpha =
      distCut3 < 0.036
        ? (1 - distCut3 / 0.036) * 0.72
        : (1 - distCut2 / 0.028) * 0.48;
    ctx.globalAlpha = fAlpha;
    ctx.fillStyle = distCut3 < 0.036 ? '#ffffff' : accent;
    ctx.fillRect(0, 0, W, H);

    // Anamorphic horizontal cinema flare streak
    ctx.globalAlpha = Math.min(1, fAlpha * 1.25);
    const flare = ctx.createLinearGradient(0, H * 0.5, W, H * 0.5);
    flare.addColorStop(0, 'rgba(255,255,255,0)');
    flare.addColorStop(0.25, accent);
    flare.addColorStop(0.5, '#ffffff');
    flare.addColorStop(0.75, accent);
    flare.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, H * 0.5 - 10, W, 20);
    ctx.globalAlpha = 1;
  }

  // Subtle side cinema vignette for 2.35:1 theatrical depth (skipped during stark B&W impact frames)
  if (!impactBW) {
    const leftVig = ctx.createLinearGradient(0, 0, 88, 0);
    leftVig.addColorStop(0, 'rgba(3, 5, 12, 0.55)');
    leftVig.addColorStop(1, 'rgba(3, 5, 12, 0)');
    ctx.fillStyle = leftVig;
    ctx.fillRect(0, 0, 88, H);

    const rightVig = ctx.createLinearGradient(W - 88, 0, W, 0);
    rightVig.addColorStop(0, 'rgba(3, 5, 12, 0)');
    rightVig.addColorStop(1, 'rgba(3, 5, 12, 0.55)');
    ctx.fillStyle = rightVig;
    ctx.fillRect(W - 88, 0, 88, H);
  }

  // 2.35:1 Anamorphic Anime Letterbox Matte Bars + Dual Gold/Accent Hairline Trim
  const barH = 12;
  ctx.fillStyle = impactBW ? (bwInvert ? '#000000' : '#05070f') : '#04060d';
  ctx.fillRect(0, 0, W, barH);
  ctx.fillRect(0, H - barH, W, barH);

  ctx.fillStyle = impactBW ? (bwInvert ? '#ffffff' : '#fef08a') : accent;
  ctx.fillRect(0, barH - 2.5, W, 2.5);
  ctx.fillRect(0, H - barH, W, 2.5);

  ctx.fillStyle = '#fef08a';
  ctx.globalAlpha = impactBW ? 0.9 : 0.55;
  ctx.fillRect(28, barH + 2, 42, 1.5);
  ctx.fillRect(W - 70, barH + 2, 42, 1.5);
  ctx.fillRect(28, H - barH - 3.5, 42, 1.5);
  ctx.fillRect(W - 70, H - barH - 3.5, 42, 1.5);

  ctx.restore();
}

function drawLuffyGear5NikaCut1Backdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  t: number
): void {
  ctx.save();
  // Deep Wano midnight-dawn sky behind Sun God Nika's diagonal cut-in
  const sky = ctx.createLinearGradient(0, 0, W, H);
  sky.addColorStop(0, '#07051a');
  sky.addColorStop(0.52, '#1e103a');
  sky.addColorStop(1, '#2b122e');
  ctx.fillStyle = sky;
  ctx.fillRect(-40, -40, W + 80, H + 80);

  // Glowing Full Moon / Golden Dawn Sun Aura shining behind Nika!
  const moonX = W * 0.74;
  const moonY = H * 0.48;
  const moonR = 112 + p * 22;
  const sunAura = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 1.9);
  sunAura.addColorStop(0, '#ffffff');
  sunAura.addColorStop(0.42, '#fef08a');
  sunAura.addColorStop(0.74, 'rgba(245, 158, 11, 0.42)');
  sunAura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = sunAura;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // "DOOM DUT DA DA!" Drums of Liberation pulse rings radiating outward!
  for (let r = 0; r < 5; r++) {
    const pulse = ((t * 2.8 + r * 0.2) % 1);
    const rr = 95 + pulse * 440;
    ctx.globalAlpha = (1 - pulse) * 0.78;
    ctx.strokeStyle = r % 2 === 0 ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 5.5 - pulse * 3.5;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, H * 0.5, rr * 1.38, rr * 0.72, -0.06, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Billowing White Hagoromo Steam Clouds curling above & below the diagonal cut-in!
  for (let c = 0; c < 14; c++) {
    const isTop = c < 7;
    const idx = c % 7;
    const cx = W * (0.08 + idx * 0.14) + Math.sin(t * 4 + c) * 14;
    const cy = isTop ? H * 0.15 + Math.cos(t * 5 + idx) * 8 : H * 0.85 + Math.sin(t * 5 + idx) * 8;
    const cr = 26 + (idx % 3) * 11;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Red-Black Conqueror Haki Lightning bolts crackling across the dawn sky!
  drawHakiLightningBolt2D(ctx, 35, 36, W * 0.46, 86, t * 18, '#09020c', '#e11d48', 5.5);
  drawHakiLightningBolt2D(ctx, W - 40, H - 34, W * 0.54, H - 82, t * 18 + 2.7, '#09020c', '#e11d48', 5.5);
  ctx.restore();
}

function drawBajrangIslandHakiFist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  impactBW: boolean,
  goldNegFlash: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const inkDark = goldNegFlash ? '#07030c' : '#000000';
  const inkLight = goldNegFlash ? '#fef08a' : '#ffffff';

  // Colossal stretched white Nika wrist / forearm descending from upper sky (-Y) into the Haki fist
  ctx.fillStyle = impactBW ? (goldNegFlash ? inkDark : '#ffffff') : '#f8fafc';
  ctx.strokeStyle = impactBW ? (goldNegFlash ? inkLight : '#000000') : '#fde047';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-44, -155);
  ctx.quadraticCurveTo(-56, -98, -74, -56);
  ctx.lineTo(74, -56);
  ctx.quadraticCurveTo(56, -98, 44, -155);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swirling Hagoromo cloud collar wrapping the colossal Bajrang wrist
  for (let i = -3; i <= 3; i++) {
    const wx = i * 24 + Math.sin(t * 9 + i) * 4;
    const wy = -66 + Math.abs(i) * 3;
    ctx.fillStyle = impactBW ? (goldNegFlash ? inkLight : '#ffffff') : '#ffffff';
    ctx.strokeStyle = impactBW ? (goldNegFlash ? inkDark : '#000000') : '#e9d5ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, wy, 17 + ((Math.abs(i) + 1) % 2) * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Atmospheric Conqueror compression rings around the island-sized fist
  for (let r = 0; r < 3; r++) {
    const rr = 112 + r * 24 + ((t * 140) % 20);
    ctx.strokeStyle = impactBW
      ? goldNegFlash
        ? inkDark
        : inkLight
      : r === 0
        ? '#fef08a'
        : r === 1
          ? '#e11d48'
          : '#ffffff';
    ctx.lineWidth = 4.2 - r;
    ctx.beginPath();
    ctx.ellipse(0, 12, rr * 1.24, rr * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Island-sized Obsidian-Gold-Crimson Conqueror Haki Fist Block (knuckles facing DOWN +Y!)
  const fistGrad = ctx.createRadialGradient(0, -18, 12, 0, 8, 126);
  if (impactBW) {
    if (goldNegFlash) {
      fistGrad.addColorStop(0, '#09030f');
      fistGrad.addColorStop(0.68, '#14051e');
      fistGrad.addColorStop(1, '#fef08a');
    } else {
      fistGrad.addColorStop(0, '#000000');
      fistGrad.addColorStop(0.65, '#000000');
      fistGrad.addColorStop(1, '#ffffff');
    }
  } else {
    fistGrad.addColorStop(0, '#2e0836');
    fistGrad.addColorStop(0.38, '#14031c');
    fistGrad.addColorStop(0.76, '#07020c');
    fistGrad.addColorStop(1, '#e11d48');
  }

  ctx.fillStyle = fistGrad;
  ctx.strokeStyle = impactBW ? (goldNegFlash ? inkDark : '#ffffff') : '#fef08a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-104, -62, 208, 138, 38);
  ctx.fill();
  ctx.stroke();

  // Molten Ryuo Golden-Crimson Haki inner rim glow
  if (!impactBW) {
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-96, -54, 192, 122, 32);
    ctx.stroke();
  }

  // Thumb locked powerfully across upper-front of fist
  ctx.fillStyle = impactBW ? (goldNegFlash ? inkDark : '#000000') : '#1c0524';
  ctx.strokeStyle = impactBW ? (goldNegFlash ? inkLight : '#ffffff') : '#fde047';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(-78, -36, 134, 40, 18);
  ctx.fill();
  ctx.stroke();

  // Four gigantic curled obsidian-gold Haki fingers & downward-crashing knuckles (+Y bottom!)
  const fingerW = 46;
  for (let f = 0; f < 4; f++) {
    const fx = -94 + f * 48;
    const fy = -2 + (1.5 - Math.abs(f - 1.5)) * 7;
    ctx.fillStyle = impactBW ? (goldNegFlash ? inkDark : '#000000') : '#0b0312';
    ctx.strokeStyle = impactBW ? (goldNegFlash ? inkLight : '#ffffff') : '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fingerW, 82, 17);
    ctx.fill();
    ctx.stroke();

    // Blazing Gold-Crimson Conqueror knuckle shine at the bottom impact edge!
    ctx.fillStyle = impactBW
      ? goldNegFlash
        ? '#fef08a'
        : '#ffffff'
      : f % 2 === 0
        ? '#fef08a'
        : '#fb7185';
    ctx.beginPath();
    ctx.roundRect(fx + 8, fy + 50, fingerW - 16, 19, 8);
    ctx.fill();
  }

  ctx.restore();
}

function drawSunGodNikaSkySilhouette(
  ctx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  scale: number,
  fistX: number,
  fistY: number,
  t: number
): void {
  ctx.save();

  // Stretched white rubber arm reaching from Nika high up into the colossal Bajrang Gun overhead!
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 13 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(nx + 16 * scale, ny - 14 * scale);
  ctx.quadraticCurveTo(nx + 46 * scale, (ny + fistY) * 0.5, fistX, fistY - 30);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8 * scale;
  ctx.stroke();

  ctx.translate(nx, ny);
  ctx.scale(scale, scale);

  // Golden-white Sun God Nika radiance halo behind silhouette
  const halo = ctx.createRadialGradient(0, -6, 6, 0, -6, 92);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.45, 'rgba(254, 240, 138, 0.52)');
  halo.addColorStop(1, 'rgba(233, 213, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -6, 92, 0, Math.PI * 2);
  ctx.fill();

  // Iconic floating U-shaped White Hagoromo Cloud Scarf looping over Nika's shoulders!
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -16, 42, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 11;
  ctx.stroke();

  for (const side of [-1, 1]) {
    for (let w = 0; w < 3; w++) {
      const wx = side * (42 + w * 11) + Math.sin(t * 12 + w + side) * 4;
      const wy = -6 + w * 9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(wx, wy, 9 - w * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Joyful airborne Sun God Nika white silhouette (playful bent knees, laughing head, flame-cloud hair!)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2.6;

  // Torso & sash
  ctx.beginPath();
  ctx.roundRect(-14, -18, 28, 36, 10);
  ctx.fill();
  ctx.stroke();

  // Playful airborne kicking legs (iconic Nika sky-dance silhouette!)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-8, 16);
  ctx.lineTo(-26, 30);
  ctx.lineTo(-16, 48);
  ctx.moveTo(8, 16);
  ctx.lineTo(28, 24);
  ctx.lineTo(38, 8);
  ctx.stroke();

  // Left arm bent joyfully near laughing face / brow
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(-32, -24);
  ctx.lineTo(-16, -38);
  ctx.stroke();

  // Head + curly flaming white Nika hair wisps
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -34, 16, 0, Math.PI * 2);
  ctx.fill();

  for (let h = -2; h <= 2; h++) {
    const hx = h * 7;
    const hy = -48 - (2 - Math.abs(h)) * 4 + Math.sin(t * 16 + h) * 2.5;
    ctx.beginPath();
    ctx.arc(hx, hy, 7.5 - Math.abs(h) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing crimson-gold Nika eyes & huge joyful laughing crescent grin!
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(-5.5, -36, 2.7, 0, Math.PI * 2);
  ctx.arc(5.5, -36, 2.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(0, -31, 8.5, 0.1, Math.PI - 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(0, -31, 6.2, 0.15, Math.PI - 0.15);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawLuffyGear5BajrangSakuga(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  goldNegFlash: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  ctx.save();

  if (!isCut3) {
    // =========================================================================
    // CUT 2: SUN GOD NIKA HIGH IN THE STARRY/CLOUD SKY INFLATING ISLAND-SIZED BAJRANG GUN!
    // =========================================================================
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#040310');
    sky.addColorStop(0.48, '#140a2a');
    sky.addColorStop(0.84, '#2a1036');
    sky.addColorStop(1, '#3b102c');
    ctx.fillStyle = sky;
    ctx.fillRect(-40, -40, W + 80, H + 80);

    // Starry cosmos twinkling high above Onigashima
    for (let s = 0; s < 28; s++) {
      const sx = ((s * 97 + 31) % 940) + 10;
      const sy = ((s * 53 + 17) % 210) + 8;
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 7 + s * 1.7));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s % 3 === 0 ? '#fef08a' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, s % 4 === 0 ? 2.4 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Radiant Wano Full Moon in upper-right sky
    const moonX = W * 0.84;
    const moonY = H * 0.23;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 108);
    moonGlow.addColorStop(0, '#ffffff');
    moonGlow.addColorStop(0.38, '#fef9c3');
    moonGlow.addColorStop(0.72, 'rgba(250, 204, 21, 0.28)');
    moonGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 108, 0, Math.PI * 2);
    ctx.fill();

    // Distant Onigashima Horned Skull Dome silhouette & sea of clouds far below (proving ISLAND-SIZED scale!)
    ctx.fillStyle = '#0c0617';
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 125, H + 6);
    ctx.quadraticCurveTo(cx - 185, H - 34, cx - 225, H - 72);
    ctx.quadraticCurveTo(cx - 155, H - 46, cx - 82, H - 26);
    ctx.quadraticCurveTo(cx, H - 56, cx + 82, H - 26);
    ctx.quadraticCurveTo(cx + 155, H - 46, cx + 225, H - 72);
    ctx.quadraticCurveTo(cx + 185, H - 34, cx + 125, H + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swirling Wano storm-cloud banks parted by Conqueror Haki pressure
    for (let c = 0; c < 14; c++) {
      const side = c % 2 === 0 ? -1 : 1;
      const bandX = cx + side * (160 + (c % 7) * 58) + Math.sin(t * 3 + c) * 16;
      const bandY = c < 8 ? H * (0.12 + (c % 4) * 0.08) : H * 0.9;
      ctx.fillStyle = c < 8 ? 'rgba(30, 20, 56, 0.76)' : 'rgba(248, 250, 252, 0.18)';
      ctx.beginPath();
      ctx.ellipse(bandX, bandY, 74 + (c % 3) * 22, 22 + (c % 2) * 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Colossal Island-Sized Obsidian-Gold BAJRANG GUN inflating overhead & filling the upper sky!
    const fistX = cx;
    const fistY = H * (0.04 + p * 0.18);
    const bajrangScale = 1.48 + p * 0.88;

    // Thick Red-Black Conqueror Haki Lightning bolts tearing across the upper clouds!
    for (let b = 0; b < 10; b++) {
      const side = b % 2 === 0 ? -1 : 1;
      const spanX = fistX + side * (220 + (b % 5) * 68);
      const spanY = H * (0.05 + ((b * 0.17) % 0.48));
      drawHakiLightningBolt2D(
        ctx,
        fistX + side * 65,
        fistY + 24,
        spanX,
        spanY,
        t * 17 + b * 2.3,
        '#07010a',
        b % 3 === 0 ? '#fef08a' : '#e11d48',
        5.8
      );
    }

    // Drums of Liberation heartbeat rings pulsing between Nika and the colossal Bajrang Gun
    const nikaX = cx - 18 + Math.sin(t * 7) * 10;
    const nikaY = H * (0.76 - p * 0.06);
    for (let s = 0; s < 4; s++) {
      const beat = Math.abs(Math.sin(t * 11 - s * 0.6)) * 18;
      const rr = 65 + s * 46 + beat;
      ctx.strokeStyle = s % 2 === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(254,240,138,0.68)';
      ctx.lineWidth = 4.5 - s * 0.8;
      ctx.beginPath();
      ctx.ellipse(nikaX, nikaY - 12, rr * 1.4, rr * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Laughing Sun God Nika floating below in pure white silhouette with floating Hagoromo cloud scarf!
    drawSunGodNikaSkySilhouette(ctx, nikaX, nikaY, 0.92 + p * 0.1, fistX, fistY, t);

    // Draw the gigantic island-sized Bajrang Gun fist looming overhead!
    drawBajrangIslandHakiFist(ctx, fistX, fistY, bajrangScale, false, false, t);

    // Heartbeat manga SFX callout in Cut 2
    drawMangaImpactCallout(ctx, 'ドンドットット!!', W * 0.18, H * 0.72, 0.78, '#f59e0b', false, false, -0.09);
  } else {
    // =========================================================================
    // CUT 3: TOEI B&W / GOLD NEGATIVE IMPACT -> VERTICAL BAJRANG PLUNGE & ISLAND SOLAR SHOCKWAVE DOME!
    // =========================================================================
    const plungeP = Math.min(1, p * 1.65);
    const domeP = Math.max(0, (p - 0.22) / 0.78);
    const fistX = cx;
    const fistY = H * (-0.04 + plungeP * 0.54);
    const fistScale = 1.95 + p * 1.05;
    const groundY = H * 0.86;

    // Vertical atmospheric re-entry speed columns streaking skyward!
    ctx.save();
    for (let v = 0; v < 22; v++) {
      const vx = W * (0.04 + (v / 21) * 0.92);
      const vy = ((v * 67 - t * 920) % (H + 140)) + H * 0.5;
      ctx.strokeStyle = impactBW
        ? goldNegFlash
          ? '#07030c'
          : '#ffffff'
        : v % 2 === 0
          ? 'rgba(254, 240, 138, 0.58)'
          : 'rgba(244, 63, 94, 0.48)';
      ctx.lineWidth = 3 + (v % 3) * 1.8;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx, vy - 115);
      ctx.stroke();
    }
    ctx.restore();

    // Island-Wide Golden-White Solar Shockwave Dome & Tectonic Fissures erupting across the horizon!
    if (domeP > 0) {
      const domeRx = 160 + domeP * (W * 0.58);
      const domeRy = 85 + domeP * (H * 0.76);

      if (!impactBW) {
        const domeGrad = ctx.createRadialGradient(cx, groundY, 16, cx, groundY, domeRx);
        domeGrad.addColorStop(0, '#ffffff');
        domeGrad.addColorStop(0.36, '#fef9c3');
        domeGrad.addColorStop(0.66, '#f59e0b');
        domeGrad.addColorStop(0.88, '#e11d48');
        domeGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = domeGrad;
        ctx.beginPath();
        ctx.ellipse(cx, groundY, domeRx, domeRy, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = goldNegFlash ? '#07030c' : '#ffffff';
        ctx.strokeStyle = goldNegFlash ? '#fef08a' : '#000000';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(cx, groundY, domeRx * 0.92, domeRy * 0.92, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Concentric solar shock-rings sweeping outward across the island
      for (let r = 0; r < 5; r++) {
        const rx = (120 + r * 72) * (0.45 + domeP * 0.95);
        const ry = rx * 0.26;
        ctx.strokeStyle = impactBW
          ? goldNegFlash
            ? '#07030c'
            : '#ffffff'
          : r % 2 === 0
            ? '#ffffff'
            : '#fef08a';
        ctx.lineWidth = Math.max(2.5, 8 - r * 1.2);
        ctx.beginPath();
        ctx.ellipse(cx, groundY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Glowing golden-crimson tectonic fissure lines tearing across the entire widescreen floor!
      for (let f = 0; f < 11; f++) {
        const frac = f / 10 - 0.5;
        const endX = cx + frac * W * (0.55 + domeP * 0.72);
        const endY = H + 12;
        ctx.strokeStyle = impactBW
          ? goldNegFlash
            ? '#07030c'
            : '#ffffff'
          : f % 2 === 0
            ? '#fef08a'
            : '#fb7185';
        ctx.lineWidth = f % 2 === 0 ? 5.5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(cx + frac * 64, groundY - 6);
        ctx.lineTo(
          cx + frac * W * 0.32 + Math.sin(f * 5.3) * 24,
          groundY + (endY - groundY) * 0.52
        );
        ctx.lineTo(endX, endY);
        ctx.stroke();
      }

      // Upheaved tectonic rock slabs blasted skyward along the shockwave rim
      for (let d = 0; d < 12; d++) {
        const side = d % 2 === 0 ? -1 : 1;
        const dx = cx + side * (110 + ((d * 61) % 360)) * (0.45 + domeP * 0.75);
        const dy = groundY - domeP * (45 + (d % 4) * 38);
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(t * 8 * side + d);
        ctx.fillStyle = impactBW ? (goldNegFlash ? '#07030c' : '#ffffff') : '#1e1b2e';
        ctx.strokeStyle = impactBW ? (goldNegFlash ? '#fef08a' : '#000000') : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-18, -10);
        ctx.lineTo(15, -14);
        ctx.lineTo(22, 9);
        ctx.lineTo(-12, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Colossal Bajrang Gun plunging vertically down from the heavens!
    drawBajrangIslandHakiFist(ctx, fistX, fistY, fistScale, impactBW, goldNegFlash, t);

    // Thick Red-Black & Solar-Gold Conqueror Haki Lightning exploding radially across the entire frame!
    for (let b = 0; b < 10; b++) {
      const ang = (b / 10) * Math.PI * 2 + t * 5;
      drawHakiLightningBolt2D(
        ctx,
        cx,
        Math.min(groundY - 18, fistY + 65),
        cx + Math.cos(ang) * 540,
        H * 0.55 + Math.sin(ang) * 260,
        t * 20 + b * 2.7,
        impactBW ? (goldNegFlash ? '#07030c' : '#000000') : '#09010d',
        impactBW ? (goldNegFlash ? '#fef08a' : '#ffffff') : b % 2 === 0 ? '#e11d48' : '#fef08a',
        6.8
      );
    }
  }

  ctx.restore();
}

function drawPreTsGomuStormSpiral(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  ctx.save();

  if (!isCut3) {
    // Cut 2: Swirling vertical turquoise-white gale vortex rings spiraling upward from below!
    for (let r = 0; r < 10; r++) {
      const lift = (p * 0.9 + r * 0.095) % 1;
      const ry = H * (0.94 - lift * 0.86);
      const rx = 44 + (1 - lift) * 145 + Math.sin(t * 14 + r) * 14;
      ctx.strokeStyle = impactBW
        ? r % 2 === 0
          ? '#ffffff'
          : '#000000'
        : r % 2 === 0
          ? '#e0f2fe'
          : '#22d3ee';
      ctx.lineWidth = 4.5 + (1 - lift) * 3;
      ctx.beginPath();
      ctx.ellipse(cx + Math.sin(t * 16 + r * 1.1) * 22, ry, rx, rx * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Corkscrew ascending helical wind ribbons
    for (const phase of [0, Math.PI]) {
      ctx.strokeStyle = impactBW ? '#ffffff' : 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const vy = H * (0.96 - u * 0.92);
        const vr = 36 + (1 - u) * 115;
        const vx = cx + Math.cos(u * 11 - t * 18 + phase) * vr;
        if (s === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.stroke();
    }

    // Luffy's ballooned Gomu Gomu no Fusen rubber silhouette launching like a corkscrew tornado!
    const ly = H * (0.84 - p * 0.56);
    const lx = cx + Math.sin(t * 22) * 16;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(Math.sin(t * 24) * 0.26);
    // Inflated round rubber torso (natural warm skin + open red vest)
    ctx.fillStyle = impactBW ? '#ffffff' : '#f6c39b';
    ctx.strokeStyle = impactBW ? '#000000' : '#3b180c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, 46, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Red vest sides + blue shorts
    if (!impactBW) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(-28, 6, 16, 40, 0.15, 0, Math.PI * 2);
      ctx.ellipse(28, 6, 16, 40, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-24, 42, 48, 18);
      // Straw hat crown
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -44, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-18, -52, 36, 6);
    }
    ctx.restore();
  } else {
    // Cut 3: 34 upward-shooting natural warm-skin rubber punches erupting vertically bottom-to-top!
    // Pure Alabasta wind + ivory-cyan shock rings (ZERO black Haki!)
    for (let r = 0; r < 6; r++) {
      const ry = H * (0.88 - ((p * 1.1 + r * 0.16) % 0.88));
      const rx = 140 + r * 32;
      ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#ffffff' : '#67e8f9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(cx, ry, rx, rx * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Shattering Alabasta desert stone slabs blasted upward & outward!
    for (let d = 0; d < 14; d++) {
      const side = d % 2 === 0 ? -1 : 1;
      const spread = 0.25 + p * 0.95;
      const dx = cx + side * (75 + ((d * 47) % 290)) * spread;
      const dy = H * (0.85 - ((p * 0.9 + d * 0.08) % 0.85));
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(t * 9 * side + d);
      ctx.fillStyle = impactBW ? '#ffffff' : d % 2 === 0 ? '#d6b384' : '#a16207';
      ctx.strokeStyle = impactBW ? '#000000' : '#451a03';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-18, -10);
      ctx.lineTo(14, -14);
      ctx.lineTo(22, 8);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    const fistCount = 34;
    for (let i = 0; i < fistCount; i++) {
      const cycle = (p * 5.2 + i * 0.123) % 1;
      const laneFrac = ((i * 0.193) % 1) - 0.5;
      const startX = cx + laneFrac * (W * 0.34);
      const startY = H + 75;
      const targetX = cx + laneFrac * (W * 0.72);
      const targetY = -45 + ((i * 37) % Math.floor(H * 0.36));
      const reach = Math.min(1, cycle * 1.38);
      const fx = startX + (targetX - startX) * reach;
      const fy = startY + (targetY - startY) * reach;
      const ang = Math.atan2(targetY - startY, targetX - startX) + Math.PI * 0.5;
      const scale = 0.19 + reach * 0.27;

      // Natural warm skin-tone stretched rubber arm shooting vertically upward
      ctx.strokeStyle = impactBW ? '#ffffff' : '#3b180c';
      ctx.lineWidth = 24 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(fx, fy);
      ctx.stroke();

      ctx.strokeStyle = impactBW ? '#000000' : '#f6c39b';
      ctx.lineWidth = 17 * scale;
      ctx.stroke();

      drawAnimeColossalFist(ctx, fx, fy, scale, false, '#67e8f9', impactBW, t + i * 0.17, ang, true, false);

      if (reach > 0.65) {
        const rp = (reach - 0.65) / 0.35;
        ctx.save();
        ctx.globalAlpha = (1 - rp) * 0.88;
        ctx.strokeStyle = impactBW ? '#ffffff' : rp < 0.5 ? '#ffffff' : '#bae6fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 26 + rp * 64, 14 + rp * 30, ang, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Twin upward-erupting foreground natural-skin fists in climax!
    const leadScale = 0.58 + p * 0.52;
    drawAnimeColossalFist(ctx, W * 0.39, H * (0.58 - p * 0.2), leadScale, false, '#67e8f9', impactBW, t, -0.14, true, false);
    drawAnimeColossalFist(ctx, W * 0.61, H * (0.52 - p * 0.2), leadScale * 1.05, false, '#ffffff', impactBW, t + 0.2, 0.14, true, false);
  }
  ctx.restore();
}

function drawPreTsRubberGatlingStorm(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  isJetGear2: boolean,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  // Enies Lobby sleek translucent white-rose vapor streaks for Gear 2 Jet Gatling (NO bulky pink fog!)
  if (isJetGear2 && !impactBW) {
    ctx.lineCap = 'round';
    for (let s = 0; s < 14; s++) {
      const sy = H * (0.08 + ((s * 0.173) % 0.84));
      const sx = ((s * 0.13 + t * 1.35) % 1.25) * W - W * 0.15;
      const streakLen = 110 + (s % 4) * 55;
      const vGrad = ctx.createLinearGradient(sx, sy, sx + streakLen, sy - 18);
      vGrad.addColorStop(0, 'rgba(255, 241, 242, 0)');
      vGrad.addColorStop(0.45, s % 2 === 0 ? 'rgba(255, 241, 242, 0.36)' : 'rgba(253, 164, 175, 0.24)');
      vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = vGrad;
      ctx.lineWidth = 3 + (s % 3) * 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + streakLen * 0.5, sy - 8 + Math.sin(t * 14 + s) * 6, sx + streakLen, sy - 18);
      ctx.stroke();
    }
  }

  // High-speed rosy-crimson skin fists punching straight forward with golden-white Mach shock-cones (ZERO black Haki!)
  const fistCount = isCut3 ? 42 : 32;
  for (let i = 0; i < fistCount; i++) {
    const speed = isJetGear2 ? 6.8 : 4.8;
    const cycle = (p * speed + i * 0.137) % 1;
    const startX = isJetGear2 ? -95 : i % 2 === 0 ? -90 : W + 90;
    const startY = isJetGear2 ? H * (0.1 + ((i * 0.217) % 0.8)) : H * (0.08 + ((i * 0.23) % 0.84));
    const targetX = isJetGear2 ? W * (0.48 + ((i * 0.163) % 0.44)) : W * (0.16 + ((i * 0.173) % 0.68));
    const targetY = isJetGear2 ? startY + (((i % 5) - 2) * 14) : H * (0.14 + ((i * 0.217) % 0.72));
    const reach = Math.min(1, cycle * 1.45);
    const fx = startX + (targetX - startX) * reach;
    const fy = startY + (targetY - startY) * reach;
    const ang = Math.atan2(targetY - startY, targetX - startX) + Math.PI * 0.5;
    const scale = (isCut3 ? 0.2 : 0.18) + reach * (isCut3 ? 0.28 : 0.22);

    // Stretching natural rosy-crimson skin-tone rubber arm (NEVER black Haki!)
    ctx.strokeStyle = impactBW ? '#ffffff' : isJetGear2 ? '#881337' : '#3b180c';
    ctx.lineWidth = 22 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    ctx.strokeStyle = impactBW ? '#000000' : isJetGear2 ? '#f6b0a6' : '#f6c39b';
    ctx.lineWidth = 15 * scale;
    ctx.stroke();

    drawAnimeColossalFist(
      ctx,
      fx,
      fy,
      scale,
      false,
      isJetGear2 ? '#fef08a' : '#bae6fd',
      impactBW,
      t + i * 0.19,
      ang,
      true,
      isJetGear2
    );

    // Crisp golden-white Mach shock-cone at punch apex!
    if (reach > 0.62) {
      const rp = (reach - 0.62) / 0.38;
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.92;
      ctx.strokeStyle = impactBW ? '#ffffff' : isJetGear2 ? (i % 2 === 0 ? '#ffffff' : '#fef08a') : '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 16 + rp * 48, 28 + rp * 64, ang - Math.PI * 0.5, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Twin foreground lead rosy-skin fists punching straight forward in Cut 3 climax!
  if (isCut3) {
    const leadScale = 0.62 + p * 0.58;
    drawAnimeColossalFist(
      ctx,
      W * 0.42,
      H * 0.52,
      leadScale,
      false,
      '#fef08a',
      impactBW,
      t,
      Math.PI * 0.44,
      true,
      isJetGear2
    );
    drawAnimeColossalFist(
      ctx,
      W * 0.66,
      H * 0.48,
      leadScale * 1.08,
      false,
      '#ffffff',
      impactBW,
      t + 0.2,
      Math.PI * 0.54,
      true,
      isJetGear2
    );
  }
  ctx.restore();
}

function drawPostTsRedHawkGatlingStorm(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  // Cut 2: Pink Gear 2 steam burst + Soru vanish afterimages
  if (!isCut3 && !impactBW) {
    for (let a = 0; a < 5; a++) {
      const ax = W * (0.12 + a * 0.19);
      const ay = H * (0.5 + (a % 2 === 0 ? -0.18 : 0.18));
      ctx.fillStyle = `rgba(251, 113, 133, ${0.18 + a * 0.06})`;
      ctx.beginPath();
      ctx.arc(ax, ay, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 36+ blazing Red Hawk flaming Armament Haki fists punching from multiple angles!
  const count = isCut3 ? 38 : 36;
  for (let i = 0; i < count; i++) {
    const cycle = (p * 5.6 + i * 0.131) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const startX = side < 0 ? -100 : W + 100;
    const startY = H * (0.06 + ((i * 0.23) % 0.88));
    const targetX = W * (0.18 + ((i * 0.19) % 0.64));
    const targetY = H * (0.14 + ((i * 0.27) % 0.72));
    const reach = Math.min(1, cycle * 1.42);
    const fx = startX + (targetX - startX) * reach;
    const fy = startY + (targetY - startY) * reach;
    const scale = (isCut3 ? 0.21 : 0.19) + reach * 0.28;
    const ang = Math.atan2(targetY - startY, targetX - startX) + Math.PI * 0.5;

    // Blazing fire stream + obsidian Haki arm
    ctx.strokeStyle = impactBW ? '#ffffff' : '#ea580c';
    ctx.lineWidth = 30 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    ctx.strokeStyle = impactBW ? '#000000' : '#18051f';
    ctx.lineWidth = 16 * scale;
    ctx.stroke();

    // Swirling flame aura around each Red Hawk fist
    if (!impactBW) {
      const fGrad = ctx.createRadialGradient(fx, fy, 4, fx, fy, 74 * scale);
      fGrad.addColorStop(0, '#fef08a');
      fGrad.addColorStop(0.5, '#f97316');
      fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(fx, fy, 74 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    drawAnimeColossalFist(ctx, fx, fy, scale, false, '#f97316', impactBW, t + i * 0.25, ang);
  }

  // Cut 3 Climax: Twin-Fist Red Hawk Fire Explosion slamming dead-center!
  if (isCut3) {
    const fireR = 130 + p * 170;
    if (!impactBW) {
      const blast = ctx.createRadialGradient(W * 0.5, H * 0.5, 16, W * 0.5, H * 0.5, fireR);
      blast.addColorStop(0, '#ffffff');
      blast.addColorStop(0.35, '#fef08a');
      blast.addColorStop(0.7, '#ea580c');
      blast.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = blast;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.5, fireR, 0, Math.PI * 2);
      ctx.fill();
    }
    const twinScale = 0.65 + p * 0.78;
    drawAnimeColossalFist(ctx, W * 0.38, H * 0.52, twinScale, false, '#fef08a', impactBW, t, -0.18);
    drawAnimeColossalFist(ctx, W * 0.62, H * 0.52, twinScale, false, '#f97316', impactBW, t + 0.3, 0.18);
  }
  ctx.restore();
}

function drawRedRocVolcanicPunch(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = isCut3 ? W * 0.5 : W * (0.36 + p * 0.16);
  const cy = isCut3 ? H * 0.52 : H * (0.64 - p * 0.14);
  ctx.save();

  if (!isCut3) {
    // Cut 2: Stretching obsidian Haki arm igniting in crimson-gold Ryuo + volcanic fire vortex!
    ctx.strokeStyle = '#18041c';
    ctx.lineWidth = 48;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, H + 30);
    ctx.quadraticCurveTo(W * 0.22, H * 0.78, cx, cy);
    ctx.stroke();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 14;
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + t * 9;
      const r = 82 + p * 48;
      ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : '#dc2626';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, r, ang, ang + 0.85);
      ctx.stroke();
    }
    drawAnimeColossalFist(ctx, cx, cy, 0.72 + p * 0.48, false, '#f97316', false, t, -0.22);
  } else {
    // Cut 3: Colossal blazing Red Roc Haki Fist rocketing forward with volcanic fire vortex!
    const vortexCount = 8;
    for (let v = 0; v < vortexCount; v++) {
      const a = (v / vortexCount) * Math.PI * 2 + t * 11;
      const vr = (95 + v * 22) * (0.65 + p * 0.9);
      ctx.strokeStyle = impactBW
        ? v % 2 === 0
          ? '#ffffff'
          : '#000000'
        : v % 3 === 0
          ? '#fef08a'
          : v % 3 === 1
            ? '#f97316'
            : '#e11d48';
      ctx.lineWidth = Math.max(4, 16 - v * 1.4);
      ctx.beginPath();
      ctx.arc(cx, cy, vr, a, a + Math.PI * 0.92);
      ctx.stroke();
    }

    const rushScale = 0.68 + p * p * 1.85;
    drawAnimeColossalFist(ctx, cx, cy, rushScale, false, '#fef08a', impactBW, t, 0.04);
  }
  ctx.restore();
}

function drawGrizzlyMagnum(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  accent: string,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  // Twin Colossal Obsidian-Crimson Armament Haki GRIZZLY MAGNUM Giant Fists!
  const leftX = isCut3 ? W * (0.18 + p * 0.19) : W * (0.12 + p * 0.12);
  const rightX = isCut3 ? W * (0.82 - p * 0.19) : W * (0.88 - p * 0.12);
  const fistY = H * 0.52;
  const gScale = isCut3 ? 0.92 + p * 0.85 : 0.72 + p * 0.32;

  for (const [gx, side] of [
    [leftX, -1],
    [rightX, 1],
  ] as const) {
    ctx.strokeStyle = impactBW ? '#ffffff' : '#16071c';
    ctx.lineWidth = 42 * (gScale * 0.75);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side < 0 ? -80 : W + 80, H * 0.82);
    ctx.quadraticCurveTo(W * (0.5 + side * 0.35), H * 0.68, gx, fistY);
    ctx.stroke();
    ctx.strokeStyle = impactBW ? '#000000' : '#e11d48';
    ctx.lineWidth = 10;
    ctx.stroke();

    drawAnimeColossalFist(ctx, gx, fistY, gScale, false, '#e11d48', impactBW, t, side * 0.24);
  }

  // Tectonic central shockwave rings as Twin Grizzly Magnum slams together!
  if (isCut3) {
    for (let r = 0; r < 4; r++) {
      const rr = (85 + r * 48) * (0.55 + p * 0.85);
      ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#fef08a' : '#e11d48';
      ctx.lineWidth = 7 - r * 1.2;
      ctx.beginPath();
      ctx.ellipse(W * 0.5, fistY, rr * 1.35, rr * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWhitebeardQuakeFractures(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  cxOverride?: number
): void {
  const cx = cxOverride ?? W * 0.5;
  const cy = H * 0.5;
  const orbR = 46 + p * 68;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, orbR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, impactBW ? '#ffffff' : '#7dd3fc');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
  ctx.fill();

  const crackRays = 14;
  ctx.save();
  ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  for (let i = 0; i < crackRays; i++) {
    const ang = (i / crackRays) * Math.PI * 2 + 0.14;
    const maxLen = (240 + (i % 3) * 110) * Math.min(1, p * 1.45);
    ctx.lineWidth = i % 2 === 0 ? 5.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 1; s <= 4; s++) {
      const dist = (maxLen * s) / 4;
      const jag = Math.sin(i * 7.1 + s * 4.3 + Math.floor(t * 2)) * 22;
      ctx.lineTo(
        cx + Math.cos(ang) * dist - Math.sin(ang) * jag,
        cy + Math.sin(ang) * dist + Math.cos(ang) * jag
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlackbeardYamiGuraEclipse(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const leftCx = isCut3 ? W * (0.34 + p * 0.12) : W * 0.27;
  const rightCx = isCut3 ? W * (0.66 - p * 0.12) : W * 0.73;
  const cy = H * 0.5;

  // LEFT HAND: Abyssal Purple-Black Yami Yami Black Hole Vortex pulling debris inward!
  const yamiR = (isCut3 ? 135 : 95) + p * 65;
  if (!impactBW) {
    const yamiGrad = ctx.createRadialGradient(leftCx, cy, 8, leftCx, cy, yamiR * 1.35);
    yamiGrad.addColorStop(0, '#020005');
    yamiGrad.addColorStop(0.45, '#3b0764');
    yamiGrad.addColorStop(0.78, '#7e22ce');
    yamiGrad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = yamiGrad;
    ctx.beginPath();
    ctx.arc(leftCx, cy, yamiR * 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let s = 0; s < 10; s++) {
    const a = (s / 10) * Math.PI * 2 - t * 6.5;
    const outerD = yamiR * (1.25 - ((p * 0.8 + s * 0.13) % 0.75));
    ctx.strokeStyle = impactBW ? '#ffffff' : s % 2 === 0 ? '#a855f7' : '#090214';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(leftCx, cy, outerD, a, a + 0.9);
    ctx.stroke();

    // Debris chunks sucked into Yami vortex
    const dx = leftCx + Math.cos(a) * outerD;
    const dy = cy + Math.sin(a) * outerD * 0.78;
    ctx.fillStyle = impactBW ? '#ffffff' : '#1e1b4b';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.fillRect(dx - 7, dy - 7, 14, 14);
    ctx.strokeRect(dx - 7, dy - 7, 14, 14);
  }

  // Center eclipse seam line in Cut 2
  if (!isCut3) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + 22, 0);
    ctx.lineTo(W * 0.5 - 22, H);
    ctx.stroke();
  }

  // RIGHT HAND: Gura Gura White Quake Sphere cracking the entire screen like shattered glass!
  drawWhitebeardQuakeFractures(ctx, W, H, isCut3 ? 0.8 + p * 0.7 : 0.45 + p * 0.45, impactBW, t, rightCx);
  ctx.restore();
}

function drawAnimePrometheus1to1(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Outer radiant golden-orange solar halo
  if (!impactBW) {
    const aura = ctx.createRadialGradient(0, 0, 26, 0, 0, 108);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    aura.addColorStop(0.55, 'rgba(249, 115, 22, 0.38)');
    aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.fill();
  }

  // CORONA LAYER 1 (Outer): 12 undulating S-curved crimson-orange solar flame tongues
  for (let i = 0; i < 12; i++) {
    const baseA = (i / 12) * Math.PI * 2 + t * 2.4;
    const sway = Math.sin(t * 14 + i * 0.95) * 0.16;
    const tipR = 84 + Math.sin(t * 16 + i * 1.4) * 8;
    ctx.save();
    ctx.rotate(baseA);
    ctx.fillStyle = impactBW ? '#ffffff' : i % 3 === 0 ? '#dc2626' : '#f97316';
    ctx.strokeStyle = impactBW ? '#000000' : '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 44);
    ctx.quadraticCurveTo(-20 + sway * 35, 66, sway * 48, tipR);
    ctx.quadraticCurveTo(20 + sway * 24, 64, 14, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // CORONA LAYER 2 (Inner): 10 counter-waving hot-yellow solar prominence tongues
  for (let i = 0; i < 10; i++) {
    const baseA = (i / 10) * Math.PI * 2 - t * 3.2 + 0.18;
    const sway = Math.cos(t * 18 - i * 1.1) * 0.14;
    const tipR = 73 + Math.cos(t * 15 + i) * 5;
    ctx.save();
    ctx.rotate(baseA);
    ctx.fillStyle = impactBW ? '#000000' : i % 2 === 0 ? '#fde047' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-11, 46);
    ctx.quadraticCurveTo(-14 + sway * 28, 60, sway * 36, tipR);
    ctx.quadraticCurveTo(14 + sway * 18, 58, 11, 46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Blazing golden-orange round Sun Core
  const sunR = 52;
  if (impactBW) {
    ctx.fillStyle = '#ffffff';
  } else {
    const sunGrad = ctx.createRadialGradient(-12, -14, 6, 0, 0, sunR);
    sunGrad.addColorStop(0, '#fef08a');
    sunGrad.addColorStop(0.45, '#ffb703');
    sunGrad.addColorStop(0.85, '#f97316');
    sunGrad.addColorStop(1, '#c2410c');
    ctx.fillStyle = sunGrad;
  }
  ctx.strokeStyle = impactBW ? '#000000' : '#431407';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 1:1 ANIME PROMETHEUS FACE: Crazed round white eyes, flame brows, crimson cheek blushes & jagged interlocking white-fang grin!
  for (const side of [-1, 1] as const) {
    const ex = side * 18;
    const ey = -11;

    // Fierce upward-swept solar flame eyebrow
    ctx.fillStyle = impactBW ? '#000000' : '#fef08a';
    ctx.strokeStyle = '#431407';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(side * 6, ey - 7);
    ctx.quadraticCurveTo(side * 18, ey - 22, side * 34, ey - 20);
    ctx.quadraticCurveTo(side * 22, ey - 11, side * 6, ey - 7);
    ctx.fill();
    ctx.stroke();

    // Wide crazed round menacing eye + pinpoint pupil
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#240502';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 11.5, 9.8, -side * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const jitterX = Math.sin(t * 36 + side) * 0.9;
    ctx.fillStyle = '#1c0402';
    ctx.beginPath();
    ctx.arc(ex - side * 1.5 + jitterX, ey + 0.5, 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Oda's signature circular crimson-red cheek blushes!
    if (!impactBW) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(side * 33, 3, 7.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Huge sinister curved dark mouth cavity + interlocking upper & lower sharp white fangs!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-31, 8);
  ctx.quadraticCurveTo(0, 17, 31, 8);
  ctx.quadraticCurveTo(22, 36, 0, 36);
  ctx.quadraticCurveTo(-22, 36, -31, 8);
  ctx.closePath();
  ctx.fillStyle = '#240502';
  ctx.fill();
  ctx.clip();

  // Upper row of sharp white-hot fangs pointing down
  ctx.fillStyle = '#fffbeb';
  for (let f = -3; f <= 3; f++) {
    const fx = f * 8.4;
    const topY = 8 + (1 - Math.pow(f / 3.5, 2)) * 4;
    ctx.beginPath();
    ctx.moveTo(fx - 4.2, topY - 2);
    ctx.lineTo(fx, topY + 13);
    ctx.lineTo(fx + 4.2, topY - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Interlocking lower row of sharp white-hot fangs pointing up
  for (let f = -3; f <= 2; f++) {
    const fx = (f + 0.5) * 8.4;
    const botY = 35 - Math.pow((f + 0.5) / 3.5, 2) * 8;
    ctx.beginPath();
    ctx.moveTo(fx - 3.8, botY + 3);
    ctx.lineTo(fx, botY - 11);
    ctx.lineTo(fx + 3.8, botY + 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp mouth ink outline
  ctx.strokeStyle = '#240502';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-31, 8);
  ctx.quadraticCurveTo(0, 17, 31, 8);
  ctx.quadraticCurveTo(22, 36, 0, 36);
  ctx.quadraticCurveTo(-22, 36, -31, 8);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawAnimeZeus1to1(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  impactBW: boolean,
  t: number,
  stormCharged = true
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Outer crackling violet-gold storm aura
  if (!impactBW && stormCharged) {
    const stormGlow = ctx.createRadialGradient(0, 4, 18, 0, 4, 102);
    stormGlow.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
    stormGlow.addColorStop(0.55, 'rgba(88, 28, 135, 0.34)');
    stormGlow.addColorStop(1, 'rgba(49, 46, 129, 0)');
    ctx.fillStyle = stormGlow;
    ctx.beginPath();
    ctx.arc(0, 4, 102, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11 Plump overlapping cumulus cloud puffs forming Zeus's iconic fluffy pillow body!
  const puffs: ReadonlyArray<readonly [number, number, number]> = [
    [-46, 8, 24],
    [46, 8, 24],
    [-30, -14, 26],
    [30, -14, 26],
    [-32, 20, 24],
    [32, 20, 24],
    [0, -22, 30],
    [-18, 2, 32],
    [18, 2, 32],
    [0, 22, 28],
    [0, 4, 36],
  ];

  // Outer cloud rim stroke pass
  ctx.fillStyle = impactBW ? '#000000' : stormCharged ? '#c084fc' : '#64748b';
  for (const [px, py, pr] of puffs) {
    const breathe = Math.sin(t * 9 + px * 0.08) * 1.6;
    ctx.beginPath();
    ctx.arc(px, py, pr + 3.5 + breathe, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner fluffy / storm-charged cloud fill pass
  for (let i = 0; i < puffs.length; i++) {
    const [px, py, pr] = puffs[i];
    const breathe = Math.sin(t * 9 + px * 0.08) * 1.6;
    if (impactBW) {
      ctx.fillStyle = '#ffffff';
    } else if (stormCharged) {
      const pGrad = ctx.createRadialGradient(px - 5, py - 6, 3, px, py, pr + 2);
      pGrad.addColorStop(0, i >= 7 ? '#4c1d95' : '#312e81');
      pGrad.addColorStop(0.65, '#1e1b4b');
      pGrad.addColorStop(1, '#0f0a24');
      ctx.fillStyle = pGrad;
    } else {
      ctx.fillStyle = i >= 7 ? '#ffffff' : '#e0e7ff';
    }
    ctx.beginPath();
    ctx.arc(px, py, pr + breathe, 0, Math.PI * 2);
    ctx.fill();
  }

  // Internal storm-cloud violet-gold lightning core pulse
  if (!impactBW && stormCharged) {
    const pulse = 0.25 + 0.35 * Math.abs(Math.sin(t * 22));
    ctx.fillStyle = `rgba(232, 121, 249, ${pulse})`;
    ctx.beginPath();
    ctx.ellipse(0, 6, 36, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ZEUS'S ICONIC TILTED BERRY-RED & WHITE STRIPED BASEBALL CAP WITH GOLDEN VISOR!
  ctx.save();
  ctx.translate(6, -38);
  ctx.rotate(-0.16);

  // Hemispherical white cap crown dome
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 4, 26, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(26, 10, -26, 10);
  ctx.closePath();
  ctx.fillStyle = impactBW ? '#ffffff' : '#f8fafc';
  ctx.fill();
  ctx.clip();

  // 3 Bold horizontal curved Berry-Red stripes across Zeus's baseball cap!
  ctx.strokeStyle = impactBW ? '#000000' : '#d61f5a';
  ctx.lineWidth = 5.2;
  for (const sy of [-15, -6, 3]) {
    ctx.beginPath();
    ctx.moveTo(-30, sy);
    ctx.quadraticCurveTo(0, sy - 3.5, 30, sy);
    ctx.stroke();
  }
  ctx.restore();

  // Cap dome dark outline + top berry cap button
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 4, 26, Math.PI, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = impactBW ? '#000000' : '#d61f5a';
  ctx.beginPath();
  ctx.ellipse(0, -23, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved Golden-Yellow front baseball visor brim!
  ctx.fillStyle = impactBW ? '#ffffff' : '#facc15';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-24, 4);
  ctx.quadraticCurveTo(6, -2, 34, 8);
  ctx.quadraticCurveTo(10, 17, -22, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden visor shade lip
  if (!impactBW) {
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 7);
    ctx.quadraticCurveTo(8, 12, 30, 8);
    ctx.stroke();
  }
  ctx.restore();

  // 1:1 ANIME ZEUS FACE: Expressive round eyes, rosy pink circular cheeks & fierce Homie grin!
  for (const side of [-1, 1] as const) {
    const ex = side * 16;
    const ey = -3;

    // Expressive round anime eye
    ctx.fillStyle = stormCharged && !impactBW ? '#fef9c3' : '#ffffff';
    ctx.strokeStyle = '#090718';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(ex, ey, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#090718';
    ctx.beginPath();
    ctx.arc(ex - side * 1.2, ey, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + side * 1.6, ey - 2.4, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Angled storm brow
    ctx.strokeStyle = stormCharged && !impactBW ? '#fde047' : '#090718';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 7, ey - 8);
    ctx.lineTo(side * 25, ey - 13);
    ctx.stroke();

    // Zeus's signature rosy-pink circular cheeks!
    if (!impactBW) {
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.ellipse(side * 31, 8, 7, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fierce/mischievous Homie mouth with corner lightning fangs
  ctx.fillStyle = impactBW ? '#000000' : '#be185d';
  ctx.strokeStyle = '#090718';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-16, 12);
  ctx.quadraticCurveTo(0, 16, 16, 12);
  ctx.quadraticCurveTo(10, 24, 0, 24);
  ctx.quadraticCurveTo(-10, 24, -16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 10 - 3, 13);
    ctx.lineTo(side * 10, 20);
    ctx.lineTo(side * 10 + 3, 13);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawBigMomAwakenedCut1Backdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  t: number
): void {
  ctx.save();
  // Split Solar-Inferno (left) & Violet-Thunderstorm (right) Yonko sky behind Big Mom's diagonal cut-in!
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#2e0b06');
  bg.addColorStop(0.48, '#260824');
  bg.addColorStop(1, '#15082e');
  ctx.fillStyle = bg;
  ctx.fillRect(-40, -40, W + 80, H + 80);

  // 1:1 Prometheus upper-left & 1:1 Storm-Charged Zeus (with berry-striped cap!) lower-right flanking the cut-in!
  drawAnimePrometheus1to1(ctx, W * (0.14 + p * 0.02), H * 0.22, 0.72, false, t);
  drawAnimeZeus1to1(ctx, W * (0.86 - p * 0.02), H * 0.78, 0.76, false, t, true);

  drawHakiLightningBolt2D(ctx, W * 0.16, H * 0.24, W * 0.48, H * 0.14, t * 16, '#fef08a', '#f97316', 4.5);
  drawHakiLightningBolt2D(ctx, W * 0.84, H * 0.76, W * 0.52, H * 0.86, t * 18 + 2.1, '#fef08a', '#a855f7', 5);
  ctx.restore();
}

function drawAwakenedBigMomSilhouetteAndCognac(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  scale: number,
  swingP: number,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(scale, scale);

  // Blazing Solar-Hair Mane streaming wildly upward like roaring soul-flames!
  for (let h = 0; h < 15; h++) {
    const frac = h / 14 - 0.5;
    const sway = Math.sin(t * 15 + h * 0.9) * 14;
    const tipX = frac * 195 + sway;
    const tipY = -148 - (1 - Math.abs(frac)) * 56 + Math.cos(t * 13 + h) * 8;
    ctx.fillStyle = impactBW
      ? '#ffffff'
      : h % 3 === 0
        ? '#ec4899'
        : h % 2 === 0
          ? '#f97316'
          : '#fde047';
    ctx.beginPath();
    ctx.moveTo(frac * 78 - 18, -32);
    ctx.quadraticCurveTo(frac * 145 + sway * 0.5, -96, tipX, tipY);
    ctx.quadraticCurveTo(frac * 125 - sway * 0.4, -84, frac * 78 + 18, -32);
    ctx.closePath();
    ctx.fill();
  }

  // Colossal Yonko Empress Silhouette (5.65m imposing shoulders & robes + crimson-gold Conqueror rim)
  ctx.fillStyle = impactBW ? '#000000' : '#16051a';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#f97316';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-118, 128);
  ctx.quadraticCurveTo(-112, -16, -68, -42);
  ctx.quadraticCurveTo(0, -78, 68, -42);
  ctx.quadraticCurveTo(112, -16, 118, 128);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing fierce Yonko eyes & manic Empress grin
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(side * 20, -34, 10, 5.5, -side * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Colossal Flaming-Lightning COGNAC-NAPOLEON Greatsword swinging diagonally!
  const swordAngle = -1.18 + swingP * 1.48;
  ctx.save();
  ctx.translate(42, -8);
  ctx.rotate(swordAngle);

  // Blazing Prometheus fire + Zeus lightning aura sheath along Cognac blade
  if (!impactBW) {
    const bladeGlow = ctx.createLinearGradient(0, 0, 235, 0);
    bladeGlow.addColorStop(0, '#ec4899');
    bladeGlow.addColorStop(0.5, '#f97316');
    bladeGlow.addColorStop(1, '#a855f7');
    ctx.fillStyle = bladeGlow;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(12, -24);
    ctx.quadraticCurveTo(140, -44, 248, 0);
    ctx.quadraticCurveTo(140, 34, 12, 24);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Giant curved Napoleon saber blade
  ctx.fillStyle = impactBW ? '#ffffff' : '#fdf2f8';
  ctx.strokeStyle = impactBW ? '#000000' : '#e11d48';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, -13);
  ctx.quadraticCurveTo(145, -28, 232, 0);
  ctx.quadraticCurveTo(142, 16, 16, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pink-and-black Bicorne Hat Hilt of Napoleon
  ctx.fillStyle = impactBW ? '#000000' : '#0f172a';
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-8, -32, 24, 64, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawBigMomMaserMisery(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const cx = W * 0.5;
  const cy = H * 0.52;

  if (!isCut3) {
    // =========================================================================
    // CUT 2: AWAKENED BIG MOM BLAZING SOLAR-HAIR SILHOUETTE + 1:1 PROMETHEUS & ZEUS
    //        LAUNCHING MASSIVE FLYING CRIMSON-GOLD-VIOLET SOVEREIGN SWORD SLASH WAVE!
    // =========================================================================
    const bmX = W * 0.28;
    const bmY = H * 0.66;

    // Awakened Big Mom swinging colossal flaming-lightning Cognac-Napoleon!
    drawAwakenedBigMomSilhouetteAndCognac(ctx, bmX, bmY, 0.94, p, impactBW, t);

    // Flanked by 1:1 Anime Prometheus (left) & 1:1 Storm-Charged Anime Zeus with berry-striped cap (upper-mid)!
    const promX = W * 0.11;
    const promY = H * 0.31;
    const zeusX = W * 0.45;
    const zeusY = H * 0.23;
    drawAnimePrometheus1to1(ctx, promX, promY, 0.88, impactBW, t);
    drawAnimeZeus1to1(ctx, zeusX, zeusY, 0.92, impactBW, t, true);

    // Massive Long-Range Flying Crimson-Gold-Violet SOVEREIGN SWORD SLASH WAVE tearing diagonally across space!
    const slashX = W * (0.44 + p * 0.48);
    const slashY = H * (0.54 - p * 0.06);
    const slashScale = 0.82 + p * 0.52;

    // Trailing Prometheus flame stream & Zeus purple-gold lightning feeding the flying slash wave
    drawHakiLightningBolt2D(ctx, promX + 36, promY + 12, slashX, slashY + 24, t * 16, '#fef08a', '#f97316', 5);
    drawHakiLightningBolt2D(ctx, zeusX + 24, zeusY + 22, slashX, slashY - 28, t * 19 + 1.7, '#fef08a', '#a855f7', 5.5);
    drawHakiLightningBolt2D(ctx, bmX + 55, bmY - 18, slashX + 45, slashY, t * 21 + 3.4, '#09020c', '#e11d48', 5.5);

    ctx.save();
    ctx.translate(slashX, slashY);
    ctx.rotate(-0.24);
    ctx.scale(slashScale, slashScale);

    // Outer violet-crimson Conqueror & Zeus storm crescent wake
    ctx.fillStyle = impactBW ? '#ffffff' : '#a855f7';
    ctx.beginPath();
    ctx.moveTo(-78, -148);
    ctx.quadraticCurveTo(128, -24, -78, 148);
    ctx.quadraticCurveTo(42, -16, -78, -148);
    ctx.fill();

    // Mid blazing crimson-solar Prometheus flame crescent
    ctx.fillStyle = impactBW ? '#000000' : '#e11d48';
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-58, -134);
    ctx.quadraticCurveTo(108, -18, -58, 134);
    ctx.quadraticCurveTo(28, -14, -58, -134);
    ctx.fill();
    ctx.stroke();

    // Razor blinding white-gold Sovereign Slash edge
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(-36, -112);
    ctx.quadraticCurveTo(86, -12, -36, 112);
    ctx.quadraticCurveTo(24, -10, -36, -112);
    ctx.fill();

    // Swirling Prometheus flame wisps & Zeus lightning arcs wrapped around the flying crescent!
    for (let w = -2; w <= 2; w++) {
      const wy = w * 46;
      ctx.strokeStyle = w % 2 === 0 ? '#fde047' : '#e879f9';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(10, wy, 36, -0.7, 1.1);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // =========================================================================
    // CUT 3: HORIZON-SPLITTING SOVEREIGN SLASH SHOCKWAVE + DUAL SOLAR INFERNO & SKY-THUNDER PILLARS!
    // =========================================================================
    // 1. Dual Towering Cataclysm Pillars: Left Solar Inferno Pillar (Prometheus) & Right Sky-Thunder Pillar (Zeus)!
    const leftPillarX = W * 0.24;
    const rightPillarX = W * 0.76;
    const pillarW = 76 + p * 62;

    if (!impactBW) {
      // Left Prometheus Solar Inferno Pillar
      const fireCol = ctx.createLinearGradient(leftPillarX - pillarW, 0, leftPillarX + pillarW, 0);
      fireCol.addColorStop(0, 'rgba(234, 88, 12, 0)');
      fireCol.addColorStop(0.28, '#ea580c');
      fireCol.addColorStop(0.5, '#fef08a');
      fireCol.addColorStop(0.72, '#dc2626');
      fireCol.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fireCol;
      ctx.fillRect(leftPillarX - pillarW, 0, pillarW * 2, H);

      // Right Zeus Sky-Thunder Pillar
      const thunderCol = ctx.createLinearGradient(rightPillarX - pillarW, 0, rightPillarX + pillarW, 0);
      thunderCol.addColorStop(0, 'rgba(147, 51, 234, 0)');
      thunderCol.addColorStop(0.28, '#7e22ce');
      thunderCol.addColorStop(0.5, '#ffffff');
      thunderCol.addColorStop(0.72, '#c084fc');
      thunderCol.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = thunderCol;
      ctx.fillRect(rightPillarX - pillarW, 0, pillarW * 2, H);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(leftPillarX - pillarW * 0.55, 0, pillarW * 1.1, H);
      ctx.fillRect(rightPillarX - pillarW * 0.55, 0, pillarW * 1.1, H);
    }

    // Crashing vertical thunderbolts & spiraling flame rings on the dual pillars
    drawHakiLightningBolt2D(ctx, rightPillarX, 0, rightPillarX, H, t * 24, '#ffffff', '#a855f7', 7.5);
    drawHakiLightningBolt2D(ctx, leftPillarX, H, leftPillarX, 0, t * 20 + 1.5, '#fef08a', '#f97316', 6.5);

    // 2. Full-Screen Horizon-Splitting Crimson-Gold-Violet SOVEREIGN SLASH Shockwave!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.18);
    const slashHalfW = W * 0.66;
    const slashThick = 46 + p * 68;

    ctx.fillStyle = impactBW ? '#ffffff' : '#a855f7';
    ctx.beginPath();
    ctx.moveTo(-slashHalfW, 0);
    ctx.quadraticCurveTo(0, -slashThick * 1.25, slashHalfW, 0);
    ctx.quadraticCurveTo(0, slashThick * 1.25, -slashHalfW, 0);
    ctx.fill();

    ctx.fillStyle = impactBW ? '#000000' : '#e11d48';
    ctx.beginPath();
    ctx.moveTo(-slashHalfW * 0.96, 0);
    ctx.quadraticCurveTo(0, -slashThick * 0.82, slashHalfW * 0.96, 0);
    ctx.quadraticCurveTo(0, slashThick * 0.82, -slashHalfW * 0.96, 0);
    ctx.fill();

    ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-slashHalfW * 0.92, 0);
    ctx.quadraticCurveTo(0, -slashThick * 0.34, slashHalfW * 0.92, 0);
    ctx.quadraticCurveTo(0, slashThick * 0.34, -slashHalfW * 0.92, 0);
    ctx.fill();
    ctx.restore();

    // Expanding Sovereign shockwave rings
    for (let r = 0; r < 5; r++) {
      const sr = (85 + r * 62) * (0.55 + p * 0.92);
      ctx.strokeStyle = impactBW
        ? r % 2 === 0
          ? '#ffffff'
          : '#000000'
        : r % 3 === 0
          ? '#fef08a'
          : r % 3 === 1
            ? '#f97316'
            : '#c084fc';
      ctx.lineWidth = Math.max(2.5, 7.5 - r * 1.1);
      ctx.beginPath();
      ctx.ellipse(cx, cy, sr * 1.45, sr * 0.58, -0.18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 1:1 Prometheus & 1:1 Zeus roaring atop their cataclysm pillars!
    drawAnimePrometheus1to1(ctx, W * 0.14, H * 0.25, 0.82, impactBW, t);
    drawAnimeZeus1to1(ctx, W * 0.86, H * 0.25, 0.85, impactBW, t, true);

    // Bold Anime Kanji FX Strokes: 覇海!! (Hakai / Ocean Sovereignty) & 威国!! (Ikoku Sovereignty)
    drawMangaImpactCallout(ctx, '覇海!!', W * 0.25, H * 0.78, 0.82, '#f97316', impactBW, false, -0.12);
    drawMangaImpactCallout(ctx, '威国!!', W * 0.75, H * 0.78, 0.82, '#a855f7', impactBW, false, 0.1);
  }

  ctx.restore();
}

function drawAceDaiEnkaiEntei(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const cx = W * 0.5;
  if (!isCut3) {
    // Cut 2: Spiraling Dai Enkai flame emperor cyclone + Ace raising one hand beneath a colossal Miniature Sun (ENTEI)!
    for (let r = 0; r < 5; r++) {
      const rw = 140 + r * 58 + Math.sin(t * 14 + r) * 12;
      ctx.strokeStyle = r % 2 === 0 ? '#ea580c' : '#fde047';
      ctx.lineWidth = 6 - r * 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, H * 0.88, rw, rw * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const pillarW = 92 + Math.sin(t * 20) * 12;
    const pGrad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
    pGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
    pGrad.addColorStop(0.32, 'rgba(234, 88, 12, 0.72)');
    pGrad.addColorStop(0.5, 'rgba(254, 240, 138, 0.9)');
    pGrad.addColorStop(0.68, 'rgba(234, 88, 12, 0.72)');
    pGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(cx - pillarW, H * 0.24, pillarW * 2, H * 0.76);

    // Ace's silhouette at the base raising his right hand skyward to support the Miniature Sun!
    ctx.fillStyle = '#1c0703';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, H);
    ctx.lineTo(cx - 16, H * 0.78);
    ctx.lineTo(cx + 8, H * 0.64); // raised arm supporting Entei
    ctx.lineTo(cx + 16, H * 0.78);
    ctx.lineTo(cx + 24, H);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Colossal Miniature Sun ENTEI expanding to eclipse the upper sky!
    const sunY = H * 0.24;
    const sunR = 76 + p * 84;
    const sunGrad = ctx.createRadialGradient(cx, sunY, 10, cx, sunY, sunR * 1.45);
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.38, '#fef08a');
    sunGrad.addColorStop(0.72, '#f97316');
    sunGrad.addColorStop(0.9, '#dc2626');
    sunGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, sunY, sunR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Solar prominence loops arcing around Entei
    for (let f = 0; f < 10; f++) {
      const a = (f / 10) * Math.PI * 2 + t * 3.5;
      ctx.strokeStyle = f % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * sunR * 0.88, sunY + Math.sin(a) * sunR * 0.88, 22 + (f % 3) * 8, a - 1.1, a + 1.1);
      ctx.stroke();
    }
  } else {
    // Cut 3: Gargantuan Miniature Sun ENTEI plunging down & detonating across the entire widescreen horizon!
    const sx = W * (0.42 + p * 0.12);
    const sy = H * (0.22 + p * 0.32);
    const sunR = 135 + p * 210;
    if (!impactBW) {
      const sunGrad = ctx.createRadialGradient(sx, sy, 22, sx, sy, sunR * 1.3);
      sunGrad.addColorStop(0, '#ffffff');
      sunGrad.addColorStop(0.36, '#fef08a');
      sunGrad.addColorStop(0.68, '#f97316');
      sunGrad.addColorStop(0.88, '#b91c1c');
      sunGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, sunR * 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(sx, sy, sunR * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Roaring solar prominence flame rings & corona flares
    for (let r = 0; r < 6; r++) {
      ctx.strokeStyle = impactBW ? '#000000' : r % 2 === 0 ? '#ffffff' : '#fde047';
      ctx.lineWidth = Math.max(2.5, 7.5 - r);
      ctx.beginPath();
      ctx.arc(sx, sy, sunR * (0.48 + r * 0.15), t * 6 + r, t * 6 + r + Math.PI * 1.42);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawKatakuriZangiriMogura(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const wheelX = isCut3 ? W * 0.5 : W * (0.18 + p * 0.58);
  const wheelY = H * 0.5;
  const wheelR = isCut3 ? 98 + p * 64 : 78;

  // Spinning Spiked Mochi Donut Wheel (Zangiri Mochi!)
  ctx.save();
  ctx.translate(wheelX, wheelY);
  ctx.rotate(t * 22);
  ctx.strokeStyle = impactBW ? '#ffffff' : '#be185d';
  ctx.lineWidth = 32;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = impactBW ? '#000000' : '#fdf2f8';
  ctx.lineWidth = 14;
  ctx.stroke();

  for (let sp = 0; sp < 12; sp++) {
    const a = (sp / 12) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = impactBW ? '#ffffff' : sp % 2 === 0 ? '#1f0924' : '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(-12, -wheelR - 10);
    ctx.lineTo(0, -wheelR - 44);
    ctx.lineTo(12, -wheelR - 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Mogura Conqueror Haki Trident Thrust Barrage!
  const thrusts = isCut3 ? 9 : 4;
  for (let i = 0; i < thrusts; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cyc = (p * 4.2 + i * 0.21) % 1;
    const sx = side < 0 ? -60 : W + 60;
    const sy = H * (0.15 + ((i * 0.23) % 0.7));
    const ex = sx + (W * 0.5 - sx) * Math.min(1, cyc * 1.4);
    const ey = sy + (H * 0.5 - sy) * Math.min(1, cyc * 1.4);
    const ang = Math.atan2(ey - sy, ex - sx);

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.strokeStyle = impactBW ? '#ffffff' : '#e11d48';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-180, 0);
    ctx.lineTo(0, 0);
    // 3 Mogura trident prongs
    for (const py of [-16, 0, 16]) {
      ctx.moveTo(-28, py);
      ctx.lineTo(24, py * 0.35);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFujitoraGravityMeteor(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean,
  isCosmicTengai = false
): void {
  ctx.save();
  // Deep outer-space starry rift opening overhead as Zushi-Zushi gravity tears open the clouds!
  if (!impactBW) {
    const spaceGrad = ctx.createLinearGradient(0, 0, 0, H * 0.65);
    spaceGrad.addColorStop(0, '#040210');
    spaceGrad.addColorStop(0.6, 'rgba(29, 10, 58, 0.72)');
    spaceGrad.addColorStop(1, 'rgba(15, 7, 32, 0)');
    ctx.fillStyle = spaceGrad;
    ctx.fillRect(0, 0, W, H * 0.65);

    for (let s = 0; s < 20; s++) {
      const sx = ((s * 83 + 29) % 920) + 20;
      const sy = ((s * 41 + 11) % 155) + 10;
      ctx.fillStyle = s % 3 === 0 ? '#e9d5ff' : '#ffffff';
      ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 8 + s));
      ctx.beginPath();
      ctx.arc(sx, sy, s % 4 === 0 ? 2.2 : 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Downward crushing purple concentric Zushi-Zushi gravity distortion waves!
  for (let r = 0; r < 6; r++) {
    const dropY = ((t * 230 + r * 52) % (H + 40)) - 20;
    const rw = (isCosmicTengai ? 240 : 185) + r * 58;
    ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#a855f7' : '#e9d5ff';
    ctx.lineWidth = 5.2 - r * 0.55;
    ctx.beginPath();
    ctx.ellipse(W * 0.5, dropY, rw, 28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Colossal Burning Cosmic Tengai Shinsei Meteor falling from outer space!
  const prog = isCut3 ? 0.38 + p * 0.62 : 0.08 + p * 0.36;
  const mx = isCosmicTengai ? W * (0.28 + prog * 0.32) : -60 + prog * (W * 0.74);
  const my = -65 + prog * (H * 0.84);
  const mr = (isCosmicTengai ? 96 : 68) + (isCut3 ? p * 68 : p * 28);

  // Roaring atmospheric re-entry plasma wake
  if (!impactBW) {
    const tailX = mx - (isCosmicTengai ? 210 : 280);
    const tailY = my - 190;
    const tailGrad = ctx.createLinearGradient(tailX, tailY, mx, my);
    tailGrad.addColorStop(0, 'rgba(126, 34, 206, 0)');
    tailGrad.addColorStop(0.42, '#7e22ce');
    tailGrad.addColorStop(0.75, '#f97316');
    tailGrad.addColorStop(1, '#fef08a');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = mr * 1.55;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(mx, my);
    ctx.stroke();
  }

  // Atmospheric bow-shock Mach cone in front of falling meteor
  ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(mx + 10, my + 12, mr * 1.18, -0.35, Math.PI * 0.88);
  ctx.stroke();

  // Cratered molten space meteor core + glowing magma veins
  ctx.fillStyle = impactBW ? '#ffffff' : '#2e1008';
  ctx.strokeStyle = impactBW ? '#000000' : '#fde047';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!impactBW) {
    for (let c = 0; c < 4; c++) {
      const ca = c * 1.6 + 0.4;
      ctx.fillStyle = c % 2 === 0 ? '#ea580c' : '#7c2d12';
      ctx.beginPath();
      ctx.arc(mx + Math.cos(ca) * mr * 0.44, my + Math.sin(ca) * mr * 0.44, mr * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Orbital purple gravitational rings locked around the space meteor
  for (let g = 0; g < (isCosmicTengai ? 3 : 2); g++) {
    ctx.strokeStyle = impactBW ? '#ffffff' : g % 2 === 0 ? '#c084fc' : '#facc15';
    ctx.lineWidth = 4.5 - g;
    ctx.beginPath();
    ctx.ellipse(mx, my, mr * (1.42 + g * 0.24), mr * (0.52 + g * 0.08), -0.32 + g * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cut 3 horizon impact dome & levitating gravity rubble
  if (isCut3 && p > 0.35) {
    const ip = (p - 0.35) / 0.65;
    ctx.strokeStyle = impactBW ? '#ffffff' : '#e879f9';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(mx + 24, H * 0.86, 140 + ip * 320, 34 + ip * 64, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSengokuBuddhaShockwave(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.52;
  ctx.save();

  // Radiant 24K Golden Dharma Lotus Halo
  const petals = 12;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + t * 1.8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? 'rgba(250, 204, 21, 0.45)' : 'rgba(254, 240, 138, 0.65)';
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.quadraticCurveTo(32, -145, 0, -210 - (isCut3 ? p * 90 : 0));
    ctx.quadraticCurveTo(-32, -145, 0, -40);
    ctx.fill();
    ctx.restore();
  }

  // Concentric Golden Dharma Shockwave Rings
  const rings = isCut3 ? 6 : 3;
  for (let r = 0; r < rings; r++) {
    const rad = (62 + r * 44) * (isCut3 ? 0.65 + p * 0.95 : 0.5 + p * 0.45);
    ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#fef08a' : '#f59e0b';
    ctx.lineWidth = Math.max(2.5, 8 - r);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sculpted 24K Golden Daibutsu Open Palm striking forward!
  const pScale = isCut3 ? 0.85 + p * 0.72 : 0.62 + p * 0.25;
  ctx.save();
  ctx.translate(cx, cy + 12);
  ctx.scale(pScale, pScale);
  const palmGrad = ctx.createRadialGradient(0, -10, 8, 0, 0, 95);
  palmGrad.addColorStop(0, '#ffffff');
  palmGrad.addColorStop(0.45, '#fef08a');
  palmGrad.addColorStop(0.85, '#eab308');
  palmGrad.addColorStop(1, '#854d0e');
  ctx.fillStyle = impactBW ? '#ffffff' : palmGrad;
  ctx.strokeStyle = impactBW ? '#000000' : '#713f12';
  ctx.lineWidth = 5;

  // 5 upright Buddha fingers + palm pad
  const fingerOffsets = [
    [-46, -92, 20, 68],
    [-22, -110, 20, 82],
    [2, -116, 20, 88],
    [26, -106, 20, 78],
  ] as const;
  for (const [fx, fy, fw, fh] of fingerOffsets) {
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 10);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.roundRect(-52, -42, 104, 96, 28);
  ctx.fill();
  ctx.stroke();
  // Dharma palm spiral emblem
  ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 6, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawLokiRagnirVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'base' | 'unchained' | 'hybrid',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = isCut3 ? H * (0.24 + p * 0.34) : H * (0.48 - p * 0.18);
  ctx.save();

  if (mode === 'hybrid') {
    // Form 2 (`loki_hybrid_storm`): Tripo Hybrid Zoan Níðhöggr Loki — sweeping bat-dragon wings,
    // spiky pitch-black dragon mane, dark masked horned helmet (left horn bandaged), glowing golden slit eyes & clawed Dragon Gauntlet storm!
    const wingSpread = isCut3 ? 0.96 + p * 0.26 : 0.76 + p * 0.16;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * 52, H * 0.5);
      ctx.scale(side * wingSpread, wingSpread);
      ctx.fillStyle = impactBW ? '#000000' : '#09090f';
      ctx.strokeStyle = impactBW ? '#ffffff' : '#a855f7';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.quadraticCurveTo(135, -118, 326, -96);
      ctx.quadraticCurveTo(265, -24, 294, 22);
      ctx.quadraticCurveTo(182, 10, 186, 68);
      ctx.quadraticCurveTo(96, 38, 0, 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Articulated bat-wing finger bones
      ctx.strokeStyle = impactBW ? '#ffffff' : '#3b0764';
      ctx.lineWidth = 2.6;
      for (const [vx, vy] of [
        [302, -82],
        [274, 14],
        [176, 56],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(16, -6);
        ctx.lineTo(vx, vy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Bristling Spiky Pitch-Black Níðhöggr Dragon Mane radiating behind Hybrid Loki's head & shoulders!
    ctx.save();
    ctx.fillStyle = impactBW ? '#000000' : '#05050a';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#7e22ce';
    ctx.lineWidth = 2.6;
    for (let s = -6; s <= 6; s++) {
      const ang = (s / 6) * 1.18;
      const bx = cx + Math.sin(ang) * 86;
      const by = H * 0.35 - Math.cos(ang) * 32;
      const spikeLen = 44 + ((Math.abs(s) * 7) % 22);
      ctx.beginPath();
      ctx.moveTo(bx - 14, by + 16);
      ctx.lineTo(
        bx + Math.sin(ang) * (spikeLen + Math.sin(t * 14 + s) * 5),
        by - Math.cos(ang) * spikeLen - 14
      );
      ctx.lineTo(bx + 14, by + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Dark Masked Horned Jotun-Dragon Helmet & Scaled Jaw Silhouette
    ctx.save();
    ctx.translate(cx, H * 0.34);
    ctx.fillStyle = impactBW ? '#000000' : '#0f0e17';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-52, -26);
    ctx.lineTo(0, -48);
    ctx.lineTo(52, -26);
    ctx.lineTo(44, 34);
    ctx.lineTo(0, 52);
    ctx.lineTo(-44, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Masked nasal guard & jagged dragon-giant fangs
    ctx.fillStyle = impactBW ? '#ffffff' : '#1e1b2e';
    ctx.beginPath();
    ctx.moveTo(-48, -18);
    ctx.lineTo(0, -34);
    ctx.lineTo(48, -18);
    ctx.lineTo(38, 12);
    ctx.lineTo(0, 22);
    ctx.lineTo(-38, 12);
    ctx.closePath();
    ctx.fill();
    for (let f = -2; f <= 2; f++) {
      if (f === 0) continue;
      const fx = f * 12;
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.moveTo(fx - 4, 28);
      ctx.lineTo(fx, 41);
      ctx.lineTo(fx + 4, 28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Twin Curved Ancient Jotun-Dragon Horns (left horn wrapped in white bandages!)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * 44, H * 0.28);
      ctx.fillStyle = impactBW ? '#000000' : '#18181b';
      ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.quadraticCurveTo(side * 68, -24, side * 106, -88);
      ctx.quadraticCurveTo(side * 48, -48, -side * 10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (side === -1) {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        for (let w = 0; w < 3; w++) {
          const u = 0.26 + w * 0.18;
          ctx.beginPath();
          ctx.moveTo(side * 58 * u - 9, -15 - 54 * u - 5);
          ctx.lineTo(side * 58 * u + 9, -15 - 54 * u + 5);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Glowing Golden Slit Dragon Eyes + Trailing Golden Eye-Fire Wisps!
    for (const side of [-1, 1]) {
      const ex = cx + side * 24;
      const ey = H * 0.335;
      if (!impactBW) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
        ctx.beginPath();
        ctx.moveTo(ex, ey - 8);
        ctx.quadraticCurveTo(ex + side * 32, ey - 26, ex + side * 58, ey - 36);
        ctx.quadraticCurveTo(ex + side * 24, ey - 2, ex, ey + 6);
        ctx.fill();
      }
      ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 14, 6.5, side * -0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(ex - 1.8, ey - 5.5, 3.6, 11);
    }

    // Clawed Hybrid Dragon Gauntlet Triple-Talon Black-Flame & Gold X-Cleave across the frame!
    const slashReach = isCut3 ? 495 : 220 + p * 235;
    for (const ang of [-0.46, 0.46]) {
      for (const talonOffset of [-18, 0, 18]) {
        ctx.save();
        ctx.translate(cx, H * 0.54 + talonOffset);
        ctx.rotate(ang);
        ctx.fillStyle = impactBW ? '#ffffff' : '#09090b';
        ctx.strokeStyle =
          impactBW ? '#000000' : talonOffset === 0 ? '#facc15' : '#a855f7';
        ctx.lineWidth = talonOffset === 0 ? 4 : 2.6;
        const thick = talonOffset === 0 ? 22 : 11;
        ctx.beginPath();
        ctx.moveTo(-slashReach, 0);
        ctx.quadraticCurveTo(0, -thick, slashReach, 0);
        ctx.quadraticCurveTo(0, thick, -slashReach, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + t * 9;
      drawHakiLightningBolt2D(
        ctx,
        cx,
        H * 0.52,
        cx + Math.cos(a) * 410,
        H * 0.52 + Math.sin(a) * 185,
        t * 17 + b,
        '#09090b',
        b % 2 === 0 ? '#facc15' : '#a855f7',
        6
      );
    }
    ctx.restore();
    return;
  }

  // Form 0 ('base': Blindfolded Cursed Prince Loki + Ragnir) vs Form 1 ('unchained': Uncovered Wild Grinning Eyes + Shattered Seastone Chains + Blazing Crimson-Black Ragnir Haki Lightning!)
  const isUnchained = mode === 'unchained';
  if (isUnchained) {
    // Swirling Crimson-Gold Conqueror Maelstrom Rings + Flying Shattered Seastone Chain Links!
    for (let r = 0; r < 5; r++) {
      const rr = (74 + r * 44) * (isCut3 ? 0.74 + p * 0.86 : 0.66 + p * 0.36);
      ctx.strokeStyle =
        impactBW ? '#ffffff' : r % 2 === 0 ? '#dc2626' : '#facc15';
      ctx.lineWidth = 6.5 - r * 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, H * 0.54, rr * 1.42, rr * 0.62, t * 4.2 + r * 0.4, 0, Math.PI * 1.68);
      ctx.stroke();
    }
    for (let cIdx = 0; cIdx < 10; cIdx++) {
      const a = (cIdx / 10) * Math.PI * 2 + t * 3.8;
      const dist = 105 + p * (isCut3 ? 225 : 135);
      const lx = cx + Math.cos(a) * dist;
      const ly = H * 0.5 + Math.sin(a) * dist * 0.56;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(a + t * 9.5);
      ctx.strokeStyle = impactBW ? '#ffffff' : '#cbd5e1';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(7, -7);
      ctx.moveTo(13, -2);
      ctx.lineTo(13, 7);
      ctx.lineTo(-13, 7);
      ctx.lineTo(-13, -3);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Form 0: Deep Purple-Black Elbaf Curse Rune Circle & Heavy Crossed Seastone Chains
    ctx.save();
    ctx.translate(cx, H * 0.58);
    ctx.scale(1.48, 0.52);
    ctx.rotate(t * 2.4);
    ctx.strokeStyle = impactBW ? '#ffffff' : '#7e22ce';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(0, 0, 158 + (isCut3 ? p * 85 : 0), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = impactBW ? '#ffffff' : '#94a3b8';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, 126 + (isCut3 ? p * 70 : 0), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Towering Ancient Giant Prince Loki Silhouette Bust (Horned Viking Helmet + Blindfold in 'base' vs Uncovered Wild Grinning Eyes in 'unchained'!)
  const bustY = H * 0.34;
  ctx.save();
  ctx.translate(cx, bustY);

  // Flowing Wild Magenta-Pink Elbaf Hair Locks & Wolf-Fur Royal Cloak Shoulders
  ctx.fillStyle = impactBW ? '#000000' : isUnchained ? '#be185d' : '#9d174d';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#f472b6';
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    for (let hIdx = 0; hIdx < 4; hIdx++) {
      const spreadX = side * (46 + hIdx * 22);
      const wave = Math.sin(t * (isUnchained ? 14 : 8) + hIdx) * 8;
      ctx.beginPath();
      ctx.moveTo(side * 28, -18 + hIdx * 8);
      ctx.quadraticCurveTo(
        spreadX + side * 24,
        4 + hIdx * 10 + (isUnchained ? -18 : 6),
        spreadX + side * 38 + wave,
        52 + hIdx * 12 + (isUnchained ? -16 : 8)
      );
      ctx.quadraticCurveTo(spreadX, 42 + hIdx * 8, side * 22, 16 + hIdx * 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Wolf-fur mantle & royal Elbaf cloak collar
  ctx.fillStyle = impactBW ? '#000000' : '#3b0764';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#cbd5e1';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-116, 76);
  ctx.quadraticCurveTo(-76, 30, -38, 36);
  ctx.lineTo(38, 36);
  ctx.quadraticCurveTo(76, 30, 116, 76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sculpted Jotun Face & Savage Fanged Grin
  ctx.fillStyle = impactBW ? '#ffffff' : '#d69470';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, -22);
  ctx.lineTo(40, -22);
  ctx.lineTo(34, 28);
  ctx.lineTo(0, 44);
  ctx.lineTo(-34, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide Savage Fanged Elbaf Grin (`Nyahahaha!`) + Pointed Chin Stubble
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-24, 15);
  ctx.quadraticCurveTo(0, 32, 24, 15);
  ctx.quadraticCurveTo(0, 22, -24, 15);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  for (let f = -3; f <= 3; f++) {
    const fx = f * 6.2;
    ctx.beginPath();
    ctx.moveTo(fx - 2.6, 17);
    ctx.lineTo(fx, 25);
    ctx.lineTo(fx + 2.6, 17);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(-8, 36);
  ctx.lineTo(8, 36);
  ctx.lineTo(0, 45);
  ctx.closePath();
  ctx.fill();

  if (!isUnchained) {
    // FORM 0 (`loki_ragnir_base`): ICONIC LAYERED WHITE X-CRISSCROSS CLOTH BLINDFOLD (`bịt mắt`) under Horned Helmet!
    for (const tailSide of [-1, 1]) {
      const flutter = Math.sin(t * 11 + tailSide) * 7;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tailSide * 40, -10);
      ctx.quadraticCurveTo(tailSide * 74, -18 + flutter, tailSide * 102, -4 + flutter);
      ctx.lineTo(tailSide * 92, 10 + flutter);
      ctx.quadraticCurveTo(tailSide * 66, -2 + flutter, tailSide * 38, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Main wrapped white linen blindfold band across both eyes
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-43, -16, 86, 25, 6);
    ctx.fill();
    ctx.stroke();

    // Layered X-crisscross cloth bandage straps & fold seams (`bịt mắt chữ X`)
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-40, -14);
    ctx.lineTo(40, 7);
    ctx.moveTo(-40, 7);
    ctx.lineTo(40, -14);
    ctx.moveTo(-28, -15);
    ctx.lineTo(10, 8);
    ctx.moveTo(28, -15);
    ctx.lineTo(-10, 8);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-38, -4);
    ctx.lineTo(38, -4);
    ctx.stroke();
  } else {
    // FORM 1 (`loki_ragnir_unchained`): Snapped Blindfold Scraps Flying Away + UNCOVERED WILD GRINNING EYES!
    for (const side of [-1, 1]) {
      const flyDist = 56 + p * 54;
      ctx.save();
      ctx.translate(side * flyDist, -18 - p * 16);
      ctx.rotate(side * (0.4 + t * 5));
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.fillRect(-16, -5, 32, 10);
      ctx.strokeRect(-16, -5, 32, 10);
      ctx.restore();

      // Uncovered Wild Manic Grinning Eyes (crimson-gold predator irises + dilated pinpoint pupils!)
      const ex = side * 17;
      const ey = -4;
      ctx.fillStyle = '#fff1f2';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 11.5, 6.8, side * -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = impactBW ? '#000000' : '#dc2626';
      ctx.beginPath();
      ctx.arc(ex, ey, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = impactBW ? '#ffffff' : '#facc15';
      ctx.beginPath();
      ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Fierce angled Jotun eyebrows
      ctx.strokeStyle = '#831843';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(ex - side * 12, ey - 6);
      ctx.lineTo(ex + side * 11, ey - 11);
      ctx.stroke();
    }
  }

  // Dark Forged Iron Viking Horned Helmet + Twin Sweeping Curved Horns (Left Horn Wrapped in White Bandages!)
  ctx.fillStyle = impactBW ? '#000000' : '#18181b';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#eab308';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -16, 44, Math.PI, 0);
  ctx.lineTo(46, -12);
  ctx.lineTo(4, -6);
  ctx.lineTo(0, 2);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-46, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 40, -24);
    ctx.fillStyle = impactBW ? '#000000' : '#0f172a';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#eab308';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.quadraticCurveTo(side * 64, -22, side * 98, -82);
    ctx.quadraticCurveTo(side * 46, -46, -side * 10, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (side === -1) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (let w = 0; w < 3; w++) {
        const u = 0.28 + w * 0.17;
        ctx.beginPath();
        ctx.moveTo(side * 54 * u - 8, -14 - 50 * u - 4);
        ctx.lineTo(side * 54 * u + 8, -14 - 50 * u + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // Colossal RAGNIR Ancient Elbaf Warhammer
  const hammerX = isCut3 ? cx : cx + 115;
  const hammerY = isCut3 ? H * (0.34 + p * 0.3) : cy + 16;
  const hScale = (isUnchained ? 1.04 : 0.92) * (isCut3 ? 0.92 + p * 0.82 : 0.76 + p * 0.24);
  ctx.save();
  ctx.translate(hammerX, hammerY);
  ctx.rotate(isUnchained ? -0.38 + p * 0.68 : isCut3 ? 0.08 : -0.46 + p * 0.36);
  ctx.scale(hScale, hScale);
  ctx.fillStyle = impactBW ? '#ffffff' : '#1c1917';
  ctx.strokeStyle = impactBW ? '#000000' : isUnchained ? '#ef4444' : '#facc15';
  ctx.lineWidth = 3.2;
  ctx.fillRect(-13, -162, 26, 155);
  ctx.strokeRect(-13, -162, 26, 155);
  ctx.fillStyle = impactBW ? '#000000' : '#09090b';
  ctx.strokeStyle = impactBW ? '#ffffff' : isUnchained ? '#ef4444' : '#facc15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-118, -58, 236, 116, 16);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = impactBW ? '#ffffff' : isUnchained ? '#facc15' : '#c084fc';
  ctx.lineWidth = 4;
  ctx.strokeRect(-88, -34, 176, 68);
  ctx.restore();

  // Lightning Discharge: Crimson-Black Conqueror's Haki Lightning on 'unchained' vs Deep Purple-Gold Elbaf Thunder on 'base'!
  const boltCount = isUnchained ? 12 : 7;
  for (let b = 0; b < boltCount; b++) {
    const a = (b / boltCount) * Math.PI * 2 + t * (isUnchained ? 11 : 7);
    const glowHex = isUnchained
      ? b % 3 === 0
        ? '#facc15'
        : b % 2 === 0
          ? '#dc2626'
          : '#ef4444'
      : b % 2 === 0
        ? '#a855f7'
        : '#facc15';
    drawHakiLightningBolt2D(
      ctx,
      hammerX,
      hammerY,
      hammerX + Math.cos(a) * 420,
      hammerY + Math.sin(a) * 205,
      t * 18 + b,
      '#09090b',
      glowHex,
      isUnchained ? 7 : 5.5
    );
  }
  ctx.restore();
}

function drawLokiNidhoggrCataclysm(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.52;
  ctx.save();

  // 1. Colossal Swept PITCH-BLACK WESTERN BAT-DRAGON WINGS spanning the entire sky (Ch. 1142+ Canon)!
  const wingSpread = isCut3 ? 1.06 + p * 0.28 : 0.88 + p * 0.16;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * 68, cy - 18);
    ctx.scale(side * wingSpread, wingSpread);
    ctx.fillStyle = impactBW ? '#000000' : '#07070b';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.quadraticCurveTo(155, -135, 395, -118);
    ctx.quadraticCurveTo(335, -36, 368, 22);
    ctx.quadraticCurveTo(250, 8, 258, 72);
    ctx.quadraticCurveTo(145, 42, 132, 104);
    ctx.quadraticCurveTo(64, 62, 0, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bat-wing finger bones & obsidian membrane veins
    ctx.strokeStyle = impactBW ? '#ffffff' : '#27272a';
    ctx.lineWidth = 3;
    for (const [vx, vy] of [
      [355, -88],
      [335, 10],
      [238, 56],
      [122, 88],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(22, -12);
      ctx.lineTo(vx, vy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Serpentine Neck + Pale Cream Ribbed Dragon Underbelly + Spiky Pitch-Black Mane!
  ctx.save();
  ctx.fillStyle = impactBW ? '#000000' : '#09090f';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#3f3f46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 110, H + 20);
  ctx.quadraticCurveTo(cx - 88, cy + 30, cx - 54, cy - 42);
  ctx.lineTo(cx + 54, cy - 42);
  ctx.quadraticCurveTo(cx + 88, cy + 30, cx + 110, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spiky Jet-Black Mane bristling behind head & neck
  ctx.fillStyle = impactBW ? '#000000' : '#030305';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#52525b';
  ctx.lineWidth = 2.5;
  for (let s = -5; s <= 5; s++) {
    const ang = (s / 5) * 0.95;
    const bx = cx + Math.sin(ang) * 92;
    const by = cy - 58 - Math.cos(ang) * 34;
    ctx.beginPath();
    ctx.moveTo(bx - 16, by + 18);
    ctx.lineTo(bx + Math.sin(ang) * 38, by - 46 - (Math.abs(s) % 2) * 16);
    ctx.lineTo(bx + 16, by + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Pale Ribbed Dragon Belly Plates (`#fef3c7` / `#e7e5e4`)
  for (let r = 0; r < 5; r++) {
    const ry = cy + 28 + r * 24;
    const rw = 52 + r * 7;
    ctx.fillStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#f5f5f4' : '#fde68a';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - rw, ry, rw * 2, 16, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 3. Twin Curved Ancient Dragon Horns — LEFT HORN WRAPPED IN WHITE BANDAGES (Canon Loki signature)!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * 54, cy - 68);
    ctx.fillStyle = impactBW ? '#000000' : '#18181b';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#d4d4d8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(side * 78, -28, side * 124, -102);
    ctx.quadraticCurveTo(side * 58, -58, -side * 12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Canon white bandage wraps around Loki's left curved horn (`side === -1`)!
    if (side === -1) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      for (let w = 0; w < 4; w++) {
        const u = 0.24 + w * 0.15;
        const wx = side * (72 * u);
        const wy = -18 - 64 * u;
        ctx.beginPath();
        ctx.moveTo(wx - 12, wy - 7);
        ctx.lineTo(wx + 12, wy + 7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4. Pitch-Black Dragon Snout, Fanged Jaws & BLAZING GOLDEN-YELLOW FLAME EYES!
  const headScale = isCut3 ? 1.08 + p * 0.26 : 0.94 + p * 0.1;
  ctx.save();
  ctx.translate(cx, cy - 26);
  ctx.scale(headScale, headScale);
  ctx.fillStyle = impactBW ? '#000000' : '#09090d';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-88, -28);
  ctx.lineTo(0, -62);
  ctx.lineTo(88, -28);
  ctx.lineTo(68, 34);
  ctx.lineTo(0, 52);
  ctx.lineTo(-68, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged ivory dragon fangs
  for (let f = -3; f <= 3; f++) {
    if (f === 0) continue;
    const fx = f * 18;
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.moveTo(fx - 6, 26);
    ctx.lineTo(fx, 46);
    ctx.lineTo(fx + 6, 26);
    ctx.closePath();
    ctx.fill();
  }

  // Blazing Flaming Golden Eyebrows (`lông mày lửa vàng rực`) + Golden-Yellow Flame Eyes & Trailing Eye-Fire Wisps!
  for (const side of [-1, 1]) {
    const ex = side * 36;
    const ey = -14;
    if (!impactBW) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.44)';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 14);
      ctx.quadraticCurveTo(ex + side * 44, ey - 40 - Math.sin(t * 18) * 8, ex + side * 80, ey - 54);
      ctx.quadraticCurveTo(ex + side * 36, ey - 6, ex, ey + 10);
      ctx.fill();
    }

    // Jagged multi-tongued Flaming Golden Eyebrow arching fiercely above each dragon eye!
    const browWave = Math.sin(t * 20 + side) * 4;
    ctx.fillStyle = impactBW ? '#ffffff' : '#f97316';
    ctx.strokeStyle = impactBW ? '#000000' : '#fef08a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ex - side * 18, ey - 6);
    ctx.quadraticCurveTo(ex + side * 6, ey - 28 + browWave, ex + side * 32, ey - 38 - browWave);
    ctx.lineTo(ex + side * 24, ey - 22);
    ctx.lineTo(ex + side * 52, ey - 46 + browWave);
    ctx.quadraticCurveTo(ex + side * 26, ey - 14, ex - side * 14, ey - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = impactBW ? '#ffffff' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(ex - side * 15, ey - 6);
    ctx.quadraticCurveTo(ex + side * 10, ey - 22 + browWave, ex + side * 38, ey - 36);
    ctx.quadraticCurveTo(ex + side * 16, ey - 11, ex - side * 12, ey - 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ex - side * 16, ey + 4);
    ctx.quadraticCurveTo(ex, ey - 14, ex + side * 22, ey - 6);
    ctx.quadraticCurveTo(ex, ey + 12, ex - side * 16, ey + 4);
    ctx.fill();
    ctx.stroke();
    // Slit dragon pupil
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ex - 2, ey - 7, 4, 14);
  }
  ctx.restore();

  // 5. Abyssal Pitch-Black Flame & Blazing Gold-Violet Ragnarok Lightning Breath Surge!
  if (!isCut3) {
    // Cut 2: Rotating Elbaf Yggdrasil Ragnarok Rune Halo + Condensing Black-Gold Dragon Breath Core in Jaws!
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 28, 138 + Math.sin(t * 10) * 6, 0, Math.PI * 2);
    ctx.stroke();

    const orbR = 24 + p * 34;
    const orbGrad = ctx.createRadialGradient(cx, cy + 16, 4, cx, cy + 16, orbR * 1.4);
    orbGrad.addColorStop(0, '#fef08a');
    orbGrad.addColorStop(0.45, '#a855f7');
    orbGrad.addColorStop(0.8, '#09090b');
    orbGrad.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + 16, orbR * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const breathH = isCut3 ? 76 + p * 112 : 20 + p * 32;
  const bGrad = ctx.createLinearGradient(0, cy + 16 - breathH, 0, cy + 16 + breathH);
  bGrad.addColorStop(0, 'rgba(9, 9, 11, 0)');
  bGrad.addColorStop(0.22, impactBW ? '#ffffff' : '#09090b');
  bGrad.addColorStop(0.4, impactBW ? '#000000' : '#a855f7');
  bGrad.addColorStop(0.5, '#fef08a');
  bGrad.addColorStop(0.6, impactBW ? '#000000' : '#eab308');
  bGrad.addColorStop(0.78, impactBW ? '#ffffff' : '#09090b');
  bGrad.addColorStop(1, 'rgba(9, 9, 11, 0)');
  ctx.fillStyle = bGrad;
  ctx.fillRect(0, cy + 16 - breathH, W, breathH * 2);

  if (isCut3) {
    // Ragnarok Shockwave Rings & Sky-Tearing Black-Gold Conqueror Bolts!
    for (let r = 0; r < 4; r++) {
      const rr = (90 + r * 64) * (0.55 + p * 0.9);
      ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#facc15' : '#a855f7';
      ctx.lineWidth = 6 - r;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, rr * 1.48, rr * 0.54, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawHakiLightningBolt2D(ctx, 24, cy + 16, W - 24, cy + 16, t * 22, '#09090b', '#facc15', 7.5);
  drawHakiLightningBolt2D(ctx, 55, cy - 12, W - 55, cy + 36, t * 17 + 2.4, '#09090b', '#dc2626', 6);
  drawHakiLightningBolt2D(ctx, 80, cy + 32, W - 80, cy - 10, t * 19 + 4.1, '#fef08a', '#a855f7', 5);
  ctx.restore();
}

function drawRayleighDarkKingSlash(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  const cx = W * 0.5;
  const cy = H * 0.5;

  // Offset anime slash-plane displacement bars in Cut 3!
  if (isCut3 && !impactBW) {
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = s % 2 === 0 ? 'rgba(225, 29, 72, 0.16)' : 'rgba(226, 232, 240, 0.14)';
      ctx.fillRect((s % 2 === 0 ? 1 : -1) * p * 36, s * (H * 0.25), W, H * 0.22);
    }
  }

  // Silver-Crimson Dark King Conqueror Cross-Slash cutting corner-to-corner!
  const reach = isCut3 ? 560 : 240 + p * 260;
  for (const ang of [-0.34, 0.34]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = impactBW ? '#ffffff' : '#e11d48';
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.quadraticCurveTo(0, -28, reach, 0);
    ctx.quadraticCurveTo(0, 28, -reach, 0);
    ctx.fill();

    ctx.fillStyle = impactBW ? '#000000' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-reach * 0.96, 0);
    ctx.quadraticCurveTo(0, -10, reach * 0.96, 0);
    ctx.quadraticCurveTo(0, 10, -reach * 0.96, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawNamiStormDischarge(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  hasZeus: boolean,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  // Overhead dark thunderheads + Zeus storm cloud face (Post-TS) or Tempo spheres (Pre-TS)
  for (let cIdx = 0; cIdx < 7; cIdx++) {
    const cx = W * (0.1 + cIdx * 0.13);
    ctx.fillStyle = impactBW ? '#ffffff' : hasZeus ? '#1e1b4b' : '#0f172a';
    ctx.strokeStyle = hasZeus ? '#f472b6' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, 34 + (cIdx % 2) * 12, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (hasZeus) {
    // Zeus mischievous glowing eyes in center cloud!
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(W * 0.47, 38, 9, 0, Math.PI * 2);
    ctx.arc(W * 0.53, 38, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Multi-bolt sky discharge hammering down across the arena!
  const bolts = isCut3 ? 11 : 6;
  for (let b = 0; b < bolts; b++) {
    const bx = W * (0.08 + (b / Math.max(1, bolts - 1)) * 0.84);
    const endY = isCut3 ? H : H * (0.45 + p * 0.55);
    drawHakiLightningBolt2D(
      ctx,
      bx,
      24,
      bx + Math.sin(t * 15 + b) * 38,
      endY,
      t * 20 + b * 3.1,
      '#ffffff',
      impactBW ? '#ffffff' : hasZeus && b % 2 === 0 ? '#f472b6' : '#38bdf8',
      isCut3 ? 6.5 : 4.5
    );
  }
  ctx.restore();
}

function drawUsoppFirebirdStar(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (!isCut3) {
    // Cut 2: 5-Pronged Kabuto Slingshot Draw + Rotating Sniper Windage Scope Locking onto Blazing Star!
    const r = 148 - p * 64;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // 5-Prong Kabuto slingshot fork & taut elastic strings pulling blazing Firebird pellet!
    for (let k = -2; k <= 2; k++) {
      const px = cx + k * 56;
      const py = cy - 82 + Math.abs(k) * 14;
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(px, py + 45);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cx, cy + p * 26);
      ctx.stroke();
    }

    // Precision sniper crosshairs + igniting solar star core
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.56, t * 4, t * 4 + Math.PI * 1.65);
    ctx.moveTo(cx - r - 32, cy);
    ctx.lineTo(cx + r + 32, cy);
    ctx.moveTo(cx, cy - r - 32);
    ctx.lineTo(cx, cy + r + 32);
    ctx.stroke();

    const starR = 16 + p * 26;
    const sGrad = ctx.createRadialGradient(cx, cy + p * 26, 3, cx, cy + p * 26, starR * 1.5);
    sGrad.addColorStop(0, '#ffffff');
    sGrad.addColorStop(0.45, '#fef08a');
    sGrad.addColorStop(0.85, '#f97316');
    sGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + p * 26, starR * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cut 3: Majestic Blazing HI NO TORI BOSHI (Firebird Star) Phoenix soaring across the widescreen sky!
    const fScale = 0.78 + p * 1.05;
    ctx.translate(cx, cy - 6);
    ctx.scale(fScale, fScale);

    // Streaming golden-crimson Phoenix tail-plume ribbons
    for (let tr = -1; tr <= 1; tr++) {
      ctx.strokeStyle = impactBW ? '#ffffff' : tr === 0 ? '#fef08a' : '#f97316';
      ctx.lineWidth = tr === 0 ? 11 : 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tr * 12, 34);
      ctx.quadraticCurveTo(
        tr * 48 + Math.sin(t * 18 + tr) * 18,
        96,
        tr * 72 - Math.cos(t * 16 + tr) * 16,
        158
      );
      ctx.stroke();
    }

    // Sweeping multi-feathered Blazing Phoenix Wings
    for (const side of [-1, 1]) {
      for (let w = 0; w < 7; w++) {
        ctx.save();
        ctx.rotate(side * (0.14 + w * 0.15) + Math.sin(t * 18 + w) * 0.05);
        ctx.fillStyle = impactBW
          ? w % 2 === 0
            ? '#ffffff'
            : '#000000'
          : w % 3 === 0
            ? '#fef08a'
            : w % 2 === 0
              ? '#f97316'
              : '#ef4444';
        ctx.strokeStyle = impactBW ? '#000000' : '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.quadraticCurveTo(side * 155, -104, side * (320 - w * 24), -28);
        ctx.quadraticCurveTo(side * 140, 34, 0, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Blazing Phoenix Head, Crown Plume & Sharp Solar Beak
    ctx.fillStyle = impactBW ? '#000000' : '#ffffff';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#f97316';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.lineTo(26, -16);
    ctx.lineTo(18, 56);
    ctx.lineTo(0, 78);
    ctx.lineTo(-18, 56);
    ctx.lineTo(-26, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawChopperKokuteiSakura(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Swirling Dr. Hiriluk Cherry-Blossom (Sakura) Petals
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 4.5;
    const rad = 55 + ((i * 23 + t * 180) % 340);
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad * 0.58;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a + t * 6);
    ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#f472b6' : '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Giant Monster Point 4-Claw Slash + Kokutei Hoof-Blossom Shockwave!
  const slashLen = isCut3 ? 290 + p * 160 : 140 + p * 130;
  for (let cIdx = -1.5; cIdx <= 1.5; cIdx += 1) {
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fb7185';
    ctx.lineWidth = isCut3 ? 13 : 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - slashLen + cIdx * 34, cy - slashLen * 0.42 - cIdx * 24);
    ctx.lineTo(cx + slashLen + cIdx * 34, cy + slashLen * 0.42 - cIdx * 24);
    ctx.stroke();
  }

  if (isCut3) {
    ctx.strokeStyle = impactBW ? '#000000' : '#fda4af';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 85 + p * 115, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRobinBloomClutch(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  isDemonio: boolean,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Swirling Magenta Hana-Hana Petal Vortex
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 - t * 6;
    const rad = 45 + ((i * 19 + p * 180) % 320);
    ctx.fillStyle = impactBW ? '#ffffff' : isDemonio ? '#be185d' : '#f472b6';
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.62, 12, 5, a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Demonio Bat-Wings Silhouette (Post-TS)
  if (isDemonio) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = impactBW ? '#ffffff' : 'rgba(131, 24, 67, 0.72)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + side * 310, cy - 125);
      ctx.lineTo(cx + side * 240, cy + 55);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Giant Crossed Limbs snapping shut in an X!
  const closeAng = isCut3 ? 0.55 - p * 0.25 : 0.75 - p * 0.18;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy + 40);
    ctx.rotate(side * closeAng);
    ctx.fillStyle = impactBW ? '#ffffff' : isDemonio ? '#881337' : '#f6c39b';
    ctx.strokeStyle = impactBW ? '#000000' : isDemonio ? '#f43f5e' : '#db2777';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-28, -220, 56, 290, 26);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFrankyMechaCannon(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'radical' | 'shogun_strong_right' | 'general_cannon' | 'coup_de_vent' | 'centaur_fresh_fire',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'shogun_strong_right') {
    // Super BF-37 Iron Boxing meteor gauntlet on chain + Cola Coup de Vent pressure rings!
    const fx = isCut3 ? W * (0.34 + p * 0.32) : W * (0.16 + p * 0.28);
    ctx.strokeStyle = impactBW ? '#ffffff' : '#64748b';
    ctx.lineWidth = 14;
    ctx.setLineDash([16, 10]);
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(fx, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Twin Cola Coup de Vent air-blast cones
    for (let r = 0; r < 4; r++) {
      const rr = (60 + r * 36) * (0.6 + p * 0.85);
      ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#38bdf8' : '#fef08a';
      ctx.lineWidth = 6 - r;
      ctx.beginPath();
      ctx.ellipse(fx + 35, cy, rr * 0.55, rr, 0, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.stroke();
    }

    // Giant BF-37 Cyborg Steel Fist (cyan-crimson-gold star plating)
    ctx.save();
    ctx.translate(fx, cy);
    const fScale = isCut3 ? 0.95 + p * 0.65 : 0.72 + p * 0.25;
    ctx.scale(fScale, fScale);
    ctx.fillStyle = impactBW ? '#ffffff' : '#0284c7';
    ctx.strokeStyle = impactBW ? '#000000' : '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-64, -54, 128, 108, 22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = impactBW ? '#000000' : '#ef4444';
    ctx.fillRect(-48, -18, 96, 36);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (mode === 'centaur_fresh_fire') {
    // Pre-TS Franky Centaur lock + blazing Fresh Fire inferno & Heavy Hammer!
    const flameW = isCut3 ? W * (0.45 + p * 0.55) : W * (0.2 + p * 0.45);
    const fGrad = ctx.createLinearGradient(0, cy, flameW, cy);
    fGrad.addColorStop(0, '#fef08a');
    fGrad.addColorStop(0.55, impactBW ? '#ffffff' : '#f97316');
    fGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(0, cy - 18);
    ctx.lineTo(flameW, cy - (isCut3 ? 110 : 65));
    ctx.lineTo(flameW, cy + (isCut3 ? 110 : 65));
    ctx.lineTo(0, cy + 18);
    ctx.closePath();
    ctx.fill();

    // Steel Hammer / Centaur star gear emblem
    ctx.save();
    ctx.translate(W * 0.24, cy);
    ctx.rotate(t * 6);
    ctx.strokeStyle = impactBW ? '#000000' : '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(-42, -42, 84, 84);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (mode === 'general_cannon') {
    // Đại Tướng Franky BF-38 Shogun: Samurai Mecha visor flash + twin shoulder cannons + Franken slash + General Cannon beam!
    if (!isCut3) {
      // Cut 2: Colossal steel-blue & crimson Samurai Mecha helmet visor flash + twin shoulder/chest cannons locking on!
      ctx.save();
      ctx.translate(cx, cy - 8);
      // Steel-blue samurai kabuto helmet & crimson V-crest
      ctx.fillStyle = impactBW ? '#ffffff' : '#1e3a8a';
      ctx.strokeStyle = impactBW ? '#000000' : '#38bdf8';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-120, 38);
      ctx.lineTo(-92, -68);
      ctx.lineTo(0, -92);
      ctx.lineTo(92, -68);
      ctx.lineTo(120, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson & Gold Shogun Crest
      ctx.fillStyle = impactBW ? '#000000' : '#dc2626';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(-98, -116);
      ctx.lineTo(-22, -62);
      ctx.lineTo(0, -112);
      ctx.lineTo(22, -62);
      ctx.lineTo(98, -116);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing visor eyes
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-68, -22, 52, 16);
      ctx.fillRect(16, -22, 52, 16);
      ctx.restore();

      // Twin giant shoulder/chest cannons converging target beams
      for (const side of [-1, 1]) {
        const sx = cx + side * 210;
        const sy = cy - 48;
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, sy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      }
    } else {
      // Cut 3: Franken Sword diagonal golden slash -> Blazing Golden-Cyan GENERAL CANNON Beam!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-420, 0);
      ctx.quadraticCurveTo(0, -24 * (1 - p * 0.4), 420, 0);
      ctx.quadraticCurveTo(0, 24 * (1 - p * 0.4), -420, 0);
      ctx.fill();
      ctx.restore();

      const beamH = 112 + p * 124;
      const bGrad = ctx.createLinearGradient(0, cy - beamH * 0.5, 0, cy + beamH * 0.5);
      bGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
      bGrad.addColorStop(0.2, impactBW ? '#ffffff' : '#ef4444');
      bGrad.addColorStop(0.4, impactBW ? '#ffffff' : '#facc15');
      bGrad.addColorStop(0.5, '#ffffff');
      bGrad.addColorStop(0.7, impactBW ? '#ffffff' : '#22d3ee');
      bGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, cy - beamH * 0.5, W, beamH);

      for (let r = 0; r < 4; r++) {
        ctx.strokeStyle = impactBW ? '#000000' : r % 2 === 0 ? '#facc15' : '#22d3ee';
        ctx.lineWidth = 6 - r;
        ctx.beginPath();
        ctx.ellipse(W * (0.28 + r * 0.18), cy, 24, beamH * (0.48 + r * 0.08), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // 'radical' (BF-37 Hyperion Radical Laser Beam) or 'coup_de_vent' (Pre-TS 70mm Cola Air Cannon)
  const isRadical = mode === 'radical';
  const muzzleX = isRadical ? (isCut3 ? W * 0.14 : W * 0.24) : cx;

  // Dual rotating cybernetic hexagonal BF-37 HUD targeting reticles!
  for (let h = 0; h < 3; h++) {
    const hr = (isCut3 ? 95 + p * 54 : 112 - p * 26) + h * 30;
    ctx.save();
    ctx.translate(muzzleX, cy);
    ctx.rotate((h % 2 === 0 ? 1 : -1) * t * 3.2);
    ctx.strokeStyle = impactBW
      ? '#ffffff'
      : h === 0
        ? '#facc15'
        : isRadical
          ? '#22d3ee'
          : '#e0f2fe';
    ctx.lineWidth = 3.5 - h * 0.6;
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const hx = Math.cos(a) * hr;
      const hy = Math.sin(a) * hr * 0.78;
      if (s === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  if (isRadical) {
    // Franky's iconic Twin Blue-Star Cyber Forearms locked together in the Radical Beam aperture pose!
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(muzzleX - 38, cy + side * 52);
      ctx.rotate(-side * 0.42);
      ctx.fillStyle = impactBW ? '#000000' : '#0284c7';
      ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-64, -26, 98, 52, 14);
      ctx.fill();
      ctx.stroke();
      // Franky cyan star emblem on forearm
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-14, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Hyperion Golden-Cyan Radical Laser Beam piercing edge-to-edge across the widescreen frame!
  const startX = isRadical ? muzzleX : 0;
  const endX = isCut3 ? W + 30 : startX + (W - startX) * (0.28 + p * 0.74);
  const beamH = isCut3 ? 108 + p * 112 : 42 + p * 32;
  const bGrad = ctx.createLinearGradient(0, cy - beamH * 0.55, 0, cy + beamH * 0.55);
  bGrad.addColorStop(0, 'rgba(14, 165, 233, 0)');
  bGrad.addColorStop(0.2, impactBW ? '#ffffff' : isRadical ? '#f59e0b' : '#0284c7');
  bGrad.addColorStop(0.36, impactBW ? '#ffffff' : isRadical ? '#fef08a' : '#38bdf8');
  bGrad.addColorStop(0.5, '#ffffff');
  bGrad.addColorStop(0.66, impactBW ? '#ffffff' : '#22d3ee');
  bGrad.addColorStop(0.82, impactBW ? '#ffffff' : isRadical ? '#facc15' : '#0284c7');
  bGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = bGrad;
  ctx.fillRect(startX, cy - beamH * 0.5, Math.max(0, endX - startX), beamH);

  // Blinding white-hot Vegapunk photon core + supersonic laser shock-rings
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(startX, cy - beamH * 0.16, Math.max(0, endX - startX), beamH * 0.32);

  for (let r = 0; r < (isCut3 ? 6 : 3); r++) {
    const rx = startX + (endX - startX) * (0.14 + r * 0.15);
    ctx.strokeStyle = impactBW ? '#000000' : r % 2 === 0 ? '#fef08a' : '#22d3ee';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(rx, cy, 18, beamH * (0.48 + r * 0.05), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBrookSoulSolidSlash(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  // Pitch-black frozen void background override for dramatic Hanauta silence!
  if (!impactBW) {
    ctx.fillStyle = '#02060c';
    ctx.fillRect(-40, -40, W + 80, H + 80);
  }

  const slashY0 = H * 0.62;
  const slashY1 = H * 0.38;
  const slashReach = isCut3 ? 1 : Math.min(1, p * 1.35);

  // Shimmering Binks' Sake musical staff notes drifting along the frozen slash!
  if (!impactBW) {
    for (let n = 0; n < 7; n++) {
      const nt = (n + 0.5) / 7;
      if (nt > slashReach) continue;
      const nx = W * nt;
      const ny = slashY0 + (slashY1 - slashY0) * nt - 18 + Math.sin(n * 2.1) * 14;
      ctx.fillStyle = '#a7f3d0';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(nx, ny, 7, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(nx + 6, ny);
      ctx.lineTo(nx + 6, ny - 22);
      ctx.lineTo(nx + 15, ny - 17);
      ctx.stroke();
    }
  }

  // Single razor-thin cyan-emerald Soul Solid slash line!
  ctx.strokeStyle = impactBW ? '#ffffff' : '#34d399';
  ctx.lineWidth = isCut3 ? 10 : 4;
  ctx.beginPath();
  ctx.moveTo(0, slashY0);
  ctx.lineTo(W * slashReach, slashY0 + (slashY1 - slashY0) * slashReach);
  ctx.stroke();

  ctx.strokeStyle = '#ecfeff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Cut 3: Delayed Underworld Ice-Shatter Explosion erupting along the slash line!
  if (isCut3) {
    for (let i = 0; i < 16; i++) {
      const tPos = (i + 0.5) / 16;
      const bx = W * tPos;
      const by = slashY0 + (slashY1 - slashY0) * tPos;
      const dir = i % 2 === 0 ? -1 : 1;
      const len = (45 + (i % 4) * 28) * (0.4 + p * 0.95);
      ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#67e8f9' : '#6ee7b7';
      ctx.beginPath();
      ctx.moveTo(bx - 14, by);
      ctx.lineTo(bx + dir * 18, by + dir * len);
      ctx.lineTo(bx + 14, by);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawJinbeVagabondDrill(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Spiraling Deep-Sea Turquoise Water Vortex Punch!
  const rings = isCut3 ? 9 : 6;
  for (let r = 0; r < rings; r++) {
    const rad = (34 + r * 30) * (isCut3 ? 0.65 + p * 0.85 : 0.5 + p * 0.4);
    ctx.strokeStyle = impactBW
      ? '#ffffff'
      : r % 3 === 0
        ? '#e0f2fe'
        : r % 3 === 1
          ? '#06b6d4'
          : '#0284c7';
    ctx.lineWidth = Math.max(4, 15 - r * 1.3);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, t * 12 + r * 0.7, t * 12 + r * 0.7 + Math.PI * 1.45);
    ctx.stroke();
  }
  // Hydro-drill spearhead core
  const coreR = isCut3 ? 62 + p * 54 : 42;
  ctx.fillStyle = impactBW ? '#ffffff' : '#ecfeff';
  ctx.strokeStyle = '#0891b2';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBoaPerfumeFemur(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Cascading Neon-Pink 3D Mero-Mero Hearts!
  const heartCount = isCut3 ? 16 : 10;
  for (let i = 0; i < heartCount; i++) {
    const a = (i / heartCount) * Math.PI * 2 + t * 3.5;
    const dist = (65 + (i % 4) * 58) * (isCut3 ? 0.55 + p * 0.85 : 1.15 - p * 0.35);
    const hx = cx + Math.cos(a) * dist * 1.25;
    const hy = cy + Math.sin(a) * dist * 0.72;
    const hs = 0.7 + (i % 3) * 0.28;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(hs, hs);
    ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#ec4899' : '#f9a8d4';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.bezierCurveTo(-24, -4, -22, -24, 0, -10);
    ctx.bezierCurveTo(22, -24, 24, -4, 0, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Petrifying Stone-Shatter Kick Arc & Marble Shards!
  ctx.strokeStyle = impactBW ? '#ffffff' : '#f472b6';
  ctx.lineWidth = isCut3 ? 18 : 10;
  ctx.beginPath();
  ctx.arc(cx, cy, isCut3 ? 110 + p * 95 : 95, -0.8, 2.2);
  ctx.stroke();

  if (isCut3) {
    for (let s = 0; s < 10; s++) {
      const sa = (s / 10) * Math.PI * 2;
      const sd = 70 + p * 165;
      ctx.fillStyle = impactBW ? '#ffffff' : '#94a3b8';
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2.5;
      ctx.fillRect(cx + Math.cos(sa) * sd - 12, cy + Math.sin(sa) * sd * 0.7 - 10, 24, 20);
      ctx.strokeRect(cx + Math.cos(sa) * sd - 12, cy + Math.sin(sa) * sd * 0.7 - 10, 24, 20);
    }
  }
  ctx.restore();
}

function drawSmokerWhiteLauncher(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Twin Billowing White Smoke Cyclones spiraling inward!
  for (const side of [-1, 1]) {
    for (let b = 0; b < 9; b++) {
      const prog = b / 9;
      const sx = cx + side * (290 * (1 - prog * (0.55 + p * 0.42)));
      const sy = cy + Math.sin(t * 14 + b + side) * 44;
      const sr = 26 + prog * 34;
      ctx.fillStyle = impactBW ? '#ffffff' : b % 2 === 0 ? 'rgba(241, 245, 249, 0.82)' : 'rgba(203, 213, 225, 0.68)';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Kairoseki (Seastone) Jitte Thrust piercing dead-center!
  const jitteLen = isCut3 ? W * (0.42 + p * 0.48) : W * (0.22 + p * 0.25);
  ctx.fillStyle = impactBW ? '#000000' : '#334155';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.fillRect(cx - jitteLen * 0.5, cy - 11, jitteLen, 22);
  ctx.strokeRect(cx - jitteLen * 0.5, cy - 11, jitteLen, 22);
  // Glowing Seastone tip + hooked guard tine
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(cx + jitteLen * 0.5, cy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnelAmaruRaigo(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Golden 4-Tomoe Taiko Drums Ring rotating behind Enel's lightning!
  const ringR = isCut3 ? 132 + p * 42 : 112;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();

  for (let d = 0; d < 4; d++) {
    const a = (d / 4) * Math.PI * 2 + t * 3.2;
    const dx = cx + Math.cos(a) * ringR;
    const dy = cy + Math.sin(a) * ringR;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(dx, dy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 200-Million-Volt Cyan Lightning Raigo Sphere & Thunder-Dragon arcs!
  const raigoR = isCut3 ? 88 + p * 115 : 46 + p * 34;
  if (!impactBW) {
    const rGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, raigoR);
    rGrad.addColorStop(0, '#ffffff');
    rGrad.addColorStop(0.48, '#67e8f9');
    rGrad.addColorStop(0.82, '#0284c7');
    rGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, raigoR, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2 + t * 8;
    drawHakiLightningBolt2D(
      ctx,
      cx,
      cy,
      cx + Math.cos(ba) * 420,
      cy + Math.sin(ba) * 210,
      t * 20 + b,
      '#ffffff',
      '#22d3ee',
      5.5
    );
  }
  ctx.restore();
}

function drawMagellanVenomDemon(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.52;
  ctx.save();

  // Boiling Toxic Crimson-Purple Venom Bubbles
  for (let i = 0; i < 16; i++) {
    const bx = W * ((i * 0.068 + 0.05) % 0.94);
    const by = H - ((t * 140 + i * 33) % H);
    ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? 'rgba(159, 18, 57, 0.75)' : 'rgba(107, 33, 168, 0.75)';
    ctx.beginPath();
    ctx.arc(bx, by, 12 + (i % 4) * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twin Crimson-Purple Poison Hydra Jaws lunging inward!
  for (const side of [-1, 1]) {
    const hx = cx + side * (isCut3 ? Math.max(48, 220 * (1 - p)) : 240 - p * 60);
    const hy = cy + Math.sin(t * 10 + side) * 18;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(-side * (isCut3 ? 1.15 + p * 0.35 : 0.95), isCut3 ? 1.15 + p * 0.35 : 0.95);
    // Serpent neck & fanged head
    ctx.fillStyle = impactBW ? '#ffffff' : '#881337';
    ctx.strokeStyle = impactBW ? '#000000' : '#e879f9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-140, 65);
    ctx.quadraticCurveTo(-50, -55, 70, -28);
    ctx.lineTo(35, 4);
    ctx.lineTo(72, 28);
    ctx.quadraticCurveTo(-40, 58, -140, 110);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing toxic yellow eye
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(18, -16, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawMarcoPhoenixWings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const side of [-1, 1]) {
    for (let p = 0; p < 7; p++) {
      ctx.save();
      ctx.rotate(side * (0.22 + p * 0.19) + Math.sin(t * 14 + p) * 0.05);
      ctx.fillStyle = impactBW ? '#ffffff' : p % 2 === 0 ? '#06b6d4' : '#fde047';
      ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 120, -78, side * (250 - p * 16), -18);
      ctx.quadraticCurveTo(side * 110, 26, 0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = impactBW ? '#000000' : '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoflamingoGodThreads(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  ctx.strokeStyle = impactBW ? '#ffffff' : 'rgba(244, 114, 182, 0.72)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const x = (W / 11) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(W - x * 0.65, H);
    ctx.stroke();
  }
  const count = 16;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const outer = 520;
    const inner = isCut3 ? Math.max(18, 220 * (1 - p)) : 280 - p * 120;
    const sx = W * 0.5 + Math.cos(ang) * outer;
    const sy = H * 0.5 + Math.sin(ang) * outer * 0.65;
    const ex = W * 0.5 + Math.cos(ang) * inner;
    const ey = H * 0.5 + Math.sin(ang) * inner * 0.65;
    ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#f472b6' : '#fef08a';
    ctx.lineWidth = isCut3 ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

function drawZoroDragonSlashShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  accent: string,
  impactBW: boolean,
  t: number,
  slashCount = 3,
  strokeHex = '#dc2626'
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  for (let idx = 0; idx < slashCount; idx++) {
    const ang = (idx / slashCount - 0.5) * Math.PI * 0.92;
    ctx.save();
    ctx.rotate(ang + Math.sin(t * 20 + idx) * 0.04);
    ctx.fillStyle = impactBW ? '#ffffff' : idx % 2 === 0 ? accent : '#ffffff';
    ctx.strokeStyle = impactBW ? '#000000' : strokeHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-260, 0);
    ctx.quadraticCurveTo(0, -34, 260, 0);
    ctx.quadraticCurveTo(0, 34, -260, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = impactBW ? '#ffffff' : '#bbf7d0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSanjiBlazingKickShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  mode: 'spectre' | 'diable' | 'ifrit' | 'flambage',
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const isIfrit = mode === 'ifrit';
  const outerHex = isIfrit ? '#0284c7' : mode === 'spectre' ? '#f59e0b' : '#ea580c';
  const innerHex = isIfrit ? '#e0f2fe' : '#fef08a';

  if (mode === 'flambage') {
    // Pre-TS Diable Jambe Flambage Shot: Spinning Blazing Orange Flame Wheel + Heel Drop!
    ctx.strokeStyle = impactBW ? '#ffffff' : '#f97316';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = impactBW ? '#000000' : '#fef08a';
    ctx.lineWidth = 7;
    ctx.stroke();
  } else if (mode === 'spectre') {
    // Spectre multi-kick golden shock-rings raining down!
    for (let k = 0; k < 7; k++) {
      const kx = (k - 3) * 58;
      const ky = Math.sin(t * 18 + k * 1.7) * 44;
      ctx.strokeStyle = impactBW ? '#ffffff' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(kx, ky, 36, 18, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const spokes = mode === 'flambage' ? 12 : 8;
  for (let i = 0; i < spokes; i++) {
    ctx.save();
    ctx.rotate((i / spokes) * Math.PI * 2 + t * (mode === 'flambage' ? 18 : 13));
    ctx.fillStyle = impactBW ? (i % 2 === 0 ? '#ffffff' : '#000000') : i % 2 === 0 ? outerHex : innerHex;
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.quadraticCurveTo(105, -56, 158, 0);
    ctx.quadraticCurveTo(95, 38, 28, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (isIfrit) {
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + t * 9;
      drawHakiLightningBolt2D(
        ctx,
        0,
        0,
        Math.cos(ba) * 185,
        Math.sin(ba) * 145,
        t * 20 + b,
        '#ffffff',
        '#38bdf8',
        4
      );
    }
  }

  ctx.save();
  if (mode === 'flambage') ctx.rotate(0.42);
  ctx.fillStyle = impactBW ? '#000000' : '#090d16';
  ctx.strokeStyle = impactBW ? '#ffffff' : innerHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-44, -84, 88, 168, 38);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = impactBW ? '#ffffff' : innerHex;
  ctx.beginPath();
  ctx.arc(0, -24, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawKaidoKanaboCrashShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isMagma: boolean,
  impactBW: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = impactBW ? '#000000' : isMagma ? '#7c2d12' : '#18181b';
  ctx.strokeStyle = impactBW ? '#ffffff' : isMagma ? '#fde047' : '#ef4444';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = impactBW ? '#ffffff' : isMagma ? '#fb923c' : '#52525b';
    ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -80);
    ctx.lineTo(0, -128);
    ctx.lineTo(16, -80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = impactBW ? '#ffffff' : isMagma ? '#fef08a' : '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKizaruLaserRain(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  // Arc of shimmering 8-Pointed Golden Sacred Jewel (Yasakani no Magatama) Light Stars in upper sky!
  const starCount = isCut3 ? 11 : 8;
  for (let s = 0; s < starCount; s++) {
    const frac = s / Math.max(1, starCount - 1);
    const sx = W * (0.08 + frac * 0.62);
    const sy = H * (0.12 + Math.sin(frac * Math.PI) * 0.12);
    const sr = isCut3 ? 28 : 22 + (s % 2) * 8;

    if (!impactBW) {
      const sGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr * 1.4);
      sGlow.addColorStop(0, '#ffffff');
      sGlow.addColorStop(0.45, '#fef08a');
      sGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = sGlow;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 3;
    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI;
      const len = r % 2 === 0 ? sr : sr * 0.58;
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(a) * len, sy - Math.sin(a) * len);
      ctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
      ctx.stroke();
    }
  }

  // Torrential Golden Photon Laser Starfall raining diagonally across the widescreen battlefield!
  const beams = isCut3 ? 34 : 16;
  for (let i = 0; i < beams; i++) {
    const startX = -110 + i * (isCut3 ? 33 : 56);
    const len = (isCut3 ? 420 : 220) + (p % 1.2) * 310;
    const endX = startX + len * 0.72;
    const endY = -20 + len * 0.56;

    ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#facc15' : '#fef08a';
    ctx.lineWidth = i % 3 === 0 ? 10 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, -20);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
    ctx.stroke();

    // Golden photon diamond explosion rings where beams strike the horizon!
    if (isCut3 && i % 4 === 0 && endY > H * 0.68) {
      const ix = startX + ((H * 0.86 + 20) / 0.56) * 0.72;
      ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(ix, H * 0.86, 38 + (i % 3) * 14, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGarpGalaxyImpact(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const rings = isCut3 ? 5 : 3;
  for (let r = 0; r < rings; r++) {
    const radius = (55 + p * (isCut3 ? 280 : 165)) * (0.45 + r * 0.22);
    ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#facc15' : '#a855f7';
    ctx.lineWidth = Math.max(2, (isCut3 ? 8 : 5) - r);
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 1.25, radius * 0.75, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const coreR = isCut3 ? 72 + p * 48 : 42 + p * 24;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, coreR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, impactBW ? '#ffffff' : '#fde047');
  grad.addColorStop(0.8, impactBW ? '#000000' : '#7e22ce');
  grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();

  // Garp's legendary Iron Haki Fist at the heart of Galaxy Impact!
  drawAnimeColossalFist(ctx, cx, cy, isCut3 ? 0.85 + p * 0.65 : 0.6 + p * 0.25, false, '#facc15', impactBW, t);

  if (isCut3) {
    ctx.strokeStyle = impactBW ? '#000000' : '#ef4444';
    ctx.lineWidth = 4.5;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 36);
      ctx.lineTo(cx + Math.cos(a) * (160 + p * 170), cy + Math.sin(a) * (110 + p * 100));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLawKroomPuncture(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const domeR = isCut3 ? 250 + p * 120 : 110 + p * 130;
  const domeGrad = ctx.createRadialGradient(cx, cy, domeR * 0.15, cx, cy, domeR);
  domeGrad.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
  domeGrad.addColorStop(0.75, 'rgba(6, 182, 212, 0.28)');
  domeGrad.addColorStop(1, impactBW ? '#ffffff' : 'rgba(103, 232, 249, 0.85)');
  ctx.fillStyle = domeGrad;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#67e8f9';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const bladeLen = isCut3 ? W * (0.45 + p * 0.65) : W * (0.28 + p * 0.35);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.fillStyle = impactBW ? '#ffffff' : '#0891b2';
  ctx.fillRect(-bladeLen * 0.55, -20, bladeLen, 40);
  ctx.fillStyle = '#ecfeff';
  ctx.fillRect(-bladeLen * 0.55, -8, bladeLen, 16);
  ctx.fillStyle = impactBW ? '#000000' : '#facc15';
  ctx.fillRect(-bladeLen * 0.48, -42, 16, 84);
  ctx.restore();
  ctx.restore();
}

function drawAkainuRyuseiKazan(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  // Churning volcanic crimson-ash sky & glowing lava horizon
  if (!impactBW) {
    const vSky = ctx.createLinearGradient(0, 0, 0, H);
    vSky.addColorStop(0, 'rgba(69, 10, 10, 0.72)');
    vSky.addColorStop(0.65, 'rgba(153, 27, 27, 0.36)');
    vSky.addColorStop(1, 'rgba(234, 88, 12, 0.52)');
    ctx.fillStyle = vSky;
    ctx.fillRect(0, 0, W, H);
  }

  const meteors = isCut3 ? 14 : 8;
  for (let i = 0; i < meteors; i++) {
    const lane = (p * 1.55 + i * 0.173) % 1;
    const sx = W * (-0.08 + ((i * 0.163) % 1.02));
    const sy = -55;
    const ex = sx + lane * 270;
    const ey = sy + lane * (H + 105);
    const r = (isCut3 ? 30 : 22) + (i % 3) * 9;

    // Thick volcanic smoke & molten magma tail
    const trailGrad = ctx.createLinearGradient(ex - 130, ey - 102, ex, ey);
    trailGrad.addColorStop(0, 'rgba(28, 25, 23, 0)');
    trailGrad.addColorStop(0.38, impactBW ? '#ffffff' : '#7c2d12');
    trailGrad.addColorStop(0.72, impactBW ? '#ffffff' : '#ea580c');
    trailGrad.addColorStop(1, '#fef08a');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = r * 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 130, ey - 102);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Sculpted Molten Magma Fist Head (obsidian volcanic crust + blazing yellow-orange magma knuckles!)
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(0.66);
    ctx.fillStyle = impactBW ? '#ffffff' : '#290d09';
    ctx.strokeStyle = impactBW ? '#000000' : '#f97316';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-r * 0.92, -r * 0.85, r * 1.84, r * 1.7, r * 0.42);
    ctx.fill();
    ctx.stroke();

    // Glowing molten magma knuckle seams
    ctx.fillStyle = impactBW ? '#000000' : '#fef08a';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.roundRect(r * 0.18, k * r * 0.46 - r * 0.15, r * 0.56, r * 0.3, 4);
      ctx.fill();
    }
    ctx.restore();

    // Erupting lava crater rings on ground strike in Cut 3
    if (isCut3 && ey > H * 0.78) {
      ctx.strokeStyle = impactBW ? '#ffffff' : '#fde047';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(ex, H * 0.9, r * 1.9, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAokijiIceAge(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const shardCount = isCut3 ? 14 : 9;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2;
    const reach = (isCut3 ? 220 + p * 180 : 120 + p * 110) * (0.78 + (i % 3) * 0.14);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = impactBW
      ? i % 2 === 0
        ? '#ffffff'
        : '#000000'
      : i % 2 === 0
        ? '#67e8f9'
        : '#e0f2fe';
    ctx.strokeStyle = impactBW ? '#000000' : '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(reach * 0.65, -24);
    ctx.lineTo(reach, 0);
    ctx.lineTo(reach * 0.65, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = impactBW ? '#ffffff' : 'rgba(224, 242, 254, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, isCut3 ? 46 + p * 30 : 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKaidoHybridBagua(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const angle=isCut3 ? Math.PI*2*p-.35 : Math.PI*2*p*p-.35;
  const cx=W*.5,cy=H*.5;
  const reach=W*(isCut3?.31:.27);
  const x=cx+reach*Math.cos(angle),y=cy+H*.27*Math.sin(angle);
  const dark=impactBW?'#000':'#180b29', light=impactBW?'#fff':'#ffdefb';
  ctx.lineCap='round';
  for(let i=0;i<3;i++){
    ctx.beginPath();
    ctx.ellipse(cx,cy,reach-i*12,H*.27+i*7,0,angle-3.8+i*.55,angle);
    ctx.lineWidth=18-i*7;
    ctx.strokeStyle=impactBW?(i===1?'#fff':'#000'):['#59118e','#fb214e','#fff3ff'][i];
    ctx.stroke();
  }
  for(let i=0;i<5;i++){
    const a=angle-.55-i*.49;
    drawHakiLightningBolt2D(ctx,cx+reach*Math.cos(a),cy+H*.35*Math.sin(a),x,y,
      t*14+i,impactBW?'#000':'#ef1653',impactBW?'#fff':'#ae51ff',4.5);
  }
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(y-cy,x-cx));
  const len=Math.hypot(x-cx,y-cy);
  ctx.fillStyle=dark;
  ctx.strokeStyle=light;
  ctx.lineWidth=3;
  ctx.fillRect(-len,-8,len,16);
  ctx.strokeRect(-len,-8,len,16);
  const size=isCut3?1.16:.91;
  ctx.scale(size,size);
  ctx.beginPath();
  ctx.roundRect(-85,-28,142,56,17);
  ctx.fill();
  ctx.stroke();
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const u=-65+i*26;
    ctx.beginPath();
    ctx.moveTo(u-10,side*27);ctx.lineTo(u+3,side*49);ctx.lineTo(u+10,side*27);
    ctx.fill();ctx.stroke();
    ctx.fillStyle=light;
    ctx.beginPath();ctx.arc(u,side*11,4,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=dark;
  }
  ctx.restore();
}

function drawKaidoDragonHead2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotAngle: number,
  jawOpen: number,
  isMagma: boolean,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotAngle);
  ctx.scale(scale, scale);

  const bodyFill = impactBW ? '#000000' : isMagma ? '#9a3412' : '#0369a1';
  const bodyAccent = impactBW ? '#ffffff' : isMagma ? '#fef08a' : '#38bdf8';
  const scaleHighlight = impactBW ? '#ffffff' : isMagma ? '#f97316' : '#0ea5e9';
  const hornFill = impactBW ? '#ffffff' : isMagma ? '#fde047' : '#1e1b4b';
  const hornStroke = impactBW ? '#000000' : isMagma ? '#ffffff' : '#fde047';

  // Iconic Swept-Back Curved Kaido Dragon Horns (twin)
  for (const hOff of [0, -14]) {
    ctx.fillStyle = hornFill;
    ctx.strokeStyle = hornStroke;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-26 + hOff * 0.5, -34 + hOff * 0.3);
    ctx.quadraticCurveTo(-84 + hOff, -104 + hOff * 0.4, -138 + hOff, -78 + hOff * 0.5);
    ctx.quadraticCurveTo(-76 + hOff, -58 + hOff * 0.3, -10 + hOff * 0.4, -24 + hOff * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Blazing Mane / Dorsal Flame Crest behind Dragon Skull
  ctx.fillStyle = impactBW ? '#ffffff' : isMagma ? '#ea580c' : '#1e1b4b';
  ctx.strokeStyle = bodyAccent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -42);
  ctx.lineTo(-104, -56);
  ctx.lineTo(-82, -16);
  ctx.lineTo(-118, 4);
  ctx.lineTo(-78, 22);
  ctx.lineTo(-106, 48);
  ctx.lineTo(-48, 38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing Molten Throat Cavity inside wide-open Dragon Jaws
  const jawLift = 12 + jawOpen * 32;
  if (!impactBW) {
    const throatGrad = ctx.createRadialGradient(28, 2, 6, 36, 2, 74);
    throatGrad.addColorStop(0, '#ffffff');
    throatGrad.addColorStop(0.35, '#fef08a');
    throatGrad.addColorStop(0.7, '#f97316');
    throatGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.ellipse(26, 2, 54, jawLift * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper Dragon Snout & Armored Ridge
  ctx.save();
  ctx.rotate(-0.14 - jawOpen * 0.22);
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = bodyAccent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-54, -26);
  ctx.lineTo(14, -52);
  ctx.lineTo(94, -36);
  ctx.lineTo(106, -16);
  ctx.lineTo(84, -4);
  ctx.lineTo(-22, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored nostril & snout scale plates
  ctx.strokeStyle = scaleHighlight;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(12, -38);
  ctx.lineTo(72, -26);
  ctx.stroke();

  // Razor Upper Dragon Fangs
  ctx.fillStyle = impactBW ? '#000000' : '#fffbeb';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#450a0a';
  ctx.lineWidth = 1.8;
  for (let f = 0; f < 5; f++) {
    const fx = 14 + f * 17;
    const fangLen = f === 0 || f === 4 ? 22 : 15;
    ctx.beginPath();
    ctx.moveTo(fx - 6, -6);
    ctx.lineTo(fx, -6 + fangLen);
    ctx.lineTo(fx + 6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Fierce Glowing Slit Dragon Eye
  ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
  ctx.beginPath();
  ctx.ellipse(12, -28, 13, 6.5, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = impactBW ? '#000000' : '#dc2626';
  ctx.beginPath();
  ctx.ellipse(15, -28, 3.2, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing Eastern Dragon Whiskers whipping in thermal shockwind
  ctx.strokeStyle = impactBW ? '#ffffff' : isMagma ? '#fef08a' : '#bae6fd';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const whip = Math.sin(t * 22) * 14;
  ctx.beginPath();
  ctx.moveTo(78, -22);
  ctx.bezierCurveTo(128, -76 + whip, 168, -16 - whip, 214, -54 + whip * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, -18);
  ctx.bezierCurveTo(106, -56 - whip, 148, -6 + whip, 186, -34 - whip * 0.5);
  ctx.stroke();
  ctx.restore();

  // Lower Fanged Dragon Jaw swung wide open
  ctx.save();
  ctx.rotate(0.16 + jawOpen * 0.28);
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = bodyAccent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-46, 12);
  ctx.lineTo(82, 16);
  ctx.lineTo(74, 42);
  ctx.lineTo(14, 48);
  ctx.lineTo(-48, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Razor Lower Dragon Fangs
  ctx.fillStyle = impactBW ? '#000000' : '#fffbeb';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#450a0a';
  ctx.lineWidth = 1.8;
  for (let f = 0; f < 4; f++) {
    const fx = 16 + f * 18;
    const fangLen = f === 3 ? 21 : 14;
    ctx.beginPath();
    ctx.moveTo(fx - 5.5, 16);
    ctx.lineTo(fx, 16 - fangLen);
    ctx.lineTo(fx + 5.5, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawKaidoDragonSakuga(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  isMagma: boolean,
  impactBW: boolean,
  t: number,
  isCut3: boolean,
  bwInvert = false
): void {
  const cy = H * 0.5;
  ctx.save();

  // Swirling Homuragumo (Flame Clouds) framing the widescreen 2.35:1 horizon
  for (let c = 0; c < 9; c++) {
    const cxPos = W * (0.06 + c * 0.115) + Math.sin(t * 5.2 + c * 1.1) * 20;
    const cyPos = c % 2 === 0 ? H * 0.12 : H * 0.88;
    ctx.fillStyle = impactBW
      ? bwInvert
        ? '#000000'
        : '#ffffff'
      : isMagma
        ? 'rgba(234, 88, 12, 0.44)'
        : 'rgba(192, 132, 252, 0.34)';
    ctx.strokeStyle = impactBW
      ? bwInvert
        ? '#ffffff'
        : '#000000'
      : isMagma
        ? '#fde047'
        : '#f472b6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cxPos, cyPos, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // =========================================================================
  // BEAT 1 (CHARGE — Cut 2): Coiled Azure/Flame Dragon opens fanged jaws wide;
  // swirling golden-crimson heat ribbons vortex inward into a blinding sun orb!
  // =========================================================================
  if (!isCut3) {
    const headX = W * 0.3;
    const headY = H * 0.52;
    const mouthX = headX + 94;
    const mouthY = headY + 4;

    // Towering Serpentine Coiled Dragon Body sweeping across the left half
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = isMagma ? '#7c2d12' : '#0c4a6e';
    ctx.lineWidth = 88;
    ctx.beginPath();
    ctx.moveTo(-60, H * 0.92);
    ctx.bezierCurveTo(W * 0.04, H * 0.05, W * 0.24, H * 0.12, W * 0.12, H * 0.58);
    ctx.bezierCurveTo(W * 0.05, H * 0.84, W * 0.22, H * 0.72, headX - 42, headY + 4);
    ctx.stroke();

    ctx.strokeStyle = isMagma ? '#ea580c' : '#0284c7';
    ctx.lineWidth = 64;
    ctx.stroke();

    // Glowing ventral belly ridges / magma veins along coils
    ctx.strokeStyle = isMagma ? '#fef08a' : '#38bdf8';
    ctx.lineWidth = 18;
    ctx.setLineDash([22, 14]);
    ctx.lineDashOffset = -t * 140;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Roaring Kaido Dragon Head with massive jaws spread wide
    drawKaidoDragonHead2D(ctx, headX, headY, 1.08 + p * 0.16, -0.04, 0.65 + p * 0.35, isMagma, false, t);

    // Radiating golden-white shock-lines centered directly on the charging mouth orb!
    drawRadialSpeedLines(
      ctx,
      mouthX,
      mouthY,
      44,
      36 + (1 - p) * 70,
      Math.max(W, H) * 0.85,
      -t * 2.8,
      '#fef08a',
      0.34 + p * 0.36
    );

    // Swirling Golden-Crimson Heat Ribbons vortexing inward from all edges into Kaido's jaws!
    ctx.save();
    ctx.lineCap = 'round';
    for (let r = 0; r < 14; r++) {
      const baseAng = (r / 14) * Math.PI * 2 + t * (2.6 + (r % 3) * 0.45);
      const outerDist = (290 - p * 125) + (r % 3) * 65;
      const midAng = baseAng + 0.52;
      const midDist = outerDist * 0.52;
      const startX = mouthX + Math.cos(baseAng) * outerDist * 1.35;
      const startY = mouthY + Math.sin(baseAng) * outerDist * 0.72;
      const ctrlX = mouthX + Math.cos(midAng) * midDist * 1.15;
      const ctrlY = mouthY + Math.sin(midAng) * midDist * 0.78;

      ctx.strokeStyle = r % 3 === 0 ? '#fef08a' : r % 2 === 0 ? '#f97316' : '#dc2626';
      ctx.lineWidth = 3.5 + p * 4.5 + (r % 2) * 2;
      ctx.globalAlpha = 0.55 + p * 0.4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, mouthX, mouthY);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Converging Thermal Compression Rings snapping inward toward the mouth orb
    for (let k = 0; k < 4; k++) {
      const collapse = 1 - ((t * 2.1 + k * 0.25) % 1);
      const ringR = 26 + collapse * (165 - p * 45);
      ctx.strokeStyle = k % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.lineWidth = 2.5 + (1 - collapse) * 4;
      ctx.globalAlpha = Math.sin(collapse * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(mouthX, mouthY, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Blinding Sun-Like Charge Energy Sphere inside Kaido's roaring jaws!
    const orbR = 32 + p * 64 + Math.sin(t * 54) * 6;
    const haloGrad = ctx.createRadialGradient(mouthX, mouthY, orbR * 0.12, mouthX, mouthY, orbR * 2.2);
    haloGrad.addColorStop(0, '#ffffff');
    haloGrad.addColorStop(0.28, '#fef08a');
    haloGrad.addColorStop(0.58, '#f97316');
    haloGrad.addColorStop(0.82, 'rgba(220, 38, 38, 0.55)');
    haloGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY, orbR * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Pure white incandescent core + cross-star flare inside jaws
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mouthX, mouthY, orbR * 0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4 + p * 3;
    const flareLen = orbR * (1.8 + p * 1.4);
    ctx.beginPath();
    ctx.moveTo(mouthX - flareLen, mouthY);
    ctx.lineTo(mouthX + flareLen, mouthY);
    ctx.moveTo(mouthX, mouthY - flareLen * 0.65);
    ctx.lineTo(mouthX, mouthY + flareLen * 0.65);
    ctx.stroke();

    // Crackling Conqueror's Haki Lightning feeding the Charge Orb (purple-violet around Flame Dragon's blaze!)
    for (let b = 0; b < (isMagma ? 6 : 4); b++) {
      const ang = (b / (isMagma ? 6 : 4)) * Math.PI * 2 + t * 5.2;
      drawHakiLightningBolt2D(
        ctx,
        mouthX + Math.cos(ang) * 290,
        mouthY + Math.sin(ang) * 165,
        mouthX,
        mouthY,
        t * 16 + b * 2.9,
        isMagma ? '#3b0764' : '#09090b',
        isMagma ? (b % 2 === 0 ? '#c084fc' : '#a855f7') : '#ef4444',
        isMagma ? 5.4 : 4.8
      );
    }
    ctx.restore();

    // Beat 1 Manga Kanji Charge Callout (`熱息・ボロブレス!!`)
    drawMangaImpactCallout(
      ctx,
      '熱息・ボロブレス!!',
      W * 0.74,
      H * 0.22,
      0.7 + p * 0.16,
      isMagma ? '#ef4444' : '#f97316',
      false,
      false,
      0.06
    );
    ctx.restore();
    return;
  }

  // =========================================================================
  // BEAT 2 (p: 0.00–0.64): KAMEHAMEHA BOLO BREATH FULL-WIDESCREEN ERUPTION!
  // BEAT 3 (p: 0.64–1.00): MOUNTAIN-VAPORIZING HORIZON FIREBALL CATACLYSM!
  // =========================================================================
  const isBeat3 = p >= 0.64;
  const beat2P = Math.min(1, p / 0.64);
  const beat3P = isBeat3 ? Math.min(1, (p - 0.64) / 0.36) : 0;

  if (!isBeat3) {
    // Anchor Kaido's roaring fanged dragon head on the left edge firing across the full 2.35:1 frame!
    const headX = W * 0.1;
    const headY = H * 0.55;
    const beamAngle = -0.055; // heroic slight upward diagonal Kamehameha trajectory!
    const mouthX = headX + 74;
    const mouthY = headY - 2;
    const beamReach = W * (0.42 + Math.min(1, beat2P * 3.4) * 0.82);
    const beamHalfH = (74 + beat2P * 44 + Math.sin(t * 52) * 8) * (isMagma ? 1.24 : 1.0);

    // Dragon coils bracing on far left
    ctx.save();
    ctx.strokeStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : isMagma ? '#c2410c' : '#0284c7';
    ctx.lineWidth = 74;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-80, H * 0.96);
    ctx.quadraticCurveTo(W * 0.01, H * 0.22, headX - 24, headY + 12);
    ctx.stroke();
    ctx.restore();

    drawKaidoDragonHead2D(ctx, headX, headY, 1.02, beamAngle, 1.0, isMagma, impactBW, t);

    // Draw the Colossal Kamehameha Bolo Breath Fire Beam in Beam-Local Coordinates!
    ctx.save();
    ctx.translate(mouthX, mouthY);
    ctx.rotate(beamAngle);

    // 1. Roaring Outer Molten Orange-Scarlet Flame Aura & Borders
    const bGrad = ctx.createLinearGradient(0, -beamHalfH * 1.45, 0, beamHalfH * 1.45);
    if (impactBW) {
      const ink = bwInvert ? '#000000' : '#ffffff';
      const inv = bwInvert ? '#ffffff' : '#000000';
      bGrad.addColorStop(0, 'rgba(0,0,0,0)');
      bGrad.addColorStop(0.18, ink);
      bGrad.addColorStop(0.38, inv);
      bGrad.addColorStop(0.5, ink);
      bGrad.addColorStop(0.62, inv);
      bGrad.addColorStop(0.82, ink);
      bGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      bGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
      bGrad.addColorStop(0.14, isMagma ? '#b91c1c' : '#dc2626');
      bGrad.addColorStop(0.28, '#f97316');
      bGrad.addColorStop(0.42, '#fde047');
      bGrad.addColorStop(0.5, '#ffffff');
      bGrad.addColorStop(0.58, '#fde047');
      bGrad.addColorStop(0.72, '#f97316');
      bGrad.addColorStop(0.86, isMagma ? '#b91c1c' : '#dc2626');
      bGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    }
    ctx.fillStyle = bGrad;
    ctx.fillRect(0, -beamHalfH * 1.45, beamReach, beamHalfH * 2.9);

    // 2. Serrated Roaring Orange-Scarlet Flame Borders (upper & lower turbulent tongues!)
    if (!impactBW) {
      for (const side of [-1, 1]) {
        ctx.fillStyle = side < 0 ? 'rgba(239, 68, 68, 0.78)' : 'rgba(249, 115, 22, 0.78)';
        ctx.beginPath();
        ctx.moveTo(0, side * beamHalfH * 0.72);
        const segs = 22;
        for (let s = 1; s <= segs; s++) {
          const sxPos = (s / segs) * beamReach;
          const wave = Math.sin(s * 1.9 - t * 38 + side * 2) * 26 + (s % 2 === 0 ? 18 : -8);
          ctx.lineTo(sxPos, side * (beamHalfH * 0.96 + wave));
        }
        ctx.lineTo(beamReach, side * beamHalfH * 0.45);
        ctx.lineTo(0, side * beamHalfH * 0.45);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Blinding White-Gold Incandescent Core Jet + High-Velocity Internal Plasma Streaks
    ctx.fillStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#fffbeb';
    ctx.fillRect(0, -beamHalfH * 0.34, beamReach, beamHalfH * 0.68);

    ctx.strokeStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#ffffff';
    ctx.lineCap = 'round';
    for (let st = 0; st < 8; st++) {
      const syOff = ((st / 7) - 0.5) * beamHalfH * 1.15;
      const sxStart = ((t * 1450 + st * 170) % (beamReach + 240)) - 220;
      ctx.lineWidth = 3 + (st % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(Math.max(0, sxStart), syOff);
      ctx.lineTo(Math.min(beamReach, sxStart + 210), syOff);
      ctx.stroke();
    }

    // 4. 5 Glowing Mach Compression Ovals pulsing & racing across the 2.35:1 widescreen beam!
    const machSlide = (beat2P * 2.15) % 0.2;
    for (let r = 0; r < 5; r++) {
      const frac = Math.min(0.96, 0.08 + r * 0.2 + machSlide);
      const rx = frac * beamReach;
      const ry = beamHalfH * (0.98 + frac * 0.42);
      const rw = 22 + frac * 20;

      ctx.strokeStyle = impactBW
        ? bwInvert
          ? '#ffffff'
          : '#000000'
        : r % 2 === 0
          ? '#f97316'
          : '#dc2626';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.ellipse(rx, 0, rw, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#fef08a';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(rx, 0, rw * 0.92, ry * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Blinding Dragon-Mouth Kamehameha Eruption Flare Starburst
    const muzzleR = beamHalfH * 1.15;
    if (!impactBW) {
      const mGrad = ctx.createRadialGradient(8, 0, 12, 8, 0, muzzleR * 1.55);
      mGrad.addColorStop(0, '#ffffff');
      mGrad.addColorStop(0.35, '#fef08a');
      mGrad.addColorStop(0.7, '#f97316');
      mGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(8, 0, muzzleR * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Crackling Lightning tearing along & wrapping around the colossal beam (royal purple around Flame Dragon blaze!)
    for (let b = 0; b < (isMagma ? 8 : 6); b++) {
      const x0 = (b / (isMagma ? 8 : 6)) * beamReach * 0.78;
      const x1 = x0 + beamReach * 0.34;
      const ySign = b % 2 === 0 ? -1 : 1;
      drawHakiLightningBolt2D(
        ctx,
        x0,
        ySign * beamHalfH * (isMagma ? 0.92 : 0.55),
        x1,
        -ySign * beamHalfH * (isMagma ? 1.08 : 0.78),
        t * 24 + b * 3.1,
        impactBW ? '#000000' : isMagma ? '#3b0764' : '#09090b',
        impactBW ? '#ffffff' : isMagma ? (b % 2 === 0 ? '#c084fc' : '#a855f7') : '#ef4444',
        isMagma ? 6.2 : 5.5
      );
    }
    ctx.restore();

    // Screen-Shaking White-Gold Eruption Flash at the exact onset of Beat 2!
    if (p < 0.14 && !impactBW) {
      const flashAlpha = (1 - p / 0.14) * 0.86;
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      const fGrad = ctx.createRadialGradient(mouthX + 120, cy, 20, mouthX + 120, cy, W * 0.85);
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.45, '#fef08a');
      fGrad.addColorStop(1, 'rgba(249, 115, 22, 0.25)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(-40, -40, W + 80, H + 80);
      ctx.restore();
    }
  } else {
    // =========================================================================
    // BEAT 3 (p: 0.64–1.00): MOUNTAIN-VAPORIZING CATACLYSM!
    // Blinding horizon fireball mushroom cloud + kanji callout (`熱息・壊滅!!`)
    // =========================================================================
    const horizonY = H * 0.82;
    const blastX = W * 0.7;
    const blastY = H * 0.64;

    // 1. Incoming Bolo Breath Beam roaring from the left straight into the horizon detonation!
    const beamH = 82 * (1 - beat3P * 0.25);
    const inGrad = ctx.createLinearGradient(0, blastY - beamH, 0, blastY + beamH);
    inGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    inGrad.addColorStop(0.24, impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#ea580c');
    inGrad.addColorStop(0.5, impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#ffffff');
    inGrad.addColorStop(0.76, impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#facc15');
    inGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = inGrad;
    ctx.fillRect(-40, blastY - beamH, blastX + 40, beamH * 2);

    // 2. Jagged Wano Mountain / Onigashima Silhouette Ridge being vaporized!
    ctx.fillStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#0b0a14';
    ctx.beginPath();
    ctx.moveTo(-40, H + 40);
    ctx.lineTo(-40, horizonY + 12);
    ctx.lineTo(W * 0.14, horizonY - 46);
    ctx.lineTo(W * 0.28, horizonY - 12);
    ctx.lineTo(W * 0.44, horizonY - 72);
    ctx.lineTo(W * 0.56, horizonY - 22);
    ctx.lineTo(W * 0.72, horizonY - 8);
    ctx.lineTo(W * 0.88, horizonY - 64);
    ctx.lineTo(W + 40, horizonY - 18);
    ctx.lineTo(W + 40, H + 40);
    ctx.closePath();
    ctx.fill();

    // 3. Colossal Mushroom Cloud Stem + Billowing Horizon Fireball Cap!
    const stemW = 64 + beat3P * 52;
    const capY = H * (0.34 - beat3P * 0.1);
    const capRx = 165 + beat3P * 145;
    const capRy = 74 + beat3P * 58;

    // Rising incandescent mushroom stem
    const stemGrad = ctx.createLinearGradient(blastX - stemW, 0, blastX + stemW, 0);
    if (impactBW) {
      const ink = bwInvert ? '#000000' : '#ffffff';
      const inv = bwInvert ? '#ffffff' : '#000000';
      stemGrad.addColorStop(0, ink);
      stemGrad.addColorStop(0.5, inv);
      stemGrad.addColorStop(1, ink);
    } else {
      stemGrad.addColorStop(0, '#dc2626');
      stemGrad.addColorStop(0.28, '#f97316');
      stemGrad.addColorStop(0.5, '#fffbeb');
      stemGrad.addColorStop(0.72, '#f97316');
      stemGrad.addColorStop(1, '#dc2626');
    }
    ctx.fillStyle = stemGrad;
    ctx.beginPath();
    ctx.moveTo(blastX - stemW * 1.15, horizonY + 18);
    ctx.quadraticCurveTo(blastX - stemW * 0.55, (horizonY + capY) * 0.52, blastX - stemW * 0.78, capY + 12);
    ctx.lineTo(blastX + stemW * 0.78, capY + 12);
    ctx.quadraticCurveTo(blastX + stemW * 0.55, (horizonY + capY) * 0.52, blastX + stemW * 1.15, horizonY + 18);
    ctx.closePath();
    ctx.fill();

    // Billowing Fiery Mushroom Cloud Cap (multi-lobed anime cataclysm!)
    const lobes: Array<[number, number, number, number]> = [
      [0, 0, capRx, capRy],
      [-capRx * 0.56, 16, capRx * 0.52, capRy * 0.72],
      [capRx * 0.56, 16, capRx * 0.52, capRy * 0.72],
      [0, -capRy * 0.36, capRx * 0.68, capRy * 0.78],
    ];
    for (const [lx, ly, rx, ry] of lobes) {
      const capGrad = ctx.createRadialGradient(
        blastX + lx,
        capY + ly - ry * 0.2,
        12,
        blastX + lx,
        capY + ly,
        rx
      );
      if (impactBW) {
        capGrad.addColorStop(0, bwInvert ? '#000000' : '#ffffff');
        capGrad.addColorStop(0.65, bwInvert ? '#ffffff' : '#000000');
        capGrad.addColorStop(1, bwInvert ? '#000000' : '#ffffff');
      } else {
        capGrad.addColorStop(0, '#ffffff');
        capGrad.addColorStop(0.32, '#fef08a');
        capGrad.addColorStop(0.68, '#f97316');
        capGrad.addColorStop(1, '#b91c1c');
      }
      ctx.fillStyle = capGrad;
      ctx.strokeStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(blastX + lx, capY + ly, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Blinding Horizon Fireball Core Dome + Sweeping Mach Blast Rings
    const domeR = 135 + beat3P * 185;
    if (!impactBW) {
      const domeGrad = ctx.createRadialGradient(blastX, blastY, 16, blastX, blastY, domeR);
      domeGrad.addColorStop(0, '#ffffff');
      domeGrad.addColorStop(0.34, '#fef08a');
      domeGrad.addColorStop(0.66, '#f97316');
      domeGrad.addColorStop(0.9, 'rgba(220, 38, 38, 0.45)');
      domeGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(blastX, blastY, domeR, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let s = 0; s < 3; s++) {
      const srX = 160 + s * 115 + beat3P * 260;
      const srY = 26 + s * 14 + beat3P * 24;
      ctx.strokeStyle = impactBW
        ? bwInvert
          ? '#000000'
          : '#ffffff'
        : s === 0
          ? '#ffffff'
          : '#fde047';
      ctx.lineWidth = 7 - s * 1.8;
      ctx.beginPath();
      ctx.ellipse(blastX, horizonY - 8, srX, srY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Vaporized Mountain Rock Shards blasted skyward + Conqueror's Lightning
    for (let d = 0; d < 12; d++) {
      const ang = -Math.PI * (0.12 + (d / 11) * 0.76);
      const dist = 120 + beat3P * (220 + (d % 3) * 85);
      const dx = blastX + Math.cos(ang) * dist;
      const dy = blastY + Math.sin(ang) * dist * 0.72;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(t * 7 + d * 1.3);
      ctx.fillStyle = impactBW ? (bwInvert ? '#ffffff' : '#000000') : '#1c1917';
      ctx.strokeStyle = impactBW ? (bwInvert ? '#000000' : '#ffffff') : '#f97316';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.lineTo(14, -14);
      ctx.lineTo(18, 10);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (let b = 0; b < (isMagma ? 7 : 5); b++) {
      const ang = -Math.PI * (0.08 + b * (isMagma ? 0.14 : 0.2));
      drawHakiLightningBolt2D(
        ctx,
        blastX,
        blastY,
        blastX + Math.cos(ang) * 460,
        blastY + Math.sin(ang) * 290,
        t * 22 + b * 2.7,
        impactBW ? '#000000' : isMagma ? '#3b0764' : '#09090b',
        impactBW ? '#ffffff' : isMagma ? (b % 2 === 0 ? '#c084fc' : '#a855f7') : '#ef4444',
        isMagma ? 6.6 : 6
      );
    }

    // Beat 3 Mountain-Vaporizing Kanji Callout (`熱息・壊滅!!`)
    drawMangaImpactCallout(
      ctx,
      '熱息・壊滅!!',
      W * 0.22,
      H * 0.24,
      0.86 + beat3P * 0.2,
      '#ef4444',
      impactBW,
      bwInvert,
      -0.09
    );
  }

  ctx.restore();
}

function drawKamusariDivineDeparture(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  isRoger: boolean,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  const crimsonCore = isRoger ? '#ac0016' : '#e11d48';
  const rimAccent = isRoger ? '#ff1735' : '#fb7185';

  if (!isCut3) {
    // Cut 2: Gryphon / Supreme Blade Ace condensing an abyssal Red-Black Conqueror Singularity -> launching Giant Crescent Wave!
    const originX = W * 0.22;
    const slashX = W * (0.34 + p * 0.54);

    // Crushed deck / sea shock-trench trailing under the flying Kamusari wave
    ctx.strokeStyle = rimAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(originX - 60, H * 0.84);
    ctx.lineTo(slashX + 60, H * 0.84);
    ctx.stroke();

    // Sweeping Saber silhouette & crimson-black Haki glint on the left
    ctx.save();
    ctx.translate(originX, cy + 12);
    ctx.rotate(-0.65 + p * 1.15);
    ctx.fillStyle = '#090208';
    ctx.strokeStyle = rimAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, -7);
    ctx.quadraticCurveTo(95, -22, 185, 0);
    ctx.quadraticCurveTo(95, 10, -24, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Giant Forward-Rushing Red-Black KAMUSARI Crescent Slash Wave!
    const cScale = 0.78 + p * 0.56;
    ctx.save();
    ctx.translate(slashX, cy);
    ctx.rotate(isRoger ? -0.14 : 0.14);
    ctx.scale(cScale, cScale);

    // Abyssal pitch-black Conqueror aura body
    ctx.fillStyle = '#070108';
    ctx.strokeStyle = crimsonCore;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-84, -148);
    ctx.quadraticCurveTo(136, -12, -84, 148);
    ctx.quadraticCurveTo(38, -8, -84, -148);
    ctx.fill();
    ctx.stroke();

    // Blazing scarlet-gold inner razor arc
    ctx.fillStyle = isRoger ? '#ff3443' : '#ffe4e6';
    ctx.beginPath();
    ctx.moveTo(-48, -118);
    ctx.quadraticCurveTo(96, -8, -48, 118);
    ctx.quadraticCurveTo(32, -6, -48, -118);
    ctx.fill();
    ctx.restore();

    for (let b = 0; b < 6; b++) {
      drawHakiLightningBolt2D(
        ctx,
        slashX + 20,
        cy + (b - 2.5) * 38,
        slashX - 240,
        cy + (b - 2.5) * 62,
        t * 20 + b * 2.1,
        '#070108',
        b % 2 === 0 ? crimsonCore : rimAccent,
        5.5
      );
    }
  } else {
    // Cut 3: Gargantuan Widescreen-Splitting Red-Black KAMUSARI Slash Cataclysm!
    if (!impactBW) {
      // Displaced anime slash-shear bands across the horizon
      for (let s = 0; s < 3; s++) {
        ctx.fillStyle = s === 1 ? 'rgba(225, 29, 72, 0.24)' : 'rgba(9, 2, 12, 0.45)';
        ctx.fillRect((s % 2 === 0 ? 1 : -1) * p * 42, H * (0.16 + s * 0.24), W, H * 0.2);
      }
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(isRoger ? -0.2 : -0.16);
    const span = W * 0.68;
    const thick = 56 + p * 74;

    // Outer scarlet-crimson Conqueror aura crescent
    ctx.fillStyle = impactBW ? '#ffffff' : crimsonCore;
    ctx.beginPath();
    ctx.moveTo(-span, 34);
    ctx.quadraticCurveTo(0, -thick * 1.9, span, -34);
    ctx.quadraticCurveTo(0, thick * 0.65, -span, 34);
    ctx.fill();

    // Mid pitch-black Supreme King Haki core
    ctx.fillStyle = impactBW ? '#000000' : '#08010a';
    ctx.beginPath();
    ctx.moveTo(-span * 0.96, 28);
    ctx.quadraticCurveTo(0, -thick * 1.35, span * 0.96, -28);
    ctx.quadraticCurveTo(0, thick * 0.35, -span * 0.96, 28);
    ctx.fill();

    // Inner razor white-gold blade flash
    ctx.fillStyle = impactBW ? '#ffffff' : isRoger ? '#ff3443' : '#fff1f2';
    ctx.beginPath();
    ctx.moveTo(-span * 0.92, 22);
    ctx.quadraticCurveTo(0, -thick * 0.85, span * 0.92, -22);
    ctx.quadraticCurveTo(0, -thick * 0.35, -span * 0.92, 22);
    ctx.fill();
    ctx.restore();

    // Thick Red-Black Conqueror Lightning Web exploding corner-to-corner!
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2 + t * 6;
      drawHakiLightningBolt2D(
        ctx,
        cx,
        cy,
        cx + Math.cos(a) * 520,
        cy + Math.sin(a) * 250,
        t * 22 + b * 2.9,
        impactBW ? '#000000' : '#070108',
        impactBW ? '#ffffff' : b % 2 === 0 ? crimsonCore : rimAccent,
        6.5
      );
    }
  }
  ctx.restore();
}

function drawZoroKingOfHellDragon(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  // Coiled Emerald-Black King of Hell Eastern Dragon spiraling across the frame!
  const coils = isCut3 ? 26 : 20;
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = impactBW
      ? pass === 0
        ? '#ffffff'
        : '#000000'
      : pass === 0
        ? '#10b981'
        : '#050c09';
    ctx.lineWidth = (isCut3 ? 52 : 38) * (pass === 0 ? 1 : 0.58);
    ctx.beginPath();
    for (let i = 0; i <= coils; i++) {
      const u = i / coils;
      const reach = isCut3 ? 1 : 0.35 + p * 0.65;
      const curU = u * reach;
      const dx = W * (0.1 + curU * 0.78);
      const dy = cy + Math.sin(curU * Math.PI * 3.2 - t * 14) * (isCut3 ? 92 : 68);
      if (i === 0) ctx.moveTo(dx, dy);
      else ctx.lineTo(dx, dy);
    }
    ctx.stroke();
  }

  // Roaring Emerald-Black Dragon Head with blazing crimson eyes & emerald hellfire mane!
  const headU = isCut3 ? 1 : 0.35 + p * 0.65;
  const headX = W * (0.1 + headU * 0.78);
  const headY = cy + Math.sin(headU * Math.PI * 3.2 - t * 14) * (isCut3 ? 92 : 68);
  ctx.save();
  ctx.translate(headX, headY);
  const hScale = isCut3 ? 1.22 + p * 0.32 : 0.94;
  ctx.scale(hScale, hScale);
  ctx.fillStyle = impactBW ? '#000000' : '#04120c';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#4ade80';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-48, -28);
  ctx.lineTo(64, -22);
  ctx.lineTo(44, -2);
  ctx.lineTo(66, 20);
  ctx.lineTo(-42, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(8, -11, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // En-Ou Santoryu Triple Emerald-Crimson Conqueror Sword Slashes + Green Hellfire Wisps!
  const slashScale = isCut3 ? 1.05 + p * 0.75 : 0.62 + p * 0.45;
  drawZoroDragonSlashShot(ctx, cx, cy, slashScale, '#22c55e', impactBW, t * 1.3, 3, '#e11d48');

  // Red-Black & Emerald-White King of Hell Conqueror Lightning!
  for (let b = 0; b < (isCut3 ? 6 : 4); b++) {
    const a = (b / 6) * Math.PI * 2 + t * 7;
    drawHakiLightningBolt2D(
      ctx,
      cx,
      cy,
      cx + Math.cos(a) * 460,
      cy + Math.sin(a) * 220,
      t * 19 + b * 2.5,
      impactBW ? '#000000' : '#070309',
      impactBW ? '#ffffff' : b % 2 === 0 ? '#22c55e' : '#e11d48',
      5.5
    );
  }
  ctx.restore();
}

function drawZoroHiryuuKaenSlash(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Swirling Dragon Flame Ribbons
  const scale = isCut3 ? 0.78 + p * 0.82 : 0.55 + p * 0.45;
  drawZoroDragonSlashShot(ctx, cx, cy, scale, '#f97316', impactBW, t * 1.4, 3, '#fef08a');
  if (!impactBW) {
    for (let f = 0; f < 6; f++) {
      const r = (95 + f * 30) * (isCut3 ? 0.7 + p * 0.7 : 0.65 + p * 0.3);
      ctx.strokeStyle = f % 2 === 0 ? '#ea580c' : '#fde047';
      ctx.lineWidth = 8 - f;
      ctx.beginPath();
      ctx.arc(cx, cy, r, t * 7 + f, t * 7 + f + Math.PI * 1.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawNamiTornadoTempo(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  ctx.save();
  const rings = isCut3 ? 11 : 7;
  for (let r = 0; r < rings; r++) {
    const frac = r / rings;
    const ry = H * (0.9 - frac * 0.78);
    const rw = (38 + frac * (isCut3 ? 210 + p * 95 : 155)) * (0.85 + Math.sin(t * 14 + r) * 0.1);
    ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#22d3ee' : '#e0f2fe';
    ctx.lineWidth = isCut3 ? 7 - frac * 3 : 4.5;
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(t * 16 + r) * 18, ry, rw, rw * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawUsoppImpactWolf(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  if (!isCut3) {
    // Cut 2: Pop Green emerald vine burst & sniper lock-on
    const r = 140 - p * 56;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let v = 0; v < 8; v++) {
      const a = (v / 8) * Math.PI * 2 + t * 3;
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.cos(a + 0.4) * 90, cy + Math.sin(a + 0.4) * 65, cx + Math.cos(a) * (120 + p * 90), cy + Math.sin(a) * (85 + p * 60));
      ctx.stroke();
    }
  } else {
    // Cut 3: Impact Wolf emerald grass silhouette + sonic nose shockwave rings!
    for (let r = 0; r < 5; r++) {
      const rr = (75 + r * 52) * (0.55 + p * 0.9);
      ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#4ade80' : '#67e8f9';
      ctx.lineWidth = 7 - r;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    const wScale = 0.72 + p * 0.85;
    ctx.translate(cx, cy);
    ctx.scale(wScale, wScale);
    ctx.fillStyle = impactBW ? '#ffffff' : '#16a34a';
    ctx.strokeStyle = impactBW ? '#000000' : '#bbf7d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-78, -58);
    ctx.lineTo(-34, -125);
    ctx.lineTo(-10, -68);
    ctx.lineTo(10, -68);
    ctx.lineTo(34, -125);
    ctx.lineTo(78, -58);
    ctx.lineTo(92, 18);
    ctx.lineTo(0, 74);
    ctx.lineTo(-92, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-32, -16, 10, 0, Math.PI * 2);
    ctx.arc(32, -16, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBlackbeardBlackHole(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.52;
  ctx.save();
  const r = (isCut3 ? 165 : 105) + p * 85;
  if (!impactBW) {
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, r * 1.4);
    grad.addColorStop(0, '#020005');
    grad.addColorStop(0.5, '#3b0764');
    grad.addColorStop(0.82, '#7e22ce');
    grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let s = 0; s < 14; s++) {
    const a = (s / 14) * Math.PI * 2 - t * 6.5;
    const dist = r * (1.3 - ((p * 0.85 + s * 0.11) % 0.78));
    ctx.strokeStyle = impactBW ? '#ffffff' : s % 2 === 0 ? '#a855f7' : '#090214';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(cx, cy, dist, a, a + 0.95);
    ctx.stroke();
    ctx.fillStyle = impactBW ? '#ffffff' : '#1e1b4b';
    ctx.fillRect(cx + Math.cos(a) * dist - 8, cy + Math.sin(a) * dist * 0.72 - 8, 16, 16);
  }
  ctx.restore();
}

function drawWhitebeardSeaquakeTsunami(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  // Towering twin Marineford ocean tsunami waves curling inward from left & right!
  const crestReach = isCut3 ? 0.34 + p * 0.22 : 0.18 + p * 0.16;
  for (const side of [-1, 1]) {
    const baseX = side < 0 ? 0 : W;
    const tipX = side < 0 ? W * crestReach : W * (1 - crestReach);
    const waveH = isCut3 ? H * (0.86 + p * 0.12) : H * 0.72;
    ctx.fillStyle = impactBW ? '#ffffff' : '#0369a1';
    ctx.strokeStyle = impactBW ? '#000000' : '#e0f2fe';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(baseX, H);
    ctx.quadraticCurveTo(baseX + side * 140, H - waveH, tipX, H - waveH * 0.82);
    ctx.quadraticCurveTo(tipX - side * 42, H - waveH * 0.4, baseX + side * 40, H);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawWhitebeardQuakeFractures(ctx, W, H, isCut3 ? 0.75 + p * 0.65 : 0.4 + p * 0.35, impactBW, t);
  ctx.restore();
}

function drawFujitoraHorizonTiger(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cy = H * 0.5;
  ctx.save();
  // Horizontal Zushi-Zushi gravity sword-press wave sweeping left-to-right!
  const waveX = W * (isCut3 ? 0.25 + p * 0.78 : 0.15 + p * 0.55);
  const gGrad = ctx.createLinearGradient(0, cy, waveX, cy);
  gGrad.addColorStop(0, 'rgba(147, 51, 234, 0)');
  gGrad.addColorStop(0.55, impactBW ? '#ffffff' : '#7e22ce');
  gGrad.addColorStop(1, '#e9d5ff');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, cy - (isCut3 ? 68 : 40), waveX, isCut3 ? 136 : 80);

  for (let b = 0; b < 5; b++) {
    const rx = waveX - b * 48;
    if (rx < 0) continue;
    ctx.strokeStyle = impactBW ? '#000000' : b % 2 === 0 ? '#c084fc' : '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(rx, cy, 22, isCut3 ? 95 + p * 45 : 64, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  }
  // Levitated gravity rubble shards
  for (let d = 0; d < 10; d++) {
    const dx = (waveX * ((d * 0.13 + 0.15) % 0.95));
    const dy = cy + Math.sin(t * 9 + d * 2.1) * 90;
    ctx.fillStyle = impactBW ? '#ffffff' : '#475569';
    ctx.fillRect(dx - 9, dy - 9, 18, 18);
  }
  ctx.restore();
}

function drawThunderStormNova(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  accent: string,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const boltCount = isCut3 ? 8 : 5;
  for (let i = 0; i < boltCount; i++) {
    const sx = (W / (boltCount + 1)) * (i + 1);
    const sy = i % 2 === 0 ? -10 : H + 10;
    drawHakiLightningBolt2D(
      ctx,
      sx,
      sy,
      cx,
      cy,
      t * 16 + i * 2.3,
      '#ffffff',
      impactBW ? '#ffffff' : accent,
      isCut3 ? 6 : 4
    );
  }
  const novaR = isCut3 ? 72 + p * 95 : 44 + p * 38;
  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, novaR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, impactBW ? '#ffffff' : accent);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, novaR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSengokuBaseFleetJustice(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.52;
  ctx.save();

  // White & Gold Fleet Admiral Epaulet Cape Silhouette + Seagull Helm Crest Gleam!
  ctx.save();
  ctx.translate(cx, cy - 10);
  // White Marine Justice Coat Silhouette
  ctx.fillStyle = impactBW ? '#ffffff' : 'rgba(248, 250, 252, 0.24)';
  ctx.strokeStyle = impactBW ? '#000000' : '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-210, 125);
  ctx.lineTo(-140, -64);
  ctx.lineTo(140, -64);
  ctx.lineTo(210, 125);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin Gold Epaulets
  for (const side of [-1, 1]) {
    ctx.fillStyle = impactBW ? '#000000' : '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(side * 126 - 32, -74, 64, 24, 10);
    ctx.fill();
    ctx.stroke();
  }

  // Seagull Helm Crest Gleam overhead
  ctx.fillStyle = impactBW ? '#ffffff' : '#f8fafc';
  ctx.strokeStyle = impactBW ? '#000000' : '#eab308';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-72, -88);
  ctx.quadraticCurveTo(-24, -138, 0, -104);
  ctx.quadraticCurveTo(24, -138, 72, -88);
  ctx.quadraticCurveTo(22, -106, 0, -82);
  ctx.quadraticCurveTo(-22, -106, -72, -88);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tactical Marine "JUSTICE" (正義) Calligraphy Seal + Harbor-Shattering Conqueror Shock-Punch!
  const sealR = isCut3 ? 98 + p * 82 : 68 + p * 34;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#1e3a8a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, sealR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = impactBW ? '#000000' : '#facc15';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.font = '900 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = impactBW ? '#000000' : '#fef08a';
  ctx.strokeStyle = impactBW ? '#ffffff' : '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeText('正義', cx, cy - 6);
  ctx.fillText('正義', cx, cy - 6);

  if (isCut3) {
    // Shattering Marineford harbor ground stone slabs + gold-white shock ring!
    for (let s = 0; s < 12; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const sx = cx + side * (60 + ((s * 53) % 340)) * (0.4 + p * 0.7);
      const sy = H * 0.88 - p * (55 + (s % 4) * 35);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 7 * side + s);
      ctx.fillStyle = impactBW ? '#ffffff' : '#475569';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-16, -10, 32, 20);
      ctx.strokeRect(-16, -10, 32, 20);
      ctx.restore();
    }
    drawAnimeColossalFist(ctx, cx, cy + 28, 0.72 + p * 0.68, false, '#facc15', impactBW, t, 0);
  }
  ctx.restore();
}

function drawBigMomIkokuSpear(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  // Base Form 1 (`Maser Cannon: Misery Tam Hợp`): Triple-Homie Hyper-Plasma Maser Laser Beam piercing across the entire widescreen cinema frame!
  const muzzleX = isCut3 ? W * 0.14 : W * 0.22;
  const cy = H * 0.52;
  ctx.save();

  // Triple-Homie Convergence Muzzle (1:1 Prometheus + Storm-Cloud Homie + Pink-Flaming Napoleon Broadsword!)
  const homieSpread = isCut3 ? 52 : 78 - p * 24;
  drawAnimePrometheus1to1(ctx, muzzleX - 38, cy - homieSpread, 0.64, impactBW, t);
  drawAnimeZeus1to1(ctx, muzzleX - 34, cy + homieSpread, 0.66, impactBW, t, true);

  // Horizontal Pink-Flaming Napoleon Saber Tip pointing straight down the Maser Laser axis!
  ctx.save();
  ctx.translate(muzzleX - 66, cy);
  ctx.fillStyle = impactBW ? '#000000' : '#0f172a';
  ctx.strokeStyle = '#f472b6';
  ctx.lineWidth = 3;
  ctx.fillRect(-16, -28, 22, 56);
  ctx.strokeRect(-16, -28, 22, 56);
  ctx.fillStyle = impactBW ? '#ffffff' : '#ec4899';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, -15);
  ctx.lineTo(96, 0);
  ctx.lineTo(6, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tri-Elemental Hyper-Plasma Maser Laser Beam piercing across the widescreen cinema frame!
  const reachX = isCut3 ? W + 40 : muzzleX + (W - muzzleX) * Math.min(1, 0.28 + p * 0.82);
  const beamH = isCut3 ? 96 + p * 98 : 42 + p * 34;

  const beamGrad = ctx.createLinearGradient(0, cy - beamH * 0.6, 0, cy + beamH * 0.6);
  beamGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
  beamGrad.addColorStop(0.18, impactBW ? '#ffffff' : '#f97316');
  beamGrad.addColorStop(0.34, impactBW ? '#000000' : '#ec4899');
  beamGrad.addColorStop(0.5, '#ffffff');
  beamGrad.addColorStop(0.66, impactBW ? '#000000' : '#a855f7');
  beamGrad.addColorStop(0.82, impactBW ? '#ffffff' : '#fde047');
  beamGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(muzzleX, cy - beamH * 0.34);
  ctx.lineTo(reachX, cy - beamH * 0.56);
  ctx.lineTo(reachX, cy + beamH * 0.56);
  ctx.lineTo(muzzleX, cy + beamH * 0.34);
  ctx.closePath();
  ctx.fill();

  // Razor blinding white-hot Maser Laser Core
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(muzzleX, cy - beamH * 0.14, Math.max(0, reachX - muzzleX), beamH * 0.28);

  // Double-helix solar flame & soul-magenta plasma coils spiraling down the beam!
  for (const phase of [0, Math.PI]) {
    ctx.strokeStyle = impactBW ? '#000000' : phase === 0 ? '#fef08a' : '#f472b6';
    ctx.lineWidth = isCut3 ? 6 : 4;
    ctx.beginPath();
    const steps = 22;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const bx = muzzleX + (reachX - muzzleX) * u;
      const by = cy + Math.sin(u * 14 - t * 24 + phase) * (beamH * 0.38);
      if (s === 0) ctx.moveTo(bx, by);
      else ctx.lineTo(bx, by);
    }
    ctx.stroke();
  }

  // Supersonic elliptical Maser shock-collars & Conqueror Haki lightning along the laser!
  const ringCount = isCut3 ? 6 : 4;
  for (let r = 0; r < ringCount; r++) {
    const rx = muzzleX + (reachX - muzzleX) * (0.12 + r * 0.16);
    ctx.strokeStyle = impactBW ? '#000000' : r % 2 === 0 ? '#fef08a' : '#e879f9';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(rx, cy, 20, beamH * (0.48 + r * 0.05), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Muzzle Tri-Homie fusion burst star
  const muzzleR = isCut3 ? 68 + p * 26 : 52 + p * 18;
  if (!impactBW) {
    const mGrad = ctx.createRadialGradient(muzzleX, cy, 6, muzzleX, cy, muzzleR);
    mGrad.addColorStop(0, '#ffffff');
    mGrad.addColorStop(0.45, '#fef08a');
    mGrad.addColorStop(0.78, '#ec4899');
    mGrad.addColorStop(1, 'rgba(236, 72, 153, 0)');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(muzzleX, cy, muzzleR, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHakiLightningBolt2D(ctx, muzzleX, cy, Math.min(W, reachX), cy - 14, t * 22, '#09090b', '#f43f5e', 5.5);
  drawHakiLightningBolt2D(ctx, muzzleX, cy, Math.min(W, reachX), cy + 16, t * 19 + 2.3, '#fef08a', '#a855f7', 4.5);
  ctx.restore();
}

function drawSovereignSingleSlash(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  style: 'shanks_gryphon' | 'roger_ace' | 'rayleigh_ryuo',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (style === 'rayleigh_ryuo') {
    // Sabaody Light-Speed Intercept: golden light beams parried by silver saber -> Internal Destruction Ryuo shockwave palm!
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(W, cy + i * 48);
      ctx.lineTo(cx, cy);
      ctx.stroke();
    }
    const r = isCut3 ? 95 + p * 165 : 52 + p * 68;
    ctx.strokeStyle = impactBW ? '#000000' : '#e2e8f0';
    ctx.lineWidth = isCut3 ? 12 : 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fbbf24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const isRoger = style === 'roger_ace';
  const mainCol = impactBW ? '#ffffff' : isRoger ? '#bd0019' : '#e11d48';
  const edgeCol = impactBW ? '#000000' : isRoger ? '#100008' : '#881337';
  // Single colossal sweeping hurricane saber crescent
  const sweep = isCut3 ? 520 : 210 + p * 260;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(isRoger ? -0.28 + p * 0.16 : 0.24 - p * 0.14);
  ctx.fillStyle = mainCol;
  ctx.strokeStyle = edgeCol;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-sweep, 38);
  ctx.quadraticCurveTo(0, isCut3 ? -125 : -78, sweep, -24);
  ctx.quadraticCurveTo(0, isCut3 ? -32 : -18, -sweep, 38);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (isRoger) {
    for(let i=0;i<5;i++){
      const side=i%2===0?1:-1;
      drawHakiLightningBolt2D(ctx,cx+side*sweep*.22,cy-28,cx+side*sweep*(.53+i*.085),
        cy+(i%3-1)*H*.37,t*12+i,impactBW?'#000':'#130008',impactBW?'#fff':'#ff0c29',4);
    }
    // Whirlwind gale rings around Supreme Blade Ace
    for (let g = 0; g < 3; g++) {
      const rr = (90 + g * 45) * (0.65 + p * 0.75);
      ctx.strokeStyle = impactBW ? '#ffffff' : g===1?'#170009':'#ff1237';
      ctx.lineWidth = 5 - g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * 1.4, rr * 0.55, t * 8 + g, 0, Math.PI * 1.35);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGarpBlueHole(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = isCut3 ? H * (0.28 + p * 0.42) : H * (0.16 + p * 0.28);
  ctx.save();
  // Deep Abyssal Blue-Indigo Seismic Grab-Slam Crater Rings!
  const rings = isCut3 ? 6 : 3;
  for (let r = 0; r < rings; r++) {
    const rad = (70 + r * 48) * (isCut3 ? 0.65 + p * 0.85 : 0.5 + p * 0.4);
    ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#38bdf8' : '#1d4ed8';
    ctx.lineWidth = Math.max(3, 9 - r);
    ctx.beginPath();
    ctx.ellipse(cx, H * 0.72, rad * 1.45, rad * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawAnimeColossalFist(ctx, cx, cy, isCut3 ? 0.88 + p * 0.68 : 0.64 + p * 0.24, false, '#38bdf8', impactBW, t, Math.PI);
  ctx.restore();
}

function drawLawGammaKnife(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Compact surgical cyan-emerald ROOM sphere
  const roomR = isCut3 ? 175 + p * 60 : 95 + p * 70;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#34d399';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, roomR, 0, Math.PI * 2);
  ctx.stroke();

  // Blazing neon-emerald Gamma Knife scalpel thrust piercing straight through!
  const bladeLen = isCut3 ? W * (0.4 + p * 0.62) : W * (0.22 + p * 0.34);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.22);
  ctx.fillStyle = impactBW ? '#ffffff' : '#10b981';
  ctx.beginPath();
  ctx.moveTo(-bladeLen * 0.5, -14);
  ctx.lineTo(bladeLen * 0.45, -14);
  ctx.lineTo(bladeLen * 0.62, 0);
  ctx.lineTo(bladeLen * 0.45, 14);
  ctx.lineTo(-bladeLen * 0.5, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ecfeff';
  ctx.fillRect(-bladeLen * 0.46, -5, bladeLen * 0.88, 10);
  ctx.restore();
  ctx.restore();
}

function drawMarcoVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'bluebird' | 'brand',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'bluebird') {
    // Sonic azure dive kick streaking diagonally with Mach shock-cones & cyan-gold feathers!
    const kx = W * (0.14 + (isCut3 ? 0.25 + p * 0.58 : p * 0.48));
    const ky = H * (0.18 + (isCut3 ? 0.2 + p * 0.44 : p * 0.35));
    const streakGrad = ctx.createLinearGradient(0, 0, kx, ky);
    streakGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
    streakGrad.addColorStop(0.65, impactBW ? '#ffffff' : '#06b6d4');
    streakGrad.addColorStop(1, '#fef08a');
    ctx.strokeStyle = streakGrad;
    ctx.lineWidth = isCut3 ? 52 : 30;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(kx - 280, ky - 160);
    ctx.lineTo(kx, ky);
    ctx.stroke();

    for (let r = 0; r < 3; r++) {
      ctx.strokeStyle = impactBW ? '#000000' : r % 2 === 0 ? '#67e8f9' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(kx - r * 32, ky - r * 18, 28 + r * 18, 56 + r * 24, 0.52, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 'brand': Hoou-in Phoenix Brand — twin blue-flame wing sweep igniting circular Phoenix Seal!
  const sealR = isCut3 ? 115 + p * 85 : 68 + p * 42;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#06b6d4';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, sealR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = impactBW ? '#000000' : '#fef08a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, sealR * 0.72, t * 5, t * 5 + Math.PI * 1.5);
  ctx.stroke();
  ctx.font = '900 64px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = impactBW ? '#000000' : '#e0f2fe';
  ctx.fillText('鳳', cx, cy);
  ctx.restore();
}

function drawDoflamingoVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'overheat' | 'torikago',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'overheat') {
    // Razor thermal string whip snapping & coiling diagonally!
    const reach = isCut3 ? 1 : 0.35 + p * 0.65;
    ctx.strokeStyle = impactBW ? '#ffffff' : '#f97316';
    ctx.lineWidth = isCut3 ? 16 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.78);
    ctx.bezierCurveTo(W * 0.35, H * 0.14, W * 0.65, H * 0.86, W * reach, H * 0.24);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isCut3 ? 5 : 3;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 'torikago': Birdcage dome of razor-sharp converging white-pink strings closing from the sky!
  const radius = isCut3 ? 420 - p * 260 : 480 - p * 120;
  for (let i = -6; i <= 6; i++) {
    const bx = cx + i * 74;
    ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#f472b6' : '#f8fafc';
    ctx.lineWidth = isCut3 ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, -20);
    ctx.quadraticCurveTo(cx + i * (radius * 0.24), cy, bx, H + 10);
    ctx.stroke();
  }
  ctx.strokeStyle = impactBW ? '#000000' : '#f43f5e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy + Math.sin(t * 10) * 6, Math.max(48, radius * 0.42), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawAdmiralBaseVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'akainu_meigo' | 'kizaru_murakumo' | 'aokiji_pheasant',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'akainu_meigo') {
    // Meigo (Hellhound): lunging crimson-black magma claw/jaw dash tearing forward!
    const xPos = W * (isCut3 ? 0.24 + p * 0.62 : 0.12 + p * 0.38);
    const fGrad = ctx.createRadialGradient(xPos, cy, 10, xPos, cy, isCut3 ? 165 : 95);
    fGrad.addColorStop(0, '#fef08a');
    fGrad.addColorStop(0.45, impactBW ? '#ffffff' : '#dc2626');
    fGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.arc(xPos, cy, isCut3 ? 165 : 95, 0, Math.PI * 2);
    ctx.fill();

    // Hound fang jaws
    ctx.fillStyle = impactBW ? '#000000' : '#7c2d12';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fde047';
    ctx.lineWidth = 4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(xPos - 140, cy + dir * 24);
      ctx.lineTo(xPos + 76, cy + dir * (isCut3 ? 62 : 38));
      ctx.lineTo(xPos + 32, cy + dir * 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (mode === 'kizaru_murakumo') {
    // Ama no Murakumo golden light-sword slash + Yata no Kagami mirror ricochet!
    const reach = isCut3 ? 520 : 220 + p * 250;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.36);
    ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(-reach, 0);
    ctx.quadraticCurveTo(0, -34, reach, 0);
    ctx.quadraticCurveTo(0, 34, -reach, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-reach * 0.9, -4, reach * 1.8, 8);
    ctx.restore();

    // Yata no Kagami zig-zag golden mirror bounce rays
    ctx.strokeStyle = impactBW ? '#000000' : '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W * 0.1, H * 0.2);
    ctx.lineTo(W * 0.45, H * 0.8);
    ctx.lineTo(W * 0.72, H * 0.18);
    ctx.lineTo(W * 0.92, H * 0.68);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 'aokiji_pheasant': Colossal rushing crystalline Ice Pheasant bird ("Pheasant Beak")!
  const px = W * (isCut3 ? 0.22 + p * 0.68 : 0.1 + p * 0.36);
  ctx.save();
  ctx.translate(px, cy);
  const bScale = isCut3 ? 1.15 + p * 0.35 : 0.85;
  ctx.scale(bScale, bScale);
  ctx.fillStyle = impactBW ? '#ffffff' : '#67e8f9';
  ctx.strokeStyle = impactBW ? '#000000' : '#0284c7';
  ctx.lineWidth = 4;
  // Swept crystalline wings + pheasant beak
  ctx.beginPath();
  ctx.moveTo(135, 0);
  ctx.lineTo(25, -24);
  ctx.lineTo(-145, -108);
  ctx.lineTo(-75, -12);
  ctx.lineTo(-175, Math.sin(t * 14) * 14);
  ctx.lineTo(-75, 16);
  ctx.lineTo(-145, 108);
  ctx.lineTo(25, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawAceVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'hiken' | 'hotarubi',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'hiken') {
    // Hiken: Roaring horizontal inferno tunnel + giant blazing Fire Fist!
    const tunnelW = isCut3 ? W : W * (0.28 + p * 0.68);
    const tunnelH = isCut3 ? 128 + p * 74 : 68 + p * 26;
    const tGrad = ctx.createLinearGradient(0, cy - tunnelH, 0, cy + tunnelH);
    tGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
    tGrad.addColorStop(0.28, impactBW ? '#ffffff' : '#ea580c');
    tGrad.addColorStop(0.5, '#fef08a');
    tGrad.addColorStop(0.72, impactBW ? '#ffffff' : '#dc2626');
    tGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = tGrad;
    ctx.fillRect(0, cy - tunnelH, tunnelW, tunnelH * 2);

    drawAnimeColossalFist(ctx, Math.min(W * 0.78, tunnelW * 0.85), cy, isCut3 ? 0.85 + p * 0.55 : 0.65, false, '#f97316', impactBW, t, Math.PI * 0.5, true, false);
    ctx.restore();
    return;
  }

  // 'hotarubi': Swarm of emerald-gold fireflies converging into Hidaruma fireball burst!
  const orbCount = 22;
  for (let i = 0; i < orbCount; i++) {
    const ang = (i / orbCount) * Math.PI * 2 + t * 4.5;
    const dist = isCut3 ? 35 + p * 280 : 260 * (1 - p * 0.72);
    const ox = cx + Math.cos(ang) * dist * 1.4;
    const oy = cy + Math.sin(ang) * dist * 0.75;
    ctx.fillStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#4ade80' : '#fef08a';
    ctx.beginPath();
    ctx.arc(ox, oy, isCut3 ? 12 + (i % 3) * 5 : 8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (isCut3) {
    const coreR = 75 + p * 140;
    const cGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, coreR);
    cGrad.addColorStop(0, '#ffffff');
    cGrad.addColorStop(0.45, '#fef08a');
    cGrad.addColorStop(0.8, '#22c55e');
    cGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawKatakuriVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'mogura' | 'power_mochi',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  if (mode === 'mogura') {
    // Future-Sight glowing crimson eye flash + spinning Mogura trident drill!
    ctx.strokeStyle = impactBW ? '#ffffff' : '#f43f5e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 68, 56, 20, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(cx, cy - 68, 13, 0, Math.PI * 2);
    ctx.fill();

    // Spinning Mogura Trident Drill thrust
    const len = isCut3 ? W * (0.45 + p * 0.52) : W * (0.25 + p * 0.32);
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fb7185';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - len * 0.5, cy + 20);
    ctx.lineTo(cx + len * 0.5, cy + 20);
    for (const py of [-24, 0, 24]) {
      ctx.moveTo(cx + len * 0.38, cy + 20 + py);
      ctx.lineTo(cx + len * 0.55, cy + 20 + py * 0.35);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 'power_mochi': Awakened Muso Donuts floating portal rings firing square Armament Chikara Mochi fists!
  const portals = isCut3 ? 6 : 4;
  for (let i = 0; i < portals; i++) {
    const px = W * (0.14 + (i % 2 === 0 ? 0.08 : 0.64));
    const py = H * (0.2 + (i % 3) * 0.28);
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fdf2f8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(px, py, 24, 52, 0, 0, Math.PI * 2);
    ctx.stroke();

    const reach = ((p * 2.5 + i * 0.25) % 1);
    const fx = px + (cx - px) * reach;
    const fy = py + (cy - py) * reach;
    drawAnimeColossalFist(ctx, fx, fy, 0.34 + reach * 0.38, false, '#e11d48', impactBW, t + i, i % 2 === 0 ? 0.2 : -0.2);
  }
  ctx.restore();
}

function drawBoaSlaveArrow(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Glowing magenta Mero-Mero Heart Bow + raining Slave Arrow volley!
  ctx.strokeStyle = impactBW ? '#ffffff' : '#ec4899';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 120, cy - 38);
  ctx.bezierCurveTo(cx - 70, cy - 110, cx, cy - 30, cx, cy - 10);
  ctx.bezierCurveTo(cx, cy - 30, cx + 70, cy - 110, cx + 120, cy - 38);
  ctx.stroke();

  const arrows = isCut3 ? 22 : 12;
  for (let i = 0; i < arrows; i++) {
    const lane = (p * 1.6 + i * 0.17) % 1;
    const ax = W * (0.08 + ((i * 0.13) % 0.84));
    const ay = -25 + lane * (H + 55);
    ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#f472b6' : '#fbcfe8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ax - 18, ay - 36);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = impactBW ? '#000000' : '#ec4899';
    ctx.beginPath();
    ctx.arc(ax, ay, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSmokerWhiteOutJitte(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Encircling white smoke ring capturing center + vertical Seastone Jitte slam!
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + t * 5;
    const rad = isCut3 ? 75 + p * 60 : 155 - p * 65;
    ctx.fillStyle = impactBW ? '#ffffff' : 'rgba(241, 245, 249, 0.8)';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rad * 1.35, cy + Math.sin(a) * rad * 0.72, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const jy = isCut3 ? cy : H * (0.2 + p * 0.3);
  ctx.fillStyle = impactBW ? '#000000' : '#334155';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.fillRect(cx - 12, jy - 135, 24, 230);
  ctx.strokeRect(cx - 12, jy - 135, 24, 230);
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(cx, jy + 102, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnelVariants(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  mode: 'el_thor' | 'raigo_sphere',
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  ctx.save();

  if (mode === 'el_thor') {
    // Vertical sky thunder pillar crashing down!
    const colW = isCut3 ? 96 + p * 84 : 44 + p * 26;
    const colH = isCut3 ? H : H * (0.25 + p * 0.75);
    const eGrad = ctx.createLinearGradient(cx - colW, 0, cx + colW, 0);
    eGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    eGrad.addColorStop(0.35, impactBW ? '#ffffff' : '#22d3ee');
    eGrad.addColorStop(0.5, '#ffffff');
    eGrad.addColorStop(0.65, impactBW ? '#ffffff' : '#facc15');
    eGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = eGrad;
    ctx.fillRect(cx - colW, 0, colW * 2, colH);
    drawHakiLightningBolt2D(ctx, cx, 0, cx, colH, t * 20, '#ffffff', '#38bdf8', 7);
    ctx.restore();
    return;
  }

  // 'raigo_sphere': Island-Sized Pitch-Dark Raigo Thundercloud Sphere crackling with 200M-Volt Cyan Plasma!
  const sphereR = isCut3 ? 128 + p * 118 : 82 + p * 48;
  const sy = isCut3 ? H * (0.28 + p * 0.28) : H * 0.36;

  // Rotating Skypiea Golden 4-Tomoe Taiko Drum Ring behind the Raigo Sphere
  const drumR = sphereR * 1.16;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#facc15';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, sy, drumR, 0, Math.PI * 2);
  ctx.stroke();
  for (let d = 0; d < 4; d++) {
    const da = (d / 4) * Math.PI * 2 + t * 2.8;
    ctx.fillStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(da) * drumR, sy + Math.sin(da) * drumR, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Swirling cumulonimbus dark storm-cloud lobes around the Raigo sphere perimeter
  for (let c = 0; c < 12; c++) {
    const ca = (c / 12) * Math.PI * 2 - t * 2.2;
    ctx.fillStyle = impactBW ? '#000000' : '#090d1a';
    ctx.strokeStyle = impactBW ? '#ffffff' : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(ca) * (sphereR * 0.86),
      sy + Math.sin(ca) * (sphereR * 0.86),
      sphereR * 0.28,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
  }

  // Abyssal Dark Thundercloud Raigo Core pulsing with internal 200-Million-Volt cyan lightning!
  if (impactBW) {
    ctx.fillStyle = '#000000';
  } else {
    const rGrad = ctx.createRadialGradient(cx - 18, sy - 18, 10, cx, sy, sphereR);
    rGrad.addColorStop(0, '#38bdf8');
    rGrad.addColorStop(0.28, '#0c1938');
    rGrad.addColorStop(0.76, '#050814');
    rGrad.addColorStop(1, '#22d3ee');
    ctx.fillStyle = rGrad;
  }
  ctx.strokeStyle = impactBW ? '#ffffff' : '#67e8f9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, sy, sphereR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Internal & external branching 200M-Volt lightning arcs!
  const boltCount = isCut3 ? 10 : 6;
  for (let b = 0; b < boltCount; b++) {
    const a = (b / boltCount) * Math.PI * 2 + t * 8;
    drawHakiLightningBolt2D(
      ctx,
      cx + Math.cos(a) * (sphereR * 0.22),
      sy + Math.sin(a) * (sphereR * 0.22),
      cx + Math.cos(a) * (sphereR + (isCut3 ? 210 : 125)),
      sy + Math.sin(a) * (sphereR + (isCut3 ? 120 : 75)),
      t * 20 + b * 1.9,
      '#ffffff',
      b % 2 === 0 ? '#22d3ee' : '#facc15',
      isCut3 ? 5.8 : 4.5
    );
  }
  ctx.restore();
}

function drawMagellanHydraSurge(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cy = H * 0.56;
  ctx.save();
  // Triple purple poison Hydra heads surging forward!
  for (let h = -1; h <= 1; h++) {
    const hx = W * (isCut3 ? 0.32 + p * 0.48 : 0.16 + p * 0.34) - Math.abs(h) * 45;
    const hy = cy + h * 68 + Math.sin(t * 10 + h) * 10;
    ctx.fillStyle = impactBW ? '#ffffff' : '#7e22ce';
    ctx.strokeStyle = impactBW ? '#000000' : '#e879f9';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, hy + 28);
    ctx.quadraticCurveTo(hx * 0.5, hy - 34, hx, hy);
    ctx.lineTo(hx - 24, hy + 22);
    ctx.quadraticCurveTo(hx * 0.45, hy + 48, 0, hy + 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStrawHatBaseOrMidVariant(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  variant: SakugaVariantId,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();

  switch (variant) {
    case 'nami_mirage_gust_tempo': {
      // Swirling Milky Road turquoise wind ribbons + Gust Sword blue lightning!
      for (let i = 0; i < 6; i++) {
        const yOff = H * (0.2 + i * 0.12);
        ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#38bdf8' : '#e0f2fe';
        ctx.lineWidth = isCut3 ? 8 : 5;
        ctx.beginPath();
        ctx.moveTo(0, yOff);
        ctx.bezierCurveTo(W * 0.35, yOff - 55, W * 0.65, yOff + 55, W * (isCut3 ? 1 : 0.4 + p * 0.6), yOff);
        ctx.stroke();
      }
      drawHakiLightningBolt2D(ctx, 40, cy, W - 40, cy, t * 18, '#ffffff', '#0ea5e9', isCut3 ? 7 : 4.5);
      break;
    }
    case 'usopp_pop_green_sargasso': {
      // Observation Haki reticle + Pop Green emerald vine-seed eruption!
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, isCut3 ? 140 + p * 60 : 120 - p * 45, 0, Math.PI * 2);
      ctx.stroke();
      for (let v = 0; v < 10; v++) {
        const a = (v / 10) * Math.PI * 2 + t * 2.5;
        const len = (isCut3 ? 180 + p * 120 : 90 + p * 90);
        ctx.strokeStyle = impactBW ? '#ffffff' : v % 2 === 0 ? '#22c55e' : '#86efac';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(cx + Math.cos(a + 0.4) * len * 0.6, cy + Math.sin(a + 0.4) * len * 0.4, cx + Math.cos(a) * len, cy + Math.sin(a) * len * 0.72);
        ctx.stroke();
      }
      break;
    }
    case 'usopp_kayaku_dial_barrage': {
      // Impact Dial shockwave ring + multi-star Kayaku Boshi fiery blasts!
      ctx.strokeStyle = impactBW ? '#ffffff' : '#bae6fd';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, 85 + p * (isCut3 ? 160 : 75), 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < (isCut3 ? 9 : 5); s++) {
        const a = (s / 9) * Math.PI * 2;
        const bx = cx + Math.cos(a) * (110 + p * 120);
        const by = cy + Math.sin(a) * (70 + p * 70);
        ctx.fillStyle = impactBW ? '#ffffff' : '#f97316';
        ctx.beginPath();
        ctx.arc(bx, by, isCut3 ? 34 : 20, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'chopper_kokutei_cross': {
      // Brain Point Scope weakspot crosshair + Cloven Cross hoof impact!
      ctx.strokeStyle = impactBW ? '#ffffff' : '#f472b6';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 95, 0, Math.PI * 2);
      ctx.moveTo(cx - 140, cy);
      ctx.lineTo(cx + 140, cy);
      ctx.moveTo(cx, cy - 120);
      ctx.lineTo(cx, cy + 120);
      ctx.stroke();
      if (isCut3) {
        ctx.fillStyle = '#fbcfe8';
        ctx.fillRect(cx - 72, cy - 16, 144, 32);
        ctx.fillRect(cx - 16, cy - 72, 32, 144);
      }
      break;
    }
    case 'chopper_horn_antler_storm': {
      // Twin sweeping giant stag antlers + underground tunnel burst!
      for (const side of [-1, 1]) {
        ctx.strokeStyle = impactBW ? '#ffffff' : '#d97706';
        ctx.lineWidth = isCut3 ? 18 : 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + side * 24, cy + 50);
        ctx.quadraticCurveTo(cx + side * 140, cy - 20, cx + side * (165 + p * 85), cy - 115);
        ctx.stroke();
      }
      break;
    }
    case 'chopper_monster_rampage': {
      // Colossal Monster Point berserk 4-claw slash + ground boulder eruption!
      for (let c = -1.5; c <= 1.5; c += 1) {
        ctx.strokeStyle = impactBW ? '#ffffff' : '#dc2626';
        ctx.lineWidth = isCut3 ? 18 : 11;
        ctx.beginPath();
        ctx.moveTo(cx - 260 + c * 36, cy - 120 - c * 18);
        ctx.lineTo(cx + 260 + c * 36, cy + 120 - c * 18);
        ctx.stroke();
      }
      drawAnimeColossalFist(ctx, cx, cy, isCut3 ? 0.95 + p * 0.6 : 0.65, false, '#f59e0b', impactBW, t, 0, true, false);
      break;
    }
    case 'robin_mil_fleur_gigantesco': {
      // Colossal twin open Gigantesco Mano palms slamming together!
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + t * 4;
        ctx.fillStyle = impactBW ? '#ffffff' : '#f472b6';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * 210, cy + Math.sin(a) * 110, 10, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      const gap = isCut3 ? 45 * (1 - p) + 12 : 165 - p * 85;
      for (const side of [-1, 1]) {
        ctx.fillStyle = impactBW ? '#ffffff' : '#f6c39b';
        ctx.strokeStyle = impactBW ? '#000000' : '#db2777';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(cx + side * gap - 36, cy - 95, 72, 190, 24);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'robin_treinta_clutch': {
      // Spiral ring of blooming Hana-Hana arms snapping inward!
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + t * 2;
        const r = isCut3 ? 55 + p * 35 : 135 - p * 60;
        ctx.strokeStyle = impactBW ? '#ffffff' : '#f472b6';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r + 110), cy + Math.sin(a) * (r + 65));
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.65);
        ctx.stroke();
      }
      break;
    }
    case 'brook_soul_parade_freeze': {
      // Soul King electric shark-guitar neon soundwave + Underworld ice-wall!
      for (let w = 0; w < 5; w++) {
        const rr = (58 + w * 42) * (0.65 + p * 0.8);
        ctx.strokeStyle = impactBW ? '#ffffff' : w % 2 === 0 ? '#34d399' : '#38bdf8';
        ctx.lineWidth = 6 - w;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'brook_requiem_banderole': {
      // Gentleman Violin musical arc + Requiem La Banderole dashing diagonal pierce!
      ctx.strokeStyle = impactBW ? '#ffffff' : '#a7f3d0';
      ctx.lineWidth = isCut3 ? 12 : 6;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.72);
      ctx.lineTo(W * (isCut3 ? 1 : 0.35 + p * 0.65), H * 0.28);
      ctx.stroke();
      break;
    }
    case 'jinbe_samehada_shotei': {
      // Fishman Karate Samehada Shotei double-palm concentric ocean wave!
      for (let r = 0; r < 5; r++) {
        const rr = (45 + r * 44) * (0.6 + p * 0.85);
        ctx.strokeStyle = impactBW ? '#ffffff' : r % 2 === 0 ? '#38bdf8' : '#e0f2fe';
        ctx.lineWidth = 8 - r;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rr * 0.6, rr * 1.15, 0, -Math.PI * 0.55, Math.PI * 0.55);
        ctx.stroke();
      }
      break;
    }
    case 'sanji_pre_trois_points': {
      // Trois Points Découpage golden-white triple-kick trajectory!
      for (let k = -1; k <= 1; k++) {
        ctx.strokeStyle = impactBW ? '#ffffff' : k === 0 ? '#fef08a' : '#f59e0b';
        ctx.lineWidth = isCut3 ? 14 : 8;
        ctx.beginPath();
        ctx.arc(cx + k * 95, cy + k * 25, 85 + p * 55, -0.7, 1.9);
        ctx.stroke();
      }
      break;
    }
    case 'fujitora_cosmic_tengai': {
      drawFujitoraGravityMeteor(ctx, W, H, p, impactBW, t, isCut3, true);
      break;
    }
    case 'whitebeard_shima_yurashi': {
      // Shima Yurashi: tilted ocean horizon + twin Gura spheres!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(isCut3 ? 0.24 : 0.14);
      ctx.fillStyle = impactBW ? '#ffffff' : '#0369a1';
      ctx.fillRect(-W, 18, W * 2, H);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-W, 18);
      ctx.lineTo(W, 18);
      ctx.stroke();
      ctx.restore();
      drawWhitebeardQuakeFractures(ctx, W, H, isCut3 ? 0.8 + p * 0.65 : 0.45 + p * 0.3, impactBW, t, W * 0.34);
      drawWhitebeardQuakeFractures(ctx, W, H, isCut3 ? 0.8 + p * 0.65 : 0.45 + p * 0.3, impactBW, t, W * 0.66);
      break;
    }
    default:
      drawThunderStormNova(ctx, W, H, p, '#facc15', impactBW, t, isCut3);
      break;
  }
  ctx.restore();
}

type TripleUnionMember = {
  characterId: CharacterId;
  formIndex: number;
  name: string;
  accent: string;
  moveLabel?: string;
  imageUrl?: string;
};

function drawUnionCoverPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  accent: string,
  fallbackName: string,
  focusY = 0.22,
  zoom = 1.06
): void {
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max(dw / img.naturalWidth, dh / img.naturalHeight) * zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = dx + (dw - drawW) * 0.5;
    const drawY = dy + (dh - drawH) * focusY;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    return;
  }

  // High-contrast stylized emblem fallback while image loads
  const cx = dx + dw * 0.5;
  const cy = dy + dh * 0.45;
  const fbGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(dw, dh) * 0.55);
  fbGrad.addColorStop(0, accent);
  fbGrad.addColorStop(0.55, '#1e1b4b');
  fbGrad.addColorStop(1, '#090d1f');
  ctx.fillStyle = fbGrad;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.save();
  ctx.font = `900 ${Math.round(Math.min(dw, dh) * 0.34)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = '#05070f';
  ctx.lineWidth = 5;
  const initial = (fallbackName.trim()[0] || '?').toUpperCase();
  ctx.strokeText(initial, cx, cy);
  ctx.fillText(initial, cx, cy);
  ctx.restore();
}

function drawUnionCosmicBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  cx: number,
  cy: number,
  t: number,
  members: TripleUnionMember[]
): void {
  const baseGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, W * 0.62);
  baseGrad.addColorStop(0, '#2a1a5e');
  baseGrad.addColorStop(0.45, '#12183d');
  baseGrad.addColorStop(1, '#070b1c');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft hero-accent cosmic nebula pools so the frame reads luminous & vibrant
  const n = members.length;
  for (let i = 0; i < n; i++) {
    const m = members[i];
    const px = W * ((i + 0.5) / n) + Math.sin(t * 2.4 + i * 2.1) * 26;
    const py = cy + Math.cos(t * 2.1 + i * 1.7) * 24;
    const neb = ctx.createRadialGradient(px, py, 8, px, py, W * 0.34);
    neb.addColorStop(0, m.accent);
    neb.addColorStop(1, 'rgba(12, 18, 48, 0)');
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawUnionElementalBeam(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  accent: string,
  progress: number,
  t: number,
  seed: number,
  baseWidth: number
): void {
  const clampedP = Math.max(0.02, Math.min(1, progress));
  const ex = x0 + (x1 - x0) * clampedP;
  const ey = y0 + (y1 - y0) * clampedP;
  const dx = ex - x0;
  const dy = ey - y0;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const wStart = baseWidth * 0.62;
  const wEnd = baseWidth * 1.24;

  ctx.save();
  // Layer 1: Wide outer luminous plasma aura
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * wStart * 1.65, y0 + ny * wStart * 1.65);
  ctx.lineTo(ex + nx * wEnd * 1.7, ey + ny * wEnd * 1.7);
  ctx.lineTo(ex - nx * wEnd * 1.7, ey - ny * wEnd * 1.7);
  ctx.lineTo(x0 - nx * wStart * 1.65, y0 - ny * wStart * 1.65);
  ctx.closePath();
  ctx.fill();

  // Layer 2: Vivid saturated elemental body
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * wStart, y0 + ny * wStart);
  ctx.lineTo(ex + nx * wEnd, ey + ny * wEnd);
  ctx.lineTo(ex - nx * wEnd, ey - ny * wEnd);
  ctx.lineTo(x0 - nx * wStart, y0 - ny * wStart);
  ctx.closePath();
  ctx.fill();

  // Layer 3: Spiraling energy ribbon weaving along beam
  const segs = 22;
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = Math.max(4, baseWidth * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let s = 0; s <= segs; s++) {
    const sf = s / segs;
    const amp = (wStart + (wEnd - wStart) * sf) * 0.92 * Math.sin(sf * Math.PI * 0.92 + 0.15);
    const wave = Math.sin(sf * Math.PI * 4.5 - t * 24 + seed * 2.1) * amp;
    const px = x0 + dx * sf + nx * wave;
    const py = y0 + dy * sf + ny * wave;
    if (s === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Layer 4: Razor-bright pure white core
  ctx.globalAlpha = 0.98;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x0 + nx * (wStart * 0.34), y0 + ny * (wStart * 0.34));
  ctx.lineTo(ex + nx * (wEnd * 0.44), ey + ny * (wEnd * 0.44));
  ctx.lineTo(ex - nx * (wEnd * 0.44), ey - ny * (wEnd * 0.44));
  ctx.lineTo(x0 - nx * (wStart * 0.34), y0 - ny * (wStart * 0.34));
  ctx.closePath();
  ctx.fill();

  // Origin muzzle flare
  const flare = ctx.createRadialGradient(x0, y0, 4, x0, y0, baseWidth * 1.9);
  flare.addColorStop(0, '#ffffff');
  flare.addColorStop(0.45, accent);
  flare.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = flare;
  ctx.beginPath();
  ctx.arc(x0, y0, baseWidth * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Layer 5: Crackling Conqueror Haki sparks along beam
  drawHakiLightningBolt2D(ctx, x0, y0, ex, ey, t * 20 + seed * 3.1, '#09090b', accent, 3.8);
}

function drawUnionHeroMedallion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  member: TripleUnionMember,
  img: HTMLImageElement | null,
  index: number,
  pulse: number,
  tagPlacement: 'none' | 'left' | 'right' | 'below' | 'above',
  canvasW: number
): void {
  ctx.save();
  // Outer radiant energy aura
  const auraR = radius * (1.46 + pulse * 0.14);
  const auraGrad = ctx.createRadialGradient(x, y, radius * 0.72, x, y, auraR);
  auraGrad.addColorStop(0, member.accent);
  auraGrad.addColorStop(0.65, member.accent);
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.62;
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(x, y, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Clipped circular hero portrait
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0c1228';
  ctx.fill();
  ctx.clip();
  drawUnionCoverPortrait(
    ctx,
    img,
    x - radius,
    y - radius,
    radius * 2,
    radius * 2,
    member.accent,
    member.name,
    0.2,
    1.12
  );
  ctx.restore();

  // Thick double neon ring border (hero accent + crisp white highlight)
  ctx.strokeStyle = member.accent;
  ctx.lineWidth = Math.max(4, radius * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, radius + 1.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.8, radius * 0.055);
  ctx.beginPath();
  ctx.arc(x, y, radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // Small crisp index pill (#1 / #2 / #3) on top-left rim of medallion
  if (radius >= 28) {
    const bx = x - radius * 0.7;
    const by = y - radius * 0.7;
    ctx.fillStyle = member.accent;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#05070f';
    ctx.fillText(`#${index + 1}`, bx, by + 0.5);
  }

  // Name + signature move tag beside/below/above medallion
  if (tagPlacement !== 'none') {
    const nameText = member.name.toUpperCase();
    const moveText = member.moveLabel ? member.moveLabel.toUpperCase() : '';
    ctx.font = '900 13px sans-serif';
    const nameW = ctx.measureText(nameText).width;
    ctx.font = '800 10px sans-serif';
    const moveW = moveText ? ctx.measureText(moveText).width : 0;
    const boxW = Math.min(200, Math.max(104, Math.max(nameW, moveW) + 22));
    const boxH = moveText ? 38 : 24;

    let bx = x - boxW * 0.5;
    let by = y + radius + 8;
    if (tagPlacement === 'right') {
      bx = x + radius + 10;
      by = y - boxH * 0.5;
    } else if (tagPlacement === 'left') {
      bx = x - radius - 10 - boxW;
      by = y - boxH * 0.5;
    } else if (tagPlacement === 'above') {
      bx = x - boxW * 0.5;
      by = y - radius - 8 - boxH;
    }
    bx = Math.max(12, Math.min(canvasW - boxW - 12, bx));

    ctx.fillStyle = 'rgba(7, 11, 24, 0.92)';
    ctx.strokeStyle = member.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    // Accent side bar inside pill
    ctx.fillStyle = member.accent;
    ctx.fillRect(bx + 2, by + 3, 4, boxH - 6);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 12.5px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(nameText, bx + 12, moveText ? by + 13 : by + boxH * 0.5, boxW - 18);

    if (moveText) {
      ctx.font = '800 10px sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`⚡ ${moveText}`, bx + 12, by + 28, boxW - 18);
    }
  }

  ctx.restore();
}

function drawTripleUnionCinema(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  u: number,
  t: number,
  impactBW: boolean,
  bwFlash2: boolean,
  members: TripleUnionMember[],
  portraitImgs: Array<HTMLImageElement | null>,
  isEn: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  const n = members.length;
  const isDuo = n === 2;
  const unionTitle = isEn
    ? isDuo
      ? '⚡ DUO TAG ULTIMATE'
      : '⚡ TRIO TAG ULTIMATE'
    : isDuo
      ? '⚡ HỢP KÍCH SONG TƯỚNG'
      : '⚡ HỢP KÍCH TAM TƯỚNG';

  // =========================================================================
  // BEAT 1 (u < 0.34): High-Contrast 2-Way or 3-Way Slanted Anime Split-Screen
  // =========================================================================
  if (u < 0.34) {
    const p = u / 0.34;
    drawUnionCosmicBackdrop(ctx, W, H, cx, cy, t, members);
    drawRadialSpeedLines(ctx, cx, cy, 68, 72, 680, t * 1.15, '#fef08a', 0.44);
    drawRadialSpeedLines(ctx, cx, cy, 34, 110, 660, -t * 0.85, members[0].accent, 0.28);

    const skew = isDuo ? 68 : 48;
    const gap = isDuo ? 8 : 6;
    const topY = 16;
    const botY = H - 16;

    const panels: Array<{ topL: number; topR: number; botL: number; botR: number }> = [];
    for (let i = 0; i < n; i++) {
      const xStart = (i / n) * W;
      const xEnd = ((i + 1) / n) * W;
      panels.push({
        topL: i === 0 ? 0 : xStart + skew * 0.5,
        topR: i === n - 1 ? W : xEnd + skew * 0.5,
        botL: i === 0 ? 0 : xStart - skew * 0.5,
        botR: i === n - 1 ? W : xEnd - skew * 0.5,
      });
    }

    for (let i = 0; i < n; i++) {
      const m = members[i];
      const pnl = panels[i];
      // Staggered slam-in: Hero 1 -> Hero 2 (-> Hero 3)
      const pi = Math.max(0, Math.min(1, (p - i * 0.1) / 0.52));
      if (pi <= 0.005) continue;
      const ease = 1 - Math.pow(1 - pi, 3);
      const slamY = (1 - ease) * (i % 2 === 0 ? -105 : 105);

      const padL = i === 0 ? 8 : gap * 0.5;
      const padR = i === n - 1 ? 8 : gap * 0.5;
      const tL = pnl.topL + padL;
      const tR = pnl.topR - padR;
      const bR = pnl.botR - padR;
      const bL = pnl.botL + padL;
      const minX = Math.min(tL, bL);
      const maxX = Math.max(tR, bR);
      const midX = (tL + tR + bL + bR) * 0.25;
      const panelW = maxX - minX;

      ctx.save();
      ctx.translate(0, slamY);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tL, topY);
      ctx.lineTo(tR, topY);
      ctx.lineTo(bR, botY);
      ctx.lineTo(bL, botY);
      ctx.closePath();
      ctx.clip();

      // Rich navy panel base + bright radial hero-color rim aura behind portrait
      ctx.fillStyle = '#0d132b';
      ctx.fillRect(minX - 10, topY, panelW + 20, botY - topY);

      const rimGrad = ctx.createRadialGradient(midX, cy - 12, 16, midX, cy - 12, panelW * 0.68);
      rimGrad.addColorStop(0, '#ffffff');
      rimGrad.addColorStop(0.28, m.accent);
      rimGrad.addColorStop(0.75, 'rgba(18, 25, 62, 0.55)');
      rimGrad.addColorStop(1, 'rgba(9, 13, 30, 0.15)');
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = rimGrad;
      ctx.fillRect(minX - 10, topY, panelW + 20, botY - topY);
      ctx.globalAlpha = 1;

      // High-res cover-cropped portrait centered cleanly on face/chest
      const img = portraitImgs[i] ?? null;
      drawUnionCoverPortrait(
        ctx,
        img,
        minX,
        topY,
        panelW,
        botY - topY - 46,
        m.accent,
        m.name,
        0.2,
        (isDuo ? 1.04 : 1.06) + ease * 0.08
      );

      // Subtle diagonal luminous slash glint sweeping across panel
      const glintX = minX - 40 + ((p * 1.45 + i * 0.22) % 1.2) * (panelW + 120);
      const glintGrad = ctx.createLinearGradient(glintX - 24, topY, glintX + 24, botY);
      glintGrad.addColorStop(0, 'rgba(255,255,255,0)');
      glintGrad.addColorStop(0.5, 'rgba(255,255,255,0.42)');
      glintGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glintGrad;
      ctx.beginPath();
      ctx.moveTo(glintX, topY);
      ctx.lineTo(glintX + 34, topY);
      ctx.lineTo(glintX - 26, botY);
      ctx.lineTo(glintX - 60, botY);
      ctx.closePath();
      ctx.fill();

      // Top corner role badge pill (#1, #2, #3)
      const badgeX = tL + 14;
      const badgeY = topY + 12;
      ctx.fillStyle = m.accent;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, 36, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#05070f';
      ctx.fillText(`#${i + 1}`, badgeX + 18, badgeY + 11.5);

      // Clean high-contrast bottom nameplate with bold name + glowing signature move badge
      const plateTop = botY - 62;
      const plateGrad = ctx.createLinearGradient(0, plateTop - 14, 0, botY);
      plateGrad.addColorStop(0, 'rgba(6, 10, 24, 0)');
      plateGrad.addColorStop(0.24, 'rgba(6, 10, 24, 0.92)');
      plateGrad.addColorStop(1, 'rgba(4, 7, 18, 0.98)');
      ctx.fillStyle = plateGrad;
      ctx.fillRect(minX - 10, plateTop - 14, panelW + 20, botY - plateTop + 16);

      // Luminous top accent hairline on nameplate
      ctx.fillStyle = m.accent;
      ctx.fillRect(minX, plateTop, panelW, 3);

      const plateMidX = (bL + bR) * 0.5;
      const safeNameW = Math.max(120, bR - bL - 26);

      // Member Name
      ctx.font = `900 ${isDuo ? 22 : 18}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#04060d';
      ctx.lineWidth = 5;
      ctx.strokeText(m.name.toUpperCase(), plateMidX, plateTop + 21, safeNameW);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(m.name.toUpperCase(), plateMidX, plateTop + 21, safeNameW);

      // Glowing signature move badge
      const moveLabel = (
        m.moveLabel ||
        (isEn
          ? isDuo
            ? 'DUO UNION FINISHER'
            : 'TRIO UNION FINISHER'
          : isDuo
            ? 'SONG TƯỚNG HỢP KÍCH'
            : 'TAM TƯỚNG HỢP KÍCH')
      ).toUpperCase();
      ctx.font = '800 11px sans-serif';
      const pillText = `⚡ ${moveLabel}`;
      const pillW = Math.min(safeNameW, ctx.measureText(pillText).width + 20);
      const pillH = 20;
      const pillX = plateMidX - pillW * 0.5;
      const pillY = plateTop + 36;
      ctx.fillStyle = 'rgba(12, 18, 38, 0.95)';
      ctx.strokeStyle = m.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillText(pillText, plateMidX, pillY + pillH * 0.5 + 0.5, pillW - 12);

      // Crisp slam-in landing flash gleam
      if (pi < 0.32) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = (1 - pi / 0.32) * 0.55;
        ctx.fillRect(minX - 10, topY, panelW + 20, botY - topY);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Thick double-stroked neon panel border (outer hero accent + inner white highlight)
      ctx.beginPath();
      ctx.moveTo(tL, topY);
      ctx.lineTo(tR, topY);
      ctx.lineTo(bR, botY);
      ctx.lineTo(bL, botY);
      ctx.closePath();
      ctx.strokeStyle = m.accent;
      ctx.lineWidth = 6.5;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }

    // Crackling black-gold Conqueror Haki lightning stitching every diagonal seam!
    for (let s = 1; s < n; s++) {
      const seamTopX = (s / n) * W + skew * 0.5;
      const seamBotX = (s / n) * W - skew * 0.5;
      drawHakiLightningBolt2D(
        ctx,
        seamTopX,
        12,
        seamBotX,
        H - 12,
        t * 20 + s * 3.1,
        '#09090b',
        '#facc15',
        5.5
      );
    }
    return;
  }

  // =========================================================================
  // BEAT 2 (0.34 <= u < 0.64): Opposite-Side (2) or Triangular (3) Beam Convergence
  // =========================================================================
  if (u < 0.64) {
    const p = (u - 0.34) / 0.3;
    drawUnionCosmicBackdrop(ctx, W, H, cx, cy, t, members);
    drawRadialSpeedLines(ctx, cx, cy, 76, 56, 720, t * 1.6, '#fef08a', 0.52);

    const origins: Array<{
      x: number;
      y: number;
      r: number;
      tag: 'left' | 'right' | 'below' | 'above';
    }> = isDuo
      ? [
          { x: 122, y: cy - 16, r: 48, tag: 'below' },
          { x: W - 122, y: cy + 16, r: 48, tag: 'above' },
        ]
      : [
          { x: 112, y: H - 78, r: 42, tag: 'right' },
          { x: cx, y: 66, r: 42, tag: 'right' },
          { x: W - 112, y: H - 78, r: 42, tag: 'left' },
        ];

    const beamProgress = Math.min(1, p * 1.75);
    const beamBaseW = isDuo ? 24 + p * 10 : 20 + p * 8;

    // 1. Thick multi-layered elemental beams firing from all heroes into center!
    for (let i = 0; i < n; i++) {
      const o = origins[i];
      drawUnionElementalBeam(
        ctx,
        o.x,
        o.y,
        cx,
        cy,
        members[i].accent,
        beamProgress,
        t,
        i + 1,
        beamBaseW
      );
    }

    // 2. Swirling N-Color Grand Union Supernova Core at (cx, cy)
    const coreR = 26 + p * p * 74;
    const outerGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, coreR * 2.15);
    outerGlow.addColorStop(0, '#ffffff');
    outerGlow.addColorStop(0.32, '#fef08a');
    outerGlow.addColorStop(0.66, members[Math.floor(t * 8) % n].accent);
    outerGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Interlocking spinning elemental arcs (one per hero accent!)
    for (let i = 0; i < n; i++) {
      const arcAngle = t * 9.5 + (i / n) * Math.PI * 2;
      const arcSpan = (Math.PI * 1.45) / n + 0.45;
      const ringR = coreR * (1.15 + (i % 2) * 0.16);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = members[i].accent;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, arcAngle, arcAngle + arcSpan);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, arcAngle + 0.08, arcAngle + arcSpan - 0.08);
      ctx.stroke();
      ctx.restore();
    }

    // Expanding compression shock rings around core
    for (let r = 0; r < 3; r++) {
      const rr = coreR * 0.75 + ((t * 140 + r * 42) % 120);
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, 1 - rr / 180);
      ctx.strokeStyle = r === 0 ? '#ffffff' : members[r % n].accent;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Pure white-gold core sphere
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.55, '#fef9c3');
    coreGrad.addColorStop(1, 'rgba(250, 204, 21, 0.1)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
    ctx.fill();

    // 3. Glowing Circular Portrait Medallions on top of beam origins
    const pulse = 0.5 + 0.5 * Math.sin(t * 16);
    for (let i = 0; i < n; i++) {
      const o = origins[i];
      drawUnionHeroMedallion(
        ctx,
        o.x,
        o.y,
        o.r,
        members[i],
        portraitImgs[i] ?? null,
        i,
        pulse,
        o.tag,
        W
      );
    }
    return;
  }

  // =========================================================================
  // BEAT 3 (0.64 <= u < 0.88): Colossal Braided 2- or 3-Color Cataclysm Beam
  // =========================================================================
  if (u < 0.88) {
    const p = (u - 0.64) / 0.24;
    if (!impactBW) {
      drawUnionCosmicBackdrop(ctx, W, H, cx, cy, t, members);
    }
    drawRadialSpeedLines(
      ctx,
      cx,
      cy,
      86,
      44,
      760,
      t * 2.6,
      impactBW ? (bwFlash2 ? '#000000' : '#ffffff') : '#fef08a',
      impactBW ? 0.92 : 0.62
    );

    // Sweeping colossal braided cannon beam across the entire screen
    const beamTilt = -0.075;
    const beamLen = W * 1.24;
    const beamStartX = -beamLen * 0.5;
    const coreHalfH = 22 + Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5) * 14;
    const auraHalfH = coreHalfH * 2.55;

    ctx.save();
    ctx.translate(cx, cy + 14);
    ctx.rotate(beamTilt);

    // Outer atmospheric energy halo
    if (!impactBW) {
      const haloGrad = ctx.createLinearGradient(0, -auraHalfH, 0, auraHalfH);
      haloGrad.addColorStop(0, 'rgba(255,255,255,0)');
      haloGrad.addColorStop(0.24, members[0].accent);
      haloGrad.addColorStop(0.5, '#fef08a');
      haloGrad.addColorStop(0.76, members[n - 1].accent);
      haloGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = haloGrad;
      ctx.fillRect(beamStartX, -auraHalfH, beamLen, auraHalfH * 2);
      ctx.globalAlpha = 1;
    }

    // Giant blinding white plasma core
    const coreGrad = ctx.createLinearGradient(0, -coreHalfH, 0, coreHalfH);
    coreGrad.addColorStop(0, impactBW ? '#000000' : 'rgba(255,255,255,0.18)');
    coreGrad.addColorStop(0.22, '#ffffff');
    coreGrad.addColorStop(0.5, '#ffffff');
    coreGrad.addColorStop(0.78, '#ffffff');
    coreGrad.addColorStop(1, impactBW ? '#000000' : 'rgba(255,255,255,0.18)');
    ctx.fillStyle = coreGrad;
    ctx.fillRect(beamStartX, -coreHalfH, beamLen, coreHalfH * 2);

    // N distinct sinusoidal braided elemental ribbons twisting dramatically around the core!
    const ribbonSegs = 44;
    for (let i = 0; i < n; i++) {
      const m = members[i];
      const phaseOffset = (i / n) * Math.PI * 2;
      const ribbonAmp = coreHalfH * (1.35 + (isDuo ? 0.25 : 0.15));

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let s = 0; s <= ribbonSegs; s++) {
        const sf = s / ribbonSegs;
        const rx = beamStartX + sf * beamLen;
        const ry = Math.sin(sf * Math.PI * 6.5 - t * 28 + phaseOffset) * ribbonAmp;
        if (s === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      // Bold vivid hero accent ribbon
      ctx.strokeStyle = impactBW ? (i % 2 === 0 ? '#ffffff' : '#000000') : m.accent;
      ctx.lineWidth = isDuo ? 22 : 17;
      ctx.stroke();

      // Razor-bright inner specular highlight thread
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }

    // 8 expanding elliptical Mach shockwave rings sliding along the beam
    for (let r = 0; r < 8; r++) {
      const frac = (p * 2.35 + r / 8) % 1;
      const ringX = beamStartX + frac * beamLen;
      const ringRx = 16 + frac * 18;
      const ringRy = coreHalfH * (1.55 + frac * 1.15);
      ctx.save();
      ctx.strokeStyle = impactBW
        ? r % 2 === 0
          ? '#ffffff'
          : '#000000'
        : r % 3 === 0
          ? '#fef08a'
          : members[r % n].accent;
      ctx.lineWidth = Math.max(3, 7 - frac * 3);
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.ellipse(ringX, 0, ringRx, ringRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Left muzzle supernova flare & right cataclysm impact bloom
    const leftBurst = ctx.createRadialGradient(-W * 0.44, 0, 10, -W * 0.44, 0, 125);
    leftBurst.addColorStop(0, '#ffffff');
    leftBurst.addColorStop(0.45, '#fef08a');
    leftBurst.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = leftBurst;
    ctx.beginPath();
    ctx.arc(-W * 0.44, 0, 125, 0, Math.PI * 2);
    ctx.fill();

    const rightBurst = ctx.createRadialGradient(W * 0.44, 0, 12, W * 0.44, 0, 150);
    rightBurst.addColorStop(0, '#ffffff');
    rightBurst.addColorStop(0.4, members[0].accent);
    rightBurst.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rightBurst;
    ctx.beginPath();
    ctx.arc(W * 0.44, 0, 150, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Sky-splitting Conqueror Haki lightning bolts radiating outward
    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2 + t * 5.2;
      drawHakiLightningBolt2D(
        ctx,
        cx,
        cy + 14,
        cx + Math.cos(ang) * 460,
        cy + 14 + Math.sin(ang) * 210,
        t * 22 + b * 2.3,
        impactBW ? '#000000' : '#09090b',
        impactBW ? '#ffffff' : members[b % n].accent,
        5.5
      );
    }

    // Keep the 2 or 3 glowing hero portrait medallions clearly visible in a crisp top-center strip!
    const stripMedR = 22;
    const stripGap = 54;
    const labelText = isEn
      ? isDuo
        ? '⚡ 2/2 DUO UNION!'
        : '⚡ 3/3 TRIO UNION!'
      : isDuo
        ? '⚡ 2/2 SONG TƯỚNG!'
        : '⚡ 3/3 TAM TƯỚNG!';
    ctx.save();
    ctx.font = '900 13px sans-serif';
    const labelW = ctx.measureText(labelText).width + 24;
    const medGroupW = (n - 1) * stripGap + stripMedR * 2;
    const stripW = medGroupW + labelW + 26;
    const stripH = 54;
    const stripX = cx - stripW * 0.5;
    const stripY = 18;

    ctx.fillStyle = 'rgba(6, 10, 24, 0.9)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(stripX, stripY, stripW, stripH, 27);
    ctx.fill();
    ctx.stroke();

    const pulse = 0.5 + 0.5 * Math.sin(t * 20);
    for (let i = 0; i < n; i++) {
      const mx = stripX + 16 + stripMedR + i * stripGap;
      const my = stripY + stripH * 0.5;
      drawUnionHeroMedallion(
        ctx,
        mx,
        my,
        stripMedR,
        members[i],
        portraitImgs[i] ?? null,
        i,
        pulse,
        'none',
        W
      );
    }

    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(labelText, stripX + medGroupW + 26, stripY + stripH * 0.5 + 0.5);
    ctx.restore();
    return;
  }

  // =========================================================================
  // BEAT 4 (u >= 0.88): Iconic Grand Line Finisher Title Plaque
  // =========================================================================
  const p = Math.min(1, (u - 0.88) / 0.12);
  drawUnionCosmicBackdrop(ctx, W, H, cx, cy, t, members);

  // Giant radial afterglow supernova
  const afterR = 230 + p * 90;
  const afterGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, afterR);
  afterGrad.addColorStop(0, '#ffffff');
  afterGrad.addColorStop(0.26, '#fef08a');
  afterGrad.addColorStop(0.58, members[0].accent);
  afterGrad.addColorStop(1, 'rgba(7, 11, 28, 0)');
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = afterGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, afterR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawRadialSpeedLines(ctx, cx, cy, 52, 110, 680, t * 0.65, '#fef08a', 0.34);

  // Drifting golden & hero-colored embers/sparks
  for (let s = 0; s < 28; s++) {
    const sx = ((s * 97.3 + t * (28 + (s % 5) * 14)) % (W + 40)) - 20;
    const sy = H - ((s * 53.7 + t * (52 + (s % 4) * 18)) % (H + 20));
    const sr = 2 + (s % 4) * 1.1;
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = s % 3 === 0 ? '#fef08a' : members[s % n].accent;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Heroic row of the 2 or 3 glowing hero portrait medallions crowning the plaque
  const topMedR = 28;
  const topMedGap = isDuo ? 92 : 84;
  const startMedX = cx - ((n - 1) * topMedGap) * 0.5;
  const pulse = 0.5 + 0.5 * Math.sin(t * 14);
  for (let i = 0; i < n; i++) {
    drawUnionHeroMedallion(
      ctx,
      startMedX + i * topMedGap,
      78,
      topMedR,
      members[i],
      portraitImgs[i] ?? null,
      i,
      pulse,
      'none',
      W
    );
  }

  // Bold high-contrast Grand Line Finisher Title Plaque
  const plaqueW = Math.min(W - 64, 780);
  const plaqueH = 104;
  const plaqueX = cx - plaqueW * 0.5;
  const plaqueY = 148;
  const scaleIn = 0.92 + Math.min(1, p * 2.5) * 0.08;

  ctx.save();
  ctx.translate(cx, plaqueY + plaqueH * 0.5);
  ctx.scale(scaleIn, scaleIn);
  ctx.translate(-cx, -(plaqueY + plaqueH * 0.5));

  // Skewed cinema plaque backing
  ctx.fillStyle = 'rgba(6, 10, 24, 0.94)';
  ctx.beginPath();
  ctx.moveTo(plaqueX + 20, plaqueY);
  ctx.lineTo(plaqueX + plaqueW, plaqueY);
  ctx.lineTo(plaqueX + plaqueW - 20, plaqueY + plaqueH);
  ctx.lineTo(plaqueX, plaqueY + plaqueH);
  ctx.closePath();
  ctx.fill();

  // Thick double gold + white beveled plaque borders
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Main Finisher Title: ⚡ HỢP KÍCH SONG TƯỚNG / ⚡ HỢP KÍCH TAM TƯỚNG
  const titleGrad = ctx.createLinearGradient(0, plaqueY + 12, 0, plaqueY + 56);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.45, '#fef08a');
  titleGrad.addColorStop(1, '#f59e0b');
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#04060d';
  ctx.lineWidth = 8;
  ctx.strokeText(unionTitle, cx, plaqueY + 38, plaqueW - 48);
  ctx.fillStyle = titleGrad;
  ctx.fillText(unionTitle, cx, plaqueY + 38, plaqueW - 48);

  // Subtitle strip listing all members joined by ×
  const membersLine = members.map((m) => m.name.toUpperCase()).join(' × ');
  ctx.font = '900 16px sans-serif';
  ctx.strokeStyle = '#04060d';
  ctx.lineWidth = 5;
  ctx.strokeText(membersLine, cx, plaqueY + 78, plaqueW - 56);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(membersLine, cx, plaqueY + 78, plaqueW - 56);

  ctx.restore();
}

export function UltimateSakugaCinema({
  cinematic,
  isTraining,
  onSkip,
  previewMode = false,
}: UltimateSakugaCinemaProps) {
  const { lang, isEn } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitImgRef = useRef<HTMLImageElement | null>(null);
  const unionPortraitImgsRef = useRef<Array<HTMLImageElement | null>>([]);
  const cinematicRef = useRef(cinematic);
  cinematicRef.current = cinematic;
  const sample = useRef({elapsed:cinematic.elapsed,at:performance.now()});
  if (sample.current.elapsed !== cinematic.elapsed) {
    sample.current = {elapsed:cinematic.elapsed,at:performance.now()};
  }
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);

  const tripleUnionMembers = (
    cinematic as { tripleUnionMembers?: TripleUnionMember[] }
  ).tripleUnionMembers;
  const isSquadUnion =
    Array.isArray(tripleUnionMembers) &&
    (tripleUnionMembers.length === 2 || tripleUnionMembers.length === 3);
  const activeDuration = previewMode
    ? PREVIEW_CUTSCENE_DURATION
    : isSquadUnion
      ? SQUAD_UNION_CUTIN_DURATION
      : LIVE_CUTSCENE_DURATION;
  const showSakuga = previewMode || cinematic.elapsed < activeDuration;
  const tripleUnionKey = isSquadUnion
    ? tripleUnionMembers
        .map((m) => `${m.characterId}:${m.formIndex}:${m.imageUrl ?? ''}:${m.moveLabel ?? ''}`)
        .join('|')
    : '';

  useEffect(() => {
    let cancelled = false;
    let revokeUrl: string | null = null;

    if (isSquadUnion && tripleUnionMembers) {
      unionPortraitImgsRef.current = new Array(tripleUnionMembers.length).fill(null);
      setCustomVideoUrl(null);
      tripleUnionMembers.forEach((m, idx) => {
        const mSpec = getCharacterSpec(m.characterId);
        const mForm = mSpec?.forms?.[m.formIndex] ?? mSpec?.forms?.[0];
        const mFormKey = mForm?.id;
        const mIsGear5 =
          mFormKey === 'luffy_gear5' || (m.characterId === 'luffy_post_ts' && m.formIndex >= 4);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = m.imageUrl || getCharacterPortraitSrc(m.characterId, mIsGear5, mFormKey);
        img.onload = () => {
          if (!cancelled) {
            unionPortraitImgsRef.current[idx] = img;
          }
        };
      });
      return () => {
        cancelled = true;
      };
    }

    const spec = getCharacterSpec(cinematic.characterId);
    const form = spec.forms[cinematic.formIndex] ?? spec.forms[0];
    const formKey =
      (cinematic.characterId === 'luffy' || cinematic.characterId === 'luffy_post_ts') &&
      (form?.id === 'luffy_gear4' || form?.subModes?.includes('snakeman'))
        ? `luffy_gear4_${cinematic.subMode}`
        : form.id;

    // Preload real crisp anime portrait for Cut 1 manga cut-in
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = getCharacterPortraitSrc(cinematic.characterId, cinematic.isGear5, formKey);
    img.onload = () => {
      if (!cancelled) portraitImgRef.current = img;
    };

    void resolveUltimateVideoUrl(cinematic.characterId, formKey).then((res) => {
      if (cancelled) {
        if (res?.revokeOnEnd) URL.revokeObjectURL(res.url);
        return;
      }
      if (res) {
        if (res.revokeOnEnd) revokeUrl = res.url;
        setCustomVideoUrl(res.url);
      } else {
        setCustomVideoUrl(null);
      }
    });

    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [
    cinematic.characterId,
    cinematic.formIndex,
    cinematic.subMode,
    cinematic.isGear5,
    isSquadUnion,
    tripleUnionKey,
  ]);

  useEffect(() => {
    if (!showSakuga || customVideoUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dur = previewMode
      ? PREVIEW_CUTSCENE_DURATION
      : isSquadUnion
        ? SQUAD_UNION_CUTIN_DURATION
        : LIVE_CUTSCENE_DURATION;
    const mountMs = performance.now() - (previewMode ? 0 : cinematicRef.current.elapsed * 1000);

    const renderFrame = (nowMs: number) => {
      const c = cinematicRef.current;
      const rawSec = (nowMs - mountMs) / 1000;
      const impact = !previewMode && !isSquadUnion && c.aimed ? c.impactSec : undefined;
      // Interpolate between HUD snapshots without letting wall time outrun combat.
      const liveSec = c.elapsed + Math.min(.05,Math.max(0,(nowMs-sample.current.at)/1000));
      const t = previewMode ? rawSec % dur : Math.min(dur, Math.max(0, impact ? liveSec : rawSec));
      const u = impact ? sakugaProgress(t,impact) : t / dur;
      const W = canvas.width;
      const H = canvas.height;
      const unionMembers = (c as { tripleUnionMembers?: TripleUnionMember[] }).tripleUnionMembers;
      const activeSquadUnion =
        Array.isArray(unionMembers) && (unionMembers.length === 2 || unionMembers.length === 3);
      const unionU = activeSquadUnion && !previewMode ? u * 0.335 : u;
      const unionPartingT =
        activeSquadUnion && !previewMode && u > 0.84
          ? Math.min(1, (u - 0.84) / 0.16)
          : 0;
      const unionPartingAlpha = unionPartingT > 0 ? Math.max(0, 1 - unionPartingT) : 1;
      const variant = resolveSakugaVariant(c.characterId, c.formIndex, c.subMode);
      const hasBlackHaki = variantUsesBlackConquerorHaki(variant);

      const isNikaBajrang = variant === 'luffy_gear5_bajrang';
      const isKaidoBoloBreath =
        variant === 'kaido_dragon_breath' || variant === 'kaido_flame_dragon';
      const bwEntryFlash = isNikaBajrang && u >= 0.602 && u <= 0.634;
      const bwFlash1 = bwEntryFlash || (u >= 0.815 && u <= 0.858);
      const bwFlash2 = u >= 0.895 && u <= 0.938;
      const goldNegFlash = (isNikaBajrang || isKaidoBoloBreath) && bwFlash2;
      const unionImpactBW = unionU >= 0.64 && unionU <= 0.651;
      const impactBW = activeSquadUnion ? unionImpactBW : bwFlash1 || bwFlash2;
      const effectiveBwFlash2 = activeSquadUnion ? false : bwFlash2;
      const shakeAmp = activeSquadUnion
        ? unionU >= 0.88
          ? 1.5
          : unionU >= 0.64
            ? unionImpactBW
              ? 22
              : 13
            : unionU >= 0.34
              ? 4.5
              : 6
        : u > 0.6
          ? ((u - 0.6) / 0.4) * (isKaidoBoloBreath ? 42 : 34) + (isKaidoBoloBreath ? 12 : 0)
          : u < 0.09
            ? 9
            : isKaidoBoloBreath
              ? 6.5
              : 3.5;
      const sx = Math.sin(t * 95) * shakeAmp;
      const sy = Math.cos(t * 113) * shakeAmp * 0.7;

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (unionPartingAlpha < 1) {
        ctx.globalAlpha = unionPartingAlpha;
      }
      if (impactBW) {
        ctx.fillStyle =
          !activeSquadUnion && goldNegFlash
            ? '#fef08a'
            : effectiveBwFlash2
              ? '#ffffff'
              : '#000000';
        ctx.fillRect(0, 0, W, H);
      } else {
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#05070f');
        bg.addColorStop(0.55, '#13091f');
        bg.addColorStop(1, '#070a14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.save();
      ctx.translate(sx, sy);

      // =========================================================================
      // SQUAD UNION ULTIMATE (2-HERO SONG TƯỚNG OR 3-HERO TAM TƯỚNG CINEMA)
      // =========================================================================
      if (activeSquadUnion && unionMembers) {
        const localizedMembers = isEn
          ? unionMembers.map((m) => ({
              ...m,
              name: m.characterId ? getLocalizedFighterName(m.characterId, lang) : ensurePureEnglish(m.name),
              moveLabel: m.moveLabel ? getLocalizedSkillName('', m.moveLabel, lang) : m.moveLabel,
            }))
          : unionMembers;
        drawTripleUnionCinema(
          ctx,
          W,
          H,
          unionU,
          t,
          impactBW,
          effectiveBwFlash2,
          localizedMembers,
          unionPortraitImgsRef.current,
          isEn
        );
      }

      // =========================================================================
      // CUT 1 (u: 0.00 – 0.24): REAL ANIME PORTRAIT DIAGONAL CUT-IN & AURA FLARE
      // =========================================================================
      else if (u < 0.24) {
        const p = u / 0.24;
        if (isNikaBajrang) {
          drawLuffyGear5NikaCut1Backdrop(ctx, W, H, p, t);
        } else if (variant === 'bigmom_maser_misery') {
          drawBigMomAwakenedCut1Backdrop(ctx, W, H, p, t);
        }
        drawParallaxSakugaBackdrop(ctx, W, H, W * 0.52, H * 0.48, t, c.accent, '#fef08a', 0.85, false, false);

        ctx.save();
        ctx.translate(W * 0.5, H * 0.5);
        ctx.rotate(-0.06);
        ctx.beginPath();
        ctx.rect(-480, -84, 960, 168);
        ctx.clip();

        ctx.fillStyle = isNikaBajrang ? '#140b2b' : '#090d1a';
        ctx.fillRect(-480, -84, 960, 168);

        // Hero aura glow inside diagonal cut-in band
        const stripGlow = ctx.createRadialGradient(-40, 0, 18, -40, 0, 320);
        stripGlow.addColorStop(0, isNikaBajrang ? '#fef08a' : c.accent);
        stripGlow.addColorStop(1, 'rgba(9, 13, 26, 0)');
        ctx.globalAlpha = isNikaBajrang ? 0.46 : 0.34;
        ctx.fillStyle = stripGlow;
        ctx.fillRect(-480, -84, 960, 168);
        ctx.globalAlpha = 1;

        const portrait = portraitImgRef.current;
        if (portrait && portrait.naturalWidth > 0) {
          const slideX = -185 + p * 66;
          const imgW = 368;
          const imgH = (portrait.naturalHeight / portrait.naturalWidth) * imgW;
          ctx.drawImage(portrait, slideX, -imgH * 0.34, imgW, imgH);
        }

        // Signature anime slash flare across the cut-in strip
        ctx.fillStyle = isNikaBajrang ? '#fef08a' : c.accent;
        ctx.globalAlpha = 0.72 * (1 - p * 0.4);
        ctx.fillRect(-480, -6, 960, 12);
        ctx.globalAlpha = 1;

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.strokeRect(-480, -84, 960, 168);
        ctx.strokeStyle = isNikaBajrang ? '#f59e0b' : c.accent;
        ctx.lineWidth = 5;
        ctx.strokeRect(-480, -84, 960, 168);
        ctx.restore();

        if (isNikaBajrang) {
          drawHakiLightningBolt2D(ctx, 64, 34, W - 70, H - 42, t * 14, '#09020b', '#e11d48', 5.5);
          drawHakiLightningBolt2D(ctx, 120, H - 36, W - 120, 36, t * 16 + 2.1, '#ffffff', '#fef08a', 4);
          drawMangaImpactCallout(ctx, 'DOOM DUT DA DA!!', W * 0.74, H * 0.22, 0.7, '#f59e0b', false, false, 0.08);
        } else if (hasBlackHaki) {
          drawHakiLightningBolt2D(ctx, 80, 40, W - 90, H - 50, t * 8, '#09090b', c.accent, 4.5);
        } else {
          // Pure white/wind/elemental aura arc for Pre-TS Luffy & non-Haki fighters!
          drawHakiLightningBolt2D(ctx, 80, 40, W - 90, H - 50, t * 8, '#ffffff', c.accent, 3.2);
        }
      }

      // =========================================================================
      // CUT 2 (u: 0.24 – 0.60): HERO-SPECIFIC ANIME WIND-UP / CHOREOGRAPHY
      // =========================================================================
      else if (u < 0.6) {
        const p = (u - 0.24) / 0.36;
        drawParallaxSakugaBackdrop(ctx, W, H, W * 0.45, H * 0.52, t, c.accent, '#fef08a', 0.95, false, false);

        switch (variant) {
          // --- POST-TS LUFFY (6 HAKI/RYUO/NIKA PUNCHING FORMS) ---
          case 'luffy_base_red_roc':
            drawRedRocVolcanicPunch(ctx, W, H, p, false, t, false);
            break;
          case 'luffy_gear2_overdrive':
            drawPostTsRedHawkGatlingStorm(ctx, W, H, p, false, t, false);
            break;
          case 'luffy_gear3_grizzly_magnum':
            drawGrizzlyMagnum(ctx, W, H, p, c.accent, false, t, false);
            break;
          case 'luffy_gear4_king_cobra': {
            // Snakeman: Culverin zig-zag golden-crimson Haki python bouncing off 5 directional nodes!
            const cobraX = W * (0.58 + p * 0.28);
            const cobraY = H * 0.5;
            const bounceNodes: Array<[number, number]> = [
              [52, H * 0.84],
              [W * 0.22, H * 0.14],
              [W * 0.43, H * 0.86],
              [W * 0.66, H * 0.14],
              [W * 0.84, H * 0.78],
              [cobraX, cobraY],
            ];
            ctx.save();
            for (let m = 0; m < 6; m++) {
              const mx = W * (0.14 + m * 0.14);
              const peakY = H * (0.06 + (m % 2) * 0.08);
              const dropY = H * (0.24 + ((p * 1.45 + m * 0.19) % 0.72));
              ctx.strokeStyle = '#1f0312';
              ctx.lineWidth = 14;
              ctx.lineJoin = 'miter';
              ctx.beginPath();
              ctx.moveTo(mx - 48, H * 0.56);
              ctx.lineTo(mx, peakY);
              ctx.lineTo(mx + 18, dropY);
              ctx.stroke();
              ctx.strokeStyle = m % 2 === 0 ? '#f43f5e' : '#facc15';
              ctx.lineWidth = 5.5;
              ctx.stroke();
            }
            ctx.strokeStyle = '#1a0210';
            ctx.lineWidth = 28;
            ctx.lineJoin = 'miter';
            ctx.beginPath();
            bounceNodes.forEach(([bx, by], idx) => (idx === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)));
            ctx.stroke();
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 13;
            ctx.stroke();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 4;
            ctx.stroke();

            for (let b = 0; b < 5; b++) {
              const [nx, ny] = bounceNodes[b];
              const ringR = 22 + ((p * 52 + b * 14) % 42);
              ctx.strokeStyle = b % 2 === 0 ? '#fde047' : '#e879f9';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, cobraX, cobraY, 0.72 + p * 0.48, false, '#fde047', false, t, -0.14);
            break;
          }
          case 'luffy_gear4_king_kong': {
            const kx = W * 0.5;
            const ky = H * (0.1 + p * 0.36);
            ctx.save();
            for (let cIdx = 0; cIdx < 8; cIdx++) {
              const ang = (cIdx / 8) * Math.PI * 2 + t * 1.8;
              const cr = 105 + p * 90 + (cIdx % 2) * 28;
              ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
              ctx.beginPath();
              ctx.arc(kx + Math.cos(ang) * cr, ky + Math.sin(ang) * cr * 0.68, 34 + (cIdx % 3) * 12, 0, Math.PI * 2);
              ctx.fill();
            }
            for (let r = 0; r < 3; r++) {
              const rr = 110 + r * 44 + p * 40;
              ctx.strokeStyle = r === 0 ? '#ffffff' : r === 1 ? '#dc2626' : '#f59e0b';
              ctx.lineWidth = 7 - r * 1.5;
              ctx.beginPath();
              ctx.ellipse(kx, ky, rr * 1.28, rr * 0.78, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, kx, ky, 0.92 + p * 0.85, false, '#dc2626', false, t);
            break;
          }
          case 'luffy_gear5_bajrang':
            drawLuffyGear5BajrangSakuga(ctx, W, H, p, false, false, t, false);
            break;

          // --- PRE-TS LUFFY (NATURAL WARM SKIN RUBBER FISTS — ZERO BLACK HAKI!) ---
          case 'luffy_pre_storm':
            drawPreTsGomuStormSpiral(ctx, W, H, p, false, t, false);
            break;
          case 'luffy_pre_jet_gatling':
            drawPreTsRubberGatlingStorm(ctx, W, H, p, true, false, t, false);
            break;
          case 'luffy_pre_gigant_shell': {
            // Cut 2: Pressurized Hone Fusen (Bone Balloon) white air-blow compression rings inflating colossal natural-skin fist!
            const gx = W * 0.44;
            const gy = H * 0.52;
            const inflate = 0.58 + p * 0.96;
            ctx.save();
            // Air-blow inflow stream from left into thumb/wrist
            for (let a = 0; a < 5; a++) {
              const ay = gy + (a - 2) * 26;
              ctx.strokeStyle = a % 2 === 0 ? '#ffffff' : '#bae6fd';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(0, ay);
              ctx.quadraticCurveTo(gx * 0.48, gy + (a - 2) * 10, gx - 40, gy);
              ctx.stroke();
            }
            for (let r = 0; r < 5; r++) {
              const pulse = (p * 2.4 + r * 0.2) % 1;
              const rr = (75 + r * 34) * (0.72 + pulse * 0.65);
              ctx.strokeStyle = r % 2 === 0 ? '#ffffff' : '#bae6fd';
              ctx.lineWidth = Math.max(2, 6 - r * 0.9);
              ctx.beginPath();
              ctx.ellipse(gx, gy, rr * 1.25, rr * 0.8, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, gx, gy, inflate, false, '#bae6fd', false, t, Math.PI * 0.5, true, false);
            break;
          }

          // --- ZORO & SANJI (POST-TS & PRE-TS) ---
          case 'zoro_asura_nine':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.6 + p * 0.55, '#a855f7', false, t, 9);
            break;
          case 'zoro_pre_asura_ichibugin':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.6 + p * 0.55, '#818cf8', false, t, 9, '#e2e8f0');
            break;
          case 'zoro_koh_dragon':
            drawZoroKingOfHellDragon(ctx, W, H, p, false, t, false);
            break;
          case 'zoro_base_sanzen':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.55, c.accent, false, t, 3);
            break;
          case 'zoro_pre_sanzen_sekai':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.55, '#34d399', false, t * 1.8, 3, '#f8fafc');
            break;
          case 'zoro_pre_hiryuu_kaen':
            drawZoroHiryuuKaenSlash(ctx, W, H, p, false, t, false);
            break;
          case 'sanji_base_spectre':
          case 'sanji_diable_hell':
          case 'sanji_ifrit_plasma':
          case 'sanji_pre_flambage_shot':
            drawSanjiBlazingKickShot(
              ctx,
              W * 0.5,
              H * 0.5,
              0.55 + p * 0.65,
              variant === 'sanji_ifrit_plasma'
                ? 'ifrit'
                : variant === 'sanji_pre_flambage_shot'
                  ? 'flambage'
                  : variant === 'sanji_base_spectre'
                    ? 'spectre'
                    : 'diable',
              false,
              t
            );
            break;

          // --- STRAW HAT CREW ---
          case 'nami_mirage_gust_tempo':
          case 'usopp_pop_green_sargasso':
          case 'usopp_kayaku_dial_barrage':
          case 'chopper_kokutei_cross':
          case 'chopper_horn_antler_storm':
          case 'chopper_monster_rampage':
          case 'robin_mil_fleur_gigantesco':
          case 'robin_treinta_clutch':
          case 'brook_soul_parade_freeze':
          case 'brook_requiem_banderole':
          case 'jinbe_samehada_shotei':
          case 'sanji_pre_trois_points':
            drawStrawHatBaseOrMidVariant(ctx, W, H, p, variant, false, t, false);
            break;
          case 'nami_zeus_breeze_tempo':
            drawNamiStormDischarge(ctx, W, H, p, true, false, t, false);
            break;
          case 'nami_tornado_tempo':
            drawNamiTornadoTempo(ctx, W, H, p, false, t, false);
            break;
          case 'nami_thunderbolt_tempo':
            drawNamiStormDischarge(ctx, W, H, p, false, false, t, false);
            break;
          case 'usopp_firebird_star':
            drawUsoppFirebirdStar(ctx, W, H, p, false, t, false);
            break;
          case 'usopp_impact_wolf':
            drawUsoppImpactWolf(ctx, W, H, p, false, t, false);
            break;
          case 'chopper_kokutei_sakura':
            drawChopperKokuteiSakura(ctx, W, H, p, false, t, false);
            break;
          case 'robin_demonio_fleur':
            drawRobinBloomClutch(ctx, W, H, p, true, false, t, false);
            break;
          case 'robin_cien_fleur':
            drawRobinBloomClutch(ctx, W, H, p, false, false, t, false);
            break;
          case 'franky_radical_cannon':
            drawFrankyMechaCannon(ctx, W, H, p, 'radical', false, t, false);
            break;
          case 'franky_shogun_strong_right':
            drawFrankyMechaCannon(ctx, W, H, p, 'shogun_strong_right', false, t, false);
            break;
          case 'franky_general_cannon':
            drawFrankyMechaCannon(ctx, W, H, p, 'general_cannon', false, t, false);
            break;
          case 'franky_coup_de_vent':
            drawFrankyMechaCannon(ctx, W, H, p, 'coup_de_vent', false, t, false);
            break;
          case 'franky_centaur_fresh_fire':
            drawFrankyMechaCannon(ctx, W, H, p, 'centaur_fresh_fire', false, t, false);
            break;
          case 'brook_hanauta_ice_slash':
            drawBrookSoulSolidSlash(ctx, W, H, p, false, false);
            break;
          case 'jinbe_vagabond_drill':
            drawJinbeVagabondDrill(ctx, W, H, p, false, t, false);
            break;

          // --- YONKO, ADMIRALS, WARLORDS & LEGENDS ---
          case 'bigmom_ikoku_spear':
            drawBigMomIkokuSpear(ctx, W, H, p, false, t, false);
            break;
          case 'bigmom_maser_misery':
            drawBigMomMaserMisery(ctx, W, H, p, false, t, false);
            break;
          case 'blackbeard_black_hole':
            drawBlackbeardBlackHole(ctx, W, H, p, false, t, false);
            break;
          case 'blackbeard_yami_gura_eclipse':
            drawBlackbeardYamiGuraEclipse(ctx, W, H, p, false, t, false);
            break;
          case 'whitebeard_quake_shatter':
            drawWhitebeardQuakeFractures(ctx, W, H, p * 0.75, false, t);
            break;
          case 'whitebeard_tsunami':
            drawWhitebeardSeaquakeTsunami(ctx, W, H, p, false, t, false);
            break;
          case 'whitebeard_shima_yurashi':
          case 'fujitora_cosmic_tengai':
            drawStrawHatBaseOrMidVariant(ctx, W, H, p, variant, false, t, false);
            break;
          case 'marco_bluebird_kick':
            drawMarcoVariants(ctx, W, H, p, 'bluebird', false, t, false);
            break;
          case 'marco_phoenix_brand':
            drawMarcoVariants(ctx, W, H, p, 'brand', false, t, false);
            break;
          case 'marco_blue_phoenix':
            drawMarcoPhoenixWings(ctx, W * 0.5, H * 0.54, 0.65 + p * 0.5, false, t);
            break;
          case 'doflamingo_overheat_whip':
            drawDoflamingoVariants(ctx, W, H, p, 'overheat', false, t, false);
            break;
          case 'doflamingo_torikago_cage':
            drawDoflamingoVariants(ctx, W, H, p, 'torikago', false, t, false);
            break;
          case 'doflamingo_birdcage_godthread':
            drawDoflamingoGodThreads(ctx, W, H, p, false, false);
            break;
          case 'shanks_gryphon_cleave':
            drawSovereignSingleSlash(ctx, W, H, p, 'shanks_gryphon', false, t, false);
            break;
          case 'sovereign_kamusari':
            drawKamusariDivineDeparture(ctx, W, H, p, false, false, t, false);
            break;
          case 'roger_ace_gale':
            drawSovereignSingleSlash(ctx, W, H, p, 'roger_ace', false, t, false);
            break;
          case 'roger_divine_departure':
            drawKamusariDivineDeparture(ctx, W, H, p, true, false, t, false);
            break;
          case 'rayleigh_ryuo_intercept':
            drawSovereignSingleSlash(ctx, W, H, p, 'rayleigh_ryuo', false, t, false);
            break;
          case 'rayleigh_dark_king_slash':
            drawRayleighDarkKingSlash(ctx, W, H, p, false, false);
            break;
          case 'loki_ragnir_base':
            drawLokiRagnirVariants(ctx, W, H, p, 'base', false, t, false);
            break;
          case 'loki_ragnir_unchained':
            drawLokiRagnirVariants(ctx, W, H, p, 'unchained', false, t, false);
            break;
          case 'loki_hybrid_storm':
            drawLokiRagnirVariants(ctx, W, H, p, 'hybrid', false, t, false);
            break;
          case 'loki_nidhoggr_cataclysm':
            drawLokiNidhoggrCataclysm(ctx, W, H, p, false, t, false);
            break;
          case 'garp_blue_hole':
            drawGarpBlueHole(ctx, W, H, p, false, t, false);
            break;
          case 'garp_galaxy_impact':
            drawGarpGalaxyImpact(ctx, W, H, p, false, t, false);
            break;
          case 'sengoku_base_fleet_justice':
            drawSengokuBaseFleetJustice(ctx, W, H, p, false, t, false);
            break;
          case 'sengoku_buddha_shockwave':
            drawSengokuBuddhaShockwave(ctx, W, H, p, false, t, false);
            break;
          case 'law_gamma_knife':
            drawLawGammaKnife(ctx, W, H, p, false, false);
            break;
          case 'law_kroom_puncture':
            drawLawKroomPuncture(ctx, W, H, p, false, false);
            break;
          case 'akainu_meigo_claw':
            drawAdmiralBaseVariants(ctx, W, H, p, 'akainu_meigo', false, t, false);
            break;
          case 'akainu_ryusei_kazan':
            drawAkainuRyuseiKazan(ctx, W, H, p, false, false);
            break;
          case 'kizaru_murakumo_sword':
            drawAdmiralBaseVariants(ctx, W, H, p, 'kizaru_murakumo', false, t, false);
            break;
          case 'kizaru_yasakani':
            drawKizaruLaserRain(ctx, W, H, p, false, false);
            break;
          case 'aokiji_pheasant_beak':
            drawAdmiralBaseVariants(ctx, W, H, p, 'aokiji_pheasant', false, t, false);
            break;
          case 'aokiji_ice_age':
            drawAokijiIceAge(ctx, W, H, p, false, false);
            break;
          case 'fujitora_horizon_tiger':
            drawFujitoraHorizonTiger(ctx, W, H, p, false, t, false);
            break;
          case 'fujitora_gravity_meteor':
            drawFujitoraGravityMeteor(ctx, W, H, p, false, t, false);
            break;
          case 'ace_hiken_tunnel':
            drawAceVariants(ctx, W, H, p, 'hiken', false, t, false);
            break;
          case 'ace_hotarubi_hidaruma':
            drawAceVariants(ctx, W, H, p, 'hotarubi', false, t, false);
            break;
          case 'ace_dai_enkai_entei':
            drawAceDaiEnkaiEntei(ctx, W, H, p, false, t, false);
            break;
          case 'katakuri_mogura_peerless':
            drawKatakuriVariants(ctx, W, H, p, 'mogura', false, t, false);
            break;
          case 'katakuri_power_mochi_gatling':
            drawKatakuriVariants(ctx, W, H, p, 'power_mochi', false, t, false);
            break;
          case 'katakuri_zangiri_mogura':
            drawKatakuriZangiriMogura(ctx, W, H, p, false, t, false);
            break;
          case 'boa_slave_arrow':
            drawBoaSlaveArrow(ctx, W, H, p, false, false);
            break;
          case 'boa_perfume_femur':
            drawBoaPerfumeFemur(ctx, W, H, p, false, t, false);
            break;
          case 'smoker_white_out_jitte':
            drawSmokerWhiteOutJitte(ctx, W, H, p, false, t, false);
            break;
          case 'smoker_white_launcher':
            drawSmokerWhiteLauncher(ctx, W, H, p, false, t, false);
            break;
          case 'enel_el_thor_pillar':
            drawEnelVariants(ctx, W, H, p, 'el_thor', false, t, false);
            break;
          case 'enel_raigo_cloud_sphere':
            drawEnelVariants(ctx, W, H, p, 'raigo_sphere', false, t, false);
            break;
          case 'enel_amaru_raigo':
            drawEnelAmaruRaigo(ctx, W, H, p, false, t, false);
            break;
          case 'magellan_hydra_surge':
            drawMagellanHydraSurge(ctx, W, H, p, false, t, false);
            break;
          case 'magellan_venom_demon':
            drawMagellanVenomDemon(ctx, W, H, p, false, t, false);
            break;
          case 'kaido_hybrid_bagua':
            drawKaidoHybridBagua(ctx, W, H, p, false, t, false);
            break;
          case 'kaido_dragon_breath':
            drawKaidoDragonSakuga(ctx, W, H, p, false, false, t, false);
            break;
          case 'kaido_flame_dragon':
            drawKaidoDragonSakuga(ctx, W, H, p, true, false, t, false);
            break;
          case 'kaido_base_ragnaraku':
            drawKaidoKanaboCrashShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.65, false, false);
            break;
          case 'thunder_storm_nova':
          default:
            drawThunderStormNova(ctx, W, H, p, c.accent, false, t, false);
            break;
        }

        if (hasBlackHaki) {
          drawHakiLightningBolt2D(ctx, 110, H - 45, W - 110, 45, t * 12, '#09090b', c.accent, 5);
        }
      }

      // =========================================================================
      // CUT 3 (u: 0.60 – 1.00): FULL-IMPACT SAKUGA FINISHER + TOEI B&W FRAMES
      // =========================================================================
      else {
        const p = Math.min(1, (u - 0.6) / 0.4);
        const rushEase = p * p * (2.2 - 1.2 * p);
        const zoomScale = 0.48 + rushEase * 2.15;

        drawParallaxSakugaBackdrop(
          ctx,
          W,
          H,
          W * 0.5,
          H * 0.5,
          t * 1.4,
          c.accent,
          '#ffffff',
          1.2,
          impactBW,
          bwFlash2
        );

        switch (variant) {
          // --- POST-TS LUFFY ---
          case 'luffy_base_red_roc':
            drawRedRocVolcanicPunch(ctx, W, H, p, impactBW, t, true);
            break;
          case 'luffy_gear2_overdrive':
            drawPostTsRedHawkGatlingStorm(ctx, W, H, p, impactBW, t, true);
            break;
          case 'luffy_gear3_grizzly_magnum':
            drawGrizzlyMagnum(ctx, W, H, p, c.accent, impactBW, t * 1.4, true);
            break;
          case 'luffy_gear4_king_cobra': {
            ctx.save();
            // Spectral golden-crimson King Cobra hood & fangs behind supersonic jaw-fist!
            if (!impactBW) {
              ctx.fillStyle = 'rgba(225, 29, 72, 0.36)';
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.ellipse(W * 0.5, H * 0.48, 170 + p * 110, 120 + p * 70, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            for (let s = 0; s < 5; s++) {
              const side = s % 2 === 0 ? -1 : 1;
              const startX = side < 0 ? -30 : W + 30;
              const startY = H * (0.12 + s * 0.19);
              const midX = W * (0.5 + side * 0.24);
              const midY = startY + (s % 2 === 0 ? 75 : -75);
              ctx.strokeStyle = impactBW ? '#ffffff' : '#1a0308';
              ctx.lineWidth = 18;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(startX, startY);
              ctx.lineTo(midX, midY);
              ctx.lineTo(W * 0.5, H * 0.52);
              ctx.stroke();
              ctx.strokeStyle = impactBW ? '#000000' : s % 2 === 0 ? '#f43f5e' : '#facc15';
              ctx.lineWidth = 8;
              ctx.stroke();
            }
            for (let r = 0; r < 4; r++) {
              const rr = 90 + r * 42 + p * 120;
              ctx.strokeStyle = impactBW
                ? r % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : r % 2 === 0
                  ? '#facc15'
                  : '#e11d48';
              ctx.lineWidth = 6 - r;
              ctx.beginPath();
              ctx.arc(W * 0.5, H * 0.52, rr, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, W * 0.5, H * 0.52, zoomScale, false, '#facc15', impactBW, t);
            break;
          }
          case 'luffy_gear4_king_kong': {
            ctx.save();
            for (let s = 0; s < 5; s++) {
              const rr = (120 + s * 52) * (0.6 + p * 0.8);
              ctx.strokeStyle = impactBW
                ? s % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : s % 2 === 0
                  ? '#f8fafc'
                  : '#dc2626';
              ctx.lineWidth = Math.max(3, 9 - s);
              ctx.beginPath();
              ctx.ellipse(W * 0.5, H * 0.54, rr * 1.35, rr * 0.72, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(
              ctx,
              W * 0.5,
              H * (0.28 + p * 0.26),
              zoomScale * 1.32,
              false,
              '#dc2626',
              impactBW,
              t
            );
            break;
          }
          case 'luffy_gear5_bajrang':
            drawLuffyGear5BajrangSakuga(ctx, W, H, p, impactBW, goldNegFlash, t, true);
            break;

          // --- PRE-TS LUFFY (NATURAL SKIN TONE — ZERO BLACK HAKI!) ---
          case 'luffy_pre_storm':
            drawPreTsGomuStormSpiral(ctx, W, H, p, impactBW, t * 1.35, true);
            break;
          case 'luffy_pre_jet_gatling':
            drawPreTsRubberGatlingStorm(ctx, W, H, p, true, impactBW, t * 1.5, true);
            break;
          case 'luffy_pre_gigant_shell': {
            // Cut 3: Titanic natural-skin Gigant Pistol driving straight across screen shattering boulders (ZERO black Haki!)
            const fistX = W * (0.24 + rushEase * 0.42);
            const fistY = H * 0.52;
            ctx.save();
            // Thick stretched natural-skin rubber arm from off-screen left
            ctx.strokeStyle = impactBW ? '#ffffff' : '#3b180c';
            ctx.lineWidth = 104;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-140, fistY);
            ctx.lineTo(fistX, fistY);
            ctx.stroke();
            ctx.strokeStyle = impactBW ? '#000000' : '#eab086';
            ctx.lineWidth = 84;
            ctx.stroke();

            // Supersonic air-pressure Mach shock-cones around the Gigant Pistol
            for (let s = 0; s < 5; s++) {
              const rx = fistX + 35 - s * 42;
              const ry = 74 + s * 30 + p * 44;
              ctx.strokeStyle = impactBW
                ? s % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : s % 2 === 0
                  ? '#ffffff'
                  : '#bae6fd';
              ctx.lineWidth = Math.max(2.5, 7 - s);
              ctx.beginPath();
              ctx.ellipse(rx, fistY, 34 + s * 10, ry, 0, -Math.PI * 0.55, Math.PI * 0.55);
              ctx.stroke();
            }

            // Shattering jagged stone boulders bursting outward on impact!
            for (let b = 0; b < 14; b++) {
              const ang = ((b / 14) - 0.5) * 2.2;
              const dist = 110 + p * (190 + (b % 3) * 65);
              const bx = fistX + 60 + Math.cos(ang) * dist;
              const by = fistY + Math.sin(ang) * dist * 0.72;
              ctx.save();
              ctx.translate(bx, by);
              ctx.rotate(t * 8 + b);
              ctx.fillStyle = impactBW ? '#ffffff' : b % 2 === 0 ? '#78716c' : '#a8a29e';
              ctx.strokeStyle = impactBW ? '#000000' : '#292524';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(-22, -14);
              ctx.lineTo(16, -20);
              ctx.lineTo(26, 12);
              ctx.lineTo(-14, 18);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
            ctx.restore();
            drawAnimeColossalFist(
              ctx,
              fistX,
              fistY,
              zoomScale * 1.28,
              false,
              '#bae6fd',
              impactBW,
              t,
              Math.PI * 0.5,
              true,
              false
            );
            break;
          }

          // --- ZORO & SANJI ---
          case 'zoro_asura_nine':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.92, '#a855f7', impactBW, t, 9);
            break;
          case 'zoro_pre_asura_ichibugin':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.92, '#818cf8', impactBW, t, 9, '#f8fafc');
            break;
          case 'zoro_koh_dragon':
            drawZoroKingOfHellDragon(ctx, W, H, p, impactBW, t, true);
            break;
          case 'zoro_base_sanzen':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.95, c.accent, impactBW, t, 3);
            break;
          case 'sovereign_kamusari':
            drawKamusariDivineDeparture(ctx, W, H, p, false, impactBW, t, true);
            break;
          case 'roger_divine_departure':
            drawKamusariDivineDeparture(ctx, W, H, p, true, impactBW, t, true);
            break;
          case 'zoro_pre_sanzen_sekai':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.95, '#34d399', impactBW, t * 1.6, 3, '#f8fafc');
            break;
          case 'zoro_pre_hiryuu_kaen':
            drawZoroHiryuuKaenSlash(ctx, W, H, p, impactBW, t, true);
            break;
          case 'sanji_base_spectre':
          case 'sanji_diable_hell':
          case 'sanji_ifrit_plasma':
          case 'sanji_pre_flambage_shot':
            drawSanjiBlazingKickShot(
              ctx,
              W * 0.5,
              H * 0.5,
              zoomScale * 0.95,
              variant === 'sanji_ifrit_plasma'
                ? 'ifrit'
                : variant === 'sanji_pre_flambage_shot'
                  ? 'flambage'
                  : variant === 'sanji_base_spectre'
                    ? 'spectre'
                    : 'diable',
              impactBW,
              t
            );
            break;

          // --- STRAW HAT CREW ---
          case 'nami_mirage_gust_tempo':
          case 'usopp_pop_green_sargasso':
          case 'usopp_kayaku_dial_barrage':
          case 'chopper_kokutei_cross':
          case 'chopper_horn_antler_storm':
          case 'chopper_monster_rampage':
          case 'robin_mil_fleur_gigantesco':
          case 'robin_treinta_clutch':
          case 'brook_soul_parade_freeze':
          case 'brook_requiem_banderole':
          case 'jinbe_samehada_shotei':
          case 'sanji_pre_trois_points':
            drawStrawHatBaseOrMidVariant(ctx, W, H, p, variant, impactBW, t, true);
            break;
          case 'nami_zeus_breeze_tempo':
            drawNamiStormDischarge(ctx, W, H, p, true, impactBW, t, true);
            break;
          case 'nami_tornado_tempo':
            drawNamiTornadoTempo(ctx, W, H, p, impactBW, t, true);
            break;
          case 'nami_thunderbolt_tempo':
            drawNamiStormDischarge(ctx, W, H, p, false, impactBW, t, true);
            break;
          case 'usopp_firebird_star':
            drawUsoppFirebirdStar(ctx, W, H, p, impactBW, t, true);
            break;
          case 'usopp_impact_wolf':
            drawUsoppImpactWolf(ctx, W, H, p, impactBW, t, true);
            break;
          case 'chopper_kokutei_sakura':
            drawChopperKokuteiSakura(ctx, W, H, p, impactBW, t, true);
            break;
          case 'robin_demonio_fleur':
            drawRobinBloomClutch(ctx, W, H, p, true, impactBW, t, true);
            break;
          case 'robin_cien_fleur':
            drawRobinBloomClutch(ctx, W, H, p, false, impactBW, t, true);
            break;
          case 'franky_radical_cannon':
            drawFrankyMechaCannon(ctx, W, H, p, 'radical', impactBW, t, true);
            break;
          case 'franky_shogun_strong_right':
            drawFrankyMechaCannon(ctx, W, H, p, 'shogun_strong_right', impactBW, t, true);
            break;
          case 'franky_general_cannon':
            drawFrankyMechaCannon(ctx, W, H, p, 'general_cannon', impactBW, t, true);
            break;
          case 'franky_coup_de_vent':
            drawFrankyMechaCannon(ctx, W, H, p, 'coup_de_vent', impactBW, t, true);
            break;
          case 'franky_centaur_fresh_fire':
            drawFrankyMechaCannon(ctx, W, H, p, 'centaur_fresh_fire', impactBW, t, true);
            break;
          case 'brook_hanauta_ice_slash':
            drawBrookSoulSolidSlash(ctx, W, H, p, impactBW, true);
            break;
          case 'jinbe_vagabond_drill':
            drawJinbeVagabondDrill(ctx, W, H, p, impactBW, t, true);
            break;

          // --- YONKO, ADMIRALS, WARLORDS & LEGENDS ---
          case 'bigmom_ikoku_spear':
            drawBigMomIkokuSpear(ctx, W, H, p, impactBW, t, true);
            break;
          case 'bigmom_maser_misery':
            drawBigMomMaserMisery(ctx, W, H, p, impactBW, t, true);
            break;
          case 'blackbeard_black_hole':
            drawBlackbeardBlackHole(ctx, W, H, p, impactBW, t, true);
            break;
          case 'blackbeard_yami_gura_eclipse':
            drawBlackbeardYamiGuraEclipse(ctx, W, H, p, impactBW, t, true);
            break;
          case 'whitebeard_quake_shatter':
            drawWhitebeardQuakeFractures(ctx, W, H, 0.75 + p * 0.7, impactBW, t);
            break;
          case 'whitebeard_tsunami':
            drawWhitebeardSeaquakeTsunami(ctx, W, H, p, impactBW, t, true);
            break;
          case 'whitebeard_shima_yurashi':
          case 'fujitora_cosmic_tengai':
            drawStrawHatBaseOrMidVariant(ctx, W, H, p, variant, impactBW, t, true);
            break;
          case 'marco_bluebird_kick':
            drawMarcoVariants(ctx, W, H, p, 'bluebird', impactBW, t, true);
            break;
          case 'marco_phoenix_brand':
            drawMarcoVariants(ctx, W, H, p, 'brand', impactBW, t, true);
            break;
          case 'marco_blue_phoenix':
            drawMarcoPhoenixWings(ctx, W * 0.5, H * 0.52, zoomScale * 0.85, impactBW, t);
            break;
          case 'doflamingo_overheat_whip':
            drawDoflamingoVariants(ctx, W, H, p, 'overheat', impactBW, t, true);
            break;
          case 'doflamingo_torikago_cage':
            drawDoflamingoVariants(ctx, W, H, p, 'torikago', impactBW, t, true);
            break;
          case 'doflamingo_birdcage_godthread':
            drawDoflamingoGodThreads(ctx, W, H, p, impactBW, true);
            break;
          case 'shanks_gryphon_cleave':
            drawSovereignSingleSlash(ctx, W, H, p, 'shanks_gryphon', impactBW, t, true);
            break;
          case 'roger_ace_gale':
            drawSovereignSingleSlash(ctx, W, H, p, 'roger_ace', impactBW, t, true);
            break;
          case 'rayleigh_ryuo_intercept':
            drawSovereignSingleSlash(ctx, W, H, p, 'rayleigh_ryuo', impactBW, t, true);
            break;
          case 'rayleigh_dark_king_slash':
            drawRayleighDarkKingSlash(ctx, W, H, p, impactBW, true);
            break;
          case 'loki_ragnir_base':
            drawLokiRagnirVariants(ctx, W, H, p, 'base', impactBW, t, true);
            break;
          case 'loki_ragnir_unchained':
            drawLokiRagnirVariants(ctx, W, H, p, 'unchained', impactBW, t, true);
            break;
          case 'loki_hybrid_storm':
            drawLokiRagnirVariants(ctx, W, H, p, 'hybrid', impactBW, t, true);
            break;
          case 'loki_nidhoggr_cataclysm':
            drawLokiNidhoggrCataclysm(ctx, W, H, p, impactBW, t, true);
            break;
          case 'garp_blue_hole':
            drawGarpBlueHole(ctx, W, H, p, impactBW, t, true);
            break;
          case 'garp_galaxy_impact':
            drawGarpGalaxyImpact(ctx, W, H, p, impactBW, t, true);
            break;
          case 'sengoku_base_fleet_justice':
            drawSengokuBaseFleetJustice(ctx, W, H, p, impactBW, t, true);
            break;
          case 'sengoku_buddha_shockwave':
            drawSengokuBuddhaShockwave(ctx, W, H, p, impactBW, t, true);
            break;
          case 'law_gamma_knife':
            drawLawGammaKnife(ctx, W, H, p, impactBW, true);
            break;
          case 'law_kroom_puncture':
            drawLawKroomPuncture(ctx, W, H, p, impactBW, true);
            break;
          case 'akainu_meigo_claw':
            drawAdmiralBaseVariants(ctx, W, H, p, 'akainu_meigo', impactBW, t, true);
            break;
          case 'akainu_ryusei_kazan':
            drawAkainuRyuseiKazan(ctx, W, H, p, impactBW, true);
            break;
          case 'kizaru_murakumo_sword':
            drawAdmiralBaseVariants(ctx, W, H, p, 'kizaru_murakumo', impactBW, t, true);
            break;
          case 'kizaru_yasakani':
            drawKizaruLaserRain(ctx, W, H, 1 + p, impactBW, true);
            break;
          case 'aokiji_pheasant_beak':
            drawAdmiralBaseVariants(ctx, W, H, p, 'aokiji_pheasant', impactBW, t, true);
            break;
          case 'aokiji_ice_age':
            drawAokijiIceAge(ctx, W, H, p, impactBW, true);
            break;
          case 'fujitora_horizon_tiger':
            drawFujitoraHorizonTiger(ctx, W, H, p, impactBW, t, true);
            break;
          case 'fujitora_gravity_meteor':
            drawFujitoraGravityMeteor(ctx, W, H, p, impactBW, t, true);
            break;
          case 'ace_hiken_tunnel':
            drawAceVariants(ctx, W, H, p, 'hiken', impactBW, t, true);
            break;
          case 'ace_hotarubi_hidaruma':
            drawAceVariants(ctx, W, H, p, 'hotarubi', impactBW, t, true);
            break;
          case 'ace_dai_enkai_entei':
            drawAceDaiEnkaiEntei(ctx, W, H, p, impactBW, t, true);
            break;
          case 'katakuri_mogura_peerless':
            drawKatakuriVariants(ctx, W, H, p, 'mogura', impactBW, t, true);
            break;
          case 'katakuri_power_mochi_gatling':
            drawKatakuriVariants(ctx, W, H, p, 'power_mochi', impactBW, t, true);
            break;
          case 'katakuri_zangiri_mogura':
            drawKatakuriZangiriMogura(ctx, W, H, p, impactBW, t, true);
            break;
          case 'boa_slave_arrow':
            drawBoaSlaveArrow(ctx, W, H, p, impactBW, true);
            break;
          case 'boa_perfume_femur':
            drawBoaPerfumeFemur(ctx, W, H, p, impactBW, t, true);
            break;
          case 'smoker_white_out_jitte':
            drawSmokerWhiteOutJitte(ctx, W, H, p, impactBW, t, true);
            break;
          case 'smoker_white_launcher':
            drawSmokerWhiteLauncher(ctx, W, H, p, impactBW, t, true);
            break;
          case 'enel_el_thor_pillar':
            drawEnelVariants(ctx, W, H, p, 'el_thor', impactBW, t, true);
            break;
          case 'enel_raigo_cloud_sphere':
            drawEnelVariants(ctx, W, H, p, 'raigo_sphere', impactBW, t, true);
            break;
          case 'enel_amaru_raigo':
            drawEnelAmaruRaigo(ctx, W, H, p, impactBW, t, true);
            break;
          case 'magellan_hydra_surge':
            drawMagellanHydraSurge(ctx, W, H, p, impactBW, t, true);
            break;
          case 'magellan_venom_demon':
            drawMagellanVenomDemon(ctx, W, H, p, impactBW, t, true);
            break;
          case 'kaido_hybrid_bagua':
            drawKaidoHybridBagua(ctx, W, H, p, impactBW, t, true);
            break;
          case 'kaido_dragon_breath':
            drawKaidoDragonSakuga(ctx, W, H, p, false, impactBW, t, true, bwFlash2);
            break;
          case 'kaido_flame_dragon':
            drawKaidoDragonSakuga(ctx, W, H, p, true, impactBW, t, true, bwFlash2);
            break;
          case 'kaido_base_ragnaraku':
            drawKaidoKanaboCrashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.95, false, impactBW);
            break;
          case 'thunder_storm_nova':
          default:
            drawThunderStormNova(ctx, W, H, p, c.accent, impactBW, t, true);
            break;
        }

        // Only Conqueror/Armament Haki heroes emit black Haki lightning; Pre-TS/Elemental heroes stay pure!
        if (hasBlackHaki && !isNikaBajrang) {
          for (let b = 0; b < 4; b++) {
            const ang = (b / 4) * Math.PI * 2 + t * 5;
            drawHakiLightningBolt2D(
              ctx,
              W * 0.5,
              H * 0.5,
              W * 0.5 + Math.cos(ang) * 460,
              H * 0.5 + Math.sin(ang) * 240,
              t * 15 + b * 3.7,
              impactBW ? '#000000' : '#09090b',
              impactBW ? '#ffffff' : c.accent,
              5.5
            );
          }
        }

        // Dynamic Manga Kanji / Katakana Impact FX Callout on Climax Frames!
        if (variant !== 'bigmom_maser_misery' && !isKaidoBoloBreath) {
          const punchScale = 0.76 + Math.min(0.22, p * 0.45);
          drawMangaImpactCallout(
            ctx,
            resolveSakugaImpactCallout(variant),
            W * 0.17,
            H * 0.22,
            punchScale,
            isNikaBajrang ? '#f59e0b' : c.accent,
            impactBW,
            bwFlash2,
            -0.1
          );
        }
      }

      // Pop camera-shake transform before rendering crisp 2.35:1 theatrical widescreen framing!
      ctx.restore();

      drawWidescreenCinemaPolish(
        ctx,
        W,
        H,
        activeSquadUnion && !previewMode ? unionU : u,
        activeSquadUnion || isNikaBajrang ? '#facc15' : c.accent,
        impactBW,
        effectiveBwFlash2,
        activeSquadUnion ? [0.34, 0.64] : [0.24, 0.6]
      );
      ctx.restore();

      if (unionPartingT > 0) {
        const flashAlpha =
          unionPartingT < 0.25
            ? (unionPartingT / 0.25) * 0.85
            : ((1 - unionPartingT) / 0.75) * 0.85;
        ctx.save();
        ctx.globalAlpha = Math.max(0, flashAlpha);
        const flashGrad = ctx.createLinearGradient(0, 0, W, H);
        flashGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
        flashGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
        flashGrad.addColorStop(1, 'rgba(250, 204, 21, 0.72)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, W, H);

        const slashGrad = ctx.createLinearGradient(0, H * 0.5, W, H * 0.5);
        slashGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
        slashGrad.addColorStop(0.2, '#fde047');
        slashGrad.addColorStop(0.5, '#ffffff');
        slashGrad.addColorStop(0.8, '#fde047');
        slashGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = slashGrad;
        const streakH = 12 + (1 - unionPartingT) * 20;
        ctx.fillRect(0, H * 0.5 - streakH * 0.5, W, streakH);
        ctx.restore();
      }

      if (previewMode || t < dur) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    showSakuga,
    customVideoUrl,
    cinematic.characterId,
    cinematic.formIndex,
    cinematic.subMode,
    cinematic.skillName,
    isSquadUnion,
    tripleUnionKey,
    previewMode,
    isEn,
    lang,
  ]);

  const localizedSkillName = isEn
    ? getLocalizedSkillName('', cinematic.skillName, lang)
    : cinematic.skillName;
  const localizedSubtitle = isEn
    ? getLocalizedFightText(
        cinematic.subtitle
          .replace(/HỢP KÍCH TAM TƯỚNG/gi, 'THREE-HERO ULTIMATE')
          .replace(/HỢP KÍCH SONG TƯỚNG/gi, 'TWO-HERO ULTIMATE'),
        lang
      )
    : cinematic.subtitle;

  const localizedUnionMembers =
    isSquadUnion && tripleUnionMembers
      ? tripleUnionMembers.map((m) => ({
          ...m,
          name: isEn
            ? m.characterId
              ? getLocalizedFighterName(m.characterId, lang)
              : ensurePureEnglish(m.name)
            : m.name,
          moveLabel: m.moveLabel
            ? isEn
              ? getLocalizedSkillName('', m.moveLabel, lang)
              : m.moveLabel
            : undefined,
        }))
      : null;

  if (previewMode) {
    return (
      <div className="relative w-full h-full bg-[#05070f] overflow-hidden rounded-lg border border-amber-400/60">
        {customVideoUrl ? (
          <video
            src={customVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover block"
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={960}
            height={320}
            className="w-full h-full object-cover block"
          />
        )}
        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
          <span className="px-2.5 py-0.5 rounded bg-black/80 border border-amber-400/50 text-[11px] font-bold text-amber-200 truncate">
            {localizedSkillName}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
          >
            {isEn ? 'Close Preview' : 'Đóng Xem Thử'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        data-testid="cinematic-letterbox"
        className={`fixed top-0 inset-x-0 ${
          isSquadUnion ? 'h-[6.5vh]' : 'h-[8vh]'
        } bg-[#05070d] border-b-2 border-amber-400/80 z-30 flex items-center justify-between px-5`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-impact uppercase tracking-[0.22em] text-amber-300 whitespace-nowrap">
            {localizedSubtitle}
          </span>
        </div>
        {isTraining && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSkip();
            }}
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-amber-400/80 text-amber-300 text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{isEn ? 'Skip [Space]' : 'Bỏ qua [Space]'}</span>
          </button>
        )}
      </div>

      <div
        className={`fixed bottom-0 inset-x-0 ${
          isSquadUnion ? 'h-[8.5vh] justify-between gap-4' : 'h-[8vh] justify-center'
        } bg-[#05070d] border-t-2 border-amber-400/80 z-30 flex items-center px-5`}
      >
        <span
          className={`font-display ${
            isSquadUnion ? 'text-lg md:text-2xl shrink-0' : 'text-xl md:text-3xl'
          } font-black uppercase tracking-wider text-amber-300 manga-stroke truncate`}
        >
          {localizedSkillName}
        </span>
        {isSquadUnion && localizedUnionMembers && (
          <div className="flex items-center gap-2 min-w-0 overflow-hidden">
            {localizedUnionMembers.map((m, idx) => (
              <div
                key={`${m.characterId}-${m.formIndex}-${idx}`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950 border min-w-0 max-w-[240px]"
                style={{ borderColor: `${m.accent}66` }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: m.accent, boxShadow: `0 0 8px ${m.accent}` }}
                />
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-white truncate">
                  {m.name}
                </span>
                {m.moveLabel && (
                  <span className="hidden sm:inline text-[10px] font-bold text-amber-200/90 truncate">
                    · {m.moveLabel}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {showSakuga && (
        <div
          data-testid="cinematic-cutin"
          className="fixed inset-x-0 top-[8.6vh] z-30 flex items-start justify-center pointer-events-none px-3"
        >
          <div
            style={{width:'min(76vw, 78vh, 840px)',aspectRatio:'3 / 1'}}
            className={
              isSquadUnion
                ? 'relative overflow-hidden rounded-sm'
                : 'relative bg-[#05070f] ring-1 ring-amber-200/50 shadow-[0_5px_14px_rgba(0,0,0,0.56)] overflow-hidden rounded-sm'
            }
          >
            {customVideoUrl ? (
              <video
                src={customVideoUrl}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-contain block"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={960}
                height={320}
                className="w-full h-full object-contain block"
              />
            )}
            {!isSquadUnion && (
              <div className="absolute bottom-1 right-1 max-w-[96%] px-2 py-0.5 bg-[#05070d]/92 border border-amber-400/60">
                <span className="block truncate font-display text-[clamp(10px,1.8vh,18px)] font-black uppercase tracking-wider text-amber-200 manga-stroke whitespace-nowrap">
                  {localizedSkillName}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
