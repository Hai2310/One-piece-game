/** Everything the website says about the game, read from the game's own tables, so that no page can go out of date. */
import { ALL_FIGHTER_IDS, FIGHTER_CATALOG, type FighterId } from '../../shared/economyCatalog';
import { followGuide, followUpFor } from '../../shared/followUps';
import { HERO_KIT_MOVES, kitMoveLabel, kitVia, traitGuide, variantKeyLabel } from '../../shared/heroKits';
import { HERO_ROLES, HERO_ROLE_META, getHeroRole, type HeroRole } from '../../shared/heroRoles';
import { signatureDifficulty, signatureGuide } from '../../shared/heroSignatures';
import { MOBA_ITEM_MAP } from '../../shared/combatConstants';
import { passiveGuide } from '../../shared/ultimatePassives';
import { stepGuide } from '../../shared/ultimateSteps';
import { ultimateSpec } from '../../shared/ultimateTargeting';
import { DEFAULT_PLANS, recommendedPreset } from '../components/shop/loadouts';
import { getCharacterPortraitSrc } from '../components/FighterEmblem';
import { getActiveFormSkills } from '../game/combatRules';
import { skillGuide, ultimateGuide } from '../game/skillGuide';
import { getCharactersData } from '../game/specsLoader';
import {
  getCallName, getLocalizedFighterArchetype, getLocalizedFighterEpithet, getLocalizedFormName, getLocalizedSkillName,
  getShortFighterName, isYoungerEdition,
} from '../i18n/catalogLocalization';

export type Lang = 'vi' | 'en';
export const LANGS: readonly Lang[] = ['vi', 'en'];
export const SITE = 'https://grandline.voxadub.indevs.in';
export const SITE_NAME = 'Grand Battle Grounds';
/** Raise it when a file of public/assets/site changes: they are kept for a year. */
export const MEDIA = '/assets/site';
export const MEDIA_V = '?v=1';
export const media = (file: string) => `${MEDIA}/${file}${MEDIA_V}`;

export const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const slugOf = (text: string) => plain(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Ultimates filmed in the game: the form that plays them. */
export const FILMS: Partial<Record<FighterId, { file: string; form: number; label: string }>> = {
  shanks_crimson: { file: 'shanks', form: 1, label: 'Kamusari' },
  luffy_post_ts: { file: 'luffy5', form: 4, label: 'Bajrang Gun' },
  zoro: { file: 'zoro', form: 2, label: 'King of Hell' },
  kaido: { file: 'kaido', form: 3, label: 'Bolo Breath' },
  enel_god: { file: 'enel', form: 2, label: 'Amaru' },
  whitebeard_quake: { file: 'wb', form: 2, label: 'Shima Yurashi' },
  sanji: { file: 'sanji', form: 2, label: 'Boeuf Burst' },
  roger_king: { file: 'roger', form: 1, label: 'Kamusari' },
  loki_elbaf: { file: 'loki', form: 3, label: 'Ragnarok' },
};

export interface SiteHero {
  id: FighterId;
  slug: Record<Lang, string>;
  /** "Zoro", "Zoro (trước 2 năm)" */
  call: Record<Lang, string>;
  full: Record<Lang, string>;
  epithet: Record<Lang, string>;
  style: Record<Lang, string>;
  tier: string;
  role: HeroRole;
  bounty: number;
  gold: number;
  gems: number;
  free: boolean;
  accent: string;
}

const both = <T,>(f: (lang: Lang) => T): Record<Lang, T> => ({ vi: f('vi'), en: f('en') });

export const HEROES: readonly SiteHero[] = ALL_FIGHTER_IDS.map((id) => {
  const c = FIGHTER_CATALOG[id];
  const young = isYoungerEdition(id);
  return {
    id,
    slug: both((l) => slugOf(getCallName(id, l).replace(' 2Y', '')) + (young ? (l === 'vi' ? '-truoc-2-nam' : '-pre-timeskip') : '')),
    call: both((l) => getCallName(id, l).replace(' 2Y', '') + (young ? (l === 'vi' ? ' (trước 2 năm)' : ' (pre-timeskip)') : '')),
    full: both((l) => getShortFighterName(id, l)),
    epithet: both((l) => getLocalizedFighterEpithet(id, l)),
    style: both((l) => getLocalizedFighterArchetype(id, l)),
    tier: c.tier,
    role: getHeroRole(id),
    bounty: c.loreBounty,
    gold: c.goldPrice,
    gems: c.diamondPrice,
    free: c.isFreeStarter,
    accent: c.accentColor,
  };
});
const TIER_ORDER = ['SSS+', 'SSS', 'SS', 'S', 'A', 'B'];
export const tierRank = (tier: string) => TIER_ORDER.indexOf(tier);
export const HERO_BY_ID = Object.fromEntries(HEROES.map((h) => [h.id, h])) as Record<FighterId, SiteHero>;
export const heroOfSlug = (lang: Lang, slug: string) => HEROES.find((h) => h.slug[lang] === slug);
export const ROLES = HERO_ROLES;
export const roleName = (role: HeroRole, lang: Lang) => HERO_ROLE_META[role][lang];
export const roleColor = (role: HeroRole) => HERO_ROLE_META[role].color;
export const heroThumb = (id: FighterId) => media(`h/${id}.webp`);

export interface SiteMove {
  key: string;
  name: string;
  /** What it does, in the game's own words. */
  lines: string[];
}
export interface SiteForm {
  name: string;
  portrait: string | null;
  ult: SiteMove;
}
export interface HeroSheet {
  trait: string;
  passive: string;
  combo: string;
  difficulty: string;
  moves: SiteMove[];
  forms: SiteForm[];
  build: { id: string; name: string; does: string }[];
}

const DATA = new Map(getCharactersData().characters.map((c) => [c.id as FighterId, c]));
type Skills = Record<string, { id?: string; name: string }>;
const skillsOf = (id: FighterId, form: number) => getActiveFormSkills(DATA.get(id)!.forms[form], 'boundman') as unknown as Skills;
/** Texts of the game carry little pictures; a page does without them. */
const clean = (text: string) => text.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2900}-\u{297F}\uFE0F]/gu, '').replace(/ {2,}/g, ' ').trim();

