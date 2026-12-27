/**
 * Transparent global CDN / Cloudflare R2 asset URL resolver.
 *
 * When `VITE_ASSET_CDN_BASE` is configured (e.g. `https://assets.grandline.voxadub.indevs.in`
 * backed by a free Cloudflare R2 bucket), heavy static `.glb`, `/draco/*`, and `/assets/portraits/*`
 * traffic bypasses the game server & Cloudflare Tunnel completely and streams directly from
 * Cloudflare's nearest Vietnam/Singapore Edge POP at 0 egress cost.
 *
 * When unset (default), resolves cleanly to the same-origin path `/...`.
 */
import { isOriginalHeroEdition } from '../../shared/originalHeroEdition';

const RAW_CDN_BASE: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_ASSET_CDN_BASE) ||
  '';

export const ASSET_CDN_BASE: string = RAW_CDN_BASE.trim().replace(/\/+$/, '');

export function isExternalAssetCdnEnabled(): boolean {
  return ASSET_CDN_BASE.length > 0;
}

/**
 * Prefixes root-relative static asset paths (`/models/...`, `/assets/...`, `/draco/...`)
 * with `ASSET_CDN_BASE` when configured. Preserves `blob:`, `data:`, and absolute `http(s):` URLs.
 */
export function resolveCdnAssetUrl(pathOrUrl: string): string {
  if (
    !pathOrUrl ||
    !ASSET_CDN_BASE ||
    isOriginalHeroEdition() ||
    pathOrUrl.includes('_orig/') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://') ||
    pathOrUrl.startsWith('blob:') ||
    pathOrUrl.startsWith('data:')
  ) {
    return pathOrUrl;
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${ASSET_CDN_BASE}${normalizedPath}`;
}
