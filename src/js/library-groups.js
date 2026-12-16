// How each library collection is split into groups and ordered. Shared by the reader (study-library.js)
// and the React catalogue (frontend/src/pages/library.tsx), so both show the same shelves.
window.LibraryGroups = (function () {
  'use strict';

  // These existing books are explicitly grouped as hymnals or songs at their source.
  var songBooks = [
    'poetry-practicapoetica-sda-church-hymnal',
    'poetry-practicapoetica-songs-of-hope-and-trust',
    'poetry-practicapoetica-song-in-the-night',
    'poetry-practicapoetica-joyful-sound-with-nature',
    'poetry-practicapoetica-awake-and-sing'
  ];

  function group(collection, items) {
    var prophecy = collection === 'prophecy';
    var sabbath = collection === 'sabbath';
    var magazine = collection === 'magazine';
    var dissertation = collection === 'dissertation';
    var literature = collection === 'literature';
    var youtube = collection === 'youtube' || collection === 'social';
    var poetry = collection === 'poetry';
    var music = collection === 'music';

    function jtlSortKey(id) {
      if (id === 'lib-en-jtlin') return 0;
      var m = /^lib-en-jtl(\d+)$/.exec(id);
      return m ? Number(m[1]) : 999;
    }

    function classifyBookGroup(item) {
      var id = item.id;
      if (dissertation) {
        var t = item.title || '';
        if (/old testament|pentateuch|genesis|exodus|leviticus|numbers|deuteronomy|joshua|judges|samuel|kings|chronicles|isaiah|jeremiah|ezekiel|daniel|psalm|proverbs|job|hebrew|torah|dead sea|ancient near/i.test(t)) {
          return 'Antigo Testamento e Línguas Bíblicas';
        }
        if (/new testament|gospel|matthew|mark|luke|john|acts|romans|corinthians|galatians|ephesians|philippians|colossians|thessalonians|timothy|hebrews|peter|revelation|apocalypse|paul|greek|jesus/i.test(t)) {
          return 'Novo Testamento e Estudos Paulinos / Apocalípticos';
        }
        if (/ellen.*white|adventist|sabbath|sanctuary|eschatolog|reformation|church history|historical/i.test(t)) {
          return 'Teologia Adventista, Santuário, Sábado e História';
        }
        if (/mission|ministry|pastoral|preaching|homiletic|leadership|family|youth|discipleship|evangelism|counseling/i.test(t)) {
          return 'Ministério, Missão, Liderança e Família';
        }
        return 'Teologia Sistemática, Ética e Hermenêutica';
      }
      if (poetry || music) return item.group || (music ? 'Músicas' : 'Poesia');
      if (literature) return (item.origin === 'Os meus livros' ? 'Os meus livros — ' : '') + (item.group || item.author || 'Outros');
      if (youtube) {
        var vy = /^(\d{4})/.exec(item.date || '');
        return vy ? vy[1] : 'Sem data';
      }
      if (sabbath) {
        var sym = /^(19\d\d|20\d\d)\b/.exec(item.title || '');
        var sy = sym ? Number(sym[1]) : 0;
        if (sy >= 2020) return '2020–2026';
        if (sy >= 2010) return '2010–2019';
        if (sy >= 2000) return '2000–2009';
        if (sy >= 1990) return '1990–1999';
        return '1980–1989';
      }
      if (magazine) {
        var ym = /\b(19\d\d|20\d\d)\b/.exec(item.title);
        var year = ym ? Number(ym[1]) : 0;
        var mag = item.magazine || 'Revistas';
        if (mag === 'Geoscience Research Institute') return 'Geoscience Research Institute';
        if (mag === 'Adventist Review') {
          return year >= 2024 ? 'Adventist Review (2024–2026)' : 'Adventist Review (2019–2023)';
        }
        if (year >= 2020) return mag + ' (2020–2025)';
        if (year >= 2010) return mag + ' (2010–2019)';
        if (year >= 2000) return mag + ' (2000–2009)';
        if (year >= 1994) return mag + ' (1994–1999)';
        if (!year) return mag;
        var decade = year - year % 10;  // older archives (GC Archives, 1850 onwards): one group per decade
        return mag + ' (' + decade + '–' + (decade + 9) + ')';
      }
      if (prophecy) {
        if (/^egw-en-\d*mr|^egw-en-mr/.test(id)) return 'Inglês — Manuscript Releases (MR)';
        if (/^egw-sda-bible-commentary|^egw-en-\d*a?bc$/.test(id)) return 'Inglês — Comentário Bíblico (SDA BC EGW)';
        if (/^egw-en-(?:t\d+|ph\d+|spt)/.test(id)) return 'Inglês — Testimonies, Pamphlets & Special Testimonies';
        if (/^egw-(?:the-spirit-of-prophecy|spiritual-gifts|from-|the-great-controversy-1888)|^egw-en-(?:1911gc|1888)/.test(id)) {
          return 'Inglês — Série Conflito, Spirit of Prophecy & Spiritual Gifts';
        }
        if (/^egw-en-(?:yi|aucr|becho|advocate|augleaner|bulletin|canvasser|caterer|centraladvance|collegerecord|echoes|educationalmessenger|gazette|gleaner|messenger|minnworker|missworker|nebrep|nirec|npugleaner|nureaper|outlook|sfecho|stj|visitor|wimessenger|wmherald)/.test(id)) {
          return 'Inglês — Periódicos e Artigos';
        }
        if (/^egw-en-|^egw-a-call-|^egw-a-sketch-|^egw-a-solemn-|^egw-an-appeal-|^egw-christian-|^egw-colporteur-|^egw-confrontation$|^egw-counsels-|^egw-darkness-|^egw-gospel-workers|^egw-healthful-|^egw-heaven$|^egw-help-|^egw-historical-|^egw-life-sketches|^egw-manual-|^egw-ministry-|^egw-pastoral-|^egw-peters-|^egw-prayer$|^egw-sketches-|^egw-special-|^egw-supplement-|^egw-testimonies-|^egw-testimony-|^egw-the-|^egw-desire-of-ages$/.test(id)) {
          return 'Inglês — Outras Obras de Ellen G. White';
        }
        if (/^egw-(?:patriarcas|profetas|o-desejado|atos|grande-conflito|caminho-a-cristo|o-maior-discurso|parabolas|historia-da-redencao|eventos-finais|primeiros-escritos)/.test(id)) {
          return 'Português — Série Conflito dos Séculos e Principais';
        }
        if (/^egw-(?:testemunhos|mensagens-escolhidas|mente-carater)/.test(id)) {
          return 'Português — Testemunhos e Mensagens';
        }
        if (/^egw-(?:cristo-triunfante|e-recebereis|este-dia|exaltai|filhos-e-filhas|foi-por-voce|jesus-meu-modelo|maranata|minha-consagracao|nossa-alta|o-cuidado|olhando-para|para-conhece|refletindo|vidas-que-falam|a-fe-pela-qual|a-maravilhosa|nos-lugares)/.test(id)) {
          return 'Português — Devocionais';
        }
        return 'Português — Família, Saúde, Educação e Serviço';
      }
      if (/^fm-planbook-|^resource-book-|divorce|marriage|love-and-respect|created-for-connection|smart-love/.test(id)) {
        return 'Família, Casamento e Ministérios da Família';
      }
      if (/^lib-en-jtl/.test(id)) return 'Série My Journey to Life (29 lições)';
      if (/^lib-en-.*-sg$/.test(id)) return 'Guias de Estudo (EGW Estate)';
      if (/^lib-en-(?:\d+bio|fbom|hop|how|hrsc|ltjmb|bhotv|log|ceesdah|atjejw|ijhk|hpegww|rwoi|egw|wdegwb|wbegw|pborwew|swhite|erow)/.test(id)) {
        return 'Biografias e História da Igreja';
      }
      if (/^lib-en-/.test(id)) return 'Outros Autores e Documentos';
      return 'Estudo Bíblico, Teologia e Vida Cristã';
    }

    var groupOrder = [];
    var groups = Object.create(null);
    items.forEach(function (item) {
      var label = classifyBookGroup(item);
      if (!groups[label]) {
        groups[label] = [];
        groupOrder.push(label);
      }
      groups[label].push(item);
    });
    if (prophecy) {
      var preferred = [
        'Português — Série Conflito dos Séculos e Principais',
        'Português — Testemunhos e Mensagens',
        'Português — Devocionais',
        'Português — Família, Saúde, Educação e Serviço',
        'Inglês — Série Conflito, Spirit of Prophecy & Spiritual Gifts',
        'Inglês — Comentário Bíblico (SDA BC EGW)',
        'Inglês — Manuscript Releases (MR)',
        'Inglês — Testimonies, Pamphlets & Special Testimonies',
        'Inglês — Periódicos e Artigos',
        'Inglês — Outras Obras de Ellen G. White'
      ];
      groupOrder.sort(function (a, b) {
        var ia = preferred.indexOf(a);
        var ib = preferred.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    } else if (youtube || sabbath) {
      groupOrder.sort(function (a, b) { return b.localeCompare(a); });
    } else if (poetry || music) {
      groupOrder.sort(function (a, b) { return a.localeCompare(b, 'pt'); });
    } else if (!magazine) {
      var genPreferred = [
        'Estudo Bíblico, Teologia e Vida Cristã',
        'Família, Casamento e Ministérios da Família',
        'Série My Journey to Life (29 lições)',
        'Guias de Estudo (EGW Estate)',
        'Biografias e História da Igreja',
        'Outros Autores e Documentos'
      ];
      groupOrder.sort(function (a, b) {
        var ia = genPreferred.indexOf(a);
        var ib = genPreferred.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    }
    return groupOrder.map(function (label) {
      var list = groups[label];
      if (label === 'Série My Journey to Life (29 lições)') {
        list.sort(function (a, b) { return jtlSortKey(a.id) - jtlSortKey(b.id); });
      } else if (youtube) {
        list.sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
      } else if (magazine || sabbath) {
        list.sort(function (a, b) { return b.title.localeCompare(a.title, 'en'); });
      } else {
        list.sort(function (a, b) { return a.title.localeCompare(b.title, 'pt'); });
      }
      return { label: label, items: list };
    });
  }

  return { group: group, songBooks: songBooks };
})();
