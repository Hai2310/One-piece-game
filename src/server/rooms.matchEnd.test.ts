import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearSuspiciousReportsForTest,
  evaluateMatchReportHint,
  getRecentSuspiciousReports,
  resolveAuthoritativeWinner,
  type AuthoritativeRoomLike,
} from './matchAuthority.ts';

function makeMock1v1Room(overrides?: Partial<AuthoritativeRoomLike>): AuthoritativeRoomLike {
  return {
    roomCode: 'TEST1V1',
    mode: 'RANKED_1V1',
    phase: 'ACTIVE',
    startedAtMs: 10_000,
    participants: [
      {
        uid: 'uid_alice',
        team: 1,
        actor: { hp: 1200, maxHp: 1200, damageDealt: 0 },
      },
      {
        uid: 'uid_bob',
        team: 2,
        actor: { hp: 1200, maxHp: 1200, damageDealt: 0 },
      },
    ],
    ...overrides,
  };
}

test('P0-1: forged match_report_complete at full HP is ignored and logs suspicious_report', () => {
  clearSuspiciousReportsForTest();
  const room = makeMock1v1Room();

  // Attacker sends winnerSlot=1 and forged p1Damage=50000 while both are full HP
  const verdict = evaluateMatchReportHint({
    room,
    reporterUid: 'uid_alice',
    reporterTeam: 1,
    reporterServerDamage: room.participants[0].actor.damageDealt,
    claimedWinnerSlot: 1,
    claimedP1Damage: 50_000,
    nowMs: 25_000,
  });

  assert.equal(verdict.shouldConclude, false);
  assert.equal(verdict.winningTeam, null);
  assert.equal(verdict.suspicious, true);
  assert.equal(room.phase, 'ACTIVE');
  assert.equal(room.participants[0].actor.damageDealt, 0);

  const reports = getRecentSuspiciousReports(10);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].type, 'suspicious_report');
  assert.equal(reports[0].uid, 'uid_alice');
  assert.equal(reports[0].reason, 'premature_match_report');
  assert.equal(reports[0].claimedDamage, 50_000);
  assert.equal(reports[0].serverDamageDealt, 0);
});

test('P0-1: 1v1 match concludes with authoritative winner ONLY after server HP hits 0', () => {
  clearSuspiciousReportsForTest();
  const room = makeMock1v1Room();

  // Reduce Team 2 to 1 HP -> still not ended
  room.participants[1].actor.hp = 1;
  room.participants[0].actor.damageDealt = 1199;
  assert.equal(resolveAuthoritativeWinner(room, 30_000), null);

  // Reduce Team 2 to 0 HP on server -> Team 1 wins!
  room.participants[1].actor.hp = 0;
  room.participants[0].actor.damageDealt = 1200;
  assert.equal(resolveAuthoritativeWinner(room, 31_000), 1);

  // Even if loser (Team 2) sends forged winnerSlot=1 claiming THEY won, server crowns Team 1!
  const loserForge = evaluateMatchReportHint({
    room,
    reporterUid: 'uid_bob',
    reporterTeam: 2,
    reporterServerDamage: 0,
    claimedWinnerSlot: 1,
    claimedP1Damage: 50_000,
    nowMs: 31_500,
  });
  assert.equal(loserForge.shouldConclude, true);
  assert.equal(loserForge.winningTeam, 1);
  assert.equal(loserForge.suspicious, true);
  const reports = getRecentSuspiciousReports(5);
  assert.equal(reports.at(-1)?.reason, 'winner_mismatch');
  assert.equal(reports.at(-1)?.uid, 'uid_bob');
});

test('P0-1: 3-hero Relay requires ALL 3 opposing heroes KO before concluding', () => {
  const room = makeMock1v1Room({
    mode: 'RANKED_1V1_TEAM_RELAY',
    relayState: {
      members: [
        { slot: 1, team: 1, uid: 'a1', username: 'A1', fighterId: 'luffy', skinId: 'skin_default', hp: 1000, maxHp: 1000, rage: 0, alive: true, isBot: false },
        { slot: 2, team: 1, uid: 'a2', username: 'A2', fighterId: 'zoro', skinId: 'skin_default', hp: 1000, maxHp: 1000, rage: 0, alive: true, isBot: false },
        { slot: 3, team: 1, uid: 'a3', username: 'A3', fighterId: 'sanji', skinId: 'skin_default', hp: 1000, maxHp: 1000, rage: 0, alive: true, isBot: false },
        { slot: 4, team: 2, uid: 'b1', username: 'B1', fighterId: 'kaido', skinId: 'skin_default', hp: 0, maxHp: 1200, rage: 0, alive: false, isBot: false },
        { slot: 5, team: 2, uid: 'b2', username: 'B2', fighterId: 'law_surgeon', skinId: 'skin_default', hp: 0, maxHp: 1000, rage: 0, alive: false, isBot: false },
        { slot: 6, team: 2, uid: 'b3', username: 'B3', fighterId: 'ace_flame', skinId: 'skin_default', hp: 450, maxHp: 1000, rage: 0, alive: true, isBot: false },
      ],
    },
  });

  assert.equal(resolveAuthoritativeWinner(room, 40_000), null);

  room.relayState!.members[5].hp = 0;
  room.relayState!.members[5].alive = false;
  assert.equal(resolveAuthoritativeWinner(room, 41_000), 1);
});

test('P0-1: timed match picks team with higher total remaining HP % on timeout', () => {
  const room = makeMock1v1Room({
    startedAtMs: 0,
    matchDurationSec: 180,
    participants: [
      { uid: 'a', team: 1, actor: { hp: 600, maxHp: 1200, damageDealt: 300 } }, // 50%
      { uid: 'b', team: 2, actor: { hp: 700, maxHp: 1000, damageDealt: 600 } }, // 70%
    ],
  });

  // Before timeout: still active
  assert.equal(resolveAuthoritativeWinner(room, 179_000), null);
  // At timeout: Team 2 (70% HP) wins over Team 1 (50% HP)
  assert.equal(resolveAuthoritativeWinner(room, 180_000), 2);
});

test('P0-1: rooms.ts match_report_complete uses evaluateMatchReportHint and ignores client p1Damage', () => {
  const roomsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/server/rooms.ts'),
    'utf8'
  );
  const startIdx = roomsSrc.indexOf("if (msg.type === 'match_report_complete'");
  assert.ok(startIdx !== -1, 'match_report_complete handler must exist');
  const handlerBlock = roomsSrc.slice(startIdx, startIdx + 1200);
  assert.ok(handlerBlock.includes('evaluateMatchReportHint('), 'must delegate to evaluateMatchReportHint');
  assert.ok(!handlerBlock.includes('p.actor.damageDealt ='), 'must NOT overwrite damageDealt with client p1Damage');
  assert.ok(!handlerBlock.includes('50_000'), 'must NOT accept 50_000 client-reported damage');
});
