import { itemEffects } from '../../shared/itemEffects.ts';
import { recipe } from '../../shared/mobaWorkshop.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCharactersData, getCharacterSpec, getCombosData } from './specsLoader';
import { parseFbx6100Animation } from './fbx6100AnimationParser';
import { createCrowdControlRuntimeState } from '../../shared/crowdControl';
import {
  LUFFY_BASE_FBX_CLIPS,
  LUFFY_BASE_FBX_MODEL_PATH,
  alignClipBoneTracks,
  buildInPlaceClip,
  mapFighterStateToLuffyClip,
} from './LuffyFbxBaseLoader';
import {
  ACTION_META,
  DEFAULT_SETTINGS,
  KeyRemapper,
  bindKey,
  formatKeyCode,
} from './GameSettings';
import {
  MODE_WINS_PER_STAR,
  RANK_STAR_MILESTONES,
  RANKED_TIERS,
  RP_PER_DIVISION,
  RP_PER_STAR,
  RP_PER_TIER,
  SHARDS_PER_STAR,
  STARS_PER_DIVISION,
  applyRankedMatchOutcome,
  applyRankedResult,
  computeRankedProgress,
  computeRankedRpDelta,
  getRankFromRp,
  getRankPromotionBountyBonus,
  normalizeRankedRp,
} from '../../shared/rankedLadder';
import {
  BOUNTY_RANK_TIERS,
  MATCH_ROUND_DURATION_BY_MODE,
  MOBA_ITEMS_CATALOG,
  MOBA_MAP_CONFIG,
  MOBA_SUMMONER_SPELLS,
  MOBA_TOWER_SPECS,
  PIRATE_KING_MIN_BOUNTY_EXCLUSIVE,
  PIRATE_KING_MIN_BOUNTY_THRESHOLD,
  RANKED_FAIR_PLAY_CAPS,
  calculateBountyEloDelta,
  calculateBountyRankTier,
  calculateOfflineMatchBountyGain,
  calculateRankedStatBountyReward,
  getBountyTierMeta,
  isPirateKingBountyEligible,
  isYonkoBountyEligible,
} from '../../shared/combatConstants';
import { MobaMatchSimulation } from '../server/mobaSimulation';
import {
  ACCOUNT_LEVEL_MILESTONES,
  DAILY_BOUNTY_CONTRACTS,
  HERO_UNLOCK_BOUNTY_BONUS,
  MAX_ACCOUNT_LEVEL,
  SHIP_UPGRADE_BOUNTY_BONUS,
  STORY_ISLAND_CONQUEST_REWARDS,
  TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY,
  YONKO_MIN_BOUNTY_EXCLUSIVE,
  YONKO_MIN_BOUNTY_THRESHOLD,
  calculateMatchInfamyBonus,
  computeAccountLevelState,
  getLevelUpInstantBountyReward,
  getLevelUpInstantBountySum,
  getStoryIslandConquestReward,
  getTotalXpForLevel,
  getXpRequiredForNextLevel,
} from '../../shared/accountProgressionCatalog';
import {
  EXTENDED_DAILY_WEEKLY_QUESTS,
  RANKED_BOUNTY_QUESTS,
  computeExtendedQuestProgress,
  getExtendedQuestById,
} from '../../shared/eventsAndQuestsCatalog';
import {
  VIETQR_MB_CONFIG,
  buildVietQrImageUrl,
  extractVietQrOrderCode,
} from '../../shared/vietqrConfig';
import { TRANSLATIONS, translate, STAGE_LABELS_I18N } from '../i18n';
import { hashPassword, verifyPassword } from '../server/auth';
import {
  InputBufferQueue,
  resolveDirectionalSkillSlot,
  resolveNextComboMove,
  calculateHitOutcome,
  canTransformToForm,
  toggleGear4SubMode,
  getActiveFormSkills,
  getWeatherForRound,
  calculateRingOutPenalty,
  evaluateHakiClashWinner,
  computeRageGain,
  getFilledRageBars,
  evaluateHpThresholds,
  canUseConditionalSkill,
  getSkillRageCost,
  getMobaSkillRageCost,
  getNextStageForAreaChange,
  shouldTriggerAreaChange,
  buildDefaultSquad,
  assignSquadSlot,
  computeSharedHpTransfer,
  getAwakenReadyState,
  resolveAwakenButtonTier,
  resolveComboCancelSkill,
  getFormHpBonusPct,
  ARENA_RADIUS,
  WIDE_ARENA_SCALE,
  computeArenaScaleForMode,
  getActiveArenaRadius,
  setActiveArenaRadius,
} from './combatRules';
import {
  ALL_FIGHTER_IDS,
  ALLOWED_LOGIN_REWARD_HERO_TIERS,
  computeEquippedRuneTotals,
  FIGHTER_CATALOG,
  getRuneById,
  getRuneLevelMultiplier,
  getRuneUpgradeCost,
  getScrollById,
  getScrollsForFighter,
  isAllowedLoginGiftFighter,
  LOGIN_JACKPOT_FIGHTER_ID,
  MAX_LOGIN_REWARD_HERO_TIER,
  normalizeRuneSlots,
  SEVEN_DAY_LOGIN_REWARDS,
  SKILL_SCROLL_CATALOG,
  THIRTY_DAY_LOGIN_REWARDS,
} from '../../shared/economyCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  suggestFreeKeyCode,
  validateCustomSkillKey,
} from '../../shared/customSkillsCatalog';
import type { SkillSlot } from './types';
import { ALL_SYNCED_CHARACTER_IDS, getFormSyncProfile } from './FormSyncProfiles';
import {
  type MobaKdaHeroRecord,
  applyHeroKillKdaAndRewards,
  computeMinionKillDistribution,
  computeMobaRespawnSeconds,
  computeTowerEffectiveDamage,
  computeTowerShotDamage,
  findBalanced10PlayerMatch,
  isPointVisibleToTeam,
  isTowerVulnerable,
  selectMatchMvpUid,
} from '../../shared/mobaRules';
import {
  getLocalizedCritPassive,
  getLocalizedFighterArchetype,
  getLocalizedFighterEpithet,
  getLocalizedFighterName,
  getLocalizedFormName,
  getLocalizedModeLabel,
  getLocalizedPetName,
  getLocalizedShipName,
} from '../i18n/catalogLocalization';

test('specs contain all 42 fighters with full 7-slot movesets, Pre/Post-TS eras, Smoker/Rayleigh/Blackbeard, and diverse ultimates', () => {
  const data = getCharactersData();
  assert.equal(data.characters.length, 43);

  const lucci = getCharacterSpec('lucci_cp0');
  assert.equal(lucci.forms.length, 3);
  assert.equal(lucci.forms[0].id, 'lucci_base');
  assert.equal(lucci.forms[1].id, 'lucci_hybrid');
  assert.equal(lucci.forms[2].id, 'lucci_awakened');
  assert.equal(lucci.devilFruitWeakness, true);

  const luffy = getCharacterSpec('luffy');
  const luffyPostTs = getCharacterSpec('luffy_post_ts');
  const zoro = getCharacterSpec('zoro');
  const sanji = getCharacterSpec('sanji');
  const kaido = getCharacterSpec('kaido');
  const loki = getCharacterSpec('loki_elbaf');
  const whitebeard = getCharacterSpec('whitebeard_quake');
  const marco = getCharacterSpec('marco_phoenix');
  const doflamingo = getCharacterSpec('doflamingo_string');
  const rayleigh = getCharacterSpec('rayleigh_dark');
  const smoker = getCharacterSpec('smoker_white');
  const blackbeard = getCharacterSpec('blackbeard_dark');

  assert.equal(luffy.forms.length, 3);
  assert.equal(luffy.forms[1].id, 'luffy_pre_ts_gear2');
  assert.equal(luffy.forms[2].id, 'luffy_pre_ts_gear3');
  assert.equal(luffyPostTs.forms.length, 5);
  assert.equal(luffyPostTs.forms[3].id, 'luffy_gear4');
  assert.equal(luffyPostTs.forms[4].id, 'luffy_gear5');
  assert.equal(zoro.forms.length, 3);
  assert.equal(sanji.forms.length, 3);
  assert.equal(kaido.forms.length, 4);
  assert.equal(loki.forms.length, 4);
  assert.equal(whitebeard.forms.length, 3);
  assert.equal(marco.forms.length, 3);
  assert.equal(doflamingo.forms.length, 3);
  assert.equal(rayleigh.devilFruitWeakness, false);
  assert.equal(smoker.devilFruitWeakness, true);
  assert.equal(blackbeard.devilFruitWeakness, true);
  assert.equal(whitebeard.devilFruitWeakness, true);
  assert.equal(marco.devilFruitWeakness, true);
  assert.equal(doflamingo.devilFruitWeakness, true);
  assert.ok(luffyPostTs.forms[4].skills.I_neutral.name.includes('White Star Gun'));
  assert.equal(luffy.devilFruitWeakness, true);
  assert.equal(kaido.devilFruitWeakness, true);
  assert.equal(zoro.devilFruitWeakness, false);
  assert.equal(sanji.devilFruitWeakness, false);

  const requiredSlots: SkillSlot[] = [
    'U_neutral',
    'W_U',
    'S_U',
    'I_neutral',
    'W_I',
    'S_I',
    'O_ult',
  ];
  for (const char of data.characters) {
    for (const form of char.forms) {
      for (const slot of requiredSlots) {
        assert.ok(
          form.skills[slot]?.name,
          `Missing ${slot} on ${char.id}:${form.id}`
        );
      }
      assert.ok(form.conditionalSkills?.Y_awakened?.name);
      assert.ok(form.conditionalSkills?.P_desperation?.name);
      assert.ok(form.conditionalSkills?.F_finisher?.name);
    }
  }

  // Verify Rage tier costs: Normal=0, EX=100, Super=200, Ultimate=300
  assert.equal(getSkillRageCost('W_U', luffy.forms[0].skills.W_U), 0);
  assert.equal(getSkillRageCost('U_neutral', luffy.forms[0].skills.U_neutral), 100);
  assert.equal(getSkillRageCost('I_neutral', luffy.forms[0].skills.I_neutral), 200);
  assert.equal(getSkillRageCost('O_ult', luffy.forms[0].skills.O_ult), 300);
  assert.equal(luffy.forms[0].skills.U_neutral.hits, 40);

  // Verify every form has 7 distinct skill names and canonical Gear 3 Bone-Balloon moveset
  for (const char of data.characters) {
    for (const form of char.forms) {
      const names = requiredSlots.map((s) => form.skills[s].name);
      assert.equal(
        new Set(names).size,
        requiredSlots.length,
        `Duplicate skill names on ${char.id}:${form.id}`
      );
    }
  }
  const gear3 = luffy.forms[2].skills;
  assert.ok(gear3.W_U.name.includes('Gigant') || gear3.W_U.name.includes('Elephant'));
  assert.ok(gear3.S_U.name.includes('Gigant Axe'));
  assert.ok(gear3.S_I?.name.includes('Gigant Rifle'));
  assert.ok(gear3.U_neutral.name.includes('Gigant') || gear3.U_neutral.name.includes('Elephant'));
  assert.ok((gear3.O_ult.damage ?? 0) >= 500);

  // Every Pre-TS & Post-TS Luffy form (including Gear 2, Gear 3, Boundman vs Snakeman & Gear 5) has unique Ultimates!
  const luffyUlts = [
    luffy.forms[0].skills.O_ult.name,
    luffy.forms[1].skills.O_ult.name,
    luffy.forms[2].skills.O_ult.name,
    luffyPostTs.forms[0].skills.O_ult.name,
    luffyPostTs.forms[1].skills.O_ult.name,
    luffyPostTs.forms[2].skills.O_ult.name,
    getActiveFormSkills(luffyPostTs.forms[3], 'boundman').O_ult.name,
    getActiveFormSkills(luffyPostTs.forms[3], 'snakeman').O_ult.name,
    luffyPostTs.forms[4].skills.O_ult.name,
  ];
  assert.equal(new Set(luffyUlts).size, 9);

  // Whitebeard, Marco, Doflamingo each have 3 distinct Ultimates across their 3 forms
  assert.equal(new Set(whitebeard.forms.map((f) => f.skills.O_ult.name)).size, 3);
  assert.equal(new Set(marco.forms.map((f) => f.skills.O_ult.name)).size, 3);
  assert.equal(new Set(doflamingo.forms.map((f) => f.skills.O_ult.name)).size, 3);
  assert.ok(FIGHTER_CATALOG.whitebeard_quake.combatStats.critPassive.effectId === 'QUAKE_SHOCKWAVE');
  assert.ok(FIGHTER_CATALOG.marco_phoenix.combatStats.critPassive.effectId === 'PHOENIX_HEAL');
  assert.ok(FIGHTER_CATALOG.doflamingo_string.combatStats.critPassive.effectId === 'STRING_BLEED_PULL');

  const combos = getCombosData();
  assert.equal(combos.inputBufferMs, 180);
  assert.equal(combos.perfectGuardWindowMs, 200);
});

test('3-Bar Rage (0-300), HP <=35% Awakening, HP <=15% Desperation (1x), and >=20 Combo Finisher', () => {
  // Base Rage gains: Hit +6, Hurt +9, Guard +3, Perfect Guard +15
  assert.equal(computeRageGain('hit_landed', false), 6);
  assert.equal(computeRageGain('hit_taken', false), 9);
  assert.equal(computeRageGain('guard', false), 3);
  assert.equal(computeRageGain('perfect_guard', false), 15);

  // Awakened 1.5x Rage gains
  assert.equal(computeRageGain('hit_landed', true), 9);
  assert.equal(computeRageGain('hit_taken', true), 13.5);
  assert.equal(computeRageGain('guard', true), 4.5);
  assert.equal(computeRageGain('perfect_guard', true), 22.5);

  assert.equal(getFilledRageBars(0), 0);
  assert.equal(getFilledRageBars(99), 0);
  assert.equal(getFilledRageBars(100), 1);
  assert.equal(getFilledRageBars(205), 2);
  assert.equal(getFilledRageBars(300), 3);

  // HP Thresholds: 1000 maxHp -> 350 unlocks Awakening, 150 unlocks Desperation
  const full = evaluateHpThresholds(800, 1000, false, false, false);
  assert.equal(full.isAwakened, false);
  assert.equal(full.desperationReady, false);

  const awk = evaluateHpThresholds(340, 1000, false, false, false);
  assert.equal(awk.isAwakened, true);
  assert.equal(awk.justAwakened, true);
  assert.equal(awk.desperationReady, false);

  const desp = evaluateHpThresholds(140, 1000, awk.isAwakened, false, false);
  assert.equal(desp.isAwakened, true);
  assert.equal(desp.justAwakened, false);
  assert.equal(desp.desperationReady, true);
  assert.equal(desp.justUnlockedDesperation, true);

  // Once Desperation is used, it cannot be used again in the match
  const despAfterUse = evaluateHpThresholds(100, 1000, true, true, true);
  assert.equal(despAfterUse.desperationReady, false);

  assert.equal(
    canUseConditionalSkill('Y_awakened', {
      rage: 120,
      isAwakened: true,
      desperationReady: false,
      desperationUsed: false,
      comboCount: 0,
    }).allowed,
    true
  );
  assert.equal(
    canUseConditionalSkill('P_desperation', {
      rage: 0,
      isAwakened: true,
      desperationReady: true,
      desperationUsed: false,
      comboCount: 0,
    }).allowed,
    true
  );
  assert.equal(
    canUseConditionalSkill('P_desperation', {
      rage: 300,
      isAwakened: true,
      desperationReady: true,
      desperationUsed: true,
      comboCount: 0,
    }).allowed,
    false
  );
  assert.equal(
    canUseConditionalSkill('F_finisher', {
      rage: 0,
      isAwakened: false,
      desperationReady: false,
      desperationUsed: false,
      comboCount: 19,
    }).allowed,
    false
  );
  assert.equal(
    canUseConditionalSkill('F_finisher', {
      rage: 0,
      isAwakened: false,
      desperationReady: false,
      desperationUsed: false,
      comboCount: 20,
    }).allowed,
    true
  );
});

