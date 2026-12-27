import { memo, useState, type ReactNode } from 'react';
import { getFormSyncProfile } from '../game/FormSyncProfiles';
import type { CharacterId, Gear4SubMode, SkillSlot, SkillSpec } from '../game/types';
import './skillIcon.css';

export type SkillGlyph =
  | 'barrage' | 'fist' | 'dash' | 'blink' | 'whirl' | 'slam' | 'eruption' | 'breaker'
  | 'slash' | 'slashes' | 'beam' | 'bolt' | 'flame' | 'kick' | 'tornado' | 'shots';

const BLADES = new Set<string>([
  'zoro', 'zoro_pre_ts', 'brook_soul', 'brook_pre_ts', 'law_surgeon', 'shanks_crimson',
  'roger_king', 'rayleigh_dark', 'fujitora_gravity',
]);
const GUNNERS = new Set<string>(['usopp_snipe', 'usopp_sogeking', 'franky_cyborg', 'franky_pre_ts']);

/** Order matters: the first word found in the move type decides the picture. */
const WORDS: [RegExp, SkillGlyph][] = [
  [/gatling|flurry|barrage|rain|combo|pistols/, 'barrage'],
  [/lightning|raitei|kaminari|plasma/, 'bolt'],
  [/soru|teleport|blink|invisible/, 'blink'],
  [/tornado|cyclone|vortex|scythes/, 'tornado'],
  [/kick|heel/, 'kick'],
  [/sweep|whip|spin|handstand|whirlwind|counter/, 'whirl'],
  [/slash|crescent|cleave|_arc|blades|cut/, 'slash'],
  [/breaker|crush/, 'breaker'],
  [/eruption|slam_aoe|shockwave|tremor/, 'eruption'],
  [/slam|stomp|stamp|crash|drop|axe/, 'slam'],
  [/beam|cannon|breath|homing/, 'beam'],
  [/fire|inferno|burst|flame|magma|lava|meteor|hawk/, 'flame'],
  [/dash|rocket|charge|ram|blitz|swoop|gap_closer/, 'dash'],
  [/fist|punch|gun|magnum|rifle|palm|bazooka|hammer|elephant|launcher|thrust|pistol|indent/, 'fist'],
];

export function skillGlyph(hero: CharacterId, skill: Pick<SkillSpec, 'type' | 'lightning'>): SkillGlyph {
  const found = WORDS.find(([word]) => word.test(skill.type))?.[1] ?? 'fist';
  if (found === 'barrage') {
    if (BLADES.has(hero)) return 'slashes';
    if (GUNNERS.has(hero)) return 'shots';
    if (skill.lightning) return 'bolt';
  }
  if (found === 'breaker' && BLADES.has(hero)) return 'slash';
  return found;
}

/** Two moves of one hero never share a picture as long as a close one is free. */
const CLOSE: Record<SkillGlyph, SkillGlyph[]> = {
  slash: ['slashes', 'dash', 'whirl'], slashes: ['slash', 'dash'], barrage: ['fist'], fist: ['barrage', 'breaker'],
  dash: ['blink', 'kick'], blink: ['dash'], whirl: ['tornado', 'eruption'], tornado: ['whirl', 'eruption'],
  slam: ['eruption', 'fist'], eruption: ['slam', 'breaker'], breaker: ['fist', 'slam'], beam: ['shots', 'bolt'],
  bolt: ['beam', 'blink'], flame: ['eruption', 'slam'], kick: ['whirl', 'dash'], shots: ['beam'],
};

const ORDER: SkillSlot[] = ['U_neutral', 'I_neutral', 'W_U', 'S_U', 'W_I', 'S_I', 'O_ult'];

export function heroGlyphs(
  hero: CharacterId,
  skills: Record<SkillSlot, Pick<SkillSpec, 'type' | 'lightning'>>
): Record<SkillSlot, SkillGlyph> {
  const used = new Set<SkillGlyph>();
  const out = {} as Record<SkillSlot, SkillGlyph>;
  for (const slot of ORDER) {
    const first = skills[slot] ? skillGlyph(hero, skills[slot]) : 'fist';
    const pick = used.has(first) ? CLOSE[first].find((g) => !used.has(g)) ?? first : first;
    if (slot !== 'O_ult') used.add(pick);
    out[slot] = pick;
  }
  return out;
}

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

export function heroTint(id: CharacterId, formIndex: number, formId: string, subMode: Gear4SubMode): string {
  return hex(getFormSyncProfile(id, formIndex, formId, subMode).trailPrimaryHex);
}

