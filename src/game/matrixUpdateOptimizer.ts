/**
 * CPU savers for Three.js scene-graph matrix updates (profiling the 3v3 map showed
 * ~25% of frame time in updateMatrixWorld / compose for ~7,300 objects, most of them
 * static scenery or hidden).
 *
 * 1. installHiddenSubtreeSkip(): renderer.render() walks the whole graph every frame,
 *    hidden branches included. Hidden children are skipped; when a parent's world
 *    matrix changed meanwhile, the child is flagged so it catches up the moment it
 *    becomes visible again (getWorldPosition & co. still update on demand).
 *
 * 2. StaticTransformFreezer: freezes local matrices of a mostly-static subtree
 *    (matrixAutoUpdate = false) and watches the frozen objects in a rolling window.
 *    Anything that turns out to move (animated props, falling towers) is unfrozen
 *    automatically within a few frames, so behaviour never changes, only cost.
 */
import * as THREE from 'three';

let hiddenSkipInstalled = false;

export function installHiddenSubtreeSkip(): void {
  if (hiddenSkipInstalled) return;
  hiddenSkipInstalled = true;
  const proto = THREE.Object3D.prototype as THREE.Object3D & {
    updateMatrixWorld: (force?: boolean) => void;
  };
  proto.updateMatrixWorld = function updateMatrixWorldSkipHidden(
    this: THREE.Object3D,
    force?: boolean
  ): void {
    if (this.matrixAutoUpdate) this.updateMatrix();
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.matrixWorldAutoUpdate === true) {
        if (this.parent === null) this.matrixWorld.copy(this.matrix);
        else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      }
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const children = this.children;
    for (let i = 0, l = children.length; i < l; i++) {
      const child = children[i];
      if (!child.visible) {
        // Catch up later: the next traversal after it is shown recomputes it and its subtree.
        if (force) child.matrixWorldNeedsUpdate = true;
        continue;
      }
      child.updateMatrixWorld(force);
    }
  };
}

interface FrozenEntry {
  obj: THREE.Object3D;
  px: number;
  py: number;
  pz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  sx: number;
  sy: number;
  sz: number;
}

function snapshot(obj: THREE.Object3D): FrozenEntry {
  const p = obj.position;
  const q = obj.quaternion;
  const s = obj.scale;
  return { obj, px: p.x, py: p.y, pz: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, sx: s.x, sy: s.y, sz: s.z };
}

function moved(e: FrozenEntry): boolean {
  const o = e.obj;
  const p = o.position;
  const q = o.quaternion;
  const s = o.scale;
  return (
    p.x !== e.px || p.y !== e.py || p.z !== e.pz ||
    q.x !== e.qx || q.y !== e.qy || q.z !== e.qz || q.w !== e.qw ||
    s.x !== e.sx || s.y !== e.sy || s.z !== e.sz
  );
}

const DROPPED = new THREE.Object3D();

export class StaticTransformFreezer {
  private entries: FrozenEntry[] = [];
  private cursor = 0;
  private fullChecksLeft = 0;

  constructor(private readonly checksPerFrame = 400) {}

  /** Freeze every descendant of `root` (root included) that currently auto-updates. */
  freeze(root: THREE.Object3D, skip?: (o: THREE.Object3D) => boolean): number {
    let n = 0;
    root.traverse((o) => {
      if (!o.matrixAutoUpdate) return;
      if ((o as THREE.Bone).isBone || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
      if (skip?.(o)) return;
      o.updateMatrix();
      o.matrixAutoUpdate = false;
      o.matrixWorldNeedsUpdate = true;
      this.entries.push(snapshot(o));
      n++;
    });
    // Per-frame animations reveal themselves on the first frames: check everything for a while.
    this.fullChecksLeft = 6;
    return n;
  }

  /** Call once per frame before rendering. */
  tick(): void {
    const list = this.entries;
    if (list.length === 0) return;
    if (this.fullChecksLeft > 0) {
      this.fullChecksLeft--;
      this.sweep(0, list.length);
      return;
    }
    const count = Math.min(this.checksPerFrame, list.length);
    let start = this.cursor % list.length;
    const end = start + count;
    if (end <= list.length) {
      this.sweep(start, end);
    } else {
      this.sweep(start, list.length);
      start = 0;
      this.sweep(0, end - list.length);
    }
    this.cursor = list.length ? end % list.length : 0;
  }

  private sweep(from: number, to: number): void {
    const list = this.entries;
    let drop = false;
    for (let i = from; i < to && i < list.length; i++) {
      const e = list[i];
      if (!e.obj.parent || moved(e)) {
        e.obj.matrixAutoUpdate = true;
        e.obj.matrixWorldNeedsUpdate = true;
        e.obj = DROPPED;
        drop = true;
      }
    }
    if (drop) this.entries = list.filter((e) => e.obj !== DROPPED);
  }

  /** Restore auto updates everywhere (e.g. when the map is torn down). */
  clear(): void {
    for (const e of this.entries) e.obj.matrixAutoUpdate = true;
    this.entries = [];
    this.cursor = 0;
  }

  get size(): number {
    return this.entries.length;
  }
}
