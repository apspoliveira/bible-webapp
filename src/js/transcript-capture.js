// transcricao-captura.html: the small window that the "Guardar transcrição" bookmark
// opens from a YouTube video page. That page sends {v, title, text} (the transcript
// panel as shown to the person); this window saves it like transcricoes.html does
// and answers with the next video of the queue chosen there (same localStorage),
// so the bookmark's page can open it. One click of the person per video.
(function () {
  'use strict';

  var YOUTUBE = 'https://www.youtube.com';
  var msg = document.getElementById('msg');
  var opener = window.opener;
  var current = null;

  function show(text, cls) { msg.className = cls || 'text-secondary'; msg.textContent = text; }

  function api(path, body) {
    var options = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    return fetch(path, options).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || ('Erro ' + r.status));
        return data;
      });
    });
  }

  // the queue chosen in transcricoes.html (source and filters)
  function queueUrl() {
    var source = localStorage.getItem('transcriptImportSource');
    if (!source) return null;
    var f = {};
    try { f = JSON.parse(localStorage.getItem('transcriptImportFilters') || '{}'); } catch (e) { f = {}; }
    return '/transcript-queue?source=' + encodeURIComponent(source) + '&min=' + encodeURIComponent(f.min || '') +
      '&q=' + encodeURIComponent(f.q || '') + '&exclude=' + encodeURIComponent(f.exclude || '') + '&order=' + encodeURIComponent(f.order || '');
  }

  // Saved: close the YouTube tab that transcricoes.html opened (back to that page, which
  // shows the transcript and selects the next video), then this window. A YouTube tab
  // the person opened by hand cannot be closed by a page: then it goes to the next video.
  function next(doneId, note) {
    var openedByApp = false;
    try { openedByApp = !!(opener && opener.opener); } catch (e) { openedByApp = false; }
    if (openedByApp) {
      show(note + ' A fechar o separador do YouTube…', 'text-success');
      try { opener.opener.focus(); } catch (e) { /* the page may be gone */ }
      try { opener.close(); } catch (e) { /* not allowed: leave it */ }
      setTimeout(function () { window.close(); }, 800);
      return;
    }
    var url = queueUrl();
    if (!url) { finish(note); return; }
    api(url).then(function (q) {
      var video = (q.next || []).find(function (v) { return v.videoId !== doneId; });
      if (!video) { finish(note + ' Não há mais vídeos nesta fila.'); return; }
      show(note + ' Faltam ' + q.waiting + '. A abrir o seguinte…', 'text-success');
      try { opener.location.href = YOUTUBE + '/watch?v=' + video.videoId; } catch (e) { finish(note); return; }
      setTimeout(function () { window.close(); }, 1200);
    }).catch(function (e) { finish(note + ' (fila: ' + e.message + ')'); });
  }

  function finish(text) {
    show(text, 'text-success');
    document.getElementById('actions').classList.remove('d-none');
  }

  function save(data) {
    current = data;
    if (!data.text || !/\d:\d\d/.test(data.text)) {
      show('Não encontrei a transcrição neste vídeo (o painel não abriu ou o vídeo não a tem). ' +
        'Pode carregar outra vez no botão, ou saltar o vídeo.', 'text-danger');
      document.getElementById('actions').classList.remove('d-none');
      return;
    }
    show('A guardar e a importar para a biblioteca…');
    api('/transcript-save', { link: data.v, text: data.text, title: data.title || '', channel: '' }).then(function (r) {
      next(r.videoId, '✓ ' + r.title + ' (' + r.minutes + ' min) guardado.');
    }).catch(function (e) {
      show(e.message, 'text-danger');
      var sample = document.createElement('pre');
      sample.className = 'mt-2 small border p-2 bg-light';
      sample.style.whiteSpace = 'pre-wrap';
      sample.textContent = 'Início do texto recebido:\n' + data.text.slice(0, 400);
      document.body.appendChild(sample);
      document.getElementById('actions').classList.remove('d-none');
    });
  }

  // the bookmark puts {v, title, text} in this window's address
  function fromAddress() {
    if (location.hash.length < 2) return null;
    try {
      var data = JSON.parse(decodeURIComponent(location.hash.slice(1)));
      history.replaceState(null, '', location.pathname);
      return data && typeof data.v === 'string' ? data : null;
    } catch (e) { return null; }
  }

  document.getElementById('skip').addEventListener('click', function () {
    if (!current) return;
    api('/transcript-skip', { videoId: current.v }).then(function () { next(current.v, 'Saltado.'); })
      .catch(function (e) { show(e.message, 'text-danger'); });
  });
  document.getElementById('close').addEventListener('click', function () { window.close(); });

  var data = fromAddress();
  if (data && data.diag) {
    var d = document.createElement('div');
    d.className = 'mt-2 text-secondary';
    d.textContent = 'Diagnóstico: ' + String(data.diag).slice(0, 600);
    document.body.appendChild(d);
  }
  if (data) save({ v: data.v, title: String(data.title || ''), text: String(data.text || '') });
  else show('Esta janela abre-se a partir do favorito "Guardar transcrição" numa página de vídeo do YouTube.', 'text-danger');
})();
