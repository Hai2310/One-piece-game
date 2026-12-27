import {
  MOBA_BUFF_ARC_WALLS,
  MOBA_CLIFF_ANCHORS,
  MOBA_MAP_CONFIG,
  MOBA_WALL_SPECS,
  type MobaBuffArcWallSpec,
  type MobaWallSpec,
} from './combatConstants.ts';
import { isTowerVulnerable } from './mobaRules.ts';
import type { MobaTowerNetTier } from './protocol.ts';

export const MOBA_HERO_BODY_RADIUS = 0.85;
export const MOBA_MINION_BODY_RADIUS = 0.55;
export const MOBA_TOWER_COLLISION_RADIUS = 2.75;
export const MOBA_NEXUS_COLLISION_RADIUS = 4.15;
export const MOBA_LOCKED_NEXUS_BARRIER_RADIUS = 24;
/** Inner and base towers: closed to the enemy until the tower in front has fallen. */
export const MOBA_LOCKED_INNER_BARRIER_RADIUS = 12;

export function getTowerCollisionRadius(tier: string): number {
  return tier === 'nexus' ? MOBA_NEXUS_COLLISION_RADIUS : MOBA_TOWER_COLLISION_RADIUS;
}

export function getMobaMonsterCollisionRadius(kind: string): number {
  if (kind === 'kraken') return 2.9;
  if (kind === 'sea_king') return 2.5;
  if (kind === 'red_buff' || kind === 'blue_buff') return 1.85;
  return 1.35;
}

export interface MobaTowerObstacleInput {
  id: string;
  team?: 1 | 2;
  tier: string;
  x: number;
  z: number;
  alive: boolean;
}

export type MobaSolidObstacle =
  | {
      kind: 'circle';
      id: string;
      x: number;
      z: number;
      radius: number;
    }
  | {
      kind: 'obb';
      id: string;
      x: number;
      z: number;
      halfW: number;
      halfD: number;
      cos: number;
      sin: number;
      jumpClearY: number;
      boundRadius: number;
    }
  | {
      kind: 'arc';
      id: string;
      x: number;
      z: number;
      radius: number;
      halfThickness: number;
      backAngle: number;
      halfArcRad: number;
      jumpClearY: number;
      boundRadius: number;
    };

/**
 * Where a hero stands when the match begins: a loose row across the pool, a few steps towards the lanes, so that
 * nobody starts inside the shrine at the back of it.
 */
export function mobaStartPoint(team: 1 | 2, slot: number): { x: number; z: number } {
  const { fountain } = MOBA_MAP_CONFIG.bases[team === 1 ? 'blue' : 'red'];
  const along = (((slot - 1) % 5) - 2) * 2.3, out = team === 1 ? 2.6 : -2.6;
  return { x: fountain.x + along + out, z: fountain.z + along - out };
}

/** The shrine behind each spawn pool (drawn by `scenery/sanctuary.ts`): a row of four stones as wide as its foot. */
export const MOBA_SHRINE_OBSTACLES: readonly MobaSolidObstacle[] = ([1, 2] as const).flatMap((team) => {
  const { fountain } = MOBA_MAP_CONFIG.bases[team === 1 ? 'blue' : 'red'];
  const side = team === 1 ? -Math.SQRT1_2 : Math.SQRT1_2;
  return [-3.75, -1.25, 1.25, 3.75].map((k, i): MobaSolidObstacle => ({
    kind: 'circle',
    id: `shrine_${team}_${i}`,
    x: fountain.x + side * 10.6 + Math.SQRT1_2 * k,
    z: fountain.z - Math.SQRT1_2 * 10.6 + side * k,
    radius: 1.35,
  }));
});

