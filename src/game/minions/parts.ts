import * as THREE from 'three';
import { LIMB, type Put, type Sculpt, type V3 } from './kit';

export const INK = 0x1b1524, STEEL = 0xd5e0ee, IRON = 0x5b667c, DARK = 0x2b3040, GOLD = 0xf7c23c, BRASS = 0xc98a2b;
export const WOOD = 0x8a5127, WOOD_DARK = 0x57321b, LEATHER = 0x6d4022, BONE = 0xf3e8cf, CREAM = 0xfaf4e6;
const SIDES = [1, -1] as const;

export interface Look {
  skin: number;
  legs: number;
  boots: number;
  coat: number;
  trim: number;
  /** 1 = normal; champions are broader. */
  bulk?: number;
  belt?: number;
  buckle?: number;
  sleeve?: number;
  glove?: number;
  /** Skirt of a coat, robe or armour below the belt. */
  skirt?: number;
  /** Shoulder plates. */
  pads?: number;
}

/** Legs, trunk and shoulders. The minion looks along +Z; its right hand is at -X. */
export function body(s: Sculpt, k: Look) {
  const b = k.bulk ?? 1;
  for (const side of SIDES) {
    s.on(side > 0 ? LIMB.legL : LIMB.legR, [0.13 * b * side, 0.5, 0]);
    s.soft(0.215 * b, 0.4, 0.24, k.legs, { at: [0.135 * b * side, 0.34, 0] });
    s.soft(0.23 * b, 0.24, 0.25, k.boots, { at: [0.14 * b * side, 0.17, 0] });
    s.soft(0.225 * b, 0.13, 0.37, k.boots, { at: [0.145 * b * side, 0.065, 0.065] });
  }
  s.on(LIMB.body);
  const flat: Put = { scale: [b, 1, 0.8 * Math.sqrt(b)] };
  s.lathe([[0.001, 0.42], [0.2, 0.42], [0.225, 0.52], [0.22, 0.6], [0.265, 0.8], [0.25, 0.92], [0.13, 0.985], [0.001, 0.99]], k.coat, flat, 12);
  s.lathe([[0.235, 0.52], [0.247, 0.55], [0.243, 0.61], [0.225, 0.62]], k.belt ?? LEATHER, flat, 12);
  s.box(0.1, 0.09, 0.03, k.buckle ?? GOLD, { at: [0, 0.565, 0.2 * Math.sqrt(b)] });
  if (k.skirt !== undefined) s.lathe([[0.235, 0.56], [0.29, 0.42], [0.335, 0.27], [0.3, 0.27], [0.2, 0.5]], k.skirt, flat, 12);
  if (k.pads !== undefined) for (const side of SIDES) s.dome(0.142 * Math.sqrt(b), 0.55, k.pads, { at: [0.3 * b * side, 0.865, 0], rot: [0, 0, -0.55 * side], scale: [1.05, 0.72, 1.12] }, 9);
}

/** An arm bent at the elbow, from the shoulder to the hand. */
export function arm(s: Sculpt, k: Look, side: 1 | -1, elbow: V3, hand: V3) {
  const b = k.bulk ?? 1, thick = 0.4 + 0.6 * b, sleeve = k.sleeve ?? k.coat;
  s.bar([0.285 * b * side, 0.885, 0], elbow, 0.088 * thick, 0.074 * thick, sleeve);
  s.ball(0.077 * thick, sleeve, { at: elbow }, 7);
  s.bar(elbow, hand, 0.07 * thick, 0.058 * thick, k.glove ?? k.skin);
  s.ball(0.08 * thick, k.glove ?? k.skin, { at: hand }, 7);
}
/** Right arm with a weapon that strikes, drawn along +Y from the grip. */
export function swingArm(s: Sculpt, k: Look, weapon: () => void, tilt: V3 = [0.55, 0, 0.36]) {
  const b = k.bulk ?? 1, hand: V3 = [-0.36 * b, 0.72, 0.27];
  s.on(LIMB.swing, [-0.29 * b, 0.88, 0]);
  arm(s, k, -1, [-0.36 * b, 0.71, 0.02], hand);
  s.group({ at: hand, rot: tilt }, weapon);
}
/** Left arm; what it holds is drawn at the hand. */
export function leftArm(s: Sculpt, k: Look, held?: () => void) {
  const b = k.bulk ?? 1, hand: V3 = [0.4 * b, 0.68, held ? 0.24 : 0.12];
  s.on(LIMB.arm, [0.29 * b, 0.88, 0]);
  arm(s, k, 1, [0.38 * b, 0.72, 0.01], hand);
  if (held) s.group({ at: hand }, held);
}
/** Both hands on a gun, bow or staff that lies along +Z. */
export function aimArms(s: Sculpt, k: Look, gun: () => void, y = 0.8) {
  const b = k.bulk ?? 1;
  s.on(LIMB.aim, [0, 0.86, 0]);
  arm(s, k, -1, [-0.36 * b, 0.72, 0.02], [-0.13, y - 0.03, 0.22]);
  arm(s, k, 1, [0.33 * b, 0.74, 0.2], [-0.04, y - 0.02, 0.52]);
  s.group({ at: [-0.1, y, 0.16] }, gun);
}

