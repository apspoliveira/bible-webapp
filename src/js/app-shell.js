(function () {
  'use strict';

  var THEME_KEY = 'biblePracticeTheme';
  var LOOK_KEY = 'biblePracticeLook';

  // "Aspeto" (look and feel): chosen in the React shell, shared through localStorage.
  function applyLook(value) {
    var ok = ['classico', 'pergaminho', 'moderno', 'ministerio', 'legivel', 'contraste'].indexOf(value) >= 0;
    document.documentElement.setAttribute('data-look', ok ? value : 'classico');
  }
  try { applyLook(localStorage.getItem(LOOK_KEY)); } catch (e) { applyLook('classico'); }

  // «Estilo Bíblia» (switch in the React menu): the older pages follow it too
  var STYLE_KEY = 'bibliaEstilo';
  function applyStyle(value) {
    if (value === 'off') document.documentElement.removeAttribute('data-bible');
    else document.documentElement.setAttribute('data-bible', '1');
  }
  try { applyStyle(localStorage.getItem(STYLE_KEY)); } catch (e) { applyStyle('on'); }
  window.addEventListener('storage', function (event) { if (event.key === STYLE_KEY) applyStyle(event.newValue); });
  window.addEventListener('storage', function (event) { if (event.key === LOOK_KEY) applyLook(event.newValue); });

  // Inside the React app (frontend/), legacy pages run in an iframe. The
  // React shell owns navigation, theme toggle and collections, so this page
  // hides its own and reports where it is, keeping the app URL in sync.
  var EMBEDDED = (function () {
    try { return window.self !== window.top && !!window.parent.__BIBLIA_SHELL__; } catch (e) { return false; }
  })();
  if (EMBEDDED) document.documentElement.classList.add('is-embedded');

  // «Aa» (frontend/src/lib/reading.ts): size, line height and width of the reading text
  function applyReading(value) {
    var prefs = {};
    try { prefs = JSON.parse(value || '{}') || {}; } catch (e) { /* keep the defaults */ }
    ['size', 'leading', 'width'].forEach(function (key) {
      document.documentElement.setAttribute('data-read-' + key, prefs[key] || 'normal');
    });
  }
  try { applyReading(localStorage.getItem('readingPrefs.v1')); } catch (e) { /* ignore */ }
  window.addEventListener('storage', function (event) { if (event.key === 'readingPrefs.v1') applyReading(event.newValue); });

  if (window.self === window.top) {
    var assistant = document.createElement('script');
    assistant.src = new URL('study-assistant.js', document.currentScript.src).href;
    document.head.appendChild(assistant);
  }

  (function addDesignSystem() {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'src/css/design-system.css';
    document.head.appendChild(link);
  })();

  function reportLocation() {
    if (!EMBEDDED) return;
    try {
      window.parent.postMessage({
        type: 'biblia:location',
        href: location.href,
        title: document.title
      }, location.origin);
    } catch (e) { /* ignore */ }
  }

  if (EMBEDDED) {
    ['pushState', 'replaceState'].forEach(function (name) {
      var original = history[name];
      history[name] = function () {
        var result = original.apply(this, arguments);
        reportLocation();
        return result;
      };
    });
    window.addEventListener('popstate', reportLocation);
    window.addEventListener('hashchange', reportLocation);
    // Links to other app pages are followed by the React app (one history
    // entry, and pages already rewritten in React open natively).
    document.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button !== 0 ||
          event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      var link = event.target && event.target.closest && event.target.closest('a[href]');
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      var url;
      try { url = new URL(link.getAttribute('href'), location.href); } catch (e) { return; }
      if (url.origin !== location.origin || !/\/[^\/]*\.html$/.test(url.pathname)) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      event.preventDefault();
      window.parent.postMessage({ type: 'biblia:navigate', href: url.href }, location.origin);
    });
    // Ctrl+K / Cmd+K opens the app's search, even while this page has focus.
    document.addEventListener('keydown', function (event) {
      if ((event.key === 'k' || event.key === 'K') && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        window.parent.postMessage({ type: 'biblia:palette' }, location.origin);
      }
    });
  }

  function getSavedTheme() {
    try {
      var saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) { /* ignore */ }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    }
    var btn = document.getElementById('globalThemeToggle');
    if (btn) {
      var isDark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.title = isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro';
      btn.textContent = isDark ? '☀ Modo claro' : '🌙 Modo escuro';
    }
    var idxBtn = document.getElementById('themeToggle');
    if (idxBtn) {
      idxBtn.setAttribute('aria-pressed', String(theme === 'dark'));
      idxBtn.title = theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro';
    }
  }

  applyTheme(getSavedTheme(), false);

  window.addEventListener('storage', function (event) {
    if (event.key === THEME_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
      applyTheme(event.newValue, false);
    }
  });

  var GROUPS = [
    {
      label: 'Estudar',
      icon: 'bi-book',
      items: [
        { href: 'biblia.html', title: 'Estudar versículo a versículo' },
        { href: 'escola-sabatina.html', title: 'Lição desta semana' },
        { href: 'crossrefs.html', title: 'Explorar referências' },
        { href: 'verse-list-generator.html', title: 'Gerar listas de versículos' },
        { href: 'tcr-chain.html', title: 'Cadeia Thompson' },
        { href: 'commentary.html', title: 'Comentário adventista' },
        { href: 'commentary-ranking.html', title: 'Versículos mais comentados' }
      ]
    },
    {
      label: 'Memorizar',
      icon: 'bi-lightning',
      items: [
        { href: 'index.html', title: 'Prática de memorização' },
        { href: 'daily-crossrefs.html', title: 'Maratona TSK' }
      ]
    },
    {
      label: 'Biblioteca',
      icon: 'bi-bookshelf',
      items: [
        { href: 'study-library.html', title: 'Livros de estudo' },
        { href: 'study-library.html?collection=sabbath', title: 'Arquivo da Escola Sabatina' },
        { href: 'study-library.html?collection=prophecy', title: 'Espírito de Profecia' },
        { href: 'study-library.html?collection=magazine', title: 'Revistas' },
        { href: 'study-library.html?collection=dissertation', title: 'Dissertações' },
        { href: 'study-library.html?collection=literature', title: 'Literatura cristã' },
        { href: 'study-library.html?collection=youtube', title: 'Vídeos e áudios' },
        { href: 'study-library.html?collection=social', title: 'Redes sociais' },
        { href: 'study-library.html?collection=poetry', title: 'Poesia' },
        { href: 'study-library.html?collection=music', title: 'Letras de músicas' }
      ]
    },
    {
      label: 'Palavras',
      icon: 'bi-highlighter',
      items: [
        { href: 'mark-bible.html', title: 'Marcar palavras' },
        { href: 'highlight-ranking.html', title: 'Palavras mais marcadas' }
      ]
    }
  ];

  // Collections shown as round "stories" (home page, Discover page).
  var STORIES = [
    { href: 'escola-sabatina.html', title: 'Lição ES', icon: 'bi-journal-bookmark' },
    { href: 'biblia.html', title: 'Bíblia', icon: 'bi-book' },
    { href: 'study-library.html', title: 'Livros', icon: 'bi-bookshelf' },
    { href: 'study-library.html?collection=prophecy', title: 'Ellen White', icon: 'bi-book' },
    { href: 'study-library.html?collection=magazine', title: 'Revistas', icon: 'bi-newspaper' },
    { href: 'study-library.html?collection=youtube', title: 'Vídeos e áudios', icon: 'bi-collection-play' },
    { href: 'study-library.html?collection=social', title: 'Redes sociais', icon: 'bi-share' },
    { href: 'study-library.html?collection=poetry', title: 'Poesia', icon: 'bi-feather' },
    { href: 'study-library.html?collection=music', title: 'Músicas', icon: 'bi-music-note-list' },
    { href: 'study-library.html?collection=dissertation', title: 'Dissertações', icon: 'bi-mortarboard' },
    { href: 'study-library.html?collection=literature', title: 'Literatura', icon: 'bi-journal-bookmark' },
    { href: 'commentary.html', title: 'Comentário', icon: 'bi-chat-square-text' },
    { href: 'crossrefs.html', title: 'Referências', icon: 'bi-diagram-3' },
    { href: 'daily-crossrefs.html', title: 'Maratona', icon: 'bi-lightning' },
    { href: 'mark-bible.html', title: 'Marcar', icon: 'bi-highlighter' }
  ];

  function renderStories(container) {
    if (!container || container.dataset.ready) return;
    container.dataset.ready = '1';
    container.classList.add('app-stories');
    STORIES.forEach(function (story) {
      var link = document.createElement('a');
      link.className = 'app-story';
      link.href = story.href;
      link.innerHTML = '<span class="app-story-ring"><span class="app-story-avatar"><i class="bi ' + story.icon +
        '" aria-hidden="true"></i></span></span><span class="app-story-label"></span>';
      link.querySelector('.app-story-label').textContent = story.title;
      container.appendChild(link);
    });
  }

  // Instagram-like tab bar at the bottom of the screen on phones.
  var FILLED = { 'bi-house': 1, 'bi-play-btn': 1, 'bi-share': 1, 'bi-diagram-3': 1 };  // icons that have a -fill version
  function buildTabbar() {
    if (document.getElementById('appTabbar')) return;
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var collection = new URLSearchParams(location.search).get('collection');
    var tabs = [
      { href: 'index.html', title: 'Início', icon: 'bi-house', active: page === 'index.html' || page === '' },
      { href: 'study-library.html?collection=poetry', title: 'Poesia', icon: 'bi-feather', active: page === 'study-library.html' && collection === 'poetry' },
      { href: 'study-library.html', title: 'Biblioteca', icon: 'bi-bookshelf', active: page === 'study-library.html' && collection !== 'youtube' && collection !== 'poetry' },
      { href: 'study-library.html?collection=youtube', title: 'Vídeos e áudios', icon: 'bi-play-btn', active: page === 'study-library.html' && collection === 'youtube' },
      { href: 'study-library.html?collection=social', title: 'Redes sociais', icon: 'bi-share', active: page === 'study-library.html' && collection === 'social' },
      { href: 'crossrefs.html', title: 'Referências', icon: 'bi-diagram-3', active: /crossrefs|tcr-chain|commentary/.test(page) }
    ];
    var bar = document.createElement('nav');
    bar.id = 'appTabbar';
    bar.className = 'app-tabbar';
    bar.setAttribute('aria-label', 'Navegação rápida');
    tabs.forEach(function (tab) {
      var link = document.createElement('a');
      link.href = tab.href;
      link.className = 'app-tab' + (tab.active ? ' is-active' : '');
      if (tab.active) link.setAttribute('aria-current', 'page');
      link.innerHTML = '<i class="bi ' + tab.icon + (tab.active && FILLED[tab.icon] ? '-fill' : '') + '" aria-hidden="true"></i><span></span>';
      link.querySelector('span').textContent = tab.title;
      bar.appendChild(link);
    });
    document.body.appendChild(bar);
    document.body.classList.add('has-tabbar');
  }

  function ensureIcons() {
    if (!document.querySelector('link[href*="bootstrap-icons"]')) {
      var icons = document.createElement('link');
      icons.rel = 'stylesheet';
      icons.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css';
      document.head.appendChild(icons);
    }
  }

  function currentTarget() {
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var col = new URLSearchParams(location.search).get('collection');
    if (page === 'study-library.html' && col) return page + '?collection=' + col;
    return page;
  }

  function buildTopbar() {
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    ensureIcons();
    if (EMBEDDED) {
      applyTheme(getSavedTheme(), false);
      reportLocation();
      return;
    }
    buildTabbar();
    renderStories(document.getElementById('appStories'));
    if (page === 'index.html' || page === '') {
      applyTheme(getSavedTheme(), false);
      return;
    }
    if (document.getElementById('appTopbar')) return;

    var active = currentTarget();
    var nav = document.createElement('nav');
    nav.id = 'appTopbar';
    nav.className = 'app-topbar';
    nav.setAttribute('aria-label', 'Navegação principal');

    var inner = document.createElement('div');
    inner.className = 'container app-topbar-inner';

    var brand = document.createElement('a');
    brand.className = 'app-topbar-brand';
    brand.href = 'index.html';
    brand.innerHTML = '<img class="app-brand-logo" src="https://sabbath-school.adventech.io/assets/logo.png" alt=""><span>Estudo bíblico</span>';
    brand.title = 'Início';
    inner.appendChild(brand);

    // On narrow screens the groups fold behind one "Menu" button.
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'app-nav-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'appNavGroups');
    toggle.innerHTML = '<i class="bi bi-list" aria-hidden="true"></i> Menu';
    inner.appendChild(toggle);

    var groupsWrap = document.createElement('div');
    groupsWrap.className = 'app-nav-groups';
    groupsWrap.id = 'appNavGroups';
    toggle.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var open = groupsWrap.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    var openMenu = null;
    function closeMenus() {
      if (!openMenu) return;
      openMenu.menu.classList.remove('show');
      openMenu.btn.setAttribute('aria-expanded', 'false');
      openMenu = null;
    }

    GROUPS.forEach(function (group) {
      var wrap = document.createElement('div');
      wrap.className = 'app-nav-group';

      var hasActive = group.items.some(function (it) { return it.href === active; });
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'app-nav-trigger' + (hasActive ? ' is-active' : '');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = (group.icon ? '<i class="bi ' + group.icon + '" aria-hidden="true"></i> ' : '') +
        group.label + ' <span class="app-nav-caret" aria-hidden="true">▾</span>';

      var menu = document.createElement('div');
      menu.className = 'app-nav-menu';
      group.items.forEach(function (it) {
        var link = document.createElement('a');
        link.className = 'app-nav-item' + (it.href === active ? ' is-active' : '');
        link.href = it.href;
        link.textContent = it.title;
        menu.appendChild(link);
      });

      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var wasOpen = openMenu && openMenu.menu === menu;
        closeMenus();
        if (!wasOpen) {
          menu.classList.add('show');
          btn.setAttribute('aria-expanded', 'true');
          openMenu = { btn: btn, menu: menu };
        }
      });

      wrap.appendChild(btn);
      wrap.appendChild(menu);
      groupsWrap.appendChild(wrap);
    });

    document.addEventListener('click', closeMenus);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeMenus();
    });

    inner.appendChild(groupsWrap);

    var actions = document.createElement('div');
    actions.className = 'app-topbar-actions';
    var themeBtn = document.createElement('button');
    themeBtn.id = 'globalThemeToggle';
    themeBtn.type = 'button';
    themeBtn.className = 'btn btn-outline-secondary btn-sm';
    themeBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light';
      applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    });
    actions.appendChild(themeBtn);
    inner.appendChild(actions);

    nav.appendChild(inner);
    document.body.insertBefore(nav, document.body.firstChild);
    applyTheme(getSavedTheme(), false);
  }

  window.AppShell = { renderStories: renderStories, applyTheme: applyTheme };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildTopbar);
  } else {
    buildTopbar();
  }
})();
