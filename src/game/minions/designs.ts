import type * as THREE from 'three';
import type { MobaMapThemeId } from '../../../shared/combatConstants';
import { LIMB, Sculpt } from './kit';
import * as P from './parts';
import type { Look } from './parts';
import { BROOD_DRAW, broodGlow, type KrakenKind } from './brood';

type LaneKind = 'melee' | 'ranged' | 'cannon' | 'super' | 'mini_kraken';
export type MinionKind = LaneKind | KrakenKind;
type Draw = (s: Sculpt) => void;
/** One crew: its foot soldier, its marksman, its war machine and its champion. */
type Crew = Record<Exclude<LaneKind, 'mini_kraken'>, Draw>;

/** What each of them turns into when its crew has beaten the last kraken. */
export const LEGION: Record<LaneKind, KrakenKind> = {
  melee: 'kraken_blade', ranged: 'kraken_gunner', cannon: 'kraken_cannon', super: 'kraken_brute', mini_kraken: 'kraken_king',
};

const { BONE, BRASS, CREAM, DARK, GOLD, INK, IRON, LEATHER, STEEL, WOOD, WOOD_DARK } = P;
const SKIN = 0xf2bd92, TAN = 0xd69a68, PALE = 0xf8d9bd;
const SIDES = [1, -1] as const;
const half = Math.PI / 2;

/** Champions stand taller and broader than the rest. */
const champion = (s: Sculpt, draw: () => void, k = 1.2) => s.group({ scale: k }, draw);
/** A small gunner riding on the war machine. */
const gunner = (s: Sculpt, at: readonly [number, number, number], draw: () => void, k = 0.68) => s.group({ at, scale: k }, draw);

// ================================================================ Grand Line: free pirates and harbour navy
const pirates: Crew = {
  melee(s) {
    const k: Look = { skin: SKIN, legs: 0x3a2b4d, boots: 0x3b2618, coat: CREAM, trim: 0x2f7df0, belt: 0x2f7df0, sleeve: CREAM, bulk: 1.05 };
    P.body(s, k);
    for (const y of [0.68, 0.76, 0.84]) s.lathe([[0.245, y - 0.018], [0.262, y], [0.255, y + 0.018]], 0x2f7df0, { scale: [1.05, 1, 0.84] }, 12);
    s.box(0.13, 0.42, 0.03, LEATHER, { at: [-0.02, 0.74, 0.205], rot: [0, 0, 0.62] });
    P.head(s, SKIN, { brow: 0x4a2b16 });
    s.box(0.13, 0.05, 0.03, 0x4a2b16, { at: [0, 1.085, 0.225] });
    P.bandana(s, 0x2f7df0);
    P.leftArm(s, k, () => P.roundShield(s, WOOD, 0x2f7df0, IRON, 0.27));
    P.swingArm(s, k, () => P.cutlass(s));
    P.tails(s, 0x2f7df0, [0.2, 0.56, -0.12], 0.34, 0.08);
  },
  ranged(s) {
    const k: Look = { skin: TAN, legs: 0x2b3553, boots: 0x3b2618, coat: 0x1f5fc4, trim: GOLD, belt: LEATHER, skirt: 0x1a4fa6, sleeve: 0x1f5fc4 };
    P.body(s, k);
    s.box(0.14, 0.32, 0.03, CREAM, { at: [0, 0.77, 0.2] });
    P.head(s, TAN, { brow: INK, hair: 0x2b1b12 });
    P.bicorne(s, 0x173f8f, GOLD, 0x7cc4ff);
    P.aimArms(s, k, () => P.blunderbuss(s, WOOD));
    s.on(LIMB.body);
    s.cyl(0.1, 0.1, 0.3, WOOD, { at: [0.05, 0.78, -0.27], rot: [0, 0, 0.5] }, 9);
    for (const x of [-0.05, 0.15]) s.cyl(0.108, 0.108, 0.035, IRON, { at: [x, 0.72 + (x + 0.05) * 0.55, -0.27], rot: [0, 0, 0.5] }, 9);
  },
  cannon(s) {
    P.wheels(s, 0.3, 0.36, 0.2, WOOD_DARK, GOLD);
    s.soft(0.56, 0.22, 1.05, WOOD, { at: [0, 0.38, -0.02] });
    for (const side of SIDES) s.box(0.07, 0.3, 0.8, 0x2f7df0, { at: [0.25 * side, 0.5, 0.02], rot: [0.12, 0, 0] });
    P.wheel(s, 0.0, 0.17, -0.52, 0.17, WOOD_DARK, GOLD, 4, 0.12);
    P.barrel(s, [0, 0.68, 0.1], 1.05, 0.2, 0x2c3346, GOLD, 0.2);
    // a shark's grin painted on the muzzle
    for (const side of SIDES) s.ball(0.055, 0xffffff, { at: [0.17 * side, 0.86, 0.62] }, 6);
    s.on(LIMB.body);
    P.ballPile(s, [0.02, 0.56, -0.36], 0x20242f, 0.085);
    gunner(s, [-0.02, 0.44, -0.62], () => {
      const k: Look = { skin: SKIN, legs: 0x3a2b4d, boots: 0x3b2618, coat: 0xf6f1e6, trim: 0x2f7df0, belt: 0x2f7df0 };
      P.body(s, k); P.head(s, SKIN, { brow: 0x4a2b16 }); P.bandana(s, 0x2f7df0); P.leftArm(s, k);
      P.swingArm(s, k, () => { s.cyl(0.02, 0.02, 0.6, WOOD, { at: [0, 0.2, 0] }, 5); s.ball(0.06, 0xffa53d, { at: [0, 0.52, 0], glow: 1 }, 6); });
    });
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: TAN, legs: 0x23304f, boots: 0x3b2618, coat: 0x1e56b8, trim: GOLD, belt: LEATHER, skirt: 0x173f8f, bulk: 1.32, pads: GOLD, sleeve: 0x1e56b8 };
      P.body(s, k);
      s.box(0.24, 0.36, 0.03, CREAM, { at: [0, 0.78, 0.225] });
      for (const side of SIDES) for (const y of [0.68, 0.78, 0.88]) s.ball(0.026, GOLD, { at: [0.15 * side, y, 0.235] }, 5);
      P.head(s, TAN, { brow: 0x1b1016, beard: 0x1b1016 });
      s.box(0.12, 0.09, 0.03, INK, { at: [-0.09, 1.19, 0.225] });
      P.bicorne(s, 0x12316f, GOLD, 0xf4f7ff);
      P.cape(s, 0.72, 0.86, 0x1c4fb0, [0, 0.95, -0.2]);
      P.leftArm(s, k, () => P.axe(s, STEEL, false, 0.9));
      P.swingArm(s, k, () => P.cutlass(s, GOLD, 1.25));
    });
  },
};
const navy: Crew = {
  melee(s) {
    const k: Look = { skin: SKIN, legs: 0xf4f6fb, boots: 0x2a2433, coat: 0xffffff, trim: 0xdb2b39, belt: 0xdb2b39, sleeve: 0xffffff };
    P.body(s, k);
    s.plate([[-0.2, 0.0], [0, -0.2], [0.2, 0], [0.13, 0.1], [-0.13, 0.1]], 0.03, 0xdb2b39, { at: [0, 0.87, 0.205], rot: [-0.12, 0, 0] });
    s.ball(0.05, 0xffd9a0, { at: [0, 0.74, 0.225] }, 6);
    P.head(s, SKIN, { brow: 0x3a2417, hair: 0x3a2417 });
    P.sailorCap(s, 0xffffff, 0xdb2b39);
    P.leftArm(s, k, () => P.roundShield(s, 0xf7f8fc, 0xdb2b39, 0x8d99b0, 0.29));
    P.swingArm(s, k, () => P.saber(s));
    P.cape(s, 0.38, 0.2, 0xdb2b39, [0, 0.96, -0.17], 0.4);
  },
  ranged(s) {
    const k: Look = { skin: SKIN, legs: 0xf4f6fb, boots: 0x2a2433, coat: 0xffffff, trim: 0xdb2b39, belt: 0x8b5a2b, sleeve: 0xffffff, skirt: 0xf1f3fa };
    P.body(s, k);
    for (const r of [0.6, -0.6]) s.box(0.06, 0.5, 0.03, 0xdb2b39, { at: [0, 0.74, 0.205], rot: [0, 0, r] });
    P.head(s, SKIN, { brow: 0x7b3f16, hair: 0x7b3f16 });
    P.sailorCap(s, 0xffffff, 0xdb2b39);
    P.aimArms(s, k, () => P.musket(s, WOOD));
    s.on(LIMB.body);
    s.soft(0.34, 0.3, 0.17, 0x9b2230, { at: [0, 0.76, -0.27] });
    s.cyl(0.075, 0.075, 0.4, CREAM, { at: [0, 0.95, -0.27], rot: [0, 0, half] }, 8);
  },
  cannon(s) {
    P.wheels(s, 0.34, 0.38, 0.12, 0x49536b, 0xdb2b39, 8);
    s.box(0.42, 0.14, 1.0, 0x74819b, { at: [0, 0.4, -0.18], rot: [0.12, 0, 0] });
    P.barrel(s, [0, 0.7, 0.12], 1.25, 0.15, 0x4d586f, GOLD, 0.24);
    s.on(LIMB.body);
    // gun shield
    for (const side of SIDES) s.plate([[0.1, -0.24], [0.42, -0.2], [0.4, 0.26], [0.1, 0.34]].map(([x, y]) => [x * side, y] as const), 0.045, 0xf5f7fc, { at: [0, 0.78, 0.3], rot: [-0.16, -0.3 * side, 0] });
    for (const side of SIDES) s.box(0.3, 0.075, 0.03, 0xdb2b39, { at: [0.26 * side, 0.92, 0.32], rot: [-0.16, -0.3 * side, 0] });
    s.box(0.34, 0.24, 0.3, 0x8b5a2b, { at: [0, 0.52, -0.42] });
    gunner(s, [0, 0.42, -0.56], () => {
      const k: Look = { skin: SKIN, legs: 0xf4f6fb, boots: 0x2a2433, coat: 0xffffff, trim: 0xdb2b39, belt: 0xdb2b39 };
      P.body(s, k); P.head(s, SKIN, { brow: 0x3a2417, hair: 0x3a2417 }); P.sailorCap(s, 0xffffff, 0xdb2b39); P.leftArm(s, k);
      P.swingArm(s, k, () => { s.cyl(0.016, 0.016, 0.4, WOOD, { at: [0, 0.12, 0] }, 5); s.box(0.3, 0.22, 0.02, 0xdb2b39, { at: [0.15, 0.24, 0] }); });
    });
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: SKIN, legs: 0x39435a, boots: 0x222838, coat: 0x8592ab, trim: GOLD, belt: 0xdb2b39, bulk: 1.4, pads: 0xf5f7fc, sleeve: 0x6d7a94, glove: 0x39435a, skirt: 0xdb2b39 };
      P.body(s, k);
      s.lathe([[0.27, 0.66], [0.29, 0.8], [0.265, 0.93], [0.24, 0.93]], 0xf5f7fc, { scale: [1.38, 1, 0.98] }, 12);
      P.anchor(s, GOLD, [0, 0.8, 0.31], 0.34);
      P.head(s, SKIN, {});
      s.dome(0.262, 0.6, 0xf5f7fc, { at: [0, 1.19, 0] }, 12);
      s.box(0.36, 0.05, 0.12, 0xdb2b39, { at: [0, 1.265, 0.22], rot: [0.2, 0, 0] });
      s.soft(0.34, 0.2, 0.12, 0x8592ab, { at: [0, 1.06, 0.18] });
      s.horn([[0, 1.45, 0.05], [0, 1.66, -0.08], [0, 1.56, -0.36]], 0.08, 0.03, 0xdb2b39);
      P.cape(s, 0.78, 0.88, 0xfdfdff, [0, 0.96, -0.22]);
      P.leftArm(s, k, () => P.towerShield(s, 0xf5f7fc, 0x8592ab, 0xdb2b39, 0.95));
      P.swingArm(s, k, () => P.hammer(s, 0x59657d, GOLD, 1.15));
    });
  },
};

