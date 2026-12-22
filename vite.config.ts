import { defineConfig } from 'vite';

// base relativa: el mismo dist/ sirve en web, dentro de Electron (file://) y en Capacitor.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  server: { port: 5173 },
});
