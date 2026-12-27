import { randomBytes } from 'node:crypto';
import { WebSocket } from 'ws';
import type { ActiveRoom, ConnectedClient } from './rooms.ts';
import type { MobaMatchSimulation } from './mobaSimulation.ts';
import type { ServerWsPacket } from '../../shared/protocol.ts';

export type Score = Pick<MobaMatchSimulation['heroes'][number],
  'uid'|'team'|'kills'|'deaths'|'assists'|'towerDamage'|'heroDamage'|'abandoned'|'gold'> &
  { damage: number; maxCombo: number } &
  /** For the table after the match; a node of an older version leaves them out. */
  Partial<Pick<MobaMatchSimulation['heroes'][number], 'damageTaken'|'cs'|'level'|'items'|'formIndex'>>;

type NodeInfo = { region: string; url: string; key: string };
type PingReport = { at: number; rtt: Record<string, number> };
export type RegionalLink = { rejoin(uid: string): void; close(): void };
export type { PingReport };

export const regionCounters = { started: 0, completed: 0, fallback: 0, interrupted: 0 };
export function matchNodes(): NodeInfo[] {
  const result: NodeInfo[] = [];
  try {
    for (const [region, raw] of Object.entries(JSON.parse(process.env.GRANDLINE_MATCH_NODES || '{}'))) {
      if (!/^[a-z][a-z0-9-]{1,23}$/.test(region) || region === 'home' || typeof raw !== 'string') continue;
      const key = process.env['GRANDLINE_MATCH_KEY_' + region.toUpperCase().replaceAll('-', '_')];
      if (!key || key.length < 32) continue;
      const u = new URL(raw);
      if (u.protocol !== 'wss:' || u.pathname !== '/ws' || u.username || u.password || u.search || u.hash) continue;
      result.push({ region, url: u.href, key });
      if (result.length === 8) break;
    }
  } catch { console.warn('Invalid GRANDLINE_MATCH_NODES'); }
  return result;
}

// A slow player counts more than a small improvement for the other nine.
// A missing sample, old client or disconnected human rules out moving the room.
export function commonRegion(nodes: NodeInfo[], reports: (PingReport | undefined)[], now: number) {
  if (!reports.length || !nodes.length || reports.some(r => !r || now - r.at > 300_000)) return;
  const score = (region: string) => {
    let worst = 0, sum = 0;
    for (const report of reports) {
      const ms = report!.rtt[region];
      if (!Number.isFinite(ms) || ms < 1 || ms > 999) return Infinity;
      worst = Math.max(worst, ms);
      sum += ms;
    }
    return worst * 0.75 + sum / reports.length * 0.25;
  };
  let best = score('home') - 8;
  if (!Number.isFinite(best)) return;
  let choice: NodeInfo | undefined;
  for (const node of nodes) {
    const cost = score(node.region);
    if (cost < best) { choice = node; best = cost; }
  }
  return choice;
}

function send(ws: WebSocket, data: unknown) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function watch(ws: WebSocket) {
  let alive = true;
  ws.on('pong', () => { alive = true; });
  const timer = setInterval(() => {
    if (!alive) return ws.terminate();
    if (ws.readyState === WebSocket.OPEN) {
      alive = false;
      ws.ping();
    }
  }, 8000);
  timer.unref();
  ws.once('close', () => clearInterval(timer));
  ws.on('error', () => ws.terminate());
}

// The control socket is scoped to one match. Account sessions never cross it.
// Only the home server can commit a reservation or settle rewards.
export function reserveMatch(node: NodeInfo, room: ActiveRoom, payload: unknown, hooks: {
  deliver(uid: string, msg: ServerWsPacket): void;
  fallback(): void;
  started(): void;
  interrupted(): void;
  settle(winner: 1|2, stats: Score[], invalid: boolean): void;
}): RegionalLink {
  let state: 'waiting'|'running'|'done' = 'waiting';
  const ws = new WebSocket(node.url, {
    headers: { Authorization: 'Bearer ' + node.key },
    handshakeTimeout: 2600, perMessageDeflate: false, maxPayload: 32_768,
  });
  watch(ws);
  function close() {
    state = 'done';
    clearTimeout(deadline);
    ws.close();
  }
  function fail() {
    if (state === 'done') return;
    const running = state === 'running';
    close();
    if (running) { regionCounters.interrupted++; hooks.interrupted(); }
    else { regionCounters.fallback++; hooks.fallback(); }
  }
  const deadline = setTimeout(fail, 6000);
  ws.on('close', fail);
  ws.once('open', () => send(ws, { type:'reserve', version:1, room:payload }));
  ws.on('message', raw => {
    if (state === 'done') return;
    let body;
    try { body = JSON.parse(raw.toString()); } catch { return fail(); }
    if (body?.matchId !== room.matchId) return fail();
    if (body.type === 'seat') {
      if (typeof body.ticket !== 'string' || !room.participantByUid.has(body.uid)) return fail();
      hooks.deliver(body.uid, { type:'region_join', region:node.region, url:node.url,
        ticket:body.ticket, roomCode:room.roomCode });
    } else if (body.type === 'ready' && state === 'waiting') {
      state = 'running';
      clearTimeout(deadline);
      regionCounters.started++;
      hooks.started();
      send(ws, {type:'start'});
    } else if (body.type === 'result' && state === 'running') {
      const scores: Score[] = body.scores;
      if (![1,2].includes(body.winner) || !Array.isArray(scores) || scores.length !== 10 ||
          new Set(scores.map(s => s?.uid)).size !== 10 ||
          scores.some(s => !s || room.participantByUid.get(s.uid)?.team !== s.team ||
            ![s.kills,s.deaths,s.assists,s.towerDamage,s.heroDamage,s.gold,s.damage,s.maxCombo]
              .every(n => Number.isFinite(n) && n >= 0))) return fail();
      for (const s of scores) {
        for (const key of ['damageTaken','cs','level','formIndex'] as const) {
          if (!Number.isFinite(s[key]) || Number(s[key]) < 0) delete s[key];
        }
        s.items = Array.isArray(s.items) ? s.items.filter(id => typeof id === 'string').slice(0, 12) : [];
      }
      close();
      regionCounters.completed++;
      hooks.settle(body.winner, scores, Boolean(body.invalid));
    } else fail();
  });
  return { close, rejoin(uid) { send(ws, {type:'rejoin',uid}); } };
}

