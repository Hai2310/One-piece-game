import assert from 'node:assert/strict';
import test from 'node:test';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog.ts';
import { UNION, UNION_GROUND, unionArt, unionOfStage, unionPart, unionSpec, unionStage, type UnionFinale } from '../../shared/unions.ts';
import { getCharacterSpec } from '../game/specsLoader.ts';
import { hueOf, threeTones } from '../game/vfx/anime/unions.ts';
import { brushOf } from '../game/vfx/anime/brushes.ts';
import { duelGround } from '../../shared/unions.ts';
import { MobaMatchSimulation } from './mobaSimulation.ts';

const start = 100000;
function field(bots: string[] = ['b', 'c'], ids: FighterId[] = ['luffy_post_ts', 'zoro', 'sanji']) {
  const seat = (uid: string, slot: number, team: 1 | 2, fighterId: FighterId) => ({ uid, slot, team, username: uid.toUpperCase(), fighterId, skinId: 'skin_default', maxHp: 4000, isBot: bots.includes(uid) });
  const sim = new MobaMatchSimulation('U', [seat('a', 1, 1, ids[0]), seat('b', 2, 1, ids[1]), seat('c', 3, 1, ids[2]), seat('x', 6, 2, 'zoro'), seat('y', 7, 2, 'nami_storm')] as never, start);
  const [a, b, c, x, y] = ['a', 'b', 'c', 'x', 'y'].map((uid) => sim.getHero(uid)!);
  for (const [i, h] of [a, b, c].entries()) Object.assign(h, { x: -30, z: 3 * i, rage: 300, level: 10 });
  Object.assign(x, { x: -14, z: 2, level: 10 });
  Object.assign(y, { x: -10, z: 6, level: 10 });
  const clock = { now: start };
  const run = (sec: number) => { for (let i = Math.round(sec / 0.05); i-- > 0;) sim.tick(0.05, clock.now += 50); };
  return { sim, a, b, c, x, y, clock, run };
}

type Field = ReturnType<typeof field>;
/** All three vote, and whoever is drawn chooses this place. */
function strike({ sim, clock }: Field, x: number, z: number): string {
  for (const uid of ['a', 'b', 'c']) sim.callUnion(uid, clock.now);
  const chooser = sim.buildTeamSnapshot(1, false, clock.now).heroes.find((h) => h.unionPact?.chooser)!.uid;
  for (const uid of ['a', 'b', 'c']) if (uid !== chooser) assert.equal(sim.aimUnion(uid, x, z, clock.now), false);
  assert.ok(sim.aimUnion(chooser, x, z, clock.now));
  return chooser;
}

test('all three have to vote; one drawn by lot chooses the ground; only then the rage is spent', () => {
  const drawn = new Set<string>();
  for (let n = 0; n < 60; n++) {
    const f = field([]), { sim, a, b, c, clock } = f;
    assert.equal(sim.callUnion('a', clock.now), 'wait');
    assert.equal(sim.callUnion('b', clock.now), 'wait');
    assert.equal(sim.callUnion('c', clock.now), 'pact');
    assert.deepEqual([a.rage, b.rage, c.rage], [300, 300, 300]);
    assert.equal(sim.buildTeamSnapshot(2, false, clock.now).heroes.some((h) => h.unionPact), false);
    drawn.add(sim.buildTeamSnapshot(1, false, clock.now).heroes.find((h) => h.unionPact?.chooser)!.uid);
  }
  assert.equal(drawn.size, 3);
});

test('waves, then the great blow, and the team has to wait before it can do this again', () => {
  const f = field([]), { sim, a, b, c, x, clock, run } = f;
  strike(f, -14, 2);
  assert.deepEqual([a.rage, b.rage, c.rage], [0, 0, 0]);
  assert.ok([a, b, c].every((h) => h.ultimate && h.shieldHp > 0));
  const hp = x.hp;
  run(UNION.first - 0.1);
  assert.equal(x.hp, hp);
  run(0.2);
  assert.ok(x.hp < hp);
  run(UNION.blow - UNION.first);
  assert.ok(!a.ultimate && !b.ultimate && !c.ultimate);
  a.rage = 300;
  assert.equal(sim.callUnion('a', clock.now), false);
});

