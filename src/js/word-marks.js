(function () {
  'use strict';

  var COLORS = [
    { id: 'yellow', name: 'Amarelo', bg: '#fff1a8', ink: '#947000' },
    { id: 'green', name: 'Verde', bg: '#c9f2d0', ink: '#23733a' },
    { id: 'blue', name: 'Azul', bg: '#cce8ff', ink: '#1769aa' },
    { id: 'pink', name: 'Rosa', bg: '#ffd7e5', ink: '#ac315d' },
    { id: 'orange', name: 'Laranja', bg: '#ffe0c2', ink: '#b45512' },
    { id: 'purple', name: 'Roxo', bg: '#e7d8ff', ink: '#6841a5' },
    { id: 'red', name: 'Vermelho', bg: '#ffd4cf', ink: '#b02a37' },
    { id: 'teal', name: 'Turquesa', bg: '#c9f0eb', ink: '#11766c' }
  ];
  var STYLES = ['highlight', 'underline', 'circle', 'bold', 'italic', 'wavy'];
  var BIBLE_KEY = 'bibleWordMarksACF.v1';
  var COMMENT_KEY = 'bibleCommentaryWordMarks.v1';
  var PREFS_KEY = 'bibleMarkUiPrefs.v1';

  function readObject(key) {
    var raw = localStorage.getItem(key);
    if (!raw) return {};
    var value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('O conteúdo guardado não tem o formato esperado.');
    }
    return value;
  }

  function normalize(value) {
    if (typeof value === 'string') {
      var legacy = [];
      if (value.indexOf('u') !== -1) legacy.push('underline');
      if (value.indexOf('c') !== -1) legacy.push('circle');
      return legacy.length ? { color: 'red', styles: legacy } : null;
    }
    if (!value || !Array.isArray(value.styles)) return null;
    var styles = value.styles.filter(function (style, index, list) {
      return STYLES.indexOf(style) !== -1 && list.indexOf(style) === index;
    });
    if (!styles.length) return null;
    return {
      color: COLORS.some(function (color) { return color.id === value.color; }) ? value.color : 'yellow',
      styles: styles
    };
  }

  function hash(text) {
    var result = 2166136261;
    for (var i = 0; i < text.length; i++) result = Math.imul(result ^ text.charCodeAt(i), 16777619);
    return (result >>> 0).toString(36);
  }

  function create(options) {
    var root = options.root;
    var toolbar = options.toolbar;
    var stores = {};
    var elements = Object.create(null);
    var selected = [];
    var undo = [];
    var color = 'yellow';
    var styles = ['highlight'];
    var erase = false;
    var helpText = 'Clique numa palavra ou selecione uma frase para a marcar.';
    var report = options.showStatus;

    toolbar.className = 'reference-mark-tools mb-3';
    toolbar.innerHTML =
      '<div class="mb-2"><span class="form-label d-block mb-1">Cor da marcação</span>' +
      '<div class="color-palette" role="group" aria-label="Cor da marcação"></div></div>' +
      '<div class="d-flex flex-wrap gap-2 align-items-center"><div class="d-flex flex-wrap gap-2 mark-styles" role="group" aria-label="Estilos de marcação">' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="highlight">Realçar</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="underline">Sublinhar</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="circle">Circundar</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="bold">Negrito</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="italic">Itálico</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-style" data-style="wavy">Linha ondulada</button></div>' +
      '<button type="button" class="btn btn-outline-danger btn-sm mark-erase" aria-pressed="false">Apagar</button>' +
      '<button type="button" class="btn btn-primary btn-sm mark-apply" disabled>Marcar frase selecionada</button>' +
      '<button type="button" class="btn btn-outline-secondary btn-sm mark-undo" disabled>Desfazer</button></div>' +
      '<p class="small text-secondary mt-2 mb-0 mark-help"></p>';
    var palette = toolbar.querySelector('.color-palette');
    var apply = toolbar.querySelector('.mark-apply');
    var undoButton = toolbar.querySelector('.mark-undo');
    var eraseButton = toolbar.querySelector('.mark-erase');
    var help = toolbar.querySelector('.mark-help');
    help.textContent = helpText + ' As marcas ACF são partilhadas com «Marcar palavras» e «Referências cruzadas».';

    function loadStore(key) {
      try {
        stores[key] = readObject(key);
        return true;
      } catch (error) {
        report('Não foi possível ler as marcações guardadas: ' + error.message, 'danger');
        return false;
      }
    }

    function savePrefs() {
      try {
        var prefs = readObject(PREFS_KEY);
        prefs.color = color;
        prefs.styles = styles.slice();
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch (error) {
        report('Não foi possível guardar as preferências de marcação: ' + error.message, 'warning');
      }
    }

    function updateControls() {
      palette.querySelectorAll('button').forEach(function (button) {
        var active = button.dataset.color === color;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      toolbar.querySelectorAll('.mark-style').forEach(function (button) {
        var active = styles.indexOf(button.dataset.style) !== -1;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      eraseButton.classList.toggle('active', erase);
      eraseButton.setAttribute('aria-pressed', String(erase));
      eraseButton.textContent = erase ? 'Apagar (ativo)' : 'Apagar';
      undoButton.disabled = !undo.length;
    }

    try {
      var prefs = readObject(PREFS_KEY);
      if (COLORS.some(function (item) { return item.id === prefs.color; })) color = prefs.color;
      if (Array.isArray(prefs.styles)) {
        var savedStyles = prefs.styles.filter(function (style, index, list) {
          return STYLES.indexOf(style) !== -1 && list.indexOf(style) === index;
        });
        if (savedStyles.length) styles = savedStyles;
      }
    } catch (error) {
      report('Não foi possível ler as preferências de marcação: ' + error.message, 'warning');
    }
    loadStore(BIBLE_KEY);
    loadStore(COMMENT_KEY);

    COLORS.forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'color-swatch';
      button.dataset.color = item.id;
      button.style.setProperty('--swatch-color', item.bg);
      button.title = item.name;
      button.setAttribute('aria-label', item.name);
      button.innerHTML = '<span aria-hidden="true">' + item.name.charAt(0) + '</span>';
      button.addEventListener('click', function () {
        color = item.id;
        erase = false;
        updateControls();
        savePrefs();
      });
      palette.appendChild(button);
    });
    toolbar.querySelectorAll('.mark-style').forEach(function (button) {
      button.addEventListener('mousedown', function (event) { event.preventDefault(); });
      button.addEventListener('click', function () {
        var style = button.dataset.style;
        if (styles.indexOf(style) < 0) styles.push(style);
        else if (styles.length > 1) styles = styles.filter(function (item) { return item !== style; });
        else {
          report('Mantenha pelo menos um estilo selecionado.', 'warning');
          return;
        }
        erase = false;
        updateControls();
        savePrefs();
      });
    });

    function idFor(store, key) { return store + '|' + key; }

    function refresh(id) {
      var words = elements[id] || [];
      words.forEach(function (word) {
        var mark = normalize((stores[word.dataset.markStore] || {})[word.dataset.markKey]);
        word.className = 'word';
        word.style.removeProperty('--mark-bg');
        word.style.removeProperty('--mark-color');
        if (!mark) return;
        mark.styles.forEach(function (style) { word.classList.add('mark-' + style); });
        var chosen = COLORS.find(function (item) { return item.id === mark.color; });
        word.style.setProperty('--mark-bg', chosen.bg);
        word.style.setProperty('--mark-color', chosen.ink);
      });
    }

    function appendTokens(node, text, store, keyPrefix, start) {
      var index = start || 0;
      (text.match(/\S+|\s+/g) || []).forEach(function (token) {
        if (/^\s+$/.test(token)) {
          node.appendChild(document.createTextNode(token));
          return;
        }
        var word = document.createElement('span');
        word.className = 'word';
        word.textContent = token;
        word.tabIndex = 0;
        word.setAttribute('role', 'button');
        word.setAttribute('aria-label', 'Marcar palavra: ' + token);
        word.dataset.markStore = store;
        word.dataset.markKey = keyPrefix + '.' + index++;
        var id = idFor(store, word.dataset.markKey);
        if (!elements[id]) elements[id] = [];
        elements[id].push(word);
        refresh(id);
        node.appendChild(word);
      });
      return index;
    }

    function verse(container, bookIdx, chapter, verseNumber) {
      var text = window.BIBLE_PT[bookIdx].chapters[chapter - 1][verseNumber - 1];
      appendTokens(container, text, BIBLE_KEY, [bookIdx, chapter - 1, verseNumber - 1].join('.'), 0);
    }

    function commentary(container, key) {
      var prefix = key + '.' + hash(container.innerHTML);
      var walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) {
        if (!walker.currentNode.parentElement.closest('a')) nodes.push(walker.currentNode);
      }
      var index = 0;
      nodes.forEach(function (node) {
        var fragment = document.createDocumentFragment();
        index = appendTokens(fragment, node.nodeValue, COMMENT_KEY, prefix, index);
        node.replaceWith(fragment);
      });
    }

    function capture() {
      var selection = window.getSelection();
      selected = [];
      if (selection && !selection.isCollapsed && selection.rangeCount &&
          root.contains(selection.anchorNode) && root.contains(selection.focusNode)) {
        var range = selection.getRangeAt(0), seen = Object.create(null);
        root.querySelectorAll('.word[data-mark-key]').forEach(function (word) {
          var id = idFor(word.dataset.markStore, word.dataset.markKey);
          if (range.intersectsNode(word) && !seen[id]) {
            seen[id] = true;
            selected.push(id);
          }
        });
      }
      apply.disabled = !selected.length;
      help.textContent = selected.length ? selected.length + ' palavras selecionadas.' : helpText;
    }

    function persist(keys, toggle) {
      if (!keys.length) return;
      var changed = {}, before = {};
      try {
        keys.forEach(function (id) {
          var separator = id.indexOf('|'), store = id.slice(0, separator), key = id.slice(separator + 1);
          if (!changed[store]) changed[store] = readObject(store);
          var data = changed[store], current = normalize(data[key]);
          before[id] = data[key] === undefined ? null : data[key];
          if (erase) delete data[key];
          else if (toggle && current && current.color === color &&
              styles.every(function (style) { return current.styles.indexOf(style) !== -1; })) {
            current.styles = current.styles.filter(function (style) { return styles.indexOf(style) < 0; });
            if (current.styles.length) data[key] = current;
            else delete data[key];
          } else {
            var next = current ? current.styles.slice() : [];
            styles.forEach(function (style) { if (next.indexOf(style) < 0) next.push(style); });
            data[key] = { color: color, styles: next.sort() };
          }
        });
        Object.keys(changed).forEach(function (store) {
          localStorage.setItem(store, JSON.stringify(changed[store]));
          stores[store] = changed[store];
        });
      } catch (error) {
        Object.keys(changed).forEach(loadStore);
        Object.keys(elements).forEach(refresh);
        report('Não foi possível guardar todas as marcações: ' + error.message, 'danger');
        return;
      }
      undo.push(before);
      if (undo.length > 30) undo.shift();
      keys.forEach(refresh);
      updateControls();
      report(keys.length === 1 ? 'Marcação aplicada.' : 'Marcação aplicada a ' + keys.length + ' palavras.', 'success');

      var bibleKeys = keys.filter(function (id) { return id.indexOf(BIBLE_KEY + '|') === 0; })
        .map(function (id) { return id.slice(BIBLE_KEY.length + 1); });
      if (!bibleKeys.length) return;
      var archiveMarks = Object.assign({}, changed[BIBLE_KEY]);
      window.BibleMarkArchive.archiveCompleted(archiveMarks, bibleKeys).then(function (records) {
        if (!records.length) return;
        var latest = readObject(BIBLE_KEY);
        records.forEach(function (record) {
          Object.keys(record.marks).forEach(function (key) {
            if (JSON.stringify(latest[key]) === JSON.stringify(record.marks[key])) delete latest[key];
            undo.forEach(function (snapshot) { delete snapshot[idFor(BIBLE_KEY, key)]; });
          });
        });
        localStorage.setItem(BIBLE_KEY, JSON.stringify(latest));
        stores[BIBLE_KEY] = latest;
        Object.keys(elements).forEach(refresh);
        updateControls();
        report(records.map(function (record) { return record.bookName + ' ' + record.chapterNumber; }).join(', ') +
          ' arquivado(s); consulte «Marcar palavras».', 'success');
      }).catch(function (error) {
        report('Não foi possível arquivar ou atualizar as marcações: ' + error.message, 'danger');
      });
    }

    function reset() {
      elements = Object.create(null);
      selected = [];
      apply.disabled = true;
      help.textContent = helpText;
      loadStore(BIBLE_KEY);
      loadStore(COMMENT_KEY);
    }

    root.addEventListener('click', function (event) {
      var word = event.target.closest('.word[data-mark-key]');
      if (!word) return;
      var id = idFor(word.dataset.markStore, word.dataset.markKey);
      if (selected.indexOf(id) < 0) persist([id], true);
    });
    root.addEventListener('keydown', function (event) {
      var word = event.target.closest('.word[data-mark-key]');
      if (word && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        persist([idFor(word.dataset.markStore, word.dataset.markKey)], true);
      }
    });
    root.addEventListener('mouseup', capture);
    root.addEventListener('keyup', capture);
    document.addEventListener('selectionchange', function () {
      var selection = window.getSelection();
      if (selection && root.contains(selection.anchorNode)) capture();
    });
    apply.addEventListener('mousedown', function (event) { event.preventDefault(); });
    apply.addEventListener('click', function () { persist(selected.slice(), false); });
    eraseButton.addEventListener('click', function () { erase = !erase; updateControls(); });
    undoButton.addEventListener('click', function () {
      if (!undo.length) return;
      var snapshot = undo[undo.length - 1], changed = {};
      try {
        Object.keys(snapshot).forEach(function (id) {
          var separator = id.indexOf('|'), store = id.slice(0, separator), key = id.slice(separator + 1);
          if (!changed[store]) changed[store] = readObject(store);
          if (snapshot[id] === null) delete changed[store][key];
          else changed[store][key] = snapshot[id];
        });
        Object.keys(changed).forEach(function (store) {
          localStorage.setItem(store, JSON.stringify(changed[store]));
          stores[store] = changed[store];
        });
        undo.pop();
        Object.keys(snapshot).forEach(refresh);
        updateControls();
        report('Última alteração desfeita.', 'info');
      } catch (error) {
        Object.keys(changed).forEach(loadStore);
        Object.keys(elements).forEach(refresh);
        report('Não foi possível desfazer todas as marcações: ' + error.message, 'danger');
      }
    });
    window.addEventListener('storage', function (event) {
      if ((event.key === BIBLE_KEY || event.key === COMMENT_KEY) && loadStore(event.key)) {
        undo = [];
        updateControls();
        Object.keys(elements).forEach(refresh);
      }
    });
    window.BibleMarkArchive.requestPersistentStorage();
    updateControls();
    return { verse: verse, commentary: commentary, reset: reset };
  }

  window.BibleWordMarks = { create: create };
})();
