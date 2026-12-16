// Reads the posts of a Facebook page or group in a headless Chrome, with the person's own session.
// Used by scripts/facebook_account.py. Usage: node facebook_scrape.mjs <url> <max posts> <pause seconds>
// stdin: JSON {cookies: {name: value}} (may be empty). stdout: one JSON object per line:
//   {"post": {url, text, date}} for each post, {"error": "..."} on a problem, {"done": N} at the end.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, maxArg, pauseArg] = process.argv.slice(2);
const max = Number(maxArg) > 0 ? Math.min(Number(maxArg), 100000) : 100000, pause = Math.max(0, Number(pauseArg) || 0);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
let stdin = '';
for await (const chunk of process.stdin) stdin += chunk;
const input = stdin ? JSON.parse(stdin) : {};
const cookies = input.cookies || {};
const known = input.known || [];  // ids of the posts analysed before: passed over quickly

const port = 9400 + Math.floor(Math.random() * 20000);  // several pages at once: one Chrome each
const profile = mkdtempSync(join(tmpdir(), 'fb-scrape-'));
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--blink-settings=imagesEnabled=false', '--mute-audio', '--disable-extensions', '--disable-background-networking', '--autoplay-policy=user-gesture-required', '--renderer-process-limit=1', '--window-size=1280,1800', '--lang=pt-PT',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' } });
function cleanup() { try { chrome.kill(); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} }
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(0); });
// A long page grows without end in one tab: stop reading it before it chokes the computer.
const MAX_RENDERER_MB = 4000, MIN_FREE_MB = 2500;
function memoryProblem() {
  try {
    const free = Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1]) / 1024;
    if (free < MIN_FREE_MB) return 'o computador ficou com pouca memória livre';
    for (const pid of readdirSync('/proc')) {
      if (!/^\d+$/.test(pid)) continue;
      try {
        if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(profile)) continue;
        const rss = /VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'));
        if (rss && Number(rss[1]) / 1024 > MAX_RENDERER_MB) return 'a página ficou demasiado grande para continuar a descer';
      } catch {}
    }
  } catch {}
  return '';
}
process.on('exit', cleanup);
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) { cleanup(); process.exit(0); } }, 2000).unref();
process.stdout.on('error', () => process.exit(0));

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const tab = tabs.find((t) => t.type === 'page');
      if (tab) return tab.webSocketDebuggerUrl;
    } catch {}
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
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*.mp4*', '*.m4a*', '*.webm*'] });
  await send('Emulation.setUserAgentOverride', { userAgent: (await evaluate('navigator.userAgent')).replace('HeadlessChrome', 'Chrome'), acceptLanguage: 'pt-PT,pt;q=0.9,en;q=0.5' });
  const list = Object.entries(cookies).map(([name, value]) => ({ name, value: String(value), domain: '.facebook.com', path: '/', secure: true, httpOnly: ['xs', 'fr', 'sb', 'datr'].includes(name) }));
  if (list.length) await send('Network.setCookies', { cookies: list });
  await send('Page.enable');
  await send('Page.navigate', { url });
  await sleep(6000);

  const state = await evaluate(`({url: location.href, login: !!document.querySelector('input[name="pass"],form[action*="login"]') || /\\/login|checkpoint/.test(location.pathname),
    title: document.title})`);
  if (state && state.login) { out({ error: 'O Facebook pede início de sessão (ou uma verificação): abra o Facebook no Firefox, inicie sessão, confirme o que ele pedir e tente outra vez.' }); process.exit(0); }

  // Facebook changes its page markup often. Two readings of the same page: by div[role=article] (older markup) and,
  // when there are none, by the permalinks themselves (a post card = the largest block that holds only one post's links).
  const probe = `(() => {
    const d = document, rows = [];
    const PERMA = /\\/(posts\\/(pfbid|\\d)|reel\\/\\d|videos\\/\\d|permalink\\/)|story_fbid|pfbid/;
    const clean = (h) => { const u = new URL(h, location.origin); return u.origin + u.pathname + (/story_fbid|fbid/.test(u.search) ? u.search.replace(/&?__[^&]*/g, '') : ''); };
    const idOf = (link) => {
      const u = new URL(link, location.origin);
      const m = /\\/(?:posts|videos|reel|reels|watch|permalink)\\/(?:[^/]*\\/)?(pfbid\\w+|\\d{6,})/.exec(u.pathname) || /\\/(pfbid\\w+)/.exec(u.pathname);
      return ((m && m[1]) || u.searchParams.get('story_fbid') || u.searchParams.get('fbid') || u.searchParams.get('v') || '').replace(/[^\\w-]/g, '').slice(0, 60);
    };
    // a card already dealt with is no longer drawn (it keeps its height, so the scroll goes on): less memory and work
    const rest = (card) => {
      if (card.dataset.fbdone) return;
      card.dataset.fbdone = '1';
      card.style.height = card.offsetHeight + 'px';  // emptied, keeping its height: the scroll goes on, the memory is freed
      card.style.overflow = 'hidden';
      card.replaceChildren();
    };
    const grab = (card, link) => {
      if (card.dataset.fbdone) return;
      if (window.__fbKnown && window.__fbKnown.has(idOf(link))) { rows.push({ url: link, known: true }); rest(card); return; }
      const reads = Number(card.dataset.fbreads || 0) + 1;
      card.dataset.fbreads = reads;
      if (reads > 3) { rest(card); return; }  // already sent
      let more = 0;
      for (const b of card.querySelectorAll('div[role="button"]')) if (/^(Ver mais|See more)$/i.test(b.innerText.trim())) { b.click(); more++; }
      let text = '';
      const m = card.querySelector('[data-ad-rendering-role="story_message"],[data-ad-preview="message"]');
      if (m) text = m.innerText;
      else for (const x of card.querySelectorAll('div[dir="auto"]')) { if (x.closest('a')) continue; const t = x.innerText.trim(); if (t.length > text.length) text = t; }
      const t = card.querySelector('abbr[data-utime],time[datetime]');
      const images = [];
      for (const im of card.querySelectorAll('img[src*="fbcdn"], img[src*="scontent"]')) {
        if ((im.naturalWidth || im.width) >= 300 && (im.naturalHeight || im.height) >= 200 && !images.includes(im.src)) images.push(im.src);
      }
      const links = [];
      for (const l of card.querySelectorAll('a[href]')) {  // addresses outside Facebook (Facebook wraps them in l.facebook.com/l.php?u=…)
        try {
          let u = new URL(l.href, location.origin);
          if (/(^|\\.)l\\.facebook\\.com$/.test(u.hostname) && u.searchParams.get('u')) u = new URL(u.searchParams.get('u'));
          if (!/^https?:$/.test(u.protocol) || /(^|\\.)(facebook\\.com|fb\\.com|fb\\.me|fbcdn\\.net|instagram\\.com|messenger\\.com)$/.test(u.hostname)) continue;
          u.search = u.search.replace(/[?&](fbclid|utm_[a-z]+)=[^&]*/g, '').replace(/^&/, '?');
          if (!links.includes(u.href)) links.push(u.href);
        } catch {}
      }
      rows.push({ url: link, text, date: t ? (t.getAttribute('datetime') || '') : '', more, images: images.slice(0, 6), links: links.slice(0, 3) });
    };
    const articles = d.querySelectorAll('div[role="article"]');
    if (articles.length) {
      for (const a of articles) {
        if (a.dataset.fbdone || (a.parentElement && a.parentElement.closest('div[role="article"]'))) continue;
        let link = '';
        for (const l of a.querySelectorAll('a[href]')) { const h = l.getAttribute('href') || ''; if (PERMA.test(h)) { link = clean(h); break; } }
        if (link) grab(a, link);
      }
      return rows;
    }
    const links = [...d.querySelectorAll('a[href]')].filter((l) => PERMA.test(l.getAttribute('href') || ''));
    const keyOf = (l) => clean(l.getAttribute('href'));
    const done = new Set();
    for (const l of links) {
      if (l.closest('[data-fbdone]')) continue;  // dealt with: no need to work out its card again
      const key = keyOf(l);
      if (done.has(key)) continue;
      let card = l;
      while (card.parentElement && card.parentElement !== d.body) {
        const p = card.parentElement;
        if ([...p.querySelectorAll('a[href]')].some((o) => PERMA.test(o.getAttribute('href') || '') && keyOf(o) !== key)) break;
        card = p;
      }
      if (card.getBoundingClientRect().height < 120) continue;
      done.add(key);
      grab(card, key);
    }
    return rows;
  })()`;
  await evaluate(`window.__fbKnown = new Set(${JSON.stringify(known)})`);
  // The timeline renders late (often 10-30 s in a headless Chrome): wait for the first post before scrolling.
  for (let i = 0; i < 40; i++) {
    const rows = (await evaluate(probe)) || [];
    if (rows.length) break;
    await evaluate('window.scrollBy(0, 400)');
    await sleep(1500);
  }
  const seen = new Map(); let sent = 0, idle = 0;
  const flush = (all) => {
    for (const [link, row] of seen) {
      if (row.sent || sent >= max) continue;
      if (row.known) { row.sent = true; sent++; out({ post: { url: link, known: true } }); continue; }
      if (all || row.rounds >= 2 || !row.more) { row.sent = true; sent++; out({ post: { url: link, text: row.text, date: row.date, images: row.images || [], links: row.links || [] } }); }
    }
  };
  for (let round = 0; round < 100000 && sent < max && idle < 8; round++) {
    const rows = (await evaluate(probe)) || [];
    let fresh = 0, unread = 0;
    for (const r of rows) {
      const old = seen.get(r.url);
      if (!old) { seen.set(r.url, { ...r, rounds: 1, sent: false }); fresh++; if (!r.known) unread++; }
      else if (!old.sent) { old.text = r.text || old.text; old.more = r.more; old.images = r.images && r.images.length ? r.images : old.images; old.links = r.links && r.links.length ? r.links : old.links; old.rounds++; }
    }
    idle = fresh ? 0 : idle + 1;
    if (process.env.FB_DEBUG) process.stderr.write(`ronda ${round}: ${rows.length} posts visíveis, ${fresh} novos, enviados ${sent}, altura ${await evaluate('document.body.scrollHeight')}, artigos ${await evaluate("document.querySelectorAll('div[role=article]').length")}\n`);
    flush(false);
    const problem = memoryProblem();
    if (problem) { out({ warning: problem }); break; }
    await evaluate('window.scrollBy(0, Math.max(600, window.innerHeight * 0.9))');
    // only posts analysed before on the screen: jump to the end, to load the older ones and reach where the last reading stopped
    const passing = fresh > unread && unread <= 1;  // (almost) only posts analysed before
    if (idle || passing) await evaluate('window.scrollTo(0, document.body.scrollHeight)');
    if (passing) {  // go on as soon as the older posts arrive, instead of waiting a fixed time
      const height = await evaluate('document.body.scrollHeight');
      for (let w = 0; w < 25 && (await evaluate('document.body.scrollHeight')) === height; w++) await sleep(150);
      await sleep(150);
    }
    else await sleep((pause + Math.random() * pause) * 1000 + 2500);
  }
  flush(true);
  out({ done: sent });
} catch (error) {
  out({ error: String(error && error.message || error) });
}
process.exit(0);
