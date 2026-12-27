import { useState } from 'react';
import { createPortal } from 'react-dom';
import { MOBA_ITEM_MAP as byId } from '../../shared/combatConstants';
import type { FighterId } from '../../shared/economyCatalog';
import { finished, workshop } from '../../shared/mobaWorkshop';
import { MobaItemArtSvg } from './MobaItemArtwork';
import { HeroKitSummary } from './HeroKitSummary';
import { Armory } from './shop/Armory';
import { jungleSuggestion, PRESET_TITLES, recommendedPreset, useLoadout } from './shop/loadouts';

export { jungleSuggestion };

/** The set composer over the page. Keys stay inside it, so the screen below does not react to them. */
function RiftBuildEditorModal({ hero, en, initialSlot = 0, onClose }: { hero: FighterId; en: boolean; initialSlot?: number; onClose: () => void }) {
  return createPortal(
    <div
      data-rift-builds
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
    >
      <Armory mode="plan" hero={hero} en={en} initialSlot={initialSlot} onClose={onClose} />
    </div>,
    document.body
  );
}

/** Compact trigger pill (kept for backward compatibility). */
export function RiftBuilds({ hero, en }: { hero: FighterId; en: boolean }) {
  const [open, setOpen] = useState(false);
  const data = useLoadout(hero);
  const names = PRESET_TITLES[en ? 0 : 1];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-amber-300/50 bg-[#172338] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-amber-200 hover:bg-sky-900 cursor-pointer"
      >
        <MobaItemArtSvg itemId="moba_guardian_armor" className="size-5" />
        <span>
          {en ? '5v5 Builds' : 'Tập đồ 5v5'} · {names[data.active]}
        </span>
      </button>
      {open && <RiftBuildEditorModal hero={hero} en={en} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Rich Inline Default 6-Item Build Selector for Pre-Match Champion Select AND Mid-Match Shop:
 * - Lets players switch among 6 Liên-Quân-inspired One Piece presets in 1 click (updates Quick-Buy instantly!)
 * - Renders all 6 item 2D artworks directly inline + lets players customize any slot on demand.
 */
export function RiftBuildInlinePanel({
  hero,
  en,
  compact = false,
}: {
  hero: FighterId;
  en: boolean;
  compact?: boolean;
}) {
  const data = useLoadout(hero);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSlot, setEditorSlot] = useState(0);

  const names = PRESET_TITLES[en ? 0 : 1];
  const suggestedIdx = recommendedPreset(hero);
  const { gear } = data;

  return (
    <div
      data-testid={compact ? 'moba-shop-inline-builds' : 'prebattle-inline-builds'}
      className={`rounded-xl border border-amber-400/40 bg-gradient-to-br from-[#09152a] via-[#070f20] to-[#0c1428] ${
        compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
      }`}
    >
      {!compact && <HeroKitSummary hero={hero} en={en} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MobaItemArtSvg itemId="moba_yomi_revive" className="size-5 shrink-0" />
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-200 truncate">
            {en ? 'Default 6-Item Build (Quick-Buy)' : 'Tập Đồ Mặc Định 6 Món (Tự Gợi Ý Mua)'}
          </span>
        </div>
        <button
          type="button"
          tabIndex={-1}
          data-testid={compact ? 'moba-shop-edit-builds-btn' : 'prebattle-edit-builds-btn'}
          onClick={(e) => {
            e.currentTarget.blur();
            setEditorSlot(0);
            setEditorOpen(true);
          }}
          className="rounded-lg border border-cyan-300/60 bg-cyan-500/15 px-2.5 py-1 text-[10.5px] font-black text-cyan-200 hover:bg-cyan-500/30 transition-colors cursor-pointer whitespace-nowrap"
        >
          ✎ {en ? 'Customize 6 Items' : 'Sửa 6 Món'}
        </button>
      </div>

      {/* 1-Click Preset Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {names.map((label, idx) => {
          const isActive = data.active === idx;
          const isRec = suggestedIdx === idx;
          return (
            <button
              key={idx}
              type="button"
              tabIndex={-1}
              data-testid={`${compact ? 'moba-shop' : 'prebattle'}-preset-chip-${idx}`}
              onClick={(e) => {
                e.currentTarget.blur();
                data.use(idx);
              }}
              className={`shrink-0 rounded-lg border px-2.5 py-1 text-[10.5px] font-black transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  : 'border-slate-700/80 bg-slate-900/80 text-slate-300 hover:border-amber-300/60 hover:text-white'
              }`}
            >
              {isRec || jungleSuggestion(hero) === idx ? '★ ' : ''}
              {label}
            </button>
          );
        })}
      </div>

      {/* 6 Item Visual Icons Strip */}
      <div className="grid grid-cols-6 gap-1.5">
        {gear.map((itemId, idx) => {
          const spec = byId[itemId];
          return (
            <button
              key={`${idx}-${itemId}`}
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setEditorSlot(idx);
                setEditorOpen(true);
              }}
              title={
                spec
                  ? `${en ? spec.nameEn : spec.nameVi} (${spec.cost} G) — ${en ? spec.descEn : spec.descVi}`
                  : en ? 'Empty slot: add an item' : 'Ô trống: thêm món'
              }
              className="group relative flex flex-col items-center rounded-xl border border-white/12 bg-[#070c1a]/95 p-1 transition-all hover:border-amber-300/80 hover:-translate-y-0.5 cursor-pointer"
            >
              <span className="absolute left-1 top-0.5 font-mono-num text-[8px] font-black text-amber-300/85">
                {idx + 1}
              </span>
              {spec ? (
                <MobaItemArtSvg
                  itemId={itemId}
                  className={compact ? 'size-8 sm:size-9' : 'size-9 sm:size-10'}
                />
              ) : (
                <span className={`grid place-items-center rounded-lg border border-dashed border-white/30 text-lg text-slate-400 ${compact ? 'size-8 sm:size-9' : 'size-9 sm:size-10'}`}>+</span>
              )}
              {spec && (
                <span className="mt-0.5 w-full truncate text-center text-[8.5px] font-bold text-slate-200 leading-tight">
                  {en ? spec.nameEn : spec.nameVi}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {editorOpen && <RiftBuildEditorModal hero={hero} en={en} initialSlot={editorSlot} onClose={() => setEditorOpen(false)} />}
    </div>
  );
}

/**
 * Side-by-side 1-Click Quick-Buy Card (paired next to the Left Square Shop Card like Arena of Valor).
 */
export function QuickGear({
  hero,
  items,
  gold,
  en,
  buy,
  shop,
  compact = false,
}: {
  hero: string;
  items: string[];
  gold: number;
  en: boolean;
  buy?: (id: string) => void;
  shop?: () => void;
  compact?: boolean;
}) {
  const data = useLoadout(hero);

  const target = data.gear.find(
    (id) =>
      byId[id] &&
      !items.includes(id) &&
      (byId[id]?.category !== 'BOOTS' || !items.some((it) => byId[it]?.category === 'BOOTS'))
  );
  if (!target || !buy || finished(items).length >= 6) return null;

  const { blocked, missing, next, price, parts } = workshop(byId[target], items);
  const cost = missing.length ? next.cost : price;
  if (gold < cost && !blocked) return null;

  const builtCount = parts.length - missing.length;

  return (
    <button
      type="button"
      tabIndex={-1}
      data-moba-shop="quick"
      onClick={(e) => {
        e.currentTarget.blur();
        if (blocked) shop?.();
        else buy(next.id);
      }}
      title={
        blocked
          ? en
            ? 'Open Shop to manage bag'
            : 'Mở Shop sắp xếp nguyên liệu'
          : `${en ? next.nameEn : next.nameVi} (${cost} G)`
      }
      className={`group pointer-events-auto relative flex items-center gap-2 overflow-hidden rounded-xl border-2 border-amber-300/80 bg-gradient-to-r from-[#09152a]/95 via-[#0e1e38]/95 to-[#081224]/95 px-2 py-1.5 text-left shadow-[0_6px_22px_rgba(2,8,23,0.85),0_0_16px_rgba(251,191,36,0.28)] backdrop-blur-md transition-all hover:border-yellow-200 hover:scale-[1.02] active:scale-95 cursor-pointer ${
        compact ? 'w-[144px] sm:w-[160px]' : 'w-[162px] sm:w-[180px]'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-amber-200 to-transparent opacity-80"
      />
      <div className="relative shrink-0 rounded-lg border border-amber-300/55 bg-[#050914] p-0.5 shadow-inner">
        <MobaItemArtSvg
          itemId={blocked ? target : next.id}
          className="size-10 shrink-0 transition-transform group-hover:scale-105"
        />
        <span className="absolute -bottom-1 -right-1 rounded bg-slate-950 border border-cyan-400/60 px-1 font-mono-num text-[8px] font-black text-cyan-200">
          {builtCount}/3
        </span>
      </div>
      <div className="min-w-0 flex-1 leading-tight text-white">
        <div className="truncate text-[10.5px] font-black text-white">
          {blocked ? (en ? 'Manage Gear' : 'Sắp xếp kho') : en ? next.nameEn : next.nameVi}
        </div>
        <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-400/20 border border-amber-300/45 px-1.5 py-[1px] font-mono-num text-[9.5px] font-black text-amber-200">
          <span>
            {blocked
              ? en
                ? 'Open'
                : 'Mở'
              : missing.length
                ? en
                  ? 'Buy'
                  : 'Mua'
                : en
                  ? 'Forge'
                  : 'Ghép'}
          </span>
          <span>· {cost}G</span>
        </div>
        <div className="mt-0.5 line-clamp-2 text-[8.5px] leading-[1.15] font-semibold text-sky-200/90">
          → {en ? byId[target].nameEn : byId[target].nameVi}
        </div>
      </div>
    </button>
  );
}
