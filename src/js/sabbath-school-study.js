// Deep study for the Sabbath School page (escola-sabatina.html): brings every
// resource of the app to a lesson passage (texts and versions, Hebrew/Greek
// with Strong's lexicons and concordance, LXX, TSK, Thompson/Nave/Torrey
// topics, all dictionaries, the SDA Bible Commentary, the study library) and
// builds a whole-lesson analysis (glossary, key original words, recurring
// topics, "bridge" texts, links between the lesson's own texts, videos).
//
// Everything heavy loads on demand through DataLoader; nothing here touches
// the network except the app's own server (commentary JSON, video listings).
window.SabbathStudy = (function () {
  'use strict';

  var R = window.SabbathSchoolRefs;
  var DL = window.DataLoader;
  var BIBLE = window.BIBLE_PT || [];
  var MAX_VERSES = 40;        // verses rendered at once in a tab before "show all"
  var MAX_OCCURRENCES = 150;  // concordance lines rendered before "show all"
  var LONG_TEXT = 6000;       // characters; longer dictionary entries fill in when opened
  // the page may live under /app/…: local data and API addresses start at the site root then
  var DATA_BASE = window.__DATA_BASE__ || '';
  var practiceHandler = null; // fn(passages): sends verses to the free practice (set by the page)

  // ---------- DOM helpers ----------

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

  function btn(label, iconName, className) {
    var b = el('button', className || 'btn btn-sm ss-soft');
    b.type = 'button';
    if (iconName) { b.appendChild(icon(iconName)); if (label) b.appendChild(document.createTextNode(' ')); }
    if (label) b.appendChild(document.createTextNode(label));
    return b;
  }

  function note(text, kind) {
    return el('div', 'alert alert-' + (kind || 'secondary') + ' py-2 small mb-2', text);
  }

  // A tab's explanation, one click away instead of a paragraph above the content (NN/g 8: it competes with what matters)
  function helpFold(pane, text, label) {
    var d = el('details', 'ss-opts ss-help');
    d.appendChild(el('summary', '', label || 'Como usar'));
    d.appendChild(el('div', 'ss-opts-body', text));
    pane.appendChild(d);
    return d;
  }

  // Rows shaped like the results, shown at once (under 400 ms the wait is not felt as a wait), with the text for screen readers
  function loadingRows(text, rows) {
    var d = el('div', 'ss-skel-list');
    d.setAttribute('role', 'status');
    d.appendChild(el('span', 'visually-hidden', text || 'A carregar…'));
    for (var i = 0; i < (rows || 3); i++) {
      var r = el('div', 'ss-skel-row');
      r.setAttribute('aria-hidden', 'true');
      r.append(el('span', 'ss-skel ss-skel-pill'), el('span', 'ss-skel ss-skel-line'), el('span', 'ss-skel ss-skel-line ss-skel-short'));
      d.appendChild(r);
    }
    return d;
  }

  function loading(text) {
    var d = el('div', 'd-flex align-items-center gap-2 text-secondary small py-2');
    var s = el('span', 'spinner-border spinner-border-sm');
    s.setAttribute('aria-hidden', 'true');
    d.appendChild(s);
    d.appendChild(document.createTextNode(text || 'A carregar…'));
    return d;
  }

  function htmlBlock(html, className) {
    var d = el('div', className || 'ss-res-text');
    d.innerHTML = html; // produced by BibleRefs (escaped markup with <a class="ref">)
    return d;
  }

  function linkedText(text, className) {
    return window.BibleRefs ? htmlBlock(window.BibleRefs.linkify(String(text || '')), className)
      : el('div', className || 'ss-res-text', text);
  }

  // A passage link: hover preview by refs.js (data-ref), click opens the
  // deep study of the whole passage (data-passage, handled by the page).
  function refLink(p, label) {
    var a = el('a', 'ref', label || R.formatPassage(p, names()));
    a.href = '#';
    a.dataset.ref = [p.bookIdx, p.chapter, p.verseStart, p.chapterEnd === p.chapter ? p.verseEnd : p.verseStart].join('.');
    a.dataset.passage = R.passageKey(p);
    return a;
  }

  function names() { return BIBLE.map(function (b) { return b.name; }); }

  function passageFromKey(key) {
    var n = String(key || '').split('.').map(Number);
    if (n.length !== 5 || n.some(isNaN)) return null;
    return { bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[3], verseEnd: n[4] };
  }

  function passageFromRef(ref) {
    var n = String(ref || '').split('.').map(Number);
    if (n.length < 3 || n.some(isNaN)) return null;
    return { bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[1], verseEnd: n[3] || n[2] };
  }

  // ---------- free practice from any list of references ----------

  // Every Bible reference in a piece of resource HTML/text (links made by BibleRefs).
  function refsFromHtml(html) {
    var out = [];
    String(html || '').replace(/data-ref="([\d.]+)"/g, function (m, ref) {
      var p = passageFromRef(ref);
      if (p) out.push(p);
      return m;
    });
    return out;
  }

  function refsFromText(text, portuguese) {
    if (!window.BibleRefs || !text) return [];
    return refsFromHtml(portuguese ? window.BibleRefs.linkifyPortuguese(String(text)) : window.BibleRefs.linkify(String(text)));
  }

  // The references rendered inside an element (a.ref links).
  function refsIn(root) {
    var out = [];
    Array.prototype.forEach.call(root.querySelectorAll('a.ref'), function (a) {
      var p = passageFromKey(a.dataset.passage) || passageFromRef(a.dataset.ref);
      if (p) out.push(p);
    });
    return out;
  }

  function countVerses(passages) {
    return window.FreePracticeLink ? window.FreePracticeLink.verseLines(passages).length : passages.length;
  }

  // A "Prática livre" button for a list of passages (an array, or a function
  // that returns it at click time). Null when there is nothing to practise.
  function practiceBtn(passages, label, className, origin) {
    if (!practiceHandler || !window.FreePracticeLink) return null;
    var lazy = typeof passages === 'function';
    var n = lazy ? 0 : countVerses(passages);
    if (!lazy && !n) return null;
    var text = (label || 'Prática livre') + (n ? ' (' + n + (n === 1 ? ' versículo)' : ' versículos)') : '');
    var b = btn(text, 'bi-pencil-square', (className || 'btn btn-outline-success btn-sm ss-practice-btn') + ' free-practice-btn');
    b.title = 'Escrever estes versículos de memória aqui mesmo, um por linha (Tab completa as palavras)';
    b.setAttribute('aria-expanded', 'false');
    if (!lazy && window.InlinePractice) window.InlinePractice.mark(b, window.FreePracticeLink.verseLines(passages));
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var list = lazy ? passages() : passages;
      if (list && list.length) practiceHandler(list, b, origin);
    });
    return b;
  }

  function appendPractice(container, passages, label, className) {
    var b = practiceBtn(passages, label, className);
    if (b) container.appendChild(b);
    return b;
  }

  function load(groups) {
    groups = [].concat(groups).filter(function (g) { return g && !DL.isLoaded(g); });
    return groups.length ? DL.loadMany(groups) : Promise.resolve(true);
  }

  function sizeOf(groups) {
    var missing = [].concat(groups).filter(function (g) { return !DL.isLoaded(g); });
    return missing.length ? Math.max(1, Math.round(DL.sizeMb(missing))) : 0;
  }

  function isOT(p) { return p.bookIdx < 39; }

  // ---------- Bible text ----------

  function verseText(globalName, b, c, v) {
    var bible = window[globalName];
    var book = bible && bible[b];
    var ch = book && book.chapters && book.chapters[c - 1];
    return (ch && ch[v - 1]) || '';
  }

  function versesOf(p) {
    var list = [];
    for (var c = p.chapter; c <= p.chapterEnd; c++) {
      var chapter = BIBLE[p.bookIdx] && BIBLE[p.bookIdx].chapters[c - 1];
      if (!chapter) continue;
      var from = c === p.chapter ? p.verseStart : 1;
      var to = c === p.chapterEnd ? Math.min(p.verseEnd, chapter.length) : chapter.length;
      for (var v = from; v <= to; v++) list.push({ bookIdx: p.bookIdx, chapter: c, verse: v });
    }
    return list;
  }

  function verseLabel(item, multiChapter) {
    return (multiChapter ? item.chapter + ':' : '') + item.verse;
  }

  function verseKey(item) { return item.bookIdx + '.' + item.chapter + '.' + item.verse; }

  // Renders `items` in chunks of MAX_VERSES with a "show more" button.
  function chunked(container, items, renderItem) {
    var shown = 0;
    var more = btn('', 'bi-chevron-down', 'btn btn-link btn-sm px-0');
    function next() {
      var end = Math.min(items.length, shown + MAX_VERSES);
      for (; shown < end; shown++) container.insertBefore(renderItem(items[shown], shown), more);
      if (shown >= items.length) more.remove();
      else more.lastChild.textContent = ' Mostrar mais ' + Math.min(MAX_VERSES, items.length - shown) + ' de ' + (items.length - shown);
    }
    more.appendChild(document.createTextNode(''));
    more.addEventListener('click', next);
    container.appendChild(more);
    next();
  }

  // ---------- pericopes (section titles, data/pericopes_pt_BSB.tsv) ----------

  var pericopes = null;
  function loadPericopes() {
    if (!pericopes) {
      pericopes = fetch(DATA_BASE + 'data/pericopes_pt_BSB.tsv').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (text) {
        return text.split('\n').slice(1).map(function (line) {
          var cols = line.split('\t');
          if (cols.length < 3 || !/^\d{8}$/.test(cols[0]) || !/^\d{8}$/.test(cols[1])) return null;
          return { start: Number(cols[0]), end: Number(cols[1]), title: cols[2].trim() };
        }).filter(Boolean);
      }).catch(function () { return []; });
    }
    return pericopes;
  }

  function code(b, c, v) { return (b + 1) * 1000000 + c * 1000 + v; }

  function pericopesFor(p) {
    var from = code(p.bookIdx, p.chapter, p.verseStart);
    var to = code(p.bookIdx, p.chapterEnd, p.verseEnd);
    return loadPericopes().then(function (list) {
      return list.filter(function (x) { return x.start <= to && x.end >= from; });
    });
  }

  function pericopeRange(x) {
    var b = Math.floor(x.start / 1000000) - 1;
    return {
      bookIdx: b, chapter: Math.floor(x.start / 1000) % 1000, verseStart: x.start % 1000,
      chapterEnd: Math.floor(x.end / 1000) % 1000, verseEnd: x.end % 1000
    };
  }

  // ---------- automatic translation (English resources -> Portuguese) ----------
  //
  // English texts (Hebrew/Greek lexicons, Thompson/Nave/Torrey, the English
  // dictionaries, the commentary, video titles) are translated by themselves
  // as soon as they become visible (an open entry, a tab on screen). Only the
  // text between the Bible-reference links is translated, piece by piece, so
  // the links keep working. One queue for the whole page; translations are
  // cached by LocalTranslation (local server, the browser's own translator or
  // MyMemory). "Ver original" switches back to the English.

  var TR = { queue: Promise.resolve(), error: null, observer: null };
  var EN_WORDS = /\b(the|of|and|to|in|is|was|for|with|his|by|that|which|from|be|are|he|it|this|or|an|not|who|were|their|they|have|had|him|them|into|upon|unto|lesson|summary|panel|prophetic)\b/gi;
  var PT_WORDS = /\b(o|os|de|do|da|dos|das|em|no|na|que|para|com|não|uma|um|ao|pelo|pela|é|são|lição|escola|sabatina|trimestre)\b/gi;

  function looksEnglish(text) {
    var en = (String(text).match(EN_WORDS) || []).length;
    var pt = (String(text).match(PT_WORDS) || []).length;
    return en > 0 && en > pt;
  }

  function translateString(text) {
    if (window.LocalTranslation) return window.LocalTranslation.translateText(text);
    return Promise.reject(new Error('o tradutor não está disponível nesta página'));
  }

  // Keeps line breaks and the spaces around each piece.
  function translatePiece(text) {
    return String(text).split(/(\n+)/).reduce(function (promise, part) {
      return promise.then(function (acc) {
        var m = part.match(/^(\s*)([\s\S]*?)(\s*)$/);
        if (!/[A-Za-z]{3,}/.test(m[2])) return acc.concat(part);
        return translateString(m[2]).then(function (t) { return acc.concat(m[1] + t + m[3]); });
      });
    }, Promise.resolve([])).then(function (parts) { return parts.join(''); });
  }

  // Text nodes worth translating: not inside links, not bare references.
  function translatableNodes(root) {
    var out = [];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      if (n.parentNode.closest('a, code, .ss-tr-tools, .ss-tr-orig')) continue;
      var rest = n.nodeValue.replace(/\b(?:[1-3]\s?)?[A-Z][a-z]{1,4}\.?\s\d+(?::\d+)?/g, '');
      if (/[A-Za-z]{3,}/.test(rest)) out.push(n);
    }
    return out;
  }

  function enqueue(job) {
    var run = TR.queue.then(job);
    TR.queue = run.catch(function () {});
    return run;
  }

  // mode 'name': a title (topic, dictionary headword, video) → "Tradução · Original".
  function translateElement(target, mode) {
    if (target.__translated) return;
    target.__translated = true;
    var pairs = translatableNodes(target).map(function (node) { return { node: node, en: node.nodeValue, pt: null }; });
    if (!pairs.length) return;
    var tools = null;
    if (mode !== 'name' && mode !== 'quiet') {
      tools = el('div', 'ss-tr-tools small text-secondary', 'A traduzir para português…');
      target.parentNode.insertBefore(tools, target.nextSibling);
    }
    target.classList.add('ss-tr-pending');
    enqueue(function () {
      if (TR.error) throw TR.error;
      var i = 0;
      function next() {
        if (i >= pairs.length) return null;
        var pair = pairs[i++];
        return translatePiece(pair.en).then(function (pt) {
          pair.pt = pt;
          pair.node.nodeValue = pt;
          return next();
        });
      }
      return next();
    }).then(function () {
      target.classList.remove('ss-tr-pending');
      if (mode === 'quiet') return;  // a preview line: the full moment below has the original and the switch
      if (mode === 'name') {
        var en = pairs.map(function (x) { return x.en; }).join('').trim();
        var pt = pairs.map(function (x) { return x.pt; }).join('').trim();
        if (normalize(en) !== normalize(pt)) target.appendChild(el('span', 'ss-tr-orig', ' · ' + en));
        return;
      }
      var showingPt = true;
      var toggle = btn('Ver original (inglês)', null, 'btn btn-link btn-sm p-0 align-baseline');
      toggle.addEventListener('click', function () {
        showingPt = !showingPt;
        pairs.forEach(function (x) { x.node.nodeValue = showingPt ? x.pt : x.en; });
        toggle.lastChild.textContent = showingPt ? 'Ver original (inglês)' : 'Ver tradução';
      });
      tools.replaceChildren(icon('bi-translate'), document.createTextNode(' Tradução automática · '), toggle);
    }, function (error) {
      target.classList.remove('ss-tr-pending');
      if (!TR.error) TR.error = error;
      // keep whatever was already translated; offer to try again
      target.__translated = false;
      pairs.forEach(function (x) { if (x.pt === null) return; x.node.nodeValue = x.pt; });
      if (!tools) return;
      var retry = btn('Tentar de novo', 'bi-arrow-clockwise', 'btn btn-link btn-sm p-0 align-baseline');
      retry.addEventListener('click', function () {
        TR.error = null;
        tools.remove();
        pairs.forEach(function (x) { x.node.nodeValue = x.en; });
        translateElement(target, mode);
      });
      tools.replaceChildren(document.createTextNode('Tradução automática indisponível (' + ((error && error.message) || 'erro') + '); texto original em inglês. '), retry);
    });
  }

  // Translate when the element is on screen (closed <details> and hidden
  // tabs are not), so only what is actually read spends translations.
  function autoTranslate(target, mode) {
    if (!target) return;
    if (typeof IntersectionObserver === 'undefined') { setTimeout(function () { translateElement(target, mode); }, 0); return; }
    if (!TR.observer) {
      TR.observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          TR.observer.unobserve(e.target);
          translateElement(e.target, e.target.__trMode);
        });
      }, { rootMargin: '150px' });
    }
    target.__trMode = mode;
    TR.observer.observe(target);
  }

  // Lexicon/commentary text: a translation the user already made with the
  // old "Traduzir" button (BdbTranslate cache) is used as is; otherwise it
  // translates automatically.
  function translateButton(key, englishText, target, linkRefs) {
    var cached = window.BdbTranslate && window.BdbTranslate.getCached(key);
    if (cached) {
      setTimeout(function () { target.replaceChildren(linkRefs ? linkedText(cached) : el('div', 'ss-res-text', cached)); }, 0);
      return el('div', 'ss-tr-tools small text-secondary', 'Tradução automática');
    }
    autoTranslate(target);
    return null;
  }

  // A dictionary/lexicon entry as <details>: long texts fill in when opened.
  function entryDetails(name, text, options) {
    options = options || {};
    var d = el('details', 'ss-entry');
    var s = el('summary', 'ss-entry-name');
    var nameEl = el('span', null, name);
    s.appendChild(nameEl);
    if (options.translateName) autoTranslate(nameEl, 'name');
    if (options.badge) s.appendChild(el('span', 'badge text-bg-light border ms-2 fw-normal', options.badge));
    d.appendChild(s);
    var body = el('div', 'ss-entry-body');
    d.appendChild(body);
    var filled = false;
    function fill() {
      if (filled) return;
      filled = true;
      var textBox = el('div');
      if (options.html) textBox.appendChild(htmlBlock(options.html));
      else textBox.appendChild(options.linkRefs === false ? el('div', 'ss-res-text', text) : linkedText(text));
      body.appendChild(textBox);
      if (options.translateKey) {
        var t = translateButton(options.translateKey, text, textBox, options.linkRefs !== false);
        if (t) body.appendChild(t);
      }
      if (options.extra) options.extra(body);
      if (options.practice !== false) {
        var refs = options.html ? refsFromHtml(options.html) : refsFromText(text);
        appendPractice(body, refs, 'Prática livre com as referências desta entrada', 'btn btn-outline-success btn-sm ss-practice-btn d-block mt-2');
      }
    }
    if (options.open) { d.open = true; fill(); }
    d.addEventListener('toggle', function () { if (d.open) fill(); });
    if (!options.open && String(text || '').length <= LONG_TEXT && !options.extra) {
      // short entries are cheap: render now so the browser's find (Ctrl+F) sees them
      fill();
    }
    return d;
  }

  // ---------- tabs ----------

  // level 'block': the few big groups (pills); level 'nested': the sections inside a group
  var tabSeq = 0;
  function tabs(container, specs, level) {
    if (level === 'block') container.style.containerType = 'inline-size';
    var nav = el('div', level === 'block' ? 'ss-subtabs ss-blocktabs nav nav-pills flex-nowrap gap-1 mb-3' :
      level === 'nested' ? 'ss-subtabs ss-nested nav nav-underline flex-nowrap mb-3' : 'ss-subtabs nav nav-underline flex-nowrap mb-3');
    nav.setAttribute('role', 'tablist');
    var panes = el('div');
    container.appendChild(nav);
    container.appendChild(panes);
    var built = {};
    var uid = 'sst' + (++tabSeq) + '-';
    var buttons = specs.map(function (spec) {
      var b = btn(spec.label, spec.icon, level === 'block' ? 'nav-link px-3 py-1' : 'nav-link px-2 py-1 small');
      b.setAttribute('role', 'tab');
      b.id = uid + 'tab-' + spec.id;
      b.setAttribute('aria-controls', uid + 'panel-' + spec.id);
      var pane = el('div', 'd-none');
      pane.setAttribute('role', 'tabpanel');
      pane.id = uid + 'panel-' + spec.id;
      pane.setAttribute('aria-labelledby', b.id);
      panes.appendChild(pane);
      b.addEventListener('click', function () { activate(spec.id); });
      nav.appendChild(b);
      return { spec: spec, button: b, pane: pane };
    });
    // arrows move between tabs, Tab goes on into the panel (only the active tab is in the tab order)
    nav.addEventListener('keydown', function (event) {
      var keys = { ArrowRight: 1, ArrowLeft: -1, Home: 'first', End: 'last' };
      if (!(event.key in keys)) return;
      var at = buttons.findIndex(function (x) { return x.button === document.activeElement; });
      if (at < 0) return;
      var to = keys[event.key] === 'first' ? 0 : keys[event.key] === 'last' ? buttons.length - 1 :
        (at + keys[event.key] + buttons.length) % buttons.length;
      event.preventDefault();
      activate(buttons[to].spec.id);
      buttons[to].button.focus();
    });
    function activate(id) {
      buttons.forEach(function (x) {
        var on = x.spec.id === id;
        x.button.classList.toggle('active', on);
        x.button.setAttribute('aria-selected', String(on));
        x.button.tabIndex = on ? 0 : -1;
        x.pane.classList.toggle('d-none', !on);
        if (on && !built[id]) {
          built[id] = true;
          try { x.spec.build(x.pane); } catch (e) { x.pane.appendChild(note('Erro: ' + e.message, 'danger')); }
        }
      });
    }
    activate(specs[0].id);
    return { activate: activate };
  }

  // ---------- passage tabs ----------

  function buildTextTab(pane, p) {
    var verses = versesOf(p);
    var multi = p.chapterEnd !== p.chapter;
    var head = el('div', 'mb-2');
    pane.appendChild(head);
    pericopesFor(p).then(function (list) {
      list.forEach(function (x) {
        var line = el('div', 'ss-pericope');
        line.appendChild(icon('bi-bookmark'));
        line.appendChild(document.createTextNode(' ' + x.title + ' '));
        line.appendChild(refLink(pericopeRange(x), '(' + R.formatPassage(pericopeRange(x), names()) + ')'));
        head.appendChild(line);
      });
    });

    var options = el('div', 'd-flex flex-wrap gap-3 small mb-2');
    var versions = [
      { id: 'ms', label: 'Matos Soares (1956)', group: 'bible_ms', global: 'BIBLE_PT_MS' },
      { id: 'kjv', label: 'King James (inglês)', group: 'kjv', global: 'BIBLE_KJV' }
    ];
    var list = el('div', 'ss-compare');
    var selected = {};
    versions.forEach(function (v) {
      var label = el('label', 'form-check form-check-inline m-0');
      var input = el('input', 'form-check-input');
      input.type = 'checkbox';
      input.checked = true;
      selected[v.id] = true;
      input.addEventListener('change', function () { selected[v.id] = input.checked; render(); });
      label.appendChild(input);
      label.appendChild(document.createTextNode(' ' + v.label));
      options.appendChild(label);
    });
    pane.appendChild(options);
    pane.appendChild(list);

    function contextLines(fromVerse, toVerse, chapter) {
      var box = el('div', 'ss-context');
      for (var v = fromVerse; v <= toVerse; v++) {
        var t = verseText('BIBLE_PT', p.bookIdx, chapter, v);
        if (!t) continue;
        var line = el('p', 'mb-1');
        line.appendChild(el('sup', 'me-1', String(v)));
        line.appendChild(document.createTextNode(t));
        box.appendChild(line);
      }
      return box;
    }

    function render() {
      list.replaceChildren();
      var before = Math.max(1, p.verseStart - 3);
      if (before < p.verseStart) {
        list.appendChild(el('div', 'ss-context-label', 'Contexto anterior'));
        list.appendChild(contextLines(before, p.verseStart - 1, p.chapter));
      }
      var body = el('div');
      list.appendChild(body);
      chunked(body, verses, function (item) {
        var block = el('div', 'ss-compare-verse');
        var main = el('p', 'mb-1 ss-acf');
        main.appendChild(el('sup', 'me-1', verseLabel(item, multi)));
        main.appendChild(document.createTextNode(verseText('BIBLE_PT', item.bookIdx, item.chapter, item.verse)));
        block.appendChild(main);
        versions.forEach(function (v) {
          if (!selected[v.id] || !window[v.global]) return;
          var t = verseText(v.global, item.bookIdx, item.chapter, item.verse);
          if (!t) return;
          var line = el('p', 'mb-1 ss-alt');
          line.appendChild(el('span', 'ss-alt-label', v.id === 'ms' ? 'MS' : 'KJV'));
          line.appendChild(document.createTextNode(' ' + t));
          block.appendChild(line);
        });
        return block;
      });
      var chapterLen = (BIBLE[p.bookIdx].chapters[p.chapterEnd - 1] || []).length;
      var after = Math.min(chapterLen, p.verseEnd + 3);
      if (after > p.verseEnd) {
        list.appendChild(el('div', 'ss-context-label', 'Contexto seguinte'));
        list.appendChild(contextLines(p.verseEnd + 1, after, p.chapterEnd));
      }
    }
    render();
    var wanted = versions.filter(function (v) { return !window[v.global]; }).map(function (v) { return v.group; });
    if (wanted.length) {
      var wait = loading('A carregar Matos Soares e King James (≈' + sizeOf(wanted) + ' MB)…');
      pane.insertBefore(wait, list);
      load(wanted).then(function () { wait.remove(); render(); });
    }

    // the original words (Hebrew or Greek) sit under the text; the lexicons load when it is first opened
    var original = el('details', 'ss-original-fold mt-3');
    var originalTitle = el('summary', 'small fw-semibold');
    originalTitle.appendChild(icon('bi-alphabet'));
    originalTitle.appendChild(document.createTextNode(isOT(p) ? ' Palavras do original (hebraico)' : ' Palavras do original (grego)'));
    original.appendChild(originalTitle);
    var originalBody = el('div', 'mt-2');
    original.appendChild(originalBody);
    var originalBuilt = false;
    original.addEventListener('toggle', function () {
      if (!original.open || originalBuilt) return;
      originalBuilt = true;
      buildOriginalTab(originalBody, p);
    });
    pane.appendChild(original);

    var chapterBtn = btn('Ler o capítulo ' + p.chapter + ' completo', 'bi-book', 'btn btn-sm ss-soft mt-2');
    chapterBtn.addEventListener('click', function () {
      chapterBtn.remove();
      var box = el('div', 'ss-chapter mt-3');
      box.appendChild(el('h4', 'h6', BIBLE[p.bookIdx].name + ' ' + p.chapter));
      (BIBLE[p.bookIdx].chapters[p.chapter - 1] || []).forEach(function (t, i) {
        var v = i + 1;
        var inside = p.chapterEnd > p.chapter ? v >= p.verseStart : (v >= p.verseStart && v <= p.verseEnd);
        var line = el('p', 'mb-1' + (inside ? ' ss-in-passage' : ''));
        line.appendChild(el('sup', 'me-1', String(v)));
        line.appendChild(document.createTextNode(t));
        box.appendChild(line);
      });
      pane.appendChild(box);
    });
    pane.appendChild(chapterBtn);
    var whole = (BIBLE[p.bookIdx].chapters[p.chapter - 1] || []).length;
    // free practice: only the verses of the section (perícope) the verse belongs to, or the whole chapter
    var practiceRow = el('span', 'd-inline-flex flex-wrap gap-1 align-items-center');
    pane.appendChild(practiceRow);
    appendPractice(practiceRow, [{ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: 1, chapterEnd: p.chapter, verseEnd: whole }],
      'Prática livre com o capítulo ' + p.chapter + ' inteiro', 'btn btn-outline-success btn-sm mt-2 ms-1');
    pericopesFor(p).then(function (found) {
      found.slice().reverse().forEach(function (x) {
        var range = pericopeRange(x);
        // a section that is the whole chapter is already covered by the button above
        if (range.chapter === p.chapter && range.chapterEnd === p.chapter && range.verseStart <= 1 && range.verseEnd >= whole) return;
        var label = 'Prática livre só com a perícope ' + R.formatPassage(range, names());
        var b = practiceBtn([range], label, 'btn btn-outline-success btn-sm mt-2 ms-1');
        if (b) { b.title = 'Perícope: ' + x.title; practiceRow.insertBefore(b, practiceRow.firstChild); }
      });
    });
  }

  // Strong's frequencies over the whole Bible (verses containing the word).
  var bibleFreq = null, bibleFreqSig = '';
  function strongFrequency() {
    var sig = (window.BDB_VERSE_STRONGS ? 1 : 0) + ':' + (window.THAYER_VERSE_STRONGS ? 1 : 0);
    if (bibleFreq && sig === bibleFreqSig) return bibleFreq;
    var freq = Object.create(null);
    [window.BDB_VERSE_STRONGS || [], window.THAYER_VERSE_STRONGS || []].forEach(function (root) {
      root.forEach(function (book) {
        (book || []).forEach(function (chapter) {
          (chapter || []).forEach(function (tags) {
            var seen = {};
            (tags || []).forEach(function (s) { if (!seen[s]) { seen[s] = 1; freq[s] = (freq[s] || 0) + 1; } });
          });
        });
      });
    });
    bibleFreq = freq;
    bibleFreqSig = sig;
    return freq;
  }

  function lexiconEntries(item) {
    var list = item.bookIdx < 39
      ? (window.BdbLookup ? window.BdbLookup.getEntries(item.bookIdx, item.chapter, item.verse) : [])
      : (window.ThayerLookup ? window.ThayerLookup.getEntries(item.bookIdx, item.chapter, item.verse) : []);
    return list;
  }

  function occurrencesBlock(strong, item, body) {
    var d = el('details', 'ss-occ mt-1');
    var freq = strongFrequency()[strong] || 0;
    d.appendChild(el('summary', 'small', 'Todas as ocorrências na Bíblia (' + freq + ' versículos)'));
    d.addEventListener('toggle', function () {
      if (!d.open || d.dataset.ready) return;
      d.dataset.ready = '1';
      var text = window.StrongConcordance ? window.StrongConcordance.renderOccurrences(strong, item.bookIdx, item.chapter, item.verse) : '';
      var lines = text ? text.split('\n') : [];
      var box = el('div', 'ss-occ-list');
      var shown = 0;
      var more = btn('', null, 'btn btn-link btn-sm px-0');
      function next() {
        var end = Math.min(lines.length, shown + MAX_OCCURRENCES);
        for (; shown < end; shown++) {
          var html = window.BibleRefs ? window.BibleRefs.linkifyPortuguese(lines[shown]) : null;
          box.insertBefore(html != null ? htmlBlock(html, 'ss-occ-line') : el('div', 'ss-occ-line', lines[shown]), more);
        }
        if (shown >= lines.length) more.remove();
        else more.textContent = 'Mostrar mais (' + (lines.length - shown) + ')';
      }
      more.addEventListener('click', next);
      box.appendChild(more);
      next();
      if (!lines.length) box.appendChild(el('div', 'small text-secondary', 'Sem outras ocorrências.'));
      appendPractice(box, refsFromText(text, true), 'Prática livre com todas as ocorrências', 'btn btn-outline-success btn-sm ss-practice-btn mt-1');
      d.appendChild(box);
    });
    body.appendChild(d);
  }

  function buildOriginalTab(pane, p) {
    var groups = isOT(p) ? ['hebrew', 'greek', 'lxx_refs'] : ['greek'];
    var wait = loading('A carregar o ' + (isOT(p) ? 'hebraico (BDB) e a Septuaginta' : 'grego (Thayer)') + ' (≈' + sizeOf(groups) + ' MB)…');
    pane.appendChild(wait);
    load(groups).then(function (ok) {
      wait.remove();
      if (!ok) { pane.appendChild(note('Não foi possível carregar os léxicos.', 'danger')); return; }
      pane.appendChild(el('h3', 'ss-feed-title', isOT(p) ? 'Palavras do original em hebraico' : 'Palavras do original em grego'));
      helpFold(pane, isOT(p)
        ? 'Hebraico: Brown-Driver-Briggs, com a palavra portuguesa correspondente. Toque numa palavra para ver o léxico e todas as ocorrências. A Septuaginta (LXX) mostra as palavras gregas usadas na tradução antiga, ligando o vocabulário do AT ao NT.'
        : 'Grego: léxico de Thayer, com a palavra portuguesa correspondente. Toque numa palavra para ver o léxico e todas as ocorrências.');
      var multi = p.chapterEnd !== p.chapter;
      var freq = strongFrequency();
      chunked(pane, versesOf(p), function (item) {
        var box = el('section', 'ss-orig-verse');
        var title = el('h4', 'h6 mb-1');
        title.appendChild(refLink({ bookIdx: item.bookIdx, chapter: item.chapter, verseStart: item.verse, chapterEnd: item.chapter, verseEnd: item.verse },
          BIBLE[item.bookIdx].name + ' ' + item.chapter + ':' + item.verse));
        box.appendChild(title);
        box.appendChild(el('p', 'small text-secondary mb-2 ss-reading', verseText('BIBLE_PT', item.bookIdx, item.chapter, item.verse)));
        var entries = lexiconEntries(item);
        if (!entries.length) box.appendChild(el('p', 'small text-secondary', 'Sem etiquetas de Strong para este versículo.'));
        entries.forEach(function (e) {
          box.appendChild(entryDetails(e.name + ' · ' + e.strong, e.text, {
            badge: (freq[e.strong] || 0) + '×',
            translateKey: e.strong,
            extra: function (body) { occurrencesBlock(e.strong, item, body); }
          }));
        });
        if (item.bookIdx < 39 && window.LXX_VERSE_STRONGS) {
          var lxx = ((window.LXX_VERSE_STRONGS[item.bookIdx] || [])[item.chapter - 1] || [])[item.verse - 1] || [];
          var seen = {};
          var lxxEntries = lxx.filter(function (s) { if (seen[s]) return false; seen[s] = 1; return !!(window.THAYER_LEXICON || {})[s]; });
          if (lxxEntries.length) {
            var lxxBox = el('details', 'ss-lxx mt-1');
            lxxBox.appendChild(el('summary', 'small fw-semibold', 'Septuaginta (LXX): ' + lxxEntries.length + ' palavras gregas'));
            lxxEntries.forEach(function (s) {
              var text = window.THAYER_LEXICON[s];
              var head = String(text).split(/[\n.;]/)[0].slice(0, 60);
              lxxBox.appendChild(entryDetails(s + ' · ' + head, text, {
                translateKey: s,
                extra: function (body) { occurrencesBlock(s, item, body); }
              }));
            });
            box.appendChild(lxxBox);
          }
        }
        return box;
      });
    });
  }

  function buildReferencesTab(pane, p, links) {
    var tools = el('div', 'd-flex flex-wrap gap-1 mb-2');
    tools.appendChild(toolLink('Explorador com todas as fontes', links.explorer, 'bi-diagram-3-fill', 'btn btn-primary btn-sm'));
    pane.appendChild(tools);
    var wait = loading('A carregar o Tesouro do Conhecimento Bíblico (TSK)…');
    pane.appendChild(wait);
    load(['tsk']).then(function (ok) {
      wait.remove();
      if (!ok || !window.TskLookup) { pane.appendChild(note('Não foi possível carregar o TSK.', 'danger')); return; }
      var verses = versesOf(p);
      // Targets cited from several verses of the passage first.
      var count = Object.create(null), sample = Object.create(null);
      verses.forEach(function (item) {
        window.TskLookup.getEntries(item.bookIdx, item.chapter, item.verse).forEach(function (e) {
          var k = e.ref.join('.');
          count[k] = (count[k] || 0) + 1;
          sample[k] = e;
        });
      });
      var keys = Object.keys(count);
      pane.appendChild(el('p', 'small text-secondary', keys.length + ' referências cruzadas TSK para ' + verses.length + (verses.length === 1 ? ' versículo.' : ' versículos.')));
      function tskPassage(e) { return { bookIdx: e.ref[0], chapter: e.ref[1], verseStart: e.ref[2], chapterEnd: e.ref[1], verseEnd: e.ref[3] }; }
      appendPractice(pane, keys.map(function (k) { return tskPassage(sample[k]); }), 'Prática livre com todas as referências TSK');
      var strong = keys.filter(function (k) { return count[k] > 1; }).sort(function (a, b) { return count[b] - count[a]; });
      if (strong.length) {
        pane.appendChild(el('h4', 'h6 mt-2', 'Mais citadas nesta passagem'));
        var sList = el('ul', 'list-unstyled ss-ref-list');
        strong.slice(0, 25).forEach(function (k) { sList.appendChild(refItem(sample[k], count[k] + '×')); });
        pane.appendChild(sList);
        appendPractice(pane, strong.slice(0, 25).map(function (k) { return tskPassage(sample[k]); }), 'Prática livre com as mais citadas');
      }
      pane.appendChild(el('h4', 'h6 mt-3', 'Por versículo'));
      var multi = p.chapterEnd !== p.chapter;
      chunked(pane, verses, function (item) {
        var entries = window.TskLookup.getEntries(item.bookIdx, item.chapter, item.verse);
        var d = el('details', 'ss-entry');
        d.open = verses.length <= 3;
        var s = el('summary', 'ss-entry-name', 'v. ' + verseLabel(item, multi) + ' — ' + entries.length + ' referências');
        d.appendChild(s);
        var list = el('ul', 'list-unstyled ss-ref-list mt-1');
        entries.forEach(function (e) { list.appendChild(refItem(e)); });
        d.appendChild(list);
        appendPractice(d, entries.map(tskPassage), 'Prática livre com as referências deste versículo', 'btn btn-outline-success btn-sm ss-practice-btn mb-2');
        return d;
      });
    });
  }

  function refItem(entry, badge) {
    var li = el('li');
    var p = { bookIdx: entry.ref[0], chapter: entry.ref[1], verseStart: entry.ref[2], chapterEnd: entry.ref[1], verseEnd: entry.ref[3] };
    li.appendChild(refLink(p, entry.name));
    if (badge) li.appendChild(el('span', 'badge text-bg-warning ms-1', badge));
    li.appendChild(el('span', 'ss-ref-text', ' — ' + entry.text));
    return li;
  }

  function buildTopicsTab(pane, p) {
    var sources = [
      { group: 'tcr', lookup: 'TcrLookup', title: 'Cadeia Temática de Thompson' },
      { group: 'nave', lookup: 'NaveLookup', title: 'Bíblia Temática de Nave' },
      { group: 'torrey', lookup: 'TorreyLookup', title: 'Manual Temático de Torrey' }
    ];
    var wait = loading('A carregar os índices temáticos (≈' + sizeOf(sources.map(function (s) { return s.group; })) + ' MB)…');
    pane.appendChild(wait);
    pane.appendChild(el('h3', 'ss-feed-title', 'Temas que incluem este texto'));
    helpFold(pane, 'Cada tema reúne todos os textos bíblicos sobre o assunto. As fontes são inglesas e são traduzidas automaticamente para português ao abrir; as referências abrem o texto em português.');
    load(sources.map(function (s) { return s.group; })).then(function () {
      wait.remove();
      var verses = versesOf(p);
      sources.forEach(function (src) {
        var lookup = window[src.lookup];
        if (!lookup) return;
        var topics = Object.create(null), order = [];
        verses.forEach(function (item) {
          lookup.getEntries(item.bookIdx, item.chapter, item.verse).forEach(function (e) {
            if (!topics[e.name]) { topics[e.name] = { entry: e, count: 0 }; order.push(e.name); }
            topics[e.name].count++;
          });
        });
        order.sort(function (a, b) { return topics[b].count - topics[a].count; });
        var section = el('section', 'mb-3');
        section.appendChild(el('h4', 'h6', src.title + ' (' + order.length + ')'));
        if (!order.length) section.appendChild(el('p', 'small text-secondary', 'Sem temas para este texto.'));
        order.forEach(function (name) {
          var t = topics[name];
          section.appendChild(entryDetails(name, t.entry.text, { html: t.entry.html, badge: t.count > 1 ? t.count + ' versículos' : null, translateKey: src.group + ':' + name, translateName: true }));
        });
        pane.appendChild(section);
      });
    });
  }

  var DICTS = [
    { id: 'easton_pt', title: 'Easton (português)', groups: ['easton_pt'], lang: 'pt', auto: true,
      compute: function (words) { return window.EastonLookupPt.computeDefinitions(words); } },
    { id: 'smith', title: 'Smith (inglês)', groups: ['smith', 'kjv'], lang: 'en',
      verse: function (item) { return window.SmithLookup.forVerse(item.bookIdx, item.chapter, item.verse); } },
    { id: 'cbc', title: 'Condensed Biblical Cyclopedia', groups: ['cbc', 'kjv'], lang: 'en', extra: true },
    { id: 'isbe', title: 'ISBE — enciclopédia', groups: ['isbe', 'kjv'], lang: 'en', extra: true },
    { id: 'webster1828', title: 'Webster 1828', groups: ['webster1828', 'kjv'], lang: 'en', extra: true },
    { id: 'webster1913', title: 'Webster 1913', groups: ['webster1913', 'kjv'], lang: 'en', extra: true },
    { id: 'ptdict', title: 'Dicionário da Língua Portuguesa', groups: ['ptdict'], lang: 'pt',
      compute: function (words) { return window.PtDictLookup.computeDefinitions(words); } }
  ];

  function dictEntries(dict, p) {
    var verses = versesOf(p).slice(0, 60);
    var seen = Object.create(null), out = [];
    function add(e) { if (e && !seen[e.name]) { seen[e.name] = 1; out.push(e); } }
    if (dict.compute) {
      var words = [];
      verses.forEach(function (item) { words = words.concat(verseText('BIBLE_PT', item.bookIdx, item.chapter, item.verse).split(/\s+/)); });
      dict.compute(words).forEach(add);
    } else {
      verses.forEach(function (item) {
        (dict.verse ? dict.verse(item) : window.ExtraDicts.forVerse(dict.id, item.bookIdx, item.chapter, item.verse)).forEach(add);
      });
    }
    return out;
  }

  function buildDictionariesTab(pane, p) {
    pane.appendChild(el('h3', 'ss-feed-title', 'Palavras do texto nos dicionários'));
    helpFold(pane, 'Pessoas, lugares, objetos e conceitos do texto em todos os dicionários da app. Os ingleses são procurados no texto da King James e traduzidos automaticamente para português ao abrir cada entrada.');
    DICTS.forEach(function (dict) {
      var section = el('section', 'mb-3 ss-dict');
      var head = el('div', 'd-flex align-items-center gap-2 mb-1');
      head.appendChild(el('h4', 'h6 mb-0', dict.title));
      section.appendChild(head);
      var body = el('div');
      section.appendChild(body);
      pane.appendChild(section);
      function run() {
        body.replaceChildren(loading());
        load(dict.groups).then(function (ok) {
          body.replaceChildren();
          if (!ok) { body.appendChild(note('Não foi possível carregar este dicionário.', 'danger')); return; }
          var entries = dictEntries(dict, p);
          head.appendChild(el('span', 'badge text-bg-light border', String(entries.length)));
          if (!entries.length) body.appendChild(el('p', 'small text-secondary mb-0', 'Sem entradas para este texto.'));
          entries.forEach(function (e) {
            body.appendChild(entryDetails(e.name, e.text, {
              translateKey: dict.lang === 'en' ? (dict.id + ':' + e.name) : null,
              translateName: dict.lang === 'en'
            }));
          });
        });
      }
      if (dict.auto || sizeOf(dict.groups) === 0) run();
      else {
        var b = btn('Consultar (≈' + sizeOf(dict.groups) + ' MB)', 'bi-download', 'btn btn-sm ss-soft ss-dict-load');
        b.addEventListener('click', function () { b.remove(); run(); });
        head.appendChild(b);
      }
    });
    var all = btn('Consultar todos os dicionários', 'bi-collection', 'btn btn-sm ss-soft');
    all.addEventListener('click', function () {
      all.remove();
      Array.prototype.forEach.call(pane.querySelectorAll('.ss-dict .ss-dict-load'), function (b) { b.click(); });
    });
    pane.appendChild(all);
  }

  var commentaryDocs = {};
  function commentaryDoc(id) {
    if (!commentaryDocs[id]) {
      commentaryDocs[id] = fetch(DATA_BASE + 'data/commentary/' + encodeURIComponent(id) + '.json', { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (data) {
        if (data.version !== 1 || !data.entries) throw new Error('dados inválidos');
        return data;
      }).catch(function (error) { delete commentaryDocs[id]; throw error; });
    }
    return commentaryDocs[id];
  }

  function buildCommentaryTab(pane, p, links) {
    var id = R.COMMENTARY_IDS[p.bookIdx];
    pane.appendChild(loading('A carregar o Comentário Bíblico Adventista…'));
    commentaryDoc(id).then(function (data) {
      pane.replaceChildren();
      var multi = p.chapterEnd !== p.chapter;
      var any = false;
      chunked(pane, versesOf(p), function (item) {
        var entries = ((data.entries[item.chapter] || {})[item.verse]) || [];
        var box = el('section', 'ss-comm-verse');
        if (!entries.length) { box.classList.add('d-none'); return box; }
        any = true;
        box.appendChild(el('h4', 'h6', 'Versículo ' + verseLabel(item, multi)));
        entries.forEach(function (entry, i) {
          var text = (entry.paragraphs || []).join('\n\n');
          var target = el('div');
          target.appendChild(linkedText(text));
          box.appendChild(target);
          if (entry.source_note) box.appendChild(el('p', 'small text-secondary', entry.source_note));
          appendPractice(box, refsFromText(text), 'Prática livre com as referências desta nota', 'btn btn-outline-success btn-sm ss-practice-btn mb-2');
          var t = translateButton('sdabc:' + id + ':' + item.chapter + ':' + item.verse + ':' + i, text, target, true);
          if (t) box.appendChild(t);
        });
        return box;
      });
      if (!any) pane.insertBefore(note('O comentário não tem notas numeradas para estes versículos. Consulte a página do capítulo.', 'warning'), pane.firstChild);
      pane.appendChild(toolLink('Abrir no Comentário adventista', links.commentary, 'bi-chat-square-text'));
    }).catch(function () {
      pane.replaceChildren(
        note('O Comentário Bíblico Adventista não está instalado neste computador (falta a pasta data/commentary, gerada a partir dos PDFs em Downloads/SdaBibleCommentary1980). Onde estiver instalado, as notas de cada versículo aparecem aqui.', 'warning'),
        toolLink('Abrir no Comentário adventista', links.commentary, 'bi-chat-square-text'));
    });
  }

  function toolLink(label, href, iconName, className) {
    var a = el('a', className || 'btn btn-sm ss-soft');
    a.href = href;
    if (iconName) { a.appendChild(icon(iconName)); a.appendChild(document.createTextNode(' ')); }
    a.appendChild(document.createTextNode(label));
    return a;
  }

  function libraryLinks(p) {
    var q = '&scope=all&bibleBook=' + p.bookIdx + '&chapter=' + p.chapter + '&verse=' + p.verseStart;
    return [
      { collection: 'prophecy', label: 'Espírito de Profecia (Ellen G. White)', href: 'study-library.html?collection=prophecy' + q, icon: 'bi-book' },
      { collection: 'study', label: 'Livros de estudo', href: 'study-library.html?' + q.slice(1), icon: 'bi-bookshelf' },
      { collection: 'magazine', label: 'Revistas', href: 'study-library.html?collection=magazine' + q, icon: 'bi-newspaper' },
      { collection: 'dissertation', label: 'Dissertações', href: 'study-library.html?collection=dissertation' + q, icon: 'bi-mortarboard' },
      { collection: 'literature', label: 'Literatura cristã', href: 'study-library.html?collection=literature' + q, icon: 'bi-journal-bookmark' },
      { collection: 'youtube', label: 'Vídeos e áudios (transcrições do YouTube, AudioVerse, 3ABN, Amara, podcasts e Internet Archive)', href: 'study-library.html?collection=youtube' + q, icon: 'bi-collection-play' },
      { collection: 'poetry', label: 'Poesia e hinos', href: 'study-library.html?collection=poetry' + q, icon: 'bi-feather' },
      { collection: 'music', label: 'Letras de músicas', href: 'study-library.html?collection=music' + q, icon: 'bi-music-note-list' }
    ];
  }

  // ---------- each collection of the study library in its own tab ----------
  //
  // serve.py indexes the Bible references of the books of every collection
  // (/library-verses): the books that cite the verse, with the paragraphs
  // that cite it; "Abrir no livro" opens study-library.html at that paragraph.
  var LIBRARY_TABS = [
    { id: 'egw', collection: 'prophecy', label: 'Ellen G. White', icon: 'bi-book', what: 'livros do Espírito de Profecia (Ellen G. White)', one: 'livro', many: 'livros', self: 'deste livro' },
    { id: 'study', collection: 'study', label: 'Livros de estudo', icon: 'bi-bookshelf', what: 'livros de estudo', one: 'livro', many: 'livros', self: 'deste livro' },
    { id: 'mag', collection: 'magazine', label: 'Revistas', icon: 'bi-newspaper', what: 'revistas e artigos importados', one: 'número', many: 'números', self: 'deste número' },
    { id: 'diss', collection: 'dissertation', label: 'Dissertações', icon: 'bi-mortarboard', what: 'dissertações', one: 'dissertação', many: 'dissertações', self: 'desta dissertação' },
    { id: 'lit', collection: 'literature', label: 'Literatura cristã', icon: 'bi-journal-bookmark', what: 'livros de literatura cristã', one: 'livro', many: 'livros', self: 'deste livro' },
    { id: 'poetry', collection: 'poetry', label: 'Poesia e hinos', icon: 'bi-feather', what: 'livros de poesia', one: 'livro', many: 'livros', self: 'deste livro' },
    { id: 'music', collection: 'music', label: 'Letras de músicas', icon: 'bi-music-note-list', what: 'letras de hinários e músicas', one: 'hinário', many: 'hinários', self: 'deste hinário' }
  ];

  // "b.c.v" keys -> passages, consecutive verses of a chapter joined (João 9:1-41, not 41 chips)
  function refRanges(refs) {
    var list = refs.map(function (r) { return r.split('.').map(Number); })
      .filter(function (n) { return n.length >= 3 && !n.some(isNaN); })
      .sort(function (x, y) { return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    var out = [];
    list.forEach(function (n) {
      var last = out[out.length - 1];
      if (last && last.bookIdx === n[0] && last.chapter === n[1] && n[2] <= last.verseEnd + 1) {
        last.verseEnd = Math.max(last.verseEnd, n[2]);
      } else {
        out.push({ bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[1], verseEnd: n[2] });
      }
    });
    return out;
  }

  function libraryBookHref(collection, id, line) {
    return 'study-library.html?' + (collection === 'study' ? '' : 'collection=' + collection + '&') +
      'studyBook=' + encodeURIComponent(id) + '&sourceLine=' + line;
  }

  // "Prática primeiro": the reading is folded and the practice button comes first (the person goes straight to practising)
  function practiceFirst() { try { return localStorage.getItem('ssPracticeFirst') !== '0'; } catch (e) { return true; } }
  function practiceSwitch(pane) {
    var label = el('label', 'ss-switch');
    var input = el('input', 'form-check-input');
    input.type = 'checkbox';
    input.checked = practiceFirst();
    label.appendChild(input);
    label.appendChild(el('span', '', 'Prática primeiro (esconde a leitura)'));
    input.addEventListener('change', function () {
      try { localStorage.setItem('ssPracticeFirst', input.checked ? '1' : '0'); } catch (e) { /* none */ }
      Array.prototype.forEach.call(pane.querySelectorAll('details.ss-read'), function (d) { d.open = !input.checked; });
      pane.classList.toggle('ss-practice-first', input.checked);
    });
    pane.classList.toggle('ss-practice-first', input.checked);
    return label;
  }

  function buildCollectionTab(pane, p, spec) {
    var shown = R.formatPassage({ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, chapterEnd: p.chapter, verseEnd: p.verseStart }, names());
    var head = el('h3', 'ss-feed-title');
    head.setAttribute('aria-live', 'polite');
    head.textContent = 'A procurar em ' + spec.what + '…';
    pane.appendChild(head);
    pane.appendChild(practiceSwitch(pane));
    var opts = el('details', 'ss-opts');
    opts.appendChild(el('summary', '', 'Opções e ajuda'));
    var optsBody = el('div', 'ss-opts-body');
    opts.appendChild(optsBody);
    optsBody.appendChild(el('p', 'mb-0', 'Parágrafos de ' + spec.what + ' da biblioteca que citam este texto. «Abrir no livro» mostra o parágrafo no seu contexto. Os textos em inglês são traduzidos automaticamente.'));
    var practiceSlot = el('div', 'mt-2');
    optsBody.appendChild(practiceSlot);
    pane.appendChild(opts);
    var body = el('div');
    pane.appendChild(body);
    var full = libraryLinks(p).filter(function (x) { return x.collection === spec.collection; })[0];
    function footer() {
      if (full) pane.appendChild(toolLink('Procurar ' + shown + ' na biblioteca completa', full.href, spec.icon, 'btn btn-sm ss-soft mt-2'));
    }
    var own = Object.create(null);
    var keys = verseKeys([p]);
    keys.forEach(function (k) { own[k] = 1; });
    body.appendChild(loadingRows('A procurar em ' + spec.what + '…', 3));
    fetchJsonLocal('library-verses?collection=' + spec.collection + '&refs=' + keys.slice(0, 3000).join(',') + '&limit=40&hits=8').then(function (data) {
      body.replaceChildren();
      if (!data.imported) {
        head.textContent = spec.label + ' não está instalada';
        body.appendChild(note('Esta coleção (' + spec.label + ') não está instalada neste computador. Onde estiver, os parágrafos que citam o texto aparecem aqui.', 'warning'));
        footer();
        return;
      }
      if (!data.books.length) {
        head.textContent = 'Nenhum dos ' + plural(data.imported, spec.one, spec.many) + ' cita este texto';
        body.appendChild(el('p', 'ss-empty', 'Experimente um versículo vizinho, ou procure na biblioteca completa.'));
        footer();
        return;
      }
      head.textContent = (data.total > data.books.length ? plural(data.total, spec.one + ' cita', spec.many + ' citam') + ' este texto (' + data.books.length + ' em destaque)' :
        plural(data.books.length, spec.one + ' cita', spec.many + ' citam') + ' este texto');
      var all = [];
      data.books.forEach(function (b) { b.hits.forEach(function (h) { all = all.concat(h.allRefs || []); }); });
      appendPractice(practiceSlot, refRanges(all), 'Prática livre com todos os textos citados nesta aba', 'btn btn-outline-success btn-sm ss-practice-btn');
      paginate(body, data.books, function (b) { return collectionBook(spec, b, own); }, 10, 'ss-feed');
      footer();
    }).catch(function () {
      body.replaceChildren(note('Não foi possível procurar nesta coleção (o servidor local serve.py está a correr?).', 'warning'));
      footer();
    });
  }

  // Long result lists: 10 at a time, «Mostrar mais» at the bottom (nothing above the first result).
  function paginate(container, items, render, size, listClass) {
    size = size || 10;
    var list = el('div', listClass || ''), more = el('button', 'ss-more');
    more.type = 'button';
    var count = size;
    function draw() {
      list.replaceChildren();
      items.slice(0, count).forEach(function (item) { var node = render(item); if (node) list.appendChild(node); });
      more.hidden = count >= items.length;
      more.textContent = 'Mostrar mais ' + Math.min(size, items.length - count) + ' (' + (items.length - count) + ' por ver)';
    }
    more.addEventListener('click', function () { count += size; draw(); });
    container.appendChild(list);
    container.appendChild(more);
    draw();
  }

  // One book of a collection: title, where it comes from, and its paragraphs that cite the verse.
  function collectionBook(spec, b, own) {
    var english = b.language === 'eng';
    var box = el('section', 'ss-yt ss-book');
    var title = el('h4', 'ss-book-title', b.title);
    box.appendChild(title);
    if (english || looksEnglish(b.title)) autoTranslate(title, 'name');
    var meta = el('div', 'ss-book-meta');
    if (b.group) meta.appendChild(el('span', '', b.group));
    meta.appendChild(el('span', '', plural(b.lineCount, 'parágrafo', 'parágrafos') + (b.lineCount > b.hits.length ? ' (' + b.hits.length + ' aqui)' : '')));
    if (english) { var en = el('span', 'ss-tag', 'EN'); en.title = 'Em inglês, traduzido automaticamente'; meta.appendChild(en); }
    else if (b.language === 'spa') { var es = el('span', 'ss-tag', 'ES'); es.title = 'Em espanhol'; meta.appendChild(es); }
    box.appendChild(meta);
    var cited = [];
    b.hits.forEach(function (h) { cited = cited.concat(h.allRefs || []); });
    var firstPractice = appendPractice(box, refRanges(cited), 'Praticar de memória os textos ' + spec.self,
      'btn btn-success btn-sm ss-practice-main');
    var ul = el('ul', 'ss-moments');
    b.hits.forEach(function (h) {
      var li = el('li', 'ss-yt-line');
      var head = el('div', 'd-flex flex-wrap align-items-center gap-1');
      if (h.section) {
        var sec = el('span', 'small fw-semibold text-secondary', h.section);
        head.appendChild(sec);
        if (english || looksEnglish(h.section)) autoTranslate(sec, 'name');
      }
      refRanges(h.allRefs || []).forEach(function (range) {
        if (!BIBLE[range.bookIdx]) return;
        var a = refLink(range);
        a.className = 'ref btn btn-light btn-sm ss-chip';
        head.appendChild(a);
      });
      li.appendChild(head);
      var text = el('blockquote', 'ss-quote ss-quote-full', h.text);
      li.appendChild(text);
      if (english) autoTranslate(text);
      var open = toolLink('Abrir no livro', libraryBookHref(spec.collection, b.id, h.line), 'bi-box-arrow-up-right', 'btn btn-link btn-sm p-0 small');
      li.appendChild(open);
      ul.appendChild(li);
    });
    var read = el('details', 'ss-read');
    read.open = !practiceFirst();
    read.appendChild(el('summary', '', 'Ler ' + plural(b.hits.length, 'parágrafo', 'parágrafos')));
    read.appendChild(ul);
    box.appendChild(read);
    return box;
  }

  function buildLibraryTab(pane, p, links, extras) {
    pane.appendChild(el('p', 'small text-secondary', 'Procura ' + R.formatPassage({ bookIdx: p.bookIdx, chapter: p.chapter, verseStart: p.verseStart, chapterEnd: p.chapter, verseEnd: p.verseStart }, names()) + ' em todos os livros de cada coleção da biblioteca.'));
    var list = el('div', 'list-group mb-3');
    libraryLinks(p).forEach(function (x) {
      var a = el('a', 'list-group-item list-group-item-action d-flex align-items-center gap-2');
      a.href = x.href;
      a.appendChild(icon(x.icon + ' text-primary'));
      a.appendChild(document.createTextNode(x.label));
      list.appendChild(a);
    });
    pane.appendChild(list);
    pane.appendChild(el('h4', 'h6', 'Outras ferramentas'));
    var tools = el('div', 'd-flex flex-wrap gap-1');
    tools.appendChild(toolLink('Explorador (todas as fontes)', links.explorer, 'bi-diagram-3-fill', 'btn btn-primary btn-sm'));
    tools.appendChild(toolLink('Comentário adventista', links.commentary, 'bi-chat-square-text'));
    tools.appendChild(toolLink('Cadeia Thompson', 'tcr-chain.html', 'bi-signpost-split'));
    tools.appendChild(toolLink('Marcar palavras', 'mark-bible.html', 'bi-highlighter'));
    tools.appendChild(toolLink('Praticar de memória', links.practice, 'bi-pencil'));
    if (extras && extras.memoButton) tools.appendChild(extras.memoButton(p));
    pane.appendChild(tools);
  }

  // options: { links: toolLinks(p) + explorer, memoButton(p) }
  // ---------- YouTube transcripts (imported into the study library) ----------
  //
  // serve.py indexes the Bible references of every imported transcript
  // (data/study-books/youtube.json): /youtube-verses gives the videos that
  // cite some verses, with the moments they do; /youtube-item one transcript.

  function clock(seconds) {
    var h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
  }

  function verseKeys(passages) {
    var keys = [], seen = Object.create(null);
    passages.forEach(function (p) {
      versesOf(p).forEach(function (item) {
        var k = verseKey(item);
        if (!seen[k]) { seen[k] = 1; keys.push(k); }
      });
    });
    return keys;
  }

  function fetchJsonLocal(url) {
    return fetch(DATA_BASE + url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function youtubeVerses(keys, limit, hits, windowSeconds, type, group, platform) {
    return fetchJsonLocal('youtube-verses?refs=' + keys.slice(0, 3000).join(',') + '&limit=' + (limit || 30) + '&hits=' + (hits || 12) +
      (windowSeconds ? '&window=' + windowSeconds : '') + (type ? '&type=' + type : '') + (group ? '&group=' + group : '') + (platform ? '&platform=' + platform : ''));
  }

  // Where an imported transcript comes from: YouTube (videoId) or another
  // platform (AudioVerse, Internet Archive…: platformName, url of its page and
  // media, the playable file, which opens at a moment with #t=<seconds>).
  function platformName(v) { return v.platformName || (v.videoId ? 'YouTube' : 'a fonte'); }
  function platformIcon(v) { return v.videoId ? 'bi-youtube' : v.platform === 'instagram' ? 'bi-instagram' : v.platform === 'whatsapp' ? 'bi-whatsapp' : v.platform === 'facebook' ? 'bi-facebook' : v.mediaType === 'video' ? 'bi-camera-video' : 'bi-headphones'; }
  function pageHref(v) {
    return v.videoId ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.videoId) : (v.url || v.media || '#');
  }
  // Amara's video files (Hope Channel) are gone from their servers: only the page and the transcript remain
  function noFile(v) { return v.platform === 'amara'; }
  function mediaHref(v, start) {
    if (noFile(v)) return pageHref(v);
    if (v.videoId) return pageHref(v) + (start ? '&t=' + start + 's' : '');
    return v.media ? v.media + (start ? '#t=' + start : '') : pageHref(v);
  }
  function watchLink(v) {
    var label = v.platform === 'podcasts' ? 'Página do episódio' : v.platform === 'amara' ? 'Ver o vídeo' :
      v.platform === '3abn' ? 'Transcrição na 3ABN' : 'Ver no ' + platformName(v);
    var a = toolLink(label, pageHref(v), platformIcon(v));
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (v.license) a.title = 'Licença: ' + v.license;
    return a;
  }
  function originText(v) {
    return v.videoId ? 'YouTube · ' + v.channel : v.channel + (v.speakers && v.speakers.length ? ' · ' + v.speakers.join(', ') : '');
  }

  function momentLink(video, start) {
    // ≈: the transcript came without times; the moment is estimated from the text
    var a = el('a', 'ss-yt-time', '▶ ' + (video.approximateTiming ? '≈ ' : '') + clock(start || 0));
    a.href = mediaHref(video, start);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = (video.videoId ? 'Abrir o vídeo neste momento' : video.media && !noFile(video) ? 'Ouvir a partir deste momento' :
      'Abrir a transcrição na página original (sem vídeo para reproduzir aqui)') +
      (video.approximateTiming ? ' (momento aproximado: a transcrição não tem tempos)' : '');
    return a;
  }

  // "30 s antes e depois": plays, right under the moment, from 30 s before it until 30 s
  // after. A moment is a paragraph of the transcript (about half a minute) and the verse
  // may come at its end, so the time it takes to say the paragraph is added.
  var CLIP_MARGIN = 30;
  var openClip = null;  // one at a time: {button, box}

  function closeClip() {
    if (!openClip) return;
    var media = openClip.box.querySelector('audio, video');
    if (media) media.pause();
    openClip.box.remove();
    openClip.button.setAttribute('aria-expanded', 'false');
    openClip = null;
  }

  function clipRange(start, text) {
    var words = String(text || '').split(/\s+/).filter(Boolean).length;
    start = Math.floor(start || 0);
    return { from: Math.max(0, start - CLIP_MARGIN), to: start + Math.min(90, Math.round(words / 2.3)) + CLIP_MARGIN };
  }

  function clipPlayer(video, range, title) {
    var box = el('div', 'ss-clip');
    if (video.videoId) {
      var frame = el('iframe');
      frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(video.videoId) + '?autoplay=1&rel=0&playsinline=1&start=' +
        range.from + '&end=' + range.to;
      frame.title = title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      box.appendChild(frame);
      return box;
    }
    var media = el(video.mediaType === 'video' ? 'video' : 'audio');
    media.controls = true;
    media.autoplay = true;
    media.preload = 'metadata';
    media.setAttribute('playsinline', '');
    media.setAttribute('aria-label', title);
    media.addEventListener('loadedmetadata', function () { if (Math.abs(media.currentTime - range.from) > 1) media.currentTime = range.from; });
    var stopped = false;  // only once: the person may go on listening after the excerpt
    media.addEventListener('timeupdate', function () {
      if (!stopped && media.currentTime >= range.to) { stopped = true; media.pause(); }
    });
    function unavailable() {
      if (media.readyState > 0) return;
      var text = note('O ficheiro já não está disponível na origem. ', 'warning');
      if (video.url) {
        var page = el('a', '', 'Abrir a página original');
        page.href = video.url;
        page.target = '_blank';
        page.rel = 'noopener noreferrer';
        text.appendChild(page);
      }
      box.replaceChildren(text);
    }
    media.addEventListener('error', unavailable);
    setTimeout(unavailable, 15000);  // a server that no longer answers
    media.src = video.media + '#t=' + range.from;
    box.appendChild(media);
    return box;
  }

  // null when there is nothing to play (3ABN publishes only the transcript)
  function clipButton(video, start, text, after) {
    if (!video.videoId && (!video.media || noFile(video))) return null;
    var range = clipRange(start, text);
    var watch = video.videoId || video.mediaType === 'video';
    var b = btn((watch ? 'Ver' : 'Ouvir') + ' 30 s antes e depois', watch ? 'bi-play-btn' : 'bi-headphones', 'btn btn-sm ss-soft ss-clip-btn');
    b.title = 'De ' + clock(range.from) + ' a ' + clock(range.to) + (video.approximateTiming ? ' (tempos aproximados)' : '');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', function () {
      var same = openClip && openClip.button === b;
      closeClip();
      if (same) return;
      var box = clipPlayer(video, range, b.title);
      after.after(box);
      openClip = { button: b, box: box };
      b.setAttribute('aria-expanded', 'true');
    });
    return b;
  }

  function transcriptHref(id) {
    return 'study-library.html?collection=youtube&studyBook=' + encodeURIComponent(id);
  }

  function refChip(ref, inLesson) {
    var p = passageFromRef(ref);
    if (!p || !BIBLE[p.bookIdx]) return null;
    var a = refLink(p);
    a.className = 'ref btn btn-light btn-sm ss-chip' + (inLesson ? ' ss-chip-lesson' : '');
    if (inLesson) a.title = 'Também citado na lição';
    return a;
  }

  // One line of a transcript: moment, verses it cites, text (translated
  // automatically when the video is in English).
  function transcriptLine(video, line, refs, lessonKeys) {
    var li = el('li', 'ss-yt-line');
    var head = el('div', 'd-flex flex-wrap align-items-center gap-1');
    head.appendChild(momentLink(video, line.start));
    var clip = clipButton(video, line.start, line.text, head);
    if (clip) head.appendChild(clip);
    (refs || []).forEach(function (r) {
      var c = refChip(r, lessonKeys && lessonKeys[r]);
      if (c) head.appendChild(c);
    });
    li.appendChild(head);
    var text = el('div', 'ss-yt-text', line.text);
    li.appendChild(text);
    if (video.language === 'eng') autoTranslate(text);
    return li;
  }

  var REL_CLASS = { cited: 'text-bg-success', para: 'text-bg-warning', tsk: 'text-bg-primary', near: 'text-bg-secondary' };

  // A moment of a video: the related verses it cites, with their text and
  // why they relate to the lesson; what is said there opens on demand (and
  // is only then translated).
  // opts: note (shown after the time, e.g. "1:10 depois"), before / after
  // (what is said just before and after, shown with the moment's text).
  // The most important short sentence around a moment: among the sentences of the paragraph and its neighbours,
  // the one that says most (reasonable length, varied words, theological key words, naming the verse's book),
  // not greetings, "let's open our Bibles" or the bare citation. At most ~220 characters.
  var KEY_WORDS = /\b(deus|jesus|cristo|senhor|salva[cç][aã]o|gra[cç]a|f[eé]|amor|perd[aã]o|perdoa|vida|verdade|esp[ií]rito|pecado|cruz|sangue|promessa|aliança|arrependimento|santu[aá]rio|sábado|god|lord|christ|salvation|grace|faith|love|forgive|forgiveness|life|truth|spirit|sin|cross|blood|promise|covenant|repent|sanctuary|sabbath|dios|se[ñn]or|salvaci[oó]n|gracia|fe|amor|perd[oó]n|vida|verdad|esp[ií]ritu|pecado|cruz|sangre|promesa)\b/gi;
  var FILLER = /^(am[eé]m|amen|bom dia|boa tarde|boa noite|buenos d[ií]as|good (morning|evening)|vamos|vamos a|let'?s|ok|okay|well|so|ent[aã]o|bem|pues|bueno|abra|abram|abre|open|turn to|ou[cç]a|ouçam|olhem|look at)\b/i;
  function rankPhrases(pieces, p) {
    var name = BIBLE[p.bookIdx] ? BIBLE[p.bookIdx].name.toLowerCase().replace(/^[1-3]\s*/, '') : '';
    var ranked = [];
    pieces.forEach(function (piece, pieceIndex) {
      String(piece || '').replace(/\s+/g, ' ').split(/(?<=[.!?…])\s+/).forEach(function (sentence) {
        var words = sentence.toLowerCase().match(/[a-zà-ÿ]{3,}/g) || [];
        if (words.length < 5) return;
        var distinct = new Set(words).size / words.length;
        var score = Math.min(words.length, 24) / 3 + distinct * 4 + Math.min((sentence.match(KEY_WORDS) || []).length, 3) * 1.5;
        if (name && sentence.toLowerCase().indexOf(name) !== -1) score += 2;
        if (/\d{1,3}\s*[:.,]\s*\d{1,3}/.test(sentence) && words.length < 9) score -= 5;  // just the citation
        if (FILLER.test(sentence)) score -= 4;
        if (words.length > 40) score -= (words.length - 40) / 4;
        if (pieceIndex === 1) score += 1;  // the paragraph of the moment itself, over its neighbours
        ranked.push({ sentence: sentence, score: score });
      });
    });
    return ranked.sort(function (a, b) { return b.score - a.score; });
  }
  function clipPhrase(best) {
    return best.length > 220 ? best.slice(0, 217).replace(/\s+\S*$/, '') + '…' : best;
  }
  // Rules alone, or (free, on this computer) rules plus closeness in meaning to the verse, via the local server.
  var phraseMeaningOff = false;
  function importantPhrase(pieces, p) {
    var ranked = rankPhrases(pieces, p);
    var fallback = clipPhrase(ranked.length ? ranked[0].sentence : String(pieces.filter(Boolean)[0] || '').replace(/\s+/g, ' '));
    if (ranked.length < 2 || phraseMeaningOff) return Promise.resolve(fallback);
    var top = ranked.slice(0, 8);
    return fetch('/phrase-similarity', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verse: verseText('BIBLE_PT', p.bookIdx, p.chapter, p.verseStart), sentences: top.map(function (x) { return x.sentence; }) })
    }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (data) {
      var sims = data.scores, lo = Math.min.apply(null, sims), hi = Math.max.apply(null, sims), best = null, bestScore = -1e9;
      top.forEach(function (x, i) {
        var score = x.score + (hi > lo ? (sims[i] - lo) / (hi - lo) * 6 : 0);
        if (score > bestScore) { bestScore = score; best = x.sentence; }
      });
      return clipPhrase(best);
    }).catch(function () { phraseMeaningOff = true; return fallback; });
  }

  function momentItem(video, start, text, refs, rel, opts) {
    opts = opts || {};
    var li = el('li', 'ss-yt-line');
    var head = el('div', 'd-flex flex-wrap align-items-center gap-1');
    head.appendChild(momentLink(video, start));
    var clip = clipButton(video, start, text, head);
    if (clip) head.appendChild(clip);
    if (opts.note) head.appendChild(el('span', 'small text-secondary', opts.note));
    li.appendChild(head);
    var shown = 0;
    (refs || []).forEach(function (r) {
      var p = passageFromRef(r);
      if (!p || !BIBLE[p.bookIdx] || (rel && !rel[r])) return;
      shown++;
      var v = el('div', 'ss-yt-verse');
      v.appendChild(refLink(p));
      var phraseBox = null;
      if (text) {  // one click: the short sentence that speaks of this verse, right here
        phraseBox = el('div', 'ss-yt-phrase small d-none');
        var toggle = el('button', 'btn btn-link btn-sm p-0 ms-2 align-baseline', '💬 frase');
        toggle.type = 'button';
        toggle.title = 'Ver a frase deste momento que fala deste versículo';
        toggle.addEventListener('click', function () {
          if (!phraseBox.textContent) {
            phraseBox.textContent = '…';
            var show = function (pieces) {
              importantPhrase(pieces, p).then(function (phrase) {
                phraseBox.textContent = '“' + phrase + '”';
                if (video.language === 'eng') autoTranslate(phraseBox);
              });
            };
            var near = [opts.before, text, opts.after];
            var tid2 = video.transcript || video.id;
            (opts.t ? Promise.resolve(opts.t) : tid2 ? loadTranscript(tid2) : Promise.reject()).then(function (t) {
              var l = lineOfMoment(t, start);
              if (l < 0) return show(near);
              show([t.lines[l - 1], t.lines[l], t.lines[l + 1], t.lines[l + 2]]);
            }).catch(function () { show(near); });
          }
          phraseBox.classList.toggle('d-none');
        });
        v.appendChild(toggle);
      }
      if (rel && rel[r]) v.appendChild(el('span', 'badge fw-normal ms-1 ' + (REL_CLASS[rel[r].kind] || 'text-bg-light'), rel[r].label));
      v.appendChild(el('span', 'ss-ref-text', ' — ' + verseText('BIBLE_PT', p.bookIdx, p.chapter, p.verseStart)));
      li.appendChild(v);
      if (phraseBox) li.appendChild(phraseBox);
    });
    if (!shown) return null;
    var said = el('details', 'ss-yt-said');
    said.appendChild(el('summary', 'small', 'O que é dito neste momento' + (opts.before || opts.after ? ', com o que vem antes e depois' : '') +
      (video.language === 'eng' ? ' (traduzido)' : '')));
    var fixed = el('div', 'ss-yt-fixed');  // what the search gave: replaced by the expandable context when it loads
    [[opts.before, 'ss-yt-text text-secondary'], [text, 'ss-yt-text'], [opts.after, 'ss-yt-text text-secondary']].forEach(function (part) {
      if (!part[0]) return;
      var t = el('div', part[1], part[0]);
      fixed.appendChild(t);
      if (video.language === 'eng') autoTranslate(t);
    });
    said.appendChild(fixed);
    var tid = video.transcript || video.id;
    if (opts.t || tid) {
      said.addEventListener('toggle', function () {
        if (!said.open || said.dataset.ready) return;
        said.dataset.ready = '1';
        (opts.t ? Promise.resolve(opts.t) : loadTranscript(tid)).then(function (t) {
          var index = lineOfMoment(t, start);
          if (index < 0) return;
          fixed.replaceWith(expandableContext(video, t, index));
        }).catch(function () { /* keeps the text the search gave */ });
      });
    }
    li.appendChild(said);
    return li;
  }

  // The transcript of a video, fetched once (the lines of its paragraphs and their times).
  var transcriptCache = Object.create(null);
  function loadTranscript(id) {
    if (!transcriptCache[id]) {
      transcriptCache[id] = fetchJsonLocal('youtube-item?id=' + encodeURIComponent(id)).catch(function (error) {
        delete transcriptCache[id];
        throw error;
      });
    }
    return transcriptCache[id];
  }

  // The paragraph of the transcript that starts at (or just before) this second.
  function lineOfMoment(t, start) {
    var starts = t.starts || [], found = -1;
    for (var l = 0; l < starts.length; l++) {
      if (starts[l] <= (start || 0) + 0.5) found = l; else break;
    }
    return found;
  }

  // The moment's paragraph with the one before and the one after, and buttons
  // for more of either side, like "+ Parágrafo anterior / seguinte" in the books.
  function expandableContext(video, t, index) {
    var box = el('div', 'ss-yt-context');
    var before = 1, after = 1;
    function more(label, onClick) {
      var b = el('button', 'btn btn-link btn-sm p-0 text-secondary d-block', label);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    }
    function render() {
      box.replaceChildren();
      var first = Math.max(0, index - before), last = Math.min(t.lines.length - 1, index + after);
      if (first > 0) box.appendChild(more('+ Parágrafo anterior', function () { before += 2; render(); }));
      for (var l = first; l <= last; l++) {
        var row = el('div', 'ss-yt-ctxline' + (l === index ? ' ss-yt-ctxnow' : ''));
        row.appendChild(momentLink(video, t.starts[l]));
        var text = el('div', 'ss-yt-text' + (l === index ? '' : ' text-secondary'), t.lines[l]);
        row.appendChild(text);
        if (video.language === 'eng') autoTranslate(text);
        box.appendChild(row);
      }
      if (last < t.lines.length - 1) box.appendChild(more('+ Parágrafo seguinte', function () { after += 2; render(); }));
    }
    render();
    return box;
  }

  // Videos from /youtube-verses, each with its moments.
  function videoHits(container, data, lessonKeys, emptyText) {
    if (!data.videos.length) {
      container.appendChild(el('p', 'small text-secondary mb-0', emptyText + ' (' + data.imported + ' transcrições importadas).'));
      return;
    }
    if (data.total > data.videos.length) container.appendChild(el('p', 'small text-secondary', 'Os ' + data.videos.length + ' vídeos que citam mais textos, de ' + data.total + '.'));
    paginate(container, data.videos, function (v) {
      var box = el('section', 'ss-yt');
      var title = el('div', 'fw-semibold', v.title);
      box.appendChild(title);
      if (v.language === 'eng' || looksEnglish(v.title)) autoTranslate(title, 'name');
      box.appendChild(el('div', 'small text-secondary', originText(v) + ' · ' + plural(v.refs.length, 'versículo citado', 'versículos citados') +
        ' em ' + plural(v.lineCount, 'momento', 'momentos') + (v.language === 'eng' ? ' · em inglês (traduzido)' : '')));
      var ul = el('ul', 'list-unstyled mb-1 mt-1');
      v.hits.forEach(function (h) {
        var li = momentItem(v, h.start, h.text, h.refs, lessonKeys);
        if (li) ul.appendChild(li);
      });
      box.appendChild(ul);
      if (v.lineCount > v.hits.length) box.appendChild(el('div', 'small text-secondary', '+ ' + (v.lineCount - v.hits.length) + ' momentos na transcrição.'));
      var row = el('div', 'd-flex flex-wrap gap-1 mt-1');
      row.appendChild(toolLink('Ler a transcrição', transcriptHref(v.id), 'bi-file-text'));
      row.appendChild(watchLink(v));
      var pb = practiceBtn(v.refs.map(passageFromRef).filter(Boolean), 'Prática livre com os textos citados', null, { collection: 'youtube', id: v.id });
      if (pb) row.appendChild(pb);
      box.appendChild(row);
      return box;
    }, 10);
  }

  // Verses related to one lesson day: its own texts, the texts found for its
  // paragraphs and the TSK references of its texts. key "b.c.v" -> {kind, label}.
  var REL_RANK = { cited: 3, para: 2, tsk: 1 };
  function dayRelations(day) {
    var rel = Object.create(null);
    function add(key, kind, label) {
      var cur = rel[key];
      if (!cur || REL_RANK[cur.kind] < REL_RANK[kind]) rel[key] = { kind: kind, label: label };
    }
    var own = verseKeys(day.passages);
    own.forEach(function (k) { add(k, 'cited', 'texto ' + (day.label ? 'de ' + day.label : 'do dia')); });
    return engineWith((day.root ? lessonParagraphs(day.root).map(paragraphInfo) : [])).then(function (eng) {
      if (day.root) {
        var background = dayBackground(day.root), cited = dayCited(day.root);
        lessonParagraphs(day.root).forEach(function (node) {
          var info = paragraphInfo(node);
          info.background = background;
          info.dayCited = cited;
          if (info.text.split(/\s+/).length < 4) return;
          eng.forParagraph(info, 6).forEach(function (r) {
            add([r.passage.bookIdx, r.passage.chapter, r.passage.verseStart].join('.'), 'para', 'parágrafo' + (day.label ? ' de ' + day.label : ''));
          });
        });
      }
      own.slice(0, 200).forEach(function (k) {
        var n = k.split('.').map(Number);
        (window.TskLookup ? window.TskLookup.getEntries(n[0], n[1], n[2]) : []).forEach(function (e) {
          for (var v = e.ref[2]; v <= Math.min(e.ref[3] || e.ref[2], e.ref[2] + 4); v++) {
            add([e.ref[0], e.ref[1], v].join('.'), 'tsk', 'TSK de ' + BIBLE[n[0]].name + ' ' + n[1] + ':' + n[2]);
          }
        });
      });
      return rel;
    });
  }

  // The imported videos whose transcripts cite verses related to this day,
  // best first (a text of the day counts 3, a paragraph text 2, a TSK reference 1).
  function dayVideos(container, day, options) {
    options = options || {};
    var body = el('div');
    body.appendChild(loading('A procurar nas transcrições (YouTube, AudioVerse, 3ABN, Amara, podcasts, Internet Archive) os versículos relacionados com ' + (day.label || 'este dia') + '…'));
    container.appendChild(body);
    return dayRelations(day).then(function (rel) {
      var keys = Object.keys(rel);
      return youtubeVerses(keys, 60, 30).then(function (data) {
        body.replaceChildren();
        data.videos.forEach(function (v) {
          v.weight = 0;
          v.kinds = { cited: 0, para: 0, tsk: 0 };
          v.refs.forEach(function (r) { if (rel[r]) { v.weight += REL_RANK[rel[r].kind]; v.kinds[rel[r].kind]++; } });
        });
        var videos = data.videos.filter(function (v) { return v.weight > 0; })
          .sort(function (a, b) { return b.weight - a.weight || b.lineCount - a.lineCount; }).slice(0, options.limit || 6);
        if (!videos.length) {
          body.appendChild(el('p', 'small text-secondary mb-0', 'Nenhuma das ' + data.imported + ' transcrições importadas cita versículos relacionados com ' + (day.label || 'este dia') + '.'));
          return;
        }
        videos.forEach(function (v) {
          var box = el('section', 'ss-yt');
          var title = el('div', 'fw-semibold', v.title);
          box.appendChild(title);
          if (v.language === 'eng' || looksEnglish(v.title)) autoTranslate(title, 'name');
          var parts = [];
          if (v.kinds.cited) parts.push(plural(v.kinds.cited, 'texto do dia', 'textos do dia'));
          if (v.kinds.para) parts.push(plural(v.kinds.para, 'texto dos parágrafos', 'textos dos parágrafos'));
          if (v.kinds.tsk) parts.push(plural(v.kinds.tsk, 'referência TSK', 'referências TSK'));
          box.appendChild(el('div', 'small text-secondary', originText(v) + ' · cita ' + parts.join(', ')));
          var ul = el('ul', 'list-unstyled mb-1 mt-1');
          var related = v.hits.filter(function (h) { return h.refs.some(function (r) { return rel[r]; }); });
          // moments with the day's own texts first, then in video order
          related.sort(function (a, b) {
            var ra = Math.max.apply(null, a.refs.map(function (r) { return rel[r] ? REL_RANK[rel[r].kind] : 0; }));
            var rb = Math.max.apply(null, b.refs.map(function (r) { return rel[r] ? REL_RANK[rel[r].kind] : 0; }));
            return rb - ra || a.line - b.line;
          });
          related.slice(0, options.moments || 6).forEach(function (h) {
            var li = momentItem(v, h.start, h.text, h.refs, rel);
            if (li) ul.appendChild(li);
          });
          box.appendChild(ul);
          if (related.length > (options.moments || 6)) box.appendChild(el('div', 'small text-secondary', '+ ' + (related.length - (options.moments || 6)) + ' momentos na transcrição.'));
          var row = el('div', 'd-flex flex-wrap gap-1 mt-1');
          row.appendChild(toolLink('Ler a transcrição', transcriptHref(v.id), 'bi-file-text'));
          row.appendChild(watchLink(v));
          var pb = practiceBtn(v.refs.filter(function (r) { return rel[r]; }).map(passageFromRef).filter(Boolean), 'Prática livre com estes versículos', null, { collection: 'youtube', id: v.id });
          if (pb) row.appendChild(pb);
          box.appendChild(row);
          body.appendChild(box);
        });
      });
    }).catch(function () {
      body.replaceChildren(el('p', 'small text-secondary mb-0', 'Não foi possível consultar as transcrições (o servidor local está ativo?).'));
    });
  }

  // Videos that cite the clicked text; in each, every other verse cited near
  // the moments it does (by default anywhere in the video; the reader can
  // narrow the window), each nearby moment under the closest citation.
  // Filter: minutes before and after each citation of the clicked text in
  // which other verses count (empty = the whole video); kept in this browser.
  var WHOLE_VIDEO = 21600;
  var NEAR_KEY = 'ssNearMinutes.v1';
  function nearMinutes() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(NEAR_KEY) || 'null'); } catch (e) { /* none */ }
    function ok(x) { return typeof x === 'number' && x >= 0 ? x : null; }
    return saved && typeof saved === 'object' ? { before: ok(saved.before), after: ok(saved.after) } : { before: null, after: null };
  }
  function saveNearMinutes(m) {
    try { localStorage.setItem(NEAR_KEY, JSON.stringify(m)); } catch (e) { /* ignore */ }
  }
  var NEAR = { kind: 'near', label: 'citado perto' };

  function shortClock(seconds) {
    seconds = Math.abs(seconds);
    return seconds < 60 ? seconds + ' s' : clock(seconds).replace(/^0:/, '');
  }

  function buildYoutubeTab(pane, p, social) {
    var minutes = nearMinutes();
    var kind = '';
    try { kind = ['audio', 'video'].indexOf(localStorage.getItem('ssMediaKind')) !== -1 ? localStorage.getItem('ssMediaKind') : ''; } catch (e) { /* none */ }

    // what was found, said once, in plain words (it is also announced when it changes)
    var head = el('h3', 'ss-feed-title');
    head.setAttribute('aria-live', 'polite');
    pane.appendChild(head);

    // the one toolbar: type, filter, order; the rarely needed things live under «Opções»
    var bar = el('div', 'ss-feedbar');
    pane.appendChild(bar);
    var kindBar = el('div', 'ss-seg');
    kindBar.setAttribute('role', 'group');
    kindBar.setAttribute('aria-label', 'Tipo de conteúdo');
    var kindButtons = [['', 'Todos'], ['video', 'Vídeo'], ['audio', 'Áudio']].map(function (o) {
      var b = el('button', 'ss-seg-btn', o[1]);
      b.type = 'button';
      b.addEventListener('click', function () {
        kind = o[0];
        try { localStorage.setItem('ssMediaKind', kind); } catch (e) { /* ignore */ }
        markKind();
        show();
      });
      kindBar.appendChild(b);
      return [o[0], b];
    });
    // with «Vídeo»: leave out the videos of the other platforms (AudioVerse, 3ABN, Amara…) and keep YouTube's
    var youtubeOnly = false;
    try { youtubeOnly = localStorage.getItem('ssYoutubeOnly') === '1'; } catch (e) { /* none */ }
    var onlyBar = el('div', 'ss-seg');
    var onlyBtn = el('button', 'ss-seg-btn', 'Só YouTube');
    onlyBtn.type = 'button';
    onlyBtn.title = 'Mostrar só os vídeos do YouTube';
    onlyBtn.addEventListener('click', function () {
      youtubeOnly = !youtubeOnly;
      try { localStorage.setItem('ssYoutubeOnly', youtubeOnly ? '1' : '0'); } catch (e) { /* ignore */ }
      markKind();
      show();
    });
    onlyBar.appendChild(onlyBtn);
    function markKind() {
      kindButtons.forEach(function (x) { x[1].classList.toggle('is-on', x[0] === kind); x[1].setAttribute('aria-pressed', String(x[0] === kind)); });
      onlyBar.hidden = kind !== 'video';
      onlyBtn.classList.toggle('is-on', youtubeOnly);
      onlyBtn.setAttribute('aria-pressed', String(youtubeOnly));
    }
    markKind();
    if (!social) bar.append(kindBar, onlyBar);
    var filterIn = el('input', 'ss-field ss-filter');
    filterIn.type = 'search';
    filterIn.name = 'ss-media-filter';
    filterIn.autocomplete = 'off';
    filterIn.spellcheck = false;
    filterIn.placeholder = 'Filtrar por título, canal ou frase…';
    filterIn.setAttribute('aria-label', 'Filtrar por título, canal ou frase');
    var sortSel = el('select', 'ss-field ss-sort');
    sortSel.name = 'ss-media-sort';
    sortSel.setAttribute('aria-label', 'Ordenar os resultados');
    [['near', 'Mais versículos perto'], ['moments', 'Mais momentos'], ['channel', 'Por canal']].forEach(function (o) {
      var op = el('option', '', o[1]); op.value = o[0]; sortSel.appendChild(op);
    });
    bar.append(filterIn, sortSel);

    var opts = el('details', 'ss-opts');
    opts.appendChild(el('summary', '', 'Opções e ajuda'));
    var optsBody = el('div', 'ss-opts-body');
    opts.appendChild(optsBody);
    optsBody.appendChild(el('p', 'mb-2', social ? 'Cada linha é um post. A ligação abre-o na rede social e os versículos citados no mesmo post aparecem como etiquetas.' :
      'O tempo ▶ abre o vídeo ou o áudio nesse segundo. «30 s antes e depois» toca o excerto aqui mesmo. As etiquetas são os outros versículos que o vídeo cita perto deste momento. As transcrições em inglês são traduzidas automaticamente.'));
    var controls = el('div', 'ss-near-filter');
    controls.appendChild(el('span', '', 'Outros versículos citados até'));
    function minutesInput(side, text) {
      var input = el('input', 'ss-field ss-minutes');
      input.type = 'number';
      input.inputMode = 'decimal';
      input.min = '0';
      input.step = '0.5';
      input.placeholder = 'todos';
      input.name = 'ss-near-' + side;
      input.id = 'ssNear' + side + Math.random().toString(36).slice(2, 8);
      input.setAttribute('aria-label', 'Minutos ' + text + ' do texto clicado (vazio: todo o vídeo)');
      if (minutes[side] !== null) input.value = String(minutes[side]);
      var lab = el('label', '', 'min ' + text);
      lab.htmlFor = input.id;
      controls.appendChild(input);
      controls.appendChild(lab);
      return input;
    }
    var beforeInput = minutesInput('before', 'antes');
    controls.appendChild(el('span', '', 'e'));
    var afterInput = minutesInput('after', 'depois');
    var whole = el('button', 'ss-link-btn', 'Todo o vídeo');
    whole.type = 'button';
    controls.appendChild(whole);
    if (!social) optsBody.appendChild(controls);
    var practiceSlot = el('div', 'mt-2');
    optsBody.appendChild(practiceSlot);
    pane.appendChild(opts);

    var body = el('div', 'ss-feed-body');
    pane.appendChild(body);
    var own = Object.create(null);
    verseKeys([p]).forEach(function (k) { own[k] = 1; });
    var run = 0;

    function readMinutes(input) {
      var x = parseFloat(String(input.value).replace(',', '.'));
      return isFinite(x) && x >= 0 ? x : null;
    }
    // the server looks within the wider side; each side is then applied here
    function show() {
      var current = ++run;
      minutes = { before: readMinutes(beforeInput), after: readMinutes(afterInput) };
      saveNearMinutes(minutes);
      var limits = { before: minutes.before === null ? WHOLE_VIDEO : Math.round(minutes.before * 60),
        after: minutes.after === null ? WHOLE_VIDEO : Math.round(minutes.after * 60) };
      function inside(delta) { return delta < 0 ? -delta <= limits.before : delta <= limits.after; }
      head.textContent = 'A procurar nas transcrições…';
      body.replaceChildren(loadingRows('A procurar nas transcrições…', 4));
      youtubeVerses(Object.keys(own), 50, 50, Math.max(limits.before, limits.after, 1), kind, social ? 'social' : '', !social && kind === 'video' && youtubeOnly ? 'youtube' : '').then(function (data) {
        if (current !== run) return;
        body.replaceChildren();
        data.videos.forEach(function (v) {
          v.hits.forEach(function (h) {
            h.near = (h.near || []).filter(function (n) { return inside((n.start || 0) - (h.start || 0)); });
          });
          var refs = Object.create(null);
          v.hits.forEach(function (h) {
            (h.allRefs || []).forEach(function (r) { if (!own[r]) refs[r] = 1; });
            h.near.forEach(function (n) { n.refs.forEach(function (r) { if (!own[r]) refs[r] = 1; }); });
          });
          v.nearCount = Object.keys(refs).length;
        });
        loaded = data;
        if (!data.videos.length) {
          head.textContent = social ? 'Nenhum post cita este texto' : 'Nenhuma pregação cita este texto';
          body.appendChild(el('p', 'ss-empty', social ? 'Ainda não há posts das redes sociais importados que citem este versículo. Importe mais na app de importação.' : 'Há ' + (data.imported || 0).toLocaleString('pt-PT') + ' transcrições importadas, mas nenhuma cita este versículo. Experimente um versículo vizinho.'));
          return;
        }
        loadedHeading = social ? plural(data.total || data.videos.length, 'post cita', 'posts citam') + ' este texto' :
          plural(data.total || data.videos.length, 'pregação cita', 'pregações citam') + ' este texto' +
          (data.total > data.videos.length ? ' (as ' + data.videos.length + ' melhores)' : '');
        head.textContent = loadedHeading;
        var allCited = [];
        data.videos.forEach(function (v) {
          v.hits.forEach(function (h) {
            allCited = allCited.concat(h.allRefs || []);
            (h.near || []).forEach(function (n) { allCited = allCited.concat(n.refs); });
          });
        });
        practiceSlot.replaceChildren();
        appendPractice(practiceSlot, refRanges(allCited), 'Prática livre com todos os textos citados nesta aba', 'btn btn-outline-success btn-sm ss-practice-btn');
        results = el('div');
        body.appendChild(results);
        drawResults();
      }).catch(function () {
        if (current !== run) return;
        head.textContent = 'Não foi possível consultar as transcrições';
        var again = el('button', 'ss-more', 'Tentar de novo');
        again.type = 'button';
        again.addEventListener('click', show);
        body.replaceChildren(note('O servidor local não respondeu. Confirme que o serve.py está a correr e tente de novo.', 'warning'), again);
      });
    }
    var loaded = null, results = null, loadedHeading = '';
    function drawResults() {
      if (!loaded || !results) return;
      var words = filterIn.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      var list = loaded.videos.filter(function (v) {
        var hay = ((v.title || '') + ' ' + (v.channel || '') + ' ' + v.hits.map(function (h) { return h.text || ''; }).join(' ')).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      });
      var how = sortSel.value;
      list.sort(function (a, b) {
        if (how === 'channel') return String(a.channel || '').localeCompare(String(b.channel || '')) || b.lineCount - a.lineCount;
        if (how === 'moments') return b.lineCount - a.lineCount || b.nearCount - a.nearCount;
        return b.nearCount - a.nearCount || b.lineCount - a.lineCount;
      });
      results.replaceChildren();
      if (words.length) head.textContent = list.length + ' de ' + loaded.videos.length + ' ' + (social ? 'posts' : 'pregações') + ' com «' + filterIn.value.trim() + '»';
      else head.textContent = loadedHeading;
      if (!list.length) { results.appendChild(el('p', 'ss-empty', 'Nenhum resultado com este filtro. Apague o texto para ver todos.')); return; }
      {
        var buildRow = function (v) {
          var local = Object.create(null), when = Object.create(null);
          Object.keys(own).forEach(function (k) { local[k] = { kind: 'cited', label: 'este texto' }; });
          function noteNear(ref, delta) {
            if (own[ref]) return;
            local[ref] = NEAR;
            if (when[ref] === undefined || Math.abs(delta) < Math.abs(when[ref])) when[ref] = delta;
          }
          // each nearby moment once, under the citation of this text closest to it
          var owner = Object.create(null);
          v.hits.forEach(function (h, i) {
            (h.allRefs || []).forEach(function (r) { noteNear(r, 0); });
            (h.near || []).forEach(function (n) {
              var delta = (n.start || 0) - (h.start || 0);
              n.refs.forEach(function (r) { noteNear(r, delta); });
              var cur = owner[n.line];
              if (!cur || Math.abs(delta) < Math.abs(cur.delta)) owner[n.line] = { hit: i, delta: delta, near: n };
            });
          });
          var associated = Object.keys(when).sort(function (a, b) {
            var x = a.split('.').map(Number), y = b.split('.').map(Number);
            return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
          });
          // One row per video. The quote is what the person came for, so it leads (like a citation: the words,
          // then who said them). Opening the row gives every moment, then the verses cited near, then the actions.
          var box = el('details', 'ss-yt ss-row');
          box.setAttribute('role', 'listitem');
          var summary = el('summary', 'ss-row-head');
          var main = el('div', 'ss-row-main');
          summary.appendChild(main);
          box.appendChild(summary);
          var first = v.hits[0];
          if (first && first.text) {
            var quote = el('blockquote', 'ss-quote');
            var when1 = momentLink(v, first.start);
            when1.classList.add('ss-time-pill');
            when1.setAttribute('aria-label', 'Abrir ' + (v.title || 'o vídeo') + ' em ' + clock(first.start || 0));
            when1.addEventListener('click', function (event) { event.stopPropagation(); });
            quote.appendChild(when1);
            var quoteText = el('span', 'ss-quote-text', first.text);
            if (v.language === 'eng') autoTranslate(quoteText, 'quiet');
            quote.appendChild(quoteText);
            main.appendChild(quote);
          }
          var cite = el('div', 'ss-cite');
          var ico = el('i', 'bi ' + platformIcon(v));
          ico.setAttribute('aria-hidden', 'true');
          var title = el('span', 'ss-cite-title', v.title);
          if (v.language === 'eng' || looksEnglish(v.title)) autoTranslate(title, 'name');
          var from = el('span', 'ss-cite-from', v.channel || platformName(v));
          var citeText = el('span', 'ss-cite-text');
          citeText.append(title, document.createTextNode(' '), from);
          cite.append(ico, citeText);
          main.appendChild(cite);
          var side = el('span', 'ss-row-side');
          if (v.language === 'eng') {
            var en = el('span', 'ss-tag', 'EN');
            en.title = 'Em inglês, traduzido automaticamente';
            side.appendChild(en);
          }
          if (v.lineCount > 1) side.appendChild(el('span', 'ss-count', v.lineCount + ' momentos'));
          summary.appendChild(side);
          var nearBox = null;
          if (associated.length) {
            nearBox = el('details', 'ss-card-near');
            if (associated.length <= 8) nearBox.open = true;
            nearBox.appendChild(el('summary', '', plural(associated.length, 'outro versículo citado perto', 'outros versículos citados perto')));
            var chips = el('div', 'ss-chips');
            associated.forEach(function (r) {
              var c = refChip(r, false);
              if (!c) return;
              c.classList.add('ss-chip-near');
              c.title = when[r] ? 'citado ' + shortClock(when[r]) + (when[r] < 0 ? ' antes' : ' depois') : 'citado no mesmo momento';
              chips.appendChild(c);
            });
            nearBox.appendChild(chips);
          }
          var ul = el('ul', 'ss-moments');
          var more = null;
          v.hits.forEach(function (h, i) {
            var li = momentItem(v, h.start, h.text, h.allRefs && h.allRefs.length ? h.allRefs : h.refs, local, { before: h.before, after: h.after });
            if (!li) return;
            var mine = Object.keys(owner).map(function (line) { return owner[line]; })
              .filter(function (o) { return o.hit === i; })
              .sort(function (a, b) { return a.near.line - b.near.line; });
            if (mine.length) {
              var fold = el('details', 'ss-card-near');
              fold.appendChild(el('summary', '', plural(mine.length, 'passagem citada perto deste momento', 'passagens citadas perto deste momento')));
              li.appendChild(fold);
              var sub = el('ul', 'list-unstyled ms-3 border-start ps-2 mt-1');
              mine.forEach(function (o) {
                var item = momentItem(v, o.near.start, o.near.text, o.near.refs, local,
                  { note: '(' + shortClock(o.delta) + (o.delta < 0 ? ' antes)' : ' depois)') });
                if (item) sub.appendChild(item);
              });
              fold.appendChild(sub);
            }
            if (i < 3) { ul.appendChild(li); return; }
            if (!more) {
              more = el('details', 'ss-card-more');
              more.appendChild(el('summary', 'small text-secondary', 'Mais ' + (v.hits.length - 3) + (v.hits.length - 3 === 1 ? ' momento' : ' momentos')));
              more.appendChild(el('ul', 'list-unstyled mb-1 mt-1'));
            }
            more.lastChild.appendChild(li);
          });
          box.appendChild(ul);
          if (more) box.appendChild(more);
          if (nearBox) box.appendChild(nearBox);
          var row = el('div', 'd-flex flex-wrap gap-1 mt-2');
          row.appendChild(toolLink('Ler a transcrição', transcriptHref(v.id), 'bi-file-text'));
          row.appendChild(watchLink(v));
          // only the verses of this text that the video really cites (a single
          // verse cited from a longer passage stays a single verse), then the nearby ones
          var cited = (v.refs || []).filter(function (r) { return own[r]; });
          var pb = practiceBtn(cited.concat(associated).map(passageFromRef).filter(Boolean), 'Prática livre com os versículos citados', null, { collection: 'youtube', id: v.id });
          if (pb) row.appendChild(pb);
          box.appendChild(row);
          return box;
        };
        var feed = el('div', 'ss-feed'), count = 10;
        feed.setAttribute('role', 'list');
        var moreBtn = el('button', 'ss-more');
        moreBtn.type = 'button';
        results.append(feed, moreBtn);
        var paint = function () {
          feed.replaceChildren();
          list.slice(0, count).forEach(function (v) { feed.appendChild(buildRow(v)); });
          moreBtn.hidden = count >= list.length;
          moreBtn.textContent = 'Mostrar mais ' + Math.min(10, list.length - count) + ' (' + (list.length - count) + ' por ver)';
        };
        moreBtn.addEventListener('click', function () { count += 10; paint(); });
        paint();
      }
    }
    sortSel.addEventListener('change', drawResults);
    var filterTimer = null;
    filterIn.addEventListener('input', function () { clearTimeout(filterTimer); filterTimer = setTimeout(drawResults, 150); });
    var timer = null;
    [beforeInput, afterInput].forEach(function (input) {
      input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(show, 500); });
    });
    whole.addEventListener('click', function () { beforeInput.value = ''; afterInput.value = ''; show(); });
    show();
  }

  // Under a lesson video that has an imported transcript: the Bible texts it
  // cites (green when the lesson cites them too), the moments it cites the
  // lesson's texts and the whole transcript.
  function transcriptBlock(video, lessonKeys) {
    var d = el('details', 'ss-yt-transcript mt-2');
    d.appendChild(el('summary', 'small fw-semibold', 'Transcrição importada: textos bíblicos citados e leitura'));
    var body = el('div', 'mt-2');
    d.appendChild(body);
    d.addEventListener('toggle', function () {
      if (!d.open || d.dataset.ready) return;
      d.dataset.ready = '1';
      body.appendChild(loading('A carregar a transcrição…'));
      fetchJsonLocal('youtube-item?id=' + encodeURIComponent(video.transcript)).then(function (t) {
        body.replaceChildren();
        var first = Object.create(null), byLine = Object.create(null);
        Object.keys(t.references).forEach(function (ref) {
          (t.references[ref] || []).forEach(function (line) {
            if (first[ref] === undefined || line < first[ref]) first[ref] = line;
            (byLine[line] || (byLine[line] = [])).push(ref);
          });
        });
        var refs = Object.keys(first).filter(function (r) { return passageFromRef(r) && BIBLE[passageFromRef(r).bookIdx]; })
          .sort(function (a, b) { return first[a] - first[b]; });
        var common = refs.filter(function (r) { return lessonKeys[r]; });
        body.appendChild(el('div', 'small fw-semibold', plural(refs.length, 'texto bíblico citado', 'textos bíblicos citados') + ' no vídeo, por ordem' +
          (common.length ? ' (' + common.length + ' também na lição, a verde)' : '') + ':'));
        var chipsBox = el('div', 'd-flex flex-wrap gap-1 mt-1 mb-2');
        refs.forEach(function (r) { var c = refChip(r, lessonKeys[r]); if (c) chipsBox.appendChild(c); });
        body.appendChild(chipsBox);
        appendPractice(body, refs.map(passageFromRef), 'Prática livre com os textos do vídeo', 'btn btn-outline-success btn-sm ss-practice-btn mb-2');
        var video2 = { videoId: t.videoId || video.videoId, transcript: video.transcript, media: t.media, url: t.url, mediaType: t.mediaType, platform: t.platform,
          approximateTiming: t.approximateTiming,
          platformName: t.platformName, language: t.language };
        var lessonLines = Object.keys(byLine).map(Number).filter(function (l) { return byLine[l].some(function (r) { return lessonKeys[r]; }); })
          .sort(function (a, b) { return a - b; });
        if (lessonLines.length) {
          body.appendChild(el('div', 'small fw-semibold mt-2', 'Momentos em que fala dos textos da lição:'));
          var ul = el('ul', 'list-unstyled');
          var rel = Object.create(null);
          Object.keys(lessonKeys).forEach(function (k) { rel[k] = { kind: 'cited', label: 'texto de ' + lessonKeys[k] }; });
          lessonLines.forEach(function (l) {
            var li = momentItem(video2, t.starts[l], t.lines[l], byLine[l], rel, { t: t });
            if (li) ul.appendChild(li);
          });
          body.appendChild(ul);
        }
        var all = el('details', 'ss-yt-full');
        all.appendChild(el('summary', 'small', 'Ler a transcrição completa aqui (' + t.lines.length + ' parágrafos' + (t.language === 'eng' ? ', traduzidos ao aparecer' : '') + ')'));
        all.addEventListener('toggle', function () {
          if (!all.open || all.dataset.ready) return;
          all.dataset.ready = '1';
          var list = el('ul', 'list-unstyled mt-2');
          t.lines.forEach(function (text, l) { list.appendChild(transcriptLine(video2, { start: t.starts[l], text: text }, byLine[l], lessonKeys)); });
          all.appendChild(list);
        });
        body.appendChild(all);
        body.appendChild(toolLink('Abrir na biblioteca (marcações, pesquisa)', transcriptHref(video.transcript), 'bi-file-text', 'btn btn-sm ss-soft mt-2'));
      }).catch(function () {
        body.replaceChildren(note('Não foi possível carregar a transcrição.', 'warning'));
      });
    });
    return d;
  }

  function renderPassage(container, p, options) {
    options = options || {};
    var links = options.links;
    // five groups by what the reader wants; the sections inside a group show as a second row only
    // when there is more than one (the sections open when first needed)
    function section(spec) { return spec; }
    var bible = [
      { id: 'text', label: 'Texto', icon: 'bi-book', build: function (pane) { buildTextTab(pane, p); } }
    ];
    var explain = [
      { id: 'comm', label: 'Comentário', icon: 'bi-chat-square-text', build: function (pane) { buildCommentaryTab(pane, p, links); } },
      { id: 'dicts', label: 'Dicionários', icon: 'bi-journal-text', build: function (pane) { buildDictionariesTab(pane, p); } },
      { id: 'topics', label: 'Temas', icon: 'bi-tags', build: function (pane) { buildTopicsTab(pane, p); } }
    ];
    var references = [
      { id: 'refs', label: 'Referências cruzadas', icon: 'bi-diagram-3', build: function (pane) { buildReferencesTab(pane, p, links); } }
    ];
    var sources = LIBRARY_TABS.map(function (spec) {
      return { id: spec.id, label: spec.label, icon: spec.icon, build: function (pane) { buildCollectionTab(pane, p, spec); } };
    }).concat([
      { id: 'lib', label: 'Todas as coleções', icon: 'bi-bookshelf', build: function (pane) { buildLibraryTab(pane, p, links, options); } }
    ]);
    // videos and audios, and social posts, stay apart: two sections of the one group
    var media = [
      { id: 'yt', label: 'Vídeos e áudios', icon: 'bi-collection-play', build: function (pane) { buildYoutubeTab(pane, p); } },
      { id: 'social', label: 'Redes sociais', icon: 'bi-share', build: function (pane) { buildYoutubeTab(pane, p, true); } }
    ];
    function group(id, label, icon, sections) {
      return { id: id, label: label, icon: icon, build: function (pane) {
        if (sections.length === 1) sections[0].build(pane);
        else tabs(pane, sections.map(section), 'nested');
      } };
    }
    tabs(container, [
      group('g-bible', 'Bíblia', 'bi-book', bible),
      group('g-explain', 'Explicar', 'bi-chat-square-text', explain),
      group('g-refs', 'Referências', 'bi-diagram-3', references),
      group('g-sources', 'Fontes', 'bi-bookshelf', sources),
      group('g-media', 'Vídeos', 'bi-collection-play', media)
    ], 'block');
  }

  // ---------- the lesson's prose, paragraph by paragraph, against the Bible ----------

  var engine = null;
  var paraCache = Object.create(null);

  // ---------- weighting (same criteria as the cross-references menu) ----------
  //
  // The verses proposed for a paragraph are first gathered by content
  // similarity, TSK and dictionary links; then they are ranked with the
  // weighted score of crossrefs.html ("Pesos das valorizações"):
  //   coloured words and divine terms per content word of the verse
  //   + synonyms of the paragraph's words per word × synonym weight
  //   + Strong's codes shared with the cited verses per word × Strong weight
  //   + links in the network (TSK / dictionary) × network weight
  // and the best placed ones are kept.
  var WEIGHTS_KEY = 'sabbathSchool.weights.v1';
  var DEFAULT_WEIGHTS = { coloredWord: 3, divineTerm: 1, synonym: 4, strong: 5, incoming: 1 };
  var POOL = 24;           // candidates weighed per paragraph

  function getWeights() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(WEIGHTS_KEY) || 'null'); } catch (e) { /* defaults */ }
    var w = {};
    Object.keys(DEFAULT_WEIGHTS).forEach(function (k) {
      w[k] = saved && saved[k] !== undefined ? saved[k] : DEFAULT_WEIGHTS[k];
    });
    return window.CrossrefsUtils ? window.CrossrefsUtils.normalizeWeights(w) : w;
  }

  function setWeights(w) {
    try { localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w)); } catch (e) { /* ignore */ }
    paraCache = Object.create(null);
  }

  function divineTermCount(text) {
    return (String(text).match(/[A-Za-zÀ-ÖØ-öø-ÿ]+/g) || []).filter(function (word) {
      var n = normalize(word);
      return n === 'jesus' || n === 'cristo' || n === 'senhor' || n === 'deus' || word === 'Espírito';
    }).length;
  }

  function weighCandidates(cands, info, weights) {
    var CU = window.CrossrefsUtils;
    if (!CU) return;
    var strongSources = { hebrew: window.BDB_VERSE_STRONGS, greek: window.THAYER_VERSE_STRONGS, lxx: window.LXX_VERSE_STRONGS };
    var anchors = (info.cited.length ? info.cited : (info.dayCited || [])).map(function (c) {
      return { bookIdx: c[0], chapter: c[1], verse: c[2] };
    });
    var sourceStrong = weights.strong > 0 ? CU.buildSourceStrongSet(anchors, strongSources) : Object.create(null);
    var sourceWords = weights.synonym > 0
      ? CU.buildSourceWordSet([info.text].concat(info.cited.map(function (c) { return verseText('BIBLE_PT', c[0], c[1], c[2]); })))
      : Object.create(null);
    cands.forEach(function (r) {
      var text = verseText('BIBLE_PT', r.bookIdx, r.chapter, r.verse);
      var words = text.split(/\s+/).filter(Boolean);
      var spans = window.BibleHighlight ? window.BibleHighlight.computeSpans(words) : [];
      var colored = spans.filter(Boolean).length;
      var divine = divineTermCount(text);
      var density = CU.computeVerseDensity({ text: text, coloredWords: colored, divineTerms: new Array(divine) }, weights);
      var lex = CU.computeTargetLexicalMetrics(sourceWords, sourceStrong, r.bookIdx, r.chapter, r.verse, r.verse, BIBLE, strongSources, weights);
      var links = r.reasons.length;
      r.weighted = CU.computeWeightedScore({
        colorDensity: density, synonymPerWord: lex.synonymPerWord, strongPerWord: lex.strongPerWord, incomingCount: links
      }, weights);
      r.metrics = {
        colored: colored, divine: divine, synonyms: lex.synonymMatchCount, synonymPairs: lex.synonymPairs,
        strong: lex.strongMatchCount, links: links
      };
    });
  }

  // ---------- extra suggestions from the local server ----------
  // /verse-suggestions (serve.py, scripts/verse_embeddings.py) gives, per
  // paragraph, the verses closest in meaning (multilingual model, Bible of the
  // paragraph's language) and the verses the library cites together with the
  // ones it cites. They are fetched ahead for a whole page of paragraphs and
  // merged in bibleForParagraph; without the server, today's search alone.
  // Weights measured with scripts/eval_verse_suggestions.js.
  // Weights of the reciprocal-rank fusion, tuned with scripts/eval_verse_suggestions.js
  // on held-out library paragraphs (recall@6 on the test set, por / eng, one citation
  // hidden · no citations): word search alone 0.27·0.32 / 0.17·0; with these lists
  // about 0.58·0.72 / 0.59·0.76. The lists come from the server
  // (verse_embeddings.Suggester): pt/kjv closest verses to the whole paragraph,
  // sent_pt/sent_kjv sentence by sentence, knn the verses cited by the library's
  // paragraphs closest in meaning (other books), cocited those cited with this one's.
  var SUGGEST_WEIGHTS = {
    por: { current: 1, pt: 0.5, kjv: 0.25, sent_pt: 0.5, sent_kjv: 0.25, knn: 1, cocited: 1 },
    other: { current: 2, pt: 0.5, kjv: 1, sent_pt: 1.5, sent_kjv: 1, knn: 3, cocited: 1.5 }
  };
  var SEMANTIC_LISTS = ['pt', 'kjv', 'sent_pt', 'sent_kjv', 'knn'];
  var suggestions = Object.create(null);
  var suggestionsOff = false;

  function suggestionKey(text, cited, language) {
    return (language || 'por') + '|' + (cited || []).map(function (c) { return c.join('.'); }).join(',') + '|' + text;
  }

  function infoKey(info) { return suggestionKey(info.semanticText || info.text, info.cited, info.language) + '|' + (info.book || ''); }

  // infos: [{text, cited, semanticText?, language?}] -> Promise, never rejected
  function prefetchSuggestions(infos) {
    if (suggestionsOff || typeof fetch !== 'function') return Promise.resolve();
    var groups = Object.create(null);
    infos.forEach(function (info) {
      var text = info.semanticText || info.text;
      if (!text || text.split(/\s+/).length < 4 || suggestions[infoKey(info)]) return;
      var language = info.language || 'por';
      (groups[language] || (groups[language] = [])).push({ key: infoKey(info), text: text, cited: (info.cited || []).slice(0, 60), book: info.book || '' });
    });
    var jobs = [];
    Object.keys(groups).forEach(function (language) {
      var list = groups[language];
      for (var i = 0; i < list.length; i += 50) jobs.push({ language: language, list: list.slice(i, i + 50) });
    });
    return jobs.reduce(function (promise, job) {
      return promise.then(function () {
        if (suggestionsOff) return;
        return fetch('/verse-suggestions', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: job.language, paragraphs: job.list.map(function (x) { return { text: x.text, cited: x.cited, book: x.book }; }) })
        }).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (data) {
          (data.results || []).forEach(function (result, i) { if (job.list[i]) suggestions[job.list[i].key] = result; });
        });
      });
    }, Promise.resolve()).catch(function () { suggestionsOff = true; });
  }

  function setSuggestions(info, result) { suggestions[infoKey(info)] = result; }

  // today's ranking (best first) merged with the server's two lists
  function fuseSuggestions(ranked, extra, info, exclude, limit) {
    var w = info.language && info.language !== 'por' ? SUGGEST_WEIGHTS.other : SUGGEST_WEIGHTS.por;
    function key(r) { return r.bookIdx + '.' + r.chapter + '.' + r.verse; }
    var byKey = Object.create(null);
    ranked.forEach(function (r) { byKey[key(r)] = r; });
    var semantic = Object.create(null), near = Object.create(null), from = Object.create(null);
    var lists = [{ weight: w.current, keys: ranked.map(key) }];
    SEMANTIC_LISTS.forEach(function (name) {
      if (!w[name]) return;
      var found = (extra.semantic || {})[name] || [];
      var mark = name === 'knn' ? near : semantic;
      lists.push({ weight: w[name], keys: found.slice(0, 10).map(function (v) { var k = v.slice(0, 3).join('.'); mark[k] = 1; return k; })
        .concat(found.slice(10).map(function (v) { return v.slice(0, 3).join('.'); })) });
    });
    var coKeys = (extra.cocited || []).map(function (v) { var k = v.slice(0, 3).join('.'); from[k] = v[3]; return k; });
    lists.push({ weight: w.cocited, keys: coKeys });
    var keys = window.SabbathBibleSearch.fuse(lists, exclude, limit);
    var words = null;
    return keys.map(function (k) {
      var r = byKey[k];
      if (!r) {
        var n = k.split('.').map(Number);
        if (!BIBLE[n[0]]) return null;
        if (!words) {
          words = Object.create(null);
          window.SabbathBibleSearch.tokens(info.text).forEach(function (t) { words[t] = 1; });
        }
        var matched = window.SabbathBibleSearch.tokens(verseText('BIBLE_PT', n[0], n[1], n[2]))
          .filter(function (t, i, a) { return words[t] && a.indexOf(t) === i; });
        r = { bookIdx: n[0], chapter: n[1], verse: n[2], reasons: [], matched: matched, score: 0 };
      }
      r = Object.assign({}, r, { reasons: r.reasons.slice() });
      if (semantic[k]) r.reasons.push('sem');
      if (near[k]) r.reasons.push('knn');
      if (from[k]) r.reasons.push('co:' + from[k]);
      return r;
    }).filter(Boolean);
  }

  // The engine, once the server's suggestions for these paragraphs are in.
  function engineWith(infos) {
    return paragraphEngine().then(function (eng) {
      return prefetchSuggestions(infos).then(function () { return eng; });
    });
  }

  // Loads TSK + Easton (PT) and indexes the whole Bible once (~0.3 s).
  function paragraphEngine() {
    if (!engine) {
      engine = load(['tsk', 'easton_pt', 'hebrew_refs', 'greek_refs', 'lxx_refs']).then(function () {
        return new Promise(function (resolve) { setTimeout(resolve, 20); });
      }).then(function () {
        var index = window.SabbathBibleSearch.buildIndex(BIBLE);
        return {
          forParagraph: function (info, limit) { return bibleForParagraph(index, info, limit); },
          prefetch: prefetchSuggestions
        };
      });
      engine.catch(function () { engine = null; });
    }
    return engine;
  }

  // Bible references inside the Easton entries of the proper nouns (people,
  // places) the paragraph names mid-sentence.
  function dictionaryRefs(text) {
    if (!window.EastonLookupPt || !window.EastonLookupPt.hasAny || !window.BibleRefs) return [];
    var related = [];
    window.EastonLookupPt.computeDefinitions(text.split(/\s+/)).forEach(function (e) {
      var name = String(e.name || '');
      if (name.length < 3 || STOPWORDS[normalize(name)]) return;
      var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!new RegExp('[^.!?“"\\s]\\s+' + escaped + '(?![\\wÀ-ÿ])').test(text)) return; // proper noun in the prose
      var html = window.BibleRefs.linkify(e.text) + window.BibleRefs.linkifyPortuguese(e.text);
      var seen = Object.create(null), count = 0;
      var re = /data-ref="(\d+)\.(\d+)\.(\d+)\.(\d+)"/g, m;
      while ((m = re.exec(html)) && count < 40) {
        var k = m[1] + '.' + m[2] + '.' + m[3];
        if (seen[k]) continue;
        seen[k] = 1;
        count++;
        related.push({ ref: [+m[1], +m[2], +m[3], +m[4]], why: 'dic:' + name });
      }
    });
    return related;
  }

  // info: { text, cited: [[b,c,v]] }
  function bibleForParagraph(index, info, limit) {
    var weights = getWeights();
    var key = (limit || 8) + '|' + info.text + '|' + info.cited.map(function (c) { return c.join('.'); }).join(',') + '|' +
      (info.background || '').length + '|' + (info.dayCited || []).length + '|' + JSON.stringify(weights) + '|' +
      (suggestions[infoKey(info)] ? infoKey(info) : '');
    if (paraCache[key]) return paraCache[key];
    var exclude = Object.create(null);
    info.cited.forEach(function (c) { exclude[c.join('.')] = 1; });
    var context = info.cited.map(function (c) { return verseText('BIBLE_PT', c[0], c[1], c[2]); }).join(' ');
    var found = window.SabbathBibleSearch.searchParagraph(index, info.text, {
      cited: info.cited, context: context, background: info.background, tsk: window.TSK_REFS, related: dictionaryRefs(info.text),
      exclude: exclude, limit: POOL, perSentence: 6
    });
    // Rank the candidates as the cross-references menu does and keep the best.
    weighCandidates(found.results, info, weights);
    var ranked = found.results.slice().sort(function (a, b) {
      return (b.weighted || 0) - (a.weighted || 0) || b.score - a.score;
    });
    var extra = suggestions[infoKey(info)];
    var chosen = extra ? fuseSuggestions(ranked, extra, info, exclude, limit || 8) : ranked.slice(0, limit || 8);
    chosen.forEach(function (r, i) { r.rank = i + 1; });
    chosen.sort(function (a, b) { return (a.sentenceIndex || 0) - (b.sentenceIndex || 0) || a.rank - b.rank; });
    var results = chosen.map(function (r) {
      var badges = [];
      r.reasons.forEach(function (why) {
        if (why.indexOf('tsk:') === 0) {
          var n = why.slice(4).split('.').map(Number);
          badges.push({ kind: 'tsk', label: 'TSK de ' + BIBLE[n[0]].name + ' ' + n[1] + ':' + n[2] });
        } else if (why.indexOf('dic:') === 0) {
          badges.push({ kind: 'dic', label: 'Dicionário: ' + why.slice(4) });
        } else if (why === 'sem') {
          badges.push({ kind: 'sem', label: 'mesmo sentido' });
        } else if (why === 'knn') {
          badges.push({ kind: 'knn', label: 'citado em textos parecidos' });
        } else if (why.indexOf('co:') === 0) {
          var m = why.slice(3).split('.').map(Number);
          if (BIBLE[m[0]]) badges.push({ kind: 'co', label: 'citado com ' + BIBLE[m[0]].name + ' ' + m[1] + ':' + m[2] + ' na biblioteca' });
        }
      });
      if (r.matched.length >= 7) badges.unshift({ kind: 'quote', label: 'citação' });
      return {
        passage: { bookIdx: r.bookIdx, chapter: r.chapter, verseStart: r.verse, chapterEnd: r.chapter, verseEnd: r.verse },
        text: verseText('BIBLE_PT', r.bookIdx, r.chapter, r.verse),
        matched: r.matched, badges: badges, sentence: r.sentence, score: r.score,
        weighted: r.weighted, rank: r.rank, metrics: r.metrics
      };
    });
    paraCache[key] = results;
    return results;
  }

  // The prose of a lesson paragraph node, without the reference links, and
  // the verses it cites (first verses of each passage).
  function paragraphInfo(node) {
    var clone = node.cloneNode(true);
    var cited = [];
    Array.prototype.forEach.call(clone.querySelectorAll('a.verse'), function (a) {
      R.parseVerseAttr(a.getAttribute('verse'), function (b, c) {
        var ch = BIBLE[b] && BIBLE[b].chapters[c - 1];
        return ch ? ch.length : 0;
      }, a.textContent).forEach(function (p) {
        versesOf(p).slice(0, 6).forEach(function (item) { cited.push([item.bookIdx, item.chapter, item.verse]); });
      });
      a.remove();
    });
    var text = clone.textContent.replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim();
    return { text: text, cited: cited };
  }

  function dayCited(root) {
    var all = [];
    lessonParagraphs(root).forEach(function (node) { all = all.concat(paragraphInfo(node).cited); });
    return all.slice(0, 80);
  }

  function dayBackground(root) {
    var all = [];
    lessonParagraphs(root).forEach(function (node) { all = all.concat(paragraphInfo(node).cited); });
    return all.slice(0, 80).map(function (c) { return verseText('BIBLE_PT', c[0], c[1], c[2]); }).join(' ');
  }

  function lessonParagraphs(root) {
    return Array.prototype.filter.call(root.children, function (node) {
      return /^(P|BLOCKQUOTE|UL|OL)$/.test(node.tagName) && node.textContent.trim().length > 25 &&
        !/^Para descobrir mais/i.test(node.textContent.trim());
    });
  }

  function badgeEl(b) {
    var cls = b.kind === 'quote' ? 'text-bg-success' : b.kind === 'tsk' ? 'text-bg-primary' :
      b.kind === 'sem' ? 'text-bg-info' : b.kind === 'knn' ? 'text-bg-light border' : b.kind === 'co' ? 'text-bg-secondary' : 'text-bg-warning';
    return el('span', 'badge ' + cls + ' fw-normal ms-1', b.label);
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // "1.º · pontuação 2,41 · 3 palavras coloridas · …" (as in the cross-references list)
  function metricsLine(r) {
    var m = r.metrics;
    var parts = [r.rank + '.º', 'pontuação ' + (r.weighted || 0).toLocaleString('pt-PT', { maximumFractionDigits: 2 })];
    if (m.colored) parts.push(plural(m.colored, 'palavra colorida', 'palavras coloridas'));
    if (m.divine) parts.push(plural(m.divine, 'termo divino', 'termos divinos'));
    if (m.synonyms) parts.push(plural(m.synonyms, 'sinónimo', 'sinónimos') + ' (' + m.synonymPairs.slice(0, 3).map(function (p) { return p.source + '→' + p.target; }).join(', ') + ')');
    if (m.strong) parts.push(plural(m.strong, 'código Strong', 'códigos Strong'));
    if (m.links) parts.push(plural(m.links, 'ligação na rede', 'ligações na rede'));
    return el('div', 'ss-para-metrics', parts.join(' · '));
  }

  // Editor of the five weights; onChange runs after a change is saved.
  function weightsEditor(onChange) {
    var d = el('details', 'ss-weights');
    d.appendChild(el('summary', 'small', 'Pesos das valorizações (como nas referências cruzadas)'));
    var row = el('div', 'd-flex flex-wrap gap-2 align-items-end mt-2');
    var fields = [
      ['coloredWord', 'Palavras coloridas'], ['divineTerm', 'Termos divinos'], ['synonym', 'Sinónimos'],
      ['strong', "Códigos Strong's"], ['incoming', 'Ligações na rede']
    ];
    var inputs = {};
    var w = getWeights();
    fields.forEach(function (f) {
      var box = el('label', 'small ss-weight');
      box.appendChild(el('span', 'd-block', f[1]));
      var input = el('input', 'form-control form-control-sm');
      input.type = 'number'; input.min = '0'; input.max = '50'; input.step = '0.5';
      input.value = w[f[0]];
      inputs[f[0]] = input;
      box.appendChild(input);
      row.appendChild(box);
    });
    function save() {
      var next = {};
      fields.forEach(function (f) { next[f[0]] = inputs[f[0]].value; });
      setWeights(window.CrossrefsUtils ? window.CrossrefsUtils.normalizeWeights(next) : next);
      if (onChange) onChange();
    }
    Object.keys(inputs).forEach(function (k) { inputs[k].addEventListener('change', save); });
    var reset = btn('Repor (3 · 1 · 4 · 5 · 1)', null, 'btn btn-sm ss-soft');
    reset.addEventListener('click', function () {
      Object.keys(DEFAULT_WEIGHTS).forEach(function (k) { inputs[k].value = DEFAULT_WEIGHTS[k]; });
      save();
    });
    row.appendChild(reset);
    var fromCrossrefs = null;
    try { fromCrossrefs = JSON.parse(localStorage.getItem('crossrefsWeights.v1') || 'null'); } catch (e) { /* none */ }
    if (fromCrossrefs) {
      var copy = btn('Usar os das referências cruzadas', null, 'btn btn-sm ss-soft');
      copy.addEventListener('click', function () {
        var cw = window.CrossrefsUtils.normalizeWeights(fromCrossrefs);
        Object.keys(inputs).forEach(function (k) { inputs[k].value = cw[k]; });
        save();
      });
      row.appendChild(copy);
    }
    d.appendChild(row);
    d.appendChild(el('p', 'small text-secondary mt-2 mb-0', 'Para cada parágrafo juntam-se até ' + POOL + ' candidatos (semelhança de conteúdo, TSK dos textos citados, dicionário). Ficam os mais bem classificados por: palavras coloridas e termos divinos por palavra de conteúdo, sinónimos das palavras do parágrafo, códigos Strong em comum com os textos citados (ou, sem citações, com os textos do dia) e ligações na rede, cada um multiplicado pelo seu peso.'));
    return d;
  }

  // A <details> with the verses for one paragraph.
  function paragraphBlock(results, open) {
    var d = el('details', 'ss-para-bible');
    d.open = !!open;
    var s = el('summary');
    s.appendChild(icon('bi-book'));
    s.appendChild(document.createTextNode(' ' + results.length + (results.length === 1 ? ' texto bíblico' : ' textos bíblicos') + ' sobre este parágrafo'));
    d.appendChild(s);
    var list = el('ol', 'ss-para-list');
    var lastSentence = null;
    var multi = results.some(function (r) { return r.sentence !== results[0].sentence; });
    results.forEach(function (r) {
      if (multi && r.sentence && r.sentence !== lastSentence) {
        lastSentence = r.sentence;
        var q = el('li', 'ss-para-sentence', '«' + (r.sentence.length > 140 ? r.sentence.slice(0, 137) + '…' : r.sentence) + '»');
        list.appendChild(q);
      }
      var li = el('li', 'ss-para-item');
      var head = el('div');
      head.appendChild(refLink(r.passage));
      r.badges.slice(0, 3).forEach(function (b) { head.appendChild(badgeEl(b)); });
      li.appendChild(head);
      if (r.metrics) li.appendChild(metricsLine(r));
      li.appendChild(htmlBlock(window.SabbathBibleSearch.highlight(r.text, r.matched), 'ss-para-verse'));
      list.appendChild(li);
    });
    d.appendChild(list);
    if (practiceHandler) {
      var practice = btn('Praticar estes textos (prática livre)', 'bi-pencil-square', 'btn btn-link btn-sm px-0 ss-para-practice');
      practice.addEventListener('click', function () { practiceHandler(results.map(function (r) { return r.passage; }), practice); });
      d.appendChild(practice);
    }
    return d;
  }

  // Adds the verse blocks under every paragraph of a lesson day (async, so
  // the page stays responsive). `after(node)` returns where to insert.
  function annotateDay(root, options) {
    options = options || {};
    var paragraphs = lessonParagraphs(root);
    var status = options.status;
    if (status) status.replaceChildren(loading('A preparar a pesquisa na Bíblia inteira (TSK, dicionário e índice de 31 102 versículos)…'));
    return engineWith(paragraphs.map(paragraphInfo)).then(function (eng) {
      var i = 0, total = 0;
      var background = dayBackground(root);
      var cited = dayCited(root);
      return new Promise(function (resolve) {
        function step() {
          if (!root.isConnected && options.requireConnected) return resolve(total);
          if (i >= paragraphs.length) {
            if (status) status.replaceChildren(el('span', 'small text-secondary', total + ' textos bíblicos para ' + paragraphs.length + ' parágrafos. Marcados a cor: palavras em comum com o parágrafo.'));
            return resolve(total);
          }
          var node = paragraphs[i++];
          var info = paragraphInfo(node);
          info.background = background;
          info.dayCited = cited;
          if (info.text.split(/\s+/).length >= 4) {
            var results = eng.forParagraph(info, options.limit || 6);
            if (results.length) {
              total += results.length;
              var anchor = options.after ? options.after(node) : node;
              anchor.insertAdjacentElement('afterend', paragraphBlock(results, options.open));
            }
          }
          if (status && i < paragraphs.length) status.replaceChildren(loading('A procurar textos bíblicos… (' + i + '/' + paragraphs.length + ')'));
          setTimeout(step, 0);
        }
        step();
      });
    });
  }

  // Bible texts under any list of paragraphs (the reader of the study
  // library): items [{ node, text, cited: [[b, c, v]] }]. The verses a
  // paragraph cites come first ("citado no parágrafo", their consecutive
  // verses joined), then those the engine finds for it, as in the lesson.
  // options: status (element), open, limit, isCurrent() (false: stop, the
  // page changed), after(node) (where the block goes).
  function annotateParagraphs(items, options) {
    options = options || {};
    var status = options.status;
    if (status) status.replaceChildren(loading('A preparar a pesquisa na Bíblia inteira (TSK, dicionário e índice de 31 102 versículos)…'));
    var allCited = [];
    items.forEach(function (it) { allCited = allCited.concat(it.cited); });
    allCited = allCited.slice(0, 80);
    var background = allCited.map(function (c) { return verseText('BIBLE_PT', c[0], c[1], c[2]); }).join(' ');
    return engineWith(items.map(function (it) { return { text: it.text, cited: it.cited, semanticText: it.original, language: options.language, book: options.book }; })).then(function (eng) {
      var i = 0, total = 0, annotated = 0;
      return new Promise(function (resolve) {
        function step() {
          if (options.isCurrent && !options.isCurrent()) return resolve(total);
          if (i >= items.length) {
            if (status) status.replaceChildren(el('span', 'small text-secondary', plural(total, 'texto bíblico', 'textos bíblicos') + ' para ' +
              plural(annotated, 'parágrafo', 'parágrafos') + '. Verde: citado no parágrafo; marcados a cor: palavras em comum com o parágrafo.'));
            return resolve(total);
          }
          var it = items[i++];
          var cited = citedResults(it.cited);
          // it.original: the paragraph itself when it.text is not (another
          // language: the engine reads the Portuguese of the verses it cites)
          var found = it.text.split(/\s+/).length >= 4 || String(it.original || '').split(/\s+/).length >= 8 ?
            eng.forParagraph({
              text: it.text, cited: it.cited, background: background, dayCited: allCited,
              semanticText: it.original, language: options.language
            }, options.limit || 6) : [];
          var results = cited.concat(found);
          if (results.length) {
            total += results.length;
            annotated++;
            var block = paragraphBlock(results, options.open);
            var summary = block.querySelector('summary');
            summary.replaceChildren(icon('bi-book'), document.createTextNode(' ' + plural(results.length, 'texto bíblico', 'textos bíblicos') +
              ' sobre este parágrafo' + (cited.length ? ' (' + cited.length + ' ' + (cited.length === 1 ? 'citado' : 'citados') + ' nele)' : '')));
            var anchor = options.after ? options.after(it.node) : it.node;
            anchor.insertAdjacentElement('afterend', block);
          }
          if (status && i < items.length) status.replaceChildren(loading('A procurar textos bíblicos… (' + i + '/' + items.length + ')'));
          setTimeout(step, 0);
        }
        step();
      });
    });
  }

  // [[b, c, v]] -> results for paragraphBlock: one per passage, consecutive verses joined
  function citedResults(cited) {
    var sorted = cited.slice().sort(function (x, y) { return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    var passages = [];
    sorted.forEach(function (c) {
      var last = passages[passages.length - 1];
      if (last && last.bookIdx === c[0] && last.chapter === c[1] && c[2] <= last.verseEnd + 1) last.verseEnd = Math.max(last.verseEnd, c[2]);
      else passages.push({ bookIdx: c[0], chapter: c[1], verseStart: c[2], chapterEnd: c[1], verseEnd: c[2] });
    });
    return passages.filter(function (p) { return BIBLE[p.bookIdx]; }).map(function (p) {
      var parts = [];
      for (var v = p.verseStart; v <= Math.min(p.verseEnd, p.verseStart + 5); v++) {
        var t = verseText('BIBLE_PT', p.bookIdx, p.chapter, v);
        if (t) parts.push((p.verseEnd > p.verseStart ? v + ' ' : '') + t);
      }
      if (p.verseEnd > p.verseStart + 5) parts.push('…');
      return { passage: p, badges: [{ kind: 'quote', label: 'citado no parágrafo' }], text: parts.join(' '), matched: [], sentence: '' };
    });
  }

  // Exhaustive tab: the whole lesson text read against the Bible.
  function lessonBibleReading(out, days, rerun) {
    var sec = section('Leitura bíblica de todo o texto da lição', 'bi-journal-richtext',
      'Cada parágrafo de cada dia (incluindo as citações e as perguntas) com os textos bíblicos que melhor o fundamentam: semelhança de conteúdo com toda a Bíblia, referências cruzadas TSK dos textos citados e referências do dicionário para as pessoas e lugares mencionados.');
    if (rerun) sec.body.appendChild(weightsEditor(rerun));
    var body = el('div');
    body.appendChild(loading('A analisar o texto da lição…'));
    sec.body.appendChild(body);
    out.appendChild(sec.card);
    var support = section('Versículos que mais sustentam a lição', 'bi-star', 'Textos bíblicos (fora dos citados) que aparecem como fundamento de vários parágrafos.');
    var supportBody = el('div');
    support.body.appendChild(supportBody);
    out.appendChild(support.card);
    return engineWith(days.reduce(function (all, d) { return d.root ? all.concat(lessonParagraphs(d.root).map(paragraphInfo)) : all; }, [])).then(function (eng) {
      body.replaceChildren();
      var counts = Object.create(null);
      var found = [];
      days.forEach(function (d) {
        if (!d.root) return;
        var background = dayBackground(d.root);
        var cited = dayCited(d.root);
        var dayBox = el('section', 'mb-3');
        dayBox.appendChild(el('h4', 'h6 text-secondary', d.label + ' — ' + d.title));
        lessonParagraphs(d.root).forEach(function (node) {
          var info = paragraphInfo(node);
          info.background = background;
          info.dayCited = cited;
          if (info.text.split(/\s+/).length < 4) return;
          var results = eng.forParagraph(info, 6);
          var item = el('div', 'ss-reading-para');
          var isQuestion = !!node.querySelector('code');
          item.appendChild(el('p', 'mb-1 small' + (isQuestion ? ' fw-semibold' : ''),
            (isQuestion ? '❓ ' : '') + (info.text.length > 220 ? info.text.slice(0, 217) + '…' : info.text)));
          var row = chips(results.map(function (r) { return r.passage; }));
          var pb = practiceBtn(results.map(function (r) { return r.passage; }), 'Prática livre', 'btn btn-outline-success btn-sm ss-chip');
          if (pb) row.appendChild(pb);
          item.appendChild(row);
          dayBox.appendChild(item);
          results.forEach(function (r) {
            found.push(r.passage);
            var k = R.passageKey(r.passage);
            var c = counts[k] || (counts[k] = { r: r, n: 0, days: {} });
            c.n++;
            c.days[d.label] = 1;
          });
        });
        appendPractice(dayBox, function () { return refsIn(dayBox); }, 'Prática livre com todos os textos de ' + d.label, 'btn btn-outline-success btn-sm ss-practice-btn mt-1');
        body.appendChild(dayBox);
      });
      var top = Object.keys(counts).map(function (k) { return counts[k]; }).filter(function (c) { return c.n > 1; })
        .sort(function (a, b) { return b.n - a.n; });
      var lists = { paragraph: found, support: top.slice(0, 30).map(function (c) { return c.r.passage; }) };
      if (!top.length) { supportBody.appendChild(el('p', 'small text-secondary mb-0', 'Nenhum versículo aparece em mais de um parágrafo.')); return lists; }
      var ul = el('ul', 'list-unstyled ss-ref-list mb-0');
      top.slice(0, 30).forEach(function (c) {
        var li = el('li');
        li.appendChild(refLink(c.r.passage));
        li.appendChild(el('span', 'badge text-bg-warning ms-1', c.n + ' parágrafos'));
        li.appendChild(el('span', 'ss-ref-text', ' (' + Object.keys(c.days).join(', ') + ') — ' + c.r.text));
        ul.appendChild(li);
      });
      supportBody.appendChild(ul);
      appendPractice(supportBody, lists.support, 'Prática livre com estes versículos', 'btn btn-outline-success btn-sm ss-practice-btn mt-2');
      return lists;
    });
  }

  // Every verse of the study, one per line, for the free practice editor.
  function practiceSection(out) {
    var sec = section('Prática livre — versículos um por linha', 'bi-pencil-square',
      'Os versículos deste estudo, um por linha, para escrever de memória na prática livre da app: cada referência fica numa linha e o versículo escreve-se à frente, com as sugestões de palavras. Escolha que textos incluir.');
    out.appendChild(sec.card);
    var ORDER = ['cited', 'support', 'paragraph', 'bridges'];
    var groups = {};
    var checks = el('div', 'd-flex flex-wrap gap-3 mb-2');
    var pending = el('div', 'small text-secondary mb-2');
    pending.appendChild(loading('A juntar os textos encontrados para cada parágrafo…'));
    var count = el('div', 'small fw-semibold mb-1');
    var area = el('textarea', 'form-control form-control-sm font-monospace ss-practice-list');
    area.readOnly = true;
    area.rows = 10;
    area.setAttribute('aria-label', 'Versículos para a prática livre, um por linha');
    var actions = el('div', 'd-flex flex-wrap gap-2 mt-2');
    var openBtn = btn('Praticar estes versículos', 'bi-pencil-square', 'btn btn-success btn-sm');
    var copyBtn = btn('Copiar lista', 'bi-clipboard', 'btn btn-sm ss-soft');
    actions.appendChild(openBtn);
    actions.appendChild(copyBtn);
    [checks, pending, count, area, actions].forEach(function (x) { sec.body.appendChild(x); });

    function selected() {
      var list = [];
      ORDER.forEach(function (id) { if (groups[id] && groups[id].input.checked) list = list.concat(groups[id].passages); });
      return list;
    }
    function refresh() {
      var lines = window.FreePracticeLink ? window.FreePracticeLink.verseLines(selected()) : [];
      area.value = lines.join('\n');
      count.textContent = lines.length + (lines.length === 1 ? ' versículo' : ' versículos');
      openBtn.disabled = !lines.length || !practiceHandler;
      copyBtn.disabled = !lines.length;
    }
    openBtn.addEventListener('click', function () { if (practiceHandler) practiceHandler(selected(), openBtn); });
    copyBtn.addEventListener('click', function () {
      var done = function () { copyBtn.lastChild.textContent = ' Copiada'; setTimeout(function () { copyBtn.lastChild.textContent = ' Copiar lista'; }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(area.value).then(done, function () { area.select(); document.execCommand('copy'); done(); });
      else { area.select(); document.execCommand('copy'); done(); }
    });
    refresh();
    return {
      add: function (id, label, passages, checked) {
        var wrap = el('div', 'form-check m-0');
        var input = el('input', 'form-check-input');
        input.type = 'checkbox';
        input.id = 'ssPractice-' + id;
        input.checked = checked;
        input.addEventListener('change', refresh);
        var n = window.FreePracticeLink ? window.FreePracticeLink.verseLines(passages).length : passages.length;
        var l = el('label', 'form-check-label small', label + ' (' + n + ')');
        l.htmlFor = input.id;
        wrap.appendChild(input);
        wrap.appendChild(l);
        groups[id] = { input: input, passages: passages, wrap: wrap };
        checks.replaceChildren();
        ORDER.forEach(function (k) { if (groups[k]) checks.appendChild(groups[k].wrap); });
        refresh();
      },
      done: function () { pending.remove(); }
    };
  }

  // ---------- whole-lesson analysis ----------

  function normalize(text) {
    return String(text || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  // Portuguese function words that also exist as dictionary headwords.
  var STOPWORDS = {};
  ('os as um uma uns umas de do da dos das em no na nos nas ao aos que se sua seu suas seus por para com ' +
    'sem sob mas nem ou ja nao sim isto isso aquilo este esta esse essa ele ela eles elas nos vos lhe lhes ' +
    'tal tao mais menos muito pouco todo toda todos todas outro outra cada qual quem onde quando como ' +
    'porque pois entao ainda tambem so ser estar ter haver foi era sao vez')
    .split(' ').forEach(function (w) { STOPWORDS[w] = 1; });

  function countOccurrences(haystack, term) {
    var t = normalize(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!t) return 0;
    var m = haystack.match(new RegExp('(^|[^a-z0-9])' + t + '(?=[^a-z0-9]|$)', 'g'));
    return m ? m.length : 0;
  }

  function section(title, iconName, subtitle) {
    var c = el('section', 'card shadow-sm mb-3');
    var b = el('div', 'card-body');
    var h = el('h3', 'h5 mb-1');
    h.appendChild(icon(iconName + ' text-primary'));
    h.appendChild(document.createTextNode(' ' + title));
    b.appendChild(h);
    if (subtitle) b.appendChild(el('p', 'small text-secondary', subtitle));
    c.appendChild(b);
    return { card: c, body: b };
  }

  function chips(list, max) {
    var box = el('div', 'd-flex flex-wrap gap-1 mt-1');
    list.slice(0, max || list.length).forEach(function (p) {
      var a = refLink(p);
      a.className = 'ref btn btn-light btn-sm ss-chip';
      box.appendChild(a);
    });
    if (max && list.length > max) box.appendChild(el('span', 'small text-secondary align-self-center', '+' + (list.length - max)));
    return box;
  }

  function insideAny(passages, b, c, v) {
    return passages.some(function (p) {
      if (p.bookIdx !== b) return false;
      var start = p.chapter * 1000 + p.verseStart, end = p.chapterEnd * 1000 + p.verseEnd, x = c * 1000 + v;
      return x >= start && x <= end;
    });
  }

  function overlaps(p, r) {
    if (p.bookIdx !== r.bookIdx) return false;
    var a1 = p.chapter * 1000 + p.verseStart, a2 = p.chapterEnd * 1000 + p.verseEnd;
    var b1 = r.chapter * 1000 + r.verseStart, b2 = r.chapterEnd * 1000 + r.verseEnd;
    return a1 <= b2 && b1 <= a2;
  }

  // input: { days: [{id, label, title, text, passages}], videos: Promise<[]> }
  function renderLesson(container, input) {
    container.replaceChildren();
    if (input.practice) practiceHandler = input.practice;
    var intro = section('Estudo exaustivo da lição', 'bi-search-heart',
      'Cruza todos os textos e todo o texto da lição com os recursos da app: dicionários, hebraico e grego, temas de Thompson, referências cruzadas do TSK e vídeos. Escolha a semana inteira ou um dia.');
    var controls = el('div', 'd-flex flex-wrap gap-2 align-items-end');
    var label = el('label', 'form-label small mb-0 w-100', 'Âmbito');
    var select = el('select', 'form-select form-select-sm w-auto');
    select.appendChild(new Option('Semana inteira', 'all'));
    input.days.forEach(function (d) { select.appendChild(new Option(d.label + ' — ' + d.title, d.id)); });
    if (input.scope) select.value = input.scope;
    var run = btn('Gerar estudo exaustivo', 'bi-lightning-charge', 'btn btn-primary btn-sm');
    var groups = ['tsk', 'tcr', 'hebrew', 'greek', 'easton_pt'];
    run.title = 'Carrega ≈' + sizeOf(groups) + ' MB de dados locais na primeira vez';
    controls.appendChild(label);
    controls.appendChild(select);
    controls.appendChild(run);
    intro.body.appendChild(controls);
    container.appendChild(intro.card);
    var out = el('div', 'mt-3');
    container.appendChild(out);

    var lessonKeys = Object.create(null);
    input.days.forEach(function (d) {
      verseKeys(d.passages).forEach(function (k) { if (!lessonKeys[k]) lessonKeys[k] = d.label; });
    });

    // Videos don't need the big data: show them right away.
    var videoSection = section('Vídeos sobre esta lição', 'bi-youtube', 'Encontrados nas transcrições importadas e nas listagens dos canais guardadas na app, pelo número da lição e trimestre ou pelo título. Os que têm transcrição importada mostram os textos bíblicos citados e podem ser lidos aqui, traduzidos.');
    var videoBody = el('div');
    videoBody.appendChild(loading('A procurar vídeos…'));
    videoSection.body.appendChild(videoBody);
    Promise.resolve(input.videos).then(function (videos) {
      videoBody.replaceChildren();
      if (!videos || !videos.length) {
        videoBody.appendChild(el('p', 'small text-secondary mb-0', 'Ainda não há vídeos desta lição nas listagens guardadas. Atualize as listagens dos canais (scripts/download_youtube_transcripts.py) e volte a abrir.'));
        return;
      }
      var list = el('div', 'list-group');
      videos.forEach(function (v) {
        var a = el('a', v.transcript ? 'd-block text-decoration-none' : 'list-group-item list-group-item-action');
        a.href = pageHref(v);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        var title = el('div', 'fw-semibold', v.title);
        a.appendChild(title);
        if (looksEnglish(v.title)) autoTranslate(title, 'name');
        a.appendChild(el('div', 'small text-secondary', originText(v) + (v.duration ? ' · ' + Math.round(v.duration / 60) + ' min' : '') +
          (v.transcript ? ' · transcrição importada' : '')));
        if (!v.transcript) { list.appendChild(a); return; }
        var item = el('div', 'list-group-item');
        item.appendChild(a);
        item.appendChild(transcriptBlock(v, lessonKeys));
        list.appendChild(item);
      });
      videoBody.appendChild(list);
    }).catch(function () {
      videoBody.replaceChildren(el('p', 'small text-secondary mb-0', 'Não foi possível consultar as listagens de vídeos (o servidor local está ativo?).'));
    });
    container.appendChild(videoSection.card);

    function generate() {
      run.disabled = true;
      out.replaceChildren(loading('A carregar dados (≈' + sizeOf(groups) + ' MB) e a analisar…'));
      load(groups).then(function (ok) {
        // let the spinner paint before the heavy synchronous work
        return new Promise(function (resolve) { setTimeout(function () { resolve(ok); }, 30); });
      }).then(function (ok) {
        run.disabled = false;
        out.replaceChildren();
        if (!ok) { out.appendChild(note('Não foi possível carregar todos os dados locais.', 'danger')); return; }
        var days = select.value === 'all' ? input.days : input.days.filter(function (d) { return d.id === select.value; });
        analyse(out, days, generate);
      });
    }
    run.addEventListener('click', generate);
    select.addEventListener('change', function () { if (out.childNodes.length) generate(); });
    if (input.autoRun) generate();
  }

  function analyse(out, days, rerun) {
    var passages = [], seenP = Object.create(null);
    days.forEach(function (d) {
      d.passages.forEach(function (p) {
        var k = R.passageKey(p);
        if (!seenP[k]) { seenP[k] = 1; passages.push(p); }
      });
    });
    var verses = [], seenV = Object.create(null);
    passages.forEach(function (p) {
      versesOf(p).forEach(function (item) {
        var k = verseKey(item);
        if (!seenV[k]) { seenV[k] = 1; verses.push(item); }
      });
    });
    var lessonText = days.map(function (d) { return d.text; }).join('\n');
    var lessonNorm = normalize(lessonText);

    // Summary.
    var summary = section('Resumo', 'bi-bar-chart');
    var stats = el('div', 'row row-cols-2 row-cols-md-4 g-2');
    var tskTotal = 0;
    verses.forEach(function (item) { tskTotal += (window.TskLookup.getEntries(item.bookIdx, item.chapter, item.verse) || []).length; });
    [
      [passages.length, 'textos bíblicos'], [verses.length, 'versículos'],
      [lessonText.split(/\s+/).filter(Boolean).length, 'palavras da lição'], [tskTotal, 'referências TSK']
    ].forEach(function (s) {
      var col = el('div', 'col');
      var tile = el('div', 'ss-stat');
      tile.appendChild(el('div', 'ss-stat-value', s[0].toLocaleString('pt-PT')));
      tile.appendChild(el('div', 'ss-stat-label', s[1]));
      col.appendChild(tile);
      stats.appendChild(col);
    });
    summary.body.appendChild(stats);
    var bookCount = Object.create(null);
    passages.forEach(function (p) { bookCount[p.bookIdx] = (bookCount[p.bookIdx] || 0) + 1; });
    summary.body.appendChild(el('p', 'small text-secondary mt-2 mb-0', 'Livros: ' + Object.keys(bookCount).map(Number).sort(function (a, b) { return a - b; })
      .map(function (b) { return BIBLE[b].name + (bookCount[b] > 1 ? ' (' + bookCount[b] + ')' : ''); }).join(', ') + '.'));
    out.appendChild(summary.card);

    var practice = practiceSection(out);
    practice.add('cited', 'Textos citados na lição', passages, true);
    // Videos about each day: transcripts citing verses related to that day.
    var dv = section('Vídeos que citam os versículos de cada dia', 'bi-youtube',
      'Para cada dia: os vídeos e pregações importados (transcrições do YouTube, AudioVerse, 3ABN, Amara, podcasts e Internet Archive) que citam versículos relacionados com a lição desse dia — os textos do dia (verde), os textos encontrados para os seus parágrafos (amarelo) e as referências TSK desses textos (azul) — com o texto de cada versículo e o momento do vídeo.');
    days.forEach(function (d) {
      var box = el('div', 'mb-3');
      box.appendChild(el('h4', 'h6 text-secondary', d.label + ' — ' + d.title));
      dv.body.appendChild(box);
      dayVideos(box, d, { limit: days.length > 1 ? 3 : 6, moments: 4 });
    });
    out.appendChild(dv.card);
    lessonBibleReading(out, days, rerun).then(function (lists) {
      practice.add('support', 'Versículos que mais sustentam a lição', lists.support, true);
      practice.add('paragraph', 'Todos os textos encontrados para cada parágrafo', lists.paragraph, false);
      practice.done();
    }, function () { practice.done(); });

    // Glossary: Easton (PT) over the lesson's own words.
    var gloss = section('Glossário da lição', 'bi-journal-text', 'Pessoas, lugares e conceitos mencionados no texto da lição, com o Dicionário Bíblico de Easton (português), ordenados pelo número de menções.');
    var words = lessonText.split(/\s+/);
    var glossEntries = window.EastonLookupPt.computeDefinitions(words).filter(function (e) {
      var n = normalize(e.name);
      return n.length > 2 && !STOPWORDS[n];
    }).map(function (e) {
      return { entry: e, count: countOccurrences(lessonNorm, e.name) || 1 };
    }).sort(function (a, b) { return b.count - a.count || a.entry.name.localeCompare(b.entry.name, 'pt'); });
    gloss.body.appendChild(el('p', 'small mb-2', glossEntries.length + ' termos encontrados.'));
    var glossBox = el('div', 'ss-gloss');
    gloss.body.appendChild(glossBox);
    chunked(glossBox, glossEntries, function (g) {
      return entryDetails(g.entry.name, g.entry.text, { badge: g.count + '×' });
    });
    out.appendChild(gloss.card);

    // Key original words (tf-idf over Strong's numbers).
    var key = section('Palavras-chave no hebraico e no grego', 'bi-alphabet', 'Palavras originais que aparecem nos textos desta lição muito mais do que no resto da Bíblia (peso = frequência na lição × raridade na Bíblia²; ficam de fora as palavras com mais de 1500 versículos, como artigos e preposições). Toque para ler o léxico e todas as ocorrências.');
    var freq = strongFrequency();
    var totalVerses = 31102;
    var strongs = Object.create(null);
    verses.forEach(function (item) {
      lexiconEntries(item).forEach(function (e) {
        var s = strongs[e.strong] || (strongs[e.strong] = { strong: e.strong, text: e.text, glosses: {}, verses: [] });
        s.glosses[e.name] = (s.glosses[e.name] || 0) + 1;
        s.verses.push(item);
      });
    });
    var ranked = Object.keys(strongs).map(function (k) {
      var s = strongs[k];
      var global = freq[k] || 1;
      var idf = Math.log(totalVerses / global);
      s.score = s.verses.length * idf * idf;
      s.global = global;
      s.gloss = Object.keys(s.glosses).sort(function (a, b) { return s.glosses[b] - s.glosses[a]; })[0];
      return s;
    }).filter(function (s) { return s.global <= 1500; })
      .sort(function (a, b) { return b.score - a.score; }).slice(0, 40);
    var keyBox = el('div');
    ranked.forEach(function (s) {
      var lang = s.strong.charAt(0) === 'H' ? 'hebraico' : 'grego';
      keyBox.appendChild(entryDetails(s.gloss + ' · ' + s.strong + ' (' + lang + ')', s.text, {
        badge: s.verses.length + ' na lição · ' + s.global + ' na Bíblia',
        translateKey: s.strong,
        extra: function (body) {
          body.appendChild(el('div', 'small fw-semibold mt-2', 'Nesta lição:'));
          var inLesson = s.verses.map(function (v) { return { bookIdx: v.bookIdx, chapter: v.chapter, verseStart: v.verse, chapterEnd: v.chapter, verseEnd: v.verse }; });
          body.appendChild(chips(inLesson, 30));
          appendPractice(body, inLesson, 'Prática livre com estes versículos da lição', 'btn btn-outline-success btn-sm ss-practice-btn mt-1');
          occurrencesBlock(s.strong, s.verses[0], body);
        }
      }));
    });
    key.body.appendChild(keyBox);
    out.appendChild(key.card);

    // Recurring Thompson topics.
    var topics = section('Temas recorrentes (Cadeia de Thompson)', 'bi-signpost-split', 'Temas do índice de Thompson que ligam vários textos da lição: o fio condutor da semana.');
    var tmap = Object.create(null);
    verses.forEach(function (item) {
      window.TcrLookup.getEntries(item.bookIdx, item.chapter, item.verse).forEach(function (e) {
        var t = tmap[e.name] || (tmap[e.name] = { entry: e, verses: [] });
        t.verses.push(item);
      });
    });
    var tlist = Object.keys(tmap).map(function (k) { return tmap[k]; })
      .sort(function (a, b) { return b.verses.length - a.verses.length; });
    var topBox = el('div');
    tlist.slice(0, 40).forEach(function (t) {
      topBox.appendChild(entryDetails(t.entry.name, t.entry.text, {
        html: t.entry.html, badge: t.verses.length + ' versículos', translateKey: 'tcr:' + t.entry.name, translateName: true,
        extra: function (body) {
          body.appendChild(el('div', 'small fw-semibold mt-2', 'Textos da lição neste tema:'));
          var inTopic = t.verses.map(function (v) { return { bookIdx: v.bookIdx, chapter: v.chapter, verseStart: v.verse, chapterEnd: v.chapter, verseEnd: v.verse }; });
          body.appendChild(chips(inTopic, 30));
          appendPractice(body, inTopic, 'Prática livre com estes textos da lição', 'btn btn-outline-success btn-sm ss-practice-btn mt-1');
        }
      }));
    });
    if (!tlist.length) topBox.appendChild(el('p', 'small text-secondary', 'Sem temas.'));
    topics.body.appendChild(topBox);
    out.appendChild(topics.card);

    // Bridge texts and links between the lesson's own texts (TSK).
    var targets = Object.create(null);
    var internal = [];
    var seenLink = Object.create(null);
    passages.forEach(function (p) {
      versesOf(p).forEach(function (item) {
        window.TskLookup.getEntries(item.bookIdx, item.chapter, item.verse).forEach(function (e) {
          var r = { bookIdx: e.ref[0], chapter: e.ref[1], verseStart: e.ref[2], chapterEnd: e.ref[1], verseEnd: e.ref[3] };
          var other = passages.filter(function (q) { return q !== p && overlaps(q, r); })[0];
          if (other) {
            var lk = [R.passageKey(p), R.passageKey(other)].sort().join('|');
            if (!seenLink[lk]) { seenLink[lk] = 1; internal.push([p, other]); }
            return;
          }
          if (insideAny([p], r.bookIdx, r.chapter, r.verseStart)) return;
          var k = e.ref.join('.');
          var t = targets[k] || (targets[k] = { entry: e, from: Object.create(null), fromList: [] });
          var pk = R.passageKey(p);
          if (!t.from[pk]) { t.from[pk] = 1; t.fromList.push(p); }
        });
      });
    });

    var linksSec = section('Ligações entre os textos da lição', 'bi-bezier2', 'Pares de textos desta lição que o TSK liga diretamente entre si: mostram como a lição constrói o seu argumento.');
    if (internal.length) {
      var ul = el('ul', 'list-unstyled mb-0 ss-ref-list');
      internal.forEach(function (pair) {
        var li = el('li');
        li.appendChild(refLink(pair[0]));
        li.appendChild(document.createTextNode(' ↔ '));
        li.appendChild(refLink(pair[1]));
        ul.appendChild(li);
      });
      linksSec.body.appendChild(ul);
      var pairList = [];
      internal.forEach(function (pair) { pairList.push(pair[0], pair[1]); });
      appendPractice(linksSec.body, pairList, 'Prática livre com estes textos', 'btn btn-outline-success btn-sm ss-practice-btn mt-2');
    } else linksSec.body.appendChild(el('p', 'small text-secondary mb-0', 'O TSK não liga diretamente estes textos entre si.'));
    out.appendChild(linksSec.card);

    var bridges = Object.keys(targets).map(function (k) { return targets[k]; })
      .filter(function (t) { return t.fromList.length > 1; })
      .sort(function (a, b) { return b.fromList.length - a.fromList.length; });
    var bridgeSec = section('Textos-ponte', 'bi-signpost-2', 'Versículos fora da lição para onde apontam vários textos da lição ao mesmo tempo. São leituras complementares com grande probabilidade de iluminar o tema.');
    var bl = el('div');
    chunked(bl, bridges, function (t) {
      var box = el('div', 'ss-bridge');
      var line = el('div');
      line.appendChild(refLink({ bookIdx: t.entry.ref[0], chapter: t.entry.ref[1], verseStart: t.entry.ref[2], chapterEnd: t.entry.ref[1], verseEnd: t.entry.ref[3] }, t.entry.name));
      line.appendChild(el('span', 'badge text-bg-warning ms-1', t.fromList.length + ' textos'));
      line.appendChild(el('span', 'ss-ref-text', ' — ' + t.entry.text));
      box.appendChild(line);
      var from = el('div', 'small text-secondary');
      from.appendChild(document.createTextNode('Ligado a: '));
      t.fromList.forEach(function (p, i) {
        if (i) from.appendChild(document.createTextNode(', '));
        from.appendChild(refLink(p));
      });
      box.appendChild(from);
      return box;
    });
    if (!bridges.length) bl.appendChild(el('p', 'small text-secondary mb-0', 'Sem textos-ponte.'));
    bridgeSec.body.appendChild(bl);
    appendPractice(bridgeSec.body, bridges.map(function (t) {
      return { bookIdx: t.entry.ref[0], chapter: t.entry.ref[1], verseStart: t.entry.ref[2], chapterEnd: t.entry.ref[1], verseEnd: t.entry.ref[3] };
    }), 'Prática livre com todos os textos-ponte', 'btn btn-outline-success btn-sm ss-practice-btn mt-2');
    out.appendChild(bridgeSec.card);
    practice.add('bridges', 'Textos-ponte (TSK)', bridges.map(function (t) {
      return { bookIdx: t.entry.ref[0], chapter: t.entry.ref[1], verseStart: t.entry.ref[2], chapterEnd: t.entry.ref[1], verseEnd: t.entry.ref[3] };
    }), false);
  }

  // Videos about one lesson in the saved channel listings (/youtube-listings).
  // info: { lesson: 11, quarter: 4, year: 2026, titles: ['Manifestação…', 'Prophetic…'] }
  function findVideos(info) {
    var titles = (info.titles || []).map(normalize).filter(function (t) { return t.length >= 6; });
    var params = new URLSearchParams();
    titles.forEach(function (t) { params.append('contains', t); });
    params.append('contains', 'lesson ' + info.lesson);
    params.append('contains', 'licao ' + info.lesson);
    params.append('contains', 'licao ' + String(info.lesson).padStart(2, '0'));
    params.append('contains', 'lesson ' + String(info.lesson).padStart(2, '0'));
    var q = info.quarter, y = info.year;
    var quarterRe = new RegExp('(q' + q + '\\s*(of\\s*)?' + y + ')|(' + q + '\\s*(st|nd|rd|th|o|a|\u00b0)?\\.?\\s*(quarter|trimestre|trim)\\.?\\s*(de|of)?\\s*' + y + ')');
    var lessonRe = new RegExp('(lesson|licao)\\s*(n\\.?\\s*)?0?' + info.lesson + '(?!\\d)');
    return fetch(DATA_BASE + 'youtube-listings?' + params.toString()).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (videos) {
      var seen = Object.create(null);
      return videos.map(function (v) {
        var t = normalize(v.title);
        var score = 0;
        if (titles.some(function (x) { return t.indexOf(x) !== -1; })) score += 10;
        if (lessonRe.test(t) && quarterRe.test(t)) score += 8;
        if (titles.some(function (x) { return t.indexOf(x) !== -1; }) && !lessonRe.test(t) && /20\d\d/.test(t) && t.indexOf(String(y)) === -1) score -= 10;
        return { video: v, score: score };
      }).filter(function (x) {
        var key = x.video.videoId || x.video.transcript || x.video.url;
        if (x.score < 8 || seen[key]) return false;
        seen[key] = 1;
        return true;
      }).sort(function (a, b) { return b.score - a.score; }).map(function (x) { return x.video; });
    });
  }

  return {
    renderPassage: renderPassage,
    renderLesson: renderLesson,
    findVideos: findVideos,
    passageFromKey: passageFromKey,
    passageFromRef: passageFromRef,
    libraryLinks: libraryLinks,
    versesOf: versesOf,
    // the sections (perícopes) that start in a chapter, in order: { title, range }
    chapterSections: function (b, c) {
      return loadPericopes().then(function (list) {
        return list.filter(function (x) { return Math.floor(x.start / 1000000) - 1 === b && Math.floor(x.start / 1000) % 1000 === c; })
          .map(function (x) { return { title: x.title, range: pericopeRange(x) }; });
      });
    },
    paragraphEngine: paragraphEngine,
    engineWith: engineWith,
    setWeights: setWeights,
    defaultWeights: DEFAULT_WEIGHTS,
    pool: POOL,
    dayBackground: dayBackground,
    dayCited: dayCited,
    prefetchSuggestions: prefetchSuggestions,
    setSuggestions: setSuggestions,
    setPractice: function (fn) { practiceHandler = fn; },
    weightsEditor: weightsEditor,
    getWeights: getWeights,
    dayVideos: dayVideos,
    // verse key "b.c.v" -> { kind: 'cited'|'para'|'tsk', label } for a day { passages, root, label }
    dayRelations: dayRelations,
    paragraphInfo: function (node, root) {
      var info = paragraphInfo(node);
      if (root) { info.background = dayBackground(root); info.dayCited = dayCited(root); }
      return info;
    },
    lessonParagraphs: lessonParagraphs,
    annotateDay: annotateDay,
    annotateParagraphs: annotateParagraphs
  };
})();
