// Smaller data packs for phones: node shrink_packs.mjs <assets in> <assets out>
//  veg: the finest level of every plant is replaced by the second one; driver: only the simple shape that is seen through the windows
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { MeshoptEncoder } from 'meshoptimizer/encoder'; import { MeshoptDecoder } from 'meshoptimizer/decoder';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const [, , IN, OUT] = process.argv;
function read(f) {
  const d = fs.readFileSync(path.join(IN, f)), n = d.readUInt32LE(4), h = JSON.parse(d.toString('utf8', 8, 8 + n)), base = 8 + n, A = {};
  for (const [k, e] of Object.entries(h.arrays)) { let b = d.subarray(base + e.offset, base + e.offset + e.bytes); if (e.codec !== 'raw') b = zlib.gunzipSync(b); if (e.codec === 'mvgz' || e.codec === 'migz') { const o = new Uint8Array(e.count * e.stride); (e.codec === 'mvgz' ? MeshoptDecoder.decodeVertexBuffer : MeshoptDecoder.decodeIndexBuffer)(o, e.count, e.stride, new Uint8Array(b)); b = o; } A[k] = new Uint8Array(b); }
  return { h, A };
}
function write(f, { h, A }) {
  const blobs = []; let off = 0;
  for (const [k, e] of Object.entries(h.arrays)) {
    const a = A[k], rows = e.shape[0], stride = a.length / rows; let best = zlib.gzipSync(a, { level: 9 }), codec = 'gz'; delete e.count; delete e.stride;
    if (/^(vb|morph_pos|inst)$/.test(k)) { const m = zlib.gzipSync(MeshoptEncoder.encodeVertexBuffer(a, rows, stride), { level: 9 }); if (m.length < best.length) { best = m; codec = 'mvgz'; e.count = rows; e.stride = stride; } }
    if (k === 'ib') { const m = zlib.gzipSync(MeshoptEncoder.encodeIndexBuffer(a, rows, stride), { level: 9 }); if (m.length < best.length) { best = m; codec = 'migz'; e.count = rows; e.stride = stride; } }
    Object.assign(e, { codec, offset: off, bytes: best.length, rawBytes: a.length }); const pad = Buffer.alloc((8 - best.length % 8) % 8); blobs.push(best, pad); off += best.length + pad.length;
  }
  let j = Buffer.from(JSON.stringify(h)); j = Buffer.concat([j, Buffer.alloc((8 - (8 + j.length) % 8) % 8, 32)]); const head = Buffer.alloc(8); head.write('VPK1', 'latin1'); head.writeUInt32LE(j.length, 4);
  fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), Buffer.concat([head, j, ...blobs]));
  console.log(f, (fs.statSync(path.join(IN, f)).size / 1e6).toFixed(1), '->', (fs.statSync(path.join(OUT, f)).size / 1e6).toFixed(1), 'MB');
}
/** Keeps the listed pieces of the index buffer (objects with first, count) and only the vertices they use; the order stays. Returns the new number of every old vertex. */
function compact(P, pieces) {
  const ib = new Uint32Array(P.A.ib.buffer, P.A.ib.byteOffset, P.A.ib.length / 4), vb = P.A.vb, S = 20, nv = vb.length / S, used = new Uint8Array(nv), at = new Map(); let n = 0;
  for (const q of pieces) { const k = q.first + ':' + q.count; if (at.has(k)) continue; at.set(k, n); n += q.count; for (let i = q.first; i < q.first + q.count; i++) used[ib[i]] = 1; }
  const to = new Uint32Array(nv + 1); let m = 0; for (let i = 0; i < nv; i++) { to[i] = m; m += used[i]; } to[nv] = m;
  const V = new Uint8Array(m * S), I = new Uint32Array(n); for (let i = 0; i < nv; i++) if (used[i]) V.set(vb.subarray(i * S, i * S + S), to[i] * S);
  for (const [k, o] of at) { const [f, c] = k.split(':').map(Number); for (let i = 0; i < c; i++) I[o + i] = to[ib[f + i]]; } for (const q of pieces) q.first = at.get(q.first + ':' + q.count) ?? q.first;
  P.A.vb = V; P.A.ib = new Uint8Array(I.buffer); P.h.arrays.vb.shape = [m, S]; P.h.arrays.ib.shape = [n]; return { to, used };
}
{ // ---- plants
  const P = read('veg/veg.pack'), all = [], seen = new Set();
  for (const v of Object.values(P.h.meta.variants)) { if (v.lods.length > 1) v.lods[0] = { ...v.lods[1], until: v.lods[0].until, parts: v.lods[1].parts.map(p => ({ ...p })) }; for (const l of v.lods) for (const p of l.parts) if (!seen.has(p)) { seen.add(p); all.push(p); } }
  // `first` of equal pieces must be looked up before it is changed
  const copy = all.map(p => ({ first: p.first, count: p.count })); compact(P, copy); all.forEach((p, i) => { p.first = copy[i].first; }); write('veg/veg.pack', P);
}
{ // ---- driver
  const P = read('car/driver.pack'), m = P.h.meta, pieces = [], M = m.morph; for (const n of m.nodes) { n.draws = n.draws.filter(d => (d.lod ?? 0) === 1); pieces.push(...n.draws); }
  const { to, used } = compact(P, pieces);
  if (M) {
    const first = M.first ?? 0, count = M.count ?? P.h.arrays.morph_pos.shape[1], A = M.angles.length, g = M.grip, rows = [], keep = (from, n, base) => { for (let i = 0; i < n; i++) if (used[from + i]) rows.push(base + i); }; for (let a = 0; a < A; a++) keep(first, count, a * count);
    const G = g ? (P.h.arrays.morph_pos.shape[0] - A * count) / g.count : 0; for (let s = 0; s < G; s++) keep(g.first, g.count, A * count + s * g.count);
    for (const [k, S] of [['morph_pos', 8], ['morph_nrm', 2]]) { const o = new Uint8Array(rows.length * S), src = P.A[k]; rows.forEach((r, i) => o.set(src.subarray(r * S, r * S + S), i * S)); P.A[k] = o; P.h.arrays[k].shape[0] = rows.length; }
    M.count = to[first + count] - to[first]; M.first = to[first]; if (g) { const f = g.first; g.count = to[f + g.count] - to[f]; g.first = to[f]; }
    // the shader reads the normals as whole words
    const pad = (4 - P.A.morph_nrm.length % 4) % 4; if (pad) { const o = new Uint8Array(P.A.morph_nrm.length + pad); o.set(P.A.morph_nrm); P.A.morph_nrm = o; P.h.arrays.morph_nrm.shape[0] += pad / 2; }
  }
  write('car/driver.pack', P);
}
