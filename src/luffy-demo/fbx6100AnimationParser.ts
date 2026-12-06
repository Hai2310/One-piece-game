import * as THREE from 'three';

const FBX_TICKS_PER_SECOND = 46186158000;
const EULER_ORDERS: THREE.EulerOrder[] = ['XYZ', 'XZY', 'YZX', 'YXZ', 'ZXY', 'ZYX'];

type PropValue = string | number | bigint | Uint8Array;

interface FbxNodeHeader {
  name: string;
  endOffset: number;
  numProps: number;
  propsOffset: number;
  childrenStart: number;
}

interface ModelTransformMeta {
  preRotation?: [number, number, number];
  postRotation?: [number, number, number];
  eulerOrder: THREE.EulerOrder;
  lclTranslation: [number, number, number];
  lclRotation: [number, number, number];
  lclScaling: [number, number, number];
}

interface AxisKeys {
  defaultVal: number;
  times: number[];
  values: number[];
}

function readNodeHeader(view: DataView, bytes: Uint8Array, offset: number): FbxNodeHeader | null {
  const endOffset = view.getUint32(offset, true);
  const numProps = view.getUint32(offset + 4, true);
  const propListLen = view.getUint32(offset + 8, true);
  const nameLen = bytes[offset + 12];
  if (endOffset === 0) {
    return null;
  }
  const nameStart = offset + 13;
  const name = decodeLatin1(bytes, nameStart, nameStart + nameLen);
  const propsOffset = nameStart + nameLen;
  const childrenStart = propsOffset + propListLen;
  return { name, endOffset, numProps, propsOffset, childrenStart };
}

