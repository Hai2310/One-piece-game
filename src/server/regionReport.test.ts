import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import type { ActiveRoom } from './rooms.ts';
import { reserveMatch, type Score } from './regionMatches.ts';

/** Plays one match on a made-up region node that answers with these score lines. */
async function settleWith(extra: (i: number) => Record<string, unknown>): Promise<Score[]> {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await new Promise((r) => wss.once('listening', r));
  const { port } = wss.address() as { port: number };
  const uids = Array.from({ length: 10 }, (_, i) => `u${i}`);
  const teamOf = (i: number) => (i < 5 ? 1 : 2);
  wss.on('connection', (ws) => ws.on('message', (raw) => {
    const body = JSON.parse(String(raw));
    if (body.type === 'reserve') ws.send(JSON.stringify({ type: 'ready', matchId: 'm1' }));
    if (body.type === 'start') ws.send(JSON.stringify({
      type: 'result', matchId: 'm1', winner: 2,
      scores: uids.map((uid, i) => ({
        uid, team: teamOf(i), kills: 1, deaths: 1, assists: 1, towerDamage: 0, heroDamage: 10, gold: 300, abandoned: false, damage: 10, maxCombo: 1, ...extra(i),
      })),
    }));
  }));
  const room = { matchId: 'm1', roomCode: 'RGN', participantByUid: new Map(uids.map((uid, i) => [uid, { uid, team: teamOf(i) }])) } as unknown as ActiveRoom;
  try {
    return await new Promise<Score[]>((resolve, reject) => {
      reserveMatch({ region: 'test', url: `ws://127.0.0.1:${port}/ws`, key: 'k'.repeat(32) }, room, {}, {
        deliver() {}, started() {},
        fallback: () => reject(new Error('fallback')),
        interrupted: () => reject(new Error('interrupted')),
        settle: (winner, scores) => { assert.equal(winner, 2); resolve(scores); },
      });
    });
  } finally {
    wss.close();
    for (const c of wss.clients) c.terminate();
  }
}

test('a region node of an older version may leave the new columns out', async () => {
  const scores = await settleWith(() => ({}));
  assert.equal(scores.length, 10);
  assert.equal(scores[0].damageTaken, undefined);
  assert.deepEqual(scores[0].items, []);
});

test('columns for the table come through, and broken ones are dropped instead of the match', async () => {
  const scores = await settleWith((i) => i === 0
    ? { damageTaken: 5200, cs: 88, level: 14, formIndex: 1, items: ['a', 7, 'b'] }
    : { damageTaken: 'many', cs: -4, level: null, items: 'x' });
  assert.deepEqual([scores[0].damageTaken, scores[0].cs, scores[0].level, scores[0].formIndex], [5200, 88, 14, 1]);
  assert.deepEqual(scores[0].items, ['a', 'b']);
  assert.ok(!('damageTaken' in scores[1]) && !('cs' in scores[1]) && !('level' in scores[1]));
  assert.deepEqual(scores[1].items, []);
});
