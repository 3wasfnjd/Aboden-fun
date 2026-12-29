// @ts-expect-error Node built-ins only exist in the test runner.
import { strict as assert } from 'node:assert';
import { Loading, partOf } from '../src/app/loading.ts';
import { CHALLENGES, Challenges, rank } from '../src/game/challenges.ts';
import { World } from '../src/world/world.ts';

assert.equal(partOf('j79/car.pack'), 'Car');
assert.equal(partOf('city/ground.avif'), 'Land');
for (const audio of [false, true]) {
  const log: number[] = [];
  const loader = new Loading(x => log.push(x), () => '', () => true, audio);
  loader.arrived(.2, 'city/ground.avif');
  loader.arrived(.1, 'city/ground.avif');
  loader.arrived(1, 'j79/car.pack');
  for (const name of ['Stage', 'Land', 'Car', 'Light', ...(audio ? ['Sound'] : []), 'Shaders']) {
    await loader.run(name, 1, () => loader.part(name, .5));
  }
  assert.equal(log.at(-1), .995);
  assert(log.every((x, i) => x <= 1 && (!i || x >= log[i-1])));
}
assert.equal(new Set(CHALLENGES.map(c => c.id)).size, 24);
assert.equal(rank(24).title, 'أسطورة عبودين');
assert.equal(rank(24).next, 0);
const world = new World(), q = new Challenges(world);
for (const c of CHALLENGES) {
  const s = q.begin(c);
  assert([s.x, s.y, s.h].every(Number.isFinite), c.id);
}
