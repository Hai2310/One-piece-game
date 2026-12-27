import * as THREE from 'three';

export type Gear5ExpressionPreset = 'auto' | 'laugh' | 'roar' | 'serious';

export interface Gear5ExpressionMeta {
  id: Gear5ExpressionPreset;
  label: string;
}

export const GEAR5_EXPRESSIONS: Gear5ExpressionMeta[] = [
  { id: 'auto', label: 'Tự động' },
  { id: 'laugh', label: 'Cười Nika' },
  { id: 'roar', label: 'Gầm Haki' },
  { id: 'serious', label: 'Nghiêm túc' },
];

export interface FaceTargetState {
  jaw: number;       // -0.6 (clenched) .. 0 (rest grin) .. +1.15 (wide laugh / roar)
  smile: number;     // -0.5 (snarl) .. +1.0 (wide Gear 5 grin)
  browFrown: number; // 0 .. 1 (fierce V-brows)
  browRaise: number; // 0 .. 1 (joyful raised brows)
  squint: number;    // 0 .. 1 (intense focused squint / happy laugh squint)
}

export interface FaceShaderUniforms {
  uFaceBlink: { value: number };
  uFaceSquint: { value: number };
  uFaceJaw: { value: number };
  uFaceSmile: { value: number };
  uFaceBrowFrown: { value: number };
  uFaceBrowRaise: { value: number };
}

const FACE_SHADER_COMMON = /* glsl */ `
  uniform float uFaceBlink;
  uniform float uFaceSquint;
  uniform float uFaceJaw;
  uniform float uFaceSmile;
  uniform float uFaceBrowFrown;
  uniform float uFaceBrowRaise;
`;

// Runs in bind-pose local coordinates BEFORE #include <skinning_vertex>,
// so every facial expression automatically rides with the Head bone during combat!
const FACE_SHADER_VERTEX = /* glsl */ `
  {
    float fx = position.x;
    float fy = position.y;
    float fz = position.z;

    // Only touch front face region (X > 0.125, Y in [0.735, 0.865], |Z| < 0.068)
    float faceFront = smoothstep(0.128, 0.146, fx) * smoothstep(0.068, 0.048, abs(fz));

    if (faceFront > 0.001 && fy > 0.732 && fy < 0.868) {
      // 1. Eye Blinking & Squint (Left eye z=-0.025, Right eye z=+0.024, y=0.821)
      float eyeZ = max(
        exp(-pow((fz - 0.024) / 0.015, 2.0)),
        exp(-pow((fz + 0.025) / 0.015, 2.0))
      );
      float upperLid = smoothstep(0.816, 0.824, fy) * smoothstep(0.840, 0.828, fy) * eyeZ * faceFront;
      float lowerLid = smoothstep(0.803, 0.812, fy) * smoothstep(0.822, 0.815, fy) * eyeZ * faceFront;

      transformed.y -= upperLid * (uFaceBlink * 0.0155 + uFaceSquint * 0.006);
      transformed.x += upperLid * (uFaceBlink * 0.0022);
      transformed.y += lowerLid * (uFaceBlink * 0.0055 + uFaceSquint * 0.0055);

      // 2. Eyebrows (y in 0.832..0.856)
      float browBand = smoothstep(0.830, 0.837, fy) * smoothstep(0.858, 0.846, fy)
        * smoothstep(0.048, 0.036, abs(fz)) * faceFront;
      float innerBrow = smoothstep(0.030, 0.008, abs(fz));
      float outerBrow = smoothstep(0.018, 0.038, abs(fz));

      transformed.y += browBand * (
        uFaceBrowRaise * 0.009
        - uFaceBrowFrown * 0.0105 * innerBrow
        + uFaceBrowFrown * 0.0042 * outerBrow
      );
      transformed.x += browBand * uFaceBrowFrown * 0.003 * innerBrow;

      // 3. Lower Jaw & Chin Rotation around hinge (x=0.118, y=0.790)
      float jawMask = smoothstep(0.788, 0.773, fy) * smoothstep(0.735, 0.750, fy)
        * smoothstep(0.048, 0.028, abs(fz)) * smoothstep(0.124, 0.140, fx);
      if (jawMask > 0.001) {
        float jawAng = -uFaceJaw * 0.28 * jawMask;
        float cj = cos(jawAng);
        float sj = sin(jawAng);
        vec2 pivot = vec2(0.118, 0.790);
        vec2 rel = transformed.xy - pivot;
        transformed.xy = vec2(rel.x * cj - rel.y * sj, rel.x * sj + rel.y * cj) + pivot;
        transformed.y -= max(0.0, uFaceJaw) * 0.0045 * jawMask;
      }

      // Slight upper-lip flare on wide roar / laugh
      float upperLip = smoothstep(0.782, 0.788, fy) * smoothstep(0.800, 0.792, fy)
        * smoothstep(0.038, 0.018, abs(fz)) * faceFront;
      transformed.y += upperLip * max(0.0, uFaceJaw) * 0.0035;
      transformed.x += upperLip * max(0.0, uFaceJaw) * 0.0025;

      // 4. Mouth Corners & Cheek Lift (Smile / Snarl)
      float cornerMask = smoothstep(0.770, 0.784, fy) * smoothstep(0.815, 0.798, fy)
        * smoothstep(0.015, 0.030, abs(fz)) * smoothstep(0.056, 0.040, abs(fz)) * faceFront;
      float sideSign = fz >= 0.0 ? 1.0 : -1.0;
      transformed.y += cornerMask * uFaceSmile * 0.0072;
      transformed.z += cornerMask * uFaceSmile * 0.0055 * sideSign;
      transformed.x += cornerMask * max(0.0, uFaceSmile) * 0.003;
    }
  }
`;

