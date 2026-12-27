import { useEffect, useRef } from 'react';
import type { StageArea } from '../game/CameraRig';

/**
 * An invisible box over the part of a 3D stage that no label, button or card covers. It tells the camera where
 * the hero may stand, so the hero is seen whole on every screen. While CSS hides the box, or once the page is
 * gone, it reports null and the camera goes back to its usual framing.
 */
export function HeroStageArea({
  className,
  onArea,
}: {
  className: string;
  onArea?: (area: StageArea | null) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef(onArea);
  reportRef.current = onArea;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let last = '';
    const measure = () => {
      const r = box.getBoundingClientRect();
      const area =
        r.width > 40 && r.height > 40
          ? { left: r.left, top: r.top, width: r.width, height: r.height }
          : null;
      const key = area ? [r.left, r.top, r.width, r.height].map(Math.round).join() : '';
      if (key === last) return;
      last = key;
      reportRef.current?.(area);
    };
    // The box also moves when a header above it wraps onto another line; that changes the size of a parent.
    const watch = new ResizeObserver(measure);
    for (let el: Element | null = box; el && el !== document.body; el = el.parentElement) watch.observe(el);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
      if (last) reportRef.current?.(null);
    };
  }, []);

  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      data-testid="hero-stage-area"
      className={`pointer-events-none ${className}`}
    />
  );
}
