'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');

const root = join(__dirname, '..', '..');

async function setup() {
  const dom = new JSDOM(readFileSync(join(root, 'index.html'), 'utf8'), {
    url: 'http://localhost/', runScripts: 'outside-only',
  });
  const { window } = dom;
  const { document } = window;
  if (document.readyState !== 'complete') {
    await new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
  }
  window.BIBLE_PT = [{ name: 'João', chapters: [[], [], Array(15).fill('').concat('Porque Deus amou o mundo')] }];
  window.FileStorage = { hasFSA: true };
  window.StudyPanel = { hide() {}, show() {} };
  window.eval(readFileSync(join(root, 'src', 'js', 'highlight.js'), 'utf8'));
  document.execCommand = () => false;
  window.eval(readFileSync(join(root, 'src', 'js', 'autocomplete.js'), 'utf8'));
  window.eval(readFileSync(join(root, 'src', 'js', 'fileapp.js'), 'utf8'));
  document.dispatchEvent(new window.Event('DOMContentLoaded'));
  document.getElementById('openFreePracticeBtn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(document.getElementById('fileEditor').contentEditable, 'true', document.getElementById('saveStatus').textContent);
  return { dom, window, document, editor: document.getElementById('fileEditor') };
}

function caret(window, node, offset) {
  const range = window.document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
}

test('native block paste keeps line breaks, blank lines, and the caret', async () => {
  const { dom, window, editor } = await setup();
  try {
    editor.innerHTML = '<div>João 3:16</div><div><br></div><div>Romanos 8:28<br>Salmos 1:1</div>';
    caret(window, editor.children[2].firstChild, 7);
    editor.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), 'João 3:16\n\nRomanos 8:28\nSalmos 1:1');
    assert.equal(window.BibleAutocomplete.getCaretOffset(editor), 18);
  } finally { dom.window.close(); }
});

test('paragraph blocks are separated and an empty editor placeholder stays empty', async () => {
  const { dom, window, editor } = await setup();
  try {
    editor.innerHTML = '<p>João 3:16</p><p>Romanos 8:28</p>';
    caret(window, editor.children[1].firstChild, 12);
    editor.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), 'João 3:16\nRomanos 8:28');
    editor.innerHTML = '<br>';
    caret(window, editor, 0);
    editor.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), '');
  } finally { dom.window.close(); }
});

test('plain text paste retains blank lines and normalizes Windows line endings', async () => {
  const { dom, window, editor } = await setup();
  try {
    editor.textContent = 'início ';
    caret(window, editor.firstChild, 7);
    const event = new window.Event('paste', { bubbles: true, cancelable: true });
    event.clipboardData = { getData: () => 'João 3:16\r\n\r\nRomanos 8:28' };
    editor.dispatchEvent(event);
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), 'início João 3:16\n\nRomanos 8:28');
  } finally { dom.window.close(); }
});

test('changing word count away from editor preserves caret for button and suggestion tap', async () => {
  const { dom, window, document, editor } = await setup();
  try {
    editor.textContent = 'João 3:16 ';
    caret(window, editor.firstChild, editor.firstChild.length);
    editor.dispatchEvent(new window.Event('input', { bubbles: true }));
    window.getSelection().removeAllRanges();
    const count = document.getElementById('fileWordCountInput');
    count.value = '3';
    count.dispatchEvent(new window.Event('change', { bubbles: true }));
    assert.equal(editor.querySelector('.ac-ghost').textContent, 'Porque Deus amou');
    document.getElementById('fileCompleteBtn').click();
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), 'João 3:16 Porque Deus amou ');
    editor.querySelector('.ac-ghost').click();
    assert.equal(window.localStorage.getItem('bibleFreePractice.v1'), 'João 3:16 Porque Deus amou o mundo ');
  } finally { dom.window.close(); }
});
