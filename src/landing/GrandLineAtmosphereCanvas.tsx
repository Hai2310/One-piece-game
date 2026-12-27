import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CloudOff } from 'lucide-react';

export type AtmosphereMode = 'snow' | 'sakura' | 'embers' | 'off';

export const ATMOSPHERE_STORAGE_KEY = 'gbg_atmosphere_mode';
export const ATMOSPHERE_EVENT_NAME = 'gbg:atmosphere-mode-change';

function isValidAtmosphereMode(val: unknown): val is AtmosphereMode {
  return val === 'snow' || val === 'sakura' || val === 'embers' || val === 'off';
}

export function readInitialAtmosphereMode(): AtmosphereMode {
  if (typeof window === 'undefined') return 'snow';
  try {
    const raw = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
    return isValidAtmosphereMode(raw) ? raw : 'snow';
  } catch {
    return 'snow';
  }
}

export function persistAtmosphereMode(mode: AtmosphereMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ATMOSPHERE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
  try {
    window.dispatchEvent(
      new CustomEvent<AtmosphereMode>(ATMOSPHERE_EVENT_NAME, { detail: mode })
    );
  } catch {
    // Ignore CustomEvent dispatch issues
  }
}

export function useAtmosphereMode(
  controlledMode?: AtmosphereMode
): [AtmosphereMode, (next: AtmosphereMode) => void] {
  const [internalMode, setInternalMode] = useState<AtmosphereMode>(() =>
    readInitialAtmosphereMode()
  );

  useEffect(() => {
    const handleCustom = (evt: Event) => {
      const next = (evt as CustomEvent<AtmosphereMode>).detail;
      if (isValidAtmosphereMode(next)) {
        setInternalMode(next);
      }
    };
    const handleStorage = (evt: StorageEvent) => {
      if (
        evt.key === ATMOSPHERE_STORAGE_KEY &&
        isValidAtmosphereMode(evt.newValue)
      ) {
        setInternalMode(evt.newValue);
      }
    };
    window.addEventListener(ATMOSPHERE_EVENT_NAME, handleCustom as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(
        ATMOSPHERE_EVENT_NAME,
        handleCustom as EventListener
      );
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setMode = useCallback((next: AtmosphereMode) => {
    setInternalMode(next);
    persistAtmosphereMode(next);
  }, []);

  return [controlledMode ?? internalMode, setMode];
}

/* ==========================================================================
   PRE-RENDERED OFFSCREEN SPRITE ATLAS (ZERO PER-FRAME GRADIENT/PATH ALLOCS)
   ========================================================================== */

interface SpriteAtlas {
  snowDust: HTMLCanvasElement;
  snowCrystal: HTMLCanvasElement;
  snowBokeh: HTMLCanvasElement;
  goldMote: HTMLCanvasElement;
  sakuraPetals: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  emberCrimson: HTMLCanvasElement;
  emberGold: HTMLCanvasElement;
}

function createRadialOrbSprite(
  size: number,
  stops: ReadonlyArray<readonly [number, string]>
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSnowStarDustSprite(size = 28): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size * 0.5;

  const glow = ctx.createRadialGradient(half, half, 0, half, half, half);
  glow.addColorStop(0, 'rgba(248, 252, 255, 0.98)');
  glow.addColorStop(0.32, 'rgba(214, 240, 255, 0.65)');
  glow.addColorStop(0.7, 'rgba(147, 213, 253, 0.16)');
  glow.addColorStop(1, 'rgba(147, 213, 253, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point star glint core
  ctx.save();
  ctx.translate(half, half);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  const rOuter = half * 0.62;
  const rInner = half * 0.16;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return c;
}

function createSnowCrystalSprite(size = 76): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size * 0.5;
  const radius = half * 0.76;

  // Soft icy halo with subtle deep-sky rim so crystals stay vivid on both dark navy and parchment
  const halo = ctx.createRadialGradient(half, half, 0, half, half, half);
  halo.addColorStop(0, 'rgba(232, 247, 255, 0.55)');
  halo.addColorStop(0.55, 'rgba(125, 211, 252, 0.22)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(14, 165, 233, 0.72)';
  ctx.shadowBlur = 5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.98)';

  // 6-spoke Drum Island dendritic ice crystal
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    ctx.lineWidth = 2.15;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Inner & outer 60-degree crystal branches
    const branches: ReadonlyArray<readonly [number, number, number]> = [
      [radius * 0.44, radius * 0.25, 1.55],
      [radius * 0.72, radius * 0.2, 1.4],
    ];
    for (const [dist, bLen, lw] of branches) {
      ctx.lineWidth = lw;
      const dx = Math.sin(Math.PI / 3) * bLen;
      const dy = Math.cos(Math.PI / 3) * bLen;
      ctx.beginPath();
      ctx.moveTo(-dx, -dist - dy);
      ctx.lineTo(0, -dist);
      ctx.lineTo(dx, -dist - dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Central hexagonal crystal facet
  ctx.lineWidth = 1.5;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  const hexR = radius * 0.22;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const hx = Math.cos(a) * hexR;
    const hy = Math.sin(a) * hexR;
    if (i === 0) ctx.moveTo(hx, hy);
    else ctx.lineTo(hx, hy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  return c;
}

function createSakuraPetalSprite(
  baseHex: string,
  midHex: string,
  tipHex: string,
  size = 56
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size * 0.5;
  ctx.save();
  ctx.translate(half, half);

  const h = size * 0.39;
  const w = size * 0.26;

  ctx.shadowColor = 'rgba(244, 114, 182, 0.32)';
  ctx.shadowBlur = 4;

  const grad = ctx.createLinearGradient(0, h, 0, -h);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.52, midHex);
  grad.addColorStop(1, tipHex);

  // Classic heart-notched Wano cherry blossom petal silhouette
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.bezierCurveTo(-w * 1.18, h * 0.46, -w * 1.24, -h * 0.54, -w * 0.34, -h);
  ctx.lineTo(0, -h * 0.74);
  ctx.lineTo(w * 0.34, -h);
  ctx.bezierCurveTo(w * 1.24, -h * 0.54, w * 1.18, h * 0.46, 0, h);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 241, 242, 0.55)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Delicate center petal crease
  ctx.beginPath();
  ctx.moveTo(0, h * 0.72);
  ctx.lineTo(0, -h * 0.45);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.restore();
  return c;
}

function buildSpriteAtlas(): SpriteAtlas {
  return {
    snowDust: createSnowStarDustSprite(28),
    snowCrystal: createSnowCrystalSprite(72),
    snowBokeh: createRadialOrbSprite(64, [
      [0, 'rgba(250, 253, 255, 0.92)'],
      [0.36, 'rgba(218, 241, 255, 0.58)'],
      [0.72, 'rgba(156, 218, 253, 0.18)'],
      [1, 'rgba(125, 211, 252, 0)'],
    ]),
    goldMote: createRadialOrbSprite(48, [
      [0, 'rgba(255, 251, 235, 0.96)'],
      [0.32, 'rgba(243, 207, 114, 0.72)'],
      [0.68, 'rgba(229, 184, 75, 0.22)'],
      [1, 'rgba(229, 184, 75, 0)'],
    ]),
    sakuraPetals: [
      createSakuraPetalSprite('#fb7185', '#fda4af', '#fff1f2', 56),
      createSakuraPetalSprite('#f472b6', '#fbcfe8', '#fdf2f8', 56),
      createSakuraPetalSprite('#fda4af', '#ffe4e6', '#ffffff', 56),
    ],
    emberCrimson: createRadialOrbSprite(48, [
      [0, 'rgba(255, 248, 220, 0.98)'],
      [0.24, 'rgba(251, 146, 60, 0.88)'],
      [0.56, 'rgba(220, 38, 38, 0.44)'],
      [1, 'rgba(185, 28, 28, 0)'],
    ]),
    emberGold: createRadialOrbSprite(48, [
      [0, 'rgba(255, 254, 240, 0.98)'],
      [0.28, 'rgba(250, 204, 21, 0.85)'],
      [0.62, 'rgba(229, 184, 75, 0.34)'],
      [1, 'rgba(229, 184, 75, 0)'],
    ]),
  };
}

/* ==========================================================================
   PARTICLE SIMULATION STRUCTS (MUTATED IN-PLACE FOR ZERO GC CHURN)
   ========================================================================== */

type ParticleKind =
  | 'snow_dust'
  | 'snow_crystal'
  | 'snow_bokeh'
  | 'gold_mote'
  | 'sakura_petal'
  | 'ember_spark';

interface AtmosphereParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  windFactor: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  angle: number;
  spinSpeed: number;
  tumblePhase: number;
  tumbleSpeed: number;
  twinkleFreq: number;
  twinklePhase: number;
  variant: 0 | 1 | 2;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  tailLen: number;
  cooldown: number;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function spawnParticlesForMode(
  mode: AtmosphereMode,
  width: number,
  height: number
): AtmosphereParticle[] {
  if (mode === 'off' || width <= 0 || height <= 0) return [];
  const isMobile = width < 768;
  const list: AtmosphereParticle[] = [];

  if (mode === 'snow') {
    const snowCount = isMobile ? 65 : 130;
    const goldCount = isMobile ? 10 : 18;

    for (let i = 0; i < snowCount; i++) {
      const roll = i / snowCount;
      // 40% distant star-snow dust, 40% mid-ground 6-spoke crystals, 20% foreground snow bokeh
      const kind: ParticleKind =
        roll < 0.4
          ? 'snow_dust'
          : roll < 0.8
            ? 'snow_crystal'
            : 'snow_bokeh';

      const size =
        kind === 'snow_dust'
          ? randRange(5.0, 9.0)
          : kind === 'snow_crystal'
            ? randRange(12.5, 23.0)
            : randRange(22, 38);

      const vy =
        kind === 'snow_dust'
          ? randRange(24, 46)
          : kind === 'snow_crystal'
            ? randRange(48, 84)
            : randRange(86, 132);

      const alpha =
        kind === 'snow_dust'
          ? randRange(0.56, 0.92)
          : kind === 'snow_crystal'
            ? randRange(0.68, 0.98)
            : randRange(0.24, 0.44);

      const windFactor =
        kind === 'snow_dust' ? 0.45 : kind === 'snow_crystal' ? 0.88 : 1.35;

      list.push({
        kind,
        x: randRange(-24, width + 24),
        y: randRange(-32, height + 24),
        vx: randRange(-8, 12),
        vy,
        size,
        alpha,
        windFactor,
        swayAmp:
          kind === 'snow_dust'
            ? randRange(8, 18)
            : kind === 'snow_crystal'
              ? randRange(16, 32)
              : randRange(22, 42),
        swayFreq: randRange(0.55, 1.45),
        swayPhase: randRange(0, Math.PI * 2),
        angle: randRange(0, Math.PI * 2),
        spinSpeed: randRange(-1.15, 1.15),
        tumblePhase: 0,
        tumbleSpeed: 0,
        twinkleFreq: randRange(1.2, 2.8),
        twinklePhase: randRange(0, Math.PI * 2),
        variant: 0,
      });
    }

    // Subtle warm golden Grand Line aurora motes floating amidst the snow
    for (let i = 0; i < goldCount; i++) {
      list.push({
        kind: 'gold_mote',
        x: randRange(0, width),
        y: randRange(0, height),
        vx: randRange(-9, 9),
        vy: randRange(-20, -7),
        size: randRange(8, 16),
        alpha: randRange(0.22, 0.54),
        windFactor: 0.52,
        swayAmp: randRange(12, 26),
        swayFreq: randRange(0.45, 1.05),
        swayPhase: randRange(0, Math.PI * 2),
        angle: 0,
        spinSpeed: 0,
        tumblePhase: 0,
        tumbleSpeed: 0,
        twinkleFreq: randRange(1.0, 2.2),
        twinklePhase: randRange(0, Math.PI * 2),
        variant: 0,
      });
    }
  } else if (mode === 'sakura') {
    const petalCount = isMobile ? 36 : 74;
    const pollenCount = isMobile ? 8 : 16;

    for (let i = 0; i < petalCount; i++) {
      const depthRoll = i / petalCount;
      const isForeground = depthRoll > 0.76;
      const isMid = depthRoll > 0.34;
      const variant = (i % 3) as 0 | 1 | 2;

      list.push({
        kind: 'sakura_petal',
        x: randRange(-32, width + 32),
        y: randRange(-32, height + 32),
        vx: randRange(18, 46),
        vy: isForeground
          ? randRange(66, 102)
          : isMid
            ? randRange(42, 68)
            : randRange(26, 44),
        size: isForeground
          ? randRange(18, 26)
          : isMid
            ? randRange(12.5, 18.5)
            : randRange(8.5, 12.5),
        alpha: isForeground
          ? randRange(0.46, 0.72)
          : isMid
            ? randRange(0.62, 0.9)
            : randRange(0.42, 0.68),
        windFactor: isForeground ? 1.3 : isMid ? 0.95 : 0.6,
        swayAmp: randRange(22, 48),
        swayFreq: randRange(0.7, 1.65),
        swayPhase: randRange(0, Math.PI * 2),
        angle: randRange(0, Math.PI * 2),
        spinSpeed: randRange(-1.6, 1.6),
        tumblePhase: randRange(0, Math.PI * 2),
        tumbleSpeed: randRange(1.8, 3.8),
        twinkleFreq: 1,
        twinklePhase: 0,
        variant,
      });
    }

    for (let i = 0; i < pollenCount; i++) {
      list.push({
        kind: 'gold_mote',
        x: randRange(0, width),
        y: randRange(0, height),
        vx: randRange(6, 18),
        vy: randRange(-16, 10),
        size: randRange(7, 14),
        alpha: randRange(0.24, 0.56),
        windFactor: 0.55,
        swayAmp: randRange(14, 28),
        swayFreq: randRange(0.5, 1.15),
        swayPhase: randRange(0, Math.PI * 2),
        angle: 0,
        spinSpeed: 0,
        tumblePhase: 0,
        tumbleSpeed: 0,
        twinkleFreq: randRange(1.1, 2.4),
        twinklePhase: randRange(0, Math.PI * 2),
        variant: 0,
      });
    }
  } else if (mode === 'embers') {
    const emberCount = isMobile ? 44 : 92;
    const crimsonEmbers: AtmosphereParticle[] = [];
    const goldEmbers: AtmosphereParticle[] = [];

    for (let i = 0; i < emberCount; i++) {
      const isCrimson = i % 5 !== 0 && i % 2 === 0;
      const isLarge = i % 6 === 0;
      const particle: AtmosphereParticle = {
        kind: 'ember_spark',
        x: randRange(-24, width + 24),
        y: randRange(-24, height + 32),
        vx: randRange(-16, 22),
        vy: isLarge ? randRange(-118, -72) : randRange(-74, -32),
        size: isLarge ? randRange(11, 18) : randRange(5.5, 11.5),
        alpha: randRange(0.48, 0.94),
        windFactor: isLarge ? 1.15 : 0.78,
        swayAmp: randRange(18, 44),
        swayFreq: randRange(0.85, 2.1),
        swayPhase: randRange(0, Math.PI * 2),
        angle: 0,
        spinSpeed: 0,
        tumblePhase: 0,
        tumbleSpeed: 0,
        twinkleFreq: randRange(2.2, 5.2),
        twinklePhase: randRange(0, Math.PI * 2),
        variant: isCrimson ? 0 : 1,
      };
      if (isCrimson) {
        crimsonEmbers.push(particle);
      } else {
        goldEmbers.push(particle);
      }
    }

    // Group crimson then gold so strokeStyle switches at most once per frame
    list.push(...crimsonEmbers, ...goldEmbers);
  }

  return list;
}

/* ==========================================================================
   1. FULL-PAGE 60 FPS GRAND LINE ATMOSPHERE CANVAS
   ========================================================================== */

export interface GrandLineAtmosphereCanvasProps {
  mode?: AtmosphereMode;
  className?: string;
}

export const GrandLineAtmosphereCanvas: React.FC<GrandLineAtmosphereCanvasProps> =
  React.memo(function GrandLineAtmosphereCanvas({
    mode: controlledMode,
    className = '',
  }: GrandLineAtmosphereCanvasProps) {
    const [activeMode] = useAtmosphereMode(controlledMode);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const atlasRef = useRef<SpriteAtlas | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof window === 'undefined') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Respect the explicit in-page Off toggle (do not silently hide snowfall under OS desktop performance settings)
      if (activeMode === 'off') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (canvas.width !== 1 || canvas.height !== 1) {
          canvas.width = 1;
          canvas.height = 1;
        }
        return;
      }

      if (!atlasRef.current) {
        atlasRef.current = buildSpriteAtlas();
      }
      const atlas = atlasRef.current;

      let viewW = Math.max(1, window.innerWidth);
      let viewH = Math.max(1, window.innerHeight);
      let dpr = Math.min(1.25, window.devicePixelRatio || 1);
      let wasMobileBucket = viewW < 768;

      const syncCanvasDimensions = () => {
        viewW = Math.max(1, window.innerWidth);
        viewH = Math.max(1, window.innerHeight);
        dpr = Math.min(1.25, window.devicePixelRatio || 1);
        const targetW = Math.round(viewW * dpr);
        const targetH = Math.round(viewH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      syncCanvasDimensions();

      let particles = spawnParticlesForMode(activeMode, viewW, viewH);
      const star: ShootingStar = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.75,
        tailLen: 120,
        cooldown: randRange(1.6, 3.8),
      };

      // Subtle horizontal mouse-velocity breeze
      let lastPointerX: number | null = null;
      let lastPointerTs = 0;
      let mouseWindTarget = 0;
      let mouseWindCurrent = 0;

      const handlePointerMove = (evt: PointerEvent) => {
        const now = performance.now();
        if (lastPointerX !== null && now > lastPointerTs) {
          const dtMs = Math.max(8, now - lastPointerTs);
          if (dtMs < 140) {
            const dx = evt.clientX - lastPointerX;
            const instantVel = (dx / dtMs) * 26;
            mouseWindTarget = Math.max(
              -95,
              Math.min(95, mouseWindTarget * 0.72 + instantVel)
            );
          }
        }
        lastPointerX = evt.clientX;
        lastPointerTs = now;
      };

      const handleResize = () => {
        const prevW = viewW;
        const prevH = viewH;
        syncCanvasDimensions();
        const nowMobile = viewW < 768;
        if (nowMobile !== wasMobileBucket) {
          wasMobileBucket = nowMobile;
          particles = spawnParticlesForMode(activeMode, viewW, viewH);
          return;
        }
        const sx = prevW > 0 ? viewW / prevW : 1;
        const sy = prevH > 0 ? viewH / prevH : 1;
        for (let i = 0; i < particles.length; i++) {
          particles[i].x *= sx;
          particles[i].y *= sy;
        }
      };

      let rafId = 0;
      let isRunning = false;
      let lastTs = performance.now();
      let elapsedSec = 0;

      const renderFrame = (now: number) => {
        if (!isRunning) return;

        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
        lastTs = now;
        elapsedSec += dt;

        // Smooth mouse breeze interpolation + natural decay
        mouseWindCurrent +=
          (mouseWindTarget - mouseWindCurrent) * Math.min(1, dt * 6.5);
        mouseWindTarget *= Math.pow(0.14, dt);

        // Gentle sinusoidal Grand Line sea-wind gusts
        const seaWind =
          Math.sin(elapsedSec * 0.44) * 18 +
          Math.sin(elapsedSec * 1.18 + 1.4) * 7.5;
        const totalWind = seaWind + mouseWindCurrent;

        ctx.clearRect(0, 0, viewW, viewH);

        const margin = 38;
        const spanW = viewW + margin * 2;
        const spanH = viewH + margin * 2;

        let transformDirty = false;
        let lastAlpha = -1;
        let lastStrokeVariant: -1 | 0 | 1 = -1;
        if (activeMode === 'embers') {
          ctx.lineCap = 'round';
        }

        for (let i = 0, len = particles.length; i < len; i++) {
          const p = particles[i];
          const swayVel =
            Math.cos(elapsedSec * p.swayFreq + p.swayPhase) * p.swayAmp;
          const stepVx = p.vx + totalWind * p.windFactor + swayVel;
          const stepVy = p.vy;

          p.x += stepVx * dt;
          p.y += stepVy * dt;

          // Seamless wrap-around across all 4 viewport edges
          if (p.x > viewW + margin) {
            p.x -= spanW;
          } else if (p.x < -margin) {
            p.x += spanW;
          }

          if (p.y > viewH + margin) {
            p.y = -margin + ((p.y - (viewH + margin)) % spanH);
            p.x = randRange(-margin, viewW + margin);
          } else if (p.y < -margin) {
            p.y = viewH + margin - ((-margin - p.y) % spanH);
            p.x = randRange(-margin, viewW + margin);
          }

          const half = p.size * 0.5;
          // Cull particles currently outside the visible viewport while wrapping
          if (
            p.x + half < 0 ||
            p.x - half > viewW ||
            p.y + half < 0 ||
            p.y - half > viewH
          ) {
            continue;
          }

          const twinkle =
            0.72 +
            0.28 * Math.sin(elapsedSec * p.twinkleFreq + p.twinklePhase);
          // Quantize alpha to 2% steps so identical alphas skip Canvas2D state writes
          const drawAlpha =
            Math.round(Math.max(0.02, Math.min(1, p.alpha * twinkle)) * 50) *
            0.02;

          const kind = p.kind;
          if (
            kind === 'snow_dust' ||
            kind === 'snow_bokeh' ||
            kind === 'gold_mote'
          ) {
            if (transformDirty) {
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              transformDirty = false;
            }
            if (drawAlpha !== lastAlpha) {
              ctx.globalAlpha = drawAlpha;
              lastAlpha = drawAlpha;
            }
            const sprite =
              kind === 'snow_dust'
                ? atlas.snowDust
                : kind === 'snow_bokeh'
                  ? atlas.snowBokeh
                  : atlas.goldMote;
            ctx.drawImage(sprite, p.x - half, p.y - half, p.size, p.size);
          } else if (kind === 'snow_crystal') {
            p.angle += (p.spinSpeed + totalWind * 0.008) * dt;
            const cos = Math.cos(p.angle);
            const sin = Math.sin(p.angle);
            const dprCos = dpr * cos;
            const dprSin = dpr * sin;
            if (drawAlpha !== lastAlpha) {
              ctx.globalAlpha = drawAlpha;
              lastAlpha = drawAlpha;
            }
            // Direct affine matrix avoids per-snowflake ctx.save()/translate/rotate/restore stack churn
            ctx.setTransform(
              dprCos,
              dprSin,
              -dprSin,
              dprCos,
              p.x * dpr,
              p.y * dpr
            );
            transformDirty = true;
            ctx.drawImage(atlas.snowCrystal, -half, -half, p.size, p.size);
          } else if (kind === 'sakura_petal') {
            p.angle += (p.spinSpeed + totalWind * 0.01) * dt;
            p.tumblePhase += p.tumbleSpeed * dt;
            const foreshorten =
              0.24 + 0.76 * Math.abs(Math.cos(p.tumblePhase));
            const cos = Math.cos(p.angle);
            const sin = Math.sin(p.angle);
            const dprCos = dpr * cos;
            const dprSin = dpr * sin;
            if (drawAlpha !== lastAlpha) {
              ctx.globalAlpha = drawAlpha;
              lastAlpha = drawAlpha;
            }
            ctx.setTransform(
              dprCos,
              dprSin,
              -dprSin * foreshorten,
              dprCos * foreshorten,
              p.x * dpr,
              p.y * dpr
            );
            transformDirty = true;
            ctx.drawImage(
              atlas.sakuraPetals[p.variant],
              -half,
              -half,
              p.size,
              p.size
            );
          } else if (kind === 'ember_spark') {
            if (transformDirty) {
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              transformDirty = false;
            }
            // Firefly glowing motion trail + ember core (zero save/restore)
            const tailScale = 0.062;
            const tx = p.x - stepVx * tailScale;
            const ty = p.y - stepVy * tailScale;
            const tailAlpha = Math.round(drawAlpha * 26) * 0.02;
            if (tailAlpha !== lastAlpha) {
              ctx.globalAlpha = tailAlpha;
              lastAlpha = tailAlpha;
            }
            const strokeVar: 0 | 1 = p.variant === 0 ? 0 : 1;
            if (strokeVar !== lastStrokeVariant) {
              ctx.strokeStyle =
                strokeVar === 0
                  ? 'rgba(239, 68, 68, 0.85)'
                  : 'rgba(229, 184, 75, 0.85)';
              lastStrokeVariant = strokeVar;
            }
            ctx.lineWidth = Math.max(1.1, p.size * 0.16);
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();

            if (drawAlpha !== lastAlpha) {
              ctx.globalAlpha = drawAlpha;
              lastAlpha = drawAlpha;
            }
            ctx.drawImage(
              strokeVar === 0 ? atlas.emberCrimson : atlas.emberGold,
              p.x - half,
              p.y - half,
              p.size,
              p.size
            );
          }
        }

        // Cleanly restore base DPR transform after any rotated crystal/petal pass
        if (transformDirty) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          transformDirty = false;
        }

        // Occasional diagonal Grand Line shooting stars in 'snow' mode
        if (activeMode === 'snow') {
          if (!star.active) {
            star.cooldown -= dt;
            if (star.cooldown <= 0) {
              star.active = true;
              star.life = 0;
              star.maxLife = randRange(0.62, 0.95);
              star.tailLen = randRange(95, 155);
              const fromLeft = Math.random() < 0.65;
              star.x = fromLeft
                ? randRange(viewW * 0.08, viewW * 0.68)
                : randRange(viewW * 0.32, viewW * 0.92);
              star.y = randRange(24, Math.max(90, viewH * 0.34));
              const speed = randRange(620, 840);
              const angle = fromLeft
                ? randRange(0.42, 0.68)
                : Math.PI - randRange(0.42, 0.68);
              star.vx = Math.cos(angle) * speed;
              star.vy = Math.sin(angle) * speed;
            }
          } else {
            star.life += dt;
            star.x += star.vx * dt;
            star.y += star.vy * dt;

            const progress = star.life / star.maxLife;
            if (
              progress >= 1 ||
              star.x < -180 ||
              star.x > viewW + 180 ||
              star.y > viewH + 180
            ) {
              star.active = false;
              star.cooldown = randRange(3.4, 6.8);
            } else {
              const envelope = Math.sin(progress * Math.PI);
              const speedMag = Math.hypot(star.vx, star.vy) || 1;
              const ux = star.vx / speedMag;
              const uy = star.vy / speedMag;
              const tailX = star.x - ux * star.tailLen;
              const tailY = star.y - uy * star.tailLen;

              ctx.globalAlpha = Math.max(0, Math.min(1, envelope * 0.88));
              const grad = ctx.createLinearGradient(
                tailX,
                tailY,
                star.x,
                star.y
              );
              grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
              grad.addColorStop(0.55, 'rgba(229, 184, 75, 0.42)');
              grad.addColorStop(1, 'rgba(248, 252, 255, 0.98)');
              ctx.strokeStyle = grad;
              ctx.lineWidth = 2.1;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(star.x, star.y);
              ctx.stroke();

              ctx.drawImage(atlas.snowDust, star.x - 7, star.y - 7, 14, 14);
            }
          }
        }

        ctx.globalAlpha = 1;
        rafId = window.requestAnimationFrame(renderFrame);
      };

      const startLoop = () => {
        if (isRunning || document.hidden) return;
        isRunning = true;
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(renderFrame);
      };

      const stopLoop = () => {
        if (!isRunning) return;
        isRunning = false;
        window.cancelAnimationFrame(rafId);
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          stopLoop();
        } else {
          startLoop();
        }
      };

      window.addEventListener('resize', handleResize, { passive: true });
      window.addEventListener('pointermove', handlePointerMove, {
        passive: true,
      });
      document.addEventListener('visibilitychange', handleVisibilityChange);

      startLoop();

      return () => {
        stopLoop();
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener(
          'visibilitychange',
          handleVisibilityChange
        );
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      };
    }, [activeMode]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="grand-line-atmosphere-canvas"
        data-atmosphere-mode={activeMode}
        className={`fixed inset-0 h-full w-full pointer-events-none z-[28] transform-gpu ${className}`.trim()}
      />
    );
  });

