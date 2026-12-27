import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { toast } from 'sonner';
import {
  Check,
  Copy,
  Crown,
  Download,
  Gift,
  Loader2,
  Share2,
  Sparkles,
  Ticket,
  TrendingUp,
  X,
} from 'lucide-react';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import {
  BOUNTY_RANK_TIERS,
  INITIAL_BOUNTY_ELO,
  PIRATE_KING_MIN_BOUNTY_THRESHOLD,
  formatBountyCompact,
  formatBountyFullPoster,
  getBountyTierMeta,
  getBountyTierProgress,
  type BountyRankTier,
} from '../../shared/combatConstants';
import { ASSETS } from '../game/assetsManifest';
import { useI18n } from '../i18n';
import { getLocalizedFighterName } from '../i18n/catalogLocalization';
import {
  liveOpsClient,
  sanitizeClientCustomAvatarUrl,
  type ClientUserProfile,
} from '../network/LiveOpsClient';
import {
  resolveAccountProgressionSummary,
  type ProfileWithAccountProgression,
} from '../network/progressionApi';
import { MAX_ACCOUNT_LEVEL } from '../../shared/accountProgressionCatalog';
import { firePirateCelebration } from '../utils/celebrationFx';
import { UserAvatarImage } from './AvatarPickerModal';
import { getCharacterPortraitSrc } from './FighterEmblem';

export interface WantedPosterModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  fighterId: FighterId;
  posterFrameId: string;
  referralCode: string;
  wins: number;
  customAvatarUrl?: string | null;
  accountLevel?: number;
}

type CanonicalPosterFrameId =
  | 'frame_parchment'
  | 'frame_yonko_crimson'
  | 'frame_vip_gold'
  | 'frame_nika_cloud'
  | 'frame_elbaf_runes'
  | 'frame_marine_justice';

interface PosterFrameTheme {
  id: CanonicalPosterFrameId;
  nameVi: string;
  nameEn: string;
  accentHex: string;
  outerBgStyle: React.CSSProperties;
  outerBorderColor: string;
  outerShadow: string;
  innerBgStyle: React.CSSProperties;
  innerBorderColor: string;
  portraitBorderColor: string;
  wantedColor: string;
  subHeaderColor: string;
  nameColor: string;
  bountyColor: string;
  footerColor: string;
  dividerColor: string;
  badgeClass: string;
  canvasStops: [string, string, string];
  canvasBorderOuter: string;
  canvasBorderInner: string;
  canvasTextPrimary: string;
  canvasTextSecondary: string;
  canvasBountyColor: string;
}

const POSTER_FRAME_THEMES: Record<CanonicalPosterFrameId, PosterFrameTheme> = {
  frame_parchment: {
    id: 'frame_parchment',
    nameVi: 'Giấy Truy Nã Cổ Điển',
    nameEn: 'Classic Marine Parchment',
    accentHex: '#d6b887',
    outerBgStyle: {
      background: 'linear-gradient(155deg, #d7b781 0%, #a98148 52%, #6e4b22 100%)',
    },
    outerBorderColor: '#4e2f12',
    outerShadow: '0 18px 42px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 240, 200, 0.45)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 35%, rgba(255,248,225,0.45) 0%, transparent 65%), linear-gradient(165deg, #f5e7c6 0%, #e4ca9a 56%, #c7a268 100%)',
    },
    innerBorderColor: '#3e2723',
    portraitBorderColor: '#291811',
    wantedColor: '#291811',
    subHeaderColor: '#3e2723',
    nameColor: '#24140d',
    bountyColor: '#291811',
    footerColor: '#4a2e1f',
    dividerColor: 'rgba(41, 24, 17, 0.38)',
    badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    canvasStops: ['#f4e6c4', '#e0c593', '#be9b63'],
    canvasBorderOuter: '#3e2723',
    canvasBorderInner: '#6b4226',
    canvasTextPrimary: '#291811',
    canvasTextSecondary: '#4a2e1f',
    canvasBountyColor: '#291811',
  },
  frame_yonko_crimson: {
    id: 'frame_yonko_crimson',
    nameVi: 'Viền Tứ Hoàng Hắc Hỏa',
    nameEn: 'Emperor Crimson Flame',
    accentHex: '#ef4444',
    outerBgStyle: {
      background: 'linear-gradient(160deg, #991b1b 0%, #450a0a 48%, #09060a 100%)',
    },
    outerBorderColor: '#ef4444',
    outerShadow:
      '0 0 28px rgba(220, 38, 38, 0.55), 0 18px 42px rgba(0, 0, 0, 0.85), inset 0 0 16px rgba(239, 68, 68, 0.4)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 24%, rgba(220, 38, 38, 0.28) 0%, transparent 58%), linear-gradient(170deg, #28090f 0%, #17060b 55%, #090508 100%)',
    },
    innerBorderColor: '#dc2626',
    portraitBorderColor: '#f87171',
    wantedColor: '#fef08a',
    subHeaderColor: '#fca5a5',
    nameColor: '#fff7ed',
    bountyColor: '#fbbf24',
    footerColor: '#fca5a5',
    dividerColor: 'rgba(248, 113, 113, 0.42)',
    badgeClass: 'border-red-500/55 bg-red-500/20 text-red-200',
    canvasStops: ['#2b0a10', '#18060b', '#090508'],
    canvasBorderOuter: '#dc2626',
    canvasBorderInner: '#fbbf24',
    canvasTextPrimary: '#fef08a',
    canvasTextSecondary: '#fca5a5',
    canvasBountyColor: '#fbbf24',
  },
  frame_vip_gold: {
    id: 'frame_vip_gold',
    nameVi: 'Khung Hoàng Kim Thẻ Tháng VIP',
    nameEn: 'Imperial VIP 24K Gold',
    accentHex: '#fbbf24',
    outerBgStyle: {
      background: 'linear-gradient(145deg, #fef9c3 0%, #f59e0b 38%, #b45309 74%, #fde047 100%)',
    },
    outerBorderColor: '#fef08a',
    outerShadow:
      '0 0 30px rgba(251, 191, 36, 0.52), 0 18px 42px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.75)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 18%, rgba(255, 253, 232, 0.7) 0%, transparent 55%), linear-gradient(160deg, #fdf3cd 0%, #efd27d 52%, #c99733 100%)',
    },
    innerBorderColor: '#78350f',
    portraitBorderColor: '#78350f',
    wantedColor: '#3a1b05',
    subHeaderColor: '#5c2b0a',
    nameColor: '#2d1404',
    bountyColor: '#3a1b05',
    footerColor: '#5c2b0a',
    dividerColor: 'rgba(120, 53, 15, 0.42)',
    badgeClass: 'border-yellow-300/65 bg-yellow-400/20 text-yellow-200',
    canvasStops: ['#fdf3ce', '#edd17d', '#c79532'],
    canvasBorderOuter: '#92400e',
    canvasBorderInner: '#fef08a',
    canvasTextPrimary: '#3a1b05',
    canvasTextSecondary: '#5c2b0a',
    canvasBountyColor: '#3a1b05',
  },
  frame_nika_cloud: {
    id: 'frame_nika_cloud',
    nameVi: 'Khung Mây Bạch Quang Nika',
    nameEn: 'Sun God Cloud Halo Frame',
    accentHex: '#fef08a',
    outerBgStyle: {
      background: 'linear-gradient(155deg, #ffffff 0%, #fef9c3 34%, #fde047 68%, #f59e0b 100%)',
    },
    outerBorderColor: '#fffbeb',
    outerShadow:
      '0 0 30px rgba(254, 240, 138, 0.58), 0 18px 42px rgba(0, 0, 0, 0.78), inset 0 0 14px rgba(255, 255, 255, 0.8)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 16%, rgba(255, 255, 255, 0.92) 0%, rgba(254, 249, 195, 0.45) 45%, transparent 72%), linear-gradient(170deg, #fffdf4 0%, #fef5c8 56%, #fbd36b 100%)',
    },
    innerBorderColor: '#d97706',
    portraitBorderColor: '#b45309',
    wantedColor: '#451a03',
    subHeaderColor: '#78350f',
    nameColor: '#3b1504',
    bountyColor: '#7c2d12',
    footerColor: '#78350f',
    dividerColor: 'rgba(180, 83, 9, 0.35)',
    badgeClass: 'border-amber-200/70 bg-amber-200/20 text-amber-100',
    canvasStops: ['#fffef6', '#fef3c7', '#f7cf63'],
    canvasBorderOuter: '#d97706',
    canvasBorderInner: '#ffffff',
    canvasTextPrimary: '#451a03',
    canvasTextSecondary: '#78350f',
    canvasBountyColor: '#7c2d12',
  },
  frame_elbaf_runes: {
    id: 'frame_elbaf_runes',
    nameVi: 'Khung Cổ Ngữ Cự Nhân Elbaf',
    nameEn: 'Elbaf Giant Runic Frame',
    accentHex: '#c084fc',
    outerBgStyle: {
      background: 'linear-gradient(155deg, #4c1d95 0%, #2e1065 46%, #0f0a1f 100%)',
    },
    outerBorderColor: '#c084fc',
    outerShadow:
      '0 0 28px rgba(168, 85, 247, 0.58), 0 18px 42px rgba(0, 0, 0, 0.85), inset 0 0 14px rgba(192, 132, 252, 0.4)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 25%, rgba(168, 85, 247, 0.26) 0%, transparent 60%), linear-gradient(170deg, #171130 0%, #1d1239 54%, #0b0818 100%)',
    },
    innerBorderColor: '#a855f7',
    portraitBorderColor: '#d8b4fe',
    wantedColor: '#f3e8ff',
    subHeaderColor: '#d8b4fe',
    nameColor: '#ffffff',
    bountyColor: '#fde047',
    footerColor: '#c4b5fd',
    dividerColor: 'rgba(192, 132, 252, 0.42)',
    badgeClass: 'border-purple-400/60 bg-purple-500/20 text-purple-200',
    canvasStops: ['#191233', '#221342', '#0b0818'],
    canvasBorderOuter: '#a855f7',
    canvasBorderInner: '#e9d5ff',
    canvasTextPrimary: '#f3e8ff',
    canvasTextSecondary: '#d8b4fe',
    canvasBountyColor: '#fde047',
  },
  frame_marine_justice: {
    id: 'frame_marine_justice',
    nameVi: 'Khung Công Lý Nguyên Soái',
    nameEn: 'Fleet Admiral Justice Gold',
    accentHex: '#60a5fa',
    outerBgStyle: {
      background: 'linear-gradient(155deg, #1d4ed8 0%, #0f2952 50%, #071329 100%)',
    },
    outerBorderColor: '#fbbf24',
    outerShadow:
      '0 0 26px rgba(96, 165, 250, 0.5), 0 18px 42px rgba(0, 0, 0, 0.82), inset 0 0 12px rgba(251, 191, 36, 0.35)',
    innerBgStyle: {
      background:
        'radial-gradient(circle at 50% 18%, rgba(255, 255, 255, 0.9) 0%, transparent 56%), linear-gradient(170deg, #f8fafc 0%, #e2e8f0 56%, #cbd5e1 100%)',
    },
    innerBorderColor: '#1e3a8a',
    portraitBorderColor: '#1e3a8a',
    wantedColor: '#0f172a',
    subHeaderColor: '#1e3a8a',
    nameColor: '#0f172a',
    bountyColor: '#1e3a8a',
    footerColor: '#334155',
    dividerColor: 'rgba(30, 58, 138, 0.35)',
    badgeClass: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
    canvasStops: ['#f8fafc', '#e2e8f0', '#cbd5e1'],
    canvasBorderOuter: '#1e3a8a',
    canvasBorderInner: '#fbbf24',
    canvasTextPrimary: '#0f172a',
    canvasTextSecondary: '#1e3a8a',
    canvasBountyColor: '#1e3a8a',
  },
};

