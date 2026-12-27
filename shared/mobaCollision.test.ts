import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOBA_BUFF_ARC_WALLS,
  MOBA_MAP_CONFIG,
  MOBA_MONSTER_CAMPS,
  MOBA_TOWER_SPECS,
  MOBA_WALL_SPECS,
} from './combatConstants.ts';
import { REACTIVE_BUSH_CONFIGS, pointInPolygon2D } from './bushConfig.ts';
import { createCrowdControlRuntimeState } from './crowdControl.ts';
import {
  MOBA_HERO_BODY_RADIUS,
  MOBA_LOCKED_INNER_BARRIER_RADIUS,
  MOBA_LOCKED_NEXUS_BARRIER_RADIUS,
  MOBA_MINION_BODY_RADIUS,
  MOBA_SHRINE_OBSTACLES,
  buildMobaObstacles,
  getMobaMonsterCollisionRadius,
  getTowerCollisionRadius,
  mobaStartPoint,
  moveWithMobaCollision,
  resolveEnemyLockedTowerBarriers,
  resolveMobaCircleObstacles,
  resolveMobaDynamicBodies,
  signedDistanceToBuffArcWall,
  signedDistanceToWall,
  steerAroundMobaObstacles,
} from './mobaCollision.ts';
import { MobaMatchSimulation, getLaneWaypoints } from '../src/server/mobaSimulation.ts';
import { driveMobaBots } from '../src/server/mobaBots.ts';

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq <= 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

test('MOBA jumpable walls: 40 walls with exact (-x, -z) symmetry & clear layout', () => {
  assert.equal(MOBA_WALL_SPECS.length, 40);
  assert.ok(MOBA_WALL_SPECS.length >= 40);

  const ids = new Set<string>();
  const fountains = [MOBA_MAP_CONFIG.bases.blue.fountain, MOBA_MAP_CONFIG.bases.red.fountain];
  const laneSets = [
    getLaneWaypoints(1, 'top'),
    getLaneWaypoints(1, 'mid'),
    getLaneWaypoints(1, 'bot'),
    getLaneWaypoints(2, 'top'),
    getLaneWaypoints(2, 'mid'),
    getLaneWaypoints(2, 'bot'),
  ];

  for (let i = 0; i < MOBA_WALL_SPECS.length; i++) {
    const w = MOBA_WALL_SPECS[i];
    assert.ok(!ids.has(w.id), `Duplicate wall id ${w.id}`);
    ids.add(w.id);

    const mirror = MOBA_WALL_SPECS.find(
      (o) =>
        o.id !== w.id &&
        Math.abs(o.x + w.x) < 0.01 &&
        Math.abs(o.z + w.z) < 0.01 &&
        Math.abs(o.rotY - w.rotY) < 0.01 &&
        Math.abs(o.halfW - w.halfW) < 0.01 &&
        Math.abs(o.halfD - w.halfD) < 0.01 &&
        Math.abs(o.jumpClearY - w.jumpClearY) < 0.01
    );
    assert.ok(mirror, `Wall ${w.id} missing exact (-x, -z) mirror counterpart`);

    for (const t of MOBA_TOWER_SPECS) {
      const sd = signedDistanceToWall(t.x, t.z, w);
      const minClear = getTowerCollisionRadius(t.tier) + 2.8;
      assert.ok(
        sd >= minClear,
        `Wall ${w.id} too close to tower ${t.id}: ${sd.toFixed(2)}m < ${minClear.toFixed(2)}m`
      );
    }

    for (const f of fountains) {
      const sd = signedDistanceToWall(f.x, f.z, w);
      assert.ok(sd >= 10, `Wall ${w.id} too close to fountain (${f.x},${f.z}): ${sd.toFixed(2)}m`);
    }

    for (const c of MOBA_MONSTER_CAMPS) {
      const sd = signedDistanceToWall(c.x, c.z, w);
      assert.ok(sd >= 4.8, `Wall ${w.id} overlaps camp ${c.id}: ${sd.toFixed(2)}m < 4.8m`);
    }

    for (const b of REACTIVE_BUSH_CONFIGS) {
      // Organic bush outlines hug walls (>= 1.0m clearance at every outline vertex) and never swallow one.
      if (b.shape.kind === 'polygon') {
        for (const [px, pz] of b.shape.points) {
          const sd = signedDistanceToWall(px, pz, w);
          assert.ok(sd >= 1.0, `Wall ${w.id} too close to bush ${b.id}: ${sd.toFixed(2)}m < 1.0m`);
        }
        assert.equal(pointInPolygon2D(w.x, w.z, b.shape.points), false, `Wall ${w.id} centre inside bush ${b.id}`);
      }
    }

    for (const pts of laneSets) {
      for (let p = 0; p < pts.length - 1; p++) {
        const a = pts[p];
        const b = pts[p + 1];
        for (let s = 0; s <= 20; s++) {
          const frac = s / 20;
          const px = a.x + (b.x - a.x) * frac;
          const pz = a.z + (b.z - a.z) * frac;
          const sd = signedDistanceToWall(px, pz, w);
          assert.ok(
            sd >= 4.8,
            `Wall ${w.id} too close to minion lane sample (${px.toFixed(1)},${pz.toFixed(1)}): ${sd.toFixed(2)}m`
          );
        }
      }
    }

    const cos = Math.cos(w.rotY);
    const sin = Math.sin(w.rotY);
    for (let j = i + 1; j < MOBA_WALL_SPECS.length; j++) {
      const o = MOBA_WALL_SPECS[j];
      let minGap = Infinity;
      for (const sx of [-1, 0, 1]) {
        for (const sz of [-1, 0, 1]) {
          const lx = sx * w.halfW;
          const lz = sz * w.halfD;
          const px = w.x + lx * cos + lz * sin;
          const pz = w.z - lx * sin + lz * cos;
          minGap = Math.min(minGap, signedDistanceToWall(px, pz, o));
        }
      }
      assert.ok(
        minGap >= 3.2,
        `Walls ${w.id} and ${o.id} too close (${minGap.toFixed(2)}m < 3.2m corridor)`
      );
    }
  }
});

