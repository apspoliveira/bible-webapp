// canais.html: transcripts of several channels at the same time (the same server calls as transcricoes.html).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SELECTION_KEY = 'multiChannels', REFUSED_WAIT = 30 * 60 * 1000, MAX_REFUSALS = 6, MAX_FAILURES = 8;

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

  function render() {
    var list = shown();
    $('channelList').innerHTML = list.length ? list.map(rowHtml).join('') : '<p class="text-secondary p-3 mb-0">Nenhum canal para mostrar.</p>';
    summary();
  }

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
    $('cStart').disabled = !!run || !pickedLeft;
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
  function parallel() { var n = Math.floor(+$('cParallel').value); return n >= 1 ? Math.min(n, 1000) : 1; }
  $('cParallel').addEventListener('change', function () { localStorage.setItem('multiParallel', String(parallel())); if (run) fill(); });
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

  // ---- the run: every slot takes the next video of the next channel (round robin), so all the
  // selected channels advance together
  function start() {
    var ids = channels.filter(function (c) { return selected[c.id] && left(c); }).map(function (c) { return c.id; });
    if (!ids.length || run) return;
    run = { channels: {}, order: ids.slice(), turn: 0, tried: {}, slots: 0, picking: Promise.resolve(), saved: 0, silent: 0, failed: 0,
      inARow: 0, refusals: 0, waitUntil: 0, stopped: false, reason: '', active: {}, ticker: null, release: null };
    ids.forEach(function (id) { run.channels[id] = { over: false }; });
    if (navigator.locks) {
      var r = run;
      navigator.locks.request('transcricoes-canais-' + Date.now(), function () { return run === r ? new Promise(function (res) { r.release = res; }) : null; }).catch(function () {});
    }
    run.ticker = setInterval(status, 1000);
    $('cStart').classList.add('d-none');
    $('cStop').classList.remove('d-none');
    fill();
    render();
  }

  function fill() {
    while (run && !run.stopped && run.slots < parallel() && run.order.length) { run.slots++; step(run); }
  }

  function channel(id) { for (var i = 0; i < channels.length; i++) if (channels[i].id === id) return channels[i]; return null; }

  function pick(r) {
    var choice = r.picking.then(function () {
      function tryNext(attempts) {
        if (r.stopped || !r.order.length || attempts > r.order.length) return null;
        var id = r.order[r.turn % r.order.length];
        r.turn++;
        return api('/transcript-queue?source=' + encodeURIComponent(id) + '&lang=' + encodeURIComponent($('cLang').value) + '&order=').then(function (data) {
          var video = (data.next || []).find(function (v) { return !v.noCaptions && !r.tried[v.videoId]; });
          if (video) { r.tried[video.videoId] = 1; return { id: id, video: video }; }
          r.channels[id].over = true;  // nothing left to try in this channel
          r.order = r.order.filter(function (x) { return x !== id; });
          render();
          return tryNext(attempts + 1);
        }, function (e) {
          if (e.status === 503) { r.channels[id].over = true; r.order = r.order.filter(function (x) { return x !== id; }); return tryNext(attempts + 1); }
          throw e;
        });
      }
      return tryNext(0);
    });
    r.picking = choice.catch(function () {});
    return choice;
  }

  function count(id, key) {
    var c = channel(id);
    if (!c) return;
    if (key === 'saved') c.transcribed++; else if (key === 'silent') c.noVerses++;
    c.finished = c.transcribed + c.noCaptions + c.noVerses + c.skipped;
    var row = document.querySelector('.channel-row[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (row) row.outerHTML = rowHtml(c);
  }

  function step(r) {
    if (r.stopped) { end(r); return; }
    pick(r).then(function (choice) {
      if (!choice || r.stopped) { end(r); return; }
      var v = choice.video;
      r.active[v.videoId] = (channel(choice.id) || {}).name + ': ' + (v.title || v.videoId);
      return api('/transcript-fetch', { videoId: v.videoId, title: v.title || '', channel: v.channel || '' }).then(function () {
        r.saved++; r.inARow = r.refusals = 0; r.slowed = false; count(choice.id, 'saved');
      }, function (e) {
        if (e.status === 429) {
          delete r.tried[v.videoId];
          if (r.waitUntil <= Date.now()) { r.refusals++; r.waitUntil = Date.now() + REFUSED_WAIT; }
          if (r.refusals >= MAX_REFUSALS) stop(r, e.message + ' ');
          return;
        }
        if (e.status === 400) { r.silent++; r.inARow = r.refusals = 0; r.slowed = false; count(choice.id, 'silent'); }
        else { r.failed++; r.inARow++; }
        if (r.inARow >= 3) {  // errors in a row: slow down (up to 5 minutes), never stop
          r.waitUntil = Math.max(r.waitUntil, Date.now() + Math.min(5 * 60 * 1000, 5000 * Math.pow(2, r.inARow - 3)));
          r.slowed = true;
        }
      }).then(function () {
        delete r.active[v.videoId];
        pause(r, Date.now());
      });
    }).catch(function (e) { stop(r, 'Parei: ' + e.message + '. '); end(r); });
  }

  function pause(r, since) {
    var wait = Math.max(since + (+$('cPause').value) * 1000, r.waitUntil) - Date.now();
    if (r.stopped || wait <= 0) { if (r.slots > parallel()) { end(r); } else step(r); }
    else setTimeout(function () { pause(r, since); }, Math.min(500, wait));
  }

  function end(r) {
    r.slots--;
    if (r.slots > 0 || run !== r) return;
    clearInterval(r.ticker);
    $('cStatus').textContent = (r.reason || '✓ Terminado: ') + r.saved + ' guardadas, ' + r.silent + ' sem legendas ou versículos' + (r.failed ? ', ' + r.failed + ' com erro' : '') + '.';
    if (r.release) r.release();
    run = null;
    $('cStart').classList.remove('d-none');
    $('cStop').classList.add('d-none');
    load();
  }

  function stop(r, reason) { if (!r.stopped) { r.stopped = true; r.reason = reason; status(); } }

  function status() {
    var r = run;
    if (!r) return;
    var active = Object.keys(r.active), text = r.saved + ' guardadas, ' + r.silent + ' sem legendas ou versículos' + (r.failed ? ', ' + r.failed + ' com erro' : '') +
      ' · ' + r.order.length + ' canais ainda com vídeos. ';
    if (r.stopped) text += 'A parar…';
    else if (r.waitUntil > Date.now() && r.slowed && !r.refusals) text += 'O YouTube está a dar erros: abrandei e continuo sozinho às ' + new Date(r.waitUntil).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '. Deixe esta página aberta.';
    else if (r.waitUntil > Date.now()) text += 'O YouTube recusou pedidos por agora: continuo sozinho às ' + new Date(r.waitUntil).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) + '. Deixe esta página aberta.';
    else if (active.length) text += 'A carregar ' + active.length + (active.length === 1 ? ' vídeo' : ' vídeos') + ' ao mesmo tempo. Deixe esta página aberta.';
    $('cStatus').textContent = text;
  }

  $('cStart').addEventListener('click', start);
  $('cStop').addEventListener('click', function () { if (run) stop(run, 'Parado: '); });
  load();
}());
