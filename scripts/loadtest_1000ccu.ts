import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, type ChildProcess } from 'node:child_process';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

// ==================== SHARED TYPES & HELPERS ====================

type QueueMode =
  | 'RANKED_1V1'
  | 'TREASURE_RUSH_2V2'
  | 'RANKED_TAG_3V3'
  | 'COOP_BOSS_RAID';

interface UserCred {
  uid: string;
  token: string;
}

interface RoomAssignment {
  mode: QueueMode;
  memberIndices: number[]; // Indices into worker's local creds slice
}

interface WorkerConfig {
  workerId: number;
  port: number;
  creds: UserCred[];
  combatRooms: RoomAssignment[];
  mmCycleIndices: number[];
  mmPairIndices: number[];
  lobbyPingIndices: number[];
  httpGuestSignupIndices: number[];
  rampBatchSize: number;
  rampIntervalMs: number;
}

interface ServerMetricsSnapshot {
  durationMs: number;
  eldP50Ms: number;
  eldP95Ms: number;
  eldP99Ms: number;
  eldMaxMs: number;
  eldMeanMs: number;
  rampEldMaxMs: number;
  peakRssMb: number;
  peakHeapUsedMb: number;
  endRssMb: number;
  endHeapUsedMb: number;
  cpuUserMs: number;
  cpuSystemMs: number;
  cpuPct: number;
  inboundPackets: number;
  outboundPackets: number;
  inboundBytes: number;
  outboundBytes: number;
  httpRequests: number;
  httpErrors: number;
  onlineMetrics: {
    connectedSockets: number;
    activeRooms: number;
    matchmakingQueueSize: number;
  };
  totalUsersInStore: number;
  wsErrors: number;
}

interface WorkerMetricsReport {
  workerId: number;
  connectedNow: number;
  targetClients: number;
  activeCombatRooms: number;
  targetCombatRooms: number;
  disconnects: number;
  wsErrors: number;
  httpRequests: number;
  httpErrors: number;
  inboundClientPackets: number;
  outboundClientPackets: number;
  combatSyncReceived: number;
  roomSnapshotsReceived: number;
  attackEventsSent: number;
  ultimatesSent: number;
  pingLatenciesMs: number[];
  combatRelayLatenciesMs: number[];
  httpLatenciesMs: number[];
  workerEldP95Ms: number;
}

