/**
 * Example: Integrate EGW Cross-references into bible-webapp
 * 
 * This example shows how to integrate the EGW cross-references system
 * into the existing bible study interface.
 * 
 * Copy this to your HTML or add to your existing script files.
 */

(function() {
  'use strict';

  // Wait for DOM ready and EGW module to load
  function initializeEGWIntegration() {
    // Check if EGW module is available
    if (!window.EGWCrossrefs) {
      console.error('EGWCrossrefs module not loaded');
      return;
    }

    // Load cross-references data
    EGWCrossrefs.load().then(function(success) {
      if (!success) {
        console.warn('Failed to load EGW cross-references');
        return;
      }

      var meta = EGWCrossrefs.getMetadata();
      console.log('EGW Cross-references loaded:', {
        verses: meta.total_verses,
        references: meta.total_references,
        types: meta.by_type
      });

      // Setup verse listeners
      setupVerseClickListeners();

      // Optional: Inject panels into existing verses
      injectIntoCurrentBible();
    });
  }

  /**
   * Setup click listeners on verse elements to show cross-references.
   */
  function setupVerseClickListeners() {
    // Adjust selector based on your HTML structure
    var verseSelector = '.verse, [data-verse], .bible-verse';

    document.addEventListener('click', function(e) {
      var verseEl = e.target.closest(verseSelector);
      if (!verseEl) {
        return;
      }

      // Get verse key from data attribute or ID
      var verseKey = verseEl.dataset.verse || verseEl.id;
      if (!verseKey) {
        return;
      }

      // Show cross-references
      showCrossReferencesPanel(verseKey, verseEl);
    });
  }

  /**
   * Show cross-references panel for a verse.
   */
  function showCrossReferencesPanel(verseKey, verseElement) {
    // Check if panel already exists
    var existing = verseElement.querySelector('.egw-crossrefs-panel');
    if (existing) {
      // Toggle visibility
      existing.style.display = existing.style.display === 'none' ? 'block' : 'none';
      return;
    }

    // Create panel
    var panel = EGWCrossrefs.createReferencePanel(verseKey, {
      maxItems: 5,
      showType: true
    });

    // Add close button
    var closeBtn = document.createElement('button');
    closeBtn.className = 'egw-panel-close';
    closeBtn.textContent = '✕';
    closeBtn.onclick = function() {
      panel.remove();
    };
    panel.insertBefore(closeBtn, panel.firstChild);

    // Add to verse element or nearby container
    var container = verseElement.closest('.verse-container') || verseElement;
    container.appendChild(panel);

    // Scroll into view if needed
    if (panel.scrollIntoView) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /**
   * Inject reference panels into all verses currently visible.
   */
  function injectIntoCurrentBible() {
    // This depends on your HTML structure
    // Examples:
    var selectors = [
      '.bible-text .verse',
      '[data-verse]',
      '.studypanel .verse'
    ];

    selectors.forEach(function(selector) {
      EGWCrossrefs.injectIntoBible(selector, {
        maxItems: 3,
        showType: true
      });
    });
  }

  /**
   * Add search functionality for cross-references.
   */
  function setupCrossRefSearch() {
    var searchInput = document.getElementById('egw-search-input');
    if (!searchInput) {
      return;
    }

    searchInput.addEventListener('input', debounce(function(e) {
      var query = e.target.value.trim();
      if (!query || query.length < 2) {
        return;
      }

      var results = EGWCrossrefs.search(query);
      displaySearchResults(results);
    }, 300));
  }

  /**
   * Display search results.
   */
  function displaySearchResults(results) {
    var resultsContainer = document.getElementById('egw-search-results');
    if (!resultsContainer) {
      return;
    }

    resultsContainer.innerHTML = '';

    if (Object.keys(results).length === 0) {
      resultsContainer.innerHTML = '<p>No results found</p>';
      return;
    }

    var ul = document.createElement('ul');
    ul.className = 'egw-search-results-list';

    Object.keys(results).forEach(function(verseKey) {
      var refs = results[verseKey];

      var li = document.createElement('li');
      li.className = 'egw-search-result-item';

      var verseTitle = document.createElement('strong');
      verseTitle.textContent = EGWCrossrefs.formatVerseKey(verseKey);
      li.appendChild(verseTitle);

      var refCount = document.createElement('span');
      refCount.className = 'egw-ref-count';
      refCount.textContent = ' (' + refs.length + ' references)';
      li.appendChild(refCount);

      // Add references
      var refList = document.createElement('ul');
      refList.className = 'egw-search-refs';

      refs.forEach(function(ref) {
        var refLi = document.createElement('li');
        var a = document.createElement('a');
        a.href = ref.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = ref.title;
        refLi.appendChild(a);
        refList.appendChild(refLi);
      });

      li.appendChild(refList);
      ul.appendChild(li);
    });

    resultsContainer.appendChild(ul);
  }

  /**
   * Add context menu option to show cross-references.
   */
  function setupContextMenu() {
    document.addEventListener('contextmenu', function(e) {
      var verseEl = e.target.closest('.verse, [data-verse]');
      if (!verseEl) {
        return;
      }

      e.preventDefault();

      var menu = createContextMenu(verseEl);
      menu.style.left = e.pageX + 'px';
      menu.style.top = e.pageY + 'px';

      document.body.appendChild(menu);

      // Close menu on click outside
      function closeMenu() {
        menu.remove();
        document.removeEventListener('click', closeMenu);
      }

      setTimeout(function() {
        document.addEventListener('click', closeMenu);
      }, 0);
    });
  }

  /**
   * Create context menu element.
   */
  function createContextMenu(verseEl) {
    var menu = document.createElement('div');
    menu.className = 'egw-context-menu';

    var verseKey = verseEl.dataset.verse || verseEl.id;

    if (EGWCrossrefs.hasReferences(verseKey)) {
      var item = document.createElement('div');
      item.className = 'egw-menu-item';
      item.textContent = 'Show Spirit of Prophecy References';

      item.onclick = function() {
        showCrossReferencesPanel(verseKey, verseEl);
        menu.remove();
      };

      menu.appendChild(item);
    }

    return menu;
  }

  /**
   * Utility: Debounce function.
   */
  function debounce(func, wait) {
    var timeout;
    return function() {
      clearTimeout(timeout);
      timeout = setTimeout(func, wait);
    };
  }

  /**
   * Add helper button in page header.
   */
  function addEGWButton() {
    var header = document.querySelector('header, nav, .header');
    if (!header) {
      return;
    }

    var btn = document.createElement('button');
    btn.className = 'egw-button';
    btn.textContent = '📖 EGW References';
    btn.title = 'Show Spirit of Prophecy cross-references';

    btn.onclick = function() {
      toggleEGWPanel();
    };

    header.appendChild(btn);
  }

  /**
   * Toggle EGW reference panel visibility.
   */
  function toggleEGWPanel() {
    var panel = document.getElementById('egw-panel');
    if (!panel) {
      createEGWPanel();
    } else {
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    }
  }

  /**
   * Create main EGW panel.
   */
  function createEGWPanel() {
    var panel = document.createElement('div');
    panel.id = 'egw-panel';
    panel.className = 'egw-panel';

    var header = document.createElement('div');
    header.className = 'egw-panel-header';

    var title = document.createElement('h2');
    title.textContent = 'Spirit of Prophecy References';
    header.appendChild(title);

    var closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.onclick = function() { panel.remove(); };
    header.appendChild(closeBtn);

    panel.appendChild(header);

    // Add search box
    var searchBox = document.createElement('input');
    searchBox.type = 'text';
    searchBox.id = 'egw-search-input';
    searchBox.placeholder = 'Search cross-references...';
    searchBox.className = 'egw-search-input';
    panel.appendChild(searchBox);

    // Add results container
    var results = document.createElement('div');
    results.id = 'egw-search-results';
    results.className = 'egw-search-results';
    panel.appendChild(results);

    document.body.appendChild(panel);

    // Setup search
    setupCrossRefSearch();
  }

  /**
   * Initialize when DOM is ready.
   */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeEGWIntegration);
  } else {
    initializeEGWIntegration();
  }
})();
