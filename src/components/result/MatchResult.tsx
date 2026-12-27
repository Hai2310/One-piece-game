import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  BarChart3, Castle, Coins, Crown, Flame, Gift, HeartHandshake, Home, Medal, RotateCcw, Share2, Shield, Skull,
  SkipForward, Sparkles, Swords, Target, Trophy, Zap, type LucideIcon,
} from 'lucide-react';
import type { MatchSettlementPayload } from '../../../shared/protocol';
import { MOBA_MAP_THEMES, formatBountyCompact } from '../../../shared/combatConstants';
import { splitBotName } from '../../../shared/botChat';
import { judgeMatch, riftLine, type JudgedLine, type MatchHonour, type MatchLine, type MatchReport } from '../../../shared/matchReport';
import { getCharacterSpec } from '../../game/specsLoader';
import type { CharacterId, HudSnapshot } from '../../game/types';
import { useI18n } from '../../i18n';
import { getCallName, getLocalizedFighterName, getLocalizedModeLabel, getShortFighterName } from '../../i18n/catalogLocalization';
import { CharacterPortrait, getCharacterPortraitSrc } from '../FighterEmblem';
import { MobaItemArtSvg } from '../MobaItemArtwork';
import { MasteryResultCard } from '../heroes/MasteryBadge';
import { RankResultCard } from '../RankResultCard';
import { PlayerTag } from '../TeamChat';
import { ShellMark } from '../events/seaUi';
import { rankSceneMs } from './rankBeats';
import { IntroScene, MvpScene, RankScene, type ResultCue } from './ResultFilm';
import { SeaGains } from './SeaGains';
import './match-result.css';

type Tab = 'board' | 'compare' | 'rewards';
type T = (vi: string, en: string) => string;

const HONOURS: Record<MatchHonour, { Icon: LucideIcon; vi: string; en: string; hue: string }> = {
  mvp: { Icon: Crown, vi: 'MVP của trận', en: 'Match MVP', hue: '#ffd35c' },
  svp: { Icon: Medal, vi: 'Hay nhất đội thua', en: 'Best of the losing team', hue: '#b9d3ff' },
  kills: { Icon: Skull, vi: 'Hạ gục nhiều nhất', en: 'Most kills', hue: '#ff7a6b' },
  damage: { Icon: Flame, vi: 'Sát thương cao nhất', en: 'Most damage', hue: '#ff9d4d' },
  tank: { Icon: Shield, vi: 'Đỡ đòn nhiều nhất', en: 'Took the most damage', hue: '#6fb6ff' },
  assist: { Icon: HeartHandshake, vi: 'Hỗ trợ nhiều nhất', en: 'Most assists', hue: '#7ff0c0' },
  tower: { Icon: Castle, vi: 'Phá trụ mạnh nhất', en: 'Most tower damage', hue: '#c79bff' },
  gold: { Icon: Coins, vi: 'Kiếm vàng nhiều nhất', en: 'Most gold', hue: '#ffe07a' },
  deathless: { Icon: Sparkles, vi: 'Không gục lần nào', en: 'Never fell', hue: '#8ff3ff' },
};

const METRICS: { id: string; Icon: LucideIcon; vi: string; en: string; pick: (l: MatchLine) => number | undefined }[] = [
  { id: 'damage', Icon: Flame, vi: 'Sát thương', en: 'Damage', pick: (l) => l.damage },
  { id: 'taken', Icon: Shield, vi: 'Chống chịu', en: 'Damage taken', pick: (l) => l.taken },
  { id: 'tower', Icon: Castle, vi: 'Phá trụ', en: 'Tower damage', pick: (l) => l.tower },
  { id: 'gold', Icon: Coins, vi: 'Vàng kiếm được', en: 'Gold earned', pick: (l) => l.gold },
  { id: 'kills', Icon: Skull, vi: 'Hạ gục', en: 'Kills', pick: (l) => l.kills },
  { id: 'assists', Icon: HeartHandshake, vi: 'Hỗ trợ', en: 'Assists', pick: (l) => l.assists },
  { id: 'combo', Icon: Zap, vi: 'Combo dài nhất', en: 'Longest combo', pick: (l) => l.combo },
];

