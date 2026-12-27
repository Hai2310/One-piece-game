import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOBA_BUSH_SPECS,
  MOBA_MAP_CONFIG,
  MOBA_MONSTER_CAMPS,
  MOBA_TOWER_SPECS,
  MOBA_WALL_SPECS,
} from './combatConstants.ts';
import { islandDistance } from './bushLayout.ts';
import {
  BUSH_BALANCE,
  REACTIVE_BUSH_CONFIGS,
  circleOverlapsBushXZ,
  segmentIntersectsBushXZ,
  getReactiveBushCandidatesAt,
  isPointInsideReactiveBush,
  pointInPolygon2D,
  resolveReactiveBushAtPoint,
  type ReactiveBushConfig,
} from './bushConfig.ts';
import { MOBA_BUFF_ARC_WALLS } from './combatConstants.ts';
import { buildMobaObstacles, moveWithMobaCollision, signedDistanceToBuffArcWall } from './mobaCollision.ts';
import { getLaneWaypoints } from '../src/server/mobaSimulation.ts';
import {
  MOBA_BUSH_ATTACK_REVEAL_MS,
  MOBA_BUSH_PROXIMITY_REVEAL_RADIUS,
  findNearestBush,
  isPointInAnyBush,
  isPointVisibleToTeam,
  resolveBushIdAtPoint,
} from './mobaRules.ts';
import { BushServerSystem } from '../src/server/BushServerSystem.ts';
import { BushClientRenderer } from '../src/game/BushClientRenderer.ts';

function sdWall(x: number, z: number, w: (typeof MOBA_WALL_SPECS)[number]): number {
  const dx = x - w.x;
  const dz = z - w.z;
  const c = Math.cos(w.rotY);
  const s = Math.sin(w.rotY);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const qx = Math.max(0, Math.abs(lx) - w.halfW);
  const qz = Math.max(0, Math.abs(lz) - w.halfD);
  return Math.hypot(qx, qz);
}

function polyPts(b: ReactiveBushConfig): ReadonlyArray<readonly [number, number]> {
  assert.equal(b.shape.kind, 'polygon');
  return (b.shape as { points: ReadonlyArray<readonly [number, number]> }).points;
}

function segDist(px: number, pz: number, a: readonly [number, number], b: readonly [number, number]): number {
  const vx = b[0] - a[0];
  const vz = b[1] - a[1];
  const l = vx * vx + vz * vz;
  let t = l > 1e-9 ? ((px - a[0]) * vx + (pz - a[1]) * vz) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * vx), pz - (a[1] + t * vz));
}

/** 0 when inside, else distance to the outline. */
function distToBush(px: number, pz: number, b: ReactiveBushConfig): number {
  const pts = polyPts(b);
  if (pointInPolygon2D(px, pz, pts)) return 0;
  let m = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) m = Math.min(m, segDist(px, pz, pts[j], pts[i]));
  return m;
}

function bushToBushDist(a: ReactiveBushConfig, b: ReactiveBushConfig): number {
  let m = Infinity;
  for (const [x, z] of polyPts(a)) m = Math.min(m, distToBush(x, z, b));
  for (const [x, z] of polyPts(b)) m = Math.min(m, distToBush(x, z, a));
  return m;
}

function pickBush(arch: string, nth = 0): ReactiveBushConfig {
  const list = REACTIVE_BUSH_CONFIGS.filter((b) => b.archetype === arch);
  assert.ok(list[nth], `no ${arch} bush #${nth}`);
  return list[nth];
}

/** A point guaranteed outside every bush (walks outward from the origin of the map along a ray). */
function openPointNear(x: number, z: number): { x: number; z: number } {
  for (let r = 0; r < 60; r += 1) {
    for (let a = 0; a < 8; a++) {
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (!resolveReactiveBushAtPoint(px, pz, 0)) return { x: px, z: pz };
    }
  }
  throw new Error('no open point');
}

