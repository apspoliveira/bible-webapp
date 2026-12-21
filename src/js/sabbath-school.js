// Escola Sabatina: the week's Sabbath School lesson (Adventech public API),
// day by day, with every Bible reference linked to the app's study tools,
// answers to the lesson questions, notes and progress kept in this browser.
(function () {
  'use strict';

  var API = 'https://sabbath-school.adventech.io/api/v2/';
  var LANG = 'pt';
  var R = window.SabbathSchoolRefs;
  var BIBLE = window.BIBLE_PT || [];
  var BOOK_NAMES = BIBLE.map(function (b) { return b.name; });
  var PREFS_KEY = 'sabbathSchool.prefs.v1';
  var STUDY_KEY = 'sabbathSchool.study.v1';
  var CACHE_PREFIX = 'sabbathSchool.cache.v1:';

  var els = {
    cover: document.getElementById('ssCover'),
    title: document.getElementById('ssLessonTitle'),
    meta: document.getElementById('ssLessonMeta'),
    quarterly: document.getElementById('ssQuarterly'),
    lesson: document.getElementById('ssLesson'),
    pdf: document.getElementById('ssPdf'),
    exportBtn: document.getElementById('ssExport'),
    progressText: document.getElementById('ssProgressText'),
    answerText: document.getElementById('ssAnswerText'),
    progressBar: document.getElementById('ssProgressBar'),
    status: document.getElementById('ssStatus'),
    tabsWrap: document.getElementById('ssTabsWrap'),
    tabs: document.getElementById('ssTabs'),
    view: document.getElementById('ssView'),
    panel: document.getElementById('ssPanel'),
    panelTitle: document.getElementById('ssPanelTitle'),
    panelBody: document.getElementById('ssPanelBody'),
    panelBack: document.getElementById('ssPanelBack')
  };

  var state = {
    index: [],          // all quarterlies (language index)
    quarterly: null,    // { quarterly, lessons }
    lesson: null,       // { lesson, days, pdfs }
    days: {},           // day id -> read payload
    dayErrors: {},      // day id -> message
    active: 'overview', // 'overview' or a day id
    offline: false,
    loadToken: 0
  };

  // ---------- small helpers ----------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name) {
    var i = el('i', 'bi ' + name);
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  function button(label, iconName, className) {
    var b = el('button', className || 'btn btn-sm ss-soft');
    b.type = 'button';
    if (iconName) { b.appendChild(icon(iconName)); b.appendChild(document.createTextNode(' ')); }
    b.appendChild(document.createTextNode(label));
    return b;
  }

  function link(label, href, iconName, className) {
    var a = el('a', className || 'btn btn-sm ss-soft');
    a.href = href;
    if (iconName) { a.appendChild(icon(iconName)); a.appendChild(document.createTextNode(' ')); }
    a.appendChild(document.createTextNode(label));
    return a;
  }

  function showStatus(message, kind) {
    if (!message) { els.status.classList.add('d-none'); return; }
    els.status.className = 'alert alert-' + (kind || 'info');
    els.status.textContent = message;
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  function verseCount(bookIdx, chapter) {
    var book = BIBLE[bookIdx];
    var ch = book && book.chapters[chapter - 1];
    return ch ? ch.length : 0;
  }

  function formatDateRange(start, end) {
    var a = R.parseDate(start), b = R.parseDate(end);
    if (!a || !b) return '';
    var fmt = function (d, withYear) {
      return d.toLocaleDateString('pt-PT', withYear ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
    };
    return fmt(a, a.getFullYear() !== b.getFullYear()) + ' – ' + fmt(b, true);
  }

  function shortDay(dateText) {
    var d = R.parseDate(dateText);
    return d ? R.weekdayLabel(dateText).slice(0, 3) + ' ' + d.getDate() : dateText;
  }

  // ---------- network with retry + offline cache ----------

  function delay(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

  function fetchOnce(url) {
    var controller = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, 15000);
    return fetch(url, { signal: controller ? controller.signal : undefined, cache: 'no-cache' })
      .then(function (response) {
        clearTimeout(timer);
        var type = response.headers.get('content-type') || '';
        if (!response.ok || type.indexOf('json') === -1) throw new Error('HTTP ' + response.status);
        return response.json();
      }, function (error) { clearTimeout(timer); throw error; });
  }

  // The API server sometimes resets connections: retry a few times, then
  // fall back to the copy saved in this browser.
  function fetchJson(path) {
    var url = API + path;
    var attempt = 0;
    function run() {
      return fetchOnce(url).catch(function (error) {
        if (++attempt >= 4) throw error;
        return delay(700 * attempt * attempt).then(run);
      });
    }
    return run().then(function (data) {
      writeJson(CACHE_PREFIX + path, { savedAt: Date.now(), data: data });
      return data;
    }, function (error) {
      var cached = readJson(CACHE_PREFIX + path, null);
      if (cached && cached.data) {
        state.offline = true;
        return cached.data;
      }
      throw error;
    });
  }

  // ---------- study data (answers, notes, progress) ----------

  function allStudy() { return readJson(STUDY_KEY, {}); }

  function lessonStudy() {
    var key = state.lesson && state.lesson.lesson.index;
    var all = allStudy();
    var entry = (key && all[key]) || {};
    entry.read = entry.read || {};
    entry.answers = entry.answers || {};
    entry.notes = entry.notes || {};
    entry.general = entry.general || '';
    return entry;
  }

  function saveLessonStudy(mutate) {
    var key = state.lesson && state.lesson.lesson.index;
    if (!key) return;
    var all = allStudy();
    var entry = lessonStudy();
    mutate(entry);
    entry.updatedAt = Date.now();
    all[key] = entry;
    if (!writeJson(STUDY_KEY, all)) showStatus('Não foi possível guardar neste navegador (armazenamento cheio ou bloqueado).', 'danger');
    updateProgress();
  }

  var saveTimers = {};
  function debounceSave(id, fn) {
    clearTimeout(saveTimers[id]);
    saveTimers[id] = setTimeout(fn, 400);
  }

  // ---------- parsing the lesson text ----------

  function verseLinks(root) {
    return Array.prototype.slice.call(root.querySelectorAll('a.verse'));
  }

  function passagesFor(attr, label) {
    return R.parseVerseAttr(attr, verseCount, label);
  }

  function questionsOf(root) {
    return Array.prototype.filter.call(root.querySelectorAll('p'), function (p) {
      return !!p.querySelector('code');
    });
  }

  // Ellen G. White quotations: "“…” – Ellen G. White, Patriarcas e Profetas, pp. 77-78, ed. …"
  var EGW_RE = /[–—-]\s*(?:Ellen G\.\s*White,\s*)?([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^,–—]{2,80}?),\s*(pp?\.\s*\d+(?:\s*[-–]\s*\d+)?(?:\s*(?:,|e)\s*\d+(?:\s*[-–]\s*\d+)?)*)/;

  function egwQuotes(root) {
    var found = [];
    Array.prototype.forEach.call(root.querySelectorAll('p, blockquote'), function (node) {
      var text = node.textContent.replace(/\s+/g, ' ').trim();
      if (!/Ellen G\. White|ed\. P\. SerVir|^“/.test(text)) return;
      var match = EGW_RE.exec(text);
      if (!match) return;
      var quote = text.slice(0, match.index).trim();
      var open = quote.indexOf('“');
      if (open > 0) quote = quote.slice(open); // drop the lesson's lead-in sentence
      if (quote.length < 20) return;
      found.push({ book: match[1].trim(), pages: match[2].trim().replace(/[,\s]+$/, ''), quote: quote });
    });
    return found;
  }

  function sanitizedDay(dayId) {
    var day = state.days[dayId];
    return day ? R.sanitizeHtml(day.content) : null;
  }

  // ---------- links to the app's tools ----------

  function toolLinks(p) {
    var lastVerse = p.chapterEnd === p.chapter ? p.verseEnd : verseCount(p.bookIdx, p.chapter);
    return {
      crossrefs: 'crossrefs.html?book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      explorer: 'crossrefs.html?book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart +
        '&toChapter=' + p.chapterEnd + '&toVerse=' + p.verseEnd + '&sources=all',
      commentary: 'commentary.html?book=' + R.COMMENTARY_IDS[p.bookIdx] + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      prophecy: 'study-library.html?collection=prophecy&scope=all&bibleBook=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      practice: 'index.html?book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      memo: {
        bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, verseEnd: lastVerse,
        reference: R.formatPassage({ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, chapterEnd: p.chapter, verseEnd: lastVerse }, BOOK_NAMES),
        source: 'escola-sabatina',
        context: state.lesson ? 'Escola Sabatina — ' + state.lesson.lesson.title : 'Escola Sabatina'
      }
    };
  }

  // ---------- verse panel (with a back stack for nested texts) ----------

  var panel = null;
  var panelStack = [];

  function getPanel() {
    if (!panel && window.bootstrap) panel = window.bootstrap.Offcanvas.getOrCreateInstance(els.panel);
    return panel;
  }

  function versionsFor(attr, dayId) {
    var versions = [];
    var sources = dayId ? [state.days[dayId]] : Object.keys(state.days).map(function (k) { return state.days[k]; });
    sources.forEach(function (day) {
      (day && day.bible || []).forEach(function (bible) {
        if (bible.verses && bible.verses[attr] && !versions.some(function (v) { return v.name === bible.name; })) {
          versions.push({ name: bible.name, html: bible.verses[attr] });
        }
      });
    });
    return versions;
  }

  function memoButton(p) {
    var links = toolLinks(p);
    var api = window.BibleMemoList;
    var key = api.makeKey(links.memo.bookIdx, links.memo.chapter, links.memo.verseStart, links.memo.verseEnd);
    var b = button('', null, 'btn btn-sm');
    function refresh() {
      var saved = api.has(key);
      b.className = 'btn btn-sm ss-soft' + (saved ? ' ss-soft-on' : '');
      b.replaceChildren(icon(saved ? 'bi-star-fill' : 'bi-star'), document.createTextNode(saved ? ' Na lista de memorização' : ' Memorizar'));
      b.setAttribute('aria-pressed', String(saved));
    }
    b.addEventListener('click', function () { api.toggle(links.memo); refresh(); });
    refresh();
    return b;
  }

  // ---------- free practice (index.html → "prática livre") ----------

  function practiceTabName() {
    var l = state.lesson && state.lesson.lesson;
    return l ? 'Escola Sabatina · Lição ' + Number(l.id) : 'Escola Sabatina';
  }

  // With the button that asked for it: a practice box opens (or closes) right
  // under the button; without a button, the full free practice page opens.
  function openFreePractice(passages, button, origin) {
    var openFull = function () { return window.FreePracticeLink.openPassages(passages, practiceTabName(), origin); };
    if (button && window.InlinePractice) {
      return window.InlinePractice.toggle(button, window.FreePracticeLink.verseLines(passages), { openFull: openFull, source: origin });
    }
    return openFull();
  }

  function practiceButton(passages, label, className) {
    var lines = window.FreePracticeLink.verseLines(passages);
    var b = button(label || 'Prática livre', 'bi-pencil-square', (className || 'btn btn-outline-success btn-sm') + ' free-practice-btn');
    b.title = 'Escrever ' + (lines.length === 1 ? 'este versículo' : 'estes ' + lines.length + ' versículos') +
      ' de memória aqui mesmo (Tab completa as palavras)';
    b.setAttribute('aria-expanded', 'false');
    if (window.InlinePractice) window.InlinePractice.mark(b, lines);
    b.addEventListener('click', function () { openFreePractice(passages, b); });
    return b;
  }

  function dayPassages(root) {
    var list = [];
    verseLinks(root).forEach(function (a) {
      passagesFor(a.getAttribute('verse'), a.textContent).forEach(function (p) { list.push(p); });
    });
    return list;
  }

  function versionsBlock(versions) {
    var wrap = el('div', 'mb-3');
    var group = el('div', 'btn-group btn-group-sm mb-2');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Versão bíblica');
    var holder = el('div', 'ss-verse-text ss-api-text');
    var pref = readJson(PREFS_KEY, {}).version;
    var current = versions.some(function (v) { return v.name === pref; }) ? pref : versions[0].name;
    var buttons = versions.map(function (v) {
      var b = button(v.name, null, 'btn btn-outline-primary');
      b.addEventListener('click', function () { show(v.name, true); });
      group.appendChild(b);
      return b;
    });
    function show(name, persist) {
      versions.forEach(function (v, i) {
        var on = v.name === name;
        buttons[i].classList.toggle('active', on);
        buttons[i].setAttribute('aria-pressed', String(on));
        if (on) holder.replaceChildren(R.sanitizeHtml(v.html));
      });
      if (persist) {
        var prefs = readJson(PREFS_KEY, {});
        prefs.version = name;
        writeJson(PREFS_KEY, prefs);
      }
    }
    show(current, false);
    wrap.appendChild(group);
    wrap.appendChild(holder);
    return wrap;
  }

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

  function quickTools(p) {
    var links = toolLinks(p);
    return toolGroups(link('Explorador (todas as fontes)', links.explorer, 'bi-diagram-3-fill', 'btn btn-primary btn-sm'), [],
      [memoButton(p), link('Treinar', links.practice, 'bi-pencil'), practiceButton([p])]);
  }

  // entry: { passages, label, attr, dayId }
  function renderPanel(entry) {
    els.panelTitle.textContent = entry.label || entry.passages.map(function (p) { return R.formatPassage(p, BOOK_NAMES); }).join('; ');
    els.panelBack.classList.toggle('d-none', panelStack.length < 2);
    els.panelBody.replaceChildren();
    els.panelBody.scrollTop = 0;
    var versions = entry.attr ? versionsFor(entry.attr, entry.dayId) : [];
    if (versions.length) els.panelBody.appendChild(versionsBlock(versions));
    if (!entry.passages.length) {
      els.panelBody.appendChild(el('p', 'text-secondary', 'Não foi possível identificar esta referência.'));
      return;
    }
    if (entry.passages.length === 1) {
      var p = entry.passages[0];
      els.panelBody.appendChild(quickTools(p));
      var deep = el('div', 'ss-deep');
      els.panelBody.appendChild(deep);
      window.SabbathStudy.renderPassage(deep, p, { links: toolLinks(p), memoButton: memoButton });
      return;
    }
    // Several passages (e.g. the week's reading): one card each.
    var allRow = el('div', 'mb-3');
    allRow.appendChild(practiceButton(entry.passages, 'Todos na prática livre'));
    els.panelBody.appendChild(allRow);
    entry.passages.forEach(function (p) {
      var section = el('section', 'ss-passage');
      section.appendChild(el('h3', 'h6 mb-1', R.formatPassage(p, BOOK_NAMES)));
      var first = window.SabbathStudy.versesOf(p)[0];
      if (!versions.length && first) {
        section.appendChild(el('p', 'small text-secondary mb-2 ss-reading', BIBLE[p.bookIdx].chapters[first.chapter - 1][first.verse - 1] +
          (R.passageKey(p) !== [p.bookIdx, p.chapter, p.verseStart, p.chapter, p.verseStart].join('.') ? ' …' : '')));
      }
      var row = el('div', 'd-flex flex-wrap gap-1');
      var study = button('Estudo aprofundado', 'bi-search', 'btn btn-primary btn-sm');
      study.addEventListener('click', function () { openPassages([p], R.formatPassage(p, BOOK_NAMES), null, null, true); });
      row.appendChild(study);
      row.appendChild(practiceButton([p]));
      row.appendChild(memoButton(p));
      section.appendChild(row);
      els.panelBody.appendChild(section);
    });
  }

  // passages: parsed list; attr/dayId: lesson verse attribute (for ARC/NVI
  // text); nested: keep the current panel content on the back stack.
  function openPassages(passages, label, attr, dayId, nested) {
    var entry = { passages: passages, label: label, attr: attr, dayId: dayId };
    if (!nested) panelStack = [];
    panelStack.push(entry);
    renderPanel(entry);
    var off = getPanel();
    if (off) off.show();
  }

  function panelBack() {
    if (panelStack.length < 2) return;
    panelStack.pop();
    renderPanel(panelStack[panelStack.length - 1]);
  }

  // Bible references produced by the study resources (<a class="ref">):
  // a hover shows refs.js's preview card; a click opens the text's own study.
  function onRefClick(ev) {
    var a = ev.target.closest && ev.target.closest('a.ref');
    if (!a || !(els.panel.contains(a) || els.view.contains(a))) return;
    ev.preventDefault();
    ev.stopPropagation();
    var p = window.SabbathStudy.passageFromKey(a.dataset.passage) || window.SabbathStudy.passageFromRef(a.dataset.ref);
    if (!p) return;
    var card = document.getElementById('refCard');
    if (card) card.classList.add('d-none');
    var open = els.panel.classList.contains('show');
    openPassages([p], R.formatPassage(p, BOOK_NAMES), null, null, open);
  }

  function wireVerseLinks(root, dayId) {
    verseLinks(root).forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var attr = a.getAttribute('verse');
        openPassages(passagesFor(attr, a.textContent), a.textContent, attr, dayId);
      });
    });
  }

  // ---------- rendering ----------

  function dayList() { return (state.lesson && state.lesson.days) || []; }

  // The app top bar is sticky too: keep the day tabs just below it.
  function placeTabs() {
    var bar = document.getElementById('appTopbar');
    document.documentElement.style.setProperty('--ss-sticky-top', (bar ? bar.offsetHeight : 0) + 'px');
  }

  function renderTabs() {
    placeTabs();
    var study = lessonStudy();
    els.tabs.replaceChildren();
    var entries = [
      { id: 'overview', label: 'Visão geral', iconName: 'bi-grid' },
      { id: 'deep', label: 'Estudo exaustivo', iconName: 'bi-search-heart' }
    ].concat(dayList().map(function (d) {
      return { id: d.id, label: shortDay(d.date), title: d.title, today: R.sameDay(d.date), read: !!study.read[d.id] };
    }));
    entries.forEach(function (entry) {
      var li = el('li', 'nav-item');
      li.setAttribute('role', 'presentation');
      var b = el('button', 'nav-link' + (state.active === entry.id ? ' active' : '') + (entry.today ? ' ss-today' : ''));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(state.active === entry.id));
      if (entry.title) b.title = entry.title + (entry.today ? ' (hoje)' : '');
      if (entry.iconName) { b.appendChild(icon(entry.iconName)); b.appendChild(document.createTextNode(' ')); }
      b.appendChild(document.createTextNode(entry.label));
      if (entry.read) { b.appendChild(document.createTextNode(' ')); b.appendChild(icon('bi-check-circle-fill ss-read-mark')); }
      b.addEventListener('click', function () { select(entry.id); });
      li.appendChild(b);
      els.tabs.appendChild(li);
    });
    els.tabsWrap.classList.remove('d-none');
  }

  function updateProgress() {
    var days = dayList();
    var study = lessonStudy();
    var read = days.filter(function (d) { return study.read[d.id]; }).length;
    els.progressText.textContent = read + ' de ' + days.length + ' dias estudados';
    els.progressBar.style.width = (days.length ? Math.round(read * 100 / days.length) : 0) + '%';
    var total = 0, answered = 0;
    days.forEach(function (d) {
      var root = sanitizedDay(d.id);
      if (!root) return;
      questionsOf(root).forEach(function (q, i) {
        total++;
        if ((study.answers[d.id + '.' + i] || '').trim()) answered++;
      });
    });
    els.answerText.textContent = total ? answered + ' de ' + total + ' perguntas respondidas' : '';
  }

  function textarea(value, placeholder, rows, onInput) {
    var t = el('textarea', 'form-control ss-answer');
    t.rows = rows || 3;
    t.placeholder = placeholder;
    t.setAttribute('aria-label', 'A sua resposta: ' + String(placeholder || '').replace(/…$/, ''));
    t.value = value || '';
    t.addEventListener('input', function () { onInput(t.value); });
    return t;
  }

  function renderDay(dayId) {
    var meta = dayList().filter(function (d) { return d.id === dayId; })[0];
    var wrap = el('article', 'card shadow-sm ss-day');
    var body = el('div', 'card-body');
    wrap.appendChild(body);
    var head = el('header', 'mb-3');
    head.appendChild(el('p', 'eyebrow mb-1', R.weekdayLabel(meta.date) + ', ' + (R.parseDate(meta.date) || new Date()).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })));
    head.appendChild(el('h2', 'h3 mb-0', meta.title));
    body.appendChild(head);

    var root = sanitizedDay(dayId);
    if (!root) {
      body.appendChild(el('div', 'alert alert-' + (state.dayErrors[dayId] ? 'warning' : 'info'),
        state.dayErrors[dayId] || 'A carregar o texto deste dia…'));
      if (state.dayErrors[dayId]) {
        var retry = button('Tentar novamente', 'bi-arrow-clockwise', 'btn btn-primary btn-sm');
        retry.addEventListener('click', function () { delete state.dayErrors[dayId]; loadDay(dayId, state.loadToken); render(); });
        body.appendChild(retry);
      }
      return wrap;
    }
    var study = lessonStudy();
    root.className = 'ss-content';
    questionsOf(root).forEach(function (p, i) {
      p.classList.add('ss-question');
      var key = dayId + '.' + i;
      var answer = textarea(study.answers[key], 'A sua resposta…', 3, function (value) {
        debounceSave('a' + key, function () { saveLessonStudy(function (s) { s.answers[key] = value; }); });
      });
      answer.setAttribute('aria-label', 'Resposta à pergunta ' + (i + 1));
      p.insertAdjacentElement('afterend', answer);
    });
    wireVerseLinks(root, dayId);
    body.appendChild(paragraphBibleBar(root));
    body.appendChild(root);

    var deepen = el('div', 'ss-deepen mt-4');
    deepen.appendChild(el('p', 'small text-secondary mb-2', 'Toque em qualquer texto bíblico acima para o estudar ao pormenor (original, referências, temas, dicionários, comentário, biblioteca), ou analise o dia inteiro:'));
    var deepBtn = button('Estudo exaustivo deste dia', 'bi-search-heart', 'btn btn-outline-primary btn-sm');
    deepBtn.addEventListener('click', function () { select('deep', null, dayId); });
    deepen.appendChild(deepBtn);
    var cited = dayPassages(root);
    if (cited.length) {
      deepen.appendChild(document.createTextNode(' '));
      deepen.appendChild(practiceButton(cited, 'Prática livre com os textos deste dia'));
    }
    body.appendChild(deepen);

    // YouTube: videos whose transcripts cite verses related to this day.
    var videos = el('section', 'ss-day-videos mt-4');
    var vh = el('h3', 'h6');
    vh.appendChild(icon('bi-youtube text-danger'));
    vh.appendChild(document.createTextNode(' Vídeos e áudios que citam versículos deste dia'));
    videos.appendChild(vh);
    videos.appendChild(el('p', 'small text-secondary mb-2', 'Transcrições importadas (YouTube, AudioVerse, 3ABN, Amara, podcasts, Internet Archive) que citam os textos deste dia (verde), os textos encontrados para os seus parágrafos (amarelo) ou as suas referências TSK (azul). ▶ abre o vídeo ou o áudio nesse momento.'));
    body.appendChild(videos);
    window.SabbathStudy.dayVideos(videos, { root: root, passages: cited, label: shortDay(meta.date) }, { limit: 5, moments: 5 });

    var notes = el('section', 'ss-notes mt-4');
    notes.appendChild(el('h3', 'h6', 'Notas do dia'));
    notes.appendChild(textarea(study.notes[dayId], 'Descobertas, aplicações, perguntas para a classe…', 4, function (value) {
      debounceSave('n' + dayId, function () { saveLessonStudy(function (s) { s.notes[dayId] = value; }); });
    }));
    body.appendChild(notes);

    var footer = el('div', 'd-flex flex-wrap justify-content-between align-items-center gap-2 mt-3');
    var check = el('div', 'form-check form-switch');
    var input = el('input', 'form-check-input');
    input.type = 'checkbox';
    input.id = 'ssRead' + dayId;
    input.checked = !!study.read[dayId];
    input.addEventListener('change', function () {
      saveLessonStudy(function (s) { if (input.checked) s.read[dayId] = Date.now(); else delete s.read[dayId]; });
      renderTabs();
    });
    var label = el('label', 'form-check-label', 'Dia estudado');
    label.htmlFor = input.id;
    check.appendChild(input);
    check.appendChild(label);
    footer.appendChild(check);

    var nav = el('div', 'd-flex gap-2');
    var days = dayList();
    var pos = days.indexOf(meta);
    if (pos > 0) {
      var prev = button(shortDay(days[pos - 1].date), 'bi-chevron-left');
      prev.addEventListener('click', function () { select(days[pos - 1].id); });
      nav.appendChild(prev);
    }
    if (pos < days.length - 1) {
      var next = button(shortDay(days[pos + 1].date) + ' ', null, 'btn btn-primary btn-sm');
      next.appendChild(icon('bi-chevron-right'));
      next.addEventListener('click', function () {
        if (!input.checked) { input.checked = true; input.dispatchEvent(new Event('change')); }
        select(days[pos + 1].id);
      });
      next.title = 'Marcar este dia como estudado e avançar';
      nav.appendChild(next);
    }
    footer.appendChild(nav);
    body.appendChild(footer);
    return wrap;
  }

  // "Bible for every paragraph": verses under each paragraph of the day.
  var bibleEngine = null; // resolved engine, used by the export
  function paragraphBibleBar(root) {
    var prefs = readJson(PREFS_KEY, {});
    var on = prefs.paragraphBible !== false;
    var bar = el('div', 'ss-para-bar mb-3');
    var row = el('div', 'd-flex flex-wrap align-items-center gap-3');
    function switchEl(id, label, checked, onChange) {
      var wrap = el('div', 'form-check form-switch m-0');
      var input = el('input', 'form-check-input');
      input.type = 'checkbox';
      input.id = id;
      input.checked = checked;
      input.addEventListener('change', function () { onChange(input.checked); });
      var l = el('label', 'form-check-label small fw-semibold', label);
      l.htmlFor = id;
      wrap.appendChild(input);
      wrap.appendChild(l);
      return wrap;
    }
    row.appendChild(switchEl('ssParaBible', 'Textos bíblicos para cada parágrafo', on, function (checked) {
      var p = readJson(PREFS_KEY, {});
      p.paragraphBible = checked;
      writeJson(PREFS_KEY, p);
      render();
    }));
    row.appendChild(switchEl('ssParaOpen', 'mostrar abertos', !!prefs.paragraphBibleOpen, function (checked) {
      var p = readJson(PREFS_KEY, {});
      p.paragraphBibleOpen = checked;
      writeJson(PREFS_KEY, p);
      Array.prototype.forEach.call(els.view.querySelectorAll('details.ss-para-bible'), function (d) { d.open = checked; });
    }));
    bar.appendChild(row);
    if (on) bar.appendChild(window.SabbathStudy.weightsEditor(function () { render(); }));
    var status = el('div', 'mt-1');
    bar.appendChild(status);
    if (!on) {
      status.appendChild(el('span', 'small text-secondary', 'Ligue para ver, debaixo de cada parágrafo, os textos da Bíblia que o fundamentam.'));
      return bar;
    }
    setTimeout(function () {
      window.SabbathStudy.annotateDay(root, {
        status: status, open: !!prefs.paragraphBibleOpen, limit: 6, requireConnected: true,
        after: function (node) {
          var next = node.nextElementSibling;
          return next && next.classList.contains('ss-answer') ? next : node;
        }
      }).then(function () {
        window.SabbathStudy.paragraphEngine().then(function (eng) { bibleEngine = eng; });
      }).catch(function () {
        status.replaceChildren(el('span', 'small text-danger', 'Não foi possível preparar a pesquisa bíblica.'));
      });
    }, 0);
    return bar;
  }

  function card(title, iconName) {
    var c = el('section', 'card shadow-sm mb-3');
    var b = el('div', 'card-body');
    var h = el('h2', 'h5 mb-3');
    if (iconName) { h.appendChild(icon(iconName + ' text-primary')); h.appendChild(document.createTextNode(' ')); }
    h.appendChild(document.createTextNode(title));
    b.appendChild(h);
    c.appendChild(b);
    return { card: c, body: b };
  }

  function renderOverview() {
    var wrap = el('div', 'ss-overview');
    var days = dayList();
    var first = sanitizedDay(days[0] && days[0].id);
    var study = lessonStudy();

    // Memory verse + week reading (both in the Sabbath afternoon text).
    if (first) {
      var golden = first.querySelector('blockquote');
      if (golden) {
        var g = card('Verso áureo', 'bi-star');
        var quote = golden.cloneNode(true);
        var labelP = quote.querySelector('p');
        if (labelP && /verso\s+áureo/i.test(labelP.textContent)) labelP.remove();
        quote.className = 'ss-golden mb-3';
        wireVerseLinks(quote, days[0].id);
        g.body.appendChild(quote);
        var goldenLink = golden.querySelector('a.verse');
        if (goldenLink) {
          var gp = passagesFor(goldenLink.getAttribute('verse'), goldenLink.textContent);
          if (gp[0]) {
            var row = el('div', 'd-flex flex-wrap gap-1');
            row.appendChild(memoButton(gp[0]));
            row.appendChild(practiceButton([gp[0]]));
            row.appendChild(link('Praticar de memória', toolLinks(gp[0]).practice, 'bi-pencil'));
            row.appendChild(link('Referências', toolLinks(gp[0]).crossrefs, 'bi-diagram-3'));
            g.body.appendChild(row);
          }
        }
        wrap.appendChild(g.card);
      }
    }

    // Plan for the week.
    var plan = card('Plano da semana', 'bi-calendar-week');
    var list = el('ol', 'list-group list-group-numbered ss-plan');
    days.forEach(function (d) {
      var li = el('li', 'list-group-item list-group-item-action d-flex justify-content-between align-items-start' + (R.sameDay(d.date) ? ' ss-today-item' : ''));
      li.tabIndex = 0;
      var text = el('div', 'ms-2 me-auto');
      text.appendChild(el('div', 'fw-semibold', d.title));
      var root = sanitizedDay(d.id);
      var qCount = root ? questionsOf(root).length : 0;
      var answered = 0;
      for (var i = 0; i < qCount; i++) if ((study.answers[d.id + '.' + i] || '').trim()) answered++;
      text.appendChild(el('div', 'small text-secondary',
        R.weekdayLabel(d.date) + ' ' + shortDay(d.date).split(' ')[1] + (R.sameDay(d.date) ? ' · hoje' : '') +
        (qCount ? ' · ' + answered + '/' + qCount + ' perguntas' : '')));
      li.appendChild(text);
      if (study.read[d.id]) li.appendChild(icon('bi-check-circle-fill ss-read-mark fs-5'));
      li.addEventListener('click', function () { select(d.id); });
      li.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') select(d.id); });
      list.appendChild(li);
    });
    plan.body.appendChild(list);
    wrap.appendChild(plan.card);

    // Every Bible text of the week, by day.
    var texts = card('Todos os textos bíblicos da semana', 'bi-journal-bookmark');
    texts.body.appendChild(el('p', 'small text-secondary', 'Toque num texto para o ler (ARC ou NVI) e abrir as referências cruzadas, o comentário adventista e as citações de Ellen G. White.'));
    var anyText = false;
    days.forEach(function (d) {
      var root = sanitizedDay(d.id);
      if (!root) return;
      var seen = Object.create(null);
      var chips = el('div', 'd-flex flex-wrap gap-1 mb-3');
      verseLinks(root).forEach(function (a) {
        var attr = a.getAttribute('verse');
        passagesFor(attr, a.textContent).forEach(function (p) {
          var key = R.passageKey(p);
          if (seen[key]) return;
          seen[key] = true;
          var chip = button(R.formatPassage(p, BOOK_NAMES), null, 'btn btn-light btn-sm ss-chip');
          chip.addEventListener('click', function () { openPassages([p], R.formatPassage(p, BOOK_NAMES), null, null); });
          chips.appendChild(chip);
        });
      });
      if (!chips.childNodes.length) return;
      chips.appendChild(practiceButton(dayPassages(root), 'Prática livre', 'btn btn-outline-success btn-sm ss-chip'));
      anyText = true;
      texts.body.appendChild(el('h3', 'h6 text-secondary mb-1', shortDay(d.date) + ' — ' + d.title));
      texts.body.appendChild(chips);
    });
    if (!anyText) texts.body.appendChild(el('p', 'text-secondary mb-0', 'A carregar os textos…'));
    else {
      var weekPassages = [];
      days.forEach(function (d) { var r = sanitizedDay(d.id); if (r) weekPassages = weekPassages.concat(dayPassages(r)); });
      texts.body.appendChild(practiceButton(weekPassages, 'Todos os textos da semana na prática livre'));
    }
    wrap.appendChild(texts.card);

    // Questions of the week (study guide view).
    var qs = card('Perguntas da semana', 'bi-question-circle');
    var qList = el('ol', 'ss-question-list');
    days.forEach(function (d) {
      var root = sanitizedDay(d.id);
      if (!root) return;
      questionsOf(root).forEach(function (p, i) {
        var li = el('li', 'mb-2');
        var done = (study.answers[d.id + '.' + i] || '').trim();
        var a = el('a', done ? 'text-decoration-none' : 'fw-semibold text-decoration-none', p.textContent.trim());
        a.href = '#';
        a.addEventListener('click', function (ev) { ev.preventDefault(); select(d.id, i); });
        li.appendChild(a);
        li.appendChild(el('span', 'small text-secondary', ' (' + shortDay(d.date) + (done ? ' · respondida' : '') + ')'));
        qList.appendChild(li);
      });
    });
    if (qList.childNodes.length) qs.body.appendChild(qList);
    else qs.body.appendChild(el('p', 'text-secondary mb-0', 'A carregar…'));
    wrap.appendChild(qs.card);

    // Ellen G. White quotations used in the lesson.
    var quotes = [];
    days.forEach(function (d) {
      var root = sanitizedDay(d.id);
      if (root) egwQuotes(root).forEach(function (q) { q.day = d; quotes.push(q); });
    });
    if (quotes.length) {
      var egw = card('Citações de Ellen G. White nesta lição', 'bi-book');
      quotes.forEach(function (q) {
        var item = el('figure', 'ss-egw mb-3');
        var bq = el('blockquote', 'blockquote mb-1');
        bq.appendChild(el('p', 'mb-0', q.quote));
        item.appendChild(bq);
        var cap = el('figcaption', 'blockquote-footer mb-0');
        cap.appendChild(document.createTextNode(q.book + ', ' + q.pages + ' · '));
        var go = el('a', null, shortDay(q.day.date));
        go.href = '#';
        go.addEventListener('click', function (ev) { ev.preventDefault(); select(q.day.id); });
        cap.appendChild(go);
        item.appendChild(cap);
        egw.body.appendChild(item);
      });
      egw.body.appendChild(link('Pesquisar no Espírito de Profecia', 'study-library.html?collection=prophecy', 'bi-search'));
      wrap.appendChild(egw.card);
    }

    // Quarterly introduction.
    var intro = state.quarterly && state.quarterly.quarterly.introduction;
    if (intro) {
      var ic = card('Introdução ao trimestre', 'bi-info-circle');
      var details = el('details');
      details.appendChild(el('summary', 'fw-semibold', state.quarterly.quarterly.title));
      var introBody = el('div', 'ss-content mt-2');
      intro.split(/\n{2,}/).forEach(function (para) {
        para = para.trim();
        if (!para || /^#+\s/.test(para)) return;
        introBody.appendChild(el('p', /^_.*_$/.test(para) ? 'small text-secondary' : null, para.replace(/^_|_$/g, '')));
      });
      details.appendChild(introBody);
      ic.body.appendChild(details);
      wrap.appendChild(ic.card);
    }

    // General notes for the class.
    var gn = card('Notas da semana e preparação da classe', 'bi-pencil-square');
    gn.body.appendChild(textarea(study.general, 'Ideia central, aplicação pessoal, perguntas para discutir no sábado…', 6, function (value) {
      debounceSave('general', function () { saveLessonStudy(function (s) { s.general = value; }); });
    }));
    gn.body.appendChild(el('p', 'small text-secondary mt-2 mb-0', 'As respostas e notas ficam guardadas apenas neste navegador. Use «Exportar estudo» para as guardar num ficheiro.'));
    wrap.appendChild(gn.card);

    return wrap;
  }

  function lessonVideos() {
    if (state.videos) return state.videos;
    var q = state.quarterly.quarterly.id;
    var base = q.slice(0, 7);
    var lessonId = state.lesson.lesson.id;
    var ptTitle = state.lesson.lesson.title;
    state.videos = fetchJson('en/quarterlies/' + base + '/index.json').then(function (en) {
      var match = (en.lessons || []).filter(function (l) { return l.id === lessonId; })[0];
      return match ? match.title : null;
    }, function () { return null; }).then(function (enTitle) {
      return window.SabbathStudy.findVideos({
        lesson: Number(lessonId), quarter: Number(base.slice(5, 7)), year: Number(base.slice(0, 4)),
        titles: [ptTitle].concat(enTitle ? [enTitle] : [])
      });
    });
    return state.videos;
  }

  function renderDeep() {
    var wrap = el('div', 'ss-exhaustive');
    var days = dayList().filter(function (d) { return state.days[d.id]; }).map(function (d) {
      var root = sanitizedDay(d.id);
      var passages = [];
      verseLinks(root).forEach(function (a) {
        passagesFor(a.getAttribute('verse'), a.textContent).forEach(function (p) { passages.push(p); });
      });
      // The lesson's prose without the Bible references themselves, so that
      // book names ("Juízes 4:4") don't count as glossary terms.
      var prose = root.cloneNode(true);
      verseLinks(prose).forEach(function (a) { a.remove(); });
      return { id: d.id, label: shortDay(d.date), title: d.title, text: prose.textContent, passages: passages, root: root };
    });
    var missing = dayList().length - days.length;
    if (missing) wrap.appendChild(el('div', 'alert alert-info small', 'Ainda a obter ' + missing + ' dia(s) da lição; a análise da semana fica completa quando terminar.'));
    var box = el('div');
    wrap.appendChild(box);
    window.SabbathStudy.renderLesson(box, {
      days: days,
      scope: days.some(function (d) { return d.id === state.deepScope; }) ? state.deepScope : 'all',
      autoRun: state.deepAutoRun,
      videos: lessonVideos(),
      practice: openFreePractice
    });
    state.deepAutoRun = false;
    return wrap;
  }

  function render(focusQuestion) {
    if (!state.lesson) return;
    renderTabs();
    els.view.replaceChildren(state.active === 'overview' ? renderOverview()
      : state.active === 'deep' ? renderDeep() : renderDay(state.active));
    updateProgress();
    if (focusQuestion != null) {
      var answers = els.view.querySelectorAll('textarea.ss-answer');
      var target = answers[focusQuestion];
      if (target) {
        target.scrollIntoView({ block: 'center' });
        target.focus({ preventScroll: true });
      }
    }
  }

  function updateUrl() {
    var params = new URLSearchParams();
    if (state.quarterly) params.set('quarterly', state.quarterly.quarterly.id);
    if (state.lesson) params.set('lesson', state.lesson.lesson.id);
    if (state.active !== 'overview') params.set('day', state.active);
    history.replaceState(history.state, '', location.pathname + '?' + params.toString());
  }

  function select(id, focusQuestion, deepScope) {
    state.active = id;
    if (id === 'deep') { state.deepScope = deepScope || state.deepScope || 'all'; state.deepAutoRun = !!deepScope; }
    updateUrl();
    render(focusQuestion);
    if (focusQuestion == null) {
      var bar = document.getElementById('appTopbar');
      window.scrollTo({ top: els.tabsWrap.offsetTop - (bar ? bar.offsetHeight : 0) - 8, behavior: 'smooth' });
    }
  }

  // ---------- export ----------

  function exportStudy() {
    var study = lessonStudy();
    var l = state.lesson.lesson;
    var lines = ['# ' + l.title, '', '*' + state.quarterly.quarterly.title + ' — Lição ' + Number(l.id) + ' (' + formatDateRange(l.start_date, l.end_date) + ')*', ''];
    dayList().forEach(function (d) {
      lines.push('## ' + R.weekdayLabel(d.date) + ' — ' + d.title + (study.read[d.id] ? ' ✓' : ''), '');
      var root = sanitizedDay(d.id);
      if (root) {
        if (d.id === dayList()[0].id) {
          var golden = root.querySelector('blockquote');
          if (golden) lines.push('> ' + golden.textContent.replace(/\s+/g, ' ').trim(), '');
        }
        questionsOf(root).forEach(function (p, i) {
          lines.push('**' + p.textContent.replace(/\s+/g, ' ').trim() + '**', '');
          var answer = (study.answers[d.id + '.' + i] || '').trim();
          lines.push(answer || '_(sem resposta)_', '');
          if (bibleEngine) {
            var related = bibleEngine.forParagraph(window.SabbathStudy.paragraphInfo(p, root), 6);
            if (related.length) {
              lines.push('Textos relacionados: ' + related.map(function (r) {
                return R.formatPassage(r.passage, BOOK_NAMES);
              }).join('; '), '');
            }
          }
        });
      }
      if ((study.notes[d.id] || '').trim()) lines.push('**Notas:** ' + study.notes[d.id].trim(), '');
    });
    if (study.general.trim()) lines.push('## Notas da semana', '', study.general.trim(), '');
    var blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'escola-sabatina-' + state.quarterly.quarterly.id + '-licao-' + l.id + '.md';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- loading ----------

  function loadDay(dayId, token) {
    var path = state.lesson.lesson.path + '/days/' + dayId + '/read/index.json';
    return fetchJson(path).then(function (data) {
      if (token !== state.loadToken) return;
      state.days[dayId] = data;
      delete state.dayErrors[dayId];
    }, function () {
      if (token !== state.loadToken) return;
      state.dayErrors[dayId] = 'Não foi possível obter o texto deste dia. Verifique a ligação à Internet.';
    });
  }

  function loadLesson(lessonId, preferredDay) {
    var token = ++state.loadToken;
    state.lesson = null;
    state.days = {};
    state.dayErrors = {};
    state.offline = false;
    els.view.replaceChildren();
    els.exportBtn.disabled = true;
    showStatus('A obter a lição…', 'info');
    return fetchJson(LANG + '/quarterlies/' + state.quarterly.quarterly.id + '/lessons/' + lessonId + '/index.json').then(function (data) {
      if (token !== state.loadToken) return;
      state.lesson = data;
      var l = data.lesson;
      els.title.textContent = l.title;
      els.meta.textContent = 'Lição ' + Number(l.id) + ' · ' + formatDateRange(l.start_date, l.end_date) + ' · ' + state.quarterly.quarterly.title;
      document.title = 'Escola Sabatina — ' + l.title;
      var pdf = (data.pdfs || [])[0];
      els.pdf.classList.toggle('d-none', !pdf || !/^https:\/\//.test(pdf.src));
      if (pdf) els.pdf.href = pdf.src;
      var days = data.days || [];
      var today = days.filter(function (d) { return R.sameDay(d.date); })[0];
      var wanted = days.some(function (d) { return d.id === preferredDay; }) || preferredDay === 'deep' ? preferredDay : null;
      state.active = wanted || (preferredDay === 'overview' ? 'overview' : (today ? today.id : 'overview'));
      state.deepScope = 'all';
      state.deepAutoRun = false;
      state.videos = null;
      updateUrl();
      render();
      // Selected day first, then the rest one at a time (the API resets
      // connections under parallel load).
      var order = days.map(function (d) { return d.id; });
      if (state.active !== 'overview') order = [state.active].concat(order.filter(function (id) { return id !== state.active; }));
      var chain = Promise.resolve();
      var loaded = 0;
      order.forEach(function (id) {
        chain = chain.then(function () { return loadDay(id, token); }).then(function () {
          if (token !== state.loadToken) return;
          loaded++;
          showStatus(loaded < order.length ? 'A obter os dias da lição… (' + loaded + '/' + order.length + ')' : '', 'info');
          if (state.active === id || state.active === 'overview') {
            // Keep what the user is typing: re-render only when it is not focused here.
            if (!els.view.contains(document.activeElement) || document.activeElement.tagName !== 'TEXTAREA') render();
          } else {
            renderTabs();
            updateProgress();
          }
        });
      });
      return chain.then(function () {
        // The API resets connections now and then: give failed days a second
        // round after a short pause before reporting them.
        var failedIds = Object.keys(state.dayErrors);
        if (!failedIds.length || token !== state.loadToken) return;
        return delay(3000).then(function () {
          return failedIds.reduce(function (p, id) {
            return p.then(function () { return loadDay(id, token); });
          }, Promise.resolve());
        }).then(function () {
          if (token !== state.loadToken) return;
          if (state.active === 'overview' || failedIds.indexOf(state.active) !== -1) render();
          else { renderTabs(); updateProgress(); }
        });
      }).then(function () {
        if (token !== state.loadToken) return;
        els.exportBtn.disabled = false;
        if (state.active === 'deep') render();
        var failed = Object.keys(state.dayErrors).length;
        if (failed) showStatus(failed + ' dia(s) não foram obtidos. Abra o dia para tentar novamente.', 'warning');
        else if (state.offline) showStatus('Sem ligação ao servidor: a mostrar a cópia guardada neste navegador.', 'warning');
        else showStatus('');
      });
    }, function () {
      if (token !== state.loadToken) return;
      showStatus('Não foi possível obter a lição. Verifique a ligação à Internet e recarregue a página.', 'danger');
    });
  }

  function fillLessonSelect(selectedId) {
    els.lesson.replaceChildren();
    (state.quarterly.lessons || []).forEach(function (l) {
      var opt = el('option', null, Number(l.id) + '. ' + l.title + ' (' + l.start_date.slice(0, 5) + ')');
      opt.value = l.id;
      els.lesson.appendChild(opt);
    });
    els.lesson.value = selectedId;
    els.lesson.disabled = false;
  }

  function loadQuarterly(quarterlyId, lessonId, dayId) {
    els.lesson.disabled = true;
    showStatus('A obter o trimestre…', 'info');
    return fetchJson(LANG + '/quarterlies/' + quarterlyId + '/index.json').then(function (data) {
      state.quarterly = data;
      var cover = data.quarterly.cover;
      els.cover.classList.toggle('d-none', !(cover && /^https:\/\//.test(cover)));
      if (cover && /^https:\/\//.test(cover)) {
        els.cover.src = cover;
        els.cover.alt = 'Capa do trimestre: ' + data.quarterly.title;
      }
      var lessons = data.lessons || [];
      var lesson = lessons.filter(function (l) { return l.id === lessonId; })[0] || R.findCurrent(lessons, new Date());
      if (!lesson) throw new Error('Trimestre sem lições.');
      fillLessonSelect(lesson.id);
      return loadLesson(lesson.id, dayId);
    }).catch(function () {
      showStatus('Não foi possível obter o trimestre. Verifique a ligação à Internet e recarregue a página.', 'danger');
    });
  }

  function fillQuarterlySelect(selectedId) {
    els.quarterly.replaceChildren();
    var current = R.findCurrent(state.index, new Date());
    var prefix = current ? current.id.slice(0, 7) : '';
    var groups = [
      { label: 'Este trimestre', items: state.index.filter(function (q) { return q.id.slice(0, 7) === prefix; }) },
      { label: 'Outros trimestres', items: state.index.filter(function (q) { return q.id.slice(0, 7) !== prefix; }) }
    ];
    groups.forEach(function (g) {
      if (!g.items.length) return;
      var og = el('optgroup');
      og.label = g.label;
      g.items.forEach(function (q) {
        var groupName = q.quarterly_group && q.quarterly_group.name ? q.quarterly_group.name + ' — ' : '';
        var opt = el('option', null, groupName + q.title + ' (' + q.human_date + ')');
        opt.value = q.id;
        og.appendChild(opt);
      });
      els.quarterly.appendChild(og);
    });
    els.quarterly.value = selectedId;
    els.quarterly.disabled = false;
  }

  // Default edition: the one chosen last time (by suffix: '', '-pt', '-cq'),
  // otherwise the Portugal edition when it exists.
  function defaultQuarterly() {
    var current = R.findCurrent(state.index, new Date());
    if (!current) return null;
    var prefix = current.id.slice(0, 7);
    var prefs = readJson(PREFS_KEY, {});
    var suffixes = [prefs.edition, '-pt', ''].filter(function (s) { return typeof s === 'string'; });
    for (var i = 0; i < suffixes.length; i++) {
      var id = prefix + suffixes[i];
      if (state.index.some(function (q) { return q.id === id; })) return id;
    }
    return current.id;
  }

  function init() {
    window.SabbathStudy.setPractice(openFreePractice);
    if (!R || !BIBLE.length) {
      showStatus('Não foi possível carregar a Bíblia local (data/bible_pt.js).', 'danger');
      return;
    }
    window.addEventListener('resize', placeTabs);
    window.addEventListener('load', placeTabs);
    els.exportBtn.addEventListener('click', exportStudy);
    els.panelBack.addEventListener('click', panelBack);
    document.addEventListener('click', onRefClick, true);
    els.quarterly.addEventListener('change', function () {
      var prefs = readJson(PREFS_KEY, {});
      prefs.edition = els.quarterly.value.slice(7);
      writeJson(PREFS_KEY, prefs);
      loadQuarterly(els.quarterly.value, null, null);
    });
    els.lesson.addEventListener('change', function () { loadLesson(els.lesson.value, 'overview'); });

    var params = new URLSearchParams(location.search);
    fetchJson(LANG + '/quarterlies/index.json').then(function (index) {
      state.index = Array.isArray(index) ? index : [];
      var wanted = params.get('quarterly');
      var id = state.index.some(function (q) { return q.id === wanted; }) ? wanted : defaultQuarterly();
      if (!id) throw new Error('Sem trimestres.');
      fillQuarterlySelect(id);
      return loadQuarterly(id, params.get('lesson'), params.get('day'));
    }).catch(function () {
      showStatus('Não foi possível obter a lista de lições da Escola Sabatina. É preciso ligação à Internet na primeira utilização.', 'danger');
    });
  }

  init();
})();
