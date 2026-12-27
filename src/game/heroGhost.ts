/**
 * Keeps the player's own hero readable behind tall buildings without touching the building: where
 * something hides the hero, a plain coloured shape of the hero is drawn on top.
 *
 * Every body mesh gets a twin that shares its geometry, skeleton and transform. The depth test of the
 * twin is reversed and moved towards the camera, so it only shows where the picture already holds
 * something clearly nearer than the hero. The hero's own arm or weapon never triggers it.
 */
import * as THREE from 'three';

interface Twin {
  source: THREE.Mesh;
  /** What the source was made of when this was built. */
  geometry: THREE.BufferGeometry;
  mesh: THREE.Mesh;
}

/** Looking through the whole hero for new meshes (another form, another outfit) this often is enough. */
const RESCAN_SEC = 0.35;

const vertexShader = /* glsl */ `
  uniform float pull;
  varying vec3 vFacing;
  varying vec3 vToEye;
  #ifdef CUTOUT
    uniform mat3 cutoutTransform;
    varying vec2 vCutoutUv;
  #endif
  #include <common>
  #include <skinning_pars_vertex>
  void main() {
    #ifdef CUTOUT
      vCutoutUv = (cutoutTransform * vec3(uv, 1.0)).xy;
    #endif
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    vFacing = transformedNormal;
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    vToEye = -mvPosition.xyz;
    // Same place in the picture, but as deep as a point that many metres nearer to the camera.
    vec4 nearer = projectionMatrix * vec4(mvPosition.xyz * max(0.1, 1.0 - pull / length(mvPosition.xyz)), 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 tint;
  varying vec3 vFacing;
  varying vec3 vToEye;
  #ifdef CUTOUT
    uniform sampler2D cutout;
    uniform float cutoutLimit;
    varying vec2 vCutoutUv;
  #endif
  #include <common>
  void main() {
    #ifdef CUTOUT
      if (texture2D(cutout, vCutoutUv).a < cutoutLimit) discard;
    #endif
    float facing = abs(dot(normalize(vFacing), normalize(vToEye)));
    float edge = 1.0 - smoothstep(0.16, 0.52, facing);
    gl_FragColor = vec4(mix(tint * (0.7 + 0.42 * facing), vec3(0.86, 0.97, 1.0), edge * 0.8), mix(0.78, 0.96, edge));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const first = (mesh: THREE.Mesh): THREE.Material =>
  Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;

/** Skin, clothes, hair and weapons: solid surfaces. Glows, shadows on the floor and ink hulls are not. */
export function isBodyMesh(o: THREE.Object3D): o is THREE.Mesh {
  const mesh = o as THREE.Mesh & { isInstancedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry?.attributes.position || !mesh.geometry.attributes.normal) return false;
  const m = first(mesh);
  return Boolean(m) && m.visible && m.depthWrite && m.depthTest && m.opacity > 0.9 && m.side !== THREE.BackSide &&
    m.blending === THREE.NormalBlending && (!m.transparent || m.alphaTest > 0);
}

/** The same body without its moving face. Every number of morphs would be one more shader, built while the hero runs behind a wall. */
function still(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!Object.keys(g.morphAttributes).length) return g;
  const own = new THREE.BufferGeometry();
  own.index = g.index;
  own.attributes = g.attributes;
  own.groups = g.groups;
  own.boundingBox = g.boundingBox;
  own.boundingSphere = g.boundingSphere;
  return own;
}

/** One corner of cloth for each of the four shaders a hero can need, drawn unseen while a match loads. */
function scraps(solid: THREE.Material, cutout: THREE.Material): THREE.Group {
  const all = new THREE.Group(), g = new THREE.PlaneGeometry(0.01, 0.01), n = g.attributes.position.count;
  const skin = g.clone().setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(4 * n), 4))
    .setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: 4 * n }, (_, i) => +(i % 4 === 0)), 4));
  for (const m of [solid, cutout]) {
    const bone = new THREE.Bone(), body = new THREE.SkinnedMesh(skin, m);
    body.add(bone);
    body.bind(new THREE.Skeleton([bone]));
    all.add(new THREE.Mesh(g, m), body);
  }
  all.visible = false;
  return all;
}

export class HeroGhost {
  public readonly group = new THREE.Group();
  private readonly shared = {
    pull: { value: 3 },
    tint: { value: new THREE.Color(0x2aa8ff) },
  };
  private readonly solid = this.makeMaterial(null);
  private readonly cutouts = new Map<THREE.Texture, THREE.ShaderMaterial>();
  private readonly anyCutout = this.makeMaterial({ map: new THREE.Texture(), limit: 0.5 });
  private readonly scraps = scraps(this.solid, this.anyCutout);
  private twins: Twin[] = [];
  private root: THREE.Object3D | null = null;
  private sinceScan = Infinity;

  constructor() {
    this.group.name = 'HeroGhost';
    // Every matrix below belongs to a mesh of the hero, which updates it already.
    this.group.updateMatrixWorld = () => {};
    this.group.add(this.scraps);
  }

  /**
   * @param root   the hero's model
   * @param height how tall the hero is drawn; giants need more room before something counts as "in front"
   */
  public update(root: THREE.Object3D, height: number, dt: number, show = true): void {
    this.sinceScan += dt;
    if (root !== this.root || this.sinceScan >= RESCAN_SEC) {
      this.root = root;
      this.sinceScan = 0;
      this.scan();
    }
    this.shared.pull.value = height > 5 ? height * 1.4 : Math.max(2.6, height * 0.9);
    for (const { source, mesh } of this.twins) mesh.visible = show && this.isShown(source);
  }

  public dispose(): void {
    this.group.removeFromParent();
    this.group.clear();
    this.twins = [];
    this.root = null;
    this.solid.dispose();
    this.anyCutout.dispose();
    for (const m of this.cutouts.values()) m.dispose();
    this.cutouts.clear();
  }

  private isShown(o: THREE.Object3D): boolean {
    for (let at: THREE.Object3D | null = o; at; at = at.parent) {
      if (!at.visible) return false;
      if (at === this.root) return true;
    }
    return false;
  }

  private scan(): void {
    const found: THREE.Mesh[] = [];
    // An arm that stretches is no part of the body: a fist larger than its owner would show the arm inside it.
    const visit = (o: THREE.Object3D): void => {
      if (!o.visible || o.userData.noGhost) return;
      if (isBodyMesh(o)) found.push(o);
      for (const child of o.children) visit(child);
    };
    visit(this.root!);
    const same = found.length === this.twins.length &&
      found.every((mesh, i) => this.twins[i].source === mesh && this.twins[i].geometry === mesh.geometry);
    if (same) return;
    const old = new Map(this.twins.map((t) => [t.source, t]));
    this.group.clear();
    this.group.add(this.scraps);
    this.twins = found.map((source) => {
      const kept = old.get(source);
      const twin = kept && kept.geometry === source.geometry ? kept : { source, geometry: source.geometry, mesh: this.makeTwin(source) };
      this.group.add(twin.mesh);
      return twin;
    });
  }

  private makeTwin(source: THREE.Mesh): THREE.Mesh {
    const material = this.materialFor(first(source));
    const skinned = source as THREE.SkinnedMesh, geometry = still(source.geometry);
    let mesh: THREE.Mesh;
    if (skinned.isSkinnedMesh) {
      const twin = new THREE.SkinnedMesh(geometry, material);
      twin.skeleton = skinned.skeleton;
      twin.bindMode = skinned.bindMode;
      twin.bindMatrix = skinned.bindMatrix;
      twin.bindMatrixInverse = skinned.bindMatrixInverse;
      mesh = twin;
    } else {
      mesh = new THREE.Mesh(geometry, material);
    }
    // The very same matrix objects: the twin is always exactly where the hero is.
    mesh.matrixWorld = source.matrixWorld;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 3;
    mesh.raycast = () => {};
    return mesh;
  }

  private materialFor(source: THREE.Material): THREE.Material {
    const map = (source as THREE.MeshStandardMaterial).map;
    if (!(source.alphaTest > 0) || !map) return this.solid;
    let mat = this.cutouts.get(map);
    if (!mat) this.cutouts.set(map, (mat = this.makeMaterial({ map, limit: source.alphaTest })));
    return mat;
  }

  private makeMaterial(cut: { map: THREE.Texture; limit: number } | null): THREE.ShaderMaterial {
    const mat = new THREE.ShaderMaterial({
      name: 'HeroGhost',
      vertexShader,
      fragmentShader,
      defines: cut ? { CUTOUT: '' } : {},
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.GreaterDepth,
      side: THREE.FrontSide,
    });
    mat.uniforms = {
      ...this.shared,
      ...(cut ? { cutout: { value: cut.map }, cutoutLimit: { value: cut.limit }, cutoutTransform: { value: cut.map.matrix } } : {}),
    };
    return mat;
  }
}
