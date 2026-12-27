const TAU = Math.PI * 2;

/** Slow at both ends, fastest at the top of the flight. */
const turnEase = (u: number) => {
  const t = Math.min(1, Math.max(0, (u - 0.04) / 0.9));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/**
 * A hero thrown into the air ("airborne"): it rises, turns over once and comes down on its feet.
 * The server decides who flies, how long and how high; this fills in the flight between two snapshots
 * and how the body looks on the way.
 */
export class AirToss {
  active = false;
  /** Height above the ground in metres. */
  y = 0;
  /** Radians the body has turned over (negative: backwards) and around its own axis. */
  pitch = 0;
  twist = 0;
  private t = 0;
  private sec = 1;
  private lift = 0;
  private flip = 0;
  private spin = 0;

  /** `side`: -1 or 1, which way the body twists. */
  start(sec: number, lift: number, side = 1): void {
    if (!(sec > 0.05) || !(lift > 0)) return;
    this.active = true;
    this.t = 0;
    this.sec = Math.min(2, sec);
    this.lift = lift;
    // A high throw is a full somersault, a short hop only arches the back.
    this.flip = this.sec >= 0.68 && lift >= 2.2 ? -TAU : -0.85;
    this.spin = side * (this.flip === -TAU ? 0.75 : 0.3);
  }

  stop(): void {
    this.active = false;
    this.y = this.pitch = this.twist = 0;
  }

  /** True on the frame the hero lands. */
  update(dt: number): boolean {
    if (!this.active || !(dt > 0)) return false;
    this.t += dt;
    const u = this.t / this.sec;
    if (u >= 1) {
      this.stop();
      return true;
    }
    const arc = Math.sin(Math.PI * u);
    this.y = arc * this.lift;
    this.pitch = this.flip === -TAU ? this.flip * turnEase(u) : this.flip * arc;
    this.twist = this.spin * arc;
    return false;
  }
}
