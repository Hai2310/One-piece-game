import assert from 'node:assert/strict';
import test from 'node:test';
import type { FighterId } from '../../../../shared/economyCatalog';
import { chainSteps, followUpFor, type FollowBand } from '../../../../shared/followUps';
import { ultimatePlan } from '../../../../shared/ultimateSteps';
import { aimUltimate, channelDuration, ultimateSpec } from '../../../../shared/ultimateTargeting';
import { getCharactersData } from '../../specsLoader';
import { rampOf, rampRow, RAMP_ROWS } from './ramps';
import { chainDrawn, chainOf } from './heroChains';
import { holds, moveOf, ultOf } from './heroMoves';
import { signOf } from './heroSigns';
import { stepOf } from './heroSteps';
import { onTime, rehearse, timing } from './ultimates';

const heroes = getCharactersData().characters.map((c) => ({ id: c.id as FighterId, forms: c.forms }));
const all = heroes.flatMap(({ id, forms }) => forms.flatMap((f, form) =>
  (f.subModes ?? ['boundman']).map((sub) => ({ id, form, snake: sub === 'snakeman', tag: `${id}:${form} ${sub}` }))));

test('every hero has a drawing of its own for Q, E and R in every form', () => {
  assert.ok(all.length > 60);
  for (const { id, form, snake, tag } of all) {
    for (const slot of ['Q', 'WQ', 'SQ', 'E', 'WE', 'SE', 'R'] as const) assert.equal(typeof moveOf(id, form, slot, snake), 'function', `${tag} ${slot}`);
    assert.equal(typeof ultOf(id, form, snake), 'function', tag);
    assert.equal(typeof signOf(id), 'function', `the passive of ${id}`);
  }
});

test('every further press of an R is drawn, and only an R that is held back has none', () => {
  for (const { id, form, snake, tag } of all) {
    const plan = ultimatePlan(id, form, snake), cues = Array.from({ length: plan.presses }, (_, i) => stepOf(id, form, i + 2, snake));
    if (plan.kind === 'charge') assert.ok(cues.every((q) => q === null), tag);
    else for (const [i, q] of cues.entries()) assert.equal(typeof q, 'function', `${tag} press ${i + 2} (${plan.kind})`);
    if (holds(id, form)) assert.equal(plan.kind, 'charge', `${tag} grows something, but its R is not held back`);
    // A chain does something else with every press.
    if (plan.kind === 'chain') assert.equal(new Set(cues).size, cues.length, tag);
  }
});

test('every press of a Q/E chain and every charged click is drawn for its own hero', () => {
  let n = 0;
  for (const { id } of heroes) for (const band of ['Q', 'E', 'R'] as FollowBand[]) {
    const first = followUpFor(id, band);
    if (!first) continue;
    const steps = chainSteps(first);
    assert.equal(chainDrawn(id, band), steps.length, `${id} ${band}`);
    for (const [i, s] of steps.entries()) {
      const drawn = chainOf(id, band, i, s.kind);
      assert.ok(drawn.go || drawn.beat || drawn.flown, `${id} ${band} ${i}`);
      // The same object each time: the rehearsal of a move is remembered by it.
      assert.equal(chainOf(id, band, i, s.kind), drawn);
      n++;
    }
  }
  assert.ok(n > 80, `${n}`);
});

test('the blows of an ultimate fall when it hurts', () => {
  for (const { id, form, snake, tag } of all) {
    const spec = ultimateSpec(id, form, snake), cue = ultOf(id, form, snake)!, at = { x: 0, y: 0, z: 0 };
    const cast = aimUltimate(spec, at, { x: 0, z: 9 }, 65, false)!;
    const hold = channelDuration(spec), t = timing(cue, {
      id, form, tint: null, slot: 'R', at, yaw: 0, to: { x: cast.target.x, y: 0, z: cast.target.z }, height: 2.6, startup: 0, active: 0, tier: 4, size: 1, floor: () => 0,
    } as never, spec.windup, hold);
    assert.ok(t.startup >= 0.04 && t.startup <= spec.windup * 1.6 + 0.4, `${tag} begins at ${t.startup} of ${spec.windup}`);
    assert.ok(t.active >= 0.2 && t.active < hold + 2 && t.hurry > 0.3 && t.hurry <= 1, `${tag} ${JSON.stringify(t)}`);
  }
});

test('the blow of a Q or an E falls with its harm, near and far', () => {
  const off: number[] = [], far: string[] = [];
  for (const { id, form, snake, tag } of all) for (const slot of ['Q', 'WQ', 'SQ', 'E', 'WE', 'SE'] as const) for (const [d, startup] of [[3, 0.14], [6.5, 0.24]]) {
    const cue = moveOf(id, form, slot, snake)!, at = { x: 0, y: 0, z: 0 };
    const s = { id, form, slot, at, to: { x: 0, y: 0, z: d }, height: 2.6, startup, active: 0.4, tier: 2, floor: () => 0 } as Parameters<typeof onTime>[1];
    const t = onTime(cue, s), r = rehearse(cue, s, t.startup, s.active, 4, undefined, t.hurry), blow = r.main - r.first > 0.2 ? r.first : r.main;
    assert.ok(t.startup >= 0.03 && t.hurry >= 0.4 && t.hurry <= 1, `${tag} ${slot} ${JSON.stringify(t)}`);
    if (!Number.isFinite(blow)) continue;
    off.push(blow - startup);
    // Things that have to grow out of the ground or fall from a cloud take their time, but never long.
    if (blow - startup > 0.2 || blow - startup < -0.05) far.push(`${tag} ${slot} ${d} m: ${blow.toFixed(2)} for ${startup}`);
  }
  assert.deepEqual(far, []);
  assert.ok(off.sort((a, b) => a - b)[Math.floor(off.length * 0.7)] < 0.05, 'seven of ten arrive on the frame that hurts');
});

test('there are enough colour rows for every hero and outfit, and none runs over', () => {
  const rows = new Set<number>();
  for (let i = 0; i < RAMP_ROWS * 2; i++) rows.add(rampRow(rampOf((i * 0x0a1b3d) & 0xffffff)));
  assert.ok([...rows].every((r) => r >= 0 && r < RAMP_ROWS));
});

test('travelling Q/E effects across all forms release their contact gate', async () => {
  const { HeroMoves } = await import('./heroMoves');
  const moves = new HeroMoves();
  let checked = 0;
  try {
    for (const { id, form, snake, tag } of all) {
      for (const slot of ['Q', 'WQ', 'SQ', 'E', 'WE', 'SE'] as const) {
        const shot = { id, form, snake, slot, tier: 2, range: 14, height: 2.8,
          at: { x: 0, y: 0, z: 0 }, to: { x: 12, y: 0, z: 0 }, startup: .14, active: .32 };
        if (!onTime(moveOf(id, form, slot, snake)!, shot).airborne) continue;
        const contact = { pending: false, waited: 0 };
        moves.cast({ ...shot, contact });
        for (let i = 0; contact.pending && i < 45; i++) moves.update(1 / 30, { x: 0, y: 20, z: 20 }, true);
        assert.ok(!contact.pending, tag + ' ' + slot);
        checked++;
        moves.reset();
      }
    }
    assert.ok(checked > 10);
  } finally { moves.dispose(); }
});
