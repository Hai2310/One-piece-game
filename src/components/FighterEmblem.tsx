import { memo, useEffect, useState } from 'react';
import { ASSETS } from '../game/assetsManifest';
import { ALL_FIGHTER_IDS, FIGHTER_CATALOG } from '../../shared/economyCatalog';
import {
  isOriginalHeroEdition,
  resolveOriginalCharacterPortrait,
} from '../../shared/originalHeroEdition';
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

const EXTENDED_FIGHTER_PORTRAITS: Partial<Record<CharacterId, string>> = {
  luffy: '/assets/portraits/luffy_pre_ts.jpg',
  luffy_post_ts: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
  zoro_pre_ts: '/assets/portraits/zoro_pre_ts.jpg?v=canon2',
  sanji_pre_ts: '/assets/portraits/sanji_pre_ts.jpg?v=canon2',
  nami_pre_ts: '/assets/portraits/nami_pre_ts.jpg?v=canon2',
  usopp_sogeking: '/assets/portraits/usopp_sogeking.jpg?v=canon2',
  chopper_pre_ts: '/assets/portraits/chopper_pre_ts.jpg?v=canon2',
  robin_pre_ts: '/assets/portraits/robin_pre_ts.jpg',
  franky_pre_ts: '/assets/portraits/franky_pre_ts.jpg?v=canon2',
  brook_pre_ts: '/assets/portraits/brook_pre_ts.jpg?v=canon2',
  brook_soul: '/assets/portraits/brook_soul.jpg?v=canon2',
  smoker_white: '/assets/portraits/smoker_white.jpg',
  rayleigh_dark: '/assets/portraits/rayleigh_dark.jpg',
  chopper_monster: '/assets/portraits/chopper_monster.jpg?v=canon2',
  enel_god: '/assets/portraits/enel_god.jpg',
  magellan_venom: '/assets/portraits/magellan_venom.jpg',
  ace_flame: '/assets/portraits/ace_flame.jpg',
  katakuri_mochi: '/assets/portraits/katakuri_mochi.jpg',
  fujitora_gravity: '/assets/portraits/fujitora_gravity.jpg',
  sengoku_buddha: '/assets/portraits/sengoku_buddha.jpg',
  blackbeard_dark: '/assets/portraits/blackbeard_yonko.jpg?v=canon2',
  loki_elbaf: '/assets/portraits/loki_elbaf.jpg?v=loki4',
  lucci_cp0: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
};

