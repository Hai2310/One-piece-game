import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import {
  Anchor,
  Check,
  Compass,
  Crosshair,
  Crown,
  Film,
  Flame,
  Gauge,
  HeartPulse,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FIGHTER_CATALOG, type ExcitementTier, type FighterId } from '../../shared/economyCatalog';
import {
  ALL_SHIP_IDS,
  DEFAULT_STARTER_SHIP_ID,
  MAX_SHIP_LEVEL,
  MAX_SHIP_RAGE,
  SHIPS_CATALOG,
  SHIPS_WEAKEST_TO_STRONGEST,
  clampShipLevel,
  computeShipCombatBonuses,
  getShipUpgradeCost,
  isValidShipId,
  type ShipActiveCannonSpec,
  type ShipCannonArchetype,
  type ShipCatalogEntry,
  type ShipId,
} from '../../shared/shipsCatalog';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import {
  CurrencyBadge,
  GoldBerryCoinIcon,
  SeaPrismDiamondIcon,
} from './CurrencyVisuals';
import { useI18n } from '../i18n';
import {
  getLocalizedServerNotice,
  getLocalizedShipName,
  getShortFighterName,
} from '../i18n/catalogLocalization';
import type { ActiveNavalBarrageBanner } from '../game/GameEngine';
import { NavalBarrageCinema } from './NavalBarrageCinema';

export interface ShipLocalizedText {
  subtitle: string;
  crewOrigin: string;
  navalSupportName: string;
  navalSupportDesc: string;
  roleBadge: string;
  cannonName: string;
  shortSummary: string;
  lore: string;
}

export const SHIP_EN_META: Record<ShipId, ShipLocalizedText> = {
  ship_going_merry: {
    subtitle: 'Legendary Sheep-Head Caravel',
    crewOrigin: 'Straw Hat Pirates · East Blue',
    navalSupportName: 'Klabautermann Guardian Spirit',
    navalSupportDesc:
      'At 100% Ship Rage: Fires support cannon + instantly restores HP and boosts Move Speed for your squad.',
    roleBadge: 'HP HEAL & SPEED BUFF',
    cannonName: 'Merry Gale Cannon & Klabautermann Heal',
    shortSummary:
      'Fires 3 knockback shells, instantly heals 12% Max HP and boosts +20% Move Speed for 6s.',
    lore: 'The first vessel that carried the Straw Hat Pirates’ dreams across Reverse Mountain to Enies Lobby.',
  },
  ship_polar_tang: {
    subtitle: 'Advanced Surgical Submarine',
    crewOrigin: 'Heart Pirates · Trafalgar Law',
    navalSupportName: 'Venom Torpedo & ROOM Surgery',
    navalSupportDesc:
      'At 100% Ship Rage: Launches chemical torpedoes inflicting Poison DoT, shredding enemy DEF & healing HP.',
    roleBadge: 'POISON & DEF SHRED',
    cannonName: 'K-ROOM Venom Torpedoes & Tactical Surgery',
    shortSummary:
      'Launches 4 venom torpedoes draining 9% HP over 6s (Poison), shreds 22% enemy DEF & heals 6% HP.',
    lore: 'The iconic yellow steel submarine of the Surgeon of Death Law, emerging silently across the New World.',
  },
  ship_moby_dick: {
    subtitle: 'World-Shaking Great Whale Flagship',
    crewOrigin: 'Whitebeard Pirates · Emperor',
    navalSupportName: 'Marineford Quake Bastion',
    navalSupportDesc:
      'At 100% Ship Rage: Fires Gura Gura quake artillery launching enemies + granting Super Armor & HP Heal.',
    roleBadge: 'SUPER ARMOR & QUAKE',
    cannonName: 'Gura Gura Tsunami Cannon & White Whale Shield',
    shortSummary:
      'Fires 5 quake shells with micro-stun, grants a 38% Damage-Reduction Shield for 7s & heals 8% HP.',
    lore: 'The colossal white whale flagship that parted the seas in Marineford Bay to save Portgas D. Ace.',
  },
  ship_red_force: {
    subtitle: 'Conqueror Haki Dragon Flagship',
    crewOrigin: 'Red Hair Pirates · Shanks',
    navalSupportName: 'Crimson Conqueror Haki Surge',
    navalSupportDesc:
      'At 100% Ship Rage: Fires Conqueror-infused dragon artillery, heavily buffing ATK and surging Fighter Rage.',
    roleBadge: 'ATK BUFF & RAGE SURGE',
    cannonName: 'Conqueror Haki Red Dragon Barrage',
    shortSummary:
      'Fires 5 Haki dragon shells breaking defense, boosting +30% ATK for 7s and granting +65 Fighter Rage.',
    lore: 'The crimson dragon flagship bearing Emperor Shanks’ renown, shaking the skies of the New World.',
  },
  ship_queen_mama_chanter: {
    subtitle: 'Singing Homie Super-Galleon',
    crewOrigin: 'Big Mom Pirates · Totto Land',
    navalSupportName: 'Venom Candy & Soul Fire Rain',
    navalSupportDesc:
      'At 100% Ship Rage: Rains blazing candy shells inflicting Dual Burn + Poison DoT and draining HP for your team.',
    roleBadge: 'DUAL DOT & LIFESTEAL',
    cannonName: 'Totto Land Venom-Candy Cannon Chorus',
    shortSummary:
      'Rains 6 burning candy salvos inflicting Poison + Burn (11% HP over 6.5s) and heals 9% HP via drain.',
    lore: 'The towering living galleon of Emperor Charlotte Linlin, dwarfing ordinary warships tenfold.',
  },
  ship_thousand_sunny: {
    subtitle: 'Sun Lion Brigantine · Adam Wood',
    crewOrigin: 'Straw Hat Grand Fleet · Built by Franky',
    navalSupportName: 'Super Gaon Cannon & Coup de Burst',
    navalSupportDesc:
      'At 100% Ship Rage: Lion figurehead fires a devastating Gaon Cannon beam, shredding DEF & boosting speed.',
    roleBadge: 'HEAVY AOE BEAM CANNON',
    cannonName: 'Solar Beam Gaon Cannon',
    shortSummary:
      'Fires a massive Gaon Cannon beam dealing 13.5% Max HP AoE damage, shredding DEF and +22% SPD & ATK.',
    lore: 'A masterwork warship forged from priceless Treasure Tree Adam, carrying the Straw Hats across the seas.',
  },
  ship_oro_jackson: {
    subtitle: 'Pirate King’s Flagship to Laugh Tale',
    crewOrigin: 'Roger Pirates · Treasure Tree Adam',
    navalSupportName: 'Pirate King Armor-Piercing Broadside',
    navalSupportDesc:
      'At 100% Ship Rage: Golden cannons blaze with black Conqueror lightning for true pierce damage & Crit power.',
    roleBadge: 'ARMOR PIERCE & CRIT',
    cannonName: 'Laugh Tale Golden Artillery · Conqueror Break',
    shortSummary:
      'Fires 7 black-lightning salvos piercing 30% DEF for 14.5% HP direct damage and boosting +34% Attack.',
    lore: 'The only ship in history to reach the final island at the end of the Grand Line — Laugh Tale.',
  },
  ship_naglfar_elbaf: {
    subtitle: 'Royal Black Dragon Longship of Elbaf',
    crewOrigin: 'Giant Warrior Kingdom Elbaf · Loki',
    navalSupportName: 'Ragnarok Black Lightning & Dragon Storm',
    navalSupportDesc:
      'At 100% Ship Rage: Calls down Black Dragon thunder salvos inflicting Paralyze/Stun, lightning DoT & Armor/HP.',
    roleBadge: 'THUNDER STUN & DEF/HP',
    cannonName: 'Ragnarok Black Thunder Cannon · Elbaf Fury',
    shortSummary:
      'Strikes with 8 Black Dragon thunderbolts (1.1s Stun, 13% HP + 5% DoT), heals 8% HP & +26% Armor.',
    lore: 'The mythical Norse war-galleon of Elbaf Kingdom, echoing with Ragnir’s thunder across the storm.',
  },
};

export function getShipLocalizedText(ship: ShipCatalogEntry, isEn: boolean): ShipLocalizedText {
  if (isEn) {
    return SHIP_EN_META[ship.id];
  }
  return {
    subtitle: ship.subtitle,
    crewOrigin: ship.crewOrigin,
    navalSupportName: ship.navalSupportName,
    navalSupportDesc: ship.navalSupportDesc,
    roleBadge: ship.activeCannon.roleBadgeVi,
    cannonName: ship.activeCannon.cannonName,
    shortSummary: ship.activeCannon.shortSummary,
    lore: ship.lore,
  };
}

export interface ShipExtendedProfileFields {
  isAdmin?: boolean;
  ownedShips?: string[];
  equippedShipId?: string;
  shipLevels?: Record<string, number>;
}

export type ProfileWithShips = ClientUserProfile & ShipExtendedProfileFields;

interface ShipLiveOpsBridge {
  unlockShip?: (
    shipId: ShipId,
    currency: 'GOLD' | 'DIAMONDS'
  ) => Promise<{ profile?: ClientUserProfile; shipId?: string }>;
  equipShip?: (
    shipId: ShipId
  ) => Promise<{ profile?: ClientUserProfile; equippedShipId?: string }>;
  upgradeShip?: (
    shipId: ShipId
  ) => Promise<{ profile?: ClientUserProfile; shipId?: string; newLevel?: number }>;
  bootstrapSession?: () => Promise<unknown>;
}

export interface ShipDockModalProps {
  open: boolean;
  onClose: () => void;
  profile: ClientUserProfile | null;
  activeFighterId?: FighterId;
  onOpenTopUp?: () => void;
}

export function resolveProfileShipState(profile: ClientUserProfile | null): {
  ownedShips: ShipId[];
  equippedShipId: ShipId;
  shipLevels: Record<ShipId, number>;
} {
  const ext = profile as ProfileWithShips | null;
  const rawOwned = Array.isArray(ext?.ownedShips) ? ext.ownedShips : [];
  const validOwned = rawOwned.filter((id): id is ShipId => isValidShipId(id));
  if (!validOwned.includes(DEFAULT_STARTER_SHIP_ID)) {
    validOwned.unshift(DEFAULT_STARTER_SHIP_ID);
  }

  const equippedShipId: ShipId =
    ext?.equippedShipId && isValidShipId(ext.equippedShipId)
      ? ext.equippedShipId
      : DEFAULT_STARTER_SHIP_ID;

  const rawLevels = ext?.shipLevels ?? {};
  const shipLevels = {} as Record<ShipId, number>;
  for (const id of ALL_SHIP_IDS) {
    shipLevels[id] = clampShipLevel(rawLevels[id] ?? 1);
  }

  return {
    ownedShips: validOwned,
    equippedShipId,
    shipLevels,
  };
}

export function resolveShipArtworkPath(ship: { id: string; imagePath?: string }): string {
  if (ship.imagePath) return ship.imagePath;
  return `/assets/ships/${ship.id.startsWith('ship_') ? ship.id : `ship_${ship.id}`}.jpg`;
}

export function NavalShipHelmIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 18c2 .5 4-.5 6-1.5s4 .5 6 1.5 4-.5 6-1.5" />
      <path d="M4 14l2.2 3.2h11.6L20 14l-8-2.5L4 14Z" />
      <path d="M12 3v8.5" />
      <path d="M12 4l6 5.5h-6" />
      <path d="M12 5.5L7.5 9.5H12" />
    </svg>
  );
}

const TIER_BADGE_STYLES: Record<
  ExcitementTier,
  { badgeClass: string; glowColor: string }
> = {
  'SSS+': {
    badgeClass:
      'bg-gradient-to-r from-amber-400/30 via-rose-500/30 to-purple-500/30 text-amber-100 border-amber-300/80 shadow-[0_0_12px_rgba(251,191,36,0.35)]',
    glowColor: 'rgba(251, 191, 36, 0.45)',
  },
  SSS: {
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/65',
    glowColor: 'rgba(244, 63, 94, 0.35)',
  },
  SS: {
    badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/65',
    glowColor: 'rgba(245, 158, 11, 0.32)',
  },
  S: {
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/55',
    glowColor: 'rgba(56, 189, 248, 0.28)',
  },
  A: {
    badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50',
    glowColor: 'rgba(16, 185, 129, 0.24)',
  },
  B: {
    badgeClass: 'bg-slate-600/30 text-slate-200 border-slate-400/45',
    glowColor: 'rgba(148, 163, 184, 0.2)',
  },
  C: {
    badgeClass: 'bg-slate-700/30 text-slate-300 border-slate-500/40',
    glowColor: 'rgba(100, 116, 139, 0.18)',
  },
};

function computeExactStatPercentages(
  ship: ShipCatalogEntry,
  level: number,
  hasCrewSynergy: boolean
) {
  const clamped = clampShipLevel(level);
  const extraLv = clamped - 1;
  const mul = hasCrewSynergy ? 1.12 : 1.0;

  const hpPct = (ship.baseStats.hpPct + ship.perLevelGain.hpPct * extraLv) * mul;
  const atkPct = (ship.baseStats.atkPct + ship.perLevelGain.atkPct * extraLv) * mul;
  const defPct = (ship.baseStats.defPct + ship.perLevelGain.defPct * extraLv) * mul;
  const speedPct = Math.min(
    18,
    (ship.baseStats.speedPct + ship.perLevelGain.speedPct * extraLv) * mul
  );
  const startingRage = Math.round(
    (ship.baseStats.startingRage + ship.perLevelGain.startingRage * extraLv) * mul
  );
  const ultDmgPct = (ship.baseStats.ultDmgPct + ship.perLevelGain.ultDmgPct * extraLv) * mul;

  return {
    hpPct,
    atkPct,
    defPct,
    speedPct,
    startingRage,
    ultDmgPct,
  };
}

