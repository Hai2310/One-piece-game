import React, { useEffect, useState } from 'react';
import {
  Anchor,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Gem,
  LogOut,
  Mail,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import {
  INITIAL_BOUNTY_ELO,
  formatBountyCompact,
  getBountyTierMeta,
} from '../../shared/combatConstants';
import { liveOpsClient, type ClientUserProfile } from '../network/LiveOpsClient';
import { toast } from 'sonner';
import { CharacterPortrait } from './FighterEmblem';
import { useI18n } from '../i18n';
import { getLocalizedFighterName } from '../i18n/catalogLocalization';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'LOGIN' | 'REGISTER';
  reasonMessage?: string | null;
  profile: ClientUserProfile | null;
  showcaseFighterId: FighterId;
  onClose: () => void;
  onAuthenticated?: (profile: ClientUserProfile) => void;
  onOpenWantedPoster?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialTab = 'LOGIN',
  reasonMessage,
  profile,
  showcaseFighterId,
  onClose,
  onAuthenticated,
  onOpenWantedPoster,
}) => {
  const { t, lang, isEn } = useI18n();
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>(initialTab);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forceLoginForm, setForceLoginForm] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setErrorMsg(null);
      setForceLoginForm(false);
      setUsername((prev) => {
        if (prev) return prev;
        if (profile?.username && !profile.username.startsWith('ThuyenTruong_')) {
          return profile.username;
        }
        return '';
      });
    }
  }, [open, initialTab, profile?.username]);

  if (!open) return null;

  const isLoggedIn = Boolean(profile && !profile.isGuest && !forceLoginForm);
  const heroCatalog = FIGHTER_CATALOG[showcaseFighterId] ?? FIGHTER_CATALOG.luffy;
  const rankMeta = getBountyTierMeta(profile?.rankTier ?? 'ROOKIE');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    if (!identifier.trim() || !password) {
      setErrorMsg(
        isEn
          ? 'Please enter your Email / Captain Name and password.'
          : 'Vui lòng nhập Email / Tên Thuyền Trưởng và mật khẩu.'
      );
      return;
    }
    setBusy(true);
    try {
      const updated = await liveOpsClient.loginAccount({
        identifier: identifier.trim(),
        password,
      });
      setForceLoginForm(false);
      setPassword('');
      onAuthenticated?.(updated);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Login failed.'
            : 'Đăng nhập thất bại.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    if (password.length < 6) {
      setErrorMsg(t('auth.errPasswordShort'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t('auth.errPasswordMismatch'));
      return;
    }
    setBusy(true);
    try {
      const updated = await liveOpsClient.registerAccount({
        email: email.trim(),
        username: username.trim(),
        password,
      });
      setForceLoginForm(false);
      setPassword('');
      setConfirmPassword('');
      onAuthenticated?.(updated);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Registration failed.'
            : 'Đăng ký thất bại.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const updated = await liveOpsClient.linkGoogleAccount();
      setForceLoginForm(false);
      onAuthenticated?.(updated);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Google Sign-In could not be completed. You can also use Email & Password above!'
            : 'Không thể hoàn tất đăng nhập Google. Bạn có thể đăng ký nhanh bằng Email & Mật khẩu ở trên!'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await liveOpsClient.logoutToGuest();
      toast.success(
        isEn ? 'Signed out successfully!' : 'Đã đăng xuất tài khoản thành công!'
      );
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Logout failed.'
            : 'Không thể đăng xuất tài khoản.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await liveOpsClient.logoutToGuest();
      setIdentifier('');
      setPassword('');
      setConfirmPassword('');
      setTab('LOGIN');
      setForceLoginForm(true);
      toast.success(
        isEn
          ? 'Signed out! Sign in with another account below.'
          : 'Đã đăng xuất! Vui lòng đăng nhập tài khoản khác bên dưới.'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Unable to switch account right now.'
            : 'Không thể đổi tài khoản lúc này.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="pirate-auth-modal"
      role="dialog"
      aria-modal="true"
      aria-label={isLoggedIn ? t('auth.titleAccount') : t('auth.titleLogin')}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 p-3 sm:p-5 pointer-events-auto"
    >
      <div className="relative w-full max-w-4xl overflow-hidden rounded-2xl border-2 border-amber-400/65 bg-[#090e1c] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.85)] grid grid-cols-1 md:grid-cols-12">
        {/* Decorative Gold Corner Studs */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 rounded-full bg-amber-300/80 shadow" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-amber-300/80 shadow" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 rounded-full bg-amber-300/80 shadow" />
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-amber-300/80 shadow" />

        {/* LEFT 5 COLS: ONE PIECE WANTED POSTER & FLEET EMBLEM */}
        <div className="md:col-span-5 relative flex flex-col justify-between bg-gradient-to-b from-[#1c1510] via-[#13182a] to-[#0a0f1d] border-b md:border-b-0 md:border-r border-amber-400/30 p-5 sm:p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-1 text-[10px] font-black tracking-[0.18em] text-amber-300 uppercase">
              <Compass className="h-3.5 w-3.5" />
              <span>{t('auth.wantedHeader')}</span>
            </div>

            {/* Authentic Wanted Poster Frame */}
            <div className="mt-4 mx-auto max-w-[240px] rounded-xl border-2 border-[#d6b370] bg-gradient-to-b from-[#f4e2bc] via-[#ebd2a0] to-[#d9b87c] p-3 text-[#2b1b0e] shadow-2xl">
              <div className="text-center font-display text-xl font-black tracking-[0.22em] leading-none">
                WANTED
              </div>
              <div className="mt-2 relative aspect-[4/4] w-full overflow-hidden rounded border-2 border-[#4a3018] bg-[#141a29]">
                <CharacterPortrait
                  id={showcaseFighterId}
                  alt={getLocalizedFighterName(showcaseFighterId, lang)}
                  className="absolute inset-0 w-full h-full"
                  imgClassName="w-full h-full object-cover object-[50%_16%]"
                />
              </div>
              <div className="mt-2 text-center">
                <div className="text-[10px] font-black tracking-[0.2em] uppercase text-[#5c3b1b]">
                  DEAD OR ALIVE
                </div>
                <div className="mt-0.5 font-display text-base font-black uppercase truncate">
                  {forceLoginForm ? t('nav.captainDefault') : (profile?.username ?? t('nav.captainDefault'))}
                </div>
                <div className="mt-0.5 font-mono text-xs font-black tracking-wider text-[#3d250f]">
                  ฿ {(forceLoginForm ? INITIAL_BOUNTY_ELO : (profile?.bountyElo ?? INITIAL_BOUNTY_ELO)).toLocaleString('en-US')} —
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {!isLoggedIn && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 p-3 text-xs text-amber-100">
                <div className="flex items-center gap-1.5 font-bold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>+150 {t('nav.diamonds')} · 100% Sync</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-100/90">
                  {t('auth.guestPreserveBadge')}
                </p>
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-slate-400">
              {t('auth.browseFirstNote')}
            </p>
          </div>
        </div>

        {/* RIGHT 7 COLS: LOGIN / REGISTER FORM OR VERIFIED CAPTAIN PROFILE */}
        <div className="md:col-span-7 flex flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-black text-white tracking-wide">
                  {isLoggedIn
                    ? t('auth.titleAccount')
                    : tab === 'LOGIN'
                      ? t('auth.titleLogin')
                      : t('auth.titleRegister')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {isLoggedIn
                    ? `${t('auth.loggedInAs')} · ${isEn ? rankMeta.titleEn : rankMeta.titleVi}`
                    : isEn
                      ? 'Grand Line Duel 3D Official Pirate Account'
                      : 'Hệ thống Định Danh Thuyền Trưởng Chính Thức · Grand Line Duel 3D'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close' : 'Đóng'}
                className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-amber-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reasonMessage && !isLoggedIn && (
              <div className="mt-3 rounded-xl border border-cyan-400/45 bg-cyan-500/12 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 flex items-center gap-2">
                <Anchor className="h-4 w-4 text-cyan-300 shrink-0" />
                <span>{reasonMessage}</span>
              </div>
            )}

            {errorMsg && (
              <div className="mt-3 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                {errorMsg}
              </div>
            )}

            {isLoggedIn && profile ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <Crown className="h-4 w-4 text-amber-300" />
                      {t('auth.loggedInAs')}
                    </span>
                    <span className="font-mono text-xs text-amber-300 font-bold">
                      {formatBountyCompact(profile.bountyElo)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        {t('auth.usernameLabel')}
                      </div>
                      <div className="mt-0.5 font-bold text-white truncate">{profile.username}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Email</div>
                      <div className="mt-0.5 font-mono text-slate-200 truncate">
                        {profile.email ?? 'Google Linked'}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        {t('nav.gold')} / {t('nav.diamonds')}
                      </div>
                      <div className="mt-0.5 font-mono font-bold text-amber-300">
                        {profile.gold.toLocaleString('en-US')} ·{' '}
                        <span className="text-cyan-300">
                          {profile.diamonds.toLocaleString('en-US')} {t('nav.diamonds')}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">
                        {isEn ? 'Fleet Invite Code' : 'Mã Chiêu Mộ Hạm Đội'}
                      </div>
                      <div className="mt-0.5 font-mono font-bold text-purple-300">
                        {profile.referralCode}
                      </div>
                    </div>
                  </div>
                </div>

                {profile.isAdmin && (
                  <button
                    type="button"
                    data-testid="auth-modal-enter-admin"
                    onClick={() => {
                      onClose();
                      if (typeof window !== 'undefined') {
                        window.history.pushState({}, '', '/admin');
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:from-amber-300 hover:to-yellow-200 px-4 py-3 font-display text-xs font-black tracking-wider text-stone-950 uppercase shadow-lg cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {isEn
                        ? 'Enter Admin Dashboard'
                        : 'Vào Trang Quản Trị Admin'}
                    </span>
                  </button>
                )}

                <div className="space-y-2.5">
                  {onOpenWantedPoster && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWantedPoster();
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-4 py-3 text-xs font-black text-stone-950 cursor-pointer transition-colors"
                    >
                      <Share2 className="h-4 w-4 shrink-0" />
                      <span>{t('nav.wantedPng')}</span>
                    </button>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="auth-modal-switch-account-btn"
                      disabled={busy}
                      onClick={() => void handleSwitchAccount()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500 px-4 py-3 text-xs font-bold text-sky-200 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw className="h-4 w-4 shrink-0" />
                      <span>{isEn ? 'Switch Account' : 'Đổi Tài Khoản Khác'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="auth-modal-logout-btn"
                      disabled={busy}
                      onClick={() => void handleLogout()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/55 bg-rose-500/20 hover:bg-rose-500 px-4 py-3 text-xs font-bold text-rose-200 hover:text-white transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4 shrink-0" />
                      <span>
                        {busy
                          ? '...'
                          : isEn
                            ? 'Log Out'
                            : 'Đăng Xuất Tài Khoản'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                {/* Segmented Login / Register Tabs */}
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1 border border-slate-800">
                  <button
                    type="button"
                    data-testid="auth-tab-login"
                    onClick={() => {
                      setTab('LOGIN');
                      setErrorMsg(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-black transition-colors cursor-pointer ${
                      tab === 'LOGIN'
                        ? 'bg-amber-400 text-stone-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t('auth.tabLogin')}
                  </button>
                  <button
                    type="button"
                    data-testid="auth-tab-register"
                    onClick={() => {
                      setTab('REGISTER');
                      setErrorMsg(null);
                    }}
                    className={`rounded-lg py-2 text-xs font-black transition-colors cursor-pointer ${
                      tab === 'REGISTER'
                        ? 'bg-amber-400 text-stone-950 shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t('auth.tabRegister')}
                  </button>
                </div>

                {tab === 'LOGIN' ? (
                  <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        {t('auth.emailOrUser')}
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder={isEn ? 'luffy@grandline.gg / PirateKing' : 'luffy@grandline.vn / VuaHaiTac'}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        {t('auth.passwordLabel')}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={isEn ? 'Toggle password visibility' : 'Hiện/ẩn mật khẩu'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      data-testid="auth-submit-login"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 py-3 px-4 font-display text-sm font-black tracking-wider text-white border border-amber-300/80 shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>{busy ? '...' : t('auth.submitLogin')}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          {t('auth.usernameLabel')}
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={24}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder={isEn ? 'Mugiwara_Captain' : 'Mugiwara_VN'}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          {t('auth.emailLabel')}
                        </label>
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={isEn ? 'captain@grandline.gg' : 'captain@grandline.vn'}
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          {t('auth.passwordLabel')}
                        </label>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          {t('auth.confirmPasswordLabel')}
                        </label>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      data-testid="auth-submit-register"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 py-3 px-4 font-display text-sm font-black tracking-wider text-stone-950 shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      <Gem className="h-4 w-4" />
                      <span>{busy ? '...' : t('auth.submitRegister')}</span>
                    </button>
                  </form>
                )}

                {/* Divider + Google Quick Connect */}
                <div className="my-3.5 flex items-center gap-3 text-[10px] font-bold tracking-widest text-slate-500">
                  <span className="h-px flex-1 bg-slate-800" />
                  <span>{t('auth.orDivider')}</span>
                  <span className="h-px flex-1 bg-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 hover:border-slate-500 py-2.5 px-4 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  <span>{t('auth.googleBtn')}</span>
                </button>
              </div>
            )}
          </div>

          {!isLoggedIn && (
            <div className="mt-4 pt-3 border-t border-slate-800/80 text-center">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
              >
                {t('auth.continueGuest')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
