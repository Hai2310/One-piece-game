import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ImpactParticles } from './ImpactParticles';

const repo = new URL('../../../', import.meta.url);

test('the first blow counts 0 and quick blows on the same spot count up', () => {
  const p = new ImpactParticles(16, 16);
  assert.equal(p.flurry(5, 1, 5, 1), 0);
  for (const expected of [1, 2, 3, 4, 5, 6, 7, 8]) {
    p.update(0.1);
    assert.equal(p.flurry(5, 1, 5, 1), expected);
  }
});

test('a blow more than 2.6 m away starts its own run', () => {
  const p = new ImpactParticles(16, 16);
  p.flurry(0, 1, 0, 1);
  assert.equal(p.flurry(2.7, 1, 0, 1), 0);
  assert.equal(p.flurry(0, 1, -2.7, 1), 0);
  assert.equal(p.flurry(0, 1, 0, 1), 1, 'the far blows are not part of the first run');
});

test('a heavier blow is not part of a run of lighter ones', () => {
  const p = new ImpactParticles(16, 16);
  p.flurry(0, 1, 0, 1);
  assert.equal(p.flurry(0, 1, 0, 1), 1);
  assert.equal(p.flurry(0, 1, 0, 2), 0);
});

test('the count starts at 0 again after a pause of 0.4 s', () => {
  const p = new ImpactParticles(16, 16);
  p.flurry(0, 1, 0, 1);
  assert.equal(p.flurry(0, 1, 0, 1), 1);
  p.update(0.4);
  assert.equal(p.flurry(0, 1, 0, 1), 0);
});

test('both ships of each of the six map themes have a model file', () => {
  const source = fs.readFileSync(new URL('src/game/scenery/ships.ts', repo), 'utf8');
  const table = source.match(/const CREW_SHIPS[^=]*= \{([\s\S]*?)\n\};/)?.[1] ?? '';
  const themes = [...table.matchAll(/(\w+): \['(\w+)', '(\w+)'\]/g)];
  assert.equal(themes.length, 6);
  for (const [, theme, blue, red] of themes) {
    for (const ship of [blue, red]) {
      assert.ok(fs.existsSync(new URL(`public/models/ships/${ship}.glb`, repo)), `${theme}: ${ship}.glb is missing`);
    }
  }
});

test('lights on one spot share their brightness, lights apart do not', () => {
  const intensities = (place: (i: number) => number, pause = 0): number[] => {
    const p = new ImpactParticles();
    const field = (p as unknown as { additive: { write: (...a: number[]) => void } }).additive;
    const seen: number[] = [];
    field.write = (...a: number[]) => { seen.push(a[17]); };
    for (let i = 0; i < 8; i++) { p.glow(place(i), 1.4, 0, 0xfef08a, 2, 0.3, 0.5); if (pause) p.update(pause); }
    p.dispose();
    return seen;
  };
  const total = (list: number[]) => list.reduce((a, b) => a + b, 0) / 0.5;
  const together = intensities(() => 0);
  assert.equal(together[0], 0.5, 'the first light is drawn in full');
  assert.ok(total(together) < 3.2, `eight lights on one spot shine like ${total(together).toFixed(2)}`);
  assert.equal(total(intensities((i) => i * 6)), 8, 'lights on different spots keep all of their light');
  assert.equal(total(intensities(() => 0, 0.25)), 8, 'a spot is dark again after a quarter of a second');
});
