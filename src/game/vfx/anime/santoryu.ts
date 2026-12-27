import { Stroke } from './arcs';
import { about, type Cast } from './cast';
import { Mark } from './ground';
import { all, dash, send, spin, twister, type Cue } from './moves';

const { sin, cos, min, max, PI } = Math;
const UP = PI / 2;
/** How far his swords carry: in the big battle over most of the fan that is struck, in a duel two lengths of his body. */
const sweepOf = (c: Cast) => (c.fanReach ? min(14, 1.16 * c.fanReach) : 7 * c.k);

interface Trio { roll?: number; width?: number; delay?: number; vx?: number; vz?: number; life?: number; sweep?: number; turn?: number }
/** Zoro cuts with three swords: a stroke is three blades, the widest in front and two thinner ones a step behind it. */
const trio = (c: Cast, x: number, y: number, z: number, yaw: number, r: number, way: number, o: Trio = {}): void => {
  const { fx, b } = c, { roll = 0, width = 0.62, delay = 0, vx = 0, vz = 0, life = 0.42, sweep = 2.6, turn = 0 } = o, dx = sin(yaw), dz = cos(yaw), move = { vx, vz };
  c.blade(x, y, z, yaw, 0.62 * r, r, way * sweep, life, { roll, width, draw: 0.18, hold: 0.5, delay, ...move, turn });
  for (const i of [1, 2]) fx.arc(b.stroke, i === 1 ? b.tone : b.spark, x - dx * 0.1 * i * r, y + (i === 1 ? 0.4 : -0.3), z - dz * 0.1 * i * r, yaw + way * 0.1 * i, 0.5 * r, (1 - 0.18 * i) * r, way * sweep * (1 - 0.09 * i), life * 0.95,
    { roll: roll + (i === 1 ? 0.14 : -0.14), width: 0.3, draw: 0.2, hold: 0.5, delay: delay + 0.03 * i, ...move });
  fx.arc(Stroke.Wind, 'wind', x + dx * 0.05 * r, y, z + dz * 0.05 * r, yaw, 0.86 * r, 1.13 * r, way * sweep * 0.86, life * 0.8, { roll, width: 0.13, draw: 0.18, delay: delay + 0.02, ...move });
};
/** The floor is torn open in lines that run out from his feet, one for each blade. */
const scars = (c: Cast, n: number, long: number, spread: number, delay = 0): void => {
  for (let i = 0; i < n; i++) {
    const a = c.yaw + spread * (i - (n - 1) / 2), dx = sin(a), dz = cos(a), x = c.x + dx * 0.56 * long, z = c.z + dz * 0.56 * long, g = c.floor(x, z);
    c.fx.mark(Mark.Scar, c.b.tone, x, g, z, 0.3 * long, 0.5 * long, 1.25, { rot: Math.atan2(-dz, dx), wide: min(0.24, 1 / long), hold: 0.5, delay: delay + 0.02 * i });
    c.rocks(2, c.x + dx * 0.8 * long, c.z + dz * 0.8 * long, 6, c.k, undefined, delay);
  }
};

/** Oni Giri: he goes straight through, and three cuts cross where he was met. */
export const oniGiri = (size = 1): Cue => all(dash({ end: 0 }), (c) => {
  const F = sweepOf(c) * size, y = c.y + 0.44 * c.s.height;
  c.at(c.T, () => {
    trio(c, c.x, y, c.z, c.yaw, 0.66 * F, 1, { roll: 0.62 });
    trio(c, c.x, y, c.z, c.yaw, 0.66 * F, -1, { roll: -0.62, delay: 0.05 });
    trio(c, c.x, y - 0.2, c.z, c.yaw, 0.74 * F, 1, { roll: 0.04, delay: 0.1 });
  });
  c.at(c.T + 0.08, () => {
    const ey = c.ty + 1.35;
    for (const [i, a] of [0.72, PI - 0.72, 0.04].entries()) c.gash(c.tx, ey, c.tz, a, 1.5 * F, i === 2 ? c.b.spark : c.b.tone, { back: !!(i & 1), life: 0.5, width: 0.62, delay: 0.045 * i });
    for (const a of [0.8, -0.8, 0]) c.fx.mark(Mark.Scar, c.b.tone, c.tx, c.ty, c.tz, 0.3 * F, 0.52 * F, 1.35, { rot: c.lie + a, wide: 0.16, hold: 0.5 });
    c.dust(c.tx, c.tz, 0.24 * F);
    c.boom(c.tx, ey, c.tz, 1.25 * size * c.k);
  });
});

