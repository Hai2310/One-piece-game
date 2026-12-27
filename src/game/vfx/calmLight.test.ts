import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import { calmLight } from './calmLight.ts';

test('small lights stay as they are, wide pale ones keep their own colour', () => {
  const small = new Color(0xffe9a0), before = small.clone();
  assert.equal(calmLight(small, 2.4), 1);
  assert.ok(small.equals(before));

  const wide = new Color(0xffe9a0), share = calmLight(wide, 12);
  assert.ok(Math.abs(share - .7) < 1e-9);
  assert.ok(Math.abs(wide.r - before.r) < 1e-9, 'the strongest channel keeps its strength');
  assert.ok(wide.b < before.b * .6 && wide.g < before.g && wide.g > wide.b, 'pale gold becomes gold');
});

test('white has no colour to fall back on, so a wide white light gets weaker', () => {
  const white = new Color(0xffffff);
  assert.ok(calmLight(white, 14) < .5);
  assert.ok(white.r === 1 && white.g === 1 && white.b === 1);
});

test('colours stay valid and full colours hardly change, at every size', () => {
  for (const hex of [0xff3b12, 0x34ff92, 0x8a4dff, 0xd4002a, 0xf4feff, 0xfff1c2, 0x6aa8ff]) for (let size = 0; size <= 30; size += 1.5) {
    const c = new Color(hex), was = c.clone(), share = calmLight(c, size);
    assert.ok(share >= .45 && share <= 1);
    for (const k of ['r', 'g', 'b'] as const) assert.ok(c[k] >= 0 && c[k] <= was[k] + 1e-9, hex.toString(16) + ' ' + size);
  }
  const red = new Color(0xff3b12), was = red.clone();
  calmLight(red, 30);
  assert.ok(Math.abs(red.g - was.g) < 1e-6 && Math.abs(red.b - was.b) < 1e-6);
});