export interface Face { eyes?: number; glow?: number; brow?: number; beard?: number; hair?: number; mask?: number; }
/** Big readable head. Everything on it moves with it until the next `on`. */
export function head(s: Sculpt, skin: number, f: Face = {}, b = 1) {
  s.on(LIMB.head, [0, 0.98, 0]);
  s.ball(0.235, skin, { at: [0, 1.17, 0.01], scale: [1, 0.96, 0.96] }, 11);
  if (f.hair !== undefined) s.dome(0.25, 0.62, f.hair, { at: [0, 1.185, -0.025], rot: [-0.42, 0, 0] }, 10);
  for (const side of SIDES) {
    s.ball(0.04, f.eyes ?? INK, { at: [0.09 * side, 1.18, 0.205], scale: [0.8, 1.25, 0.5], glow: f.glow }, 6);
    if (f.brow !== undefined) s.box(0.105, 0.028, 0.03, f.brow, { at: [0.09 * side, 1.25, 0.215], rot: [0, 0, 0.34 * side] });
  }
  if (f.mask !== undefined) s.dome(0.245, 0.5, f.mask, { at: [0, 1.165, 0.012], rot: [2.05, 0, 0], scale: [1, 1, 0.98] }, 10);
  if (f.beard !== undefined) {
    s.soft(0.36, 0.2, 0.2, f.beard, { at: [0, 1.045, 0.13] });
    s.cone(0.13, 0.26, f.beard, { at: [0, 0.9, 0.17], rot: [Math.PI - 0.22, 0, 0] }, 7);
  }
  void b;
}

/** Cloth hanging from the shoulders; it swings while walking. */
export function cape(s: Sculpt, w: number, h: number, hex: number, at: V3 = [0, 0.94, -0.17], flare = 0.5) {
  const geo = new THREE.BoxGeometry(w, h, 0.035, 5, 5, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = 0.5 - pos.getY(i) / h, x = pos.getX(i) * (0.78 + flare * t), fold = Math.sin(x * 17) * 0.018 * t;
    pos.setXYZ(i, x, -t * h, pos.getZ(i) + x * x * 0.55 - t * 0.13 + fold);
  }
  geo.computeVertexNormals();
  s.on(LIMB.cape, at);
  s.add(geo, hex, { at, low: 0.55 });
}
/** Two cloth tails: bandana knots, ribbons, sash ends. */
export function tails(s: Sculpt, hex: number, at: V3, long = 0.34, wide = 0.075) {
  s.on(LIMB.cape, at);
  for (const side of SIDES) s.box(wide, long, 0.022, hex, { at: [at[0] + 0.05 * side, at[1] - long * 0.42, at[2] - 0.07], rot: [0.36, 0, 0.2 * side] });
}
export function banner(s: Sculpt, x: number, z: number, hex: number, mark: number, tilt = 0.12) {
  s.on(LIMB.body);
  s.bar([x, 0.6, z], [x - tilt, 1.98, z - 0.06], 0.02, 0.016, WOOD_DARK, {}, 5);
  s.bar([x - tilt, 1.95, z - 0.06], [x - tilt - Math.sign(x) * 0.02 + 0.2 * Math.sign(x), 1.95, z - 0.06], 0.014, 0.014, WOOD_DARK, {}, 5);
  s.on(LIMB.cape, [x - tilt, 1.93, z - 0.06]);
  s.box(0.2, 0.72, 0.02, hex, { at: [x - tilt + 0.11 * Math.sign(x), 1.57, z - 0.06] });
  s.cyl(0.066, 0.066, 0.03, mark, { at: [x - tilt + 0.11 * Math.sign(x), 1.68, z - 0.06], rot: [Math.PI / 2, 0, 0] }, 10);
  s.box(0.2, 0.06, 0.026, mark, { at: [x - tilt + 0.11 * Math.sign(x), 1.3, z - 0.06] });
}

