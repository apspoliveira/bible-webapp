(function () {
  'use strict';

  var scriptUrl = document.currentScript.src;
  var indexUrl = new URL('../../data/grisda-articles.json', scriptUrl);
  var pageSize = 20;

  function node(tag, text) {
    var element = document.createElement(tag);
    if (text) element.textContent = text;
    return element;
  }

  function normalize(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  class GrisdaArticles extends HTMLElement {
    connectedCallback() {
      if (this.hasChildNodes()) return;
      var details = node('details');
      var summary = node('summary', 'Pesquisar títulos dos artigos do GRI');
      var label = node('label', 'Pesquisar título ou autor');
      var input = node('input');
      input.type = 'search';
      input.placeholder = 'Pesquisar artigos…';
      input.disabled = true;
      input.style.display = 'block';
      label.appendChild(input);
      var status = node('p', 'A carregar o índice de artigos…');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      var list = node('ul');
      var previous = node('button', 'Página anterior');
      var next = node('button', 'Página seguinte');
      previous.type = next.type = 'button';
      var position = node('span');
      position.style.margin = '0 0.75em';
      details.append(summary, label, status, list, previous, position, next);
      this.appendChild(details);
      previous.disabled = next.disabled = true;
      var articles = [];
      var page = 0;
      function render() {
        var query = normalize(input.value.trim());
        var matches = articles.filter(function (article) { return normalize(article.title).includes(query); });
        var pages = Math.max(1, Math.ceil(matches.length / pageSize));
        page = Math.min(page, pages - 1);
        list.replaceChildren();
        matches.slice(page * pageSize, (page + 1) * pageSize).forEach(function (article) {
          var li = node('li');
          var link = node('a', article.title);
          link.href = article.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          li.appendChild(link);
          list.appendChild(li);
        });
        status.textContent = matches.length + ' de ' + articles.length + ' títulos no índice. Os textos abrem no site original e requerem internet.';
        position.textContent = 'Página ' + (page + 1) + ' de ' + pages;
        previous.disabled = page === 0;
        next.disabled = page + 1 >= pages;
      }
      input.addEventListener('input', function () { page = 0; render(); });
      previous.addEventListener('click', function () { page--; render(); });
      next.addEventListener('click', function () { page++; render(); });
      fetch(indexUrl, { cache: 'no-store' }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then(function (data) {
        if (!data || data.version !== 1 || !Array.isArray(data.articles) || !data.articles.length) {
          throw new Error('índice inválido');
        }
        articles = data.articles.map(function (article) {
          if (!article || typeof article.title !== 'string' || !article.title.trim() || typeof article.url !== 'string') {
            throw new Error('entrada inválida');
          }
          var url = new URL(article.url);
          if (url.protocol !== 'https:' || url.host !== 'www.grisda.org' || url.username || url.password) {
            throw new Error('endereço inválido');
          }
          return article;
        });
        input.disabled = false;
        render();
      }).catch(function (error) {
        status.textContent = 'Não foi possível carregar o índice de artigos GRI: ' + error.message + '. Utilize a ligação para o catálogo original.';
        status.setAttribute('role', 'alert');
      });
    }
  }

  if (!customElements.get('grisda-articles')) customElements.define('grisda-articles', GrisdaArticles);
})();
