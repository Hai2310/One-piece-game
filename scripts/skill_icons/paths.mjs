import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

/** Folder of the generator, the project, and the working folder (lists and drawn pictures; safe to delete). */
export const HERE = import.meta.dirname;
export const ROOT = path.resolve(HERE, '../..');
export const WORK = process.env.ICON_WORK || path.join(os.tmpdir(), 'skill_icons');
fs.mkdirSync(path.join(WORK, 'out'), { recursive: true });
