import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { UltimateView } from './UltimateView';
import { ultimateSpec, type UltimateCast } from '../../shared/ultimateTargeting';
import { CHARGE, chargedSpec, heldTarget, ultimatePlan } from '../../shared/ultimateSteps';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';

const canvas = { style: { cursor: '' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 }) } as unknown as HTMLCanvasElement;
const fight = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 900);
fight.position.set(0, 18.6, 16.7);
fight.lookAt(0, 0, 0);
fight.updateMatrixWorld();

const inside = (view: THREE.Camera, x: number, z: number, edge: number) => {
  view.updateMatrixWorld();
  const p = new THREE.Vector3(x, 1, z).project(view);
  return Math.abs(p.x) < edge && Math.abs(p.y) < edge;
};

test('a hero who holds an ultimate and the place it points at stay in the picture, and the hero is not a dot', () => {
  let held = 0;
  for (const id of ALL_FIGHTER_IDS) for (let form = 0; form < 5; form++) {
    if (ultimatePlan(id, form).kind !== 'charge' || (form && ultimatePlan(id, form) === ultimatePlan(id, form - 1))) continue;
    held++;
    const spec = ultimateSpec(id, form), o = { x: 0, y: 0, z: 0 };
    for (const share of [0.25, 0.9]) for (let turn = 0; turn < 8; turn++) {
      const a = (turn / 8) * Math.PI * 2, d = spec.range * share;
      const view = new UltimateView(canvas, new THREE.Scene());
      view.start(spec, true, 118, () => 0);
      view.aimAt(Math.sin(a) * d, Math.cos(a) * d);
      view.frame(fight, o, 0.016);
      const cast = view.pick(o) as UltimateCast, name = `${id}:${form} ${share} ${turn}`;
      assert.ok(cast, name);
      view.hold(cast);
      view.cancel();
      let cam: THREE.PerspectiveCamera = fight, ms = 0;
      for (; ms < CHARGE.fullMs; ms += 50) {
        cam = view.holdFrame(fight, o, 0.05);
        if (ms > 450) assert.ok(inside(cam, 0, 0, 0.96), name + ' hero while holding');
      }
      const full = chargedSpec(spec, 1), to = heldTarget(o, cast.target, full)!;
      // A line runs on to its end; the place it was pointed at is what has to be seen.
      const seen = spec.full ? { x: Math.sin(a) * d, z: Math.cos(a) * d } : to;
      assert.ok(inside(cam, seen.x, seen.z, 1), name + ' target while holding');
      assert.ok(cam.position.y <= Math.max(22, spec.range * 1.45 + spec.radius), name + ' height ' + cam.position.y);
      // The strike itself starts where the held picture was: no jump of the look.
      const before = cam.quaternion.clone();
      view.follow({ ...cast, spec: full, target: { ...cast.target, x: to.x, z: to.z } });
      cam = view.followFrame(fight, 0.001);
      assert.ok(cam.quaternion.angleTo(before) < 0.05, name + ' jump ' + cam.quaternion.angleTo(before));
      for (let t = 0; t < full.windup; t += 0.02) cam = view.followFrame(fight, 0.02);
      assert.ok(inside(cam, seen.x, seen.z, 0.96), name + ' target at the blow');
      view.dispose();
    }
  }
  assert.ok(held >= 10, 'heroes that hold their ultimate: ' + held);
});

test('the keys walk where the shown picture says, however the hidden fight camera turns meanwhile', () => {
  const spec = ultimateSpec('zoro', 0), o = { x: 0, y: 0, z: 0 }, shown = new THREE.Vector3(), turned = fight.clone();
  for (let turn = 0; turn < 8; turn++) {
    const view = new UltimateView(canvas, new THREE.Scene());
    view.start(spec, true, 118, () => 0);
    view.aimAt(3, -5);
    const cam = view.frame(fight, o, 0.016);
    // The camera of the fight goes on turning behind the picture that is seen.
    turned.position.set(18 * Math.sin(turn), 18.6, 18 * Math.cos(turn));
    turned.lookAt(0, 0, 0);
    turned.updateMatrixWorld();
    cam.updateMatrixWorld();
    shown.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const [x, , z] = view.right, l = Math.hypot(x, z);
    assert.ok((x * shown.x + z * shown.z) / l > 0.999, `turn ${turn}`);
  }
});