function parseArg(prefix: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ==================== SERVER ROLE (ISOLATED CHILD PROCESS) ====================

async function runServerRole(): Promise<void> {
  const totalUsers = Number(parseArg('--users=')) || 1000;
  const expressMod = await import('express');
  const express = expressMod.default;
  const compressionMod = await import('compression');
  const compression = compressionMod.default;

  // Dynamic import AFTER child process started in isolated temp cwd & GRANDLINE_DATA_DIR
  const storeMod = await import(path.join(PROJECT_ROOT, 'src/server/store.ts'));
  const authMod = await import(path.join(PROJECT_ROOT, 'src/server/auth.ts'));
  const servicesMod = await import(path.join(PROJECT_ROOT, 'src/server/services.ts'));
  const roomsMod = await import(path.join(PROJECT_ROOT, 'src/server/rooms.ts'));
  const catalogMod = await import(path.join(PROJECT_ROOT, 'shared/economyCatalog.ts'));
  const combatConstMod = await import(path.join(PROJECT_ROOT, 'shared/combatConstants.ts'));

  const { liveOpsStore, getCachedLeaderboard, getCachedLeaderboardEncoded } = storeMod;
  const { issueSessionToken, hashClientIp } = authMod;
  const { serializeClientProfile } = servicesMod;
  const { attachRealtimeHub, getOnlineMetrics, getRealtimeHubTelemetry } = roomsMod;

  // Seed 1,000 realistic user accounts in the isolated temporary store
  const creds: UserCred[] = [];
  for (let i = 0; i < totalUsers; i++) {
    const uid = `sim_u_${String(i).padStart(4, '0')}`;
    const user = liveOpsStore.createNewUser({
      uid,
      username: `Captain_${String(i).padStart(4, '0')}`,
      ipHash: `sim_ip_${i % 64}`,
      isGuest: i % 3 === 0,
    });
    // Give varied bounties so leaderboard sorting does realistic work
    user.bountyElo = 1_000_000 + ((i * 7919) % 500) * 1_000_000;
    user.highestBounty = user.bountyElo;
    creds.push({ uid: user.uid, token: issueSessionToken(user.uid) });
  }
  await liveOpsStore.flushAsync();

  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);
  app.use(compression({ threshold: 1024, level: 4 }));
  app.use(express.json({ limit: '128kb' }));

  let httpRequests = 0;
  let httpErrors = 0;

  app.use((_req, res, next) => {
    httpRequests += 1;
    res.on('finish', () => {
      if (res.statusCode >= 400) httpErrors += 1;
    });
    next();
  });

  let cachedHealthMemoryMb = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
  let cachedHealthMemAt = 0;
  app.get('/api/health', (_req, res) => {
    const nowMs = Date.now();
    if (nowMs - cachedHealthMemAt >= 1_000) {
      cachedHealthMemoryMb = Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;
      cachedHealthMemAt = nowMs;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      uptimeSec: Math.floor(process.uptime()),
      memoryMb: cachedHealthMemoryMb,
      online: getOnlineMetrics(),
    });
  });

  app.get('/api/leaderboard', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=2, stale-while-revalidate=5');
    const encoded = getCachedLeaderboardEncoded(100);
    res.setHeader('ETag', encoded.etag);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding');
    const ae = String(req.headers['accept-encoding'] || '');
    if (ae.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', encoded.gzip.length);
      res.end(encoded.gzip);
    } else {
      res.setHeader('Content-Length', encoded.jsonBuf.length);
      res.end(encoded.jsonBuf);
    }
  });

  const zlibMod = await import('node:zlib');
  let cachedLandingBuf: Buffer | null = null;
  let cachedLandingGzip: Buffer | null = null;
  let cachedLandingExpires = 0;
  app.get('/api/landing-stats', (req, res) => {
    const nowMs = Date.now();
    if (!cachedLandingBuf || nowMs >= cachedLandingExpires) {
      const json = JSON.stringify({
        ok: true,
        online: getOnlineMetrics(),
        totalPirates: liveOpsStore.getUserCount(),
        totalFighters: catalogMod.ALL_FIGHTER_IDS.length,
        startingBounty: combatConstMod.INITIAL_BOUNTY_ELO,
        topPirates: getCachedLeaderboard(5).map((e: {
          username: string;
          bountyElo: number;
          rankTier: string;
          wins: number;
          showcaseFighterId: string;
        }) => ({
          username: e.username,
          bountyElo: e.bountyElo,
          rankTier: e.rankTier,
          wins: e.wins,
          showcaseFighterId: e.showcaseFighterId,
        })),
        serverStatus: 'ONLINE_60FPS',
        maxCapacityCcu: 1500,
      });
      cachedLandingBuf = Buffer.from(json, 'utf8');
      cachedLandingGzip = zlibMod.gzipSync(cachedLandingBuf, { level: 4 });
      cachedLandingExpires = nowMs + 3_000;
    }
    res.setHeader('Cache-Control', 'public, max-age=3, stale-while-revalidate=5');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Vary', 'Accept-Encoding');
    const ae = String(req.headers['accept-encoding'] || '');
    if (cachedLandingGzip && ae.includes('gzip')) {
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', cachedLandingGzip.length);
      res.end(cachedLandingGzip);
    } else {
      res.setHeader('Content-Length', cachedLandingBuf.length);
      res.end(cachedLandingBuf);
    }
  });

  app.post('/api/auth/guest', async (req, res) => {
    try {
      const ipHash = hashClientIp(req);
      const uid = `cap_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const tag = crypto.randomInt(1000, 9999);
      const user = await liveOpsStore.runAtomic(() =>
        liveOpsStore.createNewUser({
          uid,
          username: `ThuyenTruong_${tag}`,
          ipHash,
          isGuest: true,
        })
      );
      const token = issueSessionToken(user.uid);
      res.json({ token, profile: serializeClientProfile(user) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'guest_err' });
    }
  });

  const httpServer = http.createServer(
    { noDelay: true, keepAlive: true, keepAliveInitialDelay: 15_000 },
    app
  );
  httpServer.on('connection', (sock) => {
    sock.setNoDelay(true);
    sock.setKeepAlive(true, 15_000);
  });
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;

  const wss = attachRealtimeHub(httpServer);

  // Server-side zero-overhead telemetry delta via hub built-in counters (avoids monkey-patching ws.send or adding a 2nd message listener)
  let baseHubTelemetry = getRealtimeHubTelemetry();
  let wsErrors = 0;

  wss.on('connection', (ws: WebSocket) => {
    ws.on('error', () => {
      wsErrors += 1;
    });
  });

  const eld = monitorEventLoopDelay({ resolution: 10 });
  eld.enable();

  let rampEldMaxMs = 0;
  let peakStartMs = performance.now();
  let peakCpuStart = process.cpuUsage();
  let peakRssBytes = process.memoryUsage().rss;
  let peakHeapUsedBytes = process.memoryUsage().heapUsed;

  const memInterval = setInterval(() => {
    const m = process.memoryUsage();
    if (m.rss > peakRssBytes) peakRssBytes = m.rss;
    if (m.heapUsed > peakHeapUsedBytes) peakHeapUsedBytes = m.heapUsed;
  }, 200);
  memInterval.unref();

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = httpServer.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;

  const profileServerOut = parseArg('--profile-server=');
  let inspectorSession: import('node:inspector').Session | null = null;
  if (profileServerOut) {
    const inspector = await import('node:inspector');
    inspectorSession = new inspector.Session();
    inspectorSession.connect();
    await new Promise<void>((res) => inspectorSession!.post('Profiler.enable', () => res()));
  }

  process.on('message', (msg: { type: string }) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'RESET_PEAK') {
      rampEldMaxMs = round2(eld.max / 1e6);
      eld.reset();
      baseHubTelemetry = getRealtimeHubTelemetry();
      httpRequests = 0;
      httpErrors = 0;
      wsErrors = 0;
      const m = process.memoryUsage();
      peakRssBytes = m.rss;
      peakHeapUsedBytes = m.heapUsed;
      peakStartMs = performance.now();
      peakCpuStart = process.cpuUsage();
      if (inspectorSession) {
        inspectorSession.post('Profiler.start', () => {
          process.send?.({ type: 'RESET_PEAK_ACK' });
        });
      } else {
        process.send?.({ type: 'RESET_PEAK_ACK' });
      }
    } else if (msg.type === 'COLLECT_METRICS') {
      const sendReport = () => {
        const durationMs = Math.max(1, performance.now() - peakStartMs);
        const cpu = process.cpuUsage(peakCpuStart);
        const cpuUserMs = cpu.user / 1000;
        const cpuSystemMs = cpu.system / 1000;
        const endMem = process.memoryUsage();
        if (endMem.rss > peakRssBytes) peakRssBytes = endMem.rss;
        if (endMem.heapUsed > peakHeapUsedBytes) peakHeapUsedBytes = endMem.heapUsed;

        const usersMap = liveOpsStore.getSnapshot().users;
        let totalUsersInStore = 0;
        for (const _k in usersMap) totalUsersInStore += 1;

        const curHubTel = getRealtimeHubTelemetry();
        const snapshot: ServerMetricsSnapshot = {
          durationMs: round2(durationMs),
          eldP50Ms: round2(eld.percentile(50) / 1e6),
          eldP95Ms: round2(eld.percentile(95) / 1e6),
          eldP99Ms: round2(eld.percentile(99) / 1e6),
          eldMaxMs: round2(eld.max / 1e6),
          eldMeanMs: round2(eld.mean / 1e6),
          rampEldMaxMs,
          peakRssMb: round2(peakRssBytes / (1024 * 1024)),
          peakHeapUsedMb: round2(peakHeapUsedBytes / (1024 * 1024)),
          endRssMb: round2(endMem.rss / (1024 * 1024)),
          endHeapUsedMb: round2(endMem.heapUsed / (1024 * 1024)),
          cpuUserMs: round2(cpuUserMs),
          cpuSystemMs: round2(cpuSystemMs),
          cpuPct: round2(((cpuUserMs + cpuSystemMs) / durationMs) * 100),
          inboundPackets: curHubTel.inboundPackets - baseHubTelemetry.inboundPackets,
          outboundPackets: curHubTel.outboundPackets - baseHubTelemetry.outboundPackets,
          inboundBytes: curHubTel.inboundBytes - baseHubTelemetry.inboundBytes,
          outboundBytes: curHubTel.outboundBytes - baseHubTelemetry.outboundBytes,
          httpRequests,
          httpErrors,
          onlineMetrics: getOnlineMetrics(),
          totalUsersInStore,
          wsErrors,
        };
        process.send?.({ type: 'METRICS_REPORT', snapshot });
      };
      if (inspectorSession && profileServerOut) {
        inspectorSession.post('Profiler.stop', (_err, params) => {
          if (params?.profile) {
            fs.writeFileSync(profileServerOut, JSON.stringify(params.profile), 'utf8');
          }
          inspectorSession?.disconnect();
          inspectorSession = null;
          sendReport();
        });
      } else {
        sendReport();
      }
    } else if (msg.type === 'SHUTDOWN') {
      clearInterval(memInterval);
      eld.disable();
      for (const client of wss.clients) {
        try {
          client.terminate();
        } catch {
          // ignore
        }
      }
      wss.close(() => {
        httpServer.close(() => {
          process.exit(0);
        });
      });
      setTimeout(() => process.exit(0), 1500).unref();
    }
  });

  process.send?.({ type: 'SERVER_READY', port, creds });
}

// ==================== CLIENT WORKER ROLE (250 WS CLIENTS / WORKER) ====================

interface SimClient {
  idx: number;
  uid: string;
  token: string;
  ws: WebSocket;
  authed: boolean;
  connected: boolean;
  roomCode: string | null;
  role: 'COMBAT' | 'MM_CYCLE' | 'MM_PAIR' | 'LOBBY_PING';
  combatRoomIdx?: number;
  combatSeq: number;
  sentSeqTs: Map<number, number>;
  combatStarted: boolean;
  onPacket?: (pkt: Record<string, unknown>) => void;
}

function encodeSeqCoords(seq: number): { x: number; y: number } {
  const low = seq % 4000;
  const high = Math.floor(seq / 4000);
  return {
    x: (low - 2000) / 100,
    y: high / 100,
  };
}

function decodeSeqCoords(x: unknown, y: unknown): number | null {
  if (typeof x !== 'number' || typeof y !== 'number') return null;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const low = Math.round(x * 100) + 2000;
  const high = Math.round(y * 100);
  if (low < 0 || low >= 4000 || high < 0) return null;
  return high * 4000 + low;
}

async function runWorkerRole(): Promise<void> {
  const cfg = await new Promise<WorkerConfig>((resolve) => {
    const onMsg = (msg: { type: string; config?: WorkerConfig }) => {
      if (msg?.type === 'INIT_WORKER' && msg.config) {
        process.off('message', onMsg);
        resolve(msg.config);
      }
    };
    process.on('message', onMsg);
  });

  const wsUrl = `ws://127.0.0.1:${cfg.port}/ws`;
  const httpBase = `http://127.0.0.1:${cfg.port}`;
  const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 64 });

  const clients: SimClient[] = [];
  const clientByUid = new Map<string, SimClient>();
  let peakActive = false;
  let shuttingDown = false;

  let disconnects = 0;
  let wsErrors = 0;
  let httpRequests = 0;
  let httpErrors = 0;
  let inboundClientPackets = 0;
  let outboundClientPackets = 0;
  let combatSyncReceived = 0;
  let roomSnapshotsReceived = 0;
  let attackEventsSent = 0;
  let ultimatesSent = 0;

  const pingLatenciesMs: number[] = [];
  const combatRelayLatenciesMs: number[] = [];
  const httpLatenciesMs: number[] = [];

  const timers: Array<ReturnType<typeof setInterval> | ReturnType<typeof setTimeout>> = [];
  const workerEld = monitorEventLoopDelay({ resolution: 10 });
  workerEld.enable();

  const roleByIndex = new Map<number, SimClient['role']>();
  for (const r of cfg.combatRooms) {
    for (const idx of r.memberIndices) roleByIndex.set(idx, 'COMBAT');
  }
  for (const idx of cfg.mmCycleIndices) roleByIndex.set(idx, 'MM_CYCLE');
  for (const idx of cfg.mmPairIndices) roleByIndex.set(idx, 'MM_PAIR');
  for (const idx of cfg.lobbyPingIndices) roleByIndex.set(idx, 'LOBBY_PING');

  const sendJson = (c: SimClient, obj: Record<string, unknown>) => {
    if (c.ws.readyState !== WebSocket.OPEN) return;
    if (peakActive) outboundClientPackets += 1;
    c.ws.send(JSON.stringify(obj));
  };

  // Connect all clients in staggered ramp batches
  const authPromises: Promise<void>[] = [];
  for (let i = 0; i < cfg.creds.length; i++) {
    const cred = cfg.creds[i];
    const role = roleByIndex.get(i) ?? 'LOBBY_PING';

    const p = new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(wsUrl, { perMessageDeflate: false });
      const sim: SimClient = {
        idx: i,
        uid: cred.uid,
        token: cred.token,
        ws,
        authed: false,
        connected: false,
        roomCode: null,
        role,
        combatSeq: 1,
        sentSeqTs: new Map(),
        combatStarted: false,
      };
      clients[i] = sim;
      clientByUid.set(cred.uid, sim);

      const authTimeout = setTimeout(() => {
        if (!sim.authed) reject(new Error(`Auth timeout for ${cred.uid}`));
      }, 15_000);

      ws.on('open', () => {
        sim.connected = true;
        ws.send(JSON.stringify({ type: 'auth', token: cred.token }));
      });

      ws.on('message', (raw) => {
        const recvAt = performance.now();
        if (peakActive) inboundClientPackets += 1;
        let pkt: Record<string, unknown>;
        try {
          const text = typeof raw === 'string' ? raw : raw.toString('utf8');
          pkt = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return;
        }
        const t = pkt.type;
        if (t === 'auth_ok' && !sim.authed) {
          sim.authed = true;
          clearTimeout(authTimeout);
          resolve();
          return;
        }
        if (t === 'ws_pong' && peakActive && typeof pkt.t === 'number') {
          const rtt = recvAt - pkt.t;
          if (rtt >= 0 && rtt < 30_000) {
            pingLatenciesMs.push(rtt);
          }
          return;
        }
        if (t === 'combat_sync') {
          if (peakActive) {
            combatSyncReceived += 1;
            const senderUid = typeof pkt.senderUid === 'string' ? pkt.senderUid : '';
            const sender = clientByUid.get(senderUid);
            if (sender) {
              const seq = decodeSeqCoords(pkt.x, pkt.y);
              if (seq !== null) {
                const sentAt = sender.sentSeqTs.get(seq);
                if (sentAt !== undefined) {
                  const lat = recvAt - sentAt;
                  if (lat >= 0 && lat < 30_000) {
                    combatRelayLatenciesMs.push(lat);
                  }
                }
              }
            }
          }
          // If opponent sent ultimateCast, trigger a Future Sight dodge reply so both paths execute
          if (peakActive && pkt.ultimateCast && sim.combatStarted) {
            const seq = sim.combatSeq++;
            const coords = encodeSeqCoords(seq);
            sim.sentSeqTs.set(seq, performance.now());
            sendJson(sim, {
              type: 'combat_input',
              seq,
              x: coords.x,
              y: coords.y,
              z: 0,
              facingYaw: 1.57,
              state: 'dash',
              formIndex: 1,
              skillEnergy: 80,
              rage: 150,
              ultimateDodged: true,
            });
          }
          return;
        }
        if (t === 'room_snapshot') {
          if (peakActive) roomSnapshotsReceived += 1;
          return;
        }
        sim.onPacket?.(pkt);
      });

      ws.on('error', () => {
        if (!shuttingDown) wsErrors += 1;
      });

      ws.on('close', () => {
        sim.connected = false;
        if (!shuttingDown) {
          disconnects += 1;
        }
      });
    });
    authPromises.push(p);

    if ((i + 1) % cfg.rampBatchSize === 0) {
      await sleep(cfg.rampIntervalMs);
    }
  }

  await Promise.all(authPromises);

  // Boot all assigned combat rooms through real private-room -> draft -> ship-lock -> ACTIVE lifecycle!
  let activeCombatRooms = 0;

  async function setupCombatRoom(roomIdx: number, assign: RoomAssignment): Promise<void> {
    const members = assign.memberIndices.map((idx) => clients[idx]);
    const host = members[0];
    for (const m of members) m.combatRoomIdx = roomIdx;

    // 1. Host creates private room
    const roomCode = await new Promise<string>((resolve, reject) => {
      const to = setTimeout(() => reject(new Error(`create_room timeout ${roomIdx}`)), 12_000);
      host.onPacket = (pkt) => {
        if (pkt.type === 'private_room_ready' && typeof pkt.roomCode === 'string') {
          clearTimeout(to);
          host.onPacket = undefined;
          resolve(pkt.roomCode);
        }
      };
      sendJson(host, {
        type: 'room_create_private',
        mode: assign.mode,
        fighterId: 'luffy',
        squadIds: ['luffy', 'zoro', 'sanji'],
        skinId: 'skin_default',
      });
    });

    for (const m of members) m.roomCode = roomCode;

    // 2. Join remaining human members into the room
    for (let k = 1; k < members.length; k++) {
      const joiner = members[k];
      await new Promise<void>((resolve, reject) => {
        const to = setTimeout(() => reject(new Error(`join_room timeout ${roomIdx}/${k}`)), 12_000);
        joiner.onPacket = (pkt) => {
          if (pkt.type === 'private_room_ready' && pkt.roomCode === roomCode) {
            clearTimeout(to);
            joiner.onPacket = undefined;
            resolve();
          }
        };
        sendJson(joiner, {
          type: 'room_join_private',
          roomCode,
          fighterId: k === 1 ? 'zoro' : 'sanji',
          squadIds: ['zoro', 'luffy', 'sanji'],
          skinId: 'skin_default',
        });
      });
    }

    // 3. Start match -> HERO_PICK -> SHIP_DRAFT -> ACTIVE (match_start)
    let sentHeroLock = false;
    let sentShipLock = false;
    await new Promise<void>((resolve, reject) => {
      const to = setTimeout(() => reject(new Error(`match_start timeout ${roomCode}`)), 15_000);
      const handleDraftOrStart = (pkt: Record<string, unknown>) => {
        if (pkt.type === 'draft_state') {
          if (pkt.draftStage === 'HERO_PICK' && !sentHeroLock) {
            sentHeroLock = true;
            for (let k = 0; k < members.length; k++) {
              sendJson(members[k], {
                type: 'draft_select',
                fighterId: k === 0 ? 'luffy' : k === 1 ? 'zoro' : 'sanji',
                locked: true,
              });
            }
          } else if (pkt.draftStage === 'SHIP_DRAFT' && !sentShipLock) {
            sentShipLock = true;
            for (const m of members) {
              sendJson(m, { type: 'room_lock_ship' });
            }
          }
        } else if (pkt.type === 'match_start') {
          clearTimeout(to);
          for (const m of members) {
            m.onPacket = undefined;
            m.combatStarted = true;
          }
          resolve();
        }
      };

      host.onPacket = handleDraftOrStart;
      sendJson(host, { type: 'start_private_room_match' });
    });

    activeCombatRooms += 1;
  }

  // Setup combat rooms in fast concurrent waves of 25 so startup finishes in ~1-2 seconds
  const WAVE = 25;
  for (let start = 0; start < cfg.combatRooms.length; start += WAVE) {
    const slice = cfg.combatRooms.slice(start, start + WAVE);
    await Promise.all(slice.map((assign, offset) => setupCombatRoom(start + offset, assign)));
  }

  process.send?.({
    type: 'WORKER_READY',
    workerId: cfg.workerId,
    connected: clients.filter((c) => c.connected && c.authed).length,
    activeCombatRooms,
  });

  // Wait for coordinator START_PEAK signal
  await new Promise<void>((resolve) => {
    const onMsg = (msg: { type: string }) => {
      if (msg?.type === 'START_PEAK') {
        process.off('message', onMsg);
        resolve();
      }
    };
    process.on('message', onMsg);
  });

  workerEld.reset();
  peakActive = true;

  // 1. Start 20 Hz (50ms) staggered combat input loops for all combat players
  // Each player starts with an independent phase offset so attacks & ultimates distribute naturally across time
  const combatClients = clients.filter((c) => c.role === 'COMBAT' && c.combatStarted);
  combatClients.forEach((c, slotIdx) => {
    const startDelay = slotIdx % 50;
    const t0 = setTimeout(() => {
      let tickCount = (slotIdx * 7 + cfg.workerId * 13) % 100;
      const iv = setInterval(() => {
        if (!peakActive || !c.connected) return;
        tickCount += 1;
        const seq = c.combatSeq++;
        const coords = encodeSeqCoords(seq);
        const now = performance.now();
        c.sentSeqTs.set(seq, now);
        if (c.sentSeqTs.size > 200) {
          const oldest = c.sentSeqTs.keys().next().value;
          if (oldest !== undefined) c.sentSeqTs.delete(oldest);
        }

        const isUlt = tickCount % 100 === 50 && (slotIdx % 2 === 0);
        const isAttack = !isUlt && tickCount % 20 === 10;
        const state = isUlt
          ? 'ultimate'
          : isAttack
            ? 'attack_light'
            : tickCount % 2 === 0
              ? 'move'
              : 'run';

        const pkt: Record<string, unknown> = {
          type: 'combat_input',
          seq,
          x: coords.x,
          y: coords.y,
          z: round2(Math.sin(tickCount * 0.25) * 4),
          facingYaw: round2(Math.sin(tickCount * 0.1) * 1.5),
          state,
          formIndex: isUlt ? 2 : 0,
          skillEnergy: 85,
          rage: isUlt ? 300 : 120,
        };

        if (isAttack) {
          attackEventsSent += 1;
          pkt.attackEvent = {
            damage: 8,
            comboCount: (tickCount % 8) + 1,
            moveName: 'gum_pistol',
          };
        } else if (isUlt) {
          ultimatesSent += 1;
          pkt.ultimateCast = {
            skillName: 'BAJRANG GUN',
            subtitle: 'GEAR 5 SUPREME FINISHER',
            accent: '#f59e0b',
            formIndex: 3,
            subMode: 'boundman',
          };
        }

        sendJson(c, pkt);
      }, 50);
      timers.push(iv);
    }, startDelay);
    timers.push(t0);
  });

  // 2. Matchmaking / Private Room / Ship Chat Churn Players
  cfg.mmCycleIndices.forEach((idx, i) => {
    const c = clients[idx];
    let phaseStep = i % 5;
    const t0 = setTimeout(() => {
      const iv = setInterval(() => {
        if (!peakActive || !c.connected) return;
        phaseStep = (phaseStep + 1) % 6;
        if (phaseStep === 0) {
          sendJson(c, {
            type: 'queue_join',
            mode: i % 2 === 0 ? 'RANKED_1V1' : 'TREASURE_RUSH_2V2',
            fighterId: 'luffy',
            squadIds: ['luffy', 'zoro', 'sanji'],
            skinId: 'skin_default',
          });
        } else if (phaseStep === 1) {
          sendJson(c, { type: 'queue_cancel' });
        } else if (phaseStep === 2) {
          sendJson(c, {
            type: 'room_create_private',
            mode: 'RANKED_1V1',
            fighterId: 'zoro',
            squadIds: ['zoro', 'luffy', 'sanji'],
            skinId: 'skin_default',
          });
        } else if (phaseStep === 3) {
          sendJson(c, {
            type: 'ROOM_SHIP_CHAT',
            text: `Ready to sail! #${i}`,
          });
        } else if (phaseStep === 4) {
          sendJson(c, {
            type: 'ROOM_VOTE_SHIP',
            shipId: 'ship_going_merry',
          });
        } else {
          sendJson(c, { type: 'room_leave' });
        }
      }, 500);
      timers.push(iv);
    }, (i * 19) % 500);
    timers.push(t0);
  });

  // 2B. Real Matchmaking Pairing Players (enter real DRAFT rooms via queue_join!)
  cfg.mmPairIndices.forEach((idx, i) => {
    const c = clients[idx];
    const draftedRooms = new Set<string>();
    const lockedShipRooms = new Set<string>();
    c.onPacket = (pkt) => {
      if (!peakActive) return;
      const rCode = typeof pkt.roomCode === 'string' ? pkt.roomCode : '';
      if (pkt.type === 'draft_state' && pkt.draftStage === 'HERO_PICK' && rCode && !draftedRooms.has(rCode)) {
        draftedRooms.add(rCode);
        sendJson(c, {
          type: 'draft_select',
          fighterId: i % 2 === 0 ? 'luffy' : 'zoro',
          locked: false,
        });
      } else if (pkt.type === 'draft_state' && pkt.draftStage === 'SHIP_DRAFT' && rCode && !lockedShipRooms.has(rCode)) {
        lockedShipRooms.add(rCode);
        sendJson(c, {
          type: 'ROOM_VOTE_SHIP',
          shipId: 'ship_going_merry',
        });
      }
    };
    const t0 = setTimeout(() => {
      if (!peakActive || !c.connected) return;
      sendJson(c, {
        type: 'queue_join',
        mode: i % 3 === 0 ? 'TREASURE_RUSH_2V2' : 'RANKED_1V1',
        fighterId: 'luffy',
        squadIds: ['luffy', 'zoro', 'sanji'],
        skinId: 'skin_default',
      });
    }, 200 + (i * 45) % 4000);
    timers.push(t0);
  });

  // 3. Lobby / Social / Ping + HTTP Players
  const doHttpGet = (urlPath: string) => {
    const start = performance.now();
    httpRequests += 1;
    const req = http.get(
      `${httpBase}${urlPath}`,
      { agent: httpAgent, headers: { 'Accept-Encoding': 'gzip' } },
      (res) => {
        res.resume();
        res.on('end', () => {
          if (peakActive) {
            httpLatenciesMs.push(performance.now() - start);
            if ((res.statusCode ?? 500) >= 400) httpErrors += 1;
          }
        });
      }
    );
    req.on('error', () => {
      if (peakActive) httpErrors += 1;
    });
  };

  const doHttpGuestPost = () => {
    const start = performance.now();
    httpRequests += 1;
    const body = JSON.stringify({});
    const req = http.request(
      `${httpBase}/api/auth/guest`,
      {
        method: 'POST',
        agent: httpAgent,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => {
          if (peakActive) {
            httpLatenciesMs.push(performance.now() - start);
            if ((res.statusCode ?? 500) >= 400) httpErrors += 1;
          }
        });
      }
    );
    req.on('error', () => {
      if (peakActive) httpErrors += 1;
    });
    req.write(body);
    req.end();
  };

  cfg.lobbyPingIndices.forEach((idx, i) => {
    const c = clients[idx];
    const pingStartDelay = (i * 10) % 2000;
    const httpStartDelay = Math.round((i * 2500) / Math.max(1, cfg.lobbyPingIndices.length));
    const t0 = setTimeout(() => {
      const pingIv = setInterval(() => {
        if (!peakActive || !c.connected) return;
        sendJson(c, { type: 'ws_ping', t: performance.now() });
      }, 2000);
      timers.push(pingIv);
    }, pingStartDelay);
    timers.push(t0);

    const t1 = setTimeout(() => {
      const httpIv = setInterval(() => {
        if (!peakActive) return;
        const mod = (i + Math.floor(performance.now() / 1000)) % 3;
        if (mod === 0) doHttpGet('/api/leaderboard');
        else if (mod === 1) doHttpGet('/api/landing-stats');
        else doHttpGet('/api/health');
      }, 2500);
      timers.push(httpIv);
    }, httpStartDelay);
    timers.push(t1);
  });

  // Periodic real guest signups (~3/sec) so liveOpsStore write coalescing & JSON serialization run under load
  cfg.httpGuestSignupIndices.forEach((_idx, i) => {
    const t0 = setTimeout(() => {
      const iv = setInterval(() => {
        if (!peakActive) return;
        doHttpGuestPost();
      }, 3000);
      timers.push(iv);
    }, 500 + i * 300);
    timers.push(t0);
  });

  // Wait for RESET_METRICS (after 2s live warmup) or STOP_PEAK -> send metrics -> close sockets cleanly
  process.on('message', (msg: { type: string }) => {
    if (msg?.type === 'RESET_METRICS') {
      disconnects = 0;
      wsErrors = 0;
      httpRequests = 0;
      httpErrors = 0;
      inboundClientPackets = 0;
      outboundClientPackets = 0;
      combatSyncReceived = 0;
      roomSnapshotsReceived = 0;
      attackEventsSent = 0;
      ultimatesSent = 0;
      pingLatenciesMs.length = 0;
      combatRelayLatenciesMs.length = 0;
      httpLatenciesMs.length = 0;
      workerEld.reset();
      process.send?.({ type: 'RESET_METRICS_ACK' });
    } else if (msg?.type === 'STOP_PEAK') {
      peakActive = false;
      for (const t of timers) {
        clearInterval(t as ReturnType<typeof setInterval>);
        clearTimeout(t as ReturnType<typeof setTimeout>);
      }
      const report: WorkerMetricsReport = {
        workerId: cfg.workerId,
        connectedNow: clients.filter((c) => c.connected && c.authed).length,
        targetClients: cfg.creds.length,
        activeCombatRooms,
        targetCombatRooms: cfg.combatRooms.length,
        disconnects,
        wsErrors,
        httpRequests,
        httpErrors,
        inboundClientPackets,
        outboundClientPackets,
        combatSyncReceived,
        roomSnapshotsReceived,
        attackEventsSent,
        ultimatesSent,
        pingLatenciesMs,
        combatRelayLatenciesMs,
        httpLatenciesMs,
        workerEldP95Ms: round2(workerEld.percentile(95) / 1e6),
      };
      workerEld.disable();
      process.send?.({ type: 'WORKER_REPORT', report });
    } else if (msg?.type === 'SHUTDOWN') {
      shuttingDown = true;
      httpAgent.destroy();
      for (const c of clients) {
        try {
          c.ws.terminate();
        } catch {
          // ignore
        }
      }
      process.exit(0);
    }
  });
}

