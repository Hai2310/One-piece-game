import * as THREE from 'three';

/**
 * A fist hardened by Haki: blocks of black steel with cut edges instead of flesh. Knuckles face +Z, the wrist ends at about z = -0.3; at
 * scale 1 it is half a metre broad. The sides have `uv.x` -4 and their light by `uv.y`, the cut edges -3: see `inked`.
 */
let made: THREE.BufferGeometry | undefined;

const at: number[] = [], facing: number[] = [], uv: number[] = [];
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
const lie = new THREE.Matrix4(), way = new THREE.Euler();

/** One block round (x, y, z), `w` × `h` × `d` large, its edges cut by `cut`. `thin` narrows its back end. */
function block(x: number, y: number, z: number, w: number, h: number, d: number, cut: number, o: { rx?: number; ry?: number; rz?: number; thin?: number } = {}): void {
  const half = [w / 2, h / 2, d / 2], mid = [x, y, z];
  lie.makeRotationFromEuler(way.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
  /** The corner with these signs, on the side that looks along `axis`. */
  const corner = (axis: number, s: number[], out: THREE.Vector3) => {
    const v = [0, 1, 2].map((i) => s[i] * (half[i] - (i === axis ? 0 : cut))), k = o.thin && v[2] < 0 ? 1 - o.thin : 1;
    return out.set(v[0] * k, v[1] * k, v[2]).applyMatrix4(lie).add(m.set(mid[0], mid[1], mid[2]));
  };
  const face = (points: THREE.Vector3[], edge: boolean, shine: number[]) => {
    a.subVectors(points[1], points[0]);
    b.subVectors(points[2], points[0]);
    n.crossVectors(a, b).normalize();
    c.set(mid[0], mid[1], mid[2]);
    const flip = n.dot(a.copy(points[0]).sub(c)) < 0;
    if (flip) n.negate();
    for (let i = 1; i < points.length - 1; i++) for (const j of flip ? [0, i + 1, i] : [0, i, i + 1]) {
      const v = points[j];
      at.push(v.x, v.y, v.z);
      facing.push(n.x, n.y, n.z);
      uv.push(edge ? -3 : -4, shine[j]);
    }
  };
  const V = () => new THREE.Vector3();
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    for (const s of [-1, 1]) {
      const sign = (p: number, q: number) => { const r = [0, 0, 0]; r[i] = s; r[j] = p; r[k] = q; return r; };
      face([corner(i, sign(-1, -1), V()), corner(i, sign(1, -1), V()), corner(i, sign(1, 1), V()), corner(i, sign(-1, 1), V())], false, [0, 0.55, 1, 0.45]);
      // The cut edge between the sides `i` and `j`.
      for (const t of [-1, 1]) {
        const r = (q: number) => { const e = [0, 0, 0]; e[i] = s; e[j] = t; e[k] = q; return e; };
        face([corner(i, r(-1), V()), corner(i, r(1), V()), corner(j, r(1), V()), corner(j, r(-1), V())], true, [0, 0, 0, 0]);
      }
    }
  }
  for (const p of [-1, 1]) for (const q of [-1, 1]) for (const r of [-1, 1]) face([0, 1, 2].map((i) => corner(i, [p, q, r], V())), true, [0, 0, 0]);
}

export function hardFist(): THREE.BufferGeometry {
  if (made) return made;
  at.length = facing.length = uv.length = 0;
  // Wrist, palm and the plate on the back of the hand.
  block(0, 0, -0.27, 0.36, 0.34, 0.14, 0.035);
  block(0, 0, -0.05, 0.52, 0.44, 0.36, 0.055, { thin: 0.12 });
  block(0, 0.215, -0.04, 0.4, 0.09, 0.27, 0.03);
  // Four fingers: the first joint straight ahead, the second folded down before the palm.
  for (let i = 0; i < 4; i++) {
    const x = -0.198 + i * 0.132, out = [0, 0.035, 0.03, -0.01][i];
    block(x, 0.1, 0.2 + out, 0.122, 0.2, 0.2, 0.026);
    block(x, -0.105, 0.17 + out, 0.118, 0.19, 0.18, 0.024);
  }
  // The thumb lies across them.
  block(-0.07, -0.15, 0.3, 0.33, 0.115, 0.11, 0.028, { rz: 0.2, ry: 0.1 });
  block(-0.255, -0.09, 0.15, 0.1, 0.15, 0.28, 0.026, { ry: 0.12 });
  made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(facing, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.computeBoundingBox();
  made.computeBoundingSphere();
  return made;
}
