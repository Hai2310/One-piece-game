import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Before the store is loaded: these tests must never see the real accounts.
process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-sea-test-'));

const { liveOpsStore } = await import('./store.ts');
const { claimAdReward, claimVipDailyDiamonds, purchaseShopItem, serializeClientProfile, settleMatchForPlayer, isFighterPlayableByUser } =
  await import('./services.ts');
const { buySeaOffer, claimBountyRoad, claimComeback, claimSeaTrack, earnShells, pickFirstMate, publicSea } = await import('./seaService.ts');
const { SEA_TRACK, SHELL_DAILY_CAP, currentSeaEvent, seaWeekStart, seaWeek } = await import('../../shared/seaEvents.ts');
const { GROWTH_FUND_PACK, FUND_DIAMONDS } = await import('../../shared/bountyRoad.ts');
const { FIGHTER_CATALOG, SKIN_CATALOG } = await import('../../shared/economyCatalog.ts');

type Account = ReturnType<typeof liveOpsStore.createNewUser>;
let made = 0;
function account(patch: Partial<Account> = {}): Account {
  made += 1;
  const user = liveOpsStore.createNewUser({
    uid: `cap_${made.toString(16).padStart(14, '0')}`, username: `Sea${made}`, email: `sea${made}@players.dev`,
    passwordHash: 'x', passwordSalt: 'y', isGuest: false, ipHash: 'ip',
  });
  return Object.assign(user, patch);
}
let matches = 0;
const play = (user: Account, more: Partial<Parameters<typeof settleMatchForPlayer>[0]> = {}) =>
  settleMatchForPlayer({
    matchId: `m${++matches}`, roomCode: 'ROOM', uid: user.uid, mode: 'RANKED_1V1', didWin: true, opponentBounty: 1_000_000,
    damageDealt: 100, maxCombo: 1, online: true, seconds: 200, heroId: currentSeaEvent().stars[0], ...more,
  });

test('a finished match pays shells, the track pays once, the shop keeps its weekly limit', async () => {
  const user = account();
  const first = await play(user);
  assert.ok(first?.sea && first.sea.total >= 130, 'first match, first win and the match itself');
  assert.equal(first!.sea!.parts.reduce((n, p) => n + p.n, 0), first!.sea!.total);
  assert.equal(publicSea(user).shells, first!.sea!.total);

  const gold = user.gold;
  const track = await claimSeaTrack(user.uid);
  assert.deepEqual(track.rewards, [{ gold: SEA_TRACK[0].gold }]);
  assert.equal(user.gold, gold + SEA_TRACK[0].gold!);
  await assert.rejects(claimSeaTrack(user.uid));

  user.sea!.shells = 1_000;
  for (let i = 0; i < 3; i++) await buySeaOffer(user.uid, 'gems');
  await assert.rejects(buySeaOffer(user.uid, 'gems'), /đủ số lần/);
  assert.equal(user.sea!.shells, 1_000 - 3 * 160);
  user.sea!.shells = 10;
  await assert.rejects(buySeaOffer(user.uid, 'gold'), /Không đủ Vỏ Sao/);
  await assert.rejects(buySeaOffer(user.uid, 'constructor'));
});

test('one day never pays more than the cap, and practice much less', () => {
  const user = account();
  const now = seaWeekStart(seaWeek()) + 13 * 3_600_000;
  let sum = 0;
  for (let i = 0; i < 60; i++) {
    const gain = earnShells(user, { online: true, mode: 'RANKED_3V3', won: true, seconds: 900, heroId: 'zoro' }, now);
    sum += gain.total - (gain.parts.find((p) => p.id === 'task')?.n ?? 0);
  }
  assert.equal(sum, SHELL_DAILY_CAP);
  const lone = account();
  let practice = 0;
  for (let i = 0; i < 60; i++) practice += earnShells(lone, { online: false, mode: 'COOP_BOSS_RAID', won: true, seconds: 90 }, now).total;
  assert.equal(practice, 100);
});

test('a new week clears the track and keeps the shells', () => {
  const user = account();
  const now = Date.now();
  earnShells(user, { online: true, mode: 'RANKED_1V1', won: true, seconds: 200 }, now);
  const { shells } = user.sea!;
  user.sea!.claimed = [60];
  const next = publicSea(user, now + 7 * 86_400_000);
  assert.deepEqual([next.earned, next.claimed, next.shells], [0, [], shells]);
});

