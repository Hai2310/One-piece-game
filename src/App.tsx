import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ALL_FIGHTER_IDS, type FighterId, type ScrollSlot } from '../shared/economyCatalog';
import type { CustomSkillBinding } from '../shared/customSkillsCatalog';
import { GameEngine } from './game/GameEngine';
import { TitleScreen } from './components/TitleScreen';
import { CombatHUD } from './components/CombatHUD';
import { GameOverModal, MoveListModal, PauseModal } from './components/Modals';
import { LiveOpsModals, type ActiveLiveOpsModal } from './components/LiveOpsModals';
import { OnlineDraftOverlay } from './components/OnlineDraftOverlay';
import { WantedPosterModal } from './components/WantedPosterModal';
import { ModelStudioModal } from './components/ModelStudioModal';
import { HeroShowcaseModal } from './components/HeroShowcaseModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { getAppLanguage } from './i18n';
import {
  liveOpsClient,
  type ClientUserProfile,
  type RealtimeStateSnapshot,
} from './network/LiveOpsClient';
import type { CharacterId, GameMode, HudSnapshot } from './game/types';

const ShowcaseModalWithRotate = HeroShowcaseModal as React.FC<
  React.ComponentProps<typeof HeroShowcaseModal> & {
    onRotateModel?: (deltaYaw: number) => void;
    onZoomModel?: (delta: number) => void;
    onResetZoom?: () => void;
  }
>;

type ProfileWithProgression = ClientUserProfile & {
  runeLevels?: Record<string, number>;
  unlockedRuneRings?: number;
};

type LoadoutWithScrolls = ClientUserProfile['loadouts'][FighterId] & {
  equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
  equippedCustomSkills?: CustomSkillBinding[];
  equippedComboTechs?: string[];
};

