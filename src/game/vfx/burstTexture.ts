import * as THREE from 'three';

/** Uneven tongues of light around a hot middle, for sprites. Drawn once, white on nothing. */
export function burstTexture(): THREE.CanvasTexture {
  const px = 256, canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const c = canvas.getContext('2d');
  if (c) {
    let seed = 41;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    c.translate(px / 2, px / 2);
    const n = 15, tongues = Array.from({ length: n }, () => ({ long: 52 + r() * 72, wide: 0.1 + r() * 0.1, off: (r() - 0.5) * 0.16 }));
    for (const [grow, alpha] of [[1, 0.42], [0.8, 0.7], [0.58, 1]] as const) {
      c.fillStyle = `rgba(255,255,255,${alpha})`;
      c.beginPath();
      tongues.forEach((t, i) => {
        const a = (i / n) * Math.PI * 2 + t.off, foot = 22 * grow;
        if (!i) c.moveTo(Math.cos(a - t.wide * 1.6) * foot, Math.sin(a - t.wide * 1.6) * foot);
        else c.lineTo(Math.cos(a - t.wide * 1.6) * foot, Math.sin(a - t.wide * 1.6) * foot);
        c.lineTo(Math.cos(a) * t.long * grow, Math.sin(a) * t.long * grow);
        c.lineTo(Math.cos(a + t.wide * 1.6) * foot, Math.sin(a + t.wide * 1.6) * foot);
      });
      c.closePath(); c.fill();
    }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
