(function () {
  'use strict';

  var THEME_KEY = 'biblePracticeTheme';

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
      label: 'Referências',
      icon: 'bi-diagram-3',
      items: [
        { href: 'crossrefs.html', title: 'Explorar referências' },
        { href: 'daily-crossrefs.html', title: 'Maratona TSK' },
        { href: 'tcr-chain.html', title: 'Cadeia Thompson' }
      ]
    },
    {
      label: 'Comentários',
      icon: 'bi-chat-square-text',
      items: [
        { href: 'commentary.html', title: 'Comentário adventista' },
        { href: 'commentary-ranking.html', title: 'Versículos mais comentados' }
      ]
    },
    {
      label: 'Biblioteca',
      icon: 'bi-bookshelf',
      items: [
        { href: 'study-library.html', title: 'Livros de estudo' },
        { href: 'study-library.html?collection=prophecy', title: 'Espírito de Profecia' },
        { href: 'study-library.html?collection=magazine', title: 'Revistas' },
        { href: 'study-library.html?collection=dissertation', title: 'Dissertações' },
        { href: 'study-library.html?collection=youtube', title: 'YouTube' },
        { href: 'gemini-notebook.html', title: 'Gemini Notebook' }
      ]
    },
    {
      label: 'Palavras',
      icon: 'bi-highlighter',
      items: [
        { href: 'mark-bible.html', title: 'Marcar palavras' },
        { href: 'highlight-ranking.html', title: 'Ranking de palavras a cores' }
      ]
    }
  ];

  function currentTarget() {
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var col = new URLSearchParams(location.search).get('collection');
    if (page === 'study-library.html' && col) return page + '?collection=' + col;
    return page;
  }

  function buildTopbar() {
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (page === 'index.html' || page === '') {
      applyTheme(getSavedTheme(), false);
      return;
    }
    if (document.getElementById('appTopbar')) return;
    if (!document.querySelector('link[href*="bootstrap-icons"]')) {
      var icons = document.createElement('link');
      icons.rel = 'stylesheet';
      icons.href = 'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css';
      document.head.appendChild(icons);
    }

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
    brand.innerHTML = '<span class="app-brand-mark" aria-hidden="true">✦</span><span>Prática bíblica</span>';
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildTopbar);
  } else {
    buildTopbar();
  }
})();
