import React, { useEffect, useRef, useState } from 'react';
import { Music, VolumeX } from 'lucide-react';
import { getAppLanguage, subscribeAppLanguage } from '../i18n';
import { lobbyMusicController, useLobbyMusic } from '../utils/lobbyMusic';

export interface LobbyMusicToggleProps {
  /** UI language. When omitted, tracks the reactive global app language (`vi` | `en`). */
  lang?: 'vi' | 'en';
  className?: string;
  compact?: boolean;
  /** A round icon button for the right edge of the screen; its notes open to the left. */
  round?: boolean;
}

type ClickTipKind = 'on' | 'off' | 'missing' | null;

export const LobbyMusicToggle: React.FC<LobbyMusicToggleProps> = React.memo(
  function LobbyMusicToggle({
    lang,
    className = '',
    compact = false,
    round = false,
  }: LobbyMusicToggleProps) {
    const music = useLobbyMusic();
    const [appLang, setAppLang] = useState<'vi' | 'en'>(() => getAppLanguage());
    const [tipKind, setTipKind] = useState<ClickTipKind>(null);
    const tipTimerRef = useRef<number | null>(null);

    useEffect(() => {
      if (lang !== undefined) return;
      setAppLang(getAppLanguage());
      return subscribeAppLanguage(setAppLang);
    }, [lang]);

    useEffect(() => {
      return () => {
        if (tipTimerRef.current !== null && typeof window !== 'undefined') {
          window.clearTimeout(tipTimerRef.current);
          tipTimerRef.current = null;
        }
      };
    }, []);

    // If a freshly triggered unlock click resolves to a missing audio asset, reflect it quietly.
    useEffect(() => {
      if (tipKind === 'on' && !music.available) {
        setTipKind('missing');
      }
    }, [tipKind, music.available]);

    const activeLang: 'vi' | 'en' = lang ?? appLang;
    const isEn = activeLang === 'en';

    const isPlaying = music.playing && music.enabled && !music.globalMuted && music.available;
    const isAwaitingUnlock =
      music.enabled &&
      !music.playing &&
      music.blockedByAutoplay &&
      music.available &&
      !music.globalMuted;
    const isMutedOrOff = !music.enabled || music.globalMuted;

    const showTip = (nextKind: ClickTipKind) => {
      setTipKind(nextKind);
      if (typeof window === 'undefined') return;
      if (tipTimerRef.current !== null) {
        window.clearTimeout(tipTimerRef.current);
      }
      tipTimerRef.current = window.setTimeout(() => {
        setTipKind(null);
        tipTimerRef.current = null;
      }, 1900);
    };

    const handleClick = () => {
      const willTurnOn =
        !music.available ||
        !music.enabled ||
        (!music.playing && (music.blockedByAutoplay || music.globalMuted));
      lobbyMusicController.toggle();
      showTip(willTurnOn ? 'on' : 'off');
    };

    const tooltipTitle = !music.available
      ? isEn
        ? `Turn on BGM · Place revel/voyage_harbor.mp3 in /assets/audio/`
        : `Bật nhạc nền · Chưa có file /assets/audio/revel/voyage_harbor.mp3`
      : isPlaying
        ? isEn
          ? `Mute BGM · ${music.trackTitle}`
          : `Tắt nhạc nền · ${music.trackTitle}`
        : isEn
          ? `Turn on BGM · ${music.trackTitle}`
          : `Bật nhạc nền · ${music.trackTitle}`;

    const clickTipText =
      tipKind === 'missing'
        ? isEn
          ? 'BGM file not ready yet'
          : 'Chưa có file nhạc nền'
        : tipKind === 'on'
          ? isEn
            ? 'BGM On · Harbor Voyage'
            : 'Bật nhạc nền · Harbor Voyage'
          : tipKind === 'off'
            ? isEn
              ? 'BGM Off'
              : 'Đã tắt nhạc nền'
            : null;

    const pillLabel = isPlaying
      ? 'Harbor Voyage'
      : isAwaitingUnlock
        ? isEn
          ? 'BGM'
          : 'Bật nhạc nền'
        : !music.available
          ? isEn
            ? 'BGM'
            : 'Nhạc nền'
          : isEn
            ? 'Muted'
            : 'Tắt nhạc';

    return (
      <div
        data-lobby-music-toggle="true"
        data-lenis-prevent
        className={`relative inline-flex items-center ${className}`.trim()}
      >
        {clickTipText && (
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none absolute ${round ? 'right-full top-1/2 mr-1.5 -translate-y-1/2' : 'bottom-full left-0 mb-1.5'} whitespace-nowrap rounded-full border border-[#e5b84b]/45 bg-[#070b14]/95 px-2.5 py-1 text-[10px] font-bold tracking-wide text-amber-200 shadow-[0_8px_22px_rgba(0,0,0,0.75)] backdrop-blur-md`}
          >
            {clickTipText}
          </div>
        )}

        <button
          type="button"
          data-testid="lobby-music-toggle"
          data-lobby-music-toggle="true"
          aria-pressed={isPlaying}
          aria-label={tooltipTitle}
          title={tooltipTitle}
          onClick={handleClick}
          className={`group inline-flex items-center gap-2 rounded-full border backdrop-blur-md transition-colors duration-200 cursor-pointer select-none whitespace-nowrap ${
            round ? 'h-9 w-9 justify-center' : compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
          } ${
            isPlaying
              ? 'border-[#e5b84b]/65 bg-[#090f1d]/92 text-[#fef3c7] shadow-[0_10px_26px_-8px_rgba(229,184,75,0.42)] hover:border-amber-300'
              : isAwaitingUnlock
                ? 'border-[#e5b84b]/45 bg-[#070b14]/94 text-[#f8f5ee] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] hover:border-[#e5b84b]/80 hover:text-amber-200'
                : !music.available
                  ? 'border-[#e5b84b]/20 bg-[#070b14]/82 text-[#8a8477] opacity-75 hover:opacity-100 hover:border-[#e5b84b]/45 hover:text-[#d6d0c4]'
                  : 'border-[#e5b84b]/28 bg-[#070b14]/92 text-[#b7b1a4] shadow-[0_12px_28px_-8px_rgba(0,0,0,0.85)] hover:border-[#e5b84b]/55 hover:text-[#f8f5ee]'
          }`}
        >
          {isPlaying ? (
            <span
              aria-hidden="true"
              className="inline-flex h-3.5 w-3.5 items-end justify-center gap-[2px] pb-[1px] shrink-0"
            >
              <span
                className="lobby-eq-bar w-[2.5px] h-full rounded-full bg-gradient-to-t from-amber-500 to-amber-200"
                style={{ animationDuration: '0.78s', animationDelay: '0s' }}
              />
              <span
                className="lobby-eq-bar w-[2.5px] h-full rounded-full bg-gradient-to-t from-amber-400 to-yellow-100"
                style={{ animationDuration: '0.62s', animationDelay: '-0.24s' }}
              />
              <span
                className="lobby-eq-bar w-[2.5px] h-full rounded-full bg-gradient-to-t from-amber-500 to-amber-200"
                style={{ animationDuration: '0.88s', animationDelay: '-0.48s' }}
              />
            </span>
          ) : isAwaitingUnlock ? (
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center shrink-0">
              <Music className="h-3.5 w-3.5 text-[#e5b84b]" strokeWidth={2} aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-amber-300 animate-pulse"
              />
            </span>
          ) : (
            <VolumeX
              className={`h-3.5 w-3.5 shrink-0 ${
                isMutedOrOff ? 'text-slate-400 group-hover:text-amber-300' : 'text-[#8a8477]'
              }`}
              strokeWidth={2}
              aria-hidden="true"
            />
          )}

          {!compact && !round && (
            <span className="text-[11px] font-extrabold tracking-wide leading-none">
              {pillLabel}
            </span>
          )}
        </button>
      </div>
    );
  }
);

export default LobbyMusicToggle;
