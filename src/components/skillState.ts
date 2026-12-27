import { ENERGY_LINK_COST, energyLink } from '../../shared/skillLinks';
import { chargePerfect, chargePower, ultimatePlan, viewPlan, type StepPlan } from '../../shared/ultimateSteps';
import { chainStep, followUpFor, type FollowUpSpec } from '../../shared/followUps';
import { ultimateSpec } from '../../shared/ultimateTargeting';
import { getMobaSkillRageCost, getSkillRageCost } from '../game/combatRules';
import type { FighterHudState, SkillSlot, SkillSpec } from '../game/types';

/** Level at which the ultimate opens in the 5v5. */
export const ULT_LEVEL = 4;

/** A further press the R has to give right now. */
export interface StepPress {
  plan: StepPlan;
  left: number;
  of: number;
  n: number;
  /** Held back: how full, 0..1, and whether this is the moment to let go. */
  hold?: number;
  perfect?: boolean;
}

function nextPress(p1: FighterHudState): StepPress | undefined {
  if (p1.hold !== undefined)
    return { plan: ultimatePlan(p1.characterId, p1.formIndex, p1.subMode === 'snakeman'), left: 1, of: 1, n: 1,
      hold: chargePower(p1.hold), perfect: chargePerfect(p1.hold) };
  const v = p1.step;
  return v && v.n > 0 && v.s > 0 ? { plan: viewPlan(p1.characterId, v), left: v.s, of: v.of, n: v.n } : undefined;
}

/** The next step of the hero's own Q or E chain, open right now. */
export interface ChainPress { key: 'Q' | 'E'; spec: FollowUpSpec; left: number; of: number; n: number }
export function chainPress(p1: FighterHudState, key: 'Q' | 'E'): ChainPress | undefined {
  const c = p1.recasts?.[key], first = c && c.charges > 0 && c.sec > 0 ? followUpFor(p1.characterId, key) : undefined;
  const spec = first && chainStep(first, c!.step);
  return spec ? { key, spec, left: c!.sec, of: Math.max(c!.of, c!.sec), n: c!.charges } : undefined;
}

/** Everything a skill button shows, the same for the keyboard dock and the touch buttons. */
export function readSkill(
  slot: SkillSlot,
  skill: SkillSpec | undefined,
  p1: FighterHudState,
  opts: { moba: boolean; level: number; free: boolean }
) {
  const again = slot === 'O_ult' ? nextPress(p1) : undefined;
  const chain = slot === 'U_neutral' ? chainPress(p1, 'Q') : slot === 'I_neutral' ? chainPress(p1, 'E') : undefined;
  const cd = again || chain ? 0 : (p1.cooldowns[slot] ?? 0);
  const maxCd = p1.maxCooldowns[slot] ?? 4;
  const rawRageCost = getSkillRageCost(slot, skill);
  const rageCost = opts.moba ? getMobaSkillRageCost(slot, rawRageCost) : rawRageCost;
  const hasRage = opts.free || p1.rage >= rageCost;
  const onCooldown = cd > 0.05;
  const levelLocked = slot === 'O_ult' && !again && opts.moba && opts.level < ULT_LEVEL;
  /** Not enough rage: the quick version that spends energy instead. */
  const link = !hasRage && slot !== 'O_ult' ? energyLink('link_' + slot) : undefined;
  const energy = p1.skillEnergy ?? 0;
  const stacksNeeded =
    slot === 'O_ult'
      ? (ultimateSpec(p1.characterId, p1.formIndex, p1.subMode === 'snakeman').requiredPassiveStacks ?? 0)
      : 0;
  const passive = p1.passive;
  const hasStacks =
    stacksNeeded === 0 ||
    (!!passive && passive.stacks >= stacksNeeded && passive.remaining > 0 && passive.cooldown === 0);
  const canPay =
    !!again ||
    !!chain ||
    opts.free ||
    (hasStacks &&
      (link ? energy >= ENERGY_LINK_COST : slot === 'O_ult' || rageCost > 0 ? hasRage : energy >= 22));
  const isUlt = slot === 'O_ult' || rageCost >= 240;
  const isSuper = !isUlt && rawRageCost >= 200;
  return {
    slot,
    again,
    chain,
    cd,
    maxCd,
    rageCost,
    onCooldown,
    levelLocked,
    link,
    stacksNeeded,
    stacks: passive?.stacks ?? 0,
    canPay,
    ready: !onCooldown && canPay && !levelLocked,
    next: p1.skillChain?.nextQ === slot ? ('Q' as const) : p1.skillChain?.nextE === slot ? ('E' as const) : undefined,
    isUlt,
    isSuper,
    isEx: !isUlt && !isSuper && rageCost > 0,
  };
}

export type SkillState = ReturnType<typeof readSkill>;
