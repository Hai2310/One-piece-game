import * as THREE from 'three';

const CAPACITY = 64;

/**
 * Bullets, arrows and cannon balls of the minions: muzzle flash, flying streak and burst.
 * One draw call; the graphics card moves them, so a shot costs work only when it is fired.
 */
export class MinionShots {
  readonly mesh: THREE.InstancedMesh;
  private readonly from: THREE.InstancedBufferAttribute;
  private readonly to: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly mat: THREE.ShaderMaterial;
  private readonly ends = new Float32Array(CAPACITY);
  private next = 0;

  constructor(private readonly time: { value: number }) {
    // three cards per shot: 0 streak, 1 muzzle flash, 2 burst
    const pos: number[] = [], part: number[] = [], index: number[] = [];
    for (let p = 0; p < 3; p++) {
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); part.push(p); }
      index.push(p * 4, p * 4 + 1, p * 4 + 2, p * 4, p * 4 + 2, p * 4 + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
    geo.setIndex(index);
    const slot = (name: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4).fill(name === 'iFrom' ? -100 : 0), 4);
      geo.setAttribute(name, a);
      return a;
    };
    this.from = slot('iFrom');
    this.to = slot('iTo');
    this.look = slot('iLook');
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aPart; attribute vec4 iFrom; attribute vec4 iTo; attribute vec4 iLook;
        uniform float uTime; varying vec2 vAt; varying float vPart; varying float vLife; varying vec3 vTint; varying float vBig;
        void main() {
          float big = step(1.0, iLook.w), size = iLook.w - big;
          float age = uTime - iFrom.w, dur = max(iTo.w, 0.01), t = age / dur;
          vAt = position.xy; vPart = aPart; vTint = iLook.rgb; vBig = big; vLife = 0.0;
          vec3 a = iFrom.xyz, b = iTo.xyz, at = a; vec3 off;
          if (aPart < 0.5) {
            if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            float arc = big * min(3.2, distance(a, b) * 0.22);
            at = mix(a, b, t); at.y += arc * 4.0 * t * (1.0 - t);
            vec3 dir = normalize(b - a + vec3(0.0, arc * 4.0 * (1.0 - 2.0 * t), 0.0));
            vec3 side = normalize(cross(dir, cameraPosition - at));
            off = dir * (position.x - 0.55) * size * mix(3.4, 1.9, big) + side * position.y * size * mix(0.5, 1.0, big);
          } else {
            float life = aPart < 1.5 ? age / 0.13 : (age - dur) / 0.24;
            if (life < 0.0 || life > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            vLife = life; at = aPart < 1.5 ? a : b;
            float r = size * (aPart < 1.5 ? 1.5 + life : (1.1 + 1.9 * sqrt(life)) * mix(1.0, 1.7, big));
            vec3 x = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            off = (x * position.x + y * position.y) * r + normalize(cameraPosition - at) * 0.35;
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(at + off, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; varying float vPart; varying float vLife; varying vec3 vTint; varying float vBig;
        void main() {
          float core, halo;
          if (vPart < 0.5) {
            float head = length(vec2(max(vAt.x - 0.35, (vAt.x - 0.35) * 0.32), vAt.y) * vec2(1.6, 1.0));
            float tail = smoothstep(-1.0, 0.6, vAt.x);
            core = smoothstep(0.46, 0.2, head) * tail;
            halo = smoothstep(1.0, 0.0, head) * tail * 0.75;
            // a cannon ball is a dark iron core in a trail of fire
            if (vBig > 0.5) { float ball = smoothstep(0.42, 0.34, length((vAt - vec2(0.42, 0.0)) * vec2(1.9, 1.0))); gl_FragColor = vec4(mix(vTint * halo + vec3(1.0, 0.85, 0.6) * core * 0.6, vec3(0.07, 0.06, 0.1), ball), max(core * 0.6, ball)); return; }
          } else {
            float r = length(vAt), a = atan(vAt.y, vAt.x), fade = 1.0 - vLife;
            float rays = pow(abs(cos(a * (vPart < 1.5 ? 2.0 : 3.0) + vPart)), 9.0);
            core = smoothstep(0.5 * fade + 0.12, 0.0, r) * fade + rays * smoothstep(0.95, 0.1, r) * fade * 0.8;
            halo = smoothstep(1.0, 0.1, r) * fade * 0.6;
            if (vPart > 1.5) halo += smoothstep(0.13, 0.0, abs(r - (0.35 + 0.55 * vLife))) * fade * 0.9;
          }
          gl_FragColor = vec4(vTint * halo + mix(vTint, vec3(1.0), 0.75) * core, clamp(core, 0.0, 1.0) * 0.85);
          if (halo + core < 0.01) discard;
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, CAPACITY);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 17;
    this.mesh.visible = false;
  }

  /** `size` below 1; cannon balls fly in an arc. */
  fire(from: THREE.Vector3, to: THREE.Vector3, hex: number, size: number, ball: boolean): void {
    const i = this.next, now = this.time.value, far = from.distanceTo(to), dur = ball ? 0.2 + far * 0.03 : 0.08 + far * 0.016;
    this.next = (i + 1) % CAPACITY;
    this.from.setXYZW(i, from.x, from.y, from.z, now);
    this.to.setXYZW(i, to.x, to.y, to.z, dur);
    this.look.setXYZW(i, ((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, size + (ball ? 1 : 0));
    this.from.needsUpdate = this.to.needsUpdate = this.look.needsUpdate = true;
    this.ends[i] = now + dur + 0.3;
  }

  update(): void {
    let on = false;
    for (let i = 0; i < CAPACITY && !on; i++) on = this.ends[i] > this.time.value;
    this.mesh.visible = on;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.mesh.dispose();
  }
}
