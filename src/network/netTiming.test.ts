import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ClockOffsetEstimator,
  MobaNetTiming,
  PoseTrack,
  SnapshotCadence,
  computeInterpBufferMs,
  reconcileOwnPosition,
  type TrackPose,
} from './netTiming.ts';

test('buffer is ~1.5x interval and clamped', () => {
  assert.equal(Math.round(computeInterpBufferMs(33.3, 0)), 50);
  assert.equal(computeInterpBufferMs(10, 0), 35);
  assert.equal(computeInterpBufferMs(50, 0), 75);
  // legacy 10 Hz stream: cap grows so two snapshots still bracket render time
  assert.equal(computeInterpBufferMs(100, 0), 115);
  assert.ok(computeInterpBufferMs(33.3, 30) <= 80);
});

test('clock offset converges and tolerates jitter', () => {
  const c = new ClockOffsetEstimator();
  const trueOffset = 5000; // server ahead of local
  const rtt = 48;
  for (let i = 0; i < 200; i++) {
    const sendServer = 100000 + i * 33.3;
    const owd = 24 + (i % 7 === 0 ? 30 : 0); // occasional late packet
    const recvLocal = sendServer - trueOffset + owd;
    c.update(sendServer, recvLocal, rtt);
  }
  // sample = server + rtt/2 - recv = trueOffset + 24 - owd ; late packets bias low, so ~true offset
  assert.ok(Math.abs(c.getOffsetMs() - trueOffset) < 6, `offset ${c.getOffsetMs()}`);
  // re-seeds on a big clock jump
  c.update(900000, 100000, rtt);
  assert.ok(Math.abs(c.getOffsetMs() - (900000 + 24 - 100000)) < 1);
});

test('cadence measures interval and ignores idle gaps', () => {
  const k = new SnapshotCadence();
  for (let i = 0; i < 40; i++) k.update(i * 33.3, i * 33.3 + (i % 2) * 6);
  assert.ok(Math.abs(k.intervalMs - 33.3) < 1);
  assert.ok(k.jitterMs > 1 && k.jitterMs < 10);
  const before = k.intervalMs;
  k.update(40 * 33.3 + 2000, 40 * 33.3 + 2000);
  assert.equal(k.intervalMs, before);
});

test('track interpolates between snapshots at renderTime', () => {
  const t = new PoseTrack();
  t.push(1000, 0, 0, 0);
  t.push(1033, 3.3, 0, 0);
  t.push(1066, 6.6, 0, Math.PI / 2);
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  assert.ok(t.sampleRaw(1016.5, 100, o));
  assert.ok(Math.abs(o.x - 1.65) < 1e-6);
  assert.ok(t.sampleRaw(1049.5, 100, o));
  assert.ok(Math.abs(o.x - 4.95) < 1e-6);
  assert.ok(Math.abs(o.yaw - Math.PI / 4) < 1e-6);
  // before oldest -> oldest
  t.sampleRaw(500, 100, o);
  assert.equal(o.x, 0);
});

test('yaw interpolates the short way around', () => {
  const t = new PoseTrack();
  t.push(0, 0, 0, Math.PI - 0.1);
  t.push(100, 0, 0, -Math.PI + 0.1);
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.sampleRaw(50, 100, o);
  assert.ok(Math.abs(Math.abs(o.yaw) - Math.PI) < 1e-6);
});

test('late snapshot: extrapolation is bounded and damped', () => {
  const t = new PoseTrack();
  t.push(0, 0, 0, 0);
  t.push(100, 10, 0, 0); // 0.1 u/ms
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.sampleRaw(110, 100, o);
  assert.ok(o.x > 10 && o.x < 11.01, `x ${o.x}`);
  t.sampleRaw(100000, 100, o);
  const far = o.x;
  t.sampleRaw(100150, 100, o);
  assert.equal(far, o.x); // capped
  // never beyond tau*v = 60 ms of travel at 0.1 u/ms
  assert.ok(far - 10 <= 6.0001, `extrap travel ${far - 10}`);
  // ... and less than the undamped 100 ms cap
  assert.ok(far - 10 < 10);
});

test('correction offset absorbs a snapshot jump and decays', () => {
  const t = new PoseTrack();
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.push(0, 0, 0, 0);
  t.push(100, 1, 0, 0);
  t.push(200, 2, 0, 0);
  t.sample(200, 1000, o);
  const shown = o.x;
  // a corrected snapshot says the entity actually jumped +3 units
  t.push(300, 8, 0, 0, 0, 200);
  t.sample(200, 1016, o);
  assert.ok(Math.abs(o.x - shown) < 0.2, `no visible pop: ${o.x} vs ${shown}`);
  // decays to the raw value
  for (let i = 1; i <= 40; i++) t.sample(200, 1016 + i * 16, o);
  t.sampleRaw(200, 100, o);
  const raw = o.x;
  t.sample(200, 5000, o);
  assert.ok(Math.abs(o.x - raw) < 0.01);
});

