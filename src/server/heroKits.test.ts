import assert from 'node:assert/strict';
import test from 'node:test';
import { MOBA_ITEM_MAP, MOBA_JUNGLE_ITEMS } from '../../shared/combatConstants';
import { ALL_FIGHTER_IDS } from '../../shared/economyCatalog';
import { HERO_KIT_MOVES, HERO_TRAITS, createTrait, kitArcY, traitGuide, traitStrike } from '../../shared/heroKits';
import { workshop } from '../../shared/mobaWorkshop';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 50_000;
function duel(a = 'zoro', r = 'nami_storm') {
  const sim = new MobaMatchSimulation('KITS', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: a as never, skinId: 'default', maxHp: 3000 },
    { uid: 'r', slot: 4, team: 2, username: 'R', fighterId: r as never, skinId: 'default', maxHp: 3000 },
  ], NOW);
  const A = sim.getHero('a')!;
  const R = sim.getHero('r')!;
  A.x = 0; A.z = 0; R.x = 3; R.z = 0;
  return { sim, A, R };
}

test('every hero has a trait with a guide, and trait kinds are varied', () => {
  const kinds = new Set<string>();
  for (const id of ALL_FIGHTER_IDS) {
    const t = HERO_TRAITS[id];
    assert.ok(t, id);
    assert.ok(traitGuide(id, false).length > 20 && traitGuide(id, true).length > 20, id);
    kinds.add(t.kind);
    assert.ok(HERO_KIT_MOVES[id], id);
  }
  assert.ok(kinds.size >= 10, 'at least 10 different trait mechanics');
  const names = new Set(ALL_FIGHTER_IDS.map((id) => HERO_TRAITS[id].vi));
  assert.equal(names.size, ALL_FIGHTER_IDS.length, 'every trait has its own name');
});

test('wall hops stay above the 1.05 m wall clearance for most of the hop', () => {
  let above = 0;
  for (let i = 0; i <= 100; i++) if (kitArcY('vault', i / 100) >= 1.05) above++;
  assert.ok(above >= 88, `only ${above}% airborne`);
  assert.equal(kitArcY('vault', 0), 0);
  assert.ok(kitArcY('vault', 1) < 0.01);
  assert.equal(kitArcY('dash', 0.5), 0);
});

test('Nth-hit trait procs on the configured hit and resets', () => {
  const s = createTrait();
  const hit = { basic: true, skill: false, targetHero: true, targetId: 'x', targetHp: 1000, targetMaxHp: 1000, selfHp: 1, selfMaxHp: 1 };
  const n = HERO_TRAITS.luffy.n;
  for (let i = 1; i < n; i++) assert.equal(traitStrike('luffy', s, NOW + i * 100, hit).bonus, 0);
  const proc = traitStrike('luffy', s, NOW + n * 100, hit);
  assert.ok(proc.bonus > 0);
  assert.equal(proc.cc, 'knockback');
  assert.equal(traitStrike('luffy', s, NOW + 2000, hit).bonus, 0);
});

test('untargetable dash is granted only to phase kits, with a cooldown, and blocks damage', () => {
  const { sim, A, R } = duel('zoro');
  sim.validateHeroMove('a', 0, 0, 0, 0, 'phase_U_neutral', 0, NOW + 100);
  assert.equal(A.state, 'skill_U_neutral');
  const hpBefore = A.hp;
  sim.handleAttackEntity('r', 'hero', 'a', 300, 'Strike', NOW + 200, 'U_neutral');
  assert.equal(A.hp, hpBefore, 'phased hero takes no damage');
  // Nami's E is a blink, not a phase: the request is ignored.
  sim.validateHeroMove('r', 3, 0, 0, 0, 'phase_I_neutral', 0, NOW + 300);
  assert.ok(!(R.passive.veilUntil > NOW + 300));
});

test('Smite stuns monsters; at level 4 Paralysis punishes an enemy hero with damage, slow and burn', () => {
  const { sim, A, R } = duel();
  sim.selectSummonerSpell('a', 'smite');
  A.level = 3;
  assert.equal(sim.castSummonerSpell('a', 1, 0, NOW + 10).ok, false, 'below level 4 smite cannot target heroes');
  A.level = 4;
  const hp = R.hp;
  assert.equal(sim.castSummonerSpell('a', 1, 0, NOW + 20).ok, true);
  assert.ok(R.hp < hp);
  assert.ok(R.burnRemainingSec > 0);
  assert.ok(R.ccState.active.some((e) => e.kind === 'slow'));
});

test('jungle items: one per hero, monster damage and skill power stats', () => {
  assert.equal(MOBA_JUNGLE_ITEMS.length, 3);
  const [atk, def, mag] = MOBA_JUNGLE_ITEMS;
  assert.ok(atk.stats.atk && def.stats.armor && mag.stats.skillPowerPct);
  for (const it of MOBA_JUNGLE_ITEMS) assert.ok((it.stats.monsterDmgPct ?? 0) > 0 && MOBA_ITEM_MAP[it.id]);
  assert.equal(workshop(def, [atk.id]).jungleConflict, true);
  assert.equal(workshop(def, []).jungleConflict, false);
});

test('jungle tools grow from monster kills: attack, HP/armor or magic power, capped at 60 stacks', () => {
  const kill = (sim: MobaMatchSimulation, uid: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const mon = (sim as unknown as { monsters: { alive: boolean; kind: string }[] }).monsters.find((m) => m.kind === 'wolves' || m.kind === 'giant_crab')!;
      mon.alive = true;
      (sim as unknown as { slayMonster: (m: unknown, h: unknown, t: number) => void }).slayMonster(mon, sim.getHero(uid), NOW);
    }
  };
  {
    const { sim, A } = duel();
    A.items = ['moba_jungle_hunter_cleaver'];
    const base = sim.getHeroCombatStats('a')!.atk;
    kill(sim, 'a', 5);
    assert.equal(A.jungleStacks, 10);
    assert.equal(sim.getHeroCombatStats('a')!.atk, base + 10);
    kill(sim, 'a', 40);
    assert.equal(A.jungleStacks, 60);
    assert.equal(sim.getHeroCombatStats('a')!.atk, base + 60);
  }
  {
    const { sim, A } = duel();
    A.items = ['moba_jungle_beast_hide'];
    const armor0 = sim.getHeroCombatStats('a')!.armor;
    const hp0 = sim.getHeroCombatStats('a')!.hp;
    kill(sim, 'a', 30);
    assert.equal(A.jungleStacks, 60);
    assert.equal(sim.getHeroCombatStats('a')!.hp - hp0, 600);
    assert.equal(sim.getHeroCombatStats('a')!.armor - armor0, 30);
  }
  {
    const { sim, A } = duel();
    kill(sim, 'a', 3);
    assert.equal(A.jungleStacks, 0, 'no stacks without a jungle tool');
  }
});