interface WorkerHooks {
  start(room: ActiveRoom): void;
  bind(room: ActiveRoom, uid: string, client: ConnectedClient, reconnect: boolean): void;
  release(room: ActiveRoom): void;
}

// This process has no account endpoints. A seat token grants access to a single
// place in one reserved match, expires in seconds and is consumed on first use.
export class RegionalWorker {
  private claims = new Map<string, {expires:number; enter(c:ConnectedClient):void}>();
  private reserved = new Set<string>();
  constructor(readonly key: string, readonly capacity: number) {}
  get occupancy() { return this.reserved.size; }

  claim(ticket: unknown, c: ConnectedClient) {
    if (typeof ticket !== 'string' || c.uid) return false;
    const seat = this.claims.get(ticket);
    this.claims.delete(ticket);
    if (!seat || Date.now() > seat.expires) return false;
    seat.enter(c);
    return true;
  }

  accept(ws: WebSocket, hooks: WorkerHooks) {
    watch(ws);
    let room: ActiveRoom | undefined;
    let running = false;
    let ready = false;
    const tickets = new Map<string,string>();
    const deadline = setTimeout(() => ws.terminate(), 9000);
    const ttl = setTimeout(() => ws.terminate(), 31 * 60_000);
    const issue = (target: ActiveRoom, uid: string) => {
      const p = target.participantByUid.get(uid);
      if (!p || p.isBot) return;
      const ticket = randomBytes(32).toString('base64url');
      this.claims.delete(tickets.get(uid) ?? '');
      tickets.set(uid, ticket);
      this.claims.set(ticket, {
        expires: Date.now() + 12000,
        enter: client => {
          hooks.bind(target, uid, client, running);
          if (!ready && target.participants.every(p => p.isBot || p.client?.ws.readyState === WebSocket.OPEN)) {
            ready = true;
            send(ws, {type:'ready', matchId:target.matchId});
          }
        },
      });
      send(ws, {type:'seat', uid, ticket, matchId:target.matchId});
    };
    ws.once('close', () => {
      clearTimeout(deadline);
      clearTimeout(ttl);
      for (const ticket of tickets.values()) this.claims.delete(ticket);
      if (!room) return;
      this.reserved.delete(room.roomCode);
      for (const p of room.participants) p.client?.ws.close(1000);
      if (running) hooks.release(room);
    });
    ws.on('message', raw => {
      try {
        const body = JSON.parse(raw.toString());
        if (body.type === 'reserve' && body.version === 1 && !room) {
          const r: ActiveRoom = body.room;
          if (this.occupancy >= this.capacity || this.reserved.has(r.roomCode) || !r.roomCode ||
              r.mode !== 'RANKED_3V3' || r.participants.length !== 10 ||
              new Set(r.participants.map(p => p.uid)).size !== 10) return ws.terminate();
          r.participantByUid = new Map(r.participants.map(p => [p.uid,p]));
          this.reserved.add(r.roomCode);
          room = r;
          r.workerResult = winner => {
            const scores: Score[] = r.mobaSim!.heroes.map(h => {
              const actor = r.participantByUid.get(h.uid)!.actor;
              return {uid:h.uid,team:h.team,kills:h.kills,deaths:h.deaths,assists:h.assists,
                towerDamage:h.towerDamage,heroDamage:h.heroDamage,gold:h.gold,abandoned:h.abandoned,
                damage:actor.damageDealt,maxCombo:actor.maxCombo,
                damageTaken:h.damageTaken,cs:h.cs,level:h.level,formIndex:h.formIndex,items:[...h.items]};
            });
            send(ws, {type:'result', matchId:r.matchId, winner, scores, invalid:r.rankedInvalidated});
          };
          for (const p of r.participants) if (!p.isBot) issue(r,p.uid);
        } else if (body.type === 'start' && room && ready && !running) {
          running = true;
          clearTimeout(deadline);
          hooks.start(room);
        } else if (body.type === 'rejoin' && room) issue(room,body.uid);
        else ws.terminate();
      } catch { ws.terminate(); }
    });
  }
}