// ---------------------------------------------------------------- hats
export function bandana(s: Sculpt, hex: number, dot = CREAM) {
  s.dome(0.253, 0.5, hex, { at: [0, 1.2, 0.0], rot: [-0.16, 0, 0], scale: [1, 0.98, 1] });
  s.ring(0.247, 0.026, hex, { at: [0, 1.22, 0], rot: [Math.PI / 2 - 0.16, 0, 0], low: 0.5 });
  for (const [x, y, z] of [[0.1, 1.38, 0.13], [-0.09, 1.36, 0.16], [0.02, 1.42, 0]] as const) s.ball(0.028, dot, { at: [x, y, z] }, 5);
  s.ball(0.05, hex, { at: [0, 1.17, -0.25] }, 6);
  tails(s, hex, [0, 1.16, -0.25], 0.3, 0.07);
}
/** Wide sea captain's hat with a gold hem. */
export function bicorne(s: Sculpt, hex: number, hem = GOLD, plume?: number) {
  const outline = (k: number): Array<[number, number]> => [[-0.46 * k, 0.02], [-0.3 * k, 0.2 * k], [-0.12 * k, 0.33 * k], [0.12 * k, 0.33 * k], [0.3 * k, 0.2 * k], [0.46 * k, 0.02], [0.26 * k, -0.04], [0, -0.055], [-0.26 * k, -0.04]];
  s.plate(outline(1.07), 0.035, hem, { at: [0, 1.31, 0.165], rot: [-0.24, 0, 0] });
  s.plate(outline(0.96), 0.055, hex, { at: [0, 1.315, 0.18], rot: [-0.24, 0, 0] });
  s.plate(outline(1), 0.06, hex, { at: [0, 1.31, -0.14], rot: [0.22, 0, 0] });
  s.dome(0.235, 0.5, hex, { at: [0, 1.3, 0], scale: [1, 0.95, 0.9] }, 10);
  // crossed cutlasses
  for (const r of [0.8, -0.8]) s.box(0.034, 0.2, 0.02, BONE, { at: [0, 1.44, 0.185], rot: [-0.24, 0, r] });
  if (plume !== undefined) s.horn([[0.2, 1.38, -0.02], [0.33, 1.62, -0.1], [0.24, 1.74, -0.34]], 0.07, 0.02, plume);
}
export function sailorCap(s: Sculpt, hex: number, band: number) {
  s.cyl(0.24, 0.232, 0.085, band, { at: [0, 1.325, -0.01], rot: [-0.1, 0, 0] }, 14);
  s.cyl(0.27, 0.245, 0.09, hex, { at: [0, 1.405, -0.02], rot: [-0.1, 0, 0.07] }, 14);
  s.ball(0.035, band, { at: [0, 1.46, -0.03] }, 6);
  tails(s, band, [0.02, 1.32, -0.24], 0.24, 0.05);
}
export function kasa(s: Sculpt, hex: number, rim: number) {
  s.cone(0.46, 0.27, hex, { at: [0, 1.43, 0], low: 0.72 }, 14);
  s.ring(0.45, 0.024, rim, { at: [0, 1.3, 0], rot: [Math.PI / 2, 0, 0] });
  s.ring(0.27, 0.018, rim, { at: [0, 1.41, 0], rot: [Math.PI / 2, 0, 0] });
  s.ball(0.035, rim, { at: [0, 1.57, 0] }, 6);
}
/** Lacquered helmet with a neck guard; `crest` is the metal crescent on the brow. */
export function kabuto(s: Sculpt, hex: number, lace: number, crest = GOLD, size = 1) {
  s.dome(0.262, 0.5, hex, { at: [0, 1.22, 0], scale: [1, 1.05, 1.02] }, 12);
  s.lathe([[0.26, 0.17], [0.32, 0.09], [0.345, 0.06], [0.33, 0.05], [0.25, 0.14]], lace, { at: [0, 1.1, -0.03] }, 12);
  s.lathe([[0.3, 0.09], [0.38, 0.0], [0.365, -0.012], [0.28, 0.06]], hex, { at: [0, 1.1, -0.045] }, 12);
  s.box(0.36, 0.045, 0.12, hex, { at: [0, 1.29, 0.24], rot: [0.3, 0, 0] });
  const c: Array<[number, number]> = [[-0.05, 0], [-0.2, 0.09], [-0.27, 0.27], [-0.17, 0.15], [0, 0.085], [0.17, 0.15], [0.27, 0.27], [0.2, 0.09], [0.05, 0]];
  s.plate(c.map(([x, y]) => [x * size, y * size] as const), 0.035, crest, { at: [0, 1.32, 0.255], rot: [-0.12, 0, 0] });
  s.ball(0.045, crest, { at: [0, 1.345, 0.27] }, 7);
}
export function horns(s: Sculpt, hex: number, long = 0.34, thick = 0.06, y = 1.33, out = 1) {
  for (const side of SIDES) {
    s.horn([[0.17 * side, y, 0.02], [(0.17 + 0.17 * out) * side, y + long * 0.35, 0.06], [(0.17 + 0.13 * out) * side, y + long, 0.14]], thick, 0.012, hex);
  }
}
/** Ring of fur round the face, with a warm hood behind it. */
export function furHood(s: Sculpt, cloth: number, fur: number, ears?: number) {
  s.ball(0.285, cloth, { at: [0, 1.19, -0.055], scale: [1, 1.03, 0.92] }, 11);
  s.ring(0.232, 0.066, fur, { at: [0, 1.17, 0.115], scale: [1, 1.05, 0.9], low: 0.8 });
  if (ears !== undefined) for (const side of SIDES) s.ball(0.085, ears, { at: [0.185 * side, 1.43, -0.04], scale: [1, 1, 0.6] }, 7);
}
/** Arena helmet: face plate with a T slit and a comb of dyed hair. */
export function crestHelm(s: Sculpt, metal: number, comb: number, tall = 1) {
  s.dome(0.262, 0.56, metal, { at: [0, 1.19, 0] }, 12);
  for (const side of SIDES) s.soft(0.15, 0.27, 0.12, metal, { at: [0.135 * side, 1.09, 0.17], rot: [0, 0.5 * side, 0] }, 7);
  s.box(0.46, 0.04, 0.1, metal, { at: [0, 1.285, 0.225], rot: [0.24, 0, 0] });
  s.box(0.044, 0.15, 0.05, metal, { at: [0, 1.2, 0.25] });
  const arc: Array<[number, number]> = [];
  for (let i = 0; i <= 8; i++) { const a = 0.15 + (i / 8) * 2.7; arc.push([Math.cos(a) * 0.4 * tall, Math.sin(a) * 0.4 * tall]); }
  for (let i = 8; i >= 0; i--) { const a = 0.15 + (i / 8) * 2.7; arc.push([Math.cos(a) * 0.255, Math.sin(a) * 0.255]); }
  s.plate(arc, 0.075, comb, { at: [0, 1.2, 0], rot: [0, -Math.PI / 2, 0], low: 0.7 });
}
/** Tall parade hat of a toy guard. */
export function shako(s: Sculpt, hex: number, trim: number, plume: number, h = 0.34) {
  s.cyl(0.228, 0.205, h, hex, { at: [0, 1.31 + h / 2, -0.01] }, 13);
  s.cyl(0.236, 0.236, 0.035, trim, { at: [0, 1.31 + h, -0.01] }, 13);
  s.cyl(0.222, 0.222, 0.04, trim, { at: [0, 1.325, -0.01] }, 13);
  s.dome(0.225, 0.5, INK, { at: [0, 1.305, 0.075], rot: [0.3, 0, 0], scale: [1, 0.16, 1.05] }, 10);
  s.plate([[-0.08, 0.02], [0, -0.09], [0.08, 0.02], [0.05, 0.1], [-0.05, 0.1]], 0.03, GOLD, { at: [0, 1.46, 0.215] });
  s.soft(0.11, 0.19, 0.11, plume, { at: [0, 1.4 + h, 0.1] }, 8);
}
export function vikingHelm(s: Sculpt, metal: number, band: number, horn: number | undefined = BONE) {
  s.dome(0.258, 0.5, metal, { at: [0, 1.21, 0], scale: [1, 1.08, 1] }, 12);
  s.ring(0.252, 0.032, band, { at: [0, 1.235, 0], rot: [Math.PI / 2, 0, 0] });
  s.ring(0.25, 0.024, band, { at: [0, 1.21, 0], rot: [0, Math.PI / 2, 0] }, Math.PI);
  s.box(0.052, 0.15, 0.04, band, { at: [0, 1.18, 0.252] });
  if (horn !== undefined) horns(s, horn, 0.32, 0.066, 1.28);
}
/** Head of a beast worn as a hood: muzzle, ears and fangs over the brow. */
export function beastHood(s: Sculpt, fur: number, under: number, eyes = 0xffd34d) {
  s.ball(0.275, fur, { at: [0, 1.24, -0.06], scale: [1, 0.96, 1] }, 11);
  s.soft(0.23, 0.13, 0.3, fur, { at: [0, 1.36, 0.2], rot: [0.12, 0, 0] });
  s.soft(0.21, 0.07, 0.25, under, { at: [0, 1.292, 0.2], rot: [0.12, 0, 0] });
  s.ball(0.045, INK, { at: [0, 1.375, 0.345] }, 6);
  for (const side of SIDES) {
    s.cone(0.085, 0.22, fur, { at: [0.155 * side, 1.52, -0.06], rot: [-0.12, 0, -0.26 * side] }, 5);
    s.ball(0.034, eyes, { at: [0.09 * side, 1.425, 0.13], glow: 0.9 }, 6);
    s.cone(0.02, 0.085, BONE, { at: [0.075 * side, 1.24, 0.29], rot: [Math.PI, 0, 0] }, 5);
  }
}

