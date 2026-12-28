// Permissive collapses can put corners from distant atlas islands on one face.
// Keep the geometry, but extend the surviving UV edge across that face instead
// of sampling unrelated paint, windows and trim from the middle of the atlas.
export function repairCharts(vb, input, draws, indices) {
  const n = vb.length/20, parent = Uint32Array.from({ length:n }, (_, i) => i);
  function root(i) {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  }
  for (const d of draws) for (let i=d.first; i<d.first+d.count; i+=3) {
    const a = root(input[i]);
    parent[root(input[i+1])] = a;
    parent[root(input[i+2])] = a;
  }
  const result = new Uint8Array(vb.length + indices.length*20);
  result.set(vb);
  const clones = new Map();
  let next = n;
  function copy(id, source) {
    const key = id*n+source;
    if (clones.has(key)) return clones.get(key);
    result.set(vb.subarray(id*20,id*20+16),next*20);
    result.set(vb.subarray(source*20+16,source*20+20),next*20+16);
    clones.set(key,next);
    return next++;
  }
  for (let i=0; i<indices.length; i+=3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    const A = root(a), B = root(b), C = root(c);
    if (A === B && A === C) continue;
    const ids = [a,b,c], patches = [A,B,C];
    let main = A;
    if (B === C) main = B;
    for (let k=0; k<3; k++) {
      if (patches[k] === main) continue;
      const ref = patches[(k+1)%3] === main ? ids[(k+1)%3] : a;
      indices[i+k] = copy(ids[k], ref);
    }
  }
  return result.subarray(0,next*20);
}
