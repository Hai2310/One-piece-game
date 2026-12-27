/** The black dragon's two piercing attacks. All sizes are in ground-plane metres. */
export const DRAGON_BREATH = {
  U_neutral: { range: 18.2, seconds: 0.86, baseWidth: 1.15, endWidth: 4.6 },
  I_neutral: { range: 24, seconds: 0.92, baseWidth: 1.45, endWidth: 6.72 },
} as const;

export function breathSlot(id: string, form: number, slot?: string) {
  if (id !== 'loki_elbaf' || form !== 3) return;
  if (slot === 'U_neutral' || slot === 'link_U_neutral') return 'U_neutral';
  if (slot === 'I_neutral' || slot === 'link_I_neutral') return 'I_neutral';
}

export function breathShape(slot: keyof typeof DRAGON_BREATH, moba: boolean, multiplier = 1) {
  const spec = DRAGON_BREATH[slot];
  const range = Number((spec.range * multiplier).toFixed(2));
  const length = range + (moba ? 1.5 : 0);
  // Widths are half-widths, interpolated linearly by the flood shader.
  const { baseWidth, endWidth, seconds } = spec;
  return { range, length, baseWidth, endWidth, seconds };
}

export type BreathShape = ReturnType<typeof breathShape>;

export function breathHits(shape: BreathShape, yaw: number, x: number, z: number, radius = 0) {
  const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const along = x * dx + z * dz;
  if (along < -1e-6 || along > shape.length + radius + 1e-6) return false;
  const side = Math.abs(x * dz - z * dx);
  const width = shape.baseWidth + (shape.endWidth - shape.baseWidth) * Math.min(1, along / shape.length);
  return side <= width + radius + 1e-6;
}
