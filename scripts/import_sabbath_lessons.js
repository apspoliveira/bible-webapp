'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { findReferences } = require('./build_study_book.js');
const bookPaths = require('../src/js/study-book-paths.js');

function decodeQuarterTitle(code, lessons) {
  const match = /^(\d{2})([abcd])$/.exec(code);
  if (!match) throw new Error('Código de trimestre inválido: ' + code);
  const yy = Number(match[1]);
  const year = yy >= 90 ? 1900 + yy : 2000 + yy;
  const quarter = { a: 1, b: 2, c: 3, d: 4 }[match[2]];
  const firstLine = (lessons[0] && lessons[0].lines.find((line) => line.trim()) || '').trim();
  const generic = !firstLine ||
    firstLine.length > 90 ||
    /^(?:seventh-day adventist )?sabbath school lessons?$/i.test(firstLine) ||
    /^lesson \d+/i.test(firstLine) ||
    /^sabbath school lesson/i.test(firstLine);
  const label = generic ? 'Lições da Escola Sabatina' : firstLine;
  return `${year} T${quarter} — ${label}`;
}

function parseLessonsFile(text) {
  const rawLines = String(text || '').split(/\r?\n/);
  const quarters = [];
  let currentQuarter = null;
  let currentLesson = null;

  for (const rawLine of rawLines) {
    const qMatch = /^<<<SSNET-QUARTER ([^>]+)>>>$/.exec(rawLine);
    if (qMatch) {
      currentQuarter = { code: qMatch[1].trim(), lessons: [] };
      quarters.push(currentQuarter);
      currentLesson = null;
      continue;
    }
    const lMatch = /^<<<SSNET-LESSON ([^|]+)\|(.*)>>>$/.exec(rawLine);
    if (lMatch) {
      if (!currentQuarter) throw new Error('Lição fora de trimestre: ' + lMatch[1]);
      currentLesson = {
        file: lMatch[1].trim(),
        title: lMatch[2].replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(),
        lines: [],
      };
      currentQuarter.lessons.push(currentLesson);
      continue;
    }
    if (currentLesson) {
      const cleaned = rawLine.replace(/\u00a0/g, ' ').replace(/[ \t]+$/g, '');
      if (cleaned.trim()) currentLesson.lines.push(cleaned);
    }
  }

  if (!quarters.length) throw new Error('Nenhum trimestre encontrado no ficheiro.');
  return quarters;
}

function buildQuarterBook(quarter) {
  const id = 'sabbath-' + quarter.code.toLowerCase();
  if (!/^sabbath-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error('Identificador de trimestre inválido: ' + id);
  }
  const title = decodeQuarterTitle(quarter.code, quarter.lessons);
  const lines = [];
  const sections = [];

  quarter.lessons.forEach((lesson, index) => {
    const sectionTitle = lesson.title || `Lição ${index + 1}`;
    sections.push({ title: sectionTitle, start: lines.length });
    lines.push(sectionTitle);
    for (const line of lesson.lines) {
      lines.push(line);
    }
  });

  if (!lines.length) throw new Error('Trimestre sem conteúdo: ' + id);

  const references = {};
  lines.forEach((line, lineNumber) => {
    const refs = findReferences(line, 'eng');
    for (const ref of refs) {
      if (!references[ref]) references[ref] = [];
      references[ref].push(lineNumber);
    }
  });

  return {
    version: 1,
    id,
    title,
    language: 'eng',
    quarter: quarter.code,
    lines,
    sections,
    references,
  };
}

function main(filename) {
  if (!filename) throw new Error('Indique o ficheiro .txt com as lições da Escola Sabatina.');
  const raw = fs.readFileSync(filename, 'utf8');
  const quarters = parseLessonsFile(raw);
  const root = path.resolve(__dirname, '..');
  const manifestPath = path.join(root, 'data', 'study-books', 'sabbath.json');
  const books = [];
  const seen = new Set();

  for (const quarter of quarters) {
    const book = buildQuarterBook(quarter);
    if (seen.has(book.id)) throw new Error('Trimestre duplicado: ' + book.id);
    seen.add(book.id);

    const relPath = bookPaths.path(book.id).split('/').map(decodeURIComponent);
    const output = path.join(root, ...relPath);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(book), 'utf8');

    books.push({
      id: book.id,
      title: book.title,
      quarter: book.quarter,
      language: book.language,
      lessons: book.sections.length,
    });
  }

  const manifest = { version: 1, books };
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const tempPath = manifestPath + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(tempPath, JSON.stringify(manifest, null, 1) + '\n', 'utf8');
    fs.renameSync(tempPath, manifestPath);
  } catch (err) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw err;
  }

  const totalLessons = books.reduce((acc, item) => acc + item.lessons, 0);
  console.log(`${books.length} trimestres (${totalLessons} lições) importados em ${manifestPath}`);
}

if (require.main === module) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error('Importação da Escola Sabatina falhou:', error.message);
    process.exitCode = 1;
  }
}

module.exports = { parseLessonsFile, buildQuarterBook, decodeQuarterTitle };
