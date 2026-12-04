(function (root) {
  'use strict';

  const API_ROOT = 'https://notebook.googleapis.com/v1/';
  const SCOPE = 'https://www.googleapis.com/auth/notebook';
  const RESOURCE = /^notebooks\/[0-9a-f-]+$/i;

  function publicUrl(value) {
    let url;
    try { url = new URL(value); } catch (_) { throw new Error('Introduza uma ligação HTTPS válida.'); }
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error('Introduza uma ligação HTTPS pública sem credenciais.');
    }
    return url.href;
  }

  function resource(value) {
    if (!RESOURCE.test(value)) throw new Error('Identificador de caderno inválido.');
    return value;
  }

  function createApi(fetchFn, getToken) {
    async function request(path, method, body) {
      const token = getToken();
      if (!token) throw new Error('Ligue primeiro a sua conta Google.');
      const options = { method: method || 'GET', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' };
      if (body) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
      const response = await fetchFn(API_ROOT + path, options);
      const data = await response.json();
      if (!response.ok) throw new Error((data.error && data.error.message) || 'Erro da API HTTP ' + response.status);
      return data;
    }
    function list(path, pageToken) {
      const params = new URLSearchParams({ pageSize: '100' });
      if (pageToken) params.set('pageToken', pageToken);
      return request(path + '?' + params.toString());
    }
    return {
      listNotebooks: function (pageToken) { return list('notebooks', pageToken); },
      createNotebook: function (name) { return request('notebooks', 'POST', { displayName: name }); },
      renameNotebook: function (id, name) {
        return request(resource(id) + '?updateMask=displayName', 'PATCH', { displayName: name });
      },
      listSources: function (id, pageToken) { return list(resource(id) + '/sources', pageToken); },
      addSource: function (id, url, title) {
        const body = { webContent: { url: publicUrl(url) } };
        if (title) body.displayName = title;
        return request(resource(id) + '/sources', 'POST', body);
      }
    };
  }

  const exported = { createApi: createApi, publicUrl: publicUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = exported;
  if (!root.document) return;

  const doc = root.document;
  const $ = function (id) { return doc.getElementById(id); };
  let token = '';
  let expiresAt = 0;
  let notebookPage = '';
  let sourcePage = '';
  let sourceRequest = 0;
  const api = createApi(root.fetch.bind(root), function () {
    if (token && Date.now() >= expiresAt) {
      disconnect();
      throw new Error('A sessão expirou. Ligue novamente a sua conta Google.');
    }
    return token;
  });

  function status(message, error) {
    $('status').className = 'alert ' + (error ? 'alert-danger' : 'alert-info');
    $('status').textContent = message;
  }
  function selected() { return $('notebooks').value; }
  function showError(error) { status(error.message || String(error), true); }
  function disconnect() {
    token = '';
    expiresAt = 0;
    sourceRequest++;
    $('workspace').hidden = true;
    $('disconnect').disabled = true;
    $('connect').disabled = false;
    $('notebooks').replaceChildren();
    $('sources').replaceChildren();
    status('Não ligado. A autorização concedida à aplicação não foi revogada.');
  }

  async function loadNotebooks(append, preferred) {
    const data = await api.listNotebooks(append ? notebookPage : '');
    const select = $('notebooks');
    const currentOption = select.selectedOptions[0];
    const previous = preferred || (currentOption && { name: currentOption.value, displayName: currentOption.textContent });
    if (!append) select.replaceChildren();
    (data.notebooks || []).forEach(function (item) {
      if (!RESOURCE.test(item.name)) return;
      const option = Array.from(select.options).find(function (entry) { return entry.value === item.name; }) || doc.createElement('option');
      option.value = item.name;
      option.textContent = item.displayName || 'Sem título';
      select.appendChild(option);
    });
    notebookPage = data.nextPageToken || '';
    $('moreNotebooks').hidden = !notebookPage;
    if (previous && RESOURCE.test(previous.name)) {
      if (!Array.from(select.options).some(function (option) { return option.value === previous.name; })) {
        const option = doc.createElement('option');
        option.value = previous.name;
        option.textContent = previous.displayName || 'Sem título';
        select.appendChild(option);
      }
      select.value = previous.name;
    }
    $('notebookName').value = select.selectedOptions.length ? select.selectedOptions[0].textContent : '';
    await loadSources(false);
  }

  async function loadSources(append) {
    const id = selected();
    const serial = ++sourceRequest;
    if (!append) $('sources').replaceChildren();
    if (!id) {
      sourcePage = '';
      $('moreSources').hidden = true;
      return;
    }
    const data = await api.listSources(id, append ? sourcePage : '');
    if (serial !== sourceRequest || id !== selected()) return;
    (data.sources || []).forEach(function (item) {
      const li = doc.createElement('li');
      li.className = 'list-group-item';
      const title = doc.createElement('strong');
      title.textContent = item.displayName || 'Sem título';
      li.appendChild(title);
      const state = doc.createElement('span');
      state.className = 'ms-2 text-secondary small';
      state.textContent = item.state || 'Estado desconhecido';
      li.appendChild(state);
      if (item.error && item.error.message) {
        const error = doc.createElement('div');
        error.className = 'text-danger small';
        error.textContent = item.error.message;
        li.appendChild(error);
      }
      if (item.originalUrl) {
        try {
          const link = doc.createElement('a');
          link.href = publicUrl(item.originalUrl);
          link.textContent = 'Abrir fonte';
          link.className = 'd-block small';
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          li.appendChild(link);
        } catch (_) { /* A API pode devolver uma fonte que não seja uma ligação pública. */ }
      }
      $('sources').appendChild(li);
    });
    sourcePage = data.nextPageToken || '';
    $('moreSources').hidden = !sourcePage;
  }

  $('connect').addEventListener('click', function () {
    const clientId = $('clientId').value.trim();
    if (!clientId) return status('Introduza o ID de cliente OAuth.', true);
    if (!root.google || !root.google.accounts || !root.google.accounts.oauth2) {
      return status('Não foi possível carregar a autenticação Google. Verifique a ligação à Internet.', true);
    }
    const client = root.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: function (response) {
        if (response.error || !response.access_token) return status(response.error_description || response.error || 'Autorização não concedida.', true);
        if (!root.google.accounts.oauth2.hasGrantedAllScopes(response, SCOPE)) return status('A autorização necessária não foi concedida.', true);
        const lifetime = Number(response.expires_in);
        if (!Number.isFinite(lifetime) || lifetime <= 0) return status('O Google não indicou um prazo de validade válido para a sessão.', true);
        token = response.access_token;
        expiresAt = Date.now() + lifetime * 1000;
        $('workspace').hidden = false;
        $('disconnect').disabled = false;
        $('connect').disabled = true;
        status('Ligado. A carregar cadernos…');
        loadNotebooks(false).then(function () { status('Ligado ao Gemini Notebook.'); }).catch(showError);
      },
      error_callback: function (error) { status('Autenticação interrompida: ' + error.type, true); }
    });
    client.requestAccessToken();
  });
  $('disconnect').addEventListener('click', disconnect);
  $('refreshNotebooks').addEventListener('click', function () { loadNotebooks(false).then(function () { status('Cadernos atualizados.'); }).catch(showError); });
  $('moreNotebooks').addEventListener('click', function () { loadNotebooks(true).catch(showError); });
  $('notebooks').addEventListener('change', function () {
    $('notebookName').value = this.selectedOptions.length ? this.selectedOptions[0].textContent : '';
    loadSources(false).catch(showError);
  });
  $('refreshSources').addEventListener('click', function () { loadSources(false).then(function () { status('Fontes atualizadas.'); }).catch(showError); });
  $('moreSources').addEventListener('click', function () { loadSources(true).catch(showError); });
  $('createNotebook').addEventListener('submit', async function (event) {
    event.preventDefault();
    const name = $('newNotebookName').value.trim();
    if (!name) return status('Introduza o nome do caderno.', true);
    try {
      const result = await api.createNotebook(name);
      $('newNotebookName').value = '';
      await loadNotebooks(false, result);
      status('Caderno criado.');
    } catch (error) { showError(error); }
  });
  $('renameNotebook').addEventListener('submit', async function (event) {
    event.preventDefault();
    const id = selected(), name = $('notebookName').value.trim();
    if (!id || !name) return status('Selecione um caderno e introduza um nome.', true);
    try {
      await api.renameNotebook(id, name);
      await loadNotebooks(false, { name: id, displayName: name });
      status('Caderno renomeado.');
    } catch (error) { showError(error); }
  });
  $('addSource').addEventListener('submit', async function (event) {
    event.preventDefault();
    const id = selected();
    if (!id) return status('Selecione um caderno.', true);
    try {
      await api.addSource(id, $('sourceUrl').value, $('sourceName').value.trim());
      $('sourceUrl').value = '';
      $('sourceName').value = '';
      await loadSources(false);
      status('Ligação enviada ao Google. Atualize o estado para acompanhar o processamento.');
    } catch (error) { showError(error); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
