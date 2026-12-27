import { Stroke } from './arcs';
import { Line } from './bolts';
import { Kinds, type Tone } from './brushes';
import { about, rnd, TAU, type Cast } from './cast';
import { Mark } from './ground';
import { Puff } from './puffs';

const { sin, cos, PI } = Math;

export type Bond = 'knockback' | 'stun' | 'airborne' | 'slow' | 'root' | 'silence' | 'pull' | 'taunt';

/** A hero pushes off or lands: dust, and a little of its own matter where it stood. `gone`: it was suddenly not there any more. */
export function stepOff(c: Cast, gone: boolean): void {
  const { fx, b } = c, y = Math.max(c.y, c.floor(c.x, c.z));
  for (let i = fx.n(4); i-- > 0;) fx.puff(Puff.Cloud, 'dust', c.x - c.dx * 0.3 + about(0.35), y + 0.12, c.z - c.dz * 0.3 + about(0.35), -c.dx * 4 + about(1.6), 0.5 + rnd() * 0.6, -c.dz * 4 + about(1.6), 0.3 + rnd() * 0.22, 0.25, 0.6 + rnd() * 0.45, { drag: 3.4, spin: about(1), near: 0 });
  fx.mark(Mark.Wave, b.tone, c.x, y, c.z, 0.35, gone ? 1.9 : 1.4, 0.28);
  for (let i = fx.n(gone ? 9 : 5); i-- > 0;) {
    c.shed(c.x + about(0.45), y + 0.3 + rnd() * (gone ? 2.2 : 1.1), c.z + about(0.45), -c.dx * 4 + about(1.5), 0.8 + rnd(), -c.dz * 4 + about(1.5), 0.75, rnd() * 0.05);
  }
  if (!gone) return;
  for (let i = 0; i < 2; i++) fx.arc(Stroke.Ink, b.tone, c.x, y + 0.7 + 0.9 * i, c.z, rnd() * TAU, 0.5, 1.25, 4.4, 0.24, { width: 0.24, draw: 0.3, spin: 8, roll: about(0.3) });
  fx.puff(Puff.Halo, b.tone, c.x, y + 1.3, c.z, 0, 0, 0, 0.2, 1.2, 2.4, { power: 0.5 });
}

/** A square of torn air across `way`, thrown open at (x, y, z). */
export function square(c: Cast, x: number, y: number, z: number, way: { x: number; y: number; z: number }, r: number, tone: Tone, o: { width?: number; life?: number; delay?: number; turn?: number } = {}): void {
  const flat = Math.hypot(way.x, way.z), rx = flat > 0.05 ? way.z / flat : 1, rz = flat > 0.05 ? -way.x / flat : 0;
  // Upright and to the right of the way it stands across.
  const ux = way.y * rz, uy = way.z * rx - way.x * rz, uz = -way.y * rx, a = o.turn ?? 0;
  const at = [0, 1, 2, 3].map((i) => { const w = a + PI / 4 + (i * PI) / 2, p = cos(w) * r * 1.414, q = sin(w) * r * 1.414; return [x + rx * p + ux * q, y + uy * q, z + rz * p + uz * q]; });
  for (let i = 0; i < 4; i++) {
    const p = at[i], q = at[(i + 1) % 4];
    c.fx.line(Line.Ray, tone, p[0], p[1], p[2], q[0], q[1], q[2], o.width ?? 0.13 * r, o.life ?? 0.16, { reach: 0.02, hold: 0.35, tip: 1, delay: o.delay });
  }
}

/** An arm of hardened Haki turns a corner: the air it kicks off breaks in a square, sparks go on the way it came. */
export function turned(c: Cast, way: { x: number; y: number; z: number }, s: number): void {
  const { fx, b, x, y, z } = c, yaw = Math.atan2(way.x, way.z);
  fx.puff(Puff.Burst, b.spark, x, y, z, 0, 0, 0, 0.14, 0.9 * s, 2.1 * s, { near: 0.4 });
  square(c, x, y, z, way, 0.6 * s, 'wind', { life: 0.1 });
  square(c, x + way.x * 0.35 * s, y + way.y * 0.35 * s, z + way.z * 0.35 * s, way, 1.05 * s, b.tone, { delay: 0.045, life: 0.17 });
  c.sparks(9, x, y, z, 17 * s, { way: yaw, spread: 0.4, up: 0.5, s, g: 3, life: 0.26 });
  for (let i = 0; i < 3; i++) c.bolt(x, y, z, x + about(1.7) * s, y + about(1.2) * s, z + about(1.7) * s, 0.16 * s, 'haki', { life: 0.2, delay: i * 0.03 });
}

/** A hardened fist of a barrage comes down there. */
export function struck(c: Cast, way: { x: number; y: number; z: number }, s: number): void {
  const { fx, b, x, y, z } = c, g = c.floor(x, z), yaw = Math.atan2(way.x, way.z);
  fx.puff(Puff.Burst, b.spark, x, y, z, 0, 0, 0, 0.17, 1.1 * s, 2.7 * s, { near: 0.5 });
  square(c, x, y, z, way, 0.95 * s, b.tone, { life: 0.18, turn: rnd() * 0.5 });
  c.sparks(6, x, y, z, 14 * s, { way: yaw, spread: 1.1, s, g: 8, life: 0.3 });
  c.bolt(x, y, z, x + about(2.2) * s, g + 0.1, z + about(2.2) * s, 0.19 * s, 'haki', { life: 0.22 });
  if (y - g > 3.4) return;
  fx.mark(Mark.Rift, b.tone, x, g, z, 0.8 * s, 1.5 * s, 0.9);
  for (let i = fx.n(3); i-- > 0;) { const a = rnd() * TAU; fx.puff(Puff.Cloud, 'dust', x + sin(a) * 0.5 * s, g + 0.2, z + cos(a) * 0.5 * s, sin(a) * 5, 1, cos(a) * 5, 0.36, 0.4 * s, 1 * s, { drag: 3.4, near: 0 }); }
}

