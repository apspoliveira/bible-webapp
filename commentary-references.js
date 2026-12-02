window.CommentaryReferences = (function () {
  'use strict';

  function linkifyContext(text, bookIdx, chapterNumber) {
    var pattern = /\b(?:vv?\.|vs\.|verses?\s+|ch\.)\s*(\d+)(?::(\d+))?(?:\s*[-–]\s*(\d+))?/gi;
    var output = '', last = 0, match;
    while ((match = pattern.exec(text))) {
      output += window.BibleRefs.linkify(text.slice(last, match.index));
      var isChapter = /^ch\./i.test(match[0]);
      var chapter = isChapter ? Number(match[1]) : chapterNumber;
      var verse = isChapter ? Number(match[2]) : Number(match[1]);
      if (!verse) {
        output += window.BibleRefs.linkify(match[0]);
      } else {
        output += window.BibleRefs.link(bookIdx, chapter, verse, Number(match[3]) || verse, match[0]);
      }
      last = pattern.lastIndex;
    }
    return output + window.BibleRefs.linkify(text.slice(last));
  }

  function extract(text, bookIdx, chapterNumber) {
    var linked = linkifyContext(text, bookIdx, chapterNumber);
    var references = [];
    var seen = Object.create(null);
    var pattern = /data-ref="(\d+)\.(\d+)\.(\d+)\.(\d+)"/g;
    var match;
    while ((match = pattern.exec(linked))) {
      var reference = match[1] + '.' + match[2] + '.' + match[3] + '.' + match[4];
      if (seen[reference]) continue;
      seen[reference] = true;
      references.push(match.slice(1).map(Number));
    }
    return references;
  }

  // isValidTarget(bookIdx, chapter, verseStart, verseEnd), optional: rejects
  // references that do not exist in the Bible. A "vs. 18–32" in the Romans 2:1
  // note means Romans 1, but is read in the current chapter as Romans 2:18-32,
  // which has no verses 30-32.
  function collect(startNodes, maxDepth, totalLimit, loadParagraphs, formatReference, isValidTarget) {
    return new Promise(function (resolve, reject) {
      var queue = startNodes.map(function (node) {
        return { bookIdx: node.bookIdx, chapter: node.chapter, verse: node.verse, depth: 0 };
      });
      var queuedDepth = Object.create(null);
      var startReferences = Object.create(null);
      var referencesByKey = Object.create(null);
      var references = [];
      var cursor = 0;
      var maxDepthReached = 0;
      var truncated = false;

      startNodes.forEach(function (node) {
        queuedDepth[node.bookIdx + ':' + node.chapter + ':' + node.verse] = 0;
        startReferences[formatReference(node.bookIdx, node.chapter, node.verse, node.verse)] = true;
      });

      function processNext() {
        if (truncated || cursor >= queue.length) {
          resolve({
            references: references,
            maxDepthReached: maxDepthReached,
            truncated: truncated
          });
          return;
        }
        var source = queue[cursor++];
        if (source.depth >= maxDepth) {
          processNext();
          return;
        }
        loadParagraphs(source).then(function (paragraphs) {
          var sourceReference = formatReference(source.bookIdx, source.chapter, source.verse, source.verse);
          (paragraphs || []).forEach(function (paragraph) {
            if (truncated) return;
            extract(paragraph, source.bookIdx, source.chapter).forEach(function (target) {
              if (truncated) return;
              if (isValidTarget && !isValidTarget(target[0], target[1], target[2], target[3])) return;
              var reference = formatReference(target[0], target[1], target[2], target[3]);
              if (startReferences[reference]) return;
              var key = target.join('.');
              var nextDepth = source.depth + 1;
              var item = referencesByKey[key];
              if (!item) {
                if (references.length >= totalLimit) {
                  truncated = true;
                  return;
                }
                item = {
                  reference: reference,
                  bookIdx: target[0],
                  chapter: target[1],
                  verseStart: target[2],
                  verseEnd: target[3],
                  depth: nextDepth,
                  sources: []
                };
                referencesByKey[key] = item;
                references.push(item);
              } else if (nextDepth < item.depth) {
                item.depth = nextDepth;
              }
              if (item.sources.indexOf(sourceReference) === -1) item.sources.push(sourceReference);
              if (nextDepth > maxDepthReached) maxDepthReached = nextDepth;

              if (nextDepth < maxDepth) {
                for (var verse = target[2]; verse <= target[3]; verse++) {
                  var targetKey = target[0] + ':' + target[1] + ':' + verse;
                  if (nextDepth < (queuedDepth[targetKey] === undefined ? Infinity : queuedDepth[targetKey])) {
                    queuedDepth[targetKey] = nextDepth;
                    queue.push({ bookIdx: target[0], chapter: target[1], verse: verse, depth: nextDepth });
                  }
                }
              }
            });
          });
          processNext();
        }).catch(reject);
      }

      processNext();
    });
  }

  function exportReferences(crossReferences, commentaryReferences, commentaryOnly, limit) {
    var references = commentaryOnly ? commentaryReferences : crossReferences;
    var seen = Object.create(null);
    var uniqueReferences = references.filter(function (item) {
      if (seen[item.reference]) return false;
      seen[item.reference] = true;
      return true;
    });
    if (limit !== undefined && limit !== null) uniqueReferences = uniqueReferences.slice(0, limit);
    // One verse per line: "João 3:16-18" becomes three lines, so pasting into
    // free practice gives one reference per verse. Repeated verses are dropped.
    var seenVerses = Object.create(null);
    var lines = [];
    uniqueReferences.forEach(function (item) {
      expandRange(item.reference).forEach(function (line) {
        if (seenVerses[line]) return;
        seenVerses[line] = true;
        lines.push(line);
      });
    });
    return lines.join('\n');
  }

  // "Livro 3:16-18" (or "3:16–18") -> ["Livro 3:16", "Livro 3:17", "Livro 3:18"].
  // Anything that isn't a same-chapter range is returned unchanged.
  function expandRange(reference) {
    var match = /^(.*\s)(\d+):(\d+)\s*[-–]\s*(\d+)$/.exec(String(reference).trim());
    if (!match) return [reference];
    var start = Number(match[3]);
    var end = Number(match[4]);
    if (!(end > start) || end - start > 200) return [reference];
    var out = [];
    for (var verse = start; verse <= end; verse++) {
      out.push(match[1] + match[2] + ':' + verse);
    }
    return out;
  }

  function sortReferences(references, strategy) {
    function canonical(a, b) {
      return a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verseStart - b.verseStart;
    }
    return references.sort(function (a, b) {
      if (strategy === 'canonical') return canonical(a, b);
      if (strategy === 'closest') {
        return a.depth - b.depth || b.weightedScore - a.weightedScore || canonical(a, b);
      }
      if (strategy === 'incoming') {
        return b.incomingCount - a.incomingCount || b.weightedScore - a.weightedScore || canonical(a, b);
      }
      return b.weightedScore - a.weightedScore || a.depth - b.depth || canonical(a, b);
    });
  }

  return {
    linkifyContext: linkifyContext,
    extract: extract,
    collect: collect,
    exportReferences: exportReferences,
    expandRange: expandRange,
    sortReferences: sortReferences
  };
})();
