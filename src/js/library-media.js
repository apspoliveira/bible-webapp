// Vídeos e áudios of study-library.html: a small player inside the page, and the results of the
// verse search over a channel (origin) or over every channel (/youtube-verses), shown by study-library.js.
(function () {
  'use strict';
  var social = new URLSearchParams(location.search).get('collection') === 'social';
  if (!social && new URLSearchParams(location.search).get('collection') !== 'youtube') return;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function clock(seconds) {
    seconds = Math.max(0, Math.floor(seconds || 0));
    var h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ---------- the mini player ----------
  var box = el('div', 'card shadow position-fixed d-none');
  box.id = 'miniPlayer';
  box.style.cssText = 'right:1rem;bottom:1rem;width:min(26rem,calc(100vw - 2rem));z-index:1080';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', 'Leitor de vídeo e áudio');
  var bar = el('div', 'd-flex align-items-center gap-2 px-2 py-1 border-bottom small');
  var title = el('span', 'text-truncate flex-grow-1 fw-semibold');
  var external = el('a', 'btn btn-outline-secondary btn-sm py-0', 'Abrir fora');
  external.target = '_blank';
  external.rel = 'noopener';
  var close = el('button', 'btn-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Fechar o leitor');
  bar.append(title, external, close);
  var stage = el('div', 'bg-black');
  box.append(bar, stage);
  document.body.appendChild(box);

  function stop() {
    stage.replaceChildren();
    box.classList.add('d-none');
  }
  close.addEventListener('click', stop);

  // The post of a social network, shown by the network's own embed (text, picture or video); null when there is none.
  // Only public posts can be embedded.
  function embed(item) {
    var url = item.url || '', frame = document.createElement('iframe');
    if (/^https:\/\/(www\.)?facebook\.com\//.test(url)) {
      var video = /\/(reel|reels|videos|watch)\b/.test(url);
      frame.src = 'https://www.facebook.com/plugins/' + (video ? 'video' : 'post') + '.php?href=' + encodeURIComponent(url) +
        '&show_text=true&width=500';
      frame.style.cssText = 'width:100%;max-width:500px;height:' + (/\/(reel|reels)\//.test(url) ? '46rem' : '40rem') + ';border:0;display:block;background:#fff';
    } else if (/^https:\/\/www\.instagram\.com\/(p|reel|tv)\/[A-Za-z0-9_-]+\/?$/.test(url)) {
      frame.src = url.replace(/\/?$/, '/') + 'embed';
      frame.style.cssText = 'width:100%;max-width:500px;height:36rem;border:0;display:block;background:#fff';
    } else {
      return null;
    }
    frame.title = item.title || 'Publicação';
    frame.loading = 'lazy';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    return frame;
  }

  // item: {videoId | media (file address) | url, mediaType, title}; seconds: where to start
  function play(item, seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));
    stage.replaceChildren();
    title.textContent = item.title || 'Leitor';
    if (item.videoId) {
      var frame = document.createElement('iframe');
      frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(item.videoId) + '?start=' + seconds + '&autoplay=1&rel=0&mute=0';
      frame.title = item.title || 'Vídeo';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.style.cssText = 'width:100%;aspect-ratio:16/9;border:0;display:block';
      stage.appendChild(frame);
      external.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(item.videoId) + '&t=' + seconds + 's';
    } else if (item.media && /^https?:\/\//.test(item.media)) {
      var kind = item.mediaType || (/\.(mp4|webm|m4v|mov|m3u8)(\?|$)/i.test(item.media) ? 'video' : 'audio');
      var player = document.createElement(kind === 'audio' ? 'audio' : 'video');
      player.controls = true;
      player.preload = 'metadata';
      player.src = item.media;
      player.style.cssText = 'width:100%;display:block';
      player.addEventListener('loadedmetadata', function () { if (seconds) player.currentTime = seconds; }, { once: true });
      player.addEventListener('error', function () {
        stage.appendChild(el('p', 'small text-danger p-2 mb-0', 'Não foi possível tocar este ficheiro aqui. Use «Abrir fora».'));
      });
      stage.appendChild(player);
      player.play().catch(function () {});
      external.href = item.media + '#t=' + seconds;
    } else if (item.url && embed(item)) {
      stage.appendChild(embed(item));
      external.href = item.url;
    } else if (item.url && /^https?:\/\//.test(item.url)) {
      window.open(item.url, '_blank', 'noopener');
      return false;
    } else {
      return false;
    }
    box.classList.remove('d-none');
    return true;
  }
  window.LibraryMediaPlayer = { play: play, stop: stop, embed: embed };

  // the timestamps of the transcript (study-library.js marks them with data-*) play here
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a.video-timestamp[data-seconds]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button) return;
    var played = play({ videoId: link.dataset.videoId, media: link.dataset.media, mediaType: link.dataset.mediaType,
      url: link.dataset.url, title: link.dataset.title }, link.dataset.seconds);
    if (played !== undefined) event.preventDefault();
  });

  // ---------- verse search over a channel or over every channel ----------
  var channelSelect = document.getElementById('youtubeChannel'), bookSelect = document.getElementById('studyBook');

  function openTranscript(video, line) {
    if (channelSelect.value !== window.MEDIA_ALL_ORIGINS && channelSelect.value !== video.channel) {
      channelSelect.value = video.channel;
      channelSelect.dispatchEvent(new Event('change'));
    }
    bookSelect.value = video.id;
    bookSelect.dispatchEvent(new Event('change'));
    document.getElementById('readerMode').click();
    var tries = 0, timer = setInterval(function () {
      var target = document.getElementById('study-line-' + video.id + '-' + line);
      if (target) {
        clearInterval(timer);
        target.scrollIntoView({ block: 'center' });
        target.classList.add('matched-reference-line');
      } else if (++tries > 30) {
        clearInterval(timer);
        window.scrollTo({ top: 0 });
      }
    }, 100);
  }

  function renderVideo(video) {
    var card = el('div', 'border rounded p-2 mb-2');
    var head = el('div', 'd-flex flex-wrap align-items-baseline gap-2');
    head.appendChild(el('strong', '', video.title));
    head.appendChild(el('span', 'small text-secondary', (video.platformName || 'YouTube') + ' · ' + video.channel +
      (video.date ? ' · ' + video.date : '') + ' · ' + video.lineCount + (video.lineCount === 1 ? ' citação' : ' citações')));
    card.appendChild(head);
    (video.hits || []).forEach(function (hit) {
      var row = el('div', 'd-flex gap-2 align-items-start mt-1');
      var go = el('button', 'btn btn-outline-primary btn-sm py-0 flex-shrink-0', '▶ ' + (hit.start === null || hit.start === undefined ? 'ver' : clock(hit.start)));
      go.type = 'button';
      go.title = 'Ver ou ouvir aqui, neste momento';
      go.addEventListener('click', function () {
        if (!play(video, hit.start || 0)) openTranscript(video, hit.line);
      });
      var text = el('button', 'btn btn-link p-0 text-start small text-body', hit.text);
      text.type = 'button';
      text.title = 'Abrir a transcrição neste ponto';
      text.addEventListener('click', function () { openTranscript(video, hit.line); });
      row.append(go, text);
      card.appendChild(row);
    });
    return card;
  }

  var requestNumber = 0;
  // ref "b.c.v"; options {channel (only this one; '' = every channel), allOrigins, type}
  function showVerse(ref, options, container, status, limit) {
    var current = ++requestNumber;
    limit = limit || 30;
    var query = 'refs=' + encodeURIComponent(ref) + '&limit=' + limit + '&hits=5';
    if (options.channel && !options.allOrigins) query += '&channel=' + encodeURIComponent(options.channel);
    if (social) query += '&group=social';
    if (options.type) query += '&type=' + encodeURIComponent(options.type);
    if (options.youtubeOnly) query += '&platform=youtube';
    container.replaceChildren();
    status.className = 'alert alert-info';
    status.textContent = 'A procurar…';
    fetch('youtube-verses?' + query, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (result) {
      if (current !== requestNumber) return;
      container.replaceChildren();
      var scoped = options.channel && !options.allOrigins;
      if (!result.total) {
        status.className = 'alert alert-info';
        status.textContent = 'Nenhum vídeo ou áudio importado cita esta passagem' + (scoped ? ' neste canal. Experimente «Todos os canais».' : '.');
        return;
      }
      status.className = 'alert alert-info';
      status.textContent = result.total + (result.total === 1 ? ' vídeo ou áudio cita' : ' vídeos e áudios citam') + ' esta passagem' +
        (result.total > result.videos.length ? ' (a mostrar ' + result.videos.length + ')' : '') + '.';
      result.videos.forEach(function (video) { container.appendChild(renderVideo(video)); });
      if (result.total > result.videos.length && limit < 100) {
        var more = el('button', 'btn btn-outline-secondary btn-sm', 'Mostrar mais vídeos');
        more.type = 'button';
        more.addEventListener('click', function () { showVerse(ref, options, container, status, Math.min(100, limit + 30)); });
        container.appendChild(more);
      }
    }).catch(function (error) {
      if (current !== requestNumber) return;
      status.className = 'alert alert-danger';
      status.textContent = 'Não foi possível pesquisar: ' + error.message;
    });
  }
  window.LibraryMedia = { showVerse: showVerse };
}());
