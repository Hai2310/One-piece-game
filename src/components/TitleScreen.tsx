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
import { STAGE_LABELS, STAGE_ORDER } from '../game/combatRules';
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
import type {
  AIDifficulty,
  CharacterId,
  GameMode,
  GraphicsQuality,
  StageId,
  TeamFormat,
  WeatherId,
} from '../game/types';

type HubScreenId = 'LOBBY_3D' | 'FIGHTERS' | 'MODES';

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
  onJoinOnlineQueue,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
}: TitleScreenProps) {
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

      {/* ==================== PERSISTENT 3-ZONE TOP NAVIGATION BAR ==================== */}
      <header className="relative z-10 pointer-events-auto flex items-center justify-between gap-8 px-6 py-3 bg-[#090d18]/95 border-b border-amber-400/25">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => switchScreen('LOBBY_3D')}
          className="font-display text-xl md:text-2xl font-black tracking-wider text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          GRAND LINE DUEL 3D
        </button>

        {/* Zone 2: 5 Dedicated Multi-Page Screen Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchScreen('LOBBY_3D')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'LOBBY_3D' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Sảnh Chính 3D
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
            Kho Tướng ({characters.length})
          </button>
          <button
            type="button"
            onClick={() => switchScreen('MODES')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hubScreen === 'MODES' && !activeLiveOpsModal
                ? 'text-amber-300 underline underline-offset-8 decoration-2 decoration-amber-400'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Chế Độ Đấu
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
            Cửa Hàng &amp; PayPal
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
            Bounty Pass &amp; Sự Kiện
          </button>
        </nav>

        {/* Zone 3: Account Bounty, Currencies & Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-200 tabular-nums">
            <button
              type="button"
              onClick={onOpenWantedPoster}
              title="Mở & Tải Tấm Truy Nã Cá Nhân PNG"
              className="flex items-center gap-1.5 text-left hover:text-amber-300 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold text-white max-w-[120px] truncate">
                {profile?.username ?? 'Thuyền Trưởng'}
              </span>
              <span aria-hidden="true">·</span>
              <span className={`font-bold ${rankTextColor}`}>
                ฿{formatBountyCompact(profile?.bountyElo ?? 30_000_000)}
              </span>
            </button>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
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

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Cài đặt hệ thống và phím tắt"
              title="Cài Đặt & Phím Tắt"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-amber-400 text-slate-200 hover:text-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Cài Đặt</span>
            </button>
          )}

          {profile?.isGuest !== false ? (
            <button
              type="button"
              onClick={onLinkGoogle}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Lưu Google (+150 KC)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenWantedPoster}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span>Truy Nã PNG</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Compact Screen Switcher (shown only below lg) */}
      <div className="lg:hidden pointer-events-auto flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0c1222]/95 border-b border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'LOBBY_3D', label: 'Sảnh 3D' },
            { id: 'FIGHTERS', label: 'Kho Tướng' },
            { id: 'MODES', label: 'Chế Độ Đấu' },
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
          Shop &amp; PayPal
        </button>
        <button
          type="button"
          onClick={() => onOpenLiveOps('BOUNTY_PASS')}
          className="px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sự Kiện
        </button>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 border border-slate-700 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Cài Đặt</span>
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
              <div className="pointer-events-auto flex flex-col gap-3 w-72 rounded-xl border border-amber-400/35 bg-[#0b101d]/92 p-4 shadow-2xl">
                <div className="flex items-center gap-3.5">
                  <CharacterPortrait
                    id={p1Id}
                    alt={`${p1Spec.name} portrait`}
                    className="w-16 h-20 rounded-lg border-2 border-amber-400 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-amber-300">
                      Hạng {p1Catalog?.tier ?? 'S'} · {p1Spec.forms.length} Cấp Biến Hình
                    </div>
                    <h2 className="font-display text-xl font-black text-white truncate">
                      {p1Spec.name}
                    </h2>
                    <p className="text-xs text-slate-300 truncate">
                      {p1Catalog?.epithet ?? p1Spec.title}
                    </p>
                  </div>
                </div>

                {/* Active 3v3 Squad Portraits Preview */}
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                    <span>Đội Hình Xuất Chiến ({teamFormat.toUpperCase()})</span>
                    <button
                      type="button"
                      onClick={() => switchScreen('FIGHTERS')}
                      className="text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
                    >
                      Đổi Tướng →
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
                    <span>Xem Từng Dạng &amp; Thiên Bàn Ngọc 18 Ô</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTestShowcaseAwaken}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-purple-700 hover:bg-purple-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                    <span>Biến Hình 3D</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMoveList}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Bảng Chiêu</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenModelStudio}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Model 3D</span>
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
                    <span>{isRecordingVideo ? 'Lưu WebM' : 'Quay [F9]'}</span>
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
                Nhiệm Vụ &amp; Điểm Danh 7 Ngày
              </button>
              <button
                type="button"
                onClick={() => onOpenLiveOps('LEADERBOARD')}
                className="px-3 py-2 rounded-lg border border-slate-700 bg-[#0b101d]/92 text-xs font-bold text-slate-200 hover:bg-[#131b30] cursor-pointer whitespace-nowrap"
              >
                Top 100 Truy Nã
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
                <span>{zenHidden ? 'Hiện HUD [H]' : 'Ngắm 3D [H]'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Showcase Bar: Stage Selector + Primary Battle Launch */}
          {!zenHidden && (
            <div className="relative z-10 pointer-events-auto flex flex-wrap items-end justify-between gap-4">
              {/* Quick Stage World Switcher */}
              <div className="rounded-xl border border-slate-700/80 bg-[#0b101d]/92 px-4 py-3">
                <div className="text-[11px] text-slate-400 mb-1.5">
                  Sàn Đấu 3D Đang Hiển Thị · {STAGE_LABELS[stage]} · Online {rtState.onlinePlayers} thuyền trưởng ({rtState.pingMs}ms)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STAGE_ORDER.map((stId) => (
                    <button
                      key={stId}
                      type="button"
                      onClick={() => onSetStage(stId)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        stage === stId
                          ? 'bg-amber-400 text-stone-950 font-bold'
                          : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                      }`}
                    >
                      {STAGE_LABELS[stId]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dominant Focal Anchor: Quick Battle CTA + Mode Selector Link */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => switchScreen('MODES')}
                  className="px-4 py-3.5 rounded-xl border border-amber-400/45 bg-[#0b101d]/95 hover:bg-[#151e34] text-amber-200 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Đổi Chế Độ Đấu ({mode === '1p_ai' ? 'Đấu AI' : mode === '2p_local' ? '2P Cùng Máy' : 'Phòng Tập'})
                </button>
                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 active:translate-y-0.5 text-white border-2 border-amber-300 font-display text-lg font-black tracking-wider shadow-[0_5px_0_#7f1d1d] cursor-pointer whitespace-nowrap"
                >
                  <Swords className="w-5 h-5" />
                  <span>VÀO TRẬN NGAY</span>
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
                Kho Tướng Đại Hải Trình — Chân Dung &amp; Đội Hình
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Chọn ô đội hình bên dưới rồi bấm vào chân dung tướng để xuất chiến hoặc mở khóa kỹ năng, Skin và cấp Thức Tỉnh.
              </p>
            </div>

            {/* P1 / P2 Squad Slot Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(teamFormat === '3v3'
                ? [
                    { side: 1 as const, role: 0 as const, label: 'P1 Đầu Đội' },
                    { side: 1 as const, role: 1 as const, label: 'P1 Hỗ Trợ 1' },
                    { side: 1 as const, role: 2 as const, label: 'P1 Hỗ Trợ 2' },
                    { side: 2 as const, role: 0 as const, label: 'Đối Thủ P2 / AI' },
                  ]
                : [
                    { side: 1 as const, role: 0 as const, label: 'Tướng Của Bạn (P1)' },
                    { side: 2 as const, role: 0 as const, label: 'Đối Thủ (P2 / AI)' },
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
      {/* SCREEN 3: DEDICATED BATTLE MODES, ONLINE ARENAS & WORLD SETTINGS      */}
      {/* ===================================================================== */}
      {hubScreen === 'MODES' && !activeLiveOpsModal && (
        <div className="pointer-events-auto flex-1 overflow-y-auto bg-[#080d18]/92 px-6 py-5 flex flex-col gap-5">
          {/* Header + World / Rules Configuration */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <h1 className="font-display text-2xl font-black text-white">
                Chọn Chế Độ Chiến Đấu &amp; Sàn Đấu Đại Hải Trình
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Mọi chế độ Đấu Hạng áp dụng cơ chế Không Pay-to-Win: chỉ số cân bằng 100%, phân thắng bại hoàn toàn bằng kỹ năng combo.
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
                    {fmt === '3v3' ? 'Đội 3v3 Tag' : 'Đơn 1v1'}
                  </button>
                ))}
              </div>

              {/* Weather */}
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
                {(
                  [
                    { id: 'sunset', label: 'Hoàng Hôn' },
                    { id: 'storm', label: 'Bão Sét' },
                    { id: 'moonlight', label: 'Đêm Trăng' },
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
                    { id: 'low', label: 'Mượt' },
                    { id: 'medium', label: 'Chuẩn' },
                    { id: 'high', label: 'Ultra' },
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

          {/* 6 Distinct Visual Battle Mode Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Mode 1: Ranked 1v1 */}
            <div className="flex flex-col justify-between rounded-xl border border-amber-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-amber-300">
                  TRỰC TUYẾN · TĂNG MỨC TRUY NÃ ELO
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  01. Đấu Hạng Đơn 1v1
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  So tài kỹ năng solo công bằng tuyệt đối. Thắng trận tăng tiền Truy Nã từ 30 Triệu lên 3 Tỷ+ Berry (Vua Hải Tặc) và in trực tiếp lên Tấm Truy Nã cá nhân.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinOnlineQueue('RANKED_1V1')}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-4 h-4" />
                <span>Tìm Trận Hạng 1v1</span>
              </button>
            </div>

            {/* Mode 2: Ranked 3v3 Tag-Team */}
            <div className="flex flex-col justify-between rounded-xl border border-cyan-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-cyan-300">
                  TRỰC TUYẾN · JUMP FORCE 3V3 TAG
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  02. Đấu Đội 3v3 Liên Hoàn
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Chọn 3 đấu sĩ chung thanh HP, gọi đồng đội hỗ trợ [C], đổi người tốc biến nối combo trên không [V] và tung tuyệt chiêu phối hợp 3 người.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinOnlineQueue('RANKED_TAG_3V3')}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4" />
                <span>Tìm Trận Đội 3v3</span>
              </button>
            </div>

            {/* Mode 3: Co-op Boss Raid */}
            <div className="flex flex-col justify-between rounded-xl border border-rose-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-rose-300">
                  PVE HỢP SỨC · THƯỞNG +25% VÀNG MVP
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  03. Săn Boss Tứ Hoàng Kaido
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Phối hợp tổ đội đối đầu siêu Boss Kaido 3 giai đoạn (Bán Thú → Thanh Long 3D → Hỏa Long Kaen Daiko), né vòng cảnh báo đỏ AoE và đua bảng sát thương.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinOnlineQueue('COOP_BOSS_RAID')}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-4 h-4" />
                <span>Khiêu Chiến Boss Tứ Hoàng</span>
              </button>
            </div>

            {/* Mode 4: 2v2 Treasure Rush */}
            <div className="flex flex-col justify-between rounded-xl border border-emerald-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-emerald-300">
                  NHỊP ĐỘ NHANH · 3 PHÚT CHIẾM RƯƠNG
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  04. Cướp Kho Báu 2v2
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Tranh đoạt 3 Rương Kho Báu A · B · C trên đấu trường rộng lớn. Đội đạt 100 điểm kho báu trước hoặc dẫn điểm khi hết 180 giây giành chiến thắng!
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJoinOnlineQueue('TREASURE_RUSH_2V2')}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Coins className="w-4 h-4" />
                <span>Vào Cướp Kho Báu 2v2</span>
              </button>
            </div>

            {/* Mode 5: Offline AI / 2P Local / Training */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-700 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-sky-300">
                  OFFLINE · CHƠI NGAY KHÔNG CẦN MẠNG
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  05. Đấu AI · 2P Bàn Phím · Phòng Tập
                </h3>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: '1p_ai', label: '1P Đấu AI' },
                      { id: '2p_local', label: '2P Cùng Máy' },
                      { id: 'training', label: 'Phòng Tập' },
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
                        { id: 'rookie', label: 'Tân Binh' },
                        { id: 'warlord', label: 'Thất Vũ Hải' },
                        { id: 'yonko', label: 'Tứ Hoàng' },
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
                <span>Bắt Đầu Trận Offline</span>
              </button>
            </div>

            {/* Mode 6: 1-Click Private Friend Room */}
            <div className="flex flex-col justify-between rounded-xl border border-purple-500/35 bg-[#10182b] p-5">
              <div>
                <div className="text-xs font-bold text-purple-300">
                  MỜI BẠN ZALO / DISCORD · VÀO TRONG 5 GIÂY
                </div>
                <h3 className="mt-1 font-display text-xl font-black text-white">
                  06. Phòng Riêng 1 Chạm (?room=)
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Tạo mã phòng riêng gửi link cho bạn bè bấm vào chiến ngay không cần tải app, hoặc nhập mã phòng sẵn có bên dưới.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã phòng (VD: AB12CD)"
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
                    Vào Phòng
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCreatePrivateRoom('RANKED_1V1')}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>Tạo Phòng &amp; Lấy Link Mời Bạn</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
