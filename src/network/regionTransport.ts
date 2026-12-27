import { sampleRoutes, type Destinations } from './regionProbe';
import type { ClientWsPacket, ServerWsPacket } from '../../shared/protocol';

type Join = Extract<ServerWsPacket,{type:'region_join'}>;

// Keep slow GPU startup and asset decoding on the main thread out of the RTT samples.
export function measureRoutes(destinations: Destinations): Promise<Record<string, number>> {
  if (typeof Worker === 'undefined') return sampleRoutes(destinations);
  let worker: Worker;
  try {
    worker = new Worker(new URL('./regionProbe.worker.ts', import.meta.url), { type: 'module' });
  } catch { return sampleRoutes(destinations); }
  return new Promise(resolve => {
    const timeout = setTimeout(() => finish({}), 5000);
    function finish(result: Record<string,number> | Promise<Record<string,number>>) {
      clearTimeout(timeout);
      worker.terminate();
      resolve(result);
    }
    worker.onmessage = e => finish(e.data);
    worker.onerror = () => finish(sampleRoutes(destinations));
    worker.postMessage(destinations);
  });
}

export class RegionTransport {
  private nodes: Record<string,string> = {};
  private lastProbe = -Infinity;
  private nextRetry?: ReturnType<typeof setTimeout>;
  private current?: WebSocket;
  private code?: string;
  private playing = false;
  private attempts = 0;

  constructor(private home: () => WebSocket | null,
    private deliver: (packet:ServerWsPacket, arrival:number) => void,
    private reset: () => void) {}

  private control(packet:ClientWsPacket) {
    const ws = this.home();
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(packet));
  }

  configure(nodes: Record<string,string>) {
    this.nodes = nodes;
    this.lastProbe = -Infinity;
  }

  probe() {
    const home = this.home();
    if (!home || this.current || !Object.keys(this.nodes).length ||
        performance.now()-this.lastProbe < 60_000) return;
    this.lastProbe = performance.now();
    const destinations = Object.entries({home:home.url, ...this.nodes});
    void measureRoutes(destinations).then(rtt => {
      if (this.home() === home) this.control({ type:'region_rtt', rtt });
    });
  }

  get gameSocket() { return this.playing ? this.current : this.home(); }

  stop(roomCode?:string) {
    if (roomCode && this.code !== roomCode) return;
    const previous = this.current;
    this.current = undefined;
    this.code = undefined;
    this.playing = false;
    this.attempts = 0;
    clearTimeout(this.nextRetry);
    previous?.close();
    if (previous) this.reset();
  }

  join(seat: Join) {
    if (!seat.url.startsWith('wss://')) return;
    clearTimeout(this.nextRetry);
    const previous = this.current;
    let ws: WebSocket;
    try { ws = new WebSocket(seat.url); } catch { return; }
    this.current = ws;
    this.code = seat.roomCode;
    previous?.close();
    const deadline = setTimeout(() => ws.close(), 7500);
    ws.onopen = () => {
      if (ws === this.current) ws.send(JSON.stringify({type:'region_enter', ticket:seat.ticket}));
    };
    ws.onmessage = e => {
      if (ws !== this.current) return;
      let packet: ServerWsPacket;
      try { packet = JSON.parse(e.data); } catch { return; }
      if (packet.type === 'match_start' && packet.roomCode === seat.roomCode) {
        clearTimeout(deadline);
        const resumed = this.playing;
        this.playing = true;
        this.attempts = 0;
        this.reset();
        if (resumed) return;
      } else if (!this.playing || !(packet.type.startsWith('moba_') ||
          ['ws_pong','combat_sync','error_notice','room_snapshot'].includes(packet.type))) return;
      this.deliver(packet,e.timeStamp);
    };
    ws.onclose = () => {
      clearTimeout(deadline);
      if (this.current !== ws) return;
      this.current = undefined;
      const retry = () => {
        if (this.code !== seat.roomCode || this.current) return;
        this.control({type:'region_retry', roomCode:seat.roomCode});
        this.nextRetry = setTimeout(retry, Math.min(8000, 1200 * 2 ** Math.min(3, this.attempts++)));
      };
      this.nextRetry = setTimeout(retry, 300 + Math.random() * 300);
    };
  }
}