// ---------------------------------------------------------------- weapons, along +Y from the grip
const grip = (s: Sculpt, hex: number, long = 0.18) => s.cyl(0.026, 0.026, long, hex, { at: [0, -long * 0.18, 0] }, 6);
export function cutlass(s: Sculpt, guard = GOLD, k = 1) {
  grip(s, LEATHER);
  s.ring(0.066, 0.018, guard, { at: [0, 0, 0.04], rot: [0, Math.PI / 2, 0] });
  s.box(0.13, 0.03, 0.06, guard, { at: [0, 0.085, 0] });
  s.plate([[-0.05, 0.1], [0.045, 0.1], [0.085 * k, 0.4 * k], [0.05 * k, 0.72 * k], [-0.06, 0.84 * k], [-0.03, 0.55 * k], [-0.045, 0.3 * k]], 0.028, STEEL, { rot: [0, Math.PI / 2, 0], low: 0.86 });
}
export function saber(s: Sculpt, guard = GOLD) {
  grip(s, INK);
  s.dome(0.07, 0.5, guard, { at: [0, 0.03, 0] }, 8);
  s.plate([[-0.032, 0.08], [0.032, 0.08], [0.05, 0.5], [0.015, 0.84], [-0.045, 0.9], [-0.02, 0.5]], 0.024, STEEL, { rot: [0, Math.PI / 2, 0], low: 0.88 });
}
export function katana(s: Sculpt, wrap: number, k = 1, glow = 0) {
  s.cyl(0.026, 0.026, 0.26, wrap, { at: [0, -0.05, 0] }, 6);
  s.cyl(0.066, 0.066, 0.02, GOLD, { at: [0, 0.09, 0] }, 9);
  s.plate([[-0.026, 0.1], [0.026, 0.1], [0.036, 0.5 * k], [0.0, 0.92 * k], [-0.05, 1.0 * k], [-0.018, 0.52 * k]], 0.022, glow ? 0xbfe6ff : STEEL, { rot: [0, Math.PI / 2, 0], low: 0.9, glow });
}
export function pole(s: Sculpt, long: number, hex = WOOD, down = 0.42) {
  s.cyl(0.023, 0.027, long, hex, { at: [0, long / 2 - down, 0] }, 6);
  return long - down;
}
export function spear(s: Sculpt, flag?: number, hex = WOOD) {
  const top = pole(s, 1.35, hex);
  s.plate([[-0.03, 0], [-0.075, 0.08], [0, 0.32], [0.075, 0.08], [0.03, 0]], 0.034, STEEL, { at: [0, top - 0.02, 0], low: 0.86 });
  s.ball(0.045, flag ?? GOLD, { at: [0, top - 0.03, 0] }, 6);
  if (flag !== undefined) s.box(0.02, 0.2, 0.11, flag, { at: [0, top - 0.16, -0.05], rot: [0.3, 0, 0] });
}
export function glaive(s: Sculpt, hex: number, k = 1) {
  const top = pole(s, 1.3 * k, hex, 0.45);
  s.plate([[-0.04, 0], [0.045, 0], [0.1, 0.24], [0.05, 0.48], [-0.09, 0.6], [-0.045, 0.3]], 0.034, STEEL, { at: [0, top, 0], rot: [0, Math.PI / 2, 0], scale: k, low: 0.86 });
  s.cyl(0.06, 0.06, 0.035, GOLD, { at: [0, top, 0] }, 8);
}
export function harpoon(s: Sculpt) {
  const top = pole(s, 1.35, 0x9a7a55);
  s.cone(0.055, 0.26, 0xcfeaff, { at: [0, top + 0.1, 0], low: 0.85 }, 5);
  for (const side of SIDES) s.cone(0.028, 0.16, 0xcfeaff, { at: [0.055 * side, top + 0.02, 0], rot: [0, 0, 2.5 * side] }, 4);
  s.ring(0.05, 0.014, 0xe0c79b, { at: [0, top - 0.14, 0], rot: [Math.PI / 2, 0, 0] });
}
export function trident(s: Sculpt, metal = GOLD) {
  const top = pole(s, 1.3, WOOD_DARK);
  s.box(0.27, 0.04, 0.04, metal, { at: [0, top, 0] });
  for (const x of [-0.12, 0, 0.12]) s.cone(0.03, x ? 0.26 : 0.34, STEEL, { at: [x, top + (x ? 0.14 : 0.18), 0], low: 0.85 }, 5);
}
export function halberd(s: Sculpt, ribbon: number) {
  const top = pole(s, 1.4, 0x3f4a63);
  s.plate([[0.02, -0.02], [0.2, -0.12], [0.26, 0.08], [0.2, 0.24], [0.02, 0.14]], 0.036, STEEL, { at: [0, top - 0.06, 0], rot: [0, -Math.PI / 2, 0], low: 0.85 });
  s.cone(0.045, 0.3, STEEL, { at: [0, top + 0.2, 0], low: 0.85 }, 5);
  s.box(0.03, 0.06, 0.17, GOLD, { at: [0, top, -0.09] });
  s.box(0.022, 0.24, 0.1, ribbon, { at: [0, top - 0.24, -0.04], rot: [0.3, 0, 0] });
}
export function gladius(s: Sculpt) {
  grip(s, WOOD_DARK);
  s.ball(0.045, GOLD, { at: [0, -0.12, 0] }, 6);
  s.box(0.06, 0.04, 0.17, GOLD, { at: [0, 0.08, 0] });
  s.plate([[-0.06, 0.1], [0.06, 0.1], [0.045, 0.3], [0.068, 0.5], [0, 0.72], [-0.068, 0.5], [-0.045, 0.3]], 0.03, STEEL, { rot: [0, Math.PI / 2, 0], low: 0.86 });
}
/** Iron-studded war club. */
export function kanabo(s: Sculpt, k = 1, stud = GOLD) {
  s.cyl(0.03, 0.026, 0.3, 0x7f1d1d, { at: [0, 0, 0] }, 6);
  s.cyl(0.115 * k, 0.05, 0.72 * k, 0x3a3f52, { at: [0, 0.14 + 0.36 * k, 0] }, 8);
  s.cyl(0.095 * k, 0.12 * k, 0.05, GOLD, { at: [0, 0.16 + 0.72 * k, 0] }, 8);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
    const a = (i + row * 0.5) * (Math.PI / 2), y = 0.34 + row * 0.19 * k, r = 0.068 + row * 0.017 * k;
    s.cone(0.032 * k, 0.09 * k, stud, { at: [Math.cos(a) * (r + 0.03), y, Math.sin(a) * (r + 0.03)], rot: [Math.sin(a) * 1.57, 0, -Math.cos(a) * 1.57] }, 4);
  }
}
export function axe(s: Sculpt, edge = STEEL, twin = false, k = 1) {
  const top = pole(s, 0.86 * k, WOOD_DARK, 0.2);
  const blade: Array<[number, number]> = [[0.0, -0.07], [0.13, -0.17], [0.25, -0.2], [0.3, 0], [0.25, 0.2], [0.13, 0.13], [0.0, 0.07]];
  for (const side of twin ? SIDES : [1]) s.plate(blade.map(([x, y]) => [x * k * side, y * k] as const), 0.042 * k, edge, { at: [0, top - 0.1 * k, 0], rot: [0, -Math.PI / 2, 0], low: 0.85 });
  s.cyl(0.05 * k, 0.05 * k, 0.17 * k, IRON, { at: [0, top - 0.1 * k, 0] }, 7);
}
export function hammer(s: Sculpt, headHex: number, band: number, k = 1) {
  const top = pole(s, 0.95 * k, WOOD_DARK, 0.24);
  s.box(0.24 * k, 0.24 * k, 0.44 * k, headHex, { at: [0, top - 0.02, 0] });
  for (const z of [-0.2, 0.2]) s.box(0.27 * k, 0.27 * k, 0.06 * k, band, { at: [0, top - 0.02, z * k] });
}
export function baton(s: Sculpt, glow: number) {
  s.cyl(0.036, 0.036, 0.2, DARK, { at: [0, 0, 0] }, 7);
  s.cyl(0.055, 0.055, 0.04, 0xeef6ff, { at: [0, 0.11, 0] }, 8);
  s.cyl(0.034, 0.042, 0.62, glow, { at: [0, 0.44, 0], glow: 1 }, 7);
  s.ball(0.05, 0xffffff, { at: [0, 0.76, 0], glow: 1 }, 6);
}