function formatPct(val: number): string {
  return Number.isInteger(Math.round(val * 10) / 10)
    ? `${Math.round(val)}%`
    : `${val.toFixed(1)}%`;
}

function formatSec(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Number.isInteger(rounded)) return `${rounded}s`;
  return `${rounded.toFixed(2).replace(/0$/, '')}s`;
}

function resolveCannonArchetypeVisual(
  archetype: ShipCannonArchetype,
  isEn: boolean
): {
  Icon: React.ComponentType<{ className?: string }>;
  dotLabel: string;
} {
  switch (archetype) {
    case 'HEAL_SPEED':
      return { Icon: HeartPulse, dotLabel: isEn ? 'Sustained DoT' : 'Sát thương duy trì' };
    case 'POISON_ARMOR_BREAK':
      return { Icon: Crosshair, dotLabel: isEn ? 'K-ROOM Poison Drain' : 'Độc K-ROOM rút máu' };
    case 'ARMOR_SHIELD_QUAKE':
      return { Icon: Shield, dotLabel: isEn ? 'Quake Aftershock' : 'Chấn động dư chấn' };
    case 'ATK_HAKI_BUFF':
      return { Icon: Flame, dotLabel: isEn ? 'Haki Burn' : 'Thiêu đốt Haki' };
    case 'BURN_POISON_DRAIN':
      return { Icon: Flame, dotLabel: isEn ? 'Poison & Burn Drain' : 'Độc & Lửa rút máu' };
    case 'HEAVY_GAON_CANNON':
      return { Icon: Zap, dotLabel: isEn ? 'Gaon Thermal Surge' : 'Nhiệt năng Gaon' };
    case 'TRUE_CRIT_BARRAGE':
      return { Icon: Crown, dotLabel: isEn ? 'Conqueror Black Lightning' : 'Chớp đen Bá Vương' };
    case 'THUNDER_STUN_COLOSSUS':
      return { Icon: Zap, dotLabel: isEn ? 'Thunder-Flame Drain' : 'Rút máu Lôi Hỏa' };
  }
}

interface CannonMechanicPill {
  key: string;
  label: string;
  curValue: string;
  nextValue?: string;
  Icon: React.ComponentType<{ className?: string }>;
  toneClass: string;
  iconClass: string;
}

function buildScaledCannonPills(
  cannon: ShipActiveCannonSpec,
  curScale: number,
  nextScale: number,
  showNextPreview: boolean,
  isEn: boolean
): CannonMechanicPill[] {
  const pills: CannonMechanicPill[] = [];
  const { dotLabel } = resolveCannonArchetypeVisual(cannon.archetype, isEn);

  if (cannon.directDamageMaxHpPct > 0) {
    pills.push({
      key: 'direct_blast',
      label: isEn ? 'Direct Blast' : 'Pháo Trực Diện',
      curValue: `${formatPct(cannon.directDamageMaxHpPct * curScale)} HP`,
      nextValue: showNextPreview
        ? `${formatPct(cannon.directDamageMaxHpPct * nextScale)} HP`
        : undefined,
      Icon: Crosshair,
      toneClass: 'border-rose-400/35 bg-rose-950/35 text-rose-100',
      iconClass: 'text-rose-300',
    });
  }

  if (cannon.dotTotalMaxHpPct > 0) {
    pills.push({
      key: 'dot_pct',
      label: `${dotLabel} (${cannon.dotDurationSec}s)`,
      curValue: `${formatPct(cannon.dotTotalMaxHpPct * curScale)} HP`,
      nextValue: showNextPreview
        ? `${formatPct(cannon.dotTotalMaxHpPct * nextScale)} HP`
        : undefined,
      Icon: Flame,
      toneClass: 'border-orange-400/35 bg-orange-950/35 text-orange-100',
      iconClass: 'text-orange-300',
    });
  }

  if (cannon.healMaxHpPct > 0) {
    pills.push({
      key: 'instant_heal',
      label: isEn ? 'Instant Heal' : 'Hồi Máu Tức Thì',
      curValue: `+${formatPct(cannon.healMaxHpPct * curScale)} HP`,
      nextValue: showNextPreview
        ? `+${formatPct(cannon.healMaxHpPct * nextScale)} HP`
        : undefined,
      Icon: HeartPulse,
      toneClass: 'border-emerald-400/35 bg-emerald-950/35 text-emerald-100',
      iconClass: 'text-emerald-300',
    });
  }

  if (cannon.armorBuffPct > 0) {
    pills.push({
      key: 'armor_buff',
      label: isEn ? `Armor Buff (${cannon.effectDurationSec}s)` : `Buff Giáp (${cannon.effectDurationSec}s)`,
      curValue: `+${formatPct(cannon.armorBuffPct * curScale)}`,
      nextValue: showNextPreview
        ? `+${formatPct(cannon.armorBuffPct * nextScale)}`
        : undefined,
      Icon: Shield,
      toneClass: 'border-sky-400/35 bg-sky-950/35 text-sky-100',
      iconClass: 'text-sky-300',
    });
  }

  if (cannon.atkBuffPct > 0) {
    pills.push({
      key: 'atk_buff',
      label: isEn ? `ATK Buff (${cannon.effectDurationSec}s)` : `Buff Công (${cannon.effectDurationSec}s)`,
      curValue: `+${formatPct(cannon.atkBuffPct * curScale)}`,
      nextValue: showNextPreview
        ? `+${formatPct(cannon.atkBuffPct * nextScale)}`
        : undefined,
      Icon: Flame,
      toneClass: 'border-amber-400/35 bg-amber-950/35 text-amber-100',
      iconClass: 'text-amber-300',
    });
  }

  if (cannon.enemyDefShredPct > 0) {
    pills.push({
      key: 'def_shred',
      label: isEn ? 'DEF Shred' : 'Phá Giáp Địch',
      curValue: `-${formatPct(cannon.enemyDefShredPct * curScale)}`,
      nextValue: showNextPreview
        ? `-${formatPct(cannon.enemyDefShredPct * nextScale)}`
        : undefined,
      Icon: Crosshair,
      toneClass: 'border-fuchsia-400/35 bg-fuchsia-950/35 text-fuchsia-100',
      iconClass: 'text-fuchsia-300',
    });
  }

  if (cannon.speedBuffPct > 0) {
    pills.push({
      key: 'speed_buff',
      label: isEn ? 'Team Speed' : 'Tốc Chạy Đội',
      curValue: `+${formatPct(cannon.speedBuffPct * curScale)}`,
      nextValue: showNextPreview
        ? `+${formatPct(cannon.speedBuffPct * nextScale)}`
        : undefined,
      Icon: Compass,
      toneClass: 'border-teal-400/35 bg-teal-950/35 text-teal-100',
      iconClass: 'text-teal-300',
    });
  }

  if (cannon.stunSec > 0) {
    pills.push({
      key: 'stun_sec',
      label: isEn ? 'Stun / Paralyze' : 'Choáng / Tê Liệt',
      curValue: formatSec(cannon.stunSec * curScale),
      nextValue: showNextPreview ? formatSec(cannon.stunSec * nextScale) : undefined,
      Icon: Zap,
      toneClass: 'border-yellow-400/35 bg-yellow-950/35 text-yellow-100',
      iconClass: 'text-yellow-300',
    });
  }

  if (cannon.bonusFighterRage > 0) {
    pills.push({
      key: 'bonus_rage',
      label: isEn ? 'Ally Rage Boost' : 'Bơm Nộ Tướng',
      curValue: `+${Math.round(cannon.bonusFighterRage * curScale)} ${isEn ? 'Rage' : 'Nộ'}`,
      nextValue: showNextPreview
        ? `+${Math.round(cannon.bonusFighterRage * nextScale)} ${isEn ? 'Rage' : 'Nộ'}`
        : undefined,
      Icon: Zap,
      toneClass: 'border-cyan-400/35 bg-cyan-950/35 text-cyan-100',
      iconClass: 'text-cyan-300',
    });
  }

  pills.push({
    key: 'salvo_shells',
    label: isEn ? 'Cannon Salvo' : 'Loạt Đạn Pháo',
    curValue: `${cannon.salvoCount} ${isEn ? 'Shells' : 'Pháo'} · ${cannon.effectDurationSec}s`,
    Icon: Anchor,
    toneClass: 'border-slate-600/60 bg-slate-900/80 text-slate-200',
    iconClass: 'text-amber-300',
  });

  return pills;
}

function disposeObject3DTree(root: THREE.Object3D | null) {
  if (!root) return;
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh && skinned.skeleton) {
      skinned.skeleton.dispose();
    }
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const disposeMaterial = (m: THREE.Material) => {
      const std = m as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.normalMap?.dispose();
      std.roughnessMap?.dispose();
      std.metalnessMap?.dispose();
      std.emissiveMap?.dispose();
      std.aoMap?.dispose();
      std.alphaMap?.dispose();
      m.dispose();
    };
    if (Array.isArray(mat)) {
      mat.forEach(disposeMaterial);
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

/**
 * Prepares a Blender 4.2 anime flagship `.glb` scene for the 3D Naval Hangar:
 * - Converts `*Outline*` meshes/materials to unlit `THREE.FrontSide` `MeshBasicMaterial` (`depthWrite: true`)
 *   so inverted-hull manga ink outlines render crisp & clean.
 * - Ensures painted Jolly Roger sails, wood planks, figureheads & golden trim pop vividly in sRGB.
 */
function prepareAnimeShipGltfScene(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const meshName = mesh.name || '';
    const isMeshOutline = /outline/i.test(meshName);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    const converted = mats.map((mat) => {
      const matName = mat?.name || '';
      const std = mat as THREE.MeshStandardMaterial;
      if (isMeshOutline || /outline/i.test(matName) || mat.side === THREE.BackSide) {
        const rawCol = std.color ? std.color.clone() : new THREE.Color(0x120e20);
        if (rawCol.r + rawCol.g + rawCol.b > 1.35) {
          rawCol.setHex(0x120e20);
        }
        return new THREE.MeshBasicMaterial({
          name: matName || 'ShipMangaOutline',
          color: rawCol,
          side: THREE.FrontSide,
          depthWrite: true,
          transparent: false,
        });
      }

      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.needsUpdate = true;
      }
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        std.emissiveMap.needsUpdate = true;
      }
      if ('metalness' in std && typeof std.metalness === 'number') {
        std.metalness = Math.min(std.metalness, 0.36);
      }
      if ('roughness' in std && typeof std.roughness === 'number') {
        std.roughness = Math.max(std.roughness, 0.3);
      }
      if (std.map && !std.emissiveMap && std.emissive) {
        if (std.emissive.r < 0.02 && std.emissive.g < 0.02 && std.emissive.b < 0.02) {
          std.emissive.setHex(0xffffff);
          std.emissiveMap = std.map;
          std.emissiveIntensity = 0.14;
        }
      }
      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? converted : converted[0];
  });
}

/**
 * Builds an instant stylized 3D canon ship silhouette in Adam-wood & gold/accent rim tones
 * so the 3D Grand Line dockyard displays a recognizable flagship immediately with zero blank flash
 * while the high-detail `.glb` streams in.
 */