function resolveCanonicalPosterFrame(rawId: string | undefined | null): CanonicalPosterFrameId {
  if (rawId === 'frame_yonko_crimson' || rawId === 'frame_yonko_flame') {
    return 'frame_yonko_crimson';
  }
  if (rawId === 'frame_vip_gold') return 'frame_vip_gold';
  if (rawId === 'frame_nika_cloud') return 'frame_nika_cloud';
  if (rawId === 'frame_elbaf_runes') return 'frame_elbaf_runes';
  if (rawId === 'frame_marine_justice') return 'frame_marine_justice';
  return 'frame_parchment';
}

const TIER_SHORT_THRESHOLDS: Record<BountyRankTier, string> = {
  ROOKIE: '≤50M',
  RISING_STAR: '50-100M',
  SUPERNOVA: '>100M',
  FIFTH_EMPEROR: '1B–3B',
  EMPEROR: '>3B',
  PIRATE_KING: '>6B',
  WARLORD: '>100M',
  COMMANDER: '1B–3B',
};

const TIER_SHORT_LABELS: Record<'vi' | 'en', Record<BountyRankTier, string>> = {
  vi: {
    ROOKIE: 'Tân Binh',
    RISING_STAR: 'Tân Tinh',
    SUPERNOVA: 'Siêu TT',
    FIFTH_EMPEROR: 'Ngũ Hoàng',
    EMPEROR: 'Tứ Hoàng',
    PIRATE_KING: 'Vua HT',
    WARLORD: 'Siêu TT',
    COMMANDER: 'Ngũ Hoàng',
  },
  en: {
    ROOKIE: 'Rookie',
    RISING_STAR: 'Rising',
    SUPERNOVA: 'Supernova',
    FIFTH_EMPEROR: '5th Emp',
    EMPEROR: 'Yonko',
    PIRATE_KING: 'King',
    WARLORD: 'Supernova',
    COMMANDER: '5th Emp',
  },
};

function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => legacyCopyText(text));
  }
  return Promise.resolve(legacyCopyText(text));
}

function legacyCopyText(text: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function drawAutoFitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  maxInnerWidth: number,
  initialPx: number,
  minPx: number,
  weightAndFamily: string
): number {
  const clean = text.trim();
  if (!clean) return initialPx;

  const weightMatch = weightAndFamily.match(/^(\d{3}|bold|bolder|normal)\s+(.+)$/i);
  const weight = weightMatch ? weightMatch[1] : '900';
  const family = weightMatch ? weightMatch[2] : weightAndFamily;

  let px = initialPx;
  ctx.textAlign = 'center';
  ctx.font = `${weight} ${px}px ${family}`;

  while (px > minPx && ctx.measureText(clean).width > maxInnerWidth) {
    px -= 1;
    ctx.font = `${weight} ${px}px ${family}`;
  }

  const opticalY = initialPx >= 42 ? y - (initialPx - px) * 0.28 : y;

  if (ctx.measureText(clean).width > maxInnerWidth) {
    ctx.fillText(clean, centerX, opticalY, maxInnerWidth);
  } else {
    ctx.fillText(clean, centerX, opticalY);
  }
  return px;
}

