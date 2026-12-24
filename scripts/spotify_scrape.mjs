// Reads the public page of a Spotify artist in a headless Chrome, with no account and no API key: the albums,
// then the songs of each album, then each song's own page (title, artist, album, year). Only metadata is read:
// no lyrics. Used by scripts/spotify_artist.py. Usage: node spotify_scrape.mjs <artist url> <pause seconds>
// stdout, one JSON object per line: {"artist": name}, {"album": {id, name, url}}, {"track": {...}}, {"warning": "..."},
// {"skipped": id} for a song already saved, {"error": "..."}, {"done": N}. stdin: JSON {known: [song ids]} (optional).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [artistUrl, pauseArg] = process.argv.slice(2);
let stdin = '';
for await (const chunk of process.stdin) stdin += chunk;
const known = new Set((stdin ? JSON.parse(stdin) : {}).known || []);  // songs saved before: passed over without opening them
const pause = Math.max(0, Number(pauseArg) || 1) * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (o) => process.stdout.write(JSON.stringify(o) + '\n');
const PROFILES = join(homedir(), '.cache', 'bible-webapp', 'chrome');
mkdirSync(PROFILES, { recursive: true });
const profile = mkdtempSync(join(PROFILES, 'sp-scrape-'));
const port = 9400 + Math.floor(Math.random() * 20000);
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio', '--disable-extensions',
  '--window-size=1280,1800', '--lang=pt-PT', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'],
  { stdio: 'ignore', detached: true, env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' } });
function cleanup() {
  try { process.kill(-chrome.pid, 'SIGKILL'); } catch { try { chrome.kill('SIGKILL'); } catch {} }
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { cleanup(); process.exit(0); });
process.on('exit', cleanup);
process.stdout.on('error', () => process.exit(0));
const parent = process.ppid;
setInterval(() => { if (process.ppid !== parent) { cleanup(); process.exit(0); } }, 2000).unref();

let ws, id = 0;
const pending = new Map();
async function connect() {
  let targets;
  for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://localhost:${port}/json`)).json(); if (targets.length) break; } catch {} await sleep(250); }
  if (!targets) throw new Error('O Chrome não arrancou.');
  ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  await send('Page.enable');
}
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('Erro na página: ' + (r.result.exceptionDetails.text || ''));
  return r.result?.result?.value;
}
async function open(url, ready) {
  await send('Page.navigate', { url });
  for (let i = 0; i < 40; i++) {  // up to 20 s for the page to carry what is asked
    await sleep(500);
    try { if (await evaluate(ready)) return true; } catch {}
  }
  return false;
}

const meta = `(n)=>document.querySelector('meta[property="'+n+'"],meta[name="'+n+'"]')?.content||''`;
const pad = (s) => s.replace(/\s+/g, ' ').trim();
const idOf = (url, kind) => (new RegExp('/' + kind + '/([0-9A-Za-z]{22})').exec(url) || [])[1];
const locale = (/\/(intl-[a-z]{2,3})\//.exec(artistUrl) || [])[1];
const base = 'https://open.spotify.com/' + (locale ? locale + '/' : '');

try {
  const artistId = idOf(artistUrl, 'artist');
  if (!artistId) throw new Error('Endereço de artista inválido.');
  await connect();
  if (!(await open(base + 'artist/' + artistId, `!!document.title && document.querySelectorAll('a[href*="/album/"]').length > 0`))) throw new Error('A página do artista não carregou (ou não tem álbuns).');
  const name = pad(await evaluate(`(${meta})('og:title')`));
  out({ artist: name });
  // the discography fills in as the page is scrolled («Mostrar tudo» is not clicked: it leaves the page)
  const albums = new Map();
  await sleep(4000);  // the discography fills in after the first albums
  let still = 0;
  for (let round = 0; round < 25 && still < 3; round++) {
    await evaluate(`(()=>{window.scrollBy(0,1500);})()`);
    await sleep(1500);
    const found = await evaluate(`[...document.querySelectorAll('a[href*="/album/"]')].map(a=>[a.getAttribute('href'),a.textContent.trim()])`);
    const before = albums.size;
    for (const [href, text] of found || []) { const aid = idOf(href, 'album'); if (aid && !albums.has(aid)) albums.set(aid, pad(text) || aid); }
    still = albums.size === before ? still + 1 : 0;
  }
  out({ warning: albums.size + ' álbuns encontrados' });
  let count = 0;
  const seen = new Set();
  for (const [aid, label] of albums) {
    const albumUrl = base + 'album/' + aid;
    if (!(await open(albumUrl, `document.querySelectorAll('meta[name="music:song"]').length > 0`))) { out({ warning: 'Álbum sem faixas legíveis: ' + label }); continue; }
    const info = await evaluate(`({name:(${meta})('og:title'),desc:(${meta})('og:description'),songs:[...document.querySelectorAll('meta[name="music:song"]')].map(m=>m.content)})`);
    const albumName = label !== aid ? label : pad(info.name).replace(/^Ouve /, '').replace(/ – Álbum de .*$/, '');
    out({ album: { id: aid, name: albumName, url: albumUrl, info: pad(info.desc) } });
    for (const songUrl of info.songs) {
      const tid = idOf(songUrl, 'track');
      if (!tid || seen.has(tid)) continue;
      seen.add(tid);
      if (known.has(tid)) { out({ skipped: tid }); continue; }
      if (pause) await sleep(pause);
      if (!(await open(base + 'track/' + tid, `!!(${meta})('og:title')`))) { out({ warning: 'Faixa não carregou: ' + tid }); continue; }
      const t = await evaluate(`({title:(${meta})('og:title'),desc:(${meta})('og:description'),artist:(${meta})('music:musician_description')})`);
      const parts = pad(t.desc).split(' · ');
      out({ track: { id: tid, title: pad(t.title), artist: pad(t.artist) || parts[0] || name, album: albumName, albumId: aid, year: (parts[parts.length - 1] || '').match(/^\d{4}$/)?.[0] || '', url: 'https://open.spotify.com/track/' + tid } });
      count++;
    }
  }
  out({ done: count });
} catch (error) {
  out({ error: String(error.message || error) });
}
cleanup();
process.exit(0);
