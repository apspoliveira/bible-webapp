// canais.html: transcripts of several channels at the same time (the run itself is on the server).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SELECTION_KEY = 'multiChannels';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function api(path, body) {
    var options = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) { var e = new Error(data.error || 'Erro HTTP ' + r.status); e.status = r.status; throw e; }
        return data;
      });
    });
  }

  var channels = [], selected = {}, run = null;
  try { selected = JSON.parse(localStorage.getItem(SELECTION_KEY) || '{}') || {}; } catch (e) { selected = {}; }
  function saveSelection() { try { localStorage.setItem(SELECTION_KEY, JSON.stringify(selected)); } catch (e) { /* none */ } }

  function left(c) { return Math.max(0, c.total - c.finished); }
  function unlisted(c) { return !!c.unlisted; }
  function percent(c) { return c.total ? c.finished / c.total : (c.unlisted ? 0 : 1); }

  function shown() {
    var q = $('cFilter').value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    var list = channels.filter(function (c) {
      var region = $('cRegion').value;
      if (region && (region === '?' ? c.region : c.region !== region)) return false;
      if (!left(c) && !c.unlisted && !(run && run.channels[c.id])) return false;
      return !q || (c.name || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().indexOf(q) !== -1;
    });
    var order = $('cOrder').value;
    list.sort(function (a, b) {
      if (order === 'name') return String(a.name).localeCompare(String(b.name));
      if (order === 'total') return b.total - a.total;
      if (order === 'percent') return percent(a) - percent(b) || left(b) - left(a);
      return left(b) - left(a);
    });
    return list;
  }

  function rowHtml(c) {
    var pct = Math.floor(percent(c) * 100);  // 100% only when nothing is left
    var parts = [];
    if (c.noCaptions) parts.push(c.noCaptions + ' sem legendas');
    if (c.noVerses) parts.push(c.noVerses + ' sem versículos');
    if (c.skipped) parts.push(c.skipped + ' saltados');
    var running = run && run.channels[c.id] && !run.channels[c.id].over;
    return '<label class="channel-row' + (!left(c) ? ' complete' : '') + (running ? ' running' : '') + '" data-id="' + escapeHtml(c.id) + '">' +
      '<input type="checkbox" class="form-check-input flex-shrink-0" data-pick="' + escapeHtml(c.id) + '"' + (selected[c.id] ? ' checked' : '') + '>' +
      '<span class="name"><strong>' + escapeHtml(c.name) + '</strong>' + (running ? ' <span class="badge text-bg-warning">a carregar</span>' : '') +
      '<br><span class="small text-secondary">' + (c.unlisted ? 'vídeos ainda por listar' : parts.length ? parts.join(' · ') : 'nada tratado ainda') + '</span></span>' +
      (c.unlisted ? '<span class="numbers"><span class="small text-secondary">por listar</span></span></label>' : '') +
      (c.unlisted ? '' : '<span class="numbers"><span class="small"><strong>' + c.finished.toLocaleString('pt-PT') + '</strong> de ' + c.total.toLocaleString('pt-PT') +
      ' (' + pct + '%) · faltam ' + left(c).toLocaleString('pt-PT') + '</span>' +
      '<div class="progress mt-1" role="progressbar" aria-label="Progresso de ' + escapeHtml(c.name) + '"><div class="progress-bar' + (!left(c) ? ' bg-success' : '') + '" style="width:' + pct + '%"></div></div></span>' +
      '</label>');
  }

  var limit = 150; // thousands of rows made every refresh slow: the rest is one click away
  function render() {
    var list = shown(), more = list.length - limit;
    $('channelList').innerHTML = list.length ? list.slice(0, limit).map(rowHtml).join('') +
      (more > 0 ? '<div class="p-3 text-center"><button type="button" class="btn btn-sm btn-outline-secondary" data-more="1">Mostrar mais ' + Math.min(more, 300) + ' (faltam ' + more.toLocaleString('pt-PT') + ')</button></div>' : '')
      : '<p class="text-secondary p-3 mb-0">Nenhum canal para mostrar.</p>';
    summary();
  }
  $('channelList').addEventListener('click', function (event) {
    if (event.target.getAttribute && event.target.getAttribute('data-more')) { limit += 300; render(); }
  });
  ['cFilter', 'cOrder', 'cRegion', 'cLang'].forEach(function (id) { $(id).addEventListener('input', function () { limit = 150; }); });

  function summary() {
    var total = 0, finished = 0, picked = 0, pickedLeft = 0, toList = 0, unlistedAll = 0;
    channels.forEach(function (c) {
      total += c.total; finished += c.finished; if (c.unlisted) unlistedAll++;
      if (selected[c.id]) { picked++; pickedLeft += left(c); if (c.unlisted) toList++; }
    });
    $('cSummary').textContent = channels.length + ' canais · ' + finished.toLocaleString('pt-PT') + ' de ' + total.toLocaleString('pt-PT') +
      ' vídeos tratados · ' + picked + ' selecionados, com ' + pickedLeft.toLocaleString('pt-PT') + ' por tratar.' + (unlistedAll ? ' ' + unlistedAll.toLocaleString('pt-PT') + ' canais ainda sem lista de vídeos.' : '');
    $('cList').disabled = !!listing || !toList;
    $('cList').textContent = 'Listar vídeos dos selecionados (' + toList + ')';
    $('cStart').disabled = !pickedLeft; // starting during a run replaces it
  }

  function load() {
    $('cSummary').textContent = 'A ler os canais…';
    return api('/transcript-progress?lang=' + encodeURIComponent($('cLang').value)).then(function (data) {
      channels = data.channels || [];
      render();
    }).catch(function (e) { $('cSummary').textContent = 'Não foi possível ler os canais: ' + e.message; });
  }

  $('channelList').addEventListener('change', function (event) {
    var id = event.target.getAttribute && event.target.getAttribute('data-pick');
    if (!id) return;
    if (event.target.checked) selected[id] = 1; else delete selected[id];
    saveSelection();
    summary();
  });
  ['cFilter', 'cOrder', 'cRegion'].forEach(function (id) { $(id).addEventListener('input', render); });
  $('cLang').addEventListener('change', load);
  $('cRefresh').addEventListener('click', load);
  $('cClear').addEventListener('click', function () { selected = {}; saveSelection(); render(); });
  $('cSelectShown').addEventListener('click', function () {
    shown().forEach(function (c) { if (left(c) || c.unlisted) selected[c.id] = 1; });
    saveSelection();
    render();
  });
  $('cParallel').value = localStorage.getItem('multiParallel') || '3';
  $('cPause').value = localStorage.getItem('multiPause') || '10';
  function parallel() { var n = Math.floor(+$('cParallel').value); return n >= 1 ? Math.min(n, 48) : 1; }
  $('cParallel').addEventListener('change', function () { localStorage.setItem('multiParallel', String(parallel())); });
  $('cPause').addEventListener('change', function () { localStorage.setItem('multiPause', this.value); });

  // list the videos of the selected channels that have no list yet, one at a time (the YouTube refuses fast requests)
  var listing = false;
  function listSelected() {
    var todo = channels.filter(function (c) { return selected[c.id] && c.unlisted; });
    if (!todo.length || listing) return;
    listing = true;
    var n = 0, bad = 0;
    (function next() {
      var c = todo.shift();
      if (!c || !listing) {
        listing = false;
        $('cStatus').textContent = 'Listagem terminada: ' + n + ' canais listados' + (bad ? ', ' + bad + ' com erro' : '') + '.';
        load();
        return;
      }
      $('cStatus').textContent = 'A listar ' + c.name + '… (' + todo.length + ' à espera)';
      api('/transcript-list', { id: c.id }).then(function () { n++; }, function (e) {
        bad++;
        $('cStatus').textContent = 'Erro em ' + c.name + ': ' + e.message;
      }).then(function () { setTimeout(next, 1500); });
    })();
    summary();
  }
  $('cList').addEventListener('click', listSelected);

  // ---- the run happens on the server (scripts/transcript_runner.py): a thread per video in parallel, so it
  // is not limited by the browser's six connections, and it goes on if this page is closed.
  var poller = null, lastLoad = 0;

  function applyStatus(st) {
    run = st.running ? st : null;
    var text = st.saved + ' guardadas, ' + st.silent + ' sem legendas ou versículos' + (st.failed ? ', ' + st.failed + ' com erro' : '') +
      ' · ' + st.channelsLeft + ' de ' + st.channelsTotal + ' canais ainda com vídeos. ';
    if (st.running) {
      if (st.stopping) text += 'A parar: os ' + st.activeNow + ' vídeos em curso acabam primeiro…';
      else if (st.waitSeconds > 0) text += (st.waitReason || 'A esperar…') + ' (' + st.waitSeconds + ' s)';
      else text += 'A carregar ' + st.activeNow + (st.activeNow === 1 ? ' vídeo' : ' vídeos') + ' ao mesmo tempo, com ' + st.slots + ' em paralelo. Pode fechar esta página: continua no servidor.';
    } else {
      text = (st.message || 'Terminado.') + ' ' + text;
    }
    $('cStatus').textContent = text;
    $('cStop').classList.toggle('d-none', !st.running);
    if (Date.now() - lastLoad > 8000 || !st.running) { lastLoad = Date.now(); load(); } else render();
  }

  function poll() {
    if (poller) return;
    poller = setInterval(function () {
      api('/transcript-run-status').then(function (st) {
        applyStatus(st);
        if (!st.running) { clearInterval(poller); poller = null; }
      }).catch(function () {});
    }, 2000);
  }

  function start() {
    var ids = channels.filter(function (c) { return selected[c.id] && left(c); }).map(function (c) { return c.id; });
    if (!ids.length) return;
    if (run) $('cStatus').textContent = 'A parar a transcrição em curso antes de começar…';
    var slots = $('cAll').checked ? Math.min(ids.length, 48) : parallel();
    $('cStart').disabled = true;
    api('/transcript-run', { ids: ids, slots: slots, pause: +$('cPause').value, lang: $('cLang').value }).then(function (st) {
      applyStatus(st);
      poll();
    }, function (e) { $('cStatus').textContent = 'Não foi possível começar: ' + e.message; }).then(function () { $('cStart').disabled = false; });
  }

  $('cAll').checked = localStorage.getItem('multiAll') === '1';
  function syncAll() { $('cParallel').disabled = $('cAll').checked; }
  $('cAll').addEventListener('change', function () { localStorage.setItem('multiAll', this.checked ? '1' : '0'); syncAll(); });
  syncAll();
  $('cStart').addEventListener('click', start);
  $('cStop').addEventListener('click', function () { api('/transcript-run-stop', {}).then(applyStatus); });
  // a run already going (the page was closed or reloaded): pick it up
  load().then(function () { return api('/transcript-run-status'); }).then(function (st) { if (st.running) { applyStatus(st); poll(); } }).catch(function () {});
}());
