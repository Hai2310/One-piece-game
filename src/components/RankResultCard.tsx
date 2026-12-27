import React from 'react';
import { ArrowRight, Shield } from 'lucide-react';
import { BRAVERY_SHIELD_COST, RP_PER_SHARD, getRankFromRp, getRankName } from '../../shared/rankedLadder';
import { RankEmblem, RankName, RankStars } from './RankEmblem';

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** What a ranked match did to the rank: the emblem and name now, the stars and shards won or lost, a new step. */
export const RankResultCard: React.FC<{ newRp: number; delta: number; didWin: boolean; isEn: boolean }> = ({
  newRp,
  delta,
  didWin,
  isEn,
}) => {
  const lang = isEn ? 'en' : 'vi';
  const before = getRankFromRp(newRp - delta);
  const now = getRankFromRp(newRp);
  const stars = now.totalStars - before.totalStars;
  const shards = Math.floor(now.rp / RP_PER_SHARD) - Math.floor(before.rp / RP_PER_SHARD);
  const step = now.look - before.look;
  /** Legend keeps its name while the emblem grows with the stars. */
  const sameName = getRankName(before, lang) === getRankName(now, lang);
  const shieldSaved = !didWin && before.shieldReady && delta === -BRAVERY_SHIELD_COST;

  return (
    <div
      data-testid="rank-result"
      data-look={now.look}
      className="flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-xl border bg-[#0b1224] p-3"
      style={{ borderColor: `${now.accentHex}80` }}
    >
      {step !== 0 && (
        <div
          data-testid="rank-result-step"
          className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-lg px-3 py-1.5 text-sm font-black ${
            step > 0 ? 'bg-amber-400/20 text-amber-100' : 'bg-slate-700/50 text-slate-200'
          }`}
        >
          {sameName ? (
            <span>
              {step > 0
                ? isEn
                  ? `Your Legend emblem grew at ${now.legendStars} stars!`
                  : `Huy hiệu Huyền Thoại lên đời ở mốc ${now.legendStars} sao!`
                : isEn
                  ? 'Your Legend emblem lost some of its shine'
                  : 'Huy hiệu Huyền Thoại lùi một mốc sao'}
            </span>
          ) : (
            <>
              <span>{step > 0 ? (isEn ? 'Rank up!' : 'Thăng hạng!') : isEn ? 'Rank down' : 'Xuống hạng'}</span>
              <span className="inline-flex items-center gap-2">
                <RankName rp={before.rp} isEn={isEn} px={14} />
                <ArrowRight className="h-4 w-4 shrink-0" />
                <RankName rp={now.rp} isEn={isEn} px={18} />
              </span>
            </>
          )}
        </div>
      )}

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <RankEmblem rp={now.rp} size="lg" isEn={isEn} />
          <div className="min-w-0">
            <RankName rp={now.rp} isEn={isEn} px={24} sub="title" align="left" />
            <div className="mt-1">
              <RankStars rank={now} px={17} />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
          {stars !== 0 && (
            <span className={`text-xl font-black leading-tight ${stars > 0 ? 'text-amber-300' : 'text-rose-300'}`}>
              {signed(stars)} ★
            </span>
          )}
          {shards !== 0 && (
            <span className={`text-sm font-black ${shards > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {signed(shards)} {isEn ? (Math.abs(shards) === 1 ? 'shard' : 'shards') : 'Ấn'}
            </span>
          )}
          {shieldSaved && (
            <span className="inline-flex items-center gap-1 text-sm font-black text-sky-200">
              <Shield className="h-4 w-4 shrink-0" />
              {isEn ? 'Bravery shield kept your stars' : 'Khiên Bản Lĩnh giữ lại sao'}
            </span>
          )}
          <span className="font-mono-num text-xs font-bold text-slate-300">{signed(delta)} RP</span>
        </div>
      </div>

      {/* Six shards make the next star; the bravery bar fills a bonus shard */}
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs font-bold text-slate-200">
          <span>
            {isEn ? 'Next star' : 'Sao kế tiếp'}: {now.starShards}/{now.shardsPerStar} {isEn ? 'shards' : 'Ấn'}
          </span>
          <span className="text-sky-200">
            {isEn ? 'Bravery' : 'Bản lĩnh'} {now.braveryRp}/{now.braveryRpMax}
            {now.shieldReady && ` · ${isEn ? 'shield ready' : 'khiên sẵn sàng'}`}
          </span>
        </div>
        <div className="flex gap-1" role="img" aria-label={`${getRankName(now, lang)}: ${now.starShards}/${now.shardsPerStar}`}>
          {Array.from({ length: now.shardsPerStar }, (_, i) => (
            <span key={i} className="h-2.5 flex-1 overflow-hidden rounded-sm bg-slate-800">
              <span
                className="block h-full origin-left bg-amber-300 transition-transform duration-700"
                style={{ transform: `scaleX(${i < now.starShards ? 1 : i === now.starShards ? now.braveryRp / now.braveryRpMax : 0})`, opacity: i < now.starShards ? 1 : 0.55 }}
              />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
