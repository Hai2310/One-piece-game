import { useEffect, useState } from 'react';
import { MOBA_ITEMS_CATALOG, MOBA_ITEM_MAP, MOBA_JUNGLE_ITEMS } from '../../../shared/combatConstants';
import { FIGHTER_CATALOG, type FighterId } from '../../../shared/economyCatalog';
import { getHeroRole } from '../../../shared/heroRoles';

/** Every finished item a set may hold (parts are never planned, only bought on the way). */
export const GEAR: readonly (typeof MOBA_ITEMS_CATALOG)[number][] = [...MOBA_ITEMS_CATALOG, ...MOBA_JUNGLE_ITEMS];

export const DEFAULT_PLANS: string[][] = [
  'moba_boots_haki moba_shanks_saber moba_haki_gauntlet moba_death_sickle moba_kaido_scale moba_yomi_revive',
  'moba_tank_iron_greaves moba_tank_oath_banner moba_tank_magma_mail moba_tank_frost_anchor moba_tank_giant_heart moba_guardian_armor',
  'moba_kizaru_boots moba_zoro_sandai moba_kabuto_bow moba_katakuri_mole moba_roger_ace_blade moba_yomi_revive',
  'moba_boots_geppo moba_ope_heart moba_zeus_tact moba_soul_grimoire moba_blackbeard_yami moba_death_sickle',
  'moba_boots_soru moba_enma_katana moba_sabos_claw moba_ace_mera_spear moba_yoru_blackblade moba_death_sickle',
  'moba_boots_haki moba_wado_blade moba_kikoku_blade moba_magellan_fang moba_murakumogiri moba_guardian_armor',
  // Jungle sets (Công / Thủ / Phép) for assassins and fighters
  'moba_jungle_hunter_cleaver moba_boots_soru moba_enma_katana moba_sabos_claw moba_yoru_blackblade moba_death_sickle',
  'moba_jungle_beast_hide moba_boots_haki moba_shanks_saber moba_kidd_thornmail moba_kaido_scale moba_guardian_armor',
  'moba_jungle_spirit_lantern moba_boots_geppo moba_soul_grimoire moba_zeus_tact moba_blackbeard_yami moba_death_sickle',
].map((s) => s.split(' '));

export const PRESET_TITLES: readonly [readonly string[], readonly string[]] = [
  ['Immortal Fighter', 'Guardian Tank', 'Crit Marksman', 'Soulbreaker Mage', 'Burst Assassin', 'Sustain Duelist',
    '🌲 Jungle Attack', '🌲 Jungle Defense', '🌲 Jungle Magic'],
  ['Đấu Sĩ Bất Tử', 'Chống Chịu Hộ Mệnh', 'Chí Mạng Xuyên Phá', 'Kỹ Năng Truy Hồn', 'Sát Thủ Tốc Chiến', 'Cận Chiến Hút Máu',
    '🌲 Rừng Công', '🌲 Rừng Thủ', '🌲 Rừng Phép'],
];

/** Jungle preset indexes that suit the hero's role (assassins: attack, fighters: defense). */
export function jungleSuggestion(id: string): number | null {
  const role = getHeroRole(id as FighterId);
  if (role === 'ASSASSIN') return 6;
  if (role === 'FIGHTER') return 7;
  return null;
}

/** The set that fits what the hero does in a team. */
export function recommendedPreset(id: string): number {
  switch (getHeroRole(id as FighterId)) {
    case 'TANK': return 1;
    case 'MARKSMAN': return 2;
    case 'MAGE': return 3;
    case 'ASSASSIN': return 4;
    // Supports who stand in front carry the team's shields, the others cast.
    case 'SUPPORT': return (FIGHTER_CATALOG[id as FighterId]?.combatStats.cooldownHastePct ?? 0) >= 9 ? 3 : 1;
    default: return 0;
  }
}

/** A slot the player emptied. Nothing is suggested for it in a match. */
export const EMPTY_SLOT = '';

export type Loadout = { active: number; sets: string[][] };
const storageKey = (id: string) => 'grandline.rift.gear.v2.' + id;
const legacyKey = (id: string) => 'grandline.rift.gear.v1.' + id;

