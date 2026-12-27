import test from 'node:test';
import assert from 'node:assert/strict';
import { MobaMatchSimulation } from './mobaSimulation.ts';
import { MOBA_TOWER_SPECS, MOBA_WALL_SPECS } from '../../shared/combatConstants.ts';
import { createCrowdControlRuntimeState, resolveSkillCrowdControl } from '../../shared/crowdControl.ts';
import { signedDistanceToWall } from '../../shared/mobaCollision.ts';

function createCcSim(
  fighterA: Parameters<typeof MobaMatchSimulation.prototype.getHero> extends never ? never : 'luffy_post_ts' | 'enel_god' | 'aokiji_frost' | 'blackbeard_dark' | 'garp_fist' = 'enel_god'
) {
  const now = 20_000;
  const sim = new MobaMatchSimulation(
    'CC_TEST',
    [
      { uid: 'a', slot: 1, team: 1, username: 'Attacker', fighterId: fighterA, skinId: 'skin_default', maxHp: 4000 },
      { uid: 'b', slot: 4, team: 2, username: 'Victim', fighterId: 'zoro', skinId: 'skin_default', maxHp: 4000 },
    ],
    now,
    { allowRemoteShop: true, fastJungleSpawn: true }
  );
  const a = sim.getHero('a')!;
  const b = sim.getHero('b')!;
  a.x = 0;
  a.z = 0;
  b.x = 4;
  b.z = 0;
  return { sim, a, b, now };
}

test('MOBA CC: Enel stun blocks victim movement & skill casting and exposes cc in snapshot', () => {
  const { sim, b, now } = createCcSim('enel_god');
  sim.handleAttackEntity('a', 'hero', 'b', 180, 'El Thor', now + 100, 'I_neutral');

  const snap = sim.buildTeamSnapshot(1, true, now + 100);
  const victimNet = snap.heroes.find((h) => h.uid === 'b');
  assert.ok(victimNet?.cc?.some((c) => c.k === 'stun'), 'snapshot must expose active stun CC');

  const prevX = b.x;
  sim.validateHeroMove('b', prevX + 6, 0, 0, 0, 'run', 0, now + 200);
  assert.equal(b.x, prevX, 'stunned hero must NOT move via validateHeroMove');

  const aHpBefore = sim.getHero('a')!.hp;
  sim.handleAttackEntity('b', 'hero', 'a', 220, 'Tatsumaki', now + 250, 'W_U');
  assert.equal(sim.getHero('a')!.hp, aHpBefore, 'stunned hero must NOT cast skills or deal damage');
});

test('MOBA CC: Garp knockback displaces victim away and clamps outside living towers', () => {
  const { sim, a, b, now } = createCcSim('garp_fist');
  const outerMid = MOBA_TOWER_SPECS.find((t) => t.id === 't2_outer_mid')!;
  // Position attacker just in front of victim who is right next to a living tower
  a.x = outerMid.x - 6;
  a.z = outerMid.z;
  b.x = outerMid.x - 4.2;
  b.z = outerMid.z;

  const startX = b.x;
  sim.handleAttackEntity('a', 'hero', 'b', 200, 'Galaxy Divide', now + 100, 'I_neutral');
  sim.tick(0.15, now + 250);
  sim.tick(0.15, now + 400);

  // Victim must be pushed away from attacker, yet never inside tower core radius (< 3.5m)
  const distFromTower = Math.hypot(b.x - outerMid.x, b.z - outerMid.z);
  assert.ok(distFromTower >= 3.55, `knockback must clamp out of tower footprint, got ${distFromTower.toFixed(2)}m`);
  assert.notEqual(b.x, startX, 'knockback must displace victim');
});

