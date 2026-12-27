import * as THREE from 'three';
import { isBodyMesh } from '../heroGhost';

/**
 * A hero in one piece. Models come in up to a hundred parts, each with a skeleton of its own that holds the same bones.
 * A plain shape of the hero needs neither their pictures nor their order, so it is drawn as one body with one skeleton.
 */
export interface HeroBody {
  key: string;
  geometry: THREE.BufferGeometry;
  /** Bones, and whole parts that hang on one. */
  bones: THREE.Object3D[];
  inverses: THREE.Matrix4[];
}

const KEPT = 3;
const bodies = new WeakMap<THREE.Object3D, HeroBody[]>();
const parts: THREE.Mesh[] = [];
const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), I = new THREE.Matrix4();
const { round, max, min } = Math;

/** The hero as it is dressed now. Kept for the next time. */
export function heroBody(root: THREE.Object3D): HeroBody | null {
  parts.length = 0;
  root.traverseVisible((o) => { if (isBodyMesh(o)) parts.push(o); });
  if (!parts.length) return null;
  const key = parts.map((m) => `${m.id}.${m.geometry.id}`).join();
  let kept = bodies.get(root);
  if (!kept) bodies.set(root, kept = []);
  const at = kept.findIndex((b) => b.key === key);
  const body = at < 0 ? build(parts, key) : kept.splice(at, 1)[0];
  kept.unshift(body);
  while (kept.length > KEPT) kept.pop()!.geometry.dispose();
  parts.length = 0;
  return body;
}

function build(meshes: readonly THREE.Mesh[], key: string): HeroBody {
  const bones: THREE.Object3D[] = [], inverses: THREE.Matrix4[] = [], known = new Map<THREE.Object3D, number[]>();
  const joint = (bone: THREE.Object3D, inverse: THREE.Matrix4): number => {
    let list = known.get(bone);
    if (!list) known.set(bone, list = []);
    for (const i of list) if (inverses[i].elements.every((e, k) => Math.abs(e - inverse.elements[k]) < 1e-4)) return i;
    list.push(bones.length);
    bones.push(bone);
    inverses.push(inverse.clone());
    return bones.length - 1;
  };
  let count = 0, corners = 0;
  for (const m of meshes) { const g = m.geometry, c = g.attributes.position.count; count += c; corners += g.index?.count ?? c; }
  const position = new Float32Array(count * 3), normal = new Int8Array(count * 4), skinIndex = new Uint16Array(count * 4), skinWeight = new Uint8Array(count * 4);
  const index = new Uint32Array(corners);
  let at = 0, c = 0;
  for (const m of meshes) {
    const g = m.geometry, p = g.attributes.position, q = g.attributes.normal, s = m as THREE.SkinnedMesh;
    const joints = g.attributes.skinIndex, weights = g.attributes.skinWeight, skinned = !!(s.isSkinnedMesh && s.skeleton && joints && weights);
    const table = skinned ? s.skeleton.bones.map((b, i) => joint(b, s.skeleton.boneInverses[i])) : [joint(m, I)];
    const bind = skinned ? s.bindMatrix : I;
    nm.getNormalMatrix(bind);
    for (let i = 0; i < p.count; i++) {
      const o = at + i;
      v.fromBufferAttribute(p, i).applyMatrix4(bind).toArray(position, o * 3);
      n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
      normal[o * 4] = round(n.x * 127); normal[o * 4 + 1] = round(n.y * 127); normal[o * 4 + 2] = round(n.z * 127);
      if (skinned) {
        // Four shares of a whole; what rounding leaves over goes to the first.
        const b = round(weights.getY(i) * 255), d = round(weights.getZ(i) * 255), e = round(weights.getW(i) * 255);
        skinWeight[o * 4] = min(255, max(0, 255 - b - d - e)); skinWeight[o * 4 + 1] = b; skinWeight[o * 4 + 2] = d; skinWeight[o * 4 + 3] = e;
        skinIndex[o * 4] = table[joints.getX(i)] ?? 0; skinIndex[o * 4 + 1] = table[joints.getY(i)] ?? 0;
        skinIndex[o * 4 + 2] = table[joints.getZ(i)] ?? 0; skinIndex[o * 4 + 3] = table[joints.getW(i)] ?? 0;
      } else { skinIndex[o * 4] = table[0]; skinWeight[o * 4] = 255; }
    }
    const ix = g.index;
    if (ix) for (let i = 0; i < ix.count; i++) index[c++] = at + ix.getX(i);
    else for (let i = 0; i < p.count; i++) index[c++] = at + i;
    at += p.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  return { key, geometry, bones, inverses };
}

/** The hero just as it stands now, never to move again. */
export function frozenBody(body: HeroBody, material: THREE.Material): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(body.geometry, material), skeleton = new THREE.Skeleton(body.bones as THREE.Bone[], body.inverses);
  skeleton.update();
  skeleton.update = () => {};
  // Bound in the world: the bones alone say where it is.
  mesh.bind(skeleton, I);
  mesh.bindMatrixInverse.identity();
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.raycast = () => {};
  return mesh;
}
