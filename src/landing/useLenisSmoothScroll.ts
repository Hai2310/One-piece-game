import { useCallback, useEffect, useRef, type RefObject } from 'react';
import Lenis from 'lenis';

export interface LenisScrollToOptions {
  offset?: number;
  immediate?: boolean;
}

export interface UseLenisSmoothScrollOptions {
  /**
   * Optional custom scroll container ref (e.g. a fixed full-viewport scrollport
   * like `.gld-landing-viewport` when `<html>`/`<body>` use `overflow: hidden`).
   * Defaults to `window` when omitted.
   */
  wrapperRef?: RefObject<HTMLElement | null>;
  /**
   * Optional inner content element ref inside `wrapperRef` so Lenis's
   * ResizeObserver tracks dynamic content height changes automatically.
   */
  contentRef?: RefObject<HTMLElement | null>;
}

export interface UseLenisSmoothScrollReturn {
  scrollTo: (
    target: string | HTMLElement | number,
    opts?: LenisScrollToOptions
  ) => void;
  resize: () => void;
}

const LENIS_EASING = (t: number): number =>
  Math.min(1, 1.001 - Math.pow(2, -10 * t));

export function useLenisSmoothScroll(
  enabled = true,
  options?: UseLenisSmoothScrollOptions
): UseLenisSmoothScrollReturn {
  const wrapperRef = options?.wrapperRef;
  const contentRef = options?.contentRef;
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return;
    }

    const hasCustomWrapper = Boolean(wrapperRef);
    const wrapperEl = wrapperRef?.current ?? null;
    if (hasCustomWrapper && !wrapperEl) {
      return;
    }

    const contentEl = wrapperEl
      ? contentRef?.current ??
        (wrapperEl.firstElementChild instanceof HTMLElement
          ? wrapperEl.firstElementChild
          : wrapperEl)
      : undefined;

    // Prevent CSS `scroll-behavior: smooth` from fighting Lenis's per-frame interpolation.
    const scrollBehaviorTarget = wrapperEl ?? document.documentElement;
    const prevScrollBehavior = scrollBehaviorTarget.style.scrollBehavior;
    scrollBehaviorTarget.style.scrollBehavior = 'auto';

    const lenis = new Lenis({
      ...(wrapperEl
        ? {
            wrapper: wrapperEl,
            content: contentEl ?? wrapperEl,
            eventsTarget: wrapperEl,
          }
        : {}),
      duration: 1.05,
      easing: LENIS_EASING,
      smoothWheel: true,
      touchMultiplier: 1.4,
      autoRaf: false,
      prevent: (node) => Boolean(node.closest('[data-lenis-prevent]')),
    });

    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
      lenis.destroy();
      scrollBehaviorTarget.style.scrollBehavior = prevScrollBehavior;
    };
  }, [enabled, wrapperRef, contentRef]);

  const resize = useCallback(() => {
    lenisRef.current?.resize();
  }, []);

  const scrollTo = useCallback(
    (target: string | HTMLElement | number, opts?: LenisScrollToOptions) => {
      if (typeof window === 'undefined') return;

      const lenis = lenisRef.current;
      if (lenis) {
        lenis.dimensions.resize();
        lenis.scrollTo(target, {
          offset: opts?.offset ?? 0,
          immediate: opts?.immediate ?? false,
        });
        return;
      }

      // Graceful native fallback when Lenis is disabled.
      const behavior: ScrollBehavior = opts?.immediate ? 'auto' : 'smooth';
      const offset = opts?.offset ?? 0;
      const wrapperEl = wrapperRef?.current ?? null;

      if (typeof target === 'number') {
        const top = Math.max(0, target + offset);
        if (wrapperEl) {
          wrapperEl.scrollTo({ top, behavior });
        } else {
          window.scrollTo({ top, behavior });
        }
        return;
      }

      let targetEl: HTMLElement | null = null;
      if (typeof target === 'string') {
        if (
          target === 'top' ||
          target === 'start' ||
          target === '#' ||
          target === '#top'
        ) {
          const top = Math.max(0, offset);
          if (wrapperEl) {
            wrapperEl.scrollTo({ top, behavior });
          } else {
            window.scrollTo({ top, behavior });
          }
          return;
        }

        const scope: ParentNode = wrapperEl ?? document;
        targetEl = target.startsWith('#')
          ? scope.querySelector<HTMLElement>(target) ??
            document.getElementById(target.slice(1))
          : scope.querySelector<HTMLElement>(target);
      } else {
        targetEl = target;
      }

      if (!targetEl) return;

      if (offset !== 0) {
        if (wrapperEl) {
          const wrapperRect = wrapperEl.getBoundingClientRect();
          const elRect = targetEl.getBoundingClientRect();
          const top = Math.max(
            0,
            elRect.top - wrapperRect.top + wrapperEl.scrollTop + offset
          );
          wrapperEl.scrollTo({ top, behavior });
        } else {
          const elRect = targetEl.getBoundingClientRect();
          const top = Math.max(0, elRect.top + window.scrollY + offset);
          window.scrollTo({ top, behavior });
        }
      } else {
        targetEl.scrollIntoView({ behavior, block: 'start' });
      }
    },
    [wrapperRef]
  );

  return { scrollTo, resize };
}

export default useLenisSmoothScroll;
