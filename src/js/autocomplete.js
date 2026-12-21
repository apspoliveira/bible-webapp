// Shared word-level autocomplete engine for contenteditable elements, plus
// Bible-reference parsing (ported from Code/activate_chapter_snippets.py).
window.BibleAutocomplete = (function () {
  'use strict';

  // ---------- text helpers ----------

  function stripAccents(text) {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function normalizeLoose(text) {
    return stripAccents(String(text).toLowerCase()).trim().replace(/\s+/g, ' ');
  }

  function normalizeWordForCompare(word) {
    return stripAccents(String(word).toLowerCase()).replace(/[.,;:!?"'()«»—–\[\]]/g, '');
  }

  function splitWords(text) {
    return (text || '').split(/\s+/).filter(Boolean);
  }

  // ---------- reference parsing (subset of activate_chapter_snippets.py) ----------

  // ((?:\d\s*)?[book letters incl. spaces])\s+(chapter):(verse)\b — last match on the line wins.
  var FULL_REFERENCE_RE = /((?:\d\s*)?[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s]+?)\s+(\d+):(\d+)\b/g;
  var CHAPTER_VERSE_ONLY_RE = /^(\d+):(\d+)\b/;
  var VERSE_ONLY_RE = /^(\d+)(?:\s+\S.*)?$/;

  // Returns {book, chapter, verse, matchEnd} for the LAST reference found on the line, or null.
  // matchEnd is a raw character offset within `line` (operates on the untouched
  // line so autocomplete anchoring lines up with real caret positions).
  function parseReference(line) {
    var match = null;
    var m;
    FULL_REFERENCE_RE.lastIndex = 0;
    while ((m = FULL_REFERENCE_RE.exec(line))) {
      match = m;
    }
    if (!match) return null;
    return {
      book: match[1].replace(/\s+/g, ' ').trim(),
      chapter: match[2],
      verse: match[3],
      matchEnd: match.index + match[0].length
    };
  }

  function parseChapterVerseOnly(line) {
    var m = CHAPTER_VERSE_ONLY_RE.exec(line);
    if (!m) return null;
    return { chapter: m[1], verse: m[2], matchEnd: m[0].length };
  }

  function parseVerseOnly(line) {
    var m = VERSE_ONLY_RE.exec(line);
    if (!m) return null;
    return { verse: m[1], matchEnd: m[1].length };
  }

  // ---------- Bible dataset lookup ----------

  function resolveBookIndex(bookText, dataset) {
    var target = normalizeLoose(bookText);
    if (!target) return -1;
    for (var i = 0; i < dataset.length; i++) {
      if (normalizeLoose(dataset[i].name) === target) return i;
    }
    for (var j = 0; j < dataset.length; j++) {
      var n = normalizeLoose(dataset[j].name);
      if (target.indexOf(n) !== -1 || n.indexOf(target) !== -1) return j;
    }
    return -1;
  }

  function getVerseWords(dataset, bookText, chapter, verse) {
    var bookIdx = resolveBookIndex(bookText, dataset);
    if (bookIdx < 0) return null;
    var book = dataset[bookIdx];
    var chapterArr = book.chapters[Number(chapter) - 1];
    if (!chapterArr) return null;
    var verseText = chapterArr[Number(verse) - 1];
    if (verseText === undefined || verseText === '') return null;
    return { bookIdx: bookIdx, bookName: book.name, words: splitWords(verseText), text: verseText };
  }

  // Find the reference context that applies at `lineIndex` (0-based) within `lines`,
  // searching backward through previous lines when the current line has no full
  // reference of its own (mirrors infer_reference_from_context in the Python tool).
  function findReferenceContext(lines, lineIndex) {
    var currentLine = lines[lineIndex] || '';

    var direct = parseReference(currentLine);
    if (direct) return { book: direct.book, chapter: direct.chapter, verse: direct.verse, matchEnd: direct.matchEnd, sameLine: true };

    var chapterVerse = parseChapterVerseOnly(currentLine);
    if (chapterVerse) {
      for (var i = lineIndex - 1; i >= 0; i--) {
        var parsedPrev = parseReference(lines[i]);
        if (parsedPrev) {
          return { book: parsedPrev.book, chapter: chapterVerse.chapter, verse: chapterVerse.verse, matchEnd: chapterVerse.matchEnd, sameLine: true };
        }
      }
      return null;
    }

    var verseOnly = parseVerseOnly(currentLine);
    if (verseOnly) {
      for (var k = lineIndex - 1; k >= 0; k--) {
        var parsedPrev2 = parseReference(lines[k]);
        if (parsedPrev2) {
          return { book: parsedPrev2.book, chapter: parsedPrev2.chapter, verse: verseOnly.verse, matchEnd: verseOnly.matchEnd, sameLine: true };
        }
      }
      return null;
    }

    return null;
  }

  // Caret offset at the end of the first line after `lineIndex` that starts
  // with a Bible reference whose verse is not written in full yet; -1 if none.
  // Used to move on by itself once a verse is finished (free practice).
  function nextOpenLineOffset(fullText, lineIndex, dataset, lenient) {
    var lines = fullText.split('\n');
    var offset = 0;
    for (var i = 0; i < lines.length; i++) {
      var end = offset + lines[i].length;
      if (i > lineIndex) {
        var ref = parseReference(lines[i]);
        var verse = ref && getVerseWords(dataset, ref.book, ref.chapter, ref.verse);
        if (verse) {
          var result = computeSuggestion(fullText, end, { words: verse.words, anchorOffset: offset + ref.matchEnd }, lenient, 1);
          if (!result || !result.complete) return end;
        }
      }
      offset = end + 1;
    }
    return -1;
  }

  // A soft chime for a finished verse (2 notes) or a finished practice (3 notes). The "Som ao concluir"
  // switch of the free practice page (localStorage freePracticeSound = off) turns it off everywhere.
  // ---------- click a reference -> memorization list ----------

  var memoBase = (function () {
    var cs = document.currentScript;
    return cs && cs.src ? cs.src.replace(/autocomplete\.js.*$/, '') : '';
  })();

  function loadMemoList(cb) {
    if (window.BibleMemoList) { cb(window.BibleMemoList); return; }
    if (!memoBase) return;
    var el = document.createElement('script');
    el.src = memoBase + 'memoList.js';
    el.onload = function () { if (window.BibleMemoList) cb(window.BibleMemoList); };
    document.head.appendChild(el);
  }

  // Load the list up front so the first click on a reference finds it ready.
  loadMemoList(function () {});

  function memoToast(text) {
    var old = document.querySelector('.ac-memo-toast');
    if (old) old.remove();
    var t = document.createElement('div');
    t.className = 'ac-memo-toast';
    t.setAttribute('role', 'status');
    t.textContent = text;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;' +
      'background:#1f2937;color:#fff;padding:8px 14px;border-radius:8px;font:14px system-ui,sans-serif;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.3)';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  // A verse finished in free practice counts as a review of that verse when it is in the memorization list
  // (its state goes from «novo» to «a aprender»).
  function verseDone(bookIdx, chapter, verse) {
    loadMemoList(function (memo) { memo.recordReviewForVerse(Number(bookIdx), Number(chapter), Number(verse)); });
  }

  // Click on the reference of a line ("João 3:16") adds that verse to the
  // memorization list. Returns true when the click was on a reference.
  function memorizeClickedReference(root, dataset) {
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed || !root.contains(sel.getRangeAt(0).endContainer)) return false;
    removeGhost(root); // the grey suggestion is part of textContent and would glue onto the reference
    var text = stripCaretAnchors(root.textContent);
    var offset = getCaretOffset(root);
    var lines = text.split('\n'), start = 0, idx = 0;
    for (var i = 0; i < lines.length; i++) {
      if (offset <= start + lines[i].length) { idx = i; break; }
      start += lines[i].length + 1;
      idx = i;
    }
    var ref = parseReference(lines[idx]);
    if (!ref || offset - start > ref.matchEnd) return false;
    var verse = getVerseWords(dataset || window.BIBLE_PT || [], ref.book, ref.chapter, ref.verse);
    if (!verse) return false;
    var label = verse.bookName + ' ' + Number(ref.chapter) + ':' + Number(ref.verse);
    loadMemoList(function (memo) {
      var r = memo.toggle({
        bookIdx: verse.bookIdx, chapter: Number(ref.chapter), verseStart: Number(ref.verse),
        reference: label, source: 'pratica-livre'
      });
      memoToast(r.saved ? '✓ ' + label + ' adicionado à lista de memorização' : label + ' removido da lista de memorização');
    });
    return true;
  }

  function chime(all) {
    try {
      if (localStorage.getItem('freePracticeSound') === 'off') return;
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      (all ? [523.25, 659.25, 783.99] : [659.25, 783.99]).forEach(function (hz, i) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var t = ctx.currentTime + i * 0.14;
        osc.frequency.value = hz;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.55);
      });
      setTimeout(function () { ctx.close(); }, 1500);
    } catch (e) { /* no audio: the notice is enough */ }
  }

  // ---------- contenteditable caret/ghost helpers ----------

  function getCaretOffset(root) {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return 0;
    var range = sel.getRangeAt(0);
    if (!root.contains(range.startContainer)) return 0;
    var preRange = range.cloneRange();
    preRange.selectNodeContents(root);
    preRange.setEnd(range.endContainer, range.endOffset);
    return stripCaretAnchors(preRange.toString()).length;
  }

  // `offset` is in caret-anchor-stripped text units (what every caller computes
  // from stripCaretAnchors(textContent)), so zero-width anchors are skipped here
  // too — otherwise any anchor still in the DOM shifts the returned position.
  function getRangeAtOffset(root, offset) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    var remaining = Math.max(0, offset);
    var last = null;
    while ((node = walker.nextNode())) {
      last = node;
      var value = node.nodeValue;
      var len = stripCaretAnchors(value).length;
      if (remaining <= len) {
        var domIdx = 0;
        var seen = 0;
        while (domIdx < value.length && seen < remaining) {
          if (value.charAt(domIdx) !== CARET_ANCHOR_CHAR) seen++;
          domIdx++;
        }
        var range = document.createRange();
        range.setStart(node, domIdx);
        range.collapse(true);
        return range;
      }
      remaining -= len;
    }
    var endRange = document.createRange();
    if (last) {
      endRange.setStart(last, last.nodeValue.length);
    } else {
      endRange.selectNodeContents(root);
    }
    endRange.collapse(true);
    return endRange;
  }

  var CARET_ANCHOR_CHAR = '​'; // zero-width space

  function stripCaretAnchors(text) {
    return text.split(CARET_ANCHOR_CHAR).join('');
  }

  // A leftover anchor from an earlier setCaretOffset() call sits in the DOM but
  // is invisible to every offset computed from stripCaretAnchors(text) — left
  // in place, it desyncs later getRangeAtOffset() walks (which see it) from
  // the string offsets callers pass in (which don't), corrupting
  // rebuildHighlightedWindow's window boundaries after enough edits pile up
  // in a long-lived document. Only one anchor is ever needed at a time.
  //
  // Typing right after an anchor puts the new characters *inside* the anchor's
  // text node (e.g. "​abc"), so an exact-match check misses it and the
  // zero-width space lingers forever. In long documents that leftover shifted
  // rebuildHighlightedWindow's DOM range against its string offsets, which
  // duplicated the newline at the window's end — blank lines that kept
  // reappearing ~100 lines further down after being deleted. Strip the char
  // from every text node, dropping nodes that end up empty.
  function removeStaleCaretAnchors(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node, dirty = [];
    while ((node = walker.nextNode())) {
      if (node.nodeValue.indexOf(CARET_ANCHOR_CHAR) !== -1) dirty.push(node);
    }
    for (var i = 0; i < dirty.length; i++) {
      var cleaned = stripCaretAnchors(dirty[i].nodeValue);
      if (cleaned) dirty[i].nodeValue = cleaned;
      else dirty[i].remove();
    }
  }

  function setCaretOffset(root, offset) {
    removeStaleCaretAnchors(root);
    var range = getRangeAtOffset(root, offset);

    // If the caret would land exactly at the end of a text node whose last
    // character is a newline, Chromium mis-anchors it: the *next* character
    // typed lands before that newline instead of after it (verified — this is a
    // real Chromium quirk, not a caret-affinity nuance, and an empty text node
    // placed there does NOT fix it, only a non-empty one does). Give it a
    // zero-width-space text node to sit inside instead, which types correctly;
    // callers must strip CARET_ANCHOR_CHAR via stripCaretAnchors() before using
    // the editor's text for anything real (offsets computed before this call are
    // unaffected, since the anchor only ever sits *after* the caret).
    var container = range.startContainer;
    if (container.nodeType === 3 && range.startOffset === container.nodeValue.length &&
        container.nodeValue.charAt(container.nodeValue.length - 1) === '\n') {
      var anchor = document.createTextNode(CARET_ANCHOR_CHAR);
      container.parentNode.insertBefore(anchor, container.nextSibling);
      range = document.createRange();
      range.setStart(anchor, 0);
      range.collapse(true);
    }

    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  // Offset right after the last non-blank line's content, i.e. skipping any
  // trailing newline(s) — where typing should resume on a freshly opened file
  // so continuation lands on the same line as the last reference, matching
  // the "Livro cap:vers texto..." single-line convention used across the .md files.
  function endOfContentOffset(text) {
    var end = text.length;
    while (end > 0 && text.charAt(end - 1) === '\n') end--;
    return end;
  }

  // Rebuilds `root`'s content as keyword-highlighted HTML (if BibleHighlight is
  // loaded) and restores the caret to `caretOffset`. Call with the ghost already
  // removed and `text` equal to root.textContent at that point.
  function rebuildHighlightedContent(root, text, caretOffset) {
    if (!window.BibleHighlight) return;
    text = stripCaretAnchors(text);
    removeStaleCaretAnchors(root);
    root.innerHTML = window.BibleHighlight.buildHighlightedHtml(text);
    setCaretOffset(root, caretOffset);
  }

  // Same idea, but for large documents: only the `radiusLines` lines before and
  // after the caret's line get re-tokenized/re-highlighted and have their DOM
  // replaced. Everything outside that window is left completely untouched, so
  // the per-keystroke cost stays bounded by the window size instead of growing
  // with the whole file. Call with the ghost already removed and `text` equal
  // to root.textContent at that point.
  function rebuildHighlightedWindow(root, text, caretOffset, radiusLines) {
    if (!window.BibleHighlight) return;
    if (!radiusLines || radiusLines < 1) radiusLines = 100;
    text = stripCaretAnchors(text);
    removeStaleCaretAnchors(root);

    var lines = text.split('\n');
    var lineOffsets = [];
    var acc = 0;
    for (var i = 0; i < lines.length; i++) {
      lineOffsets.push(acc);
      acc += lines[i].length + 1;
    }

    var caretLine = 0;
    for (var j = 0; j < lineOffsets.length; j++) {
      if (lineOffsets[j] <= caretOffset) caretLine = j; else break;
    }

    var startLine = Math.max(0, caretLine - radiusLines);
    var endLine = Math.min(lines.length - 1, caretLine + radiusLines);
    var startOffset = lineOffsets[startLine];
    var endOffset = endLine === lines.length - 1 ? text.length : lineOffsets[endLine] + lines[endLine].length;

    if (startOffset === 0 && endOffset === text.length) {
      // Window covers the whole document anyway (small file) — simple path is equivalent and cheaper.
      root.innerHTML = window.BibleHighlight.buildHighlightedHtml(text);
      setCaretOffset(root, caretOffset);
      return;
    }

    var windowHtml = window.BibleHighlight.buildHighlightedHtml(text.slice(startOffset, endOffset));

    var startPoint = getRangeAtOffset(root, startOffset);
    var endPoint = getRangeAtOffset(root, endOffset);
    var range = document.createRange();
    range.setStart(startPoint.startContainer, startPoint.startOffset);
    range.setEnd(endPoint.startContainer, endPoint.startOffset);
    range.deleteContents();

    var tpl = document.createElement('template');
    tpl.innerHTML = windowHtml;
    range.insertNode(tpl.content);

    setCaretOffset(root, caretOffset);
  }

  function removeGhost(root) {
    var ghosts = root.querySelectorAll('.ac-ghost');
    for (var i = 0; i < ghosts.length; i++) ghosts[i].remove();
  }

  function insertGhost(root, offset, suggestion) {
    var range = getRangeAtOffset(root, offset);
    var span = document.createElement('span');
    span.className = 'ac-ghost';
    span.setAttribute('contenteditable', 'false');
    span.textContent = suggestion;
    range.insertNode(span);

    var sel = window.getSelection();
    var caretRange = document.createRange();
    caretRange.setStartBefore(span);
    caretRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caretRange);
    return span;
  }

  function acceptGhost(root) {
    var ghost = root.querySelector('.ac-ghost');
    if (!ghost) return false;
    var text = ghost.textContent;
    root.focus();
    var sel = window.getSelection();
    var caretRange = document.createRange();
    caretRange.setStartBefore(ghost);
    caretRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(caretRange);
    ghost.remove();
    var ok = document.execCommand('insertText', false, text + ' ');
    if (!ok) {
      // Fallback for browsers without execCommand support.
      if (sel.rangeCount) {
        var range = sel.getRangeAt(0);
        var node = document.createTextNode(text + ' ');
        range.insertNode(node);
        range.setStartAfter(node);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    return true;
  }

  function insertNodeAtSelection(text) {
    var sel = window.getSelection();
    if (!sel.rangeCount) return;
    var range = sel.getRangeAt(0);
    range.deleteContents();
    var node = document.createTextNode(text);
    range.insertNode(node);

    var newRange = document.createRange();
    if (text.charAt(text.length - 1) === '\n') {
      // Chromium misplaces a caret sitting right after a trailing "\n" (the next
      // character typed lands *before* it) — anchor in a zero-width-space node
      // instead. Callers must run stripCaretAnchors() before using this text for
      // anything real. Clear any earlier anchor first (see removeStaleCaretAnchors).
      var editableRoot = node.parentElement && node.parentElement.closest('[contenteditable="true"]');
      if (editableRoot) removeStaleCaretAnchors(editableRoot);
      var anchor = document.createTextNode(CARET_ANCHOR_CHAR);
      node.parentNode.insertBefore(anchor, node.nextSibling);
      newRange.setStart(anchor, 0);
    } else {
      newRange.setStartAfter(node);
    }
    newRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(newRange);
  }

  function insertPlainText(text) {
    // Keep line breaks as text nodes so textContent and the saved plain text
    // retain them after the editor rebuilds its highlighted content.
    if (text === '\n') {
      insertNodeAtSelection(text);
      return;
    }
    if (text.indexOf('\n') !== -1) {
      insertNodeAtSelection(text);
      return;
    }
    var okText = document.execCommand('insertText', false, text);
    if (!okText) {
      insertNodeAtSelection(text);
    }
  }

  // Given full plain text, caret offset and a {words, anchorOffset} context,
  // compute {committedCount, partial, suggestion}. `wordCount` controls how many
  // whole words a single Tab-accept completes at once (default 1): the current
  // partial word is always completed first, then (wordCount - 1) further whole
  // words are appended to the suggestion.
  function computeSuggestion(fullText, caretOffset, context, lenient, wordCount) {
    if (lenient === undefined) lenient = true;
    if (!wordCount || wordCount < 1) wordCount = 1;
    if (!context || !context.words || !context.words.length) return null;

    var segment = fullText.slice(context.anchorOffset, caretOffset);
    var trailingSpace = /\s$/.test(segment);
    var trimmedLeading = segment.replace(/^\s+/, '');
    var tokens = trimmedLeading.length ? splitWords(trimmedLeading) : [];

    var partial = '';
    var committedCount = tokens.length;
    if (!trailingSpace && tokens.length > 0) {
      partial = tokens[tokens.length - 1];
      committedCount = tokens.length - 1;
    }

    var nextWord = context.words[committedCount];
    var suggestion = '';
    if (nextWord) {
      var firstPart = null;
      var leadIn = '';
      if (!partial) {
        firstPart = nextWord;
      } else {
        var normPartial = lenient ? normalizeWordForCompare(partial) : partial;
        var normNext = lenient ? normalizeWordForCompare(nextWord) : nextWord;
        if (normPartial.length > 0 && normNext.indexOf(normPartial) === 0 && normPartial.length < normNext.length) {
          // Normal case: partial is a valid prefix of the target word — complete the rest of it.
          firstPart = nextWord.slice(partial.length);
        } else if (normPartial === normNext && partial.length < nextWord.length) {
          // Same word under lenient comparison, but the raw target still has trailing
          // punctuation the normalization stripped away (e.g. "terra" typed vs target
          // "terra.") — finish that first instead of jumping to the next word.
          firstPart = nextWord.slice(partial.length);
        } else if (normPartial === normNext) {
          // The word (punctuation included) was typed out in full but no space yet —
          // nothing left to complete for *this* word, so preview the next one instead
          // (with its separating space) rather than showing nothing at all.
          leadIn = ' ';
          committedCount += 1;
          firstPart = context.words[committedCount] || null;
        } else {
          // Typo / mismatch — still show the correct word as a hint instead of hiding it,
          // so the gray suggestion never just disappears while the user keeps typing.
          firstPart = nextWord;
        }
      }
      if (firstPart !== null) {
        var parts = [firstPart];
        for (var extra = 1; extra < wordCount; extra++) {
          var extraWord = context.words[committedCount + extra];
          if (!extraWord) break;
          parts.push(extraWord);
        }
        suggestion = leadIn + parts.join(' ');
      }
    }

    return {
      committedCount: committedCount,
      partial: partial,
      nextWord: nextWord || '',
      suggestion: suggestion,
      total: context.words.length,
      complete: committedCount >= context.words.length
    };
  }

  return {
    normalizeLoose: normalizeLoose,
    normalizeWordForCompare: normalizeWordForCompare,
    splitWords: splitWords,
    parseReference: parseReference,
    parseChapterVerseOnly: parseChapterVerseOnly,
    parseVerseOnly: parseVerseOnly,
    resolveBookIndex: resolveBookIndex,
    getVerseWords: getVerseWords,
    findReferenceContext: findReferenceContext,
    nextOpenLineOffset: nextOpenLineOffset,
    chime: chime,
    memorizeClickedReference: memorizeClickedReference,
    verseDone: verseDone,
    getCaretOffset: getCaretOffset,
    getRangeAtOffset: getRangeAtOffset,
    setCaretOffset: setCaretOffset,
    endOfContentOffset: endOfContentOffset,
    stripCaretAnchors: stripCaretAnchors,
    rebuildHighlightedContent: rebuildHighlightedContent,
    rebuildHighlightedWindow: rebuildHighlightedWindow,
    removeGhost: removeGhost,
    insertGhost: insertGhost,
    acceptGhost: acceptGhost,
    insertPlainText: insertPlainText,
    computeSuggestion: computeSuggestion
  };
})();
