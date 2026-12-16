// Searches Facebook pages (facebook.com/search/pages) in a headless Chrome with the person's own session.
// Usage: node facebook_search.mjs "<query>" [max scrolls]   stdin: JSON {cookies: {...}}
// stdout: one JSON per line {"page": {slug, name}} / {"error": ...} / {"done": N}
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const [query, scrollsArg] = process.argv.slice(2);
const scrolls = Number(scrollsArg) || 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
let stdin = '';
for await (const c of process.stdin) stdin += c;
const cookies = (stdin ? JSON.parse(stdin) : {}).cookies || {};
const port = 9400 + Math.floor(Math.random() * 20000);
// on disk: /tmp is held in memory
const PROFILES = join(homedir(), '.cache', 'bible-webapp', 'chrome');
mkdirSync(PROFILES, { recursive: true });
const profile = mkdtempSync(join(PROFILES, 'fb-search-'));
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--blink-settings=imagesEnabled=false', '--mute-audio', '--disable-extensions', '--disable-background-networking', '--autoplay-policy=user-gesture-required', '--renderer-process-limit=1', '--window-size=1280,1800', '--lang=pt-PT',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' } });
const cleanup = () => { try { chrome.kill(); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} };
process.on('SIGTERM', () => { cleanup(); process.exit(0); });
process.on('exit', cleanup);
process.stdout.on('error', () => process.exit(0));
async function connect() {
  for (let i = 0; i < 40; i++) {
    try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); if (t) return t.webSocketDebuggerUrl; } catch {}
    await sleep(250);
  }
  throw new Error('Não consegui abrir o Chrome.');
}
try {
  const ws = new WebSocket(await connect());
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) pending[m.id](m); };
  const send = (method, params = {}) => new Promise((r) => { pending[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*.mp4*', '*.m4a*', '*.webm*'] });
  await send('Emulation.setUserAgentOverride', { userAgent: (await evaluate('navigator.userAgent')).replace('HeadlessChrome', 'Chrome'), acceptLanguage: 'pt-PT,pt;q=0.9,en;q=0.5' });
  const list = Object.entries(cookies).map(([name, value]) => ({ name, value: String(value), domain: '.facebook.com', path: '/', secure: true, httpOnly: ['xs', 'fr', 'sb', 'datr'].includes(name) }));
  if (list.length) await send('Network.setCookies', { cookies: list });
  await send('Page.enable');
  await send('Page.navigate', { url: 'https://www.facebook.com/search/pages/?q=' + encodeURIComponent(query) });
  await sleep(7000);
  const st = await evaluate(`!!document.querySelector('input[name="pass"],form[action*="login"]') || /\\/login|checkpoint/.test(location.pathname)`);
  if (st) { out({ error: 'O Facebook pede início de sessão (ou uma verificação).' }); process.exit(0); }
  const SKIP = /^(search|watch|groups|events|marketplace|reel|reels|photo|photos|posts|help|policies|login|profile\.php|story\.php|stories|gaming|pages|hashtag|public|share|sharer|privacy|ads|business|about|friends|bookmarks|notifications|messages|settings)$/i;
  const probe = `(() => { const rows = {}; for (const a of document.querySelectorAll('div[role="feed"] a[href], div[role="main"] a[href]')) {
      let u; try { u = new URL(a.href, location.origin); } catch { continue; } if (!/facebook\\.com$/.test(u.hostname)) continue;
      const p = u.pathname.split('/').filter(Boolean); if (!p.length) continue;
      let slug = p[0]; if (p[0] === 'people' && p[2]) slug = 'people/' + p[1] + '/' + p[2]; else if (p.length > 1 || SKIP_RE.test(slug)) continue;
      const name = (a.innerText || '').trim(); if (!name || name.length > 120) continue; if (!rows[slug] || rows[slug].length < name.length) rows[slug] = name; }
      return rows; })()`.replace('SKIP_RE', SKIP.toString());
  const found = new Map(); let idle = 0;
  for (let i = 0; i < 12; i++) {  // the results render late: wait for the first ones
    if (Object.keys((await evaluate(probe)) || {}).length) break;
    await sleep(2500);
  }
  for (let i = 0; i < scrolls && idle < 3; i++) {
    const rows = (await evaluate(probe)) || {};
    let added = 0;
    for (const [slug, name] of Object.entries(rows)) if (!found.has(slug)) { found.set(slug, name); added++; out({ page: { slug, name } }); }
    idle = added ? 0 : idle + 1;
    await evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await sleep(2500);
  }
  out({ done: found.size });
} catch (e) { out({ error: String(e && e.message || e) }); }
process.exit(0);
