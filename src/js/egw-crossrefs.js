/**
 * EGW Cross-references Module
 * 
 * Displays Spirit of Prophecy cross-references for Bible verses
 * Sources:
 *  - YouTube sermon transcripts (via build_egw_integration.py)
 *  - EGW writings from a.egwwritings.org (planned)
 *  - Local EGW study books
 * 
 * Usage:
 *   await EGWCrossrefs.load();
 *   const refs = EGWCrossrefs.getReferences('0.1.1'); // Genesis 1:1
 */

window.EGWCrossrefs = (function() {
  'use strict';

  // Loaded data storage
  var crossrefs = null;
  var metadata = null;
  var isLoading = false;

  /**
   * Load cross-references data from JavaScript file.
   * Returns Promise<boolean> - true if loaded successfully.
   */
  function load() {
    if (crossrefs) {
      return Promise.resolve(true);
    }
    if (isLoading) {
      return new Promise(function(resolve) {
        var timer = setInterval(function() {
          if (crossrefs) {
            clearInterval(timer);
            resolve(true);
          }
        }, 100);
        setTimeout(function() {
          clearInterval(timer);
          resolve(false);
        }, 10000); // 10 second timeout
      });
    }

    isLoading = true;

    return new Promise(function(resolve) {
      var script = document.createElement('script');
      script.src = 'data/egw_crossrefs.js';
      script.async = true;
      script.onload = function() {
        crossrefs = window.EGW_CROSSREFS || {};
        metadata = window.EGW_CROSSREFS_META || {};
        isLoading = false;
        resolve(true);
      };
      script.onerror = function() {
        console.warn('EGWCrossrefs: Failed to load egw_crossrefs.js');
        crossrefs = {};
        metadata = {};
        isLoading = false;
        resolve(false);
      };
      document.head.appendChild(script);
    });
  }

  /**
   * Get cross-references for a Bible verse.
   * 
   * @param {string} verseKey - Verse key in format "book.chapter.verse" (0-based book)
   * @return {Array<Object>} Array of reference objects
   *   Each object has: type, source, title, url, snippet, timestamp
   */
  function getReferences(verseKey) {
    if (!crossrefs) {
      return [];
    }
    return crossrefs[verseKey] || [];
  }

  /**
   * Get all cross-references for a chapter.
   * 
   * @param {string} chapterKey - Chapter key in format "book.chapter" (0-based book)
   * @return {Object} Map of verse keys to references
   */
  function getChapterReferences(chapterKey) {
    if (!crossrefs) {
      return {};
    }

    var result = {};
    var prefix = chapterKey + '.';

    for (var key in crossrefs) {
      if (key.indexOf(prefix) === 0) {
        result[key] = crossrefs[key];
      }
    }

    return result;
  }

  /**
   * Check if verse has any cross-references.
   * 
   * @param {string} verseKey - Verse key
   * @return {boolean} True if verse has references
   */
  function hasReferences(verseKey) {
    if (!crossrefs) {
      return false;
    }
    return verseKey in crossrefs && crossrefs[verseKey].length > 0;
  }

  /**
   * Get metadata about the cross-references dataset.
   * Returns object with: total_verses, total_references, by_type, generated_at
   */
  function getMetadata() {
    return metadata || {};
  }

  /**
   * Filter references by type.
   * 
   * @param {string} verseKey - Verse key
   * @param {string} type - Type filter: 'youtube', 'egw', 'study-book', etc.
   * @return {Array<Object>} Filtered references
   */
  function getByType(verseKey, type) {
    var refs = getReferences(verseKey);
    if (!type) {
      return refs;
    }
    return refs.filter(function(ref) {
      return ref.type === type;
    });
  }

  /**
   * Format a verse key to human-readable string.
   * 
   * @param {string} verseKey - Verse key in format "book.chapter.verse"
   * @return {string} Formatted string like "Genesis 1:1"
   */
  function formatVerseKey(verseKey) {
    var BOOKS = [
      'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
      'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
      '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles',
      'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs',
      'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah',
      'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
      'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah',
      'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke',
      'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians',
      'Galatians', 'Ephesians', 'Philippians', 'Colossians',
      '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy',
      'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter',
      '1 John', '2 John', '3 John', 'Jude', 'Revelation'
    ];

    var parts = verseKey.split('.');
    if (parts.length !== 3) {
      return verseKey;
    }

    var bookIdx = parseInt(parts[0], 10);
    var chapter = parts[1];
    var verse = parts[2];

    if (bookIdx < 0 || bookIdx >= BOOKS.length) {
      return verseKey;
    }

    return BOOKS[bookIdx] + ' ' + chapter + ':' + verse;
  }

  /**
   * Create HTML element to display references.
   * 
   * @param {string} verseKey - Verse key
   * @param {Object} options - Display options
   *   - container: CSS selector or element
   *   - maxItems: Maximum references to show (default: 10)
   *   - showType: Include type badge (default: true)
   * @return {HTMLElement} Container element
   */
  function createReferencePanel(verseKey, options) {
    options = options || {};

    var refs = getReferences(verseKey);
    var maxItems = options.maxItems || 10;
    var showType = options.showType !== false;

    var container = document.createElement('div');
    container.className = 'egw-crossrefs-panel';

    if (refs.length === 0) {
      container.innerHTML = '<p class="egw-no-refs">No cross-references found</p>';
      return container;
    }

    var title = document.createElement('h4');
    title.className = 'egw-panel-title';
    title.textContent = 'Spirit of Prophecy References';
    container.appendChild(title);

    var list = document.createElement('ul');
    list.className = 'egw-refs-list';

    refs.slice(0, maxItems).forEach(function(ref) {
      var li = document.createElement('li');
      li.className = 'egw-ref-item egw-ref-' + ref.type;

      var link = document.createElement('a');
      link.href = ref.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      if (showType) {
        var badge = document.createElement('span');
        badge.className = 'egw-type-badge';
        badge.textContent = ref.type === 'youtube' ? '▶' : '📖';
        link.appendChild(badge);
      }

      var text = document.createElement('span');
      text.className = 'egw-ref-text';
      text.textContent = ref.title || ref.source;
      link.appendChild(text);

      li.appendChild(link);

      if (ref.snippet) {
        var snippet = document.createElement('div');
        snippet.className = 'egw-ref-snippet';
        snippet.textContent = ref.snippet;
        li.appendChild(snippet);
      }

      list.appendChild(li);
    });

    if (refs.length > maxItems) {
      var more = document.createElement('li');
      more.className = 'egw-ref-more';
      more.textContent = '... and ' + (refs.length - maxItems) + ' more';
      list.appendChild(more);
    }

    container.appendChild(list);
    return container;
  }

  /**
   * Inject cross-reference panels into verse elements.
   * 
   * @param {string} verseSelector - CSS selector for verse elements
   * @param {Object} options - Panel creation options
   */
  function injectIntoBible(verseSelector, options) {
    options = options || {};

    var verses = document.querySelectorAll(verseSelector);
    var injected = 0;

    verses.forEach(function(el) {
      // Extract verse key from element data or ID
      var verseKey = el.dataset.verse || el.id;

      if (!verseKey) {
        return;
      }

      if (!hasReferences(verseKey)) {
        return;
      }

      var panel = createReferencePanel(verseKey, options);
      el.appendChild(panel);
      injected++;
    });

    console.log('EGWCrossrefs: Injected ' + injected + ' reference panels');
  }

  /**
   * Search cross-references by keyword.
   * 
   * @param {string} query - Search query
   * @return {Object} Map of verse keys to matching references
   */
  function search(query) {
    if (!crossrefs || !query) {
      return {};
    }

    var results = {};
    var queryLower = query.toLowerCase();

    for (var verseKey in crossrefs) {
      var refs = crossrefs[verseKey];
      var matching = refs.filter(function(ref) {
        var text = (ref.title + ' ' + ref.snippet + ' ' + ref.source).toLowerCase();
        return text.indexOf(queryLower) !== -1;
      });

      if (matching.length > 0) {
        results[verseKey] = matching;
      }
    }

    return results;
  }

  // Public API
  return {
    load: load,
    getReferences: getReferences,
    getChapterReferences: getChapterReferences,
    hasReferences: hasReferences,
    getMetadata: getMetadata,
    getByType: getByType,
    formatVerseKey: formatVerseKey,
    createReferencePanel: createReferencePanel,
    injectIntoBible: injectIntoBible,
    search: search
  };
})();
