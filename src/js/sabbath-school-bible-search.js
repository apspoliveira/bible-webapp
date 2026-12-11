// Finds Bible verses for any piece of lesson prose (escola-sabatina.html).
//
// Three signals, all local:
//  1. content: BM25 full-text search over the whole Portuguese Bible
//     (BIBLE_PT), with accent folding, stop words and a light Portuguese
//     stemmer, so "profetas", "profecia" and "profetizou" meet;
//  2. TSK: cross references of the verses the paragraph itself cites;
//  3. dictionary: references inside the Easton (PT) entries of the people,
//     places and ideas the paragraph mentions.
// Candidates from 2 and 3 are re-ranked by their similarity to the paragraph,
// so only the ones that really speak to its content rise to the top.
// fuse() then merges that ranking with the server's two extra lists
// (meaning, verses cited together in the library: verse_embeddings.py).
//
// Pure functions over the data passed in, so it runs in Node tests too.
window.SabbathBibleSearch = (function () {
  'use strict';

  var STOP = {};
  ('a o e as os um uma uns umas de do da dos das d em no na nos nas num numa ao aos à às a por pelo pela ' +
    'pelos pelas para pra com sem sob sobre entre ate desde contra que se nao sim ja mais menos muito muita ' +
    'muitos muitas pouco pouca tao tanto tanta tambem so apenas ainda ou nem mas porem contudo todavia pois ' +
    'porque porquanto como quando onde enquanto quanto quanta qual quais quem cujo cuja isto isso aquilo este ' +
    'esta estes estas esse essa esses essas aquele aquela aqueles aquelas eu tu ele ela nos vos eles elas me te ' +
    'lhe lhes mim ti si comigo contigo consigo conosco convosco meu minha meus minhas teu tua teus tuas seu sua ' +
    'seus suas nosso nossa nossos nossas vosso vossa vossos vossas o lo la los las ser sou es foi fui foram era ' +
    'eram sera serao seja sejam fosse fossem sido sendo estar esta estao estava estavam estive esteve estiveram ' +
    'ter tem tinha tinham teve tiveram tido tendo haver ha havia houve havera fazer faz fez feito ir vai foi ' +
    'vem veio dizer diz disse disseram todo toda todos todas outro outra outros outras mesmo mesma mesmos mesmas ' +
    'cada algum alguma alguns algumas nenhum nenhuma tal tais qualquer quaisquer coisa coisas vez vezes assim ' +
    'entao logo agora aqui ali la cá ca hoje sempre nunca bem mal dele dela deles delas nele nela neles nelas ' +
    'num deste desta destes destas desse dessa disso daquele daquela naquele naquela neste nesta nisso nisto ' +
    'leia ler lido pode podem podia poderia deve devem tambem sao vos ti ei eis oh ah pois ' +
    // modern connectors, auxiliaries and lesson-guide wording
    'embora atraves apos antes depois durante longo cerca acerca alem perante mediante segundo conforme ' +
    'tenha tenham tinha tivesse tivessem continua continuou continuam deixou deixar deixa dito dita ditos ' +
    'aplica aplicar aplicam pense pensar penso considere considerar reflita refletir veja ver vemos vimos ' +
    'diria dizemos digamos possa possam podemos poderiam pudesse devemos deveria deveriam precisa precisamos ' +
    'precisam forma formas modo maneira maneiras parte partes caso casos facto fato factos fatos ponto pontos ' +
    'dar deu dado dada deram dando fazendo fazem fizeram faca facam tornou tornar torna tornam tornaram ' +
    'estes nosso nossa nossas nossos ate porem sobretudo inclusive igualmente especialmente particularmente ' +
    'grande grandes maior maiores importante importantes certo certa certos certas verdade realmente ' +
    'primeiro primeira segundo segunda ultimo ultima varios varias diversos diversas numerosos numerosas ' +
    'semana licao estudo texto textos versiculo versiculos capitulo capitulos leitura sabado domingo'
  ).split(' ').forEach(function (w) { if (w) STOP[w] = 1; });

  function fold(text) {
    return String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  // Light Portuguese stemmer: plural, a few derivational and verbal endings,
  // then truncation (robust across ACF's older spelling and modern prose).
  var SUFFIXES = [
    'amente', 'mente', 'acoes', 'icoes', 'acao', 'icao', 'mentos', 'mento', 'idades', 'idade', 'ismos', 'ismo',
    'istas', 'ista', 'aram', 'eram', 'iram', 'avam', 'iam', 'ando', 'endo', 'indo', 'ados', 'adas', 'idos', 'idas',
    'ado', 'ada', 'ido', 'ida', 'ara', 'era', 'ira', 'ar', 'er', 'ir', 'oes', 'aes', 'ais', 'eis', 'es', 'os', 'as', 's'
  ];
  var MAX_STEM = 7;

  function stem(word) {
    var w = word;
    for (var i = 0; i < SUFFIXES.length; i++) {
      var s = SUFFIXES[i];
      if (w.length - s.length >= 4 && w.slice(-s.length) === s) { w = w.slice(0, -s.length); break; }
    }
    return w.length > MAX_STEM ? w.slice(0, MAX_STEM) : w;
  }

  function tokens(text) {
    var out = [];
    var words = fold(text).match(/[a-z]+/g) || [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.length < 3 || STOP[w]) continue;
      out.push(stem(w));
    }
    return out;
  }

  // ---------- index ----------

  var K1 = 1.2, B = 0.6;

  // bible: [{chapters: [[verse text]]}] (BIBLE_PT)
  function buildIndex(bible) {
    var docs = [];            // [bookIdx, chapter, verse]
    var lengths = [];
    var postings = Object.create(null); // term -> [docIdx, tf, docIdx, tf, ...]
    var total = 0;
    bible.forEach(function (book, b) {
      (book.chapters || []).forEach(function (chapter, c) {
        (chapter || []).forEach(function (text, v) {
          var doc = docs.length;
          docs.push([b, c + 1, v + 1]);
          var toks = tokens(text);
          lengths.push(toks.length);
          total += toks.length;
          var tf = Object.create(null);
          for (var i = 0; i < toks.length; i++) tf[toks[i]] = (tf[toks[i]] || 0) + 1;
          for (var t in tf) {
            var list = postings[t] || (postings[t] = []);
            list.push(doc, tf[t]);
          }
        });
      });
    });
    var byKey = Object.create(null);
    docs.forEach(function (d, i) { byKey[d.join('.')] = i; });
    return { docs: docs, lengths: lengths, postings: postings, avg: total / Math.max(1, docs.length), n: docs.length, byKey: byKey };
  }

  function idf(index, term) {
    var list = index.postings[term];
    var df = list ? list.length / 2 : 0;
    return Math.log(1 + (index.n - df + 0.5) / (df + 0.5));
  }

  // Query terms weighted by how often the passage uses them; the rarest
  // (most informative) terms kept.
  function queryTerms(index, text, max, context, background) {
    var tf = Object.create(null);
    tokens(text).forEach(function (t) { if (index.postings[t]) tf[t] = (tf[t] || 0) + 1; });
    tokens(context || '').forEach(function (t) { if (index.postings[t]) tf[t] = (tf[t] || 0) + 0.5; });
    // background (e.g. every verse the lesson day cites): only reinforces
    // words the passage itself uses, so it steers without taking over.
    var bg = Object.create(null);
    tokens(background || '').forEach(function (t) { bg[t] = 1; });
    Object.keys(tf).forEach(function (t) { if (bg[t]) tf[t] += 0.75; });
    return Object.keys(tf).map(function (t) {
      return { term: t, weight: tf[t] >= 1 ? 1 + Math.log(tf[t]) : tf[t], idf: idf(index, t) };
    }).filter(function (q) { return q.idf > 1.2; }) // drop words in >~25% of verses
      .sort(function (a, b) { return b.idf * b.weight - a.idf * a.weight; })
      .slice(0, max || 40);
  }

  function scoreDoc(index, terms, doc) {
    // single-document BM25 using the postings (for candidates from TSK/dictionary)
    var score = 0, matched = [];
    var len = index.lengths[doc];
    terms.forEach(function (q) {
      var list = index.postings[q.term];
      if (!list) return;
      for (var i = 0; i < list.length; i += 2) {
        if (list[i] === doc) {
          var tf = list[i + 1];
          score += q.weight * q.idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * len / index.avg));
          matched.push(q.term);
          break;
        }
        if (list[i] > doc) break;
      }
    });
    return { score: score, matched: matched };
  }

  // options: { cited: [[b,c,v]], context: text of the cited verses, tsk: TSK_REFS,
  //            related: [{ref:[b,c,vs,ve], why}], limit, exclude: {key:1} }
  function search(index, text, options) {
    options = options || {};
    var terms = queryTerms(index, text, 40, options.context, options.background);
    var scores = Object.create(null);   // doc -> score
    var matched = Object.create(null);  // doc -> [terms]
    terms.forEach(function (q) {
      var list = index.postings[q.term];
      for (var i = 0; i < list.length; i += 2) {
        var doc = list[i], tf = list[i + 1];
        var len = index.lengths[doc];
        scores[doc] = (scores[doc] || 0) + q.weight * q.idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * len / index.avg));
        (matched[doc] || (matched[doc] = [])).push(q.term);
      }
    });

    // Signals 2 and 3: candidates with their reasons.
    var reasons = Object.create(null);  // doc -> [reason]
    function addCandidate(b, c, v, why) {
      var doc = index.byKey[b + '.' + c + '.' + v];
      if (doc === undefined) return;
      var list = reasons[doc] || (reasons[doc] = []);
      if (list.indexOf(why) === -1) list.push(why);
      if (scores[doc] === undefined) {
        var s = scoreDoc(index, terms, doc);
        scores[doc] = s.score;
        matched[doc] = s.matched;
      }
    }
    (options.cited || []).forEach(function (r) {
      var refs = (((options.tsk || [])[r[0]] || [])[r[1] - 1] || [])[r[2] - 1] || [];
      refs.forEach(function (t) {
        for (var v = t[2]; v <= (t[3] || t[2]) && v < t[2] + 5; v++) addCandidate(t[0], t[1], v, 'tsk:' + r.join('.'));
      });
    });
    (options.related || []).forEach(function (rel) {
      var r = rel.ref;
      for (var v = r[2]; v <= (r[3] || r[2]) && v < r[2] + 5; v++) addCandidate(r[0], r[1], v, rel.why);
    });

    var exclude = options.exclude || {};
    var maxScore = 0;
    var results = Object.keys(scores).map(function (doc) {
      doc = Number(doc);
      var d = index.docs[doc];
      var why = reasons[doc] || [];
      // A cross reference or dictionary citation is strong evidence; content
      // similarity decides between candidates and finds verses nobody cited.
      var bonus = why.length ? 1 + 0.6 * Math.min(why.length, 3) : 1;
      var distinct = (matched[doc] || []).filter(function (t, i, a) { return a.indexOf(t) === i; });
      var s = scores[doc] * bonus * (distinct.length >= 2 ? 1 : 0.55);
      if (s > maxScore) maxScore = s;
      return { bookIdx: d[0], chapter: d[1], verse: d[2], score: s, matched: distinct, reasons: why };
    }).filter(function (r) {
      return !exclude[r.bookIdx + '.' + r.chapter + '.' + r.verse] && (r.matched.length >= 2 || r.reasons.length);
    }).sort(function (a, b) { return b.score - a.score; });

    // Keep one verse per neighbourhood (adjacent verses usually say the same).
    var kept = [], seen = Object.create(null);
    for (var i = 0; i < results.length && kept.length < (options.limit || 8); i++) {
      var r = results[i];
      var near = r.bookIdx + '.' + r.chapter + '.' + Math.floor(r.verse / 3);
      if (seen[near]) continue;
      seen[near] = 1;
      r.relevance = maxScore ? r.score / maxScore : 0;
      kept.push(r);
    }
    return { results: kept, terms: terms.map(function (q) { return q.term; }) };
  }

  // Long paragraphs mix several ideas: search each sentence on its own (with
  // the whole paragraph as light context) and merge, so every statement of
  // the lesson gets its own verses. Each result says which sentence it backs.
  function searchParagraph(index, text, options) {
    options = options || {};
    var sentences = String(text).split(/(?<=[.!?;:])\s+(?=[A-ZÀ-Ý“"«(])/).map(function (s) { return s.trim(); })
      .filter(function (s) { return tokens(s).length >= 3; });
    if (sentences.length <= 1) {
      var single = search(index, text, options);
      single.results.forEach(function (r) { r.sentence = sentences[0] || text; });
      return single;
    }
    var limit = options.limit || 8;
    var best = Object.create(null);
    var terms = [];
    sentences.forEach(function (sentence, i) {
      var r = search(index, sentence, {
        cited: options.cited, tsk: options.tsk, related: options.related, exclude: options.exclude,
        context: text + ' ' + (options.context || ''), background: options.background, limit: options.perSentence || 4
      });
      terms = terms.concat(r.terms);
      r.results.forEach(function (x, rank) {
        var key = x.bookIdx + '.' + x.chapter + '.' + x.verse;
        // relevance within its sentence, with a small bonus for the top hit
        var score = x.relevance + (rank === 0 ? 0.25 : 0) + 0.15 * Math.min(x.reasons.length, 2);
        var prev = best[key];
        if (!prev || score > prev.score) {
          x.sentence = sentence;
          x.sentenceIndex = i;
          x.score = score + (prev ? 0.2 : 0); // backs more than one sentence
          best[key] = x;
        } else prev.score += 0.2;
      });
    });
    var list = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.score - a.score; });
    // Make sure every sentence keeps at least its best verse, then fill up.
    var kept = [], used = Object.create(null), covered = Object.create(null);
    list.forEach(function (x) {
      if (kept.length < limit && !covered[x.sentenceIndex]) {
        covered[x.sentenceIndex] = 1;
        used[x.bookIdx + '.' + x.chapter + '.' + x.verse] = 1;
        kept.push(x);
      }
    });
    list.forEach(function (x) {
      var key = x.bookIdx + '.' + x.chapter + '.' + x.verse;
      if (kept.length < limit && !used[key]) { used[key] = 1; kept.push(x); }
    });
    kept.sort(function (a, b) { return a.sentenceIndex - b.sentenceIndex || b.score - a.score; });
    return { results: kept, terms: terms.filter(function (t, i, a) { return a.indexOf(t) === i; }) };
  }

  // Wraps the words of `text` whose stems are in `stems` with <mark>.
  function highlight(text, stems) {
    var set = Object.create(null);
    (stems || []).forEach(function (s) { set[s] = 1; });
    return String(text).split(/([A-Za-zÀ-ÿ]+)/).map(function (part, i) {
      if (i % 2 === 0) return escape(part);
      var f = fold(part);
      return f.length >= 3 && !STOP[f] && set[stem(f)] ? '<mark>' + escape(part) + '</mark>' : escape(part);
    }).join('');
  }

  function escape(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Reciprocal-rank fusion of ranked lists of verse keys ("b.c.v"):
  // lists [{weight, keys}], exclude {key: 1} (verses the paragraph cites).
  // One verse per neighbourhood, as in search(). Best first, at most `limit`.
  function fuse(lists, exclude, limit, k) {
    k = k || 10;
    exclude = exclude || {};
    var score = Object.create(null), order = [];
    lists.forEach(function (list) {
      if (!list.weight) return;
      (list.keys || []).slice(0, 50).forEach(function (key, i) {
        if (exclude[key]) return;
        if (score[key] === undefined) { score[key] = 0; order.push(key); }
        score[key] += list.weight / (k + i + 1);
      });
    });
    order.sort(function (a, b) { return score[b] - score[a]; });
    var kept = [], seen = Object.create(null);
    for (var i = 0; i < order.length && kept.length < (limit || 8); i++) {
      var n = order[i].split('.');
      var near = n[0] + '.' + n[1] + '.' + Math.floor(Number(n[2]) / 3);
      if (seen[near]) continue;
      seen[near] = 1;
      kept.push(order[i]);
    }
    return kept;
  }

  return { fold: fold, stem: stem, tokens: tokens, buildIndex: buildIndex, search: search, searchParagraph: searchParagraph, highlight: highlight, fuse: fuse };
})();
