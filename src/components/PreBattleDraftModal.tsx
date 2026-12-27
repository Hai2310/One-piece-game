import { RiftBuildInlinePanel } from './RiftBuilds';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Check,
  Clock,
  Crown,
  Lock,
  RotateCcw,
  RotateCw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Swords,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SpellIcon, PetThumb } from './DraftIcons';
import { prefetchSkinModels } from './skinPrefetch';
import { HeroRoleChips } from './DraftIcons';
import { getHeroRole, type HeroRole } from '../../shared/heroRoles';
import {
  ALL_FIGHTER_IDS,
  FIGHTER_CATALOG,
  getSkinsForFighter,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  SHIPS_WEAKEST_TO_STRONGEST,
  buildSortedTeamShipPool,
  clampShipLevel,
  computeShipCombatBonuses,
  isValidShipId,
  type ShipId,
} from '../../shared/shipsCatalog';
import {
  INITIAL_BOUNTY_ELO,
  MOBA_MAP_THEMES,
  MOBA_SUMMONER_SPELLS,
  type MobaMapThemeId,
} from '../../shared/combatConstants';
import type { MobaSummonerSpellId } from '../../shared/protocol';
import {
  PETS_CATALOG,
  clampPetLevel,
  getPetById,
  type PetId,
} from '../../shared/petsCatalog';
import {
  BATTLE_ITEMS_CATALOG,
  type BattleItemId,
} from '../../shared/battleItemsCatalog';
import type { ClientUserProfile } from '../network/LiveOpsClient';
import type { AIDifficulty } from '../game/types';
import { CharacterPortrait } from './FighterEmblem';
import { SkinVisualThumbnail } from './SkinVisualThumbnail';
import { DraggableHorizontalStrip } from './DraggableHorizontalStrip';
import { HeroStageArea } from '../ui/HeroStageArea';
import type { StageArea } from '../game/CameraRig';
import { getShipLocalizedText, resolveProfileShipState } from './ShipDockModal';
import { useI18n } from '../i18n';
import {
  getLocalizedFighterName,
  getLocalizedPetName,
  getLocalizedShipName,
  getLocalizedSkinName,
  getShortSkinName,
} from '../i18n/catalogLocalization';
import {
  TeamShipVotingCouncilPanel,
  inferSquadmateShipInventory,
  type RoomShipChatMessage,
  type TeamShipMemberInput,
} from './RankedSubScreens';

export type OfflineDraftMode =
  | 'solo_ai'
  | 'local_pvp'
  | 'treasure_2v2'
  | 'moba_3v3'
  | 'arcade'
  | 'survival'
  | 'boss_rush';

export interface PreBattleDraftResult {
  p1FighterId: FighterId;
  p1SkinId: string;
  p1SquadIds: [FighterId, FighterId, FighterId];
  team1ShipId: ShipId;
  team1ShipLevel: number;
  team2ShipId: ShipId;
  team2ShipLevel: number;
  wasRandomized: boolean;
  selectedPetId: PetId | null;
  selectedSummonerSpellId: MobaSummonerSpellId;
  selectedBattleItemIds: BattleItemId[];
  selectedMobaMapTheme: MobaMapThemeId;
}

export interface PreBattleDraftModalProps {
  open: boolean;
  mode: OfflineDraftMode;
  teamSize: 1 | 2 | 3;
  initialP1FighterId: FighterId;
  initialP1SkinId?: string;
  initialP1SquadIds: [FighterId, FighterId, FighterId];
  initialP2FighterId: FighterId;
  initialP2SquadIds: [FighterId, FighterId, FighterId];
  initialMobaMapTheme?: MobaMapThemeId;
  initialSummonerSpellId?: MobaSummonerSpellId;
  initialBattleItemIds?: BattleItemId[];
  mobaBotPreset?: 'normal' | 'easy_tutorial';
  difficulty?: AIDifficulty;
  profile: ClientUserProfile | null;
  isEn?: boolean;
  onCancel: () => void;
  onConfirmLaunch: (result: PreBattleDraftResult) => void;
  onOpenShipDock?: () => void;
  onPreviewHero3D?: (fighterId: FighterId, skinId?: string) => void;
  onRotateModel?: (deltaYaw: number) => void;
  onZoomModel?: (deltaZoom: number) => void;
  onResetZoom?: () => void;
  /** The part of the screen left free for the 3D hero, so the camera can put the hero there. */
  onStageArea?: (area: StageArea | null) => void;
}

const OFFLINE_MODE_LABELS: Record<OfflineDraftMode, { vi: string; en: string }> = {
  solo_ai: { vi: 'Đấu Với AI', en: 'VS AI Skirmish' },
  local_pvp: { vi: '2P Cùng Máy', en: '2P Local Duel' },
  treasure_2v2: { vi: '2v2 Cướp Kho Báu', en: '2v2 Treasure Brawl' },
  moba_3v3: { vi: '5v5 MOBA Grand Line', en: '5v5 MOBA Grand Line' },
  arcade: { vi: 'Vượt Ải Arcade', en: 'Arcade Ladder' },
  survival: { vi: 'Sinh Tồn Grand Line', en: 'Survival Run' },
  boss_rush: { vi: 'Thử Thách Tứ Hoàng', en: 'Yonko Boss Rush' },
};

function pickAiOpponentShip(
  p2FighterId: FighterId,
  difficulty: AIDifficulty = 'warlord'
): { shipId: ShipId; level: number } {
  for (let i = SHIPS_WEAKEST_TO_STRONGEST.length - 1; i >= 0; i--) {
    const entry = SHIPS_WEAKEST_TO_STRONGEST[i];
    if (entry.synergyFighters.includes(p2FighterId)) {
      return {
        shipId: entry.id,
        level: difficulty === 'yonko' ? 8 : difficulty === 'warlord' ? 5 : 2,
      };
    }
  }
  const idx =
    difficulty === 'yonko'
      ? SHIPS_WEAKEST_TO_STRONGEST.length - 1
      : difficulty === 'warlord'
        ? Math.min(SHIPS_WEAKEST_TO_STRONGEST.length - 1, 5)
        : 1;
  const fallback = SHIPS_WEAKEST_TO_STRONGEST[idx] ?? SHIPS_WEAKEST_TO_STRONGEST[0];
  return {
    shipId: fallback.id,
    level: difficulty === 'yonko' ? 8 : difficulty === 'warlord' ? 5 : 2,
  };
}

