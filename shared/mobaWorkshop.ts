import { MOBA_ITEM_MAP, MOBA_MAP_CONFIG, type MobaItemSpec } from './combatConstants.ts';

export const RIFT_WALK_SPEED = 6.8;
export const isPart = (id: string) => id.startsWith('part_');
export const finished = (items: readonly string[]) => items.filter(id => !isPart(id));

// Each blueprint uses three different pieces. Their total price is credited in full.
export function recipe(id: string): string[] {
  const item = MOBA_ITEM_MAP[id];
  if (!item || isPart(id)) return [];
  const s = item.stats;
  const keys = [
    s.speedPct && 'stride', s.atk && 'blade', s.armor && 'plate',
    s.hp && 'heart', s.critPct && 'edge', s.lifestealPct && 'fang',
    s.cdrPct && 'rune', s.attackSpeedPct && 'wind', s.armorPenPct && 'pierce',
    item.category === 'DEF' ? 'plate' : 'wind', 'heart', 'rune'
  ];
  return [...new Set(keys.filter(Boolean))].slice(0, 3).map(k => 'part_' + k);
}

export function workshop(item: MobaItemSpec, items: readonly string[]) {
  const parts = recipe(item.id);
  const missing = parts.filter(id => !items.includes(id));
  const built = finished(items);
  const occupied = items.length - built.length;
  const bootsConflict = item.category === 'BOOTS' && built.some(id => MOBA_ITEM_MAP[id]?.category === 'BOOTS');
  const jungleConflict = item.category === 'JUNGLE' && built.some(id => MOBA_ITEM_MAP[id]?.category === 'JUNGLE');
  const blocked = built.length >= MOBA_MAP_CONFIG.economy.maxItemSlots || bootsConflict || jungleConflict ||
    (isPart(item.id) ? occupied >= 3 || items.includes(item.id) : missing.length + occupied > 3);
  const price = item.cost - parts.reduce((sum, id) => sum + MOBA_ITEM_MAP[id].cost, 0);
  return { parts, missing, blocked, bootsConflict, jungleConflict, price, next: MOBA_ITEM_MAP[missing[0]] ?? item };
}
