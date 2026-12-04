window.ProphecyReferences = (function () {
  'use strict';

  var MAX_EVIDENCE_PER_REFERENCE = 5;
  var MAX_EXCERPT_LENGTH = 700;

  function sectionIndexForLine(source, line) {
    for (var index = source.sections.length - 1; index >= 0; index--) {
      if (source.sections[index].start <= line) return index;
    }
    return 0;
  }

  function isContentLine(text) {
    return text.trim() && !/^Página do PDF \d+$/.test(text) &&
      text !== '[Sem texto extraível nesta página.]' &&
      text !== '[Sem texto reconhecido nesta captura.]';
  }

  function contextLines(source, line) {
    var sectionIndex = sectionIndexForLine(source, line);
    var sectionStart = source.sections[sectionIndex].start;
    var nextSection = source.sections[sectionIndex + 1];
    var sectionEnd = nextSection ? nextSection.start : source.lines.length;
    var indices = [line];

    [-1, 1].forEach(function (direction) {
      var found = 0;
      for (var index = line + direction;
           direction < 0 ? index >= sectionStart : index < sectionEnd;
           index += direction) {
        if (!isContentLine(source.lines[index])) continue;
        indices.push(index);
        found++;
        if (found === 3) break;
      }
    });

    return indices.sort(function (a, b) { return a - b; });
  }

  function prepareSource(source) {
    var lineReferences = Object.create(null);
    Object.keys(source.references).forEach(function (referenceKey) {
      if (!/^\d+\.\d+\.\d+$/.test(referenceKey)) {
        throw new Error('Índice bíblico inválido no livro «' + source.title + '».');
      }
      var lines = source.references[referenceKey];
      if (!Array.isArray(lines)) {
        throw new Error('Índice de linhas inválido no livro «' + source.title + '».');
      }
      lines.forEach(function (line) {
        if (!Number.isInteger(line) || line < 0 || line >= source.lines.length) {
          throw new Error('Linha inválida no índice do livro «' + source.title + '».');
        }
        if (!lineReferences[line]) lineReferences[line] = [];
        lineReferences[line].push(referenceKey);
      });
    });
    return { source: source, lineReferences: lineReferences };
  }

  function collect(startNodes, maxDepth, totalLimit, sources, formatReference) {
    var preparedSources = sources.map(prepareSource);
    var queue = startNodes.map(function (node) {
      return { bookIdx: node.bookIdx, chapter: node.chapter, verse: node.verse, depth: 0 };
    });
    var queuedDepth = Object.create(null);
    var startReferences = Object.create(null);
    var referencesByKey = Object.create(null);
    var evidenceByReference = Object.create(null);
    var references = [];
    var cursor = 0;
    var maxDepthReached = 0;
    var truncated = false;

    function verseKey(bookIdx, chapter, verse) {
      return bookIdx + '.' + chapter + '.' + verse;
    }

    startNodes.forEach(function (node) {
      var key = verseKey(node.bookIdx, node.chapter, node.verse);
      queuedDepth[key] = 0;
      startReferences[key] = true;
    });

    while (!truncated && cursor < queue.length) {
      var sourceNode = queue[cursor++];
      if (sourceNode.depth >= maxDepth) continue;
      var sourceKey = verseKey(sourceNode.bookIdx, sourceNode.chapter, sourceNode.verse);
      var sourceReference = formatReference(
        sourceNode.bookIdx, sourceNode.chapter, sourceNode.verse, sourceNode.verse
      );
      var nextDepth = sourceNode.depth + 1;

      preparedSources.forEach(function (prepared) {
        if (truncated) return;
        var book = prepared.source;
        (book.references[sourceKey] || []).forEach(function (sourceLine) {
          if (truncated) return;
          var nearbyLines = contextLines(book, sourceLine);
          var excerpt = nearbyLines.map(function (line) {
            return book.lines[line].trim();
          }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
          if (excerpt.length > MAX_EXCERPT_LENGTH) {
            excerpt = excerpt.slice(0, MAX_EXCERPT_LENGTH - 1).trimEnd() + '…';
          }
          var section = book.sections[sectionIndexForLine(book, sourceLine)];

          nearbyLines.forEach(function (contextLine) {
            if (truncated) return;
            (prepared.lineReferences[contextLine] || []).forEach(function (targetKey) {
              if (truncated || targetKey === sourceKey || startReferences[targetKey]) return;
              var parts = targetKey.split('.').map(Number);
              var targetReference = formatReference(parts[0], parts[1], parts[2], parts[2]);
              var item = referencesByKey[targetKey];
              if (!item) {
                if (references.length >= totalLimit) {
                  truncated = true;
                  return;
                }
                item = {
                  reference: targetReference,
                  bookIdx: parts[0],
                  chapter: parts[1],
                  verseStart: parts[2],
                  verseEnd: parts[2],
                  depth: nextDepth,
                  sources: [],
                  evidence: [],
                  evidenceCount: 0
                };
                referencesByKey[targetKey] = item;
                evidenceByReference[targetKey] = Object.create(null);
                references.push(item);
              } else if (nextDepth < item.depth) {
                item.depth = nextDepth;
              }

              if (item.sources.indexOf(sourceReference) === -1) item.sources.push(sourceReference);
              var evidenceKey = book.id + ':' + sourceLine + ':' + contextLine;
              if (!evidenceByReference[targetKey][evidenceKey]) {
                evidenceByReference[targetKey][evidenceKey] = true;
                item.evidenceCount++;
                if (item.evidence.length < MAX_EVIDENCE_PER_REFERENCE) {
                  item.evidence.push({
                    bookId: book.id,
                    bookTitle: book.title,
                    sectionTitle: section ? section.title : 'Secção',
                    line: sourceLine,
                    excerpt: excerpt
                  });
                }
              }
              if (nextDepth > maxDepthReached) maxDepthReached = nextDepth;

              if (nextDepth < maxDepth &&
                  nextDepth < (queuedDepth[targetKey] === undefined ? Infinity : queuedDepth[targetKey])) {
                queuedDepth[targetKey] = nextDepth;
                queue.push({ bookIdx: parts[0], chapter: parts[1], verse: parts[2], depth: nextDepth });
              }
            });
          });
        });
      });
    }

    return {
      references: references,
      maxDepthReached: maxDepthReached,
      truncated: truncated
    };
  }

  return { collect: collect };
})();
