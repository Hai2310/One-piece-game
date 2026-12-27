// Time application-layer replies after TLS setup, just like the in-game HUD.
// Probe sockets are unauthenticated and always close, even on partial failure.
export function sampleSocket(url: string): Promise<number | null> {
  return new Promise(resolve => {
    let ws: WebSocket;
    try { ws = new WebSocket(url); } catch { return resolve(null); }
    const times: number[] = [];
    let sent = 0;
    const timer = setTimeout(() => finish(null), 3000);
    function finish(value: number | null) {
      clearTimeout(timer);
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      ws.close();
      resolve(value);
    }
    function ping() {
      sent = performance.now();
      ws.send(JSON.stringify({type:'ws_ping', t:sent}));
    }
    ws.onopen = ping;
    ws.onerror = ws.onclose = () => finish(null);
    ws.onmessage = e => {
      if (ws.readyState !== WebSocket.OPEN) return;
      let msg;
      try { msg = JSON.parse(e.data); } catch { return finish(null); }
      if (msg?.type !== 'ws_pong' || msg.t !== sent) return;
      const arrival = e.timeStamp >= sent && e.timeStamp <= performance.now() ? e.timeStamp : performance.now();
      times.push(arrival - sent);
      if (times.length < 3) return ping();
      finish(Math.max(1, Math.round(times.sort((a,b) => a-b)[1])));
    };
  });
}

export type Destinations = [string,string][];
export async function sampleRoutes(destinations:Destinations) {
  const samples = await Promise.all(destinations.map(async ([name,url]) => [name, await sampleSocket(url)] as const));
  const rtt: Record<string,number> = {};
  for (const [name,ms] of samples) if (ms !== null && ms <= 999) rtt[name] = ms;
  return rtt;
}
