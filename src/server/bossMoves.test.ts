import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSS_MOVES, bossMoveZones, escapeBossMove, insideBossMove, pickBossMove, type BossMoveId } from '../../shared/bossMoves.ts';
import { moveLevelMult } from '../../shared/bossGrowth.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 1_000_000;
const HOME = { kraken: { x: -54, z: -54 }, sea_king: { x: 54, z: 54 } } as const;

/** One awake boss and one hero in front of it, who has just provoked it. */
function duel(kind: 'kraken' | 'sea_king', hpFrac = 1) {
  const sim = new MobaMatchSimulation('BOSS', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'zoro', skinId: 'default', maxHp: 9000 },
    { uid: 'z', slot: 6, team: 2, username: 'Z', fighterId: 'kaido', skinId: 'default', maxHp: 9000 },
  ], NOW);
  const hero = sim.getHero('a')!;
  const boss = sim.monsters.find((m) => m.kind === kind)!;
  boss.alive = true;
  boss.hp = boss.maxHp * hpFrac;
  const place = (dx: number, dz: number) => {
    hero.x = HOME[kind].x + dx;
    hero.z = HOME[kind].z + dz;
  };
  place(0, 4.5);
  boss.inCombat = true;
  boss.aggroUid = 'a';
  boss.nextMoveAtMs = NOW;
  boss.attackCooldown = 99;
  let now = NOW;
  const events: ReturnType<typeof sim.drainEvents> = [];
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50;
      each?.();
      sim.tick(0.05, now);
      events.push(...sim.drainEvents().filter((e) => e.kind === 'boss_move'));
    }
  };
  return { sim, hero, boss, place, run, events, z: sim.getHero('z')! };
}

test('marked areas cover what they show and nothing else', () => {
  const boss = { x: 10, z: -4 };
  const line = bossMoveZones(BOSS_MOVES.breath, boss, [], false);
  const yaw = Math.PI / 2; // towards +x
  assert.ok(insideBossMove(BOSS_MOVES.breath, line, yaw, 20, -4));
  assert.ok(insideBossMove(BOSS_MOVES.breath, line, yaw, 20, -2.4));
  assert.ok(!insideBossMove(BOSS_MOVES.breath, line, yaw, 20, 0));
  assert.ok(!insideBossMove(BOSS_MOVES.breath, line, yaw, 26, -4));
  assert.ok(!insideBossMove(BOSS_MOVES.breath, line, yaw, 8, -4));
  const heroes = [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 9 }, { x: 9, z: 9 }];
  assert.equal(bossMoveZones(BOSS_MOVES.slam, boss, heroes, false).length, 3);
  assert.equal(bossMoveZones(BOSS_MOVES.slam, boss, heroes, true).length, 4);
  assert.deepEqual(bossMoveZones(BOSS_MOVES.whirl, boss, heroes, false), [boss]);
});

test('the escape helper always leads out, by a way a hero can walk in time', () => {
  const boss = { x: 0, z: 0 };
  const speed = 8.5;
  for (const spec of Object.values(BOSS_MOVES)) {
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const r = 3.6 + (k % 5) * 0.9; // heroes stand outside the boss's own body
      const hero = { x: Math.sin(a) * r, z: Math.cos(a) * r };
      const yaw = a + ((k % 3) - 1) * 0.1;
      const zones = bossMoveZones(spec, boss, [hero, { x: hero.x + 2, z: hero.z + 1 }], false);
      const p = { ...hero };
      let ms = 0;
      for (; ms < 3000; ms += 50) {
        const out = escapeBossMove(spec, zones, yaw, boss, p.x, p.z);
        if (!out) break;
        p.x += out.x * speed * 0.05;
        p.z += out.z * speed * 0.05;
      }
      assert.ok(!insideBossMove(spec, zones, yaw, p.x, p.z), spec.id);
      assert.ok(ms + 250 <= spec.windupMs, `${spec.id}: ${ms} ms to leave, ${spec.windupMs} ms of warning`);
    }
  }
});

test('a healthy boss uses its plain attack, a wounded one alternates', () => {
  assert.equal(pickBossMove('kraken', 0.9, false, null, true).id, 'slam');
  assert.equal(pickBossMove('kraken', 0.4, false, 'slam', true).id, 'whirl');
  assert.equal(pickBossMove('kraken', 0.4, false, 'whirl', true).id, 'slam');
  assert.equal(pickBossMove('kraken', 0.4, false, 'slam', false).id, 'slam');
  assert.equal(pickBossMove('sea_king', 1, true, 'breath', true).id, 'sweep');
  assert.equal(pickBossMove('sea_king', 0.9, false, 'breath', true).id, 'breath');
});