export function buildDefaultMobaStaticPropObstacles(): MobaSolidObstacle[] {
  const out: MobaSolidObstacle[] = [...MOBA_SHRINE_OBSTACLES];
  for (let i = 0; i < MOBA_CLIFF_ANCHORS.length; i++) {
    const [x, z, r] = MOBA_CLIFF_ANCHORS[i];
    if (isPointNearAnyMobaWall(x, z, 2.6)) continue;
    out.push({
      kind: 'circle',
      id: `cliff_anchor_${i}`,
      x,
      z,
      radius: Math.max(2.0, r * 0.92),
    });
  }
  // Center Poneglyph monolith + 8 outer ring stone pillars
  out.push({ kind: 'circle', id: 'center_poneglyph', x: 0, z: 0, radius: 1.7 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    out.push({
      kind: 'circle',
      id: `center_pillar_${i}`,
      x: Math.cos(angle) * 9.6,
      z: Math.sin(angle) * 9.6,
      radius: 0.85,
    });
  }
  // 4 Buff Alcove curved-wall entrance gatepost pillars (framing each open mouth cleanly)
  for (let p = 0; p < MOBA_BUFF_ARC_WALLS.length; p++) {
    const arc = MOBA_BUFF_ARC_WALLS[p];
    for (let side = 0; side < 2; side++) {
      const tipAng = arc.backAngle + (side === 0 ? -arc.halfArcRad : arc.halfArcRad);
      out.push({
        kind: 'circle',
        id: `buff_gatepost_${p}_${side}`,
        x: arc.x + Math.cos(tipAng) * arc.radius,
        z: arc.z + Math.sin(tipAng) * arc.radius,
        radius: 0.95,
      });
    }
  }
  return out;
}

export function buildMobaObstacles(
  towers: ReadonlyArray<MobaTowerObstacleInput>,
  walls: ReadonlyArray<MobaWallSpec> = MOBA_WALL_SPECS,
  extraObstacles: ReadonlyArray<MobaSolidObstacle> = [],
  buffArcWalls: ReadonlyArray<MobaBuffArcWallSpec> = MOBA_BUFF_ARC_WALLS
): MobaSolidObstacle[] {
  const out: MobaSolidObstacle[] = [];
  for (let i = 0; i < towers.length; i++) {
    const t = towers[i];
    if (!t.alive) continue;
    out.push({
      kind: 'circle',
      id: t.id,
      x: t.x,
      z: t.z,
      radius: getTowerCollisionRadius(t.tier),
    });
  }
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    out.push({
      kind: 'obb',
      id: w.id,
      x: w.x,
      z: w.z,
      halfW: w.halfW,
      halfD: w.halfD,
      cos: Math.cos(w.rotY),
      sin: Math.sin(w.rotY),
      jumpClearY: w.jumpClearY,
      boundRadius: Math.hypot(w.halfW, w.halfD),
    });
  }
  for (let i = 0; i < buffArcWalls.length; i++) {
    const a = buffArcWalls[i];
    out.push({
      kind: 'arc',
      id: a.id,
      x: a.x,
      z: a.z,
      radius: a.radius,
      halfThickness: a.halfThickness,
      backAngle: a.backAngle,
      halfArcRad: a.halfArcRad,
      jumpClearY: a.jumpClearY,
      boundRadius: a.radius + a.halfThickness,
    });
  }
  for (let i = 0; i < extraObstacles.length; i++) {
    out.push(extraObstacles[i]);
  }
  return out;
}

/**
 * Un-jumpable enemy-only Sanctuary Barrier preventing heroes/minions of the attacking team
 * from walking, dashing, or jumping inside an invulnerable (locked) Inner or Nexus tower zone.
 */
