import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-room-bots-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { hashPassword, issueSessionToken } = await import('./auth.ts');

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

interface RoomMemberSnapshot {
  uid: string;
  fighterId: string;
  team: 1 | 2;
  slot: number;
  isBot?: boolean;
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
    u.ownedFighters = ['luffy', 'zoro', 'sanji', 'kaido'];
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
            `Timed out waiting for packet (${timeoutMs}ms). Received: ${packets
              .slice(-10)
              .map((p) => `${String(p.type)}`)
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

test('Private Room Host Bot Controls: add, swap, fill, remove, reject non-host, and evict bot for joining friend', async () => {
  const server = http.createServer();
  const wss = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  const port = addr.port;

  let host: TestClient | null = null;
  let guest: TestClient | null = null;

  try {
    host = await createAuthedClient(port, `BotHost_${Date.now().toString(36)}`);
    guest = await createAuthedClient(port, `BotGuest_${Date.now().toString(36)}`);

    // 1. Host creates private 5v5 room -> occupies slot 1 on Team 1
    host.send({ type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' });
    const created = await host.waitFor((p) => p.type === 'private_room_ready');
    const roomCode = String(created.roomCode || '');
    assert.ok(roomCode.length >= 4, 'roomCode should be issued');

    // 2. Add explicit bot to Team 2 slot 6, then reroll it, then clear it
    host.packets.length = 0;
    host.send({ type: 'room_add_bot', slot: 6, team: 2, fighterId: 'kaido' });
    const added4 = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).some((m) => m.slot === 6 && m.isBot && m.fighterId === 'kaido')
    );
    const bot4Initial = (added4.participants as RoomMemberSnapshot[]).find((m) => m.slot === 6);
    assert.equal(bot4Initial?.team, 2);

    host.packets.length = 0;
    host.send({ type: 'room_add_bot', slot: 6, team: 2, replace: true });
    const swapped4 = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).some((m) => m.slot === 6 && m.isBot && m.fighterId !== 'kaido')
    );
    assert.equal((swapped4.participants as RoomMemberSnapshot[]).length, 2);

    // 3. Balanced auto-add bot puts next bot on Team 1 or Team 2 (counts were 1v1, so next fills Team 1 or Team 2 -> total 3)
    host.packets.length = 0;
    host.send({ type: 'room_add_bot' });
    const addedAuto = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).length === 3
    );
    assert.equal((addedAuto.participants as RoomMemberSnapshot[]).length, 3);

    // 4. Fill all remaining seats with bots -> 10/10
    host.packets.length = 0;
    host.send({ type: 'room_fill_bots' });
    const filled = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).length === 10
    );
    const fullMembers = filled.participants as RoomMemberSnapshot[];
    assert.equal(fullMembers.filter((m) => m.team === 1).length, 5);
    assert.equal(fullMembers.filter((m) => m.team === 2).length, 5);
    assert.equal(fullMembers.filter((m) => m.isBot).length, 9);

    // 5. Human friend joins the full 10/10 bot-filled room -> replaces a bot instead of failing!
    guest.packets.length = 0;
    host.packets.length = 0;
    guest.send({ type: 'room_join_private', roomCode, fighterId: 'zoro' });
    const guestJoined = await guest.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).some((m) => m.uid === guest!.uid && !m.isBot)
    );
    const membersWithGuest = guestJoined.participants as RoomMemberSnapshot[];
    assert.equal(membersWithGuest.length, 10, 'Human friend joining replaces 1 bot so room stays 10/10');
    assert.equal(membersWithGuest.filter((m) => m.isBot).length, 8);

    // 6. Non-host guest cannot add/remove/fill bots -> server rejects with error_notice
    guest.packets.length = 0;
    guest.send({ type: 'room_remove_bot' });
    const denied = await guest.waitFor((p) => p.type === 'error_notice');
    assert.ok(String(denied.message || '').length > 0);

    // 7. Host removes single bot on slot 5, then removes all remaining bots -> only 2 humans remain
    const removableBot = membersWithGuest.find((m) => m.isBot);
    assert.ok(removableBot);
    host.packets.length = 0;
    host.send({ type: 'room_remove_bot', slot: removableBot.slot });
    const afterSingleRemove = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).length === 9
    );
    assert.equal(
      (afterSingleRemove.participants as RoomMemberSnapshot[]).some((m) => m.slot === removableBot.slot),
      false
    );

    host.packets.length = 0;
    host.send({ type: 'room_remove_bot', all: true });
    const afterClearAll = await host.waitFor(
      (p) =>
        p.type === 'private_room_ready' &&
        Array.isArray(p.participants) &&
        (p.participants as RoomMemberSnapshot[]).length === 2
    );
    assert.equal(
      (afterClearAll.participants as RoomMemberSnapshot[]).every((m) => !m.isBot),
      true,
      'Clearing all bots keeps all human captains intact'
    );
  } finally {
    host?.close();
    guest?.close();
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
