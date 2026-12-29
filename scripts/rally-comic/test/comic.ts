// @ts-expect-error Node built-ins only exist in the test runner.
import { strict as assert } from 'node:assert';
import { Loading, partOf } from '../src/app/loading.ts';
import { CHALLENGES, Challenges, rank, type Scene } from '../src/game/challenges.ts';
import { newCarState } from '../src/physics/state.ts';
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
assert.equal(new Set(CHALLENGES.map(c => c.id)).size, 26);
assert.equal(rank(24).title, 'أسطورة عبودين');
assert.equal(rank(26).next, 0);
const world = new World(), q = new Challenges(world);
for (const c of CHALLENGES) {
  const s = q.begin(c);
  assert([s.x, s.y, s.h].every(Number.isFinite), c.id);
}
const car = newCarState(), traffic = { passed: 4 };
const scene = { traffic } as unknown as Scene;
const rain = CHALLENGES.find(c => c.id === 'rainline')!;
q.start(rain, scene.traffic, car);
traffic.passed += 6;
q.step(1/60, car, [], scene);
assert(q.done.has('rainline'));
const neon = CHALLENGES.find(c => c.id === 'neon')!;
q.start(neon, null, car);
Object.assign(car, q.begin(neon), { speed: 11, vx: 8, vy: 11, yaw: 0 });
car.wheels[2].contact = car.wheels[3].contact = true;
for (let k = 0; k < 725; k++) q.step(1/60, car, [], scene);
assert(q.done.has('neon'));
