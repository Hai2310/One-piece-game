import { ArrowLeftRight, Backpack, Check, ChevronDown, Eraser, Pencil, Plus, RotateCcw, ShoppingCart, Star, X } from 'lucide-react';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent } from 'react';
import { MOBA_ITEM_MAP, MOBA_MAP_CONFIG, MOBA_PARTS, type MobaItemSpec } from '../../../shared/combatConstants';
import type { FighterId } from '../../../shared/economyCatalog';
import { itemEffects } from '../../../shared/itemEffects';
import { finished, isPart, recipe, workshop } from '../../../shared/mobaWorkshop';
import { ultimateCooldownSeconds, ultimateSpec } from '../../../shared/ultimateTargeting';
import { getLocalizedFighterName } from '../../i18n';
import { MobaItemArtSvg } from '../MobaItemArtwork';
import { buyPlan, goldLeft, goldLeftForSet } from './buyPlan';
import { bagRows, passiveRows, shortName, statRows, TAB, TABS, tierOf, type ShopTab } from './itemInfo';
import { EMPTY_SLOT, GEAR, jungleSuggestion, PRESET_TITLES, recommendedPreset, slotAfter, useLoadout } from './loadouts';
import { RecipeTree } from './RecipeTree';
import './armory.css';

export interface ArmoryProps {
  /** `match`: buying with the gold of a running match. `plan`: composing a set before one. */
  mode: 'match' | 'plan';
  hero: FighterId;
  en: boolean;
  onClose: () => void;
  onBuy?: (itemId: string, sellSlotIndex?: number) => void;
  gold?: number;
  items?: readonly string[];
  inBase?: boolean;
  remote?: boolean;
  busy?: boolean;
  mapName?: string;
  formIndex?: number;
  snake?: boolean;
  haste?: number;
  initialSlot?: number;
}

const SLOTS = MOBA_MAP_CONFIG.economy.maxItemSlots;
const NONE: readonly string[] = [];
const DRAG = 'application/x-rift-item';
const num = (n: number) => Math.max(0, Math.floor(n)).toLocaleString('en-US');
const Gold = ({ n }: { n: number }) => <span className="arm-gold">{num(n)}</span>;
const tint = (item?: MobaItemSpec) => ({ '--hue': item?.accentHex ?? '#5fd8ff' }) as CSSProperties;
const byCost = (a: MobaItemSpec, b: MobaItemSpec) => a.cost - b.cost;
const SHELVES = TABS.filter((t) => t.id !== 'ALL').map((t) => ({
  ...t, items: t.id === 'PART' ? [...MOBA_PARTS] : GEAR.filter((i) => i.category === t.id).sort(byCost),
}));

const Pips = ({ have }: { have: number }) => (
  <span className="arm-pips" aria-label={`${have}/3`}>{[0, 1, 2].map((i) => <i key={i} data-on={i < have || undefined} />)}</span>
);

