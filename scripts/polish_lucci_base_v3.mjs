// Lucci CP0 base — v3 polish, applied straight onto the shipped GLB (keeps rig, joints, clips untouched).
//   + long wavy black hair cascading over the popped collar down the cape (key-art look; was hidden by collar)
//   + gold fringed epaulettes on both coat shoulders (key art)
//   + Hattori: white plumage, soft coral beak, light wing bars (key art)
// Usage: node scripts/polish_lucci_base_v3.mjs <in.glb> <out.glb>
// Needs @gltf-transform/core|extensions + draco3dgltf (resolved via NODE_PATH).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const [IN, OUT] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const doc = await io.read(IN);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];
const byName = (n) => root.listNodes().find((x) => x.getName() === n);
const matByName = (n) => root.listMaterials().find((m) => m.getName() === n);

// ---------- source vertex clouds (bind pose, glTF: +Y up, +Z front) ----------
function cloud(nodeNames) {
  const pts = [];
  for (const nn of nodeNames) {
    const node = byName(nn);
    if (!node) continue;
    for (const prim of node.getMesh().listPrimitives()) {
      const P = prim.getAttribute('POSITION').getArray();
      const J = prim.getAttribute('JOINTS_0').getArray();
      const W = prim.getAttribute('WEIGHTS_0').getArray();
      for (let i = 0; i < P.length / 3; i++) {
        pts.push({ p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], j: [J[i * 4], J[i * 4 + 1], J[i * 4 + 2], J[i * 4 + 3]], w: [W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]] });
      }
    }
  }
  return pts;
}
const hairSrc = cloud(['Lucci_WavyHair']);
const capeSrc = cloud(['Lucci_CP0_Coat', 'Lucci_CP0_Collar', 'Lucci_CP0_DrapedSleeves']);
const bodySrc = cloud(['Lucci_SuitBody', 'Lucci_CP0_Coat']); // no popped collar: it would lift the epaulettes to ear height
const refJoints = byName('Lucci_WavyHair').getMesh().listPrimitives()[0].getAttribute('JOINTS_0');

const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
function nearest(src, p) {
  let best = null, bd = 1e9;
  for (const s of src) { const d = d2(s.p, p); if (d < bd) { bd = d; best = s; } }
  return best;
}
function wmap(s) { const m = new Map(); s.j.forEach((j, k) => { if (s.w[k] > 0) m.set(j, (m.get(j) || 0) + s.w[k]); }); return m; }
function blend(a, b, t) {
  const m = new Map();
  for (const [j, w] of a) m.set(j, (m.get(j) || 0) + w * (1 - t));
  for (const [j, w] of b) m.set(j, (m.get(j) || 0) + w * t);
  const top = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const sum = top.reduce((s, e) => s + e[1], 0) || 1;
  while (top.length < 4) top.push([0, 0]);
  return { j: top.map((e) => e[0]), w: top.map((e) => e[1] / sum) };
}
// back-most cape surface near (x,y): hair must lie outside it
function capeBackZ(x, y, r = 0.035) {
  let z = Infinity;
  for (const s of capeSrc) if (Math.abs(s.p[0] - x) < r && Math.abs(s.p[1] - y) < r) z = Math.min(z, s.p[2]);
  return z;
}
function topY(x, z, r = 0.03) {
  let y = -Infinity;
  for (const s of bodySrc) if (Math.abs(s.p[0] - x) < r && Math.abs(s.p[2] - z) < r) y = Math.max(y, s.p[1]);
  return y;
}

