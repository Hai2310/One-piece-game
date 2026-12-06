import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Gamepad2,
  Keyboard,
  Monitor,
  RotateCcw,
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
} from '../game/GameSettings';
import { useI18n } from '../i18n';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onPlayClick?: () => void;
}

type SettingsTab = 'controls' | 'audio' | 'graphics' | 'gameplay';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  onPlayClick,
}) => {
  const settings = useGameSettings();
  const { lang, setLang, isEn, t } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTab>('controls');
  const [keyGroup, setKeyGroup] = useState<InputGroup>('P1');
  const [capturingAction, setCapturingAction] = useState<InputAction | null>(null);
  const [swapNotice, setSwapNotice] = useState<string | null>(null);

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
          `Đã gán [${formatKeyCode(e.code)}] và đổi chéo phím cũ sang "${res.swappedWith.label}".`
        );
      } else {
        setSwapNotice(`Đã gán phím [${formatKeyCode(e.code)}] thành công.`);
      }
      setCapturingAction(null);
      setKeyCaptureActive(false);
    };

    window.addEventListener('keydown', handleCaptureKeyDown, true);
    return () => window.removeEventListener('keydown', handleCaptureKeyDown, true);
  }, [open, capturingAction, settings, onPlayClick]);

  if (!open) return null;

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
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('settings.title')}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0a0f1d] border border-amber-500/35 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950">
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
              aria-label="Close settings"
              className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Tabs */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-slate-800/80 flex flex-wrap gap-2 bg-slate-950/50">
          {(
            [
              { id: 'controls', label: t('settings.tabControls'), Icon: Keyboard },
              { id: 'audio', label: t('settings.tabAudio'), Icon: Volume2 },
              { id: 'graphics', label: t('settings.tabGraphics'), Icon: Monitor },
              { id: 'gameplay', label: t('settings.tabGameplay'), Icon: Gamepad2 },
            ] as const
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
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {activeTab === 'controls' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      { id: 'P1', label: 'Người Chơi 1 (P1)' },
                      { id: 'P2', label: 'Người Chơi 2 (2P Local)' },
                      { id: 'SYSTEM', label: 'Hệ Thống' },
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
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
                    setSwapNotice(`Đã đặt lại phím mặc định cho nhóm ${keyGroup}.`);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi Phục Mặc Định ({keyGroup})</span>
                </button>
              </div>

              {swapNotice && (
                <div className="px-3.5 py-2 rounded-lg bg-amber-500/10 border border-amber-400/40 text-amber-200 text-xs">
                  {swapNotice}
                </div>
              )}

              {capturingAction && (
                <div className="px-4 py-3 rounded-xl bg-sky-500/15 border border-sky-400/60 text-sky-200 text-xs font-semibold flex items-center justify-between">
                  <span>
                    Đang chờ gán phím mới cho:{' '}
                    <strong className="text-white">
                      {ACTION_META.find((m) => m.action === capturingAction)?.label}
                    </strong>{' '}
                    — Hãy bấm phím bất kỳ (nhấn ESC để hủy).
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCapturingAction(null);
                      setKeyCaptureActive(false);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-600 cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {groupActions.map((entry) => {
                  const isCapturing = capturingAction === entry.action;
                  const keyCode = settings.bindings[entry.action];
                  return (
                    <div
                      key={entry.action}
                      className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                        isCapturing
                          ? 'bg-sky-950/60 border-sky-400 animate-pulse'
                          : 'bg-slate-900/75 border-slate-800'
                      }`}
                    >
                      <span className="text-xs text-slate-200 font-medium truncate">
                        {entry.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onPlayClick?.();
                          setCapturingAction(isCapturing ? null : entry.action);
                        }}
                        className={`min-w-[84px] px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer transition-colors shrink-0 ${
                          isCapturing
                            ? 'bg-sky-500 text-slate-950 border-sky-300'
                            : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {isCapturing ? 'Bấm phím...' : formatKeyCode(keyCode)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ audio: { muted: !settings.audio.muted } });
                    onPlayClick?.();
                  }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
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
                  <span>{settings.audio.muted ? 'Đang Tắt Tiếng Toàn Bộ' : 'Âm Thanh Đang Bật'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateSettings({ audio: { ...DEFAULT_SETTINGS.audio } });
                    onPlayClick?.();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi Phục Âm Thanh</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {renderSlider(
                  'Âm Lượng Tổng (Master)',
                  settings.audio.master,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.master * 100)}%`,
                  (v) => updateSettings({ audio: { master: v } })
                )}
                {renderSlider(
                  'Hiệu Ứng Chiến Đấu (SFX & Haki)',
                  settings.audio.sfx,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.sfx * 100)}%`,
                  (v) => updateSettings({ audio: { sfx: v } })
                )}
                {renderSlider(
                  'Nhạc Trống Gear 5 & Nhịp Tim',
                  settings.audio.music,
                  0,
                  1,
                  0.05,
                  `${Math.round(settings.audio.music * 100)}%`,
                  (v) => updateSettings({ audio: { music: v } })
                )}
                {renderSlider(
                  'Âm Thanh Giao Diện (UI)',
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
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300 font-semibold">Chất lượng dựng hình:</span>
                  {(
                    [
                      { id: 'high', label: 'Cao (Anime VFX)' },
                      { id: 'medium', label: 'Trung Bình' },
                      { id: 'low', label: 'Thấp (Mượt)' },
                    ] as const
                  ).map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        onPlayClick?.();
                        updateSettings({ graphics: { quality: q.id } });
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase border cursor-pointer ${
                        settings.graphics.quality === q.id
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi Phục Đồ Họa</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {renderSlider(
                  'Độ Sáng Đấu Trường',
                  settings.graphics.brightness,
                  0.5,
                  1.3,
                  0.02,
                  settings.graphics.brightness.toFixed(2),
                  (v) => updateSettings({ graphics: { brightness: v } })
                )}
                {renderSlider(
                  'Độ Rực Haki (Bloom)',
                  settings.graphics.bloom,
                  0,
                  0.8,
                  0.02,
                  settings.graphics.bloom.toFixed(2),
                  (v) => updateSettings({ graphics: { bloom: v } })
                )}
                {renderSlider(
                  'Rung Chấn Camera',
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
                  'Chớp Sáng Đòn Kết Liễu (Impact Frame)',
                  'Tạo hiệu ứng chớp đen-trắng/âm bản khi tung đòn phá giáp hoặc kết liễu.',
                  settings.graphics.screenFlashes,
                  (val) => updateSettings({ graphics: { screenFlashes: val } })
                )}
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200/90">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    Khuyến nghị tắt "Chớp Sáng Đòn Kết Liễu" nếu bạn nhạy cảm với ánh sáng nhấp nháy nhanh.
                  </span>
                </div>
                {renderToggle(
                  'Hiển Thị FPS Thực Tế',
                  'Hiện bộ đếm khung hình (FPS) ở góc trên màn hình chiến đấu.',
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Khôi Phục Lối Chơi</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {renderToggle(
                  'Hiện Số Sát Thương Nổi',
                  'Hiển thị sát thương đòn đánh, chí mạng và chữ cảnh báo trên đầu nhân vật.',
                  settings.gameplay.damageNumbers,
                  (val) => updateSettings({ gameplay: { damageNumbers: val } })
                )}
                {renderToggle(
                  'Cắt Cảnh Sakuga Chiêu Cuối',
                  'Phát hoạt ảnh anime cắt cảnh toàn màn hình khi kích hoạt Ultimate [O].',
                  settings.gameplay.sakugaCutscenes,
                  (val) => updateSettings({ gameplay: { sakugaCutscenes: val } })
                )}
                {renderToggle(
                  'Haki Quan Sát Né Chiêu Cuối (QTE)',
                  'Khi đối thủ dùng chiêu cuối và bạn có >= 1.5 nộ, kích hoạt QTE né đòn thay vì chịu trực tiếp.',
                  settings.gameplay.kenbunshokuPrompt,
                  (val) => updateSettings({ gameplay: { kenbunshokuPrompt: val } })
                )}
                {renderToggle(
                  'Hiện Tên Tuyệt Kỹ Dưới Thanh Chiêu',
                  'Hiển thị tên chiêu thức rút gọn phía dưới từng ô kỹ năng khi đang chiến đấu.',
                  settings.gameplay.skillDockCaptions,
                  (val) => updateSettings({ gameplay: { skillDockCaptions: val } })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/75 flex items-center justify-between text-[11px] text-slate-400">
          <span>
            {isEn
              ? 'Changes take effect immediately without restarting the match'
              : 'Thay đổi được áp dụng tức thì không cần khởi động lại trận'}
          </span>
          <button
            type="button"
            onClick={() => {
              onPlayClick?.();
              setCapturingAction(null);
              setKeyCaptureActive(false);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
          >
            {t('settings.done')}
          </button>
        </div>
      </div>
    </div>
  );
};