test('MOBA CC: Blackbeard Black Vortex pulls victim closer & Aokiji slow cuts movement speed', () => {
  const { sim: pullSim, a: bb, b: vic, now } = createCcSim('blackbeard_dark');
  bb.x = 0;
  bb.z = 0;
  vic.x = 9;
  vic.z = 0;
  pullSim.handleAttackEntity('a', 'hero', 'b', 160, 'Kurouzu', now + 100, 'W_U');
  pullSim.tick(0.15, now + 250);
  pullSim.tick(0.15, now + 400);
  assert.ok(vic.x < 7.5, `Black Vortex pull must drag victim closer from 9m, got ${vic.x}`);

  const { sim: slowSim, b: slowed, now: t2 } = createCcSim('aokiji_frost');
  slowSim.handleAttackEntity('a', 'hero', 'b', 160, 'Pheasant Beak', t2 + 100, 'W_U');
  const mods = slowSim.getHeroCcModifiers('b');
  assert.ok(mods.moveSpeedMult < 0.65, `Aokiji slow must significantly reduce moveSpeedMult, got ${mods.moveSpeedMult}`);
  // Sprint summoner spell cleanses CC!
  slowed.summonerSpellId = 'sprint';
  slowed.summonerCooldownSec = 0;
  slowSim.castSummonerSpell('b', 1, 0, t2 + 180);
  slowSim.tick(0.05, t2 + 230);
  assert.equal(slowSim.getHeroCcModifiers('b').moveSpeedMult, 1, 'Sprint cleanse must remove active slow');
});

test('MOBA CC: resolveSkillCrowdControl grants knockback on combo_finisher', () => {
  const cc = resolveSkillCrowdControl({ fighterId: 'luffy', skillSlot: 'combo_finisher' });
  assert.equal(cc?.kind, 'knockback');
  assert.equal(cc?.distanceM, 2.8);

  const launchCc = resolveSkillCrowdControl({ fighterId: 'luffy', skillSlot: 'combo_finisher', launch: true });
  assert.equal(launchCc?.kind, 'airborne');
});

test('MOBA CC: jungle buffs & small camps can be stunned, knocked back outside walls, and launched airborne while epics cap to slow', () => {
  const { sim, a, now } = createCcSim('enel_god');
  const blueBuff = sim.monsters.find((m) => m.kind === 'blue_buff' && m.teamSide === 1)!;
  blueBuff.alive = true;
  blueBuff.hp = blueBuff.maxHp;
  a.x = blueBuff.x - 4;
  a.z = blueBuff.z;
  a.hp = a.maxHp;
  const heroHpBefore = a.hp;

  // Stun monster -> cannot attack even at 0 cooldown and shows stun in snapshot
  blueBuff.attackCooldown = 0;
  sim.handleAttackEntity('a', 'monster', blueBuff.id, 180, 'El Thor', now + 100, 'I_neutral');
  sim.tick(0.1, now + 150);
  assert.equal(a.hp, heroHpBefore, 'stunned jungle monster must NOT deal counter-attack damage');
  const snapStun = sim.buildTeamSnapshot(1, true, now + 150);
  const netBlue = snapStun.monsters.find((m) => m.id === blueBuff.id)!;
  assert.ok(netBlue.cc?.some((c) => c.k === 'stun'), 'monster snapshot must expose stun CC');

  // Knockback on jungle wolves from Luffy/Garp pushes wolves & respects wall boundaries
  const { sim: kbSim, a: kbAttacker, now: kbNow } = createCcSim('garp_fist');
  const wolves = kbSim.monsters.find((m) => m.kind === 'wolves' && m.teamSide === 1)!;
  wolves.alive = true;
  wolves.hp = wolves.maxHp;
  const startWx = wolves.x;
  const startWz = wolves.z;
  kbAttacker.x = wolves.x - 3.5;
  kbAttacker.z = wolves.z;
  kbSim.handleAttackEntity('a', 'monster', wolves.id, 200, 'Galaxy Divide', kbNow + 100, 'I_neutral');
  kbSim.tick(0.15, kbNow + 250);
  assert.ok(wolves.x > startWx + 0.5, `knockback must push wolves away (${wolves.x} vs ${startWx})`);
  for (const w of MOBA_WALL_SPECS) {
    assert.ok(signedDistanceToWall(wolves.x, wolves.z, w) >= 0.9, 'knocked monster must not clip wall');
  }
  assert.ok(Math.hypot(wolves.x - startWx, wolves.z - startWz) > 0.5);

  // Airborne ultimate lifts jungle buff into the air (y > 0) and exposes y in snapshot
  const { sim: airSim, a: airAtk, now: airNow } = createCcSim('luffy_post_ts');
  const redBuff = airSim.monsters.find((m) => m.kind === 'red_buff' && m.teamSide === 1)!;
  redBuff.alive = true;
  redBuff.hp = redBuff.maxHp;
  airAtk.x = redBuff.x - 3;
  airAtk.z = redBuff.z;
  airSim.handleAttackEntity('a', 'monster', redBuff.id, 240, 'Bajrang Gun', airNow + 100, 'O_ult');
  assert.ok(redBuff.y > 0, `expected monster airborne y > 0, got ${redBuff.y}`);
  const airSnap = airSim.buildTeamSnapshot(1, true, airNow + 120);
  const netRed = airSnap.monsters.find((m) => m.id === redBuff.id)!;
  assert.ok((netRed.y ?? 0) > 0, 'airborne monster height must sync in snapshot');

  // Epic Kraken ignores knockback/stun displacement while taking capped slow
  const kraken = kbSim.monsters.find((m) => m.kind === 'kraken')!;
  kraken.alive = true;
  kraken.hp = kraken.maxHp;
  const kx = kraken.x;
  kbAttacker.x = kraken.x - 4;
  kbAttacker.z = kraken.z;
  kbSim.handleAttackEntity('a', 'monster', kraken.id, 200, 'Galaxy Divide', kbNow + 1200, 'I_neutral');
  kbSim.tick(0.15, kbNow + 1350);
  // Kraken chases left toward attacker (-x) at slowed speed (~0.9m in 0.15s) instead of being knocked right (+x)
  assert.ok(
    kraken.x <= kx && kraken.x > kx - 1.05,
    `epic Kraken must ignore +x knockback displacement and walk slowed (kx=${kx}, now=${kraken.x})`
  );
  const krakenSnap = kbSim.buildTeamSnapshot(1, true, kbNow + 1350).monsters.find((m) => m.id === kraken.id)!;
  assert.ok(krakenSnap.cc?.some((c) => c.k === 'slow'), 'epic Kraken must still receive capped slow feedback');
});