test('Collision solver blocks ground heroes & dashes on walls/towers, allows jumping over walls, and unblocks destroyed towers', () => {
  const towers = MOBA_TOWER_SPECS.map((t) => ({
    id: t.id,
    tier: t.tier,
    x: t.x,
    z: t.z,
    alive: true,
  }));
  const obstacles = buildMobaObstacles(towers);

  // 1) Grounded hero cannot walk or dash through wall_bot_ridge_blue (x: -16, z: 88, rotY: 0, halfD: 1.2)
  const wall = MOBA_WALL_SPECS.find((w) => w.id === 'wall_bot_ridge_blue')!;
  const walkBlocked = resolveMobaCircleObstacles(
    wall.x,
    wall.z + 0.5,
    0,
    MOBA_HERO_BODY_RADIUS,
    obstacles
  );
  assert.equal(walkBlocked.blocked, true);
  assert.equal(walkBlocked.blockedByWall, true);
  assert.ok(
    signedDistanceToWall(walkBlocked.x, walkBlocked.z, wall) >= MOBA_HERO_BODY_RADIUS - 0.01
  );

  // Anti-tunneling: 6m ground dash straight across thin wall stops outside on entry side
  const dashSweep = moveWithMobaCollision(
    wall.x,
    wall.z - 3.0,
    wall.x,
    wall.z + 3.0,
    0,
    MOBA_HERO_BODY_RADIUS,
    obstacles
  );
  assert.equal(dashSweep.blocked, true);
  assert.ok(dashSweep.z <= wall.z - wall.halfD - MOBA_HERO_BODY_RADIUS + 0.02);

  // 2) Jumping hero (y = 1.4 >= wall.jumpClearY) crosses straight over the wall cleanly
  const jumpOver = moveWithMobaCollision(
    wall.x,
    wall.z - 3.0,
    wall.x,
    wall.z + 3.0,
    1.4,
    MOBA_HERO_BODY_RADIUS,
    obstacles
  );
  assert.equal(jumpOver.blockedByWall, false);
  assert.ok(Math.abs(jumpOver.z - (wall.z + 3.0)) < 0.01);

  // Landing right on top of wall center ejects cleanly outside without NaN
  const landed = resolveMobaCircleObstacles(
    wall.x,
    wall.z,
    0,
    MOBA_HERO_BODY_RADIUS,
    obstacles
  );
  assert.ok(Number.isFinite(landed.x) && Number.isFinite(landed.z));
  assert.ok(signedDistanceToWall(landed.x, landed.z, wall) >= MOBA_HERO_BODY_RADIUS - 0.01);

  // 3) Alive outer tower & Nexus STILL block even while airborne (y = 1.6)
  const nexus = towers.find((t) => t.id === 't2_nexus')!;
  const nexusPush = resolveMobaCircleObstacles(
    nexus.x - 1.5,
    nexus.z,
    1.6,
    MOBA_HERO_BODY_RADIUS,
    obstacles
  );
  assert.equal(nexusPush.blocked, true);
  assert.ok(
    Math.hypot(nexusPush.x - nexus.x, nexusPush.z - nexus.z) >=
      getTowerCollisionRadius('nexus') + MOBA_HERO_BODY_RADIUS - 0.02
  );

  // 4) Destroyed tower stops blocking immediately
  const outerTop = towers.find((t) => t.id === 't1_outer_top')!;
  outerTop.alive = false;
  const clearedObstacles = buildMobaObstacles(towers);
  const throughDestroyed = resolveMobaCircleObstacles(
    outerTop.x,
    outerTop.z,
    0,
    MOBA_HERO_BODY_RADIUS,
    clearedObstacles
  );
  assert.equal(throughDestroyed.blocked, false);

  // 5) Steer feelers deflect a direct straight-on approach around a tower and an angled wall
  const steerTower = steerAroundMobaObstacles(
    nexus.x - 6.0,
    nexus.z,
    1,
    0,
    MOBA_HERO_BODY_RADIUS,
    5.5,
    obstacles
  );
  assert.equal(steerTower.deflected, true);
  assert.ok(Math.abs(steerTower.z) > 0.25);

  const angledWall = MOBA_WALL_SPECS.find((w) => w.id === 'wall_mid_flank_blue_n')!;
  const steerWall = steerAroundMobaObstacles(
    angledWall.x - 3.5,
    angledWall.z - 3.5,
    1,
    1,
    MOBA_MINION_BODY_RADIUS,
    5.0,
    obstacles
  );
  assert.equal(steerWall.deflected, true);
});

