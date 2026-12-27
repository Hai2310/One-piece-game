import {
  Anchor, Backpack, Coins, Flag, HeartPulse, Link2Off, Crosshair, Droplet, Flame, Footprints, Gem, Heart, HeartCrack, Hourglass, LayoutGrid, PawPrint,
  Puzzle, RotateCcw, Shell, Shield, ShieldCheck, ShieldOff, Skull, Sparkles, Sword, TreePine, Zap, type LucideIcon,
} from 'lucide-react';
import type { MobaItemSpec } from '../../../shared/combatConstants';
import { isPart } from '../../../shared/mobaWorkshop';
import { itemEffects } from '../../../shared/itemEffects';

export type ShopTab = 'ALL' | MobaItemSpec['category'] | 'PART';

export const TABS: readonly { id: ShopTab; vi: string; en: string; Icon: LucideIcon; hue: string }[] = [
  { id: 'ALL', vi: 'Tất cả', en: 'All', Icon: LayoutGrid, hue: '#ffd56b' },
  { id: 'ATK', vi: 'Công', en: 'Attack', Icon: Sword, hue: '#fb7185' },
  { id: 'CRIT', vi: 'Chí mạng', en: 'Crit', Icon: Crosshair, hue: '#fbbf24' },
  { id: 'HAKI', vi: 'Haki', en: 'Haki', Icon: Flame, hue: '#fb923c' },
  { id: 'DEF', vi: 'Thủ', en: 'Defense', Icon: Shield, hue: '#38bdf8' },
  { id: 'BOOTS', vi: 'Giày', en: 'Boots', Icon: Footprints, hue: '#67e8f9' },
  { id: 'JUNGLE', vi: 'Đi rừng', en: 'Jungle', Icon: TreePine, hue: '#4ade80' },
  { id: 'SPECIAL', vi: 'Đặc biệt', en: 'Special', Icon: Gem, hue: '#c084fc' },
  { id: 'PART', vi: 'Nguyên liệu', en: 'Parts', Icon: Puzzle, hue: '#94a3b8' },
];
export const TAB = Object.fromEntries(TABS.map((t) => [t.id, t])) as Record<ShopTab, (typeof TABS)[number]>;
export const BagIcon = Backpack;

type Stats = MobaItemSpec['stats'];
const STAT_ROWS: readonly { key: keyof Stats; vi: string; en: string; Icon: LucideIcon; hue: string; pct?: boolean }[] = [
  { key: 'atk', vi: 'Công', en: 'Attack', Icon: Sword, hue: '#fb7185' },
  { key: 'skillPowerPct', vi: 'Sức mạnh phép', en: 'Skill power', Icon: Sparkles, hue: '#d8b4fe', pct: true },
  { key: 'hp', vi: 'Máu', en: 'Health', Icon: Heart, hue: '#4ade80' },
  { key: 'armor', vi: 'Giáp', en: 'Armor', Icon: Shield, hue: '#7dd3fc' },
  { key: 'critPct', vi: 'Chí mạng', en: 'Crit', Icon: Crosshair, hue: '#fcd34d', pct: true },
  { key: 'attackSpeedPct', vi: 'Tốc đánh', en: 'Attack speed', Icon: Zap, hue: '#fde047', pct: true },
  { key: 'armorPenPct', vi: 'Xuyên giáp', en: 'Armor pen', Icon: ShieldOff, hue: '#fdba74', pct: true },
  { key: 'lifestealPct', vi: 'Hút máu', en: 'Lifesteal', Icon: Droplet, hue: '#f472b6', pct: true },
  { key: 'cdrPct', vi: 'Giảm hồi chiêu', en: 'Cooldown', Icon: Hourglass, hue: '#a78bfa', pct: true },
  { key: 'speedPct', vi: 'Tốc chạy', en: 'Move speed', Icon: Footprints, hue: '#67e8f9', pct: true },
  { key: 'antiHealPct', vi: 'Giảm hồi máu địch', en: 'Anti-heal', Icon: HeartCrack, hue: '#c084fc', pct: true },
  { key: 'thornsPct', vi: 'Phản đòn', en: 'Thorns', Icon: Shell, hue: '#f87171', pct: true },
  { key: 'monsterDmgPct', vi: 'Đánh quái', en: 'Monster damage', Icon: PawPrint, hue: '#86efac', pct: true },
  { key: 'jungleGoldPct', vi: 'Vàng rừng', en: 'Jungle gold', Icon: Coins, hue: '#facc15', pct: true },
];
const PASSIVES: readonly { key: keyof Stats; vi: string; en: string; Icon: LucideIcon; hue: string }[] = [
  { key: 'revivePassive', vi: 'Hồi sinh', en: 'Revive', Icon: RotateCcw, hue: '#67e8f9' },
  { key: 'lifelineShield', vi: 'Khiên cứu mạng', en: 'Lifeline shield', Icon: ShieldCheck, hue: '#93c5fd' },
  { key: 'tenacityPct', vi: 'Bất khuất', en: 'Tenacity', Icon: Link2Off, hue: '#cbd5e1' },
  { key: 'burnAura', vi: 'Giáp cháy', en: 'Burning armor', Icon: Flame, hue: '#fb923c' },
  { key: 'rallyShieldPct', vi: 'Lời thề thuyền trưởng', en: "Captain's oath", Icon: Flag, hue: '#fde047' },
  { key: 'chillPct', vi: 'Hơi lạnh đáy biển', en: 'Deep-sea chill', Icon: Anchor, hue: '#7dd3fc' },
  { key: 'regenPct', vi: 'Tim khổng lồ', en: "Giant's pulse", Icon: HeartPulse, hue: '#fb7185' },
  { key: 'deathImmunityPassive', vi: 'Bất tử 1,25 giây', en: 'Undying 1.25s', Icon: Skull, hue: '#fda4af' },
];

