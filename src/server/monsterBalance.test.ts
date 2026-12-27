import assert from 'node:assert/strict';
import test from 'node:test';
import { MOBA_MONSTER_CAMPS } from '../../shared/combatConstants.ts';
import { MOBA_PROGRESSION, getMobaUnlockedFormTier } from '../../shared/mobaRules.ts';
import { campGrowth, gearShare } from '../../shared/monsterBalance.ts';
import { bossStats } from '../../shared/bossGrowth.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 1_000_000;
const TOOL = 'moba_jungle_hunter_cleaver';
const FULL = [TOOL, 'moba_boots_soru', 'moba_enma_katana', 'moba_sabos_claw', 'moba_yoru_blackblade', 'moba_death_sickle'];

function setup(level: number, minute: number, items: string[], campId: string) {
  const sim = new MobaMatchSimulation('PVE', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'zoro', skinId: 'default', maxHp: 3000 },
    { uid: 'z', slot: 6, team: 2, username: 'Z', fighterId: 'kaido', skinId: 'default', maxHp: 3000 },
  ], NOW);
  const a = sim.getHero('a')!;
  a.level = level;
  a.maxHp += MOBA_PROGRESSION.hpPerLevel * (level - 1);
  a.hp = a.maxHp;
  a.items = [...items] as typeof a.items;
  a.formIndex = getMobaUnlockedFormTier('zoro', level);
  sim.elapsedSec = minute * 60;
  const mon = sim.monsters.find((m) => m.id === campId)!;
  // The real respawn path sets the HP for this minute of the match.
  mon.alive = false;
  mon.respawnSec = 0.01;
  z(sim).x = 100;
  sim.tick(0.05, NOW);
  assert.equal(mon.alive, true);
  return { sim, a, mon };
}
const z = (sim: MobaMatchSimulation) => sim.getHero('z')!;

/** Seconds a busy solo player needs: two skills on cooldown with 4-hit basic chains in between. */
function clearTime(level: number, minute: number, items: string[], campId: string): number {
  const random = Math.random;
  Math.random = () => 0.5; // crits only for builds that crit more than half the time
  try {
    const { sim, a, mon } = setup(level, minute, items, campId);
    let t = 0;
    let first = -1;
    const cds = { U_neutral: 0, I_neutral: 0 };
    const hit = (at: number, damage: number, move: string, slot?: string) => {
      if (!mon.alive) return;
      a.x = mon.x + 2.5;
      a.z = mon.z;
      if (first < 0) first = at;
      sim.handleAttackEntity('a', 'monster', campId, damage, move, NOW + Math.round(at * 1000), slot);
      if (!mon.alive) t = at;
    };
    while (mon.alive && t < 90) {
      const slot = (['U_neutral', 'I_neutral'] as const).find((s) => cds[s] <= t);
      if (slot) {
        for (let i = 0; i < 5; i++) hit(t + 0.14 + i * 0.1, slot === 'U_neutral' ? 40 : 52, 'Strike', slot);
        cds[slot] = t + (slot === 'U_neutral' ? 4.5 : 6);
        if (mon.alive) t += 0.82;
        continue;
      }
      for (const [damage, wait, s] of [[38, 0.2], [46, 0.22], [58, 0.24], [84, 0.52, 'combo_finisher']] as const) {
        hit(t + 0.1, damage, 'attack', s);
        if (!mon.alive) break;
        t += wait;
      }
    }
    return t - first;
  } finally {
    Math.random = random;
  }
}

const between = (value: number, min: number, max: number, label: string) =>
  assert.ok(value >= min && value <= max, `${label}: ${value.toFixed(2)}s, expected ${min}-${max}s`);

test('jungle clear times stay readable from level 1 to a full build', () => {
  between(clearTime(1, 0.6, [TOOL], 'camp_blue_wolves'), 2, 5, 'level 1 small camp');
  between(clearTime(1, 0.6, [TOOL], 'camp_blue_redbuff'), 5, 10, 'level 1 buff');
  between(clearTime(8, 7, FULL.slice(0, 3), 'camp_blue_redbuff'), 3.5, 7.5, 'level 8 buff');
  between(clearTime(16, 15, FULL, 'camp_blue_wolves'), 0.7, 2.5, 'full build small camp');
  between(clearTime(16, 15, FULL, 'camp_blue_redbuff'), 2.2, 5, 'full build buff');
  between(clearTime(8, 8, FULL.slice(0, 3), 'camp_river_kraken'), 10, 22, 'solo kraken at level 8');
});

test('a jungle tool still makes a clear difference', () => {
  const withTool = clearTime(1, 0.6, [TOOL], 'camp_blue_redbuff');
  const without = clearTime(1, 0.6, [], 'camp_blue_redbuff');
  assert.ok(without > withTool * 1.3, `${without.toFixed(1)}s without, ${withTool.toFixed(1)}s with`);
});

test('gear counts once per swing on monsters, not once per small hit', () => {
  const damage = (hits: number) => {
    const { sim, a, mon } = setup(8, 7, ['moba_enma_katana'], 'camp_river_kraken');
    a.x = mon.x + 2.5;
    a.z = mon.z;
    const random = Math.random;
    Math.random = () => 0.99;
    try {
      const hp = mon.hp;
      for (let i = 0; i < hits; i++) {
        sim.handleAttackEntity('a', 'monster', mon.id, 240 / hits, 'Strike', NOW + 1000 + i * 100, 'U_neutral');
      }
      return hp - mon.hp;
    } finally {
      Math.random = random;
    }
  };
  const single = damage(1);
  const flurry = damage(6);
  assert.ok(single > 0 && flurry > single, 'a flurry keeps a small edge');
  assert.ok(flurry < single * 2, `6 hits did ${flurry}, 1 hit did ${single}`);
  assert.equal(gearShare(Number.POSITIVE_INFINITY), 1);
});

test('camps respawn tougher over time, river bosses follow their own table', () => {
  for (const camp of MOBA_MONSTER_CAMPS) {
    const early = setup(1, 0, [], camp.id).mon;
    const late = setup(1, 10, [], camp.id).mon;
    if (camp.kind === 'kraken' || camp.kind === 'sea_king') {
      assert.equal(early.maxHp, camp.maxHp);
      assert.equal(late.maxHp, bossStats(camp.kind, camp, 600).maxHp);
      continue;
    }
    assert.ok(late.maxHp > early.maxHp * 1.5 && late.atk > early.atk, camp.id);
    assert.equal(late.hp, late.maxHp);
  }
  assert.deepEqual(campGrowth('wolves', 0), { hp: 1, atk: 1 });
});
