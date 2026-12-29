// The committed comic assets are the source of truth. Never restage old JS.
import { cpSync, statSync } from 'node:fs';
const base = '../../public/games/ezbin-comic';
for (const dir of ['brand','assets','shemagh']) {
  cpSync(base + '/' + dir, 'dist/' + dir, { recursive: true });
}
for (const path of ['brand/aboden-games-white.svg','brand/chase.webp',
  'assets/j79/car.pack','assets/audio/audio.pack','assets/city/ground.avif']) {
  if (!statSync('dist/' + path).size) throw Error(path);
}
