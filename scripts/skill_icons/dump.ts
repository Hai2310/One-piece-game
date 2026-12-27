// Writes the moves of the game as lists for jobs.mjs:  npx tsx scripts/skill_icons/dump.ts
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getCharacterSpec } from '../../src/game/specsLoader';
import { ALL_FIGHTER_IDS, SKILL_SCROLL_CATALOG } from '../../shared/economyCatalog';
import { COMBO_TECHNIQUE_CATALOG, CUSTOM_SKILL_CATALOG } from '../../shared/customSkillsCatalog';

type Moves = Record<string, { name: string; type: string }>;
const work = process.env.ICON_WORK || path.join(os.tmpdir(), 'skill_icons');
fs.mkdirSync(work, { recursive: true });
const list = (moves: Moves) => Object.entries(moves).map(([slot, move]) => [slot, move.name, move.type]);

const slots: unknown[] = [];
for (const h of ALL_FIGHTER_IDS) {
  const forms = getCharacterSpec(h as never).forms as unknown as {
    id: string; skills: Moves; conditionalSkills?: Moves; subModeSkills?: Record<string, Moves>;
  }[];
  forms.forEach((form, t) => {
    const add = (moves: Moves, sub?: string) =>
      slots.push({ h, t, f: form.id, sub, s: list(moves), c: list(form.conditionalSkills ?? {}) });
    add(form.skills);
    // Boundman uses the moves of the form itself; every other mode has its own set.
    for (const [mode, moves] of Object.entries(form.subModeSkills ?? {})) if (mode !== 'boundman') add(moves, mode);
  });
}
const save = (name: string, data: unknown) => fs.writeFileSync(path.join(work, name), JSON.stringify(data));
save('slots.json', slots);
save('shop.json', CUSTOM_SKILL_CATALOG);
save('scrolls.json', SKILL_SCROLL_CATALOG);
save('combos.json', COMBO_TECHNIQUE_CATALOG);
console.log(slots.length, 'forms,', CUSTOM_SKILL_CATALOG.length, 'shop moves,', SKILL_SCROLL_CATALOG.length, 'scrolls,', COMBO_TECHNIQUE_CATALOG.length, 'combos →', work);
