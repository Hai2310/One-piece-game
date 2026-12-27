import * as THREE from 'three';
import { ASSETS } from './assetsManifest';
import type { BaseRigArchetype } from '../../shared/economyCatalog';

export interface LoadedAssets {
  toonGradient3: THREE.Texture;
  toonGradient5: THREE.Texture;
  arenaStone: THREE.Texture;
  oceanWater: THREE.Texture;
  woodCrate: THREE.Texture;
  skyGrandLine: THREE.Texture;
  vfxSlashArc: THREE.Texture;
  vfxHakiLightning: THREE.Texture;
  vfxFireBurst: THREE.Texture;
  vfxNikaCloud: THREE.Texture;
  vfxImpactStar: THREE.Texture;
  vfxShockwaveRing: THREE.Texture;
  contactShadow: THREE.Texture;
  stoneBump: THREE.Texture;
  strawColor: THREE.CanvasTexture;
  strawBump: THREE.CanvasTexture;
  zoroYukata: THREE.CanvasTexture;
  kaidoDragonArm: THREE.CanvasTexture;
  kaidoHybridArm: THREE.CanvasTexture;
  waterNormals: THREE.CanvasTexture;
  craterCrack: THREE.CanvasTexture;
  pirateFlag: THREE.CanvasTexture;
  faces: Record<BaseRigArchetype | 'luffy_gear5' | 'kaido_hybrid', THREE.CanvasTexture>;
  torsos: Record<BaseRigArchetype | 'luffy_gear5' | 'kaido_hybrid', THREE.CanvasTexture>;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 20, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 20, 0.32)');
  grad.addColorStop(1, 'rgba(6, 10, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStoneBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 96 + ((i * 29) % 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 4, 4);
  }
  ctx.strokeStyle = '#505050';
  ctx.lineWidth = 2;
  for (let r = 32; r <= 120; r += 28) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Seamless 128x128 tangent-space water normal map (linear NoColorSpace) for Water.js & PBR ocean
 */
function createWaterNormalsTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const twoPi = Math.PI * 2;

  const heightAt = (u: number, v: number): number =>
    Math.sin(u * twoPi * 3 + v * twoPi * 2) * 0.35 +
    Math.cos(u * twoPi * 5 - v * twoPi * 4) * 0.25 +
    Math.sin(u * twoPi * 8 + v * twoPi * 7) * 0.15 +
    Math.cos(u * twoPi * 11 - v * twoPi * 9) * 0.1;

  const eps = 1 / size;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dx = (heightAt(u + eps, v) - heightAt(u - eps, v)) * 2.4;
      const dy = (heightAt(u, v + eps) - heightAt(u, v - eps)) * 2.4;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * 256x256 Radial fractured stone crater + glowing impact core decal texture
 */
function createCraterCrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.scale(0.5, 0.5);

  // Scorched dark crater basin
  const scorch = ctx.createRadialGradient(256, 256, 8, 256, 256, 220);
  scorch.addColorStop(0, 'rgba(18, 12, 10, 0.92)');
  scorch.addColorStop(0.38, 'rgba(32, 24, 20, 0.65)');
  scorch.addColorStop(0.75, 'rgba(32, 24, 20, 0.18)');
  scorch.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = scorch;
  ctx.beginPath();
  ctx.arc(256, 256, 224, 0, Math.PI * 2);
  ctx.fill();

  // Concentric shattered stone rings
  ctx.strokeStyle = 'rgba(15, 12, 10, 0.85)';
  for (const r of [56, 108, 158]) {
    ctx.lineWidth = r === 56 ? 4.5 : 3;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const jitter = r + Math.sin(i * 3.7 + r) * 8;
      const px = 256 + Math.cos(a) * jitter;
      const py = 256 + Math.sin(a) * jitter;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // Jagged radial fracture fissures with bright inner fissure highlight
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    const baseAngle = (i / rays) * Math.PI * 2 + (i % 2) * 0.14;
    const maxLen = 155 + ((i * 37) % 72);

    const pts: Array<[number, number]> = [[256, 256]];
    let curR = 16;
    let curA = baseAngle;
    while (curR < maxLen) {
      curR += 28;
      curA += Math.sin(curR * 0.15 + i * 2.1) * 0.11;
      pts.push([256 + Math.cos(curA) * curR, 256 + Math.sin(curA) * curR]);
    }

    ctx.strokeStyle = 'rgba(10, 8, 8, 0.95)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 220, 150, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Glowing center impact core
  const core = ctx.createRadialGradient(256, 256, 2, 256, 256, 52);
  core.addColorStop(0, 'rgba(255, 245, 200, 0.85)');
  core.addColorStop(0.5, 'rgba(249, 115, 22, 0.45)');
  core.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(256, 256, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 512x256 Straw Hat / Grand Line Jolly Roger Pirate Flag CanvasTexture
 */
function createPirateFlagTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11141d';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle weathered cloth weave
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Crossbones
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(156, 56);
  ctx.lineTo(356, 200);
  ctx.moveTo(356, 56);
  ctx.lineTo(156, 200);
  ctx.stroke();

  for (const [bx, by] of [
    [152, 54],
    [360, 202],
    [360, 54],
    [152, 202],
  ]) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx - 6, by - 6, 11, 0, Math.PI * 2);
    ctx.arc(bx + 6, by + 6, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Jolly Roger Skull
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(256, 122, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillRect(232, 152, 48, 30);
  ctx.strokeRect(232, 152, 48, 30);

  // Golden Straw Hat Dome + Red Ribbon!
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(256, 108, 48, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(209, 98, 94, 12);

  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.ellipse(256, 110, 74, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Skull eyes & grin
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.arc(238, 132, 10, 0, Math.PI * 2);
  ctx.arc(274, 132, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Woven Straw Hat Albedo + Bump Textures (matches Bandai / Sketchfab Luffy straw weave)
 */
function createStrawWeaveTextures(): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 512;
  cCanvas.height = 512;
  const cCtx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  const baseGrad = cCtx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#f3c349');
  baseGrad.addColorStop(0.6, '#e3ad34');
  baseGrad.addColorStop(1, '#c88d22');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Woven concentric & cross-hatched straw fibers
  for (let y = 0; y < 512; y += 8) {
    cCtx.strokeStyle = y % 16 === 0 ? 'rgba(130, 82, 14, 0.34)' : 'rgba(255, 232, 150, 0.36)';
    cCtx.lineWidth = 3;
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(512, y);
    cCtx.stroke();

    bCtx.strokeStyle = y % 16 === 0 ? '#b8b8b8' : '#585858';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }
  for (let x = 0; x < 512; x += 10) {
    cCtx.strokeStyle = 'rgba(115, 70, 12, 0.22)';
    cCtx.lineWidth = 2;
    cCtx.beginPath();
    for (let y = 0; y < 512; y += 16) {
      cCtx.moveTo(x + ((y / 16) % 2) * 3, y);
      cCtx.lineTo(x + ((y / 16) % 2) * 3, y + 10);
    }
    cCtx.stroke();

    bCtx.strokeStyle = '#dcdcdc';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    for (let y = 0; y < 512; y += 16) {
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + 10);
    }
    bCtx.stroke();
  }

  const color = new THREE.CanvasTexture(cCanvas);
  color.colorSpace = THREE.SRGBColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { color, bump };
}

/**
 * Traditional Wano Seigaiha wave-patterned dark emerald Yukata fabric for Zoro
 */
function createZoroYukataTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
  ctx.lineWidth = 2.5;
  const r = 32;
  for (let row = 0; row < 20; row++) {
    const cy = row * (r * 0.78);
    const offset = (row % 2) * r;
    for (let col = -1; col < 10; col++) {
      const cx = col * (r * 2) + offset;
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.arc(cx, cy, (r * ring) / 3, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Kaido crimson dragon-scale sleeve tattoo on warm muscular Oni skin
 */
function createKaidoDragonArmTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d49a79';
  ctx.fillRect(0, 0, 512, 512);

  // Crimson dragon scale region with gold-edged scales
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(40, 30, 340, 450);

  const sr = 26;
  for (let row = 0; row < 20; row++) {
    const y = 40 + row * 22;
    const off = (row % 2) * sr;
    for (let col = 0; col < 8; col++) {
      const x = 56 + col * (sr * 2) + off;
      if (x > 370) continue;
      ctx.fillStyle = row % 2 === 0 ? '#b91c1c' : '#7f1d1d';
      ctx.strokeStyle = '#eca679';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, sr, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  // White skull motif on lower forearm (iconic Kaido left forearm skull!)
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(200, 415, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(180, 438, 40, 22);
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.arc(186, 414, 9, 0, Math.PI * 2);
  ctx.arc(214, 414, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Kaido Azure Dragon Hybrid (`Uo Uo no Mi: Jinju-kei`) full sapphire-azure dragon scale arm texture
 */
function createKaidoHybridArmTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#0369a1');
  bg.addColorStop(0.5, '#0284c7');
  bg.addColorStop(1, '#075985');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  const sr = 24;
  for (let row = 0; row < 24; row++) {
    const y = 12 + row * 21;
    const off = (row % 2) * sr;
    for (let col = -1; col < 12; col++) {
      const x = col * (sr * 2) + off;
      ctx.fillStyle = row % 2 === 0 ? '#0284c7' : '#0369a1';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, sr, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * High-resolution 1024x1024 Wano-arc Anime Face Texture calibrated to spherical front UVs
 * (u = 0.5 => x = 512 is straight +Z nose bridge; eyes sit at +/-24 deg => x = 512 +/- 68px)
 */
function createAnimeFaceTexture(
  variant: BaseRigArchetype | 'luffy_gear5' | 'kaido_hybrid'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const skinMap: Record<BaseRigArchetype | 'luffy_gear5' | 'kaido_hybrid', [string, string]> = {
    luffy: ['#e2a47b', '#c67d56'],
    luffy_gear5: ['#f4e8dc', '#dac0ad'],
    zoro: ['#dba076', '#bd7c52'],
    sanji: ['#e8b58e', '#ca8d65'],
    kaido: ['#b87352', '#8c4b2d'],
    kaido_hybrid: ['#0284c7', '#075985'],
  };

  const [skinLight, skinWarm] = skinMap[variant];
  const bgGrad = ctx.createRadialGradient(512, 510, 40, 512, 530, 310);
  bgGrad.addColorStop(0, variant === 'kaido_hybrid' ? '#38bdf8' : skinLight);
  bgGrad.addColorStop(0.58, skinLight);
  bgGrad.addColorStop(1, skinWarm);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  if (variant === 'kaido_hybrid') {
    // Canon Wano Hybrid Kaido Azure Dragon scales along forehead, temples, & outer cheekbones!
    const sr = 22;
    for (let row = 0; row < 20; row++) {
      const y = 260 + row * 24;
      const off = (row % 2) * sr;
      for (let col = 0; col < 24; col++) {
        const x = 220 + col * (sr * 1.9) + off;
        const distCenter = Math.abs(x - 512);
        if (distCenter < 105 && y > 440 && y < 670) continue;
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)';
        ctx.fillStyle = row % 2 === 0 ? 'rgba(3, 105, 161, 0.55)' : 'rgba(7, 89, 133, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, y, sr, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  // Jump Force soft subsurface cheek, orbital, & nasal warmth
  for (const cx of [432, 592]) {
    const blush = ctx.createRadialGradient(cx, 554, 6, cx, 554, 58);
    blush.addColorStop(0, 'rgba(205, 86, 66, 0.24)');
    blush.addColorStop(1, 'rgba(205, 86, 66, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 64, 492, 128, 124);
  }

  // Soft 3D realistic nose side-contour gradients + specular bridge highlight (replaces harsh 2D ink wedge!)
  const noseLeftGrad = ctx.createLinearGradient(488, 520, 510, 520);
  noseLeftGrad.addColorStop(0, 'rgba(120, 56, 36, 0)');
  noseLeftGrad.addColorStop(0.65, 'rgba(120, 56, 36, 0.28)');
  noseLeftGrad.addColorStop(1, 'rgba(120, 56, 36, 0.08)');
  ctx.fillStyle = noseLeftGrad;
  ctx.fillRect(488, 488, 22, 82);

  const noseUnderGrad = ctx.createRadialGradient(512, 574, 2, 512, 574, 18);
  noseUnderGrad.addColorStop(0, 'rgba(98, 42, 26, 0.48)');
  noseUnderGrad.addColorStop(1, 'rgba(98, 42, 26, 0)');
  ctx.fillStyle = noseUnderGrad;
  ctx.beginPath();
  ctx.ellipse(512, 574, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle realistic nostrils & bridge specular sheen
  ctx.fillStyle = 'rgba(64, 26, 16, 0.68)';
  ctx.beginPath();
  ctx.ellipse(504, 571, 3.6, 2.1, 0.35, 0, Math.PI * 2);
  ctx.ellipse(520, 571, 3.6, 2.1, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 246, 236, 0.48)';
  ctx.beginPath();
  ctx.ellipse(512, 536, 3.5, 22, 0, 0, Math.PI * 2);
  ctx.ellipse(512, 563, 5.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (variant === 'luffy' || variant === 'luffy_gear5') {
    const isG5 = variant === 'luffy_gear5';

    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const cy = 496;

      // Realistic sclera with soft radial eyeball curvature shading + upper lid cast shadow
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, 37, 31, 0, 0, Math.PI * 2);
      ctx.clip();

      const scleraGrad = ctx.createRadialGradient(cx, cy + 4, 8, cx, cy, 38);
      scleraGrad.addColorStop(0, '#ffffff');
      scleraGrad.addColorStop(0.75, '#f1f5f9');
      scleraGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = scleraGrad;
      ctx.fillRect(cx - 42, cy - 36, 84, 72);

      const lidShadow = ctx.createLinearGradient(0, cy - 32, 0, cy - 4);
      lidShadow.addColorStop(0, 'rgba(71, 85, 105, 0.55)');
      lidShadow.addColorStop(1, 'rgba(71, 85, 105, 0)');
      ctx.fillStyle = lidShadow;
      ctx.fillRect(cx - 42, cy - 36, 84, 34);

      if (isG5) {
        // Gear 5 Sun God Nika glowing crimson-gold ringed iris with radial fibers!
        const irisX = cx - side * 4;
        const irisY = cy + 1;
        const irisGrad = ctx.createRadialGradient(irisX, irisY + 5, 3, irisX, irisY, 21);
        irisGrad.addColorStop(0, '#fde047');
        irisGrad.addColorStop(0.5, '#ef4444');
        irisGrad.addColorStop(0.85, '#991b1b');
        irisGrad.addColorStop(1, '#3b0712');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.arc(irisX, irisY, 20.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.lineWidth = 1.2;
        for (let r = 0; r < 18; r++) {
          const ra = (r / 18) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(irisX + Math.cos(ra) * 7, irisY + Math.sin(ra) * 7);
          ctx.lineTo(irisX + Math.cos(ra) * 19, irisY + Math.sin(ra) * 19);
          ctx.stroke();
        }

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(irisX, irisY, 12.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#090b10';
        ctx.beginPath();
        ctx.arc(irisX, irisY, 6.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(irisX - 6.5, irisY - 6.5, 5.8, 0, Math.PI * 2);
        ctx.arc(irisX + 5.5, irisY + 5.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Jump Force glossy multi-layered dark-amber iris + corneal catchlights!
        const px = cx - side * 4;
        const py = cy + 2;
        const luffyIris = ctx.createRadialGradient(px, py + 5, 2, px, py, 18);
        luffyIris.addColorStop(0, '#78350f');
        luffyIris.addColorStop(0.55, '#291711');
        luffyIris.addColorStop(1, '#090b10');
        ctx.fillStyle = luffyIris;
        ctx.beginPath();
        ctx.arc(px, py, 17.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(217, 119, 6, 0.35)';
        ctx.lineWidth = 1.1;
        for (let r = 0; r < 16; r++) {
          const ra = (r / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(ra) * 6, py + Math.sin(ra) * 6);
          ctx.lineTo(px + Math.cos(ra) * 16, py + Math.sin(ra) * 16);
          ctx.stroke();
        }

        ctx.fillStyle = '#050608';
        ctx.beginPath();
        ctx.arc(px, py, 7.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px - 5.8, py - 5.8, 5.6, 0, Math.PI * 2);
        ctx.arc(px + 4.8, py + 4.8, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Bold inked upper eyelash arch + warm lower eyelid line
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 10.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 37, Math.PI * 1.03, Math.PI * 1.97);
      ctx.stroke();

      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 35.5, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();

      // Subtle double-eyelid anime crease line
      ctx.strokeStyle = 'rgba(72, 36, 24, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 39, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      if (isG5) {
        // Iconic Gear 5 curled cloud-swirl white eyebrows with dark ink border!
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(cx - side * 36, cy - 42);
        ctx.quadraticCurveTo(cx, cy - 54, cx + side * 24, cy - 34);
        ctx.arc(cx - side * 24, cy - 48, 10, 0, Math.PI * 1.65);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8.5;
        ctx.stroke();
      } else {
        // Expressive confident Wano eyebrows closer to eyes for heroic focus
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(cx - side * 39, cy - 38);
        ctx.quadraticCurveTo(cx, cy - 34, cx + side * 30, cy - 24);
        ctx.stroke();
      }
    }

    // Center brow intensity ink lines
    ctx.strokeStyle = 'rgba(58, 26, 16, 0.78)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(497, 466);
    ctx.lineTo(503, 486);
    ctx.moveTo(527, 466);
    ctx.lineTo(521, 486);
    ctx.stroke();

    // Iconic 2-stitch curved scar under Luffy's left eye (+X = canvas right)
    ctx.strokeStyle = '#3b1211';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(550, 540);
    ctx.quadraticCurveTo(582, 553, 614, 535);
    ctx.stroke();
    ctx.lineWidth = 4.8;
    ctx.beginPath();
    ctx.moveTo(568, 533);
    ctx.lineTo(566, 554);
    ctx.moveTo(594, 534);
    ctx.lineTo(597, 554);
    ctx.stroke();

    // Jump Force Heroic Determined Battle Smirk / Grin (realistic shaded lips + subtle pearlescent upper teeth!)
    if (isG5) {
      // Gear 5 joyful Sun God Nika wide grin
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(444, 608);
      ctx.quadraticCurveTo(512, 618, 580, 608);
      ctx.quadraticCurveTo(568, 662, 512, 664);
      ctx.quadraticCurveTo(456, 662, 444, 608);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(440, 604, 144, 66);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(440, 604, 144, 14);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(448, 636);
      ctx.quadraticCurveTo(512, 642, 576, 636);
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(444, 608);
      ctx.quadraticCurveTo(512, 618, 580, 608);
      ctx.quadraticCurveTo(568, 662, 512, 664);
      ctx.quadraticCurveTo(456, 662, 444, 608);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Jump Force Luffy intense confident battle smirk + 3D lower lip shadow!
      const lipGrad = ctx.createLinearGradient(0, 604, 0, 646);
      lipGrad.addColorStop(0, 'rgba(155, 68, 52, 0.36)');
      lipGrad.addColorStop(0.5, 'rgba(225, 138, 112, 0.25)');
      lipGrad.addColorStop(1, 'rgba(110, 44, 28, 0.48)');
      ctx.fillStyle = lipGrad;
      ctx.beginPath();
      ctx.ellipse(514, 626, 52, 18, -0.04, 0, Math.PI * 2);
      ctx.fill();

      // Subtle clenched white teeth gleam inside confident smirk
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e120e';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(458, 618);
      ctx.quadraticCurveTo(514, 624, 572, 608);
      ctx.quadraticCurveTo(558, 638, 514, 638);
      ctx.quadraticCurveTo(472, 637, 458, 618);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lower lip anatomical shadow crease
      ctx.strokeStyle = 'rgba(92, 38, 22, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(488, 654);
      ctx.quadraticCurveTo(514, 662, 540, 652);
      ctx.stroke();
    }
  } else if (variant === 'zoro') {
    // Fierce Wano Roronoa Zoro: piercing crimson-amber right eye + scarred shut left eye!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(406, 486);
    ctx.lineTo(482, 497);
    ctx.lineTo(472, 520);
    ctx.lineTo(416, 514);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(404, 482, 82, 42);
    ctx.fillStyle = 'rgba(140, 138, 172, 0.48)';
    ctx.fillRect(404, 482, 82, 16);

    const zGrad = ctx.createRadialGradient(448, 506, 2, 448, 504, 13);
    zGrad.addColorStop(0, '#fbbf24');
    zGrad.addColorStop(0.65, '#b45309');
    zGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = zGrad;
    ctx.beginPath();
    ctx.arc(448, 504, 12.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.arc(448, 504, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(443, 499, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(406, 486);
    ctx.lineTo(482, 497);
    ctx.lineTo(472, 520);
    ctx.lineTo(416, 514);
    ctx.closePath();
    ctx.stroke();

    // Left eye closed + long vertical Wano scar (canvas right, x = 578)
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(544, 504);
    ctx.quadraticCurveTo(578, 511, 612, 497);
    ctx.stroke();

    ctx.strokeStyle = '#4c1414';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(571, 420);
    ctx.lineTo(585, 575);
    ctx.stroke();

    // Sharp dark-emerald furrowed eyebrows
    ctx.strokeStyle = '#072214';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(400, 468);
    ctx.lineTo(486, 488);
    ctx.moveTo(618, 468);
    ctx.lineTo(538, 488);
    ctx.stroke();

    // Confident Wano swordsman clenched grin
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(452, 612);
    ctx.quadraticCurveTo(512, 622, 576, 605);
    ctx.quadraticCurveTo(560, 654, 512, 654);
    ctx.quadraticCurveTo(464, 652, 452, 612);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(460, 632);
    ctx.quadraticCurveTo(512, 638, 568, 628);
    ctx.stroke();
  } else if (variant === 'sanji') {
    // Cool Onigashima Sanji: sharp ocean-blue visible eye + iconic spiral curly eyebrow!
    for (const side of [-1, 1]) {
      const cx = 512 + side * 62;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 34, 492);
      ctx.lineTo(cx + 34, 490);
      ctx.lineTo(cx + 26, 516);
      ctx.lineTo(cx - 26, 516);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 38, 486, 76, 36);
      ctx.fillStyle = 'rgba(142, 146, 182, 0.46)';
      ctx.fillRect(cx - 38, 486, 76, 14);

      const sGrad = ctx.createRadialGradient(cx, 505, 2, cx, 502, 12);
      sGrad.addColorStop(0, '#60a5fa');
      sGrad.addColorStop(0.65, '#1d4ed8');
      sGrad.addColorStop(1, '#172554');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(cx, 503, 11.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.arc(cx, 503, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 3.5, 499, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 34, 492);
      ctx.lineTo(cx + 34, 490);
      ctx.lineTo(cx + 26, 516);
      ctx.lineTo(cx - 26, 516);
      ctx.closePath();
      ctx.stroke();
    }

    // Iconic tight spiral curly eyebrow above visible left eye (canvas right x = 574)
    ctx.strokeStyle = '#12100e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(614, 466);
    ctx.quadraticCurveTo(576, 480, 548, 474);
    ctx.arc(554, 459, 14.5, Math.PI * 0.5, Math.PI * 2.38);
    ctx.stroke();

    // Suave confident smirk + subtle lip shadow
    ctx.strokeStyle = '#12100e';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(464, 622);
    ctx.quadraticCurveTo(516, 635, 570, 609);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(124, 58, 38, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(498, 646);
    ctx.quadraticCurveTo(514, 652, 530, 645);
    ctx.stroke();

    // Crisp dark-amber Vinsmoke goatee on chin
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(492, 688);
    ctx.lineTo(532, 688);
    ctx.lineTo(512, 734);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (variant === 'kaido' || variant === 'kaido_hybrid') {
    const isHybrid = variant === 'kaido_hybrid';
    // Fierce Wano Kaido Oni / Azure Dragon Hybrid Face (deep orbital shadows, glowing crimson-gold slit eyes, fangs!)
    for (const side of [-1, 1]) {
      const cx = 512 + side * 66;
      const sockGrad = ctx.createRadialGradient(cx, 496, 6, cx, 496, 48);
      sockGrad.addColorStop(0, isHybrid ? 'rgba(8, 28, 52, 0.88)' : 'rgba(28, 8, 12, 0.82)');
      sockGrad.addColorStop(1, 'rgba(8, 28, 52, 0)');
      ctx.fillStyle = sockGrad;
      ctx.beginPath();
      ctx.ellipse(cx, 496, 48, 30, side * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted Oni cheekbone & nasolabial crease
      ctx.strokeStyle = isHybrid ? 'rgba(7, 52, 86, 0.72)' : 'rgba(68, 26, 16, 0.62)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - side * 18, 542);
      ctx.quadraticCurveTo(cx + side * 24, 578, cx + side * 12, 616);
      ctx.stroke();

      ctx.fillStyle = isHybrid ? '#fde047' : '#fef08a';
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(cx - side * 34, 485);
      ctx.lineTo(cx + side * 32, 497);
      ctx.lineTo(cx + side * 22, 514);
      ctx.lineTo(cx - side * 26, 507);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const kIris = ctx.createRadialGradient(cx, 500, 1, cx, 500, 11);
      kIris.addColorStop(0, '#fde047');
      kIris.addColorStop(0.48, '#ef4444');
      kIris.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = kIris;
      ctx.beginPath();
      ctx.arc(cx, 500, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.beginPath();
      ctx.ellipse(cx, 500, 2.4, 8.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heavy furrowed Oni brow ridge + glabella scowl creases
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(398, 456);
    ctx.lineTo(494, 486);
    ctx.moveTo(626, 456);
    ctx.lineTo(530, 486);
    ctx.stroke();

    // Fierce Yonko fanged snarl (sharp shark/dragon teeth in Hybrid!)
    ctx.fillStyle = '#1c0a0a';
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(440, 614);
    ctx.quadraticCurveTo(512, 600, 584, 614);
    ctx.quadraticCurveTo(570, 656, 512, 658);
    ctx.quadraticCurveTo(454, 656, 440, 614);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    if (isHybrid) {
      // Full row of interlocking sharp Azure Dragon fangs!
      for (let fx = 452; fx <= 572; fx += 20) {
        ctx.beginPath();
        ctx.moveTo(fx - 8, 612);
        ctx.lineTo(fx + 8, 612);
        ctx.lineTo(fx, 636);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(fx - 7, 652);
        ctx.lineTo(fx + 7, 652);
        ctx.lineTo(fx, 632);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      for (const fx of [458, 566]) {
        ctx.beginPath();
        ctx.moveTo(fx - 9, 614);
        ctx.lineTo(fx + 9, 614);
        ctx.lineTo(fx, 642);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(468, 612, 88, 15);
      ctx.fillRect(472, 637, 80, 13);
    }

    // Spiked jet-black goatee beard on chin
    ctx.fillStyle = '#090b10';
    ctx.beginPath();
    ctx.moveTo(444, 674);
    ctx.lineTo(466, 738);
    ctx.lineTo(488, 694);
    ctx.lineTo(512, 756);
    ctx.lineTo(536, 694);
    ctx.lineTo(558, 738);
    ctx.lineTo(580, 674);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1024x1024 Painted Wano Anime Torso & Chest Texture (u = 0.5 => x = 512 is front chest center)
 */
function createTorsoTexture(
  variant: BaseRigArchetype | 'luffy_gear5' | 'kaido_hybrid'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  if (variant === 'sanji') {
    // Onigashima Double-Breasted Black & Burgundy Suit Texture
    ctx.fillStyle = '#161924';
    ctx.fillRect(0, 0, 1024, 1024);

    // Center black dress shirt V-zone + golden tie
    ctx.fillStyle = '#0d0f16';
    ctx.beginPath();
    ctx.moveTo(430, 60);
    ctx.lineTo(594, 60);
    ctx.lineTo(512, 480);
    ctx.closePath();
    ctx.fill();

    // Golden silk necktie
    const tieGrad = ctx.createLinearGradient(490, 110, 534, 440);
    tieGrad.addColorStop(0, '#fbbf24');
    tieGrad.addColorStop(0.5, '#f59e0b');
    tieGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = tieGrad;
    ctx.beginPath();
    ctx.moveTo(492, 110);
    ctx.lineTo(532, 110);
    ctx.lineTo(524, 165);
    ctx.lineTo(536, 390);
    ctx.lineTo(512, 455);
    ctx.lineTo(488, 390);
    ctx.lineTo(500, 165);
    ctx.closePath();
    ctx.fill();

    // Burgundy peaked lapels with fine gold trim (matches sanji_anime_portrait!)
    ctx.fillStyle = '#6b1629';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(512 + side * 82, 70);
      ctx.lineTo(512 + side * 158, 180);
      ctx.lineTo(512 + side * 124, 240);
      ctx.lineTo(512 + side * 145, 290);
      ctx.lineTo(512, 510);
      ctx.lineTo(512 + side * 16, 460);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Burgundy pocket square on left chest
    ctx.fillStyle = '#9f1239';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.fillRect(580, 325, 64, 22);
    ctx.strokeRect(580, 325, 64, 22);

    // Double-breasted gold buttons
    for (const bx of [456, 568]) {
      for (const by of [580, 740]) {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    // Jump Force Semi-Realistic Airbrushed Muscular Chest & Abdominal Shading
    const tones: Record<string, [string, string, string]> = {
      luffy: ['#e2a47b', '#b86d46', '#6e321c'],
      luffy_gear5: ['#f4e8dc', '#cfb09b', '#84523d'],
      zoro: ['#dba076', '#b16b42', '#612c17'],
      kaido: ['#bd7c58', '#8e4c2e', '#461d0f'],
    };
    const [baseSkin, shadowSkin, inkCol] = tones[variant] ?? tones.luffy;

    ctx.fillStyle = baseSkin;
    ctx.fillRect(0, 0, 1024, 1024);

    // Soft radial pectoral volume highlights & under-pec anatomical occlusion
    for (const px of [430, 594]) {
      const pecShadow = ctx.createRadialGradient(px, 355, 18, px, 382, 92);
      pecShadow.addColorStop(0, 'rgba(255, 238, 220, 0.26)');
      pecShadow.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
      pecShadow.addColorStop(1, 'rgba(105, 44, 24, 0.34)');
      ctx.fillStyle = pecShadow;
      ctx.beginPath();
      ctx.ellipse(px, 330, 88, 72, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft shaded 6-pack abdominal muscle cushions + linea alba valley
    const sternumGrad = ctx.createLinearGradient(494, 0, 530, 0);
    sternumGrad.addColorStop(0, 'rgba(110, 48, 28, 0)');
    sternumGrad.addColorStop(0.5, 'rgba(110, 48, 28, 0.36)');
    sternumGrad.addColorStop(1, 'rgba(110, 48, 28, 0)');
    ctx.fillStyle = sternumGrad;
    ctx.fillRect(492, 210, 40, 590);

    for (let row = 0; row < 3; row++) {
      const ay = 486 + row * 114;
      for (const ax of [444, 522]) {
        ctx.fillStyle = shadowSkin;
        ctx.beginPath();
        ctx.roundRect(ax, ay, 58, 84, 18);
        ctx.fill();

        const abHighlight = ctx.createLinearGradient(ax, ay, ax, ay + 78);
        abHighlight.addColorStop(0, 'rgba(255, 240, 225, 0.35)');
        abHighlight.addColorStop(0.5, baseSkin);
        abHighlight.addColorStop(1, shadowSkin);
        ctx.fillStyle = abHighlight;
        ctx.beginPath();
        ctx.roundRect(ax + 4, ay + 4, 50, 68, 15);
        ctx.fill();
      }
    }

    // Subtle anatomical crease accents (collarbones & lower pecs)
    ctx.strokeStyle = inkCol;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = variant === 'kaido' ? 5 : 3.2;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(395, 165);
    ctx.quadraticCurveTo(455, 192, 498, 185);
    ctx.moveTo(629, 165);
    ctx.quadraticCurveTo(569, 192, 526, 185);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(358, 356);
    ctx.quadraticCurveTo(436, 402, 506, 368);
    ctx.moveTo(666, 356);
    ctx.quadraticCurveTo(588, 402, 518, 368);
    ctx.stroke();
    ctx.globalAlpha = 1.0;

    if (variant === 'luffy' || variant === 'luffy_gear5') {
      // Iconic jagged Akainu X-Scar centered on Luffy's chest! (matches Sketchfab statue & Wano art)
      ctx.fillStyle = variant === 'luffy_gear5' ? 'rgba(215, 130, 125, 0.55)' : 'rgba(196, 98, 92, 0.72)';
      ctx.strokeStyle = '#6e2a28';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(426, 310);
      ctx.lineTo(462, 300);
      ctx.lineTo(512, 378);
      ctx.lineTo(562, 300);
      ctx.lineTo(598, 310);
      ctx.lineTo(544, 412);
      ctx.lineTo(604, 526);
      ctx.lineTo(566, 540);
      ctx.lineTo(512, 452);
      ctx.lineTo(458, 540);
      ctx.lineTo(420, 526);
      ctx.lineTo(480, 412);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (variant === 'zoro') {
      // Iconic diagonal stitched Mihawk scar across Zoro's chest!
      ctx.strokeStyle = '#5c201e';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(410, 230);
      ctx.lineTo(606, 660);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      for (let t = 0.1; t <= 0.9; t += 0.14) {
        const sx = 410 + (606 - 410) * t;
        const sy = 230 + (660 - 230) * t;
        ctx.beginPath();
        ctx.moveTo(sx - 14, sy + 7);
        ctx.lineTo(sx + 14, sy - 7);
        ctx.stroke();
      }
    } else if (variant === 'kaido') {
      // Canon Wano Kaido Crimson Dragon-Scale Tattoo creeping across his left pec & collarbone (+X = canvas right)!
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(545, 90);
      ctx.quadraticCurveTo(720, 120, 760, 390);
      ctx.quadraticCurveTo(645, 425, 558, 330);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(540, 80, 240, 360);
      const sr = 22;
      for (let row = 0; row < 16; row++) {
        const sy = 95 + row * 21;
        const off = (row % 2) * sr;
        for (let col = 0; col < 8; col++) {
          const sx = 548 + col * (sr * 2) + off;
          ctx.fillStyle = row % 2 === 0 ? '#b91c1c' : '#7f1d1d';
          ctx.strokeStyle = '#eca679';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();

      // Iconic giant jagged Oden Togen Totsuka X-Scar on Kaido's right chest/abs!
      ctx.fillStyle = 'rgba(155, 38, 38, 0.84)';
      ctx.strokeStyle = '#451212';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(390, 470);
      ctx.lineTo(425, 456);
      ctx.lineTo(476, 540);
      ctx.lineTo(558, 442);
      ctx.lineTo(582, 466);
      ctx.lineTo(504, 575);
      ctx.lineTo(568, 690);
      ctx.lineTo(532, 706);
      ctx.lineTo(474, 608);
      ctx.lineTo(400, 704);
      ctx.lineTo(376, 680);
      ctx.lineTo(448, 574);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  if (variant === 'kaido_hybrid') {
    // Canon Wano Uo Uo no Mi Azure Dragon Hybrid Torso:
    // Deep Sapphire-Azure Dragon Scales across shoulders/sides/back + Golden-Tan Dragon Underbelly Scutes on center chest/abs + Oden X-Scar!
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, 1024, 1024);

    const sr = 26;
    for (let row = 0; row < 44; row++) {
      const y = 16 + row * 23;
      const off = (row % 2) * sr;
      for (let col = -1; col < 22; col++) {
        const x = col * (sr * 2) + off;
        ctx.fillStyle = row % 2 === 0 ? '#0284c7' : '#075985';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(x, y, sr, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Center Golden-Tan Dragon Underbelly Plates (`vảy bụng rồng vàng nâu` y hệt phim Wano!)
    const bellyGrad = ctx.createLinearGradient(400, 180, 624, 860);
    bellyGrad.addColorStop(0, '#eab308');
    bellyGrad.addColorStop(0.5, '#d97706');
    bellyGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = bellyGrad;
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(408, 210, 208, 660, 48);
    ctx.fill();
    ctx.stroke();

    // Horizontal segmented dragon belly ridges + twin pectoral contour
    for (let p = 0; p < 7; p++) {
      const py = 260 + p * 84;
      const plateGrad = ctx.createLinearGradient(416, py, 416, py + 72);
      plateGrad.addColorStop(0, '#fde047');
      plateGrad.addColorStop(0.45, '#e5a93c');
      plateGrad.addColorStop(1, '#92400e');
      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(420, py, 184, 68, 16);
      ctx.fill();
      ctx.stroke();
    }

    // Sternum vertical groove
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(512, 220);
    ctx.lineTo(512, 850);
    ctx.stroke();

    // Iconic Oden Togen Totsuka X-Scar seared across Kaido's Hybrid chest/belly plates!
    ctx.fillStyle = 'rgba(185, 28, 28, 0.88)';
    ctx.strokeStyle = '#450a0a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(396, 470);
    ctx.lineTo(430, 456);
    ctx.lineTo(480, 540);
    ctx.lineTo(560, 442);
    ctx.lineTo(584, 466);
    ctx.lineTo(506, 575);
    ctx.lineTo(570, 690);
    ctx.lineTo(534, 706);
    ctx.lineTo(476, 608);
    ctx.lineTo(404, 704);
    ctx.lineTo(380, 680);
    ctx.lineTo(450, 574);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class AssetManager {
  private loader = new THREE.TextureLoader();
  private eagerTextures: THREE.Texture[] = [];
  private lazyTextures: THREE.Texture[] = [];
  public assets!: LoadedAssets;

  async loadAll(renderer: THREE.WebGLRenderer): Promise<LoadedAssets> {
    this.eagerTextures = [];
    this.lazyTextures = [];
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const loadTex = (
      url: string,
      opts?: {
        isToon?: boolean;
        repeat?: [number, number];
        srgb?: boolean;
      }
    ): Promise<THREE.Texture> =>
      new Promise((resolve) => {
        this.loader.load(
          url,
          (tex) => {
            if (opts?.isToon) {
              tex.minFilter = THREE.NearestFilter;
              tex.magFilter = THREE.NearestFilter;
              tex.generateMipmaps = false;
              tex.colorSpace = THREE.NoColorSpace;
            } else {
              if (opts?.srgb !== false) {
                tex.colorSpace = THREE.SRGBColorSpace;
              }
              tex.anisotropy = maxAniso;
            }
            if (opts?.repeat) {
              tex.wrapS = THREE.RepeatWrapping;
              tex.wrapT = THREE.RepeatWrapping;
              tex.repeat.set(opts.repeat[0], opts.repeat[1]);
            }
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          () => {
            const fallback = new THREE.DataTexture(
              new Uint8Array([220, 220, 220, 255]),
              1,
              1
            );
            fallback.needsUpdate = true;
            resolve(fallback);
          }
        );
      });

    const [
      toonGradient3,
      toonGradient5,
      arenaStone,
      oceanWater,
      woodCrate,
      skyGrandLine,
      vfxSlashArc,
      vfxHakiLightning,
      vfxFireBurst,
      vfxNikaCloud,
      vfxImpactStar,
      vfxShockwaveRing,
    ] = await Promise.all([
      loadTex(ASSETS.textures.toonGradient3, { isToon: true }),
      loadTex(ASSETS.textures.toonGradient5, { isToon: true }),
      loadTex(ASSETS.textures.arenaStone, { srgb: true }),
      loadTex(ASSETS.textures.oceanWater, { repeat: [18, 18], srgb: true }),
      loadTex(ASSETS.textures.woodCrate, { srgb: true }),
      loadTex(ASSETS.textures.skyGrandLine, { srgb: true }),
      loadTex(ASSETS.vfx.slashArc, { srgb: true }),
      loadTex(ASSETS.vfx.hakiLightning, { srgb: true }),
      loadTex(ASSETS.vfx.fireBurst, { srgb: true }),
      loadTex(ASSETS.vfx.nikaCloud, { srgb: true }),
      loadTex(ASSETS.vfx.impactStar, { srgb: true }),
      loadTex(ASSETS.vfx.shockwaveRing, { srgb: true }),
    ]);

    const contactShadow = createContactShadowTexture();
    const stoneBump = createStoneBumpTexture();
    const waterNormals = createWaterNormalsTexture();

    const craterCrack = createCraterCrackTexture();
    craterCrack.anisotropy = maxAniso;

    const pirateFlag = createPirateFlagTexture();
    pirateFlag.anisotropy = maxAniso;

    this.eagerTextures.push(
      toonGradient3,
      toonGradient5,
      arenaStone,
      oceanWater,
      woodCrate,
      skyGrandLine,
      vfxSlashArc,
      vfxHakiLightning,
      vfxFireBurst,
      vfxNikaCloud,
      vfxImpactStar,
      vfxShockwaveRing,
      contactShadow,
      stoneBump,
      waterNormals,
      craterCrack,
      pirateFlag
    );

    const defineLazyTex = <T extends object, K extends keyof T>(
      target: T,
      key: K,
      factory: () => THREE.CanvasTexture
    ): void => {
      let cached: THREE.CanvasTexture | undefined;
      Object.defineProperty(target, key, {
        enumerable: true,
        configurable: true,
        get: () => {
          if (!cached) {
            cached = factory();
            cached.anisotropy = maxAniso;
            this.lazyTextures.push(cached);
          }
          return cached;
        },
      });
    };

    const characterVariants: Array<keyof LoadedAssets['faces']> = [
      'luffy',
      'luffy_gear5',
      'zoro',
      'sanji',
      'kaido',
      'kaido_hybrid',
    ];

    const faces = {} as LoadedAssets['faces'];
    const torsos = {} as LoadedAssets['torsos'];
    for (const variant of characterVariants) {
      defineLazyTex(faces, variant, () => createAnimeFaceTexture(variant));
      defineLazyTex(torsos, variant, () => createTorsoTexture(variant));
    }

    let strawCache: { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;
    const getStraw = () => {
      if (!strawCache) {
        strawCache = createStrawWeaveTextures();
        strawCache.color.anisotropy = maxAniso;
        this.lazyTextures.push(strawCache.color, strawCache.bump);
      }
      return strawCache;
    };

    const assetsObj = {
      toonGradient3,
      toonGradient5,
      arenaStone,
      oceanWater,
      woodCrate,
      skyGrandLine,
      vfxSlashArc,
      vfxHakiLightning,
      vfxFireBurst,
      vfxNikaCloud,
      vfxImpactStar,
      vfxShockwaveRing,
      contactShadow,
      stoneBump,
      waterNormals,
      craterCrack,
      pirateFlag,
      faces,
      torsos,
    } as unknown as LoadedAssets;

    Object.defineProperty(assetsObj, 'strawColor', {
      enumerable: true,
      configurable: true,
      get: () => getStraw().color,
    });
    Object.defineProperty(assetsObj, 'strawBump', {
      enumerable: true,
      configurable: true,
      get: () => getStraw().bump,
    });
    defineLazyTex(assetsObj, 'zoroYukata', createZoroYukataTexture);
    defineLazyTex(assetsObj, 'kaidoDragonArm', createKaidoDragonArmTexture);
    defineLazyTex(assetsObj, 'kaidoHybridArm', createKaidoHybridArmTexture);

    this.assets = assetsObj;
    return this.assets;
  }

  dispose(): void {
    if (!this.assets) return;
    for (const tex of this.eagerTextures) {
      tex.dispose();
    }
    this.eagerTextures = [];
    for (const tex of this.lazyTextures) {
      tex.dispose();
    }
    this.lazyTextures = [];
  }
}
