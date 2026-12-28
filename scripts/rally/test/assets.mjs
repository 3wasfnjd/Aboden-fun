// Run after build with node test/assets.mjs dist/assets
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { read } from '../tools/shas/squeeze.mjs';

const root = process.argv[2];
const files = JSON.parse(fs.readFileSync(root+'/manifest.json')).files;
const cars = files.filter(f => f.path.endsWith('/exterior.pack'));
const heads = files.filter(f => f.path.endsWith('/shemagh.pack'));
assert.equal(cars.length,7);
assert.equal(heads.length,4);

for (const file of [...cars,...heads]) {
  const { h, A } = read(file.path), ib = new Uint32Array(A.ib.buffer);
  const count = A.vb.length/20;
  for (const i of ib) assert(i < count, file.path+' index '+i);
  const totals = [0,0,0];
  for (const node of h.meta.nodes) for (const d of node.draws) {
    assert(d.first >= 0 && d.first+d.count <= ib.length && d.count%3 === 0);
    totals[d.lod] += d.count/3;
  }
  const [near, mid, far] = totals;
  if (h.meta.set === 'exterior') {
    assert(near >= 60000 && near <= 80000);
    assert(mid >= 20000 && mid <= 30000);
    assert(far > 0 && far < 8000);
  } else {
    assert(near > 50000 && mid > 0 && mid < 4000);
  }
  console.log(file.path, totals);
}
for (const name of ['farm','things']) {
  const { h, A } = read('desert/'+name+'.pack'), ib = new Uint32Array(A.ib.buffer);
  for (const i of ib) assert(i < A.vb.length/20);
  for (const [first,count] of Object.values(h.meta.items)) assert(count && first+count <= ib.length);
}
const first = files.filter(f => /^(car|j79|desert|grade|audio|man\/2)\//.test(f.path) && f.path !== 'audio/crash.pack');
const size = list => list.reduce((s,f) => s+f.bytes,0);
console.log('First assets',size(first),'all',size(files));
assert(size(first) < 13.5e6);
