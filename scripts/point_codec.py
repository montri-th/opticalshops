"""CityMETER · Optical Shops — `opc-points/1`: the outlet and venue points of data/optical.json, packed.

Owner 2026-12-18 16:24 (VERBATIM, part): “… หน้าเวบไว้ควรแสดง coordinate lat ln และป้องกันการ scrape ข้อมูล” — read as:
the page shows no coordinates and the data should be hard to scrape; on the follow-up question the owner chose
“เข้ารหัสไฟล์ข้อมูล” (encode the data file; the pins stay where they are).

So the published file carries no `latitude`/`longitude` fields: `data['points']` holds every row's point, then every
venue's, as base64 of zigzag varint deltas (1e-6 degree) from a fixed origin, XORed with a keystream seeded by the file's
own meta. js/point-codec.js decodes it in the page. This is obfuscation, not access control: the page must place the
pins, so the points can still be recovered by running its code (DATA_METHOD.md §3).
"""
import base64

CODEC = 'opc-points/1'
SCALE = 1_000_000
ORIGIN = (13_750_000, 100_500_000)


def _seed(meta):
    s = 2166136261
    for ch in f"{meta.get('dataset', '')}|{meta.get('asOf', '')}|{meta.get('records', '')}".encode('utf-8'):
        s = ((s ^ ch) * 16777619) & 0xFFFFFFFF
    return s or 1


def _xor(data, meta):
    s, out = _seed(meta), bytearray(len(data))
    for i, b in enumerate(data):
        s = (s * 1664525 + 1013904223) & 0xFFFFFFFF
        out[i] = b ^ (s >> 24)
    return bytes(out)


def _zig(n):
    return n << 1 if n >= 0 else ((-n) << 1) - 1


def _unzig(z):
    return z >> 1 if not z & 1 else -((z + 1) >> 1)


def _varint(n, buf):
    while True:
        b, n = n & 0x7F, n >> 7
        if n:
            buf.append(b | 0x80)
        else:
            buf.append(b)
            return


def encode(points, meta):
    """points: (lat, lon) or None, in order → base64 text."""
    buf, plat, plon = bytearray(), *ORIGIN
    for p in points:
        if p is None:
            buf.append(0)
            continue
        qlat, qlon = round(p[0] * SCALE), round(p[1] * SCALE)
        _varint(_zig(qlat - plat) + 1, buf)
        _varint(_zig(qlon - plon), buf)
        plat, plon = qlat, qlon
    return base64.b64encode(_xor(bytes(buf), meta)).decode('ascii')


def decode(text, meta, count):
    data = _xor(base64.b64decode(text), meta)
    out, i, plat, plon = [], 0, *ORIGIN

    def read():
        nonlocal i
        n = shift = 0
        while True:
            b = data[i]
            i += 1
            n |= (b & 0x7F) << shift
            shift += 7
            if not b & 0x80:
                return n
    for _ in range(count):
        z = read()
        if z == 0:
            out.append(None)
            continue
        plat += _unzig(z - 1)
        plon += _unzig(read())
        out.append((plat / SCALE, plon / SCALE))
    if i != len(data):
        raise ValueError('point stream longer than its count')
    return out


def _point(x):
    la, lo = x.get('latitude'), x.get('longitude')
    ok = isinstance(la, (int, float)) and isinstance(lo, (int, float)) and not isinstance(la, bool)
    return (float(la), float(lo)) if ok else None


def pack(data):
    """Move every row's and venue's latitude/longitude into data['points'] (rows, then centers), in place."""
    items = data['rows'] + data['centers']
    points = [_point(x) for x in items]
    for x in items:
        x.pop('latitude', None)
        x.pop('longitude', None)
    data['meta']['points'] = {'codec': CODEC, 'count': len(items), 'order': 'rows, then centers', 'scale': SCALE}
    data['points'] = encode(points, data['meta'])
    return data


def unpack(data):
    """The inverse of pack, in place: rows and centers get latitude/longitude (None without a point)."""
    if 'points' not in data:
        return data
    items = data['rows'] + data['centers']
    if data['meta']['points']['count'] != len(items):
        raise ValueError('point count differs from rows and centers')
    for x, p in zip(items, decode(data['points'], data['meta'], len(items))):
        x['latitude'], x['longitude'] = p if p else (None, None)
    return data
