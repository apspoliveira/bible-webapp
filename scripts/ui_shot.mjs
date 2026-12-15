// usage: node shot.mjs out.png width height url "js to run after load (optional)" [waitMs]
import { spawn } from 'node:child_process';
const [out, w, h, url, js = '', waitMs = '4000', dark = ''] = process.argv.slice(2);
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`,
  `--window-size=${w},${h}`, '--hide-scrollbars', `--user-data-dir=/tmp/claude-1000/s/848859490884/scratchpad/cdp/prof${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://localhost:${port}/json`)).json(); if (targets.length) break; } catch {} await sleep(200); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 600 });
if (dark) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
if (dark) { await send('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('biblePracticeTheme','dark')}catch(e){}" }); }
await send('Page.navigate', { url });
await sleep(+waitMs);
if (js) { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) console.log('JS error', JSON.stringify(r.result.exceptionDetails).slice(0, 400)); else if (r.result?.result?.value !== undefined) console.log('JS ->', JSON.stringify(r.result.result.value).slice(0, 4000)); await sleep(+waitMs); }
const shot = await send('Page.captureScreenshot', { format: 'png' });
(await import('node:fs')).writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
ws.close(); chrome.kill();
process.exit(0);
