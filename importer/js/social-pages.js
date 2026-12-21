// facebook.html / instagram.html (<body data-platform="…">): the list of pages or accounts with, for each, what the import
// is doing and has saved (like canais.html does for YouTube channels). The server side is scripts/facebook_account.py,
// scripts/instagram_account.py and scripts/social_lists.py.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var platform = document.body.dataset.platform, pages = platform === 'facebook';
  var ONE = pages ? 'página' : 'conta', MANY = ONE + 's';
  var PAGE = 150, shownCount = PAGE;
  var entries = [], picked = Object.create(null), status = { accounts: {} }, timer = null;
  var urlOf = function (e) { return e.url; };

  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Erro HTTP ' + r.status);
        return data;
      }); });
  }
  function norm(url) { return String(url || '').replace(/\/+$/, '').toLowerCase(); }
  function stateOf(e) { // Facebook reports each page by its address, Instagram each account by its name
    return status.accounts[e.url] || status.accounts[Object.keys(status.accounts).filter(function (k) { return norm(k) === norm(e.url) || norm(k) === e.key; })[0]] || null; }
  // 0 reading, 1 waiting, 2 not started (new), 3 saved before, 4 finished now
  function rank(e) {
    var s = stateOf(e);
    if (s && !s.over && s.note !== 'à espera') return 0;
    if (s && !s.over) return 1;
    if (s) return 4;
    return e.saved ? 3 : 2;
  }

  function visible() {
    var text = $('slSearch').value.trim().toLowerCase(), show = $('pShow').value, order = $('pOrder').value;
    var rows = entries.filter(function (e) {
      if (text && (e.name + ' ' + e.key + ' ' + e.url).toLowerCase().indexOf(text) < 0) return false;
      if (show === 'new') return !e.saved;
      if (show === 'done') return e.saved > 0;
      if (show === 'picked') return !!picked[e.url];
      if (show === 'run') return !!stateOf(e);
      return true;
    });
    rows.sort(function (a, b) {
      if (order === 'saved') return b.saved - a.saved || a.name.localeCompare(b.name);
      if (order === 'unsaved') return a.saved - b.saved || a.name.localeCompare(b.name);
      if (order === 'name') return a.name.localeCompare(b.name);
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
    return rows;
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function row(e) {
    var s = stateOf(e), r = el('div', 'page-row' + (s && !s.over && s.note !== 'à espera' ? ' running' : s && s.over ? ' finished' : ''));
    var label = el('label', 'name d-flex align-items-center gap-2 mb-0');
    var box = el('input', 'form-check-input mt-0');
    box.type = 'checkbox';
    box.checked = !!picked[e.url];
    box.setAttribute('aria-label', e.name);
    box.addEventListener('change', function () { if (box.checked) picked[e.url] = true; else delete picked[e.url]; summary(); });
    var name = el('span', 'text-truncate', e.name);
    var link = el('a', 'small', 'abrir');
    link.href = e.url; link.target = '_blank'; link.rel = 'noopener';
    link.addEventListener('click', function (ev) { ev.stopPropagation(); });
    label.appendChild(box); label.appendChild(name); label.appendChild(link);
    r.appendChild(label);
    var n = el('span', 'numbers small text-secondary');
    n.textContent = (e.saved ? e.saved.toLocaleString('pt-PT') + (e.saved === 1 ? ' guardado' : ' guardados') : 'por importar') +
      (e.saved + e.refused ? ' · ' + (e.saved + e.refused).toLocaleString('pt-PT') + ' já analisadas' : '') +
      (s ? ' · +' + s.saved + ' agora' : '');
    r.appendChild(n);
    if (s) {
      var text = s.over ? '' : s.note === 'à espera' ? 'à espera' : 'a ler';
      var line = (s.seen || 0) + ' vistas · ' + s.saved + ' guardadas · ' + s.silent + ' descartadas (sem versículos) · ' + s.skipped + ' já tinha' + (s.failed ? ' · ' + s.failed + ' com erro' : '');
      r.appendChild(el('div', 'note small ' + (s.failed ? 'text-danger' : 'text-secondary'), line + ' — ' + (text && s.note.indexOf('a ') !== 0 ? text + ': ' : '') + s.note));
      var bar = el('div', 'progress'), fill = el('div', 'progress-bar' + (s.over ? '' : ' progress-bar-striped progress-bar-animated'));
      fill.style.width = s.over ? '100%' : s.note === 'à espera' ? '0%' : '100%';
      fill.style.opacity = s.over ? '.5' : '1';
      bar.appendChild(fill);
      r.appendChild(bar);
    }
    return r;
  }

  function render() {
    var box = $('pageList'), rows = visible();
    box.textContent = '';
    if (!rows.length) box.appendChild(el('p', 'text-secondary small p-3 mb-0', entries.length ? 'Nenhuma ' + ONE + ' corresponde aos filtros.' : 'A lista está vazia: acrescente ' + MANY + ' em cima.'));
    rows.slice(0, shownCount).forEach(function (e) { box.appendChild(row(e)); });
    if (rows.length > shownCount) {
      var more = el('button', 'btn btn-outline-secondary btn-sm m-2', 'Mostrar mais ' + Math.min(PAGE, rows.length - shownCount) + ' (de ' + rows.length.toLocaleString('pt-PT') + ')');
      more.type = 'button';
      more.addEventListener('click', function () { shownCount += PAGE; render(); });
      box.appendChild(more);
    }
    summary(rows.length);
  }

  function summary(shown) {
    var total = entries.reduce(function (sum, e) { return sum + e.saved; }, 0), n = Object.keys(picked).length;
    var withSaved = entries.filter(function (e) { return e.saved; }).length;
    $('slSummary').textContent = entries.length.toLocaleString('pt-PT') + ' ' + MANY + ' · ' + withSaved.toLocaleString('pt-PT') + ' já com publicações guardadas (' +
      total.toLocaleString('pt-PT') + ' no total) · ' + n + (n === 1 ? ' selecionada' : ' selecionadas') + (shown != null ? ' · ' + shown.toLocaleString('pt-PT') + ' à vista' : '');
  }

  function load(add) {
    return post('/social-list', { platform: platform, add: add || [] }).then(function (data) { entries = data.entries || []; render(); return data; });
  }

  function progress(st) {
    var names = Object.keys(st.accounts || {}), done = names.filter(function (k) { return st.accounts[k].over; }).length;
    var sum = function (f) { return names.reduce(function (t, k) { return t + (st.accounts[k][f] || 0); }, 0); };
    var bar = $('accProgress');
    bar.classList.toggle('d-none', !names.length);
    bar.firstElementChild.style.width = names.length ? Math.round(100 * done / names.length) + '%' : '0%';
    if (names.length) {
      $('accSummary').textContent = (st.running ? 'A importar: ' : (st.message ? st.message + ' ' : '')) + done + ' de ' + names.length + ' ' + MANY + ' tratadas · ' +
        sum('seen').toLocaleString('pt-PT') + ' publicações vistas · ' + sum('saved').toLocaleString('pt-PT') + ' guardadas · ' + sum('silent').toLocaleString('pt-PT') + ' descartadas por não citarem versículos' + (sum('seen') ? ' (' + Math.round(100 * sum('silent') / sum('seen')) + '%)' : '') + ' · ' + sum('skipped').toLocaleString('pt-PT') + ' já tinha' +
        (sum('failed') ? ' · ' + sum('failed') + ' com erro' : '') + '.';
    }
  }

  function apply(st) {
    status = st || { accounts: {} };
    $('accStart').disabled = !!status.running;
    $('accStop').classList.toggle('d-none', !status.running);
    $('accStop').disabled = !!status.stopping;
    progress(status);
    render();
    if (status.running && !timer) timer = setInterval(poll, 2000);
    if (!status.running && timer) { clearInterval(timer); timer = null; load(); }
  }
  function poll() { post('/' + platform + '-account-status').then(apply, function () {}); }

  function typed() { return $('accList').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean); }

  $('slSearch').addEventListener('input', function () { shownCount = PAGE; render(); });
  $('pOrder').addEventListener('change', function () { shownCount = PAGE; render(); });
  $('pShow').addEventListener('change', function () { shownCount = PAGE; render(); });
  $('slAll').addEventListener('click', function () { visible().forEach(function (e) { picked[e.url] = true; }); render(); });
  $('slNone').addEventListener('click', function () { picked = Object.create(null); render(); });
  $('pRefresh').addEventListener('click', function () { load(); });
  $('slAdd').addEventListener('click', function () {
    var lines = typed();
    if (lines.length) load(lines).then(function (d) { $('accList').value = ''; $('slSummary').textContent = d.added + (d.added === 1 ? ' ' + ONE + ' acrescentada.' : ' ' + MANY + ' acrescentadas.'); }, function (e) { $('slSummary').textContent = e.message; });
  });
  $('accNoPause').addEventListener('change', function () { $('accPause').disabled = this.checked; });
  $('accStart').addEventListener('click', function () {
    var lines = typed(), go = lines.length ? load(lines).then(function () { $('accList').value = ''; }) : Promise.resolve();
    go.then(function () {
      var pages = entries.filter(function (e) { return picked[e.url]; }).map(urlOf).concat(lines);
      if (!pages.length) { $('accSummary').textContent = 'Marque pelo menos uma ' + ONE + ' (ou escreva uma em «Acrescentar ' + MANY + '»).'; return null; }
      shownCount = PAGE; $('pShow').value = 'run';
      return post('/' + platform + '-account-run', { accounts: pages, limit: parseInt($('accLimit').value, 10) || 0,
        pause: $('accNoPause').checked ? 0 : (parseFloat($('accPause').value) || 4), parallel: parseInt($('accParallel').value, 10) || 100 /* 0 or empty: every selected page */, ocr: $('accOcr').checked });
    }).then(function (st) { if (st) apply(st); }, function (e) { $('accSummary').textContent = e.message; });
  });
  $('accStop').addEventListener('click', function () { post('/' + platform + '-account-stop').then(apply); });

  load().then(poll, function (e) { $('slSummary').textContent = 'Não foi possível ler a lista: ' + e.message; });
}());
