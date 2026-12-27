import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-match-return-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;
process.env.MOBA_ROOM_FILL_SECONDS = '1';

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { hashPassword, issueSessionToken } = await import('./auth.ts');
const { MobaMatchSimulation } = await import('./mobaSimulation.ts');

type Packet = Record<string, any>;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function newPlayer(name: string): Promise<string> {
  const uid = `back_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    const email = `${uid}@test.local`;
    const u = liveOpsStore.createNewUser({ uid, username: name, email, passwordHash: hash, passwordSalt: salt, isGuest: false, ipHash: 'test_ip' });
    u.ownedFighters = ['luffy', 'zoro'];
    db.users[uid] = u;
    db.emailIndex[email] = uid;
    liveOpsStore.indexUser(u);
  });
  return uid;
}

/** One page of the player: a new one is what a reload or a broken line leaves behind. */
async function openPage(port: number, uid: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const packets: Packet[] = [];
  ws.on('message', (raw) => {
    try { packets.push(JSON.parse(String(raw))); } catch { packets.push({ type: 'binary' }); }
  });
  await new Promise<void>((resolve, reject) => { ws.once('open', () => resolve()); ws.once('error', reject); });
  const waitFor = async (pred: (p: Packet) => boolean, ms = 6000): Promise<Packet> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const hit = packets.find(pred);
      if (hit) return hit;
      await pause(20);
    }
    throw new Error(`timeout; last: ${packets.slice(-6).map((p) => `${p.type}:${p.draftStage ?? p.message ?? ''}`)}`);
  };
  const send = (p: Packet) => ws.send(JSON.stringify(p));
  send({ type: 'auth', token: issueSessionToken(uid) });
  await waitFor((p) => p.type === 'auth_ok');
  return { packets, send, waitFor, close: () => ws.close() };
}

test('a broken line or a left match in the 5v5 leads back into it, and the end brings the table of both teams', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server, undefined, 1000);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  let sim: InstanceType<typeof MobaMatchSimulation> | undefined;
  const tick = MobaMatchSimulation.prototype.tick;
  MobaMatchSimulation.prototype.tick = function (...args) { sim = this; return tick.apply(this, args); };
  const uid = await newPlayer('Quay Lai');
  let page = await openPage(addr.port, uid);
  try {
    page.send({ type: 'match_return' });
    await page.waitFor((p) => p.type === 'match_over');

    page.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    await page.waitFor((p) => p.type === 'private_room_ready');
    page.send({ type: 'start_private_room_match', autoFill: true });
    const draft = await page.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'MAP_RPS');

    // 1. The page is reloaded while the teams are still choosing.
    page.close();
    await pause(150);
    page = await openPage(addr.port, uid);
    const again = await page.waitFor((p) => p.type === 'draft_state');
    assert.equal(again.roomCode, draft.roomCode);
    const seat = again.players.find((p: Packet) => p.profile.uid === uid);
    assert.ok(seat && !seat.profile.isBot, 'the seat is still the player’s');

    const done = new Set<string>();
    const once = (key: string, packet: Packet) => { if (!done.has(key)) { done.add(key); page.send(packet); } };
    const slotOf = (d: Packet, slot: number) => d.players.find((p: Packet) => p.slot === slot).fighterId as string;
    const end = Date.now() + 45_000;
    while (!page.packets.some((p) => p.type === 'match_start') && Date.now() < end) {
      const d = page.packets.filter((p) => p.type === 'draft_state').at(-1)!;
      if (d.draftStage === 'MAP_RPS' && !d.mapDuel.revealing) once(`throw${d.mapDuel.round}`, { type: 'draft_rps', hand: 'PAPER' });
      if (d.draftStage === 'MAP_PICK' && d.mapDuel.winnerTeam === 1) once('map', { type: 'draft_map_pick', mapTheme: 'wano_onigashima' });
      if (d.activeTurnIndex === 0) once('ban', { type: 'draft_ban', fighterId: slotOf(d, 6) });
      if (d.activeTurnIndex === 2) once('pick', { type: 'draft_select', fighterId: 'luffy', locked: true });
      await pause(40);
    }
    const start = await page.waitFor((p) => p.type === 'match_start', 100);
    assert.equal(start.roomCode, draft.roomCode);
    await page.waitFor((p) => p.type === 'binary' || p.type === 'moba_snapshot' || p.type === 'moba_state');
    assert.ok(sim, 'the match runs');

    // 2. Out through the menu, and back on the player's own wish.
    page.send({ type: 'room_leave' });
    await pause(200);
    assert.equal(sim!.getHero(uid)!.disconnected, true, 'somebody else plays the hero meanwhile');
    page.packets.length = 0;
    page.send({ type: 'match_return' });
    assert.equal((await page.waitFor((p) => p.type === 'match_start')).roomCode, draft.roomCode);
    assert.equal(sim!.getHero(uid)!.disconnected, false);

    // 3. The line breaks in the middle of the fight.
    page.close();
    await pause(150);
    assert.equal(sim!.getHero(uid)!.disconnected, true);
    page = await openPage(addr.port, uid);
    assert.equal((await page.waitFor((p) => p.type === 'match_start')).roomCode, draft.roomCode);
    assert.equal(sim!.getHero(uid)!.disconnected, false);
    assert.equal(sim!.getHero(uid)!.abandoned, false);

    // 4. The end: one table for both teams.
    sim!.elapsedSec = 900;
    Object.assign(sim!.getHero(uid)!, { kills: 4, deaths: 1, assists: 2, damageTaken: 777, cs: 31 });
    page.send({ type: 'moba_surrender_vote', vote: 'yes' });
    const { settlement } = await page.waitFor((p) => p.type === 'match_settled');
    const { report } = settlement;
    assert.equal(report.lines.length, 10);
    assert.equal(report.winner, 2);
    assert.equal(report.lines.find((l: Packet) => l.uid === report.mvpUid).team, 2);
    const own = report.lines.find((l: Packet) => l.uid === uid);
    assert.deepEqual([own.kills, own.deaths, own.assists, own.taken, own.cs, own.isBot, own.name], [4, 1, 2, 777, 31, false, 'Quay Lai']);
    assert.equal(report.lines.filter((l: Packet) => l.isBot).length, 9);

    page.packets.length = 0;
    page.send({ type: 'match_return' });
    await page.waitFor((p) => p.type === 'match_over');
  } finally {
    MobaMatchSimulation.prototype.tick = tick;
    page.close();
    wss.close();
    server.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
