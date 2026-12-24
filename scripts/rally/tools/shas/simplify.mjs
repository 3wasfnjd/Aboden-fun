// node simplify.mjs in.json: groups of {v: positions, a: attributes (n per vertex), na, i, target, error} as raw files next to it
import fs from 'fs'; import path from 'path'; import { MeshoptSimplifier as M } from 'meshoptimizer/simplifier'; await M.ready;
const f = process.argv[2], dir = path.dirname(f), J = JSON.parse(fs.readFileSync(f)); let before = 0, after = 0;
for (const g of J) {
  const rd = (n, T) => { const b = fs.readFileSync(path.join(dir, n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, v = rd(g.v, Float32Array), a = rd(g.a, Float32Array), i = rd(g.i, Uint32Array), scale = M.getScale(v, 3);
  const [out] = M.simplifyWithAttributes(i, v, 3, a, g.na, g.weights, null, Math.max(3, Math.floor(i.length * g.target / 3) * 3), g.error / scale, g.flags ?? []); before += i.length / 3; after += out.length / 3; fs.writeFileSync(path.join(dir, g.out), Buffer.from(out.buffer, out.byteOffset, out.byteLength));
}
console.log('triangles', before, '->', after);
