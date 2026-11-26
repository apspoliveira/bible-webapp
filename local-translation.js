(function (root) {
  'use strict';

  var preferenceKey = 'bibleLocalTranslation.v1';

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
        status.textContent = 'A traduzir localmente (' + (i + 1) + ' de ' + items.length + ')…';
        items[i].paragraph.textContent = 'A traduzir…';
        try {
          var response = await fetch('translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: items[i].text }),
            signal: signal
          });
          if (!response.ok && !(response.headers.get('content-type') || '').includes('application/json')) {
            throw new Error('HTTP ' + response.status + '. Reinicie o servidor local atualizado.');
          }
          var result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Erro HTTP ' + response.status);
          if (!result || typeof result.text !== 'string' || !result.text.trim()) {
            throw new Error('O tradutor devolveu um resultado inválido.');
          }
          if (current !== generation) return;
          items[i].paragraph.textContent = result.text;
          if (items[i].mark) items[i].mark(items[i].paragraph);
        } catch (error) {
          if (current !== generation || error.name === 'AbortError') return;
          for (var j = i; j < items.length; j++) items[j].paragraph.textContent = 'Tradução indisponível.';
          status.className = 'alert alert-danger';
          status.textContent = 'Não foi possível traduzir localmente: ' + error.message + ' O texto original continua disponível.';
          return;
        }
      }
      if (current === generation) {
        controller = null;
        status.className = 'alert alert-info';
        status.textContent = 'Tradução automática local concluída; confirme o sentido no original.';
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

  root.LocalTranslation = { create: create };
})(window);
