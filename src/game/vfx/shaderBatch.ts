import * as THREE from 'three';

type Uniforms = Record<string, THREE.IUniform>;

/** One uniform that differs between meshes: where it sits among the instance's packed vec4s. */
interface Field {
  name: string;
  offset: number;
  size: number;
}

/** Marks an effect shader whose meshes may be drawn together in one instanced call. */
export interface ShaderBatchInfo {
  id: string;
  fields: Field[];
  /** vec4s per instance. */
  vectors: number;
  /** How strongly the mesh glows right now, 0 to 1. */
  light?: (uniforms: Uniforms) => number;
}

const known = new Map<string, ShaderBatchInfo>();

function sizeOf(value: unknown): number {
  if (typeof value === 'number') return 1;
  if ((value as THREE.Color).isColor || (value as THREE.Vector3).isVector3) return 3;
  if ((value as THREE.Vector4).isVector4) return 4;
  if ((value as THREE.Vector2).isVector2) return 2;
  throw new Error('Only numbers, colours and vectors can differ inside a shader batch');
}

/**
 * Lets the 5v5 draw all meshes with this shader together. `own` names the uniforms each mesh sets for
 * itself; every other uniform must be the same object in all materials with this `id`.
 */
export function batchable<T extends THREE.ShaderMaterial>(mat: T, id: string, own: string[], light?: ShaderBatchInfo['light']): T {
  let info = known.get(id);
  if (!info) {
    const fields: Field[] = [];
    const used: number[] = [];
    for (const { name, size } of own.map((n) => ({ name: n, size: sizeOf(mat.uniforms[n].value) })).sort((a, b) => b.size - a.size)) {
      let slot = used.findIndex((taken) => taken + size <= 4);
      if (slot < 0) slot = used.push(0) - 1;
      fields.push({ name, offset: slot * 4 + used[slot], size });
      used[slot] += size;
    }
    info = { id, fields, vectors: used.length, light };
    known.set(id, info);
  }
  mat.userData.shaderBatch = info;
  return mat;
}

/** Copies one mesh's own uniforms into the instance buffer. */
export function writeFields(info: ShaderBatchInfo, uniforms: Uniforms, data: Float32Array, at: number): void {
  for (const { name, offset } of info.fields) {
    const value = uniforms[name].value;
    if (typeof value === 'number') data[at + offset] = value;
    else value.toArray(data, at + offset);
  }
}

/** The same shader, reading matrix and own uniforms from instance attributes. */
export function instancedShader(src: THREE.ShaderMaterial, info: ShaderBatchInfo): THREE.ShaderMaterial {
  const vectors = Array.from({ length: info.vectors }, (_, i) => i);
  const own = new RegExp(`uniform\\s+\\w+\\s+(?:${info.fields.map((f) => f.name).join('|')})\\s*;`, 'g');
  const names = (prefix: string): string =>
    info.fields.map((f) => `#define ${f.name} ${prefix}${f.offset >> 2}.${'xyzw'.slice(f.offset % 4, (f.offset % 4) + f.size)}`).join('\n');
  const uniforms: Uniforms = {};
  for (const [name, uniform] of Object.entries(src.uniforms)) {
    if (!info.fields.some((f) => f.name === name)) uniforms[name] = uniform;
  }
  const mat = new THREE.ShaderMaterial({
    name: `${info.id}_batch`,
    uniforms,
    defines: src.defines,
    vertexShader: `
      attribute vec4 iR0; attribute vec4 iR1; attribute vec4 iR2;
      ${vectors.map((i) => `attribute vec4 iU${i}; varying vec4 vU${i};`).join('\n')}
      mat4 instanceView() {
        return modelViewMatrix * mat4(
          iR0.x, iR1.x, iR2.x, 0.0, iR0.y, iR1.y, iR2.y, 0.0, iR0.z, iR1.z, iR2.z, 0.0, iR0.w, iR1.w, iR2.w, 1.0);
      }
      #define modelViewMatrix instanceView()
      #define normalMatrix transpose(inverse(mat3(instanceView())))
      ${names('iU')}
      ${src.vertexShader.replace(own, '').replace(/void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/, `$& ${vectors.map((i) => `vU${i} = iU${i};`).join(' ')}`)}`,
    fragmentShader: `
      ${vectors.map((i) => `varying vec4 vU${i};`).join('\n')}
      ${names('vU')}
      ${src.fragmentShader.replace(own, '')}`,
    transparent: src.transparent,
    depthTest: src.depthTest,
    depthWrite: src.depthWrite,
    side: src.side,
    toneMapped: src.toneMapped,
    premultipliedAlpha: src.premultipliedAlpha,
    blending: src.blending,
    blendEquation: src.blendEquation,
    blendSrc: src.blendSrc,
    blendDst: src.blendDst,
  });
  mat.blendSrcAlpha = src.blendSrcAlpha;
  mat.blendDstAlpha = src.blendDstAlpha;
  mat.blendEquationAlpha = src.blendEquationAlpha;
  mat.forceSinglePass = true;
  return mat;
}
