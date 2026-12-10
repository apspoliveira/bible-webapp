// Where each study-book JSON lives under data/study-books/ (one folder per
// collection). Mirrors study_book_paths.py — keep both in step.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudyBookPaths = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAGAZINES = ['adventist-review', 'elders-digest', 'jats', 'davarlogos', 'revista-adventista', 'amazing-facts', 'novo-tempo',
    'nuevo-tiempo', 'internet-archive'];

  function slugify(text) {
    return (String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .match(/[a-z0-9]+/g) || []).join('-');
  }

  // item: the catalogue entry, when known (YouTube needs its channel).
  function folder(id, item) {
    if (/^egw-/.test(id)) return 'ellen-white';
    if (/^dissertation-/.test(id)) return 'dissertacoes';
    if (/^lib-/.test(id)) return 'biblioteca';
    if (/^poetry-/.test(id)) return 'poesia';
    if (/^music-/.test(id)) return 'musica';
    if (/^(resource-book|fm-planbook)-/.test(id)) return 'familia';
    var magazine = /^magazine-(.+)$/.exec(id);
    if (magazine) {
      var name = MAGAZINES.filter(function (slug) { return magazine[1].indexOf(slug + '-') === 0; })[0];
      return 'revistas/' + (name || magazine[1].split('-')[0]);
    }
    if (/^youtube-/.test(id)) {
      var channel = item && item.channel ? slugify(item.channel) : '';
      return 'youtube/' + (channel || 'outros');
    }
    if (/^media-/.test(id)) {
      // transcripts from other platforms: media/<platform>/<organisation>
      var platform = (item && item.platform ? slugify(item.platform) : '') || id.split('-')[1];
      return 'media/' + platform + '/' + ((item && item.source ? slugify(item.source) : '') || 'outros');
    }
    return 'livros';
  }

  function path(id, item) {
    return 'data/study-books/' + folder(id, item) + '/' + encodeURIComponent(id) + '.json';
  }

  return { folder: folder, path: path, slugify: slugify };
});
