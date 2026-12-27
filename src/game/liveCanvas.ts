import * as THREE from 'three';

/**
 * A small canvas that is redrawn again and again and shown as a texture (health bars, cast bars).
 *
 * It is kept in main memory, because copying a GPU canvas into WebGL costs about five times as much
 * and ten bars often change in the same frame. It has no mipmaps: three.js would rebuild them after
 * every redraw, although a linear filter never reads them.
 */
export function liveCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { canvas, ctx, tex };
}