// ==================== COORDINATOR (MAIN ENTRYPOINT) ====================

function buildWorkerConfigs(port: number, allCreds: UserCred[]): WorkerConfig[] {
  // 1,000 players across 4 workers (250 players each):
  // - 600 Active Combat Players across 285 Active Combat Rooms:
  //   * Worker 0 (250): 125 × 1v1 PvP rooms (250 players)
  //   * Worker 1 (250): 105 × 1v1 PvP rooms (210 players) + 20 × 2v2 Treasure Rush (40 players, 2h+2b)
  //   * Worker 2 (250): 5 × 2v2 Treasure Rush (10) + 15 × 3v3 Tag (45, 3h+1b) + 15 × Boss Raid (45, 3h) + 150 MM players
  //   * Worker 3 (250): 50 MM players + 200 Lobby/Ping/HTTP players (incl. 10 periodic guest signup triggers)
  const slice = (start: number, count: number) => allCreds.slice(start, start + count);

  // Worker 0: 125 × 1v1 rooms
  const w0Rooms: RoomAssignment[] = [];
  for (let i = 0; i < 125; i++) {
    w0Rooms.push({ mode: 'RANKED_1V1', memberIndices: [i * 2, i * 2 + 1] });
  }

  // Worker 1: 105 × 1v1 rooms + 20 × 2v2 rooms
  const w1Rooms: RoomAssignment[] = [];
  for (let i = 0; i < 105; i++) {
    w1Rooms.push({ mode: 'RANKED_1V1', memberIndices: [i * 2, i * 2 + 1] });
  }
  for (let i = 0; i < 20; i++) {
    const base = 210 + i * 2;
    w1Rooms.push({ mode: 'TREASURE_RUSH_2V2', memberIndices: [base, base + 1] });
  }

  // Worker 2: 5 × 2v2 (10) + 15 × 3v3 (45) + 15 × Boss Raid (45) = 100 combat + 150 MM (100 cycle, 50 pair)
  const w2Rooms: RoomAssignment[] = [];
  let cursor = 0;
  for (let i = 0; i < 5; i++) {
    w2Rooms.push({ mode: 'TREASURE_RUSH_2V2', memberIndices: [cursor, cursor + 1] });
    cursor += 2;
  }
  for (let i = 0; i < 15; i++) {
    w2Rooms.push({ mode: 'RANKED_TAG_3V3', memberIndices: [cursor, cursor + 1, cursor + 2] });
    cursor += 3;
  }
  for (let i = 0; i < 15; i++) {
    w2Rooms.push({ mode: 'COOP_BOSS_RAID', memberIndices: [cursor, cursor + 1, cursor + 2] });
    cursor += 3;
  }
  const w2MmCycle: number[] = [];
  for (let i = 100; i < 200; i++) w2MmCycle.push(i);
  const w2MmPair: number[] = [];
  for (let i = 200; i < 250; i++) w2MmPair.push(i);

  // Worker 3: 50 MM (20 cycle, 30 pair) + 200 Lobby/Ping/HTTP
  const w3MmCycle: number[] = [];
  for (let i = 0; i < 20; i++) w3MmCycle.push(i);
  const w3MmPair: number[] = [];
  for (let i = 20; i < 50; i++) w3MmPair.push(i);
  const w3LobbyPing: number[] = [];
  for (let i = 50; i < 250; i++) w3LobbyPing.push(i);
  const w3GuestSignups: number[] = [];
  for (let i = 50; i < 60; i++) w3GuestSignups.push(i);

  return [
    {
      workerId: 0,
      port,
      creds: slice(0, 250),
      combatRooms: w0Rooms,
      mmCycleIndices: [],
      mmPairIndices: [],
      lobbyPingIndices: [],
      httpGuestSignupIndices: [],
      rampBatchSize: 13,
      rampIntervalMs: 25,
    },
    {
      workerId: 1,
      port,
      creds: slice(250, 250),
      combatRooms: w1Rooms,
      mmCycleIndices: [],
      mmPairIndices: [],
      lobbyPingIndices: [],
      httpGuestSignupIndices: [],
      rampBatchSize: 13,
      rampIntervalMs: 25,
    },
    {
      workerId: 2,
      port,
      creds: slice(500, 250),
      combatRooms: w2Rooms,
      mmCycleIndices: w2MmCycle,
      mmPairIndices: w2MmPair,
      lobbyPingIndices: [],
      httpGuestSignupIndices: [],
      rampBatchSize: 13,
      rampIntervalMs: 25,
    },
    {
      workerId: 3,
      port,
      creds: slice(750, 250),
      combatRooms: [],
      mmCycleIndices: w3MmCycle,
      mmPairIndices: w3MmPair,
      lobbyPingIndices: w3LobbyPing,
      httpGuestSignupIndices: w3GuestSignups,
      rampBatchSize: 13,
      rampIntervalMs: 25,
    },
  ];
}