function decodeLatin1(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function readProperties(
  view: DataView,
  bytes: Uint8Array,
  propsOffset: number,
  numProps: number,
): PropValue[] {
  const result: PropValue[] = [];
  let off = propsOffset;

  for (let i = 0; i < numProps; i++) {
    const type = String.fromCharCode(bytes[off]);
    off += 1;
    switch (type) {
      case 'S': {
        const len = view.getUint32(off, true);
        off += 4;
        result.push(decodeLatin1(bytes, off, off + len));
        off += len;
        break;
      }
      case 'R': {
        const len = view.getUint32(off, true);
        off += 4;
        result.push(bytes.subarray(off, off + len));
        off += len;
        break;
      }
      case 'I':
        result.push(view.getInt32(off, true));
        off += 4;
        break;
      case 'L':
        result.push(view.getBigInt64(off, true));
        off += 8;
        break;
      case 'F':
        result.push(view.getFloat32(off, true));
        off += 4;
        break;
      case 'D':
        result.push(view.getFloat64(off, true));
        off += 8;
        break;
      case 'C':
        result.push(bytes[off]);
        off += 1;
        break;
      case 'Y':
        result.push(view.getInt16(off, true));
        off += 2;
        break;
      default:
        // Array types ('f', 'd', 'l', 'i', 'b', 'c') are not needed inside Model/Takes
        return result;
    }
  }
  return result;
}

function iterateChildren(
  view: DataView,
  bytes: Uint8Array,
  startOffset: number,
  endOffset: number,
  visitor: (node: FbxNodeHeader) => void,
): void {
  let off = startOffset;
  while (off + 13 <= endOffset) {
    const node = readNodeHeader(view, bytes, off);
    if (!node) break;
    visitor(node);
    off = node.endOffset;
  }
}

function sanitizeFbxModelName(rawProp: PropValue | undefined): string {
  if (typeof rawProp !== 'string') return '';
  const base = rawProp.split('\x00')[0];
  return THREE.PropertyBinding.sanitizeNodeName(base);
}

function parseModelMeta(
  view: DataView,
  bytes: Uint8Array,
  modelNode: FbxNodeHeader,
): ModelTransformMeta {
  const meta: ModelTransformMeta = {
    eulerOrder: 'XYZ',
    lclTranslation: [0, 0, 0],
    lclRotation: [0, 0, 0],
    lclScaling: [1, 1, 1],
  };

  const handlePropertyNode = (propNode: FbxNodeHeader): void => {
    if (propNode.name !== 'Property') return;
    const props = readProperties(view, bytes, propNode.propsOffset, propNode.numProps);
    const key = typeof props[0] === 'string' ? props[0] : '';
    if (key === 'RotationOrder' && typeof props[3] === 'number') {
      meta.eulerOrder = EULER_ORDERS[props[3]] ?? 'XYZ';
    } else if (key === 'PreRotation' && props.length >= 6) {
      meta.preRotation = [Number(props[3]), Number(props[4]), Number(props[5])];
    } else if (key === 'PostRotation' && props.length >= 6) {
      meta.postRotation = [Number(props[3]), Number(props[4]), Number(props[5])];
    } else if (key === 'Lcl Translation' && props.length >= 6) {
      meta.lclTranslation = [Number(props[3]), Number(props[4]), Number(props[5])];
    } else if (key === 'Lcl Rotation' && props.length >= 6) {
      meta.lclRotation = [Number(props[3]), Number(props[4]), Number(props[5])];
    } else if (key === 'Lcl Scaling' && props.length >= 6) {
      meta.lclScaling = [Number(props[3]), Number(props[4]), Number(props[5])];
    }
  };

  iterateChildren(view, bytes, modelNode.childrenStart, modelNode.endOffset, (child) => {
    if (child.name === 'Property') {
      handlePropertyNode(child);
    } else if (child.name === 'Properties60' || child.name === 'Properties70') {
      iterateChildren(view, bytes, child.childrenStart, child.endOffset, handlePropertyNode);
    }
  });

  return meta;
}

function parseAxisChannel(
  view: DataView,
  bytes: Uint8Array,
  axisNode: FbxNodeHeader,
  fallbackDefault: number,
): AxisKeys {
  let defaultVal = fallbackDefault;
  const times: number[] = [];
  const values: number[] = [];

  iterateChildren(view, bytes, axisNode.childrenStart, axisNode.endOffset, (child) => {
    if (child.name === 'Default') {
      const props = readProperties(view, bytes, child.propsOffset, child.numProps);
      if (props.length > 0 && typeof props[0] === 'number') {
        defaultVal = props[0];
      }
    } else if (child.name === 'Key') {
      const props = readProperties(view, bytes, child.propsOffset, child.numProps);
      let idx = 0;
      while (idx < props.length) {
        const tick = props[idx];
        const val = props[idx + 1];
        if (typeof tick === 'bigint' && typeof val === 'number') {
          times.push(Number(tick) / FBX_TICKS_PER_SECOND);
          values.push(val);
          idx += 2;
          // Skip trailing interpolation flag bytes ('C') until the next BigInt timestamp
          while (idx < props.length && typeof props[idx] !== 'bigint') {
            idx += 1;
          }
        } else {
          idx += 1;
        }
      }
    }
  });

  return { defaultVal, times, values };
}

function mergeSortedTimes(axes: AxisKeys[]): number[] {
  const all: number[] = [];
  for (const ax of axes) {
    for (const t of ax.times) {
      all.push(t);
    }
  }
  if (all.length === 0) return [];
  all.sort((a, b) => a - b);

  const unique: number[] = [all[0]];
  for (let i = 1; i < all.length; i++) {
    if (Math.abs(all[i] - unique[unique.length - 1]) > 1e-6) {
      unique.push(all[i]);
    }
  }
  return unique;
}

function sampleAxisAt(axis: AxisKeys, time: number): number {
  const { times, values, defaultVal } = axis;
  const n = times.length;
  if (n === 0) return defaultVal;
  if (n === 1 || time <= times[0]) return values[0];
  if (time >= times[n - 1]) return values[n - 1];

  // Binary search for bracketing segment
  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= time) lo = mid;
    else hi = mid;
  }
  const dt = times[hi] - times[lo];
  if (dt <= 1e-9) return values[lo];
  const alpha = (time - times[lo]) / dt;
  return values[lo] + (values[hi] - values[lo]) * alpha;
}

/**
 * Parses an uncompressed binary FBX 6100 file's `Takes` section into a Three.js `AnimationClip`.
 * Matches `THREE.FBXLoader`'s node name sanitization, tick scaling, and Pre/PostRotation math.
 */
