(function () {
  'use strict';

  var AC = window.BibleAutocomplete;
  var BIBLE_PT = window.BIBLE_PT || [];

  var SKIP_DIRS = new Set(['snippets_by_verse', '.git', '.vscode', 'node_modules', 'webapp']);
  var SAVE_DEBOUNCE_MS = 600;
  var DEFAULT_TITLE = document.title;
  var FREE_PRACTICE_KEY = 'bibleFreePractice.v1';
  var FREE_PRACTICE_TABS_KEY = 'bibleFreePracticeTabs.v1';

  var state = {
    rootHandle: null,
    files: [],           // {path, handle}
    currentFile: null,    // {path, handle}
    freeTabs: [],
    activeFreeTabId: 'default',
    lenient: true,
    wordCount: 1,
    saveTimer: null,
    lastSavedText: null,
    savePromise: null,
    switching: false,
    caretOffset: 0,
    downloadReference: null,
    sourceOrigin: null
  };

  var els = {};

  function $(id) { return document.getElementById(id); }

  // Text pasted from Windows apps (and older free-practice drafts saved from
  // such pastes) carries "\r\n" line endings. The highlighted-window rebuild
  // re-parses a slice of the editor as HTML, and the HTML parser turns a lone
  // "\r" left at the slice's end into "\n" — so each edit converted one more
  // "\r\n" just past the window into "\n\n", producing blank lines that kept
  // reappearing further down. The editor therefore only ever holds "\n".
  function normalizeNewlines(text) {
    return text.replace(/\r\n?/g, '\n');
  }

  function normalizeEditorBlocks(root) {
    if (!root.querySelector('div, p, br')) return;
    var selection = window.getSelection();
    var range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    var caretNode = range && root.contains(range.endContainer) ? range.endContainer : null;
    var caretPosition = caretNode ? range.endOffset : 0;
    var caretOffset = null;
    var text = '';

    function walk(node) {
      if (node.nodeType === 3) {
        if (node === caretNode) caretOffset = AC.stripCaretAnchors(text + node.nodeValue.slice(0, caretPosition)).length;
        text += node.nodeValue;
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.tagName === 'BR') {
        text += '\n';
        return;
      }
      var children = node.childNodes;
      var placeholder = children.length === 1 &&
        children[0].nodeType === 1 && children[0].tagName === 'BR';
      var previousBlock = false;
      for (var i = 0; i < children.length; i++) {
        var child = children[i];
        var block = child.nodeType === 1 && /^(DIV|P)$/.test(child.tagName);
        if (i > 0 && (block || previousBlock)) text += '\n';
        if (node === caretNode && caretPosition === i) caretOffset = AC.stripCaretAnchors(text).length;
        if (!placeholder) walk(child);
        previousBlock = block;
      }
      if (node === caretNode && caretPosition === children.length) caretOffset = AC.stripCaretAnchors(text).length;
    }

    walk(root);
    text = AC.stripCaretAnchors(text);
    root.textContent = text;
    state.caretOffset = caretOffset === null ? Math.min(state.caretOffset, text.length) : caretOffset;
    AC.setCaretOffset(root, state.caretOffset);
  }

  function cacheEls() {
    els.openFreePracticeBtn = $('openFreePracticeBtn');
    els.openFolderBtn = $('openFolderBtn');
    els.folderStatus = $('folderStatus');
    els.fsaUnsupported = $('fsaUnsupported');
    els.fileBrowser = $('fileBrowser');
    els.toggleFileBrowserBtn = $('toggleFileBrowserBtn');
    els.fileFilter = $('fileFilter');
    els.fileList = $('fileList');
    els.currentFilePath = $('currentFilePath');
    els.detectedReference = $('detectedReference');
    els.keywordPreview = $('keywordPreview');
    els.saveStatus = $('saveStatus');
    els.practiceContext = $('practiceSourceContext');
    els.fileEditor = $('fileEditor');
    els.fileCompleteBtn = $('fileCompleteBtn');
    els.fileLenientCheck = $('fileLenientCheck');
    els.fileWordCountInput = $('fileWordCountInput');
    els.insertRandomRefBtn = $('insertRandomRefBtn');
    els.downloadFileBtn = $('downloadFileBtn');
    els.clearFreePracticeBtn = $('clearFreePracticeBtn');
    els.freePracticeTabsBar = $('freePracticeTabsBar');
    els.freePracticeTabsList = $('freePracticeTabsList');
    els.newFreePracticeTabBtn = $('newFreePracticeTabBtn');
    els.renameFreePracticeTabBtn = $('renameFreePracticeTabBtn');
    els.deleteFreePracticeTabBtn = $('deleteFreePracticeTabBtn');
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Falha ao carregar ' + src)); };
      document.head.appendChild(s);
    });
  }

  // ---------- Directory walk ----------

  // Errors from individual entries (permission quirks, cloud-placeholder files, etc.)
  // are collected but don't abort the whole walk — one bad file shouldn't hide every other one.
  async function collectMarkdownFiles(dirHandle, relPath, out, walkErrors) {
    var iterator;
    try {
      iterator = dirHandle.entries();
    } catch (e) {
      walkErrors.push(relPath + ' -> ' + (e && e.message || e));
      return;
    }
    while (true) {
      var step;
      try {
        step = await iterator.next();
      } catch (e) {
        walkErrors.push(relPath + ' -> ' + (e && e.message || e));
        break;
      }
      if (step.done) break;
      var name = step.value[0];
      var handle = step.value[1];
      try {
        if (handle.kind === 'directory') {
          if (SKIP_DIRS.has(name)) continue;
          await collectMarkdownFiles(handle, relPath + name + '/', out, walkErrors);
        } else if (/\.md$/i.test(name)) {
          out.push(window.FileStorage.wrapFsaEntry(relPath + name, handle));
        }
      } catch (e) {
        walkErrors.push(relPath + name + ' -> ' + (e && e.message || e));
      }
    }
  }

  async function openFolder() {
    try {
      // `id` makes Chrome/Edge remember the last folder picked under this key and
      // reopen the dialog there next time, instead of always defaulting to Documents
      // (the very first pick still starts wherever the OS/browser defaults to).
      state.rootHandle = await window.showDirectoryPicker({ mode: 'readwrite', id: 'biblia-root' });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      console.error('showDirectoryPicker failed', e);
      els.folderStatus.textContent = 'Erro ao abrir pasta (' + (e && e.name) + '): ' + (e && e.message);
      return;
    }

    try {
      var permission = await state.rootHandle.queryPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        permission = await state.rootHandle.requestPermission({ mode: 'readwrite' });
      }
      if (permission !== 'granted') {
        els.folderStatus.textContent = 'Permissão de leitura/escrita não concedida para esta pasta (estado: ' + permission + ').';
        return;
      }
    } catch (e) {
      console.error('permission check failed', e);
      // Some browsers don't implement queryPermission for directories; continue and let the
      // actual read/write calls surface any real problem instead of blocking here.
    }

    els.folderStatus.textContent = 'A indexar ficheiros .md...';
    state.files = [];
    var walkErrors = [];
    try {
      await collectMarkdownFiles(state.rootHandle, '', state.files, walkErrors);
    } catch (e) {
      console.error('collectMarkdownFiles failed', e);
      els.folderStatus.textContent = 'Erro ao indexar (' + (e && e.name) + '): ' + (e && e.message);
      return;
    }
    state.files.sort(function (a, b) { return a.path.localeCompare(b.path); });

    var statusText = state.files.length + ' ficheiro(s) .md em "' + state.rootHandle.name + '"';
    if (walkErrors.length) {
      statusText += ' (' + walkErrors.length + ' erro(s) ao percorrer — ver consola)';
      console.warn('Erros ao indexar ficheiros:', walkErrors);
    }
    els.folderStatus.textContent = statusText;

    if (!state.files.length) {
      els.fileList.innerHTML = '<div class="text-muted small p-2">' +
        'Nenhum ficheiro .md encontrado nesta pasta (ou nas suas subpastas).' +
        (location.protocol === 'file:'
          ? ' Está a abrir a página com duplo clique (file://) — experimente em vez disso correr um servidor local (ver nota abaixo) e volte a tentar.'
          : '') +
        '</div>';
      setFileBrowserCollapsed(false);
      return;
    }

    setFileBrowserCollapsed(false);
    renderFileList('');
  }

  function renderFileList(filterText) {
    var target = AC.normalizeLoose(filterText || '');
    var filtered = target
      ? state.files.filter(function (f) { return AC.normalizeLoose(f.path).indexOf(target) !== -1; })
      : state.files;

    if (!filtered.length) {
      els.fileList.innerHTML = '<div class="text-muted small p-2">Nenhum ficheiro corresponde ao filtro.</div>';
      return;
    }

    els.fileList.innerHTML = filtered.slice(0, 300).map(function (f, i) {
      var active = state.currentFile && state.currentFile.path === f.path ? ' active' : '';
      return '<button type="button" class="list-group-item list-group-item-action' + active + '" data-idx="' + i + '">' +
        escapeHtml(f.path) + '</button>';
    }).join('');

    var buttons = els.fileList.querySelectorAll('button[data-idx]');
    buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function () { openFile(filtered[i]); });
    });
  }

  function escapeHtml(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Collapsing the file list once a file is open gives the editor itself most of
  // the vertical space (the editor card flex-grows into whatever the browser card
  // leaves free) — browsing a long file list and editing don't need to compete
  // for room at the same time.
  function setFileBrowserCollapsed(collapsed) {
    els.fileBrowser.classList.toggle('d-none', collapsed);
    els.toggleFileBrowserBtn.classList.toggle('d-none', !state.files.length);
    els.toggleFileBrowserBtn.textContent = collapsed ? 'Mostrar lista de ficheiros' : 'Esconder lista de ficheiros';
  }

  // ---------- File open / save ----------

  async function openFile(entry) {
    if (state.switching || state.currentFile === entry) return;
    state.switching = true;
    els.fileEditor.contentEditable = 'false';
    els.insertRandomRefBtn.disabled = true;
    els.downloadFileBtn.disabled = true;
    els.clearFreePracticeBtn.disabled = true;
    try {
      if (state.saveTimer) {
        clearTimeout(state.saveTimer);
        state.saveTimer = null;
      }
      if (state.currentFile && !(await saveNow())) return;
      var rawText = await entry.read();
      var text = normalizeNewlines(rawText);

      state.currentFile = entry;
      state.sourceOrigin = null;
      if (entry.backend === 'free' && entry.id) {
        var sourceTab = state.freeTabs.find(function (tab) { return tab.id === entry.id; });
        state.sourceOrigin = sourceTab && sourceTab.origin || null;
      }
      // Keep the raw text here so the first save after any edit writes the
      // normalized line endings back.
      state.lastSavedText = rawText;
      state.downloadReference = null;
      if (entry.backend === 'free' && entry.id) {
        state.activeFreeTabId = entry.id;
        saveFreeTabsState();
      }
      els.currentFilePath.textContent = entry.backend === 'free'
        ? (state.freeTabs.length > 1 || entry.id !== 'default'
            ? 'Prática livre · ' + (entry.name || 'Aba 1') + ' (neste navegador)'
            : 'Prática livre (neste navegador)')
        : entry.path;
      els.insertRandomRefBtn.disabled = false;
      els.downloadFileBtn.disabled = false;
      setSaveStatus(entry.backend === 'free' ? 'Guardado neste navegador' : '');
      document.title = entry.path.split('/').pop();

      AC.removeGhost(els.fileEditor);
      els.fileEditor.textContent = text;
      state.caretOffset = AC.endOfContentOffset(text);
      AC.setCaretOffset(els.fileEditor, state.caretOffset);

      renderFileList(els.fileFilter.value);
      renderFreePracticeTabs();
      setFileBrowserCollapsed(true);
      updateFileAutocomplete();
    } catch (e) {
      setSaveStatus('Erro ao abrir: ' + e.message, true);
    } finally {
      var isFree = !!(state.currentFile && state.currentFile.backend === 'free');
      els.fileEditor.contentEditable = state.currentFile ? 'true' : 'false';
      els.insertRandomRefBtn.disabled = !state.currentFile;
      els.downloadFileBtn.disabled = !state.currentFile;
      els.clearFreePracticeBtn.classList.toggle('d-none', !isFree);
      els.clearFreePracticeBtn.disabled = false;
      if (els.freePracticeTabsBar) els.freePracticeTabsBar.classList.toggle('d-none', !isFree);
      state.switching = false;
      els.fileEditor.focus();
    }
  }

  function storageKeyForFreeTab(tabId) {
    return tabId === 'default' ? FREE_PRACTICE_KEY : FREE_PRACTICE_KEY + ':' + tabId;
  }

  function createFreePracticeEntry(tab) {
    var key = storageKeyForFreeTab(tab.id);
    return {
      id: tab.id,
      name: tab.name,
      path: tab.name + '.md',
      backend: 'free',
      read: function () { return Promise.resolve().then(function () { return window.localStorage.getItem(key) || ''; }); },
      write: function (text) { window.localStorage.setItem(key, text); }
    };
  }

  function loadFreeTabsState() {
    var fallback = [{ id: 'default', name: 'Aba 1' }];
    try {
      var raw = window.localStorage.getItem(FREE_PRACTICE_TABS_KEY);
      if (!raw) {
        state.freeTabs = fallback;
        state.activeFreeTabId = 'default';
        return;
      }
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.tabs) && parsed.tabs.length) {
        state.freeTabs = parsed.tabs.filter(function (t) {
          return t && typeof t.id === 'string' && typeof t.name === 'string' && t.name.trim();
        });
      }
      if (!state.freeTabs.length) state.freeTabs = fallback;
      var activeExists = state.freeTabs.some(function (t) { return t.id === parsed.activeId; });
      state.activeFreeTabId = activeExists ? parsed.activeId : state.freeTabs[0].id;
    } catch (e) {
      state.freeTabs = fallback;
      state.activeFreeTabId = 'default';
    }
  }

  function saveFreeTabsState() {
    try {
      window.localStorage.setItem(FREE_PRACTICE_TABS_KEY, JSON.stringify({
        activeId: state.activeFreeTabId,
        tabs: state.freeTabs
      }));
    } catch (e) { /* ignore storage errors */ }
  }

  function getActiveFreeTabEntry() {
    if (!state.freeTabs.length) loadFreeTabsState();
    var tab = state.freeTabs.find(function (t) { return t.id === state.activeFreeTabId; }) || state.freeTabs[0];
    return createFreePracticeEntry(tab);
  }

  function renderFreePracticeTabs() {
    if (!els.freePracticeTabsBar || !els.freePracticeTabsList) return;
    var isFree = !!(state.currentFile && state.currentFile.backend === 'free');
    els.freePracticeTabsBar.classList.toggle('d-none', !isFree);
    if (els.deleteFreePracticeTabBtn) {
      els.deleteFreePracticeTabBtn.classList.toggle('d-none', !isFree || state.freeTabs.length <= 1);
    }
    if (!isFree || typeof document.createElement !== 'function') return;

    if (typeof els.freePracticeTabsList.replaceChildren === 'function') {
      els.freePracticeTabsList.replaceChildren();
    } else {
      els.freePracticeTabsList.innerHTML = '';
    }
    state.freeTabs.forEach(function (tab) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var active = state.currentFile && state.currentFile.id === tab.id;
      btn.className = 'btn btn-sm ' + (active ? 'btn-primary' : 'btn-outline-secondary');
      btn.textContent = tab.name;
      btn.addEventListener('click', function () {
        if (!state.currentFile || state.currentFile.id !== tab.id) {
          openFile(createFreePracticeEntry(tab));
        }
      });
      els.freePracticeTabsList.appendChild(btn);
    });
  }

  function createNewFreePracticeTab() {
    if (state.switching) return;
    if (!state.freeTabs.length) loadFreeTabsState();
    var nextNumber = state.freeTabs.length + 1;
    var existingNames = Object.create(null);
    state.freeTabs.forEach(function (t) { existingNames[t.name] = true; });
    while (existingNames['Aba ' + nextNumber]) nextNumber++;
    var newTab = {
      id: 'tab-' + Date.now() + '-' + nextNumber,
      name: 'Aba ' + nextNumber
    };
    state.freeTabs.push(newTab);
    state.activeFreeTabId = newTab.id;
    saveFreeTabsState();
    openFile(createFreePracticeEntry(newTab));
  }

  function renameCurrentFreePracticeTab() {
    if (state.switching || !state.currentFile || state.currentFile.backend !== 'free') return;
    var tab = state.freeTabs.find(function (t) { return t.id === state.currentFile.id; });
    if (!tab) return;
    var nextName = window.prompt('Nome da aba de prática livre:', tab.name);
    if (!nextName || !nextName.trim()) return;
    tab.name = nextName.trim();
    state.currentFile.name = tab.name;
    state.currentFile.path = tab.name + '.md';
    saveFreeTabsState();
    els.currentFilePath.textContent = 'Prática livre · ' + tab.name + ' (neste navegador)';
    document.title = state.currentFile.path;
    renderFreePracticeTabs();
  }

  function deleteCurrentFreePracticeTab() {
    if (state.switching || !state.currentFile || state.currentFile.backend !== 'free') return;
    if (state.freeTabs.length <= 1) return;
    var idx = state.freeTabs.findIndex(function (t) { return t.id === state.currentFile.id; });
    if (idx < 0) return;
    var tab = state.freeTabs[idx];
    if (!window.confirm('Apagar a aba "' + tab.name + '" e o seu conteúdo?')) return;
    try {
      var key = storageKeyForFreeTab(tab.id);
      if (typeof window.localStorage.removeItem === 'function') window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, '');
    } catch (e) { /* ignore storage errors */ }
    state.freeTabs.splice(idx, 1);
    var nextTab = state.freeTabs[Math.min(idx, state.freeTabs.length - 1)];
    state.activeFreeTabId = nextTab.id;
    saveFreeTabsState();
    state.currentFile = null;
    openFile(createFreePracticeEntry(nextTab));
  }

  function clearFreePractice() {
    if (state.switching || !state.currentFile || state.currentFile.backend !== 'free') return;
    if (!window.confirm('Limpar toda a prática livre guardada nesta aba? Esta ação não pode ser desfeita.')) return;
    try {
      state.currentFile.write('');
    } catch (e) {
      setSaveStatus('Erro ao limpar a prática livre: ' + e.message, true);
      return;
    }
    var tab = state.freeTabs.find(function (item) { return item.id === state.currentFile.id; });
    if (tab) {
      delete tab.origin;
      saveFreeTabsState();
    }
    state.sourceOrigin = null;
    state.lastSavedText = '';
    els.fileEditor.textContent = '';
    els.fileEditor.focus();
    AC.setCaretOffset(els.fileEditor, 0);
    updateFileAutocomplete();
    setSaveStatus('Prática livre limpa');
  }

  function placeCaretAtEnd(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function setSaveStatus(text, isError) {
    els.saveStatus.textContent = text;
    els.saveStatus.className = 'text-muted small' + (isError ? ' text-danger' : '');
  }

  function scheduleSave() {
    if (!state.currentFile) return;
    if (state.currentFile.backend === 'free') {
      saveNow();
      return;
    }
    setSaveStatus('A escrever...');
    if (state.saveTimer) clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () {
      state.saveTimer = null;
      saveNow();
    }, SAVE_DEBOUNCE_MS);
  }

  async function saveNow() {
    if (!state.currentFile) return true;
    while (state.savePromise) await state.savePromise;
    // The ghost suggestion span is part of the DOM but must never reach disk —
    // strip it before reading textContent (removing it doesn't move the real caret).
    AC.removeGhost(els.fileEditor);
    var text = AC.stripCaretAnchors(els.fileEditor.textContent);
    // Restore the ghost immediately (the write to disk below can take a while on
    // slow drives/cloud-synced folders — the hint must not stay hidden for that long).
    updateFileAutocomplete();

    if (text === state.lastSavedText) {
      setSaveStatus(state.currentFile.backend === 'free' ? 'Guardado neste navegador' : 'Guardado');
      return true;
    }

    if (state.currentFile.backend === 'free') {
      try {
        state.currentFile.write(text);
        state.lastSavedText = text;
        setSaveStatus('Guardado neste navegador');
        return true;
      } catch (e) {
        setSaveStatus('Erro ao guardar: ' + e.message, true);
        return false;
      }
    }

    setSaveStatus('A guardar…');
    var entry = state.currentFile;
    state.savePromise = Promise.resolve().then(function () { return entry.write(text); }).then(function () {
      return { ok: true };
    }, function (error) {
      return { ok: false, error: error };
    });
    try {
      var result = await state.savePromise;
      if (!result.ok) throw result.error || new Error('Falha ao escrever o ficheiro');
      state.lastSavedText = text;
      setSaveStatus('Guardado ' + new Date().toLocaleTimeString());
      return true;
    } catch (e) {
      setSaveStatus('Erro ao guardar: ' + e.message, true);
      return false;
    } finally {
      state.savePromise = null;
    }
  }

  // ---------- Autocomplete wiring ----------

  function computeLineOffsets(fullText) {
    var lines = fullText.split('\n');
    var offsets = [];
    var acc = 0;
    for (var i = 0; i < lines.length; i++) {
      offsets.push(acc);
      acc += lines[i].length + 1;
    }
    return { lines: lines, offsets: offsets };
  }

  function lineIndexForOffset(offsets, caretOffset) {
    var idx = 0;
    for (var i = 0; i < offsets.length; i++) {
      if (offsets[i] <= caretOffset) idx = i; else break;
    }
    return idx;
  }

  // A verse finished by typing: tell the page (the React page shows a notice and plays a soft sound).
  // Without a listener the status line says it, so the legacy page is told too.
  var lastAnnounced = '';
  function announceVerseDone(reference, allDone, ids) {
    var key = reference + (allDone ? '|all' : '');
    if (key === lastAnnounced) return;
    lastAnnounced = key;
    if (ids) AC.verseDone(ids.book, ids.chapter, ids.verse);
    var handled = !document.dispatchEvent(new CustomEvent('freepractice:verse-done', {
      detail: { reference: reference, allDone: allDone }, cancelable: true
    }));
    if (!handled) AC.chime(allDone);
    if (!handled && els.saveStatus) {
      els.saveStatus.textContent = allDone ? 'Prática concluída: ' + reference + ' era o último.' : reference + ' completo!';
    }
  }

  // advance: after typing/completing, a finished verse moves the caret to the
  // next line that has a reference, ready to write that verse.
  function updateFileAutocomplete(advance) {
    AC.removeGhost(els.fileEditor);
    els.fileCompleteBtn.disabled = true;
    normalizeEditorBlocks(els.fileEditor);
    var selection = window.getSelection();
    if (selection && selection.rangeCount && els.fileEditor.contains(selection.getRangeAt(0).endContainer)) {
      state.caretOffset = AC.getCaretOffset(els.fileEditor);
    }
    var offset = state.caretOffset;
    var fullText = AC.stripCaretAnchors(els.fileEditor.textContent);
    if (fullText.indexOf('\r') !== -1) {
      // A "\r" got in some other way (drag-and-drop, etc.) — normalize the
      // whole editor before the windowed rebuild can turn it into a blank line.
      offset -= (fullText.slice(0, offset).match(/\r(?=\n)/g) || []).length;
      state.caretOffset = offset;
      fullText = normalizeNewlines(fullText);
      els.fileEditor.textContent = fullText;
    }
    state.downloadReference = null;
    AC.rebuildHighlightedWindow(els.fileEditor, fullText, offset, 100);
    var lineInfo = computeLineOffsets(fullText);
    var lineIndex = lineIndexForOffset(lineInfo.offsets, offset);

    var refCtx = AC.findReferenceContext(lineInfo.lines, lineIndex);
    if (!refCtx) {
      els.detectedReference.textContent = 'Sem referência bíblica reconhecida na linha atual.';
      els.keywordPreview.innerHTML = '';
      if (window.PracticeSourceContext) window.PracticeSourceContext.hide(els.practiceContext);
      if (window.StudyPanel) window.StudyPanel.hide();
      return;
    }

    var verseInfo = AC.getVerseWords(BIBLE_PT, refCtx.book, refCtx.chapter, refCtx.verse);
    if (!verseInfo) {
      els.detectedReference.textContent = 'Referência "' + refCtx.book + ' ' + refCtx.chapter + ':' + refCtx.verse + '" não encontrada no texto bíblico.';
      els.keywordPreview.innerHTML = '';
      if (window.PracticeSourceContext) window.PracticeSourceContext.hide(els.practiceContext);
      if (window.StudyPanel) window.StudyPanel.hide();
      return;
    }
    if (window.PracticeSourceContext) {
      window.PracticeSourceContext.update(
        els.practiceContext,
        state.sourceOrigin,
        verseInfo.bookIdx + '.' + refCtx.chapter + '.' + refCtx.verse,
        verseInfo.bookName + ' ' + refCtx.chapter + ':' + refCtx.verse
      );
    }

    state.downloadReference = {
      bookName: verseInfo.bookName,
      chapter: refCtx.chapter,
      verse: refCtx.verse
    };
    var anchorOffset = lineInfo.offsets[lineIndex] + refCtx.matchEnd;
    if (offset < anchorOffset) {
      els.detectedReference.textContent = verseInfo.bookName + ' ' + refCtx.chapter + ':' + refCtx.verse;
      renderKeywordPreview(verseInfo.words, 0);
      renderEastonPanel(verseInfo, refCtx.chapter, refCtx.verse);
      return;
    }
    var context = { words: verseInfo.words, anchorOffset: anchorOffset };
    var result = AC.computeSuggestion(fullText, offset, context, state.lenient, state.wordCount);

    if (result && advance && result.complete &&
        !fullText.slice(offset, lineInfo.offsets[lineIndex] + lineInfo.lines[lineIndex].length).trim()) {
      var next = AC.nextOpenLineOffset(fullText, lineIndex, BIBLE_PT, state.lenient);
      announceVerseDone(verseInfo.bookName + ' ' + refCtx.chapter + ':' + refCtx.verse, next < 0, { book: verseInfo.bookIdx, chapter: refCtx.chapter, verse: refCtx.verse });
      if (next >= 0) {
        AC.setCaretOffset(els.fileEditor, next);
        updateFileAutocomplete(false);
        return;
      }
    }

    if (result && !result.complete) lastAnnounced = '';
    if (result) {
      els.detectedReference.textContent = verseInfo.bookName + ' ' + refCtx.chapter + ':' + refCtx.verse +
        ' — ' + result.committedCount + ' / ' + result.total + ' palavras' +
        (result.complete ? ' (completo!)' : '');
      if (result.suggestion) {
        AC.insertGhost(els.fileEditor, offset, result.suggestion);
        els.fileCompleteBtn.disabled = false;
      }
      renderKeywordPreview(verseInfo.words, result.committedCount);
      renderEastonPanel(verseInfo, refCtx.chapter, refCtx.verse);
    }
  }

  function renderEastonPanel(verseInfo, chapter, verse) {
    // File mode always uses the Portuguese text. StudyPanel remembers the last
    // verse it rendered, so calling this on every keystroke is cheap.
    window.StudyPanel.show({
      bookIdx: verseInfo.bookIdx,
      chapter: chapter,
      verse: verse,
      words: verseInfo.words,
      isPt: true
    }, 'file:' + verseInfo.bookIdx + ':' + chapter + ':' + verse);
  }

  function renderKeywordPreview(words, typedCount) {
    var spans = window.BibleHighlight ? window.BibleHighlight.computeSpans(words) : [];
    els.keywordPreview.innerHTML = words.map(function (word, i) {
      var cls = i < typedCount ? 'word-correct' : 'word-hint';
      var styleAttr = '';
      if (spans[i]) {
        cls += ' word-keyword';
        styleAttr = ' style="color:' + spans[i].color + ';background-color:' + spans[i].backgroundColor + ';"';
      }
      return '<span class="word ' + cls + '"' + styleAttr + '>' + escapeHtml(word) + '</span>';
    }).join(' ');
  }

  function getDownloadFilename(path, reference) {
    if (!reference) return path.split('/').pop();
    return reference.bookName + ' ' + reference.chapter + '-' + reference.verse + '.md';
  }

  // ---------- Insert random reference ----------

  function pickRandomVerseRef() {
    var bookIdx = Math.floor(Math.random() * BIBLE_PT.length);
    var book = BIBLE_PT[bookIdx];
    var nonEmptyChapters = [];
    for (var i = 0; i < book.chapters.length; i++) {
      if (book.chapters[i] && book.chapters[i].length) nonEmptyChapters.push(i);
    }
    var chapterIdx = nonEmptyChapters[Math.floor(Math.random() * nonEmptyChapters.length)];
    var verseIdx = Math.floor(Math.random() * book.chapters[chapterIdx].length);
    return book.name + ' ' + (chapterIdx + 1) + ':' + (verseIdx + 1) + ' ';
  }

  function insertRandomReference() {
    if (!state.currentFile) return;
    els.fileEditor.focus();
    placeCaretAtEnd(els.fileEditor);
    AC.removeGhost(els.fileEditor);
    var text = AC.stripCaretAnchors(els.fileEditor.textContent);
    var needsNewline = text.length > 0 && !text.endsWith('\n');
    AC.insertPlainText((needsNewline ? '\n' : '') + pickRandomVerseRef());
    updateFileAutocomplete();
    scheduleSave();
  }

  // ---------- Download (IndexedDB backend has no direct write-back to the
  // PC's Biblia folder, so this is how edits made on Android get back out) ----------

  function downloadCurrentFile() {
    if (!state.currentFile) return;
    AC.removeGhost(els.fileEditor);
    var text = AC.stripCaretAnchors(els.fileEditor.textContent);
    var blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = getDownloadFilename(state.currentFile.path, state.downloadReference);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  // ---------- IndexedDB mode (Android / any browser without the File System
  // Access API) -- auto-loads a local copy seeded from data/md_files.js
  // instead of requiring a folder picker there's no equivalent of. ----------

  function setupIndexedDbMode() {
    els.openFolderBtn.classList.add('d-none');
    els.fsaUnsupported.classList.remove('d-none');
    els.fsaUnsupported.className = 'alert alert-info small';
    els.fsaUnsupported.textContent = 'Este browser não permite abrir pastas do PC diretamente (normal no telemóvel) — ' +
      'a usar uma cópia local dos ficheiros, guardada no próprio browser. As alterações ficam guardadas aqui; ' +
      'use o botão "Descarregar ficheiro" para as exportar.';
    els.folderStatus.textContent = 'A carregar cópia local...';

    var seedPromise = window.MD_FILES_SEED ? Promise.resolve() : loadScript((window.__DATA_BASE__ || '') + 'data/md_files.js');
    seedPromise
      .then(function () { return window.FileStorage.ensureSeeded(); })
      .then(function () { return window.FileStorage.listIndexedDbEntries(); })
      .then(function (entries) {
        state.files = entries;
        els.folderStatus.textContent = state.files.length + ' ficheiro(s) .md (cópia local no browser)';
        setFileBrowserCollapsed(false);
        renderFileList('');
      })
      .catch(function (e) {
        console.error('IndexedDB init failed', e);
        els.folderStatus.textContent = 'Erro ao carregar a cópia local: ' + (e && e.message);
      });
  }

  // ---------- Wiring ----------

  function bindEvents() {
    els.openFreePracticeBtn.addEventListener('click', function () { openFile(getActiveFreeTabEntry()); });
    els.clearFreePracticeBtn.addEventListener('click', clearFreePractice);
    if (els.newFreePracticeTabBtn) els.newFreePracticeTabBtn.addEventListener('click', createNewFreePracticeTab);
    if (els.renameFreePracticeTabBtn) els.renameFreePracticeTabBtn.addEventListener('click', renameCurrentFreePracticeTab);
    if (els.deleteFreePracticeTabBtn) els.deleteFreePracticeTabBtn.addEventListener('click', deleteCurrentFreePracticeTab);
    els.openFolderBtn.addEventListener('click', openFolder);
    els.downloadFileBtn.addEventListener('click', downloadCurrentFile);

    els.toggleFileBrowserBtn.addEventListener('click', function () {
      setFileBrowserCollapsed(!els.fileBrowser.classList.contains('d-none'));
    });

    els.fileFilter.addEventListener('input', function () {
      renderFileList(els.fileFilter.value);
    });

    // While an accent/IME composition is open (dead keys, phone keyboards) the editor must not be
    // rebuilt: replacing the DOM cancels the composition and leaves the provisional letter in the text.
    var composing = false;
    els.fileEditor.addEventListener('compositionstart', function () { composing = true; AC.removeGhost(els.fileEditor); });
    els.fileEditor.addEventListener('compositionend', function () {
      composing = false;
      updateFileAutocomplete(true);
      scheduleSave();
    });
    els.fileEditor.addEventListener('input', function (e) {
      if (composing || accepting || e.isComposing) return;
      updateFileAutocomplete(true);
      scheduleSave();
    });

    els.fileEditor.addEventListener('paste', function (e) {
      if (!e.clipboardData) return; // let the browser fall back to its default handling
      var text = e.clipboardData.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      AC.removeGhost(els.fileEditor);
      var cleaned = normalizeNewlines(text);
      AC.insertPlainText(cleaned);
      updateFileAutocomplete();
      scheduleSave();
    });

    // «input» fires while the browser is still inserting the words: process the text once, afterwards.
    var accepting = false;
    function acceptSuggestion() {
      accepting = true;
      var accepted = AC.acceptGhost(els.fileEditor);
      accepting = false;
      if (accepted) {
        updateFileAutocomplete(true);
        scheduleSave();
      }
    }

    els.fileCompleteBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    els.fileCompleteBtn.addEventListener('click', acceptSuggestion);
    els.fileEditor.addEventListener('pointerdown', function (e) {
      if (e.target.classList.contains('ac-ghost')) e.preventDefault();
    });

    els.fileEditor.addEventListener('keydown', function (e) {
      if (e.isComposing || composing) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        acceptSuggestion();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        AC.removeGhost(els.fileEditor);
        AC.insertPlainText('\n');
        updateFileAutocomplete();
        scheduleSave();
      }
    });

    ['keyup', 'click'].forEach(function (evt) {
      els.fileEditor.addEventListener(evt, function (e) {
        if (evt === 'click' && e.target.classList.contains('ac-ghost')) {
          acceptSuggestion();
          return;
        }
        if (evt === 'click') AC.memorizeClickedReference(els.fileEditor, window.BIBLE_PT);
        if (evt === 'keyup' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(e.key) === -1) return;
        updateFileAutocomplete();
      });
    });

    els.fileLenientCheck.addEventListener('change', function () {
      state.lenient = els.fileLenientCheck.checked;
      updateFileAutocomplete();
    });

    els.fileWordCountInput.addEventListener('change', function () {
      var value = Math.max(1, Math.min(10, Number(els.fileWordCountInput.value) || 1));
      els.fileWordCountInput.value = String(value);
      state.wordCount = value;
      updateFileAutocomplete();
    });

    els.insertRandomRefBtn.addEventListener('click', insertRandomReference);

    var singleTabBtn = $('tab-single-btn');
    if (singleTabBtn) {
      singleTabBtn.addEventListener('shown.bs.tab', function () {
        document.title = DEFAULT_TITLE;
      });
    }

    window.addEventListener('beforeunload', flushPendingSave);
  }

  function flushPendingSave() {
    if (!state.saveTimer) return;
    clearTimeout(state.saveTimer);
    state.saveTimer = null;
    saveNow();
  }

  // Called when the React page leaves: write what is pending, forget the old editor.
  function destroy() {
    flushPendingSave();
    window.removeEventListener('beforeunload', flushPendingSave);
    document.title = DEFAULT_TITLE;
  }

  // ---------- References sent by other pages (FreePracticeLink) ----------

  async function importFromLink() {
    var params = new URLSearchParams(location.search);
    if (params.get('freePractice') !== 'import' || !window.FreePracticeLink) return;
    params.delete('freePractice');
    var query = params.toString();
    history.replaceState(history.state, '', location.pathname + (query ? '?' + query : '') + location.hash);
    var tabBtn = $('tab-file-btn');
    if (tabBtn && window.bootstrap) window.bootstrap.Tab.getOrCreateInstance(tabBtn).show();
    var data = window.FreePracticeLink.take();
    loadFreeTabsState();
    if (!data || !data.lines.length) {
      await openFile(getActiveFreeTabEntry());
      return;
    }
    var tab = state.freeTabs.find(function (t) { return t.name === data.tab; });
    if (!tab) {
      tab = { id: 'tab-' + Date.now() + '-' + (state.freeTabs.length + 1), name: data.tab };
      state.freeTabs.push(tab);
    }
    if (data.origin) {
      if (!tab.origin) {
        tab.origin = data.origin;
      } else if (tab.origin.collection === data.origin.collection && tab.origin.id === data.origin.id) {
        tab.origin.references = Array.from(new Set((tab.origin.references || []).concat(data.origin.references || [])));
      } else {
        tab.origin = null;
      }
    }
    state.activeFreeTabId = tab.id;
    saveFreeTabsState();
    var entry = createFreePracticeEntry(tab);
    var text = normalizeNewlines(await entry.read());
    var added = window.FreePracticeLink.missingLines(text, data.lines);
    if (added.length) {
      text += (text && !/\n$/.test(text) ? '\n' : '') + added.map(function (line) { return line + ' '; }).join('\n');
      try {
        entry.write(text);
      } catch (e) {
        setSaveStatus('Erro ao guardar a prática livre: ' + e.message, true);
      }
    }
    if (state.currentFile && state.currentFile.id === tab.id) state.currentFile = null;
    await openFile(entry);
    // Caret at the end of the first reference sent, ready to write the verse.
    var target = data.lines[0].trim();
    var offset = 0;
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line === target || line.indexOf(target + ' ') === 0) {
        offset += lines[i].length;
        AC.setCaretOffset(els.fileEditor, offset);
        updateFileAutocomplete();
        break;
      }
      offset += lines[i].length + 1;
    }
    setSaveStatus(added.length
      ? added.length + (added.length === 1 ? ' versículo acrescentado' : ' versículos acrescentados') + ' a «' + tab.name + '» (guardado neste navegador)'
      : 'Estes versículos já estavam em «' + tab.name + '»');
  }

  function init() {
    // a new editor on screen (React page mounted again) starts with nothing open
    state.rootHandle = null;
    state.files = [];
    state.currentFile = null;
    state.switching = false;
    DEFAULT_TITLE = document.title;
    cacheEls();
    bindEvents();
    importFromLink().catch(function (e) { setSaveStatus('Erro ao receber os versículos: ' + e.message, true); });

    if (!window.FileStorage.hasFSA) {
      setupIndexedDbMode();
      return;
    }

    if (location.protocol === 'file:') {
      $('fileProtocolWarning').classList.remove('d-none');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  window.FileApp = { init: init, destroy: destroy };
})();
