import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Ban, Check, Lock, LogOut, RotateCcw, RotateCw, Search, X, ZoomIn, ZoomOut, Zap } from 'lucide-react';
import { MOBA_MAP_THEMES, MOBA_SUMMONER_SPELLS, MOBA_SUMMONER_SPELL_MAP } from '../../../shared/combatConstants';
import { DRAFT_LANE_MAP, type DraftLane } from '../../../shared/draftLanes';
import { FIGHTER_CATALOG, type FighterId, type SkinCatalogEntry } from '../../../shared/economyCatalog';
import { getHeroRole, HERO_ROLES, HERO_ROLE_META, type HeroRole } from '../../../shared/heroRoles';
import { MOBA_DRAFT_TURNS, canPickFighterInMobaDraft } from '../../../shared/mobaRules';
import { PETS_CATALOG, clampPetLevel, getPetById, type PetId } from '../../../shared/petsCatalog';
import type { MobaSummonerSpellId } from '../../../shared/protocol';
import type { StageArea } from '../../game/CameraRig';
import { skillArt } from '../../game/skillArt';
import { getCallName, getLocalizedFighterEpithet, getLocalizedPetName, getLocalizedSkinName, getShortFighterName, getShortSkinName, isYoungerEdition } from '../../i18n/catalogLocalization';
import { HeroStageArea } from '../../ui/HeroStageArea';
import { PetThumb, SpellIcon } from '../DraftIcons';
import { CharacterPortrait } from '../FighterEmblem';
import { RoleBadge, RoleIcon, roleTint } from '../heroes/HeroRoles';
import { RankEmblem } from '../RankEmblem';
import { RiftBuildInlinePanel } from '../RiftBuilds';
import { HeroKitSummary } from '../HeroKitSummary';
import { SkillTile } from '../SkillIcon';
import { SkinVisualThumbnail } from '../SkinVisualThumbnail';
import { PlayerTag } from '../TeamChat';
import { LaneBar, LaneIcon } from './LaneBar';
import './draft-hall.css';

export interface HallPlayer {
  uid: string;
  slot: number;
  team: 1 | 2;
  username: string;
  isBot: boolean;
  fighterId: FighterId;
  skinId: string;
  locked: boolean;
  rankedRp: number | null;
  topPlace: number | null;
  lane?: DraftLane;
  laneSet?: boolean;
  spellId?: MobaSummonerSpellId;
  petId?: string | null;
}

type Tab = 'hero' | 'skin' | 'spell' | 'pet' | 'build';

interface DraftHallProps {
  isEn: boolean;
  phase: 'BAN' | 'PICK';
  turnIndex: number;
  turnSlots: readonly number[];
  turnTeam: 1 | 2;
  seconds: number;
  blue: readonly HallPlayer[];
  red: readonly HallPlayer[];
  me: HallPlayer;
  bans: ReadonlyArray<{ team: 1 | 2; fighterId: FighterId }>;
  banned: readonly FighterId[];
  mates: readonly FighterId[];
  myTurn: boolean;
  /** Turn in which this player picks. */
  nextPick: number;
  mapTheme?: string;
  heroes: readonly FighterId[];
  playable: ReadonlySet<FighterId>;
  weeklyFree: readonly FighterId[];
  ownedHeroes: readonly FighterId[];
  search: string;
  onSearch: (text: string) => void;
  role: HeroRole | 'ALL';
  onRole: (role: HeroRole | 'ALL') => void;
  mineOnly: boolean;
  onMineOnly: (on: boolean) => void;
  /** Hero on the stage and its outfit. */
  shownHero: FighterId;
  skins: readonly SkinCatalogEntry[];
  skinId: string;
  onSkin: (skinId: string) => void;
  onSkinHover: (skinId: string) => void;
  banTarget: FighterId | null;
  onBanTarget: (hero: FighterId) => void;
  onBan: () => void;
  onPick: (hero: FighterId) => void;
  onLock: () => void;
  spellId: MobaSummonerSpellId;
  onSpell: (id: MobaSummonerSpellId) => void;
  petId: PetId | null;
  petLevels?: Partial<Record<string, number>>;
  ownedPets: ReadonlySet<string>;
  onPet: (id: PetId | null) => void;
  onLane: (lane: DraftLane | null) => void;
  onLeave: () => void;
  onRotate?: (yaw: number) => void;
  onZoom?: (delta: number) => void;
  onResetZoom?: () => void;
  onStageArea?: (area: StageArea | null) => void;
  /** Shows the hero of another seat on the stage for a moment. */
  onLookAt?: (hero: FighterId, skinId: string) => void;
  voice?: React.ReactNode;
}

