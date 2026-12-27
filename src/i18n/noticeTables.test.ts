import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';
import { ALL_FIGHTER_IDS, RUNE_CATALOG, SKIN_CATALOG } from '../../shared/economyCatalog';
import { PETS_CATALOG } from '../../shared/petsCatalog';
import { SHIPS_CATALOG } from '../../shared/shipsCatalog';
import { getCharacterSpec } from '../game/specsLoader';
import {
  getLocalizedFightText,
  getLocalizedServerNotice,
  getLocalizedSkillName,
  getLocalizedSkinKitPiece,
  getShortMoveNames,
} from './catalogLocalization';
import { translateFightText } from './fightTexts';
import { translateServerNotice } from './serverNotices';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VIETNAMESE = /[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;

type Node = { type: string; start: number; end: number; [key: string]: unknown };
interface FoundText {
  text: string;
  at: string;
  /** Property name or called function that the text belongs to. */
  owner: string;
  /** Functions whose arguments hold the text. */
  calls: string[];
  /** True inside a branch that asks for the language: such a text has its English next to it. */
  bilingual: boolean;
}

/** Every Vietnamese text of a source file; values inside a text come back as `7`. */
function vietnameseTexts(file: string): FoundText[] {
  const code = readFileSync(path.join(ROOT, file), 'utf8');
  const { program } = parseSync(file, code, { lang: 'ts' });
  const found: FoundText[] = [];
  const source = (node: Node): string => code.slice(node.start, node.end);

  const wordsOf = (node: Node): string | null => {
    if (node.type === 'Literal') return typeof node.value === 'string' ? node.value : null;
    if (node.type === 'TemplateLiteral') {
      return (node.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked).join('7');
    }
    if (node.type === 'BinaryExpression' && node.operator === '+') {
      const left = wordsOf(node.left as Node);
      const right = wordsOf(node.right as Node);
      return left === null && right === null ? null : `${left ?? '7'}${right ?? '7'}`;
    }
    return null;
  };

  const visit = (value: unknown, owner: string, calls: string[], bilingual: boolean): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, owner, calls, bilingual);
      return;
    }
    if (!value || typeof value !== 'object' || typeof (value as Node).type !== 'string') return;
    const node = value as Node;
    const text = wordsOf(node);
    if (text !== null && VIETNAMESE.test(text)) {
      const line = code.slice(0, node.start).split('\n').length;
      // the names of keys inside a text ("[{tag}]") are values as well
      found.push({ text: text.replace(/\{\w+\}/g, '7'), at: `${file}:${line}`, owner, calls, bilingual });
    }
    let nextOwner = owner;
    let nextCalls = calls;
    if (node.type === 'Property') nextOwner = source(node.key as Node);
    if (node.type === 'CallExpression' || node.type === 'NewExpression') {
      const callee = source(node.callee as Node).split('.').pop() ?? '';
      nextOwner = callee;
      nextCalls = [...calls, callee];
    }
    const asksLanguage =
      bilingual ||
      (node.type === 'ConditionalExpression' && /AppLanguage\(\)|\ben\b|isEn/.test(source(node.test as Node)));
    for (const key of Object.keys(node)) {
      if (key === 'type' || key === 'start' || key === 'end') continue;
      // the pieces of "a" + b + "c" were read as one text above
      if (text !== null && node.type === 'BinaryExpression' && wordsOf(node[key] as Node) !== null) continue;
      visit(node[key], nextOwner, nextCalls, asksLanguage);
    }
  };
  visit(program, '', [], false);
  return found;
}

test('every text the server sends to a player has an English line', () => {
  const files = [
    'server.ts',
    ...['rooms', 'services', 'auth', 'paypal', 'validationSchemas', 'mobaSimulation', 'socialProfileService'].map(
      (name) => `src/server/${name}.ts`
    ),
  ];
  // names and labels of data: the client has their English in its own catalogs
  const data = new Set([
    'roleLabelVi', 'nameVi', 'label', 'name', 'modeLabelVi', 'displayName', 'opponentName', 'actionLabel',
  ]);
  const missing: string[] = [];
  let count = 0;
  for (const file of files) {
    for (const { text, at, owner } of vietnameseTexts(file)) {
      // "Thuyền Trưởng" alone is the stand-in for a missing player name
      if (data.has(owner) || text === 'Thuyền Trưởng') continue;
      count += 1;
      const english = translateServerNotice(text);
      if (english === null || VIETNAMESE.test(english)) missing.push(`${at} ${text}`);
    }
  }
  assert.ok(count > 350, `only ${count} texts were found, the reader is broken`);
  assert.deepEqual(missing, []);
});

