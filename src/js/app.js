(function () {
  'use strict';

  var AC = window.BibleAutocomplete;
  // Matos Soares loads on demand (dataloader.js), so read the globals at call time.
  var DATASET_GLOBALS = { pt: 'BIBLE_PT', ms: 'BIBLE_PT_MS', en: 'BIBLE_KJV' };
  var PT_LANGS = { pt: true, ms: true };
  var STORAGE_KEY = 'biblePracticeState';

  var state = {
    lang: 'pt',
    bookIdx: 0,
    chapterIdx: 0,
    verseIdx: 0,
    lookahead: 5,
    lenient: true,
    wordCount: 1,
    targetWords: [],
    startTime: null,
    timerHandle: null,
    completed: false
  };

  var els = {};

  function $(id) { return document.getElementById(id); }

  function cacheEls() {
    els.langSelect = $('langSelect');
    els.bookSelect = $('bookSelect');
    els.chapterSelect = $('chapterSelect');
    els.verseSelect = $('verseSelect');
    els.randomBtn = $('randomBtn');
    els.referenceLabel = $('referenceLabel');
    els.commentaryVerseLink = $('commentaryVerseLink');
    els.verseDisplay = $('verseDisplay');
    els.progressBar = $('progressBar');
    els.typingArea = $('typingArea');
    els.completeBtn = $('completeBtn');
    els.statusMsg = $('statusMsg');
    els.lookaheadRange = $('lookaheadRange');
    els.lookaheadValue = $('lookaheadValue');
    els.lenientCheck = $('lenientCheck');
    els.wordCountInput = $('wordCountInput');
    els.revealBtn = $('revealBtn');
    els.resetBtn = $('resetBtn');
    els.prevBtn = $('prevBtn');
    els.nextBtn = $('nextBtn');
    els.timerLabel = $('timerLabel');
    els.themeToggle = $('themeToggle');
    els.saveMemoBtn = $('saveMemoBtn');
    els.memoCountBadge = $('memoCountBadge');
    els.memoSearchInput = $('memoSearchInput');
    els.memoFilterSelect = $('memoFilterSelect');
    els.memoNextReviewBtn = $('memoNextReviewBtn');
    els.memoRandomReviewBtn = $('memoRandomReviewBtn');
    els.memoSummaryText = $('memoSummaryText');
    els.memoListContainer = $('memoListContainer');
  }

  function dataset() { return window[DATASET_GLOBALS[state.lang]] || []; }
  function currentBook() { return dataset()[state.bookIdx]; }
  function currentChapter() {
    var book = currentBook();
    return book ? book.chapters[state.chapterIdx] : null;
  }
  function currentVerseText() {
    var chapter = currentChapter();
    return chapter ? chapter[state.verseIdx] : '';
  }

  function chapterHasVerses(chapter) {
    return Array.isArray(chapter) && chapter.length > 0;
  }

  function findFirstNonEmptyChapter(book) {
    for (var i = 0; i < book.chapters.length; i++) {
      if (chapterHasVerses(book.chapters[i])) return i;
    }
    return 0;
  }

  // ---------- Populate selects ----------

  function populateBookSelect() {
    var books = dataset();
    els.bookSelect.innerHTML = books.map(function (b, i) {
      return '<option value="' + i + '">' + b.name + '</option>';
    }).join('');
  }

  function populateChapterSelect() {
    var book = currentBook();
    var opts = [];
    for (var i = 0; i < book.chapters.length; i++) {
      if (chapterHasVerses(book.chapters[i])) {
        opts.push('<option value="' + i + '">' + (i + 1) + '</option>');
      }
    }
    els.chapterSelect.innerHTML = opts.join('');
  }

  function populateVerseSelect() {
    var chapter = currentChapter();
    var opts = [];
    for (var i = 0; i < chapter.length; i++) {
      opts.push('<option value="' + i + '">' + (i + 1) + '</option>');
    }
    els.verseSelect.innerHTML = opts.join('');
  }

  // ---------- Load / render verse ----------

  function loadVerse(resetText) {
    var book = currentBook();
    if (!book) return;

    els.bookSelect.value = String(state.bookIdx);
    els.chapterSelect.value = String(state.chapterIdx);
    els.verseSelect.value = String(state.verseIdx);

    var reference = book.name + ' ' + (state.chapterIdx + 1) + ':' + (state.verseIdx + 1);
    els.referenceLabel.textContent = reference;
    var commentaryBooks = window.COMMENTARY_BOOK_IDS;
    els.commentaryVerseLink.classList.toggle('d-none', state.bookIdx >= commentaryBooks.length);
    if (state.bookIdx < commentaryBooks.length) {
      els.commentaryVerseLink.href = 'commentary.html?book=' + commentaryBooks[state.bookIdx] +
        '&chapter=' + (state.chapterIdx + 1) + '&verse=' + (state.verseIdx + 1);
    }

    state.targetWords = AC.splitWords(currentVerseText());
    state.completed = false;
    els.verseDisplay.classList.remove('reveal-all');
    els.statusMsg.textContent = '';
    els.statusMsg.className = 'small text-muted';
    renderEastonPanel();

    if (resetText !== false) {
      AC.removeGhost(els.typingArea);
      els.typingArea.textContent = '';
    }

    stopTimer();
    state.startTime = null;
    els.timerLabel.textContent = '00:00';

    updateAutocomplete();
    updateSaveMemoBtn();
    window.VerseSuggestions.record(state.bookIdx, state.chapterIdx + 1, state.verseIdx + 1);
    window.VerseSuggestions.render(dataset());
    els.typingArea.focus();
    saveState();
  }

  function renderEastonPanel() {
    // Dictionaries are matched against the Portuguese text in Portuguese
    // practice and against the KJV text in English practice.
    window.StudyPanel.show({
      bookIdx: state.bookIdx,
      chapter: state.chapterIdx + 1,
      verse: state.verseIdx + 1,
      words: state.targetWords,
      isPt: !!PT_LANGS[state.lang]
    }, 'single:' + state.bookIdx + ':' + state.chapterIdx + ':' + state.verseIdx);
  }

  function render(typedText) {
    var typedWords = AC.splitWords(typedText);
    var lenient = state.lenient;
    var lookahead = state.lookahead;
    var correctCount = 0;

    var highlightSpans = window.BibleHighlight ? window.BibleHighlight.computeSpans(state.targetWords) : [];

    var html = state.targetWords.map(function (target, i) {
      var cls, text;
      if (i < typedWords.length) {
        var match = lenient
          ? AC.normalizeWordForCompare(typedWords[i]) === AC.normalizeWordForCompare(target)
          : typedWords[i] === target;
        if (match) correctCount++;
        cls = match ? 'word-correct' : 'word-wrong';
        text = target;
      } else if (i < typedWords.length + lookahead) {
        cls = 'word-hint';
        text = target;
      } else {
        cls = 'word-hidden';
        text = target;
      }

      var styleAttr = '';
      if (cls !== 'word-hidden' && highlightSpans[i]) {
        cls += ' word-keyword';
        styleAttr = ' style="color:' + highlightSpans[i].color + ';background-color:' + highlightSpans[i].backgroundColor + ';"';
      }

      return '<span class="word ' + cls + '"' + styleAttr + '>' + escapeHtml(text) + '</span>';
    }).join(' ');

    els.verseDisplay.innerHTML = html;

    var total = state.targetWords.length;
    var percent = total ? Math.round((correctCount / total) * 100) : 0;
    els.progressBar.style.width = percent + '%';
    els.progressBar.className = 'progress-bar' + (percent === 100 ? ' bg-success' : '');

    if (total && correctCount === total && typedWords.length >= total && !state.completed) {
      state.completed = true;
      stopTimer();
      var reviewedCount = window.BibleMemoList
        ? window.BibleMemoList.recordReviewForVerse(state.bookIdx, state.chapterIdx + 1, state.verseIdx + 1)
        : 0;
      els.statusMsg.textContent = 'Versiculo completo! Toque em "Proximo verso" para continuar.' +
        (reviewedCount ? ' (+1 revisão registada na lista de memorização)' : '');
      els.statusMsg.className = 'small text-success';
    } else if (typedWords.length > total) {
      els.statusMsg.textContent = 'Texto mais longo que o versículo — verifique se não repetiu palavras.';
      els.statusMsg.className = 'small text-warning';
    } else if (!state.completed) {
      els.statusMsg.textContent = correctCount + ' / ' + total + ' palavras corretas (Tab autocompleta a palavra)';
      els.statusMsg.className = 'small text-muted';
    }
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ---------- Autocomplete wiring ----------

  function updateAutocomplete() {
    AC.removeGhost(els.typingArea);
    var offset = AC.getCaretOffset(els.typingArea);
    var fullText = AC.stripCaretAnchors(els.typingArea.textContent);
    AC.rebuildHighlightedContent(els.typingArea, fullText, offset);

    var context = { words: state.targetWords, anchorOffset: 0 };
    var result = AC.computeSuggestion(fullText, offset, context, state.lenient, state.wordCount);

    els.completeBtn.disabled = !(result && result.suggestion);
    if (result && result.suggestion) {
      AC.insertGhost(els.typingArea, offset, result.suggestion);
    }

    render(fullText);
  }

  // ---------- Timer ----------

  function stopTimer() {
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function ensureTimerRunning() {
    if (state.timerHandle || state.completed) return;
    state.startTime = state.startTime || Date.now();
    state.timerHandle = setInterval(updateTimerLabel, 1000);
  }

  function updateTimerLabel() {
    if (!state.startTime) return;
    var elapsed = Math.floor((Date.now() - state.startTime) / 1000);
    var mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
    var ss = String(elapsed % 60).padStart(2, '0');
    els.timerLabel.textContent = mm + ':' + ss;
  }

  // ---------- Navigation ----------

  function stepVerse(direction) {
    var book = currentBook();
    var chapter = currentChapter();

    var newVerse = state.verseIdx + direction;
    if (newVerse >= 0 && newVerse < chapter.length) {
      state.verseIdx = newVerse;
      loadVerse();
      return;
    }

    var chapterIdx = state.chapterIdx;
    do {
      chapterIdx += direction;
      if (chapterIdx < 0) {
        state.bookIdx = (state.bookIdx - 1 + dataset().length) % dataset().length;
        book = currentBook();
        chapterIdx = book.chapters.length - 1;
      } else if (chapterIdx >= book.chapters.length) {
        state.bookIdx = (state.bookIdx + 1) % dataset().length;
        book = currentBook();
        chapterIdx = 0;
      }
    } while (!chapterHasVerses(book.chapters[chapterIdx]));

    state.chapterIdx = chapterIdx;
    state.verseIdx = direction > 0 ? 0 : book.chapters[chapterIdx].length - 1;
    loadVerse();
  }

  function pickRandomIndices() {
    var books = dataset();
    var bookIdx = Math.floor(Math.random() * books.length);
    var book = books[bookIdx];
    var nonEmptyChapters = [];
    for (var i = 0; i < book.chapters.length; i++) {
      if (chapterHasVerses(book.chapters[i])) nonEmptyChapters.push(i);
    }
    var chapterIdx = nonEmptyChapters[Math.floor(Math.random() * nonEmptyChapters.length)];
    var verseIdx = Math.floor(Math.random() * book.chapters[chapterIdx].length);
    return { bookIdx: bookIdx, chapterIdx: chapterIdx, verseIdx: verseIdx };
  }

  function pickRandom() {
    var picked = pickRandomIndices();
    state.bookIdx = picked.bookIdx;
    state.chapterIdx = picked.chapterIdx;
    state.verseIdx = picked.verseIdx;
    populateChapterSelect();
    populateVerseSelect();
    loadVerse();
  }

  // Jump to a reference (1-based chapter/verse) from the study panel's links.
  // Switches to a Portuguese translation if needed, and to the single-verse tab.
  function goTo(bookIdx, chapter, verse) {
    if (!PT_LANGS[state.lang]) {
      state.lang = 'pt';
      els.langSelect.value = 'pt';
      populateBookSelect();
    }
    var book = dataset()[bookIdx];
    if (!book || !chapterHasVerses(book.chapters[chapter - 1])) return;
    state.bookIdx = bookIdx;
    state.chapterIdx = chapter - 1;
    state.verseIdx = Math.min(Math.max(verse - 1, 0), book.chapters[chapter - 1].length - 1);
    populateChapterSelect();
    populateVerseSelect();
    var tabBtn = $('tab-single-btn');
    if (tabBtn && window.bootstrap) window.bootstrap.Tab.getOrCreateInstance(tabBtn).show();
    loadVerse();
  }
  window.BibleNav = { goTo: goTo };

  // ---------- Persistence ----------

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        lang: state.lang,
        bookIdx: state.bookIdx,
        chapterIdx: state.chapterIdx,
        verseIdx: state.verseIdx,
        lookahead: state.lookahead,
        lenient: state.lenient,
        wordCount: state.wordCount
      }));
    } catch (e) { /* ignore (private mode, storage disabled, etc.) */ }
  }

  function loadSavedState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  // ---------- Theme ----------

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    try { localStorage.setItem('biblePracticeTheme', theme); } catch (e) { /* ignore */ }
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('biblePracticeTheme'); } catch (e) { /* ignore */ }
    var theme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(theme);
  }

  // ---------- Wiring ----------

  function onLangChange() {
    var wanted = els.langSelect.value;
    if (wanted === 'ms' && !window.BIBLE_PT_MS) {
      // Matos Soares is not part of the initial load: fetch it, then switch.
      els.langSelect.disabled = true;
      window.DataLoader.load('bible_ms').then(function (ok) {
        els.langSelect.disabled = false;
        if (!ok) { els.langSelect.value = state.lang; return; }
        applyLang(wanted);
      });
      return;
    }
    applyLang(wanted);
  }

  function applyLang(lang) {
    state.lang = lang;
    if (!dataset().length) return;
    state.bookIdx = Math.min(state.bookIdx, dataset().length - 1);
    populateBookSelect();
    var book = currentBook();
    state.chapterIdx = Math.min(state.chapterIdx, book.chapters.length - 1);
    if (!chapterHasVerses(book.chapters[state.chapterIdx])) {
      state.chapterIdx = findFirstNonEmptyChapter(book);
    }
    populateChapterSelect();
    var chapter = currentChapter();
    state.verseIdx = Math.min(state.verseIdx, chapter.length - 1);
    populateVerseSelect();
    loadVerse();
  }

  function onBookChange() {
    state.bookIdx = Number(els.bookSelect.value);
    state.chapterIdx = findFirstNonEmptyChapter(currentBook());
    populateChapterSelect();
    state.verseIdx = 0;
    populateVerseSelect();
    loadVerse();
  }

  function onChapterChange() {
    state.chapterIdx = Number(els.chapterSelect.value);
    state.verseIdx = 0;
    populateVerseSelect();
    loadVerse();
  }

  function onVerseChange() {
    state.verseIdx = Number(els.verseSelect.value);
    loadVerse();
  }

  function bindEvents() {
    els.langSelect.addEventListener('change', onLangChange);
    els.bookSelect.addEventListener('change', onBookChange);
    els.chapterSelect.addEventListener('change', onChapterChange);
    els.verseSelect.addEventListener('change', onVerseChange);
    els.randomBtn.addEventListener('click', pickRandom);

    els.typingArea.addEventListener('input', function () {
      ensureTimerRunning();
      updateAutocomplete();
      saveState();
    });

    function acceptSuggestion() {
      if (AC.acceptGhost(els.typingArea)) {
        ensureTimerRunning();
        updateAutocomplete();
        saveState();
      }
    }

    els.completeBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    els.completeBtn.addEventListener('click', acceptSuggestion);
    els.typingArea.addEventListener('pointerdown', function (e) {
      if (e.target.classList.contains('ac-ghost')) e.preventDefault();
    });

    els.typingArea.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        acceptSuggestion();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        AC.removeGhost(els.typingArea);
        AC.insertPlainText('\n');
        updateAutocomplete();
      }
    });

    ['keyup', 'click'].forEach(function (evt) {
      els.typingArea.addEventListener(evt, function (e) {
        if (evt === 'click' && e.target.classList.contains('ac-ghost')) {
          acceptSuggestion();
          return;
        }
        if (evt === 'keyup' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(e.key) === -1) return;
        updateAutocomplete();
      });
    });

    els.lookaheadRange.addEventListener('input', function () {
      state.lookahead = Number(els.lookaheadRange.value);
      els.lookaheadValue.textContent = String(state.lookahead);
      updateAutocomplete();
      saveState();
    });

    els.lenientCheck.addEventListener('change', function () {
      state.lenient = els.lenientCheck.checked;
      updateAutocomplete();
      saveState();
    });

    els.wordCountInput.addEventListener('change', function () {
      var value = Math.max(1, Math.min(10, Number(els.wordCountInput.value) || 1));
      els.wordCountInput.value = String(value);
      state.wordCount = value;
      updateAutocomplete();
      saveState();
    });

    els.revealBtn.addEventListener('click', function () {
      els.verseDisplay.classList.toggle('reveal-all');
    });

    els.resetBtn.addEventListener('click', function () {
      AC.removeGhost(els.typingArea);
      els.typingArea.textContent = '';
      loadVerse(false);
    });

    els.prevBtn.addEventListener('click', function () { stepVerse(-1); });
    els.nextBtn.addEventListener('click', function () { stepVerse(1); });

    els.themeToggle.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-bs-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    if (els.saveMemoBtn) {
      els.saveMemoBtn.addEventListener('click', toggleCurrentVerseMemo);
    }
    if (els.memoSearchInput) {
      els.memoSearchInput.addEventListener('input', renderMemoList);
    }
    if (els.memoFilterSelect) {
      els.memoFilterSelect.addEventListener('change', renderMemoList);
    }
    if (els.memoNextReviewBtn) {
      els.memoNextReviewBtn.addEventListener('click', function () { startMemoReview('next'); });
    }
    if (els.memoRandomReviewBtn) {
      els.memoRandomReviewBtn.addEventListener('click', function () { startMemoReview('random'); });
    }
    window.addEventListener('memolistchange', function () {
      updateSaveMemoBtn();
      renderMemoList();
    });
    window.addEventListener('storage', function (e) {
      if (e.key === 'bibleMemoList.v1') {
        updateSaveMemoBtn();
        renderMemoList();
      }
    });
  }

  function currentMemoKey() {
    if (!window.BibleMemoList) return '';
    return window.BibleMemoList.makeKey(state.bookIdx, state.chapterIdx + 1, state.verseIdx + 1, state.verseIdx + 1);
  }

  function updateSaveMemoBtn() {
    if (!window.BibleMemoList) return;
    if (els.memoCountBadge) {
      els.memoCountBadge.textContent = String(window.BibleMemoList.count());
    }
    if (!els.saveMemoBtn) return;
    var saved = window.BibleMemoList.has(currentMemoKey());
    els.saveMemoBtn.classList.toggle('btn-success', saved);
    els.saveMemoBtn.classList.toggle('btn-outline-primary', !saved);
    els.saveMemoBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    els.saveMemoBtn.innerHTML = saved
      ? '<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i> Na lista'
      : '<i class="bi bi-bookmark-plus" aria-hidden="true"></i> Memorizar';
  }

  function toggleCurrentVerseMemo() {
    var book = currentBook();
    if (!window.BibleMemoList || !book) return;
    var chapterNum = state.chapterIdx + 1;
    var verseNum = state.verseIdx + 1;
    var ref = book.name + ' ' + chapterNum + ':' + verseNum;
    window.BibleMemoList.toggle({
      bookIdx: state.bookIdx,
      chapter: chapterNum,
      verseStart: verseNum,
      verseEnd: verseNum,
      reference: ref,
      source: 'manual'
    });
    updateSaveMemoBtn();
    renderMemoList();
  }

  function verseRangeText(bookIdx, chapter, verseStart, verseEnd) {
    var books = dataset();
    var book = books[bookIdx] || (window.BIBLE_PT && window.BIBLE_PT[bookIdx]);
    if (!book || !book.chapters[chapter - 1]) return '';
    var ch = book.chapters[chapter - 1];
    var parts = [];
    for (var v = verseStart; v <= verseEnd; v++) {
      if (ch[v - 1]) parts.push(verseEnd > verseStart ? (v + '. ' + ch[v - 1]) : ch[v - 1]);
    }
    return parts.join(' ');
  }

  function sourceLabel(source) {
    if (source === 'tcr') return 'Cadeia Thompson';
    if (source === 'crossrefs') return 'Referências cruzadas';
    if (source === 'study-books') return 'Livros de estudo';
    return 'Prática bíblica';
  }

  function formatReviewInfo(item) {
    var count = item.reviewCount || 0;
    var countText = count === 1 ? 'Revisto 1 vez' : 'Revisto ' + count + ' vezes';
    if (!item.lastReviewedAt) return countText;
    var d = new Date(item.lastReviewedAt);
    return countText + ' · último: ' + d.toLocaleDateString('pt-PT');
  }

  function filteredMemoItems() {
    if (!window.BibleMemoList) return [];
    var items = window.BibleMemoList.getAll();
    var filter = els.memoFilterSelect ? els.memoFilterSelect.value : 'all';
    var query = els.memoSearchInput ? els.memoSearchInput.value.trim().toLowerCase() : '';
    return items.filter(function (item) {
      if (filter === 'learning' && item.mastered) return false;
      if (filter === 'mastered' && !item.mastered) return false;
      if (!query) return true;
      var text = verseRangeText(item.bookIdx, item.chapter, item.verseStart, item.verseEnd).toLowerCase();
      return item.reference.toLowerCase().indexOf(query) !== -1 ||
        (item.note && item.note.toLowerCase().indexOf(query) !== -1) ||
        (item.context && item.context.toLowerCase().indexOf(query) !== -1) ||
        text.indexOf(query) !== -1;
    });
  }

  function startMemoReview(mode) {
    if (!window.BibleMemoList) return;
    var pool = filteredMemoItems();
    if (!pool.length) pool = window.BibleMemoList.getAll();
    if (!pool.length) return;
    var chosen;
    if (mode === 'random') {
      chosen = pool[Math.floor(Math.random() * pool.length)];
    } else {
      var sorted = pool.slice().sort(function (a, b) {
        if (!!a.mastered !== !!b.mastered) return a.mastered ? 1 : -1;
        return (a.lastReviewedAt || 0) - (b.lastReviewedAt || 0);
      });
      chosen = sorted[0];
    }
    if (chosen) goTo(chosen.bookIdx, chosen.chapter, chosen.verseStart);
  }

  function renderMemoList() {
    if (!els.memoListContainer || !window.BibleMemoList) return;
    var all = window.BibleMemoList.getAll();
    if (els.memoCountBadge) els.memoCountBadge.textContent = String(all.length);
    var items = filteredMemoItems();
    var masteredCount = all.filter(function (i) { return i.mastered; }).length;
    if (els.memoNextReviewBtn) els.memoNextReviewBtn.disabled = all.length === 0;
    if (els.memoRandomReviewBtn) els.memoRandomReviewBtn.disabled = all.length === 0;
    if (els.memoSummaryText) {
      els.memoSummaryText.textContent = all.length
        ? all.length + ' versículo(s) guardado(s) · ' + masteredCount + ' gravado(s) na mente · ' +
          (all.length - masteredCount) + ' em prática'
        : 'Ainda não guardou versículos para memorização.';
    }

    els.memoListContainer.innerHTML = '';
    if (!all.length) {
      var empty = document.createElement('div');
      empty.className = 'alert alert-info mb-0';
      empty.innerHTML = 'Clique em <strong>Memorizar</strong> na prática de verso único, ou explore a ' +
        '<a href="tcr-chain.html">Cadeia Thompson</a> e as <a href="crossrefs.html">Referências cruzadas</a> ' +
        'para enviar versículos diretamente para aqui.';
      els.memoListContainer.appendChild(empty);
      return;
    }
    if (!items.length) {
      var noMatch = document.createElement('p');
      noMatch.className = 'text-muted mb-0';
      noMatch.textContent = 'Nenhum versículo corresponde ao filtro atual.';
      els.memoListContainer.appendChild(noMatch);
      return;
    }

    items.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'card' + (item.mastered ? ' border-success' : '');
      var body = document.createElement('div');
      body.className = 'card-body py-2 px-3';

      var top = document.createElement('div');
      top.className = 'd-flex flex-wrap justify-content-between align-items-center gap-2 mb-1';

      var left = document.createElement('div');
      left.className = 'd-flex flex-wrap align-items-center gap-2';
      var refEl = document.createElement('strong');
      refEl.className = 'text-primary';
      refEl.textContent = item.reference;
      var srcBadge = document.createElement('span');
      srcBadge.className = 'badge text-bg-light border';
      srcBadge.textContent = sourceLabel(item.source);
      left.appendChild(refEl);
      left.appendChild(srcBadge);
      if (item.context) {
        var ctxEl = document.createElement('span');
        ctxEl.className = 'small text-secondary';
        ctxEl.textContent = item.context;
        left.appendChild(ctxEl);
      }

      var right = document.createElement('div');
      right.className = 'd-flex flex-wrap gap-1';

      var practiceBtn = document.createElement('button');
      practiceBtn.type = 'button';
      practiceBtn.className = 'btn btn-primary btn-sm';
      practiceBtn.innerHTML = '<i class="bi bi-pencil-square" aria-hidden="true"></i> Praticar';
      practiceBtn.addEventListener('click', function () {
        goTo(item.bookIdx, item.chapter, item.verseStart);
      });

      var masteredBtn = document.createElement('button');
      masteredBtn.type = 'button';
      masteredBtn.className = 'btn btn-sm ' + (item.mastered ? 'btn-success' : 'btn-outline-success');
      masteredBtn.innerHTML = item.mastered
        ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> Gravado'
        : '<i class="bi bi-check-circle" aria-hidden="true"></i> Marcar gravado';
      masteredBtn.addEventListener('click', function () {
        window.BibleMemoList.toggleMastered(item.key);
        renderMemoList();
      });

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-outline-danger btn-sm';
      removeBtn.title = 'Remover da lista';
      removeBtn.setAttribute('aria-label', 'Remover ' + item.reference);
      removeBtn.innerHTML = '<i class="bi bi-trash" aria-hidden="true"></i>';
      removeBtn.addEventListener('click', function () {
        window.BibleMemoList.remove(item.key);
        updateSaveMemoBtn();
        renderMemoList();
      });

      right.appendChild(practiceBtn);
      right.appendChild(masteredBtn);
      right.appendChild(removeBtn);
      top.appendChild(left);
      top.appendChild(right);

      var textEl = document.createElement('p');
      textEl.className = 'mb-2 small';
      textEl.textContent = verseRangeText(item.bookIdx, item.chapter, item.verseStart, item.verseEnd) ||
        'Texto indisponível nesta tradução.';

      var bottom = document.createElement('div');
      bottom.className = 'd-flex flex-wrap align-items-center gap-2';
      var noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'form-control form-control-sm flex-fill';
      noteInput.placeholder = 'Nota de prazer / sentido do versículo (ex.: paz transbordante e confiança)…';
      noteInput.value = item.note || '';
      noteInput.addEventListener('change', function () {
        window.BibleMemoList.updateNote(item.key, noteInput.value);
      });
      var statsEl = document.createElement('span');
      statsEl.className = 'small text-muted text-nowrap';
      statsEl.textContent = formatReviewInfo(item);

      bottom.appendChild(noteInput);
      bottom.appendChild(statsEl);

      body.appendChild(top);
      body.appendChild(textEl);
      body.appendChild(bottom);
      card.appendChild(body);
      els.memoListContainer.appendChild(card);
    });
  }

  function init() {
    cacheEls();
    initTheme();

    var saved = loadSavedState();
    if (saved) {
      state.lang = saved.lang || 'pt';
      state.bookIdx = saved.bookIdx || 0;
      state.chapterIdx = saved.chapterIdx || 0;
      state.verseIdx = saved.verseIdx || 0;
      state.lookahead = (typeof saved.lookahead === 'number') ? saved.lookahead : 5;
      state.lenient = (typeof saved.lenient === 'boolean') ? saved.lenient : true;
      state.wordCount = (typeof saved.wordCount === 'number') ? saved.wordCount : 1;
    }

    if (!window[DATASET_GLOBALS[state.lang]]) state.lang = 'pt'; // e.g. Matos Soares failed to load
    els.langSelect.value = state.lang;
    els.lookaheadRange.value = String(state.lookahead);
    els.lookaheadValue.textContent = String(state.lookahead);
    els.lenientCheck.checked = state.lenient;
    els.wordCountInput.value = String(state.wordCount);

    var params = new URLSearchParams(window.location.search);
    var urlBook = params.get('book');
    var urlChapter = params.get('chapter');
    var urlVerse = params.get('verse');
    if (urlBook !== null && urlChapter !== null) {
      var b = Number(urlBook);
      var c = Number(urlChapter) - 1;
      var v = urlVerse !== null ? Number(urlVerse) - 1 : 0;
      if (!isNaN(b) && dataset()[b] && !isNaN(c) && chapterHasVerses(dataset()[b].chapters[c])) {
        state.bookIdx = b;
        state.chapterIdx = c;
        state.verseIdx = Math.min(Math.max(isNaN(v) ? 0 : v, 0), dataset()[b].chapters[c].length - 1);
      }
    }

    populateBookSelect();

    var book = dataset()[state.bookIdx];
    if (!book || !chapterHasVerses(book.chapters[state.chapterIdx])) {
      state.bookIdx = Math.min(state.bookIdx, dataset().length - 1);
      book = currentBook();
      state.chapterIdx = findFirstNonEmptyChapter(book);
      state.verseIdx = 0;
    }
    populateChapterSelect();
    var chapter = currentChapter();
    state.verseIdx = Math.min(state.verseIdx, Math.max(chapter.length - 1, 0));
    populateVerseSelect();

    bindEvents();
    loadVerse();
    window.VerseSuggestions.init(function (bookIdx, chapter, verse) {
      var book = dataset()[bookIdx];
      if (!book || !book.chapters[chapter - 1] || !book.chapters[chapter - 1][verse - 1]) return;
      state.bookIdx = bookIdx;
      state.chapterIdx = chapter - 1;
      state.verseIdx = verse - 1;
      populateChapterSelect();
      populateVerseSelect();
      loadVerse();
    }, dataset(), [state.bookIdx, state.chapterIdx + 1, state.verseIdx + 1]);
    renderMemoList();

    if (params.get('tab') === 'memo') {
      var memoTabBtn = $('tab-memo-btn');
      if (memoTabBtn && window.bootstrap) window.bootstrap.Tab.getOrCreateInstance(memoTabBtn).show();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    // A saved Matos Soares session must have its Bible before the first render.
    var saved = loadSavedState();
    if (saved && saved.lang === 'ms' && !window.BIBLE_PT_MS) window.DataLoader.load('bible_ms').then(init);
    else init();
  });
})();
