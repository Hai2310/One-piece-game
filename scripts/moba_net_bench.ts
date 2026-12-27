/**
 * Headless 3v3 MOBA network/CPU bench: 6 bot heroes, no sockets.
 * Usage: npx tsx scripts/moba_net_bench.ts [--seconds 90] [--hz 30] [--realtime 15] [--players 10]
 *   --seconds  simulated match seconds (fast, virtual clock) for bytes/s + tick ms
 *   --realtime wall-clock seconds to run the drift-corrected 33 ms loop and sample event-loop delay
 */
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { MobaMatchSimulation } from '../src/server/mobaSimulation.ts';
import { driveMobaBots } from '../src/server/mobaBots.ts';
import { MobaDeltaEncoder } from '../shared/mobaSnapshotDelta.ts';
import { startDriftTimer, MOBA_TICK_INTERVAL_MS } from '../src/server/mobaTickScheduler.ts';
import type { FighterId } from '../shared/economyCatalog.ts';

const args = process.argv.slice(2);
const arg = (n: string, d: number) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? Number(args[i + 1]) : d;
};
const SIM_SECONDS = arg('seconds', 90);
const HZ = arg('hz', 30);
const REALTIME_S = arg('realtime', 12);
const FULL_EVERY_MS = 5000; // matches MOBA_FULL_SNAPSHOT_EVERY_TICKS (150 ticks at 33 ms)
const encoders = { 1: new MobaDeltaEncoder(), 2: new MobaDeltaEncoder() };

const PLAYERS = Math.max(2, Math.min(10, Math.round(arg('players', 6) / 2) * 2));
const ROSTER = ['luffy', 'zoro', 'sanji', 'nami_storm', 'usopp_snipe', 'robin_bloom', 'lucci_cp0', 'kizaru_light', 'ace_flame', 'boa_empress'];
// First half of the line-up is team 1, second half team 2 (6 players = the old 3v3 bench).
const fighters: FighterId[] = (PLAYERS === 6 ? ROSTER.slice(0, 6) : ROSTER.slice(0, PLAYERS)) as FighterId[];
const half = PLAYERS / 2;
function makeSim(now: number) {
  return new MobaMatchSimulation(
    'BENCH',
    fighters.map((f, i) => ({
      uid: uids[i],
      slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      team: (i < half ? 1 : 2) as 1 | 2,
      username: `Bot${i}`,
      fighterId: f,
      skinId: 'skin_default',
      maxHp: 4000,
    })),
    now,
    { fastJungleSpawn: true }
  );
}
// Real account uids are ~28 chars; short bench uids would hide their cost in every hero patch.
const uids = fighters.map((_, i) => `u${i}${'Xk3f9QaZ7mB2rT8vLw5nYc1pDs4'.slice(0, 26)}`);
const pct = (a: number[], p: number) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

interface Acc { compactBytes?: number; deltaBytes: number; legacyBytes: number; tickMs: number[]; snapMs: number[]; bytesTeam1: number; bytesEvents: number; snaps: number; fullBytes: number; fulls: number }
function oneTick(sim: MobaMatchSimulation, dt: number, now: number, acc: Acc, snapCounter: { n: number; lastFull: number }) {
  const t0 = performance.now();
  sim.tick(dt, now);
  driveMobaBots(sim, uids, dt, now);
  const events = sim.drainEvents();
  for (let i = 0; i < events.length; i++) acc.bytesEvents += Buffer.byteLength(JSON.stringify({ type: 'moba_event', event: events[i] }));
  const t1 = performance.now();
  snapCounter.n++;
  const forceFull = snapCounter.n === 1 || now - snapCounter.lastFull >= FULL_EVERY_MS;
  if (forceFull) snapCounter.lastFull = now;
  for (const team of [1, 2] as const) {
    const snap = sim.buildTeamSnapshot(team, forceFull, now);
    const raw = JSON.stringify(snap);
    const enc = encoders[team];
    const dPkt = forceFull ? null : enc.encode(snap);
    const dRaw = forceFull ? (enc.syncFull(snap), raw) : JSON.stringify(dPkt);
    if (team === 1) {
      acc.deltaBytes += Buffer.byteLength(dRaw);
      const compact = dPkt ? enc.compact(dPkt) : null;
      acc.compactBytes = (acc.compactBytes ?? 0) + Buffer.byteLength(compact ? JSON.stringify(compact) : dRaw);
      if (snapCounter.n % 3 === 0 || forceFull) acc.legacyBytes += Buffer.byteLength(raw); // legacy: full shape at 10 Hz
      const b = Buffer.byteLength(raw);
      acc.bytesTeam1 += b;
      acc.snaps++;
      if (forceFull) { acc.fullBytes += b; acc.fulls++; }
    }
  }
  sim.clearRemovedMinionBuffer();
  const t2 = performance.now();
  acc.tickMs.push(t1 - t0);
  acc.snapMs.push(t2 - t1);
}

