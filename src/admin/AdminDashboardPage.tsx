import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Ban,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Sparkles,
  Swords,
  Trash2,
  TrendingUp,
  Unlock,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CoinMark } from '../components/CurrencyVisuals';
import {
  DEFAULT_STARTER_SHIP_ID,
  SHIPS_CATALOG,
  isValidShipId,
  type ShipId,
} from '../../shared/shipsCatalog';
import { MAX_VIP_LEVEL, VIP_TIERS_CATALOG } from '../../shared/economyCatalog';
import {
  AdminApiError,
  approveAdminOrder,
  clearAdminToken,
  DEFAULT_ADMIN_EMAIL,
  deleteAdminGiftcode,
  deleteAdminPromo,
  deleteAdminUser,
  fetchAdminOverview,
  fetchAdminUsers,
  FIGHTER_GRANT_OPTIONS,
  fetchAdminFeedback,
  getAdminToken,
  grantAdminUserRewards,
  isLocalOrDemoHost,
  loginAdmin,
  MAX_SHIP_UPGRADE_LEVEL,
  OFFICIAL_MARKETING_DOMAINS,
  PET_GRANT_OPTIONS,
  purgeNonRealAdminUsers,
  resolveFighterLabel,
  resolvePetLabel,
  SHIP_GRANT_OPTIONS,
  SKIN_GRANT_OPTIONS,
  TOTAL_FIGHTERS_COUNT,
  TOTAL_PETS_COUNT,
  TOTAL_SHIPS_COUNT,
  TOTAL_SKINS_COUNT,
  upsertAdminGiftcode,
  upsertAdminPromo,
  VIETQR_BANK_LABEL,
  type AdminFeedbackItem,
  type AdminGiftcodeInput,
  type AdminGrantPayload,
  type AdminOverviewData,
  type AdminPromoCampaign,
  type AdminPromoInput,
  type AdminPurgeNonRealResponse,
  type AdminUserRow,
  type DailyTrafficBucket,
  type HourlyTrafficBucket,
  type PromoCtaTab,
} from './adminClient';
import { FeedbackPanel } from './FeedbackPanel';

export interface AdminDashboardPageProps {
  onExitToLanding: () => void;
  onExitToGame: () => void;
}

type AdminTabId = 'overview' | 'marketing' | 'promos' | 'orders' | 'crm' | 'feedback';
type OrderFilterMode = 'ALL' | 'PENDING' | 'PAID';
type AccountFilterMode = 'ALL' | 'REAL_PLAYERS' | 'GOOGLE' | 'VIP';
type AccountSortMode = 'recent' | 'bounty' | 'diamonds' | 'level';
type HeroTierFilter = 'ALL' | 'SSS+' | 'SSS' | 'SS' | 'S' | 'A_C' | 'LOCKED';

interface ActionNotice {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

const MARKETING_CHANNELS: ReadonlyArray<{
  id: string;
  label: string;
  defaultMedium: string;
}> = [
  { id: 'tiktok', label: 'TikTok Short / Livestream', defaultMedium: 'short_video' },
  { id: 'facebook_ads', label: 'Facebook Ads', defaultMedium: 'paid_social' },
  { id: 'youtube_kol', label: 'YouTube KOL / Creator', defaultMedium: 'kol_video' },
  { id: 'discord', label: 'Discord Cộng Đồng', defaultMedium: 'community' },
  { id: 'zalo', label: 'Zalo Nhóm Hải Tặc', defaultMedium: 'chat_group' },
];

const PROMO_CTA_OPTIONS: ReadonlyArray<{ value: PromoCtaTab; label: string }> = [
  { value: 'TOPUP', label: 'TOPUP — Mở Trạm Nạp Kim Cương' },
  { value: 'EVENTS', label: 'EVENTS — Mở Trung Tâm Sự Kiện' },
  { value: 'SHOP_VIP', label: 'SHOP_VIP — Mở Cửa Hàng & Đặc Quyền VIP' },
  { value: 'CREW_INVITE', label: 'CREW_INVITE — Mở Sự Kiện Mời Đồng Đội' },
];

// ==================== FORMATTING & CHART SCALE HELPERS ====================

const INT_FMT = new Intl.NumberFormat('vi-VN');
const USD_FMT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function fmtInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return INT_FMT.format(Math.round(value));
}

function fmtVnd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${INT_FMT.format(Math.round(value))} ₫`;
}

function fmtUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `$${USD_FMT.format(value)}`;
}

function fmtPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1)}%`;
}

function fmtUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const days = Math.floor(s / 86_400);
  const hours = Math.floor((s % 86_400) / 3_600);
  const mins = Math.floor((s % 3_600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  return `${mins}m ${secs}s`;
}

function fmtClockTime(tsMs: number): string {
  if (!tsMs) return '—';
  const d = new Date(tsMs);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('vi-VN', { hour12: false });
}

function fmtShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${mi}`;
}

function computeNiceIntegerScale(maxVal: number, intervals = 4): {
  topTick: number;
  ticks: number[];
} {
  const safeMax = Math.max(0, Math.ceil(maxVal));
  if (safeMax <= intervals) {
    return {
      topTick: intervals,
      ticks: Array.from({ length: intervals + 1 }, (_, i) => i),
    };
  }
  const rawStep = safeMax / intervals;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;
  let niceMult = 10;
  if (residual <= 1) niceMult = 1;
  else if (residual <= 2) niceMult = 2;
  else if (residual <= 2.5) niceMult = 2.5;
  else if (residual <= 5) niceMult = 5;

  const step = Math.max(1, Math.ceil(niceMult * magnitude));
  const topTick = step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => i * step);
  return { topTick, ticks };
}

function defaultFutureIsoDate(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return d.toISOString().slice(0, 16);
}

// ==================== PRODUCT MARK (GRAND LINE COMPASS CREST) ====================

function GrandLineConsoleCrest() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="14" cy="14" r="12" stroke="#f59e0b" strokeWidth="1.75" />
      <circle cx="14" cy="14" r="7.5" stroke="#334155" strokeWidth="1.2" />
      <path d="M14 2.5V6.5M14 21.5V25.5M2.5 14H6.5M21.5 14H25.5" stroke="#f59e0b" strokeWidth="1.5" />
      <polygon points="14,7.5 16.4,14 14,20.5 11.6,14" fill="#f59e0b" />
      <circle cx="14" cy="14" r="2" fill="#090d16" />
    </svg>
  );
}

// ==================== CUSTOM PURE SVG 24-HOUR BAR CHART ====================

function HourlyTrafficSvgChart({
  series,
  metric,
  onMetricChange,
}: {
  series: HourlyTrafficBucket[];
  metric: 'views' | 'uniqueVisitors';
  onMetricChange: (m: 'views' | 'uniqueVisitors') => void;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const buckets = series.length > 0 ? series : [];
  const values = buckets.map((b) => (metric === 'views' ? b.views : b.uniqueVisitors));
  const maxVal = values.reduce((acc, v) => (v > acc ? v : acc), 0);
  const totalPv24h = buckets.reduce((acc, b) => acc + b.views, 0);
  const totalUv24h = buckets.reduce((acc, b) => acc + b.uniqueVisitors, 0);
  const { topTick, ticks } = computeNiceIntegerScale(maxVal, 4);

  const svgW = 560;
  const svgH = 196;
  const padLeft = 44;
  const padRight = 10;
  const padTop = 12;
  const padBottom = 26;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const count = Math.max(1, buckets.length);
  const slotW = plotW / count;
  const barW = Math.max(4, Math.min(16, slotW * 0.66));

  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;
  const xLabelStep = Math.max(1, Math.floor(count / 6));

  return (
    <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#f8fafc] leading-snug">
            Lưu lượng truy cập 24 giờ qua
          </h2>
          <p className="text-[12px] text-[#94a3b8] tabular-nums mt-0.5">
            {activeBucket
              ? `Khung ${activeBucket.hourLabel}: ${fmtInt(activeBucket.views)} lượt xem · ${fmtInt(activeBucket.uniqueVisitors)} khách duy nhất`
              : `Tổng 24h: ${fmtInt(totalPv24h)} PV · ${fmtInt(totalUv24h)} UV`}
          </p>
        </div>
        <div className="inline-flex rounded-md border border-[#334155] bg-[#090d16] p-0.5 text-[12px]">
          <button
            type="button"
            onClick={() => onMetricChange('views')}
            className={`px-2.5 py-1 rounded transition-colors ${
              metric === 'views'
                ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Lượt xem (PV)
          </button>
          <button
            type="button"
            onClick={() => onMetricChange('uniqueVisitors')}
            className={`px-2.5 py-1 rounded transition-colors ${
              metric === 'uniqueVisitors'
                ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Khách (UV)
          </button>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-[196px] block select-none"
          role="img"
          aria-label="Biểu đồ lưu lượng 24 giờ qua"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* 4 horizontal gridlines + baseline */}
          {ticks.map((tickVal, idx) => {
            const ratio = tickVal / topTick;
            const y = padTop + plotH * (1 - ratio);
            const isBaseline = idx === 0;
            return (
              <g key={tickVal}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgW - padRight}
                  y2={y}
                  stroke={isBaseline ? '#334155' : '#1e293b'}
                  strokeWidth="1"
                  strokeDasharray={isBaseline ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="11"
                  className="font-mono-num"
                >
                  {fmtInt(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {buckets.map((b, idx) => {
            const val = metric === 'views' ? b.views : b.uniqueVisitors;
            const barH = val > 0 ? Math.max(2, (val / topTick) * plotH) : 0;
            const cx = padLeft + idx * slotW + slotW / 2;
            const x = cx - barW / 2;
            const y = padTop + plotH - barH;
            const isHovered = hoverIdx === idx;
            const showLabel = idx % xLabelStep === 0 || idx === count - 1;

            return (
              <g key={`${b.hourLabel}_${idx}`}>
                {isHovered && (
                  <rect
                    x={padLeft + idx * slotW}
                    y={padTop}
                    width={slotW}
                    height={plotH}
                    fill="#f8fafc"
                    fillOpacity="0.04"
                  />
                )}
                {barH > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    fill={isHovered ? '#fbbf24' : '#f59e0b'}
                  >
                    <title>
                      {`${b.hourLabel} — ${fmtInt(b.views)} PV · ${fmtInt(b.uniqueVisitors)} UV`}
                    </title>
                  </rect>
                )}
                {showLabel && (
                  <text
                    x={cx}
                    y={svgH - 7}
                    textAnchor="middle"
                    fill={isHovered ? '#f8fafc' : '#94a3b8'}
                    fontSize="11"
                    className="font-mono-num"
                  >
                    {b.hourLabel}
                  </text>
                )}
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

// ==================== CUSTOM PURE SVG 14-DAY VISITS & SIGNUPS CHART ====================

function DailySeries14dSvgChart({ series }: { series: DailyTrafficBucket[] }) {
  const [mode, setMode] = useState<'both' | 'visits' | 'signups'>('both');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const buckets = series.length > 0 ? series : [];
  const maxVal = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (mode !== 'signups' && b.visits > m) m = b.visits;
      if (mode !== 'visits' && b.signups > m) m = b.signups;
    }
    return m;
  }, [buckets, mode]);

  const totalVisits14d = buckets.reduce((acc, b) => acc + b.visits, 0);
  const totalSignups14d = buckets.reduce((acc, b) => acc + b.signups, 0);
  const { topTick, ticks } = computeNiceIntegerScale(maxVal, 4);

  const svgW = 560;
  const svgH = 196;
  const padLeft = 44;
  const padRight = 10;
  const padTop = 12;
  const padBottom = 26;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const count = Math.max(1, buckets.length);
  const slotW = plotW / count;
  const barW = Math.max(6, Math.min(20, slotW * 0.56));

  const signupLinePoints = buckets
    .map((b, idx) => {
      const cx = padLeft + idx * slotW + slotW / 2;
      const y = padTop + plotH - (b.signups / topTick) * plotH;
      return `${cx.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;
  const xStep = Math.max(1, Math.ceil(count / 7));

  return (
    <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-[15px] font-semibold text-[#f8fafc] leading-snug">
              Xu hướng 14 ngày: Truy cập & Đăng ký
            </h2>
            <div className="inline-flex items-center gap-3 text-[12px] text-[#94a3b8]">
              {mode !== 'signups' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 inline-block bg-[#f59e0b]" />
                  Truy cập
                </span>
              )}
              {mode !== 'visits' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 inline-block bg-[#10b981]" />
                  Đăng ký mới
                </span>
              )}
            </div>
          </div>
          <p className="text-[12px] text-[#94a3b8] tabular-nums mt-0.5">
            {activeBucket
              ? `Ngày ${activeBucket.shortLabel}: ${fmtInt(activeBucket.visits)} lượt vào · ${fmtInt(activeBucket.signups)} đăng ký mới`
              : `Tổng 14 ngày: ${fmtInt(totalVisits14d)} lượt vào · ${fmtInt(totalSignups14d)} tài khoản mới`}
          </p>
        </div>

        <div className="inline-flex rounded-md border border-[#334155] bg-[#090d16] p-0.5 text-[12px]">
          <button
            type="button"
            onClick={() => setMode('both')}
            className={`px-2 py-1 rounded transition-colors ${
              mode === 'both'
                ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Kết hợp
          </button>
          <button
            type="button"
            onClick={() => setMode('visits')}
            className={`px-2 py-1 rounded transition-colors ${
              mode === 'visits'
                ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Truy cập
          </button>
          <button
            type="button"
            onClick={() => setMode('signups')}
            className={`px-2 py-1 rounded transition-colors ${
              mode === 'signups'
                ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                : 'text-[#94a3b8] hover:text-[#f8fafc]'
            }`}
          >
            Đăng ký
          </button>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-[196px] block select-none"
          role="img"
          aria-label="Biểu đồ 14 ngày truy cập và đăng ký"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {ticks.map((tickVal, idx) => {
            const ratio = tickVal / topTick;
            const y = padTop + plotH * (1 - ratio);
            const isBaseline = idx === 0;
            return (
              <g key={tickVal}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgW - padRight}
                  y2={y}
                  stroke={isBaseline ? '#334155' : '#1e293b'}
                  strokeWidth="1"
                  strokeDasharray={isBaseline ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="11"
                  className="font-mono-num"
                >
                  {fmtInt(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Visits Bars */}
          {mode !== 'signups' &&
            buckets.map((b, idx) => {
              const barH = b.visits > 0 ? Math.max(2, (b.visits / topTick) * plotH) : 0;
              const cx = padLeft + idx * slotW + slotW / 2;
              const x = cx - barW / 2;
              const y = padTop + plotH - barH;
              const isHovered = hoverIdx === idx;
              return (
                barH > 0 && (
                  <rect
                    key={`bar_${b.dateKey}_${idx}`}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    fill={isHovered ? '#fbbf24' : '#f59e0b'}
                    fillOpacity={mode === 'both' ? 0.85 : 1}
                  >
                    <title>
                      {`${b.shortLabel}: ${fmtInt(b.visits)} lượt vào · ${fmtInt(b.signups)} đăng ký`}
                    </title>
                  </rect>
                )
              );
            })}

          {/* Signups Straight-Segment Line */}
          {mode !== 'visits' && buckets.length > 1 && (
            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth="2"
              points={signupLinePoints}
            />
          )}

          {/* Hover Dot + X Axis Labels + Hit Columns */}
          {buckets.map((b, idx) => {
            const cx = padLeft + idx * slotW + slotW / 2;
            const signupY = padTop + plotH - (b.signups / topTick) * plotH;
            const isHovered = hoverIdx === idx;
            const showLabel = idx % xStep === 0 || idx === count - 1;
            return (
              <g key={`slot_${b.dateKey}_${idx}`}>
                {isHovered && (
                  <rect
                    x={padLeft + idx * slotW}
                    y={padTop}
                    width={slotW}
                    height={plotH}
                    fill="#f8fafc"
                    fillOpacity="0.04"
                  />
                )}
                {mode !== 'visits' && isHovered && (
                  <circle cx={cx} cy={signupY} r="4" fill="#10b981" stroke="#090d16" strokeWidth="1.5" />
                )}
                {showLabel && (
                  <text
                    x={cx}
                    y={svgH - 7}
                    textAnchor="middle"
                    fill={isHovered ? '#f8fafc' : '#94a3b8'}
                    fontSize="11"
                    className="font-mono-num"
                  >
                    {b.shortLabel}
                  </text>
                )}
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

// ==================== MAIN ADMIN CONSOLE COMPONENT ====================

export function AdminDashboardPage({
  onExitToLanding,
  onExitToGame,
}: AdminDashboardPageProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => Boolean(getAdminToken()));
  const [emailInput, setEmailInput] = useState<string>(DEFAULT_ADMIN_EMAIL);
  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [loginBusy, setLoginBusy] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [autoRefresh10s, setAutoRefresh10s] = useState<boolean>(true);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState<boolean>(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [hourlyMetric, setHourlyMetric] = useState<'views' | 'uniqueVisitors'>('views');

  // CRM Players state
  const [userSearchInput, setUserSearchInput] = useState<string>('');
  const [accountFilter, setAccountFilter] = useState<AccountFilterMode>('ALL');
  const [accountSort, setAccountSort] = useState<AccountSortMode>('recent');
  const [usersList, setUsersList] = useState<AdminUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [purgingNonReal, setPurgingNonReal] = useState<boolean>(false);
  const [lastPurgeReport, setLastPurgeReport] = useState<AdminPurgeNonRealResponse | null>(null);
  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);
  const [deletingUserUid, setDeletingUserUid] = useState<string | null>(null);

  //UTM Campaign Builder state
  const [utmDomain, setUtmDomain] = useState<string>(OFFICIAL_MARKETING_DOMAINS[0]);
  const [utmChannel, setUtmChannel] = useState<string>('tiktok');
  const [utmMedium, setUtmMedium] = useState<string>('short_video');
  const [utmCampaignSlug, setUtmCampaignSlug] = useState<string>('gear5_open_beta');
  const [utmContentTag, setUtmContentTag] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Promo Campaigns Form state
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [promoForm, setPromoForm] = useState<AdminPromoInput>({
    title: 'Tuần Lễ Thức Tỉnh Gear 5 · Tặng Thêm +50% Kim Cương',
    subtitle: 'Nạp bất kỳ gói VietQR hoặc PayPal nhận thêm 50% Kim Cương và mở khóa Luffy Hậu Timeskip.',
    badgeText: 'HOT · +50% KC',
    bonusDiamondsPct: 50,
    discountPct: 0,
    active: true,
    ctaTab: 'TOPUP',
    endsAt: defaultFutureIsoDate(7),
  });
  const [promoBusyKey, setPromoBusyKey] = useState<string | null>(null);
  const [confirmDeletePromoId, setConfirmDeletePromoId] = useState<string | null>(null);

  // Giftcode Generator Form state
  const [giftForm, setGiftForm] = useState<AdminGiftcodeInput>({
    code: 'GRANDLINE2026',
    gold: 15000,
    diamonds: 300,
    sHeroTickets: 1,
    fighterId: '',
    petId: '',
    maxUses: 500,
    active: true,
    note: 'Chiến dịch KOL TikTok & Cộng đồng Discord',
  });
  const [giftBusyKey, setGiftBusyKey] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  // Orders Filter & Approval state
  const [orderFilter, setOrderFilter] = useState<OrderFilterMode>('ALL');
  const [orderSearch, setOrderSearch] = useState<string>('');
  const [approvingOrderId, setApprovingOrderId] = useState<string | null>(null);

  // Per-Account Inspector & God-Mode Manager Drawer state
  const [grantModalOpen, setGrantModalOpen] = useState<boolean>(false);
  const [grantSelectedUser, setGrantSelectedUser] = useState<AdminUserRow | null>(null);
  const [grantTargetInput, setGrantTargetInput] = useState<string>('');
  const [currencyMode, setCurrencyMode] = useState<'DELTA' | 'EXACT'>('DELTA');
  const [grantGold, setGrantGold] = useState<number>(0);
  const [grantDiamonds, setGrantDiamonds] = useState<number>(500);
  const [grantBountyVal, setGrantBountyVal] = useState<number>(0);
  const [grantRankedRpVal, setGrantRankedRpVal] = useState<number>(0);
  const [grantAccountLevel, setGrantAccountLevel] = useState<number>(0);
  const [grantVipDays, setGrantVipDays] = useState<number>(0);
  const [grantVipPoints, setGrantVipPoints] = useState<number>(0);
  const [grantSetVipLevel, setGrantSetVipLevel] = useState<string>('');
  const [grantSHeroTickets, setGrantSHeroTickets] = useState<number>(0);

  // Hero Grid & Cosmetics / Ships / Pets / Security state inside Account Drawer
  const [heroGridTierFilter, setHeroGridTierFilter] = useState<HeroTierFilter>('ALL');
  const [heroGridSearch, setHeroGridSearch] = useState<string>('');
  const [grantSkinId, setGrantSkinId] = useState<string>('');
  const [skinSearchQuery, setSkinSearchQuery] = useState<string>('');
  const [grantShipId, setGrantShipId] = useState<string>('');
  const [grantShipLevel, setGrantShipLevel] = useState<number>(10);
  const [grantPetId, setGrantPetId] = useState<string>('');
  const [renameUsernameInput, setRenameUsernameInput] = useState<string>('');
  const [resetPasswordInput, setResetPasswordInput] = useState<string>('');
  const [showResetPassword, setShowResetPassword] = useState<boolean>(false);
  const [grantSubmitting, setGrantSubmitting] = useState<boolean>(false);
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);
  const [drawerNotice, setDrawerNotice] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  // Action feedback notice
  const [notice, setNotice] = useState<ActionNotice | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const userSearchRef = useRef<string>('');
  userSearchRef.current = userSearchInput;

  const isLocalHost = useMemo(() => isLocalOrDemoHost(), []);

  const showNotice = useCallback((tone: 'success' | 'error', message: string) => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setNotice({ id: Date.now(), tone, message });
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 4500);
  }, []);

  const copyText = useCallback(
    async (text: string, key: string, labelForToast?: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 1800);
        if (labelForToast) {
          showNotice('success', labelForToast);
        }
      } catch {
        showNotice('error', 'Không thể truy cập bộ nhớ tạm trình duyệt.');
      }
    },
    [showNotice]
  );

  const handleAuthExpired = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && err.isUnauthorized) {
        clearAdminToken();
        setIsAuthenticated(false);
        setLoginError(err.message);
        return true;
      }
      return false;
    },
    []
  );

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setOverviewLoading(true);
      try {
        const data = await fetchAdminOverview();
        setOverview(data);
        setOverviewError(null);
      } catch (err) {
        if (handleAuthExpired(err)) return;
        setOverviewError(
          err instanceof Error ? err.message : 'Không thể tải dữ liệu tổng quan Live-Ops.'
        );
      } finally {
        if (!silent) setOverviewLoading(false);
      }
    },
    [handleAuthExpired]
  );

  const loadUsers = useCallback(
    async (queryStr: string, silent = false) => {
      if (!silent) setUsersLoading(true);
      try {
        const rows = await fetchAdminUsers(queryStr, 300);
        setUsersList(rows);
        setGrantSelectedUser((prev) => {
          if (!prev) return null;
          const updated = rows.find((r) => r.uid === prev.uid);
          return updated ?? prev;
        });
        setUsersError(null);
      } catch (err) {
        if (handleAuthExpired(err)) return;
        setUsersError(
          err instanceof Error ? err.message : 'Không thể tải danh sách Thuyền Trưởng.'
        );
      } finally {
        if (!silent) setUsersLoading(false);
      }
    },
    [handleAuthExpired]
  );

  // Initial load on auth
  useEffect(() => {
    if (!isAuthenticated) return;
    void loadOverview(false);
    void loadUsers('', false);
  }, [isAuthenticated, loadOverview, loadUsers]);

  // Debounced user search when typing in CRM search box
  useEffect(() => {
    if (!isAuthenticated) return;
    const handle = window.setTimeout(() => {
      void loadUsers(userSearchInput, true);
    }, 240);
    return () => window.clearTimeout(handle);
  }, [isAuthenticated, userSearchInput, loadUsers]);

  // 10s Auto-Refresh polling
  useEffect(() => {
    if (!isAuthenticated || !autoRefresh10s) return;
    const timer = window.setInterval(() => {
      void loadOverview(true);
      if (activeTab === 'crm' || activeTab === 'marketing') {
        void loadUsers(userSearchRef.current, true);
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, autoRefresh10s, activeTab, loadOverview, loadUsers]);

  const [feedback, setFeedback] = useState<AdminFeedbackItem[] | null>(null);
  const loadFeedback = useCallback(async () => {
    try {
      setFeedback(await fetchAdminFeedback());
    } catch (err) {
      setFeedback((old) => old ?? []);
      showNotice('error', err instanceof Error ? err.message : 'Chưa tải được góp ý.');
    }
  }, [showNotice]);
  useEffect(() => {
    if (isAuthenticated) void loadFeedback();
  }, [isAuthenticated, loadFeedback]);
  const newFeedback = feedback?.filter((f) => f.status === 'new').length ?? 0;

  const handleManualRefresh = useCallback(() => {
    void loadFeedback();
    void loadOverview(false);
    void loadUsers(userSearchInput, false);
  }, [loadFeedback, loadOverview, loadUsers, userSearchInput]);

  // ==================== AUTH HANDLERS ====================

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) {
      setLoginError('Vui lòng nhập Mật Khẩu Quản Trị.');
      return;
    }
    setLoginBusy(true);
    setLoginError(null);
    try {
      await loginAdmin({
        email: emailInput.trim() || undefined,
        password: passcodeInput,
      });
      setPasscodeInput('');
      setIsAuthenticated(true);
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : 'Đăng nhập quản trị thất bại.'
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setIsAuthenticated(false);
    setOverview(null);
    setPasscodeInput('');
  };

  // ==================== MARKETING & UTM COMPUTATIONS ====================

  const generatedUtmUrl = useMemo(() => {
    const base = utmDomain.replace(/\/+$/, '');
    const cleanSlug =
      utmCampaignSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'grandline_campaign';
    const params = new URLSearchParams();
    params.set('utm_source', utmChannel);
    if (utmMedium.trim()) params.set('utm_medium', utmMedium.trim());
    params.set('utm_campaign', cleanSlug);
    if (utmContentTag.trim()) params.set('utm_content', utmContentTag.trim());
    return `${base}/?${params.toString()}`;
  }, [utmDomain, utmChannel, utmMedium, utmCampaignSlug, utmContentTag]);

  // Merge viralInviters from overview with fallback from usersList so Crew Inviters table is always populated
  const effectiveViralInviters = useMemo(() => {
    if (overview && overview.viralInviters.length > 0) {
      return overview.viralInviters.slice(0, 12);
    }
    return [...usersList]
      .filter((u) => u.qualifiedInviteesCount > 0 || u.sHeroTickets > 0 || !u.isGuest)
      .sort(
        (a, b) =>
          b.qualifiedInviteesCount - a.qualifiedInviteesCount ||
          b.sHeroTickets - a.sHeroTickets ||
          b.bountyElo - a.bountyElo
      )
      .slice(0, 10)
      .map((u) => ({
        uid: u.uid,
        username: u.username,
        referralCode: u.referralCode,
        qualifiedInviteesCount: u.qualifiedInviteesCount,
        sHeroTickets: u.sHeroTickets,
        bountyElo: u.bountyElo,
      }));
  }, [overview, usersList]);

  // ==================== LIVE-OPS PROMO & GIFTCODE HANDLERS ====================

  const handleTogglePromoActive = async (promo: AdminPromoCampaign) => {
    setPromoBusyKey(promo.id);
    try {
      await upsertAdminPromo({
        id: promo.id,
        title: promo.title,
        subtitle: promo.subtitle,
        badgeText: promo.badgeText,
        bonusDiamondsPct: promo.bonusDiamondsPct,
        discountPct: promo.discountPct,
        active: !promo.active,
        ctaTab: promo.ctaTab,
        endsAt: promo.endsAt,
      });
      await loadOverview(true);
      showNotice(
        'success',
        `Đã chuyển chiến dịch "${promo.title}" sang trạng thái ${!promo.active ? 'Đang Bật' : 'Tạm Dừng'}.`
      );
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Không thể cập nhật chiến dịch.');
      }
    } finally {
      setPromoBusyKey(null);
    }
  };

  const handleLoadPromoIntoEditor = (promo: AdminPromoCampaign) => {
    setEditingPromoId(promo.id);
    setPromoForm({
      id: promo.id,
      title: promo.title,
      subtitle: promo.subtitle,
      badgeText: promo.badgeText,
      bonusDiamondsPct: promo.bonusDiamondsPct,
      discountPct: promo.discountPct,
      active: promo.active,
      ctaTab: promo.ctaTab,
      endsAt: promo.endsAt ? promo.endsAt.slice(0, 16) : defaultFutureIsoDate(7),
    });
  };

  const handleResetPromoForm = () => {
    setEditingPromoId(null);
    setPromoForm({
      title: '',
      subtitle: '',
      badgeText: 'HOT',
      bonusDiamondsPct: 30,
      discountPct: 0,
      active: true,
      ctaTab: 'TOPUP',
      endsAt: defaultFutureIsoDate(7),
    });
  };

  const handleSavePromoForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoForm.title.trim()) {
      showNotice('error', 'Vui lòng nhập tiêu đề chiến dịch ưu đãi.');
      return;
    }
    setPromoBusyKey('form_submit');
    try {
      await upsertAdminPromo({
        ...promoForm,
        id: editingPromoId ?? undefined,
      });
      await loadOverview(true);
      showNotice(
        'success',
        editingPromoId
          ? `Đã cập nhật chiến dịch "${promoForm.title}".`
          : `Đã phát hành chiến dịch ưu đãi "${promoForm.title}".`
      );
      handleResetPromoForm();
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Lưu chiến dịch thất bại.');
      }
    } finally {
      setPromoBusyKey(null);
    }
  };

  const handleDeletePromo = async (id: string) => {
    setPromoBusyKey(id);
    try {
      await deleteAdminPromo(id);
      setConfirmDeletePromoId(null);
      if (editingPromoId === id) handleResetPromoForm();
      await loadOverview(true);
      showNotice('success', 'Đã xóa chiến dịch ưu đãi.');
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Không thể xóa chiến dịch.');
      }
    } finally {
      setPromoBusyKey(null);
    }
  };

  const handleGenerateRandomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 5; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    setGiftForm((prev) => ({ ...prev, code: `GLD${suffix}` }));
  };

  const handleSaveGiftcode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = giftForm.code.trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 3) {
      showNotice('error', 'Mã Giftcode cần tối thiểu 3 ký tự.');
      return;
    }
    setGiftBusyKey('form_submit');
    try {
      await upsertAdminGiftcode({ ...giftForm, code: clean });
      await loadOverview(true);
      showNotice('success', `Đã lưu mã Giftcode ${clean} (tối đa ${fmtInt(giftForm.maxUses)} lượt).`);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Không thể lưu mã Giftcode.');
      }
    } finally {
      setGiftBusyKey(null);
    }
  };

  const handleDeleteGiftcode = async (code: string) => {
    setGiftBusyKey(code);
    try {
      await deleteAdminGiftcode(code);
      setConfirmDeleteCode(null);
      await loadOverview(true);
      showNotice('success', `Đã xóa mã Giftcode ${code}.`);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Không thể xóa mã Giftcode.');
      }
    } finally {
      setGiftBusyKey(null);
    }
  };

  // ==================== ORDERS & DIRECT GRANT HANDLERS ====================

  const allOrders = overview?.recentOrders ?? [];
  const pendingOrdersCount = useMemo(
    () => allOrders.filter((o) => o.status === 'PENDING').length,
    [allOrders]
  );
  const paidOrdersCount = useMemo(
    () => allOrders.filter((o) => o.status === 'PAID').length,
    [allOrders]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return allOrders.filter((o) => {
      if (orderFilter === 'PENDING' && o.status !== 'PENDING') return false;
      if (orderFilter === 'PAID' && o.status !== 'PAID') return false;
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.username.toLowerCase().includes(q) ||
        o.uid.toLowerCase().includes(q) ||
        o.transferCode.toLowerCase().includes(q) ||
        o.packageName.toLowerCase().includes(q)
      );
    });
  }, [allOrders, orderFilter, orderSearch]);

  const handleApproveOrder = async (orderId: string, username: string) => {
    setApprovingOrderId(orderId);
    try {
      const res = await approveAdminOrder(orderId);
      await Promise.all([loadOverview(true), loadUsers(userSearchInput, true)]);
      const serverMsg =
        typeof res?.messageVi === 'string' && res.messageVi.trim()
          ? res.messageVi
          : `Đã duyệt đơn ${orderId} và phát Kim Cương + đặc quyền VIP / Nạp Đầu cho ${username}!`;
      showNotice('success', serverMsg);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice('error', err instanceof Error ? err.message : 'Không thể duyệt đơn nạp.');
      }
    } finally {
      setApprovingOrderId(null);
    }
  };

  // ==================== ACCOUNTS CRM FILTERING, SORTING & PER-ACCOUNT MUTATIONS ====================

  const crmStats = useMemo(() => {
    let realPlayers = 0;
    let googleUsers = 0;
    let emailUsers = 0;
    let admins = 0;
    let vips = 0;
    for (const u of usersList) {
      if (u.isAdmin) {
        admins += 1;
        continue;
      }
      realPlayers += 1;
      if (u.authType === 'GOOGLE') googleUsers += 1;
      else if (u.authType === 'EMAIL') emailUsers += 1;
      if (u.vipLevel > 0 || u.isVipActive) vips += 1;
    }
    return {
      total: usersList.length,
      realPlayers,
      googleUsers,
      emailUsers,
      admins,
      vips,
    };
  }, [usersList]);

  const filteredAndSortedUsers = useMemo(() => {
    const q = userSearchInput.trim().toLowerCase();
    const filtered = usersList.filter((u) => {
      if (accountFilter === 'REAL_PLAYERS' && u.isAdmin) return false;
      if (accountFilter === 'GOOGLE' && (u.isAdmin || u.authType !== 'GOOGLE')) return false;
      if (accountFilter === 'VIP' && (u.isAdmin || (u.vipLevel <= 0 && !u.isVipActive))) {
        return false;
      }
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        u.referralCode.toLowerCase().includes(q) ||
        u.authType.toLowerCase().includes(q) ||
        (u.isAdmin && 'admin'.includes(q))
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      // Real human players first, system [ADMIN] account cleanly separated below
      const adminDiff = Number(a.isAdmin) - Number(b.isAdmin);
      if (adminDiff !== 0) return adminDiff;

      if (accountSort === 'bounty') {
        return b.bountyElo - a.bountyElo || (b.updatedAt || '').localeCompare(a.updatedAt || '');
      }
      if (accountSort === 'diamonds') {
        return b.diamonds - a.diamonds || b.gold - a.gold;
      }
      if (accountSort === 'level') {
        return b.accountLevel - a.accountLevel || b.bountyElo - a.bountyElo;
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '') || b.bountyElo - a.bountyElo;
    });
    return sorted;
  }, [usersList, accountFilter, accountSort, userSearchInput]);

  const handlePurgeNonRealData = async () => {
    setPurgingNonReal(true);
    try {
      const report = await purgeNonRealAdminUsers();
      setLastPurgeReport(report);
      await Promise.all([loadOverview(true), loadUsers(userSearchInput, true)]);
      showNotice('success', report.messageVi);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        showNotice(
          'error',
          err instanceof Error ? err.message : 'Không thể dọn dữ liệu ảo / khách vãng lai.'
        );
      }
    } finally {
      setPurgingNonReal(false);
    }
  };

  const handleDeleteUserAccount = async (targetUser: AdminUserRow) => {
    if (targetUser.isAdmin) {
      const msg = 'Không thể xóa tài khoản Master Admin hệ thống (admin@grandline.com).';
      setDrawerNotice({ tone: 'error', message: msg });
      showNotice('error', msg);
      return;
    }
    setDeletingUserUid(targetUser.uid);
    try {
      const res = await deleteAdminUser(targetUser.uid);
      setConfirmDeleteUserUid(null);
      setUsersList((prev) => prev.filter((u) => u.uid !== targetUser.uid));
      if (grantSelectedUser?.uid === targetUser.uid) {
        setGrantModalOpen(false);
        setGrantSelectedUser(null);
      }
      await Promise.all([loadOverview(true), loadUsers(userSearchInput, true)]);
      showNotice('success', res.messageVi);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        const errMsg = err instanceof Error ? err.message : 'Không thể xóa tài khoản.';
        setDrawerNotice({ tone: 'error', message: errMsg });
        showNotice('error', errMsg);
      }
    } finally {
      setDeletingUserUid(null);
    }
  };

  const filteredHeroOptions = useMemo(() => {
    const q = heroGridSearch.trim().toLowerCase();
    const ownedSet = new Set(grantSelectedUser?.ownedFighters ?? []);
    return FIGHTER_GRANT_OPTIONS.filter((f) => {
      if (heroGridTierFilter === 'SSS+' && f.tier !== 'SSS+') return false;
      if (heroGridTierFilter === 'SSS' && f.tier !== 'SSS') return false;
      if (heroGridTierFilter === 'SS' && f.tier !== 'SS') return false;
      if (heroGridTierFilter === 'S' && f.tier !== 'S') return false;
      if (
        heroGridTierFilter === 'A_C' &&
        f.tier !== 'A' &&
        f.tier !== 'B' &&
        f.tier !== 'C'
      ) {
        return false;
      }
      if (heroGridTierFilter === 'LOCKED' && ownedSet.has(f.id)) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.epithet.toLowerCase().includes(q) ||
        f.tier.toLowerCase().includes(q)
      );
    });
  }, [heroGridTierFilter, heroGridSearch, grantSelectedUser]);

  const filteredSkinOptions = useMemo(() => {
    const q = skinSearchQuery.trim().toLowerCase();
    if (!q) return SKIN_GRANT_OPTIONS;
    return SKIN_GRANT_OPTIONS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.targetFighterName.toLowerCase().includes(q) ||
        s.rarity.toLowerCase().includes(q) ||
        s.arcLabel.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
    );
  }, [skinSearchQuery]);

  const openGrantModalForUser = (user: AdminUserRow | null) => {
    setGrantSelectedUser(user);
    setGrantTargetInput(user ? user.uid : '');
    setCurrencyMode('DELTA');
    setGrantGold(0);
    setGrantDiamonds(500);
    setGrantBountyVal(0);
    setGrantRankedRpVal(0);
    setGrantAccountLevel(0);
    setGrantVipDays(0);
    setGrantVipPoints(0);
    setGrantSetVipLevel('');
    setGrantSHeroTickets(0);
    setHeroGridTierFilter('ALL');
    setHeroGridSearch('');
    setGrantSkinId('');
    setSkinSearchQuery('');
    setGrantShipId('');
    setGrantShipLevel(10);
    setGrantPetId('');
    setRenameUsernameInput(user ? user.username : '');
    setResetPasswordInput('');
    setShowResetPassword(false);
    setConfirmDeleteUserUid(null);
    setDrawerNotice(null);
    setGrantModalOpen(true);
  };

  const executeAccountAction = async (
    partialPayload: Omit<AdminGrantPayload, 'target'>,
    actionKey: string
  ) => {
    const target = (grantSelectedUser?.uid || grantTargetInput).trim();
    if (!target) {
      const msg = 'Vui lòng nhập UID, Email, Tên Thuyền Trưởng hoặc Mã Mời tài khoản cần thao tác.';
      setDrawerNotice({ tone: 'error', message: msg });
      showNotice('error', msg);
      return;
    }

    setGrantSubmitting(true);
    setActiveActionKey(actionKey);
    try {
      const res = await grantAdminUserRewards({
        target,
        ...partialPayload,
      });

      if (res.user) {
        setGrantSelectedUser(res.user);
        setGrantTargetInput(res.user.uid);
        setRenameUsernameInput(res.user.username);
        setUsersList((prev) => {
          const exists = prev.some((u) => u.uid === res.user!.uid);
          if (!exists) return [res.user!, ...prev];
          return prev.map((u) => (u.uid === res.user!.uid ? res.user! : u));
        });
      } else {
        await loadUsers(userSearchInput, true);
      }

      void loadOverview(true);
      setDrawerNotice({ tone: 'success', message: res.appliedSummaryVi });
      showNotice('success', res.appliedSummaryVi);
    } catch (err) {
      if (!handleAuthExpired(err)) {
        const errMsg = err instanceof Error ? err.message : 'Thao tác quản lý tài khoản thất bại.';
        setDrawerNotice({ tone: 'error', message: errMsg });
        showNotice('error', errMsg);
      }
    } finally {
      setGrantSubmitting(false);
      setActiveActionKey(null);
    }
  };

  const handleCurrencyAndProgressionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Omit<AdminGrantPayload, 'target'> = {};

    if (currencyMode === 'EXACT') {
      payload.setDiamonds = Math.max(0, grantDiamonds);
      payload.setGold = Math.max(0, grantGold);
      if (grantBountyVal > 0) payload.setBountyElo = grantBountyVal;
      if (grantRankedRpVal > 0) payload.setRankedRp = grantRankedRpVal;
      if (grantSHeroTickets > 0) payload.setSHeroTickets = grantSHeroTickets;
    } else {
      if (grantDiamonds !== 0) payload.diamonds = grantDiamonds;
      if (grantGold !== 0) payload.gold = grantGold;
      if (grantBountyVal !== 0) payload.bountyDelta = grantBountyVal;
      if (grantRankedRpVal !== 0) payload.rankedRpDelta = grantRankedRpVal;
      if (grantSHeroTickets !== 0) payload.sHeroTickets = grantSHeroTickets;
    }

    if (grantAccountLevel >= 1 && grantAccountLevel <= 100) {
      payload.setAccountLevel = grantAccountLevel;
    }
    if (grantSetVipLevel !== '') {
      payload.setVipLevel = Math.max(0, Math.min(12, Number(grantSetVipLevel)));
    }
    if (grantVipDays > 0) {
      payload.vipDays = grantVipDays;
    }
    if (grantVipPoints > 0) {
      payload.vipPoints = grantVipPoints;
    }

    if (Object.keys(payload).length === 0) {
      const msg =
        'Vui lòng nhập ít nhất 1 giá trị điều chỉnh (Kim Cương, Vàng, Truy Nã, Cấp Độ 1–100, Cấp VIP 0–12 hoặc Ngày VIP).';
      setDrawerNotice({ tone: 'error', message: msg });
      return;
    }

    await executeAccountAction(payload, 'currency_form');
  };

  // ==================== LOGIN GATE VIEW ====================

  if (!isAuthenticated) {
    return (
      <div className="h-screen w-screen overflow-y-auto bg-[#090d16] text-[#f8fafc] select-text flex flex-col justify-between p-6">
        <div className="flex items-center justify-between max-w-[1200px] w-full mx-auto">
          <div className="flex items-center gap-2.5">
            <GrandLineConsoleCrest />
            <div>
              <div className="text-[14px] font-semibold text-[#f8fafc] leading-tight">
                Grand Line Duel 3D
              </div>
              <div className="text-[12px] text-[#94a3b8]">Trung Tâm Quản Trị Live-Ops</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitToLanding}
              className="h-8 px-3 rounded-md border border-[#334155] text-[13px] text-[#94a3b8] hover:text-[#f8fafc] hover:border-[#475569] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Trang Chủ</span>
            </button>
            <button
              type="button"
              onClick={onExitToGame}
              className="h-8 px-3 rounded-md border border-[#334155] text-[13px] text-[#f8fafc] hover:border-[#475569] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
              <span>Vào Sảnh 3D</span>
            </button>
          </div>
        </div>

        <main className="w-full max-w-[440px] mx-auto my-auto py-8">
          <div className="bg-[#0f1624] border border-[#1e293b] rounded-xl p-6 shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-[21px] font-semibold text-[#f8fafc] leading-snug">
                Đăng Nhập Quản Trị Viên Live-Ops
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#334155] bg-[#090d16] px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#f59e0b] shrink-0">
                <Lock className="w-3 h-3 shrink-0" />
                <span>/admin</span>
              </span>
            </div>
            <p className="text-[13px] text-[#94a3b8] mt-2 leading-relaxed">
              Sử dụng tài khoản Quản Trị Chính Thức (<code className="font-mono-num text-[#f59e0b] font-semibold">{DEFAULT_ADMIN_EMAIL}</code>) để theo dõi lưu lượng thời gian thực, phễu UTM, duyệt đơn VietQR / PayPal và cấp phát vật phẩm trực tiếp vào Sảnh 3D.
            </p>

            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label
                    htmlFor="admin-email-input"
                    className="block text-[13px] font-medium text-[#f8fafc]"
                  >
                    Email Quản Trị
                  </label>
                  {emailInput.trim().toLowerCase() !== DEFAULT_ADMIN_EMAIL && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailInput(DEFAULT_ADMIN_EMAIL);
                        setLoginError(null);
                      }}
                      className="text-[11px] font-medium text-[#f59e0b] hover:underline cursor-pointer"
                    >
                      Điền {DEFAULT_ADMIN_EMAIL}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-email-input"
                    data-testid="admin-email-input"
                    type="email"
                    inputMode="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@grandline.com"
                    autoComplete="username"
                    className="w-full h-10 pl-9 pr-3 rounded-md bg-[#090d16] border border-[#334155] text-[14px] text-[#f8fafc] font-mono-num placeholder:text-[#64748b] focus:outline-none focus:border-[#f59e0b]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-passcode-input"
                  className="block text-[13px] font-medium text-[#f8fafc] mb-2"
                >
                  Mật Khẩu Quản Trị
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-passcode-input"
                    data-testid="admin-password-input"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Nhập mật khẩu quản trị..."
                    autoFocus
                    autoComplete="current-password"
                    className="w-full h-10 pl-9 pr-10 rounded-md bg-[#090d16] border border-[#334155] text-[14px] text-[#f8fafc] font-mono-num placeholder:text-[#64748b] focus:outline-none focus:border-[#f59e0b]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#f8fafc] p-1 cursor-pointer"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Admin Account Hint + Optional Local Passcode Helper */}
              <div className="rounded-md bg-[#090d16] border border-[#1e293b] p-3 flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#94a3b8]">Tài khoản Master Admin mặc định:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInput(DEFAULT_ADMIN_EMAIL);
                      setLoginError(null);
                      document.getElementById('admin-passcode-input')?.focus();
                    }}
                    title="Nhấn để điền sẵn admin@grandline.com"
                    className="inline-flex items-center gap-1 rounded border border-[#334155] bg-[#0f1624] hover:border-[#f59e0b] px-2 py-0.5 font-mono-num text-[#f59e0b] font-semibold transition-colors cursor-pointer"
                  >
                    <span>{DEFAULT_ADMIN_EMAIL}</span>
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="rounded-md bg-[#2a1215] border border-[#4c1d24] px-3 py-2 text-[13px] text-[#f87171]">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full h-10 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-60 text-[#090d16] font-semibold text-[14px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{loginBusy ? 'Đang xác thực phiên...' : 'Đăng Nhập Trung Tâm Quản Trị'}</span>
              </button>
            </form>
          </div>
        </main>

        <footer className="text-center text-[12px] text-[#94a3b8]">
          Grand Line Duel 3D · Phiên quản trị bảo mật lưu trong sessionStorage (`gld_admin_token`)
        </footer>
      </div>
    );
  }

  // ==================== WORKSPACE METADATA & HEADLINE FINDINGS ====================

  const kpis = overview?.kpis;
  const health = overview?.serverHealth;
  const badgePendingCount = kpis?.pendingOrdersCount ?? pendingOrdersCount;

  const navItems: ReadonlyArray<{
    id: AdminTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }> = [
    { id: 'overview', label: 'Tổng Quan & Truy Cập', icon: Activity },
    { id: 'marketing', label: 'Marketing, Phễu & Mã Mời', icon: TrendingUp },
    { id: 'promos', label: 'Sự Kiện Ưu Đãi & Giftcode', icon: Megaphone },
    {
      id: 'orders',
      label: 'Đơn Nạp & Kinh Tế VIP',
      icon: CreditCard,
      badgeCount: badgePendingCount > 0 ? badgePendingCount : undefined,
    },
    {
      id: 'crm',
      label: 'Quản Lý Tài Khoản',
      icon: Users,
      badgeCount: crmStats.realPlayers > 0 ? crmStats.realPlayers : undefined,
    },
    { id: 'feedback', label: 'Góp Ý Người Chơi', icon: MessageSquare, badgeCount: newFeedback || undefined },
  ];

  const workspaceTitleMeta: Record<AdminTabId, { title: string; subtitle: string }> = {
    overview: {
      title: 'Tổng Quan & Truy Cập',
      subtitle: kpis
        ? `${fmtInt(kpis.ccu)} người chơi đang online · ${fmtInt(kpis.pvToday)} PV hôm nay trên 3 cổng tên miền chính thức · RAM ${health?.memoryMb ?? 0} MB.`
        : 'Đang đồng bộ số liệu truy cập, phòng đấu và sức tải máy chủ thời gian thực.',
    },
    marketing: {
      title: 'Marketing, Phễu Chuyển Đổi & Mã Mời',
      subtitle: overview
        ? `${fmtInt(overview.marketingSources.length)} nguồn chiến dịch được ghi nhận · Tỷ lệ hoàn tất thanh toán toàn phễu: ${fmtPct(overview.funnel[overview.funnel.length - 1]?.pctOfTotal ?? 0)}.`
        : 'Đo lường hiệu quả chuyển đổi 6 bước, phân bổ UTM và tạo liên kết chiến dịch chuẩn hóa.',
    },
    promos: {
      title: 'Sự Kiện Ưu Đãi & Giftcode Marketing',
      subtitle: overview
        ? `${fmtInt(overview.promos.filter((p) => p.active).length)}/${fmtInt(overview.promos.length)} chiến dịch ưu đãi đang bật · ${fmtInt(overview.giftcodes.length)} mã Giftcode đã cấu hình.`
        : 'Điều hành trực tiếp các gói khuyến mãi Kim Cương và mã quà tặng sự kiện.',
    },
    orders: {
      title: 'Đơn Nạp & Kinh Tế VIP',
      subtitle:
        badgePendingCount > 0
          ? `Có ${fmtInt(badgePendingCount)} đơn nạp đang chờ kiểm tra và duyệt phát quà · Tổng doanh thu đã duyệt: ${fmtVnd(kpis?.approvedRevenueVnd ?? 0)}.`
          : `Tất cả đơn báo chuyển khoản đã được xử lý · Doanh thu đã duyệt: ${fmtVnd(kpis?.approvedRevenueVnd ?? 0)} (${fmtUsd(kpis?.approvedRevenueUsd ?? 0)}).`,
    },
    crm: {
      title: '👥 Quản Lý Tài Khoản Người Dùng Thật (Real-User CRM)',
      subtitle: `${fmtInt(crmStats.realPlayers)} người dùng thật đã xác thực (${fmtInt(crmStats.googleUsers)} Google · ${fmtInt(crmStats.emailUsers)} Email${crmStats.admins > 0 ? ` · +${fmtInt(crmStats.admins)} TK Admin hệ thống` : ''}) · Đã chặn hoàn toàn NPC/Bot & Khách vãng lai chưa đăng ký.`,
    },
    feedback: {
      title: 'Góp Ý Người Chơi',
      subtitle: newFeedback ? `${fmtInt(newFeedback)} góp ý chưa duyệt. Bấm "Hiện lên web" thì góp ý có mặt trên trang chủ.` : 'Góp ý gửi từ trang chủ. Duyệt rồi mới hiện ra cho mọi người.',
    },
  };

  const currentMeta = workspaceTitleMeta[activeTab];

  // ==================== RENDER MAIN CONSOLE SHELL ====================

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#090d16] text-[#f8fafc] select-text flex flex-col lg:flex-row">
      {/* Mobile / Tablet Top Navigation Bar (< 1024px) */}
      <header className="lg:hidden h-12 px-4 border-b border-[#1e293b] bg-[#090d16] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Mở trình đơn quản trị"
            className="p-1.5 -ml-1.5 rounded-md text-[#94a3b8] hover:text-[#f8fafc]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <GrandLineConsoleCrest />
          <span className="text-[14px] font-semibold text-[#f8fafc] truncate">
            {currentMeta.title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {badgePendingCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className="px-2 py-0.5 rounded bg-[#291e09] border border-[#4d3811] text-[11px] font-medium text-[#fbbf24] tabular-nums"
            >
              {badgePendingCount} đơn chờ
            </button>
          )}
          <button
            type="button"
            onClick={handleManualRefresh}
            className="h-8 px-2.5 rounded border border-[#334155] text-[12px] text-[#f8fafc] inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Left Navigation Rail (Desktop Fixed + Mobile Drawer) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[248px] bg-[#090d16] border-r border-[#1e293b] flex flex-col justify-between transition-transform lg:static lg:translate-x-0 shrink-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4">
          {/* Product Mark & Scope */}
          <div className="flex items-center justify-between pb-4 border-b border-[#1e293b]">
            <div className="flex items-center gap-2.5 min-w-0">
              <GrandLineConsoleCrest />
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#f8fafc] truncate">
                  Grand Line Duel 3D
                </div>
                <div className="text-[12px] text-[#94a3b8] truncate">
                  Live-Ops Console · /admin
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-[#94a3b8] hover:text-[#f8fafc]"
              aria-label="Đóng trình đơn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Workspace Nav Links */}
          <nav className="mt-4 space-y-1" aria-label="Điều hướng khu vực quản trị">
            <div className="px-2.5 pb-1.5 text-[12px] text-[#94a3b8]">Không gian vận hành</div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full min-h-[38px] px-2.5 py-2 rounded-md text-left text-[13px] flex items-center justify-between gap-2 transition-colors ${
                    isActive
                      ? 'bg-[#162032] text-[#f8fafc] font-medium'
                      : 'text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#0f1624]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#f59e0b]' : 'text-[#94a3b8]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badgeCount !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-[#291e09] border border-[#4d3811] text-[11px] font-medium text-[#fbbf24] tabular-nums shrink-0">
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Telemetry & Exit Controls */}
        <div className="p-4 border-t border-[#1e293b] space-y-3">
          <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-3 py-2.5 text-[12px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[#f8fafc] font-medium">
                <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                Máy chủ 60 FPS
              </span>
              <span className="font-mono-num text-[#94a3b8]">
                {fmtInt(kpis?.ccu ?? 0)}/{fmtInt(health?.maxCapacityCcu ?? 1500)} CCU
              </span>
            </div>
            <div className="flex items-center justify-between text-[#94a3b8] font-mono-num">
              <span>RAM: {health?.memoryMb ?? 0} MB</span>
              <span>Up: {fmtUptime(health?.uptimeSec ?? 0)}</span>
            </div>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={onExitToLanding}
              className="w-full h-8 px-2.5 rounded-md text-[13px] text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#0f1624] flex items-center gap-2 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Về Trang Chủ Landing</span>
            </button>
            <button
              type="button"
              onClick={onExitToGame}
              className="w-full h-8 px-2.5 rounded-md text-[13px] text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#0f1624] flex items-center gap-2 transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0 text-[#f59e0b]" />
              <span>Vào Sảnh Đấu 3D</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-8 px-2.5 rounded-md text-[13px] text-[#f87171] hover:bg-[#2a1215] flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng xuất Admin</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Scrollable Operational Canvas */}
      <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {/* Page Title & Live Refresh Controls */}
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 pb-4 border-b border-[#1e293b]">
            <div className="min-w-0">
              <h1 className="text-[22px] font-semibold text-[#f8fafc] leading-snug">
                {currentMeta.title}
              </h1>
              <p className="text-[13px] text-[#94a3b8] mt-1 leading-relaxed">
                {currentMeta.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 max-w-full shrink-0">
              <span className="text-[12px] text-[#94a3b8] font-mono-num">
                Cập nhật: {overview ? fmtClockTime(overview.fetchedAtMs) : '—'}
              </span>

              {/* 10s Auto-refresh Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={autoRefresh10s}
                onClick={() => setAutoRefresh10s((v) => !v)}
                className="h-8 px-2.5 rounded-md border border-[#334155] bg-[#0f1624] text-[12px] text-[#f8fafc] inline-flex items-center gap-2 hover:border-[#475569] transition-colors"
              >
                <span
                  className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                    autoRefresh10s ? 'bg-[#10b981] justify-end' : 'bg-[#334155] justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-[#f8fafc]" />
                </span>
                <span>Tự động 10s</span>
              </button>

              {/* Manual Refresh */}
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={overviewLoading}
                className="h-8 px-3 rounded-md border border-[#334155] bg-[#0f1624] hover:border-[#475569] text-[13px] font-medium text-[#f8fafc] inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#94a3b8] ${overviewLoading ? 'animate-spin' : ''}`}
                />
                <span>Làm mới</span>
              </button>

              {activeTab !== 'crm' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('crm')}
                  className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>Quản Lý Tài Khoản ({fmtInt(crmStats.total)})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openGrantModalForUser(null)}
                  className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span>Cấp Quà Theo UID / Email</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline Operational Toast / Feedback Banner */}
          {notice && (
            <div
              className={`rounded-md px-3.5 py-2.5 text-[13px] flex items-center justify-between gap-3 border ${
                notice.tone === 'success'
                  ? 'bg-[#0a261d] border-[#114232] text-[#34d399]'
                  : 'bg-[#2a1215] border-[#4c1d24] text-[#f87171]'
              }`}
            >
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-current opacity-75 hover:opacity-100"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Block-level Error Notice (if overview failed) */}
          {overviewError && (
            <div className="rounded-md bg-[#2a1215] border border-[#4c1d24] px-4 py-3 text-[13px] text-[#f87171] flex items-center justify-between gap-3">
              <span>
                Không thể đồng bộ dữ liệu tổng quan: {overviewError}
              </span>
              <button
                type="button"
                onClick={handleManualRefresh}
                className="px-2.5 py-1 rounded border border-[#f87171]/40 text-[#f8fafc] text-[12px] shrink-0"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* ==================== TAB 1: TỔNG QUAN & TRUY CẬP ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              {/* Typographic 6-Cell KPI Strip (Single Container Divided by 1px Hairlines) */}
              <section
                aria-label="Chỉ số vận hành cốt lõi"
                className="bg-[#0f1624] border border-[#1e293b] rounded-lg grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-[#1e293b]"
              >
                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Người Chơi Online (CCU)</div>
                  <div className="mt-1.5 text-[24px] font-semibold text-[#f8fafc] font-mono-num leading-tight">
                    {overview ? fmtInt(kpis?.ccu ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num">
                    Phòng: {fmtInt(health?.activeRooms ?? 0)} · Chờ: {fmtInt(health?.matchmakingQueue ?? 0)}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Lượt Xem Hôm Nay (PV)</div>
                  <div className="mt-1.5 text-[24px] font-semibold text-[#f8fafc] font-mono-num leading-tight">
                    {overview ? fmtInt(kpis?.pvToday ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num">
                    Tích lũy: {fmtInt(kpis?.totalVisits ?? 0)}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Khách Duy Nhất (UV)</div>
                  <div className="mt-1.5 text-[24px] font-semibold text-[#f8fafc] font-mono-num leading-tight">
                    {overview ? fmtInt(kpis?.uvToday ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num">
                    {kpis && kpis.uvToday > 0
                      ? `${(kpis.pvToday / kpis.uvToday).toFixed(1)} PV / khách`
                      : 'Hôm nay (UTC)'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Tổng Thuyền Trưởng</div>
                  <div className="mt-1.5 text-[24px] font-semibold text-[#f8fafc] font-mono-num leading-tight">
                    {overview ? fmtInt(kpis?.totalCaptains ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num">
                    Định danh: {fmtInt(kpis?.registeredCaptains ?? 0)}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Tổng Trận Đấu</div>
                  <div className="mt-1.5 text-[24px] font-semibold text-[#f8fafc] font-mono-num leading-tight">
                    {overview ? fmtInt(kpis?.totalMatches ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num">
                    PvP & Săn Boss 3D
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Doanh Thu Đã Duyệt</div>
                  <div className="mt-1.5 text-[22px] font-bold text-[#f59e0b] font-mono-num leading-tight truncate">
                    {overview ? fmtVnd(kpis?.approvedRevenueVnd ?? 0) : '—'}
                  </div>
                  <div className="mt-1 text-[12px] text-[#94a3b8] font-mono-num flex items-center justify-between gap-1">
                    <span>
                      {fmtUsd(kpis?.approvedRevenueUsd ?? 0)} · {fmtInt(kpis?.paidOrdersCount ?? 0)} đơn
                    </span>
                    {badgePendingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-[#fbbf24] hover:underline font-sans"
                      >
                        Duyệt ({badgePendingCount})
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* 24h Traffic Bar Chart + 14d Visits & Signups Chart */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-6">
                  <HourlyTrafficSvgChart
                    series={overview?.hourlyTraffic24h ?? []}
                    metric={hourlyMetric}
                    onMetricChange={setHourlyMetric}
                  />
                </div>
                <div className="xl:col-span-6">
                  <DailySeries14dSvgChart series={overview?.dailySeries14d ?? []} />
                </div>
              </div>

              {/* 3-Domain Ingress Breakdown + Device Breakdown + 1,500+ CCU Server Health */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* 3-Domain Ingress Breakdown */}
                <section className="lg:col-span-5 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                        Lưu lượng theo cổng tên miền
                      </h2>
                      <span className="text-[12px] text-[#94a3b8]">3 tên miền chính thức + Local</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[13px]">
                        <thead>
                          <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                            <th className="py-2 text-left font-normal">Tên miền</th>
                            <th className="py-2 text-right font-normal">PV</th>
                            <th className="py-2 text-right font-normal">UV</th>
                            <th className="py-2 text-right font-normal">Tỷ trọng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#162032]">
                          {(overview?.domainBreakdown ?? []).map((row, idx) => (
                            <tr key={row.domain} className="h-[44px]">
                              <td className="py-2 pr-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-num text-[#f8fafc] truncate">
                                    {row.domain}
                                  </span>
                                  {row.isOfficialPortal && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#0a261d] border border-[#114232] text-[11px] text-[#34d399] shrink-0">
                                      Live
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 h-[3px] w-full bg-[#090d16] rounded-full overflow-hidden">
                                  <div
                                    className="h-full"
                                    style={{
                                      width: `${Math.min(100, row.sharePct)}%`,
                                      backgroundColor: idx === 0 && row.views > 0 ? '#f59e0b' : '#475569',
                                    }}
                                  />
                                </div>
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#f8fafc]">
                                {fmtInt(row.views)}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#94a3b8]">
                                {row.uniqueVisitors > 0 ? fmtInt(row.uniqueVisitors) : '0'}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#94a3b8]">
                                {fmtPct(row.sharePct)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>

                {/* Device Breakdown */}
                <section className="lg:col-span-3 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-[15px] font-semibold text-[#f8fafc]">Thiết bị người chơi</h2>
                      <span className="text-[12px] text-[#94a3b8]">Tỷ trọng</span>
                    </div>

                    {/* 100% Stacked Bar with 2px seams */}
                    <div className="h-2.5 w-full rounded-full bg-[#090d16] overflow-hidden flex gap-[2px] mb-4">
                      {(overview?.deviceBreakdown ?? []).map((dev, i) => {
                        if (dev.sharePct <= 0) return null;
                        const colors = ['#f59e0b', '#38bdf8', '#94a3b8'];
                        return (
                          <div
                            key={dev.device}
                            style={{
                              width: `${dev.sharePct}%`,
                              backgroundColor: colors[i % colors.length],
                            }}
                            title={`${dev.device}: ${fmtInt(dev.views)} (${fmtPct(dev.sharePct)})`}
                          />
                        );
                      })}
                    </div>

                    <div className="divide-y divide-[#162032] text-[13px]">
                      {(overview?.deviceBreakdown ?? []).map((dev, i) => {
                        const swatchColors = ['#f59e0b', '#38bdf8', '#94a3b8'];
                        return (
                          <div
                            key={dev.device}
                            className="h-[42px] flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-2 text-[#f8fafc]">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: swatchColors[i % swatchColors.length] }}
                              />
                              {dev.device}
                            </span>
                            <span className="font-mono-num text-right">
                              <span className="text-[#f8fafc]">{fmtInt(dev.views)}</span>
                              <span className="text-[#94a3b8] text-[12px] ml-2">
                                {fmtPct(dev.sharePct)}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#162032] text-[12px] text-[#94a3b8]">
                    Tự động nhận diện User-Agent từ phiên truy cập thực.
                  </div>
                </section>

                {/* 1,500+ CCU Server Health */}
                <section className="lg:col-span-4 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-[15px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                        <Server className="w-4 h-4 text-[#94a3b8]" />
                        Sức khỏe máy chủ 1,500+ CCU
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-[#0a261d] border border-[#114232] text-[11px] font-medium text-[#34d399]">
                        {health?.status ?? 'ONLINE_60FPS'}
                      </span>
                    </div>

                    {/* True-Ratio Capacity Progress Bar */}
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-[12px] text-[#94a3b8] font-mono-num mb-1.5">
                        <span>Tải kết nối thực tế: {fmtInt(health?.ccu ?? 0)} CCU</span>
                        <span>Trần: {fmtInt(health?.maxCapacityCcu ?? 1500)} CCU</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#090d16] overflow-hidden">
                        <div
                          className="h-full bg-[#10b981] rounded-full"
                          style={{
                            width: `${Math.min(
                              100,
                              ((health?.ccu ?? 0) / Math.max(1, health?.maxCapacityCcu ?? 1500)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="divide-y divide-[#162032] text-[13px]">
                      <div className="h-[34px] flex items-center justify-between">
                        <span className="text-[#94a3b8]">Bộ nhớ RAM tiến trình (RSS)</span>
                        <span className="font-mono-num text-[#f8fafc]">
                          {health ? `${health.memoryMb} MB` : '—'}
                          {health?.heapUsedMb ? (
                            <span className="text-[#94a3b8] text-[12px]">
                              {' '}
                              (Heap {health.heapUsedMb} MB)
                            </span>
                          ) : null}
                        </span>
                      </div>
                      <div className="h-[34px] flex items-center justify-between">
                        <span className="text-[#94a3b8]">Thời gian hoạt động (Uptime)</span>
                        <span className="font-mono-num text-[#f8fafc]">
                          {health ? fmtUptime(health.uptimeSec) : '—'}
                        </span>
                      </div>
                      <div className="h-[34px] flex items-center justify-between">
                        <span className="text-[#94a3b8]">Phòng đấu đang diễn ra</span>
                        <span className="font-mono-num text-[#f8fafc]">
                          {fmtInt(health?.activeRooms ?? 0)}
                        </span>
                      </div>
                      <div className="h-[34px] flex items-center justify-between">
                        <span className="text-[#94a3b8]">Hàng chờ ghép trận (Queue)</span>
                        <span className="font-mono-num text-[#f8fafc]">
                          {fmtInt(health?.matchmakingQueue ?? 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: MARKETING, PHỄU & MÃ MỜI ==================== */}
          {activeTab === 'marketing' && (
            <div className="space-y-4">
              {/* Top Row: 6-Step Conversion Funnel + Interactive UTM Builder */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                {/* 6-Step Conversion Funnel Horizontal Bar Table */}
                <section className="xl:col-span-7 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                        Phễu chuyển đổi người chơi 6 bước
                      </h2>
                      <p className="text-[12px] text-[#94a3b8] mt-0.5">
                        Đo lường tỷ lệ giữ chân qua từng giai đoạn từ Landing tới đơn nạp hoàn tất.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                          <th className="py-2 text-left font-normal w-[34%]">Giai đoạn hành trình</th>
                          <th className="py-2 text-left font-normal w-[28%]">Quy mô phễu</th>
                          <th className="py-2 text-right font-normal">Số lượng</th>
                          <th className="py-2 text-right font-normal">% bước trước</th>
                          <th className="py-2 text-right font-normal">% tổng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162032]">
                        {(overview?.funnel ?? []).map((step) => (
                          <tr key={step.id} className="h-[44px]">
                            <td className="py-2 pr-3 text-[#f8fafc]">
                              <span className="font-mono-num text-[#94a3b8] mr-2">
                                {step.stepNumber}.
                              </span>
                              {step.label}
                            </td>
                            <td className="py-2 pr-3">
                              <div className="h-2.5 w-full rounded bg-[#090d16] overflow-hidden">
                                <div
                                  className="h-full bg-[#f59e0b]"
                                  style={{
                                    width: `${
                                      step.count > 0 ? Math.max(2, Math.min(100, step.pctOfTotal)) : 0
                                    }%`,
                                  }}
                                />
                              </div>
                            </td>
                            <td className="py-2 pl-2 text-right font-mono-num font-medium text-[#f8fafc]">
                              {fmtInt(step.count)}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono-num text-[#94a3b8]">
                              {fmtPct(step.pctOfPrev)}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono-num text-[#f8fafc]">
                              {fmtPct(step.pctOfTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Interactive UTM Campaign Link Generator */}
                <section className="xl:col-span-5 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div>
                        <h2 className="text-[15px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                          <Link2 className="w-4 h-4 text-[#f59e0b]" />
                          Trình tạo liên kết chiến dịch UTM
                        </h2>
                        <p className="text-[12px] text-[#94a3b8] mt-0.5">
                          Tạo URL gắn thẻ chuẩn để máy chủ tự động bóc tách nguồn khách và chiến dịch.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Tên miền đích (Official Portal)
                        </label>
                        <select
                          value={utmDomain}
                          onChange={(e) => setUtmDomain(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        >
                          {OFFICIAL_MARKETING_DOMAINS.map((dom) => (
                            <option key={dom} value={dom}>
                              {dom}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                            Kênh phát hành (utm_source)
                          </label>
                          <select
                            value={utmChannel}
                            onChange={(e) => {
                              const nextCh = e.target.value;
                              setUtmChannel(nextCh);
                              const preset = MARKETING_CHANNELS.find((c) => c.id === nextCh);
                              if (preset) setUtmMedium(preset.defaultMedium);
                            }}
                            className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                          >
                            {MARKETING_CHANNELS.map((ch) => (
                              <option key={ch.id} value={ch.id}>
                                {ch.id} — {ch.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                            Hình thức (utm_medium)
                          </label>
                          <input
                            type="text"
                            value={utmMedium}
                            onChange={(e) => setUtmMedium(e.target.value)}
                            className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                            Mã chiến dịch (utm_campaign)
                          </label>
                          <input
                            type="text"
                            value={utmCampaignSlug}
                            onChange={(e) => setUtmCampaignSlug(e.target.value)}
                            placeholder="vd: gear5_launch_vn"
                            className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                          />
                        </div>

                        <div>
                          <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                            Nhãn nội dung (utm_content · tùy chọn)
                          </label>
                          <input
                            type="text"
                            value={utmContentTag}
                            onChange={(e) => setUtmContentTag(e.target.value)}
                            placeholder="vd: video_kol_01"
                            className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Joined Read-only Link + 1-Click Copy Action */}
                  <div className="mt-4 pt-3 border-t border-[#162032]">
                    <div className="text-[12px] text-[#94a3b8] mb-1.5">URL theo dõi hoàn chỉnh:</div>
                    <div className="flex items-stretch">
                      <input
                        type="text"
                        readOnly
                        value={generatedUtmUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="flex-1 min-w-0 h-9 px-2.5 rounded-l-md bg-[#090d16] border border-r-0 border-[#334155] text-[12px] text-[#f8fafc] font-mono-num focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            generatedUtmUrl,
                            'utm_builder',
                            'Đã sao chép liên kết chiến dịch UTM!'
                          )
                        }
                        className="h-9 px-3.5 rounded-r-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                      >
                        {copiedKey === 'utm_builder' ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Sao chép URL</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              {/* Bottom Row: UTM Source Attribution Table + Top Viral Crew Inviters Table */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* UTM Source & Campaign Attribution Table */}
                <section className="xl:col-span-7 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      Phân bổ nguồn truy cập & Chiến dịch UTM
                    </h2>
                    <span className="text-[12px] text-[#94a3b8] font-mono-num">
                      {fmtInt(overview?.marketingSources.length ?? 0)} nguồn
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                          <th className="py-2 text-left font-normal">Nguồn / Chiến dịch</th>
                          <th className="py-2 text-left font-normal">Kênh</th>
                          <th className="py-2 text-right font-normal">Lượt vào</th>
                          <th className="py-2 text-right font-normal">Khách duy nhất</th>
                          <th className="py-2 text-right font-normal">Tỷ trọng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162032]">
                        {(overview?.marketingSources ?? []).length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-[13px] text-[#94a3b8]">
                              Chưa có lượt truy cập gắn thẻ UTM. Hãy dùng trình tạo liên kết phía trên để
                              phân phối chiến dịch.
                            </td>
                          </tr>
                        ) : (
                          (overview?.marketingSources ?? []).map((src) => (
                            <tr key={src.key} className="h-[44px]">
                              <td className="py-2 pr-3">
                                <div className="text-[#f8fafc] font-medium">{src.label}</div>
                                {src.campaign !== '—' && !src.label.includes(src.campaign) && (
                                  <div className="text-[12px] text-[#94a3b8] font-mono-num">
                                    utm_campaign={src.campaign}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 pr-2 font-mono-num text-[12px] text-[#94a3b8]">
                                {src.medium}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#f8fafc]">
                                {fmtInt(src.views)}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#94a3b8]">
                                {fmtInt(src.uniqueVisitors)}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#f8fafc]">
                                {fmtPct(src.sharePct)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Top Viral Crew Inviters Table */}
                <section className="xl:col-span-5 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      Top Thuyền Trưởng lan tỏa Mã Mời
                    </h2>
                    <span className="text-[12px] text-[#94a3b8]">Chiêu mộ Băng Hải Tặc</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                          <th className="py-2 text-left font-normal">Thuyền Trưởng</th>
                          <th className="py-2 text-left font-normal">Mã Mời</th>
                          <th className="py-2 text-right font-normal">Số Đồng Đội Hợp Lệ</th>
                          <th className="py-2 text-right font-normal">Vé Tướng S</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162032]">
                        {effectiveViralInviters.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-[13px] text-[#94a3b8]">
                              Chưa ghi nhận lượt mời đồng đội hợp lệ.
                            </td>
                          </tr>
                        ) : (
                          effectiveViralInviters.map((inv, idx) => (
                            <tr key={inv.uid} className="h-[44px]">
                              <td className="py-2 pr-2">
                                <span className="font-mono-num text-[#94a3b8] mr-1.5">
                                  {idx + 1}.
                                </span>
                                <span className="text-[#f8fafc] font-medium">{inv.username}</span>
                              </td>
                              <td className="py-2 pr-2">
                                {inv.referralCode !== '—' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(
                                        inv.referralCode,
                                        `ref_${inv.uid}`,
                                        `Đã sao chép mã mời ${inv.referralCode}`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 font-mono-num text-[12px] text-[#f59e0b] hover:underline"
                                  >
                                    <span>{inv.referralCode}</span>
                                    <Copy className="w-3 h-3" />
                                  </button>
                                ) : (
                                  <span className="text-[#94a3b8]">—</span>
                                )}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#f8fafc] font-medium">
                                {fmtInt(inv.qualifiedInviteesCount)}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono-num text-[#94a3b8]">
                                {fmtInt(inv.sHeroTickets)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: SỰ KIỆN ƯU ĐÃI & GIFTCODE ==================== */}
          {activeTab === 'promos' && (
            <div className="space-y-6">
              {/* SECTION A: PROMOTIONAL CAMPAIGNS MANAGER */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* Active & Paused Promotional Campaigns Table */}
                <section className="xl:col-span-7 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                        Danh sách chiến dịch & Banner ưu đãi
                      </h2>
                      <p className="text-[12px] text-[#94a3b8] mt-0.5">
                        Bật / tạm dừng tức thì hoặc bấm Sửa để điều chỉnh % Bonus Kim Cương.
                      </p>
                    </div>
                    <span className="text-[12px] text-[#94a3b8] font-mono-num">
                      {fmtInt(overview?.promos.length ?? 0)} chiến dịch
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                          <th className="py-2 text-left font-normal">Chiến dịch ưu đãi</th>
                          <th className="py-2 text-left font-normal">Đích CTA</th>
                          <th className="py-2 text-right font-normal">% Bonus KC</th>
                          <th className="py-2 text-center font-normal">Trạng thái</th>
                          <th className="py-2 text-right font-normal">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162032]">
                        {(overview?.promos ?? []).length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-[#94a3b8]">
                              Chưa có chiến dịch ưu đãi nào. Tạo chiến dịch đầu tiên ở khung bên phải.
                            </td>
                          </tr>
                        ) : (
                          (overview?.promos ?? []).map((promo) => (
                            <tr key={promo.id} className="min-h-[54px]">
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="px-1.5 py-0.5 rounded bg-[#291e09] border border-[#4d3811] text-[11px] font-medium text-[#fbbf24]">
                                    {promo.badgeText}
                                  </span>
                                  <span className="text-[#f8fafc] font-medium">{promo.title}</span>
                                </div>
                                {promo.subtitle && (
                                  <div className="text-[12px] text-[#94a3b8] mt-0.5 line-clamp-1">
                                    {promo.subtitle}
                                  </div>
                                )}
                                {promo.endsAt && (
                                  <div className="text-[11px] text-[#94a3b8] font-mono-num mt-0.5">
                                    Kết thúc: {fmtShortDateTime(promo.endsAt)}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 pr-2 font-mono-num text-[12px] text-[#94a3b8]">
                                {promo.ctaTab}
                              </td>
                              <td className="py-2.5 pl-2 text-right font-mono-num">
                                <span className="text-[#f59e0b] font-semibold">
                                  +{fmtInt(promo.bonusDiamondsPct)}%
                                </span>
                                {promo.discountPct > 0 && (
                                  <div className="text-[11px] text-[#34d399]">
                                    Giảm -{fmtInt(promo.discountPct)}%
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2 text-center">
                                <button
                                  type="button"
                                  disabled={promoBusyKey === promo.id}
                                  onClick={() => void handleTogglePromoActive(promo)}
                                  className={`px-2.5 py-1 rounded text-[12px] font-medium border transition-colors ${
                                    promo.active
                                      ? 'bg-[#0a261d] border-[#114232] text-[#34d399] hover:border-[#34d399]'
                                      : 'bg-[#090d16] border-[#334155] text-[#94a3b8] hover:text-[#f8fafc]'
                                  }`}
                                >
                                  {promo.active ? 'Đang Bật' : 'Tạm Dừng'}
                                </button>
                              </td>
                              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleLoadPromoIntoEditor(promo)}
                                    className="h-7 px-2.5 rounded border border-[#334155] text-[12px] text-[#f8fafc] hover:border-[#f59e0b]"
                                  >
                                    Sửa
                                  </button>
                                  {confirmDeletePromoId === promo.id ? (
                                    <button
                                      type="button"
                                      disabled={promoBusyKey === promo.id}
                                      onClick={() => void handleDeletePromo(promo.id)}
                                      className="h-7 px-2 rounded bg-[#2a1215] border border-[#ef4444] text-[12px] text-[#f87171]"
                                    >
                                      Xác nhận
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePromoId(promo.id)}
                                      aria-label="Xóa chiến dịch"
                                      className="h-7 w-7 rounded border border-[#334155] text-[#94a3b8] hover:text-[#f87171] hover:border-[#ef4444] inline-flex items-center justify-center"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Create / Edit Promo Campaign Form */}
                <section className="xl:col-span-5 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      {editingPromoId
                        ? 'Cập nhật chiến dịch ưu đãi'
                        : 'Tạo Banner / Sự kiện ưu đãi mới'}
                    </h2>
                    {editingPromoId && (
                      <button
                        type="button"
                        onClick={handleResetPromoForm}
                        className="text-[12px] text-[#94a3b8] hover:text-[#f8fafc]"
                      >
                        + Tạo mới
                      </button>
                    )}
                  </div>

                  <form onSubmit={handleSavePromoForm} className="space-y-3">
                    <div>
                      <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                        Tiêu đề sự kiện ưu đãi
                      </label>
                      <input
                        type="text"
                        value={promoForm.title}
                        onChange={(e) =>
                          setPromoForm((prev) => ({ ...prev, title: e.target.value }))
                        }
                        placeholder="VD: Lễ Hội Onigashima · Tặng +50% Kim Cương"
                        className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                        Mô tả ngắn hiển thị cho người chơi
                      </label>
                      <input
                        type="text"
                        value={promoForm.subtitle}
                        onChange={(e) =>
                          setPromoForm((prev) => ({ ...prev, subtitle: e.target.value }))
                        }
                        placeholder="Mô tả quyền lợi gói nạp hoặc sự kiện..."
                        className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Nhãn HOT
                        </label>
                        <input
                          type="text"
                          value={promoForm.badgeText}
                          onChange={(e) =>
                            setPromoForm((prev) => ({ ...prev, badgeText: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          % KM Kim Cương
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={promoForm.bonusDiamondsPct}
                          onChange={(e) =>
                            setPromoForm((prev) => ({
                              ...prev,
                              bonusDiamondsPct: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          % Giảm Shop
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          value={promoForm.discountPct}
                          onChange={(e) =>
                            setPromoForm((prev) => ({
                              ...prev,
                              discountPct: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Đích mở Tab trong Sảnh
                        </label>
                        <select
                          value={promoForm.ctaTab}
                          onChange={(e) =>
                            setPromoForm((prev) => ({
                              ...prev,
                              ctaTab: e.target.value as PromoCtaTab,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                        >
                          {PROMO_CTA_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Thời hạn kết thúc
                        </label>
                        <input
                          type="datetime-local"
                          value={promoForm.endsAt}
                          onChange={(e) =>
                            setPromoForm((prev) => ({ ...prev, endsAt: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                    </div>

                    {/* Live Preview Strip */}
                    <div className="rounded-md bg-[#090d16] border border-[#1e293b] p-2.5 text-[12px]">
                      <div className="text-[#94a3b8] mb-1">Xem trước hiển thị Sảnh 3D:</div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[#f8fafc] font-medium">
                          <span className="text-[#f59e0b] mr-1.5">[{promoForm.badgeText || 'HOT'}]</span>
                          {promoForm.title || 'Tiêu đề ưu đãi'}
                        </span>
                        <span className="font-mono-num text-[#34d399] shrink-0">
                          +{promoForm.bonusDiamondsPct}% KC → {promoForm.ctaTab}
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={promoBusyKey === 'form_submit'}
                      className="w-full h-9 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      {editingPromoId ? 'Lưu Cập Nhật Chiến Dịch' : 'Phát Hành Banner Ưu Đãi'}
                    </button>
                  </form>
                </section>
              </div>

              {/* SECTION B: MARKETING GIFTCODE GENERATOR & LEDGER */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* Giftcode List */}
                <section className="xl:col-span-7 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                        Danh mục mã quà tặng Giftcode Marketing
                      </h2>
                      <p className="text-[12px] text-[#94a3b8] mt-0.5">
                        Theo dõi số lượt đã nhập trên tổng giới hạn của từng kênh phát hành.
                      </p>
                    </div>
                    <span className="text-[12px] text-[#94a3b8] font-mono-num">
                      {fmtInt(overview?.giftcodes.length ?? 0)} mã
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                          <th className="py-2 text-left font-normal">Mã Code & Kênh</th>
                          <th className="py-2 text-left font-normal">Gói quà</th>
                          <th className="py-2 text-right font-normal">Đã nhập / Giới hạn</th>
                          <th className="py-2 text-right font-normal">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#162032]">
                        {(overview?.giftcodes ?? []).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-[#94a3b8]">
                              Chưa có mã Giftcode nào. Tạo mã mới ở biểu mẫu bên phải.
                            </td>
                          </tr>
                        ) : (
                          (overview?.giftcodes ?? []).map((gc) => {
                            const usageRatio =
                              gc.maxUses > 0 ? Math.min(100, (gc.usedCount / gc.maxUses) * 100) : 0;
                            const heroMeta = gc.fighterId ? resolveFighterLabel(gc.fighterId) : null;
                            const petMeta = gc.petId ? resolvePetLabel(gc.petId) : null;
                            return (
                              <tr key={gc.code} className="min-h-[52px]">
                                <td className="py-2.5 pr-3">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyText(
                                          gc.code,
                                          `gc_${gc.code}`,
                                          `Đã sao chép Giftcode ${gc.code}`
                                        )
                                      }
                                      className="font-mono-num font-semibold text-[#f59e0b] hover:underline inline-flex items-center gap-1.5"
                                    >
                                      <span>{gc.code}</span>
                                      {copiedKey === `gc_${gc.code}` ? (
                                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                    {!gc.active && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#2a1215] text-[11px] text-[#f87171]">
                                        Khóa
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[12px] text-[#94a3b8] mt-0.5">
                                    {gc.note || '—'}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-[12px] text-[#f8fafc] font-mono-num space-y-0.5">
                                  <div>
                                    {gc.gold > 0 ? `${fmtInt(gc.gold)} Vàng ` : ''}
                                    {gc.diamonds > 0 ? `· ${fmtInt(gc.diamonds)} KC ` : ''}
                                    {gc.sHeroTickets > 0 ? `· ${fmtInt(gc.sHeroTickets)} Vé S` : ''}
                                  </div>
                                  {(heroMeta || petMeta) && (
                                    <div className="font-sans text-[#34d399]">
                                      {heroMeta ? `+ Tướng ${heroMeta.name} ` : ''}
                                      {petMeta ? `+ Pet ${petMeta.nameVi}` : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 pl-2 text-right font-mono-num">
                                  <div className="text-[#f8fafc]">
                                    {fmtInt(gc.usedCount)}{' '}
                                    <span className="text-[#94a3b8]">/ {fmtInt(gc.maxUses)}</span>
                                  </div>
                                  <div className="mt-1 h-1.5 w-24 ml-auto rounded-full bg-[#090d16] overflow-hidden">
                                    <div
                                      className="h-full bg-[#f59e0b]"
                                      style={{ width: `${usageRatio}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setGiftForm({
                                          code: gc.code,
                                          gold: gc.gold,
                                          diamonds: gc.diamonds,
                                          sHeroTickets: gc.sHeroTickets,
                                          fighterId: gc.fighterId ?? '',
                                          petId: gc.petId ?? '',
                                          maxUses: gc.maxUses,
                                          active: gc.active,
                                          note: gc.note,
                                        })
                                      }
                                      className="h-7 px-2 rounded border border-[#334155] text-[12px] text-[#94a3b8] hover:text-[#f8fafc] hover:border-[#f59e0b]"
                                    >
                                      Sửa
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyText(
                                          gc.code,
                                          `gc_btn_${gc.code}`,
                                          `Đã sao chép mã ${gc.code}`
                                        )
                                      }
                                      className="h-7 px-2 rounded border border-[#334155] text-[12px] text-[#f8fafc] hover:border-[#f59e0b]"
                                    >
                                      Copy
                                    </button>
                                    {confirmDeleteCode === gc.code ? (
                                      <button
                                        type="button"
                                        disabled={giftBusyKey === gc.code}
                                        onClick={() => void handleDeleteGiftcode(gc.code)}
                                        className="h-7 px-2 rounded bg-[#2a1215] border border-[#ef4444] text-[12px] text-[#f87171]"
                                      >
                                        Xóa
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteCode(gc.code)}
                                        aria-label="Xóa mã Giftcode"
                                        className="h-7 w-7 rounded border border-[#334155] text-[#94a3b8] hover:text-[#f87171] hover:border-[#ef4444] inline-flex items-center justify-center"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Create Giftcode Form */}
                <section className="xl:col-span-5 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#f59e0b]" />
                      Tạo mã Giftcode Marketing
                    </h2>
                    <button
                      type="button"
                      onClick={handleGenerateRandomCode}
                      className="text-[12px] text-[#f59e0b] hover:underline"
                    >
                      Sinh mã ngẫu nhiên
                    </button>
                  </div>

                  <form onSubmit={handleSaveGiftcode} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Mã Code (In hoa)
                        </label>
                        <input
                          type="text"
                          value={giftForm.code}
                          onChange={(e) =>
                            setGiftForm((prev) => ({
                              ...prev,
                              code: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="VD: LUFFYGEAR5"
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num uppercase focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Giới hạn lượt nhập
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={giftForm.maxUses}
                          onChange={(e) =>
                            setGiftForm((prev) => ({
                              ...prev,
                              maxUses: Number(e.target.value) || 1,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Vàng
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={giftForm.gold}
                          onChange={(e) =>
                            setGiftForm((prev) => ({ ...prev, gold: Number(e.target.value) || 0 }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Kim Cương
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={10}
                          value={giftForm.diamonds}
                          onChange={(e) =>
                            setGiftForm((prev) => ({
                              ...prev,
                              diamonds: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Vé Quay Tướng S
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={giftForm.sHeroTickets}
                          onChange={(e) =>
                            setGiftForm((prev) => ({
                              ...prev,
                              sHeroTickets: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Tướng tặng kèm (Tùy chọn)
                        </label>
                        <select
                          value={giftForm.fighterId ?? ''}
                          onChange={(e) =>
                            setGiftForm((prev) => ({ ...prev, fighterId: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                        >
                          <option value="">— Không kèm tướng —</option>
                          {FIGHTER_GRANT_OPTIONS.map((f) => (
                            <option key={f.id} value={f.id}>
                              [{f.tier}] {f.name} ({f.id})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                          Pet tặng kèm (Tùy chọn)
                        </label>
                        <select
                          value={giftForm.petId ?? ''}
                          onChange={(e) =>
                            setGiftForm((prev) => ({ ...prev, petId: e.target.value }))
                          }
                          className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                        >
                          <option value="">— Không kèm Pet —</option>
                          {PET_GRANT_OPTIONS.map((p) => (
                            <option key={p.id} value={p.id}>
                              [{p.rarity}] {p.nameVi}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#94a3b8] mb-1">
                        Ghi chú kênh Marketing
                      </label>
                      <input
                        type="text"
                        value={giftForm.note}
                        onChange={(e) =>
                          setGiftForm((prev) => ({ ...prev, note: e.target.value }))
                        }
                        placeholder="VD: Livestream KOL TikTok tối Thứ 7..."
                        className="w-full h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={giftBusyKey === 'form_submit'}
                      className="w-full h-9 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Lưu & Kích Hoạt Mã Giftcode
                    </button>
                  </form>
                </section>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: ĐƠN NẠP & KINH TẾ VIP ==================== */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {/* Filterable Orders Table */}
              <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                  {/* Segmented Filter Tabs */}
                  <div className="inline-flex flex-wrap rounded-md border border-[#334155] bg-[#090d16] p-0.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setOrderFilter('ALL')}
                      className={`px-3 py-1.5 rounded transition-colors font-mono-num ${
                        orderFilter === 'ALL'
                          ? 'bg-[#1e293b] text-[#f8fafc] font-medium'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      Tất cả ({fmtInt(allOrders.length)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('PENDING')}
                      className={`px-3 py-1.5 rounded transition-colors font-mono-num ${
                        orderFilter === 'PENDING'
                          ? 'bg-[#1e293b] text-[#fbbf24] font-medium'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      Chờ duyệt / Đã báo chuyển khoản ({fmtInt(pendingOrdersCount)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('PAID')}
                      className={`px-3 py-1.5 rounded transition-colors font-mono-num ${
                        orderFilter === 'PAID'
                          ? 'bg-[#1e293b] text-[#34d399] font-medium'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      Đã thanh toán ({fmtInt(paidOrdersCount)})
                    </button>
                  </div>

                  {/* Order Search */}
                  <div className="relative w-full md:w-[290px]">
                    <Search className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Tìm mã đơn, nội dung GLD..., người chơi"
                      className="w-full h-8 pl-8 pr-3 rounded-md bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#f59e0b]"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                        <th className="py-2 text-left font-normal">Mã Đơn</th>
                        <th className="py-2 text-left font-normal">Người chơi</th>
                        <th className="py-2 text-left font-normal">Gói</th>
                        <th className="py-2 text-right font-normal">Số tiền VNĐ / USD</th>
                        <th className="py-2 text-left font-normal pl-3">Kênh</th>
                        <th className="py-2 text-left font-normal">Nội dung CK</th>
                        <th className="py-2 text-left font-normal">Trạng thái</th>
                        <th className="py-2 text-right font-normal">Duyệt đơn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#162032]">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-[#94a3b8]">
                            Không có đơn nạp nào khớp với bộ lọc hiện tại.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((ord) => {
                          const isPending = ord.status === 'PENDING';
                          const isPaid = ord.status === 'PAID';
                          const isBuyerReported = isPending && Boolean(ord.buyerReportedTransferAt);
                          const channelLabel =
                            ord.provider === 'VIETQR'
                              ? `VietQR ${VIETQR_BANK_LABEL}`
                              : ord.provider === 'PAYPAL'
                                ? 'PayPal Quốc Tế'
                                : ord.provider;

                          return (
                            <tr key={ord.orderId} className="min-h-[52px]">
                              <td className="py-2.5 pr-2 font-mono-num">
                                <div className="text-[#f8fafc] text-[12px]">
                                  {ord.orderId.length > 14
                                    ? `${ord.orderId.slice(0, 14)}…`
                                    : ord.orderId}
                                </div>
                                <div className="text-[11px] text-[#94a3b8]">
                                  {fmtShortDateTime(ord.createdAt)}
                                </div>
                              </td>

                              <td className="py-2.5 pr-2">
                                <div className="text-[#f8fafc] font-medium">{ord.username}</div>
                                <div className="text-[11px] text-[#94a3b8] font-mono-num">
                                  {ord.uid.slice(0, 14)}
                                </div>
                              </td>

                              <td className="py-2.5 pr-2 max-w-[210px]">
                                <div className="text-[#f8fafc] truncate" title={ord.packageName}>
                                  {ord.packageName}
                                </div>
                              </td>

                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <div className="text-[#f8fafc] font-semibold">
                                  {fmtVnd(ord.amountVnd)}
                                </div>
                                <div className="text-[11px] text-[#94a3b8]">
                                  {fmtUsd(ord.amountUsd)}
                                </div>
                              </td>

                              <td className="py-2.5 pl-3 pr-2 text-[12px] text-[#94a3b8] whitespace-nowrap">
                                {channelLabel}
                              </td>

                              <td className="py-2.5 pr-2 font-mono-num">
                                {ord.transferCode && ord.transferCode !== '—' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(
                                        ord.transferCode,
                                        `tx_${ord.orderId}`,
                                        `Đã sao chép nội dung CK ${ord.transferCode}`
                                      )
                                    }
                                    className="inline-flex items-center gap-1 text-[12px] text-[#f59e0b] font-semibold hover:underline"
                                  >
                                    <span>{ord.transferCode}</span>
                                    <Copy className="w-3 h-3" />
                                  </button>
                                ) : (
                                  <span className="text-[#94a3b8]">—</span>
                                )}
                                {ord.externalTxRef && (
                                  <div className="text-[11px] text-[#94a3b8] truncate max-w-[130px]">
                                    Ref: {ord.externalTxRef}
                                  </div>
                                )}
                              </td>

                              <td className="py-2.5 pr-2 whitespace-nowrap">
                                {isPaid ? (
                                  <span className="px-2 py-0.5 rounded bg-[#0a261d] border border-[#114232] text-[11px] font-medium text-[#34d399]">
                                    Đã thanh toán
                                  </span>
                                ) : isBuyerReported ? (
                                  <span className="px-2 py-0.5 rounded bg-[#291e09] border border-[#4d3811] text-[11px] font-medium text-[#fbbf24]">
                                    Đã báo chuyển khoản
                                  </span>
                                ) : isPending ? (
                                  <span className="px-2 py-0.5 rounded bg-[#162032] border border-[#334155] text-[11px] font-medium text-[#94a3b8]">
                                    Chờ thanh toán
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-[#2a1215] border border-[#4c1d24] text-[11px] font-medium text-[#f87171]">
                                    {ord.status}
                                  </span>
                                )}
                              </td>

                              <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                                {!isPaid ? (
                                  <button
                                    type="button"
                                    disabled={approvingOrderId === ord.orderId}
                                    onClick={() => void handleApproveOrder(ord.orderId, ord.username)}
                                    className="h-8 px-3 rounded-md bg-[#10b981] hover:bg-[#34d399] disabled:opacity-60 text-[#090d16] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    {approvingOrderId === ord.orderId ? (
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>
                                      {approvingOrderId === ord.orderId
                                        ? 'Đang duyệt...'
                                        : 'Duyệt Đơn & Phát Quà'}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="text-[12px] text-[#94a3b8] font-mono-num">
                                    {ord.paidAt ? fmtShortDateTime(ord.paidAt) : 'Hoàn tất'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Economy Analytics: VIP 0-12 Distribution + Top Fighters + Top Companion Pets */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* VIP 0-12 Distribution */}
                <section className="lg:col-span-4 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      Phân bổ cấp bậc VIP 0–12
                    </h2>
                    <span className="text-[12px] text-[#94a3b8]">Toàn máy chủ</span>
                  </div>

                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                        <th className="py-2 text-left font-normal">Cấp VIP</th>
                        <th className="py-2 text-right font-normal">Số người</th>
                        <th className="py-2 text-right font-normal">Tỷ lệ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#162032]">
                      {(overview?.vipDistribution ?? []).map((vip) => (
                        <tr key={vip.level} className="h-[40px]">
                          <td className="py-1.5 pr-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono-num text-[12px] font-semibold ${
                                  vip.level > 0 ? 'text-[#f59e0b]' : 'text-[#94a3b8]'
                                }`}
                              >
                                VIP {vip.level}
                              </span>
                              <span className="text-[#f8fafc] truncate">{vip.titleVi}</span>
                            </div>
                          </td>
                          <td className="py-1.5 pl-2 text-right font-mono-num text-[#f8fafc]">
                            {fmtInt(vip.count)}
                          </td>
                          <td className="py-1.5 pl-2 text-right font-mono-num text-[#94a3b8]">
                            {fmtPct(vip.sharePct)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>

                {/* Top Owned Fighters */}
                <section className="lg:col-span-4 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      Tướng sở hữu phổ biến nhất
                    </h2>
                    <span className="text-[12px] text-[#94a3b8]">42 Tướng Canon</span>
                  </div>

                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                        <th className="py-2 text-left font-normal">Chiến binh</th>
                        <th className="py-2 text-right font-normal">Sở hữu</th>
                        <th className="py-2 text-right font-normal">Tỷ lệ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#162032]">
                      {(overview?.popularFighters ?? []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-[#94a3b8]">
                            Chưa có dữ liệu thống kê tướng.
                          </td>
                        </tr>
                      ) : (
                        (overview?.popularFighters ?? []).slice(0, 8).map((f, idx) => (
                          <tr key={f.fighterId || idx} className="h-[40px]">
                            <td className="py-1.5 pr-2">
                              <span className="font-mono-num text-[#94a3b8] mr-1.5">
                                {idx + 1}.
                              </span>
                              <span className="text-[#f8fafc] font-medium">{f.name}</span>
                              <span className="ml-1.5 text-[11px] font-mono-num text-[#f59e0b]">
                                {f.tier}
                              </span>
                            </td>
                            <td className="py-1.5 pl-2 text-right font-mono-num text-[#f8fafc]">
                              {fmtInt(f.ownersCount)}
                            </td>
                            <td className="py-1.5 pl-2 text-right font-mono-num text-[#94a3b8]">
                              {fmtPct(f.sharePct)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </section>

                {/* Top Companion Pets */}
                <section className="lg:col-span-4 bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#f8fafc]">
                      Thú cưng đồng hành phổ biến
                    </h2>
                    <span className="text-[12px] text-[#94a3b8]">10 Linh Thú 3D</span>
                  </div>

                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                        <th className="py-2 text-left font-normal">Thú Cưng</th>
                        <th className="py-2 text-right font-normal">Sở hữu</th>
                        <th className="py-2 text-right font-normal">Tỷ lệ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#162032]">
                      {(overview?.popularPets ?? []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-[#94a3b8]">
                            Chưa có dữ liệu sở hữu Thú Cưng.
                          </td>
                        </tr>
                      ) : (
                        (overview?.popularPets ?? []).slice(0, 8).map((p, idx) => (
                          <tr key={p.petId || idx} className="h-[40px]">
                            <td className="py-1.5 pr-2">
                              <span className="font-mono-num text-[#94a3b8] mr-1.5">
                                {idx + 1}.
                              </span>
                              <span className="text-[#f8fafc] font-medium">{p.nameVi}</span>
                              <span className="ml-1.5 text-[11px] font-mono-num text-[#94a3b8]">
                                {p.rarity}
                              </span>
                            </td>
                            <td className="py-1.5 pl-2 text-right font-mono-num text-[#f8fafc]">
                              {fmtInt(p.ownersCount)}
                            </td>
                            <td className="py-1.5 pl-2 text-right font-mono-num text-[#94a3b8]">
                              {fmtPct(p.sharePct)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </section>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: QUẢN LÝ TÀI KHOẢN ĐĂNG NHẬP (ACCOUNTS CRM) ==================== */}
          {activeTab === 'feedback' && <FeedbackPanel items={feedback} onReload={loadFeedback} notify={showNotice} />}

          {activeTab === 'crm' && (
            <div className="space-y-4">
              {/* 4-Cell Accounts Summary Strip (100% Real Users) */}
              <section
                aria-label="Thống kê tài khoản người dùng thật"
                className="bg-[#0f1624] border border-[#1e293b] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#1e293b]"
              >
                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Người Dùng Thật Đã Đăng Ký</div>
                  <div className="mt-1 text-[22px] font-semibold text-[#34d399] font-mono-num">
                    {fmtInt(crmStats.realPlayers)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                    100% người thật · Đã lọc sạch Bot &amp; Khách ảo
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Đăng Nhập Google (Firebase)</div>
                  <div className="mt-1 text-[22px] font-semibold text-[#38bdf8] font-mono-num">
                    {fmtInt(crmStats.googleUsers)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                    Tài khoản OAuth Google chính chủ
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Đăng Ký Email &amp; Quản Trị</div>
                  <div className="mt-1 text-[22px] font-semibold text-[#f8fafc] font-mono-num">
                    {fmtInt(crmStats.emailUsers)}
                    {crmStats.admins > 0 && (
                      <span className="ml-1.5 text-[12px] text-[#fbbf24] font-normal">
                        (+{fmtInt(crmStats.admins)} [ADMIN])
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                    Email mật khẩu &amp; TK hệ thống
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[12px] text-[#94a3b8]">Người Chơi VIP Đang Kích Hoạt</div>
                  <div className="mt-1 text-[22px] font-semibold text-[#f59e0b] font-mono-num">
                    {fmtInt(crmStats.vips)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                    Chỉ tính người chơi thật (không tính Admin)
                  </div>
                </div>
              </section>

              <section className="bg-[#0f1624] border border-[#1e293b] rounded-lg p-4">
                {/* Search + Filter Pills + Sort + 1-Click Purge Non-Real Data Toolbar */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                    {/* Search Input */}
                    <div className="relative flex-1 max-w-[400px]">
                      <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={userSearchInput}
                        onChange={(e) => setUserSearchInput(e.target.value)}
                        placeholder="Tìm theo Email, Tên Thuyền Trưởng, UID hoặc Mã Mời..."
                        className="w-full h-9 pl-9 pr-8 rounded-md bg-[#090d16] border border-[#334155] text-[13px] text-[#f8fafc] placeholder:text-[#64748b] focus:outline-none focus:border-[#f59e0b]"
                      />
                      {userSearchInput && (
                        <button
                          type="button"
                          onClick={() => setUserSearchInput('')}
                          aria-label="Xóa từ khóa"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#f8fafc]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Filter Pills */}
                    <div className="inline-flex flex-wrap rounded-md border border-[#334155] bg-[#090d16] p-0.5 text-[12px]">
                      {(
                        [
                          { id: 'ALL', label: `Tất Cả (${fmtInt(crmStats.total)})` },
                          {
                            id: 'REAL_PLAYERS',
                            label: `Người Thật (${fmtInt(crmStats.realPlayers)})`,
                          },
                          { id: 'GOOGLE', label: `Google (${fmtInt(crmStats.googleUsers)})` },
                          { id: 'VIP', label: `VIP (${fmtInt(crmStats.vips)})` },
                        ] as const
                      ).map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setAccountFilter(pill.id)}
                          className={`px-2.5 py-1 rounded transition-colors font-mono-num cursor-pointer ${
                            accountFilter === pill.id
                              ? 'bg-[#1e293b] text-[#f59e0b] font-semibold'
                              : 'text-[#94a3b8] hover:text-[#f8fafc]'
                          }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sort Selector, Purge Non-Real Data Button & Count */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="admin-purge-non-real-btn"
                      disabled={purgingNonReal}
                      onClick={() => void handlePurgeNonRealData()}
                      title="Xóa sạch mọi tài khoản NPC legend_*, Bot, TK Test tự động và Khách vãng lai chưa đăng ký khỏi Database (bảo toàn 100% người dùng thật & Admin)"
                      className="h-9 px-3 rounded-md bg-[#2a1215] hover:bg-[#3f181d] border border-[#ef4444]/65 disabled:opacity-50 text-[12px] font-semibold text-[#fca5a5] hover:text-[#fecaca] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {purgingNonReal ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {purgingNonReal
                          ? 'Đang dọn data ảo...'
                          : '🧹 Xóa Data Ảo / Bot / Khách Vãng Lai'}
                      </span>
                      {(kpis?.nonRealUsersCount ?? 0) + (kpis?.nonRealOrdersCount ?? 0) > 0 && (
                        <span className="ml-0.5 px-1.5 py-0.2 rounded bg-[#ef4444] text-[#090d16] font-mono-num text-[10.5px] font-bold">
                          {fmtInt((kpis?.nonRealUsersCount ?? 0) + (kpis?.nonRealOrdersCount ?? 0))}
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-1.5 text-[12px]">
                      <span className="text-[#94a3b8]">Sắp xếp:</span>
                      <select
                        value={accountSort}
                        onChange={(e) => setAccountSort(e.target.value as AccountSortMode)}
                        className="h-9 px-2.5 rounded-md bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                      >
                        <option value="recent">Mới Hoạt Động</option>
                        <option value="bounty">Truy Nã Cao Nhất</option>
                        <option value="diamonds">Kim Cương Nhiều Nhất</option>
                        <option value="level">Cấp Độ Cao Nhất</option>
                      </select>
                    </div>
                    <span className="text-[12px] text-[#94a3b8] font-mono-num">
                      {usersLoading
                        ? 'Đang đồng bộ...'
                        : `${fmtInt(filteredAndSortedUsers.length)} tài khoản`}
                    </span>
                  </div>
                </div>

                {lastPurgeReport && (
                  <div className="mb-3 rounded-md bg-[#0a261d] border border-[#10b981]/50 px-3 py-2 text-[12.5px] text-[#34d399] flex items-center justify-between gap-2">
                    <span>{lastPurgeReport.messageVi}</span>
                    <button
                      type="button"
                      onClick={() => setLastPurgeReport(null)}
                      aria-label="Đóng thông báo dọn dữ liệu"
                      className="text-[#34d399]/80 hover:text-[#34d399] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {usersError && (
                  <div className="mb-3 rounded bg-[#2a1215] border border-[#4c1d24] px-3 py-2 text-[13px] text-[#f87171]">
                    {usersError}
                  </div>
                )}

                {/* Rich Accounts CRM Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b border-[#1e293b] text-[12px] text-[#94a3b8]">
                        <th className="py-2.5 text-left font-normal">Tài Khoản &amp; Đăng Nhập</th>
                        <th className="py-2.5 text-center font-normal">Cấp Độ</th>
                        <th className="py-2.5 text-right font-normal">Rank &amp; Truy Nã (฿)</th>
                        <th className="py-2.5 text-right font-normal">Kim Cương 💎</th>
                        <th className="py-2.5 text-right font-normal">Vàng <CoinMark /></th>
                        <th className="py-2.5 text-right font-normal">VIP</th>
                        <th className="py-2.5 text-right font-normal">Tướng Sở Hữu</th>
                        <th className="py-2.5 text-right font-normal">Trang Phục &amp; Tàu</th>
                        <th className="py-2.5 text-right font-normal">Quản Lý Tài Khoản</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#162032]">
                      {filteredAndSortedUsers.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-10 text-center text-[#94a3b8]">
                            Không tìm thấy tài khoản nào khớp với bộ lọc hoặc từ khóa hiện tại.
                          </td>
                        </tr>
                      ) : (
                        filteredAndSortedUsers.map((u) => {
                          const showcaseHero = resolveFighterLabel(u.showcaseFighterId);
                          const initials = (u.username || 'OP')
                            .replace(/[^a-zA-Z0-9À-ỹ]/g, '')
                            .slice(0, 2)
                            .toUpperCase() || 'OP';
                          const authBadge =
                            u.authType === 'GOOGLE'
                              ? {
                                  label: 'GOOGLE',
                                  cls: 'bg-[#0c233b] border-[#1d4ed8]/60 text-[#60a5fa]',
                                }
                              : u.authType === 'EMAIL'
                                ? {
                                    label: 'EMAIL',
                                    cls: 'bg-[#0a261d] border-[#114232] text-[#34d399]',
                                  }
                                : {
                                    label: 'GUEST',
                                    cls: 'bg-[#162032] border-[#334155] text-[#94a3b8]',
                                  };

                          return (
                            <tr
                              key={u.uid}
                              className={`min-h-[60px] hover:bg-[#131c2e]/70 transition-colors ${
                                u.isSuspended ? 'opacity-65' : ''
                              }`}
                            >
                              {/* Avatar + Username + Email + Auth Badge */}
                              <td className="py-2.5 pr-3">
                                <div className="flex items-start gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => openGrantModalForUser(u)}
                                    title={`Mở bảng quản lý ${u.username}`}
                                    className="w-9 h-9 rounded-lg bg-[#090d16] border border-[#334155] hover:border-[#f59e0b] flex items-center justify-center text-[12px] font-bold text-[#f59e0b] shrink-0 mt-0.5 cursor-pointer"
                                  >
                                    {initials}
                                  </button>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openGrantModalForUser(u)}
                                        className="text-[#f8fafc] font-semibold hover:text-[#f59e0b] transition-colors text-left cursor-pointer"
                                      >
                                        {u.username}
                                      </button>
                                      <span
                                        className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-num font-semibold ${authBadge.cls}`}
                                      >
                                        {authBadge.label}
                                      </span>
                                      {u.isAdmin && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#291e09] border border-[#f59e0b]/50 text-[10px] font-semibold text-[#fbbf24]">
                                          [ADMIN]
                                        </span>
                                      )}
                                      {u.isSuspended && (
                                        <span className="px-1.5 py-0.5 rounded bg-[#2a1215] border border-[#ef4444]/60 text-[10px] font-semibold text-[#f87171]">
                                          ĐÃ KHÓA
                                        </span>
                                      )}
                                      {u.hasFutureSightHaki && (
                                        <span
                                          title="Đã mở Haki Quan Sát Cấp Cao · Thấu Thị Tương Lai"
                                          className="px-1.5 py-0.5 rounded bg-[#2b0f24] border border-[#e11d48]/50 text-[10px] font-medium text-[#fb7185]"
                                        >
                                          Haki Thấu Thị
                                        </span>
                                      )}
                                    </div>

                                    {u.email && (
                                      <div className="text-[12px] text-[#cbd5e1] font-mono-num mt-0.5 truncate max-w-[260px]">
                                        {u.email}
                                      </div>
                                    )}

                                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#94a3b8] font-mono-num">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          copyText(
                                            u.uid,
                                            `uid_${u.uid}`,
                                            `Đã sao chép UID ${u.uid}`
                                          )
                                        }
                                        className="hover:text-[#f8fafc] inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <span>UID: {u.uid.slice(0, 14)}</span>
                                        <Copy className="w-2.5 h-2.5" />
                                      </button>
                                      <span>· Tướng đại diện: {showcaseHero.name}</span>
                                      {u.updatedAt && (
                                        <span>· {fmtShortDateTime(u.updatedAt)}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* Account Level 1..100 */}
                              <td className="py-2.5 px-2 text-center font-mono-num whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    u.accountLevel >= 100
                                      ? 'bg-[#291e09] border-[#f59e0b]/60 text-[#fbbf24]'
                                      : 'bg-[#090d16] border-[#334155] text-[#f8fafc]'
                                  }`}
                                >
                                  LV. {u.accountLevel}/100
                                </span>
                                <div className="text-[11px] text-[#94a3b8] mt-0.5">
                                  {fmtInt(u.wins)}W / {fmtInt(u.matchesPlayed)} trận
                                </div>
                              </td>

                              {/* Rank & Bounty */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <div className="text-[#f8fafc] font-medium">
                                  {fmtInt(u.bountyElo)} ฿
                                </div>
                                <div className="text-[11px] text-[#f59e0b] font-sans font-medium">
                                  {u.rankTier}
                                </div>
                              </td>

                              {/* Diamonds */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <div className="text-[#38bdf8] font-semibold">
                                  💎 {fmtInt(u.diamonds)}
                                </div>
                                {u.sHeroTickets > 0 && (
                                  <div className="text-[11px] text-[#fbbf24]">
                                    +{fmtInt(u.sHeroTickets)} Vé S
                                  </div>
                                )}
                              </td>

                              {/* Gold */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap text-[#fbbf24]">
                                <CoinMark /> {fmtInt(u.gold)}
                              </td>

                              {/* VIP */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                                    u.vipLevel > 0 || u.isVipActive
                                      ? 'bg-[#291e09] border border-[#f59e0b]/40 text-[#fbbf24]'
                                      : 'text-[#94a3b8]'
                                  }`}
                                >
                                  VIP {u.vipLevel}
                                </span>
                                {u.totalPaidVnd > 0 && (
                                  <div className="text-[11px] text-[#34d399] mt-0.5">
                                    {fmtVnd(u.totalPaidVnd)}
                                  </div>
                                )}
                              </td>

                              {/* X / 42 Fighters */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <div
                                  className={
                                    u.ownedFightersCount >= TOTAL_FIGHTERS_COUNT
                                      ? 'text-[#34d399] font-semibold'
                                      : 'text-[#f8fafc] font-medium'
                                  }
                                >
                                  {fmtInt(u.ownedFightersCount)}
                                  <span className="text-[#94a3b8]">/{TOTAL_FIGHTERS_COUNT} Tướng</span>
                                </div>
                                <div className="text-[11px] text-[#94a3b8]">
                                  {u.unlockedRuneRings * 6}/18 Ô Ngọc
                                </div>
                              </td>

                              {/* Y / 103 Skins + Ships + Pets */}
                              <td className="py-2.5 pl-2 text-right font-mono-num whitespace-nowrap">
                                <div
                                  className={
                                    u.ownedSkinsCount >= TOTAL_SKINS_COUNT
                                      ? 'text-[#fbbf24] font-semibold'
                                      : 'text-[#f8fafc]'
                                  }
                                >
                                  {fmtInt(u.ownedSkinsCount)}
                                  <span className="text-[#94a3b8]">/{TOTAL_SKINS_COUNT} Skin</span>
                                </div>
                                <div className="text-[11px] text-[#94a3b8]">
                                  {fmtInt(u.ownedShipsCount)}/{TOTAL_SHIPS_COUNT} Tàu ·{' '}
                                  {fmtInt(u.ownedPetsCount)}/{TOTAL_PETS_COUNT} Pet
                                </div>
                              </td>

                              {/* Action Button */}
                              <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openGrantModalForUser(u)}
                                  className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] text-[#090d16] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                                >
                                  <Settings className="w-3.5 h-3.5 shrink-0" />
                                  <span>Quản Lý / Tặng Quà</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* ==================== INTERACTIVE PER-ACCOUNT INSPECTOR & GOD-MODE MANAGER DRAWER ==================== */}
      {grantModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setGrantModalOpen(false)}
        >
          <div
            className="w-full max-w-[980px] max-h-[93vh] bg-[#0f1624] border border-[#334155] rounded-xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Drawer Header & Live Account Summary */}
            <div className="px-5 py-4 bg-[#090d16] border-b border-[#1e293b] shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                      <Crown className="w-5 h-5 text-[#f59e0b] shrink-0" />
                      <span>
                        {grantSelectedUser
                          ? `Quản Lý Tài Khoản: ${grantSelectedUser.username}`
                          : 'Quản Lý & Cấp Phát Theo UID / Email / Tên'}
                      </span>
                    </h2>
                    {grantSelectedUser && (
                      <>
                        <span className="px-2 py-0.5 rounded bg-[#162032] border border-[#334155] text-[11px] font-mono-num text-[#38bdf8]">
                          {grantSelectedUser.authType}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#291e09] border border-[#f59e0b]/40 text-[11px] font-mono-num font-semibold text-[#fbbf24]">
                          LV. {grantSelectedUser.accountLevel}/100
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#0a261d] border border-[#114232] text-[11px] font-mono-num text-[#34d399]">
                          VIP {grantSelectedUser.vipLevel}/{MAX_VIP_LEVEL}
                        </span>
                        {grantSelectedUser.isSuspended && (
                          <span className="px-2 py-0.5 rounded bg-[#2a1215] border border-[#ef4444] text-[11px] font-semibold text-[#f87171]">
                            ĐANG TẠM KHÓA
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {grantSelectedUser ? (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#94a3b8] font-mono-num">
                      <span>UID: {grantSelectedUser.uid}</span>
                      {grantSelectedUser.email && <span>· Email: {grantSelectedUser.email}</span>}
                      <span>· Mã mời: {grantSelectedUser.referralCode}</span>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#94a3b8] mt-1">
                      Nhập UID, Email đăng nhập, Tên Thuyền Trưởng hoặc chọn tài khoản bên dưới để mở khóa tướng, tặng Kim Cương và chỉnh sửa trực tiếp.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setGrantModalOpen(false)}
                  aria-label="Đóng bảng quản lý"
                  className="p-1.5 rounded-md border border-[#334155] text-[#94a3b8] hover:text-[#f8fafc] hover:border-[#475569] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Live Account Balance & Collection Strip */}
              {grantSelectedUser ? (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Kim Cương</div>
                    <div className="text-[14px] font-semibold text-[#38bdf8] font-mono-num">
                      💎 {fmtInt(grantSelectedUser.diamonds)}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Vàng (Berry)</div>
                    <div className="text-[14px] font-semibold text-[#fbbf24] font-mono-num">
                      <CoinMark /> {fmtInt(grantSelectedUser.gold)}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Truy Nã · {grantSelectedUser.rankTier}</div>
                    <div className="text-[13px] font-semibold text-[#f8fafc] font-mono-num truncate">
                      {fmtInt(grantSelectedUser.bountyElo)} ฿
                    </div>
                  </div>
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Tướng Sở Hữu</div>
                    <div className="text-[14px] font-semibold text-[#34d399] font-mono-num">
                      ⚔️ {fmtInt(grantSelectedUser.ownedFightersCount)}/{TOTAL_FIGHTERS_COUNT}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Trang Phục 3D</div>
                    <div className="text-[14px] font-semibold text-[#f8fafc] font-mono-num">
                      👕 {fmtInt(grantSelectedUser.ownedSkinsCount)}/{TOTAL_SKINS_COUNT}
                    </div>
                  </div>
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] px-2.5 py-1.5">
                    <div className="text-[11px] text-[#94a3b8]">Tàu · Pet · Vé S</div>
                    <div className="text-[13px] font-semibold text-[#f8fafc] font-mono-num">
                      {grantSelectedUser.ownedShipsCount}/{TOTAL_SHIPS_COUNT} Tàu ·{' '}
                      {grantSelectedUser.ownedPetsCount} Pet · {grantSelectedUser.sHeroTickets} Vé
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={grantTargetInput}
                    onChange={(e) => setGrantTargetInput(e.target.value)}
                    placeholder="Nhập UID, Email, Tên Thuyền Trưởng hoặc Mã Mời..."
                    className="flex-1 h-9 px-3 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = usersList.find((u) => u.uid === e.target.value);
                      if (picked) openGrantModalForUser(picked);
                    }}
                    className="h-9 px-3 rounded-md bg-[#0f1624] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                  >
                    <option value="">— Hoặc chọn nhanh tài khoản trong danh sách —</option>
                    {usersList.slice(0, 100).map((u) => (
                      <option key={u.uid} value={u.uid}>
                        [{u.authType}] {u.username} {u.email ? `(${u.email})` : `(${u.uid.slice(0, 10)})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Instant In-Drawer Applied Confirmation Banner */}
              {drawerNotice && (
                <div
                  className={`mt-3 rounded-md px-3 py-2 text-[12.5px] flex items-center justify-between gap-2 border ${
                    drawerNotice.tone === 'success'
                      ? 'bg-[#0a261d] border-[#10b981]/50 text-[#34d399]'
                      : 'bg-[#2a1215] border-[#ef4444]/50 text-[#f87171]'
                  }`}
                >
                  <span className="font-medium">{drawerNotice.message}</span>
                  <button
                    type="button"
                    onClick={() => setDrawerNotice(null)}
                    className="opacity-75 hover:opacity-100"
                    aria-label="Đóng thông báo"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable 5-Section Per-Account Management Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* SECTION 1: ⚡ TẶNG NHANH 1 CHẠM (QUICK PRESETS) */}
              <section className="rounded-lg bg-[#090d16] border border-[#1e293b] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-[14px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#f59e0b]" />
                    <span>1. Tặng Nhanh 1 Chạm (Áp dụng ngay lập tức)</span>
                  </h3>
                  <span className="text-[11px] text-[#94a3b8]">
                    Nhấn nút bất kỳ để cộng thẳng vào tài khoản đang chọn
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() => void executeAccountAction({ diamonds: 500 }, 'q_kc500')}
                    className="h-8 px-3 rounded-md border border-[#38bdf8]/40 bg-[#0c233b] hover:bg-[#123354] disabled:opacity-50 text-[12px] font-semibold text-[#7dd3fc] font-mono-num cursor-pointer"
                  >
                    💎 +500 KC
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() => void executeAccountAction({ diamonds: 5000 }, 'q_kc5000')}
                    className="h-8 px-3 rounded-md border border-[#38bdf8]/60 bg-[#0c233b] hover:bg-[#123354] disabled:opacity-50 text-[12px] font-semibold text-[#38bdf8] font-mono-num cursor-pointer"
                  >
                    💎 +5,000 KC
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() => void executeAccountAction({ gold: 50000 }, 'q_gold50k')}
                    className="h-8 px-3 rounded-md border border-[#f59e0b]/40 bg-[#291e09] hover:bg-[#3b2b0d] disabled:opacity-50 text-[12px] font-semibold text-[#fbbf24] font-mono-num cursor-pointer"
                  >
                    <CoinMark /> +50,000 Vàng
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction({ setBountyElo: 3_050_000_000 }, 'q_yonko')
                    }
                    className="h-8 px-3 rounded-md border border-[#a855f7]/50 bg-[#211136] hover:bg-[#2f184d] disabled:opacity-50 text-[12px] font-semibold text-[#d8b4fe] font-mono-num cursor-pointer"
                  >
                    🏴‍☠️ Đặt 3.05 Tỷ ฿ (Lên Tứ Hoàng)
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() => void executeAccountAction({ setAccountLevel: 100 }, 'q_lv100')}
                    className="h-8 px-3 rounded-md border border-[#f59e0b]/60 bg-[#291e09] hover:bg-[#3b2b0d] disabled:opacity-50 text-[12px] font-semibold text-[#fbbf24] font-mono-num cursor-pointer"
                  >
                    ⭐ Đặt Max Lv. 100
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction({ setVipLevel: MAX_VIP_LEVEL }, 'q_max_vip12')
                    }
                    className="h-8 px-3 rounded-md border border-[#f43f5e]/65 bg-[#2d0a1a] hover:bg-[#451028] disabled:opacity-50 text-[12px] font-bold text-[#fda4af] font-mono-num cursor-pointer"
                  >
                    👑 Đặt Max VIP 12
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction({ vipDays: 30, vipPoints: 350 }, 'q_vip30')
                    }
                    className="h-8 px-3 rounded-md border border-[#10b981]/50 bg-[#0a261d] hover:bg-[#0f382b] disabled:opacity-50 text-[12px] font-semibold text-[#34d399] cursor-pointer"
                  >
                    👑 +30 Ngày VIP
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction({ grantFutureSightHaki: true }, 'q_haki')
                    }
                    className="h-8 px-3 rounded-md border border-[#e11d48]/50 bg-[#2b0f24] hover:bg-[#3d1533] disabled:opacity-50 text-[12px] font-semibold text-[#fb7185] cursor-pointer"
                  >
                    👁️ Mở Haki Quan Sát Cấp Cao
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction(
                        { unlockAllFighters: true, maxAllAwakenTiers: true },
                        'q_all_heroes'
                      )
                    }
                    className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-50 text-[12px] font-bold text-[#090d16] cursor-pointer"
                  >
                    ⚡ Mở Full 42 Tướng + Max Biến Hình
                  </button>
                  <button
                    type="button"
                    disabled={grantSubmitting}
                    onClick={() =>
                      void executeAccountAction(
                        { unlockAllSkins: true, unlockAllShipsMax: true },
                        'q_all_skins_ships'
                      )
                    }
                    className="h-8 px-3 rounded-md bg-[#10b981] hover:bg-[#34d399] disabled:opacity-50 text-[12px] font-bold text-[#090d16] cursor-pointer"
                  >
                    👑 Mở Full 103 Skin + 8 Tàu Lv.10
                  </button>
                </div>
              </section>

              {/* SECTION 2: 💎 ĐIỀU CHỈNH KIM CƯƠNG, VÀNG, TRUY NÃ, CẤP ĐỘ (LV.1–100) & VIP */}
              <section className="rounded-lg bg-[#090d16] border border-[#1e293b] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-[14px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#38bdf8]" />
                    <span>2. Điều Chỉnh Kim Cương, Vàng, Truy Nã, Cấp Độ (Lv.1–100) &amp; VIP</span>
                  </h3>

                  <div className="inline-flex rounded-md border border-[#334155] bg-[#0f1624] p-0.5 text-[12px]">
                    <button
                      type="button"
                      onClick={() => setCurrencyMode('DELTA')}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        currencyMode === 'DELTA'
                          ? 'bg-[#1e293b] text-[#f59e0b] font-semibold'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      Cộng / Trừ (±)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrencyMode('EXACT');
                        if (grantSelectedUser) {
                          setGrantDiamonds(grantSelectedUser.diamonds);
                          setGrantGold(grantSelectedUser.gold);
                          setGrantBountyVal(grantSelectedUser.bountyElo);
                          setGrantRankedRpVal(grantSelectedUser.rankedRp);
                          setGrantAccountLevel(grantSelectedUser.accountLevel);
                        }
                      }}
                      className={`px-2.5 py-1 rounded cursor-pointer ${
                        currencyMode === 'EXACT'
                          ? 'bg-[#1e293b] text-[#38bdf8] font-semibold'
                          : 'text-[#94a3b8] hover:text-[#f8fafc]'
                      }`}
                    >
                      Đặt Chính Xác (=)
                    </button>
                  </div>
                </div>

                <form onSubmit={handleCurrencyAndProgressionSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        {currencyMode === 'EXACT' ? 'Đặt Kim Cương (=)' : 'Kim Cương (±)'}
                      </label>
                      <input
                        type="number"
                        step={50}
                        value={grantDiamonds}
                        onChange={(e) => setGrantDiamonds(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#38bdf8] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        {currencyMode === 'EXACT' ? 'Đặt Vàng (=)' : 'Vàng (±)'}
                      </label>
                      <input
                        type="number"
                        step={1000}
                        value={grantGold}
                        onChange={(e) => setGrantGold(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#fbbf24] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        {currencyMode === 'EXACT' ? 'Đặt Truy Nã Beri (=)' : 'Truy Nã (± Beri)'}
                      </label>
                      <input
                        type="number"
                        step={10_000_000}
                        value={grantBountyVal}
                        onChange={(e) => setGrantBountyVal(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        Đặt Cấp Độ (1–100, 0 = Giữ nguyên)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={grantAccountLevel}
                        onChange={(e) => setGrantAccountLevel(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
                    <div>
                      <label className="block text-[11.5px] text-[#fbbf24] font-semibold mb-1">
                        Đặt Cấp VIP (0–12)
                      </label>
                      <select
                        value={grantSetVipLevel}
                        onChange={(e) => setGrantSetVipLevel(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#f59e0b]/45 text-[12.5px] text-[#fbbf24] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      >
                        <option value="">— Giữ nguyên cấp VIP —</option>
                        {VIP_TIERS_CATALOG.map((tier) => (
                          <option key={tier.level} value={String(tier.level)}>
                            VIP {tier.level} · {tier.titleVi.replace(/^VIP\s*\d+\s*/i, '')} (
                            {tier.minVipPoints.toLocaleString('en-US')} PTS)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        Cộng Ngày Thẻ Tháng VIP (+Ngày)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={30}
                        value={grantVipDays}
                        onChange={(e) => setGrantVipDays(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#34d399] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        Cộng Điểm VIP (+Điểm)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={grantVipPoints}
                        onChange={(e) => setGrantVipPoints(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11.5px] text-[#94a3b8] mb-1">
                        {currencyMode === 'EXACT' ? 'Đặt Vé Quay Tướng S (=)' : 'Vé Quay Tướng S (±)'}
                      </label>
                      <input
                        type="number"
                        value={grantSHeroTickets}
                        onChange={(e) => setGrantSHeroTickets(Number(e.target.value) || 0)}
                        className="w-full h-9 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[13px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      />
                    </div>
                    <div>
                      <button
                        type="submit"
                        disabled={grantSubmitting}
                        className="w-full h-9 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-50 text-[#090d16] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span>
                          {activeActionKey === 'currency_form'
                            ? 'Đang cập nhật...'
                            : 'Áp Dụng Tiền Tệ & VIP'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Direct 1-Tap VIP 0 -> VIP 12 Instant Level Setter Strip */}
                  <div className="pt-2 border-t border-[#1e293b]/80 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#94a3b8] mr-1">
                      Đặt nhanh Cấp VIP (0–12):
                    </span>
                    {VIP_TIERS_CATALOG.map((tier) => {
                      const isCurrentVip = grantSelectedUser?.vipLevel === tier.level;
                      return (
                        <button
                          key={`quick-vip-${tier.level}`}
                          type="button"
                          disabled={grantSubmitting}
                          title={`${tier.titleVi} (${tier.minVipPoints.toLocaleString('en-US')} Điểm VIP)`}
                          onClick={() =>
                            void executeAccountAction(
                              { setVipLevel: tier.level },
                              `q_set_vip_${tier.level}`
                            )
                          }
                          className={`h-7 px-2 rounded border text-[11px] font-mono-num font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                            isCurrentVip
                              ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-[#fde047]'
                              : tier.level === MAX_VIP_LEVEL
                                ? 'border-[#f43f5e]/55 bg-[#2d0a1a] hover:bg-[#451028] text-[#fda4af]'
                                : 'border-[#334155] bg-[#0f1624] hover:border-[#f59e0b]/60 text-[#cbd5e1] hover:text-[#f8fafc]'
                          }`}
                        >
                          VIP {tier.level}
                        </button>
                      );
                    })}
                  </div>
                </form>
              </section>

              {/* SECTION 3: ⚔️ QUẢN LÝ 42 TƯỚNG CỦA TÀI KHOẢN (VISUAL GRID) */}
              <section className="rounded-lg bg-[#090d16] border border-[#1e293b] p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-3">
                  <div>
                    <h3 className="text-[14px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                      <Swords className="w-4 h-4 text-[#f59e0b]" />
                      <span>
                        3. Quản Lý 42 Tướng Của Tài Khoản (Đang sở hữu{' '}
                        <span className="text-[#34d399] font-mono-num">
                          {grantSelectedUser?.ownedFightersCount ?? 0}/{TOTAL_FIGHTERS_COUNT}
                        </span>
                        )
                      </span>
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={grantSubmitting}
                      onClick={() =>
                        void executeAccountAction({ unlockAllFighters: true }, 'unlock_all_42')
                      }
                      className="h-8 px-3 rounded-md bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-50 text-[#090d16] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở Full 42 Tướng</span>
                    </button>
                    <button
                      type="button"
                      disabled={grantSubmitting}
                      onClick={() =>
                        void executeAccountAction({ maxAllAwakenTiers: true }, 'max_awaken_all')
                      }
                      className="h-8 px-3 rounded-md border border-[#a855f7]/60 bg-[#211136] hover:bg-[#2f184d] disabled:opacity-50 text-[#e9d5ff] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Mở Full 4 Tầng Thức Tỉnh</span>
                    </button>
                  </div>
                </div>

                {/* Tier Filter Pills & Hero Search */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <div className="inline-flex flex-wrap rounded-md border border-[#334155] bg-[#0f1624] p-0.5 text-[11.5px]">
                    {(
                      [
                        { id: 'ALL', label: `Tất Cả (${TOTAL_FIGHTERS_COUNT})` },
                        { id: 'SSS+', label: 'SSS+' },
                        { id: 'SSS', label: 'SSS' },
                        { id: 'SS', label: 'SS' },
                        { id: 'S', label: 'S' },
                        { id: 'A_C', label: 'A – C' },
                        { id: 'LOCKED', label: 'Chưa Mở Khóa' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setHeroGridTierFilter(t.id)}
                        className={`px-2.5 py-1 rounded cursor-pointer ${
                          heroGridTierFilter === t.id
                            ? 'bg-[#1e293b] text-[#f59e0b] font-semibold'
                            : 'text-[#94a3b8] hover:text-[#f8fafc]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={heroGridSearch}
                    onChange={(e) => setHeroGridSearch(e.target.value)}
                    placeholder="Lọc tên tướng (Luffy, Roger, Loki, Shanks...)"
                    className="h-8 px-2.5 rounded-md bg-[#0f1624] border border-[#334155] text-[12px] text-[#f8fafc] sm:w-[250px] focus:outline-none focus:border-[#f59e0b]"
                  />
                </div>

                {/* 42-Hero Interactive Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {filteredHeroOptions.map((hero) => {
                    const isOwned = Boolean(grantSelectedUser?.ownedFighters.includes(hero.id));
                    const awakenTier = grantSelectedUser?.maxAwakenTiersByFighter?.[hero.id] ?? 1;
                    const isMaxAwakened = awakenTier >= 5;
                    const tierColor =
                      hero.tier === 'SSS+'
                        ? 'text-[#fbbf24] border-[#f59e0b]/60 bg-[#291e09]'
                        : hero.tier === 'SSS'
                          ? 'text-[#f87171] border-[#ef4444]/50 bg-[#2a1215]'
                          : hero.tier === 'SS'
                            ? 'text-[#d8b4fe] border-[#a855f7]/50 bg-[#211136]'
                            : hero.tier === 'S'
                              ? 'text-[#7dd3fc] border-[#38bdf8]/50 bg-[#0c233b]'
                              : 'text-[#94a3b8] border-[#334155] bg-[#162032]';

                    return (
                      <div
                        key={hero.id}
                        className={`rounded-md border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                          isOwned
                            ? 'bg-[#0b1d19] border-[#114232]'
                            : 'bg-[#0f1624] border-[#1e293b] hover:border-[#334155]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-num font-bold shrink-0 ${tierColor}`}
                            >
                              {hero.tier}
                            </span>
                            <span className="text-[12.5px] font-semibold text-[#f8fafc] truncate">
                              {hero.name}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#94a3b8] truncate">
                            <span className="truncate">{hero.epithet}</span>
                            {isOwned && isMaxAwakened && (
                              <span className="text-[#fbbf24] font-semibold shrink-0">
                                · Max 4 Tầng ★
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {isOwned ? (
                            <>
                              <span className="px-2 py-0.5 rounded bg-[#0a261d] border border-[#10b981]/40 text-[11px] font-semibold text-[#34d399]">
                                ĐÃ CÓ ✓
                              </span>
                              {!isMaxAwakened && (
                                <button
                                  type="button"
                                  disabled={grantSubmitting}
                                  title="Mở tối đa 4 tầng biến hình / thức tỉnh cho tướng này"
                                  onClick={() =>
                                    void executeAccountAction(
                                      { awakenFighterId: hero.id },
                                      `awaken_${hero.id}`
                                    )
                                  }
                                  className="h-6 px-1.5 rounded border border-[#a855f7]/50 bg-[#211136] hover:bg-[#2f184d] text-[10.5px] font-medium text-[#e9d5ff] cursor-pointer"
                                >
                                  Max ★
                                </button>
                              )}
                              {hero.id !== 'luffy' && (
                                <button
                                  type="button"
                                  disabled={grantSubmitting}
                                  title="Thu hồi tướng này khỏi tài khoản"
                                  onClick={() =>
                                    void executeAccountAction(
                                      { revokeFighterId: hero.id },
                                      `revoke_${hero.id}`
                                    )
                                  }
                                  className="h-6 px-1.5 rounded border border-[#334155] hover:border-[#ef4444] text-[10.5px] text-[#94a3b8] hover:text-[#f87171] cursor-pointer"
                                >
                                  Khóa
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={grantSubmitting}
                              onClick={() =>
                                void executeAccountAction(
                                  { fighterId: hero.id },
                                  `hero_${hero.id}`
                                )
                              }
                              className="h-7 px-2.5 rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-50 text-[#090d16] text-[11.5px] font-semibold cursor-pointer"
                            >
                              {activeActionKey === `hero_${hero.id}`
                                ? 'Đang mở...'
                                : '+ Mở Khóa Ngay'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* SECTION 4: 👕 TRANG PHỤC 3D, CHIẾN HẠM, THÚ CƯNG & BÍ KÍP HAKI */}
              <section className="rounded-lg bg-[#090d16] border border-[#1e293b] p-4 space-y-4">
                <h3 className="text-[14px] font-semibold text-[#f8fafc] inline-flex items-center gap-2">
                  <Ship className="w-4 h-4 text-[#34d399]" />
                  <span>4. Trang Phục 3D (103 Skin), Chiến Hạm (Lv.1–10), Thú Cưng &amp; Bí Kíp Haki</span>
                </h3>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {/* 4A. 103 3D Outfits */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#f8fafc]">
                        👕 Trang Phục 3D ({grantSelectedUser?.ownedSkinsCount ?? 1}/{TOTAL_SKINS_COUNT})
                      </span>
                      <button
                        type="button"
                        disabled={grantSubmitting}
                        onClick={() =>
                          void executeAccountAction({ unlockAllSkins: true }, 'all_skins')
                        }
                        className="text-[11px] font-semibold text-[#f59e0b] hover:underline cursor-pointer"
                      >
                        Mở Full 103 Skin
                      </button>
                    </div>
                    <input
                      type="text"
                      value={skinSearchQuery}
                      onChange={(e) => setSkinSearchQuery(e.target.value)}
                      placeholder="Tìm skin (Wano, Egghead, Gear 5...)"
                      className="w-full h-8 px-2.5 rounded bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                    />
                    <select
                      value={grantSkinId}
                      onChange={(e) => setGrantSkinId(e.target.value)}
                      className="w-full h-8 px-2 rounded bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                    >
                      <option value="">— Chọn Trang Phục 3D ({filteredSkinOptions.length}) —</option>
                      {filteredSkinOptions.map((sk) => {
                        const owned = grantSelectedUser?.ownedSkins.includes(sk.id);
                        return (
                          <option key={sk.id} value={sk.id}>
                            [{sk.rarity}] {sk.name} — {sk.targetFighterName}
                            {owned ? ' ✓ Đã có' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      disabled={grantSubmitting || !grantSkinId}
                      onClick={() =>
                        void executeAccountAction({ skinId: grantSkinId }, 'single_skin')
                      }
                      className="w-full h-8 rounded bg-[#1e293b] hover:bg-[#334155] disabled:opacity-50 text-[12px] font-semibold text-[#f8fafc] cursor-pointer"
                    >
                      Tặng Trang Phục Đã Chọn
                    </button>
                  </div>

                  {/* 4B. 8 Flagships Lv.1-10 */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#f8fafc]">
                        🚢 Chiến Hạm ({grantSelectedUser?.ownedShipsCount ?? 1}/{TOTAL_SHIPS_COUNT})
                      </span>
                      <button
                        type="button"
                        disabled={grantSubmitting}
                        onClick={() =>
                          void executeAccountAction({ unlockAllShipsMax: true }, 'all_ships')
                        }
                        className="text-[11px] font-semibold text-[#34d399] hover:underline cursor-pointer"
                      >
                        Mở Full 8 Tàu Lv.10
                      </button>
                    </div>
                    <select
                      value={grantShipId}
                      onChange={(e) => setGrantShipId(e.target.value)}
                      className="w-full h-8 px-2 rounded bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                    >
                      <option value="">— Chọn Chiến Hạm Hải Tặc —</option>
                      {SHIP_GRANT_OPTIONS.map((s) => {
                        const curLv = grantSelectedUser?.shipLevels?.[s.id];
                        return (
                          <option key={s.id} value={s.id}>
                            [{s.tier}] {s.name}
                            {curLv ? ` (Đang Lv.${curLv})` : ''}
                          </option>
                        );
                      })}
                    </select>
                    <div className="flex items-center gap-2">
                      <select
                        value={grantShipLevel}
                        onChange={(e) => setGrantShipLevel(Number(e.target.value) || 10)}
                        className="h-8 px-2 rounded bg-[#090d16] border border-[#334155] text-[12px] text-[#fbbf24] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                      >
                        {Array.from({ length: MAX_SHIP_UPGRADE_LEVEL }, (_, idx) => idx + 1).map(
                          (lv) => (
                            <option key={lv} value={lv}>
                              Cấp Tàu Lv.{lv}
                            </option>
                          )
                        )}
                      </select>
                      <button
                        type="button"
                        disabled={grantSubmitting || !grantShipId}
                        onClick={() =>
                          void executeAccountAction(
                            { shipId: grantShipId, shipLevel: grantShipLevel },
                            'single_ship'
                          )
                        }
                        className="flex-1 h-8 rounded bg-[#1e293b] hover:bg-[#334155] disabled:opacity-50 text-[12px] font-semibold text-[#f8fafc] cursor-pointer"
                      >
                        Mở / Nâng Cấp Tàu
                      </button>
                    </div>
                    {grantSelectedUser && (
                      <div className="text-[11px] text-[#94a3b8] truncate">
                        Đang dùng:{' '}
                        <span className="text-[#f8fafc] font-medium">
                          {
                            (
                              SHIPS_CATALOG[
                                (isValidShipId(grantSelectedUser.equippedShipId)
                                  ? grantSelectedUser.equippedShipId
                                  : DEFAULT_STARTER_SHIP_ID) as ShipId
                              ] ?? SHIPS_CATALOG[DEFAULT_STARTER_SHIP_ID]
                            ).name
                          }
                        </span>{' '}
                        (Lv.
                        {grantSelectedUser.shipLevels[grantSelectedUser.equippedShipId] ?? 1})
                      </div>
                    )}
                  </div>

                  {/* 4C. 10 Companion Pets */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold text-[#f8fafc]">
                        🐾 Thú Cưng 3D ({grantSelectedUser?.ownedPetsCount ?? 0}/{TOTAL_PETS_COUNT})
                      </span>
                      <button
                        type="button"
                        disabled={grantSubmitting}
                        onClick={() =>
                          void executeAccountAction({ unlockAllPets: true }, 'all_pets')
                        }
                        className="text-[11px] font-semibold text-[#38bdf8] hover:underline cursor-pointer"
                      >
                        Mở Full 10 Pet
                      </button>
                    </div>
                    <select
                      value={grantPetId}
                      onChange={(e) => setGrantPetId(e.target.value)}
                      className="w-full h-8 px-2 rounded bg-[#090d16] border border-[#334155] text-[12px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                    >
                      <option value="">— Chọn Thú Cưng Đồng Hành —</option>
                      {PET_GRANT_OPTIONS.map((p) => {
                        const owned = grantSelectedUser?.ownedPets.includes(p.id);
                        return (
                          <option key={p.id} value={p.id}>
                            [{p.rarity}] {p.nameVi}
                            {owned ? ' ✓ Đã có' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      disabled={grantSubmitting || !grantPetId}
                      onClick={() =>
                        void executeAccountAction({ petId: grantPetId }, 'single_pet')
                      }
                      className="w-full h-8 rounded bg-[#1e293b] hover:bg-[#334155] disabled:opacity-50 text-[12px] font-semibold text-[#f8fafc] cursor-pointer"
                    >
                      Tặng Thú Cưng Đã Chọn
                    </button>
                  </div>
                </div>

                {/* 4D. Haki, Scrolls & 18 Rune Slots */}
                <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-[12px] text-[#94a3b8] space-y-0.5">
                    <div className="text-[#f8fafc] font-medium">
                      Bí Kíp Haki &amp; Bảng Ngọc Bổ Trợ
                    </div>
                    <div>
                      Haki Quan Sát Cấp Cao:{' '}
                      <span
                        className={
                          grantSelectedUser?.hasFutureSightHaki
                            ? 'text-[#34d399] font-semibold'
                            : 'text-[#fbbf24]'
                        }
                      >
                        {grantSelectedUser?.hasFutureSightHaki ? 'ĐÃ MỞ ✓' : 'Chưa mở'}
                      </span>{' '}
                      · Vòng Ngọc:{' '}
                      <span className="text-[#f8fafc] font-mono-num">
                        {grantSelectedUser?.unlockedRuneRings ?? 1}/3 Vòng (
                        {(grantSelectedUser?.unlockedRuneRings ?? 1) * 6}/18 Ô)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={grantSubmitting}
                      onClick={() =>
                        void executeAccountAction({ grantFutureSightHaki: true }, 'haki_scroll')
                      }
                      className="h-8 px-2.5 rounded border border-[#e11d48]/50 bg-[#2b0f24] hover:bg-[#3d1533] disabled:opacity-50 text-[12px] font-medium text-[#fb7185] cursor-pointer"
                    >
                      👁️ Mở Haki Thấu Thị
                    </button>
                    <button
                      type="button"
                      disabled={grantSubmitting}
                      onClick={() =>
                        void executeAccountAction({ unlockAllScrolls: true }, 'all_scrolls')
                      }
                      className="h-8 px-2.5 rounded border border-[#334155] bg-[#090d16] hover:border-[#f59e0b] disabled:opacity-50 text-[12px] font-medium text-[#f8fafc] cursor-pointer"
                    >
                      📜 Mở Full Bí Kíp &amp; Combo
                    </button>
                    <button
                      type="button"
                      disabled={grantSubmitting}
                      onClick={() =>
                        void executeAccountAction({ unlockAllRuneRings: true }, 'all_runes')
                      }
                      className="h-8 px-2.5 rounded border border-[#38bdf8]/50 bg-[#0c233b] hover:bg-[#123354] disabled:opacity-50 text-[12px] font-medium text-[#7dd3fc] cursor-pointer"
                    >
                      💠 Mở Full 18 Ô Ngọc Max
                    </button>
                  </div>
                </div>
              </section>

              {/* SECTION 5: 🔐 BẢO MẬT & QUẢN TRỊ TÀI KHOẢN */}
              <section className="rounded-lg bg-[#090d16] border border-[#1e293b] p-4">
                <h3 className="text-[14px] font-semibold text-[#f8fafc] inline-flex items-center gap-2 mb-3">
                  <ShieldAlert className="w-4 h-4 text-[#f87171]" />
                  <span>
                    5. Bảo Mật Tài Khoản (Đổi Tên, Đặt Lại Mật Khẩu, Khóa &amp; Xóa Vĩnh Viễn TK)
                  </span>
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Rename Captain */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 space-y-2">
                    <label className="block text-[12px] font-medium text-[#f8fafc]">
                      Đổi Tên Thuyền Trưởng (3–24 ký tự)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        maxLength={24}
                        value={renameUsernameInput}
                        onChange={(e) => setRenameUsernameInput(e.target.value)}
                        placeholder="Nhập tên mới..."
                        className="flex-1 min-w-0 h-8 px-2.5 rounded bg-[#090d16] border border-[#334155] text-[12.5px] text-[#f8fafc] focus:outline-none focus:border-[#f59e0b]"
                      />
                      <button
                        type="button"
                        disabled={grantSubmitting || renameUsernameInput.trim().length < 3}
                        onClick={() =>
                          void executeAccountAction(
                            { newUsername: renameUsernameInput.trim() },
                            'rename_user'
                          )
                        }
                        className="h-8 px-3 rounded bg-[#1e293b] hover:bg-[#334155] disabled:opacity-50 text-[12px] font-semibold text-[#f8fafc] shrink-0 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 inline mr-1" />
                        Lưu Tên
                      </button>
                    </div>
                  </div>

                  {/* Reset Password */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 space-y-2">
                    <label className="block text-[12px] font-medium text-[#f8fafc]">
                      Đặt Lại Mật Khẩu Mới (Tối thiểu 6 ký tự)
                    </label>
                    <div className="flex gap-1.5">
                      <div className="relative flex-1 min-w-0">
                        <input
                          type={showResetPassword ? 'text' : 'password'}
                          value={resetPasswordInput}
                          onChange={(e) => setResetPasswordInput(e.target.value)}
                          placeholder="Mật khẩu mới..."
                          className="w-full h-8 pl-2.5 pr-7 rounded bg-[#090d16] border border-[#334155] text-[12.5px] text-[#f8fafc] font-mono-num focus:outline-none focus:border-[#f59e0b]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowResetPassword((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#f8fafc]"
                          aria-label="Hiện/ẩn mật khẩu"
                        >
                          {showResetPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={grantSubmitting || resetPasswordInput.trim().length < 6}
                        onClick={async () => {
                          await executeAccountAction(
                            { newPassword: resetPasswordInput.trim() },
                            'reset_pw'
                          );
                          setResetPasswordInput('');
                        }}
                        className="h-8 px-2.5 rounded bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-50 text-[12px] font-semibold text-[#090d16] shrink-0 cursor-pointer"
                      >
                        Đặt Lại
                      </button>
                    </div>
                  </div>

                  {/* Suspend / Unban Account */}
                  <div className="rounded-md bg-[#0f1624] border border-[#1e293b] p-3 flex flex-col justify-between gap-2">
                    <div className="text-[12px] text-[#f8fafc] font-medium">
                      Trạng Thái Truy Cập:{' '}
                      {grantSelectedUser?.isSuspended ? (
                        <span className="text-[#f87171] font-semibold">Đang Bị Khóa</span>
                      ) : (
                        <span className="text-[#34d399] font-semibold">Đang Hoạt Động</span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={grantSubmitting || Boolean(grantSelectedUser?.isAdmin)}
                      onClick={() =>
                        void executeAccountAction(
                          { isSuspended: !grantSelectedUser?.isSuspended },
                          'toggle_suspend'
                        )
                      }
                      className={`w-full h-8 rounded text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer ${
                        grantSelectedUser?.isSuspended
                          ? 'bg-[#0a261d] border border-[#10b981] text-[#34d399] hover:bg-[#0f382b]'
                          : 'bg-[#2a1215] border border-[#ef4444]/70 text-[#f87171] hover:bg-[#3b181c]'
                      }`}
                    >
                      {grantSelectedUser?.isSuspended ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Mở Khóa Tài Khoản</span>
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5" />
                          <span>Khóa Tài Khoản Này</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Permanently Delete Single Account (with Confirmation & Master Admin Protection) */}
                  <div className="rounded-md bg-[#0f1624] border border-[#4c1d24]/80 p-3 flex flex-col justify-between gap-2">
                    <div className="text-[12px] text-[#fca5a5] font-medium">
                      {grantSelectedUser?.isAdmin
                        ? 'Bảo Vệ Master Admin Hệ Thống'
                        : 'Xóa Vĩnh Viễn Tài Khoản Khỏi DB'}
                    </div>
                    {!grantSelectedUser ? (
                      <span className="text-[11px] text-[#94a3b8]">
                        Chọn 1 tài khoản cụ thể để thao tác xóa.
                      </span>
                    ) : grantSelectedUser.isAdmin ? (
                      <div className="h-8 px-2.5 rounded bg-[#162032] border border-[#334155] text-[11px] text-[#94a3b8] inline-flex items-center justify-center">
                        [ADMIN] Không thể tự xóa
                      </div>
                    ) : confirmDeleteUserUid === grantSelectedUser.uid ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="admin-confirm-delete-user-btn"
                          disabled={deletingUserUid === grantSelectedUser.uid}
                          onClick={() => void handleDeleteUserAccount(grantSelectedUser)}
                          className="flex-1 h-8 px-2 rounded bg-[#ef4444] hover:bg-[#f87171] disabled:opacity-50 text-[#090d16] text-[11.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {deletingUserUid === grantSelectedUser.uid
                              ? 'Đang xóa...'
                              : 'Xác Nhận Xóa'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingUserUid === grantSelectedUser.uid}
                          onClick={() => setConfirmDeleteUserUid(null)}
                          className="h-8 px-2.5 rounded border border-[#334155] bg-[#090d16] text-[11.5px] text-[#cbd5e1] hover:text-[#f8fafc] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid="admin-delete-user-btn"
                        disabled={grantSubmitting}
                        onClick={() => setConfirmDeleteUserUid(grantSelectedUser.uid)}
                        className="w-full h-8 rounded bg-[#2a1215] hover:bg-[#3f181d] border border-[#ef4444] text-[12px] font-semibold text-[#fca5a5] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>🗑️ Xóa TK</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboardPage;
