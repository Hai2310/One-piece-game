# Grandline 5v5 regions

## Optional Kubernetes stack for staging

Layout follows `googleforgames/global-multiplayer-demo`: one Agones fleet per region, a single
Open Match install, a Go match function (MMF), and a director that allocates rooms on Agones.

```
browser ──ping──► /api/region-ping on every region
   │  POST /api/mm/ticket {latencies}            (central account server, server.ts)
   ▼
Open Match frontend ◄── director ──FetchMatches──► backend ──► grandline-mmf (10 tickets / region)
                          │
                          └─► Agones GameServerAllocation (region label, `rooms` counter +1)
                                  └─► host:port written back to the 10 tickets
```

## Pieces

| Path | What |
|---|---|
| `Dockerfile` | Game server image (same image everywhere). |
| `src/server/agonesSdk.ts` | Ready / Health / Shutdown + `rooms` counter via the SDK sidecar. Inert without `AGONES_SDK_HTTP_PORT`. |
| `src/server/openMatchFrontend.ts`, `/api/mm/*` in `server.ts` | Ticket create / poll / cancel. Inert without `OPEN_MATCH_FRONTEND_URL`. |
| `src/network/regionPing.ts` | Browser: measure RTT to each region, queue, wait for `host:port`. |
| `services/matchmaker/` | Go: `cmd/mmf` (match function), `cmd/director`. |
| `deploy/agones/` | Namespace + SDK RBAC, Fleet (high-density, `rooms` capacity 40), FleetAutoscaler (20 free rooms). |
| `deploy/open-match/matchmaker.yaml` | MMF + director Deployments, RBAC, region config. |

## Local setup for Minikube, Agones 1.62 and Open Match 1.8.1

```sh
minikube start -p grandline-agones --cpus=4 --memory=4096
K="minikube -p grandline-agones kubectl --"
$K create namespace agones-system
$K apply --server-side -f https://raw.githubusercontent.com/googleforgames/agones/release-1.62.0/install/yaml/install.yaml
$K create namespace open-match
for f in 01-open-match-core.yaml 06-open-match-override-configmap.yaml 07-open-match-default-evaluator.yaml; do
  $K apply -n open-match -f https://open-match.dev/install/v1.8.1/yaml/$f; done
# Bitnami removed its Docker Hub images; Open Match 1.8.1's Redis needs the legacy repo:
$K -n open-match set image sts/open-match-redis-master \
  redis=docker.io/bitnamilegacy/redis:7.2.0-debian-11-r0 \
  metrics=docker.io/bitnamilegacy/redis-exporter:1.52.0-debian-11-r17

docker build -t grandline-server:latest . && minikube -p grandline-agones image load grandline-server:latest
docker build -t grandline-matchmaker:latest services/matchmaker && minikube -p grandline-agones image load grandline-matchmaker:latest
$K apply -f deploy/agones/namespace.yaml -f deploy/agones/fleet.yaml -f deploy/agones/fleetautoscaler.yaml
$K apply -f deploy/open-match/matchmaker.yaml
```

## Production today

Players enter through the main site. `GET /api/regions` lists native realtime
destinations. `/api/mm/regions` is only for the optional Open Match stack.
The internal queue name `RANKED_3V3` retains compatibility with saved rank
data. Ten people share a single room. Accounts, draft, voice signalling and
settlement stay at home. The active match can run on a regional worker.

The game client measures the median of three WebSocket round trips to each
candidate. Samples are refreshed in queue and draft. The queue prefers parties
with the same best route for the first ten seconds. After draft the server
scores each destination using 75% worst RTT plus 25% mean RTT across humans.
A remote must beat home by more than 8 ms and have a valid reading from every
human. Missing or old samples keep the room at home.

The home server reserves a room using a private authenticated control socket.
Each player receives a single-use seat token. The worker starts only after all
humans have connected and the home server commits. After six seconds of waiting,
the home server starts the room locally. Reconnects get new seat tokens via
the authenticated home socket. If the control channel is lost after commit,
the match is cancelled without settlement. There is no live migration.

