import test from 'node:test';
import assert from 'node:assert/strict';
import { MOBA_ITEMS_CATALOG, MOBA_ITEM_MAP } from '../../shared/combatConstants.ts';
import { recipe, RIFT_WALK_SPEED, workshop } from '../../shared/mobaWorkshop.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

function setup() {
  const sim = new MobaMatchSimulation('GEAR', [
    {uid:'a',slot:1,team:1,username:'A',fighterId:'luffy',skinId:'default',maxHp:3200},
    {uid:'b',slot:4,team:2,username:'B',fighterId:'zoro',skinId:'default',maxHp:3200}
  ], 10000);
  const hero = sim.getHero('a')!;
  hero.gold = 30000;
  hero.x = -45;
  hero.z = 12;
  return { sim, hero, buy: (id:string)=>sim.handleShopBuy('a',id).ok };
}

test('All shop recipes require three unique components and charge exactly catalog cost',()=>{
  for (const spec of MOBA_ITEMS_CATALOG) {
    const {sim,hero,buy}=setup();
    const parts = recipe(spec.id);
    assert.equal(new Set(parts).size,3);
    hero.gold = spec.cost;
    for (const part of parts) {
      assert.equal(buy(spec.id),false);
      assert.ok(buy(part),part);
      assert.equal(buy(part),false);
    }
    assert.equal(hero.gold,workshop(spec,hero.items).price);
    assert.ok(buy(spec.id),spec.id);
    assert.equal(hero.gold,0);
    assert.deepEqual(hero.items,[spec.id]);
    const stats=sim.getHeroCombatStats('a')!;
    for (const [stat,value] of Object.entries(spec.stats)) assert.equal(stats[stat as keyof typeof stats],value,spec.id);
  }
});

test('Shop allows sixth recipe, rejects extra boots and returns base speed after sale',()=>{
  const {sim,hero,buy}=setup();
  const speed=()=>sim.buildTeamSnapshot(1,true,11000).heroes[0].walkSpeed!;
  assert.equal(speed(),RIFT_WALK_SPEED);
  const ids=['moba_kizaru_boots','moba_enma_katana','moba_jozu_diamond','moba_ope_heart','moba_yomi_revive','moba_bari_aegis'];
  for(const id of ids) {
    for (const part of recipe(id)) assert.ok(buy(part));
    assert.ok(buy(id));
    assert.ok(workshop(MOBA_ITEM_MAP.moba_boots_haki,hero.items).blocked);
  }
  assert.ok(speed()>RIFT_WALK_SPEED);
  assert.equal(buy('part_blade'),false);
  assert.ok(sim.handleShopBuy('a',ids[0],0).ok);
  assert.equal(speed(),RIFT_WALK_SPEED);
  assert.deepEqual(hero.items,ids.slice(1));
});
