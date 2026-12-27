import { lightArenaMaterial } from './MobaArt';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { StageId } from './types';

/**
 * 360° Painted One Piece Anime Horizon Panoramas (1376x768 widescreen artwork)
 * mapped onto the seamless curved cyclorama behind every stage's 3D Blender landmark.
 */
export const STAGE_PANORAMA_PATHS: Record<StageId, string> = {
  grandline: '/assets/maps/map_grandline.jpg',
  onigashima: '/assets/maps/map_onigashima.jpg',
  marineford: '/assets/maps/map_marineford.jpg',
  shibuya_neo: '/assets/maps/map_shibuya_neo.jpg',
  dressrosa: '/assets/maps/map_dressrosa.jpg',
  enies_lobby: '/assets/maps/map_enies_lobby.jpg',
  egghead_island: '/assets/maps/map_egghead_island.jpg',
  elbaf_yggdrasil: '/assets/maps/map_elbaf_yggdrasil.jpg',
  skypiea_shandora: '/assets/maps/map_skypiea_shandora.jpg',
  impel_down: '/assets/maps/map_impel_down.jpg',
  whole_cake_mirror: '/assets/maps/map_whole_cake_mirror.jpg',
};

/**
 * Sculpted Blender `.glb` 3D Anime Landmarks loaded lazily per stage,
 * automatically converted to Toon cel-shading with lightweight manga ink outlines.
 */
export const STAGE_LANDMARK_GLB_PATHS: Record<StageId, string> = {
  grandline: '/models/arenas/grandline_pirate_cove.glb',
  onigashima: '/models/arenas/onigashima_skull_dome.glb',
  marineford: '/models/arenas/marineford_fortress.glb',
  shibuya_neo: '/models/arenas/shibuya_neo_crossing.glb',
  dressrosa: '/models/arenas/dressrosa_colosseum.glb',
  enies_lobby: '/models/arenas/enies_lobby_tower.glb',
  egghead_island: '/models/arenas/egghead_labophase.glb',
  elbaf_yggdrasil: '/models/arenas/elbaf_yggdrasil.glb',
  skypiea_shandora: '/models/arenas/skypiea_shandora.glb',
  impel_down: '/models/arenas/impel_down_inferno.glb',
  whole_cake_mirror: '/models/arenas/whole_cake_mirror.glb',
};

interface StagePanoramaConfig {
  tintHex: number;
  rimHex: number;
  opacity: number;
  vCropMin: number;
  vCropMax: number;
}

const STAGE_PANORAMA_CONFIG: Record<StageId, StagePanoramaConfig> = {
  grandline: { tintHex: 0xfef9f0, rimHex: 0x7dd3fc, opacity: 0.86, vCropMin: 0.25, vCropMax: 0.99 },
  onigashima: { tintHex: 0xf5e8ff, rimHex: 0xf43f5e, opacity: 0.9, vCropMin: 0.24, vCropMax: 0.99 },
  marineford: { tintHex: 0xffefe0, rimHex: 0xfb923c, opacity: 0.88, vCropMin: 0.3, vCropMax: 0.99 },
  shibuya_neo: { tintHex: 0xdcf4ff, rimHex: 0x22d3ee, opacity: 0.88, vCropMin: 0.22, vCropMax: 0.99 },
  dressrosa: { tintHex: 0xfff8e7, rimHex: 0xfbbf24, opacity: 0.88, vCropMin: 0.24, vCropMax: 0.99 },
  enies_lobby: { tintHex: 0xf0f9ff, rimHex: 0x38bdf8, opacity: 0.86, vCropMin: 0.24, vCropMax: 0.99 },
  egghead_island: { tintHex: 0xf0fbff, rimHex: 0x67e8f9, opacity: 0.88, vCropMin: 0.18, vCropMax: 0.99 },
  elbaf_yggdrasil: { tintHex: 0xfef3d8, rimHex: 0xf59e0b, opacity: 0.88, vCropMin: 0.22, vCropMax: 0.99 },
  skypiea_shandora: { tintHex: 0xfffdf0, rimHex: 0xfef08a, opacity: 0.86, vCropMin: 0.22, vCropMax: 0.99 },
  impel_down: { tintHex: 0xffdfd6, rimHex: 0xf97316, opacity: 0.9, vCropMin: 0.22, vCropMax: 0.99 },
  whole_cake_mirror: { tintHex: 0xfde8ff, rimHex: 0xf472b6, opacity: 0.88, vCropMin: 0.22, vCropMax: 0.99 },
};

const MANGA_INK_HEX = 0x120d1c;
const MAX_OUTLINE_VERTICES = 12000;

// ---------------------------------------------------------------------------
// Shared lightweight GLTFLoader + MeshoptDecoder + DRACOLoader
// ---------------------------------------------------------------------------
let sharedArenaDracoLoader: DRACOLoader | null = null;
let sharedArenaGltfLoader: GLTFLoader | null = null;
let meshoptReadyPromise: Promise<void> | null = null;

function ensureMeshoptReady(): Promise<void> {
  if (!meshoptReadyPromise) {
    meshoptReadyPromise =
      MeshoptDecoder?.supported && MeshoptDecoder.ready
        ? Promise.resolve(MeshoptDecoder.ready).catch(() => {
            // Non-fatal fallback if WASM decoder is unavailable
          })
        : Promise.resolve();
  }
  return meshoptReadyPromise;
}

function getArenaGltfLoader(): GLTFLoader {
  if (!sharedArenaGltfLoader) {
    sharedArenaGltfLoader = new GLTFLoader();
    if (!sharedArenaDracoLoader) {
      sharedArenaDracoLoader = new DRACOLoader();
      sharedArenaDracoLoader.setDecoderPath('/draco/');
    }
    sharedArenaGltfLoader.setDRACOLoader(sharedArenaDracoLoader);
    if (MeshoptDecoder?.supported) {
      sharedArenaGltfLoader.setMeshoptDecoder(MeshoptDecoder);
    }
  }
  return sharedArenaGltfLoader;
}

