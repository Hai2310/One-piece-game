import assert from 'node:assert/strict';
import test from 'node:test';
import { clampSimDt, nextTickSlot, startDriftTimer } from './mobaTickScheduler.ts';

test('nextTickSlot keeps the grid when on time', () => {
  const s = nextTickSlot(1000, 1010, 33);
  assert.equal(s.nextDueMs, 1033);
  assert.equal(s.delayMs, 23);
  assert.equal(s.skippedSlots, 0);
});

test('nextTickSlot drops missed slots instead of bursting', () => {
  const s = nextTickSlot(1000, 1200, 33);
  assert.ok(s.nextDueMs > 1200);
  assert.ok(s.nextDueMs <= 1200 + 33);
  assert.equal((s.nextDueMs - 1000) % 33, 0);
  assert.ok(s.skippedSlots >= 4);
  assert.ok(s.delayMs >= 0 && s.delayMs <= 33);
});

test('nextTickSlot exact overrun by one slot', () => {
  const s = nextTickSlot(1000, 1033, 33);
  assert.equal(s.nextDueMs, 1066);
  assert.equal(s.skippedSlots, 1);
});

test('clampSimDt bounds', () => {
  assert.equal(clampSimDt(0), 0.005);
  assert.equal(clampSimDt(33), 0.033);
  assert.equal(clampSimDt(5000), 0.1);
});

test('startDriftTimer ticks near target rate and stops on false', async () => {
  let n = 0;
  const h = startDriftTimer(10, () => {
    n++;
    if (n >= 20) return false;
  });
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(n, 20);
  assert.equal(h.running, false);
});
