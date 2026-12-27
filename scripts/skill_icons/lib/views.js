// Poses and camera angles that show both the face and the action
(() => { const I = window.__ic; const hd = ['face'], f1 = ['fist', 0.075], f2 = ['fist2', 0.06], ft = ['topfoot', 0.06];
  I.VIEWS = {
    ready: { motion: 'combo_jab_right', at: 0.12, yaw: 0.35, pitch: -0.02, fov: 40, fit: [hd, f1] },
    punch: { motion: 'sky_meteor_drop', at: 0.12, yaw: 0.25, pitch: -0.08, fov: 58, fit: [hd, f1] },
    punchL: { motion: 'thumb_blow_giant', at: 0.12, yaw: 0.45, pitch: -0.08, fov: 62, fit: [hd, f1] },
    upper: { motion: 'combo_uppercut', at: 0.45, yaw: 0.15, pitch: -0.22, fov: 50, fit: [hd, ['topfist', 0.075]] },
    thrust: { motion: 'twin_bazooka', at: 0.12, yaw: 0.35, pitch: -0.02, fov: 66, fit: [hd, f1] },
    lunge: { motion: 'combo_lunge_pierce', at: 0.12, yaw: 0.3, pitch: -0.05, fov: 50, fit: [hd, f1] },
    axe: { motion: 'giant_leg_axe', at: 0.45, yaw: 0.25, pitch: 0.02, fov: 62, fit: [hd, ft] },
    split: { motion: 'vertical_split_kick', at: 0.45, yaw: 0.45, pitch: -0.05, fov: 45, fit: [hd, ft, ['body', 0.1]] },
    side: { motion: 'flurry_kick', at: 0.8, yaw: 0.5, pitch: 0.0, fov: 45, fit: [hd, ft, ['body', 0.1]] },
    spin: { motion: 'spin_tornado', at: 0.8, yaw: 0.3, pitch: -0.05, fov: 45, fit: [hd, f1, ['body', 0.1]] },
    cast: { motion: 'sky_summon_ult', at: 0.45, yaw: 0.15, pitch: -0.12, fov: 45, fit: [hd, f1] },
    iai: { motion: 'sword_iaido', at: 0.12, yaw: 0.35, pitch: -0.02, fov: 48, fit: [hd, f1] },
    iai2: { motion: 'sword_iaido_ult', at: 0.45, yaw: 0.35, pitch: -0.02, fov: 48, fit: [hd, f1] },
    slash: { motion: 'sword_slash', at: 0.12, yaw: 0.35, pitch: 0.0, fov: 48, fit: [hd, f1] },
    slam: { motion: 'ground_slam', at: 0.12, yaw: 0.35, pitch: -0.05, fov: 52, fit: [hd, f1] },
    roar: { motion: 'beam_cast_ult', at: 0.45, yaw: 0.5, pitch: -0.05, fov: 45, fit: [hd, f1, ['chest', 0.08]] },
    face: { motion: 'combo_jab_right', at: 0.12, yaw: 0.25, pitch: -0.03, fov: 30, fit: [['face', null], ['chest', 0.02]], box: [-0.62, -0.95, 0.62, 0.8] },
    kneel: { motion: 'ground_slam_ult', at: 0.45, yaw: 0.2, pitch: -0.1, fov: 45, fit: [hd, f1] },
  };
  I.view = (name, o = {}) => I.hero({ ...I.VIEWS[name], ...o }); return Object.keys(I.VIEWS).length; })()
