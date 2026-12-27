import type { Color } from 'three';

/**
 * Effects are light added to a bright battlefield, so a wide layer in a pale colour ends as a white sheet with the
 * fighters gone behind it. The wider a layer is, the more of its own colour it keeps and the less light it brings;
 * small cores and thin strokes may still burn white.
 *
 * `c` (linear) is changed in place; returned is the share of its intensity the layer keeps. `size` is its radius in metres.
 */
export function calmLight(c: Color, size: number): number {
  const u = Math.max(0, Math.min(1, (size - 2.5) / 7.5)), k = u * u * (3 - 2 * u);
  if (k <= 0) return 1;
  const top = Math.max(c.r, c.g, c.b), low = Math.min(c.r, c.g, c.b);
  if (top - low < 0.02) return 1 - 0.55 * k;
  const goal = low > 0.1 ? low + (0.1 - low) * 0.75 * k : low, f = (top - goal) / (top - low);
  c.setRGB(top - (top - c.r) * f, top - (top - c.g) * f, top - (top - c.b) * f);
  return 1 - 0.3 * k;
}
