import type { Vector3 } from 'three';
import type { FighterId } from '../../../shared/economyCatalog';
import { HERO_STROKES, ROYAL_HAKI } from '../../../shared/mouseCombos';
import type { FormSyncProfile } from '../FormSyncProfiles';
import { Spark, type StrikeSparks } from './strikeSparks';

export type StrikeForm = 'blade' | 'fist' | 'kick' | 'claw' | 'shot' | 'crush' | 'spiral' | 'tide';
export type StrikeElement = 'none' | 'fire' | 'lightning' | 'ice' | 'dark' | 'haki' | 'light'
  | 'water' | 'smoke' | 'poison' | 'quake';
export interface StrikeStyle { form: StrikeForm; element: StrikeElement; accent: number }

const ELEMENT: Partial<Record<FighterId, StrikeElement>> = {
  ace_flame: 'fire', akainu_magma: 'fire', usopp_sogeking: 'fire', sanji_pre_ts: 'fire', marco_phoenix: 'fire',
  enel_god: 'lightning', nami_storm: 'lightning', loki_elbaf: 'lightning',
  aokiji_frost: 'ice', brook_soul: 'ice',
  blackbeard_dark: 'dark', fujitora_gravity: 'dark',
  shanks_crimson: 'haki', roger_king: 'haki', rayleigh_dark: 'haki',
  kizaru_light: 'light', sengoku_buddha: 'light', franky_cyborg: 'light',
  jinbe_tide: 'water', smoker_white: 'smoke', magellan_venom: 'poison', whitebeard_quake: 'quake',
};
const THEME: Partial<Record<FormSyncProfile['vfxTheme'], StrikeElement>> = {
  sanji_diable_flame: 'fire', sanji_ifrit_plasma: 'fire', kaido_dragon_flame: 'fire',
  zoro_koh_hellfire_haki: 'fire', zoro_asura_nine: 'dark', gear5_nika_toon_haki: 'haki',
  boundman_spring_haki: 'haki', snakeman_python_haki: 'haki', kaido_hybrid_haki: 'haki',
  loki_ragnir_haki: 'lightning',
};
const ACCENT: Record<StrikeElement, number> = {
  none: 0xffffff, fire: 0xffc23a, lightning: 0xd9fbff, ice: 0xe8ffff, dark: 0xb889ff,
  haki: 0xff1e3c, light: 0xfff4b0, water: 0xbff0ff, smoke: 0xe9eef5, poison: 0xd58cff, quake: 0xffffff,
};

const style: StrikeStyle = { form: 'fist', element: 'none', accent: 0xffffff };

/** Fighting form and element of a hero's current form. Returns a shared object: read it at once. */
export function strikeStyle(hero: FighterId,
  profile: Pick<FormSyncProfile, 'formKey' | 'vfxTheme' | 'conquerorLightning'> | null | undefined,
  hue: number): StrikeStyle {
  const base = HERO_STROKES[hero]?.[0] ?? 'fist';
  const beast = hero === 'chopper_monster' || hero === 'lucci_cp0' ||
    ((hero === 'kaido' || hero === 'loki_elbaf') && !!profile &&
      (profile.formKey.includes('dragon') || profile.formKey.includes('nidhogg')));
  style.form = beast ? 'claw' : base;
  style.element = (profile && THEME[profile.vfxTheme]) ?? ELEMENT[hero] ??
    (profile?.conquerorLightning && ROYAL_HAKI.has(hero) ? 'haki' : 'none');
  // Blue flame (Marco, Ifrit Jambe) keeps a cool accent.
  const blue = (hue & 0xff) > (hue >> 16);
  style.accent = style.element === 'fire' && blue ? 0x9ff6ff : ACCENT[style.element];
  return style;
}

const { sin, cos, min, round } = Math;

/**
 * What the fighter's style adds to the shared burst of `spawnLayeredImpact`: a glint, sparks along the
 * blow, the cut of a blade or claw, and the element. weight: 1 light, 2 heavy or late combo beat, 3 finisher.
 * emphasis (0..1) favours the strikes the camera is centred on.
 */
