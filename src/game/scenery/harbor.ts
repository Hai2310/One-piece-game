import * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import type { Sculpt } from '../minions/kit';
import { seeded } from './noise';
import { cover, pick } from './props';
import { design, type Design } from './stamp';

const quarter = Math.PI / 2;
interface Look { stone: number; dark: number; trim: number; wood: readonly number[]; sack: number; top?: number }
const LOOKS: Record<MobaMapThemeId, Look> = {
  grandline_classic: { stone: 0xb6c0c9, dark: 0x75828f, trim: 0xe7b84c, wood: [0xa8713f, 0x96613a, 0xbd8650], sack: 0xe6d3a3 },
  wano_onigashima: { stone: 0x7b7190, dark: 0x4a4260, trim: 0xe6b552, wood: [0x6d3b3b, 0x7f4640, 0x5a3038], sack: 0xeadfc4, top: 0xffb2d0 },
  marineford_bay: { stone: 0xdfe8f2, dark: 0x8fa3bb, trim: 0xe6b552, wood: [0x8d6a50, 0x7c5c48, 0xa17d5f], sack: 0xcfdcea, top: 0xffffff },
  dressrosa_colosseum: { stone: 0xf6e2b8, dark: 0xc08a58, trim: 0xffc02e, wood: [0xa8693a, 0xc07f49, 0x935a34], sack: 0xf1dcae },
  egghead_future: { stone: 0xf0f3fd, dark: 0x6d7fb0, trim: 0x3fe6f5, wood: [0xe2e7f6, 0xc9d2ec, 0xf4f6ff], sack: 0xff9df0 },
  elbaf_yggdrasil: { stone: 0xa09a86, dark: 0x6f6a5c, trim: 0xe2b04a, wood: [0x86593a, 0x9c6b45, 0x6f4830], sack: 0xd8c79a, top: 0x6fb84c },
};

/** Fire basin on a stone foot; the flame carries the colour of the team that lives there. */
const brazier = (l: Look, hue: number, hot: number) => design((s) => {
  s.cyl(0.78, 0.96, 0.34, l.dark, { at: [0, 0.1, 0] }, 8); s.cyl(0.56, 0.68, 0.3, l.stone, { at: [0, 0.4, 0] }, 8);
  s.cyl(0.32, 0.44, 1.9, l.stone, { at: [0, 1.5, 0], low: 0.6 }, 8);
  for (const y of [0.66, 1.45, 2.3]) s.ring(0.4 - y * 0.02, 0.055, l.trim, { at: [0, y, 0], rot: [quarter, 0, 0] });
  s.lathe([[0.22, 2.36], [0.62, 2.6], [0.8, 2.98], [0.66, 3.0], [0.1, 2.86]], l.trim, { low: 0.62 }, 10);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; s.horn([[Math.cos(a) * 0.5, 2.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.92, 2.84, Math.sin(a) * 0.92], [Math.cos(a) * 0.86, 3.24, Math.sin(a) * 0.86]], 0.075, 0.025, l.trim, { ink: 0.6 }, 5); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; s.horn([[Math.cos(a) * 0.3, 2.9, Math.sin(a) * 0.3], [Math.cos(a + 0.5) * 0.36, 3.3, Math.sin(a + 0.5) * 0.36], [Math.cos(a + 1.1) * 0.12, 3.82 + (i % 2) * 0.2, Math.sin(a + 1.1) * 0.12]], 0.2, 0.02, hue, { glow: 0.95, ink: 0 }, 5); }
  s.cone(0.24, 0.95, hot, { at: [0, 3.36, 0], glow: 1, ink: 0 }, 6);
}, 0.05);

