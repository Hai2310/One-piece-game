// Copies the drawn pictures into the game: node scripts/skill_icons/install.mjs   (then raise VERSION in src/game/skillArt.ts)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, WORK } from './paths.mjs';

const jobs = JSON.parse(fs.readFileSync(path.join(WORK, 'jobs.json'), 'utf8')), to = path.join(ROOT, 'public/assets/skills');
let copied = 0; const without = [];
for (const j of jobs) {
  const from = path.join(WORK, 'out', `${j.id}.webp`), file = path.join(to, `${j.to}.webp`);
  if (fs.existsSync(from)) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(from, file); copied++; }
  else if (!fs.existsSync(file)) without.push(j.id);
}
console.log(copied, 'copied;', without.length, 'moves without a picture', without.slice(0, 20).join(' '));