export function strikeImpact(sx: StrikeSparks, s: StrikeStyle, p: Vector3, yaw: number,
  tilt: number, hue: number, weight: number, emphasis: number, low: boolean) {
  const w = Math.max(1, Math.min(3.2, weight));
  const k = .62 + .26 * (w - 1);
  const g = (.8 + .2 * emphasis) * (1 + .1 * (w - 1));
  const thin = (low ? .5 : 1) * (1 - .55 * sx.busy) * (.62 + .38 * emphasis);
  const n = (base: number) => Math.max(1, round(base * thin));
  const fx = sin(yaw), fz = cos(yaw), rx = cos(yaw), rz = -sin(yaw);
  const ink = s.element === 'haki' || s.element === 'dark';
  const finisher = w >= 2.6;

  if (ink) {
    sx.emit(Spark.Flash, p, 0, 0, 0, .13 + .03 * w, s.element === 'haki' ? 0xff1e3c : hue, .62 * k, -1.2 * g);
    sx.emit(Spark.Flash, p, 0, 0, 0, .07, 0xffffff, .3 * k, .9 * g, .012);
  } else {
    sx.emit(Spark.Flash, p, 0, 0, 0, .09 + .03 * w, hue, .58 * k, 1.15 * g);
  }
  sx.emit(Spark.Glint, p, 0, 0, 0, .15 + .035 * w, s.element === 'none' ? 0xfff6dc : s.accent, .78 * k, g, 0, 0, 0, 0, 2.4);
  sx.spray(Spark.Streak, p, n(3 + 3 * (w - 1)), hue, s.accent, 9 + 3 * w, .17 * k, .2,
    fx * .75, .1, fz * .75, 1, g);

  // Swing plane across the target: blades and claws draw along it.
  const ct = cos(tilt), st = sin(tilt);
  switch (s.form) {
    case 'blade':
      sx.mark(Spark.Cut, p, rx * ct, st, rz * ct, .22 + .04 * w, hue, 1.05 * k, 1.1 * g, 0, 1.7);
      if (finisher) sx.mark(Spark.Cut, p, rx * ct, -st - .9, rz * ct, .26, hue, 1.1 * k, 1.1 * g, .05, 1.6);
      break;
    case 'claw':
      sx.mark(Spark.Claw, p, rx * ct + fx * .2, st - .55, rz * ct + fz * .2, .26 + .03 * w, hue, 1.05 * k, 1.15 * g, 0, .35);
      if (finisher) sx.mark(Spark.Claw, p, -rx * ct, st - .5, -rz * ct, .28, hue, 1.1 * k, 1.1 * g, .06, .35);
      break;
    case 'fist': case 'crush':
      sx.emit(Spark.Puff, p, 0, 0, 0, .22 + .04 * w, 0xfff7ea, (s.form === 'crush' ? .9 : .7) * k, .75 * g);
      break;
    case 'kick':
      sx.emit(Spark.Puff, p, 0, 0, 0, .2 + .03 * w, 0xfff7ea, .62 * k, .65 * g);
      break;
    case 'shot':
      sx.spray(Spark.Streak, p, n(3), 0xffffff, hue, 16, .14 * k, .16, fx * 1.4, 0, fz * 1.4, .5, g, 2, 3);
      break;
    default:
      sx.emit(Spark.Puff, p, 0, 0, 0, .26, hue, .7 * k, .6 * g);
  }
  if (finisher) {
    sx.emit(Spark.Star, p, 0, 0, 0, .22, s.accent, 1.3 * k, 1.1 * g, .02);
    sx.emit(Spark.Glint, p, 0, 0, 0, .26, 0xffffff, 1.35 * k, g, .03, 0, 0, 0, -1.6);
    sx.emit(Spark.Ring, p, 0, 0, 0, .32, hue, 1.25 * k, .8 * g, .06);
  }
  elementAccent(sx, s, p, hue, k, w, g, n, low);
}

