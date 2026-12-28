import { isOriginalHeroEdition } from '../shared/originalHeroEdition';
import './components/phonePages.css';
import type { HeroMasteryRecord } from '../shared/heroMastery';
import { firstAuthTab, rememberAccountHere } from './auth/knownHere';
import { RiftEntryScreen } from './components/rift/RiftEntryScreen';
import { RIFT_ENTRY_MS, type RiftEntry } from './components/rift/riftEntry';
import { teamChat } from './game/teamChat';
import { LeftMatchCard } from './components/LeftMatchCard';
import React, { Suspense, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Toaster, toast } from 'sonner';
import {
  importWithRetry,
  isChunkLoadError,
  lazyWithRetry,
  recoverFromStaleChunk,
} from './utils/lazyWithRetry';
import {
  LAUNCH_SPECIAL_MODE_EVENT,
  markStorySagaChapterCleared,
  type SpecialModeLaunchDetail,
} from './game/specialModesCatalog';
import {
  ALL_FIGHTER_IDS,
  isAdvancedObservationHakiOwned,
  type FighterId,
  type ScrollSlot,
  GUEST_TRAINING_FIGHTERS,
} from '../shared/economyCatalog';
import { INITIAL_BOUNTY_ELO, type MobaMapThemeId } from '../shared/combatConstants';
import type { CustomSkillBinding } from '../shared/customSkillsCatalog';
import {
  clampShipLevel,
  computeShipCombatBonuses,
  DEFAULT_STARTER_SHIP_ID,
  isValidShipId,
  type ShipId,
} from '../shared/shipsCatalog';
import { BrandTitleLogo } from './components/BrandLogo';
import { SpotlightFeatureTour } from './components/SpotlightFeatureTour';
import { BotTrainingGateModal } from './components/BotTrainingGateModal';
import {
  applyServerIpOnboardingStatus,
  hasCompletedAnyBotWarmup,
  markBotModeCleared,
  resolveTrainingBucket,
  shouldAutoTriggerFirstIpGuide,
  type TrainingModeBucket,
} from './utils/onboardingProgress';
import { lobbyMusicController } from './utils/lobbyMusic';
import { useMobaAudio } from './game/MobaAudio';
import type { GameEngine } from './game/GameEngine';
import type { TrainingPresetId } from './components/CombatHUD';
import type { TouchControls } from './components/TouchHud';

// Parallel module-scope chunk prefetch when landing directly on /play (eliminates sequential useEffect waterfall!)
if (typeof window !== 'undefined') {
  const bootPath = window.location.pathname.toLowerCase();
  if (bootPath === '/play' || bootPath.startsWith('/play/')) {
    void import('./components/TitleScreen').catch(() => {});
    void import('./game/GameEngine').catch(() => {});
  }
}

const DEFAULT_BOOT_P1_SQUAD: [CharacterId, CharacterId, CharacterId] = ['luffy', 'zoro', 'sanji'];
const DEFAULT_BOOT_P2_SQUAD: [CharacterId, CharacterId, CharacterId] = [
  'kaido',
  'katakuri_mochi',
  'doflamingo_string',
];
import type { ActiveLiveOpsModal, QuestTabId } from './components/LiveOpsModals';
import type {
  OfflineDraftMode,
  PreBattleDraftResult,
} from './components/PreBattleDraftModal';
import type { HeroShowcaseModal as HeroShowcaseModalType } from './components/HeroShowcaseModal';
import type { TrainingSetupConfig } from './components/TrainingSetupModal';
import { clampPetLevel, type PetId } from '../shared/petsCatalog';
import type { DocsSectionId } from './landing/LandingDocsPortal';
import { getBattleItemById, type BattleItemId } from '../shared/battleItemsCatalog';
import { getAppLanguage } from './i18n';
import { siteHome } from './siteLinks';
import { useMobaMusicToggle } from './game/MobaAudio';
import { getLocalizedServerNotice } from './i18n/catalogLocalization';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from './network/LiveOpsClient';
import type {
  AIDifficulty,
  CharacterId,
  ConditionalSkillId,
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  SkillSlot,
  StageId,
  TeamFormat,
  TrainingDummyMode,
  WeatherId,
} from './game/types';
import {
  normalizeOnlineQueueMode,
  type ClientWsPacket,
  type MatchSettlementPayload,
  type MobaPingType,
  type MobaSummonerSpellId,
  type MobaSurrenderVoteState,
  type OnlineQueueMode,
  type ServerWsPacket,
} from '../shared/protocol';

type ReadyCheckPacket = Extract<ServerWsPacket, { type: 'match_ready_check' }>;

type ExtendedRtSnapshot = RealtimeStateSnapshot & {
  readyCheck?: ReadyCheckPacket | null;
  mobaSurrenderVote?: MobaSurrenderVoteState | null;
};

type GameEngineInstance = GameEngine & {
  setBackgroundThrottled?: (covered: boolean) => void;
  setMobaCameraPeek?: (target: { x: number; z: number } | null) => void;
  setMobaMinimapPeek?: (target: { x: number; z: number } | null) => void;
  setVirtualJoystickInput?: (dx: number, dz: number) => void;
  triggerMobaRecall?: (cancel?: boolean) => void;
  applyMobaHitAck?: (pkt: { targetKind?: string; targetId?: string; hpAfter?: number; maxHp?: number; killed?: boolean }) => void;
  applyMobaSnapshot?: (
    pkt: Extract<ServerWsPacket, { type: 'moba_snapshot' }>,
    localUid: string
  ) => void;
  applyMobaEvent?: (pkt: Extract<ServerWsPacket, { type: 'moba_event' }>) => void;
  applyMobaPing?: (pkt: Extract<ServerWsPacket, { type: 'moba_ping' }>) => void;
  onMobaAction?: ((pkt: ClientWsPacket) => void) | null;
  onMobaEntry?: ((entry: RiftEntry) => void) | null;
  onMobaEntryReady?: ((uid: string) => void) | null;
  skipMobaEntry?: () => void;
  toggleMobaCameraLock?: () => void;
  rotateMobaCameraStep?: (yawDeg: number, pitchDeg?: number) => void;
  resetMobaCameraView?: () => void;
  adjustMobaCameraZoom?: (delta: number) => void;
  triggerMobaAllyUnionUltimate?: () => boolean;
  pressMobaSummonerSpell?: () => void;
  selectMobaSummonerSpell?: (spellId: MobaSummonerSpellId) => void;
  startMobaRiftBotDemo?: (opts?: {
    fighterId?: FighterId;
    skinId?: string;
    username?: string;
    mapTheme?: MobaMapThemeId;
    allyFighterIds?: [CharacterId, CharacterId];
    enemyFighterIds?: [CharacterId, CharacterId, CharacterId];
    summonerSpellId?: MobaSummonerSpellId;
    difficulty?: AIDifficulty;
  }) => void;
  start2v2BotDemo?: (opts?: {
    fighterId?: CharacterId;
    stage?: StageId;
  }) => void;
  isMobaBotDemoActive?: () => boolean;
  handleLocalMobaDemoAction?: (pkt: ClientWsPacket) => void;
};

// Route-level & heavy-modal lazy chunks so /login and the help pages never download 3D/game/modal bundles
const LandingDocsPortal = lazyWithRetry(() =>
  import('./landing/LandingDocsPortal').then((m) => ({ default: m.LandingDocsPortal }))
);
const AdminDashboardPage = lazyWithRetry(() =>
  import('./admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AuthPortalPage = lazyWithRetry(() =>
  import('./auth/AuthPortalPage').then((m) => ({ default: m.AuthPortalPage }))
);
const TitleScreen = lazyWithRetry(() =>
  import('./components/TitleScreen').then((m) => ({ default: m.TitleScreen }))
);
const CombatHUD = lazyWithRetry(() =>
  import('./components/CombatHUD').then((m) => ({ default: m.CombatHUD }))
);
const MatchResult = lazyWithRetry(() =>
  import('./components/result/MatchResult').then((m) => ({ default: m.MatchResult }))
);
const MoveListModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.MoveListModal }))
);
const PauseModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.PauseModal }))
);
const LiveOpsModals = lazyWithRetry(() =>
  import('./components/LiveOpsModals').then((m) => ({ default: m.LiveOpsModals }))
);
const OnlineDraftOverlay = lazyWithRetry(() =>
  import('./components/OnlineDraftOverlay').then((m) => ({ default: m.OnlineDraftOverlay }))
);
const CasualRoomPage = lazyWithRetry(() =>
  import('./components/CasualRoomPage').then((m) => ({ default: m.CasualRoomPage }))
);
const MatchReadyCheck = lazyWithRetry(() =>
  import('./components/MatchReadyCheck').then((m) => ({ default: m.MatchReadyCheck }))
);
const PreBattleDraftModal = lazyWithRetry(() =>
  import('./components/PreBattleDraftModal').then((m) => ({ default: m.PreBattleDraftModal }))
);
const TrainingSetupModal = lazyWithRetry(() =>
  import('./components/TrainingSetupModal').then((m) => ({ default: m.TrainingSetupModal }))
);
const WantedPosterModal = lazyWithRetry(() =>
  import('./components/WantedPosterModal').then((m) => ({ default: m.WantedPosterModal }))
);
const ModelStudioModal = lazyWithRetry(() =>
  import('./components/ModelStudioModal').then((m) => ({ default: m.ModelStudioModal }))
);
const HeroShowcaseModal = lazyWithRetry(() =>
  import('./components/HeroShowcaseModal').then((m) => ({ default: m.HeroShowcaseModal }))
);
const SettingsModal = lazyWithRetry(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const AuthModal = lazyWithRetry(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const FriendsAndProfileModal = lazyWithRetry(() =>
  import('./components/FriendsAndProfileModal').then((m) => ({
    default: m.FriendsAndProfileModal,
  }))
);
const TacticalBattleItemBar = lazyWithRetry(() =>
  import('./components/TacticalItemShopOverlay').then((m) => ({
    default: m.TacticalBattleItemBar,
  }))
);
const TacticalRoundShopModal = lazyWithRetry(() =>
  import('./components/TacticalItemShopOverlay').then((m) => ({
    default: m.TacticalRoundShopModal,
  }))
);

const ShowcaseModalWithRotate = HeroShowcaseModal as React.ComponentType<
  React.ComponentProps<typeof HeroShowcaseModalType> & {
    onRotateModel?: (deltaYaw: number) => void;
    onZoomModel?: (delta: number) => void;
    onResetZoom?: () => void;
  }
>;

const CombatHUDView = CombatHUD as React.ComponentType<
  React.ComponentProps<typeof CombatHUD> & {
    onMobaMinimapPeek?: (target: { x: number; z: number } | null) => void;
    onMobaPing?: (pingType: MobaPingType, x: number, z: number) => void;
    onTeamChat?: (text: string) => void;
    onMobaRecall?: (cancel?: boolean) => void;
    onMobaSurrender?: (vote: 'yes' | 'no') => void;
    onMobaShopBuy?: (itemId: string, sellSlotIndex?: number) => void;
    onOpenMobaShop?: () => void;
    onMobaAllyUnion?: () => void;
    onMobaCastSummoner?: () => void;
    onMobaSelectSummoner?: (spellId: MobaSummonerSpellId) => void;
    onMobaCameraAction?: (
      action:
        | 'toggle_lock'
        | 'toggle_follow_heading'
        | 'reset'
        | 'rotate_left'
        | 'rotate_right'
        | 'tilt_up'
        | 'tilt_down'
        | 'zoom_in'
        | 'zoom_out'
        | 'set_zoom',
      value?: number
    ) => void;
    onVirtualJoystick?: (dx: number, dz: number) => void;
    mobaSurrenderVote?: MobaSurrenderVoteState | null;
    onTriggerRelayTagV?: (requestIndex?: 0 | 1) => void;
    onDeclineRelayTag?: (requestIndex?: 0 | 1) => void;
  }
>;

// The shop's real props already include the MOBA fields; no widening cast, so a misnamed
// prop (the old `onMobaShopBuy`, which the modal never read) is a type error.
const TacticalRoundShopModalView = TacticalRoundShopModal;

const DOCS_SECTION_PATHS: Record<DocsSectionId, string> = {
  guide: '/guide',
  controls: '/controls',
  ranked: '/ranked-guide',
  faq: '/support',
  privacy: '/privacy',
  terms: '/terms',
  'fair-play': '/fair-play',
  refund: '/refund',
};

function getDocsPathForSection(section: DocsSectionId): string {
  return DOCS_SECTION_PATHS[section] ?? '/guide';
}

function RouteLoadingFallback() {
  return (
    <div className="fixed inset-0 z-[160] flex flex-col items-center justify-center bg-[#050814] text-amber-300 px-6 text-center">
      <BrandTitleLogo priority className="h-24 sm:h-28 w-auto max-w-[340px]" />
      <div className="mt-2 font-display text-xs sm:text-sm font-black tracking-[0.24em] text-amber-300/90 uppercase">
        GRAND BATTLE GROUNDS
      </div>
      <div className="mt-2 text-xs text-slate-400 tracking-widest uppercase">
        Loading...
      </div>
    </div>
  );
}

type ProfileWithProgression = ClientUserProfile & {
  runeLevels?: Record<string, number>;
  unlockedRuneRings?: number;
  masteryLevels?: Record<string, number>;
  equippedShipId?: string | null;
  shipLevels?: Record<string, number>;
};

type LoadoutWithScrolls = ClientUserProfile['loadouts'][FighterId] & {
  equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
  equippedCustomSkills?: CustomSkillBinding[];
  equippedFormSkills?: Record<string, CustomSkillBinding[]>;
  equippedComboTechs?: string[];
};

/** Whether somebody who has not signed in may bring this hero to training: their own ones and Zoro. */
function isGuestTrainingHero(profile: ClientUserProfile | null, id: FighterId): boolean {
  return (
    id === 'luffy' ||
    GUEST_TRAINING_FIGHTERS.includes(id) ||
    Boolean(profile?.ownedFighters?.includes(id))
  );
}

interface ErrorBoundaryState {
  errorMessage: string | null;
  isUpdatingVersion: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { errorMessage: null, isUpdatingVersion: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const chunkErr = isChunkLoadError(error);
    return {
      errorMessage: error instanceof Error ? error.message : String(error),
      isUpdatingVersion: chunkErr,
    };
  }

  componentDidCatch(error: unknown): void {
    console.error('Application UI boundary caught error:', error);
    if (isChunkLoadError(error)) {
      const reloading = recoverFromStaleChunk();
      if (!reloading && this.state.isUpdatingVersion) {
        this.setState({ isUpdatingVersion: false });
      }
    }
  }

  render(): React.ReactNode {
    const isEn = getAppLanguage() === 'en';
    if (this.state.isUpdatingVersion) {
  return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b101b] px-6 text-center text-slate-100">
          <div className="max-w-md rounded-xl border border-amber-400/40 bg-[#121829] p-6 flex flex-col items-center gap-3 shadow-2xl">
            <div
              className="h-9 w-9 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin"
              aria-hidden="true"
            />
            <h2 className="font-display text-xl font-black text-amber-300">
              {isEn ? 'Updating to latest version...' : 'Đang cập nhật phiên bản mới...'}
            </h2>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Synchronizing latest GRAND BATTLE GROUNDS assets...'
                : 'Đang đồng bộ tài nguyên mới nhất của GRAND BATTLE GROUNDS...'}
            </p>
          </div>
        </div>
      );
    }
    if (this.state.errorMessage) {
  return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b101b] px-6 text-center text-slate-100">
          <div className="max-w-lg rounded-xl border border-rose-500/50 bg-[#121829] p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-black text-amber-300">
              {isEn ? 'Interface Error Occurred' : 'Đã xảy ra sự cố giao diện'}
            </h2>
            <p className="mt-2 break-words text-xs text-rose-200">
              {this.state.errorMessage}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => this.setState({ errorMessage: null, isUpdatingVersion: false })}
                className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300 cursor-pointer"
              >
                {isEn ? 'Resume Game' : 'Tiếp tục trò chơi'}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700 cursor-pointer"
              >
                {isEn ? 'Reload Page' : 'Tải lại trang'}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

type PortalRouteView = 'GAME' | 'AUTH' | 'ADMIN' | 'DOCS';

const VALID_DOCS_SECTIONS: ReadonlySet<DocsSectionId> = new Set([
  'guide',
  'controls',
  'ranked',
  'privacy',
  'terms',
  'fair-play',
  'refund',
  'faq',
]);

function resolveDocsSectionFromPath(
  pathname: string,
  params: URLSearchParams
): DocsSectionId | null {
  const cleanPath =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (cleanPath === '/guide' || cleanPath === '/guides' || cleanPath === '/how-to-play') {
    const rawTab = params.get('tab')?.toLowerCase() as DocsSectionId | undefined;
    if (rawTab && VALID_DOCS_SECTIONS.has(rawTab)) {
      return rawTab;
    }
    return 'guide';
  }
  if (cleanPath === '/controls') {
    return 'controls';
  }
  if (cleanPath === '/ranked-guide') {
    return 'ranked';
  }
  if (cleanPath === '/privacy' || cleanPath === '/privacy-policy') {
    return 'privacy';
  }
  if (cleanPath === '/terms' || cleanPath === '/terms-of-service') {
    return 'terms';
  }
  if (cleanPath === '/fair-play' || cleanPath === '/anti-cheat') {
    return 'fair-play';
  }
  if (
    cleanPath === '/refund' ||
    cleanPath === '/refund-policy' ||
    cleanPath === '/payment-policy'
  ) {
    return 'refund';
  }
  if (cleanPath === '/faq' || cleanPath === '/support') {
    return 'faq';
  }
  return null;
}

/** The website is made of pages of its own (src/site, drawn by the server), so going there leaves the app. */
function openWebsite(): void {
  if (window.matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    window.location.assign('/play');
    return;
  }
  const ref = new URLSearchParams(window.location.search).get('ref');
  const home = siteHome(getAppLanguage());
  window.location.assign(ref ? `${home}?ref=${encodeURIComponent(ref)}` : home);
}

function resolvePortalViewFromWindow(): {
  view: PortalRouteView;
  authTab: 'LOGIN' | 'REGISTER';
  docsSection: DocsSectionId;
} {
  if (typeof window === 'undefined') {
    return { view: 'GAME', authTab: 'LOGIN', docsSection: 'guide' };
  }
  const pathname = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const matchedDocsSection = resolveDocsSectionFromPath(pathname, params);
  if (matchedDocsSection) {
    return { view: 'DOCS', authTab: 'LOGIN', docsSection: matchedDocsSection };
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { view: 'ADMIN', authTab: 'LOGIN', docsSection: 'guide' };
  }
  if (pathname === '/register') {
    return { view: 'AUTH', authTab: 'REGISTER', docsSection: 'guide' };
  }
  if (pathname === '/login' || pathname === '/auth') {
    const tabParam = params.get('tab')?.toUpperCase();
    return {
      view: 'AUTH',
      authTab: tabParam === 'REGISTER' ? 'REGISTER' : 'LOGIN',
      docsSection: 'guide',
    };
  }
  return { view: 'GAME', authTab: 'LOGIN', docsSection: 'guide' };
}

const NO_ONE_READY: ReadonlySet<string> = new Set();

