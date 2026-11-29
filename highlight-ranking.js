(function () {
  'use strict';

  var PAGE_SIZE = 100;
  var records = [];
  var filteredRecords = [];
  var page = 0;
  var els = {
    status: document.getElementById('rankingStatus'),
    panel: document.getElementById('rankingPanel'),
    summary: document.getElementById('datasetSummary'),
    pace: document.getElementById('paceSummary'),
    book: document.getElementById('bookFilter'),
    chapter: document.getElementById('chapterFilter'),
    search: document.getElementById('searchInput'),
    download: document.getElementById('downloadButton'),
    count: document.getElementById('resultCount'),
    rows: document.getElementById('rankingRows'),
    previous: document.getElementById('previousPage'),
    next: document.getElementById('nextPage'),
    pageSummary: document.getElementById('pageSummary')
  };

  function showStatus(message, type) {
    els.status.className = 'alert alert-' + type;
    els.status.textContent = message;
  }

  function hideStatus() {
    els.status.className = 'alert d-none';
    els.status.textContent = '';
  }

  function populateBooks() {
    window.BIBLE_PT.forEach(function (book, index) {
      var option = document.createElement('option');
      option.value = String(index);
      option.textContent = book.name;
      els.book.appendChild(option);
    });
  }

  function populateChapters() {
    var bookIdx = els.book.value;
    els.chapter.replaceChildren();
    var allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = bookIdx === 'all' ? 'Selecione um livro' : 'Todos os capítulos';
    els.chapter.appendChild(allOption);
    if (bookIdx === 'all') {
      els.chapter.disabled = true;
      return;
    }

    var chapterCount = window.BIBLE_PT[Number(bookIdx)].chapters.length;
    for (var chapter = 1; chapter <= chapterCount; chapter++) {
      var option = document.createElement('option');
      option.value = String(chapter);
      option.textContent = String(chapter);
      els.chapter.appendChild(option);
    }
    els.chapter.disabled = false;
  }

  function appendHighlightedWords(record, container) {
    var words = record.text.split(/\s+/).filter(Boolean);
    var spans = window.BibleHighlight.computeSpans(words);
    var hasWords = false;
    spans.forEach(function (style, index) {
      if (!style) return;
      hasWords = true;
      var token = document.createElement('span');
      token.className = 'keyword-token';
      token.textContent = words[index];
      token.style.color = style.color;
      token.style.backgroundColor = style.backgroundColor;
      container.appendChild(token);
    });
    if (!hasWords) container.textContent = '—';
  }

  function render() {
    var pageCount = Math.ceil(filteredRecords.length / PAGE_SIZE);
    if (page >= pageCount) page = Math.max(0, pageCount - 1);
    var start = page * PAGE_SIZE;
    var visible = filteredRecords.slice(start, start + PAGE_SIZE);
    els.rows.replaceChildren();

    visible.forEach(function (record) {
      var row = document.createElement('tr');
      var position = document.createElement('td');
      position.className = 'ranking-position';
      position.textContent = record.rank.toLocaleString('pt');
      row.appendChild(position);

      var reference = document.createElement('td');
      var link = document.createElement('a');
      link.className = 'practice-link';
      link.href = record.href;
      link.textContent = record.reference;
      reference.appendChild(link);
      row.appendChild(reference);

      var highlighted = document.createElement('td');
      highlighted.className = 'keyword-list';
      appendHighlightedWords(record, highlighted);
      row.appendChild(highlighted);

      var divineTerms = document.createElement('td');
      divineTerms.textContent = record.divineTerms.length
        ? record.divineTerms.join(', ')
        : '—';
      row.appendChild(divineTerms);

      var count = document.createElement('td');
      count.className = 'ranking-count text-end fw-semibold';
      count.textContent = record.coloredWords.toLocaleString('pt');
      row.appendChild(count);

      var score = document.createElement('td');
      score.className = 'ranking-count text-end fw-semibold';
      score.textContent = record.score.toLocaleString('pt');
      row.appendChild(score);

      els.rows.appendChild(row);
    });

    els.count.textContent = filteredRecords.length.toLocaleString('pt') + ' versículos';
    els.pageSummary.textContent = pageCount
      ? 'Página ' + (page + 1) + ' de ' + pageCount
      : 'Sem resultados';
    els.previous.disabled = page <= 0;
    els.next.disabled = page + 1 >= pageCount;
  }

  function updateFilter() {
    filteredRecords = window.HighlightRankingData.filterRecords(
      records, els.book.value, els.chapter.value, els.search.value
    );
    page = 0;
    render();
  }

  function csvField(value) {
    return '"' + String(value).replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    var lines = [[
      'Posição', 'Versículo', 'Palavras coloridas',
      'Termos relacionados com Deus', 'Pontuação ponderada'
    ].join(';')];
    records.forEach(function (record) {
      lines.push([
        record.rank,
        csvField(record.reference),
        record.coloredWords,
        csvField(record.divineTerms.join(', ')),
        record.score
      ].join(';'));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'ranking-versiculos-palavras-coloridas.csv';
    link.click();
    URL.revokeObjectURL(url);
    showStatus('Ranking completo descarregado.', 'success');
  }

  function initialize() {
    window.setTimeout(function () {
      try {
        var result = window.HighlightRankingData.buildRecords(
          window.BIBLE_PT, window.BibleHighlight
        );
        records = result.records;
        filteredRecords = records.slice();
        populateBooks();
        populateChapters();
        var coloredVerses = records.filter(function (record) { return record.coloredWords > 0; }).length;
        els.summary.textContent = records.length.toLocaleString('pt') + ' versículos · ' +
          coloredVerses.toLocaleString('pt') + ' com palavras coloridas · ' +
          result.totalColoredWords.toLocaleString('pt') + ' palavras coloridas · ' +
          result.totalDivineOccurrences.toLocaleString('pt') + ' ocorrências dos termos de Deus · ' +
          result.totalScore.toLocaleString('pt') + ' pontos ponderados.';
        els.pace.textContent = 'Para percorrer toda a lista em 24 horas seriam cerca de ' +
          Math.ceil(records.length / 24).toLocaleString('pt') + ' versículos por hora, sem pausas.';
        els.panel.classList.remove('d-none');
        render();
        hideStatus();
      } catch (error) {
        showStatus(error.message || 'Não foi possível preparar o ranking.', 'danger');
      }
    }, 0);
  }

  els.book.addEventListener('change', function () {
    populateChapters();
    updateFilter();
  });
  els.chapter.addEventListener('change', updateFilter);
  els.search.addEventListener('input', updateFilter);
  els.previous.addEventListener('click', function () {
    if (page > 0) {
      page--;
      render();
    }
  });
  els.next.addEventListener('click', function () {
    if ((page + 1) * PAGE_SIZE < filteredRecords.length) {
      page++;
      render();
    }
  });
  els.download.addEventListener('click', downloadCsv);

  initialize();
})();
