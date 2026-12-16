// Tells the importer that this page is open (and when it closes), so that it stops the jobs nobody is watching.
(function () {
  'use strict';
  var KIND = { facebook: 'facebook', instagram: 'instagram', transcricoes: 'youtube', canais: 'youtube', sites: 'articles' };
  var name = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
  var id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  function body(closing) { return JSON.stringify({ page: id, kind: KIND[name] || 'other', closing: !!closing }); }
  function ping() { fetch('/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body() }).catch(function () {}); }
  ping();
  setInterval(ping, 5000);
  window.addEventListener('pageshow', ping);
  window.addEventListener('pagehide', function () { navigator.sendBeacon('/presence', new Blob([body(true)], { type: 'application/json' })); });
}());