export interface StatRow { key: string; name: string; value: string; Icon: LucideIcon; hue: string }

const row = (r: (typeof STAT_ROWS)[number], n: number, en: boolean): StatRow => ({
  key: r.key, name: en ? r.en : r.vi, value: `+${n.toLocaleString('en-US')}${r.pct ? '%' : ''}`, Icon: r.Icon, hue: r.hue,
});

export function statRows(stats: Stats, en: boolean): StatRow[] {
  return STAT_ROWS.filter((r) => stats[r.key]).map((r) => row(r, stats[r.key] as number, en));
}

/** Named passives of an item with one line on how each works. */
export function passiveRows(item: MobaItemSpec, en: boolean) {
  return PASSIVES.filter((p) => item.stats[p.key]).map((p) => ({
    key: p.key, name: en ? p.en : p.vi, Icon: p.Icon, hue: p.hue,
    text: itemEffects({ ...item, stats: { [p.key]: item.stats[p.key] } }, en)[0] ?? '',
  }));
}

// The same limits the fight applies to a full bag (see itemEffects for the wording).
const CAPS: Partial<Record<keyof Stats, number>> = { armorPenPct: 65, thornsPct: 40, attackSpeedPct: 100 };

/** Total bonuses of everything carried; only the strongest anti-heal counts. */
export function bagRows(items: readonly (MobaItemSpec | undefined)[], en: boolean): StatRow[] {
  return STAT_ROWS.flatMap((r) => {
    let n = 0;
    for (const item of items) {
      const v = (item?.stats[r.key] as number | undefined) ?? 0;
      n = r.key === 'antiHealPct' ? Math.max(n, v) : n + v;
    }
    n = Math.min(n, CAPS[r.key] ?? Infinity);
    return n ? [row(r, n, en)] : [];
  });
}

export function tierOf(item: MobaItemSpec): { id: 'part' | 'common' | 'rare' | 'epic' | 'legend'; vi: string; en: string } {
  if (isPart(item.id)) return { id: 'part', vi: 'Nguyên liệu', en: 'Part' };
  if (item.cost >= 2600) return { id: 'legend', vi: 'Huyền thoại', en: 'Legendary' };
  if (item.cost >= 1800) return { id: 'epic', vi: 'Sử thi', en: 'Epic' };
  if (item.cost >= 1000) return { id: 'rare', vi: 'Hiếm', en: 'Rare' };
  return { id: 'common', vi: 'Thường', en: 'Common' };
}

/** Item names carry a role after a dot ("Đèn Linh Hồn · Rừng Phép"); lists only need the first half. */
export const shortName = (item: MobaItemSpec, en: boolean) => (en ? item.nameEn : item.nameVi).split(' · ')[0];