// ---------------------------------------------------------------------------
// Shared Manga Ink Outline ShaderMaterial (supports both Mesh & InstancedMesh)
// ---------------------------------------------------------------------------
function createMangaInkOutlineMaterial(
  outlineWidth: number,
  inkHex = MANGA_INK_HEX,
  adaptiveDistanceScale = 0.015,
  minScale = 0.5,
  maxScale = 2.4
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uOutlineColor: { value: new THREE.Color(inkHex) },
        uOutlineWidth: { value: outlineWidth },
        uAdaptiveScale: { value: adaptiveDistanceScale },
        uMinScale: { value: minScale },
        uMaxScale: { value: maxScale },
      },
    ]),
    vertexShader: /* glsl */ `
      uniform float uOutlineWidth;
      uniform float uAdaptiveScale;
      uniform float uMinScale;
      uniform float uMaxScale;
      #include <fog_pars_vertex>
      void main() {
        vec4 localPosition = vec4(position, 1.0);
        vec3 localNormal = normal;
        #ifdef USE_INSTANCING
          localPosition = instanceMatrix * localPosition;
          vec3 col0 = instanceMatrix[0].xyz;
          vec3 col1 = instanceMatrix[1].xyz;
          vec3 col2 = instanceMatrix[2].xyz;
          localNormal = (col0 / max(1e-4, dot(col0, col0))) * normal.x
                      + (col1 / max(1e-4, dot(col1, col1))) * normal.y
                      + (col2 / max(1e-4, dot(col2, col2))) * normal.z;
        #endif
        vec4 mvPosition = modelViewMatrix * localPosition;
        vec3 viewNormal = normalize(normalMatrix * localNormal);
        float dist = max(1.0, -mvPosition.z);
        float thickness = uOutlineWidth * clamp(dist * uAdaptiveScale, uMinScale, uMaxScale);
        mvPosition.xyz += viewNormal * thickness;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uOutlineColor;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uOutlineColor, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
    transparent: false,
    fog: true,
  });
}

// ---------------------------------------------------------------------------
// Seeded deterministic PRNG for hand-inked procedural floor artwork & rocks
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStageSeed(stage: StageId): number {
  let h = 2166136261;
  for (let i = 0; i < stage.length; i++) {
    h ^= stage.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// 1024x1024 Bespoke Hand-Inked Anime Battle Floor Texture Generator
// ---------------------------------------------------------------------------
interface FloorStonePalette {
  baseBg: string;
  stones: string[];
  highlight: string;
  shadow: string;
  ink: string;
  crackColor: string;
  crackGlow?: string;
}

const FLOOR_STONE_PALETTES: Record<StageId, FloorStonePalette> = {
  grandline: {
    baseBg: '#8f724d',
    stones: ['#d8ba8c', '#cca977', '#e5ca9d', '#bd9868', '#d3b282'],
    highlight: 'rgba(255, 248, 224, 0.56)',
    shadow: 'rgba(68, 45, 24, 0.34)',
    ink: '#14121d',
    crackColor: '#1a141e',
  },
  onigashima: {
    baseBg: '#2e3142',
    stones: ['#596078', '#4c5269', '#676e88', '#43485e', '#535971'],
    highlight: 'rgba(186, 196, 232, 0.42)',
    shadow: 'rgba(14, 12, 26, 0.52)',
    ink: '#14121d',
    crackColor: '#0e0b16',
    crackGlow: 'rgba(192, 132, 252, 0.55)',
  },
  marineford: {
    baseBg: '#b8ae9e',
    stones: ['#ede6d8', '#e3dac9', '#f4efe5', '#d9cfbc', '#e9e1d2'],
    highlight: 'rgba(255, 255, 252, 0.72)',
    shadow: 'rgba(84, 74, 62, 0.28)',
    ink: '#14121d',
    crackColor: '#1c191e',
  },
  shibuya_neo: {
    baseBg: '#1c2230',
    stones: ['#2c3448', '#252c3d', '#343d54', '#212736'],
    highlight: 'rgba(125, 211, 252, 0.22)',
    shadow: 'rgba(6, 9, 18, 0.58)',
    ink: '#14121d',
    crackColor: '#0c0f1a',
    crackGlow: 'rgba(56, 189, 248, 0.45)',
  },
  dressrosa: {
    baseBg: '#a87d44',
    stones: ['#e9c98f', '#deb775', '#f3d8a4', '#cfa462', '#e4bf81'],
    highlight: 'rgba(255, 251, 235, 0.62)',
    shadow: 'rgba(110, 66, 22, 0.32)',
    ink: '#14121d',
    crackColor: '#261812',
  },
  enies_lobby: {
    baseBg: '#9f9685',
    stones: ['#e4dbc8', '#d7ccb5', '#eee6d6', '#cabda4', '#dfd5c0'],
    highlight: 'rgba(255, 253, 245, 0.62)',
    shadow: 'rgba(64, 58, 52, 0.30)',
    ink: '#14121d',
    crackColor: '#1b1a22',
  },
  egghead_island: {
    baseBg: '#89b4c9',
    stones: ['#e2f2fa', '#cfe8f5', '#eef8fd', '#bddff0', '#d7eef9'],
    highlight: 'rgba(255, 255, 255, 0.85)',
    shadow: 'rgba(15, 62, 94, 0.26)',
    ink: '#14121d',
    crackColor: '#0f2940',
    crackGlow: 'rgba(34, 211, 238, 0.72)',
  },
  elbaf_yggdrasil: {
    baseBg: '#5e5a50',
    stones: ['#9c978c', '#898377', '#aea99e', '#787266', '#928c81'],
    highlight: 'rgba(242, 238, 220, 0.48)',
    shadow: 'rgba(32, 28, 22, 0.44)',
    ink: '#14121d',
    crackColor: '#161412',
    crackGlow: 'rgba(245, 158, 11, 0.5)',
  },
  skypiea_shandora: {
    baseBg: '#a68336',
    stones: ['#ecd284', '#e0c068', '#f6e3a5', '#cca74c', '#e6c874'],
    highlight: 'rgba(255, 252, 224, 0.72)',
    shadow: 'rgba(112, 74, 16, 0.34)',
    ink: '#14121d',
    crackColor: '#2b1d0c',
  },
  impel_down: {
    baseBg: '#261e24',
    stones: ['#4c444e', '#3e3740', '#5b525e', '#332d35', '#463f48'],
    highlight: 'rgba(251, 146, 60, 0.28)',
    shadow: 'rgba(10, 6, 10, 0.62)',
    ink: '#14121d',
    crackColor: '#0f080c',
    crackGlow: 'rgba(249, 115, 22, 0.92)',
  },
  whole_cake_mirror: {
    baseBg: '#581c87',
    stones: ['#fdf2f8', '#f5d0fe', '#7e22ce', '#6b21a8'],
    highlight: 'rgba(255, 255, 255, 0.76)',
    shadow: 'rgba(46, 16, 101, 0.38)',
    ink: '#14121d',
    crackColor: '#2e1065',
  },
};

function drawHandInkedStoneArcSlab(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  a0: number,
  a1: number,
  fill: string,
  highlight: string,
  shadow: string,
  ink: string,
  rand: () => number,
  lineWidth = 3.2
): void {
  const gapR = 2.4;
  const r0 = rInner + gapR;
  const r1 = rOuter - gapR;
  if (r1 <= r0 + 2) return;

  const arcSteps = Math.max(2, Math.ceil(((a1 - a0) * rOuter) / 36));
  const pts: Array<[number, number]> = [];

  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const ang = a0 + (a1 - a0) * t;
    const jR = i === 0 || i === arcSteps ? 0 : (rand() - 0.5) * 4.5;
    pts.push([cx + Math.cos(ang) * (r0 + jR), cy + Math.sin(ang) * (r0 + jR)]);
  }
  for (let i = arcSteps; i >= 0; i--) {
    const t = i / arcSteps;
    const ang = a0 + (a1 - a0) * t;
    const jR = i === 0 || i === arcSteps ? 0 : (rand() - 0.5) * 4.5;
    pts.push([cx + Math.cos(ang) * (r1 + jR), cy + Math.sin(ang) * (r1 + jR)]);
  }

  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [px, py] = pts[i];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();

  // Cel-shaded directional bevel: sunlit top-left inner stroke, shadow bottom-right
  ctx.save();
  ctx.clip();

  // Inner shadow offset (bottom-right)
  ctx.translate(3.5, 3.5);
  ctx.strokeStyle = shadow;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Sunlit cel highlight bevel (top-left)
  ctx.translate(-6.5, -6.5);
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 5.5;
  ctx.stroke();

  // Subtle hand-painted anime hatching streaks inside ~35% of stones
  if (rand() < 0.38) {
    const midA = (a0 + a1) * 0.5;
    const midR = (r0 + r1) * 0.5;
    const mx = cx + Math.cos(midA) * midR;
    const my = cy + Math.sin(midA) * midR;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.strokeStyle = shadow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx - 10, my - 5);
    ctx.lineTo(mx + 6, my + 7);
    ctx.moveTo(mx - 4, my - 9);
    ctx.lineTo(mx + 12, my + 3);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp hand-inked manga stone contour
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawRadialAnimeFlagstones(
  ctx: CanvasRenderingContext2D,
  palette: FloorStonePalette,
  rand: () => number,
  options?: {
    startRadius?: number;
    maxRadius?: number;
    ringStep?: number;
    lineWidth?: number;
  }
): void {
  const cx = 512;
  const cy = 512;
  const startR = options?.startRadius ?? 54;
  const maxR = options?.maxRadius ?? 730;
  const ringStep = options?.ringStep ?? 56;
  const lineWidth = options?.lineWidth ?? 3.4;

  // Center polygonal keystone cluster
  const centerPetals = 8;
  for (let i = 0; i < centerPetals; i++) {
    const a0 = (i / centerPetals) * Math.PI * 2;
    const a1 = ((i + 1) / centerPetals) * Math.PI * 2;
    const fill = palette.stones[Math.floor(rand() * palette.stones.length)];
    drawHandInkedStoneArcSlab(
      ctx,
      cx,
      cy,
      6,
      startR,
      a0,
      a1,
      fill,
      palette.highlight,
      palette.shadow,
      palette.ink,
      rand,
      lineWidth
    );
  }

  // Concentric staggered interlocking anime stone courses out past corners
  let r = startR;
  let ringIdx = 0;
  while (r < maxR) {
    const step = ringStep * (0.86 + rand() * 0.28);
    const nextR = r + step;
    const circumference = Math.PI * 2 * (r + step * 0.5);
    const stoneTargetWidth = 68 + (ringIdx % 2) * 14;
    const segCount = Math.max(8, Math.round(circumference / stoneTargetWidth));
    const phaseOffset = (ringIdx * 0.6180339) * Math.PI * 2;

    let aCursor = phaseOffset;
    const fullCircle = phaseOffset + Math.PI * 2;
    for (let s = 0; s < segCount; s++) {
      const remaining = fullCircle - aCursor;
      const isLast = s === segCount - 1;
      const baseSpan = (Math.PI * 2) / segCount;
      const span = isLast ? remaining : Math.min(remaining * 0.85, baseSpan * (0.76 + rand() * 0.48));
      const fill = palette.stones[Math.floor(rand() * palette.stones.length)];
      drawHandInkedStoneArcSlab(
        ctx,
        cx,
        cy,
        r,
        nextR,
        aCursor,
        aCursor + span,
        fill,
        palette.highlight,
        palette.shadow,
        palette.ink,
        rand,
        lineWidth
      );
      aCursor += span;
    }

    r = nextR;
    ringIdx++;
  }
}

function drawMangaBattleCracks(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  inkColor: string,
  glowColor: string | undefined,
  crackClusters: number,
  glowWidth = 6.5
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let c = 0; c < crackClusters; c++) {
    const ang = rand() * Math.PI * 2;
    const dist = 90 + rand() * 340;
    let x = 512 + Math.cos(ang) * dist;
    let y = 512 + Math.sin(ang) * dist;
    let dir = rand() * Math.PI * 2;
    const segs = 5 + Math.floor(rand() * 6);
    const pts: Array<[number, number]> = [[x, y]];

    for (let s = 0; s < segs; s++) {
      const len = 18 + rand() * 30;
      dir += (rand() - 0.5) * 0.95;
      x += Math.cos(dir) * len;
      y += Math.sin(dir) * len;
      pts.push([x, y]);
    }

    if (glowColor) {
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = glowWidth;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
        else ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();
    }

    // Crisp dark ink fissure
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();

    // Small fork crack
    if (pts.length >= 4) {
      const branchStart = pts[2];
      const bDir = dir + (rand() < 0.5 ? 0.85 : -0.85);
      const bx1 = branchStart[0] + Math.cos(bDir) * 24;
      const by1 = branchStart[1] + Math.sin(bDir) * 24;
      const bx2 = bx1 + Math.cos(bDir + (rand() - 0.5) * 0.6) * 18;
      const by2 = by1 + Math.sin(bDir + (rand() - 0.5) * 0.6) * 18;
      if (glowColor) {
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = glowWidth * 0.6;
        ctx.beginPath();
        ctx.moveTo(branchStart[0], branchStart[1]);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(bx2, by2);
        ctx.stroke();
      }
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(branchStart[0], branchStart[1]);
      ctx.lineTo(bx1, by1);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEggheadHexLabFloor(
  ctx: CanvasRenderingContext2D,
  palette: FloorStonePalette,
  rand: () => number
): void {
  ctx.fillStyle = palette.baseBg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Interlocking precision anime hexagonal lab panels
  const hexR = 46;
  const dx = hexR * 1.5;
  const dy = hexR * Math.sqrt(3);

  for (let col = -1; col <= 16; col++) {
    for (let row = -1; row <= 14; row++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      const distCenter = Math.hypot(cx - 512, cy - 512);
      const fill = palette.stones[(Math.abs(col * 7 + row * 13) + Math.floor(rand() * 2)) % palette.stones.length];

      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * (hexR - 2.2);
        const py = cy + Math.sin(a) * (hexR - 2.2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      // Glossy top-left anime cel highlight edge
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 2; i <= 4; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * (hexR - 5);
        const py = cy + Math.sin(a) * (hexR - 5);
        if (i === 2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Crisp dark ink panel seam
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Subtle glowing cyan/magenta tech node inside selected panels
      if (distCenter > 110 && distCenter < 460 && rand() < 0.24) {
        ctx.strokeStyle = rand() < 0.72 ? 'rgba(34, 211, 238, 0.78)' : 'rgba(244, 114, 182, 0.74)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, hexR * 0.42, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // Concentric Vegapunk Labophase glowing energy channels
  const rings = [
    { r: 118, col: '#22d3ee', w: 6 },
    { r: 265, col: '#38bdf8', w: 5 },
    { r: 418, col: '#f472b6', w: 6 },
    { r: 468, col: '#22d3ee', w: 8 },
  ];
  for (const ring of rings) {
    ctx.strokeStyle = '#14121d';
    ctx.lineWidth = ring.w + 5;
    ctx.beginPath();
    ctx.arc(512, 512, ring.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ring.col;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    ctx.arc(512, 512, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 8 radial glowing data conduits
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = '#14121d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(512 + Math.cos(a) * 118, 512 + Math.sin(a) * 118);
    ctx.lineTo(512 + Math.cos(a) * 468, 512 + Math.sin(a) * 468);
    ctx.stroke();

    ctx.strokeStyle = i % 2 === 0 ? '#67e8f9' : '#f472b6';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
}

function drawWholeCakePatisserieFloor(
  ctx: CanvasRenderingContext2D,
  palette: FloorStonePalette,
  rand: () => number
): void {
  ctx.fillStyle = '#3b0764';
  ctx.fillRect(0, 0, 1024, 1024);

  const tile = 64;
  for (let y = 0; y < 1024; y += tile) {
    for (let x = 0; x < 1024; x += tile) {
      const isLight = ((x / tile + y / tile) & 1) === 0;
      const base = isLight
        ? rand() < 0.5
          ? '#fdf2f8'
          : '#fae8ff'
        : rand() < 0.5
          ? '#701a75'
          : '#581c87';

      ctx.fillStyle = base;
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

      // Soft cel-shaded marble diagonal vein
      ctx.strokeStyle = isLight ? 'rgba(244, 114, 182, 0.28)' : 'rgba(232, 121, 249, 0.24)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + tile - 10);
      ctx.quadraticCurveTo(x + tile * 0.5, y + tile * 0.45, x + tile - 8, y + 10);
      ctx.stroke();

      // Glossy top-left bevel
      ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(245, 208, 254, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 5, y + tile - 6);
      ctx.lineTo(x + 5, y + 5);
      ctx.lineTo(x + tile - 6, y + 5);
      ctx.stroke();

      // Hand-inked tile grout border
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, tile - 3, tile - 3);

      // Tiny gold filigree stud at tile corners
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#14121d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Ornate concentric gilded rococo frame rings
  for (const r of [140, 320, 456]) {
    ctx.strokeStyle = '#14121d';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(512, 512, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(512, 512, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle mirror-dimension fracture glints
  drawMangaBattleCracks(ctx, rand, '#1e1033', 'rgba(244, 114, 182, 0.45)', 7, 4.5);
}

function drawShibuyaNeoAsphaltFloor(
  ctx: CanvasRenderingContext2D,
  palette: FloorStonePalette,
  rand: () => number
): void {
  ctx.fillStyle = palette.baseBg;
  ctx.fillRect(0, 0, 1024, 1024);

  // Textured anime wet asphalt aggregate patches
  for (let i = 0; i < 650; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const w = 8 + rand() * 28;
    const h = 4 + rand() * 16;
    ctx.fillStyle = palette.stones[Math.floor(rand() * palette.stones.length)];
    ctx.globalAlpha = 0.48;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalAlpha = 1;

  // Shibuya Scramble Intersection Crosswalk Bands (diagonal + orthogonal)
  ctx.save();
  ctx.translate(512, 512);
  for (let b = 0; b < 4; b++) {
    ctx.save();
    ctx.rotate((b * Math.PI) / 2);
    for (let s = -4; s <= 4; s++) {
      const sx = s * 44 - 13;
      const sy = 195;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      ctx.strokeStyle = '#14121d';
      ctx.lineWidth = 3.2;
      ctx.fillRect(sx, sy, 26, 86);
      ctx.strokeRect(sx, sy, 26, 86);
    }
    // Double yellow road divider lines
    ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.fillRect(-10, 300, 7, 212);
    ctx.fillRect(3, 300, 7, 212);
    ctx.strokeStyle = '#14121d';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, 300, 7, 212);
    ctx.strokeRect(3, 300, 7, 212);
    ctx.restore();
  }
  ctx.restore();

  // Rain-slick neon cyan & magenta anime puddle reflections
  for (let p = 0; p < 18; p++) {
    const px = 90 + rand() * 844;
    const py = 90 + rand() * 844;
    const rx = 28 + rand() * 68;
    const ry = 14 + rand() * 34;
    const isCyan = p % 2 === 0;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, rx);
    grad.addColorStop(0, isCyan ? 'rgba(34, 211, 238, 0.42)' : 'rgba(232, 121, 249, 0.38)');
    grad.addColorStop(0.6, isCyan ? 'rgba(14, 116, 144, 0.20)' : 'rgba(162, 28, 175, 0.18)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rand() * Math.PI);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hand-inked manhole & street seams
  ctx.strokeStyle = '#14121d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(512, 512, 165, 0, Math.PI * 2);
  ctx.stroke();

  drawMangaBattleCracks(ctx, rand, '#0b0f1c', 'rgba(56, 189, 248, 0.42)', 11, 5.5);
}

function createBespokeAnimeFloorTexture(stage: StageId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(hashStageSeed(stage));
  const palette = FLOOR_STONE_PALETTES[stage];

  if (stage === 'egghead_island') {
    drawEggheadHexLabFloor(ctx, palette, rand);
  } else if (stage === 'whole_cake_mirror') {
    drawWholeCakePatisserieFloor(ctx, palette, rand);
  } else if (stage === 'shibuya_neo') {
    drawShibuyaNeoAsphaltFloor(ctx, palette, rand);
  } else {
    // Base mortar fill + irregular interlocking hand-inked anime flagstones
    ctx.fillStyle = palette.baseBg;
    ctx.fillRect(0, 0, 1024, 1024);

    const ringStep =
      stage === 'elbaf_yggdrasil'
        ? 68
        : stage === 'marineford'
          ? 60
          : stage === 'impel_down'
            ? 52
            : 56;

    drawRadialAnimeFlagstones(ctx, palette, rand, {
      startRadius: 58,
      maxRadius: 735,
      ringStep,
      lineWidth: stage === 'marineford' || stage === 'enies_lobby' ? 3.0 : 3.6,
    });

    // Stage-specific iconic One Piece floor artistry
    if (stage === 'onigashima') {
      // Scorched battle soot rings + manga battle cracks + fallen pink Wano sakura petals!
      const soot = ctx.createRadialGradient(512, 512, 40, 512, 512, 460);
      soot.addColorStop(0, 'rgba(24, 14, 42, 0.24)');
      soot.addColorStop(0.65, 'rgba(15, 10, 28, 0.06)');
      soot.addColorStop(1, 'rgba(20, 8, 30, 0.34)');
      ctx.fillStyle = soot;
      ctx.fillRect(0, 0, 1024, 1024);

      drawMangaBattleCracks(ctx, rand, palette.crackColor, palette.crackGlow, 14, 6);

      // Hand-inked pink cherry blossom petals scattered across rooftop stones
      for (let i = 0; i < 68; i++) {
        const a = rand() * Math.PI * 2;
        const r = 45 + rand() * 435;
        const px = 512 + Math.cos(a) * r;
        const py = 512 + Math.sin(a) * r;
        const size = 6 + rand() * 7;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = rand() < 0.55 ? '#f9a8d4' : '#f472b6';
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.quadraticCurveTo(size * 0.9, -size * 0.2, 0, size);
        ctx.quadraticCurveTo(-size * 0.9, -size * 0.2, 0, -size);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Glowing volcanic ash embers
      for (let i = 0; i < 40; i++) {
        const px = 60 + rand() * 904;
        const py = 60 + rand() * 904;
        ctx.fillStyle = rand() < 0.5 ? 'rgba(251, 146, 60, 0.8)' : 'rgba(253, 224, 71, 0.72)';
        ctx.beginPath();
        ctx.arc(px, py, 2 + rand() * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (stage === 'marineford') {
      // Gleaming gold Marine plaza inlay bands + 4 cardinal ceremonial lines + frost glaze near bay edge
      for (const r of [145, 315, 455]) {
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.arc(512, 512, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 5.5;
        ctx.stroke();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(512 + Math.cos(a) * 145, 512 + Math.sin(a) * 145);
        ctx.lineTo(512 + Math.cos(a) * 455, 512 + Math.sin(a) * 455);
        ctx.stroke();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      // Subtle Aokiji glacial frost sheen near outer rim
      const frost = ctx.createRadialGradient(512, 512, 360, 512, 512, 505);
      frost.addColorStop(0, 'rgba(186, 230, 253, 0)');
      frost.addColorStop(1, 'rgba(186, 230, 253, 0.28)');
      ctx.fillStyle = frost;
      ctx.fillRect(0, 0, 1024, 1024);

      drawMangaBattleCracks(ctx, rand, palette.crackColor, undefined, 10);
    } else if (stage === 'dressrosa') {
      // Warm Roman amphitheater bronze ring, sandy scuffs & crimson rose petals
      for (const r of [158, 345, 464]) {
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(512, 512, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = r === 345 ? '#dc2626' : '#f59e0b';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      drawMangaBattleCracks(ctx, rand, palette.crackColor, undefined, 9);

      // Crimson Dressrosa rose petals
      for (let i = 0; i < 48; i++) {
        const a = rand() * Math.PI * 2;
        const r = 60 + rand() * 410;
        ctx.save();
        ctx.translate(512 + Math.cos(a) * r, 512 + Math.sin(a) * r);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = rand() < 0.7 ? '#e11d48' : '#fb7185';
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (stage === 'enies_lobby') {
      // Carved judicial courthouse border & royal World Government navy/gold tile trim
      for (const r of [205, 438]) {
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.arc(512, 512, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      drawMangaBattleCracks(ctx, rand, palette.crackColor, undefined, 9);
    } else if (stage === 'elbaf_yggdrasil') {
      // Mossy crevices & carved glowing Norse amber runes along the ancient stone ring!
      for (let i = 0; i < 55; i++) {
        const a = rand() * Math.PI * 2;
        const r = 75 + rand() * 415;
        const mx = 512 + Math.cos(a) * r;
        const my = 512 + Math.sin(a) * r;
        ctx.fillStyle = rand() < 0.5 ? 'rgba(77, 124, 15, 0.72)' : 'rgba(101, 163, 13, 0.65)';
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(mx, my, 10 + rand() * 14, 5 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Carved glowing amber Norse rune circle
      const runeRadius = 260;
      ctx.strokeStyle = '#14121d';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(512, 512, runeRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.stroke();

      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.save();
        ctx.translate(512 + Math.cos(a) * (runeRadius + 28), 512 + Math.sin(a) * (runeRadius + 28));
        ctx.rotate(a + Math.PI / 2);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(0, 11);
        ctx.moveTo(0, -10);
        ctx.lineTo(7, -3);
        ctx.moveTo(0, 0);
        ctx.lineTo(-7, 7);
        ctx.stroke();
        ctx.restore();
      }
      drawMangaBattleCracks(ctx, rand, palette.crackColor, palette.crackGlow, 10, 5);
    } else if (stage === 'skypiea_shandora') {
      // Golden Shandora Aztec stepped geometric border + turquoise inlays + white Sky Cloud wisps
      for (const r of [145, 295, 446]) {
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.arc(512, 512, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = r === 295 ? '#0d9488' : '#facc15';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      // Stepped Mesoamerican gold teeth around ring
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#14121d';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        ctx.save();
        ctx.translate(512 + Math.cos(a) * 316, 512 + Math.sin(a) * 316);
        ctx.rotate(a);
        ctx.fillRect(-6, -10, 12, 20);
        ctx.strokeRect(-6, -10, 12, 20);
        ctx.restore();
      }
      // Dreamy white cloud-sea curl wisps near outer rim
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + rand() * 0.2;
        const r = 425 + rand() * 55;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.arc(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, 24 + rand() * 20, 0, Math.PI * 2);
        ctx.fill();
      }
      drawMangaBattleCracks(ctx, rand, palette.crackColor, undefined, 8);
    } else if (stage === 'impel_down') {
      // Blazing Hell molten lava fissures + riveted prison iron ring
      drawMangaBattleCracks(ctx, rand, '#11060a', 'rgba(249, 115, 22, 0.92)', 18, 10);
      // Inner molten core highlights inside hottest cracks
      drawMangaBattleCracks(ctx, mulberry32(hashStageSeed(stage) + 1), '#7c2d12', 'rgba(253, 224, 71, 0.78)', 10, 4.5);

      ctx.strokeStyle = '#14121d';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(512, 512, 456, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 6;
      ctx.stroke();
    } else {
      // Grand Line weathered coastal pirate island stone + sunlit sand pockets + rim grass tufts
      for (let i = 0; i < 24; i++) {
        const a = rand() * Math.PI * 2;
        const r = 90 + rand() * 380;
        const sx = 512 + Math.cos(a) * r;
        const sy = 512 + Math.sin(a) * r;
        const rad = 18 + rand() * 32;
        const sand = ctx.createRadialGradient(sx, sy, 2, sx, sy, rad);
        sand.addColorStop(0, 'rgba(245, 226, 184, 0.45)');
        sand.addColorStop(1, 'rgba(245, 226, 184, 0)');
        ctx.fillStyle = sand;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Coastal grass tufts tucked near the outer rim cracks
      for (let i = 0; i < 28; i++) {
        const a = rand() * Math.PI * 2;
        const r = 390 + rand() * 88;
        ctx.fillStyle = '#65a30d';
        ctx.strokeStyle = '#14121d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(512 + Math.cos(a) * r, 512 + Math.sin(a) * r, 9, 5, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawMangaBattleCracks(ctx, rand, palette.crackColor, undefined, 11);
    }
  }

  // Keep the central fighting area clear. Each rim echoes its landmark.
  const inlays: Record<StageId, [string, number, string]> = {
    grandline: ['#ffe19a', 16, 'M0 -23 L7 -3 L22 0 L7 3 L0 23 L-7 3 L-22 0 L-7 -3 Z'],
    onigashima: ['#ff9752', 24, 'M-16 -18 Q-18 4 0 17 Q18 4 16 -18 L0 3 Z'],
    marineford: ['#cef6ff', 18, 'M0 -24 L10 -3 L0 21 L-10 -3 Z M-20 0 H20 M-14 -12 L14 12 M14 -12 L-14 12'],
    shibuya_neo: ['#57f4ff', 36, 'M-16 -12 L0 1 L16 -12 M-16 0 L0 13 L16 0'],
    dressrosa: ['#ffb6a1', 20, 'M0 16 Q-30 -10 -9 -13 L0 -8 L9 -13 Q30 -10 0 16 Z'],
    enies_lobby: ['#d9eeee', 24, 'M-19 12 H19 M-13 8 V-9 H13 V8 M0 -9 V9 M-18 -14 H18'],
    egghead_island: ['#80fbff', 32, 'M-17 0 L-9 -15 H9 L17 0 L9 15 H-9 Z M-6 0 H6'],
    elbaf_yggdrasil: ['#c9f478', 16, 'M0 20 V-21 M-16 -7 L0 6 L16 -7 M-12 -17 L0 -6 L12 -17'],
    skypiea_shandora: ['#ffe080', 24, 'M-20 12 V1 H-10 V-10 H10 V1 H20 V12 Z M-5 12 V2 H5 V12'],
    impel_down: ['#ff794e', 20, 'M-16 13 L-6 -10 L0 1 L9 -20 L16 13 Z'],
    whole_cake_mirror: ['#fff1f6', 24, 'M0 -20 Q4 -4 17 0 Q4 4 0 20 Q-4 4 -17 0 Q-4 -4 0 -20 Z'],
  };
  const [accent, count, path] = inlays[stage];
  const glyph = new Path2D(path);
  ctx.save();
  ctx.translate(512, 512);
  ctx.lineJoin = 'round';
  for (let i = 0; i < count; i++) {
    ctx.rotate(2 * Math.PI / count);
    ctx.save();
    ctx.translate(0, -421);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 7;
    ctx.stroke(glyph);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke(glyph);
    ctx.restore();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 421, -Math.PI/2 + 0.07, -Math.PI/2 + 2*Math.PI/count - 0.07);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle radial vignette around outer cliff edge for grounded anime contrast
  const rimGrad = ctx.createRadialGradient(512, 512, 340, 512, 512, 512);
  rimGrad.addColorStop(0, 'rgba(18, 13, 28, 0)');
  rimGrad.addColorStop(1, 'rgba(18, 13, 28, 0.22)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// ArenaAnimeEnhancer Class
// ---------------------------------------------------------------------------
export class ArenaAnimeEnhancer {
  public readonly root = new THREE.Group();
  public readonly panoramaGroup = new THREE.Group();
  public readonly landmarkGroup = new THREE.Group();

  private readonly toonGradient: THREE.Texture;
  private readonly onLandmarkReady?: (stage: StageId) => void;

  private readonly textureLoader = new THREE.TextureLoader();
  private readonly panoramaGeo: THREE.CylinderGeometry;
  private readonly panoramaMat: THREE.ShaderMaterial;
  private readonly panoramaMesh: THREE.Mesh;
  private readonly placeholderTex: THREE.DataTexture;

  private readonly panoramaTexCache = new Map<StageId, THREE.Texture>();
  private readonly panoramaLoading = new Set<StageId>();

  private readonly landmarkOutlineMat: THREE.ShaderMaterial;
  private readonly landmarkCache = new Map<StageId, THREE.Group>();
  private readonly landmarkInflight = new Set<StageId>();
  private readonly landmarkFailed = new Set<StageId>();

  private readonly floorTexCache = new Map<StageId, THREE.CanvasTexture>();

  private activeStage: StageId = 'onigashima';
  private targetPanoramaOpacity = 0.88;
  private currentPanoramaOpacity = 0.0;
  private disposed = false;

  constructor(
    toonGradient: THREE.Texture,
    onLandmarkReady?: (stage: StageId) => void
  ) {
    this.toonGradient = toonGradient;
    this.onLandmarkReady = onLandmarkReady;

    this.root.name = 'arena_anime_enhancer_root';
    this.panoramaGroup.name = 'arena_anime_panorama_group';
    this.landmarkGroup.name = 'arena_anime_landmark_group';

    this.placeholderTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    this.placeholderTex.needsUpdate = true;

    // 1. Curved 360° Painted Anime Panorama Cyclorama (radius = 175, height = 108, y = 32)
    this.panoramaGeo = new THREE.CylinderGeometry(175, 175, 108, 48, 1, true);
    this.panoramaMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.placeholderTex },
        uHasMap: { value: 0.0 },
        uTime: { value: 0.0 },
        uTint: { value: new THREE.Color(0xffffff) },
        uRimColor: { value: new THREE.Color(0xfde68a) },
        uOpacity: { value: 0.0 },
        uVCropMin: { value: 0.24 },
        uVCropMax: { value: 0.99 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uHasMap;
        uniform float uTime;
        uniform vec3 uTint;
        uniform vec3 uRimColor;
        uniform float uOpacity;
        uniform float uVCropMin;
        uniform float uVCropMax;
        varying vec2 vUv;

        void main() {
          if (uHasMap < 0.5 || uOpacity <= 0.001) {
            discard;
          }

          // Seamless mirrored 360° horizontal UV centered cleanly on -Z (vUv.x = 0.5 -> texU = 0.5)
          // Un-flipped left-to-right across the 90° front vista with zero vertical seam anywhere in 360°.
          float rawU = abs(fract((0.375 - vUv.x) * 2.0) * 2.0 - 1.0);
          float sampleV = mix(uVCropMin, uVCropMax, clamp(vUv.y, 0.0, 1.0));
          vec2 sampleUv = vec2(clamp(rawU, 0.002, 0.998), clamp(sampleV, 0.002, 0.998));

          vec3 texCol = texture2D(uMap, sampleUv).rgb * uTint;

          // Subtle breathing anime atmospheric rim glow along the horizon band (never washes out fighters)
          float horizonBand = exp(-pow((vUv.y - 0.24) * 7.5, 2.0));
          float breath = 0.5 + 0.5 * sin(uTime * 0.85 + vUv.x * 12.56637);
          texCol += uRimColor * horizonBand * (0.042 + 0.028 * breath);

          // Soft highlight compression so post-processing bloom never blows out the painted vista
          texCol = texCol / (vec3(1.0) + texCol * 0.14);

          // Smooth vertical fades: dissolves into animeSkyDome overhead & ocean mist below
          float topFade = smoothstep(1.0, 0.72, vUv.y);
          float bottomFade = smoothstep(0.0, 0.16, vUv.y);
          float alpha = topFade * bottomFade * uOpacity * uHasMap;

          gl_FragColor = vec4(texCol, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });

    this.panoramaMesh = new THREE.Mesh(this.panoramaGeo, this.panoramaMat);
    this.panoramaMesh.name = 'anime_panorama_cyclorama';
    this.panoramaMesh.position.set(0, 32, 0);
    this.panoramaMesh.renderOrder = -5;
    this.panoramaMesh.castShadow = false;
    this.panoramaMesh.receiveShadow = false;
    this.panoramaMesh.frustumCulled = false;
    this.panoramaMesh.updateMatrix();
    this.panoramaMesh.matrixAutoUpdate = false;
    this.panoramaGroup.add(this.panoramaMesh);

    this.panoramaGroup.updateMatrix();
    this.panoramaGroup.matrixAutoUpdate = false;

    // 2. Shared Manga Ink Outline ShaderMaterial for sculpted Blender .glb landmarks
    this.landmarkOutlineMat = createMangaInkOutlineMaterial(0.085, MANGA_INK_HEX, 0.015, 0.55, 2.5);

    this.root.add(this.panoramaGroup);
    this.root.add(this.landmarkGroup);
  }

  public applyStage(stage: StageId): void {
    if (this.disposed) return;
    this.activeStage = stage;

    // 1. Update panorama atmosphere uniforms & lazy-load / bind stage artwork
    const cfg = STAGE_PANORAMA_CONFIG[stage] ?? STAGE_PANORAMA_CONFIG.grandline;
    this.panoramaMat.uniforms.uTint.value.setHex(cfg.tintHex);
    this.panoramaMat.uniforms.uRimColor.value.setHex(cfg.rimHex);
    this.panoramaMat.uniforms.uVCropMin.value = cfg.vCropMin;
    this.panoramaMat.uniforms.uVCropMax.value = cfg.vCropMax;
    this.targetPanoramaOpacity = cfg.opacity;

    const cachedPanorama = this.panoramaTexCache.get(stage);
    if (cachedPanorama) {
      this.panoramaMat.uniforms.uMap.value = cachedPanorama;
      this.panoramaMat.uniforms.uHasMap.value = 1.0;
      this.currentPanoramaOpacity = Math.max(this.currentPanoramaOpacity, cfg.opacity * 0.85);
      this.panoramaMat.uniforms.uOpacity.value = this.currentPanoramaOpacity;
    } else {
      this.panoramaMat.uniforms.uHasMap.value = 0.0;
      this.currentPanoramaOpacity = 0.0;
      this.panoramaMat.uniforms.uOpacity.value = 0.0;
      this.loadPanoramaTexture(stage);
    }

    // 2. Toggle visibility on cached 3D Blender landmarks (show ONLY active stage)
    for (const [cachedStage, group] of this.landmarkCache) {
      group.visible = cachedStage === stage;
    }

    // 3. Lazy-load the requested stage's sculpted .glb landmark if not cached/failed/in-flight
    if (
      !this.landmarkCache.has(stage) &&
      !this.landmarkInflight.has(stage) &&
      !this.landmarkFailed.has(stage)
    ) {
      this.loadStageLandmark(stage);
    }
  }

  public hasLoadedLandmark(stage: StageId): boolean {
    return this.landmarkCache.has(stage);
  }

  public update(dt: number, elapsed: number, stage: StageId): void {
    if (this.disposed) return;
    if (stage !== this.activeStage) {
      this.applyStage(stage);
    }
    const safeDt = Math.min(0.1, Math.max(0, dt));
    this.panoramaMat.uniforms.uTime.value = elapsed;

    if (this.panoramaMat.uniforms.uHasMap.value > 0.5) {
      const alpha = 1 - Math.exp(-safeDt * 6.0);
      this.currentPanoramaOpacity +=
        (this.targetPanoramaOpacity - this.currentPanoramaOpacity) * alpha;
      this.panoramaMat.uniforms.uOpacity.value = this.currentPanoramaOpacity;
    }
  }

  public setArenaScale(scale: number): void {
    const clamped = THREE.MathUtils.clamp(scale, 1.0, 1.65);
    const vScaleY = 1 + (clamped - 1) * 0.36;
    this.landmarkGroup.scale.set(clamped, vScaleY, clamped);
    this.landmarkGroup.updateMatrix();
    this.landmarkGroup.updateMatrixWorld(true);
  }

  public getAnimeFloorTexture(stage: StageId): THREE.CanvasTexture {
    const existing = this.floorTexCache.get(stage);
    if (existing) return existing;
    const created = createBespokeAnimeFloorTexture(stage);
    this.floorTexCache.set(stage, created);
    return created;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.panoramaGeo.dispose();
    this.panoramaMat.dispose();
    this.placeholderTex.dispose();

    for (const tex of this.panoramaTexCache.values()) {
      tex.dispose();
    }
    this.panoramaTexCache.clear();
    this.panoramaLoading.clear();

    for (const tex of this.floorTexCache.values()) {
      tex.dispose();
    }
    this.floorTexCache.clear();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    const disposedTexs = new Set<THREE.Texture>();

    for (const group of this.landmarkCache.values()) {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
            disposedGeos.add(mesh.geometry);
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat || mat === this.landmarkOutlineMat || disposedMats.has(mat)) continue;
            disposedMats.add(mat);
            this.disposeMaterialTextures(mat, disposedTexs);
            mat.dispose();
          }
        }
      });
    }
    this.landmarkCache.clear();
    this.landmarkInflight.clear();
    this.landmarkFailed.clear();
    this.landmarkOutlineMat.dispose();

    this.panoramaGroup.clear();
    this.landmarkGroup.clear();
    this.root.clear();
  }

  private disposeMaterialTextures(
    mat: THREE.Material,
    disposedTexs: Set<THREE.Texture>
  ): void {
    const m = mat as unknown as Record<string, unknown>;
    const texKeys = [
      'map',
      'alphaMap',
      'aoMap',
      'bumpMap',
      'displacementMap',
      'emissiveMap',
      'lightMap',
      'metalnessMap',
      'normalMap',
      'roughnessMap',
    ];
    for (const key of texKeys) {
      const val = m[key];
      if (
        val instanceof THREE.Texture &&
        val !== this.toonGradient &&
        !disposedTexs.has(val)
      ) {
        disposedTexs.add(val);
        val.dispose();
      }
    }
  }

  private loadPanoramaTexture(stage: StageId): void {
    if (this.panoramaLoading.has(stage) || this.panoramaTexCache.has(stage)) return;
    const path = STAGE_PANORAMA_PATHS[stage];
    if (!path) return;

    this.panoramaLoading.add(stage);
    this.textureLoader.load(
      path,
      (tex) => {
        this.panoramaLoading.delete(stage);
        if (this.disposed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 2;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;

        this.panoramaTexCache.set(stage, tex);
        if (this.activeStage === stage) {
          const cfg = STAGE_PANORAMA_CONFIG[stage] ?? STAGE_PANORAMA_CONFIG.grandline;
          this.panoramaMat.uniforms.uMap.value = tex;
          this.panoramaMat.uniforms.uHasMap.value = 1.0;
          this.currentPanoramaOpacity = cfg.opacity * 0.85;
          this.panoramaMat.uniforms.uOpacity.value = this.currentPanoramaOpacity;
        }
      },
      undefined,
      () => {
        this.panoramaLoading.delete(stage);
      }
    );
  }

  private loadStageLandmark(stage: StageId): void {
    const url = STAGE_LANDMARK_GLB_PATHS[stage];
    if (!url) return;

    this.landmarkInflight.add(stage);
    void (async () => {
      try {
        await ensureMeshoptReady();
        if (this.disposed) return;

        const loader = getArenaGltfLoader();
        const gltf: GLTF = await loader.loadAsync(url);
        if (this.disposed) {
          this.disposeRawGltf(gltf);
          return;
        }

        const stageRoot = this.stylizeLoadedLandmark(stage, gltf.scene);
        stageRoot.visible = this.activeStage === stage;
        this.landmarkCache.set(stage, stageRoot);
        this.landmarkGroup.add(stageRoot);
        this.landmarkInflight.delete(stage);
        this.onLandmarkReady?.(stage);
      } catch {
        this.landmarkInflight.delete(stage);
        this.landmarkFailed.add(stage);
      }
    })();
  }

  private disposeRawGltf(gltf: GLTF): void {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    const seenTex = new Set<THREE.Texture>();
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !seenGeo.has(mesh.geometry)) {
          seenGeo.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && !seenMat.has(m)) {
            seenMat.add(m);
            this.disposeMaterialTextures(m, seenTex);
            m.dispose();
          }
        }
      }
    });
  }

  private stylizeLoadedLandmark(stage: StageId, sceneRoot: THREE.Object3D): THREE.Group {
    const container = new THREE.Group();
    container.name = `anime_landmark_${stage}`;
    container.add(sceneRoot);

    const meshes: THREE.Mesh[] = [];
    sceneRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    const convertedMatCache = new Map<THREE.Material, THREE.Material>();

    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;

      let isTransparent = false;
      let isEmissiveGlow = false;

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const info = this.convertToAnimeToonMaterial(m, convertedMatCache);
          if (info.isTransparent) isTransparent = true;
          if (info.isEmissiveGlow) isEmissiveGlow = true;
          return info.material;
        });
      } else if (mesh.material) {
        const info = this.convertToAnimeToonMaterial(mesh.material, convertedMatCache);
        mesh.material = info.material;
        isTransparent = info.isTransparent;
        isEmissiveGlow = info.isEmissiveGlow;
      }

      // Lightweight Manga Ink Outline (zero geometry duplication!)
      const isSkinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
      const posAttr = mesh.geometry?.getAttribute('position');
      const vertexCount = posAttr ? posAttr.count : 0;

      if (
        !isSkinned &&
        !isTransparent &&
        !isEmissiveGlow &&
        vertexCount > 0 &&
        vertexCount <= MAX_OUTLINE_VERTICES
      ) {
        if (!mesh.geometry.getAttribute('normal')) {
          mesh.geometry.computeVertexNormals();
        }
        const outlineMesh = new THREE.Mesh(mesh.geometry, this.landmarkOutlineMat);
        outlineMesh.name = `${mesh.name || 'landmark'}_ink`;
        outlineMesh.castShadow = false;
        outlineMesh.receiveShadow = false;
        outlineMesh.frustumCulled = true;
        mesh.add(outlineMesh);
      }
    }

    // Dispose original replaced standard materials (textures were transferred to new toon materials)
    for (const [origMat, newMat] of convertedMatCache) {
      if (origMat !== newMat) {
        origMat.dispose();
      }
    }

    // Freeze all static matrices inside this landmark for locked 60 FPS
    container.updateMatrixWorld(true);
    container.traverse((obj) => {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
    });

    return container;
  }

  private convertToAnimeToonMaterial(
    orig: THREE.Material,
    cache: Map<THREE.Material, THREE.Material>
  ): { material: THREE.Material; isTransparent: boolean; isEmissiveGlow: boolean } {
    const cached = cache.get(orig);
    if (cached) {
      return {
        material: cached,
        isTransparent: cached.transparent || cached.opacity < 0.99,
        isEmissiveGlow: this.isStronglyEmissive(cached),
      };
    }

    if (orig instanceof THREE.MeshBasicMaterial || orig instanceof THREE.ShaderMaterial) {
      cache.set(orig, orig);
      return {
        material: orig,
        isTransparent: orig.transparent || orig.opacity < 0.99,
        isEmissiveGlow: true,
      };
    }

    const src = orig as THREE.MeshStandardMaterial;
    const baseColor = src.color ? src.color.clone() : new THREE.Color(0xffffff);
    const hsl = { h: 0, s: 0, l: 0 };
    baseColor.getHSL(hsl);
    if (hsl.s > 0.08) {
      baseColor.setHSL(hsl.h, Math.min(1, hsl.s * 1.08), Math.min(0.95, hsl.l * 1.03));
    }

    const emissive = src.emissive ? src.emissive.clone() : new THREE.Color(0x000000);
    const emissiveIntensity = typeof src.emissiveIntensity === 'number' ? src.emissiveIntensity : 1.0;

    if (src.map) {
      src.map.anisotropy = Math.max(src.map.anisotropy, 2);
    }

    const toonMat = new THREE.MeshToonMaterial({
      name: orig.name,
      color: baseColor,
      map: src.map ?? null,
      alphaMap: src.alphaMap ?? null,
      emissive,
      emissiveMap: src.emissiveMap ?? null,
      emissiveIntensity,
      normalMap: src.normalMap ?? null,
      normalScale: src.normalScale ? src.normalScale.clone() : new THREE.Vector2(1, 1),
      bumpMap: src.bumpMap ?? null,
      bumpScale: typeof src.bumpScale === 'number' ? src.bumpScale : 1,
      gradientMap: this.toonGradient,
      opacity: src.opacity,
      transparent: src.transparent || src.opacity < 0.99,
      alphaTest: src.alphaTest,
      side: src.side,
      vertexColors: src.vertexColors,
      depthWrite: src.depthWrite,
      fog: true,
    });

    lightArenaMaterial(toonMat);
    cache.set(orig, toonMat);
    return {
      material: toonMat,
      isTransparent: toonMat.transparent || toonMat.opacity < 0.99,
      isEmissiveGlow: this.isStronglyEmissive(toonMat),
    };
  }

  private isStronglyEmissive(mat: THREE.Material): boolean {
    const emMat = mat as THREE.MeshToonMaterial;
    if (!emMat.emissive) return false;
    const intensity = emMat.emissiveIntensity ?? 1.0;
    const lum =
      (emMat.emissive.r * 0.299 + emMat.emissive.g * 0.587 + emMat.emissive.b * 0.114) *
      intensity;
    return lum > 0.42;
  }
}

// ---------------------------------------------------------------------------
// Module-Level Shared Geometries & Caches for Organic Props & Cliff Perimeter
// ---------------------------------------------------------------------------
interface StagePropPalette {
  barrelBodyHex: number;
  barrelHoopHex: number;
  barrelAccentHex: number;
  barrelUsesWoodTex: boolean;
  barrelAccentEmissive: number;
  pillarStoneHex: number;
  pillarRockHex: number;
  pillarBandHex: number;
  pillarBandEmissive: number;
}

const STAGE_PROP_PALETTES: Record<StageId, StagePropPalette> = {
  grandline: {
    barrelBodyHex: 0xb9753c,
    barrelHoopHex: 0x262934,
    barrelAccentHex: 0xd9a05b,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xd2bc96,
    pillarRockHex: 0x8f7d65,
    pillarBandHex: 0xb45309,
    pillarBandEmissive: 0x000000,
  },
  onigashima: {
    barrelBodyHex: 0xb53030,
    barrelHoopHex: 0x1d202d,
    barrelAccentHex: 0xfef3c7,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0x454359,
    pillarRockHex: 0x2b283a,
    pillarBandHex: 0xa855f7,
    pillarBandEmissive: 0x581c87,
  },
  marineford: {
    barrelBodyHex: 0xd9c29c,
    barrelHoopHex: 0x1e3a8a,
    barrelAccentHex: 0xf59e0b,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xedeae2,
    pillarRockHex: 0xb8b5ae,
    pillarBandHex: 0xd97706,
    pillarBandEmissive: 0x000000,
  },
  shibuya_neo: {
    barrelBodyHex: 0x475569,
    barrelHoopHex: 0x111827,
    barrelAccentHex: 0x22d3ee,
    barrelUsesWoodTex: false,
    barrelAccentEmissive: 0x0e7490,
    pillarStoneHex: 0x526074,
    pillarRockHex: 0x334155,
    pillarBandHex: 0xe879f9,
    pillarBandEmissive: 0x86198f,
  },
  dressrosa: {
    barrelBodyHex: 0xb86228,
    barrelHoopHex: 0x523018,
    barrelAccentHex: 0xfbbf24,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xe6c792,
    pillarRockHex: 0xb5915e,
    pillarBandHex: 0xc2410c,
    pillarBandEmissive: 0x000000,
  },
  enies_lobby: {
    barrelBodyHex: 0xc2a376,
    barrelHoopHex: 0x1e3a8a,
    barrelAccentHex: 0xfacc15,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xe2d8c5,
    pillarRockHex: 0x9e9585,
    pillarBandHex: 0x1e40af,
    pillarBandEmissive: 0x000000,
  },
  egghead_island: {
    barrelBodyHex: 0xe2f3fc,
    barrelHoopHex: 0x1e293b,
    barrelAccentHex: 0x22d3ee,
    barrelUsesWoodTex: false,
    barrelAccentEmissive: 0x06b6d4,
    pillarStoneHex: 0xe6f4fb,
    pillarRockHex: 0x94a3b8,
    pillarBandHex: 0x22d3ee,
    pillarBandEmissive: 0x0891b2,
  },
  elbaf_yggdrasil: {
    barrelBodyHex: 0x9c5e2f,
    barrelHoopHex: 0x292524,
    barrelAccentHex: 0xf59e0b,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x78350f,
    pillarStoneHex: 0x918c81,
    pillarRockHex: 0x4d7c0f,
    pillarBandHex: 0xf59e0b,
    pillarBandEmissive: 0x92400e,
  },
  skypiea_shandora: {
    barrelBodyHex: 0xdca03c,
    barrelHoopHex: 0xfacc15,
    barrelAccentHex: 0x14b8a6,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xe8c460,
    pillarRockHex: 0xa8863c,
    pillarBandHex: 0xfef08a,
    pillarBandEmissive: 0x713f12,
  },
  impel_down: {
    barrelBodyHex: 0x5c443c,
    barrelHoopHex: 0x1c1917,
    barrelAccentHex: 0xf97316,
    barrelUsesWoodTex: true,
    barrelAccentEmissive: 0x9a3412,
    pillarStoneHex: 0x423a42,
    pillarRockHex: 0x292228,
    pillarBandHex: 0xf97316,
    pillarBandEmissive: 0xc2410c,
  },
  whole_cake_mirror: {
    barrelBodyHex: 0xfbcfe8,
    barrelHoopHex: 0xdb2777,
    barrelAccentHex: 0xfbbf24,
    barrelUsesWoodTex: false,
    barrelAccentEmissive: 0x000000,
    pillarStoneHex: 0xf5d0fe,
    pillarRockHex: 0xa855f7,
    pillarBandHex: 0xfbbf24,
    pillarBandEmissive: 0x78350f,
  },
};

interface SharedPropGeometries {
  barrelBody: THREE.LatheGeometry;
  barrelHoopLower: THREE.TorusGeometry;
  barrelHoopMid: THREE.TorusGeometry;
  barrelHoopUpper: THREE.TorusGeometry;
  barrelAccentBand: THREE.CylinderGeometry;
  pillarColumn: THREE.BufferGeometry;
  pillarMiddleBand: THREE.LatheGeometry;
  pillarFootRock: THREE.BufferGeometry;
  pillarFootRockOutline: THREE.BufferGeometry;
  propShadowDisc: THREE.CircleGeometry;
}

let sharedPropGeos: SharedPropGeometries | null = null;
let sharedPropOutlineMat: THREE.ShaderMaterial | null = null;
let sharedPropShadowMat: THREE.MeshBasicMaterial | null = null;

interface PropMaterialBundle {
  barrelBodyMat: THREE.MeshToonMaterial;
  barrelHoopMat: THREE.MeshToonMaterial;
  barrelAccentMat: THREE.MeshToonMaterial;
  pillarStoneMat: THREE.MeshToonMaterial;
  pillarRockMat: THREE.MeshToonMaterial;
  pillarBandMat: THREE.MeshToonMaterial;
}

const propMaterialCacheByToon = new WeakMap<
  THREE.Texture,
  WeakMap<THREE.Texture, Map<StageId, PropMaterialBundle>>
>();

function createSculptedBarrelGeometry(): THREE.LatheGeometry {
  // Organic bulging anime pirate rum barrel profile (height ~1.78m, belly radius ~0.86m)
  const pts = [
    new THREE.Vector2(0.0, 0.04),
    new THREE.Vector2(0.62, 0.04),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.73, 0.14),
    new THREE.Vector2(0.81, 0.42),
    new THREE.Vector2(0.86, 0.78),
    new THREE.Vector2(0.86, 1.0),
    new THREE.Vector2(0.81, 1.36),
    new THREE.Vector2(0.73, 1.64),
    new THREE.Vector2(0.69, 1.78),
    new THREE.Vector2(0.63, 1.78),
    new THREE.Vector2(0.61, 1.69),
    new THREE.Vector2(0.0, 1.69),
  ];
  const geo = new THREE.LatheGeometry(pts, 14);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedFlutedPillarGeometry(): THREE.BufferGeometry {
  // Sculpted tapered fluted anime temple column with organic pedestal base + diagonal fractured top
  const radialSegs = 16;
  const rings: Array<{ y: number; r: number; fluteAmp: number; fractured?: boolean }> = [
    { y: 0.0, r: 1.24, fluteAmp: 0.02 },
    { y: 0.18, r: 1.22, fluteAmp: 0.02 },
    { y: 0.32, r: 1.08, fluteAmp: 0.02 },
    { y: 0.48, r: 1.02, fluteAmp: 0.02 },
    { y: 0.64, r: 0.88, fluteAmp: 0.045 },
    { y: 1.28, r: 0.84, fluteAmp: 0.055 },
    { y: 1.92, r: 0.81, fluteAmp: 0.055 },
    { y: 2.58, r: 0.78, fluteAmp: 0.055 },
    { y: 3.24, r: 0.74, fluteAmp: 0.052 },
    { y: 3.88, r: 0.71, fluteAmp: 0.048, fractured: true },
    { y: 4.18, r: 0.56, fluteAmp: 0.028, fractured: true },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const cols = radialSegs + 1;

  for (let row = 0; row < rings.length; row++) {
    const ring = rings[row];
    for (let col = 0; col <= radialSegs; col++) {
      const u = col / radialSegs;
      const theta = u * Math.PI * 2;
      // 8 crisp architectural flutes around the column shaft
      const flute = Math.cos(theta * 8) * ring.fluteAmp;
      const organicJitter = Math.sin(theta * 3 + row * 0.9) * 0.018;
      const rad = ring.r + flute + organicJitter;

      let y = ring.y;
      if (ring.fractured) {
        // Dramatic anime oblique broken top contour
        y += Math.cos(theta + 0.55) * 0.36 + Math.sin(theta * 3.0 - 0.4) * 0.1;
      }

      positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
      uvs.push(u, ring.y / 4.4);
    }
  }

  for (let row = 0; row < rings.length - 1; row++) {
    for (let col = 0; col < radialSegs; col++) {
      const a = row * cols + col;
      const b = a + 1;
      const c = (row + 1) * cols + col;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Close the fractured top face to a slightly sculpted stone apex
  const topCenterIdx = positions.length / 3;
  positions.push(0.06, 4.12, -0.05);
  uvs.push(0.5, 1.0);
  const topRowOffset = (rings.length - 1) * cols;
  for (let col = 0; col < radialSegs; col++) {
    indices.push(topRowOffset + col, topCenterIdx, topRowOffset + col + 1);
  }

  // Close the bottom face at y = 0
  const botCenterIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0);
  for (let col = 0; col < radialSegs; col++) {
    indices.push(col + 1, botCenterIdx, col);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldRingSeamNormals(geo, rings.length, cols);
  return geo;
}

function weldRingSeamNormals(
  geo: THREE.BufferGeometry,
  ringCount: number,
  cols: number
): void {
  const norm = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (!norm) return;
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  for (let row = 0; row < ringCount; row++) {
    const i0 = row * cols;
    const i1 = row * cols + (cols - 1);
    v0.fromBufferAttribute(norm, i0);
    v1.fromBufferAttribute(norm, i1);
    v0.add(v1).normalize();
    norm.setXYZ(i0, v0.x, v0.y, v0.z);
    norm.setXYZ(i1, v0.x, v0.y, v0.z);
  }
  norm.needsUpdate = true;
}

function createDeformedAnimeRockGeometry(radius: number, detail: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / radius;
    const ny = v.y / radius;
    const nz = v.z / radius;

    // Deterministic stratified anime crag deformation (flat-topped ridges, angular facets)
    const n1 = Math.sin(nx * 3.1 + seed) * Math.cos(nz * 2.9 - seed * 0.7);
    const n2 = Math.sin((nx + ny) * 5.2 - seed * 1.3) * 0.5;
    const n3 = Math.cos(ny * 4.4 + nz * 3.8 + seed * 0.4) * 0.35;
    const disp = 1.0 + n1 * 0.19 + n2 * 0.11 + n3 * 0.08;

    v.multiplyScalar(disp);
    // Slightly flatten bottom & stratify upper terrace like hand-drawn anime cliffs
    if (v.y > radius * 0.55) {
      v.y = radius * 0.55 + (v.y - radius * 0.55) * 0.52;
    }
    if (v.y < -radius * 0.5) {
      v.y = -radius * 0.5 + (v.y + radius * 0.5) * 0.45;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createFacetedCopy(indexedGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIndexed = indexedGeo.index ? indexedGeo.toNonIndexed() : indexedGeo.clone();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

function getSharedPropGeometries(): SharedPropGeometries {
  if (!sharedPropGeos) {
    const bandPts = [
      new THREE.Vector2(0.81, -0.17),
      new THREE.Vector2(0.91, -0.11),
      new THREE.Vector2(0.93, 0.0),
      new THREE.Vector2(0.91, 0.11),
      new THREE.Vector2(0.81, 0.17),
    ];
    const pillarMiddleBand = new THREE.LatheGeometry(bandPts, 16);
    pillarMiddleBand.computeVertexNormals();

    const barrelHoopLower = new THREE.TorusGeometry(0.76, 0.042, 6, 14);
    barrelHoopLower.rotateX(Math.PI / 2);

    const barrelHoopMid = new THREE.TorusGeometry(0.865, 0.048, 6, 14);
    barrelHoopMid.rotateX(Math.PI / 2);

    const barrelHoopUpper = new THREE.TorusGeometry(0.76, 0.042, 6, 14);
    barrelHoopUpper.rotateX(Math.PI / 2);

    const propShadowDisc = new THREE.CircleGeometry(1.18, 16);
    propShadowDisc.rotateX(-Math.PI / 2);

    const footRockSmooth = createDeformedAnimeRockGeometry(0.58, 1, 1.7);

    sharedPropGeos = {
      barrelBody: createSculptedBarrelGeometry(),
      barrelHoopLower,
      barrelHoopMid,
      barrelHoopUpper,
      barrelAccentBand: new THREE.CylinderGeometry(0.875, 0.875, 0.24, 14, 1, true),
      pillarColumn: createSculptedFlutedPillarGeometry(),
      pillarMiddleBand,
      pillarFootRock: createFacetedCopy(footRockSmooth),
      pillarFootRockOutline: footRockSmooth,
      propShadowDisc,
    };
  }
  return sharedPropGeos;
}

function getSharedPropOutlineMaterial(): THREE.ShaderMaterial {
  if (!sharedPropOutlineMat) {
    sharedPropOutlineMat = createMangaInkOutlineMaterial(0.045, MANGA_INK_HEX, 0.022, 0.65, 1.7);
  }
  return sharedPropOutlineMat;
}

function getSharedPropShadowMaterial(): THREE.MeshBasicMaterial {
  if (!sharedPropShadowMat) {
    sharedPropShadowMat = new THREE.MeshBasicMaterial({
      color: 0x0c0a14,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
  }
  return sharedPropShadowMat;
}

function getPropMaterialBundle(
  stage: StageId,
  toonGradient: THREE.Texture,
  woodTex: THREE.Texture
): PropMaterialBundle {
  let byWood = propMaterialCacheByToon.get(toonGradient);
  if (!byWood) {
    byWood = new WeakMap<THREE.Texture, Map<StageId, PropMaterialBundle>>();
    propMaterialCacheByToon.set(toonGradient, byWood);
  }
  let byStage = byWood.get(woodTex);
  if (!byStage) {
    byStage = new Map<StageId, PropMaterialBundle>();
    byWood.set(woodTex, byStage);
  }

  const cached = byStage.get(stage);
  if (cached) return cached;

  const pal = STAGE_PROP_PALETTES[stage] ?? STAGE_PROP_PALETTES.grandline;
  const bundle: PropMaterialBundle = {
    barrelBodyMat: new THREE.MeshToonMaterial({
      color: pal.barrelBodyHex,
      map: pal.barrelUsesWoodTex ? woodTex : null,
      gradientMap: toonGradient,
    }),
    barrelHoopMat: new THREE.MeshToonMaterial({
      color: pal.barrelHoopHex,
      gradientMap: toonGradient,
    }),
    barrelAccentMat: new THREE.MeshToonMaterial({
      color: pal.barrelAccentHex,
      emissive: new THREE.Color(pal.barrelAccentEmissive),
      emissiveIntensity: pal.barrelAccentEmissive !== 0 ? 0.75 : 0.0,
      gradientMap: toonGradient,
      side: THREE.DoubleSide,
    }),
    pillarStoneMat: new THREE.MeshToonMaterial({
      color: pal.pillarStoneHex,
      gradientMap: toonGradient,
    }),
    pillarRockMat: new THREE.MeshToonMaterial({
      color: pal.pillarRockHex,
      gradientMap: toonGradient,
    }),
    pillarBandMat: new THREE.MeshToonMaterial({
      color: pal.pillarBandHex,
      emissive: new THREE.Color(pal.pillarBandEmissive),
      emissiveIntensity: pal.pillarBandEmissive !== 0 ? 0.85 : 0.0,
      gradientMap: toonGradient,
    }),
  };

  Object.values(bundle).forEach(lightArenaMaterial);
  byStage.set(stage, bundle);
  return bundle;
}

/**
 * Builds an organic cel-shaded One Piece anime destructible prop (ZERO Minecraft cubes!).
 * - `'crate'`  -> Sculpted bulging pirate rum barrel / Wano sake cask / Vegapunk sci-fi canister with iron hoops & manga ink outline.
 * - `'pillar'` -> Sculpted fluted anime temple column with carved middle band, diagonal fractured top, foot boulders & manga ink outline.
 */
export function createAnimeOrganicProp(
  kind: 'crate' | 'pillar',
  stage: StageId,
  toonGradient: THREE.Texture,
  woodTex: THREE.Texture
): THREE.Group {
  const geos = getSharedPropGeometries();
  const mats = getPropMaterialBundle(stage, toonGradient, woodTex);
  const inkMat = getSharedPropOutlineMaterial();
  const shadowMat = getSharedPropShadowMaterial();

  const group = new THREE.Group();
  group.name = `anime_prop_${kind}_${stage}`;

  if (kind === 'crate') {
    const body = new THREE.Mesh(geos.barrelBody, mats.barrelBodyMat);
    body.castShadow = false;
    body.receiveShadow = true;
    group.add(body);

    const bodyInk = new THREE.Mesh(geos.barrelBody, inkMat);
    bodyInk.castShadow = false;
    bodyInk.receiveShadow = false;
    group.add(bodyInk);

    // 3 forged iron / painted hoops hugging the organic barrel stave contour
    const hoopLow = new THREE.Mesh(geos.barrelHoopLower, mats.barrelHoopMat);
    hoopLow.position.y = 0.25;
    group.add(hoopLow);

    const hoopMid = new THREE.Mesh(geos.barrelHoopMid, mats.barrelHoopMat);
    hoopMid.position.y = 0.89;
    group.add(hoopMid);

    const hoopHigh = new THREE.Mesh(geos.barrelHoopUpper, mats.barrelHoopMat);
    hoopHigh.position.y = 1.53;
    group.add(hoopHigh);

    // Decorative belly band (Wano sake ribbon / Vegapunk glowing core / Candy stripe)
    const accentBand = new THREE.Mesh(geos.barrelAccentBand, mats.barrelAccentMat);
    accentBand.position.y = 0.89;
    group.add(accentBand);

    const shadow = new THREE.Mesh(geos.propShadowDisc, shadowMat);
    shadow.position.y = 0.02;
    shadow.scale.setScalar(0.92);
    group.add(shadow);
  } else {
    // Sculpted fluted anime temple column with diagonal fractured top
    const shaft = new THREE.Mesh(geos.pillarColumn, mats.pillarStoneMat);
    shaft.castShadow = false;
    shaft.receiveShadow = true;
    group.add(shaft);

    const shaftInk = new THREE.Mesh(geos.pillarColumn, inkMat);
    shaftInk.castShadow = false;
    shaftInk.receiveShadow = false;
    group.add(shaftInk);

    // Carved decorative middle collar ring
    const midBand = new THREE.Mesh(geos.pillarMiddleBand, mats.pillarBandMat);
    midBand.position.y = 2.15;
    group.add(midBand);

    const midBandInk = new THREE.Mesh(geos.pillarMiddleBand, inkMat);
    midBandInk.position.y = 2.15;
    group.add(midBandInk);

    // Clustered faceted anime boulders nestled organically around the pillar's foot
    const footRocks: Array<[number, number, number, number, number, number, number]> = [
      [0.98, 0.28, 0.42, 1.05, 0.72, 0.92, 0.4],
      [-0.88, 0.22, 0.65, 0.82, 0.58, 0.88, 1.9],
      [-0.35, 0.26, -1.02, 0.96, 0.68, 0.78, 3.2],
      [0.62, 0.18, -0.84, 0.68, 0.48, 0.72, 4.7],
    ];
    for (let i = 0; i < footRocks.length; i++) {
      const [rx, ry, rz, sx, sy, sz, rotY] = footRocks[i];
      const rock = new THREE.Mesh(geos.pillarFootRock, mats.pillarRockMat);
      rock.position.set(rx, ry, rz);
      rock.rotation.set(i * 0.35, rotY, i * 0.22);
      rock.scale.set(sx, sy, sz);
      rock.receiveShadow = true;
      group.add(rock);

      const rockInk = new THREE.Mesh(geos.pillarFootRockOutline, inkMat);
      rockInk.position.copy(rock.position);
      rockInk.rotation.copy(rock.rotation);
      rockInk.scale.copy(rock.scale);
      group.add(rockInk);
    }

    const shadow = new THREE.Mesh(geos.propShadowDisc, shadowMat);
    shadow.position.y = 0.02;
    shadow.scale.setScalar(1.38);
    group.add(shadow);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Organic Anime Cliff Perimeter (`createAnimeCliffPerimeter`)
// ---------------------------------------------------------------------------
let sharedCapstoneGeo: THREE.BufferGeometry | null = null;
let sharedCapstoneOutlineGeo: THREE.BufferGeometry | null = null;
let sharedCliffRockGeo: THREE.BufferGeometry | null = null;
let sharedCliffRockOutlineGeo: THREE.BufferGeometry | null = null;
let sharedPerimeterInkMat: THREE.ShaderMaterial | null = null;

function createSculptedCapstoneGeometry(): THREE.BufferGeometry {
  // Organic hand-hewn beveled polygonal rim slab (replaces blocky BoxGeometry!)
  const ringProfiles: Array<{ y: number; sx: number; sz: number; bevel: number }> = [
    { y: -0.44, sx: 1.06, sz: 0.72, bevel: 0.08 },
    { y: -0.14, sx: 1.46, sz: 0.92, bevel: 0.06 },
    { y: 0.16, sx: 1.42, sz: 0.86, bevel: 0.05 },
    { y: 0.28, sx: 1.18, sz: 0.68, bevel: 0.04 },
  ];
  const radialSegs = 10;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row < ringProfiles.length; row++) {
    const p = ringProfiles[row];
    for (let col = 0; col <= radialSegs; col++) {
      const u = col / radialSegs;
      const theta = u * Math.PI * 2;
      // Squircle-like organic carved stone slab contour with subtle chiseled irregularity
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const sqFactor = 1.0 / Math.pow(Math.pow(Math.abs(cosT), 3.2) + Math.pow(Math.abs(sinT), 3.2), 1 / 3.2);
      const chip = 1.0 + Math.sin(theta * 3.0 + row * 1.1) * p.bevel + Math.cos(theta * 5.0) * 0.03;

      const x = cosT * sqFactor * p.sx * chip;
      const z = sinT * sqFactor * p.sz * chip;
      const y = p.y + Math.sin(theta * 2.0 + 0.4) * 0.025;
      positions.push(x, y, z);
      uvs.push(u, row / (ringProfiles.length - 1));
    }
  }

  for (let row = 0; row < ringProfiles.length - 1; row++) {
    for (let col = 0; col < radialSegs; col++) {
      const a = row * cols + col;
      const b = a + 1;
      const c = (row + 1) * cols + col;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap top
  const topCenter = positions.length / 3;
  positions.push(0, 0.3, 0);
  uvs.push(0.5, 1);
  const topRow = (ringProfiles.length - 1) * cols;
  for (let col = 0; col < radialSegs; col++) {
    indices.push(topRow + col, topCenter, topRow + col + 1);
  }

  // Cap bottom
  const botCenter = positions.length / 3;
  positions.push(0, -0.45, 0);
  uvs.push(0.5, 0);
  for (let col = 0; col < radialSegs; col++) {
    indices.push(col + 1, botCenter, col);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldRingSeamNormals(geo, ringProfiles.length, cols);
  return geo;
}

function getSharedPerimeterGeometries(): {
  capstoneGeo: THREE.BufferGeometry;
  capstoneOutlineGeo: THREE.BufferGeometry;
  cliffRockGeo: THREE.BufferGeometry;
  cliffRockOutlineGeo: THREE.BufferGeometry;
  inkMat: THREE.ShaderMaterial;
} {
  if (!sharedCapstoneOutlineGeo || !sharedCapstoneGeo) {
    sharedCapstoneOutlineGeo = createSculptedCapstoneGeometry();
    sharedCapstoneGeo = createFacetedCopy(sharedCapstoneOutlineGeo);
  }
  if (!sharedCliffRockOutlineGeo || !sharedCliffRockGeo) {
    sharedCliffRockOutlineGeo = createDeformedAnimeRockGeometry(1.35, 1, 4.3);
    sharedCliffRockGeo = createFacetedCopy(sharedCliffRockOutlineGeo);
  }
  if (!sharedPerimeterInkMat) {
    sharedPerimeterInkMat = createMangaInkOutlineMaterial(0.062, MANGA_INK_HEX, 0.018, 0.65, 2.0);
  }
  return {
    capstoneGeo: sharedCapstoneGeo,
    capstoneOutlineGeo: sharedCapstoneOutlineGeo,
    cliffRockGeo: sharedCliffRockGeo,
    cliffRockOutlineGeo: sharedCliffRockOutlineGeo,
    inkMat: sharedPerimeterInkMat,
  };
}

/**
 * Replaces blocky rectangular rim slabs with a sculpted multi-tiered anime stone rim
 * + craggy faceted cliff rock perimeter using GPU-instanced meshes with frozen matrices (0ms/frame).
 */
export function createAnimeCliffPerimeter(
  arenaRadius: number,
  toonGradient: THREE.Texture
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'anime_cliff_perimeter';

  const {
    capstoneGeo,
    capstoneOutlineGeo,
    cliffRockGeo,
    cliffRockOutlineGeo,
    inkMat,
  } = getSharedPerimeterGeometries();
  const rand = mulberry32(90125);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // 1. Sculpted Beveled Polygonal Capstone Rim (36 weathered cel-shaded stones) + Crisp Manga Ink Lip
  const capstoneCount = 36;
  const capstoneMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: toonGradient,
  });
  lightArenaMaterial(capstoneMat);

  const capInst = new THREE.InstancedMesh(capstoneGeo, capstoneMat, capstoneCount);
  const capInkInst = new THREE.InstancedMesh(capstoneOutlineGeo, inkMat, capstoneCount);
  capInst.castShadow = false;
  capInst.receiveShadow = true;
  capInkInst.castShadow = false;
  capInkInst.receiveShadow = false;

  const capPalette = [0xc9b598, 0xbaa385, 0xd4c3a8, 0xad9679, 0xc2ad8f];

  for (let i = 0; i < capstoneCount; i++) {
    const a = (i / capstoneCount) * Math.PI * 2;
    const r = arenaRadius - 0.12 + (rand() - 0.5) * 0.22;
    const arcChord = (Math.PI * 2 * arenaRadius) / capstoneCount;
    const sx = (arcChord / 2.75) * (0.94 + rand() * 0.16);
    const sy = 0.88 + rand() * 0.26;
    const sz = 0.92 + rand() * 0.24;

    dummy.position.set(Math.cos(a) * r, -0.2 + (rand() - 0.5) * 0.08, Math.sin(a) * r);
    dummy.rotation.set(
      (rand() - 0.5) * 0.08,
      -a + Math.PI / 2 + (rand() - 0.5) * 0.06,
      (rand() - 0.5) * 0.06
    );
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);

    // Underside/silhouette manga ink lip slightly offset downward for bold anime rim linework
    dummy.position.y -= 0.04;
    dummy.updateMatrix();
    capInkInst.setMatrixAt(i, dummy.matrix);

    tint.setHex(capPalette[i % capPalette.length]);
    capInst.setColorAt(i, tint);
  }
  capInst.instanceMatrix.needsUpdate = true;
  capInkInst.instanceMatrix.needsUpdate = true;
  if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
  capInst.computeBoundingSphere();
  capInkInst.computeBoundingSphere();

  group.add(capInst, capInkInst);

  // 2. Organic Craggy Anime Cliff Rock Clusters hugging the outer island drop-off (2 tiers = 44 rocks)
  const upperCrags = 24;
  const lowerSeaRocks = 20;
  const totalRocks = upperCrags + lowerSeaRocks;

  const cliffRockMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap: toonGradient,
  });
  lightArenaMaterial(cliffRockMat);

  const rockInst = new THREE.InstancedMesh(cliffRockGeo, cliffRockMat, totalRocks);
  const rockInkInst = new THREE.InstancedMesh(cliffRockOutlineGeo, inkMat, totalRocks);
  rockInst.castShadow = false;
  rockInst.receiveShadow = false;
  rockInkInst.castShadow = false;
  rockInkInst.receiveShadow = false;

  const rockPalette = [0x8b7b66, 0x766755, 0x9b8a72, 0x675a4b, 0x827360];

  for (let i = 0; i < totalRocks; i++) {
    const isUpper = i < upperCrags;
    const idx = isUpper ? i : i - upperCrags;
    const count = isUpper ? upperCrags : lowerSeaRocks;
    const a = (idx / count) * Math.PI * 2 + (isUpper ? 0.08 : 0.24) + (rand() - 0.5) * 0.14;
    const r = isUpper
      ? arenaRadius + 0.95 + rand() * 1.15
      : arenaRadius + 2.35 + rand() * 1.55;
    const y = isUpper ? -1.35 - rand() * 0.65 : -2.25 - rand() * 0.55;

    const baseScale = isUpper ? 0.95 + rand() * 0.6 : 1.05 + rand() * 0.85;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(
      (rand() - 0.5) * 0.45,
      a + rand() * Math.PI,
      (rand() - 0.5) * 0.45
    );
    dummy.scale.set(
      baseScale * (1.1 + rand() * 0.45),
      baseScale * (isUpper ? 0.85 + rand() * 0.45 : 0.62 + rand() * 0.35),
      baseScale * (0.95 + rand() * 0.4)
    );
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    rockInkInst.setMatrixAt(i, dummy.matrix);

    tint.setHex(rockPalette[(i + Math.floor(rand() * 2)) % rockPalette.length]);
    if (!isUpper) {
      tint.multiplyScalar(0.84);
    }
    rockInst.setColorAt(i, tint);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInkInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  rockInkInst.computeBoundingSphere();

  group.add(rockInst, rockInkInst);

  // Freeze all static transforms on the perimeter group & instanced meshes for 0ms/frame CPU overhead
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
  });

  return group;
}