// ================================================================ Wano: clan samurai and the horned host
const INDIGO = 0x2b4bb8, LACQUER = 0x1d2a52, OGRE = 0xb8463a;
const samurai: Crew = {
  melee(s) {
    const k: Look = { skin: PALE, legs: 0x2a3358, boots: 0xe8dcc0, coat: INDIGO, trim: GOLD, belt: 0xf3f0e6, skirt: 0x223a92, pads: LACQUER, sleeve: 0xf3f0e6, glove: LACQUER };
    P.body(s, k);
    for (const y of [0.68, 0.78, 0.88]) s.lathe([[0.252, y - 0.035], [0.275, y], [0.262, y + 0.03]], LACQUER, { scale: [1, 1, 0.84] }, 12);
    P.head(s, PALE, { brow: INK, hair: INK });
    P.kabuto(s, LACQUER, 0x3f74ff, GOLD, 0.8);
    P.leftArm(s, k);
    P.swingArm(s, k, () => P.katana(s, INDIGO, 1));
    s.on(LIMB.body);
    s.bar([0.28, 0.6, 0.14], [0.36, 0.42, -0.5], 0.03, 0.026, 0x15203f);
    P.tails(s, 0xf3f0e6, [0, 0.56, -0.2], 0.3, 0.08);
  },
  ranged(s) {
    const k: Look = { skin: PALE, legs: 0x4a5170, boots: 0xe8dcc0, coat: 0x3f6be0, trim: CREAM, belt: 0xf3f0e6, skirt: 0x2b4bb8, sleeve: 0x3f6be0 };
    P.body(s, k);
    for (const side of SIDES) s.box(0.08, 0.4, 0.03, CREAM, { at: [0.06 * side, 0.77, 0.2], rot: [0, 0, 0.3 * side] });
    P.head(s, PALE, { brow: INK, hair: INK });
    P.kasa(s, 0xe6c98a, INDIGO);
    P.aimArms(s, k, () => P.longbow(s, 0x7a1f2b, STEEL));
    s.on(LIMB.body);
    s.cyl(0.085, 0.07, 0.42, 0x7a1f2b, { at: [-0.12, 0.85, -0.26], rot: [0.12, 0, -0.35] }, 9);
    for (const [x, z] of [[-0.02, -0.3], [-0.08, -0.25], [0.04, -0.27]] as const) s.cone(0.035, 0.12, 0xffffff, { at: [x, 1.12, z], rot: [Math.PI, 0, 0] }, 4);
  },
  cannon(s) {
    P.wheels(s, 0.32, 0.38, 0.1, 0x8a2f22, GOLD, 8);
    s.box(0.5, 0.16, 1.05, 0x8a2f22, { at: [0, 0.42, -0.08] });
    for (const side of SIDES) s.box(0.07, 0.22, 1.0, LACQUER, { at: [0.25 * side, 0.55, -0.06] });
    // bronze dragon whose open jaws are the muzzle
    s.on(LIMB.barrel, [0, 0.72, 0]);
    s.horn([[0, 0.66, -0.5], [0, 0.82, -0.2], [0, 0.8, 0.16], [0, 0.92, 0.5]], 0.15, 0.19, 0xb7863a, {}, 10);
    s.soft(0.4, 0.17, 0.46, 0xd6a24c, { at: [0, 1.06, 0.68], rot: [-0.26, 0, 0] });
    s.soft(0.34, 0.1, 0.38, 0xb7863a, { at: [0, 0.83, 0.68], rot: [0.16, 0, 0] });
    s.ball(0.12, 0xff8a2a, { at: [0, 0.94, 0.66], glow: 1 }, 8);
    for (const side of SIDES) {
      s.ball(0.055, 0xffe27a, { at: [0.15 * side, 1.16, 0.66], glow: 1 }, 6);
      s.horn([[0.12 * side, 1.12, 0.5], [0.24 * side, 1.3, 0.26], [0.2 * side, 1.46, 0.08]], 0.045, 0.01, BONE);
      s.horn([[0.15 * side, 1.03, 0.86], [0.36 * side, 1.02, 0.9], [0.44 * side, 1.18, 0.72]], 0.018, 0.006, 0x3f74ff);
      for (const z of [0.6, 0.76]) s.cone(0.022, 0.09, CREAM, { at: [0.11 * side, 0.965, z], rot: [Math.PI, 0, 0] }, 4);
    }
    for (const [y, z] of [[0.95, 0.24], [0.96, 0.02], [0.92, -0.2]] as const) s.cone(0.06, 0.18, 0x3f74ff, { at: [0, y + 0.06, z], rot: [-0.5, 0, 0] }, 4);
    P.banner(s, 0.27, -0.45, INDIGO, 0xf3f0e6);
    P.banner(s, -0.27, -0.45, INDIGO, 0xf3f0e6);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: PALE, legs: LACQUER, boots: 0x15203f, coat: 0x24408f, trim: GOLD, belt: GOLD, skirt: 0x2b4bb8, bulk: 1.36, pads: 0x24408f, sleeve: LACQUER, glove: 0x15203f };
      P.body(s, k);
      for (const y of [0.67, 0.77, 0.87]) s.lathe([[0.26, y - 0.04], [0.285, y], [0.265, y + 0.035]], LACQUER, { scale: [1.34, 1, 0.96] }, 12);
      s.cyl(0.1, 0.1, 0.03, GOLD, { at: [0, 0.8, 0.29], rot: [half, 0, 0] }, 12);
      for (const side of SIDES) for (const y of [0.86, 0.76]) s.box(0.24, 0.12, 0.34, y > 0.8 ? 0x3f74ff : LACQUER, { at: [0.45 * side, y, 0], rot: [0, 0, -0.34 * side] });
      P.head(s, 0x9b2230, { eyes: 0xfff2b0, glow: 1, mask: 0x7a1622 });
      for (const side of SIDES) s.cone(0.03, 0.1, BONE, { at: [0.075 * side, 1.09, 0.23], rot: [0, 0, 0] }, 5);
      P.kabuto(s, LACQUER, 0x3f74ff, GOLD, 1.35);
      P.banner(s, 0.24, -0.26, 0x3f74ff, 0xffffff, 0.16);
      P.banner(s, -0.24, -0.26, 0x3f74ff, 0xffffff, -0.16);
      P.leftArm(s, k);
      P.swingArm(s, k, () => P.glaive(s, 0x7a1f2b, 1.12));
    });
  },
};
const beasts: Crew = {
  melee(s) {
    const k: Look = { skin: OGRE, legs: 0x3a2a2a, boots: 0x2a1c1c, coat: OGRE, trim: BONE, belt: 0x2a1c1c, buckle: BONE, skirt: 0xd9a441, bulk: 1.12, sleeve: OGRE };
    P.body(s, k);
    for (const [x, y, r] of [[-0.12, 0.38, 0.3], [0.1, 0.34, -0.2], [0, 0.43, 0]] as const) s.box(0.09, 0.05, 0.02, INK, { at: [x, y, 0.27], rot: [0, 0, r] });
    s.lathe([[0.2, 0.9], [0.3, 0.93], [0.28, 1.0], [0.16, 1.0]], 0xe9e1d2, { scale: [1.1, 1, 0.95] }, 11);
    P.head(s, OGRE, { eyes: 0xffe14d, glow: 1, brow: INK, hair: 0x17121c });
    for (const side of SIDES) s.cone(0.026, 0.11, BONE, { at: [0.08 * side, 1.12, 0.22] }, 5);
    P.horns(s, BONE, 0.36, 0.07);
    P.leftArm(s, k);
    P.swingArm(s, k, () => P.kanabo(s, 0.92));
  },
  ranged(s) {
    const k: Look = { skin: 0x5a3b86, legs: 0x2a1c2e, boots: 0x211521, coat: 0x2f2338, trim: 0xe2463c, belt: 0xe2463c, sleeve: 0x5a3b86, skirt: 0x41304d };
    P.body(s, k);
    P.head(s, 0xf5efe4, { eyes: 0xff4a2e, glow: 1, brow: 0xe2463c, hair: 0x17121c });
    s.box(0.2, 0.035, 0.03, 0xe2463c, { at: [0, 1.075, 0.225] });
    s.horn([[0, 1.38, 0.14], [0, 1.54, 0.24], [0, 1.72, 0.22]], 0.06, 0.012, 0xffd34d);
    P.cape(s, 0.5, 0.5, 0xc7362f, [0, 0.96, -0.18]);
    P.aimArms(s, k, () => {
      P.musket(s, 0x7a1f2b, 0x2b2532, false);
      s.cyl(0.075, 0.034, 0.16, 0xd6a24c, { at: [0, 0.035, 0.94], rot: [half, 0, 0] }, 9);
      s.ball(0.05, 0xff8a2a, { at: [0, 0.035, 1.0], glow: 1 }, 6);
    });
  },
  cannon(s) {
    P.wheels(s, 0.34, 0.42, 0.06, 0x3a2a2a, 0xe2463c);
    s.box(0.56, 0.2, 1.0, 0x4a2a22, { at: [0, 0.46, -0.06] });
    for (const side of SIDES) for (const z of [-0.4, 0, 0.36]) s.horn([[0.28 * side, 0.5, z], [0.46 * side, 0.56, z + 0.04], [0.52 * side, 0.74, z + 0.08]], 0.05, 0.01, BONE);
    // a great horned skull spits the shot
    s.on(LIMB.barrel, [0, 0.8, 0]);
    s.ball(0.33, BONE, { at: [0, 0.94, 0.12], scale: [1, 0.88, 1.05], low: 0.72 }, 12);
    s.soft(0.38, 0.22, 0.42, BONE, { at: [0, 0.86, 0.46] });
    s.soft(0.32, 0.1, 0.4, 0xd9c9a6, { at: [0, 0.66, 0.42], rot: [0.24, 0, 0] });
    s.ball(0.11, 0xff5a1f, { at: [0, 0.75, 0.48], glow: 1 }, 8);
    for (const side of SIDES) {
      s.ball(0.082, INK, { at: [0.14 * side, 1.0, 0.36] }, 8);
      s.ball(0.045, 0xff5a1f, { at: [0.14 * side, 1.0, 0.42], glow: 1 }, 6);
      s.horn([[0.24 * side, 1.08, 0.06], [0.52 * side, 1.2, 0.1], [0.62 * side, 1.5, 0.3]], 0.1, 0.014, 0x3a2f35);
      for (const z of [0.52, 0.62]) s.cone(0.028, 0.1, CREAM, { at: [0.11 * side, 0.755, z], rot: [Math.PI, 0, 0] }, 4);
    }
    P.banner(s, 0, -0.5, 0xc7362f, INK, 0);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: 0xc23c30, legs: 0x2a1c1c, boots: 0x211515, coat: 0xc23c30, trim: GOLD, belt: 0x211515, buckle: GOLD, skirt: 0xe0a63a, bulk: 1.5, sleeve: 0xc23c30, glove: 0x3a2a2a };
      P.body(s, k);
      for (const [x, y, r] of [[-0.2, 0.36, 0.3], [0.16, 0.34, -0.2], [0, 0.42, 0]] as const) s.box(0.13, 0.06, 0.02, INK, { at: [x, y, 0.31], rot: [0, 0, r] });
      for (let i = 0; i < 9; i++) { const a = -2.5 + i * 0.63; s.ball(0.062, i % 2 ? 0xffd34d : 0x2a1c1c, { at: [Math.sin(a) * 0.29, 0.96 - Math.cos(a) * 0.06, Math.cos(a) * 0.24] }, 6); }
      P.head(s, 0xc23c30, { eyes: 0xffe14d, glow: 1, brow: INK });
      s.ball(0.3, 0xf2ead8, { at: [0, 1.2, -0.13], scale: [1.1, 1.05, 0.86], low: 0.7 }, 10);
      for (const side of SIDES) s.cone(0.034, 0.16, BONE, { at: [0.095 * side, 1.12, 0.22] }, 5);
      P.horns(s, 0x2d2430, 0.52, 0.1, 1.33, 1.25);
      P.cape(s, 0.8, 0.72, 0x2d2430, [0, 0.98, -0.22]);
      P.leftArm(s, k);
      P.swingArm(s, k, () => P.kanabo(s, 1.35));
    });
  },
};

