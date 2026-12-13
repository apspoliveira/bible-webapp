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
    heading: document.getElementById('resultsHeading'),
    summary: document.getElementById('resultsSummary'),
    list: document.getElementById('referenceList'),
    markTools: document.querySelector('.reference-mark-tools'),
    includeTsk: document.getElementById('includeTskCheck'),
    includeThompson: document.getElementById('includeThompsonCheck'),
    thompsonResults: document.getElementById('thompsonResultsSection'),
    thompsonSummary: document.getElementById('thompsonResultsSummary'),
    thompsonList: document.getElementById('thompsonReferenceList'),
    includeCommentary: document.getElementById('includeCommentaryCheck'),
    commentaryResults: document.getElementById('commentaryResultsSection'),
    commentarySummary: document.getElementById('commentaryResultsSummary'),
    commentaryList: document.getElementById('commentaryReferenceList'),
    includeProphecy: document.getElementById('includeProphecyCheck'),
    prophecyBooksOptions: document.getElementById('prophecyBooksOptions'),
    prophecyBooksSummary: document.getElementById('prophecyBooksSummary'),
    prophecyBooksSearch: document.getElementById('prophecyBooksSearch'),
    prophecyBooksList: document.getElementById('prophecyBooksList'),
    prophecyBooksSelectAll: document.getElementById('prophecyBooksSelectAll'),
    prophecyBooksClear: document.getElementById('prophecyBooksClear'),
    prophecyResults: document.getElementById('prophecyResultsSection'),
    prophecySummary: document.getElementById('prophecyResultsSummary'),
    prophecyList: document.getElementById('prophecyReferenceList'),
    includeStudyBooks: document.getElementById('includeStudyBooksCheck'),
    studyBooksResults: document.getElementById('studyBooksResultsSection'),
    studyBooksSummary: document.getElementById('studyBooksResultsSummary'),
    studyBooksList: document.getElementById('studyBooksReferenceList'),
    includeMagazines: document.getElementById('includeMagazinesCheck'),
    magazinesResults: document.getElementById('magazinesResultsSection'),
    magazinesSummary: document.getElementById('magazinesResultsSummary'),
    magazinesList: document.getElementById('magazinesReferenceList'),
    includeDissertations: document.getElementById('includeDissertationsCheck'),
    dissertationsResults: document.getElementById('dissertationsResultsSection'),
    dissertationsSummary: document.getElementById('dissertationsResultsSummary'),
    dissertationsList: document.getElementById('dissertationsReferenceList'),
    includeYoutube: document.getElementById('includeYoutubeCheck'),
    youtubeResults: document.getElementById('youtubeResultsSection'),
    youtubeSummary: document.getElementById('youtubeResultsSummary'),
    youtubeList: document.getElementById('youtubeReferenceList'),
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
    exportLimit: document.getElementById('exportLimitInput'),
    download: document.getElementById('downloadButton'),
    saveAllMemo: document.getElementById('saveAllMemoButton'),
    markPalette: document.getElementById('markColorPalette'),
    eraseMarks: document.getElementById('eraseMarksButton'),
    applySelection: document.getElementById('applySelectionButton'),
    selectionHelp: document.getElementById('markSelectionHelp'),
    undoMarks: document.getElementById('undoMarksButton')
  };
  var currentReferences = [];
  var currentThompsonReferences = [];
  var currentCommentaryReferences = [];
  var currentCommentaryOnlyExport = false;
  var currentProphecyReferences = [];
  var currentProphecyOnlyExport = false;
  var currentStudyBooksReferences = [];
  var currentMagazinesReferences = [];
  var currentDissertationsReferences = [];
  var currentYoutubeReferences = [];
  var currentDaReferences = [];
  var currentStart = null;
  var commentaryDocumentRequests = Object.create(null);
  var prophecyBookRequests = Object.create(null);
  var catalogRequests = Object.create(null);
  var prophecyBooks = (window.STUDY_BOOKS || []).filter(function (item) {
    return item.collection === 'prophecy';
  });
  var studyBooksCatalogue = (window.STUDY_BOOKS || []).filter(function (item) {
    return item.collection !== 'prophecy';
  });
  var selectedRanges = [];
  var lastSearchState = null;
  var historyScroll = null;
  var historyEvidence = null;
  var colorDensityByVerse = null;
  var colorDensityWeightsKey = '';
  var weightsStorageKey = 'crossrefsWeights.v1';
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
    var previousEndVerse = Number(els.endVerse.value);
    var verses = book.chapters[endChapter];
    els.endVerse.innerHTML = verses.slice(firstVerse).map(function (_, offset) {
      return '<option value="' + (firstVerse + offset) + '">' + (firstVerse + offset + 1) + '</option>';
    }).join('');
    if (endChapter > startChapter) {
      els.endVerse.value = Number.isFinite(previousEndVerse) && previousEndVerse >= 0 && previousEndVerse < verses.length
        ? String(previousEndVerse)
        : String(verses.length - 1);
    } else if (Number.isFinite(previousEndVerse) && previousEndVerse >= firstVerse && previousEndVerse < verses.length) {
      els.endVerse.value = String(previousEndVerse);
    } else {
      els.endVerse.value = String(firstVerse);
    }
    updateRangeSummary();
  }

  function updateRangeControls() {
    var wholeChapter = els.wholeChapter.checked;
    els.verse.disabled = wholeChapter;
    els.endChapter.disabled = wholeChapter;
    els.endVerse.disabled = wholeChapter;
    updateRangeSummary();
  }

  function currentDropdownRange() {
    var bookIdx = Number(els.book.value);
    var chapter = Number(els.chapter.value) + 1;
    var endChapter = els.wholeChapter.checked ? chapter : Number(els.endChapter.value) + 1;
    var verse = els.wholeChapter.checked ? 1 : Number(els.verse.value) + 1;
    var endVerse = els.wholeChapter.checked
      ? books[bookIdx].chapters[chapter - 1].length
      : Number(els.endVerse.value) + 1;
    return {
      bookIdx: bookIdx,
      chapter: chapter,
      verse: verse,
      endChapter: endChapter,
      endVerse: endVerse,
      wholeChapter: els.wholeChapter.checked
    };
  }

  function renderSelectedRanges() {
    var container = document.getElementById('multiRangesContainer');
    var list = document.getElementById('multiRangesList');
    var clearBtn = document.getElementById('clearRangesButton');
    if (!container || !list) return;
    list.replaceChildren();
    container.classList.toggle('d-none', !selectedRanges.length);
    if (clearBtn) clearBtn.classList.toggle('d-none', !selectedRanges.length);

    selectedRanges.forEach(function (range, index) {
      var badge = document.createElement('span');
      badge.className = 'badge text-bg-light border d-inline-flex align-items-center gap-1 py-1 px-2';
      var label = document.createElement('span');
      label.textContent = formatSelectionReference(range);
      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-close';
      removeBtn.style.fontSize = '0.6rem';
      removeBtn.setAttribute('aria-label', 'Remover ' + label.textContent);
      removeBtn.addEventListener('click', function () {
        selectedRanges.splice(index, 1);
        renderSelectedRanges();
        updateRangeSummary();
      });
      badge.appendChild(label);
      badge.appendChild(removeBtn);
      list.appendChild(badge);
    });
  }

  function updateRangeSummary() {
    var summaryEl = document.getElementById('rangeSelectionSummary');
    if (!summaryEl || !books.length) return;
    if (selectedRanges.length) {
      var nodes = window.CrossrefsUtils
        ? window.CrossrefsUtils.expandPassagesToNodes(selectedRanges, books)
        : [];
      var labels = selectedRanges.map(formatSelectionReference).join('; ');
      summaryEl.textContent = 'Lista ativa (' + selectedRanges.length + ' ' +
        (selectedRanges.length === 1 ? 'intervalo' : 'intervalos') + ', ' +
        nodes.length + (nodes.length === 1 ? ' versículo' : ' versículos') + '): ' + labels;
      return;
    }
    var current = currentDropdownRange();
    var count = 0;
    for (var ch = current.chapter; ch <= current.endChapter; ch++) {
      var firstV = ch === current.chapter ? current.verse : 1;
      var lastV = ch === current.endChapter ? current.endVerse : books[current.bookIdx].chapters[ch - 1].length;
      if (lastV >= firstV) count += (lastV - firstV + 1);
    }
    var refLabel = formatSelectionReference(current);
    summaryEl.textContent = 'Selecionado: ' + refLabel + ' (' + count + (count === 1 ? ' versículo' : ' versículos') + ').';
  }

  function applyParsedPassage(parsed) {
    if (!parsed) return false;
    els.book.value = String(parsed.bookIdx);
    populateChapters();
    els.chapter.value = String(parsed.chapter - 1);
    populateVerses();
    els.verse.value = String(parsed.verse - 1);
    populateEndChapters();
    els.endChapter.value = String(parsed.endChapter - 1);
    populateEndVerses();
    els.endVerse.value = String(parsed.endVerse - 1);
    els.wholeChapter.checked = !!parsed.wholeChapter;
    updateRangeControls();
    return true;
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

  function populateProphecyBooks() {
    els.prophecyBooksList.replaceChildren();
    prophecyBooks.forEach(function (item) {
      var label = document.createElement('label');
      label.className = 'prophecy-book-choice';
      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'form-check-input prophecy-book-input';
      checkbox.value = item.id;
      checkbox.checked = true;
      var title = document.createElement('span');
      title.textContent = item.title;
      label.appendChild(checkbox);
      label.appendChild(title);
      els.prophecyBooksList.appendChild(label);
    });
    updateProphecyBookSummary();
  }

  function selectedProphecyBooks() {
    var selectedIds = Object.create(null);
    els.prophecyBooksList.querySelectorAll('.prophecy-book-input:checked').forEach(function (checkbox) {
      selectedIds[checkbox.value] = true;
    });
    return prophecyBooks.filter(function (item) { return selectedIds[item.id]; });
  }

  function updateProphecyBookSummary() {
    var count = selectedProphecyBooks().length;
    els.prophecyBooksSummary.textContent = count === prophecyBooks.length
      ? 'Todos os livros do Espírito de Profecia selecionados (' + count + ')'
      : count
        ? count + ' de ' + prophecyBooks.length + ' livros selecionados'
        : 'Nenhum livro selecionado';
  }

  function filterProphecyBooks() {
    var query = normalizeSearchText(els.prophecyBooksSearch.value.trim());
    els.prophecyBooksList.querySelectorAll('.prophecy-book-choice').forEach(function (choice) {
      choice.hidden = query && normalizeSearchText(choice.textContent).indexOf(query) === -1;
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

  function fetchCommentaryDocument(bookIdx) {
    var ids = window.COMMENTARY_BOOK_IDS || [];
    var id = ids[bookIdx];
    if (!id) return Promise.reject(new Error('Não existe comentário adventista para ' + (books[bookIdx] && books[bookIdx].name || 'este livro') + '.'));
    if (!commentaryDocumentRequests[id]) {
      commentaryDocumentRequests[id] = fetch('data/commentary/' + encodeURIComponent(id) + '.json', { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) throw new Error('Não foi possível carregar o comentário adventista de ' + id + ' (HTTP ' + response.status + ').');
          return response.json();
        }).then(function (data) {
          if (data.version !== 1 || !data.entries || !data.index || !data.index.chapters) {
            throw new Error('Os dados do comentário adventista de ' + id + ' são inválidos.');
          }
          return data;
        }).catch(function (error) {
          delete commentaryDocumentRequests[id];
          throw error;
        });
    }
    return commentaryDocumentRequests[id];
  }

  function collectCommentaryReferences(start, maxDepth, totalLimit) {
    return window.CommentaryReferences.collect(start.nodes, maxDepth, totalLimit, function (source) {
      return fetchCommentaryDocument(source.bookIdx).then(function (data) {
        var chapterEntries = data.entries[source.chapter];
        var entries = chapterEntries && chapterEntries[source.verse] || [];
        return entries.reduce(function (paragraphs, entry) {
          return paragraphs.concat(entry.paragraphs || []);
        }, []);
      });
    }, formatReference, function (bookIdx, chapter, verseStart, verseEnd) {
      var book = books[bookIdx];
      var verses = book && book.chapters[chapter - 1];
      return !!verses && verseStart >= 1 && verseEnd >= verseStart && verseEnd <= verses.length;
    });
  }

  function fetchProphecyBook(item) {
    if (!prophecyBookRequests[item.id]) {
      var legacy = 'data/study-books/' + encodeURIComponent(item.id) + '.json';
      var url = window.StudyBookPaths ? window.StudyBookPaths.path(item.id, item) : legacy;
      prophecyBookRequests[item.id] = fetch(url, { cache: 'no-cache' })
        .then(function (response) {
          return !response.ok && url !== legacy ? fetch(legacy, { cache: 'no-cache' }) : response;
        })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        }).then(function (data) {
          if (data.version !== 1 || data.id !== item.id || !Array.isArray(data.lines) ||
              !Array.isArray(data.sections) || !data.sections.length || !data.references) {
            throw new Error('dados inválidos');
          }
          window.StudyReferenceOptions.build(data.references, books, data.lines.length);
          data.title = data.title || item.title;
          return data;
        }).catch(function (error) {
          delete prophecyBookRequests[item.id];
          throw new Error('Não foi possível carregar «' + item.title + '»: ' + error.message);
        });
    }
    return prophecyBookRequests[item.id];
  }

  function collectProphecyReferences(start, maxDepth, totalLimit, selectedBooks) {
    return Promise.all(selectedBooks.map(fetchProphecyBook)).then(function (loadedBooks) {
      return window.ProphecyReferences.collect(
        start.nodes, maxDepth, totalLimit, loadedBooks, formatReference
      );
    });
  }

  function fetchCatalogEndpoint(endpoint, fallbackJson) {
    if (!catalogRequests[endpoint]) {
      catalogRequests[endpoint] = fetch(endpoint, { cache: 'no-store' }).then(function (response) {
        return !response.ok && fallbackJson ? fetch(fallbackJson, { cache: 'no-store' }) : response;
      }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).catch(function (error) {
        delete catalogRequests[endpoint];
        throw error;
      });
    }
    return catalogRequests[endpoint];
  }

  function fetchCatalogItems(kind) {
    if (kind === 'studyBooks') {
      return fetchCatalogEndpoint('resource-books', 'resource-books.json').then(function (extra) {
        var seen = Object.create(null);
        var combined = [];
        studyBooksCatalogue.concat(Array.isArray(extra) ? extra : []).forEach(function (item) {
          if (item && item.id && !seen[item.id]) {
            seen[item.id] = true;
            combined.push(item);
          }
        });
        return combined;
      }).catch(function () {
        return studyBooksCatalogue.slice();
      });
    }
    if (kind === 'magazines') return fetchCatalogEndpoint('magazines', 'magazines.json');
    if (kind === 'dissertations') return fetchCatalogEndpoint('dissertations', 'dissertations.json');
    if (kind === 'youtube') return fetchCatalogEndpoint('youtube', 'youtube.json');
    return Promise.resolve([]);
  }

  function fetchBooksInBatches(items, label) {
    var batchSize = 12;
    var loaded = [];
    var index = 0;
    function nextBatch() {
      if (index >= items.length) return Promise.resolve(loaded);
      var slice = items.slice(index, index + batchSize);
      index += slice.length;
      showStatus('A carregar ' + label + ' (' + Math.min(index, items.length) + '/' + items.length + ')…', 'info');
      return Promise.all(slice.map(function (item) {
        return fetchProphecyBook(item).catch(function () { return null; });
      })).then(function (results) {
        results.forEach(function (book) { if (book) loaded.push(book); });
        return nextBatch();
      });
    }
    return nextBatch().then(function (booksLoaded) {
      if (!booksLoaded.length && items.length) {
        throw new Error('Não foi possível carregar os ficheiros de ' + label + '.');
      }
      return booksLoaded;
    });
  }

  function collectCollectionReferences(start, maxDepth, totalLimit, kind, label) {
    return fetchCatalogItems(kind).then(function (items) {
      if (!Array.isArray(items) || !items.length) {
        return { references: [], maxDepthReached: 0, truncated: false };
      }
      return fetchBooksInBatches(items, label).then(function (loadedBooks) {
        return window.ProphecyReferences.collect(
          start.nodes, maxDepth, totalLimit, loadedBooks, formatReference
        );
      });
    });
  }

  function thompsonReferencesInLine(line, topicId) {
    var container = document.createElement('div');
    container.innerHTML = window.BibleRefs.linkify(line);
    var found = [];
    container.querySelectorAll('a.ref').forEach(function (anchor) {
      var parts = anchor.dataset.ref.split('.').map(Number);
      found.push({
        bookIdx: parts[0],
        chapter: parts[1],
        verseStart: parts[2],
        verseEnd: parts[3],
        topicId: topicId
      });
    });
    return found;
  }

  function thompsonTopicStructure(topicId, cache) {
    if (cache[topicId]) return cache[topicId];
    var topic = window.TCR_TOPICS && window.TCR_TOPICS[topicId];
    if (!topic) {
      cache[topicId] = { references: [], sections: [] };
      return cache[topicId];
    }
    var path = [];
    var sections = Object.create(null);
    var references = [];
    var seenReferences = Object.create(null);
    var headingId = 0;

    function addToSection(key, name, depth, found) {
      var section = sections[key];
      if (!section) {
        section = { name: name, references: [], seen: Object.create(null), depth: depth };
        sections[key] = section;
      }
      found.forEach(function (ref) {
        var refKey = ref.bookIdx + '.' + ref.chapter + '.' + ref.verseStart + '.' + ref.verseEnd;
        if (!seenReferences[refKey]) {
          seenReferences[refKey] = true;
          references.push(ref);
        }
        if (!section.seen[refKey]) {
          section.seen[refKey] = true;
          section.references.push(ref);
        }
      });
    }

    topic[1].split(/\r?\n/).forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line) return;
      var found = thompsonReferencesInLine(line, topicId);
      if (found.length) {
        if (!path.length) {
          addToSection('', 'Referências gerais', 0, found);
          return;
        }
        var ancestors = [];
        var keys = [];
        for (var i = 0; i < path.length; i++) {
          ancestors.push(path[i].label);
          keys.push(path[i].id);
          addToSection(keys.join('\u0000'), ancestors.join(' › '), i + 1, found);
        }
        return;
      }
      if (/^(?:--SEE\b|&\s*)/i.test(line)) return;
      var letterHeading = /^\(([A-Z])\)\s*(.*)$/.exec(line);
      var numberHeading = /^\((\d+)\)\s*(.*)$/.exec(line);
      var lowerHeading = /^\(([a-z])\)\s*(.*)$/.exec(line);
      var dashHeading = /^---+\s*(.*)$/.exec(line);
      if (letterHeading) {
        path = [{ id: String(++headingId), label: (letterHeading[2] || '').trim() || line }];
      } else if (numberHeading) {
        path = path.slice(0, 1);
        path.push({ id: String(++headingId), label: (numberHeading[2] || '').trim() || line });
      } else if (lowerHeading) {
        path = path.slice(0, 2);
        path.push({ id: String(++headingId), label: (lowerHeading[2] || '').trim() || line });
      } else if (dashHeading) {
        path = path.slice(0, 3);
        path.push({ id: String(++headingId), label: (dashHeading[1] || '').trim() || line });
      }
    });

    cache[topicId] = {
      references: references,
      sections: Object.keys(sections).map(function (key) { return sections[key]; })
    };
    return cache[topicId];
  }

  function thompsonGroupsForVerse(bookIdx, chapter, verse, verseTopics, cache) {
    var topicIds = verseTopics[bookIdx + '.' + chapter + '.' + verse] || [];
    var groups = [];
    topicIds.forEach(function (topicId) {
      var topic = window.TCR_TOPICS[topicId];
      if (!topic) return;
      var structure = thompsonTopicStructure(topicId, cache);
      var matching = structure.sections.filter(function (section) {
        return section.references.some(function (ref) {
          return ref.bookIdx === bookIdx && ref.chapter === chapter &&
            verse >= ref.verseStart && verse <= ref.verseEnd;
        });
      });
      if (matching.length) {
        var deepest = Math.max.apply(null, matching.map(function (s) { return s.depth; }));
        matching.filter(function (s) { return s.depth === deepest; }).forEach(function (s) {
          groups.push({ name: topic[0] + ' › ' + s.name, references: s.references });
        });
      } else if (structure.references.length) {
        groups.push({ name: topic[0], references: structure.references });
      }
    });
    return groups;
  }

  function collectThompsonReferences(start, maxDepth, totalLimit, options) {
    var verseTopics = window.TCR_VERSES || {};
    var topicCache = Object.create(null);
    var visited = Object.create(null);
    var byKey = Object.create(null);
    var references = [];
    var frontier = [];
    var maxDepthReached = 0;
    var truncated = false;

    start.nodes.forEach(function (node) {
      visited[nodeKey(node.bookIdx, node.chapter, node.verse)] = true;
    });

    function thompsonBookAllowed(bookIdx) {
      if (options.testament === 'old' && bookIdx >= 39) return false;
      if (options.testament === 'new' && bookIdx < 39) return false;
      if (options.scope === 'same') return start.nodes.some(function (n) { return n.bookIdx === bookIdx; });
      if (options.scope === 'other') return !start.nodes.some(function (n) { return n.bookIdx === bookIdx; });
      if (options.scope === 'selected') return !!options.scopeBooks[bookIdx];
      return true;
    }

    function enqueueGroups(sourceNode, nextDepth) {
      var groups = thompsonGroupsForVerse(
        sourceNode.bookIdx, sourceNode.chapter, sourceNode.verse, verseTopics, topicCache
      );
      var sourceRef = formatReference(sourceNode.bookIdx, sourceNode.chapter, sourceNode.verse, sourceNode.verse);
      for (var g = 0; g < groups.length && !truncated; g++) {
        var group = groups[g];
        for (var r = 0; r < group.references.length && !truncated; r++) {
          var ref = group.references[r];
          if (!thompsonBookAllowed(ref.bookIdx)) continue;
          var book = books[ref.bookIdx];
          var ch = book && book.chapters[ref.chapter - 1];
          if (!ch) continue;
          for (var v = ref.verseStart; v <= ref.verseEnd; v++) {
            if (v < 1 || v > ch.length) continue;
            var vKey = nodeKey(ref.bookIdx, ref.chapter, v);
            var existing = byKey[vKey];
            if (!existing) {
              if (references.length >= totalLimit) {
                truncated = true;
                break;
              }
              existing = {
                bookIdx: ref.bookIdx,
                chapter: ref.chapter,
                verseStart: v,
                verseEnd: v,
                reference: formatReference(ref.bookIdx, ref.chapter, v, v),
                depth: nextDepth,
                sources: [sourceRef],
                topics: [group.name],
                incomingCount: 1,
                text: ch[v - 1] || ''
              };
              byKey[vKey] = existing;
              references.push(existing);
              if (nextDepth > maxDepthReached) maxDepthReached = nextDepth;
            } else {
              existing.incomingCount++;
              if (existing.sources.indexOf(sourceRef) === -1) existing.sources.push(sourceRef);
              if (existing.topics.indexOf(group.name) === -1) existing.topics.push(group.name);
            }
            if (!visited[vKey] && nextDepth < maxDepth) {
              visited[vKey] = true;
              frontier.push({ bookIdx: ref.bookIdx, chapter: ref.chapter, verse: v, depth: nextDepth });
            }
          }
        }
      }
    }

    start.nodes.forEach(function (node) {
      if (!truncated) enqueueGroups(node, 1);
    });
    for (var i = 0; i < frontier.length && !truncated; i++) {
      enqueueGroups(frontier[i], frontier[i].depth + 1);
    }

    return { references: references, maxDepthReached: maxDepthReached, truncated: truncated };
  }

  function rankReferencedVerses(start, result, options) {
    var utils = window.CrossrefsUtils;
    if (!utils || !window.HighlightRankingData || !window.BibleHighlight) {
      throw new Error('Os dados necessários para ordenar os versículos citados não estão disponíveis.');
    }

    var weights = utils.normalizeWeights(options.weights);
    var weightsKey = weights.coloredWord + ':' + weights.divineTerm;
    if (!colorDensityByVerse || colorDensityWeightsKey !== weightsKey) {
      var ranking = window.HighlightRankingData.buildRecords(books, window.BibleHighlight);
      colorDensityByVerse = Object.create(null);
      colorDensityWeightsKey = weightsKey;
      ranking.records.forEach(function (record) {
        colorDensityByVerse[nodeKey(record.bookIdx, record.chapter, record.verse)] =
          utils.computeVerseDensity(record, weights);
      });
    }

    var sourceTexts = start.nodes.map(function (node) {
      return books[node.bookIdx].chapters[node.chapter - 1][node.verse - 1] || '';
    });
    var sourceWords = utils.buildSourceWordSet(sourceTexts);
    var strongSources = {
      hebrew: window.BDB_VERSE_STRONGS,
      greek: window.THAYER_VERSE_STRONGS,
      lxx: window.LXX_VERSE_STRONGS
    };
    var sourceStrongCodes = weights.strong > 0
      ? utils.buildSourceStrongSet(start.nodes, strongSources)
      : Object.create(null);

    result.references.forEach(function (item) {
      var densityTotal = {
        contentWordCount: 0,
        scorePerWord: 0,
        coloredWordsPerWord: 0,
        divineTermsPerWord: 0
      };
      var verseCount = 0;
      for (var verse = item.verseStart; verse <= item.verseEnd; verse++) {
        var density = colorDensityByVerse[nodeKey(item.bookIdx, item.chapter, verse)];
        if (!density) throw new Error('Não foi possível calcular a valorização de ' + item.reference + '.');
        densityTotal.contentWordCount += density.contentWordCount;
        densityTotal.scorePerWord += density.scorePerWord;
        densityTotal.coloredWordsPerWord += density.coloredWordsPerWord;
        densityTotal.divineTermsPerWord += density.divineTermsPerWord;
        verseCount++;
      }
      item.colorDensity = {
        contentWordCount: densityTotal.contentWordCount / verseCount,
        scorePerWord: densityTotal.scorePerWord / verseCount,
        coloredWordsPerWord: densityTotal.coloredWordsPerWord / verseCount,
        divineTermsPerWord: densityTotal.divineTermsPerWord / verseCount
      };
      var lexical = utils.computeTargetLexicalMetrics(
        sourceWords, sourceStrongCodes, item.bookIdx, item.chapter,
        item.verseStart, item.verseEnd, books, strongSources, weights
      );
      item.synonymMatchCount = lexical.synonymMatchCount;
      item.synonymPerWord = lexical.synonymPerWord;
      item.strongMatchCount = lexical.strongMatchCount;
      item.strongPerWord = lexical.strongPerWord;
      item.incomingCount = item.sources.length;
      item.weightedScore = utils.computeWeightedScore(item, weights);
      item.text = getReferenceText(item.bookIdx, item.chapter, item.verseStart, item.verseEnd);
    });

    window.CommentaryReferences.sortReferences(result.references, options.sort);
    return result;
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

    var utils = window.CrossrefsUtils;
    var weights = utils ? utils.normalizeWeights(options.weights) : {
      coloredWord: 1, divineTerm: 1, synonym: 1, strong: 1, incoming: 1
    };
    var strongSources = {
      hebrew: window.BDB_VERSE_STRONGS,
      greek: window.THAYER_VERSE_STRONGS,
      lxx: window.LXX_VERSE_STRONGS
    };
    var sourceTexts = [];
    start.nodes.forEach(function (node) {
      var chapter = books[node.bookIdx] && books[node.bookIdx].chapters[node.chapter - 1];
      if (chapter && chapter[node.verse - 1]) {
        sourceTexts.push(chapter[node.verse - 1]);
      }
    });
    var sourceContentWords = (utils && weights.synonym > 0)
      ? utils.buildSourceWordSet(sourceTexts)
      : Object.create(null);
    var sourceStrongCodes = (utils && weights.strong > 0)
      ? utils.buildSourceStrongSet(start.nodes, strongSources)
      : Object.create(null);

    var sourceColoredWords = Object.create(null);
    var weightsKey = weights.coloredWord + ':' + weights.divineTerm;
    if (options.priority === 'colored' || options.sort === 'colored') {
      if (!window.HighlightRankingData || !window.BibleHighlight) {
        throw new Error('O ranking de palavras coloridas não está disponível.');
      }
      if (!colorDensityByVerse || colorDensityWeightsKey !== weightsKey) {
        var ranking = window.HighlightRankingData.buildRecords(books, window.BibleHighlight);
        colorDensityByVerse = Object.create(null);
        colorDensityWeightsKey = weightsKey;
        ranking.records.forEach(function (record) {
          colorDensityByVerse[nodeKey(record.bookIdx, record.chapter, record.verse)] = utils
            ? utils.computeVerseDensity(record, weights)
            : (function () {
                var wordCount = record.text.split(/\s+/).filter(Boolean).length;
                var wordsPerPoint = wordCount ? 1 / wordCount : 0;
                return {
                  contentWordCount: wordCount,
                  scorePerWord: record.score * wordsPerPoint,
                  coloredWordsPerWord: record.coloredWords * wordsPerPoint,
                  divineTermsPerWord: record.divineTerms.length * wordsPerPoint
                };
              })();
        });
      }
      extractSourceColoredWords();
    }

    function averageColorDensity(bookIdx, chapter, verseStart, verseEnd) {
      if (!colorDensityByVerse) return null;
      var total = { contentWordCount: 0, scorePerWord: 0, coloredWordsPerWord: 0, divineTermsPerWord: 0 };
      var verseCount = 0;
      for (var verse = verseStart; verse <= verseEnd; verse++) {
        var density = colorDensityByVerse[nodeKey(bookIdx, chapter, verse)];
        if (!density) throw new Error('Não foi possível calcular a densidade colorida do intervalo.');
        total.contentWordCount += density.contentWordCount || 0;
        total.scorePerWord += density.scorePerWord;
        total.coloredWordsPerWord += density.coloredWordsPerWord;
        total.divineTermsPerWord += density.divineTermsPerWord;
        verseCount++;
      }
      if (!verseCount) throw new Error('O intervalo não contém versículos para calcular a densidade colorida.');
      return {
        contentWordCount: total.contentWordCount / verseCount,
        scorePerWord: total.scorePerWord / verseCount,
        coloredWordsPerWord: total.coloredWordsPerWord / verseCount,
        divineTermsPerWord: total.divineTermsPerWord / verseCount
      };
    }

    function compareColorDensity(a, b, aSynPerWord, bSynPerWord, aStrongPerWord, bStrongPerWord) {
      if (utils) return utils.compareColorDensity(a, b, aSynPerWord, bSynPerWord, aStrongPerWord, bStrongPerWord, weights);
      return b.scorePerWord - a.scorePerWord ||
        b.coloredWordsPerWord - a.coloredWordsPerWord ||
        b.divineTermsPerWord - a.divineTermsPerWord;
    }
    function extractSourceColoredWords() {
      for (var n = 0; n < start.nodes.length; n++) {
        var node = start.nodes[n];
        var chapter = books[node.bookIdx] && books[node.bookIdx].chapters[node.chapter - 1];
        if (!chapter) continue;
        var text = chapter[node.verse - 1] || '';
        var words = text.split(/\s+/).filter(Boolean);
        var spans = window.BibleHighlight.computeSpans(words);
        spans.forEach(function (style, idx) {
          if (style && words[idx]) {
            var normalized = window.BibleHighlight.stripAccents ?
              window.BibleHighlight.stripAccents(words[idx]).toLocaleLowerCase('pt') :
              words[idx].toLocaleLowerCase('pt');
            sourceColoredWords[normalized] = true;
          }
        });
      }
    }

    function countMatchingColoredWords(text) {
      if (!Object.keys(sourceColoredWords).length) return 0;
      var words = text.split(/\s+/).filter(Boolean);
      var spans = window.BibleHighlight.computeSpans(words);
      var matches = 0;
      spans.forEach(function (style, idx) {
        if (style && words[idx]) {
          var normalized = window.BibleHighlight.stripAccents ?
            window.BibleHighlight.stripAccents(words[idx]).toLocaleLowerCase('pt') :
            words[idx].toLocaleLowerCase('pt');
          if (sourceColoredWords[normalized]) matches++;
        }
      });
      return matches;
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

    var startBookSet = Object.create(null);
    start.nodes.forEach(function (node) { startBookSet[node.bookIdx] = true; });

    function targetAllowed(target) {
      var bookIdx = target[0];
      if (options.testament === 'old' && bookIdx >= 39) return false;
      if (options.testament === 'new' && bookIdx < 39) return false;
      if (options.scope === 'same' && !startBookSet[bookIdx]) return false;
      if (options.scope === 'other' && startBookSet[bookIdx]) return false;
      if (options.scope === 'selected' && !options.scopeBooks[bookIdx]) return false;
      if (!options.includeRanges && target[2] !== target[3]) return false;
      return true;
    }

    function compareConnections(a, b) {
      if (options.priority === 'colored') {
        return compareColorDensity(
          a.colorDensity, b.colorDensity,
          a.synonymPerWord, b.synonymPerWord,
          a.strongPerWord, b.strongPerWord
        ) ||
          a.ref[0] - b.ref[0] || a.ref[1] - b.ref[1] || a.ref[2] - b.ref[2] ||
          a.index - b.index;
      }
      if (options.priority === 'connected') {
        return b.outgoing - a.outgoing ||
          b.strongPerWord - a.strongPerWord ||
          b.synonymPerWord - a.synonymPerWord;
      }
      if (options.priority === 'sparse') {
        return a.outgoing - b.outgoing ||
          b.strongPerWord - a.strongPerWord ||
          b.synonymPerWord - a.synonymPerWord;
      }
      return (b.strongPerWord * weights.strong + b.synonymPerWord * weights.synonym) -
        (a.strongPerWord * weights.strong + a.synonymPerWord * weights.synonym) ||
        a.index - b.index;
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
        var targetText = getReferenceText(target[0], target[1], target[2], target[3]);
        var lexical = utils
          ? utils.computeTargetLexicalMetrics(
              sourceContentWords, sourceStrongCodes,
              target[0], target[1], target[2], target[3],
              books, strongSources, weights
            )
          : {
              synonymMatchCount: 0, synonymPairs: [], synonymPerWord: 0,
              strongMatchCount: 0, strongCodes: [], strongPerWord: 0
            };
        targets.push({
          ref: target,
          text: targetText,
          outgoing: outgoing,
          colorDensity: averageColorDensity(target[0], target[1], target[2], target[3]),
          sourceMatchCount: (options.priority === 'colored' || options.sort === 'colored') ? countMatchingColoredWords(targetText) : 0,
          synonymMatchCount: lexical.synonymMatchCount,
          synonymPairs: lexical.synonymPairs,
          synonymPerWord: lexical.synonymPerWord,
          strongMatchCount: lexical.strongMatchCount,
          strongCodes: lexical.strongCodes,
          strongPerWord: lexical.strongPerWord,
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
            text: targetItem.text,
            bookIdx: target[0],
            chapter: target[1],
            verseStart: target[2],
            verseEnd: target[3],
            outgoingCount: targetItem.outgoing,
            colorDensity: targetItem.colorDensity,
            sourceMatchCount: targetItem.sourceMatchCount,
            synonymMatchCount: targetItem.synonymMatchCount,
            synonymPairs: targetItem.synonymPairs,
            synonymPerWord: targetItem.synonymPerWord,
            strongMatchCount: targetItem.strongMatchCount,
            strongCodes: targetItem.strongCodes,
            strongPerWord: targetItem.strongPerWord,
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
          sourceMatchCount: item.sourceMatchCount,
          synonymMatchCount: item.synonymMatchCount,
          synonymPairs: item.synonymPairs,
          synonymPerWord: item.synonymPerWord,
          strongMatchCount: item.strongMatchCount,
          strongCodes: item.strongCodes,
          strongPerWord: item.strongPerWord,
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
        if (a.colorDensity && b.colorDensity) {
          var densityCompare = compareColorDensity(
            a.colorDensity, b.colorDensity,
            a.synonymPerWord, b.synonymPerWord,
            a.strongPerWord, b.strongPerWord
          );
          if (densityCompare !== 0) return densityCompare;
        }
        return canonical(a, b);
      }
      if (options.sort === 'closest') return a.depth - b.depth || b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord || b.incomingCount - a.incomingCount || canonical(a, b);
      if (options.sort === 'incoming') return b.incomingCount - a.incomingCount || b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord || a.depth - b.depth || canonical(a, b);
      if (options.sort === 'outgoing') return b.outgoingCount - a.outgoingCount || b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord || a.depth - b.depth || canonical(a, b);
      if (options.sort === 'canonical') return canonical(a, b);
      var aRelevance = utils
        ? utils.computeRelevanceScore(a, weights)
        : (a.incomingCount + (a.synonymPerWord || 0) + (a.strongPerWord || 0));
      var bRelevance = utils
        ? utils.computeRelevanceScore(b, weights)
        : (b.incomingCount + (b.synonymPerWord || 0) + (b.strongPerWord || 0));
      return bRelevance - aRelevance || b.strongPerWord - a.strongPerWord ||
        b.synonymPerWord - a.synonymPerWord || b.outgoingCount - a.outgoingCount ||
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

  function renderCommentaryReferences(result, included) {
    currentCommentaryReferences = result ? result.references : [];
    els.commentaryList.replaceChildren();
    els.commentaryResults.classList.toggle('d-none', !included);
    if (!included) return;

    els.commentarySummary.textContent = result && result.error
      ? 'Não foi possível carregar os comentários: ' + result.error
      : currentCommentaryReferences.length
      ? currentCommentaryReferences.length + ' referências únicas encontradas até ao nível ' +
        result.maxDepthReached + (result.truncated ? ' (limite atingido).' : '.')
      : 'Não foram encontradas referências nos comentários para esta exploração.';

    currentCommentaryReferences.forEach(function (item) {
      var li = document.createElement('li');
      var heading = document.createElement('div');
      heading.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var name = document.createElement('strong');
      name.className = 'reference-name';
      name.textContent = item.reference;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = 'nível ' + item.depth + ' · citado em ' + item.sources.join(', ') +
        ' · pontuação ponderada: ' +
        item.weightedScore.toLocaleString('pt', { maximumFractionDigits: 3 }) +
        ' · ' + item.incomingCount + (item.incomingCount === 1 ? ' ligação na rede' : ' ligações na rede');
      heading.appendChild(name);
      heading.appendChild(level);
      var verseText = document.createElement('p');
      verseText.className = 'reference-text mb-1';
      verseText.textContent = item.text || 'Texto indisponível nesta tradução.';
      li.appendChild(heading);
      li.appendChild(verseText);
      var link = document.createElement('a');
      link.className = 'small';
      link.href = 'commentary.html?book=' + encodeURIComponent(window.COMMENTARY_BOOK_IDS[item.bookIdx]) +
        '&chapter=' + item.chapter + '&verse=' + item.verseStart;
      link.textContent = 'Ver comentário';
      li.appendChild(link);
      els.commentaryList.appendChild(li);
    });

    if (!currentCommentaryReferences.length && !(result && result.error)) {
      var empty = document.createElement('li');
      empty.textContent = 'Não foram encontradas referências citadas no comentário adventista.';
      els.commentaryList.appendChild(empty);
    }
  }

  function createEvidenceViewer(item, collectionParam, label) {
    var details = document.createElement('details');
    details.className = 'prophecy-evidence';
    var summary = document.createElement('summary');
    summary.textContent = label + ' (' + item.evidenceCount + ')';
    details.appendChild(summary);
    var entry = document.createElement('div');
    entry.className = 'prophecy-evidence-entry';
    var source = document.createElement('a');
    var excerpt = document.createElement('p');
    excerpt.className = 'mb-0 mt-1';
    entry.appendChild(source);
    entry.appendChild(excerpt);
    details.appendChild(entry);
    var controls = document.createElement('div');
    controls.className = 'd-flex flex-wrap align-items-center gap-2 mt-2';
    var previous = document.createElement('button');
    previous.type = 'button';
    previous.className = 'btn btn-outline-secondary btn-sm';
    previous.textContent = 'Ocorrência anterior';
    var position = document.createElement('span');
    position.className = 'small';
    position.setAttribute('role', 'status');
    position.setAttribute('aria-live', 'polite');
    var next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn btn-outline-secondary btn-sm';
    next.textContent = 'Ocorrência seguinte';
    controls.appendChild(previous);
    controls.appendChild(position);
    controls.appendChild(next);
    details.appendChild(controls);
    var index = 0;
    function showEvidence() {
      var evidence = item.evidence[index];
      details.dataset.evidenceIndex = String(index);
      source.href = 'study-library.html?' +
        (collectionParam ? 'collection=' + encodeURIComponent(collectionParam) + '&' : '') +
        'studyBook=' + encodeURIComponent(evidence.bookId) + '&sourceLine=' + evidence.line;
      source.textContent = evidence.bookTitle + ' · ' + evidence.sectionTitle + ' · linha ' + (evidence.line + 1);
      excerpt.textContent = evidence.excerpt;
      position.textContent = 'Ocorrência ' + (index + 1) + ' de ' + item.evidence.length +
        (item.evidenceCount > item.evidence.length ? ' disponíveis · ' + item.evidenceCount + ' encontradas' : '');
      previous.disabled = index === 0;
      next.disabled = index === item.evidence.length - 1;
    }
    previous.addEventListener('click', function () { if (index > 0) { index--; showEvidence(); } });
    next.addEventListener('click', function () { if (index + 1 < item.evidence.length) { index++; showEvidence(); } });
    showEvidence();
    return details;
  }

  function renderProphecyReferences(result, included) {
    currentProphecyReferences = result ? result.references : [];
    els.prophecyList.replaceChildren();
    els.prophecyResults.classList.toggle('d-none', !included);
    if (!included) return;

    els.prophecySummary.textContent = result && result.error
      ? 'Não foi possível carregar os livros: ' + result.error
      : currentProphecyReferences.length
        ? currentProphecyReferences.length + ' referências únicas encontradas até ao nível ' +
          result.maxDepthReached + (result.truncated ? ' (limite atingido).' : '.')
        : 'Não foram encontradas referências nos livros selecionados para esta exploração.';

    currentProphecyReferences.forEach(function (item) {
      var li = document.createElement('li');
      var heading = document.createElement('div');
      heading.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var name = document.createElement('strong');
      name.className = 'reference-name';
      name.textContent = item.reference;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = 'nível ' + item.depth + ' · citado a partir de ' + item.sources.join(', ') +
        ' · pontuação ponderada: ' +
        item.weightedScore.toLocaleString('pt', { maximumFractionDigits: 3 }) +
        ' · ' + item.incomingCount + (item.incomingCount === 1 ? ' ligação na rede' : ' ligações na rede');
      heading.appendChild(name);
      heading.appendChild(level);

      var verseText = document.createElement('p');
      verseText.className = 'reference-text mb-2';
      verseText.textContent = item.text || 'Texto indisponível nesta tradução.';
      li.appendChild(heading);
      li.appendChild(verseText);

      if (item.evidence.length) {
        li.appendChild(createEvidenceViewer(item, 'prophecy', 'Ver ocorrências no Espírito de Profecia'));
      }

      els.prophecyList.appendChild(li);
    });

    if (!currentProphecyReferences.length && !(result && result.error)) {
      var empty = document.createElement('li');
      empty.textContent = 'Não foram encontradas referências citadas nos livros do Espírito de Profecia.';
      els.prophecyList.appendChild(empty);
    }
  }

  function renderThompsonReferences(result, included) {
    currentThompsonReferences = result && !result.error ? result.references : [];
    els.thompsonList.replaceChildren();
    els.thompsonResults.classList.toggle('d-none', !included);
    if (!included) return;

    els.thompsonSummary.textContent = result && result.error
      ? 'Não foi possível carregar a Cadeia Thompson: ' + result.error
      : currentThompsonReferences.length
        ? currentThompsonReferences.length + ' referências únicas encontradas até ao nível ' +
          result.maxDepthReached + (result.truncated ? ' (limite atingido).' : '.')
        : 'Não foram encontradas referências na Cadeia Thompson para esta exploração.';

    currentThompsonReferences.forEach(function (item) {
      var li = document.createElement('li');
      var heading = document.createElement('div');
      heading.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var name = document.createElement('strong');
      name.className = 'reference-name';
      name.textContent = item.reference;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = 'nível ' + item.depth +
        ' · tópico: ' + (item.topics || []).slice(0, 2).join('; ') +
        ' · a partir de ' + item.sources.join(', ') +
        ' · pontuação ponderada: ' +
        item.weightedScore.toLocaleString('pt', { maximumFractionDigits: 3 });
      heading.appendChild(name);
      heading.appendChild(level);
      var verseText = document.createElement('p');
      verseText.className = 'reference-text mb-1';
      verseText.textContent = item.text || 'Texto indisponível nesta tradução.';
      li.appendChild(heading);
      li.appendChild(verseText);
      var link = document.createElement('a');
      link.className = 'small';
      link.href = 'tcr-chain.html';
      link.textContent = 'Abrir na Cadeia Thompson';
      li.appendChild(link);
      els.thompsonList.appendChild(li);
    });

    if (!currentThompsonReferences.length && !(result && result.error)) {
      var empty = document.createElement('li');
      empty.textContent = 'Não foram encontradas referências na Cadeia Thompson.';
      els.thompsonList.appendChild(empty);
    }
  }

  function renderCollectionReferences(result, included, targetArrSetter, listEl, sectionEl, summaryEl,
      collectionParam, emptyLabel) {
    var refs = result && !result.error ? result.references : [];
    targetArrSetter(refs);
    listEl.replaceChildren();
    sectionEl.classList.toggle('d-none', !included);
    if (!included) return;

    summaryEl.textContent = result && result.error
      ? 'Não foi possível carregar: ' + result.error
      : refs.length
        ? refs.length + ' referências únicas encontradas até ao nível ' +
          result.maxDepthReached + (result.truncated ? ' (limite atingido).' : '.')
        : emptyLabel;

    refs.forEach(function (item) {
      var li = document.createElement('li');
      var heading = document.createElement('div');
      heading.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var name = document.createElement('strong');
      name.className = 'reference-name';
      name.textContent = item.reference;
      var level = document.createElement('span');
      level.className = 'reference-level';
      level.textContent = 'nível ' + item.depth + ' · citado a partir de ' + item.sources.join(', ') +
        ' · pontuação ponderada: ' +
        item.weightedScore.toLocaleString('pt', { maximumFractionDigits: 3 }) +
        ' · ' + item.incomingCount + (item.incomingCount === 1 ? ' ligação na rede' : ' ligações na rede');
      heading.appendChild(name);
      heading.appendChild(level);

      var verseText = document.createElement('p');
      verseText.className = 'reference-text mb-2';
      verseText.textContent = item.text || 'Texto indisponível nesta tradução.';
      li.appendChild(heading);
      li.appendChild(verseText);

      if (item.evidence && item.evidence.length) {
        li.appendChild(createEvidenceViewer(item, collectionParam, 'Ver ocorrências'));
      }

      listEl.appendChild(li);
    });

    if (!refs.length && !(result && result.error)) {
      var empty = document.createElement('li');
      empty.textContent = emptyLabel;
      listEl.appendChild(empty);
    }
  }

  function render(result, source, start, includeDa, options, extras) {
    extras = extras || {};
    var includeTsk = !!result;
    var includeCommentary = !!extras.includeCommentary;
    var includeProphecy = !!extras.includeProphecy;
    var includeThompson = !!extras.includeThompson;
    var includeStudyBooks = !!extras.includeStudyBooks;
    var includeMagazines = !!extras.includeMagazines;
    var includeDissertations = !!extras.includeDissertations;
    var includeYoutube = !!extras.includeYoutube;

    currentStart = start;
    currentReferences = includeTsk ? result.references : [];
    currentCommentaryOnlyExport = !includeTsk && includeCommentary && !includeProphecy;
    currentProphecyOnlyExport = !includeTsk && includeProphecy && !includeCommentary;
    els.heading.textContent = includeTsk ? 'Referências cruzadas' : 'Resultados da pesquisa';
    els.summary.classList.toggle('d-none', !includeTsk);
    els.list.classList.toggle('d-none', !includeTsk);
    els.markTools.classList.toggle('d-none', !includeTsk);
    els.saveAllMemo.classList.toggle('d-none', !includeTsk);
    els.copyReferences.innerHTML = '<i class="bi bi-link-45deg" aria-hidden="true"></i> Copiar só referências';
    els.list.innerHTML = '';
    renderThompsonReferences(extras.thompsonResult, includeThompson);
    renderCommentaryReferences(extras.commentaryResult, includeCommentary);
    renderProphecyReferences(extras.prophecyResult, includeProphecy);
    renderCollectionReferences(extras.studyBooksResult, includeStudyBooks,
      function (r) { currentStudyBooksReferences = r; },
      els.studyBooksList, els.studyBooksResults, els.studyBooksSummary,
      '', 'Não foram encontradas referências nos livros de estudo para esta exploração.');
    renderCollectionReferences(extras.magazinesResult, includeMagazines,
      function (r) { currentMagazinesReferences = r; },
      els.magazinesList, els.magazinesResults, els.magazinesSummary,
      'magazine', 'Não foram encontradas referências nas revistas para esta exploração.');
    renderCollectionReferences(extras.dissertationsResult, includeDissertations,
      function (r) { currentDissertationsReferences = r; },
      els.dissertationsList, els.dissertationsResults, els.dissertationsSummary,
      'dissertation', 'Não foram encontradas referências nas dissertações para esta exploração.');
    renderCollectionReferences(extras.youtubeResult, includeYoutube,
      function (r) { currentYoutubeReferences = r; },
      els.youtubeList, els.youtubeResults, els.youtubeSummary,
      'youtube', 'Não foram encontradas referências no YouTube para esta exploração.');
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
        var displayScore = window.CrossrefsUtils
          ? window.CrossrefsUtils.effectiveColoredScore(
              item.colorDensity, item.synonymPerWord, item.strongPerWord, options.weights
            )
          : item.colorDensity.scorePerWord;
        level.textContent += ' · densidade ponderada: ' +
          displayScore.toLocaleString('pt', { maximumFractionDigits: 3 }) +
          ' pontos/palavra';
      }
      if (item.synonymMatchCount > 0) {
        var previewPairs = (item.synonymPairs || []).slice(0, 3).map(function (pair) {
          return pair.source + '↔' + pair.target;
        }).join(', ');
        level.textContent += ' · ' + item.synonymMatchCount +
          (item.synonymMatchCount === 1 ? ' sinónimo' : ' sinónimos') +
          ' (' + item.synonymPerWord.toLocaleString('pt', { maximumFractionDigits: 3 }) + '/pal.' +
          (previewPairs ? ': ' + previewPairs : '') + ')';
      }
      if (item.strongMatchCount > 0) {
        var previewStrongs = (item.strongCodes || []).slice(0, 4).join(', ');
        level.textContent += ' · ' + item.strongMatchCount +
          (item.strongMatchCount === 1 ? ' Strong' : ' Strongs') +
          ' (' + item.strongPerWord.toLocaleString('pt', { maximumFractionDigits: 3 }) + '/pal.' +
          (previewStrongs ? ': ' + previewStrongs : '') + ')';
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
    if (includeDa) renderDaReferences(start, result || { references: [] });
    els.results.classList.remove('d-none');
    if (includeTsk) {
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
    }
    if (includeTsk && !currentReferences.length) {
      var li = document.createElement('li');
      li.textContent = 'Não foram encontradas referências com estes parâmetros.';
      els.list.appendChild(li);
    }
    var errors = [
      extras.thompsonResult && extras.thompsonResult.error ? 'Cadeia Thompson: ' + extras.thompsonResult.error : '',
      extras.commentaryResult && extras.commentaryResult.error ? 'Comentário: ' + extras.commentaryResult.error : '',
      extras.prophecyResult && extras.prophecyResult.error ? 'Espírito de Profecia: ' + extras.prophecyResult.error : '',
      extras.studyBooksResult && extras.studyBooksResult.error ? 'Livros de estudo: ' + extras.studyBooksResult.error : '',
      extras.magazinesResult && extras.magazinesResult.error ? 'Revistas: ' + extras.magazinesResult.error : '',
      extras.dissertationsResult && extras.dissertationsResult.error ? 'Dissertações: ' + extras.dissertationsResult.error : '',
      extras.youtubeResult && extras.youtubeResult.error ? 'YouTube: ' + extras.youtubeResult.error : ''
    ].filter(Boolean);
    var anyTruncated = (includeTsk && result.truncated) ||
      (extras.thompsonResult && extras.thompsonResult.truncated) ||
      (extras.commentaryResult && extras.commentaryResult.truncated) ||
      (extras.prophecyResult && extras.prophecyResult.truncated) ||
      (extras.studyBooksResult && extras.studyBooksResult.truncated) ||
      (extras.magazinesResult && extras.magazinesResult.truncated) ||
      (extras.dissertationsResult && extras.dissertationsResult.truncated) ||
      (extras.youtubeResult && extras.youtubeResult.truncated);
    if (errors.length) {
      showStatus('Algumas fontes tiveram erros: ' + errors.join(' · '), 'danger');
    } else if (anyTruncated) {
      showStatus('A exploração atingiu o limite de ' + options.totalLimit +
        ' referências/ligações numa ou mais fontes. Aumente o limite para continuar.', 'warning');
    } else {
      showStatus('Exploração concluída.', 'success');
    }
  }

  function referencesForExport(references, limit) {
    return limit === null ? references : references.slice(0, limit);
  }

  function getExportLimit() {
    var value = els.exportLimit.value.trim();
    if (!value) return null;
    var limit = Number(value);
    if (!Number.isSafeInteger(limit) || limit < 1) {
      showStatus('Indique um número inteiro maior do que zero para limitar a exportação.', 'warning');
      return false;
    }
    return limit;
  }

  function formatCollectionExportLines(title, list, limit) {
    if (!list.length) return [];
    var out = [title];
    referencesForExport(list, limit).forEach(function (item) {
      var evidence = (item.evidence || []).map(function (entry) {
        return entry.bookTitle + ' · ' + entry.sectionTitle + ' · linha ' +
          (entry.line + 1) + '\n' + entry.excerpt;
      });
      out.push(item.reference + ' (nível ' + item.depth + '; citado a partir de ' +
        item.sources.join(', ') + ')' + (item.text ? '\n' + item.text : '') +
        (evidence.length ? '\n' + evidence.join('\n\n') : ''));
    });
    return out;
  }

  function referenceLines(limit) {
    var lines = referencesForExport(currentReferences, limit).map(function (item) {
      return item.reference + ' (nível ' + item.depth + '; ligação a partir de ' + item.from + ')' +
        (item.text ? '\n' + item.text : '');
    });
    if (currentThompsonReferences.length) {
      lines.push('CADEIA DE VERSÍCULOS THOMPSON');
      referencesForExport(currentThompsonReferences, limit).forEach(function (item) {
        lines.push(item.reference + ' (nível ' + item.depth + '; tópico: ' + (item.topics || []).join('; ') + ')' +
          (item.text ? '\n' + item.text : ''));
      });
    }
    if (currentCommentaryReferences.length) {
      lines.push('COMENTÁRIO BÍBLICO ADVENTISTA');
      referencesForExport(currentCommentaryReferences, limit).forEach(function (item) {
        lines.push(item.reference + ' (nível ' + item.depth + '; citado em ' + item.sources.join(', ') + ')' +
          (item.text ? '\n' + item.text : ''));
      });
    }
    lines = lines
      .concat(formatCollectionExportLines('ESPÍRITO DE PROFECIA', currentProphecyReferences, limit))
      .concat(formatCollectionExportLines('LIVROS DE ESTUDO', currentStudyBooksReferences, limit))
      .concat(formatCollectionExportLines('REVISTAS', currentMagazinesReferences, limit))
      .concat(formatCollectionExportLines('DISSERTAÇÕES', currentDissertationsReferences, limit))
      .concat(formatCollectionExportLines('YOUTUBE', currentYoutubeReferences, limit));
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

  function referenceOnlyLines(limit) {
    var extraRefs = []
      .concat(currentThompsonReferences)
      .concat(currentCommentaryReferences)
      .concat(currentProphecyReferences)
      .concat(currentStudyBooksReferences)
      .concat(currentMagazinesReferences)
      .concat(currentDissertationsReferences)
      .concat(currentYoutubeReferences);
    return window.CommentaryReferences.exportReferences(
      referencesForExport(currentReferences, limit),
      referencesForExport(extraRefs, limit),
      !currentReferences.length && extraRefs.length > 0,
      limit
    );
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

  function readUiWeights() {
    var raw = {
      coloredWord: document.getElementById('weightColoredInput').value,
      divineTerm: document.getElementById('weightDivineInput').value,
      synonym: document.getElementById('weightSynonymInput').value,
      strong: document.getElementById('weightStrongInput').value,
      incoming: document.getElementById('weightIncomingInput').value
    };
    return window.CrossrefsUtils ? window.CrossrefsUtils.normalizeWeights(raw) : raw;
  }

  function applyWeightsToInputs(weights) {
    var w = window.CrossrefsUtils ? window.CrossrefsUtils.normalizeWeights(weights) : weights;
    document.getElementById('weightColoredInput').value = w.coloredWord;
    document.getElementById('weightDivineInput').value = w.divineTerm;
    document.getElementById('weightSynonymInput').value = w.synonym;
    document.getElementById('weightStrongInput').value = w.strong;
    document.getElementById('weightIncomingInput').value = w.incoming;
  }

  function loadSavedWeights() {
    try {
      var saved = window.localStorage.getItem(weightsStorageKey);
      if (saved) applyWeightsToInputs(JSON.parse(saved));
    } catch (e) { /* ignore storage errors */ }
  }

  function saveUiWeights() {
    try {
      window.localStorage.setItem(weightsStorageKey, JSON.stringify(readUiWeights()));
    } catch (e) { /* ignore storage errors */ }
  }

  function captureFormState() {
    var fields = {};
    els.form.querySelectorAll('input[id], select[id], textarea[id]').forEach(function (field) {
      fields[field.id] = field.type === 'checkbox' || field.type === 'radio' ? field.checked : field.value;
    });
    return {
      fields: fields,
      ranges: selectedRanges.slice(),
      prophecy: Array.prototype.map.call(els.prophecyBooksList.querySelectorAll('input'), function (input) { return input.checked; }),
      scopes: Array.prototype.map.call(els.scopeOptions.querySelectorAll('input'), function (input) { return input.checked; })
    };
  }

  function applyFormState(saved) {
    var fields = saved.fields;
    function setField(id) {
      var field = document.getElementById(id);
      if (!field || !Object.prototype.hasOwnProperty.call(fields, id)) return;
      if (field.type === 'checkbox' || field.type === 'radio') field.checked = fields[id];
      else field.value = fields[id];
    }
    setField('bookSelect');
    populateChapters();
    setField('chapterSelect');
    populateVerses();
    setField('verseSelect');
    populateEndChapters();
    setField('endChapterSelect');
    populateEndVerses();
    Object.keys(fields).forEach(setField);
    selectedRanges = saved.ranges || [];
    [els.prophecyBooksList, els.scopeOptions].forEach(function (container, index) {
      var checks = index ? saved.scopes : saved.prophecy;
      container.querySelectorAll('input').forEach(function (input, i) { input.checked = !!checks[i]; });
    });
    renderSelectedRanges();
    updateRangeControls();
    updateScopeSelection();
    updateProphecyBookSummary();
    filterScopeOptions();
    filterProphecyBooks();
    els.prophecyBooksOptions.classList.toggle('d-none', !els.includeProphecy.checked);
  }

  function onSubmit(event) {
    event.preventDefault();
    var depth = Number(document.getElementById('depthInput').value);
    var totalLimit = Number(document.getElementById('totalLimitInput').value);
    var perVerseLimit = Number(document.getElementById('perVerseLimitInput').value);
    if (!els.form.reportValidity()) return;
    var includeTsk = els.includeTsk.checked;
    var includeThompson = els.includeThompson.checked;
    var includeCommentary = els.includeCommentary.checked;
    var includeProphecy = els.includeProphecy.checked;
    var includeStudyBooks = els.includeStudyBooks.checked;
    var includeMagazines = els.includeMagazines.checked;
    var includeDissertations = els.includeDissertations.checked;
    var includeYoutube = els.includeYoutube.checked;
    var includeDa = els.includeDa.checked;
    if (!includeTsk && !includeThompson && !includeCommentary && !includeProphecy &&
        !includeStudyBooks && !includeMagazines && !includeDissertations && !includeYoutube && !includeDa) {
      showStatus('Selecione pelo menos uma fonte de referências.', 'warning');
      return;
    }
    var scopeSelection = selectedScopeBooks();
    var scope = els.scope.value;
    if ((includeTsk || includeThompson) && scope === 'selected' && !scopeSelection.count) {
      showStatus('Selecione pelo menos um grupo ou livro, ou escolha outro âmbito de livros.', 'warning');
      return;
    }
    var selectedBooks = includeProphecy ? selectedProphecyBooks() : [];
    if (includeProphecy && !selectedBooks.length) {
      showStatus('Selecione pelo menos um livro do Espírito de Profecia.', 'warning');
      return;
    }
    var start;
    if (selectedRanges.length) {
      var multiNodes = window.CrossrefsUtils
        ? window.CrossrefsUtils.expandPassagesToNodes(selectedRanges, books)
        : [];
      if (!multiNodes.length) {
        showStatus('Os intervalos selecionados não contêm versículos válidos.', 'warning');
        return;
      }
      var firstRange = selectedRanges[0];
      start = {
        bookIdx: firstRange.bookIdx,
        chapter: firstRange.chapter,
        verse: firstRange.verse,
        endChapter: firstRange.endChapter,
        endVerse: firstRange.endVerse,
        wholeChapter: false,
        nodes: multiNodes,
        reference: selectedRanges.map(formatSelectionReference).join('; ')
      };
    } else {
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
      start = {
        bookIdx: bookIdx,
        chapter: chapter,
        verse: verse,
        endChapter: endChapter,
        endVerse: endVerse,
        wholeChapter: els.wholeChapter.checked,
        nodes: nodes
      };
      start.reference = formatSelectionReference(start);
    }

    var weights = readUiWeights();
    saveUiWeights();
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
      includeRanges: document.getElementById('includeRangesCheck').checked,
      weights: weights
    };
    lastSearchState = captureFormState();

    els.button.disabled = true;
    els.button.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> A carregar referências…';
    showStatus('A carregar as fontes selecionadas…', 'info');
    var groups = [];
    if (includeTsk || includeDa) groups.push('tsk');
    if (includeThompson) groups.push('tcr');
    if (includeDa) groups.push('egw', 'da_pages');
    if (weights.strong > 0) {
      groups = groups.concat(['hebrew_refs', 'greek_refs', 'lxx_refs']);
    }
    var loadPromise = groups.length ? window.DataLoader.loadMany(groups) : Promise.resolve(true);
    loadPromise.then(function (loaded) {
      if ((includeTsk || includeThompson || includeDa) && !loaded) {
        els.button.disabled = false;
        els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar referências';
        showStatus(includeDa
          ? 'Faltam dados locais: instale um índice EGW autorizado em data/egw_index.js e gere o mapa com python build_da_pages.py. O PDF en_DA.pdf deve estar em Downloads.'
          : 'Não foi possível carregar os dados bíblicos pedidos. Verifique a ligação ao servidor e tente novamente.', 'danger');
        return;
      }
      function safeRank(promise) {
        return promise.then(function (res) {
          return rankReferencedVerses(start, res, options);
        }).catch(function (error) {
          return { references: [], error: error.message || 'erro desconhecido' };
        });
      }
      try {
        var result = includeTsk ? explore(start, options) : null;
        var thompsonPromise = includeThompson
          ? safeRank(Promise.resolve().then(function () {
              return collectThompsonReferences(start, depth, totalLimit, options);
            }))
          : Promise.resolve(null);
        var commentaryPromise = includeCommentary
          ? safeRank(collectCommentaryReferences(start, depth, totalLimit))
          : Promise.resolve(null);
        var prophecyPromise = includeProphecy
          ? safeRank(collectProphecyReferences(start, depth, totalLimit, selectedBooks))
          : Promise.resolve(null);
        var studyBooksPromise = includeStudyBooks
          ? safeRank(collectCollectionReferences(start, depth, totalLimit, 'studyBooks', 'livros de estudo'))
          : Promise.resolve(null);
        var magazinesPromise = includeMagazines
          ? safeRank(collectCollectionReferences(start, depth, totalLimit, 'magazines', 'revistas'))
          : Promise.resolve(null);
        var dissertationsPromise = includeDissertations
          ? safeRank(collectCollectionReferences(start, depth, totalLimit, 'dissertations', 'dissertações'))
          : Promise.resolve(null);
        var youtubePromise = includeYoutube
          ? safeRank(collectCollectionReferences(start, depth, totalLimit, 'youtube', 'vídeos do YouTube'))
          : Promise.resolve(null);
        Promise.all([
          thompsonPromise,
          commentaryPromise,
          prophecyPromise,
          studyBooksPromise,
          magazinesPromise,
          dissertationsPromise,
          youtubePromise
        ]).then(function (extras) {
          els.button.disabled = false;
          els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar referências';
          render(result, start.reference, start, includeDa, options, {
            includeThompson: includeThompson,
            thompsonResult: extras[0],
            includeCommentary: includeCommentary,
            commentaryResult: extras[1],
            includeProphecy: includeProphecy,
            prophecyResult: extras[2],
            includeStudyBooks: includeStudyBooks,
            studyBooksResult: extras[3],
            includeMagazines: includeMagazines,
            magazinesResult: extras[4],
            includeDissertations: includeDissertations,
            dissertationsResult: extras[5],
            includeYoutube: includeYoutube,
            youtubeResult: extras[6]
          });
          if (historyEvidence) {
            els.results.querySelectorAll('details.prophecy-evidence').forEach(function (details, index) {
              var saved = historyEvidence[index];
              if (!saved) return;
              details.open = saved.open;
              var next = details.querySelectorAll('button')[1];
              for (var i = 0; i < saved.index && !next.disabled; i++) next.click();
            });
            historyEvidence = null;
          }
          if (historyScroll !== null) {
            var scroll = historyScroll;
            historyScroll = null;
            requestAnimationFrame(function () { window.scrollTo(0, scroll); });
          }
        });
      } catch (error) {
        els.button.disabled = false;
        els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar referências';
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
  els.endVerse.addEventListener('change', updateRangeSummary);
  els.wholeChapter.addEventListener('change', updateRangeControls);
  var quickRefInput = document.getElementById('quickRefInput');
  var applyQuickRefButton = document.getElementById('applyQuickRefButton');
  var addRangeButton = document.getElementById('addRangeButton');
  var clearRangesButton = document.getElementById('clearRangesButton');
  function handleQuickRefApply() {
    if (!quickRefInput || !window.CrossrefsUtils) return;
    var parsedList = window.CrossrefsUtils.parseMultiplePassages(quickRefInput.value, books);
    if (!parsedList || !parsedList.length) {
      showStatus('Não foi possível interpretar a referência. Use formatos como "João 3:16-18; Romanos 8:28-30" ou "Salmos 23".', 'warning');
      return;
    }
    if (parsedList.length === 1) {
      selectedRanges = [];
      renderSelectedRanges();
      applyParsedPassage(parsedList[0]);
    } else {
      selectedRanges = parsedList;
      applyParsedPassage(parsedList[0]);
      renderSelectedRanges();
      updateRangeSummary();
    }
    els.status.className = 'alert d-none';
  }
  if (addRangeButton) {
    addRangeButton.addEventListener('click', function () {
      var range = currentDropdownRange();
      if (range.endChapter < range.chapter || (range.endChapter === range.chapter && range.endVerse < range.verse)) {
        showStatus('O fim do intervalo deve ser igual ou posterior ao início.', 'warning');
        return;
      }
      var label = formatSelectionReference(range);
      var duplicate = selectedRanges.some(function (existing) {
        return formatSelectionReference(existing) === label;
      });
      if (!duplicate) {
        selectedRanges.push(range);
        renderSelectedRanges();
        updateRangeSummary();
      }
    });
  }
  if (clearRangesButton) {
    clearRangesButton.addEventListener('click', function () {
      selectedRanges = [];
      renderSelectedRanges();
      updateRangeSummary();
    });
  }
  if (applyQuickRefButton) {
    applyQuickRefButton.addEventListener('click', handleQuickRefApply);
  }
  if (quickRefInput) {
    quickRefInput.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleQuickRefApply();
      }
    });
  }
  ['weightColoredInput', 'weightDivineInput', 'weightSynonymInput', 'weightStrongInput', 'weightIncomingInput'].forEach(function (id) {
    var input = document.getElementById(id);
    if (input) input.addEventListener('change', saveUiWeights);
  });
  var resetWeightsBtn = document.getElementById('resetWeightsButton');
  if (resetWeightsBtn) {
    resetWeightsBtn.addEventListener('click', function () {
      if (window.CrossrefsUtils) applyWeightsToInputs(window.CrossrefsUtils.DEFAULT_WEIGHTS);
      saveUiWeights();
    });
  }
  loadSavedWeights();
  els.form.addEventListener('submit', onSubmit);
  els.includeProphecy.addEventListener('change', function () {
    els.prophecyBooksOptions.classList.toggle('d-none', !els.includeProphecy.checked);
    els.prophecyBooksOptions.open = els.includeProphecy.checked;
  });
  els.prophecyBooksList.addEventListener('change', updateProphecyBookSummary);
  els.prophecyBooksSearch.addEventListener('input', filterProphecyBooks);
  els.prophecyBooksSelectAll.addEventListener('click', function () {
    els.prophecyBooksList.querySelectorAll('.prophecy-book-input').forEach(function (checkbox) {
      checkbox.checked = true;
    });
    updateProphecyBookSummary();
  });
  els.prophecyBooksClear.addEventListener('click', function () {
    els.prophecyBooksList.querySelectorAll('.prophecy-book-input').forEach(function (checkbox) {
      checkbox.checked = false;
    });
    updateProphecyBookSummary();
  });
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
    var limit = getExportLimit();
    if (limit !== false) copyToClipboard(referenceLines(limit), 'Lista de referências copiada.');
  });
  els.copyReferences.addEventListener('click', function () {
    var limit = getExportLimit();
    if (limit !== false) copyToClipboard(referenceOnlyLines(limit), 'Lista de versículos sem texto copiada.');
  });
  els.download.addEventListener('click', function () {
    var limit = getExportLimit();
    if (limit === false) return;
    var blob = new Blob([referenceLines(limit)], { type: 'text/plain;charset=utf-8' });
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
  populateProphecyBooks();
  populateScopeOptions();
  updateScopeSelection();
  populateBooks();
  updateRangeControls();
  window.addEventListener('pagehide', function () {
    try {
      var state = Object.assign({}, history.state || {});
      state.crossrefsView = {
        form: captureFormState(), search: lastSearchState, scroll: window.scrollY,
        evidence: Array.prototype.map.call(els.results.querySelectorAll('details.prophecy-evidence'), function (details) {
          return { open: details.open, index: Number(details.dataset.evidenceIndex) || 0 };
        })
      };
      history.replaceState(state, '');
    } catch (error) {
      console.warn('Não foi possível guardar o estado do explorador no histórico.', error);
    }
  });
  var navigation = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var savedView = navigation && navigation.type === 'back_forward' && history.state && history.state.crossrefsView;
  if (savedView) {
    if (savedView.search) {
      applyFormState(savedView.search);
      historyScroll = savedView.scroll;
      historyEvidence = savedView.evidence;
      onSubmit({ preventDefault: function () {} });
    }
    applyFormState(savedView.form);
    if (!savedView.search) requestAnimationFrame(function () { window.scrollTo(0, savedView.scroll); });
    return;
  }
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
      // Optional end of the passage (escola-sabatina.html links whole passages).
      var toChapter = Number(params.get('toChapter') || chapterNumber);
      var toVerse = Number(params.get('toVerse'));
      if (params.has('toVerse') && books[bookIndex].chapters[toChapter - 1] &&
          (toChapter > chapterNumber || (toChapter === chapterNumber && toVerse >= verseNumber)) &&
          toVerse >= 1 && toVerse <= books[bookIndex].chapters[toChapter - 1].length) {
        els.endChapter.value = String(toChapter - 1);
        populateEndVerses();
        els.endVerse.value = String(toVerse - 1);
      }
      // sources=all: every source that works without private local indexes
      // (the Desire of Ages source needs data/egw_index.js and stays as set).
      if (params.get('sources') === 'all') {
        ['includeTsk', 'includeThompson', 'includeCommentary', 'includeProphecy', 'includeStudyBooks',
          'includeMagazines', 'includeDissertations', 'includeYoutube'].forEach(function (key) {
          if (els[key] && !els[key].checked) {
            els[key].checked = true;
            els[key].dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      }
      onSubmit({ preventDefault: function () {} });
    }
  }
})();
