import { defineConfig } from 'vite';

// base relativa: el mismo dist/ sirve en web, dentro de Electron (file://) y en Capacitor.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022', chunkSizeWarningLimit: 4500,
    // La física y el motor cambian poco: aparte, el navegador los conserva entre versiones y los baja a la vez.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'fisica', test: /@dimforge/ }, { name: 'motor', test: /node_modules[\\/]three/ }] } } },
  },
  server: { port: 5173 },
});
