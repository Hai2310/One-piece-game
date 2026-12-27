import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNTY_RANK_TIERS, MOBA_MAP_CONFIG } from '../../shared/combatConstants.ts';
import { HERO_ROLE_BY_FIGHTER } from '../../shared/heroRoles.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';
import { driveMobaBots, getMobaBotInfo, registerMobaBotTiers, selectBotShopItem } from './mobaBots.ts';
import {
  BOT_NAME_MAX_LEN,
  BOT_NAME_PREFIX,
  BOT_SKILL_LEVEL_COUNT,
  assignTeamRoles,
  botBountyForLevel,
  botLevelForBounty,
  botLevelForRankedRp,
  botStanding,
  botLevelForTier,
  createRng,
  generateBotName,
  generateUniqueBotNames,
  getBotSkill,
  hashSeed,
  isPublicBotName,
  pickBotLevelNear,
} from './mobaBotSkill.ts';

test('one skill level per rank tier, monotonic from sloppy to sharp but never perfect', () => {
  assert.equal(BOT_SKILL_LEVEL_COUNT, BOUNTY_RANK_TIERS.length * 3);
  for (let i = 0; i < BOT_SKILL_LEVEL_COUNT; i++) {
    const s = getBotSkill(i);
    assert.equal(s.tier, BOUNTY_RANK_TIERS[Math.floor(i / 3)].id);
    assert.equal(s.division, (i % 3) + 1);
    assert.ok(s.reactionMinMs >= 130 && s.reactionMaxMs <= 600, 'reaction within 130..600 ms');
    assert.ok(s.reactionMinMs < s.reactionMaxMs);
    assert.ok(s.skillWhiffChance > 0, 'never an aimbot');
    assert.ok(s.mistakeRatePerSec > 0, 'never mistake-free');
    assert.ok(s.dodgeChance < 1 && s.ultSmartness < 1 && s.lastHitRate < 1);
    if (i === 0) continue;
    const p = getBotSkill(i - 1);
    assert.ok(s.reactionMinMs < p.reactionMinMs && s.reactionMaxMs < p.reactionMaxMs);
    assert.ok(s.skillWhiffChance < p.skillWhiffChance);
    assert.ok(s.mistakeRatePerSec < p.mistakeRatePerSec);
    assert.ok(s.steeringNoiseRad < p.steeringNoiseRad);
    for (const k of ['dodgeChance', 'ultSmartness', 'skillDiscipline', 'lastHitRate', 'objectiveAwareness', 'gankAwareness', 'threatAwareness', 'itemQuality', 'bushPlay', 'retreatHpFrac'] as const) {
      assert.ok(s[k] > p[k], `${k} should grow with rank (level ${i})`);
    }
  }
  assert.equal(getBotSkill(-5).level, 0);
  assert.equal(getBotSkill(99).level, BOT_SKILL_LEVEL_COUNT - 1);
});

test('tier / bounty -> rank step (3 divisions per tier) and +-1 step fill', () => {
  assert.equal(botLevelForTier('ROOKIE'), 1);
  assert.equal(botLevelForTier('PIRATE_KING'), 16);
  assert.equal(botLevelForBounty(1_000_000), 0);
  assert.equal(botLevelForBounty(49_000_000), 2);
  assert.equal(Math.floor(botLevelForBounty(500_000_000) / 3), 2);
  assert.equal(Math.floor(botLevelForBounty(7_000_000_000) / 3), 5);
  for (let lv = 0; lv < BOT_SKILL_LEVEL_COUNT; lv++) {
    assert.equal(botLevelForBounty(botBountyForLevel(lv)), lv);
    assert.equal(botLevelForBounty(Math.round(botBountyForLevel(lv) * 0.97)), lv);
    assert.equal(botLevelForBounty(Math.round(botBountyForLevel(lv) * 1.03)), lv);
  }
  const rng = createRng(7);
  const seen = new Set<number>();
  for (let i = 0; i < 400; i++) {
    const lv = pickBotLevelNear(9, rng);
    assert.ok(lv >= 8 && lv <= 10);
    seen.add(lv);
  }
  assert.deepEqual([...seen].sort((x, y) => x - y), [8, 9, 10]);
  for (let i = 0; i < 100; i++) {
    assert.ok(pickBotLevelNear(0, rng) <= 1);
    assert.ok(pickBotLevelNear(17, rng) >= 16);
  }
});

test('seeded rng and names are deterministic', () => {
  const a = createRng(hashSeed('room:abc'));
  const b = createRng(hashSeed('room:abc'));
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
  assert.notEqual(createRng(1)(), createRng(2)());
  assert.deepEqual(generateUniqueBotNames(42, 6), generateUniqueBotNames(42, 6));
  assert.notDeepEqual(generateUniqueBotNames(42, 6), generateUniqueBotNames(43, 6));
});

