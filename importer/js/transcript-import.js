// transcricoes.html: transcripts copied by hand from YouTube's transcript panel, or the
// captions of the chosen video ("Carregar transcrição": the server reads them).
// The server (scripts/manual_transcripts.py) saves them and adds them to the library.
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var sources = [];
  var current = null;      // {videoId, title, channel}
  var queue = [];
  var busy = false;
  var SOURCE_KEY = 'transcriptImportSource';
  var VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

  function videoIdOf(text) {
    text = (text || '').trim();
    if (VIDEO_ID.test(text)) return text;
    var m = text.match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  // Same reading as manual_transcripts.parse_pasted: a time alone on its line, or before the text.
  function countCues(text) {
    var cues = 0, last = -1, pending = null;
    (text || '').split(/\r?\n/).forEach(function (raw) {
      var line = raw.replace(/\s+/g, ' ').trim();
      if (!line) return;
      var alone = line.match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/);
      if (alone) { pending = (+(alone[1] || 0)) * 3600 + (+alone[2]) * 60 + (+alone[3]); return; }
      var inline = line.match(/^\[?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\]?\s+(.+)$/);
      if (inline) pending = (+(inline[1] || 0)) * 3600 + (+inline[2]) * 60 + (+inline[3]);
      if (pending === null || /^\[[^\]]{1,40}\]$/.test(line)) return;
      if (pending !== last) { cues++; last = pending; }
    });
    return { cues: cues, seconds: last };
  }

  function api(path, body) {
    var options = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var error = new Error(data.error || ('Erro ' + r.status));
          error.status = r.status;
          throw error;
        }
        return data;
      });
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function minutes(sec) {
    if (!sec) return '';
    var m = Math.round(sec / 60);
    return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min';
  }

  // ------------------------------------------------------------ sources and queue

  var SOURCE_ORDER_KEY = 'transcriptSourceOrder';
  // the biggest first by the chosen measure; the account's playlists (no count) and unknowns go last
  function sortSources() {
    var order = $('sourceOrder').value;
    sources.sort(function (x, y) {
      if (order === 'name') return String(x.name).localeCompare(String(y.name));
      return (y[order] || 0) - (x[order] || 0) || (y.count || 0) - (x.count || 0) || String(x.name).localeCompare(String(y.name));
    });
    $('sourceOptions').innerHTML = sources.map(function (s) {
      var extra = s.subscribers ? ' · ' + s.subscribers.toLocaleString('pt-PT') + ' subscritores' : '';
      return '<option value="' + escapeHtml(s.name) + '">' + (s.count ? s.count + ' vídeos' + extra : 'playlist da conta') + '</option>';
    }).join('');
  }
  $('sourceOrder').value = localStorage.getItem(SOURCE_ORDER_KEY) || 'count';
  if (!$('sourceOrder').value) $('sourceOrder').value = 'count';
  $('sourceOrder').addEventListener('change', function () {
    localStorage.setItem(SOURCE_ORDER_KEY, this.value);
    sortSources();
    if (matchingSources().length > 1) offerSources();  // a list of several: show it in the new order
  });

  function loadSources() {
    api('/transcript-sources').then(function (data) {
      sources = data.sources || [];
      sortSources();
      var saved = localStorage.getItem(SOURCE_KEY);
      var found = sources.find(function (s) { return s.id === saved; });
      if (found) { $('sourceInput').value = found.name; loadQueue(found); }
      else if ($('sourceInput').value.trim()) offerSources();
      else $('sourceStatus').textContent = sources.length + ' canais e playlists disponíveis.';
    }).catch(function (e) { $('sourceStatus').textContent = 'Não foi possível ler as fontes: ' + e.message; });
  }

  function plain(text) {
    return String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // The sources whose name contains what was typed (every word), exact name first.
  function matchingSources() {
    var typed = plain($('sourceInput').value);
    if (!typed) return [];
    var exact = sources.filter(function (s) { return plain(s.name) === typed; });
    if (exact.length) return exact;
    var words = typed.split(/\s+/);
    return sources.filter(function (s) {
      var name = plain(s.name + ' ' + s.id);
      return words.every(function (w) { return name.indexOf(w) !== -1; });
    });
  }

  function selectedSource() {
    var found = matchingSources();
    return found.length === 1 ? found[0] : null;
  }

  // several matches: list them to pick one
  function offerSources() {
    var found = matchingSources();
    if (found.length === 1) { loadQueue(found[0]); return; }
    queue = [];
    current = null;
    updateBatch();
    $('sourceProgress').classList.add('d-none');
    $('sourceStatus').textContent = found.length ? found.length + ' canais ou playlists com esse nome: escolha um.' :
      'Nenhum canal ou playlist com esse nome.';
    $('queueList').innerHTML = found.slice(0, 60).map(function (s) {
      return '<button type="button" class="list-group-item list-group-item-action" data-source="' + escapeHtml(s.id) + '">' +
        escapeHtml(s.name) + (s.count ? ' <span class="text-secondary">· ' + s.count + ' vídeos</span>' : '') + '</button>';
    }).join('');
  }

  var activeSource = null;
  function queueUrl(source) {
    var f = filters();
    return '/transcript-queue?source=' + encodeURIComponent(source.id) + '&min=' + encodeURIComponent(f.min) +
      '&q=' + encodeURIComponent(f.q) + '&exclude=' + encodeURIComponent(f.exclude) + '&order=' + encodeURIComponent(f.order) +
      '&show=' + encodeURIComponent($('fShow').value) + '&lang=' + encodeURIComponent($('fLang').value);
  }
  function loadQueue(source, keepCurrent) {
    source = source || activeSource || selectedSource();
    activeSource = source || activeSource;
    if (!source) return Promise.resolve();
    localStorage.setItem(SOURCE_KEY, source.id);
    $('sourceStatus').textContent = 'A carregar…';
    if (!keepCurrent) { wholeQueue = false; excluded = {}; }  // another channel or other filters
    return api(queueUrl(source)).then(function (data) {
      queue = data.next || [];
      loadable = data.waiting - (data.noCaptions || 0);
      var pct = data.total ? Math.round(100 * data.done / data.total) : 0;
      $('sourceProgress').classList.remove('d-none');
      $('sourceProgress').firstElementChild.style.width = pct + '%';
      $('sourceStatus').textContent = data.done + ' de ' + data.total + ' com transcrição' +
        (data.skipped ? ', ' + data.skipped + ' saltados' : '') + '; ' + data.waiting +
        ($('fShow').value === 'done' ? ' transcritos com estes filtros.' : ' na fila com estes filtros.');
      renderQueue();
      if (!keepCurrent || !current) choose(queue[0]);
    }).catch(function (e) {
      $('sourceStatus').textContent = e.message;
      $('queueList').innerHTML = '';
    });
  }

  function renderQueue() {
    $('queueList').innerHTML = queue.length ? queue.map(function (v, i) {
      return '<div class="list-group-item list-group-item-action d-flex gap-2' +
        (current && current.videoId === v.videoId ? ' active' : '') + '">' +
        '<input type="checkbox" class="form-check-input flex-shrink-0" data-pick="' + escapeHtml(v.videoId) + '"' +
        (isPicked(v) ? ' checked' : '') + ' aria-label="Selecionar ' + escapeHtml(v.title || v.videoId) + '">' +
        '<button type="button" class="queue-video" data-index="' + i + '">' +
        '<div>' + escapeHtml(v.title || v.videoId) + '</div>' +
        '<div class="text-secondary">' + escapeHtml(minutes(v.duration)) +
        (batch && batch.active[v.videoId] ? ' · a carregar…' : v.noCaptions ? ' · sem legendas no YouTube' : '') +
        (opened[v.videoId] ? ' · <i class="bi bi-box-arrow-up-right"></i> aberto no YouTube' : '') + '</div></button></div>';
    }).join('') : '<p class="text-secondary mb-0">' + ($('fShow').value === 'done' ? 'Ainda nenhum vídeo desta fonte tem transcrição.' :
      'Todos os vídeos desta fonte já têm transcrição ou foram saltados.') + '</p>';
    updateBatch();
  }

  // ------------------------------------------------------------ several videos at once

  var MAX_TABS = 10;
  var picked = {};   // videoId: ticked in the queue
  var opened = {};   // videoId: opened in a YouTube tab by openPicked, not saved yet
  var savedCount = 0;
  var wholeQueue = false;  // "Selecionar tudo": every video of the queue, also those not shown…
  var excluded = {};       // …but the ones unticked afterwards
  var loadable = 0;        // videos of the queue that may have captions

  function isPicked(v) {
    return wholeQueue ? !excluded[v.videoId] && !v.noCaptions : !!picked[v.videoId];
  }

  function pickedVideos() {
    return queue.filter(function (v) { return picked[v.videoId]; });
  }

  function updateBatch() {
    var n = pickedVideos().length, done = $('fShow').value === 'done';
    var fetchable = wholeQueue ? Math.max(0, loadable - Object.keys(excluded).length) : n || nextVideos().length;
    $('batchBar').classList.toggle('d-none', !queue.length && !batch);
    $('batchFetch').classList.toggle('d-none', !!batch || done);
    $('batchFetch').disabled = !fetchable;
    $('batchFetch').textContent = fetchable === 1 ? 'Carregar 1 transcrição' : 'Carregar ' + (fetchable || '') + ' transcrições';
    $('batchStop').classList.toggle('d-none', !batch);
    $('batchPick').disabled = !!batch;
    $('batchAll').classList.toggle('d-none', done);
    $('batchAll').disabled = !!batch;
    $('batchAll').textContent = wholeQueue ? 'Desmarcar tudo' : 'Selecionar tudo';
    $('batchOpen').disabled = !n || !!batch || wholeQueue;
    $('batchOpen').textContent = n && !wholeQueue ? 'Abrir ' + Math.min(n, MAX_TABS) + ' no YouTube' : 'Abrir selecionados';
  }

  function batchProgress() {
    var waiting = Object.keys(opened).length;
    $('batchStatus').textContent = waiting ? savedCount + ' concluídos, ' + waiting +
      ' por guardar: carregue no favorito em cada separador do YouTube.' : savedCount + ' concluídos.';
  }

  // One tab per video; the person clicks the bookmark in each one. Browsers allow one
  // new tab per click unless pop-ups are allowed for this address.
  function openPicked() {
    var videos = pickedVideos().slice(0, MAX_TABS), blocked = 0;
    if (!Object.keys(opened).length) savedCount = 0;
    if (player && player.pauseVideo) player.pauseVideo();
    videos.forEach(function (v) {
      if (!window.open('https://www.youtube.com/watch?v=' + v.videoId, '_blank')) { blocked++; return; }
      opened[v.videoId] = true;
      delete picked[v.videoId];
    });
    renderQueue();
    if (blocked) {
      $('batchStatus').textContent = 'O navegador bloqueou ' + blocked + ' separadores. Permita pop-ups para ' + location.origin +
        ' (ícone na barra de endereço) e carregue outra vez.';
    } else batchProgress();
  }

  // the next videos of the list that may have captions
  function nextVideos() {
    return queue.filter(function (v) { return !opened[v.videoId] && !v.noCaptions; }).slice(0, MAX_TABS);
  }

  // Loads the captions of the ticked videos (the next 10 when none is; the whole queue after
  // "Selecionar tudo"): some at the same time ("slots"), each with the chosen pause after a
  // video. When YouTube refuses requests it waits half an hour and goes on; it stops when
  // YouTube keeps refusing, or when several videos fail one after the other.
  var VIDEO_SECONDS = 6;  // about what one video takes, without the pause
  var MAX_FAILURES = 5;
  var REFUSED_WAIT = 30 * 60 * 1000, MAX_REFUSALS = 6;
  // {videos or url, skip, total, done, active: {videoId: title}, slots, resumeAt: [times], picking,
  //  saved, silent, failed, inARow, stopped, reason, ticker, release}
  var batch = null;

  function pauseSeconds() { return +$('batchPause').value; }
  function parallel() { var n = Math.floor(+$('batchParallel').value); return n >= 1 ? Math.min(n, 1000) : 1; }

  function startBatch() {
    var videos = wholeQueue ? null : pickedVideos();
    if (videos && !videos.length) videos = nextVideos();
    if (batch || (videos ? !videos.length : !activeSource)) return;
    var b = batch = { videos: videos, url: videos ? null : queueUrl(activeSource), skip: Object.assign({}, excluded),
      total: videos ? videos.length : Math.max(0, loadable - Object.keys(excluded).length),
      done: 0, active: {}, slots: 0, picking: Promise.resolve(),
      saved: 0, silent: 0, failed: 0, inARow: 0, refusals: 0, waitUntil: 0, stopped: false, reason: '', release: null };
    if (navigator.locks) {  // a page holding a lock is not put to sleep by the browser in the background
      navigator.locks.request('transcricoes-lote-' + Date.now(), function () {
        return batch === b ? new Promise(function (resolve) { b.release = resolve; }) : null;
      }).catch(function () {});
    }
    b.ticker = setInterval(showBatch, 1000);
    fillSlots();
    renderQueue();
  }

  function fillSlots() {
    while (batch && !batch.stopped && batch.slots < Math.min(parallel(), batch.total)) { batch.slots++; slotStep(batch); }
  }

  function batchCount() {
    return batch.saved + (batch.saved === 1 ? ' guardada' : ' guardadas') + (batch.silent ? ', ' + batch.silent + ' sem legendas' : '') +
      (batch.failed ? ', ' + batch.failed + ' com erro' : '');
  }

  function showBatch() {
    var b = batch;
    if (!b) return;
    var active = Object.keys(b.active), text = b.done + ' de ' + b.total + ' feitos (' + batchCount() + '). ';
    if (b.stopped) text += 'A parar…';
    else if (b.waitUntil > Date.now() && b.slowed && !b.refusals) {
      text += 'O YouTube está a dar erros: abrandei e continuo sozinho às ' +
        new Date(b.waitUntil).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '. Deixe esta página aberta.';
    } else if (b.waitUntil > Date.now()) {
      text += 'O YouTube recusou pedidos por agora: continuo sozinho às ' +
        new Date(b.waitUntil).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) + '. Deixe esta página aberta.';
    } else if (active.length > 1) text += 'A carregar ' + active.length + ' vídeos ao mesmo tempo. Deixe esta página aberta.';
    else if (active.length) text += 'A carregar: ' + b.active[active[0]] + '. Deixe esta página aberta.';
    else text += 'O seguinte começa dentro de segundos.';
    $('batchStatus').textContent = text;
  }

  // the next video: of the ticked ones, or the first of the queue that was not tried yet.
  // One slot chooses at a time, so that two never take the same video.
  function batchVideo(b) {
    var choice = b.picking.then(function () {
      if (b.stopped) return null;
      if (b.videos) return b.videos.find(function (v) { return !b.skip[v.videoId]; });
      return api(b.url).then(function (data) {
        return (data.next || []).find(function (v) { return !v.noCaptions && !b.skip[v.videoId]; });
      });
    }).then(function (video) {
      if (video) b.skip[video.videoId] = true;
      return video;
    });
    b.picking = choice.catch(function () {});
    return choice;
  }

  function slotStep(b) {
    if (b.stopped || b.slots > parallel()) { slotEnd(b); return; }
    batchVideo(b).then(function (video) {
      if (!video || b.stopped) { slotEnd(b); return; }
      var id = video.videoId;
      b.active[id] = video.title || id;
      renderQueue();
      showBatch();
      return fetchVideo(video).then(function () { b.saved++; b.inARow = b.refusals = 0; b.slowed = false; }, function (e) {
        if (e.status === 429) {
          delete b.skip[id];  // again after the wait
          if (b.waitUntil <= Date.now()) {  // not the same refusal, seen by another slot
            b.refusals++;
            b.waitUntil = Date.now() + REFUSED_WAIT;
          }
          if (b.refusals >= MAX_REFUSALS) stopBatch(b, e.message + ' ');
          return true;
        }
        if (e.status === 400) { b.silent++; b.inARow = b.refusals = 0; b.slowed = false; } else { b.failed++; b.inARow++; }
        if (b.inARow >= 3) {  // errors in a row: slow down (up to 5 minutes), never stop
          b.waitUntil = Math.max(b.waitUntil, Date.now() + Math.min(5 * 60 * 1000, 5000 * Math.pow(2, b.inARow - 3)));
          b.slowed = true;
        }
      }).then(function (refused) {
        if (!refused) { b.done++; delete picked[id]; }
        delete b.active[id];
        loadQueue(null, true);
        showBatch();
        slotPause(b, Date.now());
      });
    }).catch(function (e) { stopBatch(b, 'Parei: ' + e.message + '. '); slotEnd(b); });
  }

  // a pause changed meanwhile, or "Parar", applies at once
  function slotPause(b, since) {
    var left = Math.max(since + pauseSeconds() * 1000, b.waitUntil) - Date.now();
    if (b.stopped || left <= 0) slotStep(b);
    else setTimeout(function () { slotPause(b, since); }, Math.min(500, left));
  }

  function slotEnd(b) {
    b.slots--;
    if (b.slots > 0 || batch !== b) return;
    clearInterval(b.ticker);
    $('batchStatus').textContent = (b.reason || '✓ Terminado: ') + batchCount() + '.';
    if (b.release) b.release();
    batch = null;
    renderQueue();
  }

  function stopBatch(b, reason) {
    if (b.stopped) return;
    b.stopped = true;
    b.reason = reason;
    showBatch();
  }

  $('batchFetch').addEventListener('click', startBatch);
  var savedPause = localStorage.getItem('transcriptBatchPause');
  if (['0', '5', '10', '20'].indexOf(savedPause) !== -1) $('batchPause').value = savedPause;
  $('batchPause').addEventListener('change', function () {
    localStorage.setItem('transcriptBatchPause', this.value);
    if (wholeQueue && !batch) tellWholeQueue();
  });
  $('batchStop').addEventListener('click', function () { if (batch) stopBatch(batch, 'Parado: '); });
  var savedParallel = localStorage.getItem('transcriptBatchParallel');
  if (/^\d{1,4}$/.test(savedParallel || '') && +savedParallel >= 1) $('batchParallel').value = Math.min(+savedParallel, 1000);
  $('batchParallel').addEventListener('change', function () {
    localStorage.setItem('transcriptBatchParallel', String(parallel()));
    fillSlots();
    if (wholeQueue && !batch) tellWholeQueue();
  });
  $('batchAll').addEventListener('click', function () {
    wholeQueue = !wholeQueue;
    picked = {};
    excluded = {};
    renderQueue();
    if (wholeQueue) tellWholeQueue(); else $('batchStatus').textContent = '';
  });
  function tellWholeQueue() {
    $('batchStatus').textContent = loadable + ' vídeos selecionados, também os que não aparecem na lista: ' +
      (loadable > MAX_TABS ? 'cerca de ' + minutes(loadable * (pauseSeconds() + VIDEO_SECONDS) / parallel()) + ' com esta página aberta. ' : '') +
      'Pode parar quando quiser e continuar depois.';
  }
  window.addEventListener('beforeunload', function (e) { if (batch) { e.preventDefault(); e.returnValue = ''; } });

  function videoDone(id) {
    delete picked[id];
    if (opened[id]) { delete opened[id]; savedCount++; batchProgress(); }
    if (current && current.videoId === id) loadCues(id);
    loadQueue(null, true);
  }

  // transcricao-captura.html saved (or skipped) a video
  if (window.BroadcastChannel) {
    new BroadcastChannel('transcricoes').onmessage = function (e) { if (e.data && e.data.done) videoDone(e.data.done); };
  }
  // …or its window has another address than this page (localhost / 127.0.0.1): ask the server
  setInterval(function () {
    Object.keys(opened).forEach(function (id) {
      api('/transcript-text?v=' + encodeURIComponent(id)).then(function (r) {
        if (opened[id] && r.cues && r.cues.length) videoDone(id);
      }).catch(function () {});
    });
  }, 6000);

  $('queueList').addEventListener('change', function (e) {
    var id = e.target.dataset.pick;
    if (!id) return;
    if (wholeQueue) { if (e.target.checked) delete excluded[id]; else excluded[id] = true; }
    else if (e.target.checked) picked[id] = true; else delete picked[id];
    updateBatch();
  });
  $('batchPick').addEventListener('click', function () {
    picked = {};
    wholeQueue = false;
    excluded = {};
    nextVideos().forEach(function (v) { picked[v.videoId] = true; });
    renderQueue();
  });
  $('batchOpen').addEventListener('click', openPicked);

  function choose(video) {
    current = video || null;
    showVideo(video);
    $('videoTitle').textContent = video ? (video.title || video.videoId) : 'Escolha um vídeo à esquerda ou cole um link';
    $('videoChannel').textContent = video ? [video.channel, minutes(video.duration)].filter(Boolean).join(' · ') : '';
    $('linkInput').value = video ? 'https://www.youtube.com/watch?v=' + video.videoId : '';
    $('pasteBox').value = '';
    updatePaste();
    renderQueue();
  }

  // ------------------------------------------------------------ embedded player and transcript

  var youtubeTab = null, youtubeVideo = null;  // the YouTube tab this page opened, and its video
  var player = null, playerReady = false, wantedVideo = null, cues = [], cueVideo = null, poll = null, nowIndex = -1;

  function clock(sec) {
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60);
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }

  window.onYouTubeIframeAPIReady = function () {
    if (player || !wantedVideo) return;  // without a video the API throws "Invalid video id": showVideo creates it
    player = new YT.Player('player', {
      width: '100%', height: '100%', videoId: wantedVideo,
      playerVars: { rel: 0, modestbranding: 1, origin: location.origin },
      events: { onReady: function () { playerReady = true; player.cueVideoById(wantedVideo); } }
    });
  };

  function showVideo(video) {
    var id = video && video.videoId;
    if (live && id !== live.videoId) stopLive(true);  // another video: keep what was transcribed
    $('playerTitle').textContent = video ? (video.title || 'Vídeo ' + id) : 'Escolha um vídeo à esquerda ou cole um link';
    $('playerChannel').textContent = video ? [video.channel, minutes(video.duration)].filter(Boolean).join(' · ') : '';
    if (id && id !== wantedVideo) {
      wantedVideo = id;
      if (playerReady) player.cueVideoById(id);
      else if (!player && VIDEO_ID.test(id) && window.YT && window.YT.Player) {
        try { window.onYouTubeIframeAPIReady(); } catch (e) { player = null; }  // the rest of the page works without it
      }
    }
    loadCues(id);
  }

  function loadCues(id) {
    clearTimeout(poll);
    if (live) return;
    if (id !== cueVideo) { $('fetchBtn').classList.add('d-none'); cues = []; nowIndex = -1; renderCues(); }
    cueVideo = id || null;
    if (!id) { $('cueStatus').textContent = ''; $('libraryLink').classList.add('d-none'); return; }
    api('/transcript-text?v=' + encodeURIComponent(id)).then(function (r) {
      if (cueVideo !== id) return;
      var had = cues.length;
      cues = r.cues || [];
      if (cues.length !== had) renderCues();
      $('cueStatus').textContent = cues.length ? cues.length + ' frases · clique numa para ir a esse momento' :
        fetching[id] ? 'A carregar a transcrição do YouTube…' : fetchErrors[id] ||
        'ainda sem transcrição: carregue em «Carregar transcrição»';
      $('fetchBtn').classList.toggle('d-none', !!cues.length);
      $('fetchBtn').disabled = !!fetching[id];
      $('libraryLink').classList.toggle('d-none', !r.item);
      if (r.item) $('libraryLink').href = 'http://localhost:8791/study-library.html?collection=youtube&studyBook=' + encodeURIComponent(r.item);
      if (!cues.length) poll = setTimeout(function () { loadCues(id); }, 4000);  // captured in the other tab
      else if (had === 0 && youtubeVideo === id) capturedInTab(id);
    }).catch(function () { $('cueStatus').textContent = ''; });
  }

  // the captions of a video, read by the server
  var fetching = {}, fetchErrors = {};  // by videoId
  function fetchVideo(video) {
    var id = video.videoId;
    fetching[id] = true;
    delete fetchErrors[id];
    if (cueVideo === id) {
      $('fetchBtn').disabled = true;
      $('cueStatus').textContent = 'A carregar a transcrição do YouTube…';
    }
    function done() { delete fetching[id]; if (cueVideo === id) loadCues(id); }
    return api('/transcript-fetch', { videoId: id, title: video.title || '', channel: video.channel || '' }).then(done, function (e) {
      fetchErrors[id] = e.message;
      done();
      throw e;
    });
  }
  function fetchCues() {
    var id = cueVideo;
    if (!id || fetching[id]) return;
    fetchVideo(current && current.videoId === id ? current : { videoId: id }).catch(function () {}).then(function () { loadQueue(null, true); });
  }
  $('fetchBtn').addEventListener('click', fetchCues);

  // the bookmark saved the transcript in the YouTube tab: close it, come back here
  function capturedInTab(id) {
    youtubeVideo = null;
    try { if (youtubeTab && !youtubeTab.closed) youtubeTab.close(); } catch (e) { /* already closed */ }
    youtubeTab = null;
    window.focus();
    $('result').innerHTML = '';
    var done = current && current.title ? current.title : id;
    loadQueue(null, true).then(function () {  // keeps the batch selection; rewrites the status
      if (current && current.videoId === id) choose(queue.find(function (v) { return v.videoId !== id; }));
      $('sourceStatus').insertAdjacentHTML('afterbegin', '<span class="text-success">✓ ' + escapeHtml(done) + ' guardado. </span>');
    });
  }

  function renderCues() {
    var words = plain($('cueFilter').value);
    $('cueList').innerHTML = cues.map(function (c, i) {
      if (words && plain(c[1]).indexOf(words) === -1) return '';
      return '<div class="cue" data-i="' + i + '"><time>' + clock(c[0]) + '</time><span>' + escapeHtml(c[1]) + '</span></div>';
    }).join('') || (cues.length ? '<p class="text-secondary m-2">Nenhuma frase com esse texto.</p>' : '');
  }

  // the line being spoken follows the player
  setInterval(function () {
    if (!playerReady || !cues.length || !player.getCurrentTime) return;
    var t = player.getCurrentTime(), i = -1;
    for (var k = 0; k < cues.length && cues[k][0] <= t + 0.3; k++) i = k;
    if (i === nowIndex) return;
    var old = $('cueList').querySelector('.cue.now');
    if (old) old.classList.remove('now');
    nowIndex = i;
    var el = $('cueList').querySelector('.cue[data-i="' + i + '"]');
    if (el) {
      el.classList.add('now');
      if (player.getPlayerState && player.getPlayerState() === 1) {
        var box = $('cueList');
        box.scrollTop = el.offsetTop - box.offsetTop - box.clientHeight / 3;
      }
    }
  }, 500);

  $('cueList').addEventListener('click', function (e) {
    var el = e.target.closest('.cue');
    if (!el || !playerReady) return;
    player.seekTo(cues[+el.dataset.i][0], true);
    player.playVideo();
  });
  $('cueFilter').addEventListener('input', renderCues);

  // ------------------------------------------------------------ live transcription of the embedded player

  var live = null;  // {videoId, since, timer}

  function liveUi(on) {
    $('liveStart').classList.toggle('d-none', on);
    $('liveStop').classList.toggle('d-none', !on);
    $('liveCancel').classList.toggle('d-none', !on);
    $('fetchBtn').disabled = on;
  }

  function liveTick() {
    if (!live) return;
    var playing = playerReady && player.getPlayerState && player.getPlayerState() === 1;
    var t = playerReady && player.getCurrentTime ? player.getCurrentTime() : 0;
    api('/live-clock', { t: t, playing: playing }).catch(function () {});
    api('/live-status?since=' + live.since).then(function (r) {
      if (!live) return;
      if (r.error) { $('liveStatus').textContent = 'Erro: ' + r.error; stopLive(false); return; }
      if (r.lines && r.lines.length) {
        live.since += r.lines.length;
        cues = cues.concat(r.lines).sort(function (a, b) { return a[0] - b[0]; });
        renderCues();
      }
      $('liveStatus').textContent = (playing ? '● a transcrever' : '❚❚ em pausa') + ' · ' + live.since + ' frases' +
        (r.speed ? ' · ' + r.speed + '× mais rápido do que o áudio' : ' · a preparar o modelo…');
    }).catch(function () {});
  }

  function startLive() {
    var id = videoIdOf($('linkInput').value) || wantedVideo;
    if (!id || !playerReady) { $('liveStatus').textContent = 'Escolha primeiro um vídeo.'; return; }
    api('/live-start', { videoId: id }).then(function () {
      live = { videoId: id, since: 0, timer: setInterval(liveTick, 2000) };
      clearTimeout(poll);
      cues = []; renderCues();
      liveUi(true);
      $('liveStatus').textContent = 'A preparar o modelo de fala…';
      player.playVideo();
    }).catch(function (e) { $('liveStatus').textContent = e.message; });
  }

  function stopLive(save) {
    if (!live) return;
    var id = live.videoId;
    clearInterval(live.timer);
    live = null;
    liveUi(false);
    if (playerReady) player.pauseVideo();
    $('liveStatus').textContent = save ? 'A guardar…' : 'Cancelado.';
    api('/live-stop', { save: !!save, title: current ? current.title : '', channel: current ? current.channel : '' }).then(function (r) {
      if (!save) return;
      $('liveStatus').textContent = r.saved ? '✓ Guardado: ' + r.saved.cues + ' frases, ' + r.saved.minutes + ' min.' :
        'Nada para guardar (' + r.count + ' frases).';
      loadCues(id);
      if (r.saved) loadQueue(null, true);
    }).catch(function (e) { $('liveStatus').textContent = e.message; });
  }

  $('liveStart').addEventListener('click', startLive);
  $('liveStop').addEventListener('click', function () { stopLive(true); });
  $('liveCancel').addEventListener('click', function () { stopLive(false); });

  // ------------------------------------------------------------ paste, save, skip

  function updatePaste() {
    var text = $('pasteBox').value;
    var id = videoIdOf($('linkInput').value);
    var found = countCues(text);
    $('skipBtn').disabled = !id || busy;
    $('saveBtn').disabled = !id || found.cues < 3 || busy;
    $('pasteStatus').textContent = !text.trim() ? '' : found.cues < 3
      ? 'Não encontro tempos (0:00…) no texto colado. Copie o painel "Transcrição" do YouTube, incluindo os tempos.'
      : found.cues + ' linhas com tempo, até ' + minutes(found.seconds) + '.';
    return found;
  }

  function save() {
    if ($('saveBtn').disabled) return;
    busy = true;
    updatePaste();
    $('result').innerHTML = '<div class="text-secondary small">A guardar e a importar para a biblioteca…</div>';
    api('/transcript-save', {
      link: $('linkInput').value, text: $('pasteBox').value,
      title: current ? current.title : '', channel: current ? current.channel : ''
    }).then(function (r) {
      var link = r.item ? ' <a href="http://localhost:8791/study-library.html?collection=youtube&studyBook=' + encodeURIComponent(r.item) +
        '" target="_blank" rel="noopener">Abrir na biblioteca</a>' : '';
      $('result').innerHTML = '<div class="alert alert-success py-2 small mb-0"><i class="bi bi-check-circle"></i> ' +
        escapeHtml(r.title) + ' — ' + r.cues + ' linhas, ' + r.minutes + ' min' +
        (r.already ? ' (substituiu a transcrição que existia; a biblioteca mantém a versão anterior)' : '') + '.' + link + '</div>';
      advance(r.videoId);
    }).catch(function (e) {
      $('result').innerHTML = '<div class="alert alert-danger py-2 small mb-0">' + escapeHtml(e.message) + '</div>';
    }).then(function () { busy = false; updatePaste(); });
  }

  function skip() {
    var id = videoIdOf($('linkInput').value);
    if (!id) return;
    api('/transcript-skip', { videoId: id }).then(function () {
      $('result').innerHTML = '<div class="text-secondary small">Saltado.</div>';
      advance(id);
    }).catch(function (e) {
      $('result').innerHTML = '<div class="alert alert-danger py-2 small mb-0">' + escapeHtml(e.message) + '</div>';
    });
  }

  function advance(doneId) {
    var index = queue.findIndex(function (v) { return v.videoId === doneId; });
    if (index !== -1) queue.splice(index, 1);
    choose(queue[Math.max(0, index === -1 ? 0 : index)] || queue[0]);
    if (queue.length < 5) loadQueue(null, true);
  }

  // ------------------------------------------------------------ filters and the bookmark

  var FILTERS_KEY = 'transcriptImportFilters';
  function filters() {
    var minutes = parseFloat($('fMin').value);  // typed in minutes, the server wants seconds
    return { min: minutes > 0 ? String(Math.round(minutes * 60)) : '', q: $('fQ').value.trim(), exclude: $('fExclude').value.trim(), order: $('fOrder').value };
  }
  (function restoreFilters() {
    var f = {};
    try { f = JSON.parse(localStorage.getItem(FILTERS_KEY) || '{}'); } catch (e) { f = {}; }
    $('fMin').value = f.min ? String(Math.round(f.min / 60 * 10) / 10) : '';
    $('fQ').value = f.q || '';
    $('fExclude').value = f.exclude || '';
    $('fOrder').value = f.order || '';
    if (f.min || f.q || f.exclude || f.order) $('filters').open = true;
  })();
  $('fLang').value = localStorage.getItem('transcriptLang') === 'all' ? 'all' : 'three';
  $('fLang').addEventListener('change', function () { localStorage.setItem('transcriptLang', this.value); });
  $('fShow').addEventListener('change', function () { loadQueue(); });
  ['fMin', 'fQ', 'fExclude', 'fOrder', 'fLang'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(filters()));
      loadQueue();
    });
  });

  // Runs on the YouTube video page when the person clicks the bookmark: opens the
  // transcript panel (the description's "Show transcript" button), reads its text and
  // hands it to transcricao-captura.html in that window's address (#…), which saves it
  // and closes this YouTube tab. No messages between
  // the windows: some browsers isolate YouTube's from other sites' windows.
  function bookmarkletSource(app) {
    return '(function(){var A=' + JSON.stringify(app) + ';' +
      'var v=new URLSearchParams(location.search).get("v");' +
      'if(location.hostname.indexOf("youtube.com")<0||!v){alert("Abra primeiro um vídeo do YouTube (endereço com watch?v=).");return;}' +
      'var w=window.open("about:blank","transcricao-captura-"+v,"width=480,height=300");' +
      'if(!w){alert("O navegador bloqueou a janela da app. Permita pop-ups de youtube.com e carregue outra vez.");return;}' +
      'var box=document.createElement("div");box.style.cssText="position:fixed;z-index:99999;top:70px;right:20px;background:#ffc107;color:#000;padding:10px 14px;border-radius:8px;font:14px sans-serif;box-shadow:0 2px 8px #0005";' +
      'box.textContent="📝 A ler a transcrição…";document.body.appendChild(box);' +
      'var T=/^\\d{1,2}(:\\d{2}){1,2}$/;' +
      // the transcript's time stamps: leaf elements whose whole text is a time, outside the player, the description and the chapters
      'function stamps(){var out=[],all=document.querySelectorAll("body *");for(var i=0;i<all.length;i++){var e=all[i];' +
      'if(e.children.length||!T.test((e.textContent||"").trim()))continue;' +
      'if(e.closest("#movie_player,.html5-video-player,#description,#related,#comments,ytd-watch-next-secondary-results-renderer,ytd-macro-markers-list-renderer,ytd-thumbnail,ytd-compact-video-renderer,ytd-rich-item-renderer,yt-lockup-view-model,yt-thumbnail-view-model,badge-shape,ytd-thumbnail-overlay-time-status-renderer,[target-id*=macro],[target-id*=chapter]"))continue;' +
      'if(!e.getClientRects().length)continue;out.push(e);}return out;}' +
      // one line per stamp: the stamp and the text of its row (the smallest ancestor with more text)
      'function read(){var st=stamps();if(st.length<3)return "";var lines=[];st.forEach(function(e){var t=e.textContent.trim(),row=e.parentElement;' +
      'while(row&&row.innerText.trim().length<=t.length+1)row=row.parentElement;if(!row)return;' +
      'var say=row.innerText.replace(t,"").replace(/\\s+/g," ").trim();if(say)lines.push(t+"\\n"+say);});return lines.join("\\n");}' +
      'function diag(){var ps=document.querySelectorAll("ytd-engagement-panel-section-list-renderer");var ids=[];for(var i=0;i<ps.length;i++)ids.push((ps[i].getAttribute("target-id")||"?")+(ps[i].getClientRects().length?"(visível)":""));' +
      'return "painéis: "+ids.join(", ")+" · tempos visíveis: "+stamps().length+" · botão: "+(button()?"sim":"não");}' +
      'function button(){return document.querySelector("ytd-video-description-transcript-section-renderer button")||' +
      'Array.prototype.find.call(document.querySelectorAll("button, tp-yt-paper-button, yt-button-shape button, [role=button]"),function(x){return /transcri/i.test((x.getAttribute("aria-label")||"")+" "+((x.innerText||"").slice(0,60)));});}' +
      'function finish(){var text=read();' +
      'box.textContent=text?"📝 Enviada para a app ("+text.length+" caracteres)":"📝 Não encontrei a transcrição: abra-a à mão (…mais → Mostrar transcrição) e carregue outra vez";' +
      'setTimeout(function(){box.remove();},text?3000:8000);' +
      'var data=JSON.stringify({v:v,title:document.title.replace(/ - YouTube$/,""),text:text,diag:text?"":diag()});' +
      'w.location.href=A+"/transcricao-captura.html#"+encodeURIComponent(data);}' +
      'if(read()){finish();return;}' +
      'var more=document.querySelector("#description-inline-expander #expand, tp-yt-paper-button#expand, #expand");if(more)more.click();' +
      'var n=0,clicked=false;(function wait(){var b=button();' +
      'if(b&&!clicked){clicked=true;b.click();box.textContent="📝 A abrir o painel da transcrição…";}' +
      'if((clicked&&stamps().length>=3&&n>4)||n++>60){setTimeout(finish,clicked?600:0);return;}setTimeout(wait,250);})();})();';
  }
  $('bookmarklet').href = 'javascript:' + encodeURIComponent(bookmarkletSource(location.origin));
  $('bookmarklet').addEventListener('click', function (e) {
    e.preventDefault();
    alert('Arraste este botão para a barra de favoritos e use-o nas páginas de vídeo do YouTube. Se não conseguir arrastar, use «Crie o favorito à mão», logo abaixo.');
    $('bookmarkletManual').open = true;
  });
  // Without dragging: the same address, to paste in a bookmark made by hand.
  $('bookmarkletCode').value = $('bookmarklet').href;
  $('bookmarkletCode').addEventListener('focus', function () { this.select(); });
  $('bookmarkletCopy').addEventListener('click', function () {
    var status = $('bookmarkletCopyStatus');
    function failed() {
      $('bookmarkletCode').focus();
      $('bookmarkletCode').select();
      status.textContent = 'Código selecionado: carregue em Ctrl+C.';
    }
    if (!navigator.clipboard) { failed(); return; }
    navigator.clipboard.writeText($('bookmarkletCode').value).then(function () {
      status.textContent = 'Copiado.';
    }, failed);
  });

  // ------------------------------------------------------------ events

  $('sourceInput').addEventListener('change', offerSources);
  $('sourceInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); offerSources(); } });
  $('queueList').addEventListener('click', function (e) {
    var pick = e.target.closest('[data-source]');
    if (pick) {
      var source = sources.find(function (s) { return s.id === pick.dataset.source; });
      if (source) { $('sourceInput').value = source.name; loadQueue(source); }
      return;
    }
    var item = e.target.closest('[data-index]');
    if (item) choose(queue[+item.dataset.index]);
  });
  $('linkInput').addEventListener('input', function () {
    var id = videoIdOf(this.value);
    if (id && (!current || current.videoId !== id)) {
      current = queue.find(function (v) { return v.videoId === id; }) || { videoId: id, title: '', channel: '' };
      $('videoTitle').textContent = current.title || 'Vídeo ' + id;
      $('videoChannel').textContent = current.channel || '';
      showVideo(current);
      renderQueue();
    }
    updatePaste();
  });
  $('openBtn').addEventListener('click', function () {
    var id = videoIdOf($('linkInput').value);
    // another tab (always the same one): YouTube's own pages cannot be shown inside this one
    if (id) {
      if (player && player.pauseVideo) player.pauseVideo();
      youtubeTab = window.open('https://www.youtube.com/watch?v=' + id, 'transcricao-youtube');
      youtubeVideo = id;
    }
    else $('result').innerHTML = '<div class="alert alert-warning py-2 small mb-0">Escolha primeiro um canal e um vídeo à esquerda (ou cole o link de um vídeo).</div>';
  });
  $('pasteBox').addEventListener('input', function () {
    var found = updatePaste();
    if ($('autoSave').checked && found.cues >= 3) save();
  });
  $('saveBtn').addEventListener('click', save);
  $('skipBtn').addEventListener('click', skip);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save(); }
  });
  $('autoSave').checked = localStorage.getItem('transcriptAutoSave') === '1';
  $('autoSave').addEventListener('change', function () { localStorage.setItem('transcriptAutoSave', this.checked ? '1' : '0'); });

  loadSources();
})();