const turnLength = (index: number) => MOBA_DRAFT_TURNS[index]?.durationSec ?? 60;

const Seat: React.FC<{ p: HallPlayer; me: boolean; rival: boolean; right: boolean; acting: boolean; phase: 'BAN' | 'PICK'; share: number; isEn: boolean; onLook?: () => void }> = ({ p, me, rival, right, acting, phase, share, isEn, onLook }) => {
  const lang = isEn ? 'en' : 'vi';
  const lane = p.lane ? DRAFT_LANE_MAP[p.lane] : null;
  const spell = p.spellId ? MOBA_SUMMONER_SPELL_MAP[p.spellId] : null;
  const pet = p.petId ? getPetById(p.petId as PetId) : null;
  // A rival's wish stays hidden until it is locked in.
  const hidden = rival && !p.locked;
  const state = p.locked
    ? getCallName(p.fighterId, lang)
    : acting
      ? phase === 'BAN' ? (isEn ? 'Banning…' : 'Đang cấm…') : isEn ? 'Picking…' : 'Đang chọn…'
      : hidden ? (isEn ? 'Waiting' : 'Chờ lượt') : `${isEn ? 'Wants' : 'Dự định'}: ${getCallName(p.fighterId, lang)}`;
  return (
    <li
      className="dh-seat"
      data-testid={`draft-participant-card-${p.slot}`}
      data-state={p.locked ? 'locked' : acting ? 'acting' : 'waiting'}
      data-me={me || undefined}
      data-right={right || undefined}
      style={{ '--lane': lane?.accent ?? '#64748b', '--share': share } as React.CSSProperties}
      onClick={hidden ? undefined : onLook}
    >
      <span className="dh-seat__art">
        {hidden ? <span className="dh-seat__unknown">?</span> : <CharacterPortrait key={p.fighterId} id={p.fighterId} className="h-full w-full" imgClassName="h-full w-full object-cover object-[50%_16%]" />}
      </span>
      <span className="dh-seat__shade" />
      <span className="dh-seat__text">
        <PlayerTag className="dh-seat__name" name={p.username} bot={p.isBot} />
        <b className="dh-seat__hero">{state}</b>
        <span className="dh-seat__kit">
          {p.lane && lane && <span className="dh-seat__lane" title={isEn ? lane.en : lane.vi}><LaneIcon lane={p.lane} /><i>{isEn ? lane.shortEn : lane.shortVi}</i></span>}
          {spell && <span title={isEn ? spell.nameEn : spell.nameVi}><SpellIcon id={spell.id} accentHex={spell.accentHex} size={24} /></span>}
          {pet && <span title={getLocalizedPetName(pet.id, pet.nameVi, lang)}><PetThumb modelPath={pet.modelPath} accentHex={pet.visual.accentHex} size={24} /></span>}
        </span>
      </span>
      {p.rankedRp !== null && <span className="dh-seat__rank"><RankEmblem rp={p.rankedRp} topPlace={p.topPlace} size="sm" isEn={isEn} showStars={false} /></span>}
      {p.locked && <span className="dh-seat__done"><Check strokeWidth={4} /></span>}
      {acting && <span className="dh-seat__time" />}
    </li>
  );
};

/**
 * Ban and pick of the 5v5 on a computer: the hero stands in the middle, each team fills one side, everything the
 * player can choose lies in the shelf below. Phones keep the older layout of `OnlineDraftOverlay`.
 */