export const PreBattleDraftModal: React.FC<PreBattleDraftModalProps> = ({
  open,
  mode,
  teamSize,
  initialP1FighterId,
  initialP1SkinId = 'skin_default',
  initialP1SquadIds,
  initialP2FighterId,
  initialP2SquadIds,
  initialMobaMapTheme = 'grandline_classic',
  initialSummonerSpellId = 'flash',
  initialBattleItemIds,
  mobaBotPreset = 'normal',
  difficulty = 'warlord',
  profile,
  isEn: isEnProp,
  onCancel,
  onConfirmLaunch,
  onOpenShipDock,
  onPreviewHero3D,
  onRotateModel,
  onZoomModel,
  onResetZoom,
  onStageArea,
}) => {
  const { lang, isEn: i18nIsEn } = useI18n();
  const isEn = isEnProp ?? i18nIsEn;
  const [phase, setPhase] = useState<'HERO_PICK' | 'SHIP_DRAFT'>('HERO_PICK');
  const [selectedFighter, setSelectedFighter] = useState<FighterId>(initialP1FighterId);
  const [selectedSkin, setSelectedSkin] = useState<string>(initialP1SkinId);
  const [heroPanelTab, setHeroPanelTab] = useState<'heroes' | 'loadout'>('heroes');
  const [selectedPetId, setSelectedPetId] = useState<PetId | null>(
    (profile?.equippedPetId as PetId | null) ?? null
  );
  const [selectedSummonerSpellId, setSelectedSummonerSpellId] =
    useState<MobaSummonerSpellId>(initialSummonerSpellId);
  const [selectedBattleItemIds, setSelectedBattleItemIds] = useState<BattleItemId[]>(
    initialBattleItemIds && initialBattleItemIds.length > 0
      ? initialBattleItemIds.slice(0, 2)
      : ['item_sanji_meat']
  );
  const [selectedMobaMapTheme, setSelectedMobaMapTheme] =
    useState<MobaMapThemeId>(initialMobaMapTheme);
  const [roleFilter, setRoleFilter] = useState<HeroRole | 'ALL'>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'UNLOCKED' | 'TOP_SSS' | 'HIGH_SS_S'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [shipScope, setShipScope] = useState<'OWNED' | 'ALL'>('OWNED');

  const ownedPetIds = useMemo(
    () =>
      new Set<string>(
        profile?.ownedPets ?? (profile?.equippedPetId ? [profile.equippedPetId] : [])
      ),
    [profile?.equippedPetId, profile?.ownedPets]
  );

  const ownedSkinsForSelected = useMemo(() => {
    const fighterSkins = getSkinsForFighter(selectedFighter);
    return fighterSkins.filter(
      (sk) => sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id))
    );
  }, [profile?.ownedSkins, selectedFighter]);

  useEffect(() => {
    prefetchSkinModels(ownedSkinsForSelected.map((sk) => sk.id));
  }, [ownedSkinsForSelected]);

  useEffect(() => {
    if (!ownedSkinsForSelected.some((sk) => sk.id === selectedSkin)) {
      const preferred = profile?.loadouts[selectedFighter]?.equippedSkinId ?? 'skin_default';
      const fallback = ownedSkinsForSelected.some((sk) => sk.id === preferred)
        ? preferred
        : 'skin_default';
      setSelectedSkin(fallback);
    }
  }, [ownedSkinsForSelected, profile?.loadouts, selectedFighter, selectedSkin]);

  const shipState = useMemo(() => resolveProfileShipState(profile), [profile]);
  const [selectedShipId, setSelectedShipId] = useState<ShipId>(shipState.equippedShipId);
  const [countdownSec, setCountdownSec] = useState<number>(60);
  const [playerLockedShip, setPlayerLockedShip] = useState<boolean>(false);
  const [aiLockedShip, setAiLockedShip] = useState<boolean>(false);
  const [teamVotes, setTeamVotes] = useState<Record<string, string>>({});
  const [teamChat, setTeamChat] = useState<RoomShipChatMessage[]>([]);
  const [randomNotice, setRandomNotice] = useState<string | null>(null);

  const hasLaunchedRef = useRef<boolean>(false);
  const wasOpenRef = useRef<boolean>(false);
  const timeoutLaunchTimerRef = useRef<number | null>(null);
  const previewStageDragRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });

  useEffect(() => {
    if (!open || phase !== 'HERO_PICK') return;
    onPreviewHero3D?.(selectedFighter, selectedSkin);
  }, [onPreviewHero3D, open, phase, selectedFighter, selectedSkin]);

  const aiOpponentShip = useMemo(
    () => pickAiOpponentShip(initialP2FighterId, difficulty),
    [difficulty, initialP2FighterId]
  );

  // Reset modal state cleanly ONLY on closed -> open transition so 3D preview HUD updates never overwrite picks
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    hasLaunchedRef.current = false;
    if (timeoutLaunchTimerRef.current !== null) {
      window.clearTimeout(timeoutLaunchTimerRef.current);
      timeoutLaunchTimerRef.current = null;
    }
    setPhase('HERO_PICK');
    setHeroPanelTab('heroes');
    setSelectedFighter(initialP1FighterId);
    setSelectedSkin(initialP1SkinId || 'skin_default');
    setSelectedPetId((profile?.equippedPetId as PetId | null) ?? null);
    setSelectedSummonerSpellId(initialSummonerSpellId || 'flash');
    setSelectedBattleItemIds(
      initialBattleItemIds && initialBattleItemIds.length > 0
        ? initialBattleItemIds.slice(0, 2)
        : ['item_sanji_meat']
    );
    setSelectedMobaMapTheme(initialMobaMapTheme || 'grandline_classic');
    setTierFilter('ALL');
    setSearchQuery('');
    setSelectedShipId(shipState.equippedShipId);
    setCountdownSec(60);
    setPlayerLockedShip(false);
    setAiLockedShip(false);
    setTeamVotes({});
    setTeamChat([]);
    setRandomNotice(null);
  }, [
    initialBattleItemIds,
    initialMobaMapTheme,
    initialP1FighterId,
    initialP1SkinId,
    initialSummonerSpellId,
    open,
    profile?.equippedPetId,
    shipState.equippedShipId,
  ]);

  useEffect(() => {
    return () => {
      if (timeoutLaunchTimerRef.current !== null) {
        window.clearTimeout(timeoutLaunchTimerRef.current);
      }
    };
  }, []);

  const playableIds = useMemo(
    () =>
      new Set<FighterId>([
        'luffy',
        ...(profile?.ownedFighters ?? []),
        ...(profile?.weeklyFreeFighters ?? []),
      ]),
    [profile?.ownedFighters, profile?.weeklyFreeFighters]
  );

  const p1SquadIds: [FighterId, FighterId, FighterId] = useMemo(
    () => [selectedFighter, initialP1SquadIds[1], initialP1SquadIds[2]],
    [initialP1SquadIds, selectedFighter]
  );

  const myUid = profile?.uid ?? 'offline_captain_p1';
  const myUsername = profile?.username ?? (isEn ? 'Captain (You)' : 'Thuyền Trưởng (Bạn)');

  const teamMembers: TeamShipMemberInput[] = useMemo(() => {
    if (teamSize === 1) return [];
    const me: TeamShipMemberInput = {
      uid: myUid,
      username: myUsername,
      fighterId: p1SquadIds[0],
      bountyElo: profile?.bountyElo ?? INITIAL_BOUNTY_ELO,
      isBot: false,
      ownedShips: shipState.ownedShips,
      shipLevels: shipState.shipLevels,
      equippedShipId: shipState.equippedShipId,
      equippedShipLevel: shipState.shipLevels[shipState.equippedShipId] ?? 1,
    };

    const list: TeamShipMemberInput[] = [me];
    const ally2Id = p1SquadIds[1] ?? 'zoro';
    const ally2Cat = FIGHTER_CATALOG[ally2Id] ?? FIGHTER_CATALOG.zoro;
    const ally2Name = getLocalizedFighterName(ally2Id, lang);
    list.push(
      inferSquadmateShipInventory({
        uid: `offline_ally2_${ally2Id}`,
        username: isEn ? `${ally2Name} (Ally #2)` : `${ally2Name} (Đồng Đội #2)`,
        fighterId: ally2Id,
        bountyElo: ally2Cat.loreBounty ?? 1_111_000_000,
        isBot: true,
        enrichCanonForAi: true,
      })
    );

    if (teamSize >= 3) {
      const ally3Id = p1SquadIds[2] ?? 'sanji';
      const ally3Cat = FIGHTER_CATALOG[ally3Id] ?? FIGHTER_CATALOG.sanji;
      const ally3Name = getLocalizedFighterName(ally3Id, lang);
      list.push(
        inferSquadmateShipInventory({
          uid: `offline_ally3_${ally3Id}`,
          username: isEn ? `${ally3Name} (Ally #3)` : `${ally3Name} (Đồng Đội #3)`,
          fighterId: ally3Id,
          bountyElo: ally3Cat.loreBounty ?? 1_032_000_000,
          isBot: true,
          enrichCanonForAi: true,
        })
      );
    }
    return list;
  }, [
    isEn,
    lang,
    myUid,
    myUsername,
    p1SquadIds,
    profile?.bountyElo,
    shipState.equippedShipId,
    shipState.ownedShips,
    shipState.shipLevels,
    teamSize,
  ]);

  const teamPool = useMemo(() => buildSortedTeamShipPool(teamMembers), [teamMembers]);

  const resolveShipLevelForP1 = useCallback(
    (shipId: ShipId): number => {
      if (teamSize > 1) {
        const match = teamPool.find((p) => p.shipId === shipId);
        if (match) return clampShipLevel(match.level);
      }
      return clampShipLevel(shipState.shipLevels[shipId] ?? 1);
    },
    [shipState.shipLevels, teamPool, teamSize]
  );

  const commitLaunch = useCallback(
    (finalShipId: ShipId, wasRandomized: boolean) => {
      if (hasLaunchedRef.current) return;
      hasLaunchedRef.current = true;
      onConfirmLaunch({
        p1FighterId: selectedFighter,
        p1SkinId: selectedSkin,
        p1SquadIds,
        team1ShipId: finalShipId,
        team1ShipLevel: resolveShipLevelForP1(finalShipId),
        team2ShipId: aiOpponentShip.shipId,
        team2ShipLevel: aiOpponentShip.level,
        wasRandomized,
        selectedPetId,
        selectedSummonerSpellId,
        selectedBattleItemIds,
        selectedMobaMapTheme,
      });
    },
    [
      aiOpponentShip.level,
      aiOpponentShip.shipId,
      onConfirmLaunch,
      p1SquadIds,
      resolveShipLevelForP1,
      selectedBattleItemIds,
      selectedFighter,
      selectedMobaMapTheme,
      selectedPetId,
      selectedSkin,
      selectedSummonerSpellId,
    ]
  );

  // Phase 2: AI Opponent auto-locks after ~3.5s
  useEffect(() => {
    if (!open || phase !== 'SHIP_DRAFT' || aiLockedShip) return;
    const aiTimer = window.setTimeout(() => {
      setAiLockedShip(true);
    }, 3500);
    return () => window.clearTimeout(aiTimer);
  }, [aiLockedShip, open, phase]);

  // Both hero and flagship stages have a one-minute selection window.
  useEffect(() => {
    if (!open || randomNotice) return;
    if (countdownSec <= 0 && phase === 'HERO_PICK') {
      setPhase('SHIP_DRAFT');
      setCountdownSec(60);
      return;
    }
    if (phase !== 'SHIP_DRAFT') {
      const tick = window.setTimeout(() => setCountdownSec(prev => Math.max(0, prev - 1)), 1000);
      return () => window.clearTimeout(tick);
    }
    if (countdownSec <= 0) {
      const candidatePool: ShipId[] =
        teamSize > 1 && teamPool.length > 0
          ? teamPool.map((c) => c.shipId)
          : shipState.ownedShips.length > 0
            ? shipState.ownedShips
            : [DEFAULT_STARTER_SHIP_ID];
      const randomPick =
        candidatePool[Math.floor(Math.random() * candidatePool.length)] ?? DEFAULT_STARTER_SHIP_ID;
      const pickedEntry = SHIPS_CATALOG[randomPick] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID];
      const pickedShipName = getLocalizedShipName(randomPick, pickedEntry.name, lang);

      setSelectedShipId(randomPick);
      setPlayerLockedShip(true);
      setAiLockedShip(true);
      setRandomNotice(
        isEn
          ? `🎲 Time's up! Randomly selected flagship ${pickedShipName}!`
          : `🎲 Hết giờ! Hệ thống chọn ngẫu nhiên chiến hạm ${pickedShipName}!`
      );

      timeoutLaunchTimerRef.current = window.setTimeout(() => {
        commitLaunch(randomPick, true);
      }, 1050);
      return;
    }

    const tick = window.setTimeout(() => {
      setCountdownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(tick);
  }, [
    commitLaunch,
    countdownSec,
    isEn,
    lang,
    open,
    phase,
    randomNotice,
    shipState.ownedShips,
    teamPool,
    teamSize,
  ]);

  if (!open) return null;

  const filteredFighters = ALL_FIGHTER_IDS.filter((fid) => {
    const cat = FIGHTER_CATALOG[fid];
    if (!cat) return false;
    if (roleFilter !== 'ALL' && getHeroRole(fid) !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const locName = getLocalizedFighterName(fid, lang).toLowerCase();
      if (
        !cat.commercialName.toLowerCase().includes(q) &&
        !locName.includes(q) &&
        !fid.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (tierFilter === 'UNLOCKED') return playableIds.has(fid);
    if (tierFilter === 'TOP_SSS') return cat.tier === 'SSS+' || cat.tier === 'SSS';
    if (tierFilter === 'HIGH_SS_S') return cat.tier === 'SS' || cat.tier === 'S';
    return true;
  }).sort((a, b) => {
    const rank: Record<ExcitementTier, number> = {
      'SSS+': 6, SSS: 5, SS: 4, S: 3, A: 2, B: 1, C: 0,
    };
    // Heroes that can be picked come first: a new player owns only a few of them.
    const ready = Number(playableIds.has(b)) - Number(playableIds.has(a));
    return ready || rank[FIGHTER_CATALOG[b].tier] - rank[FIGHTER_CATALOG[a].tier];
  });

  const handleLockShipNow = () => {
    if (playerLockedShip || hasLaunchedRef.current) return;
    const finalShipId = isValidShipId(selectedShipId) ? selectedShipId : DEFAULT_STARTER_SHIP_ID;
    setPlayerLockedShip(true);
    setAiLockedShip(true);
    commitLaunch(finalShipId, false);
  };

  const p1Meta = FIGHTER_CATALOG[selectedFighter] ?? FIGHTER_CATALOG.luffy;
  const p2Meta = FIGHTER_CATALOG[initialP2FighterId] ?? FIGHTER_CATALOG.kaido;
  const p1DisplayName = getLocalizedFighterName(selectedFighter, lang);
  const p2DisplayName = getLocalizedFighterName(initialP2FighterId, lang);
  const modeLabel = isEn ? OFFLINE_MODE_LABELS[mode].en : OFFLINE_MODE_LABELS[mode].vi;
  const scaleBadge = mode === 'moba_3v3' ? '5vs5' : teamSize === 1 ? '1vs1' : teamSize === 2 ? '2vs2' : '3P';

  return (
    <div
      data-testid="prebattle-draft-modal"
      className="fixed inset-0 z-[75] pointer-events-auto w-screen h-screen overflow-hidden flex flex-col bg-transparent text-slate-100"
    >
      {/* Top Opaque Draft Bar */}
      <div className="shrink-0 border-b border-amber-400/25 bg-[#060b16]/95 backdrop-blur-md px-3 sm:px-6 py-2.5 lp:py-1 flex flex-wrap max-sm:flex-nowrap lp:flex-nowrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex flex-wrap items-center gap-2.5 sm:gap-4">
          <div className="min-w-0">
            <div className="flex lp:hidden flex-wrap items-center gap-1.5 text-xs font-bold text-amber-300">
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-black uppercase">
                <Swords className="w-3 h-3" />
                <span>
                  {modeLabel} · {scaleBadge}
                </span>
              </span>
              {teamSize === 3 && (
                <span
                  data-testid="prebattle-moba-chip"
                  className="hidden sm:inline-flex items-center gap-1 rounded-md border border-emerald-400/45 bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200"
                >
                  {isEn
                    ? '20 Turrets · Stealth Brush · Destroy Core Nexus'
                    : '20 Trụ · Bụi Ẩn Thân · Phá Trụ Chính'}
                </span>
              )}
            </div>
            <h2 className="mt-0.5 lp:mt-0 font-display text-base sm:text-xl lp:text-sm font-black text-white uppercase tracking-wide line-clamp-2 sm:line-clamp-1 max-sm:text-sm max-sm:leading-snug">
              {phase === 'HERO_PICK'
                ? isEn
                  ? 'Step 1 · Pick Fighter & Outfit'
                  : 'Bước 1 · Chọn Tướng & Trang Phục'
                : isEn
                  ? 'Step 2 · Pick Flagship (60s)'
                  : 'Bước 2 · Chọn Chiến Hạm (60s)'}
            </h2>
          </div>

          {/* Inline 2-Step Phase Stepper */}
          <div className="hidden md:flex lp:hidden items-center gap-2 rounded-xl border border-white/10 bg-[#0b1224] p-1">
            <div
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-black ${
                phase === 'HERO_PICK'
                  ? 'border border-amber-400/75 bg-amber-400/15 text-amber-200'
                  : 'border border-emerald-400/55 bg-emerald-500/15 text-emerald-200'
              }`}
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/40 font-mono text-[10px]">
                {phase === 'SHIP_DRAFT' ? <Check className="w-3 h-3" /> : '1'}
              </span>
              <span>{isEn ? 'Hero Pick (60s)' : 'Chọn Tướng (60s)'}</span>
            </div>

            <div
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-black ${
                phase === 'SHIP_DRAFT'
                  ? 'border border-cyan-400/75 bg-cyan-500/20 text-cyan-100'
                  : 'border border-slate-800 bg-slate-950/60 text-slate-400'
              }`}
            >
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/40 font-mono text-[10px]">
                2
              </span>
              <span>{isEn ? 'Flagship (60s)' : 'Chiến Hạm (60s)'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(
            <div
              data-testid={phase === 'SHIP_DRAFT' ? 'prebattle-ship-countdown' : 'prebattle-hero-countdown'}
              className={`rounded-xl border px-3.5 py-1 lp:flex lp:items-center lp:gap-2 lp:py-0 text-center ${
                countdownSec <= 5
                  ? 'border-rose-400 bg-rose-950/80'
                  : 'border-amber-400/60 bg-slate-950'
              }`}
            >
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                {phase === 'SHIP_DRAFT' ? (isEn ? 'FLAGSHIP' : 'CHIẾN HẠM') : (isEn ? 'HERO' : 'CHỌN TƯỚNG')}
              </div>
              <div
                className={`font-mono text-lg sm:text-xl font-black tabular-nums leading-tight ${
                  countdownSec <= 5 ? 'text-rose-300 animate-pulse' : 'text-amber-300'
                }`}
              >
                {countdownSec}s
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onCancel}
            aria-label={isEn ? 'Close Draft' : 'Đóng'}
            className="rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PHASE 1: HERO_PICK (Full-Screen Split: Left Live 3D Showcase | Right Clean Hero Roster & Controls) */}
      {phase === 'HERO_PICK' ? (
        <div className="flex-1 min-h-0 flex flex-col lp:flex-row lg:grid lg:grid-cols-12 overflow-hidden">
          {/* Left Stage: Transparent Live 3D Demo Showcase */}
          <div
            data-testid="prebattle-hero-3d-stage"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              previewStageDragRef.current = { active: true, lastX: e.clientX };
            }}
            onPointerMove={(e) => {
              if (!previewStageDragRef.current.active) return;
              const dx = e.clientX - previewStageDragRef.current.lastX;
              previewStageDragRef.current.lastX = e.clientX;
              if (Math.abs(dx) > 0.5) onRotateModel?.(dx * 0.014);
            }}
            onPointerUp={() => {
              previewStageDragRef.current.active = false;
            }}
            onPointerLeave={() => {
              previewStageDragRef.current.active = false;
            }}
            onWheel={(e) => {
              onZoomModel?.(e.deltaY > 0 ? 0.14 : -0.14);
            }}
            className="relative h-[240px] sm:h-[280px] lp:h-auto lp:w-[36%] lg:w-auto lg:h-full lg:col-span-5 shrink-0 flex flex-col justify-between p-3 sm:p-4 lp:p-1.5 select-none cursor-grab active:cursor-grabbing bg-gradient-to-b from-[#060b16]/35 via-transparent to-[#060b16]/85"
          >
            {/* Phones and tablets: the hero on the left, name, camera and outfits on the right */}
            <HeroStageArea onArea={onStageArea} className="lg:hidden absolute inset-y-2 left-1 w-[44%]" />
            {/* Top-left Hero Plate + Camera Controls */}
            <div className="flex flex-wrap items-start justify-between gap-2 max-lg:self-end max-lg:w-[54%] pointer-events-none">
              <div className="rounded-2xl border border-amber-400/35 bg-[#070e1f]/80 backdrop-blur-md px-3.5 py-2 lp:px-2.5 lp:py-1 shadow-lg max-w-[68%] max-sm:max-w-full max-sm:w-full max-sm:py-1.5 lp:max-w-full lp:w-full">
                <div className="flex items-center gap-2">
                  <span className="rounded px-1.5 py-0.5 text-[10px] font-black uppercase bg-amber-400 text-stone-950">
                    {p1Meta.tier}
                  </span>
                  <span className="lp:hidden text-[10px] font-bold text-cyan-300 uppercase tracking-wider truncate">
                    {isEn ? 'Live 3D Preview' : 'Xem Thử 3D'}
                  </span>
                </div>
                <div className="mt-0.5 font-display text-base sm:text-xl lp:text-sm leading-tight font-black text-white line-clamp-2 sm:line-clamp-1 lp:line-clamp-2">
                  {p1DisplayName}
                </div>
                <div className="lp:hidden max-sm:hidden text-[11px] font-bold text-amber-200/90 truncate">
                  {selectedSkin === 'skin_default'
                    ? isEn
                      ? 'Default Outfit'
                      : 'Trang Phục Nguyên Bản'
                    : getLocalizedSkinName(
                        selectedSkin,
                        ownedSkinsForSelected.find((sk) => sk.id === selectedSkin)?.name ?? selectedSkin,
                        lang
                      )}
                </div>
              </div>

              {/* Camera Toolbar */}
              <div className="pointer-events-auto flex lp:hidden items-center gap-1 max-sm:gap-0 max-sm:ml-auto rounded-xl border border-white/15 bg-[#070e1f]/85 backdrop-blur-md p-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => onRotateModel?.(-0.45)}
                  title={isEn ? 'Rotate Left' : 'Xoay Trái'}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-amber-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRotateModel?.(0.45)}
                  title={isEn ? 'Rotate Right' : 'Xoay Phải'}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-amber-300 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoomModel?.(-0.2)}
                  title={isEn ? 'Zoom In' : 'Phóng To'}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-cyan-300 cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoomModel?.(0.2)}
                  title={isEn ? 'Zoom Out' : 'Thu Nhỏ'}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 hover:text-cyan-300 cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onResetZoom?.()}
                  title={isEn ? 'Reset Camera' : 'Mặc Định'}
                  className="rounded-lg px-2 py-1 text-[10px] font-black text-amber-200 hover:bg-amber-400/15 cursor-pointer"
                >
                  {isEn ? 'Reset' : 'Đặt Lại'}
                </button>
              </div>
            </div>

            {/* Bottom Outfit Selector Strip Floating Over Stage Floor */}
            <div className="pointer-events-auto space-y-1.5 max-lg:self-end max-lg:w-[54%]">
              <div className="flex lp:hidden max-sm:hidden items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 drop-shadow">
                  <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>
                    {isEn ? 'Outfits' : 'Trang Phục'} ({ownedSkinsForSelected.length})
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-slate-300/90">
                  {isEn ? 'Drag to rotate · Scroll to zoom' : 'Kéo để xoay · Cuộn để thu phóng'}
                </span>
              </div>

              <DraggableHorizontalStrip
                testId="prebattle-hero-skin-strip"
                ariaLabel={isEn ? 'Select Hero Outfit' : 'Chọn Trang Phục Tướng'}
              >
                {ownedSkinsForSelected.map((sk) => {
                  const isActive = selectedSkin === sk.id;
                  const shortName = getShortSkinName(sk, lang);
                  const fullSkinName =
                    sk.id === 'skin_default'
                      ? isEn
                        ? 'Default Outfit'
                        : sk.name
                      : getLocalizedSkinName(sk.id, sk.name, lang);
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => {
                        prefetchSkinModels([sk.id], true);
                        setSelectedSkin(sk.id);
                      }}
                      onPointerEnter={() => prefetchSkinModels([sk.id], true)}
                      title={fullSkinName}
                      className={`group relative w-[98px] shrink-0 overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer flex flex-col bg-[#091122] ${
                        isActive
                          ? 'border-amber-400 ring-2 ring-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                          : 'border-white/15 hover:border-amber-300/60'
                      }`}
                    >
                      <div className="relative w-full h-[64px] bg-slate-950 overflow-hidden">
                        <SkinVisualThumbnail
                          skin={sk}
                          fighterId={selectedFighter}
                          size="md"
                          active={isActive}
                          className="!w-full !h-full"
                        />
                        {isActive && (
                          <span className="absolute top-1 left-1 z-20 inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber-100 bg-amber-400 text-stone-950 shadow">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="px-1.5 py-1 bg-[#0b1326] border-t border-white/10">
                        <div
                          className={`truncate text-[10px] font-bold ${
                            isActive ? 'text-amber-200' : 'text-slate-200'
                          }`}
                        >
                          {shortName}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </DraggableHorizontalStrip>
            </div>
          </div>

          {/* Right Panel: VS Matchup, Army Faction, Filters & Non-Overlapping Hero Roster */}
          <div className="flex-1 min-h-0 min-w-0 lg:col-span-7 flex flex-col border-t lg:border-t-0 lg:border-l lp:border-t-0 lp:border-l border-white/15 bg-[#070d1c]/92 backdrop-blur-md">
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 lp:p-2 space-y-3.5 max-sm:space-y-2.5 lp:space-y-1.5 lp:flex lp:flex-col lp:[&>*]:shrink-0">
              {/* Compact VS Matchup Strip */}
              <div className="grid lp:hidden max-sm:grid-cols-[1fr_auto_1fr] md:grid-cols-11 items-center gap-2.5 max-sm:gap-1.5 rounded-2xl border border-white/10 bg-[#0b1326] p-2.5 max-sm:p-1.5">
                {/* Team 1 */}
                <div className="md:col-span-5 flex items-center gap-2.5 max-sm:gap-1.5 rounded-xl border border-cyan-400/50 bg-gradient-to-r from-[#0b1f38] to-[#0b1326] p-2 max-sm:p-1.5 min-w-0">
                  <div className="h-11 w-11 max-sm:h-8 max-sm:w-8 rounded-lg overflow-hidden border-2 border-amber-300 bg-slate-950 shrink-0">
                    <CharacterPortrait id={selectedFighter} className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex max-sm:hidden flex-wrap items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-cyan-300">
                      <span>
                        {isEn ? 'YOUR SQUAD' : 'ĐỘI CỦA BẠN'} ({scaleBadge})
                      </span>
                    </div>
                    <div className="font-display text-sm font-black text-white truncate">
                      {myUsername}
                    </div>
                    <div className="text-[11px] font-bold text-amber-200 truncate">
                      {p1DisplayName} · {p1Meta.tier}
                    </div>
                  </div>
                </div>

                <div className="md:col-span-1 flex items-center justify-center font-display text-base font-black text-amber-400">
                  VS
                </div>

                {/* Team 2 */}
                <div className="md:col-span-5 flex items-center gap-2.5 max-sm:gap-1.5 rounded-xl border border-rose-400/50 bg-gradient-to-r from-[#261020] to-[#110a18] p-2 max-sm:p-1.5 min-w-0">
                  <div className="h-11 w-11 max-sm:h-8 max-sm:w-8 rounded-lg overflow-hidden border-2 border-rose-400 bg-slate-950 shrink-0">
                    <CharacterPortrait id={initialP2FighterId} className="w-full h-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex max-sm:hidden flex-wrap items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-rose-300">
                      <span>
                        {mode === 'local_pvp'
                          ? isEn
                            ? 'PLAYER 2'
                            : 'NGƯỜI CHƠI 2'
                          : isEn
                            ? 'AI OPPONENT'
                            : 'ĐỐI THỦ AI'}{' '}
                        ({scaleBadge})
                      </span>
                    </div>
                    <div className="font-display text-sm font-black text-white truncate">
                      {mode === 'local_pvp'
                        ? isEn
                          ? 'Local Challenger P2'
                          : 'Đối Thủ Cùng Máy P2'
                        : `${p2DisplayName} (AI)`}
                    </div>
                    <div className="text-[11px] font-bold text-rose-200 truncate">
                      {p2DisplayName} · {initialP2SquadIds.length > 1 ? scaleBadge : p2Meta.tier}
                    </div>
                  </div>
                </div>
              </div>


              {/* Right Sub-View Tabs: Heroes vs Support & Pets */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/10">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="prebattle-tab-heroes"
                    onClick={() => setHeroPanelTab('heroes')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                      heroPanelTab === 'heroes'
                        ? 'border-amber-400 bg-amber-400 text-stone-950 shadow'
                        : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Select Hero' : 'Chọn Tướng'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="prebattle-tab-loadout"
                    onClick={() => setHeroPanelTab('loadout')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                      heroPanelTab === 'loadout'
                        ? 'border-cyan-400 bg-cyan-400 text-stone-950 shadow'
                        : 'border-cyan-500/40 bg-cyan-950/40 text-cyan-200 hover:border-cyan-400/75'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {mode === 'moba_3v3'
                        ? isEn
                          ? 'Support, Pet & Map'
                          : 'Bổ Trợ, Linh Vật & Bản Đồ'
                        : isEn
                          ? 'Support & Pet'
                          : 'Bổ Trợ & Linh Vật'}
                    </span>
                  </button>
                </div>
                {mode === 'moba_3v3' && mobaBotPreset === 'easy_tutorial' && (
                  <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-black text-emerald-200">
                    {isEn ? 'Friendly Practice Bot' : 'Bot Tập Luyện Dễ Chơi'}
                  </span>
                )}
              </div>

              {heroPanelTab === 'heroes' ? (
                <>
                  {/* On a phone held sideways all filters share one line that scrolls. */}
                  <div className="flex flex-col gap-3.5 max-sm:gap-2 lp:flex-row lp:gap-1.5 lp:overflow-x-auto no-scrollbar lp:[&>*]:shrink-0 lp:[&>*]:flex-nowrap lp:[&_button]:whitespace-nowrap">
                  <HeroRoleChips value={roleFilter} onChange={setRoleFilter} isEn={isEn} />
                  {/* Tier Filter & Search Bar */}
                  <div className="lp:order-first flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap max-sm:flex-nowrap max-sm:max-w-full max-sm:overflow-x-auto no-scrollbar max-sm:[&>*]:shrink-0 lp:flex-nowrap items-center gap-1.5">
                      {(
                        [
                          { id: 'ALL' as const, label: isEn ? `All (${ALL_FIGHTER_IDS.length})` : `Tất Cả (${ALL_FIGHTER_IDS.length})` },
                          { id: 'UNLOCKED' as const, label: isEn ? `Playable (${playableIds.size})` : `Sẵn Sàng (${playableIds.size})` },
                          { id: 'TOP_SSS' as const, label: 'SSS+ / SSS' },
                          { id: 'HIGH_SS_S' as const, label: 'SS / S' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTierFilter(tab.id)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            tierFilter === tab.id
                              ? 'border-amber-400 bg-amber-400 text-stone-950'
                              : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="relative w-full sm:w-56 lp:w-32">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isEn ? 'Search fighter...' : 'Tìm đấu sĩ...'}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  </div>

                  {/* Hero Roster Grid — Separated Artwork & Opaque Bottom Footer (Zero Overlap) */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lp:grid-cols-6 xl:grid-cols-6 gap-2.5 lp:gap-1.5">
                    {filteredFighters.map((fid) => {
                      const cat = FIGHTER_CATALOG[fid];
                      const unlocked = playableIds.has(fid);
                      const isSelected = selectedFighter === fid;
                      const tierColor: Record<ExcitementTier, string> = {
                        'SSS+': 'text-amber-300 border-amber-400/40 bg-amber-500/15',
                        SSS: 'text-rose-300 border-rose-400/40 bg-rose-500/15',
                        SS: 'text-fuchsia-300 border-fuchsia-400/40 bg-fuchsia-500/15',
                        S: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/15',
                        A: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15',
                        B: 'text-sky-300 border-sky-400/40 bg-sky-500/15',
                        C: 'text-slate-300 border-slate-500/40 bg-slate-600/20',
                      };

                      return (
                        <button
                          key={fid}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            setSelectedFighter(fid);
                            const fighterSkins = getSkinsForFighter(fid);
                            const preferred = profile?.loadouts[fid]?.equippedSkinId ?? 'skin_default';
                            const validPreferred = fighterSkins.some(
                              (sk) =>
                                sk.id === preferred &&
                                (sk.id === 'skin_default' || Boolean(profile?.ownedSkins.includes(sk.id)))
                            );
                            setSelectedSkin(validPreferred ? preferred : 'skin_default');
                          }}
                          className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-150 ${
                            isSelected
                              ? 'border-amber-400 ring-2 ring-amber-400/75 bg-[#121c36] shadow-[0_0_18px_rgba(251,191,36,0.38)]'
                              : unlocked
                                ? 'border-white/15 bg-[#0b1326] hover:-translate-y-0.5 hover:border-amber-300/60 cursor-pointer'
                                : 'border-white/5 bg-[#070b16] opacity-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden bg-slate-950">
                            <CharacterPortrait id={fid} className="h-full w-full" />
                            {!unlocked && (
                              <span className="absolute right-1.5 top-1.5 rounded-full bg-slate-950/90 p-1 text-slate-300 border border-white/15">
                                <Lock className="h-3 w-3" />
                              </span>
                            )}
                            {isSelected && (
                              <span className="absolute left-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                                <Check className="h-3 w-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className="flex flex-col gap-1 px-2 py-1.5 bg-[#0b1326] border-t border-white/10">
                            <div className="truncate text-[11px] font-bold text-white leading-tight">
                              {getLocalizedFighterName(fid, lang)}
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-black leading-none ${tierColor[cat.tier]}`}
                              >
                                {cat.tier}
                              </span>
                              <span className="min-w-0 truncate text-[9px] font-bold text-slate-400">
                                {isSelected
                                  ? isEn
                                    ? 'Active'
                                    : 'Đang Xem'
                                  : unlocked
                                    ? isEn
                                      ? 'Ready'
                                      : 'Sẵn Sàng'
                                    : isEn
                                      ? 'Locked'
                                      : 'Khóa'}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  {/* Bổ Trợ (Summoner Spell [F] for 3v3 OR Tactical Battle Items for 1v1/2v2) */}
                  <section className="rounded-xl border border-cyan-400/35 bg-[#081224] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-cyan-200">
                        {mode === 'moba_3v3'
                          ? isEn
                            ? 'Summoner Support Skill [F]'
                            : 'Phép Bổ Trợ Xuất Trận [F]'
                          : isEn
                            ? 'Tactical Support Kit (Max 2)'
                            : 'Vật Phẩm Bổ Trợ Chiến Thuật (Tối Đa 2)'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {mode === 'moba_3v3'
                          ? isEn
                            ? 'Active key [F] in combat'
                            : 'Bấm phím [F] trong trận'
                          : `${selectedBattleItemIds.length}/2`}
                      </span>
                    </div>

                    {mode === 'moba_3v3' && (
                      <div className="mb-2.5">
                        <RiftBuildInlinePanel key={selectedFighter} hero={selectedFighter} en={isEn} />
                      </div>
                    )}
                    {mode === 'moba_3v3' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {MOBA_SUMMONER_SPELLS.map((spell) => {
                          const isPicked = selectedSummonerSpellId === spell.id;
                          return (
                            <button
                              key={spell.id}
                              type="button"
                              data-testid={`prebattle-spell-${spell.id}`}
                              onClick={() => setSelectedSummonerSpellId(spell.id)}
                              className={`relative pl-[4.25rem] min-h-[4rem] rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                                isPicked
                                  ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12'
                                  : 'border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/60'
                              }`}
                            >
                              <span className="absolute left-2 top-2">
                                <SpellIcon id={spell.id} accentHex={spell.accentHex} size={46} />
                              </span>
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="text-xs font-black"
                                  style={{ color: spell.accentHex }}
                                >
                                  {isEn ? spell.nameEn : spell.nameVi}
                                </span>
                                <span className="text-[9.5px] font-mono text-slate-400">
                                  {spell.cooldownSec}s
                                </span>
                              </div>
                              <p className="mt-1 text-[10px] text-slate-300 leading-snug">
                                {isEn ? spell.descEn : spell.descVi}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {BATTLE_ITEMS_CATALOG.map((item) => {
                          const isPicked = selectedBattleItemIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-testid={`prebattle-item-${item.id}`}
                              onClick={() => {
                                setSelectedBattleItemIds((prev) => {
                                  if (prev.includes(item.id)) {
                                    return prev.filter((id) => id !== item.id);
                                  }
                                  if (prev.length >= 2) {
                                    return [...prev.slice(1), item.id];
                                  }
                                  return [...prev, item.id];
                                });
                              }}
                              className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                                isPicked
                                  ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12'
                                  : 'border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="text-xs font-black truncate"
                                  style={{ color: item.accentHex }}
                                >
                                  {isEn ? item.shortNameEn : item.shortName}
                                </span>
                                <span className="text-[9px] font-mono text-amber-200 shrink-0">
                                  {item.hotkeyLabel}
                                </span>
                              </div>
                              <p className="mt-1 text-[10px] text-slate-300 leading-snug line-clamp-2">
                                {isEn ? item.effectBadgeEn : item.effectBadgeVi}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* Linh Vật (Companion Pet) Selector */}
                  <section className="rounded-xl border border-amber-400/30 bg-[#081224] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-200">
                        {isEn ? 'Companion Pet' : 'Chọn Linh Vật Đồng Hành'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {ownedPetIds.size}/{PETS_CATALOG.length}{' '}
                        {isEn ? 'Owned' : 'Đã Sở Hữu'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        data-testid="prebattle-pet-none"
                        onClick={() => setSelectedPetId(null)}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          selectedPetId === null
                            ? 'border-amber-300 ring-2 ring-amber-400/60 bg-slate-800/90'
                            : 'border-slate-700/80 bg-slate-900/80 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-xs font-black text-slate-200">
                          {isEn ? 'No Pet' : 'Không Mang Linh Vật'}
                        </div>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {isEn ? 'Pure hero solo presence' : 'Ra trận thuần đấu sĩ'}
                        </p>
                      </button>

                      {PETS_CATALOG.map((pet) => {
                        const isOwned = ownedPetIds.has(pet.id);
                        const isPicked = selectedPetId === pet.id;
                        const petLv = clampPetLevel(profile?.petLevels?.[pet.id] ?? 1);
                        return (
                          <button
                            key={pet.id}
                            type="button"
                            data-testid={`prebattle-pet-${pet.id}`}
                            disabled={!isOwned}
                            onClick={() => setSelectedPetId(pet.id)}
                            className={`relative pl-[4.3rem] min-h-[4.25rem] rounded-xl border p-2.5 text-left transition-all ${
                              isPicked
                                ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12 cursor-pointer'
                                : isOwned
                                  ? 'border-slate-700/80 bg-slate-900/80 hover:border-amber-300/60 cursor-pointer'
                                  : 'border-slate-800/70 bg-slate-950/60 opacity-45 cursor-not-allowed'
                            }`}
                          >
                            <span className="absolute left-2 top-2">
                              <PetThumb modelPath={pet.modelPath} accentHex={pet.visual.accentHex} size={48} dim={!isOwned} />
                            </span>
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className="text-xs font-black truncate"
                                style={{ color: pet.visual.accentHex }}
                              >
                                {pet.visual.favoriteFoodEmoji}{' '}
                                {getLocalizedPetName(pet.id, pet.nameVi, lang)}
                              </span>
                              <span className="text-[9px] font-mono text-slate-300 shrink-0">
                                {isOwned ? `Lv.${petLv}` : isEn ? 'Locked' : 'Khóa'}
                              </span>
                            </div>
                            <p className="mt-1 text-[10px] text-slate-300 leading-snug line-clamp-2">
                              {isEn ? pet.buffSummaryEn : pet.buffSummaryVi}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* 3v3 Map Theme Selector */}
                  {mode === 'moba_3v3' && (
                    <section className="rounded-xl border border-emerald-400/30 bg-[#081224] p-3 space-y-2.5">
                      <span className="block text-xs font-black uppercase tracking-wider text-emerald-200">
                        {isEn ? '5v5 Battlefield Map' : 'Chọn Bản Đồ Chiến Trường 5vs5'}
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {MOBA_MAP_THEMES.map((m) => {
                          const isPicked = selectedMobaMapTheme === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              data-testid={`prebattle-map-${m.id}`}
                              onClick={() => setSelectedMobaMapTheme(m.id)}
                              className={`flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all cursor-pointer ${
                                isPicked
                                  ? 'border-amber-300 ring-2 ring-amber-400/60 bg-amber-500/12'
                                  : 'border-slate-700/80 bg-slate-900/80 hover:border-emerald-400/60'
                              }`}
                            >
                              <div
                                className="w-12 h-9 rounded-lg border border-white/15 bg-cover bg-center shrink-0"
                                style={{
                                  backgroundImage: m.previewImage
                                    ? `url(${m.previewImage})`
                                    : m.previewGradient,
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-[11.5px] font-black text-white truncate">
                                  {isEn ? m.nameEn : m.nameVi}
                                </div>
                                <div className="text-[9.5px] text-slate-400 truncate">
                                  {isEn ? m.subtitleEn : m.subtitleVi}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>

            {/* Sticky Bottom Action Bar with Loadout Summary */}
            <div className="shrink-0 border-t border-white/15 bg-[#060b16]/95 px-4 max-sm:px-3 lp:px-2 py-3 max-sm:py-2 lp:py-1 flex flex-wrap lp:flex-nowrap items-center justify-between gap-2.5 max-sm:gap-1.5">
              <div className="flex flex-wrap lp:flex-nowrap items-center gap-2 lp:min-w-0">
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Quay Lại'}
                </button>
                <button
                  type="button"
                  onClick={() => setHeroPanelTab((t) => (t === 'heroes' ? 'loadout' : 'heroes'))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/45 bg-cyan-950/50 hover:bg-cyan-900/60 px-3 py-2 text-[11px] font-bold text-cyan-100 cursor-pointer"
                >
                  <span>
                    {mode === 'moba_3v3'
                      ? `${isEn ? 'Spell' : 'Bổ Trợ'}: ${
                          isEn
                            ? MOBA_SUMMONER_SPELLS.find((s) => s.id === selectedSummonerSpellId)?.nameEn
                            : MOBA_SUMMONER_SPELLS.find((s) => s.id === selectedSummonerSpellId)?.nameVi
                        }`
                      : `${isEn ? 'Support' : 'Bổ Trợ'}: ${selectedBattleItemIds.length}/2`}
                  </span>
                  <span className="lp:hidden text-slate-500">·</span>
                  <span className="lp:hidden text-amber-200">
                    {isEn ? 'Pet' : 'Linh Vật'}:{' '}
                    {selectedPetId
                      ? getLocalizedPetName(
                          selectedPetId,
                          getPetById(selectedPetId)?.nameVi ?? selectedPetId,
                          lang
                        ).split(' ')[0]
                      : isEn
                        ? 'None'
                        : 'Không'}
                  </span>
                </button>
              </div>
              <button
                type="button"
                data-testid="prebattle-lock-hero-btn"
                onClick={() => { setCountdownSec(60); setPhase('SHIP_DRAFT'); }}
                className="inline-flex max-sm:w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 px-6 py-2.5 text-xs sm:text-sm font-black uppercase tracking-wider text-stone-950 shadow-[0_6px_22px_rgba(245,158,11,0.45)] cursor-pointer"
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  {isEn ? 'Lock Hero → Flagship' : 'Khóa Tướng → Chọn Thuyền'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* PHASE 2: SHIP_DRAFT (60s) */
        <div className="flex-1 min-h-0 overflow-y-auto bg-[#050914]/95 px-3 sm:px-6 pt-4 lp:pt-2">
          <div className="mx-auto max-w-6xl space-y-4 lp:space-y-2">
            {/* VS Matchup Strip */}
            <div className="grid lp:hidden max-sm:grid-cols-[1fr_auto_1fr] md:grid-cols-11 items-center gap-3 max-sm:gap-1.5 rounded-2xl border border-white/10 bg-[#070c19] p-3 max-sm:p-1.5">
              {/* Team 1 (Player) */}
              <div className="md:col-span-5 flex items-center gap-3 max-sm:gap-1.5 rounded-xl border border-cyan-400/55 bg-gradient-to-r from-[#0b1f38] to-[#0b1326] p-2.5 max-sm:p-1.5 min-w-0">
                <div className="h-14 w-14 max-sm:h-8 max-sm:w-8 rounded-xl max-sm:rounded-lg overflow-hidden border-2 border-amber-300 bg-slate-950 shrink-0">
                  <CharacterPortrait id={selectedFighter} className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex max-sm:hidden flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                    <span>
                      {isEn ? 'YOUR SQUAD' : 'ĐỘI CỦA BẠN'} ({scaleBadge})
                    </span>
                  </div>
                  <div className="font-display text-base max-sm:text-sm font-black text-white truncate">
                    {myUsername}
                  </div>
                  <div className="text-xs font-bold text-amber-200 truncate">
                    {p1DisplayName} · {p1Meta.tier}
                  </div>
                </div>
                <span
                  className={`max-sm:hidden rounded-full border px-2.5 py-0.5 text-[10px] font-black shrink-0 ${
                    playerLockedShip
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {playerLockedShip
                    ? isEn
                      ? 'Locked'
                      : 'Đã Chốt'
                    : isEn
                      ? 'Picking...'
                      : 'Đang Chọn'}
                </span>
              </div>

              <div className="md:col-span-1 flex items-center justify-center font-display text-lg font-black text-amber-400">
                VS
              </div>

              {/* Team 2 (AI / P2) */}
              <div className="md:col-span-5 flex items-center gap-3 max-sm:gap-1.5 rounded-xl border border-rose-400/55 bg-gradient-to-r from-[#261020] to-[#110a18] p-2.5 max-sm:p-1.5 min-w-0">
                <div className="h-14 w-14 max-sm:h-8 max-sm:w-8 rounded-xl max-sm:rounded-lg overflow-hidden border-2 border-rose-400 bg-slate-950 shrink-0">
                  <CharacterPortrait id={initialP2FighterId} className="w-full h-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex max-sm:hidden flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-rose-300">
                    <span>
                      {mode === 'local_pvp'
                        ? isEn
                          ? 'PLAYER 2'
                          : 'NGƯỜI CHƠI 2'
                        : isEn
                          ? 'AI OPPONENT'
                          : 'ĐỐI THỦ AI'}{' '}
                      ({scaleBadge})
                    </span>
                  </div>
                  <div className="font-display text-base max-sm:text-sm font-black text-white truncate">
                    {mode === 'local_pvp'
                      ? isEn
                        ? 'Local Challenger P2'
                        : 'Đối Thủ Cùng Máy P2'
                      : `${p2DisplayName} (AI)`}
                  </div>
                  <div className="text-xs font-bold text-rose-200 truncate">
                    {p2DisplayName} · {initialP2SquadIds.length > 1 ? scaleBadge : p2Meta.tier}
                  </div>
                </div>
                <span
                  className={`max-sm:hidden rounded-full border px-2.5 py-0.5 text-[10px] font-black shrink-0 ${
                    aiLockedShip
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {aiLockedShip
                    ? isEn
                      ? 'Locked'
                      : 'Đã Chốt'
                    : isEn
                      ? 'Picking...'
                      : 'Đang Chọn'}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-cyan-400/45 bg-[#071327] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-cyan-200">
                <Shield className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  {isEn
                    ? `You: ${playerLockedShip ? 'Locked' : 'Picking'} · Rival: ${aiLockedShip ? 'Locked' : 'Picking'}`
                    : `Bạn: ${playerLockedShip ? 'Đã Chốt' : 'Đang Chọn'} · Đối Thủ: ${aiLockedShip ? 'Đã Chốt' : 'Đang Chọn'}`}
                </span>
              </span>
              <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{isEn ? 'At 0s a ship is picked at random' : 'Hết giờ sẽ chọn thuyền ngẫu nhiên'}</span>
              </span>
            </div>

            {randomNotice && (
              <div
                data-testid="prebattle-random-notice"
                className="rounded-xl border-2 border-amber-300 bg-amber-500/20 px-4 py-2.5 text-sm font-black text-amber-100 text-center shadow-[0_0_24px_rgba(251,191,36,0.35)]"
              >
                {randomNotice}
              </div>
            )}

            {teamSize === 1 ? (
              <div
                data-testid="prebattle-solo-ship-picker"
                className="rounded-2xl border border-cyan-400/35 bg-[#081022] p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShipScope('OWNED')}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                        shipScope === 'OWNED'
                          ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                          : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {isEn
                        ? `Owned (${shipState.ownedShips.length})`
                        : `Đang Sở Hữu (${shipState.ownedShips.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShipScope('ALL')}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer ${
                        shipScope === 'ALL'
                          ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                          : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {isEn
                        ? `All Fleet (${SHIPS_WEAKEST_TO_STRONGEST.length})`
                        : `Tất Cả (${SHIPS_WEAKEST_TO_STRONGEST.length})`}
                    </button>
                  </div>

                  {onOpenShipDock && (
                    <button
                      type="button"
                      onClick={onOpenShipDock}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1 text-xs font-black text-amber-200 cursor-pointer"
                    >
                      <Anchor className="w-3.5 h-3.5" />
                      <span>{isEn ? '3D Ship Dockyard' : 'Xưởng Thuyền 3D'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(shipScope === 'OWNED'
                    ? SHIPS_WEAKEST_TO_STRONGEST.filter((s) => shipState.ownedShips.includes(s.id))
                    : SHIPS_WEAKEST_TO_STRONGEST
                  ).map((ship) => {
                    const isOwned = shipState.ownedShips.includes(ship.id);
                    const isSelected = selectedShipId === ship.id;
                    const lvl = clampShipLevel(shipState.shipLevels[ship.id] ?? 1);
                    const bonuses = computeShipCombatBonuses(ship.id, lvl);
                    const atkPct = Math.round((bonuses.atkMultiplier - 1) * 100);
                    const hpPct = Math.round((bonuses.hpMultiplier - 1) * 100);
                    const isSynergy = ship.synergyFighters.includes(selectedFighter);
                    const shipDisplayName = getLocalizedShipName(ship.id, ship.name, lang);
                    const shipLoc = getShipLocalizedText(ship, isEn);

                    return (
                      <button
                        key={ship.id}
                        type="button"
                        disabled={!isOwned || playerLockedShip}
                        onClick={() => setSelectedShipId(ship.id)}
                        className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-150 flex flex-col ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-400/70 bg-amber-500/10 shadow-[0_0_20px_rgba(251,191,36,0.32)]'
                            : isOwned
                              ? 'border-white/15 bg-slate-900/95 hover:-translate-y-0.5 hover:border-cyan-300/65 cursor-pointer'
                              : 'border-white/5 bg-slate-950/70 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-950">
                          <img
                            src={`/assets/ships/${ship.id}.jpg`}
                            alt={shipDisplayName}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-black/35" />
                          <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                            <span
                              className="rounded-md border border-white/20 bg-slate-950/85 px-1.5 py-0.5 font-mono text-[10px] font-black"
                              style={{ color: ship.accentHex }}
                            >
                              {ship.tier}
                            </span>
                            {isSelected ? (
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-100 bg-amber-400 text-stone-950 shadow">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            ) : !isOwned ? (
                              <span className="rounded bg-slate-950/85 p-1 text-slate-300">
                                <Lock className="w-3 h-3" />
                              </span>
                            ) : (
                              <span className="rounded-md bg-slate-950/85 px-1.5 py-0.5 font-mono text-[10px] font-black text-cyan-200">
                                Lv.{lvl}
                              </span>
                            )}
                          </div>
                          {isSynergy && (
                            <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-stone-950 shadow">
                              ★ {isEn ? 'SYNERGY' : 'HỢP MỆNH'}
                            </span>
                          )}
                        </div>

                        <div className="p-2 space-y-1">
                          <div className="truncate text-xs font-black text-white">{shipDisplayName}</div>
                          <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                            <span className="truncate text-amber-300">
                              +{atkPct}% ATK · +{hpPct}% HP
                            </span>
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black border"
                              style={{
                                borderColor: `${ship.accentHex}55`,
                                backgroundColor: `${ship.accentHex}1f`,
                                color: ship.accentHex,
                              }}
                            >
                              {shipLoc.roleBadge}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* Visual Flagship Artwork Cards for Quick 1-Click Team Ship Voting */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {teamPool.map((cand) => {
                    const ship = SHIPS_CATALOG[cand.shipId];
                    if (!ship) return null;
                    const isSelected = selectedShipId === ship.id;
                    const bonuses = computeShipCombatBonuses(ship.id, clampShipLevel(cand.level));
                    const atkPct = Math.round((bonuses.atkMultiplier - 1) * 100);
                    const shipDisplayName = getLocalizedShipName(ship.id, ship.name, lang);
                    const shipLoc = getShipLocalizedText(ship, isEn);
                    return (
                      <button
                        key={ship.id}
                        type="button"
                        disabled={playerLockedShip}
                        onClick={() => {
                          setSelectedShipId(ship.id);
                          setTeamVotes((prev) => ({ ...prev, [myUid]: ship.id }));
                        }}
                        className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-amber-400 ring-2 ring-amber-400/70 bg-amber-500/10'
                            : 'border-white/15 bg-slate-900/95 hover:border-cyan-300/60'
                        }`}
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
                          <img
                            src={`/assets/ships/${ship.id}.jpg`}
                            alt={shipDisplayName}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/30" />
                          <span
                            className="absolute left-1.5 top-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 font-mono text-[9.5px] font-black"
                            style={{ color: ship.accentHex }}
                          >
                            {ship.tier} · Lv.{clampShipLevel(cand.level)}
                          </span>
                          {isSelected && (
                            <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-stone-950 shadow">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="px-2 py-1.5">
                          <div className="truncate text-[11px] font-black text-white">{shipDisplayName}</div>
                          <div className="truncate text-[9.5px] font-bold text-cyan-300">
                            +{atkPct}% ATK · {shipLoc.roleBadge}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <TeamShipVotingCouncilPanel
                  contextKey={`prebattle_${mode}_${teamSize}_${selectedFighter}`}
                  teamSizeLabel={mode === 'moba_3v3' ? '5vs5' : teamSize === 2 ? '2vs2' : '3P'}
                  isEn={isEn}
                  profile={profile}
                  members={teamMembers}
                  simulateAiSquadmates
                  compact
                  locked={playerLockedShip}
                  selectedShipIdOverride={selectedShipId}
                  externalVotes={teamVotes}
                  externalChat={teamChat}
                  onSelectShip={(sid) => setSelectedShipId(sid)}
                  onVoteShip={(sid) => {
                    setSelectedShipId(sid);
                    setTeamVotes((prev) => ({ ...prev, [myUid]: sid }));
                  }}
                  onSendShipChat={(message) => {
                    setTeamChat((prev) => [
                      ...prev,
                      {
                        id: `pre_chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        senderUid: myUid,
                        senderName: myUsername,
                        text: message,
                        suggestedShipId: null,
                        createdAtMs: Date.now(),
                      },
                    ]);
                  }}
                  testId="prebattle-team-ship-council"
                  onOpenShipDock={onOpenShipDock}
                />
              </div>
            )}

            {/* Always in reach: with a crew the page is several screens long on a phone. */}
            <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#050914] py-3 lp:py-1.5">
              <button
                type="button"
                onClick={() => { setCountdownSec(60); setPhase('HERO_PICK'); }}
                disabled={playerLockedShip}
                className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                {isEn ? '← Back to Hero Pick' : '← Đổi Đấu Sĩ'}
              </button>

              <button
                type="button"
                data-testid="prebattle-lock-ship-btn"
                disabled={playerLockedShip}
                onClick={handleLockShipNow}
                className="inline-flex max-sm:w-full max-sm:px-3 max-sm:text-[13px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 disabled:opacity-60 px-6 py-3 text-sm font-black uppercase tracking-wider text-stone-950 shadow-[0_6px_22px_rgba(245,158,11,0.45)] cursor-pointer"
              >
                <Anchor className="w-4 h-4 shrink-0" />
                <span>
                  {playerLockedShip
                    ? isEn
                      ? 'Flagship Locked — Launching...'
                      : 'Đang Vào Trận...'
                    : teamSize === 1
                      ? isEn
                        ? 'Lock Flagship & Start Match'
                        : 'Chốt Chiến Hạm & Vào Trận'
                      : isEn
                        ? 'Lock Team Flagship & Start Match'
                        : 'Chốt Chiến Hạm Đội & Vào Trận'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
