import assert from 'node:assert/strict';
import test from 'node:test';
import { MOBA_MONSTER_CAMPS } from '../../shared/combatConstants.ts';
import {
  BOSS_EVOLVE_SEC, BOSS_FINAL_RISE_SEC, BOSS_FINAL_SEC, EMPEROR_BUFF_SEC, KRAKEN_LEGION, bossName, bossStageAt, bossStats, campMoveMult, monsterLevelAt, moveLevelMult,
} from '../../shared/bossGrowth.ts';
import { BOSS_BLOWS_TO_THROW, BOSS_MOVES, campMove, type CampKind } from '../../shared/bossMoves.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 1_000_000;
const CAMPS = ['red_buff', 'blue_buff', 'wolves', 'giant_crab', 'baboon_swordsman', 'sea_ostrich'] as const satisfies readonly CampKind[];

/** Two heroes per team; everybody waits far away until the test puts them somewhere. */
function match(atSec = 0) {
  const sim = new MobaMatchSimulation('GROW', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'zoro', skinId: 'default', maxHp: 30000 },
    { uid: 'b', slot: 2, team: 1, username: 'B', fighterId: 'sanji', skinId: 'default', maxHp: 30000 },
    { uid: 'y', slot: 6, team: 2, username: 'Y', fighterId: 'kaido', skinId: 'default', maxHp: 30000 },
    { uid: 'z', slot: 7, team: 2, username: 'Z', fighterId: 'law_surgeon', skinId: 'default', maxHp: 30000 },
  ], NOW);
  const jump = (sec: number) => {
    sim.elapsedSec = sec;
    // no crowd of late waves for the minutes that were skipped
    (sim as unknown as { nextWaveAtSec: number }).nextWaveAtSec = sec + 2;
  };
  jump(atSec);
  let now = NOW;
  const events: ReturnType<typeof sim.drainEvents> = [];
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += 50) {
      now += 50;
      each?.();
      sim.tick(0.05, now);
      events.push(...sim.drainEvents());
    }
  };
  const boss = (kind: 'kraken' | 'sea_king') => sim.monsters.find((m) => m.kind === kind)!;
  const camp = (kind: CampKind) => sim.monsters.find((m) => m.kind === kind)!;
  const put = (uid: string, at: { x: number; z: number }, dx: number, dz: number) => {
    const h = sim.getHero(uid)!;
    h.x = at.x + dx;
    h.z = at.z + dz;
    return h;
  };
  /** The monster is awake, holds `uid` and is about to use what follows its third blow. */
  const ripe = (mon: ReturnType<typeof boss>, uid: string) => {
    mon.alive = true;
    mon.hp = mon.maxHp;
    mon.inCombat = true;
    mon.aggroUid = uid;
    mon.nextMoveAtMs = now + 60_000;
    mon.blows = BOSS_BLOWS_TO_THROW;
    mon.attackCooldown = 0;
  };
  return { sim, run, events, boss, camp, put, ripe, jump, now: () => now };
}