test('Beds are large, spaced apart and mirrored between teams', () => {
  assert.equal(REACTIVE_BUSH_CONFIGS.length, 36);
  assert.equal(MOBA_BUSH_SPECS.length, REACTIVE_BUSH_CONFIGS.length);

  const layers: Record<string, number> = {};
  const ids = new Set<string>();
  let totalArea = 0;
  for (let i = 0; i < REACTIVE_BUSH_CONFIGS.length; i++) {
    const b = REACTIVE_BUSH_CONFIGS[i];
    assert.equal(b.index, i, 'index must equal array position (shader cluster slot)');
    assert.ok(!ids.has(b.id), `Duplicate bush id ${b.id}`);
    ids.add(b.id);
    layers[b.layer] = (layers[b.layer] ?? 0) + 1;
    totalArea += b.area ?? 0;

    // centre anchor is always inside its own cluster
    assert.equal(isPointInsideReactiveBush(b.x, b.baseY, b.z, b), true, `${b.id} anchor outside`);
    for (const [ax, az] of b.anchors ?? []) {
      assert.equal(isPointInsideReactiveBush(ax, b.baseY, az, b), true, `${b.id} bot anchor outside`);
    }
    assert.ok((b.anchors?.length ?? 0) >= 1);
    // room for a whole squad in every bed, yet never a second jungle
    assert.ok((b.area ?? 0) >= 38 && (b.area ?? 0) < 90, `${b.id} footprint is out of range: ${b.area}`);

    // exact point-reflection mirror: same archetype, same area, vertex i -> -vertex i
    const mirror = REACTIVE_BUSH_CONFIGS.find(
      (o) => Math.abs(o.x + b.x) < 0.01 && Math.abs(o.z + b.z) < 0.01 && o.archetype === b.archetype
    );
    assert.ok(mirror, `Bush ${b.id} (${b.x},${b.z}) must have exact (-x,-z) mirror counterpart`);
    if (b.layer !== 'HIGH_GROUND_MIST') {
      const mp = polyPts(mirror!);
      const bp = polyPts(b);
      assert.equal(mp.length, bp.length);
      assert.equal(mirror!.area, b.area);
    }
    // Mirror point lookup resolves to the mirror bush
    assert.equal(resolveReactiveBushAtPoint(-b.x, -b.z, b.baseY)?.id, mirror!.id);
    // No overlap between distinct clusters (>= 1m grass-free gap so ids stay unambiguous)
    for (let j = i + 1; j < REACTIVE_BUSH_CONFIGS.length; j++) {
      const d = bushToBushDist(b, REACTIVE_BUSH_CONFIGS[j]);
      assert.ok(d >= 1.0, `Bushes ${b.id} and ${REACTIVE_BUSH_CONFIGS[j].id} overlap/touch: ${d.toFixed(2)}m`);
    }
  }
  // 236 x 236 m of ground: beds are landmarks, so they cover less than a twentieth of it
  assert.ok(totalArea > 2200 && totalArea < 2780, `Brush occupies too much of the map: ${totalArea.toFixed(0)} m²`);
  assert.equal(layers.HIGH_GROUND_MIST, 2);
  assert.equal(layers.RIVER_BANK, 6);
  // The middle of the map: two beds on the plaza itself, and one on a sandbank on either side of it
  const heart = REACTIVE_BUSH_CONFIGS.filter((b) => Math.hypot(b.x, b.z) < 12);
  assert.equal(heart.length, 2);
  for (const b of heart) for (const [x, z] of polyPts(b)) assert.ok(Math.hypot(x, z) <= 12 && Math.hypot(x, z) >= 7.5, `${b.id} leaves its ring on the plaza`);
  const islets = REACTIVE_BUSH_CONFIGS.filter((b) => islandDistance(b.x, b.z) < 0);
  assert.equal(islets.length, 2);
  for (const b of islets) for (const [x, z] of polyPts(b)) assert.ok(islandDistance(x, z) <= -1, `${b.id} grows into the water`);
  for (const bed of REACTIVE_BUSH_CONFIGS.filter(b => b.layer === 'RIVER_BANK')) {
    // Three heroes spaced along the diagonal must share one continuous stealth zone.
    for (const d of [-2.5, 0, 2.5]) {
      assert.equal(resolveBushIdAtPoint(bed.x + d, bed.z + d, 0), bed.id);
    }
  }

  // Every one of the 3 lanes has bushes alongside it (within 16m of lane polyline) on both teams' halves
  for (const lane of ['top', 'mid', 'bot'] as const) {
    const pts = getLaneWaypoints(1, lane);
    let near = 0;
    for (const b of REACTIVE_BUSH_CONFIGS) {
      if (b.layer === 'HIGH_GROUND_MIST') continue;
      let m = Infinity;
      for (let k = 0; k < pts.length - 1; k++) {
        m = Math.min(m, segDist(b.x, b.z, [pts[k].x, pts[k].z], [pts[k + 1].x, pts[k + 1].z]));
      }
      if (m <= 18) near++;
    }
    assert.ok(near >= 2, `lane ${lane} only has ${near} nearby bush clusters`);
  }
});

