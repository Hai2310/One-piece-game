import { useEffect, useRef, useState, type DragEvent } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Film,
  FolderOpen,
  Gem,
  Lock,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { STAGE_ORDER } from '../game/combatRules';
import { useI18n } from '../i18n';
import { getCharactersData } from '../game/specsLoader';
import {
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  normalizeRuneSlots,
  type ExcitementTier,
  type FighterId,
} from '../../shared/economyCatalog';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import type { OnlineQueueMode } from '../../shared/protocol';
import type { ClientUserProfile, RealtimeStateSnapshot } from '../network/LiveOpsClient';
import type { ActiveLiveOpsModal } from './LiveOpsModals';
import { CharacterPortrait } from './FighterEmblem';
import { RankedArenaScreen } from './RankedArenaScreen';
import type {
  AIDifficulty,
  CharacterId,
  GameMode,
  GraphicsQuality,
  StageId,
  TeamFormat,
  WeatherId,
} from '../game/types';

type HubScreenId = 'LOBBY_3D' | 'FIGHTERS' | 'RANKED' | 'MODES';

interface TitleScreenProps {
  p1Id: CharacterId;
  p2Id: CharacterId;
  p1SquadIds: [CharacterId, CharacterId, CharacterId];
  p2SquadIds: [CharacterId, CharacterId, CharacterId];
  mode: GameMode;
  teamFormat: TeamFormat;
  difficulty: AIDifficulty;
  stage: StageId;
  weather: WeatherId;
  graphicsQuality: GraphicsQuality;
  customVrmLoaded: boolean;
  customVrmName: string | null;
  isRecordingVideo: boolean;
  muted: boolean;
  profile: ClientUserProfile | null;
  rtState: RealtimeStateSnapshot;
  activeLiveOpsModal: ActiveLiveOpsModal;
  onSelectSquadMember: (slot: 1 | 2, roleIdx: 0 | 1 | 2, id: CharacterId) => void;
  onSetMode: (mode: GameMode) => void;
  onSetTeamFormat: (fmt: TeamFormat) => void;
  onSetDifficulty: (diff: AIDifficulty) => void;
  onSetStage: (stage: StageId) => void;
  onSetWeather: (weather: WeatherId) => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onUploadVrm: (file: File) => void;
  onClearVrm: () => void;
  onStart: () => void;
  onOpenMoveList: () => void;
  onOpenSettings?: () => void;
  onZoomLobby?: (delta: number) => void;
  onToggleMute: () => void;
  onToggleVideoRecord: () => void;
  onTestShowcaseAwaken: () => void;
  onOpenLiveOps: (modal: ActiveLiveOpsModal) => void;
  onOpenWantedPoster: () => void;
  onOpenModelStudio: () => void;
  onInspectHero: (id: FighterId) => void;
  onLinkGoogle: () => void;
  onOpenAuth?: () => void;
  onJoinOnlineQueue: (mode: OnlineQueueMode) => void;
  onCreatePrivateRoom: (mode: OnlineQueueMode) => void;
  onJoinPrivateRoom: (code: string) => void;
}

