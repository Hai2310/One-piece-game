import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

process.env.GRANDLINE_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-feedback-test-'));
const { MIN_RATINGS_FOR_AVERAGE, addFeedback, listFeedback, publicReviews, setFeedbackStatus } = await import('./feedbackService.ts');
const from = (n: number) => ({ uid: null, ipHash: `ip${n}` });

test('a rating is stored, stays private until approved, and never shows the contact', async () => {
  await addFeedback({ stars: 4, topic: 'hero', text: '  Zoro chém rất đã tay \u202e nhé  ', name: 'An', contact: 'an@players.dev', lang: 'vi' }, from(1));
  const [r] = listFeedback();
  assert.equal(r.text, 'Zoro chém rất đã tay nhé');
  assert.equal('ipHash' in r, false);
  assert.deepEqual(publicReviews(), { reviews: [], count: 1, average: null });
  await setFeedbackStatus(r.id, 'shown');
  const shown = publicReviews().reviews;
  assert.equal(shown.length, 1);
  assert.equal(JSON.stringify(shown).includes('players.dev'), false);
  assert.ok(fs.readFileSync(path.join(process.env.GRANDLINE_DATA_DIR!, 'feedback.json'), 'utf8').includes('Zoro'));
});

test('what makes no sense is refused', async () => {
  for (const body of [null, {}, { stars: 0, text: 'dài hơn mười ký tự' }, { stars: 6, text: 'dài hơn mười ký tự' }, { stars: 5, text: 'ngắn' }, { stars: '5x', text: 'dài hơn mười ký tự' }])
    await assert.rejects(addFeedback(body, from(2)));
  await addFeedback({ stars: 5, text: 'x'.repeat(5_000), topic: 'nonsense' }, from(2));
  assert.equal(listFeedback()[0].text.length, 1_200);
  assert.equal(listFeedback()[0].topic, 'other');
  await assert.rejects(setFeedbackStatus('nobody', 'shown'));
});

test('five a day from one place, and the average counts every rating', async () => {
  for (let i = 0; i < 5; i++) await addFeedback({ stars: 1, text: `góp ý số ${i} của tôi` }, from(3));
  await assert.rejects(addFeedback({ stars: 1, text: 'góp ý số sáu của tôi' }, from(3)), /5 góp ý/);
  await addFeedback({ stars: 3, text: 'cùng một câu góp ý' }, from(4));
  await assert.rejects(addFeedback({ stars: 3, text: 'cùng một câu góp ý' }, from(4)), /đã được gửi/);
  while (publicReviews().count < MIN_RATINGS_FOR_AVERAGE) await addFeedback({ stars: 5, text: `thêm một góp ý ${publicReviews().count}` }, from(10 + publicReviews().count));
  // 4 + 5 + 5×1 + 3 + 2×5
  assert.equal(publicReviews().average, 2.7);
});
