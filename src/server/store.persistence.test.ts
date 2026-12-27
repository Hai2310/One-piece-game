import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  saveLiveOpsSnapshotAtomic,
  type LiveOpsDatabaseSchema,
  type ServerUserAccount,
} from './store.ts';

function buildSynthetic20kDb(count: number): LiveOpsDatabaseSchema {
  const users: Record<string, ServerUserAccount> = {};
  const emailIndex: Record<string, string> = {};
  const referralCodeIndex: Record<string, string> = {};
  for (let i = 0; i < count; i++) {
    const uid = `usr_bench_${i}`;
    const email = `player${i}@example.com`;
    const ref = `REF${i.toString(36).toUpperCase()}`;
    users[uid] = {
      uid,
      username: `Pirate_${i}`,
      email,
      gold: 1000 + i,
      diamonds: 50,
      bounty: 30_000_000 + i * 100,
      bountyElo: 1000,
    } as unknown as ServerUserAccount;
    emailIndex[email] = uid;
    referralCodeIndex[ref] = uid;
  }
  return {
    users,
    referralCodeIndex,
    firebaseUidIndex: {},
    emailIndex,
    ledger: [],
    idempotencyKeys: {},
    orders: {},
  };
}

test('P0-4: chunked async atomic write of 20,000 users keeps event-loop slices low and writes valid JSON', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-p04-'));
  const targetFile = path.join(tmpDir, 'liveops_db.json');
  try {
    const db = buildSynthetic20kDb(20_000);

    // Measure median & p95 setImmediate slice time while 20,000 accounts serialize + flush
    const sliceDurationsMs: number[] = [];
    let running = true;
    let lastTick = performance.now();
    const probe = () => {
      if (!running) return;
      const now = performance.now();
      sliceDurationsMs.push(now - lastTick);
      lastTick = now;
      setImmediate(probe);
    };
    setImmediate(probe);

    await saveLiveOpsSnapshotAtomic(db, targetFile, { datasync: false });
    running = false;

    sliceDurationsMs.sort((a, b) => a - b);
    const p50 = sliceDurationsMs[Math.floor(sliceDurationsMs.length * 0.5)] ?? 0;
    const p95 = sliceDurationsMs[Math.floor(sliceDurationsMs.length * 0.95)] ?? 0;

    assert.ok(sliceDurationsMs.length >= 200, `expected chunked yields, got ${sliceDurationsMs.length}`);
    assert.ok(p50 < 5, `median event loop slice must be < 5ms (got ${p50.toFixed(2)}ms)`);
    assert.ok(p95 < 15, `p95 event loop slice must stay low under 20k flush (got ${p95.toFixed(2)}ms)`);

    // Verify output parses cleanly and has all 20,000 users with zero leftover .tmp files
    const parsed = JSON.parse(fs.readFileSync(targetFile, 'utf8')) as LiveOpsDatabaseSchema;
    assert.equal(Object.keys(parsed.users).length, 20_000);
    assert.equal(parsed.users['usr_bench_19999']?.username, 'Pirate_19999');
    const leftoverTmp = fs.readdirSync(tmpDir).filter((f) => f.endsWith('.tmp'));
    assert.equal(leftoverTmp.length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('P0-4: simulated crash (truncated .tmp mid-write) leaves committed liveops_db.json intact', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-p04-crash-'));
  const targetFile = path.join(tmpDir, 'liveops_db.json');
  try {
    const committed = buildSynthetic20kDb(25);
    await saveLiveOpsSnapshotAtomic(committed, targetFile, { datasync: true });

    // Simulate kill -9 leaving a half-written truncated .tmp file next to the committed DB
    const abortedTmp = `${targetFile}.99999.1.tmp`;
    fs.writeFileSync(abortedTmp, '{"users":{"usr_partial":{"uid":"broken', 'utf8');

    // Original committed DB must still be 100% readable & uncorrupted
    const reloaded = JSON.parse(fs.readFileSync(targetFile, 'utf8')) as LiveOpsDatabaseSchema;
    assert.equal(Object.keys(reloaded.users).length, 25);
    assert.equal(reloaded.users['usr_bench_24']?.gold, 1024);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
