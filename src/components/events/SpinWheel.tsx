import { Zap } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { FighterId } from '../../../shared/economyCatalog';
import type { SpinPrize, WheelSlice } from '../../../shared/heroSpin';
import { GoldBerryCoinIcon, SeaPrismDiamondIcon } from '../CurrencyVisuals';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import { ShellMark } from './seaUi';
import './spin-wheel.css';

/** Colours of a tier: light, body, deep. */
const TIER_HUE: Record<string, [string, string, string]> = {
  A: ['#cfe6ff', '#5aa9ff', '#143a78'],
  S: ['#eed9ff', '#b26bff', '#3d1470'],
  SS: ['#fff0b8', '#ffb92e', '#6a3300'],
  SSS: ['#ffd9dd', '#ff5d73', '#6b0d22'],
  'SSS+': ['#ffffff', '#3fe0ff', '#4b1a86'],
  KC: ['#d9fbff', '#38d6ff', '#0b3b74'],
};
const hueNames = (tier: string) => TIER_HUE[tier] ?? TIER_HUE.A;
export const hueOf = (tier: string) => {
  const [a, b, c] = hueNames(tier);
  return { '--h1': a, '--h2': b, '--h3': c } as CSSProperties;
};

/** Where the face is on a portrait cut to 3:4, and how wide the head is, in parts of the picture. */
const FACE: Partial<Record<FighterId, readonly [number, number, number]>> = {
  nami_storm: [0.53, 0.29, 0.22], usopp_snipe: [0.55, 0.23, 0.28], franky_cyborg: [0.48, 0.2, 0.28], robin_bloom: [0.42, 0.23, 0.22],
  brook_soul: [0.5, 0.33, 0.4], usopp_sogeking: [0.51, 0.42, 0.42], brook_pre_ts: [0.53, 0.34, 0.36], franky_pre_ts: [0.51, 0.27, 0.34],
  robin_pre_ts: [0.49, 0.27, 0.26], chopper_monster: [0.5, 0.45, 0.6], sanji_pre_ts: [0.5, 0.31, 0.46], zoro_pre_ts: [0.49, 0.2, 0.3],
  sanji: [0.49, 0.17, 0.26], boa_empress: [0.45, 0.21, 0.26], jinbe_tide: [0.5, 0.28, 0.3], zoro: [0.52, 0.18, 0.26],
  law_surgeon: [0.48, 0.23, 0.3], smoker_white: [0.5, 0.22, 0.29], marco_phoenix: [0.5, 0.2, 0.22], doflamingo_string: [0.49, 0.21, 0.22],
  kizaru_light: [0.49, 0.24, 0.23], akainu_magma: [0.53, 0.23, 0.25], aokiji_frost: [0.5, 0.2, 0.19], magellan_venom: [0.51, 0.33, 0.32],
  enel_god: [0.48, 0.28, 0.25], ace_flame: [0.59, 0.33, 0.32], fujitora_gravity: [0.49, 0.31, 0.31], katakuri_mochi: [0.42, 0.31, 0.42],
  kaido: [0.5, 0.34, 0.33], bigmom_soul: [0.5, 0.32, 0.36], luffy_post_ts: [0.57, 0.28, 0.32], sengoku_buddha: [0.53, 0.35, 0.29],
  blackbeard_dark: [0.53, 0.28, 0.28], lucci_cp0: [0.5, 0.28, 0.27], loki_elbaf: [0.53, 0.32, 0.33], shanks_crimson: [0.49, 0.27, 0.28],
  garp_fist: [0.49, 0.24, 0.28], whitebeard_quake: [0.5, 0.17, 0.2], roger_king: [0.48, 0.24, 0.28], rayleigh_dark: [0.5, 0.35, 0.36],
};

const num = (n: number) => n.toLocaleString('en-US');

/** Icon and amount of a prize that is not a hero. */
export function prizeIcon(p: SpinPrize): ReactNode {
  if (p.diamonds) return <SeaPrismDiamondIcon />;
  if (p.shells) return <ShellMark />;
  if (p.passXp) return <Zap className="hs-xp" />;
  return <GoldBerryCoinIcon />;
}

const TURN = 30;
const R = 402;
const R0 = 112;
const SIN = Math.sin(Math.PI / 12);
const COS = Math.cos(Math.PI / 12);
const WEDGE = `M ${-R0 * SIN} ${-R0 * COS} L ${-R * SIN} ${-R * COS} A ${R} ${R} 0 0 1 ${R * SIN} ${-R * COS} L ${R0 * SIN} ${-R0 * COS} A ${R0} ${R0} 0 0 0 ${-R0 * SIN} ${-R0 * COS} Z`;
const EDGE = `M ${-R0 * SIN} ${-R0 * COS} L ${-R * SIN} ${-R * COS}`;
const twelve = Array.from({ length: 12 }, (_, i) => i);

