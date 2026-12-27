import { design, type Design } from './stamp';
import { seeded } from './noise';
import { stone } from './props';
import type { V3 } from '../minions/kit';

const q = Math.PI / 2;
const once = <T,>(make: () => T) => { let made: T | null = null; return () => (made ??= make()); };

/** What lies around the lairs of the jungle: two pieces for every kind of beast, about two metres wide. */
const LAIRS: Record<string, () => readonly [Design, Design]> = {
  // gnawed bones and a post full of claw marks
  wolves: once(() => {
    const bone = (s: Parameters<Parameters<typeof design>[0]>[0], a: V3, b: V3, r: number) => { s.bar(a, b, r, r, 0xf1e6cf); for (const p of [a, b]) for (const k of [-1, 1]) s.ball(r * 1.5, 0xf1e6cf, { at: [p[0] + k * r, p[1], p[2] - k * r * 0.4] }, 7); };
    return [design((s) => {
      const r = seeded(301);
      stone(s, r, 0.72, 0.75, 0x6f7583, [-0.3, 0, -0.2]); stone(s, r, 0.46, 0.5, 0x868c9a, [0.48, 0, -0.3]); stone(s, r, 0.4, 0.42, 0x7a808e, [-0.28, 0.62, -0.2]);
      s.lathe([[0.16, 0], [0.26, 0.16], [0.27, 0.32], [0.14, 0.46], [0.02, 0.48]], 0xf4ead6, { at: [0.36, 0.02, 0.46], rot: [0.5, 0, 0.1] }, 9); s.box(0.24, 0.12, 0.26, 0xe6d8bd, { at: [0.37, 0.12, 0.72] });
      for (const x of [-0.09, 0.09]) s.ball(0.065, 0x2b2430, { at: [0.37 + x, 0.29, 0.72], ink: 0 }, 7);
      bone(s, [-0.75, 0.08, 0.5], [-0.1, 0.1, 0.72], 0.06); bone(s, [-0.5, 0.17, 0.75], [-0.2, 0.1, 0.35], 0.05);
    }), design((s) => {
      const r = seeded(302);
      s.cyl(0.24, 0.34, 1.7, 0x7a5236, { at: [0, 0.8, 0], rot: [0.05, 0, 0.1], low: 0.5 }, 8); s.cone(0.25, 0.42, 0xe2b98a, { at: [-0.1, 1.84, 0.05], rot: [0.05, 0, 0.4] }, 7);
      for (let i = 0; i < 3; i++) s.box(0.06, 0.66, 0.05, 0xffdfb0, { at: [-0.17 + i * 0.14, 1.02 - i * 0.05, 0.29], rot: [0.03, 0, 0.42], ink: 0 });
      stone(s, r, 0.46, 0.36, 0x6f7583, [0.42, 0, 0.16]); stone(s, r, 0.34, 0.3, 0x868c9a, [-0.46, 0, 0.1]);
      bone(s, [0.02, 0.07, 0.62], [0.62, 0.09, 0.8], 0.06);
    })];
  }),
  // coral, shells and a pearl
  giant_crab: once(() => {
    const coral = (s: Parameters<Parameters<typeof design>[0]>[0], x: number, z: number, k: number, hex: number) => { for (const [a, h, b] of [[-0.42, 1.2, 0.5], [0.05, 1.5, 0.3], [0.5, 1.05, 0.55]] as const) { s.horn([[x, 0, z], [x + a * 0.4 * k, h * 0.4 * k, z], [x + a * k, h * k, z + 0.1]], 0.15 * k, 0.09 * k, hex); s.horn([[x + a * 0.55 * k, h * 0.55 * k, z], [x + (a + b * 0.5) * k, h * 0.78 * k, z + 0.16], [x + (a + b * 0.45) * k, h * 0.98 * k, z + 0.2]], 0.09 * k, 0.06 * k, hex); s.ball(0.12 * k, 0xffe3ea, { at: [x + a * k, h * k, z + 0.1] }, 7); } };
    return [design((s) => {
      const r = seeded(311); stone(s, r, 0.62, 0.42, 0x8b93a5, [0, 0, 0]); coral(s, -0.16, -0.05, 1.05, 0xff6f91); coral(s, 0.46, 0.2, 0.66, 0xff9f5a);
      s.ball(0.17, 0xfff6df, { at: [-0.4, 0.3, 0.55], glow: 0.35 }, 9);
    }), design((s) => {
      const r = seeded(312); stone(s, r, 0.44, 0.34, 0x8b93a5, [0.42, 0, -0.1]); coral(s, 0.5, -0.1, 0.62, 0xb77cff);
      for (const [tilt, hex] of [[-0.95, 0xffc7b0], [0.42, 0xffdccb]] as const) s.group({ at: [-0.25, 0.1, 0.25], rot: [tilt, 0.2, 0] }, () => { for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.26; s.cone(0.12, 0.82, i % 2 ? hex : 0xff9d8a, { at: [Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0], rot: [Math.PI, 0, a], scale: [1, 1, 0.55], ink: 0.6 }, 5); } });
      s.ball(0.19, 0xfff6df, { at: [-0.22, 0.24, 0.42], glow: 0.35 }, 9);
    })];
  }),
  // blades left standing in the ground, and a post to practise on
  baboon_swordsman: once(() => {
    const katana = (s: Parameters<Parameters<typeof design>[0]>[0], x: number, z: number, lean: number, grip: number) => s.group({ at: [x, 0.1, z], rot: [0.06, 0.25, lean] }, () => {
      s.plate([[-0.075, 0], [0.075, 0], [0.095, 0.7], [0.06, 1.3], [-0.05, 1.3], [-0.05, 0.7]], 0.045, 0xdfe9f5, { ink: 0.6 }); s.cyl(0.19, 0.19, 0.06, 0xf4c24a, { at: [0, 1.32, 0] }, 9);
      s.cyl(0.065, 0.07, 0.52, grip, { at: [0, 1.6, 0] }, 7); for (let i = 0; i < 3; i++) s.cyl(0.078, 0.078, 0.05, 0xf3ece0, { at: [0, 1.46 + i * 0.14, 0], ink: 0 }, 7); s.ball(0.08, 0xf4c24a, { at: [0, 1.87, 0] }, 7);
    });
    return [design((s) => {
      const r = seeded(321); stone(s, r, 0.62, 0.36, 0x6d6673, [0, 0, -0.05]); stone(s, r, 0.32, 0.28, 0x857d8b, [0.6, 0, 0.3]);
      katana(s, -0.22, 0.05, 0.16, 0xb3303c); katana(s, 0.3, -0.05, -0.2, 0x2f4d86);
    }), design((s) => {
      s.cyl(0.17, 0.2, 1.9, 0x8a5f3c, { at: [0, 0.92, 0], low: 0.5 }, 8); s.bar([-0.62, 1.36, 0], [0.62, 1.36, 0], 0.09, 0.09, 0x8a5f3c);
      s.soft(0.62, 0.86, 0.5, 0xe6c777, { at: [0, 0.98, 0.02], low: 0.6 }); for (const y of [0.74, 1.18]) s.ring(0.29, 0.045, 0xa8433a, { at: [0, y, 0.02], rot: [q, 0, 0] });
      s.ball(0.25, 0xe6c777, { at: [0, 1.62, 0.02] }, 9); s.cone(0.5, 0.26, 0xc79b4e, { at: [0, 1.86, 0.02] }, 11); for (const k of [-1, 1]) s.box(0.05, 0.42, 0.03, 0x5d4128, { at: [k * 0.03, 1, 0.3], rot: [0, 0, k * 0.75], ink: 0 });
    })];
  }),
  // woven nest, speckled eggs, dropped plumes
  sea_ostrich: once(() => {
    const nest = (s: Parameters<Parameters<typeof design>[0]>[0], r: () => number, eggs: ReadonlyArray<readonly [number, number, number]>) => {
      s.cyl(0.7, 0.6, 0.12, 0x7b5a33, { at: [0, 0.08, 0] }, 12);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + r() * 0.3, b = a + 0.75 + r() * 0.4, c = (a + b) / 2, y = 0.1 + (i % 3) * 0.11, k = 0.72 + r() * 0.12;
        s.horn([[Math.cos(a) * k * 1.06, y, Math.sin(a) * k * 1.06], [Math.cos(c) * k * 1.12, y + 0.07, Math.sin(c) * k * 1.12], [Math.cos(b) * k * 1.1, y - 0.01, Math.sin(b) * k * 1.1]], 0.055, 0.03, [0xc9994f, 0xe0b768, 0xa57638][i % 3], { ink: 0.45 }, 4);
      }
      for (const [x, z, lean] of eggs) { s.ball(0.27, 0xfff3d8, { at: [x, 0.36, z], rot: [0, 0, lean], scale: [0.86, 1.18, 0.86], low: 0.72 }, 10); for (let i = 0; i < 5; i++) { const a = 0.6 + i * 0.5, y = -0.12 + (i % 3) * 0.13; s.ball(0.04, 0x6fb7b0, { at: [x + Math.cos(a) * 0.215, 0.38 + y, z + Math.sin(a) * 0.215], ink: 0 }, 5); } }
    };
    const plume = (s: Parameters<Parameters<typeof design>[0]>[0], x: number, z: number, turn: number, hex: number) => s.group({ at: [x, 0.06, z], rot: [-q + 0.25, 0, turn] }, () => { s.plate([[0, 0], [0.13, 0.26], [0.12, 0.6], [0, 0.86], [-0.12, 0.6], [-0.13, 0.26]], 0.03, hex, { ink: 0.6 }); s.box(0.03, 0.92, 0.05, 0xfff8ea, { at: [0, 0.38, 0], ink: 0 }); });
    return [design((s) => { nest(s, seeded(331), [[-0.22, 0.05, 0.16], [0.24, 0.12, -0.14], [0.02, -0.26, 0]]); plume(s, 0.9, 0.5, -0.8, 0x5fc7c1); }),
      design((s) => { nest(s, seeded(332), [[0.06, 0.05, 0.2]]); plume(s, -0.8, 0.6, 0.7, 0xff9a6b); plume(s, 0.86, 0.35, -0.5, 0x5fc7c1); })];
  }),
  // what is left of a ship: ribs, a mast, a rag of sail
  sea_king: once(() => [design((s) => {
    for (const z of [-0.62, 0.02, 0.66]) for (const k of [-1, 1]) s.horn([[0, 0.05, z], [k * 0.72, 0.42, z], [k * 0.98, 1.35 - Math.abs(z) * 0.35, z], [k * 0.72, 2.25 - Math.abs(z) * 0.8, z]], 0.15, 0.08, 0x6b4a34, { low: 0.45 });
    s.box(0.3, 0.3, 2.1, 0x573a28, { at: [0, 0.1, 0], low: 0.6 }); for (const [y, x] of [[0.62, 0.86], [1.05, 0.98]] as const) s.box(0.09, 0.26, 1.7, 0x7d5a3f, { at: [x, y, 0], rot: [0, 0.05, 0.12] });
    for (let i = 0; i < 7; i++) s.cone(0.09, 0.12, 0xe9efe9, { at: [-0.3 + (i % 3) * 0.3, 0.32 + (i % 2) * 0.05, -0.7 + i * 0.22], ink: 0.5 }, 6);
  }), design((s) => {
    s.bar([0, 0, 0], [0.34, 3.2, -0.1], 0.17, 0.12, 0x6b4a34, { low: 0.45 }, 8); s.bar([-0.72, 2.3, 0.02], [1.16, 2.62, -0.08], 0.08, 0.06, 0x573a28);
    s.plate([[-0.6, 0.1], [1.0, 0.36], [0.96, -0.5], [0.66, -0.3], [0.5, -0.98], [0.18, -0.56], [-0.08, -1.12], [-0.3, -0.5], [-0.56, -0.7]], 0.05, 0xe5dcc8, { at: [0.02, 2.24, 0.12], low: 0.7 }); s.plate([[-0.5, -0.12], [0.98, 0.1], [0.97, -0.12], [-0.52, -0.36]], 0.06, 0xb23c43, { at: [0.02, 2.24, 0.12], ink: 0.3 });
    s.ring(0.3, 0.07, 0xd7bd84, { at: [0.05, 0.75, 0], rot: [q, 0.1, 0] }); s.ring(0.29, 0.07, 0xd7bd84, { at: [0.07, 0.9, 0], rot: [q, 0.1, 0] });
  })] as const),
  // crystals of the deep and an anchor that was no use
  kraken: once(() => {
    const spire = (s: Parameters<Parameters<typeof design>[0]>[0], x: number, z: number, h: number, w: number, lean: number, hex: number) => s.group({ at: [x, -0.1, z], rot: [lean * 0.4, x, lean] }, () => { s.cyl(w * 0.82, w * 0.6, h * 0.72, hex, { at: [0, h * 0.36, 0], low: 0.5 }, 6); s.cone(w * 0.82, h * 0.3, 0xd9b3ff, { at: [0, h * 0.87, 0] }, 6); });
    return [design((s) => { spire(s, 0, 0, 2.7, 0.46, 0.1, 0x7a35d8); spire(s, 0.56, 0.26, 1.7, 0.32, -0.32, 0x9a52ee); spire(s, -0.5, 0.2, 1.5, 0.3, 0.36, 0x6a2cc0); spire(s, 0.1, 0.55, 0.95, 0.24, -0.1, 0xb07bff); }),
      design((s) => {
        spire(s, -0.6, -0.2, 1.8, 0.34, 0.3, 0x7a35d8); spire(s, -0.86, 0.3, 1.1, 0.24, 0.5, 0xb07bff);
        s.group({ at: [0.42, 0.98, 0.1], rot: [0.1, 0.2, -0.5], scale: 1.9 }, () => { s.box(0.12, 0.98, 0.1, 0x54606f); s.ring(0.14, 0.05, 0x54606f, { at: [0, 0.6, 0] }); s.box(0.5, 0.1, 0.1, 0x65717f, { at: [0, 0.34, 0] }); s.ring(0.4, 0.07, 0x54606f, { at: [0, -0.12, 0], rot: [0, 0, Math.PI] }, Math.PI); for (const k of [-1, 1]) s.cone(0.12, 0.2, 0x65717f, { at: [k * 0.42, -0.06, 0] }, 4); });
        for (let i = 0; i < 5; i++) s.ring(0.12, 0.04, 0x7f8b99, { at: [0.98 + i * 0.13, 1.7 - i * 0.33, 0.12], rot: [i % 2 ? 0 : q, 0.4, 0.5] });
      })];
  }),
};

export const lairProps = (kind: string): readonly [Design, Design] | null => LAIRS[kind]?.() ?? null;
