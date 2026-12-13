(function () {
  'use strict';

  var ids = window.COMMENTARY_BOOK_IDS;
  var books = window.BIBLE_PT;
  var sourceSelect = document.getElementById('commentarySource');
  var book = document.getElementById('commentaryBook');
  var chapter = document.getElementById('commentaryChapter');
  var verse = document.getElementById('commentaryVerse');
  var status = document.getElementById('commentaryStatus');
  var verseSection = document.getElementById('verseSection');
  var introSection = document.getElementById('introSection');
  var introPage = document.getElementById('introPage');
  var introText = document.getElementById('introText');
  var introPrevious = document.getElementById('introPrevious');
  var introNext = document.getElementById('introNext');
  var commentarySection = document.getElementById('commentarySection');
  var commentaryText = document.getElementById('commentaryText');
  var citationsSection = document.getElementById('citationsSection');
  var citations = document.getElementById('citations');
  var sourceDetails = document.getElementById('sourceDetails');
  var sourcePage = document.getElementById('sourcePage');
  var sourceText = document.getElementById('sourceText');
  var sourcePrevious = document.getElementById('sourcePrevious');
  var sourceNext = document.getElementById('sourceNext');
  var params = new URLSearchParams(window.location.search);
  var requestNumber = 0;
  var documentData = null;
  var documentBook = '';
  var cachedBook = '';
  var cachedRequest = null;
  var markStatus = document.getElementById('markStatus');
  var wordMarks = window.BibleWordMarks.create({
    root: document.querySelector('main'),
    toolbar: document.getElementById('wordMarkTools'),
    showStatus: function (message, kind) {
      markStatus.textContent = message;
      markStatus.className = 'alert alert-' + kind;
    }
  });
  var translator = window.LocalTranslation.create(
    document.getElementById('autoTranslate'), document.getElementById('translationStatus'), loadVerse
  );

  if (sourceSelect && params.get('source') === 'andrews') {
    sourceSelect.value = 'andrews';
  }
  function activeSource() {
    return sourceSelect && sourceSelect.value === 'andrews' ? 'andrews' : 'sda';
  }

  if (Array.prototype.some.call(book.options, function (option) { return option.value === params.get('book'); })) {
    book.value = params.get('book');
  }

  function populate(select, count, requested) {
    select.replaceChildren();
    for (var n = 1; n <= count; n++) {
      var option = document.createElement('option');
      option.value = String(n);
      option.textContent = String(n);
      select.appendChild(option);
    }
    if (Number(requested) >= 1 && Number(requested) <= count) select.value = String(Number(requested));
  }

  function fetchDocument(id) {
    var cacheKey = activeSource() + ':' + id;
    if (cachedBook !== cacheKey || !cachedRequest) {
      cachedBook = cacheKey;
      var folder = activeSource() === 'andrews' ? 'data/commentary-andrews/' : 'data/commentary/';
      var request = fetch(folder + encodeURIComponent(id) + '.json', { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) {
            if (activeSource() === 'andrews' && response.status === 404) {
              throw new Error('O livro "' + id + '" ainda não foi importado para o Comentário Andrews (apenas Antigo Testamento disponível).');
            }
            throw new Error('Não foi possível carregar os dados de ' + id + ' (HTTP ' + response.status + '). Consulte o README.');
          }
          return response.json();
        }).then(function (data) {
          if (data.version !== 1 || !data.index || !data.index.chapters ||
              !data.entries || !Array.isArray(data.pages) || data.pages.length !== data.index.pages) {
            throw new Error('Os dados do comentário de ' + id + ' são inválidos. Consulte o README.');
          }
          return data;
        }).catch(function (error) {
          if (cachedRequest === request) {
            cachedBook = '';
            cachedRequest = null;
          }
          throw error;
        });
      cachedRequest = request;
    }
    return cachedRequest;
  }

  function showSourcePage(page) {
    if (!documentData || documentBook !== book.value) return;
    sourcePage.value = String(page);
    var text = documentData.pages[page - 1];
    sourceText.textContent = text || (activeSource() === 'andrews'
      ? 'O texto desta página ainda não foi revisto e não está disponível.'
      : 'Esta página não contém texto extraível; imagens não foram incluídas.');
    sourcePrevious.disabled = page <= 1;
    sourceNext.disabled = page >= documentData.pages.length;
  }

  function renderEntries(entries, bookIdx, chapterNumber) {
    commentaryText.replaceChildren();
    citations.replaceChildren();
    var seen = Object.create(null);
    entries.forEach(function (entry, entryIndex) {
      var pageLink = document.createElement('button');
      pageLink.type = 'button';
      pageLink.className = 'btn btn-link btn-sm p-0';
      pageLink.textContent = 'Ver texto da página ' + entry.page;
      pageLink.addEventListener('click', function () {
        sourceDetails.open = true;
        showSourcePage(entry.page);
        sourceDetails.scrollIntoView();
      });
      commentaryText.appendChild(pageLink);
      if (entry.source_note) {
        var note = document.createElement('p');
        note.className = 'text-secondary small';
        note.textContent = entry.source_note;
        commentaryText.appendChild(note);
      }
      entry.paragraphs.forEach(function (paragraph, paragraphIndex) {
        var p = document.createElement('p');
        p.innerHTML = window.CommentaryReferences.linkifyContext(paragraph, bookIdx, chapterNumber);
        p.querySelectorAll('a.ref').forEach(function (anchor) {
          var parts = anchor.dataset.ref.split('.').map(Number);
          var citedBook = books[parts[0]];
          var citedChapter = citedBook && citedBook.chapters[parts[1] - 1];
          if (!citedChapter) return;
          var firstId = '';
          for (var n = parts[2]; n <= Math.min(parts[3], citedChapter.length); n++) {
            var key = parts[0] + '-' + parts[1] + '-' + n;
            if (!firstId) firstId = 'cited-' + key;
            if (seen[key]) continue;
            seen[key] = true;
            var item = document.createElement('div');
            item.id = 'cited-' + key;
            item.className = 'mb-3';
            var title = document.createElement('strong');
            title.textContent = citedBook.name + ' ' + parts[1] + ':' + n;
            var text = document.createElement('p');
            text.className = 'mb-1';
            wordMarks.verse(text, parts[0], parts[1], n);
            var link = document.createElement('a');
            link.className = 'small';
            link.href = parts[0] < ids.length
              ? 'commentary.html?book=' + ids[parts[0]] + '&chapter=' + parts[1] + '&verse=' + n +
                (activeSource() === 'andrews' ? '&source=andrews' : '')
              : 'index.html?book=' + parts[0] + '&chapter=' + parts[1] + '&verse=' + n;
            link.textContent = parts[0] < ids.length ? 'Ver comentário' : 'Praticar versículo';
            item.appendChild(title);
            item.appendChild(text);
            item.appendChild(link);
            citations.appendChild(item);
          }
          if (firstId) {
            anchor.classList.remove('ref');
            anchor.href = '#' + firstId;
          }
        });
        wordMarks.commentary(p, ['comment', book.value, chapterNumber, Number(verse.value), entryIndex, paragraphIndex].join('.'));
        commentaryText.appendChild(p);
        var translationKey = ['comment-pt', book.value, chapterNumber, Number(verse.value), entryIndex, paragraphIndex].join('.');
        translator.add(commentaryText, paragraph, function (translated) {
          wordMarks.commentary(translated, translationKey);
        });
      });
    });
    commentarySection.classList.toggle('d-none', !entries.length);
    citationsSection.classList.toggle('d-none', !citations.childElementCount);
    translator.start();
  }

  function loadVerse() {
    var currentRequest = ++requestNumber;
    translator.reset();
    var bookIdx = ids.indexOf(book.value);
    var isIntro = bookIdx < 0;
    wordMarks.reset();
    chapter.disabled = isIntro;
    verse.disabled = isIntro;
    verseSection.classList.toggle('d-none', isIntro);
    introSection.classList.add('d-none');
    commentarySection.classList.add('d-none');
    citationsSection.classList.add('d-none');
    sourceDetails.classList.toggle('d-none', isIntro);
    sourceDetails.open = false;
    documentData = null;
    documentBook = '';
    status.className = 'alert alert-info';
    if (isIntro) {
      status.textContent = 'A carregar a introdução…';
      document.getElementById('introHeading').textContent = book.options[book.selectedIndex].textContent;
      var introId = book.value;
      fetchDocument(introId).then(function (data) {
        if (currentRequest !== requestNumber) return;
        documentData = data;
        documentBook = introId;
        populate(introPage, data.index.pages, 1);
        introSection.classList.remove('d-none');
        loadIntroPage();
      }).catch(function (error) {
        if (currentRequest !== requestNumber) return;
        status.className = 'alert alert-danger';
        status.textContent = error.message || 'Não foi possível carregar a introdução.';
      });
      return;
    }
    var c = Number(chapter.value), v = Number(verse.value);
    var currentBook = book.value;
    document.getElementById('verseHeading').textContent = books[bookIdx].name + ' ' + c + ':' + v + ' (ACF)';
    document.getElementById('studyVerseLink').href = 'study-library.html?bibleBook=' + bookIdx + '&chapter=' + c + '&verse=' + v;
    var verseText = document.getElementById('verseText');
    verseText.replaceChildren();
    wordMarks.verse(verseText, bookIdx, c, v);
    status.textContent = 'A carregar o comentário…';
    fetchDocument(currentBook).then(function (data) {
      if (currentRequest !== requestNumber) return;
      var chapterEntries = data.entries[c];
      var chapterPage = data.index.chapters[c];
      if ((!chapterPage || !chapterEntries) &&
          !(activeSource() === 'andrews' && !chapterPage && !chapterEntries)) {
        throw new Error('Capítulo não encontrado nos dados do comentário.');
      }
      documentData = data;
      documentBook = currentBook;
      var entries = chapterEntries ? chapterEntries[v] || [] : [];
      populate(sourcePage, data.index.pages, entries.length ? entries[0].page : chapterPage || 1);
      showSourcePage(Number(sourcePage.value));
      renderEntries(entries, bookIdx, c);
      if (entries.length) {
        status.classList.add('d-none');
      } else {
        status.className = 'alert alert-warning';
        status.textContent = activeSource() === 'andrews'
          ? 'Ainda não há comentário revisto disponível para este versículo.'
          : 'Não foi encontrado um comentário numerado para este versículo. Consulte o texto da página do capítulo.';
      }
    }).catch(function (error) {
      if (currentRequest !== requestNumber) return;
      status.className = 'alert alert-danger';
      status.textContent = error.message || 'Não foi possível carregar o comentário.';
    });
  }

  function loadIntroPage() {
    var page = Number(introPage.value);
    wordMarks.reset();
    introPrevious.disabled = page <= 1;
    introNext.disabled = page >= introPage.options.length;
    var text = documentData.pages[page - 1];
    introText.textContent = text || (activeSource() === 'andrews'
      ? 'O texto desta página ainda não foi revisto e não está disponível.'
      : 'Esta página não contém texto extraível; imagens não foram incluídas.');
    if (text) wordMarks.commentary(introText, book.value + '.' + page);
    status.classList.add('d-none');
  }

  function loadChapter(requestedVerse) {
    var bookIdx = ids.indexOf(book.value);
    if (bookIdx < 0) { loadVerse(); return; }
    populate(verse, books[bookIdx].chapters[Number(chapter.value) - 1].length, requestedVerse);
    loadVerse();
  }

  function loadBook(requestedChapter, requestedVerse) {
    var bookIdx = ids.indexOf(book.value);
    if (bookIdx < 0) { loadVerse(); return; }
    populate(chapter, books[bookIdx].chapters.length, requestedChapter);
    loadChapter(requestedVerse);
  }

  if (sourceSelect) sourceSelect.addEventListener('change', function () {
    cachedBook = '';
    cachedRequest = null;
    loadBook();
  });
  book.addEventListener('change', function () { loadBook(); });
  chapter.addEventListener('change', function () { loadChapter(); });
  verse.addEventListener('change', loadVerse);
  introPage.addEventListener('change', loadIntroPage);
  introPrevious.addEventListener('click', function () { introPage.value = String(Number(introPage.value) - 1); loadIntroPage(); });
  introNext.addEventListener('click', function () { introPage.value = String(Number(introPage.value) + 1); loadIntroPage(); });
  sourcePage.addEventListener('change', function () { showSourcePage(Number(sourcePage.value)); });
  sourcePrevious.addEventListener('click', function () { showSourcePage(Number(sourcePage.value) - 1); });
  sourceNext.addEventListener('click', function () { showSourcePage(Number(sourcePage.value) + 1); });
  loadBook(params.get('chapter'), params.get('verse'));
})();