test('first mate: after one match, once, and only from the three', async () => {
  const user = account();
  await assert.rejects(pickFirstMate(user.uid, 'nami_storm'), /chơi xong một trận/);
  await play(user);
  await assert.rejects(pickFirstMate(user.uid, 'kaido'));
  assert.equal((await pickFirstMate(user.uid, 'franky_cyborg')).heroId, 'franky_cyborg');
  assert.ok(user.ownedFighters.includes('franky_cyborg'));
  await assert.rejects(pickFirstMate(user.uid, 'nami_storm'), /đã nhận/);
  assert.equal(publicSea(user).mate, 'done');
});

test('a captain away for a week finds a gift and double shells', async () => {
  const user = account({ matchesPlayed: 4 });
  user.questDayKey = new Date(Date.now() - 9 * 86_400_000).toISOString().slice(0, 10);
  assert.equal(serializeClientProfile(user).sea.comeback, true);
  await claimComeback(user.uid);
  await assert.rejects(claimComeback(user.uid));
  assert.ok((await play(user))!.sea!.parts.some((p) => p.id === 'wind'));
  const steady = account({ matchesPlayed: 4 });
  assert.equal(serializeClientProfile(steady).sea.comeback, false);
});

test('the growth fund really pays, for steps reached before it was bought too', async () => {
  const user = account({ highestBounty: 4_000_000_000 });
  const before = user.diamonds;
  await claimBountyRoad(user.uid);
  assert.equal(user.diamonds - before, 145);
  await assert.rejects(claimBountyRoad(user.uid));
  user.firstTopUpPackagesUsed.push(GROWTH_FUND_PACK);
  await claimBountyRoad(user.uid);
  assert.equal(user.diamonds - before, 145 + FUND_DIAMONDS);
});

test('star heroes are lent for the week and cost less; VIP takes its share off everything', async () => {
  const [star] = currentSeaEvent().stars;
  const user = account({ diamonds: 100_000, gold: 1_000_000 });
  assert.ok(isFighterPlayableByUser(user, star));
  await purchaseShopItem(user.uid, { itemType: 'FIGHTER', itemId: star, currency: 'DIAMONDS', idempotencyKey: 'a' });
  assert.equal(100_000 - user.diamonds, Math.round(FIGHTER_CATALOG[star].diamondPrice * 0.8));

  const vip = account({ gold: 1_000_000, firstTopUpPackagesUsed: ['admin_vip_pts_set_100'] });
  const skin = SKIN_CATALOG.find((s) => s.goldPrice && s.goldPrice > 1_000)!;
  await purchaseShopItem(vip.uid, { itemType: 'SKIN', itemId: skin.id, currency: 'GOLD', idempotencyKey: 'b' });
  assert.equal(1_000_000 - vip.gold, Math.round(skin.goldPrice! * 0.95));
});

test('every VIP level has its daily gift and its turns of the wheel', async () => {
  const plain = account();
  await assert.rejects(claimVipDailyDiamonds(plain.uid), /VIP 1/);
  const vip = account({ firstTopUpPackagesUsed: ['admin_vip_pts_set_1400'] });
  const { diamonds, gold } = vip;
  await claimVipDailyDiamonds(vip.uid);
  assert.deepEqual([vip.diamonds - diamonds, vip.gold - gold], [40, 2_400]);
  await assert.rejects(claimVipDailyDiamonds(vip.uid));
  for (let i = 0; i < 3; i++) await claimAdReward(vip.uid, 'DAILY_PIRATE_WHEEL');
  await assert.rejects(claimAdReward(vip.uid, 'DAILY_PIRATE_WHEEL'));
  await claimAdReward(plain.uid, 'DAILY_PIRATE_WHEEL');
  await assert.rejects(claimAdReward(plain.uid, 'DAILY_PIRATE_WHEEL'));
});

test('a guest earns nothing that can be collected', async () => {
  const guest = account({ isGuest: true });
  assert.equal((await play(guest, { online: false }))?.sea, undefined);
  await assert.rejects(claimSeaTrack(guest.uid), /đăng ký/);
});