export function TitleScreen({
  p1Id,
  p2Id,
  p1SquadIds,
  p2SquadIds,
  mode,
  teamFormat,
  difficulty,
  stage,
  weather,
  graphicsQuality,
  customVrmLoaded,
  customVrmName,
  isRecordingVideo,
  muted,
  profile,
  rtState,
  activeLiveOpsModal,
  onSelectSquadMember,
  onSetMode,
  onSetTeamFormat,
  onSetDifficulty,
  onSetStage,
  onSetWeather,
  onSetGraphicsQuality,
  onUploadVrm,
  onClearVrm,
  onStart,
  onOpenMoveList,
  onOpenSettings,
  onZoomLobby,
  onToggleMute,
  onToggleVideoRecord,
  onTestShowcaseAwaken,
  onOpenLiveOps,
  onOpenWantedPoster,
  onOpenModelStudio,
  onInspectHero,
  onLinkGoogle,
  onOpenAuth,
  onJoinOnlineQueue,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
}: TitleScreenProps) {
  const { lang, setLang, isEn, t, stageLabel } = useI18n();
  const [hubScreen, setHubScreen] = useState<HubScreenId>('LOBBY_3D');
  const [pickingSide, setPickingSide] = useState<1 | 2>(1);
  const [pickingRoleIdx, setPickingRoleIdx] = useState<0 | 1 | 2>(0);
  const [tierFilter, setTierFilter] = useState<ExcitementTier | 'ALL'>('ALL');
  const [zenHidden, setZenHidden] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const vrmInputRef = useRef<HTMLInputElement | null>(null);

  const characters = getCharactersData().characters;
  const p1Spec = characters.find((c) => c.id === p1Id) ?? characters[0];
  const p2Spec = characters.find((c) => c.id === p2Id) ?? characters[1] ?? characters[0];
  const p1Catalog = FIGHTER_CATALOG[p1Id];
  const rankMeta = getBountyTierMeta(profile?.rankTier ?? 'ROOKIE');

  const playableSet = new Set<CharacterId>([
    'luffy',
    ...(profile?.ownedFighters ?? []),
    ...(profile?.weeklyFreeFighters ?? []),
  ]);

  const filteredCharacters =
    tierFilter === 'ALL'
      ? characters
      : characters.filter((c) => FIGHTER_CATALOG[c.id]?.tier === tierFilter);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        setZenHidden((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleDropVrm = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUploadVrm(file);
    }
  };

  const switchScreen = (screen: HubScreenId) => {
    onOpenLiveOps(null);
    setHubScreen(screen);
  };

  const rankTextColor =
    rankMeta.id === 'PIRATE_KING'
      ? 'text-amber-300'
      : rankMeta.id === 'EMPEROR'
        ? 'text-rose-400'
        : rankMeta.id === 'COMMANDER'
          ? 'text-orange-400'
          : rankMeta.id === 'WARLORD'
            ? 'text-purple-400'
            : rankMeta.id === 'SUPERNOVA'
              ? 'text-sky-400'
              : 'text-slate-300';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDropVrm}
      className={`fixed inset-0 z-20 flex flex-col justify-between pointer-events-none select-none ${
        dragOver ? 'ring-4 ring-inset ring-sky-400 bg-sky-950/30' : ''
      }`}
    >
      <input
        ref={vrmInputRef}
        type="file"
        accept=".vrm,.glb,.gltf,.fbx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadVrm(f);
          e.target.value = '';
        }}
      />

      {/* ==================== PERSISTENT 3-ZONE ANIME GRAND LINE TOP BAR ==================== */}
      <header className="relative z-10 pointer-events-auto flex items-center justify-between gap-2.5 2xl:gap-5 px-3.5 xl:px-5 py-2.5 bg-gradient-to-r from-[#070a16]/95 via-[#0f1328]/92 to-[#070a16]/95 border-b border-amber-400/40 shadow-[0_6px_28px_rgba(3,5,14,0.75)] backdrop-blur-md min-w-0">
        {/* Zone 1: Single-line Brand Wordmark with Golden Pirate Crest */}
        <button
          type="button"
          onClick={() => switchScreen('LOBBY_3D')}
          className="inline-flex items-center gap-2 font-display text-base xl:text-xl 2xl:text-2xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-rose-400 hover:brightness-110 whitespace-nowrap shrink-0 cursor-pointer drop-shadow-[0_2px_10px_rgba(251,191,36,0.35)]"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 via-amber-500 to-red-600 text-stone-950 shadow-[0_0_12px_rgba(251,191,36,0.5)]">
            <Crown className="w-4 h-4" />
          </span>
          GRAND LINE DUEL 3D
        </button>

        {/* Zone 2: Dedicated Multi-Page Screen Navigation Links */}
        <nav className="hidden xl:flex flex-1 items-center justify-center gap-3 2xl:gap-5 overflow-x-auto text-xs font-semibold min-w-0 px-2">
          <button
            type="button"
            onClick={() => switchScreen('LOBBY_3D')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'LOBBY_3D' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.lobby')}
          </button>
          <button
            type="button"
            onClick={() => switchScreen('FIGHTERS')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'FIGHTERS' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.fighters', { count: characters.length })}
          </button>
          <button
            type="button"
            onClick={() => switchScreen('RANKED')}
            data-testid="nav-ranked-btn"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'RANKED' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.ranked')}
          </button>
          <button
            type="button"
            onClick={() => switchScreen('MODES')}
            data-testid="nav-modes-btn"
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'MODES' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.modes')}
          </button>
          <button
            type="button"
            onClick={() => onOpenLiveOps('SHOP_VIP')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveOpsModal === 'SHOP_VIP'
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.shop')}
          </button>
          <button
            type="button"
            onClick={() => onOpenLiveOps('BOUNTY_PASS')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLiveOpsModal === 'BOUNTY_PASS' ||
              activeLiveOpsModal === 'QUESTS_LOGIN' ||
              activeLiveOpsModal === 'LEADERBOARD'
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {t('nav.events')}
          </button>
        </nav>

        {/* Zone 3: Account Bounty, Currencies, EN/VN Switcher & Auth */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-200 tabular-nums">
            <button
              type="button"
              onClick={onOpenWantedPoster}
              title={t('nav.wantedPng')}
              className="hidden 2xl:flex items-center gap-1.5 text-left hover:text-amber-300 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold text-white max-w-[110px] truncate">
                {profile?.username ?? t('nav.captainDefault')}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-bold ${rankTextColor}`}>
                ฿{formatBountyCompact(profile?.bountyElo ?? 30_000_000)}
              </span>
              <span aria-hidden="true" className="text-slate-600 ml-0.5">
                /
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLiveOps('QUESTS_LOGIN')}
              className="flex items-center gap-1 text-amber-300 font-bold hover:text-amber-200 cursor-pointer whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5" />
              {(profile?.gold ?? 2400).toLocaleString('en-US')}
            </button>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <button
              type="button"
              onClick={() => onOpenLiveOps('SHOP_VIP')}
              className="flex items-center gap-1 text-cyan-300 font-bold hover:text-cyan-200 cursor-pointer whitespace-nowrap"
            >
              <Gem className="w-3.5 h-3.5" />
              {(profile?.diamonds ?? 160).toLocaleString('en-US')}
            </button>
          </div>

          {/* Instant Bilingual Toggle (VN | EN) */}
          <div
            role="group"
            aria-label="Language switcher"
            data-testid="header-lang-switcher"
            className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900/95 p-0.5 text-[11px] font-black shrink-0"
          >
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lang === 'vi' ? 'bg-amber-400 text-stone-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              VN
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-amber-400 text-stone-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-400 text-slate-200 hover:text-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden 2xl:inline">{t('nav.settings')}</span>
            </button>
          )}

          {profile?.isGuest !== false ? (
            <button
              type="button"
              data-testid="header-auth-btn"
              onClick={onOpenAuth ?? onLinkGoogle}
              title={t('nav.loginRegister')}
              className="flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap shrink-0 shadow"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.loginRegister')}</span>
              <span className="sm:hidden">{t('nav.loginShort')}</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="header-account-btn"
              onClick={onOpenAuth ?? onOpenWantedPoster}
              className="flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 hover:bg-emerald-500/30 text-emerald-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span className="max-w-[110px] truncate">{profile?.username ?? t('nav.accountBadge')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Compact Screen Switcher (shown below xl) */}
      <div className="xl:hidden pointer-events-auto flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0c1222]/95 border-b border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'LOBBY_3D', label: t('nav.lobbyShort') },
            { id: 'FIGHTERS', label: t('nav.fightersShort') },
            { id: 'RANKED', label: t('nav.ranked') },
            { id: 'MODES', label: t('nav.modes') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchScreen(tab.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === tab.id && !activeLiveOpsModal
                ? 'bg-amber-400 text-stone-950'
                : 'bg-slate-900 text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onOpenLiveOps('SHOP_VIP')}
          className="px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t('nav.shopShort')}
        </button>
        <button
          type="button"
          onClick={() => onOpenLiveOps('BOUNTY_PASS')}
          className="px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t('nav.eventsShort')}
        </button>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 border border-slate-700 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t('nav.settings')}</span>
          </button>
        )}
      </div>

      {/* ===================================================================== */}
      {/* SCREEN 1: UNOBSTRUCTED 3D LIVE SHOWCASE LOBBY                         */}
      {/* ===================================================================== */}
      {hubScreen === 'LOBBY_3D' && !activeLiveOpsModal && (
        <div className="relative flex-1 flex flex-col justify-between p-5 md:p-7 pointer-events-none">
          {/* Transparent background wheel zoom layer for unobstructed 3D lobby */}
          <div
            role="presentation"
            onWheel={(e) => onZoomLobby?.(e.deltaY * 0.0012)}
            className="pointer-events-auto fixed inset-0 z-0"
          />
          {/* Top-Left Minimal Stage & Zen Toggle Strip */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            {!zenHidden && (
              <div className="pointer-events-auto flex flex-col gap-3 w-[300px] rounded-2xl border border-amber-400/50 bg-gradient-to-b from-[#0d1226]/92 via-[#090d1c]/90 to-[#0e0a1a]/92 p-4 shadow-[0_14px_44px_rgba(3,5,14,0.75)] backdrop-blur-md">
                <div className="flex items-center gap-3.5">
                  <div className="relative shrink-0 p-[2px] rounded-xl bg-gradient-to-br from-amber-300 via-rose-500 to-purple-500 shadow-[0_0_16px_rgba(251,191,36,0.35)]">
                    <CharacterPortrait
                      id={p1Id}
                      alt={`${p1Spec.name} portrait`}
                      className="w-16 h-20 rounded-[10px]"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black text-amber-300">
                      {t('lobby.tierForms', {
                        tier: p1Catalog?.tier ?? 'S',
                        count: p1Spec.forms.length,
                      })}
                    </div>
                    <h2 className="mt-1 font-display text-xl font-black text-white truncate drop-shadow">
                      {p1Spec.name}
                    </h2>
                    <p className="text-[11px] text-slate-300 truncate">
                      {p1Catalog?.epithet ?? p1Spec.title}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
                        {(profile?.loadouts?.[p1Id]?.equippedCustomSkills?.length ?? 0)} Chiêu Tự Đặt
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200">
                        {(profile?.loadouts?.[p1Id]?.equippedComboTechs?.length ?? 0)} Combo Mở Rộng
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active 3v3 Squad Portraits Preview */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                    <span>{t('lobby.squadHeader', { format: teamFormat.toUpperCase() })}</span>
                    <button
                      type="button"
                      onClick={() => switchScreen('FIGHTERS')}
                      className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      {t('lobby.changeFighter')}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(teamFormat === '3v3' ? [0, 1, 2] : [0]).map((idx) => {
                      const sqId = p1SquadIds[idx as 0 | 1 | 2];
                      const sqSpec = characters.find((c) => c.id === sqId);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setPickingSide(1);
                            setPickingRoleIdx(idx as 0 | 1 | 2);
                            switchScreen('FIGHTERS');
                          }}
                          className="group relative overflow-hidden rounded-lg border border-slate-700 hover:border-amber-400 bg-[#12192c] aspect-[4/5] cursor-pointer"
                        >
                          <CharacterPortrait
                            id={sqId}
                            alt={sqSpec?.name ?? sqId}
                            className="w-full h-full"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-1.5 py-1 text-left">
                            <div className="text-[10px] font-bold text-white truncate">
                              {sqSpec?.name ?? sqId}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick 3D Action Tools */}
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => onInspectHero(p1Id)}
                    className="col-span-2 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-black cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('lobby.inspectHero')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTestShowcaseAwaken}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>{t('lobby.transform3d')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMoveList}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t('lobby.moveList')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenModelStudio}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{t('lobby.model3d')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleVideoRecord}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                      isRecordingVideo
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>{isRecordingVideo ? t('lobby.saveWebm') : t('lobby.recordF9')}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Top-Right Utility Strip (Audio, Quick Event Access, Hide HUD) */}
            <div className="pointer-events-auto ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenLiveOps('QUESTS_LOGIN')}
                className="px-3 py-2 rounded-lg border border-amber-400/35 bg-[#0b101d]/92 text-xs font-bold text-amber-300 hover:bg-[#131b30] cursor-pointer whitespace-nowrap"
              >
                {t('lobby.quests7d')}
              </button>
              <button
                type="button"
                onClick={() => onOpenLiveOps('LEADERBOARD')}
                className="px-3 py-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-xs font-bold text-slate-200 hover:bg-[#131b30] cursor-pointer whitespace-nowrap"
              >
                {t('lobby.top100')}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className="p-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-slate-200 hover:text-white cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
              </button>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  aria-label="Mở Cài Đặt"
                  title="Cài Đặt Hệ Thống & Phím Tắt"
                  className="p-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-slate-200 hover:text-amber-300 hover:border-amber-400 cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                </button>
              )}
              {onZoomLobby && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onZoomLobby(-0.14)}
                    aria-label="Phóng to sảnh 3D"
                    title="Phóng to"
                    className="p-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-amber-300 hover:border-amber-400 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoomLobby(0.14)}
                    aria-label="Thu nhỏ sảnh 3D"
                    title="Thu nhỏ"
                    className="p-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-amber-300 hover:border-amber-400 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setZenHidden((v) => !v)}
                className="flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {zenHidden ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{zenHidden ? t('lobby.showHud') : t('lobby.zen3d')}</span>
              </button>
            </div>
          </div>

          {/* Bottom Showcase Bar: Stage Selector + Primary Battle Launch */}
          {!zenHidden && (
            <div className="relative z-10 pointer-events-auto flex flex-wrap items-end justify-between gap-4">
              {/* Quick Stage World Switcher — Anime Thematic Chips */}
              <div className="rounded-2xl border border-amber-400/35 bg-[#090d1b]/90 px-4 py-3 shadow-[0_10px_34px_rgba(3,5,14,0.72)] backdrop-blur-md">
                <div className="flex items-center gap-2 text-[11px] text-amber-200/90 font-semibold mb-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>
                    {t('lobby.stageStatus', {
                      stage: stageLabel(stage),
                      online: rtState.onlinePlayers,
                      ping: rtState.pingMs,
                    })}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STAGE_ORDER.map((stId) => {
                    const dotColor =
                      stId === 'onigashima'
                        ? '#c084fc'
                        : stId === 'marineford'
                          ? '#f97316'
                          : stId === 'dressrosa'
                            ? '#fbbf24'
                            : stId === 'shibuya_neo'
                              ? '#22d3ee'
                              : '#38bdf8';
                    return (
                      <button
                        key={stId}
                        type="button"
                        onClick={() => onSetStage(stId)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                          stage === stId
                            ? 'bg-gradient-to-r from-amber-300 to-amber-400 text-stone-950 shadow-[0_0_14px_rgba(251,191,36,0.45)]'
                            : 'bg-slate-900/90 text-slate-200 hover:text-white hover:border-amber-400/50 border border-slate-700/80'
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: stage === stId ? '#1c1917' : dotColor }}
                        />
                        {stageLabel(stId)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dominant Focal Anchor: Quick Battle CTA + Mode Selector Link */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => switchScreen('MODES')}
                  className="px-4 py-3.5 rounded-xl border border-amber-400/50 bg-[#0b1020]/92 hover:bg-[#17213a] text-amber-200 font-bold text-xs shadow-xl backdrop-blur-md cursor-pointer whitespace-nowrap"
                >
                  {t('lobby.changeMode', {
                    mode:
                      mode === '1p_ai'
                        ? t('lobby.modeAi')
                        : mode === '2p_local'
                          ? t('lobby.mode2p')
                          : t('lobby.modeTraining'),
                  })}
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-orange-500 hover:brightness-110 active:translate-y-0.5 text-white border-2 border-amber-300 font-display text-lg font-black tracking-wider shadow-[0_5px_0_#7f1d1d,0_0_28px_rgba(239,68,68,0.45)] cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-5 h-5" />
                  <span>{t('lobby.startBattle')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 2: FULL-PAGE ANIME FIGHTER PORTRAIT GALLERY & SQUAD BUILDER    */}
      {/* ===================================================================== */}
      {hubScreen === 'FIGHTERS' && !activeLiveOpsModal && (
        <div className="pointer-events-auto flex-1 overflow-hidden bg-[#080d18]/92 px-6 py-5 flex flex-col gap-4">
          {/* Gallery Top Controls: Slot Selector + Tier Filter */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800">
            <div>
              <h1 className="font-display text-2xl font-black text-white">
                {t('roster.title')}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('roster.subtitle')}
              </p>
            </div>

            {/* P1 / P2 Squad Slot Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(teamFormat === '3v3'
                ? [
                    { side: 1 as const, role: 0 as const, label: t('roster.slotP1Lead') },
                    { side: 1 as const, role: 1 as const, label: t('roster.slotP1Sub1') },
                    { side: 1 as const, role: 2 as const, label: t('roster.slotP1Sub2') },
                    { side: 2 as const, role: 0 as const, label: t('roster.slotP2') },
                  ]
                : [
                    { side: 1 as const, role: 0 as const, label: t('roster.slotP1Solo') },
                    { side: 2 as const, role: 0 as const, label: t('roster.slotP2') },
                  ]
              ).map((slotBtn) => {
                const active =
                  pickingSide === slotBtn.side && pickingRoleIdx === slotBtn.role;
                const currentCharId =
                  slotBtn.side === 1
                    ? p1SquadIds[slotBtn.role]
                    : p2SquadIds[slotBtn.role];
                const currentSpec = characters.find((c) => c.id === currentCharId);
                return (
                  <button
                    key={`${slotBtn.side}_${slotBtn.role}`}
                    type="button"
                    onClick={() => {
                      setPickingSide(slotBtn.side);
                      setPickingRoleIdx(slotBtn.role);
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-stone-950 border-amber-200'
                        : 'bg-[#11192d] text-slate-200 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <CharacterPortrait
                      id={currentCharId}
                      className="w-6 h-6 rounded object-cover"
                    />
                    <span>
                      {slotBtn.label}: {currentSpec?.name ?? currentCharId}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tier Filter Segmented Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTierFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  tierFilter === 'ALL'
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                }`}
              >
                Tất Cả ({characters.length})
              </button>
              {[...EXCITEMENT_TIER_ORDER].reverse().map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTierFilter(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    tierFilter === t
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                  }`}
                >
                  Hạng {t}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => vrmInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-sky-400/40 text-sky-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{customVrmLoaded ? `Model: ${customVrmName}` : 'Nạp file .VRM / .GLB'}</span>
              </button>
              {customVrmLoaded && (
                <button
                  type="button"
                  onClick={onClearVrm}
                  aria-label="Gỡ model tùy chỉnh"
                  className="p-1.5 rounded-lg bg-rose-950 text-rose-300 border border-rose-500/40 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Main Split: Tall Portrait Cards Grid + Selected Fighter Dossier */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tall Anime Portrait Cards Grid (8 columns on desktop) */}
            <div className="lg:col-span-8 xl:col-span-9 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3.5 content-start auto-rows-max">
              {filteredCharacters.map((char) => {
                const catalog = FIGHTER_CATALOG[char.id];
                const isUnlocked = playableSet.has(char.id);
                const isWeeklyFree =
                  profile?.weeklyFreeFighters?.includes(char.id) &&
                  !profile?.ownedFighters?.includes(char.id) &&
                  char.id !== 'luffy';
                const p1Role = p1SquadIds.indexOf(char.id);
                const isP2Selected = p2Id === char.id;
                const isCurrentFocus =
                  (pickingSide === 1 && p1SquadIds[pickingRoleIdx] === char.id) ||
                  (pickingSide === 2 && p2SquadIds[pickingRoleIdx] === char.id);

                return (
                  <button
                    key={char.id}
                    type="button"
                    data-char-p1={pickingSide === 1 ? char.id : undefined}
                    data-char-p2={pickingSide === 2 ? char.id : undefined}
                    onClick={() => {
                      onSelectSquadMember(pickingSide, pickingRoleIdx, char.id);
                      if (!isUnlocked && pickingSide === 1) {
                        onInspectHero(char.id);
                      }
                    }}
                    className={`group relative w-full overflow-hidden rounded-xl border-2 text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                      isCurrentFocus
                        ? 'border-amber-400 ring-2 ring-amber-300/60 shadow-xl'
                        : p1Role !== -1
                          ? 'border-red-500/80'
                          : isP2Selected
                            ? 'border-sky-400/80'
                            : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="relative w-full aspect-[3/4]">
                      <CharacterPortrait
                        id={char.id}
                        alt={`${char.name} anime portrait`}
                        className="absolute inset-0 w-full h-full"
                        imgClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-300 group-hover:scale-105"
                      />

                      {/* Subtle Hover Shine Sweep */}
                      <div className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />

                      {/* Top Corner Tier Ribbon & Rotation Text */}
                      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-b from-black/80 to-transparent text-[11px] font-bold">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-black tracking-wider border border-white/15 bg-black/60"
                          style={{ color: catalog?.accentColor ?? '#fcd34d' }}
                        >
                          Hạng {catalog?.tier ?? 'S'}
                        </span>
                        {isWeeklyFree ? (
                          <span className="text-emerald-300">Xoay Tua Tuần</span>
                        ) : p1Role === 0 ? (
                          <span className="text-red-300">P1 Chính</span>
                        ) : p1Role > 0 && teamFormat === '3v3' ? (
                          <span className="text-amber-200">Hỗ Trợ {p1Role}</span>
                        ) : isP2Selected ? (
                          <span className="text-sky-300">P2 / AI</span>
                        ) : null}
                      </div>

                      {!isUnlocked && (
                        <div className="absolute top-8 right-2 rounded-md bg-black/75 p-1 text-amber-300">
                          <Lock className="w-3.5 h-3.5" />
                        </div>
                      )}

                      {/* Bottom Measured Scrim with Fighter Name & Forms */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-3 pt-7 pb-2.5">
                        <div className="font-display text-sm font-black text-white leading-tight truncate drop-shadow">
                          {char.name}
                        </div>
                        <div className="text-[11px] text-slate-300 truncate mt-0.5">
                          {isUnlocked
                            ? `${char.forms.length} Dạng · CM ${catalog?.combatStats.critRatePct ?? 18}%`
                            : `${(catalog?.goldPrice ?? 0).toLocaleString('en-US')} Vàng / ${catalog?.diamondPrice ?? 0} KC`}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Selected Fighter Dossier & Customization Panel */}
            <aside className="lg:col-span-4 xl:col-span-3 flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0e1526] p-4 overflow-y-auto">
              <div>
                <div className="relative overflow-hidden rounded-xl border border-amber-400/40 aspect-[4/3]">
                  <CharacterPortrait
                    id={pickingSide === 1 ? p1Id : p2Id}
                    alt="Selected fighter portrait"
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover object-[50%_18%]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3">
                    <div className="text-xs font-bold text-amber-300">
                      {pickingSide === 1 ? 'ĐẤU SĨ CHỦ LỰC P1' : 'ĐỐI THỦ P2 / AI'}
                    </div>
                    <div className="font-display text-2xl font-black text-white">
                      {pickingSide === 1 ? p1Spec.name : p2Spec.name}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  {(() => {
                    const activeInspectId = pickingSide === 1 ? p1Id : p2Id;
                    const activeCat = FIGHTER_CATALOG[activeInspectId] ?? FIGHTER_CATALOG.luffy;
                    const equippedCount = normalizeRuneSlots(
                      profile?.loadouts?.[activeInspectId]?.equippedRuneIds
                    ).filter(Boolean).length;
                    return (
                      <div className="rounded-lg border border-amber-400/30 bg-[#12192f] p-2.5 text-[11px] space-y-1">
                        <div className="flex items-center justify-between font-bold text-amber-300">
                          <span>Công {activeCat.combatStats.attackPower} · Chí Mạng {activeCat.combatStats.critRatePct}%</span>
                          <span className="text-cyan-300">{equippedCount}/18 Ngọc</span>
                        </div>
                        <div className="text-slate-300 leading-snug">
                          <strong className="text-white">{activeCat.combatStats.critPassive.name}:</strong>{' '}
                          {activeCat.combatStats.critPassive.description}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="text-xs font-semibold text-slate-300">
                    Các Cấp Biến Hình &amp; Thức Tỉnh:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {(pickingSide === 1 ? p1Spec : p2Spec).forms.map((fm) => (
                      <div
                        key={fm.id}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#131c33] px-3 py-1.5 text-xs"
                      >
                        <span className="font-bold text-white truncate">{fm.name}</span>
                        <span className="font-mono text-[11px] text-amber-300 shrink-0">
                          Phím [{fm.hotkey}]
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onInspectHero(pickingSide === 1 ? p1Id : p2Id)}
                  className="w-full py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs cursor-pointer whitespace-nowrap"
                >
                  Mở Giao Diện Riêng · Xem Từng Dạng &amp; Lắp Ngọc
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenLiveOps('ROSTER')}
                    className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Kho Skin &amp; Chiêu
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMoveList}
                    className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Bảng Chiêu
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onStart}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white border border-amber-300 font-display text-base font-black tracking-wider cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-4 h-4" />
                  <span>XUẤT CHIẾN NGAY</span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SCREEN 3A: DEDICATED PIRATE RANKED LADDER (1V1, 2V2 RƯƠNG, 3V3)       */}
      {/* ===================================================================== */}
      {hubScreen === 'RANKED' && !activeLiveOpsModal && (
        <RankedArenaScreen
          profile={profile}
          rtState={rtState}
          onJoinOnlineQueue={onJoinOnlineQueue}
        />
      )}

      {/* ===================================================================== */}
      {/* SCREEN 3B: OTHER MODES (CO-OP BOSS, OFFLINE AI/2P/TRAINING, PRIVATE)  */}
      {/* ===================================================================== */}
      {hubScreen === 'MODES' && !activeLiveOpsModal && (
        <div className="pointer-events-auto flex-1 overflow-y-auto bg-[#080d18]/92 px-6 py-5 flex flex-col gap-5">
          {/* Header + World / Rules Configuration */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <h1 className="font-display text-2xl font-black text-white">
                {t('modes.title')}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('modes.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {/* Format 3v3 / 1v1 */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
                {(['3v3', '1v1'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onSetTeamFormat(fmt)}
                    className={`px-3 py-1 rounded-md font-bold cursor-pointer whitespace-nowrap ${
                      teamFormat === fmt ? 'bg-amber-400 text-stone-950' : 'text-slate-300'
                    }`}
                  >
                    {fmt === '3v3' ? t('modes.team3v3') : t('modes.solo1v1')}
                  </button>
                ))}
              </div>

              {/* Weather */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
                {(
                  [
                    { id: 'sunset', label: t('modes.weatherSunset') },
                    { id: 'storm', label: t('modes.weatherStorm') },
                    { id: 'moonlight', label: t('modes.weatherMoon') },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onSetWeather(w.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                      weather === w.id ? 'bg-sky-400 text-stone-950 font-bold' : 'text-slate-300'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>

              {/* Graphics */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
                {(
                  [
                    { id: 'low', label: t('modes.qualLow') },
                    { id: 'medium', label: t('modes.qualMed') },
                    { id: 'high', label: t('modes.qualHigh') },
                  ] as const
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onSetGraphicsQuality(q.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap ${
                      graphicsQuality === q.id
                        ? 'bg-emerald-400 text-stone-950 font-bold'
                        : 'text-slate-300'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Non-Ranked Battle Mode Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Mode 1: Co-op Boss Raid */}
            <div className="flex flex-col justify-between rounded-xl border border-rose-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-rose-300">
                  {t('modes.bossTag')}
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  {t('modes.bossTitle')}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t('modes.bossDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinOnlineQueue('COOP_BOSS_RAID')}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-4 h-4" />
                <span>{t('modes.bossCta')}</span>
              </button>
            </div>

            {/* Mode 2: Offline AI / 2P Local / Training */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-700 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-sky-300">
                  {t('modes.offlineTag')}
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  {t('modes.offlineTitle')}
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: '1p_ai', label: isEn ? '1P VS AI' : '1P Đấu AI' },
                      { id: '2p_local', label: isEn ? '2P Local' : '2P Cùng Máy' },
                      { id: 'training', label: isEn ? 'Training Lab' : 'Phòng Tập' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSetMode(m.id)}
                      className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer whitespace-nowrap ${
                        mode === m.id
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-slate-900 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {mode === '1p_ai' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-slate-400 mr-1">AI:</span>
                    {(
                      [
                        { id: 'rookie', label: isEn ? 'Rookie' : 'Tân Binh' },
                        { id: 'warlord', label: isEn ? 'Warlord' : 'Thất Vũ Hải' },
                        { id: 'yonko', label: isEn ? 'Yonko' : 'Tứ Hoàng' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onSetDifficulty(d.id)}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          difficulty === d.id
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onStart}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                <span>{t('modes.offlineCta')}</span>
              </button>
            </div>

            {/* Mode 6: 1-Click Private Friend Room */}
            <div className="flex flex-col justify-between rounded-xl border border-purple-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-purple-300">
                  {t('modes.privateTag')}
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  {t('modes.privateTitle')}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t('modes.privateDesc')}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder={t('modes.roomPlaceholder')}
                    maxLength={10}
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (joinCodeInput.trim().length >= 4) {
                        onJoinPrivateRoom(joinCodeInput.trim());
                        setJoinCodeInput('');
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    {t('modes.joinRoom')}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCreatePrivateRoom('RANKED_1V1')}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>{t('modes.createRoom')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