interface ErrorBoundaryState {
  errorMessage: string | null;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { errorMessage: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  componentDidCatch(error: unknown): void {
    console.error('Application UI boundary caught error:', error);
  }

  render(): React.ReactNode {
    if (this.state.errorMessage) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b101b] px-6 text-center text-slate-100">
          <div className="max-w-lg rounded-xl border border-rose-500/50 bg-[#121829] p-6">
            <h2 className="font-display text-2xl font-black text-amber-300">
              Đã xảy ra sự cố giao diện
            </h2>
            <p className="mt-2 break-words text-xs text-rose-200">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ errorMessage: null })}
              className="mt-4 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300 cursor-pointer"
            >
              Tiếp tục trò chơi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const profileRef = useRef<ClientUserProfile | null>(liveOpsClient.getProfile());
  const hudModeRef = useRef<GameMode>('1p_ai');
  const combatSeqRef = useRef<number>(0);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [initError, setInitError] = useState<string | null>(null);
  const [showMoveList, setShowMoveList] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [authReason, setAuthReason] = useState<string | null>(null);
  const pendingAuthActionRef = useRef<(() => void) | null>(null);
  const [showWantedPoster, setShowWantedPoster] = useState(false);
  const [showModelStudio, setShowModelStudio] = useState(false);
  const [inspectedHeroId, setInspectedHeroId] = useState<FighterId | null>(null);
  const [activeLiveOpsModal, setActiveLiveOpsModal] = useState<ActiveLiveOpsModal>(null);
  const [profile, setProfile] = useState<ClientUserProfile | null>(() =>
    liveOpsClient.getProfile()
  );
  const [rtState, setRtState] = useState<RealtimeStateSnapshot>(() =>
    liveOpsClient.getRealtimeState()
  );
  const [adClaimedForMatch, setAdClaimedForMatch] = useState(false);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  // Mount isolated Three.js WebGL GameEngine & Live-Ops WebSocket once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const forceGpuPipeline = params.get('gpu') === '1';
    const modeParam = params.get('mode') as GameMode | null;
    const p1Param = params.get('p1') as CharacterId | null;
    const p2Param = params.get('p2') as CharacterId | null;
    const validFighters = new Set<string>(ALL_FIGHTER_IDS);

    const engine = new GameEngine(mount, (snapshot) => {
      hudModeRef.current = snapshot.mode;
      setHud(snapshot);
    });
    engineRef.current = engine;

    engine.onLocalCombatSync = (payload) => {
      combatSeqRef.current += 1;
      liveOpsClient.sendWs({
        type: 'combat_input',
        seq: combatSeqRef.current,
        ...payload,
      });
    };

    engine.onMatchCompleted = (summary) => {
      setAdClaimedForMatch(false);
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
          })
          .catch(() => {
            // Offline mode continues cleanly if server is unreachable
          });
      }
    };

    engine
      .init({
        autostart,
        forceGpuPipeline,
        mode:
          modeParam && ['1p_ai', '2p_local', 'training'].includes(modeParam)
            ? modeParam
            : undefined,
        p1: p1Param && validFighters.has(p1Param) ? p1Param : undefined,
        p2: p2Param && validFighters.has(p2Param) ? p2Param : undefined,
      })
      .then(() => {
        void engine.refreshStudioModelOverrides();
      })
      .catch((err: unknown) => {
        console.error('GameEngine init failed:', err);
        setInitError(err instanceof Error ? err.message : String(err));
      });

    const unsubProfile = liveOpsClient.subscribeProfile((nextProfile) => {
      profileRef.current = nextProfile;
      setProfile(nextProfile);
    });

    const unsubRealtime = liveOpsClient.subscribeRealtime((nextRt) => {
      setRtState(nextRt);
      if (nextRt.lastErrorNotice) {
        setToastNotice(nextRt.lastErrorNotice);
      }
    });

    const unsubPackets = liveOpsClient.onServerPacket((packet) => {
      const uid = profileRef.current?.uid ?? '';
      if (packet.type === 'match_start') {
        setActiveLiveOpsModal(null);
        setShowWantedPoster(false);
        setShowModelStudio(false);
        setShowMoveList(false);
        setInspectedHeroId(null);
        setAdClaimedForMatch(false);
        engine.startOnlineMatch(packet, uid);
      } else if (packet.type === 'room_snapshot') {
        engine.applyOnlineRoomSnapshot(packet, uid);
      }
    });

    void liveOpsClient.bootstrapSession();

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
        setShowMoveList((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleTab);

    return () => {
      window.removeEventListener('keydown', handleTab);
      unsubPackets();
      unsubRealtime();
      unsubProfile();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync unlocked skins, sidegrade skill loadouts, runes, rune levels, rings, scrolls & awakening tiers into 3D fighters
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !profile) return;
    const extProfile = profile as ProfileWithProgression;
    for (const fighterId of ALL_FIGHTER_IDS) {
      const ld = profile.loadouts[fighterId] as LoadoutWithScrolls | undefined;
      if (!ld) continue;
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
        equippedComboTechs: ld.equippedComboTechs,
      });
    }
  }, [profile]);

  // Sync 3D Hero Inspection Studio Mode with inspectedHeroId
  useEffect(() => {
    engineRef.current?.setInspectionStudio(Boolean(inspectedHeroId));
  }, [inspectedHeroId]);

  const requirePirateAccount = (
    reasonVi: string,
    reasonEn: string,
    action: () => void
  ) => {
    const cur = profileRef.current;
    if (cur && !cur.isGuest) {
      action();
      return;
    }
    pendingAuthActionRef.current = action;
    setAuthReason(getAppLanguage() === 'en' ? reasonEn : reasonVi);
    setAuthInitialTab('LOGIN');
    setShowAuthModal(true);
  };

  const openAuthModalDirectly = (tab: 'LOGIN' | 'REGISTER' = 'LOGIN', reason: string | null = null) => {
    pendingAuthActionRef.current = null;
    setAuthReason(reason);
    setAuthInitialTab(tab);
    setShowAuthModal(true);
  };

  const handleLinkGoogle = async () => {
    try {
      const updated = await liveOpsClient.linkGoogleAccount();
      setToastNotice(
        `Đã liên kết tài khoản Google thành công! Bảo lưu toàn bộ dữ liệu của ${updated.username}.`
      );
    } catch (err: unknown) {
      setToastNotice(
        err instanceof Error ? err.message : 'Không thể liên kết tài khoản Google lúc này.'
      );
    }
  };

  const handleClaimDoubleGoldAd = async () => {
    try {
      const res = await liveOpsClient.claimRewardedAd('DOUBLE_MATCH_GOLD');
      setAdClaimedForMatch(true);
      setToastNotice(`Đã nhận thưởng x2 Vàng: +${res.bonusGold} Vàng!`);
    } catch (err: unknown) {
      setToastNotice(
        err instanceof Error ? err.message : 'Không thể nhận thưởng quảng cáo lúc này.'
      );
    }
  };

  const handleReturnToLobby = () => {
    if (hud?.onlineMode) {
      liveOpsClient.leaveRoom();
    }
    liveOpsClient.clearSettlement();
    engineRef.current?.clearOnlineMode(false);
    engineRef.current?.setPhase('title');
  };

  const handleStartOfflineMatch = () => {
    liveOpsClient.clearSettlement();
    setAdClaimedForMatch(false);
    engineRef.current?.clearOnlineMode(false);
    engineRef.current?.startMatch();
  };

  const impactClass =
    hud?.impactFrameMode === 'invert'
      ? 'impact-vignette-gold'
      : hud?.impactFrameMode === 'bw'
        ? 'impact-vignette-crimson'
        : '';

  const activeShowcaseFighter: FighterId = hud?.p1.characterId ?? profile?.showcaseFighterId ?? 'luffy';

  return (
    <AppErrorBoundary>
      <main className="relative w-screen h-screen overflow-hidden bg-[#0b101b]">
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

        {/* Loading Backdrop before initial Three.js scene mounts */}
        {!hud && (
          <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0b101b] text-amber-300 px-6 text-center">
            <div className="font-display text-3xl font-black tracking-wider">
              GRAND LINE DUEL 3D
            </div>
            {initError ? (
              <div className="mt-3 flex flex-col items-center gap-3 max-w-md">
                <div className="text-xs text-rose-300">
                  Không thể khởi tạo WebGL 3D: {initError}
                </div>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 rounded-lg bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  Tải lại game
                </button>
              </div>
            ) : (
              <div className="text-xs text-stone-400 mt-2 tracking-widest uppercase">
                Loading Grand Line Arena &amp; 3D Fighters...
              </div>
            )}
          </div>
        )}

        {/* 3D Live Lobby, Wanted Roster, Live-Ops & Online Modes */}
        {hud && hud.phase === 'title' && !inspectedHeroId && (
          <TitleScreen
            p1Id={hud.p1.characterId}
            p2Id={hud.p2.characterId}
            p1SquadIds={hud.p1SquadIds}
            p2SquadIds={hud.p2SquadIds}
            mode={hud.mode}
            teamFormat={hud.teamFormat}
            difficulty={hud.difficulty}
            stage={hud.stage}
            weather={hud.weather}
            graphicsQuality={hud.graphicsQuality}
            customVrmLoaded={hud.customVrmLoaded}
            customVrmName={hud.customVrmName}
            isRecordingVideo={Boolean(hud.isRecordingVideo)}
            muted={hud.muted}
            profile={profile}
            rtState={rtState}
            activeLiveOpsModal={activeLiveOpsModal}
            onSelectSquadMember={(slot, roleIdx, id) => {
              engineRef.current?.selectSquadMember(slot, roleIdx, id);
              if (slot === 1 && roleIdx === 0) {
                void engineRef.current?.refreshStudioModelOverrides();
              }
            }}
            onSetMode={(m) => engineRef.current?.setMode(m)}
            onSetTeamFormat={(fmt) => engineRef.current?.setTeamFormat(fmt)}
            onSetDifficulty={(d) => engineRef.current?.setDifficulty(d)}
            onSetStage={(st) => engineRef.current?.setStage(st)}
            onSetWeather={(w) => engineRef.current?.setWeather(w)}
            onSetGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
            onUploadVrm={(file) => void engineRef.current?.loadCustomVrmForP1(file)}
            onClearVrm={() => engineRef.current?.clearCustomVrmForP1()}
            onStart={handleStartOfflineMatch}
            onOpenMoveList={() => setShowMoveList(true)}
            onOpenSettings={() => setShowSettings(true)}
            onZoomLobby={(d) => engineRef.current?.zoomTitleCamera(d)}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleVideoRecord={() => engineRef.current?.toggleVideoRecording()}
            onTestShowcaseAwaken={() => engineRef.current?.triggerShowcaseTestAwaken()}
            onOpenLiveOps={(modal) => setActiveLiveOpsModal(modal)}
            onOpenWantedPoster={() => setShowWantedPoster(true)}
            onOpenModelStudio={() => setShowModelStudio(true)}
            onInspectHero={(id) => setInspectedHeroId(id)}
            onLinkGoogle={() => void handleLinkGoogle()}
            onOpenAuth={() => openAuthModalDirectly('LOGIN', null)}
            onJoinOnlineQueue={(onlineMode) =>
              requirePirateAccount(
                'Đăng nhập hoặc Đăng ký Hải Tặc để đấu trực tuyến & lưu điểm Xếp Hạng vĩnh viễn!',
                'Sign in or register your Pirate Account to join online battles & save Ranked RP!',
                () =>
                  liveOpsClient.joinMatchmakingQueue(
                    onlineMode,
                    hud.p1.characterId,
                    hud.p1SquadIds
                  )
              )
            }
            onCreatePrivateRoom={(onlineMode) =>
              requirePirateAccount(
                'Đăng nhập Thuyền Trưởng để tạo Phòng Riêng mời bạn bè!',
                'Sign in as Captain to create a Private Room and invite friends!',
                () => liveOpsClient.createPrivateRoom(onlineMode, hud.p1.characterId)
              )
            }
            onJoinPrivateRoom={(code) =>
              requirePirateAccount(
                'Đăng nhập Thuyền Trưởng để tham gia Phòng Riêng trực tuyến!',
                'Sign in as Captain to join this online Private Room!',
                () => liveOpsClient.joinPrivateRoom(code, hud.p1.characterId)
              )
            }
          />
        )}

        {/* Realtime Matchmaking Queue, 1-Click Private Room (?room=CODE) & 30s Fighter Draft */}
        {hud && hud.phase === 'title' && (
          <OnlineDraftOverlay
            profile={profile}
            rtState={rtState}
            onCancelQueue={() => liveOpsClient.cancelQueue()}
            onLeavePrivateRoom={() => liveOpsClient.leaveRoom()}
            onJoinRoomByCode={(code) =>
              liveOpsClient.joinPrivateRoom(code, hud.p1.characterId)
            }
            onSelectDraft={({ fighterId, skinId, locked }) =>
              liveOpsClient.selectDraftFighter({
                fighterId,
                squadIds: [fighterId, hud.p1SquadIds[1], hud.p1SquadIds[2]],
                skinId,
                stageId: hud.stage,
                locked,
              })
            }
          />
        )}

        {/* Active Combat, Boss Raid, Treasure Rush & Training Lab HUD */}
        {hud && (hud.phase === 'playing' || hud.phase === 'paused') && (
          <CombatHUD
            hud={hud}
            onTransformP1={(tier) => engineRef.current?.triggerP1TransformFromUI(tier)}
            onTriggerAwakenP1={() => engineRef.current?.triggerAwakenButton(1)}
            onCallAssistP1={() => engineRef.current?.tryCallAssist(1)}
            onTagSwitchP1={(benchOrder) => engineRef.current?.tryTagSwitch(1, benchOrder)}
            onHighSpeedChaseP1={() => engineRef.current?.tryHighSpeedChase(1)}
            onToggleGear4SubMode={() => engineRef.current?.triggerP1SubModeFromUI()}
            onTriggerSkillP1={(slot) => engineRef.current?.triggerP1SkillFromUI(slot)}
            onTriggerConditionalP1={(id) => engineRef.current?.triggerP1ConditionalFromUI(id)}
            onTriggerCustomSkillP1={(skillId) => engineRef.current?.triggerP1CustomSkillFromUI(skillId)}
            onSkipCinematic={() => engineRef.current?.skipCinematicUltimate()}
            onQteCommit={() => engineRef.current?.observationQteCommit()}
            onQteDragStart={() => engineRef.current?.observationQteDragStart()}
            onQteDragMove={(v) => engineRef.current?.observationQteDragMove(v)}
            onQteDragEnd={() => engineRef.current?.observationQteDragEnd()}
            onQteTimingTap={() => engineRef.current?.observationQteTimingTap()}
            onApplyTrainingPreset={(preset) => engineRef.current?.applyTrainingPreset(preset)}
            onSetTrainingDummyMode={(m) => engineRef.current?.setTrainingDummyMode(m)}
            onSetDummyCharacter={(id) => engineRef.current?.selectCharacter(2, id)}
            onSetDummyForm={(tier) => engineRef.current?.setDummyFormTier(tier)}
            onSetInfiniteCooldowns={(b) => engineRef.current?.setTrainingInfiniteCooldowns(b)}
            onToggleFreeCamera={() => engineRef.current?.toggleFreeCamera()}
            onResetTraining={() => engineRef.current?.resetTrainingState()}
            onSetStage={(st) => engineRef.current?.setStage(st)}
            onSetWeather={(w) => engineRef.current?.setWeather(w)}
            onUploadVrm={(file) => void engineRef.current?.loadCustomVrmForP1(file)}
            onOpenMoveList={() => setShowMoveList(true)}
            onOpenSettings={() => setShowSettings(true)}
            onPause={() => engineRef.current?.setPhase('paused')}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleVideoRecord={() => engineRef.current?.toggleVideoRecording()}
          />
        )}

        {/* Pause Modal */}
        {hud && hud.phase === 'paused' && !showMoveList && !showSettings && (
          <PauseModal
            stage={hud.stage}
            weather={hud.weather}
            graphicsQuality={hud.graphicsQuality}
            onSetStage={(st) => engineRef.current?.setStage(st)}
            onSetWeather={(w) => engineRef.current?.setWeather(w)}
            onSetGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
            onResume={() => engineRef.current?.setPhase('playing')}
            onRestart={handleStartOfflineMatch}
            onMoveList={() => setShowMoveList(true)}
            onOpenSettings={() => setShowSettings(true)}
            onTitle={handleReturnToLobby}
          />
        )}

        {/* Victory / Game Over Modal with Bounty ELO Settlement, x2 Gold Ad & Wanted Poster */}
        {hud && hud.phase === 'gameover' && (
          <GameOverModal
            hud={hud}
            settlement={rtState.latestSettlement}
            adClaimed={adClaimedForMatch}
            onClaimDoubleGoldAd={() => void handleClaimDoubleGoldAd()}
            onOpenWantedPoster={() => setShowWantedPoster(true)}
            onRematch={() => {
              if (hud.onlineMode) {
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
        )}

        {/* Move List Modal (accessible from Title, Playing, or Pause via Tab) */}
        {hud && showMoveList && (
          <MoveListModal
            charId={hud.p1.characterId}
            formIndex={hud.p1.formIndex}
            subMode={hud.p1.subMode}
            onClose={() => setShowMoveList(false)}
          />
        )}

        {/* Fair Economy Live-Ops Modals: Roster, VIP/Shop, Bounty Pass, Quests/7-Day/Referral, Leaderboard */}
        <LiveOpsModals
          activeModal={activeLiveOpsModal}
          onClose={() => setActiveLiveOpsModal(null)}
          onSwitchModal={(modal) => setActiveLiveOpsModal(modal)}
          profile={profile}
          selectedFighter={activeShowcaseFighter}
          onRequireAuth={(reasonVi, reasonEn, afterAuth) =>
            requirePirateAccount(reasonVi, reasonEn, afterAuth)
          }
          onSelectShowcaseFighter={(id, skinId) => {
            engineRef.current?.selectSquadMember(1, 0, id);
            if (skinId) {
              engineRef.current?.setShowcaseSkin(1, skinId);
            }
            void engineRef.current?.refreshStudioModelOverrides();
          }}
          onInspectHero={(id) => {
            setActiveLiveOpsModal(null);
            setInspectedHeroId(id);
          }}
          onTestShowcaseAwaken={() => engineRef.current?.triggerShowcaseTestAwaken()}
        />

        {/* Dedicated Multi-Form 3D Hero Unlock, Stats, Crit Passive & 6-Slot Rune Board */}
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
            engineRef.current?.previewShowcaseFighterForm(fId, formTier, subMode, skinId);
          }}
          onRotateModel={(dy) => engineRef.current?.rotateInspectionModel(dy)}
          onZoomModel={(d) => engineRef.current?.zoomInspectionModel(d)}
          onResetZoom={() => engineRef.current?.resetInspectionZoom()}
          onSelectForMatch={(id) => {
            engineRef.current?.selectSquadMember(1, 0, id);
            void engineRef.current?.refreshStudioModelOverrides();
          }}
          onOpenQuests={() => {
            setInspectedHeroId(null);
            setActiveLiveOpsModal('QUESTS_LOGIN');
          }}
        />

        {/* Personal Downloadable PNG Wanted Poster Modal */}
        <WantedPosterModal
          open={showWantedPoster}
          onClose={() => setShowWantedPoster(false)}
          username={profile?.username ?? 'Thuyền Trưởng Hải Tặc'}
          bountyElo={profile?.bountyElo ?? 30_000_000}
          rankTier={profile?.rankTier ?? 'ROOKIE'}
          fighterId={activeShowcaseFighter}
          posterFrameId={profile?.posterFrameId ?? 'frame_default'}
          referralCode={profile?.referralCode ?? 'GLD777'}
          wins={profile?.wins ?? 0}
        />

        {/* Universal 3D Model (.vrm/.glb/.fbx), Sketchfab Luffy & Ultimate Video (.mp4/.webm) Studio */}
        <ModelStudioModal
          open={showModelStudio}
          onClose={() => setShowModelStudio(false)}
          onAssetsUpdated={() => {
            void engineRef.current?.refreshStudioModelOverrides();
          }}
        />

        {/* Full Game Settings & Rebindable Controls Modal */}
        <SettingsModal
          open={showSettings}
          onClose={() => setShowSettings(false)}
          onPlayClick={() => engineRef.current?.playUiSound()}
        />

        {/* One Piece Wanted-Registry Login / Register Modal (Browse-First Flow) */}
        <AuthModal
          open={showAuthModal}
          initialTab={authInitialTab}
          reasonMessage={authReason}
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
      </main>
    </AppErrorBoundary>
  );
}
