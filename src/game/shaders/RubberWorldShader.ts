import * as THREE from 'three';

export const MAX_RUBBER_IMPULSES = 6;

export interface RubberWorldUniforms {
  uRubberPoints: { value: THREE.Vector3[] };
  uRubberTimes: { value: number[] };
  uRubberRadii: { value: number[] };
  uRubberAmp: { value: number };
  uNikaTintStrength: { value: number };
}

export interface FaceIndentUniforms {
  uIndentPos: { value: THREE.Vector3 };
  uIndentDir: { value: THREE.Vector3 };
  uIndentStrength: { value: number };
  uIndentRadius: { value: number };
}

export function createFaceIndentUniforms(): FaceIndentUniforms {
  return {
    uIndentPos: { value: new THREE.Vector3(0, 2.0, 0) },
    uIndentDir: { value: new THREE.Vector3(0, 0, 1) },
    uIndentStrength: { value: 0 },
    uIndentRadius: { value: 0.62 },
  };
}

/**
 * Injects Luffy Gear 5 `White Star Gun` real-time vertex face-indent deformation into any Three.js material
 * (`.vrm` MToon, `.glb`/`.fbx` Toon/Standard, or procedural `JumpForceMaterial`).
 * When `uIndentStrength == 0.0`, the displacement branch is zero-cost.
 */
