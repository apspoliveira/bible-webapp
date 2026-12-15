// sites.html: downloads the queued articles of several sites at the same time.
// Each slot works on a different site, so a site never gets more than one request at once (and waits
// "pause" seconds between two); a site that refuses scripts is left out of the run after a few refusals.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SELECTION_KEY = 'multiSites', STOP_AFTER_BLOCKED = 3;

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
  $('sParallel').addEventListener('change', function () { localStorage.setItem('multiSitesParallel', String(parallel())); if (run) fill(); });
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

  // ---- the run
  function start() {
    var ids = sites.filter(function (s) { return selected[s.id] && left(s); }).map(function (s) { return s.id; });
    if (!ids.length || run) return;
    run = { sites: {}, order: ids.slice(), busy: {}, slots: 0, saved: 0, noVerses: 0, failed: 0, blocked: 0, stopped: false, ticker: null, release: null };
    ids.forEach(function (id) { run.sites[id] = { over: false, buffer: null, tried: {}, blockedRun: 0, next: 0, note: '' }; });
    if (navigator.locks) {
      var r = run;
      navigator.locks.request('artigos-sites-' + Date.now(), function () { return run === r ? new Promise(function (res) { r.release = res; }) : null; }).catch(function () {});
    }
    $('sStart').classList.add('d-none');
    $('sStop').classList.remove('d-none');
    run.ticker = setInterval(status, 1000);
    fill();
    render();
  }

  function status() {
    if (!run) return;
    var active = Object.keys(run.busy).length;
    $('sStatus').textContent = (run.stopped ? 'A parar… ' : '') + active + ' sites a descarregar · ' + run.saved + ' guardados, ' + run.noVerses +
      ' sem versículos, ' + run.blocked + ' bloqueados, ' + run.failed + ' com erro.';
  }

  function finish(reason) {
    if (!run) return;
    clearInterval(run.ticker);
    if (run.release) run.release();
    var r = run;
    run = null;
    $('sStart').classList.remove('d-none');
    $('sStop').classList.add('d-none');
    $('sStatus').textContent = (reason || '✓ Terminado: ') + r.saved + ' guardados, ' + r.noVerses + ' sem versículos, ' + r.blocked + ' bloqueados, ' + r.failed + ' com erro.';
    load();
  }

  function fill() {
    // one slot = one site at a time; free slots take the sites that are not busy yet
    if (!run) return;
    Object.keys(run.sites).forEach(function (id) {
      var st = run.sites[id];
      if (run.stopped || st.over || run.busy[id] || st.waiting) return;
      if (Object.keys(run.busy).length >= parallel()) return;
      step(run, id);
    });
    if (!Object.keys(run.busy).length && !Object.keys(run.sites).some(function (id) { return run.sites[id].waiting; })) {
      finish(run.stopped ? 'Parado: ' : undefined);
    }
  }

  function nextItem(r, id) {
    var st = r.sites[id];
    function take() {
      var list = st.buffer || [];
      var item = list.find(function (i) { return i.status === 'new' && !st.tried[i.url]; }) ||
                 list.find(function (i) { return i.status === 'failed' && !st.tried[i.url]; });
      return item || null;
    }
    var item = take();
    if (item) return Promise.resolve(item);
    if (st.buffer && st.refilled) return Promise.resolve(null);
    return api('article-queue?site=' + encodeURIComponent(id) + '&show=&lang=' + encodeURIComponent($('sLang').value)).then(function (data) {
      st.buffer = data.items || [];
      st.refilled = true;
      var found = take();
      if (!found) return null;
      st.refilled = false;
      return found;
    });
  }

  function step(r, id) {
    var st = r.sites[id];
    r.busy[id] = true;
    nextItem(r, id).then(function (item) {
      if (!item) { st.over = true; st.note = '✓ nada mais por descarregar'; return; }
      st.tried[item.url] = true;
      st.note = 'a descarregar «' + (item.title || item.url).slice(0, 50) + '»';
      return api('article-fetch', { url: item.url }).then(function () {
        r.saved++; st.blockedRun = 0; item.status = 'saved';
      }, function (error) {
        if (error.blocked) {
          r.blocked++; st.blockedRun++; item.status = 'blocked';
          if (st.blockedRun >= STOP_AFTER_BLOCKED) { st.over = true; st.stopped = true; st.note = 'recusa descargas automáticas: use o favorito «Guardar artigo»'; }
        } else if (error.noVerses) { r.noVerses++; item.status = 'skipped'; }
        else { r.failed++; item.status = 'failed'; st.note = error.message; }
      });
    }).catch(function (e) { st.note = e.message; st.over = true; }).then(function () {
      delete r.busy[id];
      if (run !== r) return;
      if (!st.over && !r.stopped) {
        st.waiting = true;  // pause between two requests to the same site
        setTimeout(function () { st.waiting = false; if (run === r) fill(); }, +$('sPause').value * 1000);
      }
      render();
      fill();
    });
  }

  $('sStart').addEventListener('click', start);
  $('sStop').addEventListener('click', function () { if (run) { run.stopped = true; status(); fill(); } });
  load();
})();