test('InputBufferQueue retains inputs within 180ms and prunes expired inputs', () => {
  const buf = new InputBufferQueue(180);
  buf.push({
    action: 'light',
    timestampMs: 1000,
    forwardHeld: false,
    backHeld: false,
    airborne: false,
  });
  buf.push({
    action: 'skill1',
    timestampMs: 1120,
    forwardHeld: true,
    backHeld: false,
    airborne: false,
  });

  const first = buf.consume(1170);
  assert.equal(first?.action, 'light');

  const expired = buf.consume(1350);
  assert.equal(expired, null);
});

test('directional skills (including S_I) and expanded combo chains resolve accurately', () => {
  assert.equal(resolveDirectionalSkillSlot('skill1', false, false), 'U_neutral');
  assert.equal(resolveDirectionalSkillSlot('skill1', true, false), 'W_U');
  assert.equal(resolveDirectionalSkillSlot('skill1', false, true), 'S_U');
  assert.equal(resolveDirectionalSkillSlot('skill2', false, false), 'I_neutral');
  assert.equal(resolveDirectionalSkillSlot('skill2', true, false), 'W_I');
  assert.equal(resolveDirectionalSkillSlot('skill2', false, true), 'S_I');
  assert.equal(resolveDirectionalSkillSlot('ult', false, false), 'O_ult');

  assert.equal(resolveNextComboMove(['J', 'J'], 'J', false, false), 'light_3_rush');
  assert.equal(resolveNextComboMove(['J', 'J', 'J'], 'J', false, false), 'light_4_finisher');
  assert.equal(resolveNextComboMove(['J', 'J'], 'L', false, false), 'sky_launcher');
  assert.equal(resolveNextComboMove(['J', 'L'], 'J', false, false), 'guard_crusher');
  assert.equal(resolveNextComboMove(['L'], 'L', false, false), 'heavy_2_smash');
  assert.equal(resolveNextComboMove([], 'L', false, false, true, false), 'advancing_breaker');
  assert.equal(resolveNextComboMove([], 'L', false, false, false, true), 'rising_counter_sweep');
  assert.equal(resolveNextComboMove(['J', 'J'], 'L', true, false), 'air_meteor_slam');
  assert.equal(resolveNextComboMove([], 'J', false, true), 'soru_dash_strike');
});

test('transformation validation, Gear 4 Boundman vs. Snakeman moveset swap, and round weather', () => {
  const luffy = getCharacterSpec('luffy');
  const luffyPostTs = getCharacterSpec('luffy_post_ts');

  assert.equal(canTransformToForm(luffy, 1, 0, 20).allowed, false);
  assert.equal(canTransformToForm(luffy, 1, 0, 25).allowed, true);
  assert.equal(canTransformToForm(luffyPostTs, 4, 0, 99).allowed, false);
  assert.equal(canTransformToForm(luffyPostTs, 4, 0, 100).allowed, true);
  assert.equal(canTransformToForm(luffyPostTs, 4, 0, 0, true).allowed, true);
  assert.equal(canTransformToForm(luffyPostTs, 0, 4, 0).allowed, true);

  assert.equal(toggleGear4SubMode('boundman'), 'snakeman');
  assert.equal(toggleGear4SubMode('snakeman'), 'boundman');

  const gear4 = luffyPostTs.forms[3];
  const boundSkills = getActiveFormSkills(gear4, 'boundman');
  const snakeSkills = getActiveFormSkills(gear4, 'snakeman');
  assert.notEqual(boundSkills.U_neutral.name, snakeSkills.U_neutral.name);
  assert.notEqual(boundSkills.I_neutral.name, snakeSkills.I_neutral.name);
  assert.notEqual(boundSkills.O_ult.name, snakeSkills.O_ult.name);
  assert.ok(snakeSkills.O_ult.name.includes('King Cobra'));
  assert.equal(snakeSkills.U_neutral.name, 'Gomu Gomu no Black Mamba');
  assert.equal(snakeSkills.U_neutral.type, 'black_mamba_sky_rain');
  assert.equal(snakeSkills.U_neutral.hits, 36);
  assert.equal(snakeSkills.U_neutral.aoeRadius, 5.6);

  const g3Ult = luffy.forms[2].skills.O_ult;
  assert.ok(g3Ult.damage >= 500);
  assert.ok((g3Ult.range ?? 0) >= 12);
  assert.ok((g3Ult.aoeRadius ?? 0) >= 6.0);

  const g5Ult = luffyPostTs.forms[4].skills.O_ult;
  assert.ok(g5Ult.damage >= 510);
  assert.ok((g5Ult.range ?? 0) >= 15);
  assert.ok((g5Ult.aoeRadius ?? 0) >= 10.0);

  assert.equal(getWeatherForRound(1), 'sunset');
  assert.equal(getWeatherForRound(2), 'storm');
  assert.equal(getWeatherForRound(3), 'moonlight');
  assert.equal(getWeatherForRound(4), 'sunset');
});

test('damage calculation handles Perfect Guard, +15% Awakened boost, Guard Break, Unblockable, and Ring-Out', () => {
  const luffy = getCharacterSpec('luffy');
  const kaido = getCharacterSpec('kaido');

  const parry = calculateHitOutcome({
    baseDamage: 120,
    attackerForm: luffy.forms[0],
    defenderForm: kaido.forms[0],
    comboCount: 1,
    isBlocking: true,
    isPerfectGuard: true,
    unblockable: false,
    guardBreak: false,
    defenderStamina: 80,
    guardDamage: 20,
  });
  assert.equal(parry.finalDamage, 0);
  assert.equal(parry.wasPerfectParried, true);
  assert.equal(parry.attackerStunned, true);
  assert.equal(parry.defenderRageGain, 15);

  const normalHit = calculateHitOutcome({
    baseDamage: 100,
    attackerForm: luffy.forms[0],
    defenderForm: luffy.forms[0],
    comboCount: 1,
    isBlocking: false,
    isPerfectGuard: false,
    unblockable: false,
    guardBreak: false,
    defenderStamina: 100,
    guardDamage: 20,
    attackerAwakened: false,
  });
  const awakenedHit = calculateHitOutcome({
    baseDamage: 100,
    attackerForm: luffy.forms[0],
    defenderForm: luffy.forms[0],
    comboCount: 1,
    isBlocking: false,
    isPerfectGuard: false,
    unblockable: false,
    guardBreak: false,
    defenderStamina: 100,
    guardDamage: 20,
    attackerAwakened: true,
  });
  assert.equal(awakenedHit.finalDamage, Math.round(normalHit.finalDamage * 1.15));

  const luffyPostTs = getCharacterSpec('luffy_post_ts');
  const unb = calculateHitOutcome({
    baseDamage: 135,
    attackerForm: luffyPostTs.forms[3],
    defenderForm: kaido.forms[0],
    comboCount: 1,
    isBlocking: true,
    isPerfectGuard: false,
    unblockable: true,
    guardBreak: false,
    defenderStamina: 100,
    guardDamage: 100,
  });
  assert.equal(unb.wasBlocked, false);
  assert.ok(unb.finalDamage > 150);

  const dfPenalty = calculateRingOutPenalty(1200, true);
  assert.equal(dfPenalty.damage, 180);
  assert.equal(dfPenalty.wetDurationSec, 1.5);

  const nonDfPenalty = calculateRingOutPenalty(1200, false);
  assert.equal(nonDfPenalty.damage, 72);

  assert.equal(evaluateHakiClashWinner(18, 12), 1);
  assert.equal(evaluateHakiClashWinner(10, 15), 2);
  assert.equal(evaluateHakiClashWinner(14, 14), 'draw');
});

test('hardware-GPU postprocessing separates SMAAEffect and ChromaticAberrationEffect passes without convolution merge error', async () => {
  const THREE = await import('three');
  const {
    BloomEffect,
    ChromaticAberrationEffect,
    EffectAttribute,
    EffectPass,
    SMAAEffect,
    ToneMappingEffect,
    ToneMappingMode,
    VignetteEffect,
  } = await import('postprocessing');

  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 500);
  const bloom = new BloomEffect({ intensity: 0.36, luminanceThreshold: 1.08 });
  const smaa = new SMAAEffect();
  const vignette = new VignetteEffect({ offset: 0.38, darkness: 0.32 });
  const toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const chromatic = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0, 0),
    radialModulation: true,
    modulationOffset: 0.16,
  });

  // Both SMAA and ChromaticAberration are CONVOLUTION effects and must never share an EffectPass
  assert.ok((smaa.getAttributes() & EffectAttribute.CONVOLUTION) !== 0);
  assert.ok((chromatic.getAttributes() & EffectAttribute.CONVOLUTION) !== 0);

  const chromaticPass = new EffectPass(cam, chromatic);
  chromaticPass.enabled = false;
  chromaticPass.recompile();

  const mainPass = new EffectPass(cam, bloom, smaa, vignette, toneMapping);
  mainPass.renderToScreen = true;
  mainPass.recompile();

  assert.equal(chromaticPass.enabled, false);
  assert.equal(mainPass.enabled, true);
  assert.equal(mainPass.renderToScreen, true);
});

test('Jump Force 3v3 squad builder, shared-HP transfer, and Area Change stage cycle work accurately', () => {
  const p1Default = buildDefaultSquad('luffy', 1);
  assert.deepEqual(p1Default, ['luffy', 'zoro', 'sanji']);
  const p2Default = buildDefaultSquad('kaido', 2);
  assert.deepEqual(p2Default, ['kaido', 'zoro', 'sanji']);

  // Assigning an existing bench member to Lead swaps them without duplicating fighters
  const swapped = assignSquadSlot(p1Default, 0, 'sanji');
  assert.deepEqual(swapped, ['sanji', 'zoro', 'luffy']);
  assert.equal(new Set(swapped).size, 3);

  // Shared Team HP preserves exact percentage across Luffy (1100) <-> Kaido (1400)
  const transferred = computeSharedHpTransfer(550, 660, 1100, 1400);
  assert.equal(transferred.hp, 700);
  assert.equal(transferred.trailHp, 840);

  // 11-Stage Area Change cycle across all One Piece Arc Arenas
  assert.equal(getNextStageForAreaChange('onigashima'), 'marineford');
  assert.equal(getNextStageForAreaChange('marineford'), 'enies_lobby');
  assert.equal(getNextStageForAreaChange('enies_lobby'), 'egghead_island');
  assert.equal(getNextStageForAreaChange('egghead_island'), 'elbaf_yggdrasil');
  assert.equal(getNextStageForAreaChange('shibuya_neo'), 'onigashima');

  // Dedicated [E] Awaken Button thresholds: 50% Ready -> step up, 100% MAX -> apex form!
  const luffy = getCharacterSpec('luffy');
  const luffyPostTs = getCharacterSpec('luffy_post_ts');
  assert.equal(getAwakenReadyState(100, 30), 'none');
  assert.equal(getAwakenReadyState(150, 50), 'half');
  assert.equal(getAwakenReadyState(300, 100), 'max');

  const halfAwaken = resolveAwakenButtonTier(luffy, 0, 160, 53);
  assert.equal(halfAwaken.canAwaken, true);
  assert.equal(halfAwaken.targetTier, 1); // Base -> Gear 2
  assert.equal(halfAwaken.isMaxAwakening, false);

  const maxAwakenPreTs = resolveAwakenButtonTier(luffy, 0, 300, 100);
  assert.equal(maxAwakenPreTs.canAwaken, true);
  assert.equal(maxAwakenPreTs.targetTier, luffy.forms.length - 1);
  assert.equal(maxAwakenPreTs.isMaxAwakening, true);

  const maxAwakenPostTs = resolveAwakenButtonTier(luffyPostTs, 0, 300, 100);
  assert.equal(maxAwakenPostTs.canAwaken, true);
  assert.equal(maxAwakenPostTs.targetTier, 4); // Post-TS Base -> Gear 5 Sun God Nika!
  assert.equal(maxAwakenPostTs.isMaxAwakening, true);

  // Kaido form ordering: Hybrid (tier 2) comes AFTER Full Azure Dragon (tier 1) and is stronger
  const kaidoSpec = getCharacterSpec('kaido');
  assert.equal(kaidoSpec.forms[1].id, 'kaido_dragon');
  assert.equal(kaidoSpec.forms[2].id, 'kaido_hybrid');
  assert.ok(kaidoSpec.forms[2].multipliers.damage > kaidoSpec.forms[1].multipliers.damage);

  // Area Change requires defender HP <= 50% (unless forceLab) + heavy/Ultimate near edge
  assert.equal(
    shouldTriggerAreaChange({
      distFromCenter: 17.2,
      arenaRadius: 22,
      isHeavyFinisherOrUlt: true,
      cooldownRemaining: 0,
      defenderHpRatio: 0.42,
    }),
    true
  );
  assert.equal(
    shouldTriggerAreaChange({
      distFromCenter: 18.0,
      arenaRadius: 22,
      isHeavyFinisherOrUlt: true,
      cooldownRemaining: 0,
      defenderHpRatio: 0.85,
    }),
    false
  );
  assert.equal(
    shouldTriggerAreaChange({
      distFromCenter: 8.0,
      arenaRadius: 22,
      isHeavyFinisherOrUlt: true,
      cooldownRemaining: 0,
      defenderHpRatio: 0.3,
    }),
    false
  );
  assert.equal(
    shouldTriggerAreaChange({
      distFromCenter: 18.5,
      arenaRadius: 22,
      isHeavyFinisherOrUlt: false,
      cooldownRemaining: 0,
      defenderHpRatio: 0.3,
    }),
    false
  );
});

test('18-Rune Board color enforcement, stacking caps, and deterministic critical hit rolls work accurately', () => {
  // Wrong-color rune in slot 0 (RED) is ignored; valid runes stack cleanly
  const totals = computeEquippedRuneTotals([
    'rune_red_kamusari',
    'rune_green_starter', // invalid color in RED slot 1 -> ignored
    'rune_purple_conqueror',
    'rune_purple_lightspeed',
    'rune_green_yonko_quest',
    'rune_green_marineford',
  ]);
  assert.equal(totals.attackPct, 14);
  assert.equal(totals.critRatePct, 20); // 12 (kamusari) + 8 (lightspeed)
  assert.equal(totals.hpBonus, 520); // 280 + 240
  assert.equal(totals.cooldownHastePct, 22); // 12 + 10
  assert.deepEqual(totals.activeResonanceRings, []);

  const luffy = getCharacterSpec('luffy');
  const critHit = calculateHitOutcome({
    baseDamage: 100,
    attackerForm: luffy.forms[0],
    defenderForm: luffy.forms[0],
    comboCount: 1,
    isBlocking: false,
    isPerfectGuard: false,
    unblockable: false,
    guardBreak: false,
    defenderStamina: 100,
    guardDamage: 20,
    attackerPowerMult: 1.2,
    defenderDefensePct: 20,
    critRatePct: 25,
    critDamageMult: 2.0,
    forceCritRoll: 0.05,
  });
  assert.equal(critHit.isCrit, true);
  assert.equal(critHit.critMultiplier, 2.0);

  const nonCritHit = calculateHitOutcome({
    baseDamage: 100,
    attackerForm: luffy.forms[0],
    defenderForm: luffy.forms[0],
    comboCount: 1,
    isBlocking: false,
    isPerfectGuard: false,
    unblockable: false,
    guardBreak: false,
    defenderStamina: 100,
    guardDamage: 20,
    attackerPowerMult: 1.2,
    defenderDefensePct: 20,
    critRatePct: 25,
    critDamageMult: 2.0,
    forceCritRoll: 0.9,
  });
  assert.equal(nonCritHit.isCrit, false);
  assert.equal(critHit.finalDamage, Math.round(nonCritHit.finalDamage * 2.0));
});

