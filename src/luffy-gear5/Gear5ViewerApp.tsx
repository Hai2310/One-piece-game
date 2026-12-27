import React, { useEffect, useRef, useState } from 'react';
import {
  Bone,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Smile,
  Sparkles,
  Sun,
  Sunrise,
  Swords,
  TriangleAlert,
  Wand2,
} from 'lucide-react';
import { GEAR5_ACTIONS, type Gear5ActionId } from './gear5CombatAnimator.ts';
import { GEAR5_EXPRESSIONS, type Gear5ExpressionPreset } from './gear5FaceRig.ts';
import {
  type Gear5CameraPreset,
  type Gear5Mood,
  Gear5ShowcaseController,
  type Gear5Stats,
  type LoadProgressInfo,
} from './gear5Scene.ts';

const MOODS: { id: Gear5Mood; label: string; icon: React.ReactNode }[] = [
  { id: 'moonlight', label: 'Ánh Trăng', icon: <Moon className="w-3.5 h-3.5" /> },
  { id: 'dawn', label: 'Bình Minh', icon: <Sunrise className="w-3.5 h-3.5" /> },
  { id: 'studio', label: 'Gallery', icon: <Sun className="w-3.5 h-3.5" /> },
];

const CAMERAS: { id: Gear5CameraPreset; label: string }[] = [
  { id: 'hero', label: '3/4 Chuẩn' },
  { id: 'front', label: 'Chính diện' },
  { id: 'face', label: 'Cận mặt' },
  { id: 'low', label: 'Góc chiến đấu' },
  { id: 'back', label: 'Mặt sau' },
];

const SPEEDS = [0.5, 1, 1.5] as const;

function formatCompact(n: number): string {
  return n.toLocaleString('en-US');
}

