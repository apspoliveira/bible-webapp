// instagram.html / facebook.html: the list of accounts / pages (data/instagram/accounts.txt, data/facebook/pages.txt)
// with a tick box for each, to run several of them at the same time.
window.SocialList = (function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var platform = '', entries = [], checked = Object.create(null);

  function api(body) {
    return fetch('/social-list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Erro HTTP ' + r.status);
        return data;
      }); });
  }

  function visible() {
    var text = $('slSearch').value.trim().toLowerCase();
    return entries.filter(function (e) { return !text || (e.name + ' ' + e.key).toLowerCase().indexOf(text) >= 0; });
  }

  function summary() {
    var picked = entries.filter(function (e) { return checked[e.key]; }).length;
    var total = entries.reduce(function (sum, e) { return sum + e.saved; }, 0);
    $('slSummary').textContent = entries.length + (entries.length === 1 ? ' entrada' : ' entradas') + ' · ' + total.toLocaleString('pt-PT') +
      ' itens guardados · ' + picked + (picked === 1 ? ' selecionada' : ' selecionadas');
  }

  function render() {
    var box = $('slRows'), shown = visible();
    box.textContent = '';
    if (!shown.length) {
      var empty = document.createElement('p');
      empty.className = 'text-secondary small p-2 mb-0';
      empty.textContent = entries.length ? 'Nenhuma entrada corresponde à pesquisa.' : 'A lista está vazia: acrescente entradas abaixo.';
      box.appendChild(empty);
    }
    shown.forEach(function (e) {
      var label = document.createElement('label');
      label.className = 'd-flex align-items-center gap-2 px-2 py-1 border-bottom small';
      var input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'form-check-input mt-0';
      input.checked = !!checked[e.key];
      input.addEventListener('change', function () { if (input.checked) checked[e.key] = true; else delete checked[e.key]; summary(); });
      var name = document.createElement('span');
      name.className = 'flex-grow-1 text-truncate';
      name.textContent = e.name;
      var count = document.createElement('span');
      count.className = 'text-secondary';
      count.textContent = e.saved ? e.saved.toLocaleString('pt-PT') + ' guardados' : 'por importar';
      var link = document.createElement('a');
      link.href = e.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'abrir';
      link.addEventListener('click', function (ev) { ev.stopPropagation(); });
      label.appendChild(input);
      label.appendChild(name);
      label.appendChild(count);
      label.appendChild(link);
      box.appendChild(label);
    });
    summary();
  }

  function refresh(add) {
    return api({ platform: platform, add: add || [] }).then(function (data) {
      entries = data.entries || [];
      render();
      return data;
    });
  }

  function init(which) {
    platform = which;
    $('slSearch').addEventListener('input', render);
    $('slAll').addEventListener('click', function () { visible().forEach(function (e) { checked[e.key] = true; }); render(); });
    $('slNone').addEventListener('click', function () { checked = Object.create(null); render(); });
    $('slAdd').addEventListener('click', function () {
      var lines = $('accList').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      refresh(lines).then(function (data) {
        $('accList').value = '';
        $('slSummary').textContent = data.added + (data.added === 1 ? ' entrada acrescentada à lista.' : ' entradas acrescentadas à lista.');
      }, function (e) { $('slSummary').textContent = e.message; });
    });
    return refresh().catch(function (e) { $('slSummary').textContent = 'Não foi possível ler a lista: ' + e.message; });
  }

  // what to run: the ticked entries plus whatever was typed (which is also added to the list)
  function collect() {
    var typed = $('accList').value.split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean);
    var urls = entries.filter(function (e) { return checked[e.key]; }).map(function (e) { return e.url; });
    var done = typed.length ? refresh(typed).then(function () { $('accList').value = ''; }) : Promise.resolve();
    return done.then(function () { return urls.concat(typed); });
  }

  return { init: init, collect: collect, refresh: function () { return refresh(); } };
}());