interface TileProps {
  id: string; en: boolean; selected: boolean; owned: number; have: number; slot: number;
  /** `all`: the gold covers the rest of it. `step`: it covers the next part. */
  reach: 'all' | 'step' | 'none' | 'plan';
  placing: boolean; quiet: boolean;
  onPick: (id: string) => void; onBuy: (id: string) => void;
}
const Tile = memo(function Tile({ id, en, selected, owned, have, slot, reach, placing, quiet, onPick, onBuy }: TileProps) {
  const item = MOBA_ITEM_MAP[id];
  const tab = quiet ? -1 : undefined;
  const click = (fn: (id: string) => void) => (e: MouseEvent<HTMLElement>) => { if (quiet) e.currentTarget.blur(); fn(id); };
  return (
    <div className="arm-tile" style={tint(item)} data-tier={tierOf(item).id} data-selected={selected || undefined}
      data-reach={reach} data-placing={(placing && !isPart(id)) || undefined} data-testid={`moba-shop-item-${id}`}>
      <button type="button" tabIndex={tab} className="arm-tile-main" title={en ? item.nameEn : item.nameVi}
        draggable={!isPart(id)} onDragStart={(e) => { e.dataTransfer.setData(DRAG, id); e.dataTransfer.effectAllowed = 'copyMove'; }}
        onClick={click(onPick)} onDoubleClick={placing ? undefined : click(onBuy)}>
        <span className="arm-tile-art"><MobaItemArtSvg itemId={id} className="arm-img" /></span>
        <b>{shortName(item, en)}</b>
        <span className="arm-tile-stats">
          {statRows(item.stats, en).slice(0, 3).map(({ key, name, value, Icon, hue }) => (
            <span key={key} title={name} style={{ color: hue }}><Icon aria-label={name} />{value.slice(1)}</span>
          ))}
        </span>
        <span className="arm-tile-foot"><Gold n={item.cost} />{have > 0 && <Pips have={have} />}</span>
      </button>
      {owned > 0 && <i className="arm-badge arm-badge-own"><Check aria-hidden />{owned > 1 ? owned : ''}</i>}
      {slot >= 0 && <i className="arm-badge arm-badge-slot">{en ? 'Slot' : 'Ô'} {slot + 1}</i>}
      {!placing && (reach === 'all' || reach === 'step') && (
        <button type="button" tabIndex={-1} className="arm-tile-buy" data-testid={`moba-buy-btn-${id}`} onClick={click(onBuy)}
          title={reach === 'all' ? (en ? 'Buy now' : 'Mua ngay') : (en ? 'Buy the next part' : 'Mua nguyên liệu kế tiếp')}><ShoppingCart aria-hidden /></button>
      )}
    </div>
  );
});

/** What a click does while composing: fill `slot` with the next item clicked, or drop `hand` in the next slot clicked. */
type Compose = { slot: number } | { hand: string } | null;