export function resolveEnemyLockedTowerBarriers(
  x: number,
  z: number,
  unitTeam: 1 | 2,
  unitRadius: number,
  towers: ReadonlyArray<MobaTowerObstacleInput>,
  halfBound = MOBA_MAP_CONFIG.halfSize - 2
): { x: number; z: number; blocked: boolean; towerId: string | null; isNexus: boolean } {
  let px = clampCoord(x, halfBound);
  let pz = clampCoord(z, halfBound);
  let blocked = false;
  let blockedTowerId: string | null = null;
  let blockedIsNexus = false;

  const vulnerabilityInput = towers.map((t) => ({
    id: t.id,
    team: (t.team ?? (t.id.startsWith('t2_') ? 2 : 1)) as 1 | 2,
    tier: t.tier as MobaTowerNetTier,
    alive: t.alive,
  }));

  for (let pass = 0; pass < 2; pass++) {
    let anyPush = false;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      if (!t.alive) continue;
      const tTeam = t.team ?? (t.id.startsWith('t2_') ? 2 : 1);
      if (tTeam === unitTeam) continue;
      const isNexus = t.tier === 'nexus';
      if (t.tier.startsWith('outer_')) continue;
      if (isTowerVulnerable(vulnerabilityInput[i], vulnerabilityInput)) continue;

      const barrierR = isNexus
        ? MOBA_LOCKED_NEXUS_BARRIER_RADIUS
        : MOBA_LOCKED_INNER_BARRIER_RADIUS;
      const minR = barrierR + unitRadius;
      const dx = px - t.x;
      const dz = pz - t.z;
      if (Math.abs(dx) >= minR || Math.abs(dz) >= minR) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq >= minR * minR) continue;
      const d = Math.sqrt(dSq);
      let nx = 1;
      let nz = 0;
      if (d > 1e-4) {
        nx = dx / d;
        nz = dz / d;
      } else {
        const fx = unitTeam === 1 ? -t.x : t.x;
        const fz = unitTeam === 1 ? -t.z : t.z;
        const fl = Math.hypot(fx, fz) || 1;
        nx = fx / fl;
        nz = fz / fl;
      }
      px = clampCoord(t.x + nx * minR, halfBound);
      pz = clampCoord(t.z + nz * minR, halfBound);
      blocked = true;
      blockedTowerId = t.id;
      blockedIsNexus = isNexus;
      anyPush = true;
    }
    if (!anyPush) break;
  }

  return { x: px, z: pz, blocked, towerId: blockedTowerId, isNexus: blockedIsNexus };
}

/**
 * Solid pairwise body pushout across dynamic units (Hero<->Hero, Hero<->Monster,
 * Hero<->Minion, Minion<->Monster) so characters never clip straight through each other.
 */
export function resolveMobaDynamicBodies(
  bodies: ReadonlyArray<{ x: number; z: number; radius: number; mass?: number; immobile?: boolean }>,
  halfBound = MOBA_MAP_CONFIG.halfSize - 2
): void {
  const len = bodies.length;
  if (len < 2) return;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < len; i++) {
      const a = bodies[i] as { x: number; z: number; radius: number; mass?: number; immobile?: boolean };
      for (let j = i + 1; j < len; j++) {
        const b = bodies[j] as { x: number; z: number; radius: number; mass?: number; immobile?: boolean };
        if (a.immobile && b.immobile) continue;
        const minDist = a.radius + b.radius;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.abs(dx) >= minDist || Math.abs(dz) >= minDist) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minDist * minDist) continue;
        const d = Math.sqrt(dSq);
        const nx = d > 1e-4 ? dx / d : ((i + j) % 2 === 0 ? 0.7071 : -0.7071);
        const nz = d > 1e-4 ? dz / d : 0.7071;
        const overlap = minDist - d;
        const ma = a.immobile ? 1e9 : a.mass ?? 1;
        const mb = b.immobile ? 1e9 : b.mass ?? 1;
        const invSum = 1 / (1 / ma + 1 / mb);
        const wa = a.immobile ? 0 : (1 / ma) * invSum;
        const wb = b.immobile ? 0 : (1 / mb) * invSum;
        a.x = clampCoord(a.x - nx * overlap * wa, halfBound);
        a.z = clampCoord(a.z - nz * overlap * wa, halfBound);
        b.x = clampCoord(b.x + nx * overlap * wb, halfBound);
        b.z = clampCoord(b.z + nz * overlap * wb, halfBound);
      }
    }
  }
}

/**
 * Signed distance from a 2D point `(px, pz)` to the oriented wall rectangle `w`.
 * Negative inside the wall, 0 on its boundary, positive outside.
 */
export function signedDistanceToWall(px: number, pz: number, w: MobaWallSpec): number {
  const cos = Math.cos(w.rotY);
  const sin = Math.sin(w.rotY);
  const dx = px - w.x;
  const dz = pz - w.z;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const qx = Math.abs(lx) - w.halfW;
  const qz = Math.abs(lz) - w.halfD;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  const inn = Math.min(Math.max(qx, qz), 0);
  return out + inn;
}

function wrapSignedAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Signed distance from a 2D point `(px, pz)` to a curved C-shaped buff retaining wall.
 * Negative inside the solid stone crescent, 0 on its boundary, positive outside.
 */
export function signedDistanceToBuffArcWall(
  px: number,
  pz: number,
  arc: Pick<MobaBuffArcWallSpec, 'x' | 'z' | 'radius' | 'halfThickness' | 'backAngle' | 'halfArcRad'>
): number {
  const dx = px - arc.x;
  const dz = pz - arc.z;
  const ang = Math.atan2(dz, dx);
  const dAng = wrapSignedAngle(ang - arc.backAngle);
  const clampedAng =
    arc.backAngle +
    (dAng < -arc.halfArcRad ? -arc.halfArcRad : dAng > arc.halfArcRad ? arc.halfArcRad : dAng);
  const ax = arc.x + Math.cos(clampedAng) * arc.radius;
  const az = arc.z + Math.sin(clampedAng) * arc.radius;
  return Math.hypot(px - ax, pz - az) - arc.halfThickness;
}

export function isPointNearAnyMobaWall(
  px: number,
  pz: number,
  pad: number,
  walls: ReadonlyArray<MobaWallSpec> = MOBA_WALL_SPECS
): boolean {
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const quickBound = Math.hypot(w.halfW, w.halfD) + pad;
    if (Math.abs(px - w.x) > quickBound || Math.abs(pz - w.z) > quickBound) {
      continue;
    }
    if (signedDistanceToWall(px, pz, w) < pad) {
      return true;
    }
  }
  for (let i = 0; i < MOBA_BUFF_ARC_WALLS.length; i++) {
    const a = MOBA_BUFF_ARC_WALLS[i];
    const quickBound = a.radius + a.halfThickness + pad;
    if (Math.abs(px - a.x) > quickBound || Math.abs(pz - a.z) > quickBound) {
      continue;
    }
    if (signedDistanceToBuffArcWall(px, pz, a) < pad) {
      return true;
    }
  }
  return false;
}

function clampCoord(val: number, halfBound: number): number {
  if (!Number.isFinite(val)) return 0;
  return val < -halfBound ? -halfBound : val > halfBound ? halfBound : val;
}

/** Towers, nexuses and round props have no top of their own: a flying ultimate passes over them from here up. */
export const MOBA_FLY_OVER_Y = 6.5;

/**
 * Resolves a circle unit at `(x, z, y)` against alive towers, Nexus, and jump-over walls.
 * - Towers and Nexus block every jump. Only a flying ultimate at `MOBA_FLY_OVER_Y` or higher passes over them.
 * - Walls block whenever `y < obb.jumpClearY`, pushing cleanly to the nearest perimeter edge
 *   (including ejecting landed heroes whose center starts inside a wall).
 */
