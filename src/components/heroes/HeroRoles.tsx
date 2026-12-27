import type { CSSProperties, ReactNode } from 'react';
import { HERO_ROLES, HERO_ROLE_META, type HeroRole } from '../../../shared/heroRoles';
import './hero-roles.css';

/** What each kind of hero does in a fight, in one line. */
export const ROLE_LINE: Record<HeroRole, { vi: string; en: string }> = {
  ASSASSIN: { vi: 'Lao vào chớp nhoáng, hạ tướng máu giấy rồi rút lui.', en: 'Dives in fast, takes down soft targets and slips away.' },
  FIGHTER: { vi: 'Khỏe và lì, càng đánh giáp lá cà lâu càng lợi thế.', en: 'Tough and steady, wins the long close fights.' },
  MARKSMAN: { vi: 'Bắn đều tay từ xa, càng về cuối trận càng đau.', en: 'Steady damage from range, strongest late in the match.' },
  MAGE: { vi: 'Dồn năng lực từ xa lên cả nhóm địch.', en: 'Bursts whole groups with powers from afar.' },
  TANK: { vi: 'Đi đầu mở giao tranh, đỡ đòn cho cả đội.', en: 'Leads the charge and takes the hits for the team.' },
  SUPPORT: { vi: 'Hồi máu, tạo khiên và khống chế để giữ đồng đội.', en: 'Heals, shields and controls to keep allies alive.' },
};

const dagger = 'M16 2.6 18.7 15.4H13.3ZM11 15.4H21V17.8H11ZM14.7 17.8H17.3V24.4H14.7ZM16 24.2A2 2 0 1 1 16 28.2 2 2 0 0 1 16 24.2Z';

const ART: Record<HeroRole | 'ALL', ReactNode> = {
  // crossed boarding daggers
  ASSASSIN: <><path d={dagger} transform="rotate(40 16 16)" opacity=".62" /><path d={dagger} transform="rotate(-40 16 16)" /></>,
  // wrapped fist with impact marks
  FIGHTER: <><rect x="5.6" y="10.6" width="4.9" height="9.4" rx="2.4" /><rect x="11" y="9" width="4.9" height="11" rx="2.4" /><rect x="16.4" y="9.4" width="4.9" height="10.6" rx="2.4" /><rect x="21.8" y="11.4" width="4.6" height="8.6" rx="2.3" />
    <path d="M5.8 19.4C9.6 17.6 14.4 17.4 18 18.8 19.6 19.4 19.2 21.6 17.4 21.6H13.6C16 23 20.6 23.2 26.3 21.4 25.6 26 22.4 29 18.4 29H12.6C8.4 29 5.8 25.6 5.8 21.6Z" /><path className="cut" d="M12.4 21.8H18" /><path className="line" d="M9 6.6 7.8 3.4M16 5.2V2M23 6.6 24.2 3.4" /></>,
  // sight over a pistol ball
  MARKSMAN: <><circle className="line" cx="16" cy="16" r="9.2" /><path className="line" d="M16 2.6V9M16 23V29.4M2.6 16H9M23 16H29.4" /><path d="M16 11.4 20.6 16 16 20.6 11.4 16Z" /></>,
  // a swirled fruit
  MAGE: <><path d="M16 8.6C22.6 6.4 28 11.2 27.4 18 26.8 24.6 22 29 16 29S5.2 24.6 4.6 18C4 11.2 9.4 6.4 16 8.6Z" /><path className="cut" d="M10.8 14.6A3.4 3.4 0 1 0 14.2 18M17.8 21.8A3.6 3.6 0 1 0 19.4 15.6M19.2 11.8A2 2 0 1 1 22 13.4" /><path className="line" d="M16 8.4C15.6 5 17.4 2.8 21 2.6" /></>,
  // hull shield with an anchor
  TANK: <><path d="M16 2.6 27.4 6.6V15C27.4 22 22.6 26.8 16 29.6 9.4 26.8 4.6 22 4.6 15V6.6Z" /><path className="cut" d="M16 11.4V23M12.6 13.8H19.4M9.8 17.4C10.4 21 12.8 23 16 23.2 19.2 23 21.6 21 22.2 17.4" /><circle className="cut" cx="16" cy="9.4" r="1.9" /></>,
  // life ring around a heart
  SUPPORT: <><circle className="ring" cx="16" cy="16" r="11" /><path className="cut wide" d="M8.2 8.2 10.4 10.4M23.8 8.2 21.6 10.4M8.2 23.8 10.4 21.6M23.8 23.8 21.6 21.6" /><path d="M16 21.2C12.6 18.8 11 17 11 14.8A2.6 2.6 0 0 1 16 13.8 2.6 2.6 0 0 1 21 14.8C21 17 19.4 18.8 16 21.2Z" /></>,
  // ship's wheel
  ALL: <><circle className="line" cx="16" cy="16" r="8" /><circle cx="16" cy="16" r="3" /><path className="line" d="M16 2.4V13M16 19V29.6M2.4 16H13M19 16H29.6M6.4 6.4 13.8 13.8M18.2 18.2 25.6 25.6M25.6 6.4 18.2 13.8M13.8 18.2 6.4 25.6" /></>,
};

export const RoleIcon = ({ role, className = '' }: { role: HeroRole | 'ALL'; className?: string }) => (
  <svg viewBox="0 0 32 32" className={`role-ico ${className}`} aria-hidden>{ART[role]}</svg>
);

export const roleTint = (role: HeroRole | 'ALL') => ({ '--role': role === 'ALL' ? '#fcd34d' : HERO_ROLE_META[role].color }) as CSSProperties;

/** Small mark on a hero card. */
export const RoleBadge = ({ role, isEn, className = '' }: { role: HeroRole; isEn: boolean; className?: string }) => (
  <span className={`role-badge ${className}`} style={roleTint(role)} title={isEn ? HERO_ROLE_META[role].en : HERO_ROLE_META[role].vi}>
    <RoleIcon role={role} /><b>{isEn ? HERO_ROLE_META[role].en : HERO_ROLE_META[role].vi}</b>
  </span>
);

/** The bar over the hero collection: pick a kind of hero and see how many there are. */
export function HeroRoleBar({ value, onChange, counts, total, isEn }: {
  value: HeroRole | 'ALL';
  onChange: (next: HeroRole | 'ALL') => void;
  counts: Partial<Record<HeroRole, number>>;
  total: number;
  isEn: boolean;
}) {
  return (
    <div className="role-bar" role="group" aria-label={isEn ? 'Hero type' : 'Kiểu tướng'} data-testid="hero-role-bar">
      {(['ALL', ...HERO_ROLES] as const).map((r) => (
        <button key={r} type="button" data-testid={`hero-role-${r}`} aria-pressed={value === r} style={roleTint(r)}
          onClick={() => onChange(value === r ? 'ALL' : r)}>
          <span className="role-crest"><RoleIcon role={r} /></span>
          <span className="role-name">
            <b>{r === 'ALL' ? (isEn ? 'All types' : 'Mọi kiểu') : isEn ? HERO_ROLE_META[r].en : HERO_ROLE_META[r].vi}</b>
            <small>{r === 'ALL' ? total : counts[r] ?? 0} {isEn ? 'heroes' : 'tướng'}</small>
          </span>
        </button>
      ))}
      {value !== 'ALL' && <p style={roleTint(value)}>{isEn ? ROLE_LINE[value].en : ROLE_LINE[value].vi}</p>}
    </div>
  );
}
