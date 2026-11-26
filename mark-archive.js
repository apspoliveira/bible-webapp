(function () {
  'use strict';

  var databaseName = 'bible-word-mark-archive';
  var databaseVersion = 1;
  var storeName = 'chapters';
  var databasePromise;
  var operationQueue = Promise.resolve();
  var validColors = Object.assign(Object.create(null), {
    yellow: true, green: true, blue: true, pink: true,
    orange: true, purple: true, red: true, teal: true
  });
  var validStyles = Object.assign(Object.create(null), {
    highlight: true, underline: true, circle: true,
    bold: true, italic: true, wavy: true
  });

  function openDatabase() {
    if (databasePromise) return databasePromise;
    if (!window.indexedDB) {
      return Promise.reject(new Error('Este navegador não disponibiliza o arquivo local IndexedDB.'));
    }
    databasePromise = new Promise(function (resolve, reject) {
      var request = window.indexedDB.open(databaseName, databaseVersion);
      request.onupgradeneeded = function () {
        var database = request.result;
        if (!database.objectStoreNames.contains(storeName)) {
          database.createObjectStore(storeName, { keyPath: 'id' });
        }
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () {
        databasePromise = null;
        reject(request.error || new Error('Não foi possível abrir o arquivo local.'));
      };
      request.onblocked = function () {
        databasePromise = null;
        reject(new Error('Feche outras páginas da aplicação para atualizar o arquivo local.'));
      };
    });
    return databasePromise;
  }

  function chapterReferences(keys) {
    var found = Object.create(null);
    keys.forEach(function (key) {
      var match = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(key);
      if (!match) return;
      var bookIdx = Number(match[1]);
      var chapterIdx = Number(match[2]);
      found[bookIdx + '.' + chapterIdx] = { bookIdx: bookIdx, chapterIdx: chapterIdx };
    });
    return Object.keys(found).map(function (key) { return found[key]; });
  }

  function collectChapter(marks, reference, requireComplete) {
    var books = window.BIBLE_PT || [];
    var book = books[reference.bookIdx];
    var verses = book && book.chapters[reference.chapterIdx];
    if (!verses || !verses.length) return null;
    var chapterMarks = Object.create(null);
    var totalWordCount = 0;
    verses.forEach(function (text, verseIdx) {
      var words = text.match(/\S+|\s+/g) || [];
      var wordIdx = 0;
      words.forEach(function (word) {
        if (/^\s+$/.test(word)) return;
        var key = reference.bookIdx + '.' + reference.chapterIdx + '.' + verseIdx + '.' + wordIdx;
        totalWordCount++;
        if (marks[key]) chapterMarks[key] = marks[key];
        wordIdx++;
      });
    });
    var markedWordCount = Object.keys(chapterMarks).length;
    if (!markedWordCount || (requireComplete && markedWordCount !== totalWordCount)) return null;
    return {
      id: reference.bookIdx + '.' + reference.chapterIdx + '.' +
        Date.now() + '.' + Math.random().toString(36).slice(2),
      bookIdx: reference.bookIdx,
      chapterIdx: reference.chapterIdx,
      bookName: book.name,
      chapterNumber: reference.chapterIdx + 1,
      archivedAt: new Date().toISOString(),
      wordCount: markedWordCount,
      totalWordCount: totalWordCount,
      marks: chapterMarks
    };
  }

  function storeRecords(records) {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(storeName, 'readwrite');
        var store = transaction.objectStore(storeName);
        records.forEach(function (record) { store.add(record); });
        transaction.oncomplete = function () { resolve(records); };
        transaction.onerror = function () {
          reject(transaction.error || new Error('Não foi possível guardar o capítulo no arquivo local.'));
        };
        transaction.onabort = function () {
          reject(transaction.error || new Error('A gravação do arquivo local foi cancelada.'));
        };
      });
    });
  }

  function removeArchivedMarks(marks, records) {
    records.forEach(function (record) {
      Object.keys(record.marks).forEach(function (key) {
        if (JSON.stringify(marks[key]) === JSON.stringify(record.marks[key])) delete marks[key];
      });
    });
  }

  function archiveCompleted(marks, changedKeys) {
    var references = chapterReferences(changedKeys);
    var operation = operationQueue.then(function () {
      var records = references.map(function (reference) {
        return collectChapter(marks, reference, true);
      }).filter(Boolean);
      if (!records.length) return [];
      return storeRecords(records).then(function (savedRecords) {
        removeArchivedMarks(marks, savedRecords);
        return savedRecords;
      });
    });
    operationQueue = operation.then(function () {}, function () {});
    return operation;
  }

  function archiveChapter(marks, bookIdx, chapterIdx) {
    var reference = { bookIdx: bookIdx, chapterIdx: chapterIdx };
    var operation = operationQueue.then(function () {
      var record = collectChapter(marks, reference, false);
      if (!record) return [];
      return storeRecords([record]).then(function (savedRecords) {
        removeArchivedMarks(marks, savedRecords);
        return savedRecords;
      });
    });
    operationQueue = operation.then(function () {}, function () {});
    return operation;
  }

  function validateImportedRecord(record) {
    var books = window.BIBLE_PT || [];
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      throw new Error('O arquivo contém um capítulo inválido.');
    }
    if (!Number.isInteger(record.bookIdx) || !Number.isInteger(record.chapterIdx)) {
      throw new Error('Um capítulo do arquivo não tem uma referência válida.');
    }
    var book = books[record.bookIdx];
    var verses = book && book.chapters[record.chapterIdx];
    if (!verses || !verses.length) {
      throw new Error('O arquivo contém uma referência que não existe na Bíblia ACF.');
    }
    if (typeof record.id !== 'string' || !record.id ||
        typeof record.archivedAt !== 'string' || !Number.isFinite(Date.parse(record.archivedAt))) {
      throw new Error('Um capítulo do arquivo não tem identificador ou data válidos.');
    }
    if (!record.marks || typeof record.marks !== 'object' || Array.isArray(record.marks)) {
      throw new Error('Um capítulo do arquivo não contém marcações válidas.');
    }

    var markKeys = Object.keys(record.marks);
    if (!markKeys.length) throw new Error('Um capítulo do arquivo não contém marcações.');
    var totalWordCount = 0;
    var verseWordCounts = verses.map(function (text) {
      var count = (text.match(/\S+/g) || []).length;
      totalWordCount += count;
      return count;
    });
    markKeys.forEach(function (key) {
      var match = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(key);
      var value = record.marks[key];
      if (!match || Number(match[1]) !== record.bookIdx ||
          Number(match[2]) !== record.chapterIdx ||
          Number(match[3]) >= verses.length ||
          Number(match[4]) >= verseWordCounts[Number(match[3])]) {
        throw new Error('Uma marcação do arquivo não corresponde ao capítulo indicado.');
      }
      if (!value || typeof value !== 'object' || Array.isArray(value) ||
          !validColors[value.color] || !Array.isArray(value.styles) ||
          !value.styles.length || value.styles.some(function (style, index, styles) {
            return !validStyles[style] || styles.indexOf(style) !== index;
          })) {
        throw new Error('O arquivo contém um estilo ou uma cor de marcação inválidos.');
      }
    });
    if (record.wordCount !== markKeys.length ||
        (record.totalWordCount !== undefined && record.totalWordCount !== totalWordCount)) {
      throw new Error('A contagem de palavras do arquivo não corresponde às marcações.');
    }
    return {
      id: record.id,
      bookIdx: record.bookIdx,
      chapterIdx: record.chapterIdx,
      bookName: book.name,
      chapterNumber: record.chapterIdx + 1,
      archivedAt: record.archivedAt,
      wordCount: markKeys.length,
      totalWordCount: totalWordCount,
      marks: record.marks
    };
  }

  function importRecords(records) {
    if (!Array.isArray(records) || !records.length) {
      return Promise.reject(new Error('O arquivo não contém capítulos arquivados.'));
    }
    var validated;
    try {
      validated = records.map(validateImportedRecord);
    } catch (error) {
      return Promise.reject(error);
    }
    var operation = operationQueue.then(function () {
      return list().then(function (existingRecords) {
        var existingIds = Object.create(null);
        existingRecords.forEach(function (record) { existingIds[record.id] = true; });
        var newRecords = validated.filter(function (record) {
          return !existingIds[record.id];
        });
        if (!newRecords.length) {
          return { imported: 0, skipped: validated.length };
        }
        return storeRecords(newRecords).then(function () {
          return {
            imported: newRecords.length,
            skipped: validated.length - newRecords.length
          };
        });
      });
    });
    operationQueue = operation.then(function () {}, function () {});
    return operation;
  }

  function list() {
    return openDatabase().then(function (database) {
      return new Promise(function (resolve, reject) {
        var transaction = database.transaction(storeName, 'readonly');
        var request = transaction.objectStore(storeName).getAll();
        request.onsuccess = function () {
          resolve(request.result.sort(function (a, b) {
            return b.archivedAt.localeCompare(a.archivedAt);
          }));
        };
        request.onerror = function () {
          reject(request.error || new Error('Não foi possível ler o arquivo local.'));
        };
      });
    });
  }

  function requestPersistentStorage() {
    if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(false);
    try {
      return navigator.storage.persist().catch(function () { return false; });
    } catch (error) {
      return Promise.resolve(false);
    }
  }

  window.BibleMarkArchive = {
    archiveCompleted: archiveCompleted,
    archiveChapter: archiveChapter,
    importRecords: importRecords,
    list: list,
    requestPersistentStorage: requestPersistentStorage
  };
})();