const crate = (s: Sculpt, l: Look, w: number, x: number, y: number, z: number, turn: number) => s.group({ at: [x, y + w / 2, z], rot: [0, turn, 0] }, () => {
  for (let i = 0; i < 4; i++) s.box(w / 4 - 0.025, w, w, l.wood[i % l.wood.length], { at: [(i - 1.5) * (w / 4), 0, 0], low: 0.7, ink: i % 3 ? 0 : 1 });
  for (const y1 of [-1, 1]) for (const z1 of [-1, 1]) { s.box(w * 1.06, w * 0.13, w * 0.07, l.wood[1], { at: [0, y1 * w * 0.44, z1 * w * 0.5] }); s.box(w * 0.07, w * 0.13, w * 1.06, l.wood[1], { at: [z1 * w * 0.5, y1 * w * 0.44, 0] }); }
  s.box(w * 1.16, w * 0.12, w * 0.06, l.wood[1], { at: [0, 0, w * 0.51], rot: [0, 0, 0.74], ink: 0.6 });
  s.box(w * 1.3, 0.045, w * 0.13, l.wood[1], { at: [0, w * 0.51, 0], rot: [0, 0.78, 0], ink: 0.5 });
});
const barrel = (s: Sculpt, l: Look, x: number, y: number, z: number, lying = 0) => s.group({ at: [x, y + (lying ? 0.42 : 0.55), z], rot: lying ? [quarter, 0, lying] : [0, 0, 0] }, () => {
  s.lathe([[0.02, -0.54], [0.36, -0.54], [0.46, 0], [0.36, 0.54], [0.02, 0.54]], l.wood[0], { low: 0.66 }, 11);
  for (const k of [-0.36, 0.36]) s.ring(0.41, 0.035, l.trim, { at: [0, k, 0], rot: [quarter, 0, 0], ink: 0.5 });
  s.cyl(0.29, 0.29, 0.05, l.wood[2], { at: [0, 0.54, 0], ink: 0.4 }, 10);
});

/** Freight waiting at the edge of a home harbour, about 3.4 wide. */
const cargo = (l: Look, seed: number, cloth: number) => design((s) => {
  const r = seeded(seed);
  crate(s, l, 1.1, -0.75, 0, 0, 0.16); crate(s, l, 0.94, 0.46, 0, -0.34, -0.22); crate(s, l, 0.78, -0.62, 1.1, 0.05, 0.5);
  barrel(s, l, 1.42, 0, 0.2); barrel(s, l, 0.42, 0, 0.92, 0.7);
  for (let i = 0; i < 3; i++) s.soft(0.6, 0.44, 0.46, l.sack, { at: [-1.62 + i * 0.13, 0.2 + (i > 1 ? 0.36 : 0), 0.46 - i * 0.42], rot: [0, i * 0.8, 0.1] }, 8);
  s.box(0.9, 0.05, 1.02, cloth, { at: [0.46, 0.97, -0.34], rot: [0, -0.22, 0], ink: 0.6 }); s.box(0.9, 0.46, 0.05, cloth, { at: [0.35, 0.74, 0.17], rot: [0, -0.22, 0], low: 0.75, ink: 0.6 });
  for (let i = 0; i < 3; i++) s.ring(0.3 - i * 0.02, 0.055, 0xdcc48e, { at: [1.35, 0.06 + i * 0.09, 1.02], rot: [quarter, 0, i * 0.7], ink: 0.5 });
  if (l.top) cover(s, 0.42, 0.13, l.top, [-0.6, 1.92, 0.05]);
  for (let i = 0; i < 3; i++) s.ball(0.09, pick(r, [0xffc93d, 0xff8a3c, 0xe8434c]), { at: [0.3 + i * 0.16, 1.05, -0.42 + (i % 2) * 0.2], ink: 0.4 }, 6);
});

