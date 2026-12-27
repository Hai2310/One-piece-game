import * as THREE from 'three';
import {
  REACTIVE_BUSH_BY_ID,
  REACTIVE_BUSH_CONFIGS,
  distanceToBush,
  getReactiveBushCandidatesAt,
  type BushArchetype,
  type MobaBushRuntimeNetState,
  type ReactiveBushConfig,
} from '../../shared/bushConfig';
import type { MobaMapThemeId } from '../../shared/combatConstants';
import { buildDefaultMobaStaticPropObstacles } from '../../shared/mobaCollision';
import { bushLook, type BushLook, type Shoot } from './scenery/bushes';
import { seeded } from './scenery/noise';

const BEDS = REACTIVE_BUSH_CONFIGS.length;
/** Units that part the grass, and the tracks they leave behind for a moment. */
const UNITS = 12;
const TRACKS = 8;
const TRACK_SEC = 1.1;
/** Share of the plants that is drawn; the fewer there are, the wider each one grows. */
const DENSITY: Record<BushRenderQuality, readonly [share: number, spread: number]> = {
  low: [0.6, 1.26],
  medium: [0.86, 1.1],
  high: [1, 1],
  ultra: [1, 1],
};

export type BushRenderQuality = 'low' | 'medium' | 'high' | 'ultra';

/** Light motes over a bed tell what it does. */
const MOTE: Record<BushArchetype, number> = {
  BLADE_REED: 0xe8ff9a,
  ELEMENTAL_DESTRUCTIBLE: 0xff9a3d,
  MIRAGE_BAMBOO: 0x4df5d6,
  AWAKENING_PULSE: 0xffd24a,
  SKY_MIST: 0xdff5ff,
};

interface Site { x: number; z: number; depth: number; ox: number; oz: number }

/** Places for the plants of one bed: an uneven honeycomb, pulled in where it would cross the outline. The first half alone already covers the bed. */
function sitesOf(bed: ReactiveBushConfig, gap: number, rand: () => number, blocked: ReadonlyArray<{ x: number; z: number; r: number }>): Site[] {
  const all: Site[] = [], row = gap * 0.866, turnX = rand() * gap, D = (x: number, z: number) => distanceToBush(x, z, bed);
  for (let j = 0, z = bed.aabbMinZ - row; z <= bed.aabbMaxZ + row; z += row, j++) {
    for (let x = bed.aabbMinX - gap + turnX + (j % 2) * gap * 0.5 - gap; x <= bed.aabbMaxX + gap; x += gap) {
      let px = x + (rand() - 0.5) * gap * 0.5, pz = z + (rand() - 0.5) * gap * 0.5, d = -D(px, pz);
      if (d < -0.4) continue;
      let ox = (D(px + 0.05, pz) - D(px - 0.05, pz)) * 10, oz = (D(px, pz + 0.05) - D(px, pz - 0.05)) * 10;
      const l = Math.hypot(ox, oz) || 1;
      ox /= l; oz /= l;
      if (d < 0.32) { px -= ox * (0.32 - d); pz -= oz * (0.32 - d); d = 0.32; }
      if (all.some((s) => (s.x - px) ** 2 + (s.z - pz) ** 2 < (gap * 0.55) ** 2) || blocked.some((b) => (b.x - px) ** 2 + (b.z - pz) ** 2 < b.r * b.r)) continue;
      all.push({ x: px, z: pz, depth: Math.min(1, d / 1.9), ox, oz });
    }
  }
  // each next plant is the one farthest from all before it
  const out: Site[] = [], far = all.map(() => Infinity);
  for (let next = 0; next >= 0 && out.length < all.length;) {
    const s = all[next];
    out.push(s);
    far[next] = -1;
    let best = -1;
    for (let i = 0; i < all.length; i++) {
      if (far[i] < 0) continue;
      far[i] = Math.min(far[i], (all[i].x - s.x) ** 2 + (all[i].z - s.z) ** 2);
      if (best < 0 || far[i] > far[best]) best = i;
    }
    next = best;
  }
  return out;
}

const SHARED = /* glsl */ `
  uniform float uTime;
  // cut, burning, electrified, growing back
  uniform vec4 uBedA[${BEDS}];
  // awakening, own hero inside
  uniform vec4 uBedB[${BEDS}];
`;

