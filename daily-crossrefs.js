(function () {
  'use strict';

  var STORAGE_KEY = 'bibleCrossrefsMarathon.v1';
  var PAGE_SIZE = 50;
  var records = [];
  var filteredRecords = [];
  var mastered = Object.create(null);
  var recordByKey = Object.create(null);
  var page = 0;
  var mode = 'catalog';
  var currentQuizRecord = null;
  var quizRevealed = false;
  var els = {
    status: document.getElementById('statusMessage'),
    workspace: document.getElementById('workspace'),
    datasetSummary: document.getElementById('datasetSummary'),
    progressSummary: document.getElementById('progressSummary'),
    progressBar: document.getElementById('progressBar'),
    paceSummary: document.getElementById('paceSummary'),
    resetProgress: document.getElementById('resetProgress'),
    bookFilter: document.getElementById('bookFilter'),
    chapterFilter: document.getElementById('chapterFilter'),
    search: document.getElementById('searchInput'),
    download: document.getElementById('downloadButton'),
    catalogMode: document.getElementById('catalogMode'),
    quizMode: document.getElementById('quizMode'),
    catalogPanel: document.getElementById('catalogPanel'),
    quizPanel: document.getElementById('quizPanel'),
    catalogCount: document.getElementById('catalogCount'),
    catalogList: document.getElementById('catalogList'),
    previousPage: document.getElementById('previousPage'),
    nextPage: document.getElementById('nextPage'),
    pageSummary: document.getElementById('pageSummary'),
    quizCount: document.getElementById('quizCount'),
    quizCard: document.getElementById('quizCard'),
    quizActions: document.getElementById('quizActions')
  };

  function showStatus(message, type) {
    els.status.textContent = message;
    els.status.className = 'alert alert-' + type;
  }

  function hideStatus() {
    els.status.textContent = '';
    els.status.className = 'alert d-none';
  }

  function readProgress() {
    var raw;
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.mastered)) {
        throw new Error('O conteúdo guardado não tem o formato esperado.');
      }
      parsed.mastered.forEach(function (key) {
        if (typeof key === 'string' && recordByKey[key]) mastered[key] = true;
      });
    } catch (error) {
      showStatus('Não foi possível ler o progresso guardado: ' + error.message, 'warning');
    }
  }

  function saveProgress() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        mastered: Object.keys(mastered).filter(function (key) { return mastered[key]; })
      }));
      hideStatus();
      return true;
    } catch (error) {
      showStatus('Não foi possível guardar o progresso neste navegador: ' + error.message, 'danger');
      return false;
    }
  }

  function makeButton(text, className, handler) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', handler);
    return button;
  }

  function makeReferenceCard(record, listItem) {
    var reference = document.createElement('div');
    reference.className = 'source-reference';
    reference.textContent = record.reference;
    listItem.appendChild(reference);

    if (record.text) {
      var verseText = document.createElement('p');
      verseText.className = 'source-text';
      verseText.textContent = record.text;
      listItem.appendChild(verseText);
    }

    var targets = document.createElement('div');
    targets.className = 'target-list';
    targets.textContent = record.targets.join('; ');
    listItem.appendChild(targets);

    var status = document.createElement('div');
    status.className = 'd-flex flex-wrap align-items-center gap-2 mt-2';
    var state = document.createElement('span');
    state.className = 'small ' + (mastered[record.key] ? 'text-success' : 'text-secondary');
    state.textContent = mastered[record.key] ? 'Marcada como memorizada' : 'Ainda por memorizar';
    status.appendChild(state);
    status.appendChild(makeButton(
      mastered[record.key] ? 'Rever' : 'Já sei todas',
      'btn btn-sm ' + (mastered[record.key] ? 'btn-outline-secondary' : 'btn-outline-success'),
      function () { toggleMastered(record.key); }
    ));
    listItem.appendChild(status);
  }

  function renderProgress() {
    var count = Object.keys(mastered).filter(function (key) { return mastered[key]; }).length;
    var percent = records.length ? Math.round(count * 100 / records.length) : 0;
    els.progressSummary.textContent = count.toLocaleString('pt') + ' de ' +
      records.length.toLocaleString('pt') + ' passagens de origem marcadas (' + percent + '%).';
    els.progressBar.style.width = percent + '%';
    els.progressBar.setAttribute('aria-valuenow', String(percent));
  }

  function renderCatalog() {
    var totalPages = Math.ceil(filteredRecords.length / PAGE_SIZE);
    if (page >= totalPages) page = Math.max(0, totalPages - 1);
    var start = page * PAGE_SIZE;
    var visible = filteredRecords.slice(start, start + PAGE_SIZE);
    els.catalogList.replaceChildren();
    visible.forEach(function (record) {
      var item = document.createElement('li');
      makeReferenceCard(record, item);
      els.catalogList.appendChild(item);
    });
    els.catalogCount.textContent = filteredRecords.length.toLocaleString('pt') +
      ' passagens de origem · ' + filteredRecords.reduce(function (sum, record) {
        return sum + record.targets.length;
      }, 0).toLocaleString('pt') + ' ligações neste filtro';
    els.pageSummary.textContent = totalPages
      ? 'Página ' + (page + 1) + ' de ' + totalPages
      : 'Sem resultados';
    els.previousPage.disabled = page <= 0;
    els.nextPage.disabled = page + 1 >= totalPages;
  }

  function renderQuizCard() {
    els.quizCard.replaceChildren();
    els.quizActions.replaceChildren();
    if (!currentQuizRecord) {
      var empty = document.createElement('p');
      empty.className = 'mb-0';
      empty.textContent = filteredRecords.length
        ? 'Todas as passagens deste filtro estão marcadas como memorizadas. Pode revê-las no catálogo.'
        : 'Não há passagens neste filtro.';
      els.quizCard.appendChild(empty);
      return;
    }

    var reference = document.createElement('div');
    reference.className = 'quiz-reference';
    reference.textContent = currentQuizRecord.reference;
    els.quizCard.appendChild(reference);
    if (currentQuizRecord.text) {
      var text = document.createElement('p');
      text.className = 'source-text mt-2';
      text.textContent = currentQuizRecord.text;
      els.quizCard.appendChild(text);
    }

    if (!quizRevealed) {
      els.quizCard.appendChild(makeButton('Mostrar referências cruzadas', 'btn btn-primary mt-2', function () {
        quizRevealed = true;
        renderQuizCard();
      }));
      return;
    }

    var targets = document.createElement('p');
    targets.className = 'target-list mt-3 mb-0';
    targets.textContent = currentQuizRecord.targets.join('; ');
    els.quizCard.appendChild(targets);
    els.quizActions.appendChild(makeButton('Memorizei todas', 'btn btn-success', function () {
      setMastered(currentQuizRecord.key, true);
      showNextQuiz();
    }));
    els.quizActions.appendChild(makeButton('Ainda não; rever depois', 'btn btn-outline-secondary', function () {
      showNextQuiz();
    }));
  }

  function showNextQuiz() {
    var unknown = filteredRecords.filter(function (record) { return !mastered[record.key]; });
    if (!unknown.length) {
      currentQuizRecord = null;
      els.quizCount.textContent = '0 por memorizar neste filtro';
      renderQuizCard();
      return;
    }
    var candidate = unknown[Math.floor(Math.random() * unknown.length)];
    if (unknown.length > 1 && currentQuizRecord && candidate.key === currentQuizRecord.key) {
      candidate = unknown[(unknown.indexOf(candidate) + 1) % unknown.length];
    }
    currentQuizRecord = candidate;
    quizRevealed = false;
    els.quizCount.textContent = unknown.length.toLocaleString('pt') + ' por memorizar neste filtro';
    renderQuizCard();
  }

  function setMastered(key, value) {
    if (value) mastered[key] = true;
    else delete mastered[key];
    saveProgress();
    renderProgress();
    if (mode === 'catalog') renderCatalog();
  }

  function toggleMastered(key) {
    setMastered(key, !mastered[key]);
  }

  function updateFilter() {
    filteredRecords = window.DailyCrossrefsData.filterRecords(
      records, els.bookFilter.value, els.chapterFilter.value, els.search.value
    );
    page = 0;
    renderCatalog();
    if (mode === 'quiz') showNextQuiz();
  }

  function setMode(nextMode) {
    mode = nextMode;
    var catalog = mode === 'catalog';
    els.catalogPanel.classList.toggle('d-none', !catalog);
    els.quizPanel.classList.toggle('d-none', catalog);
    els.catalogMode.className = 'btn mode-button ' + (catalog ? 'btn-primary' : 'btn-outline-primary');
    els.quizMode.className = 'btn mode-button ' + (catalog ? 'btn-outline-primary' : 'btn-primary');
    els.catalogMode.setAttribute('aria-pressed', String(catalog));
    els.quizMode.setAttribute('aria-pressed', String(!catalog));
    if (!catalog) showNextQuiz();
  }

  function populateBookFilter() {
    window.BIBLE_PT.forEach(function (book, index) {
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = book.name;
      els.bookFilter.appendChild(option);
    });
  }

  function populateChapterFilter() {
    var bookIdx = els.bookFilter.value;
    els.chapterFilter.replaceChildren();
    var allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = bookIdx === 'all' ? 'Selecione um livro' : 'Todos os capítulos';
    els.chapterFilter.appendChild(allOption);
    if (bookIdx === 'all') {
      els.chapterFilter.disabled = true;
      return;
    }

    var chapterCount = window.BIBLE_PT[Number(bookIdx)].chapters.length;
    for (var chapter = 1; chapter <= chapterCount; chapter++) {
      var option = document.createElement('option');
      option.value = String(chapter);
      option.textContent = String(chapter);
      els.chapterFilter.appendChild(option);
    }
    els.chapterFilter.disabled = false;
  }

  function exportCatalog() {
    var lines = records.map(function (record) {
      return record.reference + ' -> ' + record.targets.join('; ');
    });
    var blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'referencias-cruzadas-TSK-completas.txt';
    link.click();
    URL.revokeObjectURL(url);
    showStatus('Lista completa descarregada.', 'success');
  }

  function initialize() {
    showStatus('A carregar o índice TSK e a preparar o catálogo completo…', 'info');
    window.DataLoader.load('tsk').then(function (loaded) {
      if (!loaded) throw new Error('Não foi possível carregar os dados TSK. Verifique o servidor local e tente novamente.');
      var result = window.DailyCrossrefsData.buildRecords(window.BIBLE_PT, window.TSK_REFS);
      records = result.records;
      records.forEach(function (record) { recordByKey[record.key] = true; });
      filteredRecords = records.slice();
      readProgress();
      populateBookFilter();
      populateChapterFilter();
      els.datasetSummary.textContent = records.length.toLocaleString('pt') +
        ' passagens de origem e ' + result.totalLinks.toLocaleString('pt') + ' ligações.';
      els.paceSummary.textContent = 'Para percorrer todos os cartões em 24 horas seriam cerca de ' +
        Math.ceil(records.length / 24).toLocaleString('pt') + ' passagens por hora (sem pausas).';
      els.workspace.classList.remove('d-none');
      renderProgress();
      renderCatalog();
      if (els.status.classList.contains('alert-info')) hideStatus();
    }).catch(function (error) {
      showStatus(error.message || 'Ocorreu um erro ao preparar o catálogo.', 'danger');
    });
  }

  els.bookFilter.addEventListener('change', function () {
    populateChapterFilter();
    updateFilter();
  });
  els.chapterFilter.addEventListener('change', updateFilter);
  els.search.addEventListener('input', updateFilter);
  els.previousPage.addEventListener('click', function () {
    if (page > 0) {
      page--;
      renderCatalog();
    }
  });
  els.nextPage.addEventListener('click', function () {
    if ((page + 1) * PAGE_SIZE < filteredRecords.length) {
      page++;
      renderCatalog();
    }
  });
  els.catalogMode.addEventListener('click', function () { setMode('catalog'); });
  els.quizMode.addEventListener('click', function () { setMode('quiz'); });
  els.download.addEventListener('click', exportCatalog);
  els.resetProgress.addEventListener('click', function () {
    if (!window.confirm('Apagar todo o progresso de memorização guardado neste navegador?')) return;
    mastered = Object.create(null);
    saveProgress();
    renderProgress();
    renderCatalog();
    if (mode === 'quiz') showNextQuiz();
  });

  initialize();
})();
