import * as THREE from 'three';
import { fxNoise } from './noise';
import { RAMP_ROWS, rampRow, rampTexture, type RampName } from './ramps';

/** Rings of skin along one arm, corners round each of them: four to a side of the square ones. */
const RINGS = 44, ROUND = 16;
/** How much of its shorter neighbour a bend takes up. Half of it would leave no straight piece. */
const BEND = 0.42;

const p = new THREE.Vector3(), q = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
const next = new THREE.Vector3(), turn = new THREE.Quaternion(), basis = new THREE.Matrix4();
const { sin, min, max, PI } = Math;
const ease = (x: number, lo: number, hi: number) => { const t = min(1, max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

interface Piece { from: THREE.Vector3; over: THREE.Vector3; to: THREE.Vector3; round: boolean; start: number; size: number }

/** A way through a few points, with round bends instead of corners, read by the metre. */
export class BentLine {
  length = 0;
  private count = 0;
  private readonly pieces: Piece[] = [];
  /** Metres at which it turns, one for each point between the ends. */
  readonly bends: number[] = [];

  /** `bend`: how much of a leg each bend takes up; 0 leaves true corners. */
  set(points: readonly THREE.Vector3[], n = points.length, bend = BEND): this {
    this.length = this.count = 0;
    let before = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = points[i], b = points[i + 1], len = max(1e-4, a.distanceTo(b)), next = i < n - 2 ? max(1e-4, b.distanceTo(points[i + 2])) : 0;
      const cut = bend * min(len, next), straight = this.piece(false);
      straight.from.lerpVectors(a, b, before / len);
      straight.to.lerpVectors(a, b, 1 - cut / len);
      this.close(straight, straight.from.distanceTo(straight.to));
      if (next) {
        const turn = this.piece(true);
        turn.from.copy(straight.to);
        turn.over.copy(b);
        turn.to.lerpVectors(b, points[i + 2], cut / next);
        this.close(turn, (2 * turn.from.distanceTo(turn.to) + 2 * cut) / 3);
        this.bends[i] = turn.start + turn.size / 2;
      }
      before = cut;
    }
    this.bends.length = max(0, n - 2);
    return this;
  }

  private piece(round: boolean): Piece {
    const o = (this.pieces[this.count++] ??= { from: new THREE.Vector3(), over: new THREE.Vector3(), to: new THREE.Vector3(), round, start: 0, size: 0 });
    o.round = round;
    o.start = this.length;
    return o;
  }
  private close(o: Piece, size: number): void {
    o.size = max(1e-5, size);
    this.length += o.size;
  }

  at(s: number, out: THREE.Vector3): THREE.Vector3 {
    let i = 0;
    while (i < this.count - 1 && s > this.pieces[i].start + this.pieces[i].size) i++;
    const o = this.pieces[i], t = min(1, max(0, (s - o.start) / o.size));
    if (!o.round) return out.lerpVectors(o.from, o.to, t);
    const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    return out.set(a * o.from.x + b * o.over.x + c * o.to.x, a * o.from.y + b * o.over.y + c * o.to.y, a * o.from.z + b * o.over.z + c * o.to.z);
  }

  /** Which way leg number `i` runs. */
  leg(i: number, out: THREE.Vector3): THREE.Vector3 {
    const o = this.pieces[min(this.count - 1, 2 * i)];
    out.subVectors(o.to, o.from);
    return out.lengthSq() > 1e-10 ? out.normalize() : out.set(0, 0, 1);
  }

  /** Which way it runs there. */
  along(s: number, out: THREE.Vector3): THREE.Vector3 {
    const a = max(0, min(this.length, s) - 0.06), b = min(this.length, a + 0.12);
    this.at(b, out).sub(this.at(a, way));
    return out.lengthSq() > 1e-10 ? out.normalize() : out.set(0, 0, 1);
  }
}

/**
 * A way at right angles from `a` to `b`, `out` metres to the right of the straight line (below 0: to its left) and `rise` above it. With two corners
 * it goes out, ahead and in; with three ahead, out, ahead and in; with four it comes back to the line and strikes straight on; with five it
 * crosses to the other side first. Written to `to` from place `at` on; gives the number of points.
 */
export function squareWay(to: readonly THREE.Vector3[], at: number, a: THREE.Vector3, b: THREE.Vector3, bends: number, out: number, rise: number): number {
  const d = max(1e-3, Math.hypot(b.x - a.x, b.z - a.z)), fx = (b.x - a.x) / d, fz = (b.z - a.z) / d;
  const put = (u: number, o: number, y = a.y) => { to[at++].set(a.x + fx * u * d + fz * out * o, y + rise * Math.abs(o), a.z + fz * u * d - fx * out * o); };
  put(0, 0);
  if (bends <= 2) { put(0, 1); put(1, 1); }
  else if (bends === 3) { put(0.28, 0); put(0.28, 1); put(1, 1); }
  else if (bends === 4) { put(0.2, 0); put(0.2, 1); put(0.62, 1); put(0.62, 0, b.y); }
  else { put(0.16, 0); put(0.16, 1); put(0.52, 1); put(0.52, -0.9); put(1, -0.9); }
  to[at++].copy(b);
  return at;
}

const vert = /* glsl */ `
  uniform highp sampler2D spine;
  uniform float uRubber;
  varying vec3 vN, vE;
  varying vec4 vS; // round it, along it, thickness, torn (below 0: how hot)
  void main() {
    int ring = int(position.y + 0.5), row = gl_InstanceID * 3;
    vec4 a = texelFetch(spine, ivec2(ring, row), 0), b = texelFetch(spine, ivec2(ring, row + 1), 0), c = texelFetch(spine, ivec2(ring, row + 2), 0);
    float w = position.x * 6.2831853, wide = 1.0;
    if (uRubber < 0.5) {
      // A square bar with its edges cut off: four corners to a side, the edge lies between the last of one and the first of the next.
      float t = floor(position.x * 16.0 + 0.5), f = floor(t / 4.0);
      w = f * 1.5707963 + (t - 4.0 * f - 1.5) * 0.3905;
      wide = 0.94 * min(1.2, 1.0 / max(abs(cos(w)), abs(sin(w))));
    }
    vec3 n = cos(w) * b.xyz + sin(w) * c.xyz;
    vec4 mv = modelViewMatrix * vec4(a.xyz + n * a.w * wide, 1.0);
    vN = normalMatrix * n;
    vE = -mv.xyz;
    vS = vec4(position.x, b.w, a.w, c.w);
    gl_Position = projectionMatrix * mv;
  }
`;
// Bare rubber has the flat tones of skin and dark pen strokes, more of them the farther it is from the fist. Hardened by Haki it is a
// bar of black steel: flat sides, polished across, edges and joints that glow, grooves like arrow heads that point to the fist.
const frag = /* glsl */ `
  uniform sampler2D uNoise, uRamp;
  uniform float uTime, uRow, uRubber;
  varying vec3 vN, vE;
  varying vec4 vS;
  const vec3 LIGHT = vec3(-0.4, 0.82, 0.42);
  vec3 paint(float k) { return texture2D(uRamp, vec2(clamp(k, 0.0, 1.0) * 0.984375 + 0.0078125, (uRow + 0.5) / ${RAMP_ROWS}.0)).rgb; }
  float rubber(vec3 e) {
    vec3 n = normalize(vN);
    vec4 g = texture2D(uNoise, vec2(vS.y * 0.035 - uTime * 1.9, vS.x)), h = texture2D(uNoise, vec2(vS.y * 0.09 - uTime * 3.1, vS.x * 2.0 + 0.4));
    float torn = vS.w * 1.05 - (g.g * 0.6 + h.a * 0.4);
    if (torn > 0.0) discard;
    float face = abs(dot(n, e)), lit = dot(n, normalize(LIGHT));
    float lane = vS.x * 11.0, r = fract(sin(floor(lane) * 91.7) * 437.5), dash = fract(vS.y * 0.05 - uTime * (2.4 + r) + r * 7.0);
    float stroke = step(0.3, r) * smoothstep(0.0, 0.1, dash) * (1.0 - smoothstep(0.45 + 0.35 * r, 0.6 + 0.35 * r, dash)) * (1.0 - smoothstep(0.16, 0.32, abs(fract(lane) - 0.5)));
    float k = 0.27 + 0.23 * smoothstep(-0.12, 0.0, lit) + 0.09 * smoothstep(0.42, 0.52, lit) + 0.3 * smoothstep(0.88, 0.92, lit) - 0.2 * stroke;
    k = max(k, 0.8 * smoothstep(-0.12, 0.0, torn) * step(0.02, vS.w));
    return k * smoothstep(0.08, 0.24, face);
  }
  float hardened(vec3 e) {
    vec3 n = normalize(cross(dFdx(vE), dFdy(vE)));
    if (dot(n, e) < 0.0) n = -n;
    float lit = dot(n, normalize(LIGHT)), q = fract(vS.x * 4.0) * 4.0, edge = step(3.0, q), x = min(1.0, abs(q - 1.5) / 1.5), hot = max(0.0, -vS.w);
    // It breaks off in splinters where it has let go.
    float torn = max(0.0, vS.w) * 1.15 - texture2D(uNoise, vec2(vS.y * 0.09, vS.x * 1.5)).b * 1.6;
    if (torn > 0.0) discard;
    float k = 0.03 + 0.1 * smoothstep(-0.25, -0.05, lit) + 0.13 * smoothstep(0.3, 0.5, lit);
    // Light on polished steel: two bands that lie slantwise across and slide toward the fist.
    float g = fract(vS.y * 0.13 + (q - 1.5) * 0.11 + uTime * 1.5), d = fwidth(vS.y) * 0.13 + 0.01;
    float shine = smoothstep(0.0, d, g) - smoothstep(0.15, 0.15 + d, g) + 0.7 * (smoothstep(0.21, 0.21 + d, g) - smoothstep(0.26, 0.26 + d, g));
    k += shine * (0.1 + 0.3 * smoothstep(0.0, 0.55, lit));
    float v = vS.y * 0.2 - x * 0.16, w = min(0.4, fwidth(v)), seam = smoothstep(0.455 - w, 0.465, abs(fract(v) - 0.5)) * (1.0 - smoothstep(0.1, 0.3, w));
    k = mix(k, 0.7, seam);
    // The light of the will runs along the edges to the fist.
    float run = fract(vS.y * 0.07 + uTime * 2.4);
    k = mix(k, 0.6 + 0.14 * smoothstep(-0.4, 0.5, lit) + 0.34 * run * run * run, edge);
    k = mix(k, 0.72 + 0.28 * smoothstep(0.2, 0.9, hot) * (0.4 + 0.6 * edge), smoothstep(0.1, 0.75, hot) * (0.35 + 0.65 * max(edge, smoothstep(0.55, 0.9, x))));
    return max(k, 0.9 * smoothstep(-0.12, 0.0, torn) * step(0.02, vS.w));
  }
  void main() {
    vec3 e = normalize(vE);
    gl_FragColor = vec4(paint(uRubber < 0.5 ? hardened(e) : rubber(e)), 1.0);
    #include <colorspace_fragment>
  }
`;

let skin: THREE.BufferGeometry | undefined;
function tube(): THREE.BufferGeometry {
  if (skin) return skin;
  const at: number[] = [], index: number[] = [], w = ROUND + 1;
  for (let r = 0; r < RINGS; r++) for (let c = 0; c <= ROUND; c++) at.push(c / ROUND, r, 0);
  for (let r = 0; r < RINGS - 1; r++) for (let c = 0; c < ROUND; c++) { const i = r * w + c; index.push(i, i + 1, i + w, i + 1, i + w + 1, i + w); }
  skin = new THREE.BufferGeometry();
  skin.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  skin.setIndex(index);
  return skin;
}

/**
 * Rubber arms that fly round corners: soft ones (`lay`) and arms of hardened Haki (`forge`). All arms of one owner are one draw call:
 * each frame the owner lays them anew (`begin`, `lay` or `forge` …, `end`), the graphics card only puts the skin around the lines.
 */
export class Serpents {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spine: Float32Array;
  private readonly picture: THREE.DataTexture;
  /** The way the fist of the arm that was forged last is turned. */
  readonly fist = new THREE.Quaternion();
  private count = 0;
  private time = 0;

  constructor(private readonly cap: number, tone: RampName = 'mamba') {
    this.spine = new Float32Array(RINGS * 3 * cap * 4);
    this.picture = new THREE.DataTexture(this.spine, RINGS, 3 * cap, THREE.RGBAFormat, THREE.FloatType);
    this.picture.needsUpdate = true;
    const geometry = new THREE.InstancedBufferGeometry(), base = tube();
    geometry.setAttribute('position', base.attributes.position);
    geometry.setIndex(base.index);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      name: 'Anime serpent', vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { spine: { value: this.picture }, uNoise: { value: fxNoise() }, uRamp: { value: rampTexture() }, uTime: { value: 0 }, uRow: { value: rampRow(tone) }, uRubber: { value: 0 } },
    });
    material.forceSinglePass = true;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Anime serpent';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.raycast = () => {};
  }

  /** Another skin for all of them: bare rubber for `lay`, hardened Haki for `forge`. */
  paint(tone: RampName, rubber: boolean): void {
    this.mesh.material.uniforms.uRow.value = rampRow(tone);
    this.mesh.material.uniforms.uRubber.value = rubber ? 1 : 0;
  }

  begin(time: number): this {
    this.count = 0;
    this.time = time;
    return this;
  }

  /**
   * One arm along `line`, from `tail` to `head` in metres. `thick`: its radius behind the fist; toward the shoulder it gets thin.
   * An arm that has let go of the shoulder (`tail` above 0) ends in a torn point. `sway`: how far it winds from its line.
   */
  lay(line: BentLine, tail: number, head: number, thick: number, sway = 0.5, seed = 0): void {
    if (this.count >= this.cap || head - tail < 0.05) return;
    const row = this.count++ * 3 * RINGS * 4, s2 = RINGS * 4, s3 = s2 * 2, d = this.spine, free = ease(tail, 0, 1.2), long = head - tail;
    let run = 0;
    line.along(tail, q);
    side.set(0, 1, 0).cross(q);
    if (side.lengthSq() < 1e-3) side.set(1, 0, 0);
    for (let i = 0; i < RINGS; i++) {
      const u = i / (RINGS - 1), s = tail + long * u, k = row + i * 4;
      line.along(s, q);
      side.addScaledVector(q, -side.dot(q)).normalize();
      up.crossVectors(q, side);
      line.at(s, p);
      const body = 0.42 + 0.58 * ease(u, 0, 0.8), r = thick * body * (1 - free * (1 - ease(u, 0, 0.4))) * (1 + 0.1 * sin(s * 2.3 - this.time * 34 + seed));
      const wind = sway * thick * sin(PI * min(1, u * 1.04)), a = s * 1.5 - this.time * 24 + seed;
      p.addScaledVector(side, wind * sin(a)).addScaledVector(up, wind * 0.6 * sin(a * 0.8 + 1.3));
      run += long / (RINGS - 1) / max(0.03, r);
      d[k] = p.x; d[k + 1] = p.y; d[k + 2] = p.z; d[k + 3] = r;
      d[k + s2] = side.x; d[k + s2 + 1] = side.y; d[k + s2 + 2] = side.z; d[k + s2 + 3] = run;
      d[k + s3] = up.x; d[k + s3 + 1] = up.y; d[k + s3 + 2] = up.z; d[k + s3 + 3] = free * (1 - ease(u, 0, 0.45));
    }
  }

  /**
   * One arm of hardened Haki along `line` (set with `bend` 0): a square bar that turns its corners without a bow, a block on each joint,
   * white-hot where the fist has just passed. `thick`: half its breadth behind the fist.
   */
  forge(line: BentLine, tail: number, head: number, thick: number): void {
    if (this.count >= this.cap || head - tail < 0.05) return;
    const row = this.count++ * 3 * RINGS * 4, s2 = RINGS * 4, s3 = s2 * 2, d = this.spine, free = ease(tail, 0, 1.2), long = head - tail, { bends } = line;
    let ring = 0, leg = 0;
    while (leg < bends.length && bends[leg] < tail + 0.02) leg++;
    // The sides lie along and across the way it turns, so that the blocks on the joints sit square.
    line.leg(leg, q);
    if (leg < bends.length) line.leg(leg + 1, side); else side.set(0, 1, 0).cross(q);
    side.addScaledVector(q, -side.dot(q));
    if (side.lengthSq() < 1e-3) side.set(1, 0, 0).addScaledVector(q, -q.x);
    if (side.lengthSq() < 1e-3) side.set(0, 1, 0);
    side.normalize();
    up.crossVectors(q, side);
    const put = (s: number, girth: number, hot: number, corner = false) => {
      if (ring >= RINGS) return;
      const k = row + ring++ * 4, u = (s - tail) / long, torn = free * (1 - ease(u, 0, 0.45));
      line.at(s, p);
      d[k] = p.x; d[k + 1] = p.y; d[k + 2] = p.z; d[k + 3] = thick * girth * (0.54 + 0.46 * u * u) * (1 - 0.6 * free * (1 - ease(u, 0, 0.3)));
      let a = 0, b = 0;
      // On the corner itself the ring lies in the plane where both legs meet.
      if (corner) { const open = max(0.4, 1 + q.dot(next)); a = side.dot(next) / open; b = up.dot(next) / open; }
      d[k + s2] = side.x - a * q.x; d[k + s2 + 1] = side.y - a * q.y; d[k + s2 + 2] = side.z - a * q.z; d[k + s2 + 3] = (head - s) / max(0.05, thick);
      d[k + s3] = up.x - b * q.x; d[k + s3 + 1] = up.y - b * q.y; d[k + s3 + 2] = up.z - b * q.z; d[k + s3 + 3] = torn > 0.02 ? torn : -hot;
    };
    let from = tail;
    put(tail, 1, 0);
    for (; leg < bends.length && bends[leg] < head - 0.02; leg++) {
      const at = bends[leg], to = min(head, bends[leg + 1] ?? line.length), before = min(1.7 * thick, 0.46 * (at - from)), after = min(1.7 * thick, 0.46 * (to - at)), hot = Math.exp(-(head - at) / (9 * thick));
      put(at - before, 1, 0);
      put(at - before + min(0.1 * thick, before * 0.4), 1.14, hot);
      line.leg(leg + 1, next);
      put(at, 1.14, hot, true);
      turn.setFromUnitVectors(q, next);
      side.applyQuaternion(turn);
      up.applyQuaternion(turn);
      q.copy(next);
      put(at + after - min(0.1 * thick, after * 0.4), 1.14, hot);
      put(at + after, 1, 0);
      from = at + after;
    }
    // The cuff behind the fist.
    const cuff = head - min(1.5 * thick, 0.5 * (head - from));
    put(cuff, 1, 0);
    put(cuff + min(0.1 * thick, (head - cuff) * 0.4), 1.24, 0.35);
    while (ring < RINGS) put(head, 1.24, 0.35);
    // How a fist sits on it: ahead along the arm, upright on whichever side lies on top.
    const top = Math.abs(side.y) > Math.abs(up.y) ? side : up;
    p.copy(top).multiplyScalar(top.y < 0 ? -1 : 1);
    this.fist.setFromRotationMatrix(basis.makeBasis(next.crossVectors(p, q), p, q));
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.material.uniforms.uTime.value = this.time;
    this.picture.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    // The skin itself belongs to all of them.
    this.mesh.geometry.deleteAttribute('position');
    this.mesh.geometry.setIndex(null);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.picture.dispose();
  }
}
