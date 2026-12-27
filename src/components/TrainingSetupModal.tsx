import { RiftBuildInlinePanel } from './RiftBuilds';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Check,
  Crown,
  Dices,
  Flame,
  Lock,
  MapPin,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PetThumb, SpellIcon } from './DraftIcons';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  getSkinsForFighter,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  BATTLE_ITEMS_CATALOG,
  type BattleItemId,
} from '../../shared/battleItemsCatalog';
import {
  MOBA_MAP_THEMES,
  MOBA_SUMMONER_SPELLS,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import { PETS_CATALOG, clampPetLevel, getPetById, type PetId } from '../../shared/petsCatalog';
import type { MobaSummonerSpellId } from '../../shared/protocol';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_WEAKEST_TO_STRONGEST,
  clampShipLevel,
  type ShipId,
} from '../../shared/shipsCatalog';
import { assignSquadSlot, STAGE_LABELS, STAGE_ORDER } from '../game/combatRules';
import type { AIDifficulty, StageId, TrainingDummyMode } from '../game/types';
import {
  getLocalizedFighterName,
  getLocalizedPetName,
  getLocalizedShipName,
  getShortSkinName,
  STAGE_LABELS_I18N,
  useI18n,
} from '../i18n';
import type { ClientUserProfile } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { SkinVisualThumbnail } from './SkinVisualThumbnail';
import { DraggableHorizontalStrip } from './DraggableHorizontalStrip';
import { HeroStageArea } from '../ui/HeroStageArea';
import type { StageArea } from '../game/CameraRig';
import { resolveProfileShipState } from './ShipDockModal';

export type TrainingArenaVariant = 'arena_1v1' | 'arena_3v3' | 'moba_3v3';

export interface TrainingSetupConfig {
  variant: TrainingArenaVariant;
  p1SquadIds: [FighterId, FighterId, FighterId];
  p1SkinId: string;
  p2SquadIds: [FighterId, FighterId, FighterId];
  stage: StageId;
  mobaMapTheme: MobaMapThemeId;
  dummyMode: TrainingDummyMode;
  difficulty: AIDifficulty;
  infiniteCooldowns: boolean;
  startMaxRage: boolean;
  battleItems: BattleItemId[];
  summonerSpellId: MobaSummonerSpellId;
  petId: PetId | null;
  petLevel: number;
  shipId: ShipId;
  shipLevel: number;
}

export interface TrainingSetupModalProps {
  open: boolean;
  initialVariant?: TrainingArenaVariant;
  initialP1FighterId: FighterId;
  initialP1SkinId?: string;
  initialP1SquadIds: [FighterId, FighterId, FighterId];
  initialP2SquadIds: [FighterId, FighterId, FighterId];
  initialStage: StageId;
  initialMobaMapTheme?: MobaMapThemeId;
  initialDummyMode: TrainingDummyMode;
  initialDifficulty: AIDifficulty;
  initialInfiniteCooldowns: boolean;
  profile: ClientUserProfile | null;
  onCancel: () => void;
  onConfirmLaunch: (config: TrainingSetupConfig) => void;
  onPreviewHero3D?: (fighterId: FighterId, skinId?: string) => void;
  onRotateModel?: (deltaYaw: number) => void;
  onZoomModel?: (delta: number) => void;
  onResetZoom?: () => void;
  /** The part of the screen left free for the 3D hero, so the camera can put the hero there. */
  onStageArea?: (area: StageArea | null) => void;
  /** Asks a guest to sign in: more heroes, the 3-hero team and the 5v5 belong to accounts. */
  onRequireSignIn?: (reasonVi: string, reasonEn: string) => void;
}

type TrainingTierFilter = 'ALL' | 'OWNED' | 'TOP_SSS' | 'HIGH_SS_S' | 'MID_A_B_C';

const DEFAULT_ALLY_FALLBACKS: readonly FighterId[] = ['luffy', 'zoro', 'sanji', 'law_surgeon', 'ace_flame'];
const DEFAULT_ENEMY_FALLBACKS: readonly FighterId[] = ['kaido', 'akainu_magma', 'kizaru_light', 'doflamingo_string', 'blackbeard_dark'];

function normalizeDistinctSquad(
  raw: readonly FighterId[],
  leadOverride: FighterId | null,
  fallbacks: readonly FighterId[]
): [FighterId, FighterId, FighterId] {
  const result: FighterId[] = [];
  const pushUnique = (id: FighterId | undefined | null) => {
    if (!id || !FIGHTER_CATALOG[id] || result.includes(id)) return;
    result.push(id);
  };
  if (leadOverride) pushUnique(leadOverride);
  for (const id of raw) pushUnique(id);
  for (const fb of fallbacks) pushUnique(fb);
  for (const anyId of ALL_FIGHTER_IDS) {
    if (result.length >= 3) break;
    pushUnique(anyId);
  }
  return [result[0] ?? 'luffy', result[1] ?? 'zoro', result[2] ?? 'sanji'];
}

function pickBestSkinForHero(
  fighterId: FighterId,
  profile: ClientUserProfile | null,
  preferredOverride?: string
): string {
  const fighterSkins = getSkinsForFighter(fighterId);
  const ownedSet = new Set<string>(['skin_default', ...(profile?.ownedSkins ?? [])]);
  if (
    preferredOverride &&
    fighterSkins.some((sk) => sk.id === preferredOverride && ownedSet.has(sk.id))
  ) {
    return preferredOverride;
  }
  const equipped = profile?.loadouts?.[fighterId]?.equippedSkinId ?? 'skin_default';
  if (fighterSkins.some((sk) => sk.id === equipped && ownedSet.has(sk.id))) {
    return equipped;
  }
  return 'skin_default';
}

const TIER_COLORS: Record<ExcitementTier, string> = {
  'SSS+': 'text-amber-300',
  SSS: 'text-rose-300',
  SS: 'text-fuchsia-300',
  S: 'text-cyan-300',
  A: 'text-emerald-300',
  B: 'text-sky-300',
  C: 'text-slate-300',
};

interface TrainingFighterTileProps {
  fid: FighterId;
  displayName: string;
  tier: ExcitementTier;
  p1Badge: string | null;
  p2Badge: string | null;
  isTrialBadge: boolean;
  /** A guest cannot take this hero before signing in. */
  isLocked: boolean;
  isActiveSlotHero: boolean;
  isEn: boolean;
  onPick: (fid: FighterId) => void;
}

