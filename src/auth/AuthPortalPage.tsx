import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Anchor,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pause,
  Play,
  ShieldCheck,
  Swords,
  Ticket,
  User,
} from 'lucide-react';
import type { FighterId } from '../../shared/economyCatalog';
import { formatBountyCompact, getBountyTierMeta, INITIAL_BOUNTY_ELO } from '../../shared/combatConstants';
import {
  persistWebLang,
  readInitialWebLang,
  WEB_LANG_EVENT_NAME,
  WEB_LANG_STORAGE_KEY,
  type WebLang,
} from '../landing/landingData';
import { getAppLanguage } from '../i18n';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { GrandLineAtmosphereCanvas } from '../landing/GrandLineAtmosphereCanvas';
import { BrandEmblem, BrandTitleLogo } from '../components/BrandLogo';
import './authPortal.css';

export interface AuthPortalPageProps {
  initialTab?: 'LOGIN' | 'REGISTER';
  reasonMessage?: { vi: string; en: string } | null;
  profile: ClientUserProfile | null;
  onAuthenticated: (profile: ClientUserProfile, chosenFighterId?: string) => void;
  onBackToLanding: () => void;
  onEnterGameGuest: () => void;
}

export type CaptainPresetKey =
  | 'luffy_post_ts'
  | 'loki_elbaf'
  | 'zoro'
  | 'sanji'
  | 'shanks_crimson'
  | 'rayleigh_dark'
  | 'nami_storm'
  | 'luffy_pre_ts';

interface CaptainAvatarPreset {
  presetKey: CaptainPresetKey;
  fighterId: FighterId;
  shortLabel: string;
  shortLabelEn: string;
  posterCallsign: string;
  posterCallsignEn: string;
  epithetVi: string;
  epithetEn: string;
  tierBadge: string;
  portraitSrc: string;
  fallbackSrc: string;
}

import {
  isOriginalHeroEdition,
  sanitizeOriginalDisplayObject,
  resolveOriginalCharacterPortrait,
} from '../../shared/originalHeroEdition';

const RAW_CAPTAIN_AVATAR_PRESETS: readonly CaptainAvatarPreset[] = [
  {
    presetKey: 'luffy_post_ts',
    fighterId: 'luffy_post_ts',
    shortLabel: 'Luffy TS',
    shortLabelEn: 'Luffy TS',
    posterCallsign: 'MONKEY D. LUFFY',
    posterCallsignEn: 'MONKEY D. LUFFY',
    epithetVi: 'Luffy Đảo Người Cá · SS → Gear 5 SSS+',
    epithetEn: 'Fish-Man Isle Luffy · SS → Gear 5 SSS+',
    tierBadge: 'SS → SSS+',
    portraitSrc: '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
    fallbackSrc: '/assets/portraits/luffy_gear5_portrait_1796452155469.jpg',
  },
  {
    presetKey: 'loki_elbaf',
    fighterId: 'loki_elbaf',
    shortLabel: 'Loki',
    shortLabelEn: 'Loki',
    posterCallsign: 'HOÀNG TỬ LOKI',
    posterCallsignEn: 'PRINCE LOKI',
    epithetVi: 'Chiến Thần Elbaf · Búa Ragnir & Níðhöggr',
    epithetEn: 'Elbaf War God · Ragnir & Níðhöggr',
    tierBadge: 'SSS+',
    portraitSrc: '/assets/portraits/loki_elbaf.jpg?v=loki3',
    fallbackSrc: '/assets/portraits/kaido_anime_portrait_1796452154217.jpg',
  },
  {
    presetKey: 'zoro',
    fighterId: 'zoro',
    shortLabel: 'Zoro',
    shortLabelEn: 'Zoro',
    posterCallsign: 'RORONOA ZORO',
    posterCallsignEn: 'RORONOA ZORO',
    epithetVi: 'Thợ Săn Hải Tặc · Diêm Vương Haki',
    epithetEn: 'Pirate Hunter · King of Hell Haki',
    tierBadge: 'SS',
    portraitSrc: '/assets/portraits/zoro_anime_portrait_1796452151725.jpg',
    fallbackSrc: '/assets/portraits/zoro_pre_ts.jpg',
  },
  {
    presetKey: 'sanji',
    fighterId: 'sanji',
    shortLabel: 'Sanji',
    shortLabelEn: 'Sanji',
    posterCallsign: 'VINSMOKE SANJI',
    posterCallsignEn: 'VINSMOKE SANJI',
    epithetVi: 'Hắc Cước · Ifrit Jambe Lam Hỏa',
    epithetEn: 'Black Leg · Ifrit Jambe Blue Flame',
    tierBadge: 'SS',
    portraitSrc: '/assets/portraits/sanji_anime_portrait_1796452152394.jpg',
    fallbackSrc: '/assets/portraits/sanji_pre_ts.jpg',
  },
  {
    presetKey: 'shanks_crimson',
    fighterId: 'shanks_crimson',
    shortLabel: 'Shanks',
    shortLabelEn: 'Shanks',
    posterCallsign: 'AKAGAMI SHANKS',
    posterCallsignEn: 'RED-HAIRED SHANKS',
    epithetVi: 'Tứ Hoàng Tóc Đỏ · Thần Tị Kamusari',
    epithetEn: 'Crimson Yonko · Divine Departure Kamusari',
    tierBadge: 'SSS+',
    portraitSrc: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    fallbackSrc: '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
  },
  {
    presetKey: 'rayleigh_dark',
    fighterId: 'rayleigh_dark',
    shortLabel: 'Rayleigh',
    shortLabelEn: 'Rayleigh',
    posterCallsign: 'SILVERS RAYLEIGH',
    posterCallsignEn: 'SILVERS RAYLEIGH',
    epithetVi: 'Minh Vương Sabaody · Tam Sắc Haki',
    epithetEn: 'Dark King of Sabaody · Tri-Color Haki',
    tierBadge: 'SSS+',
    portraitSrc: '/assets/portraits/rayleigh_dark.jpg',
    fallbackSrc: '/assets/portraits/roger_king_portrait_1796504878153.jpg',
  },
  {
    presetKey: 'nami_storm',
    fighterId: 'nami_storm',
    shortLabel: 'Nami',
    shortLabelEn: 'Nami',
    posterCallsign: 'NAMI ZEUS',
    posterCallsignEn: 'NAMI & ZEUS',
    epithetVi: 'Hoa Tiêu Mũ Rơm · Triệu Hồi Mây Zeus',
    epithetEn: 'Straw Hat Navigator · Summons Cloud Zeus',
    tierBadge: 'HOMIE 3D',
    portraitSrc: '/assets/portraits/nami_storm.jpg',
    fallbackSrc: '/assets/portraits/nami_pre_ts.jpg',
  },
  {
    presetKey: 'luffy_pre_ts',
    fighterId: 'luffy',
    shortLabel: 'Luffy ĐH',
    shortLabelEn: 'Luffy EB',
    posterCallsign: 'LUFFY BIỂN ĐÔNG',
    posterCallsignEn: 'EAST BLUE LUFFY',
    epithetVi: 'Tướng Khởi Đầu Free · Gear 2 & Gear 3',
    epithetEn: 'Free Starter Fighter · Gear 2 & Gear 3',
    tierBadge: 'S',
    portraitSrc: '/assets/portraits/luffy_pre_ts.jpg',
    fallbackSrc: '/assets/portraits/luffy_anime_portrait_1796452148649.jpg',
  },
] as const;

const CAPTAIN_AVATAR_PRESETS: readonly CaptainAvatarPreset[] = isOriginalHeroEdition()
  ? sanitizeOriginalDisplayObject(RAW_CAPTAIN_AVATAR_PRESETS, 'vi').map(preset => ({
      ...preset,
      portraitSrc: resolveOriginalCharacterPortrait(preset.fighterId),
      fallbackSrc: '/assets/brand/emblem_grand_battle_grounds.png',
    }))
  : RAW_CAPTAIN_AVATAR_PRESETS;

interface AuthGrandLineSlideSpec {
  id: string;
  shortPillVi: string;
  shortPillEn: string;
  chapterRegionVi: string;
  chapterRegionEn: string;
  headlineVi: string;
  headlineEn: string;
  legendCaptionVi: string;
  legendCaptionEn: string;
  backdropChain: readonly string[];
  kenBurnsClass: 'kb-ocean' | 'kb-onigashima' | 'kb-elbaf' | 'kb-ranked';
  objectPosition: string;
  cameoSrc: string;
  linkedPresetKey: CaptainPresetKey;
}