function loadImageSafe(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function renderWantedPosterCanvasFallback(params: {
  displayName: string;
  safeBounty: number;
  fighterId: FighterId;
  customAvatarUrl: string | null;
  frameTheme: PosterFrameTheme;
  tierTitle: string;
  referralCode: string;
  wins: number;
  accountLevel: number;
  isEn: boolean;
  fighterDisplayName: string;
}): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  const {
    displayName,
    safeBounty,
    fighterId,
    customAvatarUrl,
    frameTheme,
    tierTitle,
    referralCode,
    wins,
    accountLevel,
    isEn,
    fighterDisplayName,
  } = params;

  const fighter = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const canvas = document.createElement('canvas');
  const W = 720;
  const H = 1020;
  const MAX_POSTER_TEXT_W = W - 168;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Candidate portrait URLs: custom uploaded avatar first, then official character portrait
  const portraitMap = ASSETS.portraits as Record<string, string | undefined>;
  const candidates = Array.from(
    new Set(
      [
        customAvatarUrl,
        getCharacterPortraitSrc(fighterId),
        portraitMap[fighterId],
        `/assets/portraits/${fighterId}.jpg`,
      ].filter((u): u is string => Boolean(u))
    )
  );

  let portraitImg: HTMLImageElement | null = null;
  for (const url of candidates) {
    portraitImg = await loadImageSafe(url);
    if (portraitImg) break;
  }

  // Background gradient matched to all 6 ornate frames
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, frameTheme.canvasStops[0]);
  bgGrad.addColorStop(0.55, frameTheme.canvasStops[1]);
  bgGrad.addColorStop(1, frameTheme.canvasStops[2]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle parchment grain or aura speckles
  ctx.fillStyle =
    frameTheme.id === 'frame_yonko_crimson'
      ? 'rgba(248, 113, 113, 0.08)'
      : frameTheme.id === 'frame_elbaf_runes'
        ? 'rgba(192, 132, 252, 0.08)'
        : 'rgba(65, 42, 18, 0.06)';
  for (let i = 0; i < 220; i++) {
    const gx = ((i * 173) % (W - 20)) + 10;
    const gy = ((i * 293) % (H - 20)) + 10;
    ctx.fillRect(gx, gy, (i % 3) + 1, (i % 2) + 1);
  }

  // Double ornate outer frame
  ctx.strokeStyle = frameTheme.canvasBorderOuter;
  ctx.lineWidth = 18;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = frameTheme.canvasBorderInner;
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // Frame-specific corner / top ornaments
  if (frameTheme.id === 'frame_parchment') {
    const rivetCoords = [
      [54, 54],
      [W - 54, 54],
      [54, H - 54],
      [W - 54, H - 54],
    ];
    for (const [rx, ry] of rivetCoords) {
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#e6c37a';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#3e2723';
      ctx.stroke();
    }
  } else if (frameTheme.id === 'frame_vip_gold') {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 46, 76);
    ctx.lineTo(W / 2 - 36, 48);
    ctx.lineTo(W / 2 - 14, 62);
    ctx.lineTo(W / 2, 42);
    ctx.lineTo(W / 2 + 14, 62);
    ctx.lineTo(W / 2 + 36, 48);
    ctx.lineTo(W / 2 + 46, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (frameTheme.id === 'frame_elbaf_runes') {
    ctx.fillStyle = '#d8b4fe';
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ᛟ', 68, 76);
    ctx.fillText('ᛏ', W - 68, 76);
    ctx.fillText('ᚱ', 68, H - 56);
    ctx.fillText('ᚲ', W - 68, H - 56);
  } else if (frameTheme.id === 'frame_marine_justice') {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(W / 2 - 90, 44, 180, 30);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 90, 44, 180, 30);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ JUSTICE ★', W / 2, 65);
  } else if (frameTheme.id === 'frame_nika_cloud') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 8]);
    ctx.strokeRect(52, 52, W - 104, H - 104);
    ctx.setLineDash([]);
  } else if (frameTheme.id === 'frame_yonko_crimson') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 5;
    ctx.strokeRect(52, 52, W - 104, H - 104);
  }

  // WANTED header
  ctx.fillStyle = frameTheme.canvasTextPrimary;
  drawAutoFitText(
    ctx,
    'WANTED',
    W / 2,
    158,
    MAX_POSTER_TEXT_W + 16,
    98,
    60,
    '900 Georgia, "Times New Roman", serif'
  );

  // Portrait Frame
  const px = 76;
  const py = 186;
  const pw = W - 152;
  const ph = 414;
  const maxPortraitInnerW = pw - 32;

  const pGrad = ctx.createRadialGradient(
    W / 2,
    py + ph * 0.45,
    30,
    W / 2,
    py + ph * 0.5,
    pw * 0.72
  );
  pGrad.addColorStop(0, fighter.accentColor);
  pGrad.addColorStop(0.55, '#1e293b');
  pGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = pGrad;
  ctx.fillRect(px, py, pw, ph);

  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  if (portraitImg && portraitImg.naturalWidth > 0) {
    const imgAspect = portraitImg.naturalWidth / portraitImg.naturalHeight;
    const boxAspect = pw / ph;
    let drawW = pw;
    let drawH = ph;
    let drawX = px;
    let drawY = py;
    if (imgAspect > boxAspect) {
      drawH = ph;
      drawW = ph * imgAspect;
      drawX = px - (drawW - pw) / 2;
    } else {
      drawW = pw;
      drawH = pw / imgAspect;
      drawY = customAvatarUrl ? py - (drawH - ph) / 2 : py;
    }
    ctx.drawImage(portraitImg, drawX, drawY, drawW, drawH);
  }

  // Bottom Scrim inside Portrait
  const scrim = ctx.createLinearGradient(0, py + ph - 116, 0, py + ph);
  scrim.addColorStop(0, 'rgba(9, 13, 22, 0)');
  scrim.addColorStop(0.6, 'rgba(9, 13, 22, 0.78)');
  scrim.addColorStop(1, 'rgba(9, 13, 22, 0.94)');
  ctx.fillStyle = scrim;
  ctx.fillRect(px, py + ph - 116, pw, 116);

  ctx.fillStyle = '#fde68a';
  drawAutoFitText(
    ctx,
    `${fighterDisplayName.toUpperCase()} · TIER ${fighter.tier}`,
    W / 2,
    py + ph - 46,
    maxPortraitInnerW,
    22,
    14,
    '700 system-ui, -apple-system, sans-serif'
  );

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  drawAutoFitText(
    ctx,
    `${tierTitle.toUpperCase()} · ${wins} ${isEn ? (wins === 1 ? 'WIN' : 'WINS') : 'CHIẾN THẮNG'}`,
    W / 2,
    py + ph - 18,
    maxPortraitInnerW,
    17,
    12,
    '600 system-ui, -apple-system, sans-serif'
  );
  ctx.restore();

  ctx.strokeStyle = frameTheme.portraitBorderColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(px, py, pw, ph);

  // Engraved Account Level Crest Stamp (`LV. X / 100`) on Top-Right of Portrait Frame
  const stampW = 148;
  const stampH = 42;
  const stampX = px + pw - stampW - 14;
  const stampY = py + 14;
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 24, 0.92)';
  ctx.fillRect(stampX, stampY, stampW, stampH);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(stampX, stampY, stampW, stampH);
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 20px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`LV.${accountLevel}/${MAX_ACCOUNT_LEVEL}`, stampX + stampW / 2, stampY + 28);
  ctx.restore();

  ctx.fillStyle = frameTheme.canvasTextPrimary;
  drawAutoFitText(
    ctx,
    'DEAD OR ALIVE',
    W / 2,
    662,
    MAX_POSTER_TEXT_W,
    48,
    30,
    '900 Georgia, "Times New Roman", serif'
  );

  const cleanName = (displayName || (isEn ? 'CAPTAIN' : 'THUYENTRUONG'))
    .trim()
    .toUpperCase()
    .slice(0, 24);
  drawAutoFitText(
    ctx,
    cleanName,
    W / 2,
    744,
    MAX_POSTER_TEXT_W,
    56,
    24,
    '900 Georgia, "Times New Roman", serif'
  );

  ctx.fillStyle = frameTheme.canvasBountyColor;
  drawAutoFitText(
    ctx,
    `฿ ${formatBountyFullPoster(safeBounty)}`,
    W / 2,
    828,
    MAX_POSTER_TEXT_W,
    46,
    24,
    '900 "Courier New", Courier, monospace'
  );

  ctx.strokeStyle = frameTheme.dividerColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 866);
  ctx.lineTo(W - 76, 866);
  ctx.stroke();

  ctx.fillStyle = frameTheme.canvasTextSecondary;
  drawAutoFitText(
    ctx,
    'GRAND LINE DUEL 3D · OFFICIAL BOUNTY REGISTRY',
    W / 2,
    912,
    MAX_POSTER_TEXT_W,
    18,
    12,
    '700 Georgia, "Times New Roman", serif'
  );
  drawAutoFitText(
    ctx,
    `${isEn ? 'FLEET CODE' : 'MÃ HẠM ĐỘI'} (?ref=${referralCode})`,
    W / 2,
    950,
    MAX_POSTER_TEXT_W,
    20,
    13,
    '700 "Courier New", Courier, monospace'
  );

  return canvas.toDataURL('image/png');
}

