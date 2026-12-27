import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The data folder has to be set before the store is loaded.
process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-calendar-test-'));

const { liveOpsStore } = await import('./store.ts');
const { hashPassword } = await import('./auth.ts');
const { claimDailyLoginReward } = await import('./services.ts');
const { THIRTY_DAY_LOGIN_REWARDS } = await import('../../shared/economyCatalog.ts');

test('thirty days of login hand out every hero the calendar shows', async () => {
  const uid = 'pir_calendar';
  const { hash, salt } = hashPassword('TestPassword123!');
  await liveOpsStore.runAtomic((db) => {
    db.users[uid] = liveOpsStore.createNewUser({
      uid,
      username: 'Calendar',
      email: 'calendar@tests.local',
      passwordHash: hash,
      passwordSalt: salt,
      isGuest: false,
      ipHash: '127.0.0.1',
    });
    liveOpsStore.indexUser(db.users[uid]);
  });
  for (const reward of THIRTY_DAY_LOGIN_REWARDS) {
    const before = await liveOpsStore.runAtomic((db) => {
      db.users[uid].loginStreak = reward.day - 1;
      db.users[uid].lastLoginClaimDate = '';
      return [...db.users[uid].ownedFighters];
    });
    await claimDailyLoginReward(uid);
    const owned = await liveOpsStore.runAtomic((db) => [...db.users[uid].ownedFighters]);
    if (reward.rewardFighterId) {
      assert.ok(!before.includes(reward.rewardFighterId), `day ${reward.day} should bring a new hero`);
      assert.ok(owned.includes(reward.rewardFighterId), `day ${reward.day} promises ${reward.rewardFighterId}`);
    } else {
      assert.deepEqual(owned, before);
    }
  }
});