test('18-Rune Board slot normalization, level scaling, Ring 1 efficiency, locked ring guard, resonance & upgrade costs', () => {
  // normalizeRuneSlots pads 6 -> 18 and trims >18 -> 18
  const padded = normalizeRuneSlots([
    'rune_red_starter',
    null,
    'rune_purple_starter',
    null,
    'rune_green_starter',
    null,
  ]);
  assert.equal(padded.length, 18);
  assert.equal(padded[0], 'rune_red_starter');
  assert.equal(padded[2], 'rune_purple_starter');
  assert.equal(padded[4], 'rune_green_starter');
  for (let i = 6; i < 18; i++) {
    assert.equal(padded[i], null);
  }

  const overlong = Array.from({ length: 24 }, (_, idx) => (idx === 17 ? 'rune_green_room' : 'rune_red_starter'));
  const trimmed = normalizeRuneSlots(overlong);
  assert.equal(trimmed.length, 18);
  assert.equal(trimmed[17], 'rune_green_room');

  // getRuneLevelMultiplier(5) equals 2.0
  assert.equal(getRuneLevelMultiplier(undefined), 1.0);
  assert.equal(getRuneLevelMultiplier(1), 1.0);
  assert.equal(getRuneLevelMultiplier(5), 2.0);

  // Ring 1 (slotIndex 6..11) applies 0.8x efficiency; sockets in locked ring are ignored
  const ring1Board = normalizeRuneSlots([
    null,
    null,
    null,
    null,
    null,
    null,
    'rune_red_swordsman', // slot 6 (Ring 1, RED): attackPct 6, critRatePct 6
  ]);
  const lockedRing1 = computeEquippedRuneTotals(ring1Board, {}, 1);
  assert.equal(lockedRing1.attackPct, 0);
  assert.equal(lockedRing1.critRatePct, 0);

  const unlockedRing1Lv1 = computeEquippedRuneTotals(ring1Board, {}, 2);
  assert.equal(unlockedRing1Lv1.attackPct, 4.8);
  assert.equal(unlockedRing1Lv1.critRatePct, 4.8);

  const unlockedRing1Lv5 = computeEquippedRuneTotals(ring1Board, { rune_red_swordsman: 5 }, 2);
  assert.equal(unlockedRing1Lv5.attackPct, 9.6);
  assert.equal(unlockedRing1Lv5.critRatePct, 9.6);

  // Full Ring 0 triggers resonance (+3 attackPct, +60 hpBonus)
  const fullRing0 = computeEquippedRuneTotals(
    [
      'rune_red_starter', // +4 atk, +3 crit
      'rune_red_swordsman', // +6 atk, +6 crit
      'rune_purple_starter', // +4 spd, +8 critDmg
      'rune_purple_string', // +16 critDmg, +3 lifesteal
      'rune_green_starter', // +70 hp, +4 haste
      'rune_green_room', // +90 hp, +9 haste
    ],
    {},
    1
  );
  assert.deepEqual(fullRing0.activeResonanceRings, [0]);
  assert.equal(fullRing0.attackPct, 13); // 4 + 6 + 3 resonance
  assert.equal(fullRing0.hpBonus, 220); // 70 + 90 + 60 resonance

  // getRuneUpgradeCost applies 1.5x multiplier for MYTHIC_QUEST runes
  const starterRed = getRuneById('rune_red_starter')!;
  const mythicRed = getRuneById('rune_red_nika_quest')!;
  assert.ok(starterRed && mythicRed);
  assert.deepEqual(getRuneUpgradeCost(starterRed, 2), { gold: 800, diamonds: 35 });
  assert.deepEqual(getRuneUpgradeCost(mythicRed, 2), { gold: 1200, diamonds: 53 });
  assert.deepEqual(getRuneUpgradeCost(starterRed, 5), { gold: 9000, diamonds: 320 });
  assert.deepEqual(getRuneUpgradeCost(mythicRed, 5), { gold: 13500, diamonds: 480 });
  assert.equal(getRuneUpgradeCost(mythicRed, 1), null);
  assert.equal(getRuneUpgradeCost(mythicRed, 6), null);
});

test('SKILL_SCROLL_CATALOG covers all 43 fighters with 86 unique valid scrolls', () => {
  assert.equal(SKILL_SCROLL_CATALOG.length, 86);
  const seenIds = new Set<string>();
  const validSlots = new Set(['W_U', 'S_U', 'S_I']);

  for (const scroll of SKILL_SCROLL_CATALOG) {
    assert.ok(!seenIds.has(scroll.id), `Duplicate scroll id: ${scroll.id}`);
    seenIds.add(scroll.id);
    assert.ok(validSlots.has(scroll.slot), `Invalid slot ${scroll.slot} on ${scroll.id}`);
    assert.ok(typeof scroll.type === 'string' && scroll.type.trim().length > 0, `Empty type on ${scroll.id}`);
    assert.equal(getScrollById(scroll.id)?.id, scroll.id);
  }

  for (const fid of ALL_FIGHTER_IDS) {
    const scrolls = getScrollsForFighter(fid);
    assert.equal(scrolls.length, 2, `Expected 2 scrolls for fighter ${fid}, got ${scrolls.length}`);
  }
});

test('GameSettings: 55 default bindings are unique, bindKey swaps on conflict, KeyRemapper translates, and formatKeyCode formats cleanly', () => {
  assert.equal(ACTION_META.length, 55);
  const seenCodes = new Set<string>();
  for (const meta of ACTION_META) {
    const code = DEFAULT_SETTINGS.bindings[meta.action];
    assert.ok(code && !seenCodes.has(code), `Duplicate or empty default binding for ${meta.action}: ${code}`);
    seenCodes.add(code);
  }

  // Conflict swap test: bind p1_light to KeyC -> p1_guard should get MouseLeft
  const swapRes = bindKey(DEFAULT_SETTINGS, 'p1_light', 'KeyC');
  assert.equal(swapRes.settings.bindings.p1_light, 'KeyC');
  assert.equal(swapRes.settings.bindings.p1_guard, 'MouseLeft');
  assert.equal(swapRes.swappedWith?.action, 'p1_guard');

  // KeyRemapper test: rebind p1_light to KeyJ leaving MouseLeft unbound
  const customBindings = {
    ...DEFAULT_SETTINGS.bindings,
    p1_light: 'KeyJ',
  };
  const remapper = new KeyRemapper(customBindings);
  assert.equal(remapper.toCanonical('KeyJ'), 'MouseLeft');
  assert.equal(remapper.toCanonical('MouseLeft'), null);
  assert.equal(remapper.toCanonical('F1'), 'F1');

  // New defaults verify
  assert.equal(DEFAULT_SETTINGS.bindings.p1_light, 'MouseLeft');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_guard, 'KeyC');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_heavy, 'MouseRight');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_assist, 'KeyL');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_skill1, 'KeyQ');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_skill2, 'KeyE');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_ult, 'KeyR');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_awakened_super, 'KeyZ');
  assert.equal(DEFAULT_SETTINGS.bindings.p1_desperation, 'KeyX');

  // formatKeyCode formatting
  assert.equal(formatKeyCode('MouseLeft'), 'L-CLICK');
  assert.equal(formatKeyCode('MouseRight'), 'R-CLICK');
  assert.equal(formatKeyCode('KeyA'), 'A');
  assert.equal(formatKeyCode('Numpad7'), 'NUM 7');
  assert.equal(formatKeyCode('ArrowUp'), '↑');
  assert.equal(formatKeyCode('Space'), 'SPACE');
});

test('getFormHpBonusPct scales Max HP by +30%..+92% transformation tier and clamps cleanly', () => {
  assert.equal(getFormHpBonusPct(0), 0);
  assert.equal(getFormHpBonusPct(1), 30);
  assert.equal(getFormHpBonusPct(2), 48);
  assert.equal(getFormHpBonusPct(3), 68);
  assert.equal(getFormHpBonusPct(4), 92);
  assert.equal(getFormHpBonusPct(9), 92);
});

test('Loki Elbaf is SSS+ with 4 Nidhoggr/Ragnir forms and full 300-Rage tier 3 ultimate', () => {
  assert.equal(FIGHTER_CATALOG.loki_elbaf.tier, 'SSS+');
  const data = getCharactersData();
  const loki = data.characters.find((c) => c.id === 'loki_elbaf');
  assert.ok(loki);
  assert.equal(loki.forms.length, 4);
  assert.equal(loki.forms[3].id, 'loki_nidhoggr_dragon');
  assert.equal(loki.forms[3].skills.O_ult.rageCost, 300);
});

test('rankedLadder maps 6 Stars/div + 6 Shards/star (1v1=3 wins, 2v2=2 wins, 3v3=1 win) + 60 RP Bravery Shield', () => {
  assert.equal(RANKED_TIERS.length, 6);
  assert.equal(STARS_PER_DIVISION, 6);
  assert.equal(SHARDS_PER_STAR, 6);
  assert.equal(RP_PER_STAR, 600);
  assert.equal(RP_PER_DIVISION, 3600);
  assert.equal(RP_PER_TIER, 21600);
  assert.equal(MODE_WINS_PER_STAR.RANKED_1V1, 3);
  assert.equal(MODE_WINS_PER_STAR.TREASURE_RUSH_2V2, 2);
  assert.equal(MODE_WINS_PER_STAR.RANKED_3V3, 1);
  assert.equal(RANK_STAR_MILESTONES.length, 7);

  const start = getRankFromRp(0);
  assert.equal(start.tierId, 'EAST_BLUE');
  assert.equal(start.divisionLabel, 'VI');
  assert.equal(start.stars, 0);
  assert.equal(start.maxStars, 6);
  assert.equal(start.starShards, 0);
  assert.equal(start.shardsPerStar, 6);
  assert.equal(start.braveryRp, 0);

  // 1v1: 3 wins = 1 Star ★ (3 x 212 = 636 RP -> 1 Star, 0 Shards, 36 Bravery RP)
  let rp1v1 = 0;
  for (let w = 1; w <= 3; w++) {
    const out = applyRankedMatchOutcome(rp1v1, {
      didWin: true,
      winStreak: 1,
      mode: 'RANKED_1V1',
    });
    rp1v1 = out.newRp;
  }
  assert.equal(rp1v1, 636);
  const r1v1 = getRankFromRp(rp1v1);
  assert.equal(r1v1.totalStars, 1);
  assert.equal(r1v1.stars, 1);
  assert.equal(r1v1.starShards, 0);
  assert.equal(r1v1.braveryRp, 36);

  // 2v2: 2 wins = 1 Star ★ (2 x 312 = 624 RP -> 1 Star, 0 Shards, 24 Bravery RP)
  let rp2v2 = 0;
  for (let w = 1; w <= 2; w++) {
    const out = applyRankedMatchOutcome(rp2v2, {
      didWin: true,
      winStreak: 1,
      mode: 'TREASURE_RUSH_2V2',
    });
    rp2v2 = out.newRp;
  }
  assert.equal(rp2v2, 624);
  const r2v2 = getRankFromRp(rp2v2);
  assert.equal(r2v2.totalStars, 1);
  assert.equal(r2v2.starShards, 0);
  assert.equal(r2v2.braveryRp, 24);

  // 3v3: 1 win = 1 Star ★ (612 RP -> 1 Star, 0 Shards, 12 Bravery RP)
  const out3v3 = applyRankedMatchOutcome(0, {
    didWin: true,
    winStreak: 1,
    mode: 'RANKED_3V3',
  });
  assert.equal(out3v3.newRp, 612);
  assert.equal(out3v3.starsDelta, 1);
  assert.equal(out3v3.earnedShards, 6);

  const mid = getRankFromRp(22_265); // Grand Line VI + 1 Star (600) + 65 Bravery RP
  assert.equal(mid.tierId, 'GRAND_LINE');
  assert.equal(mid.divisionLabel, 'VI');
  assert.equal(mid.stars, 1);
  assert.equal(mid.totalStars, 37);
  assert.equal(mid.braveryRp, 65);
  assert.equal(mid.shieldReady, true);

  const divI = getRankFromRp(64_799); // End of Supernova I (5 Stars, 5 Shards, 99 Bravery RP)
  assert.equal(divI.tierId, 'SUPERNOVA');
  assert.equal(divI.divisionLabel, 'I');
  assert.equal(divI.stars, 5);
  assert.equal(divI.starShards, 5);
  assert.equal(divI.braveryRp, 99);

  const top = getRankFromRp(130_250); // Pirate King I (126,000 + 7 * 600 + 50)
  assert.equal(top.tierId, 'PIRATE_KING');
  assert.equal(top.divisionLabel, 'I');
  assert.equal(top.isMax, true);
  assert.equal(top.stars, 37); // Legend has no divisions: every star past 180 counts

  assert.equal(computeRankedRpDelta(true, 1, false, 0, 'RANKED_1V1'), 212);
  assert.equal(computeRankedRpDelta(true, 4, false, 0, 'RANKED_1V1'), 224);
  assert.equal(computeRankedRpDelta(false, 0, false, 0, 'RANKED_1V1'), -200);
  assert.equal(computeRankedRpDelta(true, 1, false, 0, 'TREASURE_RUSH_2V2'), 312);
  assert.equal(computeRankedRpDelta(true, 1, false, 0, 'RANKED_3V3'), 612);
  const migratedLadder = normalizeRankedRp({ RANKED_TAG_3V3: 1800 });
  assert.equal(migratedLadder.RANKED_3V3, 1800);

  // Bravery Shield at >= 60 Bravery RP absorbs Shard/Star loss (-60 RP, 0 Shards/Stars lost!)
  const shieldedOutcome = applyRankedMatchOutcome(22_265, {
    didWin: false,
    winStreak: 0,
    mode: 'RANKED_1V1',
  });
  assert.equal(shieldedOutcome.braveryShieldUsed, true);
  assert.equal(shieldedOutcome.newRp, 22_205);
  assert.equal(shieldedOutcome.delta, -60);
  assert.equal(shieldedOutcome.shardsDelta, 0);
  assert.equal(shieldedOutcome.starsDelta, 0);

  const shielded = applyRankedResult(22_265, false, 0, 'RANKED_1V1');
  assert.equal(shielded.newRp, 22_205);
  assert.equal(shielded.delta, -60);
});

test('EN / VN i18n dictionary maintains 100% key parity and variable interpolation', () => {
  const viKeys = Object.keys(TRANSLATIONS.vi).sort();
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.deepEqual(enKeys, viKeys);
  assert.equal(translate('vi', 'nav.fighters', { count: 23 }), 'Kho Tướng (23)');
  assert.equal(translate('en', 'nav.fighters', { count: 23 }), 'Fighters (23)');
  assert.equal(STAGE_LABELS_I18N.en.dressrosa, 'Corrida Grand Colosseum');
});

test('scrypt password hashing and VietQR MB Bank 0363688435 helpers validate accurately', () => {
  const { hash, salt } = hashPassword('Mugiwara#2026');
  assert.equal(verifyPassword('Mugiwara#2026', hash, salt), true);
  assert.equal(verifyPassword('WrongPass#1', hash, salt), false);

  assert.equal(VIETQR_MB_CONFIG.bankCode, 'MB');
  assert.equal(VIETQR_MB_CONFIG.accountNumber, '0363688435');
  assert.equal(VIETQR_MB_CONFIG.accountHolder, 'HOANG MINH HAI');

  const qrUrl = buildVietQrImageUrl(99000, 'GLDA1B2C3');
  assert.ok(qrUrl.includes('MB-0363688435-compact2.png'));
  assert.ok(qrUrl.includes('amount=99000'));
  assert.ok(qrUrl.includes('addInfo=GLDA1B2C3'));
  assert.ok(qrUrl.includes('HOANG+MINH+HAI'));

  assert.equal(extractVietQrOrderCode('Chuyen khoan GLDA1B2C3 nap kc'), 'GLDA1B2C3');
  assert.equal(extractVietQrOrderCode('noi dung khong co ma'), null);
});

test('dynamic arena scale expands 2v2 Treasure Rush, 3v3 Tag, and Boss Raid over 1v1', () => {
  assert.equal(computeArenaScaleForMode('1v1', null), 1.0);
  assert.equal(computeArenaScaleForMode('1v1', 'RANKED_1V1'), 1.0);
  assert.equal(computeArenaScaleForMode('3v3', null), WIDE_ARENA_SCALE);
  assert.equal(computeArenaScaleForMode('1v1', 'TREASURE_RUSH_2V2'), WIDE_ARENA_SCALE);
  assert.equal(computeArenaScaleForMode('3v3', 'RANKED_3V3'), WIDE_ARENA_SCALE);
  assert.equal(computeArenaScaleForMode('1v1', 'COOP_BOSS_RAID'), WIDE_ARENA_SCALE);

  setActiveArenaRadius(ARENA_RADIUS * WIDE_ARENA_SCALE);
  assert.ok(getActiveArenaRadius() > 32);
  setActiveArenaRadius(ARENA_RADIUS);
  assert.equal(getActiveArenaRadius(), 22);
});

