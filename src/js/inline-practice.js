// A small free-practice box that opens right under a "Prática livre" button
// (Sabbath School page): the references go one per line, the verse is
// written after each one and Tab completes the next word(s), exactly as in
// index.html's free practice — but without leaving the page. The only option
// is how many words each Tab completes. What is written stays in this
// browser, per list of verses.
window.InlinePractice = (function () {
  'use strict';

  var AC = window.BibleAutocomplete;
  var WORDS_KEY = 'sabbathSchool.practiceWords.v1';
  var TEXT_KEY = 'sabbathSchool.inlinePractice.v1';
  var MAX_SAVED = 200;

  function el(tag, className, text) {
    var n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }

  function wordsPerTab() {
    var n = Number(localStorage.getItem(WORDS_KEY));
    return n >= 1 && n <= 10 ? n : 1;
  }

  function hash(text) {
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + ':' + text.length;
  }

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(TEXT_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function save(key, text) {
    try {
      var all = readSaved();
      all[key] = { t: text, at: Date.now() };
      var keys = Object.keys(all);
      if (keys.length > MAX_SAVED) {
        keys.sort(function (a, b) { return all[a].at - all[b].at; })
          .slice(0, keys.length - MAX_SAVED).forEach(function (k) { delete all[k]; });
      }
      localStorage.setItem(TEXT_KEY, JSON.stringify(all));
    } catch (e) { /* storage full: the text stays on screen */ }
  }

  function lineOffsets(text) {
    var lines = text.split('\n'), offsets = [], acc = 0;
    for (var i = 0; i < lines.length; i++) { offsets.push(acc); acc += lines[i].length + 1; }
    return { lines: lines, offsets: offsets };
  }

  function lineAt(offsets, caret) {
    var idx = 0;
    for (var i = 0; i < offsets.length; i++) { if (offsets[i] <= caret) idx = i; else break; }
    return idx;
  }

  // Is the saved practice of this list of verses finished? (known without opening the box)
  function isDone(lines, dataset) {
    var saved = readSaved()[hash(lines.join('\n'))];
    dataset = dataset || window.BIBLE_PT;
    if (!saved || !saved.t || !dataset || !AC) return false;
    return /\d+:\d+/.test(saved.t) && AC.nextOpenLineOffset(saved.t, -1, dataset, true) < 0;
  }

  // "✓ Prática concluída" on the button itself, so it is seen before the box is opened.
  function mark(button, lines, dataset) {
    if (!button || !lines || !lines.length) return;
    var badge = button.querySelector('.ss-ipractice-done');
    if (isDone(lines, dataset)) {
      if (!badge) {
        badge = el('span', 'ss-ipractice-done badge text-bg-success ms-2', '✓ Prática concluída');
        button.appendChild(badge);
      }
    } else if (badge) {
      badge.remove();
    }
  }

  // lines: ["Gênesis 6:9", ...]; options.openFull(): opens the full free practice page.
  function create(lines, options) {
    options = options || {};
    // the texts to type: the Bible by default, or {dataset, unit} for any other text (a book's paragraphs: «Livro cap:parágrafo»)
    var dataset = options.dataset || window.BIBLE_PT || [];
    var unit = options.unit || ['versículo', 'versículos'];
    var key = hash(lines.join('\n'));
    var box = el('div', 'ss-ipractice');
    var layout = el('div', 'ss-ipractice-layout');
    var workspace = el('div', 'ss-ipractice-workspace');
    var contextPanel = options.source ? el('aside', 'ss-practice-context') : null;
    if (contextPanel) {
      contextPanel.setAttribute('aria-label', 'Contexto do documento de origem');
      contextPanel.hidden = true;
    }
    var bar = el('div', 'd-flex flex-wrap align-items-center gap-2 mb-1');
    bar.appendChild(el('span', 'small fw-semibold', 'Prática livre · ' + lines.length + (lines.length === 1 ? unit[0] : unit[1])));
    var label = el('label', 'small mb-0 ms-auto', 'Palavras por Tab');
    var count = el('input', 'form-control form-control-sm ss-ipractice-count');
    count.type = 'number';
    count.min = '1';
    count.max = '10';
    count.value = String(wordsPerTab());
    count.id = 'ipc' + Math.random().toString(36).slice(2, 8);
    label.htmlFor = count.id;
    bar.appendChild(label);
    bar.appendChild(count);
    var complete = el('button', 'btn btn-outline-primary btn-sm', 'Completar');
    complete.type = 'button';
    complete.disabled = true;
    complete.title = 'Completar a sugestão (o mesmo que Tab)';
    bar.appendChild(complete);
    workspace.appendChild(bar);

    var editor = el('div', 'form-control editable-area ss-ipractice-editor');
    editor.contentEditable = 'true';
    editor.spellcheck = false;
    editor.setAttribute('role', 'textbox');
    editor.setAttribute('aria-multiline', 'true');
    editor.setAttribute('aria-label', 'Prática livre: escreva cada ' + unit[0] + ' à frente da sua referência');
    var saved = readSaved()[key];
    var initial = saved ? saved.t : lines.map(function (l) { return l + ' '; }).join('\n');
    editor.textContent = initial;
    var done = el('div', 'alert alert-success py-1 px-2 small mb-1');
    done.setAttribute('role', 'status');
    done.hidden = true;
    workspace.appendChild(done);
    workspace.appendChild(editor);

    // Letter size (shared with the practice page's appearance settings) and full screen: in every box, wherever it shows.
    var SETTINGS_KEY = 'bibleEditorAppearance';
    function readSize() {
      try { var n = Number(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}').fontSize); return n >= 8 && n <= 40 ? n : 17; } catch (e) { return 17; }
    }
    function saveSize(n) {
      try { var o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'); o.fontSize = n; localStorage.setItem(SETTINGS_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
    }
    var size = readSize();
    var smaller = el('button', 'btn btn-outline-secondary btn-sm', 'A−');
    var bigger = el('button', 'btn btn-outline-secondary btn-sm', 'A+');
    var sizeLabel = el('span', 'small text-secondary');
    var fullButton = el('button', 'btn btn-outline-secondary btn-sm', 'Ecrã inteiro');
    [smaller, bigger, fullButton].forEach(function (b) { b.type = 'button'; });
    smaller.title = 'Diminuir a letra';
    smaller.setAttribute('aria-label', 'Diminuir a letra');
    bigger.title = 'Aumentar a letra';
    bigger.setAttribute('aria-label', 'Aumentar a letra');
    fullButton.setAttribute('aria-pressed', 'false');
    function applySize() {
      box.style.setProperty('--ip-size', size + 'px');
      editor.style.fontSize = size + 'px';
      editor.style.lineHeight = (size * 1.8) + 'px';
      sizeLabel.textContent = size + 'px';
      smaller.disabled = size <= 8;
      bigger.disabled = size >= 40;
    }
    smaller.addEventListener('click', function () { size = Math.max(8, size - 1); saveSize(size); applySize(); });
    bigger.addEventListener('click', function () { size = Math.min(40, size + 1); saveSize(size); applySize(); });
    applySize();

    var isFull = false;
    var usedNative = false;
    function onKey(e) { if (e.key === 'Escape' && !usedNative) setFull(false); }
    function onNativeChange() {
      if (!box.isConnected) { setFull(false); return; }
      if (isFull && usedNative && document.fullscreenElement !== box) setFull(false);
    }
    function setFull(on) {
      if (on === isFull) return;
      isFull = on;
      var st = box.style;
      if (on) {
        var bg = window.getComputedStyle(document.body).backgroundColor;
        if (!bg || bg === 'rgba(0, 0, 0, 0)') bg = '#fff';
        st.position = 'fixed'; st.top = '0'; st.right = '0'; st.bottom = '0'; st.left = '0'; st.zIndex = '2000';
        st.overflowY = 'auto'; st.borderRadius = '0'; st.background = bg; st.maxWidth = 'none'; st.padding = '1rem 1.5rem';
        editor.style.minHeight = 'calc(100vh - 12rem)';
        document.addEventListener('keydown', onKey);
        document.addEventListener('fullscreenchange', onNativeChange);
        usedNative = false;
        // the real full screen when the browser allows it (also out of a panel that moves); else this overlay is enough
        try {
          var asked = box.requestFullscreen && box.requestFullscreen();
          if (asked && asked.then) asked.then(function () { usedNative = true; }, function () { /* overlay only */ });
        } catch (e) { /* overlay only */ }
      } else {
        ['position', 'top', 'right', 'bottom', 'left', 'zIndex', 'overflowY', 'borderRadius', 'background', 'maxWidth', 'padding'].forEach(function (p) { st[p] = ''; });
        editor.style.minHeight = '';
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('fullscreenchange', onNativeChange);
        if (document.fullscreenElement === box && document.exitFullscreen) document.exitFullscreen();
        usedNative = false;
      }
      fullButton.textContent = on ? 'Reduzir (Esc)' : 'Ecrã inteiro';
      fullButton.setAttribute('aria-pressed', String(on));
    }
    fullButton.addEventListener('click', function () { setFull(!isFull); });
    bar.appendChild(smaller);
    bar.appendChild(sizeLabel);
    bar.appendChild(bigger);
    bar.appendChild(fullButton);

    var foot = el('div', 'd-flex flex-wrap align-items-center gap-2 mt-1');
    var status = el('span', 'small text-secondary me-auto', 'Escreva o ' + unit[0] + ' à frente de cada referência; Tab completa a palavra seguinte.');
    foot.appendChild(status);
    var restart = el('button', 'btn btn-link btn-sm p-0', 'Recomeçar');
    restart.type = 'button';
    foot.appendChild(restart);
    if (options.openFull) {
      var full = el('button', 'btn btn-link btn-sm p-0', 'Abrir na página de prática livre');
      full.type = 'button';
      full.addEventListener('click', function () { options.openFull(); });
      foot.appendChild(full);
    }
    // Meditar: the guided page where this verse is typed again in several rounds (frontend/src/pages/meditate.tsx)
    var currentRef = '';
    var meditate = el('button', 'btn btn-link btn-sm p-0', 'Meditar neste versículo');
    meditate.type = 'button';
    meditate.title = 'Escrever este versículo em várias voltas, com ênfase, paráfrase e oração';
    meditate.addEventListener('click', function () {
      var target = currentRef;
      if (!target) {  // the cursor is not on a verse yet: the first reference of the practice
        var first = AC.findReferenceContext(lineOffsets(text()).lines, 0);
        var firstVerse = first && AC.getVerseWords(dataset, first.book, first.chapter, first.verse);
        if (firstVerse) target = firstVerse.bookIdx + '.' + first.chapter + '.' + first.verse;
      }
      var url = '/app/praticar/meditar' + (target ? '?ref=' + target : '');
      (window.top || window).location.assign(url);
    });
    // only a verse can be meditated on (not the paragraph of a book)
    if (!options.dataset) foot.appendChild(meditate);
    workspace.appendChild(foot);
    layout.appendChild(workspace);
    if (contextPanel) layout.appendChild(contextPanel);
    box.appendChild(layout);

    function text() { return AC.stripCaretAnchors(editor.textContent); }

    // advance: after typing/completing, a finished verse moves the caret to
    // the next line with a reference (ready to write that verse).
    var wasAllDone = null;
    var lastVerse = '';
    function update(advance) {
      AC.removeGhost(editor);
      complete.disabled = true;
      var offset = AC.getCaretOffset(editor);
      var full = text();
      // the whole practice finished: a notice stays on screen (also when a finished practice is opened again)
      var allDone = AC.nextOpenLineOffset(full, -1, dataset, true) < 0 && /\d+:\d+/.test(full);
      if (allDone) {
        done.textContent = '✓ Prática concluída: todos os ' + unit[1] + ' estão completos.';
        done.hidden = false;
        if (wasAllDone === false) AC.chime(true);
      } else {
        if (wasAllDone !== false || !lastVerse) done.hidden = true;
      }
      if (wasAllDone !== allDone && options.onState) options.onState();
      wasAllDone = allDone;
      AC.rebuildHighlightedWindow(editor, full, offset, 100);
      var info = lineOffsets(full);
      var idx = lineAt(info.offsets, offset);
      var ref = AC.findReferenceContext(info.lines, idx);
      if (!ref) {
        status.textContent = 'Coloque o cursor à frente de uma referência.';
        if (window.PracticeSourceContext) window.PracticeSourceContext.hide(contextPanel);
        return;
      }
      var verse = AC.getVerseWords(dataset, ref.book, ref.chapter, ref.verse);
      if (!verse) {
        status.textContent = 'Referência não encontrada: ' + ref.book + ' ' + ref.chapter + ':' + ref.verse;
        if (window.PracticeSourceContext) window.PracticeSourceContext.hide(contextPanel);
        return;
      }
      currentRef = verse.bookIdx + '.' + ref.chapter + '.' + ref.verse;
      if (window.PracticeSourceContext) {
        window.PracticeSourceContext.update(
          contextPanel,
          options.source,
          verse.bookIdx + '.' + ref.chapter + '.' + ref.verse,
          verse.bookName + ' ' + ref.chapter + ':' + ref.verse
        );
      }
      var result = AC.computeSuggestion(full, offset, { words: verse.words, anchorOffset: info.offsets[idx] + ref.matchEnd }, true, Number(count.value) || 1);
      if (!result) return;
      status.textContent = verse.bookName + ' ' + ref.chapter + ':' + ref.verse + ' — ' + result.committedCount + ' / ' + result.total +
        ' palavras' + (result.complete ? ' (completo!)' : '');
      if (!result.complete) lastVerse = '';
      if (advance && result.complete && !allDone && lastVerse !== ref.book + ref.chapter + ':' + ref.verse &&
          !full.slice(offset, info.offsets[idx] + info.lines[idx].length).trim()) {
        lastVerse = ref.book + ref.chapter + ':' + ref.verse;
        AC.verseDone(verse.bookIdx, ref.chapter, ref.verse);
        done.textContent = '✓ ' + verse.bookName + ' ' + ref.chapter + ':' + ref.verse + ' completo';
        done.hidden = false;
        AC.chime(false);
      }
      if (advance && result.complete && !full.slice(offset, info.offsets[idx] + info.lines[idx].length).trim()) {
        var next = AC.nextOpenLineOffset(full, idx, dataset, true);
        if (next >= 0) {
          AC.setCaretOffset(editor, next);
          update(false);
          return;
        }
      }
      if (result.suggestion) {
        AC.insertGhost(editor, offset, result.suggestion);
        complete.disabled = false;
      }
    }

    function persist() {
      AC.removeGhost(editor);
      var t = text();
      save(key, t);
      update(true);
    }

    // The inserted words fire «input» while the browser is still inserting them: rebuilding the editor at
    // that moment is fragile, so it is ignored and the text is processed once, after the insertion.
    var accepting = false;
    function accept() {
      accepting = true;
      var accepted = AC.acceptGhost(editor);
      accepting = false;
      if (accepted) persist();
    }

    // While an accent/IME composition is open (dead keys, phone keyboards) the editor must not be
    // rebuilt: replacing the DOM cancels the composition and leaves the provisional letter in the text.
    var composing = false;
    editor.addEventListener('compositionstart', function () { composing = true; AC.removeGhost(editor); });
    editor.addEventListener('compositionend', function () { composing = false; persist(); });
    editor.addEventListener('input', function (e) {
      if (composing || accepting || e.isComposing) return;
      persist();
    });
    editor.addEventListener('keydown', function (e) {
      if (e.isComposing || composing) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        accept();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        AC.removeGhost(editor);
        AC.insertPlainText('\n');
        persist();
      }
    });
    editor.addEventListener('paste', function (e) {
      if (!e.clipboardData) return;
      var t = e.clipboardData.getData('text/plain');
      if (!t) return;
      e.preventDefault();
      AC.removeGhost(editor);
      AC.insertPlainText(t.replace(/\r\n?/g, '\n'));
      persist();
    });
    editor.addEventListener('pointerdown', function (e) {
      if (e.target.classList.contains('ac-ghost')) e.preventDefault();
    });
    editor.addEventListener('click', function (e) {
      if (e.target.classList.contains('ac-ghost')) accept();
      else if (!options.dataset) { AC.memorizeClickedReference(editor, window.BIBLE_PT); update(); }
    });
    editor.addEventListener('keyup', function (e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(e.key) !== -1) update();
    });
    complete.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    complete.addEventListener('click', accept);
    count.addEventListener('change', function () {
      var n = Math.max(1, Math.min(10, Number(count.value) || 1));
      count.value = String(n);
      try { localStorage.setItem(WORDS_KEY, String(n)); } catch (e) { /* ignore */ }
      editor.focus();
      update();
    });
    restart.addEventListener('click', function () {
      editor.textContent = lines.map(function (l) { return l + ' '; }).join('\n');
      done.hidden = true;
      wasAllDone = false;
      save(key, text());
      if (options.onState) options.onState();
      focusFirst();
    });

    // Caret at the end of the first line that still has no verse written.
    function focusFirst() {
      editor.focus();
      var full = text();
      var info = lineOffsets(full);
      var target = full.length;
      for (var i = 0; i < info.lines.length; i++) {
        var line = info.lines[i].trim();
        if (/\d+:\d+$/.test(line)) { target = info.offsets[i] + info.lines[i].length; break; }
      }
      AC.setCaretOffset(editor, target);
      update();
    }

    box.focusFirst = focusFirst;
    return box;
  }

  // Shows the box under `button` (or hides it if it is already open).
  function toggle(button, lines, options) {
    if (!AC || !lines.length) return false;
    var open = button.__inlinePractice;
    if (open && open.isConnected) {
      open.remove();
      button.__inlinePractice = null;
      button.setAttribute('aria-expanded', 'false');
      button.classList.remove('active');
      return true;
    }
    var inner = options || {};
    var box = create(lines, Object.assign({}, inner, { onState: function () { mark(button, lines, inner.dataset); } }));
    button.insertAdjacentElement('afterend', box);
    button.__inlinePractice = box;
    button.setAttribute('aria-expanded', 'true');
    button.classList.add('active');
    box.focusFirst();
    return true;
  }

  return { toggle: toggle, create: create, mark: mark, isDone: isDone };
})();
