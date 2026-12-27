import assert from 'node:assert/strict';
import test from 'node:test';
import { BodyReaction } from './bodyReaction';

const run = (r: BodyReaction, sec: number, yaw = 0, step = 1 / 60) => {
  let peakPitch = 0, peakRoll = 0;
  for (let t = 0; t < sec; t += step) {
    r.update(step, yaw);
    if (Math.abs(r.pitch) > Math.abs(peakPitch)) peakPitch = r.pitch;
    if (Math.abs(r.roll) > Math.abs(peakRoll)) peakRoll = r.roll;
  }
  return { peakPitch, peakRoll };
};

test('a blow from the front throws the body backwards, one from behind forwards', () => {
  const front = new BodyReaction(), back = new BodyReaction();
  front.hit(0, -1, 0.6);
  back.hit(0, 1, 0.6);
  assert.ok(run(front, 0.2).peakPitch < -0.2);
  assert.ok(run(back, 0.2).peakPitch > 0.2);
});

test('the lean follows the world direction of the blow whatever way the hero looks', () => {
  const r = new BodyReaction();
  // pushed towards +x while looking along +x: that is a push from behind
  r.hit(1, 0, 0.6);
  assert.ok(run(r, 0.2, Math.PI / 2).peakPitch > 0.2);
  const side = new BodyReaction();
  // looking along +z, pushed towards +x: the top of the body goes to +x, which is a negative roll
  side.hit(1, 0, 0.6);
  const s = run(side, 0.2);
  assert.ok(s.peakRoll < -0.2);
  assert.ok(Math.abs(s.peakPitch) < 0.02);
});

test('it swings back past upright and is at rest soon after', () => {
  const r = new BodyReaction();
  r.hit(0, -1, 1);
  let over = 0;
  for (let t = 0; t < 0.6; t += 1 / 60) { r.update(1 / 60, 0); over = Math.max(over, r.pitch); }
  assert.ok(over > 0.03);
  run(r, 1.2);
  assert.ok(Math.abs(r.pitch) + Math.abs(r.roll) + Math.abs(r.twist) < 0.01);
  assert.equal(r.pace, 1);
});

test('a storm of blows never folds the body in half, at any frame rate', () => {
  for (const step of [1 / 144, 1 / 60, 1 / 12]) {
    const r = new BodyReaction();
    let peak = 0;
    for (let i = 0; i < 40; i++) { r.hit(0.3, -1, 1); r.update(step, 0.4); peak = Math.max(peak, Math.hypot(r.pitch, r.roll)); }
    assert.ok(peak < 0.85, `${step}: ${peak}`);
  }
});

test('the pose hangs in the moment of the hit, longer for a heavy blow', () => {
  const held = (power: number) => { const r = new BodyReaction(); r.hit(0, 1, power); let t = 0; do { r.update(0.005, 0); t += 0.005; } while (r.pace < 1); return t; };
  assert.ok(held(1) > held(0.3) * 1.8);
  assert.ok(held(1.2) < 0.12);
});

test('a blow without a direction does nothing', () => {
  const r = new BodyReaction();
  r.hit(0, 0, 1);
  r.hit(NaN, 1, 1);
  r.update(1 / 60, 0);
  assert.deepEqual([r.pitch, r.roll, r.twist, r.pace], [0, 0, 0, 1]);
});
