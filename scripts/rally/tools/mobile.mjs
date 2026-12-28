import { repairCharts } from './charts.mjs';
// node tools/mobile.mjs original/assets dist/assets (separate directories)
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptSimplifier as mesh } from 'meshoptimizer/simplifier';
import { read, write } from './shas/squeeze.mjs';
import { bake } from './normal.mjs';

await mesh.ready;
const [, , source, dest] = process.argv;
if (path.resolve(source) === path.resolve(dest)) throw Error('Keep the original packs separate');

function replace(pack, key, data, width = 1) {
  pack.A[key] = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  pack.h.arrays[key].shape[0] = data.length / width;
}

function geometry(file, head) {
  const pack = read(file), { meta } = pack.h, { vb, ib } = pack.A;
  if (meta.triangles?.lod2) throw Error('Already optimized: ' + file);
  const input = new Uint32Array(ib.buffer), count = vb.length / 20;
  const pos = new Float32Array(count * 3), attr = new Float32Array(count * 4);
  const view = new DataView(vb.buffer);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 2; k++) {
      attr[4*i+k] = view.getInt16(i*20+8+k*2, true) / 32767;
      attr[4*i+k+2] = view.getUint16(i*20+16+k*2, true) / 65535;
    }
  }
  const draws = meta.nodes.flatMap(n => n.draws.filter(d => !d.lod));
  const original = draws.reduce((sum, d) => sum + d.count / 3, 0);
  const goals = head ? [original, 3400] : [78000, 27500, 7350];
  const totals = goals.map(() => 0), cache = new Map(), chunks = [];
  let length = 0;
  for (const node of meta.nodes) {
    const old = node.draws.filter(d => !d.lod);
    node.draws = [];
    for (const d of old) {
      // Front and rear wheels share index ranges. Keep that sharing at each level.
      if (!cache.has(d.first)) {
        let ids = input.slice(d.first, d.first + d.count);
        for (const i of ids) for (let k = 0; k < 3; k++)
          pos[i*3+k] = view.getUint16(i*20+k*2, true) / 65535 * node.size[k];
        const levels = [];
        for (const [lod, goal] of goals.entries()) {
          const target = Math.max(3, 3 * Math.round(goal / original * d.count / 3));
          if (target < ids.length) {
            ids = mesh.simplifyWithAttributes(ids, pos, 3, attr, 4,
              [.025, .025, .3, .3], null, target, 1, ['Sparse','Permissive','Prune'])[0];
          }
          if (!ids.length) break;
          levels.push({ first: length, count: ids.length, lod });
          chunks.push(ids);
          length += ids.length;
        }
        cache.set(d.first, levels);
      }
      for (const level of cache.get(d.first)) {
        totals[level.lod] += level.count / 3;
        node.draws.push({ ...d, ...level });
      }
    }
  }
  console.log(file, original, totals);
  const indices = new Uint32Array(length);
  let offset = 0;
  for (const chunk of chunks) { indices.set(chunk, offset); offset += chunk.length; }
  const fixed = repairCharts(vb, input, draws, indices);
  if (!head) bake(fixed, input, draws, indices, meta.nodes, path.join(dest, path.dirname(file)));
  const [map, used] = mesh.compactMesh(indices);
  const vertices = new Uint8Array(20 * used);
  for (let i = 0; i < map.length; i++) if (map[i] < used)
    vertices.set(fixed.subarray(i*20, i*20+20), map[i]*20);
  replace(pack, 'vb', vertices, 20);
  replace(pack, 'ib', indices);
  meta.triangles = Object.fromEntries(totals.map((n, i) => ['lod'+i, n]));
  write(file, pack);
}

for (const f of fs.readdirSync(source)) {
  if (fs.existsSync(path.join(source, f, 'exterior.pack'))) geometry(f + '/exterior.pack', false);
}
for (const id of fs.readdirSync(source + '/man')) geometry('man/' + id + '/shemagh.pack', true);


// Traffic and patrols share the same vertex stream. Preserve material colors,
// all sign/camp ranges and vertex order within each triangle.
const things = read('desert/things.pack');
const { vb, ib } = things.A, half = new Float16Array(vb.buffer), raw = new Uint32Array(ib.buffer);
const xyz = new Float32Array(3 * vb.length / 20), rgb = new Float32Array(xyz.length);
for (let i = 0; i < vb.length/20; i++) for (let k = 0; k < 3; k++) {
  xyz[i*3+k] = half[i*10+k];
  rgb[i*3+k] = vb[i*20+12+k]/255;
}
const items = things.h.meta.items;
let end = 0;
for (const [key, [first, length]] of Object.entries(items)) {
  let ids = raw.slice(first, first+length);
  if (key.startsWith('car')) {
    const budget = key.endsWith('_far') ? 1300 : 6300;
    if (ids.length > budget*3) ids = mesh.simplifyWithAttributes(ids, xyz, 3, rgb, 3,
      [.04,.04,.04], null, budget*3, .15, ['Sparse','Permissive','Prune'])[0];
  }
  items[key] = [end, ids.length];
  raw.set(ids, end);
  end += ids.length;
}
const indices = raw.subarray(0, end), [remap, used] = mesh.compactMesh(indices);
const vertices = new Uint8Array(20*used);
for (let i = 0; i < remap.length; i++) if (remap[i] < used)
  vertices.set(vb.subarray(i*20,i*20+20), remap[i]*20);
replace(things, 'vb', vertices, 20);
replace(things, 'ib', indices);
write('desert/things.pack', things);
write('desert/farm.pack', read('desert/farm.pack'));

// One film grain tile, original spark and window, resampled log color table.
const film = read('grade/film.pack'), { grain, lut } = film.h.meta;
for (const width of grain.widths) if (width !== 1600) {
  delete film.h.arrays['grain_'+width];
  delete film.A['grain_'+width];
}
grain.scale = [grain.scale[grain.widths.indexOf(1600)]];
grain.widths = [1600];
const n = 36, old = new Float16Array(film.A.lut.buffer), table = new Float16Array(n**3*4);
for (let i = 0; i < n**3; i++) {
  const coords = [1,n,n*n].map(s => (Math.floor(i/s)%n)*(lut.size-1)/(n-1));
  for (let c = 0; c < 4; c++) {
    let sum = 0;
    for (let corner = 0; corner < 8; corner++) {
      let w = 1, idx = 0;
      coords.forEach((v,k) => {
        const a = Math.floor(v), high = (corner>>k)&1;
        w *= high ? v-a : 1-(v-a);
        idx += Math.min(a+high,lut.size-1)*lut.size**k;
      });
      sum += old[4*idx+c]*w;
    }
    table[4*i+c] = sum;
  }
}
lut.size = n;
film.h.arrays.lut.shape = [n,n,n,4];
replace(film, 'lut', table, n*n*4);
write('grade/film.pack', film);