const FIST = 'M20 27c0-3 5-3.400 5.400-.4l.3-4.600c.2-3.300 6-3.300 6.200 0l.2-1.200c.3-3.200 6.100-3 6.200.2l.2 1.600c.5-3 6-2.600 6 .6V38c0 7-4.600 12-12 12h-4c-6 0-9.500-3.600-9.500-9z';

function Art({ kind }: { kind: SkillGlyph }) {
  switch (kind) {
    case 'barrage':
      return (
        <>
          <path className="si-dim" d="M4 20h13M2 32h12M4 44h13" />
          <path className="si-soft" d={FIST} transform="translate(-9 -7) scale(.8)" opacity=".5" />
          <path className="si-soft" d={FIST} transform="translate(-6 18) scale(.8)" opacity=".5" />
          <path className="si-body" d={FIST} transform="translate(10 -1)" />
          <path className="si-ink" d="M36 27v7M42 26v8M48.200 26.500V34M31 37c5 1.500 9 1 11-1" />
        </>
      );
    case 'fist':
      return (
        <>
          <path className="si-soft" d="M32 2l5 14 13-8-5 14 16 1-13 9 13 9-16 1 5 14-13-8-5 14-5-14-13 8 5-14-16-1 13-9L3 23l16-1-5-14 13 8z" opacity=".55" />
          <path className="si-body" d={FIST} transform="translate(-4 -5) scale(1.120)" />
          <path className="si-ink" d="M25 24v9M32 23v10M39 24v9M19.500 37c6 2 11 1.200 13-1.200" />
        </>
      );
    case 'dash':
      return (
        <>
          <path className="si-dim" d="M4 24h14M2 33h18M6 42h12" />
          <path className="si-soft" d="M18 12l20 20-20 20h10l20-20-20-20z" opacity=".55" />
          <path className="si-body" d="M34 10l24 22-24 22 7-22z" />
        </>
      );
    case 'blink':
      return (
        <>
          <path className="si-soft" d="M14 10c3 10 3 34 0 44 9-9 9-35 0-44zM25 8c4 12 4 36 0 48 11-11 11-37 0-48z" opacity=".6" />
          <path className="si-body" d="M43 6c1.500 15 5 21 18 26-13 5-16.500 11-18 26-1.500-15-5-21-13-26 8-5 11.500-11 13-26z" />
          <circle className="si-core" cx="43.500" cy="32" r="4" />
        </>
      );
    case 'whirl':
      return (
        <>
          <path className="si-body" d="M32 6c15 0 26 11 26 25-5-11-14-17-26-17-9 0-15 4-18 9C15 13 22 6 32 6z" />
          <path className="si-body" d="M32 58C17 58 6 47 6 33c5 11 14 17 26 17 9 0 15-4 18-9-1 10-8 17-18 17z" />
          <path className="si-soft" d="M32 20c8 0 13 5 13 12-3-4-7-6-13-6s-9 2-11 5c1-7 5-11 11-11z" opacity=".75" />
          <circle className="si-core" cx="32" cy="34" r="4.500" />
        </>
      );
    case 'slam':
      return (
        <>
          <path className="si-dim" d="M16 6v14M48 6v14M10 14v8M54 14v8" />
          <path className="si-body" d="M24 4h16v20h11L32 45 13 24h11z" />
          <path className="si-soft" d="M4 52l12-5 6 4 10-6 10 6 6-4 12 5-10 7H14z" opacity=".85" />
        </>
      );
    case 'eruption':
      return (
        <>
          <path className="si-soft" d="M6 54l5-22 7 14 4-26 7 22L32 4l5 36 6-20 5 26 6-14 5 22z" opacity=".5" />
          <path className="si-body" d="M14 56l6-18 5 10 7-34 7 34 5-10 6 18z" />
          <path className="si-dim" d="M6 59h52" />
        </>
      );
    case 'breaker':
      return (
        <>
          <path className="si-body" d="M30 6L10 13v17c0 13 7 22 19 28l3-13-7-7 9-9-6-8z" />
          <path className="si-body" d="M36 7l18 6v17c0 13-7 22-18 27l3-12-6-7 9-10-7-8z" transform="translate(2 1) rotate(5 45 32)" />
          <path className="si-core" d="M33 4l-3 15 6 8-9 10 7 7-3 16 11-19-6-7 8-10-7-7z" />
        </>
      );
    case 'slash':
      return (
        <>
          <path className="si-soft" d="M4 46C14 26 32 12 56 8 38 18 24 32 16 54z" opacity=".5" />
          <path className="si-body" d="M8 57C16 32 34 14 60 6 45 20 34 36 24 58c-5 3-12 3-16-1z" />
          <path className="si-core" d="M16 54c7-17 18-30 34-41-12 12-21 25-28 41z" />
        </>
      );
    case 'slashes':
      return (
        <>
          <path className="si-body" d="M5 40C16 24 32 12 58 6 40 17 26 28 14 45z" />
          <path className="si-body" d="M10 57c12-20 28-32 50-40-16 12-29 24-40 41z" />
          <path className="si-soft" d="M8 12c18 8 34 24 46 44-17-15-32-26-50-35z" opacity=".7" />
        </>
      );
    case 'beam':
      return (
        <>
          <path className="si-soft" d="M14 32C26 20 42 10 62 6v52C42 54 26 44 14 32z" opacity=".5" />
          <path className="si-body" d="M4 32c8-9 20-9 28-11 10-2.500 20-4 30-4v30c-10 0-20-1.500-30-4-8-2-20-2-28-11z" />
          <path className="si-core" d="M14 32c8-4 16-4 24-5.500 8-1.500 16-2 24-2v15c-8 0-16-.5-24-2-8-1.500-16-1.500-24-5.500z" />
        </>
      );
    case 'bolt':
      return (
        <>
          <path className="si-soft" d="M14 6h14L18 26h9L9 52l5-20H6zM50 10h9l-7 15h7L45 46l4-15h-6z" opacity=".55" />
          <path className="si-body" d="M29 2h19L37 24h13L22 62l8-26H18z" />
        </>
      );
    case 'flame':
      return (
        <>
          <path className="si-body" d="M34 3c3 11 16 16 17 33 1 14-8 25-19 25S12 51 13 38c.700-8 6-12 8-19 4 3 5 7 5 11 6-6 9-15 8-27z" />
          <path className="si-core" d="M33 31c1 7 8 9 8 17 0 6-4 10-9 10s-9-4-9-10c0-5 4-7 5-11 2 2 3 4 3 6 2-3 3-7 2-12z" />
        </>
      );
    case 'kick':
      return (
        <>
          <path className="si-soft" d="M6 50C10 26 28 8 56 8 36 18 22 32 18 56z" opacity=".5" />
          <path className="si-body" d="M20 4h14l3 25 18 9c6 3 6 12-1 12H29c-5 0-8-2-9-7z" />
          <path className="si-ink" d="M22 40c9 3 21 4 35 4" />
        </>
      );
    case 'tornado':
      return (
        <>
          <path className="si-body" d="M6 10c14-6 40-6 52 0-3 5-14 8-27 8S9 15 6 10z" />
          <path className="si-body" d="M12 23c12 4 28 4 38-1-1 6-9 10-19 10s-17-3-19-9z" />
          <path className="si-body" d="M20 36c8 3 17 3 24-1-1 6-6 9-13 9-6 0-10-3-11-8z" />
          <path className="si-body" d="M27 48c4 2 9 1 12-2 0 7-5 12-13 14 3-4 3-8 1-12z" />
        </>
      );
    case 'shots':
      return (
        <>
          <path className="si-dim" d="M4 14h18M2 32h20M4 50h18" />
          <path className="si-body" d="M26 8h18c8 0 13 3 16 6-3 3-8 6-16 6H26zM30 26h18c8 0 11 3 14 6-3 3-6 6-14 6H30zM26 44h18c8 0 13 3 16 6-3 3-8 6-16 6H26z" />
        </>
      );
  }
}

