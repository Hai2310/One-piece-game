import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, Share2, X } from 'lucide-react';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import {
  formatBountyFullPoster,
  getBountyTierMeta,
  type BountyRankTier,
} from '../../shared/combatConstants';
import { ASSETS } from '../game/assetsManifest';

interface WantedPosterModalProps {
  open: boolean;
  onClose: () => void;
  username: string;
  bountyElo: number;
  rankTier: BountyRankTier;
  fighterId: FighterId;
  posterFrameId: string;
  referralCode: string;
  wins: number;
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
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const fighter = FIGHTER_CATALOG[fighterId] ?? FIGHTER_CATALOG.luffy;
  const tierMeta = getBountyTierMeta(rankTier);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 720;
    const H = 1020;
    canvas.width = W;
    canvas.height = H;

    const drawPoster = (portraitImg: HTMLImageElement | null) => {
      if (cancelled || !canvasRef.current) return;

      const isGoldVip = posterFrameId === 'frame_vip_gold';
      const isCrimsonYonko = posterFrameId === 'frame_yonko_crimson';

      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      if (isGoldVip) {
        bgGrad.addColorStop(0, '#f7e5b4');
        bgGrad.addColorStop(0.5, '#ebd08c');
        bgGrad.addColorStop(1, '#c89b3c');
      } else if (isCrimsonYonko) {
        bgGrad.addColorStop(0, '#ead4b0');
        bgGrad.addColorStop(0.65, '#cfa97e');
        bgGrad.addColorStop(1, '#7f1d1d');
      } else {
        bgGrad.addColorStop(0, '#efe1c1');
        bgGrad.addColorStop(0.55, '#dec496');
        bgGrad.addColorStop(1, '#bfa06d');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(65, 42, 18, 0.06)';
      for (let i = 0; i < 220; i++) {
        const gx = ((i * 173) % (W - 20)) + 10;
        const gy = ((i * 293) % (H - 20)) + 10;
        ctx.fillRect(gx, gy, (i % 3) + 1, (i % 2) + 1);
      }

      ctx.strokeStyle = isGoldVip ? '#78350f' : isCrimsonYonko ? '#450a0a' : '#3e2723';
      ctx.lineWidth = 14;
      ctx.strokeRect(24, 24, W - 48, H - 48);
      ctx.lineWidth = 3;
      ctx.strokeRect(40, 40, W - 80, H - 80);

      ctx.fillStyle = '#291811';
      ctx.textAlign = 'center';
      ctx.font = '900 104px Georgia, "Times New Roman", serif';
      ctx.fillText('WANTED', W / 2, 148);

      const px = 76;
      const py = 178;
      const pw = W - 152;
      const ph = 420;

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
          drawY = py;
        }
        ctx.drawImage(portraitImg, drawX, drawY, drawW, drawH);
      } else {
        // Stylized Anime Character Silhouette Portrait (never 2-letter text)
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 14;
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(W / 2, py + ph * 0.44);
          ctx.lineTo(W / 2 + Math.cos(ang) * 460, py + ph * 0.44 + Math.sin(ang) * 460);
          ctx.stroke();
        }
        // Shoulders & Coat
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(px + 65, py + ph);
        ctx.quadraticCurveTo(W / 2, py + 235, px + pw - 65, py + ph);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = fighter.accentColor;
        ctx.stroke();

        // Head & Anime Hair Silhouette
        ctx.fillStyle = '#f1c29e';
        ctx.beginPath();
        ctx.arc(W / 2, py + 178, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(W / 2, py + 158, 68, Math.PI, Math.PI * 2);
        ctx.fill();
      }

      // Bottom Scrim inside Portrait for Fighter Title
      const scrim = ctx.createLinearGradient(0, py + ph - 120, 0, py + ph);
      scrim.addColorStop(0, 'rgba(9, 13, 22, 0)');
      scrim.addColorStop(0.6, 'rgba(9, 13, 22, 0.78)');
      scrim.addColorStop(1, 'rgba(9, 13, 22, 0.94)');
      ctx.fillStyle = scrim;
      ctx.fillRect(px, py + ph - 120, pw, 120);

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 23px system-ui, sans-serif';
      ctx.fillText(
        `${fighter.commercialName.toUpperCase()} · TIER ${fighter.tier}`,
        W / 2,
        py + ph - 48
      );
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(
        `${tierMeta.titleVi.toUpperCase()} · ${wins} CHIẾN THẮNG`,
        W / 2,
        py + ph - 20
      );
      ctx.restore();

