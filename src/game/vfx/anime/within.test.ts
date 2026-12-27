import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_FIGHTER_IDS } from '../../../../shared/economyCatalog';
import { SKILL_BODY, SKILL_LANE, skillStrikes } from '../../mobaAim';
import { HeroMoves } from './heroMoves';

const FAN = 8.5, LANE = 14;

test('a Q or an E is never drawn over somebody it cannot hurt', () => {
  const moves = new HeroMoves(), { fx } = moves, far: string[] = [];
  let name = '';
  // Everything that is written to the graphics card passes through one of these, already cut to the ground it may cover.
  const at = (x: number, z: number, r: number, what: string) => {
    const ahead = z, side = Math.abs(x), d = Math.hypot(x, z);
    if (d + r <= FAN + 1.8 || (ahead + r <= LANE + 1.8 && side <= 2.5 * SKILL_LANE)) return;
    far.push(`${name} ${what} ${x.toFixed(1)},${z.toFixed(1)} r${r.toFixed(1)}`);
  };
  type Field = { at: Float32Array; last: number };
  const own = fx as unknown as Record<string, Field & ((...a: unknown[]) => void)>;
  const after = (n: string, field: string, look: (a: Float32Array, i: number) => void) => {
    const f = own[n].bind(fx);
    (own as Record<string, unknown>)[n] = (...a: unknown[]) => { f(...a); look(own[field].at, own[field].last); };
  };
  after('flood', 'floods', (a, i) => a[i + 18] < 0 ? at(a[i], a[i + 2], a[i + 5], 'flood') : at(a[i] + Math.sin(a[i + 4]) * a[i + 5], a[i + 2] + Math.cos(a[i + 4]) * a[i + 5], 0, 'flood'));
  after('jet', 'jets', (a, i) => at(a[i] + Math.sin(a[i + 4]) * a[i + 5], a[i + 2] + Math.cos(a[i + 4]) * a[i + 5], 0, 'jet'));
  after('mark', 'marks', (a, i) => at(a[i], a[i + 2], 0, 'mark'));
  after('line', 'bolts', (a, i) => { at(a[i], a[i + 2], 0, 'line'); at(a[i + 4], a[i + 6], 0, 'line'); });
  after('arc', 'arcs', (a, i) => { const q = a[i + 22], t = a[i + 7], s = q ? (1 - Math.exp(-q * t)) / q : t; at(a[i] + a[i + 4] * s, a[i + 2] + a[i + 6] * s, 0, 'arc'); });
  for (const id of ALL_FIGHTER_IDS) for (let form = 0; form < 5; form++) for (const slot of ['Q', 'WQ', 'SQ', 'E', 'WE', 'SE'] as const) for (const reach of [5, LANE]) {
    name = `${id}.${form} ${slot} ${reach}`;
    moves.cast({ id, form, slot, at: { x: 0, y: 0, z: 0 }, height: 3, to: { x: 0, y: 0, z: reach }, startup: 0.2, active: 0.4, tier: 2, range: LANE, wide: true, floor: null,
      within: { fan: FAN + SKILL_BODY, lane: LANE + SKILL_BODY, wide: SKILL_LANE } });
    for (let t = 0; t < 1.6; t += 1 / 30) moves.update(1 / 30, { x: 0, y: 30, z: -25 }, false);
  }
  assert.equal(far.length, 0, `${far.length} pieces out of reach: ${[...new Set(far.map((f) => f.split(' ').slice(0, 4).join(' ')))].slice(0, 12).join(' | ')}`);
  moves.dispose();
});

test('a Q or an E strikes to the end of the lane straight ahead, and beside it only near the hero', () => {
  const hits = (x: number, z: number) => skillStrikes(0, 0, 0, 1, x, z, SKILL_BODY, FAN, LANE);
  assert.ok(hits(0, 13.5) && hits(3, 13) && hits(5, 6));
  assert.ok(!hits(0, 16) && !hits(7, 11) && !hits(0, -4));
});
