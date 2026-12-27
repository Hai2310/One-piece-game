import { memo, useState } from 'react';
import { Anchor, ArrowDownWideNarrow, Coins, Crown, Flag, Shield, Swords, Trophy, X, Zap } from 'lucide-react';
import { MOBA_SUMMONER_SPELL_MAP, MOBA_ITEM_MAP, MOBA_MAP_CONFIG, MOBA_MAP_THEMES } from '../../../shared/combatConstants';
import type { MobaHeroNetState } from '../../../shared/protocol';
import type { MobaRiftHudSnapshot } from '../../game/types';
import type { AppLanguage } from '../../i18n';
import { getShortFighterName } from '../../i18n/catalogLocalization';
import { CharacterPortrait } from '../FighterEmblem';
import { MobaItemArtSvg } from '../MobaItemArtwork';
import { SpellIcon } from '../DraftIcons';
import { PlayerTag } from '../TeamChat';
import { PowerBar, PowerLegend } from '../TierEdge';
import { TowerSigil } from '../RiftScore';
import { orderScoreboard, scoreboardGold, scoreboardPower, type ScoreboardSort } from './scoreboardOrder';
import './match-scoreboard.css';

const number = (value: number) => Math.max(0, Math.round(value || 0)).toLocaleString('en-US');
const clock = (value: number) => {
  const seconds = Math.max(0, Math.floor(value || 0));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

export const MatchScoreboard = memo(function MatchScoreboard({
  mobaRift: match, isEn: en, lang, touch, short, onClose, onSurrenderVote,
}: {
  mobaRift: MobaRiftHudSnapshot;
  isEn: boolean;
  lang: AppLanguage;
  touch: boolean;
  short: boolean;
  onClose: () => void;
  onSurrenderVote?: (vote: 'yes' | 'no') => void;
}) {
  const [sort, setSort] = useState<ScoreboardSort>('gold');
  const [detailUid, setDetailUid] = useState<string | null>(null);
  const map = MOBA_MAP_THEMES.find(map => map.id === match.mapTheme) ?? MOBA_MAP_THEMES[0];
  const teams = ([1, 2] as const).map(team => {
    const heroes = orderScoreboard(match.heroes.filter(hero => hero.team === team), sort);
    return {
      id: team, heroes,
      gold: heroes.reduce((sum, hero) => sum + scoreboardGold(hero), 0),
      damage: heroes.reduce((sum, hero) => sum + (hero.heroDamage || 0), 0),
      cs: heroes.reduce((sum, hero) => sum + (hero.cs || 0), 0),
      towers: match.towers.filter(tower => tower.team === team && tower.alive).length,
      kills: team === 1 ? match.team1Kills : match.team2Kills,
    };
  });
  const topPower = Math.max(1, ...match.heroes.map(scoreboardPower));
  const richest = orderScoreboard(match.heroes, 'gold')[0];
  const goldDiff = teams[0].gold - teams[1].gold;
  const goldShare = teams[0].gold + teams[1].gold > 0
    ? 100 * teams[0].gold / (teams[0].gold + teams[1].gold) : 50;
  const unlock = MOBA_MAP_CONFIG.economy.surrenderUnlockSec;
  const vote = match.surrender?.team === match.localTeam ? match.surrender : null;
  const yes = Boolean(vote?.yesUids.includes(match.localUid));
  const no = Boolean(vote?.noUids.includes(match.localUid));
  const sorts: { id: ScoreboardSort; vi: string; en: string }[] = [
    { id: 'gold', vi: 'Tổng vàng', en: 'Total gold' },
    { id: 'power', vi: 'Sức mạnh', en: 'Strength' },
    { id: 'kills', vi: 'Hạ gục', en: 'Kills' },
  ];
  const goldHelp = en ? 'Gold in inventory + current equipment value' : 'Vàng đang có + giá trị trang bị đang mang';

  const row = (hero: MobaHeroNetState, index: number) => {
    const spell = hero.summonerSpellId && MOBA_SUMMONER_SPELL_MAP[hero.summonerSpellId];
    const name = spell ? (en ? spell.nameEn : spell.nameVi) : (en ? 'Unknown' : 'Chưa rõ');
    const cooldown = hero.team === match.localTeam && hero.summonerCooldownSec != null
      ? Math.max(0, Math.ceil(hero.summonerCooldownSec)) : null;
    const state = cooldown === null ? (en ? 'Spell' : 'Bổ trợ') : cooldown ? `${cooldown}s` : (en ? 'Ready' : 'Sẵn sàng');
    const expanded = detailUid === hero.uid;
    const mine = hero.uid === match.localUid;
    const leading = hero.uid === richest?.uid && scoreboardGold(hero) > 0;
    return <li key={hero.uid} className="ms-player" data-local={mine} data-leading={leading}
      data-alive={hero.alive} data-testid={`moba-scoreboard-row-${hero.uid}`}
      data-gold={scoreboardGold(hero)} data-power={scoreboardPower(hero)}>
      <span className="ms-rank" aria-label={en ? `Position ${index + 1}` : `Thứ hạng ${index + 1}`}>
        {index === 0 ? <Crown size={13} aria-hidden /> : String(index + 1).padStart(2, '0')}
      </span>
      <div className="ms-player-content">
        <div className="ms-player-main">
          <div className="ms-portrait">
            <CharacterPortrait id={hero.fighterId} alt={hero.username} className="ms-portrait-art"
              imgClassName="w-full h-full object-cover object-[50%_15%]" />
            <b className="ms-level">{hero.level}</b>
          </div>
          <div className="ms-identity">
            <div className="ms-name-line">
              <PlayerTag name={hero.username} className="ms-name" />
              {mine && <b className="ms-you">{en ? 'YOU' : 'BẠN'}</b>}
              {leading && <span className="ms-leader" title={en ? 'Most gold in the match' : 'Nhiều vàng nhất trận'}><Coins size={11} /><span>{en ? 'GOLD LEAD' : 'DẪN VÀNG'}</span></span>}
            </div>
            <span className="ms-hero-name">{getShortFighterName(hero.fighterId, lang)}</span>
          </div>
          <button type="button" className="ms-spell" aria-expanded={expanded}
            disabled={!spell} data-cooling={Boolean(cooldown)}
            aria-label={`${en ? 'Summoner spell' : 'Bổ trợ'} · ${name} · ${state}`}
            title={spell ? `${name} · ${en ? spell.descEn : spell.descVi}` : name}
            style={{ color: spell?.accentHex }}
            onClick={() => setDetailUid(expanded ? null : hero.uid)}>
            <span className="ms-spell-art">
              {spell ? <SpellIcon key={spell.id} id={spell.id} accentHex={spell.accentHex} size={34} /> : '?'}
              {!!cooldown && <b>{cooldown}</b>}
            </span>
            <span className="ms-spell-label">{name}<small>{state}</small></span>
          </button>
          <div className="ms-kda" title={en ? 'Kills / Deaths / Assists' : 'Hạ gục / Bị hạ / Hỗ trợ'}>
            <b>{hero.kills}<i>/</i><span>{hero.deaths}</span><i>/</i>{hero.assists}</b><small>K / D / A</small>
          </div>
          <div className="ms-gold" title={goldHelp} data-testid={`scoreboard-total-gold-${hero.uid}`}>
            <b><Coins size={12} />{number(scoreboardGold(hero))}</b>
            <small>{en ? 'Available' : 'Đang có'} <span>{number(hero.gold)}</span></small>
          </div>
        </div>
        {expanded && spell && <div className="ms-spell-info">
          <strong style={{ color: spell.accentHex }}>{name} · {spell.cooldownSec}s</strong>{' '}
          {en ? spell.descEn : spell.descVi}
        </div>}
        <div className="ms-player-details">
          <div className="ms-items" aria-label={en ? 'Equipment' : 'Trang bị'}>
            {Array.from({ length: 6 }, (_, index) => {
              const itemId = hero.items[index], item = MOBA_ITEM_MAP[itemId];
              return <span key={index} className="ms-item"
                title={item ? (en ? item.nameEn : item.nameVi) : (en ? 'Empty slot' : 'Ô trống')}
                style={item ? { borderColor: `${item.accentHex}88` } : undefined}>
                {item ? <MobaItemArtSvg itemId={itemId} className="w-full h-full" /> : <i />}
              </span>;
            })}
          </div>
          <div className="ms-detail-stats">
            <span title={en ? 'Minions and monsters defeated' : 'Lính và quái đã hạ'}><b>{number(hero.cs)}</b> CS</span>
            <span title={en ? 'Damage to heroes' : 'Sát thương lên tướng'}><Swords size={11} />{number(hero.heroDamage)}</span>
            <span title={en ? 'Damage to towers' : 'Sát thương lên trụ'}><TowerSigil />{number(hero.towerDamage)}</span>
          </div>
          <span className="ms-status" data-alive={hero.alive}>
            <i />{hero.disconnected ? (en ? 'Offline' : 'Mất kết nối') : hero.alive
              ? (en ? 'Alive' : 'Sống') : `${Math.max(1, Math.ceil(hero.respawnSec))}s`}
          </span>
        </div>
        <div className="ms-power"><PowerBar hero={hero} top={topPower} en={en} plain /></div>
      </div>
    </li>;
  };

  return <div className="ms-backdrop" data-testid="moba-rift-scoreboard" role="dialog" aria-modal="true"
    aria-label={en ? 'Grand Line Rift Scoreboard' : 'Bảng Điểm Grand Line Rift'} onClick={onClose}>
    <div className="ms-panel" data-short={short} onClick={event => event.stopPropagation()}>
      <header className="ms-header">
        <div className="ms-title">
          <span className="ms-eyebrow"><Swords size={12} />{en ? 'BATTLE REPORT' : 'THỐNG KÊ GIAO TRANH'}</span>
          <h2>{en ? map.nameEn : map.nameVi}</h2>
        </div>
        <div className="ms-match-score" aria-label={en ? 'Team kills' : 'Số mạng hai đội'}>
          <strong>{match.team1Kills}</strong><div><span>5 VS 5</span><b>{clock(match.elapsedSec)}</b></div><strong>{match.team2Kills}</strong>
        </div>
        <button type="button" className="ms-close" onClick={onClose} aria-label={en ? 'Close scoreboard' : 'Đóng bảng điểm'}>
          <X size={16} /><span>{en ? 'Close' : 'Đóng'}</span>{!touch && <kbd>Esc</kbd>}
        </button>
      </header>

      <div className="ms-economy" data-testid="moba-scoreboard-team-totals">
        <div className="ms-team-economy" data-team="1"><Anchor size={16} /><div><span>{en ? 'BLUE TEAM ECONOMY' : 'KINH TẾ ĐỘI XANH'}</span>
          <strong><Coins size={15} />{number(teams[0].gold)}<small>G</small></strong></div></div>
        <div className="ms-gold-balance">
          <span>{goldDiff === 0 ? (en ? 'EVEN ECONOMY' : 'KINH TẾ CÂN BẰNG') : (en ? 'GOLD ADVANTAGE' : 'LỢI THẾ VÀNG')}</span>
          <b data-team={goldDiff < 0 ? '2' : '1'}>{goldDiff === 0 ? '—' :
            `${goldDiff > 0 ? (en ? 'Blue' : 'Xanh') : (en ? 'Red' : 'Đỏ')} +${number(Math.abs(goldDiff))}`}</b>
        </div>
        <div className="ms-team-economy" data-team="2"><div><span>{en ? 'RED TEAM ECONOMY' : 'KINH TẾ ĐỘI ĐỎ'}</span>
          <strong>{number(teams[1].gold)}<small>G</small><Coins size={15} /></strong></div><Shield size={16} /></div>
        <div className="ms-economy-track" aria-hidden><i style={{ width: `${goldShare}%` }} /><i style={{ width: `${100 - goldShare}%` }} /></div>
      </div>

      <div className="ms-toolbar">
        <div className="ms-sort" role="group" aria-label={en ? 'Sort players' : 'Sắp xếp người chơi'}>
          <ArrowDownWideNarrow size={14} /><span>{en ? 'LEADERS' : 'DẪN ĐẦU'}</span>
          {sorts.map(option => <button key={option.id} type="button" aria-pressed={sort === option.id}
            data-testid={`scoreboard-sort-${option.id}`} onClick={() => setSort(option.id)}>
            {option.id === 'gold' ? <Coins size={12} /> : option.id === 'power' ? <Zap size={12} /> : <Trophy size={12} />}
            {en ? option.en : option.vi}
          </button>)}
        </div>
        <p>{sort === 'gold' ? goldHelp : sort === 'power'
          ? (en ? 'Estimated strength from hero, level, items and performance' : 'Sức mạnh ước tính từ tướng, cấp, đồ và thành tích')
          : (en ? 'Most kills first' : 'Nhiều hạ gục xếp trước')}</p>
      </div>

      <div className="ms-teams">
        {teams.map(team => <section className="ms-team" key={team.id} data-team={team.id} aria-label={team.id === 1 ? (en ? 'Blue team' : 'Đội xanh') : (en ? 'Red team' : 'Đội đỏ')}>
          <div className="ms-team-heading">
            <h3>{team.id === 1 ? <Anchor size={13} /> : <Shield size={13} />}
              {team.id === 1 ? (en ? 'BLUE TEAM' : 'ĐỘI XANH') : (en ? 'RED TEAM' : 'ĐỘI ĐỎ')}
              {match.localTeam === team.id && <span>{en ? 'YOUR TEAM' : 'ĐỘI BẠN'}</span>}
            </h3>
            <div title={en ? 'Standing towers · CS · Damage to heroes' : 'Trụ còn lại · Lính và quái · Sát thương lên tướng'}>
              <TowerSigil />{team.towers}<i />{team.cs} CS<i /><Swords size={11} />{number(team.damage)}
            </div>
          </div>
          <ol>{team.heroes.map(row)}</ol>
        </section>)}
      </div>

      <footer className="ms-footer">
        <div className="ms-surrender">
          {vote?.active ? <>
            <span><Flag size={13} />{en ? 'Surrender' : 'Đầu hàng'} {vote.yesUids.length}/{vote.requiredVotes} · {Math.ceil(vote.secondsRemaining)}s</span>
            <button type="button" data-testid="moba-surrender-yes-btn" disabled={yes} onClick={() => onSurrenderVote?.('yes')}>{en ? 'Yes' : 'Đồng ý'}</button>
            <button type="button" data-testid="moba-surrender-no-btn" disabled={no} onClick={() => onSurrenderVote?.('no')}>{en ? 'No' : 'Từ chối'}</button>
          </> : <button type="button" data-testid="moba-surrender-start-btn" disabled={match.elapsedSec < unlock}
            onClick={() => onSurrenderVote?.('yes')}>
            <Flag size={13} />{match.elapsedSec >= unlock ? (en ? 'Vote to surrender' : 'Bỏ phiếu đầu hàng')
              : (en ? `Unlocks in ${clock(unlock - match.elapsedSec)}` : `Mở đầu hàng sau ${clock(unlock - match.elapsedSec)}`)}
          </button>}
        </div>
        <PowerLegend en={en} plain />
      </footer>
    </div>
  </div>;
});