// ---- virtual clock run ----
{
  let now = 1_000_000;
  const sim = makeSim(now);
  const acc: Acc = { deltaBytes: 0, legacyBytes: 0, tickMs: [], snapMs: [], bytesTeam1: 0, bytesEvents: 0, snaps: 0, fullBytes: 0, fulls: 0 };
  const sc = { n: 0, lastFull: 0 };
  const dtMs = 1000 / HZ;
  const steps = Math.floor(SIM_SECONDS * HZ);
  for (let i = 0; i < steps; i++) {
    now += dtMs;
    oneTick(sim, dtMs / 1000, now, acc, sc);
  }
  const secs = steps / HZ;
  console.log(JSON.stringify({
    mode: 'virtual', players: PLAYERS, hz: HZ, simSeconds: secs,
    bytesPerSec_perClient: {
      fullShape30Hz_naive: Math.round(acc.bytesTeam1 / secs),
      legacyFullShape10Hz_before: Math.round(acc.legacyBytes / secs),
      delta30Hz_after: Math.round(acc.deltaBytes / secs),
      compactV2_30Hz: Math.round((acc.compactBytes ?? 0) / secs),
    },
    eventBytesPerSec_perClient_upper: Math.round(acc.bytesEvents / secs),
    avgFullSnapshotBytes: Math.round(acc.fullBytes / Math.max(1, acc.fulls)),
    avgDeltaPacketBytes: Math.round((acc.deltaBytes - acc.fullBytes) / Math.max(1, acc.snaps - acc.fulls)),
    simTickMs: { p50: +pct(acc.tickMs, 50).toFixed(3), p99: +pct(acc.tickMs, 99).toFixed(3), max: +Math.max(...acc.tickMs).toFixed(3) },
    snapshotBuildMs: { p50: +pct(acc.snapMs, 50).toFixed(3), p99: +pct(acc.snapMs, 99).toFixed(3), max: +Math.max(...acc.snapMs).toFixed(3) },
  }));
}

// ---- real-time loop-delay run ----
if (REALTIME_S > 0) {
  const sim = makeSim(Date.now());
  const acc: Acc = { deltaBytes: 0, legacyBytes: 0, tickMs: [], snapMs: [], bytesTeam1: 0, bytesEvents: 0, snaps: 0, fullBytes: 0, fulls: 0 };
  const sc = { n: 0, lastFull: 0 };
  const h = monitorEventLoopDelay({ resolution: 5 });
  h.enable();
  const startedAt = Date.now();
  const gaps: number[] = [];
  let last = startedAt;
  await new Promise<void>((resolve) => {
    startDriftTimer(MOBA_TICK_INTERVAL_MS, (now, dt) => {
      gaps.push(now - last);
      last = now;
      oneTick(sim, dt, now, acc, sc);
      if (now - startedAt >= REALTIME_S * 1000) {
        resolve();
        return false;
      }
    });
  });
  h.disable();
  const lag = (p: number) => +Math.max(0, h.percentile(p) / 1e6 - 5).toFixed(2);
  const total = acc.tickMs.map((v, i) => v + acc.snapMs[i]);
  console.log(JSON.stringify({
    mode: 'realtime', seconds: REALTIME_S, effectiveSnapshotHz: +(acc.snaps / REALTIME_S).toFixed(1),
    tickGapMs: { p50: +pct(gaps, 50).toFixed(1), p99: +pct(gaps, 99).toFixed(1), max: +Math.max(...gaps).toFixed(1) },
    tickPlusSnapshotMs: { p50: +pct(total, 50).toFixed(3), p99: +pct(total, 99).toFixed(3), max: +Math.max(...total).toFixed(3) },
    eventLoopDelayMs: { p50: lag(50), p99: lag(99), max: +Math.max(0, h.max / 1e6 - 5).toFixed(2) },
    note: 'event-loop delay = histogram value minus the 5 ms sampling resolution',
  }));
}
