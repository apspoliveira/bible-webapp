// Offline/installable cache for the Bible memorization app. Bump CACHE_NAME
// whenever any listed file's content changes (including the data/*.js
// bundles after re-running their build scripts) so clients pick up the new
// version instead of serving stale cached assets forever.
var CACHE_NAME = 'biblia-app-v395';

var ASSETS = [
  './',
  'index.html',
  'crossrefs.html',
  'verse-list-generator.html',
  'daily-crossrefs.html',
  'commentary-ranking.html',
  'highlight-ranking.html',
  'tcr-chain.html',
  'commentary.html',
  'study-library.html',
  'mark-bible.html',
  'escola-sabatina.html',
  'biblia.html',
  'bible-study.css',
  'bible-study.js',
  'sabbath-school.css',
  'sabbath-school.js',
  'sabbath-school-refs.js',
  'sabbath-school-study.js',
  'sabbath-school-bible-search.js',
  'free-practice-link.js',
  'message-ideas-store.js',
  'practice-source-context.js',
  'inline-practice.js',
  'practice-source-context.css',
  'crossrefs.css',
  'crossrefs-utils.js',
  'crossrefs.js',
  'commentary-references.js',
  'verse-list.js',
  'prophecy-references.js',
  'daily-crossrefs.css',
  'daily-crossrefs-data.js',
  'daily-crossrefs.js',
  'commentary-ranking.css',
  'commentary-ranking-data.js',
  'commentary-ranking.js',
  'highlight-ranking.css',
  'highlight-ranking-data.js',
  'highlight-ranking.js',
  'tcr-chain.js',
  'commentary.js',
  'commentary-books.js',
  'study-library.js',
  'library-groups.js',
  'study-assistant.js',
  'study-assistant.css',
  'music-licensed.js',
  'study-books.js',
  'study-book-paths.js',
  'study-reference-options.js',
  'study-verse-export.js',
  'study-page-numbers.js',
  'study-return.js',
  'local-translation.js',
  'mark-bible.css',
  'mark-bible.js',
  'mark-archive.js',
  'word-marks.js',
  'memoList.js',
  'verse-suggestions.js',
  'manifest.json',
  'style.css',
  'app.js',
  'autocomplete.js',
  'bdb.js',
  'bdbTranslate.js',
  'concordance.js',
  'dataloader.js',
  'dicts.js',
  'easton.js',
  'eastonPopup.js',
  'studypanel.js',
  'editorSettings.js',
  'fileStorage.js',
  'fileapp.js',
  'highlight.js',
  'thayer.js',
  'refs.js',
  'topics.js',
  'tsk.js',
  'data/bdb_lexicon.js',
  'data/bdb_refs.js',
  'data/lxx_refs.js',
  'data/bible_kjv.js',
  'data/bible_pt.js',
  'data/pericopes_pt_BSB.tsv',
  'data/bible_pt_ms.js',
  'data/easton.js',
  'data/easton_pt.js',
  'data/smith.js',
  'data/cbc.js',
  'data/highlight_words.js',
  'data/md_files.js',
  'data/pt_dictionary.js',
  'data/thayer_lexicon.js',
  'data/thayer_refs.js',
  'data/tcr_refs.js',
  'data/torrey_refs.js',
  'data/nave_refs.js',
  'data/tsk_refs.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js'
];

ASSETS = ASSETS.map(function (asset) {
  if (/^[^/]+\.js$/.test(asset)) return 'src/js/' + asset;
  if (/^[^/]+\.css$/.test(asset)) return 'src/css/' + asset;
  return asset;
});
ASSETS.push('src/js/app-shell.js', 'src/css/app-shell.css', 'src/css/design-system.css',
  'src/fonts/inter-latin-wght-normal.woff2', 'src/fonts/inter-latin-ext-wght-normal.woff2',
  'src/fonts/fraunces-latin-opsz-normal.woff2', 'src/fonts/fraunces-latin-ext-opsz-normal.woff2',
  'src/fonts/literata-latin-wght-normal.woff2', 'src/fonts/literata-latin-ext-wght-normal.woff2',
  // React app shell (frontend/ build). Its hashed assets are cached on first use.
  'app/index.html');

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names.filter(function (n) { return n.indexOf('biblia-app-') === 0 && n !== CACHE_NAME; }).map(function (n) { return caches.delete(n); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;

  var url = new URL(event.request.url);
  if (url.origin === 'http://127.0.0.1:11434') return;
  if (url.hostname === 'notebook.googleapis.com' || url.hostname === 'accounts.google.com') return;
  // Sabbath School lessons (API, covers, PDFs) change every week: never serve
  // them from this cache. The page keeps its own offline copy in localStorage.
  if (/(^|\.)adventech\.io$/.test(url.hostname)) return;
  if (url.origin === self.location.origin &&
      (url.pathname.indexOf('/data/commentary/') !== -1 ||
       url.pathname.indexOf('/data/commentary-andrews/') !== -1 ||
       url.pathname.indexOf('/data/study-books/') !== -1 ||
       url.pathname === '/data/grisda-articles.json' ||
       url.pathname === '/app-health' || url.pathname === '/commentary-index' || url.pathname === '/commentary-pdf' ||
       url.pathname === '/commentary-verse' || url.pathname === '/commentary-page' ||
       url.pathname === '/resource-books' || url.pathname === '/magazines' ||
       url.pathname === '/dissertations' || url.pathname === '/literature' || url.pathname === '/youtube' || url.pathname === '/poetry' ||
       url.pathname === '/youtube-listings' || url.pathname === '/youtube-verses' || url.pathname === '/youtube-item' ||
       url.pathname === '/library-verses' || url.pathname === '/practice-context' ||
       url.pathname === '/transcript-sources' || url.pathname === '/transcript-queue' || url.pathname === '/transcript-text' || url.pathname === '/live-status')) {
    return;
  }

  // Page navigations: try the network first (so an online reload always
  // gets the latest index.html), fall back to cache when offline.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(function () {
        return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          // Offline: every /app/ route is served by the React app's index.html.
          if (url.pathname.indexOf('/app') === 0) return caches.match('app/index.html');
          return caches.match('index.html');
        });
      })
    );
    return;
  }

  // App code (small same-origin js/css): network first so edits show up on
  // the next reload, falling back to the cache when offline.
  if (url.origin === self.location.origin && /\.(js|mjs|css)$/.test(url.pathname) && url.pathname.indexOf('/data/') === -1) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' }).then(function (response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      }).catch(function () { return caches.match(event.request, { ignoreSearch: true }); })
    );
    return;
  }

  // Everything else (data, icons): these are static,
  // content-addressed-by-rebuild assets -- serve from cache instantly when
  // present, and only hit the network on a cache miss.
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
      return cached || fetch(event.request).then(function (response) {
        if (response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return response;
      });
    })
  );
});