export function resolveMobaCircleObstacles(
  x: number,
  z: number,
  y: number,
  unitRadius: number,
  obstacles: ReadonlyArray<MobaSolidObstacle>,
  halfBound = MOBA_MAP_CONFIG.halfSize - 2
): { x: number; z: number; blocked: boolean; blockedByWall: boolean } {
  let px = clampCoord(x, halfBound);
  let pz = clampCoord(z, halfBound);
  const safeY = Number.isFinite(y) ? y : 0;
  let blocked = false;
  let blockedByWall = false;

  for (let pass = 0; pass < 3; pass++) {
    let anyPush = false;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.kind === 'circle') {
        if (safeY >= MOBA_FLY_OVER_Y) continue;
        const minR = obs.radius + unitRadius;
        const dx = px - obs.x;
        const dz = pz - obs.z;
        if (Math.abs(dx) >= minR || Math.abs(dz) >= minR) continue;
        const dSq = dx * dx + dz * dz;
        if (dSq >= minR * minR) continue;
        const d = Math.sqrt(dSq);
        const nx = d > 1e-4 ? dx / d : 1;
        const nz = d > 1e-4 ? dz / d : 0;
        px = clampCoord(obs.x + nx * minR, halfBound);
        pz = clampCoord(obs.z + nz * minR, halfBound);
        blocked = true;
        anyPush = true;
        continue;
      }

      if (obs.kind === 'arc') {
        if (safeY >= obs.jumpClearY) continue;
        const quickR = obs.boundRadius + unitRadius;
        const dx = px - obs.x;
        const dz = pz - obs.z;
        if (Math.abs(dx) > quickR || Math.abs(dz) > quickR) continue;

        const ang = Math.atan2(dz, dx);
        const dAng = wrapSignedAngle(ang - obs.backAngle);
        const clampedAng =
          obs.backAngle +
          (dAng < -obs.halfArcRad ? -obs.halfArcRad : dAng > obs.halfArcRad ? obs.halfArcRad : dAng);
        const ax = obs.x + Math.cos(clampedAng) * obs.radius;
        const az = obs.z + Math.sin(clampedAng) * obs.radius;
        const rx = px - ax;
        const rz = pz - az;
        const minR = obs.halfThickness + unitRadius;
        if (Math.abs(rx) >= minR || Math.abs(rz) >= minR) continue;
        const dSq = rx * rx + rz * rz;
        if (dSq >= minR * minR) continue;
        const d = Math.sqrt(dSq);
        let nx: number;
        let nz: number;
        if (d > 1e-4) {
          nx = rx / d;
          nz = rz / d;
        } else {
          // Exact center of curved wall: eject cleanly inward toward buff pit center
          nx = -Math.cos(clampedAng);
          nz = -Math.sin(clampedAng);
        }
        px = clampCoord(ax + nx * minR, halfBound);
        pz = clampCoord(az + nz * minR, halfBound);
        blocked = true;
        blockedByWall = true;
        anyPush = true;
        continue;
      }

      if (safeY >= obs.jumpClearY) continue;
      const quickR = obs.boundRadius + unitRadius;
      const dx = px - obs.x;
      const dz = pz - obs.z;
      if (Math.abs(dx) > quickR || Math.abs(dz) > quickR) continue;

      const lx = dx * obs.cos - dz * obs.sin;
      const lz = dx * obs.sin + dz * obs.cos;
      const clx = lx < -obs.halfW ? -obs.halfW : lx > obs.halfW ? obs.halfW : lx;
      const clz = lz < -obs.halfD ? -obs.halfD : lz > obs.halfD ? obs.halfD : lz;

      let pushLx = 0;
      let pushLz = 0;
      if (lx !== clx || lz !== clz) {
        const rx = lx - clx;
        const rz = lz - clz;
        const dSq = rx * rx + rz * rz;
        if (dSq >= unitRadius * unitRadius) continue;
        const d = Math.sqrt(dSq);
        const inv = d > 1e-5 ? 1 / d : 1;
        const push = unitRadius - d;
        pushLx = rx * inv * push;
        pushLz = rz * inv * push;
      } else {
        // Center is inside the OBB (e.g. landed back on top of a wall or flashed into interior):
        // push out along the shortest penetration face.
        const penX = obs.halfW - Math.abs(lx);
        const penZ = obs.halfD - Math.abs(lz);
        if (penX < penZ) {
          const sx = lx >= 0 ? 1 : -1;
          pushLx = sx * (obs.halfW + unitRadius) - lx;
        } else {
          const sz = lz >= 0 ? 1 : -1;
          pushLz = sz * (obs.halfD + unitRadius) - lz;
        }
      }

      px = clampCoord(px + pushLx * obs.cos + pushLz * obs.sin, halfBound);
      pz = clampCoord(pz - pushLx * obs.sin + pushLz * obs.cos, halfBound);
      blocked = true;
      blockedByWall = true;
      anyPush = true;
    }
    if (!anyPush) break;
  }

  return { x: px, z: pz, blocked, blockedByWall };
}

/**
 * Sub-stepped sweep from `(prevX, prevZ)` to `(targetX, targetZ)` so dashes and high-speed
 * movement slide cleanly along barriers without tunneling through thin walls at ground height.
 */