/** The painted picture of a move (see `game/skillArt`), or `children` when there is none. */
export function SkillPicture({ art, lazy, children }: { art?: string; lazy?: boolean; children?: ReactNode }) {
  const [failed, setFailed] = useState<string>();
  if (!art || failed === art) return <>{children}</>;
  return (
    <img key={art} className="si-art" src={art} alt="" aria-hidden="true" draggable={false} loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setFailed(art)} />
  );
}

/** A framed picture of a move for lists and cards; `children` stand in where there is none. */
export function SkillTile({ art, size = 48, accent, children }: { art?: string; size?: number; accent?: string; children?: ReactNode }) {
  if (!art) return <>{children}</>;
  return (
    <span className="si-tile" style={{ width: size, height: size, borderColor: accent }}>
      <SkillPicture art={art} lazy>
        {children}
      </SkillPicture>
    </span>
  );
}

/** The picture of a move, or a sign in the colour of the hero's current form. */
export const SkillIcon = memo(function SkillIcon({ kind, tint, art }: { kind: SkillGlyph; tint: string; art?: string }) {
  return (
    <span className="si" style={{ ['--t' as string]: tint }} aria-hidden="true">
      <SkillPicture art={art}>
        <svg viewBox="0 0 64 64">
          <Art kind={kind} />
        </svg>
      </SkillPicture>
    </span>
  );
});
