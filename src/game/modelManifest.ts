import type { CharacterId } from './types';

/**
 * Synchronous roster lookup for characters that ship external `.glb` anime models
 * in `/specs/model_manifest.json`, allowing `Fighter` to hide the procedural fallback
 * box rig on frame 0 before the async manifest/model load completes.
 */
const MANIFEST_MODEL_CHARACTER_IDS: ReadonlySet<string> = new Set<CharacterId>([
  'ace_flame',
  'akainu_magma',
  'aokiji_frost',
  'bigmom_soul',
  'blackbeard_dark',
  'boa_empress',
  'brook_pre_ts',
  'brook_soul',
  'chopper_monster',
  'chopper_pre_ts',
  'doflamingo_string',
  'enel_god',
  'franky_cyborg',
  'franky_pre_ts',
  'fujitora_gravity',
  'garp_fist',
  'jinbe_tide',
  'kaido',
  'katakuri_mochi',
  'kizaru_light',
  'law_surgeon',
  'loki_elbaf',
  'lucci_cp0',
  'luffy',
  'luffy_post_ts',
  'magellan_venom',
  'marco_phoenix',
  'nami_pre_ts',
  'nami_storm',
  'rayleigh_dark',
  'robin_bloom',
  'robin_pre_ts',
  'roger_king',
  'sanji',
  'sanji_pre_ts',
  'sengoku_buddha',
  'shanks_crimson',
  'smoker_white',
  'usopp_snipe',
  'usopp_sogeking',
  'whitebeard_quake',
  'zoro',
  'zoro_pre_ts',
]);

export function hasManifestModel(characterId: CharacterId | string): boolean {
  return MANIFEST_MODEL_CHARACTER_IDS.has(characterId);
}
