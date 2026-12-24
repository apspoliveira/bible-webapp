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
  var exportBibleBook = document.getElementById('exportBibleBook');
  var exportBibleChapter = document.getElementById('exportBibleChapter');
  var exportBibleVerse = document.getElementById('exportBibleVerse');
  var exportButton = document.getElementById('exportVerseReferences');
  var exportStatus = document.getElementById('exportVerseStatus');
  var readerMode = document.getElementById('readerMode');
  var referenceMode = document.getElementById('referenceMode');
  var searchMode = document.getElementById('searchMode');
  var tocFilter = document.getElementById('tocFilter');
  var tocStatus = document.getElementById('tocStatus');
  var bookFilter = document.getElementById('bookFilter');
  var bookFilterStatus = document.getElementById('bookFilterStatus');
  var readerBottomNav = document.getElementById('readerBottomNav');
  var textSearchScope = document.getElementById('textSearchScope');
  var textSearchInput = document.getElementById('textSearchInput');
  var textSearchButton = document.getElementById('textSearchButton');
  var chapterPrevious = document.getElementById('chapterPrevious');
  var chapterNext = document.getElementById('chapterNext');
  var focusModeCheck = document.getElementById('focusModeCheck');
  var dedupeChapterCheck = document.getElementById('dedupeChapterCheck');
  var highlightKeywordsCheck = document.getElementById('highlightKeywordsCheck');
  var resultBookFilter = document.getElementById('resultBookFilter');
  var meditationModeBtn = document.getElementById('meditationModeBtn');
  var audioReadBtn = document.getElementById('audioReadBtn');
  var saveChapterTreasureBtn = document.getElementById('saveChapterTreasureBtn');
  var journalGodInput = document.getElementById('journalGodInput');
  var journalPromiseInput = document.getElementById('journalPromiseInput');
  var journalPrayerInput = document.getElementById('journalPrayerInput');
  var journalStatus = document.getElementById('journalStatus');
  var treasuresCount = document.getElementById('treasuresCount');
  var treasuresList = document.getElementById('treasuresList');
  var PROGRESS_KEY = 'studyReadingProgress.v1';
  var JOURNAL_KEY = 'studyDevotionalJournal.v1';
  var TREASURES_KEY = 'studyTreasures.v1';
  var MEDITATION_KEY = 'studyMeditationMode.v1';
  var focusIndex = 0;
  var currentFocusCount = 0;
  var contextExpansion = Object.create(null);
  var audioSpeaking = false;

  var notebookElement = document.getElementById('notebookPanel');
  var notebookPanel = window.bootstrap.Offcanvas.getOrCreateInstance(notebookElement);
  var saveQuoteBtn = document.getElementById('saveQuoteBtn');
  var quote = null;   // the text selected in the book, ready to be saved
  notebookElement.addEventListener('show.bs.offcanvas', function () { document.body.classList.add('lib-notebook-open'); });
  notebookElement.addEventListener('hide.bs.offcanvas', function () { document.body.classList.remove('lib-notebook-open'); });

  function openNotebook(write) {
    if (studyPanel) studyPanel.hide();
    renderTreasures();
    renderJournalList();
    notebookElement.addEventListener('shown.bs.offcanvas', function () {
      if (write) journalGodInput.focus();
    }, { once: true });
    notebookPanel.show();
  }
  document.getElementById('notebookBtn').addEventListener('click', function () { openNotebook(false); });
  document.getElementById('chapterNoteBtn').addEventListener('click', function () { openNotebook(true); });

  document.addEventListener('selectionchange', function () {
    var sel = window.getSelection();
    var node = sel && sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0).startContainer : null;
    var block = node && (node.nodeType === 1 ? node : node.parentElement).closest('#studyContent .study-block');
    var text = block ? sel.toString().replace(/\s+/g, ' ').trim() : '';
    var line = block ? Number(String(block.firstChild.id).split('-').pop()) : NaN;
    if (text.length < 8 || !data || !Number.isInteger(line)) {
      quote = null;
      saveQuoteBtn.classList.add('d-none');
      return;
    }
    quote = { text: text.slice(0, 600), line: line };
    var rect = sel.getRangeAt(0).getBoundingClientRect();
    saveQuoteBtn.classList.remove('d-none');
    saveQuoteBtn.textContent = '☆ Guardar frase';
    // under the selection: phones put their own menu above it
    saveQuoteBtn.style.top = Math.max(8, Math.min(window.innerHeight - 44, rect.bottom + 8)) + 'px';
    saveQuoteBtn.style.left = Math.max(8, Math.min(window.innerWidth - 160, rect.left)) + 'px';
  });
  saveQuoteBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); });  // keeps the selection
  saveQuoteBtn.addEventListener('click', function () {
    if (!quote) return;
    var key = data.id + ':quote:' + quote.line + ':' + quote.text;
    if (!hasTreasure(key)) {
      toggleTreasure({
        key: key, bookId: data.id, bookTitle: data.title,
        sectionTitle: data.sections[sectionForLine(data, quote.line)].title,
        line: quote.line, excerpt: quote.text
      });
    }
    saveQuoteBtn.textContent = '★ Guardada no caderno';
  });

  var PROPHECY_AXES = [
    {
      title: 'Contemplar a Cristo e a Salvação',
      books: ['egw-desire-of-ages', 'egw-caminho-a-cristo']
    },
    {
      title: 'História da Redenção e Esperança',
      books: ['egw-profetas-e-reis', 'egw-atos-apostolos', 'egw-grande-conflito']
    },
    {
      title: 'Vida Diária, Lar e Santificação',
      books: [
        'egw-ciencia-bom-viver', 'egw-lar-adventista', 'egw-fundamentos-lar-cristao',
        'egw-orientacao-crianca', 'egw-mensagens-jovens', 'egw-servico-cristao',
        'egw-conselhos-mordomia', 'egw-testemunhos-conduta-sexual'
      ]
    }
  ];

  var PROPHECY_THEMES = [
    { label: 'Oração e Comunhão', query: 'oração' },
    { label: 'Paz na Aflição', query: 'paz' },
    { label: 'O Amor de Deus', query: 'amor de Deus' },
    { label: 'O Espírito Santo', query: 'Espírito Santo' },
    { label: 'O Céu e a Nova Terra', query: 'nova terra' },
    { label: 'Fé e Confiança', query: 'fé' }
  ];

  var DAILY_QUOTES = [
    {
      text: '«A natureza e a revelação dão testemunho do amor de Deus. Nosso Pai celestial é a fonte de vida, sabedoria e alegria.»',
      source: 'Caminho a Cristo',
      bookId: 'egw-caminho-a-cristo'
    },
    {
      text: '«Nada temos a temer quanto ao futuro, a menos que esqueçamos a maneira como o Senhor nos tem guiado no passado.»',
      source: 'O Grande Conflito / Vida e Ensinos',
      bookId: 'egw-grande-conflito'
    },
    {
      text: '«A oração é o abrir do coração a Deus como a um amigo. Não é que seja necessária a fim de fazer Deus saber o que somos, mas para nos habilitar a recebê-Lo.»',
      source: 'Caminho a Cristo',
      bookId: 'egw-caminho-a-cristo'
    },
    {
      text: '«O Salvador deseja manifestar Sua graça e estampar Seu caráter sobre todo o mundo. Ele comprou o mundo com Seu sangue.»',
      source: 'Atos dos Apóstolos',
      bookId: 'egw-atos-apostolos'
    },
    {
      text: '«O verdadeiro sucesso em qualquer ramo de trabalho não é resultado do acaso ou do destino; é a execução do propósito de Deus, o galardão da fé e da prudência.»',
      source: 'Profetas e Reis',
      bookId: 'egw-profetas-e-reis'
    },
    {
      text: '«Aquele que pôs as estrelas em ordem nos céus conta os nossos passos e conhece cada necessidade da alma que Nele confia.»',
      source: 'A Ciência do Bom Viver',
      bookId: 'egw-ciencia-bom-viver'
    }
  ];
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
  var shownSection = -1;
  var resultPage = 0;
  var bookTranslationController = null;
  var bookTranslationGeneration = 0;
  var bookTranslationVisible = false;
  var params = new URLSearchParams(location.search);
  var navigation = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var historyView = navigation && navigation.type === 'back_forward' && history.state && history.state.studyLibraryView;
  var collection = ['prophecy', 'sabbath', 'magazine', 'dissertation', 'literature', 'youtube', 'social', 'poetry', 'music'].indexOf(params.get('collection')) !== -1 ? params.get('collection') : '';
  var prophecy = collection === 'prophecy';
  var sabbath = collection === 'sabbath';
  var magazine = collection === 'magazine';
  var dissertation = collection === 'dissertation';
  var literature = collection === 'literature';
  var social = collection === 'social';  // posts of social networks: the videos' catalogue, only those
  var youtube = collection === 'youtube' || social;
  function isSocialItem(item) { return item.platform === 'instagram' || item.platform === 'whatsapp' || item.platform === 'facebook'; }
  var poetry = collection === 'poetry';
  var music = collection === 'music';
  var localOnly = magazine || dissertation || literature || youtube || poetry || music || sabbath;
  if (window.parent !== window) {
    // a book chosen in the catalogue: a short top, the text comes sooner
    if (params.get('studyBook')) document.body.classList.add('lib-reading');
    // Inside the app, its catalogue and menu replace the row of collection buttons.
    var headerLinks = document.querySelectorAll('header a.btn');
    headerLinks.forEach(function (link) { link.classList.add('d-none'); });
    var back = document.createElement('a');
    back.className = 'btn btn-outline-secondary btn-sm';
    back.href = 'study-library.html' + (collection ? '?collection=' + collection : '');
    back.textContent = '← Catálogo';
    if (headerLinks.length) headerLinks[0].parentNode.prepend(back);
  }
  if (prophecy) {
    document.getElementById('bookFilterField').classList.remove('d-none');
    document.getElementById('studyBookLabel').textContent = 'Livro do Espírito de Profecia';
    focusModeCheck.checked = true;
  } else if (youtube) {
    document.getElementById('bookFilterField').classList.remove('d-none');
  } else if (sabbath) {
    document.getElementById('bookFilterField').classList.remove('d-none');
    document.getElementById('studyBookLabel').textContent = 'Trimestre / Lição';
  }
  var songBooks = window.LibraryGroups.songBooks;
  if (poetry || music) {
    document.getElementById('referenceHelp').textContent =
      'Os seletores incluem referências indicadas e sugestões automáticas por semelhança de palavras. As sugestões não são confirmadas e podem não ter relação temática.';
  }
  var catalogue = window.STUDY_BOOKS.filter(function (item) {
    return prophecy ? item.collection === 'prophecy' : !localOnly && item.collection !== 'prophecy';
  });
  // YouTube: thousands of videos, so one channel at a time ("all" = all of its videos).
  var youtubeVideos = [];
  var youtubeChannel = document.getElementById('youtubeChannel');
  if (collection) {
    var collectionLabels = {
      prophecy: { title: 'Espírito de Profecia', all: 'Todos os livros do Espírito de Profecia' },
      sabbath: { title: 'Arquivo da Escola Sabatina', all: 'Todas as lições da Escola Sabatina' },
      magazine: { title: 'Revistas', all: 'Todos os números das revistas' },
      dissertation: { title: 'Dissertações', all: 'Todas as dissertações' },
      literature: { title: 'Literatura cristã', all: 'Todos os livros de literatura cristã' },
      youtube: { title: 'Vídeos e áudios', all: 'Todos os itens desta origem' },
      social: { title: 'Redes sociais', all: 'Todos os itens desta origem' },
      poetry: { title: 'Poesia', all: 'Todos os livros de poesia' },
      music: { title: 'Hinários', all: 'Todos os hinários' }
    }[collection];
    document.title = collectionLabels.title;
    document.getElementById('studyPageTitle').textContent = collectionLabels.title;
    document.getElementById('allStudyBooks').textContent = collectionLabels.all;
    document.getElementById('allSearchBooks').textContent = collectionLabels.all;
    document.getElementById('otherStudyCollection').textContent = 'Livros de estudo';
    document.getElementById('otherStudyCollection').href = 'study-library.html';
    if (sabbath) {
      document.getElementById('studyPageIntro').textContent =
        'Leia as lições da Escola Sabatina (1980–2026), pesquise no texto ou encontre passagens que citam um versículo bíblico.';
      var sabbathColBtn = document.getElementById('sabbathCollection');
      if (sabbathColBtn) {
        sabbathColBtn.textContent = 'Espírito de Profecia';
        sabbathColBtn.href = 'study-library.html?collection=prophecy';
      }
    } else if (magazine) {
      document.getElementById('studyPageIntro').textContent =
        'Leia os artigos das revistas importadas ou encontre os que citam uma passagem bíblica.';
      document.getElementById('magazineCollection').textContent = 'Espírito de Profecia';
      document.getElementById('magazineCollection').href = 'study-library.html?collection=prophecy';
    } else if (youtube) {
      if (social) document.getElementById('studyPageIntro').textContent = 'Leia os posts e reels das redes sociais importados (Instagram) que citam a Bíblia, encontre os que citam uma passagem e abra o post.';
      else document.getElementById('studyPageIntro').textContent =
        'Leia as transcrições dos vídeos e pregações importados (YouTube, AudioVerse, 3ABN, Amara, podcasts, Internet Archive), encontre os que citam uma passagem bíblica e abra o vídeo ou o áudio no momento exato.';
      document.getElementById('youtubeCollection').textContent = 'Espírito de Profecia';
      document.getElementById('youtubeCollection').href = 'study-library.html?collection=prophecy';
      document.getElementById('youtubeChannelField').classList.remove('d-none');
      document.getElementById('studyBookLabel').textContent = social ? 'Post ou reel' : 'Vídeo ou pregação';
      if (social) {  // video or audio makes no sense for posts
        document.getElementById('youtubeType').classList.add('d-none');
        document.querySelector('label[for="youtubeType"]').classList.add('d-none');
      }
      document.getElementById('readerMode').textContent = 'Ler a transcrição';
    } else if (poetry) {
      document.getElementById('studyPageIntro').textContent =
        'Leia poemas adventistas e pesquise referências bíblicas. As sugestões automáticas baseiam-se em palavras e podem não ter relação temática.';
      document.getElementById('poetryCollection').textContent = 'Espírito de Profecia';
      document.getElementById('poetryCollection').href = 'study-library.html?collection=prophecy';
    } else if (music) {
      document.getElementById('studyPageIntro').textContent =
        'Leia letras de hinários adventistas e pesquise referências bíblicas. As sugestões automáticas baseiam-se em palavras e podem não ter relação temática.';
      document.getElementById('musicCollection').textContent = 'Espírito de Profecia';
      document.getElementById('musicCollection').href = 'study-library.html?collection=prophecy';
    } else if (literature) {
      document.getElementById('studyPageIntro').textContent =
        'Clássicos da literatura cristã (domínio público) e os teus próprios livros, com as referências bíblicas de cada parágrafo.';
      var litColBtn = document.getElementById('literatureCollection');
      if (litColBtn) {
        litColBtn.textContent = 'Espírito de Profecia';
        litColBtn.href = 'study-library.html?collection=prophecy';
      }
    } else if (dissertation) {
      document.getElementById('studyPageIntro').textContent =
        'Leia dissertações do Seminário Teológico Adventista (Andrews University) ou encontre as que citam uma passagem bíblica.';
      var disColBtn = document.getElementById('dissertationCollection');
      if (disColBtn) {
        disColBtn.textContent = 'Espírito de Profecia';
        disColBtn.href = 'study-library.html?collection=prophecy';
      }
    }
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

  function populateExportVerses(value) {
    var verses = window.BIBLE_PT[Number(exportBibleBook.value)].chapters[Number(exportBibleChapter.value) - 1];
    var values = verses.map(function (_, i) { return i + 1; });
    values.push('chapter');
    populateOptions(exportBibleVerse, values, value, false, function (item) {
      return item === 'chapter' ? 'Todo o capítulo' : String(item);
    });
  }

  function populateExportChapters(chapter, verse) {
    var chapters = window.BIBLE_PT[Number(exportBibleBook.value)].chapters;
    populateOptions(exportBibleChapter, chapters.map(function (_, i) { return i + 1; }), chapter, false);
    populateExportVerses(verse);
  }

  function syncExportReference() {
    if (exportButton.disabled || !bibleBook.value || !bibleChapter.value || !bibleVerse.value) return;
    var verse = exportBibleVerse.value === 'chapter' ? 'chapter' : bibleVerse.value;
    exportBibleBook.value = bibleBook.value;
    populateExportChapters(bibleChapter.value, verse);
  }

  populateOptions(exportBibleBook, window.BIBLE_PT.map(function (_, i) { return i; }),
    params.get('bibleBook') || 0, false, function (index) { return window.BIBLE_PT[index].name; });
  populateExportChapters(params.get('chapter'), params.get('verse'));
  exportBibleBook.addEventListener('change', function () {
    populateExportChapters(null, exportBibleVerse.value === 'chapter' ? 'chapter' : null);
  });
  exportBibleChapter.addEventListener('change', function () {
    populateExportVerses(exportBibleVerse.value === 'chapter' ? 'chapter' : null);
  });

  function sectionForLine(source, line) {
    for (var i = source.sections.length - 1; i >= 0; i--) {
      if (source.sections[i].start <= line) return i;
    }
    return 0;
  }

  // Notes left by the PDF/capture extraction («Página do PDF 3», «[Sem texto extraível nesta página.]»):
  // they stay in the data (the line numbers depend on them) but are never shown to the reader.
  var PAGE_NOTE = /^\s*(Página do PDF \d+|\[Sem texto (extraível nesta página|reconhecido nesta captura)\.\]|Page \d+( of \d+)?|\[\s*pg\s*\d+\s*\])\s*$/i;
  function isPageNote(text) { return PAGE_NOTE.test(String(text || '')); }

  function excerptContext(source, line, extraBefore, extraAfter) {
    var lines = [line];
    var sectionStart = extraBefore > 0 ? 0 : source.sections[sectionForLine(source, line)].start;
    var nextSection = source.sections[sectionForLine(source, line) + 1];
    var sectionEnd = extraAfter > 0 ? source.lines.length : (nextSection ? nextSection.start : source.lines.length);
    var beforeLimit = 3 + (extraBefore || 0);
    var afterLimit = 3 + (extraAfter || 0);
    function isContentLine(index) {
      return source.lines[index].trim() && !isPageNote(source.lines[index]);
    }
    var hasMoreBefore = false;
    var hasMoreAfter = false;
    [
      { direction: -1, limit: beforeLimit, bound: 0 },
      { direction: 1, limit: afterLimit, bound: source.lines.length }
    ].forEach(function (cfg) {
      var found = 0;
      var limitStart = cfg.direction === -1 ? sectionStart : sectionEnd;
      for (var index = line + cfg.direction;
           cfg.direction === -1 ? index >= limitStart : index < limitStart;
           index += cfg.direction) {
        if (isContentLine(index)) {
          if (found < cfg.limit) {
            lines.push(index);
            found++;
          } else {
            if (cfg.direction === -1) hasMoreBefore = true;
            else hasMoreAfter = true;
            break;
          }
        }
      }
      if (cfg.direction === -1 && !hasMoreBefore && sectionStart > 0) {
        for (var j = sectionStart - 1; j >= 0; j--) {
          if (isContentLine(j)) { hasMoreBefore = true; break; }
        }
      }
      if (cfg.direction === 1 && !hasMoreAfter && sectionEnd < source.lines.length) {
        for (var k = sectionEnd; k < source.lines.length; k++) {
          if (isContentLine(k)) { hasMoreAfter = true; break; }
        }
      }
    });
    return {
      lines: lines.sort(function (a, b) { return a - b; }),
      hasMoreBefore: hasMoreBefore,
      hasMoreAfter: hasMoreAfter
    };
  }

  function applyKeywordHighlights(paragraph) {
    // reading: off unless switched on in the bar (clean text, as in the lesson)
    if (mode === 'reader' ? !paraPrefs().keywords : !highlightKeywordsCheck || !highlightKeywordsCheck.checked) return;
    if (!window.BibleHighlight || typeof window.BibleHighlight.computeSpans !== 'function') return;
    var wordEls = paragraph.querySelectorAll('.word');
    if (!wordEls.length) return;
    var words = Array.prototype.map.call(wordEls, function (el) { return el.textContent; });
    var spans = window.BibleHighlight.computeSpans(words);
    spans.forEach(function (style, idx) {
      if (!style || !wordEls[idx]) return;
      wordEls[idx].classList.add('keyword-color', 'keyword-underline');
      wordEls[idx].style.setProperty('--keyword-color', style.color);
      wordEls[idx].style.setProperty('--keyword-background', style.backgroundColor);
    });
  }

  function formatClock(seconds) {
    var h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
  }

  // English references are linked by BibleRefs.linkify on the numbers only
  // ("Daniel <2:3>", as Thompson's lists need); here the book name goes into
  // the first link too, as in the lesson ("<Daniel 2:3>").
  function englishRefs(text) {
    return window.BibleRefs.linkify(text).replace(
      /((?:[1-3]\s?)?[A-Z][a-z]{1,13}\.?\s+)<a href="#" class="ref" (data-ref="[\d.]+")>/g,
      '<a href="#" class="ref" $2>$1');
  }

  function renderLine(container, source, line, isMatched) {
    var p = document.createElement('p');
    p.id = 'study-line-' + source.id + '-' + line;
    p.className = 'mb-1' + (isMatched ? ' matched-reference-line' : '');
    p.style.whiteSpace = 'pre-wrap';
    if (source.lines[line]) {
      p.innerHTML = source.language === 'por'
        ? window.BibleRefs.linkifyPortuguese(source.lines[line])
        : source.language === 'spa'
          ? window.BibleRefs.linkifySpanish(source.lines[line])
          : englishRefs(source.lines[line]);
      // YouTube videos open at the moment on YouTube; other platforms
      // (AudioVerse, Amara, Internet Archive…) open the audio or video file at it;
      // without a playable file (3ABN) the line links to the transcript page
      var timed = source.youtube || source.media;
      if (timed && Array.isArray(timed.starts) && Number.isInteger(timed.starts[line])) {
        var seconds = timed.starts[line];
        var stamp = document.createElement('a');
        stamp.className = 'video-timestamp';
        stamp.href = source.youtube
          ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(source.youtube.videoId) + '&t=' + seconds + 's'
          : timed.media ? timed.media + '#t=' + seconds : timed.url;
        stamp.target = '_blank';
        stamp.rel = 'noopener';
        // library-media.js plays it in a small player of this page (ctrl/shift-click: the link)
        stamp.dataset.seconds = String(seconds);
        stamp.dataset.title = source.title || '';
        if (source.youtube) stamp.dataset.videoId = source.youtube.videoId;
        else if (timed.media) { stamp.dataset.media = timed.media; stamp.dataset.mediaType = timed.mediaType || ''; }
        else if (timed.url) stamp.dataset.url = timed.url;
        stamp.title = source.youtube ? 'Abrir o vídeo neste momento' : !timed.media ? 'Abrir a página original' : 'Ouvir a partir deste momento' +
          (timed.approximate ? ' (momento aproximado: a transcrição não tem tempos)' : '');
        stamp.textContent = '▶ ' + (timed.approximate ? '≈ ' : '') + formatClock(seconds);
        p.insertBefore(document.createTextNode(' '), p.firstChild);
        p.insertBefore(stamp, p.firstChild);
      }
      // articles from a website: the first line of each one links to its page
      var article = Array.isArray(source.articles) && source.articles.find(function (item) { return item.start === line; });
      if (article && /^https:\/\//.test(article.url)) {
        var origin = document.createElement('a');
        origin.href = article.url;
        origin.target = '_blank';
        origin.rel = 'noopener noreferrer';
        origin.className = 'ms-2 small';
        origin.textContent = 'Ler no site ↗';
        p.appendChild(origin);
      }
      marks.commentary(p, ['study', source.id, line].join('.'));
      applyKeywordHighlights(p);
    } else {
      p.innerHTML = '&nbsp;';
    }
    container.appendChild(p);
  }

  function updateBookTranslation() {
    // The local translator only has the English–Portuguese model.
    var supported = data && data.language === 'eng';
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

  async function translateCurrentSectionFallback(source, signal) {
    if (!window.LocalTranslation || typeof window.LocalTranslation.translateText !== 'function') {
      throw new Error('A tradução automática requer o servidor local no computador.');
    }
    var idx = Number(section.value) || 0;
    var sec = source.sections[idx];
    var start = sec ? sec.start : 0;
    var end = idx + 1 < source.sections.length ? source.sections[idx + 1].start : source.lines.length;
    var sectionText = source.lines.slice(start, end).filter(function (l) { return !isPageNote(l); }).join('\n').trim();
    if (!sectionText) throw new Error('Esta secção não tem texto para traduzir.');
    var clipped = sectionText.slice(0, 12000);
    var translated = await window.LocalTranslation.translateText(clipped, signal);
    if (sectionText.length > 12000) {
      translated += '\n\n[Nota: No telemóvel a tradução automática traduz até 12 000 caracteres do capítulo atual.]';
    }
    return translated;
  }

  function translateWholeBook() {
    if (!data || data.language !== 'eng') return;
    if (data.translatedText) {
      bookTranslationVisible = true;
      updateBookTranslation();
      bookTranslationPanel.scrollIntoView({ block: 'start' });
      return;
    }

    var source = data;
    var text = source.lines.filter(function (l) { return !isPageNote(l); }).join('\n');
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
    bookTranslationStatus.textContent = 'A traduzir localmente. O original continua disponível; a tradução aparecerá quando terminar.';
    translateWholeBookButton.disabled = true;
    fetch('translate-book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text }),
      signal: bookTranslationController.signal
    }).then(async function (response) {
      var ct = (response.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        bookTranslationStatus.textContent = 'Sem servidor local ativo — a traduzir o capítulo atual via serviço online…';
        return translateCurrentSectionFallback(source, bookTranslationController.signal);
      }
      var raw = await response.text();
      var result;
      try {
        result = JSON.parse(raw);
      } catch (e) {
        bookTranslationStatus.textContent = 'Sem servidor local ativo — a traduzir o capítulo atual via serviço online…';
        return translateCurrentSectionFallback(source, bookTranslationController.signal);
      }
      if (!response.ok) throw new Error(result.error || 'Erro HTTP ' + response.status);
      if (!result || typeof result.text !== 'string' || !result.text.trim()) {
        throw new Error('O tradutor devolveu um resultado inválido.');
      }
      return result.text;
    }).catch(function (error) {
      if (error.name !== 'AbortError' && /Failed to fetch|NetworkError|Load failed/i.test(error.message || '')) {
        bookTranslationStatus.textContent = 'Sem servidor local ativo — a traduzir o capítulo atual via serviço online…';
        return translateCurrentSectionFallback(source, bookTranslationController.signal);
      }
      throw error;
    }).then(function (translated) {
      if (current !== bookTranslationGeneration || source !== data) return;
      source.translatedText = translated;
      bookTranslationVisible = true;
      bookTranslationStatus.className = 'alert alert-info mt-2 mb-0';
      bookTranslationStatus.textContent = 'Tradução concluída. Confirme o sentido no original.';
      updateBookTranslation();
      bookTranslationPanel.scrollIntoView({ block: 'start' });
    }).catch(function (error) {
      if (current !== bookTranslationGeneration || error.name === 'AbortError') return;
      bookTranslationStatus.className = 'alert alert-danger mt-2 mb-0';
      bookTranslationStatus.textContent = 'Não foi possível traduzir: ' + error.message + ' O texto original continua disponível.';
    }).finally(function () {
      if (current !== bookTranslationGeneration) return;
      bookTranslationController = null;
      translateWholeBookButton.disabled = false;
    });
  }

  function normalizeSearch(value) {
    return String(value || '').toLocaleLowerCase('pt').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function saveReadingProgress() {
    if (!data || !data.id) return;
    try {
      var saved = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || '{}');
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
      var secIdx = Number(section.value) || 0;
      saved[data.id] = {
        section: secIdx,
        page: readerPage,
        sectionTitle: data.sections[secIdx] ? data.sections[secIdx].title : '',
        totalSections: data.sections.length,
        bookTitle: data.title,
        updatedAt: Date.now()
      };
      saved._lastBookId = data.id;
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(saved));
      renderContinueReadingCard();
    } catch (e) { /* ignore storage errors */ }
  }

  function currentJournalKey() {
    if (!data) return 'global';
    return data.id + ':' + (Number(section.value) || 0);
  }

  function loadJournalEntry() {
    if (!journalGodInput) return;
    try {
      var all = JSON.parse(window.localStorage.getItem(JOURNAL_KEY) || '{}');
      var entry = all[currentJournalKey()] || {};
      journalGodInput.value = entry.god || '';
      journalPromiseInput.value = entry.promise || '';
      journalPrayerInput.value = entry.prayer || '';
      journalStatus.textContent = entry.updatedAt ? 'Guardada em ' + new Date(entry.updatedAt).toLocaleDateString('pt-PT') + '.' : 'Guarda-se sozinha enquanto escreve.';
      document.getElementById('notebookChapter').textContent = data ? data.title + ' — ' + data.sections[Number(section.value) || 0].title : '';
      renderJournalList();
    } catch (e) {
      journalStatus.textContent = '';
    }
  }

  function saveJournalEntry() {
    if (!journalGodInput) return;
    try {
      var all = JSON.parse(window.localStorage.getItem(JOURNAL_KEY) || '{}');
      if (!all || typeof all !== 'object' || Array.isArray(all)) all = {};
      var entry = {
        god: journalGodInput.value,
        promise: journalPromiseInput.value,
        prayer: journalPrayerInput.value,
        bookTitle: data ? data.title : '',
        sectionTitle: data ? data.sections[Number(section.value) || 0].title : '',
        updatedAt: Date.now()
      };
      // an emptied note leaves the notebook
      if ((entry.god + entry.promise + entry.prayer).trim()) all[currentJournalKey()] = entry;
      else delete all[currentJournalKey()];
      window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(all));
      journalStatus.textContent = 'Guardado.';
      updateNotebookCount();
    } catch (e) {
      journalStatus.textContent = 'Não foi possível guardar a nota: ' + e.message;
    }
  }

  function readJournal() {
    try { return JSON.parse(window.localStorage.getItem(JOURNAL_KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function updateNotebookCount() {
    var n = readTreasures().length + Object.keys(readJournal()).length;
    document.getElementById('notebookCount').textContent = n ? '(' + n + ')' : '';
  }

  // one saved thing: where it is from, its text, and what can be done with it
  function notebookRow(title, text, onOpen, onRemove) {
    var row = document.createElement('div');
    row.className = 'border-bottom pb-2 mb-2';
    var head = document.createElement('strong');
    head.className = 'small d-block';
    head.textContent = title;
    var body = document.createElement('p');
    body.className = 'small mb-1';
    body.style.whiteSpace = 'pre-wrap';
    body.textContent = text;
    var actions = document.createElement('div');
    actions.className = 'd-flex gap-3';
    function action(label, extra, run) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-link btn-sm p-0 ' + extra;
      b.textContent = label;
      b.addEventListener('click', function () { run(b); });
      actions.appendChild(b);
    }
    action('Abrir', '', onOpen);
    if (navigator.clipboard) action('Copiar', '', function (b) {
      navigator.clipboard.writeText('«' + text + '» — ' + title).then(function () { b.textContent = 'Copiado'; });
    });
    action('Remover', 'text-danger', onRemove);
    row.append(head, body, actions);
    return row;
  }

  function openSaved(bookId, lineOf) {
    var catItem = catalogue.find(function (c) { return c.id === bookId; });
    if (!catItem) { journalStatus.textContent = 'Este livro é de outra coleção: abra-a para chegar lá.'; return; }
    fetchBook(catItem).then(function (loaded) {
      notebookPanel.hide();
      openContext(loaded, lineOf(loaded));
    });
  }

  function renderJournalList() {
    var list = document.getElementById('journalList');
    var all = readJournal(), current = currentJournalKey();
    var keys = Object.keys(all).filter(function (k) { return k !== current; })
      .sort(function (a, b) { return all[b].updatedAt - all[a].updatedAt; });
    list.replaceChildren();
    updateNotebookCount();
    if (!keys.length) {
      var empty = document.createElement('p');
      empty.className = 'small text-secondary';
      empty.textContent = 'O que anotar noutros capítulos aparece aqui.';
      list.appendChild(empty);
      return;
    }
    keys.forEach(function (key) {
      var entry = all[key], cut = key.lastIndexOf(':'), bookId = key.slice(0, cut), index = Number(key.slice(cut + 1)) || 0;
      // notes written before titles were saved
      var cat = catalogue.find(function (c) { return c.id === bookId; });
      var title = (entry.bookTitle || (cat ? cat.title : bookId)) + ' — ' + (entry.sectionTitle || 'capítulo ' + (index + 1));
      var text = [entry.god, entry.promise, entry.prayer].filter(function (t) { return t && t.trim(); }).join('\n');
      list.appendChild(notebookRow(title, text, function () {
        openSaved(bookId, function (loaded) { return loaded.sections[index].start; });
      }, function () {
        if (!window.confirm('Apagar esta nota?')) return;
        var latest = readJournal();
        delete latest[key];
        window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(latest));
        renderJournalList();
      }));
    });
  }

  function readTreasures() {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(TREASURES_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeTreasures(items) {
    try {
      window.localStorage.setItem(TREASURES_KEY, JSON.stringify(items));
    } catch (e) { /* ignore storage errors */ }
  }

  function toggleTreasure(entry) {
    var items = readTreasures();
    var idx = items.findIndex(function (t) { return t.key === entry.key; });
    if (idx >= 0) items.splice(idx, 1);
    else items.unshift(entry);
    writeTreasures(items);
    renderTreasures();
    updateChapterTreasureButton();
  }

  function hasTreasure(key) {
    return readTreasures().some(function (t) { return t.key === key; });
  }

  function updateChapterTreasureButton() {
    if (!saveChapterTreasureBtn || !data) return;
    var secIdx = Number(section.value) || 0;
    var key = data.id + ':sec:' + secIdx;
    var saved = hasTreasure(key);
    saveChapterTreasureBtn.classList.toggle('btn-warning', saved);
    saveChapterTreasureBtn.classList.toggle('btn-outline-warning', !saved);
    saveChapterTreasureBtn.textContent = saved ? '★ Tesouro guardado' : 'Guardar nos Tesouros';
  }

  function renderTreasures() {
    if (!treasuresList || !treasuresCount) return;
    var items = readTreasures();
    treasuresCount.textContent = String(items.length);
    treasuresList.replaceChildren();
    updateNotebookCount();
    if (!items.length) {
      var empty = document.createElement('p');
      empty.className = 'small text-secondary';
      empty.textContent = 'Selecione uma frase no texto e toque em «Guardar frase».';
      treasuresList.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      treasuresList.appendChild(notebookRow(item.bookTitle + ' — ' + item.sectionTitle, item.excerpt, function () {
        openSaved(item.bookId, function () { return item.line; });
      }, function () { toggleTreasure(item); }));
    });
  }

  function renderContinueReadingCard() {
    var summaryEl = document.getElementById('continueReadingSummary');
    var barWrap = document.getElementById('continueReadingProgressWrap');
    var barEl = document.getElementById('continueReadingProgressBar');
    var btnEl = document.getElementById('continueReadingBtn');
    if (!summaryEl || !prophecy) return;
    try {
      var saved = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || '{}');
      var lastId = saved._lastBookId;
      var entry = lastId && saved[lastId];
      if (!entry || !catalogue.some(function (c) { return c.id === lastId; })) return;
      var pct = entry.totalSections ? Math.round(((entry.section + 1) / entry.totalSections) * 100) : 0;
      summaryEl.textContent = (entry.bookTitle || lastId) + ' · ' + (entry.sectionTitle || ('Cap. ' + (entry.section + 1))) +
        ' (' + (entry.section + 1) + '/' + (entry.totalSections || '?') + ')';
      barWrap.classList.remove('d-none');
      barEl.style.width = pct + '%';
      btnEl.classList.remove('d-none');
      btnEl.onclick = function () {
        selectBook(lastId);
        mode = 'reader';
        loadBook();
      };
    } catch (e) { /* ignore */ }
  }

  function initProphecyHub() {
    var hub = document.getElementById('prophecyHub');
    if (!hub || !prophecy || params.get('studyBook')) return;
    hub.classList.remove('d-none');

    var now = new Date();
    var dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    var quote = DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];
    document.getElementById('dailyQuoteText').textContent = quote.text;
    document.getElementById('dailyQuoteSource').textContent = quote.source;
    document.getElementById('dailyQuoteOpenBtn').addEventListener('click', function () {
      if (catalogue.some(function (c) { return c.id === quote.bookId; })) {
        selectBook(quote.bookId);
        mode = 'reader';
        loadBook();
      }
    });

    var axesList = document.getElementById('prophecyAxesList');
    axesList.replaceChildren();
    PROPHECY_AXES.forEach(function (axis) {
      var col = document.createElement('div');
      col.className = 'col-12 col-md-4';
      var box = document.createElement('div');
      box.className = 'border rounded p-2 h-100';
      var heading = document.createElement('div');
      heading.className = 'small fw-semibold mb-2';
      heading.textContent = axis.title;
      box.appendChild(heading);
      var btnGroup = document.createElement('div');
      btnGroup.className = 'd-flex flex-wrap gap-1';
      axis.books.forEach(function (bookId) {
        var cat = catalogue.find(function (c) { return c.id === bookId; });
        if (!cat) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-outline-secondary btn-sm py-0 px-2';
        b.textContent = cat.title;
        b.addEventListener('click', function () {
          selectBook(cat.id);
          mode = 'reader';
          loadBook();
        });
        btnGroup.appendChild(b);
      });
      box.appendChild(btnGroup);
      col.appendChild(box);
      axesList.appendChild(col);
    });

    var themesList = document.getElementById('prophecyThemesList');
    themesList.replaceChildren();
    PROPHECY_THEMES.forEach(function (theme) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline-primary btn-sm';
      btn.textContent = theme.label;
      btn.addEventListener('click', function () {
        textSearchScope.value = 'all';
        textSearchInput.value = theme.query;
        resultPage = 0;
        mode = 'search';
        loadBook();
      });
      themesList.appendChild(btn);
    });

    renderContinueReadingCard();
  }

  function stopAudioReading() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    audioSpeaking = false;
    if (audioReadBtn) {
      audioReadBtn.textContent = 'Ouvir leitura';
      audioReadBtn.setAttribute('aria-pressed', 'false');
    }
  }

  function toggleAudioReading() {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') {
      status.className = 'alert alert-warning';
      status.textContent = 'A síntese de voz não está disponível neste navegador.';
      return;
    }
    if (audioSpeaking) {
      stopAudioReading();
      return;
    }
    var paragraphs = Array.prototype.map.call(content.querySelectorAll('p'), function (p) {
      return p.textContent.trim();
    }).filter(Boolean).join('. ');
    if (!paragraphs) return;
    window.speechSynthesis.cancel();
    var utter = new SpeechSynthesisUtterance(paragraphs);
    utter.lang = { por: 'pt-PT', spa: 'es-ES' }[data && data.language] || 'en-US';
    utter.rate = 0.95;
    utter.onend = stopAudioReading;
    utter.onerror = stopAudioReading;
    audioSpeaking = true;
    audioReadBtn.textContent = 'Parar áudio';
    audioReadBtn.setAttribute('aria-pressed', 'true');
    window.speechSynthesis.speak(utter);
  }

  // a section with nothing to read (a part divider: only its title): the reader goes past it
  function isDivider(index) {
    var item = data.sections[index];
    var end = index + 1 < data.sections.length ? data.sections[index + 1].start : data.lines.length;
    for (var n = item.start; n < end; n++) {
      var text = String(data.lines[n] || '').trim();
      if (text && !isPageNote(text) && !isBylineLine(data, n) && !sameTitle(text, item.title)) return false;
    }
    return true;
  }

  // a book never read opens at its first chapter, not at the title page (which stays in the contents)
  function openFirstChapter() {
    var first = data.sections.findIndex(function (item) { return /^(cap[ií]tulo|chapter)\s+(1|i|um|one)(?![\wÀ-ÿ])/i.test(item.title.trim()); });
    if (first > 0) section.value = String(first);
  }

  function restoreReadingProgress(bookId) {
    try {
      var saved = JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || '{}');
      var entry = saved && saved[bookId];
      if (!data || !Array.isArray(data.sections)) return false;
      if (!entry || (!Number(entry.section) && !Number(entry.page))) {
        openFirstChapter();
        return false;
      }
      var secIdx = Math.max(0, Math.min(data.sections.length - 1, Number(entry.section) || 0));
      section.value = String(secIdx);
      var start = data.sections[secIdx].start;
      var end = secIdx + 1 < data.sections.length ? data.sections[secIdx + 1].start : data.lines.length;
      var maxPage = Math.max(0, Math.ceil((end - start) / pageSize) - 1);
      readerPage = Math.max(0, Math.min(maxPage, Number(entry.page) || 0));
      return true;
    } catch (e) {
      return false;
    }
  }

  function renderToc() {
    if (!data) return;
    var query = normalizeSearch(tocFilter.value.trim());
    var activeIdx = Number(section.value);
    var matches = 0;
    data.sections.forEach(function (item, idx) {
      var matchesQuery = !query || normalizeSearch(item.title).indexOf(query) !== -1;
      if (matchesQuery) matches++;
      section.options[idx].hidden = !matchesQuery && idx !== activeIdx;
    });
    tocStatus.textContent = !query ? '' : matches + ' de ' + data.sections.length + ' capítulos ou secções' +
      (section.options[activeIdx] && !normalizeSearch(data.sections[activeIdx].title).includes(query)
        ? ' · a secção atual permanece visível' : '') + '.';
    renderTocList(activeIdx);
  }

  function renderTocList(activeIdx) {
    var list = document.getElementById('tocList');
    var keep = list.scrollTop;
    list.replaceChildren();
    data.sections.forEach(function (item, idx) {
      if (section.options[idx].hidden) return;
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'toc-item' + (/^(Se[cç][aã]o|Parte)\s+\d+/i.test(item.title) ? ' toc-part' : '');
      if (idx === activeIdx) row.setAttribute('aria-current', 'true');
      row.textContent = item.title;
      row.addEventListener('click', function () {
        section.value = String(idx);
        section.dispatchEvent(new Event('change'));
        document.getElementById('studyHeading').scrollIntoView({ block: 'nearest' });
      });
      list.appendChild(row);
    });
    list.scrollTop = keep;
    // the current chapter in sight, without moving the page
    var current = list.querySelector('[aria-current]');
    if (current && (current.offsetTop < list.scrollTop || current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight)) {
      list.scrollTop = current.offsetTop - list.clientHeight / 3;
    }
  }

  function sameTitle(line, title) {
    return normalizeSearch(String(line).trim()) === normalizeSearch(String(title).trim());
  }

  function filterBooks() {
    var query = normalizeSearch(bookFilter.value.trim());
    var matches = 0;
    Array.prototype.forEach.call(book.querySelectorAll('optgroup'), function (group) {
      var visible = 0;
      Array.prototype.forEach.call(group.children, function (item) {
        var matchesQuery = !query || normalizeSearch(item.textContent).indexOf(query) !== -1;
        if (matchesQuery) matches++;
        item.hidden = !matchesQuery && item.value !== book.value;
        if (!item.hidden) visible++;
      });
      group.hidden = !visible;
    });
    bookFilterStatus.textContent = matches + ' de ' + catalogue.length + ' livros' +
      (query ? ' · o livro atual permanece visível' : '') + '.';
  }

  function selectBook(id) {
    if (prophecy || sabbath) {
      bookFilter.value = '';
      filterBooks();
    }
    book.value = id;
  }

  // reading a chosen book: one line (book and «Menu») above the text; the rest is behind the menu
  var bookChosen = params.has('studyBook') && !params.get('ferramenta');
  var menuBtn = document.getElementById('readerMenuBtn');
  menuBtn.addEventListener('click', function () {
    menuBtn.setAttribute('aria-expanded', String(document.body.classList.toggle('lib-menu')));
  });
  book.addEventListener('change', function () { bookChosen = true; });

  function switchMode(next) {
    mode = next;
    var reading = mode === 'reader';
    document.body.classList.toggle('lib-compact', reading && bookChosen);
    var refMode = mode === 'reference';
    var searching = mode === 'search';
    readerMode.className = 'btn ' + (reading ? 'btn-primary' : 'btn-outline-primary');
    referenceMode.className = 'btn ' + (refMode ? 'btn-primary' : 'btn-outline-primary');
    searchMode.className = 'btn ' + (searching ? 'btn-primary' : 'btn-outline-primary');
    readerMode.setAttribute('aria-pressed', String(reading));
    referenceMode.setAttribute('aria-pressed', String(refMode));
    searchMode.setAttribute('aria-pressed', String(searching));
    document.getElementById('readerControls').classList.toggle('d-none', !reading);
    document.getElementById('referenceControls').classList.toggle('d-none', !refMode);
    document.getElementById('searchControls').classList.toggle('d-none', !searching);
    document.getElementById('selectedVerse').classList.toggle('d-none', !refMode || !data);
    readerBottomNav.classList.toggle('d-none', !reading || !data);
    readerBottomNav.classList.toggle('d-flex', reading && !!data);
    render();
  }

  function populateSections() {
    section.replaceChildren();
    data.sections.forEach(function (item, i) { option(section, i, item.title); });
    section.selectedIndex = 0;
    tocFilter.value = '';
    section.disabled = false;
    renderToc();
  }

  function openContext(source, line) {
    data = source;
    selectBook(source.id);
    populateSections();
    var index = sectionForLine(source, line);
    section.value = String(index);
    readerPage = Math.floor((line - data.sections[index].start) / pageSize);
    saveReadingProgress();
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
    if (collection) state.set('collection', collection);
    var url = new URL(destination, location.href);
    url.searchParams.set('studyReturn', state.toString());
    link.href = url.href;
  }

  function renderMatchCard(match) {
    var source = match.source, line = match.line;
    var cardKey = source.id + ':' + line;
    var expansion = contextExpansion[cardKey] || { before: 0, after: 0 };
    var block = document.createElement('div');
    block.className = 'border-bottom mb-3 pb-2';
    var title = document.createElement('strong');
    title.className = 'd-block mb-1';
    title.textContent = source.title + (source.ocr ? ' (OCR)' : '') + ' — ' + source.sections[sectionForLine(source, line)].title;
    block.appendChild(title);

    var ctx = excerptContext(source, line, expansion.before, expansion.after);
    if (ctx.hasMoreBefore) {
      var topActions = document.createElement('div');
      topActions.className = 'mb-1';
      var moreBefore = document.createElement('button');
      moreBefore.type = 'button';
      moreBefore.className = 'btn btn-link btn-sm p-0 text-secondary';
      moreBefore.textContent = '+ Parágrafo anterior';
      moreBefore.addEventListener('click', function () {
        contextExpansion[cardKey] = { before: expansion.before + 2, after: expansion.after };
        render();
      });
      topActions.appendChild(moreBefore);
      block.appendChild(topActions);
    }

    ctx.lines.forEach(function (excerptLine) {
      renderLine(block, source, excerptLine, excerptLine === line);
      addLineTranslation(block, source, excerptLine);
    });

    var bottomActions = document.createElement('div');
    bottomActions.className = 'd-flex flex-wrap gap-3 align-items-center mt-1';
    if (ctx.hasMoreAfter) {
      var moreAfter = document.createElement('button');
      moreAfter.type = 'button';
      moreAfter.className = 'btn btn-link btn-sm p-0 text-secondary';
      moreAfter.textContent = '+ Parágrafo seguinte';
      moreAfter.addEventListener('click', function () {
        contextExpansion[cardKey] = { before: expansion.before, after: expansion.after + 2 };
        render();
      });
      bottomActions.appendChild(moreAfter);
    }
    var link = document.createElement('button');
    link.type = 'button';
    link.className = 'btn btn-link btn-sm p-0';
    link.textContent = 'Ler no contexto';
    link.addEventListener('click', function () { openContext(source, line); });
    bottomActions.appendChild(link);
    var treasureKey = source.id + ':line:' + line;
    var treasureBtn = document.createElement('button');
    treasureBtn.type = 'button';
    treasureBtn.className = 'btn btn-link btn-sm p-0 text-warning';
    treasureBtn.textContent = hasTreasure(treasureKey) ? '★ Tesouro guardado' : '☆ Guardar nos Tesouros';
    treasureBtn.addEventListener('click', function () {
      toggleTreasure({
        key: treasureKey,
        bookId: source.id,
        bookTitle: source.title,
        sectionTitle: source.sections[sectionForLine(source, line)].title,
        line: line,
        excerpt: (source.lines[line] || '').slice(0, 220)
      });
      treasureBtn.textContent = hasTreasure(treasureKey) ? '★ Tesouro guardado' : '☆ Guardar nos Tesouros';
    });
    bottomActions.appendChild(treasureBtn);
    block.appendChild(bottomActions);
    content.appendChild(block);
  }

  function addLineTranslation(container, source, lineIndex) {
    if (source.language === 'eng') {
      translator.add(container, source.lines[lineIndex], function (paragraph) {
        marks.commentary(paragraph, ['study-pt', source.id, lineIndex].join('.'));
      });
    }
  }

  // ---------- reading like the Sabbath School lesson ----------
  //
  // Header (collection · book · chapter, title, byline with the article's
  // site) and, under every paragraph, the Bible texts about it: the verses
  // it cites first, then those the lesson's engine finds (SabbathStudy).
  var PARA_PREFS_KEY = 'studyLibrary.paragraphBible.v1';
  var paraRun = 0;
  var citedCache = { source: null, lines: null };

  function paraPrefs() {
    try { return JSON.parse(localStorage.getItem(PARA_PREFS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveParaPrefs(prefs) {
    try { localStorage.setItem(PARA_PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  }

  function citedByLine(source) {
    if (citedCache.source === source) return citedCache.lines;
    var lines = Object.create(null);
    Object.keys(source.references || {}).forEach(function (key) {
      var n = key.split('.').map(Number);
      if (n.length < 3 || n.some(isNaN)) return;
      (source.references[key] || []).forEach(function (line) {
        (lines[line] || (lines[line] = [])).push([n[0], n[1], n[2]]);
      });
    });
    citedCache = { source: source, lines: lines };
    return lines;
  }

  function articleAt(source, line) {
    return Array.isArray(source.articles) ? source.articles.find(function (item) { return item.start === line; }) : null;
  }

  // the first line of an article from a website is its byline (author · date) or its title
  // A line that is a heading inside the text ("CHAPTER XI", "BOOK FIRST.",
  // "THE THIRD BOOK ON INWARD CONSOLATION", "Chapter 3 — The Law"): shown as a
  // subheading, without the Bible verses box (it is not a paragraph).
  var HEADING_WORD = /^(?:chapter|book|part|section|lesson|study|canto|cap[ií]tulo|parte|livro|li[cç][aã]o|sec[cç][aã]o|estudo|libro|lecci[oó]n)\s+(?:[ivxlcdm]+|\d+|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|one|two|three|primeir[oa]|segund[oa]|terceir[oa])\b/i;
  function isHeadingLine(text) {
    var t = String(text || '').trim();
    if (!t || t.length > 100 || t.split(/\s+/).length > 14) return false;
    if (HEADING_WORD.test(t)) return true;
    if (/[,;]$/.test(t)) return false;
    var letters = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
    var upper = letters.replace(/[^A-ZÀ-Þ]/g, '').length;
    return letters.length >= 4 && upper / letters.length > 0.8;
  }

  function isBylineLine(source, line) {
    var article = articleAt(source, line);
    if (!article) return false;
    var text = String(source.lines[line] || '').trim();
    var byline = [article.author, article.date].filter(Boolean).join(' · ');
    var section = source.sections.find(function (item) { return item.start === line; });
    return text === byline || (section && text === section.title.trim());
  }

  function prettyDate(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
    if (!m) return text;
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function readerHeader(index, start) {
    var eyebrow = document.getElementById('studyEyebrow');
    var meta = document.getElementById('studyMeta');
    var heading = document.getElementById('studyHeading');
    var collectionName = document.getElementById('studyPageTitle').textContent;
    eyebrow.textContent = collectionName + ' · Capítulo ' + (index + 1) + ' de ' + data.sections.length;
    eyebrow.classList.remove('d-none');
    heading.className = 'h3 mb-1 study-title';
    heading.textContent = data.sections[index].title;
    meta.replaceChildren();
    var article = start >= 0 ? articleAt(data, start) : null;
    var parts = [data.title];
    if (article && article.author) parts.push(article.author);
    if (article && article.date) parts.push(prettyDate(article.date));
    meta.appendChild(document.createTextNode(parts.join(' · ')));
    if (article && /^https:\/\//.test(article.url)) {
      var link = document.createElement('a');
      link.href = article.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'ms-2';
      link.textContent = 'Ler no site ↗';
      meta.appendChild(link);
    }
    meta.classList.remove('d-none');
  }

  function plainHeader() {
    document.getElementById('studyEyebrow').classList.add('d-none');
    document.getElementById('studyMeta').classList.add('d-none');
    document.getElementById('studyHeading').className = 'h5';
    content.classList.remove('study-reader');
  }

  function paragraphBible(items) {
    var bar = document.getElementById('paraBibleBar');
    var run = ++paraRun;
    bar.replaceChildren();
    bar.classList.remove('d-none');
    var prefs = paraPrefs();
    var on = prefs.on !== false;
    var study = window.SabbathStudy;
    var row = document.createElement('div');
    row.className = 'd-flex flex-wrap align-items-center gap-3';
    function switchEl(id, label, checked, onChange) {
      var wrap = document.createElement('div');
      wrap.className = 'form-check form-switch m-0';
      var input = document.createElement('input');
      input.className = 'form-check-input';
      input.type = 'checkbox';
      input.id = id;
      input.checked = checked;
      input.addEventListener('change', function () { onChange(input.checked); });
      var l = document.createElement('label');
      l.className = 'form-check-label small fw-semibold';
      l.htmlFor = id;
      l.textContent = label;
      wrap.appendChild(input);
      wrap.appendChild(l);
      return wrap;
    }
    row.appendChild(switchEl('paraBibleOn', 'Textos bíblicos para cada parágrafo', on, function (checked) {
      var p = paraPrefs(); p.on = checked; saveParaPrefs(p); render();
    }));
    row.appendChild(switchEl('paraBibleOpen', 'mostrar abertos', !!prefs.open, function (checked) {
      var p = paraPrefs(); p.open = checked; saveParaPrefs(p);
      Array.prototype.forEach.call(content.querySelectorAll('details.ss-para-bible'), function (d) { d.open = checked; });
    }));
    row.appendChild(switchEl('paraKeywords', 'destacar palavras-chave', !!prefs.keywords, function (checked) {
      var p = paraPrefs(); p.keywords = checked; saveParaPrefs(p); render();
    }));
    bar.appendChild(row);
    var status = document.createElement('div');
    status.className = 'mt-1';
    if (!on || !study) {
      status.innerHTML = '<span class="small text-secondary">' + (study ? 'Ligue para ver, debaixo de cada parágrafo, os textos da Bíblia que cita e os que o fundamentam.' :
        'A pesquisa bíblica não está disponível nesta página.') + '</span>';
      bar.appendChild(status);
      return;
    }
    bar.appendChild(study.weightsEditor(function () { render(); }));
    bar.appendChild(status);
    var language = data.language;
    study.annotateParagraphs(items.map(function (it) {
      // the engine compares Portuguese words: in other languages it reads the
      // (Portuguese) text of the verses the paragraph cites instead
      var cited = it.cited.slice(0, 40);
      // short lines (captions, credits) only show the verses they cite
      var text = language === 'por' ? (it.text.split(/\s+/).length >= 8 ? it.text : '') : cited.slice(0, 6).map(function (c) {
        var book = window.BIBLE_PT[c[0]];
        return (book && book.chapters[c[1] - 1] && book.chapters[c[1] - 1][c[2] - 1]) || '';
      }).join(' ');
      // the paragraph itself goes to the server's meaning search (any language)
      return { node: it.node, text: text, cited: cited, original: language !== 'por' && it.text.split(/\s+/).length >= 8 ? it.text : '' };
    }), {
      status: status, open: !!prefs.open, limit: 6, language: language === 'por' ? 'por' : language === 'spa' ? 'spa' : 'eng', book: data.id || '',
      isCurrent: function () { return run === paraRun && mode === 'reader'; }
    }).catch(function () {
      status.innerHTML = '<span class="small text-danger">Não foi possível preparar a pesquisa bíblica.</span>';
    });
  }

  // Videos and audios: "this channel" / "every channel" ask the server (library-media.js)
  // and the Bible selectors offer every verse, not only those cited by the selected video
  function mediaScope() { return youtube && (scope.value === 'all' || scope.value === 'everything') ? scope.value : ''; }
  // only the verses the videos / posts of the scope cite (/youtube-refs)
  // "só vídeo" + "só os vídeos do YouTube" ticked: leave out the other platforms' videos
  function onlyYoutubeOn() {
    var box = document.getElementById('youtubeOnly');
    return !social && document.getElementById('youtubeType').value === 'video' && !!box && box.checked;
  }
  function fetchMediaRefs() {
    var query = 'group=' + (social ? 'social' : '') + '&type=' + encodeURIComponent(document.getElementById('youtubeType').value) +
      (onlyYoutubeOn() ? '&platform=youtube' : '');
    if (mediaScope() === 'all' && youtubeChannel.value !== window.MEDIA_ALL_ORIGINS) query += '&channel=' + encodeURIComponent(youtubeChannel.value);
    return fetch('youtube-refs?' + query, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (result) { return treeFromKeys(result.refs || []); });
  }
  function treeFromKeys(keys) {
    var tree = Object.create(null);
    keys.forEach(function (key) {
      var m = /^(\d+)\.(\d+)\.(\d+)$/.exec(key);
      var bible = m && window.BIBLE_PT[Number(m[1])];
      var chapter = bible && bible.chapters[Number(m[2]) - 1];
      if (!chapter || Number(m[3]) < 1 || Number(m[3]) > chapter.length) return;
      if (!tree[m[1]]) tree[m[1]] = Object.create(null);
      if (!tree[m[1]][m[2]]) tree[m[1]][m[2]] = [];
      tree[m[1]][m[2]].push(Number(m[3]));
    });
    Object.keys(tree).forEach(function (b) {
      Object.keys(tree[b]).forEach(function (c) { tree[b][c].sort(function (x, y) { return x - y; }); });
    });
    return tree;
  }
  // "Estudar o versículo ao lado": the study of the verse (text, original, references, themes, dictionaries,
  // commentary, videos, social networks, the library collections) in a side panel, as in biblia.html,
  // for every collection. It follows the verse selected here; references opened inside it stack ("Voltar").
  var studyVerseHere = document.getElementById('studyVerseHere');
  var studyPanelElement = document.getElementById('libStudyPanel');
  var studyPanel = null, studyStack = [], studyFollow = '';
  function versesOf(bi, c) { return window.BIBLE_PT[bi].chapters[c - 1]; }
  function studyLinks(p) {
    var at = 'book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart;
    var ids = window.COMMENTARY_BOOK_IDS || {};
    return {
      explorer: 'crossrefs.html?' + at + '&toChapter=' + p.chapterEnd + '&toVerse=' + p.verseEnd + '&sources=all',
      commentary: ids[p.bookIdx] ? 'commentary.html?book=' + ids[p.bookIdx] + '&chapter=' + p.chapter + '&verse=' + p.verseStart : '',
      practice: window.BibleMemoList ? window.BibleMemoList.practiceUrl(p.bookIdx, p.chapter, p.verseStart) : 'index.html?' + at
    };
  }
  function libraryPracticeSource() {
    var params = new URLSearchParams(window.location.search);
    var id = params.get('studyBook');
    return id ? { collection: params.get('collection') || 'study', id: id } : null;
  }

  // "Prática livre" buttons of the study tabs: written here, in the panel; the link inside opens the full page
  if (window.SabbathStudy && window.SabbathStudy.setPractice) {
    window.SabbathStudy.setPractice(function (passages, button, origin) {
      var source = origin || libraryPracticeSource();
      var openFull = function () { return window.FreePracticeLink.openPassages(passages, 'Biblioteca', source); };
      if (button && window.InlinePractice) {
        return window.InlinePractice.toggle(button, window.FreePracticeLink.verseLines(passages), { openFull: openFull, source: source });
      }
      return openFull();
    });
  }
  // the buttons above the tabs, as in biblia.html: explorer, free practice written here, practice page, memorize
  function toolGroups(look, extra, practice) {
    var box = document.createElement('div');
    box.className = 'd-flex flex-column gap-2 mb-3';
    var top = document.createElement('div');
    top.className = 'd-flex flex-wrap gap-1';
    top.append.apply(top, [look].concat(extra));
    var low = document.createElement('div');
    low.className = 'd-flex flex-wrap align-items-center gap-1';
    var label = document.createElement('span');
    label.className = 'small text-body-secondary me-1';
    label.textContent = 'Praticar';
    low.append.apply(low, [label].concat(practice));
    box.append(top, low);
    return box;
  }

  function studyQuickTools(p) {
    var links = studyLinks(p);
    function iconed(node, icon, label) {
      var i = document.createElement('i');
      i.className = 'bi ' + icon;
      i.setAttribute('aria-hidden', 'true');
      node.replaceChildren(i, document.createTextNode(' ' + label));
      return node;
    }
    function anchor(label, href, icon, cls) {
      var a = document.createElement('a');
      a.className = cls || 'btn btn-outline-secondary btn-sm';
      a.href = href;
      return iconed(a, icon, label);
    }
    var free = iconed(document.createElement('button'), 'bi-pencil-square', 'Prática livre');
    free.className = 'btn btn-outline-success btn-sm free-practice-btn';
    free.type = 'button';
    free.setAttribute('aria-expanded', 'false');
    if (window.InlinePractice) window.InlinePractice.mark(free, window.FreePracticeLink.verseLines([p]));
    free.addEventListener('click', function () {
      var lines = window.FreePracticeLink.verseLines([p]);
      var source = libraryPracticeSource();
      var openFull = function () { return window.FreePracticeLink.openPassages([p], 'Biblioteca', source); };
      if (window.InlinePractice) window.InlinePractice.toggle(free, lines, { openFull: openFull, source: source }); else openFull();
    });
    var memo = document.createElement('button');
    memo.type = 'button';
    var last = p.verseEnd, key = window.BibleMemoList.makeKey(p.bookIdx, p.chapter, p.verseStart, last);
    function refreshMemo() {
      var saved = window.BibleMemoList.has(key);
      memo.className = 'btn btn-sm ' + (saved ? 'btn-warning' : 'btn-outline-warning');
      iconed(memo, saved ? 'bi-star-fill' : 'bi-star', saved ? 'Na lista de memorização' : 'Memorizar');
      memo.setAttribute('aria-pressed', String(saved));
    }
    memo.addEventListener('click', function () {
      window.BibleMemoList.toggle({ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, verseEnd: last,
        reference: window.BIBLE_PT[p.bookIdx].name + ' ' + p.chapter + ':' + p.verseStart + (last !== p.verseStart ? '-' + last : ''),
        source: 'study-books', context: 'Biblioteca' });
      refreshMemo();
    });
    refreshMemo();
    return toolGroups(anchor('Explorador (todas as fontes)', links.explorer, 'bi-diagram-3-fill', 'btn btn-primary btn-sm'), [],
      [memo, anchor('Treinar', links.practice, 'bi-pencil'), free]);
  }
  function renderStudyPanel() {
    var p = studyStack[studyStack.length - 1];
    var name = window.BIBLE_PT[p.bookIdx].name + ' ' + p.chapter + ':' + p.verseStart + (p.verseEnd !== p.verseStart ? '-' + p.verseEnd : '');
    document.getElementById('libStudyTitle').textContent = name;
    document.getElementById('libStudyBack').classList.toggle('d-none', studyStack.length < 2);
    document.getElementById('libStudyNav').classList.toggle('d-none', studyStack.length > 1 || p.verseStart !== p.verseEnd);
    document.getElementById('libStudyPrev').disabled = p.verseStart <= 1;
    document.getElementById('libStudyNext').disabled = p.verseEnd >= versesOf(p.bookIdx, p.chapter).length;
    var body = document.getElementById('libStudyBody');
    body.replaceChildren();
    var deep = document.createElement('div');
    deep.className = 'ss-deep';
    body.append(studyQuickTools(p), deep);
    window.SabbathStudy.renderPassage(deep, p, { links: studyLinks(p) });
    body.scrollTop = 0;
  }
  function openStudyPanel(p, nested) {
    if (!window.SabbathStudy || !window.bootstrap) return;
    if (!nested) studyStack = [];
    studyStack.push(p);
    renderStudyPanel();
    notebookPanel.hide();
    if (!studyPanel) studyPanel = window.bootstrap.Offcanvas.getOrCreateInstance(studyPanelElement);
    studyPanel.show();
  }
  function updateInlineStudy(bi, c, v) {
    studyVerseHere.classList.toggle('d-none', !window.SabbathStudy || !window.bootstrap);
    var key = [bi, c, v].join('.');
    var open = studyPanelElement.classList.contains('show');
    studyVerseHere.setAttribute('aria-expanded', String(open));
    // the panel follows the verse chosen on the page (unless a reference was opened inside it)
    if (open && studyStack.length < 2 && key !== studyFollow) {
      studyStack = [{ bookIdx: bi, chapter: c, verseStart: v, chapterEnd: c, verseEnd: v }];
      renderStudyPanel();
    }
    studyFollow = key;
  }
  studyVerseHere.addEventListener('click', function () {
    if (!bibleBook.value || !bibleChapter.value || !bibleVerse.value) return;
    var bi = Number(bibleBook.value), c = Number(bibleChapter.value), v = Number(bibleVerse.value);
    if (studyPanelElement.classList.contains('show') && studyStack.length === 1 &&
        studyStack[0].bookIdx === bi && studyStack[0].chapter === c && studyStack[0].verseStart === v) { studyPanel.hide(); return; }
    studyFollow = [bi, c, v].join('.');
    openStudyPanel({ bookIdx: bi, chapter: c, verseStart: v, chapterEnd: c, verseEnd: v }, false);
  });
  document.getElementById('libStudyBack').addEventListener('click', function () {
    if (studyStack.length > 1) { studyStack.pop(); renderStudyPanel(); }
  });
  function turnStudyVerse(step) {
    var p = studyStack[0], last = versesOf(p.bookIdx, p.chapter).length, v = Math.max(1, Math.min(last, p.verseStart + step));
    studyStack = [{ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: v, chapterEnd: p.chapter, verseEnd: v }];
    renderStudyPanel();
  }
  document.getElementById('libStudyPrev').addEventListener('click', function () { turnStudyVerse(-1); });
  document.getElementById('libStudyNext').addEventListener('click', function () { turnStudyVerse(1); });
  studyPanelElement.addEventListener('show.bs.offcanvas', function () { studyVerseHere.setAttribute('aria-expanded', 'true'); document.body.classList.add('lib-study-open'); });
  studyPanelElement.addEventListener('hidden.bs.offcanvas', function () { studyVerseHere.setAttribute('aria-expanded', 'false'); document.body.classList.remove('lib-study-open'); });
  // a reference clicked inside the panel opens on top of it
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[data-passage], a[data-ref]');
    if (!link || !studyPanelElement.contains(link) || !window.SabbathStudy) return;
    var p = window.SabbathStudy.passageFromKey(link.dataset.passage) || window.SabbathStudy.passageFromRef(link.dataset.ref);
    if (!p) return;
    event.preventDefault();
    event.stopPropagation();
    openStudyPanel(p, true);
  }, true);

  // Free practice of the paragraphs on screen: the same editor as the Bible's, fed with this book's text
  // (a one-book dataset: «Título cap:parágrafo», the chapter being the section, the paragraph its place in it).
  function bookPractice(bar, source, sectionIndex, lineNumbers) {
    bar.replaceChildren();
    var inPractice = window.InlinePractice;
    if (!inPractice) return;
    var start = source.sections[sectionIndex].start;
    var name = String(source.title || '').replace(/[^A-Za-zÀ-ÿ ]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Livro';
    var paragraphs = [];
    var lines = [];
    lineNumbers.forEach(function (n) {
      var text = String(source.lines[n] || '').replace(/\s+/g, ' ').trim();
      if (text.split(' ').length < 4 || /^Página do PDF \d+$/.test(text)) return;
      paragraphs[n - start] = text;
      lines.push(name + ' ' + (sectionIndex + 1) + ':' + (n - start + 1));
    });
    if (!lines.length) return;
    var chapters = [];
    chapters[sectionIndex] = Array.from(paragraphs, function (text) { return text || ''; });
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn-outline-primary btn-sm';
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Prática livre desta parte (' + lines.length + (lines.length === 1 ? ' parágrafo' : ' parágrafos') + ')';
    button.title = 'Escrever de memória os parágrafos desta parte, um por linha (Tab completa as palavras)';
    var options = { dataset: [{ name: name, chapters: chapters }], unit: ['parágrafo', 'parágrafos'] };
    button.addEventListener('click', function () { inPractice.toggle(button, lines, options); });
    bar.appendChild(button);
    inPractice.mark(button, lines, options.dataset);
  }

  function render() {
    if (!data) return;
    paraRun++;
    document.getElementById('paraBibleBar').classList.add('d-none');
    plainHeader();
    stopAudioReading();
    translator.reset();
    marks.reset();
    updateBookTranslation();
    loadJournalEntry();
    updateChapterTreasureButton();
    memoStatus.classList.add('d-none');
    content.replaceChildren();
    status.classList.add('d-none');
    var warning = document.getElementById('studyOcrWarning');
    var ocrSources = (mode === 'reader' ? [data] : searchBooks).filter(function (source) { return source.ocr; });
    warning.classList.toggle('d-none', !ocrSources.length);
    if (ocrSources.length) {
      warning.textContent = 'Os livros assinalados como OCR foram extraídos de capturas: podem conter erros, texto em falta e referências não reconhecidas. Não garantem o livro completo.';
    }
    var heading = document.getElementById('studyHeading');
    var pager = document.getElementById('resultPager');
    if (mode === 'reader') {
      pager.classList.add('d-none');
      var index = Number(section.value);
      if (readerPage === 0 && isDivider(index)) {
        // forwards, unless we came back from the chapter after it
        var step = shownSection === index + 1 && index > 0 ? -1 : 1;
        var next = index;
        while (data.sections[next + step] && isDivider(next)) next += step;
        if (!isDivider(next)) {
          index = next;
          section.value = String(index);
        }
      }
      shownSection = index;
      var start = data.sections[index].start;
      var end = index + 1 < data.sections.length ? data.sections[index + 1].start : data.lines.length;
      var count = Math.max(1, Math.ceil((end - start) / pageSize));
      var from = start + readerPage * pageSize;
      readerHeader(index, readerPage === 0 ? start : -1);
      // the divider skipped before this chapter is named above it
      if (index > 0 && isDivider(index - 1)) document.getElementById('studyEyebrow').textContent += ' · ' + data.sections[index - 1].title;
      content.classList.add('study-reader');
      content.lang = data.language === 'eng' ? 'en' : 'pt'; // for hyphenation
      var items = [];
      var practiceBar = document.createElement('div');
      practiceBar.className = 'mb-3';
      content.appendChild(practiceBar);
      var practiceLines = [];
      var lineRefs = citedByLine(data);
      for (var n = from; n < Math.min(from + pageSize, end); n++) {
        if (readerPage === 0 && n === start && isBylineLine(data, n)) continue; // shown under the title
        if (!String(data.lines[n] || '').trim() || isPageNote(data.lines[n])) continue;
        // the chapter's own title at its start is already the heading above
        if (readerPage === 0 && !items.length && sameTitle(data.lines[n], data.sections[index].title)) continue;
        var block = document.createElement('div');
        var subheading = isHeadingLine(data.lines[n]) && !(lineRefs[n] || []).length;
        block.className = subheading ? 'study-block study-subheading' : 'study-block';
        content.appendChild(block);
        renderLine(block, data, n);
        var translation = document.createElement('div');
        block.appendChild(translation);
        addLineTranslation(translation, data, n);
        if (!subheading) {
          items.push({ node: translation, para: block.firstChild, text: data.lines[n], cited: lineRefs[n] || [] });
          practiceLines.push(n);
        }
      }
      bookPractice(practiceBar, data, index, practiceLines);
      paragraphBible(items);
      saveReadingProgress();
      renderToc();
      document.getElementById('readerPosition').textContent = (count > 1 ? 'Parte ' + (readerPage + 1) + ' de ' + count + ' · ' : '') +
        'Cap. ' + (index + 1) + '/' + data.sections.length;
      // with one part the arrows move by chapter; with several, the chapter jumps are shown beside them
      document.getElementById('readerLayout').classList.toggle('one-part', count === 1);
      ['readerPrevious', 'bottomReaderPrevious'].forEach(function (id) { document.getElementById(id).textContent = count === 1 ? '‹ Anterior' : 'Parte anterior'; });
      ['readerNext', 'bottomReaderNext'].forEach(function (id) { document.getElementById(id).textContent = count === 1 ? 'Seguinte ›' : 'Parte seguinte'; });
      document.getElementById('readerPrevious').disabled = index === 0 && readerPage === 0;
      document.getElementById('readerNext').disabled = index >= data.sections.length - 1 && readerPage >= count - 1;
      chapterPrevious.disabled = index === 0;
      chapterNext.disabled = index >= data.sections.length - 1;
      document.getElementById('bottomReaderPosition').textContent = document.getElementById('readerPosition').textContent;
      ['ChapterPrevious', 'ReaderPrevious', 'ReaderNext', 'ChapterNext'].forEach(function (name) {
        var topId = name.charAt(0).toLowerCase() + name.slice(1);
        document.getElementById('bottom' + name).disabled = document.getElementById(topId).disabled;
      });
      translator.start();
      return;
    }

    if (mode === 'search') {
      document.getElementById('selectedVerse').classList.add('d-none');
      var queryText = textSearchInput.value.trim();
      var normalizedQuery = normalizeSearch(queryText);
      if (!normalizedQuery || normalizedQuery.length < 2) {
        heading.textContent = 'Pesquisa no texto';
        pager.classList.add('d-none');
        status.className = 'alert alert-info';
        status.textContent = 'Escreva pelo menos 2 caracteres para pesquisar nos livros.';
        return;
      }
      var targets = textSearchScope.value === 'all' ? searchBooks : [data];
      var textMatches = [];
      targets.forEach(function (source) {
        for (var i = 0; i < source.lines.length; i++) {
          var lineText = source.lines[i];
          if (lineText && !isPageNote(lineText) && normalizeSearch(lineText).indexOf(normalizedQuery) !== -1) {
            textMatches.push({ source: source, line: i });
          }
        }
      });
      heading.textContent = 'Resultados para «' + queryText + '» (' + textMatches.length + ')';
      if (!textMatches.length) {
        status.className = 'alert alert-info';
        status.textContent = 'Não foram encontradas ocorrências para esta pesquisa.';
        pager.classList.add('d-none');
        return;
      }
      var textResultCount = Math.ceil(textMatches.length / resultSize);
      resultPage = Math.min(resultPage, textResultCount - 1);
      textMatches.slice(resultPage * resultSize, (resultPage + 1) * resultSize).forEach(renderMatchCard);
      pager.classList.toggle('d-none', textResultCount <= 1);
      document.getElementById('resultPosition').textContent = 'Página ' + (resultPage + 1) + ' de ' + textResultCount;
      document.getElementById('resultPrevious').disabled = resultPage === 0;
      document.getElementById('resultNext').disabled = resultPage >= textResultCount - 1;
      translator.start();
      return;
    }

    var selectedVerse = document.getElementById('selectedVerse');
    if (!bibleBook.value || !bibleChapter.value || !bibleVerse.value) {
      selectedVerse.classList.add('d-none');
      heading.textContent = (music || poetry) ? 'Passagens com referências ou sugestões' : 'Passagens com referências reconhecidas';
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
    document.getElementById('themesStudyVerse').href = 'tcr-chain.html?book=' + bi + '&chapter=' + c + '&verse=' + v;
    var crossrefsLink = document.getElementById('crossrefsStudyVerse');
    crossrefsLink.dataset.destination = 'crossrefs.html?book=' + bi + '&chapter=' + c + '&verse=' + v;
    setReturnLink(crossrefsLink, crossrefsLink.dataset.destination);
    var commentaryLink = document.getElementById('commentaryStudyVerse');
    commentaryLink.classList.toggle('d-none', !window.COMMENTARY_BOOK_IDS[bi]);
    if (window.COMMENTARY_BOOK_IDS[bi]) {
      commentaryLink.dataset.destination = 'commentary.html?book=' + window.COMMENTARY_BOOK_IDS[bi] + '&chapter=' + c + '&verse=' + v;
      setReturnLink(commentaryLink, commentaryLink.dataset.destination);
    }
    updateInlineStudy(bi, c, v);
    if (mediaScope()) {
      heading.textContent = 'Vídeos e áudios que citam ' + window.BIBLE_PT[bi].name + ' ' + c + ':' + v;
      pager.classList.add('d-none');
      window.LibraryMedia.showVerse([bi, c, v].join('.'), {
        channel: mediaScope() === 'all' ? youtubeChannel.value : '', allOrigins: youtubeChannel.value === window.MEDIA_ALL_ORIGINS,
        type: document.getElementById('youtubeType').value, youtubeOnly: onlyYoutubeOn()
      }, content, status);
      return;
    }
    var key = [bi, c, v].join('.');
    var allMatches = [];
    var booksWithMatches = Object.create(null);
    searchBooks.forEach(function (source) {
      var linesForVerse = source.references[key] || [];
      if (linesForVerse.length) booksWithMatches[source.id] = source.title;
      linesForVerse.forEach(function (line) {
        allMatches.push({ source: source, line: line });
      });
    });

    var previousFilter = resultBookFilter.value;
    resultBookFilter.replaceChildren();
    option(resultBookFilter, 'all', 'Todos os livros com resultados (' + Object.keys(booksWithMatches).length + ')');
    Object.keys(booksWithMatches).forEach(function (id) {
      option(resultBookFilter, id, booksWithMatches[id]);
    });
    resultBookFilter.value = booksWithMatches[previousFilter] ? previousFilter : 'all';

    var matches = allMatches.filter(function (match) {
      return resultBookFilter.value === 'all' || match.source.id === resultBookFilter.value;
    });
    if (dedupeChapterCheck && dedupeChapterCheck.checked) {
      var seenChapters = Object.create(null);
      matches = matches.filter(function (match) {
        var chapterKey = match.source.id + ':' + sectionForLine(match.source, match.line);
        if (seenChapters[chapterKey]) return false;
        seenChapters[chapterKey] = true;
        return true;
      });
    }

    var isFocus = focusModeCheck && focusModeCheck.checked;
    currentFocusCount = isFocus ? matches.length : 0;
    heading.textContent = ((music || poetry) ? 'Passagens com referências ou sugestões (' : 'Passagens com referências reconhecidas (') + matches.length +
      (matches.length !== allMatches.length ? ' de ' + allMatches.length : '') + ')';
    if (!matches.length) {
      status.className = 'alert alert-info';
      status.textContent = (music || poetry)
        ? 'Não foram encontradas referências ou sugestões para este versículo.'
        : 'Não foram encontradas referências explícitas reconhecidas para este versículo.';
      pager.classList.add('d-none');
      return;
    }

    var selected;
    var pageTotal;
    var activePage;
    if (isFocus) {
      focusIndex = Math.max(0, Math.min(matches.length - 1, focusIndex));
      selected = [matches[focusIndex]];
      pageTotal = matches.length;
      activePage = focusIndex;
    } else {
      pageTotal = Math.ceil(matches.length / resultSize);
      resultPage = Math.min(resultPage, pageTotal - 1);
      selected = matches.slice(resultPage * resultSize, (resultPage + 1) * resultSize);
      activePage = resultPage;
    }

    selected.forEach(renderMatchCard);
    pager.classList.toggle('d-none', pageTotal <= 1);
    document.getElementById('resultPrevious').textContent = isFocus ? 'Passagem anterior' : 'Resultados anteriores';
    document.getElementById('resultNext').textContent = isFocus ? 'Passagem seguinte' : 'Resultados seguintes';
    document.getElementById('resultPosition').textContent = (isFocus ? 'Passagem ' : 'Página ') + (activePage + 1) + ' de ' + pageTotal;
    document.getElementById('resultPrevious').disabled = activePage === 0;
    document.getElementById('resultNext').disabled = activePage >= pageTotal - 1;
    translator.start();
  }

  // One folder per collection (study-book-paths.js); files not yet moved are
  // still found at the old flat location.
  function fetchStudyJson(item) {
    var legacy = 'data/study-books/' + encodeURIComponent(item.id) + '.json';
    var url = window.StudyBookPaths ? window.StudyBookPaths.path(item.id, item) : legacy;
    return fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (response.status === 404 && url !== legacy) return fetch(legacy, { cache: 'no-cache' });
      return response;
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    });
  }

  function validateStudyBook(loaded, item) {
    if (loaded.version !== 1 || loaded.id !== item.id || !Array.isArray(loaded.lines) ||
        !Array.isArray(loaded.sections) || !loaded.sections.length || !loaded.references ||
        (loaded.ocr && !Array.isArray(loaded.ocr.emptyPages)) ||
        (loaded.pdf && !Array.isArray(loaded.pdf.emptyPages))) {
      throw new Error('dados inválidos');
    }
    window.StudyReferenceOptions.build(loaded.references, window.BIBLE_PT, loaded.lines.length);
    return loaded;
  }

  function fetchBook(item) {
    if (loadedBooks[item.id]) return Promise.resolve(loadedBooks[item.id]);
    return fetchStudyJson(item).then(function (loaded) {
        loadedBooks[item.id] = window.StudyPageNumbers.clean(validateStudyBook(loaded, item));
        return loadedBooks[item.id];
      }).catch(function (error) {
        throw new Error('Não foi possível carregar «' + item.title + '»: ' + error.message + '. Consulte o README.');
      });
  }

  async function exportCatalog(endpoint, fallback) {
    var response = await fetch(endpoint, { cache: 'no-store' });
    if (response.status === 404 && fallback) {
      response = await fetch(fallback, { cache: 'no-store' });
      if (!response.ok) throw new Error('Catálogo ' + endpoint + ': HTTP ' + response.status);
      var payload = await response.json();
      if (!payload || payload.version !== 1 || !Array.isArray(payload.books)) {
        throw new Error('Catálogo ' + endpoint + ' inválido.');
      }
      return payload.books;
    }
    if (!response.ok) throw new Error('Catálogo ' + endpoint + ': HTTP ' + response.status);
    var items = await response.json();
    if (!Array.isArray(items)) throw new Error('Catálogo ' + endpoint + ' inválido.');
    return items;
  }

  async function exportVerse() {
    var bookIndex = Number(exportBibleBook.value);
    var chapter = Number(exportBibleChapter.value);
    var chapterMode = exportBibleVerse.value === 'chapter';
    var verseNumber = chapterMode ? null : Number(exportBibleVerse.value);
    var reference = window.BIBLE_PT[bookIndex].name + ' ' + chapter + (chapterMode ? '' : ':' + verseNumber);
    var referenceKey = chapterMode
      ? window.BIBLE_PT[bookIndex].chapters[chapter - 1].map(function (_, index) {
        return [bookIndex, chapter, index + 1].join('.');
      })
      : [bookIndex, chapter, verseNumber].join('.');
    var controls = [exportButton, exportBibleBook, exportBibleChapter, exportBibleVerse];
    controls.forEach(function (control) { control.disabled = true; });
    exportStatus.className = 'form-text mb-0';
    exportStatus.textContent = 'A carregar os catálogos…';
    try {
      var catalogs = await Promise.all([
        exportCatalog('resource-books'),
        exportCatalog('dissertations'),
        exportCatalog('magazines'),
        exportCatalog('sabbath-lessons', 'data/study-books/sabbath.json')
      ]);
      var sources = [];
      var seen = Object.create(null);
      function add(item, label, collectionParam, pattern) {
        if (!item || typeof item.id !== 'string' || !pattern.test(item.id) ||
            typeof item.title !== 'string' || seen[item.id]) {
          throw new Error('Entrada inválida ou duplicada no catálogo: ' + (item && item.id));
        }
        seen[item.id] = true;
        sources.push(Object.assign({}, item, {
          exportCollection: label, exportCollectionParam: collectionParam
        }));
      }
      window.STUDY_BOOKS.forEach(function (item) {
        var isProphecy = item.collection === 'prophecy';
        add(item, isProphecy ? 'Espírito de Profecia' : 'Livros de estudo',
          isProphecy ? 'prophecy' : '', /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      });
      [
        ['Livros de estudo', '', /^resource-book-202[1-7]$/],
        ['Dissertações', 'dissertation', /^dissertation-[a-z0-9]+(?:-[a-z0-9]+)*$/],
        ['Revistas', 'magazine', /^magazine-[a-z0-9]+(?:-[a-z0-9]+)*$/],
        ['Arquivo da Escola Sabatina', 'sabbath', /^sabbath-[a-z0-9]+(?:-[a-z0-9]+)*$/]
      ].forEach(function (group, index) {
        catalogs[index].forEach(function (item) { add(item, group[0], group[1], group[2]); });
      });
      var results = await window.StudyVerseExport.collect(sources, referenceKey, async function (item) {
        var source = loadedBooks[item.id] || validateStudyBook(await fetchStudyJson(item), item);
        if (typeof source.title !== 'string' || !source.lines.every(function (line) { return typeof line === 'string'; }) ||
            source.sections.some(function (part, index) {
              return !part || typeof part.title !== 'string' || !Number.isInteger(part.start) ||
                part.start < 0 || part.start >= source.lines.length ||
                (index > 0 && part.start < source.sections[index - 1].start);
            })) {
          throw new Error('linhas ou secções inválidas');
        }
        return source;
      }, function (source, line) {
        var context = excerptContext(source, line, 0, 0);
        return { section: sectionForLine(source, line), lines: context.lines };
      }, function (completed, total) {
        exportStatus.textContent = 'A pesquisar ' + completed + ' de ' + total + ' fontes…';
      });
      var text = window.StudyVerseExport.format(reference, results, location.href, chapterMode);
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'referencias-' + bookIndex + '-' + chapter + (chapterMode ? '' : '-' + verseNumber) + '.txt';
      link.click();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      exportStatus.textContent = 'Exportação concluída: ' + results.length + ' ocorrências em ' + sources.length + ' fontes.';
    } catch (error) {
      exportStatus.className = 'text-danger mb-0';
      exportStatus.textContent = 'A exportação não foi concluída: ' + error.message;
    } finally {
      controls.forEach(function (control) { control.disabled = false; });
    }
  }

  exportButton.addEventListener('click', exportVerse);

  // Under the video/sermon select: where it comes from (platform, organisation,
  // speakers, date, licence) with a link to it on that platform.
  function showMediaOrigin() {
    var box = document.getElementById('mediaOrigin');
    var item = youtube && youtubeVideos.find(function (video) { return video.id === book.value; });
    box.replaceChildren();
    box.classList.toggle('d-none', !item);
    if (!item) return;
    var platform = item.platformName || 'YouTube';
    var parts = [platform, item.videoId ? item.channel : item.source || item.channel];
    if (item.speakers && item.speakers.length) parts.push(item.speakers.join(', '));
    if (item.date) parts.push(item.date);
    if (item.license) parts.push('licença ' + item.license);
    box.appendChild(document.createTextNode('Origem: ' + parts.join(' · ') + ' · '));
    var link = document.createElement('a');
    link.href = item.videoId ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(item.videoId) : item.url || item.media;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = item.platform === 'podcasts' ? 'Página do episódio' : 'Ver no ' + platform;
    box.appendChild(link);
    // social networks: the post itself (with its video) is shown here in the page
    var frame = social && window.LibraryMediaPlayer && window.LibraryMediaPlayer.embed(item);
    if (frame) {
      frame.className = 'mt-2 border rounded';
      box.appendChild(frame);
    }
  }

  function loadBook() {
    showMediaOrigin();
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
      ? historyView
        ? { book: historyView.bibleBook, chapter: historyView.chapter, verse: historyView.verse }
        : { book: params.has('bibleBook') ? params.get('bibleBook') : '65', chapter: params.get('chapter'), verse: params.get('verse') }
      : { book: bibleBook.value, chapter: bibleChapter.value, verse: bibleVerse.value };
    var requireMatch = firstLoad ? !!historyView || params.has('bibleBook') : !!previous.book;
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
    section.disabled = true;
    readerBottomNav.classList.add('d-none');
    readerBottomNav.classList.remove('d-flex');
    content.replaceChildren();
    status.className = 'alert alert-info';
    status.textContent = 'A carregar os livros…';
    var selectedId = book.value;
    var activeScope = mode === 'search' ? textSearchScope.value : scope.value;
    // never read thousands of transcripts at once; the verse scopes of the videos are answered by the server
    if (youtube && (mode !== 'search' || catalogue.length > 60)) activeScope = 'book';
    var requested = catalogue.filter(function (item) {
      return activeScope === 'all' || item.id === selectedId;
    });
    if (!requested.length) {
      status.className = 'alert alert-info';
      status.textContent = youtube ? 'Não há nada nesta origem com o tipo escolhido: mude o tipo ou a origem.' : 'Não há livros nesta coleção.';
      return;
    }
    var mediaRefs = mediaScope() ? fetchMediaRefs() : Promise.resolve(null);
    Promise.all([Promise.all(requested.map(fetchBook)), mediaRefs]).then(function (both) {
        var loaded = both[0];
        if (current !== requestNumber) return;
        searchBooks = loaded;
        data = loadedBooks[selectedId];
        bookTranslationVisible = !!data.translatedText;
        referenceTree = both[1] || window.StudyReferenceOptions.buildMany(searchBooks, window.BIBLE_PT);
        populateReferences(previous.book, previous.chapter, previous.verse, requireMatch);
        syncExportReference();
        populateSections();
        readerPage = 0;
        if (restoring && historyView) {
          var sectionIndex = Math.max(0, Math.min(data.sections.length - 1, historyView.section));
          section.value = String(sectionIndex);
          var sectionEnd = data.sections[sectionIndex + 1] ? data.sections[sectionIndex + 1].start : data.lines.length;
          var maxPage = Math.max(0, Math.ceil((sectionEnd - data.sections[sectionIndex].start) / pageSize) - 1);
          readerPage = Math.max(0, Math.min(maxPage, historyView.readerPage));
          tocFilter.value = historyView.tocFilter;
          focusIndex = historyView.focusIndex;
        } else if (!restoring || !params.has('bibleBook')) {
          restoreReadingProgress(selectedId);
        }
        var savedPage = params.get('resultPage');
        resultPage = restoring && historyView ? historyView.resultPage :
          restoring && /^\d+$/.test(savedPage || '') ? Number(savedPage) : 0;
        switchMode(mode);
        if (restoring && historyView) {
          resultBookFilter.value = historyView.resultBookFilter;
          focusIndex = historyView.focusIndex;
          render();
          var historyScroll = historyView.scroll;
          historyView = null;
          requestAnimationFrame(function () { window.scrollTo(0, historyScroll); });
          return;
        }
        var sourceLine = params.get('sourceLine');
        if (restoring && sourceLine !== null) {
          if (/^\d+$/.test(sourceLine) && Number(sourceLine) < data.lines.length) {
            openContext(data, Number(sourceLine));
          } else {
            status.className = 'alert alert-warning';
            status.textContent = 'A linha de origem recebida é inválida para este livro.';
          }
        }
        var savedScroll = params.get('scroll');
        if (restoring && sourceLine === null && /^\d+$/.test(savedScroll || '')) {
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
  window.addEventListener('pagehide', function () {
    if (!data) return;
    try {
      var state = Object.assign({}, history.state || {});
      state.studyLibraryView = {
        book: book.value, mode: mode, scope: scope.value, textScope: textSearchScope.value,
        text: textSearchInput.value, bibleBook: bibleBook.value, chapter: bibleChapter.value, verse: bibleVerse.value,
        section: Number(section.value), readerPage: readerPage, resultPage: resultPage, focusIndex: focusIndex,
        resultBookFilter: resultBookFilter.value, focus: focusModeCheck.checked, dedupe: dedupeChapterCheck.checked,
        highlight: highlightKeywordsCheck.checked, bookFilter: bookFilter.value, tocFilter: tocFilter.value,
        scroll: window.scrollY
      };
      history.replaceState(state, '');
    } catch (error) {
      console.warn('Não foi possível guardar a leitura no histórico.', error);
    }
  });
  ['crossrefsStudyVerse', 'commentaryStudyVerse'].forEach(function (id) {
    var link = document.getElementById(id);
    link.addEventListener('click', function () { setReturnLink(link, link.dataset.destination); });
    link.addEventListener('auxclick', function () { setReturnLink(link, link.dataset.destination); });
  });
  book.addEventListener('change', function () {
    if (prophecy) filterBooks();
    loadBook();
  });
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
  var optionsButton = document.getElementById('readerOptionsBtn');
  var readerTools = document.getElementById('readerTools');
  optionsButton.addEventListener('click', function () { readerTools.open = !readerTools.open; });
  readerTools.addEventListener('toggle', function () { optionsButton.setAttribute('aria-expanded', String(readerTools.open)); });
  referenceMode.addEventListener('click', function () { resultPage = 0; switchMode('reference'); });
  searchMode.addEventListener('click', function () { resultPage = 0; switchMode('search'); });
  tocFilter.addEventListener('input', renderToc);
  bookFilter.addEventListener('input', filterBooks);
  textSearchScope.addEventListener('change', function () { resultPage = 0; loadBook(); });
  textSearchButton.addEventListener('click', function () { resultPage = 0; render(); });
  textSearchInput.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      resultPage = 0;
      render();
    }
  });
  section.addEventListener('change', function () { readerPage = 0; render(); });
  bibleBook.addEventListener('change', function () { missingRequestedReference = false; populateChapters(); syncExportReference(); resultPage = 0; focusIndex = 0; contextExpansion = Object.create(null); render(); });
  bibleChapter.addEventListener('change', function () { missingRequestedReference = false; populateVerses(); syncExportReference(); resultPage = 0; focusIndex = 0; contextExpansion = Object.create(null); render(); });
  bibleVerse.addEventListener('change', function () { missingRequestedReference = false; syncExportReference(); resultPage = 0; focusIndex = 0; contextExpansion = Object.create(null); render(); });
  document.getElementById('readerPrevious').addEventListener('click', function () {
    if (readerPage > 0) {
      readerPage--;
    } else if (Number(section.value) > 0) {
      var prevIdx = Number(section.value) - 1;
      section.value = String(prevIdx);
      var start = data.sections[prevIdx].start;
      var end = data.sections[prevIdx + 1].start;
      readerPage = Math.max(0, Math.ceil((end - start) / pageSize) - 1);
    }
    render();
  });
  document.getElementById('readerNext').addEventListener('click', function () {
    var idx = Number(section.value);
    var start = data.sections[idx].start;
    var end = idx + 1 < data.sections.length ? data.sections[idx + 1].start : data.lines.length;
    var count = Math.max(1, Math.ceil((end - start) / pageSize));
    if (readerPage + 1 < count) {
      readerPage++;
    } else if (idx + 1 < data.sections.length) {
      section.value = String(idx + 1);
      readerPage = 0;
    }
    render();
  });
  chapterPrevious.addEventListener('click', function () {
    var idx = Number(section.value);
    if (idx > 0) {
      section.value = String(idx - 1);
      readerPage = 0;
      render();
    }
  });
  chapterNext.addEventListener('click', function () {
    var idx = Number(section.value);
    if (data && idx + 1 < data.sections.length) {
      section.value = String(idx + 1);
      readerPage = 0;
      render();
    }
  });
  ['ChapterPrevious', 'ReaderPrevious', 'ReaderNext', 'ChapterNext'].forEach(function (name) {
    document.getElementById('bottom' + name).addEventListener('click', function () {
      var topId = name.charAt(0).toLowerCase() + name.slice(1);
      document.getElementById(topId).click();
      document.getElementById('studyHeading').scrollIntoView({ block: 'start' });
    });
  });
  translateWholeBookButton.addEventListener('click', translateWholeBook);
  document.getElementById('hideBookTranslation').addEventListener('click', function () {
    bookTranslationVisible = false;
    updateBookTranslation();
  });
  document.getElementById('resultPrevious').addEventListener('click', function () {
    if (focusModeCheck && focusModeCheck.checked && mode === 'reference') {
      if (focusIndex > 0) focusIndex--;
    } else {
      resultPage--;
    }
    render();
  });
  document.getElementById('resultNext').addEventListener('click', function () {
    if (focusModeCheck && focusModeCheck.checked && mode === 'reference') {
      if (focusIndex + 1 < currentFocusCount) focusIndex++;
    } else {
      resultPage++;
    }
    render();
  });
  focusModeCheck.addEventListener('change', function () { focusIndex = 0; render(); });
  dedupeChapterCheck.addEventListener('change', function () { focusIndex = 0; resultPage = 0; render(); });
  highlightKeywordsCheck.addEventListener('change', render);
  resultBookFilter.addEventListener('change', function () { focusIndex = 0; resultPage = 0; render(); });
  document.addEventListener('keydown', function (event) {
    if (mode !== 'reference' || !focusModeCheck || !focusModeCheck.checked) return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' ||
        (event.target && event.target.isContentEditable)) return;
    if (event.key === 'ArrowLeft' && focusIndex > 0) {
      event.preventDefault();
      focusIndex--;
      render();
    } else if (event.key === 'ArrowRight' && focusIndex + 1 < currentFocusCount) {
      event.preventDefault();
      focusIndex++;
      render();
    }
  });
  if (meditationModeBtn) {
    var savedMeditation = window.localStorage.getItem(MEDITATION_KEY) === 'true';
    if (savedMeditation) {
      document.body.classList.add('meditation-mode');
      meditationModeBtn.setAttribute('aria-pressed', 'true');
      meditationModeBtn.textContent = 'Sair do Modo Meditação';
    }
    meditationModeBtn.addEventListener('click', function () {
      var active = document.body.classList.toggle('meditation-mode');
      meditationModeBtn.setAttribute('aria-pressed', String(active));
      meditationModeBtn.textContent = active ? 'Sair do Modo Meditação' : 'Modo Meditação';
      try { window.localStorage.setItem(MEDITATION_KEY, String(active)); } catch (e) { /* ignore */ }
    });
  }
  var meditationExit = document.getElementById('meditationExit');
  if (meditationExit && meditationModeBtn) {
    meditationExit.addEventListener('click', function () { meditationModeBtn.click(); });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && document.body.classList.contains('meditation-mode')) meditationModeBtn.click();
    });
  }
  if (audioReadBtn) audioReadBtn.addEventListener('click', toggleAudioReading);
  if (saveChapterTreasureBtn) {
    saveChapterTreasureBtn.addEventListener('click', function () {
      if (!data) return;
      var secIdx = Number(section.value) || 0;
      var sec = data.sections[secIdx];
      var line = sec ? sec.start : 0;
      toggleTreasure({
        key: data.id + ':sec:' + secIdx,
        bookId: data.id,
        bookTitle: data.title,
        sectionTitle: sec ? sec.title : 'Secção',
        line: line,
        excerpt: (data.lines[line] || data.lines[line + 1] || '').slice(0, 220)
      });
    });
  }
  [journalGodInput, journalPromiseInput, journalPrayerInput].forEach(function (el) {
    if (el) el.addEventListener('input', saveJournalEntry);
  });
  renderTreasures();
  function showTool(tool) {
    if (tool === 'meditacao' && !document.body.classList.contains('meditation-mode')) meditationModeBtn.click();
    var ids = { versiculo: 'referenceControls', texto: 'searchControls', exportar: 'exportVerseReferences',
      temas: 'prophecyHub', letras: 'licensedMusic' };
    if (tool === 'diario' || tool === 'tesouros') return openNotebook(false);
    var target = document.getElementById(ids[tool] || '');
    if (!target) return;
    if (target.tagName === 'DETAILS') target.open = true;
    // once the book is in, otherwise the text arriving above would move the target away
    var tries = 0;
    var timer = setInterval(function () {
      if (++tries < 40 && !content.childElementCount) return;
      clearInterval(timer);
      target.scrollIntoView({ block: 'start' });
    }, 250);
  }
  var catalogEndpoint = sabbath ? 'sabbath-lessons' : magazine ? 'magazines' : dissertation ? 'dissertations' : literature ? 'literature' : youtube ? 'youtube' : (poetry || music) ? 'poetry' : 'resource-books';
  // Older service workers cached this dynamic endpoint despite no-store.
  var clearOldYoutubeCache = youtube && window.caches ? caches.keys().then(function (names) {
    return Promise.all(names.filter(function (name) { return name.indexOf('biblia-app-') === 0; }).map(function (name) {
      return caches.open(name).then(function (cache) { return cache.delete(catalogEndpoint, { ignoreSearch: true }); });
    }));
  }) : Promise.resolve();
  clearOldYoutubeCache.then(function () {
    return fetch(catalogEndpoint, { cache: 'no-store' });
  }).then(function (response) {
    if (sabbath && response.status === 404) {
      return fetch('data/study-books/sabbath.json', { cache: 'no-store' }).then(function (fallback) {
        if (!fallback.ok) throw new Error('HTTP ' + fallback.status);
        return fallback.json().then(function (payload) {
          return payload && Array.isArray(payload.books) ? payload.books : [];
        });
      });
    }
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }).then(function (localBooks) {
    if (!Array.isArray(localBooks)) throw new Error('Catálogo inválido.');
    if (youtube) localBooks = localBooks.filter(function (item) { return isSocialItem(item) === social; });
    if (!music) return localBooks;
    return fetch('data/study-books/music.json', { cache: 'no-store' }).then(function (response) {
      if (!response.ok) throw new Error('Catálogo de músicas: HTTP ' + response.status);
      return response.json();
    }).then(function (musicCatalog) {
      if (!musicCatalog || musicCatalog.version !== 1 || !Array.isArray(musicCatalog.books)) {
        throw new Error('Catálogo de músicas inválido.');
      }
      return localBooks.concat(musicCatalog.books);
    });
  }).then(function (localBooks) {
    var idPattern = sabbath ? /^sabbath-[a-z0-9]+(?:-[a-z0-9]+)*$/ : youtube ? /^(?:youtube|media)-[a-z0-9]+(?:-[a-z0-9]+)*$/ : (poetry || music) ? /^(?:poetry|music)-[a-z0-9]+(?:-[a-z0-9]+)*$/ : magazine ? /^magazine-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
      dissertation ? /^dissertation-[a-z0-9]+(?:-[a-z0-9]+)*$/ : literature ? /^literature-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
      /^resource-book-202[1-7]$/;
    localBooks.forEach(function (item) {
      if (!item || !idPattern.test(item.id) ||
          typeof item.title !== 'string' || !['eng', 'por', 'spa'].includes(item.language)) {
        throw new Error('Entrada inválida no catálogo local.');
      }
    });
    if (poetry || music) {
      localBooks = localBooks.filter(function (item) {
        var isSong = /^music-/.test(item.id) || songBooks.indexOf(item.id) !== -1;
        return music ? isSong : !isSong;
      });
    }
    if (youtube) {
      youtubeVideos = localBooks;
      localBooks = [];
    }
    if (!prophecy) catalogue = catalogue.concat(localBooks);
    if (localOnly && !catalogue.length && !youtubeVideos.length) {
      status.className = 'alert alert-info';
      status.textContent = magazine
        ? 'Ainda não há revistas importadas. Descarregue os PDFs para uma pasta e execute: python import_magazine_pdfs.py <pasta> --magazine "Elders\' Digest" --language eng'
        : sabbath
          ? 'Ainda não há lições da Escola Sabatina importadas.'
        : youtube
          ? 'Ainda não há vídeos importados. Para juntar as transcrições já descarregadas (data/youtube/transcripts) execute: python3 scripts/import_youtube_transcripts.py — ou, para importar diretamente dos canais: python3 scripts/import_youtube_channel.py --channels data/youtube/channels.txt'
          : music
            ? 'Ainda não há letras de músicas importadas.'
          : poetry
            ? 'Ainda não há poesia importada. Execute: python import_poetry.py'
            : literature
              ? 'Ainda não há livros de literatura cristã. Execute: PYTHONPATH=scripts .venv/bin/python scripts/import_literature.py (e ponha os seus EPUB/PDF em ~/Transferências/literatura-crista)'
              : 'Ainda não há dissertações importadas.';
      return;
    }
    if (youtube) {
      var typeSelect = document.getElementById('youtubeType');
      var allVideos = youtubeVideos;
      var counts, wantedType = !social && ['audio', 'video'].indexOf(localStorage.getItem('youtubeType')) !== -1 ? localStorage.getItem('youtubeType') : '';
      typeSelect.value = wantedType;
      var onlyBox = document.getElementById('youtubeOnly'), onlyField = document.getElementById('youtubeOnlyField');
      var wantedOnly = !social && localStorage.getItem('youtubeOnly') === '1';
      onlyBox.checked = wantedOnly;
      // the option shows only with "só vídeo"
      function syncOnlyField() { onlyField.classList.toggle('d-none', social || wantedType !== 'video'); }
      syncOnlyField();
      // YouTube entries carry no mediaType: they are videos (and have no platform: the other platforms name theirs)
      function ofType(item) {
        return (!wantedType || (item.mediaType || 'video') === wantedType) && !(wantedType === 'video' && wantedOnly && item.platform);
      }
      var ALL_ORIGINS = window.MEDIA_ALL_ORIGINS = '__all__';
      function inOrigin(item) { return youtubeChannel.value === ALL_ORIGINS || item.channel === youtubeChannel.value; }
      // "all the books of the origin" reads every transcript: only for a few
      function limitScope() {
        var many = catalogue.length > 60;
        var all = document.getElementById('allSearchBooks');
        all.disabled = many;
        if (many && textSearchScope.value === 'all') textSearchScope.value = 'book';
        all.textContent = many ? 'Todos os itens (só com até 60 itens: escolha um canal)' : 'Todos os livros';
        document.getElementById('allStudyBooks').textContent = 'Este canal / origem';
        if (!document.getElementById('everyChannel')) {
          var every = document.createElement('option');
          every.id = 'everyChannel';
          every.value = 'everything';
          every.textContent = 'Todos os canais';
          scope.appendChild(every);
        }
      }
      function buildChannels(preferred) {
        youtubeVideos = allVideos.filter(ofType);
        counts = Object.create(null);
        youtubeVideos.forEach(function (item) { counts[item.channel] = (counts[item.channel] || 0) + 1; });
        var channels = Object.keys(counts).sort(function (a, b) { return a.localeCompare(b, 'pt'); });
        youtubeChannel.replaceChildren();
        // one group per platform; other platforms' channels read "<Platform> · <organisation>"
        var platformOf = Object.create(null);
        youtubeVideos.forEach(function (item) { platformOf[item.channel] = item.platformName || 'YouTube'; });
        var platforms = channels.map(function (name) { return platformOf[name]; })
          .filter(function (name, i, all) { return all.indexOf(name) === i; })
          .sort(function (a, b) { return (a === 'YouTube' ? 0 : 1) - (b === 'YouTube' ? 0 : 1) || a.localeCompare(b, 'pt'); });
        platforms.forEach(function (platform) {
          var group = document.createElement('optgroup');
          var names = channels.filter(function (name) { return platformOf[name] === platform; });
          group.label = platform + ' (' + names.length + (names.length === 1 ? ' origem)' : ' origens)');
          names.forEach(function (name) {
            var label = platform !== 'YouTube' && name.indexOf(platform + ' · ') === 0 ? name.slice(platform.length + 3) : name;
            option(group, name, label + ' (' + counts[name] + (platform === 'YouTube' ? ' vídeos)' : ' transcrições)'));
          });
          youtubeChannel.appendChild(group);
        });
        var everything = document.createElement('option');
        everything.value = ALL_ORIGINS;
        everything.textContent = 'Todas as origens (' + youtubeVideos.length + ')';
        youtubeChannel.insertBefore(everything, youtubeChannel.firstChild);
        youtubeChannel.value = preferred === ALL_ORIGINS ? ALL_ORIGINS : preferred && counts[preferred] ? preferred : channels[0];
        catalogue = youtubeVideos.filter(inOrigin);
        limitScope();
      }
      var wanted = allVideos.find(function (item) { return item.id === params.get('studyBook'); });
      if (wanted && !ofType(wanted)) { wantedType = ''; typeSelect.value = ''; syncOnlyField(); }  // a link to one item always opens it
      buildChannels(wanted ? wanted.channel : params.get('channel'));
      youtubeChannel.addEventListener('change', function () {
        catalogue = youtubeVideos.filter(inOrigin);
        limitScope();
        populateBookCatalogue(catalogue);
        bookFilter.value = '';
        loadBook();
      });
      typeSelect.addEventListener('change', function () {
        wantedType = typeSelect.value;
        if (!social) localStorage.setItem('youtubeType', wantedType);
        syncOnlyField();
        buildChannels(youtubeChannel.value);
        populateBookCatalogue(catalogue);
        loadBook();
      });
      onlyBox.addEventListener('change', function () {
        wantedOnly = onlyBox.checked;
        localStorage.setItem('youtubeOnly', wantedOnly ? '1' : '0');
        buildChannels(youtubeChannel.value);
        populateBookCatalogue(catalogue);
        loadBook();
      });
    }
    function populateBookCatalogue(items) {
      book.replaceChildren();
      window.LibraryGroups.group(collection, items).forEach(function (group) {
        var optgroup = document.createElement('optgroup');
        optgroup.label = group.label + ' (' + group.items.length + ')';
        var withOrigin = youtube && youtubeChannel.value === window.MEDIA_ALL_ORIGINS;
        group.items.forEach(function (item) { option(optgroup, item.id, withOrigin ? item.title + ' · ' + item.channel : item.title); });
        book.appendChild(optgroup);
      });
    }

    populateBookCatalogue(catalogue);
    if (historyView && catalogue.some(function (item) { return item.id === historyView.book; })) {
      book.value = historyView.book;
      mode = historyView.mode;
      scope.value = historyView.scope;
      textSearchScope.value = historyView.textScope;
      textSearchInput.value = historyView.text;
      focusModeCheck.checked = historyView.focus;
      dedupeChapterCheck.checked = historyView.dedupe;
      highlightKeywordsCheck.checked = historyView.highlight;
      bookFilter.value = historyView.bookFilter;
    } else if (catalogue.some(function (item) { return item.id === params.get('studyBook'); })) {
      book.value = params.get('studyBook');
    }
    if (prophecy || sabbath || youtube) filterBooks();
    initProphecyHub();
    // ?ferramenta=…: one of the options of the app's catalogue, opened straight away
    var tool = historyView ? '' : params.get('ferramenta');
    if (tool === 'versiculo' || tool === 'exportar') mode = 'reference';
    if (tool === 'texto') mode = 'search';
    loadBook();
    if (tool) showTool(tool);
  }).catch(function (error) {
    status.className = 'alert alert-danger';
    status.textContent = 'Não foi possível carregar o catálogo local de livros: ' + error.message;
  });
})();
