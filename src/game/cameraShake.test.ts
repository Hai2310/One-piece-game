import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CameraRig } from './CameraRig';

const shake = (rig: CameraRig): number => (rig as unknown as { trauma: number }).trauma;

test('a flurry of hard blows shakes the duel camera hardly more than one blow', () => {
  const one = new CameraRig(16 / 9);
  one.addTrauma(0.48);
  const single = shake(one);

  const many = new CameraRig(16 / 9);
  for (let i = 0; i < 5; i++) many.addTrauma(0.48);
  assert.ok(shake(many) < single * 1.4, `${shake(many)} against ${single}`);
});

test('a blow after a pause is felt in full again', () => {
  const rig = new CameraRig(16 / 9);
  rig.addTrauma(0.48);
  const first = shake(rig);
  rig.resetToArena();
  assert.equal(shake(rig), 0);
  rig.addTrauma(0.48);
  assert.equal(shake(rig), first);
});