test('Luffy Base FBX assets, FBX 6100 animation parser, in-place root lock & manifest wiring', () => {
  const pubDir = path.resolve(process.cwd(), 'public');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(pubDir, 'specs/model_manifest.json'), 'utf8')
  ) as { forms: Record<string, { modelPath: string | null }> };

  // Luffy Base & Gears 2-5 map to authentic rigged anime GLBs (including 1.28MB fast Gear 5!)
  assert.equal(manifest.forms.luffy_base.modelPath, '/models/heroes/luffy_pre_ts.glb');
  assert.equal(manifest.forms.luffy_post_ts_base.modelPath, '/models/heroes/luffy_post_ts.glb');
  assert.equal(manifest.forms.luffy_gear2.modelPath, '/models/heroes/luffy_gear2.glb');
  assert.equal(manifest.forms.luffy_gear3.modelPath, '/models/heroes/luffy_gear3.glb');
  assert.equal(manifest.forms.luffy_gear4_boundman.modelPath, '/models/heroes/luffy_gear4_boundman.glb');
  assert.equal(manifest.forms.luffy_gear4_snakeman.modelPath, '/models/heroes/luffy_gear4_snakeman.glb');
  assert.equal(manifest.forms.luffy_gear5.modelPath, '/models/luffy-gear5/luffy-gear5-fast.glb');

  // Verify every FBX clip and texture asset exists on disk
  for (const clip of LUFFY_BASE_FBX_CLIPS) {
    assert.ok(
      fs.existsSync(path.join(pubDir, clip.url.replace(/^\//, ''))),
      `Missing Luffy FBX asset: ${clip.url}`
    );
  }
  assert.ok(fs.existsSync(path.join(pubDir, 'models/luffy/textures/luffy_d.png')));
  assert.ok(fs.existsSync(path.join(pubDir, 'models/luffy/textures/eye_d.png')));

  // Parse real binary FBX 6100 animation clips (standing & run)
  const standingRaw = fs.readFileSync(path.join(pubDir, 'models/luffy/animations/standing.fbx'));
  const standingBuf = standingRaw.buffer.slice(
    standingRaw.byteOffset,
    standingRaw.byteOffset + standingRaw.byteLength
  );
  const standingClip = parseFbx6100Animation(standingBuf, 'standing');
  assert.ok(standingClip.tracks.length > 20, `Expected >20 tracks, got ${standingClip.tracks.length}`);
  assert.ok(standingClip.duration > 0.2, `Expected positive duration, got ${standingClip.duration}`);

  const runRaw = fs.readFileSync(path.join(pubDir, 'models/luffy/animations/run.fbx'));
  const runBuf = runRaw.buffer.slice(runRaw.byteOffset, runRaw.byteOffset + runRaw.byteLength);
  const runClip = parseFbx6100Animation(runBuf, 'run');
  const inPlaceRun = buildInPlaceClip(runClip);
  const hipsPosTrack = inPlaceRun.tracks.find((t) => /hips\.position$/i.test(t.name));
  assert.ok(hipsPosTrack, 'Expected hips.position track in run clip');
  const originX = hipsPosTrack.values[0];
  const originZ = hipsPosTrack.values[2];
  for (let i = 0; i < hipsPosTrack.values.length; i += 3) {
    assert.equal(hipsPosTrack.values[i], originX);
    assert.equal(hipsPosTrack.values[i + 2], originZ);
  }

  // Bone track alignment handles Mixamo colon prefixes
  const aligned = alignClipBoneTracks(inPlaceRun, new Set(['mixamorig:Hips']));
  assert.ok(aligned.tracks.some((t) => t.name === 'mixamorig:Hips.position'));

  // Combat state mapping
  assert.equal(mapFighterStateToLuffyClip('idle').clipId, 'standing');
  assert.equal(mapFighterStateToLuffyClip('move').clipId, 'run');
  assert.equal(mapFighterStateToLuffyClip('dash').clipId, 'run');
  assert.equal(mapFighterStateToLuffyClip('attack').clipId, 'punch');
  assert.equal(mapFighterStateToLuffyClip('jump').clipId, 'jumpUp');
  assert.equal(mapFighterStateToLuffyClip('guard').clipId, 'strafeLeft');
});

test('Extended buyable combos (14 chains) and unlimited per-form custom skills (96+) with anti-duplicate key validation', () => {
  assert.equal(COMBO_TECHNIQUE_CATALOG.length, 14);
  assert.ok(CUSTOM_SKILL_CATALOG.length >= 96);

  // Without combo unlocks, 5th hit wraps cleanly to light_1
  assert.equal(resolveNextComboMove(['J', 'J', 'J', 'J'], 'J', false, false), 'light_1');
  // With combo_5_hit unlocked, 5th hit executes light_5_flurry
  assert.equal(
    resolveNextComboMove(['J', 'J', 'J', 'J'], 'J', false, false, false, false, ['combo_5_hit']),
    'light_5_flurry'
  );
  // With combo_6_hit unlocked, 5th and 6th hits execute light_5_flurry -> light_6_apex
  assert.equal(
    resolveNextComboMove(['J', 'J', 'J', 'J'], 'J', false, false, false, false, ['combo_6_hit']),
    'light_5_flurry'
  );
  assert.equal(
    resolveNextComboMove(['J', 'J', 'J', 'J', 'J'], 'J', false, false, false, false, ['combo_6_hit']),
    'light_6_apex'
  );

  // Combo-cancel finishers (J+J+U, J+J+J+I, J+L+U)
  assert.equal(resolveComboCancelSkill(['J', 'J'], 'skill1', ['combo_jju']), 'combo_jju_burst');
  assert.equal(resolveComboCancelSkill(['J', 'J', 'J'], 'skill2', ['combo_jjji']), 'combo_jjji_storm');
  assert.equal(resolveComboCancelSkill(['J', 'L'], 'skill1', ['combo_jlu']), 'combo_jlu_meteor');
  assert.equal(resolveComboCancelSkill(['J', 'J'], 'skill1', []), null);

  // Unlimited custom skill key validation rejects core binding conflicts & duplicate custom keys
  const actionLabels: Record<string, string> = {};
  for (const m of ACTION_META) actionLabels[m.action] = m.label;

  const coreConflict = validateCustomSkillKey('KeyQ', DEFAULT_SETTINGS.bindings, actionLabels, []);
  assert.equal(coreConflict.valid, false);
  assert.equal(coreConflict.reason, 'core_conflict');

  const firstKey = suggestFreeKeyCode(DEFAULT_SETTINGS.bindings, []);
  assert.ok(firstKey, 'Should suggest a free non-conflicting key');
  const ok1 = validateCustomSkillKey(firstKey!, DEFAULT_SETTINGS.bindings, actionLabels, []);
  assert.equal(ok1.valid, true);

  const equipped = [{ skillId: 'cskill_red_hawk_meteor', keyCode: firstKey! }];
  const dupConflict = validateCustomSkillKey(
    firstKey!,
    DEFAULT_SETTINGS.bindings,
    actionLabels,
    equipped
  );
  assert.equal(dupConflict.valid, false);
  assert.equal(dupConflict.reason, 'custom_conflict');

  // Rebinding the SAME skill to its own key is permitted
  const sameSkillRebind = validateCustomSkillKey(
    firstKey!,
    DEFAULT_SETTINGS.bindings,
    actionLabels,
    equipped,
    'cskill_red_hawk_meteor'
  );
  assert.equal(sameSkillRebind.valid, true);

  // Suggests unlimited distinct keys without collision
  const chainBindings = [...equipped];
  for (let i = 1; i <= 8; i++) {
    const nextKey = suggestFreeKeyCode(DEFAULT_SETTINGS.bindings, chainBindings);
    assert.ok(nextKey, `Should find free key #${i + 1}`);
    const res = validateCustomSkillKey(nextKey!, DEFAULT_SETTINGS.bindings, actionLabels, chainBindings);
    assert.equal(res.valid, true);
    chainBindings.push({ skillId: CUSTOM_SKILL_CATALOG[i].id, keyCode: nextKey! });
  }
  assert.equal(chainBindings.length, 9);
});

test('Account Level (Lv.1 -> MAX Lv.100) curve, clamping, 14 milestones, and instant level-up Bounty surge', () => {
  assert.equal(MAX_ACCOUNT_LEVEL, 100);
  assert.equal(YONKO_MIN_BOUNTY_EXCLUSIVE, 3_000_000_000);
  assert.equal(YONKO_MIN_BOUNTY_THRESHOLD, 3_000_000_001);
  assert.equal(HERO_UNLOCK_BOUNTY_BONUS, 25_000_000);
  assert.equal(SHIP_UPGRADE_BOUNTY_BONUS, 15_000_000);

  // Smooth strictly-increasing XP curve: Lv.1->2 = 180 XP, Lv.99->100 ~ 4,800 XP, Lv.100+ = 0
  assert.equal(getXpRequiredForNextLevel(1), 180);
  const xp99 = getXpRequiredForNextLevel(99);
  assert.ok(xp99 >= 4_700 && xp99 <= 4_900, `Expected Lv.99->100 ~4,800 XP, got ${xp99}`);
  assert.equal(getXpRequiredForNextLevel(100), 0);
  assert.equal(getXpRequiredForNextLevel(150), 0);

  for (let lv = 1; lv < 99; lv++) {
    assert.ok(
      getXpRequiredForNextLevel(lv + 1) > getXpRequiredForNextLevel(lv),
      `XP curve must strictly increase at Lv.${lv}`
    );
  }

  // Clamps cleanly at Lv.1 (negative/zero XP) and MAX Lv.100 (exact & overflow XP)
  const lv1 = computeAccountLevelState(-500);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.totalXp, 0);
  assert.equal(lv1.currentLevelXp, 0);
  assert.equal(lv1.nextLevelXp, 180);
  assert.equal(lv1.isMaxLevel, false);

  const lv2 = computeAccountLevelState(180);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentLevelXp, 0);
  assert.equal(lv2.isMaxLevel, false);

  const maxXp = getTotalXpForLevel(100);
  assert.ok(maxXp > 100_000);
  const exactMax = computeAccountLevelState(maxXp);
  assert.equal(exactMax.level, 100);
  assert.equal(exactMax.isMaxLevel, true);
  assert.equal(exactMax.nextLevelXp, 0);
  assert.equal(exactMax.progressPct, 100);

  const overflowMax = computeAccountLevelState(maxXp + 9_999_999);
  assert.equal(overflowMax.level, 100);
  assert.equal(overflowMax.isMaxLevel, true);
  assert.equal(overflowMax.progressPct, 100);

  // 14 milestones at exact levels (2..100) scaling +3M -> +350M Beri
  assert.equal(ACCOUNT_LEVEL_MILESTONES.length, 14);
  assert.deepEqual(
    ACCOUNT_LEVEL_MILESTONES.map((m) => m.level),
    [2, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100]
  );
  assert.equal(ACCOUNT_LEVEL_MILESTONES[0].rewardBounty, 3_000_000);
  assert.equal(ACCOUNT_LEVEL_MILESTONES[13].rewardBounty, 350_000_000);

  // Instant level-up Bounty surge across Lv.2..100
  assert.equal(getLevelUpInstantBountyReward(1), 0);
  assert.equal(getLevelUpInstantBountyReward(2), 1_500_000);
  assert.equal(getLevelUpInstantBountyReward(100), 35_000_000);
  assert.equal(getLevelUpInstantBountyReward(101), 0);
  assert.equal(
    getLevelUpInstantBountySum(1, 3),
    getLevelUpInstantBountyReward(2) + getLevelUpInstantBountyReward(3)
  );
});

test('Canon 6-Tier Bounty thresholds (Tân Binh -> Ngũ Hoàng -> Tứ Hoàng >3B -> Vua Hải Tặc >6B) and Ranked Gates', () => {
  assert.equal(BOUNTY_RANK_TIERS.length, 6);
  assert.equal(PIRATE_KING_MIN_BOUNTY_EXCLUSIVE, 6_000_000_000);
  assert.equal(PIRATE_KING_MIN_BOUNTY_THRESHOLD, 6_000_000_001);

  // 1. ROOKIE (Tân Binh): 0 .. 50,000,000 ฿
  assert.equal(calculateBountyRankTier(0), 'ROOKIE');
  assert.equal(calculateBountyRankTier(1_000_000), 'ROOKIE');
  assert.equal(calculateBountyRankTier(50_000_000), 'ROOKIE');

  // 2. RISING_STAR (Tân Tinh): 50,000,001 .. 100,000,000 ฿
  assert.equal(calculateBountyRankTier(50_000_001), 'RISING_STAR');
  assert.equal(calculateBountyRankTier(100_000_000), 'RISING_STAR');

  // 3. SUPERNOVA (Siêu Tân Tinh): 100,000,001 .. 999,999,999 ฿
  assert.equal(calculateBountyRankTier(100_000_001), 'SUPERNOVA');
  assert.equal(calculateBountyRankTier(500_000_000), 'SUPERNOVA');
  assert.equal(calculateBountyRankTier(999_999_999), 'SUPERNOVA');

  // 4. FIFTH_EMPEROR (Ngũ Hoàng): 1,000,000,000 .. 3,000,000,000 ฿
  assert.equal(calculateBountyRankTier(1_000_000_000), 'FIFTH_EMPEROR');
  assert.equal(calculateBountyRankTier(1_500_000_000), 'FIFTH_EMPEROR');
  assert.equal(calculateBountyRankTier(3_000_000_000), 'FIFTH_EMPEROR');

  // 5. EMPEROR (Tứ Hoàng): 3,000,000,001 .. 6,000,000,000 ฿
  assert.equal(calculateBountyRankTier(3_000_000_001), 'EMPEROR');
  assert.equal(calculateBountyRankTier(5_500_000_000), 'EMPEROR');
  assert.equal(calculateBountyRankTier(6_000_000_000), 'EMPEROR');

  // 6. PIRATE_KING (Vua Hải Tặc): >= 6,000,000,001 ฿
  assert.equal(calculateBountyRankTier(6_000_000_001), 'PIRATE_KING');
  assert.equal(calculateBountyRankTier(9_500_000_000), 'PIRATE_KING');

  assert.equal(isYonkoBountyEligible(3_000_000_000), false);
  assert.equal(isYonkoBountyEligible(3_000_000_001), true);
  assert.equal(isPirateKingBountyEligible(6_000_000_000), false);
  assert.equal(isPirateKingBountyEligible(6_000_000_001), true);

  // Backwards-compatible legacy DB tier mappings
  assert.equal(getBountyTierMeta('WARLORD').id, 'SUPERNOVA');
  assert.equal(getBountyTierMeta('COMMANDER').id, 'FIFTH_EMPEROR');

  // Backwards-compatible computeRankedProgress when bountyElo is omitted
  const legacyYonko = computeRankedProgress(95_000);
  assert.equal(legacyYonko.tier.id, 'YONKO');
  assert.equal(legacyYonko.yonkoBountyGateBlocked, false);
  assert.equal(legacyYonko.yonkoBountyNeeded, 0);

  const legacyPk = computeRankedProgress(120_000);
  assert.equal(legacyPk.tier.id, 'PIRATE_KING');
  assert.equal(legacyPk.pirateKingBountyGateBlocked, false);

  // Blocked at <= 3,000,000,000 Beri (caps at COMMANDER / Ngũ Hoàng Tân Thế Giới divisionIndex 0)
  const blocked29B = computeRankedProgress(95_000, 2_900_000_000);
  assert.equal(blocked29B.yonkoBountyGateBlocked, true);
  assert.equal(blocked29B.yonkoBountyNeeded, 100_000_001);
  assert.equal(blocked29B.tier.id, 'COMMANDER');
  assert.equal(blocked29B.tier.titleVi, 'Ngũ Hoàng Tân Thế Giới');
  assert.equal(blocked29B.tier.titleEn, 'Fifth Emperor');
  assert.equal(blocked29B.tierId, 'COMMANDER');
  assert.equal(blocked29B.divisionIndex, 0);

  const blockedExact3B = computeRankedProgress(95_000, 3_000_000_000);
  assert.equal(blockedExact3B.yonkoBountyGateBlocked, true);
  assert.equal(blockedExact3B.yonkoBountyNeeded, 1);
  assert.equal(blockedExact3B.tier.id, 'COMMANDER');

  // Strictly OVER 3B unlocks YONKO!
  const unlockedYonko = computeRankedProgress(95_000, 3_000_000_001);
  assert.equal(unlockedYonko.yonkoBountyGateBlocked, false);
  assert.equal(unlockedYonko.yonkoBountyNeeded, 0);
  assert.equal(unlockedYonko.tier.id, 'YONKO');

  // Pirate King RP is gated at Ngũ Hoàng if bounty <= 3B
  const blockedPkUnder3B = computeRankedProgress(120_000, 2_500_000_000);
  assert.equal(blockedPkUnder3B.yonkoBountyGateBlocked, true);
  assert.equal(blockedPkUnder3B.tier.id, 'COMMANDER');
  assert.equal(blockedPkUnder3B.uncappedTierId, 'PIRATE_KING');

  // Pirate King RP is gated at YONKO I (6★/6★) when 3B < bounty <= 6B
  const blockedPkAt45B = computeRankedProgress(120_000, 4_500_000_000);
  assert.equal(blockedPkAt45B.yonkoBountyGateBlocked, false);
  assert.equal(blockedPkAt45B.pirateKingBountyGateBlocked, true);
  assert.equal(blockedPkAt45B.pirateKingBountyNeeded, 1_500_000_001);
  assert.equal(blockedPkAt45B.tierId, 'YONKO');
  assert.equal(blockedPkAt45B.divisionLabel, 'I');
  assert.equal(blockedPkAt45B.stars, 6);
  assert.equal(blockedPkAt45B.maxStars, 6);
  assert.equal(blockedPkAt45B.uncappedTierId, 'PIRATE_KING');

  const blockedPkExact6B = computeRankedProgress(120_000, 6_000_000_000);
  assert.equal(blockedPkExact6B.pirateKingBountyGateBlocked, true);
  assert.equal(blockedPkExact6B.pirateKingBountyNeeded, 1);
  assert.equal(blockedPkExact6B.tierId, 'YONKO');

  // Strictly OVER 6B (> 6,000,000,000 ฿) unlocks PIRATE_KING!
  const unlockedPk = computeRankedProgress(120_000, 6_000_000_001);
  assert.equal(unlockedPk.yonkoBountyGateBlocked, false);
  assert.equal(unlockedPk.pirateKingBountyGateBlocked, false);
  assert.equal(unlockedPk.pirateKingBountyNeeded, 0);
  assert.equal(unlockedPk.tierId, 'PIRATE_KING');

  // Calibrated Ranked & PvE Bounty gains scale briskly and preserve 1M floor
  assert.ok(calculateBountyEloDelta(1_000_000, 1_000_000, true, 0, 0) >= 8_000_000);
  assert.equal(calculateBountyEloDelta(1_000_000, 1_000_000, false, 0, 0), 0);
  assert.ok(calculateBountyEloDelta(2_000_000_000, 2_000_000_000, true, 3, 0) >= 34_000_000);
  assert.ok(calculateOfflineMatchBountyGain(1_000_000, true, 20, 0) >= 2_500_000);
  assert.ok(calculateOfflineMatchBountyGain(2_000_000_000, true, 30, 0) >= 18_000_000);
});

