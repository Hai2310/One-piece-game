import assert from 'node:assert/strict';
import test from 'node:test';
import { FEED_LIMIT, HIT, isGoldLine, type MobaFeedGold, type MobaFeedHit, type MobaFeedLine } from '../../shared/mobaFeed.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const NOW = 2_000_000;
const hits = (lines: MobaFeedLine[] | null) => (lines ?? []).filter((l): l is MobaFeedHit => !isGoldLine(l));
const gold = (lines: MobaFeedLine[] | null) => (lines ?? []).filter((l): l is MobaFeedGold => isGoldLine(l));

function setup() {
  const sim = new MobaMatchSimulation('FEED', [
    { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'zoro', skinId: 'default', maxHp: 3000 },
    { uid: 'mate', slot: 2, team: 1, username: 'M', fighterId: 'nami_storm', skinId: 'default', maxHp: 3000 },
    { uid: 'z', slot: 6, team: 2, username: 'Z', fighterId: 'kaido', skinId: 'default', maxHp: 3000 },
    { uid: 'bot', slot: 7, team: 2, username: '[BOT] B', fighterId: 'sanji', skinId: 'default', maxHp: 3000, isBot: true },
  ], NOW);
  const at = (uid: string, x: number, z: number) => Object.assign(sim.getHero(uid)!, { x, z, inBush: false, bushId: null });
  at('a', 0, 0);
  at('mate', 90, -90);
  at('z', 3, 0);
  at('bot', 90, -80);
  for (const uid of ['a', 'mate', 'z', 'bot']) sim.takeFeed(uid);
  return { sim, at };
}

test('a hit writes the damage that was really counted, for the attacker only', () => {
  const { sim } = setup();
  const z = sim.getHero('z')!;
  const before = z.hp;
  sim.handleAttackEntity('a', 'hero', 'z', 100, 'attack', NOW + 1000);
  const [line, more] = hits(sim.takeFeed('a'));
  assert.equal(more, undefined);
  assert.deepEqual([line.on, line.id], ['hero', 'z']);
  assert.ok(Math.abs(line.dmg - (before - z.hp)) <= 1, `${line.dmg} shown, ${before - z.hp} lost`);
  assert.equal(line.f & (HIT.kill | HIT.ult | HIT.skill), 0);
  assert.equal(sim.takeFeed('a'), null, 'read once');
  assert.equal(sim.takeFeed('z'), null, 'the victim gets no line');
});

test('crits are marked exactly when the fight rolled one', () => {
  const random = Math.random;
  try {
    for (const [roll, crit] of [[0, true], [0.999, false]] as const) {
      const { sim } = setup();
      sim.getHero('a')!.items = ['moba_yoru_blackblade'] as never;
      Math.random = () => roll;
      sim.handleAttackEntity('a', 'hero', 'z', 100, 'attack', NOW + 1000);
      const [line] = hits(sim.takeFeed('a'));
      assert.equal(!!(line.f & HIT.crit), crit, `roll ${roll}`);
    }
  } finally {
    Math.random = random;
  }
});

test('finishing a hero shows the bounty to the killer and the help to the mate', () => {
  const { sim, at } = setup();
  at('mate', 1, 2);
  sim.handleAttackEntity('mate', 'hero', 'z', 60, 'attack', NOW + 900);
  sim.takeFeed('mate');
  sim.getHero('z')!.hp = 5;
  const purse = sim.getHero('a')!.gold;
  sim.handleAttackEntity('a', 'hero', 'z', 200, 'attack', NOW + 1000);
  const own = sim.takeFeed('a');
  assert.ok(hits(own)[0].f & HIT.kill);
  const [bounty] = gold(own);
  assert.equal(bounty.why, 'hero');
  assert.equal(bounty.gold, sim.getHero('a')!.gold - purse, 'the number is what the purse gained');
  assert.deepEqual([bounty.x, bounty.z], [3, 0]);
  const [help] = gold(sim.takeFeed('mate'));
  assert.equal(help?.why, 'assist');
});

test('a last hit on a minion, camp and boss pays with the right sign', () => {
  const { sim } = setup();
  const a = sim.getHero('a')!;
  sim.tick(0.05, NOW + 10);
  sim.elapsedSec = 200;
  let t = NOW + 20;
  for (let i = 0; i < 400 && !sim.minions.some((m) => m.team === 2); i++) sim.tick(0.1, t += 100);
  const minion = sim.minions.find((m) => m.team === 2)!;
  Object.assign(a, { x: minion.x + 2, z: minion.z, alive: true, hp: a.maxHp });
  sim.takeFeed('a');
  minion.hp = 1;
  sim.handleAttackEntity('a', 'minion', String(minion.id), 90, 'attack', t += 1000);
  const farm = sim.takeFeed('a');
  assert.ok(hits(farm).some((l) => l.on === 'minion' && l.f & HIT.kill));
  assert.deepEqual(gold(farm).map((l) => l.why), ['minion']);

  const slay = (pick: (kind: string) => boolean) => {
    const mon = sim.monsters.find((m) => pick(m.kind))!;
    Object.assign(mon, { alive: true, hp: 1 });
    Object.assign(a, { x: mon.x + 2, z: mon.z, alive: true, hp: a.maxHp });
    sim.takeFeed('a');
    sim.takeFeed('mate');
    sim.handleAttackEntity('a', 'monster', mon.id, 90, 'attack', t += 1000);
    return gold(sim.takeFeed('a')).map((l) => l.why);
  };
  assert.deepEqual(slay((k) => k === 'red_buff'), ['camp']);
  assert.equal(sim.takeFeed('mate'), null, 'a camp pays only its killer');
  assert.deepEqual(slay((k) => k === 'sea_king'), ['boss']);
  assert.deepEqual(gold(sim.takeFeed('mate')).map((l) => l.why), ['boss'], 'a boss pays the whole team');
});

test('bots and players who stopped reading never pile up lines; passive gold is silent', () => {
  const { sim, at } = setup();
  at('bot', 2, 1);
  sim.handleAttackEntity('bot', 'hero', 'a', 80, 'attack', NOW + 1000);
  assert.equal(sim.takeFeed('bot'), null);
  let t = NOW + 2000;
  for (let i = 0; i < 200; i++) {
    Object.assign(sim.getHero('z')!, { hp: 3000, alive: true, x: 3, z: 0 });
    Object.assign(sim.getHero('a')!, { hp: 3000, alive: true, x: 0, z: 0 });
    sim.handleAttackEntity('a', 'hero', 'z', 20, 'attack', t += 700);
  }
  assert.equal(sim.takeFeed('a')!.length, FEED_LIMIT);

  const quiet = setup();
  quiet.at('z', 90, -80);
  const before = quiet.sim.getHero('a')!.gold;
  let clock = NOW;
  for (let i = 0; i < 60; i++) quiet.sim.tick(0.1, clock += 100);
  assert.ok(quiet.sim.getHero('a')!.gold >= before);
  assert.deepEqual(gold(quiet.sim.takeFeed('a')), []);
});