test('Brush stays clear of towers, fountains, camps, walls, lanes and river', () => {
  const fountains = [MOBA_MAP_CONFIG.bases.blue.fountain, MOBA_MAP_CONFIG.bases.red.fountain];
  for (const b of REACTIVE_BUSH_CONFIGS) {
    for (const t of MOBA_TOWER_SPECS) {
      const clear = t.tier === 'nexus' ? 11 : 8;
      assert.ok(distToBush(t.x, t.z, b) >= clear, `Bush ${b.id} too close to tower ${t.id}`);
    }
    for (const f of fountains) {
      assert.ok(distToBush(f.x, f.z, b) >= f.radius + 4, `Bush ${b.id} too close to fountain`);
    }
    for (const c of MOBA_MONSTER_CAMPS) {
      assert.ok(distToBush(c.x, c.z, b) >= 7, `Bush ${b.id} overlaps camp ${c.id}`);
    }
    for (const w of MOBA_WALL_SPECS) {
      for (const [px, pz] of polyPts(b)) {
        assert.ok(sdWall(px, pz, w) >= 1.0, `Bush ${b.id} too close to wall ${w.id}`);
      }
      assert.equal(pointInPolygon2D(w.x, w.z, polyPts(b)), false, `Wall ${w.id} swallowed by bush ${b.id}`);
    }
    for (const a of MOBA_BUFF_ARC_WALLS) {
      for (const [px, pz] of polyPts(b)) {
        assert.ok(signedDistanceToBuffArcWall(px, pz, a) >= 1.0, `Bush ${b.id} touches buff arc ${a.id}`);
      }
      assert.equal(pointInPolygon2D(a.x, a.z, polyPts(b)), false, `Buff pit ${a.id} inside bush ${b.id}`);
    }
    for (const [px, pz] of polyPts(b)) {
      assert.ok(Math.abs(px) <= 118 && Math.abs(pz) <= 118, `Bush ${b.id} leaves the map`);
      const middle = Math.hypot(b.x, b.z) < 12;
      if (!middle && islandDistance(b.x, b.z) > 0) assert.ok(Math.abs(px - pz) * Math.SQRT1_2 >= MOBA_MAP_CONFIG.riverHalfWidth + 1, `Bush ${b.id} stands in the river`);
      for (const lane of ['top', 'mid', 'bot'] as const) {
        const pts = getLaneWaypoints(1, lane);
        for (let i = 1; i < pts.length; i++) {
          assert.ok(segDist(px, pz, [pts[i-1].x, pts[i-1].z], [pts[i].x, pts[i].z]) >= (middle ? 5.4 : 6),
            `Bush ${b.id} intrudes on ${lane} lane`);
        }
      }
    }
  }

  // Bushes are walk-through: lane waypoints may cross them but movement is never blocked by one.
  const obstacles = buildMobaObstacles([], [], [], []);
  for (const b of REACTIVE_BUSH_CONFIGS) {
    const moved = moveWithMobaCollision(b.x, b.z, b.x + 2.5, b.z, 0, 0.8, obstacles);
    assert.equal(moved.blocked, false, `bush ${b.id} must not block movement`);
  }
});

