import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LoopSubdivision } from 'three-subdivide';

const geometryCache = new Map<string, THREE.BufferGeometry>();

let sharedSkinNormal: THREE.CanvasTexture | null = null;
let sharedClothNormal: THREE.CanvasTexture | null = null;
let sharedDenimNormal: THREE.CanvasTexture | null = null;
let sharedHairNormal: THREE.CanvasTexture | null = null;
let sharedLeatherNormal: THREE.CanvasTexture | null = null;

/**
 * Generates a seamless 256x256 tangent-space normal map from a procedural height function.
 * Keeps `NoColorSpace` (linear) as required for PBR tangent-space normal maps.
 */
function buildProceduralNormalMap(
  size: number,
  repeat: number,
  strength: number,
  heightFn: (u: number, v: number) => number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const eps = 1 / size;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const dx = (heightFn(u + eps, v) - heightFn(u - eps, v)) * strength;
      const dy = (heightFn(u, v + eps) - heightFn(u, v - eps)) * strength;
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
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

export function getJumpForceSkinNormal(): THREE.CanvasTexture {
  if (sharedSkinNormal) return sharedSkinNormal;
  const twoPi = Math.PI * 2;
  sharedSkinNormal = buildProceduralNormalMap(128, 8, 0.85, (u, v) => {
    const cellA = Math.sin(u * twoPi * 18 + Math.cos(v * twoPi * 14)) * 0.35;
    const cellB = Math.cos(v * twoPi * 22 - Math.sin(u * twoPi * 19)) * 0.35;
    const pore = Math.sin((u + v) * twoPi * 34) * 0.2;
    return cellA + cellB + pore;
  });
  return sharedSkinNormal;
}

export function getJumpForceClothNormal(): THREE.CanvasTexture {
  if (sharedClothNormal) return sharedClothNormal;
  const twoPi = Math.PI * 2;
  sharedClothNormal = buildProceduralNormalMap(128, 10, 2.2, (u, v) => {
    const warp = Math.sin(u * twoPi * 32) * (0.5 + 0.5 * Math.cos(v * twoPi * 32));
    const weft = Math.cos(v * twoPi * 32) * (0.5 + 0.5 * Math.sin(u * twoPi * 32));
    const wrinkle = Math.sin(u * twoPi * 3 + v * twoPi * 2) * 0.28;
    return (warp + weft) * 0.45 + wrinkle;
  });
  return sharedClothNormal;
}

export function getJumpForceDenimNormal(): THREE.CanvasTexture {
  if (sharedDenimNormal) return sharedDenimNormal;
  const twoPi = Math.PI * 2;
  sharedDenimNormal = buildProceduralNormalMap(128, 9, 2.5, (u, v) => {
    const diagTwill = Math.sin((u * 28 + v * 28) * twoPi) * 0.55;
    const crossThread = Math.cos((u * 28 - v * 14) * twoPi) * 0.25;
    return diagTwill + crossThread;
  });
  return sharedDenimNormal;
}

export function getJumpForceHairNormal(): THREE.CanvasTexture {
  if (sharedHairNormal) return sharedHairNormal;
  const twoPi = Math.PI * 2;
  // u runs base -> tip along hair locks; v wraps around lock circumference -> fine hair fibers!
  sharedHairNormal = buildProceduralNormalMap(128, 3, 2.8, (u, v) => {
    const fineStrands =
      Math.sin(v * twoPi * 26 + Math.sin(u * twoPi * 2) * 0.4) * 0.55 +
      Math.cos(v * twoPi * 53) * 0.3 +
      Math.sin(v * twoPi * 11) * 0.25;
    return fineStrands;
  });
  return sharedHairNormal;
}

export function getJumpForceLeatherNormal(): THREE.CanvasTexture {
  if (sharedLeatherNormal) return sharedLeatherNormal;
  const twoPi = Math.PI * 2;
  sharedLeatherNormal = buildProceduralNormalMap(128, 6, 1.8, (u, v) => {
    return (
      Math.sin(u * twoPi * 14 + Math.cos(v * twoPi * 17) * 1.5) * 0.45 +
      Math.cos(v * twoPi * 19 + Math.sin(u * twoPi * 13) * 1.5) * 0.45
    );
  });
  return sharedLeatherNormal;
}

/**
 * Fast, High-Contrast Anime PBR Material (`MeshStandardMaterial` + Subsurface & Fresnel Rim Shader).
 * Avoids heavy multi-lobe `MeshPhysicalMaterial` (`clearcoat` + `sheen` + `anisotropy`) fragment overhead
 * (~3x faster per-pixel shading!) AND eliminates milky white sheen washout on pitch-black hair & dark cloth!
 */
export class JumpForceMaterial extends THREE.MeshStandardMaterial {
  public shadeColorFactor: THREE.Color;
  public rimColorFactor: THREE.Color;
  public rimPowerFactor: number;

  constructor(
    params: THREE.MeshStandardMaterialParameters,
    shadeColor: THREE.Color,
    rimColor: THREE.Color,
    rimPower: number,
    subsurfaceStrength: number
  ) {
    super(params);
    this.shadeColorFactor = shadeColor;
    this.rimColorFactor = rimColor;
    this.rimPowerFactor = rimPower;

    this.onBeforeCompile = (shader) => {
      shader.uniforms.uShadeTint = { value: this.shadeColorFactor };
      shader.uniforms.uRimColor = { value: this.rimColorFactor };
      shader.uniforms.uRimPower = { value: this.rimPowerFactor };
      shader.uniforms.uSubsurface = { value: subsurfaceStrength };

      shader.fragmentShader =
        `
        uniform vec3 uShadeTint;
        uniform vec3 uRimColor;
        uniform float uRimPower;
        uniform float uSubsurface;
        ` + shader.fragmentShader;

      // Inject warm anime subsurface shadow contour + 3-band cel crispness + clamped Fresnel rim highlight before tone-mapping
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 jfViewDir = normalize(vViewPosition);
        float jfNdotV = clamp(dot(normal, jfViewDir), 0.0, 1.0);
        float jfRim = pow(1.0 - jfNdotV, uRimPower + 1.15);
        float shadowCurve = smoothstep(0.18, 0.86, 1.0 - jfNdotV);
        float jfLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
        float celBand = mix(0.84, 1.05, smoothstep(0.14, 0.42, jfLum));
        outgoingLight *= celBand;
        outgoingLight *= mix(vec3(1.0), uShadeTint * 0.88, shadowCurve * uSubsurface * 0.54);
        outgoingLight += clamp(uRimColor * jfRim * 0.20, vec3(0.0), vec3(0.34));
        #include <opaque_fragment>
        `
      );
    };
  }

  /** No-op compatibility method for callers expecting MToonMaterial.update() */
  public update(_dt = 0): void {}
}

export type AnimeSurfaceKind =
  | 'skin'
  | 'cloth'
  | 'denim'
  | 'hair'
  | 'leather'
  | 'horn'
  | 'straw'
  | 'cloud';

export interface AnimeMToonOptions {
  color?: number | string;
  shadeColor?: number | string;
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  bumpMap?: THREE.Texture;
  bumpScale?: number;
  emissive?: number | string;
  emissiveIntensity?: number;
  rimColor?: number | string;
  rimPower?: number;
  rimLift?: number;
  shadingShift?: number;
  shadingToony?: number;
  isHair?: boolean;
  hairMatcapTint?: number | string;
  surface?: AnimeSurfaceKind;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  sheen?: number;
  side?: THREE.Side;
}

/**
 * Creates a fast, crisp Anime PBR Material (`JumpForceMaterial` extending `MeshStandardMaterial`)
 * tailored to skin, woven cloth, twill denim, fibrous hair, or polished leather.
 */
export function createAnimeMToonMaterial(opts: AnimeMToonOptions): JumpForceMaterial {
  const baseCol = new THREE.Color(opts.color ?? 0xffffff);
  const defaultShade = baseCol.clone().multiplyScalar(0.66);
  defaultShade.r = Math.min(1, defaultShade.r * 1.12);
  const shadeCol =
    opts.shadeColor !== undefined ? new THREE.Color(opts.shadeColor) : defaultShade;
  const rimCol = new THREE.Color(opts.rimColor ?? 0xdbeafe);

  const surface: AnimeSurfaceKind =
    opts.surface ?? (opts.isHair ? 'hair' : 'cloth');

  let roughness = opts.roughness ?? 0.56;
  let metalness = opts.metalness ?? 0.04;
  let normalMap: THREE.Texture | undefined = opts.normalMap;
  const normalScale = new THREE.Vector2(0.3, 0.3);
  let subsurface = 0.35;
  let rimPower = opts.rimPower ?? 3.8;
  let envMapIntensity = 0.5;

  if (surface === 'skin') {
    roughness = opts.roughness ?? 0.58;
    metalness = 0.01;
    normalMap = normalMap ?? getJumpForceSkinNormal();
    normalScale.set(0.18, 0.18);
    subsurface = 0.78;
    rimPower = 4.2;
    envMapIntensity = 0.3;
  } else if (surface === 'hair') {
    roughness = opts.roughness ?? 0.36;
    metalness = 0.08;
    normalMap = normalMap ?? getJumpForceHairNormal();
    normalScale.set(0.65, 0.65);
    subsurface = 0.3;
    rimPower = 4.2;
    envMapIntensity = 0.55;
  } else if (surface === 'denim') {
    roughness = 0.7;
    metalness = 0.04;
    normalMap = normalMap ?? getJumpForceDenimNormal();
    normalScale.set(0.68, 0.68);
    subsurface = 0.45;
  } else if (surface === 'leather') {
    roughness = opts.roughness ?? 0.22;
    metalness = 0.24;
    normalMap = normalMap ?? getJumpForceLeatherNormal();
    normalScale.set(0.36, 0.36);
    subsurface = 0.2;
    rimPower = 4.2;
    envMapIntensity = 0.95;
  } else if (surface === 'horn') {
    roughness = 0.38;
    metalness = 0.1;
    normalMap = normalMap ?? getJumpForceHairNormal();
    normalScale.set(0.38, 0.38);
    subsurface = 0.45;
    rimPower = 4.2;
  } else if (surface === 'straw') {
    roughness = 0.64;
    metalness = 0.04;
    subsurface = 0.42;
  } else if (surface === 'cloud') {
    roughness = 0.42;
    metalness = 0.02;
    subsurface = 0.35;
    rimPower = 3.0;
  } else {
    roughness = opts.roughness ?? 0.64;
    metalness = 0.03;
    normalMap = normalMap ?? getJumpForceClothNormal();
    normalScale.set(0.58, 0.58);
    subsurface = 0.5;
  }

  const pbrParams: THREE.MeshStandardMaterialParameters = {
    color: baseCol,
    normalScale,
    bumpScale: opts.bumpScale ?? 0.025,
    roughness,
    metalness,
    emissive: new THREE.Color(opts.emissive ?? 0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    envMapIntensity,
    side: opts.side ?? THREE.FrontSide,
    fog: true,
  };
  if (opts.map) pbrParams.map = opts.map;
  if (normalMap) pbrParams.normalMap = normalMap;
  if (opts.bumpMap) pbrParams.bumpMap = opts.bumpMap;

  const mat = new JumpForceMaterial(
    pbrParams,
    shadeCol,
    rimCol,
    rimPower,
    subsurface
  );

  mat.customProgramCacheKey = () => `jf_std_${surface}`;
  return mat;
}

/**
 * Merges static same-material BufferGeometries into a single BufferGeometry to slash draw calls!
 */
export function mergeStaticGeometries(
  geometries: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const normalized = geometries.map((g) => {
    const nonIndexed = g.index ? g.toNonIndexed() : g.clone();
    if (!nonIndexed.attributes.normal) {
      nonIndexed.computeVertexNormals();
    }
    if (!nonIndexed.attributes.uv) {
      const count = nonIndexed.attributes.position.count;
      nonIndexed.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2)
      );
    }
    // Keep only position, normal, uv so mergeGeometries never fails on mismatched extra attributes
    for (const key of Object.keys(nonIndexed.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIndexed.deleteAttribute(key);
      }
    }
    return nonIndexed;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((n) => n.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Runs Blender-style Loop Subdivision Surface (`three-subdivide`) at 0.1mm precision
 * and welds vertices (`mergeVertices`) for seamless smooth organic muscle & cloth normals.
 */
export function subdivideBlenderSmooth(
  cacheKey: string,
  buildCage: () => THREE.BufferGeometry,
  iterations = 1,
  uvSmooth = false
): THREE.BufferGeometry {
  const fullKey = `${cacheKey}_it${iterations}_uv${uvSmooth ? 1 : 0}`;
  const cached = geometryCache.get(fullKey);
  if (cached) return cached;

  const cage = buildCage();
  cage.scale(100, 100, 100);
  cage.computeVertexNormals();

  const subdivided = LoopSubdivision.modify(cage, iterations, {
    split: false,
    uvSmooth,
    preserveEdges: false,
    flatOnly: false,
  });
  cage.dispose();

  subdivided.scale(0.01, 0.01, 0.01);
  const welded = mergeVertices(subdivided, 1e-4);
  subdivided.dispose();
  welded.computeVertexNormals();
  welded.computeBoundingSphere();

  geometryCache.set(fullKey, welded);
  return welded;
}

/**
 * Pure TypeScript equivalent of Blender's **Solidify Modifier**:
 * Converts any single-sided open cloth/cap/brim surface into a watertight 3D shell
 * with real cloth thickness!
 */
export function solidifyOpenSurface(
  rawGeo: THREE.BufferGeometry,
  thickness = 0.016
): THREE.BufferGeometry {
  const src = mergeVertices(rawGeo, 1e-5);
  rawGeo.dispose();
  src.computeVertexNormals();

  const posAttr = src.attributes.position;
  const normAttr = src.attributes.normal;
  const uvAttr = src.attributes.uv;
  const idxAttr = src.getIndex();
  if (!idxAttr) return src;

  const vCount = posAttr.count;
  const positions = new Float32Array(vCount * 2 * 3);
  const uvs = uvAttr ? new Float32Array(vCount * 2 * 2) : null;
  const halfT = thickness * 0.5;

  for (let i = 0; i < vCount; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    positions[i * 3] = px + nx * halfT;
    positions[i * 3 + 1] = py + ny * halfT;
    positions[i * 3 + 2] = pz + nz * halfT;

    const j = vCount + i;
    positions[j * 3] = px - nx * halfT;
    positions[j * 3 + 1] = py - ny * halfT;
    positions[j * 3 + 2] = pz - nz * halfT;

    if (uvs && uvAttr) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = v;
      uvs[j * 2] = u;
      uvs[j * 2 + 1] = v;
    }
  }

  const srcIdx = idxAttr.array;
  const directedEdges = new Set<string>();
  const edgePairs: Array<[number, number]> = [];

  const recordEdge = (u: number, v: number) => {
    directedEdges.add(`${u}_${v}`);
    edgePairs.push([u, v]);
  };

  const outIndices: number[] = [];
  for (let t = 0; t < srcIdx.length; t += 3) {
    const a = srcIdx[t];
    const b = srcIdx[t + 1];
    const c = srcIdx[t + 2];

    outIndices.push(a, b, c);
    outIndices.push(vCount + a, vCount + c, vCount + b);

    recordEdge(a, b);
    recordEdge(b, c);
    recordEdge(c, a);
  }

  for (let e = 0; e < edgePairs.length; e++) {
    const [u, v] = edgePairs[e];
    if (!directedEdges.has(`${v}_${u}`)) {
      outIndices.push(u, vCount + u, v);
      outIndices.push(v, vCount + u, vCount + v);
    }
  }

  src.dispose();
  const out = new THREE.BufferGeometry();
  out.setIndex(outIndices);
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeVertexNormals();
  return out;
}

/**
 * Helper to swap albedo map on `JumpForceMaterial` cleanly.
 */
export function setMToonMap(mat: JumpForceMaterial, tex: THREE.Texture): void {
  mat.map = tex;
  mat.needsUpdate = true;
}

/**
 * In Jump Force realistic PBR mode, characters are sculpted by real 3D lighting, studio reflections,
 * micro-normals, and Fresnel rim shaders rather than flat 2D black cartoon ink outlines!
 * Returning `mesh` directly saves 50% character draw calls while eliminating 2D comic outlines.
 */
export function attachMToonOutline(
  mesh: THREE.Mesh,
  _widthWorld = 0.011,
  _inkColor = 0x1a1110
): THREE.Mesh {
  return mesh;
}

/**
 * Sculpted Blender-Subdivided 3D Realistic Anime Head Geometry (Jump Force anatomical nose bridge,
 * brow ridge, cheekbones, lips Volume, and sleek V-jawline!).
 */
export function createSubdividedAnimeHead(
  key: string,
  radius: number,
  jawWidthFactor = 0.74,
  chinPoint = 0.14
): THREE.BufferGeometry {
  const fullKey = `jf_head_${key}_${radius.toFixed(3)}_${jawWidthFactor.toFixed(2)}`;
  const cached = geometryCache.get(fullKey);
  if (cached) return cached;

  const base = subdivideBlenderSmooth(
    `raw_${fullKey}`,
    () => {
      const geo = new THREE.SphereGeometry(radius, 28, 22);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const ny = v.y / radius;
        const nx = v.x / radius;
        const nz = v.z / radius;
        const frontness = Math.max(0, nx);

        if (ny >= 0.08) {
          v.z *= 0.93;
          v.y *= 1.03;
        } else {
          const t = THREE.MathUtils.clamp((0.08 - ny) / 1.08, 0, 1);
          const cheekCurve = Math.sin(t * Math.PI) * 0.062 * frontness;
          const jawTaper =
            1 - Math.pow(t, 1.26) * (1 - jawWidthFactor * 0.46) + cheekCurve;
          v.z *= jawTaper;

          if (nx < 0) {
            v.y += Math.pow(t, 1.3) * (-nx) * radius * 0.18;
          }

          const centerMask = Math.max(0, 1 - Math.abs(nz) * 1.4);
          v.y -= Math.pow(t, 1.65) * radius * chinPoint * (0.6 + 0.4 * centerMask);
          v.x += frontness * Math.sin(t * Math.PI * 0.92) * radius * 0.11;
        }

        // Jump Force sculpted brow ridge, recessed orbital sockets, & subtle cheekbone relief
        if (frontness > 0.3 && ny > -0.38 && ny < 0.42) {
          const flatten = (frontness - 0.3) * 0.38;
          v.x = THREE.MathUtils.lerp(v.x, radius * 0.93, flatten);

          // Heroic supraorbital brow ridge (+X)
          const browY = Math.exp(-Math.pow((ny - 0.14) / 0.075, 2));
          const browZ = Math.exp(-Math.pow(Math.abs(nz) / 0.52, 2));
          v.x += radius * 0.036 * browY * browZ * frontness;

          // Recessed eye socket beneath brow so 3D lighting catches the brow & cheekbone!
          const eyeBandY = Math.exp(-Math.pow((ny - 0.01) / 0.13, 2));
          const eyeBandZ = Math.exp(-Math.pow((Math.abs(nz) - 0.33) / 0.2, 2));
          v.x -= radius * 0.045 * eyeBandY * eyeBandZ * frontness;
        }

        // Realistic sculpted 3D nose bridge + nose tip (+X center)
        if (frontness > 0.78 && Math.abs(nz) < 0.15 && ny > -0.22 && ny < 0.11) {
          const noseT = (ny + 0.22) / 0.33; // 0 tip .. 1 bridge
          const noseProfile = Math.sin(Math.pow(1 - noseT, 0.75) * Math.PI);
          const noseZ = Math.cos((nz / 0.15) * Math.PI * 0.5);
          v.x += radius * 0.115 * noseProfile * noseZ;
        }

        // Subtle 3D lip / mouth fullness ridge
        if (frontness > 0.8 && Math.abs(nz) < 0.28 && ny > -0.44 && ny < -0.25) {
          const lipY = Math.sin(((ny + 0.44) / 0.19) * Math.PI);
          const lipZ = Math.cos((nz / 0.28) * Math.PI * 0.5);
          v.x += radius * 0.028 * lipY * lipZ;
        }

        pos.setXYZ(i, v.x, v.y, v.z);
      }
      return geo;
    },
    1,
    false
  ).clone();

  // Blend 35% spherized face normals with 65% true sculpted 3D normals so Jump Force brow, nose, & jaw catch real 3D PBR highlights cleanly!
  const pos = base.attributes.position;
  const norm = base.attributes.normal;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const proxyCenter = new THREE.Vector3(-radius * 0.28, radius * 0.06, 0);
  const proxyN = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const frontBlend = THREE.MathUtils.smoothstep(v.x / radius, 0.2, 0.78);
    if (frontBlend > 0) {
      n.fromBufferAttribute(norm, i);
      proxyN.subVectors(v, proxyCenter).normalize();
      n.lerp(proxyN, frontBlend * 0.34).normalize();
      norm.setXYZ(i, n.x, n.y, n.z);
    }
  }
  norm.needsUpdate = true;

  geometryCache.set(fullKey, base);
  return base;
}

/**
 * Lofted Multi-Cross-Section Anatomical Limb Segment smoothed with Blender `LoopSubdivision`!
 */
export function createSubdividedLimb(
  key: string,
  length: number,
  slices: Array<{
    t: number;
    rx: number;
    rz: number;
    offsetZ?: number;
    offsetX?: number;
  }>,
  iterations = 1
): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `limb_${key}_${length.toFixed(3)}`,
    () => {
      const radialSegs = 14;
      const ringCount = slices.length;
      const vertices: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      const first = slices[0];
      vertices.push(first.offsetX ?? 0, first.rx * 0.32, first.offsetZ ?? 0);
      uvs.push(0.5, 1);

      for (let r = 0; r < ringCount; r++) {
        const s = slices[r];
        const y = -s.t * length;
        const ox = s.offsetX ?? 0;
        const oz = s.offsetZ ?? 0;

        for (let j = 0; j <= radialSegs; j++) {
          const u = j / radialSegs;
          const theta = u * Math.PI * 2 + Math.PI;
          const x = ox + Math.sin(theta) * s.rx;
          const z = oz + Math.cos(theta) * s.rz;
          vertices.push(x, y, z);
          uvs.push(u, 1 - s.t);
        }
      }

      const last = slices[ringCount - 1];
      const botCenterIdx = 1 + ringCount * (radialSegs + 1);
      vertices.push(
        last.offsetX ?? 0,
        -length - last.rx * 0.26,
        last.offsetZ ?? 0
      );
      uvs.push(0.5, 0);

      for (let j = 0; j < radialSegs; j++) {
        indices.push(0, 1 + j, 1 + j + 1);
      }

      const stride = radialSegs + 1;
      for (let r = 0; r < ringCount - 1; r++) {
        const rowA = 1 + r * stride;
        const rowB = 1 + (r + 1) * stride;
        for (let j = 0; j < radialSegs; j++) {
          const a = rowA + j;
          const b = rowB + j + 1 > 0 ? rowB + j : rowB + j;
          const c = rowB + j + 1;
          const d = rowA + j + 1;
          indices.push(a, b, d);
          indices.push(b, c, d);
        }
      }

      const lastRow = 1 + (ringCount - 1) * stride;
      for (let j = 0; j < radialSegs; j++) {
        indices.push(botCenterIdx, lastRow + j + 1, lastRow + j);
      }

      const geo = new THREE.BufferGeometry();
      geo.setIndex(indices);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.computeVertexNormals();
      return geo;
    },
    iterations,
    false
  );
}

/**
 * Sculpted Articulated 5-Finger Hand / Action Fist (`LoopSubdivision` smoothed & merged into 1 single draw call!).
 */
export function buildArticulatedAnimeHand(
  side: -1 | 1,
  scaleRadius: number,
  skinMat: THREE.Material,
  _outlineWidth = 0.008
): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  const cacheKey = `merged_hand_${side}_${scaleRadius.toFixed(3)}`;
  let mergedHandGeo = geometryCache.get(cacheKey);

  if (!mergedHandGeo) {
    const parts: THREE.BufferGeometry[] = [];

    const palmGeo = subdivideBlenderSmooth(
      `hand_palm_${scaleRadius.toFixed(3)}`,
      () => {
        const g = new THREE.BoxGeometry(
          scaleRadius * 1.38,
          scaleRadius * 1.18,
          scaleRadius * 0.86,
          3,
          3,
          2
        );
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i);
          const y = pos.getY(i);
          let z = pos.getZ(i);
          const wristT = THREE.MathUtils.clamp(y / (scaleRadius * 0.6), -1, 1);
          x *= 1 - wristT * 0.16;
          z += Math.cos((x / (scaleRadius * 0.7)) * 1.2) * scaleRadius * 0.08;
          pos.setXYZ(i, x, y - scaleRadius * 0.42, z);
        }
        return g;
      },
      1
    );
    parts.push(palmGeo.clone());

    const fingerGeo = subdivideBlenderSmooth(
      `hand_finger_${scaleRadius.toFixed(3)}`,
      () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0.02 * scaleRadius),
          new THREE.Vector3(0, -0.52 * scaleRadius, 0.36 * scaleRadius),
          new THREE.Vector3(0, -0.78 * scaleRadius, 0.04 * scaleRadius),
          new THREE.Vector3(0, -0.56 * scaleRadius, -0.28 * scaleRadius),
        ]);
        return new THREE.TubeGeometry(curve, 8, scaleRadius * 0.21, 6, false);
      },
      1
    );

    const fingerLengths = [0.96, 1.05, 0.98, 0.84];
    for (let f = 0; f < 4; f++) {
      const u = (f - 1.5) / 1.5;
      const fg = fingerGeo.clone();
      fg.scale(fingerLengths[f], fingerLengths[f], fingerLengths[f]);
      fg.translate(-side * u * scaleRadius * 0.44, -scaleRadius * 0.88, scaleRadius * 0.14);
      parts.push(fg);
    }

    const thumbGeo = subdivideBlenderSmooth(
      `hand_thumb_${side}_${scaleRadius.toFixed(3)}`,
      () => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-side * scaleRadius * 0.56, -scaleRadius * 0.26, scaleRadius * 0.12),
          new THREE.Vector3(-side * scaleRadius * 0.72, -scaleRadius * 0.62, scaleRadius * 0.42),
          new THREE.Vector3(-side * scaleRadius * 0.24, -scaleRadius * 0.82, scaleRadius * 0.52),
        ]);
        return new THREE.TubeGeometry(curve, 8, scaleRadius * 0.24, 6, false);
      },
      1
    );
    parts.push(thumbGeo.clone());

    mergedHandGeo = mergeStaticGeometries(parts);
    parts.forEach((p) => p.dispose());
    geometryCache.set(cacheKey, mergedHandGeo);
  }

  const handMesh = new THREE.Mesh(mergedHandGeo, skinMat);
  group.add(handMesh);

  return { group, meshes: [handMesh] };
}

/**
 * Blender Loop-Subdivided Heroic Muscular Torso with 3D Pectoral, Abdominal, & Latissimus Relief!
 */
export function createSubdividedHeroicTorso(
  key: string,
  height: number,
  waistR: number,
  chestR: number,
  depthRatio = 0.7,
  pecBulge = 0.078
): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `jf_torso_${key}`,
    () => {
      const radialSegs = 30;
      const heightSegs = 16;
      const geo = new THREE.CylinderGeometry(
        chestR * 0.82,
        waistR,
        height,
        radialSegs,
        heightSegs,
        false,
        Math.PI,
        Math.PI * 2
      );

      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const t = THREE.MathUtils.clamp(v.y / height + 0.5, 0, 1);

        let profile = 1.0;
        if (t < 0.24) {
          profile = THREE.MathUtils.lerp(0.9, 0.94, t / 0.24);
        } else if (t < 0.78) {
          const k = (t - 0.24) / 0.54;
          profile = THREE.MathUtils.lerp(0.94, 1.19, Math.sin(k * Math.PI * 0.5));
        } else {
          const k = (t - 0.78) / 0.22;
          profile = THREE.MathUtils.lerp(1.19, 0.82, Math.pow(k, 1.6));
        }

        const curR = Math.hypot(v.x, v.z);
        if (curR > 0.0001) {
          const targetR = THREE.MathUtils.lerp(waistR, chestR, t) * profile;
          const ratio = targetR / curR;
          v.x *= ratio;
          v.z *= ratio * depthRatio;

          // 3D Sculpted Twin Pectorals + Sternum Valley (+Z)
          if (v.z > 0 && t > 0.48 && t < 0.88) {
            const pecT = Math.sin(((t - 0.48) / 0.4) * Math.PI);
            const absX = Math.abs(v.x) / (chestR * 0.55);
            const twinPec = Math.sin(THREE.MathUtils.clamp(absX, 0.06, 1) * Math.PI * 0.86);
            v.z += pecBulge * pecT * twinPec * (v.z / (targetR * depthRatio));
          }

          // 3D Sculpted 6-Pack Rectus Abdominis Relief (+Z lower-mid torso) so PBR shadows catch real abs!
          if (v.z > 0 && t > 0.14 && t < 0.5 && pecBulge > 0.04) {
            const abRows = Math.abs(Math.sin(((t - 0.14) / 0.36) * Math.PI * 3));
            const absX = Math.abs(v.x) / (waistR * 0.55);
            if (absX > 0.08 && absX < 0.78) {
              const abLobe = Math.sin(((absX - 0.08) / 0.7) * Math.PI);
              v.z += pecBulge * 0.36 * abRows * abLobe;
            }
          }

          // Sculpted Upper-Back Latissimus & Trapezius Volume (-Z)
          if (v.z < 0 && t > 0.52 && t < 0.92) {
            const backT = Math.sin(((t - 0.52) / 0.4) * Math.PI);
            v.z -= pecBulge * 0.58 * backT;
          }
        }

        pos.setXYZ(i, v.x, v.y + height * 0.5, v.z);
      }
      return geo;
    },
    1,
    false
  );
}

/**
 * Blender Loop-Subdivided Draped Open Anime Coat / Cardigan / Yukata with Real Cloth Folds!
 */
export function createSubdividedDrapedCoat(
  key: string,
  height: number,
  waistR: number,
  chestR: number,
  depthRatio = 0.72,
  openHalfAngle = 0.64,
  hemFlare = 0.075,
  foldCount = 5
): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `coat_${key}`,
    () => {
      const radialSegs = 28;
      const heightSegs = 12;
      const arcLen = Math.PI * 2 - openHalfAngle * 2;
      const geo = new THREE.CylinderGeometry(
        chestR * 0.86,
        waistR,
        height,
        radialSegs,
        heightSegs,
        true,
        openHalfAngle,
        arcLen
      );

      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const t = THREE.MathUtils.clamp(v.y / height + 0.5, 0, 1);

        let profile = 1.0;
        if (t < 0.28) {
          const hemT = 1 - t / 0.28;
          profile = 0.96 + Math.pow(hemT, 1.5) * (hemFlare / Math.max(0.2, waistR));
        } else if (t < 0.78) {
          const k = (t - 0.28) / 0.5;
          profile = THREE.MathUtils.lerp(0.96, 1.19, Math.sin(k * Math.PI * 0.5));
        } else {
          const k = (t - 0.78) / 0.22;
          profile = THREE.MathUtils.lerp(1.19, 0.88, k * k);
        }

        const ang = Math.atan2(v.x, v.z);
        const curR = Math.hypot(v.x, v.z);
        if (curR > 0.0001) {
          const foldWave = Math.cos(ang * foldCount) * 0.016 * Math.pow(1 - t, 1.2);
          const edgeProximity = Math.exp(-Math.pow((Math.abs(ang) - openHalfAngle) / 0.18, 2));
          const lapelLift = edgeProximity * 0.026 * (0.4 + 0.6 * t);

          const targetR =
            THREE.MathUtils.lerp(waistR, chestR, t) * profile + 0.026 + foldWave + lapelLift;
          const ratio = targetR / curR;
          v.x *= ratio;
          v.z *= ratio * depthRatio;

          if (t < 0.18) {
            v.y -= Math.sin(ang * foldCount + 0.5) * 0.022 * (1 - t / 0.18);
          }
        }

        pos.setXYZ(i, v.x, v.y + height * 0.5, v.z);
      }
      return solidifyOpenSurface(geo, 0.018);
    },
    1,
    false
  );
}

/**
 * Blender Loop-Subdivided Pleated Hakama / Coat Skirt / Oni Waist Drapery.
 */
export function createSubdividedPleatedSkirt(
  key: string,
  topR: number,
  bottomR: number,
  height: number,
  openFrontAngle = 0,
  pleatCount = 8,
  pleatDepth = 0.032,
  depthRatio = 0.82
): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `skirt_${key}`,
    () => {
      const radialSegs = 32;
      const heightSegs = 10;
      const thetaStart = openFrontAngle;
      const thetaLen = Math.PI * 2 - openFrontAngle * 2;
      const geo = new THREE.CylinderGeometry(
        topR,
        bottomR,
        height,
        radialSegs,
        heightSegs,
        true,
        thetaStart,
        thetaLen
      );

      const pos = geo.attributes.position;
      const v = new THREE.Vector3();

      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const t = THREE.MathUtils.clamp(0.5 - v.y / height, 0, 1);
        const ang = Math.atan2(v.x, v.z);
        const curR = Math.hypot(v.x, v.z);

        if (curR > 0.0001) {
          const curveR = THREE.MathUtils.lerp(topR, bottomR, Math.pow(t, 0.88));
          const pleat = Math.cos(ang * pleatCount) * pleatDepth * Math.pow(t, 1.15);
          const targetR = curveR + pleat;
          const ratio = targetR / curR;
          v.x *= ratio;
          v.z *= ratio * depthRatio;
          v.y -= Math.cos(ang * pleatCount) * pleatDepth * 0.35 * t;
        }

        pos.setXYZ(i, v.x, v.y, v.z);
      }
      return solidifyOpenSurface(geo, 0.016);
    },
    1,
    false
  );
}

/**
 * Sculpted Footwear (Wano Samurai Boots, Pointed Patent Leather Dress Shoes, or Bare Foot).
 */
export function createSubdividedAnimeBoot(
  key: string,
  radius: number,
  pointedness = 1.0,
  shaftHeight = 0.22
): THREE.BufferGeometry {
  return subdivideBlenderSmooth(
    `boot_${key}`,
    () => {
      const g = new THREE.BoxGeometry(
        radius * 1.45,
        shaftHeight + radius * 1.05,
        radius * 2.85,
        4,
        4,
        6
      );
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);
        let z = pos.getZ(i);

        const normY =
          (y + (shaftHeight + radius * 1.05) * 0.5) / (shaftHeight + radius * 1.05);
        const normZ = z / (radius * 1.425);

        if (normY < 0.12) {
          y = THREE.MathUtils.lerp(
            -(shaftHeight + radius * 1.05) * 0.5,
            y,
            normY / 0.12
          );
        }

        if (normY > 0.45 && normZ > 0.05) {
          const pull = ((normY - 0.45) / 0.55) * normZ;
          z -= pull * radius * 1.35;
          y -= pull * radius * 0.35;
        }

        if (normZ > 0.2) {
          const toeT = (normZ - 0.2) / 0.8;
          x *= 1 - Math.pow(toeT, 1.3) * (0.35 + 0.32 * pointedness);
          if (normY > 0.15) {
            y -= Math.pow(toeT, 1.4) * radius * 0.36;
          }
          z += Math.pow(toeT, 1.5) * radius * 0.28 * pointedness;
        }

        if (normZ < -0.2) {
          x *= 0.85;
        }

        pos.setXYZ(i, x, y, z + radius * 0.52);
      }
      return g;
    },
    1,
    false
  );
}