test('every error the browser raises itself has an English line', () => {
  const missing: string[] = [];
  let count = 0;
  for (const file of ['src/network/LiveOpsClient.ts', 'src/network/progressionApi.ts', 'src/social/playerProfileClient.ts']) {
    for (const { text, at, calls, bilingual } of vietnameseTexts(file)) {
      if (bilingual || !calls.some((name) => /Error$/.test(name))) continue;
      count += 1;
      const english = translateServerNotice(text);
      if (english === null || VIETNAMESE.test(english)) missing.push(`${at} ${text}`);
    }
  }
  assert.ok(count > 12, `only ${count} texts were found, the reader is broken`);
  assert.deepEqual(missing, []);
});

test('every banner and floating text of a fight has an English line', () => {
  const shows = new Set([
    'showBanner', 'spawnFloatingText', 'onBanner', 'onFloatingText', 'emitThrottledStatusText',
    'onTriggerUltimateCinematic', 'mkTower', 'makeMonster',
  ]);
  const missing: string[] = [];
  let count = 0;
  for (const file of ['src/game/GameEngine.ts', 'src/game/Fighter.ts']) {
    for (const { text, at, calls, bilingual } of vietnameseTexts(file)) {
      if (bilingual || !calls.some((name) => shows.has(name))) continue;
      count += 1;
      const english = translateFightText(text) ?? translateServerNotice(text);
      if (english === null || VIETNAMESE.test(english)) missing.push(`${at} ${text}`);
    }
  }
  assert.ok(count > 200, `only ${count} texts were found, the reader is broken`);
  assert.deepEqual(missing, []);
});

test('names inside a server text turn English, a player name stays as it was typed', () => {
  for (const text of [
    ...RUNE_CATALOG.map((rune) => `Bạn chưa sở hữu ngọc "${rune.name}".`),
    ...PETS_CATALOG.map((pet) => `Bạn đã sở hữu ${pet.nameVi} rồi!`),
    ...Object.values(SHIPS_CATALOG).map((ship) => `Bạn đã sở hữu chiến hạm "${ship.name}" rồi!`),
  ]) {
    const english = getLocalizedServerNotice(text, 'en');
    assert.ok(!VIETNAMESE.test(english), english);
    assert.equal(getLocalizedServerNotice(text, 'vi'), text);
  }
  assert.equal(
    getLocalizedServerNotice('Đã gửi lời mời kết bạn tới Hải Đăng!', 'en'),
    'Friend request sent to Hải Đăng!'
  );
  assert.equal(getLocalizedServerNotice('Hiện chưa phải lượt Chọn tướng của bạn.', 'en'), 'It is not your turn to pick.');
});

test('fight texts keep their numbers and follow the language', () => {
  assert.equal(getLocalizedFightText('CHÍ MẠNG! -1240', 'en'), 'CRITICAL! -1240');
  assert.equal(getLocalizedFightText('CHÍ MẠNG! -1240', 'vi'), 'CHÍ MẠNG! -1240');
  assert.equal(getLocalizedFightText('JET GATLING!', 'en'), 'JET GATLING!');
  assert.equal(
    getLocalizedFightText('TRỤ NGOÀI ĐƯỜNG TRÊN ĐÃ SỤP ĐỔ!', 'en'),
    'TOP OUTER TOWER HAS FALLEN!'
  );
});

const unaccented = (text: string) =>
  text.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

test('every outfit piece has an English name', () => {
  const shared = new Set(['the', 'of', 'in', 'on', 'a', 'to', 'his', 'no', 'hat']);
  const pieces = new Set(SKIN_CATALOG.flatMap((skin) => skin.kitPieces ?? []));
  const left: string[] = [];
  for (const piece of pieces) {
    const english = getLocalizedSkinKitPiece(piece, 'en');
    const words = new Set(english.toLowerCase().split(/[^\p{L}\p{N}]+/u));
    // A Vietnamese word that only lost its accents ("Kính" → "Kinh") was not translated.
    const raw = piece.split(/[^\p{L}\p{N}]+/u).filter((w) => unaccented(w) !== w).map((w) => unaccented(w).toLowerCase());
    if (raw.some((w) => words.has(w) && !shared.has(w))) left.push(`${piece} → ${english}`);
  }
  assert.deepEqual(left, []);
});

test('the captions under the skill buttons can be told apart', () => {
  const alike: string[] = [];
  for (const id of ALL_FIGHTER_IDS) {
    for (const form of getCharacterSpec(id as never).forms) {
      for (const lang of ['vi', 'en'] as const) {
        const names = Object.entries(form.skills).map(([slot, move]) => getLocalizedSkillName(slot, move.name, lang));
        // About ten letters fit under a button.
        const seen = getShortMoveNames(names).map((name) => (name.length > 10 ? name.slice(0, 9) : name));
        if (new Set(seen).size < seen.length) alike.push(`${lang} ${form.id}: ${seen.join(' | ')}`);
      }
    }
  }
  assert.deepEqual(alike, []);
});
