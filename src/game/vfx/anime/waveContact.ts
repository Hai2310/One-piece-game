// Same horizontal geometry as the arc vertex shader, after arena clipping.
export interface BladeTrace {
  now: () => number;
  birth: number; life: number; x: number; z: number;
  yaw: number; roll: number; speed: number; start: number; end: number;
}
export function bladeTouches(traces: BladeTrace[] | undefined, x: number, z: number, body: number): boolean {
  if (!traces) return true;
  for (const b of traces) {
    const age = b.now() - b.birth;
    if (age < 0 || age > b.life + .034) continue;
    const dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    const side = Math.abs(dx*c - dz*s) / Math.max(.25, Math.abs(Math.cos(b.roll)));
    const along = dx*s + dz*c;
    // Sweep across the last frame so fast cuts cannot tunnel through a target.
    for (let i = 0; i <= 3; i++) {
      const t = Math.max(0, age - i * .034 / 3);
      if (t > b.life) continue;
      const r = b.end + (b.start - b.end) * (1 - t/b.life)**2.6;
      const front = along - b.speed*t;
      if (front < -body || side > .93*r + body) continue;
      const distance = Math.hypot(front, side);
      if (distance <= r + body && distance >= .5*r - body) return true;
    }
  }
  return false;
}