test('not without full rage, not from far away, and not before level 10', () => {
  for (const flaw of [{ rage: 299 }, { x: -60 }, { level: 9 }]) {
    const { sim, b, clock } = field([]);
    Object.assign(b, flaw);
    assert.equal(sim.callUnion('c', clock.now), 'wait');
    sim.callUnion('b', clock.now);
    assert.equal(sim.callUnion('a', clock.now), 'wait');
  }
  const { sim, a, clock } = field([]);
  a.rage = 200;
  assert.equal(sim.callUnion('a', clock.now), false);
});

test('bots at the side of a player agree by themselves and choose when drawn; a player who sleeps is decided for', () => {
  for (let n = 0; n < 12; n++) {
    const { sim, a, clock, run } = field(['b', 'c']);
    assert.equal(sim.callUnion('a', clock.now), 'wait');
    run(0.7);
    assert.ok(sim.buildTeamSnapshot(1, false, clock.now).heroes.find((h) => h.uid === 'a')!.unionPact);
    run(UNION.pickMs / 1000 + 0.1);
    assert.equal(a.rage < 50, true);
  }
});

test('when one of the three falls before the ground is chosen nobody pays', () => {
  const { sim, a, b, c, clock, run } = field([]);
  for (const uid of ['a', 'b', 'c']) sim.callUnion(uid, clock.now);
  Object.assign(b, { alive: false, hp: 0 });
  run(0.1);
  assert.equal(sim.buildTeamSnapshot(1, false, clock.now).heroes.some((h) => h.unionPact), false);
  assert.ok(a.rage === 300 && c.rage === 300);
});

test('whoever falls takes their part of the blow with them, and nobody outside the ground is hit', () => {
  const lost = (fall: boolean) => {
    const f = field([]), { b, c, x, y, run } = f;
    Object.assign(x, { maxHp: 90000, hp: 90000 });
    Object.assign(y, { x: 20, z: 20 });
    const far = y.hp;
    strike(f, -14, 2);
    if (fall) for (const h of [b, c]) Object.assign(h, { alive: false, hp: 0 });
    for (let t = 0; t < UNION.blow + 0.2; t += 0.05) { Object.assign(x, { x: -14, z: 2 }); run(0.05); }
    assert.ok(y.hp >= far);
    return 90000 - x.hp;
  };
  assert.ok(lost(true) < lost(false) * 0.6);
});

test('strong, yet a hero in full health lives through it', () => {
  for (const ids of [['luffy_post_ts', 'zoro', 'sanji'], ['akainu_magma', 'aokiji_frost', 'kizaru_light'], ['nami_storm', 'usopp_snipe', 'chopper_monster']] as FighterId[][]) {
    const f = field([], ids), { x, y, run } = f, hp = [x.hp, y.hp];
    strike(f, -12, 4);
    for (let t = 0; t < UNION.blow + 0.2; t += 0.05) { if (x.alive) Object.assign(x, { x: -14, z: 2 }); if (y.alive) Object.assign(y, { x: -10, z: 6 }); run(0.05); }
    const share = [1 - x.hp / hp[0], 1 - y.hp / hp[1]];
    assert.ok(share[0] > 0.55 && share[0] < 0.95, String(share));
  }
});

test('every form of every hero has a part of its own, and every trio an art', () => {
  const seen = new Set<string>();
  let forms = 0;
  for (const id of Object.keys(FIGHTER_CATALOG) as FighterId[]) for (let f = 0; f < getCharacterSpec(id).forms.length; f++) {
    const p = unionPart(id, f);
    forms++;
    seen.add(p.vi);
    assert.ok(p.en && p.vi !== 'Tuyệt Kỹ', `${id} ${f}`);
  }
  assert.equal(seen.size, forms);
  assert.equal(unionArt([{ id: 'sanji', form: 0 }, { id: 'luffy_post_ts', form: 4 }, { id: 'zoro', form: 2 }]).bond, true);
  assert.equal(unionArt([{ id: 'zoro', form: 0 }, { id: 'rayleigh_dark', form: 0 }, { id: 'nami_storm', form: 0 }]).finale, 'cross');
  assert.equal(unionArt([{ id: 'zoro', form: 0 }, { id: 'jinbe_tide', form: 0 }, { id: 'usopp_snipe', form: 0 }]).finale, 'nova');
});

