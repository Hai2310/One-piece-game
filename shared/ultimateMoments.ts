import { getHeroRole } from './heroRoles.ts';
import { signatures } from './heroSignatures.ts';
import type { FighterId } from './economyCatalog.ts';
import { steerRate, type UltimateSpec } from './ultimateTargeting.ts';

/**
 * What a well played R earns on top of its hit, decided by the server:
 * - `wall`: an R that pushes throws its victim against a wall or a tower.
 * - `reset`: an assassin who finishes a hero right after the R landed gets it back sooner.
 * - `again`: a takedown during a chain of strikes grants one more (`rewardStep` in ultimateSteps).
 * Turning a running beam is `steerCast` in ultimateTargeting.
 */
export type UltimateMoment = 'wall' | 'reset' | 'again';

export const WALL_SLAM = { stunMs: 650, maxHpPct: 5, windowMs: 1100 };
export const KILL_RESET = { windowMs: 3000, refundPct: 50 };

export const slamsIntoWalls = (spec: UltimateSpec) => spec.cc.kind === 'knockback';

/** Heroes whose signature already pays back cooldown do not get it twice. */
export const resetsOnKill = (id: FighterId) => getHeroRole(id) === 'ASSASSIN' && signatures[id]?.reward !== 'refund';

export const momentName = (m: UltimateMoment, en: boolean) =>
  m === 'wall' ? (en ? 'WALL SLAM!' : 'ĐẬP TƯỜNG!') : m === 'again' ? (en ? 'ONE MORE STRIKE!' : 'THÊM MỘT NHÁT R!') : en ? 'R REFRESHED!' : 'R HỒI NHANH!';

/** Lines for the skill guide; empty when this R has none of them. */
export function momentGuide(id: FighterId, spec: UltimateSpec, en: boolean): string[] {
  const lines: string[] = [];
  if (steerRate(spec)) lines.push(en
    ? '5v5 · Steer: while it runs, move the mouse or hold a movement key to turn it'
    : '5v5 · Lái chiêu: đang xả thì di chuột hoặc giữ phím di chuyển để xoay hướng');
  if (slamsIntoWalls(spec)) lines.push(en
    ? `5v5 · Wall slam: pushed into a wall or tower, the enemy is stunned ${WALL_SLAM.stunMs / 1000}s more and loses ${WALL_SLAM.maxHpPct}% max HP`
    : `5v5 · Đập tường: địch bị đẩy vào tường hoặc trụ choáng thêm ${WALL_SLAM.stunMs / 1000}s và mất ${WALL_SLAM.maxHpPct}% máu tối đa`);
  if (resetsOnKill(id)) lines.push(en
    ? `5v5 · Takedown: finish a hero within ${KILL_RESET.windowMs / 1000}s of the R hit to cut its remaining cooldown by ${KILL_RESET.refundPct}%`
    : `5v5 · Hạ gục: kết liễu tướng trong ${KILL_RESET.windowMs / 1000}s sau khi R trúng thì giảm ${KILL_RESET.refundPct}% thời gian hồi R còn lại`);
  return lines;
}