// ---------- tiny mesh builder ----------
class MeshBuf {
  constructor() { this.P = []; this.N = []; this.UV = []; this.J = []; this.W = []; this.I = []; }
  v(p, n, uv, sk) { this.P.push(...p); this.N.push(...n); this.UV.push(...uv); this.J.push(...sk.j); this.W.push(...sk.w); return this.P.length / 3 - 1; }
  tri(a, b, c) { this.I.push(a, b, c); }
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
function catmull(ctrl, per = 6) {
  const out = [];
  const P = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((c) => 0.5 * (2 * P[i][c] + (-P[i - 1][c] + P[i + 1][c]) * t + (2 * P[i - 1][c] - 5 * P[i][c] + 4 * P[i + 1][c] - P[i + 2][c]) * t2 + (-P[i - 1][c] + 3 * P[i][c] - 3 * P[i + 1][c] + P[i + 2][c]) * t3)));
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}
// elliptic tube along a path; face = preferred broad-face normal; skinFn(t, p) -> {j,w}
function tube(mb, path, widthFn, thickFn, face, skinFn, segs = 8, uvU = [0, 1]) {
  const n = path.length, rings = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const T = norm(add(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)], -1));
    const B = norm(cross(T, face));
    const Nn = norm(cross(B, T));
    const w = widthFn(t), th = thickFn(t);
    const sk = skinFn(t, path[i]);
    const ring = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const p = add(add(path[i], B, w * ca), Nn, th * sa);
      const nn = norm(add(B.map((v) => v * ca / Math.max(w, 1e-4)), Nn.map((v) => v * sa / Math.max(th, 1e-4))));
      ring.push(mb.v(p, nn, [uvU[0] + (uvU[1] - uvU[0]) * (s / segs), t], sk));
    }
    rings.push(ring);
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < segs; s++) {
    const a = rings[i][s], b = rings[i][(s + 1) % segs], c = rings[i + 1][s], d = rings[i + 1][(s + 1) % segs];
    mb.tri(a, c, b); mb.tri(b, c, d);
  }
  // caps
  const c0 = mb.v(path[0], norm(add(path[0], path[1], -1)), [0.5, 0], skinFn(0, path[0]));
  const c1 = mb.v(path[n - 1], norm(add(path[n - 1], path[n - 2], -1)), [0.5, 1], skinFn(1, path[n - 1]));
  for (let s = 0; s < segs; s++) { mb.tri(c0, rings[0][s], rings[0][(s + 1) % segs]); mb.tri(c1, rings[n - 1][(s + 1) % segs], rings[n - 1][s]); }
}
function ellipsoid(mb, c, r, skinFn, su = 14, sv = 8) {
  const idx = [];
  for (let i = 0; i <= sv; i++) {
    const v = i / sv, ph = v * Math.PI, row = [];
    for (let j = 0; j <= su; j++) {
      const u = j / su, th = u * Math.PI * 2;
      const nrm = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const p = [c[0] + r[0] * nrm[0], c[1] + r[1] * nrm[1], c[2] + r[2] * nrm[2]];
      row.push(mb.v(p, norm([nrm[0] / r[0], nrm[1] / r[1], nrm[2] / r[2]]), [u, v], skinFn(p)));
    }
    idx.push(row);
  }
  for (let i = 0; i < sv; i++) for (let j = 0; j < su; j++) {
    const a = idx[i][j], b = idx[i][j + 1], cc = idx[i + 1][j], d = idx[i + 1][j + 1];
    mb.tri(a, b, cc); mb.tri(b, d, cc);
  }
}

// ---------- 1. long wavy back hair ----------
const hairMb = new MeshBuf();
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const layers = [
  { n: 13, spread: 0.118, zOut: 0.0, len: [1.17, 1.32], w: 0.062 },
  { n: 9, spread: 0.10, zOut: 0.014, len: [1.22, 1.37], w: 0.055 },
  { n: 6, spread: 0.085, zOut: 0.026, len: [1.28, 1.42], w: 0.048 },
];
for (const L of layers) {
  for (let i = 0; i < L.n; i++) {
    const s = (i / (L.n - 1)) * 2 - 1 + (rnd() - 0.5) * 0.08;
    const x0 = s * L.spread;
    const as = Math.abs(s);
    const tipY = L.len[0] + (L.len[1] - L.len[0]) * as * as + (rnd() - 0.5) * 0.03;
    const ph = rnd() * Math.PI * 2;
    const ctrl = [
      [x0 * 0.9, 1.865 - 0.03 * as, -0.105],
      [x0 * 1.06, 1.805, -0.195],
      [x0 * 1.14, 1.748, -0.252 - L.zOut],
      [x0 * 1.24, 1.66, -0.272 - L.zOut],
      [x0 * 1.31, (1.66 + tipY) / 2 + 0.02, -0.282 - L.zOut],
      [x0 * 1.36 + Math.sign(s || 1) * 0.022, tipY, -0.29 - L.zOut],
    ];
    let path = catmull(ctrl, 5);
    // wave + keep outside the cape surface
    path = path.map((p, k) => {
      const t = k / (path.length - 1);
      const wave = 0.013 * Math.sin(t * Math.PI * 3.2 + ph) * Math.min(1, t * 2.2);
      const x = p[0] + wave, y = p[1];
      let z = p[2] - 0.006 * Math.cos(t * Math.PI * 3.2 + ph) * t;
      if (y < 1.76) { const cz = capeBackZ(x, y); if (cz < Infinity) z = Math.min(z, cz - 0.022 - L.zOut); }
      return [x, y, z];
    });
    const headW = wmap(nearest(hairSrc, path[0]));
    tube(hairMb, path,
      (t) => L.w * (1 - 0.92 * Math.pow(t, 2.2)) * (t < 0.06 ? 0.7 + 5 * t : 1),
      (t) => 0.0085 * (1 - 0.55 * t),
      [0, 0, -1],
      (t, p) => {
        if (t < 0.22) return blend(headW, headW, 0);
        const capeW = wmap(nearest(capeSrc, p));
        return blend(headW, capeW, Math.min(1, (t - 0.22) / 0.3));
      }, 8);
  }
}

