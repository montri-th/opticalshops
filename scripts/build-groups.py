#!/usr/bin/env python3
"""CityMETER · Optical Shops — กลุ่มร้านแว่น (optical-shop groups) and markets without an optical shop.

    python3 -I scripts/build-groups.py --optical data/optical.json --neighborhoods data/neighborhoods.geojson \
        --shoppingcenter <montri-th/shoppingcenter checkout> --hospital <montri-th/hospital checkout> \
        --transit <montri-th/transit checkout> --grocery <montri-th/grocery checkout> \
        --pharmacy <montri-th/pharmacy checkout> --company <montri-th/company checkout> \
        [--private-points <side file of scripts/build-data.py --private-out>] [--out data]

Owner 2026-12-18 14:47, VERBATIM (part): “ผมชอบประเด็นนี้ที่พี่แนะนำ "สาเหตุหลักน่าจะเป็นตลาดและใจกลางเมือง มากกว่าตัวคู่แข่ง …"
ลองดูว่าเราสามารถจัดเป็นกลุ่มร้านแว่นอีกรูปแบบนึงได้อย่างไรจึงเหมาะสม เมื่อข้อมูลพร้อมแล้วพี่ลงมือปรับ demo web เลย …”

Rules (rule_version opc-2026-12-18; DATA_METHOD.md §10). Every row belongs to at most one group; joins are by id; a name is
only a label:
  1. venue    — the row's venue (`mallId`, an id from the research master, never a name) when the venue is not a market.
  2. market   — markets of the CityMETER retail venue registry (Shopping Center demo, group `market`, located, not
                historical, not a duplicate hold) within LINK_M of one another form one market core; a row joins the core
                of its market venue (`mallId`), else when its own point lies within REACH_M of one of the core's markets.
  3. roadside — the remaining street rows with their own point, linked when each is within ROAD_M of the next, kept when
                they hold at least 3 rows of at least 2 operators (an operator group counts once).
  A row with no venue id that is likely inside a mall or host store (its channel, a mall word in its branch name, a host
  point, or within MALL_M of a mall-like venue) joins no group: it waits for its venue id (`likely_venue`).
Groups are defined by `listed` rows (the master's count rule: one per physical site); `review` rows join a group that
exists. A withheld point (`pointWithheld`: an approximate frontage reference, or a point whose redistribution right is not
yet confirmed) comes only from the private side file: it places its row like an own point (an approximate frontage
counts as a street point), and never draws a group outline or centre.

Markets without an optical shop: a market core with no row (any cohort) within REACH_M of its markets, ranked by the
chain grocery and pharmacy points (CityMETER Grocery and Pharmacy demos) within REACH_M — a count of listed stores, not
footfall or demand.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import numpy as np
from pyproj import Transformer
from scipy.spatial import ConvexHull, cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import point_codec  # noqa: E402  (data/optical.json packs its points)

RULE_VERSION = 'opc-2026-12-18'
LINK_M, REACH_M, ROAD_M, MALL_M, BUFFER_M = 300, 300, 150, 80, 50
VENUE_BUFFER_M = 100  # a venue group is drawn around its venue's point: its shops are in it by id, their points can be off
RAIL_MAX_M = 5000  # the Transit demo holds urban rail stations only: a farther station says nothing about a place
GAP_MIN_CHAIN = 5
MALL_KINDS = {'mall', 'hoststore', 'community', 'outlet', 'component'}
MALL_CHANNELS = {'mall', 'hoststore', 'department_counter', 'community', 'outlet'}
MALL_WORDS = re.compile(r'โรบินสัน|robinson|บิ๊กซี|big ?c|เซ็นทรัล|central|โลตัส|lotus|เทสโก้|tesco|แม็คโคร|makro|เดอะมอลล์|the mall|'
                        r'แพชชั่น|passione|บลูพอร์ต|bluport|วี-?สแควร์|v-?square|ฟิวเจอร์|future park|ซีคอน|seacon|เมกา|mega ?bangna|'
                        r'เทอร์มินอล|terminal ?21|ไอคอนสยาม|iconsiam|พารากอน|paragon|เอ็มโพเรียม|emporium|เอ็มควอเทียร์|emquartier|'
                        r'ฟอร์จูน|fortune|แฟชั่นไอส์แลนด์|fashion island|ซีคอนสแควร์|เดอะมาร์เก็ต|the market|เมเจอร์|major|ท็อปส์|tops|'
                        r'ห้างสรรพสินค้า|ศูนย์การค้า|พลาซ่า|plaza|มอลล์|mall|zen\b|เซ็น|mercury|เมอร์คิวรี่|ชิดลม|chidlom', re.I)
THAI = re.compile('[\u0e00-\u0e7f]')
FWD = Transformer.from_crs('EPSG:4326', 'EPSG:32647', always_xy=True)
INV = Transformer.from_crs('EPSG:32647', 'EPSG:4326', always_xy=True)


def ok(lat, lon):
    try:
        return 5 < float(lat) < 21 and 97 < float(lon) < 106
    except (TypeError, ValueError):
        return False


def utm(lat, lon):
    x, y = FWD.transform(np.asarray(lon, float), np.asarray(lat, float))
    return np.column_stack([np.atleast_1d(x), np.atleast_1d(y)])


def gid(kind, anchor):
    return 'OPC-TH-' + hashlib.sha256(f'{kind}:{anchor}'.encode()).hexdigest()[:10].upper()


def components(xy, eps):
    parent = list(range(len(xy)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    if len(xy) > 1:
        for a, b in cKDTree(xy).query_pairs(eps, output_type='ndarray'):
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[ra] = rb
    return [find(i) for i in range(len(xy))]


def outline(points_xy, buffer_m=BUFFER_M):
    """Convex hull of the points buffered by buffer_m (the hull of a disk around every point), as a WGS84 ring."""
    ang = np.linspace(0, 2 * np.pi, 12, endpoint=False)
    disk = np.column_stack([np.cos(ang), np.sin(ang)]) * buffer_m
    pts = np.unique(np.round(np.asarray(points_xy, float), 1), axis=0)
    cloud = (pts[:, None, :] + disk[None, :, :]).reshape(-1, 2)
    ring = cloud[ConvexHull(cloud).vertices]
    lon, lat = INV.transform(ring[:, 0], ring[:, 1])
    coords = [[round(float(a), 5), round(float(b), 5)] for a, b in zip(lon, lat)]
    return {'type': 'Polygon', 'coordinates': [coords + [coords[0]]]}


def in_ring(x, y, ring):
    inside = False
    for i in range(len(ring) - 1):
        (x1, y1), (x2, y2) = ring[i][:2], ring[i + 1][:2]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def in_geometry(lon, lat, geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    for poly in polys:
        if poly and in_ring(lon, lat, poly[0]) and not any(in_ring(lon, lat, h) for h in poly[1:]):
            return True
    return False


def load_districts(sc_root, gazetteer):
    """The official districts the Shopping Center demo carries (RTSD 2019 polygons, CityMETER production lv1 codes):
    full-resolution rings from data/districts/<province>.geojson, English names from data/districts.geojson, and Thai
    names by code from the CityMETER production gazetteer as the Company demo carries it (data/index.json): the polygons'
    own Thai names are cut at 16 letters (เมืองนครศรีธรรมร) or spelled the old way for 6 of 928 districts."""
    names = {f['properties']['code']: dict(f['properties']) for f in json.load(open(sc_root / 'data/districts.geojson', encoding='utf-8'))['features']}
    gz = json.load(open(gazetteer, encoding='utf-8'))['districts']
    for code, th, prov in zip(gz['code'], gz['th'], gz['p']):
        if code in names and th:
            assert names[code].get('province') == prov, f'district {code}: province {prov} in the gazetteer'
            names[code]['th'] = th
    polys, digest = [], hashlib.sha256()
    for path in sorted((sc_root / 'data/districts').glob('*.geojson')):
        digest.update(path.name.encode() + b'\0' + path.read_bytes())
        for f in json.load(open(path, encoding='utf-8'))['features']:
            geom = f['geometry']
            parts = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
            rings = [[np.asarray(r, float)[:, :2] for r in poly] for poly in parts if poly]
            outer = np.vstack([poly[0] for poly in rings])
            polys.append((*outer.min(axis=0), *outer.max(axis=0), f['properties']['code'], rings))
    digest.update(b'names\0' + (sc_root / 'data/districts.geojson').read_bytes())
    return names, polys, digest.hexdigest()


def ring_has(x, y, r):
    x1, y1, x2, y2 = r[:-1, 0], r[:-1, 1], r[1:, 0], r[1:, 1]
    cross = (y1 > y) != (y2 > y)
    with np.errstate(divide='ignore', invalid='ignore'):
        xs = (x2 - x1) * (y - y1) / (y2 - y1) + x1
    return bool(np.count_nonzero(cross & (x < xs)) % 2)


def district_at(lon, lat, names, polys):
    """The district containing a point: {code, th, en, province} or None (the point lies outside every polygon)."""
    for x0, y0, x1, y1, code, rings in polys:
        if x0 <= lon <= x1 and y0 <= lat <= y1:
            for poly in rings:
                if ring_has(lon, lat, poly[0]) and not any(ring_has(lon, lat, h) for h in poly[1:]):
                    p = names.get(code, {})
                    return {'code': code, 'th': p.get('th') or '', 'en': p.get('en') or '', 'province': p.get('province') or ''}
    return None


def commit_of(path):
    try:
        return subprocess.run(['git', '-C', str(path), 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return ''


def sha256_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    for k in ('optical', 'neighborhoods', 'shoppingcenter', 'hospital', 'transit', 'grocery', 'pharmacy', 'company'):
        ap.add_argument('--' + k, required=True)
    ap.add_argument('--private-points', help='withheld points (scripts/build-data.py --private-out); never published')
    ap.add_argument('--out', default=str(Path(__file__).resolve().parent.parent / 'data'))
    a = ap.parse_args()
    out = Path(a.out)

    opt = point_codec.unpack(json.load(open(a.optical, encoding='utf-8')))
    rows = opt['rows']
    # Withheld points: counted (group membership, district), never drawn. Without the side file they place nothing.
    withheld = {}
    if a.private_points:
        withheld = json.load(open(a.private_points, encoding='utf-8'))['points']
    restored = 0
    for r in rows:
        w = withheld.get(r['id'])
        if r.get('pointWithheld') and w and r['latitude'] is None:
            r['latitude'], r['longitude'] = w[0], w[1]
            restored += 1
    missing_withheld = sorted(r['id'] for r in rows if r.get('pointWithheld') and r['latitude'] is None)
    STREET = ('own', 'approx')
    shown = lambda r: not r.get('pointWithheld')
    centers = {c['id']: c for c in opt['centers']}
    hoods = json.load(open(a.neighborhoods, encoding='utf-8'))['features']
    sc_path = Path(a.shoppingcenter) / 'data/venues.json'
    venues_all = json.load(open(sc_path, encoding='utf-8'))['rows']
    # The venue registry's supply (Shopping Center DATA_METHOD.md: countable, not a future project, not closed), located,
    # without the possible duplicates; a `historical` tier is a venue defined on past evidence and still supply.
    venues = [v for v in venues_all if v.get('status') == 'supply' and v.get('countRole') != 'duplicate_candidate_hold'
              and v.get('located') and ok(v.get('lat'), v.get('lon'))]
    markets = [v for v in venues if v.get('group') == 'market']
    gz_path = Path(a.company) / 'data/index.json'
    d_names, d_polys, d_sha = load_districts(Path(a.shoppingcenter), gz_path)
    malls = [v for v in venues if v.get('group') in MALL_KINDS]
    mk_xy = utm([v['lat'] for v in markets], [v['lon'] for v in markets])
    ml_xy = utm([v['lat'] for v in malls], [v['lon'] for v in malls])
    mk_tree, ml_tree = cKDTree(mk_xy), cKDTree(ml_xy)
    market_index = {v['id']: i for i, v in enumerate(markets)}

    hc_path = Path(a.hospital) / 'data/hospitals.json'
    hc = json.load(open(hc_path, encoding='utf-8'))['cols']
    hosp = [(la, lo) for g, la, lo in zip(hc['group'], hc['lat'], hc['lon']) if g in (0, 1, 3) and ok(la, lo)]
    hosp_tree = cKDTree(utm([p[0] for p in hosp], [p[1] for p in hosp]))
    tr_path = Path(a.transit) / 'data/transit.json'
    stations = [s for s in json.load(open(tr_path, encoding='utf-8'))['stations'] if s.get('status') == 'operating' and ok(s.get('lat'), s.get('lng'))]
    rail_tree = cKDTree(utm([s['lat'] for s in stations], [s['lng'] for s in stations]))
    gr_path = Path(a.grocery) / 'data/grocery.json'
    g = json.load(open(gr_path, encoding='utf-8'))
    gi = {f: i for i, f in enumerate(g['fields'])}
    grocery = [(r[gi['lat']], r[gi['lon']]) for r in g['rows'] if ok(r[gi['lat']], r[gi['lon']])]
    ph_path = Path(a.pharmacy) / 'data/pharmacies.json'
    pharmacy = [(p[1], p[2]) for p in json.load(open(ph_path, encoding='utf-8'))['points'] if ok(p[1], p[2])]
    gro_tree = cKDTree(utm([p[0] for p in grocery], [p[1] for p in grocery]))
    pha_tree = cKDTree(utm([p[0] for p in pharmacy], [p[1] for p in pharmacy]))

    # ---- market cores ----
    roots = components(mk_xy, LINK_M)
    cores = defaultdict(list)
    for i, rt in enumerate(roots):
        cores[rt].append(i)
    core_of = {i: rt for i, rt in enumerate(roots)}
    core_anchor = {rt: min(markets[i]['id'] for i in idx) for rt, idx in cores.items()}

    # ---- classify rows ----
    own = [r for r in rows if r['placed'] in STREET and ok(r['latitude'], r['longitude'])]
    own_xy = utm([r['latitude'] for r in own], [r['longitude'] for r in own]) if own else np.empty((0, 2))
    own_k = {r['id']: k for k, r in enumerate(own)}
    d_mall, _ = ml_tree.query(own_xy) if len(own) else (np.empty(0), None)
    d_mk, j_mk = mk_tree.query(own_xy) if len(own) else (np.empty(0), None)
    member, basis = {}, {}
    groups = {}

    def join(key, kind, anchor, r, how):
        groups.setdefault(key, {'kind': kind, 'anchor': anchor, 'rows': []})['rows'].append(r)
        member[r['id']] = key
        basis[r['id']] = how

    street = []
    for r in rows:
        c = centers.get(r['mallId']) if r['mallId'] else None
        if c and c.get('kind') != 'market':
            join('V:' + r['mallId'], 'venue', r['mallId'], r, 'venue_id')
            continue
        if c and c.get('kind') == 'market':
            i = market_index.get(r['mallId'])
            if i is not None:
                rt = core_of[i]
                join('M:' + core_anchor[rt], 'market', core_anchor[rt], r, 'market_venue_id')
            else:  # a market venue the registry does not locate: a core of its own at the venue's point
                join('M:' + r['mallId'], 'market', r['mallId'], r, 'market_venue_id')
            continue
        k = own_k.get(r['id'])
        likely = (r['placed'] == 'host' or r['channel'] in MALL_CHANNELS or bool(MALL_WORDS.search(r['name'] or ''))
                  or (k is not None and d_mall[k] <= MALL_M))
        if likely:
            basis[r['id']] = 'likely_venue'
            continue
        if k is None:
            basis[r['id']] = 'no_point'
            continue
        if d_mk[k] <= REACH_M:
            rt = core_of[int(j_mk[k])]
            join('M:' + core_anchor[rt], 'market', core_anchor[rt], r, 'near_market')
            continue
        street.append((k, r))

    op = lambda r: r['group'] or r['brandId'] or r['brand']
    rest_xy = own_xy[[k for k, _ in street]] if street else np.empty((0, 2))
    road = defaultdict(list)
    for (k, r), rt in zip(street, components(rest_xy, ROAD_M)):
        road[rt].append(r)
    for rs in road.values():
        listed = [r for r in rs if r['cohort'] == 'listed']
        if len(listed) >= 3 and len({op(r) for r in listed}) >= 2:
            anchor = min(r['id'] for r in listed)
            for r in rs:
                join('R:' + anchor, 'roadside', anchor, r, 'roadside_cluster')
        else:
            for r in rs:
                basis[r['id']] = 'street_single'

    # A group exists only when it holds a listed row.
    for key in [k for k, gr in groups.items() if not any(r['cohort'] == 'listed' for r in gr['rows'])]:
        for r in groups[key]['rows']:
            member.pop(r['id'], None)
            basis[r['id']] = basis[r['id']] + '_review_only'
        del groups[key]

    # ---- properties and outlines ----
    brand_shops = Counter(r['brand'] for r in rows if r['cohort'] == 'listed')
    by_id = {v['id']: v for v in venues_all}
    features = []
    by_polygon = Counter()
    for key, gr in groups.items():
        kind, anchor, rs = gr['kind'], gr['anchor'], gr['rows']
        listed = [r for r in rs if r['cohort'] == 'listed']
        pts = [(r['latitude'], r['longitude']) for r in rs if r['placed'] == 'own' and shown(r) and ok(r['latitude'], r['longitude'])]
        name = name_en = ''
        district = ''
        anchors = []
        venue_id = ''
        if kind == 'venue':
            c = centers[anchor]
            v = by_id.get(anchor, {})
            name, name_en = c.get('name') or v.get('name') or '', c.get('nameEn') or v.get('nameEn') or ''
            district = v.get('addrDistrict') or ''
            ref = (c['latitude'], c['longitude']) if ok(c.get('latitude'), c.get('longitude')) else (pts[0] if pts else None)
            anchors, venue_id = [anchor], anchor
            if ref is None:
                continue
            shape_pts = [ref]
        elif kind == 'market':
            idx = cores.get(next((rt for rt, an in core_anchor.items() if an == anchor), None)) if anchor in market_index else None
            if idx:
                mk = [markets[i] for i in idx]
            else:
                c = centers.get(anchor, {})
                mk = [{'id': anchor, 'name': c.get('name', ''), 'nameEn': c.get('nameEn', ''), 'lat': c.get('latitude'), 'lon': c.get('longitude'), 'addrDistrict': ''}]
            linked = Counter(r['mallId'] for r in rs if r['mallId'])
            mxy = utm([m['lat'] for m in mk], [m['lon'] for m in mk])
            near_count = Counter()
            for p in pts:
                d = np.hypot(*(mxy - utm([p[0]], [p[1]])[0]).T)
                near_count[mk[int(np.argmin(d))]['id']] += 1
            best = max(mk, key=lambda m: (linked.get(m['id'], 0) + near_count.get(m['id'], 0), 'เทศบาล' in (m.get('name') or ''), 'สด' in (m.get('name') or ''), -len(m.get('name') or '')))
            name, name_en, district = best.get('name') or '', best.get('nameEn') or '', best.get('addrDistrict') or ''
            venue_id = best['id']
            anchors = sorted(m['id'] for m in mk)
            shape_pts = [(m['lat'], m['lon']) for m in mk] + pts
        else:
            shape_pts = pts
            assert shape_pts, f'roadside group {anchor}: no shown point to draw it (only withheld points)'
            dist = Counter(r['district'] for r in listed if r['district'])
            district = dist.most_common(1)[0][0] if dist else ''
        sxy = utm([p[0] for p in shape_pts], [p[1] for p in shape_pts])
        cx, cy = sxy.mean(axis=0)
        clon, clat = INV.transform(cx, cy)
        # The district is the official district containing the centre (else the first of its points that lies in one);
        # a registry address or a shop row can name a district in English or not at all.
        here = district_at(float(clon), float(clat), d_names, d_polys)
        for la, lo in ([] if here else shape_pts):
            if (here := district_at(float(lo), float(la), d_names, d_polys)):
                break
        by_polygon[bool(here)] += 1
        district = here['th'] if here else (district if THAI.search(district or '') else '')
        if kind == 'roadside':
            name = f'ริมถนน {district}'.strip() if district else 'ริมถนน'
        prov = Counter(r['province'] for r in listed).most_common(1)[0][0]
        hood = next((f for f in hoods if in_geometry(clon, clat, f['geometry'])), None)
        dist_to = lambda tree: int(round(float(tree.query([[cx, cy]])[0][0]) / 10) * 10)
        ops = {op(r) for r in listed}
        props = {
            'id': gid(kind, anchor), 'kind': kind, 'name': name, 'nameEn': name_en, 'province': prov, 'provinceCode': (here or {}).get('province', ''),
            'district': district, 'districtEn': (here or {}).get('en', ''), 'districtCode': (here or {}).get('code', ''),
            'shops': len(listed), 'brands': len({r['brand'] for r in listed}), 'operators': len(ops),
            'chainShops': sum(1 for r in listed if brand_shops[r['brand']] > 1),
            'singleShops': sum(1 for r in listed if brand_shops[r['brand']] == 1),
            'markets': len(anchors) if kind == 'market' else 0, 'venueId': venue_id,
            'center': [round(float(clon), 6), round(float(clat), 6)],
            'marketM': 0 if kind == 'market' else dist_to(mk_tree), 'mallM': 0 if kind == 'venue' else dist_to(ml_tree),
            'hospitalM': dist_to(hosp_tree), 'railM': rail if (rail := dist_to(rail_tree)) <= RAIL_MAX_M else None,
            'chainStores300': int(len(gro_tree.query_ball_point([cx, cy], REACH_M)) + len(pha_tree.query_ball_point([cx, cy], REACH_M))),
            'registryAreaId': (hood or {}).get('id') or '', 'registryAreaName': ((hood or {}).get('properties') or {}).get('name', ''),
            'members': sorted(r['id'] for r in rs),
        }
        features.append({'type': 'Feature', 'id': props['id'], 'properties': props, 'geometry': outline(sxy, VENUE_BUFFER_M if kind == 'venue' else BUFFER_M)})
    features.sort(key=lambda f: (-f['properties']['shops'], f['properties']['id']))
    ids = [f['id'] for f in features]
    assert len(ids) == len(set(ids)), 'group id collision'
    seen = Counter(m for f in features for m in f['properties']['members'])
    assert all(c == 1 for c in seen.values()), 'a row in two groups'

    # ---- markets without an optical shop ----
    every_xy = utm([r['latitude'] for r in rows if ok(r['latitude'], r['longitude'])], [r['longitude'] for r in rows if ok(r['latitude'], r['longitude'])])
    opt_tree = cKDTree(every_xy)
    covered_cores = {next((rt for rt, an in core_anchor.items() if an == gr['anchor']), None) for gr in groups.values() if gr['kind'] == 'market'}
    gaps = []
    for rt, idx in cores.items():
        if rt in covered_cores:
            continue
        mxy = mk_xy[idx]
        if any(opt_tree.query_ball_point(p, REACH_M) for p in mxy):
            continue
        gro = set().union(*[set(gro_tree.query_ball_point(p, REACH_M)) for p in mxy])
        pha = set().union(*[set(pha_tree.query_ball_point(p, REACH_M)) for p in mxy])
        if len(gro) + len(pha) < GAP_MIN_CHAIN:
            continue
        counts = [len(gro_tree.query_ball_point(p, REACH_M)) + len(pha_tree.query_ball_point(p, REACH_M)) for p in mxy]
        m = markets[idx[int(np.argmax(counts))]]
        nearest = float(min(opt_tree.query(p)[0] for p in mxy))
        here = district_at(float(m['lon']), float(m['lat']), d_names, d_polys)
        prov_code = (here or {}).get('province') or m.get('provinceCode') or ''
        gap_district = here['th'] if here else (m.get('addrDistrict') if THAI.search(m.get('addrDistrict') or '') else '')
        gaps.append({'id': 'OPM-TH-' + hashlib.sha256(f'gap:{core_anchor[rt]}'.encode()).hexdigest()[:10].upper(),
                     'name': m.get('name') or '', 'nameEn': m.get('nameEn') or '', 'marketId': m['id'], 'markets': len(idx),
                     'latitude': round(float(m['lat']), 6), 'longitude': round(float(m['lon']), 6),
                     'provinceCode': prov_code, 'district': gap_district or '', 'districtEn': (here or {}).get('en', ''), 'districtCode': (here or {}).get('code', ''),
                     'grocery': len(gro), 'pharmacy': len(pha), 'chainStores': len(gro) + len(pha),
                     'nearestOpticalM': int(round(nearest / 10) * 10)})
    gaps.sort(key=lambda x: (-x['chainStores'], x['nearestOpticalM'] * -1, x['id']))

    # ---- write ----
    listed = [r for r in rows if r['cohort'] == 'listed']
    tally = Counter(basis.get(r['id'], '') for r in listed)
    in_kind = Counter(groups[member[r['id']]]['kind'] for r in listed if r['id'] in member)
    outside = [r for r in listed if basis.get(r['id']) in ('market_venue_id', 'near_market', 'roadside_cluster', 'street_single')]
    near_market = [r for r in outside if basis[r['id']] in ('market_venue_id', 'near_market')]
    inputs = {
        'optical': {'file': 'data/optical.json', 'sha256': sha256_file(a.optical), 'asOf': opt['meta'].get('asOf'), 'readOn': opt['meta'].get('readOn')},
        'neighborhoods': {'file': 'data/neighborhoods.geojson', 'sha256': sha256_file(a.neighborhoods)},
        'shoppingcenter': {'repository': 'https://github.com/montri-th/shoppingcenter', 'commit': commit_of(a.shoppingcenter), 'file': 'data/venues.json', 'sha256': sha256_file(sc_path)},
        'hospital': {'repository': 'https://github.com/montri-th/hospital', 'commit': commit_of(a.hospital), 'file': 'data/hospitals.json', 'sha256': sha256_file(hc_path)},
        'transit': {'repository': 'https://github.com/montri-th/transit', 'commit': commit_of(a.transit), 'file': 'data/transit.json', 'sha256': sha256_file(tr_path)},
        'grocery': {'repository': 'https://github.com/montri-th/grocery', 'commit': commit_of(a.grocery), 'file': 'data/grocery.json', 'sha256': sha256_file(gr_path)},
        'pharmacy': {'repository': 'https://github.com/montri-th/pharmacy', 'commit': commit_of(a.pharmacy), 'file': 'data/pharmacies.json', 'sha256': sha256_file(ph_path)},
        'districts': {'repository': 'https://github.com/montri-th/shoppingcenter', 'commit': commit_of(a.shoppingcenter),
                      'file': 'data/districts.geojson + data/districts/*.geojson', 'sha256': d_sha,
                      'note': 'sha256 over each detail file (name, NUL, bytes) in name order, then the names file'},
        'districtNames': {'repository': 'https://github.com/montri-th/company', 'commit': commit_of(a.company), 'file': 'data/index.json (districts: code, th, p)', 'sha256': sha256_file(gz_path)},
        'withheldPoints': {'file': 'private side file of scripts/build-data.py --private-out (not published)',
                           'sha256': sha256_file(a.private_points) if a.private_points else '', 'restored': restored, 'missing': missing_withheld},
    }
    rules = {'ruleVersion': RULE_VERSION, 'marketLinkM': LINK_M, 'marketReachM': REACH_M, 'roadsideLinkM': ROAD_M, 'roadsideMinShops': 3,
             'roadsideMinOperators': 2, 'likelyVenueM': MALL_M, 'railMaxM': RAIL_MAX_M, 'outlineBufferM': BUFFER_M, 'venueOutlineBufferM': VENUE_BUFFER_M, 'gapMinChainStores': GAP_MIN_CHAIN,
             'operator': 'operator group from the research master, else the brand id', 'singleShop': 'a brand with one listed outlet in the register',
             'district': 'the official district containing the group centre (RTSD 2019 polygons with CityMETER production lv1 codes, as the Shopping Center demo carries them)'}
    meta = {
        'dataset': 'CityMETER Optical Shops — กลุ่มร้านแว่น (optical-shop groups)', 'builtOn': date.today().isoformat(),
        'rules': rules, 'inputs': inputs,
        'anchors': {'markets': len(markets), 'marketCores': len(cores), 'mallLikeVenues': len(malls), 'hospitals': len(hosp),
                    'railStations': len(stations), 'groceryPoints': len(grocery), 'pharmacyPoints': len(pharmacy)},
        'listed': len(listed), 'groups': dict(Counter(f['properties']['kind'] for f in features)),
        'districtByPolygon': by_polygon[True], 'districtWithoutPolygon': by_polygon[False],
        'listedByKind': dict(in_kind), 'listedByBasis': dict(sorted(tally.items())),
        'outsideVenues': len(outside), 'nearMarket': len(near_market),
        'likelyVenue': sorted(r['id'] for r in rows if basis.get(r['id']) == 'likely_venue'),
    }
    (out / 'groups.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'name': 'CityMETER Optical Shops — optical-shop groups', 'metadata': meta, 'features': features},
                                                    ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    gap_meta = {'dataset': 'CityMETER Optical Shops — markets without an optical shop', 'builtOn': meta['builtOn'], 'rules': rules, 'inputs': inputs,
                'marketCores': len(cores), 'coresWithoutOptical': sum(1 for rt, idx in cores.items() if rt not in covered_cores and not any(opt_tree.query_ball_point(p, REACH_M) for p in mk_xy[idx])),
                'listed': len(gaps)}
    (out / 'market-gaps.json').write_text(json.dumps({'meta': gap_meta, 'markets': gaps}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(json.dumps({k: meta[k] for k in ('groups', 'listedByKind', 'listedByBasis', 'outsideVenues', 'nearMarket')}, ensure_ascii=False))
    print('near-market share of rows outside venues:', round(100 * len(near_market) / max(1, len(outside)), 1), '% · gaps', len(gaps), '· cores without optical', gap_meta['coresWithoutOptical'])


if __name__ == '__main__':
    main()
