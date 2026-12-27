/**
 * Small talk for the public [BOT] players: waiting room, draft and in-match team chat.
 * Rule based and local, so nothing a player types leaves the game server.
 * Bots talk like ordinary players, but never claim to be human: asked directly, they say what they are.
 */

export type ChatRole = 'top' | 'mid' | 'bot' | 'jungle' | 'roam';

/** One line in both languages; every player reads the one that matches their own setting. */
export interface BotLine {
  text: string;
  textEn: string;
}

export interface BotTalker {
  uid: string;
  role?: ChatRole;
}

/** A line that a bot is still "typing". */
export interface PendingBotLine extends BotLine {
  uid: string;
  dueAtMs: number;
}

type Pair = readonly [vi: string, en: string];

const ROLE_VI: Record<ChatRole, string> = { top: 'đường trên', mid: 'đường giữa', bot: 'đường dưới', jungle: 'đi rừng', roam: 'hỗ trợ' };
const ROLE_EN: Record<ChatRole, string> = { top: 'top', mid: 'mid', bot: 'bot lane', jungle: 'jungle', roam: 'support' };

const GREET: readonly Pair[] = [
  ['hello mọi người', 'hey all'], ['alo alo', 'yo yo'], ['chào cả nhà nha', 'hi team'], ['hi bạn', 'hi there'],
  ['vào rồi nè', "ok i'm in"], ['chào bạn, đánh vui nhé', 'hey, have fun'], ['yo', 'yo'], ['chào team', 'hello team'],
];
const SMALL_TALK: readonly Pair[] = [
  ['ai chưa quen tướng thì cứ đi sau mình', "new to your hero? just stick with me"], ['ván này đánh từ từ thôi nha', "let's take it slow this one"],
  ['nay mạng mượt ghê', 'connection feels great today'], ['nhớ gom lại đánh rồng nha', 'remember to group for the dragon'],
  ['đầu trận đừng ham quá nhé', "don't overextend early"], ['ván trước thua có tí xíu, tiếc ghê', 'lost the last one by so little, ugh'],
  ['đủ người chưa nhỉ', 'are we all here?'], ['để ý bụi sông nha', 'watch the river bushes'], ['mình khởi động tay chút', 'warming up my hands'],
];
const BOT_TRUTH: readonly Pair[] = [
  ['ừ mình là bot nè, nhưng đánh hết mình nha', "yep, i'm a bot, but i play for real"],
  ['mình là bot của game đó, có tag [BOT] ngay tên luôn', "i'm one of the game's bots, see the [BOT] tag"],
  ['đúng rồi, bot đây. thiếu người nên mình vào lấp chỗ', "right, a bot. i fill in when seats are empty"],
  ['bot 100% nha =)) cứ gọi mình đi gank', "100% bot :) still happy to gank for you"],
];
const PERSONAL: readonly Pair[] = [
  ['mình là bot nên không có mấy cái đó đâu =))', "i'm a bot, so i don't have any of that :)"],
  ['bot thì làm gì có tuổi, chỉ có giờ chơi thôi', 'bots have no age, only playtime'],
];
const THANKS: readonly Pair[] = [['không có gì', 'np'], ['có gì đâu bạn', 'anytime'], ['đồng đội mà', "that's what teammates are for"], ['oke bạn', 'sure thing']];
const NICE: readonly Pair[] = [['bạn đánh cũng hay mà', 'you too, well played'], ['hehe', 'hehe'], ['ăn may thôi', 'got lucky there'], ['cả đội đánh tốt', 'good team effort']];
const SORRY: readonly Pair[] = [['không sao đâu', 'no worries'], ['bình thường mà, làm lại', "it's fine, we go again"], ['chuyện nhỏ', 'all good']];
const CALM: readonly Pair[] = [
  ['bình tĩnh nào, còn gỡ được', 'stay calm, we can still turn this'], ['thôi đừng cãi nhau, tập trung nha', "let's not argue, focus up"],
  ['để mình đánh chắc hơn', "ok, i'll play safer"], ['giữ trụ trước đã rồi tính', 'hold the towers first'],
];
const GO: readonly Pair[] = [['ok tới liền', 'ok on my way'], ['đang qua', 'coming'], ['đợi mình 3 giây', 'give me 3 seconds'], ['oke gom lại', 'ok, grouping'], ['vào là mình theo', "go in, i'll follow"]];
const READY: readonly Pair[] = [['sẵn sàng rồi', 'ready'], ['vào thôi', "let's go"], ['oke chiến', 'ok, game on'], ['mình xong rồi, đợi bạn thôi', "i'm set, waiting on you"]];
const LAUGH: readonly Pair[] = [['=))', ':)'], ['haha', 'haha'], ['kkk', 'lol'], [':))', ':D']];
const AGREE: readonly Pair[] = [['ok', 'ok'], ['chốt', 'deal'], ['oke bạn', 'okay'], ['ừ vậy đi', "yeah let's do that"]];
const UNSURE: readonly Pair[] = [
  ['mình cũng chưa rõ nữa', 'not sure myself'], ['để vào trận xem sao', "let's see in game"], ['bạn chọn đi, mình theo', "your call, i'll follow"], ['chắc được đó', 'probably fine'],
];
const FALLBACK: readonly Pair[] = [['ừ nghe hợp lý', 'yeah makes sense'], ['oke để mình lo', 'ok, on it'], ['ừm', 'mm'], ['chuẩn', 'true'], ['ok để ý nhé', 'ok, noted']];
const SHIP: readonly Pair[] = [['tàu nào cũng được, bạn chọn đi', 'any ship works, you pick'], ['lấy con cấp cao nhất cho chắc', 'take the highest level one']];
const MAP: readonly Pair[] = [['map nào mình cũng chơi được', "i'm fine with any map"], ['map nào cũng được, miễn thắng', 'any map, as long as we win']];
const FOLLOW: readonly Pair[] = [['pick con nào mạnh giao tranh nha', 'pick something good in teamfights'], ['bạn quen con nào cứ lấy con đó', 'just take the hero you know best']];

