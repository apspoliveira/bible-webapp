// spotify-artistas.html: the list of Spotify artists with, for each, what is saved and what the reading is doing
// (like canais.html for YouTube channels). Server side: scripts/spotify_artist.py.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 150, shownCount = PAGE;
  var entries = [], picked = Object.create(null), status = { artists: {} }, timer = null;

  function post(path, body) {
    return fetch(path, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Erro HTTP ' + r.status);
        return data;
      }); });
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function stateOf(e) { return status.artists[e.id] || null; }
  // 0 reading, 1 waiting, 2 not read yet, 3 read before, 4 finished now
  function rank(e) {
    var s = stateOf(e);
    if (s && !s.over && s.note !== 'à espera') return 0;
    if (s && !s.over) return 1;
    if (s) return 4;
    return e.saved ? 3 : 2;
  }
  function nameOf(e) { var s = stateOf(e); return (s && s.name) || e.name; }

  function visible() {
    var text = $('aSearch').value.trim().toLowerCase(), show = $('aShow').value, order = $('aOrder').value;
    var rows = entries.filter(function (e) {
      if (text && (nameOf(e) + ' ' + e.id).toLowerCase().indexOf(text) < 0) return false;
      if (show === 'new') return !e.saved;
      if (show === 'done') return e.saved > 0;
      if (show === 'picked') return !!picked[e.id];
      if (show === 'run') return !!stateOf(e);
      return true;
    });
    rows.sort(function (a, b) {
      if (order === 'saved') return b.saved - a.saved || nameOf(a).localeCompare(nameOf(b));
      if (order === 'unsaved') return a.saved - b.saved || nameOf(a).localeCompare(nameOf(b));
      if (order === 'name') return nameOf(a).localeCompare(nameOf(b));
      return rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b));
    });
    return rows;
  }

  function row(e) {
    var s = stateOf(e), r = el('div', 'artist-row' + (s && !s.over && s.note !== 'à espera' ? ' running' : s && s.over ? ' finished' : ''));
    var label = el('label', 'name d-flex align-items-center gap-2 mb-0');
    var box = el('input', 'form-check-input mt-0');
    box.type = 'checkbox'; box.checked = !!picked[e.id]; box.setAttribute('aria-label', nameOf(e));
    box.addEventListener('change', function () { if (box.checked) picked[e.id] = true; else delete picked[e.id]; summary(); });
    var link = el('a', 'small', 'abrir');
    link.href = e.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.addEventListener('click', function (ev) { ev.stopPropagation(); });
    label.appendChild(box); label.appendChild(el('span', 'text-truncate', nameOf(e))); label.appendChild(link);
    r.appendChild(label);
    r.appendChild(el('span', 'small text-secondary', (e.saved ? e.saved.toLocaleString('pt-PT') + ' faixas · ' + e.albums + ' álbuns' : 'por ler') +
      (e.lyrics ? ' · ' + e.lyrics + ' letras tuas' : '') + (s ? ' · +' + s.new + ' agora' : '')));
    if (s) {
      var line = s.albums + ' álbuns · ' + s.tracks + ' faixas · ' + s.new + ' novas · ' + s.skipped + ' já tinha' + (s.failed ? ' · com erro' : '');
      r.appendChild(el('div', 'note small ' + (s.failed ? 'text-danger' : 'text-secondary'), line + ' — ' + s.note));
      var bar = el('div', 'progress'), fill = el('div', 'progress-bar' + (s.over ? '' : ' progress-bar-striped progress-bar-animated'));
      bar.style.height = '.3rem'; bar.style.flex = '1 0 100%';
      fill.style.width = s.over ? '100%' : s.note === 'à espera' ? '0%' : '100%'; fill.style.opacity = s.over ? '.5' : '1';
      bar.appendChild(fill); r.appendChild(bar);
    }
    return r;
  }

  function render() {
    var box = $('artistList'), rows = visible();
    box.textContent = '';
    if (!rows.length) box.appendChild(el('p', 'text-secondary small p-3 mb-0', entries.length ? 'Nenhum artista corresponde aos filtros.' : 'A lista está vazia: acrescente artistas em cima.'));
    rows.slice(0, shownCount).forEach(function (e) { box.appendChild(row(e)); });
    if (rows.length > shownCount) {
      var more = el('button', 'btn btn-outline-secondary btn-sm m-2', 'Mostrar mais ' + Math.min(PAGE, rows.length - shownCount) + ' (de ' + rows.length + ')');
      more.type = 'button';
      more.addEventListener('click', function () { shownCount += PAGE; render(); });
      box.appendChild(more);
    }
    summary(rows.length);
  }

  function summary(shown) {
    var tracks = entries.reduce(function (t, e) { return t + e.saved; }, 0), n = Object.keys(picked).length;
    $('aSummary').textContent = entries.length + ' artistas · ' + entries.filter(function (e) { return e.saved; }).length + ' já lidos (' + tracks.toLocaleString('pt-PT') + ' faixas) · ' +
      n + (n === 1 ? ' selecionado' : ' selecionados') + (shown != null ? ' · ' + shown + ' à vista' : '');
  }

  function load(add) { return post('/spotify-list', { add: add || [] }).then(function (d) { entries = d.entries || []; render(); return d; }); }

  function progress(st) {
    var list = Object.keys(st.artists || {}).map(function (k) { return st.artists[k]; }), done = list.filter(function (a) { return a.over; }).length;
    var sum = function (f) { return list.reduce(function (t, a) { return t + (a[f] || 0); }, 0); };
    var bar = $('aProgress');
    bar.classList.toggle('d-none', !list.length);
    bar.firstElementChild.style.width = list.length ? Math.round(100 * done / list.length) + '%' : '0%';
    if (list.length) $('aStatus').textContent = (st.running ? 'A ler: ' : (st.message ? st.message + ' ' : '')) + done + ' de ' + list.length + ' artistas tratados · ' +
      sum('tracks').toLocaleString('pt-PT') + ' faixas · ' + sum('new').toLocaleString('pt-PT') + ' novas · ' + sum('skipped').toLocaleString('pt-PT') + ' já tinha' + (sum('failed') ? ' · ' + sum('failed') + ' com erro' : '') + '.';
  }

  function apply(st) {
    status = st || { artists: {} };
    $('aStart').disabled = !!status.running;
    $('aStop').classList.toggle('d-none', !status.running);
    $('aStop').disabled = !!status.stopping;
    progress(status); render();
    if (status.running && !timer) timer = setInterval(poll, 2000);
    if (!status.running && timer) { clearInterval(timer); timer = null; load(); }
  }
  function poll() { post('/spotify-artist-status').then(apply, function () {}); }
  function typed() { return $('aList').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean); }

  $('aSearch').addEventListener('input', function () { shownCount = PAGE; render(); });
  $('aOrder').addEventListener('change', function () { shownCount = PAGE; render(); });
  $('aShow').addEventListener('change', function () { shownCount = PAGE; render(); });
  $('aAll').addEventListener('click', function () { visible().forEach(function (e) { picked[e.id] = true; }); render(); });
  $('aNone').addEventListener('click', function () { picked = Object.create(null); render(); });
  $('aRefresh').addEventListener('click', function () { load(); });
  $('aAdd').addEventListener('click', function () {
    var lines = typed();
    if (lines.length) load(lines).then(function (d) { $('aList').value = ''; $('aSummary').textContent = d.added + (d.added === 1 ? ' artista acrescentado.' : ' artistas acrescentados.') + (d.added < lines.length ? ' Os outros já estavam na lista ou não são endereços de artista.' : ''); }, function (e) { $('aSummary').textContent = e.message; });
  });
  $('aStart').addEventListener('click', function () {
    var lines = typed(), go = lines.length ? load(lines).then(function () { $('aList').value = ''; }) : Promise.resolve();
    go.then(function () {
      var urls = entries.filter(function (e) { return picked[e.id]; }).map(function (e) { return e.url; }).concat(lines);
      if (!urls.length) { $('aStatus').textContent = 'Marque pelo menos um artista (ou cole o endereço de um em «Acrescentar artistas»).'; return null; }
      shownCount = PAGE; $('aShow').value = 'run';
      return post('/spotify-artist-run', { urls: urls, pause: parseFloat($('aPause').value) || 1, parallel: parseInt($('aParallel').value, 10) || 3 });
    }).then(function (st) { if (st) apply(st); }, function (e) { $('aStatus').textContent = e.message; });
  });
  $('aStop').addEventListener('click', function () { post('/spotify-artist-stop').then(apply); });

  load().then(poll, function (e) { $('aSummary').textContent = 'Não foi possível ler a lista: ' + e.message; });
}());