const PLANT_VERTEX = /* glsl */ `
  ${SHARED}
  uniform vec4 uUnits[${UNITS + TRACKS}];
  uniform int uUnitCount;
  uniform float uSpread, uGlow;
  uniform vec3 uSun, uSheen;
  attribute vec4 aPlace, aForm, aRim, color;
  attribute vec3 aLeaf, aTint;
  varying vec3 vColor;
  varying vec2 vLeaf;

  // broad gusts that roll over the island; the light on the tips moves with them
  float gustAt(vec2 p) {
    float a = sin(dot(p, vec2(0.23, 0.17)) - uTime * 1.25), b = sin(dot(p, vec2(-0.12, 0.31)) - uTime * 0.8 + 1.3), c = sin(dot(p, vec2(0.52, 0.41)) - uTime * 2.1 + 0.6 * a);
    return clamp(0.5 + 0.26 * a + 0.18 * b + 0.12 * c, 0.0, 1.0);
  }

  void main() {
    int bed = int(aRim.w + 0.5);
    vec4 state = uBedA[bed], more = uBedB[bed];
    float along = aLeaf.x, soft = along * along, depth = aForm.z, seed = aForm.w;
    vec2 at = aPlace.xz;

    float grown = mix(1.0, 0.17, state.x);
    if (state.w > 0.01) grown = mix(0.17, 1.0, smoothstep(0.0, 1.0, state.w)) + 0.13 * sin(state.w * 3.1416);
    // the bed opens up a little around the player who hides in it
    float high = aForm.y * grown * (1.0 - 0.2 * more.y);
    float c = cos(aPlace.w), s = sin(aPlace.w), wide = aForm.x * uSpread * (1.0 + 0.25 * state.x);
    vec3 p = vec3((position.x * c - position.z * s) * wide, position.y * high, (position.x * s + position.z * c) * wide);

    // plants on the rim lean out over the edge
    p.xz += aRim.xy * (1.0 - depth) * 0.3 * soft * grown;
    float gust = gustAt(at);
    vec2 sway = vec2(0.82, 0.57) * (gust * 0.34 - 0.07) + vec2(sin(uTime * 2.1 + seed * 6.3 + at.x), cos(uTime * 1.7 + seed * 9.4 + at.y)) * 0.045;
    sway += state.z * vec2(sin(uTime * 41.0 + seed * 40.0), cos(uTime * 37.0 + seed * 25.0)) * 0.09;
    sway += more.x * vec2(sin(uTime * 21.0 + seed * 27.0), cos(uTime * 19.0 + seed * 31.0)) * 0.055;
    p.xz += sway * soft * high;
    p.y -= gust * 0.08 * soft * high;

    // whoever walks here presses the plants down and to the side
    float press = 0.0;
    vec2 aside = vec2(0.0);
    for (int i = 0; i < ${UNITS + TRACKS}; i++) {
      if (i >= uUnitCount) break;
      vec2 d = at + p.xz * 0.4 - uUnits[i].xy;
      float l = length(d), k = uUnits[i].w * (1.0 - smoothstep(uUnits[i].z * 0.28, uUnits[i].z, l));
      aside += (l > 0.02 ? d / l : vec2(0.7, 0.7)) * k;
      press = max(press, k);
    }
    p.xz += aside * along * (0.66 + 0.07 * sin(uTime * 15.0 + seed * 40.0));
    p.y *= 1.0 - 0.6 * press;

    vec3 paint = color.rgb * color.rgb * mix(vec3(1.0), aTint, aLeaf.z);
    // dark at the root, rounded like a cushion over the whole bed
    float shade = mix(mix(0.5, 0.34, depth), 1.0, smoothstep(0.02, 0.82, along));
    float lit = clamp(dot(normalize(vec3(aRim.x * (1.0 - depth) * 0.95, 1.0, aRim.y * (1.0 - depth) * 0.95)), uSun) * 1.5 - 0.42, 0.0, 1.0);
    vec3 light = mix(vec3(0.60, 0.70, 0.86), vec3(1.10, 1.06, 0.97), lit) * aRim.z;
    paint *= mix(shade * light, vec3(1.0), max(color.a, uGlow));
    paint += uSheen * smoothstep(0.62, 1.0, gust) * smoothstep(0.55, 1.0, along) * 0.17 * (1.0 - aLeaf.z);
    paint *= 1.0 - 0.18 * press;

    paint = mix(paint, mix(vec3(0.012, 0.010, 0.012), vec3(1.0, 0.24, 0.03), smoothstep(0.55, 1.0, along) * (0.55 + 0.45 * sin(uTime * 9.0 + seed * 50.0))), state.y * 0.9);
    paint = mix(paint, vec3(0.16, 0.82, 1.0), state.z * step(0.72, sin(uTime * 27.0 + at.x * 3.1 + at.y * 2.7 + along * 2.0)) * 0.7);
    paint = mix(paint, vec3(1.0, 0.62, 0.10), more.x * (0.5 + 0.5 * sin(uTime * 6.5)) * smoothstep(0.3, 1.0, along) * 0.6);

    vColor = paint;
    vLeaf = vec2(aLeaf.y, along);
    gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + p, 1.0);
  }
`;

