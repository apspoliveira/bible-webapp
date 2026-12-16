// The frame of the study panel: a column docked to the right of the screen (a sheet on phones) for
// whichever verse is currently being practised. What is inside is filled by studypanel.js.
// Dismissing it hides it only for the current verse — it comes back as soon as the verse changes.
window.EastonPopup = (function () {
  'use strict';

  var els = {};
  var dismissedKey = null;
  var pending = null;   // fills the panel for the current verse, once it is open
  var DISABLED_KEY = 'eastonPopupDisabled';

  function $(id) { return document.getElementById(id); }

  function isDisabled() {
    try { return localStorage.getItem(DISABLED_KEY) === '1'; } catch (e) { return false; }
  }

  // Docked study panel: a resizable column on wide screens, a draggable
  // bottom sheet on narrow ones. It's a non-modal complementary region (not a
  // <dialog>/Offcanvas) on purpose: the user keeps typing in the editor while
  // it is open, so it must not trap focus or block the page.
  var MOBILE = window.matchMedia('(max-width: 991.98px)');
  var phoneOpened = false;
  var SIZE_KEY = { w: 'studyPanelWidth', h: 'studyPanelHeight' };

  function setOpen(open) {
    if (open && pending) pending(els.body);
    els.root.classList.toggle('d-none', !open);
    document.body.classList.toggle('panel-open', open);
    if (els.toggleBtn) els.toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function applySize(kind, px) {
    var max = kind === 'w' ? window.innerWidth * 0.7 : window.innerHeight * 0.8;
    var min = kind === 'w' ? 280 : 120;
    px = Math.round(Math.max(min, Math.min(max, px)));
    document.documentElement.style.setProperty(kind === 'w' ? '--panel-w' : '--sheet-h', px + 'px');
    return px;
  }

  function saveSize(kind, px) {
    try { localStorage.setItem(SIZE_KEY[kind], String(px)); } catch (e) { /* ignore */ }
  }

  function initSizing() {
    ['w', 'h'].forEach(function (kind) {
      var saved = null;
      try { saved = Number(localStorage.getItem(SIZE_KEY[kind])); } catch (e) { /* ignore */ }
      if (saved) applySize(kind, saved);
    });

    var handle = $('panelResizer');
    if (!handle) return;
    var dragging = false;

    function currentSize() {
      return MOBILE.matches ? els.root.getBoundingClientRect().height : els.root.getBoundingClientRect().width;
    }

    handle.addEventListener('pointerdown', function (e) {
      dragging = true;
      handle.setPointerCapture(e.pointerId);
      document.body.classList.add('panel-resizing');
      e.preventDefault();
    });
    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      if (MOBILE.matches) applySize('h', window.innerHeight - e.clientY);
      else applySize('w', window.innerWidth - e.clientX);
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      document.body.classList.remove('panel-resizing');
      var kind = MOBILE.matches ? 'h' : 'w';
      saveSize(kind, Math.round(currentSize()));
    }
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);

    // Keyboard: arrows grow/shrink (toward the editor = bigger panel).
    handle.addEventListener('keydown', function (e) {
      var grow = MOBILE.matches ? 'ArrowUp' : 'ArrowLeft';
      var shrink = MOBILE.matches ? 'ArrowDown' : 'ArrowRight';
      if (e.key !== grow && e.key !== shrink) return;
      e.preventDefault();
      var kind = MOBILE.matches ? 'h' : 'w';
      saveSize(kind, applySize(kind, currentSize() + (e.key === grow ? 24 : -24)));
    });
  }

  function init() {
    els.root = $('eastonPopup');
    els.body = $('eastonPopupBody');
    els.closeBtn = $('eastonPopupClose');
    els.disableCheck = $('eastonPopupDisabled');
    els.toggleBtn = $('panelToggle');
    if (!els.root) return;

    initSizing();

    // Header button: show/hide the panel for the current verse (also brings
    // it back after it was closed with the X).
    if (els.toggleBtn) {
      els.toggleBtn.addEventListener('click', function () {
        if (!els.root.classList.contains('d-none')) {
          dismissedKey = els.root.dataset.key || 'x';
          setOpen(false);
        } else if (pending) {
          dismissedKey = null;
          phoneOpened = true;
          setOpen(true);
        }
      });
    }

    els.closeBtn.addEventListener('click', function () {
      dismissedKey = els.root.dataset.key || 'x';
      hide();
    });

    if (els.disableCheck) {
      els.disableCheck.checked = isDisabled();
      els.disableCheck.addEventListener('change', function () {
        try { localStorage.setItem(DISABLED_KEY, els.disableCheck.checked ? '1' : '0'); } catch (e) { /* ignore */ }
        if (els.disableCheck.checked) {
          hide();
        } else if (pending) {
          // show the current verse again immediately, without waiting for the next one
          setOpen(true);
        }
      });
    }
  }

  // `key` identifies the verse — passing the same key repeatedly (as the user keeps typing the same
  // verse) keeps a manual dismissal in effect; a new key clears it. `render(body)` fills the panel.
  function show(key, render) {
    if (!els.root) return;
    pending = render;
    els.root.dataset.key = key || '';
    if (isDisabled()) { setOpen(false); return; }
    if (dismissedKey !== null && dismissedKey === (key || '')) return;
    // On a phone the sheet covers half of the typing area, so it starts closed (the "Estudo" button opens it);
    // once the person opens it, it follows them from verse to verse.
    setOpen(!MOBILE.matches || phoneOpened);
  }

  function hide() {
    if (els.root) setOpen(false);
  }

  document.addEventListener('DOMContentLoaded', init);

  // init: for the React practice page, which creates the panel after DOMContentLoaded.
  return { show: show, hide: hide, init: init };
})();
