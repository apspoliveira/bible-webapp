// transcricoes.html: transcripts copied by hand from YouTube's transcript panel.
// The server (scripts/manual_transcripts.py) saves them and adds them to the library;
// this page never contacts YouTube, it only opens the video for the person.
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
        if (!r.ok) throw new Error(data.error || ('Erro ' + r.status));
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

  function loadSources() {
    api('/transcript-sources').then(function (data) {
      sources = data.sources || [];
      $('sourceOptions').innerHTML = sources.map(function (s) {
        return '<option value="' + escapeHtml(s.name) + '">' + (s.count ? s.count + ' vídeos' : 'playlist da conta') + '</option>';
      }).join('');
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
    $('sourceProgress').classList.add('d-none');
    $('sourceStatus').textContent = found.length ? found.length + ' canais ou playlists com esse nome: escolha um.' :
      'Nenhum canal ou playlist com esse nome.';
    $('queueList').innerHTML = found.slice(0, 60).map(function (s) {
      return '<button type="button" class="list-group-item list-group-item-action" data-source="' + escapeHtml(s.id) + '">' +
        escapeHtml(s.name) + (s.count ? ' <span class="text-secondary">· ' + s.count + ' vídeos</span>' : '') + '</button>';
    }).join('');
  }

  var activeSource = null;
  function loadQueue(source, keepCurrent) {
    source = source || activeSource || selectedSource();
    activeSource = source || activeSource;
    if (!source) return;
    localStorage.setItem(SOURCE_KEY, source.id);
    $('sourceStatus').textContent = 'A carregar…';
    var f = filters();
    api('/transcript-queue?source=' + encodeURIComponent(source.id) + '&min=' + encodeURIComponent(f.min) +
      '&q=' + encodeURIComponent(f.q) + '&exclude=' + encodeURIComponent(f.exclude) + '&order=' + encodeURIComponent(f.order) +
      '&show=' + encodeURIComponent($('fShow').value)).then(function (data) {
      queue = data.next || [];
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
      return '<button type="button" class="list-group-item list-group-item-action' +
        (current && current.videoId === v.videoId ? ' active' : '') + '" data-index="' + i + '">' +
        '<div>' + escapeHtml(v.title || v.videoId) + '</div>' +
        '<div class="text-secondary">' + escapeHtml(minutes(v.duration)) + '</div></button>';
    }).join('') : '<p class="text-secondary mb-0">' + ($('fShow').value === 'done' ? 'Ainda nenhum vídeo desta fonte tem transcrição.' :
      'Todos os vídeos desta fonte já têm transcrição ou foram saltados.') + '</p>';
  }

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
    player = new YT.Player('player', {
      width: '100%', height: '100%', videoId: wantedVideo || undefined,
      playerVars: { rel: 0, modestbranding: 1, origin: location.origin },
      events: { onReady: function () { playerReady = true; if (wantedVideo) player.cueVideoById(wantedVideo); } }
    });
  };
  if (window.YT && window.YT.Player) window.onYouTubeIframeAPIReady();

  function showVideo(video) {
    var id = video && video.videoId;
    if (live && id !== live.videoId) stopLive(true);  // another video: keep what was transcribed
    $('playerTitle').textContent = video ? (video.title || 'Vídeo ' + id) : 'Escolha um vídeo à esquerda ou cole um link';
    $('playerChannel').textContent = video ? [video.channel, minutes(video.duration)].filter(Boolean).join(' · ') : '';
    if (id && id !== wantedVideo) {
      wantedVideo = id;
      if (playerReady) player.cueVideoById(id);
    }
    loadCues(id);
  }

  function loadCues(id) {
    clearTimeout(poll);
    if (live) return;
    if (id !== cueVideo) { cues = []; nowIndex = -1; renderCues(); }
    cueVideo = id || null;
    if (!id) { $('cueStatus').textContent = ''; $('libraryLink').classList.add('d-none'); return; }
    api('/transcript-text?v=' + encodeURIComponent(id)).then(function (r) {
      if (cueVideo !== id) return;
      var had = cues.length;
      cues = r.cues || [];
      if (cues.length !== had) renderCues();
      $('cueStatus').textContent = cues.length ? cues.length + ' frases · clique numa para ir a esse momento' :
        'ainda sem transcrição: use o favorito na página do vídeo no YouTube (ou cole-a à mão, em baixo)';
      $('libraryLink').classList.toggle('d-none', !r.item);
      if (r.item) $('libraryLink').href = 'study-library.html?collection=youtube&studyBook=' + encodeURIComponent(r.item);
      if (!cues.length) poll = setTimeout(function () { loadCues(id); }, 4000);  // captured in the other tab
      else if (had === 0 && youtubeVideo === id) capturedInTab(id);
    }).catch(function () { $('cueStatus').textContent = ''; });
  }

  // the bookmark saved the transcript in the YouTube tab: close it, come back here
  function capturedInTab(id) {
    youtubeVideo = null;
    try { if (youtubeTab && !youtubeTab.closed) youtubeTab.close(); } catch (e) { /* already closed */ }
    youtubeTab = null;
    window.focus();
    $('result').innerHTML = '';
    $('cueStatus').textContent = '✓ transcrição guardada · ' + cues.length + ' frases';
    loadQueue(null, true);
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
      var link = r.item ? ' <a href="study-library.html?collection=youtube&studyBook=' + encodeURIComponent(r.item) +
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
    return { min: $('fMin').value, q: $('fQ').value.trim(), exclude: $('fExclude').value.trim(), order: $('fOrder').value };
  }
  (function restoreFilters() {
    var f = {};
    try { f = JSON.parse(localStorage.getItem(FILTERS_KEY) || '{}'); } catch (e) { f = {}; }
    $('fMin').value = f.min || '';
    $('fQ').value = f.q || '';
    $('fExclude').value = f.exclude || '';
    $('fOrder').value = f.order || '';
    if (f.min || f.q || f.exclude || f.order) $('filters').open = true;
  })();
  $('fShow').addEventListener('change', function () { loadQueue(); });
  ['fMin', 'fQ', 'fExclude', 'fOrder'].forEach(function (id) {
    $(id).addEventListener('change', function () {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(filters()));
      loadQueue();
    });
  });

  // Runs on the YouTube video page when the person clicks the bookmark: opens the
  // transcript panel (the description's "Show transcript" button), reads its text and
  // hands it to transcricao-captura.html in that window's address (#…), which saves it
  // and sends this YouTube tab to the next video of the queue. No messages between
  // the windows: some browsers isolate YouTube's from other sites' windows.
  function bookmarkletSource(app) {
    return '(function(){var A=' + JSON.stringify(app) + ';' +
      'var v=new URLSearchParams(location.search).get("v");' +
      'if(location.hostname.indexOf("youtube.com")<0||!v){alert("Abra primeiro um vídeo do YouTube (endereço com watch?v=).");return;}' +
      'var w=window.open("about:blank","transcricao-captura","width=480,height=300");' +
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
    alert('Arraste este botão para a barra de favoritos e use-o nas páginas de vídeo do YouTube.');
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
