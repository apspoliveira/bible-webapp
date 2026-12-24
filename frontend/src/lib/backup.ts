/**
 * Backup of everything the person did that only lives in this browser: localStorage (reading progress, notebook, memorisation,
 * meditations, practices, settings) and the two IndexedDB stores (practice files and the word-mark archive). Caches are left
 * out: they are fetched again. Restoring writes over what has the same name and keeps the rest.
 */
const APP = 'bible-webapp-backup';
const CACHES = ['bibleTranslationCache.v1', 'bibleTranslationQuotaUntil.v1', 'bdbPt:', 'sabbathSchool.cache.v1:'];
export const DATABASES = [
  { name: 'biblia-files', store: 'files', keyPath: 'path' },
  { name: 'bible-word-mark-archive', store: 'chapters', keyPath: 'id' },
];

export interface Backup {
  app: typeof APP;
  version: 1;
  at: string;
  storage: Record<string, string>;
  databases: Record<string, Record<string, unknown>[]>;
}

const isCache = (key: string) => CACHES.some((c) => (c.endsWith(':') ? key.startsWith(c) : key === c));

export function readStorage(store: Storage = localStorage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i)!;
    if (!isCache(key)) out[key] = store.getItem(key)!;
  }
  return out;
}

function open({ name, store, keyPath }: (typeof DATABASES)[number]) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    // same shape as src/js/fileStorage.js and mark-archive.js create
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });

export async function createBackup(): Promise<Backup> {
  const databases: Backup['databases'] = {};
  if (typeof indexedDB !== 'undefined')
    for (const spec of DATABASES) {
      const db = await open(spec);
      const tx = db.transaction(spec.store, 'readonly');
      const request = tx.objectStore(spec.store).getAll();
      await finished(tx);
      databases[spec.name] = request.result as Record<string, unknown>[];
      db.close();
    }
  return { app: APP, version: 1, at: new Date().toISOString(), storage: readStorage(), databases };
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Throws, in words for the person, when the file is not a backup of this app. Nothing is written here. */
export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('O ficheiro não se consegue ler: não é uma cópia de segurança desta app.');
  }
  if (!isObject(data) || data.app !== APP || data.version !== 1 || !isObject(data.storage) || !Object.values(data.storage).every((v) => typeof v === 'string') || !isObject(data.databases))
    throw new Error('Este ficheiro não é uma cópia de segurança desta app.');
  for (const { name, keyPath } of DATABASES) {
    const rows = data.databases[name] ?? [];
    if (!Array.isArray(rows) || !rows.every((r) => isObject(r) && typeof r[keyPath] === 'string')) throw new Error('A cópia de segurança está danificada.');
  }
  return data as unknown as Backup;
}

export async function restoreBackup(backup: Backup) {
  for (const spec of DATABASES) {
    const rows = backup.databases[spec.name];
    if (!rows?.length) continue;
    const db = await open(spec);
    const tx = db.transaction(spec.store, 'readwrite');
    rows.forEach((row) => tx.objectStore(spec.store).put(row));
    await finished(tx);
    db.close();
  }
  for (const [key, value] of Object.entries(backup.storage)) if (!isCache(key)) localStorage.setItem(key, value);
}
