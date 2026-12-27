import { Check, Hammer } from 'lucide-react';
import { useId, type CSSProperties } from 'react';
import { MOBA_ITEM_MAP, type MobaItemSpec } from '../../../shared/combatConstants';
import { isPart, recipe } from '../../../shared/mobaWorkshop';
import { MobaItemArtSvg } from '../MobaItemArtwork';
import { goldLeft, madeFrom } from './buyPlan';
import { shortName, statRows } from './itemInfo';
import { GEAR } from './loadouts';

const G = ({ n }: { n: number }) => <span className="arm-gold">{n.toLocaleString('en-US')}</span>;
const hue = (item: MobaItemSpec) => ({ '--hue': item.accentHex }) as CSSProperties;

/** Where the three parts sit, in percent of the width. */
const X = [17, 50, 83];
/** Parts rise to the hammer in the middle, and the finished item leaves it upwards. */
const branch = (x: number) => (x === 50 ? 'M50 100 L50 46' : `M${x} 100 C${x} 66 ${50 + (x - 50) * 0.35} 70 50 46`);

export interface RecipeTreeProps {
  item: MobaItemSpec;
  /** What is in the bag; left out where nothing can be owned yet (planning before a match). */
  items?: readonly string[];
  /** The part the shop would buy next. */
  next?: string | null;
  /** Buys one part. Without it the parts only show their price. */
  onBuyPart?: (id: string) => void;
  canBuyPart?: (id: string) => boolean;
  onPick: (id: string) => void;
  focusable?: boolean;
  en: boolean;
}

/** The recipe drawn as a tree: finished item on top, forging fee in the middle, three parts below. */
export function RecipeTree({ item, items = [], next, onBuyPart, canBuyPart, onPick, focusable, en }: RecipeTreeProps) {
  const uid = useId().replace(/:/g, '');
  const tab = focusable ? undefined : -1;
  const pick = (id: string) => (e: { currentTarget: HTMLElement }) => {
    if (!focusable) e.currentTarget.blur();
    onPick(id);
  };

  if (isPart(item.id)) {
    const made = madeFrom(item.id, GEAR);
    return (
      <div className="arm-tree arm-tree-up" data-testid="moba-shop-tree" style={hue(item)}>
        <div className="arm-tree-title">{en ? `Builds into ${made.length} items` : `Ghép được ${made.length} món`}</div>
        <div className="arm-made">
          {made.map((id) => {
            const m = MOBA_ITEM_MAP[id];
            return (
              <button key={id} type="button" tabIndex={tab} onClick={pick(id)} title={`${en ? m.nameEn : m.nameVi} · ${m.cost} G`}
                className="arm-made-item" style={hue(m)} data-own={items.includes(id) || undefined}>
                <MobaItemArtSvg itemId={id} className="arm-img" />
              </button>
            );
          })}
        </div>
        <svg className="arm-wire arm-wire-one" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M50 100 L50 0" className="arm-wire-on" /><path d="M50 100 L50 0" className="arm-wire-flow" />
        </svg>
        <div className="arm-node arm-node-top" data-own={items.includes(item.id) || undefined}><MobaItemArtSvg itemId={item.id} className="arm-img" /></div>
      </div>
    );
  }

  const parts = recipe(item.id);
  const done = items.includes(item.id);
  const own = parts.map((id) => done || items.includes(id));
  const ready = own.every(Boolean);
  const paid = done ? item.cost : item.cost - goldLeft(item.id, items);
  const fee = item.cost - parts.reduce((n, id) => n + MOBA_ITEM_MAP[id].cost, 0);
  const planning = !onBuyPart;

  return (
    <div className="arm-tree" data-testid="moba-shop-tree" data-ready={ready || undefined} style={hue(item)}>
      <div className="arm-node arm-node-top" data-own={done || undefined}>
        <span className="arm-rays" aria-hidden />
        <MobaItemArtSvg itemId={item.id} className="arm-img" />
        {done && <Check className="arm-tick" aria-hidden />}
      </div>
      <div className="arm-graph">
        <svg className="arm-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={`${uid}g`} gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="0">
              <stop offset="0" stopColor="#ffb627" /><stop offset="1" stopColor="#fff3b8" />
            </linearGradient>
          </defs>
          <path d="M50 46 L50 0" className="arm-wire-back" />
          {X.map((x) => <path key={x} d={branch(x)} className="arm-wire-back" />)}
          <path d="M50 46 L50 0" className={ready ? 'arm-wire-on' : 'arm-wire-off'} stroke={ready ? `url(#${uid}g)` : undefined} />
          {ready && <path d="M50 46 L50 0" className="arm-wire-flow" />}
          {X.map((x, i) => (
            <path key={x} d={branch(x)} className={own[i] ? 'arm-wire-on' : 'arm-wire-off'} stroke={own[i] ? `url(#${uid}g)` : undefined} />
          ))}
          {X.map((x, i) => own[i] && <path key={x} d={branch(x)} className="arm-wire-flow" style={{ animationDelay: `${i * -0.3}s` }} />)}
        </svg>
        <span className="arm-hub" title={en ? 'Forging fee' : 'Phí ghép'}><Hammer aria-hidden /><G n={fee} /></span>
      </div>
      <div className="arm-parts">
        {parts.map((id, i) => {
          const part = MOBA_ITEM_MAP[id];
          const stat = statRows(part.stats, en)[0];
          return (
            <div key={id} className="arm-part" data-own={(!planning && own[i]) || undefined} data-next={(!done && next === id) || undefined} style={hue(part)}>
              <button type="button" tabIndex={tab} className="arm-node" onClick={pick(id)} title={en ? 'See what it builds into' : 'Xem ghép được những món nào'}>
                <MobaItemArtSvg itemId={id} className="arm-img" />
                {!planning && own[i] && <Check className="arm-tick" aria-hidden />}
              </button>
              <b>{shortName(part, en)}</b>
              <small style={{ color: stat.hue }}>{stat.value} {stat.name}</small>
              {planning ? <span className="arm-price"><G n={part.cost} /></span>
                : own[i] ? <span className="arm-have">{en ? 'Owned' : 'Đã có'}</span>
                : (
                  <button type="button" tabIndex={-1} className="arm-price" disabled={!canBuyPart?.(id)} data-testid={`moba-buy-part-${id}`}
                    onClick={(e) => { e.currentTarget.blur(); onBuyPart?.(id); }}>
                    {en ? 'Buy' : 'Mua'} <G n={part.cost} />
                  </button>
                )}
            </div>
          );
        })}
      </div>
      <div className="arm-cost">
        <div className="arm-cost-bar" aria-hidden>
          {parts.map((id, i) => <i key={id} style={{ flexGrow: MOBA_ITEM_MAP[id].cost }} data-on={own[i] || undefined} />)}
          <i style={{ flexGrow: fee }} data-on={done || undefined} />
        </div>
        <span>
          {planning ? (en ? `3 parts + forging` : `3 nguyên liệu + phí ghép`)
            : done ? (en ? 'Complete' : 'Đã hoàn thành')
            : (en ? <>Paid <G n={paid} /> · left <G n={item.cost - paid} /></> : <>Đã góp <G n={paid} /> · còn <G n={item.cost - paid} /></>)}
        </span>
        <G n={item.cost} />
      </div>
    </div>
  );
}
