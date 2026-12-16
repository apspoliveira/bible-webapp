(function () {
  'use strict';

  var books = window.BIBLE_PT || [];
  var els = {
    book: document.getElementById('bookSelect'),
    chapter: document.getElementById('chapterSelect'),
    verse: document.getElementById('verseSelect'),
    endChapter: document.getElementById('endChapterSelect'),
    endVerse: document.getElementById('endVerseSelect'),
    wholeChapter: document.getElementById('wholeChapterCheck'),
    form: document.getElementById('chainForm'),
    button: document.getElementById('exploreButton'),
    depth: document.getElementById('depthInput'),
    limit: document.getElementById('limitInput'),
    priority: document.getElementById('prioritySelect'),
    testament: document.getElementById('testamentSelect'),
    bookSearch: document.getElementById('bookSearch'),
    bookOptions: document.getElementById('bookOptionsList'),
    bookSummary: document.getElementById('bookSelectionSummary'),
    status: document.getElementById('statusMessage'),
    results: document.getElementById('resultsSection'),
    summary: document.getElementById('resultsSummary'),
    topics: document.getElementById('startTopics'),
    themes: document.getElementById('themePanel'),
    list: document.getElementById('referenceList'),
    download: document.getElementById('downloadButton'),
    saveAllMemo: document.getElementById('saveAllMemoButton')
  };
  var currentDownload = null;
  var currentChainVerses = [];
  var chainContext = null; // what render() was given, so the themes can filter it again
  var themeOff = Object.create(null); // themes (full names) the person unticked
  var wordMarks = window.BibleWordMarks.create({
    root: els.list,
    toolbar: document.getElementById('wordMarkTools'),
    showStatus: showStatus
  });

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function populateBooks() {
    els.book.innerHTML = books.map(function (book, index) {
      return '<option value="' + index + '">' + escapeHtml(book.name) + '</option>';
    }).join('');
    els.book.value = '0';
    populateChapters();
  }

  function populateChapters() {
    var book = books[Number(els.book.value)];
    els.chapter.innerHTML = book.chapters.map(function (_, index) {
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.chapter.value = '0';
    populateVerses();
    populateEndChapters();
  }

  function populateVerses() {
    var chapter = books[Number(els.book.value)].chapters[Number(els.chapter.value)];
    els.verse.innerHTML = chapter.map(function (_, index) {
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.verse.value = '0';
  }

  function populateEndChapters() {
    var book = books[Number(els.book.value)];
    var startChapter = Number(els.chapter.value);
    els.endChapter.innerHTML = book.chapters.slice(startChapter).map(function (_, offset) {
      var index = startChapter + offset;
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.endChapter.value = String(startChapter);
    populateEndVerses();
  }

  function populateEndVerses() {
    var book = books[Number(els.book.value)];
    var startChapter = Number(els.chapter.value);
    var endChapter = Number(els.endChapter.value);
    var firstVerse = endChapter === startChapter ? Number(els.verse.value) : 0;
    var endChapterVerses = book.chapters[endChapter];
    els.endVerse.innerHTML = endChapterVerses.slice(firstVerse).map(function (_, offset) {
      var index = firstVerse + offset;
      return '<option value="' + index + '">' + (index + 1) + '</option>';
    }).join('');
    els.endVerse.value = String(endChapter > startChapter
      ? endChapterVerses.length - 1 : firstVerse);
  }

  function updateRangeControls() {
    var wholeChapter = els.wholeChapter.checked;
    els.verse.disabled = wholeChapter;
    els.endChapter.disabled = wholeChapter;
    els.endVerse.disabled = wholeChapter;
  }

  function populateBookOptions() {
    els.bookOptions.innerHTML = '';
    books.forEach(function (book, index) {
      var wrapper = document.createElement('div');
      wrapper.className = 'scope-choice form-check';
      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'form-check-input chain-book-choice';
      checkbox.value = String(index);
      checkbox.id = 'chainBook' + index;
      checkbox.checked = true;
      var label = document.createElement('label');
      label.className = 'form-check-label';
      label.htmlFor = checkbox.id;
      label.textContent = book.name;
      wrapper.appendChild(checkbox);
      wrapper.appendChild(label);
      els.bookOptions.appendChild(wrapper);
    });
    updateBookSelectionSummary();
  }

  function selectedBooks() {
    var selected = Object.create(null);
    els.bookOptions.querySelectorAll('.chain-book-choice:checked').forEach(function (checkbox) {
      selected[checkbox.value] = true;
    });
    return selected;
  }

  function updateBookSelectionSummary() {
    var count = Object.keys(selectedBooks()).length;
    els.bookSummary.textContent = count === books.length
      ? 'Todos os ' + books.length + ' livros selecionados.'
      : count + ' de ' + books.length + ' livros selecionados.';
  }

  function filterBookOptions() {
    var query = els.bookSearch.value.trim().toLocaleLowerCase('pt-PT')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    els.bookOptions.querySelectorAll('.scope-choice').forEach(function (choice) {
      var label = choice.querySelector('label').textContent.toLocaleLowerCase('pt-PT')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      choice.hidden = query && label.indexOf(query) === -1;
    });
  }

  function reference(bookIdx, chapter, verse) {
    return books[bookIdx].name + ' ' + chapter + ':' + verse;
  }

  function formatSelection(start) {
    var bookName = books[start.bookIdx].name;
    if (start.wholeChapter) return bookName + ' ' + start.chapter + ' (capítulo inteiro)';
    if (start.chapter === start.endChapter) {
      return bookName + ' ' + start.chapter + ':' + start.verse +
        (start.endVerse > start.verse ? '-' + start.endVerse : '');
    }
    return bookName + ' ' + start.chapter + ':' + start.verse + '-' +
      start.endChapter + ':' + start.endVerse;
  }

  function verseText(bookIdx, chapter, verse) {
    return books[bookIdx].chapters[chapter - 1][verse - 1] || '';
  }

  function referencesInLine(line, topicId) {
    var container = document.createElement('div');
    container.innerHTML = window.BibleRefs.linkify(line);
    var found = [];
    container.querySelectorAll('a.ref').forEach(function (anchor) {
      var parts = anchor.dataset.ref.split('.').map(Number);
      found.push({
        bookIdx: parts[0],
        chapter: parts[1],
        verseStart: parts[2],
        verseEnd: parts[3],
        topicId: topicId
      });
    });
    return found;
  }

  function topicStructure(topicId, cache) {
    if (cache[topicId]) return cache[topicId];
    var topic = window.TCR_TOPICS[topicId];
    if (!topic) {
      cache[topicId] = { references: [], sections: [] };
      return cache[topicId];
    }

    var path = [];
    var sections = Object.create(null);
    var references = [];
    var seenReferences = Object.create(null);
    var headingId = 0;

    function addToSection(key, name, depth, found) {
      var section = sections[key];
      if (!section) {
        section = { name: name, references: [], seen: Object.create(null), depth: depth };
        sections[key] = section;
      }
      found.forEach(function (ref) {
        var key = ref.bookIdx + '.' + ref.chapter + '.' + ref.verseStart + '.' + ref.verseEnd;
        if (!seenReferences[key]) {
          seenReferences[key] = true;
          references.push(ref);
        }
        if (!section.seen[key]) {
          section.seen[key] = true;
          section.references.push(ref);
        }
      });
    }

    function addReferences(found) {
      if (!found.length) return;
      var ancestors = [];
      var keys = [];
      for (var i = 0; i < path.length; i++) {
        ancestors.push(path[i].label);
        keys.push(path[i].id);
        addToSection(keys.join('\u0000'), ancestors.join(' › '), i + 1, found);
      }
      if (!path.length) addToSection('', 'Referências gerais', 0, found);
    }

    function heading(value) {
      return value.trim();
    }

    topic[1].split(/\r?\n/).forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line) return;

      var found = referencesInLine(line, topicId);
      if (found.length) {
        addReferences(found);
        return;
      }
      if (/^(?:--SEE\b|&\s*)/i.test(line)) return;

      var letterHeading = /^\(([A-Z])\)\s*(.*)$/.exec(line);
      var numberHeading = /^\((\d+)\)\s*(.*)$/.exec(line);
      var lowerHeading = /^\(([a-z])\)\s*(.*)$/.exec(line);
      var dashHeading = /^---+\s*(.*)$/.exec(line);
      if (letterHeading) {
        path = [{ id: String(++headingId), label: heading(letterHeading[2]) || line }];
      } else if (numberHeading) {
        path = path.slice(0, 1);
        path.push({ id: String(++headingId), label: heading(numberHeading[2]) || line });
      } else if (lowerHeading) {
        path = path.slice(0, 2);
        path.push({ id: String(++headingId), label: heading(lowerHeading[2]) || line });
      } else if (dashHeading) {
        path = path.slice(0, 3);
        path.push({ id: String(++headingId), label: heading(dashHeading[1]) || line });
      }
    });

    cache[topicId] = {
      references: references,
      sections: Object.keys(sections).map(function (key) { return sections[key]; })
    };
    return cache[topicId];
  }

  function groupsForVerse(bookIdx, chapter, verse, verseTopics, cache) {
    var topicIds = verseTopics[bookIdx + '.' + chapter + '.' + verse] || [];
    var groups = [];
    topicIds.forEach(function (topicId) {
      var topic = window.TCR_TOPICS[topicId];
      if (!topic) return;
      var structure = topicStructure(topicId, cache);
      var matchingSections = structure.sections.filter(function (section) {
        return section.references.some(function (ref) {
          return ref.bookIdx === bookIdx && ref.chapter === chapter &&
            verse >= ref.verseStart && verse <= ref.verseEnd;
        });
      });
      if (matchingSections.length) {
        var deepest = Math.max.apply(null, matchingSections.map(function (section) {
          return section.depth;
        }));
        matchingSections.filter(function (section) {
          return section.depth === deepest;
        }).forEach(function (section) {
          groups.push({
            name: topic[0] + ' › ' + section.name,
            references: section.references
          });
        });
      } else if (structure.references.length) {
        groups.push({ name: topic[0], references: structure.references });
      }
    });
    return groups;
  }

  function bookAllowed(bookIdx, options) {
    if (options.testament === 'old' && bookIdx >= 39) return false;
    if (options.testament === 'new' && bookIdx < 39) return false;
    return !!options.books[bookIdx];
  }

  function allowedBookCount(options) {
    var count = 0;
    books.forEach(function (_, bookIdx) {
      if (bookAllowed(bookIdx, options)) count++;
    });
    return count;
  }

  function addTopicReferences(frontier, groups, depth, fromNode, options, visitedVerses) {
    for (var groupIndex = 0; groupIndex < groups.length; groupIndex++) {
      var group = groups[groupIndex];
      for (var refIndex = 0; refIndex < group.references.length; refIndex++) {
        var ref = group.references[refIndex];
        if (!bookAllowed(ref.bookIdx, options)) continue;
        for (var verse = ref.verseStart; verse <= ref.verseEnd; verse++) {
          var key = ref.bookIdx + '.' + ref.chapter + '.' + verse;
          if (visitedVerses[key]) continue;
          visitedVerses[key] = true;
          frontier.push({
            ref: {
              bookIdx: ref.bookIdx,
              chapter: ref.chapter,
              verseStart: verse,
              verseEnd: verse
            },
            depth: depth,
            from: reference(fromNode.bookIdx, fromNode.chapter, fromNode.verse),
            fromText: verseText(fromNode.bookIdx, fromNode.chapter, fromNode.verse),
            fromNode: fromNode,
            topic: group.name
          });
        }
      }
    }
  }

  function hasAdditionalReferences(groups, options, visitedVerses) {
    for (var groupIndex = 0; groupIndex < groups.length; groupIndex++) {
      var refs = groups[groupIndex].references;
      for (var refIndex = 0; refIndex < refs.length; refIndex++) {
        var ref = refs[refIndex];
        if (!bookAllowed(ref.bookIdx, options)) continue;
        for (var verse = ref.verseStart; verse <= ref.verseEnd; verse++) {
          var key = ref.bookIdx + '.' + ref.chapter + '.' + verse;
          var book = books[ref.bookIdx];
          var chapterVerses = book && book.chapters[ref.chapter - 1];
          if (!visitedVerses[key] && chapterVerses && verse <= chapterVerses.length) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function explore(start, depthLimit, verseLimit, options) {
    var verseTopics = window.TCR_VERSES || {};
    var topicCache = Object.create(null);
    var startTopicNames = Object.create(null);
    var visitedVerses = Object.create(null);
    var nodes = [];
    var frontier = [];
    var truncated = false;

    start.nodes.forEach(function (node) {
      var startKey = node.bookIdx + '.' + node.chapter + '.' + node.verse;
      visitedVerses[startKey] = true;
      var startGroups = groupsForVerse(
        node.bookIdx, node.chapter, node.verse, verseTopics, topicCache
      );
      startGroups.forEach(function (group) {
        startTopicNames[group.name] = true;
      });
      addTopicReferences(
        frontier,
        startGroups,
        1,
        node,
        options,
        visitedVerses
      );
    });

    while (frontier.length) {
      var depth = frontier[0].depth;
      var validFrontier = frontier.filter(function (item) {
        var ref = item.ref;
        var book = books[ref.bookIdx];
        var chapterVerses = book && book.chapters[ref.chapter - 1];
        return chapterVerses && ref.verseStart >= 1 &&
          ref.verseEnd <= chapterVerses.length;
      });
      var remaining = verseLimit - nodes.length;
      if (validFrontier.length > remaining) {
        validFrontier = validFrontier.slice(0, remaining);
        truncated = true;
      }

      validFrontier.forEach(function (item) {
        var ref = item.ref;
        var key = ref.bookIdx + '.' + ref.chapter + '.' + ref.verseStart;
        nodes.push({
          bookIdx: ref.bookIdx,
          chapter: ref.chapter,
          verse: ref.verseStart,
          depth: item.depth,
          from: item.from,
          fromText: item.fromText,
          fromNode: item.fromNode,
          topic: item.topic,
          topicCount: (verseTopics[key] || []).length
        });
      });
      if (truncated || depth >= depthLimit) break;

      if (nodes.length >= verseLimit) {
        truncated = validFrontier.some(function (item) {
          var ref = item.ref;
          var nextGroups = groupsForVerse(
            ref.bookIdx, ref.chapter, ref.verseStart, verseTopics, topicCache
          );
          return hasAdditionalReferences(nextGroups, options, visitedVerses);
        });
        break;
      }

      var nextFrontier = [];
      validFrontier.forEach(function (item) {
        var ref = item.ref;
        var nextGroups = groupsForVerse(
          ref.bookIdx, ref.chapter, ref.verseStart, verseTopics, topicCache
        );
        addTopicReferences(
          nextFrontier,
          nextGroups,
          depth + 1,
          { bookIdx: ref.bookIdx, chapter: ref.chapter, verse: ref.verseStart },
          options,
          visitedVerses
        );
      });
      frontier = nextFrontier;
    }

    nodes.sort(function (a, b) {
      var canonical = a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse;
      if (options.priority === 'canonical') return canonical;
      if (options.priority === 'topic') {
        return a.topic.localeCompare(b.topic, 'pt-PT') ||
          a.depth - b.depth || canonical;
      }
      if (options.priority === 'topics') {
        return b.topicCount - a.topicCount || a.depth - b.depth || canonical;
      }
      return a.depth - b.depth || canonical;
    });

    return {
      topics: Object.keys(startTopicNames),
      verses: nodes,
      truncated: truncated
    };
  }

  function showStatus(message, kind) {
    els.status.textContent = message;
    els.status.className = 'alert alert-' + kind;
  }

  function buildDownload(start, result, summary, verseLimit) {
    var lines = [
      'Cadeia de versículos Thompson',
      'Passagem inicial: ' + start.reference,
      summary,
      '',
      'Tópicos ligados ao versículo inicial:',
      result.topics.length ? result.topics.join('; ') : 'Nenhum tópico Thompson indexado.',
      '',
      'Versículos na cadeia:'
    ];
    result.verses.forEach(function (item, index) {
      lines.push(
        (index + 1) + '. ' + reference(item.bookIdx, item.chapter, item.verse) +
        ' (nível ' + item.depth + '; tópico: ' + item.topic +
        '; ' + item.topicCount + ' tópicos associados; a partir de ' + item.from + ')'
      );
      lines.push('Texto de origem (' + item.from + '): ' + (item.fromText ||
        'Texto indisponível nesta tradução.'));
      lines.push(verseText(item.bookIdx, item.chapter, item.verse) ||
        'Texto indisponível nesta tradução.');
      lines.push('');
    });
    if (!result.verses.length) {
      lines.push('Não foram encontradas outras passagens nos tópicos deste versículo.');
    }
    if (result.truncated) {
      lines.push('', 'Aviso: resultados limitados a ' + verseLimit + ' versículos.');
    }
    return lines.join('\r\n');
  }

  function downloadResults() {
    if (!currentDownload) return;
    var blob = new Blob(['\uFEFF' + currentDownload.text], {
      type: 'text/plain;charset=utf-8'
    });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = currentDownload.filename;
    link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function updateMemoCountBadges() {
    if (!window.BibleMemoList) return;
    var total = window.BibleMemoList.count();
    document.querySelectorAll('.memo-list-count').forEach(function (el) {
      el.textContent = String(total);
    });
  }

  function setMemoButtonState(button, saved) {
    button.classList.toggle('btn-success', saved);
    button.classList.toggle('btn-outline-primary', !saved);
    button.setAttribute('aria-pressed', saved ? 'true' : 'false');
    button.innerHTML = saved
      ? '<i class="bi bi-bookmark-check-fill" aria-hidden="true"></i> Guardado'
      : '<i class="bi bi-bookmark-plus" aria-hidden="true"></i> Memorizar';
  }

  function refreshMemoButtons() {
    if (!window.BibleMemoList) return;
    els.list.querySelectorAll('.memo-toggle-btn').forEach(function (btn) {
      setMemoButtonState(btn, window.BibleMemoList.has(btn.dataset.memoKey));
    });
    updateMemoCountBadges();
  }

  function memoItemFromChain(item) {
    return {
      bookIdx: item.bookIdx,
      chapter: item.chapter,
      verseStart: item.verse,
      verseEnd: item.verse,
      reference: reference(item.bookIdx, item.chapter, item.verse),
      source: 'tcr',
      context: item.topic + ' (a partir de ' + item.from + ')'
    };
  }

  function saveAllChainToMemo() {
    if (!window.BibleMemoList || !currentChainVerses.length) return;
    var res = window.BibleMemoList.addMany(currentChainVerses.map(memoItemFromChain));
    refreshMemoButtons();
    showStatus(res.addedCount
      ? res.addedCount + ' versículo(s) adicionado(s) à lista de memorização (total: ' + res.total + ').'
      : 'Todos os versículos desta cadeia já estavam na lista de memorização.', 'success');
  }

  // ---- themes: every distinct "topic › section › subsection" of the chain (the finest level the
  // Thompson index has) can be ticked or unticked; the list, "Guardar todos" and the download follow
  function themeTree(verses) {
    var topics = Object.create(null);
    verses.forEach(function (item) {
      var parts = item.topic.split(' › ');
      var head = parts.shift();
      var topic = topics[head] || (topics[head] = { name: head, themes: Object.create(null), count: 0 });
      var theme = topic.themes[item.topic] || (topic.themes[item.topic] = {
        full: item.topic, label: parts.join(' › ') || 'Referências gerais do tópico', count: 0, depth: item.depth });
      theme.count++;
      theme.depth = Math.min(theme.depth, item.depth);
      topic.count++;
    });
    return Object.keys(topics).sort(function (a, b) { return a.localeCompare(b, 'pt-PT'); }).map(function (name) {
      var topic = topics[name];
      topic.list = Object.keys(topic.themes).map(function (key) { return topic.themes[key]; })
        .sort(function (a, b) { return a.depth - b.depth || a.label.localeCompare(b.label, 'pt-PT'); });
      return topic;
    });
  }

  function buildThemePanel(verses) {
    var tree = themeTree(verses);
    var total = tree.reduce(function (sum, topic) { return sum + topic.list.length; }, 0);
    if (!total) { els.themes.innerHTML = ''; return; }
    var html = '<details class="scope-options" id="themeDetails"><summary id="themeSummary">Escolher temas da cadeia</summary><div class="pt-3">' +
      '<div class="d-flex flex-wrap gap-2 mb-2">' +
      '<input class="form-control form-control-sm scope-search" id="themeSearch" type="search" placeholder="Filtrar temas…" aria-label="Filtrar temas">' +
      '<button class="btn btn-outline-secondary btn-sm" id="themesAll" type="button">Todos</button>' +
      '<button class="btn btn-outline-secondary btn-sm" id="themesNone" type="button">Nenhum</button></div>' +
      '<p class="form-text mb-2">Cada caixa é um tema no nível mais fino do índice Thompson (tópico › secção › subsecção). Marque a caixa do tópico para marcar todos os seus temas.</p>' +
      '<div id="themeList" class="scope-options-list">';
    tree.forEach(function (topic, topicIndex) {
      html += '<div class="theme-topic mb-2" data-topic="' + topicIndex + '"><label class="fw-semibold">' +
        '<input class="form-check-input me-1 theme-topic-box" type="checkbox" checked> ' + escapeHtml(topic.name) +
        ' <span class="text-secondary fw-normal small">(' + topic.count + ')</span></label><div class="ms-4">';
      topic.list.forEach(function (theme) {
        html += '<label class="d-block small theme-choice" data-search="' + escapeHtml((topic.name + ' ' + theme.label).toLocaleLowerCase('pt-PT')) + '">' +
          '<input class="form-check-input me-1 theme-box" type="checkbox" checked data-theme="' + escapeHtml(theme.full) + '"> ' +
          escapeHtml(theme.label) + ' <span class="text-secondary">· ' + theme.count + (theme.count === 1 ? ' versículo' : ' versículos') +
          ' · nível ' + theme.depth + '</span></label>';
      });
      html += '</div></div>';
    });
    els.themes.innerHTML = html + '</div></div></details>';
    els.themes.dataset.total = String(total);
  }

  function syncTopicBoxes() {
    els.themes.querySelectorAll('.theme-topic').forEach(function (group) {
      var boxes = group.querySelectorAll('.theme-box');
      var on = group.querySelectorAll('.theme-box:checked').length;
      var topicBox = group.querySelector('.theme-topic-box');
      topicBox.checked = on === boxes.length;
      topicBox.indeterminate = on > 0 && on < boxes.length;
    });
  }

  function applyThemes() {
    if (!chainContext) return;
    var all = chainContext.result.verses;
    var shown = all.filter(function (item) { return !themeOff[item.topic]; });
    renderList(shown);
    currentChainVerses = shown.slice();
    var off = Object.keys(themeOff).length;
    var summary = chainContext.baseSummary.replace('%COUNT%', String(shown.length));
    if (off) summary += ' · ' + shown.length + ' de ' + all.length + ' versículos (temas escolhidos)';
    els.summary.textContent = summary;
    var themeSummary = document.getElementById('themeSummary');
    if (themeSummary) {
      var total = Number(els.themes.dataset.total || 0);
      themeSummary.textContent = off ? 'Temas da cadeia: ' + (total - off) + ' de ' + total + ' escolhidos' : 'Escolher temas da cadeia';
    }
    var shownResult = { topics: chainContext.result.topics, verses: shown, truncated: chainContext.result.truncated };
    currentDownload = {
      text: buildDownload(chainContext.start, shownResult, summary, chainContext.verseLimit),
      filename: chainContext.start.reference.toLocaleLowerCase('pt-PT')
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
        .replace(/[. ]+$/g, '') + ' - cadeia thompson.txt',
      verseLimit: chainContext.verseLimit
    };
  }

  function setAllThemes(on) {
    els.themes.querySelectorAll('.theme-choice').forEach(function (choice) {
      if (choice.hidden) return;
      var box = choice.querySelector('.theme-box');
      box.checked = on;
      if (on) delete themeOff[box.dataset.theme]; else themeOff[box.dataset.theme] = true;
    });
    syncTopicBoxes();
    applyThemes();
  }

  els.themes.addEventListener('change', function (event) {
    var box = event.target;
    if (box.classList.contains('theme-topic-box')) {
      box.closest('.theme-topic').querySelectorAll('.theme-box').forEach(function (child) {
        child.checked = box.checked;
        if (box.checked) delete themeOff[child.dataset.theme]; else themeOff[child.dataset.theme] = true;
      });
    } else if (box.classList.contains('theme-box')) {
      if (box.checked) delete themeOff[box.dataset.theme]; else themeOff[box.dataset.theme] = true;
    } else {
      return;
    }
    syncTopicBoxes();
    applyThemes();
  });
  els.themes.addEventListener('click', function (event) {
    if (event.target.id === 'themesAll') setAllThemes(true);
    if (event.target.id === 'themesNone') setAllThemes(false);
  });
  els.themes.addEventListener('input', function (event) {
    if (event.target.id !== 'themeSearch') return;
    var text = event.target.value.trim().toLocaleLowerCase('pt-PT');
    els.themes.querySelectorAll('.theme-choice').forEach(function (choice) {
      choice.hidden = !!text && choice.dataset.search.indexOf(text) < 0;
    });
    els.themes.querySelectorAll('.theme-topic').forEach(function (group) {
      group.hidden = !group.querySelector('.theme-choice:not([hidden])');
    });
  });

  function result_all_empty() { return !chainContext || !chainContext.result.verses.length; }

  function renderList(verses) {
    els.list.innerHTML = '';
    wordMarks.reset();
    verses.forEach(function (item) {
      var li = document.createElement('li');
      var headerRow = document.createElement('div');
      headerRow.className = 'd-flex flex-wrap align-items-baseline justify-content-between gap-2';
      var titleGroup = document.createElement('div');
      var title = document.createElement('strong');
      title.className = 'reference-name';
      title.textContent = reference(item.bookIdx, item.chapter, item.verse);
      var meta = document.createElement('span');
      meta.className = 'reference-level';
      meta.textContent = 'nível ' + item.depth + ' · tópico: ' + item.topic +
        ' · ' + item.topicCount + (item.topicCount === 1
          ? ' tópico Thompson associado' : ' tópicos Thompson associados') +
        ' · a partir de ' + item.from;
      titleGroup.appendChild(title);
      titleGroup.appendChild(meta);

      var actions = document.createElement('div');
      actions.className = 'reference-actions d-flex gap-1';
      var commentaryBooks = window.COMMENTARY_BOOK_IDS;
      if (item.bookIdx < commentaryBooks.length) {
        var commentaryLink = document.createElement('a');
        commentaryLink.className = 'btn btn-outline-secondary btn-xs';
        commentaryLink.href = 'commentary.html?book=' + commentaryBooks[item.bookIdx] + '&chapter=' + item.chapter + '&verse=' + item.verse;
        commentaryLink.textContent = 'Comentário do versículo';
        actions.appendChild(commentaryLink);
      }
      if (window.BibleMemoList) {
        var key = window.BibleMemoList.makeKey(item.bookIdx, item.chapter, item.verse, item.verse);
        var saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-xs memo-toggle-btn';
        saveBtn.dataset.memoKey = key;
        setMemoButtonState(saveBtn, window.BibleMemoList.has(key));
        saveBtn.addEventListener('click', function () {
          var outcome = window.BibleMemoList.toggle(memoItemFromChain(item));
          refreshMemoButtons();
          showStatus(outcome.saved
            ? reference(item.bookIdx, item.chapter, item.verse) + ' guardado na lista de memorização.'
            : reference(item.bookIdx, item.chapter, item.verse) + ' removido da lista de memorização.', 'info');
        });
        var practiceLink = document.createElement('a');
        practiceLink.className = 'btn btn-outline-secondary btn-xs';
        practiceLink.href = window.BibleMemoList.practiceUrl(item.bookIdx, item.chapter, item.verse);
        practiceLink.innerHTML = '<i class="bi bi-pencil-square" aria-hidden="true"></i> Praticar';
        actions.appendChild(saveBtn);
        actions.appendChild(practiceLink);
      }
      headerRow.appendChild(titleGroup);
      headerRow.appendChild(actions);

      var sourceText = document.createElement('p');
      sourceText.className = 'reference-text reference-source mb-0';
      sourceText.appendChild(document.createTextNode('Texto de origem (' + item.from + '): '));
      if (item.fromText) wordMarks.verse(sourceText, item.fromNode.bookIdx, item.fromNode.chapter, item.fromNode.verse);
      else sourceText.appendChild(document.createTextNode('Texto indisponível nesta tradução.'));
      var text = document.createElement('p');
      text.className = 'reference-text mb-0';
      if (verseText(item.bookIdx, item.chapter, item.verse)) wordMarks.verse(text, item.bookIdx, item.chapter, item.verse);
      else text.textContent = 'Texto indisponível nesta tradução.';
      li.appendChild(headerRow);
      li.appendChild(sourceText);
      li.appendChild(text);
      els.list.appendChild(li);
    });
    if (!verses.length) {
      var empty = document.createElement('li');
      empty.textContent = result_all_empty() ? 'Não foram encontradas outras passagens nos tópicos deste versículo.' : 'Nenhum tema selecionado: marque pelo menos um tema acima.';
      els.list.appendChild(empty);
    }
  }

  function render(start, result, depthLimit, verseLimit, options) {
    var startRef = start.reference;
    currentChainVerses = result.verses.slice();
    els.topics.innerHTML = result.topics.length
      ? '<strong>Tópicos ligados ao versículo inicial:</strong> ' +
        result.topics.map(escapeHtml).join('; ')
      : '<span class="text-secondary">Não há tópicos Thompson indexados para o versículo inicial.</span>';
    chainContext = { start: start, result: result, depthLimit: depthLimit, verseLimit: verseLimit, options: options, baseSummary: '' };
    themeOff = Object.create(null);
    buildThemePanel(result.verses);
    chainContext.baseSummary = startRef + ' · ' + '%COUNT%' +
      ' versículos únicos na cadeia · profundidade máxima: ' + depthLimit +
      ' · ' + (options.testament === 'old' ? 'Antigo Testamento'
        : options.testament === 'new' ? 'Novo Testamento'
          : 'Antigo e Novo Testamento') +
      ' · ' + allowedBookCount(options) + ' livros incluídos' +
      ' · ' + (options.priority === 'level' ? 'nível da cadeia'
        : options.priority === 'topic' ? 'tópico Thompson'
          : options.priority === 'topics' ? 'número de tópicos associados'
            : 'ordem bíblica') +
      (result.truncated ? ' · resultados limitados a ' + verseLimit : '');
    applyThemes();
    els.results.classList.remove('d-none');
    showStatus(result.truncated
      ? 'A pesquisa atingiu o limite de versículos. Reduza a profundidade ou aumente o limite para continuar.'
      : 'Exploração da cadeia concluída.', result.truncated ? 'warning' : 'success');
  }

  function onSubmit(event) {
    event.preventDefault();
    if (!els.form.reportValidity()) return;
    var bookFilter = selectedBooks();
    if (!Object.keys(bookFilter).length) {
      showStatus('Selecione pelo menos um livro para as referências.', 'warning');
      return;
    }
    els.button.disabled = true;
    els.button.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> A carregar Thompson…';
    showStatus('A carregar o índice Thompson…', 'info');

    window.DataLoader.load('tcr').then(function (loaded) {
      if (!loaded || !window.BibleRefs) {
        showStatus('Não foi possível carregar os dados Thompson. Verifique a ligação ao servidor e tente novamente.', 'danger');
        return;
      }
      var start = {
        bookIdx: Number(els.book.value),
        chapter: Number(els.chapter.value) + 1,
        endChapter: els.wholeChapter.checked
          ? Number(els.chapter.value) + 1
          : Number(els.endChapter.value) + 1,
        wholeChapter: els.wholeChapter.checked
      };
      start.verse = start.wholeChapter ? 1 : Number(els.verse.value) + 1;
      start.endVerse = start.wholeChapter
        ? books[start.bookIdx].chapters[start.chapter - 1].length
        : Number(els.endVerse.value) + 1;
      if (start.endChapter < start.chapter ||
          (start.endChapter === start.chapter && start.endVerse < start.verse)) {
        showStatus('O fim do intervalo deve ser igual ou posterior ao início.', 'warning');
        return;
      }
      start.nodes = [];
      for (var chapter = start.chapter; chapter <= start.endChapter; chapter++) {
        var firstVerse = chapter === start.chapter ? start.verse : 1;
        var lastVerse = chapter === start.endChapter
          ? start.endVerse : books[start.bookIdx].chapters[chapter - 1].length;
        for (var verse = firstVerse; verse <= lastVerse; verse++) {
          start.nodes.push({ bookIdx: start.bookIdx, chapter: chapter, verse: verse });
        }
      }
      start.reference = formatSelection(start);
      var depthLimit = Number(els.depth.value);
      var verseLimit = Number(els.limit.value);
      var options = {
        testament: els.testament.value,
        books: bookFilter,
        priority: els.priority.value
      };
      render(start, explore(start, depthLimit, verseLimit, options), depthLimit, verseLimit, options);
    }).catch(function (error) {
      showStatus(error.message || 'Não foi possível carregar os dados Thompson.', 'danger');
    }).then(function () {
      els.button.disabled = false;
      els.button.innerHTML = '<i class="bi bi-diagram-3" aria-hidden="true"></i> Explorar cadeia';
    });
  }

  els.book.addEventListener('change', populateChapters);
  els.chapter.addEventListener('change', function () {
    populateVerses();
    populateEndChapters();
  });
  els.verse.addEventListener('change', populateEndVerses);
  els.endChapter.addEventListener('change', populateEndVerses);
  els.wholeChapter.addEventListener('change', updateRangeControls);
  els.form.addEventListener('submit', onSubmit);
  els.download.addEventListener('click', downloadResults);
  if (els.saveAllMemo) els.saveAllMemo.addEventListener('click', saveAllChainToMemo);
  window.addEventListener('memolistchange', refreshMemoButtons);
  window.addEventListener('storage', function (e) {
    if (e.key === 'bibleMemoList.v1') refreshMemoButtons();
  });
  els.bookOptions.addEventListener('change', updateBookSelectionSummary);
  els.bookSearch.addEventListener('input', filterBookOptions);
  document.getElementById('selectVisibleBooks').addEventListener('click', function () {
    els.bookOptions.querySelectorAll('.scope-choice').forEach(function (choice) {
      if (!choice.hidden) choice.querySelector('.chain-book-choice').checked = true;
    });
    updateBookSelectionSummary();
  });
  document.getElementById('selectAllBooks').addEventListener('click', function () {
    els.bookOptions.querySelectorAll('.chain-book-choice').forEach(function (checkbox) {
      checkbox.checked = true;
    });
    updateBookSelectionSummary();
  });
  document.getElementById('clearBooks').addEventListener('click', function () {
    els.bookOptions.querySelectorAll('.chain-book-choice').forEach(function (checkbox) {
      checkbox.checked = false;
    });
    updateBookSelectionSummary();
  });
  populateBooks();
  populateBookOptions();
  updateRangeControls();
  updateMemoCountBadges();
})();