// ---------------------------------------------------------------- shields, held at the left hand, facing +Z
export function roundShield(s: Sculpt, a: number, bHex: number, metal = IRON, r = 0.3) {
  s.cyl(r, r, 0.05, a, { at: [0.02, 0, 0.09], rot: [Math.PI / 2, 0, 0] }, 14);
  // painted in six wedges
  for (let i = 0; i < 3; i++) {
    const wedge: Array<[number, number]> = [[0, 0]];
    for (let j = 0; j <= 3; j++) { const t = (i * 2 + j / 3) * (Math.PI / 3); wedge.push([Math.cos(t) * r * 0.95, Math.sin(t) * r * 0.95]); }
    s.plate(wedge, 0.02, bHex, { at: [0.02, 0, 0.118] });
  }
  s.ring(r, 0.03, metal, { at: [0.02, 0, 0.1] });
  s.dome(0.085, 0.5, metal, { at: [0.02, 0, 0.11], rot: [Math.PI / 2, 0, 0] }, 9);
}
export function towerShield(s: Sculpt, face: number, trim: number, mark: number, h = 0.86) {
  const o = (k: number): Array<[number, number]> => [[-0.23 * k, -h * 0.5 * k + 0.1], [0, -h * 0.5 * k], [0.23 * k, -h * 0.5 * k + 0.1], [0.24 * k, h * 0.42 * k], [0, h * 0.5 * k], [-0.24 * k, h * 0.42 * k]];
  s.plate(o(1.1), 0.045, trim, { at: [0.0, 0.03, 0.09] });
  s.plate(o(0.96), 0.05, face, { at: [0.0, 0.03, 0.115] });
  anchor(s, mark, [0, 0.02, 0.15], h * 0.62);
}
/** Ship's anchor, the badge of the harbour forces. */
export function anchor(s: Sculpt, hex: number, at: V3, h: number) {
  s.group({ at, scale: h }, () => {
    s.box(0.1, 0.78, 0.05, hex, { at: [0, 0, 0] });
    s.box(0.42, 0.09, 0.05, hex, { at: [0, 0.24, 0] });
    s.ring(0.1, 0.035, hex, { at: [0, 0.46, 0] });
    s.ring(0.32, 0.05, hex, { at: [0, -0.1, 0], rot: [0, 0, Math.PI] }, Math.PI);
    for (const side of SIDES) s.cone(0.09, 0.16, hex, { at: [0.33 * side, -0.05, 0], rot: [0, 0, 0.35 * side] }, 4);
  });
}
export function hexShield(s: Sculpt, rim: number, glow: number) {
  s.cyl(0.32, 0.32, 0.035, glow, { at: [0.03, 0, 0.12], rot: [Math.PI / 2, 0, 0], glow: 0.75 }, 6);
  s.ring(0.31, 0.034, rim, { at: [0.03, 0, 0.12], rot: [0, 0, 0] });
  s.cyl(0.1, 0.1, 0.06, rim, { at: [0.03, 0, 0.13], rot: [Math.PI / 2, 0, 0] }, 6);
}

