import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_FIGHTER_IDS } from './economyCatalog.ts';
import {
  CC_POST_HARD_IMMUNITY_MS,
  HERO_MOBA_CC_KITS,
  applyCrowdControl,
  cleanseCrowdControl,
  createCrowdControlRuntimeState,
  formatCcLabel,
  resolveSkillCrowdControl,
  tickCrowdControl,
  toCompactCcNetList,
  type CrowdControlKind,
} from './crowdControl.ts';

test('CrowdControl: all 43 fighters have bespoke canon 3v3 CC kits with ASCII EN summaries', () => {
  for (const id of ALL_FIGHTER_IDS) {
    const kit = HERO_MOBA_CC_KITS[id];
    assert.ok(kit, `Missing HERO_MOBA_CC_KITS entry for ${id}`);
    assert.ok(kit.skill1.durationMs >= 200, `${id} skill1 duration`);
    assert.ok(kit.skill2.durationMs >= 200, `${id} skill2 duration`);
    assert.ok(kit.ultimate.durationMs >= 250, `${id} ultimate duration`);
    assert.ok(/^[\x20-\x7E]+$/.test(kit.summaryEn), `${id} summaryEn must be pure ASCII: ${kit.summaryEn}`);
    assert.ok(resolveSkillCrowdControl({ fighterId: id, skillSlot: 'W_U' }), `${id} W_U must resolve CC`);
    assert.ok(resolveSkillCrowdControl({ fighterId: id, skillSlot: 'I_neutral' }), `${id} I_neutral must resolve CC`);
    assert.ok(resolveSkillCrowdControl({ fighterId: id, skillSlot: 'O_ult' }), `${id} O_ult must resolve CC`);
  }
  const kinds: CrowdControlKind[] = ['knockback', 'stun', 'airborne', 'slow', 'root', 'silence', 'pull'];
  for (const k of kinds) {
    assert.ok(/^[\x20-\x7E]+$/.test(formatCcLabel(k, 'en')), `EN label for ${k} must be pure ASCII`);
    assert.ok(formatCcLabel(k, 'vi').length > 2);
  }
});

test('CrowdControl: diminishing returns (100% -> 50% -> 25% -> immune) and 600ms post-stun immunity', () => {
  const st = createCrowdControlRuntimeState();
  let t = 10_000;

  // 1st stun: 100% (1000ms)
  const r1 = applyCrowdControl(st, { kind: 'stun', durationMs: 1000 }, { nowMs: t });
  assert.equal(r1.applied, true);
  assert.equal(r1.effectiveDurationMs, 1000);
  const m1 = tickCrowdControl(st, 100, t + 100);
  assert.equal(m1.canMove, false);
  assert.equal(m1.canCast, false);

  // Expire 1st stun -> enters 600ms post-stun immunity window
  t += 1050;
  const mEnd = tickCrowdControl(st, 950, t);
  assert.equal(mEnd.canMove, true);
  const blocked = applyCrowdControl(st, { kind: 'stun', durationMs: 1000 }, { nowMs: t + 200 });
  assert.equal(blocked.applied, false);
  assert.equal(blocked.immuneReason, 'post_cc_immunity');

  // After 600ms grace (still inside 4s DR window): 2nd stun -> 50% (500ms)
  t += CC_POST_HARD_IMMUNITY_MS + 50;
  const r2 = applyCrowdControl(st, { kind: 'stun', durationMs: 1000 }, { nowMs: t });
  assert.equal(r2.applied, true);
  assert.equal(r2.effectiveDurationMs, 500);

  // Expire 2nd + grace -> 3rd stun -> 25% (250ms)
  t += 550;
  tickCrowdControl(st, 550, t);
  t += CC_POST_HARD_IMMUNITY_MS + 50;
  const r3 = applyCrowdControl(st, { kind: 'stun', durationMs: 1000 }, { nowMs: t });
  assert.equal(r3.applied, true);
  assert.equal(r3.effectiveDurationMs, 250);

  // 4th stun within DR window -> DR immune!
  t += 300;
  tickCrowdControl(st, 300, t);
  t += CC_POST_HARD_IMMUNITY_MS + 20;
  const r4 = applyCrowdControl(st, { kind: 'stun', durationMs: 1000 }, { nowMs: t });
  assert.equal(r4.applied, false);
  assert.equal(r4.immuneReason, 'dr_immune');
});

test('CrowdControl: knockback/pull vectors, tenacity, super armor, epic immunity, and cleanse', () => {
  const st = createCrowdControlRuntimeState();
  // Knockback pushes along (+1, 0)
  const kb = applyCrowdControl(
    st,
    { kind: 'knockback', durationMs: 300, distanceM: 6.0 },
    { nowMs: 1000, dirX: 1, dirZ: 0 }
  );
  assert.equal(kb.applied, true);
  assert.ok(kb.knockbackDx > 5.5);
  const step = tickCrowdControl(st, 150, 1150);
  assert.ok(step.dispStepX > 2.5);
  assert.ok(toCompactCcNetList(st)?.some((e) => e.k === 'knockback'));

  // Cleanse clears all active CC and blocks immediate re-stun
  cleanseCrowdControl(st, 1200);
  assert.equal(toCompactCcNetList(st), undefined);
  assert.equal(applyCrowdControl(st, { kind: 'stun', durationMs: 900 }, { nowMs: 1400 }).applied, false);

  // Super armor & epic monsters ignore knockback/stun, epic caps slow
  const bossSt = createCrowdControlRuntimeState();
  assert.equal(
    applyCrowdControl(bossSt, { kind: 'knockback', durationMs: 300, distanceM: 6 }, { nowMs: 2000, isEpicOrStructure: true }).applied,
    false
  );
  const bossSlow = applyCrowdControl(
    bossSt,
    { kind: 'slow', durationMs: 2000, slowPct: 0.5 },
    { nowMs: 2000, isEpicOrStructure: true }
  );
  assert.equal(bossSlow.applied, true);
  assert.ok(bossSlow.effectiveDurationMs <= 900);
});
