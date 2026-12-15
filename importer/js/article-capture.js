// artigo-captura.html: the queue of articles, like transcricoes.html for videos.
// The server (scripts/article_queue.py, article_capture.py) finds, downloads and saves the articles;
// sites that refuse scripts are captured from the person's own browser with two bookmarks:
// "Guardar artigo" (reads the open article) and "Recolher ligações" (adds an archive page's links
// to the queue). Those bookmarks open this page with their data after the # of the address.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var PAUSE_KEY = 'articleQueuePause', SITE_KEY = 'articleQueueSite';
  var MAX_TABS = 8, STOP_AFTER_BLOCKED = 5;

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function api(path, body) {
    var options = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var error = new Error(data.error || 'Erro HTTP ' + r.status);
          error.blocked = !!data.blocked;
          error.noVerses = !!data.noVerses;
          throw error;
        }
        return data;
      });
    });
  }

  // ------------------------------------------------------------ the two bookmarks
  // They run on another site's page, so they are plain code with no // comments.

  function articleReader(app) {
    var d = document;
    function meta(name) {
      var e = d.querySelector('meta[property="' + name + '"],meta[name="' + name + '"]');
      return e && e.content ? e.content.trim() : '';
    }
    function text(e) { return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
    var h1 = d.querySelector('h1');
    var title = meta('og:title') || text(h1) || d.title;
    var author = meta('author') || meta('article:author') || text(d.querySelector('[rel=author],[itemprop=author],.author,.byline'));
    var timeTag = d.querySelector('time[datetime]');
    var date = meta('article:published_time') || meta('date') || meta('DC.date') || (timeTag ? timeTag.getAttribute('datetime') : '');
    var paragraphs = [];
    var chosen = (window.getSelection && String(window.getSelection())) || '';
    if (chosen.trim().length > 200) {
      chosen.split(/\n+/).forEach(function (line) { line = line.replace(/\s+/g, ' ').trim(); if (line) paragraphs.push(line); });
    } else {
      var selectors = ['[itemprop=articleBody]', 'article', '.entry-content', '.post-content', '.article-content', '.article-body',
        'main', '[role=main]', '#content', 'body'];
      var root = null;
      for (var i = 0; i < selectors.length && !root; i++) {
        var best = null;
        Array.prototype.forEach.call(d.querySelectorAll(selectors[i]), function (e) {
          if (!best || (e.innerText || '').length > (best.innerText || '').length) best = e;
        });
        if (best && (best.innerText || '').length > 600) root = best;
      }
      root = root || d.body;
      var skip = 'nav,aside,footer,header,form,figure,script,style,noscript,button,[class*=share],[class*=comment],[class*=related],[class*=menu],[class*=cookie],[class*=newsletter],[class*=subscribe]';
      var seen = {};
      Array.prototype.forEach.call(root.querySelectorAll('p,h1,h2,h3,h4,li,blockquote'), function (e) {
        if (e.closest(skip) || e.querySelector('p,li,blockquote,h1,h2,h3,h4')) return;
        var t = (e.innerText || '').replace(/\s+/g, ' ').trim();
        if (t.length < 2 || seen[t] || t === title.trim()) return;
        seen[t] = 1;
        paragraphs.push(t);
      });
    }
    var data = JSON.stringify({ url: location.href, title: title, author: author, date: date, language: d.documentElement.lang || '', paragraphs: paragraphs });
    if (data.length > 1500000) { alert('O artigo é demasiado grande para o favorito: selecione só parte do texto e tente outra vez.'); return; }
    var w = window.open(app + '/artigo-captura.html#' + encodeURIComponent(data), 'artigo-captura', 'width=520,height=360');
    if (!w) alert('O navegador bloqueou a janela da app. Permita pop-ups deste site e carregue outra vez no favorito.');
  }

  function linksReader(app) {
    var d = document;
    var host = location.hostname.replace(/^www\./, '');
    var sel = window.getSelection && window.getSelection().rangeCount ? window.getSelection() : null;
    var picked = sel && String(sel).length > 0 ? sel : null;
    var out = [], seen = {};
    Array.prototype.forEach.call(d.querySelectorAll('a[href]'), function (a) {
      var u;
      try { u = new URL(a.href); } catch (e) { return; }
      if (!/^https?:$/.test(u.protocol) || u.hostname.replace(/^www\./, '') !== host) return;
      if (/\.(jpe?g|png|gif|webp|svg|pdf|mp3|mp4|zip|css|js)$/i.test(u.pathname) || u.pathname.length < 8) return;
      if (a.closest('nav,header,footer,aside,[role=navigation],[class*=menu],[class*=cookie]')) return;
      if (picked && !picked.containsNode(a, true)) return;
      var t = (a.innerText || a.textContent || a.title || '').replace(/\s+/g, ' ').trim();
      if (t.length < 12) return;
      u.hash = '';
      if (u.href === location.href.split('#')[0] || seen[u.href]) return;
      seen[u.href] = 1;
      out.push({ url: u.href, title: t.slice(0, 200) });
    });
    if (!out.length) { alert('Não encontrei ligações a artigos nesta página. Abra uma página de arquivo, de pesquisa ou de uma secção.'); return; }
    var data = JSON.stringify({ links: out.slice(0, 3000), page: location.href });
    if (data.length > 1500000) { alert('Há ligações a mais: selecione só uma parte da página e tente outra vez.'); return; }
    var w = window.open(app + '/artigo-captura.html#' + encodeURIComponent(data), 'artigo-captura', 'width=520,height=360');
    if (!w) alert('O navegador bloqueou a janela da app. Permita pop-ups deste site e carregue outra vez no favorito.');
  }

  function code(fn) {  // one line, so it also works pasted into a bookmark's address
    return '(' + fn.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(location.origin) + ')';
  }
  function bookmarkletHref(fn) { return 'javascript:' + encodeURIComponent(code(fn)); }

  // ------------------------------------------------------------ opened by a bookmark

  function report(result, into) {
    into.className = 'text-success';
    into.textContent = '✓ Guardado: «' + result.title + '» (' + result.paragraphs + ' parágrafos) em ' + result.issue +
      ' · ' + result.articles + (result.articles === 1 ? ' artigo' : ' artigos') + ' neste número.';
  }

  var captured = null;
  try {
    if (location.hash.length > 1) captured = JSON.parse(decodeURIComponent(location.hash.slice(1)));
  } catch (e) { captured = null; }

  if (captured) {
    $('home').classList.add('d-none');
    $('saving').classList.remove('d-none');
    history.replaceState(null, '', location.pathname);  // what was read is not kept in the address
    $('closeBtn').addEventListener('click', function () { window.close(); });
    if (Array.isArray(captured.links)) {
      $('savingTitle').textContent = 'Juntar à fila de artigos';
      $('msg').textContent = 'A juntar ' + captured.links.length + ' ligações…';
      api('article-queue-add', { links: captured.links }).then(function (r) {
        $('msg').className = 'text-success';
        $('msg').textContent = '✓ ' + r.added + (r.added === 1 ? ' artigo novo' : ' artigos novos') + ' na fila' +
          (r.known ? ' (' + r.known + ' já estavam)' : '') + '. Escolha-os na página «Importar artigos».';
        $('openBook').classList.add('d-none');
        $('openQueue').classList.remove('d-none');
        $('done').classList.remove('d-none');
      }).catch(function (error) {
        $('msg').className = error.noVerses ? 'text-secondary' : 'text-danger';
        $('msg').textContent = error.noVerses ? 'ℹ️ ' + error.message : error.message;
        $('openBook').classList.add('d-none');
        $('done').classList.remove('d-none');
      });
    } else {
      $('msg').textContent = 'A guardar «' + (captured.title || '') + '»…';
      api('article-save', captured).then(function (result) {
        report(result, $('msg'));
        $('openBook').href = result.href;
        $('done').classList.remove('d-none');
      }).catch(function (error) {
        $('msg').className = 'text-danger';
        $('msg').textContent = error.message;
        $('openBook').classList.add('d-none');
        $('done').classList.remove('d-none');
      });
    }
    return;
  }

  // ------------------------------------------------------------ the queue

  var items = [], counts = {}, sites = [], shown = 0;
  var picked = {};                 // url -> true: the ticked articles
  var wholeQueue = false, excluded = {};  // "Selecionar tudo": the whole list, except what is unticked
  var current = null, opened = {}, tried = {}, batch = null, previewRun = 0;

  function eligible(item) { return (item.status === 'new' || item.status === 'failed') && !tried[item.url]; }
  function isPicked(item) { return wholeQueue ? !excluded[item.url] : !!picked[item.url]; }
  function pickedItems() { return items.filter(isPicked); }
  function nextItems() { return items.filter(eligible).slice(0, 10); }
  function queryString() {
    return 'article-queue?site=' + encodeURIComponent($('siteSel').value) + '&show=' + encodeURIComponent($('fShow').value) + '&lang=' + encodeURIComponent($('fLang').value) +
      '&q=' + encodeURIComponent($('fQ').value.trim());
  }

  var STATUS_BADGE = { new: ['secondary', 'por descarregar'], saved: ['success', 'guardado'], blocked: ['warning', 'bloqueado'],
    failed: ['danger', 'erro'], skipped: ['light', 'saltado'] };

  function loadQueue(keepPreview) {
    return api(queryString()).then(function (data) {
      items = data.items || [];
      counts = data.counts || {};
      sites = data.sites || [];
      shown = data.shown || 0;
      renderSites();
      renderStatus();
      renderQueue();
      updateBatch();
      if (!keepPreview && (!current || !items.some(function (i) { return i.url === current.url; }))) choose(items[0] || null);
    }).catch(function (e) { $('queueStatus').textContent = e.message; });
  }

  function renderSites() {
    var selected = $('siteSel').value || localStorage.getItem(SITE_KEY) || '';
    var total = sites.reduce(function (n, s) { return n + s.total; }, 0);
    function option(s) {
      return '<option value="' + escapeHtml(s.id) + '">' + escapeHtml(s.name) + ' · ' + (s.total ? s.saved + '/' + s.total + ' guardados' : 'por procurar') + '</option>';
    }
    var withItems = sites.filter(function (s) { return s.total; }), empty = sites.filter(function (s) { return !s.total; });
    $('siteSel').innerHTML = '<option value="">Todos os sites (' + total + ')</option>' +
      (withItems.length ? '<optgroup label="Com artigos na fila (' + withItems.length + ')">' + withItems.map(option).join('') + '</optgroup>' : '') +
      (empty.length ? '<optgroup label="Sites por procurar (' + empty.length + ')">' + empty.map(option).join('') + '</optgroup>' : '');
    $('siteSel').value = sites.some(function (s) { return s.id === selected; }) ? selected : '';
    showSiteFind();
  }

  function renderStatus() {
    var site = sites.find(function (s) { return s.id === $('siteSel').value; });
    var total = site ? site.total : sites.reduce(function (n, s) { return n + s.total; }, 0);
    var saved = site ? site.saved : counts.saved || 0;
    $('queueProgress').classList.toggle('d-none', !total);
    $('queueProgress').firstElementChild.style.width = (total ? Math.round(100 * saved / total) : 0) + '%';
    $('queueStatus').textContent = total ? saved + ' de ' + total + ' guardados' +
      (counts.blocked ? ', ' + counts.blocked + ' bloqueados' : '') + (counts.failed ? ', ' + counts.failed + ' com erro' : '') +
      '; ' + shown + ' nesta lista.' : 'A fila está vazia: procure os artigos de um site, ou recolha ligações com o favorito.';
  }

  function renderQueue() {
    $('queueList').innerHTML = items.length ? items.map(function (item, i) {
      var badge = STATUS_BADGE[item.status] || STATUS_BADGE.new;
      return '<div class="list-group-item list-group-item-action d-flex gap-2' + (current && current.url === item.url ? ' active' : '') + '">' +
        '<input type="checkbox" class="form-check-input flex-shrink-0" data-pick="' + i + '"' + (isPicked(item) ? ' checked' : '') +
        ' aria-label="Selecionar ' + escapeHtml(item.title) + '">' +
        '<button type="button" class="item-title" data-index="' + i + '"><div>' + escapeHtml(item.title || item.url) + '</div>' +
        '<div class="text-secondary">' + escapeHtml(item.siteName || item.site) + (item.date ? ' · ' + escapeHtml(item.date) : '') +
        ' · <span class="badge text-bg-' + badge[0] + ' fw-normal"' + (item.error ? ' title="' + escapeHtml(item.error) + '"' : '') + '>' +
        (item.status === 'skipped' && /vers[ií]culos/.test(item.error || '') ? 'sem versículos' : badge[1]) + '</span>' +
        (batch && batch.active === item.url ? ' · a descarregar…' : '') +
        (opened[item.url] ? ' · <i class="bi bi-box-arrow-up-right"></i> aberto' : '') + '</div></button></div>';
    }).join('') : '<p class="text-secondary mb-0">' + ($('fShow').value === '' ? 'Não há artigos por descarregar nesta lista.' : 'Nada nesta lista.') + '</p>';
  }

  // ------------------------------------------------------------ the article shown on the right

  function setButtons(item, state) {
    $('artOpen').classList.toggle('d-none', !item);
    if (item) $('artOpen').href = item.url;
    $('artSave').classList.toggle('d-none', !item || item.status === 'saved' || state === 'blocked');
    $('artSkip').classList.toggle('d-none', !item || item.status === 'saved' || item.status === 'skipped');
    $('artLibrary').classList.toggle('d-none', !(item && item.status === 'saved' && item.book));
    if (item && item.book) $('artLibrary').href = 'http://localhost:8791/study-library.html?collection=magazine&studyBook=' + encodeURIComponent(item.book);
  }

  function choose(item) {
    current = item || null;
    var run = ++previewRun;
    $('artTitle').textContent = item ? (item.title || item.url) : 'Escolha um artigo à esquerda';
    $('artMeta').textContent = item ? [item.siteName || item.site, item.date].filter(Boolean).join(' · ') : '';
    $('artStatus').textContent = '';
    setButtons(item, '');
    $('articleText').innerHTML = item ? '<span class="text-secondary">A carregar o artigo…</span>' : '<span class="text-secondary">O texto do artigo aparece aqui.</span>';
    renderQueue();
    if (!item) return;
    api('article-text?url=' + encodeURIComponent(item.url)).then(function (page) {
      if (run !== previewRun) return;
      if (page.title && !item.title) $('artTitle').textContent = page.title;
      $('articleText').innerHTML = (page.paragraphs || []).map(function (p) { return '<p>' + escapeHtml(p) + '</p>'; }).join('') ||
        '<span class="text-secondary">Sem texto.</span>';
      $('articleText').scrollTop = 0;
      $('artStatus').textContent = page.saved ? '✓ já está na biblioteca' : (page.paragraphs || []).length + ' parágrafos, ainda não guardado';
    }).catch(function (error) {
      if (run !== previewRun) return;
      if (error.blocked) {
        setButtons(item, 'blocked');
        $('articleText').innerHTML = '<div class="alert alert-warning mb-0">Este site recusa a descarga automática. Abra o artigo («Abrir no site») e carregue no favorito <b>📰 Guardar artigo</b>.</div>';
      } else {
        $('articleText').innerHTML = '<div class="alert alert-danger mb-0">' + escapeHtml(error.message) + '</div>';
      }
    });
  }

  $('artSave').addEventListener('click', function () {
    var item = current;
    if (!item) return;
    $('artSave').disabled = true;
    $('artStatus').textContent = 'A descarregar…';
    api('article-fetch', { url: item.url }).then(function (r) {
      $('artStatus').textContent = '✓ Guardado (' + r.paragraphs + ' parágrafos) em ' + r.issue;
      return loadQueue(true).then(function () { choose(items.find(function (i) { return i.url === item.url; }) || items[0] || null); });
    }).catch(function (error) {
      $('artStatus').textContent = error.noVerses ? 'ℹ️ Sem versículos: ' + error.message : error.message;
      if (error.blocked) setButtons(item, 'blocked');
      loadQueue(true);
    }).then(function () { $('artSave').disabled = false; });
  });
  $('artSkip').addEventListener('click', function () {
    if (!current) return;
    api('article-skip', { url: current.url }).then(function () { loadQueue(); });
  });

  // ------------------------------------------------------------ batch download

  function pauseSeconds() { return +$('batchPause').value; }

  function updateBatch() {
    var n = pickedItems().length;
    var fetchable = wholeQueue ? Math.max(0, shown - Object.keys(excluded).length) : n || nextItems().length;
    $('batchBar').classList.toggle('d-none', !items.length && !batch);
    $('batchFetch').classList.toggle('d-none', !!batch);
    $('batchFetch').disabled = !fetchable;
    $('batchFetch').textContent = fetchable === 1 ? 'Descarregar 1 artigo' : 'Descarregar ' + (fetchable || '') + ' artigos';
    $('batchStop').classList.toggle('d-none', !batch);
    $('batchPick').disabled = !!batch;
    $('batchAll').disabled = !!batch;
    $('batchAll').textContent = wholeQueue ? 'Desmarcar tudo' : 'Selecionar tudo';
    $('batchOpen').disabled = !n || !!batch || wholeQueue;
    $('batchOpen').textContent = n && !wholeQueue ? 'Abrir ' + Math.min(n, MAX_TABS) + ' no site' : 'Abrir selecionados';
  }

  function batchText(b) { return b.saved + (b.saved === 1 ? ' guardado' : ' guardados') + (b.blocked ? ', ' + b.blocked + ' bloqueados' : '') + (b.noVerses ? ', ' + b.noVerses + ' sem versículos' : '') +
    (b.failed ? ', ' + b.failed + ' com erro' : ''); }

  function startBatch() {
    if (batch) return;
    var list = wholeQueue ? items.filter(function (i) { return isPicked(i) && eligible(i); })
      : (pickedItems().length ? pickedItems() : nextItems());
    if (!list.length) return;
    var total = wholeQueue ? Math.max(0, shown - Object.keys(excluded).length) : list.length;
    batch = { queue: list.slice(), saved: 0, failed: 0, blocked: 0, noVerses: 0, done: 0, total: total, stopped: false, active: null, blockedRun: {} };
    picked = {};
    updateBatch();
    stepBatch(batch);
  }

  function endBatch(b, reason) {
    if (batch !== b) return;
    b.active = null;
    $('batchStatus').textContent = (reason || '✓ Terminado: ') + batchText(b) + '.';
    batch = null;
    loadQueue(true);
  }

  function stepBatch(b) {
    if (b.stopped) return endBatch(b, 'Parado: ');
    var item = b.queue.shift();
    if (!item) {
      if (!wholeQueue) return endBatch(b);
      return loadQueue(true).then(function () {
        b.queue = items.filter(function (i) { return isPicked(i) && eligible(i) && !excluded[i.url]; });
        if (!b.queue.length) return endBatch(b);
        stepBatch(b);
      });
    }
    tried[item.url] = true;
    b.active = item.url;
    $('batchStatus').textContent = b.done + ' de ' + b.total + ' feitos (' + batchText(b) + '). A descarregar «' + (item.title || item.url).slice(0, 60) + '»…';
    renderQueue();
    api('article-fetch', { url: item.url }).then(function () {
      b.saved++;
      b.blockedRun[item.site] = 0;
      item.status = 'saved';
    }, function (error) {
      if (error.blocked) {
        b.blocked++;
        b.blockedRun[item.site] = (b.blockedRun[item.site] || 0) + 1;
        item.status = 'blocked';
        if (b.blockedRun[item.site] >= STOP_AFTER_BLOCKED) {
          b.stopped = true;
          b.reason = 'O site «' + (item.siteName || item.site) + '» recusa descargas automáticas; use o favorito «Guardar artigo». ';
        }
      } else if (error.noVerses) {
        b.noVerses++;  // not an error: the article cites no verse, so it is not kept
        item.status = 'skipped';
      } else {
        b.failed++;
        item.status = 'failed';
        item.error = error.message;
      }
    }).then(function () {
      b.done++;
      b.active = null;
      renderQueue();
      if (b.stopped) return endBatch(b, b.reason || 'Parado: ');
      setTimeout(function () { stepBatch(b); }, pauseSeconds() * 1000);
    });
  }

  $('batchFetch').addEventListener('click', startBatch);
  $('batchStop').addEventListener('click', function () { if (batch) batch.stopped = true; });
  $('batchPick').addEventListener('click', function () {
    wholeQueue = false;
    excluded = {};
    picked = {};
    nextItems().forEach(function (i) { picked[i.url] = true; });
    renderQueue();
    updateBatch();
  });
  $('batchAll').addEventListener('click', function () {
    wholeQueue = !wholeQueue;
    picked = {};
    excluded = {};
    renderQueue();
    updateBatch();
  });
  $('batchOpen').addEventListener('click', function () {
    var list = pickedItems().slice(0, MAX_TABS), blocked = 0;
    list.forEach(function (item) {
      var w = window.open(item.url, '_blank');
      if (w) opened[item.url] = true; else blocked++;
    });
    $('batchStatus').textContent = blocked ? 'O navegador bloqueou ' + blocked + ' separadores: permita pop-ups para ' + location.origin + '.' :
      'Em cada separador carregue em «📰 Guardar artigo»; a fila actualiza-se sozinha.';
    renderQueue();
  });

  // an article saved by the bookmark in another tab settles its item here
  setInterval(function () {
    if (!Object.keys(opened).length || batch || document.hidden) return;
    api(queryString()).then(function (data) {
      Object.keys(opened).forEach(function (url) {
        var item = (data.items || []).find(function (i) { return i.url === url; });
        if (!item || item.status === 'saved') delete opened[url];
      });
      return loadQueue(true);
    }).catch(function () {});
  }, 5000);

  // the offline script (and other tabs) keep filling the queue: keep the counters current
  setInterval(function () {
    if (batch || discovering || document.hidden) return;
    api(queryString()).then(function (data) {
      counts = data.counts || counts;
      sites = data.sites || sites;
      shown = data.shown || 0;
      renderSites();
      renderStatus();
      updateBatch();
    }).catch(function () {});
  }, 10000);

  $('queueList').addEventListener('click', function (e) {
    var box = e.target.closest('input[data-pick]');
    if (box) {
      var item = items[+box.dataset.pick];
      if (wholeQueue) { if (box.checked) delete excluded[item.url]; else excluded[item.url] = true; }
      else if (box.checked) picked[item.url] = true; else delete picked[item.url];
      updateBatch();
      return;
    }
    var row = e.target.closest('[data-index]');
    if (row) choose(items[+row.dataset.index]);
  });

  $('siteSel').addEventListener('change', function () {
    localStorage.setItem(SITE_KEY, this.value);
    $('siteFindStatus').textContent = '';
    wholeQueue = false; excluded = {}; picked = {}; tried = {};
    current = null;
    loadQueue();
  });
  var savedLang = localStorage.getItem('articleLang');
  if (savedLang !== null && ['three', 'eng', 'por', 'spa', 'oth', ''].indexOf(savedLang) !== -1) $('fLang').value = savedLang;
  $('fLang').addEventListener('change', function () { localStorage.setItem('articleLang', this.value); });
  ['fShow', 'fLang', 'fQ'].forEach(function (id) {
    $(id).addEventListener('change', function () { wholeQueue = false; excluded = {}; picked = {}; current = null; loadQueue(); });
  });
  var savedPause = localStorage.getItem(PAUSE_KEY);
  if (['0', '2', '5', '10'].indexOf(savedPause) !== -1) $('batchPause').value = savedPause;
  $('batchPause').addEventListener('change', function () { localStorage.setItem(PAUSE_KEY, this.value); });

  // ------------------------------------------------------------ finding articles

  var discovering = false;
  function showDiscoverInputs() {
    var source = $('dSource').value;
    var preset = source.indexOf('|');  // ready-made site: "kind|address"
    if (preset > 0) { $('dBase').value = source.slice(preset + 1); source = source.slice(0, preset); }
    $('dBase').classList.toggle('d-none', source !== 'wordpress' && source !== 'sitemap');
    $('dLinks').classList.toggle('d-none', source !== 'links');
  }
  $('dSource').addEventListener('change', showDiscoverInputs);
  showDiscoverInputs();

  $('dGo').addEventListener('click', function () {
    var status = $('dStatus'), source = $('dSource').value.split('|')[0];
    if (discovering) { discovering = false; return; }
    if (source === 'links') {
      var links = $('dLinks').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
      if (!links.length) { status.textContent = 'Cole pelo menos uma ligação.'; return; }
      api('article-queue-add', { links: links }).then(function (r) {
        status.textContent = r.added + ' novos (' + r.known + ' já estavam).';
        $('dLinks').value = '';
        loadQueue();
      }).catch(function (e) { status.textContent = e.message; });
      return;
    }
    var base = $('dBase').value.trim();
    if ((source === 'wordpress' || source === 'sitemap') && !/^https?:\/\//i.test(base)) { status.textContent = 'Escreva o endereço do site (https://…).'; return; }
    runDiscover(source, base, status, $('dGo'), 'Procurar');
  });

  // the site chosen in the "Site" list: find its articles (the ready-made sites come with the queue listing)
  function chosenSite() { return sites.find(function (s) { return s.id === $('siteSel').value; }); }
  function showSiteFind() {
    var site = chosenSite();
    $('siteFind').classList.toggle('d-none', !(site && site.preset));
  }
  $('siteFind').addEventListener('click', function () {
    var site = chosenSite();
    if (discovering) { discovering = false; return; }
    if (site && site.preset) runDiscover(site.preset.kind, site.preset.base, $('siteFindStatus'), $('siteFind'), 'Procurar artigos deste site');
  });

  function runDiscover(source, base, status, button, label) {
    discovering = true;
    button.textContent = 'Parar';
    var added = 0, known = 0;
    (function step(cursor) {
      status.textContent = 'A procurar… ' + added + ' artigos novos, ' + known + ' já conhecidos.';
      api('article-discover', { source: source, base: base, cursor: cursor }).then(function (r) {
        added += r.added; known += r.known || 0;
        if (r.next && discovering) return step(r.next);
        status.textContent = (discovering ? '✓ ' : 'Parado: ') + added + ' artigos novos na fila (' + known + ' já conhecidos).';
      }).catch(function (error) {
        status.textContent = error.blocked ? 'Este site não deixa listar artigos automaticamente: use o favorito «Recolher ligações». (' + error.message + ')' : error.message;
      }).then(function () {
        if (!discovering || !status.textContent.startsWith('A procurar')) {
          discovering = false;
          button.textContent = label;
          loadQueue();
        }
      });
    })(0);
  }

  // ------------------------------------------------------------ bookmarks and manual paste

  $('bookmarklet').href = bookmarkletHref(articleReader);
  $('linksmark').href = bookmarkletHref(linksReader);
  [$('bookmarklet'), $('linksmark')].forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      alert('Arraste este botão para a barra de favoritos; não o use aqui.');
    });
  });
  function copyCode(fn) {
    var done = function (ok) { $('copyStatus').textContent = ok ? 'Copiado.' : 'Não foi possível copiar.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('javascript:' + code(fn)).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }
  $('copyArticle').addEventListener('click', function () { copyCode(articleReader); });
  $('copyLinks').addEventListener('click', function () { copyCode(linksReader); });

  $('manual').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('mMsg');
    msg.className = 'small text-secondary';
    msg.textContent = 'A guardar…';
    api('article-save', { url: $('mUrl').value.trim(), title: $('mTitle').value.trim(), author: $('mAuthor').value.trim(), date: '',
      language: '', paragraphs: $('mText').value.split(/\n+/) }).then(function (result) {
      report(result, msg);
      msg.insertAdjacentHTML('beforeend', ' <a href="' + escapeHtml(result.href) + '" target="_blank" rel="noopener">Abrir na biblioteca</a>');
      $('mText').value = '';
      loadQueue(true);
    }).catch(function (error) {
      msg.className = error.noVerses ? 'small text-secondary' : 'small text-danger';
      msg.textContent = error.noVerses ? 'ℹ️ ' + error.message : error.message;
    });
  });

  var savedSite = localStorage.getItem(SITE_KEY);
  if (savedSite) $('siteSel').innerHTML = '<option value="' + escapeHtml(savedSite) + '" selected></option>';
  loadQueue();
})();
