import { Check, Gift, Ticket, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { COSMETIC_ITEMS, type FighterId } from '../../../shared/economyCatalog';
import type { SeaReward } from '../../../shared/seaEvents';
import { useI18n } from '../../i18n';
import { getLocalizedFighterName } from '../../i18n/catalogLocalization';
import { GoldBerryCoinIcon, SeaPrismDiamondIcon } from '../CurrencyVisuals';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import './event-harbor.css';

/** "Vỏ Sao", the money of the events: a scallop with a star in it. As big as the text around it. */
export function ShellMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`sea-shell ${className}`}>
      <path d="M12 21.4 4 15.4C1 12.4.9 8 4 5.3 6.2 3.3 9 2.3 12 2.3s5.8 1 8 3c3.1 2.7 3 7.1 0 10.1z" fill="#f4775f" stroke="#5a1620" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 3.2c-2.7 0-5 .9-7 2.6L12 21zm0 0c2.7 0 5 .9 7 2.6L12 21z" fill="#ff9d7f" />
      <path d="M12 20.5 3.3 11M12 20.5 7.3 4.2M12 20.5V3M12 20.5l4.7-16.3M12 20.5l8.7-9.5" stroke="#c84a44" strokeWidth="1" strokeLinecap="round" />
      <path d="M8.6 19.2h6.8l-.9 2.9h-5z" fill="#ffc2a3" stroke="#5a1620" strokeWidth="1.1" strokeLinejoin="round" />
      <path d="m12 6.6 1.5 3.1 3.4.5-2.4 2.4.5 3.4-3-1.6L9 16l.5-3.4-2.4-2.4 3.4-.5z" fill="#fff3b8" stroke="#a8611a" strokeWidth=".9" strokeLinejoin="round" />
    </svg>
  );
}

/** The time, refreshed often enough for the countdowns that use it. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs]);
  return now;
}

export function timeLeft(ms: number, isEn: boolean): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  if (d > 0) return isEn ? `${d}d ${h}h` : `${d} ngày ${h} giờ`;
  if (h > 0) return isEn ? `${h}h ${min % 60}m` : `${h} giờ ${min % 60} phút`;
  return isEn ? `${min}m` : `${min} phút`;
}
/** "19:00", or "Thứ Hai 07:00", in the player's own time zone. */
export function clock(ms: number, isEn: boolean, withDay = false): string {
  const lang = isEn ? 'en-GB' : 'vi-VN';
  const time = new Date(ms).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  if (!withDay) return time;
  const day = new Date(ms).toLocaleDateString(lang, { weekday: 'long' });
  return isEn ? `${day} ${time}` : `${time} ${day}`;
}

export interface RewardLine {
  icon: React.ReactNode;
  amount: string;
  label: string;
}

export function useRewardLines() {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  return (r: SeaReward): RewardLine[] => {
    const n = (v: number) => v.toLocaleString('en-US');
    const lines: RewardLine[] = [];
    if (r.gold) lines.push({ icon: <GoldBerryCoinIcon className="sea-ico" />, amount: n(r.gold), label: isEn ? 'Gold' : 'Vàng' });
    if (r.diamonds) lines.push({ icon: <SeaPrismDiamondIcon className="sea-ico" />, amount: n(r.diamonds), label: isEn ? 'Gems' : 'Kim Cương' });
    if (r.passXp) lines.push({ icon: <Zap className="sea-ico sea-ico-xp" />, amount: n(r.passXp), label: isEn ? 'Pass XP' : 'XP Bounty Pass' });
    if (r.tickets) lines.push({ icon: <Ticket className="sea-ico sea-ico-ticket" />, amount: `×${r.tickets}`, label: isEn ? 'S-hero ticket' : 'Vé Tướng S' });
    return lines;
  };
}

/** What was just collected, big, in the middle of the screen. Closes by itself or with a click. */
export function LootBurst({ rewards, heroId, onClose }: { rewards: readonly SeaReward[]; heroId?: FighterId | null; onClose: () => void }) {
  const { lang } = useI18n();
  const t = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const lines = useRewardLines();
  const keeps = rewards.flatMap((r) => COSMETIC_ITEMS.find((c) => c.id === r.cosmetic) ?? []);
  const sum = rewards.reduce<SeaReward>((all, r) => ({
    gold: (all.gold ?? 0) + (r.gold ?? 0),
    diamonds: (all.diamonds ?? 0) + (r.diamonds ?? 0),
    passXp: (all.passXp ?? 0) + (r.passXp ?? 0),
    tickets: (all.tickets ?? 0) + (r.tickets ?? 0),
  }), {});
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), 4_200);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <button type="button" className="sea-loot" onClick={onClose} data-testid="sea-loot">
      <span className="sea-loot-rays" />
      <strong>{heroId ? t('Đồng đội mới!', 'New crewmate!') : t('Đã nhận!', 'Collected!')}</strong>
      <span className="sea-loot-row">
        {heroId && (
          <span className="sea-loot-hero">
            <img src={getCharacterPortraitSrc(heroId)} alt="" />
            <b>{getLocalizedFighterName(heroId, lang)}</b>
          </span>
        )}
        {lines(sum).map((l, i) => (
          <span className="sea-loot-item" key={l.label} style={{ '--i': i } as React.CSSProperties}>
            {l.icon}
            <b>{l.amount.startsWith('×') ? l.amount : `+${l.amount}`}</b>
            <small>{l.label}</small>
          </span>
        ))}
        {keeps.map((c) => (
          <span className="sea-loot-item" key={c.id}>
            <Gift className="sea-ico sea-ico-ticket" />
            <small>{t(c.name, c.nameEn)}</small>
          </span>
        ))}
      </span>
      <em><Check /> {t('Bấm để đóng', 'Click to close')}</em>
    </button>
  );
}
