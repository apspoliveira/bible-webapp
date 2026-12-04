(function () {
  'use strict';
  if (new URLSearchParams(location.search).get('collection') !== 'music') return;

  var panel = document.getElementById('licensedMusic');
  var form = document.getElementById('licensedMusicForm');
  var artist = document.getElementById('licensedArtist');
  var title = document.getElementById('licensedTitle');
  var status = document.getElementById('licensedMusicStatus');
  var results = document.getElementById('licensedMusicResults');
  var pages = document.getElementById('licensedMusicPages');
  var previous = document.getElementById('licensedPrevious');
  var next = document.getElementById('licensedNext');
  var lyric = document.getElementById('licensedLyric');
  var tracking = document.getElementById('licensedTracking');
  var currentSearch = null;
  var searchGeneration = 0;
  var lyricGeneration = 0;
  panel.classList.remove('d-none');

  function clearLyric() {
    lyricGeneration++;
    lyric.classList.add('d-none');
    document.getElementById('licensedLyricText').textContent = '';
    document.getElementById('licensedLyricCopyright').textContent = '';
    tracking.removeAttribute('src');
  }

  function post(path, payload) {
    return fetch(path, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(function () {
      throw new Error('Não foi possível contactar o servidor local. A pesquisa online requer o servidor configurado.');
    }).then(function (response) {
      if (!(response.headers.get('content-type') || '').includes('application/json')) {
        throw new Error('É necessário o servidor local atualizado e configurado; esta pesquisa não funciona no APK autónomo.');
      }
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.error || 'Não foi possível consultar a Musixmatch.');
        return data;
      });
    });
  }

  function showLyric(track) {
    clearLyric();
    var generation = lyricGeneration;
    status.textContent = 'A consultar a letra…';
    post('/musixmatch/lyrics', { id: track.id }).then(function (data) {
      if (generation !== lyricGeneration) return;
      if (typeof data.text !== 'string' || typeof data.copyright !== 'string' ||
          typeof data.backlink !== 'string' || typeof data.trackingUrl !== 'string') {
        throw new Error('Resposta de letra inválida.');
      }
      document.getElementById('licensedLyricTitle').textContent = track.title + ' — ' + track.artist;
      document.getElementById('licensedLyricText').textContent = data.text;
      document.getElementById('licensedLyricCopyright').textContent = data.copyright;
      document.getElementById('licensedLyricSource').href = data.backlink;
      document.getElementById('licensedBrand').src =
        'https://cdn.prod.website-files.com/5c5b0a009abbac199b244792/65cb481891d92075f403247a_Style%3DPositive.png';
      tracking.src = data.trackingUrl;
      lyric.classList.remove('d-none');
      status.textContent = '';
    }).catch(function (error) {
      if (generation === lyricGeneration) status.textContent = error.message;
    });
  }

  function search(page) {
    var generation = ++searchGeneration;
    clearLyric();
    results.replaceChildren();
    pages.classList.add('d-none');
    status.textContent = 'A pesquisar…';
    post('/musixmatch/search', { artist: currentSearch.artist, title: currentSearch.title, page: page })
      .then(function (data) {
        if (generation !== searchGeneration) return;
        if (!Array.isArray(data.tracks) || typeof data.hasMore !== 'boolean') throw new Error('Resposta de pesquisa inválida.');
        data.tracks.forEach(function (track) {
          if (!Number.isInteger(track.id) || typeof track.title !== 'string' || typeof track.artist !== 'string') {
            throw new Error('Dados de música inválidos.');
          }
          var button = document.createElement('button');
          button.type = 'button';
          button.className = 'list-group-item list-group-item-action';
          button.textContent = track.title + ' — ' + track.artist + (track.restricted ? ' (restrita)' : '');
          button.disabled = !!track.restricted;
          button.addEventListener('click', function () { showLyric(track); });
          results.appendChild(button);
        });
        currentSearch.page = page;
        previous.disabled = page === 1;
        next.disabled = !data.hasMore;
        document.getElementById('licensedPage').textContent = 'Página ' + page;
        pages.classList.toggle('d-none', page === 1 && !data.hasMore);
        status.textContent = data.tracks.length ? 'Escolha uma música para consultar a letra.' : 'Não foram encontradas letras disponíveis.';
      }).catch(function (error) {
        if (generation === searchGeneration) status.textContent = error.message;
      });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var name = artist.value.trim(), song = title.value.trim();
    if (!name && !song) {
      searchGeneration++;
      clearLyric();
      results.replaceChildren();
      pages.classList.add('d-none');
      status.textContent = 'Indique um artista ou título.';
      return;
    }
    currentSearch = { artist: name, title: song, page: 1 };
    search(1);
  });
  previous.addEventListener('click', function () { if (currentSearch && currentSearch.page > 1) search(currentSearch.page - 1); });
  next.addEventListener('click', function () { if (currentSearch) search(currentSearch.page + 1); });
})();
