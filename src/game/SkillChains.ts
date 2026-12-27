import type { Fighter } from './Fighter';
import type { SkillSlot } from './types';

export type SkillButton = 'Q' | 'E';
type Direction = 'W' | 'S';
export type ChainSlot = Exclude<SkillSlot, 'O_ult'>;
export interface SkillBeat {
  key: SkillButton;
  slot: ChainSlot;
  stage: number;
  direction?: Direction;
  taps: number;
  label: string;
}

const TAP_GAP = 450;
const slots = {
  Q: ['U_neutral', 'W_U', 'S_U'],
  E: ['I_neutral', 'W_I', 'S_I'],
} as const;

/**
 * One key combo, one move: Q, W+Q, S+Q (and E, W+E, S+E).
 * The direction is the held movement key, or one tapped just before the skill key.
 * `taps` and `stage` stay in the signature for callers; repeated taps or presses
 * no longer rotate into other moves.
 */
export function skillBeat(key: SkillButton, direction: Direction | undefined, _taps = 1, _stage = 1): SkillBeat {
  const slot = slots[key][direction === 'W' ? 1 : direction === 'S' ? 2 : 0];
  const label = (direction ? direction + ' + ' : '') + key;
  return {key, direction, taps: direction ? 1 : 0, stage: 1, slot, label};
}

// Capture key times independently of simulation speed, hit-stop and the normal 220ms input buffer.
export class SkillChains {
  private hero?: Fighter;
  private direction?: Direction;
  private tapUntil = 0;
  private queue: SkillBeat[] = [];
  private last?: SkillBeat;
  private lastUntil = 0;

  reset() {
    this.hero = undefined;
    this.direction = undefined;
    this.tapUntil = this.lastUntil = 0;
    this.queue.length = 0;
    this.last = undefined;
  }

  private sync(hero: Fighter) {
    if (this.hero !== hero) {
      this.reset();
      this.hero = hero;
    }
  }

  tap(hero: Fighter, dir: Direction, now: number) {
    this.sync(hero);
    this.direction = dir;
    this.tapUntil = now + TAP_GAP;
  }

  press(hero: Fighter, key: SkillButton, held: Direction | undefined, now: number) {
    this.sync(hero);
    const dir = held ?? (now <= this.tapUntil ? this.direction : undefined);
    this.tapUntil = 0;
    // One buffered press per key: mashing Q does not queue extra casts.
    if (this.queue.some((b) => b.key === key)) return;
    this.queue.push(skillBeat(key, dir));
  }

  get pending() { return this.hero !== undefined; }

  ready(hero: Fighter, now: number) {
    if (!this.hero) return;
    this.sync(hero);
    if (!this.queue.length) {
      if (now > Math.max(this.lastUntil, this.tapUntil)) this.reset();
      return;
    }
    const atk = hero.activeAttack;
    if (atk && (atk.isUltimate || atk.elapsed < atk.startupSec + atk.activeSec)) return;
    if (!hero.canAct() && !atk) return;
    this.last = this.queue.shift()!;
    this.lastUntil = now + 700;
    return this.last;
  }

  hud(hero: Fighter) {
    if (this.hero !== hero || (!this.last && !this.queue.length)) return;
    return {
      label: this.last?.label ?? this.queue[0]?.label ?? '',
      nextQ: skillBeat('Q', this.direction).slot,
      nextE: skillBeat('E', this.direction).slot,
      queued: this.queue.map(b => b.label).join(' → '),
    };
  }
}