// ================================================================ Marineford: ice-bay whalers and fortress guards
const FUR = 0xf3ede2, DEEP = 0x24619f;
const whalers: Crew = {
  melee(s) {
    const k: Look = { skin: SKIN, legs: 0x5c4433, boots: 0x4a3527, coat: DEEP, trim: FUR, belt: 0x4a3527, skirt: 0x1f5389, bulk: 1.12, glove: 0x4a3527 };
    P.body(s, k);
    s.lathe([[0.31, 0.29], [0.36, 0.26], [0.35, 0.2], [0.29, 0.22]], FUR, { scale: [1.12, 1, 0.92] }, 12);
    s.box(0.07, 0.4, 0.04, FUR, { at: [0, 0.76, 0.21] });
    P.head(s, SKIN, { brow: 0x9a5a24, beard: 0xc4762e });
    P.furHood(s, 0x1f5389, FUR);
    P.leftArm(s, k, () => P.roundShield(s, 0x3f8fdf, FUR, 0x8d99b0, 0.27));
    P.swingArm(s, k, () => P.harpoon(s), [0.8, 0, 0.3]);
  },
  ranged(s) {
    const k: Look = { skin: SKIN, legs: 0x46597a, boots: 0x4a3527, coat: 0x7fb6e8, trim: FUR, belt: 0x4a3527, skirt: 0x6aa3da, sleeve: 0x7fb6e8, glove: 0x4a3527 };
    P.body(s, k);
    s.lathe([[0.31, 0.29], [0.35, 0.26], [0.34, 0.2], [0.29, 0.22]], FUR, { scale: [1, 1, 0.84] }, 12);
    P.head(s, SKIN, { brow: 0x5b3a20 });
    P.furHood(s, 0x7fb6e8, FUR, FUR);
    P.aimArms(s, k, () => P.crossbow(s, 0x2a72bd));
    s.on(LIMB.body);
    s.ring(0.14, 0.035, 0xe0c79b, { at: [0, 0.76, -0.24], scale: [1, 1, 1.6] });
  },
  cannon(s) {
    // ice sledge with a harpoon ballista
    s.on(LIMB.body);
    for (const side of SIDES) s.horn([[0.32 * side, 0.09, -0.72], [0.32 * side, 0.05, -0.2], [0.32 * side, 0.05, 0.42], [0.32 * side, 0.3, 0.78], [0.3 * side, 0.46, 0.66]], 0.05, 0.035, 0xbfe6ff, {}, 6);
    for (const z of [-0.5, 0, 0.42]) s.bar([-0.32, 0.1, z], [0.32, 0.1, z], 0.03, 0.03, WOOD);
    s.box(0.6, 0.1, 1.15, WOOD, { at: [0, 0.27, -0.06] });
    s.soft(0.64, 0.16, 0.5, FUR, { at: [0, 0.36, -0.4] });
    s.cyl(0.09, 0.14, 0.4, IRON, { at: [0, 0.5, 0.1] }, 8);
    s.on(LIMB.barrel, [0, 0.74, 0.1]);
    s.box(0.16, 0.13, 1.1, 0x2a72bd, { at: [0, 0.76, 0.12], rot: [-0.1, 0, 0] });
    s.horn([[-0.66, 0.84, 0.16], [-0.36, 0.84, 0.52], [0, 0.83, 0.62], [0.36, 0.84, 0.52], [0.66, 0.84, 0.16]], 0.05, 0.05, 0xe8dcc0, {}, 7);
    s.bar([-0.66, 0.84, 0.16], [0, 0.82, -0.28], 0.012, 0.012, CREAM, {}, 4);
    s.bar([0.66, 0.84, 0.16], [0, 0.82, -0.28], 0.012, 0.012, CREAM, {}, 4);
    s.bar([0, 0.82, -0.28], [0, 0.93, 0.96], 0.032, 0.032, 0xe0c79b);
    s.cone(0.11, 0.34, 0xbfeaff, { at: [0, 0.945, 1.08], rot: [half - 0.09, 0, 0], glow: 0.35 }, 5);
    s.on(LIMB.body);
    for (const [x, z, h] of [[0.27, -0.6, 0.34], [-0.26, -0.62, 0.26], [0.1, -0.66, 0.2]] as const) s.cone(0.1, h, 0xc9f0ff, { at: [x, 0.36 + h / 2, z], glow: 0.25 }, 5);
    gunner(s, [0, 0.34, -0.5], () => {
      const k: Look = { skin: SKIN, legs: 0x5c4433, boots: 0x4a3527, coat: DEEP, trim: FUR, skirt: 0x1f5389 };
      P.body(s, k); P.head(s, SKIN, { brow: 0x9a5a24, beard: 0xc4762e }); P.furHood(s, 0x1f5389, FUR); P.leftArm(s, k); P.swingArm(s, k, () => P.harpoon(s), [0.3, 0, 0.24]);
    });
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: SKIN, legs: 0x4a3527, boots: 0x37271c, coat: DEEP, trim: FUR, belt: 0x37271c, skirt: 0xf1f5fb, bulk: 1.5, sleeve: 0xf1f5fb, glove: SKIN };
      P.body(s, k);
      s.lathe([[0.2, 0.88], [0.34, 0.92], [0.32, 1.02], [0.17, 1.02]], 0xf1f5fb, { scale: [1.32, 1, 1.08], low: 0.8 }, 12);
      P.head(s, SKIN, { brow: 0x9a5a24, beard: 0xc4762e });
      P.beastHood(s, 0xf6f8fc, 0xe3e9f3, 0x5cc8ff);
      P.cape(s, 0.86, 0.84, 0xf1f5fb, [0, 0.98, -0.22]);
      P.leftArm(s, k);
      // an anchor as a club
      P.swingArm(s, k, () => {
        s.cyl(0.036, 0.04, 1.15, 0x4d5a73, { at: [0, 0.36, 0] }, 7);
        s.ring(0.07, 0.022, 0x4d5a73, { at: [0, -0.26, 0] });
        s.ring(0.3, 0.062, 0x5f6d88, { at: [0, 0.92, 0], rot: [0, half, Math.PI], low: 0.8 }, Math.PI);
        for (const side of SIDES) s.cone(0.1, 0.24, 0xbfe6ff, { at: [0, 0.84, 0.3 * side], rot: [Math.PI + 0.3 * side, 0, 0], low: 0.85 }, 5);
        s.box(0.07, 0.07, 0.34, WOOD, { at: [0, 0.0, 0] });
      });
    }, 1.22);
  },
};
const COAT = 0xf4f7fd, CRIMSON = 0xc8202f, PLATE = 0x7586a3;
const guards: Crew = {
  melee(s) {
    const k: Look = { skin: SKIN, legs: 0x34405a, boots: 0x222a3d, coat: PLATE, trim: CRIMSON, belt: CRIMSON, skirt: COAT, bulk: 1.08, pads: COAT, sleeve: PLATE, glove: 0x34405a };
    P.body(s, k);
    P.head(s, SKIN, {});
    s.dome(0.262, 0.95, PLATE, { at: [0, 1.17, 0], scale: [1, 1.08, 1] }, 12);
    s.box(0.32, 0.055, 0.05, INK, { at: [0, 1.2, 0.236] });
    s.box(0.045, 0.24, 0.05, COAT, { at: [0, 1.13, 0.25] });
    s.horn([[0, 1.43, 0.04], [0, 1.64, -0.06], [0, 1.54, -0.3]], 0.07, 0.025, CRIMSON);
    P.cape(s, 0.5, 0.62, COAT, [0, 0.95, -0.19]);
    P.leftArm(s, k, () => P.towerShield(s, COAT, PLATE, CRIMSON));
    P.swingArm(s, k, () => P.saber(s));
  },
  ranged(s) {
    const k: Look = { skin: SKIN, legs: 0x34405a, boots: 0x222a3d, coat: COAT, trim: CRIMSON, belt: 0x34405a, skirt: COAT, pads: CRIMSON, sleeve: COAT, glove: 0x34405a };
    P.body(s, k);
    for (const side of SIDES) for (const y of [0.7, 0.79, 0.88]) s.ball(0.022, GOLD, { at: [0.075 * side, y, 0.215] }, 5);
    P.head(s, SKIN, { brow: 0x4a3322, hair: 0x4a3322 });
    s.cyl(0.235, 0.238, 0.15, COAT, { at: [0, 1.36, -0.02], rot: [-0.1, 0, 0] }, 13);
    s.cyl(0.242, 0.242, 0.05, CRIMSON, { at: [0, 1.31, -0.015], rot: [-0.1, 0, 0] }, 13);
    s.dome(0.23, 0.5, 0x222a3d, { at: [0, 1.29, 0.09], rot: [0.3, 0, 0], scale: [1, 0.16, 1] }, 10);
    s.ball(0.036, GOLD, { at: [0, 1.4, 0.215] }, 6);
    P.aimArms(s, k, () => P.musket(s, 0x3a3f52, 0x8fa0bd));
    P.cape(s, 0.36, 0.5, COAT, [0, 0.95, -0.17]);
  },
  cannon(s) {
    for (const z of [0.34, -0.36]) P.wheels(s, 0.24, 0.38, z, 0x34405a, CRIMSON, 6);
    s.box(0.56, 0.24, 1.15, COAT, { at: [0, 0.42, -0.02] });
    s.box(0.6, 0.07, 1.18, CRIMSON, { at: [0, 0.36, -0.02] });
    s.cyl(0.24, 0.3, 0.24, PLATE, { at: [0, 0.62, -0.05] }, 12);
    P.barrel(s, [0, 0.84, -0.02], 1.02, 0.115, 0x4a566f, GOLD, 0.12);
    P.barrel(s, [0.23, 0.76, -0.02], 0.95, 0.1, 0x4a566f, GOLD, 0.1);
    P.barrel(s, [-0.23, 0.76, -0.02], 0.95, 0.1, 0x4a566f, GOLD, 0.1);
    s.on(LIMB.body);
    s.plate([[-0.42, -0.2], [0.42, -0.2], [0.36, 0.24], [0, 0.34], [-0.36, 0.24]], 0.05, COAT, { at: [0, 0.78, -0.34] });
    P.anchor(s, CRIMSON, [0, 0.8, -0.38], 0.42);
    P.banner(s, 0.24, -0.5, COAT, CRIMSON);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: SKIN, legs: 0x4a566f, boots: 0x2b3448, coat: 0x8b9ab5, trim: GOLD, belt: GOLD, skirt: COAT, bulk: 1.42, pads: COAT, sleeve: 0x8b9ab5, glove: 0x4a566f };
      P.body(s, k);
      P.anchor(s, CRIMSON, [0, 0.78, 0.285], 0.42);
      P.head(s, SKIN, {});
      s.cyl(0.25, 0.265, 0.42, 0x8b9ab5, { at: [0, 1.18, 0] }, 12);
      s.dome(0.25, 0.5, 0x8b9ab5, { at: [0, 1.38, 0], scale: [1, 0.5, 1] }, 12);
      s.box(0.38, 0.05, 0.05, 0xff5a4a, { at: [0, 1.22, 0.238], glow: 0.9 });
      s.box(0.05, 0.26, 0.05, GOLD, { at: [0, 1.36, 0.23], rot: [-0.2, 0, 0] });
      for (const x of [-0.12, -0.04, 0.04, 0.12]) s.box(0.018, 0.13, 0.03, INK, { at: [x, 1.08, 0.247] });
      for (const side of SIDES) s.plate([[0, 0], [0.14, 0.12], [0.34, 0.32], [0.24, 0.05], [0.1, -0.1]].map(([x, y]) => [x * side, y] as const), 0.04, COAT, { at: [0.24 * side, 1.3, -0.02], rot: [0, 0.5 * side, 0] });
      P.cape(s, 0.82, 0.9, COAT, [0, 0.97, -0.22]);
      P.leftArm(s, k, () => P.towerShield(s, CRIMSON, GOLD, COAT, 1));
      P.swingArm(s, k, () => P.halberd(s, CRIMSON), [0.4, 0, 0.26]);
    });
  },
};

