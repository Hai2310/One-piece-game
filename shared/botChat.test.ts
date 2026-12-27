import assert from 'node:assert/strict';
import test from 'node:test';
import { BotChatter, createBotChat, readIntent, roleIn, splitBotName, type BotTalker } from './botChat';

const seeded = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const TEAM: BotTalker[] = [{ uid: 'a', role: 'jungle' }, { uid: 'b', role: 'mid' }, { uid: 'c', role: 'top' }, { uid: 'd', role: 'roam' }];

test('reads Vietnamese with and without accents, and English', () => {
  const cases: [string, string][] = [
    ['Chào mọi người', 'greet'], ['chao ae', 'greet'], ['hello', 'greet'], ['bạn là bot à?', 'bot'], ['toan bot the', 'bot'], ['are you a bot?', 'bot'], ['người thật hay máy vậy', 'bot'],
    ['ai đi rừng?', 'role'], ['minh di mid nhe', 'role'], ['mình đi bot lane', 'role'], ['cảm ơn nha', 'thanks'], ['xin lỗi mn', 'sorry'], ['chơi ngu thế', 'angry'], ['gg wp', 'gg'],
    ['hay quá', 'nice'], ['gom lại đánh rồng', 'go'], ['help mình với', 'go'], ['sẵn sàng chưa', 'ready'], ['=)))', 'laugh'], ['haha', 'laugh'], ['ok', 'agree'], ['map nào đây', 'map'], ['bạn bao nhiêu tuổi', 'personal'],
  ];
  for (const [text, want] of cases) assert.equal(readIntent(text), want, text);
  assert.equal(roleIn('cho mình đường giữa'), 'mid');
  assert.equal(roleIn('hôm nay trời đẹp'), null);
});

test('a bot asked whether it is human always says it is a bot, in both languages', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const mem = createBotChat(0);
    const talk = new BotChatter(seeded(seed));
    talk.answer(mem, TEAM, 'bạn là người thật hay bot vậy?', 0);
    assert.equal(mem.pending.length >= 1, true);
    for (const line of mem.pending) {
      assert.match(line.text.toLowerCase(), /bot/);
      assert.match(line.textEn.toLowerCase(), /bot/);
    }
  }
});

test('no line ever claims to be a real person', () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const talk = new BotChatter(seeded(seed * 7));
    const mem = createBotChat(0);
    talk.idle(mem, TEAM, 0);
    for (const msg of ['chào', 'ai đi mid?', 'hay quá', 'sao thua hoài', 'ở đâu vậy', 'ok', 'tàu nào']) {
      mem.pending = [];
      talk.answer(mem, TEAM, msg, 0);
      mem.pending.forEach((l) => seen.add(`${l.text}|${l.textEn}`));
    }
  }
  assert.ok(seen.size > 60, `only ${seen.size} different lines`);
  for (const l of seen) assert.doesNotMatch(l.toLowerCase(), /người thật|real (person|human)|i'?m human|not a bot|không phải bot/);
});

test('answers take typing time, come one after another and do not repeat', () => {
  const talk = new BotChatter(seeded(5));
  const mem = createBotChat(0);
  const texts: string[] = [];
  let now = 0;
  for (let i = 0; i < 12; i++) {
    talk.answer(mem, TEAM, 'chào', now);
    let last = now;
    for (const l of mem.pending) {
      assert.ok(l.dueAtMs - last > 700, 'typed too fast');
      last = l.dueAtMs;
    }
    assert.equal(talk.due(mem, now + 200).length, 0);
    now += 20_000;
    texts.push(...talk.due(mem, now).map((l) => l.text));
    assert.equal(mem.pending.length, 0);
  }
  for (let i = 1; i < texts.length; i++) assert.notEqual(texts[i], texts[i - 1]);
});

test('the bot that owns the lane answers who plays it', () => {
  const talk = new BotChatter(seeded(9));
  const mem = createBotChat(0);
  talk.answer(mem, TEAM, 'ai đi rừng thế?', 0);
  assert.equal(mem.pending[0].uid, 'a');
  assert.match(mem.pending[0].text, /đi rừng/i);
  assert.match(mem.pending[0].textEn, /jungle/i);
});

test('match talk stays rare however busy the fight is', () => {
  const talk = new BotChatter(seeded(3));
  const mem = createBotChat(0);
  talk.matchStart(mem, TEAM, 0);
  let lines = 0;
  for (let t = 0; t < 600_000; t += 500) {
    if (t % 4_000 === 0) talk.matchEvent(mem, TEAM, { kind: 'hero_kill', mine: t % 8_000 === 0, actorUid: 'a', targetUid: 'b' }, t);
    lines += talk.due(mem, t).length;
  }
  assert.ok(lines > 12 && lines < 45, `${lines} lines in ten minutes`);
});

test('the public tag can be split from the name', () => {
  assert.deepEqual(splitBotName('[BOT] mochi77'), { bot: true, name: 'mochi77' });
  assert.deepEqual(splitBotName('Hoa'), { bot: false, name: 'Hoa' });
});