const PLANT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying vec2 vLeaf;
  void main() {
    // one half of a leaf lies in the light, its border is a little darker
    float w = fwidth(vLeaf.x) + 0.001;
    vec3 c = vColor * mix(0.86, 1.07, smoothstep(-w, w, vLeaf.x)) * (1.0 - 0.2 * smoothstep(0.72, 1.0, abs(vLeaf.x)));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const GROUND_VERTEX = /* glsl */ `
  attribute vec2 aEdge;
  varying vec2 vEdge;
  varying vec2 vAt;
  void main() {
    vEdge = aEdge;
    vAt = position.xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GROUND_FRAGMENT = /* glsl */ `
  ${SHARED}
  uniform vec3 uSoil;
  uniform float uLocalBush, uLocalRevealed;
  varying vec2 vEdge;
  varying vec2 vAt;
  void main() {
    // metres to the outline, below zero inside
    float d = vEdge.x + 0.14 * sin(vAt.x * 3.7 + vAt.y * 1.9) + 0.1 * sin(vAt.y * 5.3 - vAt.x * 2.3);
    vec4 state = uBedA[int(vEdge.y + 0.5)];
    float inside = 1.0 - step(0.5, abs(uLocalBush - vEdge.y));
    float alpha = 0.86 * (1.0 - smoothstep(-0.75, 0.42, d)) * (1.0 - 0.35 * state.x);
    vec3 c = mix(uSoil, vec3(0.02, 0.014, 0.01), state.y * 0.8);
    // the bed the player hides in is ringed: green while hidden, amber once seen
    float line = 1.0 - smoothstep(0.04, 0.11, abs(vEdge.x - 0.52));
    float halo = smoothstep(0.0, 0.5, vEdge.x) * (1.0 - smoothstep(0.52, 1.12, vEdge.x)) * 0.42;
    float ring = inside * max(line, halo) * (0.8 + 0.2 * sin(uTime * 3.0));
    c = mix(c, mix(vec3(0.10, 0.90, 0.42), vec3(1.0, 0.45, 0.05), uLocalRevealed), ring);
    gl_FragColor = vec4(c, max(alpha, ring * 0.92));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Mist on the terraces, smoke of a burning bed and floating motes: soft discs that face the camera
const AIR_VERTEX = /* glsl */ `
  ${SHARED}
  attribute vec4 aSpot;
  attribute vec3 aAir, aTint;
  varying vec2 vDisc;
  varying vec4 vTone;
  varying float vMote;
  void main() {
    vec4 state = uBedA[int(aSpot.w + 0.5)];
    float kind = aAir.x, size = aAir.y, seed = aAir.z, alpha = 0.0;
    vec3 at = aSpot.xyz;
    if (kind < 0.5) {
      at.xz += vec2(sin(uTime * 0.23 + seed * 6.3), cos(uTime * 0.19 + seed * 17.0)) * 0.9;
      at.y += sin(uTime * 0.5 + seed * 9.0) * 0.12;
      alpha = 0.4 * (1.0 - state.x);
    } else if (kind < 1.5) {
      float rise = fract(uTime * 0.24 + seed);
      at.y += rise * 2.3;
      size *= 0.65 + rise * 1.2;
      alpha = state.y * smoothstep(0.0, 0.2, rise) * (1.0 - smoothstep(0.55, 1.0, rise)) * 0.6;
    } else {
      float life = fract(uTime * (0.06 + 0.05 * seed) + seed * 7.0);
      at += vec3(sin(uTime * 0.7 + seed * 40.0) * 0.45, 0.9 + life * 1.5, cos(uTime * 0.6 + seed * 23.0) * 0.45);
      alpha = sin(life * 3.1416) * (0.75 + 0.25 * sin(uTime * 4.0 + seed * 50.0)) * (1.0 - 0.8 * state.x);
      size *= 0.8 + 0.4 * alpha;
    }
    vDisc = position.xy * 2.0;
    vTone = vec4(aTint, alpha);
    vMote = step(1.5, kind);
    vec4 v = viewMatrix * vec4(at, 1.0);
    v.xy += position.xy * size * step(0.004, alpha);
    gl_Position = projectionMatrix * v;
  }
`;

const AIR_FRAGMENT = /* glsl */ `
  varying vec2 vDisc;
  varying vec4 vTone;
  varying float vMote;
  void main() {
    float r = length(vDisc), a = vTone.a * mix(pow(max(0.0, 1.0 - r), 1.5), max(0.0, 1.0 - r) * 0.35 + 1.0 - smoothstep(0.16, 0.34, r), vMote);
    if (a < 0.004) discard;
    gl_FragColor = vec4(vTone.rgb, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - 0.75 * vMote));
  }
`;

/** Tall grass to hide in. Its outline is exactly the one the stealth rules use. */
export class BushClientRenderer {
  public readonly group = new THREE.Group();
  private readonly plants: Array<{ geo: THREE.InstancedBufferGeometry; full: number; leaf: boolean }> = [];
  private readonly trash: Array<{ dispose(): void }> = [];
  private readonly leafs: number;
  private readonly triangles: number;
  private readonly uniforms = {
    uTime: { value: 0 },
    uBedA: { value: Array.from({ length: BEDS }, () => new THREE.Vector4()) },
    uBedB: { value: Array.from({ length: BEDS }, () => new THREE.Vector4()) },
    uUnits: { value: Array.from({ length: UNITS + TRACKS }, () => new THREE.Vector4()) },
    uUnitCount: { value: 0 },
    uSpread: { value: 1 },
    uGlow: { value: 0 },
    uSun: { value: new THREE.Vector3(0.45, 0.82, 0.35).normalize() },
    uSheen: { value: new THREE.Color() },
    uSoil: { value: new THREE.Color() },
    uLocalBush: { value: -1 },
    uLocalRevealed: { value: 0 },
  };
  /** Where each bed is heading: cut, burning, electrified, growing back, awakening. */
  private readonly target = new Float32Array(BEDS * 5);
  private settled = true;
  private readonly tracks: Array<{ x: number; z: number; age: number }> = [];
  private disposed = false;

  constructor(theme: MobaMapThemeId, groundY: (x: number, z: number) => number, quality: BushRenderQuality = 'high') {
    this.group.name = 'ReactiveAnimeBushes';
    const look = bushLook(theme), rand = seeded(41907);
    this.uniforms.uSheen.value.set(look.sheen);
    this.uniforms.uSoil.value.set(look.soil);
    this.uniforms.uGlow.value = look.glow;
    const plant = this.keep(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: PLANT_VERTEX, fragmentShader: PLANT_FRAGMENT, side: THREE.DoubleSide }));
    const blocked = buildDefaultMobaStaticPropObstacles().flatMap((o) => (o.kind === 'circle' && Math.hypot(o.x, o.z) < 14 ? [{ x: o.x, z: o.z, r: o.radius + 0.3 }] : []));
    let leafs = 0, triangles = 0;
    for (const bed of REACTIVE_BUSH_CONFIGS) {
      const sites = sitesOf(bed, look.gap, rand, blocked), y = (s: Site) => Math.max(bed.baseY, groundY(s.x, s.z)) - 0.03;
      const rise = (s: Site) => look.high * (0.7 + 0.42 * s.depth ** 0.8);
      leafs += sites.length;
      triangles += this.plant(bed, look.leaf, sites, plant, true, (s) => {
        // slow drifts of lighter and darker green instead of speckles
        const drift = Math.sin(s.x * 0.62 + 1.7 * Math.sin(s.z * 0.41)) * Math.sin(s.z * 0.55 - s.x * 0.23 + 2.1);
        return { y: y(s), turn: rand() * Math.PI * 2, wide: 0.92 + rand() * 0.22, high: rise(s) * (0.93 + rand() * 0.14), tone: 1 + drift * 0.1 + (rand() - 0.5) * 0.05, tint: 0xffffff };
      });
      for (const a of look.accents) {
        const count = Math.round(((bed.area ?? 40) * a.dense) / 10);
        const open = sites.filter((s) => (a.where === 'rim' ? s.depth < 0.6 : a.where === 'heart' ? s.depth > 0.3 : true));
        const hearts = a.groups ? Array.from({ length: Math.max(2, Math.round((bed.area ?? 40) / 24)) }, () => open[Math.floor(rand() * open.length)]) : [];
        const chosen = open
          .map((s) => ({ s, rank: hearts.length ? Math.min(...hearts.map((h) => Math.hypot(h.x - s.x, h.z - s.z))) + rand() * 0.9 : rand() }))
          .sort((p, q) => p.rank - q.rank)
          .slice(0, count)
          .map(({ s }) => ({ ...s, x: s.x + (rand() - 0.5) * 0.4 - s.ox * 0.1, z: s.z + (rand() - 0.5) * 0.4 - s.oz * 0.1 }));
        const tint = a.tints[Math.floor(rand() * a.tints.length)];
        triangles += this.plant(bed, a.shoot, chosen, plant, false, (s) => {
          const k = (a.scale ?? 1) * (0.86 + rand() * 0.28);
          return { y: y(s), turn: a.sunny ? 0.35 + (rand() - 0.5) * 0.9 : rand() * Math.PI * 2, wide: k, high: a.low ? k : (rise(s) / 1.12) * k, tone: 0.95 + rand() * 0.1, tint: rand() < 0.75 ? tint : a.tints[Math.floor(rand() * a.tints.length)] };
        });
      }
    }
    this.leafs = leafs;
    this.triangles = triangles + this.buildGround(groundY) + this.buildAir(groundY, rand);
    this.setQuality(quality);
  }

  private keep<T extends { dispose(): void }>(thing: T): T {
    this.trash.push(thing);
    return thing;
  }

  /** One mesh per bed, so beds out of sight cost nothing. */
  private plant(bed: ReactiveBushConfig, shoot: Shoot, sites: readonly Site[], mat: THREE.ShaderMaterial, leaf: boolean, form: (s: Site) => { y: number; turn: number; wide: number; high: number; tone: number; tint: number }): number {
    if (!sites.length) return 0;
    const geo = this.keep(new THREE.InstancedBufferGeometry()), n = sites.length;
    geo.setAttribute('position', new THREE.BufferAttribute(shoot.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(shoot.col, 4, true));
    geo.setAttribute('aLeaf', new THREE.BufferAttribute(shoot.leaf, 3));
    geo.setIndex(new THREE.BufferAttribute(shoot.idx, 1));
    const place = new Float32Array(n * 4), shape = new Float32Array(n * 4), rim = new Float32Array(n * 4), tints = new Float32Array(n * 3), c = new THREE.Color();
    sites.forEach((s, i) => {
      const f = form(s);
      place.set([s.x, f.y, s.z, f.turn], i * 4);
      shape.set([f.wide, f.high, s.depth, (i * 0.618) % 1], i * 4);
      rim.set([s.ox, s.oz, f.tone, bed.index], i * 4);
      c.set(f.tint).toArray(tints, i * 3);
    });
    geo.setAttribute('aPlace', new THREE.InstancedBufferAttribute(place, 4));
    geo.setAttribute('aForm', new THREE.InstancedBufferAttribute(shape, 4));
    geo.setAttribute('aRim', new THREE.InstancedBufferAttribute(rim, 4));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    geo.instanceCount = n;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(bed.x, place[1] + 0.8, bed.z), bed.radius + 1.6);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = leaf ? 'BushLeaves' : 'BushBlossoms';
    mesh.userData.staticBatch = true;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.plants.push({ geo, full: n, leaf });
    return (shoot.idx.length / 3) * n;
  }

  /** Dark, soft ground under the beds. */
  private buildGround(groundY: (x: number, z: number) => number): number {
    const pos: number[] = [], edge: number[] = [], idx: number[] = [];
    for (const bed of REACTIVE_BUSH_CONFIGS) {
      if (bed.shape.kind !== 'polygon') continue;
      const { points } = bed.shape, n = points.length, first = pos.length / 3;
      // the outline may run either way round
      const turn = Math.sign(points.reduce((sum, [x, z], i) => { const [u, v] = points[(i + 1) % n]; return sum + x * v - u * z; }, 0)) || 1;
      const rings = [-1.1, -0.45, 0.1, 1.15];
      for (const off of rings) for (let i = 0; i < n; i++) {
        const [ax, az] = points[(i + n - 1) % n], [bx, bz] = points[(i + 1) % n], l = Math.hypot(bx - ax, bz - az) || 1;
        const x = points[i][0] + (turn * (bz - az) * off) / l, z = points[i][1] - (turn * (bx - ax) * off) / l;
        pos.push(x, Math.max(bed.baseY, groundY(x, z)) + 0.045, z);
        edge.push(off, bed.index);
      }
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(pos[(first + i) * 3], pos[(first + i) * 3 + 2])), [])) idx.push(first + a, first + b, first + c);
      for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = first + k * n, b = a + n;
        idx.push(a + i, b + i, b + j, a + i, b + j, a + j);
      }
    }
    const geo = this.keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, this.keep(new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: GROUND_VERTEX, fragmentShader: GROUND_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    mesh.name = 'BushGround';
    mesh.userData.staticBatch = true;
    this.group.add(mesh);
    return idx.length / 3;
  }

  private buildAir(groundY: (x: number, z: number) => number, rand: () => number): number {
    const spot: number[] = [], air: number[] = [], tint: number[] = [], c = new THREE.Color();
    for (const bed of REACTIVE_BUSH_CONFIGS) {
      const put = (kind: number, size: number, high: number, hex: number) => {
        let x = bed.x, z = bed.z;
        for (let k = 0; k < 30; k++) {
          const px = bed.aabbMinX + rand() * (bed.aabbMaxX - bed.aabbMinX), pz = bed.aabbMinZ + rand() * (bed.aabbMaxZ - bed.aabbMinZ);
          if (distanceToBush(px, pz, bed) < -0.5) { x = px; z = pz; break; }
        }
        spot.push(x, Math.max(bed.baseY, groundY(x, z)) + high, z, bed.index);
        air.push(kind, size, rand());
        c.set(hex).toArray(tint, tint.length);
      };
      if (bed.archetype === 'SKY_MIST') for (let i = 0; i < 9; i++) put(0, 3.6 + rand() * 1.6, 0.8 + rand() * 0.5, 0xe6f4ff);
      if (bed.archetype === 'ELEMENTAL_DESTRUCTIBLE') for (let i = 0; i < 9; i++) put(1, 2.6 + rand(), 0.5, 0x3a3540);
      for (let i = 0; i < 7; i++) put(2, 0.42 + rand() * 0.2, 0, MOTE[bed.archetype]);
    }
    const geo = this.keep(new THREE.InstancedBufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 4));
    geo.setAttribute('aAir', new THREE.InstancedBufferAttribute(new Float32Array(air), 3));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
    geo.instanceCount = air.length / 3;
    const mesh = new THREE.Mesh(geo, this.keep(new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: AIR_VERTEX, fragmentShader: AIR_FRAGMENT, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    })));
    mesh.name = 'BushAir';
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    this.group.add(mesh);
    return (air.length / 3) * 2;
  }

  public setQuality(quality: BushRenderQuality): void {
    const [share, spread] = DENSITY[quality] ?? DENSITY.high;
    this.uniforms.uSpread.value = spread;
    for (const p of this.plants) p.geo.instanceCount = p.leaf ? Math.ceil(p.full * share) : Math.ceil(p.full * (share < 0.7 ? 0.7 : 1));
  }

  /** Leaf plants on the whole map, and how many of them are drawn at this quality. */
  public getTuftCount(): number { return this.leafs; }
  public getDrawnTuftCount(): number { return this.plants.reduce((sum, p) => sum + (p.leaf ? p.geo.instanceCount : 0), 0); }
  /** Triangles of all beds together; only the beds in view are drawn. */
  public getTriangleCount(): number { return this.triangles; }
  public getMeshCount(): number { return this.group.children.length; }

  /** Takes over what the server says about each bed; `update` eases towards it. */
  public syncRuntimeStates(states: ReadonlyArray<MobaBushRuntimeNetState>): void {
    for (const st of states) {
      const bed = REACTIVE_BUSH_BY_ID.get(st.id);
      if (!bed) continue;
      this.target.set([
        st.state === 'SHEARED' ? 1 : 0,
        st.state === 'SMOKE_SCREEN' ? 1 : 0,
        st.state === 'ELECTRIFIED' ? 1 : 0,
        st.state === 'REGROWING' ? Math.max(0.05, 1 - st.stateTimer / 2) : 0,
        st.awakeningDangerPulse ? 1 : 0,
      ], bed.index * 5);
    }
    this.settled = false;
  }

  public setLocalBush(id: string | null, revealed: boolean): void {
    const next = id ? (REACTIVE_BUSH_BY_ID.get(id)?.index ?? -1) : -1;
    if (next !== this.uniforms.uLocalBush.value) this.settled = false;
    this.uniforms.uLocalBush.value = next;
    this.uniforms.uLocalRevealed.value = revealed ? 1 : 0;
  }

  public update(dt: number, elapsed: number, visibleActors: ReadonlyArray<{ x: number; z: number }>): void {
    if (this.disposed) return;
    this.uniforms.uTime.value = elapsed;
    this.partGrass(dt, visibleActors);
    if (this.settled) return;
    const k = Math.min(1, Math.max(0.05, dt * 8)), local = this.uniforms.uLocalBush.value;
    let rest = 0;
    const ease = (now: number, goal: number) => { rest = Math.max(rest, Math.abs(goal - now)); return now + (goal - now) * k; };
    for (let i = 0; i < BEDS; i++) {
      const a = this.uniforms.uBedA.value[i], b = this.uniforms.uBedB.value[i], t = i * 5;
      a.set(ease(a.x, this.target[t]), ease(a.y, this.target[t + 1]), ease(a.z, this.target[t + 2]), ease(a.w, this.target[t + 3]));
      b.x = ease(b.x, this.target[t + 4]);
      b.y = ease(b.y, i === local ? 1 : 0);
    }
    if (rest < 0.002) this.settled = true;
  }

  /** Grass gives way to units near a bed and closes again slowly behind them. */
  private partGrass(dt: number, actors: ReadonlyArray<{ x: number; z: number }>) {
    const units = this.uniforms.uUnits.value;
    let n = 0;
    for (const a of actors) {
      if (n >= UNITS) break;
      if (!getReactiveBushCandidatesAt(a.x, a.z).some((bed) => distanceToBush(a.x, a.z, bed) < 1.8)) continue;
      units[n++].set(a.x, a.z, 1.75, 1);
      const track = this.tracks.find((t) => (t.x - a.x) ** 2 + (t.z - a.z) ** 2 < 0.55);
      if (track) track.age = 0;
      else {
        if (this.tracks.length >= TRACKS) this.tracks.splice(this.tracks.reduce((old, t, i) => (t.age > this.tracks[old].age ? i : old), 0), 1);
        this.tracks.push({ x: a.x, z: a.z, age: 0 });
      }
    }
    for (let i = this.tracks.length - 1; i >= 0; i--) {
      const t = this.tracks[i];
      t.age += dt;
      if (t.age >= TRACK_SEC) { this.tracks.splice(i, 1); continue; }
      const left = 1 - t.age / TRACK_SEC;
      units[n++].set(t.x, t.z, 1.35, left * left * 0.8);
    }
    this.uniforms.uUnitCount.value = n;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const t of this.trash) t.dispose();
    this.trash.length = 0;
    this.group.clear();
  }
}