test('MobaMatchSimulation: Kraken never fakes alive=true outside vision, towers block heroes, and minions can still hit Nexus', () => {
  const now = 100_000;
  const initHeroes = [
    { uid: 'b1', slot: 1 as const, team: 1 as const, username: 'Blue1', fighterId: 'luffy' as const, skinId: 'skin_default', maxHp: 3000 },
    { uid: 'b2', slot: 2 as const, team: 1 as const, username: 'Blue2', fighterId: 'zoro' as const, skinId: 'skin_default', maxHp: 3000 },
    { uid: 'b3', slot: 3 as const, team: 1 as const, username: 'Blue3', fighterId: 'sanji' as const, skinId: 'skin_default', maxHp: 3000 },
    { uid: 'r1', slot: 4 as const, team: 2 as const, username: 'Red1', fighterId: 'kaido' as const, skinId: 'skin_default', maxHp: 3000 },
    { uid: 'r2', slot: 5 as const, team: 2 as const, username: 'Red2', fighterId: 'akainu_magma' as const, skinId: 'skin_default', maxHp: 3000 },
    { uid: 'r3', slot: 6 as const, team: 2 as const, username: 'Red3', fighterId: 'kizaru_light' as const, skinId: 'skin_default', maxHp: 3000 },
  ];

  // Test both fastJungleSpawn=true (180s Kraken) and false (480s Kraken) at t = 133s and 140s
  for (const fast of [true, false]) {
    const sim = new MobaMatchSimulation('ROOM_KR', initHeroes, now, { fastJungleSpawn: fast });
    const kraken = sim.monsters.find((m) => m.kind === 'kraken')!;
    const hero = sim.heroes[0];

    for (const sec of [133, 140]) {
      sim.elapsedSec = sec;
      // Hero far at fountain (>160m away)
      hero.x = -108;
      hero.z = 108;
      const farSnap = sim.buildTeamSnapshot(1, true, now + sec * 1000);
      const farKraken = farSnap.monsters.find((m) => m.kind === 'kraken')!;
      assert.equal(
        farKraken.alive,
        false,
        `Unspawned Kraken (fast=${fast}, t=${sec}s) must report alive=false even far outside 16m`
      );
      assert.equal(kraken.alive, false);

      // Walk close (<6m) to Kraken pit (-54, -54)
      hero.x = -54;
      hero.z = -50;
      const closeSnap = sim.buildTeamSnapshot(1, true, now + sec * 1000 + 50);
      const closeKraken = closeSnap.monsters.find((m) => m.kind === 'kraken')!;
      assert.equal(closeKraken.alive, false);
    }
  }

  // Hero validateHeroMove is pushed outside alive outer tower footprint
  const sim2 = new MobaMatchSimulation('ROOM_COL', initHeroes, now);
  const outerTop = sim2.towers.find((t) => t.id === 't1_outer_top')!;
  const h1 = sim2.heroes[0];
  h1.x = outerTop.x - 4.0;
  h1.z = outerTop.z;
  sim2.validateHeroMove(h1.uid, outerTop.x, 0, outerTop.z, 0, 'run', 0, now + 150);
  const distFromTower = Math.hypot(h1.x - outerTop.x, h1.z - outerTop.z);
  assert.ok(
    distFromTower >= getTowerCollisionRadius(outerTop.tier) + MOBA_HERO_BODY_RADIUS - 0.05,
    `Hero clipped inside tower: ${distFromTower.toFixed(2)}m`
  );

  // Melee minion standing flush outside vulnerable enemy Nexus can hit and damage it
  for (const t of sim2.towers) {
    if (t.team === 2 && t.tier !== 'nexus') {
      t.alive = false;
      t.hp = 0;
    }
  }
  const nexus2 = sim2.towers.find((t) => t.id === 't2_nexus')!;
  const nxBefore = nexus2.hp;
  const edgeOffset = getTowerCollisionRadius('nexus') + MOBA_MINION_BODY_RADIUS + 0.1;
  sim2.minions.push({
    id: 9999,
    team: 1,
    lane: 'mid',
    kind: 'melee',
    x: nexus2.x - edgeOffset,
    z: nexus2.z,
    facingYaw: 0,
    hp: 600,
    maxHp: 600,
    atk: 45,
    speed: 6.5,
    range: 2.6,
    waypointIdx: 4,
    attackCooldown: 0,
    attacking: false,
    lastDamagerUid: null,
    lastDamagedAtMs: 0,
    y: 0,
    ccState: createCrowdControlRuntimeState(),
  });
  sim2.tick(0.2, now + 300);
  assert.ok(nexus2.hp < nxBefore, `Expected melee minion at collision rim to damage Nexus (${nexus2.hp} vs ${nxBefore})`);

  // Chasing Kraken/monster stops or steers around pit wall instead of clipping straight through
  const kraken2 = sim2.monsters.find((m) => m.kind === 'kraken')!;
  const krakenWall = MOBA_WALL_SPECS.find((w) => w.id === 'wall_kraken_nw')!;
  kraken2.alive = true;
  kraken2.inCombat = true;
  kraken2.aggroUid = h1.uid;
  kraken2.x = krakenWall.x + 2.4;
  kraken2.z = krakenWall.z + 2.4;
  h1.x = krakenWall.x - 4.5;
  h1.z = krakenWall.z - 4.5;
  sim2.tick(0.2, now + 500);
  assert.ok(
    signedDistanceToWall(kraken2.x, kraken2.z, krakenWall) >= 1.5,
    `Chasing monster clipped wall: sd=${signedDistanceToWall(kraken2.x, kraken2.z, krakenWall).toFixed(2)}m`
  );
});

