import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5200, strictPort: true, hmr: false }, build: { target: ['es2020', 'safari15', 'chrome80'], cssTarget: ['safari15', 'chrome80'], chunkSizeWarningLimit: 4000, assetsDir: 'code' } });