test('calculateRankedStatBountyReward always awards positive +Beri and scales strictly higher with combat stats', () => {
  const lowDefeat = calculateRankedStatBountyReward({
    didWin: false,
    damageDealt: 120,
    maxCombo: 2,
    durationSec: 105,
    isMvp: false,
    winStreak: 0,
    mode: 'RANKED_1V1',
    playerBounty: 10_000_000,
    opponentBounty: 10_000_000,
  });
  assert.ok(lowDefeat.totalBountyGain >= 1_800_000, 'Even low-stat defeat must award positive +Beri');
  assert.equal(lowDefeat.performanceGrade, 'C');

  const highStatDefeat = calculateRankedStatBountyReward({
    didWin: false,
    damageDealt: 1_900,
    maxCombo: 22,
    durationSec: 65,
    isMvp: false,
    winStreak: 0,
    mode: 'RANKED_1V1',
    playerBounty: 10_000_000,
    opponentBounty: 25_000_000,
  });
  assert.ok(highStatDefeat.damageBounty > lowDefeat.damageBounty);
  assert.ok(highStatDefeat.comboBounty > lowDefeat.comboBounty);
  assert.ok(highStatDefeat.performanceScore > lowDefeat.performanceScore);
  assert.ok(highStatDefeat.totalBountyGain > lowDefeat.totalBountyGain);

  const moderateWin = calculateRankedStatBountyReward({
    didWin: true,
    damageDealt: 1_900,
    maxCombo: 22,
    durationSec: 65,
    isMvp: false,
    winStreak: 1,
    mode: 'RANKED_1V1',
    playerBounty: 50_000_000,
    opponentBounty: 50_000_000,
  });
  assert.ok(moderateWin.dominanceBounty > highStatDefeat.dominanceBounty);
  assert.ok(moderateWin.performanceScore > highStatDefeat.performanceScore);
  assert.ok(moderateWin.totalBountyGain > highStatDefeat.totalBountyGain);

  const apexSssWin = calculateRankedStatBountyReward({
    didWin: true,
    damageDealt: 4_200,
    maxCombo: 44,
    durationSec: 20,
    isMvp: true,
    winStreak: 6,
    mode: 'RANKED_3V3',
    playerBounty: 1_200_000_000,
    opponentBounty: 3_500_000_000,
  });
  assert.equal(apexSssWin.performanceGrade, 'SSS');
  assert.ok(apexSssWin.performanceScore >= 88 && apexSssWin.performanceScore <= 100);
  assert.ok(apexSssWin.damageBounty > moderateWin.damageBounty);
  assert.ok(apexSssWin.comboBounty > moderateWin.comboBounty);
  assert.ok(apexSssWin.dominanceBounty > moderateWin.dominanceBounty);
  assert.ok(apexSssWin.streakBounty > moderateWin.streakBounty);
  assert.ok(
    apexSssWin.totalBountyGain >= 84_000_000,
    `Expected SSS dominant win >= 84M Beri, got ${apexSssWin.totalBountyGain}`
  );
});

test('Rank promotion Bounty bursts, 8-Island Story Conquest, Daily Contracts, Infamy Multipliers & Ranked Quests', () => {
  // Rank promotion bursts: Star (+8M), Division (+30M), Major Tier (+120M -> +350M)
  const starPromo = getRankPromotionBountyBonus(500, 650);
  assert.equal(starPromo.promotedStar, true);
  assert.equal(starPromo.promotedDivision, false);
  assert.equal(starPromo.promotedTier, false);
  assert.equal(starPromo.bountyBonus, 8_000_000);

  const divPromo = getRankPromotionBountyBonus(3_500, 3_700);
  assert.equal(divPromo.promotedStar, true);
  assert.equal(divPromo.promotedDivision, true);
  assert.equal(divPromo.promotedTier, false);
  assert.equal(divPromo.bountyBonus, 30_000_000);

  const grandLinePromo = getRankPromotionBountyBonus(21_500, 21_700);
  assert.equal(grandLinePromo.promotedTier, true);
  assert.equal(grandLinePromo.bountyBonus, 120_000_000);

  const pirateKingPromo = getRankPromotionBountyBonus(107_900, 108_100);
  assert.equal(pirateKingPromo.promotedTier, true);
  assert.equal(pirateKingPromo.bountyBonus, 350_000_000);

  // 8-Island Story Conquest Bounty Table ("Phá Đảo Tăng Beri")
  assert.equal(STORY_ISLAND_CONQUEST_REWARDS.length, 8);
  assert.equal(getStoryIslandConquestReward(1)?.firstClearBounty, 15_000_000);
  assert.equal(getStoryIslandConquestReward(8)?.firstClearBounty, 350_000_000);
  assert.ok(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY > 1_100_000_000);
  assert.equal(TOTAL_STORY_ISLANDS_FIRST_CLEAR_BOUNTY, 1_105_000_000);

  // 5 Daily Bounty Hunter Contracts (+12M -> +65M)
  assert.equal(DAILY_BOUNTY_CONTRACTS.length, 5);
  const minContractBounty = Math.min(...DAILY_BOUNTY_CONTRACTS.map((c) => c.rewardBounty));
  const maxContractBounty = Math.max(...DAILY_BOUNTY_CONTRACTS.map((c) => c.rewardBounty));
  assert.equal(minContractBounty, 12_000_000);
  assert.equal(maxContractBounty, 65_000_000);

  // Match Infamy Bonus: Win Streak (2w=1.25x, 3w=1.5x, 5w+=2.0x), Giant-Slayer +35%, Combo +4M/+10M, Ult +5M, Awaken +3M, Boss Raid +45M
  const megaWin = calculateMatchInfamyBonus({
    didWin: true,
    isRanked: true,
    winStreak: 5,
    maxCombo: 28,
    usedUltimate: true,
    usedAwakening: true,
    defeatedHigherBounty: true,
    isBossRaid: true,
    isStoryClear: true,
    storyIslandIndex: 8,
    isFirstStoryClear: true,
  });
  assert.equal(megaWin.winStreakMultiplier, 2.0);
  const breakdownSum = megaWin.breakdown.reduce((sum, b) => sum + b.bountyBonus, 0);
  assert.equal(megaWin.totalBountyBonus, breakdownSum);
  assert.ok(megaWin.breakdown.some((b) => b.id === 'combo_style_25' && b.bountyBonus === 10_000_000));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'ultimate_finisher' && b.bountyBonus === 5_000_000));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'awakening_surge' && b.bountyBonus === 3_000_000));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'boss_raid_conquest' && b.bountyBonus === 45_000_000));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'giant_slayer_upset' && b.bountyBonus > 0));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'win_streak_5x' && b.bountyBonus > 0));
  assert.ok(megaWin.breakdown.some((b) => b.id === 'story_island_first_clear' && b.bountyBonus === 350_000_000));
  assert.ok(megaWin.accountXpGain >= 1_000);

  // 10 Brand-New RANKED_BOUNTY quests + rewardBounty/rewardAccountXp across all 24 extended quests
  assert.equal(RANKED_BOUNTY_QUESTS.length, 10);
  assert.equal(EXTENDED_DAILY_WEEKLY_QUESTS.length, 24);
  for (const q of EXTENDED_DAILY_WEEKLY_QUESTS) {
    assert.ok((q.rewardBounty ?? 0) >= 5_000_000, `Expected rewardBounty on ${q.id}`);
    assert.ok(typeof q.rewardAccountXp === 'number', `Expected rewardAccountXp on ${q.id}`);
  }
  const yonkoQuest = getExtendedQuestById('eq_rb_yonko_3b_plus')!;
  assert.ok(yonkoQuest);
  assert.equal(yonkoQuest.target, 3_000_000_001);
  assert.equal(computeExtendedQuestProgress(yonkoQuest, { bountyElo: 3_000_000_000 }).completed, false);
  assert.equal(computeExtendedQuestProgress(yonkoQuest, { bountyElo: 3_000_000_001 }).completed, true);

  const lv60Quest = getExtendedQuestById('eq_rb_account_lv60')!;
  assert.equal(computeExtendedQuestProgress(lv60Quest, { accountLevel: 59 }).completed, false);
  assert.equal(computeExtendedQuestProgress(lv60Quest, { accountLevel: 60 }).completed, true);
});

test('the 30-day login calendar gives no hero above tier S, except Law as the jackpot of day 30', () => {
  assert.equal(MAX_LOGIN_REWARD_HERO_TIER, 'S');
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('C'), true);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('B'), true);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('A'), true);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('S'), true);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('SS'), false);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('SSS'), false);
  assert.equal(ALLOWED_LOGIN_REWARD_HERO_TIERS.has('SSS+'), false);

  for (const fid of ALL_FIGHTER_IDS) {
    const tier = FIGHTER_CATALOG[fid].tier;
    const expectedAllowed = tier === 'C' || tier === 'B' || tier === 'A' || tier === 'S';
    assert.equal(
      isAllowedLoginGiftFighter(fid),
      expectedAllowed,
      `Unexpected isAllowedLoginGiftFighter(${fid}) for tier ${tier}`
    );
  }

  assert.equal(THIRTY_DAY_LOGIN_REWARDS.length, 30);
  assert.equal(SEVEN_DAY_LOGIN_REWARDS.length, 7);
  assert.deepEqual(SEVEN_DAY_LOGIN_REWARDS, THIRTY_DAY_LOGIN_REWARDS.slice(0, 7));

  const heroDays: [number, string][] = [];

  THIRTY_DAY_LOGIN_REWARDS.forEach((entry, index) => {
    assert.equal(entry.day, index + 1, `Expected contiguous day ${index + 1}, got ${entry.day}`);
    assert.ok(entry.gold >= 800, `Expected gold >= 800 on day ${entry.day}`);
    // Free diamonds come on the five big days only; the other days pay in gold.
    assert.equal(entry.diamonds > 0, [3, 7, 14, 21, 30].includes(entry.day), `Diamonds on day ${entry.day}`);
    assert.ok((entry.bountyBonus ?? 0) >= 1_500_000, `Expected bountyBonus on day ${entry.day}`);
    assert.ok((entry.accountXp ?? 0) >= 40, `Expected accountXp on day ${entry.day}`);
    assert.ok(entry.label.trim().length > 0, `Missing label on day ${entry.day}`);
    assert.ok((entry.labelEn ?? '').trim().length > 0, `Missing labelEn on day ${entry.day}`);

    if (entry.rewardRuneId) {
      assert.ok(
        getRuneById(entry.rewardRuneId) !== null,
        `Invalid rewardRuneId ${entry.rewardRuneId} on day ${entry.day}`
      );
    }

    if (entry.rewardFighterId) {
      const hero = FIGHTER_CATALOG[entry.rewardFighterId];
      assert.ok(hero, `Unknown rewardFighterId ${entry.rewardFighterId} on day ${entry.day}`);
      heroDays.push([entry.day, entry.rewardFighterId]);
      assert.equal(
        isAllowedLoginGiftFighter(entry.rewardFighterId),
        entry.rewardFighterId !== LOGIN_JACKPOT_FIGHTER_ID,
        `Day ${entry.day}: ${entry.rewardFighterId} is ${hero.tier}`
      );
      for (const text of [entry.label, entry.labelEn ?? '']) {
        const said = /(?:Hạng|Tier|[^A-Z])\s?(SSS\+|SSS|SS|S|A|B|C)(?=-Tier| |!)/.exec(text)?.[1];
        if (/Hạng|Tier/.test(text)) assert.equal(said, hero.tier, `Day ${entry.day} names the wrong tier: ${text}`);
      }
      assert.ok((entry.duplicateHeroGold ?? 0) > 0, `Missing duplicateHeroGold on day ${entry.day}`);
      assert.ok(
        (entry.duplicateHeroDiamonds ?? 0) > 0,
        `Missing duplicateHeroDiamonds on day ${entry.day}`
      );
    }
  });

  assert.deepEqual(heroDays, [
    [3, 'robin_bloom'],
    [7, 'zoro_pre_ts'],
    [21, 'sanji_pre_ts'],
    [30, LOGIN_JACKPOT_FIGHTER_ID],
  ]);
});

