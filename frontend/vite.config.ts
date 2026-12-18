import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// The Python server (serve.py, port 8791) serves the data files, the legacy
// pages and the local APIs. In development Vite forwards those to it; in
// production the app is built into ../app and served by serve.py at /app/.
const LEGACY_SERVER = 'http://127.0.0.1:8791';
const proxied =
  '^/(data|src|icons|app-health|commentary-|resource-books|magazines|dissertations|youtube|poetry|translate|musixmatch|manifest\.json|sw\.js|[^/]+\.html)';

export default defineConfig({
  base: '/app/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    outDir: '../app',
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
  server: {
    port: 5173,
    proxy: { [proxied]: { target: LEGACY_SERVER, changeOrigin: false } },
  },
});