function buildProceduralShipSilhouette(ship: ShipCatalogEntry): THREE.Group {
  const group = new THREE.Group();
  const accent = new THREE.Color(ship.accentHex);
  const secondary = new THREE.Color(ship.secondaryHex);

  const hullMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#13223d').lerp(accent, 0.25),
    emissive: accent.clone().multiplyScalar(0.16),
    roughness: 0.42,
    metalness: 0.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent.clone().multiplyScalar(0.32),
    roughness: 0.28,
    metalness: 0.65,
  });

  const sailMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f8fafc').lerp(secondary, 0.22),
    emissive: secondary.clone().multiplyScalar(0.12),
    roughness: 0.55,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  if (ship.id === 'ship_polar_tang') {
    // Sleek Yellow/Steel Heart Pirates Submarine silhouette
    const subHull = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 2.45, 10, 20), trimMat);
    subHull.rotation.z = Math.PI / 2;
    subHull.position.y = 0.28;
    group.add(subHull);

    const lowerKeel = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.32, 0.88), hullMat);
    lowerKeel.position.y = 0.04;
    group.add(lowerKeel);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.56), hullMat);
    tower.position.set(0.15, 0.92, 0);
    group.add(tower);

    const periscope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.65, 8), trimMat);
    periscope.position.set(0.28, 1.45, 0);
    group.add(periscope);

    const pontoonL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.1, 10), sailMat);
    pontoonL.rotation.z = Math.PI / 2;
    pontoonL.position.set(-0.1, 0.12, 0.68);
    group.add(pontoonL);

    const pontoonR = pontoonL.clone();
    pontoonR.position.z = -0.68;
    group.add(pontoonR);

    return group;
  }

  // Stylized Pirate Galleon / Caravel / Longship Hull
  const isLongship = ship.id === 'ship_naglfar_elbaf' || ship.id === 'ship_red_force';
  const isColossal =
    ship.id === 'ship_moby_dick' ||
    ship.id === 'ship_queen_mama_chanter' ||
    ship.id === 'ship_oro_jackson';

  const hullLength = isColossal ? 3.55 : isLongship ? 3.45 : 3.1;
  const hullWidth = isColossal ? 1.18 : 0.98;
  const hullHeight = isColossal ? 0.78 : 0.64;

  const mainHull = new THREE.Mesh(
    new THREE.BoxGeometry(hullLength, hullHeight, hullWidth),
    hullMat
  );
  mainHull.position.y = hullHeight * 0.45;
  group.add(mainHull);

  // Tapered Prow & Stern Castle
  const prow = new THREE.Mesh(
    new THREE.ConeGeometry(hullWidth * 0.54, 1.05, 4),
    hullMat
  );
  prow.rotation.z = -Math.PI / 2;
  prow.rotation.x = Math.PI / 4;
  prow.position.set(hullLength * 0.5 + 0.38, hullHeight * 0.56, 0);
  group.add(prow);

  const sternCabin = new THREE.Mesh(
    new THREE.BoxGeometry(hullLength * 0.32, hullHeight * 0.72, hullWidth * 0.88),
    hullMat
  );
  sternCabin.position.set(-hullLength * 0.31, hullHeight * 0.95, 0);
  group.add(sternCabin);

  // Gold / Accent Gunwale Trim Rail
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(hullLength * 1.03, 0.09, hullWidth * 1.05),
    trimMat
  );
  rail.position.y = hullHeight * 0.82;
  group.add(rail);

  // Iconic Figurehead Crest at Bow
  const figureheadGeo =
    ship.id === 'ship_thousand_sunny'
      ? new THREE.OctahedronGeometry(0.42, 1)
      : ship.id === 'ship_moby_dick'
        ? new THREE.SphereGeometry(0.42, 14, 12)
        : new THREE.ConeGeometry(0.28, 0.82, 6);
  const figurehead = new THREE.Mesh(figureheadGeo, trimMat);
  figurehead.position.set(hullLength * 0.5 + 0.74, hullHeight * 0.92, 0);
  figurehead.rotation.z = -Math.PI / 5;
  group.add(figurehead);

  // Main Mast & Fore/Mizzen Masts + Billowing Curved Sails
  const mastPositions = isColossal || isLongship ? [-0.85, 0.15, 1.02] : [-0.55, 0.58];
  mastPositions.forEach((mx, idx) => {
    const isMain = idx === (mastPositions.length === 3 ? 1 : 0);
    const mastH = isMain ? 2.45 : 1.95;
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.075, mastH, 8),
      trimMat
    );
    mast.position.set(mx, hullHeight * 0.7 + mastH * 0.5, 0);
    group.add(mast);

    // Billowing sail segment (half-cylinder arc)
    const sailW = isMain ? 1.18 : 0.92;
    const sailH = isMain ? 1.32 : 1.02;
    const sail = new THREE.Mesh(
      new THREE.CylinderGeometry(
        sailW * 0.52,
        sailW * 0.56,
        sailH,
        14,
        1,
        true,
        -Math.PI * 0.34,
        Math.PI * 0.68
      ),
      sailMat
    );
    sail.rotation.y = Math.PI / 2;
    sail.scale.set(1, 1, 0.38);
    sail.position.set(mx + 0.14, hullHeight * 0.78 + mastH * 0.54, 0);
    group.add(sail);
  });

  // Top Jolly Roger pennant
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.28), trimMat);
  flag.position.set(mastPositions[mastPositions.length === 3 ? 1 : 0] - 0.24, 3.02, 0);
  flag.material.side = THREE.DoubleSide;
  group.add(flag);

  return group;
}

