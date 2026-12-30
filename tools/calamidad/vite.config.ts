import { defineConfig } from 'vite';
/** Visor aparte del juego: pnpm exec vite --config tools/calamidad/vite.config.ts */
export default defineConfig({ root: import.meta.dirname, base: './', build: { target: 'es2022', outDir: '../../dist-calamidad', emptyOutDir: true, chunkSizeWarningLimit: 2000 }, server: { port: 5175 } });
