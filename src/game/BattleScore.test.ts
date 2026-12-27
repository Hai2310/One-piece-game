import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { getCharactersData } from './specsLoader';
import { skillVoice, voiceKeys } from './BattleScore';
import type { SkillSlot } from './types';

test('each playable form and skill has a Japanese call, including Snakeman', () => {
  const names = new Set<string>();
  for (const hero of getCharactersData().characters) {
    for (const form of hero.forms.keys()) {
      for (const snake of hero.id === 'luffy_post_ts' && form === 3 ? [false, true] : [false]) {
        for (const slot of Object.keys(voiceKeys) as SkillSlot[]) {
          const name = skillVoice(hero.id, form, snake, slot);
          assert.ok(!names.has(name), name);
          names.add(name);
          assert.ok(statSync('public/assets/audio/act_v2/' + name + '.mp3').size > 1500, name);
        }
      }
    }
  }
});

test('all festival score assets and the impact bank are packaged', () => {
  for (const name of ['harbor', 'boarding', 'grandline', 'wano', 'marineford', 'dressrosa', 'egghead', 'elbaf', 'impacts']) {
    assert.ok(statSync('public/assets/audio/revel/' + name + '.mp3').size > 100000, name);
  }
});
