import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MIXED_SKILLS, MOUSE_SKILLS, mouseVisualState, mouseVisuals, ownsMixed } from '../../shared/mouseCombos';
import { getCharactersData } from './specsLoader';
import { GatlingStormPool } from './ElasticLimbRenderer';
import { HeroMoves } from './vfx/anime/heroMoves';
import { SKY_RAIN } from '../../shared/skyRain';

test('all 252 combos round-trip with their own relay code, sequence and purchase tier', () => {
  const skills = [...MOUSE_SKILLS, ...MIXED_SKILLS];
  assert.equal(mouseVisuals.size, 252);
  assert.equal(new Set(skills.map(s => s.route.key)).size, 252);
  for (const { route, id } of skills) {
    assert.equal(mouseVisuals.get(mouseVisualState(route))?.id, id);
    if (route.family === undefined) continue;
    const tier = Math.max(2, route.left, route.right);
    assert.ok(ownsMixed(id, ['mixed_pack_' + tier]));
    assert.ok(!ownsMixed(id, ['mixed_pack_' + (tier - 1)]));
  }
});

test('every form draws both gestures for all seven combo families', () => {
  const moves = new HeroMoves();
  const at = { x: 0, y: 0, z: 0 }, hand = { x: .5, y: 1.55, z: .7 };
  const to = { x: 0, y: 1.4, z: 6 }, eye = { x: 5, y: 10, z: 10 };
  const routes = [...MOUSE_SKILLS, ...MIXED_SKILLS].filter(s => s.route.left === 6 && s.route.right === 6);
  assert.equal(routes.length, 7);
  try {
    for (const hero of getCharactersData().characters) for (const [form, f] of hero.forms.entries()) {
      for (const sub of f.subModes ?? ['boundman']) for (const { route } of routes) {
        for (const final of [false, true]) {
          moves.combo({ id: hero.id, form, snake: sub === 'snakeman', at, yaw: 0 }, to, hand, route, final, 1, 1);
          for (let i = 0; i < 9; i++) moves.update(.05, eye, false);
        }
        assert.ok(moves.group.children.some(o => o.visible), hero.id);
        moves.reset();
      }
    }
  } finally { moves.dispose(); }
});

test('36 descending fists stay inside the fixed world circle on a turned and scaled rig at 30 and 60 fps', () => {
  const storm = new GatlingStormPool();
  const center = new THREE.Vector3(-48, 0, 52);
  storm.group.position.set(-59, 0, 52);
  storm.group.rotation.y = Math.PI / 2;
  storm.group.scale.setScalar(1.28);
  try {
    for (const fps of [30, 60]) {
      let hits = 0, outside = 0;
      storm.startStorm({
        formTier: 3, formMode: 'snakeman', isAwakened: false, pattern: 'sky_rain',
        durationSec: SKY_RAIN.duration + SKY_RAIN.startup, reach: SKY_RAIN.range,
        onLand(p, dir) {
          const point = storm.group.localToWorld(p.clone());
          const d = Math.hypot(point.x - center.x, point.z - center.z);
          assert.ok(d <= SKY_RAIN.radius && dir.y < -.9);
          if (d > 4) outside++;
          hits++;
        },
      });
      for (let frame = 0; frame < fps * 2; frame++) {
        storm.aimRain(center, SKY_RAIN.radius);
        storm.update(1 / fps, frame / fps);
      }
      assert.equal(hits, 36);
      assert.equal(outside, 12);
    }
  } finally { storm.dispose(); }
});
