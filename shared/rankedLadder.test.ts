import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DIVISION_LABELS,
  DIVISION_PROMOTION_BOUNTY_BONUS,
  LEGEND_LOOK_STARS,
  LEGEND_START_RP,
  LEGEND_START_STARS,
  RANKED_TIERS,
  RANK_LOOK_COUNT,
  RP_PER_DIVISION,
  RP_PER_STAR,
  STAR_PROMOTION_BOUNTY_BONUS,
  TOP_RANK_SIZE,
  WORLD_KING_ABOVE_STARS,
  WORLD_KING_LOOK,
  applyRankedMatchOutcome,
  computeRankedProgress,
  getRankFromRp,
  getRankName,
  getRankNameFromRp,
  getRankPromotionBountyBonus,
  getRankStarsText,
  getTopRankName,
  isTopRankPlace,
  normalizeRankedRp,
  readRankedRp,
  readTopPlace,
} from './rankedLadder.ts';

const METALS = [
  ['Đồng', 'Bronze'],
  ['Bạc', 'Silver'],
  ['Vàng', 'Gold'],
  ['Bạch Kim', 'Platinum'],
  ['Kim Cương', 'Diamond'],
];

test('every division has its own name, look and star count at both edges', () => {
  for (let tier = 0; tier < 5; tier++) {
    for (let step = 0; step < 6; step++) {
      const floor = RANKED_TIERS[tier].minRp + step * RP_PER_DIVISION;
      for (const [rp, stars] of [
        [floor, 0],
        [floor + RP_PER_DIVISION - 1, 5],
      ]) {
        const rank = getRankFromRp(rp);
        const where = `${rp} RP`;
        assert.equal(getRankName(rank), `${METALS[tier][0]} ${DIVISION_LABELS[step]}`, where);
        assert.equal(getRankName(rank, 'en'), `${METALS[tier][1]} ${DIVISION_LABELS[step]}`, where);
        assert.equal(rank.stars, stars, where);
        assert.equal(rank.look, tier * 6 + step, where);
        assert.equal(rank.division, 6 - step, where);
        assert.equal(rank.isMax, false, where);
        assert.equal(getRankStarsText(rank), `${stars}/6★`, where);
      }
    }
  }
  assert.equal(getRankNameFromRp(0), 'Đồng VI');
  assert.equal(getRankNameFromRp(LEGEND_START_RP - 1), 'Kim Cương I');
});

test('Legend has no divisions and counts its stars from 180 without limit', () => {
  const at = (stars: number) => getRankFromRp((LEGEND_START_STARS + stars) * RP_PER_STAR);
  assert.equal(LEGEND_START_RP, RANKED_TIERS[5].minRp);
  for (const stars of [0, 1, 6, 7, 12, 36, 99, 100]) {
    const rank = at(stars);
    assert.equal(rank.tierId, 'PIRATE_KING');
    assert.equal(rank.stars, stars);
    assert.equal(rank.legendStars, stars);
    assert.equal(rank.isMax, true);
    assert.equal(rank.isWorldKing, false);
    assert.equal(getRankName(rank), 'Huyền Thoại');
    assert.equal(getRankName(rank, 'en'), 'Legend');
    assert.equal(getRankStarsText(rank), `${stars}★`);
  }
  assert.equal(at(5000).stars, 5000);
  assert.equal(getRankFromRp(LEGEND_START_RP - 1).legendStars, 0);
});

test('more than 100 Legend stars make a World King', () => {
  assert.equal(WORLD_KING_ABOVE_STARS, 100);
  const last = getRankFromRp(LEGEND_START_RP + 101 * RP_PER_STAR - 1);
  assert.equal(last.stars, 100);
  assert.equal(last.isWorldKing, false);
  assert.ok(last.progressPct < 100);
  const king = getRankFromRp(LEGEND_START_RP + 101 * RP_PER_STAR);
  assert.equal(king.stars, 101);
  assert.equal(king.isWorldKing, true);
  assert.equal(king.look, WORLD_KING_LOOK);
  assert.equal(king.progressPct, 100);
  assert.equal(getRankName(king), 'Vua Thế Giới');
  assert.equal(getRankName(king, 'en'), 'World King');
});

test('the emblem look only ever gets richer, one step at a time', () => {
  const seen = new Set<number>();
  let last = -1;
  for (let stars = 0; stars <= 300; stars++) {
    const { look } = getRankFromRp(stars * RP_PER_STAR);
    assert.ok(look === last || look === last + 1, `${stars} stars: look ${last} -> ${look}`);
    seen.add(look);
    last = look;
  }
  assert.equal(seen.size, RANK_LOOK_COUNT);
  LEGEND_LOOK_STARS.forEach((stars, step) => {
    assert.equal(getRankFromRp((LEGEND_START_STARS + stars) * RP_PER_STAR).look, 30 + step);
  });
});

