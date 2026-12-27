import type * as THREE from 'three';

interface Program {
  usedTimes: number;
  kept?: boolean;
}

/** Far above what the game uses; a guard against shaders that would differ every time. */
const MAX_KEPT = 420;

/**
 * three.js destroys a shader together with the last material that uses it. Many skills make their
 * materials on the spot and drop them a moment later, so the same shader was compiled again on every
 * cast, and each compile freezes the picture. Counting one extra user keeps every shader once built.
 */
export function keepPrograms(renderer: THREE.WebGLRenderer): void {
  const programs = renderer.info.programs as unknown as Program[] | null;
  if (!programs) return;
  // New ones are always at the end.
  for (let i = Math.min(programs.length, MAX_KEPT) - 1; i >= 0 && !programs[i].kept; i--) {
    programs[i].kept = true;
    programs[i].usedTimes++;
  }
}
