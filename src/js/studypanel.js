// The study panel of the practice pages: the same study of a verse as in the Bible, the lesson and
// the library (SabbathStudy.renderPassage), shown by biblia.html?painel=1 in a frame inside the panel.
// The frame is only created when the panel is opened, and then follows the verse being practised.
window.StudyPanel = (function () {
  'use strict';

  var wanted = null;   // [book, chapter, verse]
  var frame = null;

  function inApp() { return location.pathname.indexOf('/app/') === 0; }

  function source() {
    return (inApp() ? '/' : '') + 'biblia.html?painel=1&book=' + wanted[0] + '&chapter=' + wanted[1] + '&verse=' + wanted[2];
  }

  // A button of the panel that leaves the study (e.g. open the full free practice) moves the whole page.
  function onLoad() {
    var at = frame.contentWindow.location;
    if (!/\/biblia\.html$/.test(at.pathname)) {
      var href = at.href;
      frame.remove();
      frame = null;
      var event = new CustomEvent('studypanel:navigate', { detail: href, cancelable: true });
      if (window.dispatchEvent(event)) location.href = href;
      return;
    }
    update();
  }

  function update() {
    var study = frame && frame.contentWindow && frame.contentWindow.BibleStudy;
    if (study && study.show) study.show(wanted[0], wanted[1], wanted[2]);
  }

  // called by EastonPopup when the panel is open
  function render(body) {
    if (frame && frame.parentNode === body) { update(); return; }
    frame = document.createElement('iframe');
    frame.className = 'study-frame';
    frame.title = 'Estudo do versículo';
    frame.addEventListener('load', onLoad);
    frame.src = source();
    body.replaceChildren(frame);
  }

  function show(ctx) {
    if (!window.EastonPopup) return;
    wanted = [ctx.bookIdx, ctx.chapter, ctx.verse];
    window.EastonPopup.show(wanted.join(':'), render);
  }

  function hide() {
    if (window.EastonPopup) window.EastonPopup.hide();
  }

  return { show: show, hide: hide };
})();
