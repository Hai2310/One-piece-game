import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MobaDeltaEncoder,
  createMobaSnapshotMerger,
  diffRecord,
  type MobaSnapshotPacket,
} from './mobaSnapshotDelta.ts';

function snap(tick: number, over: Partial<MobaSnapshotPacket> = {}): MobaSnapshotPacket {
  return {
    type: 'moba_snapshot',
    roomCode: 'R',
    serverTick: tick,
    serverTimeMs: 1000 + tick * 33,
    elapsedSec: tick / 30,
    fullSync: false,
    team1Kills: 0,
    team2Kills: 0,
    heroes: [{ uid: 'a', x: tick, hp: 100, username: 'A', cc: [{ k: 'slow' }] }] as never,
    towers: [{ id: 't', hp: 500, x: 1 }] as never,
    minions: [
      { id: 1, x: tick, z: 0, hp: 10 },
      { id: 2, x: -tick, z: 0, hp: 10 },
    ] as never,
    monsters: [{ id: 'm', hp: 5 }] as never,
    bushes: [{ id: 'b', state: 'INTACT' }] as never,
    surrender: null,
    ...over,
  };
}

test('diffRecord returns only changed fields and dropped keys', () => {
  const d = diffRecord({ id: 1, a: 1, b: [1], c: 3 }, { id: 1, a: 2, b: [1] }, 'id')!;
  assert.deepEqual(d, { a: 2, _d: ['c'], id: 1 });
  assert.equal(diffRecord({ id: 1, a: 1 }, { id: 1, a: 1 }, 'id'), null);
});

test('encode/merge roundtrip equals the true state (heroes, towers, monsters, bushes)', () => {
  const enc = new MobaDeltaEncoder();
  const merger = createMobaSnapshotMerger();
  const first = snap(1, { fullSync: true });
  enc.syncFull(first);
  assert.equal(merger.apply(first), first);
  for (let t = 2; t < 40; t++) {
    const truth = snap(t, t === 20 ? { towers: [{ id: 't', hp: 400, x: 1 }] as never } : {});
    if (t === 10) (truth.heroes[0] as unknown as Record<string, unknown>).cc = undefined;
    const delta = enc.encode(truth);
    const merged = merger.apply(JSON.parse(JSON.stringify(delta)))!;
    assert.ok(merged);
    assert.deepEqual(merged.heroes, JSON.parse(JSON.stringify(truth.heroes)));
    assert.deepEqual(merged.towers, truth.towers);
    assert.deepEqual(merged.monsters, truth.monsters);
    assert.deepEqual(merged.bushes, truth.bushes);
    assert.equal(merged.serverTimeMs, truth.serverTimeMs);
  }
});

test('unchanged ticks produce a tiny delta', () => {
  const enc = new MobaDeltaEncoder();
  const base = snap(1, { fullSync: true, minions: [], heroes: [{ uid: 'a', x: 1, hp: 1 }] as never });
  enc.syncFull(base);
  const d = enc.encode({ ...base, serverTick: 2, fullSync: false });
  assert.equal(d.heroes.length, 0);
  assert.equal(d.towers.length, 0);
  assert.equal(d.monsters.length, 0);
  assert.equal(d.bushes, undefined);
  assert.ok(JSON.stringify(d).length < 250);
});

test('minion motion throttled to half rate, but nothing is lost over two ticks; removals reported', () => {
  const enc = new MobaDeltaEncoder();
  const merger = createMobaSnapshotMerger();
  const first = snap(0, { fullSync: true });
  enc.syncFull(first);
  merger.apply(first);
  const d1 = enc.encode(snap(1));
  const d2 = enc.encode(snap(2));
  assert.equal(d1.minions.length + d2.minions.length, 2); // each minion once per two ticks
  const d3 = enc.encode(snap(3, { minions: [{ id: 1, x: 3, z: 0, hp: 10 }] as never }));
  assert.deepEqual(d3.removedMinionIds, [2]);
  const merged = merger.apply(d3)!;
  assert.ok(!merged.minions.some((m) => m.id === 2));
});

