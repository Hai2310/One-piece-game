// Only operator-controlled aliases of the SAME realtime hub. A room lives in one process.
// Probe the game protocol before sending credentials. Keep the winning TLS connection.
export function selectGameRoute(primary: string, runtimeRoutes = ''): Promise<WebSocket | null> | null {
  const configured = runtimeRoutes || (import.meta as ImportMeta & {env?:Record<string,string>}).env?.VITE_GAME_WS_ROUTES;
  if (!configured || !primary.startsWith('wss:')) return null;
  const urls = new Set([primary]);
  for (const value of configured.split(',')) {
    try {
      const url = new URL(value.trim());
      if (url.protocol === 'wss:' && url.pathname === '/ws' && !url.username && !url.password &&
          !url.search && !url.hash) urls.add(url.href);
    } catch { continue; }
    if (urls.size >= 3) break;
  }
  if (urls.size === 1) return null;
  return new Promise(resolve => {
    const sockets: WebSocket[] = [];
    const scores = new Map<WebSocket, number>();
    let left = urls.size;
    let done = false;
    let grace: number | undefined;
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(grace);
      let best: WebSocket | null = null;
      let min = Infinity;
      for (const s of sockets) {
        const score = scores.get(s);
        if (s.readyState === WebSocket.OPEN && score !== undefined && score < min) {
          best = s;
          min = score;
        }
      }
      for (const s of sockets) {
        s.onopen = s.onclose = s.onmessage = s.onerror = null;
        if (s !== best) s.close();
      }
      resolve(best);
    }
    const timer = window.setTimeout(finish, 1250);
    for (const url of urls) {
      let s: WebSocket;
      try { s = new WebSocket(url); }
      catch { if (--left === 0) finish(); continue; }
      sockets.push(s);
      const samples: number[] = [];
      let sent = 0;
      function probe() {
        sent = performance.now();
        s.send(JSON.stringify({ type: 'ws_ping', t: sent }));
      }
      function complete() {
        s.onclose = s.onmessage = null;
        if (--left === 0) finish();
      }
      s.onopen = probe;
      s.onclose = complete;
      s.onmessage = event => {
        if (s.readyState !== WebSocket.OPEN) return;
        let reply;
        try { reply = JSON.parse(event.data); } catch { return; }
        if (reply?.type !== 'ws_pong' || reply.t !== sent) return;
        samples.push(performance.now() - sent);
        if (samples.length < 3) return probe();
        scores.set(s, samples.sort((a,b) => a-b)[1]);
        // A dead remote gateway must not delay a fast local connection by the entire timeout.
        grace ??= window.setTimeout(finish, 200);
        complete();
      };
    }
  });
}
