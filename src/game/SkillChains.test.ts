import assert from 'node:assert/strict';
import test from 'node:test';
import { SkillChains, skillBeat } from './SkillChains';

test('each key combo maps to its own slot; taps and repeats no longer rotate moves', () => {
  assert.equal(skillBeat('Q', undefined).slot, 'U_neutral');
  assert.equal(skillBeat('Q', 'W').slot, 'W_U');
  assert.equal(skillBeat('Q', 'S').slot, 'S_U');
  assert.equal(skillBeat('E', undefined).slot, 'I_neutral');
  assert.equal(skillBeat('E', 'W', 3, 3).slot, 'W_I');
  assert.equal(skillBeat('E', 'S', 2, 2).slot, 'S_I');

  const hero = { canAct: () => true, activeAttack: null } as never;
  const c = new SkillChains();
  c.tap(hero, 'W', 0);
  c.tap(hero, 'W', 100);
  c.press(hero, 'Q', undefined, 200); // tapped W just before: W+Q
  c.press(hero, 'Q', undefined, 210); // mashing does not queue more
  assert.equal(c.ready(hero, 220)?.slot, 'W_U');
  assert.equal(c.ready(hero, 230), undefined);
  c.press(hero, 'Q', undefined, 2000); // tap expired: plain Q, not a second beat
  assert.equal(c.ready(hero, 2010)?.slot, 'U_neutral');
  c.press(hero, 'E', 'S', 2100);
  assert.equal(c.ready(hero, 2110)?.slot, 'S_I');
});
