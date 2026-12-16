// instagram.html: saves Instagram posts and reels (scripts/instagram_capture.py).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var LIBRARY = 'http://localhost:8791/study-library.html?collection=youtube&studyBook=';

  function api(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) { var e = new Error(data.error || 'Erro HTTP ' + r.status); e.noVerses = !!data.noVerses; throw e; }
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
      a.textContent = 'Abrir na biblioteca';
      li.appendChild(a);
    }
    $('igLog').insertBefore(li, $('igLog').firstChild);
  }

  function describe(r) {
    if (r.already) return '«' + r.title + '» já tinha o áudio transcrito: nada a mudar.';
    return '«' + r.title + '» (' + r.account + '): ' + r.cues + ' linhas' + (r.spoken ? ' (' + r.spoken + ' de fala)' : ' (legenda)') + ' guardadas.';
  }

  function run(path, body, label) {
    return api(path, body).then(function (r) { log('success', describe(r), r.item); return true; }, function (e) {
      log(e.noVerses ? 'secondary' : 'danger', label + ': ' + e.message);
      return false;
    });
  }

  function options() {
    return { language: $('igLanguage').value, cookies: $('igCookies').checked ? 'firefox' : '' };
  }
  $('igCookies').checked = localStorage.getItem('igCookies') === '1';
  $('igCookies').addEventListener('change', function () { localStorage.setItem('igCookies', this.checked ? '1' : '0'); });

  function busy(on) { ['igSave', 'igTranscribe', 'igBatchGo'].forEach(function (id) { $(id).disabled = on; }); }

  $('igSave').addEventListener('click', function () {
    var url = $('igUrl').value.trim();
    if (!url) return;
    busy(true);
    run('/instagram-save', { url: url, caption: $('igCaption').value, language: $('igLanguage').value }, url).then(function () { busy(false); });
  });
  $('igTranscribe').addEventListener('click', function () {
    var url = $('igUrl').value.trim();
    if (!url) return;
    busy(true);
    log('info', 'A transcrever… (pode demorar alguns minutos)');
    var body = options();
    body.url = url;
    run('/instagram-transcribe', body, url).then(function () { busy(false); });
  });

  var stopped = false;
  $('igBatchStop').addEventListener('click', function () { stopped = true; });
  $('igBatchGo').addEventListener('click', function () {
    var urls = $('igBatch').value.split(/\s+/).filter(Boolean);
    if (!urls.length) return;
    stopped = false;
    busy(true);
    $('igBatchStop').classList.remove('d-none');
    var i = 0;
    (function next() {
      if (stopped || i >= urls.length) {
        busy(false);
        $('igBatchStop').classList.add('d-none');
        log('info', stopped ? 'Parado.' : 'Lote concluído (' + urls.length + ').');
        return;
      }
      var body = options();
      body.url = urls[i++];
      log('info', 'A transcrever ' + i + ' de ' + urls.length + '…');
      run('/instagram-transcribe', body, body.url).then(next);
    })();
  });

  // a whole account: one caption after the other (the posts that cite no verse are left out)
  function saveMany(posts) {
    var box = $('capturing'), counts = { saved: 0, noVerses: 0, failed: 0 }, reels = [], i = 0;
    box.classList.remove('d-none');
    busy(true);
    (function next() {
      box.className = 'alert alert-info';
      box.textContent = 'A guardar ' + Math.min(i + 1, posts.length) + ' de ' + posts.length + ' (guardados ' + counts.saved +
        ', sem versículos ' + counts.noVerses + ', com erro ' + counts.failed + ')…';
      if (i >= posts.length) {
        busy(false);
        box.className = 'alert alert-success';
        box.textContent = 'Concluído: ' + counts.saved + ' guardados, ' + counts.noVerses + ' sem versículos, ' + counts.failed + ' com erro.' +
          (reels.length ? ' Os ' + reels.length + ' reels guardados foram juntados ao lote de baixo: carregue em «Transcrever o áudio de todos» para juntar o que dizem.' : '');
        if (reels.length) $('igBatch').value = reels.join('\n');
        return;
      }
      var post = posts[i++];
      api('/instagram-save', post).then(function (r) {
        counts.saved++;
        if (r.kind !== 'p') reels.push(post.url);
        log('success', describe(r), r.item);
      }, function (e) {
        if (e.noVerses) { counts.noVerses++; if (/\/(reel|tv)\//.test(post.url)) reels.push(post.url); }
        else { counts.failed++; log('warning', post.url + ': ' + e.message); }
      }).then(next);
    })();
  }

  // ---- the bookmark: runs on the Instagram page, so plain code with no comments
  function reader(app) {
    var d = document;
    function meta(n) { var e = d.querySelector('meta[property="' + n + '"],meta[name="' + n + '"]'); return e ? e.getAttribute('content') || '' : ''; }
    if (!/instagram\.com$/.test(location.hostname) || !/\/(p|reel|reels|tv)\//.test(location.pathname)) {
      alert('Abra primeiro um post ou reel do Instagram (endereço com /p/ ou /reel/).');
      return;
    }
    var title = meta('og:title'), found = /^(.*?) (?:on|no|en) Instagram/i.exec(title);
    var author = found ? found[1] : '';
    var named = /instagram\.com\/([A-Za-z0-9._]+)\/(?:p|reel|reels|tv)\//.exec(location.href);
    var a = d.querySelector('header a[href^="/"], article header a');
    var handle = named ? named[1] : a ? a.getAttribute('href').replace(/\//g, '') : '';
    var h1 = d.querySelector('h1');
    var caption = (h1 && h1.innerText.length > 20 ? h1.innerText : '') || meta('og:description') || meta('description') || '';
    var t = d.querySelector('time[datetime]');
    var data = JSON.stringify({ url: location.origin + location.pathname, caption: caption, author: handle || author,
      date: t ? t.getAttribute('datetime') : '', language: d.documentElement.lang || '' });
    var w = window.open(app + '/instagram.html#' + encodeURIComponent(data), 'instagram-captura', 'width=520,height=420');
    if (!w) alert('O navegador bloqueou a janela da app. Permita pop-ups de instagram.com e carregue outra vez.');
  }
  // ---- the second bookmark, on a profile: scrolls the grid, reads each post's page with the
  // person's own session (a pause between posts) and sends the lot in one go
  function profileReader(app) {
    var d = document;
    var named = /^\/([A-Za-z0-9._]+)\/?$/.exec(location.pathname);
    if (!/instagram\.com$/.test(location.hostname) || !named || /^(p|reel|reels|explore|accounts|direct|stories)$/.test(named[1])) {
      alert('Abra primeiro o perfil da conta (instagram.com/nome/).');
      return;
    }
    var account = named[1];
    var answer = prompt('Quantos posts, no máximo? (os mais recentes primeiro; 0 = todos; para testar use 10)', '0');
    if (answer === null) return;
    var max = parseInt(answer, 10);
    max = max > 0 ? Math.min(max, 1000) : 1000;
    var w = window.open('about:blank', 'instagram-captura', 'width=520,height=420');
    if (!w) { alert('O navegador bloqueou a janela da app. Permita pop-ups de instagram.com e carregue outra vez.'); return; }
    w.location.href = app + '/instagram.html#' + encodeURIComponent(JSON.stringify({ waiting: account }));
    var box = d.createElement('div');
    box.style.cssText = 'position:fixed;z-index:99999;top:70px;right:20px;background:#ffc107;color:#000;padding:10px 14px;border-radius:8px;font:14px sans-serif;max-width:320px';
    d.body.appendChild(box);
    function say(t) { box.textContent = '📝 ' + t; }
    var seen = {}, order = [], idle = 0, rounds = 0;
    function collect() {
      var found = 0, links = d.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]');
      for (var i = 0; i < links.length; i++) {
        var f = /\/(p|reel)\/([A-Za-z0-9_-]+)/.exec(links[i].getAttribute('href') || '');
        if (f && !seen[f[2]]) { seen[f[2]] = 1; order.push({ kind: f[1], code: f[2] }); found++; }
      }
      return found;
    }
    function unescapeHtml(raw) { var t = d.createElement('textarea'); t.innerHTML = raw; return t.value; }
    function grow() {
      try { idle = collect() ? 0 : idle + 1; } catch (e) { say('Erro: ' + e.message); return; }
      rounds++;
      say('A carregar o perfil… ' + order.length + ' posts');
      if (idle >= 8 || rounds > 400 || order.length >= max) { order = order.slice(0, max); read(0, []); return; }
      window.scrollTo(0, d.body.scrollHeight);
      setTimeout(grow, 1800);
    }
    function read(i, posts) {
      if (!order.length) { say('Não encontrei posts neste perfil (está com a sessão iniciada?)'); return; }
      if (i >= order.length) { finish(posts); return; }
      say('A ler o post ' + (i + 1) + ' de ' + order.length + '…');
      var item = order[i], url = location.origin + '/' + item.kind + '/' + item.code + '/';
      fetch(url, { credentials: 'include' }).then(function (r) { return r.text(); }).then(function (html) {
        var m = /<meta[^>]+property="og:description"[^>]+content="([^"]*)"/.exec(html) || /<meta[^>]+content="([^"]*)"[^>]+property="og:description"/.exec(html);
        var t = /"datePublished":"([^"]+)"/.exec(html) || /datetime="([^"]+)"/.exec(html);
        posts.push({ url: url, caption: m ? unescapeHtml(m[1]) : '', author: account, date: t ? t[1] : '' });
      }, function () {
        posts.push({ url: url, caption: '', author: account, date: '' });
      }).then(function () { setTimeout(function () { read(i + 1, posts); }, 1200 + Math.random() * 1200); });
    }
    function finish(posts) {
      say('Enviadas ' + posts.length + ' publicações para a app');
      setTimeout(function () { box.remove(); }, 4000);
      w.location.href = app + '/instagram.html#' + encodeURIComponent(JSON.stringify({ posts: posts, account: account }));
    }
    grow();
  }
  $('profileBookmarklet').href = 'javascript:' + encodeURIComponent('(' + profileReader.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(location.origin) + ')');
  $('profileBookmarklet').addEventListener('click', function (e) { e.preventDefault(); alert('Arraste este botão para a barra de favoritos; não se clica aqui.'); });

  $('bookmarklet').href = 'javascript:' + encodeURIComponent('(' + reader.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(location.origin) + ')');
  $('bookmarklet').addEventListener('click', function (e) { e.preventDefault(); alert('Arraste este botão para a barra de favoritos; não se clica aqui.'); });

  // opened by the bookmark: the post is in the address
  function fromAddress() {
  if (location.hash.length > 1) {
    var captured = null;
    try { captured = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) { captured = null; }
    history.replaceState(null, '', location.pathname);
    if (captured && captured.waiting) {
      var wait = $('capturing');
      wait.classList.remove('d-none');
      wait.textContent = 'A ler a conta ' + captured.waiting + ' no Instagram… deixe esta janela aberta; quando o favorito acabar, os posts aparecem aqui.';
    } else if (captured && Array.isArray(captured.posts)) {
      saveMany(captured.posts);
    } else if (captured && captured.url) {
      $('igUrl').value = captured.url;
      $('igCaption').value = captured.caption || '';
      var box = $('capturing');
      box.classList.remove('d-none');
      box.textContent = 'A guardar a legenda…';
      api('/instagram-save', captured).then(function (r) {
        box.className = 'alert alert-success';
        box.textContent = describe(r) + ' Se for um reel com fala, use «Transcrever o áudio» abaixo.';
        log('success', describe(r), r.item);
      }, function (e) {
        box.className = 'alert alert-' + (e.noVerses ? 'secondary' : 'warning');
        box.textContent = e.message + (e.noVerses ? '' : ' Pode colar a legenda abaixo ou transcrever o áudio.');
      });
    }
  }
  }
  // whole accounts, run by the server
  var accTimer = null;
  function accRender(st) {
    var ul = $('accStatus');
    ul.textContent = '';
    Object.keys(st.accounts || {}).forEach(function (name) {
      var a = st.accounts[name], li = document.createElement('li');
      li.className = 'list-group-item';
      li.textContent = name + ': guardados ' + a.saved + ', sem versículos ' + a.silent + ', já tinha ' + a.skipped +
        ', com erro ' + a.failed + ' — ' + a.note;
      ul.appendChild(li);
    });
    if (st.message) { var m = document.createElement('li'); m.className = 'list-group-item list-group-item-success'; m.textContent = st.message; ul.appendChild(m); }
    $('accStart').disabled = st.running;
    $('accStop').classList.toggle('d-none', !st.running);
    if (st.running && !accTimer) accTimer = setInterval(accPoll, 2000);
    if (!st.running && accTimer) { clearInterval(accTimer); accTimer = null; window.SocialList.refresh(); }
  }
  function accPoll() { api('/instagram-account-status', {}).then(accRender, function () {}); }
  $('accStart').addEventListener('click', function () {
    window.SocialList.collect().then(function (accounts) {
      return api('/instagram-account-run', { accounts: accounts, limit: parseInt($('accLimit').value, 10) || 0,
        pause: $('accNoPause').checked ? 0 : (parseFloat($('accPause').value) || 4), parallel: parseInt($('accParallel').value, 10) || 1, ocr: $('accOcr').checked });
    }).then(accRender, function (e) { log('danger', e.message); });
  });
  $('accNoPause').addEventListener('change', function () { $('accPause').disabled = this.checked; });
  $('accStop').addEventListener('click', function () { api('/instagram-account-stop', {}).then(accRender); });
  window.SocialList.init('instagram');
  accPoll();

  fromAddress();
  window.addEventListener('hashchange', fromAddress);
}());
