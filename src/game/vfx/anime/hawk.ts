import { Stroke } from './arcs';
import type { Tone } from './brushes';
import { about, rnd, TAU } from './cast';
import { Mark } from './ground';
import type { Cue } from './moves';
import { Puff } from './puffs';
import { Form, Shell } from './shells';
import { Matter } from './spirits';

const { sin, cos, min, max, ceil, atan2, hypot } = Math;
const smooth = (v: number) => { const u = min(1, max(0, v)); return u * u * (3 - 2 * u); };
/** Beats of its wings, and where the ribbons leave them: as the wings of the model bend in `spirits.ts`. */
const FLAP = 7.2, TIP = 2.25;

/**
 * Shanks's Haki takes the shape of a hawk. It opens its wings behind him while he draws and stoops low over all the ground that is
 * struck: the edge of the cut runs before its breast, its claws leave three furrows, and at the end it climbs and bursts into
 * feathers. `ride`: it goes with him, and spreads itself over him where he stops.
 */
export const hawk = (size = 1, o: { ride?: boolean } = {}): Cue => (c) => {
  if (c.s.echo) return;
  const { fx } = c, f = c.field, W = c.s.zone?.windup ?? c.T + 0.2, R = c.R ?? 3 * c.k, h = c.s.height, S = min(2.9, max(1.15 * c.k, 0.43 * R)) * size, tone: Tone = 'hawk', red: Tone = c.b.tone;
  const go = (o.ride ? 0.36 : 0.7) * W, run = o.ride ? W - go : min(0.44, 0.22 + 0.007 * f.long), there = go + run, over = there + (o.ride ? 0.66 : 0.3), far = max(2, f.long - 0.9 * S), back = -1.15 * S;
  const x0 = c.x, z0 = c.z, high = max(c.y, c.floor(x0, z0)) + h + 0.85 * S, [ex, ez] = c.ahead(far, 0, x0, z0), end = c.floor(ex, ez), low = end + 0.9 + 0.32 * S, crown = end + h + 0.95 * S;
  const bird = fx.rider('hawk', Matter.Plume, tone, x0 + c.dx * back, high - S, z0 + c.dz * back, c.yaw, 0.4 * S, (over + 0.45) / 0.8, { flap: FLAP, eyes: 'light' });
  if (!bird) return;
  const wings = fx.low ? [] : [-1, 1].map((side) => ({ side, trail: fx.stream(red, 0.085 * S, 0.42) })), wake = fx.stream('haki', 0.34 * S, 0.34, 0.9);
  /** How far along the cut it is, how high, and which way it looks. */
  const way = (t: number): [d: number, y: number, turn: number] => {
    if (t < go) { const u = 1 - (1 - t / go) ** 3; return [back, high - 1.05 * S * (1 - u), 0]; }
    if (t < there) { const u = (t - go) / run; return [back + (far - back) * u, low + (high - low) * (1 - smooth(u / 0.42)), 0]; }
    const u = (t - there) / (over - there), v = 1 - (1 - min(1, u)) ** 3;
    return o.ride ? [far - 0.5 * S * v, low + (crown - low) * smooth(1.5 * u), Math.PI * smooth(1.35 * u)] : [far + 0.5 * S * v, low + 2.6 * S * u ** 1.6, 0];
  };
  let pitch = 1, pd = back, py = high - S;
  c.each(ceil(over * 60), c.age, over - c.age, (i) => {
    const t = c.age, [d, y, turn] = way(t), rear = t < go ? 0.95 - 0.5 * (t / go) : o.ride && t > there ? 0.5 : atan2(y - py, max(0.02, hypot(d - pd, 0)));
    pitch += (min(1.05, max(-0.75, rear)) - pitch) * 0.35;
    const [x, z] = c.ahead(d, 0, x0, z0), yaw = c.yaw + turn, lean = turn && turn < 3.1 ? 0.55 * sin(turn) : t > go && t < there ? 0.16 * sin((t - go) * 9) : 0, s = S * (0.4 + 0.6 * smooth(t / (0.8 * go)));
    bird.to(x, y, z, yaw, pitch, lean);
    if (t < go) bird.size(s);
    // Ribbons of Haki from the tips of its wings, a black one behind its tail.
    const fxw = sin(yaw), fzw = cos(yaw), cp = cos(pitch), sp = sin(pitch), beat = TIP * 0.57 * sin((t - 0) * FLAP - 0.99);
    for (const w of wings) {
      const q = w.side * TIP * s, u = beat * s, b = -0.5 * s;
      w.trail.to(x + fzw * q + fxw * cp * b - fxw * sp * u, y + sp * b + cp * u - w.side * lean * q * w.side * 0.6, z - fxw * q + fzw * cp * b - fzw * sp * u);
    }
    if (t > 0.6 * go) wake.to(x - fxw * cp * 1.2 * s, y - sp * 1.2 * s, z - fzw * cp * 1.2 * s);
    if (t < there && t > 0.3 * go && i % (fx.low ? 5 : 2) === 0) {
      const q = about(1.9) * s;
      fx.puff(Puff.Feather, i % 3 ? tone : 'haki', x + fzw * q - fxw * 0.6 * s, y + about(0.3) * s, z - fxw * q - fzw * 0.6 * s, about(2) - c.dx * 3, 0.6 + rnd(), about(2) - c.dz * 3, 0.7 + rnd() * 0.5, 0.26 * S, 0.36 * S, { drag: 1.8, spin: about(4), g: 0.7 });
    }
    pd = d; py = y;
  });
  // It wakes: the ground answers, black lightning runs over it, and its eyes light up.
  const [hx, hz] = c.ahead(back, 0, x0, z0);
  c.flare(1.1);
  c.each(2, 0.02, 0.16, (i) => {
    const g = c.floor(x0, z0);
    fx.shell(Shell.Skirt, Form.Crown, red, x0, g, z0, 0.9 * c.k, (2.5 + 0.9 * i) * c.k, 0.6 * c.k, 1.5 * c.k, 0.42, { top: 1.5 });
    c.ring(x0, z0, (1.2 + 0.4 * i) * c.k, red);
  });
  c.each(3, 0.25 * go, 0.7 * go, () => c.crawl(3, hx, high - 0.2 * S, hz, 1.7 * S, 'haki', 0.13 * S));
  c.at(0.72 * go, () => {
    for (const side of [-1, 1]) {
      const [x, z] = c.ahead(back + 0.86 * S, side * 0.12 * S, x0, z0);
      fx.puff(Puff.Glint, 'light', x, high + 0.62 * S, z, 0, 0, 0, 0.24, 0.62 * S, 0.1 * S, { near: 1, spin: 4 });
    }
    // Its cry.
    const [x, z] = c.ahead(back + 1.2 * S, 0, x0, z0);
    for (let i = 0; i < 3; i++) c.hoop(x, high + 0.5 * S, z, (0.5 + 0.35 * i) * S, i & 1 ? tone : 'wind', 0.34, { grow: 2.3, v: 9, delay: 0.05 * i });
  });
  // The edge of the cut is the wave before its breast, as broad as the ground, with the wind of it close behind.
  c.at(go + 0.24 * run, () => {
    const v = (far - back) / run, left = 0.76 * run, d0 = way(c.age)[0], y = low + 0.1 * S, r = 1.02 * R, [x, z] = c.ahead(d0 + 1.35 * S - r, 0, x0, z0), go2 = { vx: c.dx * v, vz: c.dz * v };
    fx.arc(Stroke.Ink, 'haki', x, y - 0.05, z, c.yaw, 0.62 * r, 0.96 * r, 2.6, left + 0.08, { ...go2, width: 0.62, draw: 0.12, hold: 0.8 });
    fx.arc(c.b.stroke, red, x, y, z, c.yaw, 0.7 * r, r, 2.7, left + 0.1, { ...go2, width: 0.5, draw: 0.12, hold: 0.8 });
    fx.arc(Stroke.Blade, 'light', x, y + 0.06, z, c.yaw, 0.71 * r, 1.012 * r, 2.6, left + 0.08, { ...go2, width: 0.07, draw: 0.12, hold: 0.8, power: 1.2 });
    fx.arc(Stroke.Wind, 'wind', x, y + 0.25, z, c.yaw, 0.82 * r, 1.05 * r, 2.5, left + 0.1, { ...go2, width: 0.16, draw: 0.1, hold: 0.7 });
  });
  // Three furrows where its claws went, open and glowing.
  for (const side of [-1, 0, 1]) {
    const n = max(1, Math.round(f.long / 11)), w = 0.42 * R * side;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, [x, z] = c.ahead(far * u, w, x0, z0), long = (0.62 * far) / n;
      c.at(go + run * max(0.2, u - 0.4 / n), () => {
        fx.mark(Mark.Scar, tone, x, c.floor(x, z), z, 0.5 * long, long, 1.3, { rot: c.lie, wide: min(0.3, 1.1 / long), hold: 0.55 });
        c.rocks(2, x, z, 6, 0.9 * c.k);
        c.sparks(4, x, c.floor(x, z) + 0.4, z, 15, { spread: 0.9, up: 0.5, s: 1.2 });
      });
    }
  }
  // Its beak and its claws strike together with the harm.
  c.at(W, () => { const [x, z] = c.ahead(min(0.55 * f.long, max(3, c.len)), 0, x0, z0); c.boom(x, c.floor(x, z) + 1.3, z, 1.25 * c.k); });
  // Low over the ground the wind of its wings tears the dust up on both sides.
  const gusts = max(2, Math.round(f.long / 6));
  for (let i = 0; i < gusts; i++) {
    const u = (i + 0.6) / gusts, t = go + run * u;
    if (u * f.long < 0.2 * f.long) continue;
    c.at(t, () => { for (const side of [-1, 1]) { const [x, z] = c.ahead(far * u, side * 1.5 * S, x0, z0); c.dust(x, z, 0.36 * S); } });
  }
  // Into feathers: a ring of them blown outward, and others that sink slowly.
  c.at(over, () => {
    bird.end(0.3);
    const [d, y] = way(over), [x, z] = c.ahead(d, 0, x0, z0), n = fx.n(26);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + about(0.15), v = (i & 1 ? 9 : 5) + rnd() * 4;
      fx.puff(Puff.Feather, i % 4 ? tone : 'haki', x + sin(a) * 0.6 * S, y + about(0.4) * S, z + cos(a) * 0.6 * S, sin(a) * v, 1.5 + rnd() * 3, cos(a) * v, 0.9 + rnd() * 0.6, 0.28 * S, 0.42 * S, { drag: 2.4, spin: about(4), g: 0.8 });
    }
    fx.arc(Stroke.Ink, tone, x, y, z, rnd() * TAU, 0.9 * S, 2.1 * S, TAU * 0.96, 0.4, { width: 0.2, draw: 0.16, hold: 0.4, roll: about(0.15) });
    fx.arc(Stroke.Wind, 'wind', x, y, z, rnd() * TAU, 1.2 * S, 2.7 * S, TAU * 0.96, 0.42, { width: 0.1, draw: 0.16, hold: 0.4, roll: about(0.15), delay: 0.04 });
  });
};
