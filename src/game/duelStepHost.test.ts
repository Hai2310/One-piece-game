import assert from 'node:assert/strict';
import test from 'node:test';
import { aimUltimate, ultimateSpec } from '../../shared/ultimateTargeting.ts';
import { openStep, stepHit } from '../../shared/ultimateSteps.ts';
import type { FighterId } from '../../shared/economyCatalog.ts';
import { DuelStepHost } from './duelStepHost.ts';
import type { Fighter } from './Fighter.ts';

/** Two bodies are enough: what the host asks of a fighter, nothing of its model. */
function duel(id: FighterId, form = 0) {
  const spec = ultimateSpec(id, form), origin = { x: 0, z: 0 };
  const cast = aimUltimate(spec, origin, spec.self ? origin : { x: 7, z: 0 }, 40, false)!;
  const strikes: unknown[] = [];
  const f = {
    hp: 900, maxHp: 900, state: 'ultimate', facingYaw: Math.PI / 2, stepClock: 0, position: { x: 0, z: 0 },
    step: openStep(id, form, false, cast, 0),
    activeAttack: { targeted: { cast, impacted: false, damageBeat: -1 } } as { targeted: { cast: typeof cast; impacted: boolean; damageBeat: number } } | null,
    startStepCast: (c: unknown) => { strikes.push(c); return true; }, raiseStance() {}, playGesture() {}, standAt() {},
  };
  const foe = { hp: 900, maxHp: 900, state: 'idle', facingYaw: 0, position: { x: 7, z: 0 } };
  const host = new DuelStepHost({ bounds: () => 40, foes: () => [foe as unknown as Fighter], burn() {}, heal() {}, cut() {} });
  return { host, f, foe, strikes, press: () => host.press(f as unknown as Fighter, foe.position), mark: () => stepHit(f.step, host.idOf(foe as unknown as Fighter), 0) };
}

test('the next press goes off as soon as the prompt lights up, during the follow-through of the first part', () => {
  for (const [id, form] of [['ace_flame', 0], ['zoro', 0], ['whitebeard_quake', 1], ['sanji', 0]] as [FighterId, number][]) {
    const { f, strikes, press, mark } = duel(id, form), at = f.activeAttack!.targeted;
    f.stepClock = f.step.opensAt + 1;
    mark();
    assert.equal(press(), false, id + ' may not strike before the first blow has landed');
    at.impacted = true;
    at.damageBeat = (at.cast.spec.channel?.pulses ?? 1) - 1;
    assert.equal(press(), true, id + ' is told to press R and nothing happens');
    assert.equal(strikes.length, 1, id);
  }
});

test('whoever is staggered cannot press', () => {
  const { f, press } = duel('ace_flame');
  Object.assign(f, { stepClock: f.step.opensAt + 1, state: 'hitstun', activeAttack: null });
  assert.equal(press(), false);
});