export function moveWithMobaCollision(
  prevX: number,
  prevZ: number,
  targetX: number,
  targetZ: number,
  y: number,
  unitRadius: number,
  obstacles: ReadonlyArray<MobaSolidObstacle>,
  halfBound = MOBA_MAP_CONFIG.halfSize - 2
): { x: number; z: number; blocked: boolean; blockedByWall: boolean } {
  const safePrevX = clampCoord(prevX, halfBound);
  const safePrevZ = clampCoord(prevZ, halfBound);
  const safeTargetX = clampCoord(targetX, halfBound);
  const safeTargetZ = clampCoord(targetZ, halfBound);
  const dx = safeTargetX - safePrevX;
  const dz = safeTargetZ - safePrevZ;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.min(12, Math.ceil(dist / 0.75)));
  const stepX = dx / steps;
  const stepZ = dz / steps;

  let cx = safePrevX;
  let cz = safePrevZ;
  let blocked = false;
  let blockedByWall = false;

  for (let s = 1; s <= steps; s++) {
    const res = resolveMobaCircleObstacles(
      cx + stepX,
      cz + stepZ,
      y,
      unitRadius,
      obstacles,
      halfBound
    );
    cx = res.x;
    cz = res.z;
    if (res.blocked) blocked = true;
    if (res.blockedByWall) blockedByWall = true;
  }

  return { x: cx, z: cz, blocked, blockedByWall };
}

const STEER_MAGS_RAD: readonly number[] = [0, 0.32, 0.65, 1.0, 1.38, 1.72];

/**
 * Feelers-based obstacle avoidance for AI bots and lane minions: samples angular offsets
 * around `(dirX, dirZ)` and picks the lowest-deviation clear tangent path.
 * `preferSign` sets deterministic left/right tie-breaking per unit so waves never orbit a tower.
 */
export function steerAroundMobaObstacles(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  unitRadius: number,
  lookahead: number,
  obstacles: ReadonlyArray<MobaSolidObstacle>,
  preferSign: 1 | -1 = 1
): { x: number; z: number; deflected: boolean } {
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-4) {
    return { x: 0, z: 0, deflected: false };
  }
  const ndx = dirX / len;
  const ndz = dirZ / len;
  const probeRadius = unitRadius + 0.18;
  const halfProbe = lookahead * 0.5;

  let fallbackX = ndx;
  let fallbackZ = ndz;
  let bestForward = -Infinity;

  for (let i = 0; i < STEER_MAGS_RAD.length; i++) {
    const mag = STEER_MAGS_RAD[i];
    const signs: readonly number[] = mag === 0 ? [1] : [preferSign, -preferSign];
    for (let si = 0; si < signs.length; si++) {
      const ang = mag * signs[si];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rx = ndx * ca - ndz * sa;
      const rz = ndx * sa + ndz * ca;

      const p1 = resolveMobaCircleObstacles(
        x + rx * halfProbe,
        z + rz * halfProbe,
        0,
        probeRadius,
        obstacles
      );
      const p2 = resolveMobaCircleObstacles(
        x + rx * lookahead,
        z + rz * lookahead,
        0,
        probeRadius,
        obstacles
      );

      if (!p1.blocked && !p2.blocked) {
        return { x: rx, z: rz, deflected: mag > 0 };
      }

      const progress = (p1.x - x) * ndx + (p1.z - z) * ndz;
      if (progress > bestForward) {
        bestForward = progress;
        fallbackX = rx;
        fallbackZ = rz;
      }
    }
  }

  return { x: fallbackX, z: fallbackZ, deflected: true };
}

/**
 * Applies soft pairwise separation between units so minion waves fan out smoothly
 * around obstacles and towers instead of stacking on a single point.
 */
export function applyMobaCircleSeparation(
  units: Array<{ x: number; z: number }>,
  unitRadius: number,
  strength = 0.45
): void {
  const minDist = unitRadius * 2.15;
  const minDistSq = minDist * minDist;
  for (let i = 0; i < units.length; i++) {
    const a = units[i];
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      if (Math.abs(dx) >= minDist || Math.abs(dz) >= minDist) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq >= minDistSq) continue;
      const d = Math.sqrt(dSq);
      const nx = d > 1e-4 ? dx / d : ((i + j) % 2 === 0 ? 1 : -1);
      const nz = d > 1e-4 ? dz / d : 0;
      const push = (minDist - d) * 0.5 * strength;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
    }
  }
}
