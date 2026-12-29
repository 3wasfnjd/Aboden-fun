// @ts-expect-error Node built-ins are only available in this test runner.
import { readFileSync, existsSync } from 'node:fs';
import { parsePack } from '../src/core/pack.ts';
import { Synth } from '../src/audio/synth.ts';
import { BLOCK } from '../src/audio/dsp.ts';
import { motors } from '../src/audio/motors.ts';
// @ts-expect-error Node built-ins are only available in this test runner.
import { strict as assert } from 'node:assert';

const file = 'assets/audio/audio.pack';
const bytes = readFileSync((existsSync('dist/' + file) ? 'dist/' : '../../public/games/ezbin-comic/') + file);
const pack = parsePack(new Uint8Array(bytes));
const arrays: import('../src/audio/kit.ts').SoundArrays = {};
for (const k in pack.entries) arrays[k] = { shape: pack.shape(k), data: await pack.get(k) as Float32Array };
const { engine } = new Synth({ meta: pack.meta, arrays });
const signatures = new Set();
for (const id of ['shas', ...Object.keys(motors)]) {
  if (id !== 'shas') engine.select(id);
  engine.snap(3200);
  const d = { rpm: 3200, throttle: .85, gear: 2, speed: 18, limiter: false,
    spark: 1, boost: .9, clutch: 0, jolt: 0, air: 0 };
  let energy = 0, whistle = 0;
  const start = engine['count'];
  for (let f = 0; f < 120; f++) {
    if (f === 85) { engine.shift(true); d.throttle = .12; }
    engine.begin();
    engine.block(d, 0);
    engine.block(d, BLOCK);
    engine.frame();
    for (const s of engine.wall) energy += s * s;
    for (const s of engine.whistle) whistle += s * s;
  }
  assert(Number.isFinite(energy) && energy > 0);
  assert.equal(whistle > 0, ['shas', 'lexus'].includes(id));
  const fires = engine['count'] - start;
  const count = motors[id]?.bank.length ?? 5;
  console.log(id, count, fires, energy.toFixed(4));
  assert(Math.abs(fires - 120 * BLOCK * 2 / 48000 * 3200 * count / 120) < 4);
  signatures.add(energy.toFixed(3));
}
assert.equal(signatures.size, 8);
