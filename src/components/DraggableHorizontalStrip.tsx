import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface DraggableHorizontalStripProps {
  children: React.ReactNode;
  className?: string;
  stripClassName?: string;
  testId?: string;
  ariaLabel?: string;
  scrollStepPx?: number;
}

/**
 * Horizontal scrollable strip designed to live inside 3D drag/zoom stages:
 * stops pointer & wheel events from bubbling into the 3D camera, supports mouse
 * drag-to-scroll, vertical mouse-wheel horizontal panning, and Left/Right arrow buttons.
 */
export const DraggableHorizontalStrip: React.FC<DraggableHorizontalStripProps> = ({
  children,
  className = '',
  stripClassName = '',
  testId,
  ariaLabel,
  scrollStepPx = 240,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressClickRef = useRef<boolean>(false);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const refreshScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    refreshScrollEdges();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => refreshScrollEdges());
    ro.observe(el);
    return () => ro.disconnect();
  }, [children, refreshScrollEdges]);

  const scrollByStep = useCallback(
    (dir: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;
      el.scrollBy({ left: dir * scrollStepPx, behavior: 'smooth' });
    },
    [scrollStepPx]
  );

  return (
    <div
      className={`relative group/hstrip min-w-0 ${className}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onPointerCancel={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {canScrollLeft && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            scrollByStep(-1);
          }}
          aria-label="Scroll left"
          className="absolute left-0 top-1/2 -translate-y-1/2 z-20 flex h-9 w-7 items-center justify-center rounded-r-lg border border-amber-300/60 bg-[#050a18]/92 text-amber-200 shadow-[4px_0_14px_rgba(0,0,0,0.75)] hover:bg-amber-400 hover:text-stone-950 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 stroke-[2.75]" />
        </button>
      )}

      <div
        ref={scrollerRef}
        data-testid={testId}
        aria-label={ariaLabel}
        onScroll={refreshScrollEdges}
        onPointerDown={(e) => {
          e.stopPropagation();
          const el = scrollerRef.current;
          if (!el || e.button !== 0) return;
          dragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startScrollLeft: el.scrollLeft,
            moved: false,
          };
          suppressClickRef.current = false;
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          const st = dragRef.current;
          const el = scrollerRef.current;
          if (!st.active || !el || e.pointerId !== st.pointerId) return;
          const dx = e.clientX - st.startX;
          if (!st.moved && Math.abs(dx) > 5) {
            st.moved = true;
            suppressClickRef.current = true;
            try {
              el.setPointerCapture(e.pointerId);
            } catch {
              // Ignore capture error if unsupported
            }
          }
          if (st.moved) {
            el.scrollLeft = st.startScrollLeft - dx;
          }
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          const st = dragRef.current;
          const el = scrollerRef.current;
          if (st.active && el) {
            try {
              if (el.hasPointerCapture(st.pointerId)) {
                el.releasePointerCapture(st.pointerId);
              }
            } catch {
              // Ignore
            }
          }
          dragRef.current.active = false;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          dragRef.current.active = false;
          suppressClickRef.current = false;
        }}
        onClickCapture={(e) => {
          if (suppressClickRef.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClickRef.current = false;
          }
        }}
        onWheel={(e) => {
          e.stopPropagation();
          const el = scrollerRef.current;
          if (!el) return;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (delta !== 0 && el.scrollWidth > el.clientWidth) {
            el.scrollLeft += delta;
          }
        }}
        className={`flex items-stretch gap-2 overflow-x-auto pb-1.5 min-w-0 touch-pan-x cursor-grab active:cursor-grabbing ${stripClassName}`}
      >
        {children}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            scrollByStep(1);
          }}
          aria-label="Scroll right"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-20 flex h-9 w-7 items-center justify-center rounded-l-lg border border-amber-300/60 bg-[#050a18]/92 text-amber-200 shadow-[-4px_0_14px_rgba(0,0,0,0.75)] hover:bg-amber-400 hover:text-stone-950 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4 stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};

export default DraggableHorizontalStrip;