function getPosterNameFontClass(len: number): string {
  if (len <= 10) return 'text-[21px] sm:text-[23px]';
  if (len <= 15) return 'text-[17px] sm:text-[19px]';
  if (len <= 20) return 'text-[14px] sm:text-[16px]';
  return 'text-[12.5px] sm:text-[13.5px]';
}

function getPosterBountyFontClass(formatted: string): string {
  if (formatted.length <= 10) return 'text-[19px] sm:text-[21px]';
  if (formatted.length <= 13) return 'text-[16.5px] sm:text-[18px]';
  return 'text-[14.5px] sm:text-[16px]';
}

export const WantedPosterModal: React.FC<WantedPosterModalProps> = ({
  open,
  onClose,
  username,
  bountyElo,
  rankTier,
  fighterId,
  posterFrameId,
  referralCode,
  wins,
  customAvatarUrl,
  accountLevel,
}) => {
  // All hooks unconditionally at the top (strict Rules of Hooks ordering)
  const { lang, isEn } = useI18n();
  const svgUid = useId().replace(/:/g, '');
  const posterRef = useRef<HTMLDivElement | null>(null);
  const inviteTimerRef = useRef<number | null>(null);
  const codeTimerRef = useRef<number | null>(null);

  const [profile, setProfile] = useState<ClientUserProfile | null>(() =>
    liveOpsClient.getProfile()
  );
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    return liveOpsClient.subscribeProfile(setProfile);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
      if (codeTimerRef.current !== null) window.clearTimeout(codeTimerRef.current);
    };
  }, []);

  const safeBounty = Math.max(INITIAL_BOUNTY_ELO, Math.round(bountyElo || INITIAL_BOUNTY_ELO));
  const fighter = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const fighterDisplayName = getLocalizedFighterName(fighterId, lang);
  const tierProgress = useMemo(() => getBountyTierProgress(safeBounty), [safeBounty]);
  const tierMeta = tierProgress.currentTier ?? getBountyTierMeta(rankTier);
  const nextTier = tierProgress.nextTier;

  const progressionSummary = useMemo(
    () =>
      resolveAccountProgressionSummary({
        ...(profile as ProfileWithAccountProgression | null),
        bountyElo: safeBounty,
        accountLevel:
          accountLevel ?? (profile as ProfileWithAccountProgression | null)?.accountLevel,
      }),
    [profile, safeBounty, accountLevel]
  );
  const resolvedAccountLevel = progressionSummary.levelState.level;

  const activeFrameId = resolveCanonicalPosterFrame(posterFrameId);
  const activeFrameTheme = POSTER_FRAME_THEMES[activeFrameId];

  const resolvedCustomAvatarUrl = useMemo(() => {
    const candidate =
      customAvatarUrl !== undefined ? customAvatarUrl : (profile?.customAvatarUrl ?? null);
    return sanitizeClientCustomAvatarUrl(candidate);
  }, [customAvatarUrl, profile?.customAvatarUrl]);

  const displayName = useMemo(() => {
    const raw = (username || '').trim();
    if (!raw) return isEn ? 'Pirate Captain' : 'Thuyền Trưởng Hải Tặc';
    if (!profile && raw === 'Thuyền Trưởng Hải Tặc' && isEn) {
      return 'Pirate Captain';
    }
    return raw;
  }, [username, profile, isEn]);

  const posterCaptainName = useMemo(
    () => displayName.toUpperCase().slice(0, 24),
    [displayName]
  );

  const tierTitle = isEn ? tierMeta.titleEn : tierMeta.titleVi;
  const nextTierTitle = nextTier ? (isEn ? nextTier.titleEn : nextTier.titleVi) : '';
  const activeFrameLabel = isEn ? activeFrameTheme.nameEn : activeFrameTheme.nameVi;
  const bountyPosterDigits = formatBountyFullPoster(safeBounty);

  const shareUrl = useMemo(() => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(referralCode)}`;
    }
    return `?ref=${encodeURIComponent(referralCode)}`;
  }, [referralCode]);

  const handleDownloadPng = useCallback(async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      let dataUrl: string | null = null;
      const posterNode = posterRef.current;

      if (posterNode) {
        try {
          dataUrl = await toPng(posterNode, {
            pixelRatio: 2,
            cacheBust: true,
            skipFonts: false,
          });
        } catch {
          try {
            dataUrl = await toPng(posterNode, {
              pixelRatio: 2,
              cacheBust: true,
              skipFonts: true,
            });
          } catch {
            dataUrl = null;
          }
        }
      }

      // Automatic fallback to high-res 2D canvas renderer if CORS blocks DOM capture
      if (!dataUrl || !dataUrl.startsWith('data:image/png')) {
        dataUrl = await renderWantedPosterCanvasFallback({
          displayName,
          safeBounty,
          fighterId,
          customAvatarUrl: resolvedCustomAvatarUrl,
          frameTheme: activeFrameTheme,
          tierTitle,
          referralCode,
          wins,
          accountLevel: resolvedAccountLevel,
          isEn,
          fighterDisplayName,
        });
      }

      if (!dataUrl) {
        throw new Error('EXPORT_EMPTY');
      }

      const safeFilename =
        displayName.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').slice(0, 32) || 'Captain';
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = `Wanted_${safeFilename}_${safeBounty}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      firePirateCelebration();
      toast.success(
        isEn
          ? `Downloaded HD Wanted Poster (${activeFrameTheme.nameEn})!`
          : `Đã tải Ảnh Truy Nã HD (${activeFrameTheme.nameVi})!`
      );
    } catch {
      toast.error(
        isEn
          ? 'Could not export Wanted Poster PNG. Please try again.'
          : 'Không thể xuất ảnh Truy Nã PNG. Vui lòng thử lại.'
      );
    } finally {
      setIsDownloading(false);
    }
  }, [
    isDownloading,
    displayName,
    safeBounty,
    fighterId,
    resolvedCustomAvatarUrl,
    activeFrameTheme,
    tierTitle,
    referralCode,
    wins,
    resolvedAccountLevel,
    isEn,
    fighterDisplayName,
  ]);

  const handleCopyInviteLink = useCallback(async () => {
    const ok = await copyTextWithFallback(shareUrl);
    if (ok) {
      setCopiedInvite(true);
      if (inviteTimerRef.current !== null) window.clearTimeout(inviteTimerRef.current);
      inviteTimerRef.current = window.setTimeout(() => setCopiedInvite(false), 2200);
      firePirateCelebration();
      toast.success(
        isEn
          ? 'Invite link copied! Share with friends to claim S-Tier Hero Ticket & Diamonds.'
          : 'Đã sao chép link mời hạm đội! Chia sẻ bạn bè nhận Vé Quay Tướng Hạng S & Kim Cương.'
      );
    } else {
      toast.error(
        isEn ? 'Unable to access clipboard.' : 'Trình duyệt không cho phép sao chép tự động.'
      );
    }
  }, [shareUrl, isEn]);

  const handleCopyReferralCode = useCallback(async () => {
    const ok = await copyTextWithFallback(referralCode);
    if (ok) {
      setCopiedCode(true);
      if (codeTimerRef.current !== null) window.clearTimeout(codeTimerRef.current);
      codeTimerRef.current = window.setTimeout(() => setCopiedCode(false), 2200);
      firePirateCelebration();
      toast.success(
        isEn
          ? `Fleet invite code "${referralCode}" copied!`
          : `Đã sao chép Mã Đồng Đội "${referralCode}"!`
      );
    } else {
      toast.error(
        isEn ? 'Unable to access clipboard.' : 'Trình duyệt không cho phép sao chép tự động.'
      );
    }
  }, [referralCode, isEn]);

  if (!open) return null;

  const visualFillPct = nextTier
    ? Math.max(4, Math.min(100, tierProgress.progressPct))
    : 100;

  const isParchment = activeFrameId === 'frame_parchment';
  const isYonko = activeFrameId === 'frame_yonko_crimson';
  const isVipGold = activeFrameId === 'frame_vip_gold';
  const isNikaCloud = activeFrameId === 'frame_nika_cloud';
  const isElbafRunes = activeFrameId === 'frame_elbaf_runes';
  const isMarineJustice = activeFrameId === 'frame_marine_justice';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b15]/96 p-3 sm:p-4 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Personal Wanted Poster' : 'Lệnh Truy Nã Cá Nhân'}
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border-2 border-amber-400/45 bg-[#0c1220] text-slate-100 shadow-[0_12px_0_#060911,0_24px_60px_rgba(0,0,0,0.88)]"
        onClick={(e) => e.stopPropagation()}
        data-testid="wanted-poster-modal"
      >
        {/* Fixed Header Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950/75 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-black tracking-wide text-amber-200 uppercase">
              <Crown className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {isEn ? 'Official Wanted Poster' : 'Lệnh Truy Nã Chính Thức'}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold ${activeFrameTheme.badgeClass}`}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate max-w-[200px] sm:max-w-none">{activeFrameLabel}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Wanted Poster' : 'Đóng Lệnh Truy Nã'}
            className="shrink-0 rounded-lg border border-white/15 bg-slate-900/95 px-2.5 py-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content Region (zero clipping guaranteed) */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4 sm:py-5">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-5 sm:gap-6">
            {/* Left Column: Live Ornate Wanted Poster Card captured by html-to-image */}
            <div className="w-full max-w-[286px] sm:max-w-[304px] shrink-0 flex flex-col items-center gap-2">
              <div
                ref={posterRef}
                data-testid="wanted-poster-card"
                data-frame-id={activeFrameId}
                className="relative w-full rounded-xl p-[13px] select-none overflow-hidden"
                style={{
                  ...activeFrameTheme.outerBgStyle,
                  border: `3px solid ${activeFrameTheme.outerBorderColor}`,
                  boxShadow: activeFrameTheme.outerShadow,
                }}
              >
                {/* Frame 1: Classic Marine Parchment — 4 Embossed Brass Corner Rivets */}
                {isParchment && (
                  <>
                    {(
                      [
                        'top-[2px] left-[2px]',
                        'top-[2px] right-[2px]',
                        'bottom-[2px] left-[2px]',
                        'bottom-[2px] right-[2px]',
                      ] as const
                    ).map((pos) => (
                      <span
                        key={pos}
                        aria-hidden="true"
                        className={`pointer-events-none absolute ${pos} z-20 h-2.5 w-2.5 rounded-full border border-[#3e2723] shadow-[inset_1px_1px_1px_rgba(255,250,220,0.85),0_1px_2px_rgba(0,0,0,0.55)]`}
                        style={{
                          background:
                            'radial-gradient(circle at 35% 35%, #fef08a 0%, #c8963e 60%, #6b4226 100%)',
                        }}
                      />
                    ))}
                  </>
                )}

                {/* Frame 2: Yonko Crimson — Blazing Scarlet-Black Flame Aura & Corner Tongues */}
                {isYonko && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 304 432"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                  >
                    <defs>
                      <linearGradient id={`yonko-flame-${svgUid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
                        <stop offset="45%" stopColor="#ef4444" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.85" />
                      </linearGradient>
                    </defs>
                    {/* Top flame crest */}
                    <path
                      d="M28,12 C48,3 66,14 92,6 C112,14 134,2 152,14 C170,2 192,14 212,6 C238,14 256,3 276,12"
                      fill="none"
                      stroke={`url(#yonko-flame-${svgUid})`}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    {/* Corner scarlet Haki lightning fangs */}
                    <path
                      d="M8,46 L14,22 L28,12 L48,8"
                      fill="none"
                      stroke="#fca5a5"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M296,46 L290,22 L276,12 L256,8"
                      fill="none"
                      stroke="#fca5a5"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M8,386 L14,410 L28,420 L48,424"
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M296,386 L290,410 L276,420 L256,424"
                      fill="none"
                      stroke="#ef4444"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                )}

                {/* Frame 3: Imperial VIP 24K Gold — Embossed Corner Filigree & Metallic Shimmer */}
                {isVipGold && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 opacity-35"
                      style={{
                        background:
                          'linear-gradient(130deg, transparent 22%, rgba(255,255,255,0.85) 38%, transparent 52%, rgba(254,240,138,0.5) 75%, transparent 90%)',
                      }}
                    />
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 304 432"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                    >
                      <path
                        d="M12,34 L12,12 L34,12 M18,26 L18,18 L26,18"
                        fill="none"
                        stroke="#78350f"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M292,34 L292,12 L270,12 M286,26 L286,18 L278,18"
                        fill="none"
                        stroke="#78350f"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M12,398 L12,420 L34,420 M18,406 L18,414 L26,414"
                        fill="none"
                        stroke="#78350f"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M292,398 L292,420 L270,420 M286,406 L286,414 L278,414"
                        fill="none"
                        stroke="#78350f"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </>
                )}

                {/* Frame 4: Sun God Nika — Luminous White-Gold Hagoromo Cloud Halo & Sun Rays */}
                {isNikaCloud && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 304 432"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                  >
                    <defs>
                      <linearGradient id={`nika-cloud-${svgUid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                        <stop offset="50%" stopColor="#fef08a" stopOpacity="0.98" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.98" />
                      </linearGradient>
                    </defs>
                    {/* Celestial Hagoromo Ribbon Clouds curving along top and sides */}
                    <path
                      d="M14,72 C4,56 10,32 28,26 C36,10 62,6 78,16 C98,4 128,4 152,14 C176,4 206,4 226,16 C242,6 268,10 276,26 C294,32 300,56 290,72"
                      fill="none"
                      stroke={`url(#nika-cloud-${svgUid})`}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="10 6"
                    />
                    <path
                      d="M14,368 C6,390 16,418 42,422 L262,422 C288,418 298,390 290,368"
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity="0.82"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray="8 6"
                    />
                  </svg>
                )}

                {/* Frame 5: Elbaf Giant — Glowing Purple Nordic Runic Corners & Thunder Trim */}
                {isElbafRunes && (
                  <>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 304 432"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                    >
                      {/* Twin purple thunderbolts along outer rails */}
                      <polyline
                        points="7,86 12,118 6,144 13,174 7,214 13,254 6,292 12,334"
                        fill="none"
                        stroke="#d8b4fe"
                        strokeWidth="2"
                        strokeOpacity="0.82"
                      />
                      <polyline
                        points="297,86 292,118 298,144 291,174 297,214 291,254 298,292 292,334"
                        fill="none"
                        stroke="#d8b4fe"
                        strokeWidth="2"
                        strokeOpacity="0.82"
                      />
                    </svg>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-[2px] z-20 flex flex-col justify-between px-1.5 text-[9.5px] leading-none font-black text-purple-200"
                      style={{ textShadow: '0 0 8px rgba(192,132,252,0.95)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span>ᛟ</span>
                        <span className="text-[8.5px] tracking-[0.38em] text-purple-300/95">
                          ᚦ ᚨ ᛉ
                        </span>
                        <span>ᛏ</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>ᚱ</span>
                        <span className="text-[8.5px] tracking-[0.38em] text-purple-300/95">
                          ᛊ ᛇ ᛟ
                        </span>
                        <span>ᚲ</span>
                      </div>
                    </div>
                  </>
                )}

                {/* Frame 6: Fleet Admiral Marine Justice — Gold Naval Corner Stars */}
                {isMarineJustice && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[2px] z-20 flex flex-col justify-between px-1.5 text-[9.5px] leading-none font-black text-amber-300"
                    style={{ textShadow: '0 0 6px rgba(251,191,36,0.85)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span>★</span>
                      <span className="text-[7.5px] tracking-[0.32em] text-amber-200/90">
                        ✦ ✦ ✦
                      </span>
                      <span>★</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>★</span>
                      <span className="text-[7.5px] tracking-[0.32em] text-amber-200/90">
                        ✦ ✦ ✦
                      </span>
                      <span>★</span>
                    </div>
                  </div>
                )}

                {/* Inner Poster Parchment / Engraved Plate */}
                <div
                  className="relative flex flex-col items-center rounded-[6px] px-3.5 pt-3 pb-3 overflow-hidden"
                  style={{
                    ...activeFrameTheme.innerBgStyle,
                    border: `2.5px solid ${activeFrameTheme.innerBorderColor}`,
                  }}
                >
                  {/* Subtle Parchment/Emblem Texture Overlay */}
                  {isParchment && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'radial-gradient(rgba(62,39,35,0.35) 0.75px, transparent 0.75px)',
                        backgroundSize: '14px 14px',
                      }}
                    />
                  )}
                  {isNikaCloud && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-45"
                      style={{
                        background:
                          'conic-gradient(from 180deg at 50% 0%, transparent 0deg, rgba(254,240,138,0.85) 22deg, transparent 45deg, rgba(255,255,255,0.9) 70deg, transparent 95deg, rgba(251,191,36,0.75) 120deg, transparent 150deg, rgba(255,255,255,0.85) 180deg)',
                      }}
                    />
                  )}

                  {/* Top Signature Frame Crest Banner (inside bounds for pixel-perfect PNG capture) */}
                  {isVipGold && (
                    <div className="relative z-10 mb-0.5 flex items-center gap-1.5">
                      <svg
                        width="32"
                        height="16"
                        viewBox="0 0 32 16"
                        aria-hidden="true"
                        className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
                      >
                        <polygon
                          points="2,14 6,4 12,9 16,1 20,9 26,4 30,14"
                          fill="#fde047"
                          stroke="#78350f"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <circle cx="16" cy="10" r="1.7" fill="#dc2626" />
                        <circle cx="9.5" cy="11" r="1.3" fill="#2563eb" />
                        <circle cx="22.5" cy="11" r="1.3" fill="#059669" />
                      </svg>
                      <span className="rounded-sm bg-[#78350f] px-1.5 py-[1px] text-[8px] font-black tracking-[0.2em] text-[#fef08a] uppercase">
                        VIP 24K
                      </span>
                    </div>
                  )}

                  {isMarineJustice && (
                    <div className="relative z-10 mb-0.5 inline-flex items-center gap-1.5 rounded-sm border border-amber-400 bg-gradient-to-r from-[#0f2952] via-[#1e3a8a] to-[#0f2952] px-2.5 py-[2px] shadow-sm">
                      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                        <polygon
                          points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6"
                          fill="#fde047"
                          stroke="#92400e"
                          strokeWidth="1.2"
                        />
                      </svg>
                      <span className="text-[8.5px] font-black tracking-[0.24em] text-amber-200 uppercase">
                        MARINE JUSTICE
                      </span>
                      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                        <polygon
                          points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6"
                          fill="#fde047"
                          stroke="#92400e"
                          strokeWidth="1.2"
                        />
                      </svg>
                    </div>
                  )}

                  {isYonko && (
                    <div className="relative z-10 mb-0.5 inline-flex items-center gap-1 rounded-sm border border-red-400/70 bg-red-950/90 px-2 py-[1px] text-[8px] font-black tracking-[0.24em] text-amber-300 uppercase">
                      <span>✦</span>
                      <span>YONKO EMPEROR</span>
                      <span>✦</span>
                    </div>
                  )}

                  {isNikaCloud && (
                    <div className="relative z-10 mb-0.5 inline-flex items-center gap-1 rounded-full border border-amber-500/50 bg-white/85 px-2.5 py-[1px] text-[8px] font-black tracking-[0.22em] text-amber-900 uppercase shadow-sm">
                      <span>☀</span>
                      <span>SUN GOD NIKA</span>
                      <span>☀</span>
                    </div>
                  )}

                  {isElbafRunes && (
                    <div className="relative z-10 mb-0.5 inline-flex items-center gap-1.5 rounded-sm border border-purple-400/70 bg-purple-950/85 px-2 py-[1px] text-[8px] font-black tracking-[0.24em] text-purple-200 uppercase">
                      <span>⚡</span>
                      <span>ELBAF RUNES</span>
                      <span>⚡</span>
                    </div>
                  )}

                  {/* WANTED Display Title */}
                  <div
                    className="relative z-10 font-serif text-[38px] sm:text-[42px] font-black leading-[0.95] tracking-[0.1em] uppercase"
                    style={{
                      color: activeFrameTheme.wantedColor,
                      fontFamily: 'Georgia, "Times New Roman", serif',
                      textShadow:
                        isYonko || isElbafRunes
                          ? '0 2px 10px rgba(0,0,0,0.65)'
                          : '0 1px 0 rgba(255,255,255,0.35)',
                    }}
                  >
                    WANTED
                  </div>

                  {/* Portrait Window with <UserAvatarImage /> (Custom Uploaded Photo OR Official Hero Portrait) */}
                  <div
                    className="relative z-10 mt-2 w-full h-[184px] sm:h-[198px] overflow-hidden rounded-[3px] bg-slate-950 shadow-inner"
                    style={{
                      border: `3px solid ${activeFrameTheme.portraitBorderColor}`,
                    }}
                  >
                    <UserAvatarImage
                      fighterId={fighterId}
                      customAvatarUrl={resolvedCustomAvatarUrl}
                      alt={displayName}
                      className="h-full w-full"
                      imgClassName={
                        resolvedCustomAvatarUrl
                          ? 'h-full w-full object-cover object-center'
                          : 'h-full w-full object-cover object-[50%_14%]'
                      }
                    />

                    {/* Subtle frame-tinted atmospheric overlay inside portrait */}
                    {isYonko && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(185,28,28,0.16) 0%, transparent 45%, rgba(127,29,29,0.35) 100%)',
                        }}
                      />
                    )}
                    {isNikaCloud && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, transparent 42%, rgba(251,191,36,0.18) 100%)',
                        }}
                      />
                    )}
                    {isElbafRunes && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(147,51,234,0.15) 0%, transparent 45%, rgba(88,28,135,0.35) 100%)',
                        }}
                      />
                    )}

                    {/* Engraved Account Level Crest Stamp (LV. X / 100) */}
                    <div
                      data-testid="wanted-poster-level-stamp"
                      className="pointer-events-none absolute top-1.5 right-1.5 z-20 inline-flex items-center gap-1 rounded border border-amber-300/85 bg-[#090d18]/92 px-2 py-0.5 font-mono text-[10px] font-black tracking-wider text-amber-200 shadow-[0_2px_8px_rgba(0,0,0,0.75)]"
                    >
                      <span>LV. {resolvedAccountLevel} / {MAX_ACCOUNT_LEVEL}</span>
                    </div>

                    {/* Bottom Fighter & Rank Scrim */}
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-7 text-center"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(9,13,22,0) 0%, rgba(9,13,22,0.82) 58%, rgba(9,13,22,0.95) 100%)',
                      }}
                    >
                      <div className="text-[10px] font-extrabold leading-tight tracking-wide text-amber-200 uppercase [text-wrap:balance]">
                        {fighterDisplayName}
                      </div>
                      <div className="mt-0.5 text-[9px] font-semibold leading-tight tracking-wide text-white/90 uppercase">
                        {isEn ? 'Rank' : 'Hạng'} {fighter.tier} · {tierTitle} · {wins}{' '}
                        {isEn ? (wins === 1 ? 'WIN' : 'WINS') : 'CHIẾN THẮNG'}
                      </div>
                    </div>
                  </div>

                  {/* DEAD OR ALIVE */}
                  <div
                    className="relative z-10 mt-2 font-serif text-[16px] sm:text-[17px] font-black tracking-[0.18em] uppercase leading-tight"
                    style={{
                      color: activeFrameTheme.subHeaderColor,
                      fontFamily: 'Georgia, "Times New Roman", serif',
                    }}
                  >
                    DEAD OR ALIVE
                  </div>

                  {/* Captain Name */}
                  <div
                    title={displayName}
                    className={`relative z-10 mt-1 w-full max-w-full truncate px-1 text-center font-serif font-black tracking-[0.06em] uppercase leading-tight ${getPosterNameFontClass(posterCaptainName.length)}`}
                    style={{
                      color: activeFrameTheme.nameColor,
                      fontFamily: 'Georgia, "Times New Roman", serif',
                    }}
                  >
                    {posterCaptainName}
                  </div>

                  {/* Berry Bounty */}
                  <div
                    className={`relative z-10 mt-1 w-full max-w-full truncate text-center font-mono font-black tracking-tight tabular-nums leading-tight ${getPosterBountyFontClass(bountyPosterDigits)}`}
                    style={{
                      color: activeFrameTheme.bountyColor,
                      fontFamily: '"Courier New", Courier, monospace',
                    }}
                  >
                    ฿ {bountyPosterDigits}
                  </div>

                  {/* Divider */}
                  <div
                    className="relative z-10 my-2 h-px w-full"
                    style={{ backgroundColor: activeFrameTheme.dividerColor }}
                  />

                  {/* Official Registry & Fleet Referral Code Footer */}
                  <div
                    className="relative z-10 w-full text-center space-y-0.5"
                    style={{ color: activeFrameTheme.footerColor }}
                  >
                    <div
                      className="whitespace-nowrap text-[8px] font-bold tracking-[0.05em] uppercase"
                      style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
                    >
                      GRAND LINE DUEL 3D · BOUNTY REGISTRY
                    </div>
                    <div
                      className="truncate text-[9.5px] font-bold tracking-wider"
                      style={{ fontFamily: '"Courier New", Courier, monospace' }}
                    >
                      {isEn ? 'FLEET CODE' : 'MÃ HẠM ĐỘI'} (?ref={referralCode})
                    </div>
                  </div>
                </div>
              </div>

              {/* Subtle Export Metadata Caption below Poster */}
              <div className="text-center text-[11px] text-slate-400 leading-tight px-1">
                {resolvedCustomAvatarUrl
                  ? isEn
                    ? 'Custom Captain Photo Active · HD 2× PNG'
                    : 'Đang Dùng Ảnh Thuyền Trưởng Tải Lên · PNG HD 2×'
                  : isEn
                    ? `${activeFrameTheme.nameEn} · HD 2× PNG`
                    : `${activeFrameTheme.nameVi} · PNG HD 2×`}
              </div>
            </div>

            {/* Right Column: Captain Info, 6-Tier Ladder, Fleet Referral & Export CTAs */}
            <div className="flex flex-1 min-w-0 w-full max-w-full flex-col justify-between gap-3.5">
              {/* Captain Title & Current Bounty */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase shrink-0"
                    style={{
                      borderColor: `${tierMeta.accentHex}66`,
                      backgroundColor: `${tierMeta.accentHex}1f`,
                      color: tierMeta.accentHex,
                    }}
                  >
                    <Crown className="h-3.5 w-3.5 shrink-0" />
                    {tierTitle}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-black shrink-0"
                    style={{
                      borderColor: `${progressionSummary.levelState.accentHex}75`,
                      backgroundColor: `${progressionSummary.levelState.accentHex}20`,
                      color: progressionSummary.levelState.accentHex,
                    }}
                  >
                    <span>
                      LV. {resolvedAccountLevel} / {MAX_ACCOUNT_LEVEL}
                    </span>
                  </span>
                  <span className="text-xs font-medium text-slate-400">
                    {isEn
                      ? `${wins} ${wins === 1 ? 'Win' : 'Wins'} · Base ${formatBountyCompact(INITIAL_BOUNTY_ELO, lang)}`
                      : `${wins} Chiến Thắng · Khởi điểm ${formatBountyCompact(INITIAL_BOUNTY_ELO, lang)}`}
                  </span>
                </div>

                <h2
                  title={displayName}
                  className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white truncate min-w-0"
                >
                  {displayName}
                </h2>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5 min-w-0">
                  <p className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums">
                    ฿ {safeBounty.toLocaleString('en-US')}
                  </p>
                  <span className="rounded bg-amber-500/15 border border-amber-400/30 px-2 py-0.5 font-mono text-xs font-semibold text-amber-200 shrink-0">
                    {formatBountyCompact(safeBounty, lang)}
                  </span>
                </div>
              </div>

              {/* Bounty Rank Tier Visual Progress Card */}
              <div className="w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-amber-400/25 bg-[#10182b] p-3 sm:p-3.5 shadow-inner">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200 min-w-0">
                    <TrendingUp className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">
                      {nextTier ? (
                        <>
                          {isEn ? 'Progress to ' : 'Tiến độ lên '}
                          <span style={{ color: nextTier.accentHex }} className="font-bold">
                            {nextTierTitle}
                          </span>
                        </>
                      ) : (
                        <span className="font-bold text-amber-300">
                          {isEn
                            ? 'Supreme Pirate King Summit Reached!'
                            : 'Đỉnh Cao Vua Hải Tặc Tối Thượng!'}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="font-mono font-bold text-amber-300 tabular-nums shrink-0">
                    {tierProgress.progressPct.toFixed(1)}%
                  </span>
                </div>

                {/* Progress Track */}
                <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950/90">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${visualFillPct}%`,
                      background: `linear-gradient(90deg, ${tierMeta.accentHex}, ${nextTier?.accentHex ?? '#fbbf24'})`,
                      boxShadow: `0 0 12px ${nextTier?.accentHex ?? tierMeta.accentHex}88`,
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 flex justify-evenly">
                    <span className="h-full w-px bg-white/10" />
                    <span className="h-full w-px bg-white/10" />
                    <span className="h-full w-px bg-white/10" />
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-300">
                  {nextTier ? (
                    <>
                      <span>
                        {isEn ? 'Remaining: ' : 'Còn thiếu '}
                        <strong className="font-mono text-amber-300">
                          {formatBountyCompact(tierProgress.remainingBounty, lang)}
                        </strong>
                      </span>
                      <span className="font-mono text-slate-400">
                        {isEn ? 'Next: ' : 'Mốc kế: '}
                        {formatBountyCompact(nextTier.minBounty, lang)}
                      </span>
                    </>
                  ) : (
                    <span className="text-amber-200">
                      {isEn
                        ? `Conquered the ultimate > ${formatBountyCompact(PIRATE_KING_MIN_BOUNTY_THRESHOLD - 1, lang)} Pirate King milestone at Laugh Tale!`
                        : `Đã chinh phục mốc tối thượng > ${formatBountyCompact(PIRATE_KING_MIN_BOUNTY_THRESHOLD - 1, lang)} Vua Hải Tặc tại Laugh Tale!`}
                    </span>
                  )}
                </div>

                {/* 6-Tier Ladder Milestones */}
                <div className="mt-2.5 grid grid-cols-6 gap-1 pt-2 border-t border-white/10">
                  {BOUNTY_RANK_TIERS.map((tier) => {
                    const reached = safeBounty >= tier.minBounty;
                    const isCurrent = tier.id === tierMeta.id;
                    const localizedTierName = isEn ? tier.titleEn : tier.titleVi;
                    const localizedRange = isEn ? tier.rangeLabelEn : tier.rangeLabelVi;
                    return (
                      <div
                        key={tier.id}
                        className={`min-w-0 overflow-hidden rounded px-1 py-1 text-center transition-colors ${
                          isCurrent
                            ? 'border border-amber-400/60 bg-amber-500/15'
                            : reached
                              ? 'bg-slate-800/80'
                              : 'bg-slate-950/50 opacity-55'
                        }`}
                        title={`${localizedTierName} (${localizedRange})`}
                      >
                        <div
                          className="font-mono text-[10px] font-bold leading-tight truncate"
                          style={{ color: reached ? tier.accentHex : '#94a3b8' }}
                        >
                          {TIER_SHORT_THRESHOLDS[tier.id]}
                        </div>
                        <div className="truncate text-[9px] text-slate-300">
                          {TIER_SHORT_LABELS[lang][tier.id]}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2 text-[11px] text-slate-300 leading-snug">
                  {isEn ? (
                    <>
                      Ranked Stat +Beri:{' '}
                      <span className="text-emerald-300 font-semibold">+2.2M–85M+ ฿/match</span>{' '}
                      <span className="text-slate-400">(DMG + Combo + Tempo + MVP)</span> ·{' '}
                      <span className="text-orange-300 font-bold">1–3B 5th Emp</span> ·{' '}
                      <span className="text-rose-300 font-bold">&gt;3B Yonko</span> ·{' '}
                      <span className="text-amber-300 font-bold">&gt;6B Pirate King</span>
                    </>
                  ) : (
                    <>
                      Thưởng Beri Theo Điểm Chỉ Số Đấu Hạng:{' '}
                      <span className="text-emerald-300 font-semibold">+2.2M–85M+ ฿/trận</span>{' '}
                      <span className="text-slate-400">(Sát thương + Combo + Tốc độ + MVP)</span> ·{' '}
                      <span className="text-orange-300 font-bold">1–3 Tỷ Ngũ Hoàng</span> ·{' '}
                      <span className="text-rose-300 font-bold">&gt;3 Tỷ Tứ Hoàng</span> ·{' '}
                      <span className="text-amber-300 font-bold">&gt;6 Tỷ Vua Hải Tặc</span>
                    </>
                  )}
                </div>
              </div>

              {/* Fleet Referral & Cross-Code Rewards Box (Zero Overflow Guaranteed) */}
              <div className="w-full max-w-full min-w-0 box-border overflow-hidden rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#11192c] via-[#131d35] to-[#0e1526] p-3 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Gift className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        {isEn
                          ? 'Fleet Recruitment & Crew Code'
                          : 'Chiêu Mộ Hạm Đội & Mã Đồng Đội'}
                      </span>
                    </div>
                    <p className="text-xs leading-snug text-slate-200">
                      <strong className="inline-flex items-center gap-1 text-amber-200">
                        <Ticket className="inline h-3.5 w-3.5 text-amber-400 shrink-0" />
                        {isEn
                          ? 'Cross-redeem codes for an S-Tier Hero Ticket + 2,000 Gold & 80 Diamonds'
                          : 'Nhập mã chéo nhận Vé Quay Tướng Hạng S + 2,000 Vàng & 80 Kim Cương'}
                      </strong>
                    </p>
                  </div>

                  {/* Prominent 1-Click Referral Code Copy Pill */}
                  <button
                    type="button"
                    onClick={() => void handleCopyReferralCode()}
                    title={
                      isEn ? 'Click to copy Fleet Invite Code' : 'Bấm để sao chép Mã Đồng Đội'
                    }
                    data-testid="wanted-poster-copy-code-btn"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-950/60 hover:bg-cyan-900/70 px-2.5 py-1 text-xs font-bold text-cyan-200 shrink-0 transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-cyan-300/90">
                      {isEn ? 'Code:' : 'Mã:'}
                    </span>
                    <span className="font-mono text-xs font-black tracking-wider text-white">
                      {referralCode}
                    </span>
                    {copiedCode ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                    ) : (
                      <Copy className="h-3 w-3 text-cyan-300 shrink-0" />
                    )}
                    {copiedCode && (
                      <span className="text-[10px] font-bold text-emerald-300">
                        {isEn ? 'Copied!' : 'Đã chép!'}
                      </span>
                    )}
                  </button>
                </div>

                {/* Strictly Truncated URL Row */}
                <div className="w-full max-w-full box-border overflow-hidden flex flex-col sm:flex-row sm:items-center gap-2">
                  <code
                    title={shareUrl}
                    className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-slate-950/80 px-2.5 py-1.5 font-mono text-xs text-amber-300 select-all"
                  >
                    {shareUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyInviteLink()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    {copiedInvite ? (
                      <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {copiedInvite
                        ? isEn
                          ? 'Copied!'
                          : 'Đã chép link!'
                        : isEn
                          ? 'Copy'
                          : 'Sao chép'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Primary Export & Share Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={() => void handleDownloadPng()}
                  data-testid="wanted-poster-download-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 hover:from-amber-300 hover:to-yellow-300 disabled:opacity-65 whitespace-nowrap shrink-0 shadow-[0_6px_18px_rgba(251,191,36,0.28)] transition-all cursor-pointer"
                >
                  {isDownloading ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {isDownloading
                      ? isEn
                        ? 'Exporting HD PNG...'
                        : 'Đang Xuất Ảnh HD...'
                      : isEn
                        ? 'Download Wanted PNG'
                        : 'Tải Ảnh Truy Nã PNG'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyInviteLink()}
                  data-testid="wanted-poster-copy-link-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {copiedInvite ? (
                    <Check className="h-4 w-4 text-emerald-300 shrink-0" />
                  ) : (
                    <Share2 className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {copiedInvite
                      ? isEn
                        ? 'Invite Link Copied!'
                        : 'Đã Sao Chép Link Mời!'
                      : isEn
                        ? 'Copy Invite Link'
                        : 'Chia Sẻ Link Mời Bạn'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
