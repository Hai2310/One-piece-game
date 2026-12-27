import type * as THREE from 'three';

/**
 * How far the depth of something `far` metres away must move to be compared as if it stood `metres` nearer
 * (in steps of a 24 bit depth buffer, always negative: towards the lens).
 */
export function depthSteps(near: number, end: number, far: number, metres: number): number {
  const to = Math.max(near * 2, far - metres);
  return -Math.round((1 / to - 1 / far) / (1 / near - 1 / end) * 2 ** 24);
}

/**
 * In a close shot the fighters are drawn before the effects that stand up to some metres in front of them, so
 * flames, bolts and rocks frame a body and never bury it. Only the depth it is compared with moves (a plain GL
 * state): nothing is compiled again, and as both fighters get the same step their own order stays.
 */
export class Foreground {
  private readonly held = new Map<THREE.Material, readonly [boolean, number, number]>();

  public set(camera: THREE.PerspectiveCamera, bodies: readonly THREE.Object3D[], metres: number): void {
    let far = Infinity;
    for (const b of bodies) far = Math.min(far, camera.position.distanceTo(b.position));
    if (!Number.isFinite(far) || far <= camera.near) return this.clear();
    const steps = depthSteps(camera.near, camera.far, far, Math.min(metres, far * 0.6));
    for (const b of bodies) {
      b.traverseVisible((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (Array.isArray(mesh.material)) for (const m of mesh.material) this.push(m, steps);
        else this.push(mesh.material, steps);
      });
    }
  }

  private push(m: THREE.Material, steps: number): void {
    let own = this.held.get(m);
    if (!own) this.held.set(m, own = [m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]);
    m.polygonOffset = true;
    m.polygonOffsetFactor = own[0] ? own[1] : 0;
    m.polygonOffsetUnits = (own[0] ? own[2] : 0) + steps;
  }

  /** Everything back to how it was. */
  public clear(): void {
    if (!this.held.size) return;
    for (const [m, [on, factor, units]] of this.held) {
      m.polygonOffset = on;
      m.polygonOffsetFactor = factor;
      m.polygonOffsetUnits = units;
    }
    this.held.clear();
  }
}
