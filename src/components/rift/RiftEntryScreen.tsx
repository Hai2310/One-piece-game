import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { MOBA_MAP_THEMES } from '../../../shared/combatConstants';
import { getHeroRole } from '../../../shared/heroRoles';
import { DIVISIONS_PER_TIER, WORLD_KING_LOOK, getRankFromRp, getRankName, getRankStarsText, getTopRankName, isTopRankPlace } from '../../../shared/rankedLadder';
import { SKIN_CATALOG, isSkinCompatibleWithFighter } from '../../../shared/economyCatalog';
import { getLocalizedFighterName, getShortSkinName } from '../../i18n/catalogLocalization';
import { getCharacterPortraitSrc } from '../FighterEmblem';
import { TOP_RANK_LOOK } from '../RankEmblem';
import { MasteryBadge, MasteryName } from '../heroes/MasteryBadge';
import { RoleIcon, roleTint } from '../heroes/HeroRoles';
import { riftTip, type RiftEntry, type RiftEntryPlayer } from './riftEntry';
import './rift-entry.css';

/** What the page knows about its own player when the match has no server behind it. */
export interface RiftEntrySelf { rp?: number; masteryPoints?: number }

/** "Portgas D. Ace (Hỏa Quyền)" does not fit under a portrait: long names lose the part in brackets. */
const cardName = (full: string) => (full.length > 19 ? full.replace(/\s*\(.*$/, '') : full);
/** Type size (in hundredths of the card's height) at which a name fits on one line; `per` is the mean width of a letter. */
const fit = (text: string, size: number, per: number) => ({ fontSize: `max(11px, ${Math.min(size, 60 / (text.length * per)).toFixed(2)}em)` });

/** What drifts up in front of a card, by frame: bronze and silver stay calm, the higher ranks do not. */
const DUST = [null, null, 'gold', 'ice', 'violet', 'ember', 'star', 'bubble'] as const;
/** Renders of scripts/build_card_frames.py: one frame for every look of the rank ladder, its emblem included. */
const frameSrc = (look: number) => `/assets/frames/look-${String(look).padStart(2, '0')}.webp`;

interface Props {
  entry: RiftEntry;
  /** Players whose hero model is in. */
  ready: ReadonlySet<string>;
  self: RiftEntrySelf;
  leaving: boolean;
  isEn: boolean;
  onSkip: () => void;
}

function Card({ p, i, foe, me, ready, self, isEn }: { p: RiftEntryPlayer; i: number; foe: boolean; me: boolean; ready: boolean; self: RiftEntrySelf; isEn: boolean }) {
  const lang = isEn ? 'en' : 'vi';
  const skin = SKIN_CATALOG.find((s) => s.id === p.skinId);
  const plain = !skin || skin.rarity === 'DEFAULT' || !isSkinCompatibleWithFighter(skin, p.fighterId);
  const worn = plain ? undefined : skin.previewImage;
  const art = worn || getCharacterPortraitSrc(p.fighterId);
  const role = getHeroRole(p.fighterId);
  const bot = Boolean(p.profile.isBot);
  const rank = getRankFromRp(p.profile.rankedRp?.RANKED_3V3 ?? p.botRankRp ?? (me ? self.rp : 0) ?? 0);
  const mastery = p.masteryPoints ?? (me ? self.masteryPoints : 0) ?? 0;
  const place = isTopRankPlace(p.profile.topRank?.place) ? p.profile.topRank.place : null;
  const look = place ? TOP_RANK_LOOK : rank.look;
  /** 0-4 bronze to diamond, 5 Legend, 6 World King, 7 Sea God */
  const kind = look >= WORLD_KING_LOOK ? look - WORLD_KING_LOOK + 6 : Math.floor(look / DIVISIONS_PER_TIER);
  const dust = DUST[kind];
  const rankName = place ? getTopRankName(place, lang) : getRankName(rank, lang);
  const hero = cardName(getLocalizedFighterName(p.fighterId, lang));
  const user = p.profile.username;
  return (
    <article className="re-card" data-foe={foe || undefined} data-me={me || undefined} data-ready={ready || undefined} data-rarity={plain ? undefined : skin.rarity}
      data-kind={kind} data-look={look} style={{ '--i': i } as CSSProperties} data-testid={`rift-entry-${p.profile.uid}`}>
      <i className="re-aura" style={{ backgroundImage: `url(/assets/frames/glow-${kind}.webp)` }} />
      <div className="re-in">
        <img src={art} alt="" decoding="async" data-worn={worn ? true : undefined} />
        <span className="re-shade" />
        {!plain && <span className="re-foil" />}
        {dust && <span className="re-dust" style={{ '--dust': `url(/assets/frames/dust-${dust}.webp)` } as CSSProperties}><i /><i /></span>}
        <i className="re-load" />
      </div>
      <img className="re-frame" src={frameSrc(look)} alt="" decoding="async" draggable={false} />
      {kind > 0 && <span className="re-sheen" style={{ maskImage: `url(${frameSrc(look)})`, WebkitMaskImage: `url(${frameSrc(look)})` }} />}
      <span className="re-role" style={roleTint(role)}><RoleIcon role={role} /></span>
      {me ? <span className="re-tag">{isEn ? 'YOU' : 'BẠN'}</span> : bot ? <span className="re-tag" data-bot>BOT</span> : null}
      <div className="re-text">
        <div className="re-honor"><MasteryBadge points={mastery} px={88} isEn={isEn} /><MasteryName points={mastery} isEn={isEn} /></div>
        <b style={fit(hero, 7.4, .47)}>{hero}</b>
        <span style={fit(user, 4.9, .6)} title={user}>{user}</span>
        {!plain && <small>{getShortSkinName(skin, lang)}</small>}
      </div>
      <strong className="re-rank" title={`${rankName} · ${getRankStarsText(rank)}`}>{rankName}</strong>
    </article>
  );
}

const Versus = () => (
  <svg className="re-vs" viewBox="-20 -20 200 140" aria-hidden>
    <defs>
      <linearGradient id="reVsBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e9fbff" /><stop offset=".45" stopColor="#62d3ff" /><stop offset="1" stopColor="#1257c8" /></linearGradient>
      <linearGradient id="reVsRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1dd" /><stop offset=".45" stopColor="#ff7d5c" /><stop offset="1" stopColor="#b3122f" /></linearGradient>
    </defs>
    <g className="re-bolts">
      <path d="M-14 74 18 58 6 46 46 30 34 20 66-14" /><path d="M176 22 142 40 156 52 118 66 130 78 96 112" /><path d="M20 112 40 92 32 84 58 66" /><path d="M140-12 124 8 134 16 108 34" />
    </g>
    <g className="re-letters">
      <path d="M2 8H30L42 60 58 8H86L54 94H27Z" fill="url(#reVsBlue)" />
      <path d="M160 8H108L95 21 90 45 101 57H130L128 68H88L82 94H137L152 81 158 54 147 42H118L120 33H154Z" fill="url(#reVsRed)" />
    </g>
    <path className="re-cut" d="M100-18 60 118" />
  </svg>
);

/** Both crews face each other while the 5v5 map loads: hero, outfit, mastery and rank of all ten players. */
export function RiftEntryScreen({ entry, ready, self, leaving, isEn, onSkip }: Props) {
  const theme = MOBA_MAP_THEMES.find((t) => t.id === entry.mapTheme) ?? MOBA_MAP_THEMES[0];
  const me = entry.players.find((p) => p.profile.uid === entry.localUid);
  const team = me?.team ?? 1;
  const rows = useMemo(() => {
    const sorted = [...entry.players].sort((a, b) => a.slot - b.slot);
    return { own: sorted.filter((p) => p.team === team), foe: sorted.filter((p) => p.team !== team) };
  }, [entry.players, team]);
  const [tip, setTip] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = window.setInterval(() => setTip((n) => n + 1), 4200);
    return () => window.clearInterval(t);
  }, []);
  const total = entry.players.length;
  const done = entry.players.reduce((n, p) => n + (ready.has(p.profile.uid) ? 1 : 0), 0);
  const name = (isEn ? theme.nameEn : theme.nameVi).split(' · ')[0];
  const row = (list: RiftEntryPlayer[], foe: boolean) => (
    <section className="re-row" data-foe={foe || undefined} aria-label={foe ? (isEn ? 'Enemy crew' : 'Đội địch') : isEn ? 'Your crew' : 'Đội bạn'}>
      {list.map((p, i) => <Card key={p.profile.uid} p={p} i={i} foe={foe} me={p.profile.uid === entry.localUid} ready={ready.has(p.profile.uid)} self={self} isEn={isEn} />)}
    </section>
  );
  return (
    <div className="re" data-leaving={leaving || undefined} data-testid="rift-entry-screen" style={{ '--acc': theme.accentHex, '--map': `url("${theme.bannerImage}")` } as CSSProperties}>
      <span className="re-map" /><span className="re-side" /><span className="re-side" data-foe />
      {row(rows.foe, true)}
      <div className="re-mid">
        <p><small>{isEn ? 'BATTLEGROUND' : 'CHIẾN TRƯỜNG'}</small><b>{name}</b></p>
        <Versus />
        <p><small>{isEn ? 'MODE' : 'CHẾ ĐỘ'}</small><b>{entry.botMatch ? (isEn ? '5v5 vs bots' : '5v5 đấu bot') : isEn ? 'Ranked 5v5' : 'Đấu hạng 5v5'}</b></p>
      </div>
      {row(rows.own, false)}
      <footer className="re-foot">
        <p key={tip}><b>{isEn ? 'Tip' : 'Mẹo'}</b>{riftTip(tip, isEn)}</p>
        <div className="re-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ transform: `scaleX(${done / total})` }} /></div>
        <span className="re-count">{done}/{total} {isEn ? 'heroes ready' : 'tướng đã sẵn sàng'}</span>
        <button type="button" onClick={onSkip} data-testid="rift-entry-skip">{isEn ? 'Enter now' : 'Vào ngay'}</button>
      </footer>
    </div>
  );
}