/** Landing stage of planks: the shore end is at z = 0, it reaches 19 metres out over the water. */
const stage = (l: Look) => design((s) => {
  const r = seeded(73), rope = 0xdcc48e;
  for (const x of [-1.9, 1.9]) s.box(0.3, 0.34, 19.4, l.wood[1], { at: [x, -1.36, 9.3], low: 0.7 });
  for (let i = 0; i < 25; i++) s.box(5.2 + r() * 0.5, 0.15, 0.7, pick(r, l.wood), { at: [(r() - 0.5) * 0.2, -1.1 + r() * 0.03, 0.5 + i * 0.77], rot: [0, (r() - 0.5) * 0.035, 0], low: 0.8, ink: 0.7 });
  for (let i = 0; i < 6; i++) s.box(4.7 + r() * 0.3, 0.15, 0.7, pick(r, l.wood), { at: [0, -0.92 + i * 0.165, -0.2 - i * 0.7], rot: [0.23, 0, 0], low: 0.8, ink: 0.7 });
  for (const z of [2.2, 7.6, 13, 18.4]) for (const x of [-2.62, 2.62]) {
    s.cyl(0.25, 0.32, 5.2, l.wood[1], { at: [x, -2.3, z], rot: [0, 0, (r() - 0.5) * 0.05], low: 0.5 }, 8); s.cyl(0.29, 0.27, 0.12, l.trim, { at: [x, 0.33, z], ink: 0.6 }, 8);
    for (const y of [-0.62, -0.48]) s.ring(0.3, 0.06, rope, { at: [x, y, z], rot: [quarter, 0, 0], ink: 0.5 });
  }
  for (const x of [-2.62, 2.62]) for (const z of [2.2, 7.6, 13]) s.horn([[x, 0.1, z], [x, -0.42, z + 1.8], [x, -0.5, z + 2.7], [x, -0.42, z + 3.6], [x, 0.1, z + 5.4]], 0.055, 0.055, rope, { ink: 0.5 }, 5);
  crate(s, l, 1.05, 1.55, -1.02, 5.9, 0.2); crate(s, l, 0.82, 1.62, -1.02, 7.1, -0.3); crate(s, l, 0.74, 1.58, 0.03, 6.1, 0.5); barrel(s, l, -1.8, -1.02, 10.4); barrel(s, l, -1.86, -1.02, 11.5); barrel(s, l, -0.95, -1.02, 11.0, 0.4);
  for (let i = 0; i < 3; i++) s.ring(0.42 - i * 0.03, 0.08, rope, { at: [1.75, -0.96 + i * 0.13, 15.6], rot: [quarter, 0, i], ink: 0.5 });
  // lamp at the head, a dinghy tied up beside it
  s.cyl(0.1, 0.13, 2.7, l.wood[1], { at: [-1.9, 0.3, 18.2], low: 0.6 }, 7); s.bar([-1.9, 1.5, 18.2], [-1.2, 1.75, 18.2], 0.05, 0.04, l.trim, {}, 5); s.cyl(0.17, 0.17, 0.36, 0xffd98a, { at: [-1.2, 1.36, 18.2], glow: 0.9 }, 8); s.cone(0.27, 0.2, l.trim, { at: [-1.2, 1.64, 18.2] }, 8);
  s.group({ at: [4.35, -3.9, 12.4], rot: [0.02, 0.1, 0.05] }, () => {
    for (const [w, y, k] of [[1.0, 0.0, 0], [1.42, 0.3, 1], [1.7, 0.6, 2]] as const) s.soft(w, 0.42, 4.4 + y, l.wood[k % l.wood.length], { at: [0, y, 0], low: 0.7 }, 12);
    s.soft(1.34, 0.12, 4.1, 0x3b2a26, { at: [0, 0.8, 0], ink: 0.3 }, 12); for (const z of [-0.9, 0.7]) s.box(1.5, 0.09, 0.42, l.wood[2], { at: [0, 0.88, z], ink: 0.6 }); s.bar([-0.7, 0.95, -1.6], [0.5, 0.95, 1.5], 0.045, 0.045, l.wood[2]); s.box(0.26, 0.05, 0.62, l.wood[2], { at: [0.58, 0.95, 1.72], rot: [0, 0.36, 0] });
  });
});
/** Mole of dressed stone with a low parapet and a beacon at its head. */
const mole = (l: Look, hue: number, hot: number) => design((s) => {
  const r = seeded(74), tones = [l.stone, l.stone, l.dark].map((h) => h);
  s.box(5.7, 3.6, 19.2, l.dark, { at: [0, -3.0, 9.6], low: 0.55 });
  for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const w = 5.5 / 3; s.box(w - 0.06, 0.24, 1.54, tones[r() < 0.8 ? 0 : 2], { at: [(j - 1) * w + (i % 2 ? 0.12 : -0.12), -1.12 + r() * 0.03, 0.8 + i * 1.6], low: 0.8, ink: 0.6 }); }
  for (let i = 0; i < 6; i++) s.box(4.9, 0.18, 0.76, l.stone, { at: [0, -0.96 + i * 0.165, -0.2 - i * 0.7], low: 0.78, ink: 0.7 });
  for (const x of [-2.75, 2.75]) for (let i = 0; i < 9; i++) { s.box(0.62, i % 2 ? 0.5 : 0.78, 1.96, i % 2 ? l.stone : l.dark, { at: [x, -0.86 + (i % 2 ? 0 : 0.12), 1.4 + i * 2.05], low: 0.72 }); if (i % 2) s.box(0.66, 0.1, 1.98, hue, { at: [x, -0.58, 1.4 + i * 2.05], ink: 0.5 }); }
  for (const z of [5.4, 11.6]) for (const x of [-1.9, 1.9]) { s.cyl(0.26, 0.2, 0.62, 0x3d4757, { at: [x, -0.72, z] }, 8); s.cyl(0.34, 0.3, 0.14, 0x55617a, { at: [x, -0.36, z] }, 8); }
  crate(s, l, 1.0, -1.5, -1.0, 7.8, 0.14); crate(s, l, 0.78, -1.45, -1.0, 8.9, 0.5); barrel(s, l, 1.5, -1.0, 8.6);
  for (const [x, y, z] of [[1.2, 0, 14.4], [1.74, 0, 14.4], [1.47, 0, 14.88], [1.47, 0.44, 14.56]]) s.ball(0.27, 0x39424f, { at: [x, -0.76 + y, z] }, 9);
  s.cyl(1.0, 1.25, 0.8, l.stone, { at: [0, -0.7, 18.0] }, 10); s.cyl(0.62, 0.78, 1.9, l.stone, { at: [0, 0.6, 18.0], low: 0.7 }, 10); s.cyl(0.72, 0.72, 0.26, hue, { at: [0, 0.7, 18.0] }, 10); s.cyl(0.86, 0.66, 0.2, l.trim, { at: [0, 1.62, 18.0] }, 10); s.cyl(0.42, 0.42, 0.6, hot, { at: [0, 2.0, 18.0], glow: 0.95 }, 10); s.cone(0.72, 0.5, hue, { at: [0, 2.54, 18.0] }, 10); s.ball(0.11, l.trim, { at: [0, 2.86, 18.0] }, 7);
});

