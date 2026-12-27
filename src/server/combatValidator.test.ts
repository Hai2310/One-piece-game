import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANTI_CHEAT_VIOLATION_THRESHOLD,
  MAX_COMBAT_INPUTS_PER_SEC,
  COMBAT_INPUT_BURST,
  checkCombatInputRateLimit,
  clearAntiCheatStateForTest,
  createActorAntiCheatState,
  getFlaggedAntiCheatAccounts,
  isAccountFlaggedAntiCheat,
  lookupAuthoritativeMove,
  validateAndPriceAttack,
  validatePvpMove,
} from './combatValidator.ts';

test('P0-2: sending 50 attack packets in 1 second only counts hits valid by cooldown & rate limit', () => {
  clearAntiCheatStateForTest();
  const state = createActorAntiCheatState(0, 0, 0);
  const meta = { uid: 'uid_spammer', roomCode: 'R_SPAM', mode: 'RANKED_1V1' };

  let rateAllowed = 0;
  let acceptedAttacks = 0;
  let totalDamage = 0;

  // Fire 50 packets evenly across 1,000 ms (every 20 ms) trying to spam a single-hit skill (W_U, cd >= 2.6s)
  for (let i = 0; i < 50; i++) {
    const nowMs = 10_000 + i * 20;
    const rate = checkCombatInputRateLimit(state, { ...meta, nowMs });
    if (!rate.allowed) continue;
    rateAllowed++;

    const atk = validateAndPriceAttack({
      state,
      fighterId: 'luffy',
      formIndex: 0,
      moveName: 'Gomu Gomu no Pistol',
      skillId: 'W_U',
      attackerPos: { x: 0, z: 0 },
      targetPos: { x: 3, z: 0 },
      targetUid: 'uid_victim',
      ...meta,
      nowMs,
    });
    if (atk.accepted) {
      acceptedAttacks++;
      totalDamage += atk.damage;
    }
  }

  assert.ok(rateAllowed < 50, 'a 50 pkt/s flood must be throttled');
  assert.ok(rateAllowed <= MAX_COMBAT_INPUTS_PER_SEC + COMBAT_INPUT_BURST, 'bucket caps the first second at rate + burst');
  assert.equal(acceptedAttacks, 1, 'only 1 cast of W_U allowed inside its cooldown window');
  assert.ok(totalDamage > 0 && totalDamage <= 680);
  assert.ok(state.violations > ANTI_CHEAT_VIOLATION_THRESHOLD, 'spammer must exceed 20 violations');
  assert.equal(isAccountFlaggedAntiCheat('uid_spammer'), true, 'spammer account must be flagged');
  assert.ok(getFlaggedAntiCheatAccounts(10).some((f) => f.uid === 'uid_spammer'));
});

test('P0-2: attacking from 30m away deals 0 damage and records range_exceeded', () => {
  clearAntiCheatStateForTest();
  const state = createActorAntiCheatState(0, 0, 0);

  const atk = validateAndPriceAttack({
    state,
    fighterId: 'zoro',
    formIndex: 0,
    moveName: 'light_attack',
    attackerPos: { x: 0, z: 0 },
    targetPos: { x: 30, z: 0 },
    targetUid: 'uid_target',
    uid: 'uid_range_hacker',
    roomCode: 'R_RANGE',
    mode: 'RANKED_1V1',
    nowMs: 20_000,
  });

  assert.equal(atk.accepted, false);
  assert.equal(atk.damage, 0);
  assert.equal(atk.reason, 'range_exceeded');
  assert.equal(state.violationCounts.range_exceeded, 1);

  // Even a skill with ~15m range cannot hit from 30m away
  const skillAtk = validateAndPriceAttack({
    state,
    fighterId: 'luffy',
    formIndex: 1,
    moveName: 'W_U',
    skillId: 'W_U',
    attackerPos: { x: 0, z: 0 },
    targetPos: { x: 30, z: 0 },
    targetUid: 'uid_target',
    uid: 'uid_range_hacker',
    roomCode: 'R_RANGE',
    mode: 'RANKED_1V1',
    nowMs: 25_000,
  });
  assert.equal(skillAtk.accepted, false);
  assert.equal(skillAtk.damage, 0);
  assert.equal(skillAtk.reason, 'range_exceeded');
});