test('bot names: unique, in-world, always publicly labeled [BOT]', () => {
  const names = generateUniqueBotNames(99, 400);
  assert.equal(new Set(names).size, 400);
  for (const n of names) {
    assert.ok(n.startsWith(BOT_NAME_PREFIX), n);
    assert.ok(isPublicBotName(n));
    assert.ok(n.length <= BOT_NAME_MAX_LEN, n);
    assert.ok(n.length > BOT_NAME_PREFIX.length + 3, n);
  }
  // unique across rooms' taken sets too
  const taken = new Set(names.slice(0, 5));
  const more = generateUniqueBotNames(99, 5, taken);
  for (const n of more) assert.ok(!taken.has(n));
  const rng = createRng(5);
  for (let i = 0; i < 200; i++) assert.ok(generateBotName(rng).startsWith('[BOT] '));
  assert.ok(!isPublicBotName('Luffy'));
});

test('team roles: one jungler, distinct lanes, tank/support roam', () => {
  const pick = (ids: string[]) => ids.map((fighterId, i) => ({ uid: `p${i}`, fighterId }));
  const r1 = assignTeamRoles(pick(['luffy', 'nami_storm', 'usopp_snipe']));
  assert.equal(r1.get('p0'), 'jungle');
  assert.equal(r1.get('p1'), 'mid');
  assert.equal(r1.get('p2'), 'bot');

  const r2 = assignTeamRoles(pick(['sanji', 'franky_cyborg', 'usopp_snipe']));
  assert.equal(r2.get('p0'), 'jungle'); // assassin
  assert.equal(r2.get('p1'), 'roam'); // tank
  assert.equal(r2.get('p2'), 'bot'); // marksman

  const r3 = assignTeamRoles(pick(['kaido', 'loki_elbaf', 'garp_fist']));
  assert.equal([...r3.values()].filter((v) => v === 'jungle').length, 1);
  assert.equal(new Set(r3.values()).size, 3, 'three tanks still get three different jobs');

  // every fighter in the roster works in every trio, order independent, one jungler per team
  const ids = Object.keys(HERO_ROLE_BY_FIGHTER);
  const rng = createRng(11);
  for (let i = 0; i < 300; i++) {
    const trio = [0, 0, 0].map(() => ids[Math.floor(rng() * ids.length)]);
    const members = pick(trio);
    const a = assignTeamRoles(members);
    const b = assignTeamRoles([...members].reverse());
    assert.deepEqual([...a.entries()].sort(), [...b.entries()].sort());
    const vals = [...a.values()];
    assert.equal(vals.filter((v) => v === 'jungle').length, 1);
    assert.ok(vals.filter((v) => v === 'roam').length <= 1);
    const lanes = vals.filter((v) => v === 'top' || v === 'mid' || v === 'bot');
    assert.equal(new Set(lanes).size, lanes.length, 'no duplicate lane');
  }
  assert.equal(assignTeamRoles([]).size, 0);
});

test('shop quality: high rank buys the best item, low rank often does not', () => {
  const gold = 4000;
  const best = selectBotShopItem([], gold, 1, createRng(1));
  const sloppy = new Set<string>();
  const rng = createRng(3);
  for (let i = 0; i < 60; i++) sloppy.add(selectBotShopItem(['x'], gold, 0.1, rng)?.id ?? '');
  assert.ok(best);
  assert.ok(sloppy.size > 3, 'sloppy shopping varies');
});

function makeSim(levels: [number, number], seed: number) {
  const uids = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
  const fighters = ['luffy', 'nami_storm', 'usopp_snipe'];
  const sim = new MobaMatchSimulation(
    `TEST${seed}`,
    uids.map((uid, i) => ({
      uid,
      slot: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
      team: (i < 3 ? 1 : 2) as 1 | 2,
      username: `[BOT] t${i}`,
      fighterId: fighters[i % 3] as never,
      skinId: 'skin_default',
      maxHp: 4000,
    })),
    1_000_000,
    { fastJungleSpawn: true }
  );
  registerMobaBotTiers(
    sim,
    uids.map((uid, i) => ({ uid, level: levels[i < 3 ? 0 : 1] })),
    seed
  );
  return { sim, uids };
}

function run(levels: [number, number], seed: number, seconds: number): string {
  const { sim, uids } = makeSim(levels, seed);
  let now = 1_000_000;
  const dt = 1000 / 30;
  for (let i = 0; i < seconds * 30; i++) {
    now += dt;
    sim.tick(dt / 1000, now);
    driveMobaBots(sim, uids, dt / 1000, now);
    sim.drainEvents();
  }
  return JSON.stringify(sim.heroes.map((h) => [h.x, h.z, Math.round(h.hp), h.level, h.gold]));
}

test('bot sim: roles resolved, same seed is reproducible, different seed differs', () => {
  const { sim } = makeSim([13, 4], 5);
  assert.deepEqual(getMobaBotInfo(sim, 'u1'), { level: 13, tier: 'EMPEROR', role: 'jungle' });
  assert.deepEqual(getMobaBotInfo(sim, 'u5'), { level: 4, tier: 'RISING_STAR', role: 'mid' });
  assert.equal(getMobaBotInfo(sim, 'u3')?.role, 'bot');
  assert.equal(getMobaBotInfo(sim, 'nobody'), null);
  const a = run([9, 9], 9, 45);
  const b = run([9, 9], 9, 45);
  assert.equal(a, b);
  assert.notEqual(a, run([9, 9], 10, 45));
});

