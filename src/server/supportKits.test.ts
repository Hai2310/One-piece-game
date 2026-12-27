import assert from 'node:assert/strict';
import test from 'node:test';
import { HERO_ROLE_BY_FIGHTER } from '../../shared/heroRoles';
import { SUPPORT_KITS, supportPulseGuide } from '../../shared/supportKits';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 80_000;
function team(caster: string) {
  const sim = new MobaMatchSimulation('SUPP', [
    { uid: 'c', slot: 1, team: 1, username: 'C', fighterId: caster as never, skinId: 'default', maxHp: 3000 },
    { uid: 'ally', slot: 2, team: 1, username: 'Al', fighterId: 'zoro', skinId: 'default', maxHp: 3000 },
    { uid: 'e1', slot: 4, team: 2, username: 'E1', fighterId: 'nami_storm', skinId: 'default', maxHp: 3000 },
    { uid: 'e2', slot: 5, team: 2, username: 'E2', fighterId: 'luffy', skinId: 'default', maxHp: 3000 },
  ], NOW);
  const h = (u: string) => sim.getHero(u)!;
  h('c').x = 0; h('c').z = 0;
  h('ally').x = 3; h('ally').z = 0;
  h('e1').x = 0; h('e1').z = 3;
  h('e2').x = -2; h('e2').z = 2;
  return { sim, h };
}
const kinds = (sim: MobaMatchSimulation, uid: string) => sim.getHero(uid)!.ccState.active.map((e) => e.kind);

test('every tank and support has Q, E and R team-play pulses with guides', () => {
  for (const [id, role] of Object.entries(HERO_ROLE_BY_FIGHTER)) {
    if (role !== 'TANK' && role !== 'SUPPORT') continue;
    const kit = SUPPORT_KITS[id as keyof typeof SUPPORT_KITS];
    assert.ok(kit?.Q && kit.E && kit.R, id);
    for (const b of ['Q', 'E', 'R'] as const) assert.ok(supportPulseGuide(kit[b]!, false).length > 10);
  }
});

test('Chopper Q heals every nearby ally; the server cooldown blocks an instant re-cast', () => {
  const { sim, h } = team('chopper_pre_ts');
  h('ally').hp = 1000; h('c').hp = 1000;
  sim.validateHeroMove('c', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 10);
  sim.tick(0.05, NOW + 400);
  assert.ok(h('ally').hp > 1000 && h('c').hp > 1000);
  const after = h('ally').hp;
  sim.validateHeroMove('c', 0, 0, 0, 0, 'run', 0, NOW + 500);
  sim.validateHeroMove('c', 0, 0, 0, 0, 'skill_U_neutral', 0, NOW + 600);
  sim.tick(0.05, NOW + 1000);
  assert.equal(h('ally').hp, after, 'second pulse is on cooldown');
});

test('Jinbe R pulls and stuns every enemy hero in the area and cleanses + protects allies', () => {
  const { sim, h } = team('jinbe_tide');
  const r = (sim as unknown as { resolveSupportPulse: (...a: unknown[]) => void });
  r.resolveSupportPulse.call(sim, h('c'), SUPPORT_KITS.jinbe_tide!.R, 0, 0, NOW, 'R');
  for (const e of ['e1', 'e2']) {
    assert.ok(kinds(sim, e).includes('pull'), e);
    assert.ok(kinds(sim, e).includes('stun'), e);
  }
  assert.ok(h('ally').support.drPct === 20 && h('ally').support.drUntil > NOW);
  // damage reduction applies (clear the attacker's CC first: no ticks run in this test)
  h('e2').ccState.active.length = 0;
  h('ally').shieldHp = 0;
  const hp = h('ally').hp;
  sim.handleAttackEntity('e2', 'hero', 'ally', 400, 'Strike', NOW + 2500);
  const reduced = hp - h('ally').hp;
  h('ally').support.drUntil = 0; h('ally').hp = hp;
  sim.handleAttackEntity('e2', 'hero', 'ally', 400, 'Strike', NOW + 6000);
  assert.ok(reduced < hp - h('ally').hp, 'reduced damage while protected');
});