### Rolling out a worker

1. Bundle the same revision as the home server with
   `node_modules/.bin/esbuild src/server/regionNode.ts --bundle --platform=node --format=cjs --outfile=/tmp/region.cjs`.
2. On a separate machine install the bundle and adapt `deploy/grandline-eu.service`.
   The worker binds to loopback. Configure a dedicated TLS tunnel for its
   hostname to port 3191 with WebSocket upgrades. Keep management credentials
   on the operator machine. Avoid request or frame logging containing secrets.
3. Use a new random secret of at least 32 bytes for each node in a mode-0600
   environment file. The worker reads `GRANDLINE_MATCH_KEY`, `GRANDLINE_REGION`
   and `REGION_CAPACITY`. The home service reads the matching
   `GRANDLINE_MATCH_KEY_EU` for an `eu` destination. Change the suffix to match
   each region in uppercase, replacing dashes with underscores.
4. Verify worker `/api/health` and `/api/region-ping` through the public hostname.
   The worker's own `/ws` accepts ping and ticketed gameplay. Do not point
   login aliases at a worker. Add its URL to `GRANDLINE_MATCH_NODES` on the
   home service, then restart home while rooms are empty. Check public
   `/api/regions` and `regional5v5` in `/api/perf/metrics`.
5. To roll back, remove the destination on home during a quiet window.
   Drain reserved rooms before restarting the worker. Keep the central
   service available throughout live matches.

### Optional gateway aliases

Use `GRANDLINE_WS_ROUTES` in the server environment for existing trusted WSS
gateways (example in `.env.example`). Forward `/ws` with HTTP Upgrade to this
same process over a private link or verified TLS. Never log frame payloads.
The login response uses the Cloudflare country hint or the wildcard to advertise
up to two gateways. Each browser times three ws_ping replies per route,
including the primary, before sending credentials on the winner only.
With no gateways configured the client opens just the primary socket.

Keep immutable versioned assets cacheable and bypass caches for credentials,
match traffic and health. Inspect `/api/perf/metrics` per process. Use
`realtime.tickP95Ms` only while tickSamples is nonzero. Watch rates of change of
overBudgetTicks, slowSkips, recoveryFulls, deferredSnapshots and outboundBytes.
A saturated process returns 503 for new regional latency probes. Keep using
`/api/health` for liveness to avoid restarting active matches.

## Optional Open Match integration

Configure matching region names in `REGIONS`, `GRANDLINE_REGION` and
`GRANDLINE_REGIONS`. Roll out the API, director and MMF together. A ticket
uses `mode.5v5` plus one preferred region and must meet MAX_LATENCY_MS there.
This prevents simultaneous claims by different regions. Sparse pools can
time out. The browser helper stops polling after two minutes. Do not expose
Agones allocations directly to browsers.

Before routing matches through Agones, provide shared durable account/session data,
a single-use per-player handoff to the allocated room over TLS and
idempotent settlement. The current Fleet uses emptyDir. The allocation
returns a host and port only. Ticket ownership is in the API process.
The director allocates within its own Kubernetes cluster. A separate cluster
per region needs a protected cross-cluster allocator or independent regional
control planes. Validate pending reservation counters against room starts
and cancellations before enabling scale-down.

## Capacity planning

100,000 simultaneous players in full ten-human matches require 10,000 rooms.
Size each region independently using measured peak players, humans per room,
sustained rooms per process, connection limits and egress. The manifest's
40 rooms per server is an example setting. It has not been validated for 5v5.
Keep spare capacity during rollout and drain old rooms before termination.
Use `node_modules/.bin/tsx scripts/moba_net_bench.ts --players 10 --seconds 180 --realtime 20`
for a single offline room. Validate CPU, memory, p95/p99 input latency, RTT,
packet loss, reconnects and settlement under staged concurrent traffic on
separate infrastructure before publishing a concurrency target.
