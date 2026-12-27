import assert from 'node:assert/strict';
import test from 'node:test';
import { MobaMatchSimulation } from './mobaSimulation';

const NOW = 10_000;

function makeSim() {
  return new MobaMatchSimulation(
    'SUMM',
    [
      { uid: 'a', slot: 1, team: 1, username: 'A', fighterId: 'luffy', skinId: 'default', maxHp: 5000 },
      { uid: 'r', slot: 4, team: 2, username: 'R', fighterId: 'zoro', skinId: 'default', maxHp: 5000 },
    ],
    NOW
  );
}

test('selectSummonerSpell rejects prototype keys and unknown ids without corrupting cooldowns', () => {
  const sim = makeSim();
  const a = sim.getHero('a')!;
  for (const bad of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'nope', 42, null]) {
    const res = sim.selectSummonerSpell('a', bad as never);
    assert.equal(res.ok, false, `spell id ${String(bad)} must be rejected`);
  }
  assert.equal(a.summonerSpellId, 'flash');
  assert.ok(Number.isFinite(a.summonerMaxCooldownSec));
  assert.equal(sim.selectSummonerSpell('a', 'heal').ok, true);
  assert.equal(a.summonerSpellId, 'heal');
});

test('handleShopBuy rejects prototype-key item ids (no NaN gold, no undefined items)', () => {
  const sim = makeSim();
  const a = sim.getHero('a')!;
  (sim as unknown as { allowRemoteShop: boolean }).allowRemoteShop = true;
  a.gold = 1000;
  for (const bad of ['constructor', '__proto__', 'toString']) {
    const res = sim.handleShopBuy('a', bad);
    assert.equal(res.ok, false, `item id ${bad} must be rejected`);
  }
  assert.equal(a.gold, 1000);
  assert.equal(a.items.length, 0);
});

test('surrender quorum ignores bots so a team with bot allies can still surrender', () => {
  const sim = new MobaMatchSimulation(
    'SURR',
    [
      { uid: 'h', slot: 1, team: 1, username: 'H', fighterId: 'luffy', skinId: 'default', maxHp: 5000 },
      { uid: 'b1', slot: 2, team: 1, username: 'B1', fighterId: 'zoro', skinId: 'default', maxHp: 5000, isBot: true },
      { uid: 'b2', slot: 3, team: 1, username: 'B2', fighterId: 'sanji', skinId: 'default', maxHp: 5000, isBot: true },
      { uid: 'r', slot: 4, team: 2, username: 'R', fighterId: 'nami_storm', skinId: 'default', maxHp: 5000 },
    ],
    NOW
  );
  (sim as unknown as { elapsedSec: number }).elapsedSec = 9999;
  assert.equal(sim.handleSurrenderVote('h', 'yes', NOW).ok, true);
  assert.equal(sim.winningTeam, 2);
});