test('out-of-order samples are inserted sorted', () => {
  const t = new PoseTrack();
  t.push(0, 0, 0, 0);
  t.push(200, 20, 0, 0);
  t.push(100, 10, 0, 0);
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.sampleRaw(150, 100, o);
  assert.ok(Math.abs(o.x - 15) < 1e-6);
  assert.equal(t.count, 3);
});

test('reconcile: ignores lag-sized error while moving, blends larger, snaps only when far', () => {
  const base = { rttMs: 48, dtSec: 1 / 60, displacementCc: false };
  // moving at 9 u/s: server is ~1 u behind -> inside dead zone
  let r = reconcileOwnPosition({ ...base, errX: 0.9, errZ: 0, localSpeed: 9 });
  assert.equal(r.dx, 0);
  assert.equal(r.snap, false);
  // standing still: 0.3 ignored
  r = reconcileOwnPosition({ ...base, errX: 0.3, errZ: 0, localSpeed: 0 });
  assert.equal(r.dx, 0);
  // standing still, 3 u error: small blend, never the full amount at once
  r = reconcileOwnPosition({ ...base, errX: 3, errZ: 0, localSpeed: 0 });
  assert.ok(r.dx > 0 && r.dx < 0.5 && !r.snap, `dx ${r.dx}`);
  // converges over time
  let err = 3;
  for (let i = 0; i < 180; i++) {
    const s = reconcileOwnPosition({ ...base, errX: err, errZ: 0, localSpeed: 0 });
    err -= s.dx;
  }
  assert.ok(err < 0.6, `err ${err}`);
  // really far -> snap
  r = reconcileOwnPosition({ ...base, errX: 0, errZ: 20, localSpeed: 0 });
  assert.equal(r.snap, true);
  assert.equal(r.dz, 20);
  // displacement CC: faster, smaller dead zone
  r = reconcileOwnPosition({ ...base, errX: 2, errZ: 0, localSpeed: 0, displacementCc: true });
  assert.ok(r.dx > 0.3 && !r.snap);
});

test('MobaNetTiming: server clock path vs arrival-time fallback', () => {
  const n = new MobaNetTiming();
  n.noteRtt(48);
  assert.equal(n.hasServerClock, false);
  let st = 0;
  for (let i = 0; i < 60; i++) {
    const server = 1_700_000_000_000 + i * 33.3;
    const recv = 5000 + i * 33.3 + (i % 3) * 4;
    st = n.onSnapshot(server, recv);
  }
  assert.equal(n.hasServerClock, true);
  assert.ok(n.getBufferMs() >= 35 && n.getBufferMs() <= 80);
  assert.ok(st <= 5000 + 59 * 33.3 + 8);
  const stats = n.getStats();
  assert.ok(Math.abs(stats.snapshotIntervalMs - 33.3) < 1);
  assert.equal(stats.serverClock, true);

  const legacy = new MobaNetTiming();
  for (let i = 0; i < 20; i++) legacy.onSnapshot(undefined, 1000 + i * 100);
  assert.equal(legacy.hasServerClock, false);
  assert.ok(legacy.getBufferMs() > 80); // 10 Hz legacy stream gets a wider buffer
  assert.equal(legacy.lastSampleTimeMs, 1000 + 19 * 100);
});

test('reconcile: a NaN/Infinity position error hard-snaps (corrupt local hero must not stay invisible)', () => {
  const base = { rttMs: 48, dtSec: 1 / 60, displacementCc: false, localSpeed: 0 };
  assert.equal(reconcileOwnPosition({ ...base, errX: NaN, errZ: 0 }).snap, true);
  assert.equal(reconcileOwnPosition({ ...base, errX: 1, errZ: Infinity }).snap, true);
  assert.equal(reconcileOwnPosition({ ...base, errX: 0, errZ: 0 }).snap, false);
});

/**
 * 30 Hz snapshots where the entity's pose only changes every other tick (server minion motion
 * throttle, or a hero tick with no new input). Returns the share of 60 fps frames whose rendered
 * speed is < 50% or > 150% of the true 8 u/s.
 */
