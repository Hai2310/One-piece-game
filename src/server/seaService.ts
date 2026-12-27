import crypto from 'node:crypto';
import { COSMETIC_ITEMS, FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog.ts';
import { BOUNTY_ROAD, FUND_DIAMONDS, GROWTH_FUND_PACK, openRoadClaims } from '../../shared/bountyRoad.ts';
import {
  COMEBACK, FIRST_MATES, FIRST_MATE_GOLD, SEA_TASKS, SEA_TRACK, SHELL_DAILY_CAP, SHELL_FIRST_MATCH, SHELL_FIRST_WIN,
  SHELL_PRACTICE_CAP, currentSeaEvent, fitsTheme, isGoldenHour, isStarHero, matchShells, seaOffers, seaWeek,
  type SeaGain, type SeaMatch, type SeaReward, type SeaState, type SeaTaskId,
} from '../../shared/seaEvents.ts';
import { getUtcDayKey, liveOpsStore, type SeaRecord, type ServerUserAccount } from './store.ts';
import { recordLedgerAndMutate, serializeClientProfile } from './services.ts';

const DAY = 86_400_000;

/** The account's record, moved on to today and to the running week. */
export function seaRecord(user: ServerUserAccount, now = Date.now()): SeaRecord {
  const rec = (user.sea ??= {
    week: 0, earned: 0, claimed: [], bought: {}, tasks: {}, day: '', today: 0, practice: 0, played: false, won: false, shells: 0,
  });
  const week = seaWeek(now);
  if (rec.week !== week) Object.assign(rec, { week, earned: 0, claimed: [], bought: {}, tasks: {} });
  const day = getUtcDayKey(new Date(now));
  if (rec.day !== day) {
    const away = rec.day ? Date.parse(day) - Date.parse(rec.day) : Date.parse(day) - (Date.parse(user.questDayKey) || Date.parse(day));
    if (away >= COMEBACK.awayDays * DAY && user.matchesPlayed > 0) rec.comeback = true;
    Object.assign(rec, { day, today: 0, practice: 0, played: false, won: false });
  }
  return rec;
}

export function publicSea(user: ServerUserAccount, now = Date.now()): SeaState {
  const rec = seaRecord(user, now);
  return {
    week: rec.week,
    shells: rec.shells,
    earned: rec.earned,
    claimed: rec.claimed,
    bought: rec.bought,
    tasks: rec.tasks,
    today: rec.today,
    firstMatchToday: !rec.played,
    firstWinToday: !rec.won,
    mate: rec.mate ? 'done' : user.matchesPlayed > 0 ? 'ready' : 'locked',
    comeback: Boolean(rec.comeback),
    windUntil: rec.windUntil ?? 0,
  };
}

/** Shells for a finished match. Called while the match is being settled, inside that transaction. */
export function earnShells(user: ServerUserAccount, match: SeaMatch, now = Date.now()): SeaGain {
  const rec = seaRecord(user, now);
  const { theme } = currentSeaEvent(now);
  const parts: SeaGain['parts'] = [];
  const add = (id: SeaGain['parts'][number]['id'], n: number) => {
    if (n !== 0) parts.push({ id, n });
  };

  const base = matchShells(match);
  const themed = match.online && fitsTheme(theme, match);
  add('match', base);
  if (themed) add('theme', base);
  if (match.online && isGoldenHour(now)) add('golden', Math.round(base / 2));
  if ((rec.windUntil ?? 0) > now) add('wind', base);
  if (!rec.played) add('firstMatch', SHELL_FIRST_MATCH);
  if (match.online && match.won && !rec.won) add('firstWin', SHELL_FIRST_WIN);
  rec.played = true;
  if (match.online && match.won) rec.won = true;

  const sum = parts.reduce((n, p) => n + p.n, 0);
  const cap = match.online ? SHELL_DAILY_CAP - rec.today : Math.min(SHELL_DAILY_CAP - rec.today, SHELL_FIRST_MATCH + SHELL_PRACTICE_CAP - rec.practice);
  const kept = Math.max(0, Math.min(sum, cap));
  add('cap', kept - sum);
  rec.today += kept;
  if (!match.online) rec.practice += kept;

  const done: SeaTaskId[] = [];
  let taskShells = 0;
  const met: Record<SeaTaskId, boolean> = {
    theme: themed,
    star: match.online && match.won && Boolean(match.heroId && isStarHero(match.heroId, now)),
    golden: match.online && isGoldenHour(now),
  };
  for (const task of SEA_TASKS) {
    const had = rec.tasks[task.id] ?? 0;
    if (!met[task.id] || had >= task.goal) continue;
    rec.tasks[task.id] = had + 1;
    if (had + 1 === task.goal) {
      done.push(task.id);
      taskShells += task.shells;
    }
  }
  add('task', taskShells);

  const total = kept + taskShells;
  rec.earned += total;
  rec.shells += total;
  return { total, parts, earned: rec.earned, shells: rec.shells, tasks: done };
}

/** One atomic step on a registered account; `pay` books every coin of it in the ledger. */
export function changeAccount<T>(uid: string, fn: (user: ServerUserAccount, pay: (r: SeaReward, reason: string, key: string) => void) => T) {
  return liveOpsStore.runAtomic((db) => {
    const user = db.users[uid];
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (user.isGuest) throw new Error('Hãy đăng ký tài khoản miễn phí để nhận quà sự kiện.');
    const pay = (r: SeaReward, reason: string, key: string) => {
      recordLedgerAndMutate(db, user, { goldDelta: r.gold, diamondsDelta: r.diamonds, reason, idempotencyKey: `sea_${uid}_${key}` });
      if (r.passXp) user.passXp += r.passXp;
      if (r.tickets) user.sHeroTickets += r.tickets;
      if (r.cosmetic) user.ownedCosmetics.push(r.cosmetic);
    };
    const result = fn(user, pay);
    return { ...result, profile: serializeClientProfile(user) };
  });
}

/** Everything on the weekly track that is reached and still waiting. */
export function claimSeaTrack(uid: string) {
  return changeAccount(uid, (user, pay) => {
    const rec = seaRecord(user);
    const open = SEA_TRACK.filter((r) => rec.earned >= r.at && !rec.claimed.includes(r.at));
    if (!open.length) throw new Error('Chưa có mốc sự kiện nào để nhận.');
    for (const r of open) {
      rec.claimed.push(r.at);
      pay(r, `SEA_TRACK:${rec.week}:${r.at}`, `track_${rec.week}_${r.at}`);
    }
    return { rewards: open.map(({ at: _at, ...reward }) => reward) };
  });
}

export function buySeaOffer(uid: string, offerId: string) {
  return changeAccount(uid, (user, pay) => {
    const rec = seaRecord(user);
    const offer = seaOffers(currentSeaEvent()).find((o) => o.id === offerId);
    if (!offer) throw new Error('Món đổi này không còn trong tuần.');
    const had = rec.bought[offer.id] ?? 0;
    if (had >= offer.limit) throw new Error('Bạn đã đổi đủ số lần của tuần này.');
    if (offer.cosmetic && (user.ownedCosmetics.includes(offer.cosmetic) || !COSMETIC_ITEMS.some((c) => c.id === offer.cosmetic))) {
      throw new Error('Bạn đã sở hữu vật phẩm này.');
    }
    if (rec.shells < offer.shells) throw new Error('Không đủ Vỏ Sao.');
    rec.shells -= offer.shells;
    rec.bought[offer.id] = had + 1;
    const { id: _id, shells: _shells, limit: _limit, ...reward } = offer;
    pay(reward, `SEA_SHOP:${offer.id}`, `shop_${rec.week}_${offer.id}_${had + 1}`);
    return { rewards: [reward] };
  });
}

export function pickFirstMate(uid: string, heroId: string) {
  return changeAccount(uid, (user, pay) => {
    const rec = seaRecord(user);
    if (rec.mate) throw new Error('Bạn đã nhận quà Đồng Đội Đầu Tiên.');
    if (user.matchesPlayed < 1) throw new Error('Hãy chơi xong một trận để nhận Đồng Đội Đầu Tiên.');
    if (FIRST_MATES.every((id) => user.ownedFighters.includes(id))) {
      rec.mate = 'gold';
      pay({ gold: FIRST_MATE_GOLD }, 'SEA_FIRST_MATE:gold', 'mate');
      return { heroId: null, rewards: [{ gold: FIRST_MATE_GOLD }] };
    }
    const id = heroId as FighterId;
    if (!FIRST_MATES.includes(id) || !FIGHTER_CATALOG[id]) throw new Error('Tướng không tồn tại.');
    if (user.ownedFighters.includes(id)) throw new Error('Bạn đã sở hữu tướng này.');
    rec.mate = id;
    user.ownedFighters.push(id);
    pay({}, `SEA_FIRST_MATE:${id}`, 'mate');
    return { heroId: id, rewards: [] };
  });
}

export function claimComeback(uid: string) {
  return changeAccount(uid, (user, pay) => {
    const rec = seaRecord(user);
    if (!rec.comeback) throw new Error('Quà Gió Thuận dành cho thuyền trưởng trở lại sau một tuần vắng mặt.');
    rec.comeback = false;
    rec.windUntil = Date.now() + COMEBACK.windDays * DAY;
    const reward = { gold: COMEBACK.gold, diamonds: COMEBACK.diamonds };
    pay(reward, 'SEA_COMEBACK', `back_${rec.day}_${crypto.randomUUID().slice(0, 6)}`);
    return { rewards: [reward] };
  });
}

/** Every open step of the bounty road, free part and fund part together. */
export function claimBountyRoad(uid: string) {
  return changeAccount(uid, (user, pay) => {
    const claimed = (user.claimedBountyRoad ??= []);
    const open = openRoadClaims(Math.max(user.highestBounty, user.bountyElo), user.firstTopUpPackagesUsed, claimed);
    if (!open.length) throw new Error('Chưa có mốc truy nã nào để nhận.');
    const sum = { gold: 0, diamonds: 0 };
    for (const { milestone, part } of open) {
      claimed.push(`${milestone.id}:${part}`);
      const reward = part === 'free' ? { gold: milestone.freeGold, diamonds: milestone.freeDiamonds } : { diamonds: milestone.fundDiamonds };
      sum.gold += reward.gold ?? 0;
      sum.diamonds += reward.diamonds;
      pay(reward, `BOUNTY_ROAD:${milestone.id}:${part}`, `road_${milestone.id}_${part}`);
    }
    return { rewards: [sum] };
  });
}

export { BOUNTY_ROAD, FUND_DIAMONDS, GROWTH_FUND_PACK };
