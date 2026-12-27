/**
 * Pure direction / aim rules for the 5v5 MOBA: attacks go where the player moves.
 * World space is the XZ plane; yaw = atan2(x, z).
 */

/** Aim assist half angle (a 60 degree cone in total). */
export const MOBA_AIM_ASSIST_HALF_ANGLE = Math.PI / 6;
/** Strike hitbox half angle (a 120 degree frontal swing). */
export const MOBA_HIT_ARC_HALF_ANGLE = Math.PI / 3;
/** Bodies overlapping the caster are hit as long as they are not behind. */
export const MOBA_POINT_BLANK_RANGE = 1.6;

export interface MobaAimCandidate {
  x: number;
  z: number;
  /** Body radius for large targets (towers, monsters). */
  radius?: number;
  /** Higher priority picks enemy heroes ahead of minions/monsters when inside range. */
  priority?: number;
}

/** Camera-relative input (rawX: screen right, rawZ: screen down) to world XZ. */
export function mobaScreenToWorld(
  rawX: number,
  rawZ: number,
  cameraYawRad: number
): { x: number; z: number } {
  const cos = Math.cos(cameraYawRad);
  const sin = Math.sin(cameraYawRad);
  return { x: rawX * cos + rawZ * sin, z: -rawX * sin + rawZ * cos };
}

/** Follow the actual right axis during camera easing, not the destination yaw. */
export function mobaCameraMove(x: number, z: number, matrix: readonly number[]) {
  const length = Math.hypot(matrix[0], matrix[2]);
  if (length < 1e-6) return { x, z };
  const rightX = matrix[0] / length;
  const rightZ = matrix[2] / length;
  return { x: x * rightX - z * rightZ, z: x * rightZ + z * rightX };
}

/** True when the target lies within `halfAngle` of the unit direction (dirX, dirZ). */
export function isInMobaCone(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  targetX: number,
  targetZ: number,
  halfAngle: number,
  radius = 0
): boolean {
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const dist = Math.hypot(dx, dz);
  if (dist <= Math.max(0.5, radius)) return true;
  const angle = Math.acos(Math.max(-1, Math.min(1, (dx * dirX + dz * dirZ) / dist)));
  return angle <= halfAngle + Math.asin(Math.min(1, radius / dist)) + 1e-6;
}

/** Nearest candidate that is both within `range` and inside the aim assist cone. */
export function pickMobaAimTarget<T extends MobaAimCandidate>(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  range: number,
  candidates: readonly T[]
): T | null {
  let best: T | null = null;
  let bestDist = range;
  for (const c of candidates) {
    const radius = c.radius ?? 0;
    const dist = Math.max(0, Math.hypot(c.x - originX, c.z - originZ) - radius);
    if (dist > bestDist) continue;
    if (
      !isInMobaCone(originX, originZ, dirX, dirZ, c.x, c.z, MOBA_AIM_ASSIST_HALF_ANGLE, radius)
    ) {
      continue;
    }
    best = c;
    bestDist = dist;
  }
  return best;
}

/**
 * Auto-face nearest enemy target anywhere within attack `range` (prioritizing heroes over units,
 * with slight preference toward targets closer to the forward direction on near-ties).
 */
export function pickMobaAutoFaceTarget<T extends MobaAimCandidate>(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  range: number,
  candidates: readonly T[]
): T | null {
  let best: T | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestPriority = -1;
  for (const c of candidates) {
    const radius = c.radius ?? 0;
    const dx = c.x - originX;
    const dz = c.z - originZ;
    const rawDist = Math.hypot(dx, dz);
    const dist = Math.max(0, rawDist - radius);
    if (dist > range) continue;
    const priority = c.priority ?? 0;
    const forwardDot = rawDist > 1e-4 ? (dx * dirX + dz * dirZ) / rawDist : 1;
    const score = dist - forwardDot * 0.65;
    if (priority > bestPriority || (priority === bestPriority && score < bestScore)) {
      best = c;
      bestPriority = priority;
      bestScore = score;
    }
  }
  return best;
}

