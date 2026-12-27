import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Crown, Medal, RefreshCw, Search, Skull, Trophy } from 'lucide-react';
import { formatBountyCompact, getBountyTierMeta } from '../../shared/combatConstants';
import { ALL_FIGHTER_IDS, type FighterId } from '../../shared/economyCatalog';
import { PEERLESS_MIN_POINTS, getHeroMasteryState, getMasteryName } from '../../shared/heroMastery';
import {
  boardPlayerId,
  type MasteryBoard,
  type MasteryBoardRow,
  type RankBoard,
  type RankBoardRow,
} from '../../shared/leaderboards';
import {
  RP_PER_STAR,
  TOP_RANK_NAME,
  TOP_RANK_SIZE,
  readRankedRp,
  readTopPlace,
  type RankedQueueMode,
} from '../../shared/rankedLadder';
import { getLocalizedFighterName, getShortFighterName } from '../i18n';
import { liveOpsClient, type ClientUserProfile, type LeaderboardEntry } from '../network/LiveOpsClient';
import { dispatchInspectPlayerProfile } from '../social/playerProfileClient';
import { CharacterPortrait } from './FighterEmblem';
import { RankEmblem, RankName, TOP_RANK_LOOK, rankBadgeSrc } from './RankEmblem';
import { MasteryBadge, MasteryProgress } from './heroes/MasteryBadge';

export type LeaderboardTab = 'RANK' | 'MASTERY' | 'BOUNTY';

export interface LeaderboardPanelProps {
  profile: ClientUserProfile | null;
  isEn: boolean;
  initialTab?: LeaderboardTab;
}

const REFRESH_MS = 30_000;

const TABS: readonly { id: LeaderboardTab; vi: string; en: string; Icon: typeof Trophy }[] = [
  { id: 'RANK', vi: 'Đấu hạng', en: 'Ranked', Icon: Trophy },
  { id: 'MASTERY', vi: 'Thông thạo tướng', en: 'Hero mastery', Icon: Medal },
  { id: 'BOUNTY', vi: 'Truy nã', en: 'Bounty', Icon: Skull },
];

const QUEUE_NAME: Record<RankedQueueMode, readonly [vi: string, en: string]> = {
  RANKED_3V3: ['5v5', '5v5'],
  TREASURE_RUSH_2V2: ['2v2', '2v2'],
  RANKED_1V1_TEAM_RELAY: ['1v1 tiếp sức', '1v1 relay'],
  RANKED_1V1: ['1v1', '1v1'],
};

/** Gold, silver and bronze for the first three. */
const MEDALS = ['#ffd65a', '#d9e6f7', '#eda56c'] as const;

/** Loads a board, again every half minute while it is on screen, and keeps the old rows when a reload fails. */
function useBoard<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T | null; failed: boolean }>({ key, data: null, failed: false });
  const [turn, setTurn] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let gone = false;
    const run = () =>
      loadRef.current().then(
        (data) => !gone && setState({ key, data, failed: false }),
        () => !gone && setState((old) => ({ key, data: old.key === key ? old.data : null, failed: true }))
      );
    void run();
    const timer = window.setInterval(() => {
      if (!document.hidden) void run();
    }, REFRESH_MS);
    return () => {
      gone = true;
      window.clearInterval(timer);
    };
  }, [key, turn]);
  const data = state.key === key ? state.data : null;
  const failed = state.key === key && state.failed;
  return { data, failed, reload: () => setTurn((n) => n + 1) };
}