// ================================================================ Dressrosa: arena fighters and wind-up toys
const AZURE = 0x1f8fe0, SUN = 0xffc531;
const gladiators: Crew = {
  melee(s) {
    const k: Look = { skin: TAN, legs: TAN, boots: 0x8a5127, coat: TAN, trim: AZURE, belt: 0x8a5127, skirt: AZURE, sleeve: TAN, bulk: 1.1 };
    P.body(s, k);
    s.box(0.09, 0.5, 0.03, 0x8a5127, { at: [0, 0.76, 0.215], rot: [0, 0, 0.7] });
    for (let i = -2; i <= 2; i++) s.box(0.075, 0.2, 0.02, i % 2 ? SUN : 0x8a5127, { at: [i * 0.1, 0.4, 0.25 - Math.abs(i) * 0.02], rot: [-0.15, 0, 0] });
    s.dome(0.17, 0.6, BRASS, { at: [-0.32, 0.87, 0], rot: [0, 0, 0.5] }, 9);
    P.head(s, TAN, {});
    P.crestHelm(s, BRASS, AZURE);
    P.leftArm(s, k, () => P.roundShield(s, AZURE, SUN, BRASS, 0.3));
    P.swingArm(s, k, () => P.gladius(s));
  },
  ranged(s) {
    const k: Look = { skin: TAN, legs: TAN, boots: 0x8a5127, coat: CREAM, trim: AZURE, belt: SUN, skirt: CREAM, sleeve: TAN };
    P.body(s, k);
    s.box(0.13, 0.52, 0.03, AZURE, { at: [0, 0.76, 0.21], rot: [0, 0, -0.62] });
    P.head(s, TAN, { brow: 0x3b2414, hair: 0x3b2414 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9 - 2.7; s.ball(0.05, 0x5aa845, { at: [Math.sin(a) * 0.245, 1.3, Math.cos(a) * 0.235], scale: [1, 1.5, 0.6] }, 5); }
    P.aimArms(s, k, () => P.longbow(s, BRASS, STEEL));
    P.cape(s, 0.4, 0.62, AZURE, [0, 0.95, -0.17]);
    s.on(LIMB.body);
    s.cyl(0.08, 0.065, 0.4, 0x8a5127, { at: [0.13, 0.86, -0.27], rot: [0.12, 0, 0.34] }, 8);
  },
  cannon(s) {
    // chariot with a lion's head that throws bolts
    P.wheels(s, 0.36, 0.42, -0.04, BRASS, AZURE, 8);
    s.on(LIMB.body);
    s.lathe([[0.34, 0], [0.38, 0.12], [0.4, 0.34], [0.42, 0.36], [0.38, 0.36], [0.35, 0.12]], AZURE, { at: [0, 0.42, -0.18], scale: [0.95, 1.1, 1.05] }, 14);
    s.ring(0.4, 0.035, SUN, { at: [0, 0.82, -0.18], rot: [half, 0, 0], scale: [0.95, 1.05, 1] });
    s.cyl(0.34, 0.34, 0.05, 0x8a5127, { at: [0, 0.44, -0.18] }, 12);
    s.on(LIMB.barrel, [0, 0.72, 0.2]);
    s.ball(0.33, 0xb8651f, { at: [0, 0.76, 0.36], scale: [1.1, 1.08, 0.6], low: 0.7 }, 11);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; s.cone(0.09, 0.22, i % 2 ? 0xd97b24 : 0xb8651f, { at: [Math.sin(a) * 0.36, 0.76 + Math.cos(a) * 0.35, 0.34], rot: [0, 0, -a] }, 5); }
    s.ball(0.23, SUN, { at: [0, 0.78, 0.5], scale: [1, 0.95, 0.9] }, 10);
    s.soft(0.24, 0.17, 0.2, 0xffdf85, { at: [0, 0.7, 0.68] });
    s.cyl(0.08, 0.08, 0.12, INK, { at: [0, 0.66, 0.76], rot: [half, 0, 0] }, 9);
    s.cone(0.05, 0.3, STEEL, { at: [0, 0.66, 0.92], rot: [half, 0, 0] }, 5);
    for (const side of SIDES) { s.ball(0.04, INK, { at: [0.09 * side, 0.86, 0.69] }, 6); s.ball(0.06, SUN, { at: [0.2 * side, 0.98, 0.44] }, 6); }
    gunner(s, [0, 0.48, -0.22], () => {
      const k: Look = { skin: TAN, legs: TAN, boots: 0x8a5127, coat: TAN, trim: AZURE, belt: 0x8a5127, skirt: AZURE };
      P.body(s, k); P.head(s, TAN, {}); P.crestHelm(s, BRASS, AZURE); P.leftArm(s, k); P.swingArm(s, k, () => P.spear(s, AZURE), [0.3, 0, 0.24]); P.cape(s, 0.44, 0.6, AZURE);
    }, 0.72);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: 0xc68452, legs: 0xc68452, boots: BRASS, coat: 0xc68452, trim: AZURE, belt: SUN, skirt: AZURE, bulk: 1.52, sleeve: 0xc68452, glove: BRASS };
      P.body(s, k);
      s.box(0.12, 0.56, 0.03, 0x8a5127, { at: [0, 0.76, 0.26], rot: [0, 0, 0.75] });
      s.ball(0.085, SUN, { at: [0.02, 0.77, 0.29] }, 8);
      for (let i = -3; i <= 3; i++) s.box(0.09, 0.24, 0.02, i % 2 ? SUN : 0x8a5127, { at: [i * 0.115, 0.38, 0.3 - Math.abs(i) * 0.025], rot: [-0.15, 0, 0] });
      for (const side of SIDES) s.dome(0.21, 0.6, BRASS, { at: [0.42 * side, 0.88, 0], rot: [0, 0, -0.5 * side] }, 10);
      P.head(s, 0xc68452, {});
      P.crestHelm(s, SUN, 0x3bb0ff, 1.22);
      P.cape(s, 0.8, 0.88, AZURE, [0, 0.97, -0.22]);
      P.leftArm(s, k, () => P.roundShield(s, SUN, AZURE, BRASS, 0.38));
      P.swingArm(s, k, () => P.trident(s), [0.62, 0, 0.32]);
    });
  },
};
const TOY = 0xd62839, PORCELAIN = 0xffe6cf;
const toyFace = (s: Sculpt) => {
  P.head(s, PORCELAIN, { brow: 0x3b2414 });
  for (const side of SIDES) s.ball(0.045, 0xff7d86, { at: [0.14 * side, 1.12, 0.19], scale: [1, 1, 0.4] }, 7);
  s.box(0.1, 0.02, 0.02, TOY, { at: [0, 1.075, 0.228] });
};
const windKey = (s: Sculpt, y = 0.76, k = 1) => {
  s.on(LIMB.key, [0, y, -0.3]);
  s.cyl(0.03, 0.03, 0.2, BRASS, { at: [0, y, -0.28], rot: [half, 0, 0] }, 7);
  for (const side of SIDES) s.ring(0.085 * k, 0.03 * k, GOLD, { at: [0.105 * k * side, y, -0.38] });
};
const toys: Crew = {
  melee(s) {
    const k: Look = { skin: PORCELAIN, legs: 0xfdf6ea, boots: INK, coat: TOY, trim: GOLD, belt: 0xfdf6ea, pads: GOLD, sleeve: TOY, glove: 0xfdf6ea };
    P.body(s, k);
    for (const y of [0.7, 0.79, 0.88]) s.box(0.24, 0.026, 0.02, GOLD, { at: [0, y, 0.21] });
    for (const r of [0.62, -0.62]) s.box(0.055, 0.5, 0.025, 0xfdf6ea, { at: [0, 0.76, 0.2], rot: [0, 0, r] });
    toyFace(s);
    P.shako(s, 0x231a30, GOLD, TOY);
    P.leftArm(s, k);
    P.swingArm(s, k, () => P.saber(s));
    windKey(s);
  },
  ranged(s) {
    const k: Look = { skin: PORCELAIN, legs: 0xfdf6ea, boots: INK, coat: TOY, trim: GOLD, belt: 0xfdf6ea, pads: 0x2f9e6b, sleeve: TOY, glove: 0xfdf6ea };
    P.body(s, k);
    for (const side of SIDES) for (const y of [0.7, 0.79, 0.88]) s.ball(0.022, GOLD, { at: [0.08 * side, y, 0.215] }, 5);
    toyFace(s);
    P.shako(s, TOY, GOLD, 0xffffff, 0.28);
    P.aimArms(s, k, () => {
      P.musket(s, WOOD, 0xffd98a, false);
      s.ball(0.055, 0xb87433, { at: [0, 0.035, 0.92] }, 7);
    });
    windKey(s);
  },
  cannon(s) {
    // striped toy gun on a drum
    P.wheels(s, 0.32, 0.4, 0.06, SUN, 0x2f9e6b, 6);
    s.cyl(0.34, 0.34, 0.3, 0xfdf6ea, { at: [0, 0.46, -0.2] }, 14);
    for (const y of [0.33, 0.6]) s.cyl(0.36, 0.36, 0.05, TOY, { at: [0, y, -0.2] }, 14);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.bar([Math.sin(a) * 0.35, 0.35, -0.2 + Math.cos(a) * 0.35], [Math.sin(a + 0.4) * 0.35, 0.58, -0.2 + Math.cos(a + 0.4) * 0.35], 0.012, 0.012, 0x2f9e6b, {}, 4); }
    s.on(LIMB.barrel, [0, 0.82, 0]);
    s.group({ at: [0, 0.82, 0], rot: [half - 0.2, 0, 0] }, () => {
      for (let i = 0; i < 6; i++) s.cyl(0.19 - i * 0.008, 0.2 - i * 0.008, 0.16, i % 2 ? 0xfdf6ea : TOY, { at: [0, -0.26 + i * 0.16, 0], low: 0.8 }, 13);
      s.cyl(0.2, 0.17, 0.08, GOLD, { at: [0, 0.68, 0] }, 13);
      s.cyl(0.14, 0.14, 0.02, INK, { at: [0, 0.725, 0] }, 11);
      s.ball(0.2, TOY, { at: [0, -0.34, 0] }, 9);
    });
    windKey(s, 0.62, 1.5);
    gunner(s, [0, 0.6, -0.34], () => {
      const k: Look = { skin: PORCELAIN, legs: 0xfdf6ea, boots: INK, coat: TOY, trim: GOLD, belt: 0xfdf6ea, pads: GOLD, glove: 0xfdf6ea };
      P.body(s, k); toyFace(s); P.shako(s, 0x231a30, GOLD, TOY, 0.26); P.leftArm(s, k); P.swingArm(s, k, () => P.saber(s), [0.2, 0, 0.2]);
    }, 0.58);
  },
  super(s) {
    champion(s, () => {
      // nutcracker marshal
      const k: Look = { skin: PORCELAIN, legs: 0xfdf6ea, boots: INK, coat: TOY, trim: GOLD, belt: INK, pads: GOLD, sleeve: TOY, glove: 0xfdf6ea, bulk: 1.4, skirt: 0xb01f2e };
      P.body(s, k);
      for (const y of [0.68, 0.77, 0.86, 0.94]) s.box(0.4, 0.03, 0.02, GOLD, { at: [0, y, 0.265] });
      toyFace(s);
      s.box(0.24, 0.13, 0.08, 0xfdf6ea, { at: [0, 1.06, 0.22] });
      for (const x of [-0.08, -0.027, 0.027, 0.08]) s.box(0.012, 0.11, 0.085, INK, { at: [x, 1.06, 0.222] });
      for (const side of SIDES) s.horn([[0.02 * side, 1.15, 0.24], [0.14 * side, 1.14, 0.24], [0.24 * side, 1.22, 0.2]], 0.035, 0.01, 0xf4f4fa);
      P.shako(s, 0x231a30, GOLD, TOY, 0.44);
      P.cape(s, 0.74, 0.8, 0x2f9e6b, [0, 0.97, -0.21]);
      P.leftArm(s, k);
      P.swingArm(s, k, () => { P.hammer(s, 0xfdf6ea, TOY, 1.2); s.ball(0.05, GOLD, { at: [0, 0.98, 0] }, 6); });
      windKey(s, 0.7, 1.7);
    });
  },
};

