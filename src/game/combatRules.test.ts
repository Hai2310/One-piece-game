import test from 'node:test';
import assert from 'node:assert/strict';
import { getCharactersData, getCharacterSpec, getCombosData } from './specsLoader';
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
} from './combatRules';
import { computeEquippedRuneTotals, FIGHTER_CATALOG } from '../../shared/economyCatalog';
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
  assert.equal(loki.forms.length, 2);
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


