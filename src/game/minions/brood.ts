import { LIMB, Sculpt, type V3 } from './kit';
import * as P from './parts';
import type { Look } from './parts';

/**
 * The kraken legion: what the minions of a crew turn into once it has beaten the last kraken.
 * Same roles as before, so everybody still reads the lane at a glance; the team's colour is their skin.
 */
export type KrakenKind = 'kraken_blade' | 'kraken_gunner' | 'kraken_cannon' | 'kraken_brute' | 'kraken_king';

interface Brood { skin: number; dark: number; belly: number; glow: number; cloth: number; plate: number }
const BROOD: Record<1 | 2, Brood> = {
  1: { skin: 0x2a80ea, dark: 0x123c8c, belly: 0xb4e4ff, glow: 0x36c6ff, cloth: 0x0f2c6b, plate: 0x33466b },
  2: { skin: 0xe03d38, dark: 0x74142a, belly: 0xffdcae, glow: 0xffa12e, cloth: 0x5a0e20, plate: 0x5a3038 },
};
export const broodGlow = (team: 1 | 2): number => BROOD[team].glow;

const { BONE, BRASS, DARK, GOLD, INK } = P;
const SIDES = [1, -1] as const;
const TAU = Math.PI * 2;
const around = (a: number) => (r: number, y: number, twist = 0): V3 => [Math.sin(a + twist) * r, y, Math.cos(a + twist) * r];

/** Short arms instead of legs; they paddle by themselves and quicker while it walks. */
function walkers(s: Sculpt, c: Brood, k = 1) {
  for (let i = 0; i < 8; i++) {
    const at = around((i / 8) * TAU + 0.39);
    s.on(LIMB.tentacle, at(0.12 * k, 0.42 * k));
    s.horn([at(0.1 * k, 0.5 * k), at(0.27 * k, 0.36 * k), at(0.4 * k, 0.1 * k, 0.12), at(0.55 * k, 0.055 * k, 0.3), at(0.64 * k, (i % 2 ? 0.22 : 0.13) * k, 0.46)], 0.112 * k, 0.02 * k, c.skin, { low: 0.52 }, 7);
    s.ball(0.036 * k, c.belly, { at: at(0.46 * k, 0.06 * k, 0.17), scale: [1, 0.6, 1] }, 5);
  }
}

/** Trunk in a gold-rimmed breastplate with a glowing stone, and spiked shoulders. */
function trunk(s: Sculpt, c: Brood) {
  walkers(s, c);
  s.on(LIMB.body);
  s.lathe([[0.001, 0.36], [0.21, 0.4], [0.23, 0.54], [0.22, 0.62], [0.28, 0.8], [0.26, 0.93], [0.14, 0.99], [0.001, 1.0]], c.dark, { scale: [1.08, 1, 0.88] }, 12);
  s.lathe([[0.245, 0.5], [0.262, 0.54], [0.258, 0.6], [0.24, 0.62]], GOLD, { scale: [1.06, 1, 0.88] }, 12);
  s.soft(0.44, 0.31, 0.16, c.plate, { at: [0, 0.78, 0.16] });
  s.box(0.4, 0.035, 0.05, GOLD, { at: [0, 0.915, 0.2] });
  s.ball(0.066, c.glow, { at: [0, 0.78, 0.245], glow: 1 }, 7);
  s.ring(0.082, 0.02, GOLD, { at: [0, 0.78, 0.235] });
  for (const side of SIDES) {
    s.dome(0.15, 0.55, GOLD, { at: [0.31 * side, 0.875, 0], rot: [0, 0, -0.55 * side], scale: [1.08, 0.78, 1.14] }, 9);
    s.cone(0.042, 0.2, BONE, { at: [0.42 * side, 1.0, 0], rot: [0, 0, -0.75 * side] }, 5);
  }
}

