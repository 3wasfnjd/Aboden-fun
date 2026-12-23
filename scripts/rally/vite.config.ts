import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5200, strictPort: true, hmr: false }, build: { target: 'es2023', chunkSizeWarningLimit: 4000, assetsDir: 'code' } });