export interface Harbor { brazier: readonly [Design, Design]; cargo: readonly [Design, Design]; /** Landing stage of the blue shore, mole of the red one. */ quay: readonly [Design, Design] }
const cache = new Map<MobaMapThemeId, Harbor>();
export function harbor(theme: MobaMapThemeId): Harbor {
  let h = cache.get(theme);
  if (!h) {
    const l = LOOKS[theme] ?? LOOKS.grandline_classic;
    cache.set(theme, (h = { brazier: [brazier(l, 0x3aa8ff, 0xc6f1ff), brazier(l, 0xff5a3c, 0xffe39a)], cargo: [cargo(l, 71, 0x2f86d6), cargo(l, 72, 0xd63f4a)], quay: [stage(l), mole(l, 0xd63f4a, 0xffc27a)] }));
  }
  return h;
}

/** Pools of light on the ground under lamps and fires, all in one mesh. */
export function lightPools(spots: ReadonlyArray<{ x: number; y: number; z: number; r: number; hex: number }>): THREE.Mesh {
  const n = spots.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), idx = new Uint16Array(n * 6), c = new THREE.Color();
  spots.forEach(({ x, y, z, r, hex }, i) => {
    c.set(hex);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], k) => { pos.set([x + u * r, y, z + v * r], (i * 4 + k) * 3); uv.set([u, v], (i * 4 + k) * 2); col.set([c.r, c.g, c.b], (i * 4 + k) * 3); });
    idx.set([0, 2, 1, 0, 3, 2].map((k) => i * 4 + k), i * 6);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec2 vU; void main() { vC = color; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vC; varying vec2 vU; void main() { float d = max(0.0, 1.0 - length(vU)); gl_FragColor = vec4(vC * (d * d * 0.34 + pow(d, 6.0) * 0.5), 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'LampLight';
  mesh.renderOrder = 4;
  mesh.userData.staticBatch = true;
  return mesh;
}