test('Combo & Custom Skill choreography (Loki alternating hammer arcs + 8 new combo motion styles) and directional VFXManager arcs are wired', () => {
  const fighterSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/Fighter.ts'),
    'utf8'
  );
  const vfxSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/VFXManager.ts'),
    'utf8'
  );

  const requiredComboStyles = [
    'combo_jab_right',
    'combo_hook_left',
    'combo_uppercut',
    'combo_spin_backfist',
    'combo_flurry_barrage',
    'combo_apex_smash',
    'combo_sweep_low',
    'combo_lunge_pierce',
  ];
  for (const style of requiredComboStyles) {
    assert.ok(
      fighterSrc.includes(`'${style}'`),
      `Fighter.ts missing SkillMotionStyle literal '${style}'`
    );
  }

  // Verify resolveComboMoveChoreography & resolveCustomSkillMotionStyleForHero exist and are wired
  assert.ok(fighterSrc.includes('export function resolveComboMoveChoreography('));
  assert.ok(fighterSrc.includes('export function resolveCustomSkillMotionStyleForHero('));
  assert.ok(fighterSrc.includes('this.resolveComboMoveChoreography(moveId)'));
  assert.ok(
    !fighterSrc.includes("comboMoveId: moveId,\n      motionStyle: 'standard'"),
    'executeComboMove must not hardcode motionStyle: standard'
  );

  // Every customUniversal.playClip call must pass both motionStyle and strikeSide
  const playClipCalls = [...fighterSrc.matchAll(/customUniversal\?\.playClip\([\s\S]*?\}\);/g)];
  assert.ok(playClipCalls.length >= 6, `Expected at least 6 playClip calls, found ${playClipCalls.length}`);
  for (const match of playClipCalls) {
    assert.ok(
      match[0].includes('motionStyle:') && match[0].includes('strikeSide:'),
      `playClip call missing motionStyle/strikeSide:\n${match[0]}`
    );
  }

  // Every CustomSkillVfxArchetype used in CUSTOM_SKILL_CATALOG must be explicitly handled in resolveCustomSkillMotionStyleForHero
  const archetypes = new Set(CUSTOM_SKILL_CATALOG.map((s) => s.vfxArchetype));
  assert.ok(archetypes.size >= 16);
  for (const arch of archetypes) {
    assert.ok(
      fighterSrc.includes(`case '${arch}':`),
      `Fighter.ts missing explicit motionStyle case for CustomSkillVfxArchetype '${arch}'`
    );
  }

  // Directional VFXManager arcs accept optional motionStyle and handle distinct combo orientations
  assert.match(vfxSrc, /public spawnComboPunchArc\([\s\S]*?motionStyle\?: string/);
  assert.match(vfxSrc, /public spawnLokiRagnirCleaveArc\([\s\S]*?motionStyle\?: string/);
  assert.match(vfxSrc, /public spawnNidhoggrClawRend\([\s\S]*?motionStyle\?: string/);
  for (const style of [
    'combo_jab_right',
    'combo_hook_left',
    'combo_uppercut',
    'combo_apex_smash',
    'combo_flurry_barrage',
    'combo_spin_backfist',
    'combo_sweep_low',
    'combo_lunge_pierce',
  ]) {
    assert.ok(
      vfxSrc.includes(`'${style}'`),
      `VFXManager.ts missing directional VFX branch for '${style}'`
    );
  }
});

test('2v2 & 3v3 Twin-Stronghold tactical durations, fair-play caps, and wide arena radius (1.92x) work without clamp-down', () => {
  assert.ok(
    MATCH_ROUND_DURATION_BY_MODE.TREASURE_RUSH_2V2 >= 300,
    `Expected TREASURE_RUSH_2V2 duration >= 300s, got ${MATCH_ROUND_DURATION_BY_MODE.TREASURE_RUSH_2V2}`
  );
  assert.equal(MATCH_ROUND_DURATION_BY_MODE.TREASURE_RUSH_2V2, 360);
  assert.equal(
    MATCH_ROUND_DURATION_BY_MODE.RANKED_3V3,
    0,
    `Expected RANKED_3V3 duration 0 (unlimited MOBA match), got ${MATCH_ROUND_DURATION_BY_MODE.RANKED_3V3}`
  );

  assert.equal(RANKED_FAIR_PLAY_CAPS.strongholdMaxHp, 10_000);
  assert.equal(RANKED_FAIR_PLAY_CAPS.tacticalScoreToWin, 200);
  assert.equal(RANKED_FAIR_PLAY_CAPS.teamModeNormalizedBaseHp, 3_200);

  assert.ok(
    WIDE_ARENA_SCALE >= 1.85,
    `Expected WIDE_ARENA_SCALE >= 1.85, got ${WIDE_ARENA_SCALE}`
  );
  assert.equal(WIDE_ARENA_SCALE, 1.92);
  assert.equal(computeArenaScaleForMode('3v3', null), WIDE_ARENA_SCALE);
  assert.equal(computeArenaScaleForMode('1v1', 'TREASURE_RUSH_2V2'), WIDE_ARENA_SCALE);
  assert.equal(computeArenaScaleForMode('1v1', 'RANKED_3V3'), WIDE_ARENA_SCALE);

  const prevRadius = getActiveArenaRadius();
  try {
    const expectedWideRadius = ARENA_RADIUS * WIDE_ARENA_SCALE;
    setActiveArenaRadius(expectedWideRadius);
    assert.ok(
      Math.abs(getActiveArenaRadius() - expectedWideRadius) < 1e-6,
      `Expected getActiveArenaRadius() to preserve ${expectedWideRadius}, got ${getActiveArenaRadius()}`
    );
  } finally {
    setActiveArenaRadius(prevRadius);
  }
});

test('3v3 MOBA Battlefield: Marine vs Pirate factions, 8-tower layout, 6 ambush bushes, turret aggro, and syncMobaBattlefield wiring', () => {
  const typesSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/types.ts'),
    'utf8'
  );
  const engineSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/GameEngine.ts'),
    'utf8'
  );

  // Verify exported MOBA types & TacticalBattlefieldHudState extensions
  for (const symbol of [
    "export type BattleFactionId = 'marine' | 'pirate';",
    'export interface MobaTowerHud',
    'export interface MobaBushHud',
    'export interface MobaMinionDotHud',
    'team1Faction?: BattleFactionId;',
    'team2Faction?: BattleFactionId;',
    'mobaTowers?: MobaTowerHud[];',
    'mobaBushes?: MobaBushHud[];',
    'mobaMinions?: MobaMinionDotHud[];',
    'p1InBush?: boolean;',
    'p1AmbushReady?: boolean;',
    'p1UnderEnemyTowerAggro?: boolean;',
    'p1MinionKills?: number;',
    'nextWaveCountdownSec?: number;',
  ]) {
    assert.ok(typesSrc.includes(symbol), `types.ts missing MOBA contract: ${symbol}`);
  }

  // Verify faction API, 3v3 MOBA mode guard, 8 towers, 6 ambush bushes, turret aggro & Arena visual sync
  for (const snippet of [
    'public setMatchFaction(faction: BattleFactionId): void',
    'public getMatchFaction(): BattleFactionId',
    'private isMoba3v3Mode(',
    't1_outer_top',
    't1_outer_bot',
    't1_inner_mid',
    't1_nexus',
    't2_outer_top',
    't2_outer_bot',
    't2_inner_mid',
    't2_nexus',
    'bush_top_w',
    'bush_top_e',
    'bush_mid_n',
    'bush_mid_s',
    'bush_bot_w',
    'bush_bot_e',
    '+25% PHỤC KÍCH BỤI CỎ!',
    '🏆 PHÁ SẬP TRỤ CHÍNH ĐỊCH! CHIẾN THẮNG TUYỆT ĐỐI!',
    'syncMobaBattlefield',
  ]) {
    assert.ok(engineSrc.includes(snippet), `GameEngine.ts missing MOBA 3v3 wiring: ${snippet}`);
  }
});

test('Unlimited match time (ascending clock, no timeout KO), Nexus-only MOBA win, hero respawn timers, and K/D/A scoreboard wiring', () => {
  const typesSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/types.ts'),
    'utf8'
  );
  const engineSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/GameEngine.ts'),
    'utf8'
  );
  const roomsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/server/rooms.ts'),
    'utf8'
  );

  // 1. types.ts contracts: unlimitedTime + MobaScoreboardStats + respawn timers
  for (const symbol of [
    'unlimitedTime?: boolean;',
    'export interface MobaScoreboardStats',
    'p1Kills: number;',
    'p1Deaths: number;',
    'p1Assists: number;',
    'p2Kills: number;',
    'p2Deaths: number;',
    'p2Assists: number;',
    'p1Streak: number;',
    'p1TowersDestroyed: number;',
    'p2TowersDestroyed: number;',
    'mobaStats?: MobaScoreboardStats;',
    'p1RespawnSec?: number;',
    'p2RespawnSec?: number;',
  ]) {
    assert.ok(typesSrc.includes(symbol), `types.ts missing contract: ${symbol}`);
  }

  // 2. GameEngine.ts: ascending clock, unlimitedTime, NO timeout match-end, NO score auto-victory
  for (const snippet of [
    'this.roundTimer += simDt;',
    'this.roundTimer = 0;',
    'unlimitedTime: true,',
    'private updateMobaRespawns(dt: number): void',
    'benchRespawnTimers',
    'p1RespawnTimer',
    'p2RespawnTimer',
    'p1RespawnSec:',
    'p2RespawnSec:',
    'mobaStats: { ...this.mobaStats }',
    'FIRST BLOOD! (+300G)',
    'DOUBLE KILL! (+300G)',
    'TRIPLE KILL! (+300G)',
    'UNSTOPPABLE! (+300G)',
    'GODLIKE! (+300G)',
    '⚡ ĐÃ HỒI SINH TẠI NHÀ CHÍNH!',
    '⏳ BỊ HẠ GỤC · HỒI SINH TẠI NHÀ CHÍNH SAU',
    '💥 ĐỊCH ĐANG HỒI SINH',
    'this.mobaStats.p1Kills * 16',
    'this.mobaStats.p1Assists * 10',
    'this.mobaStats.p1TowersDestroyed += 1;',
    'this.mobaStats.p2TowersDestroyed += 1;',
  ]) {
    assert.ok(engineSrc.includes(snippet), `GameEngine.ts missing unlimited-time/MOBA wiring: ${snippet}`);
  }

  // Ensure timeout and score auto-victory match endings are completely removed
  assert.equal(
    engineSrc.includes('if (this.roundTimer <= 0)'),
    false,
    'GameEngine.ts must NOT end matches when roundTimer <= 0'
  );
  assert.equal(
    engineSrc.includes('pkt.treasureRush.timeRemainingSec <= 0'),
    false,
    'GameEngine.ts must NOT end online matches on treasureRush.timeRemainingSec <= 0'
  );
  assert.equal(
    engineSrc.includes('this.triggerTacticalScoreVictory('),
    false,
    'GameEngine.ts must NOT trigger score auto-victory (Nexus-only victory in 2v2/3v3)'
  );

  // 3. rooms.ts: ascending elapsed clock & zero forced timeout match conclusions
  assert.ok(
    roomsSrc.includes('tr.timeRemainingSec += dt;'),
    'rooms.ts must count Treasure Rush elapsed seconds ascending'
  );
  assert.equal(
    roomsSrc.includes('if (tr.timeRemainingSec <= 0)'),
    false,
    'rooms.ts must NOT conclude matches when tr.timeRemainingSec <= 0'
  );
  assert.equal(
    roomsSrc.includes('nowMs - room.startedAtMs >= modeDurationSec * 1000'),
    false,
    'rooms.ts must NOT force timeout match conclusions for Ranked 1v1 / 3v3'
  );
});

test('3vs3 Arena of Valor / Liên Quân upgrade: 14 towers (7/side), Canon One Piece bosses (Oars 15m & Hải Vương Tập 1), and 3D Mini-Map camera peek', () => {
  const typesSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/types.ts'),
    'utf8'
  );
  const cameraSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/CameraRig.ts'),
    'utf8'
  );
  const engineSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/GameEngine.ts'),
    'utf8'
  );
  const hudSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CombatHUD.tsx'),
    'utf8'
  );
  const rankedSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/RankedArenaScreen.tsx'),
    'utf8'
  );
  const arenaSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/Arena.ts'),
    'utf8'
  );

  // 1. types.ts: expanded MobaTowerTier + Jungle/Hero/Relic/Buff HUD contracts
  for (const symbol of [
    "'outer_top'",
    "'inner_top'",
    "'outer_mid'",
    "'inner_mid'",
    "'outer_bot'",
    "'inner_bot'",
    "'nexus'",
    'export type MobaJungleMonsterKind',
    'export interface MobaJungleMonsterHud',
    'export interface MobaHeroActorHud',
    'export interface MobaHealthRelicHud',
    'export interface MobaActiveBuffHud',
    'mobaMonsters?: MobaJungleMonsterHud[];',
    'mobaHeroActors?: MobaHeroActorHud[];',
    'mobaHealthRelics?: MobaHealthRelicHud[];',
    'p1ActiveBuffs?: MobaActiveBuffHud[];',
    'kingKongEvolved15Min?: boolean;',
    'cameraPeekActive?: boolean;',
    'cameraPeekTarget?: { x: number; z: number } | null;',
  ]) {
    assert.ok(typesSrc.includes(symbol), `types.ts missing AoV MOBA contract: ${symbol}`);
  }

  // 2. CameraRig.ts: interactive 3D Mini-Map peek camera support
  for (const snippet of [
    'private tacticalPeekTarget: { x: number; z: number } | null = null;',
    'public setTacticalPeekTarget(target: { x: number; z: number } | null): void',
    'else if (this.tacticalPeekTarget)',
  ]) {
    assert.ok(cameraSrc.includes(snippet), `CameraRig.ts missing peek camera wiring: ${snippet}`);
  }

  // 3. GameEngine.ts: 14 towers (7 per side), 6 jungle camps, 15-min King Kong evolution, 6 relics, 3v3 live squad AI, and setMobaCameraPeek
  for (const towerId of [
    't1_outer_top',
    't1_inner_top',
    't1_outer_mid',
    't1_inner_mid',
    't1_outer_bot',
    't1_inner_bot',
    't1_nexus',
    't2_outer_top',
    't2_inner_top',
    't2_outer_mid',
    't2_inner_mid',
    't2_outer_bot',
    't2_inner_bot',
    't2_nexus',
  ]) {
    assert.ok(engineSrc.includes(`'${towerId}'`), `GameEngine.ts missing AoV tower: ${towerId}`);
  }

  for (const snippet of [
    'public setMobaCameraPeek(target: { x: number; z: number } | null): void',
    "makeMonster('king_kong', 'king_kong', 'Ma Nhân Oars (Thriller Bark)'",
    "makeMonster('sea_dragon', 'sea_dragon', 'Hải Vương Tập 1 (Chúa Tể Cận Bờ)'",
    "makeMonster('red_buff_1', 'red_buff'",
    "makeMonster('red_buff_2', 'red_buff'",
    "makeMonster('blue_buff_1', 'blue_buff'",
    "makeMonster('blue_buff_2', 'blue_buff'",
    'this.roundTimer >= 900',
    'Bạo Chúa Oars Bóng Đêm (15p)',
    '👹⚠️ PHÚT 15: BẠO CHÚA OARS BÓNG ĐÊM THỨC TỈNH!',
    '👹 ĐÃ HẠ MA NHÂN OARS! (+350G)',
    '👑 ĐÃ HẠ BẠO CHÚA OARS 15P! (+650G)',
    '🐍 ĐÃ HẠ HẢI VƯƠNG TẬP 1! (+250G)',
    '👹 Ma Lực Oars +25% DAM',
    '👑 Bạo Chúa Oars +45% DAM',
    '🐍 Hải Vương Tập 1 +18% ST',
    "id: 'king_kong_15m'",
    'damageMult *= 1.45;',
    'spawnKingKongVanguard(',
    'relic_t1_top',
    'relic_t2_bot',
    'updateMobaSquadLaneAi(',
    'mobaMonsters,',
    'mobaHeroActors,',
    'mobaHealthRelics,',
    'p1ActiveBuffs,',
    'kingKongEvolved15Min:',
    'cameraPeekActive:',
    'cameraPeekTarget:',
    'vanguardBeasts:',
  ]) {
    assert.ok(engineSrc.includes(snippet), `GameEngine.ts missing AoV 3vs3 wiring: ${snippet}`);
  }

  // 4. CombatHUD.tsx & RankedArenaScreen.tsx: Canon One Piece boss HUD badges, minimap titles, and 3vs3 mode pills
  for (const hudSnippet of [
    'Ma Nhân Oars (Thriller Bark)',
    'Bạo Chúa Oars 15p (+45% DAM)',
    'Hải Vương Tập 1 (Chúa Tể Cận Bờ)',
    '👹 Oars',
    '👑 Oars 15p!',
    '🐍 Hải Vương',
  ]) {
    assert.ok(hudSrc.includes(hudSnippet), `CombatHUD.tsx missing canon boss UI: ${hudSnippet}`);
  }

  for (const rankedSnippet of [
    '🏰 20 Trụ · 🌫️ Sương Mù Chiến Tranh',
    '🗺️ 3 Đường Grand Line Rift',
  ]) {
    assert.ok(
      rankedSrc.includes(rankedSnippet),
      `RankedArenaScreen.tsx missing Grand Line Rift 3v3 pill: ${rankedSnippet}`
    );
  }

  // 5. Arena.ts: Canon One Piece 3D Boss GLB model paths (Oars Thriller Bark + Episode 1 Lord of the Coast)
  for (const glbPath of [
    '/models/bosses/oars_thriller_bark.glb',
    '/models/bosses/lord_of_the_coast.glb',
  ]) {
    assert.ok(
      arenaSrc.includes(glbPath),
      `Arena.ts missing canon boss GLB path: ${glbPath}`
    );
  }
});

