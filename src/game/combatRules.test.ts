import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getCharactersData, getCharacterSpec, getCombosData } from './specsLoader';
import { parseFbx6100Animation } from './fbx6100AnimationParser';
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
  RANKED_TIERS,
  applyRankedResult,
  computeRankedRpDelta,
  getRankFromRp,
} from '../../shared/rankedLadder';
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
  computeEquippedRuneTotals,
  FIGHTER_CATALOG,
  getRuneById,
  getRuneLevelMultiplier,
  getRuneUpgradeCost,
  getScrollById,
  getScrollsForFighter,
  normalizeRuneSlots,
  SKILL_SCROLL_CATALOG,
} from '../../shared/economyCatalog';
import {
  COMBO_TECHNIQUE_CATALOG,
  CUSTOM_SKILL_CATALOG,
  suggestFreeKeyCode,
  validateCustomSkillKey,
} from '../../shared/customSkillsCatalog';
import type { SkillSlot } from './types';

test('specs contain all 23 fighters with full 7-slot movesets, Whitebeard/Marco/Doflamingo 3-forms, and diverse ultimates', () => {
  const data = getCharactersData();
  assert.equal(data.characters.length, 23);

  const luffy = getCharacterSpec('luffy');
  const zoro = getCharacterSpec('zoro');
  const sanji = getCharacterSpec('sanji');
  const kaido = getCharacterSpec('kaido');
  const loki = getCharacterSpec('loki_elbaf');
  const whitebeard = getCharacterSpec('whitebeard_quake');
  const marco = getCharacterSpec('marco_phoenix');
  const doflamingo = getCharacterSpec('doflamingo_string');

  assert.equal(luffy.forms.length, 5);
  assert.equal(zoro.forms.length, 3);
  assert.equal(sanji.forms.length, 3);
  assert.equal(kaido.forms.length, 4);
  assert.equal(loki.forms.length, 4);
  assert.equal(whitebeard.forms.length, 3);
  assert.equal(marco.forms.length, 3);
  assert.equal(doflamingo.forms.length, 3);
  assert.equal(whitebeard.devilFruitWeakness, true);
  assert.equal(marco.devilFruitWeakness, true);
  assert.equal(doflamingo.devilFruitWeakness, true);
  assert.ok(luffy.forms[4].skills.I_neutral.name.includes('White Star Gun'));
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
  assert.ok(gear3.W_U.name.includes('Elephant Gun'));
  assert.ok(gear3.S_U.name.includes('Gigant Axe'));
  assert.ok(gear3.S_I?.name.includes('Gigant Rifle'));
  assert.ok(gear3.U_neutral.name.includes('Elephant Gatling'));
  assert.ok(gear3.I_neutral.name.includes('Grizzly Magnum'));
  assert.ok(gear3.W_I.name.includes('Thor Elephant Gun'));
  assert.ok(gear3.O_ult.name.includes('Elephant Roc Gatling'));
  assert.ok((gear3.O_ult.hits ?? 0) >= 20);

  // Every Luffy form (including Boundman vs Snakeman) must have a unique Ultimate name!
  const luffyUlts = [
    luffy.forms[0].skills.O_ult.name,
    luffy.forms[1].skills.O_ult.name,
    luffy.forms[2].skills.O_ult.name,
    getActiveFormSkills(luffy.forms[3], 'boundman').O_ult.name,
    getActiveFormSkills(luffy.forms[3], 'snakeman').O_ult.name,
    luffy.forms[4].skills.O_ult.name,
  ];
  assert.equal(new Set(luffyUlts).size, 6);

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

  assert.equal(canTransformToForm(luffy, 1, 0, 20).allowed, false);
  assert.equal(canTransformToForm(luffy, 1, 0, 25).allowed, true);
  assert.equal(canTransformToForm(luffy, 4, 0, 99).allowed, false);
  assert.equal(canTransformToForm(luffy, 4, 0, 100).allowed, true);
  assert.equal(canTransformToForm(luffy, 4, 0, 0, true).allowed, true);
  assert.equal(canTransformToForm(luffy, 0, 4, 0).allowed, true);

  assert.equal(toggleGear4SubMode('boundman'), 'snakeman');
  assert.equal(toggleGear4SubMode('snakeman'), 'boundman');

  const gear4 = luffy.forms[3];
  const boundSkills = getActiveFormSkills(gear4, 'boundman');
  const snakeSkills = getActiveFormSkills(gear4, 'snakeman');
  assert.notEqual(boundSkills.U_neutral.name, snakeSkills.U_neutral.name);
  assert.notEqual(boundSkills.I_neutral.name, snakeSkills.I_neutral.name);
  assert.notEqual(boundSkills.O_ult.name, snakeSkills.O_ult.name);
  assert.ok(snakeSkills.O_ult.name.includes('King Cobra'));
  assert.equal(snakeSkills.U_neutral.name, 'Gomu Gomu no Black Mamba');
  assert.equal(snakeSkills.U_neutral.type, 'black_mamba_sky_rain');
  assert.equal(snakeSkills.U_neutral.hits, 36);
  assert.equal(snakeSkills.U_neutral.aoeRadius, 4.8);

  const g3Ult = luffy.forms[2].skills.O_ult;
  assert.equal(g3Ult.damage, 520);
  assert.ok((g3Ult.hits ?? 0) >= 28);
  assert.equal(g3Ult.range, 13.5);
  assert.equal(g3Ult.aoeRadius, 6.5);

  const g5Ult = luffy.forms[4].skills.O_ult;
  assert.equal(g5Ult.damage, 510);
  assert.ok((g5Ult.range ?? 0) >= 15);
  assert.equal(g5Ult.aoeRadius, 10.0);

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

  const unb = calculateHitOutcome({
    baseDamage: 135,
    attackerForm: luffy.forms[4],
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

  // 5-Stage Area Change cycle: Onigashima -> Marineford -> Shibuya Neo -> Dressrosa -> Grand Line -> Onigashima
  assert.equal(getNextStageForAreaChange('onigashima'), 'marineford');
  assert.equal(getNextStageForAreaChange('marineford'), 'shibuya_neo');
  assert.equal(getNextStageForAreaChange('shibuya_neo'), 'dressrosa');
  assert.equal(getNextStageForAreaChange('dressrosa'), 'grandline');
  assert.equal(getNextStageForAreaChange('grandline'), 'onigashima');

  // Dedicated [E] Awaken Button thresholds: 50% Ready -> step up, 100% MAX -> apex form!
  const luffy = getCharacterSpec('luffy');
  assert.equal(getAwakenReadyState(100, 30), 'none');
  assert.equal(getAwakenReadyState(150, 50), 'half');
  assert.equal(getAwakenReadyState(300, 100), 'max');

  const halfAwaken = resolveAwakenButtonTier(luffy, 0, 160, 53);
  assert.equal(halfAwaken.canAwaken, true);
  assert.equal(halfAwaken.targetTier, 1); // Base -> Gear 2
  assert.equal(halfAwaken.isMaxAwakening, false);

  const maxAwaken = resolveAwakenButtonTier(luffy, 0, 300, 100);
  assert.equal(maxAwaken.canAwaken, true);
  assert.equal(maxAwaken.targetTier, 4); // Base -> Gear 5 Sun God Nika!
  assert.equal(maxAwaken.isMaxAwakening, true);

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

test('SKILL_SCROLL_CATALOG covers all 23 fighters with 46 unique valid scrolls', () => {
  assert.equal(SKILL_SCROLL_CATALOG.length, 46);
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

  // Conflict swap test: bind p1_light to KeyL -> p1_heavy should get KeyJ
  const swapRes = bindKey(DEFAULT_SETTINGS, 'p1_light', 'KeyL');
  assert.equal(swapRes.settings.bindings.p1_light, 'KeyL');
  assert.equal(swapRes.settings.bindings.p1_heavy, 'KeyJ');
  assert.equal(swapRes.swappedWith?.action, 'p1_heavy');

  // KeyRemapper test: rebind p1_light to KeyZ leaving KeyJ unbound
  const customBindings = {
    ...DEFAULT_SETTINGS.bindings,
    p1_light: 'KeyZ',
  };
  const remapper = new KeyRemapper(customBindings);
  assert.equal(remapper.toCanonical('KeyZ'), 'KeyJ');
  assert.equal(remapper.toCanonical('KeyJ'), null);
  assert.equal(remapper.toCanonical('F1'), 'F1');

  // formatKeyCode formatting
  assert.equal(formatKeyCode('KeyA'), 'A');
  assert.equal(formatKeyCode('Numpad7'), 'NUM 7');
  assert.equal(formatKeyCode('ArrowUp'), '↑');
  assert.equal(formatKeyCode('Space'), 'SPACE');
});

test('getFormHpBonusPct scales Max HP by transformation tier and clamps cleanly', () => {
  assert.equal(getFormHpBonusPct(0), 0);
  assert.equal(getFormHpBonusPct(1), 8);
  assert.equal(getFormHpBonusPct(2), 15);
  assert.equal(getFormHpBonusPct(3), 22);
  assert.equal(getFormHpBonusPct(4), 30);
  assert.equal(getFormHpBonusPct(9), 30);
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

test('rankedLadder maps RP to 6 tiers x VI-I divisions with tier-floor shield and streak bonuses', () => {
  assert.equal(RANKED_TIERS.length, 6);

  const start = getRankFromRp(0);
  assert.equal(start.tierId, 'EAST_BLUE');
  assert.equal(start.divisionLabel, 'VI');
  assert.equal(start.rpInDivision, 0);

  const mid = getRankFromRp(650);
  assert.equal(mid.tierId, 'GRAND_LINE');
  assert.equal(mid.divisionLabel, 'VI');
  assert.equal(mid.rpInDivision, 50);

  const divI = getRankFromRp(1799);
  assert.equal(divI.tierId, 'SUPERNOVA');
  assert.equal(divI.divisionLabel, 'I');
  assert.equal(divI.rpInDivision, 99);

  const top = getRankFromRp(3850);
  assert.equal(top.tierId, 'PIRATE_KING');
  assert.equal(top.divisionLabel, 'I');
  assert.equal(top.isMax, true);
  assert.equal(top.rpInDivision, 350);

  assert.equal(computeRankedRpDelta(true, 1), 25);
  assert.equal(computeRankedRpDelta(true, 4), 40);
  assert.equal(computeRankedRpDelta(false, 0), -18);

  // Tier-floor shield at 600 RP (GRAND_LINE VI floor)
  const shielded = applyRankedResult(605, false, 0);
  assert.equal(shielded.newRp, 600);
  assert.equal(shielded.delta, -5);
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
  assert.equal(computeArenaScaleForMode('3v3', 'RANKED_TAG_3V3'), WIDE_ARENA_SCALE);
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

  // Luffy Base maps to real FBX; Gears 2-5 remain null so procedural forms swap in cleanly
  assert.equal(manifest.forms.luffy_base.modelPath, LUFFY_BASE_FBX_MODEL_PATH);
  assert.equal(manifest.forms.luffy_gear2.modelPath, null);
  assert.equal(manifest.forms.luffy_gear3.modelPath, null);
  assert.equal(manifest.forms.luffy_gear4_boundman.modelPath, null);
  assert.equal(manifest.forms.luffy_gear4_snakeman.modelPath, null);
  assert.equal(manifest.forms.luffy_gear5.modelPath, null);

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

test('Extended buyable combos (J×5, J×6, J+J+U, J+J+J+I, J+L+U) and unlimited custom skills with anti-duplicate key validation', () => {
  assert.equal(COMBO_TECHNIQUE_CATALOG.length, 5);
  assert.equal(CUSTOM_SKILL_CATALOG.length, 24);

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

  const coreConflict = validateCustomSkillKey('KeyJ', DEFAULT_SETTINGS.bindings, actionLabels, []);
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