/** Half the view of a running hero: a skill goes the way he runs and bends only toward a foe on that side, never back. */
export const MOBA_RUN_AIM_HALF_ANGLE = (50 / 180) * Math.PI;
/** Half the view of a hero who stands: a foe he looks at comes before one behind his back. */
export const MOBA_STAND_AIM_HALF_ANGLE = Math.PI / 3;

/**
 * The foe a Q or an E is thrown at. (dirX, dirZ) is the way the hero runs, or the way he looks while he stands.
 * Null while he runs with nobody ahead: the skill then goes straight on.
 */
export function pickMobaSkillTarget<T extends MobaAimCandidate>(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  range: number,
  candidates: readonly T[],
  running: boolean
): T | null {
  const half = running ? MOBA_RUN_AIM_HALF_ANGLE : MOBA_STAND_AIM_HALF_ANGLE;
  const ahead = candidates.filter((c) => isInMobaCone(originX, originZ, dirX, dirZ, c.x, c.z, half, c.radius ?? 0));
  return pickMobaAutoFaceTarget(originX, originZ, dirX, dirZ, range, ahead)
    ?? (running ? null : pickMobaAutoFaceTarget(originX, originZ, dirX, dirZ, range, candidates));
}

/** Whether a place lies on the side a running hero goes to. */
export function isAheadOf(dirX: number, dirZ: number, dx: number, dz: number, halfAngle = Math.PI / 3): boolean {
  const d = Math.hypot(dx, dz);
  return d < 1e-4 || (dx * dirX + dz * dirZ) / d >= Math.cos(halfAngle);
}

/** The first candidate a straight move from the origin meets on its way to (toX, toZ); `wide` is half its breadth. */
export function firstOnTheWay<T extends MobaAimCandidate>(
  originX: number,
  originZ: number,
  toX: number,
  toZ: number,
  candidates: readonly T[],
  wide = 1.3
): T | null {
  const reach = Math.hypot(toX - originX, toZ - originZ);
  if (reach < 0.01) return null;
  const dirX = (toX - originX) / reach, dirZ = (toZ - originZ) / reach;
  let best: T | null = null, first = reach + wide;
  for (const c of candidates) {
    const dx = c.x - originX, dz = c.z - originZ, radius = c.radius ?? 0;
    const along = dx * dirX + dz * dirZ;
    if (along < 0 || along - radius >= first || Math.abs(dx * dirZ - dz * dirX) > wide + radius) continue;
    best = c;
    first = along - radius;
  }
  return best;
}

/** Hitbox direction test for a strike cast from (originX, originZ) toward (dirX, dirZ). */
export function canMobaStrikeHit(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  targetX: number,
  targetZ: number,
  radius = 0
): boolean {
  const dist = Math.hypot(targetX - originX, targetZ - originZ) - radius;
  const halfAngle = dist <= MOBA_POINT_BLANK_RANGE ? Math.PI / 2 : MOBA_HIT_ARC_HALF_ANGLE;
  return isInMobaCone(originX, originZ, dirX, dirZ, targetX, targetZ, halfAngle, radius);
}

/** Half a body: a Q or an E that touches the edge of somebody hits them, and is drawn no further than that. */
export const SKILL_BODY = 0.6;
/** Half the breadth of the lane straight ahead in which a Q or an E strikes to the end of its reach. */
export const SKILL_LANE = 4;

/** Whether a Q or an E strikes a place: in a fan as far as `fan`, and in a lane straight ahead as far as `lane`. */
export function skillStrikes(ox: number, oz: number, dirX: number, dirZ: number, tx: number, tz: number, radius: number, fan: number, lane = 0): boolean {
  const dx = tx - ox, dz = tz - oz, along = dx * dirX + dz * dirZ, d = Math.hypot(dx, dz) - radius;
  if (along >= 0 && along - radius <= lane && Math.abs(dx * dirZ - dz * dirX) <= SKILL_LANE + radius) return true;
  return d <= fan && canMobaStrikeHit(ox, oz, dirX, dirZ, tx, tz, radius);
}

/** Reach of an attack with the given spec range (matches the MOBA hit resolution). */
export function mobaAttackReach(range: number): number {
  return Math.max(4.5, range + 1.5);
}
