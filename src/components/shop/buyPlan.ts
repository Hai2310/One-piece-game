import { MOBA_ITEM_MAP, MOBA_MAP_CONFIG } from '../../../shared/combatConstants';
import { finished, isPart, recipe, workshop } from '../../../shared/mobaWorkshop';

export interface BuyStep {
  /** What is asked of the server: a part, or the finished item once its three parts are in the bag. */
  id: string;
  cost: number;
  goal: string;
}

export interface BuyPlan {
  steps: BuyStep[];
  cost: number;
  /** Finished items these steps complete. */
  forged: string[];
  /** The first step the gold does not reach, with the gold still missing for it. */
  short: { step: BuyStep; gold: number } | null;
  /** Loose parts that belong to none of the goals fill the bag: something has to be sold first. */
  stuck: boolean;
}

const SLOTS = MOBA_MAP_CONFIG.economy.maxItemSlots;

/** Goals that are still to be had: not owned, and not a second pair of boots or jungle tool. */
export function openGoals(goals: readonly string[], items: readonly string[]): string[] {
  const built = finished(items);
  if (built.length >= SLOTS) return [];
  return goals.filter((id) => {
    const spec = MOBA_ITEM_MAP[id];
    if (!spec || items.includes(id)) return false;
    const order = workshop(spec, items);
    return !order.bootsConflict && !order.jungleConflict;
  });
}

/**
 * Everything `gold` can buy towards `goals`, in order, with the same rules the server applies:
 * parts one by one, at most three loose parts, and the forging price once all three are there.
 * A goal the loose parts do not allow yet waits for the next one that they do.
 */
export function buyPlan(goals: readonly string[], owned: readonly string[], gold: number): BuyPlan {
  let items = [...owned];
  let left = Math.max(0, Math.floor(gold));
  const plan: BuyPlan = { steps: [], cost: 0, forged: [], short: null, stuck: false };
  for (let guard = 0; guard < 64; guard++) {
    const open = openGoals(goals, items);
    if (!open.length) return plan;
    const goal = open.find((id) => !workshop(MOBA_ITEM_MAP[id], items).blocked);
    if (!goal) {
      plan.stuck = true;
      return plan;
    }
    const order = workshop(MOBA_ITEM_MAP[goal], items);
    const step: BuyStep = order.missing.length
      ? { id: order.missing[0], cost: MOBA_ITEM_MAP[order.missing[0]].cost, goal }
      : { id: goal, cost: order.price, goal };
    if (step.cost > left) {
      plan.short = { step, gold: step.cost - left };
      return plan;
    }
    left -= step.cost;
    plan.cost += step.cost;
    plan.steps.push(step);
    if (step.id === goal) {
      items = [...items.filter((id) => !order.parts.includes(id)), goal];
      plan.forged.push(goal);
    } else items = [...items, step.id];
  }
  return plan;
}

/** Gold still needed for an item, after the parts already in the bag. */
export function goldLeft(id: string, items: readonly string[]): number {
  const spec = MOBA_ITEM_MAP[id];
  if (!spec || items.includes(id)) return 0;
  return spec.cost - recipe(id).reduce((n, part) => n + (items.includes(part) ? MOBA_ITEM_MAP[part].cost : 0), 0);
}

/** Gold still needed for a whole set. A loose part counts for one item only. */
export function goldLeftForSet(goals: readonly string[], items: readonly string[]): number {
  const loose = new Set(items.filter(isPart));
  let sum = 0;
  for (const id of openGoals(goals, items)) {
    sum += MOBA_ITEM_MAP[id].cost;
    for (const part of recipe(id)) if (loose.delete(part)) sum -= MOBA_ITEM_MAP[part].cost;
  }
  return sum;
}

/** Finished items that need a part. */
export function madeFrom(part: string, catalog: readonly { id: string }[]): string[] {
  return catalog.filter((item) => recipe(item.id).includes(part)).map((item) => item.id);
}