const ArmoryView = memo(function ArmoryView({
  mode, hero, en, onClose, onBuy, gold = 0, items = NONE, inBase = false, remote = false, busy = false, mapName,
  formIndex = 0, snake = false, haste = 0, initialSlot = 0,
}: ArmoryProps) {
  const match = mode === 'match';
  const t = (vi: string, english: string) => (en ? english : vi);
  const set = useLoadout(hero);
  const { gear } = set;
  const [tab, setTab] = useState<ShopTab>('ALL');
  const [picked, setPicked] = useState<string | null>(null);
  const [compose, setCompose] = useState<Compose>(match ? null : { slot: initialSlot });
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [strip, setStrip] = useState<'plan' | 'bag'>('plan');
  const [sheet, setSheet] = useState(false);
  const [over, setOver] = useState<number | null>(null);
  const [toast, setToast] = useState<{ name: string; seq: number } | null>(null);
  const shelf = useRef<HTMLDivElement>(null);

  const trade = match && (inBase || remote) && !busy;
  const wealth = trade ? gold : 0;
  const plan = useMemo(() => buyPlan(gear, items, wealth), [gear, items, wealth]);
  const nextStep = plan.steps[0] ?? plan.short?.step ?? null;
  const slot = compose && 'slot' in compose ? compose.slot : null;
  const hand = compose && 'hand' in compose ? compose.hand : null;
  const planned = gear.filter((id) => id !== EMPTY_SLOT);
  const chosen = picked ?? (slot !== null && !match ? gear[slot] : nextStep?.goal) ?? planned[0];
  const item = MOBA_ITEM_MAP[chosen] ?? MOBA_ITEM_MAP[planned[0]] ?? GEAR[0];
  const built = finished(items);
  const names = PRESET_TITLES[en ? 0 : 1];
  const suited = (i: number) => i === recommendedPreset(hero) || i === jungleSuggestion(hero);

  const buyAll = (steps: readonly { id: string }[]) => { for (const s of steps) onBuy?.(s.id); };

  // Report an item only once the match really hands it over, then go back to following the set.
  const before = useRef(items);
  useEffect(() => {
    const had = [...before.current];
    before.current = items;
    let made: string | undefined;
    for (const id of items) {
      const at = had.indexOf(id);
      if (at >= 0) had.splice(at, 1);
      else if (!isPart(id)) made = id;
    }
    if (!made) return;
    setToast({ name: shortName(MOBA_ITEM_MAP[made], en), seq: Date.now() });
    setPicked((p) => (p === made ? null : p));
  }, [items, en]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1700);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!match) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (compose || presetsOpen) { setCompose(null); setPresetsOpen(false); } else onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [match, compose, presetsOpen, onClose]);

  useEffect(() => { shelf.current?.scrollTo({ top: 0 }); }, [tab]);

  // Tiles are memoised, so what they call has to stay the same function between renders.
  const act = useRef({ pick: (_id: string) => {}, buy: (_id: string) => {} });
  useLayoutEffect(() => {
    act.current = {
      pick: (id) => {
        setPicked(id);
        setSheet(true);
        if (slot === null || isPart(id)) return;
        setCompose({ slot: slotAfter(set.place(slot, id), slot) });
      },
      buy: (id) => {
        if (!trade) return;
        setPicked(id);
        if (isPart(id)) { if (!workshop(MOBA_ITEM_MAP[id], items).blocked && gold >= MOBA_ITEM_MAP[id].cost) onBuy?.(id); return; }
        buyAll(buyPlan([id], items, gold).steps);
      },
    };
  });
  const pick = useCallback((id: string) => act.current.pick(id), []);
  const buy = useCallback((id: string) => act.current.buy(id), []);

  const quietly = (fn: () => void) => (e: MouseEvent<HTMLElement>) => { if (match) e.currentTarget.blur(); fn(); };
  const keyTab = match ? -1 : undefined;

  const onSlot = (i: number) => {
    if (hand) { set.place(i, hand); setCompose(null); setPicked(hand); return; }
    if (compose || !match || gear[i] === EMPTY_SLOT) { setCompose({ slot: i }); setPicked(null); return; }
    setPicked(gear[i]);
    setSheet(true);
  };
  /** Takes the item out of the set only; one that is already bought stays in the bag. */
  const takeOut = (i: number) => {
    if (picked === gear[i]) setPicked(null);
    set.remove(i);
    if (compose || !match) setCompose({ slot: i });
  };
  const dropOn = (i: number) => ({
    onDragOver: (e: DragEvent) => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(i); } },
    onDragLeave: () => setOver((o) => (o === i ? null : o)),
    onDrop: (e: DragEvent) => {
      const id = e.dataTransfer.getData(DRAG);
      setOver(null);
      if (!id || !MOBA_ITEM_MAP[id] || isPart(id)) return;
      e.preventDefault();
      set.place(i, id);
      setPicked(id);
    },
  });

  // ---- the item on the right -------------------------------------------------------------------
  const tier = tierOf(item);
  const kind = TAB[isPart(item.id) ? 'PART' : item.category];
  const order = workshop(item, items);
  const ownedAt = items.indexOf(item.id);
  const one = isPart(item.id) ? null : buyPlan([item.id], items, wealth);
  const inPlan = gear.indexOf(item.id);
  let cta: { text: React.ReactNode; run: (() => void) | null; tone?: string };
  if (!match) cta = { text: '', run: null };
  else if (!trade) cta = { text: t('Về nhà chính để mua', 'Return to base to buy'), run: null };
  else if (isPart(item.id)) {
    if (ownedAt >= 0) cta = { text: t('Đã có trong túi', 'Already in the bag'), run: null };
    else if (built.length >= SLOTS) cta = { text: t('Đã đủ 6 món', 'All 6 slots are full'), run: null };
    else if (order.blocked) cta = { text: t('Túi nguyên liệu đầy (3/3)', 'Part bag full (3/3)'), run: null };
    else if (gold < item.cost) cta = { text: <>{t('Thiếu', 'Short')} <Gold n={item.cost - gold} /></>, run: null };
    else cta = { text: <>{t('Mua', 'Buy')} <Gold n={item.cost} /></>, run: () => onBuy?.(item.id) };
  } else if (order.bootsConflict) cta = { text: t('Đã mang một đôi giày', 'Boots already worn'), run: null };
  else if (order.jungleConflict) cta = { text: t('Đã có đồ đi rừng', 'Jungle item already owned'), run: null };
  else if (built.length >= SLOTS) cta = { text: t('Đủ 6 món · bán bớt để đổi', 'Slots full · sell one first'), run: null };
  else if (ownedAt >= 0) cta = { text: t('Đã có trong túi', 'Already owned'), run: null, tone: 'own' };
  else if (one!.stuck) cta = { text: t('Bán bớt nguyên liệu thừa', 'Sell a spare part first'), run: null };
  else if (!one!.steps.length) cta = { text: <>{t('Thiếu', 'Short')} <Gold n={one!.short?.gold ?? 0} /></>, run: null };
  else {
    const { steps, forged, cost } = one!;
    const verb = forged.length ? (order.missing.length ? t('Mua ngay', 'Buy now') : t('Ghép ngay', 'Forge now'))
      : steps.length > 1 ? t(`Mua ${steps.length} nguyên liệu`, `Buy ${steps.length} parts`)
      : `${t('Mua', 'Buy')} ${shortName(MOBA_ITEM_MAP[steps[0].id], en)}`;
    cta = { text: <>{verb} <Gold n={cost} /></>, run: () => buyAll(steps), tone: forged.length ? 'forge' : 'part' };
  }

  const ult = ultimateSpec(hero, formIndex, snake);
  const spent = recipe(item.id).reduce((n, id) => n + (items.includes(id) ? MOBA_ITEM_MAP[id].stats.cdrPct ?? 0 : 0), 0);
  const cooldown = (h: number) => ultimateCooldownSeconds(ult, Math.max(0, h)).toFixed(1);
  const passives = passiveRows(item, en);
  const stats = statRows(item.stats, en);
  const totals = match ? bagRows(items.map((id) => MOBA_ITEM_MAP[id]), en) : [];
  const setCost = match ? goldLeftForSet(gear, items) : gear.reduce((n, id) => n + (MOBA_ITEM_MAP[id]?.cost ?? 0), 0);
  const parts = items.map((id, i) => ({ id, i })).filter((x) => isPart(x.id));
  const shelves = tab === 'ALL' ? SHELVES : SHELVES.filter((s) => s.id === tab);

  return (
    <div className="arm" data-testid="moba-item-shop-modal" data-moba-shop="true" data-mode={mode} data-strip={strip}
      data-sheet={sheet || undefined} role="dialog" aria-modal="true"
      aria-label={match ? t('Cửa hàng trang bị (6 ô)', 'Armory (6 slots)') : t('Soạn bộ đồ 5vs5', '5v5 gear sets')}>
      <section className="arm-box">
        <header className="arm-head">
          <span className="arm-crest" aria-hidden><Backpack /></span>
          <div className="arm-title">
            <h2>{match ? t('Kho trang bị', 'Armory') : t('Soạn bộ đồ', 'Gear sets')}</h2>
            {match ? (
              <p>
                {mapName && <span className="arm-map">{mapName}</span>}
                <span className="arm-place" data-testid="moba-shop-base-status" data-ok={inBase || remote || undefined}>
                  {inBase ? t('Đang ở nhà chính', 'In base') : remote ? t('Mua từ xa', 'Remote shop') : t('Về nhà chính để mua', 'Return to base to buy')}
                </span>
              </p>
            ) : <p>{getLocalizedFighterName(hero, en ? 'en' : 'vi')} · {t('vào trận sẽ gợi ý mua theo bộ này', 'the match suggests what to buy from this set')}</p>}
          </div>
          {match && <div className="arm-purse" data-testid="moba-shop-gold"><Gold n={gold} /></div>}
          <button type="button" tabIndex={keyTab} autoFocus={!match} className="arm-x" data-testid="moba-shop-close-btn" aria-label={t('Đóng', 'Close')} onClick={quietly(onClose)}>
            <X aria-hidden /><kbd>Esc</kbd>
          </button>
        </header>

        {/* ---- the set being composed ---- */}
        <aside className="arm-plan" data-composing={compose ? '' : undefined}>
          <div className="arm-plan-head">
            <button type="button" tabIndex={keyTab} className="arm-preset" data-testid="moba-shop-presets-btn" aria-expanded={presetsOpen}
              onClick={quietly(() => setPresetsOpen(!presetsOpen))}>
              <small>{t('Bộ đồ đang dùng', 'Current set')}</small>
              <b>{names[set.active]}{suited(set.active) && <Star className="arm-star" aria-label={t('hợp tướng này', 'suits this hero')} />}</b>
              <ChevronDown aria-hidden />
            </button>
            {match && (
              <button type="button" tabIndex={-1} className="arm-pen" data-testid="moba-shop-edit-builds-btn" data-on={compose ? '' : undefined}
                onClick={quietly(() => { setPresetsOpen(false); setCompose(compose ? null : { slot: 0 }); })}>
                {compose ? <Check aria-hidden /> : <Pencil aria-hidden />}{compose ? t('Xong', 'Done') : t('Soạn', 'Edit')}
              </button>
            )}
          </div>

          <ol className="arm-slots" onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}>
            {gear.map((id, i) => {
              const spec = MOBA_ITEM_MAP[id];
              if (!spec) {
                return (
                  <li key={i} data-empty="" data-target={(slot === i || over === i) || undefined} data-open={hand ? '' : undefined} {...dropOn(i)}>
                    <button type="button" tabIndex={keyTab} data-testid={`moba-plan-slot-${i}`} onClick={quietly(() => onSlot(i))}>
                      <em>{i + 1}</em>
                      <span className="arm-slot-art arm-slot-plus"><Plus aria-hidden /></span>
                      <span className="arm-slot-text">
                        <b>{hand ? t('Đặt vào đây', 'Put it here') : slot === i ? t('Chọn món bên phải', 'Pick an item') : t('Thêm món', 'Add an item')}</b>
                        <small>{t('Ô trống', 'Empty slot')}</small>
                      </span>
                    </button>
                  </li>
                );
              }
              const have = items.includes(id);
              const goal = match && !have && nextStep?.goal === id;
              const left = match ? goldLeft(id, items) : spec.cost;
              return (
                <li key={i} style={tint(spec)} data-own={have || undefined} data-goal={goal || undefined}
                  data-target={(slot === i || over === i) || undefined} data-open={hand ? '' : undefined} {...dropOn(i)}>
                  <button type="button" tabIndex={keyTab} data-testid={`moba-plan-slot-${i}`} title={en ? spec.nameEn : spec.nameVi}
                    draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG, id); e.dataTransfer.effectAllowed = 'move'; }}
                    onClick={quietly(() => onSlot(i))}>
                    <em>{i + 1}</em>
                    <span className="arm-slot-art"><MobaItemArtSvg itemId={id} className="arm-img" />{have && <Check className="arm-tick" aria-hidden />}</span>
                    <span className="arm-slot-text">
                      <b>{shortName(spec, en)}</b>
                      {have ? <small className="arm-ok">{t('Đã có', 'Owned')}</small>
                        : <small>{match && <Pips have={recipe(id).filter((p) => items.includes(p)).length} />}<Gold n={left} /></small>}
                    </span>
                    {slot === i ? <span className="arm-slot-tag">{t('Chọn món', 'Pick one')}</span>
                      : hand ? <span className="arm-slot-tag">{t('Đặt vào', 'Put here')}</span>
                      : goal ? <span className="arm-slot-tag arm-slot-now">{t('Mua tiếp', 'Next')}</span> : null}
                  </button>
                  <button type="button" tabIndex={keyTab} className="arm-slot-x" data-testid={`moba-plan-remove-${i}`}
                    title={t('Bỏ khỏi bộ đồ', 'Take out of the set')} aria-label={t(`Bỏ ${shortName(spec, en)} khỏi bộ đồ`, `Take ${shortName(spec, en)} out of the set`)}
                    onClick={quietly(() => takeOut(i))}><X aria-hidden /></button>
                </li>
              );
            })}
          </ol>

          {presetsOpen && (
            <ul className="arm-presets">
              {names.map((name, i) => (
                <li key={name}>
                  <button type="button" tabIndex={keyTab} data-testid={`moba-shop-preset-chip-${i}`} data-on={set.active === i || undefined}
                    onClick={quietly(() => { set.use(i); setPresetsOpen(false); setPicked(null); })}>
                    <b>{name}{suited(i) && <Star className="arm-star" aria-hidden />}</b>
                    <PresetIcons gear={set.sets[i]} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="arm-plan-foot">
            <p>{!planned.length ? t('Bộ đồ đang trống', 'The set is empty')
              : match ? (setCost ? <>{t('Đủ bộ cần thêm', 'Set needs')} <Gold n={setCost} /></> : t('Bộ đồ đã đủ', 'The set is complete'))
              : <>{planned.length < SLOTS ? t(`${planned.length}/${SLOTS} món`, `${planned.length}/${SLOTS} items`) : t('Cả bộ', 'Full set')} <Gold n={setCost} /></>}</p>
            {!set.saved && <p className="arm-warn">{t('Trình duyệt không cho lưu bộ đồ', 'This browser cannot store the set')}</p>}
            {match ? (
              <button type="button" tabIndex={-1} className="arm-cta" data-testid="moba-shop-buy-set" disabled={!plan.steps.length}
                onClick={quietly(() => { setPicked(null); buyAll(plan.steps); })}>
                {!trade ? t('Về nhà chính để mua', 'Return to base')
                  : plan.steps.length ? <><ShoppingCart aria-hidden />{plan.forged.length
                      ? t(`Mua ${plan.forged.length} món`, `Buy ${plan.forged.length} now`)
                      : t(`Mua ${plan.steps.length} nguyên liệu`, `Buy ${plan.steps.length} ${plan.steps.length === 1 ? 'part' : 'parts'} now`)} <Gold n={plan.cost} /></>
                  : plan.stuck ? t('Bán bớt nguyên liệu thừa', 'Sell a spare part')
                  : plan.short ? <>{t('Thiếu', 'Short')} <Gold n={plan.short.gold} /></>
                  : planned.length ? t('Đã đủ bộ', 'Complete') : t('Chọn món trước', 'Pick items first')}
              </button>
            ) : (
              <button type="button" className="arm-cta" data-testid="rift-build-save-btn" onClick={onClose}><Check aria-hidden />{t('Dùng bộ này', 'Use this set')}</button>
            )}
          </div>
        </aside>

        {/* ---- the shelves ---- */}
        <main className="arm-shop">
          {compose ? (
            <div className="arm-hint" role="status">
              <span>
                {hand ? <>{t('Chọn ô cho', 'Choose a slot for')} <b>{shortName(MOBA_ITEM_MAP[hand], en)}</b></>
                  : <>{t('Bấm một món để đặt vào', 'Click an item to put it in')} <b>{t(`ô ${slot! + 1}`, `slot ${slot! + 1}`)}</b><small>{t('hoặc kéo thả vào ô bất kỳ', 'or drag it onto any slot')}</small></>}
              </span>
              {planned.length > 0 && (
                <button type="button" tabIndex={keyTab} data-testid="moba-plan-clear" onClick={quietly(() => { set.clear(); setPicked(null); setCompose({ slot: 0 }); })}>
                  <Eraser aria-hidden />{t('Bỏ hết', 'Clear')}
                </button>
              )}
              {!set.isDefault && <button type="button" tabIndex={keyTab} onClick={quietly(set.reset)}><RotateCcw aria-hidden />{t('Về bộ gốc', 'Reset')}</button>}
              {match && <button type="button" tabIndex={-1} onClick={quietly(() => setCompose(null))}>{t('Xong', 'Done')}</button>}
            </div>
          ) : null}
          <nav className="arm-tabs">
            {TABS.map(({ id, vi, en: english, Icon, hue }) => (
              <button key={id} type="button" tabIndex={keyTab} data-testid={`moba-shop-cat-${id}`} data-on={tab === id || undefined}
                style={{ '--hue': hue } as CSSProperties} onClick={quietly(() => setTab(id))}><Icon aria-hidden /><span>{t(vi, english)}</span></button>
            ))}
          </nav>
          <div className="arm-shelf" ref={shelf}>
            {shelves.map(({ id: shelfId, vi, en: english, Icon, hue, items: list }) => (
              <section key={shelfId} style={{ '--hue': hue } as CSSProperties}>
                {tab === 'ALL' && <h3><Icon aria-hidden />{t(vi, english)}<i>{list.length}</i></h3>}
                <div className="arm-grid">
                  {list.map(({ id, cost }) => {
                    const bag = workshop(MOBA_ITEM_MAP[id], items);
                    const left = goldLeft(id, items);
                    const reach = !match ? 'plan' : !trade || bag.blocked ? 'none'
                      : isPart(id) ? (gold >= cost ? 'all' : 'none')
                      : gold >= left ? 'all' : gold >= (bag.missing.length ? bag.next.cost : bag.price) ? 'step' : 'none';
                    return (
                      <Tile key={id} id={id} en={en} selected={item.id === id} owned={items.filter((x) => x === id).length}
                        have={isPart(id) || items.includes(id) ? 0 : bag.parts.length - bag.missing.length} slot={gear.indexOf(id)}
                        reach={reach} placing={slot !== null} quiet={match} onPick={pick} onBuy={buy} />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </main>

        {/* ---- the chosen item ---- */}
        <aside className="arm-detail" data-testid="moba-shop-detail" style={tint(item)}>
          <button type="button" tabIndex={keyTab} className="arm-sheet-x" aria-label={t('Đóng', 'Close')} onClick={quietly(() => setSheet(false))}><X aria-hidden /></button>
          <div className="arm-detail-body" key={item.id}>
            <div className="arm-name" data-tier={tier.id}>
              <span><i>{en ? tier.en : tier.vi}</i>{!isPart(item.id) && <><kind.Icon aria-hidden />{t(kind.vi, kind.en)}</>}</span>
              <h3>{shortName(item, en)}</h3>
            </div>
            <RecipeTree item={item} en={en} items={match ? items : undefined} next={match ? order.missing[0] : null} focusable={!match} onPick={(id) => setPicked(id)}
              onBuyPart={match ? (id) => onBuy?.(id) : undefined}
              canBuyPart={(id) => trade && gold >= MOBA_ITEM_MAP[id].cost && !order.blocked && !workshop(MOBA_ITEM_MAP[id], items).blocked} />
            <ul className="arm-stats">
              {stats.map(({ key, name, value, Icon, hue }) => (
                <li key={key} style={{ '--hue': hue } as CSSProperties}><Icon aria-hidden /><b>{value}</b><span>{name}</span></li>
              ))}
            </ul>
            {passives.map(({ key, name, text, Icon, hue }) => (
              <div key={key} className="arm-passive" style={{ '--hue': hue } as CSSProperties}><Icon aria-hidden /><p><b>{name}</b>{text}</p></div>
            ))}
            {match && Boolean(item.stats.cdrPct || spent) && ownedAt < 0 && (
              <p className="arm-ult"><b>R</b>{t('hồi chiêu', 'cooldown')} {cooldown(haste)}s → <strong>{cooldown(haste - spent + (item.stats.cdrPct ?? 0))}s</strong></p>
            )}
            {!isPart(item.id) && (
              <details className="arm-more">
                <summary>{t('Công dụng chi tiết', 'How it works')}</summary>
                {itemEffects(item, en).map((line) => <p key={line}>{line}</p>)}
              </details>
            )}
          </div>
          <div className="arm-detail-foot">
            {match && (
              <button type="button" tabIndex={-1} className="arm-cta" data-testid="moba-shop-detail-buy" data-tone={cta.tone} disabled={!cta.run} onClick={quietly(() => cta.run?.())}>{cta.text}</button>
            )}
            <div className="arm-foot-row">
              {!isPart(item.id) && (
                <button type="button" tabIndex={keyTab} data-testid="moba-shop-add-to-set" data-on={hand === item.id || undefined}
                  onClick={quietly(() => { setSheet(false); setStrip('plan'); setCompose(hand === item.id ? (match ? null : { slot: 0 }) : { hand: item.id }); })}>
                  <ArrowLeftRight aria-hidden />{inPlan >= 0 ? t(`Ô ${inPlan + 1} · đổi ô`, `Slot ${inPlan + 1} · move`) : t('Cho vào bộ đồ', 'Add to set')}
                </button>
              )}
              {match && ownedAt >= 0 && (
                <button type="button" tabIndex={-1} className="arm-sell" data-testid="moba-shop-sell" disabled={!trade} onClick={quietly(() => onBuy?.(item.id, ownedAt))}>
                  {t('Bán', 'Sell')} <Gold n={Math.round(item.cost * 0.7)} />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* ---- what the hero carries ---- */}
        {match && (
          <footer className="arm-bag">
            <h3><Backpack aria-hidden />{t('Túi đồ', 'Bag')}<i>{built.length}/{SLOTS}</i></h3>
            <div className="arm-bag-row">
              {Array.from({ length: SLOTS }, (_, i) => {
                const id = built[i];
                const spec = id ? MOBA_ITEM_MAP[id] : undefined;
                if (!spec) return <span key={i} className="arm-cell" data-testid={`moba-equipped-slot-${i}`}>{i + 1}</span>;
                return (
                  <button key={`${i}${id}`} type="button" tabIndex={-1} className="arm-cell" data-testid={`moba-equipped-slot-${i}`} data-on={item.id === id || undefined}
                    style={tint(spec)} title={`${en ? spec.nameEn : spec.nameVi} · ${t('bấm để xem hoặc bán', 'click to view or sell')}`} onClick={quietly(() => { setPicked(id); setSheet(true); })}>
                    <MobaItemArtSvg itemId={id} className="arm-img" />
                  </button>
                );
              })}
              <span className="arm-bag-gap" aria-hidden />
              {[0, 1, 2].map((i) => {
                const spec = parts[i] && MOBA_ITEM_MAP[parts[i].id];
                if (!spec) return <span key={i} className="arm-cell arm-cell-part" />;
                return (
                  <button key={spec.id} type="button" tabIndex={-1} className="arm-cell arm-cell-part" style={tint(spec)} data-on={item.id === spec.id || undefined}
                    title={en ? spec.nameEn : spec.nameVi} onClick={quietly(() => { setPicked(spec.id); setSheet(true); })}><MobaItemArtSvg itemId={spec.id} className="arm-img" /></button>
                );
              })}
            </div>
            <ul className="arm-totals">
              {totals.map(({ key, name, value, Icon, hue }) => <li key={key} title={name} style={{ color: hue }}><Icon aria-label={name} />{value}</li>)}
              {!totals.length && <li className="arm-dim">{t('Chưa có trang bị nào', 'Nothing equipped yet')}</li>}
            </ul>
          </footer>
        )}

        {match && (
          <div className="arm-switch">
            {(['plan', 'bag'] as const).map((s) => (
              <button key={s} type="button" tabIndex={-1} data-on={strip === s || undefined} onClick={quietly(() => setStrip(s))}>{s === 'plan' ? t('Bộ đồ', 'Set') : t('Túi', 'Bag')}</button>
            ))}
          </div>
        )}

        {toast && <div key={toast.seq} className="arm-toast" role="status"><Check aria-hidden />{t('Đã trang bị', 'Equipped')} <b>{toast.name}</b></div>}
      </section>
    </div>
  );
});

function PresetIcons({ gear }: { gear: readonly string[] }) {
  return <span>{gear.map((id, i) => (id === EMPTY_SLOT ? <i key={i} className="arm-img arm-none" /> : <MobaItemArtSvg key={id} itemId={id} className="arm-img" />))}</span>;
}

/**
 * The gear shop of a match and, before one, the place to compose sets.
 * The match pushes new snapshots many times a second; only real changes in gold or bag reach the view.
 */
export function Armory(props: ArmoryProps) {
  const live = useRef(props);
  useLayoutEffect(() => { live.current = props; });
  const onBuy = useCallback((id: string, index?: number) => live.current.onBuy?.(id, index), []);
  const onClose = useCallback(() => live.current.onClose(), []);
  const key = (props.items ?? NONE).join();
  const items = useMemo(() => (key ? key.split(',') : NONE), [key]);
  return <ArmoryView {...props} items={items} gold={Math.floor(props.gold ?? 0)} onBuy={onBuy} onClose={onClose} />;
}
