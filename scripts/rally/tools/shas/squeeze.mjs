// يضغط ملف الموديل: node tools/shas/squeeze.mjs <raw> <assets> shas/exterior.pack
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { MeshoptEncoder } from 'meshoptimizer/encoder'; import { MeshoptDecoder } from 'meshoptimizer/decoder';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const [, , IN, OUT] = process.argv;
export function read(f) {
  const d = fs.readFileSync(path.join(IN, f)), n = d.readUInt32LE(4), h = JSON.parse(d.toString('utf8', 8, 8 + n)), base = 8 + n, A = {};
  for (const [k, e] of Object.entries(h.arrays)) { let b = d.subarray(base + e.offset, base + e.offset + e.bytes); if (e.codec !== 'raw') b = zlib.gunzipSync(b); if (e.codec === 'mvgz' || e.codec === 'migz') { const o = new Uint8Array(e.count * e.stride); (e.codec === 'mvgz' ? MeshoptDecoder.decodeVertexBuffer : MeshoptDecoder.decodeIndexBuffer)(o, e.count, e.stride, new Uint8Array(b)); b = o; } A[k] = new Uint8Array(b); }
  return { h, A };
}
export function write(f, { h, A }) {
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
if (path.resolve(process.argv[1]) === import.meta.filename) { const f = process.argv[4]; write(f, read(f)); }
