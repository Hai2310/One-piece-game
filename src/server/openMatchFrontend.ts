/**
 * Open Match frontend client (HTTP/JSON gateway of open-match-frontend, default port 51504).
 *
 * Inert unless OPEN_MATCH_FRONTEND_URL is set. The central account server creates one ticket per
 * player for 5v5, carrying the player's measured RTT to every region as `latency-<region>`
 * search fields; the Go match function groups 10 tickets that are all fast to the same region and
 * the director assigns them a GameServer `host:port` in that region.
 */

const REGION_RE = /^[a-z0-9-]{2,32}$/;

export function openMatchEnabled(): boolean {
  return Boolean(process.env.OPEN_MATCH_FRONTEND_URL);
}

function base(): string {
  return String(process.env.OPEN_MATCH_FRONTEND_URL).replace(/\/+$/, '');
}

/** Keeps only sane region names and RTTs (1..999 ms). */
export function sanitizeRegionLatencies(input: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [region, ms] of Object.entries(input as Record<string, unknown>)) {
    if (!REGION_RE.test(region)) continue;
    const n = Number(ms);
    if (Number.isFinite(n) && n >= 1 && n <= 999) out[region] = Math.round(n);
  }
  return out;
}

export async function createTicket(uid: string, latencies: Record<string, number>): Promise<string> {
  const preferred = Object.keys(latencies).sort((a,b) => latencies[a] - latencies[b] || a.localeCompare(b))[0];
  if (!preferred) throw new Error('Missing region');
  const doubleArgs: Record<string, number> = {};
  for (const [region, ms] of Object.entries(latencies)) doubleArgs[`latency-${region}`] = ms;
  const res = await fetch(`${base()}/v1/frontendservice/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      ticket: {
        search_fields: { tags: ['mode.5v5', 'preferred.' + preferred], double_args: doubleArgs, string_args: { uid } },
      },
    }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`open-match createTicket ${res.status}`);
  const body = (await res.json()) as { id?: string };
  if (!body.id) throw new Error('open-match createTicket: no id');
  return body.id;
}

/** Returns the assigned `host:port` once the director has placed the ticket, otherwise null. */
export async function getAssignment(ticketId: string): Promise<string | null> {
  const res = await fetch(`${base()}/v1/frontendservice/tickets/${encodeURIComponent(ticketId)}`, {
    signal: AbortSignal.timeout(3_000),
  });
  if (res.status === 404) throw new Error('ticket not found');
  if (!res.ok) throw new Error(`open-match getTicket ${res.status}`);
  const body = (await res.json()) as { assignment?: { connection?: string } };
  return body.assignment?.connection || null;
}

export async function deleteTicket(ticketId: string): Promise<void> {
  await fetch(`${base()}/v1/frontendservice/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(3_000),
  }).catch(() => undefined);
}