const RAW_AUTH_GRANDLINE_SLIDES: readonly AuthGrandLineSlideSpec[] = [
  {
    id: 'auth-slide-fishman',
    shortPillVi: 'Đảo Người Cá',
    shortPillEn: 'Fish-Man Isle',
    chapterRegionVi: 'KHỞI HÀNH TÂN THẾ GIỚI · 60 FPS WEBGL2',
    chapterRegionEn: 'NEW WORLD DEPARTURE · 60 FPS WEBGL2',
    headlineVi: 'Luffy Đảo Người Cá · SS → Gear 5 Nika SSS+',
    headlineEn: 'Fish-Man Isle Luffy · SS → Gear 5 Nika SSS+',
    legendCaptionVi:
      'Tích hợp trọn vẹn 4 tầng biến hình trên tướng gốc, tặng ngay tàu Going Merry & 1,000,000 ฿ khi lập hồ sơ.',
    legendCaptionEn:
      'Packs all 4 transformation stages on one unified fighter, plus free Going Merry & 1,000,000 ฿ upon registration.',
    backdropChain: [
      '/assets/landing/hero_grandline_clash.jpg',
      '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
    ],
    kenBurnsClass: 'kb-ocean',
    objectPosition: '56% 24%',
    cameoSrc: '/assets/portraits/luffy_post_ts.jpg?v=fishman1',
    linkedPresetKey: 'luffy_post_ts',
  },
  {
    id: 'auth-slide-elbaf',
    shortPillVi: 'Vương Quốc Elbaf',
    shortPillEn: 'Elbaf Kingdom',
    chapterRegionVi: 'ĐẠI THỤ YGGDRASIL · ARC ELBAF MỚI NHẤT',
    chapterRegionEn: 'WORLD TREE YGGDRASIL · NEWEST ELBAF ARC',
    headlineVi: 'Hoàng Tử Loki & Kỳ Hạm Naglfar Elbaf',
    headlineEn: 'Prince Loki & Naglfar Elbaf Flagship',
    legendCaptionVi:
      'Giải ấn búa thần Ragnir, hóa Hắc Long Níðhöggr 2,850 HP và khai hỏa 8 cột sấm Đại Pháo Hắc Lôi Ragnarok.',
    legendCaptionEn:
      'Unchain hammer Ragnir, awaken 2,850 HP Black Dragon Níðhöggr, and unleash 8-bolt Ragnarok broadsides.',
    backdropChain: [
      '/assets/landing/arenas_world_panorama.jpg',
      '/assets/portraits/loki_elbaf.jpg?v=loki3',
    ],
    kenBurnsClass: 'kb-elbaf',
    objectPosition: '50% 32%',
    cameoSrc: '/assets/portraits/loki_elbaf.jpg?v=loki3',
    linkedPresetKey: 'loki_elbaf',
  },
  {
    id: 'auth-slide-onigashima',
    shortPillVi: 'Tủ Đồ Onigashima',
    shortPillEn: 'Onigashima Coat',
    chapterRegionVi: 'SABAODY → ELBAF · 36 TRANG PHỤC 3D',
    chapterRegionEn: 'SABAODY → ELBAF · 36 3D OUTFITS',
    headlineVi: 'Áo Khoác Tứ Hoàng Onigashima & Homies 3D',
    headlineEn: 'Onigashima Yonko Coat & 3D Homies',
    legendCaptionVi:
      'Lưu trữ vĩnh viễn Tủ Đồ 3D, 8 Kỳ Hạm Đại Pháo Lv.1–Lv.10 và 10 Linh Vật đồng hành trên Đám Mây.',
    legendCaptionEn:
      'Permanently saves your 3D Wardrobe, 8 Lv.1–Lv.10 Artillery Flagships, and 10 3D Companions in the Cloud.',
    backdropChain: [
      '/assets/landing/pets_and_awakening_keyart.jpg',
      '/assets/landing/hero_grandline_clash.jpg',
    ],
    kenBurnsClass: 'kb-onigashima',
    objectPosition: '50% 28%',
    cameoSrc: '/assets/portraits/outfits/skin_luffy_onigashima_cape.jpg',
    linkedPresetKey: 'luffy_post_ts',
  },
  {
    id: 'auth-slide-ranked',
    shortPillVi: 'Đấu Hạng 6★',
    shortPillEn: '6★ Ranked',
    chapterRegionVi: 'PHÒNG CHỜ GHÉP GHẾ 1V1 · 2V2 · 5V5',
    chapterRegionEn: '1V1 · 2V2 · 5V5 SEAT LOBBY & 2-PHASE DRAFT',
    headlineVi: 'Tháp Vinh Quang 6 Sao & Bỏ Phiếu Kỳ Hạm',
    headlineEn: '6-Star Prestige Road & Flagship Voting',
    legendCaptionVi:
      'Đồng bộ Điểm Bản Lĩnh RP, Khiên Bảo Hộ Sao 60 RP và Bảng Vàng Truy Nã xuyên suốt PC & Mobile.',
    legendCaptionEn:
      'Syncs Brave Points (RP), 60 RP Star Protection Shields, and Top Bounty Rankings across PC & Mobile.',
    backdropChain: [
      '/assets/landing/auth_portal_grandline.jpg',
      '/assets/landing/hero_grandline_clash.jpg',
    ],
    kenBurnsClass: 'kb-ranked',
    objectPosition: '50% 26%',
    cameoSrc: '/assets/portraits/shanks_crimson_portrait_1796504875263.jpg',
    linkedPresetKey: 'shanks_crimson',
  },
] as const;

const AUTH_GRANDLINE_SLIDES: readonly AuthGrandLineSlideSpec[] = isOriginalHeroEdition()
  ? sanitizeOriginalDisplayObject(RAW_AUTH_GRANDLINE_SLIDES, 'vi').map(slide => {
      const portrait = CAPTAIN_AVATAR_PRESETS.find(preset => preset.presetKey === slide.linkedPresetKey)?.portraitSrc
        ?? resolveOriginalCharacterPortrait('luffy');
      return { ...slide, cameoSrc: portrait, backdropChain: [portrait] };
    })
  : RAW_AUTH_GRANDLINE_SLIDES;

interface HakiStrengthInfo {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  fillHex: string;
  textClass: string;
}

function evaluateHakiPasswordStrength(pw: string, lang: WebLang): HakiStrengthInfo {
  const isEn = lang === 'en';
  if (!pw) {
    return {
      score: 0,
      label: isEn ? 'Minimum 6 characters' : 'Tối thiểu 6 ký tự',
      fillHex: '#475569',
      textClass: 'text-[#8a8477]',
    };
  }
  if (pw.length < 6) {
    return {
      score: 1,
      label: isEn ? 'Needs at least 6 characters' : 'Cần đủ ít nhất 6 ký tự',
      fillHex: '#d93829',
      textClass: 'text-[#f87171]',
    };
  }

  let points = 2;
  const hasLettersAndDigits = /[A-Za-z]/.test(pw) && /\d/.test(pw);
  const hasUpperOrSymbol = /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw);

  if (pw.length >= 8 && hasLettersAndDigits) {
    points = 3;
  }
  if (pw.length >= 10 && hasLettersAndDigits && hasUpperOrSymbol) {
    points = 4;
  }

  if (points === 2) {
    return {
      score: 2,
      label: isEn ? 'Valid · Observation Haki' : 'Hợp lệ · Haki Quan Sát',
      fillHex: '#e5b84b',
      textClass: 'text-[#e5b84b]',
    };
  }
  if (points === 3) {
    return {
      score: 3,
      label: isEn ? 'Strong · Armament Haki' : 'Mạnh · Haki Vũ Trang',
      fillHex: '#38bdf8',
      textClass: 'text-sky-300',
    };
  }
  return {
    score: 4,
    label: isEn ? 'Maximum · Conqueror Haki' : 'Tối đa · Haki Bá Vương',
    fillHex: '#10b981',
    textClass: 'text-emerald-300',
  };
}

function extractUrlReferralCode(): string {
  if (typeof window === 'undefined') return '';
  try {
    const searchRef = new URLSearchParams(window.location.search).get('ref');
    if (searchRef && /^[A-Za-z0-9]{4,16}$/.test(searchRef.trim())) {
      return searchRef.trim().toUpperCase();
    }
    const hashIdx = window.location.hash.indexOf('?');
    if (hashIdx >= 0) {
      const hashRef = new URLSearchParams(window.location.hash.slice(hashIdx)).get('ref');
      if (hashRef && /^[A-Za-z0-9]{4,16}$/.test(hashRef.trim())) {
        return hashRef.trim().toUpperCase();
      }
    }
  } catch {
    // Ignore malformed URL parameters
  }
  return '';
}