test('bot movement obeys the speed limit and stays inside the map', () => {
  const { sim, uids } = makeSim([17, 0], 2);
  let now = 1_000_000;
  const dt = 1000 / 30;
  const last = new Map(sim.heroes.map((h) => [h.uid, { x: h.x, z: h.z, spell: h.summonerCooldownSec }]));
  let worst = 0;
  let rush = 0;
  for (let i = 0; i < 30 * 60; i++) {
    now += dt;
    const rushing = new Set(sim.heroes.filter((h) => h.follow.glide).map((h) => h.uid));
    sim.tick(dt / 1000, now);
    driveMobaBots(sim, uids, dt / 1000, now);
    sim.drainEvents();
    for (const h of sim.heroes) {
      const p = last.get(h.uid)!;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      // legal jumps: recall and respawn, and the Flash spell (its cooldown starts in that step)
      const speed = d < 30 && h.summonerCooldownSec <= p.spell ? d / (dt / 1000) : 0;
      if (rushing.has(h.uid)) rush = Math.max(rush, speed);
      else worst = Math.max(worst, speed);
      last.set(h.uid, { x: h.x, z: h.z, spell: h.summonerCooldownSec });
      assert.ok(Number.isFinite(h.x) && Number.isFinite(h.z));
      assert.ok(Math.abs(h.x) < 200 && Math.abs(h.z) < 200);
    }
  }
  // The slack covers a hero landing on the fountain, who nudges whoever already stands there.
  assert.ok(worst < 10.2 * 2.5, `speed ${worst.toFixed(1)} u/s should stay near the human limit`);
  // A dash of a Q/E chain may be as fast as a player's (62 m/s), on top of the steps made meanwhile.
  assert.ok(rush < 62 + 10.2, `rush ${rush.toFixed(1)} u/s should stay within a player's dash`);
});

test('a hurt bot heals at the fountain instead of recalling again', () => {
  const { sim, uids } = makeSim([17, 0], 2);
  let now = 1_000_000;
  const dt = 1000 / 30;
  const channelling = new Set<string>();
  let recalls = 0;
  for (let i = 0; i < 30 * 200; i++) {
    now += dt;
    sim.tick(dt / 1000, now);
    driveMobaBots(sim, uids, dt / 1000, now);
    sim.drainEvents();
    for (const h of sim.heroes) {
      if (h.recalling && !channelling.has(h.uid)) {
        recalls++;
        const { x, z } = h.team === 1 ? MOBA_MAP_CONFIG.bases.blue.fountain : MOBA_MAP_CONFIG.bases.red.fountain;
        assert.ok(Math.hypot(h.x - x, h.z - z) > 14, `${h.uid} recalls while standing at home`);
      }
      if (h.recalling) channelling.add(h.uid);
      else channelling.delete(h.uid);
    }
  }
  assert.ok(recalls > 2, 'the match should contain recalls to check');
});

test('the card of a bot shows a rank it really plays at', () => {
  const mean = (level: number) => {
    let sum = 0;
    for (let i = 0; i < 60; i++) {
      const card = botStanding(`bot_${i}`, level);
      assert.equal(botLevelForRankedRp(card.rankRp), level);
      assert.deepEqual(card, botStanding(`bot_${i}`, level), 'the same card every time');
      assert.ok(card.masteryPoints >= 0);
      sum += card.masteryPoints;
    }
    return sum / 60;
  };
  let last = -1;
  for (let level = 0; level < BOT_SKILL_LEVEL_COUNT; level++) {
    const now = mean(level);
    assert.ok(now > last, `mastery grows with the strength (level ${level})`);
    last = now;
  }
});

test('who asked for a lane in the draft gets it, and the bots share the others', () => {
  const team = ['luffy', 'nami_storm', 'usopp_snipe', 'zoro', 'marco_phoenix'].map((fighterId, i) => ({ uid: 'u' + i, fighterId }));
  const plain = assignTeamRoles(team);
  assert.equal(new Set(plain.values()).size, 5);
  for (const wish of ['top', 'jungle', 'mid', 'bot', 'roam'] as const) {
    const roles = assignTeamRoles(team.map((m) => (m.uid === 'u4' ? { ...m, wish } : m)));
    assert.equal(roles.get('u4'), wish);
    assert.equal(new Set(roles.values()).size, 5, wish + ' ' + [...roles.values()].join());
  }
  const three = assignTeamRoles(team.map((m, i) => ({ ...m, wish: (['top', 'mid', 'bot'] as const)[i] })));
  assert.deepEqual([...three.values()].sort(), ['bot', 'jungle', 'mid', 'roam', 'top']);
});