export function parseFbx6100Animation(buffer: ArrayBuffer, clipName: string): THREE.AnimationClip {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  const magic = decodeLatin1(bytes, 0, 18);
  if (magic !== 'Kaydara FBX Binary') {
    throw new Error(`Invalid FBX binary header in "${clipName}".`);
  }

  const version = view.getUint32(23, true);
  if (version >= 7000) {
    throw new Error(`Expected FBX < 7000 for "${clipName}", received ${version}.`);
  }

  const modelMetaByBone = new Map<string, ModelTransformMeta>();
  const tracks: THREE.KeyframeTrack[] = [];

  // Root-level nodes start at byte offset 27
  let takesNode: FbxNodeHeader | null = null;
  let objectsNode: FbxNodeHeader | null = null;

  iterateChildren(view, bytes, 27, bytes.length - 160, (topNode) => {
    if (topNode.name === 'Objects') objectsNode = topNode;
    else if (topNode.name === 'Takes') takesNode = topNode;
  });

  if (objectsNode) {
    const obj = objectsNode as FbxNodeHeader;
    iterateChildren(view, bytes, obj.childrenStart, obj.endOffset, (child) => {
      if (child.name !== 'Model') return;
      const props = readProperties(view, bytes, child.propsOffset, Math.min(child.numProps, 2));
      const boneName = sanitizeFbxModelName(props[0]);
      if (!boneName) return;
      modelMetaByBone.set(boneName, parseModelMeta(view, bytes, child));
    });
  }

  if (!takesNode) {
    throw new Error(`No Takes section found in FBX 6100 file "${clipName}".`);
  }

  // Pick the first Take node inside Takes
  let firstTake: FbxNodeHeader | null = null;
  const takes = takesNode as FbxNodeHeader;
  iterateChildren(view, bytes, takes.childrenStart, takes.endOffset, (child) => {
    if (child.name === 'Take' && !firstTake) {
      firstTake = child;
    }
  });

  if (!firstTake) {
    throw new Error(`No Take entry found in FBX 6100 file "${clipName}".`);
  }

  const take = firstTake as FbxNodeHeader;
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const prevQuat = new THREE.Quaternion();

  iterateChildren(view, bytes, take.childrenStart, take.endOffset, (takeChild) => {
    if (takeChild.name !== 'Model') return;
    const props = readProperties(view, bytes, takeChild.propsOffset, Math.min(takeChild.numProps, 1));
    const boneName = sanitizeFbxModelName(props[0]);
    if (!boneName) return;

    const meta = modelMetaByBone.get(boneName);

    // Locate Channel('Transform')
    let transformChannel: FbxNodeHeader | null = null;
    iterateChildren(view, bytes, takeChild.childrenStart, takeChild.endOffset, (ch) => {
      if (ch.name === 'Channel') {
        const chProps = readProperties(view, bytes, ch.propsOffset, Math.min(ch.numProps, 1));
        if (chProps[0] === 'Transform') {
          transformChannel = ch;
        }
      }
    });

    if (!transformChannel) return;

    const tc = transformChannel as FbxNodeHeader;
    const trsChannels: Record<'T' | 'R' | 'S', FbxNodeHeader | null> = {
      T: null,
      R: null,
      S: null,
    };

    iterateChildren(view, bytes, tc.childrenStart, tc.endOffset, (sub) => {
      if (sub.name !== 'Channel') return;
      const subProps = readProperties(view, bytes, sub.propsOffset, Math.min(sub.numProps, 1));
      const kind = subProps[0];
      if (kind === 'T' || kind === 'R' || kind === 'S') {
        trsChannels[kind] = sub;
      }
    });

    const parseXYZ = (
      chNode: FbxNodeHeader,
      defaults: [number, number, number],
    ): [AxisKeys, AxisKeys, AxisKeys] => {
      let axX: AxisKeys = { defaultVal: defaults[0], times: [], values: [] };
      let axY: AxisKeys = { defaultVal: defaults[1], times: [], values: [] };
      let axZ: AxisKeys = { defaultVal: defaults[2], times: [], values: [] };

      iterateChildren(view, bytes, chNode.childrenStart, chNode.endOffset, (axisNode) => {
        if (axisNode.name !== 'Channel') return;
        const axisProps = readProperties(view, bytes, axisNode.propsOffset, Math.min(axisNode.numProps, 1));
        const label = axisProps[0];
        if (label === 'X') axX = parseAxisChannel(view, bytes, axisNode, defaults[0]);
        else if (label === 'Y') axY = parseAxisChannel(view, bytes, axisNode, defaults[1]);
        else if (label === 'Z') axZ = parseAxisChannel(view, bytes, axisNode, defaults[2]);
      });

      return [axX, axY, axZ];
    };

    // Position track
    if (trsChannels.T) {
      const [axX, axY, axZ] = parseXYZ(trsChannels.T, meta?.lclTranslation ?? [0, 0, 0]);
      const times = mergeSortedTimes([axX, axY, axZ]);
      if (times.length > 0) {
        const values = new Float32Array(times.length * 3);
        for (let i = 0; i < times.length; i++) {
          const t = times[i];
          values[i * 3] = sampleAxisAt(axX, t);
          values[i * 3 + 1] = sampleAxisAt(axY, t);
          values[i * 3 + 2] = sampleAxisAt(axZ, t);
        }
        tracks.push(new THREE.VectorKeyframeTrack(`${boneName}.position`, times, values));
      }
    }

    // Quaternion rotation track (including FBX PreRotation / PostRotation)
    if (trsChannels.R) {
      const [axX, axY, axZ] = parseXYZ(trsChannels.R, meta?.lclRotation ?? [0, 0, 0]);
      const times = mergeSortedTimes([axX, axY, axZ]);
      if (times.length > 0) {
        let preQuat: THREE.Quaternion | null = null;
        if (meta?.preRotation && meta.preRotation.some((v) => Math.abs(v) > 1e-7)) {
          preQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(
              THREE.MathUtils.degToRad(meta.preRotation[0]),
              THREE.MathUtils.degToRad(meta.preRotation[1]),
              THREE.MathUtils.degToRad(meta.preRotation[2]),
              'XYZ',
            ),
          );
        }

        let postQuat: THREE.Quaternion | null = null;
        if (meta?.postRotation && meta.postRotation.some((v) => Math.abs(v) > 1e-7)) {
          postQuat = new THREE.Quaternion()
            .setFromEuler(
              new THREE.Euler(
                THREE.MathUtils.degToRad(meta.postRotation[0]),
                THREE.MathUtils.degToRad(meta.postRotation[1]),
                THREE.MathUtils.degToRad(meta.postRotation[2]),
                'XYZ',
              ),
            )
            .invert();
        }

        const eulerOrder = meta?.eulerOrder ?? 'XYZ';
        const values = new Float32Array(times.length * 4);

        for (let i = 0; i < times.length; i++) {
          const t = times[i];
          euler.set(
            THREE.MathUtils.degToRad(sampleAxisAt(axX, t)),
            THREE.MathUtils.degToRad(sampleAxisAt(axY, t)),
            THREE.MathUtils.degToRad(sampleAxisAt(axZ, t)),
            eulerOrder,
          );
          quat.setFromEuler(euler);
          if (preQuat) quat.premultiply(preQuat);
          if (postQuat) quat.multiply(postQuat);

          if (i > 0) {
            prevQuat.set(
              values[(i - 1) * 4],
              values[(i - 1) * 4 + 1],
              values[(i - 1) * 4 + 2],
              values[(i - 1) * 4 + 3],
            );
            if (prevQuat.dot(quat) < 0) {
              quat.set(-quat.x, -quat.y, -quat.z, -quat.w);
            }
          }

          values[i * 4] = quat.x;
          values[i * 4 + 1] = quat.y;
          values[i * 4 + 2] = quat.z;
          values[i * 4 + 3] = quat.w;
        }

        tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values));
      }
    }

    // Scale track
    if (trsChannels.S) {
      const [axX, axY, axZ] = parseXYZ(trsChannels.S, meta?.lclScaling ?? [1, 1, 1]);
      const times = mergeSortedTimes([axX, axY, axZ]);
      if (times.length > 0) {
        const values = new Float32Array(times.length * 3);
        for (let i = 0; i < times.length; i++) {
          const t = times[i];
          values[i * 3] = sampleAxisAt(axX, t);
          values[i * 3 + 1] = sampleAxisAt(axY, t);
          values[i * 3 + 2] = sampleAxisAt(axZ, t);
        }
        tracks.push(new THREE.VectorKeyframeTrack(`${boneName}.scale`, times, values));
      }
    }
  });

  if (tracks.length === 0) {
    throw new Error(`No animation tracks parsed from FBX 6100 file "${clipName}".`);
  }

  return new THREE.AnimationClip(clipName, -1, tracks);
}