function buildFallbackRecoveryEmail(username: string): string {
  const cleanSlug =
    username
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 18) || 'captain';
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${cleanSlug}_${suffix}@pirate.grandbattlegrounds.vn`;
}

function resolveInitialPresetFromFighter(fighterId?: FighterId | null): CaptainPresetKey {
  if (!fighterId) return 'luffy_post_ts';
  if (fighterId === 'luffy') return 'luffy_pre_ts';
  const found = CAPTAIN_AVATAR_PRESETS.find((p) => p.fighterId === fighterId);
  return found ? found.presetKey : 'luffy_post_ts';
}

interface SealCelebrationState {
  profile: ClientUserProfile;
  chosenFighterId: FighterId;
  actionLabelVi: string;
  referralBonusNote: string | null;
}

export function AuthPortalPage({
  initialTab = 'LOGIN',
  reasonMessage = null,
  profile,
  onAuthenticated,
  onBackToLanding,
  onEnterGameGuest,
}: AuthPortalPageProps): React.ReactElement {
  // Opened from inside the game (with a reason) it speaks the language of the game.
  const [lang, setLang] = useState<WebLang>(() =>
    reasonMessage ? (getAppLanguage() === 'vi' ? 'vn' : 'en') : readInitialWebLang()
  );
  const isEn = lang === 'en';
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>(initialTab);

  // Sync EN/VN preference across `/welcome` and `/login`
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

  // 60 FPS GPU Cinema Reel State
  const [authSlideIdx, setAuthSlideIdx] = useState<number>(0);
  const [authSlidePaused, setAuthSlidePaused] = useState<boolean>(false);
  const [slideFallbackMap, setSlideFallbackMap] = useState<Record<string, number>>({});
  const authPillProgressRefs = useRef<Array<HTMLDivElement | null>>([]);
  const authSlideElapsedRef = useRef<number>(0);
  const authSlidePausedRef = useRef<boolean>(false);

  useEffect(() => {
    authSlidePausedRef.current = authSlidePaused;
  }, [authSlidePaused]);

  const selectAuthSlide = useCallback((nextIdx: number) => {
    const count = AUTH_GRANDLINE_SLIDES.length;
    const normalized = ((nextIdx % count) + count) % count;
    authSlideElapsedRef.current = 0;
    authPillProgressRefs.current.forEach((el, idx) => {
      if (el) {
        el.style.transform = idx < normalized ? 'scaleX(1)' : 'scaleX(0)';
      }
    });
    setAuthSlideIdx(normalized);
  }, []);

  useEffect(() => {
    const AUTH_SLIDE_DURATION_MS = 5200;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;

      if (!authSlidePausedRef.current) {
        authSlideElapsedRef.current += dt;
        const ratio = Math.min(1, authSlideElapsedRef.current / AUTH_SLIDE_DURATION_MS);
        const activeBar = authPillProgressRefs.current[authSlideIdx];
        if (activeBar) {
          activeBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
        }
        if (authSlideElapsedRef.current >= AUTH_SLIDE_DURATION_MS) {
          authSlideElapsedRef.current = 0;
          setAuthSlideIdx((prev) => (prev + 1) % AUTH_GRANDLINE_SLIDES.length);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [authSlideIdx]);

  const activeAuthSlide = AUTH_GRANDLINE_SLIDES[authSlideIdx] ?? AUTH_GRANDLINE_SLIDES[0];

  // Captain Avatar Preset
  const [selectedPresetKey, setSelectedPresetKey] = useState<CaptainPresetKey>(() =>
    resolveInitialPresetFromFighter(profile?.showcaseFighterId)
  );
  const userPickedPresetRef = useRef<boolean>(false);
  const [portraitFallbackMap, setPortraitFallbackMap] = useState<Record<string, boolean>>({});

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState<string>('');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [showLoginPw, setShowLoginPw] = useState<boolean>(false);

  // Register Form State
  const [regUsername, setRegUsername] = useState<string>(() => {
    if (profile?.username && !profile.username.startsWith('ThuyenTruong_')) {
      return profile.username.slice(0, 20);
    }
    return '';
  });
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [showRegPw, setShowRegPw] = useState<boolean>(false);
  const [referralCode, setReferralCode] = useState<string>(() => extractUrlReferralCode());
  const [prefilledRefFromUrl] = useState<boolean>(() => Boolean(extractUrlReferralCode()));

  // Shared UX State
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOwnRef, setCopiedOwnRef] = useState<boolean>(false);
  const [switchAccountMode, setSwitchAccountMode] = useState<boolean>(false);
  const [onlineCount, setOnlineCount] = useState<number>(() => liveOpsClient.getRealtimeState().onlinePlayers);

  // Conqueror Seal Confirmation State
  const [sealCelebration, setSealCelebration] = useState<SealCelebrationState | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMode(initialTab);
    setErrorMsg(null);
  }, [initialTab]);

  useEffect(() => {
    const unsub = liveOpsClient.subscribeRealtime((rt) => {
      setOnlineCount(rt.onlinePlayers);
    });
    return () => {
      unsub();
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
    };
  }, []);

  const selectedPreset = useMemo(
    () =>
      CAPTAIN_AVATAR_PRESETS.find((p) => p.presetKey === selectedPresetKey) ??
      CAPTAIN_AVATAR_PRESETS[0],
    [selectedPresetKey]
  );

  const isRegisteredUser = Boolean(profile && !profile.isGuest);
  const activeDisplayProfile = sealCelebration?.profile ?? (isRegisteredUser ? profile : null);

  const livePosterName = useMemo(() => {
    if (sealCelebration) {
      return sealCelebration.profile.username.toUpperCase();
    }
    if (mode === 'REGISTER' && regUsername.trim().length > 0) {
      return regUsername.trim().toUpperCase();
    }
    if (mode === 'LOGIN' && loginIdentifier.trim().length > 0) {
      const raw = loginIdentifier.trim();
      const beforeAt = raw.includes('@') ? raw.split('@')[0] : raw;
      if (beforeAt.length > 0) {
        return beforeAt.toUpperCase();
      }
    }
    if (isRegisteredUser && profile?.username && !switchAccountMode) {
      return profile.username.toUpperCase();
    }
    return isEn ? selectedPreset.posterCallsignEn : selectedPreset.posterCallsign;
  }, [
    sealCelebration,
    mode,
    regUsername,
    loginIdentifier,
    isRegisteredUser,
    profile?.username,
    switchAccountMode,
    isEn,
    selectedPreset.posterCallsign,
    selectedPreset.posterCallsignEn,
  ]);

  const livePosterBounty = useMemo(() => {
    if (activeDisplayProfile && !switchAccountMode) {
      return Math.max(INITIAL_BOUNTY_ELO, activeDisplayProfile.bountyElo);
    }
    return INITIAL_BOUNTY_ELO;
  }, [activeDisplayProfile, switchAccountMode]);

  const liveRankMeta = useMemo(
    () => getBountyTierMeta(activeDisplayProfile?.rankTier ?? 'ROOKIE'),
    [activeDisplayProfile?.rankTier]
  );

  const hakiStrength = useMemo(
    () => evaluateHakiPasswordStrength(regPassword, lang),
    [regPassword, lang]
  );

  const handleKeyModifiers = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  }, []);

  const finalizeAndLaunch = useCallback(
    (celebration: SealCelebrationState) => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
      onAuthenticated(celebration.profile, celebration.chosenFighterId);
    },
    [onAuthenticated]
  );

  const navigateToAdminPortal = useCallback(() => {
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
      launchTimerRef.current = null;
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/admin');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, []);

  const triggerConquerorStampAndLaunch = useCallback(
    (
      authenticatedProfile: ClientUserProfile,
      chosenFighterId: FighterId,
      actionLabelVi: string,
      referralBonusNote: string | null = null
    ) => {
      const nextCelebration: SealCelebrationState = {
        profile: authenticatedProfile,
        chosenFighterId,
        actionLabelVi,
        referralBonusNote,
      };
      setSealCelebration(nextCelebration);

      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Smoothly auto-enter the 3D Lobby for BOTH regular captains and Admin
      // (Admin still sees the `/admin` shortcut during the seal animation and in the Lobby header!)
      launchTimerRef.current = window.setTimeout(
        () => {
          launchTimerRef.current = null;
          setSealCelebration(null);
          onAuthenticated(authenticatedProfile, chosenFighterId);
        },
        prefersReduced ? 280 : authenticatedProfile.isAdmin ? 950 : 880
      );
    },
    [onAuthenticated]
  );

  const syncShowcaseAvatarInBackground = useCallback(
    (baseProfile: ClientUserProfile, chosenFighterId: FighterId): void => {
      if (
        userPickedPresetRef.current &&
        baseProfile.ownedFighters?.includes(chosenFighterId) &&
        baseProfile.showcaseFighterId !== chosenFighterId
      ) {
        void liveOpsClient.equipLoadout({ showcaseFighterId: chosenFighterId }).catch(() => {});
      }
    },
    []
  );

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sealCelebration) return;
    setErrorMsg(null);

    const cleanId = loginIdentifier.trim();
    if (!cleanId) {
      setErrorMsg(
        isEn
          ? 'Please enter your Captain Username or registered Email.'
          : 'Vui lòng nhập Tên Hải Tặc (Username) hoặc Email đã đăng ký.'
      );
      return;
    }
    if (!loginPassword) {
      setErrorMsg(
        isEn
          ? 'Please enter your captain password.'
          : 'Vui lòng nhập mật khẩu thuyền trưởng.'
      );
      return;
    }

    setBusy(true);
    try {
      const updated = await liveOpsClient.loginAccount({
        identifier: cleanId,
        password: loginPassword,
      });
      setLoginPassword('');
      const targetFighterId: FighterId = userPickedPresetRef.current
        ? selectedPreset.fighterId
        : (updated.showcaseFighterId ?? selectedPreset.fighterId);
      syncShowcaseAvatarInBackground(updated, targetFighterId);
      triggerConquerorStampAndLaunch(
        updated,
        targetFighterId,
        isEn ? 'ACCOUNT VERIFIED SUCCESSFULLY' : 'XÁC THỰC TÀI KHOẢN THÀNH CÔNG'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to sign in. Please verify your Captain Name and Password.'
            : 'Không thể đăng nhập. Vui lòng kiểm tra lại Tên Hải Tặc và Mật khẩu.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || sealCelebration) return;
    setErrorMsg(null);

    const cleanUsername = regUsername.trim().replace(/[<>]/g, '');
    if (cleanUsername.length < 3 || cleanUsername.length > 20) {
      setErrorMsg(
        isEn
          ? 'Captain Name must be 3 to 20 characters.'
          : 'Tên Hải Tặc cần từ 3 đến 20 ký tự.'
      );
      return;
    }

    const cleanEmailInput = regEmail.trim().toLowerCase();
    if (cleanEmailInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmailInput)) {
      setErrorMsg(
        isEn
          ? 'Invalid recovery email format (or leave blank if unlinked).'
          : 'Email khôi phục chưa đúng định dạng (hoặc để trống nếu chưa liên kết).'
      );
      return;
    }

    if (regPassword.length < 6) {
      setErrorMsg(
        isEn
          ? 'Security password must be at least 6 characters.'
          : 'Mật khẩu bảo mật cần tối thiểu 6 ký tự.'
      );
      return;
    }

    const cleanRefCode = referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanRefCode && (cleanRefCode.length < 4 || cleanRefCode.length > 16)) {
      setErrorMsg(
        isEn
          ? 'Crew Referral Code must be 4–16 alphanumeric characters (or blank).'
          : 'Mã Đồng Đội gồm từ 4–16 ký tự chữ và số (hoặc để trống).'
      );
      return;
    }

    const effectiveEmail = cleanEmailInput || buildFallbackRecoveryEmail(cleanUsername);

    setBusy(true);
    try {
      let updated = await liveOpsClient.registerAccount({
        email: effectiveEmail,
        username: cleanUsername,
        password: regPassword,
      });
      setRegPassword('');

      let referralBonusNote: string | null = null;
      if (cleanRefCode) {
        if (!updated.referredByUid) {
          try {
            const refRes = await liveOpsClient.applyFriendReferralCode(cleanRefCode);
            updated = refRes.profile;
            referralBonusNote =
              refRes.ticketsGranted > 0
                ? isEn
                  ? `Linked with crewmate ${refRes.partnerName} · +${refRes.ticketsGranted} S-Tier Ticket`
                  : `Đã kết nối đồng đội ${refRes.partnerName} · +${refRes.ticketsGranted} Vé Tướng S`
                : isEn
                  ? `Activated Crew Code with ${refRes.partnerName}`
                  : `Đã kích hoạt Mã Đồng Đội cùng ${refRes.partnerName}`;
          } catch {
            referralBonusNote = isEn
              ? 'Profile created (Verify Crew Code in Lobby)'
              : 'Đã lập hồ sơ (Có thể kiểm tra Mã Đồng Đội tại Sảnh)';
          }
        } else {
          referralBonusNote = isEn
            ? 'Crew referral link & recruit reward recorded'
            : 'Đã ghi nhận liên kết Mã Đồng Đội & quà chiêu mộ';
        }
      }

      syncShowcaseAvatarInBackground(updated, selectedPreset.fighterId);

      triggerConquerorStampAndLaunch(
        updated,
        selectedPreset.fighterId,
        isEn
          ? 'ISSUED 1,000,000 ฿ WANTED & GOING MERRY'
          : 'ĐÃ CẤP LỆNH TRUY NÃ 1,000,000 ฿ & GOING MERRY',
        referralBonusNote
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Registration could not be completed. Please try another Captain Name.'
            : 'Không thể hoàn tất đăng ký. Vui lòng thử lại với Tên Hải Tặc khác.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleQuickConnect = async () => {
    if (busy || sealCelebration) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      let updated = await liveOpsClient.linkGoogleAccount();
      let referralBonusNote: string | null = null;
      const cleanRefCode = referralCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanRefCode && !updated.referredByUid) {
        try {
          const refRes = await liveOpsClient.applyFriendReferralCode(cleanRefCode);
          updated = refRes.profile;
          referralBonusNote = isEn
            ? `Linked with crewmate ${refRes.partnerName}`
            : `Đã kết nối đồng đội ${refRes.partnerName}`;
        } catch {
          // Ignore optional referral mismatch on Google quick-connect
        }
      }
      const targetFighterId: FighterId = userPickedPresetRef.current
        ? selectedPreset.fighterId
        : (updated.showcaseFighterId ?? selectedPreset.fighterId);
      syncShowcaseAvatarInBackground(updated, targetFighterId);
      triggerConquerorStampAndLaunch(
        updated,
        targetFighterId,
        isEn ? 'GOOGLE CLOUD SYNC COMPLETE' : 'ĐỒNG BỘ GOOGLE CLOUD THÀNH CÔNG',
        referralBonusNote
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to open Google sign-in window. You can Login or Register directly above.'
            : 'Không thể mở cửa sổ Google. Bạn có thể Đăng Nhập hoặc Đăng Ký trực tiếp bên trên.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogoutToSwitch = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await liveOpsClient.logoutToGuest();
      setSwitchAccountMode(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to switch accounts.'
            : 'Không thể chuyển tài khoản.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyOwnReferral = async () => {
    if (!profile?.referralCode) return;
    try {
      await navigator.clipboard.writeText(profile.referralCode);
      setCopiedOwnRef(true);
      window.setTimeout(() => setCopiedOwnRef(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const currentPortraitSrc = portraitFallbackMap[selectedPreset.presetKey]
    ? selectedPreset.fallbackSrc
    : selectedPreset.portraitSrc;

  return (
    <div
      data-testid="auth-portal-page"
      className="auth-portal-viewport"
    >
      <div className="min-h-dvh w-full grid grid-cols-1 lg:grid-cols-[1fr_500px] xl:grid-cols-[1fr_528px]">
        {/* ===================================================================
            LEFT VISUAL SHOWCASE HALF:
            Full-Bleed 60 FPS Animated One Piece Cinema Reel + Bottom-Left Filmstrip
            (Zero Floating SaaS Stat Bubbles / Zero Glass Clutter!)
            =================================================================== */}
        <section
          aria-label={isEn ? 'GRAND BATTLE GROUNDS Cinema Showcase' : 'Trình Chiếu Điện Ảnh Đại Hải Trình'}
          onMouseEnter={() => setAuthSlidePaused(true)}
          onMouseLeave={() => setAuthSlidePaused(false)}
          className="auth-cinema-stage relative flex min-h-[300px] sm:min-h-[360px] lg:min-h-dvh flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#e5b84b]/20 p-5 sm:p-8 lg:p-10"
        >
          {/* 60 FPS Ken Burns Cinema Backdrop Slides */}
          <div className="absolute inset-0" aria-hidden="true">
            {AUTH_GRANDLINE_SLIDES.map((slide, idx) => {
              const isCurrent = idx === authSlideIdx;
              const fbIdx = slideFallbackMap[slide.id] ?? 0;
              const resolvedSrc =
                slide.backdropChain[Math.min(fbIdx, slide.backdropChain.length - 1)];

              return (
                <div
                  key={slide.id}
                  className={`auth-backdrop-slide ${isCurrent ? 'is-active' : ''}`}
                >
                  <img
                    src={resolvedSrc}
                    alt=""
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    onError={() => {
                      setSlideFallbackMap((prev) => {
                        const curr = prev[slide.id] ?? 0;
                        if (curr + 1 < slide.backdropChain.length) {
                          return { ...prev, [slide.id]: curr + 1 };
                        }
                        return prev;
                      });
                    }}
                    style={{ objectPosition: slide.objectPosition }}
                    className={`auth-ken-burns-img ${slide.kenBurnsClass}`}
                  />
                </div>
              );
            })}
            <div className="auth-cinema-vignette" />
            {/* Subtle Ambient Golden Haki Motes */}
            {[
              { left: '12%', top: '76%', size: 4, color: 'rgba(229,184,75,0.65)', dur: '11s', delay: '0s' },
              { left: '34%', top: '64%', size: 3, color: 'rgba(56,189,248,0.55)', dur: '14s', delay: '2s' },
              { left: '66%', top: '78%', size: 5, color: 'rgba(229,184,75,0.6)', dur: '12.5s', delay: '3.5s' },
              { left: '84%', top: '58%', size: 3, color: 'rgba(229,184,75,0.55)', dur: '13s', delay: '1s' },
            ].map((mote, i) => (
              <span
                key={i}
                className="auth-ambient-mote"
                style={
                  {
                    left: mote.left,
                    top: mote.top,
                    width: `${mote.size}px`,
                    height: `${mote.size}px`,
                    backgroundColor: mote.color,
                    '--mote-dur': mote.dur,
                    '--mote-delay': mote.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Top-Left Official Publisher Bar & Back to /welcome */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="auth-back-to-landing"
                onClick={onBackToLanding}
                className="auth-nav-pill inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#070b14]/90 px-3 py-2 text-xs font-bold text-[#f8f5ee] hover:text-[#e5b84b] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
                <span>{isEn ? 'Home' : 'Trang Chủ'}</span>
              </button>

              <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-[#f8f5ee]">
                <BrandEmblem className="h-7 w-7 shrink-0 object-contain drop-shadow-[0_2px_10px_rgba(229,184,75,0.4)]" />
                <span className="auth-crest-shimmer rounded border border-[#e5b84b]/35 bg-[#070b14]/80 px-2 py-0.5 font-display text-sm tracking-wide uppercase text-[#e5b84b]">
                  GRAND BATTLE GROUNDS
                </span>
                <span className="text-[#8a8477]">·</span>
                <span className="font-mono-num text-[#b7b1a4]">
                  {onlineCount > 1
                    ? `${onlineCount.toLocaleString('en-US')} ${isEn ? 'PLAYERS ONLINE' : 'NGƯỜI ĐANG CHƠI'}`
                    : isEn ? 'SERVER ONLINE · 60 FPS' : 'MÁY CHỦ ĐANG MỞ · 60 FPS'}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom-Left Cinema Chapter Caption & Manual Filmstrip Selector */}
          <div
            data-testid="auth-grandline-slideshow"
            className="relative z-10 mt-10 max-w-2xl"
          >
            <div key={activeAuthSlide.id} className="auth-slide-caption-enter">
              <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-wider text-[#e5b84b]">
                <span className="h-px w-6 bg-[#e5b84b]" aria-hidden="true" />
                <span>
                  {isEn ? activeAuthSlide.chapterRegionEn : activeAuthSlide.chapterRegionVi}
                </span>
              </div>

              <h1 className="font-display mt-2 text-2xl sm:text-4xl lg:text-[42px] font-bold uppercase leading-[1.04] text-[#f8f5ee]">
                {isEn ? activeAuthSlide.headlineEn : activeAuthSlide.headlineVi}
              </h1>

              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#f8f5ee]/88 max-w-[58ch]">
                {isEn ? activeAuthSlide.legendCaptionEn : activeAuthSlide.legendCaptionVi}
              </p>
            </div>

            {/* Animated Progress Dots matching /welcome */}
            <div className="mt-4 flex items-center gap-2" aria-hidden="true">
              {AUTH_GRANDLINE_SLIDES.map((s, idx) => (
                <span
                  key={s.id}
                  className={`auth-progress-dot ${
                    idx === authSlideIdx ? 'is-active w-7' : 'w-2'
                  }`}
                />
              ))}
            </div>

            {/* Filmstrip Controls & 4 Manual Chapter Selector Tabs */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div
                role="tablist"
                aria-label={isEn ? 'Select showcase chapter' : 'Chọn chương điện ảnh Đại Hải Trình'}
                className="grid flex-1 grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {AUTH_GRANDLINE_SLIDES.map((s, idx) => {
                  const active = idx === authSlideIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      data-testid={`auth-slide-pill-${idx}`}
                      aria-selected={active}
                      onClick={() => {
                        selectAuthSlide(idx);
                        setSelectedPresetKey(s.linkedPresetKey);
                      }}
                      className={`auth-slide-pill flex items-center gap-2 rounded-lg border p-2 text-left cursor-pointer ${
                        active
                          ? 'border-[#e5b84b] bg-[#0a0f1c]/95 text-[#f8f5ee]'
                          : 'border-[#e5b84b]/20 bg-[#070b14]/85 text-[#b7b1a4] hover:border-[#e5b84b]/50 hover:text-[#f8f5ee]'
                      }`}
                    >
                      <div className="w-7 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/35 bg-[#050811]">
                        <img
                          src={s.cameoSrc}
                          alt=""
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-bold">
                          {isEn ? s.shortPillEn : s.shortPillVi}
                        </div>
                        <div
                          aria-hidden="true"
                          className="mt-1.5 h-[2px] w-full overflow-hidden bg-[#141d33]"
                        >
                          <div
                            ref={(el) => {
                              authPillProgressRefs.current[idx] = el;
                            }}
                            className="h-full w-full origin-left bg-[#e5b84b]"
                            style={{
                              transform: active
                                ? 'scaleX(0)'
                                : idx < authSlideIdx
                                  ? 'scaleX(1)'
                                  : 'scaleX(0)',
                              willChange: 'transform',
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthSlidePaused((v) => !v)}
                  aria-label={
                    authSlidePaused
                      ? isEn
                        ? 'Resume slideshow'
                        : 'Tiếp tục trình chiếu'
                      : isEn
                        ? 'Pause slideshow'
                        : 'Tạm dừng trình chiếu'
                  }
                  className="auth-nav-pill flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/25 bg-[#070b14]/90 text-[#f8f5ee] cursor-pointer"
                >
                  {authSlidePaused ? (
                    <Play className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
                  ) : (
                    <Pause className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.75} />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="auth-slideshow-prev"
                  onClick={() => selectAuthSlide(authSlideIdx - 1)}
                  aria-label={isEn ? 'Previous slide' : 'Cảnh Hải Trình trước'}
                  className="auth-nav-pill flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/25 bg-[#070b14]/90 text-[#f8f5ee] hover:text-[#e5b84b] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  data-testid="auth-slideshow-next"
                  onClick={() => selectAuthSlide(authSlideIdx + 1)}
                  aria-label={isEn ? 'Next slide' : 'Cảnh Hải Trình tiếp theo'}
                  className="auth-nav-pill flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5b84b]/25 bg-[#070b14]/90 text-[#f8f5ee] hover:text-[#e5b84b] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            RIGHT ACCOUNT GATEWAY PANEL:
            Architectural Deep-Obsidian Dossier (#0A0F1C, 1px Warm Brass, 12px Radius)
            =================================================================== */}
        <main
          aria-label={isEn ? 'Captain Account Gateway' : 'Cổng Tài Khoản Thuyền Trưởng'}
          className="relative z-[29] flex flex-col justify-center bg-[#070b14] px-4 py-6 sm:px-7 lg:px-8 lg:py-8 short:py-3"
        >
          <div className="w-full max-w-[448px] mx-auto">
            <BrandTitleLogo
              priority
              className="mb-3 h-14 sm:h-16 short:hidden w-auto max-w-[300px] mx-auto object-contain drop-shadow-[0_4px_20px_rgba(229,184,75,0.28)]"
            />
            {/* Top Quick Play Guest Action Bar + EN | VN Toggle */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-bold uppercase tracking-wider text-[#b7b1a4]">
                GRAND BATTLE GROUNDS
              </span>

              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Language toggle"
                  data-testid="auth-lang-toggle"
                  className="inline-flex items-center rounded-lg border border-[#e5b84b]/40 bg-[#0f1628] p-0.5"
                >
                  {(['en', 'vn'] as const).map((code) => {
                    const active = lang === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        data-testid={`auth-lang-${code}`}
                        onClick={() => handleToggleLang(code)}
                        className={`rounded-md px-2 py-1 text-[10.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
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
                  data-testid="auth-enter-guest"
                  onClick={onEnterGameGuest}
                  className="auth-nav-pill inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/40 bg-[#0f1628] px-3 py-1.5 text-xs font-bold text-[#e5b84b] hover:text-[#f8f5ee] cursor-pointer"
                >
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{isEn ? 'Play Now (Guest)' : 'Chơi Ngay (Khách)'}</span>
                </button>
              </div>
            </div>

            {/* Architectural Deep-Obsidian Account Dossier Card */}
            <div className="auth-deck-card p-5 sm:p-6 short:p-4 overflow-hidden">
              {/* Conqueror Seal Confirmation Overlay (Preserves Admin `/admin` Choice!) */}
              {sealCelebration && (
                <div
                  data-testid="auth-conqueror-seal-overlay"
                  className="auth-haki-seal-backdrop absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#070b14]/96 px-6 text-center"
                >
                  <div className="auth-haki-seal-stamp w-full rounded-xl border border-[#e5b84b] bg-[#0f1628] px-5 py-5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#e5b84b]">
                      {isEn
                        ? 'MARINE HQ · PROFILE VERIFIED'
                        : 'MARINE HQ · HỒ SƠ ĐÃ XÁC THỰC'}
                    </div>
                    <div className="mt-1 font-display text-xl sm:text-2xl font-bold uppercase text-[#f8f5ee]">
                      {sealCelebration.actionLabelVi}
                    </div>
                    <div className="mt-1.5 font-mono-num text-sm font-extrabold text-[#e5b84b]">
                      {sealCelebration.profile.username} · ฿{' '}
                      {sealCelebration.profile.bountyElo.toLocaleString('en-US')}-
                    </div>
                  </div>

                  {sealCelebration.referralBonusNote && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#e5b84b]/35 bg-[#0f1628] px-3 py-2 text-xs font-bold text-[#e5b84b]">
                      <Gift className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                      <span>{sealCelebration.referralBonusNote}</span>
                    </p>
                  )}

                  <p className="mt-3 text-xs text-[#b7b1a4]">
                    {sealCelebration.profile.isAdmin
                      ? isEn
                        ? 'Unlocked 100% Fighters, Flagships, Diamonds & Server Admin Privileges.'
                        : 'Đã mở khóa 100% Tướng, Chiến Hạm, Kim Cương & Quyền Quản Trị Máy Chủ.'
                      : isEn
                        ? 'Syncing Captain dossier and deploying into 3D Arenas...'
                        : 'Đang đồng bộ hồ sơ tiến vào Đại Hải Trình 3D...'}
                  </p>

                  <div className="mt-4 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5 w-full">
                    {sealCelebration.profile.isAdmin && (
                      <button
                        type="button"
                        data-testid="auth-portal-enter-admin"
                        onClick={navigateToAdminPortal}
                        className="auth-submit-gold w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 font-display text-xs font-bold uppercase tracking-wide cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        <span>
                          {isEn ? 'Enter Admin Portal' : 'Vào Trang Quản Trị Admin'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => finalizeAndLaunch(sealCelebration)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg border border-[#e5b84b]/45 bg-[#0f1628] px-4 py-2.5 font-display text-xs font-bold uppercase tracking-wide text-[#f8f5ee] hover:border-[#e5b84b] cursor-pointer"
                    >
                      <Swords className="h-4 w-4 text-[#e5b84b] shrink-0" strokeWidth={1.75} />
                      <span>
                        {isEn ? 'Enter Battle Lobby Now' : 'Vào Sảnh Chiến Đấu Ngay'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Optional Gate / Redirect Reason Banner */}
              {reasonMessage && (
                <div
                  data-testid="auth-reason-banner"
                  className="mb-4 rounded-lg border border-[#e5b84b]/40 bg-[#0f1628] px-3.5 py-2.5 text-xs font-semibold text-[#f8f5ee] flex items-start gap-2"
                >
                  <Anchor className="h-4 w-4 text-[#e5b84b] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{isEn ? reasonMessage.en : reasonMessage.vi}</span>
                </div>
              )}

              {/* Live Captain Identity Dossier Header (Preserves Live Callsign, Bounty & Uncropped 3:4 Avatar!) */}
              <div
                data-testid="auth-live-wanted-poster"
                className={`mb-4 short:mb-3 rounded-lg border border-[#e5b84b]/22 bg-[#060912] p-3 short:p-2 ${isRegisteredUser ? '' : 'short:hidden'}`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 aspect-[3/4] shrink-0 overflow-hidden rounded border border-[#e5b84b]/45 bg-[#050811]">
                    <img
                      key={selectedPreset.presetKey}
                      src={currentPortraitSrc}
                      alt={isEn ? selectedPreset.posterCallsignEn : selectedPreset.posterCallsign}
                      onError={() =>
                        setPortraitFallbackMap((prev) => ({
                          ...prev,
                          [selectedPreset.presetKey]: true,
                        }))
                      }
                      className="h-full w-full object-cover object-top"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#e5b84b]">
                        WANTED · {selectedPreset.tierBadge}
                      </span>
                      {(sealCelebration || (isRegisteredUser && !switchAccountMode)) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span>{isEn ? 'AUTHENTICATED' : 'ĐÃ XÁC THỰC'}</span>
                        </span>
                      )}
                    </div>

                    <div
                      data-testid="auth-poster-captain-name"
                      className="font-display truncate text-lg font-bold uppercase text-[#f8f5ee] leading-snug"
                    >
                      {livePosterName}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[#b7b1a4]">
                        {isEn ? selectedPreset.epithetEn : selectedPreset.epithetVi}
                      </span>
                      <span className="font-mono-num shrink-0 font-extrabold text-[#e5b84b]">
                        ฿ {livePosterBounty.toLocaleString('en-US')}-
                      </span>
                    </div>
                  </div>
                </div>

                {/* Compact 8-Captain Uncropped Avatar Strip */}
                <div className="mt-2.5 grid grid-cols-8 gap-1.5 pt-2.5 border-t border-[#e5b84b]/12">
                  {CAPTAIN_AVATAR_PRESETS.map((preset) => {
                    const active = preset.presetKey === selectedPresetKey;
                    const src = portraitFallbackMap[preset.presetKey]
                      ? preset.fallbackSrc
                      : preset.portraitSrc;
                    return (
                      <button
                        key={preset.presetKey}
                        type="button"
                        title={
                          isEn
                            ? `${preset.posterCallsignEn} — ${preset.epithetEn}`
                            : `${preset.posterCallsign} — ${preset.epithetVi}`
                        }
                        onClick={() => {
                          userPickedPresetRef.current = true;
                          setSelectedPresetKey(preset.presetKey);
                        }}
                        className={`auth-avatar-chip aspect-[3/4] overflow-hidden rounded border cursor-pointer ${
                          active
                            ? 'border-[#e5b84b] ring-1 ring-[#e5b84b]'
                            : 'border-[#e5b84b]/15 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={src}
                          alt={isEn ? preset.shortLabelEn : preset.shortLabel}
                          onError={() =>
                            setPortraitFallbackMap((prev) => ({
                              ...prev,
                              [preset.presetKey]: true,
                            }))
                          }
                          className="h-full w-full object-cover object-top"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* =============================================================
                  LOGGED-IN REGISTERED CAPTAIN DOSSIER (Includes Admin `/admin`!)
                  ============================================================= */}
              {isRegisteredUser && profile && !switchAccountMode ? (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold uppercase text-[#f8f5ee]">
                      {isEn
                        ? `Welcome back, ${profile.username}`
                        : `Chào mừng trở lại, ${profile.username}`}
                    </h2>
                    <p className="mt-1 text-xs text-[#b7b1a4]">
                      {isEn ? 'Current Rank:' : 'Cấp bậc hiện tại:'}{' '}
                      <strong className="text-[#e5b84b]">
                        {isEn ? liveRankMeta.titleEn : liveRankMeta.titleVi}
                      </strong>{' '}
                      ·{' '}
                      {isEn
                        ? '100% Fighters, Flagships & Vault Synced.'
                        : 'Đồng bộ 100% Tướng, Chiến Hạm & Kho Báu.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-[#e5b84b]/20 bg-[#060912] p-3">
                      <div className="text-[10.5px] font-semibold text-[#b7b1a4]">
                        {isEn ? 'Wanted Bounty (ELO)' : 'Tiền Truy Nã (ELO)'}
                      </div>
                      <div className="mt-0.5 font-mono-num text-sm font-extrabold text-[#e5b84b]">
                        {formatBountyCompact(profile.bountyElo)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#e5b84b]/20 bg-[#060912] p-3">
                      <div className="text-[10.5px] font-semibold text-[#b7b1a4]">
                        {isEn ? 'Fleet Treasury' : 'Kho Báu Hạm Đội'}
                      </div>
                      <div className="mt-0.5 font-mono-num text-sm font-extrabold text-[#f8f5ee]">
                        {profile.gold.toLocaleString('en-US')} {isEn ? 'Gold' : 'Vàng'} ·{' '}
                        <span className="text-[#e5b84b]">
                          {profile.diamonds.toLocaleString('en-US')} {isEn ? 'Dia' : 'KC'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[#e5b84b]/22 bg-[#060912] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10.5px] font-semibold text-[#b7b1a4]">
                        {isEn
                          ? 'Crew Referral Code (S-Tier Ticket)'
                          : 'Mã Đồng Đội Nhận Vé Tướng Hạng S'}
                      </div>
                      <div className="font-mono-num text-sm font-extrabold tracking-wider text-[#e5b84b]">
                        {profile.referralCode}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyOwnReferral}
                      className="auth-nav-pill inline-flex items-center gap-1.5 rounded border border-[#e5b84b]/35 bg-[#0f1628] px-3 py-1.5 text-xs font-bold text-[#f8f5ee] cursor-pointer"
                    >
                      {copiedOwnRef ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>{isEn ? 'Copied' : 'Đã Chép'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#e5b84b]" />
                          <span>{isEn ? 'Copy' : 'Sao Chép'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {profile.isAdmin && (
                    <button
                      type="button"
                      data-testid="auth-logged-enter-admin"
                      onClick={navigateToAdminPortal}
                      className="auth-submit-gold w-full rounded-lg py-3 px-4 font-display text-xs sm:text-sm font-bold tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span>
                        {isEn ? 'Enter Admin Portal' : 'Vào Trang Quản Trị Admin'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const targetFighterId: FighterId = userPickedPresetRef.current
                        ? selectedPreset.fighterId
                        : (profile.showcaseFighterId ?? selectedPreset.fighterId);
                      syncShowcaseAvatarInBackground(profile, targetFighterId);
                      onAuthenticated(profile, targetFighterId);
                    }}
                    className="auth-submit-gold w-full rounded-lg py-3.5 px-4 font-display text-sm font-bold tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Anchor className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>{isEn ? 'Continue Voyage' : 'Tiếp Tục Ra Khơi Ngay'}</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#e5b84b]/15 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setSealCelebration(null);
                        setSwitchAccountMode(true);
                        setErrorMsg(null);
                      }}
                      className="font-semibold text-[#b7b1a4] hover:text-[#e5b84b] cursor-pointer"
                    >
                      {isEn ? 'Switch to another account' : 'Đổi sang tài khoản khác'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleLogoutToSwitch}
                      className="inline-flex items-center gap-1 font-semibold text-[#f87171] hover:text-[#fca5a5] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{isEn ? 'Sign Out' : 'Đăng Xuất'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Gateway Title & Optional Return to Profile */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold uppercase text-[#f8f5ee]">
                      {mode === 'LOGIN'
                        ? isEn
                          ? 'Captain Sign In'
                          : 'Đăng Nhập Tài Khoản'
                        : isEn
                          ? 'Sign up free, get 150 diamonds'
                          : 'Đăng ký miễn phí, nhận 150 KC'}
                    </h2>
                    {isRegisteredUser && switchAccountMode && (
                      <button
                        type="button"
                        onClick={() => setSwitchAccountMode(false)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#e5b84b] hover:underline cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>{isEn ? 'Current profile' : 'Hồ sơ hiện tại'}</span>
                      </button>
                    )}
                  </div>

                  {/* Segmented LOGIN vs REGISTER Switcher */}
                  <div
                    className="auth-mode-switcher"
                    role="tablist"
                    aria-label={isEn ? 'Authentication mode' : 'Chế độ xác thực'}
                  >
                    <div className="auth-mode-pill" data-mode={mode} aria-hidden="true" />
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'LOGIN'}
                      data-testid="auth-portal-tab-login"
                      onClick={() => {
                        setMode('LOGIN');
                        setErrorMsg(null);
                      }}
                      className={`auth-mode-tab-btn inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'LOGIN'
                          ? 'text-[#120e05]'
                          : 'text-[#b7b1a4] hover:text-[#f8f5ee]'
                      }`}
                    >
                      <span>{isEn ? 'SIGN IN' : 'ĐĂNG NHẬP'}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'REGISTER'}
                      data-testid="auth-portal-tab-register"
                      onClick={() => {
                        if (
                          !regUsername.trim() &&
                          loginIdentifier.trim() &&
                          !loginIdentifier.includes('@')
                        ) {
                          setRegUsername(loginIdentifier.trim().slice(0, 20));
                        }
                        setMode('REGISTER');
                        setErrorMsg(null);
                      }}
                      className={`auth-mode-tab-btn inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'REGISTER'
                          ? 'text-[#120e05]'
                          : 'text-[#b7b1a4] hover:text-[#f8f5ee]'
                      }`}
                    >
                      <span>{isEn ? 'CREATE ACCOUNT' : 'ĐĂNG KÝ MỚI'}</span>
                    </button>
                  </div>

                  {/* Validation / Network Error Alert */}
                  {errorMsg && (
                    <div
                      role="alert"
                      data-testid="auth-portal-error"
                      className="mt-3.5 rounded-lg border border-[#d93829]/70 bg-[#220a08] px-3.5 py-2.5 text-xs font-semibold text-[#f8f5ee] flex items-start gap-2"
                    >
                      <AlertCircle className="h-4 w-4 text-[#f87171] shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* =========================================================
                      MODE A: LOGIN FORM
                      ========================================================= */}
                  {mode === 'LOGIN' ? (
                    <form
                      key="auth-form-login"
                      onSubmit={handleLoginSubmit}
                      className="mt-4 space-y-3.5"
                      noValidate
                    >
                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 0 } as React.CSSProperties}
                      >
                        <label
                          htmlFor="auth-login-identifier"
                          className="block text-xs font-bold text-[#f8f5ee] mb-1.5"
                        >
                          {isEn
                            ? 'Captain Name (Username) or Email'
                            : 'Tên Hải Tặc (Username) hoặc Email'}
                        </label>
                        <div className="relative">
                          <User
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#e5b84b]"
                            strokeWidth={1.5}
                          />
                          <input
                            id="auth-login-identifier"
                            data-testid="auth-portal-login-identifier"
                            type="text"
                            required
                            autoComplete="username"
                            value={loginIdentifier}
                            onChange={(e) => setLoginIdentifier(e.target.value)}
                            placeholder={
                              isEn
                                ? 'e.g. StrawHat_Captain or registered email'
                                : 'VD: Mugiwara_VN hoặc email đã đăng ký'
                            }
                            className="auth-input pl-10 pr-3.5 py-2.5"
                          />
                        </div>
                      </div>

                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 1 } as React.CSSProperties}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="auth-login-password"
                            className="block text-xs font-bold text-[#f8f5ee]"
                          >
                            {isEn ? 'Password' : 'Mật Khẩu'}
                          </label>
                          {capsLockOn && (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#e5b84b]">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>{isEn ? 'Caps Lock is ON' : 'Đang bật Caps Lock'}</span>
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <ShieldCheck
                            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#e5b84b]"
                            strokeWidth={1.5}
                          />
                          <input
                            id="auth-login-password"
                            data-testid="auth-portal-login-password"
                            type={showLoginPw ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)}
                            onKeyUp={handleKeyModifiers}
                            onKeyDown={handleKeyModifiers}
                            placeholder={isEn ? 'Enter your security password' : 'Nhập mật khẩu bảo mật'}
                            className="auth-input pl-10 pr-10 py-2.5"
                          />
                          <button
                            type="button"
                            onClick={() => setShowLoginPw((s) => !s)}
                            aria-label={
                              showLoginPw
                                ? isEn
                                  ? 'Hide password'
                                  : 'Ẩn mật khẩu'
                                : isEn
                                  ? 'Show password'
                                  : 'Hiện mật khẩu'
                            }
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#b7b1a4] hover:text-[#e5b84b] cursor-pointer"
                          >
                            {showLoginPw ? (
                              <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                            ) : (
                              <Eye className="h-4 w-4" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div
                        className="auth-stagger-item pt-1"
                        style={{ '--stagger-idx': 2 } as React.CSSProperties}
                      >
                        <button
                          type="submit"
                          disabled={busy}
                          data-testid="auth-portal-submit-login"
                          className="auth-submit-gold w-full rounded-lg py-3.5 px-4 font-display text-sm font-bold tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {busy ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                              <span>
                                {isEn ? 'VERIFYING PROFILE...' : 'ĐANG XÁC THỰC HỒ SƠ...'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Anchor className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                              <span>
                                {isEn
                                  ? 'SIGN IN & ENTER 3D LOBBY'
                                  : 'ĐĂNG NHẬP & VÀO SẢNH 3D'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 3 } as React.CSSProperties}
                      >
                        <div className="my-3 flex items-center gap-3 text-[10.5px] font-bold tracking-wider text-[#8a8477] uppercase">
                          <span className="h-px flex-1 bg-[#e5b84b]/15" />
                          <span>{isEn ? 'OR 1-TAP SIGN IN' : 'HOẶC ĐĂNG NHẬP 1 CHẠM'}</span>
                          <span className="h-px flex-1 bg-[#e5b84b]/15" />
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          data-testid="auth-portal-google-login"
                          onClick={handleGoogleQuickConnect}
                          className="auth-google-btn w-full rounded-lg border border-[#e5b84b]/25 bg-[#0f1628] py-2.5 px-4 text-xs font-bold text-[#f8f5ee] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                        >
                          <GoogleMarkSvg />
                          <span>
                            {isEn ? 'Continue with Google Account' : 'Tiếp Tục Với Tài Khoản Google'}
                          </span>
                        </button>
                      </div>

                      <div
                        className="auth-stagger-item pt-1 text-center text-xs text-[#b7b1a4]"
                        style={{ '--stagger-idx': 4 } as React.CSSProperties}
                      >
                        {isEn ? 'New to the Grand Line? ' : 'Chưa có tài khoản? '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('REGISTER');
                            setErrorMsg(null);
                          }}
                          className="font-bold text-[#e5b84b] hover:underline cursor-pointer"
                        >
                          {isEn
                            ? 'Sign up free, get 150 diamonds'
                            : 'Đăng ký miễn phí, nhận 150 KC'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    /* =========================================================
                       MODE B: REGISTER FORM
                       ========================================================= */
                    <form
                      key="auth-form-register"
                      onSubmit={handleRegisterSubmit}
                      className="mt-4 space-y-3"
                      noValidate
                    >
                      <div
                        className="auth-stagger-item grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                        style={{ '--stagger-idx': 0 } as React.CSSProperties}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="auth-reg-username"
                              className="text-xs font-bold text-[#f8f5ee]"
                            >
                              {isEn ? 'Captain Name' : 'Tên Hải Tặc'}{' '}
                              <span className="text-[#e5b84b]">*</span>
                            </label>
                            <span className="font-mono-num text-[10.5px] text-[#8a8477]">
                              {regUsername.trim().length}/20
                            </span>
                          </div>
                          <div className="relative">
                            <User
                              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#e5b84b]"
                              strokeWidth={1.5}
                            />
                            <input
                              id="auth-reg-username"
                              data-testid="auth-portal-register-username"
                              type="text"
                              required
                              minLength={3}
                              maxLength={20}
                              autoComplete="username"
                              value={regUsername}
                              onChange={(e) => setRegUsername(e.target.value)}
                              placeholder={isEn ? '3–20 characters' : '3–20 ký tự'}
                              className="auth-input pl-9 pr-3 py-2"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="auth-reg-email"
                              className="text-xs font-bold text-[#f8f5ee]"
                            >
                              {isEn ? 'Recovery Email' : 'Email khôi phục'}{' '}
                              <span className="text-[10.5px] font-normal text-[#8a8477]">
                                {isEn ? '(optional)' : '(tùy chọn)'}
                              </span>
                            </label>
                          </div>
                          <div className="relative">
                            <Mail
                              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8a8477]"
                              strokeWidth={1.5}
                            />
                            <input
                              id="auth-reg-email"
                              data-testid="auth-portal-register-email"
                              type="email"
                              autoComplete="email"
                              value={regEmail}
                              onChange={(e) => setRegEmail(e.target.value)}
                              placeholder="captain@grandbattlegrounds.vn"
                              className="auth-input pl-9 pr-3 py-2"
                            />
                          </div>
                        </div>
                      </div>

                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 1 } as React.CSSProperties}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="auth-reg-password"
                            className="text-xs font-bold text-[#f8f5ee]"
                          >
                            {isEn ? 'Security Password' : 'Mật khẩu bảo mật'}{' '}
                            <span className="text-[#e5b84b]">*</span>
                          </label>
                          <span className={`text-[10.5px] font-bold ${hakiStrength.textClass}`}>
                            {hakiStrength.label}
                          </span>
                        </div>
                        <div className="relative">
                          <ShieldCheck
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#e5b84b]"
                            strokeWidth={1.5}
                          />
                          <input
                            id="auth-reg-password"
                            data-testid="auth-portal-register-password"
                            type={showRegPw ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            onKeyUp={handleKeyModifiers}
                            onKeyDown={handleKeyModifiers}
                            placeholder={
                              isEn
                                ? 'Min 6 characters (letters + digits)'
                                : 'Tối thiểu 6 ký tự (chữ + số)'
                            }
                            className="auth-input pl-9 pr-10 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPw((s) => !s)}
                            aria-label={
                              showRegPw
                                ? isEn
                                  ? 'Hide password'
                                  : 'Ẩn mật khẩu'
                                : isEn
                                  ? 'Show password'
                                  : 'Hiện mật khẩu'
                            }
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#b7b1a4] hover:text-[#e5b84b] cursor-pointer"
                          >
                            {showRegPw ? (
                              <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                            ) : (
                              <Eye className="h-4 w-4" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>

                        {/* 4-Segment Password Strength Meter */}
                        <div
                          data-testid="auth-haki-strength-bar"
                          className="mt-1.5 grid grid-cols-4 gap-1.5"
                          aria-hidden="true"
                        >
                          {[1, 2, 3, 4].map((segment) => (
                            <div key={segment} className="auth-haki-segment">
                              <div
                                data-active={hakiStrength.score >= segment ? 'true' : 'false'}
                                className="auth-haki-segment-fill"
                                style={{ backgroundColor: hakiStrength.fillHex }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 2 } as React.CSSProperties}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="auth-reg-referral"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f8f5ee]"
                          >
                            <Ticket className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={1.5} />
                            <span>
                              {isEn
                                ? 'Crew Referral Code (optional — S-Tier Ticket)'
                                : 'Mã Đồng Đội (tùy chọn — nhận Vé Tướng S)'}
                            </span>
                          </label>
                          {prefilledRefFromUrl && referralCode && (
                            <span className="text-[10.5px] font-bold text-emerald-300">
                              {isEn ? 'Invite pre-filled' : 'Đã điền mã mời'}
                            </span>
                          )}
                        </div>
                        <input
                          id="auth-reg-referral"
                          data-testid="auth-portal-register-referral"
                          type="text"
                          maxLength={16}
                          value={referralCode}
                          onChange={(e) =>
                            setReferralCode(
                              e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                            )
                          }
                          placeholder={
                            isEn
                              ? 'Enter friend code if any (e.g. GBG777)'
                              : 'Nhập mã bạn bè nếu có (VD: GBG777)'
                          }
                          className="auth-input px-3.5 py-2 font-mono-num uppercase tracking-wider"
                        />
                      </div>

                      <div
                        className="auth-stagger-item pt-1"
                        style={{ '--stagger-idx': 3 } as React.CSSProperties}
                      >
                        <button
                          type="submit"
                          disabled={busy}
                          data-testid="auth-portal-submit-register"
                          className="auth-submit-crimson-gold w-full rounded-lg py-3.5 px-4 font-display text-sm font-bold tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          {busy ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                              <span>
                                {isEn ? 'CREATING PROFILE...' : 'ĐANG KHỞI TẠO HỒ SƠ...'}
                              </span>
                            </>
                          ) : (
                            <>
                              <Swords className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                              <span>
                                {isEn
                                  ? 'CREATE ACCOUNT, GET 150 DIAMONDS'
                                  : 'TẠO TÀI KHOẢN, NHẬN 150 KC'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      <div
                        className="auth-stagger-item"
                        style={{ '--stagger-idx': 4 } as React.CSSProperties}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          data-testid="auth-portal-google-register"
                          onClick={handleGoogleQuickConnect}
                          className="auth-google-btn mt-1 w-full rounded-lg border border-[#e5b84b]/25 bg-[#0f1628] py-2.5 px-4 text-xs font-bold text-[#f8f5ee] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          <GoogleMarkSvg />
                          <span>
                            {isEn
                              ? 'Or sign up with Google (also 150 diamonds)'
                              : 'Hoặc đăng ký bằng Google (cũng nhận 150 KC)'}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* VIP & Cloud Account Benefits Strip */}
                  <div className="mt-4 rounded-lg border border-[#e5b84b]/18 bg-[#060912] px-3 py-2.5">
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#e5b84b] mb-1.5">
                      {isEn
                        ? 'What a free account opens'
                        : 'Có tài khoản miễn phí là mở'}
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#b7b1a4]">
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3 w-3 text-[#e5b84b] shrink-0" />
                        <span>
                          {isEn
                            ? '5v5, ranked duels, boss raids and crews with friends'
                            : 'Đấu 5v5, xếp hạng, săn trùm và chơi cùng bạn bè'}
                        </span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3 w-3 text-[#e5b84b] shrink-0" />
                        <span>
                          {isEn
                            ? 'After your first match, choose Nami, Usopp or Franky for free'
                            : 'Đánh xong trận đầu, chọn miễn phí Nami, Usopp hoặc Franky'}
                        </span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3 w-3 text-[#e5b84b] shrink-0" />
                        <span>
                          {isEn
                            ? 'A gift for each of 30 sign-in days, saved on every device'
                            : 'Quà cho 30 ngày đăng nhập, chơi tiếp trên mọi thiết bị'}
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* Guest Progress Sync Assurance */}
                  <p className="mt-3.5 pt-3 border-t border-[#e5b84b]/15 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#b7b1a4]">
                    <Lock className="h-3.5 w-3.5 text-[#e5b84b] shrink-0" strokeWidth={1.5} />
                    <span>
                      {isEn
                        ? 'Everything you earned as a guest stays with your new account.'
                        : 'Mọi thứ bạn có khi chơi Khách được giữ nguyên trong tài khoản mới.'}
                    </span>
                  </p>
                </>
              )}
            </div>

            {/* Clean Navigation Links Footer under Dossier */}
            <div className="mt-3.5 flex items-center justify-between px-1 text-xs text-[#8a8477]">
              <button
                type="button"
                onClick={onBackToLanding}
                className="hover:text-[#e5b84b] transition-colors cursor-pointer"
              >
                {isEn ? '← Back to Showcase' : '← Về Trang Giới Thiệu'}
              </button>
              <button
                type="button"
                onClick={onEnterGameGuest}
                className="hover:text-[#e5b84b] transition-colors cursor-pointer"
              >
                {isEn ? 'Enter Lobby Directly →' : 'Vào Sảnh Trực Tiếp →'}
              </button>
            </div>
          </div>
        </main>
      </div>
      <GrandLineAtmosphereCanvas />
    </div>
  );
}

function GoogleMarkSvg(): React.ReactElement {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.49 0-.72-.06-1.42-.19-2.09H12z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.47l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64A9.996 9.996 0 0 0 12 22z"
      />
      <path
        fill="#4A90E2"
        d="M6.3 13.75A5.99 5.99 0 0 1 5.98 12c0-.61.11-1.2.32-1.75V7.61H2.89A9.996 9.996 0 0 0 2 12c0 1.61.39 3.14 1.09 4.39l3.21-2.64z"
      />
      <path
        fill="#FBBC05"
        d="M12 6.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 3.01 14.75 2 12 2A9.996 9.996 0 0 0 2.89 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.7-4.2z"
      />
    </svg>
  );
}

export default AuthPortalPage;