export const ShipDockModal: React.FC<ShipDockModalProps> = ({
  open,
  onClose,
  profile,
  activeFighterId,
  onOpenTopUp,
}) => {
  const { lang, isEn } = useI18n();
  const serverShipState = useMemo(() => resolveProfileShipState(profile), [profile]);

  const [selectedShipId, setSelectedShipId] = useState<ShipId>(
    serverShipState.equippedShipId
  );
  const [optimisticOwned, setOptimisticOwned] = useState<ShipId[] | null>(null);
  const [optimisticEquipped, setOptimisticEquipped] = useState<ShipId | null>(null);
  const [optimisticLevels, setOptimisticLevels] = useState<Record<string, number> | null>(null);
  const [busyAction, setBusyAction] = useState<'UNLOCK' | 'EQUIP' | 'UPGRADE' | null>(null);
  const [toast, setToast] = useState<{ text: string; isError: boolean } | null>(null);
  const [levelUpFlash, setLevelUpFlash] = useState(false);
  const [modelStatus, setModelStatus] = useState<'SILHOUETTE' | 'GLB_READY'>('SILHOUETTE');
  const [autoRotate, setAutoRotate] = useState(true);
  const [broadsideBanner, setBroadsideBanner] = useState<{
    id: number;
    cannonName: string;
    damageLabel: string;
    buffLabel: string;
  } | null>(null);
  const [previewBarrageBanner, setPreviewBarrageBanner] =
    useState<ActiveNavalBarrageBanner | null>(null);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const orbitRef = useRef({
    yaw: -0.58,
    pitch: 0.24,
    distance: 7.4,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });
  const broadsideSalvoRef = useRef({
    active: false,
    elapsed: 0,
    duration: 1.25,
    sideSign: 1,
  });
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const broadsideBannerTimerRef = useRef<number | null>(null);

  // Sync optimistic overrides back cleanly whenever server profile refreshes
  useEffect(() => {
    setOptimisticOwned(null);
    setOptimisticEquipped(null);
    setOptimisticLevels(null);
  }, [
    (profile as ProfileWithShips | null)?.ownedShips,
    (profile as ProfileWithShips | null)?.equippedShipId,
    (profile as ProfileWithShips | null)?.shipLevels,
  ]);

  useEffect(() => {
    if (open) {
      setSelectedShipId(serverShipState.equippedShipId);
    }
  }, [open, serverShipState.equippedShipId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (broadsideBannerTimerRef.current !== null) {
        window.clearTimeout(broadsideBannerTimerRef.current);
      }
    };
  }, []);

  const ownedShips = optimisticOwned ?? serverShipState.ownedShips;
  const equippedShipId = optimisticEquipped ?? serverShipState.equippedShipId;
  const shipLevels = useMemo(
    () => ({
      ...serverShipState.shipLevels,
      ...(optimisticLevels ?? {}),
    }),
    [optimisticLevels, serverShipState.shipLevels]
  );

  const selectedShip = SHIPS_CATALOG[selectedShipId] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
  const isOwned = Boolean(selectedShip.isStarterFree || ownedShips.includes(selectedShipId));
  const isEquipped = equippedShipId === selectedShipId;
  const currentLevel = clampShipLevel(shipLevels[selectedShipId] ?? 1);
  const isMaxLevel = currentLevel >= MAX_SHIP_LEVEL;
  const nextLevel = Math.min(MAX_SHIP_LEVEL, currentLevel + 1);
  const upgradeCost = getShipUpgradeCost(selectedShipId, currentLevel);

  const effectiveFighterId: FighterId =
    activeFighterId ?? profile?.showcaseFighterId ?? 'luffy';
  const hasSelectedSynergy = selectedShip.synergyFighters.includes(effectiveFighterId);

  const currentBonuses = useMemo(
    () => computeShipCombatBonuses(selectedShipId, currentLevel, effectiveFighterId),
    [selectedShipId, currentLevel, effectiveFighterId]
  );
  const nextBonuses = useMemo(
    () => computeShipCombatBonuses(selectedShipId, nextLevel, effectiveFighterId),
    [selectedShipId, nextLevel, effectiveFighterId]
  );

  const curExact = useMemo(
    () => computeExactStatPercentages(selectedShip, currentLevel, hasSelectedSynergy),
    [selectedShip, currentLevel, hasSelectedSynergy]
  );
  const nextExact = useMemo(
    () => computeExactStatPercentages(selectedShip, nextLevel, hasSelectedSynergy),
    [selectedShip, nextLevel, hasSelectedSynergy]
  );

  const playerGold = profile?.gold ?? 0;
  const playerDiamonds = profile?.diamonds ?? 0;

  const canAffordUnlockGold = playerGold >= selectedShip.unlockGold;
  const canAffordUnlockDiamonds = playerDiamonds >= selectedShip.unlockDiamonds;
  const canAffordUpgrade = upgradeCost
    ? playerGold >= upgradeCost.gold && playerDiamonds >= upgradeCost.diamonds
    : false;

  const showFeedback = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3800);
  }, []);

  const triggerUpgradeCelebration = useCallback(() => {
    setLevelUpFlash(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setLevelUpFlash(false);
      flashTimerRef.current = null;
    }, 950);
  }, []);

  // ==================== THREE.JS 3D GRAND LINE OCEAN DOCK VIEWER ====================
  useEffect(() => {
    if (!open) return;
    const host = canvasHostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x061022, 0.042);

    const initW = Math.max(320, host.clientWidth || 640);
    const initH = Math.max(260, host.clientHeight || 420);

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 120);
    // On a phone the names cover the upper part of the small stage: the ship stands a little lower and further away.
    let phoneStage = 1;
    const fitCamera = (w: number, h: number) => {
      camera.aspect = w / h;
      phoneStage = w < 560 ? 1.14 : 1;
      if (w < 560) camera.setViewOffset(w, h, 0, -Math.round(h * 0.07), w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
    fitCamera(initW, initH);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    // Boosted Warm Anime Naval Cove Lighting (Sails, Jolly Rogers, figureheads & golden trim shine vividly!)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0c4a6e, 1.55);
    scene.add(hemiLight);

    const sunKeyLight = new THREE.DirectionalLight(0xfff7ed, 2.55);
    sunKeyLight.position.set(6.5, 9.8, 6.2);
    scene.add(sunKeyLight);

    const goldenRimLight = new THREE.DirectionalLight(0xfbbf24, 1.65);
    goldenRimLight.position.set(-7.2, 5.0, -6.2);
    scene.add(goldenRimLight);

    const azureFillLight = new THREE.DirectionalLight(0x7dd3fc, 1.05);
    azureFillLight.position.set(-2.2, 3.0, 8.5);
    scene.add(azureFillLight);

    // Gently Rippling Grand Line Ocean Cove Plane
    const oceanGeo = new THREE.PlaneGeometry(34, 34, 44, 44);
    oceanGeo.rotateX(-Math.PI / 2);
    const baseOceanPositions = Float32Array.from(
      (oceanGeo.attributes.position as THREE.BufferAttribute).array as ArrayLike<number>
    );
    const oceanMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#09416e'),
      emissive: new THREE.Color('#082a49'),
      roughness: 0.22,
      metalness: 0.54,
      transparent: true,
      opacity: 0.93,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.y = -0.04;
    scene.add(oceanMesh);

    // Outer Cove Sea-Foam Ripples
    const foamRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const rGeo = new THREE.RingGeometry(1.95 + i * 0.72, 2.04 + i * 0.72, 48);
      rGeo.rotateX(-Math.PI / 2);
      const rMat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xe0f2fe : 0x7dd3fc,
        transparent: true,
        opacity: 0.34 - i * 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.position.y = -0.01 + i * 0.004;
      scene.add(rMesh);
      foamRings.push(rMesh);
    }

    // Upgrade Tier Visual Auras (Lv.5+ Elemental Wake Ripples & Lv.10 Yonko Flagship Crest Halo)
    const accentColor = new THREE.Color(selectedShip.accentHex);
    const secondaryColor = new THREE.Color(selectedShip.secondaryHex);

    const auraGroup = new THREE.Group();
    scene.add(auraGroup);

    const wakeAuraRings: THREE.Mesh[] = [];
    if (currentLevel >= 5) {
      for (let i = 0; i < 2; i++) {
        const wGeo = new THREE.RingGeometry(2.15 + i * 0.58, 2.3 + i * 0.58, 64);
        wGeo.rotateX(-Math.PI / 2);
        const wMat = new THREE.MeshBasicMaterial({
          color: i === 0 ? accentColor : new THREE.Color('#fbbf24'),
          transparent: true,
          opacity: currentLevel >= 10 ? 0.58 : 0.38,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const wMesh = new THREE.Mesh(wGeo, wMat);
        wMesh.position.y = 0.02 + i * 0.01;
        auraGroup.add(wMesh);
        wakeAuraRings.push(wMesh);
      }
    }

    let flagshipCrestHalo: THREE.Group | null = null;
    let maxLevelSparkles: THREE.Points | null = null;

    if (currentLevel >= MAX_SHIP_LEVEL) {
      flagshipCrestHalo = new THREE.Group();
      const outerCrestGeo = new THREE.RingGeometry(2.45, 2.62, 64);
      const outerCrestMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerCrest = new THREE.Mesh(outerCrestGeo, outerCrestMat);

      const innerCrestGeo = new THREE.RingGeometry(1.92, 2.02, 8);
      const innerCrestMat = new THREE.MeshBasicMaterial({
        color: secondaryColor,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const innerCrest = new THREE.Mesh(innerCrestGeo, innerCrestMat);

      flagshipCrestHalo.add(outerCrest);
      flagshipCrestHalo.add(innerCrest);
      flagshipCrestHalo.position.set(0, 1.55, -1.65);
      auraGroup.add(flagshipCrestHalo);

      // Subtle rising golden flagship motes
      const particleCount = 36;
      const pPositions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const angle = (i / particleCount) * Math.PI * 2;
        const radius = 1.4 + (i % 5) * 0.38;
        pPositions[i * 3] = Math.cos(angle) * radius;
        pPositions[i * 3 + 1] = 0.15 + (i % 7) * 0.42;
        pPositions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0xfde047,
        size: 0.11,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      maxLevelSparkles = new THREE.Points(pGeo, pMat);
      auraGroup.add(maxLevelSparkles);
    }

    // Ship Anchor Pivot (handles wave bobbing & broadside recoil roll)
    const shipAnchor = new THREE.Group();
    scene.add(shipAnchor);

    // Glowing White Sea-Foam Hull Wake Ring bobbing around the ship's waterline!
    const hullFoamGroup = new THREE.Group();
    hullFoamGroup.position.y = 0.005;
    scene.add(hullFoamGroup);

    const innerHullFoamGeo = new THREE.RingGeometry(0.92, 1.08, 56);
    innerHullFoamGeo.rotateX(-Math.PI / 2);
    const innerHullFoamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerHullFoamRing = new THREE.Mesh(innerHullFoamGeo, innerHullFoamMat);
    hullFoamGroup.add(innerHullFoamRing);

    const outerHullFoamGeo = new THREE.RingGeometry(1.16, 1.28, 56);
    outerHullFoamGeo.rotateX(-Math.PI / 2);
    const outerHullFoamMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerHullFoamRing = new THREE.Mesh(outerHullFoamGeo, outerHullFoamMat);
    outerHullFoamRing.position.y = -0.004;
    hullFoamGroup.add(outerHullFoamRing);

    // Hull wake footprint dimensions (defaults to procedural silhouette, updated when GLB loads)
    let wakeRadiusX = 1.85;
    let wakeRadiusZ = 0.82;
    let hullLengthAxisIsZ = false;

    // Pre-allocated 3D Broadside Cannon Salvo VFX Group (Muzzle Flashes + Shockwave Rings + Shells)
    const broadsideVfxGroup = new THREE.Group();
    broadsideVfxGroup.visible = false;
    shipAnchor.add(broadsideVfxGroup);

    const muzzleCoreGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const muzzleHaloGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const muzzleShockGeo = new THREE.RingGeometry(0.18, 0.3, 28);
    const shellGeo = new THREE.SphereGeometry(0.095, 10, 8);

    const muzzleCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 1,
    });
    const muzzleHaloMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xf97316), 0.35),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const muzzleShockMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shellMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xfef08a), 0.45),
      transparent: true,
      opacity: 0.95,
    });

    interface BroadsidePortNode {
      slotIdx: number;
      flashGroup: THREE.Group;
      shockRing: THREE.Mesh;
      shellMesh: THREE.Mesh;
    }
    const broadsidePorts: BroadsidePortNode[] = [];
    for (let i = 0; i < 5; i++) {
      const flashGroup = new THREE.Group();
      flashGroup.add(new THREE.Mesh(muzzleCoreGeo, muzzleCoreMat));
      flashGroup.add(new THREE.Mesh(muzzleHaloGeo, muzzleHaloMat));
      broadsideVfxGroup.add(flashGroup);

      const shockRing = new THREE.Mesh(muzzleShockGeo, muzzleShockMat);
      broadsideVfxGroup.add(shockRing);

      const shellMesh = new THREE.Mesh(shellGeo, shellMat);
      broadsideVfxGroup.add(shellMesh);

      broadsidePorts.push({ slotIdx: i, flashGroup, shockRing, shellMesh });
    }

    const oceanBlastRingGeo = new THREE.RingGeometry(1.4, 1.85, 56);
    oceanBlastRingGeo.rotateX(-Math.PI / 2);
    const oceanBlastRingMat = new THREE.MeshBasicMaterial({
      color: accentColor.clone().lerp(new THREE.Color(0xfef08a), 0.4),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const oceanBlastRing = new THREE.Mesh(oceanBlastRingGeo, oceanBlastRingMat);
    oceanBlastRing.position.y = 0.025;
    oceanBlastRing.visible = false;
    scene.add(oceanBlastRing);

    // Instant Procedural Stylized Silhouette while .glb streams in
    setModelStatus('SILHOUETTE');
    let activeShipVisual: THREE.Object3D = buildProceduralShipSilhouette(selectedShip);
    shipAnchor.add(activeShipVisual);
    let shipMixer: THREE.AnimationMixer | null = null;

    // Load Ship .glb with GLTFLoader + DRACOLoader('/draco/') + MeshoptDecoder and ?v=anime_ships2 cache-buster
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    if (MeshoptDecoder?.supported) {
      gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }

    const modelUrl = `${selectedShip.modelPath}?v=anime_ships2`;
    let fallbackDraco: DRACOLoader | null = null;

    const attachLoadedGltfScene = (
      loadedRoot: THREE.Object3D,
      animations: THREE.AnimationClip[] = []
    ) => {
      if (disposed) {
        disposeObject3DTree(loadedRoot);
        return;
      }
      prepareAnimeShipGltfScene(loadedRoot);
      loadedRoot.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(loadedRoot);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxSpan = Math.max(size.x, size.y, size.z, 0.001);
      const targetSpan = 4.6;
      const fitScale = targetSpan / maxSpan;

      // Rebuilt Blender 4.2 anime ship .glbs have their waterline at y = 0 (keel < 0, masts > 0);
      // fallback models with keel at y = 0 submerge the lower ~9.5% keel cleanly.
      const hasAuthoredZeroWaterline = box.min.y < -0.04 * size.y;
      const alignedY = hasAuthoredZeroWaterline
        ? -0.025
        : -box.min.y * fitScale - size.y * fitScale * 0.095 - 0.025;

      const wrapper = new THREE.Group();
      loadedRoot.scale.setScalar(fitScale);
      loadedRoot.position.set(-center.x * fitScale, alignedY, -center.z * fitScale);
      wrapper.add(loadedRoot);

      hullLengthAxisIsZ = size.z >= size.x;
      wakeRadiusX = Math.max(0.68, size.x * fitScale * 0.54);
      wakeRadiusZ = Math.max(0.68, size.z * fitScale * 0.52);

      if (shipMixer) {
        shipMixer.stopAllAction();
        shipMixer = null;
      }
      if (animations.length > 0) {
        shipMixer = new THREE.AnimationMixer(loadedRoot);
        const idleClip =
          animations.find((c) => /idle|sail|wave|float/i.test(c.name)) ?? animations[0];
        if (idleClip) {
          const act = shipMixer.clipAction(idleClip);
          act.play();
        }
      }

      shipAnchor.remove(activeShipVisual);
      disposeObject3DTree(activeShipVisual);
      activeShipVisual = wrapper;
      shipAnchor.add(activeShipVisual);
      setModelStatus('GLB_READY');
    };

    const startShipLoad = () => {
      if (disposed) return;
      gltfLoader.load(
        modelUrl,
        (gltf) => {
          attachLoadedGltfScene(gltf.scene, gltf.animations ?? []);
        },
        undefined,
        () => {
          // Fallback retry with Google static Draco decoder in case local /draco/ WASM is absent
          if (disposed) return;
          fallbackDraco = new DRACOLoader();
          fallbackDraco.setDecoderPath(
            'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
          );
          const retryLoader = new GLTFLoader();
          retryLoader.setDRACOLoader(fallbackDraco);
          if (MeshoptDecoder?.supported) {
            retryLoader.setMeshoptDecoder(MeshoptDecoder);
          }
          retryLoader.load(
            modelUrl,
            (gltf) => {
              attachLoadedGltfScene(gltf.scene, gltf.animations ?? []);
            },
            undefined,
            () => undefined
          );
        }
      );
    };

    if (MeshoptDecoder?.supported && MeshoptDecoder.ready) {
      void Promise.resolve(MeshoptDecoder.ready)
        .catch(() => undefined)
        .finally(() => startShipLoad());
    } else {
      startShipLoad();
    }

    const handleResize = () => {
      if (disposed || !canvasHostRef.current) return;
      const w = Math.max(300, canvasHostRef.current.clientWidth);
      const h = Math.max(240, canvasHostRef.current.clientHeight);
      fitCamera(w, h);
      renderer.setSize(w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', handleResize);

    const startTime = performance.now();
    let prevNow = startTime;
    const posAttr = oceanGeo.attributes.position as THREE.BufferAttribute;

    const animate = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      const dt = Math.min(0.08, Math.max(0.001, (now - prevNow) * 0.001));
      prevNow = now;
      const t = (now - startTime) * 0.001;

      if (shipMixer) {
        shipMixer.update(dt);
      }

      // Gentle Grand Line wave undulation
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = baseOceanPositions[i];
        const bz = baseOceanPositions[i + 2];
        arr[i + 1] =
          Math.sin(bx * 0.55 + t * 1.45) * 0.055 +
          Math.cos(bz * 0.62 + t * 1.18) * 0.048;
      }
      posAttr.needsUpdate = true;

      // Evaluate 3D Broadside Cannon Salvo recoil & muzzle VFX
      const salvo = broadsideSalvoRef.current;
      let recoilRoll = 0;
      let recoilHeaveY = 0;
      let camShakeX = 0;
      let camShakeY = 0;

      if (salvo.active) {
        salvo.elapsed += dt;
        const p = Math.min(1, salvo.elapsed / Math.max(0.25, salvo.duration));
        const dampEnv = Math.exp(-p * 3.1);
        recoilRoll = -salvo.sideSign * Math.sin(p * Math.PI * 2.4) * dampEnv * 0.17;
        recoilHeaveY = -Math.sin(p * Math.PI * 2.0) * dampEnv * 0.085;
        camShakeX = Math.sin(t * 52) * dampEnv * 0.09;
        camShakeY = Math.cos(t * 47) * dampEnv * 0.07;

        broadsideVfxGroup.visible = true;
        oceanBlastRing.visible = true;
        const oceanBlastScale = 1 + p * 2.35;
        oceanBlastRing.scale.set(oceanBlastScale, 1, oceanBlastScale);
        oceanBlastRingMat.opacity = (1 - p) * 0.72;

        const beamOffset = (hullLengthAxisIsZ ? wakeRadiusX : wakeRadiusZ) * 0.76;
        const lenHalf = (hullLengthAxisIsZ ? wakeRadiusZ : wakeRadiusX) * 0.56;
        const gunwaleY = 0.52;

        for (let i = 0; i < broadsidePorts.length; i++) {
          const port = broadsidePorts[i];
          const staggerStart = i * 0.09;
          const localP = THREE.MathUtils.clamp((p - staggerStart) / 0.58, 0, 1);
          const isBowPort = i === broadsidePorts.length - 1;
          const along = isBowPort
            ? lenHalf * 1.38
            : -lenHalf + (i / Math.max(1, broadsidePorts.length - 2)) * (lenHalf * 1.85);

          let px = 0;
          let pz = 0;
          let dirX = 0;
          let dirZ = 0;

          if (hullLengthAxisIsZ) {
            px = isBowPort ? 0 : salvo.sideSign * beamOffset;
            pz = along;
            dirX = isBowPort ? 0 : salvo.sideSign;
            dirZ = isBowPort ? 1 : 0.12;
          } else {
            px = along;
            pz = isBowPort ? 0 : salvo.sideSign * beamOffset;
            dirX = isBowPort ? 1 : 0.12;
            dirZ = isBowPort ? 0 : salvo.sideSign;
          }

          const activeWindow = localP > 0 && localP < 1;
          port.flashGroup.visible = activeWindow && localP < 0.55;
          port.shockRing.visible = activeWindow && localP < 0.78;
          port.shellMesh.visible = activeWindow;

          if (activeWindow) {
            const flashPop = Math.sin(Math.min(1, localP / 0.55) * Math.PI);
            port.flashGroup.position.set(px, gunwaleY, pz);
            port.flashGroup.scale.setScalar(
              Math.max(0.01, flashPop * (isBowPort ? 1.55 : 1.15))
            );

            port.shockRing.position.set(px + dirX * 0.12, gunwaleY, pz + dirZ * 0.12);
            port.shockRing.lookAt(
              px + dirX * 2.0,
              gunwaleY + 0.05,
              pz + dirZ * 2.0
            );
            const shockScale = 0.65 + localP * (isBowPort ? 3.2 : 2.3);
            port.shockRing.scale.setScalar(shockScale);

            const travel = localP * 4.6;
            port.shellMesh.position.set(
              px + dirX * travel,
              gunwaleY + localP * 0.25 - localP * localP * 0.18,
              pz + dirZ * travel
            );
            port.shellMesh.scale.setScalar(isBowPort ? 1.45 : 1.0);
          }
        }

        muzzleShockMat.opacity = Math.max(0, (1 - p * 0.92) * 0.88);
        muzzleHaloMat.opacity = Math.max(0, (1 - p * 0.85) * 0.86);

        if (p >= 1) {
          salvo.active = false;
          broadsideVfxGroup.visible = false;
          oceanBlastRing.visible = false;
        }
      }

      // Gentle buoyant ship bobbing + pitch/roll + broadside recoil
      const waveBobY = Math.sin(t * 1.55) * 0.055 + recoilHeaveY;
      shipAnchor.position.y = waveBobY;
      shipAnchor.rotation.z =
        Math.sin(t * 1.2) * 0.026 + (hullLengthAxisIsZ ? recoilRoll : recoilRoll * 0.35);
      shipAnchor.rotation.x =
        Math.cos(t * 1.05) * 0.018 + (hullLengthAxisIsZ ? recoilRoll * 0.3 : recoilRoll);

      // Glowing White Sea-Foam Hull Wake Ring hugging the ship's waterline
      const hullFoamBreath = 1 + Math.sin(t * 2.2) * 0.045 + (salvo.active ? 0.08 : 0);
      hullFoamGroup.position.y = waveBobY * 0.35 + 0.004;
      innerHullFoamRing.scale.set(
        wakeRadiusX * hullFoamBreath,
        1,
        wakeRadiusZ * hullFoamBreath
      );
      outerHullFoamRing.scale.set(
        wakeRadiusX * (hullFoamBreath * 1.08),
        1,
        wakeRadiusZ * (hullFoamBreath * 1.08)
      );
      innerHullFoamMat.opacity = 0.58 + Math.sin(t * 2.6) * 0.12;
      outerHullFoamMat.opacity = 0.36 + Math.cos(t * 2.1) * 0.09;

      // Outer cove sea foam breathing
      foamRings.forEach((ring, idx) => {
        const pulse = 1 + Math.sin(t * 1.7 - idx * 0.9) * 0.055;
        ring.scale.set(
          pulse * (hullLengthAxisIsZ ? 0.82 : 1.05),
          1,
          pulse * (hullLengthAxisIsZ ? 1.12 : 0.76)
        );
      });

      // Lv.5+ Elemental wake ripples
      wakeAuraRings.forEach((wRing, idx) => {
        const s = 1 + ((t * 0.42 + idx * 0.5) % 1) * 0.34;
        wRing.scale.set(
          s * (hullLengthAxisIsZ ? 0.84 : 1),
          1,
          s * (hullLengthAxisIsZ ? 1.12 : 0.78)
        );
        const mat = wRing.material as THREE.MeshBasicMaterial;
        mat.opacity =
          (1 - ((t * 0.42 + idx * 0.5) % 1)) * (currentLevel >= 10 ? 0.55 : 0.38);
      });

      // Lv.10 Yonko/Pirate King crest halo rotation
      if (flagshipCrestHalo) {
        flagshipCrestHalo.children[0].rotation.z = t * 0.28;
        flagshipCrestHalo.children[1].rotation.z = -t * 0.42;
      }
      if (maxLevelSparkles) {
        maxLevelSparkles.rotation.y = t * 0.32;
      }

      // Smooth 360° camera orbit
      const orb = orbitRef.current;
      if (!orb.dragging && autoRotateRef.current) {
        orb.yaw += 0.0035;
      }
      const clampedPitch = Math.max(0.08, Math.min(0.78, orb.pitch));
      const dist = Math.max(4.6, Math.min(11.5, orb.distance)) * phoneStage;
      const horiz = Math.cos(clampedPitch) * dist;

      camera.position.set(
        Math.sin(orb.yaw) * horiz + camShakeX,
        Math.sin(clampedPitch) * dist + 0.85 + camShakeY,
        Math.cos(orb.yaw) * horiz
      );
      camera.lookAt(0, 0.92, 0);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      if (shipMixer) {
        shipMixer.stopAllAction();
      }
      dracoLoader.dispose();
      fallbackDraco?.dispose();
      disposeObject3DTree(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [open, selectedShip, currentLevel]);

  // ==================== SHIP DOCK ACTIONS (LIVEOPS + REST FALLBACK) ====================
  const handleUnlockShip = async (currency: 'GOLD' | 'DIAMONDS') => {
    if (busyAction) return;
    const needed =
      currency === 'GOLD' ? selectedShip.unlockGold : selectedShip.unlockDiamonds;
    const balance = currency === 'GOLD' ? playerGold : playerDiamonds;
    if (balance < needed) {
      showFeedback(
        currency === 'GOLD'
          ? isEn
            ? `Not enough ${needed.toLocaleString('en-US')} Gold to build ${selectedShip.name}!`
            : `Chưa đủ ${needed.toLocaleString('en-US')} Vàng để đóng chiến hạm ${selectedShip.name}!`
          : isEn
            ? `Not enough ${needed.toLocaleString('en-US')} Gems to instant-unlock ${selectedShip.name}!`
            : `Chưa đủ ${needed.toLocaleString('en-US')} Kim Cương để mở ngay ${selectedShip.name}!`,
        true
      );
      return;
    }

    setBusyAction('UNLOCK');
    try {
      const bridge = liveOpsClient as unknown as ShipLiveOpsBridge;
      if (typeof bridge.unlockShip === 'function') {
        await bridge.unlockShip(selectedShipId, currency);
      } else {
        const res = await fetch('/api/ships/unlock', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ shipId: selectedShipId, currency }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(
            (payload.error && getLocalizedServerNotice(payload.error, lang)) ||
              (isEn ? 'Unable to build this warship right now.' : 'Không thể đóng chiến hạm lúc này.')
          );
        }
        await bridge.bootstrapSession?.();
      }
      setOptimisticOwned((prev) => {
        const base = prev ?? ownedShips;
        return base.includes(selectedShipId) ? base : [...base, selectedShipId];
      });
      triggerUpgradeCelebration();
      showFeedback(
        isEn
          ? `Successfully launched warship ${selectedShip.name}!`
          : `Đã hạ thủy thành công chiến hạm ${selectedShip.name}!`,
        false
      );
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to unlock warship right now.'
            : 'Không thể mở khóa chiến hạm lúc này.',
        true
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleEquipShip = async () => {
    if (busyAction || !isOwned || isEquipped) return;
    setBusyAction('EQUIP');
    try {
      const bridge = liveOpsClient as unknown as ShipLiveOpsBridge;
      if (typeof bridge.equipShip === 'function') {
        await bridge.equipShip(selectedShipId);
      } else {
        const res = await fetch('/api/ships/equip', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ shipId: selectedShipId }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          throw new Error(
            (payload.error && getLocalizedServerNotice(payload.error, lang)) ||
              (isEn ? 'Unable to switch Flagship right now.' : 'Không thể đổi Kỳ Hạm lúc này.')
          );
        }
        await bridge.bootstrapSession?.();
      }
      setOptimisticEquipped(selectedShipId);
      showFeedback(
        isEn
          ? `Selected ${selectedShip.name} (Lv.${currentLevel}) as Active Flagship!`
          : `Đã chọn ${selectedShip.name} (Lv.${currentLevel}) làm Kỳ Hạm Xuất Chiến!`,
        false
      );
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to select Flagship right now.'
            : 'Không thể chọn Kỳ Hạm lúc này.',
        true
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpgradeShip = async () => {
    if (busyAction || !isOwned || isMaxLevel || !upgradeCost) return;
    if (!canAffordUpgrade) {
      showFeedback(
        upgradeCost.diamonds > 0
          ? isEn
            ? `Need ${upgradeCost.gold.toLocaleString('en-US')} Gold & ${upgradeCost.diamonds.toLocaleString('en-US')} Gems to upgrade to Lv.${nextLevel}!`
            : `Cần ${upgradeCost.gold.toLocaleString('en-US')} Vàng & ${upgradeCost.diamonds.toLocaleString('en-US')} Kim Cương để cường hóa lên Lv.${nextLevel}!`
          : isEn
            ? `Need ${upgradeCost.gold.toLocaleString('en-US')} Gold to upgrade warship to Lv.${nextLevel}!`
            : `Cần ${upgradeCost.gold.toLocaleString('en-US')} Vàng để cường hóa chiến hạm lên Lv.${nextLevel}!`,
        true
      );
      return;
    }

    setBusyAction('UPGRADE');
    try {
      const bridge = liveOpsClient as unknown as ShipLiveOpsBridge;
      let targetNewLevel = nextLevel;
      if (typeof bridge.upgradeShip === 'function') {
        const res = await bridge.upgradeShip(selectedShipId);
        if (typeof res?.newLevel === 'number') {
          targetNewLevel = clampShipLevel(res.newLevel);
        }
      } else {
        const res = await fetch('/api/ships/upgrade', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ shipId: selectedShipId }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          newLevel?: number;
        };
        if (!res.ok) {
          throw new Error(
            (payload.error && getLocalizedServerNotice(payload.error, lang)) ||
              (isEn ? 'Unable to upgrade warship right now.' : 'Không thể cường hóa chiến hạm lúc này.')
          );
        }
        if (typeof payload.newLevel === 'number') {
          targetNewLevel = clampShipLevel(payload.newLevel);
        }
        await bridge.bootstrapSession?.();
      }

      setOptimisticLevels((prev) => ({
        ...(prev ?? {}),
        [selectedShipId]: targetNewLevel,
      }));
      triggerUpgradeCelebration();
      showFeedback(
        targetNewLevel >= MAX_SHIP_LEVEL
          ? isEn
            ? `Supreme! ${selectedShip.name} reached MAX LEVEL Lv.10 — Admiral / Emperor Aura unlocked!`
            : `Tuyệt đỉnh! ${selectedShip.name} đã đạt CẤP TỐI ĐA Lv.10 — khai mở Hào Quang Đô Đốc / Tứ Hoàng!`
          : isEn
            ? `Upgrade successful! ${selectedShip.name} advanced to Lv.${targetNewLevel}/10!`
            : `Cường hóa thành công! ${selectedShip.name} thăng lên Cấp Lv.${targetNewLevel}/10!`,
        false
      );
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to upgrade warship right now.'
            : 'Không thể cường hóa chiến hạm lúc này.',
        true
      );
    } finally {
      setBusyAction(null);
    }
  };

  const adjustZoom = (delta: number) => {
    orbitRef.current.distance = Math.max(
      4.6,
      Math.min(11.5, orbitRef.current.distance + delta)
    );
  };

  const resetCamera = () => {
    orbitRef.current.yaw = -0.58;
    orbitRef.current.pitch = 0.24;
    orbitRef.current.distance = 7.4;
    setAutoRotate(true);
  };

  const handleTestBroadsideSalvo = () => {
    const camSideSign = Math.sin(orbitRef.current.yaw) >= 0 ? 1 : -1;
    broadsideSalvoRef.current.active = true;
    broadsideSalvoRef.current.elapsed = 0;
    broadsideSalvoRef.current.duration = 1.28;
    broadsideSalvoRef.current.sideSign = camSideSign;

    const selectedShipName = getLocalizedShipName(selectedShip.id, selectedShip.name, lang);
    const cannon = selectedShip.activeCannon;
    const cannonLoc = getShipLocalizedText(selectedShip, isEn);
    const scale = currentBonuses.cannonLevelScale;
    const totalBlastPct = (cannon.directDamageMaxHpPct + cannon.dotTotalMaxHpPct) * scale;
    const damageLabel = isEn
      ? `💥 ${cannon.salvoCount}-Shell Salvo · -${formatPct(totalBlastPct)} Enemy Max HP!`
      : `💥 Loạt ${cannon.salvoCount} Đại Pháo · Công Phá -${formatPct(totalBlastPct)} HP Địch!`;

    const buffParts: string[] = [];
    if (cannon.atkBuffPct > 0) {
      buffParts.push(`+${formatPct(cannon.atkBuffPct * scale)} ATK`);
    }
    if (cannon.armorBuffPct > 0) {
      buffParts.push(
        isEn
          ? `+${formatPct(cannon.armorBuffPct * scale)} Armor`
          : `+${formatPct(cannon.armorBuffPct * scale)} Giáp`
      );
    }
    if (cannon.healMaxHpPct > 0) {
      buffParts.push(
        isEn
          ? `+${formatPct(cannon.healMaxHpPct * scale)} Heal`
          : `+${formatPct(cannon.healMaxHpPct * scale)} Hồi HP`
      );
    }
    if (cannon.bonusFighterRage > 0) {
      buffParts.push(
        `+${Math.round(cannon.bonusFighterRage * scale)} ${isEn ? 'Rage' : 'Nộ'}`
      );
    }

    setBroadsideBanner({
      id: Date.now(),
      cannonName: cannonLoc.cannonName,
      damageLabel,
      buffLabel: buffParts.join(' · '),
    });
    void selectedShipName;

    if (broadsideBannerTimerRef.current !== null) {
      window.clearTimeout(broadsideBannerTimerRef.current);
    }
    broadsideBannerTimerRef.current = window.setTimeout(() => {
      setBroadsideBanner(null);
      broadsideBannerTimerRef.current = null;
    }, 2200);
  };

  const handlePreviewCannonVideo = () => {
    const cannon = selectedShip.activeCannon;
    setPreviewBarrageBanner({
      id: Date.now(),
      side: 'p1',
      shipId: selectedShip.id,
      shipName: selectedShip.name,
      level: currentLevel,
      cannonName: cannon.cannonName,
      roleBadgeVi: cannon.roleBadgeVi,
      accentHex: selectedShip.accentHex,
      secondaryHex: selectedShip.secondaryHex,
      expiresAt: performance.now() + 4000,
    });
  };

  if (!open) return null;

  const tierStyle = TIER_BADGE_STYLES[selectedShip.tier] ?? TIER_BADGE_STYLES.S;
  const powerDelta = Math.max(
    0,
    nextBonuses.combatPowerScore - currentBonuses.combatPowerScore
  );
  const activeCannon = selectedShip.activeCannon;
  const { Icon: CannonArchetypeIcon } = resolveCannonArchetypeVisual(activeCannon.archetype, isEn);
  const cannonPills = buildScaledCannonPills(
    activeCannon,
    currentBonuses.cannonLevelScale,
    nextBonuses.cannonLevelScale,
    !isMaxLevel,
    isEn
  );

  const subsystems = [
    {
      id: 'hull_adam',
      title: isEn ? 'Treasure Tree Adam Hull' : 'Thân Vỏ Gỗ Bảo Thụ Adam',
      tag: '+HP% & +DEF%',
      icon: Shield,
      accent: '#38bdf8',
      currentText: isEn
        ? `+${formatPct(curExact.hpPct)} HP · +${formatPct(curExact.defPct)} DEF`
        : `+${formatPct(curExact.hpPct)} Máu · +${formatPct(curExact.defPct)} Thủ`,
      nextText: isEn
        ? `+${formatPct(nextExact.hpPct)} HP · +${formatPct(nextExact.defPct)} DEF`
        : `+${formatPct(nextExact.hpPct)} Máu · +${formatPct(nextExact.defPct)} Thủ`,
      deltaText: `+${formatPct(nextExact.hpPct - curExact.hpPct)} HP / +${formatPct(nextExact.defPct - curExact.defPct)} DEF`,
    },
    {
      id: 'cannons_gaon',
      title: isEn ? 'Warship Cannon Array' : 'Hệ Thống Đại Pháo Chiến Hạm',
      tag: isEn ? '+ATK% & +ULT%' : '+ATK% & +Chiêu Cuối%',
      icon: Flame,
      accent: '#f97316',
      currentText: isEn
        ? `+${formatPct(curExact.atkPct)} ATK · +${formatPct(curExact.ultDmgPct)} ULT DMG`
        : `+${formatPct(curExact.atkPct)} Công · +${formatPct(curExact.ultDmgPct)} Chiêu Cuối`,
      nextText: isEn
        ? `+${formatPct(nextExact.atkPct)} ATK · +${formatPct(nextExact.ultDmgPct)} ULT DMG`
        : `+${formatPct(nextExact.atkPct)} Công · +${formatPct(nextExact.ultDmgPct)} Chiêu Cuối`,
      deltaText: `+${formatPct(nextExact.atkPct - curExact.atkPct)} ATK / +${formatPct(nextExact.ultDmgPct - curExact.ultDmgPct)} ULT`,
    },
    {
      id: 'sails_gale',
      title: isEn ? 'Grand Line Gale Sails' : 'Cánh Buồm Gió Lốc Đại Hải Trình',
      tag: isEn ? '+Move SPD%' : '+Tốc Chạy%',
      icon: Wind,
      accent: '#34d399',
      currentText: isEn
        ? `+${formatPct(curExact.speedPct)} Mobility SPD`
        : `+${formatPct(curExact.speedPct)} Tốc Độ Cơ Động`,
      nextText: isEn
        ? `+${formatPct(nextExact.speedPct)} Mobility SPD`
        : `+${formatPct(nextExact.speedPct)} Tốc Độ Cơ Động`,
      deltaText: `+${formatPct(Math.max(0, nextExact.speedPct - curExact.speedPct))} ${isEn ? 'SPD' : 'Tốc Chạy'}`,
    },
    {
      id: 'engine_coup',
      title: isEn ? 'Voyage Energy Engine' : 'Động Cơ Năng Lượng Xuất Hải',
      tag: isEn ? '+Starting Rage' : '+Nộ Khởi Đầu',
      icon: Gauge,
      accent: '#fbbf24',
      currentText: isEn
        ? `+${curExact.startingRage} Starting Round Rage`
        : `+${curExact.startingRage} Điểm Nộ Đầu Hiệp`,
      nextText: isEn
        ? `+${nextExact.startingRage} Starting Round Rage`
        : `+${nextExact.startingRage} Điểm Nộ Đầu Hiệp`,
      deltaText: `+${Math.max(0, nextExact.startingRage - curExact.startingRage)} ${isEn ? 'Rage' : 'Nộ'}`,
    },
  ] as const;

  const selectedShipDisplayName = getLocalizedShipName(selectedShip.id, selectedShip.name, lang);
  const selectedShipLoc = getShipLocalizedText(selectedShip, isEn);

  const synergyHeroNames = selectedShip.synergyFighters
    .slice(0, 4)
    .map((fid) => (FIGHTER_CATALOG[fid] ? getShortFighterName(fid, lang) : fid))
    .filter((name, i, all) => all.indexOf(name) === i)
    .join(' · ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? '3D Shipyard & Pirate Fleet Hangar' : 'Xưởng Đóng Thuyền & Hạm Đội Hải Tặc 3D'}
      data-testid="ship-dock-modal"
      className="sea-fleet fixed inset-0 z-[125] pointer-events-auto flex flex-col bg-[#040814]/98 text-slate-100 select-none overflow-hidden"
    >
      {/* Top Naval Dockyard Command Bar */}
      <header className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-3 px-3 sm:px-6 py-2 sm:py-3 lp:py-1.5 bg-gradient-to-r from-[#060d1f] via-[#0c1833] to-[#060d1f] border-b border-amber-400/35 shadow-[0_8px_30px_rgba(0,0,0,0.65)]">
        <div className="order-1 flex flex-1 items-center gap-3 min-w-0">
          <div className="h-10 w-10 lp:h-8 lp:w-8 rounded-xl border border-amber-300/60 bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-stone-950 flex items-center justify-center shadow-[0_0_18px_rgba(251,191,36,0.35)] shrink-0">
            <Anchor className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="tall:hidden lp:hidden text-[10px] font-black uppercase tracking-widest text-amber-300">
                {isEn ? 'WATER 7 × TREASURE TREE ADAM · FLEET HANGAR' : 'WATER 7 × BẢO THỤ ADAM · FLEET HANGAR'}
              </span>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                {isEn
                  ? `Owned ${ownedShips.length}/${ALL_SHIP_IDS.length} Warships`
                  : `Sở hữu ${ownedShips.length}/${ALL_SHIP_IDS.length} Chiến Hạm`}
              </span>
            </div>
            <h1 className="font-display text-base sm:text-2xl lp:text-base font-black tracking-wide text-white max-sm:line-clamp-2 sm:line-clamp-1">
              <span className="tall:hidden">
                {isEn ? '3D SHIPYARD & PIRATE FLEET HANGAR' : 'XƯỞNG ĐÓNG THUYỀN & HẠM ĐỘI HẢI TẶC 3D'}
              </span>
              <span className="hidden tall:inline">{isEn ? '3D SHIPYARD' : 'XƯỞNG THUYỀN 3D'}</span>
            </h1>
          </div>
        </div>

        {/* Wallet Balances & Close */}
        <div className="order-3 sm:order-2 max-sm:w-full flex flex-wrap items-center gap-2 max-w-full sm:shrink-0">
          <CurrencyBadge amount={playerGold} currency="GOLD" size="sm" />
          <button
            type="button"
            onClick={onOpenTopUp}
            title={isEn ? 'Top Up Gems' : 'Nạp thêm Kim Cương'}
            className={onOpenTopUp ? 'cursor-pointer' : 'cursor-default'}
          >
            <CurrencyBadge
              amount={playerDiamonds}
              currency="DIAMONDS"
              size="sm"
              showPlus={Boolean(onOpenTopUp)}
            />
          </button>
        </div>

        <button
          type="button"
          data-testid="ship-dock-close-btn"
          onClick={onClose}
          aria-label={isEn ? 'Close Dock' : 'Đóng Xưởng'}
          className="order-2 sm:order-3 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-700 bg-[#0b1326] hover:border-amber-400 hover:text-amber-200 max-sm:h-10 max-sm:w-10 sm:px-3.5 py-2 text-xs font-black text-slate-200 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4 shrink-0" />
          <span className="max-sm:hidden">{isEn ? 'Close Dock' : 'Đóng Xưởng'}</span>
        </button>
      </header>

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[140] pointer-events-auto max-w-[92vw]">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-bold shadow-2xl ${
              toast.isError
                ? 'border-rose-400/75 bg-[#260e1b]/95 text-rose-100'
                : 'border-emerald-400/75 bg-[#092424]/95 text-emerald-100'
            }`}
          >
            {toast.isError ? (
              <Shield className="w-4 h-4 text-rose-300 shrink-0" />
            ) : (
              <Anchor className="w-4 h-4 text-emerald-300 shrink-0" />
            )}
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={isEn ? 'Close notification' : 'Đóng thông báo'}
              className="rounded p-0.5 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main 3-Column Naval Theater Workspace */}
      {/* Below 1024 px the page scrolls as a whole (ship strip, 3D stage, details); a phone held sideways keeps three
          columns that scroll on their own. The columns must not carry a plain min-h-0: the rows would be squeezed
          and the cards would lie over the stage. */}
      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lp:max-lg:overflow-hidden px-3 sm:px-6 py-3 sm:py-4 lp:max-lg:py-2 grid grid-cols-1 tall:content-start tall:auto-rows-max lp:max-lg:grid-cols-[148px_minmax(0,1fr)_minmax(0,1fr)] lp:max-lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-12 gap-3 sm:gap-4 lp:max-lg:gap-2.5">
        {/* ==================== LEFT COLUMN (3 COLS): 8 CANON SHIPS WEAKEST -> STRONGEST ==================== */}
        <aside
          aria-label={isEn ? 'List of 8 canon warships from weakest to strongest' : 'Danh sách 8 chiến hạm nguyên tác từ yếu đến mạnh'}
          className="lg:col-span-3 min-w-0 lg:min-h-0 lp:min-h-0 flex flex-col rounded-2xl border border-amber-400/25 bg-[#081022]/95 p-2.5 lg:p-3 lp:max-lg:p-1.5 shadow-xl lg:overflow-hidden lp:overflow-hidden"
        >
          <div className="lp:max-lg:hidden flex items-center justify-between gap-2 px-1 pb-2 lg:pb-2.5 border-b border-slate-800 shrink-0">
            <span className="font-display text-sm font-black uppercase tracking-wide text-amber-200 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{isEn ? 'Fleet Ladder (8)' : 'Thang Cấp Hạm Đội (8)'}</span>
            </span>
            <span className="font-mono-num text-[10px] font-bold text-amber-300/90 bg-amber-400/10 border border-amber-400/30 rounded px-1.5 py-0.5 shrink-0">
              #1 S → #8 SSS+
            </span>
          </div>

          <div className="mt-2 lg:mt-2.5 lp:max-lg:mt-0 tall:flex tall:gap-2 tall:overflow-x-auto tall:pb-1 no-scrollbar lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:space-y-2 lg:pr-1 lp:max-lg:flex-1 lp:max-lg:min-h-0 lp:max-lg:overflow-y-auto lp:max-lg:space-y-1.5">
            {SHIPS_WEAKEST_TO_STRONGEST.map((ship) => {
              const shipId = ship.id;
              const shipOwned = Boolean(
                ship.isStarterFree || ownedShips.includes(shipId)
              );
              const shipEquipped = equippedShipId === shipId;
              const shipLv = clampShipLevel(shipLevels[shipId] ?? 1);
              const isSelected = selectedShipId === shipId;
              const hasSynergy = ship.synergyFighters.includes(effectiveFighterId);
              const tMeta = TIER_BADGE_STYLES[ship.tier] ?? TIER_BADGE_STYLES.S;
              const shipDisplayName = getLocalizedShipName(ship.id, ship.name, lang);
              const shipLoc = getShipLocalizedText(ship, isEn);

              return (
                <button
                  key={shipId}
                  type="button"
                  data-testid={`ship-fleet-card-${shipId}`}
                  title={`${shipDisplayName} — ${shipLoc.subtitle} (${shipLoc.roleBadge})`}
                  onClick={() => setSelectedShipId(shipId)}
                  className={`group w-full tall:w-[184px] tall:shrink-0 rounded-xl border overflow-hidden text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-amber-300 bg-[#101c38] ring-2 ring-amber-300/55 shadow-[0_8px_24px_rgba(251,191,36,0.22)]'
                      : shipEquipped
                        ? 'border-emerald-400/65 bg-[#0b1b2b] hover:border-emerald-300'
                        : 'border-slate-800 bg-[#0a1224] hover:border-amber-400/60'
                  }`}
                >
                  {/* Full-Bleed Ship Artwork Header */}
                  <div className="relative h-24 max-lg:h-[84px] w-full overflow-hidden bg-slate-950">
                    <div
                      className="absolute inset-0 flex items-center justify-center"
                      style={{
                        backgroundColor: `${ship.accentHex}1f`,
                        color: ship.accentHex,
                      }}
                    >
                      <NavalShipHelmIcon className="w-7 h-7 opacity-45" />
                    </div>
                    <img
                      src={resolveShipArtworkPath(ship as ShipCatalogEntry & { imagePath?: string })}
                      alt={shipDisplayName}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050a16] via-[#050a16]/25 to-black/40" />

                    {/* Top Row: #Rank + Tier | Lv + Status */}
                    <div className="absolute inset-x-2 top-1.5 flex items-center justify-between gap-1">
                      <div className="inline-flex items-center gap-1 min-w-0">
                        <span className="rounded bg-slate-950/92 border border-amber-400/65 px-1.5 py-0.5 font-mono-num text-[9.5px] font-black text-amber-200 leading-none shadow">
                          #{ship.powerRankOrder}
                        </span>
                        <span
                          className={`lp:max-lg:hidden rounded border px-1.5 py-0.5 font-mono-num text-[9.5px] font-black leading-none bg-[#070b15]/92 ${tMeta.badgeClass}`}
                        >
                          {ship.tier}
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1 shrink-0">
                        {shipEquipped ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[8.5px] font-black text-slate-950 shadow">
                            <Anchor className="w-2.5 h-2.5" />
                            <span>{isEn ? 'ACTIVE' : 'XUẤT HẢI'}</span>
                          </span>
                        ) : shipOwned ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/85 px-1.5 py-0.5 text-[8.5px] font-black text-slate-950 shadow">
                            <Check className="w-2.5 h-2.5" />
                            <span>{isEn ? 'OWNED' : 'SỞ HỮU'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 rounded bg-slate-950/92 border border-slate-700 px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-amber-200">
                            <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                            <GoldBerryCoinIcon size={11} />
                            <span>{(ship.unlockGold / 1000).toFixed(0)}K</span>
                            <SeaPrismDiamondIcon size={11} />
                            <span>{ship.unlockDiamonds}</span>
                          </span>
                        )}
                        <span
                          className={`font-mono-num px-1.5 py-0.5 rounded border text-[9.5px] leading-none lp:max-lg:hidden ${shipOwned ? '' : 'max-lg:hidden'} ${
                            shipLv >= MAX_SHIP_LEVEL
                              ? 'border-amber-300/80 bg-amber-400/90 text-stone-950 font-black'
                              : 'border-slate-600/80 bg-slate-950/90 text-cyan-200 font-bold'
                          }`}
                        >
                          Lv.{shipLv}
                        </span>
                      </div>
                    </div>

                    {/* Bottom Overlay: Bold Ship Name + Short Cannon Role Tag */}
                    <div className="absolute inset-x-2 bottom-1.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-sm font-black text-white truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                          {shipDisplayName}
                        </span>
                        {hasSynergy && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-300/75 bg-amber-400/90 px-1.5 py-0.5 text-[8.5px] font-black text-stone-950 shrink-0 shadow">
                            <Zap className="w-2.5 h-2.5 shrink-0" />
                            <span className="lp:max-lg:hidden">+12%</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[9.5px] font-black text-amber-200/95 truncate drop-shadow">
                        <Crosshair className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                        <span className="truncate">{shipLoc.roleBadge}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* ==================== CENTER COLUMN (5 COLS): INTERACTIVE 3D OCEAN DOCK ==================== */}
        <section
          aria-label={isEn ? '3D warship model in Grand Line bay' : 'Mô hình chiến hạm 3D trên vịnh Đại Hải Trình'}
          className="lg:col-span-5 min-h-[400px] md:min-h-[480px] lg:min-h-0 lp:min-h-0 min-w-0 relative overflow-hidden rounded-2xl border flex flex-col justify-between shadow-[0_20px_54px_rgba(0,0,0,0.75)]"
          style={{
            borderColor: `${selectedShip.accentHex}70`,
            background: `radial-gradient(circle at 50% 28%, ${selectedShip.accentHex}2a 0%, #07162c 48%, #040b18 100%)`,
          }}
        >
          {/* Celebratory Upgrade Flash Overlay */}
          {levelUpFlash && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-amber-400/35 via-yellow-200/20 to-transparent animate-pulse"
            />
          )}

          {/* Dark fade under the names, so that they can be read in front of a white sail */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-44 lp:max-lg:h-28 bg-gradient-to-b from-[#030712]/90 via-[#030712]/55 to-transparent"
          />

          {/* Top Floating Ship Crest & Upgrade Aura Tier Status */}
          <div className="relative z-10 pointer-events-none flex flex-wrap items-start justify-between gap-1.5 sm:gap-2 p-3 sm:p-4 lp:max-lg:p-2.5">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="max-sm:hidden lp:max-lg:hidden relative h-12 w-16 rounded-xl border-2 overflow-hidden shrink-0 shadow-[0_8px_22px_rgba(0,0,0,0.7)] flex items-center justify-center"
                style={{
                  borderColor: `${selectedShip.accentHex}99`,
                  backgroundColor: `${selectedShip.accentHex}22`,
                  color: selectedShip.accentHex,
                }}
              >
                <NavalShipHelmIcon className="w-5 h-5 opacity-80" />
                <img
                  src={resolveShipArtworkPath(selectedShip as ShipCatalogEntry & { imagePath?: string })}
                  alt={selectedShipDisplayName}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
              <div className="space-y-1 lp:max-lg:space-y-0 min-w-0">
                <div className="lp:max-lg:hidden inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#040916]/85 px-2.5 py-0.5 text-[10px] font-black text-amber-200">
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  <span>{selectedShipLoc.crewOrigin}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl lp:max-lg:text-xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                  {selectedShipDisplayName}
                </h2>
                <p className="text-xs font-semibold text-sky-200/90 drop-shadow">
                  {selectedShipLoc.subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5 max-sm:w-full max-sm:flex-row max-sm:flex-wrap max-sm:items-center lp:max-lg:w-full lp:max-lg:items-start">
              <span
                className={`rounded-lg border px-2.5 py-1 max-sm:py-0.5 lp:max-lg:py-0.5 font-mono-num text-xs max-sm:text-[11px] lp:max-lg:text-[11px] font-black ${tierStyle.badgeClass}`}
                style={{ backgroundColor: 'rgba(6, 16, 34, 0.88)' }}
              >
                {isEn
                  ? `Rank #${selectedShip.powerRankOrder}/8 · Tier ${selectedShip.tier} · Lv.${currentLevel}/${MAX_SHIP_LEVEL}`
                  : `Bậc #${selectedShip.powerRankOrder}/8 · Hạng ${selectedShip.tier} · Lv.${currentLevel}/${MAX_SHIP_LEVEL}`}
              </span>

              {currentLevel >= MAX_SHIP_LEVEL ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-gradient-to-r from-amber-500/35 via-rose-500/30 to-amber-500/35 px-2.5 py-0.5 text-[10px] font-black text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.45)]">
                  <Crown className="w-3 h-3 text-amber-300" />
                  <span>{isEn ? 'EMPEROR FLAGSHIP AURA (MAX)' : 'HÀO QUANG KỲ HẠM TỨ HOÀNG (MAX)'}</span>
                </span>
              ) : currentLevel >= 5 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/65 bg-cyan-500/20 px-2.5 py-0.5 text-[10px] font-black text-cyan-100">
                  <Sparkles className="w-3 h-3 text-cyan-300" />
                  <span>{isEn ? 'LV.5+ ELEMENTAL WAVES UNLOCKED' : 'SÓNG NGUYÊN TỐ CẤP 5+ ĐÃ MỞ'}</span>
                </span>
              ) : (
                <span className="lp:max-lg:hidden rounded-full border border-slate-700/80 bg-black/75 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
                  {isEn
                    ? 'Lv.5 unlocks Aura Waves · Lv.10 unlocks Conqueror Seal'
                    : 'Đạt Lv.5 mở Sóng Hào Quang · Lv.10 mở Ấn Bá Vương'}
                </span>
              )}
            </div>
          </div>

          {/* Interactive Three.js Canvas Mount (Mouse Drag 360° + Wheel Zoom) */}
          <div
            ref={canvasHostRef}
            data-testid="ship-dock-3d-canvas-host"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              orbitRef.current.dragging = true;
              orbitRef.current.lastX = e.clientX;
              orbitRef.current.lastY = e.clientY;
            }}
            onPointerMove={(e) => {
              if (!orbitRef.current.dragging) return;
              const dx = e.clientX - orbitRef.current.lastX;
              const dy = e.clientY - orbitRef.current.lastY;
              orbitRef.current.lastX = e.clientX;
              orbitRef.current.lastY = e.clientY;
              orbitRef.current.yaw -= dx * 0.0085;
              orbitRef.current.pitch = Math.max(
                0.08,
                Math.min(0.78, orbitRef.current.pitch + dy * 0.006)
              );
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              orbitRef.current.dragging = false;
            }}
            onPointerCancel={() => {
              orbitRef.current.dragging = false;
            }}
            onWheel={(e) => {
              adjustZoom(e.deltaY * 0.004);
            }}
            className="absolute inset-0 z-0 touch-pan-y cursor-grab active:cursor-grabbing"
          />

          {/* Floating 3D Broadside Cannon Salvo Damage Banner */}
          {broadsideBanner && (
            <div
              key={broadsideBanner.id}
              data-testid="ship-broadside-damage-banner"
              className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-md rounded-2xl border-2 border-amber-300/90 bg-gradient-to-r from-[#2b0c18]/95 via-[#1b1332]/95 to-[#0b1830]/95 px-4 py-2.5 text-center shadow-[0_12px_36px_rgba(0,0,0,0.85),0_0_26px_rgba(251,191,36,0.45)]"
            >
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                ⚓ {broadsideBanner.cannonName}
              </div>
              <div className="mt-0.5 font-display text-sm sm:text-base font-black text-white">
                {broadsideBanner.damageLabel}
              </div>
              {broadsideBanner.buffLabel && (
                <div className="mt-0.5 font-mono-num text-[11px] font-extrabold text-emerald-300">
                  {broadsideBanner.buffLabel}
                </div>
              )}
            </div>
          )}

          {/* Crisp Ship Artwork Backdrop Pill while 3D .GLB streams in */}
          {modelStatus !== 'GLB_READY' && (
            <div className="relative z-10 pointer-events-none mx-auto my-auto flex flex-col items-center gap-2 px-4">
              <div
                data-testid="ship-dock-artwork-fallback-pill"
                className="inline-flex items-center gap-2.5 rounded-2xl border bg-[#061022]/95 px-3 py-2 shadow-2xl"
                style={{ borderColor: `${selectedShip.accentHex}75` }}
              >
                <div
                  className="relative h-12 w-16 rounded-xl border overflow-hidden shrink-0 flex items-center justify-center"
                  style={{
                    borderColor: `${selectedShip.accentHex}88`,
                    backgroundColor: `${selectedShip.accentHex}22`,
                    color: selectedShip.accentHex,
                  }}
                >
                  <NavalShipHelmIcon className="w-5 h-5" />
                  <img
                    src={resolveShipArtworkPath(selectedShip as ShipCatalogEntry & { imagePath?: string })}
                    alt={selectedShipDisplayName}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                </div>
                <div className="text-left">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                    {isEn
                      ? `Syncing 3D Model ${selectedShipDisplayName}`
                      : `Đang đồng bộ mô hình 3D ${selectedShipDisplayName}`}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-200">
                    {isEn
                      ? 'Flagship Crest · Drag to Rotate 360°'
                      : 'Ảnh họa tiết kỳ hạm · Kéo để xoay 360°'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Interactive Camera Controls & Model Stream Badge */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-3 lp:max-lg:p-2 bg-gradient-to-t from-[#030712]/90 via-[#030712]/45 to-transparent">
            <div className="max-sm:hidden lp:max-lg:hidden flex items-center gap-2 text-[11px] font-semibold text-slate-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  modelStatus === 'GLB_READY' ? 'bg-emerald-400' : 'bg-amber-300 animate-pulse'
                }`}
              />
              <span>
                {modelStatus === 'GLB_READY'
                  ? isEn
                    ? '3D Warship Model · Drag to Rotate 360°'
                    : 'Mô hình 3D Chiến Hạm · Kéo để xoay 360°'
                  : isEn
                    ? 'Instant 3D Warship Hull · Drag to Rotate 360°'
                    : 'Khung Chiến Hạm 3D Tức Thời · Kéo để xoay 360°'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="ship-test-broadside-btn"
                onClick={handleTestBroadsideSalvo}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/85 bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 hover:brightness-110 px-3 py-1.5 text-[11px] font-black text-white shadow-[0_0_18px_rgba(249,115,22,0.45)] transition cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
                <span>
                  {isEn ? 'Test Fire' : 'Thử Khai Hỏa'}
                  <span className="max-sm:hidden lp:max-lg:hidden lg:max-2xl:hidden">{isEn ? ' the 3D Cannons' : ' Đại Pháo 3D'}</span>
                </span>
              </button>
              <button
                type="button"
                data-testid="ship-preview-video-btn"
                onClick={handlePreviewCannonVideo}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/80 bg-gradient-to-r from-sky-700 via-cyan-600 to-indigo-600 hover:brightness-110 px-3 py-1.5 text-[11px] font-black text-white shadow-[0_0_16px_rgba(34,211,238,0.38)] transition cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-cyan-100 shrink-0" />
                <span>
                  {isEn ? 'Firing Video' : 'Xem Video'}
                  <span className="max-sm:hidden lp:max-lg:hidden lg:max-2xl:hidden">{isEn ? '' : ' Khai Hỏa'}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  autoRotate
                    ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                    : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:text-white'
                }`}
              >
                {autoRotate
                  ? isEn
                    ? 'Auto-Rotate 360°'
                    : 'Đang Xoay 360°'
                  : isEn
                    ? 'Auto-Rotate: Off'
                    : 'Tự Xoay: Tắt'}
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(-0.85)}
                aria-label={isEn ? 'Zoom in warship' : 'Phóng to chiến hạm'}
                title={isEn ? 'Zoom In' : 'Phóng to'}
                className="rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-400 p-1.5 text-amber-200 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(0.85)}
                aria-label={isEn ? 'Zoom out warship' : 'Thu nhỏ chiến hạm'}
                title={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                className="rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-400 p-1.5 text-amber-200 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetCamera}
                aria-label={isEn ? 'Reset camera view' : 'Đặt lại góc nhìn'}
                title={isEn ? 'Reset View' : 'Đặt lại góc nhìn'}
                className="rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-400 p-1.5 text-slate-200 hover:text-amber-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* ==================== RIGHT COLUMN (4 COLS): SPECS, 100% RAGE CANNON, 4 SUBSYSTEMS & ACTIONS ==================== */}
        <section
          aria-label={isEn ? 'Specs, 100% rage cannon, and warship upgrades' : 'Thông số kỹ thuật, đại pháo 100% nộ và nâng cấp chiến hạm'}
          className="lg:col-span-4 min-w-0 lg:min-h-0 lp:min-h-0 flex flex-col justify-between gap-3 lp:max-lg:gap-2 rounded-2xl border border-amber-400/30 bg-[#081022]/95 p-3.5 sm:p-4 lp:max-lg:p-2.5 shadow-xl lg:overflow-hidden lp:max-lg:overflow-hidden"
        >
          <div className="flex-1 lg:min-h-0 lp:min-h-0 lg:overflow-y-auto lp:max-lg:overflow-y-auto space-y-3 lg:pr-1">
            {/* Combat Power Score + Lore Card */}
            <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-[#131e3a] via-[#0d162c] to-[#091020] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-300/90">
                    {isEn
                      ? `WARSHIP COMBAT POWER · RANK #${selectedShip.powerRankOrder}/8`
                      : `LỰC CHIẾN CHIẾN HẠM · BẬC #${selectedShip.powerRankOrder}/8`}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-2xl font-black text-amber-300 tabular-nums">
                      {currentBonuses.combatPowerScore.toLocaleString('en-US')}
                    </span>
                    {!isMaxLevel && powerDelta > 0 && (
                      <span className="font-mono-num text-xs font-black text-emerald-300">
                        {isEn
                          ? `(+${powerDelta.toLocaleString('en-US')} at Lv.${nextLevel})`
                          : `(+${powerDelta.toLocaleString('en-US')} ở Lv.${nextLevel})`}
                      </span>
                    )}
                  </div>
                </div>

                {hasSelectedSynergy ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-400/20 px-2.5 py-1 text-[11px] font-black text-amber-200 shrink-0">
                    <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{isEn ? '+12% Synergy' : '+12% Cộng Hưởng'}</span>
                  </span>
                ) : (
                  <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[10px] font-semibold text-slate-300 shrink-0">
                    {isEn ? 'Standard Voyage' : 'Chuẩn Hải Trình'}
                  </span>
                )}
              </div>

              <p
                title={selectedShipLoc.lore}
                className="text-[11px] leading-snug text-slate-300"
              >
                {selectedShipLoc.lore}
              </p>

              <div className="text-[11px] text-sky-200/90 pt-1 border-t border-white/10">
                <span className="font-bold text-amber-200">
                  {isEn ? 'Synergy Heroes (+12%): ' : 'Tướng cộng hưởng (+12%): '}
                </span>
                <span>{synergyHeroNames}</span>
              </div>
            </div>

            {/* FULL-RAGE ACTIVE CANNON SHOWCASE (Kỹ Năng Đại Pháo Khi Đầy 100% Nộ) */}
            <div
              data-testid="ship-active-cannon-panel"
              className="rounded-xl border border-amber-400/50 bg-gradient-to-br from-[#19152c] via-[#101a33] to-[#091224] p-3 space-y-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {isEn ? 'ACTIVE CANNON AT 100% RAGE' : 'KỸ NĂNG ĐẠI PHÁO KHI ĐẦY 100% NỘ'}
                  </span>
                </span>
                <span className="rounded-md border border-amber-300/50 bg-amber-400/15 px-2 py-0.5 font-mono-num text-[10px] font-black text-amber-200">
                  {MAX_SHIP_RAGE}/{MAX_SHIP_RAGE} {isEn ? 'RAGE' : 'NỘ'} · x{currentBonuses.cannonLevelScale.toFixed(2)}
                  {!isMaxLevel ? ` → x${nextBonuses.cannonLevelScale.toFixed(2)}` : ' (MAX)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wide"
                  style={{
                    borderColor: `${selectedShip.accentHex}88`,
                    backgroundColor: `${selectedShip.accentHex}22`,
                    color: '#fef08a',
                  }}
                >
                  <CannonArchetypeIcon className="w-3 h-3 shrink-0" />
                  <span>{selectedShipLoc.roleBadge}</span>
                </span>
                <span className="rounded-md border border-cyan-400/35 bg-cyan-950/45 px-2 py-0.5 font-mono-num text-[10px] font-bold text-cyan-200">
                  {isEn ? 'Auto-Fires' : 'Tự Động Khai Hỏa'}
                </span>
              </div>

              <div>
                <h3 className="font-display text-sm sm:text-base font-black text-white leading-snug">
                  {selectedShipLoc.cannonName}
                </h3>
                <p
                  title={selectedShipLoc.shortSummary}
                  className="mt-0.5 text-[11px] leading-snug text-slate-300"
                >
                  {selectedShipLoc.shortSummary}
                </p>
              </div>

              {/* Scaled Active Cannon Mechanic Stat Pills (Lv.X -> Lv.X+1 Live Preview) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                {cannonPills.map((pill) => {
                  const PillIcon = pill.Icon;
                  return (
                    <div
                      key={pill.key}
                      className={`flex items-center justify-between sm:flex-col sm:items-start sm:justify-center gap-x-1.5 gap-y-0.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${pill.toneClass}`}
                    >
                      <span className="inline-flex max-w-full items-center gap-1.5 min-w-0 font-semibold">
                        <PillIcon className={`w-3.5 h-3.5 shrink-0 ${pill.iconClass}`} />
                        <span className="truncate">{pill.label}</span>
                      </span>
                      <span className="font-mono-num font-black shrink-0 max-sm:text-right">
                        <span>{pill.curValue}</span>
                        {pill.nextValue && pill.nextValue !== pill.curValue && (
                          <span className="text-emerald-300"> → {pill.nextValue}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Naval Support Passive (Chi Viện Chiến Hạm) */}
            <div className="rounded-xl border border-cyan-400/35 bg-[#09192e]/90 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                <span className="inline-flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'SIGNATURE NAVAL SUPPORT' : 'CHI VIỆN CHIẾN HẠM ĐẶC HỮU'}</span>
                </span>
                <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-cyan-200">
                  {isEn ? 'PASSIVE' : 'NỘI TẠI'}
                </span>
              </div>
              <div className="font-display text-sm font-black text-white">
                {selectedShipLoc.navalSupportName}
              </div>
              <p
                title={selectedShipLoc.navalSupportDesc}
                className="text-[11px] leading-snug text-slate-300"
              >
                {selectedShipLoc.navalSupportDesc}
              </p>
            </div>

            {/* 4 Hull Upgrade Subsystems with Exact Lv.X -> Lv.X+1 Deltas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-amber-200">
                <span>
                  {isEn
                    ? `4 HULL SUBSYSTEMS (LV.${currentLevel}/10)`
                    : `4 PHÂN HỆ THÂN TÀU (LV.${currentLevel}/10)`}
                </span>
                <span className="font-mono-num text-[11px] text-emerald-300">
                  {isMaxLevel
                    ? isEn
                      ? 'MAXED AT LV.10'
                      : 'ĐÃ CỰC ĐẠI LV.10'
                    : isEn
                      ? `Preview: Lv.${currentLevel} → Lv.${nextLevel}`
                      : `Xem trước: Lv.${currentLevel} → Lv.${nextLevel}`}
                </span>
              </div>

              <div className="grid grid-cols-1 tall:sm:grid-cols-2 gap-2">
                {subsystems.map((sub) => {
                  const SubIcon = sub.icon;
                  return (
                    <div
                      key={sub.id}
                      className="rounded-xl border border-slate-800 bg-[#0b1428] px-3 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-white min-w-0">
                          <SubIcon
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: sub.accent }}
                          />
                          <span className="truncate">{sub.title}</span>
                        </span>
                        <span className="shrink-0 font-mono-num text-[10px] font-bold text-slate-400">
                          {sub.tag}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono-num">
                        <span className="font-bold text-slate-200">{sub.currentText}</span>
                        {!isMaxLevel ? (
                          <span className="font-black text-emerald-300">
                            → {sub.deltaText}
                          </span>
                        ) : (
                          <span className="font-black text-amber-300">MAX</span>
                        )}
                      </div>

                      {/* 10-pip visual level bar */}
                      <div className="grid grid-cols-10 gap-1 pt-0.5">
                        {Array.from({ length: MAX_SHIP_LEVEL }).map((_, idx) => {
                          const active = idx < currentLevel;
                          const isNext = !isMaxLevel && idx === currentLevel;
                          return (
                            <span
                              key={idx}
                              className={`h-1.5 rounded-sm ${
                                active
                                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                                  : isNext
                                    ? 'bg-emerald-400/45 animate-pulse'
                                    : 'bg-slate-800'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Action Dock: Unlock (Gold / Diamonds) OR Equip + Upgrade */}
          <div className="pt-2.5 lp:max-lg:pt-2 border-t border-slate-800 space-y-2 shrink-0 tall:sticky tall:-bottom-3 tall:sm:-bottom-4 tall:z-20 tall:-mx-3.5 tall:sm:-mx-4 tall:-mb-3.5 tall:sm:-mb-4 tall:rounded-b-2xl tall:bg-[#081022] tall:px-3.5 tall:sm:px-4 tall:pb-3.5">
            {!isOwned ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lp:max-lg:grid-cols-1 gap-2 lp:max-lg:gap-1.5">
                <button
                  type="button"
                  data-testid="ship-unlock-gold-btn"
                  disabled={busyAction !== null}
                  onClick={() => void handleUnlockShip('GOLD')}
                  className={`flex flex-col max-sm:flex-row lp:max-lg:flex-row items-center justify-center max-sm:justify-between lp:max-lg:justify-between gap-1 whitespace-nowrap rounded-xl border px-3 py-2.5 lp:max-lg:py-1.5 text-xs font-black transition-all cursor-pointer ${
                    canAffordUnlockGold
                      ? 'border-amber-300 bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-[0_6px_20px_rgba(251,191,36,0.28)]'
                      : 'border-amber-500/35 bg-[#151a2c] text-amber-200/80 hover:border-amber-400/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Anchor className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Build with Gold' : 'Đóng Thuyền Bằng Vàng'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-[11px]">
                    <GoldBerryCoinIcon size={15} />
                    <span>
                      {selectedShip.unlockGold.toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="ship-unlock-diamonds-btn"
                  disabled={busyAction !== null}
                  onClick={() => void handleUnlockShip('DIAMONDS')}
                  className={`flex flex-col max-sm:flex-row lp:max-lg:flex-row items-center justify-center max-sm:justify-between lp:max-lg:justify-between gap-1 whitespace-nowrap rounded-xl border px-3 py-2.5 lp:max-lg:py-1.5 text-xs font-black transition-all cursor-pointer ${
                    canAffordUnlockDiamonds
                      ? 'border-cyan-300 bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-[0_6px_20px_rgba(56,189,248,0.28)]'
                      : 'border-cyan-500/35 bg-[#101e33] text-cyan-200/85 hover:border-cyan-400/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Instant Open with Gems' : 'Mở Ngay Bằng Kim Cương'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-num text-[11px]">
                    <SeaPrismDiamondIcon size={15} />
                    <span>
                      {selectedShip.unlockDiamonds.toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                    </span>
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 lp:max-lg:space-y-1.5 tall:sm:grid tall:sm:grid-cols-2 tall:sm:gap-2 tall:sm:space-y-0">
                {isEquipped ? (
                  <div
                    data-testid="ship-equipped-badge"
                    className="w-full rounded-xl border border-emerald-400/75 bg-emerald-500/20 px-4 py-2.5 max-sm:py-1.5 lp:max-lg:py-1.5 flex items-center justify-center gap-2 text-xs font-black text-emerald-200"
                  >
                    <Anchor className="w-4 h-4 text-emerald-300 shrink-0" />
                    <span>{isEn ? 'CURRENT FLAGSHIP' : 'ĐANG LÀ KỲ HẠM XUẤT CHIẾN'}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="ship-equip-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleEquipShip()}
                    className="w-full whitespace-nowrap rounded-xl border border-cyan-300/80 bg-gradient-to-r from-cyan-400 via-teal-400 to-emerald-400 hover:brightness-110 px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-black text-slate-950 shadow-[0_6px_20px_rgba(20,184,166,0.32)] cursor-pointer"
                  >
                    <Anchor className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Set as Active Flagship' : 'Chọn Làm Kỳ Hạm Xuất Chiến'}</span>
                  </button>
                )}

                {isMaxLevel || !upgradeCost ? (
                  <div
                    data-testid="ship-max-level-badge"
                    className="w-full rounded-xl border border-amber-300/85 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-rose-500/25 px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-black text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.22)]"
                  >
                    <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{isEn ? 'MAX LEVEL LV.10 REACHED' : 'ĐÃ ĐẠT CẤP TỐI ĐA LV.10'}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="ship-upgrade-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handleUpgradeShip()}
                    className={`w-full whitespace-nowrap rounded-xl border px-4 py-2.5 lp:max-lg:px-2 lp:max-lg:py-1.5 flex flex-col items-center justify-center gap-1 lp:max-lg:gap-0 transition-all cursor-pointer ${
                      canAffordUpgrade
                        ? 'border-amber-300 bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-[0_6px_24px_rgba(245,158,11,0.34)]'
                        : 'border-amber-400/40 bg-[#141b2f] text-amber-200/85 hover:border-amber-300/70'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-black uppercase tracking-wide">
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? `Upgrade Warship (Lv.${currentLevel} → Lv.${nextLevel})`
                          : `Cường Hóa Chiến Hạm (Lv.${currentLevel} → Lv.${nextLevel})`}
                      </span>
                    </span>
                    <span className="inline-flex flex-wrap items-center justify-center gap-2 font-mono-num text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1">
                        <GoldBerryCoinIcon size={14} />
                        <span>
                          {upgradeCost.gold.toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'}
                        </span>
                      </span>
                      {upgradeCost.diamonds > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <span>+</span>
                          <SeaPrismDiamondIcon size={14} />
                          <span>
                            {upgradeCost.diamonds.toLocaleString('en-US')} {isEn ? 'Gems' : 'KC'}
                          </span>
                        </span>
                      )}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {previewBarrageBanner && (
        <NavalBarrageCinema
          banner={previewBarrageBanner}
          previewMode
          onClose={() => setPreviewBarrageBanner(null)}
        />
      )}
    </div>
  );
};
