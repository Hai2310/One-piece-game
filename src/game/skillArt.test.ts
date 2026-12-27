import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_FIGHTER_IDS, SKILL_SCROLL_CATALOG } from '../../shared/economyCatalog';
import { COMBO_TECHNIQUE_CATALOG, CUSTOM_SKILL_CATALOG, isSkillCompatibleWithForm } from '../../shared/customSkillsCatalog';
import { shopSkillArt, skillArt, specialArt } from './skillArt';
import { getCharacterSpec } from './specsLoader';
import type { CharacterId, ConditionalSkillId, SkillSlot } from './types';

/** Every place a picture is asked for, with the move it stands for. */
function pictures(): Map<string, string> {
  const list = new Map<string, string>();
  const add = (url: string | undefined, move: string) => {
    assert.ok(url, move);
    const file = 'public' + url.split('?')[0];
    assert.ok(!list.has(file), `${file} stands for "${list.get(file)}" and "${move}"`);
    list.set(file, move);
  };
  for (const id of ALL_FIGHTER_IDS as CharacterId[]) {
    const { forms } = getCharacterSpec(id);
    forms.forEach((form, i) => {
      for (const slot of Object.keys(form.skills) as SkillSlot[]) add(skillArt(id, i, slot, form.id), form.skills[slot].name);
      const snake = form.subModeSkills?.snakeman;
      for (const slot of Object.keys(snake ?? {}) as SkillSlot[]) add(skillArt(id, i, slot, form.id, 'snakeman'), snake![slot].name);
    });
    for (const move of Object.keys(forms[0].conditionalSkills ?? {}) as ConditionalSkillId[]) add(specialArt(id, move), `${id} ${move}`);
  }
  for (const item of [...CUSTOM_SKILL_CATALOG, ...SKILL_SCROLL_CATALOG, ...COMBO_TECHNIQUE_CATALOG]) add(shopSkillArt(item.id), item.id);
  return list;
}

test('every move, scroll, combo and shop skill has its own picture', () => {
  const seen = new Map<string, string>();
  const list = pictures();
  assert.ok(list.size > 1100, String(list.size));
  for (const [file, move] of list) {
    assert.ok(existsSync(file), `${move}: ${file} is missing (see scripts/skill_icons)`);
    const data = readFileSync(file);
    assert.equal(data.toString('latin1', 0, 4) + data.toString('latin1', 8, 12), 'RIFFWEBP', file);
    assert.ok(data.length > 2500 && data.length < 32_000, `${file}: ${data.length} bytes`);
    const mark = createHash('sha1').update(data).digest('hex');
    assert.ok(!seen.has(mark), `${file} looks exactly like ${seen.get(mark)}`);
    seen.set(mark, file);
  }
});

test('every skill and scroll that is sold can be used by its hero in some form', () => {
  const forms = (id: string) => getCharacterSpec(id as CharacterId).forms;
  for (const skill of CUSTOM_SKILL_CATALOG) {
    for (const hero of skill.recommendedFighters ?? []) {
      const fits = forms(hero).some((form, i) => (['boundman', 'snakeman'] as const)
        .some((mode) => isSkillCompatibleWithForm(skill, hero as CharacterId, form.id, i, mode)));
      assert.ok(fits, `${hero} can never use ${skill.id}`);
    }
  }
  for (const scroll of SKILL_SCROLL_CATALOG) {
    assert.ok(scroll.minFormTier < forms(scroll.fighterId).length, `${scroll.fighterId} never reaches form ${scroll.minFormTier} for ${scroll.id}`);
  }
});