const short = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(1)}k` : Math.round(n).toLocaleString('en-US'));
const clock = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

const formIdOf = (id: CharacterId, formIndex = 0) => (formIndex > 0 ? getCharacterSpec(id)?.forms[formIndex]?.id : undefined);

/** What can be told without the server: the 5v5 board on screen, a raid's damage list, or the two duellists. */
function reportFromHud(hud: HudSnapshot, selfName: string, foeName: string): MatchReport {
  const winner: 1 | 2 = hud.winnerSlot === 2 ? 2 : 1;
  const rift = hud.mobaRift;
  if (rift?.heroes.length) {
    const won = winner === 1;
    return {
      winner: won ? rift.localTeam : rift.localTeam === 1 ? 2 : 1,
      seconds: rift.elapsedSec,
      lines: rift.heroes.map((h) => riftLine(h)),
    };
  }
  const board = hud.bossRaidHud?.dpsBoard ?? [];
  if (board.length > 1) {
    return {
      winner,
      lines: board.map((d, i) => ({ uid: d.uid, name: d.username, team: 1 as const, slot: i + 1, fighterId: hud.p1.characterId, damage: Math.round(d.damage) })),
    };
  }
  const side = (f: HudSnapshot['p1'], other: HudSnapshot['p1'], team: 1 | 2, name: string): MatchLine => ({
    uid: `p${team}`,
    name,
    team,
    slot: team,
    fighterId: f.characterId,
    formIndex: f.formIndex,
    damage: Math.round(f.totalDamageDealt),
    taken: Math.round(other.totalDamageDealt),
    combo: f.maxCombo,
  });
  return { winner, lines: [side(hud.p1, hud.p2, 1, selfName), side(hud.p2, hud.p1, 2, foeName)] };
}

/** Winged compass: opens its blades for the winners, hangs cracked for the losers. Drawn for this game. */
function Crest({ won }: { won: boolean }) {
  const blades = [-20, -7, 6, 20, 35];
  const wing = (side: 1 | -1) =>
    blades.map((angle, i) => {
      const len = won ? 176 - i * 24 : i === 1 ? 74 : 150 - i * 20;
      return (
        <g key={`${side}${i}`} transform={`translate(230 74) scale(${side} 1)`}>
          <path
            className="mr-blade"
            style={{ '--a': `${won ? angle : angle + 24}deg`, '--d': `${i * 70}ms` } as CSSProperties}
            d={!won && i === 1 ? `M34 -8 L${len} -5 L${len - 12} 0 L${len - 3} 5 L34 8 Z` : `M34 -9 L${len - 18} -5 L${len} 0 L${len - 26} 7 L34 9 Z`}
          />
        </g>
      );
    });
  const star = Array.from({ length: 16 }, (_, i) => {
    const r = i % 4 === 0 ? 33 : i % 2 === 0 ? 20 : 8;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    return `${(230 + Math.cos(a) * r).toFixed(1)},${(74 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  return (
    <svg className="mr-crest" viewBox="0 0 460 150" aria-hidden="true">
      <defs>
        <linearGradient id="mr-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={won ? '#fff6cf' : '#dbe7f5'} />
          <stop offset=".45" stopColor={won ? '#ffc93d' : '#7f95b3'} />
          <stop offset="1" stopColor={won ? '#a4570b' : '#2c3b54'} />
        </linearGradient>
      </defs>
      {wing(1)}
      {wing(-1)}
      <circle className="mr-ring" cx="230" cy="74" r="42" />
      <circle className="mr-ring mr-ring-in" cx="230" cy="74" r="35" />
      <polygon className="mr-star" points={star} />
      {!won && <path className="mr-crack" d="M212 32 L226 56 L216 70 L236 86 L228 102 L244 118" />}
    </svg>
  );
}

/** Gold flakes that rise for the winners, ash that sinks for the losers. */
function Motes({ won }: { won: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = performance.now();
    const fit = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
    };
    fit();
    window.addEventListener('resize', fit);
    const colours = won ? ['#fff3c4', '#ffd35c', '#ff9d2e', '#ffffff'] : ['#93a7c4', '#5d708f', '#c65b50', '#3f4f69'];
    const motes = Array.from({ length: won ? 90 : 60 }, (_, i) => ({
      x: Math.random(), y: Math.random(), size: won ? 2 + Math.random() * 5 : 1.5 + Math.random() * 3.5,
      speed: 0.03 + Math.random() * 0.09, sway: Math.random() * 6.3, spin: Math.random() * 6.3, colour: colours[i % colours.length],
    }));
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, canvas.width, canvas.height);
      for (const m of motes) {
        m.y += (won ? -m.speed : m.speed * 0.6) * dt;
        m.sway += dt * 1.4;
        m.spin += dt * (won ? 3 : 0.8);
        if (m.y < -0.03) m.y = 1.03;
        if (m.y > 1.03) m.y = -0.03;
        g.save();
        g.translate((m.x + Math.sin(m.sway) * 0.012) * canvas.width, m.y * canvas.height);
        g.rotate(m.spin);
        g.globalAlpha = won ? 0.85 : 0.5;
        g.fillStyle = m.colour;
        g.fillRect(-m.size / 2, (-m.size / 2) * Math.abs(Math.cos(m.spin)), m.size, m.size * Math.abs(Math.cos(m.spin)) + 0.6);
        g.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
    };
  }, [won]);
  return <canvas ref={ref} className="mr-motes" aria-hidden="true" />;
}

