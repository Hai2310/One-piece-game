/**
 * Shared 1v1 3-Round Tactical Battle Items & Arena Consumables Catalog
 * Used across Client (`TacticalItemShopOverlay`, `GameEngine`, `App`) and Server economy validation.
 */

export type BattleItemId =
  | 'item_sanji_meat'
  | 'item_chopper_elixir'
  | 'item_haki_surge'
  | 'item_seaprism_aegis'
  | 'item_pirate_overdrive'
  | 'item_marco_phoenix';

export type BattleItemCategory =
  | 'HEAL'
  | 'REGEN_CLEANSE'
  | 'RAGE_HAKI'
  | 'SHIELD'
  | 'ATK_BUFF'
  | 'REVIVE_PASSIVE';

export type BattleItemHotkey =
  | 'Digit6'
  | 'Digit7'
  | 'Digit8'
  | 'Digit9'
  | 'Digit0'
  | 'AUTO';

export type BattleItemCurrency = 'GOLD' | 'DIAMONDS';

export type BattleItemRarity = 'RARE' | 'EPIC' | 'LEGENDARY' | 'MYTHIC';

export interface BattleItemEffect {
  /** Instant percentage max-HP heal (e.g. 0.36 = +36% Max HP) */
  healPct?: number;
  /** Instant flat HP / shield-HP bonus (e.g. 320 = +320 HP) */
  healFlat?: number;
  /** Instant stamina restore (e.g. 50 = +50 Stamina) */
  staminaRestore?: number;
  /** Temporary damage reduction / armor boost percentage (e.g. 0.18 = +18% DEF) */
  defenseBoostPct?: number;
  /** Temporary outgoing damage boost percentage (e.g. 0.25 = +25% ATK) */
  attackBoostPct?: number;
  /** Temporary movement & action speed boost percentage (e.g. 0.14 = +14% SPD) */
  speedBoostPct?: number;
  /** Duration in seconds for timed buffs */
  durationSec?: number;
  /** Removes active burn / DoT status effects */
  cleanseBurn?: boolean;
  /** Instant Rage meter gain (100 = 1 full bar, 300 = max 3 bars) */
  rageGain?: number;
  /** Instant Haki transformation meter gain */
  hakiGain?: number;
  /** Grants unflinching Super Armor (anti-hitstun) for N seconds */
  superArmorSec?: number;
  /** Passive auto-revive max-HP percentage upon hitting 0 HP in a round */
  autoRevivePct?: number;
}

export interface BattleItemSpec {
  id: BattleItemId;
  name: string;
  nameEn: string;
  shortName: string;
  shortNameEn: string;
  category: BattleItemCategory;
  rarity: BattleItemRarity;
  hotkey: BattleItemHotkey;
  hotkeyLabel: string;
  goldCost: number;
  diamondCost: number;
  maxPerMatch: number;
  cooldownSec: number;
  isPassive: boolean;
  effect: BattleItemEffect;
  /** Compact 1-line punchy badge for shop cards & HUD tooltips */
  effectBadgeVi: string;
  effectBadgeEn: string;
  /** Full tactical effect description */
  description: string;
  descriptionEn: string;
  /** Combat floating callout text when triggered */
  combatBannerVi: string;
  combatBannerEn: string;
  accentHex: string;
  secondaryHex: string;
}

export interface BattleItemActiveBuffs {
  defenseBoostPct: number;
  defenseRemainingSec: number;
  attackBoostPct: number;
  speedBoostPct: number;
  overdriveRemainingSec: number;
  superArmorRemainingSec: number;
}

export interface BattleItemInventoryState {
  /** Current remaining charges held by the player in this match */
  inventory: Record<string, number>;
  /** Total times each item was bought in this match (enforces maxPerMatch) */
  purchaseCounts: Record<string, number>;
  /** Remaining cooldown in seconds per item */
  cooldowns: Record<string, number>;
  /** Active timed buff trackers for the fighter */
  activeBuffs: BattleItemActiveBuffs;
}

export const ALL_BATTLE_ITEM_IDS: readonly BattleItemId[] = [
  'item_sanji_meat',
  'item_chopper_elixir',
  'item_haki_surge',
  'item_seaprism_aegis',
  'item_pirate_overdrive',
  'item_marco_phoenix',
] as const;