export function injectFaceIndentShader(
  material: THREE.Material,
  indentUniforms: FaceIndentUniforms,
  cacheSuffix = 'fi1'
): void {
  const prevOnBeforeCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile.call(material, shader, renderer);
    }
    shader.uniforms.uIndentPos = indentUniforms.uIndentPos;
    shader.uniforms.uIndentDir = indentUniforms.uIndentDir;
    shader.uniforms.uIndentStrength = indentUniforms.uIndentStrength;
    shader.uniforms.uIndentRadius = indentUniforms.uIndentRadius;

    if (!shader.vertexShader.includes('uniform float uIndentStrength;')) {
      shader.vertexShader =
        `
        uniform vec3 uIndentPos;
        uniform vec3 uIndentDir;
        uniform float uIndentStrength;
        uniform float uIndentRadius;
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        if (uIndentStrength > 0.001) {
          vec4 fiWorldPos = modelMatrix * vec4(transformed, 1.0);
          vec3 fiDelta = fiWorldPos.xyz - uIndentPos;
          float fiDist = length(fiDelta);
          float fiMask = exp(-pow(fiDist / max(0.15, uIndentRadius), 2.0));
          float fiAlong = dot(normalize(fiDelta + vec3(0.0001)), uIndentDir);
          // Front vertices cave deeply inward along punch axis; back of skull bulges elastically outward!
          float fiCave = fiMask * uIndentStrength * 0.68;
          float fiBackBulge = max(0.0, fiAlong) * exp(-pow(fiDist / (uIndentRadius * 1.35), 2.0)) * uIndentStrength * 0.42;
          vec3 fiWorldDisp = uIndentDir * (fiCave + fiBackBulge);
          // Convert world-space displacement back to local object space cleanly
          mat3 fiInvRot = transpose(mat3(modelMatrix));
          transformed += fiInvRot * fiWorldDisp;
        }
        `
      );
    }
  };

  const prevKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${prevKey ? prevKey() : material.type}_${cacheSuffix}`;
  material.needsUpdate = true;
}

/**
 * Controller for Luffy Gear 5 Awakened Rubber Environment (`Awakened Paramecia`):
 * Every Gear 5 footstep, slam, or `Rubberized Terrain (S+U)` sends concentric elastic rubber waves
 * across the stone floor, pillars, and crates via GPU `onBeforeCompile` vertex displacement!
 */
export class RubberWorldShaderController {
  public readonly uniforms: RubberWorldUniforms;
  private activeAges: number[] = new Array(MAX_RUBBER_IMPULSES).fill(99);
  private nextSlot = 0;

  constructor() {
    const points: THREE.Vector3[] = [];
    const times: number[] = [];
    const radii: number[] = [];
    for (let i = 0; i < MAX_RUBBER_IMPULSES; i++) {
      points.push(new THREE.Vector3(0, -999, 0));
      times.push(99);
      radii.push(5.5);
    }
    this.uniforms = {
      uRubberPoints: { value: points },
      uRubberTimes: { value: times },
      uRubberRadii: { value: radii },
      uRubberAmp: { value: 0 },
      uNikaTintStrength: { value: 0 },
    };
  }

  public injectMaterial(material: THREE.Material, cacheKeyTag: string): void {
    const prevCompile = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      if (prevCompile) {
        prevCompile.call(material, shader, renderer);
      }
      shader.uniforms.uRubberPoints = this.uniforms.uRubberPoints;
      shader.uniforms.uRubberTimes = this.uniforms.uRubberTimes;
      shader.uniforms.uRubberRadii = this.uniforms.uRubberRadii;
      shader.uniforms.uRubberAmp = this.uniforms.uRubberAmp;
      shader.uniforms.uNikaTintStrength = this.uniforms.uNikaTintStrength;

      if (!shader.vertexShader.includes('uRubberPoints')) {
        shader.vertexShader =
          `
          uniform vec3 uRubberPoints[${MAX_RUBBER_IMPULSES}];
          uniform float uRubberTimes[${MAX_RUBBER_IMPULSES}];
          uniform float uRubberRadii[${MAX_RUBBER_IMPULSES}];
          uniform float uRubberAmp;
          varying float vRubberBounce;
          ` + shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float rwTotalDisp = 0.0;
          if (uRubberAmp > 0.001) {
            vec4 rwWorld = modelMatrix * vec4(transformed, 1.0);
            for (int i = 0; i < ${MAX_RUBBER_IMPULSES}; i++) {
              float t = uRubberTimes[i];
              if (t < 3.2) {
                float dist = distance(rwWorld.xz, uRubberPoints[i].xz);
                float rad = max(1.5, uRubberRadii[i]);
                float spatialFade = exp(-dist / rad);
                float wave = sin(dist * 2.5 - t * 14.0) * exp(-t * 2.5) * spatialFade;
                rwTotalDisp += wave * (0.34 + rad * 0.045);
              }
            }
            rwTotalDisp *= uRubberAmp;
            transformed.y += rwTotalDisp;
          }
          vRubberBounce = clamp(abs(rwTotalDisp) * 1.6, 0.0, 1.0);
          `
        );
      }

      if (!shader.fragmentShader.includes('vRubberBounce')) {
        shader.fragmentShader =
          `
          uniform float uNikaTintStrength;
          varying float vRubberBounce;
          ` + shader.fragmentShader;

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          if (vRubberBounce > 0.01) {
            vec3 nikaPastel = vec3(0.98, 0.95, 1.0);
            // Only the crests shimmer: a floor that turns white all over swallows the fighters.
            diffuseColor.rgb = mix(diffuseColor.rgb, nikaPastel, vRubberBounce * vRubberBounce * (0.12 + uNikaTintStrength * 0.1));
          }
          `
        );
      }
    };

    material.customProgramCacheKey = () => `grandline_rubber_world_${cacheKeyTag}`;
    material.needsUpdate = true;
  }

  public spawnImpulse(worldPos: THREE.Vector3, radius = 6.5, ampBoost = 1.0): void {
    const idx = this.nextSlot % MAX_RUBBER_IMPULSES;
    this.nextSlot++;
    this.uniforms.uRubberPoints.value[idx].copy(worldPos);
    this.uniforms.uRubberTimes.value[idx] = 0;
    this.uniforms.uRubberRadii.value[idx] = radius;
    this.activeAges[idx] = 0;
    this.uniforms.uRubberAmp.value = Math.max(this.uniforms.uRubberAmp.value, ampBoost);
  }

  public update(dt: number, anyGear5Active: boolean): void {
    let anyLiveWave = false;
    for (let i = 0; i < MAX_RUBBER_IMPULSES; i++) {
      if (this.activeAges[i] < 3.4) {
        this.activeAges[i] += dt;
        this.uniforms.uRubberTimes.value[i] = this.activeAges[i];
        anyLiveWave = true;
      }
    }

    const targetAmp = anyGear5Active || anyLiveWave ? 1.0 : 0.0;
    this.uniforms.uRubberAmp.value = THREE.MathUtils.damp(
      this.uniforms.uRubberAmp.value,
      targetAmp,
      6.0,
      dt
    );
    this.uniforms.uNikaTintStrength.value = THREE.MathUtils.damp(
      this.uniforms.uNikaTintStrength.value,
      anyGear5Active ? 1.0 : 0.0,
      4.5,
      dt
    );
  }
}

/**
 * Flowing Volcanic Magma Shell Shader for Kaido's Apex `Flame Dragon Torch` (`Kaen Daiko`).
 * Renders a blazing crimson-orange-gold flowing lava dragon envelope without white washout!
 */
export function createFlowingMagmaShellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.78 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec3 pos = position;
        float surge = sin(pos.z * 2.2 - uTime * 9.5) * 0.08 + cos(pos.y * 4.5 + uTime * 7.0) * 0.05;
        pos += normal * (0.11 + surge);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 flow = vec2(vUv.x * 6.0 - uTime * 2.6, vUv.y * 4.0 + sin(uTime * 1.8) * 0.4);
        float n = vnoise(flow) * 0.65 + vnoise(flow * 2.4 + uTime * 1.9) * 0.35;
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0), 1.65);

        vec3 deepCrust = vec3(0.42, 0.04, 0.02);
        vec3 moltenOrange = vec3(0.96, 0.32, 0.04);
        vec3 solarGold = vec3(1.0, 0.76, 0.14);

        vec3 magmaCol = mix(deepCrust, moltenOrange, smoothstep(0.22, 0.65, n));
        magmaCol = mix(magmaCol, solarGold, smoothstep(0.68, 0.95, n + fresnel * 0.32));

        float alpha = clamp((0.35 + fresnel * 0.65) * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(magmaCol * 1.12, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