test('MOBA CC: lane minions suffer stun, knockback, airborne lift & single AoE skill hits hero + minion + monster together', () => {
  const { sim, a, b, now } = createCcSim('garp_fist');
  const mon = sim.monsters.find((m) => m.kind === 'wolves' && m.teamSide === 1)!;
  mon.alive = true;
  mon.hp = mon.maxHp;

  a.x = 0;
  a.z = 0;
  b.x = 4;
  b.z = 0;
  mon.x = 0;
  mon.z = 5;

  const enemyMinion = {
    id: 8801,
    team: 2 as const,
    lane: 'mid' as const,
    kind: 'melee' as const,
    x: 3.2,
    y: 0,
    z: 1.5,
    facingYaw: 0,
    hp: 900,
    maxHp: 900,
    atk: 45,
    speed: 7.4,
    range: 2.6,
    waypointIdx: 2,
    attackCooldown: 0,
    attacking: false,
    lastDamagerUid: null,
    lastDamagedAtMs: 0,
    ccState: createCrowdControlRuntimeState(),
  };
  sim.minions.push(enemyMinion);

  const bHp0 = b.hp;
  const mHp0 = enemyMinion.hp;
  const monHp0 = mon.hp;
  const minX0 = enemyMinion.x;

  // Same-timestamp AoE hits 3 distinct targets: hero + minion + monster!
  sim.handleAttackEntity('a', 'hero', 'b', 180, 'Galaxy Divide', now + 100, 'I_neutral');
  sim.handleAttackEntity('a', 'minion', '8801', 180, 'Galaxy Divide', now + 100, 'I_neutral');
  sim.handleAttackEntity('a', 'monster', mon.id, 180, 'Galaxy Divide', now + 100, 'I_neutral');

  assert.ok(b.hp < bHp0, 'AoE hit 1 (hero) must deal damage');
  assert.ok(enemyMinion.hp < mHp0, 'AoE hit 2 (minion) must deal damage');
  assert.ok(mon.hp < monHp0, 'AoE hit 3 (monster) must deal damage');

  // Repeating the exact same target 20ms later must be blocked by per-target cooldown
  const bHpAfterFirst = b.hp;
  sim.handleAttackEntity('a', 'hero', 'b', 180, 'Galaxy Divide', now + 120, 'I_neutral');
  assert.equal(b.hp, bHpAfterFirst, '20ms duplicate spam on same target must be blocked');

  sim.tick(0.15, now + 260);
  assert.ok(enemyMinion.x > minX0 + 0.4, `minion must be knocked back (${enemyMinion.x} vs ${minX0})`);
  const snapMin = sim.buildTeamSnapshot(1, true, now + 260).minions.find((m) => m.id === 8801)!;
  assert.ok(snapMin.cc?.some((c) => c.k === 'knockback' || c.k === 'stun'), 'minion snapshot must include active CC');
});