const START: readonly Pair[] = [['chúc cả đội may mắn', 'good luck team'], ['gl nha mọi người', 'glhf'], ['đánh chắc tay nhé', "let's play it clean"]];
const ROLE_CALL: readonly Pair[] = [['mình {role} nha', "i'll take {role}"], ['{role} để mình', '{role} is mine'], ['mình giữ {role} cho', "i've got {role}"]];
const DIED: readonly Pair[] = [
  ['chết rồi, lỡ tay quá', 'dead, my bad'], ['bị bắt lẻ rồi', 'got caught alone'], ['đợi mình hồi sinh nhé', 'wait for my respawn'], ['ui thiếu tí máu nữa', 'argh, so close'], ['đừng vào, tụi nó đông', "don't go in, too many of them"],
  ['nó dame to thật', 'that hits hard'], ['mình ham quá', 'i got greedy'], ['cẩn thận, nó còn chiêu cuối đó', 'careful, the ultimate is still up'],
];
const KILLED: readonly Pair[] = [['một mạng nè', 'got one'], ['ngon', 'nice'], ['đẩy đường đi, nó chết rồi', "he's down, push"], ['hết máu mà còn đứng', 'no hp and still standing there'], ['chạy không kịp nha', "couldn't run fast enough"], ['tới lượt đứa khác', 'who is next'], ['đường này trống rồi', 'this lane is open now']];
const STREAK: readonly Pair[] = [['mình đang khỏe, đi theo mình', "i'm strong now, come with me"], ['vào tay rồi nha', "i'm warmed up now"]];
const ALLY_KILLED: readonly Pair[] = [['đẹp!', 'nice!'], ['hay quá bạn ơi', 'great play'], ['ngon lành', 'clean'], ['đỉnh vậy', 'wow, sharp']];
const ALLY_MULTI: readonly Pair[] = [['trời ơi gánh team luôn', 'you are carrying us'], ['quá đỉnh, đẩy nhà luôn đi', "insane, let's end it"]];
const ALLY_DIED: readonly Pair[] = [['không sao, mình giữ trụ cho', "it's ok, i'll hold the tower"], ['tí nữa đánh lại', "we'll get them next time"], ['mình cover đường cho bạn', "i'll cover your lane"]];
const TOWER_UP: readonly Pair[] = [['trụ đổ rồi, đẩy tiếp nào', 'tower down, keep pushing'], ['ăn trụ rồi, về mua đồ đi', 'tower taken, go buy items'], ['đẹp, đường mở rồi', 'nice, the lane is open']];
const TOWER_DOWN: readonly Pair[] = [['mất trụ rồi, thủ kỹ nha', 'lost a tower, defend well'], ['lùi về trụ trong đi', 'fall back to the next tower']];
const BOSS_UP: readonly Pair[] = [['ngon, có bùa rồi đẩy thôi', "nice, we have the buff, push"], ['ăn được boss rồi, gom lại nào', 'boss is ours, group up']];
const BOSS_DOWN: readonly Pair[] = [['tụi nó ăn boss rồi, thủ nhà đi', 'they took the boss, defend'], ['tránh giao tranh lúc này nha', 'avoid fights for now']];
const PING: Record<'attack' | 'retreat' | 'gather' | 'danger', readonly Pair[]> = {
  attack: [['ok vào', 'ok going in'], ['theo bạn', 'with you']],
  retreat: [['ok lùi', 'ok backing off'], ['về về', 'back, back']],
  gather: [['tới liền', 'on my way'], ['đang qua nè', 'coming']],
  danger: [['ok cẩn thận', 'ok, careful'], ['thấy rồi', 'i see it']],
};
const GG: readonly Pair[] = [['gg', 'gg'], ['gg wp', 'gg wp'], ['hay, làm ván nữa không', 'good game, one more?']];

