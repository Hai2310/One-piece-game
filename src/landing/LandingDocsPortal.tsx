import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  CreditCard,
  Crown,
  FileText,
  Flame,
  Gamepad2,
  HelpCircle,
  Info,
  Keyboard,
  Lock,
  LogIn,
  Mail,
  Monitor,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import './landing.css';
import { BrandEmblem } from '../components/BrandLogo';
import { GrandLineAtmosphereCanvas } from './GrandLineAtmosphereCanvas';
import { useLenisSmoothScroll } from './useLenisSmoothScroll';
import {
  persistWebLang,
  readInitialWebLang,
  WEB_LANG_EVENT_NAME,
  WEB_LANG_STORAGE_KEY,
  type WebLang,
} from './landingData';
import { comboGuide } from '../game/comboGuide';
import { fillKeys, TOUCH_CONTROLS } from '../game/GameSettings';

/** Texts and key caps name actions; the guide shows the keyboard keys this visitor really uses. */
const pcKeys = (text: string, isEn: boolean) => fillKeys(text, isEn, undefined, false);
const DocsEnglish = React.createContext(true);

export type DocsSectionId =
  | 'guide'
  | 'controls'
  | 'ranked'
  | 'privacy'
  | 'terms'
  | 'fair-play'
  | 'refund'
  | 'faq';

export const DOCS_SECTION_PATHS: Record<DocsSectionId, string> = {
  guide: '/guide',
  controls: '/controls',
  ranked: '/ranked-guide',
  faq: '/support',
  privacy: '/privacy',
  terms: '/terms',
  'fair-play': '/fair-play',
  refund: '/refund',
};

export function getDocsPathForSection(section: DocsSectionId): string {
  return DOCS_SECTION_PATHS[section] ?? '/guide';
}

export interface LandingDocsPortalProps {
  initialSection: DocsSectionId;
  onBackToLanding: () => void;
  onEnterGame: (opts?: { heroId?: string; captainName?: string; openTab?: string }) => void;
  onOpenAuth?: (tab?: 'LOGIN' | 'REGISTER') => void;
  onChangeSection?: (section: DocsSectionId) => void;
}

interface DocsNavItem {
  id: DocsSectionId;
  group: 'guide' | 'legal';
  path: string;
  shortTitleEn: string;
  shortTitleVi: string;
  titleEn: string;
  titleVi: string;
  subtitleEn: string;
  subtitleVi: string;
  readTimeEn: string;
  readTimeVi: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

const DOCS_NAV_ITEMS: readonly DocsNavItem[] = [
  {
    id: 'guide',
    group: 'guide',
    path: '/guide',
    shortTitleEn: 'Combat & Awakening',
    shortTitleVi: 'Chiến Đấu & Thức Tỉnh',
    titleEn: 'Complete Combat & Awakening Guide',
    titleVi: 'Hướng Dẫn Chiến Đấu & Thức Tỉnh Toàn Tập',
    subtitleEn:
      'Master 43 canon heroes, 103+ 3D outfits, Advanced Observation Haki future-sight dodge, the 10-Node Haki Altar, URF / 8-Island Saga / 4 Raid Bosses, and 8 Pirate Ships.',
    subtitleVi:
      'Làm chủ 43 Đấu Sĩ, 103+ trang phục 3D, Haki Quan Sát Cấp Cao né Chiêu Cuối, Tinh Bàn Haki 10 Nút, URF / Chiến Dịch 8 Đảo / 4 Boss Tứ Hoàng và 8 Kỳ Hạm.',
    readTimeEn: '7 min read',
    readTimeVi: 'Đọc 7 phút',
    icon: BookOpen,
  },
  {
    id: 'controls',
    group: 'guide',
    path: '/controls',
    shortTitleEn: 'Controls & Combos',
    shortTitleVi: 'Phím & Chuỗi Combo',
    titleEn: 'Full Keyboard, Tag-Switch & Combo Controls',
    titleVi: 'Bản Đồ Phím, Đổi Tướng & Chuỗi Combo Chuẩn',
    subtitleEn:
      'Complete P1, P2 Local Versus, Tag-Switch, Observation Haki QTE Dodge, Transformation shortcuts, Combined Team Ultimates, and Arena Recording.',
    subtitleVi:
      'Tra cứu đầy đủ phím P1, P2 đấu cục bộ 2 người, đổi tướng [{tag}]/[{tag_alt}], né Haki Quan Sát QTE, phím tắt biến hình, Hợp Kích 3 Tướng và quay clip trận đấu.',
    readTimeEn: '4 min read',
    readTimeVi: 'Đọc 4 phút',
    icon: Keyboard,
  },
  {
    id: 'ranked',
    group: 'guide',
    path: '/ranked-guide',
    shortTitleEn: 'Ranked & Ship Draft',
    shortTitleVi: 'Đấu Hạng & Chọn Thuyền',
    titleEn: 'Ranked Arena, 2-Phase Ship Draft & Bounty ELO Guide',
    titleVi: 'Đấu Hạng, Chọn Thuyền 2 Pha & Hệ Thống Truy Nã ELO',
    subtitleEn:
      'Explore all 3 independent Ranked ladders, the 2-Phase Pre-Battle Ship Draft, 100% Fair-Play 2,250 HP normalization, and Bounty Tiers.',
    subtitleVi:
      'Khám phá 3 bảng Xếp Hạng độc lập, cơ chế Chọn Thuyền 2 Pha trước trận, chuẩn hóa công bằng 2,250 HP và lộ trình 6 bậc Truy Nã.',
    readTimeEn: '5 min read',
    readTimeVi: 'Đọc 5 phút',
    icon: Trophy,
  },
  {
    id: 'faq',
    group: 'guide',
    path: '/support',
    shortTitleEn: 'FAQ & Support',
    shortTitleVi: 'FAQ & Hỗ Trợ',
    titleEn: 'Frequently Asked Questions & Troubleshooting',
    titleVi: 'Câu Hỏi Thường Gặp & Hỗ Trợ Kỹ Thuật',
    subtitleEn:
      'Optimize WebGL2 60 FPS performance, sync Cloud saves, upload custom avatars, troubleshoot Room Codes, and reach official Player Support.',
    subtitleVi:
      'Tối ưu hiệu năng WebGL2 60 FPS, đồng bộ tài khoản Đám Mây, ảnh đại diện cá nhân, xử lý lỗi Mã Phòng và liên hệ Đội Ngũ Hỗ Trợ chính thức.',
    readTimeEn: '4 min read',
    readTimeVi: 'Đọc 4 phút',
    icon: HelpCircle,
  },
  {
    id: 'privacy',
    group: 'legal',
    path: '/privacy',
    shortTitleEn: 'Privacy Policy',
    shortTitleVi: 'Chính Sách Bảo Mật',
    titleEn: 'Privacy Policy',
    titleVi: 'Chính Sách Bảo Mật',
    subtitleEn:
      'Transparent disclosure of what data GRAND BATTLE GROUNDS collects, how accounts and telemetry are protected, cookies/storage usage, and your rights.',
    subtitleVi:
      'Công bố minh bạch dữ liệu GRAND BATTLE GROUNDS thu thập, phương thức mã hóa bảo vệ tài khoản, cách dùng Cookie/localStorage và quyền kiểm soát dữ liệu của bạn.',
    readTimeEn: '5 min read',
    readTimeVi: 'Đọc 5 phút',
    icon: Lock,
  },
  {
    id: 'terms',
    group: 'legal',
    path: '/terms',
    shortTitleEn: 'Terms of Service',
    shortTitleVi: 'Điều Khoản Sử Dụng',
    titleEn: 'Terms of Service',
    titleVi: 'Điều Khoản Sử Dụng',
    subtitleEn:
      'Account eligibility, Online Ranked conduct standards, virtual currency license terms, IP notice, and service governance.',
    subtitleVi:
      'Điều kiện tài khoản, quy tắc ứng xử trong Đấu Hạng & Trò chuyện Tổ đội, giấy phép vật phẩm ảo, thông báo bản quyền và vận hành dịch vụ.',
    readTimeEn: '5 min read',
    readTimeVi: 'Đọc 5 phút',
    icon: FileText,
  },
  {
    id: 'fair-play',
    group: 'legal',
    path: '/fair-play',
    shortTitleEn: 'Fair Play & Anti-Cheat',
    shortTitleVi: 'Công Bằng & Chống Gian Lận',
    titleEn: 'Fair Play & Anti-Cheat Policy',
    titleVi: 'Chính Sách Công Bằng & Chống Gian Lận',
    subtitleEn:
      'Zero-tolerance anti-tampering enforcement, the 15-second rage-quit forfeit rule, transparent 4-tier penalties, and human appeal review.',
    subtitleVi:
      'Cam kết không khoan nhượng với gian lận bộ nhớ/tốc độ, luật xử thua thoát trận 15 giây, khung phạt 4 cấp minh bạch và quy trình khiếu nại.',
    readTimeEn: '4 min read',
    readTimeVi: 'Đọc 4 phút',
    icon: ShieldCheck,
  },
  {
    id: 'refund',
    group: 'legal',
    path: '/refund',
    shortTitleEn: 'Payment & Refund Policy',
    shortTitleVi: 'Thanh Toán & Hoàn Tiền',
    titleEn: 'Payment, Top-Up & Refund Policy',
    titleVi: 'Chính Sách Thanh Toán, Nạp & Hoàn Tiền',
    subtitleEn:
      'Official PayPal Checkout (USD) and VietQR / MB Bank (VND) processing, instant automatic delivery, 7-day refund eligibility, and chargeback rules.',
    subtitleVi:
      'Cổng thanh toán chính thức PayPal (USD) và VietQR / MB Bank (VND), giao Kim Cương/VIP tự động tức thì, quyền hoàn tiền trong 7 ngày và quy định tranh chấp.',
    readTimeEn: '4 min read',
    readTimeVi: 'Đọc 4 phút',
    icon: CreditCard,
  },
];

const SUPPORT_EMAIL = 'support@grandbattlegrounds.com';

function KeyCap({
  label,
  gold = false,
}: {
  label: string;
  gold?: boolean;
}): React.ReactElement {
  const isEn = React.useContext(DocsEnglish);
  return (
    <kbd className={`gld-kbd-chip ${gold ? 'gld-kbd-chip-gold' : ''}`}>
      {pcKeys(label, isEn)}
    </kbd>
  );
}

function KeySequence({
  keys,
  joiner = '+',
  gold = false,
}: {
  keys: string[];
  joiner?: '+' | '→' | '/';
  gold?: boolean;
}): React.ReactElement {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {keys.map((k, idx) => (
        <React.Fragment key={`${k}-${idx}`}>
          {idx > 0 && (
            <span className="px-0.5 text-[11px] font-bold text-[#8a8477] select-none">
              {joiner}
            </span>
          )}
          <KeyCap label={k} gold={gold} />
        </React.Fragment>
      ))}
    </span>
  );
}