export function createFaceShaderUniforms(): FaceShaderUniforms {
  return {
    uFaceBlink: { value: 0 },
    uFaceSquint: { value: 0 },
    uFaceJaw: { value: 0 },
    uFaceSmile: { value: 0.2 },
    uFaceBrowFrown: { value: 0 },
    uFaceBrowRaise: { value: 0.2 },
  };
}

export function applyGear5FaceRig(
  material: THREE.Material,
  uniforms: FaceShaderUniforms,
): void {
  const prevCacheKey = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () =>
    `${prevCacheKey ? prevCacheKey() : ''}_gear5_face_rig_v1`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceBlink = uniforms.uFaceBlink;
    shader.uniforms.uFaceSquint = uniforms.uFaceSquint;
    shader.uniforms.uFaceJaw = uniforms.uFaceJaw;
    shader.uniforms.uFaceSmile = uniforms.uFaceSmile;
    shader.uniforms.uFaceBrowFrown = uniforms.uFaceBrowFrown;
    shader.uniforms.uFaceBrowRaise = uniforms.uFaceBrowRaise;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>\n${FACE_SHADER_COMMON}`,
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${FACE_SHADER_VERTEX}`,
    );
  };
  material.needsUpdate = true;
}

/**
 * Smoothly animates organic eye blinks + facial expression channels each frame.
 */
export class Gear5FaceController {
  public readonly uniforms: FaceShaderUniforms = createFaceShaderUniforms();
  private preset: Gear5ExpressionPreset = 'auto';
  private elapsed = 0;
  private nextBlinkAt = 1.6;
  private blinkTimer = -1;
  private doubleBlinkPending = false;

  public setPreset(preset: Gear5ExpressionPreset): void {
    this.preset = preset;
  }

  public update(dt: number, combatTarget: FaceTargetState): void {
    this.elapsed += dt;

    // Organic natural eye-blinking cycle (every 2.2s - 4.2s, with occasional double-blink)
    let blinkVal = 0;
    if (this.blinkTimer >= 0) {
      this.blinkTimer += dt;
      const blinkDur = 0.16;
      if (this.blinkTimer >= blinkDur) {
        this.blinkTimer = -1;
        if (this.doubleBlinkPending) {
          this.doubleBlinkPending = false;
          this.nextBlinkAt = this.elapsed + 0.12;
        } else {
          this.nextBlinkAt = this.elapsed + 2.2 + Math.random() * 2.1;
        }
      } else {
        const p = this.blinkTimer / blinkDur;
        // Fast close, smooth open
        blinkVal = p < 0.42 ? p / 0.42 : 1 - (p - 0.42) / 0.58;
        blinkVal = blinkVal * blinkVal * (3 - 2 * blinkVal);
      }
    } else if (this.elapsed >= this.nextBlinkAt) {
      this.blinkTimer = 0;
      this.doubleBlinkPending = Math.random() < 0.25;
    }

    const goal = this.resolveTarget(combatTarget);
    const alpha = 1 - Math.exp(-14 * dt);

    this.uniforms.uFaceBlink.value = blinkVal;
    this.uniforms.uFaceJaw.value = THREE.MathUtils.lerp(this.uniforms.uFaceJaw.value, goal.jaw, alpha);
    this.uniforms.uFaceSmile.value = THREE.MathUtils.lerp(this.uniforms.uFaceSmile.value, goal.smile, alpha);
    this.uniforms.uFaceBrowFrown.value = THREE.MathUtils.lerp(
      this.uniforms.uFaceBrowFrown.value,
      goal.browFrown,
      alpha,
    );
    this.uniforms.uFaceBrowRaise.value = THREE.MathUtils.lerp(
      this.uniforms.uFaceBrowRaise.value,
      goal.browRaise,
      alpha,
    );
    this.uniforms.uFaceSquint.value = THREE.MathUtils.lerp(
      this.uniforms.uFaceSquint.value,
      goal.squint,
      alpha,
    );
  }

  private resolveTarget(combat: FaceTargetState): FaceTargetState {
    const t = this.elapsed;
    if (this.preset === 'laugh') {
      // Rhythmic Gear 5 "SHISHISHI / AHAHAHA!" laugh bounce
      const laugh = Math.sin(t * 9.5) * 0.5 + 0.5;
      const slow = Math.sin(t * 2.6) * 0.5 + 0.5;
      return {
        jaw: 0.22 + laugh * 0.68,
        smile: 0.78 + slow * 0.22,
        browFrown: 0,
        browRaise: 0.65 + laugh * 0.35,
        squint: 0.28 + laugh * 0.32,
      };
    }

    if (this.preset === 'roar') {
      const surge = Math.sin(t * 5.2) * 0.5 + 0.5;
      return {
        jaw: 0.78 + surge * 0.35,
        smile: -0.35,
        browFrown: 0.92 + surge * 0.08,
        browRaise: 0,
        squint: 0.35 + surge * 0.15,
      };
    }

    if (this.preset === 'serious') {
      const breath = Math.sin(t * 2.8) * 0.5 + 0.5;
      return {
        jaw: -0.52 + breath * 0.08,
        smile: 0.12,
        browFrown: 0.72,
        browRaise: 0,
        squint: 0.42,
      };
    }

    return combat;
  }
}
