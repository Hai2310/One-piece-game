import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  Bone,
  Camera,
  ChevronDown,
  ChevronUp,
  Grid3x3,
  Loader2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  TriangleAlert,
} from 'lucide-react';
import {
  ANIMATION_CATALOG,
  type AnimationId,
  type CameraPreset,
  type LightingPreset,
  LuffyViewerController,
  type ViewerTelemetry,
} from './luffyScene.ts';

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2] as const;

const LIGHTING_OPTIONS: { id: LightingPreset; label: string; icon: React.ReactNode }[] = [
  { id: 'studio', label: 'Studio', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'sunset', label: 'Hoàng hôn', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'night', label: 'Đêm', icon: <Moon className="w-3.5 h-3.5" /> },
];

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: 'Góc 3/4' },
  { id: 'front', label: 'Chính diện' },
  { id: 'face', label: 'Cận mặt' },
  { id: 'back', label: 'Sau lưng' },
  { id: 'reset', label: 'Đặt lại' },
];

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

export default function LuffyViewerApp() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LuffyViewerController | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  const [activeAnim, setActiveAnim] = useState<AnimationId>('standing');
  const [loadedClips, setLoadedClips] = useState<AnimationId[]>([]);
  const [failedClips, setFailedClips] = useState<AnimationId[]>([]);
  const [telemetry, setTelemetry] = useState<ViewerTelemetry>({
    fps: 60,
    currentTime: 0,
    duration: 0,
    activeAnimation: 'standing',
    loadedClips: [],
    failedClips: [],
    stats: { meshes: 0, vertices: 0, triangles: 0, bones: 0 },
  });

  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [autoRotate, setAutoRotate] = useState(false);
  const [lockRootXZ, setLockRootXZ] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showGrid, setShowGrid] = useState(false);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const ctrl = new LuffyViewerController({
      container,
      onReady: () => setIsReady(true),
      onError: (msg) => setErrorMessage(msg),
      onTelemetry: (next) => {
        setTelemetry(next);
        setActiveAnim(next.activeAnimation);
        setLoadedClips(next.loadedClips);
        setFailedClips(next.failedClips);
      },
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPaused((prev) => {
          const next = !prev;
          controllerRef.current?.setPaused(next);
          return next;
        });
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const entry = ANIMATION_CATALOG[idx];
        if (entry) {
          setActiveAnim(entry.id);
          void controllerRef.current?.selectAnimation(entry.id);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'r') {
        controllerRef.current?.setCameraPreset('reset');
      } else if (lower === 'w') {
        setWireframe((prev) => {
          const next = !prev;
          controllerRef.current?.setWireframe(next);
          return next;
        });
      } else if (lower === 'b') {
        setShowSkeleton((prev) => {
          const next = !prev;
          controllerRef.current?.setShowSkeleton(next);
          return next;
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectAnimation = (id: AnimationId) => {
    setActiveAnim(id);
    void controllerRef.current?.selectAnimation(id);
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      controllerRef.current?.setPaused(next);
      return next;
    });
  };

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    controllerRef.current?.setSpeed(nextSpeed);
  };

  const handleLightingChange = (preset: LightingPreset) => {
    setLighting(preset);
    controllerRef.current?.setLightingPreset(preset);
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    controllerRef.current?.setCameraPreset(preset);
  };

  const toggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      controllerRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const toggleLockRootXZ = () => {
    setLockRootXZ((prev) => {
      const next = !prev;
      controllerRef.current?.setLockRootXZ(next);
      return next;
    });
  };

  const toggleWireframe = () => {
    setWireframe((prev) => {
      const next = !prev;
      controllerRef.current?.setWireframe(next);
      return next;
    });
  };

  const toggleSkeleton = () => {
    setShowSkeleton((prev) => {
      const next = !prev;
      controllerRef.current?.setShowSkeleton(next);
      return next;
    });
  };

  const toggleGrid = () => {
    setShowGrid((prev) => {
      const next = !prev;
      controllerRef.current?.setShowGrid(next);
      return next;
    });
  };

  const progressRatio = telemetry.duration > 0 ? telemetry.currentTime / telemetry.duration : 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#090d16] text-stone-100">
      {/* Three.js Canvas Mount */}
      <div ref={viewportRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Title & Live Model Stats */}
      <header className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col gap-2 max-w-[calc(100vw-2rem)]">
        <div className="pointer-events-auto inline-flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-slate-950/75 px-4 py-2.5 backdrop-blur-xl shadow-2xl">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-red-500/90 to-amber-500/90 text-slate-950 shadow-lg shadow-amber-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-amber-50">
              Monkey D. Luffy — 3D Demo
            </h1>
            <p className="text-[11px] text-slate-400">
              Kéo chuột để xoay • Cuộn để thu phóng • Chuột phải để di chuyển
            </p>
          </div>
        </div>

        {isReady && (
          <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md font-mono-tech">
            <span>
              <strong className="text-amber-400">{formatNumber(telemetry.stats.triangles)}</strong> tris
            </span>
            <span className="text-slate-600">•</span>
            <span>
              <strong className="text-sky-400">{formatNumber(telemetry.stats.vertices)}</strong> verts
            </span>
            <span className="text-slate-600">•</span>
            <span>
              <strong className="text-emerald-400">{telemetry.stats.bones}</strong> bones
            </span>
            <span className="text-slate-600">•</span>
            <span>
              <strong className="text-stone-100">{telemetry.fps}</strong> FPS
            </span>
          </div>
        )}
      </header>

      {/* Top-Right Collapsible Inspector Panel */}
      <aside className="fixed top-4 right-4 z-20 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-slate-950/75 backdrop-blur-xl shadow-2xl">
        <button
          type="button"
          onClick={() => setInspectorOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            Thiết lập & Camera
          </span>
          {inspectorOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {inspectorOpen && (
          <div className="border-t border-white/10 px-4 py-3.5 space-y-4 text-xs">
            {/* Lighting Presets */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Ánh sáng
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {LIGHTING_OPTIONS.map((opt) => {
                  const active = lighting === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleLightingChange(opt.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-amber-400/60 bg-amber-500/20 text-amber-200 shadow-sm'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Camera Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5" /> Góc nhìn
                </span>
                <span className="font-mono-tech text-[10px] text-slate-500">[R] Đặt lại</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleCameraPreset(cam.id)}
                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-200 transition-all cursor-pointer"
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Display Toggles */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Hiển thị
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <ToggleChip
                  active={autoRotate}
                  onClick={toggleAutoRotate}
                  icon={<RotateCw className="w-3.5 h-3.5" />}
                  label="Tự xoay"
                />
                <ToggleChip
                  active={lockRootXZ}
                  onClick={toggleLockRootXZ}
                  icon={<Anchor className="w-3.5 h-3.5" />}
                  label="Khóa tại chỗ"
                />
                <ToggleChip
                  active={wireframe}
                  onClick={toggleWireframe}
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  label="Wireframe (W)"
                />
                <ToggleChip
                  active={showSkeleton}
                  onClick={toggleSkeleton}
                  icon={<Bone className="w-3.5 h-3.5" />}
                  label="Xương (B)"
                />
                <ToggleChip
                  active={showGrid}
                  onClick={toggleGrid}
                  icon={<Grid3x3 className="w-3.5 h-3.5" />}
                  label="Lưới sàn"
                />
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Bottom-Center Animation & Playback Dock */}
      <section className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(940px,calc(100vw-1.5rem))] rounded-2xl border border-white/10 bg-slate-950/80 p-3 backdrop-blur-xl shadow-2xl">
        {/* 9 Animation Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 pb-3 border-b border-white/10">
          {ANIMATION_CATALOG.map((anim) => {
            const isActive = activeAnim === anim.id;
            const isLoaded = loadedClips.includes(anim.id);
            const isFailed = failedClips.includes(anim.id);

            return (
              <button
                key={anim.id}
                type="button"
                onClick={() => handleSelectAnimation(anim.id)}
                disabled={isFailed}
                className={`group relative flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'border-amber-400 bg-gradient-to-r from-amber-500/25 to-red-500/25 text-amber-200 shadow-lg shadow-amber-500/15'
                    : isFailed
                      ? 'border-red-500/30 bg-red-950/30 text-red-300/60 cursor-not-allowed'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span
                  className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-mono-tech ${
                    isActive
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-white/10 text-slate-400 group-hover:text-slate-200'
                  }`}
                >
                  {anim.shortcut}
                </span>
                <span>{anim.label}</span>
                {!isLoaded && !isFailed && (
                  <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Playback Controls */}
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleTogglePause}
            aria-label={isPaused ? 'Phát tiếp' : 'Tạm dừng'}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 transition-colors cursor-pointer"
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <div className="flex flex-1 items-center gap-2.5 min-w-[180px]">
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={progressRatio}
              onChange={(e) => controllerRef.current?.seekNormalized(Number(e.target.value))}
              className="luffy-scrubber w-full"
              aria-label="Thanh thời gian animation"
            />
            <span className="shrink-0 text-[11px] font-mono-tech text-slate-300 tabular-nums">
              {telemetry.currentTime.toFixed(2)}s / {telemetry.duration.toFixed(2)}s
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-0.5">
            {SPEED_OPTIONS.map((opt) => {
              const active = speed === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSpeedChange(opt)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-mono-tech transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt}x
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Initial Loading Overlay */}
      {!isReady && !errorMessage && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#090d16]/90 backdrop-blur-md">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-400/20 bg-slate-900/80 px-8 py-6 shadow-2xl">
            <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
            <div className="text-sm font-semibold text-amber-100">
              Đang tải mô hình Monkey D. Luffy 3D...
            </div>
            <div className="text-xs text-slate-400">
              Đang nạp lưới nhân vật, texture &amp; hệ thống xương
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md">
          <div className="max-w-md rounded-2xl border border-red-500/40 bg-red-950/50 p-6 text-center shadow-2xl">
            <TriangleAlert className="mx-auto mb-3 h-9 w-9 text-red-400" />
            <h2 className="text-base font-bold text-red-100">Lỗi tải mô hình 3D</h2>
            <p className="mt-1.5 text-xs text-red-200/80">{errorMessage}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleChip({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
        active
          ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}