export const DraftHall: React.FC<DraftHallProps> = (d) => {
  const { isEn, phase, me } = d;
  const lang = isEn ? 'en' : 'vi';
  const [tab, setTab] = useState<Tab>('hero');
  const [look, setLook] = useState<string | null>(null);
  const [spellLook, setSpellLook] = useState<string | null>(null);
  const drag = useRef<number | null>(null);
  const banning = phase === 'BAN' && d.myTurn && !me.locked;
  useEffect(() => { if (d.myTurn && !me.locked) { setTab('hero'); setLook(null); } }, [d.myTurn, d.turnIndex, me.locked]);
  // The clock runs on between two messages of the server.
  const [clock, setClock] = useState(d.seconds);
  useEffect(() => {
    setClock(d.seconds);
    const t = window.setInterval(() => setClock((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [d.seconds, d.turnIndex]);
  const share = Math.min(1, clock / turnLength(d.turnIndex));

  const seats = [...d.blue, ...d.red];
  const looked = look ? seats.find((p) => p.uid === look) : undefined;
  const hero = looked?.fighterId ?? d.shownHero;
  const entry = FIGHTER_CATALOG[hero] ?? FIGHTER_CATALOG.luffy;
  const role = getHeroRole(hero);
  const spell = MOBA_SUMMONER_SPELL_MAP[d.spellId];
  const pet = d.petId ? getPetById(d.petId) : null;
  const theme = MOBA_MAP_THEMES.find((m) => m.id === d.mapTheme);
  const crew = me.team === 1 ? d.blue : d.red;
  const pickable = (id: FighterId) => canPickFighterInMobaDraft(id, d.banned as FighterId[], d.mates as FighterId[]);
  const lockBlocked = !d.myTurn || !pickable(me.fighterId) || !d.playable.has(me.fighterId);
  const chosenSkin = d.skins.find((s) => s.id === d.skinId);
  const lookAt = (p: HallPlayer) => {
    const next = look === p.uid || p.uid === me.uid ? null : p.uid;
    setLook(next);
    if (next) d.onLookAt?.(p.fighterId, p.skinId); else d.onLookAt?.(d.shownHero, d.skinId);
  };

  const headline = me.locked
    ? isEn ? 'Locked in. Waiting for the others' : 'Đã khóa tướng. Chờ mọi người'
    : d.myTurn
      ? phase === 'BAN' ? (isEn ? 'Your turn: ban a hero' : 'Lượt của bạn: cấm một tướng') : isEn ? 'Your turn: pick your hero' : 'Lượt của bạn: chọn tướng'
      : `${d.turnTeam === 1 ? (isEn ? 'Blue team' : 'Đội Xanh') : isEn ? 'Red team' : 'Đội Đỏ'} ${phase === 'BAN' ? (isEn ? 'is banning' : 'đang cấm') : isEn ? 'is picking' : 'đang chọn'}`;
  const sub = !me.locked && !d.myTurn && d.nextPick > d.turnIndex
    ? isEn ? `You pick in turn ${d.nextPick + 1}. Line up a hero now` : `Bạn chọn ở lượt ${d.nextPick + 1}. Có thể chọn sẵn tướng ngay`
    : '';

  const tabs: ReadonlyArray<[Tab, string]> = [
    ['hero', isEn ? 'Heroes' : 'Tướng'], ['skin', isEn ? 'Outfits' : 'Trang phục'], ['spell', isEn ? 'Spells' : 'Bổ trợ'], ['pet', isEn ? 'Pets' : 'Linh vật'], ['build', isEn ? 'Build' : 'Lên đồ'],
  ];
  const testIds: Partial<Record<Tab, string>> = { hero: 'online-draft-tab-heroes', spell: 'online-draft-tab-loadout' };

  const side = (team: 1 | 2) => {
    const list = team === 1 ? d.blue : d.red, own = team === me.team, right = team === 2;
    return (
      <section className="dh-side" data-team={team} data-own={own || undefined} aria-label={team === 1 ? (isEn ? 'Blue team' : 'Đội Xanh') : isEn ? 'Red team' : 'Đội Đỏ'}>
        {own ? (
          <div className="dh-side__lanes">
            <p>{isEn ? 'Your lane' : 'Đường của bạn'}</p>
            <LaneBar compact isEn={isEn} team={crew} myUid={me.uid} onChoose={d.onLane} />
          </div>
        ) : (
          <div className="dh-side__lanes dh-side__lanes--rival">
            <p>{isEn ? 'Rivals' : 'Đối thủ'}</p>
            <span>{list.filter((p) => p.locked).length}/{list.length} {isEn ? 'locked in' : 'đã khóa tướng'}</span>
          </div>
        )}
        <ol>
          {list.map((p) => (
            <Seat key={p.slot} p={p} me={p.uid === me.uid} rival={!own} right={right} isEn={isEn} phase={phase} share={share}
              acting={!p.locked && d.turnSlots.includes(p.slot)} onLook={() => lookAt(p)} />
          ))}
        </ol>
      </section>
    );
  };

  const banSlot = (team: 1 | 2) => {
    const id = d.bans.find((b) => b.team === team)?.fighterId;
    return (
      <div className="dh-ban" data-team={team}>
        <span className="dh-ban__pic">
          {id ? <CharacterPortrait id={id} className="h-full w-full" /> : <Ban />}
          {id && <X className="dh-ban__x" strokeWidth={3} />}
        </span>
        <span className="dh-ban__text">
          <b>{team === 1 ? (isEn ? 'Blue team' : 'Đội Xanh') : isEn ? 'Red team' : 'Đội Đỏ'}</b>
          <small>{id ? `${isEn ? 'Banned' : 'Cấm'} ${getCallName(id, lang)}` : isEn ? 'No ban yet' : 'Chưa cấm tướng'}</small>
        </span>
      </div>
    );
  };

  const shelf = useMemo(() => d.heroes.map((id) => {
    const banned = d.banned.includes(id), taken = d.mates.includes(id), open = d.playable.has(id);
    const disabled = banning ? banned : me.locked || !open || banned || taken;
    return { id, banned, taken, open, disabled, tier: FIGHTER_CATALOG[id].tier, free: d.weeklyFree.includes(id) && !d.ownedHeroes.includes(id) };
  }), [d.heroes, d.banned, d.mates, d.playable, d.weeklyFree, d.ownedHeroes, banning, me.locked]);
  const chosen = banning ? d.banTarget : me.fighterId;

  return (
    <div data-testid="online-draft-screen" className="dh-root" data-phase={phase} data-myturn={(d.myTurn && !me.locked) || undefined}>
      <header className="dh-top" data-testid="moba-ban-pick-bar">
        <div className="dh-top__side">
          <button type="button" className="dh-leave" onClick={d.onLeave} title={isEn ? 'Leave the room' : 'Rời phòng'} aria-label={isEn ? 'Leave the room' : 'Rời phòng'}><LogOut /></button>
          {banSlot(1)}
        </div>
        <div className="dh-turn" aria-live="polite">
          <span className="dh-turn__clock" data-low={clock <= 5 || undefined} style={{ '--p': share } as React.CSSProperties}><b>{clock}</b></span>
          <div className="dh-turn__text">
            <h2>{headline}</h2>
            {sub ? <p>{sub}</p> : theme && <p>{isEn ? theme.nameEn : theme.nameVi}</p>}
          </div>
          <ol className="dh-track" aria-hidden="true">
            {MOBA_DRAFT_TURNS.map((t, i) => (
              <li key={i} data-team={t.team} data-state={i < d.turnIndex ? 'done' : i === d.turnIndex ? 'now' : 'next'} data-me={t.slots.includes(me.slot as never) || undefined}>
                {t.phase === 'BAN' ? <Ban /> : t.slots.map((s) => <i key={s} />)}
              </li>
            ))}
          </ol>
        </div>
        <div className="dh-top__side dh-top__side--right" data-testid="moba-banned-heroes-tray">{banSlot(2)}</div>
      </header>

      {side(1)}

      <main
        className="dh-stage"
        data-testid="online-draft-hero-3d-stage"
        onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (drag.current === null) return; d.onRotate?.((e.clientX - drag.current) * 0.014); drag.current = e.clientX; }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onWheel={(e) => d.onZoom?.(e.deltaY > 0 ? 0.14 : -0.14)}
      >
        <HeroStageArea onArea={d.onStageArea} className="dh-stage__area" />
        <span className="dh-stage__floor" aria-hidden="true" />
        <div className="dh-plate">
          <span className="dh-plate__line"><b className="dh-tier" data-tier={entry.tier}>{entry.tier}</b><RoleBadge role={role} isEn={isEn} />{looked && <em>{isEn ? 'Looking at' : 'Đang xem'} {looked.username.replace('[BOT] ', '')}</em>}</span>
          <h3>{getShortFighterName(hero, lang)}</h3>
          <p>{getLocalizedFighterEpithet(hero, lang)}</p>
          <ul className="dh-stats">
            {([[isEn ? 'Health' : 'Máu', entry.combatStats.baseHp, 2000, '#4ade80'], [isEn ? 'Attack' : 'Công', entry.combatStats.attackPower, 200, '#fb7185'], [isEn ? 'Critical' : 'Chí mạng', `${entry.combatStats.critRatePct}%`, 40, '#38bdf8']] as const).map(([label, value, max, color]) => (
              <li key={label}><span>{label}</span><i style={{ '--v': Math.min(1, parseFloat(String(value)) / max), '--c': color } as React.CSSProperties} /><b>{value}</b></li>
            ))}
          </ul>
        </div>
        <div className="dh-moves">
          {(['U_neutral', 'I_neutral', 'O_ult'] as const).map((slot, i) => (
            <span key={slot} data-ult={i === 2 || undefined}><SkillTile art={skillArt(hero, 0, slot)} size={i === 2 ? 54 : 46}><span className="dh-moves__none">{'QER'[i]}</span></SkillTile><kbd>{'QER'[i]}</kbd></span>
          ))}
        </div>
        <div className="dh-kit" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => setTab('spell')} title={isEn ? 'Change spell' : 'Đổi bổ trợ'}>
            <SpellIcon id={spell.id} accentHex={spell.accentHex} size={38} /><span><small>{isEn ? 'Spell [F]' : 'Bổ trợ [F]'}</small><b>{isEn ? spell.nameEn : spell.nameVi}</b></span>
          </button>
          <button type="button" onClick={() => setTab('pet')} title={isEn ? 'Change pet' : 'Đổi linh vật'}>
            {pet ? <PetThumb modelPath={pet.modelPath} accentHex={pet.visual.accentHex} size={38} /> : <span className="dh-kit__none">–</span>}
            <span><small>{isEn ? 'Pet' : 'Linh vật'}</small><b>{pet ? getLocalizedPetName(pet.id, pet.nameVi, lang) : isEn ? 'None' : 'Không mang'}</b></span>
          </button>
          <button type="button" onClick={() => setTab('skin')} title={isEn ? 'Change outfit' : 'Đổi trang phục'}>
            <span className="dh-kit__skin"><CharacterPortrait id={d.shownHero} className="h-full w-full" /></span>
            <span><small>{isEn ? 'Outfit' : 'Trang phục'}</small><b>{chosenSkin ? getShortSkinName(chosenSkin, lang) : isEn ? 'Original' : 'Mặc định'}</b></span>
          </button>
        </div>
        <div className="dh-view" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => d.onRotate?.(-0.6)} title={isEn ? 'Turn left' : 'Xoay trái'}><RotateCcw /></button>
          <button type="button" onClick={() => d.onRotate?.(0.6)} title={isEn ? 'Turn right' : 'Xoay phải'}><RotateCw /></button>
          <button type="button" onClick={() => d.onZoom?.(-0.2)} title={isEn ? 'Closer' : 'Phóng to'}><ZoomIn /></button>
          <button type="button" onClick={() => d.onZoom?.(0.2)} title={isEn ? 'Further away' : 'Thu nhỏ'}><ZoomOut /></button>
        </div>
        {d.voice && <div className="dh-voice" onPointerDown={(e) => e.stopPropagation()}>{d.voice}</div>}
        <div className="dh-go" onPointerDown={(e) => e.stopPropagation()}>
          {banning ? (
            <button type="button" className="dh-lock dh-lock--ban" data-testid="draft-ban-btn" disabled={!d.banTarget || d.banned.includes(d.banTarget)} onClick={d.onBan}>
              <Ban /><span>{d.banTarget ? `${isEn ? 'Ban' : 'Cấm'} ${getCallName(d.banTarget, lang)}` : isEn ? 'Choose a hero to ban' : 'Chọn tướng để cấm'}</span>
            </button>
          ) : (
            <button type="button" className="dh-lock" data-testid="draft-lock-in-btn" data-done={me.locked || undefined} disabled={me.locked || lockBlocked} onClick={d.onLock}>
              {me.locked ? <Check /> : d.myTurn ? <Zap /> : <Lock />}
              <span>{me.locked ? (isEn ? 'Locked in' : 'Đã khóa tướng') : !d.myTurn ? (isEn ? 'Wait for your turn' : 'Chờ đến lượt bạn') : lockBlocked ? (isEn ? 'Choose another hero' : 'Hãy chọn tướng khác') : isEn ? `Lock in ${getCallName(me.fighterId, lang)}` : `Khóa ${getCallName(me.fighterId, lang)}`}</span>
            </button>
          )}
        </div>
      </main>

      {side(2)}

      <section className="dh-dock">
        <div className="dh-dock__bar">
          <div className="dh-tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={testIds[id]} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
          {tab === 'hero' && (
            <div className="dh-filter">
              <div className="dh-roles" role="group" aria-label={isEn ? 'Hero type' : 'Kiểu tướng'}>
                {(['ALL', ...HERO_ROLES] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={d.role === r} style={roleTint(r)} onClick={() => d.onRole(d.role === r ? 'ALL' : r)}
                    title={r === 'ALL' ? (isEn ? 'All types' : 'Mọi kiểu') : isEn ? HERO_ROLE_META[r].en : HERO_ROLE_META[r].vi}
                    aria-label={r === 'ALL' ? (isEn ? 'All types' : 'Mọi kiểu') : isEn ? HERO_ROLE_META[r].en : HERO_ROLE_META[r].vi}><RoleIcon role={r} /></button>
                ))}
              </div>
              <button type="button" className="dh-mine" aria-pressed={d.mineOnly} title={isEn ? 'Only heroes I can play' : 'Chỉ hiện tướng của tôi'} onClick={() => d.onMineOnly(!d.mineOnly)}>{isEn ? 'Mine' : 'Của tôi'}</button>
              <label className="dh-search"><Search aria-hidden="true" /><input value={d.search} onChange={(e) => d.onSearch(e.target.value)} placeholder={isEn ? 'Find a hero' : 'Tìm tướng'} aria-label={isEn ? 'Find a hero' : 'Tìm tướng'} /></label>
            </div>
          )}
        </div>
        <div className="dh-shelf" data-tab={tab}>
          {tab === 'hero' && shelf.map((h) => (
            <button key={h.id} type="button" className="dh-hero" data-testid={`draft-hero-${h.id}`} disabled={h.disabled} aria-pressed={chosen === h.id}
              data-banned={h.banned || undefined} data-closed={(!banning && !h.open) || undefined} title={getShortFighterName(h.id, lang)}
              onClick={() => { setLook(null); if (banning) d.onBanTarget(h.id); else d.onPick(h.id); }}>
              <span className="dh-hero__pic">
                <CharacterPortrait id={h.id} className="h-full w-full" imgClassName="h-full w-full object-cover object-[50%_10%]" />
                <b className="dh-tier" data-tier={h.tier}>{h.tier}</b>
                {h.banned ? <Ban className="dh-hero__mark" /> : h.taken ? <i className="dh-hero__taken">{isEn ? 'Taken' : 'Đã chọn'}</i> : !banning && !h.open ? <Lock className="dh-hero__lock" /> : h.free ? <i className="dh-hero__free">Free</i> : null}
              </span>
              <span className="dh-hero__name">{getCallName(h.id, lang)}{isYoungerEdition(h.id) && <em>{isEn ? 'Early' : 'Thuở đầu'}</em>}</span>
            </button>
          ))}
          {tab === 'hero' && shelf.length === 0 && <p className="dh-empty">{isEn ? 'No hero fits this filter.' : 'Không có tướng nào khớp bộ lọc.'}</p>}
          {tab === 'skin' && d.skins.map((s) => (
            <button key={s.id} type="button" className="dh-card dh-card--skin" disabled={me.locked} aria-pressed={d.skinId === s.id} onPointerEnter={() => d.onSkinHover(s.id)} onClick={() => d.onSkin(s.id)} title={getLocalizedSkinName(s.id, s.name, lang)}>
              <SkinVisualThumbnail skin={s} fighterId={d.shownHero} size="md" active={d.skinId === s.id} className="!h-[92px] !w-full" />
              <b>{getShortSkinName(s, lang)}</b>
            </button>
          ))}
          {tab === 'spell' && (
            <div className="dh-spells" onPointerLeave={() => setSpellLook(null)}>
              {MOBA_SUMMONER_SPELLS.map((s) => (
                <button key={s.id} type="button" className="dh-card" data-testid={`online-draft-spell-${s.id}`} aria-pressed={d.spellId === s.id}
                  onPointerEnter={() => setSpellLook(s.id)} onFocus={() => setSpellLook(s.id)} onClick={() => d.onSpell(s.id)}>
                  <SpellIcon id={s.id} accentHex={s.accentHex} size={42} />
                  <span><b style={{ color: s.accentHex }}>{isEn ? s.nameEn : s.nameVi}</b><small>{isEn ? 'Cooldown' : 'Hồi'} {s.cooldownSec}s</small></span>
                </button>
              ))}
              {(() => {
                const s = MOBA_SUMMONER_SPELLS.find((x) => x.id === (spellLook ?? d.spellId));
                return s ? <p className="dh-note"><b style={{ color: s.accentHex }}>{isEn ? s.nameEn : s.nameVi}</b>{isEn ? s.descEn : s.descVi}</p> : null;
              })()}
            </div>
          )}
          {tab === 'pet' && (
            <button type="button" className="dh-card" data-testid="online-draft-pet-none" aria-pressed={d.petId === null} onClick={() => d.onPet(null)}>
              <span className="dh-kit__none">–</span><span><b>{isEn ? 'No pet' : 'Không mang linh vật'}</b><small>{isEn ? 'Go into battle alone' : 'Ra trận một mình'}</small></span>
            </button>
          )}
          {tab === 'pet' && PETS_CATALOG.map((p) => {
            const own = d.ownedPets.has(p.id);
            return (
              <button key={p.id} type="button" className="dh-card" data-testid={`online-draft-pet-${p.id}`} disabled={!own} aria-pressed={d.petId === p.id} onClick={() => d.onPet(p.id)}>
                <PetThumb modelPath={p.modelPath} accentHex={p.visual.accentHex} size={46} dim={!own} />
                <span><b style={{ color: p.visual.accentHex }}>{getLocalizedPetName(p.id, p.nameVi, lang)}<i>{own ? `Lv.${clampPetLevel(d.petLevels?.[p.id] ?? 1)}` : isEn ? 'Not owned' : 'Chưa có'}</i></b><small>{isEn ? p.buffSummaryEn : p.buffSummaryVi}</small></span>
              </button>
            );
          })}
          {tab === 'build' && <div className="dh-build"><RiftBuildInlinePanel key={me.fighterId} hero={me.fighterId} en={isEn} compact /><HeroKitSummary hero={me.fighterId} en={isEn} /></div>}
        </div>
      </section>
    </div>
  );
};
