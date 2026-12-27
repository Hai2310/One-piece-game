import React from 'react';
import type { UltimateShape, UltimateTheme } from '../../shared/ultimateTargeting';
import { SkillCrestArtwork } from './GameItemArtwork';
import { SkillTile } from './SkillIcon';

interface UltimateSkillArtworkProps {
  portrait: string;
  /** Picture of the ultimate; without it the crest is shown. */
  art?: string;
  skillName: string;
  heroName: string;
  theme: UltimateTheme;
  shape: UltimateShape;
  range: number;
  accentHex: string;
  isEn: boolean;
}

const VFX_ARCHETYPE: Record<UltimateTheme, string> = {
  barrage: 'gatling',
  blade: 'dragon_slash',
  comet: 'conqueror',
  bolt: 'lightning',
  tide: 'tide_wave',
  bloom: 'bloom_flower',
  eruption: 'volcano',
  prison: 'birdcage',
  vortex: 'gamma_room',
  beam: 'beam',
  quake: 'quake',
  nova: 'nika',
};

const SHAPE_LABEL: Record<UltimateShape, [string, string]> = {
  circle: ['VÙNG TRÒN', 'CIRCLE'],
  line: ['ĐƯỜNG THẲNG', 'LINE'],
  cone: ['HÌNH QUẠT', 'CONE'],
  ring: ['VÀNH KHĂN', 'RING'],
};

export function UltimateSkillArtwork({
  portrait,
  art,
  skillName,
  heroName,
  theme,
  shape,
  range,
  accentHex,
  isEn,
}: UltimateSkillArtworkProps) {
  const [r, g, b] = [1, 3, 5].map((offset) =>
    Number.parseInt(accentHex.slice(offset, offset + 2), 16) || 0
  );
  const rgb = `${r}, ${g}, ${b}`;
  const shapeLabel = SHAPE_LABEL[shape][isEn ? 1 : 0];

  return (
    <figure
      role="img"
      aria-label={`${heroName} · ${skillName} · ${shapeLabel} · ${range} m`}
      className="relative isolate min-h-[116px] overflow-hidden rounded-lg border border-white/15 bg-[#080d19] sm:min-h-[132px]"
      style={{ boxShadow: `inset 0 0 28px rgba(${rgb}, 0.16)` }}
    >
      <img
        src={art ?? portrait}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="absolute inset-0 h-full w-full scale-110 object-cover object-[50%_22%] opacity-35 blur-[2px]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#07101c]/95 via-[#10172b]/65 to-[#050812]/45" />
      <div
        className="absolute inset-y-0 right-0 w-2/3 opacity-35"
        style={{ background: `radial-gradient(ellipse at 70% 48%, rgba(${rgb}, 0.8), transparent 70%)` }}
      />
      <div className="absolute inset-0 overflow-hidden opacity-70" aria-hidden="true">
        <span className="absolute -right-8 top-1/2 h-px w-3/4 rotate-[-18deg] bg-gradient-to-r from-transparent via-white/75 to-transparent" />
        <span className="absolute right-5 top-3 h-20 w-20 rounded-full border border-white/20" />
        <span className="absolute right-9 top-7 h-12 w-12 rounded-full border border-white/15" />
      </div>

      <div className="relative z-10 flex h-full min-h-[116px] items-center gap-3 px-3 py-2 sm:min-h-[132px] sm:px-4">
        <div className="min-w-0 flex-1 self-stretch flex flex-col justify-between py-1">
          <span
            className="w-fit rounded border px-1.5 py-0.5 text-[9px] font-black tracking-[0.16em]"
            style={{ borderColor: `rgba(${rgb}, 0.55)`, color: accentHex, backgroundColor: `rgba(${rgb}, 0.12)` }}
          >
            {isEn ? 'ULTIMATE ART · R' : 'ẢNH CHIÊU CUỐI · R'}
          </span>
          <div className="min-w-0">
            <figcaption className="line-clamp-2 text-xs font-black leading-snug text-white sm:text-sm">
              {skillName}
            </figcaption>
            <div className="mt-1 text-[9px] font-bold tracking-wide text-cyan-100/85">
              {shapeLabel} · {range} m
            </div>
          </div>
        </div>
        <SkillTile art={art} size={112} accent={accentHex}>
          <SkillCrestArtwork
            category="ULTIMATE"
            vfxArchetype={VFX_ARCHETYPE[theme]}
            rarity="LEGENDARY"
            accentHex={accentHex}
            secondaryHex="#fff5c2"
            size={92}
            className="relative z-10 drop-shadow-[0_0_18px_rgba(255,255,255,0.22)] sm:!h-[108px] sm:!w-[108px]"
          />
        </SkillTile>
      </div>
    </figure>
  );
}
