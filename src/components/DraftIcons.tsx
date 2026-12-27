import React, { useState } from 'react';
import { Flame, Heart, Shield, Swords, Wind, Zap } from 'lucide-react';

const SPELL_ICONS: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  flash: Zap,
  heal: Heart,
  sprint: Wind,
  execute: Swords,
  barrier: Shield,
  smite: Flame,
};

const PAINTERLY_SPELL_IDS = new Set(['flash', 'heal', 'sprint', 'execute', 'barrier', 'smite']);

/** Square icon tile for a summoner spell with painterly 2D artwork + fallback. */
export const SpellIcon = React.memo(function SpellIcon({
  id,
  accentHex,
  size = 44,
}: {
  id: string;
  accentHex: string;
  size?: number;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = SPELL_ICONS[id] ?? Zap;
  const hasImg = !imgFailed && PAINTERLY_SPELL_IDS.has(id);

  return (
    <span
      aria-hidden
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-2"
      style={{
        width: size,
        height: size,
        borderColor: `${accentHex}cc`,
        background: `radial-gradient(circle at 30% 25%, ${accentHex}44, #070c1a 78%)`,
        boxShadow: `0 0 14px ${accentHex}55, inset 0 1px 0 rgba(255,255,255,0.2)`,
      }}
    >
      {hasImg ? (
        <img
          src={`/assets/spells/${id}.webp`}
          alt=""
          width={size}
          height={size}
          loading="eager"
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon size={Math.round(size * 0.55)} color={accentHex} />
      )}
    </span>
  );
});

/** Pet 2D anime portrait thumbnail (`public/assets/pets/<model>.jpg`). */
export function petImageUrl(modelPath: string): string {
  return modelPath.replace('/models/pets/', '/assets/pets/').replace(/\.glb$/i, '.jpg');
}

export const PetThumb = React.memo(function PetThumb({
  modelPath,
  accentHex,
  size = 48,
  dim = false,
}: {
  modelPath: string;
  accentHex: string;
  size?: number;
  dim?: boolean;
}) {
  return (
    <img
      src={petImageUrl(modelPath)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      className="shrink-0 rounded-xl border-2 object-cover shadow-md"
      style={{
        width: size,
        height: size,
        borderColor: `${accentHex}aa`,
        backgroundColor: '#070c1a',
        boxShadow: dim ? undefined : `0 0 12px ${accentHex}40`,
        filter: dim ? 'grayscale(0.75) brightness(0.7)' : undefined,
      }}
    />
  );
});

import { HERO_ROLES, HERO_ROLE_META, type HeroRole } from '../../shared/heroRoles';
import { RoleIcon } from './heroes/HeroRoles';

/** Role filter chips (Sát Thủ / Đấu Sĩ / Xạ Thủ / Pháp Sư / Đỡ Đòn / Hỗ Trợ). */
export function HeroRoleChips({
  value,
  onChange,
  isEn,
  counts,
}: {
  value: HeroRole | 'ALL';
  onChange: (next: HeroRole | 'ALL') => void;
  isEn: boolean;
  counts?: Partial<Record<HeroRole, number>>;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5 max-sm:flex-nowrap max-sm:max-w-full max-sm:overflow-x-auto no-scrollbar max-sm:[&>*]:shrink-0 max-sm:[&>*]:whitespace-nowrap"
      data-testid="hero-role-chips"
    >
      <button
        type="button"
        onClick={() => onChange('ALL')}
        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
          value === 'ALL'
            ? 'border-amber-400 bg-amber-400 text-stone-950'
            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
        }`}
      >
        {isEn ? 'All roles' : 'Mọi vai trò'}
      </button>
      {HERO_ROLES.map((r) => {
        const meta = HERO_ROLE_META[r];
        const active = value === r;
        return (
          <button
            key={r}
            type="button"
            onClick={() => onChange(active ? 'ALL' : r)}
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors"
            style={{
              borderColor: active ? meta.color : '#1e293b',
              background: active ? `${meta.color}33` : '#0f172a',
              color: active ? '#fff' : meta.color,
            }}
          >
            <RoleIcon role={r} className="text-[15px]" />
            {isEn ? meta.en : meta.vi}
            {counts?.[r] !== undefined ? ` (${counts[r]})` : ''}
          </button>
        );
      })}
    </div>
  );
}
