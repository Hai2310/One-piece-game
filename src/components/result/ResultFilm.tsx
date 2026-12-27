import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Coins, Flame, Shield, type LucideIcon } from 'lucide-react';
import { BRAVERY_SHIELD_COST, RP_PER_SHARD, STARS_PER_DIVISION, getRankFromRp, getRankName } from '../../../shared/rankedLadder';
import { splitBotName } from '../../../shared/botChat';
import type { JudgedLine } from '../../../shared/matchReport';
import { getLocalizedFighterName, getShortFighterName } from '../../i18n/catalogLocalization';
import { getCharacterSpec } from '../../game/specsLoader';
import type { CharacterId } from '../../game/types';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import { RankName, RankStar, rankBadgeSrc, styleOfLook } from '../RankEmblem';
import { BEAT_MS, ENTER_MS, rankBeats } from './rankBeats';
import './result-film.css';

type T = (vi: string, en: string) => string;
export type ResultCue = 'star' | 'star-out' | 'rank-up' | 'rank-down' | 'reveal';

const portraitOf = (fighterId: CharacterId, formIndex = 0) =>
  getCharacterPortraitSrc(fighterId, false, formIndex ? getCharacterSpec(fighterId)?.forms[formIndex]?.id : undefined);

/** The first moment: the team stands across the screen and the title strikes in front of it. */
export function IntroScene({ line, meUid, won }: { line: { uid: string; fighterId: CharacterId; formIndex?: number; out?: boolean }[]; meUid?: string; won: boolean }) {
  return (
    <div className="ri" data-won={won || undefined} aria-hidden="true">
      <div className="ri-team">
        {line.map((l, i) => (
          <span key={l.uid} className="ri-panel" data-me={(line.length > 2 && l.uid === meUid) || undefined} data-out={l.out || undefined} style={{ '--i': i } as CSSProperties}>
            <img src={portraitOf(l.fighterId, l.formIndex)} alt="" />
          </span>
        ))}
      </div>
      {!won && <i className="ri-rain" />}
      <i className="ri-shade" />
      <i className="ri-band" />
      <i className="ri-flash" />
      <i className="ri-ring" />
      <i className="ri-ring" />
      {won
        ? Array.from({ length: 26 }, (_, i) => <i key={i} className="ri-bit" style={{ '--a1': `${i * 13.8 + (i % 3) * 4}deg`, '--l': `${38 + (i % 5) * 11}vh`, '--w': `${(i % 4) * 30}ms` } as CSSProperties} />)
        : (
          <svg className="ri-crack" viewBox="0 0 160 90" preserveAspectRatio="none">
            {['M80 50 L66 41 L58 46 L41 29 L33 33 L16 12 L8 14', 'M80 50 L93 39 L104 43 L117 25 L131 29 L146 9', 'M80 50 L70 61 L56 63 L48 74 L30 77 L22 90', 'M80 50 L94 60 L103 58 L118 73 L134 72 L144 86', 'M66 41 L60 22 L64 10', 'M104 43 L122 48 L139 45 L160 52'].map((d, i) => (
              <path key={d} d={d} pathLength={1} style={{ '--i': i } as CSSProperties} />
            ))}
          </svg>
        )}
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Where the six stars stand: an arc over the emblem. */
const arc = (i: number) => {
  const a = ((i - (STARS_PER_DIVISION - 1) / 2) * 24 * Math.PI) / 180;
  return { '--x': Math.sin(a).toFixed(3), '--y': (-Math.cos(a)).toFixed(3), '--turn': `${((i - 2.5) * 11).toFixed(1)}deg`, '--i': i } as CSSProperties;
};

/** The rank after a ranked match: the star flies in or breaks off, the emblem climbs or falls. */
export function RankScene({ newRp, delta, didWin, t, lang, onCue }: {
  newRp: number; delta: number; didWin: boolean; t: T; lang: 'vi' | 'en'; onCue?: (cue: ResultCue) => void;
}) {
  const before = useMemo(() => getRankFromRp(newRp - delta), [newRp, delta]);
  const now = useMemo(() => getRankFromRp(newRp), [newRp]);
  const beats = useMemo(() => rankBeats(before, now), [before, now]);
  /** -1: the old rank stands there; beats.length: all done. */
  const [step, setStep] = useState(-1);
  const [namePx] = useState(() => Math.round(Math.min(60, Math.max(28, window.innerHeight * 0.061))));
  const cue = useRef(onCue);
  cue.current = onCue;

  useEffect(() => {
    let at = ENTER_MS;
    const timers = beats.map((b, i) => {
      const timer = window.setTimeout(() => {
        setStep(i);
        cue.current?.(b.kind === 'star+' ? 'star' : b.kind === 'star-' ? 'star-out' : b.kind === 'rank+' ? 'rank-up' : 'rank-down');
      }, at);
      at += BEAT_MS[b.kind];
      return timer;
    });
    timers.push(window.setTimeout(() => setStep(beats.length), at));
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [beats]);

  const beat = step >= 0 && step < beats.length ? beats[step] : undefined;
  const done = step >= beats.length;
  // what stands on screen while a beat plays: the state it starts from, except for a new rank, which is already there
  const shown = done ? now : beat ? beat.rank : before;
  const lit = done
    ? now.stars
    : beat?.kind === 'star+' ? shown.stars
      : beat?.kind === 'star-' ? shown.stars
        : beat?.kind === 'rank-' ? STARS_PER_DIVISION
          : beat?.kind === 'rank+' ? 0 : before.stars;
  const old = beat && (beat.kind === 'rank+' || beat.kind === 'rank-') ? (beats[step - 1]?.rank ?? before) : undefined;
  const passed = beats.slice(0, step + 1);
  const tellRank = passed.some((b) => b.kind === 'rank+' || b.kind === 'rank-');
  const tellStars = done || passed.some((b) => b.kind === 'star+' || b.kind === 'star-');
  const look = shown.look;
  const style = styleOfLook(look);
  const stars = now.totalStars - before.totalStars;
  const shards = Math.floor(now.rp / RP_PER_SHARD) - Math.floor(before.rp / RP_PER_SHARD);
  const shieldSaved = !didWin && before.shieldReady && delta === -BRAVERY_SHIELD_COST;
  const climbed = now.look - before.look;
  const parts = done ? now.starShards : step < 0 ? before.starShards : stars > 0 ? now.shardsPerStar : stars < 0 ? 0 : before.starShards;

  return (
    <section
      className="rf"
      data-testid="result-rank-scene"
      data-beat={beat?.kind}
      data-done={done || undefined}
      data-won={didWin || undefined}
      style={{ '--aura': style.aura, '--edge': style.auraEdge, '--spark': style.spark, '--spark2': style.spark2 } as CSSProperties}
    >
      <div className="rf-stage">
        <i className="rf-rays" />
        <i className="rf-disc" />
        <i className="rf-floor" />
        {beat && <i key={`flash${step}`} className="rf-flash" />}
        {old && <img key={`old${step}`} className="rf-emblem rf-old" src={rankBadgeSrc(old.look)} alt="" />}
        <img key={`look${look}`} className="rf-emblem" data-in={look > before.look ? 'up' : look < before.look ? 'down' : undefined} src={rankBadgeSrc(look)} alt={getRankName(shown, lang)} />

        {shown.isMax ? (
          <span className="rf-legend"><RankStar filled px={44} animated={false} /><b>{done ? now.stars : shown.stars}</b></span>
        ) : (
          Array.from({ length: STARS_PER_DIVISION }, (_, i) => (
            <span key={i} className="rf-slot" data-lit={i < lit || undefined} style={arc(i)}>
              <RankStar filled={i < lit} px={46} animated={false} />
            </span>
          ))
        )}

        {beat?.kind === 'rank+' && Array.from({ length: STARS_PER_DIVISION }, (_, i) => (
          <span key={`in${step}-${i}`} className="rf-gather" style={arc(i)}><RankStar filled px={46} animated={false} /></span>
        ))}
        {beat?.kind === 'star+' && (
          <span key={`fly${step}`} className="rf-fly" style={shown.isMax ? ({ '--x': 0, '--y': -1 } as CSSProperties) : arc(beat.slot)}>
            <span className="rf-fly-star"><RankStar filled px={46} animated={false} /></span>
            <i className="rf-ring" />
            {Array.from({ length: 12 }, (_, i) => <i key={i} className="rf-spark" style={{ '--a1': `${i * 30 + 9}deg`, '--l': `${54 + (i % 3) * 22}px` } as CSSProperties} />)}
          </span>
        )}
        {beat?.kind === 'star-' && (
          <span key={`fall${step}`} className="rf-fall" style={shown.isMax ? ({ '--x': 0, '--y': -1 } as CSSProperties) : arc(beat.slot)}>
            <span className="rf-half"><RankStar filled px={46} animated={false} /></span>
            <span className="rf-half rf-half-b"><RankStar filled px={46} animated={false} /></span>
          </span>
        )}
        {shieldSaved && <span className="rf-shield"><Shield aria-hidden /></span>}
      </div>

      <div className="rf-name"><RankName key={look} rp={shown.rp} isEn={lang === 'en'} px={namePx} sub="title" /></div>

      <div className="rf-shards" role="img" aria-label={`${parts}/${now.shardsPerStar}`}>
        {Array.from({ length: now.shardsPerStar }, (_, i) => <i key={i} data-on={i < parts || undefined} style={{ '--i': i } as CSSProperties} />)}
      </div>

      <p className="rf-word" data-testid="result-rank-word">
        {tellRank && climbed > 0 && <b data-tone="up">{t('Thăng hạng', 'Rank up')}</b>}
        {tellRank && climbed < 0 && <b data-tone="down">{t('Xuống hạng', 'Rank down')}</b>}
        {tellStars && stars !== 0 && <span data-tone={stars > 0 ? 'up' : 'down'}>{signed(stars)} {t('sao', Math.abs(stars) === 1 ? 'star' : 'stars')}</span>}
        {done && stars === 0 && shards !== 0 && <span data-tone={shards > 0 ? 'up' : 'down'}>{signed(shards)} {t('Ấn', Math.abs(shards) === 1 ? 'shard' : 'shards')}</span>}
        {done && shieldSaved && <span data-tone="shield">{t('Khiên Bản Lĩnh giữ lại sao', 'The bravery shield kept your stars')}</span>}
        {done && now.shieldReady && !shieldSaved && <small>{t('Khiên Bản Lĩnh đã sẵn sàng cho trận sau', 'Your bravery shield is ready for the next match')}</small>}
      </p>
    </section>
  );
}

/** A number that runs up once. */
function Count({ to, ms = 1100, delay = 0, digits = 0 }: { to: number; ms?: number; delay?: number; digits?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const from = performance.now() + delay;
    const run = (at: number) => {
      const p = Math.min(1, Math.max(0, (at - from) / ms));
      setN(to * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return <>{digits ? n.toFixed(digits) : Math.round(n).toLocaleString('en-US')}</>;
}

function Champion({ line, won, own, me, t, lang }: { line: JudgedLine; won: boolean; own: boolean; me: boolean; t: T; lang: 'vi' | 'en' }) {
  const who = splitBotName(line.name);
  const stats: [LucideIcon, string, number][] = [
    [Flame, t('Sát thương', 'Damage'), line.damage],
    [Shield, t('Chống chịu', 'Damage taken'), line.taken ?? 0],
    [Coins, t('Vàng', 'Gold'), line.gold ?? 0],
  ];
  return (
    <article className="mv-side" data-won={won || undefined} data-own={own || undefined} data-testid={own ? 'result-mvp-own' : 'result-mvp-foe'}>
      <div className="mv-art"><img src={portraitOf(line.fighterId, line.formIndex)} alt={getLocalizedFighterName(line.fighterId, lang)} /></div>
      <i className="mv-lines" />
      <span className="mv-word" aria-hidden="true">MVP</span>
      <div className="mv-text">
        <small className="mv-team">{won ? t('MVP đội thắng', 'MVP of the winners') : t('MVP đội thua', 'MVP of the losers')}</small>
        <h2>{who.name}</h2>
        <p>{(who.bot || line.isBot) && <span className="tc-bot">BOT</span>}{getShortFighterName(line.fighterId, lang)}{me && <u>{t('Là bạn', 'That is you')}</u>}</p>
        {line.kills !== undefined && (
          <div className="mv-kda">
            <b><Count to={line.kills} ms={700} delay={500} /></b><s>/</s><b data-k="d"><Count to={line.deaths ?? 0} ms={700} delay={500} /></b><s>/</s><b><Count to={line.assists ?? 0} ms={700} delay={500} /></b>
            <em>{t('Hạ gục / Chết / Hỗ trợ', 'Kills / Deaths / Assists')}</em>
          </div>
        )}
        <ul>
          {stats.filter(([, , v]) => v > 0).map(([Icon, label, v], i) => (
            <li key={label}><Icon aria-hidden /><b><Count to={v} delay={620 + i * 120} /></b><small>{label}</small></li>
          ))}
        </ul>
      </div>
      <span className="mv-mark"><b><Count to={line.rating} digits={1} ms={900} delay={420} /></b><small>{t('điểm', 'rating')}</small></span>
    </article>
  );
}

/** The best of both teams, one from each side of the screen: the own team stands on the left. */
export function MvpScene({ own, foe, ownWon, meUid, t, lang, onCue }: {
  own?: JudgedLine; foe?: JudgedLine; ownWon: boolean; meUid?: string; t: T; lang: 'vi' | 'en'; onCue?: (cue: ResultCue) => void;
}) {
  const cue = useRef(onCue);
  cue.current = onCue;
  useEffect(() => cue.current?.('reveal'), []);
  return (
    <section className="mv" data-testid="result-mvp-scene" data-both={(own && foe && true) || undefined}>
      {own && <Champion line={own} won={ownWon} own me={own.uid === meUid} t={t} lang={lang} />}
      {foe && <Champion line={foe} won={!ownWon} own={false} me={foe.uid === meUid} t={t} lang={lang} />}
      <i className="mv-slash" />
    </section>
  );
}