function Honours({ line, t, max = 3 }: { line: JudgedLine; t: T; max?: number }) {
  return (
    <>
      {line.honours.filter((h) => h !== 'mvp' && h !== 'svp').slice(0, max).map((h) => {
        const { Icon, vi, en, hue } = HONOURS[h];
        return <i key={h} className="mr-honour" style={{ '--hue': hue } as CSSProperties} title={t(vi, en)}><Icon aria-label={t(vi, en)} /></i>;
      })}
    </>
  );
}

function Bar({ value, top, tone, Icon, label }: { value: number; top: number; tone: string; Icon: LucideIcon; label: string }) {
  return (
    <span className="mr-bar" title={`${label}: ${value.toLocaleString('en-US')}`}>
      <Icon aria-label={label} />
      <i style={{ '--w': Math.max(0.02, value / Math.max(1, top)), '--tone': tone } as CSSProperties} />
      <b>{short(value)}</b>
    </span>
  );
}

function Row({ line, me, index, tops, t, lang }: {
  line: JudgedLine; me: boolean; index: number; tops: { damage: number; taken: number }; t: T; lang: 'vi' | 'en';
}) {
  const mvp = line.honours.includes('mvp');
  const svp = line.honours.includes('svp');
  const who = splitBotName(line.name);
  return (
    <li className="mr-row" data-me={me || undefined} data-mvp={mvp || undefined} data-testid={`result-row-${line.uid}`} style={{ '--i': index } as CSSProperties}>
      <span className="mr-face">
        <CharacterPortrait id={line.fighterId} formId={formIdOf(line.fighterId, line.formIndex)} alt="" className="w-full h-full" />
        {line.level !== undefined && <em>{line.level}</em>}
        {(mvp || svp) && <u data-kind={mvp ? 'mvp' : 'svp'}>{mvp ? 'MVP' : 'SVP'}</u>}
      </span>
      <span className="mr-who">
        <b>{who.name}</b>
        <small>{(who.bot || line.isBot) && <span className="tc-bot">BOT</span>}{getCallName(line.fighterId, lang)}</small>
        <span className="mr-tags">
          {me && <u data-kind="me">{t('BẠN', 'YOU')}</u>}
          <Honours line={line} t={t} />
        </span>
      </span>
      <span className="mr-kda">
        {line.kills !== undefined
          ? <b>{line.kills}<s>/</s><i>{line.deaths}</i><s>/</s>{line.assists}</b>
          : <b>{line.combo ?? 0}<s> hit</s></b>}
        {line.gold !== undefined && <small><Coins aria-hidden />{short(line.gold)}{line.cs !== undefined && ` · ${line.cs} CS`}</small>}
      </span>
      <span className="mr-bars">
        <Bar value={line.damage} top={tops.damage} tone="#ff9340" Icon={Flame} label={t('Sát thương', 'Damage')} />
        {line.taken !== undefined && <Bar value={line.taken} top={tops.taken} tone="#4fa8ff" Icon={Shield} label={t('Chống chịu', 'Damage taken')} />}
      </span>
      {line.items && (
        <span className="mr-items">
          {Array.from({ length: 6 }, (_, i) => <i key={i}>{line.items?.[i] && <MobaItemArtSvg itemId={line.items[i]} className="w-full h-full" />}</i>)}
        </span>
      )}
      <span className="mr-mark" title={t('Điểm trận đấu', 'Match rating')}>{line.rating.toFixed(1)}</span>
    </li>
  );
}

function TeamPanel({ lines, team, own, won, meUid, tops, t, lang }: {
  lines: JudgedLine[]; team: 1 | 2; own: boolean; won: boolean; meUid?: string; tops: { damage: number; taken: number }; t: T; lang: 'vi' | 'en';
}) {
  const sum = (pick: (l: MatchLine) => number | undefined) => lines.reduce((s, l) => s + (pick(l) ?? 0), 0);
  const rift = lines[0]?.kills !== undefined;
  return (
    <section className="mr-team" data-team={team} data-own={own || undefined}>
      <h2>
        <span>{own ? t('Đội ta', 'Your team') : t('Đội địch', 'Rivals')}</span>
        <em data-won={won || undefined}>{won ? t('Thắng', 'Won') : t('Thua', 'Lost')}</em>
        <small>
          {rift && <span title={t('Hạ gục / Chết / Hỗ trợ', 'Kills / Deaths / Assists')}><Swords aria-hidden />{sum((l) => l.kills)}/{sum((l) => l.deaths)}/{sum((l) => l.assists)}</span>}
          <span title={t('Tổng sát thương', 'Total damage')}><Flame aria-hidden />{short(sum((l) => l.damage))}</span>
          {rift && <span title={t('Tổng vàng', 'Total gold')}><Coins aria-hidden />{short(sum((l) => l.gold))}</span>}
        </small>
      </h2>
      <ol>
        {lines.map((l, i) => <Row key={l.uid} line={l} me={l.uid === meUid} index={i} tops={tops} t={t} lang={lang} />)}
      </ol>
    </section>
  );
}