/** Lower case, no diacritics: players often type Vietnamese without them. */
export function plain(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}

export type ChatIntent =
  | 'bot' | 'personal' | 'thanks' | 'sorry' | 'angry' | 'gg' | 'nice' | 'role' | 'ship' | 'map' | 'pick' | 'go' | 'ready' | 'laugh' | 'agree' | 'greet' | 'question' | 'other';

const LANES: readonly (readonly [ChatRole, RegExp])[] = [
  ['jungle', /\b(di rung|rung|jungle?r?|jg)\b/], ['mid', /\b(mid|duong giua|giua)\b/], ['top', /\b(top|duong tren|tren)\b/],
  ['bot', /\b(duong duoi|duoi|bot ?lane|di bot|adc|xa thu)\b/], ['roam', /\b(ho tro|support|sup|roam|sp)\b/],
];

/** The lane or job a message talks about, if any. */
export function roleIn(text: string): ChatRole | null {
  const t = plain(text);
  return LANES.find(([, re]) => re.test(t))?.[0] ?? null;
}

export function readIntent(raw: string): ChatIntent {
  const t = plain(raw);
  if (/nguoi that|that hay (la )?(bot|may)|\brobot\b|\bAI\b/.test(t) || /\bnguoi hay (la )?(bot|may)\b/.test(t)) return 'bot';
  if (/\b(la|phai|toan|may|you|u|r)\b[^?]*\bbots?\b/.test(t) && !/\b(di|lane|duong) bot\b|bot ?lane/.test(t)) return 'bot';
  if (/\bbots?\b ?(a|ah|ha|h|ko|k|khong|dung khong|phai khong)?\?*$/.test(t) && !/\b(di|lane|duong) bot\b/.test(t)) return 'bot';
  if (/real (person|human|player)|are you (real|human)/.test(t)) return 'bot';
  if (/bao nhieu tuoi|may tuoi|nam hay nu|o dau (vay|the|do|a)|que o|facebook|zalo|so dien thoai|how old|where are you from|boy or girl/.test(t)) return 'personal';
  if (/\b(cam on|thanks?|thank you|tks|ty|thx)\b/.test(t)) return 'thanks';
  if (/\b(xin loi|sorry|sr|my bad|loi minh)\b/.test(t)) return 'sorry';
  if (/\b(ngu|oc|ga (the|vay|qua)|noob|feed|phe|bao team|trash|kem (the|vay|qua)|dm|vl|vcl|wtf)\b/.test(t)) return 'angry';
  if (/\b(gg|ggwp|wp|bye|tam biet)\b/.test(t)) return 'gg';
  if (/\b(hay (qua|the|day|do)|dinh|gioi|dep|nice|good job|well played|pro|xin so|xuat sac)\b/.test(t)) return 'nice';
  if (roleIn(t)) return 'role';
  if (/\b(tau|thuyen|chien ham|ship)\b/.test(t)) return 'ship';
  if (/\b(map|ban do)\b/.test(t)) return 'map';
  if (/\b(pick|chon tuong|tuong nao|lay con|choi con|hero)\b/.test(t)) return 'pick';
  if (/\b(gank|combat|giao tranh|gom|day|push|rong|kraken|bach tuoc|boss|len|help|cuu|giup|qua day|danh di|all in)\b/.test(t)) return 'go';
  if (/\b(san sang|ready|bat dau|start|vao tran|vao di|vao thoi|go|chien)\b/.test(t)) return 'ready';
  if (/(:|=)\)+|\b(ha){2,}\b|\bk{2,}\b|\bhi(hi)+\b|\blol\b|\blmao\b/.test(t)) return 'laugh';
  if (/^(ok|oke|okay|okie|uh|u|um|dc|duoc|yes|yeah|chot|dong y)\b/.test(t)) return 'agree';
  if (/\b(hi|hello|helo|hey|yo|alo|chao|xin chao|hallo)\b/.test(t)) return 'greet';
  if (/\?|\b(sao|gi|nao|ai|dau|khong|ko|chua|what|who|why|how|where)\b/.test(t)) return 'question';
  return 'other';
}

