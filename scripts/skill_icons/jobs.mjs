// Builds the list of pictures from the tables: one job per move.  node scripts/skill_icons/jobs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORK } from './paths.mjs';

const H = ['coast', { span: 1.2, yaw: 0.9, clip: 'attack', t: 0.4 }], H2 = ['coast', { span: 1.2, yaw: 0.6, clip: 'attack', t: 0.2 }], H3 = ['coast', { span: 1.1, yaw: 0.3, clip: 'roar', t: 0.5 }];
const W = { span: 0.55, at: [-0.1, 0.1, 0.2], yaw: 0.5 }, SK = { span: 1.0, yaw: 0.7 }, TD = { span: 0.8, yaw: 0.6, clip: 'Breath' };
const B = {
  hydra: [[...H, [-0.25, 0.2, 0.85, 0, 0]], [...H2, [0.35, 0.12, 0.85, 0, 1]], [...H3, [0, -0.2, 1.05, 0, 0]]],
  hydra2: [['coast', { span: 1.3, yaw: 0.3, clip: 'roar', t: 0.5 }, [0, 0.3, 0.92, 0, 0]], ['coast', { span: 1.3, yaw: 0.9, clip: 'attack', t: 0.4 }, [-0.5, -0.06, 0.95, 0, 0]], ['coast', { span: 1.3, yaw: 0.6, clip: 'attack', t: 0.2 }, [0.5, -0.06, 0.95, 0, 1]]],
  wolf: [['wolf', W, [-0.15, -0.1, 1.1, 0, 0]]], wolfR: [['wolf', W, [-0.3, -0.25, 1.0, 0, 0]], ['wolf', { ...W, yaw: 0.2 }, [0.45, 0.35, 0.6, 0, 1]]],
  wolf2: [['wolf', { ...W, yaw: 0.8 }, [-0.35, 0.3, 0.75, 0, 0]], ['wolf', W, [-0.25, -0.3, 1.0, 0, 0]]],
  tide: [['tide', TD, [0, 0, 1, 0, 0]]], tides: [['tide', TD, [-0.3, 0.25, 0.8, 0, 0]], ['tide', { ...TD, yaw: 0.35 }, [-0.1, -0.45, 0.75, 0, 0]]],
  leo: [['leopard', {}, [0, 0, 1, 0, 0]]], leoL: [['leopard', {}, [-0.25, -0.2, 0.92, 0, 0]]], leoT: [['leopard', {}, [0, 0.2, 1.05, 0, 0]]],
  dragA: [['dragonA', {}, [0, 0, 1, 0, 0]]], dragB: [['dragonB', {}, [0, 0, 1, 0, 0]]], dragL: [['dragonA', {}, [-0.2, -0.2, 0.95, 0, 0]]], dragS: [['dragonA', {}, [-0.45, 0.3, 0.62, 0.2, 0]], ['dragonA', {}, [0.48, 0.32, 0.6, -0.2, 1]], ['dragonB', {}, [0, 0.5, 0.55, 0, 0]]],
  snake: [['seaking', SK, [-0.3, -0.1, 1.1, 0, 0]]], snakes: [['seaking', { span: 0.7, yaw: 1.2, at: [0.1, 0.2, 0.1] }, [-0.28, 0.32, 0.82, 0, 0]], ['seaking', { span: 0.66, yaw: 0.6, at: [0.1, 0.2, 0.1] }, [-0.3, -0.42, 0.78, 0.1, 0]]],
  cobra: [['seaking', { span: 0.68, yaw: 0.3, at: [0.08, 0.2, 0.1] }, [0, 0, 1.02, 0, 0]]], cobraL: [['seaking', { span: 0.72, yaw: 1.2, at: [0.1, 0.2, 0.1] }, [-0.2, -0.05, 0.98, 0, 0]]],
  nid: [['nidhogg', { keep: 1 }, [0, 0, 1, 0, 0]]], nidT: [['nidhogg', { keep: 1 }, [0, 0.2, 1.0, 0, 0]]], nidC: [['nidhoggC', { keep: 1 }, [0, 0, 1.05, 0, 0]]],
  pro: [['prometheus', { keep: 1, span: 1.5 }, [-0.35, -0.25, 1, 0, 0]]], zeus: [['zeus', { keep: 1, span: 1.5 }, [-0.35, -0.25, 1, 0, 0]]], zeusT: [['zeus', { keep: 1, span: 1.35, yaw: 0.1 }, [0, 0.35, 1.0, 0, 0]]], zeusB: [['zeus', { keep: 1, span: 1.35, yaw: 0.3 }, [0, -0.45, 1.05, 0, 0]]],
  homies: [['prometheus', { keep: 1, span: 1.5 }, [-0.5, 0.3, 0.8, 0, 0]], ['zeus', { keep: 1, span: 1.5 }, [0.5, 0.3, 0.8, 0, 1]]], ape: [['humandrill', { span: 0.8, yaw: 0.4, at: [0, 0.15, 0] }, [-0.25, -0.15, 1.05, 0, 0]]],
};
const T2 = [[-0.5, -0.2, 0.5, 0.15], [0.25, -0.45, 0.5, -0.2]], T3 = [[-0.5, -0.05, 0.56, 0.18], [0.42, -0.45, 0.54, -0.22]], T4 = [[-0.62, 0.38, 0.38, 0.35], [-0.5, -0.42, 0.5, 0.12], [0.18, -0.62, 0.42, -0.1], [0.7, -0.3, 0.36, -0.4]];
const M1 = [[-0.12, 0.22, 0.66]], M2 = [[-0.4, 0.3, 0.46], [0.42, 0.5, 0.34]], M3 = [[-0.42, 0.3, 0.42], [0.4, 0.58, 0.28], [-0.3, -0.5, 0.26]], M4 = [[-0.45, 0.32, 0.4], [0.3, 0.6, 0.27], [-0.35, -0.42, 0.27], [0.8, 0.12, 0.2], [-0.92, -0.1, 0.16]];
const F1 = [[-0.2, -0.14, 0.82, -0.1]], F2 = [[-0.52, 0.02, 0.5, 0.12], [0.3, -0.46, 0.56, -0.12]], FT = [[-0.02, 0.4, 0.82, 0.05]];
const C6 = [[-0.8, 0.25, 0.6], [0.8, 0.25, 0.6], [-0.5, 0.35, 0.7], [0.5, 0.35, 0.7], [-0.4, 0.0, 0.85], [0.4, 0.0, 0.85]];
const F3 = [[-0.58, 0.32, 0.4, 0.2], [-0.42, -0.44, 0.5, 0.05], [0.36, -0.55, 0.46, -0.15]];
// drawn signs of the mouse chains (one per style) and fans of cards for the packs
const K = { B, T2, T3, T4, M1, M2, M3, M4, C6, F1, F2, F3, FT,
  X1: [['crescent', 0.05, 0.02, 0.86, 0.6]], X2: [['crescent', -0.28, 0.3, 0.6, 0.6], ['crescent', 0.3, -0.32, 0.6, 3.74]], X3: [['crescent', -0.42, 0.34, 0.5, 0.5], ['crescent', 0.42, 0.34, 0.5, 2.64], ['crescent', 0, -0.42, 0.56, 1.57]],
  X4: [-1.15, 1.15, -0.6, 0.6, 0].map((a) => ['petal', Math.sin(a) * 0.52, Math.cos(a) * 0.52 - 0.42, 0.52, -a]), X5: [['crescent', 0.05, 0, 0.86, 2.6], ['star', 0.12, 0.05, 0.4]], X6: [['feather', -0.4, 0.05, 0.75, 0.5], ['feather', 0.4, 0.05, 0.75, -0.5], ['diamond', 0, 0, 0.36]] };
