import React, { useEffect, useState } from 'react';
import { FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import { useI18n } from '../i18n';
import { getLocalizedFighterName } from '../i18n/catalogLocalization';
import { sanitizeClientCustomAvatarUrl } from '../network/LiveOpsClient';
import { CharacterPortrait } from './FighterEmblem';

export interface UserAvatarImageProps {
  fighterId: FighterId | string;
  customAvatarUrl?: string | null;
  isGear5?: boolean;
  formId?: string;
  alt?: string;
  className?: string;
  imgClassName?: string;
}

export function resolveSafeFighterId(fighterId: FighterId | string | undefined | null): FighterId {
  if (
    typeof fighterId === 'string' &&
    Object.prototype.hasOwnProperty.call(FIGHTER_CATALOG, fighterId)
  ) {
    return fighterId as FighterId;
  }
  return 'luffy';
}

export const UserAvatarImage: React.FC<UserAvatarImageProps> = ({
  fighterId,
  customAvatarUrl,
  isGear5 = false,
  formId,
  alt,
  className = 'w-full h-full',
  imgClassName,
}) => {
  const { lang } = useI18n();
  const safeFighterId = resolveSafeFighterId(fighterId);
  const safeCustomUrl = sanitizeClientCustomAvatarUrl(customAvatarUrl);
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [safeCustomUrl]);

  if (safeCustomUrl && !customFailed) {
    const posClass = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative';
    return (
      <div className={`${posClass} overflow-hidden bg-slate-950 ${className}`.trim()}>
        <img
          src={safeCustomUrl}
          alt={alt ?? getLocalizedFighterName(safeFighterId, lang)}
          loading="lazy"
          onError={() => setCustomFailed(true)}
          className={imgClassName ?? 'w-full h-full object-cover object-center'}
        />
      </div>
    );
  }

  return (
    <CharacterPortrait
      id={safeFighterId}
      isGear5={isGear5}
      formId={formId}
      alt={alt}
      className={className}
      imgClassName={imgClassName}
    />
  );
};