/** One player of a board. The whole row opens the profile. */
const PlayerRow: React.FC<{
  place: number;
  target: string;
  username: string;
  heroId: FighterId;
  mine: boolean;
  isEn: boolean;
  isVip?: boolean;
  note: string;
  children: React.ReactNode;
}> = ({ place, target, username, heroId, mine, isEn, isVip = false, note, children }) => {
  const medal = MEDALS[place - 1];
  return (
    <li>
      <button
        type="button"
        data-testid={`board-row-${place}`}
        onClick={() => dispatchInspectPlayerProfile(target)}
        title={isEn ? `Open the profile of ${username}` : `Xem hồ sơ của ${username}`}
        className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl border px-2.5 py-1.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
          mine ? 'border-amber-300/80 bg-amber-500/15' : 'border-white/5 bg-white/[.03] hover:border-white/25 hover:bg-white/[.07]'
        }`}
        style={medal && !mine ? { borderColor: `${medal}55`, background: `linear-gradient(90deg, ${medal}26, rgba(255,255,255,.03) 55%)` } : undefined}
      >
        <span
          className="w-8 shrink-0 text-center font-display text-lg font-black tabular-nums"
          style={{ color: medal ?? (mine ? '#fde68a' : '#94a3b8') }}
        >
          {place}
        </span>
        <span className="h-11 w-9 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-slate-950">
          <CharacterPortrait id={heroId} className="h-full w-full" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-bold text-white">{username}</span>
            {isVip && <Crown aria-label="VIP" className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
            {mine && (
              <span className="shrink-0 rounded-full bg-amber-400 px-1.5 text-[10px] font-black leading-4 text-stone-950">
                {isEn ? 'You' : 'Bạn'}
              </span>
            )}
          </span>
          <span className="block truncate text-[11px] font-semibold text-slate-300">{note}</span>
        </span>
        {children}
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-colors group-hover:text-white max-sm:hidden" />
      </button>
    </li>
  );
};

const RowList: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <ol aria-label={label} className="flex flex-col gap-1.5 pr-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
    {children}
  </ol>
);

const Waiting: React.FC = () => (
  <div aria-hidden="true" className="flex flex-col gap-1.5">
    {Array.from({ length: 6 }, (_, i) => (
      <div key={i} className="h-[58px] animate-pulse rounded-xl bg-white/[.05]" style={{ animationDelay: `${i * 0.12}s` }} />
    ))}
  </div>
);

const Notice: React.FC<{ picture?: React.ReactNode; title: string; text: string; action?: React.ReactNode }> = ({ picture, title, text, action }) => (
  <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-8 text-center">
    {picture}
    <p className="font-display text-lg font-black text-white">{title}</p>
    <p className="max-w-md text-sm text-slate-300">{text}</p>
    {action}
  </div>
);

const Failed: React.FC<{ isEn: boolean; onRetry: () => void }> = ({ isEn, onRetry }) => (
  <Notice
    title={isEn ? 'The board did not load' : 'Chưa tải được bảng xếp hạng'}
    text={isEn ? 'Check your connection and try again.' : 'Bạn kiểm tra lại mạng rồi thử lần nữa nhé.'}
    action={
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-stone-950 hover:bg-amber-300"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        {isEn ? 'Try again' : 'Thử lại'}
      </button>
    }
  />
);

/** The first three with their hero, crest and name; a free place says so. Grows with the box around it. */
const Podium: React.FC<{ rows: readonly RankBoardRow[]; isEn: boolean }> = ({ rows, isEn }) => (
  <div className="flex items-end justify-center gap-2 pt-3 [@container(min-height:330px)_and_(max-height:429px)_and_(min-width:420px)]:[zoom:1.15] [@container(min-height:430px)_and_(min-width:420px)_and_(max-width:539px)]:[zoom:1.25] [@container(min-height:430px)_and_(min-width:540px)]:[zoom:1.5]">
    {[1, 0, 2].map((i) => {
      const row = rows[i];
      const first = i === 0;
      const frame = first ? 'h-[132px] w-[110px]' : 'h-[104px] w-[88px]';
      if (!row) {
        return (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-2 pb-10 opacity-70">
            <span className={`grid place-items-center rounded-t-[36px] rounded-b-xl border-2 border-dashed ${frame} font-display text-3xl font-black`} style={{ borderColor: `${MEDALS[i]}80`, color: MEDALS[i] }}>
              {i + 1}
            </span>
            <span className="text-xs font-bold text-slate-300">{isEn ? 'Still free' : 'Còn trống'}</span>
          </div>
        );
      }
      return (
        <button
          key={i}
          type="button"
          onClick={() => dispatchInspectPlayerProfile(row.playerId)}
          title={isEn ? `Open the profile of ${row.username}` : `Xem hồ sơ của ${row.username}`}
          className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <span className="relative">
            <span
              className={`block overflow-hidden rounded-t-[36px] rounded-b-xl border-2 bg-slate-950 transition-transform duration-300 group-hover:-translate-y-1 ${frame}`}
              style={{ borderColor: MEDALS[i], boxShadow: `0 0 ${first ? 30 : 16}px ${MEDALS[i]}66` }}
            >
              <CharacterPortrait id={row.showcaseFighterId} className="h-full w-full" />
            </span>
            <span
              className="absolute -left-2 -top-2 grid h-8 w-8 place-items-center rounded-full border-2 border-slate-950 font-display text-base font-black text-stone-950"
              style={{ background: MEDALS[i] }}
            >
              {i + 1}
            </span>
          </span>
          <span className={first ? '-mt-12' : '-mt-9'}>
            <RankEmblem rp={row.rp} topPlace={row.place} size={first ? 'lg' : 'md'} isEn={isEn} interactive={false} />
          </span>
          <RankName rp={row.rp} topPlace={row.place} isEn={isEn} px={first ? 20 : 15} className="max-w-full" />
          <span className={`mt-0.5 max-w-full truncate font-bold text-white ${first ? 'text-base' : 'text-sm'}`}>{row.username}</span>
        </button>
      );
    })}
  </div>
);

const RankTab: React.FC<{ profile: ClientUserProfile | null; isEn: boolean; board: RankBoard }> = ({ profile, isEn, board }) => {
  const { rows } = board;
  const myId = profile ? boardPlayerId(profile.uid) : '';
  const isMine = (row: RankBoardRow) => row.playerId === myId && row.username === profile?.username;
  const mine = rows.find(isMine);
  const myRp = readRankedRp(profile?.rankedRp) ?? 0;
  /** Points for the last free place, or to pass the player on place 50. */
  const bar = rows.length < TOP_RANK_SIZE ? board.minStars * RP_PER_STAR : rows[rows.length - 1].rp + 1;
  const missing = Math.max(1, Math.ceil((bar - myRp) / RP_PER_STAR));
  const standing = mine
    ? isEn
      ? `You hold place ${mine.place}. Keep winning to stay there.`
      : `Bạn đang giữ hạng ${mine.place}. Thắng tiếp để giữ vững vị trí nhé.`
    : profile?.isGuest !== false
      ? isEn
        ? 'Create an account and your name can enter the board.'
        : 'Tạo tài khoản để tên bạn được ghi lên bảng.'
      : myRp >= bar
        ? isEn
          ? 'You have the points. The board updates in a few seconds.'
          : 'Bạn đủ điểm rồi, bảng sẽ cập nhật trong vài giây.'
        : isEn
          ? `${missing} ★ more to enter the first ${TOP_RANK_SIZE}.`
          : `Còn ${missing} ★ nữa là vào ${TOP_RANK_SIZE} người đầu.`;

  if (rows.length === 0) {
    return (
      <Notice
        picture={<img src={rankBadgeSrc(TOP_RANK_LOOK)} alt="" className="h-52 w-52" />}
        title={isEn ? 'The throne of the Sea God is empty' : 'Ngôi Hải Thần đang bỏ trống'}
        text={
          isEn
            ? `Nobody has ${board.minStars} ★ yet. Win a few ranked matches and your name can lead this board.`
            : `Chưa ai đạt ${board.minStars} ★. Thắng vài trận đấu hạng là tên bạn có thể đứng đầu bảng này.`
        }
      />
    );
  }
  return (
    <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
      <div className="flex min-w-0 flex-col justify-between gap-3 lg:col-span-5 lg:min-h-0 lg:overflow-y-auto">
        <div className="lg:grid lg:min-h-[272px] lg:flex-1 lg:content-center lg:[container-type:size]">
          <Podium rows={rows} isEn={isEn} />
        </div>
        <div className="shrink-0 space-y-2">
          <div data-testid="rank-board-mine" className="flex items-center gap-3 rounded-2xl border border-cyan-300/30 bg-[#06182a]/90 px-3 py-2">
            <RankEmblem rp={myRp} topPlace={mine?.place} size="md" isEn={isEn} interactive={false} />
            <div className="min-w-0">
              <RankName rp={myRp} topPlace={mine?.place} isEn={isEn} px={18} sub="stars" align="left" />
              <p className="mt-0.5 text-xs font-semibold text-cyan-100">{standing}</p>
            </div>
          </div>
          <p className="px-1 text-[11px] font-medium leading-snug text-slate-300">
            {isEn
              ? `The first ${TOP_RANK_SIZE} carry the name ${TOP_RANK_NAME.en}. The board counts your best rank of all queues, from ${board.minStars} ★.`
              : `${TOP_RANK_SIZE} người đầu mang tên ${TOP_RANK_NAME.vi}. Bảng tính bậc cao nhất của bạn trong các chế độ, từ ${board.minStars} ★.`}
          </p>
        </div>
      </div>
      <div className="flex min-w-0 flex-col lg:col-span-7 lg:min-h-0">
        <RowList label={isEn ? 'Rank board' : 'Bảng xếp hạng'}>
          {rows.map((row) => (
            <PlayerRow
              key={row.place}
              place={row.place}
              target={row.playerId}
              username={row.username}
              heroId={row.showcaseFighterId}
              mine={isMine(row)}
              isEn={isEn}
              note={`${QUEUE_NAME[row.mode][isEn ? 1 : 0]} · ${row.rankedWins.toLocaleString('en-US')} ${isEn ? 'ranked wins' : 'trận thắng hạng'}`}
            >
              <RankName rp={row.rp} topPlace={row.place} isEn={isEn} px={15} align="left" className="w-[136px] shrink-0 max-sm:w-[112px]" />
              <RankEmblem rp={row.rp} topPlace={row.place} size="sm" isEn={isEn} animated={false} interactive={false} />
            </PlayerRow>
          ))}
          {rows.length < TOP_RANK_SIZE && (
            <li className="rounded-xl border border-dashed border-cyan-300/30 px-4 py-3 text-center text-xs font-semibold text-cyan-100">
              {isEn
                ? `${TOP_RANK_SIZE - rows.length} places are still free. ${board.minStars} ★ are enough to take one.`
                : `Còn ${TOP_RANK_SIZE - rows.length} chỗ trống. Chỉ cần ${board.minStars} ★ là có tên trên bảng.`}
            </li>
          )}
        </RowList>
      </div>
    </div>
  );
};

/** The heroes to choose from: those the player has mastery with first. */
const HeroPicker: React.FC<{
  profile: ClientUserProfile | null;
  isEn: boolean;
  value: FighterId;
  onChange: (id: FighterId) => void;
}> = ({ profile, isEn, value, onChange }) => {
  const lang = isEn ? 'en' : 'vi';
  const [query, setQuery] = useState('');
  const heroes = useMemo(() => {
    const points = (id: FighterId) => profile?.heroMastery?.[id]?.points ?? 0;
    return ALL_FIGHTER_IDS.map((id) => ({ id, points: points(id), name: getShortFighterName(id, lang), full: getLocalizedFighterName(id, lang) })).sort(
      (a, b) => b.points - a.points
    );
  }, [profile?.heroMastery, lang]);
  const wanted = query.trim().toLowerCase();
  const shown = wanted ? heroes.filter((h) => `${h.name} ${h.full}`.toLowerCase().includes(wanted)) : heroes;
  return (
    <div className="flex min-w-0 flex-col gap-2 lg:col-span-4 lg:min-h-0">
      <label className="flex shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-slate-950/70 px-3 py-2 focus-within:border-amber-300">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isEn ? 'Find a hero' : 'Tìm tướng'}
          aria-label={isEn ? 'Find a hero' : 'Tìm tướng'}
          className="w-full min-w-0 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
        />
      </label>
      <div
        role="group"
        aria-label={isEn ? 'Choose a hero' : 'Chọn tướng'}
        className="grid grid-cols-[repeat(auto-fill,minmax(68px,1fr))] content-start gap-x-1.5 gap-y-2 p-1 max-lg:max-h-60 max-lg:overflow-y-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
      >
        {shown.map((h) => (
          <button
            key={h.id}
            type="button"
            data-testid={`mastery-hero-${h.id}`}
            aria-pressed={h.id === value}
            title={h.full}
            onClick={() => onChange(h.id)}
            className="group relative min-w-0 cursor-pointer text-center focus:outline-none"
          >
            <span
              className={`block aspect-square overflow-hidden rounded-xl border-2 bg-slate-950 transition-colors group-focus-visible:border-white ${
                h.id === value ? 'border-amber-300 shadow-[0_0_16px_rgba(252,211,77,.55)]' : 'border-white/15 group-hover:border-white/50'
              }`}
            >
              <CharacterPortrait id={h.id} className="h-full w-full" />
            </span>
            {h.points > 0 && <MasteryBadge points={h.points} px={32} isEn={isEn} className="!absolute -right-1 -top-1" />}
            <span className={`mt-0.5 block truncate text-[10.5px] font-bold ${h.id === value ? 'text-amber-200' : 'text-slate-300'}`}>{h.name}</span>
          </button>
        ))}
        {shown.length === 0 && (
          <p className="col-span-full py-6 text-center text-xs text-slate-300">{isEn ? 'No hero has that name.' : 'Không có tướng nào tên như vậy.'}</p>
        )}
      </div>
    </div>
  );
};

const MasteryTab: React.FC<{
  profile: ClientUserProfile | null;
  isEn: boolean;
  heroId: FighterId;
  onHero: (id: FighterId) => void;
  board: MasteryBoard | null;
  failed: boolean;
  onRetry: () => void;
}> = ({ profile, isEn, heroId, onHero, board, failed, onRetry }) => {
  const lang = isEn ? 'en' : 'vi';
  const heroName = getShortFighterName(heroId, lang);
  const myId = profile ? boardPlayerId(profile.uid) : '';
  const isMine = (row: MasteryBoardRow) => row.playerId === myId && row.username === profile?.username;
  return (
    <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
      <HeroPicker profile={profile} isEn={isEn} value={heroId} onChange={onHero} />
      <div className="flex min-w-0 flex-col gap-2.5 lg:col-span-8 lg:min-h-0">
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-amber-300/25 bg-[#17122b]/80 px-3 py-2">
          <div className="flex items-center gap-3">
            <span className="h-16 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-amber-300/70 bg-slate-950">
              <CharacterPortrait id={heroId} className="h-full w-full" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-200">{isEn ? 'Best with' : 'Cao thủ'}</p>
              <p className="font-display text-xl font-black leading-tight text-white">{heroName}</p>
            </div>
          </div>
          <div className="min-w-[260px] flex-1">
            <MasteryProgress record={profile?.heroMastery?.[heroId]} isEn={isEn} />
          </div>
        </div>
        {failed && !board ? (
          <Failed isEn={isEn} onRetry={onRetry} />
        ) : !board ? (
          <Waiting />
        ) : board.rows.length === 0 ? (
          <Notice
            picture={<MasteryBadge points={PEERLESS_MIN_POINTS} px={132} isEn={isEn} />}
            title={isEn ? `Nobody leads with ${heroName} yet` : `Chưa ai dẫn đầu với ${heroName}`}
            text={
              isEn
                ? 'Play one online match with this hero and the first place is yours.'
                : 'Đấu online một trận bằng tướng này là bạn chiếm ngay hạng nhất.'
            }
          />
        ) : (
          <RowList label={isEn ? `Mastery of ${heroName}` : `Thông thạo ${heroName}`}>
            {board.rows.map((row) => {
              const level = getHeroMasteryState(row.points);
              return (
                <PlayerRow
                  key={row.place}
                  place={row.place}
                  target={row.playerId}
                  username={row.username}
                  heroId={row.showcaseFighterId}
                  mine={isMine(row)}
                  isEn={isEn}
                  note={
                    isEn
                      ? `${row.matches} matches · ${Math.round((100 * row.wins) / Math.max(1, row.matches))}% won`
                      : `${row.matches} trận · thắng ${Math.round((100 * row.wins) / Math.max(1, row.matches))}%`
                  }
                >
                  <span className="w-[150px] shrink-0 text-right max-sm:w-[96px]">
                    <span className="block truncate font-display text-sm font-black" style={{ color: level.accentHex, filter: 'brightness(1.35)' }}>
                      {getMasteryName(level, isEn ? 'en' : 'vi')}
                    </span>
                    <span className="block font-mono text-xs font-bold tabular-nums text-amber-200">{row.points.toLocaleString('en-US')}</span>
                  </span>
                  <MasteryBadge points={row.points} px={58} isEn={isEn} className="shrink-0" />
                </PlayerRow>
              );
            })}
          </RowList>
        )}
      </div>
    </div>
  );
};

const BountyTab: React.FC<{ profile: ClientUserProfile | null; isEn: boolean; rows: readonly LeaderboardEntry[] }> = ({ profile, isEn, rows }) => {
  const lang = isEn ? 'en' : 'vi';
  if (rows.length === 0) {
    return (
      <Notice
        picture={<Skull className="h-20 w-20 text-amber-300" strokeWidth={1.4} />}
        title={isEn ? 'No wanted posters yet' : 'Chưa có tờ truy nã nào'}
        text={isEn ? 'Fight one match and your name goes on the first poster.' : 'Đấu một trận là tên bạn lên tờ truy nã đầu tiên.'}
      />
    );
  }
  return (
    <RowList label={isEn ? 'Bounty board' : 'Bảng truy nã'}>
      {rows.map((row) => {
        const title = getBountyTierMeta(row.rankTier);
        return (
          <PlayerRow
            key={row.uid}
            place={row.rank}
            target={row.uid}
            username={row.username}
            heroId={row.showcaseFighterId}
            mine={row.uid === profile?.uid}
            isEn={isEn}
            isVip={row.isVip}
            note={isEn ? `${row.wins} wins in ${row.matchesPlayed} matches` : `Thắng ${row.wins} trong ${row.matchesPlayed} trận`}
          >
            <span className="w-[190px] shrink-0 text-right max-sm:w-[112px]">
              <span className="block truncate font-display text-base font-black tabular-nums text-amber-300">{formatBountyCompact(row.bountyElo, lang)}</span>
              <span className="block truncate text-[11px] font-bold" style={{ color: title.accentHex }}>
                {isEn ? title.titleEn : title.titleVi}
              </span>
            </span>
          </PlayerRow>
        );
      })}
    </RowList>
  );
};

/** Hero the mastery board opens with: the one the player masters best, else the one on their poster. */
function firstHero(profile: ClientUserProfile | null): FighterId {
  let best: FighterId = profile?.showcaseFighterId ?? 'luffy';
  let points = 0;
  for (const id of ALL_FIGHTER_IDS) {
    const mine = profile?.heroMastery?.[id]?.points ?? 0;
    if (mine > points) [best, points] = [id, mine];
  }
  return best;
}

/** Rank, hero mastery and bounty boards. Fills its parent on wide screens; the lists scroll inside. */
export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({ profile, isEn, initialTab = 'RANK' }) => {
  const [tab, setTab] = useState<LeaderboardTab>(initialTab);
  const [heroId, setHeroId] = useState<FighterId>(() => firstHero(profile));
  const { data, failed, reload } = useBoard<RankBoard | MasteryBoard | LeaderboardEntry[]>(
    tab === 'MASTERY' ? `MASTERY:${heroId}` : tab,
    () => (tab === 'RANK' ? liveOpsClient.fetchRankBoard() : tab === 'MASTERY' ? liveOpsClient.fetchMasteryBoard(heroId) : liveOpsClient.fetchLeaderboard())
  );
  const myPlace = readTopPlace(profile?.topRank);
  const glow = tab === 'RANK' ? '20,140,190' : tab === 'MASTERY' ? '130,70,220' : '190,110,20';
  return (
    <div
      data-testid="leaderboard-panel"
      data-tab={tab}
      className="flex h-full min-h-0 flex-col gap-3 rounded-2xl border border-white/10 p-3 max-lg:overflow-y-auto sm:p-4"
      style={{ background: `radial-gradient(ellipse 60% 70% at 22% 0%, rgba(${glow},.38), transparent 70%), linear-gradient(180deg, #0a1428, #060a16)` }}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label={isEn ? 'Boards' : 'Các bảng'} className="flex flex-wrap gap-1.5">
          {TABS.map(({ id, vi, en, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              data-testid={`board-tab-${id}`}
              onClick={() => setTab(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-sm font-black transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                tab === id ? 'border-amber-200 bg-gradient-to-b from-amber-200 to-amber-500 text-stone-950' : 'border-white/15 bg-slate-950/60 text-slate-200 hover:border-white/40 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {isEn ? en : vi}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          {tab === 'RANK' && myPlace !== null && (
            <span className="text-cyan-100">{isEn ? `Your place: ${myPlace}` : `Hạng của bạn: ${myPlace}`}</span>
          )}
          {tab === 'BOUNTY' && profile && (
            <span className="text-amber-200">
              {isEn ? 'Your bounty: ' : 'Truy nã của bạn: '}
              <b className="font-mono">{formatBountyCompact(profile.bountyElo, isEn ? 'en' : 'vi')}</b>
            </span>
          )}
          <button
            type="button"
            onClick={reload}
            aria-label={isEn ? 'Reload the board' : 'Tải lại bảng'}
            title={isEn ? 'Reload the board' : 'Tải lại bảng'}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-white/15 bg-slate-950/60 text-slate-200 hover:border-white/40 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {tab === 'MASTERY' ? (
        <MasteryTab
          profile={profile}
          isEn={isEn}
          heroId={heroId}
          onHero={setHeroId}
          board={data as MasteryBoard | null}
          failed={failed}
          onRetry={reload}
        />
      ) : failed && !data ? (
        <Failed isEn={isEn} onRetry={reload} />
      ) : !data ? (
        <Waiting />
      ) : tab === 'RANK' ? (
        <RankTab profile={profile} isEn={isEn} board={data as RankBoard} />
      ) : (
        <BountyTab profile={profile} isEn={isEn} rows={data as LeaderboardEntry[]} />
      )}
    </div>
  );
};
