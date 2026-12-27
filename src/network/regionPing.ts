/**
 * Multi-region matchmaking client: measure RTT to every region, then queue via Open Match.
 * Does nothing useful until the server reports `enabled: true` from /api/mm/regions.
 */

export interface RegionList {
  enabled: boolean;
  regions: Record<string, string>;
}

/** Median of `samples` round trips to `${baseUrl}/api/region-ping`; null if unreachable. */
export async function measureRegionRtt(baseUrl: string, samples = 3): Promise<number | null> {
  const readings: number[] = [];
  const timeout = AbortSignal.timeout(2200);
  const url = `${baseUrl.replace(/\/+$/, '')}/api/region-ping`;
  for (let i = 0; i < samples; i++) {
    const t0 = performance.now();
    try {
      const res = await fetch(url, { cache: 'no-store', mode: 'cors', credentials: 'omit', redirect: 'error', signal: timeout });
      if (!res.ok) break;
      await res.arrayBuffer();
    } catch {
      break;
    }
    const rtt = performance.now() - t0;
    readings.push(rtt);
  }
  if (!readings.length) return null;
  readings.sort((a,b) => a-b);
  const mid = Math.floor(readings.length / 2);
  return Math.max(1, Math.round((readings[mid] + readings[(readings.length - 1) - mid]) / 2));
}

export async function fetchRegionList(): Promise<RegionList> {
  const res = await fetch('/api/mm/regions');
  if (!res.ok) return { enabled: false, regions: {} };
  return (await res.json()) as RegionList;
}

/** RTT per region (unreachable regions are left out), measured in parallel. */
export async function measureAllRegions(regions: Record<string, string>): Promise<Record<string, number>> {
  const entries = await Promise.all(
    Object.entries(regions).map(async ([name, url]) => [name, await measureRegionRtt(url)] as const)
  );
  const out: Record<string, number> = {};
  for (const [name, ms] of entries) if (ms !== null) out[name] = ms;
  return out;
}

/**
 * Creates an Open Match ticket and polls until the director assigns a game server.
 * Resolves with `host:port`; rejects on abort or matchmaker errors.
 */
export async function queueMultiRegion5v5(
  authHeaders: Record<string, string>,
  latencies: Record<string, number>,
  signal?: AbortSignal
): Promise<string> {
  const timeout = AbortSignal.timeout(120_000);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const created = await fetch('/api/mm/ticket', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...authHeaders },
    body: JSON.stringify({ latencies }),
    signal: stop,
  });
  if (!created.ok) throw new Error(`ticket ${created.status}`);
  const { ticketId } = (await created.json()) as { ticketId: string };
  const path = `/api/mm/ticket/${encodeURIComponent(ticketId)}`;
  try {
    for (;;) {
      stop.throwIfAborted();
      await new Promise<void>((resolve, reject) => {
        const abort = () => { clearTimeout(timer); reject(stop.reason); };
        const timer = setTimeout(() => {
          stop.removeEventListener('abort', abort);
          resolve();
        }, 850 + Math.random() * 500);
        stop.addEventListener('abort', abort, { once: true });
      });
      const res = await fetch(path, { headers: authHeaders, signal: stop });
      if (res.status === 502 || res.status === 503) continue;
      if (!res.ok) throw new Error(`ticket poll ${res.status}`);
      const body = (await res.json()) as { assigned: boolean; connection: string | null };
      if (body.assigned && body.connection) return body.connection;
    }
  } finally {
    void fetch(path, { method: 'DELETE', headers: authHeaders, keepalive: true }).catch(() => {});
  }
}