for (const [kind, move, hpFrac] of [['kraken', 'slam', 1], ['kraken', 'whirl', 0.4], ['sea_king', 'breath', 1], ['sea_king', 'sweep', 0.4]] as Array<['kraken' | 'sea_king', BossMoveId, number]>) {
  const spec = BOSS_MOVES[move];
  const first = (d: ReturnType<typeof duel>) => {
    if (move === 'breath' || move === 'slam') return;
    d.boss.lastMove = kind === 'kraken' ? 'slam' : 'breath';
  };

  test(`${move}: warns first, then hits whoever stayed`, () => {
    const d = duel(kind, hpFrac);
    first(d);
    d.run(100);
    assert.equal(d.events.length, 1);
    assert.equal(d.events[0].bossMove?.move, move);
    assert.equal(d.events[0].bossMove?.windupMs, spec.windupMs);
    const hp = d.hero.hp;
    d.run(spec.windupMs - 200);
    assert.equal(d.hero.hp, hp, 'no damage during the warning');
    d.run(250);
    assert.equal(hp - d.hero.hp, Math.round(d.boss.atk * spec.atkMult * moveLevelMult(d.boss.level)));
    assert.ok(d.hero.ccState.active.some((c) => c.kind === spec.cc.kind));
  });

  test(`${move}: stepping out avoids it completely`, () => {
    const d = duel(kind, hpFrac);
    first(d);
    d.run(100);
    const hp = d.hero.hp;
    d.run(spec.windupMs + 300, () => {
      const mv = d.boss.move;
      const out = mv && !mv.landed && escapeBossMove(mv.spec, mv.zones, mv.yaw, d.boss, d.hero.x, d.hero.z, 0.4);
      if (out) {
        d.hero.x += out.x * 8.5 * 0.05;
        d.hero.z += out.z * 8.5 * 0.05;
      }
    });
    assert.equal(d.hero.hp, hp);
    assert.equal(d.hero.ccState.active.length, 0);
  });
}

test('the tail can be jumped over, the whirlpool cannot', () => {
  for (const [kind, last, hit] of [['sea_king', 'breath', false], ['kraken', 'slam', true]] as const) {
    const d = duel(kind, 0.4);
    d.boss.lastMove = last;
    d.run(100);
    const hp = d.hero.hp;
    d.run(1600, () => { d.hero.y = 1.5; });
    assert.equal(d.hero.hp < hp, hit, kind);
  }
});

test('one attack at a time: no walking or biting from the warning to the recovery', () => {
  const d = duel('kraken');
  d.boss.attackCooldown = 0;
  d.run(100);
  const seq = d.boss.attackSeq;
  const at = { x: d.boss.x, z: d.boss.z };
  d.run(BOSS_MOVES.slam.windupMs + BOSS_MOVES.slam.recoverMs - 200, () => d.place(9, 0));
  assert.equal(d.boss.attackSeq, seq);
  assert.deepEqual({ x: d.boss.x, z: d.boss.z }, at);
  d.run(6500, () => d.place(0, 4.5));
  assert.ok(d.boss.attackSeq > seq, 'normal attacks return in between');
  assert.ok(d.events.filter((e) => e.bossMove).length >= 2, 'and the next warning follows');
});

test('a warning is called off when the boss dies or loses its target', () => {
  const gone = duel('kraken');
  gone.run(100);
  gone.run(400, () => gone.place(60, 60));
  assert.equal(gone.boss.move, null);
  assert.equal(gone.events.at(-1)?.bossMove, undefined);
  assert.equal(gone.events.at(-1)?.targetUid, gone.boss.id);

  const dead = duel('sea_king');
  dead.run(100);
  dead.boss.hp = 1;
  const hp = dead.hero.hp;
  dead.sim.handleAttackEntity('a', 'monster', dead.boss.id, 58, 'attack', NOW + 150);
  dead.run(2500);
  assert.equal(dead.boss.alive, false);
  assert.equal(dead.hero.hp >= hp, true);
});

test('heroes hidden in a bush are not given away by the marks', () => {
  const d = duel('kraken');
  d.z.x = HOME.kraken.x + 6;
  d.z.z = HOME.kraken.z + 6;
  d.z.inBush = true;
  d.boss.nextMoveAtMs = NOW;
  d.run(50, () => { d.z.inBush = true; });
  assert.equal(d.events[0].bossMove?.zones.length, 1);
});
