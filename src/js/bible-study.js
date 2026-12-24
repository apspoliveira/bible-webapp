// biblia.html: read any chapter of the Bible; a click on a verse (or on a set of
// verses, or the whole chapter) opens the same deep study as a text of the Sabbath
// School lesson (SabbathStudy.renderPassage, sabbath-school-study.js).
// Address: biblia.html?book=<0-65>&chapter=3&verse=16&toVerse=18 (verse optional).
(function () {
  'use strict';

  var R = window.SabbathSchoolRefs;
  var Study = window.SabbathStudy;
  var BIBLE = window.BIBLE_PT || [];
  var NAMES = BIBLE.map(function (b) { return b.name; });
  var LAST_KEY = 'bibleStudy.last.v1';
  // ?pagina=1 (the app's /passagem): the study of the passage is the page itself, not a side panel
  // ?painel=1: only the study, inside the side panel of the practice pages (studypanel.js)
  var PANEL = new URLSearchParams(location.search).has('painel');
  var FULL = PANEL || new URLSearchParams(location.search).has('pagina');
  var chosen = { group: 'g-explain', subs: { 'g-explain': 'dicts' } };  // tabs kept from verse to verse in the panel
  var $ = function (id) { return document.getElementById(id); };

  var book = 0, chapter = 1;
  var selected = null;     // {from, to} in this chapter, shown in the panel
  var choosing = null;     // "Vários versículos": {first: verse or null}
  var stack = [];          // passages opened one from another in the panel
  var panel = null;

  function verses(b, c) { return (BIBLE[b] && BIBLE[b].chapters[c - 1]) || []; }

  function passage(b, c, from, to) {
    return { bookIdx: b, chapter: c, verseStart: from, chapterEnd: c, verseEnd: to || from };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // ---------- the passage typed by the person ----------

  function plain(text) {
    return String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.\s]+/g, '');
  }

  function findBook(text) {
    var wanted = plain(text);
    if (!wanted) return -1;
    var typed = String(text).trim().toLowerCase();  // with its accents: "jó" is Job, "jo" John
    var same = NAMES.findIndex(function (name) { return name.toLowerCase() === typed; });
    if (same !== -1) return same;
    if (wanted === 'jo') return NAMES.indexOf('João');
    var names = NAMES.map(plain);
    var exact = names.indexOf(wanted);
    if (exact !== -1) return exact;
    var abbrev = BIBLE.findIndex(function (b) { return plain(b.abbrev) === wanted; });
    if (abbrev !== -1) return abbrev;
    return names.findIndex(function (name) { return name.indexOf(wanted) === 0 || (wanted.indexOf(name) === 0 && wanted.length - name.length < 3); });
  }

  // "João 3:16-18", "Salmo 23", "Judas" → {book, chapter, from, to} or null
  function parse(text) {
    var m = String(text || '').trim().match(/^(\d?\s*[^\d]+?)\s*(?:(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?)?$/);
    if (!m) return null;
    var b = findBook(m[1]);
    var c = Number(m[2] || 1), from = Number(m[3] || 0), to = Number(m[4] || from);
    var count = b === -1 ? 0 : verses(b, c).length;
    if (!count || from > count || (m[3] && !from) || to < from) return null;
    return { book: b, chapter: c, from: from, to: Math.min(to, count) };
  }

  // ---------- the chapter ----------

  function fillChapters() {
    $('bsChapter').replaceChildren.apply($('bsChapter'), BIBLE[book].chapters.map(function (_, i) {
      var option = el('option', '', i + 1);
      option.value = i + 1;
      return option;
    }));
  }

  function showChapter(b, c) {
    if (b !== book || !$('bsChapter').options.length) { book = b; fillChapters(); }
    chapter = c;
    $('bsBook').value = book;
    $('bsChapter').value = chapter;
    $('bsTitle').textContent = NAMES[book] + ' ' + chapter;
    $('bsPrev').disabled = book === 0 && chapter === 1;
    $('bsNext').disabled = book === BIBLE.length - 1 && chapter === BIBLE[book].chapters.length;
    selected = null;
    setChoosing(false);
    $('bsText').replaceChildren.apply($('bsText'), verses(book, chapter).map(function (text, i) {
      var line = el('span', 'bs-verse');
      line.dataset.verse = i + 1;
      line.tabIndex = 0;
      line.setAttribute('role', 'button');
      if (i === 0 && text.length > 100) line.classList.add('bs-dropcap');
      line.appendChild(el('sup', '', i + 1));
      line.appendChild(document.createTextNode(text));
      return line;
    }));
    $('bsMeta').textContent = verses(book, chapter).length + ' versículos · ' + (book < 39 ? 'Antigo' : 'Novo') + ' Testamento';
    $('bsText').dataset.ch = chapter;
    renderEnd();
    renderSections(book, chapter);
    markMemo();
    closeGrid();
    updateProgress();
  }

  // the end of the chapter: a quiet card that leads on to the next one
  function renderEnd() {
    var old = document.getElementById('bsEnd');
    if (old) old.remove();
    var last = book === BIBLE.length - 1 && chapter === BIBLE[book].chapters.length;
    if (last) return;
    var nb = book, nc = chapter + 1;
    if (nc > BIBLE[book].chapters.length) { nb = book + 1; nc = 1; }
    var card = el('button', 'bs-end');
    card.id = 'bsEnd';
    card.type = 'button';
    card.appendChild(el('span', 'bs-end-eyebrow', 'Fim de ' + NAMES[book] + ' ' + chapter));
    card.appendChild(el('span', 'bs-end-next', 'Continuar em ' + NAMES[nb] + ' ' + nc + ' →'));
    card.addEventListener('click', function () { open(nb, nc, 0, 0, true); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('bsText').after(card);
  }

  // the chapter's sections (perícopes): a heading before each one, and a row of links to them
  var sectionsToken = 0;
  function renderSections(b, c) {
    var token = ++sectionsToken, outline = $('bsOutline');
    outline.classList.add('d-none');
    outline.replaceChildren();
    if (!Study.chapterSections) return;
    Study.chapterSections(b, c).then(function (list) {
      if (token !== sectionsToken || !list.length) return;
      var total = verses(b, c).length;
      list.forEach(function (s, i) {
        var first = $('bsText').querySelector('[data-verse="' + s.range.verseStart + '"]');
        if (!first) return;
        var last = s.range.chapterEnd === c ? s.range.verseEnd : total;
        var head = el('div', 'bs-section');
        head.id = 'bs-sec-' + i;
        var title = el('h3', 'bs-section-title', s.title);
        var go = el('button', 'bs-section-go btn btn-sm', 'Estudar a secção ›');
        go.type = 'button';
        go.setAttribute('aria-label', 'Estudar a secção ' + s.title + ' (versículos ' + s.range.verseStart + ' a ' + last + ')');
        go.addEventListener('click', function () { open(b, c, s.range.verseStart, last, true); });
        head.append(title, go);
        $('bsText').insertBefore(head, first);
        if (list.length > 1) {
          var jump = el('a', 'bs-outline-link', s.title);
          jump.href = '#' + head.id;
          jump.addEventListener('click', function (ev) { ev.preventDefault(); head.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
          outline.appendChild(jump);
        }
      });
      outline.classList.toggle('d-none', !outline.children.length);
    });
  }

  // a thin line in the chapter bar shows how far down the chapter you are
  var progressFrame = 0;
  function updateProgress() {
    cancelAnimationFrame(progressFrame);
    progressFrame = requestAnimationFrame(function () {
      var text = $('bsText'), bar = document.querySelector('.bs-progress i');
      if (!text || !bar) return;
      var box = text.getBoundingClientRect(), span = box.height - window.innerHeight * 0.6;
      var done = span > 0 ? Math.min(1, Math.max(0, (window.innerHeight * 0.2 - box.top) / span)) : 0;
      bar.style.transform = 'scaleX(' + done.toFixed(3) + ')';
    });
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);

  function markSelected(first) {
    Array.prototype.forEach.call($('bsText').querySelectorAll('.bs-verse'), function (line) {
      var v = Number(line.dataset.verse);
      var on = first ? v === first : !!selected && v >= selected.from && v <= selected.to;
      line.classList.toggle('bs-selected', on);
    });
    updatePick();
  }

  // ---------- the chosen verses: copy their text or a link to them ----------

  function selectedText() {
    if (!selected) return '';
    var lines = [];
    for (var v = selected.from; v <= selected.to; v++) lines.push((selected.to > selected.from ? v + ' ' : '') + (verses(book, chapter)[v - 1] || ''));
    var ref = R.formatPassage(passage(book, chapter, selected.from, selected.to), NAMES);
    return selected.to > selected.from ? lines.join('\n') + '\n— ' + ref : '“' + lines[0] + '” — ' + ref;
  }

  function selectedLink() {
    var base = window.parent !== window && window.parent.__BIBLIA_SHELL__ ? '/app/estudar/biblia' : location.pathname;
    return location.origin + base + '?book=' + book + '&chapter=' + chapter + '&verse=' + selected.from + (selected.to > selected.from ? '&toVerse=' + selected.to : '');
  }

  function updatePick() {
    var box = $('bsPick');
    if (!box) return;
    box.classList.toggle('d-none', !selected);
    $('bsCopied').textContent = '';
    if (selected) $('bsPickLabel').textContent = R.formatPassage(passage(book, chapter, selected.from, selected.to), NAMES);
  }

  function copy(text, done) {
    var ok = function () { $('bsCopied').textContent = done; setTimeout(function () { $('bsCopied').textContent = ''; }, 1800); };
    function legacy() {
      var area = el('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (e) { /* blocked */ }
      area.remove();
      if (copied) ok(); else { $('bsCopied').textContent = 'Não foi possível copiar'; setTimeout(function () { $('bsCopied').textContent = ''; }, 2500); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, legacy);
    else legacy();
  }

  // verses on the person's memorisation list carry a small bookmark
  function markMemo() {
    var api = window.BibleMemoList;
    if (!api || !api.getAll) return;
    var items = api.getAll().filter(function (i) { return i.bookIdx === book && i.chapter === chapter; });
    Array.prototype.forEach.call($('bsText').querySelectorAll('.bs-verse'), function (line) {
      var v = Number(line.dataset.verse);
      var on = items.some(function (i) { return v >= i.verseStart && v <= (i.verseEnd || i.verseStart); });
      var mark = line.querySelector('.bs-memo-mark');
      if (on && !mark) {
        mark = el('i', 'bs-memo-mark bi bi-bookmark-star-fill');
        mark.setAttribute('role', 'img');
        mark.setAttribute('aria-label', 'Na lista de memorização');
        mark.title = 'Na lista de memorização';
        line.appendChild(mark);
      } else if (!on && mark) mark.remove();
    });
  }
  window.addEventListener('memolistchange', markMemo);

  // ---------- all the chapters of the book, as a grid ----------

  function closeGrid(focus) {
    var grid = $('bsChapterGrid');
    if (!grid || grid.classList.contains('d-none')) return;
    grid.classList.add('d-none');
    $('bsChapterBtn').setAttribute('aria-expanded', 'false');
    if (focus) $('bsChapterBtn').focus();
  }

  function openGrid() {
    var grid = $('bsChapterGrid');
    grid.setAttribute('aria-label', 'Capítulos de ' + NAMES[book]);
    grid.replaceChildren(el('p', 'bs-grid-title', NAMES[book]));
    var cells = el('div', 'bs-grid-cells');
    BIBLE[book].chapters.forEach(function (_, i) {
      var cell = el('button', 'bs-grid-cell' + (i + 1 === chapter ? ' is-current' : ''), i + 1);
      cell.type = 'button';
      cell.setAttribute('aria-label', NAMES[book] + ' ' + (i + 1));
      if (i + 1 === chapter) cell.setAttribute('aria-current', 'true');
      cell.addEventListener('click', function () { open(book, i + 1, 0, 0, true); });
      cells.appendChild(cell);
    });
    grid.appendChild(cells);
    grid.classList.remove('d-none');
    $('bsChapterBtn').setAttribute('aria-expanded', 'true');
    var now = cells.querySelector('.is-current');
    if (now) now.focus({ preventScroll: true });
  }

  function address() {
    var query = '?book=' + book + '&chapter=' + chapter;
    if (selected) query += '&verse=' + selected.from + (selected.to > selected.from ? '&toVerse=' + selected.to : '');
    return query + (PANEL ? '&painel=1' : FULL ? '&pagina=1' : '');
  }

  function remember(push) {
    if (PANEL) return;   // a verse being practised is not where the Bible reading stopped
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ book: book, chapter: chapter })); } catch (e) { /* private mode */ }
    document.title = NAMES[book] + ' ' + chapter + (selected ? ':' + selected.from + (selected.to > selected.from ? '-' + selected.to : '') : '') + ' — Bíblia';
    if (address() !== location.search) history[push ? 'pushState' : 'replaceState'](null, '', address());
  }

  // from 0: the chapter, without a panel
  function open(b, c, from, to, push) {
    if (b !== book || c !== chapter || !$('bsText').children.length) showChapter(b, c);
    selected = from ? { from: from, to: to || from } : null;
    markSelected();
    remember(push);
    if (!selected) { if (panel) panel.hide(); return; }
    var line = $('bsText').querySelector('[data-verse="' + selected.from + '"]');
    showPassage(passage(book, chapter, selected.from, selected.to), false);
    if (line) line.scrollIntoView({ block: 'nearest' });
  }

  function turnChapter(step) {
    var b = book, c = chapter + step;
    if (c < 1) { b--; if (b < 0) return; c = BIBLE[b].chapters.length; }
    if (c > BIBLE[b].chapters.length) { b++; if (b >= BIBLE.length) return; c = 1; }
    open(b, c, 0, 0, true);
    window.scrollTo(0, 0);
  }

  // ---------- several verses ----------

  function setChoosing(on) {
    choosing = on ? { first: null } : null;
    $('bsRange').classList.toggle('active', on);
    $('bsRange').setAttribute('aria-pressed', String(on));
    $('bsHint').classList.toggle('d-none', !on);
    $('bsHint').textContent = on ? 'Clique no primeiro versículo do conjunto.' : '';
  }

  function clickVerse(v, extend) {
    if (choosing && choosing.first === null) {
      choosing.first = v;
      markSelected(v);
      $('bsHint').textContent = 'Agora clique no último versículo do conjunto.';
      return;
    }
    var first = choosing ? choosing.first : extend && selected ? selected.from : v;
    setChoosing(false);
    open(book, chapter, Math.min(first, v), Math.max(first, v), true);
  }

  // ---------- the study panel ----------

  function toolLinks(p) {
    var at = 'book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart;
    var last = p.chapterEnd === p.chapter ? p.verseEnd : verses(p.bookIdx, p.chapter).length;
    return {
      crossrefs: 'crossrefs.html?' + at,
      explorer: 'crossrefs.html?' + at + '&toChapter=' + p.chapterEnd + '&toVerse=' + p.verseEnd + '&sources=all',
      commentary: 'commentary.html?book=' + R.COMMENTARY_IDS[p.bookIdx] + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      prophecy: 'study-library.html?collection=prophecy&scope=all&bibleBook=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart,
      practice: 'index.html?' + at,
      memo: {
        bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, verseEnd: last,
        reference: R.formatPassage(passage(p.bookIdx, p.chapter, p.verseStart, last), NAMES), source: 'biblia', context: 'Bíblia'
      }
    };
  }

  function practise(passages, button) {
    var openFull = function () { return window.FreePracticeLink.openPassages(passages, 'Bíblia'); };
    if (button && window.InlinePractice) {
      return window.InlinePractice.toggle(button, window.FreePracticeLink.verseLines(passages), { openFull: openFull });
    }
    return openFull();
  }

  function iconed(node, iconName, label) {
    var i = el('i', 'bi ' + iconName);
    i.setAttribute('aria-hidden', 'true');
    node.replaceChildren(i, document.createTextNode(' ' + label));
    return node;
  }

  function link(label, href, iconName, className) {
    var a = iconed(el('a', className || 'btn btn-sm ss-soft'), iconName, label);
    a.href = href;
    return a;
  }

  function memoButton(p) {
    var memo = toolLinks(p).memo, api = window.BibleMemoList;
    var key = api.makeKey(memo.bookIdx, memo.chapter, memo.verseStart, memo.verseEnd);
    var b = el('button');
    b.type = 'button';
    function refresh() {
      var saved = api.has(key);
      b.className = 'btn btn-sm ss-soft' + (saved ? ' ss-soft-on' : '');
      iconed(b, saved ? 'bi-star-fill' : 'bi-star', saved ? 'Na lista de memorização' : 'Memorizar');
      b.setAttribute('aria-pressed', String(saved));
    }
    b.addEventListener('click', function () { api.toggle(memo); refresh(); });
    refresh();
    return b;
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
    var free = iconed(el('button', 'btn btn-outline-success btn-sm free-practice-btn'), 'bi-pencil-square', 'Prática livre');
    free.type = 'button';
    free.setAttribute('aria-expanded', 'false');
    if (window.InlinePractice) window.InlinePractice.mark(free, window.FreePracticeLink.verseLines([p]));
    free.addEventListener('click', function () { practise([p], free); });
    var extra = [];
    if (!FULL || PANEL) {
      extra.push(link('Página da passagem', 'biblia.html?book=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart +
        (p.verseEnd > p.verseStart && p.chapterEnd === p.chapter ? '&toVerse=' + p.verseEnd : '') + '&pagina=1', 'bi-arrows-fullscreen'));
    }
    var tools = toolGroups(link('Explorador (todas as fontes)', links.explorer, 'bi-diagram-3-fill', 'btn btn-primary btn-sm'), extra,
      [memoButton(p), link('Treinar', links.practice, 'bi-pencil'), free]);
    return tools;
  }

  function renderPanel() {
    var p = stack[stack.length - 1];
    $('bsPanelTitle').textContent = R.formatPassage(p, NAMES);
    $('bsPanelBack').classList.toggle('d-none', stack.length < 2);
    $('bsVerseNav').classList.toggle('d-none', stack.length > 1 || p.verseStart !== p.verseEnd);
    $('bsPrevVerse').disabled = p.verseStart <= 1;
    $('bsNextVerse').disabled = p.verseEnd >= verses(p.bookIdx, p.chapter).length;
    var deep = el('div', 'ss-deep');
    $('bsPanelBody').replaceChildren(quickTools(p), deep);
    $('bsPanelBody').scrollTop = 0;
    Study.renderPassage(deep, p, { links: toolLinks(p), memoButton: memoButton });
    // not on the text: it would show the verse being memorised
    if (PANEL && stack.length === 1) restoreTabs(deep);
  }

  function tabId(button) { return button.id.replace(/^sst\d+-tab-/, ''); }

  function restoreTabs(deep) {
    var group = chosen.group, sub = chosen.subs[group];
    [group, sub].forEach(function (id) {
      var button = id && deep.querySelector('[role="tab"][id$="-tab-' + id + '"]');
      if (button) button.click();
    });
  }

  function rememberTab(ev) {
    var button = ev.target.closest && ev.target.closest('[role="tab"]');
    if (!button) return;
    if (button.parentNode.classList.contains('ss-blocktabs')) chosen.group = tabId(button);
    else if (button.parentNode.classList.contains('ss-nested') && tabId(button) !== 'text') chosen.subs[chosen.group] = tabId(button);
  }

  // nested: opened from a reference inside the panel ("Voltar" returns to the previous one)
  function showPassage(p, nested) {
    if (!nested) stack = [];
    stack.push(p);
    renderPanel();
    if (FULL) return;
    if (!panel && window.bootstrap) panel = window.bootstrap.Offcanvas.getOrCreateInstance($('bsPanel'));
    if (panel) panel.show();
  }

  function turnVerse(step) {
    if (!selected) return;
    var to = selected.from + step;
    if (to >= 1 && to <= verses(book, chapter).length) open(book, chapter, to, 0, false);
  }

  // Bible references inside the panel open their own study
  function onRefClick(ev) {
    var a = ev.target.closest && ev.target.closest('a.ref');
    if (!a || !$('bsPanel').contains(a)) return;
    ev.preventDefault();
    ev.stopPropagation();
    var p = Study.passageFromKey(a.dataset.passage) || Study.passageFromRef(a.dataset.ref);
    if (!p) return;
    var card = $('refCard');
    if (card) card.classList.add('d-none');
    showPassage(p, true);
  }

  // ---------- start ----------

  function fromAddress() {
    var q = new URLSearchParams(location.search), last = {};
    try { last = JSON.parse(localStorage.getItem(LAST_KEY) || '{}') || {}; } catch (e) { /* first visit */ }
    var b = Number(q.has('book') ? q.get('book') : last.book || 0);
    var c = Number((q.has('book') ? q.get('chapter') : last.chapter) || 1);
    if (!verses(b, c).length) { b = 0; c = 1; }
    var count = verses(b, c).length, from = Number(q.get('verse') || 0), to = Number(q.get('toVerse') || from);
    if (!(from >= 1 && from <= count)) from = to = 0;
    open(b, c, from, Math.min(Math.max(to, from), count), false);
  }

  function init() {
    if (!BIBLE.length || !R || !Study) {
      $('bsText').textContent = 'Não foi possível carregar a Bíblia local (data/bible_pt.js).';
      return;
    }
    Study.setPractice(practise);
    document.body.classList.toggle('bs-full', FULL);
    document.body.classList.toggle('bs-painel', PANEL);
    if (PANEL) {
      document.documentElement.classList.add('is-embedded');   // no navigation of its own
      $('bsPanelBody').addEventListener('click', rememberTab);
      // outside the app, links leave the panel (inside it, the app follows them)
      if (!window.parent.__BIBLIA_SHELL__) {
        $('bsPanelBody').addEventListener('click', function (ev) {
          var a = ev.target.closest && ev.target.closest('a[href]:not(.ref)');
          if (a && !a.target) a.target = '_top';
        }, true);
      }
    }
    $('bsBook').replaceChildren.apply($('bsBook'), NAMES.map(function (name, i) {
      var option = el('option', '', name);
      option.value = i;
      return option;
    }));
    $('bsBook').addEventListener('change', function () { open(Number(this.value), 1, 0, 0, true); });
    $('bsChapter').addEventListener('change', function () { open(book, Number(this.value), 0, 0, true); });
    $('bsPrev').addEventListener('click', function () { turnChapter(-1); });
    $('bsNext').addEventListener('click', function () { turnChapter(1); });
    $('bsGo').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var found = parse($('bsRef').value);
      $('bsError').classList.toggle('d-none', !!found);
      $('bsError').textContent = found ? '' : 'Não encontrei essa passagem. Escreva, por exemplo, «João 3:16» ou «Salmos 23».';
      if (found) open(found.book, found.chapter, found.from, found.to, true);
    });
    $('bsRange').addEventListener('click', function () { var on = !choosing; setChoosing(on); if (!on) markSelected(); });
    $('bsWhole').addEventListener('click', function () { open(book, chapter, 1, verses(book, chapter).length, true); });
    $('bsText').addEventListener('click', function (ev) {
      var line = ev.target.closest('.bs-verse');
      if (line && !String(window.getSelection() || '').trim()) clickVerse(Number(line.dataset.verse), ev.shiftKey);
    });
    $('bsText').addEventListener('keydown', function (ev) {
      var line = ev.target.closest('.bs-verse');
      if (!line || (ev.key !== 'Enter' && ev.key !== ' ')) return;
      ev.preventDefault();
      clickVerse(Number(line.dataset.verse), ev.shiftKey);
    });
    $('bsText').addEventListener('mousedown', function (ev) { if (ev.shiftKey) ev.preventDefault(); });  // no text selection
    // a chosen sub-tab slides into view when the row scrolls sideways
    $('bsPanel').addEventListener('click', function (ev) {
      var tab = ev.target.closest('.ss-nested .nav-link');
      if (tab && tab.scrollIntoView) tab.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    });
    $('bsCopyText').addEventListener('click', function () { copy(selectedText(), 'Texto copiado ✓'); });
    $('bsCopyLink').addEventListener('click', function () { copy(selectedLink(), 'Ligação copiada ✓'); });
    $('bsChapterBtn').addEventListener('click', function () { if ($('bsChapterGrid').classList.contains('d-none')) openGrid(); else closeGrid(true); });
    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('#bsChapterGrid, #bsChapterBtn')) closeGrid();
    });
    $('bsChapterGrid').addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.stopPropagation(); closeGrid(true); }
    });
    // the keyboard: arrows walk the verses; N / P turn the verse in the panel; Alt + arrows turn the chapter
    $('bsText').addEventListener('keydown', function (ev) {
      var line = ev.target.closest('.bs-verse');
      if (!line || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      var all = Array.prototype.slice.call($('bsText').querySelectorAll('.bs-verse'));
      var at = all.indexOf(line), to = -1;
      if (ev.key === 'ArrowDown') to = Math.min(all.length - 1, at + 1);
      else if (ev.key === 'ArrowUp') to = Math.max(0, at - 1);
      else if (ev.key === 'Home') to = 0;
      else if (ev.key === 'End') to = all.length - 1;
      if (to < 0) return;
      ev.preventDefault();
      all[to].focus();
    });
    document.addEventListener('keydown', function (ev) {
      var typing = /^(INPUT|SELECT|TEXTAREA)$/.test((ev.target.tagName || '')) || ev.target.isContentEditable;
      if (ev.altKey && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) { ev.preventDefault(); turnChapter(ev.key === 'ArrowLeft' ? -1 : 1); return; }
      if (typing || ev.ctrlKey || ev.metaKey || ev.altKey || !selected || stack.length > 1) return;
      if (ev.key === 'n' || ev.key === 'N') turnVerse(1);
      else if (ev.key === 'p' || ev.key === 'P') turnVerse(-1);
    });
    $('bsPrevVerse').addEventListener('click', function () { turnVerse(-1); });
    $('bsNextVerse').addEventListener('click', function () { turnVerse(1); });
    $('bsPanelBack').addEventListener('click', function () { if (stack.length > 1) { stack.pop(); renderPanel(); } });
    $('bsPanel').addEventListener('show.bs.offcanvas', function () { document.body.classList.add('bs-open'); });
    $('bsPanel').addEventListener('hidden.bs.offcanvas', function () {
      document.body.classList.remove('bs-open');
      selected = null;
      markSelected();
      remember(false);
    });
    document.addEventListener('click', onRefClick, true);
    window.addEventListener('popstate', fromAddress);
    fromAddress();
  }

  window.BibleStudy = {
    parse: parse,
    show: function (b, c, verse) {
      if (b === book && c === chapter && selected && selected.from === verse && stack.length === 1) return;
      open(b, c, verse, verse, false);
    }
  };
  init();
})();
