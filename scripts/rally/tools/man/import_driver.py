"""Convert a seat-aligned glTF 2.0 binary to a driver set. See DRIVER.md."""
import argparse
import gzip
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ARMS = ['Pelvis', 'Spine', 'Clavicle', 'Shoulder', 'UpperArm', 'Forearm', 'Wrist', 'Hand']
LEGS = ['Pelvis', 'Thigh', 'Shin', 'Foot']
CHAINS = [[name if name in ('Pelvis', 'Spine') else name + side for name in bones]
          for bones in (ARMS, LEGS) for side in ('.R', '.L')]
CHAINS.append(['Pelvis', 'Spine', 'Neck', 'Head'])


def encode(weights):
    active = [(name, float(w)) for name, w in weights if w > .0001]
    if not active or len(active) > 2:
        raise ValueError(f'Expected one or two bone influences, got {active}')
    for channel, chain in enumerate(CHAINS, 1):
        if all(n in chain for n, _ in active):
            indices = [chain.index(n) for n, _ in active]
            if max(indices) - min(indices) > 1:
                continue
            p = sum(i*w for i, (_, w) in zip(indices, active)) / sum(w for _, w in active)
            return channel * 8192 + round(p * 1024)
    raise ValueError(f'Bones must be adjacent in one chain: {active}')


def octahedral(normals, scale):
    a = normals / np.maximum(1e-8, abs(normals).sum(axis=1, keepdims=True))
    uv = a[:, :2].copy()
    lower = a[:, 2] < 0
    uv[lower] = (1 - abs(uv[lower, ::-1])) * np.where(uv[lower] >= 0, 1, -1)
    return np.rint(uv * scale)


def convert(src, template, out):
    data = src.read_bytes()
    magic, version, size, n, kind = struct.unpack_from('<4sIII4s', data)
    if (magic, version, size, kind) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError('Expected GLB 2.0')
    doc = json.loads(data[20:20+n])
    binary = data[28+n:]
    if len(doc['meshes']) != 1 or len(doc['meshes'][0]['primitives']) != 1:
        raise ValueError('Join the driver into one triangle primitive with one atlas')
    prim = doc['meshes'][0]['primitives'][0]
    if prim.get('mode', 4) != 4 or 'JOINTS_1' in prim['attributes']:
        raise ValueError('Use triangles with at most two influences')
    skin = doc['skins'][0]
    names = [doc['nodes'][k]['name'] for k in skin['joints']]
    missing = set(sum(CHAINS, [])) - set(names)
    if missing:
        raise ValueError('Missing bones: ' + ', '.join(sorted(missing)))

    def accessor(index):
        a = doc['accessors'][index]
        v = doc['bufferViews'][a['bufferView']]
        dt = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']])
        width = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]
        offset = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        array = np.ndarray((a['count'], width), dtype=dt, buffer=binary, offset=offset,
                           strides=(v.get('byteStride', width * dt.itemsize), dt.itemsize))
        return array / np.iinfo(dt).max if a.get('normalized') else array

    attrs = prim['attributes']
    pos, normals, tangents, uv, joints, weights = [
        accessor(attrs[k]) for k in ('POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')]
    idx = accessor(prim['indices']).ravel().astype('<u4')
    if len(idx) % 3 or len(idx) > 75000 or idx.max() >= len(pos):
        raise ValueError('Invalid indices or over 25,000 triangles')
    if not all(np.isfinite(a).all() for a in (pos, normals, tangents, uv, weights)):
        raise ValueError('Invalid vertex data')
    if uv.min() < 0 or uv.max() > 1:
        raise ValueError('UV out of atlas')
    # glTF to the car frame, right, forward, up
    def rotate(a):
        return np.stack([-a[:, 0], a[:, 2], a[:, 1]], axis=1)
    xyz = rotate(pos)
    lo = xyz.min(axis=0)
    extent = np.maximum(xyz.max(axis=0) - lo, .00001)
    if extent.max() > 2 or abs(xyz).max() > 2:
        raise ValueError('Check units and apply transforms')
    vb = np.zeros((len(xyz), 20), dtype='u1')
    def put(i, value, dtype):
        raw = np.ascontiguousarray(value, dtype=dtype).view('u1').reshape(len(vb), -1)
        vb[:, i:i + raw.shape[1]] = raw
    put(0, np.rint(65535 * (xyz - lo) / extent), '<u2')
    put(6, [encode((names[j], w) for j, w in zip(js, ws)) for js, ws in zip(joints, weights)], '<u2')
    put(8, octahedral(rotate(normals), 32767), '<i2')
    put(12, octahedral(rotate(tangents), 127), 'i1')
    put(14, -127 * tangents[:, 3], 'i1')
    put(16, np.rint(65535 * uv), '<u2')
    old = template.read_bytes()
    body = json.loads(old[8:8+int.from_bytes(old[4:8], 'little')])['meta']['body']
    draw = dict(kind='opaque', first=0, count=len(idx), hero=0, lod=0, name='cloth_opaque')
    node = dict(name='cloth', parent=None, lo=lo.tolist(), size=extent.tolist(),
                pivot=[0]*3, axes=np.eye(3).tolist(), draws=[draw])
    meta = dict(set='driver', atlas=1024, plain=True, nodes=[node], body=body)
    blobs, arrays = bytearray(), {}
    for k, a, dtype in [('vb', vb, 'u8'), ('ib', idx, 'u32')]:
        compressed = gzip.compress(a.tobytes(), mtime=0)
        arrays[k] = dict(shape=a.shape, dtype=dtype, codec='gz', offset=len(blobs),
                         bytes=len(compressed), rawBytes=a.nbytes)
        blobs.extend(compressed)
    header = json.dumps(dict(meta=meta, arrays=arrays)).encode()
    header += b' ' * (-len(header) % 8)
    material = doc['materials'][prim['material']]
    def texture(slot):
        image = doc['images'][doc['textures'][slot['index']]['source']]
        view = doc['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        im = Image.open(io.BytesIO(binary[start:start+view['byteLength']]))
        if max(im.size) > 2048:
            raise ValueError('Texture exceeds 2048')
        return im.convert('RGB').resize((1024, 1024), Image.Resampling.LANCZOS)
    base = texture(material['pbrMetallicRoughness']['baseColorTexture'])
    normal = texture(material['normalTexture'])
    orm = Image.new('RGB', (64, 64), (0, 215, 0))
    out.mkdir(parents=True, exist_ok=False)
    for suffix, image in [('base', base), ('nrm', normal), ('orm', orm)]:
        image.save(out / f'driver_{suffix}.avif', quality=83, subsampling='4:4:4')
    (out / 'driver.pack').write_bytes(b'VPK1' + struct.pack('<I', len(header)) + header + blobs)
    print(len(idx)//3, 'triangles,', sum(p.stat().st_size for p in out.iterdir()), 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('model', 'template', 'output'):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    convert(args.model, args.template, args.output)
