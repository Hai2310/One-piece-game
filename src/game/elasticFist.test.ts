import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ElasticLimbController } from './ElasticLimbRenderer';
import type { FighterRig } from './CharacterRigBuilder';

/** Everything a giant fist does from the wind-up to the arm being home again. */
function film(distance: number, form: 'gear5' | 'boundman') {
  const root = new THREE.Group();
  // Any part of a body the arm hides or moves.
  const rig = new Proxy({ root } as Record<string, unknown>, { get: (own, name: string) => (own[name] ??= new THREE.Group()) });
  const arm = new ElasticLimbController(rig as unknown as FighterRig);
  const at = new THREE.Vector3(0, 0, distance), five = form === 'gear5';
  arm.triggerStretch({
    limb: 'rightArm', reach: distance, lockedPoint: at, startupSec: 1.32, activeSec: five ? 1.16 : 0.32, recoverySec: 0.52, formMode: form, renderedHeight: 3.2,
    giantScale: five ? 19.5 : 16.5, hakiCoated: true, thumbBlowInflate: true, overheadSlam: five, diagonalSkySlam: !five, boundmanCompress: !five,
    beats: five ? { n: 3, every: 0.42 } : undefined,
  }, five ? 4 : 3);
  const seen: { t: number; p: THREE.Vector3; r: number }[] = [];
  for (let k = 1; k <= 185; k++) {
    arm.update(1 / 60, k / 60);
    root.updateMatrixWorld(true);
    const tip = arm.strikeTip;
    if (!tip) continue;
    const size = new THREE.Vector3(), p = new THREE.Vector3();
    tip.matrixWorld.decompose(p, new THREE.Quaternion(), size);
    seen.push({ t: k / 60, p, r: 0.165 * size.x });
  }
  arm.dispose();
  return { seen, near: (t: number) => seen.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)) };
}

for (const form of ['gear5', 'boundman'] as const) for (const distance of [6.5, 40]) {
  test(`${form} at ${distance} m: the giant fist swells beside the hero, strikes on the beat and shrinks where it struck`, () => {
    const { seen, near } = film(distance, form), chest = new THREE.Vector3(0, 1.7, 0);
    assert.ok(seen.length > 100, 'frames with a fist: ' + seen.length);
    for (const { t, p, r } of seen) if (t > 0.35 && t < 1.1) {
      assert.ok(p.distanceTo(chest) > r * 0.95, `covers the hero at ${t.toFixed(2)}: ${p.distanceTo(chest).toFixed(2)} for a radius of ${r.toFixed(2)}`);
      assert.ok(p.z < 0.5 && p.y > chest.y, `not above and behind at ${t.toFixed(2)}`);
      assert.ok(p.z > -7, `too far behind at ${t.toFixed(2)}: ${p.z.toFixed(1)}`);
    }
    const ground = new THREE.Vector3(0, 1.55, distance);
    for (const beat of form === 'gear5' ? [1.32, 1.74, 2.16] : [1.32]) {
      const off = near(beat + 0.01).p.distanceTo(ground);
      assert.ok(off < 1.2, `beat ${beat}: ${off.toFixed(2)} m off`);
    }
    if (form === 'gear5') assert.ok(near(1.32 + 0.26).p.y > 3, 'swings up between two blows: ' + near(1.58).p.y);
    for (const { t, p, r } of seen) if (t > (form === 'gear5' ? 2.5 : 1.7) && p.z < 3) assert.ok(r < 1.1, `still ${r.toFixed(2)} m when it is back at ${t.toFixed(2)}`);
  });
}

/** Where the fists of a plain blow are, in metres of the ground, for a hero drawn 1.4 times as large. */
function punch(foe: number, form: 'base' | 'gear2' | 'gear3' | 'boundman', limb: 'rightArm' | 'bothArms' = 'rightArm', giantScale = 1) {
  const root = new THREE.Group();
  const rig = new Proxy({ root } as Record<string, unknown>, { get: (own, name: string) => (own[name] ??= new THREE.Group()) });
  const arm = new ElasticLimbController(rig as unknown as FighterRig), opts = {
    limb, reach: 12, startupSec: 0.24, activeSec: 0.2, recoverySec: 0.2, formMode: form, renderedHeight: 3.2, boundmanCompress: form === 'boundman', hakiCoated: form === 'boundman', giantScale,
  } as const;
  arm.group.scale.setScalar(1.4);
  arm.triggerStretch(opts, form === 'boundman' ? 3 : form === 'gear3' ? 2 : form === 'gear2' ? 1 : 0);
  const at: { t: number; z: number; r: number }[] = [], size = new THREE.Vector3();
  for (let k = 1; k <= 38; k++) {
    arm.update(1 / 60, k / 60, foe);
    root.updateMatrixWorld(true);
    if (arm.strikeTip) at.push({ t: k / 60, z: new THREE.Vector3().setFromMatrixPosition(arm.strikeTip.matrixWorld).z, r: 0.165 * size.setFromMatrixScale(arm.strikeTip.matrixWorld).x });
  }
  arm.dispose();
  const blow = at.reduce((a, b) => (Math.abs(b.t - 0.25) < Math.abs(a.t - 0.25) ? b : a));
  return { far: Math.max(...at.map((p) => p.z)), hit: blow.z, r: blow.r, reach: opts.reach };
}

test('a blow ends on the body it meets, on the frame that hurts', () => {
  for (const form of ['base', 'gear2', 'boundman'] as const) for (const limb of ['rightArm', 'bothArms'] as const) for (const foe of [3.5, 6.5]) {
    const { far, hit, reach } = punch(foe, form, limb);
    assert.equal(reach, 12, 'the rule it was given stays as it was');
    assert.ok(Math.abs(hit - foe) < 1.1, `${form} ${limb} at ${foe} m: ${hit.toFixed(2)}`);
    assert.ok(far < foe + 1.3, `${form} ${limb} flies past ${foe} m: ${far.toFixed(2)}`);
  }
  assert.ok(punch(60, 'base').far > 14, 'its whole length when nobody stands there');
});

test('a giant fist fits between the two in a duel: both stay in sight', () => {
  for (const form of ['gear3', 'boundman'] as const) for (const foe of [4, 6.5]) {
    const { hit, r } = punch(foe, form, 'rightArm', 13.8);
    assert.ok(r > 0.9, `${form} still a giant at ${foe} m: ${r.toFixed(2)}`);
    assert.ok(hit - r > -0.4, `${form} covers the hero at ${foe} m: from ${(hit - r).toFixed(2)}`);
    assert.ok(hit + r > foe - 0.6 && hit + r < foe + 1.4, `${form} touches the foe at ${foe} m: ${(hit + r).toFixed(2)}`);
  }
});