export default function Gear5ViewerApp() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<Gear5ShowcaseController | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadProgressInfo>({
    loadedBytes: 0,
    totalBytes: 60100000,
    percent: 0,
  });
  const [stats, setStats] = useState<Gear5Stats>({
    meshes: 0,
    vertices: 0,
    triangles: 0,
    bones: 0,
    fps: 60,
  });

  const [mood, setMood] = useState<Gear5Mood>('moonlight');
  const [expression, setExpression] = useState<Gear5ExpressionPreset>('auto');
  const [action, setAction] = useState<Gear5ActionId>('combo');
  const [speed, setSpeed] = useState<number>(1);
  const [paused, setPaused] = useState(false);
  const [activeCam, setActiveCam] = useState<Gear5CameraPreset>('hero');
  const [autoRotate, setAutoRotate] = useState(false);
  const [nikaEffects, setNikaEffects] = useState(true);
  const [bloom, setBloom] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [clayMode, setClayMode] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [hideUi, setHideUi] = useState(false);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const ctrl = new Gear5ShowcaseController({
      container,
      onProgress: (p) => setProgress(p),
      onReady: (initialStats) => {
        setStats(initialStats);
        setIsReady(true);
      },
      onStats: (next) => setStats(next),
      onError: (msg) => setErrorMsg(msg),
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          controllerRef.current?.setActionPaused(next);
          return next;
        });
        return;
      }

      if (e.key >= '1' && e.key <= '8') {
        const entry = GEAR5_ACTIONS[Number(e.key) - 1];
        if (entry) {
          setAction(entry.id);
          controllerRef.current?.setAction(entry.id);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'r') {
        setActiveCam('hero');
        controllerRef.current?.setCameraPreset('reset');
      } else if (lower === 'h') {
        setHideUi((v) => !v);
      } else if (lower === 'a') {
        setAutoRotate((prev) => {
          const next = !prev;
          controllerRef.current?.setAutoRotate(next);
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

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleMood = (next: Gear5Mood) => {
    setMood(next);
    controllerRef.current?.setMood(next);
  };

  const handleExpression = (next: Gear5ExpressionPreset) => {
    setExpression(next);
    controllerRef.current?.setExpressionPreset(next);
  };

  const handleAction = (next: Gear5ActionId) => {
    setAction(next);
    controllerRef.current?.setAction(next);
    if (paused) {
      setPaused(false);
      controllerRef.current?.setActionPaused(false);
    }
  };

  const handleSpeed = (next: number) => {
    setSpeed(next);
    controllerRef.current?.setActionSpeed(next);
  };

  const togglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      controllerRef.current?.setActionPaused(next);
      return next;
    });
  };

  const handleCamera = (cam: Gear5CameraPreset) => {
    setActiveCam(cam === 'reset' ? 'hero' : cam);
    controllerRef.current?.setCameraPreset(cam);
  };

  const toggleAutoRotate = () => {
    setAutoRotate((prev) => {
      const next = !prev;
      controllerRef.current?.setAutoRotate(next);
      return next;
    });
  };

  const toggleNikaEffects = () => {
    setNikaEffects((prev) => {
      const next = !prev;
      controllerRef.current?.setNikaEffects(next);
      return next;
    });
  };

  const toggleBloom = () => {
    setBloom((prev) => {
      const next = !prev;
      controllerRef.current?.setBloomEnabled(next);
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

  const toggleClay = () => {
    setClayMode((prev) => {
      const next = !prev;
      controllerRef.current?.setClayMode(next);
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

  const loadedMb = (progress.loadedBytes / (1024 * 1024)).toFixed(1);
  const totalMb = (progress.totalBytes / (1024 * 1024)).toFixed(1);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070913] text-stone-100">
      {/* 3D Viewport */}
      <div ref={viewportRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {!hideUi && (
        <>
          {/* Top-Left Editorial Title */}
          <header className="pointer-events-none fixed top-5 left-5 sm:top-6 sm:left-7 z-20 max-w-md">
            <h1 className="font-display-nika text-xl sm:text-2xl font-bold tracking-wide text-stone-50 drop-shadow-[0_2px_14px_rgba(0,0,0,0.75)]">
              Monkey D. Luffy
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-amber-200/90 drop-shadow">
              Gear 5 — Combat Rig Showcase
            </p>
            {isReady && (
              <p className="mt-2 font-mono-tech text-[11px] text-slate-300/85 drop-shadow">
                {formatCompact(stats.triangles)} tris • {stats.bones} bones •{' '}
                <span className="text-amber-300">{stats.fps} FPS</span>
              </p>
            )}
          </header>

          {/* Top-Right Compact Scene & Visual Controls */}
          <aside className="fixed top-5 right-5 sm:top-6 sm:right-6 z-20 flex flex-col items-end gap-2 max-w-[calc(100vw-2.5rem)]">
            <div className="inline-flex items-center gap-1 rounded-2xl border border-white/12 bg-slate-950/65 p-1 backdrop-blur-xl shadow-xl">
              {MOODS.map((m) => {
                const active = mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleMood(m.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-amber-400/90 text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Facial Expression Switcher */}
            <div className="inline-flex flex-wrap items-center justify-end gap-1 rounded-2xl border border-white/12 bg-slate-950/65 p-1 backdrop-blur-xl shadow-xl">
              <span className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-amber-200/85">
                <Smile className="w-3.5 h-3.5" />
                Biểu cảm
              </span>
              {GEAR5_EXPRESSIONS.map((exp) => {
                const active = expression === exp.id;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => handleExpression(exp.id)}
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-violet-300/90 text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {exp.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-end gap-1.5">
              <PillToggle
                active={autoRotate}
                onClick={toggleAutoRotate}
                icon={<RotateCw className="w-3.5 h-3.5" />}
                label="Tự xoay (A)"
              />
              <PillToggle
                active={nikaEffects}
                onClick={toggleNikaEffects}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                label="Hiệu ứng Haki"
              />
              <PillToggle
                active={bloom}
                onClick={toggleBloom}
                icon={<Wand2 className="w-3.5 h-3.5" />}
                label="Hào quang"
              />
              <PillToggle
                active={showSkeleton}
                onClick={toggleSkeleton}
                icon={<Bone className="w-3.5 h-3.5" />}
                label="Xương (B)"
              />
              <PillToggle active={clayMode} onClick={toggleClay} label="Tượng thô" />
              <PillToggle active={wireframe} onClick={toggleWireframe} label="Wireframe" />
              <button
                type="button"
                onClick={() => setHideUi(true)}
                title="Ẩn giao diện (H)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-slate-950/65 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white backdrop-blur-xl transition-colors cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Ẩn UI</span>
              </button>
            </div>
          </aside>

          {/* Bottom-Center Combat Moveset & Camera Dock */}
          <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[calc(100vw-1.5rem)]">
            {/* Combat Moveset Row */}
            <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-amber-300/25 bg-slate-950/80 p-1.5 backdrop-blur-xl shadow-2xl">
              <span className="hidden md:inline-flex items-center gap-1 px-2 text-[11px] font-medium text-amber-200/90">
                <Swords className="w-3.5 h-3.5" />
                Chiêu thức
              </span>
              {GEAR5_ACTIONS.map((item) => {
                const active = action === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAction(item.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-amber-300 to-violet-300 text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono-tech text-[10px] ${
                        active ? 'text-slate-900 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {item.shortcut}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <span className="mx-0.5 hidden sm:block h-4 w-px bg-white/15" />

              <button
                type="button"
                onClick={togglePause}
                title="Phát / Tạm dừng (Space)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-amber-200 hover:bg-white/15 transition-colors cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>

              <div className="inline-flex items-center rounded-xl border border-white/10 bg-white/5 p-0.5">
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleSpeed(sp)}
                    className={`rounded-lg px-1.5 py-0.5 font-mono-tech text-[10px] transition-colors cursor-pointer ${
                      speed === sp
                        ? 'bg-amber-300 text-slate-950 font-bold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            {/* Camera Presets Row */}
            <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-white/12 bg-slate-950/70 p-1 backdrop-blur-xl shadow-xl">
              <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[11px] font-medium text-slate-400">
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                Góc nhìn
              </span>
              {CAMERAS.map((cam) => {
                const active = activeCam === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleCamera(cam.id)}
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-white/15 text-amber-200 border border-amber-300/40'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                    }`}
                  >
                    {cam.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => handleCamera('reset')}
                title="Đặt lại góc nhìn (R)"
                className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">Đặt lại</span>
              </button>
            </div>
          </nav>
        </>
      )}

      {hideUi && (
        <button
          type="button"
          onClick={() => setHideUi(false)}
          className="fixed bottom-5 right-5 z-20 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/65 px-3 py-2 text-xs font-medium text-stone-200 hover:bg-slate-900/90 backdrop-blur-xl shadow-lg transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-amber-300" />
          <span>Hiện điều khiển (H)</span>
        </button>
      )}

      {!isReady && !errorMsg && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070913]/92 backdrop-blur-md">
          <div className="w-[min(360px,calc(100vw-2rem))] rounded-2xl border border-amber-400/20 bg-slate-950/85 p-6 text-center shadow-2xl">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-300" />
            <h2 className="mt-3 font-display-nika text-base font-bold text-stone-100">
              Monkey D. Luffy — Gear 5
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Đang nạp mô hình 3D &amp; bộ xương 22 khớp ({loadedMb} / {totalMb} MB)
            </p>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-violet-300 transition-all duration-150"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <div className="mt-1.5 font-mono-tech text-[11px] text-amber-200">
              {progress.percent}%
            </div>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/92 p-4 backdrop-blur-md">
          <div className="max-w-md rounded-2xl border border-red-500/40 bg-red-950/50 p-6 text-center shadow-2xl">
            <TriangleAlert className="mx-auto mb-3 h-8 w-8 text-red-400" />
            <h2 className="text-base font-bold text-red-100">Không thể hiển thị mô hình</h2>
            <p className="mt-1.5 text-xs text-red-200/80">{errorMsg}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PillToggle({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium backdrop-blur-xl transition-all cursor-pointer ${
        active
          ? 'border-amber-300/50 bg-amber-400/20 text-amber-100 shadow-sm'
          : 'border-white/12 bg-slate-950/65 text-slate-300 hover:bg-white/10 hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
