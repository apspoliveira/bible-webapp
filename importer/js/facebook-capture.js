// facebook.html: saves Facebook posts read in the person's browser (scripts/facebook_capture.py).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var LIBRARY = 'http://localhost:8791/study-library.html?collection=social&studyBook=';

  function api(body) {
    return fetch('/facebook-save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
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
    $('fbLog').insertBefore(li, $('fbLog').firstChild);
  }

  function describe(r) {
    if (r.already) return '«' + r.title + '» já estava guardada.';
    return '«' + r.title + '» (' + r.account + '): ' + r.cues + ' linhas guardadas.';
  }

  $('fbSave').addEventListener('click', function () {
    var url = $('fbUrl').value.trim();
    if (!url) return;
    $('fbSave').disabled = true;
    api({ url: url, text: $('fbText').value }).then(function (r) { log('success', describe(r), r.item); }, function (e) {
      log(e.noVerses ? 'secondary' : 'danger', url + ': ' + e.message);
    }).then(function () { $('fbSave').disabled = false; });
  });

  function saveMany(posts, account) {
    var box = $('capturing'), counts = { saved: 0, noVerses: 0, failed: 0 }, i = 0;
    box.classList.remove('d-none');
    (function next() {
      box.className = 'alert alert-info';
      box.textContent = 'A guardar ' + Math.min(i + 1, posts.length) + ' de ' + posts.length + ' (guardadas ' + counts.saved +
        ', sem versículos ' + counts.noVerses + ', com erro ' + counts.failed + ')…';
      if (i >= posts.length) {
        box.className = 'alert alert-success';
        box.textContent = (account ? account + ': ' : '') + 'concluído: ' + counts.saved + ' guardadas, ' + counts.noVerses + ' sem versículos, ' + counts.failed + ' com erro.';
        return;
      }
      var post = posts[i++];
      api(post).then(function (r) {
        counts.saved++;
        log('success', describe(r), r.item);
      }, function (e) {
        if (e.noVerses) counts.noVerses++;
        else { counts.failed++; log('warning', post.url + ': ' + e.message); }
      }).then(next);
    })();
  }

  // ---- the bookmarks run on the Facebook page, so plain code with no comments
  function postReader(app) {
    var d = document;
    if (!/(^|\.)facebook\.com$/.test(location.hostname)) { alert('Abra primeiro uma publicação no Facebook.'); return; }
    var buttons = d.querySelectorAll('div[role="button"]');
    for (var i = 0; i < buttons.length; i++) { if (/^(Ver mais|See more)$/i.test(buttons[i].innerText.trim())) buttons[i].click(); }
    setTimeout(function () {
      var node = d.querySelector('[data-ad-rendering-role="story_message"],[data-ad-preview="message"]') || d.querySelector('div[role="article"]');
      var meta = d.querySelector('meta[property="og:description"]');
      var text = node ? node.innerText : meta ? meta.getAttribute('content') || '' : '';
      var t = d.querySelector('abbr[data-utime],time[datetime]');
      var date = t ? (t.getAttribute('datetime') || '') : '';
      var heading = d.querySelector('h1 a,h2 a,h3 a,h2,h1');
      var data = JSON.stringify({ url: location.origin + location.pathname + location.search, text: text,
        author: heading ? heading.innerText.slice(0, 40) : '', date: date });
      var w = window.open(app + '/facebook.html#' + encodeURIComponent(data), 'facebook-captura', 'width=520,height=420');
      if (!w) alert('O navegador bloqueou a janela da app. Permita pop-ups de facebook.com e carregue outra vez.');
    }, 800);
  }
  function pageReader(app) {
    var d = document;
    if (!/(^|\.)facebook\.com$/.test(location.hostname)) { alert('Abra primeiro a página ou o grupo no Facebook.'); return; }
    var answer = prompt('Quantas publicações, no máximo? (as mais recentes primeiro; para testar use 10)', '10');
    if (answer === null) return;
    var max = Math.min(Math.max(parseInt(answer, 10) || 10, 1), 500);
    var w = window.open('about:blank', 'facebook-captura', 'width=520,height=420');
    if (!w) { alert('O navegador bloqueou a janela da app. Permita pop-ups de facebook.com e carregue outra vez.'); return; }
    var account = (d.title || '').replace(/\s*[|\-–]\s*Facebook.*$/i, '').replace(/^\(\d+\)\s*/, '').slice(0, 40);
    w.location.href = app + '/facebook.html#' + encodeURIComponent(JSON.stringify({ waiting: account }));
    var box = d.createElement('div');
    box.style.cssText = 'position:fixed;z-index:99999;top:70px;right:20px;background:#ffc107;color:#000;padding:10px 14px;border-radius:8px;font:14px sans-serif;max-width:320px';
    d.body.appendChild(box);
    function say(t) { box.textContent = '📝 ' + t; }
    var posts = {}, order = [], idle = 0, rounds = 0;
    function permalink(article) {
      var links = article.querySelectorAll('a[href]');
      for (var i = 0; i < links.length; i++) {
        var h = links[i].getAttribute('href') || '';
        if (/\/(posts|videos|reel|permalink)\/|story_fbid|pfbid/.test(h)) {
          var u = new URL(h, location.origin);
          var keep = /story_fbid|fbid/.test(u.search) ? u.search.replace(/&?__[^&]*/g, '') : '';
          return u.origin + u.pathname + keep;
        }
      }
      return '';
    }
    function collect() {
      var found = 0, articles = d.querySelectorAll('div[role="article"]');
      for (var i = 0; i < articles.length; i++) {
        var a = articles[i];
        if (a.parentElement && a.parentElement.closest('div[role="article"]')) continue;
        var url = permalink(a);
        if (!url || posts[url]) continue;
        var more = a.querySelectorAll('div[role="button"]');
        for (var j = 0; j < more.length; j++) { if (/^(Ver mais|See more)$/i.test(more[j].innerText.trim())) more[j].click(); }
        posts[url] = { url: url, text: '', author: account, date: '', node: a };
        order.push(url);
        found++;
      }
      return found;
    }
    function grow() {
      try { idle = collect() ? 0 : idle + 1; } catch (e) { say('Erro: ' + e.message); return; }
      rounds++;
      say('A descer pela página… ' + order.length + ' publicações');
      if (idle >= 6 || rounds > 300 || order.length >= max) { setTimeout(finish, 1500); return; }
      window.scrollTo(0, d.body.scrollHeight);
      setTimeout(grow, 2000 + Math.random() * 1500);
    }
    function finish() {
      var list = [];
      for (var i = 0; i < order.length && i < max; i++) {
        var p = posts[order[i]];
        var node = p.node.querySelector('[data-ad-rendering-role="story_message"],[data-ad-preview="message"]');
        var t = p.node.querySelector('abbr[data-utime],time[datetime]');
        list.push({ url: p.url, text: node ? node.innerText : '', author: account, date: t ? (t.getAttribute('datetime') || '') : '' });
      }
      say('Enviadas ' + list.length + ' publicações para a app');
      setTimeout(function () { box.remove(); }, 4000);
      w.location.href = app + '/facebook.html#' + encodeURIComponent(JSON.stringify({ posts: list, account: account }));
    }
    grow();
  }
  function bookmark(id, fn) {
    $(id).href = 'javascript:' + encodeURIComponent('(' + fn.toString().replace(/\s*\n\s*/g, ' ') + ')(' + JSON.stringify(location.origin) + ')');
    $(id).addEventListener('click', function (e) { e.preventDefault(); alert('Arraste este botão para a barra de favoritos; não se clica aqui.'); });
  }
  bookmark('bookmarklet', postReader);
  bookmark('pageBookmarklet', pageReader);

  function fromAddress() {
    if (location.hash.length <= 1) return;
    var captured = null;
    try { captured = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) { captured = null; }
    history.replaceState(null, '', location.pathname);
    var box = $('capturing');
    if (captured && captured.waiting !== undefined) {
      box.classList.remove('d-none');
      box.className = 'alert alert-info';
      box.textContent = 'A ler ' + (captured.waiting || 'a página') + ' no Facebook… deixe esta janela aberta; quando o favorito acabar, as publicações aparecem aqui.';
    } else if (captured && Array.isArray(captured.posts)) {
      saveMany(captured.posts, captured.account);
    } else if (captured && captured.url) {
      $('fbUrl').value = captured.url;
      $('fbText').value = captured.text || '';
      box.classList.remove('d-none');
      box.className = 'alert alert-info';
      box.textContent = 'A guardar o texto…';
      api(captured).then(function (r) {
        box.className = 'alert alert-success';
        box.textContent = describe(r);
        log('success', describe(r), r.item);
      }, function (e) {
        box.className = 'alert alert-' + (e.noVerses ? 'secondary' : 'warning');
        box.textContent = e.message + (e.noVerses ? '' : ' Pode colar o texto abaixo.');
      });
    }
  }
  fromAddress();
  window.addEventListener('hashchange', fromAddress);
}());
