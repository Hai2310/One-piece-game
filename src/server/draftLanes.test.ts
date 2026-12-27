import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { DRAFT_LANES } from '../../shared/draftLanes.ts';

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-draft-lanes-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;
process.env.MOBA_ROOM_FILL_SECONDS = '1';

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { hashPassword, issueSessionToken } = await import('./auth.ts');

type Packet = Record<string, any>;

async function connect(port: number, name: string, pets: string[]) {
  const uid = `lane_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    const email = `${uid}@test.local`;
    const u = liveOpsStore.createNewUser({
      uid, username: name, email, passwordHash: hash, passwordSalt: salt, isGuest: false, ipHash: 'test_ip',
    });
    u.ownedFighters = ['luffy', 'zoro'];
    u.ownedPets = pets as typeof u.ownedPets;
    db.users[uid] = u;
    db.emailIndex[email] = uid;
    liveOpsStore.indexUser(u);
  });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const packets: Packet[] = [];
  ws.on('message', (raw) => {
    try { packets.push(JSON.parse(String(raw))); } catch { /* binary frame */ }
  });
  await new Promise<void>((resolve, reject) => { ws.once('open', () => resolve()); ws.once('error', reject); });
  const waitFor = async (pred: (p: Packet) => boolean, ms = 6000): Promise<Packet> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const hit = packets.find(pred);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`timeout; last: ${packets.slice(-6).map((p) => `${p.type}:${p.draftStage ?? p.message ?? ''}`)}`);
  };
  const send = (p: Packet) => ws.send(JSON.stringify(p));
  send({ type: 'auth', token: issueSessionToken(uid) });
  await waitFor((p) => p.type === 'auth_ok');
  return { uid, packets, send, waitFor, close: () => ws.close() };
}

test('people pick their lane, spell and pet in the 5v5 draft and bots take what is left', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const a = await connect(addr.port, 'LaneA', ['pet_chopper_mini']);
  const b = await connect(addr.port, 'LaneB', []);
  try {
    a.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    const ready = await a.waitFor((p) => p.type === 'private_room_ready');
    b.send({ type: 'room_join_private', roomCode: ready.roomCode, fighterId: 'zoro' });
    await b.waitFor((p) => p.type === 'private_room_ready');
    a.send({ type: 'start_private_room_match', autoFill: true });

    const seatOf = (d: Packet, uid: string) => d.players.find((p: Packet) => p.profile.uid === uid);
    const lanesOf = (d: Packet, team: number) => d.players.filter((p: Packet) => p.team === team).map((p: Packet) => p.lane);
    const all = DRAFT_LANES.map((l) => l.id).sort();
    const open = await a.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'MAP_RPS');
    const team = seatOf(open, a.uid).team;
    assert.equal(seatOf(open, b.uid).team, team, 'the party stays together');
    assert.deepEqual(lanesOf(open, team).sort(), all, 'every lane is filled from the first second');
    assert.ok(!seatOf(open, a.uid).laneSet, 'nobody has chosen yet');

    a.send({ type: 'draft_setup', lane: 'jungle', spellId: 'smite', petId: 'pet_chopper_mini' });
    const first = await b.waitFor((p) => p.type === 'draft_state' && seatOf(p, a.uid).laneSet);
    assert.equal(seatOf(first, a.uid).lane, 'jungle');
    assert.equal(seatOf(first, a.uid).spellId, 'smite');
    assert.deepEqual(lanesOf(first, team).sort(), all, 'a bot moved over');

    // The same lane again is refused, another one is fine; a pet nobody owns and an unknown spell are ignored.
    b.send({ type: 'draft_setup', lane: 'jungle' });
    await b.waitFor((p) => p.type === 'error_notice' && String(p.message).includes('LaneA'));
    b.send({ type: 'draft_setup', lane: 'roam', spellId: 'not_a_spell', petId: 'pet_chopper_mini' });
    const second = await a.waitFor((p) => p.type === 'draft_state' && seatOf(p, b.uid).laneSet);
    assert.equal(seatOf(second, b.uid).lane, 'roam');
    assert.notEqual(seatOf(second, b.uid).spellId, 'not_a_spell');
    assert.ok(!seatOf(second, b.uid).petId);
    assert.deepEqual(lanesOf(second, team).sort(), all);

    // Taking the choice back frees the lane.
    a.send({ type: 'draft_setup', lane: null });
    await b.waitFor((p) => p.type === 'draft_state' && seatOf(p, b.uid).laneSet && !seatOf(p, a.uid).laneSet);
    b.send({ type: 'draft_setup', lane: 'jungle' });
    const third = await a.waitFor((p) => p.type === 'draft_state' && seatOf(p, b.uid).lane === 'jungle' && seatOf(p, b.uid).laneSet);
    assert.deepEqual(lanesOf(third, team).sort(), all);
  } finally {
    a.close();
    b.close();
    wss.close();
    server.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
