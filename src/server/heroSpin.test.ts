import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

// Before the store is loaded: these tests must never see the real accounts.
process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-spin-test-'));

const { liveOpsStore } = await import('./store.ts');
const { serializeClientProfile } = await import('./services.ts');
const { pickSpinHero, spinHeroesFor } = await import('./spinService.ts');
const { LUCK, SPIN_WHEELS, fullGoldOf, spinHeroes, spinPrice, wheelSlices } = await import('../../shared/heroSpin.ts');
const { FIGHTER_CATALOG, resolvePlayerVipStatus } = await import('../../shared/economyCatalog.ts');
const { priceAfter, shopDiscount } = await import('../../shared/shopPrice.ts');

type Account = ReturnType<typeof liveOpsStore.createNewUser>;
let made = 0;
function account(patch: Partial<Account> = {}): Account {
  made += 1;
  const user = liveOpsStore.createNewUser({
    uid: `cap_${made.toString(16).padStart(14, '0')}`, username: `Spin${made}`, email: `spin${made}@players.dev`,
    passwordHash: 'x', passwordSalt: 'y', isGuest: false, ipHash: 'ip',
  });
  return Object.assign(user, patch);
}
const won = (draws: { gold?: number }[]) => draws.reduce((n, d) => n + (d.gold ?? 0), 0);

test('ten spins cost nine, pay what they drew, and give ten points', async () => {
  const user = account({ gold: 200_000 });
  const had = { heroes: user.ownedFighters.length, gems: user.diamonds, xp: user.passXp };
  const { draws, profile } = await spinHeroesFor(user.uid, 'SS:10');
  assert.equal(draws.length, 10);
  assert.equal(user.gold, 200_000 - spinPrice(SPIN_WHEELS.SS, 10) + won(draws));
  assert.equal(user.diamonds, had.gems + draws.reduce((n, d) => n + (d.diamonds ?? 0), 0));
  assert.equal(user.passXp, had.xp + draws.reduce((n, d) => n + (d.passXp ?? 0), 0));
  assert.equal(user.ownedFighters.length, had.heroes + draws.filter((d) => d.heroId).length);
  assert.equal(new Set(user.ownedFighters).size, user.ownedFighters.length, 'no hero twice');
  assert.equal(profile.spins!.points.SS, 10);
  assert.equal(profile.spins!.free, true, 'a paid spin leaves the free one');
});

test('the free spin comes once a day and costs nothing', async () => {
  const user = account({ gold: 0 });
  const { draws } = await spinHeroesFor(user.uid, 'S:free');
  assert.equal(user.gold, won(draws));
  await assert.rejects(spinHeroesFor(user.uid, 'S:free'), /miễn phí hôm nay/);
  user.spins!.day = '2020-01-01';
  assert.equal(serializeClientProfile(user).spins!.free, true);
  await spinHeroesFor(user.uid, 'S:free');
  assert.equal(user.spins!.points.S, 2);
  await assert.rejects(spinHeroesFor(user.uid, 'SSS:free'), /không tồn tại/);
});

test('no gold, no ticket, no such banner: nothing happens', async () => {
  const user = account({ gold: 1_199, sHeroTickets: 0 });
  await assert.rejects(spinHeroesFor(user.uid, 'S:1'), /Không đủ Vàng/);
  await assert.rejects(spinHeroesFor(user.uid, 'S:ticket'), /Vé Tướng S/);
  for (const order of ['S', 'S:2', 'S:-1', 'KC:free', 'KC:ticket', 'constructor:1', 'toString:10', '']) await assert.rejects(spinHeroesFor(user.uid, order));
  assert.equal(user.gold, 1_199);
  assert.equal(user.spins?.n ?? 0, 0);
  const guest = account({ isGuest: true, gold: 90_000 });
  await assert.rejects(spinHeroesFor(guest.uid, 'S:1'), /đăng ký/);
});

