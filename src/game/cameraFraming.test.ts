import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CameraRig } from './CameraRig';
import { ARENA_RADIUS, WIDE_ARENA_SCALE, getActiveArenaRadius, setActiveArenaRadius } from './combatRules';

const SCREENS: Array<[string, number]> = [
  ['PC', 1366 / 768],
  ['phone held sideways', 844 / 390],
  ['tablet', 768 / 1024],
  ['phone held upright', 390 / 844],
];

function frame(aspect: number, wide: boolean, meters: number, degrees: number, shared = false) {
  const before = getActiveArenaRadius();
  setActiveArenaRadius(ARENA_RADIUS * (wide ? WIDE_ARENA_SCALE : 1));
  try {
    const rig = new CameraRig(aspect);
    rig.setWideArenaMode(wide);
    rig.setSharedScreen(shared);
    const a = (degrees * Math.PI) / 180;
    const mine = new THREE.Vector3((Math.cos(a) * meters) / 2, 0, (Math.sin(a) * meters) / 2);
    const other = mine.clone().multiplyScalar(-1);
    // dt = 1 puts the camera where it wants to be at once
    for (let i = 0; i < 3; i++) rig.updateCombat(1, mine.clone(), other.clone(), false);
    rig.camera.updateMatrixWorld(true);
    const at = (p: THREE.Vector3, y: number) => new THREE.Vector3(p.x, p.y + y, p.z).project(rig.camera);
    return { mine: at(mine, 1.2), other: at(other, 1.2), tall: (at(mine, 2.2).y - at(mine, 0).y) / 2 };
  } finally {
    setActiveArenaRadius(before);
  }
}

test("the player's own hero stays inside the picture on every screen, however far away the enemy is", () => {
  for (const [name, aspect] of SCREENS)
    for (const wide of [false, true])
      for (const meters of [3, 6, 10, 14, 18, 22, 30, 40])
        for (let degrees = 0; degrees < 360; degrees += 30) {
          const { mine } = frame(aspect, wide, meters, degrees);
          const where = `${name}, ${wide ? 'wide map' : 'duel arena'}, ${meters} m, ${degrees}°: ${mine.x.toFixed(2)} ${mine.y.toFixed(2)}`;
          assert.ok(Math.abs(mine.x) <= 0.72, where);
          assert.ok(mine.y >= -0.56 && mine.y <= 0.6, where);
        }
});

test('on the wide maps the own hero does not shrink to a dot when the enemy is far away', () => {
  for (const [name, aspect] of SCREENS)
    for (const meters of [30, 40, 55])
      for (let degrees = 0; degrees < 360; degrees += 45) {
        const { tall } = frame(aspect, true, meters, degrees);
        assert.ok(tall > 0.055, `${name}, ${meters} m, ${degrees}°: ${(tall * 100).toFixed(1)} % of the height`);
      }
});

test('in a close fight both fighters are in the picture', () => {
  for (const [name, aspect] of SCREENS)
    for (const meters of [3, 6, 9])
      for (let degrees = 0; degrees < 360; degrees += 30) {
        const { mine, other } = frame(aspect, true, meters, degrees);
        assert.ok(Math.abs(mine.x) < 0.85 && Math.abs(other.x) < 0.85, `${name}, ${meters} m, ${degrees}°`);
      }
});

test('two people on one screen are framed alike', () => {
  for (const meters of [18, 30]) {
    const { mine, other } = frame(1366 / 768, true, meters, 0, true);
    assert.ok(Math.abs(mine.x + other.x) < 0.02, `${meters} m: ${mine.x.toFixed(2)} ${other.x.toFixed(2)}`);
  }
});
