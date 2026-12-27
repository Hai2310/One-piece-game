// Painted hands: an open palm and a clenched fist, shaded like round bodies. Same call as the flat shapes: I.palm(centre, size, {pal, rot, mir})
(() => {
  const I = window.__ic, { mix } = I, W = I.W, PAL = I.PAL;
  const tones = new Map([[PAL.SKIN, [0x2c0e04, 0x9a4820, 0xe59660, 0xffe4ba, 0xffb070]], [PAL.BLACK, [0x000000, 0x0a0509, 0x3c2833, 0xe6c0cc, 0xff5a4a]], [PAL.BONE, [0x20180e, 0x8a7a60, 0xe8dcc0, 0xffffff, 0xffffff]]]);
  const toneOf = (P, rim) => { const t = (tones.get(P) || [mix(P[0], 0, 0.35), mix(P[0], P[1], 0.75), mix(P[1], P[2], 0.62), P[3], P[2]]).slice(); if (rim !== undefined) t[4] = rim; return t; };
  const css = I.css, LX = -0.62, LY = -0.78;
  // Every part is a path; the outline of all parts together is drawn first, so inner joints stay soft
  const capsule = (a, b, w0, w1) => (x) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]); x.beginPath(); x.arc(a[0], a[1], w0, an + Math.PI / 2, an - Math.PI / 2); x.arc(b[0], b[1], w1, an - Math.PI / 2, an + Math.PI / 2); x.closePath(); };
  const cyl = (x, a, b, w, T, hi) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), n = [-Math.sin(an), Math.cos(an)], sg = n[0] * LX + n[1] * LY > 0 ? 1 : -1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const g = x.createLinearGradient(m[0] + n[0] * sg * w, m[1] + n[1] * sg * w, m[0] - n[0] * sg * w, m[1] - n[1] * sg * w); g.addColorStop(0, css(mix(T[2], T[3], hi * 0.8))); g.addColorStop(0.2, css(mix(T[2], T[3], hi))); g.addColorStop(0.55, css(T[2])); g.addColorStop(0.86, css(T[1])); g.addColorStop(1, css(mix(T[1], T[0], 0.4))); return g; };
  const block = (cx, cy, w, h, r, rot) => (x) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, r); x.restore(); };
  const ball = (cx, cy, rx, ry, rot = 0) => (x) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, 6.2832); };
  const shade = (x, cx, cy, r, T, hi) => { const g = x.createRadialGradient(cx + LX * r * 0.45, cy + LY * r * 0.45, 0.02, cx, cy, r * 1.1); g.addColorStop(0, css(mix(T[2], T[3], hi))); g.addColorStop(0.5, css(T[2])); g.addColorStop(0.9, css(T[1])); g.addColorStop(1, css(mix(T[1], T[0], 0.35))); return g; };
  const soft = (x, cx, cy, rx, ry, rot, col, a) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, css(col, a)); g.addColorStop(0.55, css(col, a * 0.55)); g.addColorStop(1, css(col, 0)); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const crease = (x, p, T, w = 0.028, a = 0.55) => { x.strokeStyle = css(T[0], a); x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[2], p[3], p[4], p[5]); x.stroke(); };
  const PALM = (x, T) => { const F = [[[0.34, 0.06], [0.5, -0.28], [0.61, -0.56], 0.132], [[0.14, -0.05], [0.21, -0.48], [0.27, -0.84], 0.152], [[-0.1, -0.08], [-0.11, -0.54], [-0.12, -0.97], 0.158], [[-0.32, 0.0], [-0.42, -0.42], [-0.5, -0.78], 0.152]];
    const parts = [capsule([0.06, 0.6], [0.2, 1.5], 0.36, 0.4), capsule([-0.34, 0.46], [-0.68, 0.06], 0.23, 0.165), capsule([-0.68, 0.06], [-0.9, -0.26], 0.165, 0.125), (y) => { y.beginPath(); y.moveTo(-0.46, 0.02); y.bezierCurveTo(-0.4, -0.2, 0.4, -0.2, 0.47, 0.06); y.bezierCurveTo(0.56, 0.4, 0.44, 0.74, 0.34, 0.86); y.lineTo(-0.28, 0.86); y.bezierCurveTo(-0.52, 0.62, -0.54, 0.3, -0.46, 0.02); y.closePath(); }];
    for (const [a, m, b, w] of F) parts.push(capsule(a, m, w * 1.05, w), capsule(m, b, w, w * 0.84));
    x.strokeStyle = css(T[0]); x.lineWidth = 0.1; for (const q of parts) { q(x); x.stroke(); }
    x.fillStyle = cyl(x, [0.06, 0.6], [0.2, 1.5], 0.38, T, 0.3); parts[0](x); x.fill();
    for (const [a, m, b, w] of F) { x.fillStyle = cyl(x, a, m, w, T, 0.75); capsule(a, m, w * 1.05, w)(x); x.fill(); x.fillStyle = cyl(x, m, b, w * 0.94, T, 0.95); capsule(m, b, w, w * 0.84)(x); x.fill(); }
    x.fillStyle = shade(x, 0.0, 0.32, 0.62, T, 0.5); parts[3](x); x.fill();
    x.fillStyle = cyl(x, [-0.68, 0.06], [-0.9, -0.26], 0.15, T, 0.95); parts[2](x); x.fill(); x.fillStyle = cyl(x, [-0.34, 0.46], [-0.68, 0.06], 0.2, T, 0.8); parts[1](x); x.fill();
    soft(x, -0.2, 0.44, 0.34, 0.42, 0.5, T[3], 0.75); soft(x, 0.28, 0.42, 0.2, 0.36, -0.2, T[3], 0.45); for (const [px, py] of [[-0.32, 0.03], [-0.1, -0.02], [0.13, 0.0], [0.34, 0.1]]) soft(x, px, py, 0.15, 0.11, 0, T[3], 0.6); soft(x, 0.03, 0.26, 0.26, 0.14, 0, T[1], 0.55);
    for (const [a, m, b, w] of F) { const n = Math.atan2(b[1] - m[1], b[0] - m[0]), c = Math.cos(n), s = Math.sin(n); for (const [k, h] of [[0.02, 0.8], [0.5, 0.7]]) { const q = [m[0] + (b[0] - m[0]) * k, m[1] + (b[1] - m[1]) * k]; crease(x, [q[0] + s * w * h, q[1] - c * w * h, q[0] - c * 0.05, q[1] - s * 0.05, q[0] - s * w * h, q[1] + c * w * h], T, 0.022, 0.42); } }
    crease(x, [-0.45, 0.15, -0.02, 0.04, 0.44, 0.2], T, 0.03, 0.6); crease(x, [-0.44, 0.2, -0.02, 0.26, 0.32, 0.5], T, 0.028, 0.5); crease(x, [-0.4, 0.18, 0.06, 0.42, -0.06, 0.84], T, 0.032, 0.6);
  };
  const FIST = (x, T) => { const F = [[-0.64, 0.05, 0.42, 0.7, -0.07], [-0.22, -0.05, 0.45, 0.76, -0.03], [0.22, -0.04, 0.44, 0.75, 0.02], [0.63, 0.07, 0.39, 0.66, 0.08]];
    const arm = capsule([0.35, 0.3], [1.15, 1.2], 0.56, 0.5), back = (y) => { y.beginPath(); y.moveTo(-0.9, 0.1); y.bezierCurveTo(-0.96, -0.36, -0.62, -0.54, -0.05, -0.6); y.bezierCurveTo(0.55, -0.59, 0.96, -0.38, 0.94, 0.12); y.lineTo(0.8, 0.55); y.lineTo(-0.8, 0.55); y.closePath(); };
    const low = F.map(([fx, dy, w, , r]) => block(fx * 0.94, 0.5 + dy * 0.8, w * 0.9, 0.42, 0.15, r * 0.4)), up = F.map(([fx, dy, w, h, r]) => block(fx, -0.08 + dy, w, h, 0.17, r)), th = [capsule([-0.86, 0.3], [-0.6, 0.72], 0.21, 0.23), capsule([-0.6, 0.72], [0.12, 0.76], 0.23, 0.175)];
    x.strokeStyle = css(T[0]); x.lineWidth = 0.11; for (const q of [arm, back, ...low, ...up, ...th]) { q(x); x.stroke(); }
    x.fillStyle = cyl(x, [0.35, 0.3], [1.15, 1.2], 0.56, T, 0.2); arm(x); x.fill(); x.fillStyle = shade(x, 0, -0.2, 0.95, T, 0.35); back(x); x.fill();
    low.forEach((q, i) => { const g = x.createLinearGradient(0, 0.3, 0, 0.75); g.addColorStop(0, css(mix(T[1], T[0], 0.35))); g.addColorStop(0.45, css(mix(T[1], T[2], 0.75))); g.addColorStop(1, css(T[1])); x.fillStyle = g; q(x); x.fill(); x.strokeStyle = css(T[0], 0.8); x.lineWidth = 0.035; x.stroke(); void i; });
    up.forEach((q, i) => { const [fx, dy, w, h, r] = F[i]; const g = x.createLinearGradient(fx - w * 0.35, -0.08 + dy - h / 2, fx + w * 0.3, -0.08 + dy + h / 2); g.addColorStop(0, css(mix(T[2], T[3], 0.95))); g.addColorStop(0.3, css(mix(T[2], T[3], 0.35))); g.addColorStop(0.62, css(T[2])); g.addColorStop(1, css(T[1])); x.fillStyle = g; q(x); x.fill(); x.strokeStyle = css(T[0], 0.85); x.lineWidth = 0.038; x.stroke(); void r; });
    for (const [fx, dy, w, h] of F) { soft(x, fx - w * 0.08, -0.08 + dy - h * 0.34, w * 0.42, h * 0.2, 0, T[3], 0.9); soft(x, fx + w * 0.22, -0.02 + dy, w * 0.2, h * 0.42, 0, T[1], 0.6); }
    x.strokeStyle = css(T[0], 0.85); x.lineWidth = 0.04; x.fillStyle = cyl(x, [-0.86, 0.3], [-0.6, 0.72], 0.22, T, 0.4); th[0](x); x.fill(); x.stroke(); x.fillStyle = cyl(x, [-0.6, 0.72], [0.12, 0.76], 0.21, T, 0.95); th[1](x); x.fill(); x.stroke(); soft(x, -0.66, 0.64, 0.2, 0.2, 0, T[2], 1); crease(x, [-0.22, 0.6, -0.17, 0.74, -0.23, 0.9], T, 0.028, 0.45); soft(x, 0.12, 0.72, 0.13, 0.09, 0, T[3], 0.9);
  };
  const draw = (fn, c0, r, o = {}) => { const T = toneOf(o.pal, o.rim), [c, x] = I.layer(), S = (r * W) / 2; x.save(); x.translate(I.X(c0[0]), I.Y(c0[1])); x.rotate(o.rot ?? 0); x.scale(S * (o.mir ? -1 : 1), S); x.lineJoin = 'round'; fn(x, T); x.restore();
    const s = I.stack(); s.put(I.blurOf(I.tint(c, 0x05020a), 9, 0.95)); s.put(I.blurOf(I.tint(c, T[4]), 5, 0.8)); s.put(c);
    const [l, y] = I.layer(); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'source-in'; const g = y.createLinearGradient(I.X(c0[0] - r * 0.8), I.Y(c0[1] - r * 0.9), I.X(c0[0] + r * 0.25), I.Y(c0[1] + r * 0.3)); g.addColorStop(0, css(T[4], 0.62)); g.addColorStop(0.55, css(T[4], 0.12)); g.addColorStop(1, css(T[4], 0)); y.fillStyle = g; y.fillRect(0, 0, W, W); s.put(l, 'screen', 1); return s.c; };
  I.palm = (c0, r, o) => draw(PALM, c0, r, o); I.fistShape = (c0, r, o) => draw(FIST, c0, r, o);
  return 'hands';
})()