// ---------------------------------------------------------------- guns, along +Z from the right hand
const lay = (z: number, y = 0): Put => ({ at: [0, y, z], rot: [Math.PI / 2, 0, 0] });
export function musket(s: Sculpt, stock: number, metal = DARK, bayonet = true) {
  s.box(0.06, 0.13, 0.3, stock, { at: [0, -0.05, -0.12], rot: [-0.2, 0, 0] });
  s.box(0.06, 0.075, 0.52, stock, { at: [0, -0.02, 0.28] });
  s.cyl(0.03, 0.034, 0.86, metal, lay(0.46, 0.035), 7);
  for (const z of [0.3, 0.56, 0.86]) s.cyl(0.043, 0.043, 0.04, GOLD, lay(z, 0.03), 7);
  if (bayonet) s.cone(0.032, 0.3, STEEL, { at: [0, 0.03, 1.02], rot: [Math.PI / 2, 0, 0], low: 0.88 }, 4);
}
export function blunderbuss(s: Sculpt, stock: number) {
  s.box(0.08, 0.15, 0.3, stock, { at: [0, -0.05, -0.12], rot: [-0.24, 0, 0] });
  s.box(0.08, 0.09, 0.4, stock, { at: [0, -0.02, 0.2] });
  s.cyl(0.05, 0.05, 0.5, BRASS, lay(0.38, 0.04), 9);
  s.cyl(0.135, 0.05, 0.2, GOLD, lay(0.7, 0.04), 11);
  s.cyl(0.1, 0.1, 0.02, INK, lay(0.795, 0.04), 11);
}
export function crossbow(s: Sculpt, bow: number, tip = 0xcfeaff) {
  s.box(0.07, 0.09, 0.72, WOOD, { at: [0, 0, 0.18] });
  s.horn([[-0.4, 0, 0.32], [-0.22, 0, 0.5], [0, 0, 0.55], [0.22, 0, 0.5], [0.4, 0, 0.32]], 0.032, 0.032, bow, {}, 5);
  s.bar([-0.4, 0.01, 0.32], [0, 0.03, 0.12], 0.008, 0.008, CREAM, {}, 4);
  s.bar([0.4, 0.01, 0.32], [0, 0.03, 0.12], 0.008, 0.008, CREAM, {}, 4);
  s.cyl(0.014, 0.014, 0.6, 0xe0c79b, lay(0.42, 0.065), 5);
  s.cone(0.045, 0.16, tip, { at: [0, 0.065, 0.78], rot: [Math.PI / 2, 0, 0], low: 0.88 }, 5);
}
export function longbow(s: Sculpt, hex: number, tip: number, glow = 0) {
  s.group({ at: [0.06, 0.02, 0.36] }, () => {
    s.horn([[0, -0.6, -0.2], [0, -0.34, 0.02], [0, 0, 0.08], [0, 0.34, 0.02], [0, 0.6, -0.2]], 0.026, 0.026, hex, {}, 6);
    s.cyl(0.036, 0.036, 0.14, GOLD, { at: [0, 0, 0.08] }, 7);
    s.bar([0, -0.59, -0.2], [0, 0, -0.36], 0.007, 0.007, CREAM, {}, 4);
    s.bar([0, 0.59, -0.2], [0, 0, -0.36], 0.007, 0.007, CREAM, {}, 4);
    s.cyl(0.013, 0.013, 0.66, 0xe9d8b4, lay(0.0), 5);
    s.cone(0.045, 0.17, tip, { at: [0, 0, 0.4], rot: [Math.PI / 2, 0, 0], low: 0.88, glow }, 5);
  });
}
export function rayGun(s: Sculpt, shell: number, glow: number) {
  s.box(0.09, 0.15, 0.24, DARK, { at: [0, -0.05, -0.08], rot: [-0.2, 0, 0] });
  s.soft(0.17, 0.17, 0.5, shell, { at: [0, 0.03, 0.24] });
  s.cyl(0.045, 0.06, 0.34, DARK, lay(0.6, 0.03), 8);
  for (const z of [0.5, 0.6, 0.7]) s.ring(0.07, 0.016, glow, { at: [0, 0.03, z], glow: 1 });
  s.ball(0.06, glow, { at: [0, 0.03, 0.8], glow: 1 }, 7);
}