const REPLIES: Record<Exclude<ChatIntent, 'role'>, readonly Pair[]> = {
  bot: BOT_TRUTH, personal: PERSONAL, thanks: THANKS, sorry: SORRY, angry: CALM, gg: GG, nice: NICE, ship: SHIP, map: MAP, pick: FOLLOW,
  go: GO, ready: READY, laugh: LAUGH, agree: AGREE, greet: GREET, question: UNSURE, other: FALLBACK,
};
/** How often somebody answers at all. Real teammates let small remarks pass. */
const ANSWER: Partial<Record<ChatIntent, number>> = { laugh: 0.55, agree: 0.3, other: 0.5, nice: 0.75, gg: 0.9 };
const CHIME_IN: Partial<Record<ChatIntent, number>> = { greet: 0.55, laugh: 0.3, ready: 0.45, gg: 0.6, go: 0.3 };

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Every bot keeps its own habits: some write with capitals, some stretch words, some add a laugh. */
export function inOwnVoice(uid: string, [vi, en]: Pair, roll: number): BotLine {
  const habit = hash(uid) % 6;
  const fit = (s: string, tail: string) => {
    let out = habit === 0 || habit === 4 ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    if (habit === 1 && roll < 0.35 && s.length > 8 && !/[)?!.]$/.test(s)) out += tail;
    if (habit === 2 && !/[)?!.]$/.test(s) && roll < 0.3) out += '!';
    return out;
  };
  let text = fit(vi, ' =))');
  if (habit === 3) text = text.replace(/\bkhông\b/g, 'ko').replace(/\bđược\b/g, 'đc').replace(/\bmình\b/g, 'mk').replace(/\brồi\b/g, 'r');
  if (habit === 5) text = text.replace(/ nha$/, ' nhaa').replace(/ nhé$/, ' nhá');
  return { text, textEn: fit(en, ' :)') };
}

export interface BotChatMemory {
  /** Lines already said here, so nobody repeats another. */
  said: string[];
  pending: PendingBotLine[];
  /** No unprompted line before this moment. */
  quietUntilMs: number;
  greeted: boolean;
  chats: number;
}

