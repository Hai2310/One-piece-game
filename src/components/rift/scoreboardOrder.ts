import { MOBA_ITEM_MAP } from '../../../shared/combatConstants';
import { FIGHTER_CATALOG } from '../../../shared/economyCatalog';
import { heroPower } from '../../../shared/mobaRules';
import type { MobaHeroNetState } from '../../../shared/protocol';

export type ScoreboardSort = 'gold' | 'power' | 'kills';

/** Current economy, including gold already invested in the six equipped items. */
export function scoreboardGold(hero: Pick<MobaHeroNetState, 'gold' | 'items'>): number {
  return Math.max(0, Math.round(hero.gold || 0)) +
    hero.items.reduce((sum, id) => sum + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0);
}

export const scoreboardPower = (hero: MobaHeroNetState): number =>
  heroPower({ ...hero, tier: FIGHTER_CATALOG[hero.fighterId]?.tier ?? 'A' }).total;

export function orderScoreboard(heroes: readonly MobaHeroNetState[], sort: ScoreboardSort): MobaHeroNetState[] {
  const entries = heroes.map(hero => ({ hero, gold: scoreboardGold(hero), power: scoreboardPower(hero) }));
  entries.sort((a, b) => {
    const primary = sort === 'power' ? b.power - a.power :
      sort === 'kills' ? b.hero.kills - a.hero.kills : b.gold - a.gold;
    return primary || b.gold - a.gold || b.power - a.power ||
      b.hero.kills - a.hero.kills || a.hero.deaths - b.hero.deaths ||
      b.hero.assists - a.hero.assists || a.hero.uid.localeCompare(b.hero.uid);
  });
  return entries.map(entry => entry.hero);
}
