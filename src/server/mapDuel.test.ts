import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog.ts';
import { judgeRps, pickTeamCaptain, RPS_THROWS } from '../../shared/mapDuel.ts';

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-map-duel-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;
process.env.MOBA_ROOM_FILL_SECONDS = '1';

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { hashPassword, issueSessionToken } = await import('./auth.ts');

type Packet = Record<string, any>;

async function connect(port: number, name: string) {
  const uid = `duel_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    const email = `${uid}@test.local`;
    const u = liveOpsStore.createNewUser({
      uid, username: name, email, passwordHash: hash, passwordSalt: salt, isGuest: false, ipHash: 'test_ip',
    });
    u.ownedFighters = ['luffy', 'zoro', 'sanji', 'kaido'];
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
  const send = (p: Packet) => ws.send(JSON.stringify(p));
  const waitFor = async (pred: (p: Packet) => boolean, ms = 6000): Promise<Packet> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const hit = packets.find(pred);
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`timeout; last: ${packets.slice(-6).map((p) => `${p.type}:${p.draftStage ?? p.message ?? ''}`)}`);
  };
  send({ type: 'auth', token: issueSessionToken(uid) });
  await waitFor((p) => p.type === 'auth_ok');
  return { uid, packets, send, waitFor, close: () => ws.close() };
}

test('rock-paper-scissors is fair and the first person in leads the team', () => {
  assert.equal(judgeRps('ROCK', 'SCISSORS'), 1);
  assert.equal(judgeRps('ROCK', 'PAPER'), 2);
  for (const a of RPS_THROWS) {
    const results = RPS_THROWS.map((b) => judgeRps(a, b)).sort();
    assert.deepEqual(results, [0, 1, 2]);
  }
  const members = [
    { uid: 'bot', team: 1 as const, slot: 1, isBot: true },
    { uid: 'early', team: 1 as const, slot: 2, isBot: false },
    { uid: 'host', team: 1 as const, slot: 3, isBot: false },
    { uid: 'bot2', team: 2 as const, slot: 6, isBot: true },
  ];
  assert.equal(pickTeamCaptain(members, 1, 'host'), 'host');
  assert.equal(pickTeamCaptain(members, 1, 'gone'), 'early');
  assert.equal(pickTeamCaptain(members, 2, 'host'), 'bot2');
});

test('two queued 5v5 rooms meet, captains duel, and everyone gets the winner\'s map', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server, undefined, 1000);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const clients: Awaited<ReturnType<typeof connect>>[] = [];
  try {
    const a = await connect(addr.port, 'DuelA');
    const mate = await connect(addr.port, 'DuelMate');
    const b = await connect(addr.port, 'DuelB');
    clients.push(a, mate, b);
    a.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    const ready = await a.waitFor((p) => p.type === 'private_room_ready');
    mate.send({ type: 'room_join_private', roomCode: ready.roomCode, fighterId: 'sanji' });
    await mate.waitFor((p) => p.type === 'private_room_ready');
    b.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'zoro' });
    await b.waitFor((p) => p.type === 'private_room_ready');
    // The room that queues first gets the seats of team 1; the shared turn checked below needs the party there.
    a.send({ type: 'start_private_room_match', autoFill: true });
    await a.waitFor((p) => p.type === 'private_room_ready' && p.isQueuing);
    b.send({ type: 'start_private_room_match', autoFill: true });

    const draft = await b.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'MAP_RPS');
    assert.equal(draft.players.length, 10);
    const teamOf = (uid: string) => draft.players.find((p: Packet) => p.profile.uid === uid)?.team;
    assert.equal(teamOf(a.uid), teamOf(mate.uid), 'a party is never split');
    assert.notEqual(teamOf(a.uid), teamOf(b.uid));
    const aTeam = teamOf(a.uid) as 1 | 2;
    assert.equal(draft.mapDuel[`captain${aTeam}Uid`], a.uid);
    assert.equal(draft.mapDuel[`captain${3 - aTeam}Uid`], b.uid);

    mate.send({ type: 'draft_rps', hand: 'ROCK' });
    await mate.waitFor((p) => p.type === 'error_notice');

    a.send({ type: 'draft_rps', hand: 'ROCK' });
    const half = await b.waitFor((p) => p.type === 'draft_state' && p.mapDuel?.[`ready${aTeam}`]);
    assert.equal(half.mapDuel.lastRound, null);
    assert.ok(!JSON.stringify(half.mapDuel).includes('ROCK'), 'the first throw stays secret');
    b.send({ type: 'draft_rps', hand: 'SCISSORS' });
    const pick = await a.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'MAP_PICK');
    assert.equal(pick.mapDuel.winnerTeam, aTeam);

    b.send({ type: 'draft_map_pick', mapTheme: 'marineford_bay' });
    a.send({ type: 'draft_map_pick', mapTheme: 'not_a_map' });
    a.send({ type: 'draft_map_pick', mapTheme: 'wano_onigashima' });
    for (const c of clients) {
      const ban = await c.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'BAN_PICK');
      assert.equal(ban.mobaMapTheme, 'wano_onigashima');
    }

    // Hero picking: whoever sits in the seats of a turn acts. Bots wait for their turn, then never hold people up.
    const people = [[a, 'luffy'], [mate, 'sanji'], [b, 'zoro']] as const;
    const turn = (n: number, ms?: number) =>
      a.waitFor((p) => p.type === 'draft_state' && p.activeTurnIndex === n, ms);
    const inTurn = (d: Packet) =>
      people.filter(([c]) => d.players.some((p: Packet) => p.profile.uid === c.uid && d.activeTurnSlots.includes(p.slot)));
    let mixed = 0;
    for (let n = 0; n < 5; n++) {
      const d = await turn(n);
      if (n < 2) {
        inTurn(d)[0][0].send({ type: 'draft_ban', fighterId: ['enel_god', 'katakuri_mochi'][n] });
        continue;
      }
      const own = d.players.filter((p: Packet) => d.activeTurnSlots.includes(p.slot));
      assert.ok(own.every((p: Packet) => !p.locked), 'nobody is locked before the own turn');
      const acting = inTurn(d);
      if (acting.length > 0 && own.some((p: Packet) => p.profile.isBot)) mixed++;
      for (const [c, hero] of acting) c.send({ type: 'draft_select', fighterId: hero, locked: true });
      const after = await turn(n + 1, 2_500);
      for (const p of own) assert.ok(after.players.find((q: Packet) => q.slot === p.slot).locked);
    }
    assert.ok(mixed > 0, 'a person and a bot shared a turn');
  } finally {
    for (const c of clients) c.close();
    wss.close();
    server.close();
  }
});

test('a lone captain in a 5v5 room gets bots and a bot captain to play against', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server, undefined, 1000);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const solo = await connect(addr.port, 'DuelSolo');
  try {
    solo.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    await solo.waitFor((p) => p.type === 'private_room_ready');
    solo.send({ type: 'start_private_room_match', autoFill: true });
    const draft = await solo.waitFor((p) => p.type === 'draft_state' && p.draftStage === 'MAP_RPS');
    assert.equal(draft.players.filter((p: Packet) => p.profile.isBot).length, 9);
    const names = draft.players.map((p: Packet) => p.fighterId.split('_')[0]);
    assert.equal(new Set(names).size, 10, `ten different characters: ${names}`);
    assert.equal(draft.mapDuel.captain1Uid, solo.uid);
    solo.send({ type: 'draft_rps', hand: 'PAPER' });
    const shown = await solo.waitFor((p) => p.type === 'draft_state' && p.mapDuel?.lastRound);
    assert.equal(shown.mapDuel.lastRound.team1, 'PAPER');
    assert.equal(shown.mapDuel.revealing, true);

    // Play it out: ban what the rival captain wanted, take what a bot on the own team wanted.
    await liveOpsStore.runAtomic((db) => { db.users[solo.uid].ownedFighters = [...ALL_FIGHTER_IDS]; });
    const seat = (d: Packet, slot: number) => d.players.find((p: Packet) => p.slot === slot).fighterId as string;
    const done = new Set<string>(['throw1']);
    const once = (key: string, packet: Packet) => { if (!done.has(key)) { done.add(key); solo.send(packet); } };
    let banned = '';
    let mine = '';
    const end = Date.now() + 45_000;
    while (!solo.packets.some((p) => p.type === 'match_start') && Date.now() < end) {
      const d = solo.packets.filter((p) => p.type === 'draft_state').at(-1)!;
      if (d.draftStage === 'MAP_RPS' && !d.mapDuel.revealing) once(`throw${d.mapDuel.round}`, { type: 'draft_rps', hand: 'PAPER' });
      if (d.draftStage === 'MAP_PICK' && d.mapDuel.winnerTeam === 1) once('map', { type: 'draft_map_pick', mapTheme: 'wano_onigashima' });
      if (d.activeTurnIndex === 0) once('ban', { type: 'draft_ban', fighterId: (banned = seat(d, 6)) });
      if (d.activeTurnIndex === 2) once('pick', { type: 'draft_select', fighterId: (mine = seat(d, 2)), locked: true });
      await new Promise((r) => setTimeout(r, 40));
    }
    const start = await solo.waitFor((p) => p.type === 'match_start', 100);
    for (const team of [1, 2]) {
      const heroes = start.players.filter((p: Packet) => p.team === team).map((p: Packet) => p.fighterId);
      assert.equal(heroes.length, 5);
      assert.equal(new Set(heroes).size, 5, `no hero twice in team ${team}: ${heroes}`);
      assert.ok(!heroes.includes(banned), `${banned} was banned: ${heroes}`);
    }
    assert.equal(seat(start, 1), mine);
  } finally {
    solo.close();
    wss.close();
    server.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