function CalloutBox({
  variant = 'gold',
  title,
  children,
}: {
  variant?: 'gold' | 'info' | 'warning' | 'emerald';
  title: string;
  children: React.ReactNode;
}): React.ReactElement {
  const styles = {
    gold: {
      wrapper: 'border-[#e5b84b]/35 border-l-[#e5b84b] bg-[#14130f]',
      icon: 'text-[#e5b84b]',
      title: 'text-[#f3cf72]',
      IconComp: Sparkles,
    },
    info: {
      wrapper: 'border-sky-400/25 border-l-sky-400 bg-[#0c1626]',
      icon: 'text-sky-400',
      title: 'text-sky-300',
      IconComp: Info,
    },
    warning: {
      wrapper: 'border-[#d93829]/35 border-l-[#d93829] bg-[#1a0f14]',
      icon: 'text-[#ef5a4c]',
      title: 'text-[#fca5a5]',
      IconComp: AlertTriangle,
    },
    emerald: {
      wrapper: 'border-emerald-400/30 border-l-emerald-400 bg-[#0b1917]',
      icon: 'text-emerald-400',
      title: 'text-emerald-300',
      IconComp: ShieldCheck,
    },
  }[variant];

  const IconComp = styles.IconComp;

  return (
    <div className={`gld-docs-callout rounded-lg p-4 sm:p-5 ${styles.wrapper}`}>
      <div className="flex items-start gap-3">
        <IconComp className={`mt-0.5 h-4 w-4 shrink-0 ${styles.icon}`} strokeWidth={1.75} />
        <div className="min-w-0">
          <div className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${styles.title}`}>
            {title}
          </div>
          <div className="mt-1.5 text-sm leading-relaxed text-[#d4cec2] max-w-[78ch]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({
  id,
  eyebrow,
  title,
  icon: Icon,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  icon?: React.FC<{ className?: string; strokeWidth?: number }>;
}): React.ReactElement {
  return (
    <div id={id} className="scroll-mt-24 pt-2">
      {eyebrow && (
        <div className="gld-font-telemetry text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#e5b84b]">
          {eyebrow}
        </div>
      )}
      <h2 className="mt-1 flex items-center gap-2.5 gld-font-headline text-2xl sm:text-[28px] font-bold uppercase tracking-tight text-[#f8f5ee]">
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#e5b84b]/35 bg-[#101829] text-[#e5b84b]">
            <Icon className="h-4 w-4" strokeWidth={1.75} />
          </span>
        )}
        <span>{title}</span>
      </h2>
      <div className="gld-brass-rule mt-3" />
    </div>
  );
}

/* ==========================================================================
   DATA TABLES FOR GUIDE, CONTROLS, RANKED & FAQ SECTIONS
   ========================================================================== */

interface HeroArchetypeRow {
  heroEn: string;
  heroVi: string;
  tier: string;
  formsEn: string;
  formsVi: string;
  signatureEn: string;
  signatureVi: string;
}

const MULTI_FORM_HERO_HIGHLIGHTS: readonly HeroArchetypeRow[] = [
  {
    heroEn: 'Pre-TS Monkey D. Luffy',
    heroVi: 'Luffy Trước Time-Skip',
    tier: 'S → SS',
    formsEn: 'Base → Gear 2 (Jet Speed) → Gear 3 (Giant Limbs)',
    formsVi: 'Cơ Bản → Gear 2 (Siêu Tốc) → Gear 3 (Cự Nhân)',
    signatureEn: 'Free Starter Hero · Jet Gatling & Giant Bazooka',
    signatureVi: 'Tặng Miễn Phí Tân Thủ · Jet Gatling & Giant Bazooka',
  },
  {
    heroEn: 'Post-TS Luffy (Fish-Man → Onigashima)',
    heroVi: 'Luffy Sau Time-Skip (Tân Thế Giới)',
    tier: 'SS → SSS+',
    formsEn: 'Base → Gear 2/3 → Gear 4 Boundman / Snakeman ([{gear4_toggle}]) → Gear 5 Sun God Nika',
    formsVi: 'Cơ Bản → Gear 2/3 → Gear 4 Boundman / Snakeman ([{gear4_toggle}]) → Gear 5 Thần Mặt Trời Nika',
    signatureEn: 'Toggle Boundman/Snakeman mid-fight · Bajrang Gun SSS+',
    signatureVi: 'Đổi linh hoạt Boundman/Snakeman · Bajrang Gun SSS+',
  },
  {
    heroEn: 'Kaido of the Beasts',
    heroVi: 'Bách Thú Kaido',
    tier: 'SSS → SSS+',
    formsEn: 'Base → Giant Azure Dragon → Conqueror Hybrid → Flame Dragon Kaen Daiko',
    formsVi: 'Cơ Bản → Thanh Long Khổng Lồ → Nhân Thú Bá Vương → Hỏa Long Kaen Daiko',
    signatureEn: 'Aerial Bolo Breath, Super-Armor Hybrid & Death Destroyer Bagua',
    signatureVi: 'Bolo Breath không chiến, Siêu Giáp Nhân Thú & Lôi Minh Bát Quái',
  },
  {
    heroEn: 'Prince Loki (Elbaf)',
    heroVi: 'Hoàng Tử Loki (Elbaf)',
    tier: 'SSS+',
    formsEn: 'Elbaf Base → Hammer Ragnir → Giant Hybrid → Black Dragon Níðhöggr',
    formsVi: 'Cơ Bản Elbaf → Búa Thần Ragnir → Khổng Lồ Lai → Hắc Long Níðhöggr',
    signatureEn: 'Frost-Thunder Seastone Chains & Primordial Dragon Extinction',
    signatureVi: 'Xiềng Xích Băng Lôi & Thái Cổ Hắc Long Tuyệt Diệt',
  },
  {
    heroEn: 'General Franky (BF-38)',
    heroVi: 'Tướng Quân Franky (BF-38)',
    tier: 'S → SS',
    formsEn: 'Cyborg Base → Iron Pirate General Franky BF-38 Armored Mech',
    formsVi: 'Cyborg Cơ Bản → Thiết Giáp Tướng Quân Franky BF-38',
    signatureEn: 'Heavy Armor plating, General Cannon & Radical Beam',
    signatureVi: 'Giáp thép chống khựng đòn, Đại Pháo Tướng Quân & Radical Beam',
  },
  {
    heroEn: 'Fleet Admiral Sengoku',
    heroVi: 'Thủy Sư Đô Đốc Sengoku',
    tier: 'SSS',
    formsEn: 'Marine Fleet Admiral → Golden Buddha Daibutsu Awakening',
    formsVi: 'Thủy Sư Đô Đốc → Đại Phật Hoàng Kim Daibutsu',
    signatureEn: 'Colossal Golden Palm Shockwaves with Arena-Wide Knockback',
    signatureVi: 'Chưởng Sóng Xung Kích Đại Phật Hoàng Kim đẩy lùi diện rộng',
  },
];

interface PirateShipRow {
  rank: number;
  name: string;
  tier: string;
  accessEn: string;
  accessVi: string;
  broadsideEn: string;
  broadsideVi: string;
  keyNumbersEn: string;
  keyNumbersVi: string;
}

const PIRATE_SHIPS_GUIDE: readonly PirateShipRow[] = [
  {
    rank: 1,
    name: 'Going Merry',
    tier: 'S',
    accessEn: 'Free Starter',
    accessVi: 'Tặng Miễn Phí',
    broadsideEn: 'Klabautermann Breeze Heal & Speed',
    broadsideVi: 'Hồi Phục Klabautermann & Tăng Tốc',
    keyNumbersEn: '+12% Team HP Heal · +20% SPD (6s)',
    keyNumbersVi: 'Hồi +12% HP Đội · +20% Tốc Chạy (6s)',
  },
  {
    rank: 2,
    name: 'Polar Tang',
    tier: 'SS',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'K-ROOM Toxic Torpedo Salvo',
    broadsideVi: 'Ngư Lôi Độc Dược K-ROOM',
    keyNumbersEn: '9% Max HP Poison DoT · -22% Enemy DEF',
    keyNumbersVi: 'Rút Độc 9% HP · Giảm 22% Giáp Địch',
  },
  {
    rank: 3,
    name: 'Moby Dick',
    tier: 'SSS',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Gura Gura Quake Bastion',
    broadsideVi: 'Đại Pháo Sóng Thần & Khiên Bạch Kình',
    keyNumbersEn: '+38% Armor Shield (7s) · 0.75s Quake Stun',
    keyNumbersVi: 'Khiên Giảm 38% ST (7s) · Choáng 0.75s',
  },
  {
    rank: 4,
    name: 'Red Force',
    tier: 'SSS',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Crimson Conqueror Haki Surge',
    broadsideVi: 'Pháo Rồng Đỏ Haki Bá Vương',
    keyNumbersEn: '+30% Team ATK (7s) · +65 Instant Rage',
    keyNumbersVi: '+30% Công Kích Đội (7s) · +65 Nộ Tướng',
  },
  {
    rank: 5,
    name: 'Queen Mama Chanter',
    tier: 'SSS',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Totto Land Candy & Soul Fire Chorus',
    broadsideVi: 'Hợp Xướng Pháo Kẹo Độc & Lửa Linh Hồn',
    keyNumbersEn: '11% Dual Burn+Poison DoT · 9% Team Heal',
    keyNumbersVi: 'Rút 11% HP Độc+Lửa · Hút Hồi 9% HP',
  },
  {
    rank: 6,
    name: 'Thousand Sunny',
    tier: 'SSS+',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Gaon Cannon Beam & Coup de Burst',
    broadsideVi: 'Siêu Pháo Gaon Cannon & Coup de Burst',
    keyNumbersEn: '13.5% Max HP AoE · +22% ATK & SPD',
    keyNumbersVi: '13.5% HP Sát Thương Nổ · +22% ATK/Tốc',
  },
  {
    rank: 7,
    name: 'Oro Jackson',
    tier: 'SSS+',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Laugh Tale Conqueror True-Crit Barrage',
    broadsideVi: 'Hải Pháo Hoàng Kim Xuyên Giáp Bá Vương',
    keyNumbersEn: '14.5% Direct DMG · -30% DEF · +34% ATK',
    keyNumbersVi: '14.5% HP Trực Diện · Xuyên 30% Giáp · +34% ATK',
  },
  {
    rank: 8,
    name: 'Naglfar Elbaf',
    tier: 'SSS+',
    accessEn: 'Gold / Diamonds',
    accessVi: 'Vàng / Kim Cương',
    broadsideEn: 'Ragnarok Black-Thunder Colossus Salvo',
    broadsideVi: 'Mưa Pháo Hắc Lôi Ragnarok Elbaf',
    keyNumbersEn: '1.1s Stun · 13%+5% Thunder DMG · +26% DEF',
    keyNumbersVi: 'Tê Liệt 1.1s · 13%+5% Lôi Hỏa · +26% Giáp',
  },
];

interface KeybindEntry {
  keys: string[];
  joiner?: '+' | '→' | '/';
  actionEn: string;
  actionVi: string;
  detailEn: string;
  detailVi: string;
  gold?: boolean;
}

const P1_CORE_CONTROLS: readonly KeybindEntry[] = [
  {
    keys: ['{up}', '{left}', '{down}', '{right}'],
    joiner: '/',
    actionEn: '3D Arena Movement',
    actionVi: 'Di Chuyển 360° Trong Võ Đài',
    detailEn: 'Strafe, advance, and circle around projectiles at 60 FPS.',
    detailVi: 'Tiến lùi, đảo góc và né đạn tầm xa mượt mà ở 60 FPS.',
  },
  {
    keys: ['{jump}'],
    actionEn: 'Jump / QTE Button Select',
    actionVi: 'Bật Nhảy / Xác Nhận Nút QTE',
    detailEn: 'Launch into aerial attacks or confirm QTE prompts.',
    detailVi: 'Bật nhảy đánh trên không hoặc chốt thao tác QTE.',
  },
  {
    keys: ['{dash}'],
    actionEn: 'Flash Dash / Quick Evade',
    actionVi: 'Lướt Nhanh / Né Đòn',
    detailEn: 'Cancel recovery frames or sidestep linear ultimates.',
    detailVi: 'Cắt động tác thừa hoặc lách ngang khỏi chiêu bắn thẳng.',
  },
  {
    keys: ['{light}'],
    actionEn: 'Light Attack String',
    actionVi: 'Đánh Thường Liên Hoàn',
    detailEn: 'Fast combo starter that chains cleanly into Skills & Ults.',
    detailVi: 'Đòn khởi phát nhanh, nối mượt sang Tuyệt Kỹ & Chiêu Cuối.',
  },
  {
    keys: ['{heavy}'],
    actionEn: 'Heavy Attack / Guard Break',
    actionVi: 'Đòn Nặng / Phá Giáp Phòng Thủ',
    detailEn: 'Shatters blocking opponents and launches into juggles.',
    detailVi: 'Phá vỡ thế đỡ của địch và hất tung mở combo.',
    gold: true,
  },
  {
    keys: ['{guard}'],
    actionEn: 'Guard / Haki Block',
    actionVi: 'Phòng Thủ / Đỡ Đòn',
    detailEn: 'Reduces incoming damage; watch out for heavy attacks, they break a guard.',
    detailVi: 'Giảm sát thương nhận vào; cẩn trọng đòn nặng phá thế đỡ.',
  },
  {
    keys: ['{skill1}', '{skill2}'],
    joiner: '/',
    actionEn: 'Signature Special 1 & Special 2',
    actionVi: 'Tuyệt Kỹ 1 & Tuyệt Kỹ 2',
    detailEn: 'Character-unique Devil Fruit & Haki specials with directional variants.',
    detailVi: 'Hai kỹ năng chủ lực đặc trưng của tướng, hỗ trợ hướng W/S.',
    gold: true,
  },
  {
    keys: ['{ult}'],
    actionEn: 'Grand Ultimate Finisher',
    actionVi: 'Đại Tuyệt Kỹ (Ultimate)',
    detailEn: 'Cinematic high-impact super move when Rage gauge is charged.',
    detailVi: 'Chiêu cuối điện ảnh bùng nổ sát thương khi đủ thanh Nộ.',
    gold: true,
  },
  {
    keys: ['{chase}'],
    actionEn: 'High-Speed Chase',
    actionVi: 'Truy Kích Cao Tốc',
    detailEn: 'Instantly closes distance after knockback to extend combos.',
    detailVi: 'Lao áp sát tức thì sau khi đánh văng để nối tiếp combo.',
  },
];

const TAG_FORM_CONTROLS: readonly KeybindEntry[] = [
  {
    keys: ['{tag}'],
    actionEn: 'Tag-Switch Partner 1',
    actionVi: 'Đổi Đồng Đội 1 (Partner 1)',
    detailEn: 'Swaps immediately to Squad Slot 2 in 3-Hero Tag Team matches.',
    detailVi: 'Chuyển ngay sang đồng đội dự bị 1 trong chế độ Đổi Tướng 3 Người.',
    gold: true,
  },
  {
    keys: ['{tag_alt}'],
    actionEn: 'Tag-Switch Partner 2',
    actionVi: 'Đổi Đồng Đội 2 (Partner 2)',
    detailEn: 'Quick-switches directly to Squad Slot 3 for fresh HP & combos.',
    detailVi: 'Đổi nhanh sang đồng đội dự bị 2 để giữ máu và nối chiêu.',
    gold: true,
  },
  {
    keys: ['{assist}'],
    actionEn: 'Call Assist Partner',
    actionVi: 'Gọi Đồng Đội Hỗ Trợ (Assist)',
    detailEn: 'Summons a bench ally for a cover strike without tagging out.',
    detailVi: 'Triệu hồi đồng đội tung chiêu yểm trợ mà không cần rời sân.',
    gold: true,
  },
  {
    keys: ['{skill1}', '{skill2}', '{ult}'],
    joiner: '+',
    actionEn: '3-Hero Combined Team Ultimate (or [{transform_next}])',
    actionVi: 'Hợp Kích Tối Thượng 3 Tướng (hoặc [{transform_next}])',
    detailEn: 'Requires 300/300/300 full Rage across all 3 squad fighters!',
    detailVi: 'Kích hoạt khi cả 3 đấu sĩ trong đội đều đầy 300/300/300 Nộ!',
    gold: true,
  },
  {
    keys: ['{kenbunshoku}'],
    actionEn: 'Advanced Observation Haki Future-Sight Dodge (QTE)',
    actionVi: 'Haki Quan Sát Cấp Cao · Thấu Thị Né Chiêu Cuối (QTE)',
    detailEn:
      'Unlock "Advanced Observation Haki" in Shop and spend 150 Rage during enemy Ultimates to clear the Future-Sight QTE (Sequence → Drag → Timing Tap) and phase through damage.',
    detailVi:
      'Mở khóa "Bí Kíp Haki Quan Sát Cấp Cao" tại Cửa Hàng và dùng 150 Nộ khi địch tung Ulti để vượt QTE Thấu Thị Tương Lai (Phím → Kéo → Nhịp) né trọn sát thương.',
    gold: true,
  },
  {
    keys: ['{form1}', '{form2}', '{form3}', '{form4}', '{form5}'],
    joiner: '/',
    actionEn: 'Direct Form Select (Forms 1–5)',
    actionVi: 'Chọn Nhanh Hình Thái (Dạng 1–5)',
    detailEn: 'Jump directly to specific transformation tiers (e.g., Gear 2 → Gear 5).',
    detailVi: 'Chuyển thẳng tới tầng biến hình mong muốn (VD: Gear 2 → Gear 5).',
  },
  {
    keys: ['{awaken}'],
    actionEn: 'Awaken Highest Form',
    actionVi: 'Thức Tỉnh Dạng Cao Nhất',
    detailEn: 'Tap to awaken straight into Nika, Níðhöggr, Flame Dragon, or Daibutsu. Hold it to return to the base form.',
    detailVi: 'Bấm để thức tỉnh thẳng dạng mạnh nhất của tướng. Giữ phím để về lại dạng gốc.',
    gold: true,
  },
  {
    keys: ['{transform_next}'],
    actionEn: 'Next Form / Team Ult Trigger',
    actionVi: 'Lên Dạng Kế Tiếp / Bấm Hợp Kích',
    detailEn: 'Steps up to the next transformation tier, or fires Team Ult at 300×3 Rage.',
    detailVi: 'Nâng lên tầng biến hình tiếp theo, hoặc phóng Hợp Kích khi đầy 300×3 Nộ.',
  },
  {
    keys: ['{gear4_toggle}'],
    actionEn: 'Toggle Gear 4 Sub-Mode',
    actionVi: 'Chuyển Đổi Gear 4 (Bound / Snake)',
    detailEn: 'Switches Post-TS Luffy seamlessly between Boundman (Power) and Snakeman (Speed).',
    detailVi: 'Chuyển tức thì giữa Boundman (Công nặng) và Snakeman (Siêu tốc).',
  },
  {
    keys: ['{awakened_super}', '{desperation}', '{finisher}'],
    joiner: '/',
    actionEn: 'Awakened Super / Desperation / Finisher',
    actionVi: 'Siêu Thức Tỉnh / Tuyệt Mệnh / Kết Liễu',
    detailEn: '[{awakened_super}] Awakened Super · [{desperation}] Low-HP Desperation Art · [{finisher}] Cinematic Finisher.',
    detailVi: '[{awakened_super}] Siêu Thức Tỉnh · [{desperation}] Tuyệt Mệnh khi máu thấp · [{finisher}] Kết Liễu Điện Ảnh.',
  },
  {
    keys: ['6', '7', '8', '9', '0'],
    joiner: '/',
    actionEn: 'Tactical Battle Item Belt (1v1 BO3)',
    actionVi: 'Vật Phẩm Chiến Thuật (1v1 BO3)',
    detailEn: 'Trigger between-round items: Sanji Roast, Chopper Elixir, Haki Surge, Aegis, Fury.',
    detailVi: 'Dùng nhanh vật phẩm mua giữa hiệp: Thịt Sanji, Thuốc Chopper, Tinh Chất Haki…',
  },
];

const P2_LOCAL_CONTROLS: readonly KeybindEntry[] = [
  {
    keys: ['↑', '↓', '←', '→'],
    joiner: '/',
    actionEn: 'P2 Movement',
    actionVi: 'P2 Di Chuyển',
    detailEn: 'Arrow keys for 3D arena positioning on shared local keyboard.',
    detailVi: 'Bốn phím mũi tên điều khiển vị trí P2 trên cùng bàn phím.',
  },
  {
    keys: ['Num 0', 'R-Shift'],
    joiner: '/',
    actionEn: 'P2 Jump / Flash Dash',
    actionVi: 'P2 Bật Nhảy / Lướt Né',
    detailEn: 'Aerial entry with Numpad 0 and quick dodge with Right Shift.',
    detailVi: 'Nhảy bằng Numpad 0 và lướt né nhanh bằng phím Shift Phải.',
  },
  {
    keys: ['Num 1', 'Num 2', 'Num 3'],
    joiner: '/',
    actionEn: 'P2 Light / Guard / Heavy Guard Break',
    actionVi: 'P2 Đánh Thường / Đỡ / Phá Giáp',
    detailEn: 'Num 1 Light · Num 2 Guard · Num 3 Heavy Attack & Guard Break.',
    detailVi: 'Num 1 Đánh nhẹ · Num 2 Đỡ đòn · Num 3 Đòn nặng phá giáp.',
  },
  {
    keys: ['Num 4', 'Num 5', 'Num 6'],
    joiner: '/',
    actionEn: 'P2 Skill 1 / Skill 2 / Ultimate',
    actionVi: 'P2 Tuyệt Kỹ 1 / Tuyệt Kỹ 2 / Chiêu Cuối',
    detailEn: 'Full special and ultimate toolkit mapped ergonomically on Numpad.',
    detailVi: 'Trọn bộ Tuyệt Kỹ và Đại Tuyệt Kỹ bố trí gọn trên cụm Numpad.',
    gold: true,
  },
  {
    keys: ['Num Enter'],
    actionEn: 'P2 Awaken Form',
    actionVi: 'P2 Thức Tỉnh Biến Hình',
    detailEn: 'Triggers P2 highest Awakening transformation.',
    detailVi: 'Kích hoạt hình thái Thức Tỉnh cao nhất của P2.',
    gold: true,
  },
  {
    keys: ['/', '\\'],
    joiner: '/',
    actionEn: 'P2 Assist / Tag-Switch',
    actionVi: 'P2 Gọi Hỗ Trợ / Đổi Tướng',
    detailEn: '[/] Summons P2 Assist · [\\] Switches P2 active squad member.',
    detailVi: '[/] Gọi đồng đội yểm trợ · [\\] Đổi tướng dự bị cho P2.',
  },
  {
    keys: ['Num 7', 'Num 8', 'Num 9'],
    joiner: '/',
    actionEn: 'P2 Observation Haki QTE & Forms 1–3',
    actionVi: 'P2 Haki Quan Sát QTE & Dạng 1–3',
    detailEn: 'Dodge Ultimates and cycle QTE timing/drag prompts or forms.',
    detailVi: 'Né Ulti bằng Haki Quan Sát, thao tác QTE và chọn nhanh Dạng 1–3.',
  },
  {
    keys: ['R-Ctrl', '[', ']', 'Num .'],
    joiner: '/',
    actionEn: 'P2 Chase / Super / Desperation / Finisher',
    actionVi: 'P2 Truy Kích / Siêu Thức Tỉnh / Tuyệt Mệnh / Kết Liễu',
    detailEn: 'Full high-level offensive finishers mirroring P1.',
    detailVi: 'Đầy đủ kỹ năng truy kích và kết liễu cao cấp tương đương P1.',
  },
];

const SYSTEM_CONTROLS: readonly KeybindEntry[] = [
  {
    keys: ['F9'],
    actionEn: 'Arena Video Recording (WebM)',
    actionVi: 'Quay Clip Trận Đấu (WebM)',
    detailEn: 'Start/stop built-in 60 FPS match capture directly from the WebGL canvas.',
    detailVi: 'Bắt đầu/dừng quay video 60 FPS trực tiếp từ khung hình WebGL.',
    gold: true,
  },
  {
    keys: ['Esc'],
    actionEn: 'Pause & Tactical Menu',
    actionVi: 'Tạm Dừng & Bảng Cài Đặt',
    detailEn: 'Open graphics quality, weather/stage preview, Move List, or Settings.',
    detailVi: 'Mở nhanh chất lượng đồ họa, Bảng Chiêu Thức hoặc Cài Đặt phím.',
  },
  {
    keys: ['M'],
    actionEn: 'Toggle Master Audio Mute',
    actionVi: 'Bật / Tắt Âm Thanh Nhanh',
    detailEn: 'Instantly mute or unmute combat SFX and Grand Line soundtrack.',
    detailVi: 'Tắt hoặc bật lại ngay hiệu ứng chiến đấu và nhạc nền Đại Hải Trình.',
  },
  {
    keys: ['B'],
    actionEn: 'Free Camera (Training / Showcase)',
    actionVi: 'Camera Tự Do (Phòng Tập)',
    detailEn: 'Inspect 3D character skins, Haki aura particles, and arena details freely.',
    detailVi: 'Xoay góc quay tự do chiêm ngưỡng trang phục 3D và hiệu ứng Haki.',
  },
  {
    keys: ['Backspace'],
    actionEn: 'Reset Training Lab',
    actionVi: 'Đặt Lại Phòng Tập Nhanh',
    detailEn: 'Restores positions, HP, and Rage gauges immediately in Training Mode.',
    detailVi: 'Khôi phục tức thì vị trí, thanh Máu và thanh Nộ trong Phòng Tập.',
  },
];

const BOUNTY_LADDER_TIERS = [
  {
    tierEn: 'East Blue Rookie',
    tierVi: 'Tân Binh Biển Đông',
    bounty: '1,000,000 ฿',
    color: '#94a3b8',
    noteEn: 'Protected starting floor — Bounty never drops below 1M ฿.',
    noteVi: 'Mốc bảo hộ khởi điểm — Truy Nã không bao giờ tụt dưới 1 Triệu ฿.',
  },
  {
    tierEn: 'Worst Generation Supernova',
    tierVi: 'Siêu Tân Tinh',
    bounty: '30,000,000 ฿',
    color: '#38bdf8',
    noteEn: 'Unlocks higher Ranked matchmaking brackets & Supernova badge.',
    noteVi: 'Mở khung ghép trận Siêu Tân Tinh và huy hiệu Truy Nã xanh dương.',
  },
  {
    tierEn: 'Warlord of the Sea',
    tierVi: 'Thất Vũ Hải',
    bounty: '150,000,000 ฿',
    color: '#a855f7',
    noteEn: 'Above 100M ฿ unlocks the 10-Node Three-Color Haki Refinement Altar.',
    noteVi: 'Vượt mốc 100M ฿ đã mở khóa Tinh Bàn Haki 3 Màu 10 Nút!',
  },
  {
    tierEn: 'Yonko Commander',
    tierVi: 'Tư Lệnh Hoàng Đế',
    bounty: '500,000,000 ฿',
    color: '#f97316',
    noteEn: 'High-tier Ranked ELO scaling with amplified win-streak rewards.',
    noteVi: 'Hệ số cộng Truy Nã cao hơn cùng thưởng chuỗi thắng lớn.',
  },
  {
    tierEn: 'Emperor of the Sea (Yonko)',
    tierVi: 'Tứ Hoàng Tân Thế Giới',
    bounty: '1,500,000,000 ฿',
    color: '#ef4444',
    noteEn: 'Elite regional leaderboard contention & Emperor Wanted frame.',
    noteVi: 'Tranh tài Top Bảng Vàng server & khung Lệnh Truy Nã Tứ Hoàng.',
  },
  {
    tierEn: 'Pirate Sovereign (King)',
    tierVi: 'Vua Hải Tặc Tối Thượng',
    bounty: '3,500,000,000 ฿+',
    color: '#e5b84b',
    noteEn: 'Apex 6★ Sovereign Hall of Fame prestige on Official Portal.',
    noteVi: 'Đỉnh cao 6★ khắc tên trên Bảng Vàng Cổng Chính Thức.',
  },
] as const;

interface FaqItem {
  id: string;
  categoryEn: string;
  categoryVi: string;
  qEn: string;
  qVi: string;
  aEn: React.ReactNode;
  aVi: React.ReactNode;
}

export const LandingDocsPortal: React.FC<LandingDocsPortalProps> = ({
  initialSection,
  onBackToLanding,
  onEnterGame,
  onOpenAuth,
  onChangeSection,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const hasMountedSectionRef = useRef(false);
  const { scrollTo, resize: resizeLenis } = useLenisSmoothScroll(true, {
    wrapperRef: viewportRef,
    contentRef,
  });
  const [lang, setLang] = useState<WebLang>(() => readInitialWebLang());
  const isEn = lang === 'en';

  const [activeSection, setActiveSection] = useState<DocsSectionId>(initialSection);
  const [controlsFilter, setControlsFilter] = useState<'all' | 'p1' | 'tag' | 'p2' | 'sys'>('all');
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    webgl: true,
    cloud: true,
  });
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Sync external prop changes (browser Back/Forward popstate)
  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  // Synchronize Lenis dimensions & glide smoothly to top whenever section switches
  useEffect(() => {
    if (!hasMountedSectionRef.current) {
      hasMountedSectionRef.current = true;
      return;
    }
    resizeLenis();
    scrollTo(0, { immediate: false });
  }, [activeSection, resizeLenis, scrollTo]);

  // Sync EN/VN preference across Landing, Auth, and Docs Portal
  useEffect(() => {
    const handleCustomLang = (evt: Event) => {
      const next = (evt as CustomEvent<WebLang>).detail;
      if (next === 'en' || next === 'vn') {
        setLang(next);
      }
    };
    const handleStorage = (evt: StorageEvent) => {
      if (evt.key === WEB_LANG_STORAGE_KEY && (evt.newValue === 'en' || evt.newValue === 'vn')) {
        setLang(evt.newValue);
      }
    };
    window.addEventListener(WEB_LANG_EVENT_NAME, handleCustomLang as EventListener);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WEB_LANG_EVENT_NAME, handleCustomLang as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleToggleLang = useCallback((nextLang: WebLang) => {
    setLang(nextLang);
    persistWebLang(nextLang);
  }, []);

  const selectSection = useCallback(
    (next: DocsSectionId) => {
      setActiveSection(next);
      onChangeSection?.(next);
      scrollTo(0, { immediate: false });
    },
    [onChangeSection, scrollTo]
  );

  const scrollToSubAnchor = useCallback(
    (anchorId: string) => {
      const root = viewportRef.current;
      if (!root) return;
      const el = root.querySelector<HTMLElement>(`#${anchorId}`);
      if (el) {
        scrollTo(el);
      }
    },
    [scrollTo]
  );

  const activeMeta = useMemo(
    () => DOCS_NAV_ITEMS.find((item) => item.id === activeSection) ?? DOCS_NAV_ITEMS[0],
    [activeSection]
  );

  // Update document title while viewing Docs Portal
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    const label = isEn ? activeMeta.titleEn : activeMeta.titleVi;
    document.title = `${label} — GRAND BATTLE GROUNDS`;
    return () => {
      document.title = prevTitle;
    };
  }, [activeMeta, isEn]);

  const activeIndex = DOCS_NAV_ITEMS.findIndex((i) => i.id === activeSection);
  const prevItem = activeIndex > 0 ? DOCS_NAV_ITEMS[activeIndex - 1] : null;
  const nextItem =
    activeIndex >= 0 && activeIndex < DOCS_NAV_ITEMS.length - 1
      ? DOCS_NAV_ITEMS[activeIndex + 1]
      : null;

  const guideNavItems = useMemo(
    () => DOCS_NAV_ITEMS.filter((i) => i.group === 'guide'),
    []
  );
  const legalNavItems = useMemo(
    () => DOCS_NAV_ITEMS.filter((i) => i.group === 'legal'),
    []
  );

  const handleCopyEmail = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(SUPPORT_EMAIL).then(() => {
        setCopiedEmail(true);
        window.setTimeout(() => setCopiedEmail(false), 2000);
      });
    }
  }, []);

  const handleSpotlightPointerMove = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${Math.round(e.clientX - rect.left)}px`);
    e.currentTarget.style.setProperty('--spot-y', `${Math.round(e.clientY - rect.top)}px`);
  }, []);

  const faqItems: readonly FaqItem[] = useMemo(
    () => [
      {
        id: 'webgl',
        categoryEn: 'Performance & WebGL2',
        categoryVi: 'Hiệu Năng & WebGL2',
        qEn: 'How do I get locked 60 FPS in browser (Chrome, Edge, Safari)?',
        qVi: 'Làm sao để giữ ổn định 60 FPS trên trình duyệt (Chrome, Edge, Cốc Cốc, Safari)?',
        aEn: (
          <div className="space-y-2.5">
            <p>
              GRAND BATTLE GROUNDS runs on a hardware-accelerated <strong>Three.js WebGL2</strong> engine
              directly inside your browser — zero downloads required. If frame rate feels below 60 FPS:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[#c9c3b6]">
              <li>
                <strong>Enable Graphics Acceleration:</strong> Open{' '}
                <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                  chrome://settings/system
                </code>{' '}
                (or{' '}
                <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                  edge://settings/system
                </code>
                ) and ensure <em>&ldquo;Use graphics acceleration when available&rdquo;</em> is turned ON, then restart the browser.
              </li>
              <li>
                <strong>Adjust In-Game Quality:</strong> Press <KeyCap label="Esc" /> →{' '}
                <strong>Settings → Graphics</strong> and switch from <em>High</em> to <em>Medium</em> or{' '}
                <em>Low</em> (or lower Bloom/Camera Shake) on ultrabooks and older integrated GPUs.
              </li>
              <li>
                <strong>Close Heavy Video Tabs:</strong> Keeping 4K streams or other WebGL tabs open shares GPU VRAM.
              </li>
            </ul>
          </div>
        ),
        aVi: (
          <div className="space-y-2.5">
            <p>
              GRAND BATTLE GROUNDS vận hành trên nhân <strong>Three.js WebGL2</strong> tăng tốc phần cứng trực tiếp
              trên trình duyệt mà không cần cài đặt. Nếu khung hình thấp hơn 60 FPS:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[#c9c3b6]">
              <li>
                <strong>Bật Tăng Tốc Đồ Họa (Hardware Acceleration):</strong> Vào{' '}
                <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                  chrome://settings/system
                </code>{' '}
                (hoặc{' '}
                <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                  edge://settings/system
                </code>
                ), bật mục <em>&ldquo;Sử dụng tăng tốc phần cứng khi khả dụng&rdquo;</em> rồi khởi động lại trình duyệt.
              </li>
              <li>
                <strong>Chỉnh Cấu Hình Trong Game:</strong> Nhấn <KeyCap label="Esc" /> →{' '}
                <strong>Cài Đặt → Đồ Họa</strong>, hạ mức từ <em>Cao</em> xuống <em>Trung Bình</em> hoặc{' '}
                <em>Thấp</em> nếu dùng laptop văn phòng GPU onboard.
              </li>
              <li>
                <strong>Đóng bớt tab nặng GPU:</strong> Hạn chế chạy song song nhiều tab video 4K hoặc trang 3D khác.
              </li>
            </ul>
          </div>
        ),
      },
      {
        id: 'cloud',
        categoryEn: 'Account & Cloud Sync',
        categoryVi: 'Tài Khoản & Đồng Bộ Đám Mây',
        qEn: 'Is my progress saved across devices? What happens if I play as a Guest?',
        qVi: 'Tiến trình có lưu trên Đám Mây khi đổi máy không? Chơi Khách (Guest) có bị mất dữ liệu?',
        aEn: (
          <div className="space-y-2">
            <p>
              When you register a free <strong>Captain Account</strong> (Email + Password or Google Sign-In),
              100% of your progression — <strong>43 unlocked Fighters, 8 Pirate Ships, 103+ 3D Outfits, Gold Berry, Seastone Diamonds, 10-Node Haki Altar, 8-Island Saga progress, Bounty ELO &amp; Friends List</strong> — syncs automatically to our live Cloud database.
            </p>
            <p>
              Guest sessions allow quick local testing, but Online Ranked queues, Private Rooms, Friend Invites, and cross-device recovery require a registered Captain account. Registering also grants the free <strong>Going Merry + Luffy + 1,000,000 ฿ starter Bounty</strong> bundle.
            </p>
          </div>
        ),
        aVi: (
          <div className="space-y-2">
            <p>
              Khi đăng ký <strong>Tài Khoản Thuyền Trưởng</strong> miễn phí (Email + Mật khẩu hoặc Google),
              100% dữ liệu gồm <strong>43 Đấu Sĩ, 8 Kỳ Hạm, 103+ Trang phục 3D, Vàng Berry, Kim Cương Đá Biển, Tinh Bàn Haki 10 Nút, tiến độ Chiến Dịch 8 Đảo, điểm Truy Nã ELO &amp; Bạn bè</strong> được lưu tự động trên máy chủ Đám Mây.
            </p>
            <p>
              Chế độ Khách chỉ phù hợp chơi thử cục bộ. Để đánh Xếp Hạng Online, tạo Phòng Riêng, lưu tiến trình khi đổi máy và nhận quà Tân Thủ <strong>Going Merry + Luffy + 1,000,000 ฿ Truy Nã khởi điểm</strong>, bạn nên đăng ký tài khoản chính thức.
            </p>
          </div>
        ),
      },
      {
        id: 'avatars',
        categoryEn: 'Avatars & 3D Studio',
        categoryVi: 'Ảnh Đại Diện & Xưởng 3D',
        qEn: 'How do custom profile avatars and the 3D Model Studio work?',
        qVi: 'Ảnh đại diện tùy chỉnh và Xưởng Mô Hình 3D (Model Studio) hoạt động ra sao?',
        aEn: (
          <div className="space-y-2">
            <p>
              Captains can personalize their <strong>Player Profile Dossier</strong> with standard image avatars
              (JPG, PNG, or WebP) and customize their Wanted Poster frames directly inside the Friends &amp; Profile Hub.
              All uploaded avatars must follow our Community &amp; Fair Play guidelines (no NSFW, hate symbols, or impersonation).
            </p>
            <p>
              For local creative showcases, the built-in <strong>3D Model Studio</strong> also supports loading custom{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.vrm</code>,{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.glb</code>, and{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.fbx</code> rigs client-side without affecting Ranked PvP hitboxes or server fairness.
            </p>
          </div>
        ),
        aVi: (
          <div className="space-y-2">
            <p>
              Thuyền Trưởng có thể tùy biến <strong>Hồ Sơ Cá Nhân</strong> với ảnh đại diện chuẩn (JPG, PNG, WebP)
              và khung Lệnh Truy Nã trong mục Hồ Sơ &amp; Bạn Bè. Ảnh tải lên bắt buộc tuân thủ quy chuẩn cộng đồng
              (không nội dung phản cảm, thù ghét hoặc giả mạo Ban Quản Trị).
            </p>
            <p>
              Ngoài ra, <strong>Xưởng Mô Hình 3D (Model Studio)</strong> hỗ trợ nạp file{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.vrm</code>,{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.glb</code>,{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">.fbx</code> cục bộ để biểu diễn mà tuyệt đối không làm thay đổi hitbox hay sự công bằng của Đấu Hạng.
            </p>
          </div>
        ),
      },
      {
        id: 'rooms',
        categoryEn: 'Rooms & Invites',
        categoryVi: 'Mã Phòng & Lời Mời',
        qEn: 'Why can’t my friend join my Room Code or receive a Squad Invite?',
        qVi: 'Tại sao bạn bè không vào được Mã Phòng (Room Code) hoặc không thấy Lời Mời Tổ Đội?',
        aEn: (
          <ul className="list-disc space-y-1.5 pl-5 text-[#c9c3b6]">
            <li>
              <strong>Sign-In Required:</strong> Both the host and joining friend must be logged into a Captain Account (not Guest mode) so the realtime WebSocket hub can bind their UID.
            </li>
            <li>
              <strong>Check Exact Code / URL:</strong> Use the 1-click invite link format{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                /play?room=CODE
              </code>{' '}
              or enter the uppercase code without extra spaces. Rooms automatically close if the host leaves or starts a match.
            </li>
            <li>
              <strong>Firewall / Strict VPN:</strong> Some school or corporate Wi-Fi networks block secure WebSockets (<code className="text-xs text-[#e5b84b]">wss://</code>). Try switching networks or disabling restrictive browser ad/script blockers for the game domain.
            </li>
          </ul>
        ),
        aVi: (
          <ul className="list-disc space-y-1.5 pl-5 text-[#c9c3b6]">
            <li>
              <strong>Cần Đăng Nhập Tài Khoản:</strong> Cả chủ phòng và người tham gia đều phải đăng nhập Tài Khoản Thuyền Trưởng để hệ thống WebSocket nhận diện UID trực tuyến.
            </li>
            <li>
              <strong>Kiểm Tra Mã / Link Mời:</strong> Dùng trực tiếp link mời dạng{' '}
              <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">
                /play?room=CODE
              </code>{' '}
              hoặc nhập đúng mã in hoa không dư khoảng trắng. Phòng sẽ tự đóng khi chủ phòng rời đi hoặc trận đã bắt đầu.
            </li>
            <li>
              <strong>Tường Lửa / VPN Chặn WebSocket:</strong> Một số mạng trường học/công ty chặn kết nối <code className="text-xs text-[#e5b84b]">wss://</code>. Hãy thử đổi mạng hoặc tắt tiện ích chặn script cho tên miền trò chơi.
            </li>
          </ul>
        ),
      },
      {
        id: 'keybinds',
        categoryEn: 'Controls & Saving',
        categoryVi: 'Phím & Lưu Cấu Hình',
        qEn: 'Can I rebind keyboard controls? Are my custom keybinds saved?',
        qVi: 'Tôi có thể đổi lại phím điều khiển theo thói quen không? Phím tự gán có được lưu lại không?',
        aEn: (
          <p>
            Yes! Open <strong>Settings → Controls</strong> in the Lobby or Pause menu to click and rebind any P1, P2, or System action.
            If a key is already used, the game smartly swaps it to prevent conflicts. Custom keybinds persist automatically in your browser&apos;s{' '}
            <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">localStorage</code>, and you can reset any group to defaults in one click.
          </p>
        ),
        aVi: (
          <p>
            Hoàn toàn được! Mở mục <strong>Cài Đặt → Điều Khiển</strong> tại Sảnh hoặc menu Tạm Dừng để nhấp đổi bất kỳ phím P1, P2 hay Hệ thống nào.
            Nếu phím trùng, hệ thống tự động hoán đổi thông minh để tránh xung đột. Cấu hình phím được lưu bền vững trong{' '}
            <code className="rounded bg-[#101829] px-1.5 py-0.5 text-xs text-[#e5b84b]">localStorage</code> và có thể khôi phục mặc định chỉ với 1 lần nhấn.
          </p>
        ),
      },
      {
        id: 'billing',
        categoryEn: 'Top-Up & VIP',
        categoryVi: 'Nạp & Thẻ VIP',
        qEn: 'My PayPal or VietQR top-up succeeded, how fast do Diamonds arrive?',
        qVi: 'Tôi vừa thanh toán PayPal hoặc VietQR thành công, bao lâu nhận được Kim Cương?',
        aEn: (
          <p>
            Both <strong>PayPal Checkout (USD)</strong> and <strong>VietQR / MB Bank (VND)</strong> fulfill automatically within seconds upon payment confirmation.
            If you don&apos;t see your Seastone Diamonds or VIP Monthly Pass after 2 minutes, refresh your profile in the Shop modal — if it still hasn&apos;t arrived, email{' '}
            <strong className="text-[#e5b84b]">{SUPPORT_EMAIL}</strong> with your <strong>Captain Username</strong> and <strong>Order ID / Bank Transfer Reference</strong> for priority manual crediting or refund under our 7-day Refund Policy.
          </p>
        ),
        aVi: (
          <p>
            Cả hai cổng <strong>PayPal Checkout (USD)</strong> và <strong>VietQR / MB Bank (VND)</strong> đều tự động cộng vật phẩm trong vài giây sau khi ngân hàng/PayPal xác nhận.
            Nếu sau 2 phút chưa thấy Kim Cương hoặc Gói VIP, hãy nhấn làm mới trong Cửa Hàng — nếu vẫn thiếu, gửi ngay <strong>Tên Thuyền Trưởng</strong> kèm <strong>Mã Đơn Hàng / Nội Dung Chuyển Khoản</strong> về{' '}
            <strong className="text-[#e5b84b]">{SUPPORT_EMAIL}</strong> để được cộng bổ sung ngay hoặc hoàn tiền theo Chính Sách 7 Ngày.
          </p>
        ),
      },
    ],
    []
  );

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  /* ========================================================================
     SECTION RENDERERS
     ======================================================================== */

  const renderGuideSection = () => (
    <div className="space-y-10">
      {/* Quick Jump Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e5b84b]/20 bg-[#0b111e] p-3">
        <span className="gld-font-telemetry mr-1 text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
          {isEn ? 'Jump to:' : 'Mục nhanh:'}
        </span>
        {[
          { id: 'guide-60s', en: '60s Quickstart', vi: 'Bắt Đầu 60 Giây' },
          { id: 'guide-heroes', en: '43 Heroes & 103+ Skins', vi: '43 Tướng & 103+ Skin' },
          { id: 'guide-haki', en: 'Awakening & Future Sight', vi: 'Thức Tỉnh & Thấu Thị' },
          { id: 'guide-tag', en: '3-Hero Tag & Combined Ult', vi: 'Đổi Tướng & Hợp Kích 3 Tướng' },
          { id: 'guide-ships', en: '8 Pirate Ships', vi: '8 Kỳ Hạm Đại Pháo' },
          { id: 'guide-modes', en: 'URF, 8-Island Saga & 4 Bosses', vi: 'URF, 8 Đảo & 4 Boss' },
        ].map((anchor) => (
          <button
            key={anchor.id}
            type="button"
            onClick={() => scrollToSubAnchor(anchor.id)}
            className="rounded border border-[#e5b84b]/25 bg-[#101829] px-2.5 py-1 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] hover:text-[#e5b84b] transition-colors cursor-pointer"
          >
            {isEn ? anchor.en : anchor.vi}
          </button>
        ))}
      </div>

      {/* 1. How to Play in 60 Seconds */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-60s"
          eyebrow={isEn ? 'CHAPTER 01 · ZERO-INSTALL WEBGL2' : 'CHƯƠNG 01 · KHÔNG CẦN CÀI ĐẶT'}
          title={isEn ? 'How to Play in 60 Seconds' : 'Bắt Đầu Chiến Đấu Trong 60 Giây'}
          icon={Zap}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'GRAND BATTLE GROUNDS is a full 3D WebGL2 anime arena fighter built directly for modern browsers (Chrome, Edge, Safari, Firefox). There is no launcher, no multi-gigabyte installer, and zero paywall to start climbing the Grand Line.'
            : 'GRAND BATTLE GROUNDS là tựa game đối kháng đấu trường 3D WebGL2 chạy trực tiếp trên trình duyệt (Chrome, Edge, Cốc Cốc, Safari). Không cần tải bộ cài nặng máy, chỉ 1 cú nhấp là bước thẳng vào võ đài 60 FPS.'}
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              step: '01',
              titleEn: 'Board With Free Starters',
              titleVi: 'Nhận Miễn Phí Bộ Tân Thủ',
              descEn:
                'Click Play Now or register a Captain account to claim Pre-TS Luffy, the Going Merry flagship, and 1,000,000 ฿ starting Bounty instantly.',
              descVi:
                'Bấm Chơi Ngay hoặc đăng ký Thuyền Trưởng để nhận miễn phí Luffy Pre-TS, chiến hạm Going Merry và mức Truy Nã khởi điểm 1,000,000 ฿.',
            },
            {
              step: '02',
              titleEn: 'Pick Mode & 2-Phase Draft',
              titleVi: 'Chọn Chế Độ & Draft 2 Pha',
              descEn:
                'Choose URF Hyper Haki, 8-Island Saga, 4 Yonko Boss Raids, Mystery 3-Hero Roulette, Training Lab, Local 2P, or Online Ranked (1v1 / 2v2 / 5v5).',
              descVi:
                'Chọn URF Vô Cực, Chiến Dịch 8 Đảo, Săn 4 Siêu Boss, Hỗn Chiến Ngẫu Nhiên 3 Tướng, Phòng Tập, 2P cùng máy hoặc Đấu Hạng Online (1v1 / 2v2 / 5v5).',
            },
            {
              step: '03',
              titleEn: 'Build Rage, Awaken & Finish',
              titleVi: 'Tích Nộ, Thức Tỉnh & Kết Liễu',
              descEn:
                'Chain [{light}]/[{heavy}] attacks and [{skill1}]/[{skill2}] specials to fill Fighter & Ship Rage. Trigger Awakening with [{awaken}], unleash [{ult}] Ultimates, and call your 100%-Rage Broadside!',
              descVi:
                'Nối đòn [{light}]/[{heavy}] và Tuyệt Kỹ [{skill1}]/[{skill2}] để nạp Nộ Tướng & Nộ Thuyền. Nhấn [{awaken}] Thức Tỉnh, tung Đại Chiêu [{ult}] và khai hỏa Đại Pháo Chiến Hạm 100% Nộ!',
            },
          ].map((card) => (
            <div key={card.step} className="gld-docs-card rounded-xl p-5">
              <div className="gld-font-telemetry inline-flex items-center rounded border border-[#e5b84b]/40 bg-[#101829] px-2 py-0.5 text-xs font-black text-[#e5b84b]">
                STEP {card.step}
              </div>
              <h3 className="mt-3 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee]">
                {isEn ? card.titleEn : card.titleVi}
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
                {pcKeys(isEn ? card.descEn : card.descVi, isEn)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. 43 Canon Heroes & Multi-Form Transformations */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-heroes"
          eyebrow={isEn ? 'CHAPTER 02 · ROSTER & FORMS' : 'CHƯƠNG 02 · 43 ĐẤU SĨ & ĐA HÌNH THÁI'}
          title={
            isEn
              ? '43 Canon Heroes & Multi-Form Transformations'
              : '43 Đấu Sĩ Nguyên Tác & Biến Hình Đa Hình Thái'
          }
          icon={Crown}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'Every era of the Grand Line is represented across 43 playable canon fighters and 103+ 3D era outfits — spanning the complete Pre-Time-Skip & Post-Time-Skip Straw Hat crews, Warlords, Marine Admirals, Emperors of the Sea, and Mythic Legends. Signature fighters transform dynamically mid-combat with new 3D rigs, multi-layer armored HP bars, custom skill loadouts, and fresh ultimates.'
            : 'Toàn bộ các kỷ nguyên Đại Hải Trình hội tụ trong 43 Đấu Sĩ chuẩn nguyên tác cùng hơn 103+ Trang Phục 3D theo Arc — từ trọn bộ Băng Mũ Rơm Pre-TS & Post-TS, Thất Vũ Hải, Đô Đốc Hải Quân, Tứ Hoàng cho đến các Huyền Thoại. Các đấu sĩ chủ lực chuyển dạng trực tiếp ngay trong trận với mô hình 3D mới, thanh máu đa tầng, bộ kỹ năng riêng và chiêu cuối mới.'}
        </p>

        <div
          data-lenis-prevent-horizontal
          className="overflow-x-auto rounded-xl border border-[#e5b84b]/25 bg-[#0b111e]"
        >
          <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#e5b84b]/25 bg-[#101829] text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <th className="px-4 py-3">{isEn ? 'Featured Fighter' : 'Đấu Sĩ Tiêu Biểu'}</th>
                <th className="px-4 py-3">{isEn ? 'Tier' : 'Phẩm'}</th>
                <th className="px-4 py-3">{isEn ? 'Transformation Chain' : 'Chuỗi Biến Hình'}</th>
                <th className="px-4 py-3">{isEn ? 'Combat Highlights' : 'Điểm Nhấn Chiến Đấu'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5b84b]/12">
              {MULTI_FORM_HERO_HIGHLIGHTS.map((row) => (
                <tr key={row.heroEn} className="hover:bg-[#101829]/65 transition-colors">
                  <td className="px-4 py-3.5 font-bold text-[#f8f5ee]">
                    {isEn ? row.heroEn : row.heroVi}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="gld-font-telemetry inline-block rounded border border-[#e5b84b]/40 bg-[#1a1509] px-2 py-0.5 text-[11px] font-extrabold text-[#e5b84b] whitespace-nowrap">
                      {row.tier}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[#d4cec2]">
                    {pcKeys(isEn ? row.formsEn : row.formsVi, isEn)}
                  </td>
                  <td className="px-4 py-3.5 text-[#b7b1a4]">
                    {isEn ? row.signatureEn : row.signatureVi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <CalloutBox
          variant="gold"
          title={isEn ? 'Mid-Match Form Hotkeys' : 'Mẹo Chuyển Dạng Nhanh Trong Trận'}
        >
          {isEn ? (
            <>
              Press <KeySequence keys={['{form1}', '{form2}', '{form3}', '{form4}', '{form5}']} joiner="/" /> to jump straight to a
              specific form tier, tap <KeyCap label="{awaken}" gold /> to leap straight to your highest Awakening,
              or press <KeyCap label="{gear4_toggle}" /> on Post-TS Luffy while in Gear 4 to switch instantly between{' '}
              <strong>Boundman</strong> (heavy guard-break power) and <strong>Snakeman</strong> (high-speed homing rush).
            </>
          ) : (
            <>
              Nhấn <KeySequence keys={['{form1}', '{form2}', '{form3}', '{form4}', '{form5}']} joiner="/" /> để chuyển thẳng tới tầng biến
              hình bất kỳ, bấm <KeyCap label="{awaken}" gold /> để thức tỉnh ngay dạng tối thượng, hoặc nhấn{' '}
              <KeyCap label="{gear4_toggle}" /> khi Luffy Post-TS ở Gear 4 để đảo tức thì giữa <strong>Boundman</strong>{' '}
              (phá giáp lực nặng) và <strong>Snakeman</strong> (liên hoàn siêu tốc).
            </>
          )}
        </CalloutBox>
      </div>

      {/* 3. Devil Fruit Awakening vs Three-Color Haki Refinement */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-haki"
          eyebrow={isEn ? 'CHAPTER 03 · POWER PROGRESSION' : 'CHƯƠNG 03 · ĐỘT PHÁ SỨC MẠNH'}
          title={
            isEn
              ? 'Devil Fruit Awakening vs Three-Color Haki Refinement'
              : 'Thức Tỉnh Trái Ác Quỷ vs Luyện Haki 3 Màu (10 Nút)'
          }
          icon={Flame}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'Two distinct mastery systems shape your combat power: real-time Devil Fruit Awakening inside battle and permanent Three-Color Haki Refinement through the 10-Node Constellation Altar.'
            : 'Sức mạnh của một Đại Thuyền Trưởng đến từ hai trụ cột bổ trợ nhau: Thức Tỉnh Trái Ác Quỷ tức thời ngay trong võ đài và Tu Luyện Haki 3 Màu vĩnh viễn tại Tinh Bàn 10 Nút.'}
        </p>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="gld-docs-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-purple-400/40 bg-purple-500/15 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-purple-300">
                <Sparkles className="h-3.5 w-3.5" />
                {isEn ? 'In-Match Power Spike' : 'Bùng Nổ Trong Trận'}
              </span>
              <span className="gld-font-telemetry text-xs font-bold text-[#8a8477]">
                {isEn ? 'All Fighters' : 'Mọi Đấu Sĩ'}
              </span>
            </div>
            <h3 className="mt-3.5 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn ? 'Devil Fruit & Mythic Awakening' : 'Thức Tỉnh Trái Ác Quỷ & Huyết Mạch'}
            </h3>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#c9c3b6]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {pcKeys(
                    isEn
                      ? 'Triggered live during combat via [{awaken}], [{transform_next}], or [{form1}]–[{form5}] once sufficient Rage is built.'
                      : 'Kích hoạt trực tiếp trong trận bằng [{awaken}], [{transform_next}] hoặc [{form1}]–[{form5}] khi nạp đủ thanh Nộ.',
                    isEn
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {pcKeys(
                    isEn
                      ? "Swaps the 3D model, the aura and the form's own skills, and unlocks the Awakened Super [{awakened_super}]."
                      : 'Đổi mô hình 3D, hào quang, bộ kỹ năng riêng của dạng và mở khóa Siêu Thức Tỉnh [{awakened_super}].',
                    isEn
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {isEn
                    ? 'Grants temporary multi-bar HP & offensive burst (fairly capped at 1.24× DMG / 1.18× Armor in Ranked PvP).'
                    : 'Tăng tầng máu giáp & bùng nổ sát thương (được khóa trần công bằng 1.24× ST / 1.18× Giáp trong Đấu Hạng).'}
                </span>
              </li>
            </ul>
          </div>

          <div className="gld-docs-card rounded-xl p-5 sm:p-6 border-[#e5b84b]/45">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded border border-[#e5b84b]/45 bg-[#e5b84b]/15 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <Star className="h-3.5 w-3.5" />
                {isEn ? 'Unlocks at 100M ฿ Bounty' : 'Mở Khóa Tại 100 Triệu ฿'}
              </span>
              <span className="gld-font-telemetry text-xs font-bold text-[#e5b84b]">
                10-Node Altar
              </span>
            </div>
            <h3 className="mt-3.5 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn
                ? 'Three-Color Haki Refinement (10-Node Constellation Altar)'
                : 'Tu Luyện Haki 3 Màu (Tinh Bàn 10 Nút)'}
            </h3>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm text-[#c9c3b6]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {isEn
                    ? 'Permanent Captain-wide Constellation Altar unlocked once your Wanted Bounty reaches 100,000,000 ฿.'
                    : 'Hệ thống Tinh Bàn vĩnh viễn toàn tài khoản, mở khóa khi mức Truy Nã chạm mốc 100,000,000 ฿.'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {isEn
                    ? 'Refines 10 interconnected nodes across Observation (evasion/QTE window), Armament (defense & guard break), and Conqueror’s Haki (crit & rage surge).'
                    : 'Cường hóa 10 nút sao liên kết gồm Quan Sát (né đòn/QTE), Vũ Trang (giáp & phá đỡ) và Bá Vương (chí mạng & nạp Nộ).'}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b84b]" />
                <span>
                  {isEn
                    ? 'Upgraded via earned Gold Berry & Rune Shards from Boss Raids, Quests, and Bounty Pass — full power in PvE & Boss Raids!'
                    : 'Nâng cấp bằng Vàng Berry & mảnh ngọc kiếm từ Đột Kích Boss, Nhiệm Vụ và Sổ Truy Nã — phát huy tối đa trong PvE & Boss Raid!'}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <CalloutBox
          variant="info"
          title={
            isEn
              ? 'Advanced Observation Haki — Future-Sight Ultimate Dodge (150 Rage)'
              : 'Haki Quan Sát Cấp Cao — Thấu Thị Tương Lai Né Chiêu Cuối (150 Nộ)'
          }
        >
          {isEn ? (
            <>
              Unlock the <strong>Advanced Observation Haki</strong> scroll in the Shop to gain Katakuri-style Future Sight. Whenever an opponent triggers a cinematic Ultimate and you hold at least <strong>150 Rage</strong>, tap <KeyCap label="{kenbunshoku}" gold /> to enter the multi-stage Future-Sight QTE (<strong>Sequence [W/A/S/D] → Drag Zone → Timing Tap</strong>) — succeed to phase cleanly through 100% of the Ultimate damage and seize a counter window!
            </>
          ) : (
            <>
              Mở khóa <strong>Bí Kíp Haki Quan Sát Cấp Cao</strong> tại Cửa Hàng để lĩnh hội năng lực Thấu Thị Tương Lai như Katakuri. Mỗi khi đối thủ tung Đại Tuyệt Kỹ và bạn có từ <strong>150 Nộ</strong> trở lên, bấm nhanh <KeyCap label="{kenbunshoku}" gold /> để bước vào chuỗi QTE 3 bước (<strong>Nhập phím [W/A/S/D] → Kéo thanh vùng sáng → Chạm đúng nhịp</strong>) — hoàn thành chuẩn xác sẽ xuyên qua 100% sát thương Chiêu Cuối và mở cơ hội phản công!
            </>
          )}
        </CalloutBox>
      </div>

      {/* 4. Triple-Squad Tag Team & Combined Team Ultimate */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-tag"
          eyebrow={isEn ? 'CHAPTER 04 · 3-HERO SQUAD SYNERGY' : 'CHƯƠNG 04 · CHIẾN THUẬT ĐỘI HÌNH 3 TƯỚNG'}
          title={
            isEn
              ? 'Triple-Squad Tag Team & Combined Team Ultimate'
              : 'Đổi Tướng & Đại Hợp Kích 3 Đấu Sĩ'
          }
          icon={Users}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'In 3-Hero Tag Team Elimination, you command a full trio of fighters who share momentum while preserving individual HP bars and Rage meters. Smart tagging lets injured fighters recover standby pressure while keeping relentless offense on the opponent.'
            : 'Trong chế độ Đổi Tướng 3 Người (Tag Team), bạn chỉ huy trọn đội hình 3 đấu sĩ có thanh Máu và thanh Nộ riêng biệt. Đổi tướng thông minh giúp bảo toàn sinh lực cho chủ lực đồng thời duy trì áp lực combo liên tục lên đối phương.'}
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="gld-docs-card rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#e5b84b]">
                {isEn ? 'Instant Partner Swap' : 'Đổi Tướng Tức Thì'}
              </span>
              <KeySequence keys={['{tag}', '{tag_alt}']} joiner="/" gold />
            </div>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {pcKeys(
                isEn
                  ? 'Press [{tag}] to tag in Reserve Partner 1, or [{tag_alt}] to tag in Reserve Partner 2. Cancel combo enders into a fresh tag-in attack to extend pressure!'
                  : 'Bấm [{tag}] đổi sang Đồng Đội 1, hoặc [{tag_alt}] đổi sang Đồng Đội 2. Có thể gọi đổi ngay cuối chuỗi combo để tạo đòn lao tiếp nối bất ngờ!',
                isEn
              )}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#e5b84b]">
                {isEn ? 'Assist Cover Strike' : 'Gọi Hỗ Trợ Yểm Trợ'}
              </span>
              <KeyCap label="{assist}" gold />
            </div>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {pcKeys(
                isEn
                  ? 'Tap [{assist}] to summon an off-field teammate for a quick signature strike that pins opponents down or rescues you from corner pressure.'
                  : 'Bấm [{assist}] triệu hồi đồng đội dự bị xuất hiện tung kỹ năng khống chế hoặc giải vây khi bạn bị ép góc mà không cần đổi người.',
                isEn
              )}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl border-[#e5b84b]/55 bg-[#131624] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#f3cf72]">
                {isEn ? '3-Hero Combined Ult' : 'Hợp Kích 3 Tướng'}
              </span>
              <KeySequence keys={['{skill1}', '{skill2}', '{ult}']} joiner="+" gold />
            </div>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-[#f8f5ee]">
              {pcKeys(
                isEn
                  ? 'When all 3 squad members charge to 300 / 300 / 300 Rage, press [{skill1}+{skill2}+{ult}] together (or tap [{transform_next}]) to trigger a devastating 3-Hero Combined Team Ultimate!'
                  : 'Khi cả 3 đấu sĩ trong đội đạt đầy 300 / 300 / 300 Nộ, nhấn đồng thời [{skill1}+{skill2}+{ult}] (hoặc bấm [{transform_next}]) để tung Đại Hợp Kích 3 Tướng hủy diệt toàn sân!',
                isEn
              )}
            </p>
          </div>
        </div>
      </div>

      {/* 5. 8 Pirate Ships & 100%-Rage Broadside Ultimates */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-ships"
          eyebrow={isEn ? 'CHAPTER 05 · NAVAL ARTILLERY FLEET' : 'CHƯƠNG 05 · HẠM ĐỘI 8 KỲ HẠM'}
          title={
            isEn
              ? '8 Pirate Ships & 100%-Rage Broadside Ultimates'
              : '8 Chiến Hạm Hải Tặc & Đại Pháo 100% Nộ Thuyền'
          }
          icon={Anchor}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'Every battle deploys an anchored 3D Flagship off the arena horizon. Dealing and taking damage fills your Ship Rage meter from 0% to 100%. At 100% Ship Rage, your flagship unleashes its signature Naval Broadside Ultimate — raining artillery salvos, heals, shields, or Conqueror Haki buffs straight onto the battlefield. All 8 ships upgrade from Lv.1 to Lv.10.'
            : 'Mỗi trận chiến đều có Chiến Hạm 3D neo đậu ngoài khơi yểm trợ. Khi giao tranh, thanh Nộ Thuyền tích tụ từ 0% đến 100%. Đạt 100% Nộ Thuyền, Kỳ Hạm khai hỏa Đại Pháo đặc trưng giáng mưa đạn, hồi máu, tạo khiên hoặc buff Haki trực tiếp lên võ đài. Cả 8 chiến hạm đều nâng cấp được từ Lv.1 đến Lv.10.'}
        </p>

        <div
          data-lenis-prevent-horizontal
          className="overflow-x-auto rounded-xl border border-[#e5b84b]/25 bg-[#0b111e]"
        >
          <table className="w-full min-w-[660px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#e5b84b]/25 bg-[#101829] text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <th className="px-3.5 py-3">#</th>
                <th className="px-3.5 py-3">{isEn ? 'Flagship' : 'Chiến Hạm'}</th>
                <th className="px-3.5 py-3">{isEn ? 'Tier' : 'Hạng'}</th>
                <th className="px-3.5 py-3">{isEn ? '100%-Rage Broadside' : 'Đại Pháo 100% Nộ'}</th>
                <th className="px-3.5 py-3">{isEn ? 'Battle Effect' : 'Hiệu Ứng Chủ Lực'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5b84b]/12">
              {PIRATE_SHIPS_GUIDE.map((ship) => (
                <tr key={ship.name} className="hover:bg-[#101829]/65 transition-colors">
                  <td className="gld-font-telemetry px-3.5 py-3 font-extrabold text-[#8a8477]">
                    0{ship.rank}
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="font-bold text-[#f8f5ee]">{ship.name}</div>
                    <div className="text-[11px] text-[#8a8477]">
                      {isEn ? ship.accessEn : ship.accessVi}
                    </div>
                  </td>
                  <td className="px-3.5 py-3">
                    <span className="gld-font-telemetry rounded border border-[#e5b84b]/35 bg-[#101829] px-2 py-0.5 text-[11px] font-extrabold text-[#e5b84b]">
                      {ship.tier}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 font-semibold text-[#f3cf72]">
                    {isEn ? ship.broadsideEn : ship.broadsideVi}
                  </td>
                  <td className="gld-font-telemetry px-3.5 py-3 text-[#c9c3b6]">
                    {isEn ? ship.keyNumbersEn : ship.keyNumbersVi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Special Modes, 8-Island Grand Line Saga & 4 Colossal Raid Bosses */}
      <div className="space-y-5">
        <SectionHeading
          id="guide-modes"
          eyebrow={
            isEn
              ? 'CHAPTER 06 · SPECIAL MODES & STORY CAMPAIGN'
              : 'CHƯƠNG 06 · CHẾ ĐỘ ĐẶC BIỆT & CHIẾN DỊCH 8 ĐẢO'
          }
          title={
            isEn
              ? 'URF Hyper Haki, 8-Island Saga, 4 Raid Bosses & Mystery 3-Hero'
              : 'URF Vô Cực, Chiến Dịch 8 Đảo, 4 Boss Tứ Hoàng & 3 Tướng Ngẫu Nhiên'
          }
          icon={Sparkles}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'Beyond Ranked PvP and Training Lab, the Modes Hub delivers four dedicated high-replayability modes playable solo immediately — no login required — plus Online Co-op Boss Raid queues.'
            : 'Bên cạnh Đấu Hạng PvP và Phòng Tập, Trung Tâm Chế Độ mang đến loạt chế độ giải trí & chinh phục có thể vào trận đơn tức thì không cần đăng nhập, kèm hàng chờ Co-op Săn Boss trực tuyến.'}
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="gld-docs-card rounded-xl p-5 border-[#e5b84b]/45">
            <div className="flex items-center justify-between gap-2">
              <span className="gld-font-telemetry rounded border border-[#e5b84b]/45 bg-[#1b1609] px-2 py-0.5 text-[10.5px] font-extrabold text-[#e5b84b]">
                URF HYPER HAKI
              </span>
              <span className="gld-font-telemetry text-[11px] font-bold text-cyan-300">
                1v1 · 5v5 · 2P
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn ? 'URF Hyper Haki · Infinite Clash' : 'Đại Chiến Vô Cực · URF Haki Bùng Nổ'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {isEn
                ? 'Start every round at 300/300 Max Rage with Automatic Peak Form Awakening (Gear 5 Nika, Níðhöggr, Flame Dragon), -80% Skill Cooldowns, 5× Energy Regeneration, and 3.5× faster Pirate Ship Cannon Broadsides.'
                : 'Khởi đầu trận với đầy 300/300 Nộ cùng Tự Động Thức Tỉnh Dạng Đỉnh Cao (Gear 5 Nika, Hắc Long, Hỏa Long), giảm 80% thời gian hồi chiêu, hồi Năng Lượng gấp 5 lần và nã Đại Pháo Chiến Hạm nhanh gấp 3.5 lần.'}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="gld-font-telemetry rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-extrabold text-emerald-300">
                8-ISLAND SAGA
              </span>
              <span className="gld-font-telemetry text-[11px] font-bold text-[#e5b84b]">
                {isEn ? '8 Canon Chapters' : '8 Đảo Cốt Truyện'}
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn ? 'Grand Line Story Campaign Tower' : 'Chiến Dịch Đại Hải Trình 8 Đảo'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {isEn
                ? 'Conquer 8 progressive story islands in canon order: East Blue (Smoker) → Skypiea (God Enel) → Enies Lobby (Gear 2) → Impel Down (Magellan) → Marineford (Akainu) → Dressrosa (Doflamingo) → Onigashima (Kaido) → Elbaf Yggdrasil (Prince Loki). Earn Gold & Diamond bounties and replay cleared chapters anytime.'
                : 'Chinh phục tuần tự 8 hòn đảo nguyên tác: Biển Đông (Smoker) → Skypiea (Enel) → Enies Lobby (Gear 2) → Impel Down (Magellan) → Marineford (Akainu) → Dressrosa (Doflamingo) → Onigashima (Kaido) → Đại Thụ Elbaf (Hoàng Tử Loki). Nhận thưởng Vàng/Kim Cương và đánh lại mọi đảo đã vượt.'}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="gld-font-telemetry rounded border border-rose-400/45 bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-extrabold text-rose-300">
                4 RAID BOSSES
              </span>
              <span className="gld-font-telemetry text-[11px] font-bold text-[#e5b84b]">
                {isEn ? 'Solo & Co-op · +35–45% Gold' : 'Đơn & Co-op · +35–45% Vàng'}
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn ? '4 Colossal Yonko & Mythic Raid Bosses' : 'Săn 4 Siêu Boss Tứ Hoàng & Thần Thoại'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {isEn
                ? 'Pick your target in Solo Instant Raid or Online Co-op Queue: Kaido of the Beasts (24,000 HP, +35% Gold), Big Mom · Prometheus & Zeus (23,500 HP, +35% Gold), Dual-Fruit Blackbeard (25,000 HP, +40% Gold), or Accursed Prince Loki · Nidhogg (26,500 HP, +45% Gold).'
                : 'Chọn mục tiêu đánh đơn tức thì hoặc Tổ Đội Co-op Online: Kaido Bách Thú (24,000 HP, +35% Vàng), Big Mom · Prometheus & Zeus (23,500 HP, +35% Vàng), Râu Đen Song Quả (25,000 HP, +40% Vàng), hoặc Hoàng Tử Loki · Hắc Long Nidhogg (26,500 HP, +45% Vàng).'}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="gld-font-telemetry rounded border border-sky-400/45 bg-sky-500/15 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-300">
                ROULETTE &amp; SURVIVAL
              </span>
              <span className="gld-font-telemetry text-[11px] font-bold text-emerald-300">
                {isEn ? 'All 43 Heroes Free' : 'Thử Đủ 43 Tướng'}
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              {isEn
                ? 'Mystery All-Random 3-Hero & Impel Survival'
                : 'Hỗn Chiến Ngẫu Nhiên 3 Tướng & Sinh Tồn Impel Down'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#c9c3b6]">
              {isEn
                ? 'Roll 6 random fighters across the full 43-hero roster + 2 Lv.8 Warships in Mystery All-Random 3-Hero (reroll unlimited times before launch), or test your endurance in Level 6 Impel Down Endless Survival (+25% HP healed per KO, +30% Gold).'
                : 'Quay ngẫu nhiên 6 đấu sĩ từ trọn bộ 43 tướng (gồm cả Tứ Hoàng SSS+) kèm 2 Chiến Hạm Cấp 8 trong Hỗn Chiến 3 Tướng Định Mệnh, hoặc chinh phục Sinh Tồn Địa Ngục Impel Down Tầng 6 (hồi +25% HP mỗi bại tướng, +30% Vàng).'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderKeybindGrid = (items: readonly KeybindEntry[]) => (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.actionEn}
          className="gld-docs-card rounded-xl p-4 flex flex-col justify-between gap-2.5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="font-bold text-sm text-[#f8f5ee]">
              {pcKeys(isEn ? item.actionEn : item.actionVi, isEn)}
            </div>
            <KeySequence keys={item.keys} joiner={item.joiner ?? '+'} gold={item.gold} />
          </div>
          <p className="text-xs leading-relaxed text-[#b7b1a4]">
            {pcKeys(isEn ? item.detailEn : item.detailVi, isEn)}
          </p>
        </div>
      ))}
    </div>
  );

  const renderControlsSection = () => (
    <div className="space-y-9">
      {/* Interactive Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e5b84b]/25 bg-[#0b111e] p-2.5">
        {(
          [
            { id: 'all', en: 'All Controls', vi: 'Tất Cả Phím' },
            { id: 'p1', en: 'P1 Core Combat', vi: 'P1 Chiến Đấu' },
            { id: 'tag', en: 'Tag, QTE & Forms', vi: 'Đổi Tướng, QTE & Biến Hình' },
            { id: 'p2', en: 'P2 Local Versus', vi: 'P2 Đấu 2 Người' },
            { id: 'sys', en: 'Combos & Recording', vi: 'Combo & Quay Clip' },
          ] as const
        ).map((tab) => {
          const active = controlsFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setControlsFilter(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide transition-colors cursor-pointer ${
                active
                  ? 'bg-[#e5b84b] text-[#120e05]'
                  : 'bg-[#101829] text-[#b7b1a4] hover:text-[#f8f5ee]'
              }`}
            >
              {isEn ? tab.en : tab.vi}
            </button>
          );
        })}
      </div>

      <CalloutBox variant="info" title={isEn ? 'Playing on a Phone' : 'Chơi Trên Điện Thoại'}>
        {TOUCH_CONTROLS[isEn ? 'en' : 'vi'].map((line) => (
          <span key={line} className="block">{line}</span>
        ))}
      </CalloutBox>

      {/* P1 Core */}
      {(controlsFilter === 'all' || controlsFilter === 'p1') && (
        <div className="space-y-4">
          <SectionHeading
            eyebrow={isEn ? 'PLAYER 1 · PRIMARY LAYOUT' : 'NGƯỜI CHƠI 1 · CƠ BẢN'}
            title={isEn ? 'P1 Movement, Attacks & Guard Break' : 'Di Chuyển, Đánh Thường & Phá Giáp P1'}
            icon={Gamepad2}
          />
          {renderKeybindGrid(P1_CORE_CONTROLS)}
        </div>
      )}

      {/* Tag, Assist, QTE & Awakening */}
      {(controlsFilter === 'all' || controlsFilter === 'tag') && (
        <div className="space-y-4">
          <SectionHeading
            eyebrow={isEn ? 'ADVANCED COMBAT · TAG TEAMS & AWAKENING' : 'CHIẾN THUẬT NÂNG CAO · ĐỔI TƯỚNG & THỨC TỈNH'}
            title={
              isEn
                ? 'Tag-Switch, Observation QTE, Transformations & Combined Ult'
                : 'Đổi Tướng, Haki Quan Sát QTE, Biến Hình & Hợp Kích'
            }
            icon={Sparkles}
          />
          {renderKeybindGrid(TAG_FORM_CONTROLS)}
        </div>
      )}

      {/* P2 Local */}
      {(controlsFilter === 'all' || controlsFilter === 'p2') && (
        <div className="space-y-4">
          <SectionHeading
            eyebrow={isEn ? 'SAME-KEYBOARD 2P VERSUS' : 'ĐẤU 2 NGƯỜI TRÊN CÙNG BÀN PHÍM'}
            title={isEn ? 'Player 2 (P2) Local Keyboard Controls' : 'Phím Điều Khiển Người Chơi 2 (P2)'}
            icon={Users}
          />
          {renderKeybindGrid(P2_LOCAL_CONTROLS)}
        </div>
      )}

      {/* System & Recording + Signature Combos */}
      {(controlsFilter === 'all' || controlsFilter === 'sys') && (
        <>
          <div className="space-y-4">
            <SectionHeading
              eyebrow={isEn ? 'CAPTURE & TRAINING UTILITIES' : 'QUAY CLIP & PHÒNG TẬP'}
              title={isEn ? 'Arena Recording [F9] & System Hotkeys' : 'Quay Video Trận Đấu [F9] & Hệ Thống'}
              icon={Video}
            />
            {renderKeybindGrid(SYSTEM_CONTROLS)}
          </div>

          <div className="space-y-4">
            <SectionHeading
              eyebrow={isEn ? 'FREE FOR EVERY FIGHTER' : 'TƯỚNG NÀO CŨNG DÙNG ĐƯỢC'}
              title={isEn ? 'Combos Worth Learning' : 'Các Chuỗi Combo Cần Nắm Vững'}
              icon={Swords}
            />
            <div className="grid gap-3.5 sm:grid-cols-2">
              {comboGuide(isEn, undefined, false).map((combo) => (
                <div key={combo.name} className="gld-docs-card rounded-xl p-4 space-y-2.5">
                  <span className="block font-bold text-sm text-[#f8f5ee]">{combo.name}</span>
                  <KeyCap label={combo.keys} gold />
                  <p className="text-xs leading-relaxed text-[#b7b1a4]">{combo.effect}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <CalloutBox
        variant="info"
        title={isEn ? '100% Rebindable In-Game Settings' : 'Tùy Chỉnh Tự Do 100% Trong Game'}
      >
        {isEn
          ? 'Prefer different keys for Tag-Switch or Guard? Open Settings (Esc → Controls) anytime to rebind any P1, P2, or System key. Your custom layout saves automatically in your browser.'
          : 'Muốn đổi phím Đổi Tướng hay Đỡ Đòn theo thói quen tay? Mở Cài Đặt (Esc → Điều Khiển) bất cứ lúc nào để gán lại toàn bộ phím P1, P2 và Hệ thống. Trình duyệt tự động lưu thiết lập của bạn.'}
      </CalloutBox>
    </div>
  );

  const renderRankedSection = () => (
    <div className="space-y-10">
      {/* 1. 3 Independent Ranked Ladders */}
      <div className="space-y-5">
        <SectionHeading
          eyebrow={isEn ? 'COMPETITIVE ARENAS' : 'BA ĐẤU TRƯỜNG XẾP HẠNG'}
          title={isEn ? '3 Independent Ranked Ladders' : '3 Bảng Xếp Hạng Độc Lập'}
          icon={Trophy}
        />
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#c9c3b6] max-w-[78ch]">
          {isEn
            ? 'Climb three distinct Ranked queues — each with its own match pace, strategic objectives, and independent matchmaking balance, all feeding your unified Marine HQ Wanted Bounty.'
            : 'Chinh phục 3 chế độ Đấu Hạng riêng biệt — mỗi đấu trường có nhịp độ, mục tiêu chiến thuật và ghép trận độc lập, cùng vinh danh trên Lệnh Truy Nã Hải Quân.'}
        </p>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              badge: '1V1 · 3 HEROES',
              timerEn: 'No time limit',
              timerVi: 'Không giới hạn giờ',
              titleEn: '1v1 Three-Hero Duel',
              titleVi: '1v1 Ba Tướng Luân Phiên',
              descEn:
                'Bring three heroes and swap between them at any time with [{tag}] / [{tag_alt}]. Whoever takes down all three enemy heroes first wins.',
              descVi:
                'Mang 3 tướng vào trận, đổi tướng bất kỳ lúc nào bằng [{tag}] / [{tag_alt}]. Ai hạ hết cả 3 tướng của đối thủ trước thì thắng.',
            },
            {
              badge: '2V2 TREASURE RUSH',
              timerEn: 'Fortress & Zone Control',
              timerVi: 'Pháo Đài & Kho Báu',
              titleEn: '2v2 Treasure Rush',
              titleVi: '2v2 Tranh Đoạt Kho Báu',
              descEn:
                'Destroy the enemy fortress to win. Hold a Treasure Zone alone for 3.5 seconds to capture it: A gives Rage, B damage, C damage to the fortress. Holding all three for 25 seconds wins at once.',
              descVi:
                'Phá pháo đài địch để thắng. Đứng một mình trong vùng Kho Báu 3,5 giây là chiếm được: A tăng Nộ, B tăng sát thương, C tăng sát thương lên pháo đài. Giữ cả 3 vùng trong 25 giây là thắng ngay.',
            },
            {
              badge: '5V5 MOBA RIFT',
              timerEn: '3 Lanes · Levels 1–16',
              timerVi: '3 Đường · Cấp 1–16',
              titleEn: '5v5 Grand Line Rift',
              titleVi: '5v5 Grand Line Rift',
              descEn:
                'Five against five on three lanes. Farm minions and the jungle, buy items, slay the Sea King and the Kraken, then break the turrets and the enemy Nexus.',
              descVi:
                'Năm đấu năm trên 3 đường. Farm lính và quái rừng, mua trang bị, hạ Vua Thủy Quái và Kraken, rồi phá trụ và Nhà Chính của địch.',
            },
          ].map((ladder) => (
            <div key={ladder.badge} className="gld-docs-card rounded-xl p-5 flex flex-col">
              <div className="flex items-center justify-between gap-2">
                <span className="gld-font-telemetry rounded border border-[#e5b84b]/40 bg-[#101829] px-2 py-0.5 text-[10.5px] font-extrabold text-[#e5b84b]">
                  {ladder.badge}
                </span>
                <span className="gld-font-telemetry text-[11px] font-semibold text-[#8a8477]">
                  {isEn ? ladder.timerEn : ladder.timerVi}
                </span>
              </div>
              <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
                {isEn ? ladder.titleEn : ladder.titleVi}
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
                {pcKeys(isEn ? ladder.descEn : ladder.descVi, isEn)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. 2-Phase Pre-Battle Draft */}
      <div className="space-y-5">
        <SectionHeading
          eyebrow={isEn ? 'PRE-MATCH STRATEGY' : 'CHUẨN BỊ TRƯỚC TRẬN'}
          title={isEn ? '2-Phase Pre-Battle Hero & Ship Draft' : 'Cơ Chế Chọn Tướng & Bầu Chọn Thuyền 2 Pha'}
          icon={Compass}
        />

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              phase: isEn ? 'PHASE 1 · 30 SECONDS' : 'PHA 1 · 30 GIÂY',
              titleEn: 'Hero & Outfit Lock',
              titleVi: 'Khóa Đấu Sĩ & Trang Phục',
              descEn:
                'Lock your active fighter (or 3-hero squad), choose your 3D Era Skin, and confirm arena preferences before the timer expires.',
              descVi:
                'Khóa Đấu Sĩ chủ lực (hoặc bộ 3 Tag Team), chọn Trang Phục 3D theo Arc và chốt lựa chọn võ đài trước khi hết giờ.',
            },
            {
              phase: isEn ? 'PHASE 2 · 20 SECONDS' : 'PHA 2 · 20 GIÂY',
              titleEn: '20s Pirate Ship Vote / Draft',
              titleVi: '20 Giây Bầu Chọn Chiến Hạm',
              descEn:
                'In 1v1, pick your equipped flagship. In 2v2/5v5 teams, squadmates vote over a live 20s countdown (with live ship chat) to deploy the team’s strongest flagship!',
              descVi:
                'Ở 1v1, chọn kỳ hạm trang bị sẵn. Ở 2v2/5v5, cả đội cùng bỏ phiếu trong 20 giây (kèm khung chat tổ đội) để xuất trận cùng chiến hạm mạnh nhất!',
            },
            {
              phase: isEn ? 'PHASE 3 · BATTLE LAUNCH' : 'PHA 3 · KHAI CHIẾN',
              titleEn: 'Seamless Arena Launch',
              titleVi: 'Vào Trận 60 FPS Tức Thì',
              descEn:
                'Both teams’ chosen flagships anchor off the arena coast with their active 100%-Rage Broadside ready to charge from second one.',
              descVi:
                'Chiến hạm hai bên đồng loạt thả neo ngoài khơi võ đài, sẵn sàng tích Nộ Thuyền và khai hỏa Đại Pháo ngay khi giao tranh.',
            },
          ].map((step, i) => (
            <div key={step.phase} className="gld-docs-card rounded-xl p-5 relative">
              <div className="flex items-center justify-between">
                <span className="gld-font-telemetry text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                  {step.phase}
                </span>
                <span className="gld-font-telemetry flex h-6 w-6 items-center justify-center rounded-full border border-[#e5b84b]/40 bg-[#101829] text-xs font-black text-[#f8f5ee]">
                  {i + 1}
                </span>
              </div>
              <h3 className="mt-3 gld-font-headline text-lg font-bold uppercase text-[#f8f5ee]">
                {isEn ? step.titleEn : step.titleVi}
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
                {isEn ? step.descEn : step.descVi}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 3. 100% Fair-Play Stat Normalization */}
      <div className="space-y-5">
        <SectionHeading
          eyebrow={isEn ? 'SKILL BEATS SPEND' : 'KỸ NĂNG QUYẾT ĐỊNH CHIẾN THẮNG'}
          title={isEn ? '100% Fair-Play Ranked Stat Normalization' : 'Chuẩn Hóa Chỉ Số Công Bằng 100% Trong Đấu Hạng'}
          icon={ShieldCheck}
        />

        <CalloutBox
          variant="emerald"
          title={isEn ? 'Zero Pay-to-Win Ranked Guarantee' : 'Cam Kết Đấu Hạng Không Pay-to-Win'}
        >
          {isEn
            ? 'Whether you play a free Tier-S Straw Hat or an SSS+ Emperor, Online Ranked PvP enforces hard server-verified stat caps so spacing, guard-breaking, Observation Haki QTE dodges, and squad synergy always decide the winner.'
            : 'Dù bạn cầm Đấu Sĩ Mũ Rơm miễn phí hay Tứ Hoàng SSS+, Đấu Hạng Online luôn khóa trần chỉ số công bằng phía máy chủ để khả năng căn nhịp, phá giáp, né Haki Quan Sát QTE và phối hợp đội hình mới là yếu tố định đoạt trận đấu.'}
        </CalloutBox>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              value: '2,250 HP',
              labelEn: 'Normalized Base HP Cap',
              labelVi: 'Trần Máu Cơ Bản Chuẩn Hóa',
              subEn: 'Identical base HP ceiling across C → SSS+ tiers',
              subVi: 'Đồng nhất trần HP cơ bản từ bậc C đến SSS+',
            },
            {
              value: '1.24×',
              labelEn: 'Max Form DMG Multiplier',
              labelVi: 'Trần Hệ Số Sát Thương Biến Hình',
              subEn: 'Prevents one-shot stat inflation in Ranked',
              subVi: 'Ngăn chênh lệch sát thương quá đà khi thức tỉnh',
            },
            {
              value: '1.18×',
              labelEn: 'Max Armor Multiplier',
              labelVi: 'Trần Hệ Số Giáp Phòng Thủ',
              subEn: 'Keeps Guard Breaks & combos rewarding',
              subVi: 'Đảm bảo đòn phá giáp và combo luôn hiệu quả',
            },
            {
              value: '8s / 15s',
              labelEn: 'Backfill & Forfeit Timers',
              labelVi: 'Ghép Nhanh 8s / Xử Thua 15s',
              subEn: '8s smart queue backfill · 15s disconnect forfeit',
              subVi: '8s hỗ trợ ghép trận · 15s xử thua nếu thoát giữa chừng',
            },
          ].map((stat) => (
            <div key={stat.value} className="gld-docs-card rounded-xl p-4 text-center sm:text-left">
              <div className="gld-font-telemetry text-2xl font-black text-[#e5b84b]">
                {stat.value}
              </div>
              <div className="mt-1 text-xs font-extrabold uppercase tracking-wide text-[#f8f5ee]">
                {isEn ? stat.labelEn : stat.labelVi}
              </div>
              <div className="mt-1 text-[11.5px] text-[#8a8477]">
                {isEn ? stat.subEn : stat.subVi}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Bounty ELO Ladder & Protection Systems */}
      <div className="space-y-5">
        <SectionHeading
          eyebrow={isEn ? 'MARINE HQ BOUNTY LADDER' : 'LỘ TRÌNH 6 BẬC TRUY NÃ ELO'}
          title={
            isEn
              ? 'Bounty ELO Tiers, Star Shards, Bravery Points & Squad Invites'
              : 'Bậc Truy Nã ELO, Mảnh Sao, Điểm Dũng Cảm & Mời Tổ Đội'
          }
          icon={Award}
        />

        <div
          data-lenis-prevent-horizontal
          className="overflow-x-auto rounded-xl border border-[#e5b84b]/25 bg-[#0b111e]"
        >
          <table className="w-full min-w-[580px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#e5b84b]/25 bg-[#101829] text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <th className="px-4 py-3">{isEn ? 'Bounty Tier' : 'Danh Hiệu Truy Nã'}</th>
                <th className="px-4 py-3">{isEn ? 'Threshold' : 'Mốc Truy Nã'}</th>
                <th className="px-4 py-3">{isEn ? 'Unlocks & Notes' : 'Đặc Quyền & Ghi Chú'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5b84b]/12">
              {BOUNTY_LADDER_TIERS.map((row) => (
                <tr key={row.tierEn} className="hover:bg-[#101829]/65 transition-colors">
                  <td className="px-4 py-3 font-bold text-[#f8f5ee]">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span>{isEn ? row.tierEn : row.tierVi}</span>
                    </span>
                  </td>
                  <td className="gld-font-telemetry px-4 py-3 font-extrabold text-[#e5b84b] whitespace-nowrap">
                    {row.bounty}
                  </td>
                  <td className="px-4 py-3 text-[#b7b1a4]">
                    {isEn ? row.noteEn : row.noteVi}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="gld-docs-card rounded-xl p-5">
            <h3 className="gld-font-headline text-lg font-bold uppercase text-[#f8f5ee]">
              {isEn ? 'Star Shards & Bravery Protection Points' : 'Mảnh Sao & Điểm Bảo Hộ Dũng Cảm'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
              {isEn
                ? 'Active Ranked captains accumulate Bravery Protection Points and Star Shards from completing full matches, landing high combo chains, and maintaining win streaks. Full Bravery protection absorbs ranked star demotions on tough losses, while Star Shards accelerate tier promotions.'
                : 'Thuyền Trưởng tích cực thi đấu Xếp Hạng sẽ tích lũy Điểm Bảo Hộ Dũng Cảm và Mảnh Sao thông qua việc đánh trọn trận, tạo chuỗi combo đẹp mắt và duy trì chuỗi thắng. Điểm Dũng Cảm đầy sẽ đỡ rớt sao khi thua sát nút, còn Mảnh Sao giúp bứt tốc thăng hạng.'}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-5">
            <h3 className="gld-font-headline text-lg font-bold uppercase text-[#f8f5ee]">
              {isEn ? 'Room Codes & Instant Squad Invites' : 'Mã Phòng Riêng & Mời Bạn Tổ Đội'}
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
              {isEn
                ? 'Create a Private Room in one click to scrim with friends or form a 2v2/5v5 premade squad. Share your direct ?room=CODE link or dispatch a live toast invite from the Friends Hub — online teammates join your lobby in a single tap.'
                : 'Tạo Phòng Riêng chỉ với 1 lần nhấn để giao hữu hoặc lập đội cố định 2v2/5v5. Gửi trực tiếp link ?room=CODE hoặc bấm Mời Ngay trong Trung Tâm Bạn Bè — đồng đội đang online sẽ nhận thông báo vào phòng ngay tức thì.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const renderFaqSection = () => {
    const allOpen = faqItems.every((f) => openFaqIds[f.id]);
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#b7b1a4] max-w-[68ch]">
            {isEn
              ? 'Answers to the most common browser performance, Cloud sync, custom avatar, Room Code, and top-up questions.'
              : 'Giải đáp chi tiết các câu hỏi thường gặp về hiệu năng WebGL2, đồng bộ Đám Mây, ảnh đại diện, Mã Phòng và thanh toán.'}
          </p>
          <button
            type="button"
            onClick={() => {
              const next: Record<string, boolean> = {};
              faqItems.forEach((f) => {
                next[f.id] = !allOpen;
              });
              setOpenFaqIds(next);
            }}
            className="rounded-lg border border-[#e5b84b]/35 bg-[#0b111e] px-3 py-1.5 text-xs font-bold text-[#e5b84b] hover:border-[#e5b84b] transition-colors cursor-pointer"
          >
            {allOpen
              ? isEn
                ? 'Collapse All'
                : 'Thu Gọn Tất Cả'
              : isEn
                ? 'Expand All'
                : 'Mở Rộng Tất Cả'}
          </button>
        </div>

        <div className="space-y-3">
          {faqItems.map((item) => {
            const expanded = Boolean(openFaqIds[item.id]);
            return (
              <div
                key={item.id}
                className={`rounded-xl border transition-colors ${
                  expanded
                    ? 'border-[#e5b84b]/45 bg-[#0e1525]'
                    : 'border-[#e5b84b]/20 bg-[#0b111e] hover:border-[#e5b84b]/35'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleFaq(item.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                >
                  <div>
                    <div className="gld-font-telemetry text-[10.5px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                      {isEn ? item.categoryEn : item.categoryVi}
                    </div>
                    <div className="mt-1 text-sm sm:text-base font-bold text-[#f8f5ee]">
                      {isEn ? item.qEn : item.qVi}
                    </div>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-[#e5b84b] transition-transform duration-200 ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <div className="border-t border-[#e5b84b]/15 px-5 py-4 text-sm leading-relaxed text-[#d4cec2] max-w-[78ch]">
                    {isEn ? item.aEn : item.aVi}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Official Support Contact Box */}
        <div className="rounded-xl border border-[#e5b84b]/45 bg-[#0e1525] p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded border border-[#e5b84b]/40 bg-[#1a1509] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <Mail className="h-3.5 w-3.5" />
                {isEn ? 'Official Player Support' : 'Hỗ Trợ Thuyền Trưởng Chính Thức'}
              </div>
              <h3 className="gld-font-headline text-2xl font-bold uppercase text-[#f8f5ee]">
                {isEn ? 'Need Direct Assistance?' : 'Cần Đội Ngũ Hỗ Trợ Trực Tiếp?'}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#b7b1a4] max-w-[60ch]">
                {isEn
                  ? 'Contact our support desk for account recovery, payment inquiries, bug reports, or Fair Play appeals. Please include your Captain Username, Browser/OS, and Order ID or Room Code if applicable. Typical response time: 24–48 hours.'
                  : 'Liên hệ bộ phận hỗ trợ để khôi phục tài khoản, kiểm tra đơn nạp, báo lỗi kỹ thuật hoặc gửi khiếu nại Công Bằng. Vui lòng đính kèm Tên Thuyền Trưởng, Trình duyệt và Mã Đơn Hàng / Mã Phòng (nếu có). Thời gian phản hồi tiêu chuẩn: 24–48 giờ.'}
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:items-end max-w-full">
              <div className="flex items-center gap-2 rounded-lg border border-[#e5b84b]/35 bg-[#070b14] px-3 py-2.5 max-w-full">
                <Mail className="h-4 w-4 shrink-0 text-[#e5b84b]" />
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="gld-font-telemetry text-xs sm:text-sm font-bold text-[#f8f5ee] hover:text-[#e5b84b] transition-colors break-all"
                >
                  {SUPPORT_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label={isEn ? 'Copy support email' : 'Sao chép email hỗ trợ'}
                  className="ml-1 rounded border border-[#e5b84b]/25 bg-[#101829] p-1 text-[#b7b1a4] hover:border-[#e5b84b] hover:text-[#e5b84b] cursor-pointer"
                >
                  {copiedEmail ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => onEnterGame()}
                className="gld-cta-crimson inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <Monitor className="h-3.5 w-3.5 text-[#e5b84b]" />
                <span>
                  {isEn ? 'Open In-Game Profile & Portal' : 'Mở Cổng Hồ Sơ Trong Game'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPrivacySection = () => (
    <div className="space-y-8 text-sm sm:text-[15px] leading-relaxed text-[#d4cec2] max-w-[78ch]">
      <CalloutBox
        variant="emerald"
        title={isEn ? 'Our Core Privacy Commitment' : 'Cam Kết Bảo Mật Cốt Lõi'}
      >
        {isEn
          ? 'GRAND BATTLE GROUNDS collects only the minimum information required to run your Cloud Captain profile, Online Ranked matchmaking, and payment fulfillment. We NEVER sell, rent, or trade your personal information to third-party advertisers or data brokers.'
          : 'GRAND BATTLE GROUNDS chỉ thu thập lượng dữ liệu tối thiểu cần thiết để vận hành tài khoản Đám Mây, ghép trận Đấu Hạng và xử lý giao dịch nạp. Chúng tôi TUYỆT ĐỐI KHÔNG bán, cho thuê hay trao đổi dữ liệu cá nhân của bạn cho bên môi giới dữ liệu hay quảng cáo thứ ba.'}
      </CalloutBox>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="ARTICLE 01"
          title={isEn ? '1. Information We Collect' : '1. Dữ Liệu Chúng Tôi Thu Thập'}
          icon={FileText}
        />
        <ul className="list-disc space-y-2 pl-5 text-[#c9c3b6]">
          <li>
            <strong className="text-[#f8f5ee]">
              {isEn ? 'Account & Profile Data:' : 'Thông Tin Tài Khoản & Hồ Sơ:'}
            </strong>{' '}
            {isEn
              ? 'Email address, chosen Captain username, Google Sign-In identifier (if you link Google), referral codes, and optional user-uploaded profile avatars.'
              : 'Địa chỉ email, tên Thuyền Trưởng đăng ký, mã định danh Google Sign-In (nếu liên kết Google), mã giới thiệu bạn bè và ảnh đại diện bạn chủ động tải lên.'}
          </li>
          <li>
            <strong className="text-[#f8f5ee]">
              {isEn ? 'Gameplay & Ranked Telemetry:' : 'Dữ Liệu Chiến Đấu & Xếp Hạng:'}
            </strong>{' '}
            {isEn
              ? 'Match outcomes, Bounty ELO ratings, Ranked ladder tiers, win streaks, unlocked fighters/ships/skins, Haki Constellation upgrades, and match history summaries used to power leaderboards and anti-cheat verification.'
              : 'Kết quả trận đấu, điểm Truy Nã ELO, bậc Xếp Hạng, chuỗi thắng, danh sách Đấu Sĩ/Chiến Hạm/Trang phục đã mở khóa, tiến độ Tinh Bàn Haki và lịch sử đấu phục vụ Bảng Xếp Hạng và kiểm tra chống gian lận.'}
          </li>
          <li>
            <strong className="text-[#f8f5ee]">
              {isEn ? 'Security & Payment Metadata:' : 'Dữ Liệu Bảo Mật & Thanh Toán:'}
            </strong>{' '}
            {isEn
              ? 'One-way hashed IP identifiers strictly for anti-DDoS/rate-limiting protection, browser type, and payment order IDs returned by PayPal or VietQR/MB Bank. We never store your full credit card numbers or banking credentials.'
              : 'Mã băm IP một chiều chỉ phục vụ giới hạn tốc độ chống DDoS/spam, loại trình duyệt và mã đơn hàng từ PayPal hoặc VietQR/MB Bank. Chúng tôi không bao giờ lưu số thẻ tín dụng hay mật khẩu ngân hàng của bạn.'}
          </li>
        </ul>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="ARTICLE 02"
          title={isEn ? '2. How We Protect Your Data' : '2. Phương Thức Bảo Vệ Dữ Liệu'}
          icon={Lock}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'All passwords are stored exclusively using modern salted cryptographic hashing — never in plaintext. Every API call, WebSocket match session, and payment confirmation is encrypted in transit over HTTPS / Cloudflare TLS. Access to production player records is restricted strictly to authorized operational staff under audit logging.'
            : 'Mọi mật khẩu đều được lưu dưới dạng hàm băm mật mã kèm muối (salted hash) — tuyệt đối không lưu văn bản thuần. Toàn bộ kết nối API, phiên trận WebSocket và xác thực thanh toán đều mã hóa trên đường truyền HTTPS / Cloudflare TLS. Quyền truy cập dữ liệu vận hành được kiểm soát nghiêm ngặt kèm nhật ký kiểm toán.'}
        </p>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="ARTICLE 03"
          title={isEn ? '3. Cookies & Browser localStorage Usage' : '3. Sử Dụng Cookie & localStorage Trình Duyệt'}
          icon={Monitor}
        />
        <div
          data-lenis-prevent-horizontal
          className="overflow-x-auto rounded-xl border border-[#e5b84b]/25 bg-[#0b111e]"
        >
          <table className="w-full min-w-[520px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#e5b84b]/25 bg-[#101829] text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <th className="px-4 py-3">{isEn ? 'Storage Key / Cookie' : 'Khóa Lưu Trữ / Cookie'}</th>
                <th className="px-4 py-3">{isEn ? 'Purpose' : 'Mục Đích Sử Dụng'}</th>
                <th className="px-4 py-3">{isEn ? 'Type' : 'Phân Loại'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5b84b]/12 text-[#c9c3b6]">
              <tr>
                <td className="gld-kbd-key px-4 py-3 text-[#f8f5ee]">Session Cookie / Token</td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Keeps your Captain account securely authenticated across refreshes.'
                    : 'Duy trì trạng thái đăng nhập an toàn cho tài khoản Thuyền Trưởng.'}
                </td>
                <td className="px-4 py-3 text-emerald-400 font-semibold">
                  {isEn ? 'Essential' : 'Thiết yếu'}
                </td>
              </tr>
              <tr>
                <td className="gld-kbd-key px-4 py-3 text-[#f8f5ee]">gbg_web_lang / gld3d_lang_v1</td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Remembers your preferred EN / VN display language.'
                    : 'Ghi nhớ ngôn ngữ hiển thị Anh (EN) / Việt (VN) bạn đã chọn.'}
                </td>
                <td className="px-4 py-3 text-[#e5b84b] font-semibold">
                  {isEn ? 'Preference' : 'Tùy chọn'}
                </td>
              </tr>
              <tr>
                <td className="gld-kbd-key px-4 py-3 text-[#f8f5ee]">gld3d_settings_v1</td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Stores custom keyboard bindings, audio volume sliders, and WebGL graphics quality.'
                    : 'Lưu phím điều khiển tự gán, âm lượng và cấu hình đồ họa WebGL.'}
                </td>
                <td className="px-4 py-3 text-[#e5b84b] font-semibold">
                  {isEn ? 'Preference' : 'Tùy chọn'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="ARTICLE 04"
          title={isEn ? '4. Your Rights (Export & Deletion)' : '4. Quyền Của Bạn (Xuất & Xóa Dữ Liệu)'}
          icon={ShieldCheck}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'You retain full control over your personal data. At any time, you may update or remove your uploaded avatar inside the Profile Hub, request a machine-readable export of your account record, or request permanent deletion of your Captain account and associated personal data by emailing '
            : 'Bạn giữ toàn quyền kiểm soát thông tin cá nhân của mình. Bất cứ lúc nào, bạn có thể thay đổi hoặc xóa ảnh đại diện trong Hồ Sơ, yêu cầu trích xuất bản sao dữ liệu tài khoản hoặc yêu cầu xóa vĩnh viễn tài khoản và dữ liệu cá nhân liên quan bằng cách gửi email tới '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[#e5b84b] hover:underline">
            {SUPPORT_EMAIL}
          </a>
          {isEn
            ? '. Verified deletion requests are completed within 14 business days (excluding legally mandated billing audit logs).'
            : '. Các yêu cầu xóa hợp lệ sẽ được hoàn tất trong vòng 14 ngày làm việc (trừ chứng từ kế toán giao dịch theo yêu cầu pháp luật).'}
        </p>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="ARTICLE 05"
          title={isEn ? '5. Children’s Privacy' : '5. Quyền Riêng Tư Của Trẻ Em'}
          icon={Shield}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'GRAND BATTLE GROUNDS is not knowingly directed to children under the age of 13 (or the minimum digital consent age in your jurisdiction) without verifiable parental or guardian consent. If a parent or guardian believes a child has provided personal data without consent, please contact us immediately at '
            : 'GRAND BATTLE GROUNDS không chủ đích thu thập dữ liệu của trẻ em dưới 13 tuổi (hoặc độ tuổi đồng ý số tối thiểu tại quốc gia sở tại) khi chưa có sự đồng ý của phụ huynh/người giám hộ. Nếu phụ huynh phát hiện trẻ nhỏ đã cung cấp thông tin cá nhân, vui lòng liên hệ ngay '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[#e5b84b] hover:underline">
            {SUPPORT_EMAIL}
          </a>
          {isEn
            ? ' and we will promptly delete the account.'
            : ' để chúng tôi kịp thời xóa bỏ tài khoản.'}
        </p>
      </div>
    </div>
  );

  const renderTermsSection = () => (
    <div className="space-y-8 text-sm sm:text-[15px] leading-relaxed text-[#d4cec2] max-w-[78ch]">
      <p className="text-[#c9c3b6]">
        {isEn
          ? 'By accessing GRAND BATTLE GROUNDS, creating a Captain account, or participating in Online Ranked arenas, you agree to be bound by these Terms of Service alongside our Privacy Policy, Fair Play Policy, and Refund Policy.'
          : 'Khi truy cập GRAND BATTLE GROUNDS, đăng ký tài khoản Thuyền Trưởng hoặc tham gia các đấu trường Trực Tuyến, bạn đồng ý tuân thủ các Điều Khoản Sử Dụng này cùng Chính Sách Bảo Mật, Chính Sách Công Bằng và Chính Sách Hoàn Tiền.'}
      </p>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="SECTION 01"
          title={isEn ? '1. Eligibility & Account Security' : '1. Điều Kiện & An Toàn Tài Khoản'}
          icon={Lock}
        />
        <ul className="list-disc space-y-2 pl-5 text-[#c9c3b6]">
          <li>
            {isEn
              ? 'You must be at least 13 years old (or have parental permission where required by local law) to create an account and make optional purchases.'
              : 'Bạn phải từ đủ 13 tuổi trở lên (hoặc có sự đồng ý của phụ huynh/người giám hộ theo luật địa phương) để tạo tài khoản và thực hiện giao dịch nạp.'}
          </li>
          <li>
            {isEn
              ? 'You are solely responsible for safeguarding your login password and session access. Buying, selling, trading, or sharing Captain accounts is prohibited and voids account recovery support.'
              : 'Bạn hoàn toàn chịu trách nhiệm bảo vệ mật khẩu và thiết bị đăng nhập. Nghiêm cấm mua bán, cho thuê hoặc chia sẻ tài khoản Thuyền Trưởng.'}
          </li>
        </ul>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="SECTION 02"
          title={isEn ? '2. Acceptable Conduct in Ranked & Squad Chat' : '2. Quy Tắc Ứng Xử Trong Đấu Hạng & Chat Tổ Đội'}
          icon={Users}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'Respect fellow captains across Online Ranked queues, 2-Phase Ship Draft chat, Friends Hub, and public leaderboards. Harassment, hate speech, doxxing, impersonation of administrators/staff, scam links, or uploading explicit/abusive custom avatars will result in chat mutes, avatar resets, or account suspension.'
            : 'Tôn trọng đồng đội và đối thủ tại Đấu Hạng, khung chat Bầu Chọn Thuyền, Trung Tâm Bạn Bè và Bảng Xếp Hạng. Hành vi xúc phạm, phân biệt đối xử, phát tán thông tin cá nhân, giả mạo Ban Quản Trị, gửi link lừa đảo hoặc tải ảnh đại diện phản cảm sẽ bị cấm chat, gỡ ảnh hoặc khóa tài khoản.'}
        </p>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="SECTION 03"
          title={isEn ? '3. Virtual Currencies & Digital Items License' : '3. Giấy Phép Tiền Tệ Ảo & Vật Phẩm Số'}
          icon={Crown}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'In-game virtual balances and digital unlocks — including Gold Berry, Seastone Diamonds (KC), Fighters, 3D Era Skins, Pirate Ships, Battle Items, Bounty Pass tiers, and VIP Monthly Pass perks — are licensed to your account on a limited, non-exclusive, non-transferable, revocable basis for entertainment within GRAND BATTLE GROUNDS. Virtual currencies carry zero real-world monetary value and cannot be redeemed for cash or transferred outside the platform.'
            : 'Mọi đơn vị tiền tệ và vật phẩm trong game — bao gồm Vàng Berry, Kim Cương Đá Biển (KC), Đấu Sĩ, Trang Phục 3D, Chiến Hạm, Vật Phẩm Chiến Thuật, Sổ Truy Nã và Gói VIP Tháng — được cấp phép sử dụng có giới hạn, không chuyển nhượng để giải trí bên trong GRAND BATTLE GROUNDS. Vật phẩm ảo không có giá trị quy đổi tiền mặt ngoài đời thực và không được mua bán ngoài hệ thống.'}
        </p>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="SECTION 04"
          title={isEn ? '4. Intellectual Property & Tribute Notice' : '4. Sở Hữu Trí Tuệ & Thông Báo Phi Thương Mại / Fan Tribute'}
          icon={Scale}
        />
        <CalloutBox
          variant="info"
          title={isEn ? 'Original Engine & Fan Tribute Disclaimer' : 'Tuyên Bố Bản Quyền & Cộng Đồng Fan Tribute'}
        >
          {isEn
            ? 'Our custom Three.js WebGL2 combat engine, realtime matchmaking server, UI design, and original code are proprietary to GRAND BATTLE GROUNDS. GRAND BATTLE GROUNDS is an independent browser tribute experience inspired by classic pirate adventure lore and is not affiliated with, sponsored, or officially endorsed by Eiichiro Oda, Shueisha, Toei Animation, or Bandai Namco. All referenced trademarks belong to their respective owners. Players retain responsibility for ensuring any custom avatars or local 3D Studio files they upload do not infringe third-party rights.'
            : 'Nhân đồ họa chiến đấu Three.js WebGL2, hệ thống máy chủ ghép trận thời gian thực, giao diện và mã nguồn gốc thuộc quyền phát triển của GRAND BATTLE GROUNDS. GRAND BATTLE GROUNDS là trải nghiệm trình duyệt độc lập lấy cảm hứng tri ân thế giới hải tặc, không liên kết, không tài trợ hay được chứng thực chính thức bởi Eiichiro Oda, Shueisha, Toei Animation hay Bandai Namco. Mọi nhãn hiệu liên quan thuộc quyền sở hữu của chủ sở hữu tương ứng. Người chơi tự chịu trách nhiệm pháp lý đối với ảnh đại diện hoặc mô hình 3D cục bộ do mình tải lên.'}
        </CalloutBox>
      </div>

      <div className="space-y-3">
        <SectionHeading
          eyebrow="SECTION 05"
          title={isEn ? '5. Service Availability, Balance Patches & Updates' : '5. Tính Sẵn Sàng Dịch Vụ & Cập Nhật Cân Bằng'}
          icon={Clock}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'To maintain 60 FPS stability and competitive fairness, we may deploy balance adjustments to fighter stats, transformation caps, ship broadsides, or Ranked ladders, and perform scheduled maintenance without prior liability. Continued play after published updates constitutes acceptance of revised terms.'
            : 'Nhằm duy trì sự ổn định 60 FPS và cân bằng thi đấu, chúng tôi có quyền điều chỉnh chỉ số Đấu Sĩ, trần biến hình, Đại Pháo Chiến Hạm hoặc bảo trì máy chủ định kỳ. Việc tiếp tục trải nghiệm sau khi điều khoản cập nhật đồng nghĩa bạn chấp thuận phiên bản mới.'}
        </p>
      </div>
    </div>
  );

  const renderFairPlaySection = () => (
    <div className="space-y-9 text-sm sm:text-[15px] leading-relaxed text-[#d4cec2]">
      <CalloutBox
        variant="warning"
        title={isEn ? 'Zero-Tolerance Integrity Standard' : 'Tiêu Chuẩn Liêm Chính Không Khoan Nhượng'}
      >
        {isEn
          ? 'Every Bounty on the GRAND BATTLE GROUNDS leaderboard must be earned through genuine skill. Automated telemetry, server-authoritative settlement checks, and human moderator audits actively protect every Ranked 1v1, 2v2, and 5v5 match.'
          : 'Mọi con số Truy Nã trên Bảng Vàng GRAND BATTLE GROUNDS phải đến từ thực lực chân chính. Hệ thống giám sát tự động, xác thực kết quả phía máy chủ và kiểm duyệt viên trực tiếp bảo vệ từng trận Đấu Hạng 1v1, 2v2 và 5v5.'}
      </CalloutBox>

      {/* Prohibited Conduct Grid */}
      <div className="space-y-4">
        <SectionHeading
          eyebrow={isEn ? 'STRICTLY PROHIBITED VIOLATIONS' : 'CÁC HÀNH VI NGHIÊM CẤM'}
          title={isEn ? 'What Triggers Anti-Cheat & Fair Play Enforcement' : 'Hành Vi Bị Xử Lý Chống Gian Lận & Vi Phạm Công Bằng'}
          icon={ShieldAlert}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              titleEn: 'Speedhacks & Memory Tampering',
              titleVi: 'Hack Tốc Độ & Can Thiệp Bộ Nhớ',
              descEn:
                'Altering WebGL clock speed, browser memory values, hitboxes, damage/HP multipliers, or injecting unauthorized DevTools/tamper scripts during live matches.',
              descVi:
                'Thay đổi tốc độ xung nhịp WebGL, chỉnh sửa bộ nhớ trình duyệt, hitbox, hệ số sát thương/HP hoặc chèn script can thiệp trong trận đấu.',
            },
            {
              titleEn: 'Win-Trading & ELO Boosting',
              titleVi: 'Dàn Xếp Tỷ Số (Win-Trade) & Cày Thuê ELO',
              descEn:
                'Deliberately throwing matches, queue-sniping alternate accounts, or colluding with opponents to farm Bounty ELO, Star Shards, or Leaderboard rank.',
              descVi:
                'Cố tình nhường trận, ghép chéo tài khoản phụ hoặc thông đồng với đối thủ để bơm điểm Truy Nã ELO, Mảnh Sao và vị trí Bảng Xếp Hạng.',
            },
            {
              titleEn: 'Intentional AFK & 15s Rage-Quit Forfeits',
              titleVi: 'AFK Phá Trận & Luật Xử Thua 15 Giây',
              descEn:
                'Closing the tab or disconnecting to dodge a losing Ranked match triggers the automatic 15-second Forfeit Rule: your opponent receives full victory credit and an abandonment strike is logged.',
              descVi:
                'Cố tình tắt tab hoặc ngắt mạng để né thua sẽ kích hoạt Luật Xử Thua 15 Giây tự động: đối thủ nhận trọn chiến thắng và tài khoản thoát trận bị ghi nhận điểm vi phạm.',
            },
            {
              titleEn: 'Automated Macros, Bots & Toxic Abuse',
              titleVi: 'Macro Tự Động, Bot & Hành Vi Độc Hại',
              descEn:
                'Using external auto-combo macros, QTE timing scripts, automated gold-farming bots, or engaging in hate speech, harassment, and abusive avatars.',
              descVi:
                'Sử dụng phần mềm macro nối combo tự động, tool căn nhịp QTE, bot treo cày vàng hoặc lăng mạ, quấy rối và dùng ảnh đại diện phản cảm.',
            },
          ].map((rule) => (
            <div key={rule.titleEn} className="gld-docs-card rounded-xl p-5">
              <h3 className="gld-font-headline text-lg font-bold uppercase text-[#f8f5ee]">
                {isEn ? rule.titleEn : rule.titleVi}
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
                {isEn ? rule.descEn : rule.descVi}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 4-Tier Penalty Escalation Table */}
      <div className="space-y-4">
        <SectionHeading
          eyebrow={isEn ? 'TRANSPARENT ENFORCEMENT' : 'KHUNG XỬ PHẠT MINH BẠCH'}
          title={isEn ? '4-Tier Penalty Escalation Matrix' : 'Lộ Trình Xử Lý Vi Phạm 4 Cấp Độ'}
          icon={Scale}
        />
        <div
          data-lenis-prevent-horizontal
          className="overflow-x-auto rounded-xl border border-[#e5b84b]/25 bg-[#0b111e]"
        >
          <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#e5b84b]/25 bg-[#101829] text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <th className="px-4 py-3">{isEn ? 'Tier' : 'Cấp Độ'}</th>
                <th className="px-4 py-3">{isEn ? 'Action Taken' : 'Hình Thức Xử Lý'}</th>
                <th className="px-4 py-3">{isEn ? 'Typical Trigger' : 'Trường Hợp Áp Dụng'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5b84b]/12 text-[#c9c3b6]">
              <tr>
                <td className="gld-font-telemetry px-4 py-3 font-extrabold text-amber-300">TIER 1</td>
                <td className="px-4 py-3 font-bold text-[#f8f5ee]">
                  {isEn ? 'Formal Warning & Match Void' : 'Cảnh Cáo Chính Thức & Hủy Kết Quả'}
                </td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'First minor chat infraction or isolated AFK pattern.'
                    : 'Vi phạm ứng xử nhẹ lần đầu hoặc có dấu hiệu AFK không lặp lại.'}
                </td>
              </tr>
              <tr>
                <td className="gld-font-telemetry px-4 py-3 font-extrabold text-orange-400">TIER 2</td>
                <td className="px-4 py-3 font-bold text-[#f8f5ee]">
                  {isEn
                    ? 'Ranked Cooldown (24h – 72h) & Bravery Revocation'
                    : 'Cấm Đấu Hạng (24h – 72h) & Thu Hồi Bảo Hộ'}
                </td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Repeated rage-quits (15s forfeits), toxic chat, or minor macro suspicion.'
                    : 'Tái phạm thoát trận (15s), lăng mạ đồng đội hoặc phát hiện dấu hiệu macro.'}
                </td>
              </tr>
              <tr>
                <td className="gld-font-telemetry px-4 py-3 font-extrabold text-rose-400">TIER 3</td>
                <td className="px-4 py-3 font-bold text-[#f8f5ee]">
                  {isEn
                    ? 'Leaderboard Removal + Bounty ELO Reset (7 – 30d Ranked Ban)'
                    : 'Xóa Khỏi Bảng Xếp Hạng + Reset Truy Nã (Cấm Hạng 7 – 30 Ngày)'}
                </td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Confirmed win-trading, ELO boosting, or repeat Tier 2 infractions.'
                    : 'Xác nhận dàn xếp tỷ số (win-trade), bơm ELO hoặc tái phạm Cấp 2.'}
                </td>
              </tr>
              <tr>
                <td className="gld-font-telemetry px-4 py-3 font-extrabold text-[#ef5a4c]">TIER 4</td>
                <td className="px-4 py-3 font-bold text-[#fca5a5]">
                  {isEn
                    ? 'Permanent Account Suspension'
                    : 'Khóa Vĩnh Viễn Tài Khoản'}
                </td>
                <td className="px-4 py-3">
                  {isEn
                    ? 'Immediate for memory tampering, speedhacks, severe exploits, or payment fraud.'
                    : 'Áp dụng ngay lập tức với hack tốc độ/bộ nhớ, khai thác lỗ hổng nghiêm trọng hoặc gian lận thanh toán.'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Appeal Process */}
      <div className="space-y-3 max-w-[78ch]">
        <SectionHeading
          eyebrow={isEn ? 'FAIR REVIEW GUARANTEE' : 'QUY TRÌNH KHIẾU NẠI'}
          title={isEn ? 'Submitting an Appeal or Reporting a Cheater' : 'Gửi Khiếu Nại Hoặc Tố Cáo Gian Lận'}
          icon={Mail}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'Believe a penalty was issued in error, or captured a cheater using [F9] Arena Recording? Email '
            : 'Nếu bạn tin rằng án phạt bị nhầm lẫn hoặc đã quay lại bằng chứng gian lận bằng phím [F9], hãy gửi email tới '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold text-[#e5b84b] hover:underline">
            {SUPPORT_EMAIL}
          </a>
          {isEn
            ? ' within 14 days with your Captain Username, approximate match timestamp, and video clip or screenshot. Every appeal receives an independent human review.'
            : ' trong vòng 14 ngày kèm Tên Thuyền Trưởng, thời gian trận đấu và video/ảnh chụp màn hình. Mọi đơn khiếu nại đều được kiểm duyệt viên người thật xem xét độc lập.'}
        </p>
      </div>
    </div>
  );

  const renderRefundSection = () => (
    <div className="space-y-9 text-sm sm:text-[15px] leading-relaxed text-[#d4cec2]">
      {/* Official Gateways */}
      <div className="space-y-4">
        <SectionHeading
          eyebrow={isEn ? 'VERIFIED OFFICIAL CHANNELS' : 'CỔNG THANH TOÁN CHÍNH THỨC'}
          title={isEn ? 'Supported Payment & Top-Up Gateways' : 'Phương Thức Nạp Được Hỗ Trợ Chính Thức'}
          icon={CreditCard}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="gld-docs-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                INTERNATIONAL · USD
              </span>
              <span className="gld-font-telemetry text-xs font-bold text-emerald-400">
                {isEn ? 'Instant Auto-Delivery' : 'Tự Động Tức Thì'}
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              PayPal Checkout (USD)
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
              {isEn
                ? 'Supports global PayPal balances and international Visa/Mastercard/Amex debit & credit cards over encrypted PayPal Checkout APIs. Seastone Diamonds (KC) and VIP Monthly Pass unlock immediately upon capture.'
                : 'Hỗ trợ số dư PayPal toàn cầu và thẻ quốc tế Visa/Mastercard/Amex qua cổng PayPal Checkout mã hóa chuẩn quốc tế. Kim Cương Đá Biển (KC) và Gói VIP Tháng cộng tức thì sau khi xác nhận.'}
            </p>
          </div>

          <div className="gld-docs-card rounded-xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded border border-[#e5b84b]/45 bg-[#e5b84b]/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#e5b84b]">
                VIETNAM · VND
              </span>
              <span className="gld-font-telemetry text-xs font-bold text-emerald-400">
                {isEn ? '24/7 Instant Webhook' : 'Duyệt Webhook 24/7'}
              </span>
            </div>
            <h3 className="mt-3 gld-font-headline text-xl font-bold uppercase text-[#f8f5ee]">
              VietQR / MB Bank (VND)
            </h3>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#b7b1a4]">
              {isEn
                ? 'Scan the dynamic VietQR code from any Vietnamese banking app via MB Bank Napas 24/7. Keep the exact auto-generated transfer reference intact so our automated webhook credits your account within seconds.'
                : 'Quét mã VietQR động từ mọi ứng dụng ngân hàng Việt Nam qua MB Bank Napas 24/7. Vui lòng giữ nguyên chính xác nội dung chuyển khoản tự sinh để hệ thống webhook tự động cộng Kim Cương/VIP chỉ trong vài giây.'}
            </p>
          </div>
        </div>
      </div>

      {/* Automatic Delivery & Non-Refundable Rule */}
      <div className="space-y-4 max-w-[78ch]">
        <SectionHeading
          eyebrow={isEn ? 'FULFILLMENT & DIGITAL GOODS' : 'GIAO VẬT PHẨM & QUY ĐỊNH VẬT PHẨM SỐ'}
          title={
            isEn
              ? 'Instant Delivery & Non-Refundable Virtual Currency Policy'
              : 'Giao Hàng Tự Động & Chính Sách Tiền Tệ Ảo Đã Tiêu Dùng'
          }
          icon={Zap}
        />
        <p className="text-[#c9c3b6]">
          {isEn
            ? 'All Seastone Diamond (KC) packs and VIP Monthly Passes are digital goods delivered instantaneously upon payment confirmation. Because virtual currency and VIP privileges become immediately accessible upon delivery, completed orders are generally non-refundable once the Diamonds or VIP perks have been credited and consumed or partially used — except in the eligible cases detailed below or where mandatory local consumer protection laws apply.'
            : 'Tất cả gói Kim Cương Đá Biển (KC) và Gói VIP Tháng đều là vật phẩm số được giao tức thì ngay khi thanh toán thành công. Do tiền tệ ảo và đặc quyền VIP có hiệu lực ngay lập tức, các đơn hàng hoàn tất sẽ không hỗ trợ hoàn tiền sau khi Kim Cương hoặc VIP đã được sử dụng một phần hoặc toàn bộ — ngoại trừ các trường hợp đủ điều kiện bên dưới hoặc theo quy định bắt buộc của luật bảo vệ người tiêu dùng.'}
        </p>
      </div>

      {/* 7-Day Refund Eligibility */}
      <div className="space-y-4 max-w-[78ch]">
        <SectionHeading
          eyebrow={isEn ? 'PLAYER PROTECTION' : 'BẢO VỆ NGƯỜI CHƠI'}
          title={isEn ? '7-Day Eligible Refund Guarantee' : 'Quyền Hoàn Tiền Hợp Lệ Trong 7 Ngày'}
          icon={CheckCircle2}
        />
        <CalloutBox
          variant="emerald"
          title={isEn ? 'When You Are Guaranteed a Full Refund or Priority Credit' : 'Các Trường Hợp Đảm Bảo Hoàn Tiền 100% Hoặc Cộng Bù Ngay'}
        >
          <ul className="mt-1 list-disc space-y-1.5 pl-5">
            <li>
              <strong>{isEn ? 'Duplicate Charges:' : 'Trừ Tiền Hai Lần (Giao Dịch Trùng):'}</strong>{' '}
              {isEn
                ? 'Your PayPal or bank statement shows two settled charges for the same single order.'
                : 'Sao kê PayPal hoặc ngân hàng ghi nhận bị trừ tiền 2 lần cho cùng một mã đơn hàng.'}
            </li>
            <li>
              <strong>{isEn ? 'Failed Technical Delivery:' : 'Lỗi Kỹ Thuật Chưa Nhận Vật Phẩm:'}</strong>{' '}
              {isEn
                ? 'Payment settled with PayPal or MB Bank (including typos in VietQR transfer notes) and Diamonds/VIP were not credited to your Captain account.'
                : 'Thanh toán đã trừ tiền thành công qua PayPal hoặc MB Bank (bao gồm nhập sai nội dung VietQR) nhưng tài khoản chưa nhận được Kim Cương/VIP.'}
            </li>
            <li>
              <strong>{isEn ? 'Verified Unauthorized Billing:' : 'Giao Dịch Trái Phép Được Xác Minh:'}</strong>{' '}
              {isEn
                ? 'Unauthorized purchases confirmed alongside the payment provider before items are spent.'
                : 'Giao dịch phát sinh ngoài ý muốn được xác minh cùng cổng thanh toán khi vật phẩm chưa bị tiêu thụ.'}
            </li>
          </ul>
          <p className="mt-2.5 text-xs text-emerald-200/90">
            {isEn
              ? `Submit eligible requests within 7 calendar days of the transaction date by emailing ${SUPPORT_EMAIL} with your Captain Username, Order ID, and PayPal/Bank receipt screenshot.`
              : `Gửi yêu cầu trong vòng 7 ngày kể từ ngày giao dịch về ${SUPPORT_EMAIL} kèm Tên Thuyền Trưởng, Mã Đơn Hàng và ảnh biên lai PayPal/Ngân hàng.`}
          </p>
        </CalloutBox>
      </div>

      {/* Fraud & Chargeback Policy */}
      <div className="space-y-4 max-w-[78ch]">
        <SectionHeading
          eyebrow={isEn ? 'DISPUTE INTEGRITY' : 'CHỐNG GIAN LẬN GIAO DỊCH'}
          title={isEn ? 'Fraud & Chargeback Policy' : 'Chính Sách Gian Lận & Tra Soát Hoàn Trả (Chargeback)'}
          icon={ShieldAlert}
        />
        <CalloutBox
          variant="warning"
          title={isEn ? 'Contact Support Before Opening a Bank/PayPal Dispute' : 'Vui Lòng Liên Hệ Hỗ Trợ Trước Khi Mở Khiếu Nại Ngân Hàng/PayPal'}
        >
          {isEn
            ? 'Filing fraudulent or abusive chargebacks after receiving and spending Seastone Diamonds or VIP privileges violates our Terms of Service. Accounts involved in unjustified chargebacks face automatic virtual currency clawback and temporary or permanent suspension until the negative balance is resolved. Reach out to our Support team first — genuine billing errors are resolved fast without penalty.'
            : 'Hành vi cố tình yêu cầu hoàn trả gian lận (chargeback) sau khi đã nhận và tiêu thụ Kim Cương hoặc đặc quyền VIP là vi phạm Điều Khoản Sử Dụng. Tài khoản phát sinh chargeback gian lận sẽ bị thu hồi lượng Kim Cương tương ứng và tạm khóa/khóa vĩnh viễn cho đến khi xử lý xong tranh chấp. Hãy luôn nhắn bộ phận Hỗ Trợ trước để giải quyết mọi sự cố nạp nhanh chóng và an toàn.'}
        </CalloutBox>
      </div>
    </div>
  );

  const renderActiveContent = () => {
    switch (activeSection) {
      case 'guide':
        return renderGuideSection();
      case 'controls':
        return renderControlsSection();
      case 'ranked':
        return renderRankedSection();
      case 'faq':
        return renderFaqSection();
      case 'privacy':
        return renderPrivacySection();
      case 'terms':
        return renderTermsSection();
      case 'fair-play':
        return renderFairPlaySection();
      case 'refund':
        return renderRefundSection();
      default:
        return renderGuideSection();
    }
  };

  const ActiveIcon = activeMeta.icon;

  return (
    <DocsEnglish.Provider value={isEn}>
    <div
      ref={viewportRef}
      data-testid="landing-docs-portal"
      className="gld-landing-root gld-landing-viewport gld-font-body"
    >
      <div ref={contentRef} className="min-h-full">
        {/* ====================================================================
            1. STICKY STUDIO TOP NAVIGATION HEADER (Matches OfficialLandingPage)
            ==================================================================== */}
      <header className="sticky top-0 z-50 border-b border-[#e5b84b]/20 bg-[#070b14]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-3 px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onBackToLanding}
              className="flex min-w-0 shrink items-center gap-2 sm:gap-2.5 text-left cursor-pointer group"
            >
              <BrandEmblem className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(229,184,75,0.4)]" />
              <div className="hidden min-w-0 min-[500px]:block">
                <div className="gld-font-headline truncate text-xs sm:text-base font-bold uppercase tracking-wide text-[#f8f5ee] group-hover:text-[#e5b84b] transition-colors">
                  GRAND BATTLE GROUNDS
                </div>
                <div className="hidden sm:block gld-font-telemetry text-[10.5px] font-bold uppercase tracking-wider text-[#b7b1a4]">
                  {isEn ? 'Official Codex & Legal Portal' : 'Cẩm Nang & Pháp Lý Chính Thức'}
                </div>
              </div>
            </button>

            <span className="hidden md:inline-block h-5 w-px bg-[#e5b84b]/20" aria-hidden="true" />
            <span className="hidden md:inline-flex items-center gap-1.5 rounded border border-[#e5b84b]/25 bg-[#0b111e] px-2.5 py-1 text-xs font-bold text-[#e5b84b] truncate">
              <ActiveIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">
                {isEn ? activeMeta.shortTitleEn : activeMeta.shortTitleVi}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Synced EN | VN Language Switcher */}
            <div
              role="group"
              aria-label="Language toggle"
              data-testid="docs-lang-toggle"
              className="inline-flex items-center rounded-lg border border-[#e5b84b]/40 bg-[#0b111e] p-0.5"
            >
              {(['en', 'vn'] as const).map((code) => {
                const active = lang === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    data-testid={`docs-lang-${code}`}
                    onClick={() => handleToggleLang(code)}
                    className={`rounded-md px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5b84b] text-[#120e05]'
                        : 'text-[#b7b1a4] hover:text-[#f8f5ee]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="docs-back-home-btn"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#0b111e] px-2.5 sm:px-3 py-2 text-xs font-bold text-[#f8f5ee] hover:border-[#e5b84b] hover:text-[#e5b84b] transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#e5b84b] shrink-0" strokeWidth={1.75} />
              <span className="hidden sm:inline">
                {isEn ? 'Back to Home' : 'Về Trang Chủ'}
              </span>
              <span className="sm:hidden">{isEn ? 'Home' : 'Trang Chủ'}</span>
            </button>

            {onOpenAuth && (
              <button
                type="button"
                onClick={() => onOpenAuth('LOGIN')}
                className="hidden xl:inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/25 bg-[#0b111e] px-3 py-2 text-xs font-bold text-[#b7b1a4] hover:border-[#e5b84b]/60 hover:text-[#f8f5ee] transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
                <span>{isEn ? 'Sign In' : 'Đăng Nhập'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="docs-play-cta"
              onClick={() => onEnterGame()}
              className="gld-cta-gold inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide whitespace-nowrap cursor-pointer"
            >
              <Swords className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span>{isEn ? 'PLAY NOW' : 'CHƠI NGAY'}</span>
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Horizontal Scrollable Category Pill Tabs (`< lg`) */}
        <div
          data-lenis-prevent
          className="lg:hidden border-t border-[#e5b84b]/15 bg-[#0b111e] px-4 py-2.5"
        >
          <div className="gld-docs-scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {DOCS_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeSection;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#e5b84b] bg-[#e5b84b] text-[#120e05]'
                      : 'border-[#e5b84b]/25 bg-[#070b14] text-[#b7b1a4] hover:border-[#e5b84b]/60 hover:text-[#f8f5ee]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{isEn ? item.shortTitleEn : item.shortTitleVi}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* ====================================================================
          2. MAIN EDITORIAL BODY: STICKY SIDEBAR + RICH DOCUMENT VIEWPORT
          ==================================================================== */}
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* LEFT STICKY TABLE-OF-CONTENTS SIDEBAR (Desktop `lg+`) */}
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-[84px] space-y-6">
            <nav
              aria-label={isEn ? 'Game Guide and Policies' : 'Hướng dẫn và Chính sách'}
              className="rounded-xl border border-[#e5b84b]/25 bg-[#0b111e] p-4 space-y-6"
            >
              {/* Group 1: PLAYER GUIDE */}
              <div>
                <div className="gld-font-telemetry px-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#e5b84b]">
                  {isEn ? 'Player Guide' : 'Hướng Dẫn Tân Thủ & Chiến Thuật'}
                </div>
                <ul className="mt-2.5 space-y-1">
                  {guideNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.id === activeSection;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          data-testid={`docs-nav-${item.id}`}
                          onClick={() => selectSection(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#e5b84b]/70 bg-[#151e34] text-[#f8f5ee]'
                              : 'border-transparent text-[#b7b1a4] hover:border-[#e5b84b]/20 hover:bg-[#101829] hover:text-[#f8f5ee]'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#e5b84b]' : 'text-[#8a8477]'
                            }`}
                            strokeWidth={1.75}
                          />
                          <span className="truncate">
                            {isEn ? item.shortTitleEn : item.shortTitleVi}
                          </span>
                          {isActive && (
                            <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-[#e5b84b]" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="gld-brass-rule" />

              {/* Group 2: LEGAL & POLICIES */}
              <div>
                <div className="gld-font-telemetry px-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#e5b84b]">
                  {isEn ? 'Legal & Policies' : 'Chính Sách & Điều Khoản'}
                </div>
                <ul className="mt-2.5 space-y-1">
                  {legalNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = item.id === activeSection;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          data-testid={`docs-nav-${item.id}`}
                          onClick={() => selectSection(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[#e5b84b]/70 bg-[#151e34] text-[#f8f5ee]'
                              : 'border-transparent text-[#b7b1a4] hover:border-[#e5b84b]/20 hover:bg-[#101829] hover:text-[#f8f5ee]'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#e5b84b]' : 'text-[#8a8477]'
                            }`}
                            strokeWidth={1.75}
                          />
                          <span className="truncate">
                            {isEn ? item.shortTitleEn : item.shortTitleVi}
                          </span>
                          {isActive && (
                            <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-[#e5b84b]" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>

            {/* Compact Launch Card in Sidebar */}
            <div
              onMouseMove={handleSpotlightPointerMove}
              className="gld-spotlight-card rounded-xl border border-[#e5b84b]/30 bg-[#0b111e] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#e5b84b]">
                <Swords className="h-4 w-4 shrink-0" />
                <span>{isEn ? 'Ready for Battle?' : 'Sẵn Sàng Ra Khơi?'}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#b7b1a4]">
                {isEn
                  ? 'Practice combos in the Training Lab or launch directly into 60 FPS Online Ranked.'
                  : 'Luyện chuỗi combo tại Phòng Tập hoặc bước ngay vào Đấu Hạng Online 60 FPS.'}
              </p>
              <button
                type="button"
                onClick={() => onEnterGame()}
                className="gld-cta-gold w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs font-extrabold uppercase tracking-wide cursor-pointer"
              >
                <Swords className="h-3.5 w-3.5 shrink-0" />
                <span>{isEn ? 'Enter Arena Now' : 'Vào Đấu Trường Ngay'}</span>
              </button>
            </div>
          </aside>

          {/* RIGHT CONTENT CANVAS */}
          <main className="lg:col-span-9 min-w-0">
            <article
              key={activeSection}
              className="gld-docs-panel-enter rounded-2xl border border-[#e5b84b]/25 bg-[#090f1c] overflow-hidden"
            >
              {/* Editorial Article Banner */}
              <div className="relative border-b border-[#e5b84b]/25 bg-gradient-to-br from-[#10192d] via-[#0b111e] to-[#070b14] px-5 py-7 sm:px-8 sm:py-9">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#e5b84b]/45 bg-[#1b1609] px-2.5 py-1 text-[#e5b84b]">
                    <ActiveIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>
                      {activeMeta.group === 'guide'
                        ? isEn
                          ? 'Player Guide'
                          : 'Hướng Dẫn Tân Thủ'
                        : isEn
                          ? 'Official Legal & Policy'
                          : 'Chính Sách & Pháp Lý'}
                    </span>
                  </span>
                  <span className="gld-font-telemetry rounded border border-[#e5b84b]/20 bg-[#0b111e] px-2.5 py-1 text-[#b7b1a4]">
                    {isEn ? 'Last Updated: December 2026' : 'Cập Nhật: Tháng 12, 2026'}
                  </span>
                  <span className="gld-font-telemetry rounded border border-[#e5b84b]/20 bg-[#0b111e] px-2.5 py-1 text-[#8a8477]">
                    {isEn ? activeMeta.readTimeEn : activeMeta.readTimeVi}
                  </span>
                  <span className="gld-kbd-key ml-auto hidden sm:inline-block text-[11px] text-[#8a8477]">
                    {activeMeta.path}
                  </span>
                </div>

                <h1 className="mt-4 gld-font-headline text-3xl sm:text-4xl lg:text-[42px] font-bold uppercase leading-[1.06] text-[#f8f5ee]">
                  {isEn ? activeMeta.titleEn : activeMeta.titleVi}
                </h1>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#b7b1a4] max-w-[74ch]">
                  {pcKeys(isEn ? activeMeta.subtitleEn : activeMeta.subtitleVi, isEn)}
                </p>
              </div>

              <div aria-hidden="true" className="gld-aurora-divider">
                <div className="gld-aurora-divider-track">
                  <div className="gld-aurora-divider-glow" />
                  <div className="gld-aurora-divider-sweep" />
                </div>
                <span className="gld-aurora-divider-gem" />
              </div>

              {/* Document Body */}
              <div className="px-5 py-7 sm:px-8 sm:py-9">{renderActiveContent()}</div>

              {/* Previous / Next Section Footer Navigation */}
              <div className="border-t border-[#e5b84b]/20 bg-[#070b14] px-5 py-6 sm:px-8">
                <div className="grid gap-3 sm:grid-cols-2">
                  {prevItem ? (
                    <button
                      type="button"
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => selectSection(prevItem.id)}
                      className="gld-docs-card gld-docs-card-interactive gld-spotlight-card flex items-center gap-3 rounded-xl p-4 text-left cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5 shrink-0 text-[#e5b84b]" />
                      <div className="min-w-0">
                        <div className="gld-font-telemetry text-[10.5px] font-bold uppercase tracking-wider text-[#8a8477]">
                          {isEn ? 'Previous Section' : 'Mục Trước'}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-bold text-[#f8f5ee]">
                          {isEn ? prevItem.shortTitleEn : prevItem.shortTitleVi}
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextItem ? (
                    <button
                      type="button"
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => selectSection(nextItem.id)}
                      className="gld-docs-card gld-docs-card-interactive gld-spotlight-card flex items-center justify-end gap-3 rounded-xl p-4 text-right cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="gld-font-telemetry text-[10.5px] font-bold uppercase tracking-wider text-[#8a8477]">
                          {isEn ? 'Next Section' : 'Mục Tiếp Theo'}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-bold text-[#f8f5ee]">
                          {isEn ? nextItem.shortTitleEn : nextItem.shortTitleVi}
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-[#e5b84b]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onMouseMove={handleSpotlightPointerMove}
                      onClick={() => selectSection('guide')}
                      className="gld-docs-card gld-docs-card-interactive gld-spotlight-card flex items-center justify-end gap-3 rounded-xl p-4 text-right cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="gld-font-telemetry text-[10.5px] font-bold uppercase tracking-wider text-[#8a8477]">
                          {isEn ? 'Back to Start' : 'Quay Lại Mở Đầu'}
                        </div>
                        <div className="mt-0.5 truncate text-sm font-bold text-[#f8f5ee]">
                          {isEn ? 'Combat & Awakening Guide' : 'Hướng Dẫn Chiến Đấu & Thức Tỉnh'}
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 shrink-0 text-[#e5b84b]" />
                    </button>
                  )}
                </div>

                {/* Compact Bottom Studio Footer Bar */}
                <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-[#e5b84b]/15 pt-5 text-xs text-[#8a8477] sm:flex-row">
                  <span>
                    © {new Date().getFullYear()} GRAND BATTLE GROUNDS ·{' '}
                    {isEn ? 'Official Player Codex & Policies' : 'Cẩm Nang & Chính Sách Chính Thức'}
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={onBackToLanding}
                      className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors cursor-pointer"
                    >
                      {isEn ? 'Home' : 'Trang Chủ'}
                    </button>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] transition-colors"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </div>
                </div>
              </div>
            </article>
          </main>
        </div>
      </div>
      </div>

      {/* Full-Page 60 FPS Grand Line Atmospheric Particle Canvas */}
      <GrandLineAtmosphereCanvas />
    </div>
    </DocsEnglish.Provider>
  );
};

export default LandingDocsPortal;