for (let n = 2; n <= 6; n++) K['Y' + n] = Array.from({ length: n }, (_, i) => { const a = (i - (n - 1) / 2) * Math.min(0.5, 1.7 / n); return ['card', Math.sin(a) * 0.62, Math.cos(a) * 0.62 - 0.52, 0.56, -a]; });
const opts = (t) => (t ? new Function(...Object.keys(K), 'return ' + t)(...Object.values(K)) : {});
const parse = (l) => { const m = l.match(/^(\w+) (\w) (\w+)(?: (\w+))?(?: (\{.*\}))?$/); if (!m) throw new Error('bad line ' + l); return { r: m[1], view: m[2], pal: m[3], alt: m[4], o: opts(m[5]) }; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const KEYS = { U_neutral: 'u', W_U: 'wu', S_U: 'su', I_neutral: 'i', W_I: 'wi', S_I: 'si', O_ult: 'o' };

const read = (name) => JSON.parse(fs.readFileSync(path.join(WORK, name), 'utf8'));
const table = (name) => fs.readFileSync(path.join(HERE, 'tables', name), 'utf8').split('\n').map((l) => l.trimEnd());
const jobs = [], problems = [];
const add = (where, make) => { try { jobs.push(make()); } catch (e) { problems.push(`${where}: ${e.message}`); } };
const snake = (t) => (/s$/.test(t) ? 'snakeman' : undefined);

// the seven moves of every form: `## hero|form[|mode]`, then seven lines in the order of the game data
const forms = Object.fromEntries(read('slots.json').map((g) => [`${g.h}|${g.t}${g.sub ? '|' + g.sub : ''}`, g]));
const drawn = new Set();
for (const name of ['moves_a.txt', 'moves_b.txt']) {
  let key = '', i = 0;
  for (const l of table(name)) {
    if (l.startsWith('## ')) { key = l.slice(3).trim(); i = 0; drawn.add(key); continue; }
    if (!l) continue;
    const n = i++;
    add(`${key} ${n}`, () => {
      const g = forms[key], move = g?.s[n]?.[1]; if (!move) throw new Error('no such move');
      const e = parse(l);
      return { id: `${g.h}_${g.t}${g.sub ? 's' : ''}_${n}`, to: `${g.h}/${g.t}${g.sub ? 's' : ''}-${KEYS[g.s[n][0]]}`, h: g.h, t: g.t, sub: g.sub, name: move, ...e, seed: e.o.seed ?? hash(key + move) % 9973 };
    });
  }
}
for (const key of Object.keys(forms)) if (!drawn.has(key)) problems.push(`no lines for ${key}`);

// the three moves with a condition: `## hero`, then Y, P, F as `form recipe view PAL ALT {…}`
{
  let h = '', i = 0;
  for (const l of table('special.txt')) {
    if (l.startsWith('## ')) { h = l.slice(3).trim(); i = 0; continue; }
    if (!l) continue;
    const n = i++;
    add(`${h} ${'ypf'[n]}`, () => { const m = l.match(/^(\d)(s?) (.*)$/), id = `${h}_${'ypf'[n]}`, e = parse(m[3]); return { id, to: `${h}/${'ypf'[n]}`, h, t: +m[1], sub: snake(m[1] + m[2]), name: forms[`${h}|0`].c[n][1], ...e, seed: e.o.seed ?? hash(id) % 9973 }; });
  }
}

// moves of the shop: `id hero form …` (`- -` without a hero)
const shop = Object.fromEntries(read('shop.json').map((e) => [e.id, e])), extra = Object.fromEntries([...read('scrolls.json'), ...read('combos.json')].map((e) => [e.id, e]));
const sold = (known, id, h, t, rest) => { if (!known[id]) throw new Error('not in the shop'); const e = parse(rest); return { id: `shop_${id}`, to: `shop/${id}`, h, t: parseInt(t), sub: snake(t), name: known[id].nameEn || known[id].name, ...e, seed: e.o.seed ?? hash(id) % 9973 }; };
for (const l of table('shop.txt')) if (l) add(l.slice(0, 40), () => { const m = l.match(/^(\w+) (\S+) (\S+) (.*)$/); return m[2] === '-' ? sold(shop, m[1], 'luffy', '0', m[4]) : sold(shop, m[1], m[2], m[3], m[4]); });
// scrolls and combos: `id form …` (form of the hero of the scroll), `id hero/form …` or `id - …`
for (const l of table('scrolls.txt')) if (l) add(l.slice(0, 40), () => { const m = l.match(/^(\w+) (\S+) (.*)$/); const [h, t] = m[2] === '-' ? ['luffy', '0'] : m[2].includes('/') ? m[2].split('/') : [extra[m[1]]?.fighterId, m[2]]; return sold(extra, m[1], h, t, m[3]); });
const ids = new Set(jobs.map((j) => j.id)); for (const id of [...Object.keys(shop), ...Object.keys(extra)]) if (!ids.has(`shop_${id}`)) problems.push(`no line for ${id}`);

fs.writeFileSync(path.join(WORK, 'jobs.json'), JSON.stringify(jobs));
console.log(jobs.length, 'pictures,', problems.length, 'problems'); for (const p of problems) console.log(' ', p);
process.exitCode = problems.length ? 1 : 0;