// ---------- 2. gold fringed epaulettes (rigid on the clavicle: never stretches with the arm) ----------
const epMb = new MeshBuf();
const jointNames = byName('Lucci_WavyHair').getSkin().listJoints().map((j) => j.getName());
for (const side of [1, -1]) {
  const clav = jointNames.indexOf(side > 0 ? 'LArm_Clavicle_010' : 'RArm_Clavicle_015');
  const rigid = { j: [clav, 0, 0, 0], w: [1, 0, 0, 0] };
  const skinAt = () => rigid;
  const cx = side * 0.205, cz = -0.012;
  const cy = topY(cx, cz, 0.03) + 0.006;
  console.log('epaulette', side, 'y', cy.toFixed(3));
  ellipsoid(epMb, [cx, cy, cz], [0.066, 0.013, 0.058], skinAt);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    ellipsoid(epMb, [cx + 0.066 * Math.cos(a), cy + 0.003, cz + 0.058 * Math.sin(a)], [0.008, 0.008, 0.008], skinAt, 8, 5);
  }
  // short bullion fringe hanging from the outer half of the rim
  for (let k = 0; k < 13; k++) {
    const a = (-80 + (160 * k) / 12) * (Math.PI / 180);
    const sx = cx + side * 0.064 * Math.cos(a), sz = cz + 0.056 * Math.sin(a);
    const pts = [0, 1, 2, 3].map((q) => [sx + side * 0.006 * q, cy - 0.004 - 0.012 * q, sz]);
    tube(epMb, pts, () => 0.0058, () => 0.0058, [0, 0, 1], skinAt, 6);
    ellipsoid(epMb, pts[3], [0.0072, 0.0072, 0.0072], skinAt, 8, 5);
  }
}

// ---------- write meshes ----------
const jointType = refJoints.getComponentType();
const JointArr = jointType === 5121 ? Uint8Array : Uint16Array;
function addMesh(name, mb, material, outlineMat, outlineOff) {
  const skinned = byName('Lucci_WavyHair');
  const parent = root.listNodes().find((n) => n.listChildren().includes(skinned));
  const mk = (nm, P, N, I, mat) => {
    const acc = (arr, type, Ctor) => doc.createAccessor().setType(type).setArray(new Ctor(arr)).setBuffer(buffer);
    const prim = doc.createPrimitive()
      .setAttribute('POSITION', acc(P, 'VEC3', Float32Array))
      .setAttribute('NORMAL', acc(N, 'VEC3', Float32Array))
      .setAttribute('TEXCOORD_0', acc(mb.UV, 'VEC2', Float32Array))
      .setAttribute('JOINTS_0', doc.createAccessor().setType('VEC4').setArray(new JointArr(mb.J)).setBuffer(buffer))
      .setAttribute('WEIGHTS_0', acc(mb.W, 'VEC4', Float32Array))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(I)).setBuffer(buffer))
      .setMaterial(mat);
    const node = doc.createNode(nm).setMesh(doc.createMesh(nm).addPrimitive(prim)).setSkin(skinned.getSkin());
    parent.addChild(node);
  };
  mk(name, mb.P, mb.N, mb.I, material);
  if (outlineMat) {
    const P2 = mb.P.map((v, i) => v + mb.N[i] * outlineOff);
    const I2 = [];
    for (let i = 0; i < mb.I.length; i += 3) I2.push(mb.I[i], mb.I[i + 2], mb.I[i + 1]);
    mk(name + '_Outline', P2, mb.N.map((v) => -v), I2, outlineMat);
  }
}
const outline = matByName('Lucci_Base_Outline');
const hairMat = doc.createMaterial('Lucci_CP0_LongHair').setBaseColorFactor([0.022, 0.026, 0.045, 1]).setRoughnessFactor(0.62).setMetallicFactor(0);
const epMat = doc.createMaterial('Lucci_CP0_EpauletteGold').setBaseColorFactor([0.93, 0.66, 0.2, 1]).setRoughnessFactor(0.3).setMetallicFactor(0.6);
addMesh('Lucci_LongHairBack', hairMb, hairMat, outline, 0.0035);
addMesh('Lucci_Epaulettes', epMb, epMat, outline, 0.0022);

// ---------- 3. Hattori white ----------
const plum = matByName('Hattori_Plumage');
plum.setBaseColorTexture(null).setBaseColorFactor([0.96, 0.96, 0.95, 1]);
matByName('Hattori_Beak').setBaseColorFactor([0.95, 0.5, 0.46, 1]);
matByName('Hattori_WingBarGrey').setBaseColorFactor([0.72, 0.75, 0.8, 1]);

// drop now-unused textures/accessors
for (const t of root.listTextures()) if (t.listParents().length <= 1) t.dispose();
await io.write(OUT, doc);
console.log('hair verts', hairMb.P.length / 3, 'epaulette verts', epMb.P.length / 3);