const EXTENDED_FORM_PORTRAITS: Record<string, string> = {
  luffy_base: '/assets/portraits/luffy_pre_ts.jpg',
  luffy_pre_ts_base: '/assets/portraits/luffy_pre_ts.jpg',
  luffy_pre_ts_gear2: '/assets/portraits/forms/luffy_pre_ts_gear2.jpg?v=canon2',
  luffy_pre_ts_gear3: '/assets/portraits/forms/luffy_pre_ts_gear3.jpg?v=canon2',
  luffy_post_ts_base: '/assets/portraits/luffy_post_ts.jpg?v=fierce2',
  luffy_post_ts_redhawk: ASSETS.formPortraits.luffy_gear2,
  luffy_gear2: ASSETS.formPortraits.luffy_gear2,
  luffy_gear3: ASSETS.formPortraits.luffy_gear3,
  luffy_gear4: ASSETS.formPortraits.luffy_gear4_boundman,
  luffy_gear4_boundman: ASSETS.formPortraits.luffy_gear4_boundman,
  luffy_gear4_snakeman: ASSETS.formPortraits.luffy_gear4_snakeman,
  luffy_gear5: ASSETS.formPortraits.luffy_gear5,
  zoro_pre_ts_base: '/assets/portraits/zoro_pre_ts.jpg?v=canon2',
  zoro_pre_ts_bandana: '/assets/portraits/zoro_pre_ts.jpg?v=canon2',
  zoro_pre_ts_asura: ASSETS.formPortraits.zoro_asura,
  sanji_pre_ts_base: '/assets/portraits/sanji_pre_ts.jpg?v=canon2',
  sanji_pre_ts_diable: ASSETS.formPortraits.sanji_diable,
  nami_pre_ts_base: '/assets/portraits/nami_pre_ts.jpg?v=canon2',
  nami_pre_ts_thunderbolt: '/assets/portraits/nami_pre_ts.jpg?v=canon2',
  usopp_pre_ts_base: '/assets/portraits/usopp_pre_ts.jpg?v=canon2',
  usopp_sogeking: '/assets/portraits/usopp_sogeking.jpg?v=canon2',
  usopp_sogeking_mask: '/assets/portraits/usopp_sogeking.jpg?v=canon2',
  chopper_pre_ts_base: '/assets/portraits/chopper_pre_ts.jpg?v=canon2',
  chopper_pre_ts_arm: '/assets/portraits/chopper_pre_ts.jpg?v=canon2',
  chopper_pre_ts_monster: '/assets/portraits/forms/chopper_monster_point.jpg?v=canon2',
  robin_pre_ts_base: '/assets/portraits/robin_pre_ts.jpg',
  robin_pre_ts_cien_fleur: '/assets/portraits/robin_pre_ts.jpg',
  franky_pre_ts_base: '/assets/portraits/franky_pre_ts.jpg?v=canon2',
  franky_pre_ts_centaur: '/assets/portraits/franky_pre_ts.jpg?v=canon2',
  brook_pre_ts_base: '/assets/portraits/brook_pre_ts.jpg?v=canon2',
  brook_pre_ts_hanauta: '/assets/portraits/brook_pre_ts.jpg?v=canon2',
  brook_soul: '/assets/portraits/brook_soul.jpg?v=canon2',
  smoker_white_base: '/assets/portraits/smoker_white.jpg',
  smoker_white_logia: '/assets/portraits/smoker_white.jpg',
  rayleigh_dark_base: '/assets/portraits/rayleigh_dark.jpg',
  rayleigh_dark_conqueror: '/assets/portraits/rayleigh_dark.jpg',
  chopper_kungfu_heavy: '/assets/portraits/chopper_monster.jpg?v=canon2',
  chopper_horn_guard: '/assets/portraits/chopper_monster.jpg?v=canon2',
  chopper_monster_point: '/assets/portraits/forms/chopper_monster_point.jpg?v=canon2',
  enel_god_base: '/assets/portraits/enel_god.jpg',
  enel_god_raigo: '/assets/portraits/enel_god.jpg',
  enel_god_amaru: '/assets/portraits/enel_god.jpg',
  magellan_venom_base: '/assets/portraits/magellan_venom.jpg',
  magellan_venom_demon: '/assets/portraits/magellan_venom.jpg',
  ace_flame_base: '/assets/portraits/ace_flame.jpg',
  ace_flame_hidaruma: '/assets/portraits/ace_flame.jpg',
  ace_flame_entei: '/assets/portraits/ace_flame.jpg',
  katakuri_mochi_base: '/assets/portraits/katakuri_mochi.jpg',
  katakuri_mochi_donuts: '/assets/portraits/katakuri_mochi.jpg',
  katakuri_mochi_zangiri: '/assets/portraits/katakuri_mochi.jpg',
  fujitora_gravity_base: '/assets/portraits/fujitora_gravity.jpg',
  fujitora_gravity_meteor: '/assets/portraits/fujitora_gravity.jpg',
  fujitora_gravity_cosmic: '/assets/portraits/fujitora_gravity.jpg',
  sengoku_buddha_base: '/assets/portraits/sengoku_buddha.jpg',
  sengoku_buddha_daibutsu: '/assets/portraits/sengoku_buddha.jpg',
  blackbeard_dark_base: '/assets/portraits/blackbeard_yonko.jpg?v=canon2',
  blackbeard_dual_emperor: '/assets/portraits/blackbeard_yonko.jpg?v=canon2',
  loki_elbaf_base: '/assets/portraits/loki_elbaf.jpg?v=loki4',
  loki_ragnir_unchained: '/assets/portraits/forms/loki_ragnir_unchained.jpg?v=loki3',
  loki_nidhoggr_hybrid: '/assets/portraits/forms/loki_nidhoggr_hybrid.jpg?v=loki3',
  loki_nidhoggr_dragon: '/assets/portraits/forms/loki_nidhoggr_dragon.jpg?v=loki3',
  lucci_base: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
  lucci_cp0_base: '/assets/portraits/lucci_cp0.jpg?v=lucci5',
  lucci_hybrid: '/assets/portraits/forms/lucci_hybrid.jpg?v=lucci2',
  lucci_awakened: '/assets/portraits/forms/lucci_awakened.jpg?v=lucci6',
};

