import { UNION, UNION_GROUND, unionSpec, type UnionFinale, type UnionGround, type UnionNet } from '../../shared/unions';
import type { UltimateCast } from '../../shared/ultimateTargeting';
import type { Fighter } from './Fighter';
import type { VFXManager } from './VFXManager';
import type { SoundManager } from './SoundManager';
import type { CameraRig } from './CameraRig';
import type { UnionFilm } from './types';

type Point = { x: number; z: number };
/** `mid`: middle of the struck ground; `size`: how far it reaches from there. */
interface Show { film: UnionFilm; mid: Point; size: number; own: boolean; at: number; done: number; looked: boolean; duel: boolean; run: number }
interface Stage { vfx: VFXManager; sound: SoundManager; camera: CameraRig; me: () => Point; /** Moves the picture there and so much further back; null: gives it back. */ look: (at: (Point & { back: number }) | null) => void }

/** Everything around the joint ultimate that is not the drawing itself: the marked ground, its sounds, and the camera that looks there. */
export class UnionStage {
  private shows: Show[] = [];
  constructor(private readonly stage: Stage) {}

  /** The film of the own trio first, then the newest one. */
  get film(): UnionFilm | null { return (this.shows.find((s) => s.own) ?? this.shows[this.shows.length - 1])?.film ?? null; }

  start(key: string, net: UnionNet, finale: UnionFinale, to: Point & { y: number }, heroes: (Fighter | undefined)[], own: boolean, enemy: boolean, late: number, /** In a duel: its smaller ground. The camera has a way of its own there. */ duel?: UnionGround): void {
    const { vfx } = this.stage, at = performance.now() - late * 1000, from = { x: net.fromX, z: net.fromZ }, ground = duel ?? UNION_GROUND[finale], { shape, radius } = ground, disc = shape === 'circle';
    const long = Math.hypot(to.x - from.x, to.z - from.z), mid = disc ? to : { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    this.shows.push({ film: { key, own, enemy, members: net.members, at }, mid, size: disc ? radius : long / 2 + 2, own, at, done: 0, looked: false, duel: !!duel, run: late });
    if (this.shows.length > 2) this.shows.shift();
    if (heroes.every((f) => f)) vfx.castUnion({ heroes: heroes.map((f) => f!.unionHero()), finale, from, to, late, ground });
    // Whoever stands there has to see where to run: marked from the first moment to the last blow.
    const cast: UltimateCast = { spec: { ...unionSpec(0, finale, ground), windup: UNION.blow, channel: undefined }, origin: from, target: { x: to.x, z: to.z } };
    vfx.ultimateWarnings.show(cast, enemy ? 0xff315b : 0x29dfff, late, to.y);
  }

  /** `dt`: seconds the fight has moved on, in a duel. A machine that stutters then keeps film, sounds and blows together. */
  update(dt = 0): void {
    if (!this.shows.length) return;
    const { sound, camera, me, look } = this.stage, now = performance.now();
    this.shows = this.shows.filter((s) => {
      if (s.duel) { s.run += dt; s.at = s.film.at = now - s.run * 1000; }
      const t = (now - s.at) / 1000, p = me(), dx = s.mid.x - p.x, dz = s.mid.z - p.z, near = Math.max(0, 1 - Math.max(0, Math.hypot(dx, dz) - s.size) / 34), feel = s.own ? 1 : near;
      const beats: [number, () => void][] = [
        [0, () => { if (feel > 0) sound.playUltimateCharge(); }],
        [s.own ? 1.28 : 0.6, () => { if (feel > 0) sound.playTransformBurst(2); }],
        ...[0, 1, 2].map((i): [number, () => void] => [UNION.first + UNION.gap * i, () => { if (feel <= 0) return; if (i === 1) sound.playHakiClash(); else sound.playUltimateAccent('nova'); camera.addTrauma(0.2 * feel); }]),
        // All three have become one.
        [UNION.blow - 0.58, () => { if (feel <= 0) return; sound.playHakiClash(); sound.playTransformBurst(2); camera.addTrauma(0.3 * feel); }],
        [UNION.blow, () => { if (feel <= 0) return; sound.playFinisherBoom(); sound.playThunder(); camera.addTrauma(0.85 * feel); }],
      ];
      while (s.done < beats.length && t >= beats[s.done][0]) {
        // A tab that slept does not play everything at once.
        if (t - beats[s.done][0] < 0.35) beats[s.done][1]();
        s.done++;
      }
      // The three look at what they do; everybody else keeps the camera.
      if (s.own && !s.duel) {
        const there = t > 1.3 && t < UNION.blow + 1;
        if (there) look({ x: p.x + dx * 0.72, z: p.z + dz * 0.72, back: Math.min(24, Math.max(10, 0.85 * s.size + 0.12 * Math.hypot(dx, dz))) });
        else if (s.looked) look(null);
        s.looked = there;
      }
      return t < UNION.blow + 1.6;
    });
  }

  clear(): void { if (this.shows.some((s) => s.looked)) this.stage.look(null); this.shows = []; }
}
