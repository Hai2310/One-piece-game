import { useEffect, useState, type CSSProperties } from 'react';
import {
  getHeroMasteryState, getMasteryName, HERO_MASTERY_TIERS, MASTERY_LOSS_POINTS, MASTERY_MVP_POINTS, MASTERY_STEPS_PER_TIER,
  MASTERY_STEP_LABELS, MASTERY_WIN_POINTS, type HeroMasteryRecord,
} from '../../../shared/heroMastery';
import './mastery-badge.css';

/** Renders of scripts/build_mastery_crests.py, one for every step: tier x 6 + step. */
export const masteryCrestSrc = (look: number) => `/assets/mastery/look-${String(look).padStart(2, '0')}.webp`;

const num = (n: number) => n.toLocaleString('en-US');

/** Crest of a hero's mastery. It gains a light with every step and a new shape with every tier; the last tier counts stars. */
export function MasteryBadge({ points, px = 48, isEn = false, className = '' }: {
  points: number;
  px?: number;
  isEn?: boolean;
  className?: string;
}) {
  const m = getHeroMasteryState(points);
  const src = masteryCrestSrc(m.look);
  const name = getMasteryName(m, isEn ? 'en' : 'vi');
  return (
    <span className={`mb ${className}`} data-tier={m.tier} style={{ '--mb': m.accentHex, width: px, height: px, fontSize: px } as CSSProperties}
      role="img" aria-label={isEn ? `Mastery: ${name}` : `Thông thạo: ${name}`} title={isEn ? `Mastery · ${name}` : `Thông thạo · ${name}`}>
      <img src={src} alt="" width={px} height={px} decoding="async" draggable={false} />
      {px >= 60 && m.tier >= 3 && <i className="mb-shine" style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }} />}
      {m.stars > 0 && px >= 44 && <b className="mb-stars">{m.stars}★</b>}
    </span>
  );
}

/** Name of the step in the colour of its tier: "THUYỀN TRƯỞNG III". */
export function MasteryName({ points, isEn }: { points: number; isEn: boolean }) {
  const m = getHeroMasteryState(points);
  return <b className="mb-name" style={{ '--mb': m.accentHex } as CSSProperties}>{getMasteryName(m, isEn ? 'en' : 'vi')}</b>;
}

/** Way to the next step. `from` lets the bar start where it stood before the match. */
function StepBar({ points, from }: { points: number; from?: number }) {
  const m = getHeroMasteryState(points);
  const start = from === undefined ? m.progressPct : getHeroMasteryState(from).level === m.level ? getHeroMasteryState(from).progressPct : 0;
  const [pct, setPct] = useState(start);
  useEffect(() => {
    const t = window.setTimeout(() => setPct(m.progressPct), from === undefined ? 0 : 450);
    return () => window.clearTimeout(t);
  }, [m.progressPct, from]);
  return (
    <i className="mp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.progressPct}>
      <em style={{ transform: `scaleX(${pct / 100})` }} />
    </i>
  );
}

/** Crest, name and the way to the next step of one hero, over the road through all ten tiers. */
export function MasteryProgress({ record, isEn }: { record?: Pick<HeroMasteryRecord, 'points' | 'matches' | 'wins'>; isEn: boolean }) {
  const m = getHeroMasteryState(record?.points);
  const matches = record?.matches ?? 0;
  const lang = isEn ? 'en' : 'vi';
  const next = getMasteryName(getHeroMasteryState(m.nextPoints), lang);
  return (
    <div className="mp" style={{ '--mb': m.accentHex } as CSSProperties} data-testid="hero-mastery">
      <MasteryBadge points={m.points} px={88} isEn={isEn} />
      <div>
        <p><span>{isEn ? 'Mastery' : 'Thông thạo'}</span><span>{matches ? (isEn ? `${matches} matches · ${Math.round((100 * (record?.wins ?? 0)) / matches)}% won` : `${matches} trận · thắng ${Math.round((100 * (record?.wins ?? 0)) / matches)}%`) : isEn ? 'Not played yet' : 'Chưa chơi'}</span></p>
        <MasteryName points={m.points} isEn={isEn} />
        <StepBar points={m.points} />
        <p><span>{num(m.points)} / {num(m.nextPoints)}</span><span>{isEn ? `Next: ${next}` : `Kế tiếp: ${next}`}</span></p>
      </div>
      <ol className="mp-road" aria-label={isEn ? 'All mastery tiers' : 'Các bậc thông thạo'}>
        {HERO_MASTERY_TIERS.map((t) => {
          const reached = m.tier >= t.tier;
          const look = t.tier * MASTERY_STEPS_PER_TIER + (t.tier === m.tier ? m.step : MASTERY_STEPS_PER_TIER - 1);
          const label = `${isEn ? t.nameEn : t.nameVi} · ${num(t.minPoints)}${isEn ? ' points' : ' điểm'}`;
          return (
            <li key={t.tier} data-reached={reached || undefined} data-now={t.tier === m.tier || undefined} title={label}>
              <img src={masteryCrestSrc(look)} alt={label} width={30} height={30} loading="lazy" decoding="async" draggable={false} />
            </li>
          );
        })}
      </ol>
      <small>{isEn
        ? `Play online with this hero: win +${MASTERY_WIN_POINTS}, loss +${MASTERY_LOSS_POINTS}, MVP +${MASTERY_MVP_POINTS}; half against bots.`
        : `Đấu online bằng tướng này: thắng +${MASTERY_WIN_POINTS}, thua +${MASTERY_LOSS_POINTS}, MVP +${MASTERY_MVP_POINTS}; đấu với bot được nửa điểm.`}</small>
    </div>
  );
}

/** What a match added to the mastery of the hero that was played. */
export function MasteryResultCard({ points, gain, heroName, isEn }: { points: number; gain: number; heroName: string; isEn: boolean }) {
  const now = getHeroMasteryState(points);
  const before = getHeroMasteryState(points - gain);
  const lang = isEn ? 'en' : 'vi';
  const up = now.level > before.level;
  return (
    <div className="mp mp-result" data-up={up || undefined} data-new={now.tier > before.tier || undefined} style={{ '--mb': now.accentHex } as CSSProperties} data-testid="mastery-result" data-look={now.look}>
      <MasteryBadge points={points} px={92} isEn={isEn} />
      <div>
        <p><span>{isEn ? 'Mastery' : 'Thông thạo'} · {heroName}</span><strong>+{num(gain)}</strong></p>
        <MasteryName points={points} isEn={isEn} />
        <StepBar points={points} from={points - gain} />
        <p>
          <span>{num(points)} / {num(now.nextPoints)}</span>
          <span>{isEn ? `${num(now.nextPoints - points)} to ${getMasteryName(getHeroMasteryState(now.nextPoints), lang)}` : `Còn ${num(now.nextPoints - points)} điểm tới ${getMasteryName(getHeroMasteryState(now.nextPoints), lang)}`}</span>
        </p>
      </div>
      {up && (
        <div className="mp-up">
          {now.tier > before.tier
            ? isEn ? `New tier: ${now.nameEn}!` : `Lên bậc mới: ${now.nameVi}!`
            : `${isEn ? 'Step up' : 'Lên nấc'}: ${getMasteryName(before, lang)} → ${now.stepLabel ? MASTERY_STEP_LABELS[now.step] : `${now.stars}★`}`}
        </div>
      )}
    </div>
  );
}