/* ==========================================================================
   2. SLEEK FLOATING ATMOSPHERE MOOD SWITCHER PILL (EN / VN)
   ========================================================================== */

export interface AtmosphereMoodSwitcherProps {
  isEn: boolean;
  className?: string;
  /** `menu` = one round button that opens the list above it. */
  variant?: 'floating' | 'inline' | 'menu';
}

interface MoodOptionSpec {
  id: AtmosphereMode;
  icon: string;
  labelEn: string;
  labelVn: string;
  titleEn: string;
  titleVn: string;
}

const ATMOSPHERE_MOOD_OPTIONS: readonly MoodOptionSpec[] = [
  {
    id: 'snow',
    icon: '❄️',
    labelEn: 'Snow',
    labelVn: 'Tuyết',
    titleEn: 'Drum Island Star-Snow',
    titleVn: 'Tuyết Sao Drum Island',
  },
  {
    id: 'sakura',
    icon: '🌸',
    labelEn: 'Sakura',
    labelVn: 'Anh Đào',
    titleEn: 'Wano Cherry Blossoms',
    titleVn: 'Hoa Anh Đào Wano',
  },
  {
    id: 'embers',
    icon: '🔥',
    labelEn: 'Haki',
    labelVn: 'Haki',
    titleEn: 'Onigashima Conqueror Haki Sparks',
    titleVn: 'Tàn Lửa Haki Bá Vương Onigashima',
  },
  {
    id: 'off',
    icon: '',
    labelEn: 'Off',
    labelVn: 'Tắt',
    titleEn: 'Turn off atmospheric particles',
    titleVn: 'Tắt hiệu ứng thời tiết',
  },
] as const;

