// Warns when the importer server is older than its code, instead of failing with «Erro HTTP 404» on a new route.
// Loaded by every importer page. Two signals: /app-health says the code changed after the server started, and a POST that
// answers 404 means the server does not know that route yet.
(function () {
  'use strict';
  var shown = false;
  function banner(text) {
    if (shown) return;
    shown = true;
    var bar = document.createElement('div');
    bar.setAttribute('role', 'alert');
    bar.className = 'alert alert-warning m-0 rounded-0 small d-flex flex-wrap gap-2 align-items-center justify-content-center';
    bar.style.cssText = 'position:sticky;top:0;z-index:1080';
    var span = document.createElement('span');
    span.textContent = text;
    var code = document.createElement('code');
    code.textContent = 'PYTHONPATH=scripts .venv/bin/python importer/serve.py';
    bar.appendChild(span);
    bar.appendChild(code);
    document.body.insertBefore(bar, document.body.firstChild);
  }
  var nativeFetch = window.fetch;
  window.fetch = function (input, init) {
    return nativeFetch.apply(this, arguments).then(function (response) {
      var post = init && String(init.method || '').toUpperCase() === 'POST';
      if (post && response.status === 404) banner('O servidor do importador está desatualizado e não conhece esta operação. Pare-o e arranque-o de novo:');
      return response;
    });
  };
  function check() {
    nativeFetch('/app-health', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (h) {
      if (h && h.sourceChangedAt && h.startedAt && h.sourceChangedAt > h.startedAt + 1) {
        banner('O código do importador mudou depois de o servidor arrancar. Reinicie-o (sem importação em curso) para usar o novo:');
      }
    }).catch(function () {});
  }
  check();
  setInterval(check, 30000);
}());