/** Swollen head with a frown, lamp eyes and a beard of four arms. The hat comes after it. */
function face(s: Sculpt, c: Brood) {
  s.on(LIMB.head, [0, 0.98, 0]);
  s.ball(0.3, c.skin, { at: [0, 1.32, -0.09], scale: [1, 1.2, 1.08], low: 0.58 }, 13);
  s.ball(0.255, c.skin, { at: [0, 1.12, 0.035], scale: [1.08, 0.84, 1] }, 11);
  for (const [x, y, z, r] of [[0.17, 1.52, 0.06, 0.05], [-0.2, 1.42, 0.05, 0.06], [0.24, 1.3, -0.1, 0.05], [-0.1, 1.6, -0.1, 0.055]] as const) s.ball(r, c.dark, { at: [x, y, z], scale: [1, 1, 0.6] }, 6);
  for (const side of SIDES) {
    s.ball(0.072, 0xfff0a8, { at: [0.115 * side, 1.17, 0.235], glow: 0.9 }, 8);
    s.ball(0.034, INK, { at: [0.108 * side, 1.165, 0.295], scale: [0.6, 1.35, 0.6] }, 6);
    s.soft(0.18, 0.055, 0.1, c.dark, { at: [0.115 * side, 1.248, 0.265], rot: [0.12, 0, 0.44 * side] });
  }
  for (const x of [-0.14, -0.048, 0.048, 0.14]) s.horn([[x, 1.04, 0.22], [x * 1.3, 0.92, 0.32], [x * 1.65, 0.8, 0.27]], 0.05, 0.013, c.skin, { low: 0.6 }, 5);
}

const suit = (c: Brood): Look => ({ skin: c.skin, legs: c.dark, boots: c.dark, coat: c.dark, trim: GOLD, sleeve: c.skin, glove: c.skin, bulk: 1.12 });

/** The body all larger ones share: a big soft head on eight long arms. */
function great(s: Sculpt, c: Brood, skin = c.skin, dark = c.dark, belly = c.belly) {
  s.on(LIMB.head, [0, 0.5, 0]);
  s.ball(0.42, skin, { at: [0, 0.98, -0.08], scale: [1, 1.2, 1], low: 0.58 }, 14);
  s.ball(0.36, skin, { at: [0, 0.62, 0.04], scale: [1.08, 0.8, 1] }, 12);
  for (const side of SIDES) {
    s.ball(0.125, 0xffeeb0, { at: [0.17 * side, 0.75, 0.31], glow: 0.85 }, 9);
    s.ball(0.062, INK, { at: [0.162 * side, 0.74, 0.4], scale: [0.55, 1.35, 0.6] }, 7);
    s.soft(0.29, 0.08, 0.14, dark, { at: [0.17 * side, 0.88, 0.37], rot: [0.1, 0, 0.42 * side] });
  }
  // a grin full of teeth
  s.soft(0.38, 0.12, 0.1, 0x240814, { at: [0, 0.55, 0.36] });
  for (const x of [-0.14, -0.07, 0, 0.07, 0.14]) s.cone(0.03, 0.085, BONE, { at: [x, 0.58, 0.41 - Math.abs(x) * 0.25], rot: [Math.PI, 0, 0] }, 4);
  for (let i = 0; i < 8; i++) {
    const at = around((i / 8) * TAU + 0.39), up = i % 2 ? 0.26 : 0.13, a = (i / 8) * TAU + 0.39;
    s.on(LIMB.tentacle, [Math.sin(a) * 0.2, 0.4, Math.cos(a) * 0.2]);
    s.horn([at(0.16, 0.46), at(0.42, 0.3), at(0.66, 0.08, 0.16), at(0.9, 0.12, 0.34), at(0.98, 0.12 + up, 0.52), at(0.88, 0.2 + up, 0.62)], 0.14, 0.022, skin, { low: 0.55 }, 8);
    for (const [r, t] of [[0.5, 0.05], [0.68, 0.17], [0.86, 0.31]] as const) s.ball(0.052, belly, { at: at(r + 0.03, r > 0.8 ? 0.04 : 0.1, t), scale: [1, 0.55, 1] }, 5);
  }
}

/** Long horns swept up and forward, banded like those of the last kraken. */
function greatHorns(s: Sculpt, hex: number, y: number, k: number) {
  for (const side of SIDES) s.horn([[0.28 * side, y, 0.06], [0.52 * side, y + 0.12 * k, 0.12], [0.6 * side, y + 0.42 * k, 0.18], [0.46 * side, y + 0.74 * k, 0.3]], 0.095 * k, 0.014, hex, { low: 0.42 }, 7);
}

