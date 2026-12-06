import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Coins,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Gem,
  Gift,
  Lock,
  Play,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ACTIVITY_CHEST_THRESHOLDS,
  ALL_FIGHTER_IDS,
  AWAKEN_TIER_COSTS,
  BOUNTY_PASS_CONFIG,
  BOUNTY_PASS_TIERS,
  COSMETIC_ITEMS,
  EXCITEMENT_TIER_ORDER,
  FIGHTER_CATALOG,
  QUEST_TEMPLATES,
  REFERRAL_CONFIG,
  RUNE_CATALOG,
  RUNE_MAX_LEVEL,
  SEVEN_DAY_LOGIN_REWARDS,
  SKILL_SCROLL_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  TOPUP_PACKAGES,
  VIP_MONTHLY_CONFIG,
  getRuneById,
  getRuneLevelMultiplier,
  normalizeRuneSlots,
  type ExcitementTier,
  type FighterId,
  type RuneColor,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import {
  liveOpsClient,
  type ClientUserProfile,
  type CreatedPaymentOrderResponse,
  type CreatedPayPalOrderResponse,
  type LeaderboardEntry,
  type PayPalConfigResponse,
} from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';
import { useI18n } from '../i18n';
import { VIETQR_MB_CONFIG } from '../../shared/vietqrConfig';

export type ActiveLiveOpsModal =
  | null
  | 'ROSTER'
  | 'SHOP_VIP'
  | 'BOUNTY_PASS'
  | 'QUESTS_LOGIN'
  | 'LEADERBOARD';

interface PayPalButtonsInstance {
  render: (container: HTMLElement) => Promise<void>;
  close?: () => Promise<void> | void;
}

interface PayPalButtonsNamespace {
  Buttons: (options: {
    style?: {
      layout?: 'vertical' | 'horizontal';
      color?: 'gold' | 'blue' | 'silver' | 'white' | 'black';
      shape?: 'rect' | 'pill';
      label?: 'paypal' | 'checkout' | 'buynow' | 'pay';
      tagline?: boolean;
      height?: number;
    };
    createOrder: () => Promise<string>;
    onApprove: (data: { orderID?: string }) => Promise<void>;
    onCancel?: () => void;
    onError?: (err: unknown) => void;
  }) => PayPalButtonsInstance;
}

function getWindowPayPal(): PayPalButtonsNamespace | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { paypal?: PayPalButtonsNamespace }).paypal;
}

let paypalScriptPromise: Promise<boolean> | null = null;
let loadedPayPalClientId: string | null = null;

function ensurePayPalJsSdk(clientId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !clientId) {
    return Promise.resolve(false);
  }
  if (getWindowPayPal() && loadedPayPalClientId === clientId) {
    return Promise.resolve(true);
  }
  if (paypalScriptPromise && loadedPayPalClientId === clientId) {
    return paypalScriptPromise;
  }

  loadedPayPalClientId = clientId;
  paypalScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.getElementById('paypal-js-sdk-script') as HTMLScriptElement | null;
    if (existing) {
      existing.remove();
    }
    const script = document.createElement('script');
    script.id = 'paypal-js-sdk-script';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    script.async = true;
    script.onload = () => resolve(Boolean(getWindowPayPal()));
    script.onerror = () => {
      paypalScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return paypalScriptPromise;
}

interface LiveOpsModalsProps {
  activeModal: ActiveLiveOpsModal;
  onClose: () => void;
  onSwitchModal?: (modal: ActiveLiveOpsModal) => void;
  profile: ClientUserProfile | null;
  selectedFighter: FighterId;
  onRequireAuth?: (reasonVi: string, reasonEn: string, afterAuth: () => void) => void;
  onSelectShowcaseFighter: (id: FighterId, skinId?: string) => void;
  onInspectHero?: (id: FighterId) => void;
  onTestShowcaseAwaken?: () => void;
}

const MODAL_NAV_ITEMS: Array<{ id: Exclude<ActiveLiveOpsModal, null>; label: string }> = [
  { id: 'ROSTER', label: 'Kho Tướng & Skin' },
  { id: 'SHOP_VIP', label: 'Cửa Hàng & PayPal' },
  { id: 'BOUNTY_PASS', label: 'Bounty Pass' },
  { id: 'QUESTS_LOGIN', label: 'Nhiệm Vụ & 7 Ngày' },
  { id: 'LEADERBOARD', label: 'Top 100 Truy Nã' },
];