export const AtmosphereMoodSwitcher: React.FC<AtmosphereMoodSwitcherProps> =
  React.memo(function AtmosphereMoodSwitcher({
    isEn,
    className = '',
    variant = 'floating',
  }: AtmosphereMoodSwitcherProps) {
    const [activeMode, setMode] = useAtmosphereMode();
    const isMenu = variant === 'menu';
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!open) return;
      const onAway = (evt: PointerEvent) => {
        if (!rootRef.current?.contains(evt.target as Node)) setOpen(false);
      };
      const onKey = (evt: KeyboardEvent) => {
        if (evt.key === 'Escape') setOpen(false);
      };
      document.addEventListener('pointerdown', onAway);
      document.addEventListener('keydown', onKey);
      return () => {
        document.removeEventListener('pointerdown', onAway);
        document.removeEventListener('keydown', onKey);
      };
    }, [open]);

    const containerPositionClass =
      variant === 'floating'
        ? 'fixed bottom-3.5 left-3.5 sm:bottom-5 sm:left-5 z-40'
        : isMenu
          ? 'absolute bottom-full right-0 mb-2'
          : 'relative z-20';
    const activeOption = ATMOSPHERE_MOOD_OPTIONS.find((opt) => opt.id === activeMode);

    const choices = (
      <div
        role="group"
        data-lenis-prevent
        data-testid="atmosphere-mood-switcher"
        aria-label={
          isEn
            ? 'Grand Line atmospheric weather mode'
            : 'Chế độ thời tiết Đại Hải Trình'
        }
        className={`${containerPositionClass} ${
          isMenu ? 'flex flex-col items-stretch rounded-2xl' : 'inline-flex items-center rounded-full'
        } gap-0.5 border border-[#e5b84b]/40 bg-[#070b14]/96 p-1 shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] ${className}`.trim()}
      >
        {ATMOSPHERE_MOOD_OPTIONS.map((opt) => {
          const isActive = activeMode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={isActive}
              data-testid={`atmosphere-mode-${opt.id}`}
              title={isEn ? opt.titleEn : opt.titleVn}
              onClick={() => {
                setMode(opt.id);
                setOpen(false);
              }}
              className={`gld-tactile-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#e5b84b] text-[#120e05]'
                  : 'text-[#b7b1a4] hover:bg-[#101829] hover:text-[#f8f5ee]'
              }`}
            >
              {opt.icon && (
                <span aria-hidden="true" className="text-[11px] leading-none">
                  {opt.icon}
                </span>
              )}
              <span>{isEn ? opt.labelEn : opt.labelVn}</span>
            </button>
          );
        })}
      </div>
    );

    if (!isMenu) return choices;

    const menuLabel = isEn ? 'Weather effects' : 'Hiệu ứng thời tiết';
    return (
      <div ref={rootRef} className="relative">
        {open && choices}
        <button
          type="button"
          data-testid="atmosphere-menu-btn"
          aria-expanded={open}
          aria-label={menuLabel}
          title={menuLabel}
          onClick={() => setOpen((v) => !v)}
          className="gld-tactile-btn inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e5b84b]/40 bg-[#070b14]/96 text-sm leading-none text-[#b7b1a4] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] cursor-pointer hover:border-[#e5b84b]"
        >
          {activeOption?.icon ? (
            <span aria-hidden="true">{activeOption.icon}</span>
          ) : (
            <CloudOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
    );
  });

export default GrandLineAtmosphereCanvas;
