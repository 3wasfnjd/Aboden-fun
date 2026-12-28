import { build } from 'vite'; import { spawnSync } from 'node:child_process';
await build({ configFile: false, logLevel: 'error', publicDir: false, build: { ssr: 'test/signs.entry.ts', outDir: '/tmp/signs_test', emptyOutDir: true, minify: false } });
process.exit(spawnSync('node', ['/tmp/signs_test/signs.entry.js', ...process.argv.slice(2)], { stdio: 'inherit' }).status);
