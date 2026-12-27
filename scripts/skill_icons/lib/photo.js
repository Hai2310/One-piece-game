(() => {
  const I = window.__ic, E = I.E, T = I.T;
  const R = E.renderer;
  I.size = 256; I.ss = 2;
  I.rt = (w) => { const k = 'rt' + w; if (!I[k]) { I[k] = new T.WebGLRenderTarget(w, w, { type: T.HalfFloatType, samples: 4, depthBuffer: true }); } return I[k]; };
  I.cam = I.cam || new T.PerspectiveCamera(30, 1, 0.05, 200);
  // full-screen pass helpers
  if (!I.quad) { I.quadScene = new T.Scene(); I.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); I.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); I.quad.frustumCulled = false; I.quadScene.add(I.quad); }
  I.pass = (mat, target) => { I.quad.material = mat; const pt = R.toneMapping, ac = R.autoClear; R.toneMapping = T.NoToneMapping; R.autoClear = true; R.setRenderTarget(target); window.__nodraw = false; R.setClearColor(0, 0); R.clear(); R.render(I.quadScene, I.quadCam); window.__nodraw = true; R.setRenderTarget(null); R.toneMapping = pt; R.autoClear = ac; };
  const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'; I.VS = VS;
  I.down = I.down || new T.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; vec3 s(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, step(.0031308,c)); } void main(){ vec4 c=texture2D(t,vUv); float a=clamp(c.a,0.,1.); vec3 k=a>0.001? c.rgb/a : vec3(0.); k = k/(1.+max(max(k.r,k.g),k.b)*.18)*1.18; gl_FragColor=vec4(s(clamp(k,0.,1.)),a);} `, blending: T.NoBlending, depthTest: false, depthWrite: false });
  // Everything but the hero (and, when asked, the effects) is hidden while the picture is taken.
  I.shoot = (o = {}) => {
    const w = (o.size || I.size) * (o.ss || I.ss); const rt = I.rt(w); const root = E.p1.rig.root;
    const keep = new Set([root]); if (o.fx) { for (const g of [E.vfx, E.projectiles]) for (const k of Object.keys(g)) { const v = g[k]; if (v && v.isObject3D) { let p = v; while (p.parent && p.parent !== E.scene) p = p.parent; if (p.parent === E.scene) keep.add(p); } } }
    const vis = []; for (const c of E.scene.children) { if (c.isLight) continue; vis.push([c, c.visible]); if (!keep.has(c)) c.visible = false; }
    if (o.lights !== false) { E.studioGroup.visible = true; for (const c of E.studioGroup.children) if (!c.isLight) { vis.push([c, c.visible]); c.visible = false; } }
    const bg = E.scene.background, fog = E.scene.fog, env = E.scene.environment; E.scene.background = null; E.scene.fog = null;
    const tm = R.toneMapping, sm = R.shadowMap.autoUpdate; R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false;
    R.setRenderTarget(rt); window.__nodraw = false; R.setClearColor(0, 0); R.clear(); R.render(E.scene, o.cam || I.cam); window.__nodraw = true; R.setRenderTarget(null);
    R.toneMapping = tm; R.shadowMap.autoUpdate = sm; E.scene.background = bg; E.scene.fog = fog; E.scene.environment = env; for (const [c, v] of vis.reverse()) c.visible = v;
    return rt;
  };
  I.o8 = (w) => { const k = 'o8' + w; if (!I[k]) I[k] = new T.WebGLRenderTarget(w, w, { type: T.UnsignedByteType }); return I[k]; };
  I.toCanvas = (rt, size) => { const out = I.o8(size); I.down.uniforms.t.value = rt.texture; rt.texture.minFilter = T.LinearFilter; I.pass(I.down, out); return I.read(out, size); };
  I.read = (out, size) => { const buf = new Uint8Array(size * size * 4); window.__nodraw = false; R.readRenderTargetPixels(out, 0, 0, size, size, buf); window.__nodraw = true; const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); const d = x.createImageData(size, size); for (let y = 0; y < size; y++) d.data.set(buf.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); x.putImageData(d, 0, 0); return c; };
  I.sheet = (cells, cols, cell, label) => { const rows = Math.ceil(cells.length / cols); const c = document.createElement('canvas'); c.width = cols * cell; c.height = rows * cell; const x = c.getContext('2d'); x.fillStyle = '#39404f'; x.fillRect(0, 0, c.width, c.height); cells.forEach(([img, t], i) => { const X = (i % cols) * cell, Y = Math.floor(i / cols) * cell; x.drawImage(img, X, Y, cell, cell); if (t) { x.font = '11px sans-serif'; x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.strokeText(t, X + 4, Y + 13); x.fillText(t, X + 4, Y + 13); } }); return c.toDataURL('image/jpeg', .9); };
  // Put the hero in the given move, `at` = share of the hit phase (0 = start of the swing, 1 = end)
  I.pose = (slot, at = 0.35, opt = {}) => {
    const p = E.p1; E.vfx.clear?.(); p.activeAttack = undefined; p.state = 'idle'; I.step(1 / 60, 2);
    E.studioYaw = opt.yaw ?? 0; E.studioAutoSpinPauseTimer = 99;
    E.previewShowcaseFighterSkill(slot, slot === 'O_ult' ? undefined : { slot, key: 'Q', stage: 1 }); E.clearShowcasePreviewTimers();
    const a = p.activeAttack; if (!a) return null; if (opt.motion) a.motionStyle = opt.motion;
    const want = a.startupSec + a.activeSec * at; let g = 0; while (p.activeAttack && p.activeAttack.elapsed < want && g++ < 80) { E.studioAutoSpinPauseTimer = 99; I.step(Math.min(1 / 60, want - p.activeAttack.elapsed + 1e-4)); }
    p.rig.root.updateMatrixWorld(true); return { motion: a.motionStyle, el: a.elapsed };
  };
  I.aim = (o) => { const h = o.h ?? E.p1.getRenderedWorldHeight(); const yaw = o.yaw ?? 0.5, pit = o.pitch ?? 0.05, d = (o.dist ?? 2.6) * h; const t = o.at ? new T.Vector3(...o.at) : new T.Vector3(0, h * (o.y ?? 0.55), 0); const c = I.cam; c.fov = o.fov ?? 28; c.aspect = 1; c.updateProjectionMatrix(); c.position.set(t.x + Math.sin(yaw) * Math.cos(pit) * d, t.y + Math.sin(pit) * d, t.z + Math.cos(yaw) * Math.cos(pit) * d); c.up.set(Math.sin(o.roll ?? 0), Math.cos(o.roll ?? 0), 0); c.lookAt(t); c.updateMatrixWorld(true); return c; };
  return 'ok';
})()
