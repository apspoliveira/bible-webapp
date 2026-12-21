// Accessibility check of the running app in a headless Chrome, light and dark, phone and desktop.
// Usage: node scripts/a11y-check.mjs [base url] [--strict]   (default http://localhost:8791/app, needs the server running)
// Checks: contrast of text (WCAG 1.4.3), touch target size (2.5.8: 24 px minimum; 44 px wanted on a phone), accessible name of
// buttons, links and fields (4.1.2) and a visible focus ring (2.4.7). Exit code 1 if any ERROR is found (`--strict`: also warnings).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const BASE = (args.find((a) => a.startsWith('http')) || 'http://localhost:8791/app').replace(/\/$/, '');
const ROUTES = process.env.A11Y_ROUTES ? process.env.A11Y_ROUTES.split(',') : ['/', '/estudar/biblia', '/praticar/memorizar', '/praticar/dia', '/biblioteca/letras', '/temas/procurar', '/teologia/crencas', '/estudar/marcar', '/biblioteca?collection=youtube'];
const VIEWS = [
  { theme: 'light', width: 390, height: 844, mobile: true },
  { theme: 'dark', width: 390, height: 844, mobile: true },
  { theme: 'light', width: 1280, height: 900, mobile: false },
  { theme: 'dark', width: 1280, height: 900, mobile: false },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(mkdirSync(join(tmpdir(), 'a11y'), { recursive: true }) || tmpdir(), 'p-'));
const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch {} try { rmSync(profile, { recursive: true, force: true }); } catch {} };
process.on('exit', stop);

let targets;
for (let i = 0; i < 60; i++) { try { targets = await (await fetch(`http://localhost:${port}/json`)).json(); if (targets.length) break; } catch {} await sleep(250); }
if (!targets) { console.error('O Chrome não arrancou.'); process.exit(2); }
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');

/** Runs inside the page. Returns {errors:[], warnings:[]}. */
const PAGE_CHECK = `(async () => {
  const mobile = window.innerWidth < 600;
  const errors = [], warnings = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && !el.closest('[hidden],[aria-hidden="true"],[inert]'); };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\\s+/g, ' ').slice(0, 40) || el.tagName.toLowerCase();
  const name = (el) => (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.textContent.trim() || el.querySelector('img[alt]:not([alt=""])') || (el.labels && el.labels.length) || el.getAttribute('placeholder'));
  const seen = new Set();
  const add = (list, kind, el, msg) => { const k = kind + msg + label(el); if (seen.has(k)) return; seen.add(k); list.push(kind + ': ' + label(el) + ' — ' + msg); };

  // 1. touch targets and names
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=tab], [role=button]')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    // the «skip to content» link is 1 px until focused (on purpose); word tools sit inside a sentence (WCAG 2.5.8 inline exception)
    if (r.width <= 1 || r.height <= 1) continue;
    if ((el.getAttribute('aria-label') || '').startsWith('Aplicar ferramenta à palavra')) continue;
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, li, span, h1, h2, h3, td, blockquote, summary');
    if (!inline) {
      const small = Math.min(r.width, r.height);
      if (small < 24) add(errors, 'alvo', el, Math.round(r.width) + 'x' + Math.round(r.height) + ' px (mínimo 24)');
      else if (mobile && small < 44) add(warnings, 'alvo', el, Math.round(r.width) + 'x' + Math.round(r.height) + ' px (no telemóvel convém 44)');
    }
    if (!name(el) && !(el.type === 'checkbox' || el.type === 'radio') ) add(errors, 'nome', el, 'sem nome acessível');
    else if (!name(el)) add(errors, 'nome', el, 'sem nome acessível');
  }

  // 2. contrast of text
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const bgOf = (el) => { const stack = []; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null; const c = parse(s.backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a === 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base); return base; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const done = new Set();
  for (let n; (n = walker.nextNode()); ) {
    const text = n.textContent.trim();
    const el = n.parentElement;
    if (!text || !el || done.has(el) || !vis(el) || el.closest('script,style,svg,[disabled],.sr-only,[aria-disabled=true]')) continue;
    done.add(el);
    const s = getComputedStyle(el);
    const fg = parse(s.color); const bg = bgOf(el);
    if (!fg || !bg) continue;
    if (fg.a === 0 || el.closest('[data-hidden-word],.ac-hidden')) continue; // text hidden on purpose (practice)
    const eff = over({ ...fg, a: fg.a * (parseFloat(s.opacity) || 1) }, bg);
    const l1 = lum(eff), l2 = lum(bg); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    if (ratio < 1.02) continue; // same colour as the background: hidden on purpose (the practice masks words)
    if (ratio < need) add(errors, 'contraste', el, ratio.toFixed(2) + ':1 (precisa ' + need + ':1) «' + text.slice(0, 30) + '»');
  }

  return { errors, warnings };
})()`;

const FOCUS_CHECK = async (view) => {
  const out = [];
  for (let i = 0; i < 10; i++) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    const r = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none'); return { ring, label: (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40) }; })()` });
    const v = r.result?.result?.value;
    if (v && !v.ring) out.push('foco: ' + v.label + ' — sem anel de foco visível');
  }
  return out;
};

let errors = 0, warnings = 0;
for (const view of VIEWS) {
  await send('Emulation.setDeviceMetricsOverride', { width: view.width, height: view.height, deviceScaleFactor: 1, mobile: view.mobile });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('biblePracticeTheme','${view.theme}')}catch(e){}` });
  for (const route of ROUTES) {
    await send('Page.navigate', { url: BASE + route });
    await sleep(3500);
    const r = await send('Runtime.evaluate', { expression: PAGE_CHECK, awaitPromise: true, returnByValue: true });
    const res = r.result?.result?.value;
    const title = `${route} · ${view.theme} · ${view.width}px`;
    if (!res) { console.log(`✗ ${title}: não foi possível analisar`); errors++; continue; }
    const focus = await FOCUS_CHECK(view);
    const errs = [...res.errors, ...focus], warns = res.warnings;
    errors += errs.length; warnings += warns.length;
    console.log(`${errs.length ? '✗' : warns.length ? '!' : '✓'} ${title}: ${errs.length} erros, ${warns.length} avisos`);
    for (const e of errs.slice(0, 8)) console.log('    ' + e);
    for (const w of warns.slice(0, 3)) console.log('    (aviso) ' + w);
  }
}
console.log(`\nTotal: ${errors} erros, ${warnings} avisos.`);
stop();
process.exit(errors || (strict && warnings) ? 1 : 0);