async function runCoordinator(): Promise<void> {
  const durationSec = Math.max(5, Number(parseArg('--duration=')) || 18);
  const label = parseArg('--label=') || '1000-CCU BENCHMARK';
  const jsonOut = parseArg('--json-out=');
  const profileServerOut = parseArg('--profile-server=');

  const tmpWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grandline-1000ccu-'));
  const tmpDataDir = path.join(tmpWorkDir, '.data');
  fs.mkdirSync(tmpDataDir, { recursive: true });

  const tsxBin = path.join(PROJECT_ROOT, 'node_modules', '.bin', 'tsx');
  const children: ChildProcess[] = [];

  const cleanup = async () => {
    const exitPromises = children.map(
      (ch) =>
        new Promise<void>((resolve) => {
          if (ch.exitCode !== null || ch.killed) {
            resolve();
            return;
          }
          const forceTo = setTimeout(() => {
            try {
              ch.kill('SIGKILL');
            } catch {
              // ignore
            }
            resolve();
          }, 2000);
          forceTo.unref();
          ch.once('exit', () => {
            clearTimeout(forceTo);
            resolve();
          });
          try {
            ch.send?.({ type: 'SHUTDOWN' });
          } catch {
            try {
              ch.kill('SIGTERM');
            } catch {
              // ignore
            }
          }
        })
    );
    await Promise.all(exitPromises);
    try {
      fs.rmSync(tmpWorkDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  };

  console.log(`\n====================================================================`);
  console.log(` GRAND BATTLE GROUNDS — ${label}`);
  console.log(` 1,000 Real Concurrent Online Players (600 Combat / 200 MM / 200 Lobby)`);
  console.log(` Isolated Data Dir: ${tmpDataDir}`);
  console.log(` Sustained Peak Window: ${durationSec}s`);
  console.log(`====================================================================`);

  try {
    // 1. Spawn isolated benchmark server child process
    const serverArgs = [__filename, '--role=server', '--users=1000'];
    if (profileServerOut) serverArgs.push(`--profile-server=${profileServerOut}`);
    const serverProc = spawn(tsxBin, serverArgs, {
      cwd: tmpWorkDir,
      env: { ...process.env, GRANDLINE_DATA_DIR: tmpDataDir },
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    children.push(serverProc);

    const { port, creds } = await new Promise<{ port: number; creds: UserCred[] }>(
      (resolve, reject) => {
        const to = setTimeout(() => reject(new Error('Server boot timeout')), 20_000);
        serverProc.on('message', (msg: { type: string; port?: number; creds?: UserCred[] }) => {
          if (msg?.type === 'SERVER_READY' && msg.port && msg.creds) {
            clearTimeout(to);
            resolve({ port: msg.port, creds: msg.creds });
          }
        });
        serverProc.on('exit', (code) => {
          clearTimeout(to);
          reject(new Error(`Server exited early with code ${code}`));
        });
      }
    );

    console.log(`[1/4] Isolated server booted on 127.0.0.1:${port} (1,000 accounts seeded)`);

    // 2. Spawn 4 client worker processes (250 WS sockets each = 1,000 CCU)
    const workerConfigs = buildWorkerConfigs(port, creds);
    const workerProcs: ChildProcess[] = [];
    const rampStartMs = performance.now();

    const readyPromises = workerConfigs.map((wCfg) => {
      const proc = spawn(tsxBin, [__filename, '--role=worker'], {
        cwd: PROJECT_ROOT,
        stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
      });
      children.push(proc);
      workerProcs.push(proc);

      return new Promise<{ workerId: number; connected: number; activeCombatRooms: number }>(
        (resolve, reject) => {
          const to = setTimeout(
            () => reject(new Error(`Worker ${wCfg.workerId} ready timeout`)),
            45_000
          );
          proc.on(
            'message',
            (msg: {
              type: string;
              workerId?: number;
              connected?: number;
              activeCombatRooms?: number;
            }) => {
              if (msg?.type === 'WORKER_READY') {
                clearTimeout(to);
                resolve({
                  workerId: msg.workerId ?? wCfg.workerId,
                  connected: msg.connected ?? 0,
                  activeCombatRooms: msg.activeCombatRooms ?? 0,
                });
              }
            }
          );
          proc.on('exit', (code) => {
            clearTimeout(to);
            reject(new Error(`Worker ${wCfg.workerId} exited early with code ${code}`));
          });
          proc.send({ type: 'INIT_WORKER', config: wCfg });
        }
      );
    });

    const readyStats = await Promise.all(readyPromises);
    const rampElapsedSec = round2((performance.now() - rampStartMs) / 1000);
    const totalConnectedAtStart = readyStats.reduce((s, r) => s + r.connected, 0);
    const totalActiveRoomsAtStart = readyStats.reduce((s, r) => s + r.activeCombatRooms, 0);
    console.log(
      `[2/4] Ramp-up complete in ${rampElapsedSec}s — ${totalConnectedAtStart}/1000 CCU authenticated, ${totalActiveRoomsAtStart}/285 combat rooms ACTIVE`
    );

    // Start full 1,000-CCU traffic for 2s live JIT warmup, then reset server + worker histograms for the sustained peak measurement window!
    for (const wp of workerProcs) {
      wp.send({ type: 'START_PEAK' });
    }
    await sleep(2_000);
    await Promise.all([
      new Promise<void>((resolve) => {
        const onMsg = (msg: { type: string }) => {
          if (msg?.type === 'RESET_PEAK_ACK') {
            serverProc.off('message', onMsg);
            resolve();
          }
        };
        serverProc.on('message', onMsg);
        serverProc.send({ type: 'RESET_PEAK' });
      }),
      ...workerProcs.map(
        (wp) =>
          new Promise<void>((resolve) => {
            const onMsg = (msg: { type: string }) => {
              if (msg?.type === 'RESET_METRICS_ACK') {
                wp.off('message', onMsg);
                resolve();
              }
            };
            wp.on('message', onMsg);
            wp.send({ type: 'RESET_METRICS' });
          })
      ),
    ]);
    console.log(
      `[3/4] Running sustained ${durationSec}s peak load (12,000+ combat pkts/s + MM churn + 200 pings + HTTP)...`
    );

    await sleep(durationSec * 1000);

    // 4. Stop peak and collect reports from all workers + server
    const workerReportPromises = workerProcs.map(
      (wp) =>
        new Promise<WorkerMetricsReport>((resolve, reject) => {
          const to = setTimeout(() => reject(new Error('Worker report timeout')), 15_000);
          const onMsg = (msg: { type: string; report?: WorkerMetricsReport }) => {
            if (msg?.type === 'WORKER_REPORT' && msg.report) {
              clearTimeout(to);
              wp.off('message', onMsg);
              resolve(msg.report);
            }
          };
          wp.on('message', onMsg);
          wp.send({ type: 'STOP_PEAK' });
        })
    );

    const serverReportPromise = new Promise<ServerMetricsSnapshot>((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('Server metrics timeout')), 15_000);
      const onMsg = (msg: { type: string; snapshot?: ServerMetricsSnapshot }) => {
        if (msg?.type === 'METRICS_REPORT' && msg.snapshot) {
          clearTimeout(to);
          serverProc.off('message', onMsg);
          resolve(msg.snapshot);
        }
      };
      serverProc.on('message', onMsg);
      serverProc.send({ type: 'COLLECT_METRICS' });
    });

    const [workerReports, serverMetrics] = await Promise.all([
      Promise.all(workerReportPromises),
      serverReportPromise,
    ]);

    // Aggregate all client metrics
    const allPings: number[] = [];
    const allRelays: number[] = [];
    const allHttp: number[] = [];

    let connectedEnd = 0;
    let disconnects = 0;
    let clientWsErrors = 0;
    let clientHttpReqs = 0;
    let clientHttpErrors = 0;
    let combatSyncRx = 0;
    let roomSnapshotsRx = 0;
    let attacksSent = 0;
    let ultsSent = 0;
    let maxWorkerEldP95 = 0;

    for (const r of workerReports) {
      connectedEnd += r.connectedNow;
      disconnects += r.disconnects;
      clientWsErrors += r.wsErrors;
      clientHttpReqs += r.httpRequests;
      clientHttpErrors += r.httpErrors;
      combatSyncRx += r.combatSyncReceived;
      roomSnapshotsRx += r.roomSnapshotsReceived;
      attacksSent += r.attackEventsSent;
      ultsSent += r.ultimatesSent;
      if (r.workerEldP95Ms > maxWorkerEldP95) maxWorkerEldP95 = r.workerEldP95Ms;
      for (const v of r.pingLatenciesMs) allPings.push(v);
      for (const v of r.combatRelayLatenciesMs) allRelays.push(v);
      for (const v of r.httpLatenciesMs) allHttp.push(v);
    }

    allPings.sort((a, b) => a - b);
    allRelays.sort((a, b) => a - b);
    allHttp.sort((a, b) => a - b);

    const durSec = serverMetrics.durationMs / 1000;
    const inboundPps = Math.round(serverMetrics.inboundPackets / durSec);
    const outboundPps = Math.round(serverMetrics.outboundPackets / durSec);
    const inboundMbps = round2((serverMetrics.inboundBytes * 8) / (durSec * 1_000_000));
    const outboundMbps = round2((serverMetrics.outboundBytes * 8) / (durSec * 1_000_000));

    const summary = {
      label,
      rampElapsedSec,
      durationSec: round2(durSec),
      connectedCcu: `${connectedEnd}/1000`,
      serverConnectedSockets: serverMetrics.onlineMetrics.connectedSockets,
      activeCombatRooms: totalActiveRoomsAtStart,
      serverActiveRoomsEnd: serverMetrics.onlineMetrics.activeRooms,
      disconnects,
      errors: clientWsErrors + serverMetrics.wsErrors + clientHttpErrors + serverMetrics.httpErrors,
      inboundPacketsPerSec: inboundPps,
      outboundPacketsPerSec: outboundPps,
      inboundMbps,
      outboundMbps,
      combatSyncRxPerSec: Math.round(combatSyncRx / durSec),
      roomSnapshotsRxPerSec: Math.round(roomSnapshotsRx / durSec),
      attacksSent,
      ultsSent,
      serverEldMs: {
        p50: serverMetrics.eldP50Ms,
        p95: serverMetrics.eldP95Ms,
        p99: serverMetrics.eldP99Ms,
        max: serverMetrics.eldMaxMs,
        rampMax: serverMetrics.rampEldMaxMs,
      },
      wsPingRttMs: {
        samples: allPings.length,
        p50: round2(percentile(allPings, 50)),
        p95: round2(percentile(allPings, 95)),
        p99: round2(percentile(allPings, 99)),
        max: round2(percentile(allPings, 100)),
      },
      combatRelayMs: {
        samples: allRelays.length,
        p50: round2(percentile(allRelays, 50)),
        p95: round2(percentile(allRelays, 95)),
        p99: round2(percentile(allRelays, 99)),
        max: round2(percentile(allRelays, 100)),
      },
      httpApiMs: {
        samples: allHttp.length,
        p50: round2(percentile(allHttp, 50)),
        p95: round2(percentile(allHttp, 95)),
        p99: round2(percentile(allHttp, 99)),
      },
      memoryMb: {
        peakRss: serverMetrics.peakRssMb,
        peakHeapUsed: serverMetrics.peakHeapUsedMb,
        endRss: serverMetrics.endRssMb,
        endHeapUsed: serverMetrics.endHeapUsedMb,
      },
      serverCpuPct: serverMetrics.cpuPct,
      totalUsersInStore: serverMetrics.totalUsersInStore,
      maxClientWorkerEldP95Ms: maxWorkerEldP95,
    };

    console.log(`\n[4/4] ==================== TELEMETRY REPORT (${label}) ====================`);
    console.log(
      `  Connected CCU        : ${summary.connectedCcu} (server sees ${summary.serverConnectedSockets}) | Disconnects: ${summary.disconnects} | Errors: ${summary.errors}`
    );
    console.log(
      `  Active Rooms         : ${summary.activeCombatRooms} combat rooms (${summary.serverActiveRoomsEnd} total incl. MM/draft) | Ramp: ${summary.rampElapsedSec}s`
    );
    console.log(
      `  Throughput (Server)  : IN ${summary.inboundPacketsPerSec.toLocaleString()}/s (${summary.inboundMbps} Mbps) | OUT ${summary.outboundPacketsPerSec.toLocaleString()}/s (${summary.outboundMbps} Mbps)`
    );
    console.log(
      `  Outbound Breakdown   : combat_sync ${summary.combatSyncRxPerSec.toLocaleString()}/s | room_snapshot ${summary.roomSnapshotsRxPerSec.toLocaleString()}/s | Attacks: ${summary.attacksSent} | Ults: ${summary.ultsSent}`
    );
    console.log(
      `  Server Event Loop    : p50=${summary.serverEldMs.p50}ms | p95=${summary.serverEldMs.p95}ms | p99=${summary.serverEldMs.p99}ms | max=${summary.serverEldMs.max}ms (rampMax=${summary.serverEldMs.rampMax}ms)`
    );
    console.log(
      `  ws_ping -> ws_pong   : p50=${summary.wsPingRttMs.p50}ms | p95=${summary.wsPingRttMs.p95}ms | p99=${summary.wsPingRttMs.p99}ms | max=${summary.wsPingRttMs.max}ms (n=${summary.wsPingRttMs.samples})`
    );
    console.log(
      `  PvP Combat Relay     : p50=${summary.combatRelayMs.p50}ms | p95=${summary.combatRelayMs.p95}ms | p99=${summary.combatRelayMs.p99}ms | max=${summary.combatRelayMs.max}ms (n=${summary.combatRelayMs.samples})`
    );
    console.log(
      `  HTTP API Latency     : p50=${summary.httpApiMs.p50}ms | p95=${summary.httpApiMs.p95}ms | p99=${summary.httpApiMs.p99}ms (n=${summary.httpApiMs.samples}, errs=${clientHttpErrors + serverMetrics.httpErrors})`
    );
    console.log(
      `  Server Memory / CPU  : Peak RSS=${summary.memoryMb.peakRss} MB | Peak Heap=${summary.memoryMb.peakHeapUsed} MB | CPU=${summary.serverCpuPct}% | Users=${summary.totalUsersInStore}`
    );
    console.log(
      `  Client Worker Health : Max Worker ELD p95=${summary.maxClientWorkerEldP95Ms}ms`
    );
    console.log(`====================================================================\n`);

    if (jsonOut) {
      fs.writeFileSync(jsonOut, JSON.stringify(summary, null, 2), 'utf8');
    }

    const targetsPassed =
      connectedEnd === 1000 &&
      disconnects === 0 &&
      summary.errors === 0 &&
      summary.serverEldMs.p95 <= 20 &&
      summary.wsPingRttMs.p95 <= 25 &&
      summary.combatRelayMs.p95 <= 25;
    console.log(
      `  TARGET CHECK (1000 CCU, 0 errs, ELD p95<=20ms, Ping p95<=25ms, Relay p95<=25ms): ${
        targetsPassed ? 'PASS' : 'NEEDS OPTIMIZATION'
      }\n`
    );
  } finally {
    await cleanup();
  }
}

const role = parseArg('--role=');
if (role === 'server') {
  runServerRole().catch((err) => {
    console.error('[ServerRole] Fatal:', err);
    process.exit(1);
  });
} else if (role === 'worker') {
  runWorkerRole().catch((err) => {
    console.error('[WorkerRole] Fatal:', err);
    process.exit(1);
  });
} else {
  runCoordinator().catch((err) => {
    console.error('[Coordinator] Fatal:', err);
    process.exit(1);
  });
}