// ================================================================ Egghead: laboratory droids and red-eye mechs
const SHELL = 0xf2f7ff, CYAN = 0x35e4ff, RUBY = 0xff3355;
const droidHead = (s: Sculpt, wide = 1) => {
  s.on(LIMB.head, [0, 0.98, 0]);
  s.soft(0.5 * wide, 0.36, 0.42, SHELL, { at: [0, 1.19, 0], low: 0.78 }, 12);
  s.soft(0.42 * wide, 0.2, 0.1, 0x0b1730, { at: [0, 1.19, 0.185] });
  for (const side of SIDES) s.ball(0.05, CYAN, { at: [0.1 * side * wide, 1.2, 0.225], scale: [0.8, 1.25, 0.5], glow: 1 }, 7);
  for (const side of SIDES) s.cyl(0.075, 0.075, 0.06, 0x2a7de1, { at: [0.26 * side * wide, 1.19, 0], rot: [0, 0, half] }, 9);
  s.bar([0.12, 1.34, -0.03], [0.17, 1.54, -0.06], 0.012, 0.01, DARK, {}, 5);
  s.ball(0.04, CYAN, { at: [0.17, 1.56, -0.06], glow: 1 }, 6);
};
/** Floats on a ring of light instead of legs. */
const hoverBase = (s: Sculpt, k = 1) => {
  s.on(LIMB.hover, [0, 0.4, 0]);
  s.lathe([[0.001, 0.98], [0.15, 0.97], [0.27, 0.86], [0.27, 0.66], [0.2, 0.46], [0.1, 0.34], [0.001, 0.33]], SHELL, { scale: [k, 1, k * 0.9], low: 0.7 }, 13);
  s.ring(0.24, 0.03, 0x2a7de1, { at: [0, 0.6, 0], rot: [half, 0, 0], scale: [k, k * 0.9, 1] });
  s.cyl(0.075, 0.075, 0.03, CYAN, { at: [0, 0.77, 0.245 * k], rot: [half, 0, 0], glow: 1 }, 9);
  s.ring(0.2, 0.035, CYAN, { at: [0, 0.24, 0], rot: [half, 0, 0], scale: [k, k, 1], glow: 1 });
  s.ring(0.12, 0.024, CYAN, { at: [0, 0.12, 0], rot: [half, 0, 0], scale: [k, k, 1], glow: 0.8 });
};
const droids: Crew = {
  melee(s) {
    const k: Look = { skin: SHELL, legs: SHELL, boots: DARK, coat: SHELL, trim: CYAN, sleeve: 0x2a7de1, glove: SHELL };
    hoverBase(s);
    droidHead(s);
    P.leftArm(s, k, () => P.hexShield(s, SHELL, 0x4fd9ff));
    P.swingArm(s, k, () => P.baton(s, CYAN));
  },
  ranged(s) {
    const k: Look = { skin: SHELL, legs: SHELL, boots: 0x2a7de1, coat: SHELL, trim: CYAN, belt: 0x2a7de1, buckle: CYAN, sleeve: SHELL, glove: DARK };
    P.body(s, k);
    s.cyl(0.07, 0.07, 0.03, CYAN, { at: [0, 0.78, 0.215], rot: [half, 0, 0], glow: 1 }, 9);
    droidHead(s, 0.94);
    P.aimArms(s, k, () => P.rayGun(s, SHELL, CYAN));
    s.on(LIMB.body);
    s.soft(0.34, 0.36, 0.17, 0x2a7de1, { at: [0, 0.8, -0.26] });
    for (const side of SIDES) s.cyl(0.05, 0.07, 0.12, DARK, { at: [0.1 * side, 0.59, -0.28] }, 7);
    for (const side of SIDES) s.cone(0.05, 0.14, CYAN, { at: [0.1 * side, 0.48, -0.28], rot: [Math.PI, 0, 0], glow: 1 }, 6);
  },
  cannon(s) {
    s.on(LIMB.hover, [0, 0.4, 0]);
    s.soft(0.82, 0.24, 1.15, SHELL, { at: [0, 0.4, -0.05], low: 0.72 }, 14);
    s.soft(0.6, 0.1, 0.86, 0x2a7de1, { at: [0, 0.53, -0.05] });
    for (const x of [-0.34, 0.34]) for (const z of [-0.42, 0.34]) {
      s.cyl(0.14, 0.17, 0.1, DARK, { at: [x, 0.3, z] }, 10);
      s.ring(0.12, 0.03, CYAN, { at: [x, 0.2, z], rot: [half, 0, 0], glow: 1 });
    }
    s.dome(0.27, 0.5, SHELL, { at: [0, 0.56, -0.12] }, 12);
    s.on(LIMB.barrel, [0, 0.76, 0]);
    s.soft(0.34, 0.3, 0.5, SHELL, { at: [0, 0.82, -0.06], low: 0.78 });
    for (const side of SIDES) {
      s.box(0.06, 0.16, 0.86, 0x2a7de1, { at: [0.12 * side, 0.86, 0.48], rot: [-0.08, 0, 0] });
      s.box(0.02, 0.05, 0.8, CYAN, { at: [0.085 * side, 0.87, 0.48], rot: [-0.08, 0, 0], glow: 1 });
    }
    s.ball(0.12, 0xb9fbff, { at: [0, 0.85, 0.24], glow: 1 }, 9);
    for (const z of [0.5, 0.74]) s.ring(0.17, 0.024, SHELL, { at: [0, 0.86 + z * 0.04, z] });
    s.on(LIMB.hover, [0, 0.4, 0]);
    s.bar([-0.3, 0.52, -0.5], [-0.38, 0.95, -0.6], 0.014, 0.01, DARK, {}, 5);
    s.ball(0.045, CYAN, { at: [-0.38, 0.97, -0.6], glow: 1 }, 6);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: SHELL, legs: SHELL, boots: 0x2a7de1, coat: SHELL, trim: CYAN, belt: 0x2a7de1, buckle: CYAN, bulk: 1.45, pads: 0x2a7de1, sleeve: DARK, glove: SHELL };
      P.body(s, k);
      s.cyl(0.13, 0.13, 0.05, 0x0b1730, { at: [0, 0.78, 0.26], rot: [half, 0, 0] }, 12);
      s.cyl(0.09, 0.09, 0.06, CYAN, { at: [0, 0.78, 0.265], rot: [half, 0, 0], glow: 1 }, 12);
      droidHead(s, 1.1);
      s.ring(0.27, 0.03, 0x2a7de1, { at: [0, 1.38, -0.02], rot: [half, 0, 0] });
      // second pair of arms with light blades
      s.on(LIMB.aim, [0, 0.86, 0]);
      for (const side of SIDES) {
        s.bar([0.4 * side, 0.92, -0.08], [0.66 * side, 1.08, 0.04], 0.05, 0.045, DARK);
        s.bar([0.66 * side, 1.08, 0.04], [0.6 * side, 1.0, 0.34], 0.045, 0.06, SHELL);
        s.cone(0.07, 0.56, CYAN, { at: [0.57 * side, 0.98, 0.64], rot: [half, 0, 0], scale: [1, 1, 0.35], glow: 1 }, 5);
      }
      P.leftArm(s, k, () => P.hexShield(s, SHELL, 0x4fd9ff));
      P.swingArm(s, k, () => P.hammer(s, 0x2a7de1, CYAN, 1.1));
      s.on(LIMB.body);
      for (const side of SIDES) s.soft(0.16, 0.42, 0.2, 0x2a7de1, { at: [0.16 * side, 0.86, -0.29], rot: [0.2, 0, 0.2 * side] });
    });
  },
};
const HULL = 0x4b3f5e, HULL_LIGHT = 0x8a7aa3;
const mechHead = (s: Sculpt) => {
  s.on(LIMB.head, [0, 0.98, 0]);
  s.box(0.38, 0.26, 0.36, HULL_LIGHT, { at: [0, 1.17, 0.0] });
  s.box(0.42, 0.09, 0.3, HULL, { at: [0, 1.31, -0.03], rot: [0.12, 0, 0] });
  s.box(0.3, 0.1, 0.08, 0x1b1328, { at: [0, 1.18, 0.17] });
  s.ball(0.062, RUBY, { at: [0, 1.18, 0.205], glow: 1 }, 8);
  s.box(0.24, 0.1, 0.16, HULL, { at: [0, 1.04, 0.13], rot: [0.3, 0, 0] });
  for (const side of SIDES) s.plate([[0, -0.05], [0.1, 0.0], [0.17, 0.26], [0.02, 0.1]].map(([x, y]) => [x * side, y] as const), 0.05, RUBY, { at: [0.18 * side, 1.29, -0.04] });
};
const mechBody = (s: Sculpt, k: Look) => {
  P.body(s, k);
  const b = k.bulk ?? 1;
  s.box(0.42 * b, 0.26, 0.2, HULL_LIGHT, { at: [0, 0.82, 0.1], rot: [0.08, 0, 0] });
  s.plate([[-0.09, 0], [0, -0.09], [0.09, 0], [0, 0.09]], 0.04, RUBY, { at: [0, 0.82, 0.215 + 0.02 * b], glow: 1 });
  for (const side of SIDES) s.box(0.09, 0.2, 0.12, DARK, { at: [0.13 * side * b, 0.97, -0.2], rot: [-0.3, 0, 0] });
  for (const side of SIDES) s.cyl(0.032, 0.032, 0.03, 0xff9a3d, { at: [0.13 * side * b, 1.08, -0.235], rot: [-0.3, 0, 0], glow: 1 }, 7);
};
const mechs: Crew = {
  melee(s) {
    const k: Look = { skin: HULL_LIGHT, legs: HULL, boots: HULL_LIGHT, coat: HULL, trim: RUBY, belt: DARK, buckle: RUBY, bulk: 1.14, pads: 0xc21f3d, sleeve: DARK, glove: HULL_LIGHT };
    mechBody(s, k);
    mechHead(s);
    P.leftArm(s, k);
    P.swingArm(s, k, () => {
      s.cyl(0.04, 0.04, 0.22, DARK, {}, 7);
      s.box(0.12, 0.06, 0.12, HULL_LIGHT, { at: [0, 0.12, 0] });
      s.plate([[-0.07, 0.14], [0.06, 0.14], [0.09, 0.7], [-0.02, 0.98], [-0.05, 0.62]], 0.035, 0xff5a78, { rot: [0, half, 0], glow: 0.9 });
    });
  },
  ranged(s) {
    const k: Look = { skin: HULL_LIGHT, legs: HULL, boots: HULL_LIGHT, coat: HULL, trim: RUBY, belt: DARK, buckle: RUBY, bulk: 1.05, sleeve: DARK, glove: HULL_LIGHT };
    mechBody(s, k);
    mechHead(s);
    P.aimArms(s, k, () => P.rayGun(s, 0xc21f3d, RUBY));
    s.on(LIMB.body);
    for (const side of SIDES) {
      s.box(0.19, 0.17, 0.32, 0xc21f3d, { at: [0.3 * side, 1.03, -0.05] });
      for (const [dx, dy] of [[-0.045, 0.035], [0.045, 0.035], [-0.045, -0.04], [0.045, -0.04]] as const) s.cone(0.032, 0.08, CREAM, { at: [0.3 * side + dx, 1.03 + dy, 0.13], rot: [half, 0, 0] }, 6);
    }
  },
  cannon(s) {
    // four-legged siege walker
    for (const side of SIDES) for (const [i, z] of ([[0, 0.34], [1, -0.4]] as const)) {
      s.on((side > 0) === (i === 0) ? LIMB.legL : LIMB.legR, [0.24 * side, 0.62, z]);
      s.bar([0.24 * side, 0.62, z], [0.5 * side, 0.56, z + (i ? -0.12 : 0.12)], 0.08, 0.07, HULL);
      s.bar([0.5 * side, 0.58, z + (i ? -0.12 : 0.12)], [0.5 * side, 0.08, z + (i ? -0.18 : 0.18)], 0.075, 0.045, HULL_LIGHT);
      s.soft(0.2, 0.1, 0.26, DARK, { at: [0.5 * side, 0.05, z + (i ? -0.17 : 0.2)] });
    }
    s.on(LIMB.body);
    s.soft(0.62, 0.34, 0.98, HULL, { at: [0, 0.7, -0.04] }, 12);
    s.box(0.5, 0.1, 0.7, 0xc21f3d, { at: [0, 0.86, -0.06] });
    s.box(0.3, 0.11, 0.06, 0x1b1328, { at: [0, 0.68, 0.45] });
    s.box(0.24, 0.045, 0.05, RUBY, { at: [0, 0.68, 0.475], glow: 1 });
    s.on(LIMB.barrel, [0, 1.02, 0]);
    s.soft(0.36, 0.28, 0.48, HULL_LIGHT, { at: [0, 1.03, -0.12] });
    s.group({ at: [0, 1.05, 0.05], rot: [half - 0.12, 0, 0] }, () => {
      s.cyl(0.11, 0.15, 0.62, DARK, { at: [0, 0.4, 0] }, 10);
      s.cyl(0.17, 0.12, 0.16, HULL_LIGHT, { at: [0, 0.76, 0] }, 10);
      for (const y of [0.24, 0.4, 0.56]) s.cyl(0.155, 0.155, 0.045, RUBY, { at: [0, y, 0], glow: 1 }, 10);
      s.cyl(0.115, 0.115, 0.03, 0xffb1c0, { at: [0, 0.84, 0], glow: 1 }, 10);
    });
    s.on(LIMB.body);
    for (const side of SIDES) s.cyl(0.06, 0.06, 0.3, DARK, { at: [0.2 * side, 0.95, -0.46], rot: [0.5, 0, 0] }, 7);
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: HULL_LIGHT, legs: HULL, boots: HULL_LIGHT, coat: HULL, trim: RUBY, belt: DARK, buckle: RUBY, bulk: 1.6, pads: 0xc21f3d, sleeve: DARK, glove: HULL };
      mechBody(s, k);
      mechHead(s);
      for (const side of SIDES) {
        const limb = side > 0 ? LIMB.arm : LIMB.swing;
        s.on(limb, [0.46 * side, 0.88, 0]);
        s.bar([0.46 * side, 0.88, 0], [0.62 * side, 0.7, 0.06], 0.11, 0.1, DARK);
        s.soft(0.32, 0.34, 0.42, HULL_LIGHT, { at: [0.64 * side, 0.6, 0.24] });
        s.box(0.26, 0.24, 0.14, 0xc21f3d, { at: [0.64 * side, 0.6, 0.47] });
        for (const dx of [-0.085, 0, 0.085]) s.box(0.06, 0.11, 0.12, 0xffa9b9, { at: [0.64 * side + dx, 0.6, 0.55], glow: 0.7 });
      }
      s.on(LIMB.body);
      for (const side of SIDES) s.plate([[0, -0.3], [0.13, -0.18], [0.36, 0.34], [0.1, 0.12]].map(([x, y]) => [x * side, y] as const), 0.05, 0xc21f3d, { at: [0.16 * side, 1.0, -0.3], rot: [0.2, 0, 0] });
    }, 1.2);
  },
};

