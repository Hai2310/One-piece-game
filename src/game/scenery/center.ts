import { seeded } from './noise';

type Ctx = CanvasRenderingContext2D;
const board = (px: number): [HTMLCanvasElement, Ctx | null] => { const c = document.createElement('canvas'); c.width = c.height = px; return [c, c.getContext('2d')]; };

/** Rings of cut stone around a compass star, for the round platform in the middle of the map. */
export function centerPlaza(stone: string, joint: string, light: string, trim: string, accent: string): HTMLCanvasElement {
  const PX = 1024, C = PX / 2, r = seeded(515), [canvas, ctx] = board(PX);
  if (!ctx) return canvas;
  ctx.fillStyle = joint; ctx.fillRect(0, 0, PX, PX); ctx.translate(C, C);
  const rings: ReadonlyArray<readonly [number, number, number]> = [[506, 424, 40], [414, 334, 32], [298, 226, 24], [218, 152, 16]];
  for (const [out, inner, n] of rings) for (let i = 0; i < n; i++) {
    const a0 = ((i + (n % 32 ? 0.5 : 0)) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n, gap = 2.6;
    const slab = (g: number, fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, out - g, a0 + g / out, a1 - g / out); ctx.arc(0, 0, inner + g, a1 - g / inner, a0 + g / inner, true); ctx.closePath(); ctx.fill(); };
    slab(gap, stone); slab(gap, r() < 0.5 ? `rgba(255,255,255,${(r() * 0.16).toFixed(3)})` : `rgba(12,16,34,${(r() * 0.16).toFixed(3)})`); slab(gap + 7, 'rgba(255,255,255,.07)');
    if (r() < 0.2) { const a = (a0 + a1) / 2, q = inner + r() * (out - inner - 30); ctx.strokeStyle = 'rgba(12,16,34,.3)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); ctx.lineTo(Math.cos(a + 0.04) * (q + 20), Math.sin(a + 0.04) * (q + 20)); ctx.lineTo(Math.cos(a - 0.01) * (q + 34), Math.sin(a - 0.01) * (q + 34)); ctx.stroke(); }
  }
  for (const [q, w, c] of [[419, 9, trim], [316, 30, joint], [329, 5, trim], [303, 5, trim], [222, 6, trim], [146, 10, trim]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, q, 0, 7); ctx.stroke(); }
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; ctx.fillStyle = i % 4 ? accent : light; ctx.beginPath(); ctx.arc(Math.cos(a) * 316, Math.sin(a) * 316, i % 4 ? 3.2 : 6.5, 0, 7); ctx.fill(); }
  // compass star: long points along the lanes, every point half in the light
  for (const [n, long, wide, turn] of [[8, 290, 0.2, Math.PI / 8], [4, 330, 0.26, 0], [4, 404, 0.24, Math.PI / 4]] as const) for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    for (const side of [-1, 1]) {
      ctx.fillStyle = side < 0 ? trim : light; ctx.strokeStyle = joint; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * long, Math.sin(a) * long); ctx.lineTo(Math.cos(a + side * wide) * 128, Math.sin(a + side * wide) * 128); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(12,16,34,.2)'; if (side < 0) ctx.fill();
    }
  }
  ctx.fillStyle = joint; ctx.beginPath(); ctx.arc(0, 0, 126, 0, 7); ctx.fill(); ctx.strokeStyle = trim; ctx.lineWidth = 7; ctx.stroke();
  const shade = ctx.createRadialGradient(0, 0, 60, 0, 0, 512); shade.addColorStop(0, 'rgba(8,10,26,.34)'); shade.addColorStop(0.32, 'rgba(8,10,26,0)'); shade.addColorStop(0.86, 'rgba(8,10,26,0)'); shade.addColorStop(1, 'rgba(8,10,26,.42)');
  ctx.fillStyle = shade; ctx.fillRect(-C, -C, PX, PX);
  return canvas;
}

/** Face of the ancient stone: rows of angular signs cut into weathered rock. Returns the paint and what shines in it. */
export function ancientStone(rock: string, edge: string, sign: string): { paint: HTMLCanvasElement; glow: HTMLCanvasElement } {
  const PX = 512, r = seeded(7731), [paint, a] = board(PX), [glow, b] = board(PX);
  if (!a || !b) return { paint, glow };
  a.fillStyle = rock; a.fillRect(0, 0, PX, PX); b.fillStyle = '#000'; b.fillRect(0, 0, PX, PX);
  for (let i = 0; i < 420; i++) { a.fillStyle = r() < 0.5 ? `rgba(255,255,255,${(r() * 0.05).toFixed(3)})` : `rgba(4,6,22,${(r() * 0.12).toFixed(3)})`; a.beginPath(); a.ellipse(r() * PX, r() * PX, 5 + r() * 34, 3 + r() * 16, r() * 3, 0, 7); a.fill(); }
  // chipped rim
  a.strokeStyle = edge; a.lineWidth = 13; a.strokeRect(6, 6, PX - 12, PX - 12); a.strokeStyle = 'rgba(4,6,22,.55)'; a.lineWidth = 5; a.strokeRect(22, 22, PX - 44, PX - 44);
  for (let i = 0; i < 26; i++) { const t = r() * PX, s = 5 + r() * 11; a.fillStyle = rock; a.beginPath(); a.ellipse(i % 2 ? t : i % 4 ? 2 : PX - 2, i % 2 ? (i % 3 ? 2 : PX - 2) : t, s, s * 0.8, 0, 0, 7); a.fill(); }
  const rows = 8, cols = 9, w = (PX - 76) / cols, h = (PX - 76) / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = 38 + w * (i + 0.5), y = 38 + h * (j + 0.5), k = Math.min(w, h) * 0.34, lines: number[][] = [];
    // a sign: a frame that is open somewhere, with strokes and a dot inside
    const open = Math.floor(r() * 5), c = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]];
    for (let e = 0; e < 4; e++) if (e !== open) lines.push([...c[e], ...c[e + 1]]);
    if (r() < 0.6) lines.push([-1, 0, r() < 0.5 ? 0.2 : 1, 0]);
    if (r() < 0.55) lines.push([0, -1, 0, r() < 0.5 ? 0 : 1]);
    if (r() < 0.35) lines.push([-0.5, 0.5, 0.5, 0.5]);
    if (r() < 0.22) lines.push([-1, 1, 0, 0]);
    for (const [ctx, color, width, off] of [[a, 'rgba(2,4,16,.8)', 7.5, 0], [a, edge, 2.4, 2.4], [a, sign, 3.6, 0], [b, sign, 4.2, 0]] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'square'; ctx.beginPath();
      for (const [x0, y0, x1, y1] of lines) { ctx.moveTo(x + x0 * k, y + y0 * k + off); ctx.lineTo(x + x1 * k, y + y1 * k + off); }
      ctx.stroke();
    }
  }
  return { paint, glow };
}