// ---------------------------------------------------------------- war machines
export function wheel(s: Sculpt, x: number, y: number, z: number, r: number, rim: number, hub: number, spokes = 6, wide = 0.09) {
  s.on(LIMB.wheel, [x, y, z]);
  s.ring(r - 0.03, 0.042, rim, { at: [x, y, z], rot: [0, Math.PI / 2, 0], scale: [1, 1, wide / 0.055] });
  for (let i = 0; i < spokes / 2; i++) s.box(0.045, r * 1.8, 0.05, rim, { at: [x, y, z], rot: [(i * Math.PI * 2) / spokes, 0, 0] });
  s.cyl(0.075, 0.075, wide + 0.07, hub, { at: [x, y, z], rot: [0, 0, Math.PI / 2] }, 8);
}
export const wheels = (s: Sculpt, r: number, wide: number, z: number, rim: number, hub: number, spokes = 6) => {
  for (const side of SIDES) wheel(s, wide * side, r, z, r, rim, hub, spokes);
  s.on(LIMB.body);
  s.bar([-wide, r, z], [wide, r, z], 0.045, 0.045, IRON);
};
/** Barrel pointing along +Z, slightly up; recoils when it fires. */
export function barrel(s: Sculpt, at: V3, long: number, r: number, hex: number, band: number, up = 0.16, mouth = INK) {
  s.on(LIMB.barrel, at);
  s.group({ at, rot: [Math.PI / 2 - up, 0, 0] }, () => {
    s.lathe([[0.001, -0.3 * long], [r * 0.7, -0.29 * long], [r * 1.12, -0.18 * long], [r * 1.08, 0.1 * long], [r * 0.82, 0.62 * long], [r * 1.05, 0.67 * long], [r * 1.05, 0.72 * long], [r * 0.7, 0.72 * long]], hex, {}, 13);
    s.cyl(r * 0.72, r * 0.72, 0.02, mouth, { at: [0, 0.715 * long, 0] }, 11);
    for (const y of [-0.16, 0.14, 0.44]) s.cyl(r * 1.16 - y * r * 0.35, r * 1.18 - y * r * 0.35, 0.05, band, { at: [0, y * long, 0] }, 13);
    s.ball(r * 0.34, band, { at: [0, -0.34 * long, 0] }, 7);
  });
}
export const ballPile = (s: Sculpt, at: V3, hex: number, r = 0.1) => {
  for (const [x, y, z] of [[-1, 0, 0], [1, 0, 0], [0, 0, 1.4], [0, 1.5, 0.5]] as const) s.ball(r, hex, { at: [at[0] + x * r, at[1] + y * r, at[2] + z * r] }, 7);
};
