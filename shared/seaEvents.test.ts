import assert from 'node:assert/strict';
import test from 'node:test';
import { BOUNTY_ROAD, FUND_DIAMONDS, GROWTH_FUND_PACK, openRoadClaims } from './bountyRoad.ts';
import { ALL_FIGHTER_IDS, COSMETIC_ITEMS, FIGHTER_CATALOG, TOPUP_PACKAGES } from './economyCatalog.ts';
import {
  FIRST_MATES, SEA_THEMES, SEA_TRACK, currentSeaEvent, fitsTheme, goldenHours, isGoldenHour, isStarHero, matchShells,
  seaEventOfWeek, seaOffers, seaWeek, seaWeekEnd, seaWeekStart, treasureWeekend,
} from './seaEvents.ts';
import { priceAfter, shopDiscount } from './shopPrice.ts';

const at = (iso: string) => Date.parse(iso);

test('a week turns on Monday 07:00 in Vietnam', () => {
  const monday = at('2026-12-28T07:00:00+07:00');
  assert.equal(seaWeekStart(seaWeek(monday)), monday);
  assert.equal(seaWeek(monday - 1), seaWeek(monday) - 1);
  assert.equal(seaWeekEnd(seaWeek(monday)), at('2027-01-04T07:00:00+07:00'));
});

test('themes follow each other and every theme brings heroes of its own', () => {
  const first = seaWeek(at('2026-12-28T12:00:00Z'));
  assert.equal(seaEventOfWeek(first).theme.id, 'strawhats');
  assert.deepEqual(
    Array.from({ length: 6 }, (_, i) => seaEventOfWeek(first + i).theme.id),
    SEA_THEMES.map((t) => t.id),
  );
  // The week before the first one, and one far away, must work as well.
  assert.equal(seaEventOfWeek(first - 1).theme.id, 'duels');
  assert.notDeepEqual(seaEventOfWeek(first).stars, seaEventOfWeek(first + 6).stars);
  assert.deepEqual(seaEventOfWeek(first).stars, seaEventOfWeek(first + 18).stars);

  for (const theme of SEA_THEMES) {
    assert.ok(COSMETIC_ITEMS.some((c) => c.id === theme.keepsake), theme.keepsake);
    for (const id of theme.heroes ?? []) assert.ok(ALL_FIGHTER_IDS.includes(id), id);
    for (const trio of theme.stars) {
      assert.equal(new Set(trio).size, 3);
      for (const id of trio) assert.ok(FIGHTER_CATALOG[id], id);
      // Somebody who owns nothing yet can always reach the double shells.
      assert.ok(theme.modes || trio.some((id) => theme.heroes?.includes(id)), theme.id);
    }
  }
  assert.ok(FIRST_MATES.every((id) => FIGHTER_CATALOG[id]));
});

test('golden hours and the treasure weekend are the ones on the poster', () => {
  assert.equal(isGoldenHour(at('2026-12-29T18:59:59+07:00')), false);
  assert.equal(isGoldenHour(at('2026-12-29T19:00:00+07:00')), true);
  assert.equal(isGoldenHour(at('2026-12-29T22:00:00+07:00')), false);
  assert.equal(goldenHours(at('2026-12-29T23:00:00+07:00')).from, at('2026-12-30T19:00:00+07:00'));
  assert.equal(treasureWeekend(at('2027-01-01T17:59:00+07:00')).on, false);
  assert.equal(treasureWeekend(at('2027-01-01T18:00:00+07:00')).on, true);
  assert.equal(treasureWeekend(at('2027-01-04T06:59:00+07:00')).on, true);
  assert.equal(treasureWeekend(at('2027-01-04T07:00:00+07:00')).on, false);
});

test('shells: winning pays more, a match thrown away pays little, practice least', () => {
  const m = { online: true, mode: 'RANKED_3V3', won: true, seconds: 900 } as const;
  assert.ok(matchShells(m) > matchShells({ ...m, won: false }));
  assert.ok(matchShells({ ...m, seconds: 60 }) < matchShells({ ...m, won: false }));
  assert.ok(matchShells({ ...m, online: false }) < matchShells({ ...m, mode: 'RANKED_1V1' }));
  const straw = SEA_THEMES[0];
  assert.ok(fitsTheme(straw, { mode: 'RANKED_1V1', heroId: 'zoro' }));
  assert.ok(!fitsTheme(straw, { mode: 'RANKED_1V1', heroId: 'kaido' }));
  assert.ok(SEA_TRACK.every((r, i) => i === 0 || r.at > SEA_TRACK[i - 1].at));
  assert.equal(new Set(seaOffers(currentSeaEvent()).map((o) => o.id)).size, 5);
});

test('the shop takes off what it says: the VIP level, and the star of the week in diamonds', () => {
  const now = at('2026-12-29T12:00:00Z');
  const [star] = currentSeaEvent(now).stars;
  assert.ok(isStarHero(star, now));
  assert.equal(shopDiscount(0, undefined, now), 0);
  assert.equal(shopDiscount(1, { type: 'SKIN', id: 'x', currency: 'GOLD' }, now), 5);
  assert.equal(shopDiscount(0, { type: 'FIGHTER', id: star, currency: 'DIAMONDS' }, now), 20);
  assert.equal(shopDiscount(0, { type: 'FIGHTER', id: star, currency: 'GOLD' }, now), 0);
  assert.equal(shopDiscount(12, { type: 'FIGHTER', id: star, currency: 'DIAMONDS' }, now), 60);
  assert.equal(shopDiscount(0, { type: 'FIGHTER', id: star, currency: 'DIAMONDS' }, now + 7 * 86_400_000), 0);
  assert.equal(priceAfter(2_980, 20), 2_384);
  assert.equal(priceAfter(0, 20), 0);
});

test('the growth fund pays what its pack promises', () => {
  const pack = TOPUP_PACKAGES.find((p) => p.id === GROWTH_FUND_PACK)!;
  assert.equal(FUND_DIAMONDS, 3_520);
  assert.ok(pack.name.length > 0);
  assert.equal(openRoadClaims(60_000_000, [], []).length, 3);
  assert.equal(openRoadClaims(60_000_000, [GROWTH_FUND_PACK], []).length, 6);
  assert.deepEqual(openRoadClaims(60_000_000, [GROWTH_FUND_PACK], ['br_1m:free', 'br_10m:free', 'br_50m:free']).map((c) => c.part), ['fund', 'fund', 'fund']);
  assert.ok(BOUNTY_ROAD.every((m, i) => i === 0 || m.bountyRequired > BOUNTY_ROAD[i - 1].bountyRequired));
});
