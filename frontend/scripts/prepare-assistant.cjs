'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..', '..');
const modules = path.join(__dirname, '..', 'node_modules');
const target = path.join(root, 'src', 'js', 'assistant-engine');
fs.mkdirSync(target, { recursive: true });
for (const [source, name] of [
  ['@huggingface/transformers/dist/transformers.min.js', 'transformers.mjs'],
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.mjs'],
  ['onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.wasm'],
]) {
  fs.copyFileSync(path.join(modules, ...source.split('/')), path.join(target, name));
}
console.log('Motor de IA preparado em ' + target);