test('straight lines, fans, discs and what bursts round the three: exactly the marked ground is struck', () => {
  const trios: Record<UnionFinale, FighterId[]> = {
    cross: ['zoro', 'law_surgeon', 'brook_pre_ts'], rays: ['kizaru_light', 'franky_cyborg', 'usopp_sogeking'], rift: ['ace_flame', 'marco_phoenix', 'whitebeard_quake'], beasts: ['kaido', 'loki_elbaf', 'magellan_venom'],
    meteor: ['garp_fist', 'ace_flame', 'luffy_post_ts'], nova: ['luffy_post_ts', 'zoro', 'sanji'], tempest: ['akainu_magma', 'aokiji_frost', 'kizaru_light'], garden: ['brook_soul', 'franky_cyborg', 'robin_bloom'], king: ['roger_king', 'shanks_crimson', 'rayleigh_dark'],
  };
  for (const [finale, ids] of Object.entries(trios) as [UnionFinale, FighterId[]][]) {
    assert.equal(unionArt(ids.map((id) => ({ id, form: 0 }))).finale, finale, finale);
    const f = field([], ids), { sim, x, y, clock, run } = f, { shape, range, radius } = UNION_GROUND[finale];
    for (const uid of ['a', 'b', 'c']) sim.callUnion(uid, clock.now);
    const lead = sim.getHero(sim.buildTeamSnapshot(1, false, clock.now).heroes.find((h) => h.unionPact?.chooser)!.uid)!, z = lead.z;
    assert.ok(sim.aimUnion(lead.uid, lead.x + 9, z, clock.now));
    // One stands just inside the border, the other just outside.
    const end = shape === 'circle' ? 9 + radius : range, put = () => { Object.assign(x, { x: lead.x + end - 1.5, z, maxHp: 90000, hp: Math.max(x.hp, 1) }); Object.assign(y, { x: lead.x + end * 0.6, z: z + radius + 2.5 }); };
    put();
    Object.assign(x, { hp: 90000 });
    const own = y.hp;
    for (let t = 0; t < UNION.blow + 0.2; t += 0.05) { put(); run(0.05); }
    assert.ok(x.hp < 90000, `${finale}: not struck inside`);
    assert.ok(y.hp >= own, `${finale}: struck outside`);
    for (const i of [0, 1, 2]) assert.deepEqual(unionOfStage(unionStage(i, finale)), unionSpec(i, finale));
  }
});

test('the three streams never share a colour, whoever stands together', () => {
  const ids = Object.keys(FIGHTER_CATALOG) as FighterId[], apart = (a: number, b: number) => (a < 0 || b < 0 ? (a === b ? 0 : 90) : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)));
  for (const a of ids) for (const b of ids) for (const c of ids) {
    if (a >= b || b >= c) continue;
    const h = threeTones([a, b, c].map((id) => brushOf(id, 0).tone)).map(hueOf);
    assert.ok(apart(h[0], h[1]) >= 38 && apart(h[0], h[2]) >= 38 && apart(h[1], h[2]) >= 38, `${a} ${b} ${c}: ${h}`);
  }
});

test('in a duel the ground is smaller, yet wide, and the ways of aiming stay different', () => {
  for (const finale of Object.keys(UNION_GROUND) as UnionFinale[]) {
    const d = duelGround(finale), g = UNION_GROUND[finale];
    assert.equal(d.shape, g.shape);
    assert.ok(d.radius >= 4.5 && d.radius <= g.radius && d.range <= 30, finale);
  }
});
