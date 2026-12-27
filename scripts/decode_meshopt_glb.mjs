#!/usr/bin/env node
/**
 * Lossless EXT_meshopt_compression GLB decoder using local `meshoptimizer` package
 * so Blender 4.2 LTS (and any glTF tool without meshopt) can import Tripo rigged GLBs cleanly.
 * Usage: node scripts/decode_meshopt_glb.mjs <in_meshopt.glb> <out_decoded.glb>
 */

import fs from 'node:fs';
import { MeshoptDecoder } from '../node_modules/meshoptimizer/meshopt_decoder.mjs';

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) {
  console.error('Usage: node scripts/decode_meshopt_glb.mjs <in.glb> <out.glb>');
  process.exit(1);
}

await MeshoptDecoder.ready;

const raw = fs.readFileSync(inPath);
const magic = raw.readUInt32LE(0);
if (magic !== 0x46546c67) throw new Error('Not a valid GLB file');

let off = 12;
let jsonChunk = null;
let binChunk = Buffer.alloc(0);
while (off < raw.length) {
  const cLen = raw.readUInt32LE(off);
  const cType = raw.readUInt32LE(off + 4);
  const slice = raw.subarray(off + 8, off + 8 + cLen);
  if (cType === 0x4e4f534a) jsonChunk = JSON.parse(slice.toString('utf8'));
  else if (cType === 0x004e4942) binChunk = slice;
  off += 8 + cLen;
}

if (!jsonChunk) throw new Error('Missing JSON chunk');
const bvs = jsonChunk.bufferViews || [];
const hasMeshopt = bvs.some((bv) => bv?.extensions?.EXT_meshopt_compression);
if (!hasMeshopt) {
  fs.copyFileSync(inPath, outPath);
  console.log('No EXT_meshopt_compression present; copied as-is ->', outPath);
  process.exit(0);
}

const outChunks = [];
let outByteOffset = 0;

for (let i = 0; i < bvs.length; i++) {
  const bv = bvs[i];
  const ext = bv?.extensions?.EXT_meshopt_compression;
  let decodedBuf;
  if (ext) {
    const srcOff = ext.byteOffset || 0;
    const srcLen = ext.byteLength;
    const srcSlice = new Uint8Array(binChunk.buffer, binChunk.byteOffset + srcOff, srcLen);
    const dstByteLength = ext.count * ext.byteStride;
    const dst = new Uint8Array(dstByteLength);
    MeshoptDecoder.decodeGltfBuffer(
      dst,
      ext.count,
      ext.byteStride,
      srcSlice,
      ext.mode,
      ext.filter || 'NONE'
    );
    decodedBuf = Buffer.from(dst.buffer, dst.byteOffset, dst.byteLength);
    delete bv.extensions.EXT_meshopt_compression;
    if (Object.keys(bv.extensions).length === 0) delete bv.extensions;
  } else {
    const srcOff = bv.byteOffset || 0;
    decodedBuf = binChunk.subarray(srcOff, srcOff + bv.byteLength);
  }

  // Pad each bufferView to 4-byte boundary
  const pad = (4 - (decodedBuf.length % 4)) % 4;
  bv.buffer = 0;
  bv.byteOffset = outByteOffset;
  bv.byteLength = decodedBuf.length;
  outChunks.push(decodedBuf);
  if (pad > 0) outChunks.push(Buffer.alloc(pad));
  outByteOffset += decodedBuf.length + pad;
}

const newBin = Buffer.concat(outChunks);
if (jsonChunk.buffers && jsonChunk.buffers[0]) {
  jsonChunk.buffers[0].byteLength = newBin.length;
}
if (Array.isArray(jsonChunk.extensionsUsed)) {
  jsonChunk.extensionsUsed = jsonChunk.extensionsUsed.filter((x) => x !== 'EXT_meshopt_compression');
  if (jsonChunk.extensionsUsed.length === 0) delete jsonChunk.extensionsUsed;
}
if (Array.isArray(jsonChunk.extensionsRequired)) {
  jsonChunk.extensionsRequired = jsonChunk.extensionsRequired.filter((x) => x !== 'EXT_meshopt_compression');
  if (jsonChunk.extensionsRequired.length === 0) delete jsonChunk.extensionsRequired;
}

let jsonBuf = Buffer.from(JSON.stringify(jsonChunk), 'utf8');
const jPad = (4 - (jsonBuf.length % 4)) % 4;
if (jPad > 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jPad, 0x20)]);

const bPad = (4 - (newBin.length % 4)) % 4;
const binFinal = bPad > 0 ? Buffer.concat([newBin, Buffer.alloc(bPad)]) : newBin;

const totalLen = 12 + 8 + jsonBuf.length + 8 + binFinal.length;
const hdr = Buffer.alloc(12);
hdr.writeUInt32LE(0x46546c67, 0);
hdr.writeUInt32LE(2, 4);
hdr.writeUInt32LE(totalLen, 8);

const jHdr = Buffer.alloc(8);
jHdr.writeUInt32LE(jsonBuf.length, 0);
jHdr.writeUInt32LE(0x4e4f534a, 4);

const bHdr = Buffer.alloc(8);
bHdr.writeUInt32LE(binFinal.length, 0);
bHdr.writeUInt32LE(0x004e4942, 4);

fs.writeFileSync(outPath, Buffer.concat([hdr, jHdr, jsonBuf, bHdr, binFinal]));
console.log(`Decoded EXT_meshopt_compression GLB (${raw.length}B -> ${totalLen}B) -> ${outPath}`);
