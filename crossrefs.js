(function () {
  'use strict';

  var books = window.BIBLE_PT || [];
  function bookRange(first, last) {
    var indices = [];
    for (var index = first; index <= last; index++) indices.push(index);
    return indices;
  }

  var scopeGroups = [
    { section: 'Antigo Testamento · secções', name: 'Pentateuco / Torá', books: bookRange(0, 4) },
    { section: 'Antigo Testamento · secções', name: 'Livros históricos', books: bookRange(5, 16) },
    { section: 'Antigo Testamento · secções', name: 'Profetas anteriores (Josué, Juízes, Samuel e Reis)', books: [5, 6, 8, 9, 10, 11] },
    { section: 'Antigo Testamento · secções', name: 'Profetas posteriores (Isaías, Jeremias, Ezequiel e os Doze)', books: [22, 23, 25].concat(bookRange(27, 38)) },
    { section: 'Antigo Testamento · secções', name: 'Escritos / Ketuvim', books: [7, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 24, 26] },
    { section: 'Antigo Testamento · secções', name: 'Narrativa do Antigo Testamento', books: bookRange(0, 16) },
    { section: 'Antigo Testamento · secções', name: 'Livros da monarquia (Samuel, Reis e Crónicas)', books: bookRange(8, 13) },
    { section: 'Antigo Testamento · secções', name: 'Reino dividido (1–2 Reis e 1–2 Crónicas)', books: bookRange(10, 13) },
    { section: 'Antigo Testamento · secções', name: 'Regresso do exílio (Esdras, Neemias e Ester)', books: bookRange(14, 16) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Livros poéticos', books: [17, 18, 19, 21, 24] },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Literatura de sabedoria', books: [17, 19, 20] },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Sabedoria e poesia', books: bookRange(17, 21) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Salmos e cânticos', books: [18, 21] },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Profetas maiores (classificação tradicional)', books: bookRange(22, 26) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Profetas menores / Os Doze', books: bookRange(27, 38) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Todos os livros proféticos', books: bookRange(22, 38) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Profetas do período pré-exílico (classificação tradicional)', books: bookRange(27, 35) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Profetas do período pós-exílico', books: bookRange(36, 38) },
    { section: 'Antigo Testamento · poesia e profecia', name: 'Livros associados ao exílio', books: [23, 24, 25, 26] },
    { section: 'Novo Testamento · secções', name: 'Os quatro Evangelhos', books: bookRange(39, 42) },
    { section: 'Novo Testamento · secções', name: 'Evangelhos sinópticos (Mateus, Marcos e Lucas)', books: bookRange(39, 41) },
    { section: 'Novo Testamento · secções', name: 'Evangelho segundo João', books: [42] },
    { section: 'Novo Testamento · secções', name: 'História da Igreja primitiva', books: [43] },
    { section: 'Novo Testamento · secções', name: 'Narrativa do Novo Testamento (Evangelhos e Atos)', books: bookRange(39, 43) },
    { section: 'Novo Testamento · cartas', name: 'Cartas de Paulo', books: bookRange(44, 56) },
    { section: 'Novo Testamento · cartas', name: 'Cartas de Paulo às igrejas', books: bookRange(44, 52) },
    { section: 'Novo Testamento · cartas', name: 'Cartas pessoais de Paulo', books: bookRange(53, 56) },
    { section: 'Novo Testamento · cartas', name: 'Cartas da prisão de Paulo', books: [48, 49, 50, 56] },
    { section: 'Novo Testamento · cartas', name: 'Cartas pastorais', books: [53, 54, 55] },
    { section: 'Novo Testamento · cartas', name: 'Cartas aos Coríntios', books: [45, 46] },
    { section: 'Novo Testamento · cartas', name: 'Cartas aos Tessalonicenses', books: [51, 52] },
    { section: 'Novo Testamento · cartas', name: 'Cartas gerais / universais (incluindo Hebreus)', books: bookRange(57, 64) },
    { section: 'Novo Testamento · cartas', name: 'Epístolas católicas (Tiago, Pedro, João e Judas)', books: bookRange(58, 64) },
    { section: 'Novo Testamento · cartas', name: 'Carta aos Hebreus', books: [57] },
    { section: 'Novo Testamento · cartas', name: 'Cartas de Pedro', books: [59, 60] },
    { section: 'Novo Testamento · cartas', name: 'Cartas de João', books: [61, 62, 63] },
    { section: 'Escritos e temas bíblicos', name: 'Escritos joaninos (Evangelho, cartas e Apocalipse)', books: [42, 61, 62, 63, 65] },
    { section: 'Escritos e temas bíblicos', name: 'Literatura apocalíptica (Daniel e Apocalipse)', books: [26, 65] },
    { section: 'Escritos e temas bíblicos', name: 'Livros proféticos e apocalípticos', books: bookRange(22, 38).concat([65]) },
    { section: 'Escritos e temas bíblicos', name: 'Livros de um só capítulo', books: [34, 56, 62, 63, 64] },
    { section: 'Escritos e temas bíblicos', name: 'Livros com o nome de Moisés', books: bookRange(0, 4) }
  ];

  var els = {
    book: document.getElementById('bookSelect'),
    chapter: document.getElementById('chapterSelect'),
    verse: document.getElementById('verseSelect'),
    endChapter: document.getElementById('endChapterSelect'),
    endVerse: document.getElementById('endVerseSelect'),
    wholeChapter: document.getElementById('wholeChapterCheck'),
    form: document.getElementById('exploreForm'),
    button: document.getElementById('exploreButton'),
    status: document.getElementById('statusMessage'),
    results: document.getElementById('resultsSection'),
    summary: document.getElementById('resultsSummary'),
    list: document.getElementById('referenceList'),
    includeDa: document.getElementById('includeDaCheck'),
    scope: document.getElementById('scopeSelect'),
    scopeOptions: document.getElementById('scopeOptionsList'),
    scopeSearch: document.getElementById('scopeSearch'),
    scopeSummary: document.getElementById('scopeSelectionSummary'),
    scopeSelectVisible: document.getElementById('scopeSelectVisible'),
    scopeClear: document.getElementById('scopeClear'),
    daResults: document.getElementById('daResultsSection'),
    daSummary: document.getElementById('daResultsSummary'),
    daList: document.getElementById('daReferenceList'),
    copy: document.getElementById('copyButton'),
    copyReferences: document.getElementById('copyReferencesButton'),
    download: document.getElementById('downloadButton'),
    saveAllMemo: document.getElementById('saveAllMemoButton'),
    markPalette: document.getElementById('markColorPalette'),
    eraseMarks: document.getElementById('eraseMarksButton'),
    applySelection: document.getElementById('applySelectionButton'),
    selectionHelp: document.getElementById('markSelectionHelp'),
    undoMarks: document.getElementById('undoMarksButton')
  };
  var currentReferences = [];
  var currentDaReferences = [];
  var currentStart = null;
  var colorDensityByVerse = null;
  var markStorageKey = 'bibleWordMarksACF.v1';
  var markPrefsKey = 'bibleMarkUiPrefs.v1';
  var markColors = [
    { id: 'yellow', name: 'Amarelo', bg: '#fff1a8', ink: '#947000' },
    { id: 'green', name: 'Verde', bg: '#c9f2d0', ink: '#23733a' },
    { id: 'blue', name: 'Azul', bg: '#cce8ff', ink: '#1769aa' },
    { id: 'pink', name: 'Rosa', bg: '#ffd7e5', ink: '#ac315d' },
    { id: 'orange', name: 'Laranja', bg: '#ffe0c2', ink: '#b45512' },
    { id: 'purple', name: 'Roxo', bg: '#e7d8ff', ink: '#6841a5' },
    { id: 'red', name: 'Vermelho', bg: '#ffd4cf', ink: '#b02a37' },
    { id: 'teal', name: 'Turquesa', bg: '#c9f0eb', ink: '#11766c' }
  ];
  var markStyles = ['highlight', 'underline', 'circle', 'bold', 'italic', 'wavy'];
  var marks = Object.create(null);
  var wordElements = Object.create(null);
  var activeColor = 'yellow';
  var activeStyles = ['highlight'];
  var eraseMode = false;
  var undoStack = [];
  var selectedWordKeys = [];

  function markKey(bookIdx, chapterIdx, verseIdx, wordIdx) {
    return bookIdx + '.' + chapterIdx + '.' + verseIdx + '.' + wordIdx;
  }

  function cloneMarks(source) {
    var copy = Object.create(null);
    Object.keys(source).forEach(function (key) {
      copy[key] = { color: source[key].color, styles: source[key].styles.slice() };
    });
    return copy;
  }

  function normalizeMark(value) {
    if (typeof value === 'string') {
      var legacy = [];
      if (value.indexOf('u') !== -1) legacy.push('underline');
      if (value.indexOf('c') !== -1) legacy.push('circle');
      return legacy.length ? { color: 'red', styles: legacy } : null;
    }
    if (!value || typeof value !== 'object' || !Array.isArray(value.styles)) return null;
    var styles = value.styles.filter(function (style, index, list) {
      return markStyles.indexOf(style) !== -1 && list.indexOf(style) === index;
    });
    if (!styles.length) return null;
    return {
      color: markColors.some(function (color) { return color.id === value.color; })
        ? value.color : 'yellow',
      styles: styles
    };
  }

  function readMarks() {
    try {
      var saved = window.localStorage.getItem(markStorageKey);
      if (!saved) return;
      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('O conteúdo guardado não tem o formato esperado.');
      }
      Object.keys(parsed).forEach(function (key) {
        var value = normalizeMark(parsed[key]);
        if (/^\d+\.\d+\.\d+\.\d+$/.test(key) && value) marks[key] = value;
      });
    } catch (error) {
      showStatus('Não foi possível ler as marcações guardadas: ' + error.message, 'warning');
    }
  }

  function saveMarks() {
    try {
      window.localStorage.setItem(markStorageKey, JSON.stringify(marks));
      return true;
    } catch (error) {
      showStatus('A marcação foi aplicada nesta página, mas não pôde ser guardada: ' + error.message, 'danger');
      return false;
    }
  }

  function saveMarkPreferences() {
    try {
      var saved = window.localStorage.getItem(markPrefsKey);
      var preferences = saved ? JSON.parse(saved) : {};
      if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
        preferences = {};
      }
      preferences.color = activeColor;
      preferences.styles = activeStyles.slice();
      window.localStorage.setItem(markPrefsKey, JSON.stringify(preferences));
    } catch (error) {
      showStatus('As marcas foram aplicadas, mas as preferências visuais não puderam ser guardadas: ' + error.message, 'warning');
    }
  }

  function readMarkPreferences() {
    try {
      var saved = window.localStorage.getItem(markPrefsKey);
      if (!saved) return;
      var preferences = JSON.parse(saved);
      if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) return;
      if (markColors.some(function (color) { return color.id === preferences.color; })) {
        activeColor = preferences.color;
      }
      if (Array.isArray(preferences.styles)) {
        var styles = preferences.styles.filter(function (style, index, list) {
          return markStyles.indexOf(style) !== -1 && list.indexOf(style) === index;
        });
        if (styles.length) activeStyles = styles;
      }
    } catch (error) {
      showStatus('Não foi possível ler as preferências de marcação: ' + error.message, 'warning');
    }
  }

  function applyMarkClasses(element, value) {
    if (!value) return;
    value.styles.forEach(function (style) {
      element.classList.add('mark-' + style);
    });
    var color = markColors.find(function (item) { return item.id === value.color; }) || markColors[0];
    element.style.setProperty('--mark-bg', color.bg);
    element.style.setProperty('--mark-color', color.ink);
  }

  function wordKeyFromElement(word) {
    return markKey(Number(word.dataset.book), Number(word.dataset.chapter),
      Number(word.dataset.verse), Number(word.dataset.word));
  }

  function refreshWord(key) {
    (wordElements[key] || []).forEach(function (word) {
      word.className = 'word';
      if (word.dataset.colored === 'true') {
        word.classList.add('keyword-color', 'keyword-underline');
      }
      word.style.removeProperty('--mark-bg');
      word.style.removeProperty('--mark-color');
      applyMarkClasses(word, marks[key]);
    });
  }

  function buildReferenceVerse(container, item, verse) {
    var book = books[item.bookIdx];
    var text = book.chapters[item.chapter - 1][verse - 1];
    if (!text) return;
    if (item.verseEnd > item.verseStart) {
      var number = document.createElement('sup');
      number.className = 'reference-verse-number';
      number.textContent = verse + '. ';
      container.appendChild(number);
    }
    var tokens = text.match(/\S+|\s+/g) || [];
    var words = text.match(/\S+/g) || [];
    var keywordStyles = window.BibleHighlight.computeSpans(words);
    var wordIdx = 0;
    tokens.forEach(function (token) {
      if (/^\s+$/.test(token)) {
        container.appendChild(document.createTextNode(token));
        return;
      }
      var keywordStyle = keywordStyles[wordIdx];
      var word = document.createElement('span');
      word.className = 'word';
      word.textContent = token;
      word.tabIndex = 0;
      word.setAttribute('role', 'button');
      word.setAttribute('aria-label', 'Marcar palavra: ' + token);
      word.dataset.book = String(item.bookIdx);
      word.dataset.chapter = String(item.chapter - 1);
      word.dataset.verse = String(verse - 1);
      word.dataset.word = String(wordIdx);
      word.dataset.colored = String(Boolean(keywordStyle));
      if (keywordStyle) {
        word.classList.add('keyword-color', 'keyword-underline');
        word.style.setProperty('--keyword-color', keywordStyle.color);
        word.style.setProperty('--keyword-background', keywordStyle.backgroundColor);
      }
      var key = wordKeyFromElement(word);
      if (!wordElements[key]) wordElements[key] = [];
      wordElements[key].push(word);
      applyMarkClasses(word, marks[key]);
      container.appendChild(word);
      wordIdx++;
    });
  }

  function buildMarkPalette() {
    markColors.forEach(function (color) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'color-swatch';
      button.style.setProperty('--swatch-color', color.bg);
      button.title = color.name;
      button.setAttribute('aria-label', color.name);
      button.setAttribute('aria-pressed', String(color.id === activeColor));
      var label = document.createElement('span');
      label.setAttribute('aria-hidden', 'true');
      label.textContent = color.name.charAt(0);
      button.appendChild(label);
      button.addEventListener('click', function () {
        activeColor = color.id;
        eraseMode = false;
        els.eraseMarks.classList.remove('active');
        els.eraseMarks.setAttribute('aria-pressed', 'false');
        els.markPalette.querySelectorAll('.color-swatch').forEach(function (swatch) {
          var selected = swatch === button;
          swatch.classList.toggle('active', selected);
          swatch.setAttribute('aria-pressed', String(selected));
        });
        saveMarkPreferences();
      });
      els.markPalette.appendChild(button);
      button.classList.toggle('active', color.id === activeColor);
    });
  }

  function applyMarks(keys, toggleSelectedStyles) {
    if (!keys.length) {
      showStatus('Selecione uma palavra ou frase do texto primeiro.', 'warning');
      return;
    }
    undoStack.push(cloneMarks(marks));
    if (undoStack.length > 30) undoStack.shift();
    els.undoMarks.disabled = false;
    keys.forEach(function (key) {
      var current = marks[key];
      if (eraseMode) {
        delete marks[key];
      } else if (toggleSelectedStyles && keys.length === 1 && current &&
          activeStyles.every(function (style) { return current.styles.indexOf(style) !== -1; }) &&
          current.color === activeColor) {
        current.styles = current.styles.filter(function (style) {
          return activeStyles.indexOf(style) === -1;
        });
        if (!current.styles.length) delete marks[key];
      } else {
        var next = current ? { color: activeColor, styles: current.styles.slice() }
          : { color: activeColor, styles: [] };
        activeStyles.forEach(function (style) {
          if (next.styles.indexOf(style) === -1) next.styles.push(style);
        });
        next.styles.sort();
        marks[key] = next;
      }
      refreshWord(key);
    });
    saveMarks();
    window.BibleMarkArchive.archiveCompleted(marks, keys).then(function (archived) {
      if (archived.length) {
        archived.forEach(function (record) {
          Object.keys(record.marks).forEach(function (key) {
            undoStack.forEach(function (snapshot) { delete snapshot[key]; });
            refreshWord(key);
          });
        });
        els.undoMarks.disabled = undoStack.length === 0;
        saveMarks();
        showStatus(archived.map(function (record) {
          return record.bookName + ' ' + record.chapterNumber;
        }).join(', ') + ' arquivado(s); as marcações ativas foram limpas. Consulte o arquivo em «Marcar palavras».',
        'success');
        return;
      }
      showStatus(keys.length === 1 ? 'Marcação aplicada.' : 'Marcação aplicada a ' + keys.length + ' palavras.', 'success');
    }).catch(function (error) {
      showStatus('A marcação foi aplicada, mas não foi possível arquivar o capítulo completo: ' +
        error.message, 'danger');
    });
  }

  function captureMarkSelection() {
    var selection = window.getSelection();
    if (!selection || selection.isCollapsed || !els.list.contains(selection.anchorNode) ||
        !els.list.contains(selection.focusNode)) {
      selectedWordKeys = [];
      els.selectionHelp.textContent = 'Clique numa palavra ou selecione uma frase para a marcar.';
      els.applySelection.disabled = true;
      return;
    }
    var range = selection.getRangeAt(0);
    var seen = Object.create(null);
    selectedWordKeys = Array.from(els.list.querySelectorAll('.word')).filter(function (word) {
      return range.intersectsNode(word);
    }).map(wordKeyFromElement).filter(function (key) {
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    els.applySelection.disabled = selectedWordKeys.length === 0;
    els.selectionHelp.textContent = selectedWordKeys.length
      ? selectedWordKeys.length + ' palavras selecionadas.'
      : 'Selecione uma frase do texto primeiro.';
  }

  function populateBooks() {
    els.book.innerHTML = books.map(function (book, index) {
      return '<option value="' + index + '">' + escapeHtml(book.name) + '</option>';
    }).join('');
    var romans = books.findIndex(function (book) { return book.name.toLowerCase() === 'romanos'; });
    els.book.value = String(romans >= 0 ? romans : 0);
    populateChapters();
  }

  function populateChapters() {
    var book = books[Number(els.book.value)];
    els.chapter.innerHTML = book.chapters.map(function (chapter, index) {
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.chapter.value = String(book.name.toLowerCase() === 'romanos' && book.chapters.length > 1 ? 1 : 0);
    populateVerses();
    populateEndChapters();
  }

  function populateVerses() {
    var chapter = books[Number(els.book.value)].chapters[Number(els.chapter.value)];
    els.verse.innerHTML = chapter.map(function (_, index) {
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    var book = books[Number(els.book.value)];
    if (book.name.toLowerCase() === 'romanos' && Number(els.chapter.value) === 1 && chapter.length >= 7) {
      els.verse.value = '6';
    }
  }

  function populateEndChapters() {
    var book = books[Number(els.book.value)];
    var startChapter = Number(els.chapter.value);
    els.endChapter.innerHTML = book.chapters.slice(startChapter).map(function (_, offset) {
      var index = startChapter + offset;
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.endChapter.value = String(startChapter);
    populateEndVerses();
  }

  function populateEndVerses() {
    var book = books[Number(els.book.value)];
    var startChapter = Number(els.chapter.value);
    var endChapter = Number(els.endChapter.value);
    var firstVerse = endChapter === startChapter ? Number(els.verse.value) : 0;
    var verses = book.chapters[endChapter];
    els.endVerse.innerHTML = verses.slice(firstVerse).map(function (_, offset) {
      return '<option value="' + (firstVerse + offset) + '">' + (firstVerse + offset + 1) + '</option>';
    }).join('');
    if (endChapter > startChapter) {
      els.endVerse.value = String(verses.length - 1);
    } else {
      els.endVerse.value = String(firstVerse);
    }
  }

  function updateRangeControls() {
    var wholeChapter = els.wholeChapter.checked;
    els.verse.disabled = wholeChapter;
    els.endChapter.disabled = wholeChapter;
    els.endVerse.disabled = wholeChapter;
  }

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function appendScopeChoice(parent, labelText, kind, value, indices) {
    var wrapper = document.createElement('div');
    wrapper.className = 'scope-choice form-check';
    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'form-check-input scope-choice-input';
    checkbox.id = 'scope-choice-' + kind + '-' + value;
    checkbox.dataset.kind = kind;
    if (kind === 'group') checkbox.dataset.books = JSON.stringify(indices);
    else checkbox.dataset.bookIndex = value;
    var label = document.createElement('label');
    label.className = 'form-check-label';
    label.htmlFor = checkbox.id;
    label.textContent = labelText;
    wrapper.appendChild(checkbox);
    wrapper.appendChild(label);
    parent.appendChild(wrapper);
  }

  function populateScopeOptions() {
    var sections = Object.create(null);
    var sectionOrder = [];
    scopeGroups.forEach(function (group, index) {
      if (!sections[group.section]) {
        sections[group.section] = [];
        sectionOrder.push(group.section);
      }
      sections[group.section].push({ name: group.name, books: group.books, index: index });
    });

    sectionOrder.forEach(function (sectionName) {
      var section = document.createElement('section');
      section.className = 'scope-group';
      var heading = document.createElement('h3');
      heading.textContent = sectionName;
      section.appendChild(heading);
      sections[sectionName].forEach(function (group) {
        appendScopeChoice(section, group.name, 'group', group.index, group.books);
      });
      els.scopeOptions.appendChild(section);
    });

    var booksSection = document.createElement('section');
    booksSection.className = 'scope-group';
    var booksHeading = document.createElement('h3');
    booksHeading.textContent = 'Livros individuais';
    booksSection.appendChild(booksHeading);
    books.forEach(function (book, index) {
      appendScopeChoice(booksSection, book.name, 'book', index);
    });
    els.scopeOptions.appendChild(booksSection);
  }

  function selectedScopeBooks() {
    var selected = Object.create(null);
    var selectedOptions = els.scopeOptions.querySelectorAll('.scope-choice-input:checked');
    selectedOptions.forEach(function (checkbox) {
      if (checkbox.dataset.kind === 'group') {
        JSON.parse(checkbox.dataset.books).forEach(function (bookIdx) {
          selected[bookIdx] = true;
        });
      } else {
        selected[checkbox.dataset.bookIndex] = true;
      }
    });
    return {
      books: selected,
      count: Object.keys(selected).length,
      optionCount: selectedOptions.length
    };
  }

  function updateScopeSelection() {
    var selection = selectedScopeBooks();
    els.scopeSummary.textContent = selection.optionCount
      ? selection.optionCount + ' opções marcadas · ' + selection.count +
        ' livros distintos incluídos (união dos grupos). O filtro por testamento continua a ser aplicado.'
      : 'Nenhum grupo ou livro marcado. Marque opções para criar uma seleção; o filtro por testamento continua a ser aplicado.';
  }

  function normalizeSearchText(value) {
    return value.toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function filterScopeOptions() {
    var query = normalizeSearchText(els.scopeSearch.value.trim());
    els.scopeOptions.querySelectorAll('.scope-group').forEach(function (section) {
      var headingMatches = normalizeSearchText(section.querySelector('h3').textContent).indexOf(query) !== -1;
      var visibleChoices = 0;
      section.querySelectorAll('.scope-choice').forEach(function (choice) {
        var matches = !query || headingMatches ||
          normalizeSearchText(choice.textContent).indexOf(query) !== -1;
        choice.hidden = !matches;
        if (matches) visibleChoices++;
      });
      section.hidden = !visibleChoices;
    });
  }

  function nodeKey(bookIdx, chapter, verse) {
    return bookIdx + ':' + chapter + ':' + verse;
  }

  function formatReference(bookIdx, chapter, verseStart, verseEnd) {
    var book = books[bookIdx];
    if (!book) return '';
    return book.name + ' ' + chapter + ':' + verseStart +
      (verseEnd > verseStart ? '-' + verseEnd : '');
  }

  function formatSelectionReference(start) {
    var bookName = books[start.bookIdx].name;
    if (start.wholeChapter) return bookName + ' ' + start.chapter + ' (capítulo inteiro)';
    if (start.chapter === start.endChapter) {
      return formatReference(start.bookIdx, start.chapter, start.verse, start.endVerse);
    }
    return bookName + ' ' + start.chapter + ':' + start.verse + '-' +
      start.endChapter + ':' + start.endVerse;
  }

  function getReferenceText(bookIdx, chapter, verseStart, verseEnd) {
    var chapterVerses = books[bookIdx].chapters[chapter - 1];
    var lines = [];
    for (var verse = verseStart; verse <= verseEnd; verse++) {
      var text = chapterVerses[verse - 1];
      if (text) lines.push(verseEnd > verseStart ? verse + '. ' + text : text);
    }
    return lines.join('\n');
  }

  function explore(start, options) {
    var refs = window.TSK_REFS;
    if (!Array.isArray(refs) || !refs.length) {
      throw new Error('Os dados de referências cruzadas não estão disponíveis.');
    }
    if (options.priority === 'colored' || options.sort === 'colored') {
      if (!window.HighlightRankingData || !window.BibleHighlight) {
        throw new Error('O ranking de palavras coloridas não está disponível.');
      }
      if (!colorDensityByVerse) {
        var ranking = window.HighlightRankingData.buildRecords(books, window.BibleHighlight);
        colorDensityByVerse = Object.create(null);
        ranking.records.forEach(function (record) {
          var wordCount = record.text.split(/\s+/).filter(Boolean).length;
          var wordsPerPoint = wordCount ? 1 / wordCount : 0;
          colorDensityByVerse[nodeKey(record.bookIdx, record.chapter, record.verse)] = {
            scorePerWord: record.score * wordsPerPoint,
            coloredWordsPerWord: record.coloredWords * wordsPerPoint,
            divineTermsPerWord: record.divineTerms.length * wordsPerPoint
          };
        });
      }
    }

    function averageColorDensity(bookIdx, chapter, verseStart, verseEnd) {
      if (!colorDensityByVerse) return null;
      var total = { scorePerWord: 0, coloredWordsPerWord: 0, divineTermsPerWord: 0 };
      var verseCount = 0;
      for (var verse = verseStart; verse <= verseEnd; verse++) {
        var density = colorDensityByVerse[nodeKey(bookIdx, chapter, verse)];
        if (!density) throw new Error('Não foi possível calcular a densidade colorida do intervalo.');
        total.scorePerWord += density.scorePerWord;
        total.coloredWordsPerWord += density.coloredWordsPerWord;
        total.divineTermsPerWord += density.divineTermsPerWord;
        verseCount++;
      }
      if (!verseCount) throw new Error('O intervalo não contém versículos para calcular a densidade colorida.');
      return {
        scorePerWord: total.scorePerWord / verseCount,
        coloredWordsPerWord: total.coloredWordsPerWord / verseCount,
        divineTermsPerWord: total.divineTermsPerWord / verseCount
      };
    }

    function compareColorDensity(a, b) {
      return b.scorePerWord - a.scorePerWord ||
        b.coloredWordsPerWord - a.coloredWordsPerWord ||
        b.divineTermsPerWord - a.divineTermsPerWord;
    }

    var outgoingCounts = Object.create(null);
    function countOutgoing(bookIdx, chapter, verse) {
      var key = nodeKey(bookIdx, chapter, verse);
      if (outgoingCounts[key] !== undefined) return outgoingCounts[key];
      var bookRefs = refs[bookIdx];
      var chapterRefs = bookRefs && bookRefs[chapter - 1];
      var verseRefs = chapterRefs && chapterRefs[verse - 1];
      outgoingCounts[key] = verseRefs ? verseRefs.length : 0;
      return outgoingCounts[key];
    }

    function targetAllowed(target) {
      var bookIdx = target[0];
      if (options.testament === 'old' && bookIdx >= 39) return false;
      if (options.testament === 'new' && bookIdx < 39) return false;
      if (options.scope === 'same' && bookIdx !== start.bookIdx) return false;
      if (options.scope === 'other' && bookIdx === start.bookIdx) return false;
      if (options.scope === 'selected' && !options.scopeBooks[bookIdx]) return false;
      if (!options.includeRanges && target[2] !== target[3]) return false;
      return true;
    }

    function compareConnections(a, b) {
      if (options.priority === 'colored') {
        return compareColorDensity(a.colorDensity, b.colorDensity) ||
          a.ref[0] - b.ref[0] || a.ref[1] - b.ref[1] || a.ref[2] - b.ref[2] ||
          a.index - b.index;
      }
      if (options.priority === 'connected') return b.outgoing - a.outgoing;
      if (options.priority === 'sparse') return a.outgoing - b.outgoing;
      return a.index - b.index;
    }

    var queue = start.nodes.map(function (node) {
      return {
        bookIdx: node.bookIdx,
        chapter: node.chapter,
        verse: node.verse,
        depth: 0
      };
    });
    var cursor = 0;
    var bestDepth = Object.create(null);
    var processedDepth = Object.create(null);
    var resultByReference = Object.create(null);
    var results = [];
    var exploredVerses = 0;
    var listedOccurrences = 0;
    var maxDepthReached = 0;
    var truncated = false;
    var startReferences = Object.create(null);
    start.nodes.forEach(function (node) {
      startReferences[formatReference(node.bookIdx, node.chapter, node.verse, node.verse)] = true;
      bestDepth[nodeKey(node.bookIdx, node.chapter, node.verse)] = 0;
    });

    while (options.strategy === 'depth' ? queue.length > 0 : cursor < queue.length) {
      var source = options.strategy === 'depth' ? queue.pop() : queue[cursor++];
      var sourceKey = nodeKey(source.bookIdx, source.chapter, source.verse);
      if (source.depth >= options.depth ||
          (processedDepth[sourceKey] !== undefined && processedDepth[sourceKey] <= source.depth)) continue;
      processedDepth[sourceKey] = source.depth;
      exploredVerses++;
      if (source.depth > maxDepthReached) maxDepthReached = source.depth;

      var bookRefs = refs[source.bookIdx];
      var chapterRefs = bookRefs && bookRefs[source.chapter - 1];
      var verseRefs = chapterRefs && chapterRefs[source.verse - 1];
      if (!verseRefs) continue;

      var targets = [];
      for (var i = 0; i < verseRefs.length; i++) {
        var target = verseRefs[i];
        if (!targetAllowed(target)) continue;
        var targetBook = books[target[0]];
        var targetChapter = targetBook && targetBook.chapters[target[1] - 1];
        if (!targetChapter || target[2] < 1 || target[3] > targetChapter.length) continue;
        var outgoing = 0;
        for (var targetVerse = target[2]; targetVerse <= target[3]; targetVerse++) {
          outgoing += countOutgoing(target[0], target[1], targetVerse);
        }
        targets.push({
          ref: target,
          outgoing: outgoing,
          colorDensity: averageColorDensity(target[0], target[1], target[2], target[3]),
          index: i
        });
      }
      targets.sort(compareConnections);
      targets = targets.slice(0, options.perVerseLimit);

      var nextNodes = [];
      for (var j = 0; j < targets.length; j++) {
        var targetItem = targets[j];
        target = targetItem.ref;
        var reference = formatReference(target[0], target[1], target[2], target[3]);
        if (startReferences[reference]) continue;
        var nextDepth = source.depth + 1;
        if (nextDepth > maxDepthReached) maxDepthReached = nextDepth;
        var item = resultByReference[reference];
        if (!item) {
          item = {
            reference: reference,
            text: getReferenceText(target[0], target[1], target[2], target[3]),
            bookIdx: target[0],
            chapter: target[1],
            verseStart: target[2],
            verseEnd: target[3],
            outgoingCount: targetItem.outgoing,
            colorDensity: targetItem.colorDensity,
            incomingCount: 0,
            incomingSources: Object.create(null),
            incomingReferences: []
          };
          resultByReference[reference] = item;
          results.push(item);
        }

        var sourceKey = nodeKey(source.bookIdx, source.chapter, source.verse);
        if (!item.incomingSources[sourceKey]) {
          item.incomingSources[sourceKey] = item.incomingReferences.length + 1;
          item.incomingCount++;
          item.incomingReferences.push({
            from: formatReference(source.bookIdx, source.chapter, source.verse, source.verse),
            depth: nextDepth
          });
          listedOccurrences++;
        } else {
          var occurrence = item.incomingReferences[item.incomingSources[sourceKey] - 1];
          if (nextDepth < occurrence.depth) occurrence.depth = nextDepth;
        }

        if (nextDepth < options.depth) {
          for (var verse = target[2]; verse <= target[3]; verse++) {
            var targetKey = nodeKey(target[0], target[1], verse);
            if (nextDepth < (bestDepth[targetKey] === undefined ? Infinity : bestDepth[targetKey])) {
              bestDepth[targetKey] = nextDepth;
              var nextNode = { bookIdx: target[0], chapter: target[1], verse: verse, depth: nextDepth };
              nextNodes.push(nextNode);
            }
          }
        }
        if (listedOccurrences >= options.totalLimit) {
          truncated = true;
          break;
        }
      }
      if (truncated) break;
      if (options.strategy === 'depth') {
        for (var k = nextNodes.length - 1; k >= 0; k--) queue.push(nextNodes[k]);
      } else {
        for (var nextIndex = 0; nextIndex < nextNodes.length; nextIndex++) queue.push(nextNodes[nextIndex]);
      }
    }

    var occurrences = [];
    results.forEach(function (item) {
      item.incomingReferences.forEach(function (incoming) {
        occurrences.push({
          reference: item.reference,
          text: item.text,
          bookIdx: item.bookIdx,
          chapter: item.chapter,
          verseStart: item.verseStart,
          verseEnd: item.verseEnd,
          depth: incoming.depth,
          outgoingCount: item.outgoingCount,
          colorDensity: item.colorDensity,
          incomingCount: item.incomingCount,
          from: incoming.from
        });
      });
    });
    var canonical = function (a, b) {
      return a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verseStart - b.verseStart;
    };
    occurrences.sort(function (a, b) {
      if (options.sort === 'colored') {
        return compareColorDensity(a.colorDensity, b.colorDensity) || canonical(a, b);
      }
      if (options.sort === 'closest') return a.depth - b.depth || b.incomingCount - a.incomingCount || canonical(a, b);
      if (options.sort === 'incoming') return b.incomingCount - a.incomingCount || a.depth - b.depth || canonical(a, b);
      if (options.sort === 'outgoing') return b.outgoingCount - a.outgoingCount || a.depth - b.depth || canonical(a, b);
      if (options.sort === 'canonical') return canonical(a, b);
      return b.incomingCount - a.incomingCount || b.outgoingCount - a.outgoingCount ||
        a.depth - b.depth || canonical(a, b);
    });

    return {
      references: occurrences,
      uniqueReferenceCount: results.length,
      exploredVerses: exploredVerses,
      maxDepthReached: maxDepthReached,
      truncated: truncated
    };
  }

  function getDaPagesFromLocator(text) {
    var pages = [];
    var pagePattern = /(\d+)(?:\.\d+)?(?:\s*-\s*(\d+)(?:\.\d+)?)?/g;
    var match;
    while ((match = pagePattern.exec(text))) {
      var firstText = match[1];
      var first = Number(firstText);
      var last = match[2] ? Number(match[2]) : first;
      if (match[2] && last < first && match[2].length < firstText.length) {
        var scale = Math.pow(10, match[2].length);
        last += Math.floor(first / scale) * scale;
        if (last <= first) last += scale;
      }
      if (last - first > 1000) continue;
      for (var page = first; page <= last; page++) pages.push(page);
    }
    return pages;
  }

  function collectDaReferences(start, references) {
    var index = window.EGW_INDEX || {};
    var pageData = window.DA_PAGES || {};
    var found = {};
    var candidates = start.nodes.map(function (node) {
      return {
        bookIdx: node.bookIdx,
        chapter: node.chapter,
        verseStart: node.verse,
        verseEnd: node.verse,
        depth: 0
      };
    }).concat(references);
    var inspectedChapters = {};
    var inspectedVerses = {};

    function addReferenceGroups(referenceText, bibleReference, depth) {
      referenceText.split(' / ').forEach(function (group) {
        var match = /^DA\s+(.+)$/.exec(group.trim());
        if (!match) return;
        getDaPagesFromLocator(match[1]).forEach(function (page) {
          var data = pageData[String(page)];
          if (!data || !data.pdfPage) return;
          if (!found[page]) {
            found[page] = {
              page: page,
              pdfPage: data.pdfPage,
              references: [],
              depth: depth
            };
          }
          var item = found[page];
          if (depth < item.depth) item.depth = depth;
          if (item.references.indexOf(bibleReference) < 0) item.references.push(bibleReference);
        });
      });
    }

    candidates.forEach(function (candidate) {
      var chapterKey = candidate.bookIdx + '.' + candidate.chapter;
      var chapterEntry = index[chapterKey];
      if (!chapterEntry) return;
      var chapterReference = books[candidate.bookIdx].name + ' ' + candidate.chapter;
      if (chapterEntry.c && !inspectedChapters[chapterKey]) {
        inspectedChapters[chapterKey] = true;
        addReferenceGroups(chapterEntry.c, chapterReference + ' (capítulo)', candidate.depth);
      }
      for (var verse = candidate.verseStart; verse <= candidate.verseEnd; verse++) {
        var verseKey = chapterKey + '.' + verse;
        if (inspectedVerses[verseKey]) continue;
        inspectedVerses[verseKey] = true;
        (chapterEntry.v || []).forEach(function (entry) {
          if (verse >= entry[0] && verse <= entry[1]) {
            addReferenceGroups(entry[2], formatReference(candidate.bookIdx, candidate.chapter, verse, verse), candidate.depth);
          }
        });
      }
    });

    return Object.keys(found).map(function (page) { return found[page]; })
      .sort(function (a, b) { return a.page - b.page; });
  }

  function showStatus(message, kind) {
    els.status.textContent = message;
    els.status.className = 'alert alert-' + kind;
  }

  function renderDaReferences(start, result) {
    currentDaReferences = collectDaReferences(start, result.references);
    els.daList.innerHTML = '';
    els.daResults.classList.remove('d-none');
    els.daSummary.textContent = currentDaReferences.length
      ? currentDaReferences.length + ' páginas únicas de The Desire of Ages ligadas às passagens bíblicas exploradas.'
      : 'O índice não contém referências a The Desire of Ages para estas passagens.';

    currentDaReferences.forEach(function (item) {
      var li = document.createElement('li');
      var details = document.createElement('details');
      details.className = 'da-quote';
      var heading = document.createElement('summary');
      var title = document.createElement('strong');
      title.className = 'reference-name';
      title.textContent = 'The Desire of Ages, p. ' + item.page;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = item.depth ? ' · ligação bíblica nível ' + item.depth : ' · versículo inicial';
      var mappedPage = document.createElement('span');
      mappedPage.className = 'reference-level';
      mappedPage.textContent = ' · PDF p. ' + item.pdfPage + ' (aproximado)';
      var count = document.createElement('span');
      count.className = 'reference-level';
      count.textContent = ' · ' + item.references.length + ' passagens bíblicas';
      heading.appendChild(title);
      heading.appendChild(level);
      heading.appendChild(mappedPage);
      heading.appendChild(count);
      details.appendChild(heading);
      details.addEventListener('toggle', function () {
        if (!details.open || details.dataset.loaded) return;
        var excerpt = document.createElement('p');
        excerpt.className = 'reference-text mb-1';
        excerpt.textContent = 'A extrair o texto da página local…';
        var related = document.createElement('p');
        related.className = 'small text-secondary mb-0';
        related.textContent = 'Passagens no índice: ' + item.references.join('; ');
        details.appendChild(excerpt);
        details.appendChild(related);
        details.dataset.loaded = 'loading';
        fetch('da-page?page=' + encodeURIComponent(item.pdfPage)).then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        }).then(function (data) {
          if (!data.text) throw new Error('A página não contém texto extraível.');
          excerpt.textContent = data.text;
          details.dataset.loaded = 'true';
        }).catch(function (error) {
          excerpt.textContent = 'Não foi possível extrair esta página do PDF local (' + error.message + '). Confirme que en_DA.pdf está na pasta Downloads e reinicie o servidor.';
          details.dataset.loaded = 'error';
        });
      });
      li.appendChild(details);
      els.daList.appendChild(li);
    });

    if (!currentDaReferences.length) {
      var empty = document.createElement('li');
      empty.textContent = 'Não foram encontradas referências a The Desire of Ages nas passagens desta exploração.';
      els.daList.appendChild(empty);
    }
  }

  function updateMemoCountBadges() {
    if (!window.BibleMemoList) return;
    var total = window.BibleMemoList.count();
    document.querySelectorAll('.memo-list-count').forEach(function (el) {
      el.textContent = String(total);
    });
  }

  function setMemoButtonState(button, saved) {
    button.classList.toggle('btn-success', saved);
    button.classList.toggle('btn-outline-primary', !saved);
    button.setAttribute('aria-pressed', saved ? 'true' : 'false');
    button.innerHTML = saved
      ? '<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i> Guardado'
      : '<i class="bi bi-bookmark-plus" aria-hidden="true"></i> Memorizar';
  }

  function refreshMemoButtons() {
    if (!window.BibleMemoList) return;
    els.list.querySelectorAll('.memo-toggle-btn').forEach(function (btn) {
      setMemoButtonState(btn, window.BibleMemoList.has(btn.dataset.memoKey));
    });
    updateMemoCountBadges();
  }

  function memoItemFromCrossref(item) {
    return {
      bookIdx: item.bookIdx,
      chapter: item.chapter,
      verseStart: item.verseStart,
      verseEnd: item.verseEnd,
      reference: item.reference,
      source: 'crossrefs',
      context: 'A partir de ' + item.from
    };
  }

  function saveAllCrossrefsToMemo() {
    if (!window.BibleMemoList || !currentReferences.length) return;
    var res = window.BibleMemoList.addMany(currentReferences.map(memoItemFromCrossref));
    refreshMemoButtons();
    showStatus(res.addedCount
      ? res.addedCount + ' passagem(ns) adicionada(s) à lista de memorização (total: ' + res.total + ').'
      : 'Todas as passagens desta lista já estavam guardadas para memorização.', 'success');
  }

  function render(result, source, start, includeDa, options) {
    currentStart = start;
    currentReferences = result.references;
    els.list.innerHTML = '';
    wordElements = Object.create(null);
    selectedWordKeys = [];
    els.applySelection.disabled = true;
    els.selectionHelp.textContent = 'Clique numa palavra ou selecione uma frase para a marcar.';
    currentDaReferences = [];
    els.daResults.classList.add('d-none');
    currentReferences.forEach(function (item) {
      var li = document.createElement('li');
      var heading = document.createElement('div');
      heading.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var titleGroup = document.createElement('div');
      var reference = document.createElement('strong');
      reference.className = 'reference-name';
      reference.textContent = item.reference;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = 'nível ' + item.depth + ' · ligação a partir de ' + item.from +
        ' · ' + item.incomingCount + ' origens na rede · ' + item.outgoingCount + ' ligações TSK';
      if (options.priority === 'colored' || options.sort === 'colored') {
        level.textContent += ' · densidade ponderada: ' +
          item.colorDensity.scorePerWord.toLocaleString('pt', { maximumFractionDigits: 3 }) +
          ' pontos/palavra';
      }
      titleGroup.appendChild(reference);
      titleGroup.appendChild(level);

      var actions = document.createElement('div');
      actions.className = 'reference-actions d-flex gap-1';
      if (window.BibleMemoList) {
        var key = window.BibleMemoList.makeKey(item.bookIdx, item.chapter, item.verseStart, item.verseEnd);
        var saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-xs memo-toggle-btn';
        saveBtn.dataset.memoKey = key;
        setMemoButtonState(saveBtn, window.BibleMemoList.has(key));
        saveBtn.addEventListener('click', function () {
          var outcome = window.BibleMemoList.toggle(memoItemFromCrossref(item));
          refreshMemoButtons();
          showStatus(outcome.saved
            ? item.reference + ' guardado na lista de memorização.'
            : item.reference + ' removido da lista de memorização.', 'info');
        });
        var practiceLink = document.createElement('a');
        practiceLink.className = 'btn btn-outline-secondary btn-xs';
        practiceLink.href = window.BibleMemoList.practiceUrl(item.bookIdx, item.chapter, item.verseStart);
        practiceLink.innerHTML = '<i class="bi bi-pencil-square" aria-hidden="true"></i> Praticar';
        actions.appendChild(saveBtn);
        actions.appendChild(practiceLink);
      }

      var text = document.createElement('p');
      text.className = 'reference-text mb-0';
      var chapter = books[item.bookIdx] && books[item.bookIdx].chapters[item.chapter - 1];
      if (chapter) {
        for (var verse = item.verseStart; verse <= item.verseEnd; verse++) {
          if (verse > item.verseStart) text.appendChild(document.createElement('br'));
          buildReferenceVerse(text, item, verse);
        }
      } else {
        text.textContent = item.text || 'Texto indisponível nesta tradução.';
      }
      heading.appendChild(titleGroup);
      heading.appendChild(actions);
      li.appendChild(heading);
      li.appendChild(text);
      li.title = 'Ligação encontrada a partir de ' + item.from;
      els.list.appendChild(li);
    });
    if (includeDa) renderDaReferences(start, result);
    els.results.classList.remove('d-none');
    var testamentLabel = options.testament === 'old' ? 'Antigo Testamento'
      : options.testament === 'new' ? 'Novo Testamento' : 'Antigo e Novo Testamento';
    var scopeLabel = options.scope === 'same' ? 'mesmo livro'
      : options.scope === 'other' ? 'outros livros'
        : options.scope === 'selected' ? Object.keys(options.scopeBooks).length + ' livros selecionados'
          : 'todos os livros';
    els.summary.textContent = source + ' · ' + currentReferences.length + ' ligações listadas (' +
      result.uniqueReferenceCount + ' referências únicas) · ' + result.exploredVerses +
      ' versículos explorados · ' +
      (options.strategy === 'breadth' ? 'em largura' : 'em profundidade') + ' · ' +
      'profundidade alcançada: ' + result.maxDepthReached + ' de ' + options.depth + ' · ' +
      testamentLabel + ' · ' + scopeLabel + ' · ' +
      (options.includeRanges ? 'intervalos incluídos' : 'sem intervalos');
    if (!currentReferences.length) {
      var li = document.createElement('li');
      li.textContent = 'Não foram encontradas referências com estes parâmetros.';
      els.list.appendChild(li);
    }
    if (result.truncated) {
      showStatus(
        'A exploração parou ao atingir o limite de ' + options.totalLimit +
        ' ligações listadas, no nível ' + result.maxDepthReached + ' de ' + options.depth +
        ' pedido(s). Aumente o limite de ligações para continuar a pesquisa.',
        'warning'
      );
    } else {
      showStatus('Exploração concluída.', 'success');
    }
  }

  function referenceLines() {
    var lines = currentReferences.map(function (item) {
      return item.reference + ' (nível ' + item.depth + '; ligação a partir de ' + item.from + ')' +
        (item.text ? '\n' + item.text : '');
    });
    if (currentDaReferences.length) {
      lines.push('ESPÍRITO DE PROFECIA — THE DESIRE OF AGES');
      currentDaReferences.forEach(function (item) {
        lines.push(
          'The Desire of Ages, p. ' + item.page + ' (página PDF aproximada: ' + item.pdfPage + ')' +
          '\nPassagens no índice: ' + item.references.join('; ')
        );
      });
    }
    return lines.join('\n\n');
  }

  function referenceOnlyLines() {
    return currentReferences.map(function (item) { return item.reference; }).join('\n');
  }

  function copyToClipboard(text, successMessage) {
    if (!text) {
      showStatus('Não há referências para copiar.', 'warning');
      return;
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      showStatus('A cópia automática não está disponível neste navegador. Descarregue o ficheiro .txt.', 'warning');
      return;
    }
    navigator.clipboard.writeText(text).then(function () {
      showStatus(successMessage, 'success');
    }, function () {
      showStatus('Não foi possível copiar a lista. Descarregue o ficheiro .txt.', 'danger');
    });
  }

  function downloadFilename() {
    if (!currentStart) return 'referencias-cruzadas.txt';
    return currentStart.reference.toLowerCase()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
      .replace(/[. ]+$/g, '') + '.txt';
  }

  function onSubmit(event) {
    event.preventDefault();
    var depth = Number(document.getElementById('depthInput').value);
    var totalLimit = Number(document.getElementById('totalLimitInput').value);
    var perVerseLimit = Number(document.getElementById('perVerseLimitInput').value);
    if (!els.form.reportValidity()) return;
    var scopeSelection = selectedScopeBooks();
    var scope = els.scope.value;
    if (scope === 'selected' && !scopeSelection.count) {
      showStatus('Selecione pelo menos um grupo ou livro, ou escolha outro âmbito de livros.', 'warning');
      return;
    }
    var bookIdx = Number(els.book.value);
    var chapter = Number(els.chapter.value) + 1;
    var endChapter = els.wholeChapter.checked
      ? chapter : Number(els.endChapter.value) + 1;
    var verse = els.wholeChapter.checked ? 1 : Number(els.verse.value) + 1;
    var endVerse = els.wholeChapter.checked
      ? books[bookIdx].chapters[chapter - 1].length
      : Number(els.endVerse.value) + 1;
    if (endChapter < chapter || (endChapter === chapter && endVerse < verse)) {
      showStatus('O fim do intervalo deve ser igual ou posterior ao início.', 'warning');
      return;
    }
    var nodes = [];
    for (var rangeChapter = chapter; rangeChapter <= endChapter; rangeChapter++) {
      var firstVerse = rangeChapter === chapter ? verse : 1;
      var lastVerse = rangeChapter === endChapter
        ? endVerse : books[bookIdx].chapters[rangeChapter - 1].length;
      for (var rangeVerse = firstVerse; rangeVerse <= lastVerse; rangeVerse++) {
        nodes.push({ bookIdx: bookIdx, chapter: rangeChapter, verse: rangeVerse });
      }
    }
    var start = {
      bookIdx: bookIdx,
      chapter: chapter,
      verse: verse,
      endChapter: endChapter,
      endVerse: endVerse,
      wholeChapter: els.wholeChapter.checked,
      nodes: nodes
    };
    start.reference = formatSelectionReference(start);

    var options = {
      depth: depth,
      totalLimit: totalLimit,
      perVerseLimit: perVerseLimit,
      strategy: document.getElementById('strategySelect').value,
      testament: document.getElementById('testamentSelect').value,
      scope: scope,
      scopeBooks: scopeSelection.books,
      priority: document.getElementById('prioritySelect').value,
      sort: document.getElementById('sortSelect').value,
      includeRanges: document.getElementById('includeRangesCheck').checked
    };

    els.button.disabled = true;
    els.button.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> A carregar referências…';
    showStatus('A carregar as referências cruzadas…', 'info');
    var includeDa = els.includeDa.checked;
    var groups = includeDa ? ['tsk', 'egw', 'da_pages'] : ['tsk'];
    window.DataLoader.loadMany(groups).then(function (loaded) {
      els.button.disabled = false;
      els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar referências';
      if (!loaded) {
        showStatus(includeDa
          ? 'Faltam dados locais: instale um índice EGW autorizado em data/egw_index.js e gere o mapa com python build_da_pages.py. O PDF en_DA.pdf deve estar em Downloads.'
          : 'Não foi possível carregar os dados TSK. Verifique a ligação ao servidor e tente novamente.', 'danger');
        return;
      }
      try {
        var result = explore(start, options);
        render(result, start.reference, start, includeDa, options);
      } catch (error) {
        showStatus(error.message || 'Ocorreu um erro ao explorar as referências.', 'danger');
      }
    }).catch(function (error) {
      els.button.disabled = false;
      els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar referências';
      showStatus(error.message || 'Não foi possível carregar os dados necessários.', 'danger');
    });
  }

  els.book.addEventListener('change', populateChapters);
  els.chapter.addEventListener('change', function () {
    populateVerses();
    populateEndChapters();
  });
  els.verse.addEventListener('change', populateEndVerses);
  els.endChapter.addEventListener('change', populateEndVerses);
  els.wholeChapter.addEventListener('change', updateRangeControls);
  els.form.addEventListener('submit', onSubmit);
  els.scopeOptions.addEventListener('change', function (event) {
    if (!event.target.classList.contains('scope-choice-input')) return;
    els.scope.value = 'selected';
    updateScopeSelection();
  });
  els.scopeSearch.addEventListener('input', filterScopeOptions);
  els.scopeSelectVisible.addEventListener('click', function () {
    els.scopeOptions.querySelectorAll('.scope-choice').forEach(function (choice) {
      if (!choice.hidden && !choice.parentElement.hidden) {
        choice.querySelector('.scope-choice-input').checked = true;
      }
    });
    els.scope.value = 'selected';
    updateScopeSelection();
  });
  els.scopeClear.addEventListener('click', function () {
    els.scopeOptions.querySelectorAll('.scope-choice-input').forEach(function (checkbox) {
      checkbox.checked = false;
    });
    els.scope.value = 'selected';
    updateScopeSelection();
  });
  document.querySelectorAll('.mark-style').forEach(function (button) {
    button.addEventListener('mousedown', function (event) { event.preventDefault(); });
    button.addEventListener('click', function () {
      var style = button.dataset.style;
      if (activeStyles.indexOf(style) === -1) activeStyles.push(style);
      else activeStyles = activeStyles.filter(function (item) { return item !== style; });
      if (!activeStyles.length) {
        activeStyles.push(style);
        showStatus('Mantenha pelo menos um estilo selecionado.', 'warning');
        return;
      }
      button.classList.toggle('active', activeStyles.indexOf(style) !== -1);
      button.setAttribute('aria-pressed', String(activeStyles.indexOf(style) !== -1));
      eraseMode = false;
      els.eraseMarks.classList.remove('active');
      els.eraseMarks.setAttribute('aria-pressed', 'false');
      saveMarkPreferences();
    });
  });
  els.list.addEventListener('click', function (event) {
    var word = event.target.closest('.word');
    if (word && !selectedWordKeys.includes(wordKeyFromElement(word))) {
      applyMarks([wordKeyFromElement(word)], true);
    }
  });
  els.list.addEventListener('keydown', function (event) {
    var word = event.target.closest('.word');
    if (word && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      applyMarks([wordKeyFromElement(word)], true);
    }
  });
  els.list.addEventListener('mouseup', captureMarkSelection);
  els.list.addEventListener('keyup', captureMarkSelection);
  if (els.saveAllMemo) els.saveAllMemo.addEventListener('click', saveAllCrossrefsToMemo);
  window.addEventListener('memolistchange', refreshMemoButtons);
  window.addEventListener('storage', function (e) {
    if (e.key === 'bibleMemoList.v1') refreshMemoButtons();
    if (e.key === markStorageKey) {
      try {
        var savedMarks = e.newValue ? JSON.parse(e.newValue) : {};
        if (!savedMarks || typeof savedMarks !== 'object' || Array.isArray(savedMarks)) {
          throw new Error('O conteúdo guardado não tem o formato esperado.');
        }
        marks = Object.create(null);
        Object.keys(savedMarks).forEach(function (key) {
          var value = normalizeMark(savedMarks[key]);
          if (/^\d+\.\d+\.\d+\.\d+$/.test(key) && value) marks[key] = value;
        });
        undoStack = [];
        els.undoMarks.disabled = true;
        Object.keys(wordElements).forEach(refreshWord);
      } catch (error) {
        showStatus('Não foi possível ler as marcações guardadas: ' + error.message, 'warning');
      }
    }
  });
  updateMemoCountBadges();
  document.addEventListener('selectionchange', function () {
    var selection = window.getSelection();
    if (selection && els.list.contains(selection.anchorNode)) captureMarkSelection();
  });
  els.applySelection.addEventListener('mousedown', function (event) { event.preventDefault(); });
  els.applySelection.addEventListener('click', function () {
    applyMarks(selectedWordKeys.slice(), false);
  });
  els.eraseMarks.addEventListener('click', function () {
    eraseMode = !eraseMode;
    els.eraseMarks.classList.toggle('active', eraseMode);
    els.eraseMarks.setAttribute('aria-pressed', String(eraseMode));
    els.eraseMarks.textContent = eraseMode ? 'Apagar (ativo)' : 'Apagar';
  });
  els.undoMarks.addEventListener('click', function () {
    if (!undoStack.length) return;
    marks = undoStack.pop();
    Object.keys(wordElements).forEach(refreshWord);
    els.undoMarks.disabled = undoStack.length === 0;
    saveMarks();
    showStatus('Última alteração desfeita.', 'info');
  });
  els.copy.addEventListener('click', function () {
    copyToClipboard(referenceLines(), 'Lista de referências copiada.');
  });
  els.copyReferences.addEventListener('click', function () {
    copyToClipboard(referenceOnlyLines(), 'Lista de versículos sem texto copiada.');
  });
  els.download.addEventListener('click', function () {
    var blob = new Blob([referenceLines()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = downloadFilename();
    link.click();
    URL.revokeObjectURL(url);
  });

  readMarks();
  readMarkPreferences();
  window.BibleMarkArchive.requestPersistentStorage();
  document.querySelectorAll('.mark-style').forEach(function (button) {
    var selected = activeStyles.indexOf(button.dataset.style) !== -1;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  buildMarkPalette();
  populateScopeOptions();
  updateScopeSelection();
  populateBooks();
  updateRangeControls();
  var params = new URLSearchParams(window.location.search);
  if (params.has('book') || params.has('chapter') || params.has('verse')) {
    var bookParam = params.get('book'), chapterParam = params.get('chapter'), verseParam = params.get('verse');
    var bookIndex = Number(bookParam), chapterNumber = Number(chapterParam), verseNumber = Number(verseParam);
    if (!/^\d+$/.test(bookParam || '') || !/^\d+$/.test(chapterParam || '') || !/^\d+$/.test(verseParam || '') ||
        !books[bookIndex] || !books[bookIndex].chapters[chapterNumber - 1] ||
        verseNumber < 1 || verseNumber > books[bookIndex].chapters[chapterNumber - 1].length) {
      showStatus('A referência recebida é inválida. Escolha um versículo disponível.', 'warning');
    } else {
      els.book.value = String(bookIndex);
      populateChapters();
      els.chapter.value = String(chapterNumber - 1);
      populateVerses();
      els.verse.value = String(verseNumber - 1);
      populateEndChapters();
      onSubmit({ preventDefault: function () {} });
    }
  }
})();
