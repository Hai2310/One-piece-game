// Creature heads taken from hero forms, kept for other heroes' pictures
(async () => { const I = window.__ic; I.stock = I.stock || {}; const P = [0x101830, 0x3b82f6, 0x93c5fd, 0xffffff]; const take = async (h, t, name, o) => { if (I.stock[name]) return; await I.load(h, t); I.stock[name] = I.hero({ pal: P, fill: 0.7, rim: 6, ...o }); };
  await take('kaido', 1, 'dragonA', { motion: 'roar_mouth_beam', at: 0.45, focus: 'head', pos: [0.1, 0.12], span: 0.72, yaw: 0.6, pitch: 0, fov: 40 });
  await take('kaido', 1, 'dragonB', { motion: 'roar_mouth_beam', at: 0.45, focus: 'head', pos: [0, 0.15], span: 0.8, yaw: 0.05, pitch: -0.1, fov: 45 });
  await take('kaido', 1, 'dragonC', { motion: 'roar_mouth_beam', at: 0.45, focus: [0, 0.5, 0], span: 1.25, yaw: 0.5, pitch: 0, fov: 40 });
  await take('lucci_cp0', 1, 'leopard', { motion: 'beam_cast_ult', at: 0.45, focus: 'head', pos: [0, 0], span: 0.42, yaw: 0.35, pitch: 0.02, fov: 35 });
  await take('loki_elbaf', 3, 'nidhogg', { motion: 'combo_jab_right', at: 0.12, focus: 'head', pos: [0, 0.05], span: 0.62, yaw: 0.4, pitch: -0.05, fov: 40 });
  await take('loki_elbaf', 3, 'nidhoggC', { motion: 'combo_jab_right', at: 0.12, focus: [0, 0.5, 0], span: 1.35, yaw: 0.35, pitch: -0.05, fov: 40 });
  return Object.keys(I.stock).join(' '); })()