test('Franky Cyborg R stuns all enemies and boosts ally damage', () => {
  const { sim, h } = team('franky_cyborg');
  const r = (sim as unknown as { resolveSupportPulse: (...a: unknown[]) => void });
  r.resolveSupportPulse.call(sim, h('c'), SUPPORT_KITS.franky_cyborg!.R, 0, 1, NOW, 'R');
  assert.ok(kinds(sim, 'e1').includes('stun') && kinds(sim, 'e2').includes('stun'));
  assert.equal(h('ally').support.atkPct, 15);
});

type Pulse = { resolveSupportPulse: (...a: unknown[]) => void };
const pulse = (sim: MobaMatchSimulation, ...a: unknown[]) => (sim as unknown as Pulse).resolveSupportPulse.call(sim, ...a);

test('Monster Chopper R taunts: enemies walk to him and strike him, and cannot act on their own', () => {
  const { sim, h } = team('chopper_monster');
  h('e1').x = 0; h('e1').z = 7;
  pulse(sim, h('c'), SUPPORT_KITS.chopper_monster!.R, 0, 0, NOW, 'R');
  assert.ok(kinds(sim, 'e1').includes('taunt'));
  h('c').shieldHp = 0;
  const hp = h('c').hp;
  let t = NOW;
  for (let i = 0; i < 46; i++) sim.tick(0.05, t += 50);
  assert.ok(Math.hypot(h('e1').x - h('c').x, h('e1').z - h('c').z) < 3.2, 'it came to him');
  assert.ok(h('c').hp < hp, 'it struck him');
  for (let i = 0; i < 20; i++) sim.tick(0.05, t += 50);
  assert.ok(!kinds(sim, 'e1').includes('taunt'), 'it ends');
});

test('controls of one blow do not weaken each other; Magellan leaves a pool that slows and hurts', () => {
  const { sim, h } = team('magellan_venom');
  pulse(sim, h('c'), SUPPORT_KITS.magellan_venom!.R, 0, 2, NOW, 'R');
  const mute = h('e1').ccState.active.find((e) => e.kind === 'silence')!;
  assert.equal(mute.totalMs, 2000);
  const hp = h('e1').hp;
  sim.tick(0.05, NOW + 600);
  assert.ok(h('e1').hp < hp && kinds(sim, 'e1').includes('slow'));
});

test('tank gear: shorter control, team shield, burning armour, chill and healing out of fights', () => {
  const { sim, h } = team('jinbe_tide');
  h('e1').items = ['moba_tank_iron_greaves'];
  h('c').items = ['moba_tank_oath_banner', 'moba_tank_magma_mail', 'moba_tank_frost_anchor'];
  h('ally').shieldHp = 0;
  h('ally').x = 6;
  pulse(sim, h('c'), { ...SUPPORT_KITS.jinbe_tide!.R!, ally: undefined }, 0, 0, NOW, 'R');
  const stun = (u: string) => h(u).ccState.active.find((e) => e.kind === 'stun')!.totalMs;
  assert.ok(stun('e1') < stun('e2') * 0.82);
  assert.ok(h('ally').shieldHp > 0, 'the team is shielded');
  const hp = h('e1').hp;
  sim.tick(0.05, NOW + 1100);
  assert.ok(h('e1').hp < hp, 'burnt');
  h('e2').ccState.active.length = 0;
  sim.handleAttackEntity('e2', 'hero', 'c', 60, 'attack', NOW + 4000, 'basic');
  assert.ok(kinds(sim, 'e2').includes('slow'), 'chilled');
  h('ally').items = ['moba_tank_giant_heart'];
  h('ally').hp = 500; h('ally').x = 100;
  h('ally').lastHeroCombatAtMs = 0;
  sim.tick(0.05, NOW + 9000);
  assert.ok(h('ally').hp > 500);
});
