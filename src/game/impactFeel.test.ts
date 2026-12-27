import test from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPACT_FRAME_MIN_INTERVAL_SEC,
  ImpactFrameSequencer,
  MAX_DUEL_HITSTOP_SEC,
  dampedSpringCoeffs,
  duelBlockstopSec,
  duelHitstopSec,
  fovPunchEnvelope,
  springImpulseForPeak,
  type SpringCoeffs,
} from './impactFeel';

const base = { finisher: false, crit: false, guardBreak: false, unblockable: false, bonusSec: 0 };

test('hit-stop grows with hit weight and stays capped', () => {
  const light = duelHitstopSec({ ...base, weight: 'light' });
  const heavy = duelHitstopSec({ ...base, weight: 'heavy' });
  const skill = duelHitstopSec({ ...base, weight: 'skill' });
  const ult = duelHitstopSec({ ...base, weight: 'ultimate' });
  assert.ok(light < heavy && heavy < skill && skill < ult);
  assert.ok(light >= 0.03 && light <= 0.05);
  assert.equal(duelHitstopSec({ ...base, weight: 'light', finisher: true }), ult);
  assert.ok(duelHitstopSec({ ...base, weight: 'heavy', crit: true }) > heavy);
  const maxed = duelHitstopSec({ weight: 'ultimate', finisher: true, crit: true, guardBreak: true, unblockable: true, bonusSec: 9 });
  assert.ok(maxed <= MAX_DUEL_HITSTOP_SEC);
  assert.equal(duelHitstopSec({ ...base, weight: 'heavy', bonusSec: Number.NaN }), heavy);
  assert.ok(duelBlockstopSec('light') < duelBlockstopSec('heavy') && duelBlockstopSec('heavy') < duelBlockstopSec('ultimate'));
});

test('FOV punch envelope rises, holds and eases back to zero', () => {
  assert.equal(fovPunchEnvelope(0, 0.045, 0.06, 0.3), 0);
  assert.ok(fovPunchEnvelope(0.02, 0.045, 0.06, 0.3) > 0.5);
  assert.equal(fovPunchEnvelope(0.07, 0.045, 0.06, 0.3), 1);
  const mid = fovPunchEnvelope(0.045 + 0.06 + 0.15, 0.045, 0.06, 0.3);
  assert.ok(mid > 0.3 && mid < 0.7);
  assert.equal(fovPunchEnvelope(1, 0.045, 0.06, 0.3), 0);
});

test('spring kick peaks at the requested distance and settles for any frame time', () => {
  const omega = 22;
  const zeta = 0.42;
  for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.1]) {
    const c: SpringCoeffs = { xx: 1, xv: 0, vx: 0, vv: 1 };
    dampedSpringCoeffs(dt, omega, zeta, c);
    let x = 0;
    let v = springImpulseForPeak(0.3, omega, zeta);
    let peak = 0;
    for (let t = 0; t < 1.2; t += dt) {
      const nx = c.xx * x + c.xv * v;
      v = c.vx * x + c.vv * v;
      x = nx;
      assert.ok(Number.isFinite(x) && Number.isFinite(v));
      peak = Math.max(peak, x);
    }
    assert.ok(peak <= 0.3 + 1e-6, `dt=${dt} peak=${peak}`);
    if (dt <= 1 / 30) assert.ok(peak > 0.22, `dt=${dt} peak=${peak}`);
    assert.ok(Math.abs(x) < 0.005, `dt=${dt} settled=${x}`);
  }
});

test('impact frames last 2–4 frames at 60 Hz, show every beat at low fps, and are rate limited', () => {
  const seq = new ImpactFrameSequencer();
  assert.equal(seq.tryStart('invert', 10, 2), true);
  const frames: string[] = [];
  for (let i = 0; i < 12; i++) {
    const k = seq.frame(1 / 60);
    if (k === 'none') break;
    frames.push(k);
  }
  assert.ok(frames.length >= 2 && frames.length <= 4, frames.join(','));
  assert.deepEqual([...new Set(frames)], ['white', 'negative', 'mono']);

  // Photosensitivity guard: no second strobe inside the window.
  assert.equal(seq.tryStart('bw', 10 + IMPACT_FRAME_MIN_INTERVAL_SEC - 0.01, 2), false);
  assert.equal(seq.tryStart('bw', 10 + IMPACT_FRAME_MIN_INTERVAL_SEC, 2), true);
  const slow: string[] = [];
  for (let i = 0; i < 12; i++) {
    const k = seq.frame(0.05);
    if (k === 'none') break;
    slow.push(k);
  }
  assert.deepEqual(slow, ['mono', 'negative']);

  const minimal = new ImpactFrameSequencer();
  minimal.tryStart('invert', 0, 0);
  assert.equal(minimal.frame(1 / 60), 'white');
  assert.equal(minimal.frame(1 / 60), 'none');
  assert.equal(minimal.active, false);
});
