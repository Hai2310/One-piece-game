import * as THREE from 'three';

const arenaLit = new WeakMap<THREE.Material, unknown>();

/** True while the shader change on this material is the one `lightArenaMaterial` made. */
export const isArenaLit = (material: THREE.Material): boolean =>
  arenaLit.has(material) && arenaLit.get(material) === material.onBeforeCompile;

// Keep the silhouette readable under both cool skylight and warm sunset palettes.
export function lightArenaMaterial(material: THREE.Material) {
  if (!(material instanceof THREE.MeshToonMaterial || material instanceof THREE.MeshStandardMaterial)) return;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 arenaN = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float upLight = smoothstep(-0.55, 0.85, arenaN.y);
      float rimLight = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      outgoingLight *= mix(vec3(0.68, 0.76, 0.88), vec3(1.08, 1.055, 1.0), upLight);
      outgoingLight += vec3(0.18, 0.26, 0.31) * rimLight * rimLight * (0.25 + upLight);
      #include <opaque_fragment>
    `);
  };
  arenaLit.set(material, material.onBeforeCompile);
}

export function cutGem(hex: number) {
  return new THREE.MeshStandardMaterial({
    color: hex, emissive: hex, emissiveIntensity: 0.46,
    roughness: 0.19, metalness: 0.28, flatShading: true,
  });
}

// World-space noise for moving sunlight and fine brush strokes on the ground.
export function paintGroundLight(mat: THREE.MeshStandardMaterial, time: {value: number}) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.arenaTime = time;
    shader.vertexShader = 'varying vec2 arenaXZ;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', `
      arenaXZ = (modelMatrix * vec4(transformed, 1.0)).xz;
      #include <project_vertex>`);
    shader.fragmentShader = `
      varying vec2 arenaXZ;
      uniform float arenaTime;
      float paintNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f*f*(3.0-2.0*f);
        vec4 n = dot(i,vec2(1.,57.)) + vec4(0.,1.,57.,58.);
        vec4 h = fract(sin(n)*4375.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 drift = arenaXZ * 0.054 + arenaTime * vec2(0.016,0.008);
      float cloud = paintNoise(drift)*0.72 + paintNoise(drift*2.8)*0.28;
      float sun = smoothstep(0.31,0.68,cloud);
      vec2 brush = mat2(0.86,0.5,-0.5,0.86)*arenaXZ;
      float grain = paintNoise(brush*vec2(1.9,5.3));
      diffuseColor.rgb *= mix(vec3(0.66,0.78,0.89),vec3(1.15,1.10,1.01),sun);
      diffuseColor.rgb *= 0.91 + 0.18*grain;
    `);
  };
}

// One mesh per rotating ornament. Tapered ribbons form either a compass or a whirlpool.
export function radialInlay(radius: number, rays: number, spiral = 0) {
  const positions: number[] = [];
  const indices: number[] = [];
  const steps = spiral ? 32 : 12;
  for (let ray = 0; ray < rays; ray++) {
    const start = ray * Math.PI * 2 / rays;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = start + (t - 0.5) * (spiral || 5.8 / rays);
      const peak = Math.pow(1 - Math.abs(t * 2 - 1), 3);
      const r = spiral ? 0.71 + 0.29 * t : 0.86 + peak * (ray % 2 ? 0.06 : 0.14);
      const width = spiral ? 0.068 * Math.sin(t * Math.PI) : 0.035 + peak * 0.09;
      const k = positions.length / 3;
      for (const edge of [r - width, r]) {
        positions.push(Math.cos(a) * edge * radius, Math.sin(a) * edge * radius, 0);
      }
      if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}