test('31. Centralized FormSyncProfiles, Snakeman [R] model swap, Gear 5 cataclysm/toon bursts, and full 43-fighter form sync', () => {
  const data = getCharactersData();
  assert.equal(data.characters.length, 43);

  const lucci = getCharacterSpec('lucci_cp0');
  assert.equal(lucci.forms.length, 3);
  assert.equal(lucci.forms[0].id, 'lucci_base');
  assert.equal(lucci.forms[1].id, 'lucci_hybrid');
  assert.equal(lucci.forms[2].id, 'lucci_awakened');
  assert.equal(lucci.devilFruitWeakness, true);
  assert.equal(ALL_SYNCED_CHARACTER_IDS.length, 43);

  // 1. All 6 Luffy forms have distinct, non-overlapping modes & themes (zero Gear 2 bleed)
  const luffyBase = getFormSyncProfile('luffy_post_ts', 0, 'luffy_post_ts_base', 'boundman');
  const luffyGear2 = getFormSyncProfile('luffy_post_ts', 1, 'luffy_gear2', 'boundman');
  const luffyGear3 = getFormSyncProfile('luffy_post_ts', 2, 'luffy_gear3', 'boundman');
  const luffyBoundman = getFormSyncProfile('luffy_post_ts', 3, 'luffy_gear4', 'boundman');
  const luffySnakeman = getFormSyncProfile('luffy_post_ts', 3, 'luffy_gear4', 'snakeman');
  const luffyGear5 = getFormSyncProfile('luffy_post_ts', 4, 'luffy_gear5', 'boundman');

  const luffyModes = [
    luffyBase.luffyFormMode,
    luffyGear2.luffyFormMode,
    luffyGear3.luffyFormMode,
    luffyBoundman.luffyFormMode,
    luffySnakeman.luffyFormMode,
    luffyGear5.luffyFormMode,
  ];
  assert.deepEqual(luffyModes, ['base', 'gear2', 'gear3', 'boundman', 'snakeman', 'gear5']);
  assert.equal(new Set(luffyModes).size, 6);
  const luffyThemes = [
    luffyBase.vfxTheme,
    luffyGear2.vfxTheme,
    luffyGear3.vfxTheme,
    luffyBoundman.vfxTheme,
    luffySnakeman.vfxTheme,
    luffyGear5.vfxTheme,
  ];
  assert.deepEqual(luffyThemes, [
    'wind_rubber',
    'gear2_jet_steam',
    'gear3_bone_haki',
    'boundman_spring_haki',
    'snakeman_python_haki',
    'gear5_nika_toon_haki',
  ]);
  assert.equal(luffyBase.conquerorLightning, false);
  assert.equal(luffyGear2.conquerorLightning, false);
  assert.equal(luffyGear5.conquerorLightning, true);
  assert.equal(luffyGear5.conquerorGlowHex, 0xff002b);
  assert.equal(luffyGear5.transformCataclysm, true);

  // Zero-allocation reference stability check
  assert.strictEqual(
    getFormSyncProfile('luffy_post_ts', 3, 'luffy_gear4', 'snakeman'),
    luffySnakeman
  );

  // 2. Zoro (3 forms), Sanji (3 forms), Kaido (4 forms)
  const zoroBase = getFormSyncProfile('zoro', 0, 'zoro_base');
  const zoroAsura = getFormSyncProfile('zoro', 1, 'zoro_asura');
  const zoroKoh = getFormSyncProfile('zoro', 2, 'zoro_koh');
  assert.deepEqual(
    [zoroBase.vfxTheme, zoroAsura.vfxTheme, zoroKoh.vfxTheme],
    ['zoro_steel', 'zoro_asura_nine', 'zoro_koh_hellfire_haki']
  );
  assert.equal(zoroAsura.trailPrimaryHex, 0x9333ea);
  assert.equal(zoroKoh.trailPrimaryHex, 0x00ff88);
  assert.equal(zoroKoh.conquerorLightning, true);
  assert.equal(zoroKoh.conquerorGlowHex, 0xff002b);
  assert.equal(zoroKoh.transformCataclysm, true);

  const sanjiBase = getFormSyncProfile('sanji', 0, 'sanji_base');
  const sanjiDiable = getFormSyncProfile('sanji', 1, 'sanji_diable');
  const sanjiIfrit = getFormSyncProfile('sanji', 2, 'sanji_ifrit');
  assert.deepEqual(
    [sanjiBase.vfxTheme, sanjiDiable.vfxTheme, sanjiIfrit.vfxTheme],
    ['sanji_wind', 'sanji_diable_flame', 'sanji_ifrit_plasma']
  );
  assert.equal(sanjiDiable.trailPrimaryHex, 0xf97316);
  assert.equal(sanjiIfrit.trailPrimaryHex, 0x00e5ff);
  assert.equal(sanjiIfrit.transformCataclysm, true);

  const kaidoBase = getFormSyncProfile('kaido', 0, 'kaido_base');
  const kaidoDragon = getFormSyncProfile('kaido', 1, 'kaido_dragon');
  const kaidoHybrid = getFormSyncProfile('kaido', 2, 'kaido_hybrid');
  const kaidoFlame = getFormSyncProfile('kaido', 3, 'kaido_flamedragon');
  assert.deepEqual(
    [kaidoBase.vfxTheme, kaidoDragon.vfxTheme, kaidoHybrid.vfxTheme, kaidoFlame.vfxTheme],
    ['kaido_kanabo', 'kaido_dragon_flame', 'kaido_hybrid_haki', 'kaido_dragon_flame']
  );
  assert.equal(kaidoHybrid.conquerorLightning, true);
  assert.equal(kaidoHybrid.transformCataclysm, true);
  assert.equal(kaidoFlame.conquerorLightning, true);
  assert.equal(kaidoFlame.transformCataclysm, true);

  // 3. Every one of the 42 fighters & every form tier resolves cleanly with non-decreasing hitstop bonus
  for (const ch of data.characters) {
    assert.ok(
      ALL_SYNCED_CHARACTER_IDS.includes(ch.id),
      `Missing FormSyncProfile coverage for fighter: ${ch.id}`
    );
    let prevBonus = -1;
    for (let i = 0; i < ch.forms.length; i++) {
      const form = ch.forms[i];
      const p = getFormSyncProfile(ch.id, i, form.id, 'boundman');
      assert.ok(p.formKey.length > 0, `Empty formKey for ${ch.id}[${i}]`);
      assert.ok(p.hitstopBonusMs >= prevBonus, `Hitstop regressed on ${ch.id}[${i}]`);
      prevBonus = p.hitstopBonusMs;
    }
  }

  // 4. Verify Snakeman is registered in GIANT_AWAKENING_FORM_KEYS so skins never override Snakeman
  const loaderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/UniversalAnimeModelLoader.ts'),
    'utf8'
  );
  const giantSetMatch = loaderSrc.match(
    /const GIANT_AWAKENING_FORM_KEYS\s*=\s*new Set<string>\(\[([\s\S]*?)\]\);/
  );
  assert.ok(giantSetMatch, 'UniversalAnimeModelLoader.ts missing GIANT_AWAKENING_FORM_KEYS');
  assert.ok(
    giantSetMatch[1].includes("'luffy_gear4_snakeman'"),
    "GIANT_AWAKENING_FORM_KEYS must include 'luffy_gear4_snakeman'"
  );

  // 5. Verify Conqueror cataclysm, Air Pop ring, Gear 5 toon star burst, and Snakeman bends wiring
  const fighterSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/Fighter.ts'), 'utf8');
  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/GameEngine.ts'), 'utf8');
  const vfxSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/VFXManager.ts'), 'utf8');
  const elasticSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/ElasticLimbRenderer.ts'),
    'utf8'
  );

  for (const snippet of [
    'public getFormSyncProfile(): FormSyncProfile',
    'spawnConquerorTransformCataclysm(',
    'spawnAirPopRing(',
    'spawnGear5ToonStarBurst(',
    'snakemanBends',
    'kingCobraCoil',
    'boundmanCompress',
    'conquerorLightning',
  ]) {
    assert.ok(fighterSrc.includes(snippet), `Fighter.ts missing FormSync wiring: ${snippet}`);
  }

  for (const snippet of [
    'toggleGear4SubModeForSlot(',
    'refreshStudioModelOverrides(slot)',
    'spawnConquerorTransformCataclysm(',
    // Every blow, Gear 5's star of the sun among them, is drawn by the hero's own brush.
    'drawBlow(',
    '🐍 GEAR 4: SNAKEMAN!',
    '🦍 GEAR 4: BOUNDMAN!',
  ]) {
    assert.ok(engineSrc.includes(snippet), `GameEngine.ts missing Snakeman/FormSync wiring: ${snippet}`);
  }

  for (const snippet of [
    'spawnConquerorTransformCataclysm(',
    'spawnAirPopRing(',
    'spawnGear5ToonStarBurst(',
  ]) {
    assert.ok(vfxSrc.includes(snippet), `VFXManager.ts missing VFX method: ${snippet}`);
  }

  for (const snippet of ['snakemanBends', 'boundmanCompress', 'kingCobraCoil', 'onAirPopBend']) {
    assert.ok(
      elasticSrc.includes(snippet),
      `ElasticLimbRenderer.ts missing elastic option: ${snippet}`
    );
  }
});

test('32. Strict 10-human RANKED_3V3 matchmaking, party preservation & ELO tolerance widening', () => {
  const now = 1_000_000;
  // Solo or <10 humans never form a match (no bot backfill)
  assert.equal(
    findBalanced10PlayerMatch(
      [{ partyId: 'p1', queuedAtMs: now - 60_000, members: [{ uid: 'u1', bountyElo: 1_000 }] }],
      now
    ),
    null
  );

  // 3-stack + (2-stack + 1 solo) across teams within ±150 ELO
  const matched = findBalanced10PlayerMatch(
    [
      {
        partyId: 'squad3',
        queuedAtMs: now,
        members: [
          { uid: 'a1', bountyElo: 1_200 },
          { uid: 'a4', bountyElo: 1_200 },
          { uid: 'a5', bountyElo: 1_200 },
          { uid: 'a2', bountyElo: 1_250 },
          { uid: 'a3', bountyElo: 1_150 },
        ],
      },
      {
        partyId: 'duo2',
        queuedAtMs: now,
        members: [
          { uid: 'b1', bountyElo: 1_220 },
          { uid: 'b4', bountyElo: 1_200 },
          { uid: 'b5', bountyElo: 1_200 },
          { uid: 'b2', bountyElo: 1_180 },
        ],
      },
      {
        partyId: 'solo1',
        queuedAtMs: now,
        members: [{ uid: 'b3', bountyElo: 1_200 }],
      },
    ],
    now
  );
  assert.ok(matched, 'Expected valid 10-player match for 5 vs 4+1');
  assert.equal(matched.team1Parties.reduce((s, p) => s + p.members.length, 0), 5);
  assert.equal(matched.team2Parties.reduce((s, p) => s + p.members.length, 0), 5);
  assert.ok(matched.eloDiff <= 150);

  // Wide ELO diff (350) rejected at t=0, accepted after 80s wait (+50/20s -> tolerance 350 <= 400 cap)
  const wideEntries = [
    {
      partyId: 't1',
      queuedAtMs: now,
      members: [
        { uid: 'h1', bountyElo: 1_550 },
        { uid: 'h4', bountyElo: 1_550 },
        { uid: 'h5', bountyElo: 1_550 },
        { uid: 'h2', bountyElo: 1_550 },
        { uid: 'h3', bountyElo: 1_550 },
      ],
    },
    {
      partyId: 't2',
      queuedAtMs: now,
      members: [
        { uid: 'l1', bountyElo: 1_200 },
        { uid: 'l4', bountyElo: 1_200 },
        { uid: 'l5', bountyElo: 1_200 },
        { uid: 'l2', bountyElo: 1_200 },
        { uid: 'l3', bountyElo: 1_200 },
      ],
    },
  ];
  assert.equal(findBalanced10PlayerMatch(wideEntries, now), null);
  const widened = findBalanced10PlayerMatch(wideEntries, now + 80_000);
  assert.ok(widened, 'Expected tolerance widening after 80s wait to allow 350 ELO diff');
});