export const BATTLE_ITEMS_CATALOG: readonly BattleItemSpec[] = [
  {
    id: 'item_sanji_meat',
    name: 'Đùi Thịt Vua Biển Sanji',
    nameEn: "Sanji's Sea King Meat",
    shortName: 'Thịt Sanji',
    shortNameEn: 'Meat',
    category: 'HEAL',
    rarity: 'RARE',
    hotkey: 'Digit6',
    hotkeyLabel: '6',
    goldCost: 220,
    diamondCost: 8,
    maxPerMatch: 3,
    cooldownSec: 8,
    isPassive: false,
    effect: {
      healPct: 0.36,
      staminaRestore: 50,
    },
    effectBadgeVi: '❤️ +36% HP · +50 Thể Lực',
    effectBadgeEn: '❤️ +36% HP · +50 Stamina',
    description: 'Hồi tức thì +36% Máu tối đa & +50 Thể Lực!',
    descriptionEn: 'Instantly restores +36% Max HP & +50 Stamina!',
    combatBannerVi: '+36% MÁU · ĐÙI THỊT SANJI!',
    combatBannerEn: '+36% HP · SEA KING MEAT!',
    accentHex: '#f97316',
    secondaryHex: '#fde047',
  },
  {
    id: 'item_chopper_elixir',
    name: 'Huyết Dược Hoa Anh Đào Chopper',
    nameEn: 'Chopper Sakura Elixir',
    shortName: 'Dược Chopper',
    shortNameEn: 'Elixir',
    category: 'REGEN_CLEANSE',
    rarity: 'EPIC',
    hotkey: 'Digit7',
    hotkeyLabel: '7',
    goldCost: 280,
    diamondCost: 10,
    maxPerMatch: 2,
    cooldownSec: 12,
    isPassive: false,
    effect: {
      healPct: 0.24,
      defenseBoostPct: 0.18,
      durationSec: 10,
      cleanseBurn: true,
    },
    effectBadgeVi: '🌸 +24% HP · Xóa Đốt · +18% Giáp',
    effectBadgeEn: '🌸 +24% HP · Cleanse · +18% DEF',
    description: 'Hồi +24% Máu, xóa Thiêu Đốt & +18% Giáp trong 10s!',
    descriptionEn: 'Restores +24% HP, cleanses Burn & grants +18% Armor for 10s!',
    combatBannerVi: '+24% HP & GIÁP ANH ĐÀO!',
    combatBannerEn: '+24% HP & SAKURA AEGIS!',
    accentHex: '#fb7185',
    secondaryHex: '#34d399',
  },
  {
    id: 'item_haki_surge',
    name: 'Tinh Thạch Haki Bá Vương',
    nameEn: 'Conqueror Rage Crystal',
    shortName: 'Thạch Haki',
    shortNameEn: 'Haki',
    category: 'RAGE_HAKI',
    rarity: 'EPIC',
    hotkey: 'Digit8',
    hotkeyLabel: '8',
    goldCost: 350,
    diamondCost: 12,
    maxPerMatch: 2,
    cooldownSec: 14,
    isPassive: false,
    effect: {
      rageGain: 150,
      hakiGain: 60,
    },
    effectBadgeVi: '⚡ +150 Nộ (1.5 Thanh) · +60 Haki',
    effectBadgeEn: '⚡ +150 Rage (1.5 Bars) · +60 Haki',
    description: 'Bơm ngay +150 Nộ (1.5 Thanh) & +60 Haki biến hình!',
    descriptionEn: 'Instantly surges +150 Rage (1.5 Bars) & +60 Transformation Haki!',
    combatBannerVi: '+150 NỘ · HAKI BÁ VƯƠNG TRỖI DẬY!',
    combatBannerEn: '+150 RAGE · CONQUEROR SURGE!',
    accentHex: '#ef4444',
    secondaryHex: '#f59e0b',
  },
  {
    id: 'item_seaprism_aegis',
    name: 'Khiên Hải Lâu Thạch Vegapunk',
    nameEn: 'Vegapunk Sea-Prism Aegis',
    shortName: 'Khiên Vegapunk',
    shortNameEn: 'Shield',
    category: 'SHIELD',
    rarity: 'LEGENDARY',
    hotkey: 'Digit9',
    hotkeyLabel: '9',
    goldCost: 340,
    diamondCost: 12,
    maxPerMatch: 2,
    cooldownSec: 15,
    isPassive: false,
    effect: {
      healFlat: 320,
      superArmorSec: 4.5,
    },
    effectBadgeVi: '🛡️ +320 Giáp Máu · Chống Choáng 4.5s',
    effectBadgeEn: '🛡️ +320 Shield HP · Super Armor 4.5s',
    description: 'Tăng tức thì +320 Giáp Máu & Mình Đồng Da Sắt chống choáng 4.5s!',
    descriptionEn: 'Instantly grants +320 Barrier HP & Unflinching Super Armor for 4.5s!',
    combatBannerVi: '+320 GIÁP HẢI LÂU THẠCH · BẤT KHUẤT!',
    combatBannerEn: '+320 SEA-PRISM AEGIS · UNSTOPPABLE!',
    accentHex: '#38bdf8',
    secondaryHex: '#2dd4bf',
  },
  {
    id: 'item_pirate_overdrive',
    name: 'Trái Huyết Thống Cuồng Chiến',
    nameEn: 'Lineage Overdrive Fruit',
    shortName: 'Cuồng Chiến',
    shortNameEn: 'Overdrive',
    category: 'ATK_BUFF',
    rarity: 'LEGENDARY',
    hotkey: 'Digit0',
    hotkeyLabel: '0',
    goldCost: 420,
    diamondCost: 15,
    maxPerMatch: 2,
    cooldownSec: 18,
    isPassive: false,
    effect: {
      attackBoostPct: 0.25,
      speedBoostPct: 0.14,
      durationSec: 14,
    },
    effectBadgeVi: '🔥 +25% Sát Thương · +14% Tốc (14s)',
    effectBadgeEn: '🔥 +25% ATK · +14% Speed (14s)',
    description: 'Tăng +25% Sát Thương & +14% Tốc Độ trong 14 giây!',
    descriptionEn: 'Boosts +25% Attack Damage & +14% Movement Speed for 14 seconds!',
    combatBannerVi: 'CUỒNG CHIẾN +25% SÁT THƯƠNG!',
    combatBannerEn: 'OVERDRIVE +25% ATTACK POWER!',
    accentHex: '#f59e0b',
    secondaryHex: '#ef4444',
  },
  {
    id: 'item_marco_phoenix',
    name: 'Lông Vũ Phượng Hoàng Marco (Hồi Sinh)',
    nameEn: 'Marco Phoenix Rebirth Plume',
    shortName: 'Phượng Hoàng',
    shortNameEn: 'Phoenix',
    category: 'REVIVE_PASSIVE',
    rarity: 'MYTHIC',
    hotkey: 'AUTO',
    hotkeyLabel: 'AUTO',
    goldCost: 780,
    diamondCost: 25,
    maxPerMatch: 1,
    cooldownSec: 0,
    isPassive: true,
    effect: {
      autoRevivePct: 0.35,
    },
    effectBadgeVi: '💙 Tự Động Hồi Sinh 35% HP',
    effectBadgeEn: '💙 Auto-Revive 35% Max HP',
    description:
      'Bùa Hộ Mệnh: Khi HP chạm 0 trong hiệp, tự động bùng lửa xanh hồi sinh 35% HP!',
    descriptionEn:
      'Guardian Talisman: When HP hits 0 in a round, erupts in blue flames to revive at 35% HP!',
    combatBannerVi: 'LỬA XANH PHƯỢNG HOÀNG · HỒI SINH 35% HP!',
    combatBannerEn: 'BLUE FLAMES OF REBIRTH · +35% HP!',
    accentHex: '#22d3ee',
    secondaryHex: '#facc15',
  },
] as const;