function crown(s: Sculpt, gem: number, y: number, r: number, points = 7) {
  s.lathe([[r, -0.02], [r * 1.05, 0.0], [r * 1.08, 0.11], [r * 1.0, 0.12], [r * 0.96, 0.02]], GOLD, { at: [0, y, -0.06] }, 14);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * TAU, x = Math.sin(a) * r * 1.03, z = Math.cos(a) * r * 1.03 - 0.06, tall = i % 2 ? 0.17 : 0.27;
    s.cone(0.05, tall, GOLD, { at: [x, y + 0.11 + tall / 2, z], rot: [Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16] }, 4);
    s.ball(0.035, gem, { at: [x * 1.06, y + 0.055, (z + 0.06) * 1.06 - 0.06], glow: 0.9 }, 6);
  }
}

/** Two front arms that strike, each with something heavy in it. */
function strikers(s: Sculpt, skin: number, held: (side: 1 | -1) => void) {
  for (const side of SIDES) {
    s.on(side > 0 ? LIMB.arm : LIMB.swing, [0.3 * side, 0.72, 0.1]);
    s.horn([[0.26 * side, 0.62, 0.1], [0.62 * side, 0.7, 0.2], [0.78 * side, 1.02, 0.3], [0.68 * side, 1.3, 0.46]], 0.13, 0.055, skin, { low: 0.6 }, 8);
    s.group({ at: [0.68 * side, 1.3, 0.46] }, () => held(side));
  }
}

