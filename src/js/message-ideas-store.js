window.MessageIdeasStore = (function () {
  'use strict';

  var KEY = 'bible.messageIdeas.v1';
  var BACKUP_ID = 'bible-webapp-message-ideas';

  function validIdea(item) {
    return item && typeof item.id === 'string' && typeof item.title === 'string' &&
      item.title.length <= 300 && typeof item.notes === 'string' && item.notes.length <= 12000 &&
      typeof item.summary === 'string' && item.summary.length <= 3000 &&
      typeof item.reference === 'string' && typeof item.createdAt === 'number' &&
      typeof item.updatedAt === 'number' && item.source &&
      typeof item.source.collection === 'string' && typeof item.source.id === 'string' &&
      typeof item.source.title === 'string' && item.source.title.length <= 300 &&
      Number.isInteger(item.source.line) && item.source.line >= 0;
  }

  function read() {
    var raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch (error) {
      throw new Error('Não foi possível ler as ideias guardadas neste navegador.');
    }
    if (!raw) return [];
    try {
      var data = JSON.parse(raw);
      if (!data || data.version !== 1 || !Array.isArray(data.ideas) || !data.ideas.every(validIdea)) {
        throw new Error('Formato inválido.');
      }
      return data.ideas;
    } catch (error) {
      throw new Error('As ideias guardadas estão ilegíveis. Exporte uma cópia antes de as substituir.');
    }
  }

  function write(ideas) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ version: 1, ideas: ideas }));
    } catch (error) {
      throw new Error('Não foi possível guardar as ideias. O armazenamento do navegador pode estar cheio.');
    }
  }

  function clone(ideas) {
    return JSON.parse(JSON.stringify(ideas));
  }

  function list() {
    return clone(read());
  }

  function addSource(input) {
    if (!input || !input.source || typeof input.reference !== 'string' || !input.reference ||
        typeof input.source.collection !== 'string' || typeof input.source.id !== 'string' ||
        typeof input.source.title !== 'string' || !Number.isInteger(input.source.line) || input.source.line < 0) {
      throw new Error('A fonte ou a referência da ideia são inválidas.');
    }
    var ideas = read();
    var now = Date.now();
    var idea = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : now.toString(36) + '-' + Math.random().toString(36).slice(2),
      title: 'Ideia para mensagem: ' + String(input.reference).slice(0, 120),
      reference: String(input.reference).slice(0, 120),
      source: {
        collection: input.source.collection.slice(0, 40),
        id: input.source.id.slice(0, 200),
        title: input.source.title.slice(0, 300),
        line: input.source.line
      },
      summary: typeof input.summary === 'string' ? input.summary.slice(0, 3000) : '',
      notes: '',
      createdAt: now,
      updatedAt: now
    };
    ideas.unshift(idea);
    write(ideas);
    return clone(idea);
  }

  function update(id, changes) {
    var ideas = read();
    var idea = ideas.find(function (item) { return item.id === id; });
    if (!idea) throw new Error('A ideia já não existe.');
    if (typeof changes.title === 'string') idea.title = changes.title.slice(0, 300);
    if (typeof changes.notes === 'string') idea.notes = changes.notes.slice(0, 12000);
    idea.updatedAt = Date.now();
    write(ideas);
    return clone(idea);
  }

  function remove(id) {
    var ideas = read();
    var remaining = ideas.filter(function (item) { return item.id !== id; });
    if (remaining.length === ideas.length) throw new Error('A ideia já não existe.');
    write(remaining);
  }

  function exportBackup() {
    return JSON.stringify({ app: BACKUP_ID, version: 1, ideas: read() }, null, 2);
  }

  function importBackup(text) {
    var backup;
    try {
      backup = JSON.parse(text);
    } catch (error) {
      throw new Error('O ficheiro não contém JSON válido.');
    }
    if (!backup || backup.app !== BACKUP_ID || backup.version !== 1 ||
        !Array.isArray(backup.ideas) || !backup.ideas.every(validIdea)) {
      throw new Error('Este ficheiro não é uma cópia válida das Ideias de mensagens.');
    }
    write(backup.ideas);
    return list();
  }

  return { list: list, addSource: addSource, update: update, remove: remove, exportBackup: exportBackup, importBackup: importBackup };
})();
