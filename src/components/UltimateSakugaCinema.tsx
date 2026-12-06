import { useEffect, useRef, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { CharacterId, CinematicCutInState, Gear4SubMode } from '../game/types';
import { getCharacterSpec } from '../game/specsLoader';
import { resolveUltimateVideoUrl } from '../game/UniversalAnimeModelLoader';
import { getCharacterPortraitSrc } from './FighterEmblem';

interface UltimateSakugaCinemaProps {
  cinematic: CinematicCutInState;
  isTraining: boolean;
  onSkip: () => void;
  previewMode?: boolean;
}

const CUTSCENE_DURATION = 1.48;

export type SakugaVariantId =
  | 'luffy_base_red_roc'
  | 'luffy_gear2_overdrive'
  | 'luffy_gear3_elephant_gatling'
  | 'luffy_gear4_king_kong'
  | 'luffy_gear4_king_cobra'
  | 'luffy_gear5_bajrang'
  | 'zoro_base_sanzen'
  | 'zoro_asura_nine'
  | 'zoro_koh_dragon'
  | 'sanji_base_spectre'
  | 'sanji_diable_hell'
  | 'sanji_ifrit_plasma'
  | 'kaido_base_ragnaraku'
  | 'kaido_hybrid_bagua'
  | 'kaido_dragon_breath'
  | 'kaido_flame_dragon'
  | 'whitebeard_quake_shatter'
  | 'marco_blue_phoenix'
  | 'doflamingo_birdcage_godthread'
  | 'sovereign_kamusari'
  | 'garp_galaxy_impact'
  | 'law_kroom_puncture'
  | 'akainu_ryusei_kazan'
  | 'kizaru_yasakani'
  | 'aokiji_ice_age'
  | 'thunder_storm_nova';

export function resolveSakugaVariant(
  characterId: CharacterId,
  formIndex: number,
  subMode: Gear4SubMode
): SakugaVariantId {
  if (characterId === 'luffy') {
    if (formIndex === 1) return 'luffy_gear2_overdrive';
    if (formIndex === 2) return 'luffy_gear3_elephant_gatling';
    if (formIndex === 3) {
      return subMode === 'snakeman' ? 'luffy_gear4_king_cobra' : 'luffy_gear4_king_kong';
    }
    if (formIndex >= 4) return 'luffy_gear5_bajrang';
    return 'luffy_base_red_roc';
  }
  if (characterId === 'zoro') {
    if (formIndex === 1) return 'zoro_asura_nine';
    if (formIndex >= 2) return 'zoro_koh_dragon';
    return 'zoro_base_sanzen';
  }
  if (characterId === 'sanji') {
    if (formIndex === 1) return 'sanji_diable_hell';
    if (formIndex >= 2) return 'sanji_ifrit_plasma';
    return 'sanji_base_spectre';
  }
  if (characterId === 'kaido') {
    if (formIndex === 1) return 'kaido_hybrid_bagua';
    if (formIndex === 2) return 'kaido_dragon_breath';
    if (formIndex >= 3) return 'kaido_flame_dragon';
    return 'kaido_base_ragnaraku';
  }
  if (characterId === 'whitebeard_quake') return 'whitebeard_quake_shatter';
  if (characterId === 'marco_phoenix') return 'marco_blue_phoenix';
  if (characterId === 'doflamingo_string') return 'doflamingo_birdcage_godthread';
  if (characterId === 'shanks_crimson' || characterId === 'roger_king') return 'sovereign_kamusari';
  if (characterId === 'garp_fist') return 'garp_galaxy_impact';
  if (characterId === 'law_surgeon') return 'law_kroom_puncture';
  if (characterId === 'akainu_magma') return 'akainu_ryusei_kazan';
  if (characterId === 'kizaru_light') return 'kizaru_yasakani';
  if (characterId === 'aokiji_frost' || characterId === 'brook_soul') return 'aokiji_ice_age';
  return 'thunder_storm_nova';
}

function drawRadialSpeedLines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  count: number,
  innerR: number,
  outerR: number,
  phase: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const baseAngle = (i / count) * Math.PI * 2 + phase * 0.35;
    const jitter = Math.sin(i * 19.7 + phase * 18) * 0.02;
    const a = baseAngle + jitter;
    const spread = 0.012 + ((i * 7) % 5) * 0.005;
    const r0 = innerR * (0.78 + ((i * 13 + Math.floor(phase * 30)) % 7) * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a - spread) * outerR, cy + Math.sin(a - spread) * outerR);
    ctx.lineTo(cx + Math.cos(a + spread) * outerR, cy + Math.sin(a + spread) * outerR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawHakiLightningBolt2D(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  coreColor: string,
  glowColor: string,
  width: number
): void {
  const segs = 7;
  const pts: Array<[number, number]> = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const nx = -dy / (Math.hypot(dx, dy) || 1);
  const ny = dx / (Math.hypot(dx, dy) || 1);

  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jag = Math.sin(seed * 13.3 + i * 9.1) * 28 * Math.sin(t * Math.PI);
    pts.push([x0 + dx * t + nx * jag, y0 + dy * t + ny * jag]);
  }
  pts.push([x1, y1]);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = width * 2.4;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.strokeStyle = coreColor;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
  ctx.restore();
}

