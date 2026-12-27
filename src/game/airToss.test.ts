import assert from 'node:assert/strict';
import test from 'node:test';
import { AirToss } from './airToss';

const fly = (sec: number, lift: number, step = 1 / 60) => {
  const a = new AirToss();
  const path: Array<{ y: number; pitch: number }> = [];
  a.start(sec, lift);
  let landed = 0;
  for (let t = 0; t < sec + 0.3; t += step) {
    if (a.update(step)) landed++;
    path.push({ y: a.y, pitch: a.pitch });
  }
  return { a, path, landed };
};

test('a high throw is one full somersault that ends upright on the ground', () => {
  for (const step of [1 / 144, 1 / 60, 1 / 20]) {
    const { a, path, landed } = fly(1.05, 3.8, step);
    const top = Math.max(...path.map((p) => p.y));
    assert.ok(top > 3.6 && top <= 3.8, `reaches the height (${top})`);
    assert.ok(Math.min(...path.map((p) => p.pitch)) < -Math.PI * 1.7, 'turns right over');
    for (let i = 1; i < path.length; i++) if (path[i].pitch !== 0) assert.ok(path[i].pitch <= path[i - 1].pitch + 1e-9, 'never turns back');
    assert.equal(landed, 1, 'lands once');
    assert.deepEqual([a.active, a.y, a.pitch, a.twist], [false, 0, 0, 0]);
  }
});

test('a short hop only leans, and nothing moves without a throw', () => {
  const { path } = fly(0.4, 1.6);
  assert.ok(Math.min(...path.map((p) => p.pitch)) > -1);
  assert.ok(path.every((p) => p.y >= 0));
  const idle = new AirToss();
  assert.equal(idle.update(0.1), false);
  idle.start(0, 3);
  assert.equal(idle.active, false);
});