const TrainingFighterTile = memo(function TrainingFighterTile({
  fid,
  displayName,
  tier,
  p1Badge,
  p2Badge,
  isTrialBadge,
  isLocked,
  isActiveSlotHero,
  isEn,
  onPick,
}: TrainingFighterTileProps) {
  return (
    <button
      type="button"
      data-testid={`training-hero-tile-${fid}`}
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: '96px 128px',
        contain: 'layout style paint',
      }}
      onClick={() => onPick(fid)}
      className={`group relative flex flex-col w-full overflow-hidden rounded-xl border bg-[#0b1326] text-left transition-colors duration-100 cursor-pointer ${
        isActiveSlotHero
          ? 'border-amber-400 ring-2 ring-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
          : p1Badge
            ? 'border-cyan-400/75'
            : p2Badge
              ? 'border-rose-400/75'
              : 'border-white/15 hover:border-amber-300/60'
      }`}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden shrink-0">
        <CharacterPortrait
          id={fid}
          alt={displayName}
          className="h-full w-full"
          imgClassName={`h-full w-full object-cover object-[50%_18%] ${isLocked ? 'grayscale brightness-[0.55]' : ''}`}
        />
        {isLocked && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="rounded-full border border-white/25 bg-black/70 p-2 text-amber-200">
              <Lock className="w-4 h-4" />
            </span>
          </span>
        )}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 bg-gradient-to-b from-black/80 via-black/25 to-transparent px-1.5 py-1 text-[9px] font-black">
          <span className={`font-mono ${TIER_COLORS[tier]}`}>{tier}</span>
          {p1Badge ? (
            <span className="rounded bg-cyan-500 px-1 py-0.5 text-[8px] font-black text-slate-950">
              {p1Badge}
            </span>
          ) : p2Badge ? (
            <span className="rounded bg-rose-500 px-1 py-0.5 text-[8px] font-black text-white">
              {p2Badge}
            </span>
          ) : isTrialBadge ? (
            <span className="rounded bg-amber-400/90 px-1 py-0.5 text-[8px] font-black text-stone-950">
              {isEn ? 'Trial' : 'Thử'}
            </span>
          ) : null}
        </div>
      </div>
      <div className="bg-[#0b1326] border-t border-white/10 px-2 py-1.5 min-w-0">
        <div className="text-[11px] font-bold text-white leading-tight">{displayName}</div>
        <div className="truncate text-[9px] text-slate-400 mt-0.5">
          {p1Badge
            ? isEn
              ? `Squad · ${p1Badge}`
              : `Đội Hình · ${p1Badge}`
            : p2Badge
              ? isEn
                ? `Enemy · ${p2Badge}`
                : `Địch · ${p2Badge}`
              : isLocked
                ? isEn
                  ? 'Sign in to unlock'
                  : 'Đăng nhập để mở'
              : isEn
                ? `Tier ${tier}`
                : `Hạng ${tier}`}
        </div>
      </div>
    </button>
  );
});

