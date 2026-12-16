(function () {
  'use strict';

  var topics = [
    { id: 'ansiedade', name: 'Ansiedade e preocupação', verses: [[49, 4, 6], [59, 5, 7], [39, 6, 34], [22, 41, 10]] },
    { id: 'tristeza', name: 'Tristeza e consolo', verses: [[46, 1, 3], [46, 1, 4], [65, 21, 4], [65, 7, 17]] },
    { id: 'decisoes', name: 'Decisões e sabedoria', verses: [[19, 3, 5], [19, 3, 6], [58, 1, 5], [19, 16, 3]] },
    { id: 'perdao', name: 'Perdão e recomeço', verses: [[61, 1, 9], [22, 1, 18], [19, 28, 13], [24, 3, 22]] },
    { id: 'gratidao', name: 'Gratidão', verses: [[51, 5, 18], [48, 5, 20], [49, 4, 4], [50, 3, 17]] },
    { id: 'forca', name: 'Força e coragem', verses: [[22, 40, 31], [5, 1, 9], [49, 4, 13], [54, 1, 7]] },
    { id: 'esperanca', name: 'Esperança', verses: [[44, 15, 13], [23, 29, 11], [57, 10, 23], [44, 8, 28]] },
    { id: 'solidao', name: 'Solidão e presença de Deus', verses: [[57, 13, 5], [4, 31, 8], [39, 28, 20], [22, 41, 10]] },
    { id: 'amor', name: 'Amor', verses: [[42, 3, 16], [45, 13, 4], [61, 4, 19], [42, 13, 34]] }
  ];
  var storageKey = 'bibleVerseSuggestions.history.v1';
  var history = [];
  var lastKey = null;
  var currentDataset = [];
  var select, results, status, openVerse;

  function key(ref) { return ref.join('.'); }

  function readHistory() {
    try {
      var raw = window.localStorage.getItem(storageKey);
      var parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed) || !parsed.every(function (entry) {
        return typeof entry === 'string' && /^\d+\.\d+\.\d+$/.test(entry);
      })) throw new Error('Invalid history');
      history = parsed.slice(0, 300);
      status.textContent = '';
    } catch (e) {
      history = [];
      status.textContent = 'Não foi possível ler o histórico de sugestões neste navegador.';
    }
  }

  function saveHistory() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(history));
      status.textContent = '';
    } catch (e) {
      status.textContent = 'Não foi possível guardar o histórico; as sugestões continuam disponíveis nesta sessão.';
    }
  }

  function render(dataset) {
    if (!select) return;
    currentDataset = dataset;
    results.replaceChildren();
    var topic = topics.find(function (item) { return item.id === select.value; });
    if (!topic) return;
    var ordered = topic.verses.slice().sort(function (a, b) {
      var ai = history.indexOf(key(a));
      var bi = history.indexOf(key(b));
      if (ai === -1 && bi === -1) return 0;
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
    ordered.forEach(function (ref) {
      var book = dataset[ref[0]];
      var chapter = book && book.chapters[ref[1] - 1];
      var text = chapter && chapter[ref[2] - 1];
      if (!text) return;
      var item = document.createElement('div');
      item.className = 'border rounded p-2 mb-2';
      var title = document.createElement('strong');
      title.textContent = book.name + ' ' + ref[1] + ':' + ref[2];
      var reason = document.createElement('span');
      reason.className = 'small text-muted ms-2';
      reason.textContent = history.indexOf(key(ref)) !== -1 ? 'Já consultado' : 'Sugestão do tema';
      var verseText = document.createElement('p');
      verseText.className = 'mb-1';
      verseText.textContent = text;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-outline-primary btn-sm';
      button.textContent = 'Praticar este versículo';
      button.addEventListener('click', function () { openVerse(ref[0], ref[1], ref[2]); });
      item.append(title, reason, verseText, button);
      results.appendChild(item);
    });
    if (!results.childElementCount) results.textContent = 'Não existem sugestões disponíveis nesta tradução.';
  }

  function record(bookIdx, chapter, verse) {
    if (!select) return;
    var ref = key([bookIdx, chapter, verse]);
    if (ref === lastKey) return;
    lastKey = ref;
    history = [ref].concat(history.filter(function (entry) { return entry !== ref; })).slice(0, 300);
    saveHistory();
  }

  function init(onOpen, dataset, initialRef) {
    select = document.getElementById('needTopic');
    results = document.getElementById('needResults');
    status = document.getElementById('needHistoryStatus');
    openVerse = onOpen;
    lastKey = key(initialRef);
    topics.forEach(function (topic) {
      var option = document.createElement('option');
      option.value = topic.id;
      option.textContent = topic.name;
      select.appendChild(option);
    });
    readHistory();
    select.addEventListener('change', function () { render(currentDataset); });
    document.getElementById('clearNeedHistory').addEventListener('click', function () {
      history = [];
      saveHistory();
      render(currentDataset);
    });
    window.addEventListener('storage', function (event) {
      if (event.key === storageKey || event.key === null) {
        readHistory();
        render(currentDataset);
      }
    });
    render(dataset);
  }

  window.VerseSuggestions = { init: init, record: record, render: render, topics: topics };
})();