test('levels climb by the minute, forms change at 10:00 and 16:00', () => {
  assert.deepEqual([0, 59, 60, 600, 960].map(monsterLevelAt), [1, 1, 2, 11, 17]);
  assert.deepEqual([0, 599, 600, 959, 960, 2000].map((s) => bossStageAt('kraken', s)), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual([599, 600, 2000].map((s) => bossStageAt('sea_king', s)), [1, 2, 2]);
  const base = MOBA_MONSTER_CAMPS.find((c) => c.kind === 'kraken')!;
  let last = { maxHp: 0, atk: 0, blow: 0 };
  for (const sec of [480, 540, 600, 780, 960, 1200, 1500]) {
    const s = bossStats('kraken', base, sec);
    const blow = s.atk * moveLevelMult(s.level);
    assert.ok(s.maxHp > last.maxHp && s.atk > last.atk && blow > last.blow, `stronger at ${sec}s`);
    last = { maxHp: s.maxHp, atk: s.atk, blow };
  }
  assert.ok(campMoveMult(1) < 0.6 && campMoveMult(10) > 1 && campMoveMult(17) > 1.4, 'camps: harmless at first, dangerous later');
  assert.equal(bossName('kraken', 3, false), 'Kraken Hải Hoàng');
  assert.equal(bossName('sea_king', 2, true), 'Storm Dragon King');
});

test('10:00: both river bosses take their second form, told once', () => {
  const m = match(BOSS_EVOLVE_SEC - 0.1);
  const before = m.boss('kraken').maxHp;
  m.run(1000);
  assert.equal(m.boss('kraken').stage, 2);
  assert.equal(m.boss('sea_king').stage, 2);
  assert.ok(m.boss('kraken').maxHp > before * 1.5);
  assert.deepEqual(m.events.filter((e) => e.kind === 'boss_evolved').map((e) => e.detailKey), ['evolved_10min']);
});

test('a boss that is being fought keeps its form until the fight is over', () => {
  const m = match(BOSS_EVOLVE_SEC - 0.5);
  const kraken = m.boss('kraken');
  const hero = m.put('a', kraken, 0, 4.5);
  m.ripe(kraken, 'a');
  kraken.blows = 0;
  kraken.attackCooldown = 99;
  const old = kraken.maxHp;
  m.run(1500, () => { hero.x = kraken.x; hero.z = kraken.z + 4.5; hero.hp = hero.maxHp; });
  assert.equal(kraken.stage, 1);
  assert.equal(kraken.maxHp, old);
  m.put('a', { x: 90, z: 90 }, 0, 0);
  m.run(9000);
  assert.equal(kraken.inCombat, false);
  assert.equal(kraken.stage, 2);
  assert.equal(kraken.hp, kraken.maxHp);
});

test('16:00: the dragon leaves for good and the last kraken rises within seconds', () => {
  const m = match(BOSS_EVOLVE_SEC + 60);
  m.run(100);
  m.events.length = 0;
  m.jump(BOSS_FINAL_SEC - 0.1);
  const kraken = m.boss('kraken');
  const dragon = m.boss('sea_king');
  dragon.alive = true;
  kraken.alive = false;
  kraken.respawnSec = 200;
  m.run(500);
  assert.equal(dragon.gone, true);
  assert.equal(dragon.alive, false);
  assert.equal(kraken.alive, false);
  assert.ok(kraken.respawnSec <= BOSS_FINAL_RISE_SEC);
  assert.deepEqual(m.events.filter((e) => e.kind === 'boss_evolved').map((e) => e.detailKey), ['final_16min']);
  m.run(BOSS_FINAL_RISE_SEC * 1000 + 500);
  assert.equal(kraken.alive, true);
  assert.equal(kraken.stage, 3);
  m.run(200_000 / 10);
  assert.equal(dragon.alive, false, 'no dragon any more');
  const seen = m.sim.buildTeamSnapshot(1, true, m.now()).monsters;
  assert.equal(seen.find((x) => x.kind === 'sea_king')!.gone, 1);
  assert.equal(seen.find((x) => x.kind === 'kraken')!.st, 3);
  // beaten once more it comes back after its usual rest, not after 15 seconds
  kraken.hp = 1;
  const h = m.put('a', kraken, 0, 3);
  m.sim.handleAttackEntity('a', 'monster', kraken.id, 400, 'attack', m.now() + 50);
  assert.equal(kraken.alive, false);
  m.run(1000);
  assert.ok(kraken.respawnSec > BOSS_FINAL_RISE_SEC + 60);
  assert.ok(h.alive);
});

test('beating the last kraken: strong blessing for the team, and its minions become krakens', () => {
  const m = match(BOSS_FINAL_SEC + 5);
  m.run(100);
  const kraken = m.boss('kraken');
  kraken.alive = true;
  kraken.hp = 1;
  // run until there are minions of both teams on the field
  for (let i = 0; i < 40 && !(m.sim.minions.some((x) => x.team === 1) && m.sim.minions.some((x) => x.team === 2)); i++) m.run(1000);
  kraken.alive = true;
  kraken.hp = 1;
  const mine = m.sim.minions.filter((x) => x.team === 1 && x.kind !== 'mini_kraken').map((x) => ({ m: x, hp: x.maxHp, atk: x.atk }));
  const theirs = m.sim.minions.filter((x) => x.team === 2).map((x) => ({ m: x, hp: x.maxHp }));
  assert.ok(mine.length > 0 && theirs.length > 0);
  m.put('a', kraken, 0, 3);
  const plain = m.sim.minions.length;
  m.sim.handleAttackEntity('a', 'monster', kraken.id, 400, 'attack', m.now() + 50);
  for (const uid of ['a', 'b']) assert.equal(m.sim.getHero(uid)!.buffs.find((x) => x.id === 'kraken_emperor')?.remainingSec, EMPEROR_BUFF_SEC);
  for (const uid of ['y', 'z']) assert.equal(m.sim.getHero(uid)!.buffs.length, 0);
  for (const x of mine) {
    assert.equal(x.m.legion, true);
    assert.equal(x.m.maxHp, Math.round(x.hp * KRAKEN_LEGION.hp));
    assert.equal(x.m.atk, Math.round(x.atk * KRAKEN_LEGION.atk));
  }
  for (const x of theirs) assert.equal(x.m.maxHp, x.hp);
  assert.equal(m.sim.minions.length, plain + 3, 'one siege kraken per lane');
  const seen = m.sim.buildTeamSnapshot(1, true, m.now()).minions;
  assert.ok(seen.filter((x) => x.team === 1).every((x) => x.kr === 1));
  assert.ok(seen.filter((x) => x.team === 2).every((x) => !x.kr));
  const known = new Set(m.sim.minions.map((x) => x.id));
  m.run(45_000);
  const fresh = m.sim.minions.filter((x) => x.team === 1 && !known.has(x.id));
  assert.ok(fresh.length > 0, 'a new wave has come');
  assert.ok(fresh.every((x) => x.legion || x.kind === 'mini_kraken'));
});

test('the blessing of the last kraken outranks the one of the others', () => {
  const m = match(BOSS_FINAL_SEC + 5);
  const mid = { x: 0, z: 0 }; // at home nobody can be hurt
  const y = m.put('y', mid, 0, 0);
  const a = m.put('a', mid, 2, 0);
  const random = Math.random;
  Math.random = () => 0.99;
  try {
    const hit = (buff?: 'kraken_buff' | 'kraken_emperor') => {
      a.buffs = buff ? [{ id: buff, remainingSec: 60 }] : [];
      y.hp = y.maxHp;
      m.run(2500, () => { m.put('y', mid, 0, 0); m.put('a', mid, 2, 0); y.hp = y.maxHp; a.hp = a.maxHp; });
      const hp = y.hp;
      m.sim.handleAttackEntity('a', 'hero', 'y', 300, 'attack', m.now() + 50);
      return hp - y.hp;
    };
    const [plain, blessed, emperor] = [hit(), hit('kraken_buff'), hit('kraken_emperor')];
    assert.ok(plain > 0, `${plain}`);
    assert.ok(blessed > plain * 1.15 && emperor > blessed * 1.08, `${plain} < ${blessed} < ${emperor}`);
  } finally {
    Math.random = random;
  }
});

for (const kind of ['kraken', 'sea_king'] as const) {
  test(`${kind}: the third blow is followed by a throw that takes everybody in the circle`, () => {
    const m = match(500);
    const boss = m.boss(kind);
    const spec = kind === 'kraken' ? BOSS_MOVES.upheaval : BOSS_MOVES.geysers;
    m.ripe(boss, 'a');
    const inside = [m.put('a', boss, 0, 5), m.put('b', boss, 6, 0), m.put('y', boss, -7, 0)];
    const outside = m.put('z', boss, 0, 12);
    const hp = [...inside, outside].map((h) => h.hp);
    m.run(100);
    const told = m.events.filter((e) => e.bossMove);
    assert.equal(told.length, 1);
    assert.equal(told[0].bossMove!.move, spec.id);
    assert.equal(boss.blows, 0, 'the count starts again');
    m.run(spec.windupMs + 60);
    inside.forEach((h, i) => {
      assert.ok(h.hp < hp[i], `${h.uid} is hit`);
      assert.ok(h.ccState.active.some((c) => c.kind === 'airborne'), `${h.uid} flies`);
    });
    assert.equal(outside.hp, hp[3]);
    let top = 0;
    m.run(spec.cc.durationMs, () => { top = Math.max(top, inside[1].y); });
    assert.ok(top > 2.4, `thrown ${top} m high`);
    m.run(400);
    assert.ok(inside.every((h) => h.y < 0.1), 'and everybody lands again');
  });
}

test('walking out of the circle in time avoids the throw', () => {
  const m = match(500);
  const boss = m.boss('kraken');
  m.ripe(boss, 'a');
  const a = m.put('a', boss, 0, 5);
  m.run(100);
  const hp = a.hp;
  let r = 5;
  m.run(BOSS_MOVES.upheaval.windupMs + 200, () => { r = Math.min(10.4, r + 8.5 * 0.05); m.put('a', boss, 0, r); });
  assert.equal(a.hp, hp);
  assert.equal(a.ccState.active.length, 0);
});

for (const kind of CAMPS) {
  test(`${kind}: a throw and a quake in turns, one after every third blow`, () => {
    const m = match(60);
    const mon = m.camp(kind);
    const stand = () => m.put('a', { x: mon.homeX, z: mon.homeZ }, 0, 3);
    m.ripe(mon, 'a');
    const seen: string[] = [];
    let blows = mon.attackSeq;
    for (let turn = 0; turn < 3; turn++) {
      const spec = campMove(kind, turn);
      for (let t = 0; t < 3000 && mon.move; t += 50) m.run(50, stand);
      for (let t = 0; t < 12_000 && !mon.move; t += 50) m.run(50, () => { const h = stand(); h.hp = h.maxHp; mon.hp = mon.maxHp; });
      assert.ok(mon.move, `turn ${turn}`);
      seen.push(mon.move!.spec.id);
      if (turn > 0) assert.equal(mon.attackSeq - blows, BOSS_BLOWS_TO_THROW);
      const hp = m.sim.getHero('a')!.hp;
      m.run(spec.windupMs + 60, stand);
      const a = m.sim.getHero('a')!;
      assert.equal(hp - a.hp, Math.round(mon.atk * spec.atkMult * campMoveMult(mon.level)));
      assert.ok(a.ccState.active.some((c) => c.kind === spec.cc.kind));
      blows = mon.attackSeq;
    }
    assert.deepEqual(seen, [`${kind}_toss`, `${kind}_quake`, `${kind}_toss`]);
    assert.equal(m.events.filter((e) => e.kind === 'boss_move').length, 0, 'nobody is told through the fog');
  });
}

test('a camp attack shows only to those who see the camp, and a stun breaks it off', () => {
  const m = match(60);
  const mon = m.sim.monsters.find((x) => x.kind === 'red_buff' && x.teamSide === 1)!;
  m.ripe(mon, 'a');
  m.put('a', mon, 0, 2);
  m.run(100);
  assert.ok(mon.move);
  const mv = (team: 1 | 2) => m.sim.buildTeamSnapshot(team, true, m.now()).monsters.find((x) => x.id === mon.id)!.mv;
  assert.equal(mv(1)?.[0], 'red_buff_toss');
  assert.ok(mv(1)![1] > 500 && mv(1)![1] <= BOSS_MOVES.red_buff_toss.windupMs);
  assert.equal(mv(2), undefined);
  const a = m.sim.getHero('a')!;
  const hp = a.hp;
  mon.ccState.active.push({ kind: 'stun', startedAtMs: m.now(), expiresAtMs: m.now() + 1500, durationMs: 1500, remainingMs: 1500 } as never);
  m.run(1000, () => { m.put('a', mon, 0, 2); mon.attackCooldown = 9; });
  assert.equal(mon.move, null);
  assert.equal(a.hp, hp);
});
