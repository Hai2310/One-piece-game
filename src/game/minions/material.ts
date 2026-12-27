import * as THREE from 'three';

/** iAnim per minion: x = step phase, y = how much it walks (0..1), z = strike 0..1, w = hit flash. */
const POSE = /* glsl */ `
attribute vec4 aLimb;
attribute float aGlow;
attribute vec4 iAnim;
uniform float uTime;
vec3 turnX(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 turnY(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 turnZ(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
vec3 limbPose(vec3 v, float point) {
  float id = aLimb.w;
  if (id < 0.5) return v;
  vec3 joint = aLimb.xyz * point;
  vec3 p = v - joint;
  float step = sin(iAnim.x) * iAnim.y, k = iAnim.z;
  float kick = smoothstep(0.32, 0.38, k) * (1.0 - smoothstep(0.4, 0.78, k));
  if (id < 1.5) p = turnX(p, -step * 0.85);
  else if (id < 2.5) p = turnX(p, step * 0.85);
  else if (id < 3.5) p = turnX(p, step * 0.62);
  else if (id < 4.5) {
    float wind = smoothstep(0.0, 0.3, k), cut = smoothstep(0.32, 0.5, k), back = smoothstep(0.62, 1.0, k);
    p = turnX(p, -1.15 * wind * (1.0 - cut) + 1.45 * cut * (1.0 - back) - step * 0.2);
    p = turnY(p, 0.5 * wind * (1.0 - cut) - 0.55 * cut * (1.0 - back));
  }
  else if (id < 5.5) p = turnY(turnX(p, 0.05 * sin(iAnim.x * 2.0) * iAnim.y + 0.03 * sin(uTime * 2.2 + aLimb.x)), step * 0.09);
  else if (id < 6.5) {
    float d = clamp((aLimb.y - position.y) * 1.5, 0.0, 1.2);
    p = turnX(p, d * (0.14 + 0.46 * iAnim.y + 0.13 * sin(uTime * 6.0 + iAnim.x - d * 2.6)));
  }
  else if (id < 7.5) p = turnX(p, iAnim.x * 0.74);
  else if (id < 8.5) p = turnZ(turnX(p, 0.2 * sin(uTime * 3.6 + joint.x * 7.0 + iAnim.x)), 0.2 * cos(uTime * 3.1 + joint.z * 7.0));
  else if (id < 9.5) { p = turnX(p, -0.34 * kick - step * 0.05); p.z -= 0.13 * kick * point; }
  else if (id < 10.5) p.z -= 0.2 * kick * point;
  else if (id < 11.5) p.y += 0.05 * sin(uTime * 3.0 + iAnim.x) * point;
  else p = turnZ(p, uTime * 2.4 + iAnim.x);
  return p + joint;
}
`;

export interface MinionMaterials {
  /** One per team: same program, other rim light. */
  body: [THREE.MeshToonMaterial, THREE.MeshToonMaterial];
  outline: THREE.ShaderMaterial;
  time: { value: number };
}

export function createMinionMaterials(gradientMap: THREE.Texture, ink: number): MinionMaterials {
  const time = { value: 0 };
  const body = [0x8fd2ff, 0xffa08c].map((rim) => {
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time;
      sh.uniforms.uRim = { value: new THREE.Color(rim) };
      sh.vertexShader = `${POSE}\nvarying float vGlow;\nvarying float vFlash;\n${sh.vertexShader}`
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = limbPose(objectNormal, 0.0);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = limbPose(transformed, 1.0);\nvGlow = aGlow;\nvFlash = iAnim.w;');
      sh.fragmentShader = `uniform vec3 uRim;\nvarying float vGlow;\nvarying float vFlash;\n${sh.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.8);
        totalEmissiveRadiance += diffuseColor.rgb * (vGlow * 1.25 + 0.1) + uRim * rim * 0.42 + vec3(1.0, 0.86, 0.7) * vFlash * 0.6;`
      ).replace(
        '#include <opaque_fragment>',
        `float upLight = smoothstep(-0.55, 0.85, transformDirectionByInverseViewMatrix(normal, viewMatrix).y);
        outgoingLight *= mix(mix(vec3(0.72, 0.78, 0.9), vec3(1.08, 1.055, 1.0), upLight), vec3(1.0), min(vGlow, 1.0));
        #include <opaque_fragment>`
      );
    };
    mat.customProgramCacheKey = () => 'minion';
    return mat;
  }) as MinionMaterials['body'];
  const outline = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(ink) }, uTime: time },
    vertexShader: `${POSE}
      void main() {
        vec3 pos = limbPose(position, 1.0) + limbPose(normal, 0.0) * 0.024;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor;\nvoid main() { gl_FragColor = vec4(uColor, 1.0); }',
    side: THREE.BackSide,
  });
  return { body, outline, time };
}

/** Soft shadow with a thin ring in the team's colour under every minion, all in one draw call. */
export function createMinionShadow(capacity: number): THREE.InstancedMesh {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vUv; varying vec3 vTint;
      void main() { vUv = uv * 2.0 - 1.0; vTint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vTint;
      void main() {
        float r = length(vUv);
        float dark = smoothstep(0.95, 0.1, r) * 0.5;
        float ring = smoothstep(0.07, 0.02, abs(r - 0.86)) * 0.8;
        gl_FragColor = vec4(vTint * ring, max(dark, ring));
        if (gl_FragColor.a < 0.02) discard;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
