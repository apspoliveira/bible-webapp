// Shared memorization & review list stored in localStorage.
// Used by tcr-chain.html, crossrefs.html, and index.html so verses explored
// in Thompson Chain or TSK Cross References can be saved directly for practice
// and spaced review.
window.BibleMemoList = (function () {
  'use strict';

  var STORAGE_KEY = 'bibleMemoList.v1';

  function makeKey(bookIdx, chapter, verseStart, verseEnd) {
    var end = verseEnd && verseEnd >= verseStart ? verseEnd : verseStart;
    return Number(bookIdx) + '.' + Number(chapter) + '.' + Number(verseStart) + '.' + Number(end);
  }

  function readRaw() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeRaw(list) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent('memolistchange'));
      return true;
    } catch (e) {
      return false;
    }
  }

  function normalizeItem(input) {
    var bookIdx = Number(input.bookIdx);
    var chapter = Number(input.chapter);
    var verseStart = Number(input.verseStart != null ? input.verseStart : input.verse);
    var verseEnd = Number(input.verseEnd != null ? input.verseEnd : verseStart);
    if (isNaN(bookIdx) || isNaN(chapter) || isNaN(verseStart)) return null;
    if (isNaN(verseEnd) || verseEnd < verseStart) verseEnd = verseStart;

    var key = makeKey(bookIdx, chapter, verseStart, verseEnd);
    return {
      key: key,
      bookIdx: bookIdx,
      chapter: chapter,
      verseStart: verseStart,
      verseEnd: verseEnd,
      reference: String(input.reference || '').trim(),
      source: input.source || 'manual',
      context: input.context ? String(input.context).trim() : '',
      note: typeof input.note === 'string' ? input.note : '',
      addedAt: Number(input.addedAt) || Date.now(),
      lastReviewedAt: input.lastReviewedAt ? Number(input.lastReviewedAt) : null,
      reviewCount: Number(input.reviewCount) || 0,
      mastered: !!input.mastered
    };
  }

  function getAll() {
    return readRaw();
  }

  function count() {
    return readRaw().length;
  }

  function get(key) {
    var list = readRaw();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) return list[i];
    }
    return null;
  }

  function has(key) {
    return !!get(key);
  }

  function add(input) {
    var item = normalizeItem(input);
    if (!item) return { added: false, item: null };
    var list = readRaw();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === item.key) {
        return { added: false, item: list[i] };
      }
    }
    list.unshift(item);
    writeRaw(list);
    return { added: true, item: item };
  }

  function addMany(inputs) {
    var list = readRaw();
    var existing = Object.create(null);
    list.forEach(function (entry) { existing[entry.key] = true; });
    var addedCount = 0;
    for (var i = inputs.length - 1; i >= 0; i--) {
      var item = normalizeItem(inputs[i]);
      if (!item || existing[item.key]) continue;
      existing[item.key] = true;
      list.unshift(item);
      addedCount++;
    }
    if (addedCount > 0) writeRaw(list);
    return { addedCount: addedCount, total: list.length };
  }

  function remove(key) {
    var list = readRaw();
    var next = list.filter(function (item) { return item.key !== key; });
    if (next.length === list.length) return false;
    writeRaw(next);
    return true;
  }

  function toggle(input) {
    var item = normalizeItem(input);
    if (!item) return { saved: false, item: null };
    if (has(item.key)) {
      remove(item.key);
      return { saved: false, item: null };
    }
    add(item);
    return { saved: true, item: item };
  }

  function updateNote(key, note) {
    var list = readRaw();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) {
        list[i].note = String(note || '');
        writeRaw(list);
        return list[i];
      }
    }
    return null;
  }

  function toggleMastered(key) {
    var list = readRaw();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) {
        list[i].mastered = !list[i].mastered;
        writeRaw(list);
        return list[i];
      }
    }
    return null;
  }

  function recordReviewByKey(key) {
    var list = readRaw();
    for (var i = 0; i < list.length; i++) {
      if (list[i].key === key) {
        list[i].reviewCount = (Number(list[i].reviewCount) || 0) + 1;
        list[i].lastReviewedAt = Date.now();
        writeRaw(list);
        return list[i];
      }
    }
    return null;
  }

  function recordReviewForVerse(bookIdx, chapter, verse) {
    var b = Number(bookIdx);
    var c = Number(chapter);
    var v = Number(verse);
    var list = readRaw();
    var updated = 0;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (item.bookIdx === b && item.chapter === c && v >= item.verseStart && v <= item.verseEnd) {
        item.reviewCount = (Number(item.reviewCount) || 0) + 1;
        item.lastReviewedAt = Date.now();
        updated++;
      }
    }
    if (updated > 0) writeRaw(list);
    return updated;
  }

  function practiceUrl(bookIdx, chapter, verseStart) {
    return 'index.html?book=' + encodeURIComponent(bookIdx) +
      '&chapter=' + encodeURIComponent(chapter) +
      '&verse=' + encodeURIComponent(verseStart || 1);
  }

  function memoTabUrl() {
    return 'index.html?tab=memo';
  }

  return {
    makeKey: makeKey,
    getAll: getAll,
    count: count,
    get: get,
    has: has,
    add: add,
    addMany: addMany,
    remove: remove,
    toggle: toggle,
    updateNote: updateNote,
    toggleMastered: toggleMastered,
    recordReviewByKey: recordReviewByKey,
    recordReviewForVerse: recordReviewForVerse,
    practiceUrl: practiceUrl,
    memoTabUrl: memoTabUrl
  };
})();
