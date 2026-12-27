import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Must isolate GRANDLINE_DATA_DIR BEFORE importing store / socialProfileService
const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-friends-test-'));
process.env.GRANDLINE_DATA_DIR = tmpDataDir;

const { liveOpsStore } = await import('./store.ts');
const { hashPassword } = await import('./auth.ts');
const {
  addOrRequestFriend,
  acceptFriendRequest,
  declineFriendRequest,
  getFriendsHubData,
} = await import('./socialProfileService.ts');

async function seedCaptain(username: string): Promise<string> {
  const uid = `pir_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    const email = `${uid}@friends.local`;
    const u = liveOpsStore.createNewUser({
      uid,
      username,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      isGuest: false,
      ipHash: '127.0.0.1',
    });
    db.users[uid] = u;
    db.emailIndex[email] = uid;
    liveOpsStore.indexUser(u);
  });
  return uid;
}

test('friend requests stay pending until accepted and support decline/cancel cleanly', async () => {
  try {
    const aliceUid = await seedCaptain('AliceCaptain');
    const bobUid = await seedCaptain('BobCaptain');
    const charlieUid = await seedCaptain('CharlieCaptain');

    // 1. Default addOrRequestFriend sends a pending request rather than auto-befriending
    const sent = addOrRequestFriend(aliceUid, bobUid);
    assert.equal(sent.ok, true);
    assert.equal(sent.action, 'REQUEST_SENT');
    assert.equal(sent.friendshipStatus, 'OUTGOING_PENDING');

    const aliceHubAfterSend = getFriendsHubData(aliceUid);
    const bobHubAfterSend = getFriendsHubData(bobUid);
    assert.equal(aliceHubAfterSend.friends.length, 0);
    assert.equal(bobHubAfterSend.friends.length, 0);
    assert.ok(aliceHubAfterSend.outgoingRequests.some((r) => r.uid === bobUid));
    assert.ok(bobHubAfterSend.incomingRequests.some((r) => r.uid === aliceUid));

    // 2. Sender cannot force-accept their own outgoing request (no incoming request on Alice)
    assert.throws(() => acceptFriendRequest(aliceUid, bobUid));

    // 3. Recipient accepts -> both become mutual friends and pending queues clear
    const accepted = acceptFriendRequest(bobUid, aliceUid);
    assert.equal(accepted.ok, true);
    assert.equal(accepted.friendshipStatus, 'FRIEND');

    const aliceHubAfterAccept = getFriendsHubData(aliceUid);
    const bobHubAfterAccept = getFriendsHubData(bobUid);
    assert.ok(aliceHubAfterAccept.friends.some((f) => f.uid === bobUid));
    assert.ok(bobHubAfterAccept.friends.some((f) => f.uid === aliceUid));
    assert.equal(aliceHubAfterAccept.outgoingRequests.length, 0);
    assert.equal(bobHubAfterAccept.incomingRequests.length, 0);

    // 4. Decline flow clears both sides without creating a friendship
    const sentToCharlie = addOrRequestFriend(aliceUid, charlieUid);
    assert.equal(sentToCharlie.friendshipStatus, 'OUTGOING_PENDING');
    const declined = declineFriendRequest(charlieUid, aliceUid);
    assert.equal(declined.ok, true);

    const charlieHubAfterDecline = getFriendsHubData(charlieUid);
    const aliceHubAfterDecline = getFriendsHubData(aliceUid);
    assert.equal(charlieHubAfterDecline.friends.length, 0);
    assert.equal(charlieHubAfterDecline.incomingRequests.length, 0);
    assert.ok(!aliceHubAfterDecline.outgoingRequests.some((r) => r.uid === charlieUid));
    assert.ok(!aliceHubAfterDecline.friends.some((f) => f.uid === charlieUid));
  } finally {
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
