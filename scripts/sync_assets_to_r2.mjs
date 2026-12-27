#!/usr/bin/env node
/**
 * One-command Cloudflare R2 Asset Sync Script
 *
 * Uploads all compressed 3D `.glb` models (`public/models`), `/draco/*` WASM decoders,
 * and optimized hero/outfit portraits (`public/assets/portraits`) to a Cloudflare R2 bucket
 * with `Cache-Control: public, max-age=31536000, immutable` so 1,000–3,000+ CCU download
 * static 3D assets directly from Cloudflare's nearest Vietnam/Singapore Edge POP at 0 egress cost.
 *
 * Usage:
 *   R2_BUCKET=grandline-assets node scripts/sync_assets_to_r2.mjs
 *   # Optional: DRY_RUN=1 R2_BUCKET=grandline-assets node scripts/sync_assets_to_r2.mjs
 *
 * After uploading, set in `.env`:
 *   VITE_ASSET_CDN_BASE=https://assets.grandline.voxadub.indevs.in
 * and run `npm run build` + restart `grandline-duel-server.service`.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const BUCKET = process.env.R2_BUCKET || 'grandline-assets';
const DRY_RUN = process.env.DRY_RUN === '1';
const CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.R2_CONCURRENCY) || 4));
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const TARGET_SUBDIRS = [
  'models',
  'draco',
  path.join('assets', 'portraits'),
  path.join('assets', 'moba_items'),
  path.join('assets', 'spells'),
  path.join('assets', 'pets'),
];

const CONTENT_TYPES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.js': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

async function walkFiles(dir, out = []) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      await walkFiles(full, out);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (CONTENT_TYPES[ext]) {
        out.push(full);
      }
    }
  }
  return out;
}

async function main() {
  const files = [];
  for (const sub of TARGET_SUBDIRS) {
    await walkFiles(path.join(PUBLIC_DIR, sub), files);
  }
  console.log(
    `[R2 Sync] Found ${files.length} static assets to upload -> bucket "${BUCKET}" (dryRun=${DRY_RUN}, concurrency=${CONCURRENCY})`
  );

  let idx = 0;
  let uploaded = 0;
  let failed = 0;

  async function worker() {
    while (idx < files.length) {
      const filePath = files[idx++];
      const relKey = path.relative(PUBLIC_DIR, filePath).split(path.sep).join('/');
      const ext = path.extname(filePath).toLowerCase();
      const contentType = CONTENT_TYPES[ext] || 'application/octet-stream';

      if (DRY_RUN) {
        console.log(`  [DRY] ${relKey} (${contentType})`);
        uploaded++;
        continue;
      }

      try {
        await execFileAsync('npx', [
          'wrangler',
          'r2',
          'object',
          'put',
          `${BUCKET}/${relKey}`,
          '--file',
          filePath,
          '--content-type',
          contentType,
          '--cache-control',
          'public, max-age=31536000, immutable',
          '--remote',
        ]);
        uploaded++;
        if (uploaded % 10 === 0 || uploaded === files.length) {
          console.log(`[R2 Sync] Uploaded ${uploaded}/${files.length} (${relKey})`);
        }
      } catch (err) {
        failed++;
        console.error(`[R2 Sync] FAILED ${relKey}:`, err?.stderr || err?.message || err);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log(`[R2 Sync] Complete: ${uploaded} uploaded, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