test('P0-2: speed-hack teleport is rejected and pulled back to maxSpeed * 1.25', () => {
  clearAntiCheatStateForTest();
  const state = createActorAntiCheatState(0, 0, 0);

  // Seed initial valid position
  const init = validatePvpMove({
    state,
    fighterId: 'luffy',
    formIndex: 0,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    combatState: 'idle',
    uid: 'uid_speeder',
    roomCode: 'R_SPD',
    mode: 'RANKED_1V1',
    nowMs: 1_000,
  });
  assert.equal(init.accepted, true);

  // Attempt illegal 30m jump in 100ms while running
  const jump = validatePvpMove({
    state,
    fighterId: 'luffy',
    formIndex: 0,
    rawX: 30,
    rawY: 0,
    rawZ: 0,
    combatState: 'run',
    uid: 'uid_speeder',
    roomCode: 'R_SPD',
    mode: 'RANKED_1V1',
    nowMs: 1_100,
  });

  assert.equal(jump.accepted, false);
  assert.ok(jump.x < 5, `pulled back X must be small, got ${jump.x}`);
  assert.equal(state.violationCounts.speed_hack, 1);
});

test('P0-2: legitimate light combo pacing passes cleanly with authoritative damage', () => {
  clearAntiCheatStateForTest();
  const state = createActorAntiCheatState(0, 0, 0);
  const spec = lookupAuthoritativeMove('luffy', 0, 'light_attack');
  assert.ok(spec.damage > 0 && spec.damage <= 120);

  let hits = 0;
  for (let i = 0; i < 4; i++) {
    const nowMs = 5_000 + i * 250; // 4 hits/sec -> completely legal
    const res = validateAndPriceAttack({
      state,
      fighterId: 'luffy',
      formIndex: 0,
      moveName: 'light_attack',
      attackerPos: { x: 0, z: 0 },
      targetPos: { x: 2.5, z: 0 },
      targetUid: 'uid_enemy',
      uid: 'uid_legit',
      roomCode: 'R_OK',
      mode: 'RANKED_1V1',
      nowMs,
    });
    if (res.accepted) hits++;
  }
  assert.equal(hits, 4);
  assert.equal(state.violations, 0);
  assert.equal(isAccountFlaggedAntiCheat('uid_legit'), false);
});

test('P0-2: rooms.ts never reads client msg.attackEvent.damage', () => {
  const roomsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/server/rooms.ts'),
    'utf8'
  );
  const codeOnly = roomsSrc
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  assert.ok(
    !codeOnly.includes('msg.attackEvent.damage'),
    'rooms.ts must completely ignore client-supplied msg.attackEvent.damage'
  );
  assert.ok(codeOnly.includes('validateAndPriceAttack('), 'must call validateAndPriceAttack');
  assert.ok(codeOnly.includes('!room.rankedInvalidated'), 'must void ranked rewards when flagged');
});

test('honest ~30 Hz sender with jitter bursts is never throttled or flagged', () => {
  const state = createActorAntiCheatState(0, 0, 0);
  const meta = { uid: 'uid_honest_jitter', roomCode: 'R_JIT', mode: 'RANKED_3V3' };
  let dropped = 0;
  let t = 50_000;
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 30 * 40; i++) {
    // 33 ms cadence with +-12 ms jitter; every second a 180 ms stall whose 6 packets land together.
    const k = i % 30;
    t += k === 0 ? 180 : k <= 5 ? 0.5 : 33 + (rnd() - 0.5) * 24;
    if (!checkCombatInputRateLimit(state, { ...meta, nowMs: Math.round(t) }).allowed) dropped++;
  }
  assert.equal(dropped, 0);
  assert.equal(state.flaggedInMatch, false);
});
