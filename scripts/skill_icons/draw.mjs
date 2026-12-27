/**
 * Draws the pictures of jobs.json with the models of the game.
 *   node scripts/skill_icons/draw.mjs [ids or beginnings …]     zoro_2   luffy_y   shop_scroll   (nothing = all)
 *   MISSING=1  leaves out pictures that are already in the working folder
 *   PART=0/2   draws one half, so two runs can share the work (each needs about 1.7 GB)
 *   CHROME=…   a Chrome or chrome-headless-shell (default: the one Playwright installed)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { createServer, loadConfigFromFile, mergeConfig } from 'vite';
import { HERE, ROOT, WORK } from './paths.mjs';

const only = process.argv.slice(2), out = path.join(WORK, 'out');
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number);
const LIB = ['studio', 'photo', 'glfx', 'vec', 'art', 'hero', 'comp', 'views', 'beast', 'rec', 'hand', 'base', 'stock'];
const PAGE_LIMIT = 26; // forms one page can hold before its memory gets short
const began = Date.now(), log = (...a) => console.log(`${((Date.now() - began) / 1000).toFixed(0)}s`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let jobs = JSON.parse(fs.readFileSync(path.join(WORK, 'jobs.json'), 'utf8'));
if (only.length) jobs = jobs.filter((j) => only.some((w) => j.id === w || j.id.startsWith(w)));
if (process.env.MISSING) jobs = jobs.filter((j) => !fs.existsSync(path.join(out, `${j.id}.webp`)));
jobs.sort((a, b) => (a.h === b.h ? a.t - b.t : a.h < b.h ? -1 : 1));
const heroes = [...new Set(jobs.map((j) => j.h))];
jobs = jobs.filter((j) => heroes.indexOf(j.h) % parts === part);
log(jobs.length, 'pictures →', out);
if (!jobs.length) process.exit(0);

// The game from source, with its engine and its copy of three.js within reach of the page.
const { config } = await loadConfigFromFile({ command: 'serve', mode: 'development' }, path.join(ROOT, 'vite.config.ts'));
config.plugins = config.plugins.flat(3).filter((p) => p && p.name !== 'copy-unbundled-src-assets' && p.name !== 'grandline-skill-guide');
config.plugins.unshift({
  name: 'icon-hook', enforce: 'pre',
  transform(code, id) {
    if (!id.split('?')[0].endsWith('/src/game/GameEngine.ts')) return;
    const mark = '    installHiddenSubtreeSkip();';
    if (!code.includes(mark)) throw new Error('GameEngine.ts has changed: the mark for the picture hook is gone');
    return code.replace(mark, `${mark} (window as any).__engine = this; (window as any).__THREE_NS = THREE;`);
  },
});
const port = 3060 + part;
const server = await createServer({
  ...mergeConfig(config, {
    cacheDir: path.join(WORK, `vite-${part}`), define: { 'import.meta.env.VITE_ORIGINAL_HEROES': '"0"' },
    server: { port, strictPort: true, hmr: false, watch: null, host: '127.0.0.1', proxy: undefined },
  }), root: ROOT, configFile: false, logLevel: 'error',
});
await server.listen();

const findChrome = () => {
  const dir = path.join(os.homedir(), '.cache/ms-playwright');
  const shells = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => d.startsWith('chromium_headless_shell-')).sort() : [];
  for (const d of shells.reverse()) for (const sub of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell']) if (fs.existsSync(path.join(dir, d, sub))) return path.join(dir, d, sub);
  throw new Error('No Chrome found: set CHROME, or run "npx playwright install chromium-headless-shell"');
};
const chromePath = process.env.CHROME || findChrome();

async function openPage() {
  const profile = fs.mkdtempSync(path.join(WORK, 'chrome-')), control = 9560 + part;
  const chrome = spawn(chromePath, ['--password-store=basic', '--no-first-run', `--user-data-dir=${profile}`, `--remote-debugging-port=${control}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=640,480', 'about:blank'], { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 80 && !target; i++) { await sleep(250); target = await fetch(`http://127.0.0.1:${control}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => undefined); }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl, { maxPayload: 1 << 30, perMessageDeflate: false });
  await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });
  let n = 0; const waiting = new Map();
  ws.on('message', (m) => { const d = JSON.parse(m); const w = waiting.get(d.id); if (!w) return; waiting.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); });
  const send = (method, params = {}) => new Promise((res, rej) => { waiting.set(++n, [res, rej]); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 600)); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  // The page reports a usual graphics card (the game lowers its quality for software drawing) and draws nothing while the lobby loads.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const P = WebGL2RenderingContext.prototype, g = P.getParameter; P.getParameter = function (p) { return p === 37446 ? 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti Direct3D11 vs_5_0 ps_5_0, D3D11)' : p === 37445 ? 'Google Inc. (NVIDIA)' : g.call(this, p); }; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const f = P[k]; P[k] = function (...a) { if (!window.__nodraw) return f.apply(this, a); }; } window.__nodraw = true; })();` });
  await send('Page.navigate', { url: `http://localhost:${port}/?canon=1` });
  let up = false; for (let i = 0; i < 480 && !up; i++) { await sleep(250); up = await run('!!(window.__engine?.renderer && window.__engine.p1?.spec && window.__engine.p2?.spec && window.__engine.phase === "title")').catch(() => false); }
  if (!up) throw new Error('The game did not start in the page');
  await sleep(2500);
  await run('(() => { const E = window.__engine; E.scheduleNextFrame = () => {}; E.cancelScheduledFrame?.(); if (E.loopWatchdogId) { clearInterval(E.loopWatchdogId); clearTimeout(E.loopWatchdogId); } })()');
  await run(LIB.map((f) => fs.readFileSync(path.join(HERE, 'lib', `${f}.js`), 'utf8')).join('\n;'));
  return { run, close: async () => { ws.close(); chrome.kill(); await new Promise((r) => chrome.once('exit', r)); fs.rmSync(profile, { recursive: true, force: true }); } };
}

const draw = fs.readFileSync(path.join(HERE, 'lib/gen.js'), 'utf8');
let page = await openPage(), held = new Set(), at = 0, failed = 0; log('page ready');
try {
  while (at < jobs.length) {
    const key = (j) => `${j.h}|${j.t}`;
    if (!held.has(key(jobs[at])) && held.size >= PAGE_LIMIT) { await page.close(); page = await openPage(); held = new Set(); log('new page'); }
    const batch = []; for (const j of jobs.slice(at, at + 12)) { if (!held.has(key(j)) && held.size >= PAGE_LIMIT) break; held.add(key(j)); batch.push(j); }
    const got = await page.run(`window.__args = ${JSON.stringify({ jobs: batch })};\n${draw}`);
    for (const [name, url] of Object.entries(got.files)) fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
    for (const e of got.err) { failed++; log('FAILED', e); }
    if (!got.done) throw new Error('nothing drawn in this round');
    at += got.done; log(`${at}/${jobs.length}`);
  }
} finally { await page.close(); await server.close(); }
log('finished,', failed, 'failed'); process.exit(failed ? 1 : 0);
