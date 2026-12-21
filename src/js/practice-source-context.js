window.PracticeSourceContext = (function () {
  'use strict';

  var requests = new WeakMap();
  var stylesLoaded = false;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(text, className) {
    var node = el('button', className || 'ss-context-button', text);
    node.type = 'button';
    return node;
  }

  function ensureStyles() {
    if (stylesLoaded || document.querySelector('link[data-practice-source-context]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/src/css/practice-source-context.css?v=1';
    link.dataset.practiceSourceContext = 'true';
    document.head.appendChild(link);
    stylesLoaded = true;
  }

  function formatReference(key) {
    var match = String(key).match(/^(\d+)\.(\d+)\.(\d+)$/);
    var books = window.BIBLE_PT || [];
    return match && books[Number(match[1])]
      ? books[Number(match[1])].name + ' ' + match[2] + ':' + match[3]
      : String(key);
  }

  function hide(panel) {
    if (!panel) return;
    requests.set(panel, (requests.get(panel) || 0) + 1);
    panel.hidden = true;
    panel.removeAttribute('aria-busy');
    panel.dataset.contextKey = '';
    panel.replaceChildren();
  }

  function update(panel, source, referenceKey, displayReference) {
    if (!panel) return;
    ensureStyles();
    if (!source || !source.collection || !source.id || !referenceKey ||
        (Array.isArray(source.references) && source.references.length && !source.references.includes(referenceKey))) {
      hide(panel);
      return;
    }
    var key = source.collection + ':' + source.id + ':' + referenceKey;
    if (panel.dataset.contextKey === key) return;
    panel.dataset.contextKey = key;
    panel.hidden = false;
    panel.setAttribute('aria-busy', 'true');
    panel.className = 'ss-practice-context';
    panel.replaceChildren(
      el('h3', 'ss-context-title', 'Contexto do documento'),
      el('p', 'ss-context-status', 'A procurar o texto original…')
    );
    var requestId = (requests.get(panel) || 0) + 1;
    requests.set(panel, requestId);
    var url = '/practice-context?collection=' + encodeURIComponent(source.collection) +
      '&id=' + encodeURIComponent(source.id) + '&ref=' + encodeURIComponent(referenceKey);
    fetch(url, { cache: 'no-store' }).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error(data.error || 'Não foi possível carregar o documento.');
        return data;
      });
    }).then(function (data) {
      if (requests.get(panel) !== requestId) return;
      render(panel, source, data, referenceKey, displayReference);
    }).catch(function (error) {
      if (requests.get(panel) !== requestId) return;
      panel.removeAttribute('aria-busy');
      panel.replaceChildren(
        el('h3', 'ss-context-title', 'Contexto do documento'),
        el('p', 'ss-context-error', error.message || 'Não foi possível carregar o documento de origem.')
      );
    });
  }

  function render(panel, source, data, referenceKey, displayReference) {
    panel.removeAttribute('aria-busy');
    var title = data.source && data.source.title || 'Documento de origem';
    var paragraphs = Array.isArray(data.paragraphs) ? data.paragraphs : [];
    var status = el('p', 'ss-context-reference', displayReference || formatReference(referenceKey));
    var sourceName = el('p', 'ss-context-source', title);
    var body = el('div', 'ss-context-paragraphs');
    if (!paragraphs.length) {
      body.appendChild(el('p', 'ss-context-empty', 'Este documento não tem parágrafos indexados que citem este versículo.'));
    } else {
      paragraphs.forEach(function (paragraph) {
        var item = el('article', 'ss-context-paragraph');
        if (paragraph.section) item.appendChild(el('h4', 'ss-context-section', paragraph.section));
        item.appendChild(el('blockquote', 'ss-context-quote', paragraph.text));
        if (Array.isArray(paragraph.references) && paragraph.references.length) {
          var refs = el('p', 'ss-context-references', 'Referências: ');
          refs.appendChild(document.createTextNode(paragraph.references.map(formatReference).join(' · ')));
          item.appendChild(refs);
        }
        body.appendChild(item);
      });
    }

    var actions = el('div', 'ss-context-actions');
    var saveButton = button('Guardar ideia de mensagem');
    saveButton.disabled = !paragraphs.length;
    var saveStatus = el('p', 'ss-context-status');
    saveButton.addEventListener('click', function () {
      try {
        if (!window.MessageIdeasStore) throw new Error('A página de ideias ainda não está disponível.');
        window.MessageIdeasStore.addSource({
          reference: displayReference || formatReference(referenceKey),
          source: {
            collection: source.collection,
            id: source.id,
            title: title,
            line: paragraphs.length ? paragraphs[0].line : 0
          }
        });
        saveButton.disabled = true;
        saveStatus.textContent = 'Guardado. As notas podem ser acrescentadas em Ideias de mensagens.';
      } catch (error) {
        saveStatus.className = 'ss-context-error';
        saveStatus.textContent = error.message || 'Não foi possível guardar a ideia.';
      }
    });
    actions.appendChild(saveButton);
    actions.appendChild(saveStatus);
    var link = el('a', 'ss-context-link', 'Abrir Ideias de mensagens');
    link.href = '/app/teologia/mensagens';
    link.target = '_top';
    actions.appendChild(link);

    panel.replaceChildren(
      el('h3', 'ss-context-title', 'Contexto do documento'),
      status,
      sourceName,
      body,
      actions
    );
  }

  return { update: update, hide: hide };
})();
