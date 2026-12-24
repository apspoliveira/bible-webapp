'use strict';

(function () {
  const $ = id => document.getElementById(id);
  const selected = new Set();
  let documents = [], running = false, firstLoad = true, lastDocuments = '';
  const labels = {
    imported: 'Importado', existing: 'Já na biblioteca', 'no-verses': 'Sem versículos',
    blocked: 'Acesso bloqueado', error: 'Erro'
  };

  function visible() {
    const query = $('search').value.toLocaleLowerCase().trim();
    const filter = $('filter').value;
    return documents.filter(doc => {
      const state = doc.progress && doc.progress.status;
      const category = !state ? 'pending' : state === 'existing' ? 'imported' :
        state === 'blocked' ? 'error' : state;
      return (!query || doc.title.toLocaleLowerCase().includes(query)) && (!filter || filter === category);
    });
  }

  function render() {
    const items = visible(), fragment = document.createDocumentFragment();
    for (const doc of items) {
      const row = document.createElement('div'), label = document.createElement('label');
      const checkbox = document.createElement('input'), link = document.createElement('a');
      const state = document.createElement('div');
      row.className = 'article-row';
      checkbox.type = 'checkbox';
      checkbox.className = 'form-check-input';
      checkbox.checked = selected.has(String(doc.id));
      checkbox.setAttribute('aria-label', 'Selecionar ' + doc.title);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selected.add(String(doc.id)); else selected.delete(String(doc.id));
        updateSummary();
      });
      label.className = 'article-title';
      link.textContent = doc.title;
      try {
        const url = new URL(doc.url);
        if (url.protocol === 'https:' && ['www.academia.edu', 'academia.edu'].includes(url.hostname)) {
          link.href = url.href;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
      } catch (_) { /* Invalid addresses are displayed without a link. */ }
      label.appendChild(link);
      state.className = 'article-state small text-secondary';
      const progress = doc.progress || {};
      state.textContent = labels[progress.status] || 'Por processar';
      if (progress.error) state.textContent += ': ' + progress.error;
      row.append(checkbox, label, state);
      fragment.appendChild(row);
    }
    $('list').replaceChildren(fragment);
    updateSummary();
  }

  function updateSummary() {
    $('summary').textContent = `${visible().length} visíveis de ${documents.length}; ${selected.size} selecionados.`;
  }

  async function request(url, body) {
    const response = await fetch(url, body ? {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    } : {cache: 'no-store'});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Erro HTTP ${response.status}`);
    return data;
  }

  async function refresh() {
    try {
      const data = await request('/academia-list');
      const signature = JSON.stringify(data.documents);
      documents = data.documents;
      running = data.run.running;
      if (firstLoad) $('folder').value = data.defaultFolder;
      firstLoad = false;
      $('run').textContent = (data.run.message || 'Selecione os artigos e escolha como importar.') +
        (data.run.current ? ' ' + data.run.current : '');
      $('online').disabled = $('local').disabled = running;
      $('stop').disabled = !running;
      if (signature !== lastDocuments) {
        lastDocuments = signature;
        render();
      }
    } catch (error) {
      $('error').textContent = 'Não foi possível obter a lista: ' + error.message;
    }
  }

  async function start(mode) {
    $('error').textContent = '';
    if (!selected.size) {
      $('error').textContent = 'Selecione pelo menos um artigo.';
      return;
    }
    try {
      await request('/academia-run', {mode, ids: Array.from(selected), folder: $('folder').value});
      await refresh();
    } catch (error) { $('error').textContent = error.message; }
  }

  $('search').addEventListener('input', render);
  $('filter').addEventListener('change', render);
  $('select').addEventListener('click', () => { visible().forEach(doc => selected.add(String(doc.id))); render(); });
  $('clear').addEventListener('click', () => { selected.clear(); render(); });
  $('refresh').addEventListener('click', refresh);
  $('online').addEventListener('click', () => start('online'));
  $('local').addEventListener('click', () => start('local'));
  $('stop').addEventListener('click', async () => {
    try { await request('/academia-stop', {}); $('run').textContent = 'A parar após o artigo atual.'; }
    catch (error) { $('error').textContent = error.message; }
  });
  refresh();
  setInterval(refresh, 5000);
}());
