import * as THREE from 'three';
import { Sculpt } from '../minions/kit';

/** One modelled piece of scenery: painted vertices, ready to be stamped all over the map. */
export interface Design { n: number; pos: Float32Array; nor: Float32Array; soft: Float32Array; col: Float32Array; glow: Float32Array; sway: Float32Array; idx: ArrayLike<number>; inkIdx: ArrayLike<number> }

/** `sway`: how far the top moves in the wind, in metres. */
export function design(paint: (s: Sculpt) => void, sway = 0): Design {
  const s = new Sculpt();
  paint(s);
  const geo = s.build(), pos = geo.attributes.position.array as Float32Array, nor = geo.attributes.normal.array as Float32Array, n = pos.length / 3;
  // the ink outline needs normals that agree at corners, or every box shows gaps
  const soft = new Float32Array(n * 3), sum = new Map<string, number[]>(), keys: string[] = [];
  let top = 0.1;
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`;
    keys.push(k);
    const v = sum.get(k) ?? [0, 0, 0];
    v[0] += nor[i * 3]; v[1] += nor[i * 3 + 1]; v[2] += nor[i * 3 + 2];
    sum.set(k, v);
    top = Math.max(top, pos[i * 3 + 1]);
  }
  const bend = new Float32Array(n), ink = new Float32Array(n);
  let from = 0;
  for (const [count, strength] of s.inked) { ink.fill(strength, from, from + count); from += count; }
  for (let i = 0; i < n; i++) {
    const v = sum.get(keys[i])!, l = (Math.hypot(v[0], v[1], v[2]) || 1) / ink[i];
    soft[i * 3] = v[0] / l; soft[i * 3 + 1] = v[1] / l; soft[i * 3 + 2] = v[2] / l;
    bend[i] = sway * Math.max(0, pos[i * 3 + 1] / top) ** 2;
  }
  const out: Design = { n, pos: pos.slice(), nor: nor.slice(), soft, col: (geo.attributes.color.array as Float32Array).slice(), glow: (geo.attributes.aGlow.array as Float32Array).slice(), sway: bend, idx: geo.index!.array.slice(), inkIdx: [] };
  // what has no ink is left out of the outline altogether
  const lined: number[] = [];
  for (let i = 0; i < out.idx.length; i += 3) if (ink[out.idx[i]] > 0) lined.push(out.idx[i], out.idx[i + 1], out.idx[i + 2]);
  out.inkIdx = lined;
  geo.dispose();
  return out;
}

export interface SceneryMaterials { body: THREE.MeshToonMaterial; ink: THREE.ShaderMaterial }

const WIND = /* glsl */ `vec2 windAt(vec3 w) { return vec2(sin(uTime * 1.5 + w.x * 0.21 + w.z * 0.13), cos(uTime * 1.15 + w.x * 0.11 - w.z * 0.19) * 0.6); }`;

export function sceneryMaterials(gradientMap: THREE.Texture, ink: number, time: { value: number }): SceneryMaterials {
  const body = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
  body.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = `attribute vec2 aFx;\nuniform float uTime;\nvarying float vGlow;\n${WIND}\n${sh.vertexShader}`
      .replace('#include <color_vertex>', 'vColor = vec4(color.rgb * color.rgb, 1.0);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aFx.x;\ntransformed.xz += windAt(transformed) * aFx.y;');
    sh.fragmentShader = `varying float vGlow;\n${sh.fragmentShader}`
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (vGlow * 1.3 + 0.05);')
      .replace('#include <opaque_fragment>', `
        vec3 worldN = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        float upLight = smoothstep(-0.55, 0.85, worldN.y), edgeLight = 1.0 - abs(dot(normal, normalize(vViewPosition)));
        outgoingLight *= mix(mix(vec3(0.68, 0.76, 0.9), vec3(1.08, 1.055, 1.0), upLight), vec3(1.0), min(vGlow, 1.0));
        outgoingLight += vec3(0.16, 0.22, 0.27) * edgeLight * edgeLight * (0.25 + upLight) * (1.0 - min(vGlow, 1.0));
        #include <opaque_fragment>`);
  };
  body.customProgramCacheKey = () => 'moba-scenery';
  const outline = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(ink) }, uTime: time },
    vertexShader: `attribute vec3 aSoft;\nattribute vec2 aFx;\nuniform float uTime;\n${WIND}
      void main() {
        vec3 p = position;
        p.xz += windAt(p) * aFx.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + aSoft * 0.042, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor;\nvoid main() { gl_FragColor = vec4(uColor, 1.0); }',
    side: THREE.BackSide,
  });
  return { body, ink: outline };
}

interface Stamp { d: Design; m: THREE.Matrix4; tint: number; bend?: Bend }
/** Wraps a straight piece around an arc: metres along the wall become an angle. */
export interface Bend { x: number; y: number; z: number; radius: number; angle: number }

/** Collects stamped pieces and bakes them into one mesh per map cell, so whatever is off screen costs nothing. */
export class StampField {
  private readonly cells = new Map<string, Stamp[]>();
  constructor(private readonly size = 40) {}

  put(d: Design, x: number, y: number, z: number, rotY = 0, scale: number | readonly [number, number, number] = 1, tint = 1) {
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY), s);
    this.push(x, z, { d, m, tint });
  }

  putBent(d: Design, bend: Bend, along: number, scale: readonly [number, number, number], tint = 1) {
    const m = new THREE.Matrix4().makeScale(...scale).setPosition(along, 0, 0);
    this.push(bend.x, bend.z, { d, m, tint, bend });
  }

  private push(x: number, z: number, s: Stamp) {
    const key = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`;
    const list = this.cells.get(key);
    if (list) list.push(s); else this.cells.set(key, [s]);
  }

  bake(mats: SceneryMaterials, name: string): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const list of this.cells.values()) {
      let n = 0, t = 0, u = 0;
      for (const { d } of list) { n += d.n; t += d.idx.length; u += d.inkIdx.length; }
      const order = (size: number) => (n > 65535 ? new Uint32Array(size) : new Uint16Array(size));
      const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), soft = new Int8Array(n * 4), col = new Uint8Array(n * 4), fx = new Float32Array(n * 2), idx = order(t), lines = order(u);
      let v = 0, q = 0, w0 = 0;
      for (const { d, m, tint, bend } of list) {
        const e = m.elements, flat = [e[0], e[2], e[4], e[6], e[8], e[10], e[5]];
        // columns of the turned and scaled frame; normals need the inverse scale
        const lx = Math.hypot(e[0], e[1], e[2]) ** 2, ly = e[5] ** 2, lz = Math.hypot(e[8], e[9], e[10]) ** 2;
        for (let i = 0; i < d.n; i++) {
          const a = i * 3, x = d.pos[a], y = d.pos[a + 1], z = d.pos[a + 2], o = (v + i) * 3, w = (v + i) * 4;
          let px = flat[0] * x + flat[4] * z + e[12], pz = flat[1] * x + flat[5] * z + e[14], ca = 1, sa = 0;
          const py = flat[6] * y + e[13];
          if (bend) {
            const ang = bend.angle + px / bend.radius, r = bend.radius + pz;
            // along the arc the wall's front looks outwards
            ca = Math.cos(ang); sa = Math.sin(ang);
            px = bend.x + ca * r; pz = bend.z + sa * r;
            pos[o + 1] = bend.y + py;
          } else pos[o + 1] = py;
          pos[o] = px; pos[o + 2] = pz;
          for (const [from, to] of [[d.nor, nor], [d.soft, soft]] as const) {
            const nx = from[a] / lx, ny = from[a + 1] / ly, nz = from[a + 2] / lz;
            let wx = flat[0] * nx + flat[4] * nz, wz = flat[1] * nx + flat[5] * nz;
            const wy = flat[6] * ny;
            if (bend) { const tx = -sa * wx + ca * wz, tz = ca * wx + sa * wz; wx = tx; wz = tz; }
            const l = (127 * (from === d.soft ? Math.min(1, Math.hypot(from[a], from[a + 1], from[a + 2])) : 1)) / (Math.hypot(wx, wy, wz) || 1);
            to[w] = wx * l; to[w + 1] = wy * l; to[w + 2] = wz * l;
          }
          for (let k = 0; k < 3; k++) col[w + k] = Math.min(255, Math.sqrt(Math.max(0, d.col[a + k] * tint)) * 255);
          col[w + 3] = 255;
          fx[(v + i) * 2] = d.glow[i];
          fx[(v + i) * 2 + 1] = d.sway[i];
        }
        // bending turns left and right around, so the corners change order
        for (let i = 0; i < d.idx.length; i += 3) {
          idx[q++] = v + d.idx[i];
          idx[q++] = v + d.idx[i + (bend ? 2 : 1)];
          idx[q++] = v + d.idx[i + (bend ? 1 : 2)];
        }
        for (let i = 0; i < d.inkIdx.length; i += 3) {
          lines[w0++] = v + d.inkIdx[i];
          lines[w0++] = v + d.inkIdx[i + (bend ? 2 : 1)];
          lines[w0++] = v + d.inkIdx[i + (bend ? 1 : 2)];
        }
        v += d.n;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      geo.setAttribute('aSoft', new THREE.BufferAttribute(soft, 4, true));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
      geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 2));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const outline = new THREE.BufferGeometry();
      for (const key of ['position', 'aSoft', 'aFx']) outline.setAttribute(key, geo.attributes[key]);
      outline.setIndex(new THREE.BufferAttribute(lines, 1));
      outline.boundingSphere = geo.boundingSphere;
      for (const [mat, shape] of [[mats.body, geo], [mats.ink, outline]] as const) {
        if (shape === outline && !u) continue;
        const mesh = new THREE.Mesh(shape, mat);
        mesh.name = `${name}${mat === mats.ink ? 'Ink' : ''}`;
        // already one mesh per cell: the scenery batcher must leave it alone
        mesh.userData.staticBatch = true;
        mesh.matrixAutoUpdate = false;
        out.push(mesh);
      }
    }
    this.cells.clear();
    return out;
  }
}
