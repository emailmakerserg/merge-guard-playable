import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { NETWORKS } from './src/config.js';

// Build mode = ad network: `vite build --mode meta` resolves '@network' to src/networks/meta.js.
// Exactly one adapter ends up in the output file. scripts/build.mjs inlines everything into a single HTML file.
export default defineConfig(({ mode }) => {
  const network = NETWORKS.includes(mode) ? mode : 'preview';
  return {
    base: './',
    resolve: {
      alias: { '@network': fileURLToPath(new URL(`./src/networks/${network}.js`, import.meta.url)) },
    },
    server: { host: '127.0.0.1', port: 5176, strictPort: true },
    build: {
      outDir: `dist/play/${network}`,
      emptyOutDir: true,
      target: 'es2020', // Older phone WebViews: no syntax newer than ES2020
      modulePreload: false,
      cssCodeSplit: false,
      reportCompressedSize: false,
      chunkSizeWarningLimit: 700, // Full PixiJS bundled in a single file
      rollupOptions: { output: { format: 'iife' } }, // Plain <script>: no ES modules, works in any WebView
    },
  };
});