// ================================================================ Elbaf: shield wall of the north and the wolf pack
const NORTH = 0x2f72c9, WOLF = 0x59606e, WAR = 0xb8242f;
const vikings: Crew = {
  melee(s) {
    const k: Look = { skin: SKIN, legs: 0x6d4a2c, boots: 0x4a3222, coat: 0x8fa0bb, trim: NORTH, belt: LEATHER, skirt: NORTH, bulk: 1.16, sleeve: NORTH, glove: LEATHER };
    P.body(s, k);
    for (const y of [0.68, 0.76, 0.84]) s.lathe([[0.25, y - 0.02], [0.268, y], [0.255, y + 0.02]], IRON, { scale: [1.16, 1, 0.88] }, 12);
    P.head(s, SKIN, { brow: 0xd98a2b, beard: 0xe8a033 });
    P.vikingHelm(s, 0x8794ab, GOLD);
    P.cape(s, 0.5, 0.42, 0xd9c7a4, [0, 0.97, -0.19]);
    P.leftArm(s, k, () => P.roundShield(s, NORTH, CREAM, 0x8794ab, 0.32));
    P.swingArm(s, k, () => P.axe(s));
  },
  ranged(s) {
    const k: Look = { skin: SKIN, legs: 0x6d4a2c, boots: 0x4a3222, coat: NORTH, trim: CREAM, belt: LEATHER, skirt: 0x255da8, sleeve: CREAM, glove: LEATHER };
    P.body(s, k);
    s.lathe([[0.19, 0.89], [0.28, 0.92], [0.27, 0.99], [0.15, 0.99]], 0xd9c7a4, { scale: [1, 1, 0.9] }, 11);
    P.head(s, SKIN, { brow: 0xd98a2b, hair: 0xe8a033 });
    for (const side of SIDES) s.horn([[0.2 * side, 1.14, -0.04], [0.28 * side, 0.98, 0.04], [0.25 * side, 0.78, 0.12]], 0.055, 0.03, 0xe8a033);
    P.vikingHelm(s, 0x8794ab, GOLD, undefined);
    for (const side of SIDES) s.plate([[0, -0.03], [0.1, 0.05], [0.24, 0.24], [0.17, 0.02], [0.08, -0.08]].map(([x, y]) => [x * side, y] as const), 0.035, CREAM, { at: [0.235 * side, 1.27, -0.02], rot: [0, 0.6 * side, 0] });
    P.aimArms(s, k, () => P.longbow(s, 0x8a5127, 0x8fe3ff, 0.6));
    s.on(LIMB.body);
    s.cyl(0.085, 0.07, 0.42, LEATHER, { at: [-0.12, 0.85, -0.26], rot: [0.12, 0, -0.35] }, 8);
  },
  cannon(s) {
    // longship on wheels
    for (const z of [0.32, -0.36]) P.wheels(s, 0.23, 0.4, z, WOOD_DARK, GOLD, 6);
    s.on(LIMB.body);
    s.group({ at: [0, 0.52, -0.02], scale: [0.66, 1, 1.4] }, () => { s.add(hull(), WOOD, {}); });
    for (const side of SIDES) for (const [i, z] of [0.24, -0.04, -0.32].entries()) {
      s.cyl(0.13, 0.13, 0.04, i % 2 ? CREAM : NORTH, { at: [0.37 * side, 0.62, z], rot: [0, 0, half] }, 11);
      s.ball(0.04, GOLD, { at: [0.395 * side, 0.62, z] }, 6);
    }
    s.horn([[0, 0.46, 0.56], [0, 0.66, 0.78], [0, 0.98, 0.8], [0, 1.2, 0.74]], 0.1, 0.085, WOOD, {}, 7);
    s.soft(0.17, 0.16, 0.32, WOOD, { at: [0, 1.26, 0.84], rot: [0.12, 0, 0] });
    s.horn([[0, 1.32, 0.66], [0, 1.46, 0.56], [0, 1.44, 0.42]], 0.045, 0.012, GOLD);
    for (const side of SIDES) s.ball(0.03, 0x8fe3ff, { at: [0.075 * side, 1.3, 0.88], glow: 1 }, 6);
    s.horn([[0, 0.46, -0.6], [0, 0.72, -0.84], [0, 1.0, -0.78], [0, 1.02, -0.62]], 0.09, 0.035, WOOD, {}, 7);
    P.barrel(s, [0, 0.82, 0.06], 0.92, 0.15, 0x4a5468, GOLD, 0.3);
    s.on(LIMB.body);
    s.bar([0, 0.5, -0.3], [0, 1.62, -0.3], 0.028, 0.022, WOOD_DARK);
    s.on(LIMB.cape, [0, 1.56, -0.3]);
    for (const [i, x] of [-0.24, -0.08, 0.08, 0.24].entries()) s.box(0.16, 0.5, 0.025, i % 2 ? CREAM : NORTH, { at: [x, 1.3, -0.3] });
  },
  super(s) {
    champion(s, () => {
      const k: Look = { skin: SKIN, legs: 0x5a4027, boots: 0x3d2a1c, coat: 0x9aabc6, trim: GOLD, belt: GOLD, skirt: NORTH, bulk: 1.55, pads: GOLD, sleeve: SKIN, glove: LEATHER };
      P.body(s, k);
      for (const y of [0.67, 0.76, 0.85]) s.lathe([[0.255, y - 0.022], [0.275, y], [0.26, y + 0.022]], IRON, { scale: [1.54, 1, 1.02] }, 12);
      s.cyl(0.095, 0.095, 0.04, 0x8fe3ff, { at: [0, 0.8, 0.285], rot: [half, 0, 0], glow: 0.9 }, 6);
      P.head(s, SKIN, { eyes: 0x9ff0ff, glow: 1, brow: 0xf0f0f4, beard: 0xf4f4f8 });
      P.vikingHelm(s, GOLD, 0xfff1b8, undefined);
      P.horns(s, BONE, 0.5, 0.09, 1.28, 1.2);
      P.cape(s, 0.88, 0.9, NORTH, [0, 0.98, -0.23]);
      s.on(LIMB.body);
      s.lathe([[0.22, 0.9], [0.35, 0.94], [0.33, 1.03], [0.2, 1.03]], 0xe6dcc6, { scale: [1.35, 1, 1.05], low: 0.78 }, 12);
      P.leftArm(s, k, () => P.roundShield(s, NORTH, GOLD, 0x9aabc6, 0.4));
      P.swingArm(s, k, () => P.axe(s, 0xe3f4ff, true, 1.25));
    }, 1.24);
  },
};
/** Open ship hull, pointed at both ends. */
function hull(): THREE.BufferGeometry {
  const s = new Sculpt();
  s.lathe([[0.001, -0.22], [0.3, -0.18], [0.5, 0.0], [0.56, 0.16], [0.5, 0.16], [0.42, 0.02], [0.001, -0.06]], WOOD, {}, 16);
  const g = s.build(), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i) / 0.56;
    pos.setX(i, pos.getX(i) * (1 - 0.35 * z * z));
    pos.setY(i, pos.getY(i) + Math.max(0, z * z) * 0.16);
  }
  for (const name of ['color', 'aLimb', 'aGlow']) g.deleteAttribute(name);
  g.computeVertexNormals();
  return g;
}
const wolves: Crew = {
  melee(s) {
    const k: Look = { skin: 0xd9a27a, legs: 0x3c3238, boots: WOLF, coat: 0xd9a27a, trim: WAR, belt: 0x2b2228, buckle: BONE, skirt: WOLF, bulk: 1.16, sleeve: 0xd9a27a, glove: 0x3c3238 };
    P.body(s, k);
    for (const [x, r] of [[-0.09, 0.3], [0.04, 0.3]] as const) s.box(0.05, 0.28, 0.02, WAR, { at: [x, 0.77, 0.222], rot: [0, 0, r] });
    P.head(s, 0xd9a27a, { eyes: 0xffdf6b, glow: 0.8, brow: INK, beard: 0x3a2a24 });
    for (const side of SIDES) s.box(0.035, 0.12, 0.02, WAR, { at: [0.09 * side, 1.12, 0.23] });
    P.beastHood(s, WOLF, 0xa9b0bd);
    P.cape(s, 0.56, 0.56, WOLF, [0, 0.97, -0.19]);
    P.leftArm(s, k, () => s.group({ rot: [0.5, 0, 0] }, () => P.axe(s, 0xffb0a0, false, 0.8)));
    P.swingArm(s, k, () => P.axe(s, STEEL, false, 0.95));
  },
  ranged(s) {
    // rune singer with antlers
    const k: Look = { skin: 0xd9a27a, legs: 0x3c3238, boots: 0x2b2228, coat: 0x5b2430, trim: BONE, belt: BONE, skirt: 0x471c26, sleeve: 0x5b2430, glove: 0x3c3238 };
    P.body(s, k);
    for (const [x, y] of [[-0.1, 0.86], [0, 0.82], [0.1, 0.86]] as const) s.cone(0.028, 0.1, BONE, { at: [x, y, 0.22], rot: [Math.PI, 0, 0] }, 4);
    P.head(s, BONE, { eyes: 0xff5b2e, glow: 1 });
    s.soft(0.18, 0.15, 0.2, BONE, { at: [0, 1.08, 0.2] });
    s.ball(0.28, 0x471c26, { at: [0, 1.2, -0.06], scale: [1, 1.02, 0.94] }, 11);
    for (const side of SIDES) {
      s.horn([[0.14 * side, 1.4, 0], [0.32 * side, 1.56, 0.02], [0.34 * side, 1.84, 0.08]], 0.04, 0.012, 0xcdb58a);
      s.horn([[0.28 * side, 1.54, 0.02], [0.44 * side, 1.62, 0.1], [0.48 * side, 1.74, 0.12]], 0.026, 0.01, 0xcdb58a, {}, 5);
    }
    P.cape(s, 0.46, 0.66, 0x471c26, [0, 0.96, -0.18]);
    P.aimArms(s, k, () => {
      s.cyl(0.028, 0.024, 1.15, WOOD_DARK, { at: [0, 0.08, 0.26], rot: [half - 0.5, 0, 0] }, 6);
      s.group({ at: [0, 0.38, 0.8] }, () => {
        s.ring(0.12, 0.03, 0xcdb58a, {}, Math.PI * 1.6);
        s.ball(0.085, 0xff6a2e, { glow: 1 }, 7);
      });
    });
  },
  cannon(s) {
    P.wheels(s, 0.34, 0.42, -0.06, 0x3c2a24, BONE, 6);
    s.box(0.5, 0.18, 1.1, 0x4f362a, { at: [0, 0.46, -0.06] });
    for (const side of SIDES) { s.bar([0.27 * side, 0.5, 0.36], [0.2 * side, 1.12, 0.0], 0.045, 0.04, 0x4f362a); s.bar([0.27 * side, 0.5, -0.44], [0.2 * side, 1.12, 0.0], 0.045, 0.04, 0x4f362a); }
    s.bar([-0.26, 1.12, 0], [0.26, 1.12, 0], 0.045, 0.045, IRON);
    // wolf's head ram on the front
    s.soft(0.36, 0.3, 0.34, WOLF, { at: [0, 0.62, 0.56] });
    s.soft(0.2, 0.15, 0.3, 0xa9b0bd, { at: [0, 0.56, 0.8] });
    s.ball(0.045, INK, { at: [0, 0.61, 0.95] }, 6);
    for (const side of SIDES) {
      s.cone(0.08, 0.2, WOLF, { at: [0.12 * side, 0.84, 0.5], rot: [-0.1, 0, -0.2 * side] }, 5);
      s.ball(0.035, 0xffb02e, { at: [0.09 * side, 0.68, 0.72], glow: 1 }, 6);
      s.cone(0.022, 0.09, BONE, { at: [0.06 * side, 0.46, 0.88], rot: [Math.PI, 0, 0] }, 4);
    }
    // throwing arm with a burning rock
    s.on(LIMB.swing, [0, 1.12, 0]);
    s.bar([0, 1.02, 0.34], [0, 1.4, -0.72], 0.05, 0.036, WOOD);
    s.box(0.24, 0.2, 0.2, IRON, { at: [0, 1.0, 0.38] });
    s.lathe([[0.001, -0.08], [0.15, -0.05], [0.2, 0.06], [0.17, 0.06], [0.001, 0]], 0x3c2a24, { at: [0, 1.46, -0.74] }, 10);
    s.ball(0.15, 0x4a3036, { at: [0, 1.58, -0.74] }, 7);
    for (const [x, z] of [[0.1, -0.68], [-0.1, -0.78], [0.02, -0.64]] as const) s.cone(0.06, 0.2, 0xff7a2a, { at: [x, 1.7, z], glow: 1 }, 5);
    P.banner(s, 0.24, -0.5, WAR, BONE);
  },
  super(s) {
    champion(s, () => {
      // man-wolf
      const k: Look = { skin: WOLF, legs: WOLF, boots: 0x3f444f, coat: 0x6b7382, trim: WAR, belt: 0x2b2228, buckle: BONE, skirt: WAR, bulk: 1.55, sleeve: WOLF, glove: 0x3f444f };
      P.body(s, k);
      s.soft(0.36, 0.34, 0.16, 0xc3c9d4, { at: [0, 0.8, 0.22] });
      s.on(LIMB.head, [0, 1.0, 0.04]);
      s.ball(0.27, WOLF, { at: [0, 1.2, 0.05] }, 11);
      s.ball(0.33, 0x474d59, { at: [0, 1.13, -0.13], scale: [1.15, 1.1, 0.9], low: 0.6 }, 10);
      s.soft(0.22, 0.17, 0.36, 0xc3c9d4, { at: [0, 1.13, 0.33] });
      s.soft(0.19, 0.06, 0.28, 0x8a2632, { at: [0, 1.035, 0.31], rot: [0.2, 0, 0] });
      s.ball(0.05, INK, { at: [0, 1.2, 0.5] }, 6);
      for (const side of SIDES) {
        s.cone(0.1, 0.3, WOLF, { at: [0.17 * side, 1.5, -0.02], rot: [-0.14, 0, -0.22 * side] }, 5);
        s.ball(0.045, 0xff4a2e, { at: [0.12 * side, 1.27, 0.26], glow: 1 }, 7);
        for (const z of [0.34, 0.44]) s.cone(0.022, 0.09, 0xffffff, { at: [0.075 * side, 1.045, z], rot: [Math.PI, 0, 0] }, 4);
      }
      for (const side of SIDES) {
        s.on(side > 0 ? LIMB.arm : LIMB.swing, [0.44 * side, 0.88, 0]);
        P.arm(s, k, side, [0.6 * side, 0.68, 0.1], [0.56 * side, 0.62, 0.42]);
        for (const dx of [-0.07, 0, 0.07]) s.horn([[0.56 * side + dx, 0.62, 0.47], [0.56 * side + dx, 0.6, 0.62], [0.56 * side + dx * 0.8, 0.5, 0.72]], 0.03, 0.006, 0xffe9d2, {}, 5);
      }
      s.on(LIMB.cape, [0, 0.62, -0.26]);
      s.horn([[0, 0.62, -0.26], [0.06, 0.52, -0.55], [0.02, 0.66, -0.86]], 0.09, 0.05, 0x474d59);
      s.ball(0.085, 0xc3c9d4, { at: [0.02, 0.68, -0.88] }, 7);
    }, 1.26);
  },
};