/** Tora Gari: a tiger leaps with two great claws that come down from above, and a sweep goes over everything before him. */
export const toraGari = (size = 1, o: { beast?: boolean } = {}): Cue => all(...(o.beast === false ? [] : [send('tiger', 2.05 * size, { boom: 0.5 })]), (c) => {
  const F = sweepOf(c) * size, g = c.floor(c.x, c.z), y = c.y + 0.44 * c.s.height;
  c.flare(1);
  c.at(c.T * 0.8, () => {
    for (const side of [-1, 1]) {
      const [x, z] = c.ahead(0.12 * F, side * 0.2 * F);
      c.blade(x, g + 0.18 * F, z, c.yaw + side * 0.1, 0.34 * F, 0.56 * F, side * 2.5, 0.42, { roll: side * (UP - 0.42), width: 0.62, draw: 0.2, hold: 0.5 });
      c.fx.arc(Stroke.Wind, 'wind', x, g + 0.18 * F, z, c.yaw + side * 0.1, 0.44 * F, 0.64 * F, side * 2.2, 0.36, { roll: side * (UP - 0.42), width: 0.15, draw: 0.2, delay: 0.02 });
    }
  });
  c.at(c.T, () => {
    trio(c, c.x, y, c.z, c.yaw, 0.88 * F, 1, { roll: 0.1, sweep: 2.35, width: 0.5, delay: 0.05 });
    scars(c, 4, 0.86 * F, 0.24);
    for (const [i, a] of [0.5, PI - 0.5].entries()) c.gash(c.tx, c.ty + 1.35, c.tz, a, 1.3 * F, c.b.tone, { back: !!i, life: 0.42, width: 0.56, delay: 0.04 * i });
    c.boom(c.tx, c.ty + 1.3, c.tz, 1.2 * size * c.k);
  });
});

/** Shishi Sonson: one draw, a line of light from end to end, and then the world on both sides of it comes apart. */
export const sonson = (size = 1): Cue => (c) => {
  const F = sweepOf(c) * size, sx = c.x, sz = c.z, y = c.y + 0.42 * c.s.height, long = max(c.reach + 3, 0.9 * F);
  c.at(c.T + 0.05, () => {
    const [mx, mz] = c.ahead(0.42 * long, 0, sx, sz);
    for (const side of [-1, 1]) trio(c, mx, y, mz, c.yaw + side * 0.2, min(0.62 * long, 0.86 * F), side, { roll: side * 0.2, sweep: 1.7, width: 0.4 });
    c.gash(c.tx, c.ty + 1.35, c.tz, 0.06, 1.9 * F, 'wind', { life: 0.3, width: 0.2 });
    c.gash(c.tx, c.ty + 1.35, c.tz, 0.06, 1.7 * F, c.b.tone, { life: 0.5, width: 0.66, delay: 0.03 });
    c.fx.mark(Mark.Scar, c.b.tone, mx, c.floor(mx, mz), mz, 0.34 * long, 0.6 * long, 1.5, { rot: c.lie, wide: min(0.3, 1.5 / long), hold: 0.55 });
    for (let i = 1; i < 5; i++) { const [x, z] = c.ahead((i / 5) * long, 0, sx, sz); c.rocks(2, x, z, 6, c.k, undefined, 0.02 * i); c.dust(x, z, 0.5 * c.k, undefined, 0.02 * i); }
  });
};

