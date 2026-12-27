import { dampedSpringCoeffs, springImpulseForPeak, type SpringCoeffs } from './impactFeel';

const OMEGA = 19, ZETA = 0.34;
const coeffs: SpringCoeffs = { xx: 1, xv: 0, vx: 0, vv: 1 };

/**
 * How a body gives way under a blow: it is thrown over in the direction of the hit, twists, holds still for a
 * heartbeat while it shudders, then swings back past upright and settles. Looks only: positions, aim and
 * collisions never change.
 */
export class BodyReaction {
  /** Radians the body leans forward and to its right, and how far it is turned. */
  pitch = 0;
  roll = 0;
  twist = 0;
  /** 1 = the pose runs normally, close to 0 = it hangs in the moment of the hit. */
  pace = 1;
  private x = 0;
  private z = 0;
  private vx = 0;
  private vz = 0;
  private turn = 0;
  private turnSpeed = 0;
  private hold = 0;
  private shudder = 0;
  private clock = 0;
  private side = 1;

  /** `dx`, `dz`: where the blow pushes, in the world. `power`: 0.3 a jab, 1 an ultimate. */
  hit(dx: number, dz: number, power: number): void {
    const len = Math.hypot(dx, dz);
    if (!(len > 1e-4)) return;
    const p = Math.min(1.2, Math.max(0.1, power)), kick = springImpulseForPeak(0.13 + p * 0.3, OMEGA, ZETA);
    // blows in quick succession add up, but the further it already leans the less it still gives
    const limit = springImpulseForPeak(0.52, OMEGA, ZETA) * Math.max(0, 1 - Math.hypot(this.x, this.z) / 0.6);
    this.vx += (dx / len) * kick;
    this.vz += (dz / len) * kick;
    const v = Math.hypot(this.vx, this.vz);
    if (v > limit) { this.vx *= limit / v; this.vz *= limit / v; }
    this.side = -this.side;
    this.turnSpeed = this.side * springImpulseForPeak(0.1 + p * 0.22, OMEGA, ZETA);
    this.hold = Math.max(this.hold, 0.02 + p * 0.07);
    this.shudder = Math.max(this.shudder, p);
  }

  reset(): void {
    this.x = this.z = this.vx = this.vz = this.turn = this.turnSpeed = this.hold = this.shudder = 0;
    this.pitch = this.roll = this.twist = 0;
    this.pace = 1;
  }

  update(dt: number, yaw: number): void {
    if (!(dt > 0)) return;
    this.clock += dt;
    this.hold = Math.max(0, this.hold - dt);
    this.pace = this.hold > 0 ? 0.12 : 1;
    if (Math.abs(this.x) + Math.abs(this.z) + Math.abs(this.vx) + Math.abs(this.vz) + Math.abs(this.turn) + Math.abs(this.turnSpeed) < 1e-4) {
      if (this.pitch || this.roll || this.twist) this.reset();
      return;
    }
    const c = dampedSpringCoeffs(Math.min(dt, 0.1), OMEGA, ZETA, coeffs);
    let p = this.x;
    this.x = c.xx * p + c.xv * this.vx; this.vx = c.vx * p + c.vv * this.vx;
    p = this.z;
    this.z = c.xx * p + c.xv * this.vz; this.vz = c.vx * p + c.vv * this.vz;
    p = this.turn;
    this.turn = c.xx * p + c.xv * this.turnSpeed; this.turnSpeed = c.vx * p + c.vv * this.turnSpeed;
    this.shudder *= Math.exp(-14 * dt);
    const s = Math.sin(yaw), k = Math.cos(yaw), shake = this.shudder * 0.05 * Math.sin(this.clock * 92);
    this.pitch = this.x * s + this.z * k;
    this.roll = -(this.x * k - this.z * s) + shake;
    this.twist = this.turn;
  }
}
