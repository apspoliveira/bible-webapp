(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StudyVerseExport = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  async function collect(items, referenceKey, load, context, progress) {
    var results = new Array(items.length);
    var next = 0;
    var completed = 0;
    var failure;
    async function worker() {
      while (!failure && next < items.length) {
        var index = next++;
        var item = items[index];
        try {
          var source = await load(item);
          var chapter = Array.isArray(referenceKey);
          var matches;
          if (chapter) {
            var lines = new Map();
            referenceKey.forEach(function (key) {
              (source.references[key] || []).forEach(function (line) {
                if (!lines.has(line)) lines.set(line, []);
                var verse = Number(key.split('.')[2]);
                if (lines.get(line).indexOf(verse) === -1) lines.get(line).push(verse);
              });
            });
            matches = Array.from(lines, function (entry) {
              return { line: entry[0], verses: entry[1] };
            }).sort(function (a, b) { return a.line - b.line; });
          } else {
            matches = (source.references[referenceKey] || []).map(function (line) {
              return { line: line };
            });
          }
          results[index] = matches.map(function (match) {
            var line = match.line;
            var selection = context(source, line);
            return {
              collection: item.exportCollection,
              title: source.title,
              id: source.id,
              section: source.sections[selection.section].title,
              line: line,
              language: source.language || 'não indicado',
              ocr: !!source.ocr,
              emptyPages: source.ocr ? source.ocr.emptyPages : source.pdf ? source.pdf.emptyPages : [],
              text: selection.lines.map(function (index) { return source.lines[index]; }),
              collectionParam: item.exportCollectionParam,
              verses: match.verses
            };
          });
          completed++;
          progress(completed, items.length);
        } catch (error) {
          failure = new Error('Não foi possível pesquisar «' + item.title + '»: ' + error.message);
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
    if (failure) throw failure;
    return results.flat();
  }

  function format(reference, results, baseUrl, chapterMode) {
    var output = [
      'Referências reconhecidas: ' + reference,
      'Fontes: livros de estudo, Espírito de Profecia, dissertações, revistas e Escola Sabatina.',
      'A pesquisa utiliza referências explícitas indexadas; pode omitir citações não reconhecidas ou implícitas.',
      'Uma menção não é necessariamente uma explicação da referência. O texto extraído por OCR pode conter erros.',
      'Ocorrências: ' + results.length,
      ''
    ];
    if (chapterMode) {
      output.splice(3, 0, 'Menções apenas ao capítulo, sem versículo, não são indexadas.');
    }
    results.forEach(function (item, index) {
      var url = new URL('study-library.html', baseUrl);
      if (item.collectionParam) url.searchParams.set('collection', item.collectionParam);
      url.searchParams.set('studyBook', item.id);
      url.searchParams.set('sourceLine', String(item.line));
      output.push(
        '--- ' + (index + 1) + ' ---',
        'Coleção: ' + item.collection,
        'Fonte: ' + item.title,
        'Secção: ' + item.section,
        'Idioma: ' + item.language,
        'Origem: ' + url.href
      );
      if (item.verses) output.push('Versículos reconhecidos: ' + item.verses.join(', '));
      if (item.ocr) output.push('Aviso: texto obtido por OCR; pode conter erros ou omissões.');
      if (item.emptyPages.length) output.push('Páginas sem texto extraído: ' + item.emptyPages.join(', ') + '.');
      output.push('', item.text.join('\n\n'), '');
    });
    return output.join('\n');
  }

  return { collect: collect, format: format };
});