test('Sanctuary Barriers block enemies from entering locked Inner & Base (12m) and Nexus (24m) zones, while allies pass freely', () => {
  const towers = MOBA_TOWER_SPECS.map((t) => ({
    id: t.id,
    team: t.team,
    tier: t.tier,
    x: t.x,
    z: t.z,
    alive: true,
  }));
  const t2InnerMid = towers.find((t) => t.id === 't2_inner_mid')!;
  const t2OuterMid = towers.find((t) => t.id === 't2_outer_mid')!;
  const t2BaseMid = towers.find((t) => t.id === 't2_base_mid')!;
  const t2Nexus = towers.find((t) => t.id === 't2_nexus')!;

  // Enemy hero (team 1) cannot enter locked t2_inner_mid (within 12m barrier)
  const blockedInner = resolveEnemyLockedTowerBarriers(
    t2InnerMid.x - 4,
    t2InnerMid.z + 4,
    1,
    MOBA_HERO_BODY_RADIUS,
    towers
  );
  assert.equal(blockedInner.blocked, true);
  assert.equal(blockedInner.isNexus, false);
  assert.ok(
    Math.hypot(blockedInner.x - t2InnerMid.x, blockedInner.z - t2InnerMid.z) >=
      MOBA_LOCKED_INNER_BARRIER_RADIUS + MOBA_HERO_BODY_RADIUS - 0.05
  );

  // Enemy hero cannot enter locked t2_nexus (within 24m barrier) even while airborne/jumping
  const blockedNexus = resolveEnemyLockedTowerBarriers(
    t2Nexus.x - 10,
    t2Nexus.z + 10,
    1,
    MOBA_HERO_BODY_RADIUS,
    towers
  );
  assert.equal(blockedNexus.blocked, true);
  assert.equal(blockedNexus.isNexus, true);
  assert.ok(
    Math.hypot(blockedNexus.x - t2Nexus.x, blockedNexus.z - t2Nexus.z) >=
      MOBA_LOCKED_NEXUS_BARRIER_RADIUS + MOBA_HERO_BODY_RADIUS - 0.05
  );

  // Allied hero (team 2) walks freely inside own Nexus Sanctuary Barrier
  const allyPass = resolveEnemyLockedTowerBarriers(
    t2Nexus.x - 6,
    t2Nexus.z + 6,
    2,
    MOBA_HERO_BODY_RADIUS,
    towers
  );
  assert.equal(allyPass.blocked, false);

  // Outer mid opens inner mid, inner mid opens base mid, base mid opens the main building
  t2OuterMid.alive = false;
  const innerUnlocked = resolveEnemyLockedTowerBarriers(
    t2InnerMid.x - 6,
    t2InnerMid.z + 6,
    1,
    MOBA_HERO_BODY_RADIUS,
    towers
  );
  assert.equal(innerUnlocked.blocked, false);

  const atBase = () => resolveEnemyLockedTowerBarriers(t2BaseMid.x - 6, t2BaseMid.z + 6, 1, MOBA_HERO_BODY_RADIUS, towers);
  assert.equal(atBase().blocked, true);
  t2InnerMid.alive = false;
  assert.equal(atBase().blocked, false);
  // the ground in front of a base tower lies outside the closed ring of the main building
  for (const t of towers.filter((q) => q.tier.startsWith('base_'))) {
    const home = towers.find((q) => q.team === t.team && q.tier === 'nexus')!;
    assert.ok(Math.hypot(t.x - home.x, t.z - home.z) > MOBA_LOCKED_NEXUS_BARRIER_RADIUS + getTowerCollisionRadius(t.tier), t.id);
  }

  t2BaseMid.alive = false;
  const nexusUnlocked = resolveEnemyLockedTowerBarriers(
    t2Nexus.x - 10,
    t2Nexus.z + 10,
    1,
    MOBA_HERO_BODY_RADIUS,
    towers
  );
  assert.equal(nexusUnlocked.blocked, false);
});