const ONE_PER_SET = new Set(['BOOTS', 'JUNGLE']);

export function isValidGearSet(set: unknown): set is string[] {
  if (!Array.isArray(set) || set.length !== 6) return false;
  const items = set.filter((item) => item !== EMPTY_SLOT);
  return (
    new Set(items).size === items.length &&
    items.every((item) => typeof item === 'string' && GEAR.some((i) => i.id === item)) &&
    [...ONE_PER_SET].every((c) => items.filter((item) => MOBA_ITEM_MAP[item]?.category === c).length <= 1)
  );
}

/**
 * Puts an item in one slot of a set of six. An item already in the set trades places with the slot;
 * a second pair of boots (or jungle tool) takes over from the first, whose slot gets the displaced item.
 */
export function placeInSet(set: readonly string[], slot: number, id: string): string[] {
  const next = [...set];
  const kind = MOBA_ITEM_MAP[id]?.category;
  let from = next.indexOf(id);
  if (from < 0 && kind && ONE_PER_SET.has(kind)) from = next.findIndex((x) => MOBA_ITEM_MAP[x]?.category === kind);
  if (from >= 0 && from !== slot) next[from] = set[slot];
  next[slot] = id;
  return next;
}

/** Where the next item goes after one was put in `slot`: an empty slot first, else the one after it. */
export function slotAfter(set: readonly string[], slot: number): number {
  for (let i = 1; i < set.length; i++) {
    const at = (slot + i) % set.length;
    if (set[at] === EMPTY_SLOT) return at;
  }
  return (slot + 1) % set.length;
}

export function loadLoadout(id: string): Loadout {
  try {
    const raw = localStorage.getItem(storageKey(id)) || localStorage.getItem(legacyKey(id)) || 'null';
    const data = JSON.parse(raw);
    if (data && Number.isInteger(data.active) && Array.isArray(data.sets) && data.sets.length >= 4 && data.sets.every(isValidGearSet)) {
      const sets = DEFAULT_PLANS.map((fallback, idx) => data.sets[idx] ?? [...fallback]);
      return { active: Math.max(0, Math.min(sets.length - 1, data.active)), sets };
    }
  } catch {
    /* A blocked storage origin can still use recommendations. */
  }
  return { active: recommendedPreset(id), sets: DEFAULT_PLANS.map((s) => [...s]) };
}

export function saveLoadout(hero: string, data: Loadout): boolean {
  try {
    localStorage.setItem(storageKey(hero), JSON.stringify(data));
    window.dispatchEvent(new Event(storageKey(hero)));
    return true;
  } catch {
    return false;
  }
}

/** The hero's nine sets, kept in step with every other panel that shows them. Changes are saved at once. */
export function useLoadout(hero: string) {
  const [data, setData] = useState(() => loadLoadout(hero));
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    const refresh = () => setData(loadLoadout(hero));
    refresh();
    window.addEventListener(storageKey(hero), refresh);
    return () => window.removeEventListener(storageKey(hero), refresh);
  }, [hero]);
  const commit = (next: Loadout) => {
    setData(next);
    setSaved(saveLoadout(hero, next));
  };
  const gear = data.sets[data.active] ?? DEFAULT_PLANS[0];
  const setGear = (set: string[]) => commit({ ...data, sets: data.sets.map((s, i) => (i === data.active ? set : s)) });
  return {
    gear,
    sets: data.sets,
    active: data.active,
    /** False when the browser refuses to store the set (private mode, full storage). */
    saved,
    use: (active: number) => commit({ ...data, active }),
    place: (slot: number, id: string) => {
      const next = placeInSet(gear, slot, id);
      setGear(next);
      return next;
    },
    remove: (slot: number) => setGear(gear.map((id, i) => (i === slot ? EMPTY_SLOT : id))),
    clear: () => setGear(gear.map(() => EMPTY_SLOT)),
    reset: () => setGear([...(DEFAULT_PLANS[data.active] ?? DEFAULT_PLANS[0])]),
    isDefault: gear.join() === (DEFAULT_PLANS[data.active] ?? DEFAULT_PLANS[0]).join(),
  };
}
