// Reads the posts of a Facebook page or group in a headless Chrome, with the person's own session.
// Used by scripts/facebook_account.py. Usage: node facebook_scrape.mjs <url> <max posts> <pause seconds>
// The page is read to its very end: when Chrome grows too big it is closed and a new one goes on from the date
// reached, with the page's own «Filtros de publicação → Ir para» control.
// stdin: JSON {cookies: {name: value}, known: [ids], resume: "AAAA-MM-DD", finished: bool} (all optional). stdout: one JSON object per line:
//   {"post": {url, text, date}} for each post, {"reached": "AAAA-MM-DD"}, {"finished": true}, {"warning": "..."}, {"error": "..."} on a problem, {"done": N} at the end.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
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

// on disk: /tmp is held in memory, and a profile there takes it from the computer
const PROFILES = join(homedir(), '.cache', 'bible-webapp', 'chrome');
mkdirSync(PROFILES, { recursive: true });
let chrome = null, profile = '', port = 0;
function launch() {
  port = 9400 + Math.floor(Math.random() * 20000);  // several pages at once: one Chrome each
  profile = mkdtempSync(join(PROFILES, 'fb-scrape-'));
  chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--blink-settings=imagesEnabled=false', '--mute-audio', '--disable-extensions', '--disable-background-networking', '--autoplay-policy=user-gesture-required', '--renderer-process-limit=1', '--window-size=1280,1800', '--lang=pt-PT',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', detached: true, env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' } });
}
// the profile is thrown away, so there is nothing to save: kill at once and remove it
function cleanup() {
  if (!chrome) return;
  try { process.kill(-chrome.pid, 'SIGKILL'); } catch { try { chrome.kill('SIGKILL'); } catch {} }  // with its renderers
  chrome = null;
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(0); });
// A long page grows without end in one tab: before it chokes the computer, start again with a new Chrome.
const RECYCLE_MB = Number(process.env.FB_RECYCLE_MB) || 3000, MIN_FREE_MB = 2000;
const freeMb = () => Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1]) / 1024;
function browserMb() {
  const parents = {}, sizes = {};
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    try {
      const status = readFileSync(`/proc/${pid}/status`, 'utf8');
      parents[pid] = /PPid:\s+(\d+)/.exec(status)[1];
      sizes[pid] = Number((/RssAnon:\s+(\d+)/.exec(status) || [0, 0])[1]) / 1024;  // its own memory, shared pages apart
    } catch {}
  }
  let total = 0;
  for (const pid in sizes) {
    for (let p = pid; p && p !== '0' && p !== '1'; p = parents[p]) if (Number(p) === chrome?.pid) { total += sizes[pid]; break; }
  }
  return total;
}
function memoryProblem() {
  try { return freeMb() < MIN_FREE_MB || browserMb() > RECYCLE_MB; } catch { return false; }
}
// if the rest of the computer is using the memory, wait for it: the reading is not given up
async function waitForMemory() {
  let told = false;
  while (freeMb() < MIN_FREE_MB + 1000) {
    if (!told) { out({ warning: 'à espera de memória livre (feche outros programas para continuar já)' }); told = true; }
    await sleep(15000);
  }
  if (told) out({ warning: '' });
}

process.on('exit', cleanup);
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) { cleanup(); process.exit(0); } }, 2000).unref();
process.stdout.on('error', () => process.exit(0));

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// "13 de março de 2023", "13 de março", "5 d", "3 sem", "19 h", "ontem" -> AAAA-MM-DD ('' when it cannot be told)
function dayOf(label) {
  const text = String(label || '').trim().toLowerCase(), today = new Date();
  let m = /^(\d{1,2}) de (\p{L}+)(?: de (\d{4}))?/u.exec(text);
  if (m && MONTHS.includes(m[2])) {
    const d = new Date(Number(m[3] || today.getFullYear()), MONTHS.indexOf(m[2]), Number(m[1]));
    if (!m[3] && d > today) d.setFullYear(d.getFullYear() - 1);
    return iso(d);
  }
  m = /^(\d+) ?(min|h|d|sem)\b/.exec(text);
  if (m) return iso(new Date(today - Number(m[1]) * { min: 6e4, h: 36e5, d: 864e5, sem: 6048e5 }[m[2]]));
  return /^ontem/.test(text) ? iso(new Date(today - 864e5)) : '';
}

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