const CREWS: Record<MobaMapThemeId, readonly [Crew, Crew]> = {
  grandline_classic: [pirates, navy],
  wano_onigashima: [samurai, beasts],
  marineford_bay: [whalers, guards],
  dressrosa_colosseum: [gladiators, toys],
  egghead_future: [droids, mechs],
  elbaf_yggdrasil: [vikings, wolves],
};

/** Young kraken called by the crew that beat its mother. */
function kraken(s: Sculpt, team: 1 | 2) {
  const skin = team === 1 ? 0x2f86e8 : 0xe0453a, dark = team === 1 ? 0x1b4fa8 : 0x9e2130, belly = 0xffe2c4;
  s.on(LIMB.head, [0, 0.5, 0]);
  s.ball(0.42, skin, { at: [0, 0.98, -0.06], scale: [1, 1.24, 0.98], low: 0.6 }, 14);
  s.ball(0.36, skin, { at: [0, 0.62, 0.04], scale: [1.06, 0.8, 1] }, 12);
  for (const [x, y, z, r] of [[0.2, 1.32, 0.1, 0.07], [-0.24, 1.18, 0.12, 0.085], [0.04, 1.44, -0.08, 0.08], [0.3, 1.05, -0.02, 0.06], [-0.3, 0.92, -0.14, 0.07]] as const) s.ball(r, dark, { at: [x, y, z], scale: [1, 1, 0.6] }, 7);
  for (const side of SIDES) {
    s.ball(0.125, 0xfff6d8, { at: [0.17 * side, 0.74, 0.31], glow: 0.35 }, 9);
    s.ball(0.068, INK, { at: [0.165 * side, 0.73, 0.4], scale: [0.7, 1.2, 0.6] }, 7);
    s.soft(0.27, 0.07, 0.12, dark, { at: [0.17 * side, 0.86, 0.37], rot: [0.1, 0, 0.36 * side] });
  }
  s.cone(0.085, 0.17, 0x2a1c26, { at: [0, 0.5, 0.41], rot: [2.2, 0, 0] }, 6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39, sx = Math.sin(a), sz = Math.cos(a), up = i % 2 ? 0.24 : 0.12;
    const at = (r: number, y: number, twist = 0): readonly [number, number, number] => [Math.sin(a + twist) * r, y, Math.cos(a + twist) * r];
    s.on(LIMB.tentacle, [sx * 0.2, 0.4, sz * 0.2]);
    s.horn([at(0.16, 0.46), at(0.42, 0.3), at(0.66, 0.08, 0.16), at(0.9, 0.12, 0.34), at(0.98, 0.12 + up, 0.52), at(0.88, 0.2 + up, 0.62)], 0.135, 0.022, skin, { low: 0.62 }, 8);
    for (const [r, t] of [[0.5, 0.05], [0.68, 0.17], [0.86, 0.31]] as const) s.ball(0.05, belly, { at: at(r + 0.03, r > 0.8 ? 0.04 : 0.1, t), scale: [1, 0.55, 1] }, 5);
  }
}

