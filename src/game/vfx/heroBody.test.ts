import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { frozenBody, heroBody } from './heroBody';
import { HeroDoubles } from './heroDoubles';

/** Two bones, two skinned parts with a skeleton object each, and a sword in the hand. */
function hero() {
  const root = new THREE.Group(), hip = new THREE.Bone(), hand = new THREE.Bone();
  root.add(hip); hip.add(hand); hand.position.y = 2;
  root.position.set(5, 0, -3); root.scale.setScalar(1.5); root.updateMatrixWorld(true);
  const part = (seed: number, material: THREE.Material = new THREE.MeshStandardMaterial()) => {
    const g = new THREE.BoxGeometry(1, 2, 1), k = g.attributes.position.count, share = Array.from({ length: k }, (_, i) => ((i * 37 + seed) % 256) / 255);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(share.flatMap(() => [0, 1, 0, 0]), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(share.flatMap((w) => [w, 1 - w, 0, 0]), 4));
    const m = new THREE.SkinnedMesh(g, material);
    root.add(m); m.updateMatrixWorld(true);
    m.bind(new THREE.Skeleton([hip, hand]));
    return m;
  };
  const coat = part(3), hat = part(90), sword = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), new THREE.MeshToonMaterial());
  const aura = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }));
  hand.add(sword); root.add(aura);
  // A step to the side and a raised arm.
  root.position.x = 9; hip.rotation.y = 0.7; hand.rotation.z = 1.1; hand.scale.y = 1.4;
  root.updateMatrixWorld(true);
  for (const m of [coat, hat]) m.skeleton.update();
  return { root, coat, hat, sword, hip, hand };
}

test('all parts of a hero become one body that stands exactly where they stand', () => {
  const { root, coat, hat, sword } = hero(), body = heroBody(root)!;
  assert.equal(body.bones.length, 3, 'two bones and the sword, however many skeletons there are');
  const mesh = frozenBody(body, new THREE.MeshBasicMaterial()), at = new THREE.Vector3(), want = new THREE.Vector3();
  let i = 0;
  for (const part of [sword, coat, hat]) {
    const p = part.geometry.attributes.position;
    for (let k = 0; k < p.count; k++, i++) {
      want.fromBufferAttribute(p, k);
      if ((part as THREE.SkinnedMesh).isSkinnedMesh) (part as THREE.SkinnedMesh).applyBoneTransform(k, want);
      want.applyMatrix4(part.matrixWorld);
      mesh.applyBoneTransform(i, at.fromBufferAttribute(body.geometry.attributes.position, i));
      assert.ok(at.distanceTo(want) < 0.02, `corner ${i}: ${at.toArray()} is not ${want.toArray()}`);
    }
  }
  assert.equal(i, body.geometry.attributes.position.count);
});

test('the body is built once for each dress, and a copy never moves again', () => {
  const { root, hat, hand } = hero(), dressed = heroBody(root)!;
  assert.equal(heroBody(root), dressed);
  hat.visible = false;
  assert.notEqual(heroBody(root), dressed);
  hat.visible = true;
  assert.equal(heroBody(root), dressed);
  const copy = frozenBody(dressed, new THREE.MeshBasicMaterial()), before = [...copy.skeleton.boneMatrices!];
  hand.rotation.x = 2; root.updateMatrixWorld(true);
  copy.skeleton.update();
  assert.deepEqual([...copy.skeleton.boneMatrices!], before);
});

test('a double is one draw call, stands where it was told to and goes away', () => {
  const { root } = hero(), doubles = new HeroDoubles(), shown = () => doubles.group.children.filter((o) => o.visible);
  assert.equal(doubles.group.children.length, 1, 'a hidden scrap to warm up with');
  assert.equal(shown().length, 0);
  doubles.leave(root, 0xff0000, 0xffffff, 0.3);
  doubles.leave(root, 0xff0000, 0xffffff, 1, true, { x: 2, z: 4 });
  assert.equal(shown().length, 2);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(shown()[1].matrixWorld).toArray(), [2 - root.position.x, 0, 4 - root.position.z]);
  doubles.update(0.5);
  assert.equal(shown().length, 1);
  for (let i = 0; i < 20; i++) doubles.leave(root, 0, 0, 1);
  assert.ok(shown().length <= 9);
  doubles.clear();
  assert.equal(shown().length, 0);
});