function drawAnimeColossalFist(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isGear5: boolean,
  accent: string,
  impactBW: boolean,
  t: number,
  rotAngle = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotAngle);
  ctx.scale(scale, scale);

  ctx.fillStyle = impactBW ? '#000000' : isGear5 ? '#f8fafc' : '#16071c';
  ctx.strokeStyle = impactBW ? '#ffffff' : isGear5 ? '#fef08a' : accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, 95);
  ctx.quadraticCurveTo(-55, 45, -76, 12);
  ctx.lineTo(76, 12);
  ctx.quadraticCurveTo(55, 45, 18, 95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let r = 0; r < 3; r++) {
    const ringR = 96 + r * 26 + ((t * 160) % 24);
    ctx.strokeStyle = impactBW
      ? r % 2 === 0
        ? '#ffffff'
        : '#000000'
      : r === 0
        ? '#ffffff'
        : accent;
    ctx.lineWidth = 4 - r;
    ctx.beginPath();
    ctx.ellipse(0, 0, ringR * 1.15, ringR * 0.85, t * 5 + r, 0, Math.PI * 1.65);
    ctx.stroke();
  }

  const fistGrad = ctx.createRadialGradient(-22, -26, 10, 0, 0, 105);
  if (impactBW) {
    fistGrad.addColorStop(0, '#ffffff');
    fistGrad.addColorStop(0.55, '#ffffff');
    fistGrad.addColorStop(1, '#000000');
  } else if (isGear5) {
    fistGrad.addColorStop(0, '#ffffff');
    fistGrad.addColorStop(0.45, '#fef08a');
    fistGrad.addColorStop(0.82, '#3b0764');
    fistGrad.addColorStop(1, '#09030f');
  } else {
    fistGrad.addColorStop(0, '#fb7185');
    fistGrad.addColorStop(0.28, '#9f1239');
    fistGrad.addColorStop(0.68, '#1e0826');
    fistGrad.addColorStop(1, '#07030c');
  }

  ctx.fillStyle = fistGrad;
  ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.roundRect(-92, -74, 184, 146, 36);
  ctx.fill();
  ctx.stroke();

  const fingerW = 41;
  for (let f = 0; f < 4; f++) {
    const fx = -82 + f * 42;
    const fy = -58 + Math.abs(f - 1.5) * 5;
    ctx.fillStyle = impactBW ? '#000000' : isGear5 ? '#1e1b4b' : '#120518';
    ctx.strokeStyle = impactBW ? '#ffffff' : isGear5 ? '#fef08a' : '#fb7185';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(fx, fy, fingerW, 84, 15);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = impactBW ? '#ffffff' : isGear5 ? '#ffffff' : '#fda4af';
    ctx.beginPath();
    ctx.roundRect(fx + 7, fy + 10, fingerW - 16, 18, 7);
    ctx.fill();
  }

  ctx.fillStyle = impactBW ? '#ffffff' : isGear5 ? '#fef9c3' : '#2a0926';
  ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-72, 14, 122, 42, 18);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawElephantGatlingBarrage(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  accent: string,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  // Relentless multi-fist Bone-Balloon barrage slamming across the screen from all angles!
  const fistCount = isCut3 ? 11 : 7;
  for (let i = 0; i < fistCount; i++) {
    const cycle = (p * 3.4 + i * 0.21) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const laneY = H * (0.2 + ((i * 0.29) % 0.65));
    const startX = side < 0 ? -120 : W + 120;
    const targetX = W * (0.5 + side * (0.08 + (i % 3) * 0.11));
    const fx = startX + (targetX - startX) * Math.min(1, cycle * 1.35);
    const fy = laneY + Math.sin(t * 24 + i) * 14;
    const scale = (0.38 + cycle * (isCut3 ? 0.85 : 0.48)) * (i === fistCount - 1 && isCut3 ? 1.35 : 1);

    // Elastic stretching Haki arm trailing behind each giant Elephant fist
    ctx.save();
    ctx.strokeStyle = impactBW ? '#ffffff' : '#1e0826';
    ctx.lineWidth = 26 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, laneY + side * 40);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.strokeStyle = impactBW ? '#000000' : '#ef4444';
    ctx.lineWidth = 6 * scale;
    ctx.stroke();
    ctx.restore();

    drawAnimeColossalFist(ctx, fx, fy, scale, false, accent, impactBW, t + i * 0.3, side * 0.22);

    // Shockwave burst ring where fist slams!
    if (cycle > 0.55) {
      const rp = (cycle - 0.55) / 0.45;
      ctx.save();
      ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
      ctx.globalAlpha = (1 - rp) * 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx, fy, 45 + rp * 130, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawWhitebeardQuakeFractures(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  // Twin glowing white-cyan Gura Gura compression bubbles
  const orbR = 46 + p * 64;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, orbR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, impactBW ? '#ffffff' : '#7dd3fc');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, orbR, 0, Math.PI * 2);
  ctx.fill();

  // Iconic fractured-glass cracks tearing open empty air across the entire screen!
  const crackRays = 14;
  ctx.save();
  ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 12;
  for (let i = 0; i < crackRays; i++) {
    const ang = (i / crackRays) * Math.PI * 2 + 0.14;
    const maxLen = (240 + (i % 3) * 110) * Math.min(1, p * 1.45);
    ctx.lineWidth = i % 2 === 0 ? 5.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 1; s <= 4; s++) {
      const dist = (maxLen * s) / 4;
      const jag = Math.sin(i * 7.1 + s * 4.3 + Math.floor(t * 2)) * 22;
      ctx.lineTo(
        cx + Math.cos(ang) * dist - Math.sin(ang) * jag,
        cy + Math.sin(ang) * dist + Math.cos(ang) * jag
      );
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawMarcoPhoenixWings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  for (const side of [-1, 1]) {
    for (let p = 0; p < 7; p++) {
      ctx.save();
      ctx.rotate(side * (0.22 + p * 0.19) + Math.sin(t * 14 + p) * 0.05);
      ctx.fillStyle = impactBW ? '#ffffff' : p % 2 === 0 ? '#06b6d4' : '#fde047';
      ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 120, -78, side * (250 - p * 16), -18);
      ctx.quadraticCurveTo(side * 110, 26, 0, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.fillStyle = impactBW ? '#000000' : '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoflamingoGodThreads(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  // Razor Birdcage intersecting lattice web
  ctx.strokeStyle = impactBW ? '#ffffff' : 'rgba(244, 114, 182, 0.72)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const x = (W / 11) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(W - x * 0.65, H);
    ctx.stroke();
  }
  // 16 Converging Holy Thread Haki Lances piercing straight toward center!
  const count = 16;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const outer = 520;
    const inner = isCut3 ? Math.max(18, 220 * (1 - p)) : 280 - p * 120;
    const sx = W * 0.5 + Math.cos(ang) * outer;
    const sy = H * 0.5 + Math.sin(ang) * outer * 0.65;
    const ex = W * 0.5 + Math.cos(ang) * inner;
    const ey = H * 0.5 + Math.sin(ang) * inner * 0.65;
    ctx.strokeStyle = impactBW ? '#ffffff' : i % 2 === 0 ? '#f472b6' : '#fef08a';
    ctx.lineWidth = isCut3 ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();
}

function drawZoroDragonSlashShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  accent: string,
  impactBW: boolean,
  t: number,
  slashCount = 3
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  for (let idx = 0; idx < slashCount; idx++) {
    const ang = ((idx / slashCount) - 0.5) * Math.PI * 0.92;
    ctx.save();
    ctx.rotate(ang + Math.sin(t * 20 + idx) * 0.04);
    ctx.fillStyle = impactBW ? '#ffffff' : idx % 2 === 0 ? accent : '#ffffff';
    ctx.strokeStyle = impactBW ? '#000000' : '#dc2626';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-260, 0);
    ctx.quadraticCurveTo(0, -34, 260, 0);
    ctx.quadraticCurveTo(0, 34, -260, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = impactBW ? '#ffffff' : '#bbf7d0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSanjiBlazingKickShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isIfrit: boolean,
  impactBW: boolean,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const outerHex = isIfrit ? '#0284c7' : '#ea580c';
  const innerHex = isIfrit ? '#e0f2fe' : '#fef08a';

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2 + t * 11);
    ctx.fillStyle = impactBW ? (i % 2 === 0 ? '#ffffff' : '#000000') : i % 2 === 0 ? outerHex : innerHex;
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.quadraticCurveTo(95, -52, 138, 0);
    ctx.quadraticCurveTo(85, 36, 28, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = impactBW ? '#000000' : '#090d16';
  ctx.strokeStyle = impactBW ? '#ffffff' : innerHex;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(-44, -84, 88, 168, 38);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = impactBW ? '#ffffff' : innerHex;
  ctx.beginPath();
  ctx.arc(0, -24, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKaidoKanaboCrashShot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  isMagma: boolean,
  impactBW: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = impactBW ? '#000000' : isMagma ? '#7c2d12' : '#18181b';
  ctx.strokeStyle = impactBW ? '#ffffff' : isMagma ? '#fde047' : '#ef4444';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = impactBW ? '#ffffff' : isMagma ? '#fb923c' : '#52525b';
    ctx.strokeStyle = impactBW ? '#000000' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -80);
    ctx.lineTo(0, -128);
    ctx.lineTo(16, -80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = impactBW ? '#ffffff' : isMagma ? '#fef08a' : '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKizaruLaserRain(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean
): void {
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const startX = -100 + i * 85;
    const len = 340 + p * 260;
    ctx.strokeStyle = impactBW ? '#ffffff' : '#fef08a';
    ctx.lineWidth = i % 3 === 0 ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(startX, -20);
    ctx.lineTo(startX + len * 0.72, -20 + len * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGarpGalaxyImpact(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Expanding concentric violet-gold Conqueror Haki shock-sphere + black-red lightning dome
  const rings = isCut3 ? 5 : 3;
  for (let r = 0; r < rings; r++) {
    const radius = (55 + p * (isCut3 ? 280 : 165)) * (0.45 + r * 0.22);
    ctx.strokeStyle = impactBW
      ? '#ffffff'
      : r % 2 === 0
        ? '#facc15'
        : '#a855f7';
    ctx.lineWidth = Math.max(2, (isCut3 ? 8 : 5) - r);
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 1.25, radius * 0.75, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Central iron Haki shock core
  const coreR = isCut3 ? 72 + p * 48 : 42 + p * 24;
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, coreR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, impactBW ? '#ffffff' : '#fde047');
  grad.addColorStop(0.8, impactBW ? '#000000' : '#7e22ce');
  grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();

  // Shattering ground crater spokes
  if (isCut3) {
    ctx.strokeStyle = impactBW ? '#000000' : '#ef4444';
    ctx.lineWidth = 4.5;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 36);
      ctx.lineTo(cx + Math.cos(a) * (160 + p * 170), cy + Math.sin(a) * (110 + p * 100));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLawKroomPuncture(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Translucent cyan ROOM surgical dome hemisphere
  const domeR = isCut3 ? 250 + p * 120 : 110 + p * 130;
  const domeGrad = ctx.createRadialGradient(cx, cy, domeR * 0.15, cx, cy, domeR);
  domeGrad.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
  domeGrad.addColorStop(0.75, 'rgba(6, 182, 212, 0.28)');
  domeGrad.addColorStop(1, impactBW ? '#ffffff' : 'rgba(103, 232, 249, 0.85)');
  ctx.fillStyle = domeGrad;
  ctx.strokeStyle = impactBW ? '#ffffff' : '#67e8f9';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Massive glowing cyan K-ROOM Kikoku blade piercing straight through!
  const bladeLen = isCut3 ? W * (0.45 + p * 0.65) : W * (0.28 + p * 0.35);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.fillStyle = impactBW ? '#ffffff' : '#0891b2';
  ctx.fillRect(-bladeLen * 0.55, -20, bladeLen, 40);
  ctx.fillStyle = '#ecfeff';
  ctx.fillRect(-bladeLen * 0.55, -8, bladeLen, 16);
  // T-guard hilt
  ctx.fillStyle = impactBW ? '#000000' : '#facc15';
  ctx.fillRect(-bladeLen * 0.48, -42, 16, 84);
  ctx.restore();
  ctx.restore();
}

function drawAkainuRyuseiKazan(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  ctx.save();
  const meteors = isCut3 ? 11 : 7;
  for (let i = 0; i < meteors; i++) {
    const lane = ((p * 1.45 + i * 0.19) % 1);
    const sx = W * (0.06 + ((i * 0.17) % 0.88));
    const sy = -45;
    const ex = sx + lane * 260;
    const ey = sy + lane * (H + 90);
    const r = (isCut3 ? 28 : 20) + (i % 3) * 8;

    // Molten magma trail
    const trailGrad = ctx.createLinearGradient(sx, sy, ex, ey);
    trailGrad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    trailGrad.addColorStop(0.65, impactBW ? '#ffffff' : '#ea580c');
    trailGrad.addColorStop(1, '#fef08a');
    ctx.strokeStyle = trailGrad;
    ctx.lineWidth = r * 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 95, ey - 75);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Burning magma fist meteor head
    ctx.fillStyle = impactBW ? '#ffffff' : '#dc2626';
    ctx.strokeStyle = impactBW ? '#000000' : '#fef08a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawAokijiIceAge(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const shardCount = isCut3 ? 14 : 9;
  for (let i = 0; i < shardCount; i++) {
    const ang = (i / shardCount) * Math.PI * 2;
    const reach = (isCut3 ? 220 + p * 180 : 120 + p * 110) * (0.78 + (i % 3) * 0.14);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = impactBW
      ? i % 2 === 0
        ? '#ffffff'
        : '#000000'
      : i % 2 === 0
        ? '#67e8f9'
        : '#e0f2fe';
    ctx.strokeStyle = impactBW ? '#000000' : '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(reach * 0.65, -24);
    ctx.lineTo(reach, 0);
    ctx.lineTo(reach * 0.65, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Crystalline frost core starburst
  ctx.fillStyle = impactBW ? '#ffffff' : 'rgba(224, 242, 254, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, isCut3 ? 46 + p * 30 : 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKaidoHybridBagua(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  ctx.save();
  const beamY = H * 0.5;
  const sweepX = W * Math.min(1.15, (isCut3 ? 0.25 : 0.1) + p * 1.15);
  // Hyper-speed horizontal violet-crimson Conqueror Haki dash streak
  const streakGrad = ctx.createLinearGradient(0, beamY, sweepX, beamY);
  streakGrad.addColorStop(0, 'rgba(147, 51, 234, 0)');
  streakGrad.addColorStop(0.55, impactBW ? '#ffffff' : '#9333ea');
  streakGrad.addColorStop(1, '#f43f5e');
  ctx.fillStyle = streakGrad;
  ctx.fillRect(0, beamY - (isCut3 ? 44 : 26), sweepX, isCut3 ? 88 : 52);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, beamY - 7, sweepX, 14);

  // Conqueror sparks streaking sideways
  for (let i = 0; i < 5; i++) {
    drawHakiLightningBolt2D(
      ctx,
      Math.max(0, sweepX - 360),
      beamY + (i - 2) * 32,
      sweepX,
      beamY + Math.sin(t * 20 + i) * 45,
      t * 14 + i,
      impactBW ? '#000000' : '#f43f5e',
      '#a855f7',
      4.5
    );
  }
  ctx.restore();
}

function drawKaidoFlameDragonFinisher(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  isMagma: boolean,
  impactBW: boolean,
  t: number
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  const outer = impactBW ? '#ffffff' : isMagma ? '#ea580c' : '#0284c7';
  const inner = impactBW ? '#000000' : isMagma ? '#fef08a' : '#bae6fd';
  // Swirling coiled dragon flame / Bolo Breath beam engulfing lens
  for (let i = 0; i < 6; i++) {
    const r = (95 + i * 32) * (0.7 + p * 0.55);
    ctx.strokeStyle = i % 2 === 0 ? outer : inner;
    ctx.lineWidth = 14 - i * 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, t * 4 + i, t * 4 + i + Math.PI * 1.35);
    ctx.stroke();
  }
  const core = ctx.createRadialGradient(cx, cy, 12, cx, cy, 120 + p * 65);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.45, inner);
  core.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 120 + p * 65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThunderStormNova(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  p: number,
  accent: string,
  impactBW: boolean,
  t: number,
  isCut3: boolean
): void {
  const cx = W * 0.5;
  const cy = H * 0.5;
  ctx.save();
  // Character-accented forked sky lightning bolts converging into a cosmic nova burst!
  const boltCount = isCut3 ? 8 : 5;
  for (let i = 0; i < boltCount; i++) {
    const sx = (W / (boltCount + 1)) * (i + 1);
    const sy = i % 2 === 0 ? -10 : H + 10;
    drawHakiLightningBolt2D(
      ctx,
      sx,
      sy,
      cx,
      cy,
      t * 16 + i * 2.3,
      '#ffffff',
      impactBW ? '#ffffff' : accent,
      isCut3 ? 6 : 4
    );
  }
  const novaR = (isCut3 ? 72 + p * 95 : 44 + p * 38);
  const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, novaR);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, impactBW ? '#ffffff' : accent);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, novaR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function UltimateSakugaCinema({
  cinematic,
  isTraining,
  onSkip,
  previewMode = false,
}: UltimateSakugaCinemaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitImgRef = useRef<HTMLImageElement | null>(null);
  const cinematicRef = useRef(cinematic);
  cinematicRef.current = cinematic;
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);

  const showSakuga = previewMode || cinematic.elapsed < CUTSCENE_DURATION;

  useEffect(() => {
    let cancelled = false;
    let revokeUrl: string | null = null;
    const spec = getCharacterSpec(cinematic.characterId);
    const form = spec.forms[cinematic.formIndex] ?? spec.forms[0];
    const formKey =
      cinematic.characterId === 'luffy' && cinematic.formIndex === 3
        ? `luffy_gear4_${cinematic.subMode}`
        : form.id;

    // Preload real crisp anime portrait for Cut 1 manga cut-in
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = getCharacterPortraitSrc(cinematic.characterId, cinematic.isGear5, formKey);
    img.onload = () => {
      if (!cancelled) portraitImgRef.current = img;
    };

    void resolveUltimateVideoUrl(cinematic.characterId, formKey).then((res) => {
      if (cancelled) {
        if (res?.revokeOnEnd) URL.revokeObjectURL(res.url);
        return;
      }
      if (res) {
        if (res.revokeOnEnd) revokeUrl = res.url;
        setCustomVideoUrl(res.url);
      } else {
        setCustomVideoUrl(null);
      }
    });

    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [cinematic.characterId, cinematic.formIndex, cinematic.subMode, cinematic.isGear5]);

  useEffect(() => {
    if (!showSakuga || customVideoUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const mountMs = performance.now() - (previewMode ? 0 : cinematicRef.current.elapsed * 1000);

    const renderFrame = (nowMs: number) => {
      const c = cinematicRef.current;
      const rawSec = (nowMs - mountMs) / 1000;
      const t = previewMode ? rawSec % CUTSCENE_DURATION : Math.min(CUTSCENE_DURATION, Math.max(0, rawSec));
      const W = canvas.width;
      const H = canvas.height;
      const variant = resolveSakugaVariant(c.characterId, c.formIndex, c.subMode);

      const impactBW = (t >= 1.22 && t <= 1.29) || (t >= 1.36 && t <= 1.43);
      const shakeAmp = t > 0.92 ? (t - 0.92) * 34 : t < 0.14 ? 8 : 3;
      const sx = Math.sin(t * 95) * shakeAmp;
      const sy = Math.cos(t * 113) * shakeAmp * 0.7;

      ctx.save();
      if (impactBW) {
        ctx.fillStyle = t >= 1.36 ? '#ffffff' : '#000000';
        ctx.fillRect(0, 0, W, H);
      } else {
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#05070f');
        bg.addColorStop(0.55, '#13091f');
        bg.addColorStop(1, '#070a14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.translate(sx, sy);

      // =========================================================================
      // CUT 1 (0.00s – 0.40s): REAL ANIME PORTRAIT DIAGONAL CUT-IN & HAKI FLARE
      // =========================================================================
      if (t < 0.4) {
        const p = t / 0.4;
        drawRadialSpeedLines(ctx, W * 0.52, H * 0.48, 56, 90, 620, t, c.accent, 0.44);

        ctx.save();
        ctx.translate(W * 0.5, H * 0.5);
        ctx.rotate(-0.06);
        ctx.beginPath();
        ctx.rect(-480, -82, 960, 164);
        ctx.clip();

        ctx.fillStyle = '#090d1a';
        ctx.fillRect(-480, -82, 960, 164);

        const portrait = portraitImgRef.current;
        if (portrait && portrait.naturalWidth > 0) {
          const slideX = -180 + p * 60;
          const imgW = 360;
          const imgH = (portrait.naturalHeight / portrait.naturalWidth) * imgW;
          ctx.drawImage(portrait, slideX, -imgH * 0.34, imgW, imgH);
        }

        // Conqueror's Haki slash flare across the cut-in strip
        ctx.fillStyle = c.accent;
        ctx.globalAlpha = 0.72 * (1 - p * 0.4);
        ctx.fillRect(-480, -6, 960, 12);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = c.accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(-480, -82, 960, 164);
        ctx.restore();

        drawHakiLightningBolt2D(ctx, 80, 40, W - 90, H - 50, t * 8, '#09090b', c.accent, 4);
      }

      // =========================================================================
      // CUT 2 (0.40s – 0.90s): FORM-SPECIFIC ANIME WIND-UP / CHOREOGRAPHY
      // =========================================================================
      else if (t < 0.9) {
        const p = (t - 0.4) / 0.5;
        drawRadialSpeedLines(ctx, W * 0.45, H * 0.52, 64, 70, 680, t, c.accent, 0.5);

        switch (variant) {
          case 'luffy_gear3_elephant_gatling':
            // Thumb-blow puff followed by rapid Elephant Gatling ramp-up!
            drawElephantGatlingBarrage(ctx, W, H, p, c.accent, false, t, false);
            break;
          case 'luffy_gear2_overdrive':
            // Pink steam afterimage zigzags + horizontal Red Hawk fire charge
            for (let a = 0; a < 4; a++) {
              ctx.fillStyle = `rgba(251, 113, 133, ${0.25 + a * 0.16})`;
              ctx.beginPath();
              ctx.arc(W * (0.15 + a * 0.18 + p * 0.12), H * (0.5 + (a % 2 === 0 ? -0.14 : 0.14)), 42, 0, Math.PI * 2);
              ctx.fill();
            }
            drawAnimeColossalFist(ctx, W * (0.35 + p * 0.42), H * 0.5, 0.8 + p * 0.4, false, '#f97316', false, t, 0.15);
            break;
          case 'luffy_gear4_king_cobra': {
            // Snakeman: rapid sharp TRIANGLE-BEND zigzag Black Mamba fist rain from above + glowing magenta-crimson King Cobra coil!
            const cobraX = W * (0.58 + p * 0.3);
            const cobraY = H * 0.5;
            const triangleBends: Array<[number, number]> = [
              [36, H * 0.84],
              [W * 0.22, H * 0.12],
              [W * 0.44, H * 0.86],
              [W * 0.68, H * 0.14],
              [cobraX, cobraY],
            ];
            ctx.save();
            // Overhead raining Black Mamba fists deflecting off triangular sky vertices
            for (let m = 0; m < 6; m++) {
              const mx = W * (0.14 + m * 0.14);
              const peakY = H * (0.06 + (m % 2) * 0.08);
              const dropY = H * (0.24 + ((p * 1.45 + m * 0.19) % 0.78));
              ctx.strokeStyle = '#1f0312';
              ctx.lineWidth = 14;
              ctx.lineJoin = 'miter';
              ctx.beginPath();
              ctx.moveTo(mx - 48, H * 0.56);
              ctx.lineTo(mx, peakY);
              ctx.lineTo(mx + 18, dropY);
              ctx.stroke();
              ctx.strokeStyle = m % 2 === 0 ? '#f43f5e' : '#e879f9';
              ctx.lineWidth = 6;
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(mx + 18, dropY, 10, 0, Math.PI * 2);
              ctx.fill();
            }
            // Main angular King Cobra zigzag path
            ctx.strokeStyle = '#1a0210';
            ctx.lineWidth = 28;
            ctx.lineCap = 'butt';
            ctx.lineJoin = 'miter';
            ctx.beginPath();
            triangleBends.forEach(([bx, by], idx) => (idx === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)));
            ctx.stroke();
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = 13;
            ctx.stroke();
            ctx.strokeStyle = '#f0abfc';
            ctx.lineWidth = 4;
            ctx.stroke();
            // Sharp sonic triangle-ricochet bursts at each vertex
            for (let b = 1; b < triangleBends.length; b++) {
              const [nx, ny] = triangleBends[b];
              const ringR = 24 + ((p * 52 + b * 14) % 44);
              ctx.strokeStyle = b % 2 === 0 ? '#e879f9' : '#f43f5e';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(nx, ny, ringR, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, cobraX, cobraY, 0.72 + p * 0.48, false, '#e879f9', false, t, -0.14);
            break;
          }
          case 'luffy_gear5_bajrang': {
            // Colossal island-sized Bajrang Gun descending with golden-white Conqueror Haki lightning + shockwaves!
            const fistX = W * 0.52;
            const fistY = H * (0.14 + p * 0.34);
            const bajrangScale = (0.65 + p * 0.75) * 1.6;
            ctx.save();
            for (let s = 0; s < 4; s++) {
              const ringR = (110 + s * 48) * (0.65 + p * 0.55);
              ctx.strokeStyle = s % 2 === 0 ? '#ffffff' : '#fef08a';
              ctx.lineWidth = 6 - s;
              ctx.globalAlpha = 0.75 - s * 0.12;
              ctx.beginPath();
              ctx.ellipse(fistX, fistY, ringR * 1.45, ringR * 0.78, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            for (let b = 0; b < 6; b++) {
              const ang = (b / 6) * Math.PI * 2 + t * 4;
              drawHakiLightningBolt2D(
                ctx,
                fistX,
                fistY,
                fistX + Math.cos(ang) * 380,
                fistY + Math.sin(ang) * 210,
                t * 14 + b * 2.1,
                '#ffffff',
                '#fef08a',
                5
              );
            }
            drawAnimeColossalFist(ctx, fistX, fistY, bajrangScale, true, '#fef08a', false, t);
            break;
          }
          case 'luffy_gear4_king_kong': {
            // Boundman: colossal muscle-inflated King Kong Gun cannonball fist + thick white-crimson pressurized steam shock cones!
            const kx = W * 0.5;
            const ky = H * (0.14 + p * 0.36);
            ctx.save();
            // Pressurized white steam clouds puffing out from Boundman's inflated bicep
            for (let cIdx = 0; cIdx < 8; cIdx++) {
              const ang = (cIdx / 8) * Math.PI * 2 + t * 1.8;
              const cr = 105 + p * 90 + (cIdx % 2) * 28;
              ctx.fillStyle = 'rgba(248, 250, 252, 0.28)';
              ctx.beginPath();
              ctx.arc(kx + Math.cos(ang) * cr, ky + Math.sin(ang) * cr * 0.68, 34 + (cIdx % 3) * 12, 0, Math.PI * 2);
              ctx.fill();
            }
            // Heavy crimson-gold compression rings around King Kong fist
            for (let r = 0; r < 3; r++) {
              const rr = 110 + r * 44 + p * 40;
              ctx.strokeStyle = r === 0 ? '#ffffff' : r === 1 ? '#dc2626' : '#f59e0b';
              ctx.lineWidth = 7 - r * 1.5;
              ctx.beginPath();
              ctx.ellipse(kx, ky, rr * 1.28, rr * 0.78, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, kx, ky, 0.92 + p * 0.85, false, '#dc2626', false, t);
            break;
          }
          case 'luffy_base_red_roc':
            drawAnimeColossalFist(ctx, W * 0.55, H * (0.18 + p * 0.32), 0.65 + p * 0.75, c.isGear5, c.accent, false, t);
            break;
          case 'zoro_asura_nine':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.6 + p * 0.55, '#a855f7', false, t, 9);
            break;
          case 'zoro_koh_dragon':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.65 + p * 0.6, '#22c55e', false, t, 5);
            break;
          case 'zoro_base_sanzen':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.55, c.accent, false, t, 3);
            break;
          case 'sanji_base_spectre':
          case 'sanji_diable_hell':
          case 'sanji_ifrit_plasma':
            drawSanjiBlazingKickShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.65, variant === 'sanji_ifrit_plasma', false, t);
            break;
          case 'whitebeard_quake_shatter':
            drawWhitebeardQuakeFractures(ctx, W, H, p * 0.75, false, t);
            break;
          case 'marco_blue_phoenix':
            drawMarcoPhoenixWings(ctx, W * 0.5, H * 0.54, 0.65 + p * 0.5, false, t);
            break;
          case 'doflamingo_birdcage_godthread':
            drawDoflamingoGodThreads(ctx, W, H, p, false, false);
            break;
          case 'sovereign_kamusari':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, 0.65 + p * 0.6, c.accent, false, t, 3);
            break;
          case 'garp_galaxy_impact':
            drawGarpGalaxyImpact(ctx, W, H, p, false, t, false);
            break;
          case 'law_kroom_puncture':
            drawLawKroomPuncture(ctx, W, H, p, false, false);
            break;
          case 'akainu_ryusei_kazan':
            drawAkainuRyuseiKazan(ctx, W, H, p, false, false);
            break;
          case 'kizaru_yasakani':
            drawKizaruLaserRain(ctx, W, H, p, false);
            break;
          case 'aokiji_ice_age':
            drawAokijiIceAge(ctx, W, H, p, false, false);
            break;
          case 'kaido_hybrid_bagua':
            drawKaidoHybridBagua(ctx, W, H, p, false, t, false);
            break;
          case 'kaido_dragon_breath':
          case 'kaido_flame_dragon':
            // Horizontal dragon thermal/magma beam sweeping across the lens!
            ctx.fillStyle = variant === 'kaido_flame_dragon' ? '#ea580c' : '#f97316';
            ctx.fillRect(0, H * 0.36, W * (0.35 + p * 0.75), H * 0.28);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(0, H * 0.44, W * (0.35 + p * 0.75), H * 0.12);
            break;
          case 'kaido_base_ragnaraku':
            drawKaidoKanaboCrashShot(ctx, W * 0.5, H * 0.5, 0.55 + p * 0.65, false, false);
            break;
          case 'thunder_storm_nova':
          default:
            drawThunderStormNova(ctx, W, H, p, c.accent, false, t, false);
            break;
        }
        drawHakiLightningBolt2D(ctx, 110, H - 45, W - 110, 45, t * 12, '#09090b', c.accent, 5);
      }

      // =========================================================================
      // CUT 3 (0.90s – 1.48s): FULL-IMPACT SAKUGA FINISHER + TOEI B&W FRAMES
      // =========================================================================
      else {
        const p = (t - 0.9) / 0.58;
        const rushEase = p * p * (2.2 - 1.2 * p);
        const zoomScale = 0.48 + rushEase * 2.45;

        drawRadialSpeedLines(
          ctx,
          W * 0.5,
          H * 0.5,
          84,
          45,
          740,
          t * 2.4,
          impactBW ? (t >= 1.36 ? '#000000' : '#ffffff') : '#ffffff',
          impactBW ? 0.95 : 0.75
        );

        switch (variant) {
          case 'luffy_gear3_elephant_gatling':
            // Continuous giant Bone-Balloon fist storm pounding the camera!
            drawElephantGatlingBarrage(ctx, W, H, p, c.accent, impactBW, t * 1.4, true);
            break;
          case 'luffy_gear4_king_cobra': {
            // Converging zigzag crimson Snakeman cobra strikes + black-red impact rings!
            ctx.save();
            for (let s = 0; s < 4; s++) {
              const side = s % 2 === 0 ? -1 : 1;
              const startX = side < 0 ? -30 : W + 30;
              const startY = H * (0.15 + s * 0.22);
              const midX = W * (0.5 + side * 0.22);
              const midY = startY + (s < 2 ? 75 : -75);
              ctx.strokeStyle = impactBW ? '#ffffff' : '#1a0308';
              ctx.lineWidth = 18;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(startX, startY);
              ctx.lineTo(midX, midY);
              ctx.lineTo(W * 0.5, H * 0.52);
              ctx.stroke();
              ctx.strokeStyle = impactBW ? '#000000' : '#f43f5e';
              ctx.lineWidth = 8;
              ctx.stroke();
            }
            for (let r = 0; r < 4; r++) {
              const rr = 90 + r * 42 + p * 120;
              ctx.strokeStyle = impactBW
                ? r % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : r % 2 === 0
                  ? '#e11d48'
                  : '#090205';
              ctx.lineWidth = 6 - r;
              ctx.beginPath();
              ctx.arc(W * 0.5, H * 0.52, rr, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(ctx, W * 0.5, H * 0.52, zoomScale, false, '#f43f5e', impactBW, t);
            break;
          }
          case 'luffy_gear5_bajrang': {
            // Frame-filling colossal Bajrang Gun (scale * 1.6) + golden-white Conqueror Haki lightning & shockwaves!
            ctx.save();
            for (let s = 0; s < 5; s++) {
              const ringR = (130 + s * 55) * (0.55 + p * 0.85);
              ctx.strokeStyle = impactBW
                ? s % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : s % 2 === 0
                  ? '#ffffff'
                  : '#fef08a';
              ctx.lineWidth = Math.max(2, 8 - s);
              ctx.beginPath();
              ctx.ellipse(W * 0.5, H * 0.52, ringR * 1.5, ringR * 0.85, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            for (let b = 0; b < 8; b++) {
              const ang = (b / 8) * Math.PI * 2 + t * 6;
              drawHakiLightningBolt2D(
                ctx,
                W * 0.5,
                H * 0.52,
                W * 0.5 + Math.cos(ang) * 520,
                H * 0.52 + Math.sin(ang) * 280,
                t * 18 + b * 2.7,
                impactBW ? '#000000' : '#ffffff',
                impactBW ? '#ffffff' : '#fef08a',
                6.5
              );
            }
            drawAnimeColossalFist(
              ctx,
              W * 0.5,
              H * 0.52,
              zoomScale * 1.6,
              true,
              '#fef08a',
              impactBW,
              t
            );
            break;
          }
          case 'luffy_gear4_king_kong': {
            // Boundman Cut 3: Colossal balloon-pressurized King Kong Gun crater crush with billowing white steam rings!
            ctx.save();
            for (let s = 0; s < 5; s++) {
              const rr = (120 + s * 52) * (0.6 + p * 0.8);
              ctx.strokeStyle = impactBW
                ? s % 2 === 0
                  ? '#ffffff'
                  : '#000000'
                : s % 2 === 0
                  ? '#f8fafc'
                  : '#dc2626';
              ctx.lineWidth = Math.max(3, 9 - s);
              ctx.beginPath();
              ctx.ellipse(W * 0.5, H * 0.54, rr * 1.35, rr * 0.72, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
            drawAnimeColossalFist(
              ctx,
              W * 0.5,
              H * 0.52,
              zoomScale * 1.35,
              false,
              '#dc2626',
              impactBW,
              t
            );
            break;
          }
          case 'luffy_gear2_overdrive':
          case 'luffy_base_red_roc':
            drawAnimeColossalFist(
              ctx,
              W * 0.5,
              H * 0.52,
              zoomScale,
              c.isGear5,
              c.accent,
              impactBW,
              t
            );
            break;
          case 'zoro_asura_nine':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.92, '#a855f7', impactBW, t, 9);
            break;
          case 'zoro_koh_dragon':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.96, '#22c55e', impactBW, t, 5);
            break;
          case 'zoro_base_sanzen':
          case 'sovereign_kamusari':
            drawZoroDragonSlashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.95, c.accent, impactBW, t, 3);
            break;
          case 'sanji_base_spectre':
          case 'sanji_diable_hell':
          case 'sanji_ifrit_plasma':
            drawSanjiBlazingKickShot(
              ctx,
              W * 0.5,
              H * 0.5,
              zoomScale * 0.95,
              variant === 'sanji_ifrit_plasma',
              impactBW,
              t
            );
            break;
          case 'whitebeard_quake_shatter':
            drawWhitebeardQuakeFractures(ctx, W, H, 0.75 + p * 0.7, impactBW, t);
            break;
          case 'marco_blue_phoenix':
            drawMarcoPhoenixWings(ctx, W * 0.5, H * 0.52, zoomScale * 0.85, impactBW, t);
            break;
          case 'doflamingo_birdcage_godthread':
            drawDoflamingoGodThreads(ctx, W, H, p, impactBW, true);
            break;
          case 'garp_galaxy_impact':
            drawGarpGalaxyImpact(ctx, W, H, p, impactBW, t, true);
            break;
          case 'law_kroom_puncture':
            drawLawKroomPuncture(ctx, W, H, p, impactBW, true);
            break;
          case 'akainu_ryusei_kazan':
            drawAkainuRyuseiKazan(ctx, W, H, p, impactBW, true);
            break;
          case 'kizaru_yasakani':
            drawKizaruLaserRain(ctx, W, H, 1 + p, impactBW);
            break;
          case 'aokiji_ice_age':
            drawAokijiIceAge(ctx, W, H, p, impactBW, true);
            break;
          case 'kaido_hybrid_bagua':
            drawKaidoHybridBagua(ctx, W, H, p, impactBW, t, true);
            break;
          case 'kaido_dragon_breath':
            drawKaidoFlameDragonFinisher(ctx, W, H, p, false, impactBW, t);
            break;
          case 'kaido_flame_dragon':
            drawKaidoFlameDragonFinisher(ctx, W, H, p, true, impactBW, t);
            break;
          case 'kaido_base_ragnaraku':
            drawKaidoKanaboCrashShot(ctx, W * 0.5, H * 0.5, zoomScale * 0.95, false, impactBW);
            break;
          case 'thunder_storm_nova':
          default:
            drawThunderStormNova(ctx, W, H, p, c.accent, impactBW, t, true);
            break;
        }

        for (let b = 0; b < 4; b++) {
          const ang = (b / 4) * Math.PI * 2 + t * 5;
          drawHakiLightningBolt2D(
            ctx,
            W * 0.5,
            H * 0.5,
            W * 0.5 + Math.cos(ang) * 460,
            H * 0.5 + Math.sin(ang) * 240,
            t * 15 + b * 3.7,
            impactBW ? '#000000' : '#09090b',
            impactBW ? '#ffffff' : c.accent,
            5.5
          );
        }
      }

      ctx.fillStyle = c.accent;
      ctx.fillRect(0, 0, W, 5);
      ctx.fillRect(0, H - 5, W, 5);
      ctx.restore();

      if (previewMode || t < CUTSCENE_DURATION) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [showSakuga, customVideoUrl, cinematic.characterId, cinematic.formIndex, cinematic.subMode, cinematic.skillName, previewMode]);

  if (previewMode) {
    return (
      <div className="relative w-full h-full bg-[#05070f] overflow-hidden rounded-lg border border-amber-400/60">
        {customVideoUrl ? (
          <video
            src={customVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover block"
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={960}
            height={320}
            className="w-full h-full object-cover block"
          />
        )}
        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
          <span className="px-2.5 py-0.5 rounded bg-black/80 border border-amber-400/50 text-[11px] font-bold text-amber-200 truncate">
            {cinematic.skillName}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
          >
            Đóng Xem Thử
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        data-testid="cinematic-letterbox"
        className="fixed top-0 inset-x-0 h-[8vh] bg-[#05070d] border-b-2 border-amber-400/80 z-30 flex items-center justify-between px-5"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-impact uppercase tracking-[0.22em] text-amber-300 whitespace-nowrap">
            {cinematic.subtitle}
          </span>
        </div>
        {isTraining && (
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSkip();
            }}
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded bg-stone-900 hover:bg-stone-800 border border-amber-400/80 text-amber-300 text-xs font-impact uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Bỏ qua [Space]</span>
          </button>
        )}
      </div>

      <div className="fixed bottom-0 inset-x-0 h-[8vh] bg-[#05070d] border-t-2 border-amber-400/80 z-30 flex items-center justify-center px-5">
        <span className="font-display text-xl md:text-3xl font-black uppercase tracking-wider text-amber-300 manga-stroke truncate">
          {cinematic.skillName}
        </span>
      </div>

      {showSakuga && (
        <div
          data-testid="cinematic-cutin"
          className="fixed inset-x-0 top-[13vh] bottom-[51vh] z-30 flex items-center justify-center pointer-events-none px-3"
        >
          <div className="relative w-full max-w-5xl h-full max-h-[300px] bg-[#05070f] border-y-2 border-white/25 shadow-[0_18px_48px_rgba(0,0,0,0.92)] overflow-hidden rounded-sm">
            {customVideoUrl ? (
              <video
                src={customVideoUrl}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover block"
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={960}
                height={320}
                className="w-full h-full object-cover block"
              />
            )}
            <div className="absolute bottom-2 right-4 px-3 py-0.5 bg-[#05070d]/92 border border-amber-400/60">
              <span className="font-display text-lg md:text-2xl font-black uppercase tracking-wider text-amber-200 manga-stroke whitespace-nowrap">
                {cinematic.skillName}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
