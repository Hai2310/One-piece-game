import type { CSSProperties, ReactNode } from 'react';
import {
  MessageSquare,
  BookOpen, ChevronRight, Dumbbell, Eye, EyeOff, Film, Flame, Gift, LogIn, Map as MapIcon, Repeat2,
  Sparkles, Swords, Volume2, VolumeX, Wand2, ZoomIn, ZoomOut,
} from 'lucide-react';
import { FIGHTER_CATALOG, TOPUP_PACKAGES, type FighterId } from '../../../shared/economyCatalog';
import { SPIN_RANKS, SPIN_WHEELS } from '../../../shared/heroSpin';
import { SEA_TRACK, currentSeaEvent } from '../../../shared/seaEvents';
import { useI18n } from '../../i18n';
import {
  getCallName, getLocalizedFighterEpithet, getShortFighterName, isYoungerEdition,
} from '../../i18n/catalogLocalization';
import type { ClientUserProfile } from '../../network/LiveOpsClient';
import { CharacterPortrait, getCharacterPortraitSrc } from '../FighterEmblem';
import { LobbyMusicToggle } from '../LobbyMusicToggle';
import { siteFeedback } from '../../siteLinks';
import { eventGiftsReady } from '../events/ready';
import { ShellMark, timeLeft, useNow, useRewardLines } from '../events/seaUi';
import './lobby.css';

const STARTER = TOPUP_PACKAGES.find((p) => p.id === 'pack_diamonds_120')!;
const STARTER_HERO: FighterId = 'luffy_post_ts';

export interface LobbyTile {
  id: string;
  testId?: string;
  icon: ReactNode;
  label: string;
  /** Something short in the corner: a level, a count. */
  mark?: string;
  onOpen: () => void;
}

interface LobbyHudProps {
  profile: ClientUserProfile | null;
  heroId: FighterId;
  forms: number;
  squad: readonly FighterId[];
  muted: boolean;
  recording: boolean;
  hidden: boolean;
  onHide: () => void;
  onSquad: (index: number) => void;
  onInspect: () => void;
  onAwaken: () => void;
  onMoves: () => void;
  onRecord: () => void;
  onMute: () => void;
  onZoom?: (delta: number) => void;
  onTour?: () => void;
  onEvents: () => void;
  onWheel: () => void;
  onShop: () => void;
  onSignIn: () => void;
  level: { level: number; claimable: number; pct: number; goal: string; onOpen: () => void };
  tiles: readonly LobbyTile[];
  stage: { name: string; place: string; art: string; onPick: () => void };
  /** 0 while it is not known. */
  ping: number;
  online: number;
  modeName: string;
  onTrain: () => void;
  onRift: () => void;
  onModes: () => void;
  onBattle: () => void;
}