const CATALOG_BY_ID: ReadonlyMap<string, BattleItemSpec> = new Map(
  BATTLE_ITEMS_CATALOG.map((item) => [item.id, item])
);

const CATALOG_BY_HOTKEY: ReadonlyMap<string, BattleItemSpec> = new Map(
  BATTLE_ITEMS_CATALOG.filter((item) => item.hotkey !== 'AUTO').map((item) => [
    item.hotkey,
    item,
  ])
);

export function getBattleItemById(itemId: string): BattleItemSpec | undefined {
  return CATALOG_BY_ID.get(itemId);
}

export function getBattleItemByHotkey(keyCode: string): BattleItemSpec | undefined {
  return CATALOG_BY_HOTKEY.get(keyCode);
}

export function createInitialBattleItemInventoryState(): BattleItemInventoryState {
  const inventory: Record<string, number> = {};
  const purchaseCounts: Record<string, number> = {};
  const cooldowns: Record<string, number> = {};

  for (const item of BATTLE_ITEMS_CATALOG) {
    inventory[item.id] = 0;
    purchaseCounts[item.id] = 0;
    cooldowns[item.id] = 0;
  }

  return {
    inventory,
    purchaseCounts,
    cooldowns,
    activeBuffs: {
      defenseBoostPct: 0,
      defenseRemainingSec: 0,
      attackBoostPct: 0,
      speedBoostPct: 0,
      overdriveRemainingSec: 0,
      superArmorRemainingSec: 0,
    },
  };
}