function MvpCard({ line, svp, t, lang }: { line: JudgedLine; svp?: JudgedLine; t: T; lang: 'vi' | 'en' }) {
  return (
    <figure className="mr-mvp" data-testid="result-mvp">
      <span className="mr-mvp-art"><img src={getCharacterPortraitSrc(line.fighterId, false, formIdOf(line.fighterId, line.formIndex))} alt={getLocalizedFighterName(line.fighterId, lang)} /></span>
      <span className="mr-mvp-word" aria-hidden="true">MVP</span>
      <span className="mr-mvp-mark"><b>{line.rating.toFixed(1)}</b><small>{t('điểm', 'rating')}</small></span>
      <figcaption>
        <b><PlayerTag name={line.name} bot={line.isBot} /></b>
        <small>{getShortFighterName(line.fighterId, lang)}</small>
        <strong>{line.kills !== undefined ? `${line.kills} / ${line.deaths} / ${line.assists}` : `${line.damage.toLocaleString('en-US')} DMG`}</strong>
        <span className="mr-mvp-tags">
          {line.honours.filter((h) => h !== 'mvp').slice(0, 2).map((h) => {
            const { Icon, vi, en, hue } = HONOURS[h];
            return <i key={h} style={{ '--hue': hue } as CSSProperties}><Icon aria-hidden />{t(vi, en)}</i>;
          })}
        </span>
        {svp && (
          <span className="mr-svp">
            <CharacterPortrait id={svp.fighterId} alt="" className="w-8 h-8 rounded-md" />
            <span><small>{t('MVP đội thua', 'MVP of the losers')}</small><b><PlayerTag name={svp.name} bot={svp.isBot} /></b></span>
            <em>{svp.rating.toFixed(1)}</em>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

function Compare({ lines, meUid, t, lang }: { lines: JudgedLine[]; meUid?: string; t: T; lang: 'vi' | 'en' }) {
  const metrics = METRICS.filter((m) => lines.some((l) => (m.pick(l) ?? 0) > 0));
  const [picked, setPicked] = useState('damage');
  const metric = metrics.find((m) => m.id === picked) ?? metrics[0] ?? METRICS[0];
  const rows = [...lines].sort((a, b) => (metric.pick(b) ?? 0) - (metric.pick(a) ?? 0));
  const top = Math.max(1, metric.pick(rows[0]) ?? 1);
  const total = Math.max(1, rows.reduce((s, l) => s + (metric.pick(l) ?? 0), 0));
  return (
    <section className="mr-compare">
      <nav>
        {metrics.map((m) => (
          <button key={m.id} type="button" data-on={m.id === metric.id || undefined} onClick={() => setPicked(m.id)}>
            <m.Icon aria-hidden />{t(m.vi, m.en)}
          </button>
        ))}
      </nav>
      <ol>
        {rows.map((l, i) => {
          const v = metric.pick(l) ?? 0;
          return (
            <li key={l.uid} data-team={l.team} data-me={l.uid === meUid || undefined}>
              <em>{i + 1}</em>
              <CharacterPortrait id={l.fighterId} alt="" className="w-7 h-7 rounded-md shrink-0" />
              <b><PlayerTag name={l.name} bot={l.isBot} /><small>{getShortFighterName(l.fighterId, lang)}</small></b>
              <span><i key={metric.id} style={{ '--w': v / top, '--i': i } as CSSProperties} /></span>
              <strong>{Math.round(v).toLocaleString('en-US')}</strong>
              <small>{Math.round((v / total) * 100)}%</small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** One duellist: the picture tall, name and marks below. */
function Duellist({ line, won, crowned, squad, t, lang }: { line: JudgedLine; won: boolean; crowned: boolean; squad?: CharacterId[]; t: T; lang: 'vi' | 'en' }) {
  return (
    <figure className="mr-duellist" data-won={won || undefined} data-side={line.team}>
      <img src={getCharacterPortraitSrc(line.fighterId, false, formIdOf(line.fighterId, line.formIndex))} alt={getLocalizedFighterName(line.fighterId, lang)} />
      {crowned && <span className="mr-duel-crown"><Crown aria-hidden />MVP</span>}
      <figcaption>
        <b><PlayerTag name={line.name} bot={line.isBot} /></b>
        <small>{getShortFighterName(line.fighterId, lang)}</small>
        <em data-won={won || undefined}>{won ? t('Thắng', 'Won') : t('Thua', 'Lost')}</em>
        {squad && squad.length > 1 && (
          <span className="mr-squad">{squad.map((id) => <CharacterPortrait key={id} id={id} alt="" className="w-9 h-9 rounded-md" />)}</span>
        )}
      </figcaption>
    </figure>
  );
}

function DuelMetrics({ a, b, rounds, t }: { a: JudgedLine; b: JudgedLine; rounds?: [number, number]; t: T }) {
  const rows: { label: string; Icon: LucideIcon; va: number; vb: number }[] = [
    { label: t('Sát thương', 'Damage'), Icon: Flame, va: a.damage, vb: b.damage },
    { label: t('Chống chịu', 'Damage taken'), Icon: Shield, va: a.taken ?? 0, vb: b.taken ?? 0 },
    { label: t('Combo dài nhất', 'Longest combo'), Icon: Zap, va: a.combo ?? 0, vb: b.combo ?? 0 },
    { label: t('Điểm trận đấu', 'Match rating'), Icon: Target, va: a.rating, vb: b.rating },
  ];
  return (
    <div className="mr-duel-mid">
      {rounds && (
        <div className="mr-rounds">
          <b>{rounds[0]}</b><small>{t('Hiệp', 'Rounds')}</small><b>{rounds[1]}</b>
        </div>
      )}
      {rows.map(({ label, Icon, va, vb }) => (
        <div key={label} className="mr-versus" style={{ '--share': va + vb > 0 ? va / (va + vb) : 0.5 } as CSSProperties}>
          <b data-top={va >= vb || undefined}>{va % 1 ? va.toFixed(1) : va.toLocaleString('en-US')}</b>
          <span><Icon aria-hidden />{label}</span>
          <b data-top={vb >= va || undefined}>{vb % 1 ? vb.toFixed(1) : vb.toLocaleString('en-US')}</b>
          <i />
        </div>
      ))}
    </div>
  );
}

function Rewards({ settlement, t, lang }: { settlement: MatchSettlementPayload; t: T; lang: 'vi' | 'en' }) {
  const { statBountyBreakdown: from, performanceGrade: grade, performanceScore: score } = settlement;
  const parts: [string, number][] = from
    ? [
        [t('Sát thương', 'Damage'), from.damageBounty],
        [t('Chuỗi combo', 'Combos'), from.comboBounty],
        [t('Thế trận và MVP', 'Tempo and MVP'), from.dominanceBounty],
        [t('Chuỗi thắng', 'Win streak'), from.streakBounty],
        [t('Thăng hạng', 'Rank up'), from.rankPromotionBounty],
      ]
    : [];
  return (
    <section className="mr-rewards">
      <div>
        {settlement.rankedRpDelta !== undefined && settlement.newRankedRp !== undefined ? (
          <RankResultCard newRp={settlement.newRankedRp} delta={settlement.rankedRpDelta} didWin={settlement.didWin} isEn={lang === 'en'} />
        ) : (
          <p className="mr-note"><Trophy aria-hidden />{t('Trận này không tính sao xếp hạng.', 'This match does not count for ranked stars.')}</p>
        )}
        {settlement.mastery && (
          <MasteryResultCard points={settlement.mastery.points} gain={settlement.mastery.gain} heroName={getLocalizedFighterName(settlement.mastery.heroId, lang)} isEn={lang === 'en'} />
        )}
      </div>
      <div>
        <div className="mr-bounty" data-testid="post-match-stat-bounty-card">
        <h3><span>{t('Tiền truy nã của trận này', 'Bounty of this match')}</span>{grade && <em>{grade}</em>}</h3>
        {score !== undefined && <div className="mr-meter"><i style={{ '--w': Math.min(1, score / 100) } as CSSProperties} /><b>{score}/100</b></div>}
        <ul>
          {parts.filter(([, n]) => n > 0).map(([label, n]) => <li key={label}><span>{label}</span><b>+{formatBountyCompact(n, lang)}</b></li>)}
        </ul>
        <p>{t('Truy nã hiện tại', 'Bounty now')}<b>{formatBountyCompact(settlement.newBountyElo, lang)}</b></p>
      </div>
      {settlement.sea && settlement.sea.parts.length > 0 && <SeaGains gain={settlement.sea} />}
      </div>
    </section>
  );
}

/** The film after a match: who won, the stars, the MVPs, then the table. */
type Scene = 'intro' | 'rank' | 'mvp' | 'board';
const INTRO_MS = 2900;
/** An online match waits this long for its stars before the film goes on without them. */
const INTRO_WAIT_MS = 4600;
const MVP_MS = 5000;
const WIPE_MS = 270;
/** Fingers are still hammering when a match ends: a scene cannot be skipped in its first moment. */
const GRACE_MS = 650;

/** The screen after a match: who won, the MVP, the lines of both teams, and what it earned. */
export function MatchResult({
  hud,
  settlement,
  getLocalReport,
  selfUid,
  selfName,
  adClaimed,
  onClaimDoubleGoldAd,
  onOpenWantedPoster,
  onRematch,
  onCue,
  onTitle,
}: {
  /** Missing when the match ended while its player was in the lobby. */
  hud?: HudSnapshot | null;
  settlement?: MatchSettlementPayload | null;
  /** The table of a match that ran in this page, against bots. */
  getLocalReport?: () => MatchReport | null;
  selfUid?: string;
  selfName?: string;
  adClaimed?: boolean;
  onClaimDoubleGoldAd?: () => void;
  onOpenWantedPoster?: () => void;
  onRematch?: () => void;
  onCue?: (cue: ResultCue) => void;
  onTitle: () => void;
}) {
  const { lang, isEn, stageLabel } = useI18n();
  const t: T = (vi, en) => (isEn ? en : vi);
  const [stage, setStage] = useState<Scene>('intro');
  const [tab, setTab] = useState<Tab>('board');
  const [localReport] = useState(() => getLocalReport?.() ?? null);

  const local2p = hud?.mode === '2p_local';
  const report = useMemo<MatchReport>(
    () =>
      settlement?.report ??
      localReport ??
      (hud
        ? reportFromHud(hud, local2p ? t('Người chơi 1', 'Player 1') : selfName || t('Bạn', 'You'), local2p ? t('Người chơi 2', 'Player 2') : t('Đối thủ', 'Rival'))
        : { winner: settlement?.didWin ? 1 : 2, lines: [] }),
    // The table stands still once the match is over; only a report of the server replaces it.
    [settlement?.report, localReport] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lines = useMemo(() => judgeMatch(report), [report]);
  const me = lines.find((l) => l.uid === selfUid) ?? lines.find((l) => l.uid === hud?.mobaRift?.localUid) ?? lines.find((l) => l.uid === 'p1');
  const myTeam = me?.team ?? hud?.mobaRift?.localTeam ?? 1;
  const won = local2p ? true : settlement ? settlement.didWin : report.winner === myTeam;

  const team = (n: 1 | 2) => lines.filter((l) => l.team === n);
  const foeTeam: 1 | 2 = myTeam === 1 ? 2 : 1;
  const mvp = lines.find((l) => l.honours.includes('mvp')) ?? lines[0];
  const svp = lines.find((l) => l.honours.includes('svp'));
  const rift = lines.some((l) => l.kills !== undefined);
  const duel = lines.length === 2 && !rift;
  const tops = { damage: Math.max(1, ...lines.map((l) => l.damage)), taken: Math.max(1, ...lines.map((l) => l.taken ?? 0)) };
  const killsOf = (n: 1 | 2) => team(n).reduce((s, l) => s + (l.kills ?? 0), 0);

  const newRp = settlement?.newRankedRp;
  const rpDelta = settlement?.rankedRpDelta;
  const ranked = newRp !== undefined && rpDelta !== undefined;
  const waiting = !settlement && Boolean(hud?.onlineMode);
  const since = useRef(performance.now());
  const seen = useRef(new Set<Scene>(['intro']));
  const [wipe, setWipe] = useState<'in' | 'out' | null>(null);
  const cutting = useRef(false);
  const go = useCallback((from: Scene, to: Scene) => {
    if (cutting.current) return;
    const cut = () => {
      cutting.current = false;
      seen.current.add(to);
      since.current = performance.now();
      setStage(to);
    };
    // Straight to the table the title flies up by itself; every other cut hides behind a blade.
    if (from === 'intro' && to === 'board') return cut();
    cutting.current = true;
    setWipe('in');
    window.setTimeout(() => {
      cut();
      setWipe('out');
    }, WIPE_MS);
  }, []);
  /** The stars may come late: then they follow the MVPs. */
  const next = (): Scene => {
    if (ranked && !seen.current.has('rank')) return 'rank';
    if (rift && !seen.current.has('mvp')) return 'mvp';
    return 'board';
  };
  const step = useRef(() => {});
  step.current = () => go(stage, next());
  const skip = useRef(() => {});
  skip.current = () => {
    if (stage !== 'board' && performance.now() - since.current > GRACE_MS) step.current();
  };
  const sceneMs = stage === 'intro' ? (waiting ? INTRO_WAIT_MS : INTRO_MS) : stage === 'rank' ? rankSceneMs(newRp ?? 0, rpDelta ?? 0) : MVP_MS;

  useEffect(() => {
    if (stage === 'board') return;
    const timer = window.setTimeout(() => step.current(), Math.max(0, sceneMs - (performance.now() - since.current)));
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape')) return;
      e.preventDefault();
      e.stopPropagation();
      skip.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [stage, sceneMs]);

  /** Who stands across the screen at first: the own team with its player in the middle, or both duellists. */
  const cast = useMemo(() => {
    if (!rift) return lines.slice(0, 5).map((l) => ({ ...l, out: lines.length === 2 && l.team !== report.winner }));
    const mates = lines.filter((l) => l.team === myTeam && l.uid !== me?.uid);
    return me ? [...mates.slice(0, 2), me, ...mates.slice(2, 4)] : mates.slice(0, 5);
  }, [lines]); // eslint-disable-line react-hooks/exhaustive-deps

  const best = (n: 1 | 2) => {
    const honour: MatchHonour = report.winner === n ? 'mvp' : 'svp';
    return lines.find((l) => l.team === n && l.honours.includes(honour)) ?? [...team(n)].sort((a, b) => b.rating - a.rating)[0];
  };

  const theme = hud?.mobaRift ? MOBA_MAP_THEMES.find((m) => m.id === hud.mobaRift?.mapTheme) : undefined;
  // The server pays an offline match under the raid's mode, which is not what was played.
  const modeId = hud?.onlineMode ?? (settlement?.roomCode === 'SOLO' ? undefined : settlement?.mode);
  const played = localReport
    ? t('Đấu với bot 5v5', '5v5 against bots')
    : modeId
      ? getLocalizedModeLabel(modeId, lang)
      : local2p
        ? t('2 người cùng máy', 'Two players, one screen')
        : hud?.teamFormat === '3v3' ? t('Đấu đội 3 tướng với máy', '3-hero tag team against the AI') : t('Đấu 1v1 với máy', '1v1 against the AI');
  const subtitle = [
    played,
    theme ? t(theme.nameVi, theme.nameEn) : hud && !rift ? stageLabel(hud.stage) : '',
    report.seconds ? clock(report.seconds) : '',
  ].join(' · ').split(' · ').filter((part, i, all) => part && all.indexOf(part) === i).join(' · ');

  const title = local2p
    ? t(`Người chơi ${report.winner} thắng`, `Player ${report.winner} wins`)
    : won ? t('Chiến thắng', 'Victory') : t('Thất bại', 'Defeat');
  const tabs: [Tab, LucideIcon, string][] = [
    ['board', Swords, t('Bảng điểm', 'Scoreboard')],
    ['compare', BarChart3, t('So sánh', 'Compare')],
    // Only what the server has paid is shown as a reward.
    ...(settlement ? [['rewards', Gift, t('Phần thưởng', 'Rewards')] as [Tab, LucideIcon, string]] : []),
  ];
  const chip = (key: string, node: ReactNode, tip: string) => <li key={key} title={tip}>{node}</li>;

  return (
    <div
      className="mr"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="match-result"
      data-won={won || undefined}
      data-stage={stage}
      onClick={() => skip.current()}
    >
      <div className="mr-sky" aria-hidden="true" />
      <Motes won={won} />
      {stage === 'intro' && <IntroScene line={cast} meUid={me?.uid} won={won} />}
      {stage === 'rank' && ranked && <RankScene newRp={newRp} delta={rpDelta} didWin={won} t={t} lang={lang} onCue={onCue} />}
      {stage === 'mvp' && <MvpScene own={best(myTeam)} foe={best(foeTeam)} ownWon={report.winner === myTeam} meUid={me?.uid} t={t} lang={lang} onCue={onCue} />}

      {wipe && <i key={wipe + stage} className="mr-wipe" data-way={wipe} aria-hidden="true" />}

      <header className="mr-head">
        <Crest won={won} />
        {rift && <span className="mr-count" data-team={myTeam}><small>{t('Đội ta', 'Your team')}</small><b>{killsOf(myTeam)}</b></span>}
        <div className="mr-title">
          <h1 data-text={title} aria-label={title}>
            {title.split(' ').map((word, w, all) => (
              <span key={w} className="mr-word" aria-hidden="true">
                {[...word.normalize('NFC')].map((letter, i) => <i key={i} style={{ '--n': all.slice(0, w).join('').length + i } as CSSProperties}>{letter}</i>)}
              </span>
            ))}
          </h1>
          <p>{subtitle}</p>
        </div>
        {rift && <span className="mr-count" data-team={foeTeam}><b>{killsOf(foeTeam)}</b><small>{t('Đội địch', 'Rivals')}</small></span>}
      </header>

      {stage !== 'board' && (
        <div className="mr-skip">
          <small>{t('Nhấn để xem tiếp', 'Click to go on')}</small>
          <button type="button" data-testid="result-skip" onClick={(e) => { e.stopPropagation(); go(stage, 'board'); }}>
            {t('Bỏ qua', 'Skip')}<SkipForward aria-hidden />
          </button>
        </div>
      )}

      <main className="mr-main">
        {lines.length > 0 && (
          <nav className="mr-tabs" role="tablist">
            {tabs.map(([id, Icon, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`result-tab-${id}`} onClick={() => setTab(id)}>
                <Icon aria-hidden />{label}
              </button>
            ))}
          </nav>
        )}

        {tab === 'board' && duel && (
          <section className="mr-duel">
            <Duellist line={lines.find((l) => l.team === myTeam) ?? lines[0]} won={report.winner === myTeam} crowned={mvp?.team === myTeam} squad={hud?.teamFormat === '3v3' ? hud.p1SquadIds : undefined} t={t} lang={lang} />
            <DuelMetrics
              a={lines.find((l) => l.team === myTeam) ?? lines[0]}
              b={lines.find((l) => l.team === foeTeam) ?? lines[1]}
              rounds={hud && hud.p1.roundsWon + hud.p2.roundsWon > 0 ? [hud.p1.roundsWon, hud.p2.roundsWon] : undefined}
              t={t}
            />
            <Duellist line={lines.find((l) => l.team === foeTeam) ?? lines[1]} won={report.winner === foeTeam} crowned={mvp?.team === foeTeam} squad={hud?.teamFormat === '3v3' ? hud.p2SquadIds : undefined} t={t} lang={lang} />
          </section>
        )}
        {tab === 'board' && !duel && lines.length > 0 && (
          <section className="mr-board" data-sides={team(foeTeam).length ? 2 : 1}>
            <TeamPanel lines={team(myTeam)} team={myTeam} own won={report.winner === myTeam} meUid={me?.uid} tops={tops} t={t} lang={lang} />
            {mvp && <MvpCard line={mvp} svp={svp} t={t} lang={lang} />}
            {team(foeTeam).length > 0 && <TeamPanel lines={team(foeTeam)} team={foeTeam} own={false} won={report.winner === foeTeam} meUid={me?.uid} tops={tops} t={t} lang={lang} />}
          </section>
        )}
        {tab === 'compare' && <Compare lines={lines} meUid={me?.uid} t={t} lang={lang} />}
        {tab === 'rewards' && settlement && <Rewards settlement={settlement} t={t} lang={lang} />}
      </main>

      <footer className="mr-foot">
        <ul className="mr-gains">
          {settlement?.rankedRpDelta !== undefined && chip('rp', <><Trophy aria-hidden /><b>{settlement.rankedRpDelta >= 0 ? '+' : ''}{settlement.rankedRpDelta}</b><small>RP</small></>, t('Điểm xếp hạng', 'Ranked points'))}
          {settlement && chip('gold', <><Coins aria-hidden /><b>+{settlement.goldEarned.toLocaleString('en-US')}</b><small>{t('Vàng', 'Gold')}{settlement.weekendGold ? t(' cuối tuần ×2', ' · weekend ×2') : settlement.mvpBonusGold > 0 ? ` · MVP +${settlement.mvpBonusGold}` : settlement.vipBonusGold > 0 ? ` · VIP +${settlement.vipBonusGold}` : ''}</small></>, t('Vàng nhận được', 'Gold earned'))}
          {settlement?.sea && settlement.sea.total > 0 && chip('shells', <><ShellMark /><b>+{settlement.sea.total}</b><small>{t('Vỏ Sao', 'Shells')}</small></>, t('Vỏ Sao đổi quà ở Sự Kiện', 'Star Shells for the event of the week'))}
          {settlement && settlement.bountyDelta !== 0 && chip('bounty', <><Skull aria-hidden /><b>{settlement.bountyDelta > 0 ? '+' : '-'}{formatBountyCompact(Math.abs(settlement.bountyDelta), lang)}</b><small>{t('Truy nã', 'Bounty')}</small></>, t('Tiền truy nã', 'Bounty'))}
          {settlement && settlement.passXpEarned > 0 && chip('pass', <><Sparkles aria-hidden /><b>+{settlement.passXpEarned}</b><small>{t('XP Pass', 'Pass XP')}</small></>, t('Kinh nghiệm sổ sứ mệnh', 'Pass experience'))}
          {settlement?.mastery && chip('mastery', <><Medal aria-hidden /><b>+{settlement.mastery.gain}</b><small>{t('Thông thạo', 'Mastery')}</small></>, t('Điểm thông thạo tướng', 'Hero mastery'))}
        </ul>
        {!settlement && (localReport || hud?.onlineMode) && (
          <p className="mr-free">
            {localReport
              ? t('Trận tập với bot, không tính sao và thưởng.', 'Practice against bots: no stars, no rewards.')
              : t('Máy chủ đang tính thưởng…', 'The server is counting the rewards…')}
          </p>
        )}
        <div className="mr-acts">
          {settlement?.canDoubleGoldViaAd && !adClaimed && onClaimDoubleGoldAd && (
            <button type="button" className="mr-ad" onClick={onClaimDoubleGoldAd}><Coins aria-hidden />{t('Xem quảng cáo, ×2 vàng', 'Watch an ad, ×2 gold')}</button>
          )}
          {onOpenWantedPoster && settlement && (
            <button type="button" className="mr-side" onClick={onOpenWantedPoster}><Share2 aria-hidden />{t('Khoe truy nã', 'Wanted poster')}</button>
          )}
          <button type="button" className="mr-side" data-testid="result-lobby" onClick={onTitle}><Home aria-hidden />{t('Về sảnh', 'Lobby')}</button>
          {onRematch && (
            <button type="button" className="mr-go" data-start="true" data-testid="result-again" onClick={onRematch}><RotateCcw aria-hidden />{t('Đấu tiếp', 'Play again')}</button>
          )}
        </div>
      </footer>
    </div>
  );
}
