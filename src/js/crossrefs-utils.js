window.CrossrefsUtils = (function () {
  'use strict';

  var STOP_WORDS = Object.create(null);
  ('a as o os um uma uns umas ao aos ' +
    'de do da dos das em no na nos nas ' +
    'dum duma duns dumas num numa nuns numas ' +
    'pelo pela pelos pelas por para com ' +
    'entre sobre sob desde ate perante apos ante contra sem ' +
    'e ou mas nem que se como pois porque portanto porem todavia contudo ' +
    'eu tu ele ela nos vos eles elas me te lhe lhes mim ti si consigo ' +
    'meu minha meus minhas teu tua teus tuas seu sua seus suas ' +
    'nosso nossa nossos nossas vosso vossa vossos vossas ' +
    'este esta estes estas esse essa esses essas aquele aquela aqueles aquelas ' +
    'isto isso aquilo qual quais cujo cuja cujos cujas quem onde quando ' +
    'nao sim ja mais muito muita muitos muitas tambem ainda assim entao ' +
    'ser sao era eram foi foram seja sejam estar esta estao estava estavam ' +
    'ter tem temos tinham haver ha havia').split(/\s+/).forEach(function (word) {
    if (word) STOP_WORDS[word] = true;
  });

  var SYNONYM_GROUPS = [
    ['deus', 'criador', 'altissimo', 'onipotente', 'todo-poderoso', 'jeova', 'eterno'],
    ['senhor', 'mestre', 'soberano'],
    ['cristo', 'messias', 'ungido', 'salvador', 'redentor', 'cordeiro'],
    ['espirito', 'consolador', 'paracleto'],
    ['amor', 'amar', 'amado', 'amada', 'caridade', 'afeicao', 'benevolencia', 'ternura'],
    ['paz', 'serenidade', 'tranquilidade', 'descanso', 'repouso', 'calma', 'sossego', 'harmonia'],
    ['alegria', 'alegre', 'alegrar', 'regozijo', 'regozijar', 'jubilo', 'jubilar', 'gozo', 'exultar', 'exultacao', 'felicidade', 'contentamento'],
    ['tristeza', 'triste', 'angustia', 'afligir', 'aflicao', 'lamento', 'lamentar', 'choro', 'chorar', 'pranto', 'dor', 'sofrimento', 'desgosto'],
    ['misericordia', 'misericordioso', 'compaixao', 'compadecer', 'piedade', 'piedoso', 'clemencia', 'bondade', 'benignidade', 'graca', 'favor'],
    ['justica', 'justo', 'retidao', 'reto', 'equidade', 'integridade', 'integro', 'imparcialidade'],
    ['pecado', 'pecar', 'pecador', 'iniquidade', 'transgressao', 'transgredir', 'culpa', 'delito', 'maldade', 'injustica', 'impiedade', 'perversidade', 'erro'],
    ['santo', 'santidade', 'santificar', 'sagrado', 'puro', 'pureza', 'purificar', 'limpo', 'limpar', 'imaculado', 'irrepreensivel'],
    ['fe', 'crer', 'crenca', 'confianca', 'confiar', 'fidelidade', 'fiel', 'certeza', 'conviccao'],
    ['esperanca', 'esperar', 'aguardar', 'expectativa'],
    ['sabedoria', 'sabio', 'entendimento', 'entender', 'conhecimento', 'conhecer', 'saber', 'discernimento', 'discernir', 'prudencia', 'prudente', 'inteligencia', 'ciencia', 'compreender', 'compreensao'],
    ['loucura', 'louco', 'insensato', 'insensatez', 'tolo', 'tolice', 'necio', 'estulticia'],
    ['verdade', 'verdadeiro', 'veracidade', 'sinceridade', 'sincero', 'honestidade'],
    ['mentira', 'mentir', 'mentiroso', 'engano', 'enganar', 'falsidade', 'falso', 'fraude', 'dolo'],
    ['luz', 'claridade', 'resplendor', 'brilho', 'brilhar', 'resplandecer', 'alumiar', 'iluminar', 'lampada', 'candeia'],
    ['trevas', 'escuridao', 'escuro', 'sombra', 'noite', 'caligem'],
    ['caminho', 'vereda', 'senda', 'estrada', 'via', 'trilha', 'rumo', 'direcao'],
    ['andar', 'caminhar', 'marchar', 'percorrer', 'seguir', 'trilhar'],
    ['salvacao', 'salvar', 'salvo', 'livrar', 'livramento', 'libertar', 'libertacao', 'resgatar', 'resgate', 'redimir', 'redencao'],
    ['refugio', 'abrigo', 'amparo', 'protecao', 'proteger', 'guardar', 'guarda', 'defesa', 'defender', 'escudo', 'fortaleza', 'rocha', 'baluarte', 'asilo', 'socorro', 'socorrer', 'auxilio', 'auxiliar', 'ajuda', 'ajudar'],
    ['forca', 'forte', 'poder', 'poderoso', 'vigor', 'potencia', 'autoridade', 'dominio', 'valentia', 'coragem', 'animo'],
    ['medo', 'temor', 'temer', 'pavor', 'espanto', 'espantar', 'assombro', 'terror', 'receio', 'recear', 'acovardar'],
    ['vida', 'viver', 'vivo', 'vivente', 'existencia', 'alento', 'folego'],
    ['morte', 'morrer', 'morto', 'falecer', 'perecer', 'extincao', 'sepultura', 'tumulo', 'cova'],
    ['coracao', 'alma', 'mente', 'entranhas', 'peito', 'interior', 'pensamento', 'pensar', 'intencao'],
    ['palavra', 'palavras', 'discurso', 'fala', 'mensagem', 'voz', 'dizer', 'falar', 'proclamar', 'anunciar', 'declarar', 'pregar', 'ensinar', 'instruir'],
    ['ouvir', 'escutar', 'atender', 'ouvido', 'ouvidos'],
    ['ver', 'olhar', 'contemplar', 'observar', 'mirar', 'enxergar', 'avistar', 'visao'],
    ['lei', 'mandamento', 'mandamentos', 'preceito', 'preceitos', 'estatuto', 'estatutos', 'ordenanca', 'decreto', 'regra', 'testemunho'],
    ['obedecer', 'obediencia', 'obediente', 'cumprir', 'sujeitar', 'submeter'],
    ['desobedecer', 'desobediencia', 'rebeldia', 'rebelde', 'rebelar', 'insubmissao'],
    ['humilde', 'humildade', 'humilhar', 'manso', 'mansidao', 'modesto', 'modestia', 'abatido'],
    ['soberba', 'soberbo', 'orgulho', 'orgulhoso', 'altivez', 'altivo', 'arrogancia', 'arrogante', 'vaidade'],
    ['gloria', 'glorificar', 'majestade', 'honra', 'honrar', 'esplendor', 'louvor', 'louvar', 'exaltar', 'exaltacao', 'engrandecer', 'bendizer', 'adorar', 'adoracao', 'culto'],
    ['oracao', 'orar', 'suplica', 'suplicar', 'rogar', 'rogo', 'clamor', 'clamar', 'pedir', 'peticao', 'interceder', 'intercessao', 'invocar'],
    ['casa', 'habitacao', 'morada', 'lar', 'tenda', 'tabernaculo', 'templo', 'santuario'],
    ['rei', 'monarca', 'principe', 'governador', 'chefe'],
    ['reino', 'reinado', 'reinar', 'trono', 'imperio', 'senhorio', 'governo'],
    ['povo', 'nacao', 'nacoes', 'gente', 'gentes', 'multidao', 'tribo', 'familia', 'congregacao', 'assembleia', 'igreja'],
    ['servo', 'serva', 'servos', 'escravo', 'ministro', 'obreiro', 'discipulo', 'seguidor'],
    ['irmao', 'irmaos', 'proximo', 'companheiro', 'amigo', 'vizinho'],
    ['inimigo', 'inimigos', 'adversario', 'adversarios', 'opositor', 'perseguidor', 'contrario'],
    ['ira', 'irar', 'colera', 'furor', 'furia', 'indignacao', 'indignar', 'raiva', 'sanha', 'zelo'],
    ['bencao', 'abencoar', 'bendito', 'ditoso', 'bem-aventurado', 'feliz', 'prosperar', 'prosperidade'],
    ['juizo', 'julgar', 'julgamento', 'condenacao', 'condenar', 'castigo', 'castigar', 'punicao', 'punir', 'vinganca', 'vingar', 'disciplina', 'corrigir', 'correcao'],
    ['arrependimento', 'arrepender', 'converter', 'conversao', 'voltar', 'retornar'],
    ['perdao', 'perdoar', 'remissao', 'remir', 'absolver', 'apagar'],
    ['criar', 'criacao', 'formar', 'edificar', 'construir', 'obra', 'obras', 'feitos', 'maravilhas', 'prodigios', 'sinais'],
    ['agua', 'aguas', 'rio', 'rios', 'fonte', 'manancial', 'ribeiro', 'torrente', 'chuva', 'orvalho'],
    ['pao', 'alimento', 'comida', 'mantimento', 'sustento', 'manjar', 'ceia', 'banquete'],
    ['fruto', 'frutos', 'colheita', 'seara', 'semeadura', 'semear', 'plantar', 'colher'],
    ['eternidade', 'perpetuo', 'sempiterno', 'continuo'],
    ['novo', 'nova', 'novos', 'novas', 'renovar', 'renovacao', 'regenerar', 'restaurar', 'restauracao'],
    ['terra', 'mundo', 'chao', 'solo', 'orbe', 'universo'],
    ['ceu', 'ceus', 'firmamento', 'paraiso', 'alturas'],
    ['fogo', 'chama', 'labareda', 'brasa', 'fornalha', 'incendio'],
    ['vento', 'sopro', 'brisa', 'tempestade', 'tormenta', 'furacao'],
    ['pastor', 'apascentar', 'guiar', 'conduzir', 'rebanho', 'ovelha', 'ovelhas'],
    ['rico', 'riqueza', 'riquezas', 'tesouro', 'tesouros', 'bens', 'abundancia', 'fartura'],
    ['pobre', 'pobres', 'pobreza', 'necessitado', 'mendigo', 'indigente', 'miseravel', 'aflito', 'oprimido'],
    ['guerra', 'batalha', 'combate', 'luta', 'peleja', 'pelejar', 'lutar', 'combater'],
    ['vitoria', 'vencer', 'vencedor', 'triunfo', 'triunfar', 'conquistar', 'prevalecer'],
    ['alianca', 'pacto', 'concerto', 'testamento', 'promessa', 'prometer', 'juramento', 'jurar'],
    ['dar', 'conceder', 'entregar', 'oferecer', 'doar', 'derramar', 'repartir', 'dom', 'dadiva', 'presente'],
    ['receber', 'aceitar', 'acolher', 'tomar', 'alcancar', 'obter', 'herdar', 'heranca'],
    ['buscar', 'procurar', 'investigar', 'inquirir', 'perseguir'],
    ['achar', 'encontrar', 'descobrir', 'deparar'],
    ['faltar', 'falta', 'carecer', 'necessitar', 'necessidade', 'privacao'],
    ['bom', 'boa', 'bons', 'boas', 'benigno', 'excelente', 'agradavel', 'virtuoso'],
    ['mau', 'ma', 'maus', 'mas', 'maligno', 'ruin', 'perverso', 'inicuo', 'vil'],
    ['grande', 'grandioso', 'magnifico', 'imenso', 'vasto', 'elevado', 'sublime'],
    ['pequeno', 'pequenos', 'pequenino', 'menor', 'infimo', 'diminuto']
  ];

  var SYNONYM_MAP = Object.create(null);
  SYNONYM_GROUPS.forEach(function (group, groupIdx) {
    group.forEach(function (word) {
      if (!SYNONYM_MAP[word]) SYNONYM_MAP[word] = [];
      SYNONYM_MAP[word].push(groupIdx);
    });
  });

  function stripAccents(text) {
    return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function stripPunct(word) {
    return String(word || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  }

  function normalizeToken(word) {
    return stripAccents(stripPunct(word)).toLocaleLowerCase('pt').trim();
  }

  function isStopWord(normalizedWord) {
    return !normalizedWord || !!STOP_WORDS[normalizedWord];
  }

  function extractContentWords(text) {
    var tokens = String(text || '').split(/\s+/);
    var result = [];
    for (var i = 0; i < tokens.length; i++) {
      var normalized = normalizeToken(tokens[i]);
      if (normalized && !STOP_WORDS[normalized]) {
        result.push(normalized);
      }
    }
    return result;
  }

  function countContentWords(text) {
    return extractContentWords(text).length;
  }

  var STRONG_STOP_WORDS = Object.create(null);
  ('H853 H5921 H413 H834 H3605 H3808 H3588 H1961 H1931 H4480 H2088 H5704 H854 ' +
    'H428 H595 H589 H859 H1992 H3651 H4100 H369 H408 H518 H1571 H310 H996 H8478 H5973 ' +
    'H9030 H9031 H9032 H9033 H9036 H9038 ' +
    'G3588 G2532 G846 G4771 G1161 G1722 G1510 G2076 G2258 G1511 G2071 G3165 G1519 ' +
    'G3756 G3739 G3778 G3754 G3956 G3361 G1063 G1537 G1909 G1473 G4314 G1223 G575 ' +
    'G2443 G235 G5101 G5100 G2596 G3326 G5259 G4012 G3767 G1487 G1437 G5613 G2228 ' +
    'G3761 G3779 G5119 G3568 G1565 G1438 G2249 G5210 G3753 G3752').split(/\s+/).forEach(function (code) {
    if (code) STRONG_STOP_WORDS[code] = true;
  });

  var DEFAULT_WEIGHTS = {
    coloredWord: 1,
    divineTerm: 1,
    synonym: 1,
    strong: 1,
    incoming: 1
  };

  function normalizeWeights(weights) {
    var w = weights || {};
    function num(val, fallback) {
      var parsed = Number(val);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
    }
    return {
      coloredWord: num(w.coloredWord, DEFAULT_WEIGHTS.coloredWord),
      divineTerm: num(w.divineTerm, DEFAULT_WEIGHTS.divineTerm),
      synonym: num(w.synonym, DEFAULT_WEIGHTS.synonym),
      strong: num(w.strong, DEFAULT_WEIGHTS.strong),
      incoming: num(w.incoming, DEFAULT_WEIGHTS.incoming)
    };
  }

  function isStrongStopWord(code) {
    return !code || !!STRONG_STOP_WORDS[code];
  }

  function getVerseStrongs(bookIdx, chapter, verse, strongSources) {
    var sources = strongSources || {};
    var codes = [];
    var seen = Object.create(null);
    function addFrom(arr) {
      if (!Array.isArray(arr)) return;
      var book = arr[bookIdx];
      var ch = book && book[chapter - 1];
      var list = ch && ch[verse - 1];
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var code = list[i];
        if (code && !STRONG_STOP_WORDS[code] && !seen[code]) {
          seen[code] = true;
          codes.push(code);
        }
      }
    }
    if (bookIdx < 39) {
      addFrom(sources.hebrew);
      addFrom(sources.lxx);
    } else {
      addFrom(sources.greek);
    }
    return codes;
  }

  function buildSourceStrongSet(nodes, strongSources) {
    var set = Object.create(null);
    (nodes || []).forEach(function (node) {
      getVerseStrongs(node.bookIdx, node.chapter, node.verse, strongSources).forEach(function (code) {
        set[code] = true;
      });
    });
    return set;
  }

  function findStrongMatches(sourceStrongSet, bookIdx, chapter, verseStart, verseEnd, strongSources) {
    if (!sourceStrongSet || !Object.keys(sourceStrongSet).length) {
      return { count: 0, codes: [] };
    }
    var matched = Object.create(null);
    var codes = [];
    for (var v = verseStart; v <= verseEnd; v++) {
      var list = getVerseStrongs(bookIdx, chapter, v, strongSources);
      for (var i = 0; i < list.length; i++) {
        var code = list[i];
        if (sourceStrongSet[code] && !matched[code]) {
          matched[code] = true;
          codes.push(code);
        }
      }
    }
    return { count: codes.length, codes: codes };
  }

  function computeVerseDensity(record, weights) {
    var w = normalizeWeights(weights);
    var contentWordCount = countContentWords(record.text);
    var wordsPerPoint = contentWordCount ? 1 / contentWordCount : 0;
    var divineCount = Array.isArray(record.divineTerms) ? record.divineTerms.length : 0;
    var weightedScore = (record.coloredWords * w.coloredWord) + (divineCount * w.divineTerm);
    return {
      contentWordCount: contentWordCount,
      scorePerWord: weightedScore * wordsPerPoint,
      coloredWordsPerWord: (record.coloredWords * w.coloredWord) * wordsPerPoint,
      divineTermsPerWord: (divineCount * w.divineTerm) * wordsPerPoint
    };
  }

  function buildSourceWordSet(texts) {
    var set = Object.create(null);
    (texts || []).forEach(function (text) {
      extractContentWords(text).forEach(function (word) {
        set[word] = true;
      });
    });
    return set;
  }

  function lookupSynonymGroups(word) {
    if (!word) return null;
    if (SYNONYM_MAP[word]) return SYNONYM_MAP[word];

    var suffixes = [
      'amentos', 'amento', 'imentos', 'imento',
      'acoes', 'acao', 'icoes', 'icao',
      'ariam', 'eriam', 'iriam', 'arias', 'erias', 'irias',
      'armos', 'ermos', 'irmos', 'aremos', 'eremos', 'iremos',
      'avam', 'avas', 'avamos', 'arao', 'erao', 'irao',
      'aram', 'eram', 'iram', 'ando', 'endo', 'indo',
      'ados', 'adas', 'idos', 'idas', 'ado', 'ada', 'ido', 'ida',
      'aria', 'eria', 'iria', 'amos', 'emos', 'imos',
      'ava', 'iam', 'ara', 'era', 'ira',
      'eis', 'oes', 'aes', 'ais',
      'ou', 'ei', 'eu', 'iu', 'ia',
      'es', 'as', 'os', 'ns', 's', 'a', 'e', 'o'
    ];
    for (var i = 0; i < suffixes.length; i++) {
      var suf = suffixes[i];
      if (word.length > suf.length + 2 && word.slice(-suf.length) === suf) {
        var stem = word.slice(0, -suf.length);
        if (SYNONYM_MAP[stem]) return SYNONYM_MAP[stem];
        var verbEndings = ['ar', 'er', 'ir'];
        for (var v = 0; v < verbEndings.length; v++) {
          var inf = stem + verbEndings[v];
          if (SYNONYM_MAP[inf]) return SYNONYM_MAP[inf];
        }
      }
    }
    return null;
  }

  function findSynonymMatches(sourceWordSet, targetText) {
    var sourceWords = Object.keys(sourceWordSet || {});
    if (!sourceWords.length) return { count: 0, pairs: [] };

    var sourceGroupToWord = Object.create(null);
    sourceWords.forEach(function (word) {
      var groups = lookupSynonymGroups(word);
      if (!groups) return;
      groups.forEach(function (groupIdx) {
        if (!sourceGroupToWord[groupIdx]) sourceGroupToWord[groupIdx] = word;
      });
    });
    if (!Object.keys(sourceGroupToWord).length) return { count: 0, pairs: [] };

    var targetWords = extractContentWords(targetText);
    var matchedTargetWords = Object.create(null);
    var pairs = [];
    for (var i = 0; i < targetWords.length; i++) {
      var targetWord = targetWords[i];
      if (matchedTargetWords[targetWord] || sourceWordSet[targetWord]) continue;
      var targetGroups = lookupSynonymGroups(targetWord);
      if (!targetGroups) continue;
      for (var g = 0; g < targetGroups.length; g++) {
        var sourceWord = sourceGroupToWord[targetGroups[g]];
        if (sourceWord && sourceWord !== targetWord) {
          matchedTargetWords[targetWord] = true;
          pairs.push({ source: sourceWord, target: targetWord });
          break;
        }
      }
    }
    return { count: pairs.length, pairs: pairs };
  }

  function effectiveColoredScore(colorDensity, synonymPerWord, strongPerWord, weights) {
    if (!colorDensity) return 0;
    var w = normalizeWeights(weights);
    return colorDensity.scorePerWord +
      (synonymPerWord || 0) * w.synonym +
      (strongPerWord || 0) * w.strong;
  }

  function compareColorDensity(aDensity, bDensity, aSynonymPerWord, bSynonymPerWord, aStrongPerWord, bStrongPerWord, weights) {
    var aEffective = effectiveColoredScore(aDensity, aSynonymPerWord, aStrongPerWord, weights);
    var bEffective = effectiveColoredScore(bDensity, bSynonymPerWord, bStrongPerWord, weights);
    return bEffective - aEffective ||
      bDensity.scorePerWord - aDensity.scorePerWord ||
      bDensity.coloredWordsPerWord - aDensity.coloredWordsPerWord ||
      bDensity.divineTermsPerWord - aDensity.divineTermsPerWord;
  }

  function computeRelevanceScore(item, weights) {
    var w = normalizeWeights(weights);
    return (item.incomingCount || 0) * w.incoming +
      (item.synonymPerWord || 0) * w.synonym +
      (item.strongPerWord || 0) * w.strong;
  }

  function computeWeightedScore(item, weights) {
    return (item.colorDensity ? item.colorDensity.scorePerWord : 0) +
      computeRelevanceScore(item, weights);
  }

  function computeTargetLexicalMetrics(sourceWordSet, sourceStrongSet, bookIdx, chapter, verseStart, verseEnd, books, strongSources, weights) {
    var w = normalizeWeights(weights);
    var chapterVerses = books[bookIdx] && books[bookIdx].chapters[chapter - 1];
    var totalContentWords = 0;
    var verseTexts = [];
    if (chapterVerses) {
      for (var v = verseStart; v <= verseEnd; v++) {
        var text = chapterVerses[v - 1] || '';
        totalContentWords += countContentWords(text);
        if (text) verseTexts.push(text);
      }
    }
    var synonymMatch = w.synonym > 0
      ? findSynonymMatches(sourceWordSet, verseTexts.join(' '))
      : { count: 0, pairs: [] };
    var strongMatch = w.strong > 0
      ? findStrongMatches(sourceStrongSet, bookIdx, chapter, verseStart, verseEnd, strongSources)
      : { count: 0, codes: [] };
    var wordsPerPoint = totalContentWords ? 1 / totalContentWords : 0;
    return {
      contentWordCount: totalContentWords,
      synonymMatchCount: synonymMatch.count,
      synonymPairs: synonymMatch.pairs,
      synonymPerWord: synonymMatch.count * wordsPerPoint,
      strongMatchCount: strongMatch.count,
      strongCodes: strongMatch.codes,
      strongPerWord: strongMatch.count * wordsPerPoint
    };
  }

  var BOOK_ABBREVIATIONS = {
    gn: 0, gen: 0, ex: 1, exo: 1, lv: 2, lev: 2, nm: 3, num: 3, dt: 4, deu: 4,
    js: 5, jos: 5, jz: 6, jui: 6, rt: 7, rut: 7,
    '1sm': 8, '1sa': 8, '2sm': 9, '2sa': 9, '1rs': 10, '1re': 10, '2rs': 11, '2re': 11,
    '1cr': 12, '2cr': 13, ed: 14, esd: 14, ne: 15, nee: 15, et: 16, est: 16,
    jb: 17, sl: 18, sal: 18, pv: 19, pro: 19, ec: 20, ecl: 20, ct: 21, can: 21,
    is: 22, isa: 22, jr: 23, jer: 23, lm: 24, lam: 24, ez: 25, eze: 25, dn: 26, dan: 26,
    os: 27, ose: 27, jl: 28, joe: 28, am: 29, amo: 29, ob: 30, oba: 30, jn: 31, jon: 31,
    mq: 32, miq: 32, na: 33, nau: 33, hc: 34, hab: 34, sf: 35, sof: 35, ag: 36, age: 36,
    zc: 37, zac: 37, ml: 38, mal: 38,
    mt: 39, mat: 39, mc: 40, mar: 40, lc: 41, luc: 41, jo: 42, joa: 42, at: 43, ato: 43,
    rm: 44, rom: 44, '1co': 45, '2co': 46, gl: 47, gal: 47, ef: 48, efe: 48,
    fp: 49, fil: 49, cl: 50, col: 50, '1ts': 51, '2ts': 52, '1tm': 53, '2tm': 54,
    tt: 55, tit: 55, fm: 56, flm: 56, hb: 57, heb: 57, tg: 58, tia: 58,
    '1pe': 59, '2pe': 60, '1jo': 61, '2jo': 62, '3jo': 63, jd: 64, jud: 64, ap: 65, apo: 65
  };

  function resolveBookIndex(rawBook, books) {
    if (!Array.isArray(books) || !books.length) return -1;
    var norm = stripAccents(String(rawBook || '')).toLocaleLowerCase('pt').replace(/[\s.]+/g, '');
    if (!norm) return -1;
    var abbrIdx = BOOK_ABBREVIATIONS[norm];
    if (abbrIdx !== undefined && books[abbrIdx]) {
      return abbrIdx;
    }
    var exactIdx = -1;
    var prefixIdx = -1;
    for (var i = 0; i < books.length; i++) {
      var bookNorm = stripAccents(books[i].name).toLocaleLowerCase('pt').replace(/[\s.]+/g, '');
      if (bookNorm === norm) {
        exactIdx = i;
        break;
      }
      if (prefixIdx === -1 && bookNorm.indexOf(norm) === 0) {
        prefixIdx = i;
      }
    }
    return exactIdx !== -1 ? exactIdx : prefixIdx;
  }

  function parsePassageReference(input, books) {
    var trimmed = String(input || '').trim();
    if (!trimmed || !Array.isArray(books) || !books.length) return null;
    var match = /^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-–—]\s*(\d+)(?::(\d+))?)?)?$/.exec(trimmed);
    if (!match) return null;

    var bookIdx = resolveBookIndex(match[1], books);
    if (bookIdx < 0) return null;
    var book = books[bookIdx];
    var chapter = Number(match[2]);
    if (chapter < 1 || chapter > book.chapters.length) return null;

    if (!match[3]) {
      return {
        bookIdx: bookIdx,
        chapter: chapter,
        verse: 1,
        endChapter: chapter,
        endVerse: book.chapters[chapter - 1].length,
        wholeChapter: true
      };
    }

    var verse = Number(match[3]);
    if (verse < 1 || verse > book.chapters[chapter - 1].length) return null;
    var endChapter = chapter;
    var endVerse = verse;
    if (match[4]) {
      if (match[5]) {
        endChapter = Number(match[4]);
        endVerse = Number(match[5]);
      } else {
        endVerse = Number(match[4]);
      }
    }
    if (endChapter < chapter || endChapter > book.chapters.length) return null;
    if (endVerse < 1 || endVerse > book.chapters[endChapter - 1].length) return null;
    if (endChapter === chapter && endVerse < verse) return null;

    return {
      bookIdx: bookIdx,
      chapter: chapter,
      verse: verse,
      endChapter: endChapter,
      endVerse: endVerse,
      wholeChapter: false
    };
  }

  function parseMultiplePassages(input, books) {
    var raw = String(input || '').trim();
    if (!raw || !Array.isArray(books) || !books.length) return null;
    var parts = raw.split(/\s*[;\n]+\s*|\s*,\s*(?=(?:\d\s*)?[A-Za-zÀ-ÖØ-öø-ÿ])/).filter(Boolean);
    if (!parts.length) return null;
    var parsedList = [];
    for (var i = 0; i < parts.length; i++) {
      var parsed = parsePassageReference(parts[i], books);
      if (!parsed) return null;
      parsedList.push(parsed);
    }
    return parsedList;
  }

  function expandPassagesToNodes(passages, books) {
    var nodes = [];
    var seen = Object.create(null);
    (passages || []).forEach(function (p) {
      var book = books[p.bookIdx];
      if (!book) return;
      for (var ch = p.chapter; ch <= p.endChapter; ch++) {
        var chapterVerses = book.chapters[ch - 1];
        if (!chapterVerses) continue;
        var firstV = ch === p.chapter ? p.verse : 1;
        var lastV = ch === p.endChapter ? p.endVerse : chapterVerses.length;
        for (var v = firstV; v <= lastV; v++) {
          var key = p.bookIdx + ':' + ch + ':' + v;
          if (!seen[key]) {
            seen[key] = true;
            nodes.push({ bookIdx: p.bookIdx, chapter: ch, verse: v });
          }
        }
      }
    });
    return nodes;
  }

  return {
    STOP_WORDS: STOP_WORDS,
    STRONG_STOP_WORDS: STRONG_STOP_WORDS,
    DEFAULT_WEIGHTS: DEFAULT_WEIGHTS,
    SYNONYM_GROUPS: SYNONYM_GROUPS,
    stripAccents: stripAccents,
    normalizeToken: normalizeToken,
    normalizeWeights: normalizeWeights,
    isStopWord: isStopWord,
    isStrongStopWord: isStrongStopWord,
    extractContentWords: extractContentWords,
    countContentWords: countContentWords,
    getVerseStrongs: getVerseStrongs,
    buildSourceStrongSet: buildSourceStrongSet,
    findStrongMatches: findStrongMatches,
    computeVerseDensity: computeVerseDensity,
    buildSourceWordSet: buildSourceWordSet,
    findSynonymMatches: findSynonymMatches,
    effectiveColoredScore: effectiveColoredScore,
    compareColorDensity: compareColorDensity,
    computeRelevanceScore: computeRelevanceScore,
    computeWeightedScore: computeWeightedScore,
    computeTargetLexicalMetrics: computeTargetLexicalMetrics,
    parsePassageReference: parsePassageReference,
    parseMultiplePassages: parseMultiplePassages,
    expandPassagesToNodes: expandPassagesToNodes
  };
})();