export const LiveOpsModals: React.FC<LiveOpsModalsProps> = ({
  activeModal,
  onClose,
  onSwitchModal,
  profile,
  selectedFighter,
  onRequireAuth,
  onSelectShowcaseFighter,
  onInspectHero,
  onTestShowcaseAwaken,
}) => {
  const { t, isEn } = useI18n();
  const [tierFilter, setTierFilter] = useState<ExcitementTier | 'ALL'>('ALL');
  const [focusedFighter, setFocusedFighter] = useState<FighterId>(selectedFighter);
  const [shopTab, setShopTab] = useState<'TOPUP' | 'RUNES' | 'SCROLLS' | 'COSMETICS' | 'WHEEL'>('TOPUP');
  const [runeColorFilter, setRuneColorFilter] = useState<RuneColor | 'ALL'>('ALL');
  const [scrollFighterFilter, setScrollFighterFilter] = useState<FighterId | 'ALL'>('ALL');
  const [questTab, setQuestTab] = useState<'QUESTS' | 'LOGIN7' | 'REFERRAL'>('QUESTS');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<CreatedPaymentOrderResponse | null>(null);
  const [activePayPalOrder, setActivePayPalOrder] = useState<CreatedPayPalOrderResponse | null>(null);
  const [paypalConfig, setPaypalConfig] = useState<PayPalConfigResponse | null>(null);
  const [paypalSdkReady, setPaypalSdkReady] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [copiedRef, setCopiedRef] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [useStaticMbQr, setUseStaticMbQr] = useState(false);
  const [bankTxRef, setBankTxRef] = useState('');

  const paypalButtonsContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFocusedFighter(selectedFighter);
  }, [selectedFighter]);

  useEffect(() => {
    setFeedback(null);
    if (activeModal === 'LEADERBOARD') {
      void liveOpsClient
        .fetchLeaderboard()
        .then(setLeaderboard)
        .catch(() => setLeaderboard([]));
    }
    if (activeModal === 'SHOP_VIP') {
      void liveOpsClient
        .fetchPayPalConfig()
        .then((cfg) => {
          setPaypalConfig(cfg);
          if (cfg.configured && cfg.clientId) {
            void ensurePayPalJsSdk(cfg.clientId).then(setPaypalSdkReady);
          } else {
            setPaypalSdkReady(false);
          }
        })
        .catch(() => setPaypalConfig(null));
    }
  }, [activeModal]);

  // Mount Official PayPal Smart Buttons whenever a live PayPal order is created
  useEffect(() => {
    const container = paypalButtonsContainerRef.current;
    if (
      !container ||
      !activePayPalOrder ||
      !activePayPalOrder.livePayPalConfigured ||
      !activePayPalOrder.paypalOrderId ||
      !paypalSdkReady
    ) {
      if (container) {
        container.replaceChildren();
      }
      return;
    }

    const paypalNs = getWindowPayPal();
    if (!paypalNs) return;

    container.replaceChildren();
    const remoteOrderId = activePayPalOrder.paypalOrderId;
    const internalOrderId = activePayPalOrder.order.orderId;

    const buttons = paypalNs.Buttons({
      style: {
        layout: 'horizontal',
        color: 'gold',
        shape: 'rect',
        label: 'paypal',
        tagline: false,
        height: 42,
      },
      createOrder: async () => remoteOrderId,
      onApprove: async (data) => {
        setBusy(true);
        setFeedback(null);
        try {
          await liveOpsClient.capturePayPalOrder(internalOrderId, data.orderID ?? remoteOrderId);
          setActivePayPalOrder(null);
          setFeedback(
            'Thanh toán PayPal thành công! Đã cộng Kim Cương / Đặc quyền VIP vào tài khoản!'
          );
        } catch (err) {
          setFeedback(
            err instanceof Error ? err.message : 'Không thể xác nhận giao dịch PayPal lúc này.'
          );
        } finally {
          setBusy(false);
        }
      },
      onCancel: () => {
        setFeedback('Bạn đã hủy cửa sổ thanh toán PayPal. Đơn hàng vẫn có thể thanh toán lại.');
      },
      onError: () => {
        setFeedback('Không thể khởi tạo phiên thanh toán PayPal trực tiếp.');
      },
    });

    void buttons.render(container);

    return () => {
      if (buttons.close) {
        void buttons.close();
      }
      container.replaceChildren();
    };
  }, [activePayPalOrder, paypalSdkReady]);

  // Poll VietQR order payment status automatically every 6s when an active VietQR order is displayed
  useEffect(() => {
    if (!activeOrder || activeModal !== 'SHOP_VIP') return;
    const timer = window.setInterval(() => {
      void liveOpsClient
        .verifyVietQrOrder(activeOrder.order.orderId)
        .then((res) => {
          if (res.status === 'PAID') {
            setActiveOrder(null);
            setFeedback(res.message);
          }
        })
        .catch(() => {
          // Ignore background poll errors
        });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeOrder, activeModal]);

  if (!activeModal) return null;

  const copyTextValue = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedField(key);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      if (successMessage) setFeedback(successMessage);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Thao tác chưa hoàn tất.');
    } finally {
      setBusy(false);
    }
  };

  const startPayPalOrderDirect = (packageId: string) => {
    void runAction(async () => {
      setActiveOrder(null);
      const created = await liveOpsClient.createPayPalOrder(packageId);
      setActivePayPalOrder(created);
    });
  };

  const startVietQrOrderDirect = (packageId: string) => {
    void runAction(async () => {
      setActivePayPalOrder(null);
      setUseStaticMbQr(false);
      setBankTxRef('');
      const ord = await liveOpsClient.createTopUpOrder(packageId, 'VIETQR');
      setActiveOrder(ord);
    });
  };

  const handleStartPayPalCheckout = (packageId: string) => {
    if (profile?.isGuest !== false && onRequireAuth) {
      onRequireAuth(
        'Vui lòng Đăng nhập hoặc Đăng ký tài khoản Hải Tặc trước khi thanh toán PayPal để bảo vệ Kim Cương & VIP vĩnh viễn!',
        'Please Sign In or Register your Pirate Account before PayPal checkout so your Gems & VIP are permanently protected!',
        () => startPayPalOrderDirect(packageId)
      );
      return;
    }
    startPayPalOrderDirect(packageId);
  };

  const handleStartVietQrCheckout = (packageId: string) => {
    if (profile?.isGuest !== false && onRequireAuth) {
      onRequireAuth(
        'Vui lòng Đăng nhập hoặc Đăng ký tài khoản Hải Tặc trước khi quét mã VietQR MB Bank để lưu Kim Cương vĩnh viễn!',
        'Please Sign In or Register your Pirate Account before VietQR MB Bank transfer so your Gems are permanently saved!',
        () => startVietQrOrderDirect(packageId)
      );
      return;
    }
    startVietQrOrderDirect(packageId);
  };

  const ownedFighters = new Set<FighterId>(['luffy', ...(profile?.ownedFighters ?? [])]);
  const weeklyFree = new Set<FighterId>(profile?.weeklyFreeFighters ?? []);
  const fMeta = FIGHTER_CATALOG[focusedFighter] ?? FIGHTER_CATALOG.luffy;
  const rawLoadout = profile?.loadouts?.[focusedFighter];
  const fLoadout = {
    fighterId: focusedFighter,
    equippedSkinId: rawLoadout?.equippedSkinId ?? 'skin_default',
    equippedSkill1Id: rawLoadout?.equippedSkill1Id ?? 'skill1_default',
    equippedSkill2Id: rawLoadout?.equippedSkill2Id ?? 'skill2_default',
    equippedKoEffectId: rawLoadout?.equippedKoEffectId ?? 'ko_default',
    unlockedMaxAwakenTier:
      rawLoadout?.unlockedMaxAwakenTier ?? (focusedFighter === 'luffy' ? 1 : 0),
    equippedRuneIds: normalizeRuneSlots(
      rawLoadout?.equippedRuneIds ?? [
        'rune_red_starter',
        null,
        'rune_purple_starter',
        null,
        'rune_green_starter',
        null,
      ]
    ),
    equippedScrollIds: rawLoadout?.equippedScrollIds ?? {},
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 pointer-events-auto">
      <div className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0b101d] text-slate-100 shadow-2xl">
        {/* Top Modal Header + Multi-Page Navigation Tabs */}
        <div className="border-b border-white/10 bg-[#0e1628] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-white whitespace-nowrap">
              {activeModal === 'ROSTER' && `Kho Tướng ${ALL_FIGHTER_IDS.length} Đấu Sĩ · Chân Dung, Trang Phục & Kỹ Năng`}
              {activeModal === 'SHOP_VIP' && 'Cửa Hàng Hải Tặc · Ngọc Bổ Trợ, PayPal & Thẻ Tháng VIP'}
              {activeModal === 'BOUNTY_PASS' && `Bounty Pass · ${BOUNTY_PASS_CONFIG.seasonName}`}
              {activeModal === 'QUESTS_LOGIN' && 'Nhiệm Vụ · Điểm Danh 7 Ngày & Chiêu Mộ Hạm Đội'}
              {activeModal === 'LEADERBOARD' && 'Bảng Xếp Hạng Truy Nã Top 100 Đại Hải Trình'}
            </h2>

            <div className="flex items-center gap-4">
              {profile && (
                <div className="hidden sm:flex items-center gap-4 font-mono text-sm font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-amber-300 whitespace-nowrap">
                    <Coins className="h-4 w-4" />
                    {profile.gold.toLocaleString('en-US')} Vàng
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-cyan-300 whitespace-nowrap">
                    <Gem className="h-4 w-4" />
                    {profile.diamonds.toLocaleString('en-US')} KC
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng cửa sổ"
                className="rounded-lg border border-white/15 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {onSwitchModal && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {[
                { id: 'ROSTER' as const, label: t('shop.navRoster') },
                { id: 'SHOP_VIP' as const, label: t('shop.navShop') },
                { id: 'BOUNTY_PASS' as const, label: t('shop.navPass') },
                { id: 'QUESTS_LOGIN' as const, label: t('shop.navQuests') },
                { id: 'LEADERBOARD' as const, label: t('shop.navTop100') },
              ].map((nav) => {
                const isCurrent = activeModal === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => onSwitchModal(nav.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {nav.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Action Feedback Toast Bar */}
        {feedback && (
          <div className="border-b border-amber-500/30 bg-amber-500/15 px-5 py-2.5 text-xs font-semibold text-amber-200">
            {feedback}
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* ==================== 1. 20-FIGHTER ROSTER & CUSTOMIZATION ==================== */}
          {activeModal === 'ROSTER' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 7 cols: Tier Filter + 20 Fighter Portrait Gallery */}
              <div className="lg:col-span-7">
                <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTierFilter('ALL')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      tierFilter === 'ALL'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Tất Cả ({ALL_FIGHTER_IDS.length})
                  </button>
                  {EXCITEMENT_TIER_ORDER.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        tierFilter === t
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      Bậc {t}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {ALL_FIGHTER_IDS.filter(
                    (fid) => tierFilter === 'ALL' || FIGHTER_CATALOG[fid].tier === tierFilter
                  ).map((fid) => {
                    const entry = FIGHTER_CATALOG[fid];
                    const isOwned = ownedFighters.has(fid);
                    const isFreeRot = weeklyFree.has(fid) && !isOwned;
                    const active = focusedFighter === fid;

                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => {
                          setFocusedFighter(fid);
                          if (isOwned || isFreeRot) {
                            onSelectShowcaseFighter(
                              fid,
                              profile?.loadouts?.[fid]?.equippedSkinId ?? 'skin_default'
                            );
                          }
                        }}
                        className={`group relative aspect-[3/4] w-full overflow-hidden rounded-xl border text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                          active
                            ? 'border-amber-400 ring-2 ring-amber-400/50'
                            : 'border-white/15 bg-[#10182b] hover:border-white/35'
                        }`}
                      >
                        <CharacterPortrait
                          id={fid}
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover object-[50%_18%] transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-2.5 pt-2 text-[11px] font-bold">
                          <span className="font-mono text-amber-300 drop-shadow">
                            {entry.tier}
                          </span>
                          {!isOwned && !isFreeRot && (
                            <Lock className="h-3.5 w-3.5 text-slate-300 drop-shadow" />
                          )}
                        </div>
                        <div className="absolute inset-x-0 bottom-0 p-2.5">
                          <div className="truncate text-sm font-bold text-white">
                            {entry.commercialName}
                          </div>
                          <div className="truncate text-[11px] text-slate-300">
                            {isOwned
                              ? 'Đã sở hữu'
                              : isFreeRot
                                ? 'Miễn phí tuần'
                                : `${entry.goldPrice.toLocaleString('en-US')} Vàng · ${entry.diamondPrice} KC`}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 5 cols: Selected Fighter Inspector, Fair Unlock, Sidegrade Skills & 3D Skins */}
              <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#10182b] p-4 lg:col-span-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg border border-amber-400/40 bg-slate-950">
                      <CharacterPortrait id={focusedFighter} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-amber-400">
                        Bậc {fMeta.tier} · {fMeta.archetypeLabel}
                      </div>
                      <h3 className="truncate font-display text-2xl font-bold text-white">
                        {fMeta.commercialName}
                      </h3>
                      <p className="truncate text-xs text-slate-400">{fMeta.epithet}</p>
                    </div>
                  </div>
                  {onTestShowcaseAwaken && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectShowcaseFighter(focusedFighter, fLoadout.equippedSkinId);
                        onTestShowcaseAwaken();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Biến Hình 3D
                    </button>
                  )}
                </div>

                {/* Unlock Fighter CTA (Gold OR Diamonds — Zero Pay-to-Win) */}
                {!ownedFighters.has(focusedFighter) ? (
                  <div className="rounded-lg border border-amber-500/30 bg-slate-950/80 p-3.5">
                    <div className="text-xs text-slate-300">
                      Mở khóa vĩnh viễn bằng Vàng cày nhiệm vụ hoặc mở nhanh bằng Kim Cương (chỉ số Đấu Hạng cân bằng 100%):
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: focusedFighter,
                                currency: 'GOLD',
                              });
                              onSelectShowcaseFighter(focusedFighter, 'skin_default');
                            },
                            `Đã mở khóa ${fMeta.commercialName} bằng Vàng!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        Mở bằng {fMeta.goldPrice.toLocaleString('en-US')} Vàng
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.purchaseItem({
                                itemType: 'FIGHTER',
                                itemId: focusedFighter,
                                currency: 'DIAMONDS',
                              });
                              onSelectShowcaseFighter(focusedFighter, 'skin_default');
                            },
                            `Đã mở nhanh ${fMeta.commercialName} bằng Kim Cương!`
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <Gem className="h-3.5 w-3.5" />
                        Mở nhanh {fMeta.diamondPrice} KC
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-200">
                    <span>Đã sở hữu vĩnh viễn · Sẵn sàng đặt làm tướng đại diện Sảnh 3D</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await liveOpsClient.equipLoadout({ showcaseFighterId: focusedFighter });
                          onSelectShowcaseFighter(focusedFighter, fLoadout.equippedSkinId);
                        }, `Đã chọn ${fMeta.commercialName} đứng Sảnh 3D!`)
                      }
                      className="rounded-md bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Đặt Đại Diện
                    </button>
                  </div>
                )}

                {/* Signature Moves & Crit Passive Preview + Open Dedicated Showcase */}
                <div className="rounded-lg border border-amber-400/25 bg-slate-950/75 p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-amber-300">
                      HP {fMeta.combatStats.baseHp} · Công {fMeta.combatStats.attackPower} · Chí Mạng {fMeta.combatStats.critRatePct}%
                    </span>
                    <span className="text-cyan-300 font-mono">
                      {normalizeRuneSlots(fLoadout.equippedRuneIds).filter(Boolean).length}/18 Ngọc
                    </span>
                  </div>
                  <div className="text-slate-300">
                    <strong className="text-white">{fMeta.combatStats.critPassive.name}:</strong>{' '}
                    {fMeta.combatStats.critPassive.description}
                  </div>
                  {onInspectHero && (
                    <button
                      type="button"
                      onClick={() => onInspectHero(focusedFighter)}
                      className="mt-1.5 w-full rounded-lg bg-amber-400 hover:bg-amber-300 py-2 px-3 text-xs font-black text-stone-950 cursor-pointer"
                    >
                      Mở Giao Diện Riêng · Xem Từng Dạng &amp; Lắp Bảng Ngọc
                    </button>
                  )}
                </div>

                {/* Signature Moves Preview */}
                <div className="rounded-lg border border-white/10 bg-slate-950/60 p-3 text-xs space-y-1">
                  <div className="font-semibold text-slate-200">Bộ Tuyệt Kỹ Đặc Trưng:</div>
                  <div className="text-slate-300">· EX: {fMeta.signatureMoves.ex}</div>
                  <div className="text-slate-300">· Kỹ năng U: {fMeta.signatureMoves.super1}</div>
                  <div className="text-slate-300">· Kỹ năng I: {fMeta.signatureMoves.super2}</div>
                  <div className="text-amber-300 font-semibold">
                    · Chiêu Cuối [O]: {fMeta.signatureMoves.ultimate}
                  </div>
                  <div className="text-purple-300">
                    · Thức Tỉnh [R]: {fMeta.signatureMoves.awakenName}
                  </div>
                </div>

                {/* Awakening Tier Progression (Gold OR Diamonds) */}
                {(() => {
                  const nextTier = fLoadout.unlockedMaxAwakenTier + 1;
                  const nextCost = AWAKEN_TIER_COSTS[nextTier];
                  return (
                    <div className="rounded-lg border border-white/10 bg-slate-950/60 p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          Bậc Thức Tỉnh Đã Mở: Cấp {Math.max(1, fLoadout.unlockedMaxAwakenTier)}
                        </span>
                        {!nextCost && (
                          <span className="text-emerald-300 font-semibold">Đã Mở Tối Đa</span>
                        )}
                      </div>
                      {nextCost && (
                        <div className="mt-2">
                          <div className="text-[11px] text-slate-400">{nextCost.label}</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'AWAKEN_TIER',
                                      itemId: `tier_${nextTier}`,
                                      fighterId: focusedFighter,
                                      currency: 'GOLD',
                                    });
                                  },
                                  `Đã mở khóa Bậc Thức Tỉnh ${nextTier}!`
                                )
                              }
                              className="rounded-md bg-amber-500/20 border border-amber-400/40 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Mở {nextCost.gold.toLocaleString('en-US')} Vàng
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'AWAKEN_TIER',
                                      itemId: `tier_${nextTier}`,
                                      fighterId: focusedFighter,
                                      currency: 'DIAMONDS',
                                    });
                                  },
                                  `Đã mở nhanh Bậc Thức Tỉnh ${nextTier}!`
                                )
                              }
                              className="rounded-md bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Mở {nextCost.diamonds} KC
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 5 Real 3D Shader & VFX Skins */}
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-200">
                    Trang Phục 3D & Đổi Màu Hiệu Ứng VFX (0% Tăng Máu/Sát Thương):
                  </div>
                  <div className="space-y-1.5">
                    {SKIN_CATALOG.map((sk) => {
                      const owned = profile?.ownedSkins.includes(sk.id) || sk.id === 'skin_default';
                      const equipped = fLoadout.equippedSkinId === sk.id;

                      return (
                        <div
                          key={sk.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 truncate font-semibold text-white">
                              <span className="truncate">{sk.name}</span>
                              {sk.arcLabel && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border"
                                  style={{
                                    borderColor: `${sk.previewBadgeColor}66`,
                                    backgroundColor: `${sk.previewBadgeColor}22`,
                                    color: sk.previewBadgeColor,
                                  }}
                                >
                                  {sk.arcLabel}
                                </span>
                              )}
                              <span className="text-amber-300 text-[10px]">{sk.rarity}</span>
                            </div>
                            {sk.kitPieces && sk.kitPieces.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {sk.kitPieces.map((piece) => (
                                  <span
                                    key={piece}
                                    className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300"
                                  >
                                    {piece}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {owned ? (
                              <button
                                type="button"
                                disabled={busy || equipped}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: focusedFighter,
                                        equippedSkinId: sk.id,
                                      },
                                    });
                                    onSelectShowcaseFighter(focusedFighter, sk.id);
                                  }, `Đã trang bị ${sk.name}!`)
                                }
                                className={`rounded px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                                  equipped
                                    ? 'bg-emerald-500/25 text-emerald-300'
                                    : 'bg-slate-800 text-white hover:bg-slate-700'
                                }`}
                              >
                                {equipped ? 'Đang Dùng' : 'Trang Bị'}
                              </button>
                            ) : (
                              <>
                                {sk.goldPrice !== null && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'SKIN',
                                          itemId: sk.id,
                                          currency: 'GOLD',
                                        });
                                        onSelectShowcaseFighter(focusedFighter, sk.id);
                                      }, `Đã sở hữu ${sk.name}!`)
                                    }
                                    className="rounded bg-amber-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                                  >
                                    {sk.goldPrice.toLocaleString('en-US')} Vàng
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKIN',
                                        itemId: sk.id,
                                        currency: 'DIAMONDS',
                                      });
                                      onSelectShowcaseFighter(focusedFighter, sk.id);
                                    }, `Đã sở hữu ${sk.name}!`)
                                  }
                                  className="rounded bg-cyan-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap cursor-pointer"
                                >
                                  {sk.diamondPrice} KC
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sidegrade Skill Variants (Alternative Playstyles) */}
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-200">
                    Biến Thể Lối Đánh Kỹ Năng U / I (Tổng Sức Mạnh Ngang Nhau):
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {SKILL_VARIANTS.map((sv) => {
                      const owned =
                        profile?.ownedSkillVariants.includes(sv.id) || sv.goldPrice === 0;
                      const equipped =
                        sv.slot === 1
                          ? fLoadout.equippedSkill1Id === sv.id
                          : fLoadout.equippedSkill2Id === sv.id;

                      return (
                        <div
                          key={sv.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-white">
                              Chiêu {sv.slot === 1 ? 'U' : 'I'} · {sv.name}
                            </div>
                            <div className="text-[11px] text-slate-400">{sv.description}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {owned ? (
                              <button
                                type="button"
                                disabled={busy || equipped}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: focusedFighter,
                                        ...(sv.slot === 1
                                          ? { equippedSkill1Id: sv.id }
                                          : { equippedSkill2Id: sv.id }),
                                      },
                                    });
                                  }, `Đã đổi lối đánh ${sv.name}!`)
                                }
                                className={`rounded px-2.5 py-1 font-semibold whitespace-nowrap cursor-pointer ${
                                  equipped
                                    ? 'bg-emerald-500/25 text-emerald-300'
                                    : 'bg-slate-800 text-white hover:bg-slate-700'
                                }`}
                              >
                                {equipped ? 'Đang Dùng' : 'Chọn'}
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_VARIANT',
                                        itemId: sv.id,
                                        currency: 'GOLD',
                                      });
                                    }, `Đã mở khóa ${sv.name}!`)
                                  }
                                  className="rounded bg-amber-500/25 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/35 whitespace-nowrap cursor-pointer"
                                >
                                  {sv.goldPrice.toLocaleString('en-US')} Vàng
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_VARIANT',
                                        itemId: sv.id,
                                        currency: 'DIAMONDS',
                                      });
                                    }, `Đã mở khóa ${sv.name}!`)
                                  }
                                  className="rounded bg-cyan-500/25 px-2.5 py-1 font-semibold text-cyan-200 hover:bg-cyan-500/35 whitespace-nowrap cursor-pointer"
                                >
                                  {sv.diamondPrice} KC
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. SHOP, PAYPAL CHECKOUT & PIRATE VIP ==================== */}
          {activeModal === 'SHOP_VIP' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShopTab('TOPUP')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      shopTab === 'TOPUP'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('shop.tabTopup')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('RUNES')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      shopTab === 'RUNES'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('shop.tabRunes', { count: RUNE_CATALOG.length })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('SCROLLS')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      shopTab === 'SCROLLS'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('shop.tabScrolls', { count: SKILL_SCROLL_CATALOG.length })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('COSMETICS')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      shopTab === 'COSMETICS'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('shop.tabCosmetics')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShopTab('WHEEL')}
                    className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      shopTab === 'WHEEL'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t('shop.tabWheel')}
                  </button>
                </div>

                <div className="text-xs text-slate-400">
                  {t('shop.gateways')}{' '}
                  <span className="font-semibold text-sky-300">
                    PayPal ({paypalConfig?.configured ? `${paypalConfig.env.toUpperCase()}` : 'Sandbox'})
                  </span>{' '}
                  ·{' '}
                  <span className="font-semibold text-cyan-300">
                    VietQR MB Bank ({VIETQR_MB_CONFIG.accountNumber})
                  </span>
                </div>
              </div>

              {shopTab === 'TOPUP' && (
                <>
                  {/* Active PayPal Checkout Sheet */}
                  {activePayPalOrder && (
                    <div
                      data-testid="paypal-checkout-panel"
                      className="rounded-xl border border-sky-400/50 bg-[#0c182c] p-5 shadow-xl"
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-300">
                            <CreditCard className="h-4 w-4" />
                            PAYPAL {paypalConfig?.env === 'live' ? 'LIVE' : 'CHECKOUT'} · #{activePayPalOrder.order.orderId}
                          </div>
                          <h4 className="font-display text-lg font-bold text-white">
                            {activePayPalOrder.packageName} ·{' '}
                            <span className="font-mono text-amber-300 tabular-nums">
                              ${activePayPalOrder.order.amountUsd.toFixed(2)} USD
                            </span>
                          </h4>
                          <p className="text-xs text-slate-300 max-w-2xl">
                            {activePayPalOrder.livePayPalConfigured
                              ? isEn
                                ? 'Pay directly via the official PayPal button on the right, or open the PayPal checkout page in a new tab and click Verify once approved.'
                                : 'Thanh toán trực tiếp bằng nút PayPal chính thức bên phải, hoặc mở trang PayPal Quốc Tế ở tab mới rồi bấm Kiểm Tra sau khi hoàn tất.'
                              : 'Chế độ xem trước thanh toán PayPal.'}
                          </p>
                        </div>

                        <div className="flex flex-col items-stretch gap-2.5 sm:min-w-[300px]">
                          {activePayPalOrder.livePayPalConfigured &&
                          activePayPalOrder.paypalOrderId ? (
                            <div
                              ref={paypalButtonsContainerRef}
                              className="min-h-[44px] w-full rounded-lg bg-white/5 p-1.5"
                            />
                          ) : null}

                          {activePayPalOrder.approveUrl && (
                            <a
                              href={activePayPalOrder.approveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#ffc439] hover:bg-[#f4b728] px-4 py-2.5 text-xs font-black text-slate-950 transition-colors"
                            >
                              <ExternalLink className="h-4 w-4" />
                              <span>{t('shop.openPayPalTab')} (${activePayPalOrder.order.amountUsd.toFixed(2)})</span>
                            </a>
                          )}

                          {activePayPalOrder.livePayPalConfigured &&
                            activePayPalOrder.paypalOrderId && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.capturePayPalOrder(
                                      activePayPalOrder.order.orderId,
                                      activePayPalOrder.paypalOrderId
                                    );
                                    setActivePayPalOrder(null);
                                  }, isEn ? 'PayPal payment verified! Gems / VIP credited!' : 'Xác nhận thanh toán PayPal thành công! Đã cộng Kim Cương / VIP vào tài khoản!')
                                }
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 px-4 py-2 text-xs font-bold text-sky-200 cursor-pointer"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>{t('shop.verifyPayPalBtn')}</span>
                              </button>
                            )}

                          {!activePayPalOrder.livePayPalConfigured &&
                            activePayPalOrder.sandboxAvailable && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.capturePayPalOrder(
                                      activePayPalOrder.order.orderId,
                                      activePayPalOrder.paypalOrderId
                                    );
                                    setActivePayPalOrder(null);
                                  }, 'Đã xác nhận thanh toán PayPal (Sandbox) thành công!')
                                }
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#ffc439] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#f4b728] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                              >
                                <CreditCard className="h-4 w-4" />
                                Xác Nhận Thanh Toán PayPal (${activePayPalOrder.order.amountUsd.toFixed(2)})
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={() => setActivePayPalOrder(null)}
                            className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                          >
                            {isEn ? 'Close PayPal Order' : 'Đóng Đơn PayPal'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Active VietQR MB Bank (0363688435 - HOANG MINH HAI) Checkout Card */}
                  {activeOrder && (
                    <div
                      data-testid="vietqr-checkout-panel"
                      className="rounded-2xl border-2 border-cyan-400/55 bg-gradient-to-br from-[#0b162a] via-[#0e1b33] to-[#091222] p-5 shadow-2xl"
                    >
                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
                        {/* Left 4 cols: Scannable VietQR Image + Original MB Card Toggle */}
                        <div className="lg:col-span-4 flex flex-col items-center">
                          <div className="w-full max-w-[260px] rounded-2xl bg-white p-3 text-slate-900 shadow-xl">
                            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-200 text-[11px] font-black">
                              <span className="text-rose-600">VIETQR · NAPAS 247</span>
                              <span className="text-blue-700">MB BANK</span>
                            </div>
                            <img
                              src={
                                useStaticMbQr
                                  ? activeOrder.vietQrInstructions.fallbackQrAsset ||
                                    VIETQR_MB_CONFIG.fallbackQrAsset
                                  : activeOrder.vietQrInstructions.qrImageUrl ||
                                    VIETQR_MB_CONFIG.fallbackQrAsset
                              }
                              onError={() => setUseStaticMbQr(true)}
                              alt="VietQR MB Bank 0363688435 HOANG MINH HAI"
                              className="mt-2 w-full aspect-square object-contain rounded-lg bg-white"
                            />
                            <div className="mt-2 text-center">
                              <div className="text-xs font-black tracking-wide text-slate-900">
                                {activeOrder.vietQrInstructions.accountHolder}
                              </div>
                              <div className="font-mono text-sm font-bold text-blue-700">
                                {activeOrder.vietQrInstructions.accountNumber}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setUseStaticMbQr((v) => !v)}
                            className="mt-2 text-[11px] font-semibold text-cyan-300 hover:underline cursor-pointer"
                          >
                            {useStaticMbQr
                              ? isEn
                                ? 'Switch to Auto-Amount VietQR'
                                : 'Chuyển sang QR điền sẵn số tiền & nội dung'
                              : isEn
                                ? 'View Original MB Bank QR Card'
                                : 'Xem thẻ QR MB Bank gốc'}
                          </button>
                        </div>

                        {/* Right 8 cols: Copyable Bank Details + Verification Controls */}
                        <div className="lg:col-span-8 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2 text-xs font-black tracking-wider text-cyan-300 uppercase">
                              <QrCode className="h-4 w-4" />
                              <span>{t('shop.vietqrScanTitle')}</span>
                            </div>
                            <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                              #{activeOrder.order.orderId}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3">
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                {t('shop.bankLabel')}
                              </div>
                              <div className="mt-0.5 font-bold text-white">
                                {activeOrder.vietQrInstructions.bankName}
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3">
                              <div className="text-[10px] font-bold uppercase text-slate-400">
                                {t('shop.holderLabel')}
                              </div>
                              <div className="mt-0.5 font-bold text-amber-300">
                                {activeOrder.vietQrInstructions.accountHolder}
                              </div>
                            </div>

                            <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3 flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">
                                  {t('shop.accountLabel')}
                                </div>
                                <div className="mt-0.5 font-mono text-sm font-black text-cyan-300">
                                  {activeOrder.vietQrInstructions.accountNumber}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyTextValue(
                                    'stk',
                                    activeOrder.vietQrInstructions.accountNumber
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                              >
                                {copiedField === 'stk' ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {copiedField === 'stk' ? t('shop.copiedBtn') : t('shop.copyBtn')}
                                </span>
                              </button>
                            </div>

                            <div className="rounded-xl border border-slate-700/80 bg-slate-950/80 p-3 flex items-center justify-between gap-2">
                              <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">
                                  {t('shop.amountLabel')}
                                </div>
                                <div className="mt-0.5 font-mono text-sm font-black text-amber-300 tabular-nums">
                                  {activeOrder.vietQrInstructions.amountVnd.toLocaleString('en-US')}đ
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyTextValue(
                                    'amt',
                                    String(activeOrder.vietQrInstructions.amountVnd)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
                              >
                                {copiedField === 'amt' ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {copiedField === 'amt' ? t('shop.copiedBtn') : t('shop.copyBtn')}
                                </span>
                              </button>
                            </div>
                          </div>

                          {/* Exact Transfer Memo Banner */}
                          <div className="rounded-xl border border-amber-400/50 bg-amber-500/12 p-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-[10px] font-bold uppercase text-amber-200">
                                {t('shop.memoLabel')}
                              </div>
                              <div className="mt-0.5 font-mono text-base font-black tracking-wider text-amber-300">
                                {activeOrder.vietQrInstructions.transferContent}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                copyTextValue(
                                  'memo',
                                  activeOrder.vietQrInstructions.transferContent
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-black text-stone-950 cursor-pointer"
                            >
                              {copiedField === 'memo' ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedField === 'memo' ? t('shop.copiedBtn') : t('shop.copyBtn')}
                              </span>
                            </button>
                          </div>

                          {/* Optional Bank Reference + Verify / Sandbox Actions */}
                          <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            <input
                              type="text"
                              value={bankTxRef}
                              onChange={(e) => setBankTxRef(e.target.value)}
                              placeholder={
                                isEn
                                  ? 'Optional bank FT/ref code...'
                                  : 'Mã giao dịch ngân hàng FT... (tùy chọn)'
                              }
                              maxLength={40}
                              className="flex-1 min-w-[180px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              data-testid="vietqr-verify-btn"
                              onClick={() =>
                                void runAction(async () => {
                                  const res = await liveOpsClient.verifyVietQrOrder(
                                    activeOrder.order.orderId,
                                    bankTxRef
                                  );
                                  if (res.status === 'PAID') {
                                    setActiveOrder(null);
                                  }
                                  setFeedback(res.message);
                                })
                              }
                              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer whitespace-nowrap"
                            >
                              <ShieldCheck className="h-4 w-4" />
                              <span>{t('shop.iHaveTransferred')}</span>
                            </button>

                            {activeOrder.sandboxAvailable && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.completeSandboxOrder(
                                      activeOrder.order.orderId
                                    );
                                    setActiveOrder(null);
                                  }, 'Thanh toán thử nghiệm (Sandbox) thành công!')
                                }
                                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200 cursor-pointer whitespace-nowrap"
                              >
                                Sandbox Test
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setActiveOrder(null)}
                              className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                            >
                              {isEn ? 'Close' : 'Đóng'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VIP Status Card with PayPal + VietQR */}
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-400/40 bg-[#131b2e] p-5 lg:flex-row lg:items-center">
                    <div>
                      <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                        <Crown className="h-4 w-4" />
                        THẺ THÁNG HẢI TẶC VIP · CAM KẾT 0% PAY-TO-WIN
                      </div>
                      <h3 className="mt-1 font-display text-xl font-bold text-white">
                        Nhận ngay {VIP_MONTHLY_CONFIG.instantDiamonds} KC +{' '}
                        {VIP_MONTHLY_CONFIG.dailyDiamonds} KC mỗi ngày · +30% Vàng sau trận · Khung Truy Nã Hoàng Kim
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        Không cộng bất kỳ điểm Máu hay Sát Thương nào trong PvP để giữ môi trường thi đấu công bằng tuyệt đối.
                      </p>
                    </div>

                    {profile?.vipActive ? (
                      <button
                        type="button"
                        disabled={busy || !profile.vipCanClaimDaily}
                        onClick={() =>
                          void runAction(
                            async () => {
                              await liveOpsClient.claimVipDaily();
                            },
                            `Đã nhận +${VIP_MONTHLY_CONFIG.dailyDiamonds} Kim Cương đặc quyền VIP hôm nay!`
                          )
                        }
                        className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {profile.vipCanClaimDaily
                          ? `Nhận +${VIP_MONTHLY_CONFIG.dailyDiamonds} KC Hàng Ngày`
                          : 'Đã Nhận Quà VIP Hôm Nay'}
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartPayPalCheckout('pack_vip_monthly')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#ffc439] px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-[#f4b728] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          <CreditCard className="h-4 w-4" />
                          PayPal · ${VIP_MONTHLY_CONFIG.priceUsd.toFixed(2)}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStartVietQrCheckout('pack_vip_monthly')}
                          className="inline-flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          <QrCode className="h-4 w-4" />
                          VietQR · {VIP_MONTHLY_CONFIG.priceVnd.toLocaleString('en-US')}đ
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Top-up Packages Grid with PayPal ($ USD) + VietQR (VND) */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                    {TOPUP_PACKAGES.map((pkg) => {
                      const firstTimeAvailable =
                        pkg.bonusDiamondsFirstTime > 0 &&
                        !profile?.firstTopUpPackagesUsed.includes(pkg.id);

                      return (
                        <div
                          key={pkg.id}
                          className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div>
                            {pkg.badge && (
                              <div className="text-[11px] font-bold text-amber-400">
                                {firstTimeAvailable ? 'X2 NẠP ĐẦU' : pkg.badge}
                              </div>
                            )}
                            <h4 className="mt-1 font-bold text-white">{pkg.name}</h4>
                            <div className="mt-2 font-mono text-xl font-black text-cyan-300 tabular-nums">
                              +{pkg.diamonds.toLocaleString('en-US')} KC
                            </div>
                            {firstTimeAvailable && (
                              <div className="mt-0.5 text-xs font-semibold text-emerald-300">
                                Tặng thêm +{pkg.bonusDiamondsFirstTime.toLocaleString('en-US')} KC lần đầu
                              </div>
                            )}
                          </div>

                          <div className="mt-4 space-y-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStartPayPalCheckout(pkg.id)}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#ffc439] px-3 py-2 text-xs font-bold text-slate-950 hover:bg-[#f4b728] whitespace-nowrap transition-colors cursor-pointer"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              PayPal · ${pkg.priceUsd.toFixed(2)}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleStartVietQrCheckout(pkg.id)}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap transition-colors cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              VietQR · {pkg.priceVnd.toLocaleString('en-US')}đ
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {shopTab === 'RUNES' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'ALL', label: `Tất Cả (${RUNE_CATALOG.length})` },
                          { id: 'RED', label: 'Ngọc Đỏ (Công / Chí Mạng)' },
                          { id: 'PURPLE', label: 'Ngọc Tím (Tốc / ST CM / Nộ)' },
                          { id: 'GREEN', label: 'Ngọc Xanh (Máu / Giáp / Hồi Chiêu)' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setRuneColorFilter(f.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                            runeColorFilter === f.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    {onInspectHero && (
                      <button
                        type="button"
                        onClick={() => onInspectHero(focusedFighter)}
                        className="rounded-lg bg-purple-600 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        Mở Bảng Ngọc Tướng
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {RUNE_CATALOG.filter(
                      (r) => runeColorFilter === 'ALL' || r.color === runeColorFilter
                    ).map((rune) => {
                      const owned = profile?.ownedRunes?.includes(rune.id) ?? false;
                      const runeLv = owned
                        ? Math.max(1, Math.min(RUNE_MAX_LEVEL, profile?.runeLevels?.[rune.id] ?? 1))
                        : 1;
                      const mult = getRuneLevelMultiplier(runeLv);
                      const fmtPct = (v?: number) => (v ? Math.round(v * mult * 10) / 10 : 0);
                      const fmtInt = (v?: number) => (v ? Math.round(v * mult) : 0);
                      return (
                        <div
                          key={rune.id}
                          className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span style={{ color: rune.accentHex }}>
                                {rune.color} · {rune.rarity === 'MYTHIC_QUEST' ? 'THẦN THOẠI (NHIỆM VỤ)' : rune.rarity}
                              </span>
                              <span className="text-slate-300 font-mono">
                                Bậc {rune.tierLevel}
                                {owned ? ` · Lv ${runeLv}/${RUNE_MAX_LEVEL}` : ''}
                              </span>
                            </div>
                            <h4 className="mt-1 text-sm font-bold text-white">{rune.name}</h4>
                            <p className="mt-1 text-xs text-slate-400">{rune.description}</p>
                            <div className="mt-2 text-[11px] font-mono text-amber-200">
                              {[
                                rune.bonuses.attackPct ? `+${fmtPct(rune.bonuses.attackPct)}% Công` : null,
                                rune.bonuses.critRatePct ? `+${fmtPct(rune.bonuses.critRatePct)}% CM` : null,
                                rune.bonuses.critDamagePct ? `+${fmtPct(rune.bonuses.critDamagePct)}% ST CM` : null,
                                rune.bonuses.hpBonus ? `+${fmtInt(rune.bonuses.hpBonus)} HP` : null,
                                rune.bonuses.defensePct ? `+${fmtPct(rune.bonuses.defensePct)}% Giáp` : null,
                                rune.bonuses.moveSpeedPct ? `+${fmtPct(rune.bonuses.moveSpeedPct)}% Tốc` : null,
                                rune.bonuses.rageGainPct ? `+${fmtPct(rune.bonuses.rageGainPct)}% Nộ` : null,
                                rune.bonuses.cooldownHastePct ? `+${fmtPct(rune.bonuses.cooldownHastePct)}% Hồi Chiêu` : null,
                                rune.bonuses.lifestealPct ? `+${fmtPct(rune.bonuses.lifestealPct)}% Hút Máu` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                            {owned ? (
                              <>
                                <span className="rounded-md bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                                  Đã Sở Hữu · Lv {runeLv}/{RUNE_MAX_LEVEL}
                                </span>
                                {onInspectHero && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectHero(focusedFighter)}
                                    className="text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
                                  >
                                    Lắp / Nâng Cấp →
                                  </button>
                                )}
                              </>
                            ) : rune.questUnlockId ? (
                              <button
                                type="button"
                                onClick={() => onSwitchModal?.('QUESTS_LOGIN')}
                                className="w-full rounded-lg bg-purple-600 hover:bg-purple-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                              >
                                Nhận Qua Nhiệm Vụ →
                              </button>
                            ) : (
                              <>
                                {rune.goldPrice !== null && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'RUNE',
                                          itemId: rune.id,
                                          currency: 'GOLD',
                                        });
                                      }, `Đã mua ${rune.name}!`)
                                    }
                                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                                  >
                                    {rune.goldPrice.toLocaleString('en-US')} Vàng
                                  </button>
                                )}
                                {rune.diamondPrice !== null && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      void runAction(async () => {
                                        await liveOpsClient.purchaseItem({
                                          itemType: 'RUNE',
                                          itemId: rune.id,
                                          currency: 'DIAMONDS',
                                        });
                                      }, `Đã mua ${rune.name}!`)
                                    }
                                    className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                  >
                                    {rune.diamondPrice} KC
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {shopTab === 'SCROLLS' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setScrollFighterFilter('ALL')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          scrollFighterFilter === 'ALL'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        Tất Cả ({SKILL_SCROLL_CATALOG.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setScrollFighterFilter(focusedFighter)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          scrollFighterFilter === focusedFighter
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {FIGHTER_CATALOG[focusedFighter]?.commercialName ?? focusedFighter}
                      </button>
                      <select
                        value={scrollFighterFilter}
                        onChange={(e) =>
                          setScrollFighterFilter(e.target.value as FighterId | 'ALL')
                        }
                        aria-label="Lọc bí kíp theo tướng"
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-amber-400"
                      >
                        <option value="ALL">Lọc theo Tướng (23)</option>
                        {ALL_FIGHTER_IDS.map((fid) => (
                          <option key={fid} value={fid}>
                            {FIGHTER_CATALOG[fid].commercialName}
                          </option>
                        ))}
                      </select>
                    </div>
                    {onInspectHero && (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectHero(
                            scrollFighterFilter === 'ALL' ? focusedFighter : scrollFighterFilter
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Trang Bị Bí Kíp Cho Tướng
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {SKILL_SCROLL_CATALOG.filter(
                      (sc) =>
                        scrollFighterFilter === 'ALL' || sc.fighterId === scrollFighterFilter
                    ).map((scroll) => {
                      const owned = profile?.ownedSkillScrolls?.includes(scroll.id) ?? false;
                      const fighterMeta = FIGHTER_CATALOG[scroll.fighterId];
                      const slotMap: Record<ScrollSlot, string> = {
                        W_U: '[W+U]',
                        S_U: '[S+U]',
                        S_I: '[S+I]',
                      };
                      return (
                        <div
                          key={scroll.id}
                          className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold">
                              <span style={{ color: scroll.accentHex }}>
                                {fighterMeta?.commercialName ?? scroll.fighterId} · {scroll.rarity}
                              </span>
                              <div className="flex items-center gap-1">
                                <span
                                  className={`px-1.5 py-0.5 rounded ${
                                    scroll.animeTag === 'Canon'
                                      ? 'bg-sky-500/20 text-sky-200'
                                      : 'bg-purple-500/20 text-purple-200'
                                  }`}
                                >
                                  {scroll.animeTag}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono">
                                  {slotMap[scroll.slot]}
                                </span>
                              </div>
                            </div>
                            <h4 className="mt-1.5 text-sm font-bold text-white">{scroll.name}</h4>
                            <p className="mt-1 text-xs text-slate-400">{scroll.description}</p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-mono text-amber-200">
                              <span>ST {scroll.damage}</span>
                              <span>· Tầm {scroll.range}m</span>
                              <span>· CD {scroll.cd}s</span>
                              {scroll.hits ? <span>· {scroll.hits} Hits</span> : null}
                              {scroll.minFormTier > 0 ? (
                                <span className="text-rose-300">
                                  · Tier {scroll.minFormTier}+
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                            {owned ? (
                              <>
                                <span className="rounded-md bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                                  Đã Lĩnh Hội
                                </span>
                                {onInspectHero && (
                                  <button
                                    type="button"
                                    onClick={() => onInspectHero(scroll.fighterId)}
                                    className="text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
                                  >
                                    Lắp Cho {fighterMeta?.commercialName} →
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_SCROLL',
                                        itemId: scroll.id,
                                        fighterId: scroll.fighterId,
                                        currency: 'GOLD',
                                      });
                                    }, `Đã lĩnh hội Bí Kíp "${scroll.name}"!`)
                                  }
                                  className="flex-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                                >
                                  {scroll.goldPrice.toLocaleString('en-US')} Vàng
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'SKILL_SCROLL',
                                        itemId: scroll.id,
                                        fighterId: scroll.fighterId,
                                        currency: 'DIAMONDS',
                                      });
                                    }, `Đã lĩnh hội Bí Kíp "${scroll.name}"!`)
                                  }
                                  className="flex-1 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                                >
                                  {scroll.diamondPrice} KC
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {shopTab === 'COSMETICS' && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {COSMETIC_ITEMS.map((item) => {
                    const owned =
                      profile?.ownedCosmetics.includes(item.id) || item.diamondPrice === 0;
                    const equipped =
                      item.category === 'POSTER_FRAME'
                        ? profile?.posterFrameId === item.id
                        : profile?.loadouts[focusedFighter]?.equippedKoEffectId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10182b] p-4"
                      >
                        <div>
                          <div className="text-xs font-semibold text-amber-300">
                            {item.category === 'KO_EFFECT'
                              ? 'HIỆU ỨNG K.O. FINISHER'
                              : 'KHUNG TRUY NÃ CÁ NHÂN'}
                          </div>
                          <h4 className="mt-1 text-base font-bold text-white">{item.name}</h4>
                          <p className="mt-1 text-xs text-slate-400">{item.description}</p>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          {owned ? (
                            <button
                              type="button"
                              disabled={busy || equipped}
                              onClick={() =>
                                void runAction(async () => {
                                  if (item.category === 'POSTER_FRAME') {
                                    await liveOpsClient.equipLoadout({ posterFrameId: item.id });
                                  } else {
                                    await liveOpsClient.equipLoadout({
                                      fighterLoadout: {
                                        fighterId: focusedFighter,
                                        equippedKoEffectId: item.id,
                                      },
                                    });
                                  }
                                }, `Đã trang bị ${item.name}!`)
                              }
                              className={`rounded-lg px-4 py-2 text-xs font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-slate-800 text-white hover:bg-slate-700'
                              }`}
                            >
                              {equipped ? 'Đang Sử Dụng' : 'Trang Bị Ngay'}
                            </button>
                          ) : (
                            <>
                              {item.goldPrice !== null && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void runAction(async () => {
                                      await liveOpsClient.purchaseItem({
                                        itemType: 'COSMETIC',
                                        itemId: item.id,
                                        currency: 'GOLD',
                                      });
                                    }, `Đã mở khóa ${item.name}!`)
                                  }
                                  className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                                >
                                  {item.goldPrice.toLocaleString('en-US')} Vàng
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(async () => {
                                    await liveOpsClient.purchaseItem({
                                      itemType: 'COSMETIC',
                                      itemId: item.id,
                                      currency: 'DIAMONDS',
                                    });
                                  }, `Đã mở khóa ${item.name}!`)
                                }
                                className="rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                              >
                                {item.diamondPrice} KC
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {shopTab === 'WHEEL' && (
                <div className="mx-auto max-w-xl rounded-xl border border-amber-500/30 bg-[#10182b] p-6 text-center">
                  <Gift className="mx-auto h-10 w-10 text-amber-400" />
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Vòng Quay Kho Báu Hải Tặc Mỗi Ngày
                  </h3>
                  <p className="mt-2 text-sm text-slate-300">
                    Mỗi ngày quay 1 lần hoàn toàn miễn phí để nhận ngẫu nhiên từ 500 – 1,200 Vàng kèm 15 – 40 Kim Cương!
                  </p>
                  <button
                    type="button"
                    disabled={busy || !profile?.canSpinDailyWheel}
                    onClick={() =>
                      void runAction(async () => {
                        const prize = await liveOpsClient.claimRewardedAd('DAILY_PIRATE_WHEEL');
                        setFeedback(`Chúc mừng! Bạn quay trúng: ${prize.label}`);
                      })
                    }
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                    {profile?.canSpinDailyWheel
                      ? 'Quay Thưởng Miễn Phí Hôm Nay'
                      : 'Đã Nhận Thưởng Hôm Nay (Quay Lại Ngày Mai)'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. 30-TIER BOUNTY PASS ==================== */}
          {activeModal === 'BOUNTY_PASS' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/35 bg-[#10182b] p-4">
                <div>
                  <div className="text-xs font-semibold text-amber-300">
                    CẤP HIỆN TẠI: TIER {profile?.currentPassTier ?? 1} / {BOUNTY_PASS_CONFIG.maxTier} ·{' '}
                    {profile?.passXp ?? 0} XP
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    {BOUNTY_PASS_CONFIG.seasonName}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Hoàn thành trận đấu & nhiệm vụ ngày để lên cấp. Tier 30 mở khóa Skin Mythic Hoàng Kim Đế Vương!
                  </p>
                </div>

                {!profile?.isPremiumPass ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await liveOpsClient.unlockPremiumPass();
                      }, 'Đã nâng cấp Bounty Pass Cao Cấp (+2 Cấp Tức Thì)!')
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Award className="h-4 w-4" />
                    Mở Nhánh Cao Cấp ({BOUNTY_PASS_CONFIG.premiumDiamondCost} KC · Tặng +2 Cấp)
                  </button>
                ) : (
                  <span className="text-sm font-bold text-emerald-300">
                    Đã Kích Hoạt Nhánh Cao Cấp
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {BOUNTY_PASS_TIERS.map((row) => {
                  const unlocked = (profile?.currentPassTier ?? 1) >= row.tier;
                  const freeClaimed = profile?.claimedPassFreeTiers.includes(row.tier);
                  const premClaimed = profile?.claimedPassPremiumTiers.includes(row.tier);

                  return (
                    <div
                      key={row.tier}
                      className={`rounded-xl border p-3.5 ${
                        unlocked
                          ? 'border-amber-400/35 bg-[#111a2f]'
                          : 'border-white/10 bg-[#0d1323] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-amber-300">CẤP {row.tier}</span>
                        {!unlocked && <Lock className="h-3.5 w-3.5 text-slate-500" />}
                      </div>

                      {/* Free Track */}
                      <div className="mt-2 rounded-lg border border-white/10 bg-slate-950/70 p-2.5 text-xs">
                        <div className="text-[11px] text-slate-400">Nhánh Miễn Phí</div>
                        <div className="font-semibold text-white">
                          +{row.freeGold} Vàng
                          {row.freeDiamonds > 0 ? ` · +${row.freeDiamonds} KC` : ''}
                        </div>
                        <button
                          type="button"
                          disabled={busy || !unlocked || freeClaimed}
                          onClick={() =>
                            void runAction(async () => {
                              await liveOpsClient.claimPassTier(row.tier, 'FREE');
                            }, `Đã nhận quà Pass Miễn Phí Cấp ${row.tier}!`)
                          }
                          className="mt-1.5 w-full rounded bg-slate-800 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-45 cursor-pointer"
                        >
                          {freeClaimed ? 'Đã Nhận' : 'Nhận Miễn Phí'}
                        </button>
                      </div>

                      {/* Premium Track */}
                      <div className="mt-2 rounded-lg border border-amber-500/25 bg-amber-950/20 p-2.5 text-xs">
                        <div className="text-[11px] text-amber-300">Nhánh Cao Cấp</div>
                        <div className="font-semibold text-white">
                          +{row.premiumGold} Vàng · +{row.premiumDiamonds} KC
                        </div>
                        {row.premiumLabel && (
                          <div className="mt-0.5 text-[11px] font-bold text-amber-300">
                            {row.premiumLabel}
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={busy || !unlocked || !profile?.isPremiumPass || premClaimed}
                          onClick={() =>
                            void runAction(async () => {
                              await liveOpsClient.claimPassTier(row.tier, 'PREMIUM');
                            }, `Đã nhận quà Pass Cao Cấp Cấp ${row.tier}!`)
                          }
                          className="mt-1.5 w-full rounded bg-amber-500 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                        >
                          {premClaimed ? 'Đã Nhận' : 'Nhận Cao Cấp'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 4. QUESTS, 7-DAY LOGIN & ?ref=CODE REFERRAL ==================== */}
          {activeModal === 'QUESTS_LOGIN' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setQuestTab('QUESTS')}
                  className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    questTab === 'QUESTS'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Nhiệm Vụ Ngày & Rương Năng Động
                </button>
                <button
                  type="button"
                  onClick={() => setQuestTab('LOGIN7')}
                  className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    questTab === 'LOGIN7'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Điểm Danh 7 Ngày Tân Thế Giới
                </button>
                <button
                  type="button"
                  onClick={() => setQuestTab('REFERRAL')}
                  className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    questTab === 'REFERRAL'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  Chiêu Mộ Đồng Đội (?ref={profile?.referralCode ?? 'GLD'})
                </button>
              </div>

              {questTab === 'QUESTS' && (
                <div className="space-y-4">
                  {/* Activity Chests 25 / 50 / 75 / 100 */}
                  <div className="rounded-xl border border-white/10 bg-[#10182b] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-amber-300">
                          ĐIỂM NĂNG ĐỘNG HÔM NAY: {profile?.dailyActivityPoints ?? 0} / 100
                        </div>
                        <div className="text-xs text-slate-400">
                          Hoàn thành nhiệm vụ ngày để mở 4 Rương Năng Động nhận Kim Cương miễn phí
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ACTIVITY_CHEST_THRESHOLDS.map((ch) => {
                          const claimed = profile?.claimedActivityChests.includes(ch.threshold);
                          const ready = (profile?.dailyActivityPoints ?? 0) >= ch.threshold;
                          return (
                            <button
                              key={ch.threshold}
                              type="button"
                              disabled={busy || !ready || claimed}
                              onClick={() =>
                                void runAction(async () => {
                                  await liveOpsClient.claimActivityChest(ch.threshold);
                                }, `Đã mở Rương Năng Động mốc ${ch.threshold}: +${ch.gold} Vàng +${ch.diamonds} KC!`)
                              }
                              className={`rounded-lg border px-3.5 py-2 text-xs font-bold tabular-nums whitespace-nowrap cursor-pointer ${
                                claimed
                                  ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
                                  : ready
                                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                                    : 'border-white/10 bg-slate-950 text-slate-400'
                              }`}
                            >
                              Mốc {ch.threshold} · {claimed ? 'Đã Mở' : `+${ch.diamonds} KC`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quest List */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {QUEST_TEMPLATES.map((qt) => {
                      const state = profile?.quests?.[qt.id] ?? {
                        questId: qt.id,
                        progress: 0,
                        claimed: false,
                      };
                      const done = state.progress >= qt.target;
                      return (
                        <div
                          key={qt.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div>
                            <div className="text-[11px] font-semibold text-amber-300">
                              {qt.period === 'DAILY' ? 'NHIỆM VỤ NGÀY' : 'NHIỆM VỤ TUẦN'} · Tiến độ{' '}
                              {state.progress}/{qt.target}
                            </div>
                            <div className="mt-0.5 text-sm font-bold text-white">{qt.title}</div>
                            <div className="mt-1 text-xs text-slate-300">
                              Thưởng: +{qt.rewardGold} Vàng · +{qt.rewardDiamonds} KC · +{qt.rewardPassXp} Pass XP
                            </div>
                            {qt.rewardRuneId && (() => {
                              const rwRune = getRuneById(qt.rewardRuneId);
                              if (!rwRune) return null;
                              const alreadyOwned = profile?.ownedRunes?.includes(rwRune.id);
                              return (
                                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded bg-purple-950/60 border border-purple-400/35 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                                  <span>Ngọc Thần Thoại: {rwRune.name}</span>
                                  {alreadyOwned && <span className="text-emerald-300">(Đã có)</span>}
                                </div>
                              );
                            })()}
                          </div>
                          <button
                            type="button"
                            disabled={busy || !done || state.claimed}
                            onClick={() =>
                              void runAction(async () => {
                                const res = await liveOpsClient.claimQuest(qt.id);
                                const unlockedRune = res.unlockedRuneId ? getRuneById(res.unlockedRuneId) : null;
                                setFeedback(
                                  unlockedRune
                                    ? `Đã nhận thưởng: +${qt.rewardGold} Vàng +${qt.rewardDiamonds} KC + Mở khóa Ngọc "${unlockedRune.name}"!`
                                    : `Đã nhận thưởng nhiệm vụ: +${qt.rewardGold} Vàng +${qt.rewardDiamonds} KC!`
                                );
                              })
                            }
                            className={`rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                              state.claimed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : done
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                  : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {state.claimed ? 'Đã Nhận' : done ? 'Nhận Quà' : 'Đang Làm'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {questTab === 'LOGIN7' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                    {SEVEN_DAY_LOGIN_REWARDS.map((item) => {
                      const currentCycleDay = ((profile?.loginStreak ?? 0) % 7) + 1;
                      const isTodayClaimable =
                        profile?.canClaimLoginToday && item.day === currentCycleDay;
                      const alreadyClaimedInCycle =
                        !profile?.canClaimLoginToday &&
                        item.day <= ((profile?.loginStreak ?? 1) % 7 || 7);

                      return (
                        <div
                          key={item.day}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-center ${
                            isTodayClaimable
                              ? 'border-amber-400 bg-amber-500/15'
                              : 'border-white/10 bg-[#10182b]'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-bold text-amber-300">NGÀY {item.day}</div>
                            <div className="mt-1 text-xs font-semibold text-white">{item.label}</div>
                            <div className="mt-2 font-mono text-sm font-bold text-amber-200 tabular-nums">
                              +{item.gold.toLocaleString('en-US')} Vàng
                            </div>
                            <div className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                              +{item.diamonds} KC
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy || !isTodayClaimable}
                            onClick={() =>
                              void runAction(async () => {
                                const r = await liveOpsClient.claimDailyLogin();
                                setFeedback(
                                  `Điểm danh Ngày ${r.reward.day} thành công: +${r.reward.gold} Vàng +${r.reward.diamonds} KC!`
                                );
                              })
                            }
                            className={`mt-3 rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                              isTodayClaimable
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : alreadyClaimedInCycle
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {isTodayClaimable
                              ? 'Nhận Ngay'
                              : alreadyClaimedInCycle
                                ? 'Đã Nhận'
                                : 'Chờ Mở'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {questTab === 'REFERRAL' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-500/30 bg-[#10182b] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                          <Users className="h-4 w-4" />
                          HỆ THỐNG CHIÊU MỘ HẠM ĐỘI · ĐÃ ĐỦ ĐIỀU KIỆN:{' '}
                          {profile?.qualifiedInviteesCount ?? 0} ĐỒNG ĐỘI
                        </div>
                        <p className="mt-1 text-xs text-slate-300">
                          Bạn mới vào qua link của bạn nhận ngay{' '}
                          <strong>
                            {REFERRAL_CONFIG.inviteeWelcomeGold.toLocaleString('en-US')} Vàng +{' '}
                            {REFERRAL_CONFIG.inviteeWelcomeDiamonds} KC
                          </strong>
                          . Khi người đó hoàn thành {REFERRAL_CONFIG.matchesRequiredToQualify} trận, bạn nhận{' '}
                          <strong>
                            +{REFERRAL_CONFIG.inviterPerQualifiedGold.toLocaleString('en-US')} Vàng +{' '}
                            {REFERRAL_CONFIG.inviterPerQualifiedDiamonds} KC
                          </strong>{' '}
                          và tính mốc Skin Lửa Xanh Cyber!
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          const url = `${window.location.origin}${window.location.pathname}?ref=${profile?.referralCode ?? ''}`;
                          try {
                            await navigator.clipboard.writeText(url);
                            setCopiedRef(true);
                            window.setTimeout(() => setCopiedRef(false), 2000);
                          } catch {
                            // Ignore
                          }
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                        {copiedRef ? 'Đã Sao Chép Link Mời' : 'Sao Chép Link Chiêu Mộ'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {REFERRAL_CONFIG.milestones.map((ms) => {
                      const claimed = profile?.claimedReferralMilestones.includes(ms.count);
                      const ready = (profile?.qualifiedInviteesCount ?? 0) >= ms.count;

                      return (
                        <div
                          key={ms.count}
                          className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10182b] p-4"
                        >
                          <div>
                            <div className="text-xs font-bold text-amber-300">
                              MỐC {ms.count} ĐỒNG ĐỘI
                            </div>
                            <div className="mt-1 text-sm font-bold text-white">{ms.label}</div>
                            <div className="mt-2 font-mono text-xs text-slate-300 tabular-nums">
                              +{ms.gold.toLocaleString('en-US')} Vàng · +{ms.diamonds} KC
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy || !ready || claimed}
                            onClick={() =>
                              void runAction(async () => {
                                await liveOpsClient.claimReferralMilestone(ms.count);
                              }, `Đã nhận thưởng Mốc Chiêu Mộ ${ms.count} Đồng Đội!`)
                            }
                            className={`mt-4 rounded-lg py-2 text-xs font-bold cursor-pointer ${
                              claimed
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : ready
                                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                  : 'bg-slate-900 text-slate-500'
                            }`}
                          >
                            {claimed ? 'Đã Nhận' : ready ? 'Nhận Thưởng Mốc' : `Cần ${ms.count} người`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. TOP 100 BOUNTY LEADERBOARD ==================== */}
          {activeModal === 'LEADERBOARD' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Xếp hạng cập nhật trực tiếp theo Mức Truy Nã (Bounty ELO)</span>
                <span className="tabular-nums">
                  Tài khoản của bạn: {formatBountyCompact(profile?.bountyElo ?? 30_000_000)}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#10182b]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/10 bg-slate-950/80 text-xs text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Hạng</th>
                      <th className="px-4 py-3">Thuyền Trưởng</th>
                      <th className="px-4 py-3">Danh Hiệu</th>
                      <th className="px-4 py-3">Tướng Chủ Lực</th>
                      <th className="px-4 py-3 text-right">Thắng / Trận</th>
                      <th className="px-4 py-3 text-right">Mức Truy Nã</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 tabular-nums">
                    {leaderboard.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                          Chưa có dữ liệu bảng xếp hạng. Hãy đấu 1 trận để ghi danh!
                        </td>
                      </tr>
                    ) : (
                      leaderboard.map((row) => {
                        const rMeta = getBountyTierMeta(row.rankTier);
                        const fEntry =
                          FIGHTER_CATALOG[row.showcaseFighterId] ?? FIGHTER_CATALOG.luffy;
                        const isMe = row.uid === profile?.uid;
                        return (
                          <tr
                            key={row.uid}
                            className={isMe ? 'bg-amber-500/10 font-semibold' : 'hover:bg-white/[0.02]'}
                          >
                            <td className="px-4 py-2.5 font-mono font-bold text-amber-300">
                              #{row.rank}
                            </td>
                            <td className="px-4 py-2.5 text-white">
                              <span className="inline-flex items-center gap-1.5">
                                {row.rank <= 3 && <Trophy className="h-3.5 w-3.5 text-amber-400" />}
                                {row.username}
                                {row.isVip && (
                                  <span className="text-[10px] font-bold text-amber-300">· VIP</span>
                                )}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-xs text-slate-300">{rMeta.titleVi}</td>
                            <td className="px-4 py-2.5 text-xs text-slate-300">
                              <div className="flex items-center gap-2.5">
                                <div className="h-10 w-8 shrink-0 overflow-hidden rounded border border-white/15 bg-slate-950">
                                  <CharacterPortrait
                                    id={row.showcaseFighterId}
                                    className="h-full w-full"
                                  />
                                </div>
                                <span>
                                  {fEntry.commercialName} · {fEntry.tier}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-300">
                              {row.wins}/{row.matchesPlayed}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-300">
                              {formatBountyCompact(row.bountyElo)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
