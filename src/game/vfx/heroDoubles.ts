import * as THREE from 'three';
import { frozenBody, heroBody } from './heroBody';

/**
 * Frozen copies of a hero: the double a decoy leaves behind and the short trail of a flash step.
 * A copy is drawn in one piece and keeps the bones as they stood at that moment.
 */
interface Double {
  mesh: THREE.SkinnedMesh;
  mat: THREE.ShaderMaterial;
  age: number;
  life: number;
}

const MOST = 9;

const vertexShader = /* glsl */ `
  varying vec3 vFacing;
  varying vec3 vToEye;
  varying vec3 vWorld;
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    vFacing = transformedNormal;
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    vToEye = -mvPosition.xyz;
    vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 tint, hot;
  uniform float age, rest, solid;
  varying vec3 vFacing;
  varying vec3 vToEye;
  varying vec3 vWorld;
  float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main() {
    float face = abs(dot(normalize(vFacing), normalize(vToEye)));
    float rim = pow(1.0 - face, 1.7);
    float line = 0.5 + 0.5 * sin(vWorld.y * 15.0 - age * 20.0);
    float n = grain(vWorld * 3.4 + vec3(0.0, -age * 2.6, 0.0));
    float gone = smoothstep(0.0, 0.45, rest);
    if (n > gone * 1.2 + 0.05) discard;
    float edge = smoothstep(gone * 1.2 - 0.12, gone * 1.2 + 0.05, n) * step(gone, 0.98);
    vec3 col = mix(tint * (0.45 + 0.35 * line), hot, clamp(rim * 0.9 + edge, 0.0, 1.0));
    gl_FragColor = vec4(col, mix(0.1 + 0.62 * rim, 0.6 + 0.36 * rim, solid) * (0.35 + 0.65 * gone));
    #include <colorspace_fragment>
  }
`;

export class HeroDoubles {
  readonly group = new THREE.Group();
  private live: Double[] = [];
  /** What all copies look like. It is never thrown away, or every first copy would wait for its shader. */
  private readonly look = new THREE.ShaderMaterial({
    name: 'Hero double', vertexShader, fragmentShader, transparent: true, toneMapped: false,
    uniforms: { tint: { value: new THREE.Color() }, hot: { value: new THREE.Color() }, age: { value: 0 }, rest: { value: 1 }, solid: { value: 0 } },
  });

  constructor() {
    this.group.name = 'HeroDoubles';
    // Every copy keeps the world matrix it was made with.
    this.group.updateMatrixWorld = () => {};
    // Never shown: a scrap that is drawn unseen while a match is loading.
    const scrap = frozenBody(heroBody(new THREE.Group().add(new THREE.Mesh(new THREE.PlaneGeometry(.01, .01))))!, this.look);
    scrap.visible = false;
    this.group.add(scrap);
  }

  /** `at` puts the copy somewhere else than where the hero is standing now. */
  leave(root: THREE.Object3D, tint: number, hot: number, life: number, solid = false, at?: { x: number; z: number }): { end(): void } {
    const body = heroBody(root);
    if (!body) return { end: () => {} };
    if (this.live.length >= MOST) this.drop(this.live.shift()!);
    const sx = at ? at.x - root.position.x : 0, sz = at ? at.z - root.position.z : 0;
    const mat = this.look.clone(), u = mat.uniforms;
    u.tint.value.set(tint);
    u.hot.value.set(hot);
    u.solid.value = solid ? 1 : 0;
    mat.depthWrite = solid;
    const mesh = frozenBody(body, mat), twin: Double = { mesh, mat, age: 0, life };
    mesh.matrixWorld.elements[12] = sx;
    mesh.matrixWorld.elements[14] = sz;
    mesh.renderOrder = 6;
    this.group.add(mesh);
    this.live.push(twin);
    return { end: () => { twin.life = Math.min(twin.life, twin.age + .22); } };
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const d = this.live[i];
      d.age += dt;
      d.mat.uniforms.age.value = d.age;
      d.mat.uniforms.rest.value = Math.max(0, 1 - d.age / d.life);
      if (d.age >= d.life) {
        this.live.splice(i, 1);
        this.drop(d);
      }
    }
  }

  private drop(d: Double): void {
    this.group.remove(d.mesh);
    d.mesh.skeleton.dispose();
    d.mat.dispose();
  }

  clear(): void {
    for (const d of this.live) this.drop(d);
    this.live = [];
  }
}