/** The lobby on a computer screen: hero on the left, the week and the doors on the right, the way into a match below. */
export function LobbyHud(p: LobbyHudProps) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const guest = !p.profile || p.profile.isGuest;
  const era = isYoungerEdition(p.heroId);
  const starterOpen = !guest && !p.profile?.firstTopUpPackagesUsed?.length && !p.profile?.ownedFighters.includes(STARTER_HERO);
  const pingTone = p.ping <= 0 ? 'none' : p.ping <= 60 ? 'good' : p.ping <= 130 ? 'fair' : 'bad';

  const tools = (
    <div className="lb-tools">
      {!p.hidden && <LobbyMusicToggle lang={lang} compact />}
      {!p.hidden && p.onTour && (
        <button type="button" data-testid="open-feature-tour-btn" onClick={p.onTour}><Wand2 /> {t('Hướng dẫn', 'Tour')}</button>
      )}
      {!p.hidden && <a href={siteFeedback(lang)} target="_blank" rel="noopener"><MessageSquare /> {t('Góp ý', 'Feedback')}</a>}
      <button type="button" className="lb-ico" onClick={p.onMute} aria-label={p.muted ? t('Bật âm thanh', 'Unmute') : t('Tắt âm thanh', 'Mute')}>
        {p.muted ? <VolumeX /> : <Volume2 />}
      </button>
      {p.onZoom && (
        <>
          <button type="button" className="lb-ico" onClick={() => p.onZoom?.(-0.14)} aria-label={t('Phóng to sảnh', 'Zoom in')}><ZoomIn /></button>
          <button type="button" className="lb-ico" onClick={() => p.onZoom?.(0.14)} aria-label={t('Thu nhỏ sảnh', 'Zoom out')}><ZoomOut /></button>
        </>
      )}
      <button type="button" onClick={p.onHide}>{p.hidden ? <Eye /> : <EyeOff />} {p.hidden ? t('Hiện bảng [H]', 'Show panels [H]') : t('Ngắm sảnh [H]', 'Just the view [H]')}</button>
    </div>
  );
  if (p.hidden) return <div className="lb">{tools}</div>;

  return (
    <div className="lb">
      <section className="lb-card lb-hero">
        <header>
          <CharacterPortrait id={p.heroId} alt="" className="lb-face" />
          <div>
            <p className="lb-tags">
              <i>{t('Hạng', 'Tier')} {FIGHTER_CATALOG[p.heroId]?.tier ?? 'S'}</i>
              <span>{t(`${p.forms} dạng`, `${p.forms} forms`)}</span>
              {era && <span>{t('Trước 2 năm', 'Pre-timeskip')}</span>}
            </p>
            <h2>{getShortFighterName(p.heroId, lang)}</h2>
            <small>{getLocalizedFighterEpithet(p.heroId, lang)}</small>
          </div>
        </header>
        <div className="lb-squad">
          <p><b>{t('Đội hình ra trận', 'Your crew')}</b><button type="button" onClick={() => p.onSquad(0)}>{t('Đổi tướng', 'Change')} <ChevronRight /></button></p>
          <ul>
            {p.squad.map((id, i) => (
              <li key={`${id}-${i}`}>
                <button type="button" onClick={() => p.onSquad(i)}>
                  <CharacterPortrait id={id} alt="" className="lb-mate" />
                  <span>{getCallName(id, lang)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" className="lb-gold" onClick={p.onInspect}><Sparkles /> {t('Dạng biến hình và bảng ngọc', 'Forms and rune board')}</button>
        <div className="lb-three">
          <button type="button" onClick={p.onAwaken}><Flame /> {t('Biến hình', 'Transform')}</button>
          <button type="button" onClick={p.onMoves}><BookOpen /> {t('Bảng chiêu', 'Moves')}</button>
          <button type="button" data-on={p.recording || undefined} onClick={p.onRecord}><Film /> {p.recording ? t('Lưu video', 'Save clip') : t('Quay [F9]', 'Record [F9]')}</button>
        </div>
      </section>

      {tools}

      <aside className="lb-side" aria-label={t('Sự kiện và tính năng', 'Events and features')}>
        <EventCard profile={p.profile} guest={guest} onOpen={guest ? p.onSignIn : p.onEvents} />
        {starterOpen && (
          <button type="button" className="lb-offer" data-testid="lobby-starter-offer" onClick={p.onShop}>
            <img src={getCharacterPortraitSrc(STARTER_HERO)} alt="" />
            <span>
              <b>{t('Nạp lần đầu nhận Luffy SS', 'First top-up: Luffy, tier SS')}</b>
              <small>
                {t(`Từ ${STARTER.priceVnd.toLocaleString('en-US')}đ, kèm ${STARTER.diamonds + STARTER.bonusDiamondsFirstTime} KC`,
                  `From $${STARTER.priceUsd}, with ${STARTER.diamonds + STARTER.bonusDiamondsFirstTime} gems`)}
              </small>
            </span>
            <ChevronRight />
          </button>
        )}
        <button type="button" className="lb-level" data-testid="dock-account-progression-btn" onClick={p.level.onOpen}>
          <i>{p.level.level}</i>
          <span>
            <b>{t('Cấp thuyền trưởng', 'Captain level')}</b>
            <small>{p.level.goal}</small>
            <u style={{ '--w': p.level.pct / 100 } as CSSProperties} />
          </span>
          {p.level.claimable > 0 && <em>{p.level.claimable}</em>}
        </button>
        <ul className="lb-tiles">
          {p.tiles.map((x) => (
            <li key={x.id}>
              <button type="button" data-testid={x.testId} onClick={x.onOpen}>
                {x.icon}
                <span>{x.label}</span>
                {x.mark && <i>{x.mark}</i>}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <WheelCard profile={p.profile} guest={guest} onOpen={guest ? p.onSignIn : p.onWheel} />

      <button type="button" className="lb-card lb-stage" data-testid="lobby-map-picker-btn" onClick={p.stage.onPick}>
        <img src={p.stage.art} alt="" />
        <span>
          <b>{p.stage.name}</b>
          <small>{p.stage.place}{p.online >= 20 ? ` · ${t(`${p.online} người đang online`, `${p.online} online`)}` : ''}</small>
        </span>
        <em data-testid="lobby-live-ping" data-tone={pingTone} title={t('Độ trễ tới máy chủ', 'Delay to the server')}>{p.ping > 0 ? `${p.ping} ms` : '…'}</em>
        <strong>{t('Đổi sân', 'Change')}</strong>
      </button>

      <div className="lb-go">
        {guest ? (
          <>
            <button type="button" className="lb-way" data-testid="lobby-sign-up" onClick={p.onSignIn}><LogIn /><span><b>{t('Đăng ký miễn phí', 'Sign up free')}</b><small>{t('Mở đấu 5v5, xếp hạng và quà', 'Opens 5v5, ranked and rewards')}</small></span></button>
            <button type="button" className="lb-start" data-start="true" data-testid="lobby-launch-training-btn" onClick={p.onTrain}><Dumbbell /> {t('ĐẤU TẬP NGAY', 'TRAIN NOW')}</button>
          </>
        ) : (
          <>
            <button type="button" className="lb-way" data-testid="lobby-launch-training-btn" onClick={p.onTrain}><Dumbbell /><span><b>{t('Phòng tập', 'Training')}</b><small>{t('Thử mọi tướng miễn phí', 'Try every hero for free')}</small></span></button>
            <button type="button" className="lb-way" data-testid="lobby-launch-moba-bot-demo" onClick={p.onRift}><MapIcon /><span><b>{t('5v5 với bot', '5v5 with bots')}</b><small>{t('Làm quen bản đồ', 'Learn the map')}</small></span></button>
            <button type="button" className="lb-way" onClick={p.onModes}><Repeat2 /><span><b>{t('Chọn chế độ', 'Choose a mode')}</b><small>{t('Đang chọn', 'Now')}: {p.modeName}</small></span></button>
            <button type="button" className="lb-start" data-start="true" onClick={p.onBattle}><Swords /> {t('VÀO TRẬN NGAY', 'BATTLE NOW')}</button>
          </>
        )}
      </div>
    </div>
  );
}

/** The way to the hero wheels: a small helm that turns, and what waits there today. */
function WheelCard({ profile, guest, onOpen }: { profile: ClientUserProfile | null; guest: boolean; onOpen: () => void }) {
  const { lang } = useI18n();
  const t = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const spins = guest ? undefined : profile?.spins;
  const full = spins && SPIN_RANKS.find((r) => spins.points[r] >= SPIN_WHEELS[r].points);
  const line = full
    ? t(`Đủ điểm: chọn một tướng ${full}`, `Points are full: pick an ${full} hero`)
    : guest || spins?.free
      ? t('Hôm nay có 1 lượt miễn phí', 'One free spin today')
      : t('Trúng tướng S, SS, SSS', 'Win S, SS and SSS heroes');
  return (
    <button type="button" className="lb-card lb-wheel" data-testid="lobby-wheel" data-ready={Boolean(full || guest || spins?.free) || undefined} onClick={onOpen}>
      <i><u /></i>
      <span><b>{t('Vòng quay tướng', 'Hero wheels')}</b><small>{line}</small></span>
      <ChevronRight />
    </button>
  );
}

function EventCard({ profile, guest, onOpen }: { profile: ClientUserProfile | null; guest: boolean; onOpen: () => void }) {
  const { lang } = useI18n();
  const isEn = lang === 'en';
  const t = (vi: string, en: string) => (isEn ? en : vi);
  const now = useNow(60_000);
  const rewardLines = useRewardLines();
  const event = currentSeaEvent(now);
  const earned = profile?.sea?.week === event.week ? profile.sea.earned : 0;
  const next = SEA_TRACK.find((s) => s.at > earned);
  const from = [...SEA_TRACK].reverse().find((s) => s.at <= earned)?.at ?? 0;
  const gift = next && rewardLines(next)[0];
  const ready = eventGiftsReady(profile).total;
  return (
    <button type="button" className="lb-event" data-testid="lobby-event-card" onClick={onOpen} style={{ '--a': event.theme.accent } as CSSProperties}>
      <img src={getCharacterPortraitSrc(event.stars[0])} alt="" />
      <small>{t('Sự kiện tuần', 'Event of the week')} · {t('còn', 'ends in')} {timeLeft(event.endsAt - now, isEn)}</small>
      <b>{isEn ? event.theme.nameEn : event.theme.nameVi}</b>
      <span><ShellMark /> ×2 · {isEn ? event.theme.ruleEn : event.theme.ruleVi}</span>
      {guest ? (
        <em><LogIn /> {t('Đăng ký miễn phí để nhận quà', 'Sign up free to collect')}</em>
      ) : ready > 0 ? (
        <em data-ready><Gift /> {t(`${ready} quà chờ nhận`, `${ready} ${ready > 1 ? 'gifts' : 'gift'} to collect`)}</em>
      ) : next && gift ? (
        <span className="lb-next">
          <u style={{ '--w': (earned - from) / (next.at - from) } as CSSProperties} />
          <small>{earned.toLocaleString('en-US')}/{next.at.toLocaleString('en-US')} · {gift.amount} {gift.label}</small>
        </span>
      ) : (
        <em>{t('Đã đi hết hải trình tuần này', 'This week’s voyage is complete')}</em>
      )}
    </button>
  );
}