// Facebook changes its page markup often. Two readings of the same page: by div[role=article] (older markup) and,
// when there are none, by the permalinks themselves (a post card = the largest block that holds only one post's links).
const PROBE = `(() => {
    const d = document, rows = [];
    const PERMA = /\\/(posts\\/(pfbid|\\d)|reel\\/\\d|videos\\/\\d|permalink\\/)|story_fbid|pfbid/;
    const clean = (h) => { const u = new URL(h, location.origin); return u.origin + u.pathname + (/story_fbid|fbid/.test(u.search) ? u.search.replace(/&?__[^&]*/g, '') : ''); };
    const idOf = (link) => {
      const u = new URL(link, location.origin);
      const m = /\\/(?:posts|videos|reel|reels|watch|permalink)\\/(?:[^/]*\\/)?(pfbid\\w+|\\d{6,})/.exec(u.pathname) || /\\/(pfbid\\w+)/.exec(u.pathname);
      return ((m && m[1]) || u.searchParams.get('story_fbid') || u.searchParams.get('fbid') || u.searchParams.get('v') || '').replace(/[^\\w-]/g, '').slice(0, 60);
    };
    // what the card says about its date (the link that leads to the post shows it)
    const stamps = (card) => [...card.querySelectorAll('a[href]')].filter((l) => PERMA.test(l.getAttribute('href') || ''))
      .flatMap((l) => [l.getAttribute('aria-label'), l.innerText]).filter(Boolean).slice(0, 8);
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
      if (window.__fbKnown && window.__fbKnown.has(idOf(link))) { rows.push({ url: link, known: true, stamps: stamps(card) }); rest(card); return; }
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
      rows.push({ url: link, stamps: stamps(card), text, date: t ? (t.getAttribute('datetime') || '') : '', more, images: images.slice(0, 6), links: links.slice(0, 3) });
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
const idOfLink = (link) => {
  const u = new URL(link, 'https://www.facebook.com');
  const m = /\/(?:posts|videos|reel|reels|watch|permalink)\/(?:[^/]*\/)?(pfbid\w+|\d{6,})/.exec(u.pathname) || /\/(pfbid\w+)/.exec(u.pathname);
  return ((m && m[1]) || u.searchParams.get('story_fbid') || u.searchParams.get('fbid') || u.searchParams.get('v') || '').replace(/[^\w-]/g, '').slice(0, 60);
};
const seen = new Map(), knownIds = [...known];
let sent = 0, reached = '', recent = [];
const flush = (all) => {
  for (const [link, row] of seen) {
    if (row.sent || sent >= max) continue;
    if (row.known) { row.sent = true; sent++; out({ post: { url: link, known: true } }); continue; }
    if (all || row.rounds >= 2 || !row.more) { row.sent = true; sent++; out({ post: { url: link, text: row.text, date: row.date || row.day, images: row.images || [], links: row.links || [] } }); }
  }
};
// The date reached: the newest of the last few dated posts, so that a pinned or shared old post does not count.
function advance(day) {
  if (!day) return;
  recent = [...recent, day].slice(-5);
  if (recent.length < 5) return;
  const newest = recent.reduce((a, b) => (a > b ? a : b));
  if (!reached || newest < reached) { reached = newest; flush(false); out({ reached }); }
}

// «Filtros de publicação → Ir para»: shows the posts of the page from this day back. Gives '' when done, else what
// did not show up. With several pages open at once everything is drawn late, so each step waits for what it needs.
async function jumpTo(day, evaluate) {
  const [year, month, date] = day.split('-').map(Number);
  const button = `[...document.querySelectorAll('div[role="button"],a[role="button"]')].find(b=>/^(Filtros|Filters)$/i.test((b.innerText||b.getAttribute('aria-label')||'').trim()))`;
  const dialog = `[...document.querySelectorAll('[role="dialog"]')].find(d=>/Filtros de publica|Post filters/i.test(d.innerText))`;
  const combo = (labels) => `[...(${dialog})?.querySelectorAll('[role="combobox"]')||[]].find(c=>${JSON.stringify(labels)}.some(l=>c.innerText.trim().startsWith(l)))`;
  const option = (values) => `[...document.querySelectorAll('[role="option"]')].find(o=>${JSON.stringify(values)}.includes(o.innerText.trim()))`;
  const waitFor = async (expression, seconds, meanwhile) => {
    for (const end = Date.now() + seconds * 1000; ;) {
      if (await evaluate(`!!(${expression})`)) return true;
      if (Date.now() > end) return false;
      if (meanwhile) await evaluate(meanwhile);
      await sleep(1000);
    }
  };
  if (!(await waitFor(button, 90, 'window.scrollBy(0, 400)'))) return 'o botão «Filtros»';
  await evaluate(`${button}.scrollIntoView({block:'center'}); ${button}.click()`);
  if (!(await waitFor(combo(['Ano', 'Year']), 45))) return 'a janela dos filtros';
  for (const [labels, values, name] of [[['Ano', 'Year'], [String(year)], 'o ano'], [['Mês', 'Month'], [MONTHS[month - 1], EN_MONTHS[month - 1]], 'o mês'], [['Dia', 'Day'], [String(date)], 'o dia']]) {
    let open = false;
    for (let attempt = 0; attempt < 3 && !open; attempt++) {
      if (!(await waitFor(combo(labels), 15))) return name;
      await evaluate(`${combo(labels)}.click()`);
      open = await waitFor(option(values), 10);
    }
    if (!open) return name;
    await evaluate(`${option(values)}.click()`);
    await sleep(1500);
  }
  const done = `[...(${dialog})?.querySelectorAll('[role="button"]')||[]].find(b=>/^(Concluído|Done)$/i.test((b.innerText||b.getAttribute('aria-label')||'').trim()))`;
  if (!(await waitFor(done, 15))) return 'o botão «Concluído»';
  await evaluate(`${done}.click()`);
  await sleep(6000);
  return '';
}

let missing = '';  // what the last jump to a date did not find
// One Chrome, from the top of the page or from the day `from`. Says why it ended:
// 'all' (asked number reached), 'memory' (a new Chrome is needed), 'jump' (go straight to the saved date),
// 'end' (nothing more comes), 'nofilter' (the jump to the date failed).
async function session(from) {
  launch();
  const ws = new WebSocket(await connect());
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = {};
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) pending[m.id](m); };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('O Chrome deixou de responder.')), 90000);
    pending[++id] = (m) => { clearTimeout(timer); delete pending[m.id]; resolve(m); };
    ws.send(JSON.stringify({ id, method, params }));
  });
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
  if (state && state.login) { out({ error: 'O Facebook pede início de sessão (ou uma verificação): abra o Facebook no Firefox, inicie sessão, confirme o que ele pedir e tente outra vez.' }); return 'login'; }

  if (from) {
    missing = await jumpTo(from, evaluate);
    if (missing) return 'nofilter';
  }
  await evaluate(`window.__fbKnown = new Set(${JSON.stringify(knownIds)})`);
  // The timeline renders late (often 10-30 s in a headless Chrome): wait for the first post before scrolling.
  for (let i = 0; i < 40; i++) {
    const rows = (await evaluate(PROBE)) || [];
    if (rows.length) break;
    await evaluate('window.scrollBy(0, 400)');
    await sleep(1500);
  }
  let idle = 0, onlyOld = 0;
  const here = new Set();  // the posts this Chrome has shown (after a restart it goes over a few again)
  for (let round = 0; sent < max && idle < 8; round++) {
    const rows = (await evaluate(PROBE)) || [];
    let fresh = 0, unread = 0;
    for (const r of rows) {
      const old = seen.get(r.url);
      if (!here.has(r.url)) { here.add(r.url); fresh++; if (!old && !r.known) unread++; }
      if (!old) {
        const day = (r.stamps || []).map(dayOf).find(Boolean) || '';
        seen.set(r.url, { ...r, day, rounds: 1, sent: false });
        advance(day);
      } else if (!old.sent) { old.text = r.text || old.text; old.more = r.more; old.images = r.images && r.images.length ? r.images : old.images; old.links = r.links && r.links.length ? r.links : old.links; old.rounds++; }
    }
    idle = fresh ? 0 : idle + 1;
    if (process.env.FB_DEBUG) process.stderr.write(`ronda ${round}: ${fresh} novos, enviados ${sent}, data ${reached}, Chrome ${Math.round(browserMb())} MB\n`);
    flush(false);
    onlyOld = fresh && !unread ? onlyOld + 1 : fresh ? 0 : onlyOld;
    // only posts already analysed: what is older was read in an earlier import, or go straight to where it stopped
    if (onlyOld >= 6 && !from && input.finished) return 'all';
    if (onlyOld >= 6 && !from && input.resume && (!reached || input.resume < reached)) return 'jump';
    // a new Chrome only once it is known where to go back to (unless this one is far too big already)
    if (round > 3 && memoryProblem() && (reached || browserMb() > 4500)) { flush(true); return 'memory'; }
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
  return sent >= max ? 'all' : here.size ? 'end' : 'empty';
}

try {
  let from = '', failures = 0, jumps = 0;
  for (;;) {
    await waitForMemory();
    const before = seen.size, was = reached;
    let why;
    try { why = await session(from); } catch (error) {
      if (++failures > 3) throw error;
      why = 'memory';
    }
    cleanup();
    if (seen.size > before) failures = 0;
    if (why === 'all') break;
    if (why === 'empty' && failures > 3) break;
    if (why === 'login') process.exit(0);
    if (why === 'nofilter') {
      if (++jumps < 3) { await sleep(20000); continue; }  // a slow moment: try again with a new Chrome
      out({ warning: `não consegui continuar a partir de ${from}: não apareceu ${missing} (a página pode não ter filtro por data, ou o Facebook está lento)` });
      break;
    }
    jumps = 0;
    if (why === 'jump') { from = input.resume; reached = input.resume; recent = []; continue; }
    if (!seen.size) break;  // the page showed nothing at all: nothing can be said about its end
    if (why === 'empty' && ++failures <= 3) continue;  // nothing on screen: try again
    // the end of the page is only believed when a new Chrome, at the date reached, brings nothing else
    if (why === 'end' && from && seen.size === before) { out({ finished: true }); break; }
    if (!reached) { if (why === 'memory') out({ warning: 'não consegui ler as datas das publicações para continuar' }); else out({ finished: true }); break; }
    let next = reached;
    if (next === from && reached === was && why === 'memory') {  // a single day too big: go on from the day before
      const d = new Date(next + 'T12:00:00'); d.setDate(d.getDate() - 1); next = reached = iso(d);
    }
    from = next; recent = [];
    for (const link of seen.keys()) knownIds.push(idOfLink(link));
  }
  flush(true);
  out({ done: sent });
} catch (error) {
  out({ error: String(error && error.message || error) });
}
process.exit(0);