/** Shape of one minion, ready for instancing. */
export function minionGeometry(theme: MobaMapThemeId, team: 1 | 2, kind: MinionKind): THREE.BufferGeometry {
  const s = new Sculpt();
  if (kind === 'mini_kraken') kraken(s, team);
  else if (kind in BROOD_DRAW) BROOD_DRAW[kind as KrakenKind](s, team);
  else (CREWS[theme] ?? CREWS.grandline_classic)[team - 1][kind as keyof Crew](s);
  return s.build();
}

/** A few boxes for minions too far away to make out. */
export function minionFarGeometry(team: 1 | 2, kind: MinionKind): THREE.BufferGeometry {
  const s = new Sculpt(), main = team === 1 ? 0x3b8df2 : 0xe8443a, dark = team === 1 ? 0x1d4f9e : 0x8f1f26;
  if (kind === 'cannon') { s.box(0.7, 0.45, 1.2, dark, { at: [0, 0.4, 0] }); s.box(0.32, 0.32, 1.1, main, { at: [0, 0.8, 0.2] }); }
  else {
    const k = kind === 'super' || kind === 'kraken_cannon' ? 1.3 : kind === 'mini_kraken' || kind === 'kraken_brute' || kind === 'kraken_king' ? 1.5 : 1;
    s.box(0.6 * k, 0.9 * k, 0.45 * k, dark, { at: [0, 0.45 * k, 0] });
    s.box(0.5 * k, 0.5 * k, 0.5 * k, main, { at: [0, 1.15 * k, 0] });
  }
  const g = s.build();
  g.deleteAttribute('aLimb');
  g.deleteAttribute('aGlow');
  return g;
}

/** Colour of what a crew fires: [marksman, war machine]. */
const SHOTS: Record<MobaMapThemeId, readonly [readonly [number, number], readonly [number, number]]> = {
  grandline_classic: [[0xffb347, 0xff9a3c], [0xffe08a, 0xff8a4a]],
  wano_onigashima: [[0x9ec5ff, 0xffa23a], [0xff7a3a, 0xff5a26]],
  marineford_bay: [[0x9fe8ff, 0x9fe8ff], [0xffe6a0, 0xffa04a]],
  dressrosa_colosseum: [[0xffe27a, 0xffe27a], [0xff7a8a, 0xffb347]],
  egghead_future: [[0x35e4ff, 0x35e4ff], [0xff3355, 0xff3355]],
  elbaf_yggdrasil: [[0x8fe3ff, 0xffb35a], [0xff6a2e, 0xff6a2e]],
};
export function shotLook(theme: MobaMapThemeId, team: 1 | 2, machine: boolean, kraken = false): { hex: number; size: number; arc: boolean } {
  if (kraken) return { hex: broodGlow(team), size: machine ? 0.72 : 0.5, arc: machine };
  const hex = (SHOTS[theme] ?? SHOTS.grandline_classic)[team - 1][machine ? 1 : 0];
  // laboratory guns and ballistas shoot straight
  const straight = theme === 'egghead_future' || (team === 1 && (theme === 'marineford_bay' || theme === 'dressrosa_colosseum'));
  return { hex, size: machine ? (straight ? 0.62 : 0.55) : 0.4, arc: machine && !straight };
}
