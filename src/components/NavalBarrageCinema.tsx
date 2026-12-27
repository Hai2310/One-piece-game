import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, Film, RotateCcw, X } from 'lucide-react';
import type { ActiveNavalBarrageBanner } from '../game/GameEngine';
import {
  SHIPS_CATALOG,
  isValidShipId,
  type ShipCannonArchetype,
  type ShipId,
} from '../../shared/shipsCatalog';
import { useI18n } from '../i18n';
import {
  getLocalizedFightText,
  getLocalizedShipName,
  getLocalizedShipRoleBadge,
} from '../i18n/catalogLocalization';

export interface NavalBarrageCinemaProps {
  banner: ActiveNavalBarrageBanner;
  previewMode?: boolean;
  onClose?: () => void;
}

const LOGICAL_W = 760;
const LOGICAL_H = 280;

interface WaveBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface SalvoShot {
  delayFrac: number;
  portXFrac: number;
  portYFrac: number;
  angleOffset: number;
  speedMul: number;
  impactXFrac: number;
  impactYFrac: number;
  seed: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 56;
    const g = parseInt(clean[1] + clean[1], 16) || 189;
    const b = parseInt(clean[2] + clean[2], 16) || 248;
    return [r, g, b];
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [56, 189, 248];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(rgb: readonly [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp01(alpha).toFixed(3)})`;
}

function resolveShipVisualMeta(shipId: string): {
  imagePath: string;
  archetype: ShipCannonArchetype;
  salvoCount: number;
  accentHex: string;
  secondaryHex: string;
  mangaSfx: string;
} {
  if (isValidShipId(shipId)) {
    const entry = SHIPS_CATALOG[shipId as ShipId];
    const arch = entry.activeCannon.archetype;
    const sfxMap: Record<ShipCannonArchetype, string> = {
      HEAVY_GAON_CANNON: 'GAON CANNON!!',
      THUNDER_STUN_COLOSSUS: 'RAGNAROK!!',
      ARMOR_SHIELD_QUAKE: 'GURA QUAKE!!',
      ATK_HAKI_BUFF: 'HAOSHOKU!!',
      TRUE_CRIT_BARRAGE: 'KAMUSARI SALVO!!',
      POISON_ARMOR_BREAK: 'K-ROOM TORPEDO!!',
      BURN_POISON_DRAIN: 'HOMIE INFERNO!!',
      HEAL_SPEED: 'MERRY BROADSIDE!!',
    };
    return {
      imagePath: entry.imagePath,
      archetype: arch,
      salvoCount: Math.max(4, Math.min(8, entry.activeCannon.salvoCount || 5)),
      accentHex: entry.accentHex,
      secondaryHex: entry.secondaryHex,
      mangaSfx: sfxMap[arch] ?? 'BOOOOM!!',
    };
  }
  return {
    imagePath: `/assets/ships/${shipId.startsWith('ship_') ? shipId : `ship_${shipId}`}.jpg`,
    archetype: 'ATK_HAKI_BUFF',
    salvoCount: 5,
    accentHex: '#38bdf8',
    secondaryHex: '#fde047',
    mangaSfx: 'BOOOOM!!',
  };
}

function drawAnimeStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  spikes: number,
  rot: number,
  fill: string,
  stroke?: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i / (spikes * 2)) * Math.PI * 2;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.restore();
}

function drawJaggedLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  outerColor: string,
  coreColor: string,
  width = 5,
  jag = 22
): void {
  const segs = 9;
  const pts: Array<[number, number]> = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const env = Math.sin(t * Math.PI);
    const off = (seededUnit(seed + i * 7.13) - 0.5) * 2 * jag * env;
    pts.push([x0 + dx * t + nx * off, y0 + dy * t + ny * off]);
  }
  pts.push([x1, y1]);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width;
  ctx.stroke();

  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(1.5, width * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawGuraFractures(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  accentRgb: readonly [number, number, number]
): void {
  const reach = 190 * easeOutExpo(progress);
  const alpha = (1 - clamp01((progress - 0.65) / 0.35)) * 0.92;
  if (alpha <= 0.02) return;
  ctx.save();
  for (let b = 0; b < 9; b++) {
    const baseAng = (b / 9) * Math.PI * 2 + 0.18;
    ctx.beginPath();
    let x = cx;
    let y = cy;
    ctx.moveTo(x, y);
    for (let s = 1; s <= 4; s++) {
      const ang = baseAng + (seededUnit(b * 13 + s * 5) - 0.5) * 0.55;
      const step = (reach / 4) * (0.75 + seededUnit(b * 3 + s) * 0.5);
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(accentRgb, alpha * 0.85);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export const NavalBarrageCinema: React.FC<NavalBarrageCinemaProps> = ({
  banner,
  previewMode = false,
  onClose,
}) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [replayNonce, setReplayNonce] = useState(0);

  const meta = useMemo(() => resolveShipVisualMeta(banner.shipId), [banner.shipId]);
  const accentHex = banner.accentHex || meta.accentHex;
  const secondaryHex = banner.secondaryHex || meta.secondaryHex;

  const localizedShipName = getLocalizedShipName(banner.shipId, banner.shipName, lang);
  const localizedRoleBadge = getLocalizedShipRoleBadge(
    banner.shipId,
    banner.roleBadgeVi,
    lang
  );
  const localizedCannonName = getLocalizedFightText(banner.cannonName, lang);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    let alive = true;
    let rafId = 0;
    let shipImgLoaded = false;
    const shipImg = new Image();
    shipImg.decoding = 'async';
    shipImg.onload = () => {
      shipImgLoaded = true;
    };
    shipImg.src = meta.imagePath;

    const durationSec = previewMode ? 3.2 : 2.35;
    const startMs = performance.now();
    const accentRgb = hexToRgbTuple(accentHex);
    const secondaryRgb = hexToRgbTuple(secondaryHex);
    const isFlippedRight = banner.side === 'p2';

    const sprayDrops: WaveBubble[] = Array.from({ length: 34 }, (_, i) => ({
      x: seededUnit(i + 1) * LOGICAL_W,
      y: 120 + seededUnit(i + 11) * 145,
      vx: 75 + seededUnit(i + 23) * 150,
      vy: -18 - seededUnit(i + 37) * 42,
      r: 1.4 + seededUnit(i + 53) * 3.1,
      phase: seededUnit(i + 71) * Math.PI * 2,
    }));

    const salvoCount = meta.salvoCount;
    const shots: SalvoShot[] = Array.from({ length: salvoCount }, (_, i) => ({
      delayFrac: (i / salvoCount) * 0.28,
      portXFrac: 0.34 + (i % 3) * 0.048,
      portYFrac: 0.56 + ((i % 2) - 0.5) * 0.08,
      angleOffset: -0.16 + ((i / Math.max(1, salvoCount - 1)) - 0.5) * 0.24,
      speedMul: 0.92 + seededUnit(i * 19 + 3) * 0.28,
      impactXFrac: 0.68 + seededUnit(i * 29 + 7) * 0.25,
      impactYFrac: 0.34 + seededUnit(i * 41 + 11) * 0.42,
      seed: i * 17.3 + 4.1,
    }));

    const renderFrame = (nowMs: number) => {
      if (!alive) return;
      const elapsedSec = Math.min(durationSec, Math.max(0, (nowMs - startMs) / 1000));
      const p = clamp01(elapsedSec / durationSec);

      // Camera shake kicks in during Act 2 firing burst (p = 0.28 .. 0.68)
      const fireEnergy =
        p >= 0.27 && p <= 0.72
          ? Math.sin(((p - 0.27) / 0.45) * Math.PI) *
            (meta.archetype === 'HEAVY_GAON_CANNON' || meta.archetype === 'THUNDER_STUN_COLOSSUS'
              ? 8.5
              : 5.5)
          : 0;
      const shakeX = Math.sin(elapsedSec * 67) * fireEnergy;
      const shakeY = Math.cos(elapsedSec * 83) * fireEnergy * 0.75;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Flip horizontally when Enemy / Team 2 fires so shots streak Right -> Left cleanly
      if (isFlippedRight) {
        ctx.translate(LOGICAL_W, 0);
        ctx.scale(-1, 1);
      }
      ctx.translate(shakeX, shakeY);

      // 1. Stormy Anime Ocean Sky Backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, LOGICAL_W, LOGICAL_H);
      skyGrad.addColorStop(0, '#040817');
      skyGrad.addColorStop(0.55, '#0b1633');
      skyGrad.addColorStop(1, '#101d3c');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-16, -16, LOGICAL_W + 32, LOGICAL_H + 32);

      // Dramatic glowing horizon radial bloom
      const bloomGrad = ctx.createRadialGradient(
        LOGICAL_W * 0.36,
        LOGICAL_H * 0.56,
        12,
        LOGICAL_W * 0.36,
        LOGICAL_H * 0.56,
        LOGICAL_W * 0.55
      );
      bloomGrad.addColorStop(0, rgba(accentRgb, 0.42 + (p > 0.28 && p < 0.66 ? 0.25 : 0)));
      bloomGrad.addColorStop(0.55, rgba(secondaryRgb, 0.14));
      bloomGrad.addColorStop(1, 'rgba(4,8,23,0)');
      ctx.fillStyle = bloomGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // High-energy manga conic speedlines radiating from firing muzzle zone
      const speedAlpha = p < 0.28 ? 0.14 + (p / 0.28) * 0.2 : p < 0.78 ? 0.36 : 0.16;
      ctx.save();
      ctx.translate(LOGICAL_W * 0.38, LOGICAL_H * 0.54);
      for (let r = 0; r < 34; r++) {
        const ang = (r / 34) * Math.PI * 2 + elapsedSec * 1.4;
        const innerDist = 72 + (r % 3) * 18;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang - 0.015) * innerDist, Math.sin(ang - 0.015) * innerDist);
        ctx.lineTo(Math.cos(ang) * 560, Math.sin(ang) * 560);
        ctx.lineTo(Math.cos(ang + 0.018) * innerDist, Math.sin(ang + 0.018) * innerDist);
        ctx.closePath();
        ctx.fillStyle =
          r % 3 === 0 ? `rgba(255,255,255,${speedAlpha.toFixed(3)})` : rgba(accentRgb, speedAlpha * 0.68);
        ctx.fill();
      }
      ctx.restore();

      // 2. Back Parallax Ocean Wave Layer
      ctx.fillStyle = '#072447';
      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_H);
      for (let x = 0; x <= LOGICAL_W; x += 24) {
        const y = 186 + Math.sin(x * 0.024 - elapsedSec * 6.2) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(LOGICAL_W, LOGICAL_H);
      ctx.closePath();
      ctx.fill();

      // 3. Flagship Surge Hero Panel (Left 44% theater window with Ken Burns + recoil kick)
      const enterT = easeOutCubic(p / 0.24);
      const recoilT =
        p >= 0.28 && p <= 0.55 ? Math.sin(((p - 0.28) / 0.27) * Math.PI) : 0;
      const rockAngle = Math.sin(elapsedSec * 5.2) * 0.032 - recoilT * 0.055;
      const shipX = -95 + enterT * 108 - recoilT * 20;
      const shipY = 12 + Math.sin(elapsedSec * 6.1) * 4;
      const shipW = 356;
      const shipH = 228;

      ctx.save();
      ctx.translate(shipX + shipW * 0.5, shipY + shipH * 0.58);
      ctx.rotate(rockAngle);
      const kenZoom = 1.0 + p * 0.08 + recoilT * 0.03;
      ctx.scale(kenZoom, kenZoom);

      // Slanted anime card mask around ship artwork
      ctx.beginPath();
      ctx.moveTo(-shipW * 0.46, -shipH * 0.46);
      ctx.lineTo(shipW * 0.49, -shipH * 0.46);
      ctx.lineTo(shipW * 0.41, shipH * 0.45);
      ctx.lineTo(-shipW * 0.52, shipH * 0.45);
      ctx.closePath();
      ctx.save();
      ctx.clip();

      if (shipImgLoaded) {
        ctx.drawImage(shipImg, -shipW * 0.52, -shipH * 0.48, shipW * 1.04, shipH * 0.96);
      } else {
        const cardGrad = ctx.createLinearGradient(0, -shipH * 0.45, 0, shipH * 0.45);
        cardGrad.addColorStop(0, rgba(accentRgb, 0.55));
        cardGrad.addColorStop(1, '#081229');
        ctx.fillStyle = cardGrad;
        ctx.fillRect(-shipW * 0.52, -shipH * 0.48, shipW * 1.04, shipH * 0.96);
      }

      // Dramatic anime contrast overlay + bright charge tint on ship silhouette
      const shipTint = ctx.createLinearGradient(-shipW * 0.4, 0, shipW * 0.45, 0);
      shipTint.addColorStop(0, 'rgba(4,8,23,0.12)');
      shipTint.addColorStop(0.75, rgba(accentRgb, 0.16 + (p < 0.3 ? (p / 0.3) * 0.24 : 0.08)));
      shipTint.addColorStop(1, rgba(secondaryRgb, 0.34));
      ctx.fillStyle = shipTint;
      ctx.fillRect(-shipW * 0.52, -shipH * 0.48, shipW * 1.04, shipH * 0.96);
      ctx.restore();

      // Glowing comic border around flagship cut-in frame
      ctx.strokeStyle = rgba(accentRgb, 0.92);
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      // Foreground Cresting Ocean Wave + Cel-Shaded White Surf Foam
      ctx.fillStyle = '#0c3b6b';
      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_H);
      for (let x = 0; x <= LOGICAL_W; x += 20) {
        const y = 216 + Math.sin(x * 0.032 - elapsedSec * 9.5 + 1.2) * 9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(LOGICAL_W, LOGICAL_H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(224,242,254,0.86)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= LOGICAL_W; x += 20) {
        const y = 216 + Math.sin(x * 0.032 - elapsedSec * 9.5 + 1.2) * 9;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Drifting Ocean Spray Droplets
      for (let i = 0; i < sprayDrops.length; i++) {
        const d = sprayDrops[i];
        const dx = ((d.x + d.vx * elapsedSec) % (LOGICAL_W + 40)) - 20;
        const dy = d.y + Math.sin(elapsedSec * 7 + d.phase) * 9 + d.vy * (p * 0.35);
        ctx.fillStyle = i % 3 === 0 ? rgba(secondaryRgb, 0.85) : 'rgba(224,242,254,0.72)';
        ctx.beginPath();
        ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Origin focal muzzle coords on the ship prow / broadside edge
      const muzzleX = 278 - recoilT * 14;
      const muzzleY = 148;

      // 4. ACT 1 (0.00 -> 0.32): Archetype-Specific Weapon Charge Choreography
      if (p < 0.34) {
        const chargeT = clamp01(p / 0.28);
        const pulseR = 16 + chargeT * 46;

        if (meta.archetype === 'HEAVY_GAON_CANNON') {
          // Sunny Lion Muzzle swirling golden plasma convergence rings
          for (let k = 0; k < 3; k++) {
            const rr = Math.max(8, (1 - chargeT) * (58 + k * 24));
            ctx.strokeStyle = k === 0 ? '#ffffff' : rgba(accentRgb, 0.88);
            ctx.lineWidth = 3.5 - k * 0.8;
            ctx.beginPath();
            ctx.arc(muzzleX, muzzleY, rr, elapsedSec * 6 + k, elapsedSec * 6 + k + Math.PI * 1.45);
            ctx.stroke();
          }
          drawAnimeStar(ctx, muzzleX, muzzleY, pulseR * 0.9, pulseR * 0.26, 8, elapsedSec * 5, '#fef08a', '#ffffff');
        } else if (meta.archetype === 'THUNDER_STUN_COLOSSUS') {
          // Naglfar Norse Rune Halo + Overhead Storm Lightning Strikes
          ctx.save();
          ctx.translate(muzzleX - 30, muzzleY - 12);
          ctx.rotate(elapsedSec * 3.5);
          ctx.strokeStyle = rgba(accentRgb, 0.88);
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 56 * chargeT + 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeRect(-38 * chargeT, -38 * chargeT, 76 * chargeT, 76 * chargeT);
          ctx.restore();
          drawJaggedLightning(ctx, muzzleX - 65, 8, muzzleX, muzzleY, Math.floor(elapsedSec * 14), accentHex, '#ffffff', 5, 24);
        } else if (meta.archetype === 'ATK_HAKI_BUFF' || meta.archetype === 'TRUE_CRIT_BARRAGE') {
          // Crackling Conqueror's Haki crimson-black lightning whips
          for (let h = 0; h < 4; h++) {
            const ang = (h / 4) * Math.PI * 2 + elapsedSec * 5.2;
            const ex = muzzleX + Math.cos(ang) * (58 + chargeT * 44);
            const ey = muzzleY + Math.sin(ang) * (44 + chargeT * 32);
            drawJaggedLightning(ctx, muzzleX - 35, muzzleY, ex, ey, h * 9 + Math.floor(elapsedSec * 15), accentHex, '#09030b', 5.5, 18);
          }
        } else if (meta.archetype === 'ARMOR_SHIELD_QUAKE') {
          // Moby Dick Gura-Gura atmospheric glass fracture crack lines
          drawGuraFractures(ctx, muzzleX + 22, muzzleY - 12, chargeT * 0.8, accentRgb);
        } else if (meta.archetype === 'POISON_ARMOR_BREAK') {
          // Polar Tang expanding cyan ROOM sphere dome
          ctx.save();
          ctx.strokeStyle = rgba(accentRgb, 0.85 * chargeT);
          ctx.fillStyle = rgba(accentRgb, 0.14 * chargeT);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(muzzleX + 12, muzzleY, 24 + chargeT * 78, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          // Going Merry / Queen Mama swirling anime energy spiral
          for (let s = 0; s < 5; s++) {
            const a = elapsedSec * 7 + s * 1.25;
            const sx = muzzleX + Math.cos(a) * (48 * (1 - chargeT * 0.7));
            const sy = muzzleY + Math.sin(a) * (36 * (1 - chargeT * 0.7));
            drawAnimeStar(ctx, sx, sy, 14, 5, 4, a, secondaryHex);
          }
        }
      }

      // 5. ACT 2 & 3 (0.28 -> 1.00): Ignition Flash, Firing Beam/Salvo & Ocean Detonations
      if (p >= 0.27) {
        const actT = clamp01((p - 0.27) / 0.73);

        if (meta.archetype === 'HEAVY_GAON_CANNON') {
          // Massive Golden-White Gaon Cannon Plasma Beam across right 65% of screen
          const beamGrow = easeOutExpo(actT / 0.16);
          const beamFade = actT > 0.72 ? 1 - (actT - 0.72) / 0.28 : 1;
          const beamW = (LOGICAL_W - muzzleX + 60) * beamGrow;
          const beamThick = (74 + Math.sin(elapsedSec * 45) * 8) * beamFade;

          const bGrad = ctx.createLinearGradient(muzzleX, muzzleY - beamThick, muzzleX, muzzleY + beamThick);
          bGrad.addColorStop(0, rgba(accentRgb, 0));
          bGrad.addColorStop(0.22, rgba(accentRgb, 0.82 * beamFade));
          bGrad.addColorStop(0.5, `rgba(255,255,255,${beamFade.toFixed(3)})`);
          bGrad.addColorStop(0.78, rgba(secondaryRgb, 0.86 * beamFade));
          bGrad.addColorStop(1, rgba(accentRgb, 0));
          ctx.fillStyle = bGrad;
          ctx.fillRect(muzzleX - 10, muzzleY - beamThick, beamW, beamThick * 2);

          // Concentric Mach Shock Rings riding down the beam
          for (let r = 0; r < 4; r++) {
            const ringProg = (actT * 2.2 + r * 0.24) % 1;
            const rx = muzzleX + 45 + ringProg * (LOGICAL_W - muzzleX - 40);
            ctx.strokeStyle = r % 2 === 0 ? `rgba(255,255,255,${((1 - ringProg) * beamFade).toFixed(3)})` : rgba(accentRgb, (1 - ringProg) * beamFade);
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(rx, muzzleY, 16, 46 + ringProg * 28, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          drawAnimeStar(ctx, muzzleX + 10, muzzleY, 68 * beamFade, 22 * beamFade, 10, elapsedSec * 7, '#ffffff', accentHex);
        } else if (meta.archetype === 'THUNDER_STUN_COLOSSUS') {
          // Ragnarok Triple Sky-to-Sea Thunder Lances + Ocean Electric Shock Rings
          const boltAlpha = actT > 0.75 ? 1 - (actT - 0.75) / 0.25 : 1;
          for (let b = 0; b < 3; b++) {
            const tx = LOGICAL_W * (0.58 + b * 0.14);
            const ty = 175 + (b % 2) * 28;
            drawJaggedLightning(ctx, muzzleX + 20, muzzleY - 40 + b * 20, tx, ty, b * 31 + Math.floor(elapsedSec * 18), accentHex, '#ffffff', 7.5 - b, 28);
            drawAnimeStar(ctx, tx, ty, 36 * boltAlpha, 12 * boltAlpha, 8, elapsedSec * 6 + b, secondaryHex, '#ffffff');
          }
        } else {
          // Broadside Multi-Cannon Salvo: 4–8 shells blazing across sky & detonating on right horizon
          for (let s = 0; s < shots.length; s++) {
            const shot = shots[s];
            const localT = clamp01((actT - shot.delayFrac) / 0.44);
            if (localT <= 0) continue;

            const sx0 = LOGICAL_W * shot.portXFrac - recoilT * 10;
            const sy0 = LOGICAL_H * shot.portYFrac;
            const sx1 = LOGICAL_W * shot.impactXFrac;
            const sy1 = LOGICAL_H * shot.impactYFrac;

            // Muzzle burst flash at cannon port launch (`localT < 0.35`)
            if (localT < 0.36) {
              const mFade = 1 - localT / 0.36;
              drawAnimeStar(ctx, sx0, sy0, 34 * mFade, 10 * mFade, 7, shot.seed, '#ffffff', accentHex);
            }

            if (localT < 0.82) {
              // In-flight cannonball / torpedo / Haki comet streaking with fiery trail
              const fly = easeOutCubic(localT / 0.82);
              const px = sx0 + (sx1 - sx0) * fly;
              const py = sy0 + (sy1 - sy0) * fly - Math.sin(fly * Math.PI) * 34;
              const tailX = px - (sx1 - sx0) * 0.18;
              const tailY = py - (sy1 - sy0) * 0.18 + 10;

              const trailGrad = ctx.createLinearGradient(tailX, tailY, px, py);
              trailGrad.addColorStop(0, rgba(accentRgb, 0));
              trailGrad.addColorStop(0.65, rgba(accentRgb, 0.9));
              trailGrad.addColorStop(1, '#ffffff');
              ctx.strokeStyle = trailGrad;
              ctx.lineWidth = 8;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(px, py);
              ctx.stroke();

              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(px, py, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }

            // Target Detonation Starburst + Shockwave Ring
            if (localT >= 0.7) {
              const boomT = clamp01((localT - 0.7) / 0.3);
              const boomFade = 1 - boomT;
              const r = 18 + boomT * 42;
              drawAnimeStar(ctx, sx1, sy1, r, r * 0.34, 9, shot.seed + boomT * 2, accentHex, '#ffffff');
              ctx.strokeStyle = `rgba(255,255,255,${boomFade.toFixed(3)})`;
              ctx.lineWidth = 3 * boomFade + 1;
              ctx.beginPath();
              ctx.arc(sx1, sy1, r * 1.15, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
          if (meta.archetype === 'ARMOR_SHIELD_QUAKE') {
            drawGuraFractures(ctx, LOGICAL_W * 0.78, LOGICAL_H * 0.48, clamp01((actT - 0.12) / 0.75), accentRgb);
          }
        }
      }

      // 6. Sharp 2-Frame Anime Ignition Impact Flash (p = 0.27 .. 0.34)
      if (p >= 0.27 && p <= 0.345) {
        const flashAmt = Math.sin(((p - 0.27) / 0.075) * Math.PI);
        ctx.fillStyle = `rgba(255,255,255,${(flashAmt * 0.72).toFixed(3)})`;
        ctx.fillRect(-16, -16, LOGICAL_W + 32, LOGICAL_H + 32);
      }

      // Un-flip text so Japanese/English SFX always reads left-to-right cleanly!
      ctx.restore();
      ctx.save();
      ctx.scale(dpr, dpr);

      if (p >= 0.32 && p <= 0.94) {
        const sfxPop = easeOutExpo((p - 0.32) / 0.12);
        const sfxFade = p > 0.82 ? 1 - (p - 0.82) / 0.12 : 1;
        const sfxX = isFlippedRight ? LOGICAL_W * 0.28 : LOGICAL_W * 0.72;
        const sfxY = 66;
        ctx.save();
        ctx.translate(sfxX, sfxY);
        ctx.rotate(isFlippedRight ? 0.06 : -0.06);
        ctx.scale(0.65 + sfxPop * 0.38, 0.65 + sfxPop * 0.38);
        ctx.globalAlpha = clamp01(sfxFade);
        ctx.font = '900 italic 30px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#070a14';
        ctx.strokeText(meta.mangaSfx, 0, 0);
        ctx.fillStyle = secondaryHex;
        ctx.fillText(meta.mangaSfx, 0, 0);
        ctx.restore();
      }

      // Cinema Top/Bottom Thin Letterbox Accent Bars
      ctx.fillStyle = 'rgba(4,7,18,0.88)';
      ctx.fillRect(0, 0, LOGICAL_W, 10);
      ctx.fillRect(0, LOGICAL_H - 10, LOGICAL_W, 10);
      ctx.fillStyle = rgba(accentRgb, 0.85);
      ctx.fillRect(0, 10, LOGICAL_W, 2);
      ctx.fillRect(0, LOGICAL_H - 12, LOGICAL_W, 2);

      ctx.restore();

      if (elapsedSec < durationSec && alive) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      alive = false;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [accentHex, secondaryHex, banner.id, banner.side, meta, previewMode, replayNonce]);

  const wrapperClass = previewMode
    ? 'fixed inset-0 z-[120] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in'
    : 'fixed inset-x-0 top-[9%] sm:top-[11%] z-30 flex flex-col items-center justify-center animate-banner-slam pointer-events-none px-3';

  return (
    <div
      key={`naval-cinema-${banner.id}-${replayNonce}`}
      data-testid="naval-barrage-cutin-banner"
      className={wrapperClass}
      onClick={previewMode ? onClose : undefined}
    >
      <div
        onClick={(e) => {
          if (previewMode) e.stopPropagation();
        }}
        className={`relative overflow-hidden rounded-2xl border-2 bg-[#050916]/96 shadow-[0_14px_48px_rgba(0,0,0,0.9)] ${
          previewMode ? 'w-full max-w-3xl pointer-events-auto' : 'w-full max-w-[680px]'
        }`}
        style={{
          borderColor: accentHex,
          boxShadow: `0 0 34px ${accentHex}70, inset 0 1px 0 rgba(255,255,255,0.22)`,
        }}
      >
        {/* Top Action Controls (Always non-blocking in live combat; interactive skip/close & replay) */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5 pointer-events-auto">
          {previewMode && (
            <button
              type="button"
              onClick={() => setReplayNonce((n) => n + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300/60 bg-slate-950/85 hover:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-amber-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Replay' : 'Phát Lại'}</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              aria-label={isEn ? 'Close naval cinema' : 'Đóng video pháo hạm'}
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-slate-950/85 hover:bg-rose-950/80 p-1 text-slate-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* 60 FPS Widescreen Sakuga Canvas */}
        <div className="relative w-full aspect-[760/280] bg-[#040817]">
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
          />
          <div className="absolute top-2.5 left-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-impact font-bold uppercase tracking-widest text-amber-200">
            <Film className="w-3 h-3 text-amber-300" />
            <span>
              {isEn ? 'FLAGSHIP BROADSIDE VIDEO' : 'VIDEO CHIẾN HẠM KHAI HỎA'}
            </span>
          </div>
        </div>

        {/* Bottom Flagship Title & Cannon Mechanic Strip */}
        <div className="flex items-center gap-3 px-4 py-2.5 border-t border-white/15 bg-gradient-to-r from-[#070d1f] via-[#0b1530] to-[#070d1f]">
          <div
            className="relative w-12 h-9 sm:w-14 sm:h-10 rounded-lg border overflow-hidden shrink-0 flex items-center justify-center"
            style={{
              borderColor: `${accentHex}cc`,
              backgroundColor: `${accentHex}22`,
              color: accentHex,
            }}
          >
            <Anchor className="w-5 h-5 opacity-85" />
            <img
              src={meta.imagePath}
              alt={localizedShipName}
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0">
            <div
              className="flex flex-wrap items-center gap-2 text-[10px] font-impact font-bold uppercase tracking-[0.16em]"
              style={{ color: accentHex }}
            >
              <span>
                {banner.side === 'p1'
                  ? isEn
                    ? '⚓ TEAM 1 FLAGSHIP · 100% SHIP RAGE'
                    : '⚓ KỲ HẠM ĐỘI 1 · 100% NỘ PHÁO'
                  : isEn
                    ? '⚓ RIVAL FLAGSHIP · 100% SHIP RAGE'
                    : '⚓ KỲ HẠM ĐỐI PHƯƠNG · 100% NỘ PHÁO'}
              </span>
              <span className="px-1.5 py-[1px] rounded border border-white/25 bg-slate-950/90 text-white">
                {localizedRoleBadge}
              </span>
            </div>
            <div
              className="mt-0.5 font-display text-sm sm:text-lg font-black uppercase tracking-wide truncate manga-stroke"
              style={{ color: accentHex }}
            >
              ⚓ {localizedShipName.toUpperCase()} · LV.{banner.level}{' '}
              {isEn ? 'FIRES:' : 'KHAI HỎA:'}{' '}
              <span className="text-white">{localizedCannonName.toUpperCase()}!</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
