import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Gift,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { getAppLanguage } from '../i18n';
import { TOUCH_CONTROLS, fillKeys, isTouchScreen } from '../game/GameSettings';
import {
  isOriginalHeroEdition,
  sanitizeOriginalIpText,
} from '../../shared/originalHeroEdition';

export const FEATURE_TOUR_STORAGE_KEY = 'gld_feature_tour_seen_v1';

interface TourSlide {
  id: string;
  tagVi: string;
  tagEn: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  image: string;
  accentGradient: string;
  borderGlow: string;
  highlightsVi: string[];
  highlightsEn: string[];
  tipVi: string;
  tipEn: string;
  icon: 'crown' | 'compass' | 'zap' | 'users' | 'swords' | 'gift';
}

const TOUR_SLIDES: readonly TourSlide[] = [
  {
    id: 'heroes_transform',
    tagVi: 'TÍNH NĂNG 1 · 43 TƯỚNG CANON 3D',
    tagEn: 'FEATURE 1 · 43 CANON 3D HEROES',
    titleVi: 'Rob Lucci CP0 (SS), Gear 5 Nika & Tứ Hoàng',
    titleEn: 'Rob Lucci CP0 (SS), Gear 5 Nika & Yonko Legends',
    subtitleVi:
      'Sở hữu 43 chiến binh One Piece sắc nét với hệ thống biến hình nhiều dạng ngay giữa trận đấu!',
    subtitleEn:
      'Command 43 detailed One Piece fighters with live mid-battle multi-form transformations!',
    image: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
    accentGradient: 'from-amber-500/25 via-orange-500/10 to-slate-950',
    borderGlow: 'border-amber-400/60 shadow-[0_0_45px_rgba(251,191,36,0.22)]',
    highlightsVi: [
      'Rob Lucci CP0 (Hạng SS): Base + Hattori → Báo Đốm Hybrid → Thức Tỉnh Hagoromo Lửa Đen',
      'Luffy Sau Time-Skip đầy đủ Gear 2 / 3 / 4 Boundman-Snakeman / Gear 5 Thần Mặt Trời Nika',
      'Nhấn [{awaken}] giữa trận để biến hình, mở bộ kỹ năng mới & bùng nổ hào quang Haki!',
    ],
    highlightsEn: [
      'Rob Lucci CP0 (Tier SS): CP0 Suit + Hattori -> Leopard Hybrid -> Awakened Black Flames',
      'Post-TS Luffy includes full Gear 2 / 3 / 4 Boundman-Snakeman / Gear 5 Sun God Nika',
      'Press [{awaken}] mid-battle to transform, unlock new skill sets, and ignite Haki auras!',
    ],
    tipVi: 'Mẹo cuốn: Tích 300 Nộ rồi bấm [{ult}] để kích hoạt Tuyệt Chiêu Điện Ảnh toàn màn hình!',
    tipEn: 'Pro Tip: Build 300 Rage and press [{ult}] to unleash full-screen Ultimate Cinema!',
    icon: 'crown',
  },
  {
    id: 'moba_3v3_bushes',
    tagVi: 'TÍNH NĂNG 2 · 5VS5 MOBA CHIẾN THUẬT',
    tagEn: 'FEATURE 2 · 5V5 TACTICAL MOBA',
    titleVi: '6 Bản Đồ Minh Họa · 36 Bụi Lớn Để Ẩn Nấp',
    titleEn: '6 Illustrated Maps · 36 Large Bushes to Hide In',
    subtitleVi:
      'Chơi tư duy chuẩn MOBA trên 6 chiến trường Grand Line, Wano, Marineford, Dressrosa, Egghead & Elbaf!',
    subtitleEn:
      'Outplay foes on 6 anime battlegrounds: Grand Line, Wano, Marineford, Dressrosa, Egghead, and Elbaf!',
    image: '/assets/maps/map_moba_wano_onigashima.jpg',
    accentGradient: 'from-emerald-500/25 via-teal-500/10 to-slate-950',
    borderGlow: 'border-emerald-400/60 shadow-[0_0_45px_rgba(16,185,129,0.22)]',
    highlightsVi: [
      'Đi vào bụi là địch bên ngoài không thấy bạn; núp yên một lúc thì bạn còn nhìn xa hơn',
      '20 trụ, săn Vua Biển & Kraken ăn bùa mạnh, mở khóa Dạng biến hình theo cấp độ',
      'Cuộn chuột hoặc thanh trượt để zoom camera gần-xa mượt mà từ 9m tới 64m theo tướng',
    ],
    highlightsEn: [
      'Step into a bush and enemies outside lose sight of you; wait there for a moment and you see farther',
      '20 turrets, Sea King & Kraken epic bosses, and level-based live form unlocks',
      'Scroll, pinch, or slide to zoom camera smoothly from 9m close-up to 64m tactical overview',
    ],
    tipVi: 'Bụi trên quảng trường giữa bản đồ và trên cù lao giữa sông canh được cả hai bên. Bản đồ nhỏ báo bạn "Đang ẩn" hay "Đã lộ vị trí".',
    tipEn: 'The beds on the middle plaza and on the river sandbanks watch both sides. The minimap tells you whether you are "Hidden" or "Spotted".',
    icon: 'compass',
  },
  {
    id: 'moba_cc_skills',
    tagVi: 'TÍNH NĂNG 3 · KHỐNG CHẾ CHUẨN NGUYÊN TÁC',
    tagEn: 'FEATURE 3 · CANON CROWD CONTROL',
    titleVi: 'Toàn Bộ 43 Tướng Nâng Cấp Choáng, Đẩy Lùi & Hất Tung',
    titleEn: 'All 43 Heroes Enhanced With Stun, Knockback & Airborne',
    subtitleVi:
      'Mỗi chiêu thức trong 5vs5 đều mang hiệu ứng khống chế đặc trưng đúng sức mạnh Trái Ác Quỷ & Haki!',
    subtitleEn:
      'Every hero in 5v5 packs lore-accurate Devil Fruit & Haki crowd control effects!',
    image: '/assets/portraits/forms/lucci_awakened.jpg?v=lucci6',
    accentGradient: 'from-purple-500/25 via-fuchsia-500/10 to-slate-950',
    borderGlow: 'border-purple-400/60 shadow-[0_0_45px_rgba(192,132,252,0.25)]',
    highlightsVi: [
      'Aokiji & Brook Đóng Băng Trói Chân · Enel & Nami Choáng Sét · Law & Râu Đen Kéo Lại',
      'Luffy, Garp, Kaido, Rob Lucci & Râu Trắng đánh Đẩy Lùi cực mạnh & Hất Tung đối thủ',
      'Có cơ chế kháng khống chế liên tiếp thông minh + Phép Tốc Biến/Tăng Tốc giải hiệu ứng!',
    ],
    highlightsEn: [
      'Aokiji & Brook Freeze Root · Enel & Nami Lightning Stun · Law & Blackbeard Gravity Pull',
      'Luffy, Garp, Kaido, Rob Lucci & Whitebeard deliver heavy Knockbacks & Airborne launches',
      'Smart diminishing returns prevent infinite stunlock + Sprint summoner cleanses active CC!',
    ],
    tipVi: 'Mẹo combo: Núp bụi → Kéo hoặc Choáng kẻ địch trước → Dồn sát thương hạ gục cực nhanh!',
    tipEn: 'Combo Tip: Ambush from brush -> Land Stun or Pull first -> Burst them down cleanly!',
    icon: 'zap',
  },
  {
    id: 'online_casual_rooms',
    tagVi: 'TÍNH NĂNG 4 · CHƠI ONLINE CÙNG BẠN BÈ',
    tagEn: 'FEATURE 4 · REALTIME ONLINE & CUSTOM ROOMS',
    titleVi: 'Mở Phòng Toàn Màn Hình · Đồng Bộ Mượt Mọi Chế Độ',
    titleEn: 'Full-Screen Casual Rooms · Smooth Multi-Mode Sync',
    subtitleVi:
      'Rủ bạn bè vào chung trận 1vs1, 1vs1 3 Tướng Luân Phiên, 2vs2 Pháo Đài Đôi hay 5vs5 MOBA!',
    subtitleEn:
      'Play live with friends across 1v1, 3-Hero Relay, 2v2 Twin-Stronghold, and 5v5 MOBA!',
    image: '/assets/landing/hero_grandline_clash.jpg',
    accentGradient: 'from-sky-500/25 via-cyan-500/10 to-slate-950',
    borderGlow: 'border-cyan-400/60 shadow-[0_0_45px_rgba(34,211,238,0.24)]',
    highlightsVi: [
      'Trang Mở Phòng Đấu Thường rộng rãi riêng biệt: chọn 6 bản đồ 5v5, mời bạn 1 chạm, gửi link mã phòng',
      'Đấu Thường KHÔNG tính / KHÔNG trừ điểm Rank — thoải mái luyện tướng mới cùng bạn bè!',
      'Đồng bộ chuyển động, đòn đánh, kỹ năng & máu trực tiếp giữa tất cả người chơi trong phòng',
    ],
    highlightsEn: [
      'Dedicated wide-screen Casual Room page: pick 6 maps, 1-click friend invite, shareable room link',
      'Unranked Casual rooms NEVER affect Ranked Stars/RP — practice freely with friends!',
      'Real-time transform, attack, skill, and HP synchronization across all players in the match',
    ],
    tipVi: 'Bấm "Mở Phòng" trên thanh chế độ để tạo mã phòng & rủ bạn chiến chung ngay lập tức!',
    tipEn: 'Click "Open Room" on the mode bar to create a code and invite friends immediately!',
    icon: 'users',
  },
  {
    id: 'combat_friendly_bots',
    tagVi: 'TÍNH NĂNG 5 · ĐÁNH ĐÃ TAY · DỄ LÀM QUEN',
    tagEn: 'FEATURE 5 · FLUID COMBAT & FRIENDLY BOTS',
    titleVi: 'Combo Mượt Mà · Bot Thân Thiện Cho Người Mới',
    titleEn: 'Fluid Combos · Beginner-Friendly Smart Bots',
    subtitleVi:
      'Điều khiển trực quan, ra đòn cực sướng tay, cùng mức độ Bot cân bằng giúp bạn dễ thắng & lên trình nhanh!',
    subtitleEn:
      'Intuitive controls, punchy hit impacts, and fair bots tuned for rewarding victories!',
    image: '/assets/portraits/outfits/skin_luffy_egghead_astro.jpg',
    accentGradient: 'from-rose-500/25 via-red-500/10 to-slate-950',
    borderGlow: 'border-rose-400/60 shadow-[0_0_45px_rgba(244,63,94,0.24)]',
    highlightsVi: [
      '[W A S D] Di chuyển · [{light}] Đánh chuỗi combo · [{skill1}] / [{skill2}] Kỹ năng đặc trưng · [{guard}] Đỡ hoàn hảo',
      'Bot đã được tinh chỉnh nhẹ tay hơn để người mới dễ tung trọn combo & bật Tuyệt Chiêu [{ult}]!',
      'Hơn 100+ Trang phục 3D cực chất (Luffy Egghead SSG, Wano, Elbaf...) giữ nguyên khi biến hình',
    ],
    highlightsEn: [
      '[W A S D] Move · [{light}] Combo Chain · [{skill1}] / [{skill2}] Signature Skills · [{guard}] Perfect Guard',
      'Bots are tuned to be welcoming so new captains can land combos and unleash [{ult}] Ultimates!',
      '100+ 3D Outfits (Luffy Egghead SSG, Wano, Elbaf...) carry seamlessly across forms',
    ],
    tipVi: 'Nhấn giữ [{guard}] đúng lúc địch ra đòn để kích hoạt Đỡ Hoàn Hảo phản công siêu ngầu!',
    tipEn: 'Time your [{guard}] guard right before impact to trigger a counter-ready Perfect Guard!',
    icon: 'swords',
  },
  {
    id: 'rewards_progression',
    tagVi: 'TÍNH NĂNG 6 · QUÀ TÂN THỦ & SĂN TRUY NÃ',
    tagEn: 'FEATURE 6 · REWARDS & BOUNTY PROGRESSION',
    titleVi: 'Điểm Danh 30 Ngày · Chiến Hạm · Bảng Ngọc 18 Ô',
    titleEn: '30-Day Calendar · Naval Flagships · 18-Rune Board',
    subtitleVi:
      'Mỗi trận đấu đều cộng Tiền Truy Nã, Vàng Berry, XP Tài Khoản và mở khóa phần thưởng cực lớn!',
    subtitleEn:
      'Every match builds your Bounty, Berry Gold, Account XP, and unlocks epic rewards!',
    image: '/assets/portraits/loki_elbaf.jpg?v=loki4',
    accentGradient: 'from-yellow-500/25 via-amber-500/10 to-slate-950',
    borderGlow: 'border-yellow-400/65 shadow-[0_0_45px_rgba(250,204,21,0.28)]',
    highlightsVi: [
      'Điểm danh 30 ngày nhận miễn phí tướng xịn (Ngày 7 & 30), Kim Cương & Bí Kíp Chiêu Thức',
      'Nâng cấp 8 Chiến Hạm (Thousand Sunny, Moby Dick, Naglfar...) bắn đại bác hỗ trợ trong trận',
      'Khảm 18 viên Ngọc Chòm Sao tăng sát thương chí mạng, hồi chiêu & leo hạng Vua Hải Tặc > 6 Tỷ Beri!',
    ],
    highlightsEn: [
      '30-Day Login Calendar awards FREE top heroes (Days 7 & 30), Diamonds & Skill Scrolls',
      'Upgrade 8 Naval Flagships (Thousand Sunny, Moby Dick, Naglfar...) for live cannon support',
      'Socket 18 Constellation Runes for crit/haste and climb past 6 Billion Berry Pirate King Bounty!',
    ],
    tipVi: 'Sẵn sàng ra khơi chưa Thuyền Trưởng? Chọn chế độ & bắt đầu trận chiến đầu tiên ngay!',
    tipEn: 'Ready to set sail, Captain? Pick your mode and launch your first battle now!',
    icon: 'gift',
  },
];