/**
 * Resolves the high-resolution anime character portrait URL for every single one of the 42 fighters
 * and their individual awakening forms.
 */
export function getCharacterPortraitSrc(
  id: CharacterId,
  isGear5 = false,
  formId?: string
): string {
  if (isOriginalHeroEdition()) {
    return resolveOriginalCharacterPortrait(id, isGear5, formId);
  }
  if (formId) {
    if (EXTENDED_FORM_PORTRAITS[formId]) {
      return EXTENDED_FORM_PORTRAITS[formId];
    }
    const formMap = ASSETS.formPortraits as Record<string, string>;
    if (formMap[formId]) {
      return formMap[formId];
    }
  }
  if ((id === 'luffy' || id === 'luffy_post_ts') && isGear5) {
    return ASSETS.portraits.luffyGear5;
  }
  if (EXTENDED_FIGHTER_PORTRAITS[id]) {
    return EXTENDED_FIGHTER_PORTRAITS[id]!;
  }
  const map = ASSETS.portraits as Record<string, string>;
  return map[id] ?? ASSETS.portraits.luffy;
}

function resolveOrigPortraitThumbSrc(src: string): string | null {
  const [base, query] = src.split('?');
  if (
    base.startsWith('/assets/portraits_orig/') &&
    !base.includes('/thumbs/') &&
    !base.includes('/outfits/')
  ) {
    const idx = base.lastIndexOf('/');
    const thumbPath = `${base.slice(0, idx)}/thumbs/${base.slice(idx + 1)}`;
    return query ? `${thumbPath}?${query}` : thumbPath;
  }
  return null;
}

let portraitPrewarmStarted = false;
function ensurePortraitPrewarm(): void {
  if (portraitPrewarmStarted || typeof window === 'undefined') return;
  portraitPrewarmStarted = true;
  window.setTimeout(() => {
    const urls: string[] = [];
    for (const fid of ALL_FIGHTER_IDS) {
      const full = getCharacterPortraitSrc(fid, false);
      const thumb = resolveOrigPortraitThumbSrc(full);
      if (thumb) urls.push(thumb);
      urls.push(full);
    }
    let cursor = 0;
    const pump = () => {
      const end = Math.min(urls.length, cursor + 8);
      for (; cursor < end; cursor++) {
        const img = new Image();
        img.decoding = 'async';
        img.src = urls[cursor];
      }
      if (cursor < urls.length) {
        window.setTimeout(pump, 60);
      }
    };
    pump();
  }, 350);
}

/**
 * High-resolution Anime Character Portrait component for all 42 fighters (zero cartoon SVG icons).
 */
export const CharacterPortrait = memo(function CharacterPortrait({
  id,
  isGear5 = false,
  formId,
  alt,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover object-[50%_12%]',
}: CharacterPortraitProps) {
  useEffect(() => {
    ensurePortraitPrewarm();
  }, []);
  const src = getCharacterPortraitSrc(id, isGear5, formId);
  const thumbSrc = resolveOrigPortraitThumbSrc(src);
  const isCompactBadge = /\bw-(?:6|7|8|9|10|11|12|14|16)\b/.test(className);
  const [imgFailed, setImgFailed] = useState(false);
  const entry = FIGHTER_CATALOG[id] ?? FIGHTER_CATALOG.luffy;
  const label = alt ?? entry.commercialName;

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const posClass = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative';
  const resolvedImgClass =
    id === 'loki_elbaf' || formId?.startsWith('loki_')
      ? imgClassName.includes('object-[')
        ? imgClassName.replace(/object-\[[^\]]+\]/g, 'object-[50%_12%]')
        : `${imgClassName} object-[50%_12%]`
      : imgClassName;

  if (!imgFailed) {
    return (
      <div className={`${posClass} overflow-hidden bg-slate-950 ${className}`.trim()}>
        <img
          src={isCompactBadge && thumbSrc ? thumbSrc : src}
          srcSet={thumbSrc ? `${thumbSrc} 176w, ${src} 512w` : undefined}
          sizes={isCompactBadge ? '64px' : '(max-width: 768px) 180px, 280px'}
          alt={label}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={resolvedImgClass}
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
});

/**
 * Backward-compatible alias that always renders the fighter's full-color anime character portrait.
 */
export function FighterEmblem({ id, className = 'w-9 h-9' }: FighterEmblemProps) {
  return <CharacterPortrait id={id} className={className} />;
}