export function ultimateOf(id: FighterId, form: number, lang: Lang): SiteMove {
  const en = lang === 'en';
  const skill = skillsOf(id, form).O_ult;
  const g = ultimateGuide(ultimateSpec(id, form, false), en);
  return {
    key: 'R',
    name: clean(getLocalizedSkillName(skill.id ?? '', skill.name, lang)),
    lines: [g.geometry, g.effect, stepGuide(id, form, en, false)].map((l) => clean(String(l))).filter(Boolean),
  };
}

function smallMove(id: FighterId, band: 'q' | 'e', lang: Lang): SiteMove {
  const en = lang === 'en';
  const key = band === 'q' ? 'Q' : 'E';
  const slot = band === 'q' ? 'U_neutral' : 'I_neutral';
  const skill = skillsOf(id, 0)[slot];
  const lines = skillGuide(id, slot as never, skill as never, en).split('\n');
  const run = HERO_KIT_MOVES[id][band];
  if (run) lines.push(`${variantKeyLabel(key, kitVia(run))}: ${kitMoveLabel(run, en)}`);
  const next = followUpFor(id, key);
  if (next) lines.push(followGuide(next, en));
  return { key, name: clean(getLocalizedSkillName(skill.id ?? '', skill.name, lang)), lines: lines.map(clean).filter(Boolean) };
}

const sheets = new Map<string, HeroSheet>();
export function heroSheet(id: FighterId, lang: Lang): HeroSheet {
  const key = `${id}:${lang}`;
  const had = sheets.get(key);
  if (had) return had;
  const en = lang === 'en';
  const base = getCharacterPortraitSrc(id);
  const seen = new Set([base]);
  const sheet: HeroSheet = {
    trait: clean(traitGuide(id, en)),
    passive: clean(passiveGuide(id, en)),
    combo: clean(signatureGuide(id, en)),
    difficulty: signatureDifficulty(id, en),
    moves: [smallMove(id, 'q', lang), smallMove(id, 'e', lang)],
    forms: DATA.get(id)!.forms.map((f, i) => {
      const src = getCharacterPortraitSrc(id, false, f.id);
      const portrait = seen.has(src) ? null : src;
      seen.add(src);
      return { name: clean(getLocalizedFormName(f.id, f.name, lang)), portrait, ult: ultimateOf(id, i, lang) };
    }),
    build: DEFAULT_PLANS[recommendedPreset(id)].flatMap((item) => {
      const spec = MOBA_ITEM_MAP[item];
      return spec ? [{ id: item, name: en ? spec.nameEn : spec.nameVi, does: clean(en ? spec.descEn : spec.descVi) }] : [];
    }),
  };
  sheets.set(key, sheet);
  return sheet;
}

export const heroPath = (lang: Lang, h: SiteHero) => (lang === 'vi' ? `/tuong/${h.slug.vi}` : `/en/heroes/${h.slug.en}`);
/** The pages of the site, in both languages. */
export const PATHS = {
  home: { vi: '/', en: '/en' },
  heroes: { vi: '/tuong', en: '/en/heroes' },
  guide: { vi: '/huong-dan-5v5', en: '/en/5v5-guide' },
  events: { vi: '/su-kien', en: '/en/events' },
  news: { vi: '/cap-nhat', en: '/en/updates' },
} as const satisfies Record<string, Record<Lang, string>>;
