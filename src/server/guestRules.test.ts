import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-guest-test-'));

const { attachRealtimeHub } = await import('./rooms.ts');
const { liveOpsStore } = await import('./store.ts');
const { issueSessionToken } = await import('./auth.ts');
const { isFighterPlayableByUser, serializeClientProfile } = await import('./services.ts');
const { ALL_FIGHTER_IDS, FIGHTER_CATALOG } = await import('../../shared/economyCatalog.ts');
const { currentSeaEvent } = await import('../../shared/seaEvents.ts');

const newcomer = (uid: string, isGuest: boolean) =>
  liveOpsStore.runAtomic(() =>
    liveOpsStore.createNewUser({ uid, username: uid, ipHash: 'test_ip', isGuest })
  );

test('A guest may play the heroes of the account and Zoro, nobody else', async () => {
  const guest = await newcomer('guest_rules_a', true);
  const allowed = ALL_FIGHTER_IDS.filter((id) => isFighterPlayableByUser(guest, id));
  assert.deepEqual([...allowed].sort(), ['luffy', 'zoro']);
  assert.deepEqual(serializeClientProfile(guest).weeklyFreeFighters, ['zoro']);

  const account = await newcomer('guest_rules_b', false);
  // An account borrows the star heroes of the week's event.
  assert.deepEqual(serializeClientProfile(account).weeklyFreeFighters, [...currentSeaEvent(Date.now()).stars]);
});

test('A new account starts with locked transformations and without bought skills', async () => {
  const account = await newcomer('guest_rules_c', false);
  const profile = serializeClientProfile(account);
  assert.deepEqual(profile.ownedCustomSkills, []);
  assert.deepEqual(profile.ownedComboTechs, []);
  assert.deepEqual(profile.ownedSkillScrolls, []);
  for (const id of ALL_FIGHTER_IDS) {
    if (!FIGHTER_CATALOG[id]) continue;
    assert.equal(profile.loadouts[id].unlockedMaxAwakenTier, id === 'luffy' ? 2 : 1, id);
    assert.deepEqual(profile.loadouts[id].equippedCustomSkills, [], id);
  }
});

test('Online play answers a guest with a request to sign in', async () => {
  const guest = await newcomer('guest_rules_d', true);
  const server = http.createServer();
  const hub = attachRealtimeHub(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const packets: Array<{ type: string; message?: string }> = [];
  ws.on('message', (raw) => packets.push(JSON.parse(String(raw))));
  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
  ws.send(JSON.stringify({ type: 'auth', token: issueSessionToken(guest.uid) }));
  const attempts = [
    { type: 'queue_join', mode: 'RANKED_1V1', fighterId: 'luffy' },
    { type: 'room_create_private', mode: 'RANKED_3V3', fighterId: 'luffy' },
    { type: 'room_join_private', roomCode: 'ABCDEF', fighterId: 'luffy' },
  ];
  for (const packet of attempts) ws.send(JSON.stringify(packet));
  const deadline = Date.now() + 4_000;
  const refusals = () => packets.filter((p) => p.type === 'error_notice' && p.message?.startsWith('Chưa đăng nhập'));
  while (refusals().length < attempts.length && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 25));
  }
  assert.equal(refusals().length, attempts.length);
  assert.ok(!packets.some((p) => p.type === 'queue_status' || p.type === 'private_room_ready'));
  ws.terminate();
  hub.close();
  server.close();
});