      ctx.strokeStyle = '#291811';
      ctx.lineWidth = 6;
      ctx.strokeRect(px, py, pw, ph);

      ctx.fillStyle = '#291811';
      ctx.font = '900 54px Georgia, "Times New Roman", serif';
      ctx.fillText('DEAD OR ALIVE', W / 2, 662);

      ctx.font = '900 62px Georgia, "Times New Roman", serif';
      const cleanName = username.toUpperCase().slice(0, 18);
      ctx.fillText(cleanName, W / 2, 744);

      ctx.font = '900 54px "Courier New", monospace';
      ctx.fillText(`฿ ${formatBountyFullPoster(bountyElo)}`, W / 2, 832);

      ctx.strokeStyle = 'rgba(41, 24, 17, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(76, 868);
      ctx.lineTo(W - 76, 868);
      ctx.stroke();

      ctx.fillStyle = '#3e2723';
      ctx.font = '700 20px Georgia, serif';
      ctx.fillText('GRAND LINE DUEL 3D · OFFICIAL BOUNTY REGISTRY', W / 2, 916);
      ctx.font = '700 22px monospace';
      ctx.fillText(`MÃ HẠM ĐỘI (?ref=${referralCode})`, W / 2, 954);
    };

    const portraitMap = ASSETS.portraits as Record<string, string | undefined>;
    const portraitUrl = portraitMap[fighterId];
    if (portraitUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => drawPoster(img);
      img.onerror = () => drawPoster(null);
      img.src = portraitUrl;
    } else {
      drawPoster(null);
    }

    return () => {
      cancelled = true;
    };
  }, [open, username, bountyElo, rankTier, fighter, fighterId, posterFrameId, referralCode, wins, tierMeta]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `Wanted_${username.replace(/[^a-zA-Z0-9_-]/g, '_')}_${bountyElo}.png`;
    a.click();
  };

  const handleCopyInviteLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(referralCode)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 pointer-events-auto">
      <div className="relative flex w-full max-w-3xl flex-col md:flex-row items-center gap-6 rounded-xl border border-amber-500/30 bg-[#0c1220] p-6 text-slate-100 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Đóng Lệnh Truy Nã"
          className="absolute right-4 top-4 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="w-full max-w-[270px] shrink-0 overflow-hidden rounded-lg border border-amber-400/40 shadow-xl">
          <canvas ref={canvasRef} className="h-auto w-full block" />
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-amber-400">
              LỆNH TRUY NÃ CÁ NHÂN · {tierMeta.titleVi.toUpperCase()}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              {username}
            </h2>
            <p className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
              ฿ {bountyElo.toLocaleString('en-US')} Berry
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Tấm Truy Nã tự động in chân dung tướng đại diện, mức ELO Đấu Hạng và khung trang trí của bạn. Tải ảnh PNG độ nét cao để khoe chiến tích hoặc gửi link mời đồng đội nhận Kim Cương!
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#11192c] p-3.5">
            <div className="text-xs text-slate-400">
              Link chiêu mộ Hạm Đội (Bạn mới nhận ngay 2,000 Vàng + 80 Kim Cương):
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-xs text-amber-300">
              <span className="truncate">
                {typeof window !== 'undefined'
                  ? `${window.location.origin}/?ref=${referralCode}`
                  : `?ref=${referralCode}`}
              </span>
              <button
                onClick={handleCopyInviteLink}
                className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30 whitespace-nowrap shrink-0 transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
                {copiedInvite ? 'Đã chép link!' : 'Sao chép'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="h-4 w-4" />
              Tải Ảnh Truy Nã (.PNG)
            </button>
            <button
              onClick={handleCopyInviteLink}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 whitespace-nowrap shrink-0 transition-colors"
            >
              <Share2 className="h-4 w-4" />
              Chia Sẻ Link Mời Bạn
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
