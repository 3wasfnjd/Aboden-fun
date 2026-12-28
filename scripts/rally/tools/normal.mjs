// Bake the difference between original and simplified interpolated normals in
// the existing UV atlas. Reject flipped charts and large deviations at seams.
import fs from 'node:fs';
import path from 'node:path';

const size = 1024;
function oct(x, y) {
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) [x, y] = [(1-Math.abs(y))*Math.sign(x || 1), (1-Math.abs(x))*Math.sign(y || 1)];
  const len = Math.hypot(x,y,z);
  return [x/len,y/len,z/len];
}

export function bake(vb, old, draws, indices, nodes, dir) {
  const v = new DataView(vb.buffer), source = new Float32Array(size*size*3);
  const out = Buffer.alloc(size*size*3, Buffer.from([128,128,255]));
  function vertex(id) {
    const o = 20*id;
    return [v.getUint16(o+16,true)*size/65535-.5, v.getUint16(o+18,true)*size/65535-.5,
      ...oct(v.getInt16(o+8,true)/32767, v.getInt16(o+10,true)/32767),
      ...oct(v.getInt8(o+12)/127,v.getInt8(o+13)/127), Math.sign(v.getInt8(o+14))];
  }
  function raster(ib, list, high) {
    const seen = new Set();
    for (const d of list) {
      if (d.lod || d.kind !== 'opaque' || seen.has(d.first)) continue;
      seen.add(d.first);
      for (let i = d.first; i < d.first+d.count; i+=3) {
        const a = vertex(ib[i]), b = vertex(ib[i+1]), c = vertex(ib[i+2]);
        const dx = b[0]-a[0], dy = b[1]-a[1], ex = c[0]-a[0], ey = c[1]-a[1];
        const det = dx*ey-dy*ex;
        if (Math.abs(det) < .02 || Math.max(Math.abs(dx), Math.abs(dy), Math.abs(ex), Math.abs(ey)) > 300) continue;
        const lo = Math.ceil(Math.min(a[0],b[0],c[0])), hi = Math.max(a[0],b[0],c[0]);
        const top = Math.ceil(Math.min(a[1],b[1],c[1])), end = Math.max(a[1],b[1],c[1]);
        for (let y = top; y <= end; y++) for (let x = lo; x <= hi; x++) {
          const u = ((x-a[0])*ey-(y-a[1])*ex)/det, w = ((y-a[1])*dx-(x-a[0])*dy)/det;
          if (u < 0 || w < 0 || u+w > 1) continue;
          const at = 3*(x+y*size), mix = k => a[k]*(1-u-w)+b[k]*u+c[k]*w;
          const nx = mix(2), ny = mix(3), nz = mix(4);
          if (high) { source[at]=nx; source[at+1]=ny; source[at+2]=nz; continue; }
          const X=source[at], Y=source[at+1], Z=source[at+2];
          if (X*nx+Y*ny+Z*nz < .80 || b[8] !== a[8] || c[8] !== a[8]) continue;
          const tx=mix(5), ty=mix(6), tz=mix(7);
          out[at] = Math.round(128+110*((X-nx)*tx+(Y-ny)*ty+(Z-nz)*tz));
          out[at+1] = Math.round(128+110*a[8]*(X*(ny*tz-nz*ty)+Y*(nz*tx-nx*tz)+Z*(nx*ty-ny*tx)));
        }
      }
    }
  }
  raster(old, draws, true);
  raster(indices, nodes.flatMap(n => n.draws), false);
  fs.writeFileSync(path.join(dir,'normal.rgb'), out);
}
