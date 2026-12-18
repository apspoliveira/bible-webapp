// Size budget: fails the build when the first-load JavaScript or the CSS grows past the limit (gzip, in kB).
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../app/assets');
const html = readFileSync(join(dir, '../index.html'), 'utf8');
const entry = [...html.matchAll(/(?:src|href)="\/app\/assets\/([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const LIMITS = { js: 260, css: 70 };
let failed = false;
for (const file of entry) {
  const kind = file.endsWith('.css') ? 'css' : 'js';
  const kb = gzipSync(readFileSync(join(dir, file))).length / 1024;
  const ok = kb <= LIMITS[kind];
  failed ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${file} ${kb.toFixed(1)} kB gzip (limit ${LIMITS[kind]})`);
}
const total = readdirSync(dir).filter((f) => f.endsWith('.js')).length;
console.log(`${total} script chunks in total`);
if (failed) process.exit(1);