export const BROOD_DRAW: Record<KrakenKind, (s: Sculpt, team: 1 | 2) => void> = {
  kraken_blade(s, team) {
    const c = BROOD[team], k = suit(c);
    trunk(s, c);
    face(s, c);
    s.dome(0.315, 0.44, c.plate, { at: [0, 1.36, -0.09], scale: [1, 1.16, 1.08] }, 12);
    s.ring(0.31, 0.034, GOLD, { at: [0, 1.4, -0.09], rot: [Math.PI / 2, 0, 0], scale: [1, 1.06, 1] });
    P.horns(s, BONE, 0.4, 0.066, 1.45, 1.15);
    P.leftArm(s, k, () => P.roundShield(s, c.cloth, c.skin, GOLD, 0.31));
    P.swingArm(s, k, () => P.cutlass(s, GOLD, 1.3));
    P.cape(s, 0.5, 0.52, c.cloth, [0, 0.96, -0.2]);
  },
  kraken_gunner(s, team) {
    const c = BROOD[team], k = suit(c);
    trunk(s, c);
    face(s, c);
    s.group({ at: [0, 0.22, -0.04], scale: [1.12, 1.05, 1.1] }, () => P.bicorne(s, c.cloth, GOLD, c.glow));
    P.aimArms(s, k, () => {
      // blunderbuss that fires glowing ink out of a glass flask
      s.box(0.09, 0.16, 0.28, P.WOOD_DARK, { at: [0, -0.05, -0.1], rot: [-0.24, 0, 0] });
      s.cyl(0.066, 0.07, 0.56, DARK, { at: [0, 0.03, 0.34], rot: [Math.PI / 2, 0, 0] }, 9);
      s.cyl(0.17, 0.066, 0.24, BRASS, { at: [0, 0.03, 0.72], rot: [Math.PI / 2, 0, 0] }, 11);
      s.ring(0.17, 0.026, GOLD, { at: [0, 0.03, 0.84] });
      s.cyl(0.12, 0.12, 0.03, c.glow, { at: [0, 0.03, 0.83], rot: [Math.PI / 2, 0, 0], glow: 1 }, 10);
      s.ball(0.115, c.glow, { at: [0, 0.18, 0.2], glow: 0.85 }, 8);
      s.cyl(0.05, 0.075, 0.06, GOLD, { at: [0, 0.305, 0.2] }, 7);
    });
    P.cape(s, 0.46, 0.5, c.cloth, [0, 0.96, -0.2]);
  },
  kraken_cannon(s, team) {
    const c = BROOD[team];
    great(s, c);
    s.on(LIMB.head, [0, 0.5, 0]);
    // the gun is lashed to its head
    for (const z of [-0.26, 0.16]) s.ring(0.37, 0.045, P.LEATHER, { at: [0, 1.14, z], rot: [0.1, 0, 0], scale: [1.08, 1.04, 1] });
    s.soft(0.42, 0.14, 0.62, P.WOOD_DARK, { at: [0, 1.47, -0.02] });
    P.barrel(s, [0, 1.66, -0.02], 1.25, 0.235, DARK, GOLD, 0.12, c.glow);
    s.on(LIMB.head, [0, 0.5, 0]);
    for (const side of SIDES) s.horn([[0.32 * side, 1.12, 0.12], [0.56 * side, 1.2, 0.2], [0.54 * side, 1.44, 0.36]], 0.075, 0.014, BONE, { low: 0.5 }, 6);
  },
  kraken_brute(s, team) {
    const c = BROOD[team];
    great(s, c);
    s.on(LIMB.head, [0, 0.5, 0]);
    s.dome(0.44, 0.42, c.plate, { at: [0, 1.0, -0.08], scale: [1, 1.2, 1.02] }, 13);
    s.ring(0.435, 0.045, GOLD, { at: [0, 1.12, -0.08], rot: [Math.PI / 2, 0, 0] });
    s.ball(0.085, c.glow, { at: [0, 1.16, 0.36], glow: 1 }, 8);
    greatHorns(s, BONE, 1.14, 0.95);
    s.cone(0.07, 0.34, GOLD, { at: [0, 1.66, -0.08] }, 5);
    strikers(s, c.skin, (side) => {
      s.group({ rot: [0.5, 0.3 * side, 0], scale: 1.15 }, () => P.anchor(s, GOLD, [0, 0.14, 0], 0.86));
    });
  },
  kraken_king(s, team) {
    const c = BROOD[team], hide = team === 1 ? 0x173a94 : 0x7a1424;
    great(s, c, hide, c.skin, c.glow);
    // molten cracks in the team's colour
    for (const [a, y, h] of [[0.7, 0.96, 0.3], [-0.75, 1.0, 0.34], [1.5, 0.9, 0.4], [-1.55, 0.94, 0.36], [2.5, 1.0, 0.4], [-2.4, 0.98, 0.34]] as const) {
      const at = (da: number, dy: number, r: number): V3 => [Math.sin(a + da) * r, y + dy, Math.cos(a + da) * r - 0.08];
      s.bar(at(0, 0, 0.425), at(0.22, h * 0.5, 0.41), 0.02, 0.017, c.glow, { glow: 1 }, 4);
      s.bar(at(0.22, h * 0.5, 0.41), at(0.02, h * 0.95, 0.36), 0.017, 0.01, c.glow, { glow: 1 }, 4);
      s.bar(at(0.22, h * 0.5, 0.41), at(0.5, h * 0.62, 0.4), 0.014, 0.008, c.glow, { glow: 1 }, 4);
    }
    s.on(LIMB.head, [0, 0.5, 0]);
    greatHorns(s, team === 1 ? 0x9fdcff : 0xff9a3a, 1.08, 1.1);
    crown(s, c.glow, 1.32, 0.34, 8);
    // a ship's wheel of gold behind the head
    s.group({ at: [0, 1.22, -0.5], rot: [-0.12, 0, 0] }, () => {
      s.ring(0.72, 0.05, GOLD);
      s.ring(0.5, 0.026, GOLD);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.2, x = Math.sin(a), y = Math.cos(a);
        s.bar([x * 0.2, y * 0.2, 0], [x * 0.9, y * 0.9, 0], 0.03, 0.024, GOLD, {}, 5);
        s.ball(0.055, c.glow, { at: [x * 0.94, y * 0.94, 0], glow: 0.9 }, 6);
      }
    });
    strikers(s, hide, (side) => {
      if (side > 0) s.group({ rot: [0.5, 0.3, 0], scale: 1.1 }, () => P.anchor(s, GOLD, [0, 0.14, 0], 0.86));
      else s.group({ rot: [0.62, 0, 0], scale: 1.18 }, () => P.trident(s, GOLD));
    });
  },
};