export const TrainingSetupModal: React.FC<TrainingSetupModalProps> = ({
  open,
  initialVariant = 'arena_1v1',
  initialP1FighterId,
  initialP1SkinId,
  initialP1SquadIds,
  initialP2SquadIds,
  initialStage,
  initialMobaMapTheme = 'grandline_classic',
  initialDummyMode,
  initialDifficulty,
  initialInfiniteCooldowns,
  profile,
  onCancel,
  onConfirmLaunch,
  onPreviewHero3D,
  onRotateModel,
  onZoomModel,
  onResetZoom,
  onStageArea,
  onRequireSignIn,
}) => {
  const { lang, isEn } = useI18n();
  const isGuest = !profile || profile.isGuest;
  const [rightTab, setRightTab] = useState<'HEROES' | 'LOADOUT'>('HEROES');
  const stageDragXRef = React.useRef<number | null>(null);
  const shipState = useMemo(() => resolveProfileShipState(profile), [profile]);
  const ownedPetsSet = useMemo(() => new Set<string>(profile?.ownedPets ?? []), [profile?.ownedPets]);
  const ownedShipsSet = useMemo(
    () => new Set<ShipId>(shipState.ownedShips),
    [shipState.ownedShips]
  );
  const playableIds = useMemo(
    () =>
      new Set<FighterId>([
        'luffy',
        ...(profile?.ownedFighters ?? []),
        ...(profile?.weeklyFreeFighters ?? []),
      ]),
    [profile?.ownedFighters, profile?.weeklyFreeFighters]
  );

  /** The squad a guest may bring: heroes of the account and Zoro first, never somebody else's hero in the lead. */
  const openSquad = useCallback(
    (raw: readonly FighterId[], lead: FighterId | null) =>
      isGuest
        ? normalizeDistinctSquad(
            [...raw.filter((id) => playableIds.has(id)), ...playableIds],
            lead && playableIds.has(lead) ? lead : null,
            DEFAULT_ALLY_FALLBACKS
          )
        : normalizeDistinctSquad(raw, lead, DEFAULT_ALLY_FALLBACKS),
    [isGuest, playableIds]
  );
  const canBringTeam = !isGuest || playableIds.size >= 3;
  const openVariant: TrainingArenaVariant =
    isGuest && (initialVariant === 'moba_3v3' || !canBringTeam) ? 'arena_1v1' : initialVariant;

  const [variant, setVariant] = useState<TrainingArenaVariant>(openVariant);
  const [activeSlot, setActiveSlot] = useState<{ side: 1 | 2; role: 0 | 1 | 2 }>({
    side: 1,
    role: 0,
  });
  const [p1SquadIds, setP1SquadIds] = useState<[FighterId, FighterId, FighterId]>(() =>
    openSquad(initialP1SquadIds, initialP1FighterId)
  );
  const [p2SquadIds, setP2SquadIds] = useState<[FighterId, FighterId, FighterId]>(() =>
    normalizeDistinctSquad(initialP2SquadIds, null, DEFAULT_ENEMY_FALLBACKS)
  );
  const [p1SkinId, setP1SkinId] = useState<string>(() =>
    pickBestSkinForHero(initialP1FighterId, profile, initialP1SkinId)
  );
  const [stage, setStage] = useState<StageId>(initialStage);
  const [mobaMapTheme, setMobaMapTheme] = useState<MobaMapThemeId>(initialMobaMapTheme);
  const [dummyMode, setDummyMode] = useState<TrainingDummyMode>(initialDummyMode);
  const [difficulty, setDifficulty] = useState<AIDifficulty>(initialDifficulty);
  const [infiniteCooldowns, setInfiniteCooldowns] = useState<boolean>(initialInfiniteCooldowns);
  const [startMaxRage, setStartMaxRage] = useState<boolean>(true);
  const [battleItems, setBattleItems] = useState<BattleItemId[]>([]);
  const [summonerSpellId, setSummonerSpellId] = useState<MobaSummonerSpellId>('flash');
  const [petId, setPetId] = useState<PetId | null>(
    () => getPetById(profile?.equippedPetId)?.id ?? null
  );
  const [shipId, setShipId] = useState<ShipId>(shipState.equippedShipId ?? DEFAULT_STARTER_SHIP_ID);
  const [tierFilter, setTierFilter] = useState<TrainingTierFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const wasOpenRef = React.useRef<boolean>(false);

  // Initialize state ONLY on closed -> open transition so live 3D showcase preview updates
  // (which change hud.p1SquadIds / hud.p1.equippedSkinId) never snap user hero picks back to initial!
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    const nextP1 = openSquad(initialP1SquadIds, initialP1FighterId);
    const nextP2 = normalizeDistinctSquad(initialP2SquadIds, null, DEFAULT_ENEMY_FALLBACKS);
    setVariant(openVariant);
    setActiveSlot({ side: 1, role: 0 });
    setP1SquadIds(nextP1);
    setP2SquadIds(nextP2);
    setP1SkinId(pickBestSkinForHero(nextP1[0], profile, initialP1SkinId));
    setStage(initialStage);
    setMobaMapTheme(initialMobaMapTheme);
    setDummyMode(initialDummyMode);
    setDifficulty(initialDifficulty);
    setInfiniteCooldowns(initialInfiniteCooldowns);
    setStartMaxRage(true);
    setBattleItems([]);
    setSummonerSpellId('flash');
    setPetId(getPetById(profile?.equippedPetId)?.id ?? null);
    setShipId(shipState.equippedShipId ?? DEFAULT_STARTER_SHIP_ID);
    setTierFilter('ALL');
    setSearchQuery('');
    setRightTab('HEROES');
  }, [
    open,
    openVariant,
    openSquad,
    initialP1FighterId,
    initialP1SkinId,
    initialP1SquadIds,
    initialP2SquadIds,
    initialStage,
    initialMobaMapTheme,
    initialDummyMode,
    initialDifficulty,
    initialInfiniteCooldowns,
    profile,
    shipState.equippedShipId,
  ]);

  useEffect(() => {
    if (variant === 'arena_1v1' && activeSlot.role !== 0) {
      setActiveSlot((prev) => ({ ...prev, role: 0 }));
    }
  }, [variant, activeSlot.role]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[data-rift-builds]')) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onCancel]);

  const ownedSkinsForP1 = useMemo(() => {
    const ownedSet = new Set<string>(['skin_default', ...(profile?.ownedSkins ?? [])]);
    return getSkinsForFighter(p1SquadIds[0]).filter((sk) => ownedSet.has(sk.id));
  }, [p1SquadIds, profile?.ownedSkins]);

  useEffect(() => {
    if (!ownedSkinsForP1.some((sk) => sk.id === p1SkinId)) {
      setP1SkinId(pickBestSkinForHero(p1SquadIds[0], profile));
    }
  }, [ownedSkinsForP1, p1SkinId, p1SquadIds, profile]);

  const filteredFighters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_FIGHTER_IDS.filter((fid) => {
      const cat = FIGHTER_CATALOG[fid];
      if (!cat) return false;
      if (q) {
        const locName = getLocalizedFighterName(fid, lang).toLowerCase();
        if (
          !cat.commercialName.toLowerCase().includes(q) &&
          !locName.includes(q) &&
          !fid.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (tierFilter === 'OWNED') return playableIds.has(fid);
      if (tierFilter === 'TOP_SSS') return cat.tier === 'SSS+' || cat.tier === 'SSS';
      if (tierFilter === 'HIGH_SS_S') return cat.tier === 'SS' || cat.tier === 'S';
      if (tierFilter === 'MID_A_B_C') {
        return cat.tier === 'A' || cat.tier === 'B' || cat.tier === 'C';
      }
      return true;
    });
  }, [lang, playableIds, searchQuery, tierFilter]);

  const askToSignInForHeroes = useCallback(() => {
    onRequireSignIn?.(
      'Chưa đăng nhập chỉ đấu tập được tướng của bạn và Zoro. Đăng nhập để thử mọi tướng khác!',
      'Guests can train with their own heroes and Zoro. Sign in to try every other hero!'
    );
  }, [onRequireSignIn]);

  const handlePickHeroForActiveSlot = useCallback(
    (fid: FighterId) => {
      if (isGuest && activeSlot.side === 1 && !playableIds.has(fid)) {
        askToSignInForHeroes();
        return;
      }
      if (activeSlot.side === 1) {
        setP1SquadIds((prev) => {
          const next = assignSquadSlot(prev, activeSlot.role, fid);
          if (activeSlot.role === 0 || next[0] !== prev[0]) {
            setP1SkinId(pickBestSkinForHero(next[0], profile));
          }
          return next;
        });
      } else {
        setP2SquadIds((prev) => assignSquadSlot(prev, activeSlot.role, fid));
      }
    },
    [activeSlot.role, activeSlot.side, askToSignInForHeroes, isGuest, playableIds, profile]
  );

  const handleSwapLeads = () => {
    const curP1 = p1SquadIds[0];
    const curP2 = p2SquadIds[0];
    if (isGuest && !playableIds.has(curP2)) {
      askToSignInForHeroes();
      return;
    }
    setP1SquadIds((prev) => assignSquadSlot(prev, 0, curP2));
    setP2SquadIds((prev) => assignSquadSlot(prev, 0, curP1));
    setP1SkinId(pickBestSkinForHero(curP2, profile));
  };

  const handleRandomizeEnemies = () => {
    const pool = ALL_FIGHTER_IDS.filter((id) => id !== p1SquadIds[0]);
    const picked: FighterId[] = [];
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    setP2SquadIds(normalizeDistinctSquad(picked, null, DEFAULT_ENEMY_FALLBACKS));
  };

  const toggleBattleItem = (itemId: BattleItemId) => {
    setBattleItems((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const previewHeroId =
    activeSlot.side === 1 ? p1SquadIds[activeSlot.role] : p2SquadIds[activeSlot.role];
  const previewSkinId =
    activeSlot.side === 1 && activeSlot.role === 0
      ? p1SkinId
      : pickBestSkinForHero(previewHeroId, profile);

  useEffect(() => {
    if (!open || !onPreviewHero3D) return;
    onPreviewHero3D(previewHeroId, previewSkinId);
  }, [open, previewHeroId, previewSkinId, onPreviewHero3D]);

  if (!open) return null;

  const isSquadFormat = variant === 'arena_3v3' || variant === 'moba_3v3';
  const activeTargetId =
    activeSlot.side === 1 ? p1SquadIds[activeSlot.role] : p2SquadIds[activeSlot.role];
  const p1LeadName = getLocalizedFighterName(p1SquadIds[0], lang);
  const p2LeadName = getLocalizedFighterName(p2SquadIds[0], lang);
  const activeSlotLabel =
    activeSlot.side === 1
      ? activeSlot.role === 0
        ? variant === 'moba_3v3'
          ? isEn
            ? 'Your Hero (P1)'
            : 'Tướng Của Bạn (P1)'
          : isEn
            ? 'Your Lead (P1)'
            : 'Tướng Chính (P1)'
        : variant === 'moba_3v3'
          ? isEn
            ? `Ally ${activeSlot.role}`
            : `Đồng Đội ${activeSlot.role}`
          : isEn
            ? `Assist ${activeSlot.role}`
            : `Hỗ Trợ ${activeSlot.role}`
      : activeSlot.role === 0
        ? isEn
          ? 'Enemy Lead (P2)'
          : 'Tướng Địch Chính'
        : isEn
          ? `Enemy ${activeSlot.role + 1}`
          : `Địch ${activeSlot.role + 1}`;

  const petLevel =
    petId && ownedPetsSet.has(petId) ? clampPetLevel(profile?.petLevels?.[petId] ?? 1) : 1;
  const shipLevel = ownedShipsSet.has(shipId)
    ? clampShipLevel(shipState.shipLevels[shipId] ?? 1)
    : 1;

  const handleConfirm = () => {
    onConfirmLaunch({
      variant,
      p1SquadIds,
      p1SkinId,
      p2SquadIds,
      stage,
      mobaMapTheme,
      dummyMode,
      difficulty,
      infiniteCooldowns,
      startMaxRage,
      battleItems,
      summonerSpellId,
      petId,
      petLevel,
      shipId,
      shipLevel,
    });
  };

  const p1SlotTitles =
    variant === 'moba_3v3'
      ? isEn
        ? ['You (P1)', 'Ally 1', 'Ally 2']
        : ['Bạn (P1)', 'Đồng Đội 1', 'Đồng Đội 2']
      : isEn
        ? ['P1 Lead', 'Assist 1', 'Assist 2']
        : ['P1 Chính', 'Hỗ Trợ 1', 'Hỗ Trợ 2'];
  const p2SlotTitles = isEn ? ['Enemy 1', 'Enemy 2', 'Enemy 3'] : ['Địch 1', 'Địch 2', 'Địch 3'];

  const activeThemeMeta =
    MOBA_MAP_THEMES.find((m) => m.id === mobaMapTheme) ?? MOBA_MAP_THEMES[0];
  const activeStageLabel =
    STAGE_LABELS_I18N[lang]?.[stage as keyof (typeof STAGE_LABELS_I18N)['vi']] ??
    STAGE_LABELS[stage] ??
    stage;

  /** Whose fighter the list below changes. Beside the tabs; on upright phones beside the search field. */
  const teamToggle = (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => setActiveSlot((prev) => ({ side: 1, role: prev.role }))}
        className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
          activeSlot.side === 1
            ? 'bg-cyan-400 text-slate-950'
            : 'bg-slate-900 text-slate-300 border border-slate-700'
        }`}
      >
        {isEn ? 'Your Team' : 'Tướng Mình'}
      </button>
      <button
        type="button"
        onClick={() => setActiveSlot((prev) => ({ side: 2, role: prev.role }))}
        className={`rounded-lg px-2.5 py-1 text-xs font-black cursor-pointer ${
          activeSlot.side === 2
            ? 'bg-rose-500 text-white'
            : 'bg-slate-900 text-slate-300 border border-slate-700'
        }`}
      >
        {isEn ? 'Enemy Team' : 'Tướng Địch'}
      </button>
    </div>
  );

  const previewHeroCat = FIGHTER_CATALOG[activeTargetId];
  const previewHeroName = getLocalizedFighterName(activeTargetId, lang);

  return (
    <div
      data-testid="training-setup-modal"
      className="fixed inset-0 z-50 w-screen h-screen overflow-hidden pointer-events-auto flex flex-col bg-transparent text-slate-100"
    >
      {/* Top Full-Width Glass Header + Mode Tabs & Matchup Slots */}
      <div className="shrink-0 bg-[#050a16]/90 backdrop-blur-md border-b border-cyan-400/25 px-3 sm:px-5 py-2 flex flex-col gap-2 lp:flex-row lp:items-center lp:px-2 lp:py-1">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 lp:order-2 lp:flex-nowrap lp:shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 max-sm:flex-1 lp:hidden">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase text-cyan-200 shrink-0">
              <Sparkles className="w-3 h-3" />
              <span>{isEn ? 'Training Lab' : 'Phòng Tập'}</span>
            </div>
            <h2 className="font-display text-sm sm:text-lg font-black text-white uppercase tracking-wide truncate">
              {isEn ? 'Training Match Setup' : 'Chuẩn Bị Đấu Tập'}
            </h2>
          </div>

          {/* On a phone held upright the close button stays beside the title and the modes get a row of their own */}
          <div className="flex flex-wrap lp:flex-nowrap items-center gap-2 min-w-0 max-sm:contents">
            <div className="inline-flex flex-wrap items-center rounded-xl border border-white/15 bg-[#060a15] p-1 gap-1 max-w-full max-sm:order-3 max-sm:w-full lp:flex-nowrap lp:p-0.5">
              {(
                [
                  {
                    id: 'arena_1v1' as const,
                    label: isEn ? '1vs1 Duel' : '1vs1 Đối Kháng',
                  },
                  {
                    id: 'arena_3v3' as const,
                    label: isEn ? '3-Hero Assist / Tag' : '3 Tướng Hỗ Trợ / Tag',
                  },
                  {
                    id: 'moba_3v3' as const,
                    label: isEn ? '5vs5 MOBA' : '5vs5 MOBA',
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`training-variant-${tab.id}`}
                  onClick={() => {
                    if (isGuest && (tab.id === 'moba_3v3' || (tab.id === 'arena_3v3' && !canBringTeam))) {
                      onRequireSignIn?.(
                        tab.id === 'moba_3v3'
                          ? 'Đăng nhập để vào chiến trường 5vs5!'
                          : 'Đăng nhập để lập đội 3 tướng!',
                        tab.id === 'moba_3v3'
                          ? 'Sign in to enter the 5v5 battlefield!'
                          : 'Sign in to build a team of 3 heroes!'
                      );
                      return;
                    }
                    setVariant(tab.id);
                  }}
                  className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-black transition-colors cursor-pointer whitespace-nowrap ${
                    variant === tab.id
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-300 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  {isGuest && (tab.id === 'moba_3v3' || (tab.id === 'arena_3v3' && !canBringTeam)) && (
                    <Lock className="mr-1 inline w-3 h-3 -translate-y-px" />
                  )}
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label={isEn ? 'Close' : 'Đóng'}
              className="shrink-0 max-sm:order-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 p-2 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Non-Overlapping VS Matchup Slot Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 min-w-0 lp:order-1 lp:flex-1 lp:gap-1 lp:pb-0">
          {(isSquadFormat ? [0, 1, 2] : [0]).map((roleIdx) => {
            const typedRole = roleIdx as 0 | 1 | 2;
            const fid = p1SquadIds[typedRole];
            const isPickingThis = activeSlot.side === 1 && activeSlot.role === typedRole;
            return (
              <button
                key={`p1_slot_${roleIdx}`}
                type="button"
                data-testid={`training-p1-slot-${roleIdx}`}
                onClick={() => {
                  setActiveSlot({ side: 1, role: typedRole });
                  setRightTab('HEROES');
                }}
                title={getLocalizedFighterName(fid, lang)}
                className={`shrink-0 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 lp:p-1 text-left transition-colors cursor-pointer w-[156px] sm:w-[172px] ${
                  isSquadFormat ? 'lp:w-auto' : 'lp:w-[136px]'
                } ${
                  isPickingThis
                    ? 'border-amber-400 ring-2 ring-amber-400/70 bg-gradient-to-r from-[#0d2746] to-[#0a1528]'
                    : 'border-cyan-400/40 bg-[#0b172b] hover:border-cyan-300/75'
                }`}
              >
                <div className="h-9 w-9 lp:h-8 lp:w-8 rounded-lg overflow-hidden border border-cyan-300/70 bg-slate-950 shrink-0">
                  <CharacterPortrait id={fid} className="w-full h-full" />
                </div>
                <div className={`min-w-0 flex-1 ${isSquadFormat ? 'lp:hidden' : ''}`}>
                  <div className="text-[9px] font-black uppercase tracking-wider text-cyan-300 truncate">
                    {!isSquadFormat
                      ? isEn
                        ? 'YOUR FIGHTER'
                        : 'TƯỚNG CỦA BẠN'
                      : p1SlotTitles[typedRole]}
                  </div>
                  <div className="text-[11px] font-black leading-tight text-white line-clamp-2">
                    {getLocalizedFighterName(fid, lang)}
                  </div>
                </div>
              </button>
            );
          })}

          <div className="shrink-0 flex items-center gap-1 px-1">
            <span className="font-display text-sm font-black text-amber-400">VS</span>
            <button
              type="button"
              onClick={handleSwapLeads}
              title={isEn ? 'Swap P1 & Enemy Lead' : 'Đổi bên P1 & Địch'}
              className="rounded-lg border border-slate-700 bg-slate-900 hover:border-amber-400/60 px-2 py-1 text-[10px] font-bold text-slate-200 cursor-pointer"
            >
              ⇄
            </button>
            <button
              type="button"
              onClick={handleRandomizeEnemies}
              title={isEn ? 'Randomize Enemy Team' : 'Ngẫu nhiên đội địch'}
              className="rounded-lg border border-slate-700 bg-slate-900 hover:border-rose-400/60 p-1 text-rose-300 cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isSquadFormat ? [0, 1, 2] : [0]).map((roleIdx) => {
            const typedRole = roleIdx as 0 | 1 | 2;
            const fid = p2SquadIds[typedRole];
            const isPickingThis = activeSlot.side === 2 && activeSlot.role === typedRole;
            return (
              <button
                key={`p2_slot_${roleIdx}`}
                type="button"
                data-testid={`training-p2-slot-${roleIdx}`}
                onClick={() => {
                  setActiveSlot({ side: 2, role: typedRole });
                  setRightTab('HEROES');
                }}
                title={getLocalizedFighterName(fid, lang)}
                className={`shrink-0 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 lp:p-1 text-left transition-colors cursor-pointer w-[156px] sm:w-[172px] ${
                  isSquadFormat ? 'lp:w-auto' : 'lp:w-[136px]'
                } ${
                  isPickingThis
                    ? 'border-amber-400 ring-2 ring-amber-400/70 bg-gradient-to-r from-[#331126] to-[#170b18]'
                    : 'border-rose-400/40 bg-[#1a0d18] hover:border-rose-300/75'
                }`}
              >
                <div className="h-9 w-9 lp:h-8 lp:w-8 rounded-lg overflow-hidden border border-rose-400/75 bg-slate-950 shrink-0">
                  <CharacterPortrait id={fid} className="w-full h-full" />
                </div>
                <div className={`min-w-0 flex-1 ${isSquadFormat ? 'lp:hidden' : ''}`}>
                  <div className="text-[9px] font-black uppercase tracking-wider text-rose-300 truncate">
                    {!isSquadFormat
                      ? isEn
                        ? 'ENEMY / DUMMY'
                        : 'ĐỐI THỦ / NỘM'
                      : p2SlotTitles[typedRole]}
                  </div>
                  <div className="text-[11px] font-black leading-tight text-white line-clamp-2">
                    {getLocalizedFighterName(fid, lang)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Full-Screen Split: Left Live 3D Hero Stage + Right Spacious Selector Drawer */}
      <div className="flex-1 min-h-0 flex flex-col lp:flex-row lg:grid lg:grid-cols-12 overflow-hidden">
        {/* LEFT: Transparent Live 3D Demo Stage (uses existing Three.js Inspection Studio pedestal) */}
        <div
          data-testid="training-live-3d-stage"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return;
            stageDragXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (stageDragXRef.current === null) return;
            const dx = e.clientX - stageDragXRef.current;
            stageDragXRef.current = e.clientX;
            onRotateModel?.((dx / 180) * Math.PI);
          }}
          onPointerUp={() => {
            stageDragXRef.current = null;
          }}
          onPointerCancel={() => {
            stageDragXRef.current = null;
          }}
          onWheel={(e) => {
            onZoomModel?.(e.deltaY > 0 ? 0.14 : -0.14);
          }}
          className="relative shrink-0 h-[31vh] min-h-[236px] sm:h-[35vh] lp:h-auto lp:min-h-0 lp:w-[38%] lp:p-1.5 lg:h-full lg:min-h-0 lg:col-span-5 bg-transparent touch-none select-none overflow-hidden cursor-grab active:cursor-grabbing flex flex-col justify-between p-3 sm:p-4"
        >
          {/* Phones and tablets: the hero on the left, name, camera and outfits on the right */}
          <HeroStageArea onArea={onStageArea} className="lg:hidden absolute inset-y-2 left-1 w-[44%]" />
          {/* Edge-only vignettes keeping the 3D fighter unobstructed */}
          <div className="max-lg:hidden pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#040710]/75 to-transparent" />
          <div className="max-lg:hidden pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#040710]/92 via-[#040710]/55 to-transparent" />

          {/* Top Controls over 3D Stage */}
          <div className="relative z-10 flex items-center justify-between gap-2 max-lg:self-end max-lg:w-[54%]">
            <div className="inline-flex max-sm:hidden lp:hidden items-center gap-1.5 min-w-0 rounded-full border border-cyan-400/45 bg-[#060d1c]/85 px-3 py-1 text-[10.5px] font-black text-cyan-200 backdrop-blur-sm">
              <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="truncate">
                {isEn ? `3D Preview · ${activeSlotLabel}` : `Demo 3D · ${activeSlotLabel}`}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-1 rounded-full border border-white/15 bg-[#060d1c]/85 p-1 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => onZoomModel?.(-0.2)}
                aria-label={isEn ? 'Zoom In' : 'Phóng to'}
                className="rounded-full p-1.5 text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomModel?.(0.2)}
                aria-label={isEn ? 'Zoom Out' : 'Thu nhỏ'}
                className="rounded-full p-1.5 text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onResetZoom?.()}
                aria-label={isEn ? 'Reset 3D View' : 'Đặt lại góc nhìn'}
                className="rounded-full p-1.5 text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Bottom Hero Info + Outfit Strip over 3D Stage */}
          <div className="relative z-10 flex flex-col gap-2 lp:gap-1 min-w-0 max-lg:self-end max-lg:w-[54%]">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-md border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-black ${
                      previewHeroCat ? TIER_COLORS[previewHeroCat.tier] : 'text-amber-300'
                    }`}
                  >
                    {previewHeroCat?.tier ?? 'S'}
                  </span>
                  <span className="rounded-md bg-black/70 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    {playableIds.has(activeTargetId)
                      ? isEn
                        ? 'Owned / Free'
                        : 'Sẵn Sàng'
                      : isEn
                        ? 'Free Trial'
                        : 'Dùng Thử'}
                  </span>
                </div>
                <div className="mt-1 font-display text-base sm:text-xl lp:text-sm lg:text-2xl leading-tight font-black text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] line-clamp-2 lg:line-clamp-1">
                  {previewHeroName}
                </div>
              </div>
              <span className="hidden lg:inline-block text-[10px] font-bold text-slate-300/90 bg-black/55 rounded-full px-2.5 py-0.5">
                {isEn ? 'Drag 360° · Scroll zoom' : 'Kéo xoay 360° · Cuộn zoom'}
              </span>
            </div>

            {/* P1 Outfit Strip */}
            <div className="rounded-xl border border-white/15 bg-[#060c1a]/88 backdrop-blur-md p-2 lp:p-1 space-y-1.5">
              <div className="flex max-sm:hidden lp:hidden items-center justify-between gap-2 text-[10.5px] font-black text-white">
                <span className="inline-flex items-center gap-1 truncate">
                  <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="truncate">
                    {isEn ? `P1 Outfit · ${p1LeadName}` : `Trang Phục P1 · ${p1LeadName}`}
                  </span>
                </span>
                <span className="text-[10px] font-bold text-slate-400 shrink-0">
                  {ownedSkinsForP1.length} {isEn ? 'Available' : 'Khả dụng'}
                </span>
              </div>
              <DraggableHorizontalStrip
                testId="training-hero-skin-strip"
                ariaLabel={isEn ? 'Select P1 Outfit' : 'Chọn Trang Phục P1'}
              >
                {ownedSkinsForP1.map((sk) => {
                  const active = p1SkinId === sk.id;
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => {
                        setP1SkinId(sk.id);
                        setActiveSlot({ side: 1, role: 0 });
                      }}
                      className={`shrink-0 w-[92px] rounded-lg border p-1 text-left cursor-pointer flex flex-col gap-1 ${
                        active
                          ? 'border-amber-400 ring-1 ring-amber-400/70 bg-amber-500/20'
                          : 'border-white/10 bg-slate-900/90 hover:border-amber-300/50'
                      }`}
                    >
                      <SkinVisualThumbnail
                        skin={sk}
                        fighterId={p1SquadIds[0]}
                        size="sm"
                        active={active}
                        className="!w-full !h-[54px]"
                      />
                      <div className="truncate text-[9.5px] font-bold text-slate-200 px-0.5">
                        {getShortSkinName(sk, lang)}
                      </div>
                    </button>
                  );
                })}
              </DraggableHorizontalStrip>
            </div>
          </div>
        </div>

        {/* RIGHT: Full-Height Glass Selector Panel with Segmented Tabs */}
        <div className="flex-1 min-h-0 min-w-0 lg:col-span-7 flex flex-col bg-[#060c1a]/92 backdrop-blur-md border-t lg:border-t-0 lg:border-l lp:border-t-0 lp:border-l border-cyan-400/25 overflow-hidden">
          {/* Segmented Right Panel Tabs */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080f20]/90 px-3 sm:px-4 py-2 max-sm:py-1.5 lp:px-2 lp:py-1">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-[#050914] p-1">
              <button
                type="button"
                data-testid="training-tab-heroes"
                onClick={() => setRightTab('HEROES')}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-black cursor-pointer transition-colors ${
                  rightTab === 'HEROES'
                    ? 'bg-amber-400 text-stone-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isEn ? 'Pick Fighters' : 'Chọn Tướng'}
              </button>
              <button
                type="button"
                data-testid="training-tab-loadout"
                onClick={() => setRightTab('LOADOUT')}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-black cursor-pointer transition-colors ${
                  rightTab === 'LOADOUT'
                    ? 'bg-cyan-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isEn ? 'Loadout, Map & Rules' : 'Bổ Trợ, Bản Đồ & Quy Tắc'}
              </button>
            </div>

            {rightTab === 'HEROES' && <div className="max-sm:hidden">{teamToggle}</div>}
          </div>

          {rightTab === 'HEROES' ? (
            <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-4 gap-3 max-sm:gap-2 lp:p-1.5 lp:gap-1.5 overflow-hidden">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 lp:flex-nowrap">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full lp:flex-1 lp:min-w-0">
                  {(
                    [
                      {
                        id: 'ALL' as const,
                        label: isEn ? `All (${ALL_FIGHTER_IDS.length})` : `Tất Cả (${ALL_FIGHTER_IDS.length})`,
                      },
                      { id: 'OWNED' as const, label: isEn ? 'Owned' : 'Sở Hữu' },
                      { id: 'TOP_SSS' as const, label: 'SSS+ / SSS' },
                      { id: 'HIGH_SS_S' as const, label: 'SS / S' },
                      { id: 'MID_A_B_C' as const, label: 'A / B / C' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTierFilter(tab.id)}
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        tierFilter === tab.id
                          ? 'border-amber-400 bg-amber-400 text-stone-950'
                          : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 sm:flex-none sm:w-52 lp:w-32">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isEn ? 'Search hero...' : 'Tìm tướng...'}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div className="sm:hidden">{teamToggle}</div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-3 content-start auto-rows-max">
                {filteredFighters.map((fid) => {
                  const cat = FIGHTER_CATALOG[fid];
                  const p1Idx = isSquadFormat
                    ? p1SquadIds.indexOf(fid)
                    : p1SquadIds[0] === fid
                      ? 0
                      : -1;
                  const p2Idx = isSquadFormat
                    ? p2SquadIds.indexOf(fid)
                    : p2SquadIds[0] === fid
                      ? 0
                      : -1;
                  const p1Badge =
                    p1Idx === 0 ? 'P1' : p1Idx > 0 ? `${isEn ? 'A' : 'HT'}${p1Idx}` : null;
                  const p2Badge =
                    p2Idx === 0
                      ? 'P2'
                      : p2Idx === 1
                        ? isEn
                          ? 'E2'
                          : 'Đ2'
                        : p2Idx === 2
                          ? isEn
                            ? 'E3'
                            : 'Đ3'
                          : null;
                  const isLocked = isGuest && activeSlot.side === 1 && !playableIds.has(fid);
                  const isTrialBadge = !isLocked && activeSlot.side === 1 && !playableIds.has(fid);

                  return (
                    <TrainingFighterTile
                      key={fid}
                      fid={fid}
                      displayName={getLocalizedFighterName(fid, lang)}
                      tier={cat.tier}
                      p1Badge={p1Badge}
                      p2Badge={p2Badge}
                      isTrialBadge={isTrialBadge}
                      isLocked={isLocked}
                      isActiveSlotHero={activeTargetId === fid}
                      isEn={isEn}
                      onPick={handlePickHeroForActiveSlot}
                    />
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 lp:p-2 space-y-3">
            {/* Mode-Specific Support Panel */}
            {variant === 'moba_3v3' ? (
              <div className="rounded-xl border border-amber-400/35 bg-[#080f20] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Summoner Spell [F]' : 'Phép Bổ Trợ [F]'}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MOBA_SUMMONER_SPELLS.map((sp) => {
                    const selected = summonerSpellId === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        data-testid={`training-spell-${sp.id}`}
                        onClick={() => setSummonerSpellId(sp.id)}
                        title={isEn ? sp.descEn : sp.descVi}
                        className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                          <SpellIcon id={sp.id} accentHex={sp.accentHex} size={30} />
                          <span className="truncate flex-1 ml-1.5" style={{ color: sp.accentHex }}>
                            {isEn ? sp.nameEn : sp.nameVi}
                          </span>
                          <span className="font-mono text-[9px] text-slate-400 shrink-0">
                            {sp.cooldownSec}s
                          </span>
                        </div>
                        <div className="text-[9.5px] text-slate-400 line-clamp-1 mt-0.5">
                          {isEn ? sp.descEn : sp.descVi}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : variant === 'arena_1v1' ? (
              <div className="rounded-xl border border-cyan-400/35 bg-[#080f20] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-cyan-300">
                    <Shield className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Support Items [6–0] (Free)'
                        : 'Vật Phẩm Bổ Trợ [6–0] (Miễn Phí)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setBattleItems(BATTLE_ITEMS_CATALOG.map((it) => it.id))}
                      className="rounded border border-cyan-400/40 bg-cyan-950/60 px-1.5 py-0.5 font-bold text-cyan-200 cursor-pointer"
                    >
                      {isEn ? 'All' : 'Chọn hết'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBattleItems([])}
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-bold text-slate-300 cursor-pointer"
                    >
                      {isEn ? 'Clear' : 'Xóa'}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BATTLE_ITEMS_CATALOG.map((item) => {
                    const selected = battleItems.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`training-item-${item.id}`}
                        onClick={() => toggleBattleItem(item.id)}
                        title={isEn ? item.descriptionEn : item.description}
                        className={`rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-400 bg-emerald-500/20 text-white'
                            : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[10.5px] font-black">
                          <span className="truncate" style={{ color: item.accentHex }}>
                            {isEn ? item.shortNameEn : item.shortName}
                          </span>
                          <span className="font-mono text-[9px] text-amber-300 shrink-0">
                            {item.hotkeyLabel}
                          </span>
                        </div>
                        <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                          {isEn ? item.effectBadgeEn : item.effectBadgeVi}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-400/35 bg-[#080f20] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                  <Users className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Support Assist Squad' : 'Đồng Đội Bổ Trợ'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {([1, 2] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setActiveSlot({ side: 1, role })}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-left cursor-pointer ${
                        activeSlot.side === 1 && activeSlot.role === role
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-slate-700 bg-slate-900/90 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="h-9 w-9 rounded-md overflow-hidden border border-cyan-400/60 shrink-0">
                        <CharacterPortrait id={p1SquadIds[role]} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-black text-amber-300">
                          {isEn ? `Assist ${role}` : `Hỗ Trợ ${role}`}
                        </div>
                        <div className="text-[11px] font-bold text-white truncate">
                          {getLocalizedFighterName(p1SquadIds[role], lang)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="text-[10px] text-slate-400">
                  {isEn
                    ? 'Click an Assist card above to pick support fighters you can summon or tag-switch into battle.'
                    : 'Bấm vào ô Hỗ Trợ để chọn 2 đồng đội ra chiêu tiếp ứng hoặc đổi người trực tiếp trong trận.'}
                </div>
              </div>
            )}

            {/* Dummy Behavior & Training Rules OR MOBA Difficulty */}
            {variant !== 'moba_3v3' ? (
              <div className="rounded-xl border border-white/10 bg-[#080f20] p-3 space-y-2.5">
                <div className="text-xs font-black text-slate-200">
                  {isEn ? 'Dummy & Lab Rules' : 'Hình Nộm & Quy Tắc Tập'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'stand' as const, label: isEn ? 'Stand' : 'Đứng Yên' },
                      { id: 'guard_all' as const, label: isEn ? 'Guard' : 'Đỡ Đòn' },
                      { id: 'auto_parry' as const, label: isEn ? 'Parry' : 'Phản Đòn' },
                      { id: 'jump' as const, label: isEn ? 'Jump' : 'Nhảy' },
                      { id: 'cpu_spar' as const, label: isEn ? 'Spar AI' : 'Đấu AI' },
                    ] as const
                  ).map((dm) => (
                    <button
                      key={dm.id}
                      type="button"
                      data-testid={`training-dummy-${dm.id}`}
                      onClick={() => setDummyMode(dm.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        dummyMode === dm.id
                          ? 'border-amber-400 bg-amber-400 text-stone-950'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {dm.label}
                    </button>
                  ))}
                </div>

                {dummyMode === 'cpu_spar' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400">
                      {isEn ? 'AI Level:' : 'Cấp AI:'}
                    </span>
                    {(
                      [
                        { id: 'rookie' as const, label: isEn ? 'Rookie' : 'Tân Binh' },
                        { id: 'warlord' as const, label: isEn ? 'Warlord' : 'Thất Vũ Hải' },
                        { id: 'yonko' as const, label: isEn ? 'Yonko' : 'Tứ Hoàng' },
                      ] as const
                    ).map((lv) => (
                      <button
                        key={lv.id}
                        type="button"
                        onClick={() => setDifficulty(lv.id)}
                        className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                          difficulty === lv.id
                            ? 'border-rose-400 bg-rose-600 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        {lv.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInfiniteCooldowns((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer flex items-center justify-between gap-1 ${
                      infiniteCooldowns
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <span className="truncate">
                      {isEn ? 'No Cooldowns' : 'Hồi Chiêu Vô Hạn'}
                    </span>
                    <span className="font-mono text-[10px]">
                      {infiniteCooldowns ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartMaxRage((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer flex items-center justify-between gap-1 ${
                      startMaxRage
                        ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    <span className="truncate">
                      {isEn ? '300 Rage + Haki' : 'Đầy 300 Nộ + Haki'}
                    </span>
                    <span className="font-mono text-[10px]">{startMaxRage ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-white/10 bg-[#080f20] p-3 space-y-2">
                <div className="text-xs font-black text-slate-200">
                  {isEn ? 'MOBA Bot Difficulty' : 'Độ Khó Bot 5vs5 MOBA'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'rookie' as const, label: isEn ? 'Rookie' : 'Tân Binh' },
                      { id: 'warlord' as const, label: isEn ? 'Warlord' : 'Thất Vũ Hải' },
                      { id: 'yonko' as const, label: isEn ? 'Yonko' : 'Tứ Hoàng' },
                    ] as const
                  ).map((lv) => (
                    <button
                      key={lv.id}
                      type="button"
                      onClick={() => setDifficulty(lv.id)}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                        difficulty === lv.id
                          ? 'border-rose-400 bg-rose-600 text-white'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lv.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stage / Map Picker */}
            <div className="rounded-xl border border-white/10 bg-[#080f20] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-black text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isEn ? 'Arena / Map' : 'Đấu Trường / Bản Đồ'}</span>
                </span>
                <span className="text-[10px] font-semibold text-amber-300 truncate max-w-[160px]">
                  {variant === 'moba_3v3'
                    ? isEn
                      ? activeThemeMeta.nameEn
                      : activeThemeMeta.nameVi
                    : activeStageLabel}
                </span>
              </div>

              {variant === 'moba_3v3' && (
                <div className="mb-2">
                  <RiftBuildInlinePanel key={p1SquadIds[0]} hero={p1SquadIds[0]} en={isEn} compact />
                </div>
              )}
              {variant === 'moba_3v3' ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {MOBA_MAP_THEMES.map((theme) => {
                    const selected = mobaMapTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setMobaMapTheme(theme.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-bold cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="truncate" style={{ color: theme.accentHex }}>
                          {isEn ? theme.nameEn : theme.nameVi}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate mt-0.5">
                          {isEn ? theme.badgeEn : theme.badgeVi}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {STAGE_ORDER.map((stId) => {
                    const label =
                      STAGE_LABELS_I18N[lang]?.[
                        stId as keyof (typeof STAGE_LABELS_I18N)['vi']
                      ] ??
                      STAGE_LABELS[stId] ??
                      stId;
                    const active = stage === stId;
                    return (
                      <button
                        key={stId}
                        type="button"
                        onClick={() => setStage(stId)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-amber-400 bg-amber-400 text-stone-950'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pet (Arena variants) + Flagship Support */}
            {variant !== 'moba_3v3' && (
              <div className="rounded-xl border border-white/10 bg-[#080f20] p-2.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-black text-pink-300">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Support Pet' : 'Linh Vật Bổ Trợ'}</span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setPetId(null)}
                    className={`shrink-0 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                      petId === null
                        ? 'border-amber-400 bg-amber-400 text-stone-950'
                        : 'border-slate-800 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {isEn ? 'None' : 'Không mang'}
                  </button>
                  {PETS_CATALOG.map((pet) => {
                    const selected = petId === pet.id;
                    const owned = ownedPetsSet.has(pet.id);
                    const lv = owned
                      ? clampPetLevel(profile?.petLevels?.[pet.id] ?? 1)
                      : 1;
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => setPetId(pet.id)}
                        className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <PetThumb modelPath={pet.modelPath} accentHex={pet.visual.accentHex} size={24} dim={!owned} />
                        <span style={{ color: pet.visual.accentHex }}>
                          {getLocalizedPetName(pet.id, pet.nameVi, lang)}
                        </span>
                        <span className="font-mono text-[9px] text-slate-400">
                          {owned ? `Lv.${lv}` : isEn ? 'Trial' : 'Thử'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-[#080f20] p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-sky-300">
                <Anchor className="w-3.5 h-3.5" />
                <span>{isEn ? 'Support Flagship' : 'Chiến Hạm Hỗ Trợ'}</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {SHIPS_WEAKEST_TO_STRONGEST.map((ship) => {
                  const selected = shipId === ship.id;
                  const owned = ownedShipsSet.has(ship.id);
                  const lv = owned
                    ? clampShipLevel(shipState.shipLevels[ship.id] ?? 1)
                    : 1;
                  return (
                    <button
                      key={ship.id}
                      type="button"
                      onClick={() => setShipId(ship.id)}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span>{getLocalizedShipName(ship.id, ship.name, lang)}</span>
                      <span className="font-mono text-[9px] text-slate-400">
                        {owned ? `Lv.${lv}` : isEn ? 'Trial' : 'Thử'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sticky Full-Width Launch Bar */}
      <div className="shrink-0 bg-[#050a16]/94 backdrop-blur-md border-t border-white/10 px-3 sm:px-5 py-2.5 lp:py-1 flex flex-wrap lp:flex-nowrap items-center justify-between gap-3">
        <div className="text-xs text-slate-300 truncate min-w-0 flex max-sm:hidden items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            {p1LeadName} vs {p2LeadName} ·{' '}
            {variant === 'moba_3v3'
              ? '5vs5 MOBA'
              : variant === 'arena_3v3'
                ? isEn
                  ? '3 Heroes, taking turns'
                  : '3 Tướng Tag'
                : '1vs1'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 ml-auto max-sm:w-full">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-300 cursor-pointer"
          >
            {isEn ? 'Back' : 'Quay Lại'}
          </button>
          <button
            type="button"
            data-testid="training-confirm-launch-btn"
            onClick={handleConfirm}
            className="inline-flex max-sm:flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 hover:brightness-110 px-6 py-2 text-xs sm:text-sm font-black text-slate-950 shadow-[0_6px_22px_rgba(34,211,238,0.38)] cursor-pointer"
          >
            <span>{isEn ? '🥊 Enter Training Lab' : '🥊 Vào Đấu Tập Ngay'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
