/** One damage pulse per three arms, so overlapping fists never multiply a victim's damage. */
export const SKY_RAIN = {
  range: 26, radius: 5.6, waves: 12, arms: 3,
  startup: .21, duration: 1.32,
  control: { kind: 'slow', durationMs: 1200, slowPct: .3 },
} as const;

export function skyRainRadius(moba: boolean, multiplier = 1) {
  return Number((SKY_RAIN.radius * multiplier).toFixed(2)) + (moba ? 1.5 : 0);
}