test('Skill circles and smoke use the narrow footprint instead of its bounding radius', () => {
  const bed = pickBush('BLADE_REED');
  assert.equal(circleOverlapsBushXZ(bed.x, bed.z, 0.1, bed), true);
  assert.equal(circleOverlapsBushXZ(bed.x + 3.2, bed.z, 0.2, bed), false);
  assert.equal(segmentIntersectsBushXZ(bed.x - 6, bed.z, bed.x + 6, bed.z, bed), true);
  assert.equal(segmentIntersectsBushXZ(bed.x + 3.2, bed.z - 8, bed.x + 3.2, bed.z + 8, bed), false);
});

test('Bush point lookups use a spatial grid (O(1)) and agree with brute force', () => {
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let hits = 0;
  for (let i = 0; i < 4000; i++) {
    const x = (rnd() - 0.5) * 250;
    const z = (rnd() - 0.5) * 250;
    let brute: string | null = null;
    for (const b of REACTIVE_BUSH_CONFIGS) {
      if (isPointInsideReactiveBush(x, 0, z, b)) {
        brute = b.id;
        break;
      }
    }
    const fast = resolveReactiveBushAtPoint(x, z, 0)?.id ?? null;
    assert.equal(fast, brute, `grid mismatch at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    if (fast) hits++;
    assert.ok(getReactiveBushCandidatesAt(x, z).length <= 3, 'cell candidate list must stay tiny');
  }
  assert.ok(hits > 18, `expected bushes to cover a decent share of the map, hits=${hits}`);

  // Perf guard: 6 heroes + minions per 20Hz tick is ~hundreds of lookups; 200k must be far under a second.
  const t0 = performance.now();
  let sink = 0;
  for (let i = 0; i < 200_000; i++) {
    if (resolveReactiveBushAtPoint(((i * 37) % 230) - 115, ((i * 91) % 230) - 115, 0)) sink++;
  }
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, `200k grid lookups took ${ms.toFixed(0)}ms (sink=${sink})`);
});

test('3v3 MOBA bush stealth rules & High-Ground 4.5m Sky-Mist vertical stealth', () => {
  const crescent = pickBush('BLADE_REED', 3);
  assert.equal(resolveBushIdAtPoint(crescent.x, crescent.z, 0), crescent.id);
  assert.equal(isPointInAnyBush(crescent.x, crescent.z, 0), true);
  assert.equal(resolveBushIdAtPoint(0, 0), null);
  assert.equal(findNearestBush(crescent.x + 2, crescent.z + 2)?.id, crescent.id);

  // Standard bush maxY = 2.2m; flying higher reveals
  assert.equal(isPointInsideReactiveBush(crescent.x, 1.8, crescent.z, crescent), true);
  assert.equal(isPointInsideReactiveBush(crescent.x, 3.4, crescent.z, crescent), false);

  // High-Ground Sky-Mist baseY=2.0, maxY=4.5 -> covers aerial height up to 6.5m world Y
  const skyMist = REACTIVE_BUSH_CONFIGS.find((b) => b.id === 'bush_mist_nw')!;
  assert.equal(isPointInsideReactiveBush(skyMist.x, 5.8, skyMist.z, skyMist), true);

  const now = 50_000;
  const outsideEnemy = [
    { team: 2 as const, x: crescent.x + 10, z: crescent.z, radius: 22, bushId: null, canProximityRevealBush: true },
  ];
  assert.equal(isPointVisibleToTeam(1, crescent.x, crescent.z, crescent.id, 0, 2, outsideEnemy, now), false);
  assert.equal(isPointVisibleToTeam(1, crescent.x, crescent.z, crescent.id, 0, 1, [], now), true);
  assert.equal(
    isPointVisibleToTeam(1, crescent.x, crescent.z, crescent.id, now - 1_500, 2, outsideEnemy, now),
    true
  );
  assert.equal(
    isPointVisibleToTeam(
      1,
      crescent.x,
      crescent.z,
      crescent.id,
      now - (MOBA_BUSH_ATTACK_REVEAL_MS + 100),
      2,
      outsideEnemy,
      now
    ),
    false
  );
  const closeHero = [
    {
      team: 2 as const,
      x: crescent.x + MOBA_BUSH_PROXIMITY_REVEAL_RADIUS - 0.5,
      z: crescent.z,
      radius: 22,
      bushId: null,
      canProximityRevealBush: true,
    },
  ];
  assert.equal(isPointVisibleToTeam(1, crescent.x, crescent.z, crescent.id, 0, 2, closeHero, now), true);
});

test('BushServerSystem: Elemental Destruction, Mirage Bamboo, Chain-Stealth, Awakening Pulse, Ambush Edge & Hit-Flash', () => {
  const sys = new BushServerSystem();
  const blade = pickBush('BLADE_REED', 1);
  const elem = pickBush('ELEMENTAL_DESTRUCTIBLE', 0);
  const mirageBush = pickBush('MIRAGE_BAMBOO', 0);
  const awakBush = pickBush('AWAKENING_PULSE', 0);
  const openExit = openPointNear(mirageBush.x + 14, mirageBush.z + 14);

  let nowMs = 10_000;

  // 1) BLADE_REED: Stand 1.6s -> primes Ambush Edge (+10% knockback & 35ms hit-stop)
  for (let i = 0; i < 32; i++) {
    nowMs += 50;
    sys.update(0.05, nowMs, [
      {
        uid: 'u1',
        team: 1,
        fighterId: 'luffy',
        x: blade.x,
        y: 0,
        z: blade.z,
        facingYaw: 0,
        alive: true,
        state: 'idle',
        awakenPct: 20,
        inCombat: false,
      },
    ]);
  }
  assert.equal(sys.isAmbushEdgeReady('u1'), true);
  const edge = sys.consumeAmbushEdge('u1', { x: blade.x, y: 0, z: blade.z }, nowMs);
  assert.equal(edge.triggered, true);
  assert.equal(edge.knockbackBonus, BUSH_BALANCE.ambushEdgeKnockbackBonus);
  assert.equal(edge.hitStopMs, BUSH_BALANCE.ambushEdgeHitStopMs);

  // 2) Chain-Stealth (0.4s window) + Mirage Bamboo 1.2s afterimage silhouette
  sys.update(0.05, nowMs, [
    {
      uid: 'u2',
      team: 1,
      fighterId: 'zoro',
      x: mirageBush.x,
      y: 0,
      z: mirageBush.z,
      facingYaw: 1.2,
      alive: true,
      state: 'dash',
      awakenPct: 10,
      inCombat: false,
    },
  ]);
  // Dash exit mirageBush into open corridor -> spawns 1.2s Mirage silhouette!
  nowMs += 100;
  sys.update(0.05, nowMs, [
    {
      uid: 'u2',
      team: 1,
      fighterId: 'zoro',
      x: openExit.x,
      y: 0,
      z: openExit.z,
      facingYaw: 1.2,
      alive: true,
      state: 'dash',
      awakenPct: 10,
      inCombat: false,
    },
  ]);
  assert.equal(sys.getActiveMirages().length, 1);

  // Dash finishes inside elem bush within 400ms -> grants Chain-Stealth
  nowMs += 150;
  sys.update(0.05, nowMs, [
    {
      uid: 'u2',
      team: 1,
      fighterId: 'zoro',
      x: elem.x,
      y: 0,
      z: elem.z,
      facingYaw: 1.2,
      alive: true,
      state: 'dash',
      awakenPct: 10,
      inCombat: false,
    },
  ]);
  assert.equal(sys.getActorBushId('u2'), elem.id);

  // 3) Elemental reactions: FIRE -> SMOKE_SCREEN blocking LOS across smoke
  sys.applySkillTagToArea(elem.x, elem.z, 4.0, 'FIRE', nowMs);
  assert.equal(sys.bushes.get(elem.id)?.state, 'SMOKE_SCREEN');
  // Viewer standing directly behind smoke cannot see target on opposite side
  const losBlocked = sys.isActorVisibleToTeam(
    { uid: 'u3', team: 1, x: elem.x - 10, z: elem.z, y: 0, bushId: null, lastAttackAtMs: 0 },
    2,
    [{ team: 2, x: elem.x + 10, z: elem.z, radius: 26, bushId: null, canProximityRevealBush: true }],
    nowMs
  );
  assert.equal(losBlocked, false, 'SMOKE_SCREEN must block enemy line of sight across it');

  // Step through 5s smoke -> 7s charred (last 2s REGROWING) -> INTACT
  for (let t = 0; t < 52; t++) sys.update(0.1, (nowMs += 100), []);
  assert.equal(sys.bushes.get(elem.id)?.state, 'SHEARED');
  for (let t = 0; t < 55; t++) sys.update(0.1, (nowMs += 100), []);
  assert.equal(sys.bushes.get(elem.id)?.state, 'REGROWING');
  for (let t = 0; t < 25; t++) sys.update(0.1, (nowMs += 100), []);
  assert.equal(sys.bushes.get(elem.id)?.state, 'INTACT');

  // SLASH_HEAVY -> SHEARED immediately
  sys.applySkillTagToArea(elem.x, elem.z, 3.0, 'SLASH_HEAVY', nowMs);
  assert.equal(sys.bushes.get(elem.id)?.state, 'SHEARED');

  // 4) AWAKENING_PULSE: +15%/s out-of-combat regen + danger tremor at >=85% + Sixth-Sense Glint
  const awakRes = sys.update(1.0, (nowMs += 1000), [
    {
      uid: 'u4',
      team: 1,
      fighterId: 'luffy',
      x: awakBush.x,
      y: 0,
      z: awakBush.z,
      facingYaw: 0,
      alive: true,
      state: 'ultimate',
      awakenPct: 90,
      inCombat: false,
    },
    {
      uid: 'e1',
      team: 2,
      fighterId: 'kaido',
      x: awakBush.x + 4.5,
      y: 0,
      z: awakBush.z,
      facingYaw: 0,
      alive: true,
      state: 'idle',
      awakenPct: 10,
      inCombat: false,
    },
  ]);
  assert.ok((awakRes.awakenGainByUid.get('u4') ?? 0) >= 14.9);
  assert.equal(sys.bushes.get(awakBush.id)?.awakeningDangerPulse, true);

  // Hit-Flash silhouette emitted to attackerTeam when hitting stealthed victim
  sys.onHiddenHeroHitFromOutside(
    awakBush.id,
    2,
    'u4',
    'luffy',
    awakBush.x,
    0,
    awakBush.z,
    0,
    nowMs
  );
  const eventsForTeam2 = sys.drainEventsForTeam(2);
  assert.ok(eventsForTeam2.some((e) => e.kind === 'sixth_sense_glint'));
  assert.ok(eventsForTeam2.some((e) => e.kind === 'hit_flash_silhouette'));
});

test('BushClientRenderer: every map has its own plants, one mesh per bed, density follows the quality', () => {
  const area = REACTIVE_BUSH_CONFIGS.reduce((sum, b) => sum + (b.area ?? 0), 0), shapes = new Set<number>();
  for (const theme of ['grandline_classic', 'wano_onigashima', 'marineford_bay', 'dressrosa_colosseum', 'egghead_future', 'elbaf_yggdrasil'] as const) {
    const grass = new BushClientRenderer(theme, () => 0, 'high');
    // leaves and at most two kinds of flowers per bed, each culled on its own, plus the ground and the air for all of them
    assert.ok(grass.getMeshCount() <= REACTIVE_BUSH_CONFIGS.length * 3 + 2, `${theme}: ${grass.getMeshCount()} meshes`);
    const dense = grass.getTuftCount() / area;
    assert.ok(dense > 0.8 && dense < 1.8, `${theme}: ${dense.toFixed(2)} plants per m²`);
    // five beds in view at the very most
    const perBed = grass.getTriangleCount() / REACTIVE_BUSH_CONFIGS.length;
    assert.ok(perBed < 16_000, `${theme}: ${Math.round(perBed)} triangles per bed`);
    shapes.add(grass.getTriangleCount());
    const full = grass.getDrawnTuftCount();
    grass.setQuality('medium');
    const medium = grass.getDrawnTuftCount();
    grass.setQuality('low');
    const low = grass.getDrawnTuftCount();
    assert.ok(low < medium && medium < full, 'low < medium < high density');
    assert.ok(low / area > 0.45, `${theme}: low quality leaves holes in the cover`);
    grass.dispose();
  }
  assert.equal(shapes.size, 6);
});

test('Lien-Quan bush vision rules: same bush / short reveal range / attack reveal; allies always see allies', () => {
  assert.equal(MOBA_BUSH_PROXIMITY_REVEAL_RADIUS, 2.25);
  assert.ok(MOBA_BUSH_ATTACK_REVEAL_MS >= 1_500 && MOBA_BUSH_ATTACK_REVEAL_MS <= 2_000);
  const bush = pickBush('BLADE_REED', 0);
  const now = 100_000;
  const far = bush.x + 12;
  // Enemy outside the bush, far away but with vision: hidden.
  const farEnemy = [{ team: 2 as const, x: far, z: bush.z, radius: 24, bushId: null }];
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 2, farEnemy, now), false);
  // Enemy standing in the SAME bush sees it, enemy in a different bush does not.
  const sameBush = [{ team: 2 as const, x: bush.x + 9, z: bush.z, radius: 24, bushId: bush.id }];
  const otherBush = [{ team: 2 as const, x: bush.x + 9, z: bush.z, radius: 24, bushId: 'bush_other' }];
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 2, sameBush, now), true);
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 2, otherBush, now), false);
  // Short reveal range (just inside / just outside)
  const inside = [{ team: 2 as const, x: bush.x + MOBA_BUSH_PROXIMITY_REVEAL_RADIUS - 0.3, z: bush.z, radius: 24, bushId: null }];
  const outside = [{ team: 2 as const, x: bush.x + MOBA_BUSH_PROXIMITY_REVEAL_RADIUS + 0.3, z: bush.z, radius: 24, bushId: null }];
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 2, inside, now), true);
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 2, outside, now), false);
  // Attacking / casting reveals for the grace window only
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, now - 1_000, 2, farEnemy, now), true);
  assert.equal(
    isPointVisibleToTeam(1, bush.x, bush.z, bush.id, now - MOBA_BUSH_ATTACK_REVEAL_MS - 50, 2, farEnemy, now),
    false
  );
  // Allies always see allies, even with no vision sources
  assert.equal(isPointVisibleToTeam(1, bush.x, bush.z, bush.id, 0, 1, [], now), true);
  // A unit NOT in a bush is simply visible inside enemy vision
  assert.equal(isPointVisibleToTeam(1, far, bush.z, null, 0, 2, farEnemy, now), true);
});