/** A slice's portrait: the head sits in the wide outer part, always about the same size. */
function Portrait({ heroId }: { heroId: FighterId }) {
  const [x, y, w] = FACE[heroId] ?? [0.5, 0.28, 0.28];
  const width = Math.min(520, Math.max(250, 124 / w));
  const height = (width * 4) / 3;
  return (
    <image
      href={getCharacterPortraitSrc(heroId)}
      x={-x * width}
      y={-318 - Math.min(y * height, 92)}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMin slice"
    />
  );
}

const prizeTint = (p: SpinPrize) => (p.diamonds ? 'gem' : p.shells ? 'shell' : p.passXp ? 'xp' : 'gold');

/**
 * A ship's helm as a wheel of fortune. It rolls to `roll.slice` and calls `onLand`; the angle it rests at is kept for
 * the next roll. A click on it while it rolls ends the roll.
 */
export function SpinWheel({ slices, roll, lit, onLand, onTick, hub }: {
  slices: readonly WheelSlice[];
  roll: { slice: number; ms: number } | null;
  lit: number | null;
  onLand: () => void;
  onTick: () => void;
  hub: ReactNode;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const disc = useRef<HTMLDivElement>(null);
  const hand = useRef<SVGSVGElement>(null);
  const angle = useRef(0);
  const running = useRef<Animation | null>(null);
  const calls = useRef({ onLand, onTick });
  useEffect(() => {
    calls.current = { onLand, onTick };
  });

  useLayoutEffect(() => {
    const el = disc.current;
    if (!roll || !el) return;
    const from = angle.current;
    // Anywhere on the slice but its last tenth: a stop on the line would leave the prize open to doubt.
    const rest = -roll.slice * TURN + (Math.random() - 0.5) * TURN * 0.8;
    const turns = Math.max(3, Math.round(roll.ms / 850));
    const to = from + turns * 360 + ((((rest - from) % 360) + 360) % 360);
    const at = (deg: number) => `rotate(${deg}deg)`;
    const anim = el.animate(
      [
        { transform: at(from), easing: 'cubic-bezier(.4, 0, .6, 1)' },
        { transform: at(from - 14), offset: 0.075, easing: 'cubic-bezier(.2, .62, .1, 1)' },
        { transform: at(to) },
      ],
      { duration: roll.ms, fill: 'forwards' },
    );
    running.current = anim;
    let raf = 0;
    let slice = -1;
    let ticked = 0;
    const listen = (now: number) => {
      const m = /matrix\(([^,]+), ([^,]+)/.exec(getComputedStyle(el).transform);
      const deg = m ? (Math.atan2(Number(m[2]), Number(m[1])) * 180) / Math.PI : 0;
      const over = Math.floor((((deg % 360) + 375) % 360) / TURN);
      if (over !== slice && now - ticked > 48) {
        if (slice >= 0) {
          calls.current.onTick();
          hand.current?.animate([{ transform: 'rotate(-17deg)' }, { transform: 'rotate(0deg)' }], { duration: 150, easing: 'ease-out' });
        }
        slice = over;
        ticked = now;
      }
      raf = requestAnimationFrame(listen);
    };
    raf = requestAnimationFrame(listen);
    anim.onfinish = () => {
      cancelAnimationFrame(raf);
      angle.current = to % 360;
      el.style.transform = at(angle.current);
      anim.cancel();
      running.current = null;
      calls.current.onLand();
    };
    return () => {
      cancelAnimationFrame(raf);
      anim.onfinish = null;
      anim.cancel();
      running.current = null;
    };
  }, [roll]);

  return (
    <div className="sw" data-rolling={Boolean(roll) || undefined} data-lit={lit !== null || undefined} onClick={() => running.current?.finish()}>
      <i className="sw-glow" />
      <div className="sw-disc" ref={disc}>
        <svg viewBox="-500 -500 1000 1000" aria-hidden="true">
          <defs>
            <clipPath id={`${id}w`}><path d={WEDGE} /></clipPath>
            <linearGradient id={`${id}wood`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#3b1c0a" /><stop offset=".38" stopColor="#b0672b" /><stop offset=".62" stopColor="#8a4a1b" /><stop offset="1" stopColor="#2c1406" />
            </linearGradient>
            <radialGradient id={`${id}rim`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="446">
              <stop offset=".9" stopColor="#2f1507" /><stop offset=".945" stopColor="#a35c26" /><stop offset=".965" stopColor="#8a481a" /><stop offset="1" stopColor="#2a1206" />
            </radialGradient>
            <radialGradient id={`${id}stud`} cx=".36" cy=".32" r=".75">
              <stop offset="0" stopColor="#fffbe2" /><stop offset=".42" stopColor="#ffcf57" /><stop offset="1" stopColor="#8a5406" />
            </radialGradient>
            <linearGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset=".52" stopColor="#000" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".72" />
            </linearGradient>
            {Object.keys(TIER_HUE).map((tier) => (
              <linearGradient key={tier} id={`${id}t${tier.replace('+', 'p')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={hueNames(tier)[1]} stopOpacity=".05" /><stop offset=".55" stopColor={hueNames(tier)[2]} stopOpacity=".25" /><stop offset="1" stopColor={hueNames(tier)[2]} />
              </linearGradient>
            ))}
            {([['gold', '#8a5a0c', '#2b1a05'], ['gem', '#0f86ad', '#08263f'], ['shell', '#9c3d74', '#2f1030'], ['xp', '#3f63c9', '#121d4c']] as const).map(([k, a, b]) => (
              <linearGradient key={k} id={`${id}p${k}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
            ))}
          </defs>
          {twelve.map((i) => (
            <g key={i} transform={`rotate(${i * TURN + 15})`}>
              <path d="M -9 -438 C -19 -452 -19 -472 -13 -484 A 13.4 13.4 0 0 1 13 -484 C 19 -472 19 -452 9 -438 Z" fill={`url(#${id}wood)`} stroke="#210e04" strokeWidth="3" />
              <rect x="-14" y="-449" width="28" height="9" rx="4" fill={`url(#${id}stud)`} />
            </g>
          ))}
          <circle r="446" fill={`url(#${id}rim)`} />
          <circle r="443" fill="none" stroke="#f0b93f" strokeWidth="5" />
          {slices.map((s, i) => (
            <g key={i} transform={`rotate(${i * TURN})`} className="sw-slice" data-lit={lit === i || undefined}>
              <g clipPath={`url(#${id}w)`}>
                {s.heroId ? (
                  <>
                    <Portrait heroId={s.heroId} />
                    <path d={WEDGE} fill={`url(#${id}t${(s.tier ?? 'A').replace('+', 'p')})`} />
                  </>
                ) : (
                  <>
                    <path d={WEDGE} fill={`url(#${id}p${prizeTint(s)})`} />
                    <path d={WEDGE} fill={`url(#${id}fade)`} />
                  </>
                )}
                {s.tier && <path d={WEDGE} fill="none" stroke={hueNames(s.tier)[1]} strokeWidth="17" />}
              </g>
              <path d={EDGE} stroke="#f3c04a" strokeWidth="5" />
            </g>
          ))}
          <circle r={R} fill="none" stroke="#ffd66e" strokeWidth="6" />
          {twelve.map((i) => <circle key={i} r="11" cy="-424" transform={`rotate(${i * TURN + 15})`} fill={`url(#${id}stud)`} stroke="#4a2503" strokeWidth="2.5" />)}
          {twelve.map((i) => <circle key={i} r="6" cy="-424" transform={`rotate(${i * TURN})`} fill={`url(#${id}stud)`} />)}
        </svg>
        {slices.map((s, i) => (
          <span key={i} className="sw-face" data-hero={Boolean(s.heroId) || undefined} style={{ '--i': i, ...(s.tier ? { '--n': s.tier.length, ...hueOf(s.tier) } : {}) } as CSSProperties}>
            {s.heroId ? <b>{s.tier}</b> : (
              <>
                <b>{s.passXp ? `${num(s.passXp)} XP` : num(s.gold ?? s.shells ?? s.diamonds ?? 0)}</b>
                {prizeIcon(s)}
              </>
            )}
          </span>
        ))}
      </div>
      <i className="sw-shine" />
      <svg className="sw-hand" ref={hand} viewBox="-50 -10 100 150" aria-hidden="true">
        <path d="M -34 6 Q 0 -14 34 6 L 26 46 Q 14 74 0 132 Q -14 74 -26 46 Z" fill={`url(#${id}stud)`} stroke="#5a3202" strokeWidth="4" strokeLinejoin="round" />
        <circle cy="34" r="17" fill="var(--h2)" stroke="#fff3c4" strokeWidth="4" />
        <circle cx="-5" cy="28" r="5" fill="#fff" opacity=".85" />
      </svg>
      <div className="sw-hub">{hub}</div>
    </div>
  );
}
