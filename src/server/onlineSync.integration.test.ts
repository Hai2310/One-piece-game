import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

// Isolate integration test persistence completely from production `.data/`
const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-online-sync-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { hashPassword, issueSessionToken } = await import('./auth.ts');
const { clearAntiCheatStateForTest, isAccountFlaggedAntiCheat } = await import('./combatValidator.ts');

interface TestClient {
  uid: string;
  token: string;
  ws: WebSocket;
  packets: Array<Record<string, unknown>>;
  send: (pkt: Record<string, unknown>) => void;
  waitFor: <T extends Record<string, unknown> = Record<string, unknown>>(
    pred: (p: Record<string, unknown>) => boolean,
    timeoutMs?: number
  ) => Promise<T>;
  close: () => void;
}

async function createAuthedClient(port: number, username: string): Promise<TestClient> {
  const uid = `pir_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    const email = `${uid}@test.local`;
    const u = liveOpsStore.createNewUser({
      uid,
      username,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      isGuest: false,
      ipHash: 'test_ip',
    });
    u.ownedFighters = ['luffy', 'zoro', 'sanji', 'kaido', 'nami_storm', 'law_surgeon', 'garp_fist'];
    db.users[uid] = u;
    db.emailIndex[email] = uid;
    liveOpsStore.indexUser(u);
  });
  const token = issueSessionToken(uid);

  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const packets: Array<Record<string, unknown>> = [];
  const waiters: Array<{
    pred: (p: Record<string, unknown>) => boolean;
    resolve: (p: Record<string, unknown>) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });

  ws.on('message', (raw) => {
    try {
      const parsed = JSON.parse(String(raw)) as Record<string, unknown>;
      packets.push(parsed);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].pred(parsed)) {
          const w = waiters.splice(i, 1)[0];
          clearTimeout(w.timer);
          w.resolve(parsed);
        }
      }
    } catch {
      // ignore non-json
    }
  });

  const send = (pkt: Record<string, unknown>) => {
    ws.send(JSON.stringify(pkt));
  };

  const waitFor = <T extends Record<string, unknown> = Record<string, unknown>>(
    pred: (p: Record<string, unknown>) => boolean,
    timeoutMs = 5_000
  ): Promise<T> => {
    const existing = packets.find(pred);
    if (existing) return Promise.resolve(existing as T);
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) waiters.splice(idx, 1);
        reject(
          new Error(
            `Timed out waiting for packet (${timeoutMs}ms). Received types: ${packets
              .slice(-12)
              .map((p) => `${String(p.type)}(${String(p.draftStage ?? p.message ?? '')})`)
              .join(', ')}`
          )
        );
      }, timeoutMs);
      waiters.push({
        pred,
        resolve: (p) => resolve(p as T),
        reject,
        timer,
      });
    });
  };

  send({ type: 'auth', token });
  await waitFor((p) => p.type === 'auth_ok');

  return {
    uid,
    token,
    ws,
    packets,
    send,
    waitFor,
    close: () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
    },
  };
}

async function advanceThroughDraft(clients: TestClient[], picks = ['luffy', 'zoro', 'sanji', 'kaido']): Promise<void> {
  const startDeadline = Date.now() + 6_000;
  let sentHero = false;
  const sentShip = new Set<string>();
  while (Date.now() < startDeadline) {
    if (clients.every((c) => c.packets.some((p) => p.type === 'match_start'))) {
      return;
    }
    if (!sentHero && clients.some((c) => c.packets.some((p) => p.type === 'draft_state'))) {
      sentHero = true;
      clients.forEach((c, idx) => {
        c.send({ type: 'draft_select', fighterId: picks[idx % picks.length], locked: true });
      });
    }
    for (const c of clients) {
      if (sentShip.has(c.uid)) continue;
      const shipDraft = c.packets.find(
        (p) => p.type === 'draft_state' && p.draftStage === 'SHIP_DRAFT'
      );
      if (shipDraft) {
        sentShip.add(c.uid);
        c.send({ type: 'room_lock_ship' });
      }
    }
    await new Promise((r) => setTimeout(r, 70));
  }
}

test('Online Sync Integration: 2 humans in RANKED_1V1 see each other, deal authoritative damage, and avoid false anti-cheat flags', async () => {
  clearAntiCheatStateForTest();
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const port = addr.port;

  let c1: TestClient | null = null;
  let c2: TestClient | null = null;

  try {
    c1 = await createAuthedClient(port, `SyncP1_${Date.now().toString(36)}`);
    c2 = await createAuthedClient(port, `SyncP2_${Date.now().toString(36)}`);

    // 1. Host creates private 1v1 room & guest joins by room code
    c1.send({ type: 'room_create_private', mode: 'RANKED_1V1', fighterId: 'luffy' });
    const ready1 = await c1.waitFor((p) => p.type === 'private_room_ready');
    const roomCode = String(ready1.roomCode || '');
    assert.ok(roomCode.length >= 4, 'roomCode must be created');

    c2.send({ type: 'room_join_private', roomCode, fighterId: 'zoro' });
    await c2.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.members) &&
        p.members.length === 2
    );

    // 2. Host starts match; both lock hero & ship -> both receive match_start on opposing teams!
    c1.send({ type: 'start_private_room_match', autoFill: true });
    await advanceThroughDraft([c1, c2]);

    const ms1 = await c1.waitFor((p) => p.type === 'match_start');
    const ms2 = await c2.waitFor((p) => p.type === 'match_start');
    assert.equal(ms1.isBotMatch, false, '2-human room must NOT be flagged isBotMatch');
    assert.equal(ms2.isBotMatch, false);
    const players1 = ms1.players as Array<{ team: number; profile: { uid: string } }>;
    const p1Team = players1.find((p) => p.profile.uid === c1!.uid)?.team;
    const p2Team = players1.find((p) => p.profile.uid === c2!.uid)?.team;
    assert.equal(p1Team, 1);
    assert.equal(p2Team, 2);

    // 3. Stream realistic movement from aligned spawn sides (-5.2 and +5.2) toward center at ~26Hz
    for (let step = 0; step < 10; step++) {
      const x1 = Number((-5.2 + step * 0.42).toFixed(2)); // -5.2 -> -1.42
      const x2 = Number((5.2 - step * 0.42).toFixed(2)); // +5.2 -> +1.42
      c1.send({
        type: 'combat_input',
        seq: step + 1,
        x: x1,
        y: 0,
        z: 0,
        facingYaw: 1.57,
        state: 'move',
        formIndex: 0,
        skillEnergy: 50,
        rage: 20,
      });
      c2.send({
        type: 'combat_input',
        seq: step + 1,
        x: x2,
        y: 0,
        z: 0,
        facingYaw: -1.57,
        state: 'move',
        formIndex: 0,
        skillEnergy: 50,
        rage: 20,
      });
      await new Promise((r) => setTimeout(r, 38));
    }

    // Verify both clients received accurate combat_sync from each other (< 0.8m error)
    const syncsAtC1 = c1.packets.filter(
      (p) => p.type === 'combat_sync' && p.senderUid === c2!.uid
    );
    const syncsAtC2 = c2.packets.filter(
      (p) => p.type === 'combat_sync' && p.senderUid === c1!.uid
    );
    assert.ok(syncsAtC1.length >= 3, `P1 must receive P2 combat_sync packets, got ${syncsAtC1.length}`);
    assert.ok(syncsAtC2.length >= 3, `P2 must receive P1 combat_sync packets, got ${syncsAtC2.length}`);

    const lastFromP2 = syncsAtC1[syncsAtC1.length - 1];
    const lastFromP1 = syncsAtC2[syncsAtC2.length - 1];
    assert.ok(
      Math.abs(Number(lastFromP2.x) - 1.42) < 0.8,
      `P2 synced X should be near +1.42, got ${lastFromP2.x}`
    );
    assert.ok(
      Math.abs(Number(lastFromP1.x) - -1.42) < 0.8,
      `P1 synced X should be near -1.42, got ${lastFromP1.x}`
    );
    assert.equal(isAccountFlaggedAntiCheat(c1.uid), false, 'Legit P1 must not be anti-cheat flagged');
    assert.equal(isAccountFlaggedAntiCheat(c2.uid), false, 'Legit P2 must not be anti-cheat flagged');

    // 4. P1 lands a legitimate attack within range -> P2 receives attackEvent with server damage > 0!
    c1.send({
      type: 'combat_input',
      seq: 20,
      x: -1.2,
      y: 0,
      z: 0,
      facingYaw: 1.57,
      state: 'attack',
      formIndex: 0,
      skillEnergy: 60,
      rage: 35,
      attackEvent: {
        targetUid: c2.uid,
        skillId: 'W_U',
        comboCount: 2,
        moveName: 'Gomu Gomu no Pistol',
      },
    });

    const hitSyncAtC2 = await c2.waitFor(
      (p) =>
        p.type === 'combat_sync' &&
        p.senderUid === c1!.uid &&
        typeof p.attackEvent === 'object' &&
        p.attackEvent !== null &&
        Number((p.attackEvent as { damage?: number }).damage) > 0
    );
    const dmg = Number((hitSyncAtC2.attackEvent as { damage: number }).damage);
    assert.ok(dmg > 0, `Server must compute positive authoritative damage, got ${dmg}`);

    // Authoritative room_snapshot should also reflect P2's reduced HP cleanly
    const snap = await c1.waitFor(
      (p) =>
        p.type === 'room_snapshot' &&
        Array.isArray(p.actors) &&
        p.actors.some(
          (a: { uid?: string; hp?: number; maxHp?: number }) =>
            a.uid === c2!.uid && Number(a.hp) < Number(a.maxHp)
        )
    );
    assert.ok(snap, 'Authoritative room_snapshot must reflect P2 reduced HP');
  } finally {
    c1?.close();
    c2?.close();
    wss.close();
    server.close();
  }
});

test('Online Sync Integration: 2 human teammates in TREASURE_RUSH_2V2 receive each other combat_sync & room_snapshot cleanly', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const port = addr.port;

  let c1: TestClient | null = null;
  let c2: TestClient | null = null;

  try {
    c1 = await createAuthedClient(port, `DuoP1_${Date.now().toString(36)}`);
    c2 = await createAuthedClient(port, `DuoP2_${Date.now().toString(36)}`);

    c1.send({ type: 'room_create_private', mode: 'TREASURE_RUSH_2V2', fighterId: 'luffy' });
    const ready = await c1.waitFor((p) => p.type === 'private_room_ready');
    const roomCode = String(ready.roomCode || '');
    c2.send({ type: 'room_join_private', roomCode, fighterId: 'sanji' });
    await c2.waitFor(
      (p) => p.type === 'private_room_ready' && Array.isArray(p.members) && p.members.length === 2
    );

    c1.send({ type: 'start_private_room_match', autoFill: true, autoFillBots: true });
    await advanceThroughDraft([c1, c2]);

    await c1.waitFor((p) => p.type === 'match_start', 8_000);
    await c2.waitFor((p) => p.type === 'match_start', 8_000);

    for (let step = 0; step < 6; step++) {
      c1.send({
        type: 'combat_input',
        seq: step + 1,
        x: Number((-11 + step * 0.5).toFixed(2)),
        y: 0,
        z: 1.5,
        facingYaw: 1.57,
        state: 'move',
        formIndex: 0,
        skillEnergy: 40,
        rage: 10,
      });
      await new Promise((r) => setTimeout(r, 38));
    }

    const allySyncAtC2 = await c2.waitFor(
      (p) => p.type === 'combat_sync' && p.senderUid === c1!.uid && Math.abs(Number(p.x) - -8.5) < 1.2
    );
    assert.ok(allySyncAtC2, '2v2 human teammate must receive real-time combat_sync from ally');
  } finally {
    c1?.close();
    c2?.close();
    wss.close();
    server.close();
  }
});

test('Ranked 5v5: all ten accept, only captains can ban and banned picks are refused', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server, undefined, 1000);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const clients: TestClient[] = [];
  try {
    for (let i=0;i<10;i++) clients.push(await createAuthedClient(addr.port,'RankFive'+i));
    for (const c of clients) c.send({type:'queue_join',mode:'RANKED_3V3',fighterId:'luffy'});
    await Promise.all(clients.map(async c=>{
      const ready=await c.waitFor(p=>p.type==='match_ready_check' && p.status==='PENDING',5000);
      assert.equal(ready.requiredCount,10);
      c.send({type:'match_ready_check',checkId:ready.checkId,accept:true});
    }));
    const duel=await clients[0].waitFor(p=>p.type==='draft_state',4000);
    assert.equal(duel.draftStage,'MAP_RPS');
    const players=duel.players as Array<{slot:number;profile:{uid:string}}>;
    const seat=(slot:number)=>clients.find(c=>c.uid===players.find(p=>p.slot===slot)?.profile.uid)!;
    seat(1).send({type:'draft_rps',hand:'ROCK'});
    seat(6).send({type:'draft_rps',hand:'PAPER'});
    await seat(6).waitFor(p=>p.type==='draft_state' && p.draftStage==='MAP_PICK',5000);
    seat(6).send({type:'draft_map_pick',mapTheme:'dressrosa_colosseum'});
    const draft=await clients[0].waitFor(p=>p.type==='draft_state' && p.draftStage==='BAN_PICK',5000);
    assert.equal(draft.banPickPhase,'BAN');
    assert.equal(draft.mobaMapTheme,'dressrosa_colosseum');
    seat(2).send({type:'draft_ban',fighterId:'zoro'});
    await seat(2).waitFor(p=>p.type==='error_notice');
    seat(1).send({type:'draft_ban',fighterId:'luffy'});
    await seat(6).waitFor(p=>p.type==='draft_state' && p.activeTurnIndex===1);
    seat(6).send({type:'draft_ban',fighterId:'kaido'});
    const pick=await seat(1).waitFor(p=>p.type==='draft_state' && p.activeTurnIndex===2);
    assert.deepEqual(pick.bannedFighterIds,['luffy','kaido']);
    assert.equal(pick.banPickPhase,'PICK');
    seat(1).send({type:'draft_select',fighterId:'luffy',locked:true});
    await seat(1).waitFor(p=>p.type==='error_notice');
    seat(1).send({type:'draft_select',fighterId:'sanji',locked:true});
    await seat(1).waitFor(p=>p.type==='draft_state' && p.activeTurnIndex===2 &&
      (p.players as {slot:number;fighterId:string;locked:boolean}[]).some(x=>x.slot===1 && x.fighterId==='sanji' && !x.locked));
    seat(1).send({type:'draft_select',fighterId:'zoro',locked:false});
    const next = await seat(6).waitFor(p=>p.type==='draft_state' && p.activeTurnIndex===3);
    assert.ok((next.players as {slot:number;fighterId:string;locked:boolean}[]).some(x=>x.slot===1 && x.fighterId==='zoro' && x.locked));
  } finally {
    for (const c of clients) c.close();
    wss.close();
    server.close();
  }
});

test('Rift: ten clients join, ban, pick and receive the live 5v5 match', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server, undefined, 1000);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const clients: TestClient[] = [];
  try {
    const picks = ['luffy','zoro','sanji','kaido','nami_storm'];
    let roomCode = '';
    for (let i=0; i<10; i++) {
      const c = await createAuthedClient(addr.port, 'Rift'+i);
      clients.push(c);
      c.send({type:i ? 'room_join_private' : 'room_create_private', roomCode,
        mode:'RANKED_3V3', fighterId:picks[i%5]});
      const ready = await c.waitFor(p => p.type === 'private_room_ready', 3000);
      roomCode = String(ready.roomCode);
    }
    clients[0].send({type:'start_private_room_match',autoFill:false,autoFillBots:false});
    const { MOBA_DRAFT_TURNS } = await import('../../shared/mobaRules.ts');
    // Slots 1 and 6 are the captains: team 1 wins the throw and picks the map for all ten players.
    await clients[0].waitFor(p=>p.type==='draft_state' && p.draftStage==='MAP_RPS',3000);
    clients[0].send({type:'draft_rps',hand:'PAPER'});
    clients[5].send({type:'draft_rps',hand:'ROCK'});
    await clients[0].waitFor(p=>p.type==='draft_state' && p.draftStage==='MAP_PICK',5000);
    clients[0].send({type:'draft_map_pick',mapTheme:'egghead_future'});
    await clients[0].waitFor(p=>p.type==='draft_state' && p.draftStage==='BAN_PICK',5000);
    for (const [index,turn] of MOBA_DRAFT_TURNS.entries()) {
      const draft = await clients[0].waitFor(p=>p.type==='draft_state' && p.activeTurnIndex===index,3000);
      assert.deepEqual(draft.activeTurnSlots,turn.slots);
      for (const slot of turn.slots) {
        clients[slot-1].send(turn.phase==='BAN'
          ? {type:'draft_ban',fighterId:slot===1?'roger_king':'shanks_crimson'}
          : {type:'draft_select',fighterId:picks[(slot-1)%5],locked:true});
      }
    }
    await Promise.all(clients.map(async c=>{
      const pkt = await c.waitFor(p=>p.type==='match_start',4000);
      assert.equal(pkt.mobaMapTheme,'egghead_future');
      const players = pkt.players as {team:number;slot:number}[];
      assert.equal(players.length,10);
      assert.equal(players.filter(p=>p.team===1).length,5);
      assert.equal(new Set(players.map(p=>p.slot)).size,10);
      await c.waitFor(p=>p.type==='moba_snapshot',3000);
    }));
  } finally {
    for (const c of clients) c.close();
    wss.close();
    server.close();
  }
});

test('Online Sync Integration: 2 humans in Casual 5vs5 MOBA private room receive a ten-slot draft with bot fill', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const port = addr.port;

  let c1: TestClient | null = null;
  let c2: TestClient | null = null;

  try {
    c1 = await createAuthedClient(port, `MobaP1_${Date.now().toString(36)}`);
    c2 = await createAuthedClient(port, `MobaP2_${Date.now().toString(36)}`);

    c1.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    const ready = await c1.waitFor((p) => p.type === 'private_room_ready');
    const roomCode = String(ready.roomCode || '');
    c2.send({ type: 'room_join_private', roomCode, fighterId: 'zoro' });
    await c2.waitFor(
      (p) => p.type === 'private_room_ready' && Array.isArray(p.members) && p.members.length === 2
    );

    // Unranked private 5v5 with bot backfill starts immediately into BAN_PICK draft for both friends!
    c1.send({ type: 'start_private_room_match', autoFill: true, autoFillBots: true });
    const d1 = await c1.waitFor((p) => p.type === 'draft_state');
    const d2 = await c2.waitFor((p) => p.type === 'draft_state');
    assert.equal(d1.mode, 'RANKED_3V3');
    assert.equal(d2.mode, 'RANKED_3V3');
    const draftPlayers = d1.players as Array<{ profile: { uid: string } }>;
    assert.equal(draftPlayers.length, 10, '5v5 private room with bots must backfill to 10 heroes');
    assert.ok(draftPlayers.some((p) => p.profile.uid === c1!.uid));
    assert.ok(draftPlayers.some((p) => p.profile.uid === c2!.uid));
  } finally {
    c1?.close();
    c2?.close();
    wss.close();
    server.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});

/** A 1v1 of two humans, both standing still 8 m apart once it has begun. */
async function openDuel(port: number, heroes: [string, string]): Promise<{ a: TestClient; b: TestClient; still: (c: TestClient, x: number, extra?: Record<string, unknown>) => void }> {
  const stamp = Date.now().toString(36) + heroes[0].slice(0, 2);
  const [a, b] = await Promise.all([createAuthedClient(port, `StepA_${stamp}`), createAuthedClient(port, `StepB_${stamp}`)]);
  a.send({ type: 'room_create_private', mode: 'RANKED_1V1', fighterId: heroes[0] });
  const roomCode = String((await a.waitFor((p) => p.type === 'private_room_ready')).roomCode);
  b.send({ type: 'room_join_private', roomCode, fighterId: heroes[1] });
  await b.waitFor((p) => p.type === 'private_room_ready' && Array.isArray(p.members) && p.members.length === 2);
  a.send({ type: 'start_private_room_match', autoFill: true });
  await advanceThroughDraft([a, b], heroes);
  await Promise.all([a, b].map((c) => c.waitFor((p) => p.type === 'match_start')));
  let seq = 0;
  const still = (c: TestClient, x: number, extra: Record<string, unknown> = {}) =>
    c.send({ type: 'combat_input', seq: ++seq, x, y: 0, z: 0, facingYaw: c === a ? 1.57 : -1.57, state: 'idle', formIndex: 0, skillEnergy: 90, rage: 300, ...extra });
  for (let i = 0; i < 4; i++) {
    still(a, -4);
    still(b, 4);
    await sleep(45);
  }
  return { a, b, still };
}
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
interface ActorView { uid: string; x: number; hp: number; maxHp: number; step?: { n: number; s: number; m?: string[] } | null }
const actorIn = (c: TestClient, uid: string): ActorView | undefined => {
  const snap = c.packets.filter((p) => p.type === 'room_snapshot' && Array.isArray(p.actors)).at(-1);
  return (snap?.actors as ActorView[] | undefined)?.find((x) => x.uid === uid);
};
const castsSeen = (c: TestClient) => c.packets.filter((p) => p.type === 'combat_sync' && p.ultimateCast)
  .map((p) => p.ultimateCast as { stage?: number; power?: number; blink?: { x: number }; swap?: { x: number }; target?: { x: number } });
const R = { skillName: 'R', subtitle: '', accent: '#f59e0b', formIndex: 0, target: { x: 4, z: 0 } };

test('Online Sync Integration: second presses of the R are played by the duel server for both sides', async () => {
  clearAntiCheatStateForTest();
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as { port: number }).port;
  const open: TestClient[] = [];
  const waitStep = async (c: TestClient, uid: string, ready: (s: ActorView['step']) => boolean) => {
    for (let i = 0; i < 80 && !ready(actorIn(c, uid)?.step); i++) await sleep(50);
    assert.ok(ready(actorIn(c, uid)?.step), JSON.stringify(actorIn(c, uid)?.step));
  };
  try {
    const [seal, room, fist] = await Promise.all([
      openDuel(port, ['nami_storm', 'zoro']), openDuel(port, ['law_surgeon', 'sanji']), openDuel(port, ['garp_fist', 'kaido']),
    ]);
    open.push(seal.a, seal.b, room.a, room.b, fist.a, fist.b);
    const strike = (d: typeof seal) => d.still(d.a, -4, { attackEvent: { targetUid: d.b.uid, skillId: 'O_ult', comboCount: 1, moveName: 'R' } });

    await Promise.all([
      (async () => {
        // Nami: the bolt seals Zoro, the second press sets the seal off; a third does nothing.
        const { a, b, still } = seal, foe = b.uid;
        still(a, -4, { ultimateCast: R });
        for (let i = 0; i < 40 && !(Number(actorIn(a, foe)?.hp) < Number(actorIn(a, foe)?.maxHp)); i++) { await sleep(60); strike(seal); }
        await waitStep(b, a.uid, (s) => !!s && s.n === 1 && s.s > 0 && !!s.m?.includes(foe));
        const hp = actorIn(a, foe)!.hp;
        a.send({ type: 'moba_step', x: 4, z: 0 });
        await sleep(80);
        for (const c of [a, b]) assert.equal(castsSeen(c).at(-1)?.stage, 2, 'both sides hear of it');
        for (let i = 0; i < 12 && actorIn(a, foe)!.hp >= hp; i++) { await sleep(60); strike(seal); }
        assert.ok(actorIn(a, foe)!.hp < hp, 'the seal hurts');
        const heard = castsSeen(b).length;
        a.send({ type: 'moba_step', x: 4, z: 0 });
        await sleep(120);
        assert.equal(castsSeen(b).length, heard);
      })(),
      (async () => {
        // Law: Room, trade places with the hero under the pointer, then Gamma Knife.
        const { a, b, still } = room;
        still(a, -4, { ultimateCast: R });
        await waitStep(a, a.uid, (s) => !!s && s.n === 2 && s.s > 0);
        a.send({ type: 'moba_step', x: 4, z: 0 });
        await sleep(120);
        const press = castsSeen(b).at(-1)!;
        assert.ok(Math.abs(press.blink!.x - 4) < .3 && Math.abs(press.swap!.x + 4) < .3, JSON.stringify(press));
        assert.ok(Math.abs(actorIn(b, a.uid)!.x - 4) < .3 && Math.abs(actorIn(b, b.uid)!.x + 4) < .3);
        still(a, 4); still(b, -4);
        a.send({ type: 'moba_step', x: -4, z: 0 });
        await sleep(120);
        assert.equal(castsSeen(b).at(-1)?.stage, 3);
        assert.equal(isAccountFlaggedAntiCheat(a.uid), false);
        assert.equal(isAccountFlaggedAntiCheat(b.uid), false);
      })(),
      (async () => {
        // Garp holds back: no damage while he does, then one blow with the power he has gathered.
        const { a, b, still } = fist;
        still(a, -4, { ultimateCast: R });
        await sleep(700);
        assert.equal(castsSeen(b).at(-1)?.power, 0);
        strike(fist);
        await sleep(80);
        assert.equal(actorIn(a, b.uid)!.hp, actorIn(a, b.uid)!.maxHp);
        await sleep(350);
        a.send({ type: 'moba_step', x: 4, z: 0 });
        await sleep(100);
        const power = castsSeen(b).at(-1)!.power!;
        assert.ok(power > 60 && power <= 100, String(power));
        for (let i = 0; i < 25 && actorIn(a, b.uid)!.hp >= actorIn(a, b.uid)!.maxHp; i++) { await sleep(60); strike(fist); }
        assert.ok(actorIn(a, b.uid)!.hp < actorIn(a, b.uid)!.maxHp);
      })(),
    ]);
  } finally {
    for (const c of open) c.close();
    wss.close();
    server.close();
  }
});
