// whatsapp.html: saves the messages that cite verses (scripts/whatsapp_capture.py). Read-only.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var LIBRARY = 'http://localhost:8791/study-library.html?collection=social&studyBook=';

  function api(body) {
    return fetch('/whatsapp-save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) throw new Error(data.error || 'Erro HTTP ' + r.status);
          return data;
        });
      });
  }

  function log(kind, text, item) {
    var li = document.createElement('li');
    li.className = 'list-group-item list-group-item-' + kind;
    li.appendChild(document.createTextNode(text + ' '));
    if (item) {
      var a = document.createElement('a');
      a.href = LIBRARY + encodeURIComponent(item);
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Abrir';
      li.appendChild(a);
    }
    $('waLog').insertBefore(li, $('waLog').firstChild);
  }

  function describe(r) {
    if (!r.days.length) return '«' + r.chat + '»: ' + r.read + ' mensagens lidas, nenhuma cita versículos: nada foi guardado.';
    return '«' + r.chat + '»: ' + r.read + ' mensagens lidas, ' + r.kept + ' citam versículos, guardadas em ' + r.days.length + (r.days.length === 1 ? ' dia.' : ' dias.');
  }

  function send(body) {
    var box = $('capturing');
    box.className = 'alert alert-info';
    box.textContent = 'A guardar…';
    $('waSave').disabled = true;
    api(body).then(function (r) {
      box.className = 'alert alert-success';
      box.textContent = describe(r);
      log('success', describe(r), r.days.length ? r.days[r.days.length - 1].item : null);
    }, function (e) {
      box.className = 'alert alert-warning';
      box.textContent = e.message;
    }).then(function () { $('waSave').disabled = false; });
  }

  $('waChat').value = localStorage.getItem('waChat') || '';
  $('waNames').checked = localStorage.getItem('waNames') === '1';
  $('waChat').addEventListener('change', function () { localStorage.setItem('waChat', this.value); });
  $('waNames').addEventListener('change', function () { localStorage.setItem('waNames', this.checked ? '1' : '0'); });

  $('waFile').addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;
    if (!$('waChat').value) $('waChat').value = file.name.replace(/^Conversa do WhatsApp com\s*/i, '').replace(/^WhatsApp Chat with\s*/i, '').replace(/\.txt$/i, '');
    var reader = new FileReader();
    reader.onload = function () { $('waExport').value = reader.result; };
    reader.readAsText(file);
  });
  $('waSave').addEventListener('click', function () {
    if (!$('waExport').value.trim()) return;
    send({ chat: $('waChat').value, export: $('waExport').value, names: $('waNames').checked });
  });

  // ---- the bookmark: runs on WhatsApp Web, read-only, plain code with no comments
  function reader(app) {
    var d = document;
    if (location.hostname !== 'web.whatsapp.com') { alert('Abra o WhatsApp Web (web.whatsapp.com) numa conversa.'); return; }
    var main = d.querySelector('#main');
    if (!main) { alert('Abra primeiro uma conversa.'); return; }
    var head = main.querySelector('header span[title]') || main.querySelector('header span[dir="auto"]');
    var chat = head ? (head.getAttribute('title') || head.textContent) : '';
    var answer = prompt('Quantas vezes descer a conversa para carregar mensagens antigas? (0 = só as do ecrã; cada vez traz umas dezenas)', '0');
    if (answer === null) return;
    var rounds = Math.max(0, Math.min(parseInt(answer, 10) || 0, 500));
    var w = window.open('about:blank', 'whatsapp-captura', 'width=520,height=460');
    if (!w) { alert('O navegador bloqueou a janela da app. Permita pop-ups de web.whatsapp.com e carregue outra vez.'); return; }
    var box = d.createElement('div');
    box.style.cssText = 'position:fixed;z-index:99999;top:70px;right:20px;background:#ffc107;color:#000;padding:10px 14px;border-radius:8px;font:14px sans-serif;max-width:320px';
    d.body.appendChild(box);
    function say(t) { box.textContent = '📝 ' + t; }
    function nodes() { return main.querySelectorAll('[data-pre-plain-text]'); }
    function scroller() {
      var e = nodes()[0];
      while (e && e !== main) {
        if (e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
        e = e.parentElement;
      }
      return null;
    }
    var last = -1, still = 0, n = 0;
    function load() {
      var count = nodes().length;
      still = count === last ? still + 1 : 0;
      last = count;
      var s = scroller();
      if (n >= rounds || still >= 3 || !s) { send(); return; }
      say('A carregar mensagens antigas… ' + count + ' (' + (n + 1) + ' de ' + rounds + ')');
      s.scrollTop = 0;
      n++;
      setTimeout(load, 1500);
    }
    function send() {
      var out = [], all = nodes();
      for (var i = 0; i < all.length; i++) {
        var spans = all[i].querySelectorAll('span.selectable-text');
        var text = spans.length ? spans[spans.length - 1].innerText : all[i].innerText;
        if (text && /\\d/.test(text)) out.push({ pre: all[i].getAttribute('data-pre-plain-text'), text: text });
      }
      say('Enviadas ' + out.length + ' mensagens (de ' + all.length + ') para a app');
      setTimeout(function () { box.remove(); }, 4000);
      w.location.href = app + '/whatsapp.html#' + encodeURIComponent(JSON.stringify({ chat: chat, messages: out.slice(-20000) }));
    }
    load();
  }
  $('bookmarklet').href = 'javascript:' + encodeURIComponent('(' + reader.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(location.origin) + ')');
  $('bookmarklet').addEventListener('click', function (e) { e.preventDefault(); alert('Arraste este botão para a barra de favoritos; não se clica aqui.'); });

  function fromAddress() {
    if (location.hash.length < 2) return;
    var data = null;
    try { data = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) { data = null; }
    history.replaceState(null, '', location.pathname);
    if (data && Array.isArray(data.messages)) {
      if (data.chat) $('waChat').value = data.chat;
      send({ chat: $('waChat').value || data.chat, messages: data.messages, names: $('waNames').checked });
    }
  }
  fromAddress();
  window.addEventListener('hashchange', fromAddress);
}());
