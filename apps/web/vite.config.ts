import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:4000' } },
  // Production build goes to the API's `public` folder, which Express serves with express.static.
  // publicDir (apps/web/public = source assets) is copied INTO it; the source folder itself is never written.
  build: { outDir: fileURLToPath(new URL('../api/public', import.meta.url)), emptyOutDir: true },
});