function elementAccent(sx: StrikeSparks, s: StrikeStyle, p: Vector3, hue: number, k: number,
  w: number, g: number, n: (base: number) => number, low: boolean) {
  switch (s.element) {
    case 'fire':
      sx.spray(Spark.Ember, p, n(3 + 2 * w), s.accent, hue, 4.5, .12 * k, .42, 0, 1.2, 0, .9, g, -3.5, 2.2);
      break;
    case 'lightning':
      for (let i = 0; i < n(1 + w); i++) {
        const a = i * 2.4 + w;
        sx.mark(Spark.Bolt, p, cos(a), sin(a * 1.7) * .8, sin(a), .14 + .02 * i, s.accent, .78 * k, 1.2 * g, i * .02, .2);
      }
      break;
    case 'ice':
      sx.spray(Spark.Shard, p, n(3 + 2 * w), s.accent, hue, 7, .15 * k, .34, 0, .5, 0, 1, g, 11, 3, 16);
      sx.emit(Spark.Ring, p, 0, 0, 0, .3, s.accent, .95 * k, .7 * g, .03);
      break;
    case 'haki':
      for (let i = 0; i < (low ? 1 : min(3, round(w))); i++) {
        const a = i * 2.1 + .7;
        sx.mark(Spark.Bolt, p, cos(a), .5 - i * .4, sin(a), .16, 0xff1e3c, .9 * k, -1.3 * g, i * .025, .3);
      }
      break;
    case 'dark':
      if (w >= 2) sx.emit(Spark.Star, p, 0, 0, 0, .2, hue, 1.05 * k, -1.1 * g, .02);
      break;
    case 'light':
      sx.emit(Spark.Glint, p, 0, 0, 0, .22, s.accent, 1.25 * k, 1.3 * g, .015, 0, 0, 0, 1.2);
      break;
    case 'water':
      sx.spray(Spark.Streak, p, n(3 + w), s.accent, 0xffffff, 8, .13 * k, .34, 0, 1, 0, 1, g, 15, 1.5);
      break;
    case 'smoke': case 'poison':
      sx.emit(Spark.Puff, p, 0, .6, 0, .4, s.accent, .95 * k, .5 * g, .02);
      break;
    case 'quake':
      sx.emit(Spark.Star, p, 0, 0, 0, .2, 0xffffff, 1.2 * k, 1.1 * g);
      sx.emit(Spark.Ring, p, 0, 0, 0, .3, s.accent, 1.15 * k, .8 * g, .05);
      break;
  }
}

/** Small accent at the striking limb on the swing apex; stays quiet so trails carry the motion. */
export function swingAccent(sx: StrikeSparks, s: StrikeStyle, p: Vector3, yaw: number, tilt: number,
  hue: number, weight: number, emphasis: number, low: boolean) {
  const k = .55 + .22 * (weight - 1);
  const g = .75 + .25 * emphasis;
  if (s.form === 'blade') sx.emit(Spark.Glint, p, 0, 0, 0, .13, 0xffffff, .6 * k, g, 0, 0, 0, 0, 3);
  else if (weight >= 2 && (s.form === 'fist' || s.form === 'crush'))
    sx.emit(Spark.Puff, p, 0, 0, 0, .18, 0xfff7ea, .55 * k, .6 * g);
  if (weight < 2 || low) return;
  const fx = sin(yaw), fz = cos(yaw);
  sx.emit(Spark.Flash, p, 0, 0, 0, .1, hue, .42 * k, g);
  sx.spray(Spark.Streak, p, 3, hue, 0xffffff, 10, .14 * k, .16, fx * 1.2, sin(tilt) * .3, fz * 1.2, .55, g, 3, 3);
  if (s.element === 'fire') sx.spray(Spark.Ember, p, 3, s.accent, hue, 3.5, .1 * k, .38, 0, 1, 0, .8, g, -3, 2);
  else if (s.element === 'lightning') sx.mark(Spark.Bolt, p, fx, .4, fz, .12, s.accent, .6 * k, g);
}
