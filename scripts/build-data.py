#!/usr/bin/env python3
"""CityMETER · Optical Shops — the demo's data, built from the research master and the family's shared frames.

    python3 -I scripts/build-data.py --master <xlsx export of the research master> \
        --commercialdistrict <montri-th/commercialdistrict checkout> --shoppingcenter <montri-th/shoppingcenter checkout> \
        --luxury <montri-th/luxurybrands checkout> --read-on YYYY-MM-DD [--out data]

At the owner's request (2026-12-09): a demo of optical shops built the same way as CityMETER · Luxury Brands.

The master (CityMETER Optical Shops Thailand — Research Master, registry research.TH.optical) stays outside the repository:
only the fields the page reads are published (no telephone numbers, no street addresses). What is about to be written
passes scripts/publication_filter.py: a link whose own text carries a contact detail is withheld (`sourceSite`,
`sourceWithheld`), and no address of a CityMETER service is written, only the name of that source. Every count follows the
master's counting rule of 2026-12-19 (00_README วิธีนับร้าน: physical_site_id before outlet_id; one main row for a place
that repeats; never merged because a name or a building's point is the same) and the owner's request of the same day
(a physical_site_id counts once, else the outlet_id; a dedup_status alone removes no row):
one count per physical site — physical_site_id when the master gives one, else outlet_id — at the site's primary row
(the one row of the site with dedup_status source_listing_retained), with a named province, still in its source's
current listing (operating_status is not historical_current_status_unresolved, nor closed). That is the cohort
`listed`, the page's default. A row's dedup_status alone never removes it from the count; it is kept as `identity`.
The other rows stay in the file as the cohort `review` (review: same_site · no_province · historical · closed) and are
never added to the default count.

A row has a point only by the master's own evidence or the demo family's host rule:
  own     the source's own published point (geometry_status source_point_not_field_verified);
  host    the host complex point the master records (geometry_status host_context_only) — not a shopfront;
  approx  an approximate frontage reference (geometry_status approximate_frontage_reference) — it places the row in its
          neighbourhood and group, and is never drawn and never an entrance;
  venue   the demo family's host rule of 2026-11-29, at the owner's request (MCP_SPATIAL_POLICY
          demo_host_venue_link_owner_approval_20261129): the point of the CityMETER retail venue (01_VENUES, the Shopping Center demo's data/venues.json) the
          official branch listing names, when the master confirms the located-in link and the venue lies in the row's
          province — a reference point, never the shop's own position or entrance.
A held point (geometry_status source_location_conflict_held) is never used, and no raw source coordinate stands in for
it. Display and counting are kept apart: an approx point, and a point whose redistribution right GEOCODE_LOG says is not
yet confirmed (unless the owner cleared it: OWNER_CLEARED_POINTS), still count (neighbourhood, group) but are withheld (`pointWithheld`): the published file carries no
coordinate for them, and the group builder reads them only from the private side file --private-out, kept outside the
repository. Otherwise a row has no point: it stays in the counts of its province and in the table, never a zero of a
neighbourhood.
A point more than 5 km outside every province (a wrong pin) is not used.

Frames come from the family, never drawn here: provinces from CityMETER production (montri-th/commercialdistrict
data/provinces.geojson), neighbourhoods from the central neighbourhood registry outlines published by CityMETER ·
Commercial District (data/boundaries.geojson + data/neighborhoods.json). Venue buildings come from the Shopping
Center demo (venue ids) and the Luxury Brands demo (CityMETER Shopping Center ids), OpenStreetMap-derived, ODbL.
"""
import argparse, copy, hashlib, json, math, re, sys
from collections import Counter, defaultdict
from datetime import date, datetime
from pathlib import Path

import openpyxl
from shapely.geometry import Point, shape

sys.path.insert(0, str(Path(__file__).resolve().parent))
import point_codec  # noqa: E402
from publication_filter import clean  # noqa: E402
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent

# The master's segments, in the order of the categorical series (series.01–.06).
SEGMENTS = ['optical_network', 'regional_independent', 'specialist_boutique', 'sunglasses_fashion', 'independent_discovered', 'additional_source_listed']
# Located-in links the master confirms between a row and a CityMETER retail venue (01_VENUES id).
CONFIRMED_LINKS = {'linked_primary_located_in_evidence', 'accepted_identity_and_located_in', 'source_qualified_named_host_identity'}
# Venue kinds of the Shopping Center demo (montri-th/shoppingcenter js/model.js GROUPS): the row's channel when it sits in one.
VENUE_KINDS = {'mall', 'community', 'market', 'hoststore', 'component', 'outlet', 'fuel', 'other'}
TH_BOX = (97.0, 5.3, 106.0, 20.8)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def text(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def day(v):
    """A date cell as YYYY-MM-DD ('' when absent or unreadable)."""
    if isinstance(v, (datetime, date)):
        return v.strftime('%Y-%m-%d')
    s = text(v)
    m = re.match(r'^(\d{4})-(\d{2})-(\d{2})', s)
    return f'{m[1]}-{m[2]}-{m[3]}' if m else ''


def num(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def inside_box(lon, lat):
    return lon is not None and lat is not None and TH_BOX[0] <= lon <= TH_BOX[2] and TH_BOX[1] <= lat <= TH_BOX[3]


def table(wb, tab):
    rows = list(wb[tab].iter_rows(values_only=True))
    while rows and all(v in (None, '') for v in rows[-1]):
        rows.pop()
    head = [text(h) for h in rows[0]]
    return [dict(zip(head, r)) for r in rows[1:] if any(v not in (None, '') for v in r)]


def rounded(geometry, places):
    """Round every coordinate (display frames only; the outlines are already simplified for display)."""
    def walk(v):
        if isinstance(v, (int, float)):
            return round(v, places)
        return [walk(x) for x in v]
    return {'type': geometry['type'], 'coordinates': walk(geometry['coordinates'])}


# Points shown at the owner's request (2026-12-19) although GEOCODE_LOG marks them “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ”: the Yala
# shop (sheet row 3619).
OWNER_CLEARED_POINTS = {'OPL-1dd6552f198862d9': 'shown at the owner\'s request, 2026-12-19'}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--master', required=True)
    ap.add_argument('--commercialdistrict', required=True)
    ap.add_argument('--shoppingcenter', required=True)
    ap.add_argument('--luxury', required=True)
    ap.add_argument('--read-on', required=True, help='the day the master was exported (YYYY-MM-DD)')
    ap.add_argument('--out', default=str(ROOT / 'data'))
    ap.add_argument('--private-out', help='side file for the withheld points (outside the repository; read by build-groups.py)')
    a = ap.parse_args()
    out = Path(a.out)
    cd, sc, lux = Path(a.commercialdistrict), Path(a.shoppingcenter), Path(a.luxury)

    wb = openpyxl.load_workbook(a.master, read_only=True, data_only=True)
    stores = table(wb, '02_STORES')
    brands_tab = {text(b['brand_id']): b for b in table(wb, '01_BRANDS')}
    centers_tab = {text(c['citymeter_id']): c for c in table(wb, '07_SHOPPING_CENTERS') if text(c.get('citymeter_id'))}
    policy = {text(r['key']): text(r['value']) for r in table(wb, 'MCP_SPATIAL_POLICY')}
    readme = {text(r.get('หัวข้อ')): text(r.get('รายละเอียด')) for r in table(wb, '00_README')}

    # ---- provinces: CityMETER production frames (Thai name, English name, code) ----------------------------------
    prov_src = json.load(open(cd / 'data/provinces.geojson', encoding='utf-8'))
    provinces, prov_shapes = [], []
    by_th, by_en = {}, {}
    for f in prov_src['features']:
        p = f['properties']
        code, th, en = p['id'], p['name'], p['nameEn']
        provinces.append({'type': 'Feature', 'id': code, 'geometry': rounded(f['geometry'], 4),
                          'properties': {'code': code, 'name': th, 'nameEn': en, 'label': p.get('label'), 'bbox': p.get('bbox')}})
        prov_shapes.append((code, shape(f['geometry'])))
        by_th[th] = by_en[en] = {'code': code, 'th': th, 'en': en}
    prov_tree = STRtree([s for _, s in prov_shapes])

    def province_of(label):
        label = text(label)
        return by_th.get(label) or by_en.get(label)

    def province_at(lon, lat):
        """Province code at a point; '' when none holds it, '?' when it lies more than ~5 km from every province."""
        pt = Point(lon, lat)
        for i in prov_tree.query(pt):
            if prov_shapes[i][1].covers(pt):
                return prov_shapes[i][0]
        nearest = min(prov_shapes, key=lambda cs: cs[1].distance(pt))
        return '?' if nearest[1].distance(pt) > 0.045 else nearest[0]

    # ---- the central neighbourhood registry (as CityMETER · Commercial District publishes it) ----------------------
    bnd = json.load(open(cd / 'data/boundaries.geojson', encoding='utf-8'))
    hood_rows = {r['id']: r for r in json.load(open(cd / 'data/neighborhoods.json', encoding='utf-8'))['rows']}
    hood_shapes = []
    for f in bnd['features']:
        hid = f['properties']['id']
        if hid in hood_rows:
            hood_shapes.append((hid, shape(f['geometry']), f))
    hood_tree = STRtree([s for _, s, _ in hood_shapes])

    def hood_at(lon, lat):
        """The registry neighbourhood holding a point (the smallest when outlines meet; registry outlines do not overlap)."""
        pt = Point(lon, lat)
        hits = [hood_shapes[i] for i in hood_tree.query(pt) if hood_shapes[i][1].covers(pt)]
        if not hits:
            return ''
        hits.sort(key=lambda h: (h[1].area, h[0]))
        return hits[0][0]

    # ---- venues: CityMETER retail venues (01_VENUES via the Shopping Center demo) and production centres -----------
    sc_rows = {r['id']: r for r in json.load(open(sc / 'data/venues.json', encoding='utf-8'))['rows']}
    lux_data = json.load(open(lux / 'data/luxury.json', encoding='utf-8'))
    # production uuid → 01_VENUES id: a row of this master that carries both under a confirmed link; else the Luxury
    # Brands demo's centre record (externalId). Never by a name.
    crosswalk, conflicts = {}, set()
    for r in stores:
        u, v = text(r.get('citymeter_shopping_center_id')), text(r.get('common_retail_venue_ids'))
        if u and v and text(r.get('common_retail_venue_link_status')) in CONFIRMED_LINKS:
            if crosswalk.get(u, v) != v:
                conflicts.add(u)
            crosswalk[u] = v
    for c in lux_data['centers']:
        if c.get('externalId') and c['id'] not in crosswalk:
            crosswalk[c['id']] = c['externalId']
    for u in conflicts:
        crosswalk.pop(u, None)

    # ---- rows -----------------------------------------------------------------------------------------------------
    rows, centers, report = [], {}, defaultdict(Counter)
    wrong_pins, province_mismatch, unknown_province_labels = [], [], Counter()

    def center_for(vid, uuid):
        """A venue record (01_VENUES id when known, else the production centre id), made once."""
        key = vid or uuid
        if key in centers:
            return centers[key]
        s = sc_rows.get(vid) if vid else None
        c = centers_tab.get(uuid) if uuid else None
        name = (s or {}).get('name') or text((c or {}).get('name_th')) or text((c or {}).get('name_en'))
        name_en = (s or {}).get('nameEn') or text((c or {}).get('name_en'))
        lat = (s or {}).get('lat') if s and s.get('located') else num((c or {}).get('latitude'))
        lon = (s or {}).get('lon') if s and s.get('located') else num((c or {}).get('longitude'))
        kind = (s or {}).get('group') if s else 'mall'
        rec = {
            'id': key, 'externalId': vid or '', 'uuid': uuid or '', 'name': name, 'nameEn': name_en if name_en != name else '',
            'latitude': lat, 'longitude': lon, 'kind': kind if kind in VENUE_KINDS else 'other',
            'provinceCode': (s or {}).get('provinceCode') or '',
            'source': 'CityMETER shopping centre record' if uuid else '',
            'pointSource': '01_VENUES (CityMETER Shopping Center demo data/venues.json)' if s and s.get('located') else ('07_SHOPPING_CENTERS (CityMETER production)' if c else ''),
        }
        centers[key] = rec
        return rec

    # ---- physical sites (00_README วิธีนับร้าน, 2026-12-19): one count per site, at its primary row ------------------
    site_rows = defaultdict(list)
    for r in stores:
        if text(r.get('physical_site_id')):
            site_rows[text(r['physical_site_id'])].append(r)
    site_primary = {}
    for sid, rs in site_rows.items():
        prim = [text(r['outlet_id']) for r in rs if text(r.get('dedup_status')) == 'source_listing_retained']
        if len(prim) != 1:
            raise SystemExit(f'physical site {sid}: {len(prim)} rows with dedup_status source_listing_retained (expected 1)')
        site_primary[sid] = prim[0]
    # ---- point rights (GEOCODE_LOG evidence_rights): a point not yet cleared for redistribution counts, never published
    rights_held = set()
    if 'GEOCODE_LOG' in wb.sheetnames:
        rights_held = {text(g.get('key')) for g in table(wb, 'GEOCODE_LOG') if 'ยังไม่ยืนยันสิทธิ' in text(g.get('evidence_rights'))}
    # Points the owner cleared for display although GEOCODE_LOG holds them (OWNER_CLEARED_POINTS).
    rights_held -= set(OWNER_CLEARED_POINTS)
    private_points = {}

    for r in stores:
        oid = text(r['outlet_id'])
        dedup = text(r.get('dedup_status'))
        prov = province_of(r.get('province'))
        if text(r.get('province')) and not prov:
            unknown_province_labels[text(r.get('province'))] += 1
        sid, status = text(r.get('physical_site_id')), text(r.get('operating_status'))
        if sid and site_primary.get(sid) != oid:
            review = 'same_site'
        elif not prov:
            review = 'no_province'
        elif 'closed' in status:
            review = 'closed'
        elif status == 'historical_current_status_unresolved':
            review = 'historical'
        else:
            review = ''
        listed = not review
        # venue: a confirmed located-in link to 01_VENUES, else the master's explicit published-host join to a production centre
        link = text(r.get('common_retail_venue_link_status'))
        vid = text(r.get('common_retail_venue_ids')) if text(r.get('common_retail_venue_ids')) and link in CONFIRMED_LINKS else ''
        uuid = text(r.get('citymeter_shopping_center_id')) if text(r.get('host_join_method')) else ''
        if vid and vid not in sc_rows:
            report['venue']['id_not_in_venues'] += 1
            vid = ''
        if not vid and uuid and crosswalk.get(uuid) in sc_rows:
            vid = crosswalk[uuid]
        venue = center_for(vid, uuid) if (vid or uuid) else None
        # placement
        lat, lon = num(r.get('latitude')), num(r.get('longitude'))
        gstatus = text(r.get('geometry_status'))
        placed = withheld = ''
        if gstatus == 'source_location_conflict_held':
            lat = lon = None  # held: never used, and raw_source_latitude/longitude are never read
        elif inside_box(lon, lat) and gstatus == 'source_point_not_field_verified':
            placed = 'own'
        elif inside_box(lon, lat) and gstatus == 'host_context_only':
            placed = 'host'
        elif inside_box(lon, lat) and gstatus == 'approximate_frontage_reference':
            placed, withheld = 'approx', 'approximate'
        else:
            lat = lon = None
        if placed and oid in rights_held:
            withheld = withheld or 'rights'
        if placed:
            at = province_at(lon, lat)
            if at == '?':
                wrong_pins.append(oid)
                lat = lon = None
                placed = withheld = ''
            elif prov and at and at != prov['code']:
                province_mismatch.append({'id': oid, 'named': prov['code'], 'point': at})
        if not placed and venue and venue['externalId'] and venue['latitude'] is not None and prov \
                and venue['provinceCode'] == prov['code']:
            lat, lon, placed = venue['latitude'], venue['longitude'], 'venue'
        area = hood_at(lon, lat) if placed else ''
        seg = text(r.get('segment'))
        if seg not in SEGMENTS:
            report['segment']['unknown:' + seg] += 1
        fmt = text(r.get('store_format'))
        channel = venue['kind'] if venue else ('department_counter' if fmt == 'department_counter' else 'unclassified')
        brand = brands_tab.get(text(r.get('brand_id')), {})
        row = {
            'id': oid, 'brand': text(r.get('brand_name')), 'brandId': text(r.get('brand_id')),
            'name': text(r.get('store_name')), 'venue': venue['name'] if venue else '', 'mallId': venue['id'] if venue else '',
            'province': prov['en'] if prov else '', 'district': text(r.get('district')),
            'segment': seg, 'channel': channel, 'cohort': 'listed' if listed else 'review', 'review': review,
            'identity': '' if dedup == 'source_listing_retained' else dedup, 'site': sid,
            'siteOf': site_primary[sid] if review == 'same_site' else '',
            'status': text(r.get('operating_status')), 'evidence': text(r.get('evidence_status')),
            'sourceType': text(r.get('source_type')), 'format': fmt,
            'source': text(r.get('source_url')), 'statusSource': text(r.get('status_source_url')),
            'checkedOn': day(r.get('checked_on')), 'sourceDate': day(r.get('source_date')),
            'latitude': None if withheld else lat, 'longitude': None if withheld else lon, 'placed': placed, 'pointWithheld': withheld,
            'geometryRole': text(r.get('geometry_role')), 'geometryStatus': gstatus,
            'coordinateSource': text(r.get('coordinate_source_url')),
            'unitFloor': text(r.get('unit_floor')), 'group': text(r.get('operator_group')), 'areaId': area,
        }
        if row['coordinateSource'] == row['source']:
            row['coordinateSource'] = ''
        if row['statusSource'] == row['source']:
            row['statusSource'] = ''
        rows.append(row)
        if withheld:
            private_points[oid] = [lat, lon, placed, withheld]
            report['withheld'][withheld] += 1
        report['cohort'][row['cohort']] += 1
        report['placed:' + row['cohort']][placed or 'none'] += 1
        if row['review']:
            report['review'][row['review']] += 1

    rows.sort(key=lambda x: x['id'])
    used = {x['mallId'] for x in rows if x['mallId']}
    centers_out = sorted((c for k, c in centers.items() if k in used), key=lambda c: c['id'])

    # ---- neighbourhoods: the registry outlines that hold at least one placed row ----------------------------------
    holding = Counter(x['areaId'] for x in rows if x['areaId'])
    listed_holding = Counter(x['areaId'] for x in rows if x['areaId'] and x['cohort'] == 'listed')
    hoods = []
    for hid, _, f in hood_shapes:
        if hid not in holding:
            continue
        h = hood_rows[hid]
        hoods.append({'type': 'Feature', 'id': hid, 'geometry': rounded(f['geometry'], 6), 'properties': {
            'id': hid, 'name': h['name'], 'provinceCode': h.get('province') or '', 'center': h.get('ref'),
            'areaM2': h.get('areaM2'), 'kind': h.get('kind') or f['properties'].get('kind') or '',
            'nameStatus': h.get('nameStatus') or '', 'aliases': h.get('aliases') or [],
            'status': 'registry_draft', 'priority': 100,
        }})
    hoods.sort(key=lambda f: (-listed_holding[f['id']], f['id']))
    hood_meta = {
        'version': f'{a.read_on}-registry', 'checkedOn': a.read_on,
        'source': 'CityMETER central neighbourhood registry (ทะเบียนย่านกลาง CityMETER), as CityMETER · Commercial District publishes it: '
                  'data/boundaries.geojson (outlines) and data/neighborhoods.json (names, province, reference point)',
        'sourceRepository': 'https://github.com/montri-th/commercialdistrict',
        'sourceCommit': git_head(cd),
        'sourceSha256': {'boundaries.geojson': sha256_file(cd / 'data/boundaries.geojson'), 'neighborhoods.json': sha256_file(cd / 'data/neighborhoods.json')},
        'registryStatus': bnd['metadata'].get('status'),
        'simplification': bnd['metadata'].get('simplification'),
        'license': bnd['metadata'].get('license'),
        'membership': 'Point-in-polygon on the published outline at build time (scripts/build-data.py), stored on each row as areaId; '
                      'only placed rows take part; a row outside every outline belongs to no neighbourhood (never a zero).',
        'coverage': f'{len(hoods)} of {len(hood_shapes)} registry neighbourhoods hold at least one placed optical row.',
        'nameNote': 'Registry names are drafts pending local validation; the registry carries no English names.',
        'crs': 'OGC:CRS84 / WGS84 longitude, latitude',
    }

    # ---- venue buildings: host footprints the family already published, by venue id (never by name or distance) ---
    by_venue = defaultdict(list)
    for x in rows:
        if x['mallId']:
            by_venue[x['mallId']].append(x['id'])
    buildings = []
    scb = json.load(open(sc / 'data/venue-buildings.geojson', encoding='utf-8'))
    for f in scb['features']:
        p = f['properties']
        ids = [v for v in p.get('venue_ids', []) if v in by_venue]
        if not ids:
            continue
        buildings.append({'type': 'Feature', 'geometry': f['geometry'], 'properties': {
            'host_id': p.get('host_id'), 'osm_id': p.get('osm_id'), 'source_url': p.get('source_url'),
            'geometry_source': 'CityMETER · Shopping Center demo data/venue-buildings.geojson (OpenStreetMap-derived)',
            'geometry_role': p.get('geometry_role'), 'join_method': 'venue_id (01_VENUES) of the rows = venue_ids of the footprint',
            'outlet_ids': sorted({o for v in ids for o in by_venue[v]}), 'mall_ids': ids,
            'venue_names': sorted({centers[v]['name'] for v in ids}), 'retrieved_on': p.get('retrieved_on'), 'license': p.get('license'),
            'height_m': p.get('height_m'), 'base_m': p.get('base_m'), 'display_height_m': p.get('display_height_m'),
            'display_base_m': p.get('display_base_m'), 'height_status': p.get('height_status'), 'render_as': p.get('render_as'),
            'height_note': p.get('height_note'), 'citymeter_building_id': p.get('citymeter_building_id'),
        }})
    have = {v for b in buildings for v in b['properties']['mall_ids']}
    lb = json.load(open(lux / 'data/venue-buildings.geojson', encoding='utf-8'))
    for f in lb['features']:
        p = f['properties']
        ids = []
        for u in p.get('mall_ids', []):
            key = crosswalk.get(u) if crosswalk.get(u) in by_venue else (u if u in by_venue else '')
            if key and key not in have:
                ids.append(key)
        if not ids:
            continue
        q = {k: v for k, v in p.items() if k not in ('outlet_ids', 'mall_ids', 'venue_names', 'source_names', 'selected_outlet_ids')}
        q.update({'geometry_source': 'CityMETER · Luxury Brands demo data/venue-buildings.geojson (' + text(p.get('geometry_source')) + ')',
                  'join_method': 'CityMETER Shopping Center id of the rows (or its 01_VENUES id) = mall_ids of the footprint',
                  'outlet_ids': sorted({o for v in ids for o in by_venue[v]}), 'mall_ids': sorted(set(ids)),
                  'venue_names': sorted({centers[v]['name'] for v in ids})})
        buildings.append({'type': 'Feature', 'geometry': f['geometry'], 'properties': q})
    building_meta = {
        'as_of': a.read_on, 'scope': 'Host buildings of the venues that hold Optical Shops rows, as the CityMETER demo family published them',
        'source_row_grain': 'outlet record; a footprint is the host building, not the shop unit',
        'geometry_license': 'ODbL-1.0', 'attribution': '© OpenStreetMap contributors', 'attribution_url': 'https://www.openstreetmap.org/copyright',
        'sources': [f"https://github.com/montri-th/shoppingcenter/blob/{git_head(sc)}/data/venue-buildings.geojson",
                    f"https://github.com/montri-th/luxurybrands/blob/{git_head(lux)}/data/venue-buildings.geojson"],
        'features': len(buildings), 'venues': len({v for b in buildings for v in b['properties']['mall_ids']}),
        'fallback_height_m': 3,
        'limitations': ['Original footprints only, as the source demo published them; nothing is generated or matched by distance.',
                        'A footprint is joined to rows only through the venue id the master links them to; it does not prove a floor, unit or entrance.',
                        'Heights are source or model estimates, not survey measurements; 3 m is a display fallback only.'],
    }

    # ---- brands ---------------------------------------------------------------------------------------------------
    brand_rows = Counter(x['brandId'] for x in rows if x['cohort'] == 'listed')
    brands_out = []
    for bid in sorted({x['brandId'] for x in rows}):
        b = brands_tab.get(bid, {})
        brands_out.append({'id': bid, 'name': next(x['brand'] for x in rows if x['brandId'] == bid), 'nameTh': text(b.get('name_th')),
                           'operatorGroup': text(b.get('operator_group')), 'scope': text(b.get('scope_status')), 'listed': brand_rows.get(bid, 0)})

    listed = [x for x in rows if x['cohort'] == 'listed']
    meta = {
        'dataset': 'CityMETER Optical Shops Thailand', 'datasetTh': 'ร้านแว่นตา', 'registryId': 'research.TH.optical',
        'productId': 'opticalShops', 'asOf': readme_day(readme.get('ตรวจแหล่งข้อมูล ณ วันที่')) or a.read_on, 'readOn': a.read_on,
        'grain': 'one candidate outlet record of the research master (02_STORES) after source identity reconciliation — not a field-verified shopfront',
        'countRule': readme.get('วิธีนับร้าน', ''), 'countUnit': 'physical_site_id when the master gives one, else outlet_id',
        'countApplied': 'one count per physical site at its primary row (dedup_status source_listing_retained); a row without a site id '
                        'counts once whatever its dedup_status; a named province and a current listing (not historical_current_status_unresolved, not closed) are required',
        'policyCountEligibility': policy.get('count_eligibility', ''),
        'sites': len(site_primary), 'siteRows': sum(len(v) for v in site_rows.values()),
        'listedWithIdentityReview': sum(1 for x in rows if x['cohort'] == 'listed' and x['identity']),
        'withheldPoints': dict(Counter(x['pointWithheld'] for x in rows if x['pointWithheld'])),
        'master': {'title': 'CityMETER Optical Shops Thailand — Research Master', 'tab': '02_STORES',  # no link: the sheet is internal (0.1.7)
                   'exportSha256': sha256_file(a.master), 'exportedOn': a.read_on, 'rows': len(stores)},
        'records': len(rows), 'listed': len(listed), 'review': len(rows) - len(listed),
        'listedPlaced': sum(1 for x in listed if x['placed']),
        'placedBy': dict(Counter(x['placed'] for x in listed if x['placed'])),
        'listedBrands': len({x['brandId'] for x in listed}), 'provinces': len({x['province'] for x in listed}),
        'venues': len(centers_out), 'neighbourhoods': len(hoods), 'listedInNeighbourhoods': sum(1 for x in listed if x['areaId']),
        'hostRule': 'owner 2026-11-29 01:29 (MCP_SPATIAL_POLICY demo_host_venue_link_owner_approval_20261129): a venue point is a reference, never the shop position',
        'limitations': [
            'Listings are source observations (official retailer locators, an association directory, manufacturer stockist lists), not field-verified operating shops.',
            'Coverage is what the research collected, not a census of every optical shop in Thailand.',
            'Host and venue points are reference points, not shop entrances or units; an approximate frontage reference counts but is not drawn.',
            'A point whose redistribution right is not yet confirmed counts in its neighbourhood and group but is not published.',
            'Public access to a listing does not establish a redistribution or commercial reuse right; brand marks belong to their owners.',
            'Do not infer sales, footfall, income or demand from shop presence.',
        ],
    }
    data = {'meta': meta, 'rows': rows, 'centers': centers_out, 'brands': brands_out}

    out.mkdir(parents=True, exist_ok=True)
    # The published file carries no readable coordinates (owner 2026-12-18 16:24; scripts/point_codec.py): the points
    # are packed, and a point's source link (often a map link with the coordinates in it) is not published. A link that
    # carries a contact detail, a service address and a venue's second id are taken out last (publication_filter.py).
    published = copy.deepcopy(data)
    for x in published['rows']:
        x.pop('coordinateSource', None)
    dump(out / 'optical.json', clean(point_codec.pack(published), 'data/optical.json'))
    if a.private_out:
        priv = Path(a.private_out).resolve()
        if ROOT.resolve() in priv.parents:
            raise SystemExit('--private-out must lie outside the repository')
        priv.parent.mkdir(parents=True, exist_ok=True)
        dump(priv, {'note': 'withheld points (approximate frontage, rights not confirmed): for scripts/build-groups.py only; never publish',
                    'masterExportSha256': sha256_file(a.master), 'points': private_points})
    elif private_points:
        print(f'note: {len(private_points)} withheld points not written (no --private-out); groups will not place them', file=sys.stderr)
    dump(out / 'neighborhoods.geojson', {'type': 'FeatureCollection', 'name': 'CityMETER central neighbourhood registry (optical subset)', 'metadata': hood_meta, 'features': hoods})
    dump(out / 'provinces.geojson', {'type': 'FeatureCollection', 'metadata': {
        'source': prov_src['metadata'].get('source'), 'sourceRepository': 'https://github.com/montri-th/commercialdistrict',
        'sourceCommit': git_head(cd), 'sourceSha256': sha256_file(cd / 'data/provinces.geojson'),
        'retrievedOn': prov_src['metadata'].get('retrievedOn'), 'simplification': prov_src['metadata'].get('simplification') + '; coordinates rounded to 4 decimals here (display only)',
        'limits': prov_src['metadata'].get('limits'), 'features': len(provinces)}, 'features': provinces})
    dump(out / 'venue-buildings.geojson', clean({'type': 'FeatureCollection', 'metadata': building_meta, 'features': buildings}, 'data/venue-buildings.geojson'))
    rep = {
        'builtOn': a.read_on, 'masterExportSha256': meta['master']['exportSha256'],
        'counts': {k: dict(v) for k, v in report.items()},
        'unknownProvinceLabels': dict(unknown_province_labels),
        'wrongPins': wrong_pins, 'pointInOtherProvince': province_mismatch,
        'sites': {'sites': len(site_primary), 'rows': sum(len(v) for v in site_rows.values()),
                  'secondary': sorted(x['id'] for x in rows if x['review'] == 'same_site')},
        'listedWithIdentityReview': sorted(x['id'] for x in rows if x['cohort'] == 'listed' and x['identity']),
        'withheldPoints': sorted(private_points),
        'crosswalk': {'uuidToVenue': len(crosswalk), 'conflicts': sorted(conflicts)},
        'centers': len(centers_out), 'centersWithPoint': sum(1 for c in centers_out if c['latitude'] is not None),
        'buildings': {'features': len(buildings), 'venues': building_meta['venues']},
        'neighbourhoods': {'withRows': len(hoods), 'registry': len(hood_shapes)},
        'checkAgainstCommercialDistrict': compare_cd(listed, hood_rows),
    }
    dump(out / 'build-report.json', rep)
    print(json.dumps({'rows': len(rows), 'listed': len(listed), 'placed': meta['placedBy'], 'listedPlaced': meta['listedPlaced'],
                      'brands': meta['listedBrands'], 'centers': len(centers_out), 'hoods': len(hoods), 'buildings': len(buildings),
                      'wrongPins': len(wrong_pins), 'mismatch': len(province_mismatch), 'unknownProv': dict(unknown_province_labels)},
                     ensure_ascii=False))


def readme_day(value):
    m = re.match(r'^(\d{4}-\d{2}-\d{2})', text(value))
    return m[1] if m else ''


def compare_cd(listed, hood_rows):
    """Per-neighbourhood counts here against the optical counts CityMETER · Commercial District published (its own read of
    an earlier export): a check, never an input."""
    mine = Counter(x['areaId'] for x in listed if x['areaId'])
    theirs = {k: (r.get('c') or {}).get('optical', 0) for k, r in hood_rows.items()}
    keys = set(mine) | {k for k, v in theirs.items() if v}
    diff = {k: [mine.get(k, 0), theirs.get(k, 0)] for k in keys if mine.get(k, 0) != theirs.get(k, 0)}
    return {'neighbourhoodsHere': len(mine), 'neighbourhoodsThere': sum(1 for v in theirs.values() if v),
            'insideHere': sum(mine.values()), 'insideThere': sum(theirs.values()), 'differing': len(diff),
            'largestDifferences': sorted(diff.items(), key=lambda kv: -abs(kv[1][0] - kv[1][1]))[:15]}


def git_head(path):
    head = Path(path) / '.git' / 'HEAD'
    try:
        ref = head.read_text().strip()
        if ref.startswith('ref: '):
            p = Path(path) / '.git' / ref[5:]
            if p.exists():
                return p.read_text().strip()
            packed = (Path(path) / '.git' / 'packed-refs').read_text()
            m = re.search(r'^([0-9a-f]{40}) ' + re.escape(ref[5:]) + '$', packed, re.M)
            return m[1] if m else ''
        return ref
    except OSError:
        return ''


def dump(path, obj):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')


if __name__ == '__main__':
    main()
