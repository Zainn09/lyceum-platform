import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` makes the real app (served by the API server).
// `npm run build:demo` makes one self-contained HTML file with an in-browser
// demo backend, for sharing a preview with no server.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    plugins: [react(), ...(demo ? [viteSingleFile()] : [])],
    define: demo ? { 'import.meta.env.VITE_DEMO': JSON.stringify('1') } : {},
    server: {
      fs: { allow: ['..'] },
      proxy: { '/api': 'http://localhost:8080', '/socket.io': { target: 'ws://localhost:8080', ws: true } }
    },
    build: { outDir: demo ? 'dist-demo' : 'dist', chunkSizeWarningLimit: 900, ...(demo && { assetsInlineLimit: 100_000_000 }) }
  };
});
