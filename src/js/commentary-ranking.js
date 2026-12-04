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
    window.COMMENTARY_BOOK_IDS.forEach(function (id, index) {
      var option = document.createElement('option');
      option.value = id;
      option.textContent = window.BIBLE_PT[index].name;
      els.book.appendChild(option);
    });
  }

  function populateChapters() {
    var bookId = els.book.value;
    els.chapter.replaceChildren();
    var allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = bookId === 'all' ? 'Selecione um livro' : 'Todos os capítulos';
    els.chapter.appendChild(allOption);
    if (bookId === 'all') {
      els.chapter.disabled = true;
      return;
    }

    var bookIndex = window.COMMENTARY_BOOK_IDS.indexOf(bookId);
    var chapterCount = window.BIBLE_PT[bookIndex].chapters.length;
    for (var chapter = 1; chapter <= chapterCount; chapter++) {
      var option = document.createElement('option');
      option.value = String(chapter);
      option.textContent = String(chapter);
      els.chapter.appendChild(option);
    }
    els.chapter.disabled = false;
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
      link.href = record.href;
      link.textContent = record.reference;
      reference.appendChild(link);
      row.appendChild(reference);

      var words = document.createElement('td');
      words.className = 'ranking-count text-end fw-semibold';
      words.textContent = record.words.toLocaleString('pt');
      row.appendChild(words);

      var comments = document.createElement('td');
      comments.className = 'ranking-count text-end';
      comments.textContent = record.comments.toLocaleString('pt');
      row.appendChild(comments);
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
    filteredRecords = window.CommentaryRankingData.filter(
      records, els.book.value, els.chapter.value, els.search.value
    );
    page = 0;
    render();
  }

  function csvField(value) {
    return '"' + String(value).replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    var lines = [['Posição', 'Versículo', 'Palavras', 'Entradas'].join(';')];
    records.forEach(function (record) {
      lines.push([
        record.rank,
        csvField(record.reference),
        record.words,
        record.comments
      ].join(';'));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'ranking-comentario-biblico-adventista.csv';
    link.click();
    URL.revokeObjectURL(url);
    showStatus('Ranking completo descarregado.', 'success');
  }

  function initialize() {
    fetch('data/commentary/verse-stats.json', { cache: 'no-cache' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Não foi possível carregar o índice de comentário (HTTP ' +
            response.status + '). Gere os dados com python build_commentary_data.py.');
        }
        return response.json();
      })
      .then(function (stats) {
        records = window.CommentaryRankingData.prepare(
          stats, window.BIBLE_PT, window.COMMENTARY_BOOK_IDS
        );
        filteredRecords = records.slice();
        populateBooks();
        populateChapters();
        var totalWords = records.reduce(function (total, record) { return total + record.words; }, 0);
        els.summary.textContent = records.length.toLocaleString('pt') + ' versículos com comentário · ' +
          totalWords.toLocaleString('pt') + ' palavras extraídas.';
        els.pace.textContent = 'Para percorrer toda a lista em 24 horas seriam cerca de ' +
          Math.ceil(records.length / 24).toLocaleString('pt') + ' versículos por hora, sem pausas.';
        els.panel.classList.remove('d-none');
        render();
        hideStatus();
      })
      .catch(function (error) {
        showStatus(error.message || 'Não foi possível preparar o ranking.', 'danger');
      });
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
