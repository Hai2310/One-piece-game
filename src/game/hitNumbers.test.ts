import assert from 'node:assert/strict';
import test from 'node:test';
import { HIT } from '../../shared/mobaFeed.ts';
import { DIGITS, planSheet, SHEET_SIZE, sheetOf, SIGNS, WORDS, type Word } from './hitNumberSheet.ts';
import { groupOf, HitNumbers, KINDS, kindOfHit, poseOf, sizeOfAmount, themedPaint, type Pose } from './hitNumbers.ts';

/** Close to the real Oswald: capitals just under half as wide as the size, marks above and below. */
const plan = planSheet((text, px) => ({
  width: text.length * px * 0.48,
  cap: px * 0.81,
  over: text.length > 1 ? px * 0.24 : 0,
  under: text.length > 1 ? px * 0.2 : 0,
}));

test('every digit, word and sign gets its own place on the sheet', () => {
  const slots = [...plan.digits, ...plan.words.map((w) => w.slot), ...plan.signs.map((s) => s.slot)];
  assert.equal(slots.length, DIGITS.length + 2 * Object.keys(WORDS).length + SIGNS.length);
  for (const s of slots) {
    assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= SHEET_SIZE && s.y + s.h <= SHEET_SIZE, `out of the sheet at ${s.x},${s.y}`);
  }
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const [a, b] = [slots[i], slots[j]];
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${i} over ${j}`);
    }
  }
  assert.ok(sheetOf(plan));
});

test('the most special thing about a hit decides how it looks', () => {
  assert.equal(kindOfHit(0, false), 'plain');
  assert.equal(kindOfHit(HIT.skill, false), 'skill');
  assert.equal(kindOfHit(HIT.skill | HIT.crit, false), 'crit');
  assert.equal(kindOfHit(HIT.ult | HIT.shieldBreak, false), 'ult');
  assert.equal(kindOfHit(HIT.skill | HIT.shieldBreak, false), 'shatter');
  assert.equal(kindOfHit(HIT.shielded, false), 'soaked');
  assert.equal(kindOfHit(HIT.ult | HIT.crit, true), 'haki');
  assert.ok(KINDS.haki.size > KINDS.crit.size && KINDS.crit.size > KINDS.skill.size && KINDS.skill.size > KINDS.plain.size);
  for (const kind of Object.values(KINDS)) if (kind.word) assert.ok((WORDS as Record<Word, unknown>)[kind.word]);
  assert.notEqual(groupOf(HIT.ult), groupOf(HIT.skill));
  assert.equal(groupOf(HIT.skill), groupOf(HIT.skill | HIT.crit), 'a crit joins the number of its own skill');
});

test('numbers are born, stay readable and leave', () => {
  const pose: Pose = { x: 0, y: 0, scale: 1, alpha: 1, turn: 0 };
  for (const [name, { motion, life }] of Object.entries(KINDS)) {
    const mid = { ...poseOf(motion, life, life / 2, life / 2, 1, pose) };
    assert.ok(mid.alpha > 0.95 && mid.scale > 0.9 && mid.scale < 1.15, `${name} in the middle`);
    assert.ok(poseOf(motion, life, life, life, 1, pose).alpha < 1e-6, `${name} at the end`);
    for (let t = 0; t <= life; t += 0.01) {
      const p = poseOf(motion, life, t, t, -1, pose);
      assert.ok(Object.values(p).every(Number.isFinite) && Math.hypot(p.x, p.y) < 0.12, `${name} at ${t}`);
    }
  }
  assert.ok(sizeOfAmount(5) >= 0.88 && sizeOfAmount(100) === 1 && sizeOfAmount(1000) > 1.1 && sizeOfAmount(1e6) <= 1.32);
  for (const colour of [0x000000, 0xffffff, 0x222222, 0xff2200]) {
    assert.ok(themedPaint(colour).every(Number.isFinite), 'any hero colour gives a readable paint');
  }
});

test('numbers on the same spot step aside and the strongest keeps its place', () => {
  const numbers = new HitNumbers();
  numbers.useSheet(sheetOf(plan));
  const at = { x: 0, y: 2, z: 0 };
  for (let i = 0; i < 5; i++) numbers.hit({ key: `hero${i}`, at, dmg: 187 + i, f: HIT.skill });
  numbers.hit({ key: 'burnt', at, dmg: 41, f: HIT.burn });
  numbers.hit({ key: 'king', at, dmg: 1240, f: HIT.ult | HIT.crit, haki: true });
  numbers.update(0.02);
  const centre = (_: unknown, out: { x: number; y: number }) => { out.x = 0; out.y = 0; return true; };
  const boxes = numbers.spread(centre, 1.78);
  assert.equal(boxes.length, 7);
  assert.ok(Math.abs(boxes[0].x) < 0.03 && Math.abs(boxes[0].y) < 0.06, 'the royal haki number stays on the target');
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      assert.ok(Math.abs(a.x - b.x) >= a.w + b.w - 0.004 || Math.abs(a.y - b.y) >= a.h + b.h - 0.004, `number ${i} covers number ${j}`);
    }
  }
  const edge = numbers.spread((_, out) => { out.x = 0.95; out.y = 0.6; return true; }, 1.78);
  assert.ok(edge.every((b) => b.x + b.w < 0.89 && b.y + b.h <= 0.4001), 'nothing is cut off at the edge of the picture');
  numbers.dispose();
});

test('no number stands on a hero, and it is gone quickly', () => {
  const heroes = [{ x: 0, y: 0, w: 0.05, h: 0.11 }, { x: -0.17, y: 0, w: 0.05, h: 0.11 }];
  for (const f of [0, HIT.skill, HIT.skill | HIT.crit, HIT.ult]) {
    const numbers = new HitNumbers();
    numbers.useSheet(sheetOf(plan));
    numbers.hit({ key: 'p2', at: { x: 0, y: 2, z: 0 }, dmg: 684, f, side: 1 });
    for (let t = 0; t < 0.4; t += 0.02) {
      numbers.update(0.02);
      for (const b of numbers.spread((_, out) => { out.x = 0; out.y = 0.05; return true; }, 1.78, 1, 1, heroes)) {
        for (const h of heroes) {
          assert.ok(Math.abs(b.x - h.x) >= b.w + h.w - 0.004 || Math.abs(b.y - h.y) >= b.h + h.h - 0.004, `flags ${f} at ${t.toFixed(2)}`);
        }
      }
    }
    numbers.dispose();
  }
  for (const kind of ['plain', 'skill', 'crit', 'ult', 'haki'] as const) assert.ok(KINDS[kind].life <= 0.8, kind);
});