test('diamond spins cost diamonds, less for a VIP, and count towards the sure hero', async () => {
  const user = account({ gold: 0, diamonds: 449 });
  await assert.rejects(spinHeroesFor(user.uid, 'KC:10'), /Không đủ Kim Cương/);
  assert.equal(user.diamonds, 449);
  user.diamonds = 5_000;
  user.vipExpiresAtMs = Date.now() + 86_400_000;
  const cost = priceAfter(spinPrice(SPIN_WHEELS.KC, 10), shopDiscount(resolvePlayerVipStatus(user).vipLevel));
  assert.ok(cost < 450, String(cost));
  const { draws, profile } = await spinHeroesFor(user.uid, 'KC:10');
  assert.equal(user.diamonds, 5_000 - cost + draws.reduce((n, d) => n + (d.diamonds ?? 0), 0));
  assert.equal(user.gold, won(draws));
  const last = draws.map((d) => Boolean(d.tier)).lastIndexOf(true);
  assert.equal(profile.spins!.misses, 9 - last, 'spins since the last hero');
  assert.deepEqual(user.spins!.points, {}, 'no bounty points for diamond spins');
  await assert.rejects(pickSpinHero(user.uid, 'KC:enel_god'), /không tồn tại/);
});

test('the diamond wheel gives an SS hero on the last spin of its luck and starts over', async () => {
  const user = account({ diamonds: 50, spins: { day: '', n: 0, points: {}, misses: LUCK.sure - 1 } });
  const { draws } = await spinHeroesFor(user.uid, 'KC:1');
  assert.equal(FIGHTER_CATALOG[draws[0].heroId!].tier, 'SS');
  assert.ok(user.ownedFighters.includes(draws[0].heroId!));
  assert.equal(user.spins!.misses, 0);
});

test('what is won is what the wheel shows', async () => {
  const user = account({ gold: 400_000 });
  for (let i = 0; i < 40; i++) {
    const before = wheelSlices(SPIN_WHEELS.S, user.ownedFighters);
    const { draws: [draw] } = await spinHeroesFor(user.uid, 'S:1');
    const { chance: _chance, ...slice } = before[draw.slice];
    assert.deepEqual(draw, { slice: draw.slice, ...slice });
  }
});

test('a ticket is a sure hero of rank S and brings no points', async () => {
  const user = account({ gold: 0, sHeroTickets: 1 });
  const { draws } = await spinHeroesFor(user.uid, 'S:ticket');
  assert.ok(spinHeroes('S').includes(draws[0].heroId!));
  assert.equal(user.sHeroTickets, 0);
  assert.equal(user.spins!.points.S ?? 0, 0);
});

test('enough points buy the hero of your choice, once', async () => {
  const user = account({ spins: { day: '', n: 0, points: { SS: 41 } } });
  await assert.rejects(pickSpinHero(user.uid, 'SS:ace_flame'), /không tồn tại/, 'a hero of another rank');
  const { heroId } = await pickSpinHero(user.uid, 'SS:lucci_cp0');
  assert.equal(heroId, 'lucci_cp0');
  assert.ok(user.ownedFighters.includes('lucci_cp0'));
  assert.equal(user.spins!.points.SS, 1);
  await assert.rejects(pickSpinHero(user.uid, 'SS:sanji'), /Chưa đủ Điểm/);
  user.spins!.points.SS = 40;
  await assert.rejects(pickSpinHero(user.uid, 'SS:lucci_cp0'), /đã sở hữu/);
  assert.equal(user.spins!.points.SS, 40, 'a refused pick keeps the points');
});

test('with every hero of a rank, wins and points turn into gold', async () => {
  const user = account({ gold: 0, sHeroTickets: 1, spins: { day: '', n: 0, points: { S: 50 } } });
  user.ownedFighters.push(...spinHeroes('S').filter((id) => !user.ownedFighters.includes(id)));
  const { draws } = await spinHeroesFor(user.uid, 'S:ticket');
  assert.equal(draws[0].gold, fullGoldOf('S'));
  await pickSpinHero(user.uid, 'S:');
  assert.equal(user.gold, 2 * fullGoldOf('S'));
});