function SlideIcon({ kind }: { kind: TourSlide['icon'] }) {
  switch (kind) {
    case 'crown':
      return <Crown className="w-4 h-4 text-amber-300" />;
    case 'compass':
      return <Compass className="w-4 h-4 text-emerald-300" />;
    case 'zap':
      return <Zap className="w-4 h-4 text-purple-300" />;
    case 'users':
      return <Users className="w-4 h-4 text-cyan-300" />;
    case 'swords':
      return <Swords className="w-4 h-4 text-rose-300" />;
    case 'gift':
      return <Gift className="w-4 h-4 text-yellow-300" />;
  }
}

export interface FeatureOnboardingTourProps {
  open: boolean;
  onClose: () => void;
  onQuickStartMoba?: () => void;
  onOpenHeroes?: () => void;
}

export function FeatureOnboardingTour({
  open,
  onClose,
  onQuickStartMoba,
  onOpenHeroes,
}: FeatureOnboardingTourProps) {
  const [step, setStep] = useState(0);
  const isEn = getAppLanguage() === 'en';
  const total = TOUR_SLIDES.length;
  const rawSlide = TOUR_SLIDES[step] ?? TOUR_SLIDES[0];
  const slide: TourSlide = isOriginalHeroEdition()
    ? {
        ...rawSlide,
        tagVi: sanitizeOriginalIpText(rawSlide.tagVi, 'vi'),
        tagEn: sanitizeOriginalIpText(rawSlide.tagEn, 'en'),
        titleVi: sanitizeOriginalIpText(rawSlide.titleVi, 'vi'),
        titleEn: sanitizeOriginalIpText(rawSlide.titleEn, 'en'),
        subtitleVi: sanitizeOriginalIpText(rawSlide.subtitleVi, 'vi'),
        subtitleEn: sanitizeOriginalIpText(rawSlide.subtitleEn, 'en'),
        highlightsVi: rawSlide.highlightsVi.map((h) => sanitizeOriginalIpText(h, 'vi')),
        highlightsEn: rawSlide.highlightsEn.map((h) => sanitizeOriginalIpText(h, 'en')),
        tipVi: sanitizeOriginalIpText(rawSlide.tipVi, 'vi'),
        tipEn: sanitizeOriginalIpText(rawSlide.tipEn, 'en'),
      }
    : rawSlide;
  const isLast = step >= total - 1;

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const markSeenAndClose = useCallback(() => {
    try {
      window.localStorage.setItem(FEATURE_TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onClose();
  }, [onClose]);

  const handleNext = useCallback(() => {
    if (isLast) {
      markSeenAndClose();
    } else {
      setStep((s) => Math.min(total - 1, s + 1));
    }
  }, [isLast, markSeenAndClose, total]);

  const handlePrev = useCallback(() => {
    setStep((s) => Math.max(0, s - 1));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // Keys typed into a text box belong to that box, Enter above all: it sends the message.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        markSeenAndClose();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleNext, handlePrev, markSeenAndClose]);

  if (!open) return null;

  return (
    <div
      data-testid="feature-onboarding-tour"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-6 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Grand Battle Grounds Feature Tour' : 'Giới thiệu tính năng Grand Battle Grounds'}
    >
      <div
        className={`relative w-full max-w-[920px] overflow-hidden rounded-3xl border-2 bg-gradient-to-br ${slide.accentGradient} ${slide.borderGlow} bg-slate-950/95 text-slate-100`}
      >
        {/* Top bar: step counter + Skip button */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-950/70 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {isEn ? `Guide ${step + 1} / ${total}` : `Khám Phá ${step + 1} / ${total}`}
            </span>
            <span className="hidden sm:inline text-xs font-semibold text-slate-400">
              {isEn
                ? 'Click Next or press Space/Enter to continue'
                : 'Ấn Tiếp Theo hoặc phím Space / Enter để xem liên tiếp'}
            </span>
          </div>
          <button
            type="button"
            onClick={markSeenAndClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-900/90 px-3.5 py-1.5 text-xs font-bold text-slate-300 transition hover:border-rose-400/60 hover:bg-rose-950/60 hover:text-white cursor-pointer"
          >
            <span>{isEn ? 'Skip Tour' : 'Bỏ qua'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body: 2-column showcase */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 p-5 sm:p-6 items-center">
          {/* Left: High-impact visual preview */}
          <div className="md:col-span-5">
            <div className="relative aspect-[4/4.4] w-full overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl">
              <img
                src={slide.image}
                alt={isEn ? slide.titleEn : slide.titleVi}
                className="h-full w-full object-cover object-[50%_18%] transition-transform duration-500 hover:scale-105"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/20" />
              <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 backdrop-blur-md">
                <SlideIcon kind={slide.icon} />
                <span className="text-[11px] font-black uppercase tracking-wide text-white truncate">
                  {isEn ? slide.tagEn : slide.tagVi}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Exciting feature pitch + highlights + pro tip */}
          <div className="md:col-span-7 flex flex-col gap-3.5">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-300">
              <SlideIcon kind={slide.icon} />
              {isEn ? slide.tagEn : slide.tagVi}
            </div>

            <h2 className="text-2xl sm:text-3xl font-black leading-tight text-white tracking-tight">
              {isEn ? slide.titleEn : slide.titleVi}
            </h2>

            <p className="text-sm text-slate-300 leading-relaxed">
              {isEn ? slide.subtitleEn : slide.subtitleVi}
            </p>

            <ul className="space-y-2">
              {(isEn ? slide.highlightsEn : slide.highlightsVi).map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-slate-900/75 px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-100"
                >
                  <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>{item.includes('{light}') && isTouchScreen() ? TOUCH_CONTROLS[isEn ? 'en' : 'vi'][0] : fillKeys(item, isEn)}</span>
                </li>
              ))}
            </ul>

            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200">
              💡 {fillKeys(isEn ? slide.tipEn : slide.tipVi, isEn)}
            </div>

            {isLast && (onQuickStartMoba || onOpenHeroes) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onQuickStartMoba && (
                  <button
                    type="button"
                    onClick={() => {
                      markSeenAndClose();
                      onQuickStartMoba();
                    }}
                    className="rounded-xl border border-emerald-400/60 bg-emerald-600/30 px-3.5 py-2 text-xs font-black text-emerald-200 hover:bg-emerald-500/40 transition cursor-pointer"
                  >
                    🌿 {isEn ? 'Try 5v5 MOBA Now' : 'Thử Ngay 5vs5 MOBA'}
                  </button>
                )}
                {onOpenHeroes && (
                  <button
                    type="button"
                    onClick={() => {
                      markSeenAndClose();
                      onOpenHeroes();
                    }}
                    className="rounded-xl border border-amber-400/60 bg-amber-600/25 px-3.5 py-2 text-xs font-black text-amber-200 hover:bg-amber-500/35 transition cursor-pointer"
                  >
                    🐆 {isEn ? 'Inspect Rob Lucci SS & 43 Heroes' : 'Xem Rob Lucci SS & 43 Tướng'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer: step dots + Back / Skip / Next continuous-click button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-slate-950/85 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {TOUR_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === step
                    ? 'w-8 bg-gradient-to-r from-amber-400 to-orange-500 shadow-[0_0_12px_rgba(251,191,36,0.7)]'
                    : idx < step
                      ? 'w-2.5 bg-amber-400/55 hover:bg-amber-300'
                      : 'w-2.5 bg-slate-700 hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            {step > 0 && (
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-white/35 hover:text-white transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                {isEn ? 'Back' : 'Quay lại'}
              </button>
            )}

            <button
              type="button"
              onClick={markSeenAndClose}
              className="rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-xs font-bold text-slate-400 hover:text-white transition cursor-pointer"
            >
              {isEn ? 'Skip' : 'Bỏ qua'}
            </button>

            <button
              type="button"
              data-testid="feature-tour-next-btn"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-5 py-2.5 text-sm font-black text-slate-950 shadow-[0_0_24px_rgba(251,146,60,0.5)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
            >
              <span>
                {isLast
                  ? isEn
                    ? 'Start Playing Now!'
                    : 'Bắt Đầu Chiến Ngay!'
                  : isEn
                    ? `Next (${step + 1}/${total})`
                    : `Tiếp Theo (${step + 1}/${total})`}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
