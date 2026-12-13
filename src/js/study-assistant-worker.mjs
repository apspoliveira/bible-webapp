import { env, pipeline } from './assistant-engine/transformers.mjs';

env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('./assistant-engine/ort-wasm-simd-threaded.mjs', import.meta.url).href,
  wasm: new URL('./assistant-engine/ort-wasm-simd-threaded.wasm', import.meta.url).href,
};
env.allowLocalModels = false;
env.useWasmCache = false;

let generator;
let cached = false;
self.onmessage = async (event) => {
  try {
    if (!generator) {
      self.postMessage({ type: 'progress', text: 'A preparar o modelo local. A primeira descarga pode ultrapassar 500 MB.' });
      generator = await pipeline('text-generation', 'onnx-community/Qwen2.5-0.5B-Instruct', {
        device: 'wasm',
        dtype: 'uint8',
        revision: '22942cb7d7ba4cc81bb4673549ca4d4614469b5e',
        progress_callback: (item) => {
          if (item.status === 'progress' && item.file === 'onnx/model_uint8.onnx' && Number.isFinite(item.progress)) {
            self.postMessage({ type: 'progress', text: 'A descarregar o modelo: ' + Math.floor(item.progress) + '%.' });
          }
        },
      });
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open('transformers-cache');
          const keys = await cache.keys();
          cached = keys.some((request) => request.url.includes('Qwen2.5-0.5B-Instruct') &&
            request.url.includes('22942cb7d7ba4cc81bb4673549ca4d4614469b5e') &&
            request.url.endsWith('/onnx/model_uint8.onnx'));
        } catch (error) {
          console.warn('Não foi possível verificar a cache do modelo:', error);
        }
      }
    }
    self.postMessage({ type: 'progress', text: 'A gerar resposta no dispositivo…' });
    const result = await generator(event.data.messages, { max_new_tokens: 192, do_sample: false });
    const conversation = result[0]?.generated_text;
    const answer = Array.isArray(conversation) ? conversation[conversation.length - 1]?.content : null;
    if (typeof answer !== 'string' || !answer.trim()) throw new Error('O modelo devolveu uma resposta vazia.');
    self.postMessage({ type: 'answer', answer, cached });
  } catch (error) {
    generator = null;
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
