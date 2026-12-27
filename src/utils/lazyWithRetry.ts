import React from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'gbg_chunk_reload_ts';
const CHUNK_RELOAD_COOLDOWN_MS = 12_000;
const CHUNK_RETRY_DELAY_MS = 150;

const CHUNK_ERROR_PATTERNS: readonly string[] = [
  'failed to fetch dynamically imported module',
  'failed to load module script',
  'error loading module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'loading chunk',
  'loading css chunk',
  'chunkloaderror',
  'expected a javascript-or-wasm module script',
  'mime type',
  'unable to preload css',
];

function extractErrorText(err: unknown): string {
  if (!err) return '';
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    return `${err.name} ${err.message}`;
  }
  if (typeof err === 'object') {
    const record = err as {
      name?: unknown;
      message?: unknown;
      reason?: unknown;
      error?: unknown;
    };
    const parts: string[] = [];
    if (typeof record.name === 'string') parts.push(record.name);
    if (typeof record.message === 'string') parts.push(record.message);
    if (record.reason !== undefined) parts.push(extractErrorText(record.reason));
    if (record.error !== undefined) parts.push(extractErrorText(record.error));
    if (parts.length > 0) return parts.join(' ');
  }
  try {
    return String(err);
  } catch {
    return '';
  }
}

/**
 * Returns true when an error indicates a stale Vite/Rollup dynamic import chunk
 * (e.g. after a fresh production deploy replaced hashed files in `dist/assets/`).
 */
export function isChunkLoadError(err: unknown): boolean {
  const lower = extractErrorText(err).toLowerCase();
  if (!lower) return false;
  return CHUNK_ERROR_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Triggers a single safe hard reload if the page has not already attempted
 * stale-chunk recovery within the last 12 seconds.
 */
export function recoverFromStaleChunk(): boolean {
  if (typeof window === 'undefined') return false;
  const now = Date.now();
  try {
    const rawTs = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
    if (rawTs) {
      const lastTs = Number(rawTs);
      if (Number.isFinite(lastTs) && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
        return false;
      }
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    // Incognito or restricted storage still allows a single reload
  }
  window.location.reload();
  return true;
}

/**
 * Wraps any dynamic `import(...)` call with 1 fast retry (150ms) and automatic
 * stale-chunk reload recovery. While reloading, returns a never-resolving
 * promise so React Error Boundaries never flash an error screen.
 */
export async function importWithRetry<T>(importer: () => Promise<T>): Promise<T> {
  try {
    return await importer();
  } catch (firstErr: unknown) {
    if (!isChunkLoadError(firstErr)) {
      throw firstErr;
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, CHUNK_RETRY_DELAY_MS);
    });
    try {
      return await importer();
    } catch (retryErr: unknown) {
      if (isChunkLoadError(retryErr) && recoverFromStaleChunk()) {
        return new Promise<T>(() => {
          // Intentionally unresolved while browser reloads fresh index.html + chunks
        });
      }
      throw retryErr;
    }
  }
}

/**
 * Drop-in replacement for `React.lazy(...)` resilient to post-deploy hashed
 * chunk rotation.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(() => importWithRetry(importer));
}
