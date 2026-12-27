import React, { useEffect, useState } from 'react';
import { siteFeedback } from '../siteLinks';
import {
  AlertTriangle,
  Camera,
  Compass,
  Gamepad2,
  Keyboard,
  LogOut,
  Monitor,
  RotateCcw,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ACTION_META,
  DEFAULT_SETTINGS,
  bindKey,
  formatKeyCode,
  resetGroupBindings,
  setKeyCaptureActive,
  updateSettings,
  useGameSettings,
  type InputAction,
  type InputGroup,
  fillKeys,
} from '../game/GameSettings';
import type { GraphicsQuality } from '../game/types';
import { useI18n } from '../i18n';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { toast } from 'sonner';

export interface SettingsMobaContext {
  active: boolean;
  cameraLocked: boolean;
  cameraFollowHeading?: boolean;
  cameraZoomDist: number;
  musicOn: boolean;
  level?: number;
  gold?: number;
  kda?: string;
  cs?: number;
  ccSummary?: string;
  onToggleMusic: () => void;
  onCameraAction: (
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
  onOpenShop: () => void;
  onRecall: () => void;
  onToggleScoreboard: () => void;
  onToggleGuide: () => void;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onPlayClick?: () => void;
  mobaContext?: SettingsMobaContext | null;
}

type SettingsTab = 'moba' | 'controls' | 'audio' | 'graphics' | 'gameplay';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onPlayClick,
  mobaContext,
}) => {
  const settings = useGameSettings();
  const { lang, setLang, isEn, t } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    mobaContext?.active ? 'moba' : 'controls'
  );
  const [keyGroup, setKeyGroup] = useState<InputGroup>('P1');
  const [capturingAction, setCapturingAction] = useState<InputAction | null>(null);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);
  const [profile, setProfile] = useState<ClientUserProfile | null>(() =>
    liveOpsClient.getProfile()
  );
  const [logoutBusy, setLogoutBusy] = useState(false);

  useEffect(() => {
    setProfile(liveOpsClient.getProfile());
    return liveOpsClient.subscribeProfile((nextProfile) => {
      setProfile(nextProfile);
    });
  }, []);

  useEffect(() => {
    if (open) {
      setProfile(liveOpsClient.getProfile());
      if (mobaContext?.active) {
        setActiveTab('moba');
      } else if (activeTab === 'moba') {
        setActiveTab('controls');
      }
    }
  }, [open, mobaContext?.active]);

  useEffect(() => {
    if (!open) {
      setCapturingAction(null);
      setKeyCaptureActive(false);
      return;
    }
    return () => {
      setKeyCaptureActive(false);
    };
  }, [open]);

  useEffect(() => {
    setKeyCaptureActive(Boolean(open && capturingAction));
  }, [open, capturingAction]);

  useEffect(() => {
    if (!open || !capturingAction) return;

    const handleCaptureKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!e.code || e.code === 'Unidentified') return;
      if (e.code === 'Escape') {
        setCapturingAction(null);
        setKeyCaptureActive(false);
        return;
      }
      const res = bindKey(settings, capturingAction, e.code);
      updateSettings({ bindings: res.settings.bindings });
      onPlayClick?.();
      if (res.swappedWith) {
        setSwapNotice(
          isEn
            ? `Bound [${formatKeyCode(e.code)}] and swapped previous key to "${res.swappedWith.labelEn}".`
            : `Đã gán [${formatKeyCode(e.code)}] và đổi chéo phím cũ sang "${res.swappedWith.label}".`
        );
      } else {
        setSwapNotice(
          isEn
            ? `Bound key [${formatKeyCode(e.code)}] successfully.`
            : `Đã gán phím [${formatKeyCode(e.code)}] thành công.`
        );
      }
      setCapturingAction(null);
      setKeyCaptureActive(false);
    };

    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', handleCaptureKeyDown, true);
  }, [open, capturingAction, settings, onPlayClick, isEn]);

  if (!open) return null;

  const isSignedInAccount = Boolean(profile && !profile.isGuest);

  const handleSettingsLogout = async () => {
    if (logoutBusy) return;
    onPlayClick?.();
    setLogoutBusy(true);
    try {
      const guestProfile = await liveOpsClient.logoutToGuest();
      setProfile(guestProfile);
      toast.success(
        isEn ? 'Signed out successfully!' : 'Đã đăng xuất tài khoản thành công!'
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to sign out right now.'
            : 'Không thể đăng xuất tài khoản lúc này.'
      );
    } finally {
      setLogoutBusy(false);
    }
  };

  const groupActions = ACTION_META.filter((m) => m.group === keyGroup);

  const renderSlider = (
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    display: string,
    onChange: (val: number) => void
  ) => (
    <div className="bg-slate-900/75 border border-slate-800 rounded-xl px-4 py-3 flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-200 font-semibold">{label}</span>
        <span className="font-mono text-amber-300 font-bold">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-amber-400 cursor-pointer"
      />
    </div>
  );

  const renderToggle = (
    label: string,
    hint: string,
    checked: boolean,
    onChange: (next: boolean) => void
  ) => (
    <button
      type="button"
      onClick={() => {
        onPlayClick?.();
        onChange(!checked);
      }}
      className="w-full text-left bg-slate-900/75 hover:bg-slate-800/80 border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between gap-4 cursor-pointer transition-colors"
    >
      <div>
        <div className="text-xs font-semibold text-slate-100">{label}</div>
        <div className="text-[11px] text-slate-400 mt-0.5">{hint}</div>
      </div>
      <span
        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border shrink-0 ${
          checked
            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
            : 'bg-slate-800 border-slate-700 text-slate-400'
        }`}
      >
        {checked ? (isEn ? 'ON' : 'Bật') : isEn ? 'OFF' : 'Tắt'}
      </span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-3 sm:p-6 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0a0f1d] border border-amber-500/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950">
          <div>
            <h2 className="font-impact text-xl sm:text-2xl tracking-wider text-amber-300 uppercase">
              {t('settings.title')}
            </h2>
            <p className="text-[11px] text-slate-400">
              {t('settings.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div
              role="group"
              aria-label={t('settings.languageLabel')}
              className="inline-flex items-center rounded-lg border border-amber-400/40 bg-slate-900 p-0.5 text-xs font-bold"
            >
              {(['vi', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    onPlayClick?.();
                    setLang(code);
                  }}
                  className={`px-2.5 py-1 rounded-md uppercase transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-amber-400 text-slate-950 font-black'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code === 'vi' ? 'VN Tiếng Việt' : 'EN English'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                onPlayClick?.();
                setCapturingAction(null);
                setKeyCaptureActive(false);
                onClose();
              }}
              aria-label={isEn ? 'Close settings' : 'Đóng cài đặt'}
              className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Tabs */}
        <div className="shrink-0 px-4 sm:px-5 pt-3 pb-2 border-b border-slate-800/80 flex flex-wrap gap-2 bg-slate-950/50">
          {(
            [
              ...(mobaContext?.active
                ? [
                    {
                      id: 'moba' as const,
                      label: isEn ? '5v5 MOBA & Cam' : '5v5 MOBA & Cam',
                      Icon: Camera,
                    },
                  ]
                : []),
              { id: 'controls' as const, label: t('settings.tabControls'), Icon: Keyboard },
              { id: 'audio' as const, label: t('settings.tabAudio'), Icon: Volume2 },
              { id: 'graphics' as const, label: t('settings.tabGraphics'), Icon: Monitor },
              { id: 'gameplay' as const, label: t('settings.tabGameplay'), Icon: Gamepad2 },
            ]
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                onPlayClick?.();
                setCapturingAction(null);
                setActiveTab(id);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border cursor-pointer transition-all ${
                activeTab === id
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                  : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'moba' && mobaContext?.active && (
            <div data-testid="settings-moba-panel" className="space-y-4">
              {/* Compact Match Stats & Actions */}
              <div className="bg-slate-900/80 border border-amber-400/35 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                    <Compass className="w-4 h-4" />
                    <span>{isEn ? '5v5 Match Info & Quick Actions' : 'Thông Tin Trận & Thao Tác Nhanh 5v5'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono font-bold">
                    <span className="rounded border border-amber-300/70 bg-amber-500/15 px-2 py-0.5 text-amber-200">
                      Lv.{mobaContext.level ?? 1}/16
                    </span>
                    <span className="rounded border border-yellow-400/60 bg-yellow-950/60 px-2 py-0.5 text-yellow-300">
                      {Math.floor(mobaContext.gold ?? 0).toLocaleString('en-US')} G
                    </span>
                    <span className="rounded border border-cyan-400/50 bg-[#081529] px-2 py-0.5 text-white">
                      K/D/A {mobaContext.kda ?? '0/0/0'}
                    </span>
                    <span className="rounded border border-emerald-400/45 bg-emerald-950/45 px-2 py-0.5 text-emerald-200">
                      {mobaContext.cs ?? 0} CS
                    </span>
                  </div>
                </div>

                {mobaContext.ccSummary && (
                  <div className="rounded-lg border border-amber-400/30 bg-amber-950/35 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                    ⚡ {mobaContext.ccSummary}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="moba-topbar-shop-btn"
                    onClick={() => {
                      onPlayClick?.();
                      mobaContext.onOpenShop();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/75 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-400 hover:text-stone-950 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Shop [P]' : 'Shop [P]'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="moba-topbar-recall-btn"
                    onClick={() => {
                      onPlayClick?.();
                      mobaContext.onRecall();
                      onClose();
                    }}
                    className="rounded-lg border border-cyan-400/65 bg-cyan-950/75 px-3 py-1.5 text-xs font-black text-cyan-200 hover:bg-cyan-500 hover:text-stone-950 cursor-pointer"
                  >
                    🌀 {isEn ? 'Recall [B]' : 'Biến Về [B]'}
                  </button>
                  <button
                    type="button"
                    data-testid="combat-guide-toggle-moba-btn"
                    onClick={() => {
                      onPlayClick?.();
                      mobaContext.onToggleGuide();
                      onClose();
                    }}
                    className="rounded-lg border border-amber-400/65 bg-amber-950/75 px-3 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-400 hover:text-stone-950 cursor-pointer"
                  >
                    📖 {isEn ? 'Guide' : 'Hướng Dẫn'}
                  </button>
                  <button
                    type="button"
                    data-testid="moba-topbar-scoreboard-btn"
                    onClick={() => {
                      onPlayClick?.();
                      mobaContext.onToggleScoreboard();
                      onClose();
                    }}
                    className="rounded-lg border border-slate-600 bg-slate-900/90 px-3 py-1.5 text-xs font-black text-slate-200 hover:border-amber-300 cursor-pointer"
                  >
                    📊 {isEn ? 'Scoreboard [Tab]' : 'Bảng Điểm [Tab]'}
                  </button>
                  <button
                    type="button"
                    data-testid="moba-topbar-music-btn"
                    aria-pressed={mobaContext.musicOn}
                    onClick={() => {
                      onPlayClick?.();
                      mobaContext.onToggleMusic();
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-black cursor-pointer ${
                      mobaContext.musicOn
                        ? 'border-emerald-400/70 bg-emerald-950/75 text-emerald-200 hover:border-amber-300'
                        : 'border-slate-600 bg-slate-900/90 text-slate-400 hover:border-amber-300'
                    }`}
                  >
                    {mobaContext.musicOn ? '🎵' : '🔇'}{' '}
                    {isEn
                      ? `Music ${mobaContext.musicOn ? 'On' : 'Off'}`
                      : `Nhạc ${mobaContext.musicOn ? 'Bật' : 'Tắt'}`}
                  </button>
                </div>
              </div>

              {/* Camera Zoom, Lock, Orbit & Angle Controls */}
              <div
                data-testid="moba-camera-controls-bar"
                className="bg-slate-900/80 border border-cyan-400/35 rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black uppercase tracking-wider text-cyan-300">
                    🎥 {isEn ? '5v5 Camera & Distance Controls' : 'Điều Khiển Góc Nhìn & Độ Xa Gần Camera'}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="moba-camera-lock-btn"
                      onClick={() => {
                        onPlayClick?.();
                        mobaContext.onCameraAction('toggle_lock');
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition-colors ${
                        mobaContext.cameraLocked
                          ? 'border-amber-400/75 bg-amber-500/20 text-amber-200 hover:bg-amber-400 hover:text-stone-950'
                          : 'border-cyan-400/80 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-400 hover:text-stone-950'
                      }`}
                    >
                      {mobaContext.cameraLocked
                        ? isEn
                          ? '🔒 Cam Locked [Y]'
                          : '🔒 Khóa Cam [Y]'
                        : isEn
                          ? '🎥 Free Cam [Y]'
                          : '🎥 Cam Tự Do [Y]'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-reset"
                      onClick={() => {
                        onPlayClick?.();
                        mobaContext.onCameraAction('reset');
                      }}
                      className="rounded-lg border border-emerald-400/60 bg-emerald-950/75 px-2.5 py-1 text-xs font-black text-emerald-200 hover:bg-emerald-500 hover:text-stone-950 cursor-pointer"
                    >
                      🎯 {isEn ? 'Center on Hero' : 'Về Tướng'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-follow-heading-btn"
                      onClick={() => {
                        onPlayClick?.();
                        const next = !settings.gameplay.mobaCameraFollowHeading;
                        updateSettings({ gameplay: { mobaCameraFollowHeading: next } });
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition-colors ${
                        settings.gameplay.mobaCameraFollowHeading
                          ? 'border-cyan-400/80 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-400 hover:text-stone-950'
                          : 'border-slate-600/80 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      🧭{' '}
                      {settings.gameplay.mobaCameraFollowHeading
                        ? isEn
                          ? 'Follow Camera: ON'
                          : 'Theo Camera: Bật'
                        : isEn
                          ? 'Follow Camera: OFF'
                          : 'Theo Camera: Tắt'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-auto-face-btn"
                      onClick={() => {
                        onPlayClick?.();
                        const next = !settings.gameplay.autoFaceEnemyInRange;
                        updateSettings({ gameplay: { autoFaceEnemyInRange: next } });
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-black cursor-pointer transition-colors ${
                        settings.gameplay.autoFaceEnemyInRange
                          ? 'border-amber-400/80 bg-amber-500/20 text-amber-100 hover:bg-amber-400 hover:text-stone-950'
                          : 'border-slate-600/80 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      🎯{' '}
                      {settings.gameplay.autoFaceEnemyInRange
                        ? isEn
                          ? 'Auto-Face: ON'
                          : 'Tự Xoay Địch: Bật'
                        : isEn
                          ? 'Auto-Face: OFF'
                          : 'Tự Xoay Địch: Tắt'}
                    </button>
                  </div>
                </div>

                {/* Zoom Slider + Near / Mid / Wide Presets */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200">
                      {isEn ? 'Camera Zoom Distance (Hero Close-Up -> Tactical Wide)' : 'Độ Xa Gần Camera Theo Tướng'}
                    </span>
                    <span className="font-mono font-black text-amber-300">
                      {Math.round(Math.max(9, Math.min(64, mobaContext.cameraZoomDist || 25)))}m
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[11px] font-black text-cyan-200">
                      {isEn ? 'Close' : 'Gần'}
                    </span>
                    <input
                      type="range"
                      min={9}
                      max={64}
                      step={1}
                      value={Math.round(Math.max(9, Math.min(64, mobaContext.cameraZoomDist || 25)))}
                      onChange={(e) => {
                        mobaContext.onCameraAction('set_zoom', Number(e.target.value));
                      }}
                      aria-label={isEn ? 'Camera zoom distance' : 'Độ xa gần camera'}
                      className="flex-1 h-2 accent-cyan-400 cursor-pointer"
                    />
                    <span className="text-[11px] font-black text-cyan-200">
                      {isEn ? 'Far' : 'Xa'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { d: 12, vi: 'Cận Cảnh (12m)', en: 'Close (12m)' },
                      { d: 25, vi: 'Tiêu Chuẩn (25m)', en: 'Standard (25m)' },
                      { d: 48, vi: 'Toàn Cảnh (48m)', en: 'Wide (48m)' },
                    ] as const).map((preset) => (
                      <button
                        key={preset.d}
                        type="button"
                        onClick={() => {
                          onPlayClick?.();
                          mobaContext.onCameraAction('set_zoom', preset.d);
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:border-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        {isEn ? preset.en : preset.vi}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Orbit / Tilt / Zoom Step Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      data-testid="moba-camera-rotate-left"
                      onClick={() => mobaContext.onCameraAction('rotate_left')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ◀ {isEn ? 'Yaw L' : 'Xoay Trái'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-rotate-right"
                      onClick={() => mobaContext.onCameraAction('rotate_right')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ▶ {isEn ? 'Yaw R' : 'Xoay Phải'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-tilt-up"
                      onClick={() => mobaContext.onCameraAction('tilt_up')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ▲ {isEn ? 'Lower Pitch' : 'Hạ Thấp'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-tilt-down"
                      onClick={() => mobaContext.onCameraAction('tilt_down')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ▼ {isEn ? 'Higher Pitch' : 'Góc Cao'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-zoom-in"
                      onClick={() => mobaContext.onCameraAction('zoom_in')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ⊕ {isEn ? 'Zoom In' : 'Gần Hơn'}
                    </button>
                    <button
                      type="button"
                      data-testid="moba-camera-zoom-out"
                      onClick={() => mobaContext.onCameraAction('zoom_out')}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-black text-slate-200 hover:border-cyan-300 cursor-pointer"
                    >
                      ⊖ {isEn ? 'Zoom Out' : 'Xa Hơn'}
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {isEn
                      ? 'Mouse wheel / pinch zoom · Right-drag orbit · [Y] Lock Hero'
                      : 'Cuộn chuột / Chụm 2 ngón zoom · Chuột phải xoay · [Y] Khóa tướng'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'P1', label: isEn ? 'Player 1 (P1)' : 'Người Chơi 1 (P1)' },
                      { id: 'P2', label: isEn ? 'Player 2 (2P Local)' : 'Người Chơi 2 (2P Local)' },
                      { id: 'SYSTEM', label: isEn ? 'System' : 'Hệ Thống' },
                    ] as const
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onPlayClick?.();
                        setCapturingAction(null);
                        setKeyGroup(id);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                        keyGroup === id
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick?.();
                    setCapturingAction(null);
                    resetGroupBindings(keyGroup);
                    setSwapNotice(
                      isEn
                        ? `Reset default keys for ${keyGroup}.`
                        : `Đã đặt lại phím mặc định cho nhóm ${keyGroup}.`
                    );
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {isEn ? `Reset Defaults (${keyGroup})` : `Khôi Phục Mặc Định (${keyGroup})`}
                  </span>
                </button>
              </div>

              {swapNotice && (
                <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-400/40 text-amber-200 text-xs">
                  {swapNotice}
                </div>
              )}

              {capturingAction && (
                <div className="px-4 py-3 rounded-xl bg-sky-500/15 border border-sky-400/60 text-sky-200 text-xs font-semibold flex items-center justify-between gap-2">
                  <span>
                    {isEn ? 'Waiting for key:' : 'Đang chờ gán phím mới cho:'}{' '}
                    <strong className="text-white">
                      {(() => {
                        const metaEntry = ACTION_META.find((m) => m.action === capturingAction);
                        return isEn ? metaEntry?.labelEn : metaEntry?.label;
                      })()}
                    </strong>{' '}
                    {isEn ? '— Press any key (ESC to cancel).' : '— Hãy bấm phím bất kỳ (nhấn ESC để hủy).'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingAction(null);
                      setKeyCaptureActive(false);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer shrink-0"
                  >
                    {isEn ? 'Cancel' : 'Hủy'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupActions.map((entry) => {
                  const isCapturing = capturingAction === entry.action;
                  const keyCode = settings.bindings[entry.action];
                  const rowLabel = isEn ? entry.labelEn : entry.label;
                  const rowDesc = isEn ? entry.descriptionEn : entry.description;
                  return (
                    <div
                      key={entry.action}
                      title={rowDesc ?? rowLabel}
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isCapturing
                          ? 'bg-sky-950/60 border-sky-400 animate-pulse'
                          : 'bg-slate-900/75 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0 flex flex-col">
                        <span className="text-xs text-slate-200 font-medium truncate">
                          {rowLabel}
                        </span>
                        {rowDesc && (
                          <span className="text-[10px] text-slate-400 truncate">
                            {rowDesc}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isCapturing && keyGroup === 'P1' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const res = bindKey(settings, entry.action, 'MouseLeft');
                                updateSettings({ bindings: res.settings.bindings });
                                onPlayClick?.();
                                setCapturingAction(null);
                                setKeyCaptureActive(false);
                              }}
                              title={isEn ? 'Bind Left Click' : 'Gán Chuột Trái'}
                              className="px-2 py-1 rounded-lg font-mono text-[10px] font-black border border-cyan-400/70 bg-cyan-950/90 text-cyan-200 hover:bg-cyan-400 hover:text-slate-950 cursor-pointer"
                            >
                              L-CLICK
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = bindKey(settings, entry.action, 'MouseRight');
                                updateSettings({ bindings: res.settings.bindings });
                                onPlayClick?.();
                                setCapturingAction(null);
                                setKeyCaptureActive(false);
                              }}
                              title={isEn ? 'Bind Right Click' : 'Gán Chuột Phải'}
                              className="px-2 py-1 rounded-lg font-mono text-[10px] font-black border border-amber-400/70 bg-amber-950/90 text-amber-200 hover:bg-amber-400 hover:text-slate-950 cursor-pointer"
                            >
                              R-CLICK
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onPlayClick?.();
                            setCapturingAction(isCapturing ? null : entry.action);
                          }}
                          className={`min-w-[84px] px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-colors shrink-0 whitespace-nowrap ${
                            isCapturing
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {isCapturing ? (isEn ? 'Press key...' : 'Bấm phím...') : formatKeyCode(keyCode)}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ audio: { muted: !settings.audio.muted } });
                    onPlayClick?.();
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap ${
                    settings.audio.muted
                      ? 'bg-red-500/20 border-red-400/60 text-red-200'
                      : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  }`}
                >
                  {settings.audio.muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                  <span>
                    {settings.audio.muted
                      ? isEn
                        ? 'All Audio Muted'
                        : 'Đang Tắt Tiếng Toàn Bộ'
                      : isEn
                        ? 'Audio Active'
                        : 'Âm Thanh Đang Bật'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ audio: { ...DEFAULT_SETTINGS.audio } });
                    onPlayClick?.();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset Audio' : 'Khôi Phục Âm Thanh'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {renderSlider(
                  isEn ? 'Master Volume' : 'Âm Lượng Tổng (Master)',
                  settings.audio.master,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.master * 100)}%`,
                  (v) => updateSettings({ audio: { master: v } })
                )}
                {renderSlider(
                  isEn ? 'Combat Effects (SFX & Haki)' : 'Hiệu Ứng Chiến Đấu (SFX & Haki)',
                  settings.audio.sfx,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.sfx * 100)}%`,
                  (v) => updateSettings({ audio: { sfx: v } })
                )}
                {renderSlider(
                  isEn ? 'Japanese skill calls' : 'Giọng hô chiêu tiếng Nhật',
                  settings.audio.voice, 0, 1, 0.05,
                  Math.round(settings.audio.voice*100)+'%',
                  (v)=>updateSettings({audio:{voice:v}})
                )}
                <div className="text-xs leading-relaxed text-slate-300">{isEn ? 'Japanese voices' : 'Giọng Nhật'} · AivisSpeech:Lux, AivisSpeech:TANAKA, AivisSpeech:kokuren_voice, AivisSpeech:まお, AivisSpeech:みちのくあいり, AivisSpeech:らせつん, AivisSpeech:ろてじん（長老ボイス）, AivisSpeech:六弦エレキ, AivisSpeech:凛音エル, AivisSpeech:澤原 玄二郎, AivisSpeech:阿井田 茂, VOICEVOX:九州そら, VOICEVOX:剣崎雌雄, VOICEVOX:玄野武宏, VOICEVOX:白上虎太郎, VOICEVOX:雀松朱司, VOICEVOX:離途, VOICEVOX:青山龍星, VOICEVOX:麒ヶ島宗麟, VOICEVOX:黒沢冴白</div>
                {renderSlider(
                  isEn ? 'Battle music & Gear 5 drums' : 'Nhạc chiến đấu và trống Gear 5',
                  settings.audio.music,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.music * 100)}%`,
                  (v) => updateSettings({ audio: { music: v } })
                )}
                {renderSlider(
                  isEn ? 'Interface Audio (UI)' : 'Âm Thanh Giao Diện (UI)',
                  settings.audio.ui,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.ui * 100)}%`,
                  (v) => updateSettings({ audio: { ui: v } })
                )}
              </div>
            </div>
          )}

          {activeTab === 'graphics' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-300 font-semibold">
                    {isEn ? 'Render Quality:' : 'Chất lượng dựng hình:'}
                  </span>
                  {(
                    [
                      { id: 'low', label: t('settings.qualLow') },
                      { id: 'medium', label: t('settings.qualMed') },
                      { id: 'high', label: t('settings.qualHigh') },
                      { id: 'ultra', label: t('settings.qualUltra') },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      data-testid={`settings-quality-${q.id}`}
                      onClick={() => {
                        onPlayClick?.();
                        updateSettings({ graphics: { quality: q.id as GraphicsQuality } });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase border cursor-pointer whitespace-nowrap ${
                        (settings.graphics.quality as string) === q.id
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick?.();
                    updateSettings({ graphics: { ...DEFAULT_SETTINGS.graphics } });
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset Graphics' : 'Khôi Phục Đồ Họa'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {renderSlider(
                  isEn ? 'Arena Brightness' : 'Độ Sáng Đấu Trường',
                  settings.graphics.brightness,
                  0.5,
                  1.3,
                  0.02,
                  settings.graphics.brightness.toFixed(2),
                  (v) => updateSettings({ graphics: { brightness: v } })
                )}
                {renderSlider(
                  isEn ? 'Haki Bloom Glow' : 'Độ Rực Haki (Bloom)',
                  settings.graphics.bloom,
                  0,
                  0.8,
                  0.02,
                  settings.graphics.bloom.toFixed(2),
                  (v) => updateSettings({ graphics: { bloom: v } })
                )}
                {renderSlider(
                  isEn ? 'Camera Shake' : 'Rung Chấn Camera',
                  settings.graphics.cameraShake,
                  0,
                  1.5,
                  0.05,
                  `${Math.round(settings.graphics.cameraShake * 100)}%`,
                  (v) => updateSettings({ graphics: { cameraShake: v } })
                )}
              </div>

              <div className="space-y-2">
                {renderToggle(
                  isEn ? 'Finisher Impact Flash (Impact Frame)' : 'Chớp Sáng Đòn Kết Liễu (Impact Frame)',
                  isEn
                    ? 'Triggers black-and-white negative impact frames on guard breaks and finishers.'
                    : 'Tạo hiệu ứng chớp đen-trắng/âm bản khi tung đòn phá giáp hoặc kết liễu.',
                  settings.graphics.screenFlashes,
                  (val) => updateSettings({ graphics: { screenFlashes: val } })
                )}
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200/90">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {isEn
                      ? 'Recommended to disable "Impact Frame" if you are sensitive to rapid flashing lights.'
                      : 'Khuyến nghị tắt "Chớp Sáng Đòn Kết Liễu" nếu bạn nhạy cảm với ánh sáng nhấp nháy nhanh.'}
                  </span>
                </div>
                {renderToggle(
                  isEn ? 'Show Live FPS' : 'Hiển Thị FPS Thực Tế',
                  isEn
                    ? 'Display frame rate counter (FPS) in the top corner during combat.'
                    : 'Hiện bộ đếm khung hình (FPS) ở góc trên màn hình chiến đấu.',
                  settings.graphics.showFps,
                  (val) => updateSettings({ graphics: { showFps: val } })
                )}
              </div>
            </div>
          )}

          {activeTab === 'gameplay' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onPlayClick?.();
                    updateSettings({ gameplay: { ...DEFAULT_SETTINGS.gameplay } });
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset Gameplay' : 'Khôi Phục Lối Chơi'}</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {renderToggle(
                  isEn
                    ? '5v5 Camera Follow Movement (Gentle)'
                    : 'Theo Camera 5v5 (Xoay Nhẹ Theo Hướng Đi)',
                  isEn
                    ? 'ON: Camera glides smoothly behind your hero movement with moderate gentle rotation. OFF: Keep camera angle fixed without auto-following.'
                    : 'Bật: Camera xoay nhẹ nhàng, vừa phải theo hướng nhân vật di chuyển để dễ nhìn. Tắt: Giữ góc camera cố định, không tự xoay theo.',
                  settings.gameplay.mobaCameraFollowHeading,
                  (val) => updateSettings({ gameplay: { mobaCameraFollowHeading: val } })
                )}
                {renderToggle(
                  isEn
                    ? 'Auto-Face Enemy in Attack Range'
                    : 'Tự Xoay Hướng Về Tướng Địch Trong Tầm Đánh',
                  isEn
                    ? 'ON: Automatically turn your hero toward the nearest enemy hero (or target) within attack range when attacking/casting skills. OFF: Keep manual movement facing.'
                    : 'Bật: Khi bấm đánh thường hoặc tung chiêu trong tầm đánh, tướng tự xoay mặt về phía tướng địch gần nhất. Tắt: Giữ nguyên hướng di chuyển/ngắm thủ công.',
                  settings.gameplay.autoFaceEnemyInRange,
                  (val) => updateSettings({ gameplay: { autoFaceEnemyInRange: val } })
                )}
                {renderToggle(
                  isEn ? 'Floating Damage Numbers' : 'Hiện Số Sát Thương Nổi',
                  isEn
                    ? 'Display hit damage, critical hits, and combat alerts above fighters.'
                    : 'Hiển thị sát thương đòn đánh, chí mạng và chữ cảnh báo trên đầu nhân vật.',
                  settings.gameplay.damageNumbers,
                  (val) => updateSettings({ gameplay: { damageNumbers: val } })
                )}
                {renderToggle(
                  isEn ? 'Ultimate Sakuga Cutscenes' : 'Cắt Cảnh Sakuga Chiêu Cuối',
                  isEn
                    ? fillKeys('Play full-screen anime cutscene animations when activating Ultimate [{ult}].', true)
                    : fillKeys('Phát hoạt ảnh anime cắt cảnh toàn màn hình khi kích hoạt Ultimate [{ult}].', false),
                  settings.gameplay.sakugaCutscenes,
                  (val) => updateSettings({ gameplay: { sakugaCutscenes: val } })
                )}
                {renderToggle(
                  isEn ? 'Observation Haki Ultimate Dodge (QTE)' : 'Haki Quan Sát Né Chiêu Cuối (QTE)',
                  isEn
                    ? 'When an opponent activates Ultimate and you have >= 1.5 Rage, trigger a dodge QTE instead of taking direct damage.'
                    : 'Khi đối thủ dùng chiêu cuối và bạn có >= 1.5 nộ, kích hoạt QTE né đòn thay vì chịu trực tiếp.',
                  settings.gameplay.kenbunshokuPrompt,
                  (val) => updateSettings({ gameplay: { kenbunshokuPrompt: val } })
                )}
                {renderToggle(
                  isEn ? 'Skill Dock Captions' : 'Hiện Tên Tuyệt Kỹ Dưới Thanh Chiêu',
                  isEn
                    ? 'Display compact skill names below each skill icon during battle.'
                    : 'Hiển thị tên chiêu thức rút gọn phía dưới từng ô kỹ năng khi đang chiến đấu.',
                  settings.gameplay.skillDockCaptions,
                  (val) => updateSettings({ gameplay: { skillDockCaptions: val } })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-slate-800 bg-slate-950/75 flex flex-wrap items-center justify-between gap-2.5 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {isSignedInAccount && profile && (
              <>
                <span
                  data-testid="settings-signed-in-badge"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-400/40 text-xs font-bold text-amber-200 max-w-[220px]"
                >
                  <span aria-hidden="true">👤</span>
                  <span className="truncate">{profile.username}</span>
                </span>
                <button
                  type="button"
                  data-testid="settings-logout-btn"
                  disabled={logoutBusy}
                  onClick={() => void handleSettingsLogout()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-rose-400/50 bg-rose-500/15 hover:bg-rose-500 text-xs font-bold text-rose-200 hover:text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>{logoutBusy ? '...' : isEn ? 'Log Out' : 'Đăng Xuất'}</span>
                </button>
              </>
            )}
            <span className={isSignedInAccount ? 'hidden md:inline text-slate-400' : ''}>
              {isEn
                ? 'Changes take effect immediately without restarting the match'
                : 'Thay đổi được áp dụng tức thì không cần khởi động lại trận'}
            </span>
            <a href={siteFeedback(isEn ? 'en' : 'vi')} target="_blank" rel="noopener" className="font-bold text-amber-300 underline underline-offset-4 hover:text-amber-200">
              {isEn ? 'Send feedback' : 'Góp ý cho game'}
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              onPlayClick?.();
              setCapturingAction(null);
              setKeyCaptureActive(false);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer shrink-0"
          >
            {t('settings.done')}
          </button>
        </div>
      </div>
    </div>
  );
};