/** Rashomon: two cuts lean against each other like the posts of a gate and go forward together. */
export const rashomon = (size = 1): Cue => (c) => {
  const F = sweepOf(c) * size, g = c.floor(c.x, c.z);
  c.flare(0.9);
  c.at(c.T * 0.85, () => {
    const T = 0.26, v = (0.5 * F) / T;
    for (const side of [-1, 1]) {
      const [x, z] = c.ahead(0.02 * F, side * 0.24 * F);
      trio(c, x, g + 0.26 * F, z, c.yaw, 0.56 * F, side, { roll: side * (UP - 0.36), sweep: 2.5, width: 0.6, vx: c.dx * v, vz: c.dz * v, life: T + 0.14 });
    }
  });
  c.at(c.T + 0.04, () => {
    for (const side of [-1, 1]) {
      const [x, z] = c.ahead(0, side * 0.12 * F, c.tx, c.tz);
      c.gash(x, c.ty + 1.6, z, UP + side * 0.3, 1.35 * F, c.b.tone, { back: side > 0, life: 0.46, width: 0.6 });
    }
    scars(c, 2, 0.95 * F, 0.42);
    c.boom(c.tx, c.ty + 1.35, c.tz, 1.2 * size * c.k);
  });
};

/** Tatsumaki: the blades turn round him until a dragon of wind stands in the middle of the storm. */
export const tatsumaki = (size = 1, own = false): Cue => all(twister(1.7 * size, { body: 'dragon', tall: 3.5, own }), spin(1.55 * size, { n: 4 }), (c) => {
  const F = sweepOf(c) * size, y = c.y + 0.3 * c.s.height;
  c.at(c.T * 0.8, () => { for (let i = 0; i < 3; i++) trio(c, c.x, y + 0.5 * i, c.z, c.yaw + i * 2.1, (0.5 + 0.1 * i) * F, 1, { roll: about(0.1), sweep: 2.9, width: 0.42, delay: 0.09 * i, life: 0.46 }); });
});

/** Nine swords: `n` strokes of three blades each, from every side. */
export const kyutoryu = (n = 3, size = 1): Cue => (c) => {
  const F = sweepOf(c) * size, y = c.y + 0.44 * c.s.height;
  c.flare(1);
  c.each(n, c.T * 0.8, 0.075 * n, (i) => {
    trio(c, c.x, y + about(0.3), c.z, c.yaw + about(0.16), (0.7 + 0.05 * (i % 3)) * F, i & 1 ? -1 : 1, { roll: [0.5, -0.5, 0.06, 0.95, -0.95][i % 5] });
    c.gash(c.tx + about(0.5), c.ty + 1.35 + about(0.4), c.tz + about(0.5), [0.5, 2.6, 0.05, 1.15, 2][i % 5], 1.25 * F, i % 3 === 2 ? c.b.spark : c.b.tone, { back: !!(i & 1), life: 0.4, width: 0.56 });
  });
  c.at(c.T + 0.05, () => { scars(c, 5, 0.9 * F, 0.26); c.boom(c.tx, c.ty + 1.35, c.tz, 1.25 * size * c.k); });
};

/** The strokes of a click combo: short, quick, and still three blades each. */
export const strokes = (n = 2, size = 0.6): Cue => (c) => {
  const F = sweepOf(c) * size, y = c.y + 0.44 * c.s.height;
  c.each(n, c.T * 0.85, 0.07 * n, (i) => trio(c, c.x, y, c.z, c.yaw + about(0.1), F, i & 1 ? -1 : 1, { roll: [0.42, -0.42, 0.05, 0.9][i % 4], life: 0.32, width: 0.5 }));
  c.at(c.T, () => { c.gash(c.tx, c.ty + 1.3, c.tz, 0.6, 1.1 * F, c.b.tone, { life: 0.3, width: 0.5 }); });
};