function throttledStreamJudder(useSnapshotFilter: boolean): { badFrames: number; frames: number } {
  const t = new PoseTrack();
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  const speed = 8 / 1000; // u per ms
  const bufferMs = 45;
  let shownX = 0;
  let prevX: number | null = null;
  let bad = 0;
  let frames = 0;
  let nextSnap = 0;
  let k = 0;
  for (let now = 0; now < 3000; now += 1000 / 60) {
    while (nextSnap <= now) {
      // the pose only advances on even ticks; odd ticks repeat the previous pose
      if (k % 2 === 0) shownX = Math.round(nextSnap * speed * 100) / 100;
      if (useSnapshotFilter) t.pushSnapshot(nextSnap, shownX, 0, 0, 0, now - bufferMs, 1);
      else t.push(nextSnap, shownX, 0, 0, 0, now - bufferMs);
      k += 1;
      nextSnap += 33;
    }
    t.sample(now - bufferMs, now, o);
    if (now > 500 && prevX !== null) {
      const v = (o.x - prevX) / (1000 / 60);
      frames += 1;
      if (v < 0.5 * speed || v > 1.5 * speed) bad += 1;
    }
    prevX = o.x;
  }
  return { badFrames: bad, frames };
}

test('pushSnapshot: 15 Hz-throttled poses no longer stop-go (before: push stamps repeats as stops)', () => {
  const before = throttledStreamJudder(false);
  const after = throttledStreamJudder(true);
  // old path: about every other frame either stalls or bursts at 2x speed
  assert.ok(before.badFrames / before.frames > 0.3, `before ${before.badFrames}/${before.frames}`);
  assert.equal(after.badFrames, 0, `after ${after.badFrames}/${after.frames}`);
});

test('pushSnapshot: a real stop (repeats beyond maxHold) is stationary from the first repeat', () => {
  const t = new PoseTrack();
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.pushSnapshot(0, 0, 0, 0, 0, undefined, 1);
  t.pushSnapshot(33, 1, 0, 0, 0, undefined, 1);
  t.pushSnapshot(66, 1, 0, 0, 0, undefined, 1); // held
  assert.equal(t.newestTimeMs, 33);
  t.pushSnapshot(99, 1, 0, 0, 0, undefined, 1); // second repeat: really stopped
  assert.equal(t.newestTimeMs, 99);
  t.sampleRaw(66, 100, o);
  assert.equal(o.x, 1); // already standing at the held repeat's time, no overshoot
  // maxHold 0 (idle hero / attacking minion): repeats are pushed immediately
  const idle = new PoseTrack();
  idle.pushSnapshot(0, 2, 2, 0, 0, undefined, 0);
  idle.pushSnapshot(33, 2, 2, 0, 0, undefined, 0);
  assert.equal(idle.newestTimeMs, 33);
  // a turn in place is not a repeat
  const turn = new PoseTrack();
  turn.pushSnapshot(0, 2, 2, 0, 0, undefined, 3);
  turn.pushSnapshot(33, 2, 2, 1, 0, undefined, 3);
  assert.equal(turn.newestTimeMs, 33);
});

test('pushSnapshot: a running hero hold is capped at maxHold repeats', () => {
  const t = new PoseTrack();
  t.pushSnapshot(0, 0, 0, 0, 0, undefined, 3);
  t.pushSnapshot(33, 1, 0, 0, 0, undefined, 3);
  for (let i = 2; i <= 4; i++) t.pushSnapshot(i * 33, 1, 0, 0, 0, undefined, 3);
  assert.equal(t.newestTimeMs, 33); // 3 repeats held (missing inputs, hero still "move")
  t.pushSnapshot(165, 1, 0, 0, 0, undefined, 3);
  assert.equal(t.newestTimeMs, 165); // 4th repeat: treat as stopped
  t.pushSnapshot(198, 2, 0, 0, 0, undefined, 3);
  assert.equal(t.count >= 3, true);
});

test('pushSnapshot: coming back out of fog starts a new history (no slide from last seen spot)', () => {
  const t = new PoseTrack();
  const o: TrackPose = { x: 0, y: 0, z: 0, yaw: 0 };
  t.pushSnapshot(0, 0, 0, 0, 0, undefined, 0);
  t.pushSnapshot(33, 0.3, 0, 0, 0, undefined, 0);
  t.sample(20, 1000, o);
  // hidden for 2 s, reappears 8 u away
  t.pushSnapshot(2033, 8, 0, 0, 0, 2000, 0);
  assert.equal(t.count, 1);
  t.sample(2000, 1016, o);
  assert.equal(o.x, 8);
});
