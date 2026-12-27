import React from 'react';
import { CheckCircle2, Lock, Play, ShieldAlert, Swords, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { TOUCH_CONTROLS, fillKeys, isTouchScreen } from '../game/GameSettings';
import {
  getTrainingBucketLabel,
  readBotClearedModes,
  type TrainingModeBucket,
} from '../utils/onboardingProgress';

export interface BotTrainingGateModalProps {
  open: boolean;
  targetBucket: TrainingModeBucket;
  onClose: () => void;
  onStartBotPractice: (bucket: TrainingModeBucket) => void;
}

const BUCKET_RULES: Record<
  TrainingModeBucket,
  {
    badgeVi: string;
    badgeEn: string;
    titleVi: string;
    titleEn: string;
    summaryVi: string;
    summaryEn: string;
    bulletsVi: readonly string[];
    bulletsEn: readonly string[];
  }
> = {
  '1v1': {
    badgeVi: 'TẬP LUYỆN NHANH 1VS1 · BOT YẾU 1.000 HP',
    badgeEn: 'QUICK 1V1 PRACTICE · WEAK 1,000 HP BOT',
    titleVi: 'Đấu Thử 1 Trận 1vs1 Để Mở Khóa Đấu Hạng!',
    titleEn: 'Play 1 Quick 1v1 Match to Unlock Ranked!',
    summaryVi:
      'Chỉ cần đánh 1 trận 1vs1 nhanh với Bot yếu (máu 1.000 HP, đánh nhẹ để bạn thử nút & combo). Hoàn thành xong là mở khóa toàn bộ Đấu Hạng và Đấu Người (1vs1, 2vs2, 5vs5)!',
    summaryEn:
      'Just play 1 quick 1v1 match against a weak practice Bot (1,000 HP, gentle AI so you can test controls & combos). Clearing it immediately unlocks all Ranked & Online modes (1v1, 2v2, 5v5)!',
    bulletsVi: [
      '🕹️ W A S D di chuyển · [{light}] Đánh combo · [{skill1}] / [{skill2}] Chiêu thức · [{ult}] Chiêu cuối',
      '🛡️ [{guard}] Đỡ đòn & phản đòn · [{dash}] Lướt né · [{awaken}] Biến hình · [{jump}] Nhảy',
      '⚡ Bot máu chỉ 1.000 HP & đánh rất nhẹ — hạ gục 1 hiệp là mở khóa Đấu Hạng ngay!',
    ],
    bulletsEn: [
      '🕹️ WASD Move · [{light}] Combo · [{skill1}]/[{skill2}] Skills · [{ult}] Ultimate · [{awaken}] Transform',
      '🛡️ [{guard}] Guard · [{dash}] Dash · [{jump}] Jump · Test every move freely',
      '⚡ Practice Bot has only 1,000 HP & gentle attacks — 1 quick win unlocks Ranked!',
    ],
  },
  '2v2': {
    badgeVi: 'CHẾ ĐỘ 2VS2 · PHÁO ĐÀI KHO BÁU (ĐIỂM A·B·C)',
    badgeEn: '2V2 MODE · TREASURE RUSH & TWIN BASE',
    titleVi: 'Học Cách Chơi 2vs2 Trước Khi Đấu Người!',
    titleEn: 'Learn 2v2 Before Human PvP!',
    summaryVi:
      'Chế độ 2vs2 có luật Chiếm 3 Điểm Kho Báu A·B·C + Phá Pháo Đài cực đặc sắc. Hãy hoàn thành 1 trận 1vs1 với bot yếu để mở khóa.',
    summaryEn:
      '2v2 combines 3 Treasure Capture Zones (A·B·C) with Twin Fortress sieges. Clear one quick 1v1 weak-bot match to unlock it.',
    bulletsVi: [
      '💎 Đứng trong vòng sáng A, B, C để chiếm lĩnh & cộng điểm lên 100 trước đối thủ',
      '🤝 Phối hợp cùng đồng đội, dùng kỹ năng Đẩy Lùi / Choáng đánh văng địch khỏi điểm',
      '🏰 Thắng 1 trận bot yếu 1vs1 để mở khóa Đấu Người 2vs2!',
    ],
    bulletsEn: [
      '💎 Stand inside glowing Zones A, B, C to capture & race to 100 team points',
      '🤝 Pair up with your AI ally & knock enemies out of capture circles with CC skills',
      '🏰 Clear 1 quick 1v1 weak-bot match to unlock 2v2 Online & Ranked!',
    ],
  },
  '3v3': {
    badgeVi: 'CHẾ ĐỘ 5VS5 MOBA · GRAND LINE RIFT (20 TRỤ · BỤI ẨN THÂN)',
    badgeEn: '5V5 MOBA · GRAND LINE RIFT (20 TOWERS · STEALTH BRUSH)',
    titleVi: 'Học Cách Chơi 5vs5 MOBA Trước Khi Đấu Người!',
    titleEn: 'Learn 5v5 MOBA Before Human PvP!',
    summaryVi:
      'Bản đồ 5vs5 MOBA rộng lớn gồm 3 đường, 20 trụ, cụm bụi phản ứng đa tầng (Kiếm Khí, Sương Mù, Tre Ảo Ảnh, Cộng Hưởng), Sea King/Kraken, Shop đồ [P] và hiệu ứng Choáng/Hất tung cho toàn bộ 43 tướng. Hãy hoàn thành 1 trận 1vs1 với bot yếu để mở khóa.',
    summaryEn:
      'Grand Line Rift features 3 lanes, 20 turrets, reactive multi-tier stealth bushes, Jungle bosses, Gold Shop [P], and bespoke Crowd Control across all 43 fighters. Clear one quick 1v1 weak-bot match to unlock it.',
    bulletsVi: [
      '🌿 Đi vào Cụm Bụi Phản Ứng để TÀNG HÌNH phục kích · Cẩn thận Trụ bắn rất đau (đợi Lính vào trước!)',
      '⚡ Dùng chiêu thức Choáng, Hất Tung, Làm Chậm, Kéo · Lên Lv.15 mở khóa Dạng Cực Hạn [{awaken}]',
      '🛒 [P] Mở Shop mua trang bị · [B] Biến Về Nhà Chính hồi HP · Cuộn chuột Zoom 9m–64m',
    ],
    bulletsEn: [
      '🌿 Enter Reactive Bushes for Stealth Ambush · Let Minions tank Turrets first!',
      '⚡ Chain Canon Stun/Knockback/Slow/Pull · Lv.15 unlocks final Gear/Awakened Forms [{awaken}]',
      '🛒 [P] Gold Shop · [B] Base Recall · Scroll/Slider Zoom 9m–64m',
    ],
  },
};

export const BotTrainingGateModal: React.FC<BotTrainingGateModalProps> = ({
  open,
  targetBucket,
  onClose,
  onStartBotPractice,
}) => {
  const { isEn } = useI18n();
  if (!open) return null;

  const clearedMap = readBotClearedModes();
  const effectiveBucket: TrainingModeBucket = targetBucket === '2v2' || targetBucket === '3v3' || targetBucket === '1v1' ? targetBucket : '1v1';
  const rule = BUCKET_RULES['1v1'];

  return (
    <div
      data-testid="bot-training-gate-modal"
      className="fixed inset-0 z-[145] flex items-center justify-center bg-slate-950/90 p-4 lp:p-2 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-full overflow-y-auto rounded-3xl border-2 border-amber-400/75 bg-gradient-to-b from-[#111c36] via-[#0b1326] to-[#070b15] p-5 sm:p-6 lp:px-5 lp:py-3 text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/55 bg-cyan-500/15 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-cyan-200">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{isEn ? rule.badgeEn : rule.badgeVi}</span>
            </span>
            <h2 className="mt-2 lp:mt-1 font-display text-xl sm:text-2xl font-black text-amber-200 leading-tight">
              {isEn ? rule.titleEn : rule.titleVi}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Đóng'}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-rose-600 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2 lp:mt-1 text-xs sm:text-sm lp:text-xs text-slate-300 leading-relaxed">
          {isEn ? rule.summaryEn : rule.summaryVi}
        </p>

        {/* Unlock Checklist across all 3 arenas */}
        <div className="mt-4 lp:mt-2 grid grid-cols-3 gap-2">
          {(['1v1', '2v2', '3v3'] as const).map((b) => {
            const unlocked = Boolean(clearedMap['1v1'] || clearedMap['2v2'] || clearedMap['3v3']);
            const isTarget = b === effectiveBucket;
            return (
              <div
                key={b}
                className={`rounded-xl border px-3 py-2 text-xs flex items-center justify-between gap-1.5 ${
                  unlocked
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : isTarget
                      ? 'border-amber-400/75 bg-amber-500/15 text-amber-200'
                      : 'border-slate-700 bg-slate-900/70 text-slate-400'
                }`}
              >
                <span className="font-black sm:truncate max-sm:text-[11px] max-sm:leading-tight">{getTrainingBucketLabel(b, isEn)}</span>
                {unlocked ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
              </div>
            );
          })}
        </div>

        {/* Highlights */}
        <ul className="mt-4 lp:mt-2 space-y-2 lp:space-y-1.5 rounded-2xl border border-amber-400/30 bg-slate-950/75 p-4 lp:p-3">
          {(isEn ? rule.bulletsEn : rule.bulletsVi).map((line, i) => (
            <li key={i} className="text-xs sm:text-[13px] font-semibold text-amber-100 leading-snug">
              {(isTouchScreen() && TOUCH_CONTROLS[isEn ? 'en' : 'vi'][i]) || fillKeys(line, isEn)}
            </li>
          ))}
        </ul>

        <div className="mt-5 lp:mt-2.5 flex flex-wrap items-center justify-between gap-3 lp:gap-2">
          <div className="text-[11px] font-semibold text-emerald-300">
            ✓ {isEn
              ? 'Play 1 quick 1v1 match (1,000 HP weak bot) -> unlocks ALL Ranked & PvP modes!'
              : 'Đấu 1 trận 1vs1 nhanh với Bot yếu 1.000 HP -> mở khóa toàn bộ Đấu Hạng & Đấu Người!'}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {isEn ? 'Later' : 'Để Sau'}
            </button>
            <button
              type="button"
              data-testid="bot-gate-start-now-btn"
              onClick={() => onStartBotPractice('1v1')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_26px_rgba(251,191,36,0.45)] cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <Swords className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? 'Start 1v1 Practice (Bot 1,000 HP)'
                  : 'Vào Đấu Thử 1vs1 (Bot 1.000 HP)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BotTrainingGateModal;
