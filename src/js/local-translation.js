(function (root) {
  'use strict';

  var preferenceKey = 'bibleLocalTranslation.v1';
  var cacheKey = 'bibleTranslationCache.v1';
  var emailKey = 'bibleTranslationEmail.v1';
  var quotaKey = 'bibleTranslationQuotaUntil.v1';
  var CACHE_LIMIT = 1500;

  // Translations already made stay on the device, so reading the same text
  // again never spends the online service's daily allowance.
  function readCache() {
    try { return JSON.parse(localStorage.getItem(cacheKey) || '{}') || {}; } catch (e) { return {}; }
  }
  function cached(text) {
    var entry = Object.prototype.hasOwnProperty.call(readCache(), text) ? readCache()[text] : null;
    return entry && plausible(text, entry.t) ? entry.t : null;
  }

  // A translation that cannot be right: empty, or far shorter or longer than the text it
  // translates. The online service sometimes answers a short title with a whole paragraph from its
  // translation memory ("21. God On Trial" → a commentary paragraph), and a broken on-device
  // translator answered "Crucificado e Ressuscitado" to everything.
  function plausible(source, translated) {
    var s = String(source || '').trim(), t = String(translated || '').trim();
    if (!t) return false;
    if (t.length > s.length * 3 + 15) return false;
    if (s.length >= 25 && t.length < s.length * 0.35) return false;
    return true;
  }

  // What each translation was an answer to: the same long answer to a different text is wrong.
  var answeredTo = Object.create(null);

  // Once per page: drop the cached translations that are implausible, or that one same text gives to
  // three or more different texts.
  (function cleanCache() {
    try {
      var cache = readCache(), keys = Object.keys(cache), seen = {}, changed = false;
      keys.forEach(function (key) { var t = cache[key] && cache[key].t; seen[t] = (seen[t] || 0) + 1; });
      keys.forEach(function (key) {
        var t = cache[key] && cache[key].t;
        if (!t || !plausible(key, t) || (seen[t] >= 3 && String(key).trim().toLowerCase() !== String(t).trim().toLowerCase())) {
          delete cache[key];
          changed = true;
        }
      });
      if (changed) localStorage.setItem(cacheKey, JSON.stringify(cache));
    } catch (e) { /* no storage: nothing to clean */ }
  })();
  function remember(text, translated) {
    try {
      var cache = readCache();
      cache[text] = { t: translated, at: Date.now() };
      var keys = Object.keys(cache);
      if (keys.length > CACHE_LIMIT) {
        keys.sort(function (a, b) { return cache[a].at - cache[b].at; })
          .slice(0, keys.length - CACHE_LIMIT).forEach(function (key) { delete cache[key]; });
      }
      localStorage.setItem(cacheKey, JSON.stringify(cache));
    } catch (e) { /* storage full: the translation is still shown */ }
  }

  function quotaExceeded() {
    try { return Number(localStorage.getItem(quotaKey) || 0) > Date.now(); } catch (e) { return false; }
  }
  function translationEmail() {
    try { return localStorage.getItem(emailKey) || ''; } catch (e) { return ''; }
  }

  function QuotaError() {
    var error = new Error('Acabou a quota diária gratuita do serviço de tradução online (MyMemory). ' +
      'As traduções já feitas ficam guardadas neste aparelho; as novas voltam a estar disponíveis amanhã' +
      (translationEmail() ? '.' : ', ou já hoje com um limite maior se indicar um email abaixo.'));
    error.name = 'QuotaError';
    return error;
  }

  // Android app: Google ML Kit translates on the phone itself — free, offline
  // and without a daily limit. The Portuguese model (~30 MB) is downloaded once.
  var mlKitModelReady = null;
  function mlKitPlugin() {
    var cap = root.Capacitor || (root.parent && root.parent !== root ? root.parent.Capacitor : null);
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('Translation')) return null;
    return cap.Plugins && cap.Plugins.Translation ? cap.Plugins.Translation : null;
  }
  async function translateWithMlKit(text) {
    var plugin = mlKitPlugin();
    if (!plugin) return null;
    if (!mlKitModelReady) {
      mlKitModelReady = plugin.downloadModel({ language: 'pt' }).catch(function (error) {
        mlKitModelReady = null;
        throw new Error('Para traduzir no telemóvel é preciso internet uma única vez, para descarregar o modelo de português (~30 MB). ' +
          (error && error.message ? '(' + error.message + ')' : ''));
      });
    }
    await mlKitModelReady;
    var parts = splitChunks(text, 2000);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var result = await plugin.translate({ text: parts[i], sourceLanguage: 'en', targetLanguage: 'pt' });
      out.push(result && typeof result.text === 'string' ? result.text : '');
    }
    return out.join(' ').trim() || null;
  }

  // On-device translator of recent Chromium browsers: offline and without limits.
  async function translateOnDevice(text) {
    var Translator = root.Translator;
    if (onDeviceBroken || !Translator || typeof Translator.create !== 'function') return null;
    try {
      if (typeof Translator.availability === 'function') {
        var state = await Translator.availability({ sourceLanguage: 'en', targetLanguage: 'pt' });
        if (state === 'unavailable') return null;
      }
      var translator = await Translator.create({ sourceLanguage: 'en', targetLanguage: 'pt' });
      var out = await translator.translate(text);
      if (!plausible(text, out)) return null;
      // the same answer to two different texts: the translator is broken, use the online service
      if (onDeviceAnswers[out] && onDeviceAnswers[out] !== text) { onDeviceBroken = true; return null; }
      onDeviceAnswers[out] = text;
      return out;
    } catch (e) {
      return null;
    }
  }
  var onDeviceAnswers = Object.create(null), onDeviceBroken = false;

  function splitChunks(text, limit) {
    var chunks = [];
    var remaining = String(text || '').trim();
    while (remaining.length > limit) {
      var cut = remaining.lastIndexOf('. ', limit);
      if (cut < limit * 0.4) cut = remaining.lastIndexOf(' ', limit);
      if (cut <= 0) cut = limit;
      else cut += 1;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining) chunks.push(remaining);
    return chunks;
  }

  async function translateViaMyMemory(text, signal) {
    var onDevice = await translateOnDevice(text);
    if (onDevice) return onDevice;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('Sem ligação à internet e sem servidor local ativo.');
    }
    if (quotaExceeded()) throw QuotaError();
    var email = translationEmail();
    var chunks = splitChunks(text, 450);
    var out = [];
    for (var i = 0; i < chunks.length; i++) {
      var url = 'https://api.mymemory.translated.net/get?q=' +
        encodeURIComponent(chunks[i]) + '&langpair=en|pt-PT' +
        (email ? '&de=' + encodeURIComponent(email) : '');
      var res = await fetch(url, { signal: signal });
      var ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        throw new Error('Serviço de tradução indisponível.');
      }
      var data = JSON.parse(await res.text());
      var translated = data && data.responseData && data.responseData.translatedText;
      var details = String((data && data.responseDetails) || '') + ' ' + String(translated || '');
      if (res.status === 429 || data.responseStatus === 429 || /USED ALL AVAILABLE FREE TRANSLATIONS|QUOTA/i.test(details)) {
        var tomorrow = new Date();
        tomorrow.setHours(24, 0, 0, 0);
        try { localStorage.setItem(quotaKey, String(tomorrow.getTime())); } catch (e) { /* ignore */ }
        throw QuotaError();
      }
      if (!res.ok || !translated) {
        throw new Error((data && data.responseDetails) || 'Limite de tradução atingido.');
      }
      out.push(translated);
    }
    return out.join(' ');
  }

  async function translateText(text, signal) {
    var known = cached(text);
    if (known) return known;
    var translated = await translateUncached(text, signal);
    var repeated = translated && translated.length >= 30 && answeredTo[translated] !== undefined && answeredTo[translated] !== text;
    if (!plausible(text, translated) || repeated) return text;  // better the original than another text's translation
    answeredTo[translated] = text;
    remember(text, translated);
    return translated;
  }

  async function translateUncached(text, signal) {
    var onPhone = await translateWithMlKit(text);
    if (onPhone) return onPhone;
    try {
      var response = await fetch((window.__DATA_BASE__ || '') + 'translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text }),
        signal: signal
      });
      var contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        return await translateViaMyMemory(text, signal);
      }
      var raw = await response.text();
      var result;
      try {
        result = JSON.parse(raw);
      } catch (e) {
        return await translateViaMyMemory(text, signal);
      }
      // 503: the local server has no translator installed — use the
      // browser's own translator or the online service instead.
      if (response.status === 503) return await translateViaMyMemory(text, signal);
      if (!response.ok) throw new Error(result.error || 'Erro HTTP ' + response.status);
      if (!result || typeof result.text !== 'string' || !result.text.trim()) {
        throw new Error('O tradutor devolveu um resultado inválido.');
      }
      return result.text;
    } catch (error) {
      if (error.name === 'AbortError' || error.name === 'QuotaError') throw error;
      if (error.message && /Failed to fetch|NetworkError|Load failed/i.test(error.message)) {
        return await translateViaMyMemory(text, signal);
      }
      throw error;
    }
  }

  function create(checkbox, status, onChange) {
    var pending = [];
    var controller = null;
    var generation = 0;
    try {
      checkbox.checked = localStorage.getItem(preferenceKey) === 'true';
    } catch (error) {
      status.className = 'alert alert-warning';
      status.textContent = 'Não foi possível ler a preferência de tradução: ' + error.message;
    }

    function emailButton() {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-sm btn-outline-secondary d-block mt-2';
      button.textContent = 'Indicar email para aumentar o limite';
      button.addEventListener('click', function () {
        var email = root.prompt('O MyMemory permite cerca de 50 000 caracteres por dia (em vez de 5 000) a quem indica um email. ' +
          'O email fica guardado só neste aparelho e é enviado apenas ao MyMemory com cada pedido de tradução.');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;
        try {
          localStorage.setItem(emailKey, email.trim());
          localStorage.removeItem(quotaKey);
        } catch (e) { return; }
        onChange();
      });
      return button;
    }

    function reset() {
      generation++;
      if (controller) controller.abort();
      controller = null;
      pending = [];
      status.classList.add('d-none');
    }

    function add(container, text, mark) {
      if (!checkbox.checked || !text.trim()) return;
      var box = document.createElement('div');
      box.className = 'border-start ps-2 my-2';
      var label = document.createElement('strong');
      label.className = 'small text-secondary';
      label.textContent = 'Tradução automática (português)';
      var paragraph = document.createElement('p');
      paragraph.className = 'mb-0';
      paragraph.textContent = 'A aguardar tradução…';
      box.appendChild(label);
      box.appendChild(paragraph);
      container.appendChild(box);
      pending.push({ text: text, paragraph: paragraph, mark: mark });
    }

    async function start() {
      if (!pending.length) return;
      var current = generation;
      var items = pending.slice();
      controller = new AbortController();
      var signal = controller.signal;
      for (var i = 0; i < items.length; i++) {
        status.className = 'alert alert-info';
        status.textContent = 'A traduzir (' + (i + 1) + ' de ' + items.length + ')…';
        items[i].paragraph.textContent = 'A traduzir…';
        try {
          var translatedText = await translateText(items[i].text, signal);
          if (current !== generation) return;
          items[i].paragraph.textContent = translatedText;
          if (items[i].mark) items[i].mark(items[i].paragraph);
        } catch (error) {
          if (current !== generation || error.name === 'AbortError') return;
          for (var j = i; j < items.length; j++) items[j].paragraph.textContent = 'Tradução indisponível.';
          status.className = error.name === 'QuotaError' ? 'alert alert-warning' : 'alert alert-danger';
          status.textContent = (error.name === 'QuotaError' ? '' : 'Não foi possível traduzir: ') +
            error.message + ' O texto original continua disponível.';
          if (error.name === 'QuotaError' && !translationEmail()) status.appendChild(emailButton());
          return;
        }
      }
      if (current === generation) {
        controller = null;
        status.className = 'alert alert-info';
        status.textContent = 'Tradução automática concluída; confirme o sentido no original.';
      }
    }

    checkbox.addEventListener('change', function () {
      var errorMessage = '';
      try {
        localStorage.setItem(preferenceKey, String(checkbox.checked));
      } catch (error) {
        errorMessage = 'Não foi possível guardar a preferência de tradução: ' + error.message;
      }
      onChange();
      if (errorMessage) {
        status.className = 'alert alert-warning';
        status.textContent = errorMessage;
      }
    });
    root.addEventListener('storage', function (event) {
      if (event.key !== preferenceKey) return;
      checkbox.checked = event.newValue === 'true';
      onChange();
    });
    return { reset: reset, add: add, start: start };
  }

  root.LocalTranslation = { create: create, translateText: translateText };
})(window);
