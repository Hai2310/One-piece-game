import crypto from 'node:crypto';
import { resolvePlayerVipStatus, type FighterId } from '../../shared/economyCatalog.ts';
import {
  SPIN_RANKS, SPIN_SCALE, SPIN_WHEELS, fullGoldOf, sliceAt, spinHeroes, spinPrice, wheelSlices,
  type SpinDraw, type SpinRank, type SpinState, type WheelId,
} from '../../shared/heroSpin.ts';
import { priceAfter, shopDiscount } from '../../shared/shopPrice.ts';
import { changeAccount, seaRecord } from './seaService.ts';
import { unlockHero } from './services.ts';
import { getUtcDayKey, type ServerUserAccount, type SpinRecord } from './store.ts';

const spinRecord = (user: ServerUserAccount): SpinRecord => (user.spins ??= { day: '', n: 0, points: {} });

export function publicSpins(user: ServerUserAccount, now = Date.now()): SpinState {
  const rec = user.spins;
  return {
    points: Object.fromEntries(SPIN_RANKS.map((r) => [r, rec?.points[r] ?? 0])) as SpinState['points'],
    free: rec?.day !== getUtcDayKey(new Date(now)),
    misses: rec?.misses ?? 0,
  };
}

const isWheel = (id: string): id is WheelId => Object.hasOwn(SPIN_WHEELS, id);

/**
 * `S:free` once a day, `SS:1`, `KC:10`, or `S:ticket` for a sure S hero of the wheel. The payment, all draws and
 * their prizes are one step: either everything happens or nothing.
 */
export function spinHeroesFor(uid: string, order: string) {
  return changeAccount(uid, (user, pay) => {
    const [id, how] = order.split(':');
    if (!isWheel(id) || !['1', '10', 'free', 'ticket'].includes(how) || ((how === 'free' || how === 'ticket') && id !== 'S')) {
      throw new Error('Lượt quay này không tồn tại.');
    }
    const now = Date.now();
    const rec = spinRecord(user);
    const wheel = SPIN_WHEELS[id];
    const gems = wheel.pays === 'diamonds';
    const today = getUtcDayKey(new Date(now));
    const times = how === '10' ? 10 : 1;
    if (how === 'free') {
      if (rec.day === today) throw new Error('Bạn đã dùng lượt quay miễn phí hôm nay.');
      rec.day = today;
    } else if (how === 'ticket') {
      if (user.sHeroTickets < 1) throw new Error('Bạn chưa có Vé Tướng S.');
      user.sHeroTickets -= 1;
    } else {
      const cost = gems ? priceAfter(spinPrice(wheel, times), shopDiscount(resolvePlayerVipStatus(user).vipLevel)) : spinPrice(wheel, times);
      if ((gems ? user.diamonds : user.gold) < cost) throw new Error(gems ? 'Không đủ Kim Cương để quay.' : 'Không đủ Vàng để quay.');
      pay(gems ? { diamonds: -cost } : { gold: -cost }, `HERO_SPIN:${id}:${times}`, `spin_${rec.n + 1}_cost`);
    }

    const draws: SpinDraw[] = [];
    const sum = { gold: 0, diamonds: 0, passXp: 0 };
    for (let i = 0; i < times; i++) {
      rec.n += 1;
      const slices = wheelSlices(wheel, user.ownedFighters, gems ? rec.misses ?? 0 : 0, now);
      let slice = sliceAt(slices, crypto.randomInt(SPIN_SCALE));
      if (how === 'ticket') {
        const sure = slices.flatMap((s, at) => (s.tier === id ? at : []));
        slice = sure[crypto.randomInt(sure.length)];
      }
      const { chance: _chance, ...won } = slices[slice];
      if (won.heroId) unlockHero(user, won.heroId);
      if (gems) rec.misses = won.tier ? 0 : (rec.misses ?? 0) + 1;
      sum.gold += won.gold ?? 0;
      sum.diamonds += won.diamonds ?? 0;
      sum.passXp += won.passXp ?? 0;
      seaRecord(user, now).shells += won.shells ?? 0;
      draws.push({ slice, ...won });
    }
    if (!gems && how !== 'ticket') rec.points[id as SpinRank] = (rec.points[id as SpinRank] ?? 0) + times;
    pay(sum, `HERO_SPIN_WIN:${id}`, `spin_${rec.n}_win`);
    return { draws, rewards: [] };
  });
}

/** Enough points buy any hero of the rank, or its gold once the rank is complete: `SS:sanji`. */
export function pickSpinHero(uid: string, order: string) {
  return changeAccount(uid, (user, pay) => {
    const [rank, heroId] = order.split(':');
    if (!isWheel(rank) || rank === 'KC') throw new Error('Lượt quay này không tồn tại.');
    const rec = spinRecord(user);
    const { points } = SPIN_WHEELS[rank];
    const had = rec.points[rank] ?? 0;
    if (had < points) throw new Error('Chưa đủ Điểm Truy Nã để chọn tướng.');
    const heroes = spinHeroes(rank);
    rec.n += 1;
    if (heroes.every((id) => user.ownedFighters.includes(id))) {
      const gold = fullGoldOf(rank);
      rec.points[rank] = had - points;
      pay({ gold }, `HERO_SPIN_POINTS:${rank}:gold`, `spin_${rec.n}_points`);
      return { heroId: null, rewards: [{ gold }] };
    }
    const id = heroId as FighterId;
    if (!heroes.includes(id)) throw new Error('Tướng không tồn tại.');
    if (user.ownedFighters.includes(id)) throw new Error('Bạn đã sở hữu tướng này.');
    rec.points[rank] = had - points;
    unlockHero(user, id);
    pay({}, `HERO_SPIN_POINTS:${rank}:${id}`, `spin_${rec.n}_points`);
    return { heroId: id, rewards: [] };
  });
}