export default function App() {
  const initialPortal = resolvePortalViewFromWindow();
  const [portalView, setPortalView] = useState<PortalRouteView>(initialPortal.view);
  const [docsSection, setDocsSection] = useState<DocsSectionId>(initialPortal.docsSection);
  const docsSectionRef = useRef<DocsSectionId>(initialPortal.docsSection);
  docsSectionRef.current = docsSection;
  const [gameBooted, setGameBooted] = useState<boolean>(initialPortal.view === 'GAME');
  const [engineReady, setEngineReady] = useState<boolean>(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngineInstance | null>(null);
  const syncedLoadoutSigRef = useRef<Map<FighterId, string>>(new Map());
  const lastSyncedShipKeyRef = useRef<string>('');
  const profileRef = useRef<ClientUserProfile | null>(liveOpsClient.getProfile());
  const hudModeRef = useRef<GameMode>('1p_ai');
  const hudPhaseRef = useRef<HudSnapshot['phase'] | null>(null);
  const liveRoomRef = useRef<string | null>(null);
  /** The room whose draft this page has seen: only then are spell and pet its own choice to send. */
  const draftRoomRef = useRef<string | null>(null);
  const hudTeamFormatRef = useRef<TeamFormat>('1v1');
  const hudOnlineModeRef = useRef<OnlineQueueMode | null>(null);
  const p1CharRef = useRef<CharacterId>('luffy');
  const p2CharRef = useRef<CharacterId>('kaido');
  const p1SquadIdsRef = useRef<[CharacterId, CharacterId, CharacterId]>([
    'luffy',
    'zoro',
    'sanji',
  ]);
  const combatSeqRef = useRef<number>(0);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const p1s0 = hud?.p1SquadIds?.[0] ?? DEFAULT_BOOT_P1_SQUAD[0];
  const p1s1 = hud?.p1SquadIds?.[1] ?? DEFAULT_BOOT_P1_SQUAD[1];
  const p1s2 = hud?.p1SquadIds?.[2] ?? DEFAULT_BOOT_P1_SQUAD[2];
  const stableTitleP1Squad = useMemo<[CharacterId, CharacterId, CharacterId]>(
    () => [p1s0, p1s1, p1s2],
    [p1s0, p1s1, p1s2]
  );
  const p2s0 = hud?.p2SquadIds?.[0] ?? DEFAULT_BOOT_P2_SQUAD[0];
  const p2s1 = hud?.p2SquadIds?.[1] ?? DEFAULT_BOOT_P2_SQUAD[1];
  const p2s2 = hud?.p2SquadIds?.[2] ?? DEFAULT_BOOT_P2_SQUAD[2];
  const stableTitleP2Squad = useMemo<[CharacterId, CharacterId, CharacterId]>(
    () => [p2s0, p2s1, p2s2],
    [p2s0, p2s1, p2s2]
  );
  const [initError, setInitError] = useState<string | null>(null);
  const [showMoveList, setShowMoveList] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const mobaMusicSettings = useMobaMusicToggle(Boolean(hud?.muted));
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'LOGIN' | 'REGISTER'>(
    initialPortal.authTab
  );
  // Kept in both languages: the login page has its own language switch.
  const [authReason, setAuthReason] = useState<{ vi: string; en: string } | null>(null);
  const pendingAuthActionRef = useRef<(() => void) | null>(null);
  const pendingHeroSelectRef = useRef<FighterId | null>(null);
  const soloShipSelectionRef = useRef<{ shipId: ShipId; level: number } | null>(null);
  const teamVotedShipRef = useRef<{ shipId: ShipId; level: number } | null>(null);
  const [showWantedPoster, setShowWantedPoster] = useState(false);
  const [showModelStudio, setShowModelStudio] = useState(false);
  const [inspectedHeroId, setInspectedHeroId] = useState<FighterId | null>(null);
  const inspectedHeroIdRef = useRef<FighterId | null>(null);
  inspectedHeroIdRef.current = inspectedHeroId;
  const [titleHubScreen, setTitleHubScreen] = useState<'LOBBY_3D' | 'FIGHTERS' | 'RANKED' | 'MODES'>('LOBBY_3D');
  const [activeLiveOpsModal, setActiveLiveOpsModal] = useState<ActiveLiveOpsModal>(null);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [friendsModalMode, setFriendsModalMode] = useState<'FRIENDS' | 'MY_PROFILE'>('FRIENDS');
  const [inspectedPlayerTarget, setInspectedPlayerTarget] = useState<string | null>(null);
  const [profile, setProfile] = useState<ClientUserProfile | null>(() =>
    liveOpsClient.getProfile()
  );
  const [rtState, setRtState] = useState<RealtimeStateSnapshot>(() =>
    liveOpsClient.getRealtimeState()
  );
  const [readyCheckFallback, setReadyCheckFallback] = useState<ReadyCheckPacket | null>(null);
  const [mobaSurrenderFallback, setMobaSurrenderFallback] =
    useState<MobaSurrenderVoteState | null>(null);
  const [mobaShopOpen, setMobaShopOpen] = useState(false);
  const [mobaLaunching, setMobaLaunching] = useState(false);
  // The 5v5 entry screen: both teams while the map loads, then it opens onto the battlefield
  const [riftEntry, setRiftEntry] = useState<RiftEntry | null>(null);
  const [riftReady, setRiftReady] = useState<ReadonlySet<string>>(NO_ONE_READY);
  useEffect(() => {
    if (mobaLaunching || !riftEntry) return;
    const t = window.setTimeout(() => setRiftEntry(null), RIFT_ENTRY_MS.leave);
    return () => window.clearTimeout(t);
  }, [mobaLaunching, riftEntry]);
  // Safety net: never leave the 3v3 launch overlay stuck on screen
  useEffect(() => {
    if (!mobaLaunching) return;
    const t = window.setTimeout(() => setMobaLaunching(false), 30000);
    return () => window.clearTimeout(t);
  }, [mobaLaunching]);
  const [casualRoomPageOpen, setCasualRoomPageOpen] = useState(false);
  const [featureTourOpen, setFeatureTourOpen] = useState<boolean>(false);
  const [botGateTarget, setBotGateTarget] = useState<TrainingModeBucket | null>(null);
  const pendingWarmupStartRef = useRef<{ fighterId: FighterId } | null>(null);
  const [webglContextLost, setWebglContextLost] = useState(false);
  const lastMobaMapThemeRef = useRef<MobaMapThemeId | undefined>(undefined);
  const [adClaimedForMatch, setAdClaimedForMatch] = useState(false);
  /** The result of a match that went on after its player had left for the lobby. */
  const [lateResult, setLateResult] = useState<MatchSettlementPayload | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [offlineDraftState, setOfflineDraftState] = useState<{
    open: boolean;
    mode: OfflineDraftMode;
    teamSize: 1 | 2 | 3;
    mobaMapTheme?: MobaMapThemeId;
    mobaBotRoster?: {
      allyFighterIds?: [FighterId, FighterId];
      enemyFighterIds?: [FighterId, FighterId, FighterId];
    };
    mobaBotPreset?: 'normal' | 'easy_tutorial';
  } | null>(null);
  const [draftSelectedPetId, setDraftSelectedPetId] = useState<PetId | null>(null);
  const [draftSelectedSummonerSpell, setDraftSelectedSummonerSpell] =
    useState<MobaSummonerSpellId>('flash');
  const [draftSelectedBattleItems, setDraftSelectedBattleItems] = useState<BattleItemId[]>([
    'item_sanji_meat',
  ]);
  const draftLoadoutRef = useRef<{
    petId: PetId | null | undefined;
    summonerSpell: MobaSummonerSpellId;
    battleItems: BattleItemId[];
  }>({
    petId: undefined,
    summonerSpell: 'flash',
    battleItems: ['item_sanji_meat'],
  });
  draftLoadoutRef.current = {
    petId: draftSelectedPetId,
    summonerSpell: draftSelectedSummonerSpell,
    battleItems: draftSelectedBattleItems,
  };
  const [trainingSetupState, setTrainingSetupState] = useState<{
    open: boolean;
    initialP1FighterId: FighterId;
    initialTeamSize: 1 | 2 | 3;
  } | null>(null);
  const preTrainingRestoreRef = useRef<{
    mode: GameMode;
    teamFormat: TeamFormat;
    stage: StageId;
    difficulty: AIDifficulty;
    p1SquadIds: [FighterId, FighterId, FighterId];
    p2SquadIds: [FighterId, FighterId, FighterId];
    p1SkinId: string;
    petId: PetId | null;
    petLevel: number;
    shipId: ShipId;
    shipLevel: number;
  } | null>(null);

  // Pause/throttle background 3D WebGL loop whenever portalView !== 'GAME' or an opaque modal/full-page screen covers the arena
  // (intentionally excludes inspectedHeroId, TrainingSetupModal, and PreBattleDraftModal because they share the live 3D canvas)
  const isLiveHeroStageOpen = Boolean(
    inspectedHeroId ||
      trainingSetupState?.open ||
      offlineDraftState?.open ||
      rtState.draftState
  );
  const isLiveHeroStageOpenRef = useRef<boolean>(isLiveHeroStageOpen);
  isLiveHeroStageOpenRef.current = isLiveHeroStageOpen;

  const isBackgroundCovered =
    portalView !== 'GAME' ||
    Boolean(
      activeLiveOpsModal ||
        friendsModalOpen ||
        showSettings ||
        showWantedPoster ||
        showModelStudio ||
        showAuthModal ||
        (hud?.phase !== 'playing' &&
          (titleHubScreen === 'FIGHTERS' || titleHubScreen === 'MODES') &&
          !isLiveHeroStageOpen)
    );
  const backgroundCoveredRef = useRef<boolean>(isBackgroundCovered);
  backgroundCoveredRef.current = isBackgroundCovered;

  // Harbor Voyage in the 3D lobby; fades out in combat.
  const isLobbyMusicActive = portalView === 'GAME' && (!hud || hud.phase === 'title');
  useEffect(() => {
    lobbyMusicController.setScreenActive(isLobbyMusicActive);
  }, [isLobbyMusicActive]);

  // First-Time IP Onboarding Check: ONLY trigger automatic tours for a brand-new IP!
  useEffect(() => {
    let active = true;
    void liveOpsClient.fetchIpOnboardingStatus().then((status) => {
      if (!active || !status) return;
      applyServerIpOnboardingStatus(status);
      if (shouldAutoTriggerFirstIpGuide('LOBBY')) {
        setFeatureTourOpen(true);
        void liveOpsClient.ackIpOnboarding({ scope: 'LOBBY' });
      }
    });
  return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
  return () => {
      lobbyMusicController.setScreenActive(false);
    };
  }, []);

  // 5v5 MOBA battle theme, announcer stingers & SFX (silent outside Rift matches).
  useMobaAudio(hud, portalView === 'GAME');

  const navigatePortal = useCallback(
    (
      nextView: PortalRouteView,
      targetPath?: string,
      nextAuthTab?: 'LOGIN' | 'REGISTER',
      nextDocsSection?: DocsSectionId
    ) => {
      if (nextAuthTab) {
        setAuthInitialTab(nextAuthTab);
      }
      if (nextDocsSection) {
        docsSectionRef.current = nextDocsSection;
        setDocsSection(nextDocsSection);
      }
      if (nextView === 'GAME') {
        setGameBooted(true);
      }
      setPortalView(nextView);

      if (typeof window !== 'undefined') {
        const currentParams = new URLSearchParams(window.location.search);
        const refCode = currentParams.get('ref');
        const roomCode = currentParams.get('room');
        let finalUrl =
          targetPath ??
          (nextView === 'ADMIN'
            ? '/admin'
            : nextView === 'DOCS'
              ? getDocsPathForSection(nextDocsSection ?? docsSectionRef.current)
              : nextView === 'AUTH'
                ? nextAuthTab === 'REGISTER'
                  ? '/register'
                  : '/login'
                : '/play');
        const nextParams = new URLSearchParams();
        if (refCode && (nextView === 'AUTH' || nextView === 'GAME')) {
          nextParams.set('ref', refCode);
        }
        if (roomCode && nextView === 'GAME') {
          nextParams.set('room', roomCode);
        }
        const qs = nextParams.toString();
        if (qs && !finalUrl.includes('?')) {
          finalUrl = `${finalUrl}?${qs}`;
        }
        if (window.location.pathname + window.location.search !== finalUrl) {
          window.history.pushState({}, '', finalUrl);
        }
      }
    },
    []
  );

  // A page that is loaded again in the middle of a draft or a match goes straight back to it.
  const runningRoom = rtState.activeMatchStart?.roomCode ?? rtState.draftState?.roomCode ?? null;
  useEffect(() => {
    if (runningRoom && portalView !== 'GAME') navigatePortal('GAME', '/play');
    // Only when the room appears: who opens another page later is left alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningRoom]);

  // Sync browser Back/Forward buttons & global custom portal events
  useEffect(() => {
    const syncFromPopState = () => {
      const resolved = resolvePortalViewFromWindow();
      setAuthInitialTab(resolved.authTab);
      docsSectionRef.current = resolved.docsSection;
      setDocsSection(resolved.docsSection);
      if (resolved.view === 'GAME') {
        setGameBooted(true);
      }
      setPortalView(resolved.view);
    };
    const onOpenDocsPortal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ section?: DocsSectionId }>).detail;
      const section: DocsSectionId =
        detail?.section && VALID_DOCS_SECTIONS.has(detail.section) ? detail.section : 'guide';
      navigatePortal('DOCS', getDocsPathForSection(section), undefined, section);
    };
    const onOpenAuthPortal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: 'LOGIN' | 'REGISTER'; reason?: string }>).detail;
      if (detail?.reason !== undefined) {
        setAuthReason(detail.reason ? { vi: detail.reason, en: detail.reason } : null);
      }
      const tab = detail?.tab === 'REGISTER' ? 'REGISTER' : 'LOGIN';
      navigatePortal('AUTH', tab === 'REGISTER' ? '/register' : '/login', tab);
    };
    const onUiCue = (e: Event) => engineRef.current?.playResultCue((e as CustomEvent<Parameters<GameEngine['playResultCue']>[0]>).detail);
    const onOpenFriendsHub = (ev: Event) => {
      const detail = (ev as CustomEvent<{ mode?: 'FRIENDS' | 'MY_PROFILE'; target?: string }>)
        .detail;
      requirePirateAccount(
        'Đăng nhập Hải Tặc để vào Hồ Sơ Cá Nhân, Tải Ảnh & Bạn Bè!',
        'Sign in as a Pirate to open your Profile, Upload Photo & Friends Hub!',
        () => {
          setInspectedPlayerTarget(detail?.target ?? null);
          setFriendsModalMode(detail?.mode === 'MY_PROFILE' ? 'MY_PROFILE' : 'FRIENDS');
          setFriendsModalOpen(true);
        }
      );
    };
    const onInspectPlayerProfile = (ev: Event) => {
      const detail = (ev as CustomEvent<{ target?: string; uid?: string; username?: string }>)
        .detail;
      requirePirateAccount(
        'Đăng nhập Hải Tặc để xem Hồ Sơ & Chiến Tích!',
        'Sign in as a Pirate to view Battle Dossier & Profile!',
        () => {
          setInspectedPlayerTarget(detail?.target ?? detail?.uid ?? detail?.username ?? 'me');
          setFriendsModalMode('MY_PROFILE');
          setFriendsModalOpen(true);
        }
      );
    };
    const onInspectHeroForm = (ev: Event) => {
      const detail = (ev as CustomEvent<unknown>).detail;
      if (detail && typeof detail === 'object') {
        (window as Window & { __gldPendingInspectHeroForm?: unknown }).__gldPendingInspectHeroForm =
          detail;
      }
    };

    const onShipEquipped = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ shipId?: string | null; level?: number; shipLevel?: number }>
      ).detail;
      if (!detail?.shipId || !isValidShipId(detail.shipId)) return;
      const lv = clampShipLevel(detail.level ?? detail.shipLevel ?? 1);
      soloShipSelectionRef.current = { shipId: detail.shipId, level: lv };
      (
        window as Window & { __gldEquippedShipSync?: { shipId: string; level: number } }
      ).__gldEquippedShipSync = { shipId: detail.shipId, level: lv };
      engineRef.current?.setEquippedShip(detail.shipId, lv);
    };
    const onTeamShipSelected = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          shipId?: string | null;
          level?: number;
          shipLevel?: number;
          side?: 'p1' | 'p2';
          teamVotedShip?: { shipId?: string | null; level?: number; shipLevel?: number } | null;
          team2VotedShip?: { shipId?: string | null; level?: number; shipLevel?: number } | null;
        }>
      ).detail;
      if (!detail) return;
      if (detail.team2VotedShip?.shipId && isValidShipId(detail.team2VotedShip.shipId)) {
        const oppLv = clampShipLevel(
          detail.team2VotedShip.level ?? detail.team2VotedShip.shipLevel ?? 1
        );
        engineRef.current?.setTeamVotedShip(detail.team2VotedShip.shipId, oppLv, 'p2');
      }
      const primary = detail.teamVotedShip ?? detail;
      if (primary.shipId === null) {
        teamVotedShipRef.current = null;
        engineRef.current?.setTeamVotedShip(null, 1, detail.side === 'p2' ? 'p2' : 'p1');
        return;
      }
      if (primary.shipId && isValidShipId(primary.shipId)) {
        const lv = clampShipLevel(primary.level ?? primary.shipLevel ?? 1);
        const side = detail.side === 'p2' ? 'p2' : 'p1';
        if (side === 'p1') {
          teamVotedShipRef.current = { shipId: primary.shipId, level: lv };
          (
            window as Window & { __gldTeamVotedShipSync?: { shipId: string; level: number } }
          ).__gldTeamVotedShipSync = { shipId: primary.shipId, level: lv };
        }
        engineRef.current?.setTeamVotedShip(primary.shipId, lv, side);
      }
    };

    window.addEventListener('popstate', syncFromPopState);
    window.addEventListener('gld:open-landing-page', openWebsite);
    window.addEventListener('gld:open-docs-portal', onOpenDocsPortal);
    window.addEventListener('gld:open-auth-portal', onOpenAuthPortal);
    window.addEventListener('gld:open-friends-hub', onOpenFriendsHub);
    window.addEventListener('gld:ui-cue', onUiCue);
    window.addEventListener('gld:inspect-player-profile', onInspectPlayerProfile);
    window.addEventListener('gld:inspect-hero-form', onInspectHeroForm);
    window.addEventListener('gld:ship-equipped', onShipEquipped);
    window.addEventListener('gld:team-ship-selected', onTeamShipSelected);
  return () => {
      window.removeEventListener('popstate', syncFromPopState);
      window.removeEventListener('gld:open-landing-page', openWebsite);
      window.removeEventListener('gld:open-docs-portal', onOpenDocsPortal);
      window.removeEventListener('gld:open-auth-portal', onOpenAuthPortal);
      window.removeEventListener('gld:open-friends-hub', onOpenFriendsHub);
      window.removeEventListener('gld:ui-cue', onUiCue);
      window.removeEventListener('gld:inspect-player-profile', onInspectPlayerProfile);
      window.removeEventListener('gld:inspect-hero-form', onInspectHeroForm);
      window.removeEventListener('gld:ship-equipped', onShipEquipped);
      window.removeEventListener('gld:team-ship-selected', onTeamShipSelected);
    };
  }, [navigatePortal]);

  // Recover seamlessly if Vite fails to preload a hashed CSS/JS chunk after a fresh deploy
  useEffect(() => {
    const onVitePreloadError = (evt: Event) => {
      evt.preventDefault();
      recoverFromStaleChunk();
    };
    window.addEventListener('vite:preloadError', onVitePreloadError);
  return () => {
      window.removeEventListener('vite:preloadError', onVitePreloadError);
    };
  }, []);

  // Silently preload HeroShowcaseModal 1.2s after 3D Lobby mounts so clicking any hero opens in 0ms
  useEffect(() => {
    if (!engineReady || portalView !== 'GAME') return;
    const timer = window.setTimeout(() => {
      void import('./components/HeroShowcaseModal').catch(() => {});
    }, 1200);
  return () => {
      window.clearTimeout(timer);
    };
  }, [engineReady, portalView]);

  const syncFighterLoadoutToEngine = useCallback(
    (engine: GameEngineInstance | null, prof: ClientUserProfile | null, fighterId: FighterId) => {
      if (!engine || !prof) return;
      const extProfile = prof as ProfileWithProgression;
      const ld = prof.loadouts?.[fighterId] as LoadoutWithScrolls | undefined;
      if (!ld) return;

      const masteryLevel = extProfile.masteryLevels?.[fighterId] ?? 0;
      const runeSig = (ld.equippedRuneIds ?? [])
        .map((rid) => (rid ? `${rid}@${extProfile.runeLevels?.[rid] ?? 1}` : '_'))
        .join(',');
      const sig = [
        ld.equippedSkinId ?? '',
        ld.unlockedMaxAwakenTier ?? 0,
        ld.equippedSkill1Id ?? '',
        ld.equippedSkill2Id ?? '',
        runeSig,
        extProfile.unlockedRuneRings ?? 0,
        masteryLevel,
        JSON.stringify(ld.equippedScrollIds ?? null),
        JSON.stringify(ld.equippedCustomSkills ?? null),
        JSON.stringify(ld.equippedFormSkills ?? null),
        JSON.stringify(ld.equippedComboTechs ?? null),
      ].join('|');

      if (syncedLoadoutSigRef.current.get(fighterId) === sig) {
        return;
      }
      syncedLoadoutSigRef.current.set(fighterId, sig);

      engine.applyPlayerLoadout(fighterId, {
        skinId: ld.equippedSkinId,
        maxUnlockedFormTier: ld.unlockedMaxAwakenTier,
        skill1VariantId: ld.equippedSkill1Id,
        skill2VariantId: ld.equippedSkill2Id,
        equippedRuneIds: ld.equippedRuneIds,
        runeLevels: extProfile.runeLevels,
        unlockedRuneRings: extProfile.unlockedRuneRings,
        equippedScrollIds: ld.equippedScrollIds,
        equippedCustomSkills: ld.equippedCustomSkills,
        equippedFormSkills: ld.equippedFormSkills,
        equippedComboTechs: ld.equippedComboTechs,
        masteryLevel,
      });
    },
    []
  );

  // Global Live-Ops profile & realtime WS subscription (active across Auth, Landing & Game)
  useEffect(() => {
    const unsubProfile = liveOpsClient.subscribeProfile((nextProfile) => {
      profileRef.current = nextProfile;
      if (nextProfile && !nextProfile.isGuest) rememberAccountHere();
      startTransition(() => {
        setProfile(nextProfile);
      });
    });

    const unsubRealtime = liveOpsClient.subscribeRealtime((nextRt) => {
      setRtState(nextRt);
      if (nextRt.draftState) draftRoomRef.current = nextRt.draftState.roomCode;
      if (nextRt.lastErrorNotice) {
        setToastNotice(getLocalizedServerNotice(nextRt.lastErrorNotice, getAppLanguage()));
      }
    });

    void liveOpsClient.bootstrapSession();

  return () => {
      unsubRealtime();
      unsubProfile();
    };
  }, []);

  // Dynamically import & mount isolated Three.js WebGL GameEngine ONLY once gameBooted is active
  // so visitors on /welcome or /login never download Three.js or Rapier3D WASM until clicking Play
  useEffect(() => {
    if (!gameBooted) return;
    if (!canvasMountRef.current || engineRef.current) return;

    let cancelled = false;
    let createdEngine: GameEngineInstance | null = null;
    let cleanupListeners: (() => void) | null = null;

    // Preload TitleScreen in parallel with GameEngine so first lobby paint has no Suspense flash
    void import('./components/TitleScreen').catch(() => {});

    void (async () => {
      try {
        const { GameEngine } = await importWithRetry(() => import('./game/GameEngine'));
        if (cancelled) return;
        const mount = canvasMountRef.current;
        if (!mount || engineRef.current) return;

        const params = new URLSearchParams(window.location.search);
        const autostart = params.get('autostart') === '1';
        const forceGpuPipeline = params.get('gpu') === '1';
        const modeParam = params.get('mode') as GameMode | null;
        const p1Param = params.get('p1') as CharacterId | null;
        const p2Param = params.get('p2') as CharacterId | null;
        const validFighters = new Set<string>(ALL_FIGHTER_IDS);

        const engine = new GameEngine(mount, (snapshot) => {
          hudModeRef.current = snapshot.mode;
          hudPhaseRef.current = snapshot.phase;
          hudTeamFormatRef.current = snapshot.teamFormat;
          hudOnlineModeRef.current = snapshot.onlineMode ?? null;
          p1CharRef.current = snapshot.p1.characterId;
          p2CharRef.current = snapshot.p2.characterId;
          p1SquadIdsRef.current = snapshot.p1SquadIds;
          setHud(snapshot);
        }) as GameEngineInstance;
        createdEngine = engine;
        engineRef.current = engine;
        syncedLoadoutSigRef.current.clear();
        lastSyncedShipKeyRef.current = '';
        engine.setBackgroundThrottled?.(backgroundCoveredRef.current);
        engine.setInspectionStudio(Boolean(isLiveHeroStageOpenRef.current));

        engine.onMobaAction = (pkt) => {
          if (engine.isMobaBotDemoActive?.()) {
            engine.handleLocalMobaDemoAction?.(pkt);
            return;
          }
          liveOpsClient.sendWs(pkt);
        };

        engine.onMobaEntry = (entry) => {
          setRiftReady(NO_ONE_READY);
          setRiftEntry(entry);
        };
        engine.onMobaEntryReady = (readyUid) => setRiftReady((prev) => new Set(prev).add(readyUid));

        engine.onLocalCombatSync = (payload) => {
          combatSeqRef.current += 1;
          const mergedAttackEvent =
            payload.attackEvent || payload.ultimateCast || payload.ultimateDodged !== undefined
              ? {
                  ...(payload.attackEvent?.targetUid ? { targetUid: payload.attackEvent.targetUid } : {}),
                  ...(payload.attackEvent?.skillId ? { skillId: payload.attackEvent.skillId } : {}),
                  damage: payload.attackEvent?.damage ?? 0,
                  comboCount: payload.attackEvent?.comboCount ?? 0,
                  moveName:
                    payload.attackEvent?.moveName ??
                    payload.ultimateCast?.skillName ??
                    (payload.ultimateDodged ? 'FutureSightDodge' : 'UltimateResolve'),
                  ultimateCast: payload.ultimateCast ?? payload.attackEvent?.ultimateCast,
                  ultimateDodged: payload.ultimateDodged ?? payload.attackEvent?.ultimateDodged,
                }
              : undefined;
          liveOpsClient.sendWs({
            type: 'combat_input',
            seq: combatSeqRef.current,
            ...payload,
            ...(mergedAttackEvent ? { attackEvent: mergedAttackEvent } : {}),
          });
        };

        engine.onWebglContextLostChange = (lost) => {
          setWebglContextLost(lost);
        };

        engine.onMatchCompleted = (summary) => {
          setAdClaimedForMatch(false);
          if (hudModeRef.current !== 'training' && !summary.onlineMode) {
            const alreadyUnlocked = hasCompletedAnyBotWarmup();
            for (const bucketToUnlock of ['1v1', '2v2', '3v3'] as const) {
              markBotModeCleared(bucketToUnlock, summary.winnerSlot === 1);
              void liveOpsClient.ackIpOnboarding({ botBucket: bucketToUnlock });
            }
            if (!alreadyUnlocked) {
              toast.success(
                getAppLanguage() === 'en'
                  ? 'Warmup battle complete! All Ranked & Online PvP modes (1v1, 2v2, 5v5) are now unlocked!'
                  : '🎉 Đã hoàn thành 1 trận tập luyện 1vs1! Đã mở khóa toàn bộ Đấu Hạng & Đấu Người Online (1v1, 2v2, 5v5)!'
              );
            }
          }
          const activeSpecial = engine.getActiveSpecialMode();
          if (!summary.onlineMode && summary.winnerSlot === 1 && activeSpecial) {
            if (
              activeSpecial.specialMode === 'GRAND_LINE_SAGA' &&
              typeof activeSpecial.chapterNumber === 'number'
            ) {
              markStorySagaChapterCleared(activeSpecial.chapterNumber, summary.durationSec);
              toast.success(
                getAppLanguage() === 'en'
                  ? `🏴‍☠️ Story Island Chapter ${activeSpecial.chapterNumber} cleared! Next chapter unlocked!`
                  : `🏴‍☠️ Hoàn thành Đảo Chương ${activeSpecial.chapterNumber}! Đã mở khóa chặng tiếp theo!`
              );
            } else if (activeSpecial.specialMode === 'BOSS_RAID_SOLO') {
              toast.success(
                getAppLanguage() === 'en'
                  ? '🐉 Yonko Raid Boss defeated! Bonus Bounty & Berry Gold credited!'
                  : '🐉 Đã hạ gục Siêu Boss Tứ Hoàng! Nhận thưởng Truy Nã & Vàng cộng thêm!'
              );
            }
          }
          if (summary.onlineMode) {
            liveOpsClient.sendWs({
              type: 'match_report_complete',
              winnerSlot: summary.winnerSlot,
              p1Damage: Math.round(summary.p1Damage),
              p1MaxCombo: summary.p1MaxCombo,
              durationSec: summary.durationSec,
            });
          } else if (hudModeRef.current !== 'training') {
            void liveOpsClient
              .settleOfflineMatch({
                didWin: summary.winnerSlot === 1,
                damageDealt: Math.round(summary.p1Damage),
                maxCombo: summary.p1MaxCombo,
                playerFighterId: p1CharRef.current,
                opponentFighterId: p2CharRef.current,
              })
              .catch(() => {
                // Offline mode continues cleanly if server is unreachable
              });
          }
        };

        engine.onRelayAction = (pkt) => {
          if (pkt.type === 'relay_tag_request') {
            liveOpsClient.sendRelayTagRequest();
          } else if (pkt.type === 'relay_tag_accept') {
            liveOpsClient.sendRelayTagAccept({
              requesterUid: pkt.requesterUid,
              requestIndex: pkt.requestIndex,
            });
          } else if (pkt.type === 'relay_tag_decline') {
            liveOpsClient.sendRelayTagDecline({
              requesterUid: pkt.requesterUid,
              requestIndex: pkt.requestIndex,
            });
          } else if (pkt.type === 'relay_solo_switch') {
            liveOpsClient.sendRelaySoloSwitch(pkt.benchIndex);
          }
        };

        // The page can be back before the 3D is: what the server says about a running match waits in the client's state until then.
        let engineUp = false;
        const onPacket = (packet: ServerWsPacket) => {
          if (!engineUp) return;
          const uid = profileRef.current?.uid ?? '';
          if (packet.type === 'region_stop' && packet.interrupted) {
            setMobaLaunching(false);
            setMobaSurrenderFallback(null);
            engine.clearOnlineMode(false);
            engine.setPhase('title');
            toast.error(getAppLanguage() === 'en' ? 'Match server disconnected. No rank points lost.' :
              'Mất kết nối máy chủ trận đấu. Trận đã huỷ và không trừ điểm.');
            return;
          }
          if (packet.type === 'match_ready_check') {
            setReadyCheckFallback(packet.status === 'PENDING' ? packet : null);
            return;
          }
          if (packet.type === 'match_settled') {
            // The match went on without its player, who waits in the lobby.
            if (hudPhaseRef.current === 'title' && packet.settlement.report) setLateResult(packet.settlement);
            return;
          }
          if (packet.type === 'moba_hit_ack') {
            engine.applyMobaHitAck?.(packet);
            return;
          }
          if (packet.type === 'moba_feed') {
            engine.applyMobaFeed?.(packet.lines);
            return;
          }
          if (packet.type === 'moba_snapshot') {
            engine.applyMobaSnapshot?.(packet, uid);
            if (packet.surrender !== undefined) {
              setMobaSurrenderFallback(packet.surrender ?? null);
            }
            return;
          }
          if (packet.type === 'moba_event') {
            engine.applyMobaEvent?.(packet);
            return;
          }
          if (packet.type === 'moba_ping') {
            engine.applyMobaPing?.(packet);
            return;
          }
          if (packet.type === 'moba_chat') {
            teamChat.push(packet.message);
            return;
          }
          if (packet.type === 'moba_surrender_vote') {
            setMobaSurrenderFallback(packet.state.active ? packet.state : null);
            return;
          }
          if (packet.type === 'relay_state') {
            engine.applyRelayState?.(packet.relay);
            return;
          }
          if (packet.type === 'relay_solo_switch') {
            if (packet.uid !== uid) {
              engine.applyRemoteRelaySoloSwitch?.(packet.benchIndex);
            }
            return;
          }
          if (packet.type === 'match_start') {
            // Only the connection was gone for a moment: the match on the screen goes on.
            if (
              liveRoomRef.current === packet.roomCode &&
              hudOnlineModeRef.current &&
              (hudPhaseRef.current === 'playing' || hudPhaseRef.current === 'paused')
            ) return;
            liveRoomRef.current = packet.roomCode;
            setCasualRoomPageOpen(false);
            setReadyCheckFallback(null);
            setMobaSurrenderFallback(null);
            setPortalView('GAME');
            setActiveLiveOpsModal(null);
            setFriendsModalOpen(false);
            setShowWantedPoster(false);
            setShowModelStudio(false);
            setShowMoveList(false);
            setInspectedHeroId(null);
            setOfflineDraftState(null);
            clearDraftPreviewRestore();
            setAdClaimedForMatch(false);
            const normalizedOnlineMode = normalizeOnlineQueueMode(packet.mode);
            if (normalizedOnlineMode === 'RANKED_3V3') {
              setMobaLaunching(true);
            }
            const onlineStartPromise = engine.startOnlineMatch(
              packet,
              uid,
              normalizedOnlineMode === 'RANKED_3V3'
                ? { mapTheme: packet.mobaMapTheme ?? lastMobaMapThemeRef.current }
                : undefined
            );
            const applyOnlinePostLoadout = () => {
              const throughDraft = draftRoomRef.current === packet.roomCode;
              const activeDraftPet = throughDraft ? draftLoadoutRef.current.petId : undefined;
              if (activeDraftPet !== undefined) {
                const petLv = activeDraftPet
                  ? clampPetLevel(profileRef.current?.petLevels?.[activeDraftPet] ?? 1)
                  : 1;
                engine.setEquippedPet(activeDraftPet, petLv);
              }
              if (normalizedOnlineMode === 'RANKED_3V3' && throughDraft) {
                engine.selectMobaSummonerSpell?.(draftLoadoutRef.current.summonerSpell);
              }
            };
            if (onlineStartPromise && typeof onlineStartPromise.finally === 'function') {
              onlineStartPromise.finally(() => {
                if (normalizedOnlineMode === 'RANKED_3V3') {
                  setMobaLaunching(false);
                }
                applyOnlinePostLoadout();
              });
            } else {
              if (normalizedOnlineMode === 'RANKED_3V3') {
                setMobaLaunching(false);
              }
              applyOnlinePostLoadout();
            }

            const extPkt = packet as typeof packet & {
              team1ShipId?: string;
              team1ShipLevel?: number;
              team2ShipId?: string;
              team2ShipLevel?: number;
              team1VotedShip?: { shipId?: string; level?: number } | null;
              team2VotedShip?: { shipId?: string; level?: number } | null;
            };
            const mePlayer =
              packet.players.find((p) => p.profile.uid === uid) ?? packet.players[0];
            const myTeam = mePlayer?.team ?? 1;
            const t1Player = packet.players.find((p) => p.team === 1);
            const t2Player = packet.players.find((p) => p.team === 2);

            const t1ShipId =
              extPkt.team1ShipId ??
              extPkt.team1VotedShip?.shipId ??
              packet.selectedTeamShipId ??
              t1Player?.teamShipId;
            const t1ShipLv = clampShipLevel(
              extPkt.team1ShipLevel ??
                extPkt.team1VotedShip?.level ??
                packet.selectedTeamShipLevel ??
                t1Player?.teamShipLevel ??
                1
            );
            const t2ShipId =
              extPkt.team2ShipId ??
              extPkt.team2VotedShip?.shipId ??
              t2Player?.teamShipId;
            const t2ShipLv = clampShipLevel(
              extPkt.team2ShipLevel ??
                extPkt.team2VotedShip?.level ??
                t2Player?.teamShipLevel ??
                1
            );

            const myShipId = myTeam === 2 ? t2ShipId : t1ShipId;
            const myShipLv = myTeam === 2 ? t2ShipLv : t1ShipLv;
            const oppShipId = myTeam === 2 ? t1ShipId : t2ShipId;
            const oppShipLv = myTeam === 2 ? t1ShipLv : t2ShipLv;

            if (myShipId && isValidShipId(myShipId)) {
              teamVotedShipRef.current = { shipId: myShipId, level: myShipLv };
              engine.setTeamVotedShip(myShipId, myShipLv, 'p1');
            }
            if (oppShipId && isValidShipId(oppShipId)) {
              engine.setTeamVotedShip(oppShipId, oppShipLv, 'p2');
            }
          } else if (packet.type === 'room_snapshot') {
            engine.applyOnlineRoomSnapshot(packet, uid);
          } else if (packet.type === 'combat_sync') {
            engine.applyOnlineCombatSync(packet, uid);
          }
        };
        const unsubPackets = liveOpsClient.onServerPacket(onPacket);
        const rejoinRunningMatch = () => {
          engineUp = true;
          const { activeMatchStart, relayState, latestMobaSnapshot } = liveOpsClient.getRealtimeState();
          for (const packet of [activeMatchStart, latestMobaSnapshot]) if (packet) onPacket(packet);
          if (activeMatchStart && relayState) engine.applyRelayState?.(relayState);
        };

        const handleTab = (e: KeyboardEvent) => {
          const target = e.target as HTMLElement | null;
          if (
            target &&
            (target.tagName === 'INPUT' ||
              target.tagName === 'TEXTAREA' ||
              target.tagName === 'SELECT' ||
              target.isContentEditable)
          ) {
            return;
          }
          if (e.code === 'Tab') {
            e.preventDefault();
            if (
              (engine.isMobaBotDemoActive?.() ||
                (hudOnlineModeRef.current &&
                  normalizeOnlineQueueMode(hudOnlineModeRef.current) === 'RANKED_3V3')) &&
              (hudPhaseRef.current === 'playing' || hudPhaseRef.current === 'paused')
            ) {
              return;
            }
            setShowMoveList((prev) => !prev);
          }
        };
        const handleSpecialModeLaunch = (evt: Event) => {
          const custom = evt as CustomEvent<SpecialModeLaunchDetail | null>;
          engine.setActiveSpecialMode(custom.detail ?? null);
        };
        window.addEventListener('keydown', handleTab);
        window.addEventListener(LAUNCH_SPECIAL_MODE_EVENT, handleSpecialModeLaunch as EventListener);

        cleanupListeners = () => {
          window.removeEventListener('keydown', handleTab);
          window.removeEventListener(
            LAUNCH_SPECIAL_MODE_EVENT,
            handleSpecialModeLaunch as EventListener
          );
          unsubPackets();
        };

        // A direct link gives a guest no more than the lobby does: training, with the heroes lent to guests.
        const directGuest =
          import.meta.env.PROD && (!profileRef.current || profileRef.current.isGuest);
        await engine.init({
          autostart,
          forceGpuPipeline,
          mode:
            directGuest && autostart
              ? 'training'
              : modeParam && ['1p_ai', '2p_local', 'training'].includes(modeParam)
                ? modeParam
                : undefined,
          p1:
            p1Param &&
            validFighters.has(p1Param) &&
            (!directGuest || isGuestTrainingHero(profileRef.current, p1Param))
              ? p1Param
              : undefined,
          p2: p2Param && validFighters.has(p2Param) ? p2Param : undefined,
        });

        if (cancelled) return;

        const initProf = profileRef.current as ProfileWithProgression | null;
        engine.setHasAdvancedObservationHaki(isAdvancedObservationHakiOwned(initProf));
        engine.setMouseSkills(initProf?.ownedCustomSkills ?? []);
        if (soloShipSelectionRef.current) {
          engine.setEquippedShip(
            soloShipSelectionRef.current.shipId,
            soloShipSelectionRef.current.level
          );
        } else if (initProf) {
          const initShipId = initProf.equippedShipId ?? DEFAULT_STARTER_SHIP_ID;
          const initShipLv = initProf.shipLevels?.[initShipId] ?? 1;
          const shipSync = computeShipCombatBonuses(initShipId, initShipLv, p1CharRef.current);
          engine.setEquippedShip(shipSync.shipId, shipSync.level);
        }
        if (teamVotedShipRef.current) {
          engine.setTeamVotedShip(
            teamVotedShipRef.current.shipId,
            teamVotedShipRef.current.level,
            'p1'
          );
        }
        void engine.refreshStudioModelOverrides();
        if (pendingHeroSelectRef.current) {
          syncFighterLoadoutToEngine(engine, profileRef.current, pendingHeroSelectRef.current);
          engine.selectSquadMember(1, 0, pendingHeroSelectRef.current);
          pendingHeroSelectRef.current = null;
        }
        engine.setBackgroundThrottled?.(backgroundCoveredRef.current);
        setEngineReady(true);
        rejoinRunningMatch();

        // Warm CombatHUD chunk quietly after arena finishes booting so battle entry is instant
        void import('./components/CombatHUD').catch(() => {});
      } catch (err: unknown) {
        if (cancelled) return;
        console.error('GameEngine init failed:', err);
        setInitError(err instanceof Error ? err.message : String(err));
      }
    })();

  return () => {
      cancelled = true;
      cleanupListeners?.();
      cleanupListeners = null;
      if (createdEngine) {
        createdEngine.dispose();
        if (engineRef.current === createdEngine) {
          engineRef.current = null;
        }
        createdEngine = null;
      }
      syncedLoadoutSigRef.current.clear();
      lastSyncedShipKeyRef.current = '';
      setWebglContextLost(false);
      setEngineReady(false);
    };
  }, [gameBooted]);

  // Consume queued 1v1 weak-bot warmup start if triggered while WebGL engine was still booting
  useEffect(() => {
    if (!engineReady || portalView !== 'GAME') return;
    const pending = pendingWarmupStartRef.current;
    const eng = engineRef.current;
    if (!pending || !eng) return;
    pendingWarmupStartRef.current = null;
    const rafId = window.requestAnimationFrame(() => {
      eng.startGuidedRankedWarmup1v1?.(pending.fighterId);
    });
  return () => window.cancelAnimationFrame(rafId);
  }, [engineReady, portalView]);

  // Notify WebGL GameEngine when covered by non-game routes or full-screen opaque modals
  useEffect(() => {
    engineRef.current?.setBackgroundThrottled?.(isBackgroundCovered);
  }, [isBackgroundCovered, engineReady]);

  // Sync ONLY active squad fighters (1–4 unique IDs) instead of all 42 fighters at once,
  // avoiding a 42x concurrent GLB override + HUD render storm when logging into an all-unlocked Admin account.
  // Inactive roster fighters sync on-demand when selected.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setHasAdvancedObservationHaki(isAdvancedObservationHakiOwned(profile));
    engine.setMouseSkills(profile?.ownedCustomSkills ?? []);
    if (!profile) return;
    const extProfile = profile as ProfileWithProgression;

    const activeIds = new Set<FighterId>();
    activeIds.add(p1CharRef.current);
    for (const id of p1SquadIdsRef.current) {
      if (id) activeIds.add(id);
    }
    if (profile.showcaseFighterId) {
      activeIds.add(profile.showcaseFighterId);
    }
    if (Array.isArray(profile.equippedSquadIds)) {
      for (const id of profile.equippedSquadIds) {
        if (id) activeIds.add(id);
      }
    }
    for (const fighterId of activeIds) {
      syncFighterLoadoutToEngine(engine, profile, fighterId);
    }

    const petId = profile.equippedPetId ?? null;
    const petLv = petId ? (profile.petLevels?.[petId] ?? 1) : 1;
    engine.setEquippedPet(petId, petLv);

    const rawShipId =
      soloShipSelectionRef.current?.shipId ??
      extProfile.equippedShipId ??
      DEFAULT_STARTER_SHIP_ID;
    const rawShipLv =
      soloShipSelectionRef.current?.level ?? extProfile.shipLevels?.[rawShipId] ?? 1;
    const shipBonuses = computeShipCombatBonuses(rawShipId, rawShipLv, p1CharRef.current);
    const shipKey = `${shipBonuses.shipId}:${shipBonuses.level}`;
    if (lastSyncedShipKeyRef.current !== shipKey) {
      lastSyncedShipKeyRef.current = shipKey;
      engine.setEquippedShip(shipBonuses.shipId, shipBonuses.level);
    }
    if (teamVotedShipRef.current) {
      engine.setTeamVotedShip(
        teamVotedShipRef.current.shipId,
        teamVotedShipRef.current.level,
        'p1'
      );
    }
  }, [profile, gameBooted, engineReady, syncFighterLoadoutToEngine]);

  // Sync 3D Hero Inspection Studio Mode with inspectedHeroId / full-screen 3D draft modals
  useEffect(() => {
    engineRef.current?.setInspectionStudio(isLiveHeroStageOpen);
    if (!inspectedHeroId && typeof window !== 'undefined') {
      (window as Window & { __gldPendingInspectHeroForm?: unknown }).__gldPendingInspectHeroForm =
        undefined;
    }
  }, [isLiveHeroStageOpen, inspectedHeroId, engineReady]);

  const draftPreviewRestoreRef = useRef<{
    characterId: FighterId;
    equippedSkinId: string;
    p1SquadIds: [FighterId, FighterId, FighterId];
  } | null>(null);
  const draftPreviewTimerRef = useRef<number | null>(null);

  const cancelDraftPreviewTimer = useCallback(() => {
    if (draftPreviewTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(draftPreviewTimerRef.current);
      draftPreviewTimerRef.current = null;
    }
  }, []);

  useEffect(() => cancelDraftPreviewTimer, [cancelDraftPreviewTimer]);

  const handlePreviewDraftHero3D = useCallback(
    (fighterId: FighterId, skinId?: string) => {
      if (!draftPreviewRestoreRef.current) {
        const curHud = hudRef.current;
        draftPreviewRestoreRef.current = {
          characterId: curHud?.p1.characterId ?? p1CharRef.current,
          equippedSkinId: curHud?.p1.equippedSkinId ?? 'skin_default',
          p1SquadIds: [...(curHud?.p1SquadIds ?? p1SquadIdsRef.current)] as [
            FighterId,
            FighterId,
            FighterId,
          ],
        };
      }
      cancelDraftPreviewTimer();
      if (typeof window === 'undefined') return;
      draftPreviewTimerRef.current = window.setTimeout(() => {
        draftPreviewTimerRef.current = null;
        const eng = engineRef.current;
        if (!eng) return;
        syncFighterLoadoutToEngine(eng, profileRef.current, fighterId);
        eng.previewShowcaseFighterForm(fighterId, 0, 'boundman', skinId ?? 'skin_default');
      }, 110);
    },
    [cancelDraftPreviewTimer, syncFighterLoadoutToEngine]
  );

  const restoreDraftPreviewIfNeeded = useCallback(() => {
    cancelDraftPreviewTimer();
    const snap = draftPreviewRestoreRef.current;
    draftPreviewRestoreRef.current = null;
    if (!snap) return;
    const eng = engineRef.current;
    if (!eng) return;
    eng.selectSquadMember(1, 1, snap.p1SquadIds[1]);
    eng.selectSquadMember(1, 2, snap.p1SquadIds[2]);
    eng.selectSquadMember(1, 0, snap.characterId);
    syncFighterLoadoutToEngine(eng, profileRef.current, snap.characterId);
    eng.previewShowcaseFighterForm(snap.characterId, 0, 'boundman', snap.equippedSkinId);
  }, [cancelDraftPreviewTimer, syncFighterLoadoutToEngine]);

  const clearDraftPreviewRestore = useCallback(() => {
    cancelDraftPreviewTimer();
    draftPreviewRestoreRef.current = null;
  }, [cancelDraftPreviewTimer]);

  const wasOnlineDraftOpenRef = useRef<boolean>(false);
  useEffect(() => {
    const isNowOpen = Boolean(rtState.draftState);
    if (isNowOpen) {
      wasOnlineDraftOpenRef.current = true;
      setDraftSelectedPetId((profileRef.current?.equippedPetId as PetId | null) ?? null);
      return;
    }
    if (wasOnlineDraftOpenRef.current) {
      wasOnlineDraftOpenRef.current = false;
      if (hudPhaseRef.current === 'title') {
        restoreDraftPreviewIfNeeded();
      } else {
        clearDraftPreviewRestore();
      }
    }
  }, [clearDraftPreviewRestore, restoreDraftPreviewIfNeeded, rtState.draftState]);

  const handleDraftSelectPet = useCallback((petId: PetId | null) => {
    setDraftSelectedPetId(petId);
    const petLv = petId ? clampPetLevel(profileRef.current?.petLevels?.[petId] ?? 1) : 1;
    engineRef.current?.setEquippedPet(petId, petLv);
    if (profileRef.current && !profileRef.current.isGuest) {
      void liveOpsClient.equipPet(petId).catch(() => {});
    }
  }, []);

  // Fire golden Grand Line victory confetti cannon once per player victory
  const victoryConfettiFiredRef = useRef(false);
  useEffect(() => {
    if (hud?.phase !== 'gameover') {
      victoryConfettiFiredRef.current = false;
      return;
    }
    if (victoryConfettiFiredRef.current) return;
    const p1Won = rtState.latestSettlement
      ? rtState.latestSettlement.didWin
      : hud.winnerSlot === 1;
    if (p1Won) {
      victoryConfettiFiredRef.current = true;
      void import('./utils/celebrationFx').then((m) => m.fireVictoryConfetti());
    }
  }, [hud?.phase, hud?.winnerSlot, rtState.latestSettlement]);

  const requirePirateAccount = useCallback(
    (reasonVi: string, reasonEn: string, action: () => void) => {
      const cur = profileRef.current;
      if (cur && !cur.isGuest) {
        action();
        return;
      }
      pendingAuthActionRef.current = action;
      setAuthReason({ vi: reasonVi, en: reasonEn });
      const tab = firstAuthTab();
      setAuthInitialTab(tab);
      if (!hudPhaseRef.current || hudPhaseRef.current === 'title') {
        navigatePortal('AUTH', tab === 'REGISTER' ? '/register' : '/login', tab);
      } else {
        setShowAuthModal(true);
      }
    },
    [navigatePortal]
  );

  const openAuthModalDirectly = useCallback(
    (tab: 'LOGIN' | 'REGISTER' = 'LOGIN', reason: { vi: string; en: string } | null = null) => {
      pendingAuthActionRef.current = null;
      setAuthReason(reason);
      setAuthInitialTab(tab);
      if (!hudPhaseRef.current || hudPhaseRef.current === 'title') {
        navigatePortal('AUTH', tab === 'REGISTER' ? '/register' : '/login', tab);
      } else {
        setShowAuthModal(true);
      }
    },
    [navigatePortal]
  );

  const handleLinkGoogle = useCallback(async () => {
    const isEn = getAppLanguage() === 'en';
    try {
      const updated = await liveOpsClient.linkGoogleAccount();
      setToastNotice(
        isEn
          ? `Google account linked! All progress saved for ${updated.username}.`
          : `Đã liên kết tài khoản Google thành công! Bảo lưu toàn bộ dữ liệu của ${updated.username}.`
      );
    } catch (err: unknown) {
      setToastNotice(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to link Google account right now.'
            : 'Không thể liên kết tài khoản Google lúc này.'
      );
    }
  }, []);

  const handleClaimDoubleGoldAd = async () => {
    const isEn = getAppLanguage() === 'en';
    try {
      const res = await liveOpsClient.claimRewardedAd('DOUBLE_MATCH_GOLD');
      setAdClaimedForMatch(true);
      setToastNotice(
        isEn
          ? `Claimed 2x Berry bonus: +${res.bonusGold} Berry!`
          : `Đã nhận thưởng x2 Vàng: +${res.bonusGold} Vàng!`
      );
    } catch (err: unknown) {
      setToastNotice(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to claim ad reward right now.'
            : 'Không thể nhận thưởng quảng cáo lúc này.'
      );
    }
  };

  const handleReturnToLobby = () => {
    if (hud?.onlineMode) {
      liveOpsClient.leaveRoom();
      teamVotedShipRef.current = null;
      engineRef.current?.setTeamVotedShip(null, 1, 'p1');
    }
    liveOpsClient.clearSettlement();
    engineRef.current?.clearOnlineMode(false);
    engineRef.current?.setPhase('title');

    const prev = preTrainingRestoreRef.current;
    preTrainingRestoreRef.current = null;
    const engine = engineRef.current;
    if (prev && engine) {
      const curProfile = profileRef.current;
      const playableSet = new Set<FighterId>([
        'luffy',
        ...(curProfile?.ownedFighters ?? []),
        ...(curProfile?.weeklyFreeFighters ?? []),
      ]);
      const fallbackLead: FighterId =
        curProfile?.showcaseFighterId && playableSet.has(curProfile.showcaseFighterId)
          ? curProfile.showcaseFighterId
          : 'luffy';
      const restoredLead: FighterId = playableSet.has(prev.p1SquadIds[0])
        ? prev.p1SquadIds[0]
        : fallbackLead;

      engine.setMode(prev.mode);
      engine.setTeamFormat(prev.teamFormat);
      engine.setStage(prev.stage);
      engine.setDifficulty(prev.difficulty);
      engine.selectSquadMember(1, 0, restoredLead);
      engine.selectSquadMember(1, 1, prev.p1SquadIds[1]);
      engine.selectSquadMember(1, 2, prev.p1SquadIds[2]);
      engine.selectSquadMember(2, 0, prev.p2SquadIds[0]);
      engine.selectSquadMember(2, 1, prev.p2SquadIds[1]);
      engine.selectSquadMember(2, 2, prev.p2SquadIds[2]);
      syncFighterLoadoutToEngine(engine, curProfile, restoredLead);
      const safeSkinId =
        restoredLead === prev.p1SquadIds[0]
          ? prev.p1SkinId
          : (curProfile?.loadouts?.[restoredLead]?.equippedSkinId ?? 'skin_default');
      engine.setShowcaseSkin(1, safeSkinId);
      engine.setEquippedPet(prev.petId, prev.petLevel);
      engine.setTeamVotedShip(prev.shipId, prev.shipLevel, 'p1');
    }
  };

  const launchOfflineEngineMatchNow = useCallback(() => {
    liveOpsClient.clearSettlement();
    setAdClaimedForMatch(false);
    engineRef.current?.clearOnlineMode(false);
    engineRef.current?.startMatch();
  }, []);

  const handleStartMobaBotDemo = useCallback(
    (
      mapTheme?: MobaMapThemeId,
      botRoster?: {
        allyFighterIds?: [FighterId, FighterId];
        enemyFighterIds?: [FighterId, FighterId, FighterId];
      },
      preset: 'normal' | 'easy_tutorial' = 'normal'
    ) => {
      requirePirateAccount(
        'Người mới chưa đăng nhập chỉ có thể Đấu Tập & Xem Tướng — Đăng nhập để chơi Chế Độ 5vs5 MOBA!',
        'Guests can only access Training Lab & Fighters — Sign in to play 5v5 MOBA!',
        () => {
          const resolvedMapTheme = mapTheme ?? lastMobaMapThemeRef.current ?? 'grandline_classic';
          lastMobaMapThemeRef.current = resolvedMapTheme;
          liveOpsClient.clearSettlement();
          setReadyCheckFallback(null);
          setMobaSurrenderFallback(null);
          setMobaShopOpen(false);
          setPortalView('GAME');
          setActiveLiveOpsModal(null);
          setFriendsModalOpen(false);
          setShowWantedPoster(false);
          setShowModelStudio(false);
          setShowMoveList(false);
          setShowSettings(false);
          setShowAuthModal(false);
          setInspectedHeroId(null);
          setTrainingSetupState(null);
          if (hudPhaseRef.current && hudPhaseRef.current !== 'title') {
            engineRef.current?.setPhase('title');
          }
          setOfflineDraftState({
            open: true,
            mode: 'moba_3v3',
            teamSize: 3,
            mobaMapTheme: resolvedMapTheme,
            mobaBotRoster: botRoster,
            mobaBotPreset: preset,
          });
        }
      );
    },
    [requirePirateAccount]
  );

  const handleStart2v2BotDemo = useCallback(() => {
    requirePirateAccount(
      'Người mới chưa đăng nhập chỉ có thể Đấu Tập & Xem Tướng — Đăng nhập để chơi Chế Độ 2vs2 Pháo Đài!',
      'Guests can only access Training Lab & Fighters — Sign in to play 2v2 Treasure Rush!',
      () => {
        liveOpsClient.clearSettlement();
        setReadyCheckFallback(null);
        setMobaSurrenderFallback(null);
        setMobaShopOpen(false);
        setPortalView('GAME');
        setActiveLiveOpsModal(null);
        setFriendsModalOpen(false);
        setShowWantedPoster(false);
        setShowModelStudio(false);
        setShowMoveList(false);
        setShowSettings(false);
        setShowAuthModal(false);
        setInspectedHeroId(null);
        setTrainingSetupState(null);
        if (hudPhaseRef.current && hudPhaseRef.current !== 'title') {
          engineRef.current?.setPhase('title');
        }
        setOfflineDraftState({
          open: true,
          mode: 'treasure_2v2',
          teamSize: 2,
        });
      }
    );
  }, [requirePirateAccount]);

  const handleStartOfflineMatch = useCallback(
    (opts?: {
      teamSize?: 1 | 2 | 3;
      offlineKind?: OfflineDraftMode | 'training';
      bypassDraft?: boolean;
      initialP1FighterId?: FighterId;
    }) => {
      if (opts?.offlineKind === 'training' || hudModeRef.current === 'training') {
        const guest = !profileRef.current || profileRef.current.isGuest;
        if (opts?.bypassDraft) {
          const engine = engineRef.current;
          if (guest && engine && !isGuestTrainingHero(profileRef.current, p1CharRef.current)) {
            engine.selectSquadMember(1, 0, 'luffy');
          }
          engine?.setMode('training');
          launchOfflineEngineMatchNow();
          return;
        }
        setTrainingSetupState({
          open: true,
          initialP1FighterId: opts?.initialP1FighterId ?? p1CharRef.current,
          initialTeamSize: opts?.teamSize ?? (hudTeamFormatRef.current === '3v3' ? 3 : 1),
        });
        return;
      }

      requirePirateAccount(
        'Người mới chưa đăng nhập chỉ có thể Đấu Tập & Xem Tướng — Đăng nhập để chơi các Chế Độ Chiến Đấu!',
        'Unauthenticated guests can only access Training Lab & Fighters — Sign in to unlock all battle modes!',
        () => {
      if (opts?.bypassDraft) {
        launchOfflineEngineMatchNow();
        return;
      }

      const resolvedTeamSize: 1 | 2 | 3 =
        opts?.teamSize ?? (hudTeamFormatRef.current === '3v3' ? 3 : 1);
      const resolvedMode: OfflineDraftMode =
        opts?.offlineKind && opts.offlineKind !== 'training'
          ? opts.offlineKind
          : hudModeRef.current === '2p_local'
            ? 'local_pvp'
            : 'solo_ai';

      setOfflineDraftState({
        open: true,
        mode: resolvedMode,
        teamSize: resolvedTeamSize,
      });
        }
      );
    },
    [launchOfflineEngineMatchNow, requirePirateAccount]
  );

  const handleConfirmTrainingLaunch = useCallback(
    (cfg: TrainingSetupConfig) => {
      const guestProfile = profileRef.current;
      if (!guestProfile || guestProfile.isGuest) {
        const brought = cfg.variant === 'arena_1v1' ? cfg.p1SquadIds.slice(0, 1) : cfg.p1SquadIds;
        if (
          cfg.variant === 'moba_3v3' ||
          !brought.every((id) => isGuestTrainingHero(guestProfile, id))
        ) {
          requirePirateAccount(
            'Chưa đăng nhập chỉ đấu tập được tướng của bạn và Zoro. Đăng nhập để chơi tiếp!',
            'Guests can train with their own heroes and Zoro. Sign in to go on!',
            () => {}
          );
          return;
        }
      }
      const draftOrig = draftPreviewRestoreRef.current;
      clearDraftPreviewRestore();
      setTrainingSetupState(null);
      setActiveLiveOpsModal(null);
      setInspectedHeroId(null);
      setOfflineDraftState(null);
      const engine = engineRef.current;
      if (!engine) return;

      const curHud = hudRef.current;
      const curProfile = profileRef.current;
      const extProfile = curProfile as ProfileWithProgression | null;

      if (!preTrainingRestoreRef.current) {
        const rawShipId =
          teamVotedShipRef.current?.shipId ??
          soloShipSelectionRef.current?.shipId ??
          extProfile?.equippedShipId ??
          DEFAULT_STARTER_SHIP_ID;
        const safeShipId: ShipId = isValidShipId(rawShipId)
          ? rawShipId
          : DEFAULT_STARTER_SHIP_ID;
        const safeShipLevel = clampShipLevel(
          teamVotedShipRef.current?.level ??
            soloShipSelectionRef.current?.level ??
            extProfile?.shipLevels?.[safeShipId] ??
            1
        );
        const curPetId = (curProfile?.equippedPetId ?? null) as PetId | null;
        const curPetLevel = curPetId ? (curProfile?.petLevels?.[curPetId] ?? 1) : 1;

        preTrainingRestoreRef.current = {
          mode: curHud?.mode ?? hudModeRef.current ?? '1p_ai',
          teamFormat: curHud?.teamFormat ?? hudTeamFormatRef.current ?? '3v3',
          stage: curHud?.stage ?? 'onigashima',
          difficulty: curHud?.difficulty ?? 'warlord',
          p1SquadIds: [...(draftOrig?.p1SquadIds ?? curHud?.p1SquadIds ?? p1SquadIdsRef.current)] as [
            FighterId,
            FighterId,
            FighterId,
          ],
          p2SquadIds: [...(curHud?.p2SquadIds ?? DEFAULT_BOOT_P2_SQUAD)] as [
            FighterId,
            FighterId,
            FighterId,
          ],
          p1SkinId: draftOrig?.equippedSkinId ?? curHud?.p1.equippedSkinId ?? 'skin_default',
          petId: curPetId,
          petLevel: curPetLevel,
          shipId: safeShipId,
          shipLevel: safeShipLevel,
        };
      }

      engine.setTeamVotedShip(cfg.shipId, cfg.shipLevel, 'p1');
      // All three, so that partners too keep the forms and skills the account has not bought locked.
      for (const id of cfg.p1SquadIds) syncFighterLoadoutToEngine(engine, curProfile, id);

      if (cfg.variant === 'moba_3v3') {
        liveOpsClient.clearSettlement();
        setAdClaimedForMatch(false);
        lastMobaMapThemeRef.current = cfg.mobaMapTheme;
        engine.clearOnlineMode(false);
        setMobaLaunching(true);
        const launchPromise = engine.startMobaRiftBotDemo?.({
          fighterId: cfg.p1SquadIds[0],
          skinId: cfg.p1SkinId,
          username: curProfile?.username ?? 'Captain',
          mapTheme: cfg.mobaMapTheme,
          allyFighterIds: [cfg.p1SquadIds[1], cfg.p1SquadIds[2]],
          enemyFighterIds: cfg.p2SquadIds,
          summonerSpellId: cfg.summonerSpellId,
          difficulty: cfg.difficulty,
        });
        if (launchPromise && typeof launchPromise.finally === 'function') {
          launchPromise.finally(() => setMobaLaunching(false));
        } else {
          setMobaLaunching(false);
        }
        return;
      }

      engine.setMode('training');
      engine.setTeamFormat(cfg.variant === 'arena_3v3' ? '3v3' : '1v1');
      engine.setStage(cfg.stage);
      engine.setTrainingDummyMode(cfg.dummyMode);
      engine.setDifficulty(cfg.difficulty);
      engine.setTrainingInfiniteCooldowns(cfg.infiniteCooldowns);
      engine.selectSquadMember(1, 0, cfg.p1SquadIds[0]);
      engine.selectSquadMember(1, 1, cfg.p1SquadIds[1]);
      engine.selectSquadMember(1, 2, cfg.p1SquadIds[2]);
      engine.selectSquadMember(2, 0, cfg.p2SquadIds[0]);
      engine.selectSquadMember(2, 1, cfg.p2SquadIds[1]);
      engine.selectSquadMember(2, 2, cfg.p2SquadIds[2]);
      engine.setShowcaseSkin(1, cfg.p1SkinId);
      engine.setEquippedPet(cfg.petId, cfg.petLevel);

      launchOfflineEngineMatchNow();
      if (cfg.variant === 'arena_1v1') {
        for (const itemId of cfg.battleItems) {
          engine.grantPurchasedBattleItem(itemId);
        }
      }
      if (cfg.startMaxRage) {
        engine.applyTrainingPreset('max_rage');
      }
    },
    [launchOfflineEngineMatchNow, requirePirateAccount, syncFighterLoadoutToEngine]
  );

  const handleConfirmOfflineDraftLaunch = (result: PreBattleDraftResult) => {
    const activeDraft = offlineDraftState;
    clearDraftPreviewRestore();
    setOfflineDraftState(null);
    const engine = engineRef.current;
    if (!engine) return;

    const curProfile = profileRef.current;
    for (const id of [result.p1FighterId, ...p1SquadIdsRef.current.slice(1)]) {
      syncFighterLoadoutToEngine(engine, curProfile, id);
    }
    if (result.p1FighterId !== p1CharRef.current) {
      engine.selectSquadMember(1, 0, result.p1FighterId);
    }
    if (result.p1SkinId) {
      engine.setShowcaseSkin(1, result.p1SkinId);
    }

    const petLv = result.selectedPetId
      ? clampPetLevel(curProfile?.petLevels?.[result.selectedPetId] ?? 1)
      : 1;
    engine.setEquippedPet(result.selectedPetId, petLv);
    if (curProfile && !curProfile.isGuest) {
      void liveOpsClient.equipPet(result.selectedPetId).catch(() => {});
    }

    teamVotedShipRef.current = {
      shipId: result.team1ShipId,
      level: result.team1ShipLevel,
    };
    engine.setTeamVotedShip(result.team1ShipId, result.team1ShipLevel, 'p1');
    engine.setTeamVotedShip(result.team2ShipId, result.team2ShipLevel, 'p2');

    if (activeDraft?.mode === 'moba_3v3') {
      lastMobaMapThemeRef.current = result.selectedMobaMapTheme;
      setDraftSelectedSummonerSpell(result.selectedSummonerSpellId);
      setAdClaimedForMatch(false);
      setMobaLaunching(true);
      engine.clearOnlineMode(false);
      const launchPromise = engine.startMobaRiftBotDemo?.({
        fighterId: result.p1FighterId,
        skinId: result.p1SkinId,
        username: curProfile?.username ?? 'Captain',
        mapTheme: result.selectedMobaMapTheme,
        summonerSpellId: result.selectedSummonerSpellId,
        ...(activeDraft.mobaBotRoster?.allyFighterIds
          ? { allyFighterIds: activeDraft.mobaBotRoster.allyFighterIds }
          : {}),
        ...(activeDraft.mobaBotRoster?.enemyFighterIds
          ? { enemyFighterIds: activeDraft.mobaBotRoster.enemyFighterIds }
          : {}),
        ...(activeDraft.mobaBotPreset === 'easy_tutorial'
          ? { difficulty: 'rookie' as AIDifficulty }
          : {}),
      });
      if (launchPromise && typeof launchPromise.finally === 'function') {
        launchPromise.finally(() => setMobaLaunching(false));
      } else {
        setMobaLaunching(false);
      }
      return;
    }

    if (activeDraft?.mode === 'treasure_2v2') {
      setDraftSelectedBattleItems(result.selectedBattleItemIds);
      setAdClaimedForMatch(false);
      engine.clearOnlineMode(false);
      engine.start2v2BotDemo?.({ fighterId: result.p1FighterId });
      for (const itemId of result.selectedBattleItemIds) {
        engine.grantPurchasedBattleItem(itemId);
      }
      return;
    }

    setDraftSelectedBattleItems(result.selectedBattleItemIds);
    launchOfflineEngineMatchNow();
    for (const itemId of result.selectedBattleItemIds) {
      engine.grantPurchasedBattleItem(itemId);
    }
  };

  const [tacticalBusy, setTacticalBusy] = useState(false);

  // Stable memoized TitleScreen handlers so React.memo(TitleScreen) skips unnecessary re-renders
  const handleTitleSelectSquadMember = useCallback(
    (slot: 1 | 2, roleIdx: 0 | 1 | 2, id: CharacterId) => {
      if (slot === 1) {
        syncFighterLoadoutToEngine(engineRef.current, profileRef.current, id);
      }
      engineRef.current?.selectSquadMember(slot, roleIdx, id);
    },
    [syncFighterLoadoutToEngine]
  );
  const handleTitleSetMode = useCallback((m: GameMode) => engineRef.current?.setMode(m), []);
  const handleTitleSetTeamFormat = useCallback(
    (fmt: TeamFormat) => engineRef.current?.setTeamFormat(fmt),
    []
  );
  const handleTitleSetDifficulty = useCallback(
    (d: AIDifficulty) => engineRef.current?.setDifficulty(d),
    []
  );
  const handleTitleSetGraphicsQuality = useCallback(
    (q: GraphicsQuality) => engineRef.current?.setGraphicsQuality(q),
    []
  );
  const handleTitleClearVrm = useCallback(() => engineRef.current?.clearCustomVrmForP1(), []);
  const handleTitleZoomLobby = useCallback((d: number) => engineRef.current?.zoomTitleCamera(d), []);
  const handleTitleTestShowcaseAwaken = useCallback(
    () => engineRef.current?.triggerShowcaseTestAwaken(),
    []
  );
  const [liveOpsTab, setLiveOpsTab] = useState<QuestTabId>('EVENTS');
  const handleTitleOpenLiveOps = useCallback(
    (modal: ActiveLiveOpsModal, tab: QuestTabId = 'EVENTS') => {
      setLiveOpsTab(tab);
      if (modal === null) {
        setActiveLiveOpsModal(null);
        return;
      }
      requirePirateAccount(
        'Đăng nhập Hải Tặc để mở Cửa Hàng, VIP, Sự Kiện & Bảng Xếp Hạng!',
        'Sign in as a Pirate to open Shop, VIP, Events & Leaderboards!',
        () => setActiveLiveOpsModal(modal)
      );
    },
    [requirePirateAccount]
  );
  const handleTitleOpenWantedPoster = useCallback(() => {
    requirePirateAccount(
      'Đăng nhập Hải Tặc để xem Lệnh Truy Nã & Mã Mời!',
      'Sign in as a Pirate to view your Wanted Poster & Invite Code!',
      () => setShowWantedPoster(true)
    );
  }, [requirePirateAccount]);
  const handleTitleOpenModelStudio = useCallback(() => {
    requirePirateAccount(
      'Đăng nhập Hải Tặc để sử dụng Model Studio 3D!',
      'Sign in as a Pirate to open the 3D Model Studio!',
      () => setShowModelStudio(true)
    );
  }, [requirePirateAccount]);
  const handleTitleInspectHero = useCallback((id: FighterId) => setInspectedHeroId(id), []);
  const handleTitleLinkGoogle = useCallback(() => void handleLinkGoogle(), [handleLinkGoogle]);
  const handleTitleOpenAuth = useCallback(() => {
    const cur = profileRef.current;
    if (cur && !cur.isGuest) {
      setInspectedPlayerTarget('me');
      setFriendsModalMode('MY_PROFILE');
      setFriendsModalOpen(true);
    } else {
      openAuthModalDirectly(firstAuthTab(), null);
    }
  }, [openAuthModalDirectly]);
  const handleTitleOpenFriendsHub = useCallback(
    (mode?: 'FRIENDS' | 'MY_PROFILE') => {
      requirePirateAccount(
        'Đăng nhập Hải Tặc để mở Hồ Sơ Cá Nhân, Tải Ảnh & Bạn Bè!',
        'Sign in as a Pirate to open Profile, Upload Photo & Friends Hub!',
        () => {
          setInspectedPlayerTarget(mode === 'MY_PROFILE' ? 'me' : null);
          setFriendsModalMode(mode ?? 'FRIENDS');
          setFriendsModalOpen(true);
        }
      );
    },
    [requirePirateAccount]
  );
  const handleTitleStartRelayMode = useCallback(
    (opts: {
      kind:
        | 'solo_3v3_bot'
        | 'team_relay_bot'
        | 'online_solo_3v3'
        | 'online_team_room'
        | 'online_team_autofill';
      p1SquadIds: [CharacterId, CharacterId, CharacterId];
      stage?: StageId;
    }) => {
      const eng = engineRef.current;
      if (opts.kind === 'solo_3v3_bot') {
        requirePirateAccount(
          'Đăng nhập Hải Tặc để chơi Chế Độ 1vs1 (3 Tướng Luân Phiên)!',
          'Sign in to play Solo 1v1 (3-Hero Tag Relay)!',
          () => {
            setPortalView('GAME');
            setActiveLiveOpsModal(null);
            setOfflineDraftState(null);
            for (const id of opts.p1SquadIds ?? p1SquadIdsRef.current) {
              syncFighterLoadoutToEngine(eng, profileRef.current, id);
            }
            eng?.startSoloRelay3v3Mode?.({
              p1SquadIds: opts.p1SquadIds,
              stage: opts.stage,
            });
          }
        );
        return;
      }
      if (opts.kind === 'team_relay_bot') {
        requirePirateAccount(
          'Đăng nhập Hải Tặc để chơi Chế Độ Luân Phiên 3 Người!',
          'Sign in to play 3-Player Team Relay!',
          () => {
            setPortalView('GAME');
            setActiveLiveOpsModal(null);
            setOfflineDraftState(null);
            eng?.startTeamRelay3v3WithBots?.({
              p1SquadIds: opts.p1SquadIds,
              stage: opts.stage,
            });
          }
        );
        return;
      }
      if (opts.kind === 'online_solo_3v3') {
        if (!hasCompletedAnyBotWarmup()) {
          setBotGateTarget('1v1');
          return;
        }
        requirePirateAccount(
          'Đăng nhập Hải Tặc để ghép trận Solo 1vs1 (3 Tướng) trực tuyến!',
          'Sign in to join Solo 1v1 (3-Hero Relay) online matchmaking!',
          () =>
            liveOpsClient.joinMatchmakingQueue(
              'RANKED_1V1',
              opts.p1SquadIds[0],
              opts.p1SquadIds
            )
        );
        return;
      }
      if (opts.kind === 'online_team_room') {
        if (!hasCompletedAnyBotWarmup()) {
          setBotGateTarget('1v1');
          return;
        }
        requirePirateAccount(
          'Đăng nhập Thuyền Trưởng để lập Phòng 3 Người Luân Phiên mời bạn bè!',
          'Sign in to create a 3-Player Team Relay room and invite friends!',
          () => {
            setCasualRoomPageOpen(true);
            liveOpsClient.createPrivateRoom(
              'RANKED_1V1_TEAM_RELAY',
              opts.p1SquadIds[0],
              opts.p1SquadIds
            );
          }
        );
        return;
      }
      // online_team_autofill: require signed-in Captain first
      requirePirateAccount(
        'Đăng nhập Hải Tặc để chơi Chế Độ Đội 3 Người!',
        'Sign in as a Pirate to play 3-Player Team Relay!',
        () => {
      if (profileRef.current && rtState.wsConnected) {
        liveOpsClient.joinMatchmakingQueue(
          'RANKED_1V1_TEAM_RELAY',
          opts.p1SquadIds[0],
          opts.p1SquadIds,
          true
        );
      } else {
        setPortalView('GAME');
        setActiveLiveOpsModal(null);
        setOfflineDraftState(null);
        eng?.startTeamRelay3v3WithBots?.({
          p1SquadIds: opts.p1SquadIds,
          stage: opts.stage,
        });
        setToastNotice(
          getAppLanguage() === 'en'
            ? '🤖 Launched instant 3-Player Relay with 2 AI Bot allies!'
            : '🤖 Đã tự tạo 2 đồng đội Bot & 3 đối thủ Bot cho chế độ Luân Phiên!'
        );
      }
        }
      );
    },
    [requirePirateAccount, rtState.wsConnected]
  );

  const handleHudTriggerRelayTagV = useCallback((requestIndex: 0 | 1 = 0) => {
    engineRef.current?.triggerRelayTagV?.(requestIndex);
  }, []);
  const handleHudDeclineRelayTag = useCallback((requestIndex?: 0 | 1) => {
    engineRef.current?.declineRelayTagRequest?.(requestIndex);
  }, []);

  const handleTitleJoinOnlineQueue = useCallback(
    (onlineMode: OnlineQueueMode) => {
      const bucket = resolveTrainingBucket(onlineMode);
      if (!hasCompletedAnyBotWarmup()) {
        setBotGateTarget(bucket);
        return;
      }
      requirePirateAccount(
        'Đăng nhập hoặc Đăng ký Hải Tặc để đấu trực tuyến & lưu điểm Xếp Hạng vĩnh viễn!',
        'Sign in or register your Pirate Account to join online battles & save Ranked RP!',
        () =>
          liveOpsClient.joinMatchmakingQueue(
            onlineMode,
            p1CharRef.current,
            p1SquadIdsRef.current
          )
      );
    },
    [requirePirateAccount]
  );
  const handleTitleCreatePrivateRoom = useCallback(
    (onlineMode: OnlineQueueMode) => {
      const bucket = resolveTrainingBucket(onlineMode);
      if (!hasCompletedAnyBotWarmup()) {
        setBotGateTarget(bucket);
        return;
      }
      requirePirateAccount(
        'Đăng nhập Thuyền Trưởng để tạo Phòng Riêng mời bạn bè!',
        'Sign in as Captain to create a Private Room and invite friends!',
        () => {
          setCasualRoomPageOpen(true);
          liveOpsClient.createPrivateRoom(onlineMode, p1CharRef.current);
        }
      );
    },
    [requirePirateAccount]
  );
  const handleTitleJoinPrivateRoom = useCallback(
    (code: string) => {
      requirePirateAccount(
        'Đăng nhập Thuyền Trưởng để tham gia Phòng Riêng trực tuyến!',
        'Sign in as Captain to join this online Private Room!',
        () => {
          setCasualRoomPageOpen(true);
          liveOpsClient.joinPrivateRoom(code, p1CharRef.current);
        }
      );
    },
    [requirePirateAccount]
  );

  // Stable memoized CombatHUD handlers so React.memo sub-panels reconcile in <0.4ms at 24Hz
  const handleHudTransformP1 = useCallback(
    (tier: number) => engineRef.current?.triggerP1TransformFromUI(tier),
    []
  );
  const handleHudTriggerAwakenP1 = useCallback(
    () => engineRef.current?.triggerAwakenButton(1),
    []
  );
  const handleHudCallAssistP1 = useCallback(() => engineRef.current?.tryCallAssist(1), []);
  const handleHudTagSwitchP1 = useCallback(
    (benchOrder?: 1 | 2) => engineRef.current?.tryTagSwitch(1, benchOrder),
    []
  );
  const handleHudHighSpeedChaseP1 = useCallback(
    () => engineRef.current?.tryHighSpeedChase(1),
    []
  );
  const handleHudToggleSubMode = useCallback(
    () => engineRef.current?.triggerP1SubModeFromUI(),
    []
  );
  const handleHudTriggerSkillP1 = useCallback(
    (slot: SkillSlot) => engineRef.current?.triggerP1SkillFromUI(slot),
    []
  );
  const handleHudTriggerHeavyP1 = useCallback(
    () => engineRef.current?.triggerP1HeavyFromUI(),
    []
  );
  const handleHudTriggerConditionalP1 = useCallback(
    (id: ConditionalSkillId) => engineRef.current?.triggerP1ConditionalFromUI(id),
    []
  );
  const handleHudTriggerCustomSkillP1 = useCallback(
    (skillId: string) => engineRef.current?.triggerP1CustomSkillFromUI(skillId),
    []
  );
  const handleHudSkipCinematic = useCallback(
    () => engineRef.current?.skipCinematicUltimate(),
    []
  );
  const handleHudQteCommit = useCallback((touch?: boolean) => engineRef.current?.observationQteCommit(touch), []);
  const handleHudQteDirection = useCallback(
    (dir: 'W' | 'A' | 'S' | 'D') => engineRef.current?.observationQteDirection(dir),
    []
  );
  const handleHudQteDragStart = useCallback(
    () => engineRef.current?.observationQteDragStart(),
    []
  );
  const handleHudQteDragMove = useCallback(
    (v: number) => engineRef.current?.observationQteDragMove(v),
    []
  );
  const handleHudQteDragEnd = useCallback(() => engineRef.current?.observationQteDragEnd(), []);
  const handleHudQteTimingTap = useCallback(
    () => engineRef.current?.observationQteTimingTap(),
    []
  );
  const handleHudTrainingPreset = useCallback(
    (preset: TrainingPresetId) => engineRef.current?.applyTrainingPreset(preset),
    []
  );
  const handleHudDummyMode = useCallback(
    (m: TrainingDummyMode) => engineRef.current?.setTrainingDummyMode(m),
    []
  );
  const handleHudDummyChar = useCallback(
    (id: CharacterId) => engineRef.current?.selectCharacter(2, id),
    []
  );
  const handleHudDummyForm = useCallback(
    (tier: number) => engineRef.current?.setDummyFormTier(tier),
    []
  );
  const handleHudInfiniteCd = useCallback(
    (b: boolean) => engineRef.current?.setTrainingInfiniteCooldowns(b),
    []
  );
  const handleHudToggleFreeCam = useCallback(() => engineRef.current?.toggleFreeCamera(), []);
  const handleHudPeekMobaMap = useCallback(
    (target: { x: number; z: number } | null) => {
      if (engineRef.current?.setMobaMinimapPeek) {
        engineRef.current.setMobaMinimapPeek(target);
      } else {
        engineRef.current?.setMobaCameraPeek?.(target);
      }
    },
    []
  );
  const handleHudMobaPing = useCallback((pingType: MobaPingType, x: number, z: number) => {
    if (engineRef.current?.isMobaBotDemoActive?.()) {
      engineRef.current.handleLocalMobaDemoAction?.({ type: 'moba_ping', pingType, x, z });
      return;
    }
    const clientWithMoba = liveOpsClient as typeof liveOpsClient & {
      sendMobaPing?: (pType: MobaPingType, px: number, pz: number) => void;
    };
    if (typeof clientWithMoba.sendMobaPing === 'function') {
      clientWithMoba.sendMobaPing(pingType, x, z);
    } else {
      liveOpsClient.sendWs({ type: 'moba_ping', pingType, x, z });
    }
  }, []);
  const handleHudTeamChat = useCallback((text: string) => {
    if (engineRef.current?.isMobaBotDemoActive?.()) engineRef.current.handleLocalMobaDemoAction?.({ type: 'moba_chat', text });
    else liveOpsClient.sendMobaChat(text);
  }, []);
  const handleHudMobaRecall = useCallback((cancel?: boolean) => {
    if (engineRef.current?.isMobaBotDemoActive?.()) {
      engineRef.current.handleLocalMobaDemoAction?.({
        type: 'moba_recall',
        ...(cancel !== undefined ? { cancel } : {}),
      });
      return;
    }
    engineRef.current?.triggerMobaRecall?.(cancel);
    const clientWithMoba = liveOpsClient as typeof liveOpsClient & {
      sendMobaRecall?: (c?: boolean) => void;
    };
    if (typeof clientWithMoba.sendMobaRecall === 'function') {
      clientWithMoba.sendMobaRecall(cancel);
    } else {
      liveOpsClient.sendWs({
        type: 'moba_recall',
        ...(cancel !== undefined ? { cancel } : {}),
      });
    }
  }, []);
  const handleHudMobaSurrender = useCallback((vote: 'yes' | 'no') => {
    if (engineRef.current?.isMobaBotDemoActive?.()) {
      engineRef.current.handleLocalMobaDemoAction?.({ type: 'moba_surrender_vote', vote });
      return;
    }
    const clientWithMoba = liveOpsClient as typeof liveOpsClient & {
      sendMobaSurrenderVote?: (v: 'yes' | 'no') => void;
    };
    if (typeof clientWithMoba.sendMobaSurrenderVote === 'function') {
      clientWithMoba.sendMobaSurrenderVote(vote);
    } else {
      liveOpsClient.sendWs({ type: 'moba_surrender_vote', vote });
    }
  }, []);
  const handleHudMobaShopBuy = useCallback((itemId: string, sellSlotIndex?: number) => {
    if (engineRef.current?.isMobaBotDemoActive?.()) {
      engineRef.current.handleLocalMobaDemoAction?.({
        type: 'moba_shop_buy',
        itemId,
        ...(sellSlotIndex !== undefined ? { sellSlotIndex } : {}),
      });
      return;
    }
    const clientWithMoba = liveOpsClient as typeof liveOpsClient & {
      sendMobaShopBuy?: (id: string, sellIdx?: number) => void;
    };
    if (typeof clientWithMoba.sendMobaShopBuy === 'function') {
      clientWithMoba.sendMobaShopBuy(itemId, sellSlotIndex);
    } else {
      liveOpsClient.sendWs({
        type: 'moba_shop_buy',
        itemId,
        ...(sellSlotIndex !== undefined ? { sellSlotIndex } : {}),
      });
    }
  }, []);
  const handleHudVirtualJoystick = useCallback((dx: number, dz: number) => {
    engineRef.current?.setVirtualJoystickInput?.(dx, dz);
  }, []);
  const hudTouchControls = useMemo<TouchControls>(
    () => ({
      use: (on) => engineRef.current?.setTouchControls(on),
      move: (dx, dz) => engineRef.current?.setVirtualJoystickInput(dx, dz),
      attack: (first) => engineRef.current?.touchAttack(first),
      heavy: (down) => engineRef.current?.touchHeavy(down),
      skill: (slot) => engineRef.current?.touchSkill(slot),
      jump: () => {
        engineRef.current?.triggerPlayerJump(1);
      },
      dash: () => engineRef.current?.touchDash(),
      guard: (down) => engineRef.current?.touchGuard(down),
      aim: () => engineRef.current?.beginTouchUltimate() ?? 'no',
      aimTo: (dx, dy) => engineRef.current?.aimTouchUltimate(dx, dy),
      cast: (quick) => engineRef.current?.castTouchUltimate(quick),
      cancelAim: () => engineRef.current?.cancelTouchUltimate(),
    }),
    []
  );
  const handleHudOpenMobaShop = useCallback(() => {
    setMobaShopOpen((prev) => !prev);
  }, []);
  const handleHudMobaAllyUnion = useCallback(() => {
    engineRef.current?.triggerMobaAllyUnionUltimate?.();
  }, []);
  const handleHudMobaCastSummoner = useCallback(() => {
    engineRef.current?.pressMobaSummonerSpell?.();
  }, []);
  const handleHudMobaSelectSummoner = useCallback((spellId: MobaSummonerSpellId) => {
    engineRef.current?.selectMobaSummonerSpell?.(spellId);
  }, []);
  const handleHudMobaCameraAction = useCallback(
    (
      action:
        | 'toggle_lock'
        | 'toggle_follow_heading'
        | 'reset'
        | 'rotate_left'
        | 'rotate_right'
        | 'tilt_up'
        | 'tilt_down'
        | 'zoom_in'
        | 'zoom_out'
        | 'set_zoom',
      value?: number
    ) => {
      const eng = engineRef.current;
      if (!eng) return;
      switch (action) {
        case 'toggle_lock':
          eng.toggleMobaCameraLock?.();
          break;
        case 'toggle_follow_heading':
          eng.toggleMobaCameraFollowHeading?.();
          break;
        case 'reset':
          eng.resetMobaCameraView?.();
          break;
        case 'rotate_left':
          eng.rotateMobaCameraStep?.(-22.5, 0);
          break;
        case 'rotate_right':
          eng.rotateMobaCameraStep?.(22.5, 0);
          break;
        case 'tilt_up':
          eng.rotateMobaCameraStep?.(0, -10);
          break;
        case 'tilt_down':
          eng.rotateMobaCameraStep?.(0, 10);
          break;
        case 'zoom_in':
          eng.adjustMobaCameraZoom?.(-5);
          break;
        case 'zoom_out':
          eng.adjustMobaCameraZoom?.(5);
          break;
        case 'set_zoom':
          if (typeof value === 'number' && Number.isFinite(value)) {
            eng.setMobaCameraZoom?.(value);
          }
          break;
      }
    },
    []
  );
  const handleRespondReadyCheck = useCallback((checkId: string, accept: boolean) => {
    const clientWithReady = liveOpsClient as typeof liveOpsClient & {
      respondReadyCheck?: (id: string, acc: boolean) => void;
    };
    if (typeof clientWithReady.respondReadyCheck === 'function') {
      clientWithReady.respondReadyCheck(checkId, accept);
    } else {
      liveOpsClient.sendWs({ type: 'match_ready_check', checkId, accept });
    }
  }, []);
  const handleHudResetTraining = useCallback(() => engineRef.current?.resetTrainingState(), []);
  const handleHudSetStage = useCallback((st: StageId) => engineRef.current?.setStage(st), []);
  const handleHudSetWeather = useCallback(
    (w: WeatherId) => engineRef.current?.setWeather(w),
    []
  );
  const handleHudUploadVrm = useCallback(
    (file: File) => void engineRef.current?.loadCustomVrmForP1(file),
    []
  );
  const handleHudOpenMoveList = useCallback(() => setShowMoveList(true), []);
  const handleHudOpenSettings = useCallback(() => setShowSettings(true), []);
  const handleHudPause = useCallback(() => engineRef.current?.setPhase('paused'), []);
  const handleHudToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleHudToggleVideoRecord = useCallback(
    () => engineRef.current?.toggleVideoRecording(),
    []
  );
  const handleHudFireFlagshipP1 = useCallback(() => {
    engineRef.current?.triggerP1FlagshipBarrageFromUI();
  }, []);
  const handleHudTriggerTeamUltimateP1 = useCallback(
    () => engineRef.current?.triggerTripleTeamUltimate(1),
    []
  );

  const handleBuyBattleItem = async (itemId: BattleItemId, currency: 'GOLD' | 'DIAMONDS') => {
    const engine = engineRef.current;
    const spec = getBattleItemById(itemId);
    if (!engine || !spec || tacticalBusy) return;
    const isEn = getAppLanguage() === 'en';
    const prevCount = hud?.battleItemPurchaseCounts?.[itemId] ?? 0;
    if (prevCount >= spec.maxPerMatch) {
      setToastNotice(
        isEn
          ? `Reached max ${spec.maxPerMatch}/${spec.maxPerMatch} ${spec.nameEn} for this match!`
          : `Đã mua tối đa ${spec.maxPerMatch}/${spec.maxPerMatch} ${spec.name} trong trận này!`
      );
      return;
    }
    setTacticalBusy(true);
    try {
      const purchaseFn = liveOpsClient.purchaseItem as unknown as (params: {
        itemType: string;
        itemId: string;
        currency: 'GOLD' | 'DIAMONDS';
      }) => Promise<unknown>;
      await purchaseFn({
        itemType: 'BATTLE_ITEM',
        itemId,
        currency,
      });
      engine.grantPurchasedBattleItem(itemId);
      setToastNotice(
        isEn
          ? `Purchased "${spec.nameEn}"! Press [${spec.hotkeyLabel}] in battle to activate.`
          : `Đã mua "${spec.name}"! Bấm [${spec.hotkeyLabel}] trong trận để sử dụng.`
      );
    } catch (err: unknown) {
      setToastNotice(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Insufficient Berry / Gems to buy tactical item.'
            : 'Không đủ Vàng / Kim Cương để mua vật phẩm chiến thuật.'
      );
    } finally {
      setTacticalBusy(false);
    }
  };

  const impactClass =
    hud?.impactFrameMode === 'invert'
      ? 'impact-vignette-gold'
      : hud?.impactFrameMode === 'bw'
        ? 'impact-vignette-crimson'
        : '';

  const activeShowcaseFighter: FighterId = hud?.p1.characterId ?? profile?.showcaseFighterId ?? 'luffy';
  const extRt = rtState as ExtendedRtSnapshot;
  const activeReadyCheck =
    extRt.readyCheck !== undefined ? extRt.readyCheck : readyCheckFallback;
  const activeMobaSurrenderVote =
    extRt.mobaSurrenderVote !== undefined
      ? extRt.mobaSurrenderVote
      : (hud?.mobaRift?.surrender ?? mobaSurrenderFallback);
  const isMoba3v3Active = Boolean(
    hud?.mobaRift?.active ||
      (hud?.onlineMode && normalizeOnlineQueueMode(hud.onlineMode) === 'RANKED_3V3')
  );
  const localMobaHero = hud?.mobaRift?.active
    ? hud.mobaRift.heroes.find((h) => h.uid === hud.mobaRift?.localUid) ??
      hud.mobaRift.heroes.find((h) => h.team === hud.mobaRift?.localTeam) ??
      hud.mobaRift.heroes[0] ??
      null
    : null;

  useEffect(() => {
    if (!isMoba3v3Active || hud?.phase !== 'playing') {
      setMobaShopOpen(false);
      return;
    }
    const handleToggleMobaShop = () => {
      setMobaShopOpen((prev) => !prev);
    };
    window.addEventListener('gld3d:moba-toggle-shop', handleToggleMobaShop);
  return () => window.removeEventListener('gld3d:moba-toggle-shop', handleToggleMobaShop);
  }, [isMoba3v3Active, hud?.phase]);

  const handleEnterFromLanding = (opts?: {
    heroId?: string;
    captainName?: string;
    openTab?: string;
  }) => {
    if (opts?.openTab === 'AUTH') {
      navigatePortal('AUTH', '/login', 'LOGIN');
      return;
    }
    if (opts?.heroId && (ALL_FIGHTER_IDS as readonly string[]).includes(opts.heroId)) {
      const fid = opts.heroId as FighterId;
      if (engineRef.current) {
        syncFighterLoadoutToEngine(engineRef.current, profileRef.current, fid);
        engineRef.current.selectSquadMember(1, 0, fid);
      } else {
        pendingHeroSelectRef.current = fid;
      }
    }
    navigatePortal('GAME', '/play');
    if (opts?.openTab) {
      window.setTimeout(() => {
        if (opts.openTab === 'EVENTS') {
          setActiveLiveOpsModal('QUESTS_LOGIN');
        } else if (opts.openTab === 'SHOP' || opts.openTab === 'VIP') {
          setActiveLiveOpsModal('SHOP_VIP');
        } else if (opts.openTab === 'PETS') {
          window.dispatchEvent(new CustomEvent('gld:open-pet-sanctuary'));
        } else if (opts.openTab === 'RANKED') {
          window.dispatchEvent(
            new CustomEvent('gld:switch-hub-screen', { detail: { screen: 'RANKED' } })
          );
        }
      }, 180);
    }
  };

  const isPrivateRoomScreenOpen = Boolean(
    rtState.privateRoom &&
      !rtState.draftState &&
      !rtState.activeMatchStart &&
      (!hud || hud.phase === 'title') &&
      !inspectedHeroId
  );

  return (
    <AppErrorBoundary>
      <Toaster
        position="top-center"
        theme="dark"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: '#0c1428',
            border: '1px solid rgba(251,191,36,0.45)',
            color: '#f8fafc',
            fontSize: '13px',
            fontWeight: 700,
          },
        }}
      />
      {portalView === 'ADMIN' && (
        <div className="fixed inset-0 z-[156] overflow-y-auto bg-[#060916]">
          <Suspense fallback={<RouteLoadingFallback />}>
            <AdminDashboardPage
              onExitToLanding={openWebsite}
              onExitToGame={() => navigatePortal('GAME', '/play')}
            />
          </Suspense>
        </div>
      )}

      <>
      {portalView === 'DOCS' && (
        <div className="fixed inset-0 z-[152] overflow-y-auto bg-[#070b14]">
          <Suspense fallback={<RouteLoadingFallback />}>
            <LandingDocsPortal
              initialSection={docsSection}
              onBackToLanding={openWebsite}
              onEnterGame={handleEnterFromLanding}
              onOpenAuth={(tab) =>
                navigatePortal('AUTH', tab === 'REGISTER' ? '/register' : '/login', tab ?? 'LOGIN')
              }
              onChangeSection={(section) =>
                navigatePortal('DOCS', getDocsPathForSection(section), undefined, section)
              }
            />
          </Suspense>
        </div>
      )}

      {portalView === 'AUTH' && (
        <div className="fixed inset-0 z-[155] overflow-y-auto bg-[#060916]">
          <Suspense fallback={<RouteLoadingFallback />}>
            <AuthPortalPage
              initialTab={authInitialTab}
              reasonMessage={authReason}
              profile={profile}
              onAuthenticated={(updatedProfile, chosenFighterId) => {
                if (
                  chosenFighterId &&
                  (ALL_FIGHTER_IDS as readonly string[]).includes(chosenFighterId)
                ) {
                  const validId = chosenFighterId as FighterId;
                  if (engineRef.current) {
                    syncFighterLoadoutToEngine(engineRef.current, updatedProfile, validId);
                    engineRef.current.selectSquadMember(1, 0, validId);
                  } else {
                    pendingHeroSelectRef.current = validId;
                  }
                }
                setAuthReason(null);
                navigatePortal('GAME', '/play');
                setToastNotice(
                  getAppLanguage() === 'en'
                    ? `Welcome aboard, Captain ${updatedProfile.username}!`
                    : `Chào mừng thuyền trưởng ${updatedProfile.username} ra khơi!`
                );
                const nextAction = pendingAuthActionRef.current;
                pendingAuthActionRef.current = null;
                if (nextAction) {
                  window.setTimeout(() => nextAction(), 160);
                }
              }}
              onBackToLanding={openWebsite}
              onEnterGameGuest={() => {
                setAuthReason(null);
                navigatePortal('GAME', '/play');
              }}
            />
          </Suspense>
        </div>
      )}

      <main
        className={`relative w-screen h-screen overflow-hidden bg-[#0b101b] ${
          portalView !== 'GAME' ? 'pointer-events-none invisible' : ''
        }`}
      >
        {/* Isolated Full-Bleed Three.js WebGL Canvas Container */}
        <div
          ref={canvasMountRef}
          data-testid="arena-canvas"
          className="fixed inset-0 w-full h-full"
        />

        {impactClass && (
          <div className={`fixed inset-0 z-10 pointer-events-none ${impactClass}`} />
        )}

        {/* Non-blocking Top Notice Toast (Zero window.alert, Zero backdrop-blur) */}
        {toastNotice && (
          <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 pointer-events-auto">
            <div className="flex items-center gap-3 rounded-xl border border-amber-400/50 bg-[#101729] px-4 py-2.5 text-xs font-medium text-slate-100 shadow-2xl">
              <span>{toastNotice}</span>
              <button
                type="button"
                onClick={() => setToastNotice(null)}
                aria-label="Close notice"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Fast Hero Art Backdrop while live 3D WebGL scene finishes streaming in background */}
        {!hud && !initError && (
          <div className="fixed inset-0 z-0 pointer-events-none bg-[#070b14]">
            <img
              src={isOriginalHeroEdition() ? '/assets/portraits_orig/kaelen_gale_vanguard.jpg' : '/assets/landing/hero_grandline_clash.jpg'}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="w-full h-full object-cover opacity-40 scale-102"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#070b14]/70 via-[#070b14]/35 to-[#070b14]/90" />
            <div className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-[#090f1d]/92 px-3.5 py-1.5 text-[11px] font-bold text-amber-200 shadow-2xl">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
              <span>
                {getAppLanguage() === 'en'
                  ? 'Loading 3D Stage...'
                  : 'Đang dựng sân khấu 3D...'}
              </span>
            </div>
          </div>
        )}

        {riftEntry && (
          <RiftEntryScreen
            entry={riftEntry}
            ready={riftReady}
            self={{
              rp: profile?.rankedRp?.RANKED_3V3,
              masteryPoints: (profile as { heroMastery?: Record<string, HeroMasteryRecord> } | null)?.heroMastery?.[
                riftEntry.players.find((p) => p.profile.uid === riftEntry.localUid)?.fighterId ?? ''
              ]?.points,
            }}
            leaving={!mobaLaunching}
            isEn={getAppLanguage() === 'en'}
            onSkip={() => engineRef.current?.skipMobaEntry?.()}
          />
        )}

        {/* Immediate 5v5 MOBA Rift Arena Launching Overlay */}
        {mobaLaunching && !riftEntry && (
          <div
            data-testid="moba-launching-overlay"
            className="fixed inset-0 z-[260] flex flex-col items-center justify-center bg-[#060b16]/95 backdrop-blur-md text-center px-6"
          >
            <div className="w-16 h-16 rounded-full border-4 border-amber-400/25 border-t-amber-300 animate-spin mb-4 shadow-[0_0_28px_rgba(251,191,36,0.35)]" />
            <div className="font-display text-2xl sm:text-3xl font-black uppercase tracking-wider bg-gradient-to-r from-amber-200 via-yellow-300 to-orange-400 bg-clip-text text-transparent">
              {getAppLanguage() === 'en' ? 'ENTERING GRAND LINE RIFT 5V5' : 'ĐANG VÀO ĐẤU TRƯỜNG 5VS5'}
            </div>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-md">
              {getAppLanguage() === 'en'
                ? 'Preparing terrain, turrets & captains... Ships and jungle monsters stream in seamlessly.'
                : 'Đang dựng bản đồ, trụ và đội hình tướng... Tàu chiến & quái rừng sẽ tải nền mượt mà.'}
            </p>
          </div>
        )}

        {/* Fatal WebGL Init Error Screen */}
        {!hud && initError && (
          <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0b101b] text-amber-300 px-6 text-center">
            <BrandTitleLogo priority className="h-28 sm:h-36 w-auto max-w-[400px] mb-3" />
            <div className="font-display text-3xl font-black tracking-wider">
              GRAND BATTLE GROUNDS
            </div>
            <div className="mt-3 flex flex-col items-center gap-3 max-w-md">
              <div className="text-xs text-rose-300">
                {getAppLanguage() === 'en'
                  ? `Failed to initialize 3D WebGL: ${initError}`
                  : `Không thể khởi tạo WebGL 3D: ${initError}`}
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                {getAppLanguage() === 'en' ? 'Reload Game' : 'Tải lại game'}
              </button>
            </div>
          </div>
        )}

        {/* 3D Live Lobby (renders INSTANTLY with optimistic defaults while 3D WebGL mounts behind it!) */}
        {!initError && (!hud || hud.phase === 'title') && (
          <div style={{ display: isLiveHeroStageOpen ? 'none' : 'contents' }}>
            <Suspense
              fallback={
                <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0b101b] text-amber-300 px-6 text-center">
                  <BrandTitleLogo priority className="h-28 sm:h-36 w-auto max-w-[400px] mb-3" />
                  <div className="font-display text-3xl font-black tracking-wider">
                    GRAND BATTLE GROUNDS
                  </div>
                  <div className="mt-4 w-56 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 animate-pulse" />
                  </div>
                  <div className="text-xs text-stone-400 mt-2 tracking-widest uppercase">
                    {getAppLanguage() === 'en'
                      ? 'Opening Grand Line Lobby...'
                      : 'Đang mở sảnh Grand Line...'}
                  </div>
                </div>
              }
            >
              <TitleScreen
                p1Id={hud?.p1.characterId ?? 'luffy'}
                p2Id={hud?.p2.characterId ?? 'kaido'}
                p1SquadIds={stableTitleP1Squad}
                p2SquadIds={stableTitleP2Squad}
                mode={hud?.mode ?? '1p_ai'}
                teamFormat={hud?.teamFormat ?? '3v3'}
                difficulty={hud?.difficulty ?? 'warlord'}
                stage={hud?.stage ?? 'onigashima'}
                weather={hud?.weather ?? 'sunset'}
                graphicsQuality={hud?.graphicsQuality ?? 'high'}
                customVrmLoaded={hud?.customVrmLoaded ?? false}
                customVrmName={hud?.customVrmName ?? null}
                isRecordingVideo={Boolean(hud?.isRecordingVideo)}
                muted={hud?.muted ?? false}
                profile={profile}
                rtState={rtState}
                activeLiveOpsModal={activeLiveOpsModal}
                isOccluded={isLiveHeroStageOpen}
                onSelectSquadMember={handleTitleSelectSquadMember}
                onHubScreenChange={setTitleHubScreen}
                onSetMode={handleTitleSetMode}
                onSetTeamFormat={handleTitleSetTeamFormat}
                onSetDifficulty={handleTitleSetDifficulty}
                onSetStage={handleHudSetStage}
                onSetWeather={handleHudSetWeather}
                onSetGraphicsQuality={handleTitleSetGraphicsQuality}
                onUploadVrm={handleHudUploadVrm}
                onClearVrm={handleTitleClearVrm}
                onStart={handleStartOfflineMatch}
                onStartMobaBotDemo={handleStartMobaBotDemo}
                onStartRelayMode={handleTitleStartRelayMode}
                onOpenMoveList={handleHudOpenMoveList}
                onOpenSettings={handleHudOpenSettings}
                onZoomLobby={handleTitleZoomLobby}
                onToggleMute={handleHudToggleMute}
                onToggleVideoRecord={handleHudToggleVideoRecord}
                onTestShowcaseAwaken={handleTitleTestShowcaseAwaken}
                onOpenLiveOps={handleTitleOpenLiveOps}
                onOpenWantedPoster={handleTitleOpenWantedPoster}
                onOpenModelStudio={handleTitleOpenModelStudio}
                onInspectHero={handleTitleInspectHero}
                onLinkGoogle={handleTitleLinkGoogle}
                onOpenAuth={handleTitleOpenAuth}
                onRequireAuth={requirePirateAccount}
                onOpenFriendsHub={handleTitleOpenFriendsHub}
                onOpenLandingPage={openWebsite}
                onOpenFeatureTour={() => setFeatureTourOpen(true)}
                onJoinOnlineQueue={handleTitleJoinOnlineQueue}
                onCreatePrivateRoom={handleTitleCreatePrivateRoom}
                onJoinPrivateRoom={handleTitleJoinPrivateRoom}
              />
            </Suspense>
          </div>
        )}

        {rtState.leftMatch && portalView === 'GAME' && (!hud || hud.phase === 'title') && (
          <LeftMatchCard key={rtState.leftMatch.roomCode} mode={rtState.leftMatch.mode} onReturn={() => liveOpsClient.returnToMatch()} />
        )}

        {/* Interactive Arrow-Pointing Spotlight Beginner Tour (Always Skippable) */}
        {portalView === 'GAME' &&
          !initError &&
          (!hud || hud.phase === 'title') &&
          !inspectedHeroId &&
          !isPrivateRoomScreenOpen &&
          !activeLiveOpsModal &&
          !trainingSetupState?.open &&
          !offlineDraftState?.open &&
          !botGateTarget && (
            <SpotlightFeatureTour
              open={featureTourOpen}
              onClose={() => setFeatureTourOpen(false)}
              onQuickStartBot3v3={() => handleStartMobaBotDemo('wano_onigashima')}
            />
          )}

        {/* First-Time Mandatory 1v1 Weak-Bot Practice Gate Before Entering Human PvP */}
        <BotTrainingGateModal
          open={Boolean(botGateTarget)}
          targetBucket={botGateTarget ?? '1v1'}
          onClose={() => setBotGateTarget(null)}
          onStartBotPractice={() => {
            const targetHero = p1CharRef.current;
            setBotGateTarget(null);
            setActiveLiveOpsModal(null);
            setOfflineDraftState(null);
            setTrainingSetupState(null);
            setCasualRoomPageOpen(false);
            setInspectedHeroId(null);
            setFriendsModalOpen(false);
            setShowSettings(false);
            setTitleHubScreen('LOBBY_3D');
            setGameBooted(true);
            setPortalView('GAME');
            const eng = engineRef.current;
            if (eng && engineReady) {
              window.requestAnimationFrame(() => {
                eng.startGuidedRankedWarmup1v1?.(targetHero);
              });
            } else {
              pendingWarmupStartRef.current = { fighterId: targetHero };
            }
          }}
        />

        {/* Dedicated Full-Viewport Wide-Screen Private Room Interface (Always Full Screen) */}
        {isPrivateRoomScreenOpen && rtState.privateRoom && (
            <Suspense fallback={null}>
              <CasualRoomPage
                lang={getAppLanguage()}
                room={rtState.privateRoom}
                rtState={rtState}
                profile={profile}
                selectedFighterId={hud?.p1.characterId ?? p1CharRef.current}
                selectedSquadIds={hud?.p1SquadIds ?? p1SquadIdsRef.current}
                onLeaveRoom={() => {
                  setCasualRoomPageOpen(false);
                  liveOpsClient.leaveRoom();
                }}
                onSwitchMode={(nextMode) => {
                  setCasualRoomPageOpen(true);
                  liveOpsClient.leaveRoom();
                  window.setTimeout(() => {
                    liveOpsClient.createPrivateRoom(nextMode, p1CharRef.current);
                  }, 120);
                }}
                onJoinRoomByCode={(code) => {
                  liveOpsClient.joinPrivateRoom(code, p1CharRef.current);
                }}
                onOpenFriendsInvite={() => {
                  setFriendsModalMode('FRIENDS');
                  setFriendsModalOpen(true);
                }}
                onOpenHeroSelect={() => {
                  setInspectedHeroId(hud?.p1.characterId ?? p1CharRef.current);
                }}
                onSelectFighter={(fid) => {
                  handleTitleSelectSquadMember(1, 0, fid);
                }}
                onStartMatch={() => liveOpsClient.startPrivateRoomMatch({ autoFill: true })}
                onCancelMatchmaking={() => {
                  liveOpsClient.cancelQueue();
                }}
                onNotify={(message, tone) => {
                  if (tone === 'rose') toast.error(message);
                  else if (tone === 'amber') toast.warning(message);
                  else toast.success(message);
                }}
              />
            </Suspense>
          )}

        {/* 10-Second 10-Player Ready Check Modal for Ranked 5v5 */}
        {activeReadyCheck && activeReadyCheck.status === 'PENDING' && (
          <Suspense fallback={null}>
            <MatchReadyCheck
              readyCheck={activeReadyCheck}
              onRespond={handleRespondReadyCheck}
            />
          </Suspense>
        )}

        {/* Realtime Matchmaking Queue, 1-Click Private Room (?room=CODE) & 30s Fighter Draft */}
        {hud && hud.phase === 'title' && (
          <Suspense fallback={null}>
            <OnlineDraftOverlay
              profile={profile}
              rtState={rtState}
              onCancelQueue={() => liveOpsClient.cancelQueue()}
              onLeavePrivateRoom={() => liveOpsClient.leaveRoom()}
              onJoinRoomByCode={(code) =>
                liveOpsClient.joinPrivateRoom(code, hud.p1.characterId)
              }
              onSelectDraft={({ fighterId, squadIds, skinId, locked }) =>
                liveOpsClient.selectDraftFighter({
                  fighterId,
                  squadIds: squadIds ?? [fighterId, hud.p1SquadIds[1], hud.p1SquadIds[2]],
                  skinId,
                  stageId: hud.stage,
                  locked,
                })
              }
              onPreviewHero3D={handlePreviewDraftHero3D}
              onRotateModel={(dy) => engineRef.current?.rotateInspectionModel(dy)}
              onZoomModel={(d) => engineRef.current?.zoomInspectionModel(d)}
              onResetZoom={() => engineRef.current?.resetInspectionZoom()}
              onStageArea={(area) => engineRef.current?.setInspectionArea(area)}
              selectedPetId={draftSelectedPetId}
              onSelectPet={handleDraftSelectPet}
              selectedSummonerSpellId={draftSelectedSummonerSpell}
              onSelectSummonerSpell={(spellId) => setDraftSelectedSummonerSpell(spellId)}
              selectedBattleItemIds={draftSelectedBattleItems}
              onSelectBattleItems={(items) => setDraftSelectedBattleItems(items)}
              suppressPrivateRoomModal={Boolean(rtState.privateRoom)}
              onDuelCue={(cue) => engineRef.current?.playDuelCue(cue)}
            />
          </Suspense>
        )}

        {/* Offline / AI / Local Pre-Battle 2-Phase Draft Modal (Hero Pick -> 20s Ship Draft) */}
        {hud && offlineDraftState?.open && (
          <Suspense fallback={null}>
            <PreBattleDraftModal
              open={offlineDraftState.open}
              mode={offlineDraftState.mode}
              teamSize={offlineDraftState.teamSize}
              initialP1FighterId={hud.p1.characterId}
              initialP1SkinId={hud.p1.equippedSkinId}
              initialP1SquadIds={hud.p1SquadIds}
              initialP2FighterId={hud.p2.characterId}
              initialP2SquadIds={hud.p2SquadIds}
              initialMobaMapTheme={
                offlineDraftState.mobaMapTheme ?? lastMobaMapThemeRef.current ?? 'grandline_classic'
              }
              initialSummonerSpellId={draftSelectedSummonerSpell}
              initialBattleItemIds={draftSelectedBattleItems}
              mobaBotPreset={offlineDraftState.mobaBotPreset ?? 'normal'}
              difficulty={hud.difficulty}
              profile={profile}
              isEn={getAppLanguage() === 'en'}
              onCancel={() => {
                restoreDraftPreviewIfNeeded();
                setOfflineDraftState(null);
              }}
              onConfirmLaunch={handleConfirmOfflineDraftLaunch}
              onPreviewHero3D={handlePreviewDraftHero3D}
              onRotateModel={(dy) => engineRef.current?.rotateInspectionModel(dy)}
              onZoomModel={(d) => engineRef.current?.zoomInspectionModel(d)}
              onResetZoom={() => engineRef.current?.resetInspectionZoom()}
              onStageArea={(area) => engineRef.current?.setInspectionArea(area)}
              onOpenShipDock={() => {
                restoreDraftPreviewIfNeeded();
                setOfflineDraftState(null);
                window.dispatchEvent(new CustomEvent('gld:open-ship-dock'));
              }}
            />
          </Suspense>
        )}

        {/* Pre-Match Training Lab Setup Modal (1vs1, 3vs3 Tag/Assist, 5vs5 MOBA) */}
        {trainingSetupState?.open && (
          <Suspense fallback={null}>
            <TrainingSetupModal
              open={trainingSetupState.open}
              initialVariant={
                trainingSetupState.initialTeamSize === 3 ? 'arena_3v3' : 'arena_1v1'
              }
              initialP1FighterId={trainingSetupState.initialP1FighterId}
              initialP1SkinId={hud?.p1.equippedSkinId}
              initialP1SquadIds={stableTitleP1Squad}
              initialP2SquadIds={stableTitleP2Squad}
              initialStage={hud?.stage ?? 'onigashima'}
              initialMobaMapTheme={lastMobaMapThemeRef.current ?? 'grandline_classic'}
              initialDummyMode={hud?.trainingDummyMode ?? 'stand'}
              initialDifficulty={hud?.difficulty ?? 'warlord'}
              initialInfiniteCooldowns={hud?.trainingInfiniteCooldowns ?? true}
              profile={profile}
              onCancel={() => {
                restoreDraftPreviewIfNeeded();
                setTrainingSetupState(null);
              }}
              onPreviewHero3D={handlePreviewDraftHero3D}
              onRotateModel={(dy) => engineRef.current?.rotateInspectionModel(dy)}
              onZoomModel={(d) => engineRef.current?.zoomInspectionModel(d)}
              onResetZoom={() => engineRef.current?.resetInspectionZoom()}
              onStageArea={(area) => engineRef.current?.setInspectionArea(area)}
              onConfirmLaunch={handleConfirmTrainingLaunch}
              onRequireSignIn={(reasonVi, reasonEn) => {
                restoreDraftPreviewIfNeeded();
                setTrainingSetupState(null);
                requirePirateAccount(reasonVi, reasonEn, () =>
                  setTrainingSetupState({
                    open: true,
                    initialP1FighterId: p1CharRef.current,
                    initialTeamSize: 1,
                  })
                );
              }}
            />
          </Suspense>
        )}

        {/* Active Combat, Boss Raid, Treasure Rush & Training Lab HUD */}
        {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
          <Suspense fallback={null}>
            <CombatHUDView
              hud={hud}
              onTransformP1={handleHudTransformP1}
              onTriggerAwakenP1={handleHudTriggerAwakenP1}
              onCallAssistP1={handleHudCallAssistP1}
              onTagSwitchP1={handleHudTagSwitchP1}
              onHighSpeedChaseP1={handleHudHighSpeedChaseP1}
              onToggleGear4SubMode={handleHudToggleSubMode}
              onTriggerSkillP1={handleHudTriggerSkillP1}
              onTriggerHeavyP1={handleHudTriggerHeavyP1}
              onTriggerConditionalP1={handleHudTriggerConditionalP1}
              onTriggerCustomSkillP1={handleHudTriggerCustomSkillP1}
              onSkipCinematic={handleHudSkipCinematic}
              onQteCommit={handleHudQteCommit}
              onQteDragStart={handleHudQteDragStart}
              onQteDragMove={handleHudQteDragMove}
              onQteDragEnd={handleHudQteDragEnd}
              onQteTimingTap={handleHudQteTimingTap}
              onQteDirection={handleHudQteDirection}
              onApplyTrainingPreset={handleHudTrainingPreset}
              onSetTrainingDummyMode={handleHudDummyMode}
              onSetDummyCharacter={handleHudDummyChar}
              onSetDummyForm={handleHudDummyForm}
              onSetInfiniteCooldowns={handleHudInfiniteCd}
              onToggleFreeCamera={handleHudToggleFreeCam}
              onResetTraining={handleHudResetTraining}
              onSetStage={handleHudSetStage}
              onSetWeather={handleHudSetWeather}
              onUploadVrm={handleHudUploadVrm}
              onOpenMoveList={handleHudOpenMoveList}
              onOpenSettings={handleHudOpenSettings}
              onPause={handleHudPause}
              onToggleMute={handleHudToggleMute}
              onToggleVideoRecord={handleHudToggleVideoRecord}
              onFireFlagshipP1={handleHudFireFlagshipP1}
              onTriggerTeamUltimateP1={handleHudTriggerTeamUltimateP1}
              onPeekMobaMap={handleHudPeekMobaMap}
              onMobaMinimapPeek={handleHudPeekMobaMap}
              onMobaPing={handleHudMobaPing}
              onTeamChat={handleHudTeamChat}
              onMobaRecall={handleHudMobaRecall}
              onMobaSurrender={handleHudMobaSurrender}
              onMobaShopBuy={handleHudMobaShopBuy}
              onOpenMobaShop={handleHudOpenMobaShop}
              onMobaAllyUnion={handleHudMobaAllyUnion}
              onMobaCastSummoner={handleHudMobaCastSummoner}
              onMobaSelectSummoner={handleHudMobaSelectSummoner}
              onMobaCameraAction={handleHudMobaCameraAction}
              onVirtualJoystick={handleHudVirtualJoystick}
              touchControls={hudTouchControls}
              mobaSurrenderVote={activeMobaSurrenderVote}
              onTriggerRelayTagV={handleHudTriggerRelayTagV}
              onDeclineRelayTag={handleHudDeclineRelayTag}
            />
          </Suspense>
        )}

        {/* 1v1 Best-of-3 Tactical Battle Item Belt & Between-Round / MOBA Item Shop */}
        {hud &&
          hud.phase === 'playing' &&
          (Boolean(hud.tacticalShopEligible) || isMoba3v3Active) && (
            <Suspense fallback={null}>
              {Boolean(hud.tacticalShopEligible) && (
                <TacticalBattleItemBar
                  visible={!hud.tacticalShopOpen}
                  roundNumber={hud.roundNumber}
                  maxRounds={3}
                  p1RoundsWon={hud.p1.roundsWon}
                  p2RoundsWon={hud.p2.roundsWon}
                  inventory={hud.battleItemInventory ?? {}}
                  cooldowns={hud.battleItemCooldowns ?? {}}
                  activeBuffLabels={hud.battleItemActiveBuffLabels}
                  onUseItem={(itemId) => engineRef.current?.useBattleItem(itemId)}
                  onOpenShop={() => engineRef.current?.openTacticalShop()}
                />
              )}
              <TacticalRoundShopModalView
                open={isMoba3v3Active ? mobaShopOpen : Boolean(hud.tacticalShopOpen)}
                roundNumber={hud.roundNumber}
                p1RoundsWon={hud.p1.roundsWon}
                p2RoundsWon={hud.p2.roundsWon}
                maxRounds={3}
                countdownSec={hud.tacticalShopCountdown}
                gold={profile?.gold ?? 0}
                diamonds={profile?.diamonds ?? 0}
                inventory={hud.battleItemInventory ?? {}}
                purchaseCounts={hud.battleItemPurchaseCounts ?? {}}
                busy={tacticalBusy}
                mobaMode={isMoba3v3Active}
                mobaHeroId={localMobaHero?.fighterId}
                mobaFormIndex={localMobaHero?.formIndex}
                mobaSnake={localMobaHero?.subMode==='snakeman'}
                mobaHaste={localMobaHero?.hastePct}
                mobaGold={localMobaHero?.gold ?? hud.tacticalBattlefield?.p1TacticalGold ?? 0}
                mobaItems={localMobaHero?.items ?? []}
                mobaInBase={Boolean(hud.mobaRift?.inBase)}
                mobaAllowRemoteShop={Boolean(hud.mobaRift?.allowRemoteShop)}
                mobaMapTheme={hud.mobaRift?.mapTheme}
                onBuyMobaItem={handleHudMobaShopBuy}
                onBuyAndEquip={(itemId, cur) => void handleBuyBattleItem(itemId, cur)}
                onUseNow={(itemId) => engineRef.current?.useBattleItem(itemId)}
                onOpenDiamondTopUp={() => {
                  if (isMoba3v3Active) setMobaShopOpen(false);
                  else engineRef.current?.closeTacticalShop();
                  engineRef.current?.setPhase('paused');
                  setActiveLiveOpsModal('SHOP_VIP');
                }}
                onCloseAndFight={() => {
                  if (isMoba3v3Active) setMobaShopOpen(false);
                  else engineRef.current?.closeTacticalShop();
                }}
              />
            </Suspense>
          )}

        {/* Pause Modal */}
        {hud && hud.phase === 'paused' && !showMoveList && !showSettings && (
          <Suspense fallback={null}>
            <PauseModal
              stage={hud.stage}
              weather={hud.weather}
              graphicsQuality={hud.graphicsQuality}
              place={(hud as { mobaRift?: { active?: boolean } | null }).mobaRift?.active ? 'rift' : 'duel'}
              online={Boolean(hud.onlineMode) && !engineRef.current?.isMobaBotDemoActive?.()}
              onSetStage={(st) => engineRef.current?.setStage(st)}
              onSetWeather={(w) => engineRef.current?.setWeather(w)}
              onSetGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
              onResume={() => engineRef.current?.setPhase('playing')}
              onRestart={() => (engineRef.current?.isMobaBotDemoActive?.() ? handleStartMobaBotDemo() : handleStartOfflineMatch({ bypassDraft: true }))}
              onMoveList={() => setShowMoveList(true)}
              onOpenSettings={() => setShowSettings(true)}
              onTitle={handleReturnToLobby}
            />
          </Suspense>
        )}

        {/* Victory / Game Over Modal with Bounty ELO Settlement, x2 Gold Ad & Wanted Poster */}
        {hud && hud.phase === 'gameover' && (
          <Suspense fallback={null}>
            <MatchResult
              hud={hud}
              settlement={hud.mobaRift && rtState.latestSettlement?.roomCode !== hud.mobaRift.roomCode ? null : rtState.latestSettlement}
              getLocalReport={() => engineRef.current?.getLocalMatchReport() ?? null}
              onCue={(cue) => engineRef.current?.playResultCue(cue)}
              selfUid={profile?.uid}
              selfName={profile?.username}
              adClaimed={adClaimedForMatch}
              onClaimDoubleGoldAd={() => void handleClaimDoubleGoldAd()}
              onOpenWantedPoster={() => setShowWantedPoster(true)}
              onRematch={() => {
                if (engineRef.current?.isMobaBotDemoActive?.()) {
                  handleStartMobaBotDemo();
                } else if (hud.onlineMode) {
                  const modeToRequeue = hud.onlineMode;
                  handleReturnToLobby();
                  liveOpsClient.joinMatchmakingQueue(
                    modeToRequeue,
                    hud.p1.characterId,
                    hud.p1SquadIds
                  );
                } else {
                  handleStartOfflineMatch();
                }
              }}
              onTitle={handleReturnToLobby}
            />
          </Suspense>
        )}

        {lateResult && hud?.phase === 'title' && (
          <Suspense fallback={null}>
            <MatchResult settlement={lateResult} selfUid={profile?.uid} selfName={profile?.username} onCue={(cue) => engineRef.current?.playResultCue(cue)} onTitle={() => setLateResult(null)} />
          </Suspense>
        )}

        {/* Move List Modal (accessible from Title, Playing, or Pause via Tab) */}
        {hud && showMoveList && (
          <Suspense fallback={null}>
            <MoveListModal
              charId={hud.p1.characterId}
              formIndex={hud.p1.formIndex}
              subMode={hud.p1.subMode}
              scrollIds={hud.p1.scrollIds}
              onClose={() => setShowMoveList(false)}
            />
          </Suspense>
        )}

        {/* Fair Economy Live-Ops Modals: Roster, VIP/Shop, Bounty Pass, Quests/7-Day/Referral, Leaderboard */}
        {activeLiveOpsModal && (
          <Suspense fallback={null}>
            <LiveOpsModals
              activeModal={activeLiveOpsModal}
              openOn={liveOpsTab}
              onClose={() => setActiveLiveOpsModal(null)}
              onSwitchModal={(modal) => setActiveLiveOpsModal(modal)}
              profile={profile}
              selectedFighter={activeShowcaseFighter}
              onRequireAuth={(reasonVi, reasonEn, afterAuth) =>
                requirePirateAccount(reasonVi, reasonEn, afterAuth)
              }
              onSelectShowcaseFighter={(id, skinId) => {
                syncFighterLoadoutToEngine(engineRef.current, profileRef.current, id);
                engineRef.current?.selectSquadMember(1, 0, id);
                if (skinId) {
                  engineRef.current?.setShowcaseSkin(1, skinId);
                }
              }}
              onInspectHero={(id) => {
                setActiveLiveOpsModal(null);
                setInspectedHeroId(id);
              }}
              onTestShowcaseAwaken={() => engineRef.current?.triggerShowcaseTestAwaken()}
            />
          </Suspense>
        )}

        {/* Dedicated Multi-Form 3D Hero Unlock, Stats, Crit Passive & 6-Slot Rune Board */}
        {inspectedHeroId && (
          <Suspense fallback={null}>
            <ShowcaseModalWithRotate
              fighterId={inspectedHeroId}
              profile={profile}
              onClose={() => {
                const inspected = inspectedHeroId;
                setInspectedHeroId(null);
                if (inspected) {
                  const ownedSet = new Set<FighterId>([
                    'luffy',
                    ...(profile?.ownedFighters ?? []),
                    ...(profile?.weeklyFreeFighters ?? []),
                  ]);
                  const fallbackId = profile?.showcaseFighterId ?? 'luffy';
                  if (!ownedSet.has(inspected) && hud?.p1.characterId === inspected) {
                    engineRef.current?.selectSquadMember(1, 0, fallbackId);
                  }
                }
              }}
              onChangeFighter={(id) => setInspectedHeroId(id)}
              onPreviewForm={(fId, formTier, subMode, skinId) => {
                syncFighterLoadoutToEngine(engineRef.current, profileRef.current, fId);
                engineRef.current?.previewShowcaseFighterForm(fId, formTier, subMode, skinId);
              }}
              onSetGear5Emote={(emote) => engineRef.current?.setGear5ShowcaseEmote(emote)}
              onPreviewCustomSkill={(skillId) => {
                engineRef.current?.previewShowcaseCustomSkill(skillId);
              }}
              onPreviewSkill={(skillId, beat) => {
                engineRef.current?.previewShowcaseFighterSkill(skillId, beat);
              }}
              onRotateModel={(dy) => engineRef.current?.rotateInspectionModel(dy)}
              onZoomModel={(d) => engineRef.current?.zoomInspectionModel(d)}
              onResetZoom={() => engineRef.current?.resetInspectionZoom()}
              onSelectForMatch={(id) => {
                syncFighterLoadoutToEngine(engineRef.current, profileRef.current, id);
                engineRef.current?.selectSquadMember(1, 0, id);
              }}
              onOpenQuests={() => {
                setInspectedHeroId(null);
                setActiveLiveOpsModal('QUESTS_LOGIN');
              }}
            />
          </Suspense>
        )}

        {/* Personal Downloadable PNG Wanted Poster Modal */}
        {showWantedPoster && (
          <Suspense fallback={null}>
            <WantedPosterModal
              open={showWantedPoster}
              onClose={() => setShowWantedPoster(false)}
              username={profile?.username ?? 'Thuyền Trưởng Hải Tặc'}
              bountyElo={profile?.bountyElo ?? INITIAL_BOUNTY_ELO}
              rankTier={profile?.rankTier ?? 'ROOKIE'}
              fighterId={activeShowcaseFighter}
              posterFrameId={profile?.posterFrameId ?? 'frame_default'}
              referralCode={profile?.referralCode ?? 'GLD777'}
              wins={profile?.wins ?? 0}
            />
          </Suspense>
        )}

        {/* Universal 3D Model (.vrm/.glb/.fbx), Sketchfab Luffy & Ultimate Video (.mp4/.webm) Studio */}
        {showModelStudio && (
          <Suspense fallback={null}>
            <ModelStudioModal
              open={showModelStudio}
              onClose={() => setShowModelStudio(false)}
              onAssetsUpdated={() => {
                void engineRef.current?.refreshStudioModelOverrides();
              }}
            />
          </Suspense>
        )}

        {/* Full Game Settings & Rebindable Controls Modal */}
        {showSettings && (
          <Suspense fallback={null}>
            <SettingsModal
              open={showSettings}
              onClose={() => setShowSettings(false)}
              onPlayClick={() => engineRef.current?.playUiSound()}
              mobaContext={
                isMoba3v3Active && hud?.mobaRift
                  ? (() => {
                      const localH =
                        hud.mobaRift.heroes.find((h) => h.uid === hud.mobaRift?.localUid) ??
                        hud.mobaRift.heroes[0];
                      return {
                        active: true,
                        cameraLocked: hud.mobaRift.cameraLocked !== false,
                        cameraFollowHeading: hud.mobaRift.cameraFollowHeading !== false,
                        cameraZoomDist:
                          Number((hud.mobaRift as { cameraZoomDist?: number }).cameraZoomDist) || 25,
                        musicOn: mobaMusicSettings.on,
                        level: localH?.level ?? 1,
                        gold: localH?.gold ?? 0,
                        kda: `${localH?.kills ?? 0}/${localH?.deaths ?? 0}/${localH?.assists ?? 0}`,
                        cs: localH?.cs ?? 0,
                        ccSummary:
                          getAppLanguage() === 'en'
                            ? hud.mobaRift.localHeroCcSummaryEn
                            : hud.mobaRift.localHeroCcSummaryVi,
                        onToggleMusic: mobaMusicSettings.toggle,
                        onCameraAction: handleHudMobaCameraAction,
                        onOpenShop: handleHudOpenMobaShop,
                        onRecall: () => handleHudMobaRecall(Boolean(localH?.recalling)),
                        onToggleScoreboard: () =>
                          window.dispatchEvent(new CustomEvent('gld3d:moba-toggle-scoreboard')),
                        onToggleGuide: () =>
                          window.dispatchEvent(new CustomEvent('gld3d:moba-toggle-guide')),
                      };
                    })()
                  : null
              }
            />
          </Suspense>
        )}

        {/* Dedicated Friends Search Hub & Player Profile Dossier Modal */}
        {friendsModalOpen && (
          <Suspense fallback={null}>
            <FriendsAndProfileModal
              open={friendsModalOpen}
              initialMode={friendsModalMode}
              initialTargetUidOrName={inspectedPlayerTarget}
              currentUid={profile?.uid ?? null}
              activePrivateRoomCode={rtState.privateRoom?.roomCode ?? null}
              onClose={() => setFriendsModalOpen(false)}
              onInviteToRoom={(targetUid, username) => {
                const roomCode = rtState.privateRoom?.roomCode;
                const roomMode = rtState.privateRoom?.mode ?? 'RANKED_1V1';
                if (!roomCode) return;
                const isEn = getAppLanguage() === 'en';
                void liveOpsClient
                  .sendRoomInvite(targetUid, roomCode, roomMode)
                  .then((res) => {
                    setToastNotice(
                      res.deliveredOnline
                        ? isEn
                          ? `Sent direct Room #${roomCode} invite to ${username}!`
                          : `Đã gửi lời mời trực tiếp phòng #${roomCode} tới ${username}!`
                        : isEn
                          ? `Created Room #${roomCode} invite link for ${username}!`
                          : `Đã tạo link mời phòng #${roomCode} cho ${username}!`
                    );
                  })
                  .catch((err: unknown) => {
                    setToastNotice(
                      err instanceof Error
                        ? err.message
                        : isEn
                          ? 'Could not send room invite right now.'
                          : 'Không thể gửi lời mời phòng lúc này.'
                    );
                  });
              }}
              onCreateRoomAndInvite={(targetUid, username) => {
                const isEn = getAppLanguage() === 'en';
                requirePirateAccount(
                  'Đăng nhập Thuyền Trưởng để tạo Phòng Riêng mời bạn bè!',
                  'Sign in as Captain to create a Private Room and invite friends!',
                  () => {
                    setFriendsModalOpen(false);
                    liveOpsClient.createPrivateRoom('RANKED_1V1', activeShowcaseFighter);
                    window.setTimeout(() => {
                      const createdCode = liveOpsClient.getRealtimeState().privateRoom?.roomCode;
                      if (createdCode) {
                        void liveOpsClient
                          .sendRoomInvite(targetUid, createdCode, 'RANKED_1V1')
                          .catch(() => {});
                      }
                      setToastNotice(
                        isEn
                          ? `Created room and sent invite to ${username}!`
                          : `Đã tạo phòng đấu và gửi lời mời tới ${username}!`
                      );
                    }, 450);
                  }
                );
              }}
            />
          </Suspense>
        )}

        {/* One Piece Wanted-Registry Login / Register Modal (Mid-Match Fallback) */}
        {webglContextLost && (
          <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/92 px-6 backdrop-blur-md">
            <div className="max-w-md rounded-2xl border border-amber-400/40 bg-slate-900/95 p-6 text-center shadow-2xl">
              <div className="mb-2 text-lg font-extrabold text-amber-300">
                {getAppLanguage() === 'en'
                  ? 'Restoring 3D Graphics...'
                  : 'Đang khôi phục đồ họa 3D...'}
              </div>
              <p className="mb-5 text-sm text-slate-300">
                {getAppLanguage() === 'en'
                  ? 'Restoring 3D graphics after GPU reset. If it does not resume within a few seconds, please reload the game.'
                  : 'Đang khôi phục đồ họa 3D sau khi GPU bị gián đoạn. Nếu chưa tự phục hồi sau vài giây, hãy bấm Tải lại game.'}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
              >
                {getAppLanguage() === 'en' ? 'Reload Game' : 'Tải lại game'}
              </button>
            </div>
          </div>
        )}
        {showAuthModal && (
          <Suspense fallback={null}>
            <AuthModal
              open={showAuthModal}
              initialTab={authInitialTab}
              reasonMessage={authReason && (getAppLanguage() === 'en' ? authReason.en : authReason.vi)}
              profile={profile}
              showcaseFighterId={activeShowcaseFighter}
              onClose={() => {
                setShowAuthModal(false);
                pendingAuthActionRef.current = null;
              }}
              onOpenWantedPoster={() => setShowWantedPoster(true)}
              onAuthenticated={(updatedProfile) => {
                setToastNotice(
                  getAppLanguage() === 'en'
                    ? `Welcome aboard, Captain ${updatedProfile.username}!`
                    : `Chào mừng thuyền trưởng ${updatedProfile.username} ra khơi!`
                );
                const nextAction = pendingAuthActionRef.current;
                pendingAuthActionRef.current = null;
                if (nextAction) {
                  window.setTimeout(() => nextAction(), 120);
                }
              }}
            />
          </Suspense>
        )}
      </main>
        </>
    </AppErrorBoundary>
  );
}