test('Dynamic unit pushout keeps Hero<->Hero and Hero<->Monster bodies solid and non-overlapping', () => {
  const bodies = [
    { x: 10, z: 10, radius: MOBA_HERO_BODY_RADIUS, mass: 1.4 },
    { x: 10.3, z: 10.1, radius: MOBA_HERO_BODY_RADIUS, mass: 1.4 },
    { x: 10.2, z: 10.4, radius: 2.9, mass: 6.0 },
  ];
  resolveMobaDynamicBodies(bodies);
  const d01 = Math.hypot(bodies[0].x - bodies[1].x, bodies[0].z - bodies[1].z);
  const d02 = Math.hypot(bodies[0].x - bodies[2].x, bodies[0].z - bodies[2].z);
  const d12 = Math.hypot(bodies[1].x - bodies[2].x, bodies[1].z - bodies[2].z);
  assert.ok(d01 >= MOBA_HERO_BODY_RADIUS * 2 - 0.02, `Hero<->Hero overlap: ${d01.toFixed(3)}`);
  assert.ok(d02 >= MOBA_HERO_BODY_RADIUS + 2.9 - 0.02, `Hero<->Monster overlap: ${d02.toFixed(3)}`);
  assert.ok(d12 >= MOBA_HERO_BODY_RADIUS + 2.9 - 0.02, `Hero<->Monster overlap: ${d12.toFixed(3)}`);
});