test('RP saved before the change keeps its value, total stars and tier', () => {
  const saved = [0, 99, 599, 600, 21_599, 21_600, 64_799, 95_000, 107_999, 108_000, 125_999, 126_000, 130_250, 400_123];
  for (const rp of saved) {
    assert.equal(normalizeRankedRp({ RANKED_3V3: rp }).RANKED_3V3, rp);
    const rank = getRankFromRp(rp);
    assert.equal(rank.rp, rp);
    assert.equal(rank.totalStars, Math.floor(rp / 600));
    assert.equal(rank.tierIndex, Math.min(5, Math.floor(rp / 21_600)));
    assert.equal(rank.starShards, Math.floor((rp % 600) / 100));
    assert.equal(rank.braveryRp, rp % 100);
  }
});

test('Legend stars are won and lost one match at a time and never drop out of Legend', () => {
  const win = applyRankedMatchOutcome(LEGEND_START_RP + 4 * RP_PER_STAR, {
    didWin: true,
    winStreak: 1,
    mode: 'RANKED_3V3',
  });
  assert.equal(win.starsDelta, 1);
  assert.equal(win.afterRank.stars, 5);
  assert.equal(win.promoted, true, 'the emblem reaches its second look at 5 stars');
  const next = applyRankedMatchOutcome(win.newRp, { didWin: true, winStreak: 1, mode: 'RANKED_3V3' });
  assert.equal(next.promoted, false);
  const loss = applyRankedMatchOutcome(LEGEND_START_RP + 10, {
    didWin: false,
    winStreak: 0,
    mode: 'RANKED_3V3',
  });
  assert.equal(loss.newRp, LEGEND_START_RP);
  assert.equal(loss.tierFloorProtected, true);
});

test('rank-up bounty: a star inside Legend pays a star, a new look pays a division', () => {
  const at = (stars: number) => LEGEND_START_RP + stars * RP_PER_STAR;
  const star = getRankPromotionBountyBonus(at(6), at(7));
  assert.equal(star.promotedDivision, false);
  assert.equal(star.bountyBonus, STAR_PROMOTION_BOUNTY_BONUS);
  const look = getRankPromotionBountyBonus(at(14), at(15));
  assert.equal(look.promotedDivision, true);
  assert.equal(look.promotedTier, false);
  assert.equal(look.bountyBonus, DIVISION_PROMOTION_BOUNTY_BONUS);
  assert.equal(getRankPromotionBountyBonus(at(100), at(101)).labelVi, 'Lên hạng Vua Thế Giới!');
  assert.equal(getRankPromotionBountyBonus(3_500, 3_700).labelEn, 'Promoted to Bronze V!');
});

test('the bounty gates show the emblem of the rank they hold a player at', () => {
  const king = LEGEND_START_RP + 150 * RP_PER_STAR;
  const platinum = computeRankedProgress(king, 1_000_000_000);
  assert.equal(getRankName(platinum), 'Bạch Kim I');
  assert.equal(platinum.isWorldKing, false);
  assert.equal(platinum.legendStars, 0);
  const diamond = computeRankedProgress(king, 5_000_000_000);
  assert.equal(getRankName(diamond), 'Kim Cương I');
  assert.equal(diamond.isWorldKing, false);
  assert.equal(getRankName(computeRankedProgress(king, 6_000_000_001)), 'Vua Thế Giới');
  assert.equal(getRankName(computeRankedProgress(king)), 'Vua Thế Giới');
});

test('Sea God is a name for places 1 to 50 only', () => {
  assert.equal(TOP_RANK_SIZE, 50);
  for (const place of [1, 50]) assert.equal(isTopRankPlace(place), true);
  for (const place of [0, 51, -1, 1.5, null, undefined, '3', Number.NaN]) {
    assert.equal(isTopRankPlace(place), false);
  }
  assert.equal(getTopRankName(3), 'Hải Thần #3');
  assert.equal(getTopRankName(3, 'en'), 'Sea God #3');
});

test('a rank is read out of a number or the map per queue, and stays unknown without either', () => {
  assert.equal(readRankedRp(4_200), 4_200);
  assert.equal(readRankedRp(-5), 0);
  const map = { RANKED_1V1: 600, TREASURE_RUSH_2V2: 9_000, RANKED_3V3: 3_600 };
  assert.equal(readRankedRp(map), 9_000, 'without a queue: the best one');
  assert.equal(readRankedRp(map, 'RANKED_3V3'), 3_600);
  assert.equal(readRankedRp(map, 'RANKED_1V1_TEAM_RELAY'), 0, 'a queue never played');
  assert.equal(readRankedRp({}), 0, 'a new player');
  for (const nothing of [null, undefined, Number.NaN, '4200', true]) {
    assert.equal(readRankedRp(nothing), null, String(nothing));
  }
});

test('the place on the rank board is read only from a valid field', () => {
  assert.equal(readTopPlace({ place: 7, mode: 'RANKED_3V3' }), 7);
  for (const nothing of [null, undefined, {}, { place: 0 }, { place: 51 }, { place: '3' }, 3]) {
    assert.equal(readTopPlace(nothing), null, JSON.stringify(nothing));
  }
});
