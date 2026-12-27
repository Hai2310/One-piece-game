import { createServer } from 'node:http';
import { attachRealtimeHub, getRealtimePressure } from './rooms.ts';
import { RegionalWorker } from './regionMatches.ts';

const key = process.env.GRANDLINE_MATCH_KEY;
const region = process.env.GRANDLINE_REGION;
const capacity = Number(process.env.REGION_CAPACITY || 8);
if (!key || key.length < 32 || !region || !Number.isSafeInteger(capacity) || capacity < 1) {
  throw new Error('Missing regional node configuration');
}
const worker = new RegionalWorker(key, capacity);
const http = createServer((req, res) => {
  if (req.method !== 'GET' || (req.url !== '/api/region-ping' && req.url !== '/api/health')) {
    res.writeHead(404).end();
    return;
  }
  const { reducedRate, tickP95Ms } = getRealtimePressure();
  const ready = !reducedRate && worker.occupancy < capacity;
  res.writeHead(!ready && req.url !== '/api/health' ? 503 : 200, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify({ region, ready, rooms:worker.occupancy, capacity, tickP95Ms }));
});
attachRealtimeHub(http, worker);
http.listen(Number(process.env.PORT || 3191), '127.0.0.1');
