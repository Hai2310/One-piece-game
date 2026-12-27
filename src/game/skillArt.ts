import { isOriginalHeroEdition } from '../../shared/originalHeroEdition';
import type { CharacterId, ConditionalSkillId, Gear4SubMode, SkillSlot } from './types';

/**
 * Every move has its own picture, drawn by `scripts/skill_icons`:
 *   /assets/skills/<hero>/<form>-<key>.webp   the seven moves of a form (`3s-…` = Gear 4 Snakeman)
 *   /assets/skills/<hero>/y|p|f.webp          awakened, desperation and finisher move
 *   /assets/skills/shop/<id>.webp             custom skills, scrolls, combos and packs of the shop
 *
 * They show the One Piece heroes, so the original edition keeps the drawn signs of `SkillIcon`.
 * Raise VERSION when pictures are drawn again: browsers keep a file name for days.
 */
const VERSION = 1;

const KEY: Record<SkillSlot, string> = {
  U_neutral: 'u', W_U: 'wu', S_U: 'su', I_neutral: 'i', W_I: 'wi', S_I: 'si', O_ult: 'o',
};
const SPECIAL: Record<ConditionalSkillId, string> = { Y_awakened: 'y', P_desperation: 'p', F_finisher: 'f' };

const file = (path: string) => (isOriginalHeroEdition() ? undefined : `/assets/skills/${path}.webp?v=${VERSION}`);

export function skillArt(
  hero: CharacterId, formIndex: number, slot: SkillSlot, formId?: string, subMode?: Gear4SubMode
): string | undefined {
  const snake = formId === 'luffy_gear4' && subMode === 'snakeman' ? 's' : '';
  return file(`${hero}/${formIndex}${snake}-${KEY[slot]}`);
}

export const specialArt = (hero: CharacterId, id: ConditionalSkillId) => file(`${hero}/${SPECIAL[id]}`);

export const shopSkillArt = (id: string) => file(`shop/${id}`);

const seen = new Set<string>();

/** Loads the pictures of all forms of a hero while nothing is waiting for them, so a change of form shows them at once. */
export function warmSkillArt(hero: CharacterId, forms: readonly { id: string }[]): void {
  if (seen.has(hero) || typeof window === 'undefined' || isOriginalHeroEdition()) return;
  seen.add(hero);
  const list: string[] = [];
  forms.forEach((form, i) => {
    for (const slot of Object.keys(KEY) as SkillSlot[]) {
      list.push(skillArt(hero, i, slot)!);
      if (form.id === 'luffy_gear4') list.push(skillArt(hero, i, slot, form.id, 'snakeman')!);
    }
  });
  const next = () => {
    const src = list.shift();
    if (!src) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = img.onerror = () => window.setTimeout(next, 30);
    img.src = src;
  };
  window.setTimeout(next, 1500);
}
