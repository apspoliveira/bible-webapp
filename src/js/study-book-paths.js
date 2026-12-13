// Where each study-book JSON lives under data/study-books/ (one folder per
// collection). Mirrors study_book_paths.py — keep both in step.
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudyBookPaths = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAGAZINES = ['adventist-review', 'elders-digest', 'jats', 'davarlogos', 'revista-adventista', 'amazing-facts', 'novo-tempo',
    'nuevo-tiempo', 'internet-archive',
    // journals of Andrews University (download_journal_pdfs.py), several words long
    'andrews-university-seminary-studies',
    'andrews-university-seminary-student-journal',
    'ellen-white-and-current-issues-symposium',
    'ellen-white-issues-symposium',
    'journal-of-adventist-libraries-and-archives',
    'journal-of-adventist-mission-studies',
    'journal-of-adventist-studies',
    'journal-of-adventist-youth-and-young-adult-ministries',
    'journal-of-applied-christian-leadership',
    'perspective-digest',
    'shabbat-shalom',
    // General Conference Archives (download_gc_archives.py)
    'review-and-herald', 'signs-of-the-times', 'present-truth', 'sabbath-school-quarterly', 'general-conference-bulletin',
    'youth-s-instructor'];

  function slugify(text) {
    return (String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .match(/[a-z0-9]+/g) || []).join('-');
  }

  // item: the catalogue entry, when known (YouTube needs its channel).
  function folder(id, item) {
    if (/^egw-/.test(id)) return 'ellen-white';
    if (/^dissertation-/.test(id)) return 'dissertacoes';
    if (/^literature-/.test(id)) return 'literatura';
    if (/^lib-/.test(id)) return 'biblioteca';
    if (/^poetry-/.test(id)) return 'poesia';
    if (/^music-/.test(id)) return 'musica';
    if (/^sabbath-/.test(id)) return 'escola-sabatina';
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
