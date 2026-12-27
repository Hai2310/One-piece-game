// Camera corrections for single heroes: all = every view, otherwise per view name
(() => { const I = window.__ic; const noHands = (y, span, yaw, pitch = 0) => ({ fit: null, focus: [0, y, 0], span, yaw, pitch, fov: 32 });
  I.BASE = {
    jinbe_tide: { all: noHands(0.66, 1.04, 1.35), punch: noHands(0.68, 0.94, 1.6), punchL: noHands(0.68, 0.94, 1.15), roar: noHands(0.8, 0.66, 1.3), axe: noHands(0.62, 1.1, 1.1), slam: noHands(0.66, 1.0, 1.5, 0.22), slash: noHands(0.7, 0.86, 1.75), iai: noHands(0.72, 0.8, 1.05), kneel: noHands(0.6, 1.1, 1.7, -0.3), face: noHands(0.88, 0.46, 1.4) },
    boa_empress: { all: noHands(0.76, 0.52, 0.25), punch: noHands(0.55, 1.05, 0.35), axe: noHands(0.52, 1.1, 0.2), roar: noHands(0.72, 0.62, -0.25), kneel: noHands(0.6, 0.95, 0.4, -0.3), face: noHands(0.84, 0.36, 0.3), spin: noHands(0.7, 0.62, 0.45), iai: noHands(0.8, 0.44, -0.4) },
    chopper_pre_ts_0: { all: noHands(0.56, 1.3, 0.3), face: noHands(0.66, 0.95, 0.25), roar: noHands(0.62, 1.12, -0.25), kneel: noHands(0.56, 1.25, 0.4, -0.25) },
    chopper_pre_ts_1: { all: noHands(0.56, 1.3, 0.3), face: noHands(0.66, 0.95, 0.25), roar: noHands(0.62, 1.12, -0.25), kneel: noHands(0.56, 1.25, 0.4, -0.25) },
    sanji: { axe: { yaw: 0.95, fov: 46 }, side: { yaw: 0.9 } }, sanji_pre_ts: { axe: { yaw: 0.95, fov: 46 }, side: { yaw: 0.9 } },
  };
  return 'base'; })()