test('60s 3-lane minion march regression: all waves advance past own towers with zero stuck orbiting', () => {
  const now = 200_000;
  const sim = new MobaMatchSimulation(
    'MARCH_60S',
    [
      { uid: 'b1', slot: 1, team: 1, username: 'B1', fighterId: 'luffy', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'b2', slot: 2, team: 1, username: 'B2', fighterId: 'zoro', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'b3', slot: 3, team: 1, username: 'B3', fighterId: 'sanji', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r1', slot: 4, team: 2, username: 'R1', fighterId: 'kaido', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r2', slot: 5, team: 2, username: 'R2', fighterId: 'akainu_magma', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r3', slot: 6, team: 2, username: 'R3', fighterId: 'kizaru_light', skinId: 'skin_default', maxHp: 3000 },
    ],
    now
  );

  // Track furthest lane progress across all simulated frames so wave clashes still prove full march
  const bestProgress = new Map<string, number>();
  for (let step = 1; step <= 1200; step++) {
    sim.tick(0.05, now + step * 50);
    for (const m of sim.minions) {
      const key = `${m.team}_${m.lane}`;
      const progress =
        m.lane === 'mid'
          ? m.team === 1
            ? 152 + (m.x - m.z)
            : 152 + (m.z - m.x)
          : m.lane === 'top'
            ? m.team === 1
              ? (104 - m.z) + (m.x + 104)
              : (m.z + 104) + (104 - m.x)
            : m.team === 1
              ? (m.x + 104) + (104 - m.z)
              : (104 - m.x) + (m.z + 104);
      bestProgress.set(key, Math.max(bestProgress.get(key) ?? -999, progress));
    }
  }

  for (const key of ['1_top', '1_mid', '1_bot', '2_top', '2_mid', '2_bot']) {
    const p = bestProgress.get(key) ?? -999;
    assert.ok(
      p > 120,
      `Lane wave ${key} stalled (max progress ${p.toFixed(1)} <= 120; possible tower orbit bug)`
    );
  }
});

test('3v3 online disconnect continuity: bot autopilot seamlessly takes over after 8s grace and reconnect restores human control', () => {
  const now = 300_000;
  const sim = new MobaMatchSimulation(
    'DC_BOT_TAKEOVER',
    [
      { uid: 'b1', slot: 1, team: 1, username: 'B1', fighterId: 'luffy', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'b2', slot: 2, team: 1, username: 'B2', fighterId: 'zoro', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'b3', slot: 3, team: 1, username: 'B3', fighterId: 'sanji', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r1', slot: 4, team: 2, username: 'R1', fighterId: 'kaido', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r2', slot: 5, team: 2, username: 'R2', fighterId: 'akainu_magma', skinId: 'skin_default', maxHp: 3000 },
      { uid: 'r3', slot: 6, team: 2, username: 'R3', fighterId: 'kizaru_light', skinId: 'skin_default', maxHp: 3000 },
    ],
    now
  );

  const b1 = sim.getHero('b1')!;
  const startX = b1.x;
  const startZ = b1.z;

  sim.setHeroConnected('b1', false, now);
  assert.equal(sim.isHeroBotTakeover('b1', now + 2000), false);
  assert.equal(sim.isHeroBotTakeover('b1', now + 8500), true);

  for (let s = 1; s <= 120; s++) {
    const t = now + 8500 + s * 50;
    driveMobaBots(sim, ['b1'], 0.05, t);
    sim.tick(0.05, t);
  }

  assert.equal(sim.winningTeam, null, 'Match must continue normally when 1 player disconnects');
  assert.ok(
    Math.hypot(b1.x - startX, b1.z - startZ) > 12,
    `Disconnected hero b1 under bot takeover must leave fountain and keep playing (moved only ${Math.hypot(b1.x - startX, b1.z - startZ).toFixed(1)}m)`
  );

  sim.setHeroConnected('b1', true, now + 15000);
  assert.equal(sim.isHeroBotTakeover('b1', now + 15050), false);
});

test('Curved C-shaped Buff retaining walls catch knocked-back buffs inside alcove, allow open-mouth exit, and monsters emit attack pulses', () => {
  assert.equal(MOBA_BUFF_ARC_WALLS.length, 4);
  for (const arc of MOBA_BUFF_ARC_WALLS) {
    // Exact (-x, -z) mirror counterpart check
    const mirror = MOBA_BUFF_ARC_WALLS.find(
      (o) =>
        o.id !== arc.id &&
        Math.abs(o.x + arc.x) < 0.01 &&
        Math.abs(o.z + arc.z) < 0.01 &&
        Math.abs(o.radius - arc.radius) < 0.01 &&
        o.isBlueBuff === arc.isBlueBuff
    );
    assert.ok(mirror, `Buff arc wall ${arc.id} missing (-x, -z) mirror`);

    // Must not overlap any bush
    for (const b of REACTIVE_BUSH_CONFIGS) {
      if (b.shape.kind !== 'polygon') continue;
      for (const [px, pz] of b.shape.points) {
        const sd = signedDistanceToBuffArcWall(px, pz, arc);
        assert.ok(sd >= 1.0, `Buff arc wall ${arc.id} too close to bush ${b.id}: ${sd.toFixed(2)}m`);
      }
      assert.equal(pointInPolygon2D(arc.x, arc.z, b.shape.points), false, `Buff pit ${arc.id} inside bush ${b.id}`);
    }

    // Knocking a buff straight into the curved back wall stops it solidly INSIDE the pit!
    const obstacles = buildMobaObstacles([], MOBA_WALL_SPECS, [], MOBA_BUFF_ARC_WALLS);
    const buffR = getMobaMonsterCollisionRadius('red_buff');
    const backDx = Math.cos(arc.backAngle);
    const backDz = Math.sin(arc.backAngle);
    const slammedIntoWall = moveWithMobaCollision(
      arc.x,
      arc.z,
      arc.x + backDx * 14,
      arc.z + backDz * 14,
      0,
      buffR,
      obstacles
    );
    assert.equal(slammedIntoWall.blockedByWall, true, `Expected ${arc.id} to catch buff knockback`);
    const distInside = Math.hypot(slammedIntoWall.x - arc.x, slammedIntoWall.z - arc.z);
    assert.ok(
      distInside <= arc.radius - arc.halfThickness - buffR + 0.15,
      `Buff pushed past curved wall ${arc.id}: dist=${distInside.toFixed(2)}m`
    );

    // Pushing straight out the open front mouth lets the buff exit cleanly
    const openDx = -backDx;
    const openDz = -backDz;
    const pulledOutMouth = moveWithMobaCollision(
      arc.x,
      arc.z,
      arc.x + openDx * 12,
      arc.z + openDz * 12,
      0,
      buffR,
      obstacles
    );
    assert.equal(pulledOutMouth.blockedByWall, false, `Open mouth of ${arc.id} must stay clear`);
    assert.ok(Math.hypot(pulledOutMouth.x - arc.x, pulledOutMouth.z - arc.z) >= 11.5);
  }

  // Verify easy-clear monster HP, gradual leash regen (no instant 100% wipe), and explicit attackSeq pulses
  const now = 400_000;
  const sim = new MobaMatchSimulation(
    'MON_PULSE_TEST',
    [
      { uid: 'b1', slot: 1, team: 1, username: 'B1', fighterId: 'luffy', skinId: 'skin_default', maxHp: 4000 },
      { uid: 'r1', slot: 4, team: 2, username: 'R1', fighterId: 'kaido', skinId: 'skin_default', maxHp: 4000 },
    ],
    now
  );
  const b1 = sim.getHero('b1')!;
  const redBuff = sim.monsters.find((m) => m.id === 'camp_blue_redbuff')!;
  assert.ok(redBuff.maxHp <= 2000, `Expected approachable Red Buff HP <= 2000, got ${redBuff.maxHp}`);
  redBuff.alive = true;
  redBuff.hp = redBuff.maxHp;

  // Position hero inside the open entrance facing into the curved back wall
  const arc = MOBA_BUFF_ARC_WALLS.find((a) => a.id === 'buff_arc_blue_redbuff')!;
  b1.x = redBuff.homeX - Math.cos(arc.backAngle) * 3.0;
  b1.z = redBuff.homeZ - Math.sin(arc.backAngle) * 3.0;
  sim.handleAttackEntity('b1', 'monster', redBuff.id, 180, 'Galaxy Fist', now + 100, 'W_U');
  // Buff monsters shrug off part of every hit (monsterHide), so one skill opens the fight instead of ending it.
  const taken = redBuff.maxHp - redBuff.hp;
  assert.ok(taken > 0 && taken < 200, `Expected a softened hit on the buff monster, got ${taken}`);
  assert.ok(
    Math.hypot(redBuff.x - redBuff.homeX, redBuff.z - redBuff.homeZ) < arc.radius,
    'Knocked-back buff must stay caught inside curved retaining wall'
  );

  // Tick until redBuff strikes b1 -> snapshot must emit attacking=true & attackSeq >= 1
  let sawAttackPulse = false;
  for (let s = 1; s <= 40; s++) {
    sim.tick(0.05, now + 100 + s * 50);
    const snapMon = sim.buildTeamSnapshot(1, true, now + 100 + s * 50).monsters.find((m) => m.id === redBuff.id)!;
    if (snapMon.attacking && (snapMon.attackSeq ?? 0) >= 1) {
      sawAttackPulse = true;
      break;
    }
  }
  assert.equal(sawAttackPulse, true, 'Expected Red Buff combat tick to emit attacking + attackSeq pulse');
});

test('Heroes start inside their pool and clear of the shrine behind it', () => {
  for (const team of [1, 2] as const) {
    const { fountain } = MOBA_MAP_CONFIG.bases[team === 1 ? 'blue' : 'red'];
    for (let i = 1; i <= 5; i++) {
      const p = mobaStartPoint(team, i + (team - 1) * 5);
      assert.ok(Math.hypot(p.x - fountain.x, p.z - fountain.z) < 9.5, `slot ${i} of team ${team} starts outside the pool`);
      for (const o of MOBA_SHRINE_OBSTACLES) {
        if (o.kind === 'circle') assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.radius + 1.5, `slot ${i} of team ${team} starts in ${o.id}`);
      }
    }
  }
});