test('33. Grand Line Rift MOBA progression: 20-tower unlock, early armor, stacking turret hits, K/D/A & respawn retention, Fog & loss mitigation', () => {
  const towers = [
    { team: 2 as const, tier: 'outer_top' as const, alive: true },
    { team: 2 as const, tier: 'inner_top' as const, alive: true },
    { team: 2 as const, tier: 'base_top' as const, alive: true },
    { team: 2 as const, tier: 'outer_mid' as const, alive: true },
    { team: 2 as const, tier: 'inner_mid' as const, alive: true },
    { team: 2 as const, tier: 'base_mid' as const, alive: true },
    { team: 2 as const, tier: 'outer_bot' as const, alive: true },
    { team: 2 as const, tier: 'inner_bot' as const, alive: true },
    { team: 2 as const, tier: 'base_bot' as const, alive: true },
    { team: 2 as const, tier: 'nexus' as const, alive: true },
  ];
  const open = () => towers.filter((t) => isTowerVulnerable(t, towers)).map((t) => t.tier);
  assert.deepEqual(open(), ['outer_top', 'outer_mid', 'outer_bot']);
  towers[0].alive = false; // outer_top falls -> inner_top opens, nothing else
  assert.deepEqual(open(), ['inner_top', 'outer_mid', 'outer_bot']);
  towers[1].alive = false; // inner_top falls -> base_top opens, the main building stays closed
  assert.deepEqual(open(), ['base_top', 'outer_mid', 'outer_bot']);
  towers[2].alive = false; // base_top falls -> the way to the main building is open
  assert.deepEqual(open(), ['outer_mid', 'outer_bot', 'nexus']);
  // the small offline field has two towers per lane: there an inner one opens the main building
  const small = towers.filter((t) => !t.tier.startsWith('base_'));
  assert.equal(isTowerVulnerable(small[small.length - 1], small), true);
  small[1].alive = true;
  assert.equal(isTowerVulnerable(small[small.length - 1], small), false);

  // Three towers in every lane and one main building: ten per team, twenty on the map, mirrored through the middle
  assert.equal(MOBA_TOWER_SPECS.length, 20);
  for (const team of [1, 2]) {
    const own = MOBA_TOWER_SPECS.filter((t) => t.team === team);
    assert.equal(own.length, 10);
    for (const lane of ['top', 'mid', 'bot']) assert.equal(own.filter((t) => t.lane === lane).length, 3);
  }
  for (const t of MOBA_TOWER_SPECS.filter((q) => q.team === 1)) {
    const twin = MOBA_TOWER_SPECS.find((q) => q.id === t.id.replace('t1_', 't2_'))!;
    assert.deepEqual([twin.x, twin.z, twin.maxHp], [-t.x, -t.z, t.maxHp]);
  }

  // The closer to home, the harder: outer < inner < base < main building; 5 minutes of early fortification (<300s)
  const toughness = (tier: string) => MOBA_TOWER_SPECS.find((t) => t.tier === tier)!;
  for (const key of ['maxHp', 'armorPct', 'range', 'baseDamage'] as const) {
    const row = ['outer_mid', 'inner_mid', 'base_mid', 'nexus'].map((tier) => toughness(tier)[key]);
    assert.deepEqual([...row].sort((a, b) => a - b), row, key);
    assert.equal(new Set(row).size, 4, key);
  }
  assert.equal(toughness('outer_mid').maxHp, 5200);
  assert.equal(toughness('nexus').maxHp, 16000);
  // from the tenth minute on every blow bites a little deeper, and a match that goes on past 18:00 ends its walls
  const wearAt = (sec: number) => computeTowerEffectiveDamage(1000, { tier: 'base_mid', armorPct: 0 }, sec);
  assert.equal(wearAt(600), 1000);
  assert.equal(wearAt(900), 1350);
  assert.equal(wearAt(1080), 1560);
  assert.ok(wearAt(1500) > 3500);
  assert.equal(wearAt(3600), 8000);
  const earlyOuterDmg = computeTowerEffectiveDamage(1000, { tier: 'outer_mid', armorPct: 0 }, 120);
  const earlyInnerDmg = computeTowerEffectiveDamage(1000, { tier: 'inner_mid', armorPct: 0 }, 120);
  const earlyNexusDmg = computeTowerEffectiveDamage(1000, { tier: 'nexus', armorPct: 0 }, 120);
  const lateOuterDmg = computeTowerEffectiveDamage(1000, { tier: 'outer_mid', armorPct: 0 }, 310);
  assert.equal(earlyOuterDmg, 380);
  assert.equal(earlyInnerDmg, 320);
  assert.equal(computeTowerEffectiveDamage(1000, { tier: 'base_mid', armorPct: 0 }, 120), 280);
  assert.equal(earlyNexusDmg, 200);
  assert.equal(lateOuterDmg, 1000);

  // Consecutive tower shots scale +25% up to 4 stacks by default, and steeper for inner/nexus tiers
  assert.equal(computeTowerShotDamage(200, 1), 200);
  assert.equal(computeTowerShotDamage(200, 2), 250);
  assert.equal(computeTowerShotDamage(200, 5), 400);
  assert.equal(computeTowerShotDamage(200, 8), 400);
  assert.ok(computeTowerShotDamage(500, 4, 'inner_mid') > computeTowerShotDamage(500, 4, 'outer_mid'));
  assert.ok(computeTowerShotDamage(500, 4, 'base_mid') > computeTowerShotDamage(500, 4, 'inner_mid'));
  assert.ok(computeTowerShotDamage(780, 6, 'nexus') > computeTowerShotDamage(780, 6, 'base_mid'));

  // Respawn timer: 6 + 2*level (clamped at MOBA maxLevel 16 -> 38s <= 48s cap)
  assert.equal(computeMobaRespawnSeconds(1), 8);
  assert.equal(computeMobaRespawnSeconds(10), 26);
  assert.equal(computeMobaRespawnSeconds(16), 38);
  assert.equal(computeMobaRespawnSeconds(20), 38);
  // ... and longer only when the match is late, never more than twice as long
  assert.equal(computeMobaRespawnSeconds(16, 1080), 38);
  assert.equal(computeMobaRespawnSeconds(16, 1380), 57);
  assert.equal(computeMobaRespawnSeconds(16, 3600), 76);

  // Minion share: killer gets full gold, nearby ally gets 30% + shared XP
  const dist = computeMinionKillDistribution('cannon', 'h1', ['h2']);
  assert.ok(dist.goldByUid.h1 > dist.goldByUid.h2);
  assert.ok(dist.xpByUid.h1 > 0 && dist.xpByUid.h2 > 0);

  // Cumulative K/D/A: 0/0/0 -> assist -> kill = 1/0/1 retained across respawn
  const heroes: MobaKdaHeroRecord[] = [
    {
      uid: 'u1',
      team: 1 as const,
      level: 5,
      gold: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      alive: true,
      respawnSec: 0,
      recentDamagersToMe: {} as Record<string, number>,
    },
    {
      uid: 'u2',
      team: 1 as const,
      level: 5,
      gold: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      alive: true,
      respawnSec: 0,
      recentDamagersToMe: {} as Record<string, number>,
    },
    {
      uid: 'e1',
      team: 2 as const,
      level: 5,
      gold: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      alive: true,
      respawnSec: 0,
      recentDamagersToMe: { u1: 10_000 },
    },
    {
      uid: 'e2',
      team: 2 as const,
      level: 5,
      gold: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      alive: true,
      respawnSec: 0,
      recentDamagersToMe: {},
    },
  ];
  applyHeroKillKdaAndRewards(heroes, 'u2', 'e1', 12_000);
  assert.equal(heroes[0].assists, 1);
  applyHeroKillKdaAndRewards(heroes, 'u1', 'e2', 13_000);
  assert.equal(`${heroes[0].kills}/${heroes[0].deaths}/${heroes[0].assists}`, '1/0/1');
  assert.equal(
    selectMatchMvpUid(
      [
        { uid: 'u1', team: 1, kills: 1, deaths: 0, assists: 1, towerDamage: 3000, gold: 4500 },
        { uid: 'u2', team: 1, kills: 1, deaths: 4, assists: 0, towerDamage: 500, gold: 2000 },
      ],
      1
    ),
    'u1'
  );

  // AFK 50% loss mitigation on defeat
  const fullLoss = applyRankedMatchOutcome(1000, { didWin: false, winStreak: 0, mode: 'RANKED_3V3' });
  const mitigatedLoss = applyRankedMatchOutcome(1000, {
    didWin: false,
    winStreak: 0,
    mode: 'RANKED_3V3',
    lossMitigationFactor: 0.5,
  });
  assert.ok(mitigatedLoss.delta > fullLoss.delta, 'Expected 50% loss mitigation to halve RP loss');

  // Fog of War & bush stealth
  const sources = [{ team: 1 as const, x: 0, z: 0, radius: 18, bushId: null }];
  assert.equal(isPointVisibleToTeam(2, 10, 0, 'bush_mid_n', 0, 1, sources, 5000), false);
  assert.equal(isPointVisibleToTeam(2, 10, 0, 'bush_mid_n', 4500, 1, sources, 5000), true);
  assert.equal(isPointVisibleToTeam(2, 10, 0, null, 0, 1, sources, 5000), true);
});

test('34. Full EN localization purity: zero Vietnamese diacritics in TRANSLATIONS.en or 42-fighter EN catalogs', () => {
  const vnDiacriticRegex =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

  for (const [key, value] of Object.entries(TRANSLATIONS.en)) {
    assert.equal(
      vnDiacriticRegex.test(value),
      false,
      `TRANSLATIONS.en.${key} contains Vietnamese diacritics: ${value}`
    );
  }

  const data = getCharactersData();
  for (const ch of data.characters) {
    const enName = getLocalizedFighterName(ch.id, 'en');
    const enEpithet = getLocalizedFighterEpithet(ch.id, 'en');
    const enArch = getLocalizedFighterArchetype(ch.id, 'en');
    const enPassive = getLocalizedCritPassive(ch.id, 'en');
    for (const [label, str] of [
      ['name', enName],
      ['epithet', enEpithet],
      ['archetype', enArch],
      ['critName', enPassive.name],
      ['critDesc', enPassive.description],
    ] as const) {
      assert.equal(vnDiacriticRegex.test(str), false, `${ch.id}.${label} EN leaked VN: ${str}`);
    }
    for (const form of ch.forms) {
      const enForm = getLocalizedFormName(form.id, form.name, 'en');
      assert.equal(
        vnDiacriticRegex.test(enForm),
        false,
        `${ch.id} form ${form.id} EN leaked VN: ${enForm}`
      );
    }
  }

  for (const mode of ['RANKED_1V1', 'TREASURE_RUSH_2V2', 'RANKED_3V3', 'COOP_BOSS_RAID']) {
    assert.equal(vnDiacriticRegex.test(getLocalizedModeLabel(mode, 'en')), false);
  }
  assert.equal(vnDiacriticRegex.test(getLocalizedShipName('thousand_sunny', 'Thousand Sunny', 'en')), false);
  assert.equal(vnDiacriticRegex.test(getLocalizedPetName('chou_chou', 'Chouchou', 'en')), false);
});

test('35. MOBA Wave A: Lv.16, 44 items & passives, 6 summoner spells, 10-min boss evolution, rage & epic-only monster_slain events', () => {
  assert.equal(MOBA_MAP_CONFIG.economy.maxLevel, 16);
  assert.equal(MOBA_MAP_CONFIG.jungle.bossEvolutionSec, 600);
  assert.equal(MOBA_ITEMS_CATALOG.length, 44);
  assert.equal(new Set(MOBA_ITEMS_CATALOG.map(item=>item.id)).size,44);
  for(const item of MOBA_ITEMS_CATALOG){
    for(const en of [false,true]){
      const effects=itemEffects(item,en);
      assert.ok(effects.length>0,item.id);
      assert.doesNotMatch(effects.join(' '),/undefined|NaN/,item.id);
    }
  }
  assert.equal(MOBA_SUMMONER_SPELLS.length, 6);

  const sim = new MobaMatchSimulation(
    'TEST35',
    [
      { uid: 'b1', slot: 1, team: 1, username: 'Luffy', fighterId: 'luffy_post_ts', skinId: 'default', maxHp: 3200 },
      { uid: 'r1', slot: 4, team: 2, username: 'Kaido', fighterId: 'kaido', skinId: 'default', maxHp: 3200 },
    ],
    10_000,
    { allowRemoteShop: true, fastJungleSpawn: true }
  );

  // Summoner spell select & cast (barrier + flash + smite)
  assert.equal(sim.selectSummonerSpell('b1', 'barrier').ok, true);
  assert.equal(sim.castSummonerSpell('b1', undefined, undefined, 10_000).ok, true);
  const b1 = sim.getHero('b1')!;
  assert.ok(b1.shieldHp > 0);
  assert.equal(sim.selectSummonerSpell('b1', 'flash').ok, false); // on cooldown

  // Position heroes in combat range and test rage + Yomi-Yomi revive + rich kill events
  b1.gold = 20_000;
  const r1 = sim.getHero('r1')!;
  r1.gold = 20_000;
  for (const part of recipe('moba_yomi_revive')) assert.ok(sim.handleShopBuy('r1', part).ok);
  for (const part of recipe('moba_magellan_fang')) assert.ok(sim.handleShopBuy('b1', part).ok);
  assert.equal(sim.handleShopBuy('r1', 'moba_yomi_revive').ok, true);
  assert.equal(sim.handleShopBuy('b1', 'moba_magellan_fang').ok, true);
  b1.x = 0;
  b1.z = 0;
  r1.x = 2;
  r1.z = 0;
  sim.handleAttackEntity('b1', 'hero', 'r1', 300, 'attack', 11_000);
  assert.ok(b1.rage >= 12);
  assert.ok(r1.rage >= 10);

  // Deplete r1 HP -> Yomi-Yomi triggers revive_triggered instead of hero_kill
  r1.hp = 50;
  sim.drainEvents();
  sim.handleAttackEntity('b1', 'hero', 'r1', 500, 'attack', 12_000);
  const reviveEvs = sim.drainEvents();
  assert.equal(r1.alive, true);
  assert.ok(reviveEvs.some((e) => e.kind === 'revive_triggered' && e.actorUid === 'r1'));

  // Kill r1 while revive is on 150s CD -> First Blood hero_kill event
  r1.shieldHp = 0;
  r1.shieldRemainingSec = 0;
  r1.hp = 10;
  sim.handleAttackEntity('b1', 'hero', 'r1', 500, 'attack', 13_000);
  const killEvs = sim.drainEvents();
  const fb = killEvs.find((e) => e.kind === 'hero_kill');
  assert.ok(fb);
  assert.equal(fb.isFirstBlood, true);
  assert.equal(fb.actorFighterId, 'luffy_post_ts');
  assert.equal(fb.targetFighterId, 'kaido');

  // Red buff slain does NOT emit monster_slain
  const redBuff = sim.monsters.find((m) => m.kind === 'red_buff')!;
  redBuff.alive = true;
  redBuff.hp = 50;
  b1.x = redBuff.homeX;
  b1.z = redBuff.homeZ;
  sim.handleAttackEntity('b1', 'monster', redBuff.id, 400, 'attack', 14_000);
  const redEvs = sim.drainEvents();
  assert.equal(redEvs.some((e) => e.kind === 'monster_slain'), false);

  // Advance elapsedSec past 600s (10m) -> boss_evolved event & evolved sea_king spawns 3 mini_krakens
  sim.elapsedSec = 599.5;
  sim.tick(1.0, 20_000);
  const evoEvs = sim.drainEvents();
  assert.ok(evoEvs.some((e) => e.kind === 'boss_evolved' && e.monsterEvolved === true));
  const seaKing = sim.monsters.find((m) => m.kind === 'sea_king')!;
  assert.equal(seaKing.evolved10Min, true);
  assert.equal(seaKing.maxHp, 6400);
  seaKing.alive = true;
  seaKing.hp = 50;
  b1.x = seaKing.homeX;
  b1.z = seaKing.homeZ;
  sim.handleAttackEntity('b1', 'monster', seaKing.id, 500, 'attack', 21_000);
  const skEvs = sim.drainEvents();
  assert.ok(skEvs.some((e) => e.kind === 'monster_slain' && e.monsterEvolved === true));
  assert.ok(skEvs.some((e) => e.kind === 'kraken_vanguard_spawn' && e.monsterEvolved === true));
  const miniKrakens = sim.minions.filter((m) => m.kind === 'mini_kraken' && m.team === 1);
  assert.equal(miniKrakens.length, 3);

  // Backdoor protection: hero cannot damage outer tower without allied minion in range
  const redOuterMid = sim.towers.find((t) => t.id === 't2_outer_mid')!;
  const initialTowerHp = redOuterMid.hp;
  b1.x = redOuterMid.x - 4;
  b1.z = redOuterMid.z;
  sim.minions.length = 0; // no minions in tower range
  sim.handleAttackEntity('b1', 'tower', redOuterMid.id, 400, 'attack', 22_000);
  assert.equal(redOuterMid.hp, initialTowerHp);

  // Tower shoots diving hero without minions -> Barrier absorbs first, then subsequent shot reduces HP + applies 35% slow
  const shieldBeforeShot = b1.shieldHp;
  redOuterMid.fireCooldown = 0;
  sim.tick(0.05, 22_050);
  assert.ok(b1.shieldHp < shieldBeforeShot);
  assert.ok(b1.towerSlowUntilMs > 22_050);

  b1.shieldHp = 0;
  b1.shieldRemainingSec = 0;
  const hpBeforeShot = b1.hp;
  redOuterMid.fireCooldown = 0;
  sim.tick(0.05, 22_150);
  assert.ok(b1.hp < hpBeforeShot);

  // Once an allied minion enters range, hero can damage the tower
  sim.minions.push({
    id: 9999,
    team: 1,
    lane: 'mid',
    kind: 'melee',
    x: redOuterMid.x - 2,
    z: redOuterMid.z,
    facingYaw: 0,
    hp: 400,
    maxHp: 400,
    atk: 28,
    speed: 7.4,
    range: 2.6,
    waypointIdx: 1,
    attackCooldown: 1,
    attacking: false,
    lastDamagerUid: null,
    lastDamagedAtMs: 0,
    y: 0,
    ccState: createCrowdControlRuntimeState(),
  });
  sim.handleAttackEntity('b1', 'tower', redOuterMid.id, 400, 'attack', 23_000);
  assert.ok(redOuterMid.hp < initialTowerHp);
});

test('getMobaSkillRageCost reduces non-ultimate skill rage in 3v3 while keeping Ultimates high', () => {
  assert.equal(getMobaSkillRageCost('W_U', 0), 0);
  assert.equal(getMobaSkillRageCost('U_neutral', 100), 40);
  assert.equal(getMobaSkillRageCost('I_neutral', 200), 75);
  assert.equal(getMobaSkillRageCost('O_ult', 300), 300);
});
