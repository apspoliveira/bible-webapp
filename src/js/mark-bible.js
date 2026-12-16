// Marking engine of "Marcar palavras". mount() wires it to the elements on screen and returns a
// function that lets go of them: the legacy page mounts once; the React page on every visit.
window.MarkBible = (function () {
  'use strict';

  function mount(root) {
  // where the reading theme and the immersive mode are switched on
  root = root || document.body;

  var books = window.BIBLE_PT || [];
  var storageKey = 'bibleWordMarksACF.v1';
  var immersiveNotesKey = 'bibleImmersiveNotesACF.v1';
  var prefsKey = 'bibleMarkUiPrefs.v1';
  var pericopesByBook = books.map(function () { return []; });
  var pericopesByStart = Object.create(null);
  var marks = Object.create(null);
  var immersiveNotes = Object.create(null);
  var activeStyles = ['highlight'];
  var activeColor = 'yellow';
  var eraseMode = false;
  var undoStack = [];
  var selectedWordKeys = [];
  var wordElements = Object.create(null);
  var keyboardWord = null;
  var currentImmersiveVerseKey = '';
  var preferences = {
    color: 'yellow',
    styles: ['highlight'],
    theme: 'paper',
    font: 'georgia',
    size: 18,
    spacing: 2,
    layout: 'verses',
    book: 0,
    chapter: 0,
    printScope: 'book',
    autoArchiveCompleted: true
  };
  var archiveInProgress = false;
  var colors = [
    { id: 'yellow', name: 'Amarelo', bg: '#fff1a8', ink: '#947000' },
    { id: 'green', name: 'Verde', bg: '#c9f2d0', ink: '#23733a' },
    { id: 'blue', name: 'Azul', bg: '#cce8ff', ink: '#1769aa' },
    { id: 'pink', name: 'Rosa', bg: '#ffd7e5', ink: '#ac315d' },
    { id: 'orange', name: 'Laranja', bg: '#ffe0c2', ink: '#b45512' },
    { id: 'purple', name: 'Roxo', bg: '#e7d8ff', ink: '#6841a5' },
    { id: 'red', name: 'Vermelho', bg: '#ffd4cf', ink: '#b02a37' },
    { id: 'teal', name: 'Turquesa', bg: '#c9f0eb', ink: '#11766c' }
  ];
  var els = {
    keyboardStart: document.getElementById('keyboardStart'),
    immersive: document.getElementById('immersiveButton'),
    immersiveHelp: document.getElementById('immersiveHelp'),
    immersivePrevious: document.getElementById('immersivePrevious'),
    immersiveNext: document.getElementById('immersiveNext'),
    immersiveProgressText: document.getElementById('immersiveProgressText'),
    immersiveProgressBar: document.getElementById('immersiveProgressBar'),
    immersiveContext: document.getElementById('immersiveContextContent'),
    immersiveNote: document.getElementById('immersiveNote'),
    immersiveNoteStatus: document.getElementById('immersiveNoteStatus'),
    book: document.getElementById('bookSelect'),
    chapter: document.getElementById('chapterSelect'),
    heading: document.getElementById('previewHeading'),
    verses: document.getElementById('verseList'),
    status: document.getElementById('statusMessage'),
    printScope: document.getElementById('printScope'),
    printButton: document.getElementById('printButton'),
    clearChapter: document.getElementById('clearChapterButton'),
    archiveChapter: document.getElementById('archiveChapterButton'),
    autoArchiveCompleted: document.getElementById('autoArchiveCompletedCheck'),
    printContent: document.getElementById('printContent'),
    palette: document.getElementById('colorPalette'),
    markSummary: document.getElementById('markSummary'),
    search: document.getElementById('searchInput'),
    searchSummary: document.getElementById('searchSummary'),
    applySelection: document.getElementById('applySelectionButton'),
    selectionHelp: document.getElementById('selectionHelp'),
    undo: document.getElementById('undoButton'),
    erase: document.getElementById('eraseTool'),
    exportMarks: document.getElementById('exportMarksButton'),
    importMarks: document.getElementById('importMarksButton'),
    importInput: document.getElementById('importMarksInput'),
    importArchive: document.getElementById('importMarkArchiveButton'),
    importArchiveInput: document.getElementById('importMarkArchiveInput'),
    archiveCount: document.getElementById('markArchiveCount'),
    archiveList: document.getElementById('markArchiveList'),
    downloadArchive: document.getElementById('downloadMarkArchiveButton'),
    layout: document.getElementById('readingLayout'),
    theme: document.getElementById('readingTheme'),
    font: document.getElementById('readingFont'),
    size: document.getElementById('readingSize'),
    sizeValue: document.getElementById('readingSizeValue'),
    spacing: document.getElementById('readingSpacing'),
    spacingValue: document.getElementById('readingSpacingValue')
  };

  var STYLE_NAMES = ['highlight', 'underline', 'circle', 'bold', 'italic', 'wavy'];
  var VALID_COLORS = colors.reduce(function (result, color) {
    result[color.id] = true;
    return result;
  }, Object.create(null));
  var STOP_WORDS = Object.create(null);
  ('a as o os um uma uns umas ao aos à às de do da dos das em no na nos nas ' +
    'dum duma duns dumas num numa nuns numas pelo pela pelos pelas por para com ' +
    'entre sobre sob desde até perante após ante contra e ou mas nem que se como ' +
    'eu tu ele ela nós vos eles elas me te lhe lhes mim ti si consigo meu minha ' +
    'meus minhas teu tua teus tuas seu sua seus suas nosso nossa nossos nossas ' +
    'vosso vossa vossos vossas este esta estes estas esse essa esses essas ' +
    'aquele aquela aqueles aquelas isto isso aquilo qual quais cujo cuja cujos cujas')
    .split(/\s+/).forEach(function (word) {
      STOP_WORDS[normalizeSearch(word)] = true;
    });

  function showStatus(message, kind) {
    els.status.textContent = message;
    els.status.className = 'alert alert-' + kind;
  }

  function markKey(bookIdx, chapterIdx, verseIdx, wordIdx) {
    return bookIdx + '.' + chapterIdx + '.' + verseIdx + '.' + wordIdx;
  }

  function parseBibleRef(id, isEnd) {
    if (!/^\d{8}$/.test(id)) throw new Error('Uma referência de perícope tem formato inválido: ' + id);
    var bookIdx = Number(id.slice(0, 2)) - 1;
    var chapterIdx = Number(id.slice(2, 5)) - 1;
    var verseIdx = Number(id.slice(5, 8)) - 1;
    var book = books[bookIdx];
    if (!book || !book.chapters[chapterIdx]) {
      throw new Error('Uma referência de perícope não existe na Bíblia ACF: ' + id);
    }
    if (verseIdx < 0) verseIdx = 0;
    if (verseIdx >= book.chapters[chapterIdx].length && isEnd) {
      verseIdx = book.chapters[chapterIdx].length - 1;
    } else if (verseIdx >= book.chapters[chapterIdx].length) {
      throw new Error('Uma referência inicial de perícope não existe na Bíblia ACF: ' + id);
    }
    return { bookIdx: bookIdx, chapterIdx: chapterIdx, verseIdx: verseIdx };
  }

  function compareReferences(first, second) {
    return first.bookIdx - second.bookIdx ||
      first.chapterIdx - second.chapterIdx ||
      first.verseIdx - second.verseIdx;
  }

  function parsePericopes(text) {
    var lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    if (lines.shift() !== 'startid\tendid\ttitle') {
      throw new Error('O cabeçalho do ficheiro de perícopes não é reconhecido.');
    }
    var parsed = [];
    var byStart = Object.create(null);
    var byBook = books.map(function () { return []; });
    lines.forEach(function (line, index) {
      if (!line) return;
      var fields = line.split('\t');
      if (fields.length !== 3 || !fields[2].trim()) {
        throw new Error('A linha ' + (index + 2) + ' do ficheiro de perícopes está incompleta.');
      }
      var start = parseBibleRef(fields[0], false);
      var end = parseBibleRef(fields[1], true);
      if (compareReferences(start, end) > 0) {
        throw new Error('O intervalo da perícope na linha ' + (index + 2) + ' está invertido.');
      }
      var pericope = { start: start, end: end, title: fields[2].trim() };
      var key = markKey(start.bookIdx, start.chapterIdx, start.verseIdx, 0);
      if (byStart[key]) throw new Error('Há duas perícopes a começar na mesma referência: ' + fields[0]);
      byStart[key] = pericope;
      byBook[start.bookIdx].push(pericope);
      parsed.push(pericope);
    });
    if (!parsed.length) throw new Error('O ficheiro de perícopes não contém dados.');
    pericopesByBook = byBook;
    pericopesByStart = byStart;
  }

  function loadPericopes() {
    return fetch((window.__DATA_BASE__ || '') + 'data/pericopes_pt_BSB.tsv').then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.text();
    }).then(parsePericopes);
  }

  function formatPericopeReference(reference) {
    var book = books[reference.bookIdx];
    return book.name + ' ' + (reference.chapterIdx + 1) + ':' + (reference.verseIdx + 1);
  }

  function pericopeRange(pericope) {
    var start = formatPericopeReference(pericope.start);
    var end = formatPericopeReference(pericope.end);
    return start === end ? start : start + '–' + end;
  }

  function addPericopeHeading(container, pericope, continuation) {
    var heading = document.createElement(continuation ? 'p' : 'h3');
    heading.className = continuation ? 'pericope-continuation' : 'pericope-heading';
    if (continuation) heading.appendChild(document.createTextNode('Continuação da perícope: '));
    var title = document.createElement(continuation ? 'strong' : 'span');
    title.textContent = pericope.title;
    heading.appendChild(title);
    var range = document.createElement('span');
    range.className = 'pericope-range';
    range.textContent = ' · ' + pericopeRange(pericope);
    heading.appendChild(range);
    container.appendChild(heading);
  }

  function addPericopeHeadingsForVerse(container, bookIdx, chapterIdx, verseIdx) {
    var key = markKey(bookIdx, chapterIdx, verseIdx, 0);
    if (pericopesByStart[key]) addPericopeHeading(container, pericopesByStart[key], false);
  }

  function addPericopeContinuation(container, bookIdx, chapterIdx) {
    var matches = pericopesByBook[bookIdx].filter(function (pericope) {
      return pericope.start.chapterIdx < chapterIdx && pericope.end.chapterIdx >= chapterIdx;
    });
    matches.forEach(function (pericope) {
      addPericopeHeading(container, pericope, true);
    });
  }

  function cloneMarks(source) {
    var copy = Object.create(null);
    Object.keys(source).forEach(function (key) {
      copy[key] = { color: source[key].color, styles: source[key].styles.slice() };
    });
    return copy;
  }

  function validMarkKey(key) {
    return /^\d+\.\d+\.\d+\.\d+$/.test(key);
  }

  function normalizeMark(value) {
    if (typeof value === 'string') {
      var legacy = [];
      if (value.indexOf('u') !== -1) legacy.push('underline');
      if (value.indexOf('c') !== -1) legacy.push('circle');
      if (!legacy.length) return null;
      return { color: 'red', styles: legacy };
    }
    if (!value || typeof value !== 'object' || !Array.isArray(value.styles)) return null;
    var styles = value.styles.filter(function (style, index, list) {
      return STYLE_NAMES.indexOf(style) !== -1 && list.indexOf(style) === index;
    });
    if (!styles.length) return null;
    return {
      color: VALID_COLORS[value.color] ? value.color : 'yellow',
      styles: styles
    };
  }

  function readMarks() {
    try {
      var saved = window.localStorage.getItem(storageKey);
      if (!saved) return;
      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('O conteúdo guardado não tem o formato esperado.');
      }
      Object.keys(parsed).forEach(function (key) {
        var mark = validMarkKey(key) ? normalizeMark(parsed[key]) : null;
        if (mark) marks[key] = mark;
      });
      if (Object.keys(parsed).some(function (key) { return typeof parsed[key] === 'string'; })) {
        saveMarks();
      }
    } catch (error) {
      showStatus('Não foi possível ler as marcações guardadas: ' + error.message, 'warning');
    }
  }

  function readImmersiveNotes() {
    try {
      var saved = window.localStorage.getItem(immersiveNotesKey);
      if (!saved) return;
      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('O conteúdo guardado não tem o formato esperado.');
      }
      Object.keys(parsed).forEach(function (key) {
        if (/^\d+\.\d+\.\d+$/.test(key) && typeof parsed[key] === 'string' &&
            parsed[key].length <= 2000) {
          immersiveNotes[key] = parsed[key];
        }
      });
    } catch (error) {
      showStatus('Não foi possível ler as reflexões guardadas: ' + error.message, 'warning');
    }
  }

  function readPreferences() {
    try {
      var saved = window.localStorage.getItem(prefsKey);
      if (!saved) return;
      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('As preferências guardadas não têm o formato esperado.');
      }
      if (VALID_COLORS[parsed.color]) preferences.color = parsed.color;
      if (Array.isArray(parsed.styles)) {
        var styles = parsed.styles.filter(function (style, index, list) {
          return STYLE_NAMES.indexOf(style) !== -1 && list.indexOf(style) === index;
        });
        if (styles.length) preferences.styles = styles;
      }
      if (['paper', 'sepia', 'night'].indexOf(parsed.theme) !== -1) preferences.theme = parsed.theme;
      if (['georgia', 'literata', 'system', 'mono'].indexOf(parsed.font) !== -1) preferences.font = parsed.font;
      if (Number.isFinite(parsed.size)) preferences.size = Math.min(30, Math.max(14, parsed.size));
      if (Number.isFinite(parsed.spacing)) preferences.spacing = Math.min(3, Math.max(1.4, parsed.spacing));
      if (['verses', 'continuous', 'columns'].indexOf(parsed.layout) !== -1) {
        preferences.layout = parsed.layout;
      }
      if (Number.isInteger(parsed.book) && parsed.book >= 0 && parsed.book < books.length) {
        preferences.book = parsed.book;
      }
      if (Number.isInteger(parsed.chapter) && parsed.chapter >= 0) preferences.chapter = parsed.chapter;
      if (['chapter', 'book', 'bible'].indexOf(parsed.printScope) !== -1) {
        preferences.printScope = parsed.printScope;
      }
      if (typeof parsed.autoArchiveCompleted === 'boolean') {
        preferences.autoArchiveCompleted = parsed.autoArchiveCompleted;
      }
      activeColor = preferences.color;
      activeStyles = preferences.styles.slice();
    } catch (error) {
      showStatus('Não foi possível ler as preferências visuais: ' + error.message, 'warning');
    }
  }

  function savePreferences() {
    preferences.color = activeColor;
    preferences.styles = activeStyles.slice();
    preferences.theme = els.theme.value;
    preferences.font = els.font.value;
    preferences.size = Number(els.size.value);
    preferences.spacing = Number(els.spacing.value);
    preferences.layout = els.layout.value;
    preferences.book = selectedBookIndex();
    preferences.chapter = selectedChapterIndex();
    preferences.printScope = els.printScope.value;
    preferences.autoArchiveCompleted = els.autoArchiveCompleted.checked;
    try {
      window.localStorage.setItem(prefsKey, JSON.stringify(preferences));
    } catch (error) {
      showStatus('A alteração visual foi aplicada, mas não pôde ser guardada neste navegador: ' + error.message, 'danger');
    }
  }

  function applyPreferences() {
    root.classList.remove('theme-paper', 'theme-sepia', 'theme-night');
    root.classList.add('theme-' + preferences.theme);
    root.style.setProperty('--reader-size', preferences.size + 'px');
    root.style.setProperty('--reader-spacing', String(preferences.spacing));
    var fontFamilies = {
      georgia: 'Georgia, "Times New Roman", serif',
      literata: '"Literata Variable", "Literata", Georgia, serif',
      system: 'system-ui, -apple-system, "Segoe UI", sans-serif',
      mono: 'Consolas, "Courier New", monospace'
    };
    root.style.setProperty('--reader-font', fontFamilies[preferences.font]);
    els.verses.classList.remove('layout-verses', 'layout-continuous', 'layout-columns');
    els.verses.classList.add('layout-' + preferences.layout);
    els.printContent.style.setProperty('--print-font', fontFamilies[preferences.font]);
    els.printContent.style.setProperty('--print-size', Math.max(9, preferences.size * 0.55) + 'pt');
    els.printContent.style.setProperty('--print-spacing', String(Math.max(1.2, preferences.spacing * 0.78)));
    els.printContent.classList.remove('print-layout-verses', 'print-layout-continuous', 'print-layout-columns');
    els.printContent.classList.add('print-layout-' + preferences.layout);
    els.theme.value = preferences.theme;
    els.font.value = preferences.font;
    els.layout.value = preferences.layout;
    els.size.value = String(preferences.size);
    els.sizeValue.textContent = preferences.size + ' px';
    els.spacing.value = String(preferences.spacing);
    els.spacingValue.textContent = Number(preferences.spacing).toFixed(1);
    els.printScope.value = preferences.printScope;
    els.autoArchiveCompleted.checked = preferences.autoArchiveCompleted;
    document.querySelectorAll('.mark-style').forEach(function (button) {
      var selected = activeStyles.indexOf(button.dataset.style) !== -1;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function saveMarks() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(marks));
      updateMarkSummary();
      return true;
    } catch (error) {
      showStatus('A marcação foi aplicada nesta página, mas não pôde ser guardada: ' + error.message, 'danger');
      return false;
    }
  }

  function selectedBookIndex() {
    return Number(els.book.value);
  }

  function selectedChapterIndex() {
    return Number(els.chapter.value);
  }

  function applyMarkClasses(element, value) {
    if (!value) return;
    value.styles.forEach(function (style) {
      element.classList.add('mark-' + style);
    });
    var color = colors.find(function (item) { return item.id === value.color; }) || colors[0];
    element.style.setProperty('--mark-bg', color.bg);
    element.style.setProperty('--mark-color', color.ink);
  }

  function makePreviewVerse(text, bookIdx, chapterIdx, verseIdx) {
    var verse = document.createElement('p');
    verse.className = 'verse';
    var number = document.createElement('sup');
    number.className = 'verse-number';
    number.textContent = String(verseIdx + 1);
    verse.appendChild(number);

    var tokens = text.match(/\S+|\s+/g) || [];
    var wordIdx = 0;
    tokens.forEach(function (token) {
      if (/^\s+$/.test(token)) {
        verse.appendChild(document.createTextNode(token));
        return;
      }
      var word = document.createElement('span');
      word.className = 'word';
      word.textContent = token;
      word.tabIndex = -1;
      word.setAttribute('role', 'button');
      word.setAttribute('aria-label', 'Aplicar ferramenta à palavra: ' + token);
      word.setAttribute('aria-keyshortcuts', 'Tab Shift+Tab ArrowLeft ArrowRight PageUp PageDown Enter Space');
      word.dataset.book = String(bookIdx);
      word.dataset.chapter = String(chapterIdx);
      word.dataset.verse = String(verseIdx);
      word.dataset.word = String(wordIdx);
      var key = markKey(bookIdx, chapterIdx, verseIdx, wordIdx);
      wordElements[key] = word;
      applyMarkClasses(word, marks[key]);
      verse.appendChild(word);
      wordIdx++;
    });
    return verse;
  }

  function populateBooks() {
    books.forEach(function (book, index) {
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = book.name;
      els.book.appendChild(option);
    });
    els.book.value = String(preferences.book);
  }

  function populateChapters() {
    var bookIdx = selectedBookIndex();
    var book = books[bookIdx];
    els.chapter.replaceChildren();
    book.chapters.forEach(function (chapter, index) {
      if (!chapter.length) return;
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = String(index + 1);
      els.chapter.appendChild(option);
    });
    if (preferences.chapter < book.chapters.length &&
        book.chapters[preferences.chapter].length) {
      els.chapter.value = String(preferences.chapter);
    }
    renderChapter();
  }

  function renderChapter() {
    var bookIdx = selectedBookIndex();
    var chapterIdx = selectedChapterIndex();
    var book = books[bookIdx];
    var chapter = book.chapters[chapterIdx];
    currentImmersiveVerseKey = '';
    els.heading.textContent = book.name + ' ' + (chapterIdx + 1);
    els.verses.replaceChildren();
    wordElements = Object.create(null);
    addPericopeContinuation(els.verses, bookIdx, chapterIdx);
    chapter.forEach(function (text, verseIdx) {
      addPericopeHeadingsForVerse(els.verses, bookIdx, chapterIdx, verseIdx);
      els.verses.appendChild(makePreviewVerse(text, bookIdx, chapterIdx, verseIdx));
    });
    keyboardWord = firstNavigableWord(els.verses);
    if (keyboardWord) keyboardWord.tabIndex = 0;
    updateImmersiveReader();
    updateMarkSummary();
    updateSearch();
  }

  function updateMarkSummary() {
    var bookIdx = selectedBookIndex();
    var chapterIdx = selectedChapterIndex();
    var bookCount = 0;
    var chapterCount = 0;
    Object.keys(marks).forEach(function (key) {
      var parts = key.split('.').map(Number);
      if (parts[0] === bookIdx) bookCount++;
      if (parts[0] === bookIdx && parts[1] === chapterIdx) chapterCount++;
    });
    els.markSummary.textContent = bookCount + ' palavras marcadas neste livro · ' +
      chapterCount + ' neste capítulo';
    els.archiveChapter.disabled = archiveInProgress;
  }

  function refreshWord(key) {
    var word = wordElements[key];
    if (!word) return;
    word.className = 'word';
    word.style.removeProperty('--mark-bg');
    word.style.removeProperty('--mark-color');
    applyMarkClasses(word, marks[key]);
  }

  function applyMarks(keys, toggleSelectedStyles) {
    if (!keys.length) {
      showStatus('Selecione uma palavra ou frase do texto primeiro.', 'warning');
      return;
    }
    undoStack.push(cloneMarks(marks));
    if (undoStack.length > 30) undoStack.shift();
    els.undo.disabled = false;
    keys.forEach(function (key) {
      var current = marks[key];
      if (eraseMode) {
        delete marks[key];
      } else if (toggleSelectedStyles && keys.length === 1 && current &&
          activeStyles.every(function (style) { return current.styles.indexOf(style) !== -1; }) &&
          current.color === activeColor) {
        activeStyles.forEach(function (style) {
          current.styles = current.styles.filter(function (item) { return item !== style; });
        });
        if (!current.styles.length) delete marks[key];
      } else {
        var next = current ? {
          color: activeColor,
          styles: current.styles.slice()
        } : { color: activeColor, styles: [] };
        activeStyles.forEach(function (style) {
          if (next.styles.indexOf(style) === -1) next.styles.push(style);
        });
        next.styles.sort();
        marks[key] = next;
      }
      refreshWord(key);
    });
    saveMarks();
    if (!preferences.autoArchiveCompleted) {
      showStatus(keys.length === 1 ? 'Marcação aplicada.' : 'Marcação aplicada a ' + keys.length + ' palavras.', 'success');
      return;
    }
    archiveInProgress = true;
    updateMarkSummary();
    window.BibleMarkArchive.archiveCompleted(marks, keys).then(function (archived) {
      if (archived.length) {
        pruneUndoMarks(archived);
        archived.forEach(function (record) {
          Object.keys(record.marks).forEach(refreshWord);
        });
        saveMarks();
        renderMarkArchive();
        showStatus(archived.map(function (record) {
          return record.bookName + ' ' + record.chapterNumber;
        }).join(', ') + ' arquivado(s); as marcações ativas foram limpas.', 'success');
        return;
      }
      showStatus(keys.length === 1 ? 'Marcação aplicada.' : 'Marcação aplicada a ' + keys.length + ' palavras.', 'success');
    }).catch(function (error) {
      showStatus('A marcação foi aplicada, mas não foi possível arquivar o capítulo completo: ' +
        error.message, 'danger');
    }).then(function () {
      archiveInProgress = false;
      updateMarkSummary();
    });
  }

  function archiveCurrentChapter() {
    var prefix = selectedBookIndex() + '.' + selectedChapterIndex() + '.';
    var markedCount = Object.keys(marks).filter(function (key) {
      return key.indexOf(prefix) === 0;
    }).length;
    if (!markedCount) {
      showStatus('Este capítulo não tem marcações para arquivar.', 'warning');
      return;
    }
    if (!window.confirm('Arquivar ' + markedCount +
        ' palavras marcadas deste capítulo e removê-las das marcações ativas?')) return;
    archiveInProgress = true;
    updateMarkSummary();
    window.BibleMarkArchive.archiveChapter(marks, selectedBookIndex(), selectedChapterIndex())
      .then(function (archived) {
        if (!archived.length) {
          showStatus('Este capítulo já não tem marcações para arquivar.', 'warning');
          return;
        }
        pruneUndoMarks(archived);
        archived.forEach(function (record) {
          Object.keys(record.marks).forEach(refreshWord);
        });
        saveMarks();
        renderMarkArchive();
        showStatus(archived[0].bookName + ' ' + archived[0].chapterNumber +
          ' arquivado; as marcações ativas foram limpas.', 'success');
      }).catch(function (error) {
        showStatus('Não foi possível arquivar as marcações: ' + error.message, 'danger');
      }).then(function () {
        archiveInProgress = false;
        updateMarkSummary();
      });
  }

  function pruneUndoMarks(records) {
    records.forEach(function (record) {
      undoStack.forEach(function (snapshot) {
        Object.keys(record.marks).forEach(function (key) { delete snapshot[key]; });
      });
    });
    els.undo.disabled = undoStack.length === 0;
  }

  function renderMarkArchive() {
    window.BibleMarkArchive.list().then(function (records) {
      els.archiveCount.textContent = String(records.length);
      els.archiveList.replaceChildren();
      els.downloadArchive.disabled = records.length === 0;
      if (!records.length) {
        var empty = document.createElement('li');
        empty.textContent = 'Ainda não há capítulos arquivados.';
        els.archiveList.appendChild(empty);
        return;
      }
      records.forEach(function (record) {
        var entry = document.createElement('li');
        var date = new Date(record.archivedAt);
        var details = document.createElement('span');
        details.textContent = record.bookName + ' ' + record.chapterNumber + ' · ' +
          record.wordCount + (record.totalWordCount && record.wordCount < record.totalWordCount
            ? ' de ' + record.totalWordCount : '') + ' palavras marcadas · ' +
          (Number.isNaN(date.getTime()) ? record.archivedAt : date.toLocaleString());
        var loadButton = document.createElement('button');
        loadButton.type = 'button';
        loadButton.className = 'btn btn-outline-primary btn-sm ms-2';
        loadButton.textContent = 'Carregar no editor';
        loadButton.addEventListener('click', function () {
          loadArchivedChapter(record);
        });
        entry.className = 'd-flex flex-wrap justify-content-between align-items-center gap-1 mb-2';
        entry.appendChild(details);
        entry.appendChild(loadButton);
        els.archiveList.appendChild(entry);
      });
    }).catch(function (error) {
      els.archiveCount.textContent = '!';
      els.archiveList.replaceChildren();
      var failure = document.createElement('li');
      failure.textContent = 'Não foi possível ler o arquivo: ' + error.message;
      els.archiveList.appendChild(failure);
      showStatus('Não foi possível ler o arquivo de capítulos: ' + error.message, 'danger');
    });
  }

  function loadArchivedChapter(record) {
    var book = books[record.bookIdx];
    if (!book || !book.chapters[record.chapterIdx]) {
      showStatus('Não foi possível carregar: o capítulo arquivado não existe na Bíblia ACF.', 'danger');
      return;
    }
    var prefix = record.bookIdx + '.' + record.chapterIdx + '.';
    var currentKeys = Object.keys(marks).filter(function (key) {
      return key.indexOf(prefix) === 0;
    });
    if (currentKeys.length && !window.confirm(
        'Substituir as ' + currentKeys.length + ' marcações ativas de ' +
        book.name + ' ' + (record.chapterIdx + 1) +
        ' pelas marcações deste arquivo? As marcações dos outros capítulos não serão alteradas.')) {
      return;
    }

    var restoredMarks = Object.create(null);
    Object.keys(record.marks).forEach(function (key) {
      var value = validMarkKey(key) ? normalizeMark(record.marks[key]) : null;
      if (key.indexOf(prefix) === 0 && value) restoredMarks[key] = value;
    });
    if (!Object.keys(restoredMarks).length) {
      showStatus('Este arquivo não contém marcações válidas para carregar.', 'warning');
      return;
    }

    undoStack.push(cloneMarks(marks));
    if (undoStack.length > 30) undoStack.shift();
    Object.keys(marks).forEach(function (key) {
      if (key.indexOf(prefix) === 0) delete marks[key];
    });
    Object.keys(restoredMarks).forEach(function (key) {
      marks[key] = restoredMarks[key];
    });
    els.undo.disabled = false;
    preferences.book = record.bookIdx;
    preferences.chapter = record.chapterIdx;
    els.book.value = String(record.bookIdx);
    populateChapters();
    saveMarks();
    savePreferences();
    showStatus(book.name + ' ' + (record.chapterIdx + 1) +
      ' carregado no editor. O capítulo continua guardado no arquivo.', 'success');
    els.heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function downloadMarkArchive() {
    window.BibleMarkArchive.list().then(function (records) {
      if (!records.length) {
        showStatus('Ainda não há capítulos arquivados para descarregar.', 'warning');
        return;
      }
      var payload = {
        format: 'bible-word-mark-archive',
        version: 1,
        edition: 'ACF',
        exportedAt: new Date().toISOString(),
        chapters: records
      };
      var url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json'
      }));
      var link = document.createElement('a');
      link.href = url;
      link.download = 'arquivo-marcacoes-biblia-acf.json';
      link.click();
      URL.revokeObjectURL(url);
      showStatus('Cópia do arquivo descarregada.', 'success');
    }).catch(function (error) {
      showStatus('Não foi possível descarregar o arquivo: ' + error.message, 'danger');
    });
  }

  function importMarkArchive(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showStatus('O ficheiro excede o limite de 10 MB.', 'warning');
      els.importArchiveInput.value = '';
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var imported;
      try {
        imported = JSON.parse(String(reader.result));
        if (!imported || imported.format !== 'bible-word-mark-archive' ||
            imported.version !== 1 || imported.edition !== 'ACF' ||
            !Array.isArray(imported.chapters)) {
          throw new Error('O ficheiro não é uma cópia reconhecida do arquivo de capítulos ACF.');
        }
      } catch (error) {
        showStatus('Não foi possível ler o arquivo: ' + error.message, 'danger');
        els.importArchiveInput.value = '';
        return;
      }
      window.BibleMarkArchive.importRecords(imported.chapters).then(function (result) {
        renderMarkArchive();
        showStatus(result.imported
          ? result.imported + (result.imported === 1
            ? ' capítulo importado para o arquivo.' : ' capítulos importados para o arquivo.') +
            (result.skipped ? ' ' + result.skipped + ' duplicado(s) ignorado(s).' : '')
          : 'Todos os capítulos desse arquivo já estavam guardados; nenhum duplicado foi importado.',
          'success');
      }).catch(function (error) {
        showStatus('Não foi possível importar o arquivo de capítulos: ' + error.message, 'danger');
      }).then(function () {
        els.importArchiveInput.value = '';
      });
    };
    reader.onerror = function () {
      showStatus('Não foi possível ler o ficheiro selecionado.', 'danger');
      els.importArchiveInput.value = '';
    };
    reader.readAsText(file);
  }

  function undoLastAction() {
    if (!undoStack.length) return;
    marks = undoStack.pop();
    Object.keys(marks).forEach(refreshWord);
    Array.from(els.verses.querySelectorAll('.word')).forEach(function (word) {
      var key = wordKeyFromElement(word);
      if (!marks[key]) refreshWord(key);
    });
    els.undo.disabled = undoStack.length === 0;
    saveMarks();
    showStatus('Última alteração desfeita.', 'info');
  }

  function wordKeyFromElement(word) {
    return markKey(Number(word.dataset.book), Number(word.dataset.chapter),
      Number(word.dataset.verse), Number(word.dataset.word));
  }

  function isStopWord(word) {
    var normalized = normalizeSearch(word.textContent)
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    return !!STOP_WORDS[normalized];
  }

  function firstNavigableWord(container) {
    var words = container.querySelectorAll('.word');
    for (var i = 0; i < words.length; i++) {
      if (!isStopWord(words[i])) return words[i];
    }
    return null;
  }

  function lastNavigableWord(container) {
    var words = container.querySelectorAll('.word');
    for (var i = words.length - 1; i >= 0; i--) {
      if (!isStopWord(words[i])) return words[i];
    }
    return null;
  }

  function adjacentVerseWord(word, direction) {
    var verses = els.verses.querySelectorAll('.verse');
    var currentVerse = word.closest('.verse');
    var currentIndex = Array.prototype.indexOf.call(verses, currentVerse);
    for (var i = currentIndex + direction; i >= 0 && i < verses.length; i += direction) {
      var firstWord = firstNavigableWord(verses[i]);
      if (firstWord) return firstWord;
    }
    return null;
  }

  function adjacentBibleVerse(bookIdx, chapterIdx, verseIdx, direction) {
    var book = books[bookIdx];
    var chapter = book.chapters[chapterIdx];
    if (direction > 0) {
      if (verseIdx + 1 < chapter.length) {
        return { bookIdx: bookIdx, chapterIdx: chapterIdx, verseIdx: verseIdx + 1 };
      }
      for (var nextChapter = chapterIdx + 1; nextChapter < book.chapters.length; nextChapter++) {
        if (book.chapters[nextChapter].length) {
          return { bookIdx: bookIdx, chapterIdx: nextChapter, verseIdx: 0 };
        }
      }
    } else {
      if (verseIdx > 0) {
        return { bookIdx: bookIdx, chapterIdx: chapterIdx, verseIdx: verseIdx - 1 };
      }
      for (var previousChapter = chapterIdx - 1; previousChapter >= 0; previousChapter--) {
        var previousVerses = book.chapters[previousChapter];
        if (previousVerses.length) {
          return {
            bookIdx: bookIdx,
            chapterIdx: previousChapter,
            verseIdx: previousVerses.length - 1
          };
        }
      }
    }
    return null;
  }

  function verseReference(reference) {
    return books[reference.bookIdx].name + ' ' + (reference.chapterIdx + 1) +
      ':' + (reference.verseIdx + 1);
  }

  function appendContextVerse(reference, label) {
    var paragraph = document.createElement('p');
    paragraph.className = 'immersive-context-verse';
    var title = document.createElement('strong');
    title.textContent = label + ' · ' + verseReference(reference);
    paragraph.appendChild(title);
    paragraph.appendChild(document.createTextNode(' ' +
      books[reference.bookIdx].chapters[reference.chapterIdx][reference.verseIdx]));
    els.immersiveContext.appendChild(paragraph);
  }

  function updateImmersiveContext(bookIdx, chapterIdx, verseIdx) {
    els.immersiveContext.replaceChildren();
    var previous = adjacentBibleVerse(bookIdx, chapterIdx, verseIdx, -1);
    var next = adjacentBibleVerse(bookIdx, chapterIdx, verseIdx, 1);
    if (previous) appendContextVerse(previous, 'Anterior');
    else {
      var start = document.createElement('p');
      start.className = 'small text-secondary mb-2';
      start.textContent = 'Este é o primeiro versículo deste livro.';
      els.immersiveContext.appendChild(start);
    }
    if (next) appendContextVerse(next, 'Seguinte');
    else {
      var end = document.createElement('p');
      end.className = 'small text-secondary mb-0';
      end.textContent = 'Este é o último versículo deste livro.';
      els.immersiveContext.appendChild(end);
    }
  }

  function saveImmersiveNote() {
    if (!currentImmersiveVerseKey) return;
    var value = els.immersiveNote.value;
    if (value.trim()) immersiveNotes[currentImmersiveVerseKey] = value;
    else delete immersiveNotes[currentImmersiveVerseKey];
    try {
      window.localStorage.setItem(immersiveNotesKey, JSON.stringify(immersiveNotes));
      els.immersiveNoteStatus.textContent = value.trim()
        ? 'Reflexão guardada neste navegador, separadamente das marcações.'
        : 'Reflexão removida deste versículo.';
    } catch (error) {
      els.immersiveNoteStatus.textContent = 'Não foi possível guardar a reflexão.';
      showStatus('A reflexão foi atualizada nesta página, mas não pôde ser guardada: ' +
        error.message, 'danger');
    }
  }

  function updateImmersiveReader() {
    if (!keyboardWord) return;
    var bookIdx = Number(keyboardWord.dataset.book);
    var chapterIdx = Number(keyboardWord.dataset.chapter);
    var verseIdx = Number(keyboardWord.dataset.verse);
    var verse = keyboardWord.closest('.verse');
    els.verses.querySelectorAll('.verse').forEach(function (item) {
      item.classList.toggle('immersive-current-verse', item === verse);
    });

    var chapter = books[bookIdx].chapters[chapterIdx];
    els.immersiveProgressBar.max = chapter.length;
    els.immersiveProgressBar.value = verseIdx + 1;
    els.immersiveProgressText.textContent = 'Versículo ' + (verseIdx + 1) +
      ' de ' + chapter.length;
    els.immersivePrevious.disabled = !adjacentVerseWord(keyboardWord, -1);
    els.immersiveNext.disabled = !adjacentVerseWord(keyboardWord, 1);

    var key = bookIdx + '.' + chapterIdx + '.' + verseIdx;
    if (key !== currentImmersiveVerseKey) {
      currentImmersiveVerseKey = key;
      updateImmersiveContext(bookIdx, chapterIdx, verseIdx);
      els.immersiveNote.value = immersiveNotes[key] || '';
      els.immersiveNoteStatus.textContent = immersiveNotes[key]
        ? 'Reflexão guardada neste navegador, separadamente das marcações.'
        : 'A reflexão é guardada neste navegador, separadamente das marcações.';
    }
  }

  function nextNavigableWord(container, currentWord, direction) {
    var words = Array.from(container.querySelectorAll('.word'));
    var currentIndex = words.indexOf(currentWord);
    for (var i = currentIndex + direction; i >= 0 && i < words.length; i += direction) {
      if (!isStopWord(words[i])) return words[i];
    }
    return null;
  }

  function focusKeyboardWord(word) {
    if (keyboardWord && keyboardWord !== word) keyboardWord.tabIndex = -1;
    keyboardWord = word;
    if (keyboardWord) {
      keyboardWord.tabIndex = 0;
      updateImmersiveReader();
      keyboardWord.focus();
    }
  }

  function setImmersiveMode(enabled) {
    root.classList.toggle('immersive-reading', enabled);
    els.immersive.setAttribute('aria-pressed', String(enabled));
    els.immersive.textContent = enabled ? 'Sair da leitura imersiva' : 'Leitura imersiva';
    els.immersiveHelp.hidden = !enabled;
    if (enabled) {
      var firstWord = firstNavigableWord(els.verses);
      if (firstWord) focusKeyboardWord(firstWord);
    } else {
      els.immersive.focus();
    }
  }

  function captureSelection() {
    var selection = window.getSelection();
    if (!selection || selection.isCollapsed || !els.verses.contains(selection.anchorNode) ||
        !els.verses.contains(selection.focusNode)) {
      selectedWordKeys = [];
      els.selectionHelp.textContent = 'Selecione uma frase com o rato e use «Marcar frase selecionada».';
      els.applySelection.disabled = true;
      return;
    }
    var range = selection.getRangeAt(0);
    selectedWordKeys = Array.from(els.verses.querySelectorAll('.word')).filter(function (word) {
      return range.intersectsNode(word);
    }).map(wordKeyFromElement);
    els.applySelection.disabled = selectedWordKeys.length === 0;
    els.selectionHelp.textContent = selectedWordKeys.length
      ? selectedWordKeys.length + ' palavras selecionadas.'
      : 'Selecione uma frase do texto primeiro.';
    els.applySelection.classList.toggle('selection-active', selectedWordKeys.length > 0);
  }

  function toggleEraseMode() {
    eraseMode = !eraseMode;
    els.erase.classList.toggle('active', eraseMode);
    els.erase.setAttribute('aria-pressed', String(eraseMode));
    els.erase.textContent = eraseMode ? 'Apagar (ativo)' : 'Apagar';
  }

  function buildPalette() {
    colors.forEach(function (color) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'color-swatch';
      button.style.setProperty('--swatch-color', color.bg);
      button.title = color.name;
      button.setAttribute('aria-label', color.name);
      button.setAttribute('aria-pressed', String(color.id === activeColor));
      var letter = document.createElement('span');
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = color.name.charAt(0);
      button.appendChild(letter);
      button.addEventListener('click', function () {
        activeColor = color.id;
        eraseMode = false;
        els.erase.classList.remove('active');
        els.erase.setAttribute('aria-pressed', 'false');
        document.querySelectorAll('.color-swatch').forEach(function (swatch) {
          var selected = swatch === button;
          swatch.classList.toggle('active', selected);
          swatch.setAttribute('aria-pressed', String(selected));
        });
        savePreferences();
      });
      els.palette.appendChild(button);
      button.classList.toggle('active', color.id === activeColor);
    });
  }

  function normalizeSearch(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-PT');
  }

  function updateSearch() {
    var query = normalizeSearch(els.search.value.trim());
    var queryWords = query.split(/\s+/).filter(Boolean).map(function (word) {
      return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    }).filter(Boolean);
    var found = [];
    els.verses.querySelectorAll('.verse').forEach(function (verse) {
      verse.classList.remove('search-match');
      var words = Array.from(verse.querySelectorAll('.word'));
      words.forEach(function (word) { word.classList.remove('search-hit'); });
      if (!queryWords.length) return;
      var normalizedWords = words.map(function (word) {
        return normalizeSearch(word.textContent)
          .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      });
      var matched = false;
      for (var start = 0; start <= normalizedWords.length - queryWords.length; start++) {
        var matches = queryWords.every(function (queryWord, offset) {
          return queryWords.length === 1
            ? normalizedWords[start + offset].indexOf(queryWord) !== -1
            : normalizedWords[start + offset] === queryWord;
        });
        if (matches) {
          matched = true;
          for (var offset = 0; offset < queryWords.length; offset++) {
            words[start + offset].classList.add('search-hit');
          }
        }
      }
      if (matched) {
        verse.classList.add('search-match');
        found.push(verse);
      }
    });
    if (!queryWords.length) {
      els.searchSummary.textContent = '';
      return;
    }
    els.searchSummary.textContent = found.length
      ? found.length + (found.length === 1 ? ' versículo encontrado.' : ' versículos encontrados.')
      : 'Nenhum resultado neste capítulo.';
    if (found.length) found[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function appendMarkedVerse(container, text, bookIdx, chapterIdx, verseIdx) {
    addPericopeHeadingsForVerse(container, bookIdx, chapterIdx, verseIdx);
    var paragraph = document.createElement('p');
    paragraph.className = 'print-verse';
    var number = document.createElement('sup');
    number.className = 'print-verse-number';
    number.textContent = String(verseIdx + 1);
    paragraph.appendChild(number);

    var tokens = text.match(/\S+|\s+/g) || [];
    var wordIdx = 0;
    var plainText = '';
    tokens.forEach(function (token) {
      if (/^\s+$/.test(token)) {
        plainText += token;
        return;
      }
      var value = marks[markKey(bookIdx, chapterIdx, verseIdx, wordIdx)] || '';
      if (value) {
        if (plainText) {
          paragraph.appendChild(document.createTextNode(plainText));
          plainText = '';
        }
        var markedWord = document.createElement('span');
        markedWord.className = 'print-word';
        markedWord.textContent = token;
        applyMarkClasses(markedWord, value);
        paragraph.appendChild(markedWord);
      } else {
        plainText += token;
      }
      wordIdx++;
    });
    if (plainText) paragraph.appendChild(document.createTextNode(plainText));
    container.appendChild(paragraph);
  }

  function appendChapter(book, bookIdx, container, chapterIdx) {
    var title = document.createElement('h3');
    title.className = 'print-chapter-title';
    title.textContent = 'Capítulo ' + (chapterIdx + 1);
    container.appendChild(title);
    addPericopeContinuation(container, bookIdx, chapterIdx);
    book.chapters[chapterIdx].forEach(function (text, verseIdx) {
      appendMarkedVerse(container, text, bookIdx, chapterIdx, verseIdx);
    });
  }

  function buildPrintContent() {
    var scope = els.printScope.value;
    var selectedBookIdx = selectedBookIndex();
    var selectedChapterIdx = selectedChapterIndex();
    var firstBookIdx = scope === 'bible' ? 0 : selectedBookIdx;
    var lastBookIdx = scope === 'bible' ? books.length : selectedBookIdx + 1;
    var title = document.createElement('h1');
    title.className = 'print-title';
    title.textContent = scope === 'bible' ? 'Bíblia Sagrada'
      : scope === 'chapter'
        ? books[selectedBookIdx].name + ' · Capítulo ' + (selectedChapterIdx + 1)
        : books[firstBookIdx].name;
    var edition = document.createElement('p');
    edition.className = 'print-edition';
    edition.textContent = 'João Ferreira de Almeida — Almeida Corrigida Fiel (ACF) · ' +
      'divisões BSB e títulos traduzidos para português.';
    els.printContent.replaceChildren(title, edition);

    var chaptersToRender = [];
    for (var bookIdx = firstBookIdx; bookIdx < lastBookIdx; bookIdx++) {
      var book = books[bookIdx];
      if (scope === 'book') {
        var bookTitle = document.createElement('h2');
        bookTitle.className = 'print-book-title first-book-title';
        bookTitle.textContent = book.name;
        els.printContent.appendChild(bookTitle);
      }
      book.chapters.forEach(function (chapter, chapterIdx) {
        if (chapter.length &&
            (scope !== 'chapter' || (bookIdx === selectedBookIdx && chapterIdx === selectedChapterIdx))) {
          chaptersToRender.push({
          book: book,
          bookIdx: bookIdx,
          chapterIdx: chapterIdx,
          includeBookTitle: scope === 'bible' && chapterIdx === 0,
          firstBook: bookIdx === firstBookIdx
        });
        }
      });
    }
    return chaptersToRender;
  }

  function renderPrintContent(chapters) {
    return new Promise(function (resolve, reject) {
      var position = 0;
      function renderBatch() {
        try {
          var end = Math.min(position + 8, chapters.length);
          for (; position < end; position++) {
            var item = chapters[position];
            if (item.includeBookTitle) {
              var bookTitle = document.createElement('h2');
              bookTitle.className = 'print-book-title' +
                (item.firstBook ? ' first-book-title' : '');
              bookTitle.textContent = item.book.name;
              els.printContent.appendChild(bookTitle);
            }
            var chapterContainer = document.createElement('section');
            appendChapter(item.book, item.bookIdx, chapterContainer, item.chapterIdx);
            els.printContent.appendChild(chapterContainer);
          }
          if (position < chapters.length) {
            showStatus('A preparar o PDF: ' + position + ' de ' + chapters.length + ' capítulos…', 'info');
            window.setTimeout(renderBatch, 0);
          } else {
            resolve();
          }
        } catch (error) {
          reject(error);
        }
      }
      renderBatch();
    });
  }

  function printSelection() {
    els.printButton.disabled = true;
    try {
      var chapters = buildPrintContent();
      showStatus('A preparar o documento para impressão…', 'info');
      renderPrintContent(chapters).then(function () {
        showStatus('Documento pronto. Na janela de impressão, escolha «Guardar como PDF».', 'success');
        window.print();
      }).catch(function (error) {
        showStatus('Não foi possível preparar o documento: ' + error.message, 'danger');
      }).then(function () {
        els.printButton.disabled = false;
      });
    } catch (error) {
      els.printButton.disabled = false;
      showStatus('Não foi possível preparar o documento: ' + error.message, 'danger');
    }
  }

  function clearChapterMarks() {
    var prefix = selectedBookIndex() + '.' + selectedChapterIndex() + '.';
    if (!window.confirm('Apagar todas as marcações deste capítulo?')) return;
    undoStack.push(cloneMarks(marks));
    if (undoStack.length > 30) undoStack.shift();
    els.undo.disabled = false;
    Object.keys(marks).forEach(function (key) {
      if (key.indexOf(prefix) === 0) delete marks[key];
    });
    saveMarks();
    renderChapter();
    showStatus('Marcações do capítulo removidas. Pode usar «Desfazer» para as recuperar.', 'success');
  }

  function exportMarks() {
    var payload = {
      format: 'bible-word-marks',
      version: 1,
      edition: 'ACF',
      exportedAt: new Date().toISOString(),
      marks: marks
    };
    var url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json'
    }));
    var link = document.createElement('a');
    link.href = url;
    link.download = 'marcacoes-biblia-acf.json';
    link.click();
    URL.revokeObjectURL(url);
    showStatus('Cópia das marcações exportada.', 'success');
  }

  function importMarks(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showStatus('O ficheiro excede o limite de 10 MB.', 'warning');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var imported = parsed && parsed.format === 'bible-word-marks'
          ? parsed.marks : parsed;
        if (!imported || typeof imported !== 'object' || Array.isArray(imported)) {
          throw new Error('O ficheiro não contém um mapa de marcações válido.');
        }
        var normalized = Object.create(null);
        Object.keys(imported).forEach(function (key) {
          var mark = validMarkKey(key) ? normalizeMark(imported[key]) : null;
          if (mark) normalized[key] = mark;
        });
        if (!Object.keys(normalized).length && Object.keys(imported).length) {
          throw new Error('Não foram encontradas marcações reconhecidas.');
        }
        if (!window.confirm('Substituir as marcações atuais pelas ' +
            Object.keys(normalized).length + ' marcações do ficheiro?')) return;
        undoStack.push(cloneMarks(marks));
        if (undoStack.length > 30) undoStack.shift();
        marks = normalized;
        els.undo.disabled = false;
        saveMarks();
        renderChapter();
        showStatus('Marcações importadas com sucesso.', 'success');
      } catch (error) {
        showStatus('Não foi possível importar as marcações: ' + error.message, 'danger');
      } finally {
        els.importInput.value = '';
      }
    };
    reader.onerror = function () {
      showStatus('Não foi possível ler o ficheiro selecionado.', 'danger');
      els.importInput.value = '';
    };
    reader.readAsText(file);
  }

  document.querySelectorAll('.mark-style').forEach(function (button) {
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
      els.erase.classList.remove('active');
      els.erase.setAttribute('aria-pressed', 'false');
      savePreferences();
    });
    button.addEventListener('mousedown', function (event) { event.preventDefault(); });
  });

  els.book.addEventListener('change', populateChapters);
  els.chapter.addEventListener('change', function () {
    renderChapter();
    savePreferences();
  });
  els.printScope.addEventListener('change', savePreferences);
  els.autoArchiveCompleted.addEventListener('change', savePreferences);
  els.layout.addEventListener('change', function () {
    preferences.layout = els.layout.value;
    applyPreferences();
    savePreferences();
  });
  els.theme.addEventListener('change', function () {
    preferences.theme = els.theme.value;
    applyPreferences();
    savePreferences();
  });
  els.font.addEventListener('change', function () {
    preferences.font = els.font.value;
    applyPreferences();
    savePreferences();
  });
  els.size.addEventListener('input', function () {
    preferences.size = Number(els.size.value);
    applyPreferences();
    savePreferences();
  });
  els.spacing.addEventListener('input', function () {
    preferences.spacing = Number(els.spacing.value);
    applyPreferences();
    savePreferences();
  });
  els.verses.addEventListener('click', function (event) {
    var word = event.target.closest('.word');
    if (word) {
      if (keyboardWord && keyboardWord !== word) keyboardWord.tabIndex = -1;
      keyboardWord = word;
      keyboardWord.tabIndex = 0;
      updateImmersiveReader();
      if (!selectedWordKeys.includes(wordKeyFromElement(word))) {
        applyMarks([wordKeyFromElement(word)], true);
      }
    }
  });
  els.verses.addEventListener('keydown', function (event) {
    var word = event.target.closest('.word');
    if (!word) return;
    if ((event.key === 'PageUp' || event.key === 'PageDown') &&
        root.classList.contains('immersive-reading') &&
        !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      var verseWord = adjacentVerseWord(word, event.key === 'PageDown' ? 1 : -1);
      if (verseWord) focusKeyboardWord(verseWord);
      return;
    }
    if (event.key === 'Tab' && root.classList.contains('immersive-reading') &&
        !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      var tabNext = nextNavigableWord(els.verses, word, event.shiftKey ? -1 : 1);
      if (tabNext) focusKeyboardWord(tabNext);
      else els.immersive.focus();
      return;
    }
    if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') &&
        !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      var next = nextNavigableWord(
        els.verses, word, event.key === 'ArrowRight' ? 1 : -1
      );
      if (next) focusKeyboardWord(next);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      applyMarks([wordKeyFromElement(word)], true);
    }
  });
  els.keyboardStart.addEventListener('click', function (event) {
    event.preventDefault();
    var firstWord = firstNavigableWord(els.verses);
    if (!firstWord) {
      showStatus('Não há palavras disponíveis neste capítulo.', 'warning');
      return;
    }
    focusKeyboardWord(firstWord);
  });
  els.immersive.addEventListener('click', function () {
    setImmersiveMode(!root.classList.contains('immersive-reading'));
  });
  els.immersive.addEventListener('keydown', function (event) {
    if (event.key !== 'Tab' || !root.classList.contains('immersive-reading') ||
        !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    var word = lastNavigableWord(els.verses);
    if (word) focusKeyboardWord(word);
  });
  els.immersivePrevious.addEventListener('click', function () {
    var word = keyboardWord && adjacentVerseWord(keyboardWord, -1);
    if (word) focusKeyboardWord(word);
  });
  els.immersiveNext.addEventListener('click', function () {
    var word = keyboardWord && adjacentVerseWord(keyboardWord, 1);
    if (word) focusKeyboardWord(word);
  });
  els.immersiveNote.addEventListener('input', saveImmersiveNote);
  function onEscape(event) {
    if (event.key === 'Escape' && root.classList.contains('immersive-reading')) {
      setImmersiveMode(false);
    }
  }
  document.addEventListener('keydown', onEscape);
  els.verses.addEventListener('mouseup', captureSelection);
  els.verses.addEventListener('keyup', captureSelection);
  function onSelectionChange() {
    if (window.getSelection() && els.verses.contains(window.getSelection().anchorNode)) {
      captureSelection();
    }
  }
  document.addEventListener('selectionchange', onSelectionChange);
  els.applySelection.addEventListener('mousedown', function (event) { event.preventDefault(); });
  els.applySelection.addEventListener('click', function () {
    applyMarks(selectedWordKeys.slice(), false);
  });
  els.erase.addEventListener('click', toggleEraseMode);
  els.search.addEventListener('input', updateSearch);
  els.undo.addEventListener('click', undoLastAction);
  els.exportMarks.addEventListener('click', exportMarks);
  els.importMarks.addEventListener('click', function () { els.importInput.click(); });
  els.importInput.addEventListener('change', function () {
    importMarks(els.importInput.files[0]);
  });
  els.importArchive.addEventListener('click', function () {
    els.importArchiveInput.click();
  });
  els.importArchiveInput.addEventListener('change', function () {
    importMarkArchive(els.importArchiveInput.files[0]);
  });
  els.book.addEventListener('change', savePreferences);
  els.printButton.addEventListener('click', printSelection);
  els.clearChapter.addEventListener('click', clearChapterMarks);
  els.archiveChapter.addEventListener('click', archiveCurrentChapter);
  els.downloadArchive.addEventListener('click', downloadMarkArchive);
  function onAfterPrint() {
    els.printContent.replaceChildren();
  }
  window.addEventListener('afterprint', onAfterPrint);
  function onStorage(event) {
    if (event.key !== storageKey) return;
    try {
      var savedMarks = event.newValue ? JSON.parse(event.newValue) : {};
      if (!savedMarks || typeof savedMarks !== 'object' || Array.isArray(savedMarks)) {
        throw new Error('O conteúdo guardado não tem o formato esperado.');
      }
      var updated = Object.create(null);
      Object.keys(savedMarks).forEach(function (key) {
        var value = validMarkKey(key) ? normalizeMark(savedMarks[key]) : null;
        if (value) updated[key] = value;
      });
      marks = updated;
      undoStack = [];
      els.undo.disabled = true;
      Object.keys(wordElements).forEach(refreshWord);
      updateMarkSummary();
      updateImmersiveReader();
    } catch (error) {
      showStatus('Não foi possível ler as marcações guardadas: ' + error.message, 'warning');
    }
  }
  window.addEventListener('storage', onStorage);

  if (!books.length) {
    showStatus('Não foi possível carregar o texto ACF. Recarregue a página e tente novamente.', 'danger');
    els.printButton.disabled = true;
    return destroy;
  }
  readMarks();
  readImmersiveNotes();
  readPreferences();
  window.BibleMarkArchive.requestPersistentStorage();
  renderMarkArchive();
  applyPreferences();
  buildPalette();
  populateBooks();
  populateChapters();
  els.applySelection.disabled = true;
  els.printButton.disabled = true;
  loadPericopes().then(function () {
    renderChapter();
    els.printButton.disabled = false;
  }).catch(function (error) {
    showStatus('Não foi possível carregar as perícopes BSB: ' + error.message, 'warning');
    els.printButton.disabled = false;
  });
  return destroy;

  function destroy() {
    document.removeEventListener('keydown', onEscape);
    document.removeEventListener('selectionchange', onSelectionChange);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('storage', onStorage);
  }
  }

  // the legacy page has its elements in place when this script runs
  if (document.getElementById('verseList')) mount();
  return { mount: mount };
})();
