// Page side: pose any hero in any move and photograph it with my own camera and lights.
(() => {
  const E = window.__engine, T = window.__THREE_NS; if (!T) throw new Error('no THREE');
  const I = (window.__ic = window.__ic || {});
  I.E = E; I.T = T;
  I.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!I.ready) {
    window.__nodraw = true;
    E.setInspectionStudio(true);
    I.ready = true;
  }
  I.step = (dt, n = 1) => { for (let i = 0; i < n; i++) { E.elapsed += dt; E.updateLobbyIdle(dt); } };
  I.load = async (id, tier, sub = 'boundman') => {
    const key = id + '|' + tier + '|' + sub; if (I.cur === key) return { same: 1 }; I.cur = null; const t0 = performance.now(); E.p1.activeAttack = undefined; E.p1.state = 'idle';
    E.previewShowcaseFighterForm(id, tier, sub); let ok = 1; await Promise.race([E.refreshStudioModelOverrides(1), I.sleep(12000).then(() => { ok = 0; })]);
    for (let i = 0; i < 12; i++) { I.step(1 / 30); if (i % 4 === 3) await I.sleep(15); }
    E.vfx.clear?.(); const m = I.measure?.(); I.cur = key; return { ms: Math.round(performance.now() - t0), ok, src: (E.customP1UniversalOwner === E.p1 ? E.customP1UniversalAvatar?.sourceKey : 'procedural')?.split('/').pop(), ...m };
  };
  return { scene: E.scene.children.map((c) => (c.name || c.type) + (c.visible ? '' : ' (hidden)')).slice(0, 60), keys: Object.keys(E).filter((k) => /customP1|studio|avatar/i.test(k)) };
})();
