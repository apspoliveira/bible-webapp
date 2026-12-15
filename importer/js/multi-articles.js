// sites.html: downloads the queued articles of several sites at the same time.
// Each slot works on a different site, so a site never gets more than one request at once (and waits
// "pause" seconds between two); a site that refuses scripts is left out of the run after a few refusals.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SELECTION_KEY = 'multiSites';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function api(path, body) {
    var options = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var e = new Error(data.error || 'Erro HTTP ' + r.status); e.blocked = !!data.blocked; e.noVerses = !!data.noVerses; throw e; }
        return data;
      });
    });
  }

  var sites = [], selected = {}, run = null, discovering = false;
  try { selected = JSON.parse(localStorage.getItem(SELECTION_KEY) || '{}') || {}; } catch (e) { selected = {}; }
  function saveSelection() { try { localStorage.setItem(SELECTION_KEY, JSON.stringify(selected)); } catch (e) { /* none */ } }

  function left(s) { return s.new + s.failed + s.blocked; }
  function percent(s) { return s.total ? s.finished / s.total : 0; }
  function plain(t) { return String(t || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

  function shown() {
    var q = plain($('sFilter').value).trim();
    var list = sites.filter(function (s) {
      if (run && run.sites[s.id]) return true;
      if (s.total && !left(s)) return false;  // finished sites leave the list; those with nothing queued yet stay
      return !q || plain(s.name).indexOf(q) !== -1;
    }).filter(function (s) { return !q || plain(s.name).indexOf(q) !== -1; });
    var order = $('sOrder').value;
    list.sort(function (a, b) {
      if (order === 'name') return String(a.name).localeCompare(String(b.name));
      if (order === 'total') return b.total - a.total;
      return left(b) - left(a);
    });
    return list;
  }

  function rowHtml(s) {
    var pct = Math.floor(percent(s) * 100), parts = [];
    if (s.skipped) parts.push(s.skipped + ' sem versículos');
    if (s.blocked) parts.push(s.blocked + ' bloqueados');
    if (s.failed) parts.push(s.failed + ' com erro');
    var state = run && run.sites[s.id];
    var running = state && !state.over;
    var sub = !s.total ? 'ainda sem artigos na fila' + (s.preset ? ' (pode procurá-los)' : '') : (parts.join(' · ') || 'nada tratado ainda');
    if (state && state.note) sub = state.note;
    return '<label class="site-row' + (running ? ' running' : '') + '">' +
      '<input type="checkbox" class="form-check-input flex-shrink-0" data-pick="' + escapeHtml(s.id) + '"' + (selected[s.id] ? ' checked' : '') + '>' +
      '<span class="name"><strong>' + escapeHtml(s.name) + '</strong>' + (running ? ' <span class="badge text-bg-warning">a descarregar</span>' : '') +
      (state && state.over && state.stopped ? ' <span class="badge text-bg-danger">parado</span>' : '') +
      '<br><span class="small text-secondary">' + escapeHtml(sub) + '</span></span>' +
      '<span class="numbers"><span class="small"><strong>' + s.finished.toLocaleString('pt-PT') + '</strong> de ' + s.total.toLocaleString('pt-PT') +
      ' (' + pct + '%) · faltam ' + left(s).toLocaleString('pt-PT') + '</span><div class="progress mt-1"><div class="progress-bar" style="width:' + pct + '%"></div></div></span></label>';
  }

  function render() {
    var list = shown();
    $('siteList').innerHTML = list.length ? list.map(rowHtml).join('') : '<p class="text-secondary p-3 mb-0">Nenhum site para mostrar.</p>';
    summary();
  }

  function summary() {
    var total = 0, finished = 0, picked = 0, pickedLeft = 0, empty = 0;
    sites.forEach(function (s) {
      total += s.total; finished += s.finished;
      if (selected[s.id]) { picked++; pickedLeft += left(s); if (!s.total && s.preset) empty++; }
    });
    $('sSummary').textContent = sites.length + ' sites · ' + finished.toLocaleString('pt-PT') + ' de ' + total.toLocaleString('pt-PT') +
      ' artigos tratados · ' + picked + ' selecionados, com ' + pickedLeft.toLocaleString('pt-PT') + ' por descarregar.';
    $('sStart').disabled = !!run || !pickedLeft;
    $('sDiscover').disabled = discovering || !!run || !empty;
    $('sDiscover').textContent = 'Procurar artigos dos selecionados' + (empty ? ' (' + empty + ' sem artigos)' : '');
  }

  function load() {
    $('sSummary').textContent = 'A ler os sites…';
    return api('/article-progress?lang=' + encodeURIComponent($('sLang').value)).then(function (data) {
      sites = data.sites || [];
      render();
    }).catch(function (e) { $('sSummary').textContent = 'Não foi possível ler os sites: ' + e.message; });
  }

  $('siteList').addEventListener('change', function (event) {
    var id = event.target.getAttribute && event.target.getAttribute('data-pick');
    if (!id) return;
    if (event.target.checked) selected[id] = 1; else delete selected[id];
    saveSelection();
    summary();
  });
  ['sFilter', 'sOrder'].forEach(function (id) { $(id).addEventListener('input', render); });
  $('sLang').addEventListener('change', load);
  $('sRefresh').addEventListener('click', load);
  $('sClear').addEventListener('click', function () { selected = {}; saveSelection(); render(); });
  $('sSelectShown').addEventListener('click', function () { shown().forEach(function (s) { selected[s.id] = 1; }); saveSelection(); render(); });
  $('sParallel').value = localStorage.getItem('multiSitesParallel') || '4';
  $('sPause').value = localStorage.getItem('multiSitesPause') || '10';
  function parallel() { var n = Math.floor(+$('sParallel').value); return n >= 1 ? Math.min(n, 100) : 1; }
  $('sParallel').addEventListener('change', function () { localStorage.setItem('multiSitesParallel', String(parallel())); });
  $('sPause').addEventListener('change', function () { localStorage.setItem('multiSitesPause', this.value); });

  // ---- find the articles of the selected ready-made sites that have none queued yet (one site after the other)
  $('sDiscover').addEventListener('click', function () {
    var todo = sites.filter(function (s) { return selected[s.id] && !s.total && s.preset; });
    if (!todo.length || discovering) return;
    discovering = true;
    summary();
    var found = 0, bad = 0;
    (function next() {
      var s = todo.shift();
      if (!s) {
        discovering = false;
        $('sStatus').textContent = 'Procura terminada: ' + found + ' artigos novos' + (bad ? ', ' + bad + ' sites sem listagem automática' : '') + '.';
        load();
        return;
      }
      var added = 0;
      (function page(cursor) {
        $('sStatus').textContent = 'A procurar em ' + s.name + '… ' + added + ' artigos (' + todo.length + ' sites à espera)';
        api('article-discover', { source: s.preset.kind, base: s.preset.base, cursor: cursor }).then(function (r) {
          added += r.added; found += r.added;
          if (r.next) return page(r.next);
          setTimeout(next, 1000);
        }).catch(function () { bad++; setTimeout(next, 1000); });
      })(0);
    })();
  });

  // ---- the run happens on the server (scripts/article_runner.py): every site in its own thread, one request at a
  // time per site, and it goes on if this page is closed.
  var poller = null, lastLoad = 0;

  function applyStatus(st) {
    run = st.running ? st : null;
    var text = st.saved + ' guardados, ' + st.silent + ' sem versículos, ' + st.blocked + ' bloqueados, ' + st.failed + ' com erro · ' +
      st.sitesLeft + ' de ' + st.sitesTotal + ' sites ainda com artigos. ';
    if (st.running) text = (st.stopping ? 'A parar… ' : st.activeNow + ' sites a descarregar ao mesmo tempo (' + st.slots + ' em paralelo). Pode fechar esta página. ') + text;
    else text = (st.message || 'Terminado.') + ' ' + text;
    $('sStatus').textContent = text;
    $('sStart').classList.toggle('d-none', !!st.running);
    $('sStop').classList.toggle('d-none', !st.running);
    if (Date.now() - lastLoad > 8000 || !st.running) { lastLoad = Date.now(); load(); } else render();
  }

  function poll() {
    if (poller) return;
    poller = setInterval(function () {
      api('/article-run-status').then(function (st) {
        applyStatus(st);
        if (!st.running) { clearInterval(poller); poller = null; }
      }).catch(function () {});
    }, 2000);
  }

  function start() {
    var ids = sites.filter(function (s) { return selected[s.id] && left(s); }).map(function (s) { return s.id; });
    if (!ids.length || run) return;
    var slots = $('sAll').checked ? ids.length : parallel();
    $('sStart').disabled = true;
    api('/article-run', { ids: ids, slots: slots, pause: +$('sPause').value, lang: $('sLang').value }).then(function (st) {
      applyStatus(st); poll();
    }, function (e) { $('sStatus').textContent = 'Não foi possível começar: ' + e.message; }).then(function () { $('sStart').disabled = false; });
  }

  $('sAll').checked = localStorage.getItem('multiSitesAll') === '1';
  function syncAll() { $('sParallel').disabled = $('sAll').checked; }
  $('sAll').addEventListener('change', function () { localStorage.setItem('multiSitesAll', this.checked ? '1' : '0'); syncAll(); });
  syncAll();
  $('sStart').addEventListener('click', start);
  $('sStop').addEventListener('click', function () { api('/article-run-stop', {}).then(applyStatus); });
  load().then(function () { return api('/article-run-status'); }).then(function (st) { if (st.running) { applyStatus(st); poll(); } }).catch(function () {});
})();
