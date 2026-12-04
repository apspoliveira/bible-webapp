'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadAutocomplete(textBeforeCaret) {
  const root = {};
  const textNode = {};
  const selectedRange = {
    startContainer: textNode,
    startOffset: textBeforeCaret.length,
    cloneRange() {
      return {
        selectNodeContents() {},
        setEnd() {},
        toString() { return textBeforeCaret; }
      };
    }
  };
  const window = {
    getSelection() {
      return { rangeCount: 1, getRangeAt: () => selectedRange };
    }
  };
  root.contains = node => node === textNode;

  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/autocomplete.js'), 'utf8'), {
    window,
    document: {}
  });

  return window.BibleAutocomplete.getCaretOffset(root);
}

test('caret offsets ignore invisible anchors left in long editor documents', () => {
  const documentPrefix = Array.from({ length: 1000 }, (_, index) => `João ${index + 1}:16`).join('\n');
  const textBeforeCaret = documentPrefix + '\n\u200bRomanos 8:28';

  assert.equal(loadAutocomplete(textBeforeCaret), (documentPrefix + '\nRomanos 8:28').length);
});

test('setCaretOffset removes stale anchors before resolving the requested offset', () => {
  const nodes = [];
  function textNode(value) {
    const node = {
      nodeType: 3,
      nodeValue: value,
      remove() {
        const index = nodes.indexOf(node);
        if (index !== -1) nodes.splice(index, 1);
      }
    };
    nodes.push(node);
    return node;
  }
  const first = textNode('A');
  textNode('\u200b');
  const last = textNode('B');
  const selection = {
    rangeCount: 0,
    removeAllRanges() { this.rangeCount = 0; },
    addRange(range) { this.range = range; this.rangeCount = 1; }
  };
  const document = {
    createTreeWalker() {
      let index = 0;
      return { nextNode: () => nodes[index++] || null };
    },
    createRange() {
      return {
        setStart(container, offset) {
          this.startContainer = container;
          this.startOffset = offset;
        },
        collapse() {}
      };
    }
  };
  const window = { getSelection: () => selection };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/autocomplete.js'), 'utf8'), {
    window, document, NodeFilter: { SHOW_TEXT: 4 }
  });

  window.BibleAutocomplete.setCaretOffset({}, 2);

  assert.equal(nodes.includes(first), true);
  assert.equal(nodes.some(node => node.nodeValue === '\u200b'), false);
  assert.equal(selection.range.startContainer, last);
  assert.equal(selection.range.startOffset, 1);
});

test('anchors that absorbed typed text are stripped and never shift DOM offsets', () => {
  const nodes = [];
  function textNode(value) {
    const node = {
      nodeType: 3,
      nodeValue: value,
      remove() {
        const index = nodes.indexOf(node);
        if (index !== -1) nodes.splice(index, 1);
      }
    };
    nodes.push(node);
    return node;
  }
  textNode('Gn 1:1\n');
  // Text typed right after an Enter lands inside the zero-width anchor node.
  const typed = textNode('​Gn 1:2');
  const tail = textNode('\nGn 1:3');
  const selection = {
    rangeCount: 0,
    removeAllRanges() { this.rangeCount = 0; },
    addRange(range) { this.range = range; this.rangeCount = 1; }
  };
  const document = {
    createTreeWalker() {
      let index = 0;
      return { nextNode: () => nodes[index++] || null };
    },
    createRange() {
      return {
        setStart(container, offset) {
          this.startContainer = container;
          this.startOffset = offset;
        },
        collapse() {}
      };
    },
    createTextNode: nodeValue => ({ nodeValue })
  };
  const window = { getSelection: () => selection };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/autocomplete.js'), 'utf8'), {
    window, document, NodeFilter: { SHOW_TEXT: 4 }
  });

  // Offset 9 in stripped text = "Gn 1:1\nGn" -> inside the typed node, after "Gn".
  window.BibleAutocomplete.setCaretOffset({}, 9);

  assert.equal(typed.nodeValue, 'Gn 1:2');
  assert.equal(nodes.includes(tail), true);
  assert.equal(selection.range.startContainer, typed);
  assert.equal(selection.range.startOffset, 2);
});

test('plain-text newline insertion keeps a newline text node for editor serialization', () => {
  const inserted = [];
  const range = {
    deleteContents() {},
    insertNode(node) {
      node.parentElement = { closest: () => null };
      node.parentNode = {
        insertBefore(anchor) {
          inserted.push(anchor);
        }
      };
      inserted.push(node);
    }
  };
  const selection = {
    rangeCount: 1,
    getRangeAt: () => range,
    removeAllRanges() {},
    addRange() {}
  };
  const document = {
    createTextNode: nodeValue => ({ nodeValue }),
    createRange: () => ({ setStart() {}, collapse() {} }),
    execCommand() { throw new Error('newline should not use browser block markup'); }
  };
  const window = { getSelection: () => selection };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/autocomplete.js'), 'utf8'), {
    window, document, NodeFilter: { SHOW_TEXT: 4 }
  });

  window.BibleAutocomplete.insertPlainText('\n');

  assert.deepEqual(inserted.map(node => node.nodeValue), ['\n', '\u200b']);
});

test('accepting a suggestion restores the caret at the ghost after focus moved elsewhere', () => {
  const ghost = { textContent: 'que', remove() { this.removed = true; } };
  const selection = {
    rangeCount: 0,
    removeAllRanges() { this.rangeCount = 0; },
    addRange(range) { this.range = range; this.rangeCount = 1; }
  };
  const root = {
    querySelector: () => ghost,
    focus() { this.focused = true; }
  };
  const document = {
    createRange: () => ({
      setStartBefore(node) { this.before = node; },
      collapse() {}
    }),
    execCommand(command, ui, text) {
      assert.equal(root.focused, true);
      assert.equal(selection.range.before, ghost);
      assert.equal(ghost.removed, true);
      assert.equal(text, 'que ');
      return true;
    }
  };
  const window = { getSelection: () => selection };
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/autocomplete.js'), 'utf8'), { window, document });

  assert.equal(window.BibleAutocomplete.acceptGhost(root), true);
});