test('delta before any base is ignored', () => {
  const enc = new MobaDeltaEncoder();
  enc.syncFull(snap(1, { fullSync: true }));
  assert.equal(createMobaSnapshotMerger().apply(enc.encode(snap(2))), null);
});

test('v2 compact deltas (slot-keyed heroes, per-bush patches) merge to the true state and are smaller', () => {
  const longUid = (n: number) => `uid_${n}_${'x'.repeat(24)}`;
  const bushes = (t: number) =>
    Array.from({ length: 12 }, (_, i) => ({ id: `b${i}`, state: i === 3 && t > 5 ? 'BURNING' : 'INTACT', stateTimer: i === 3 ? Math.max(0, 5 - t / 10) : 0 }));
  const truthAt = (t: number) =>
    snap(t, {
      heroes: Array.from({ length: 10 }, (_, i) => ({
        uid: longUid(i), slot: i + 1, x: i === 4 ? 4 : t + i, hp: 100 - (i === 2 ? t : 0), username: `P${i}`,
        ...(i === 7 && t % 9 < 4 ? { cc: [{ k: 'stun', t: 400 - t }] } : {}),
      })) as never,
      bushes: bushes(t) as never,
    });
  const enc = new MobaDeltaEncoder();
  const merger = createMobaSnapshotMerger();
  const first = { ...truthAt(1), fullSync: true };
  enc.syncFull(first);
  merger.apply(first);
  let v1Bytes = 0;
  let v2Bytes = 0;
  for (let t = 2; t < 60; t++) {
    const truth = truthAt(t);
    const d = enc.encode(truth);
    const c = enc.compact(d);
    assert.ok(c, 'every hero slot is known');
    assert.equal(c.heroes.length, 0);
    v1Bytes += JSON.stringify(d).length;
    v2Bytes += JSON.stringify(c).length;
    const merged = merger.apply(JSON.parse(JSON.stringify(c)))!;
    assert.deepEqual(merged.heroes, JSON.parse(JSON.stringify(truth.heroes)));
    assert.deepEqual(merged.bushes, JSON.parse(JSON.stringify(truth.bushes)));
    assert.deepEqual(merged.minions, truth.minions.map((m) => merged.minions.find((x) => x.id === m.id)));
  }
  assert.ok(v2Bytes < v1Bytes * 0.75, `v2 ${v2Bytes} should be well under v1 ${v1Bytes}`);
});

test('v2 compact falls back (null) when a hero slot is unknown, and keeps whole-list bushes when the set changes', () => {
  const enc = new MobaDeltaEncoder();
  const base = snap(1, { fullSync: true });
  enc.syncFull(base);
  const d = enc.encode(snap(2));
  assert.equal(enc.compact(d), null); // fixture heroes carry no slot
  const enc2 = new MobaDeltaEncoder();
  const withSlot = (t: number, b: unknown) => snap(t, { heroes: [{ uid: 'a', slot: 1, x: t }] as never, bushes: b as never });
  enc2.syncFull({ ...withSlot(1, [{ id: 'b', state: 'INTACT' }]), fullSync: true });
  const grown = enc2.compact(enc2.encode(withSlot(2, [{ id: 'b', state: 'INTACT' }, { id: 'c', state: 'INTACT' }])))!;
  assert.equal(grown.bushPatch, undefined);
  assert.equal(grown.bushes?.length, 2);
  const changed = enc2.compact(enc2.encode(withSlot(3, [{ id: 'b', state: 'BURNING' }, { id: 'c', state: 'INTACT' }])))!;
  assert.deepEqual(changed.bushPatch, [{ state: 'BURNING', id: 'b' }]);
  assert.equal(changed.bushes, undefined);
});
