(function () {
  'use strict';

  var pageSize = 40;
  var resultSize = 30;
  var book = document.getElementById('studyBook');
  var scope = document.getElementById('referenceScope');
  var section = document.getElementById('studySection');
  var bibleBook = document.getElementById('bibleBook');
  var bibleChapter = document.getElementById('bibleChapter');
  var bibleVerse = document.getElementById('bibleVerse');
  var readerMode = document.getElementById('readerMode');
  var referenceMode = document.getElementById('referenceMode');
  var content = document.getElementById('studyContent');
  var status = document.getElementById('studyStatus');
  var markStatus = document.getElementById('markStatus');
  var memoStatus = document.getElementById('memoStatus');
  var memoButton = document.getElementById('saveStudyVerse');
  var bookTranslationControls = document.getElementById('bookTranslationControls');
  var bookTranslationStatus = document.getElementById('bookTranslationStatus');
  var bookTranslationPanel = document.getElementById('bookTranslationPanel');
  var bookTranslationText = document.getElementById('bookTranslationText');
  var translateWholeBookButton = document.getElementById('translateWholeBook');
  var data = null;
  var searchBooks = [];
  var loadedBooks = Object.create(null);
  var referenceTree = null;
  var missingRequestedReference = false;
  var firstLoad = true;
  var requestNumber = 0;
  var mode = 'reader';
  var readerPage = 0;
  var resultPage = 0;
  var bookTranslationController = null;
  var bookTranslationGeneration = 0;
  var bookTranslationVisible = false;
  var params = new URLSearchParams(location.search);
  var prophecy = params.get('collection') === 'prophecy';
  var catalogue = window.STUDY_BOOKS.filter(function (item) {
    return prophecy ? item.collection === 'prophecy' : item.collection !== 'prophecy';
  });
  if (prophecy) {
    document.title = 'Espírito de Profecia';
    document.getElementById('studyPageTitle').textContent = 'Espírito de Profecia';
    document.getElementById('allStudyBooks').textContent = 'Todos os livros do Espírito de Profecia';
    document.getElementById('otherStudyCollection').textContent = 'Livros de estudo';
    document.getElementById('otherStudyCollection').href = 'study-library.html';
  }
  var marks = window.BibleWordMarks.create({
    root: document.querySelector('main'),
    toolbar: document.getElementById('wordMarkTools'),
    showStatus: function (message, kind) {
      markStatus.textContent = message;
      markStatus.className = 'alert alert-' + kind;
    }
  });
  var translator = window.LocalTranslation.create(
    document.getElementById('autoTranslate'), document.getElementById('translationStatus'), render
  );

  function option(select, value, text) {
    var item = document.createElement('option');
    item.value = String(value);
    item.textContent = text;
    select.appendChild(item);
  }

  function populateOptions(select, values, value, requireMatch, label) {
    select.replaceChildren();
    values.forEach(function (item) { option(select, item, label ? label(item) : String(item)); });
    select.disabled = !values.length;
    if (value !== null && value !== undefined && value !== '') {
      if (values.map(String).indexOf(String(value)) !== -1) select.value = String(value);
      else if (requireMatch) select.selectedIndex = -1;
    }
  }

  function populateVerses(value, requireMatch) {
    var chapters = referenceTree[bibleBook.value];
    var verses = chapters && chapters[bibleChapter.value];
    populateOptions(bibleVerse, verses || [], value, requireMatch);
  }

  function populateChapters(chapter, verse, requireMatch) {
    var chapters = referenceTree[bibleBook.value];
    var values = chapters ? Object.keys(chapters).map(Number).sort(function (a, b) { return a - b; }) : [];
    populateOptions(bibleChapter, values, chapter, requireMatch);
    populateVerses(verse, requireMatch);
  }

  function populateReferences(bookValue, chapter, verse, requireMatch) {
    var values = Object.keys(referenceTree).map(Number).sort(function (a, b) { return a - b; });
    populateOptions(bibleBook, values, bookValue, requireMatch, function (index) {
      return window.BIBLE_PT[index].name;
    });
    populateChapters(chapter, verse, requireMatch);
    missingRequestedReference = requireMatch &&
      ((bookValue !== null && bookValue !== '' && bibleBook.value !== String(bookValue)) ||
       (chapter !== null && chapter !== '' && bibleChapter.value !== String(chapter)) ||
       (verse !== null && verse !== '' && bibleVerse.value !== String(verse)));
  }

  function sectionForLine(source, line) {
    for (var i = source.sections.length - 1; i >= 0; i--) {
      if (source.sections[i].start <= line) return i;
    }
    return 0;
  }

  function excerptContext(source, line) {
    var lines = [line];
    var sectionStart = source.sections[sectionForLine(source, line)].start;
    var nextSection = source.sections[sectionForLine(source, line) + 1];
    var sectionEnd = nextSection ? nextSection.start : source.lines.length;
    var contextPerSide = 3;
    function isContentLine(index) {
      return source.lines[index].trim() &&
        !/^Página do PDF \d+$/.test(source.lines[index]) &&
        source.lines[index] !== '[Sem texto extraível nesta página.]' &&
        source.lines[index] !== '[Sem texto reconhecido nesta captura.]';
    }
    [-1, 1].forEach(function (direction) {
      var found = 0;
      for (var index = line + direction;
           index >= sectionStart && index < sectionEnd && found < contextPerSide;
           index += direction) {
        if (isContentLine(index)) {
          lines.push(index);
          found++;
        }
      }
    });
    return lines.sort(function (a, b) { return a - b; });
  }

  function renderLine(container, source, line) {
    var p = document.createElement('p');
    p.id = 'study-line-' + source.id + '-' + line;
    p.className = 'mb-1';
    p.style.whiteSpace = 'pre-wrap';
    if (source.lines[line]) {
      p.innerHTML = source.language === 'por'
        ? window.BibleRefs.linkifyPortuguese(source.lines[line])
        : window.BibleRefs.linkify(source.lines[line]);
      marks.commentary(p, ['study', source.id, line].join('.'));
    } else {
      p.innerHTML = '&nbsp;';
    }
    container.appendChild(p);
  }

  function updateBookTranslation() {
    var supported = data && data.language !== 'por';
    bookTranslationControls.classList.toggle('d-none', mode !== 'reader' || !supported);
    bookTranslationPanel.classList.toggle(
      'd-none', mode !== 'reader' || !supported || !data.translatedText || !bookTranslationVisible
    );
    translateWholeBookButton.disabled = !!bookTranslationController;
    translateWholeBookButton.textContent = data && data.translatedText
      ? 'Mostrar tradução integral'
      : 'Traduzir o livro completo para português (localmente)';
    if (data && data.translatedText) bookTranslationText.textContent = data.translatedText;
  }

  function translateWholeBook() {
    if (!data || data.language === 'por') return;
    if (data.translatedText) {
      bookTranslationVisible = true;
      updateBookTranslation();
      bookTranslationPanel.scrollIntoView({ block: 'start' });
      return;
    }

    var source = data;
    var text = source.lines.join('\n');
    if (!text.trim()) {
      bookTranslationStatus.className = 'alert alert-danger mt-2 mb-0';
      bookTranslationStatus.textContent = 'Este livro não contém texto para traduzir.';
      return;
    }
    if (text.length > 1000000) {
      bookTranslationStatus.className = 'alert alert-danger mt-2 mb-0';
      bookTranslationStatus.textContent = 'O livro excede o limite local de tradução integral (1 milhão de caracteres).';
      return;
    }

    var current = ++bookTranslationGeneration;
    bookTranslationController = new AbortController();
    bookTranslationStatus.className = 'alert alert-info mt-2 mb-0';
    bookTranslationStatus.textContent = 'A traduzir o livro completo localmente. O original continua disponível; a tradução aparecerá inteira quando terminar.';
    translateWholeBookButton.disabled = true;
    fetch('translate-book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text }),
      signal: bookTranslationController.signal
    }).then(function (response) {
      return response.json().then(function (result) {
        if (!response.ok) throw new Error(result.error || 'Erro HTTP ' + response.status);
        if (!result || typeof result.text !== 'string' || !result.text.trim()) {
          throw new Error('O tradutor devolveu um resultado inválido.');
        }
        return result.text;
      });
    }).then(function (translated) {
      if (current !== bookTranslationGeneration || source !== data) return;
      source.translatedText = translated;
      bookTranslationVisible = true;
      bookTranslationStatus.className = 'alert alert-info mt-2 mb-0';
      bookTranslationStatus.textContent = 'Tradução integral concluída. Confirme o sentido no original.';
      updateBookTranslation();
      bookTranslationPanel.scrollIntoView({ block: 'start' });
    }).catch(function (error) {
      if (current !== bookTranslationGeneration || error.name === 'AbortError') return;
      bookTranslationStatus.className = 'alert alert-danger mt-2 mb-0';
      bookTranslationStatus.textContent = 'Não foi possível traduzir o livro completo: ' + error.message + ' O texto original continua disponível.';
    }).finally(function () {
      if (current !== bookTranslationGeneration) return;
      bookTranslationController = null;
      translateWholeBookButton.disabled = false;
    });
  }

  function switchMode(next) {
    mode = next;
    var reading = mode === 'reader';
    readerMode.className = 'btn ' + (reading ? 'btn-primary' : 'btn-outline-primary');
    referenceMode.className = 'btn ' + (reading ? 'btn-outline-primary' : 'btn-primary');
    readerMode.setAttribute('aria-pressed', String(reading));
    referenceMode.setAttribute('aria-pressed', String(!reading));
    document.getElementById('readerControls').classList.toggle('d-none', !reading);
    document.getElementById('referenceControls').classList.toggle('d-none', reading);
    document.getElementById('selectedVerse').classList.toggle('d-none', reading || !data);
    render();
  }

  function populateSections() {
    section.replaceChildren();
    data.sections.forEach(function (item, i) { option(section, i, item.title); });
  }

  function openContext(source, line) {
    data = source;
    book.value = source.id;
    populateSections();
    var index = sectionForLine(source, line);
    section.value = String(index);
    readerPage = Math.floor((line - data.sections[index].start) / pageSize);
    switchMode('reader');
    var target = document.getElementById('study-line-' + source.id + '-' + line);
    if (target) target.scrollIntoView({ block: 'center' });
  }

  function refreshMemoButton() {
    if (!bibleBook.value || !bibleChapter.value || !bibleVerse.value) return;
    var key = window.BibleMemoList.makeKey(bibleBook.value, bibleChapter.value, bibleVerse.value, bibleVerse.value);
    var saved = window.BibleMemoList.has(key);
    memoButton.classList.toggle('btn-success', saved);
    memoButton.classList.toggle('btn-outline-primary', !saved);
    memoButton.setAttribute('aria-pressed', String(saved));
    memoButton.textContent = saved ? 'Guardado' : 'Memorizar';
  }

  function setReturnLink(link, destination) {
    var state = new URLSearchParams({
      studyBook: book.value,
      scope: scope.value,
      bibleBook: bibleBook.value,
      chapter: bibleChapter.value,
      verse: bibleVerse.value,
      resultPage: String(resultPage),
      scroll: String(Math.round(window.scrollY))
    });
    if (prophecy) state.set('collection', 'prophecy');
    var url = new URL(destination, location.href);
    url.searchParams.set('studyReturn', state.toString());
    link.href = url.href;
  }

  function addLineTranslation(container, source, lineIndex) {
    if (source.language !== 'por') {
      translator.add(container, source.lines[lineIndex], function (paragraph) {
        marks.commentary(paragraph, ['study-pt', source.id, lineIndex].join('.'));
      });
    }
  }

  function render() {
    if (!data) return;
    translator.reset();
    marks.reset();
    updateBookTranslation();
    memoStatus.classList.add('d-none');
    content.replaceChildren();
    status.classList.add('d-none');
    var warning = document.getElementById('studyOcrWarning');
    var ocrSources = (mode === 'reader' ? [data] : searchBooks).filter(function (source) { return source.ocr; });
    warning.classList.toggle('d-none', !ocrSources.length);
    if (ocrSources.length) {
      warning.textContent = 'Os livros assinalados como OCR foram extraídos de capturas: podem conter erros, texto em falta e referências não reconhecidas. Não garantem o livro completo.';
      if (mode === 'reader' && data.ocr.emptyPages.length) {
        warning.textContent += ' Capturas sem texto reconhecido: ' + data.ocr.emptyPages.join(', ') + '.';
      }
    }
    if (mode === 'reader' && data.pdf && data.pdf.emptyPages.length) {
      warning.classList.remove('d-none');
      warning.textContent = 'Páginas do PDF sem texto extraível: ' + data.pdf.emptyPages.join(', ') +
        '. Imagens e formatação não são incluídas.';
    }
    var heading = document.getElementById('studyHeading');
    var pager = document.getElementById('resultPager');
    if (mode === 'reader') {
      pager.classList.add('d-none');
      var index = Number(section.value);
      var start = data.sections[index].start;
      var end = index + 1 < data.sections.length ? data.sections[index + 1].start : data.lines.length;
      var count = Math.max(1, Math.ceil((end - start) / pageSize));
      var from = start + readerPage * pageSize;
      heading.textContent = data.sections[index].title;
      for (var n = from; n < Math.min(from + pageSize, end); n++) {
        renderLine(content, data, n);
        addLineTranslation(content, data, n);
      }
      document.getElementById('readerPosition').textContent = 'Parte ' + (readerPage + 1) + ' de ' + count;
      document.getElementById('readerPrevious').disabled = readerPage === 0;
      document.getElementById('readerNext').disabled = readerPage >= count - 1;
      translator.start();
      return;
    }

    var selectedVerse = document.getElementById('selectedVerse');
    if (!bibleBook.value || !bibleChapter.value || !bibleVerse.value) {
      selectedVerse.classList.add('d-none');
      heading.textContent = 'Passagens com referências reconhecidas';
      pager.classList.add('d-none');
      status.className = 'alert alert-info';
      status.textContent = missingRequestedReference
        ? 'A referência solicitada não foi reconhecida no âmbito escolhido. Escolha uma referência disponível.'
        : 'Os livros escolhidos não contêm referências bíblicas reconhecidas.';
      return;
    }
    selectedVerse.classList.remove('d-none');
    var bi = Number(bibleBook.value), c = Number(bibleChapter.value), v = Number(bibleVerse.value);
    var verseText = document.getElementById('selectedVerseText');
    verseText.replaceChildren();
    document.getElementById('selectedVerseTitle').textContent = window.BIBLE_PT[bi].name + ' ' + c + ':' + v + ' (ACF)';
    marks.verse(verseText, bi, c, v);
    refreshMemoButton();
    document.getElementById('practiceStudyVerse').href = window.BibleMemoList.practiceUrl(bi, c, v);
    var crossrefsLink = document.getElementById('crossrefsStudyVerse');
    crossrefsLink.dataset.destination = 'crossrefs.html?book=' + bi + '&chapter=' + c + '&verse=' + v;
    setReturnLink(crossrefsLink, crossrefsLink.dataset.destination);
    var commentaryLink = document.getElementById('commentaryStudyVerse');
    commentaryLink.classList.toggle('d-none', !window.COMMENTARY_BOOK_IDS[bi]);
    if (window.COMMENTARY_BOOK_IDS[bi]) {
      commentaryLink.dataset.destination = 'commentary.html?book=' + window.COMMENTARY_BOOK_IDS[bi] + '&chapter=' + c + '&verse=' + v;
      setReturnLink(commentaryLink, commentaryLink.dataset.destination);
    }
    var key = [bi, c, v].join('.');
    var matches = [];
    searchBooks.forEach(function (source) {
      (source.references[key] || []).forEach(function (line) {
        matches.push({ source: source, line: line });
      });
    });
    heading.textContent = 'Passagens com referências reconhecidas (' + matches.length + ')';
    if (!matches.length) {
      status.className = 'alert alert-info';
      status.textContent = 'Não foram encontradas referências explícitas reconhecidas para este versículo.';
      pager.classList.add('d-none');
      return;
    }
    var resultCount = Math.ceil(matches.length / resultSize);
    resultPage = Math.min(resultPage, resultCount - 1);
    var selected = matches.slice(resultPage * resultSize, (resultPage + 1) * resultSize);
    selected.forEach(function (match) {
      var source = match.source, line = match.line;
      var block = document.createElement('div');
      block.className = 'border-bottom mb-3 pb-2';
      var title = document.createElement('strong');
      title.textContent = source.title + (source.ocr ? ' (OCR)' : '') + ' — ' + source.sections[sectionForLine(source, line)].title;
      block.appendChild(title);
      var excerptLines = excerptContext(source, line);
      excerptLines.forEach(function (excerptLine) {
        renderLine(block, source, excerptLine);
        addLineTranslation(block, source, excerptLine);
      });
      var link = document.createElement('button');
      link.type = 'button';
      link.className = 'btn btn-link btn-sm p-0';
      link.textContent = 'Ler no contexto';
      link.addEventListener('click', function () { openContext(source, line); });
      block.appendChild(link);
      content.appendChild(block);
    });
    pager.classList.toggle('d-none', resultCount <= 1);
    document.getElementById('resultPosition').textContent = 'Página ' + (resultPage + 1) + ' de ' + resultCount;
    document.getElementById('resultPrevious').disabled = resultPage === 0;
    document.getElementById('resultNext').disabled = resultPage >= resultCount - 1;
    translator.start();
  }

  function fetchBook(item) {
    if (loadedBooks[item.id]) return Promise.resolve(loadedBooks[item.id]);
    return fetch('data/study-books/' + encodeURIComponent(item.id) + '.json', { cache: 'no-cache' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      }).then(function (loaded) {
        if (loaded.version !== 1 || loaded.id !== item.id || !Array.isArray(loaded.lines) ||
            !Array.isArray(loaded.sections) || !loaded.sections.length || !loaded.references ||
            (loaded.ocr && !Array.isArray(loaded.ocr.emptyPages)) ||
            (loaded.pdf && !Array.isArray(loaded.pdf.emptyPages))) {
          throw new Error('dados inválidos');
        }
        window.StudyReferenceOptions.build(loaded.references, window.BIBLE_PT, loaded.lines.length);
        loadedBooks[item.id] = loaded;
        return loaded;
      }).catch(function (error) {
        throw new Error('Não foi possível carregar «' + item.title + '»: ' + error.message + '. Consulte o README.');
      });
  }

  function loadBook() {
    var current = ++requestNumber;
    bookTranslationGeneration++;
    if (bookTranslationController) bookTranslationController.abort();
    bookTranslationController = null;
    bookTranslationVisible = false;
    bookTranslationStatus.classList.add('d-none');
    bookTranslationStatus.textContent = '';
    translator.reset();
    var restoring = firstLoad;
    var previous = firstLoad
      ? { book: params.has('bibleBook') ? params.get('bibleBook') : '65', chapter: params.get('chapter'), verse: params.get('verse') }
      : { book: bibleBook.value, chapter: bibleChapter.value, verse: bibleVerse.value };
    var requireMatch = firstLoad ? params.has('bibleBook') : !!previous.book;
    firstLoad = false;
    data = null;
    updateBookTranslation();
    document.getElementById('studyOcrWarning').classList.add('d-none');
    memoStatus.classList.add('d-none');
    document.getElementById('selectedVerse').classList.add('d-none');
    document.getElementById('studyHeading').textContent = '';
    document.getElementById('resultPager').classList.add('d-none');
    bibleBook.disabled = true;
    bibleChapter.disabled = true;
    bibleVerse.disabled = true;
    content.replaceChildren();
    status.className = 'alert alert-info';
    status.textContent = 'A carregar os livros…';
    var selectedId = book.value;
    var requested = catalogue.filter(function (item) {
      return scope.value === 'all' || item.id === selectedId;
    });
    Promise.all(requested.map(fetchBook)).then(function (loaded) {
        if (current !== requestNumber) return;
        searchBooks = loaded;
        data = loadedBooks[selectedId];
        bookTranslationVisible = !!data.translatedText;
        referenceTree = window.StudyReferenceOptions.buildMany(searchBooks, window.BIBLE_PT);
        populateReferences(previous.book, previous.chapter, previous.verse, requireMatch);
        populateSections();
        readerPage = 0;
        var savedPage = params.get('resultPage');
        resultPage = restoring && /^\d+$/.test(savedPage || '') ? Number(savedPage) : 0;
        switchMode(mode);
        var savedScroll = params.get('scroll');
        if (restoring && /^\d+$/.test(savedScroll || '')) {
          requestAnimationFrame(function () { window.scrollTo(0, Number(savedScroll)); });
        }
      }).catch(function (error) {
        if (current !== requestNumber) return;
        status.className = 'alert alert-danger';
        status.textContent = error.message || 'Não foi possível carregar o livro.';
      });
  }

  if (params.get('scope') === 'all') scope.value = 'all';
  if (params.has('bibleBook')) mode = 'reference';
  ['crossrefsStudyVerse', 'commentaryStudyVerse'].forEach(function (id) {
    var link = document.getElementById(id);
    link.addEventListener('click', function () { setReturnLink(link, link.dataset.destination); });
    link.addEventListener('auxclick', function () { setReturnLink(link, link.dataset.destination); });
  });
  book.addEventListener('change', loadBook);
  scope.addEventListener('change', loadBook);
  memoButton.addEventListener('click', function () {
    var bi = Number(bibleBook.value), chapter = Number(bibleChapter.value), verse = Number(bibleVerse.value);
    var key = window.BibleMemoList.makeKey(bi, chapter, verse, verse);
    var expected = !window.BibleMemoList.has(key);
    var reference = window.BIBLE_PT[bi].name + ' ' + chapter + ':' + verse;
    window.BibleMemoList.toggle({
      bookIdx: bi, chapter: chapter, verseStart: verse, verseEnd: verse,
      reference: reference, source: 'study-books'
    });
    var saved = window.BibleMemoList.has(key);
    refreshMemoButton();
    memoStatus.className = 'alert alert-' + (saved === expected ? 'info' : 'danger');
    memoStatus.textContent = saved !== expected
      ? 'Não foi possível atualizar a lista de memorização. Verifique o armazenamento do navegador.'
      : reference + (saved ? ' guardado na lista de memorização.' : ' removido da lista de memorização.');
  });
  window.addEventListener('memolistchange', refreshMemoButton);
  window.addEventListener('storage', function (event) {
    if (event.key === 'bibleMemoList.v1') refreshMemoButton();
  });
  readerMode.addEventListener('click', function () { switchMode('reader'); });
  referenceMode.addEventListener('click', function () { resultPage = 0; switchMode('reference'); });
  section.addEventListener('change', function () { readerPage = 0; render(); });
  bibleBook.addEventListener('change', function () { missingRequestedReference = false; populateChapters(); resultPage = 0; render(); });
  bibleChapter.addEventListener('change', function () { missingRequestedReference = false; populateVerses(); resultPage = 0; render(); });
  bibleVerse.addEventListener('change', function () { missingRequestedReference = false; resultPage = 0; render(); });
  document.getElementById('readerPrevious').addEventListener('click', function () { readerPage--; render(); });
  document.getElementById('readerNext').addEventListener('click', function () { readerPage++; render(); });
  translateWholeBookButton.addEventListener('click', translateWholeBook);
  document.getElementById('hideBookTranslation').addEventListener('click', function () {
    bookTranslationVisible = false;
    updateBookTranslation();
  });
  document.getElementById('resultPrevious').addEventListener('click', function () { resultPage--; render(); });
  document.getElementById('resultNext').addEventListener('click', function () { resultPage++; render(); });
  fetch('resource-books', { cache: 'no-store' }).then(function (response) {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }).then(function (resourceBooks) {
    if (!Array.isArray(resourceBooks)) throw new Error('Catálogo inválido.');
    resourceBooks.forEach(function (item) {
      if (!item || !/^resource-book-202[1-7]$/.test(item.id) ||
          typeof item.title !== 'string' || !['eng', 'por'].includes(item.language)) {
        throw new Error('Entrada inválida no catálogo local.');
      }
    });
    if (!prophecy) catalogue = catalogue.concat(resourceBooks);
    catalogue.forEach(function (item) { option(book, item.id, item.title); });
    if (catalogue.some(function (item) { return item.id === params.get('studyBook'); })) {
      book.value = params.get('studyBook');
    }
    loadBook();
  }).catch(function (error) {
    status.className = 'alert alert-danger';
    status.textContent = 'Não foi possível carregar o catálogo local de livros: ' + error.message;
  });
})();
