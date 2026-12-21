// spotify.html: the page of a Spotify artist → its albums and songs (metadata saved in data/spotify/) → the lyrics
// of the chosen song, shown for that moment only (Musixmatch, one song at a time, never saved).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var generation = 0, current = null, timer = null, savedLyrics = {};

  function post(path, body) {
    return fetch(path, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) throw new Error(data.error || 'Erro HTTP ' + r.status);
          return data;
        });
      });
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  // Where to read a lyric on the web (opens in a new tab; the person copies it into «Letra minha» if they want to keep it)
  function webSources(t) {
    var q = encodeURIComponent(t.title + ' ' + t.artist);
    return [
      ['Google', 'https://www.google.com/search?q=' + encodeURIComponent(t.title + ' ' + t.artist + ' letra')],
      ['Letras.mus.br', 'https://www.letras.mus.br/?q=' + q],
      ['Genius', 'https://genius.com/search?q=' + q],
      ['Musixmatch', 'https://www.musixmatch.com/search/' + q],
      ['Spotify', t.url]
    ];
  }

  function clearLyric() {
    generation++;
    $('spLyric').classList.add('d-none');
    $('spLyricText').textContent = '';
    $('spLyricCopyright').textContent = '';
    $('spTracking').removeAttribute('src');
    [].forEach.call(document.querySelectorAll('.track-row.open'), function (r) { r.classList.remove('open'); });
  }

  function showLyric(track, row, button) {
    clearLyric();
    var mine = generation;
    row.classList.add('open');
    button.disabled = true;
    $('spStatus').textContent = 'A consultar a letra de «' + track.title + '»…';
    post('/spotify-lyrics', { artist: track.artist, title: track.title }).then(function (d) {
      if (mine !== generation) return;
      if (typeof d.text !== 'string' || typeof d.copyright !== 'string' || typeof d.backlink !== 'string' || typeof d.trackingUrl !== 'string') throw new Error('Resposta de letra inválida.');
      $('spLyricTitle').textContent = track.title + ' — ' + track.artist;
      $('spLyricMatch').textContent = d.match ? 'Letra encontrada como: ' + d.match : '';
      $('spLyricText').textContent = d.text;
      $('spLyricCopyright').textContent = d.copyright;
      $('spLyricSource').href = d.backlink;
      $('spTracking').src = d.trackingUrl;
      $('spLyric').classList.remove('d-none');
      $('spLyric').scrollIntoView({ block: 'nearest' });
      $('spStatus').textContent = '';
    }).catch(function (e) {
      if (mine !== generation) return;
      $('spStatus').textContent = e.message + ' Pode procurar a letra na web:';
      var links = el('span', 'ms-2');
      webSources(track).forEach(function (src, i) {
        var a = el('a', 'me-2', src[0]);
        a.href = src[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
        links.appendChild(a);
      });
      $('spStatus').appendChild(links);
    }).then(function () { button.disabled = false; });
  }

  function render(data) {
    var box = $('spTracks');
    box.textContent = '';
    var tracks = (data && data.tracks) || [];
    box.classList.toggle('d-none', !tracks.length);
    if (!tracks.length) return;
    box.appendChild(el('div', 'p-2 small text-secondary border-bottom', data.name + ' · ' + tracks.length.toLocaleString('pt-PT') + ' faixas · ' + (data.albums || []).length + ' álbuns'));
    var byAlbum = {}, order = [];
    tracks.forEach(function (t) { if (!byAlbum[t.albumId]) { byAlbum[t.albumId] = []; order.push(t.albumId); } byAlbum[t.albumId].push(t); });
    order.forEach(function (aid) {
      var list = byAlbum[aid], first = list[0];
      var head = el('div', 'px-3 py-2 bg-body-tertiary fw-semibold small', first.album + (first.year ? ' · ' + first.year : '') + ' · ' + list.length + (list.length === 1 ? ' faixa' : ' faixas'));
      box.appendChild(head);
      list.forEach(function (t) {
        var row = el('div', 'track-row');
        var name = el('div', 'name text-truncate', t.title);
        var mark = el('span', 'badge text-bg-success ms-2', '✓ letra guardada');
        mark.hidden = !savedLyrics[t.id];
        name.appendChild(mark);
        row.appendChild(name);
        var link = el('a', 'small', 'Spotify');
        link.href = t.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
        var btn = el('button', 'btn btn-outline-primary btn-sm', 'Letra (Musixmatch)');
        btn.type = 'button';
        btn.addEventListener('click', function () { showLyric(t, row, btn); });
        var web = el('a', 'btn btn-outline-primary btn-sm', 'Procurar na web');
        web.href = webSources(t)[0][1]; web.target = '_blank'; web.rel = 'noopener noreferrer';
        web.title = 'Abre a pesquisa da letra no navegador (Google)';
        var own = el('button', 'btn btn-outline-secondary btn-sm', 'Letra minha');
        own.type = 'button';
        own.title = 'Escrever, colar ou carregar de um ficheiro .txt a letra desta faixa e guardá-la';
        var editor = el('div', 'w-100 d-none');
        own.addEventListener('click', function () { toggleEditor(t, editor, mark, own); });
        row.appendChild(link); row.appendChild(web); row.appendChild(btn); row.appendChild(own); row.appendChild(editor);
        box.appendChild(row);
      });
    });
  }

  // The lyric the person gives (typed, pasted or from their own .txt) is saved in data/spotify/lyrics/<artist>/<track>.txt.
  // What Musixmatch shows in «Ver letra» is never saved.
  function toggleEditor(t, editor, mark, button) {
    if (!editor.classList.contains('d-none')) { editor.classList.add('d-none'); editor.textContent = ''; return; }
    editor.classList.remove('d-none');
    var area = el('textarea', 'form-control form-control-sm mt-2');
    area.rows = 10;
    area.setAttribute('aria-label', 'Letra de ' + t.title);
    area.placeholder = 'Cole aqui a letra, ou carregue um ficheiro .txt…';
    var file = el('input', 'form-control form-control-sm');
    file.type = 'file'; file.accept = '.txt,text/plain';
    file.setAttribute('aria-label', 'Carregar a letra de um ficheiro de texto');
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (f) f.text().then(function (text) { area.value = text; msg.textContent = 'Ficheiro carregado: carregue em «Guardar».'; });
    });
    var msg = el('span', 'small text-secondary');
    var save = el('button', 'btn btn-primary btn-sm', 'Guardar');
    save.type = 'button';
    save.addEventListener('click', function () {
      post('/spotify-lyric-save', { id: current, track: t.id, text: area.value }).then(function (r) {
        if (r.saved) savedLyrics[t.id] = true; else delete savedLyrics[t.id];
        mark.hidden = !savedLyrics[t.id];
        msg.textContent = r.saved ? 'Guardada em data/spotify/lyrics/.' : 'Letra apagada.';
      }, function (e) { msg.textContent = e.message; });
    });
    var bar = el('div', 'd-flex flex-wrap align-items-center gap-2 mt-2');
    bar.appendChild(save); bar.appendChild(msg);
    editor.appendChild(file); editor.appendChild(area); editor.appendChild(bar);
    post('/spotify-lyric-get', { id: current, track: t.id }).then(function (d) { if (d.text && !area.value) area.value = d.text; }, function () {});
  }

  function loadArtist(id) {
    if (!id) return;
    post('/spotify-artist', { id: id }).then(function (d) { current = id; savedLyrics = {}; (d.lyrics || []).forEach(function (k) { savedLyrics[k] = true; }); render(d); }, function (e) { $('spStatus').textContent = e.message; });
  }

  function loadSaved() {
    return post('/spotify-saved').then(function (d) {
      var sel = $('spSaved'), keep = sel.value;
      sel.textContent = '';
      sel.appendChild(el('option', null, '—')).value = '';
      (d.artists || []).forEach(function (a) { var o = el('option', null, a.name + ' (' + a.tracks + ')'); o.value = a.id; sel.appendChild(o); });
      sel.value = keep;
    }, function () {});
  }

  function apply(st) {
    var list = Object.keys(st.artists || {}).map(function (k) { return st.artists[k]; });
    var mine = list[0] || null;
    $('spStart').disabled = !!st.running;
    $('spStop').classList.toggle('d-none', !st.running);
    $('spStop').disabled = !!st.stopping;
    if (mine && (st.running || st.message)) {
      $('spStatus').textContent = (st.running ? (mine.name ? mine.name + ': ' : '') + mine.albums + ' álbuns · ' + mine.tracks + ' faixas · ' + mine.note : st.message);
    }
    if (st.running && !timer) timer = setInterval(poll, 2000);
    if (mine && st.running) loadArtist(mine.id);
    if (!st.running && timer) { clearInterval(timer); timer = null; loadSaved(); if (mine) loadArtist(mine.id); }
  }
  function poll() { post('/spotify-artist-status').then(apply, function () {}); }

  $('spForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    clearLyric();
    post('/spotify-artist-run', { url: $('spLink').value, pause: parseFloat($('spPause').value) || 1 }).then(apply, function (e) { $('spStatus').textContent = e.message; });
  });
  $('spStop').addEventListener('click', function () { post('/spotify-artist-stop').then(apply); });
  $('spSaved').addEventListener('change', function () { clearLyric(); loadArtist(this.value); });
  $('spClose').addEventListener('click', function () { clearLyric(); $('spStatus').textContent = ''; });
  loadSaved();
  poll();
}());