export function createBotChat(nowMs: number): BotChatMemory {
  return { said: [], pending: [], quietUntilMs: nowMs, greeted: false, chats: 0 };
}

export class BotChatter {
  constructor(private readonly rng: () => number = Math.random) {}

  private one<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.rng() * list.length))];
  }

  /** Queues a line with the time a person would need to read, think and type it. */
  say(mem: BotChatMemory, uid: string, pool: readonly Pair[], nowMs: number, opts: { fill?: ChatRole; after?: number } = {}): PendingBotLine | null {
    const fresh = pool.filter((p) => !mem.said.includes(p[0]));
    if (fresh.length === 0 && pool.length > 2) return null;
    const pair = this.one(fresh.length ? fresh : pool);
    mem.said.push(pair[0]);
    if (mem.said.length > 10) mem.said.shift();
    const role = opts.fill;
    const filled: Pair = role ? [pair[0].replace('{role}', ROLE_VI[role]), pair[1].replace('{role}', ROLE_EN[role])] : pair;
    const line = inOwnVoice(uid, filled, this.rng());
    const typing = 700 + line.text.length * 62 + this.rng() * 1300;
    const after = Math.max(nowMs + (opts.after ?? 0), ...mem.pending.map((p) => p.dueAtMs));
    const item = { uid, ...line, dueAtMs: Math.round(after + typing) };
    mem.pending.push(item);
    return item;
  }

  /** A player wrote something: one bot answers, sometimes a second one joins. */
  answer(mem: BotChatMemory, bots: readonly BotTalker[], text: string, nowMs: number): void {
    if (bots.length === 0 || mem.pending.length > 3) return;
    const intent = readIntent(text);
    if (this.rng() > (ANSWER[intent] ?? 1)) return;
    mem.chats += 1;
    mem.quietUntilMs = nowMs + 9_000;
    if (intent === 'role') {
      const role = roleIn(text)!;
      const owner = bots.find((b) => b.role === role);
      if (/\?|\bai\b|\bwho\b/.test(plain(text)) && owner) this.say(mem, owner.uid, ROLE_CALL, nowMs, { fill: role });
      else this.say(mem, (bots.find((b) => b.role !== role) ?? bots[0]).uid, AGREE, nowMs);
      return;
    }
    const first = bots[(mem.chats + Math.floor(this.rng() * bots.length)) % bots.length];
    this.say(mem, first.uid, REPLIES[intent], nowMs);
    const others = bots.filter((b) => b !== first);
    if (others.length && this.rng() < (CHIME_IN[intent] ?? 0)) this.say(mem, this.one(others).uid, REPLIES[intent], nowMs);
  }

  /** Waiting room and draft: a hello, then a remark now and then while people wait. */
  idle(mem: BotChatMemory, bots: readonly BotTalker[], nowMs: number): void {
    if (bots.length === 0 || mem.pending.length > 0 || nowMs < mem.quietUntilMs) return;
    if (!mem.greeted) {
      mem.greeted = true;
      const first = this.one(bots);
      this.say(mem, first.uid, GREET, nowMs);
      const others = bots.filter((b) => b !== first);
      if (others.length && this.rng() < 0.6) this.say(mem, this.one(others).uid, GREET, nowMs);
    } else if (this.rng() < 0.7) {
      this.say(mem, this.one(bots).uid, SMALL_TALK, nowMs);
    }
    mem.quietUntilMs = nowMs + 14_000 + this.rng() * 16_000;
  }

  /** Lines whose typing time is over, oldest first. */
  due(mem: BotChatMemory, nowMs: number): PendingBotLine[] {
    if (mem.pending.length === 0) return [];
    const out = mem.pending.filter((p) => p.dueAtMs <= nowMs);
    if (out.length) mem.pending = mem.pending.filter((p) => p.dueAtMs > nowMs);
    return out;
  }

  // ------------------------------------------------------------------------------------------ in a match
  matchStart(mem: BotChatMemory, bots: readonly BotTalker[], nowMs: number): void {
    if (bots.length === 0) return;
    mem.greeted = true;
    this.say(mem, this.one(bots).uid, START, nowMs, { after: 1_800 });
    for (const b of bots.filter((x) => x.role === 'jungle' || x.role === 'mid').slice(0, 2)) this.say(mem, b.uid, ROLE_CALL, nowMs, { fill: b.role });
    mem.quietUntilMs = nowMs + 24_000;
  }

  /** What a team's bots say about something that just happened. `mine` = our team did it. */
  matchEvent(
    mem: BotChatMemory,
    bots: readonly BotTalker[],
    ev: { kind: string; mine: boolean; actorUid?: string; targetUid?: string; killStreak?: number; multiKill?: number; boss?: boolean },
    nowMs: number
  ): void {
    if (bots.length === 0 || mem.pending.length > 1) return;
    const big = ev.kind === 'tower_destroyed' || Boolean(ev.boss) || (ev.multiKill ?? 0) >= 3;
    if (nowMs < mem.quietUntilMs - (big ? 9_000 : 0)) return;
    const actor = bots.find((b) => b.uid === ev.actorUid);
    const target = bots.find((b) => b.uid === ev.targetUid);
    const other = this.one(bots.filter((b) => b !== actor && b !== target).concat(actor ?? target ?? bots[0]).slice(0, 4));
    let said: PendingBotLine | null = null;
    if (ev.kind === 'hero_kill') {
      if (ev.mine && actor) said = this.rng() < 0.45 ? this.say(mem, actor.uid, (ev.killStreak ?? 0) >= 3 ? STREAK : KILLED, nowMs) : null;
      else if (ev.mine) said = this.rng() < 0.7 ? this.say(mem, other.uid, (ev.multiKill ?? 0) >= 3 ? ALLY_MULTI : ALLY_KILLED, nowMs) : null;
      else if (target) said = this.rng() < 0.5 ? this.say(mem, target.uid, DIED, nowMs) : null;
      else said = this.rng() < 0.55 ? this.say(mem, other.uid, ALLY_DIED, nowMs) : null;
    } else if (ev.kind === 'tower_destroyed') said = this.say(mem, other.uid, ev.mine ? TOWER_UP : TOWER_DOWN, nowMs);
    else if (ev.kind === 'monster_slain' && ev.boss) said = this.say(mem, other.uid, ev.mine ? BOSS_UP : BOSS_DOWN, nowMs);
    if (said) mem.quietUntilMs = nowMs + 13_000 + this.rng() * 12_000;
  }

  ping(mem: BotChatMemory, bots: readonly BotTalker[], type: keyof typeof PING, nowMs: number): void {
    if (bots.length === 0 || mem.pending.length > 0 || nowMs < mem.quietUntilMs - 8_000 || this.rng() > 0.6) return;
    this.say(mem, this.one(bots).uid, PING[type], nowMs);
    mem.quietUntilMs = nowMs + 10_000;
  }
}

const SHIP_PITCH: readonly Pair[] = [
  ['lấy {ship} đi, hợp đội mình đó', 'take {ship}, fits our team'], ['mình vote {ship} nha', "i'm voting {ship}"], ['{ship} ổn nhất rồi', '{ship} is our best one'], ['đi {ship} cho chắc', "let's go safe with {ship}"],
];
/** What a bot says when it votes for the team ship. */
export function shipPitch(uid: string, ship: string, rng: () => number = Math.random): BotLine {
  const [vi, en] = SHIP_PITCH[Math.min(SHIP_PITCH.length - 1, Math.floor(rng() * SHIP_PITCH.length))];
  return inOwnVoice(uid, [vi.replace('{ship}', ship), en.replace('{ship}', ship)], rng());
}

/** "[BOT] minhquan2k4" -> { bot: true, name: "minhquan2k4" }, so screens can show the tag as a small chip. */
export function splitBotName(name: string): { bot: boolean; name: string } {
  return name.startsWith('[BOT] ') ? { bot: true, name: name.slice(6) } : { bot: false, name };
}
