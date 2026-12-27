import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { cryFile, freshTake, voiceTrim } from './BattleScore';
import { getCharactersData } from './specsLoader';

test('every hero has its own cries, ultimate leads, moods and attack shouts', () => {
  const names = ['c0', 'c1', 'c2', 'c3', 'c4', 'u0', 'u1', 'go', 'low', 'win', 'g0', 'g1', 'g2', 'g3', 'g4', 'g5'];
  for (const hero of getCharactersData().characters) {
    for (const name of names) {
      const file = 'public/assets/audio/act_v2/' + cryFile(hero.id, name) + '.mp3';
      assert.ok(statSync(file).size > 1500, file);
    }
  }
});

test('the same take never plays twice in a row and all of them come up', () => {
  const seen = new Set<number>();
  let last: number | undefined;
  for (let i = 0; i < 400; i++) {
    const next = freshTake(last, 5);
    assert.ok(next >= 0 && next < 5 && next !== last);
    seen.add(next);
    last = next;
  }
  assert.equal(seen.size, 5);
});

test('quiet and loud recordings meet at one loudness, silence is left alone', () => {
  const tone = (level: number) => Float32Array.from({ length: 24000 }, (_, i) => level * Math.sin(i * 0.06) * (i % 12000 < 9000 ? 1 : 0));
  const out = [0.17, 0.25, 0.34].map((level) => level * voiceTrim(tone(level), 24000));
  assert.ok(Math.max(...out) - Math.min(...out) < 0.02, out.join(' '));
  assert.equal(voiceTrim(new Float32Array(24000), 24000), 1);
  assert.ok(voiceTrim(tone(0.01), 24000) <= 1.8);
});
