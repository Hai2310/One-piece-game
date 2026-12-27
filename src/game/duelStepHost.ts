import { pulseDamage, ultimateHits, type AimPoint, type UltimateCast } from '../../shared/ultimateTargeting';
import { aimStep, CHARGE, chargedSpec, chargePower, chargeShare, heldTarget, inZone, rewardStep, stepHit, stepReady, viewPlan,
  type StepPlan, type StepView } from '../../shared/ultimateSteps';
import { counterDuelStep, pressDuelStep, tickDuelStep, type DuelBody, type DuelPress } from '../../shared/duelSteps';
import type { Fighter } from './Fighter';

/** The arena as the further presses of an R see it. */
export interface DuelGround {
  /** Radius a hero may stand in. */
  bounds(): number;
  /** Living enemies of a hero that are on the field. */
  foes(f: Fighter): Fighter[];
  /** A zone bites: damage as a share of the whole R. */
  burn(f: Fighter, foe: Fighter, share: number): void;
  heal(f: Fighter, amount: number): void;
  /** What is left of a running beam goes out at once. */
  cut(f: Fighter): void;
}

const gap = (a: AimPoint, b: AimPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const HURT = new Set(['hitstun', 'knockdown', 'launched', 'ringout', 'ko']);

interface Flight { f: Fighter; x: number; z: number; dx: number; dz: number; t: number; sec: number }
interface Mind { key: number; use: boolean; at: number }

/**
 * Second presses of the R in duels. Without a server this class decides everything (offline duel, training,
 * two players, tower arena, matches against a computer). Online the server does, by the same rules in
 * shared/duelSteps; then only `play`, `sway` and `fly` are used.
 */
export class DuelStepHost {
  private readonly ids = new WeakMap<Fighter, string>();
  private readonly minds = new WeakMap<Fighter, Mind>();
  private readonly flights: Flight[] = [];
  private named = 0;

  constructor(private readonly ground: DuelGround) {}

  idOf(f: Fighter): string {
    let id = this.ids.get(f);
    if (!id) this.ids.set(f, id = 'h' + ++this.named);
    return id;
  }

  private body(f: Fighter): DuelBody {
    return { uid: this.idOf(f), x: f.position.x, z: f.position.z, yaw: f.facingYaw, hp: f.hp, maxHp: f.maxHp };
  }

  /** The hero this R is about: one it has hit if there is any, else the nearest. */
  private preyOf(f: Fighter, near: AimPoint = f.position): Fighter | undefined {
    const all = this.ground.foes(f), marks = f.step?.marks;
    const hit = marks?.size ? all.filter((e) => marks.has(this.idOf(e))) : [];
    return (hit.length ? hit : all).sort((a, b) => gap(a.position, near) - gap(b.position, near))[0];
  }

  // ---------------------------------------------------------------- pressing

  /** The button goes down again. False when nothing can go off now. */
  press(f: Fighter, pointer: AimPoint, auto = false, enemy = false): boolean {
    const st = f.step, a = f.activeAttack?.targeted;
    if (!st || f.hp <= 0) return false;
    if (a?.heldMs !== undefined) return this.release(f, pointer, enemy);
    // Once the last blow has landed the hero may break off its follow-through.
    const landed = !a || (a.impacted && a.damageBeat >= (a.cast.spec.channel?.pulses ?? 1) - 1);
    if (HURT.has(f.state) || (!landed && st.plan.kind !== 'burst')) return false;
    let rest = 0;
    if (a && st.plan.kind === 'burst') {
      const n = a.cast.spec.channel?.pulses ?? 1;
      for (let i = a.damageBeat + 1; i < n; i++) rest += pulseDamage(a.cast.spec, 1000, i) / 1000;
    }
    const foe = this.preyOf(f, st.plan.kind === 'swap' ? pointer : undefined);
    const p = pressDuelStep(st, this.body(f), foe && this.body(foe), pointer, f.stepClock, this.ground.bounds(), { auto, rest });
    if (!p) return false;
    if (p.guard) f.raiseStance(st.guardUntil);
    this.play(f, foe, p, st.plan, false, enemy);
    return true;
  }

  private release(f: Fighter, pointer: AimPoint, enemy: boolean): boolean {
    const { cast, heldMs } = f.activeAttack!.targeted!, spec = chargedSpec(cast.spec, chargePower(heldMs!));
    const origin = { x: f.position.x, z: f.position.z }, most = this.ground.bounds();
    const target = heldTarget(origin, pointer, spec) ?? heldTarget(origin, cast.target, spec) ?? cast.target;
    const far = Math.hypot(target.x, target.z), fit = far > most ? most / far : 1;
    const share = chargeShare(f.step!.plan, heldMs!);
    f.step = undefined;
    return f.startAimedUltimate({ ...cast, spec, origin, target: { x: target.x * fit, z: target.z * fit }, share }, true, 0, false, 0, enemy);
  }

  /** What everybody sees of a press. `visual`: a server settles what it does. */
  play(f: Fighter, foe: Fighter | undefined, p: DuelPress, plan: StepPlan, visual: boolean, enemy: boolean): void {
    if (plan.kind === 'burst') this.ground.cut(f);
    if (p.blink) f.standAt(p.blink.x, p.blink.z);
    if (p.swap && foe) {
      foe.standAt(p.swap.x, p.swap.z);
      foe.activeAttack = null;
      foe.state = 'hitstun';
      foe.stateTimer = .34;
    }
    if (p.cast) f.startStepCast(p.cast, plan, 0, visual, 0, enemy);
    else f.playGesture();
    if (p.shove && foe && p.cast) this.fling(foe, p.shove, p.cast.spec.windup);
  }

  /** The first part, or a chain, has reached somebody. */
  hit(f: Fighter, victim: Fighter): void {
    if (f.activeAttack?.targeted && !f.activeAttack.targeted.plan) stepHit(f.step, this.idOf(victim), f.stepClock);
    if (victim.hp <= 0) rewardStep(f.step, f.stepClock);
  }

  // ---------------------------------------------------------------- every frame

  /** Runs the R of a hero nobody else runs. */
  tick(f: Fighter, dt: number, enemy: boolean): void {
    const st = f.step;
    if (!st) return;
    if (f.hp <= 0 || f.state === 'ko' || f.state === 'ringout') {
      f.step = undefined;
      return;
    }
    const a = f.activeAttack?.targeted;
    if (st.plan.kind === 'charge') {
      if (a?.heldMs === undefined) {
        // Struck while holding back: the R is lost, half its cooldown comes back.
        f.step = undefined;
        f.cooldowns.O_ult *= .5;
      } else if (a.heldMs >= CHARGE.fullMs + 500) this.release(f, a.cast.target, enemy);
      return;
    }
    const foe = this.preyOf(f), now = f.stepClock, me = this.body(f);
    if (f.takeAnswer() && foe && st.plan.kind === 'guard') {
      this.play(f, foe, { cast: counterDuelStep(st, me, this.body(foe), now, this.ground.bounds()) }, st.plan, false, enemy);
      return;
    }
    const tick = tickDuelStep(st, me, foe && this.body(foe), now, dt, 160);
    if (tick.bite) {
      if (tick.bite.heals) this.ground.heal(f, Math.round(f.maxHp * .018));
      if (foe && tick.bite.foe && tick.bite.share) this.ground.burn(f, foe, tick.bite.share);
    }
    const ahead = { x: me.x + Math.sin(me.yaw) * 8, z: me.z + Math.cos(me.yaw) * 8 };
    if (tick.auto && !this.press(f, ahead, true, enemy)) tick.over = true;
    if (tick.over && f.step === st) f.step = undefined;
  }

  /** Zones slow and drag, and whoever a throw has caught hangs in the air. Needs only what everybody is told about the R. */
  sway(owner: Fighter, v: StepView | null, victim: Fighter, id: string, dt: number): void {
    if (!v || victim.hp <= 0 || victim.untargetable) return;
    const plan = viewPlan(owner.spec.id, v), { zone } = plan;
    if (plan.kind === 'throw') {
      if (v.n > 0 && v.m?.includes(id) && !victim.inToss) victim.hang(dt);
      return;
    }
    if (plan.kind !== 'field' || !zone || v.n <= 0 || v.x === undefined) return;
    const at = zone.own ? owner.position : { x: v.x, z: v.z! }, d = gap(at, victim.position);
    if (d > zone.radius + .3) return;
    victim.slowPct = Math.max(zone.slowPct, victim.slowTimer > .25 ? victim.slowPct : 0);
    victim.slowTimer = Math.max(victim.slowTimer, .2);
    if (zone.pulls && d > .9) {
      const step = 2.4 * dt / d;
      victim.position.x += (at.x - victim.position.x) * step;
      victim.position.z += (at.z - victim.position.z) * step;
    }
  }

  fling(victim: Fighter, by: AimPoint, sec: number): void {
    victim.activeAttack = null;
    victim.state = 'hitstun';
    victim.stateTimer = sec + .12;
    victim.throwUp(sec, 2.6);
    this.flights.push({ f: victim, x: victim.position.x, z: victim.position.z, dx: by.x, dz: by.z, t: 0, sec });
  }

  /** Thrown heroes on their way. */
  fly(dt: number): void {
    const most = this.ground.bounds();
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const w = this.flights[i];
      w.t += dt;
      const p = Math.min(1, w.t / w.sec), x = w.x + w.dx * p, z = w.z + w.dz * p, fit = Math.min(1, most / Math.max(.01, Math.hypot(x, z)));
      w.f.position.x = x * fit;
      w.f.position.z = z * fit;
      if (p >= 1) this.flights.splice(i, 1);
    }
  }

  clear(): void {
    this.flights.length = 0;
  }

  // ---------------------------------------------------------------- computer opponents

  /** `wit` 0 (weak) … 1: weak ones react late, let presses pass and set seals off too early. */
  think(f: Fighter, wit: number): void {
    const st = f.step, a = f.activeAttack?.targeted, now = f.stepClock;
    if (!st || HURT.has(f.state)) return;
    const foe = this.ground.foes(f).sort((x, y) => gap(x.position, f.position) - gap(y.position, f.position))[0];
    if (!foe) return;
    const at = { x: foe.position.x, z: foe.position.z }, far = gap(at, f.position);
    if (a?.heldMs !== undefined) {
      const turn = .04 + .1 * wit;
      a.cast.target.x += (at.x - a.cast.target.x) * turn;
      a.cast.target.z += (at.z - a.cast.target.z) * turn;
      const patience = Math.min(CHARGE.fullMs + 120, 380 + wit * 1150);
      if (a.heldMs > 260 && (a.heldMs >= patience || far > a.cast.spec.range * .92)) this.press(f, a.cast.target, false, true);
      return;
    }
    if (!stepReady(st, now) || (a && st.plan.kind !== 'burst')) return;
    let mind = this.minds.get(f);
    if (mind?.key !== st.opensAt) {
      mind = { key: st.opensAt, use: Math.random() < .4 + .6 * wit, at: now + 140 + (1 - wit) * 620 * Math.random() };
      this.minds.set(f, mind);
    }
    if (!mind!.use || now < mind!.at) return;
    const { kind } = st.plan, lasts = st.closesAt - now, me = this.body(f);
    const go = (to: AimPoint) => this.press(f, to, false, true);
    if (kind === 'guard') {
      if ((far < 11 && foe.activeAttack) || lasts < 900) go(at);
    } else if (kind === 'swap' && st.pressed === 0) {
      if (inZone(st, me, at)) go(at);
    } else if (kind === 'throw') {
      go({ x: at.x * 1.6 + Math.sin(me.yaw) * 6, z: at.z * 1.6 + Math.cos(me.yaw) * 6 });
    } else {
      const spot = kind === 'decoy' && f.hp < f.maxHp * .5 ? { x: 2 * me.x - at.x, z: 2 * me.z - at.z } : at;
      const aim = aimStep(st, me, spot, st.marks.has(this.idOf(foe)) ? [this.body(foe)] : [], this.ground.bounds(), false);
      if (!aim || (kind !== 'decoy' && !ultimateHits(aim.cast, at))) return;
      if (kind === 'mark' && wit > .35 && now - st.opensAt < 1400) return;
      // The zone keeps burning; end it when the prey reaches its edge.
      if (kind === 'field' && wit > .35 && lasts > 900 && gap(st.plan.zone?.own ? me : st.at, at) < st.plan.strikes[0].radius * .72) return;
      go(spot);
    }
  }
}

/** A further press as the server tells it. */
export function heardPress(e: { stage?: number; origin?: AimPoint; target?: AimPoint; blink?: AimPoint; swap?: AimPoint; shove?: AimPoint; guard?: boolean },
  spec: UltimateCast['spec'] | undefined): DuelPress {
  return {
    ...(spec && e.stage && e.origin && e.target ? { cast: { spec, origin: { ...e.origin }, target: { ...e.target }, stage: e.stage } } : {}),
    ...(e.blink ? { blink: e.blink } : {}), ...(e.swap ? { swap: e.swap } : {}), ...(e.shove ? { shove: e.shove } : {}),
    ...(e.guard ? { guard: true as const } : {}),
  };
}
