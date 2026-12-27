/**
 * Agones game-server lifecycle over the SDK sidecar's local REST gateway (no npm dependency).
 *
 * Inert unless AGONES_SDK_HTTP_PORT is set — Agones injects it into every GameServer pod, so the
 * same Docker image runs unchanged on a VPS, under docker-compose, or inside an Agones Fleet.
 *
 * Model: "high-density" regional server. One GameServer hosts many 5v5 rooms; it publishes
 * its live room count to the Agones `rooms` counter so GameServerAllocation (called by the
 * Open Match director) only picks servers in the player's region that still have room capacity.
 */
import type { OnlineHubMetrics } from './rooms.ts';

type MetricsFn = () => OnlineHubMetrics;

const HEALTH_INTERVAL_MS = 2_000;
const SYNC_INTERVAL_MS = 2_000;

export interface AgonesHandle {
  shutdown(): Promise<void>;
}

function sdkBase(): string | null {
  const port = process.env.AGONES_SDK_HTTP_PORT;
  if (!port || !/^\d+$/.test(port)) return null;
  return `http://127.0.0.1:${port}`;
}

async function call(base: string, method: string, path: string, body: unknown = {}): Promise<boolean> {
  try {
    const res = await fetch(base + path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(1_500),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Starts Ready + Health heartbeat + room-counter sync. Returns null when not running under Agones. */
export function startAgonesLifecycle(getMetrics: MetricsFn): AgonesHandle | null {
  const base = sdkBase();
  if (!base) return null;
  const region = process.env.GRANDLINE_REGION || 'unknown';
  let lastRooms = -1;
  let lastPlayers = -1;

  void (async () => {
    // The sidecar may come up a moment after us; retry Ready until it answers.
    for (let i = 0; i < 30; i++) {
      if (await call(base, 'POST', '/ready')) {
        console.log(`[Agones] GameServer Ready (region=${region})`);
        await call(base, 'PUT', '/metadata/label', { key: 'region', value: region });
        return;
      }
      await new Promise((r) => setTimeout(r, 1_000));
    }
    console.error('[Agones] SDK sidecar never answered /ready');
  })();

  const health = setInterval(() => void call(base, 'POST', '/health'), HEALTH_INTERVAL_MS);
  health.unref();

  const sync = setInterval(() => {
    const m = getMetrics();
    if (m.activeRooms !== lastRooms) {
      lastRooms = m.activeRooms;
      void call(base, 'PATCH', '/v1beta1/counters/rooms', { count: String(m.activeRooms) });
    }
    if (m.connectedSockets !== lastPlayers) {
      lastPlayers = m.connectedSockets;
      void call(base, 'PUT', '/metadata/annotation', { key: 'players', value: String(m.connectedSockets) });
    }
  }, SYNC_INTERVAL_MS);
  sync.unref();

  return {
    async shutdown() {
      clearInterval(health);
      clearInterval(sync);
      await call(base, 'POST', '/shutdown');
    },
  };
}
