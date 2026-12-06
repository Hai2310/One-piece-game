import { useEffect, useState } from 'react';
import { ASSETS } from '../game/assetsManifest';
import { FIGHTER_CATALOG } from '../../shared/economyCatalog';
import type { CharacterId } from '../game/types';

interface FighterEmblemProps {
  id: CharacterId;
  className?: string;
}

interface CharacterPortraitProps {
  id: CharacterId;
  isGear5?: boolean;
  formId?: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
}

/**
 * Resolves the high-resolution anime character portrait URL for every single one of the 23 fighters
 * and their individual awakening forms.
 */
export function getCharacterPortraitSrc(
  id: CharacterId,
  isGear5 = false,
  formId?: string
): string {
  if (formId) {
    const formMap = ASSETS.formPortraits as Record<string, string>;
    if (formMap[formId]) {
      return formMap[formId];
    }
  }
  if (id === 'luffy' && isGear5) {
    return ASSETS.portraits.luffyGear5;
  }
  const map = ASSETS.portraits as Record<string, string>;
  return map[id] ?? ASSETS.portraits.luffy;
}

/**
 * High-resolution Anime Character Portrait component for all 23 fighters (zero cartoon SVG icons).
 */
export function CharacterPortrait({
  id,
  isGear5 = false,
  formId,
  alt,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover object-top',
}: CharacterPortraitProps) {
  const src = getCharacterPortraitSrc(id, isGear5, formId);
  const [imgFailed, setImgFailed] = useState(false);
  const entry = FIGHTER_CATALOG[id] ?? FIGHTER_CATALOG.luffy;
  const label = alt ?? entry.commercialName;

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const posClass = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative';

  if (!imgFailed) {
    return (
      <div className={`${posClass} overflow-hidden bg-slate-950 ${className}`.trim()}>
        <img
          src={src}
          alt={label}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div
      className={`${posClass} flex items-center justify-center overflow-hidden bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-amber-300 font-display font-black text-lg ${className}`.trim()}
    >
      {entry.commercialName.slice(0, 2).toUpperCase()}
    </div>
  );
}

/**
 * Backward-compatible alias that always renders the fighter's full-color anime character portrait.
 */
export function FighterEmblem({ id, className = 'w-9 h-9' }: FighterEmblemProps) {
  return <CharacterPortrait id={id} className={className} />;
}
