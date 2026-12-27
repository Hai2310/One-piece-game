import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** How a part of a minion moves. The shader in `material.ts` turns each part around its own joint. */
export const LIMB = {
  body: 0, legL: 1, legR: 2, arm: 3, swing: 4, head: 5, cape: 6, wheel: 7, tentacle: 8, aim: 9, barrel: 10, hover: 11, key: 12,
} as const;

export type V3 = readonly [number, number, number];
export interface Put {
  at?: V3;
  rot?: V3;
  scale?: V3 | number;
  /** 0..1, shines by itself: eyes, runes, energy. */
  glow?: number;
  /** Brightness at the foot of the part; the painted light comes from above. */
  low?: number;
  /** Strength of the ink outline, for scenery only. Thin blades need none, or they turn black. */
  ink?: number;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const matrixOf = ({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Put, out = new THREE.Matrix4()) =>
  out.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), typeof scale === 'number' ? S.setScalar(scale) : S.set(...scale));

/** Models one minion out of simple shapes, painted per vertex and merged into a single geometry. */
export class Sculpt {
  private readonly parts: THREE.BufferGeometry[] = [];
  /** Vertex count and ink strength of every part, in order. */
  readonly inked: Array<readonly [number, number]> = [];
  private limb = 0;
  private pivot: V3 = [0, 0, 0];
  private base = new THREE.Matrix4();

  /** The parts that follow belong to this limb and turn around this joint. */
  on(limb: number, pivot: V3 = [0, 0, 0]): this {
    this.limb = limb;
    const p = new THREE.Vector3(...pivot).applyMatrix4(this.base);
    this.pivot = [p.x, p.y, p.z];
    return this;
  }

  /** Everything drawn inside is moved together. */
  group(put: Put, draw: () => void): this {
    const outer = this.base;
    this.base = outer.clone().multiply(matrixOf(put));
    draw();
    this.base = outer;
    return this;
  }

  add(geo: THREE.BufferGeometry, hex: number, put: Put = {}): this {
    geo.applyMatrix4(M.multiplyMatrices(this.base, matrixOf(put)));
    geo.deleteAttribute('uv');
    const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    const tall = Math.max(max.y - min.y, 0.05), low = put.low ?? 0.66, glow = put.glow ?? 0;
    const c = new THREE.Color(hex), col = new Float32Array(n * 3), limb = new Float32Array(n * 4), shine = new Float32Array(n).fill(glow);
    for (let i = 0; i < n; i++) {
      const t = (pos.getY(i) - min.y) / tall;
      const lit = glow ? 1 : (low + (1.08 - low) * t) * (1 + 0.1 * nor.getY(i));
      // shadows lean to violet, like painted cel art
      const cool = Math.max(0, 1 - lit) * 0.09;
      col[i * 3] = c.r * lit + cool * 0.5;
      col[i * 3 + 1] = c.g * lit + cool * 0.32;
      col[i * 3 + 2] = c.b * lit + cool;
      limb.set([this.pivot[0], this.pivot[1], this.pivot[2], this.limb], i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aLimb', new THREE.BufferAttribute(limb, 4));
    geo.setAttribute('aGlow', new THREE.BufferAttribute(shine, 1));
    this.parts.push(geo);
    this.inked.push([n, put.ink ?? 1]);
    return this;
  }

  box(w: number, h: number, d: number, hex: number, put?: Put) { return this.add(new THREE.BoxGeometry(w, h, d), hex, put); }
  cyl(top: number, foot: number, h: number, hex: number, put?: Put, sides = 9) { return this.add(new THREE.CylinderGeometry(top, foot, h, sides), hex, put); }
  cone(r: number, h: number, hex: number, put?: Put, sides = 8) { return this.add(new THREE.ConeGeometry(r, h, sides), hex, put); }
  ball(r: number, hex: number, put?: Put, detail = 9) { return this.add(new THREE.SphereGeometry(r, detail, Math.max(4, Math.round(detail * 0.7))), hex, put); }
  /** Upper part of a ball: caps and domes. `cut` 0..1 is how far down it reaches. */
  dome(r: number, cut: number, hex: number, put?: Put, detail = 12) { return this.add(new THREE.SphereGeometry(r, detail, 6, 0, Math.PI * 2, 0, Math.PI * cut), hex, put); }
  ring(r: number, thick: number, hex: number, put?: Put, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, thick, 5, arc > 4 ? 14 : 9, arc), hex, put); }
  /** Tapered rod between two points: arms, shafts, spokes. */
  bar(from: V3, to: V3, r0: number, r1: number, hex: number, put: Pick<Put, 'glow' | 'low' | 'ink'> = {}, sides = 7) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), long = d.length();
    const geo = new THREE.CylinderGeometry(r1, r0, long, sides).translate(0, long / 2, 0);
    geo.applyQuaternion(Q.setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z);
    return this.add(geo, hex, put);
  }
  /** Turned on a lathe: pairs of radius and height, bottom to top. */
  lathe(profile: ReadonlyArray<readonly [number, number]>, hex: number, put?: Put, sides = 12) {
    const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
    // the outside must be drawn upwards, or the surface faces inwards; measured round to the axis, so a waist does not count as one
    const round = [...pts, new THREE.Vector2(0, pts[pts.length - 1].y), new THREE.Vector2(0, pts[0].y)];
    if (THREE.ShapeUtils.area(round) < 0) pts.reverse();
    return this.add(new THREE.LatheGeometry(pts, sides), hex, put);
  }
  /** Tapered tube through points: horns, tails, tentacles, plumes. */
  horn(points: readonly V3[], r0: number, r1: number, hex: number, put?: Put, sides = 6) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const steps = Math.max(4, points.length * 2), geo = new THREE.TubeGeometry(curve, steps, 1, sides, false), pos = geo.attributes.position, at = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      curve.getPointAt(i / steps, at);
      const r = r0 + (r1 - r0) * (i / steps);
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        pos.setXYZ(k, at.x + (pos.getX(k) - at.x) * r, at.y + (pos.getY(k) - at.y) * r, at.z + (pos.getZ(k) - at.z) * r);
      }
    }
    geo.computeVertexNormals();
    return this.add(geo, hex, put);
  }
  /** Flat shape with a little thickness: blades, crests, emblems. Drawn in x/y, facing z. */
  plate(outline: ReadonlyArray<readonly [number, number]>, thick: number, hex: number, put?: Put) {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
    geo.translate(0, 0, -thick / 2);
    return this.add(geo, hex, put);
  }
  /** Box with soft edges: cloth, boots, fur. */
  soft(w: number, h: number, d: number, hex: number, put?: Put, detail = 10) {
    const geo = new THREE.SphereGeometry(1, detail, 7), pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = Math.pow(Math.abs(x) ** 3.4 + Math.abs(y) ** 3.4 + Math.abs(z) ** 3.4, -1 / 3.4);
      pos.setXYZ(i, (x * k * w) / 2, (y * k * h) / 2, (z * k * d) / 2);
    }
    geo.computeVertexNormals();
    return this.add(geo, hex, put);
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false)!;
    for (const p of this.parts) p.dispose();
    this.parts.length = 0;
    merged.computeBoundingSphere();
    return merged;
  }
}