/** What holds somebody, drawn round whoever is held: small, gone in under a second, and told apart by shape as well as by colour. */
export function bind(c: Cast, kind: Bond): void {
  const { fx, x, z } = c, g = c.floor(x, z), head = g + 2.75;
  switch (kind) {
    case 'stun':
      fx.arc(Stroke.Blade, 'light', x, head, z, rnd() * TAU, 0.75, 0.8, TAU * 0.96, 0.85, { width: 0.12, draw: 0.12, hold: 0.75, spin: 6 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        fx.puff(Puff.Glint, 'light', x + sin(a) * 0.8, head, z + cos(a) * 0.8, cos(a) * 2.2, 0, -sin(a) * 2.2, 0.8, 0.85, 0.45, { spin: 3, drag: 3, delay: i * 0.03 });
      }
      fx.puff(Puff.Burst, 'light', x, head - 0.3, z, 0, 0, 0, 0.16, 0.7, 1.7, { near: 0.4 });
      break;
    case 'airborne':
      for (let i = 0; i < 3; i++) fx.arc(Stroke.Wind, i === 1 ? 'light' : 'wind', x, g + 0.3 + 0.55 * i, z, rnd() * TAU, 0.8 + 0.12 * i, 1.35 + 0.1 * i, 4.2, 0.42, { vy: 3.4, width: 0.3, draw: 0.35, spin: 7, delay: i * 0.05, roll: about(0.12) });
      for (let i = fx.n(6); i-- > 0;) { const a = rnd() * TAU; fx.puff(Puff.Streak, 'wind', x + sin(a) * 0.8, g + 0.2, z + cos(a) * 0.8, 0, 7 + rnd() * 3, 0, 0.32, 0.18, 0.05, { stretch: 0.07 }); }
      c.dust(x, z, 0.75);
      break;
    case 'knockback':
      c.dust(x, z, 0.8);
      fx.mark(Mark.Wave, 'pop', x, g, z, 0.5, 1.7, 0.3);
      break;
    case 'slow':
      fx.mark(Mark.Wave, 'frost', x, g, z, 0.6, 1.5, 0.6);
      for (let i = 0; i < 2; i++) fx.arc(Stroke.Ink, 'frost', x, g + 0.25 + 0.4 * i, z, rnd() * TAU, 1.2, 0.85, 4.6, 0.7, { width: 0.2, draw: 0.3, hold: 0.6, spin: -2.5, delay: i * 0.08, roll: about(0.1) });
      for (let i = fx.n(5); i-- > 0;) { const a = rnd() * TAU; fx.puff(Puff.Curl, 'frost', x + sin(a) * 0.9, g + 0.3 + rnd() * 0.7, z + cos(a) * 0.9, 0, -0.3, 0, 0.6, 0.35, 0.6, { spin: -2, delay: rnd() * 0.15 }); }
      break;
    case 'root':
      fx.mark(Mark.Web, 'leaf', x, g, z, 0.8, 1.6, 0.9, { hold: 0.7 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + about(0.2);
        fx.line(Line.Thread, 'leaf', x + sin(a) * 1.35, g + 0.05, z + cos(a) * 1.35, x + sin(a + 2.4) * 0.35, g + 0.9 + rnd() * 0.7, z + cos(a + 2.4) * 0.35, 0.09, 0.85, { reach: 0.16, hold: 0.7, bow: 0.3 });
      }
      break;
    case 'silence':
      c.with(Kinds.orchid, () => {
        c.gash(x, head - 0.45, z, 0.75, 1.5, 'orchid', { width: 0.3, life: 0.7, bend: 0.4 });
        c.gash(x, head - 0.45, z, PI - 0.75, 1.5, 'orchid', { width: 0.3, life: 0.7, bend: 0.4, delay: 0.06, back: true });
      });
      fx.arc(Stroke.Ink, 'orchid', x, head - 0.45, z, rnd() * TAU, 0.95, 0.8, TAU * 0.9, 0.7, { width: 0.14, draw: 0.2, hold: 0.7, spin: 2 });
      break;
    case 'taunt':
      // Angry strokes over the head, a ring that beats twice.
      for (let i = 0; i < 3; i++) c.gash(x, head + 0.25, z, 0.5 + i * 1.05, 1.1, 'crimson', { width: 0.3, life: 0.8, bend: 0.5, delay: i * 0.05 });
      for (let i = 0; i < 2; i++) fx.mark(Mark.Wave, 'crimson', x, g, z, 1.9, 0.7, 0.4, { delay: i * 0.22 });
      fx.puff(Puff.Burst, 'crimson', x, head + 0.2, z, 0, 0, 0, 0.3, 0.8, 1.5, { near: 0.4 });
      break;
    case 'pull':
      fx.mark(Mark.Pull, 'gravity', x, g, z, 1.9, 0.9, 0.7, { spin: 5 });
      for (let i = fx.n(8); i-- > 0;) { const a = rnd() * TAU, d = 1.6 + rnd() * 0.8; fx.puff(Puff.Streak, 'gravity', x + sin(a) * d, g + 0.3 + rnd() * 1.6, z + cos(a) * d, -sin(a) * d * 3.4, 0, -cos(a) * d * 3.4, 0.3, 0.2, 0.05, { stretch: 0.06, drag: 0.6, delay: rnd() * 0.12 }); }
      break;
  }
}
