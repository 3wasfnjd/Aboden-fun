// A fresh checkout stores the packs next to the published game. The local
// public/ directory may contain new exports which Vite has already copied.
import { cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';

for (const part of ['assets', 'shemagh', 'brand/poster.webp']) {
  const source = join('../../public/games/ezbin', part);
  if (!existsSync(source)) throw Error('Missing ezbin assets: ' + source);
  cpSync(source, join('dist', part), { recursive: true, force: false });
}
