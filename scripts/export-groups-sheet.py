#!/usr/bin/env python3
"""CityMETER · Optical Shops — the optical-shop groups as tables for the research master (and Yolk MCP).

    python3 -I scripts/export-groups-sheet.py [--out <folder outside the repository>]

Owner 2026-12-18 14:47, VERBATIM (part): “… เมื่อข้อมูลพร้อมแล้วพี่ลงมือปรับ demo web เลยแล้ว update google sheet ให้ทันสมัยเสมอกัน
และให้ได้คุณภาพที่ Yolk MCP ดึงไปใช้ได้”

Reads data/groups.geojson, data/optical.json, data/provinces.geojson and package.json — the files the release serves —
and writes three CSV files (UTF-8, comma, LF, a header row) that ChatGPT pastes into the research master through a brief
(DATA_METHOD.md §10): the groups (one row per group), the members (one row per outlet_id in a group) and the data
dictionary rows for both. The tables are derived: each release replaces them in full, so the sheet and the demo hold the
same groups. Nothing here reads or writes a sheet; the CSV files are not part of the repository.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPE = {'venue': 'mall', 'market': 'market_core', 'roadside': 'roadside'}
GROUPS_TAB, MEMBERS_TAB = '17_OPTICAL_GROUPS', '18_OPTICAL_GROUP_MEMBERS'

DICTIONARY = [
    (GROUPS_TAB, 'cluster_id', 'text / id', 'รหัสกลุ่มร้านแว่น OPC-TH- + 10 ตัวแรกของ SHA-256 ของ <ชนิด>:<id อ้างอิง> (venue id · id ตลาดที่น้อยที่สุดในแกน · outlet id ที่น้อยที่สุดในกลุ่มริมถนน) ตัวพิมพ์ใหญ่ · คงเดิมข้ามรุ่นเมื่อ id อ้างอิงคงเดิม'),
    (GROUPS_TAB, 'cluster_name_th', 'text', 'ชื่อสถานที่ หรือชื่อตลาดที่มีสาขาผูกหรืออยู่ใกล้มากที่สุดในแกน หรือ “ริมถนน <อำเภอ>” ใช้ค้นเท่านั้น จับคู่ด้วย id'),
    (GROUPS_TAB, 'cluster_name_en', 'text / nullable', 'ชื่ออังกฤษของสถานที่หรือตลาดจากทะเบียนสถานที่ CityMETER ว่างเมื่อทะเบียนไม่มี'),
    (GROUPS_TAB, 'cluster_type', 'enum', 'mall = สาขาที่ venue id ผูกกับสถานที่เดียว (ศูนย์การค้า ไฮเปอร์มาร์เก็ต คอมมูนิตี้มอลล์ เอาต์เล็ต) · market_core = ตลาดที่ห่างกันทีละไม่เกิน 300 ม. กับสาขาที่ห่างตลาดไม่เกิน 300 ม. หรือผูก id กับตลาด · roadside = สาขาริมถนนอย่างน้อย 3 สาขาจาก 2 ผู้ประกอบการ ห่างกันทีละไม่เกิน 150 ม.'),
    (GROUPS_TAB, 'rule_version', 'text', 'รุ่นกติกาการจัดกลุ่ม (DATA_METHOD.md §10 ของเดโม Optical Shops)'),
    (GROUPS_TAB, 'link_m', 'number / nullable', 'ระยะเชื่อมของกติกา (ม.) market_core 300 · roadside 150 · mall ว่าง'),
    (GROUPS_TAB, 'shops', 'number', 'สาขา listed ในกลุ่ม (กติกานับของ MCP_SPATIAL_POLICY count_eligibility) = จำนวนแถวสมาชิกที่ count_eligible = TRUE'),
    (GROUPS_TAB, 'brands', 'number', 'แบรนด์ไม่ซ้ำในสาขา listed ของกลุ่ม'),
    (GROUPS_TAB, 'operators', 'number', 'ผู้ประกอบการไม่ซ้ำ: operator_group ของ 02_STORES ถ้ามี มิฉะนั้น brand_id'),
    (GROUPS_TAB, 'chain_shops', 'number', 'สาขาของแบรนด์ที่มีมากกว่าหนึ่งสาขา listed ในทะเบียน'),
    (GROUPS_TAB, 'independent_shops', 'number', 'สาขาของแบรนด์ที่มีสาขา listed เดียวในทะเบียน'),
    (GROUPS_TAB, 'markets', 'number / nullable', 'จำนวนตลาดในแกน (market_core เท่านั้น)'),
    (GROUPS_TAB, 'venue_id', 'text / nullable', 'id ทะเบียนสถานที่ CityMETER ของสถานที่ (mall) หรือของตลาดที่ใช้เป็นชื่อกลุ่ม (market_core)'),
    (GROUPS_TAB, 'centroid_lat', 'number', 'ละติจูด WGS84 ของกลางกลุ่ม (ค่าเฉลี่ยของจุดตลาดและจุดสาขา หรือจุดสถานที่) ไม่ใช่ทางเข้า'),
    (GROUPS_TAB, 'centroid_lon', 'number', 'ลองจิจูด WGS84 ของกลางกลุ่ม'),
    (GROUPS_TAB, 'outline_wkt', 'text / WKT', 'ขอบที่คำนวณจากจุด (เปลือกนูนบวก 50 ม. · mall ใช้จุดสถานที่บวก 100 ม.) ไม่ใช่ขอบเขตจริง'),
    (GROUPS_TAB, 'province', 'text', 'จังหวัดของอำเภอที่กลางกลุ่มอยู่ ชื่อไทยแบบเดียวกับ 02_STORES'),
    (GROUPS_TAB, 'province_code', 'text / code', 'รหัสจังหวัด 3 ตัวอักษรของ CityMETER (เช่น BKK)'),
    (GROUPS_TAB, 'district', 'text', 'อำเภอหรือเขตทางการที่กลางกลุ่มอยู่ (ขอบเขตอำเภอ RTSD 2562 ตามรหัส CityMETER production lv1 · ชื่อไทยตามทะเบียนพื้นที่ CityMETER)'),
    (GROUPS_TAB, 'district_code', 'text / code', 'รหัสอำเภอ 4 หลักของกรมการปกครอง (CityMETER production lv1) ใช้จับคู่แทนชื่อ'),
    (GROUPS_TAB, 'registry_area_id', 'text / nullable', 'รหัสย่านทะเบียนกลาง (CMN-TH-) ที่กลางกลุ่มอยู่ข้างใน ว่างเมื่ออยู่นอกทุกย่าน'),
    (GROUPS_TAB, 'market_m', 'number', 'ระยะเส้นตรงจากกลางกลุ่มถึงตลาดใกล้สุด (ม.) market_core = 0'),
    (GROUPS_TAB, 'mall_m', 'number', 'ระยะเส้นตรงถึงห้างหรือร้านค้าใหญ่ใกล้สุด (ม.) mall = 0'),
    (GROUPS_TAB, 'hospital_m', 'number', 'ระยะเส้นตรงถึงโรงพยาบาลใกล้สุดของเดโม Hospital (ม.)'),
    (GROUPS_TAB, 'rail_m', 'number / nullable', 'ระยะเส้นตรงถึงสถานีรถไฟฟ้าที่เปิดแล้วของเดโม Transit (ม.) ว่างเมื่อเกิน 5,000 ม.'),
    (GROUPS_TAB, 'chain_stores_300m', 'number', 'จำนวนจุดร้านสะดวกซื้อและร้านขายยาเครือ (เดโม Grocery และ Pharmacy) ในรัศมี 300 ม. ของกลางกลุ่ม เป็นจำนวนรายการ ไม่ใช่คนเดินหรือยอดขาย'),
    (GROUPS_TAB, 'status', 'enum', 'candidate = คำนวณจากทะเบียน ยังไม่ตรวจหน้างาน · confirmed · rejected'),
    (GROUPS_TAB, 'evidence_urls', 'text / urls', 'หลักฐานเมื่อมีการตรวจ คั่นด้วย " | "'),
    (GROUPS_TAB, 'checked_on', 'date text YYYY-MM-DD', 'วันที่คำนวณหรือตรวจ'),
    (GROUPS_TAB, 'demo_release', 'text', 'รุ่นเดโม Optical Shops ที่ใช้กลุ่มชุดนี้ แท็บนี้ถูกแทนทั้งแท็บเมื่อออกรุ่นใหม่'),
    (GROUPS_TAB, 'note', 'text', 'หมายเหตุสั้น ไม่มี URL'),
    (MEMBERS_TAB, 'outlet_id', 'text / id', 'outlet_id ของ 02_STORES หนึ่งสาขาอยู่ได้กลุ่มเดียว'),
    (MEMBERS_TAB, 'cluster_id', 'text / id', 'cluster_id ของ ' + GROUPS_TAB),
    (MEMBERS_TAB, 'member_role', 'enum', 'member'),
    (MEMBERS_TAB, 'member_basis', 'enum', 'venue_id = venue id ของสาขาผูกกับสถานที่ · market_venue_id = venue id ผูกกับตลาดในแกน · near_market = จุดของสาขาเองห่างตลาดในแกนไม่เกิน 300 ม. · roadside_cluster = อยู่ในแนวร้านริมถนนตามกติกา'),
    (MEMBERS_TAB, 'count_eligible', 'boolean text', 'TRUE = สาขา listed ที่นับใน shops · FALSE = สาขา review ที่อยู่ในกลุ่มแต่ไม่นับ'),
    (MEMBERS_TAB, 'in_mall_flag', 'boolean text', 'TRUE เมื่อกลุ่มเป็น mall'),
    (MEMBERS_TAB, 'rule_version', 'text', 'รุ่นกติกาการจัดกลุ่ม'),
]
GROUP_FIELDS = [f for t, f, _, _ in DICTIONARY if t == GROUPS_TAB]
MEMBER_FIELDS = [f for t, f, _, _ in DICTIONARY if t == MEMBERS_TAB]


def write(path, fields, rows):
    with open(path, 'w', newline='', encoding='utf-8') as fh:
        w = csv.DictWriter(fh, fieldnames=fields, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True, help='a folder outside the repository')
    out = Path(ap.parse_args().out)
    out.mkdir(parents=True, exist_ok=True)
    gj = json.load(open(ROOT / 'data/groups.geojson', encoding='utf-8'))
    rows = {r['id']: r for r in json.load(open(ROOT / 'data/optical.json', encoding='utf-8'))['rows']}
    centers = {c['id']: c for c in json.load(open(ROOT / 'data/optical.json', encoding='utf-8'))['centers']}
    provinces = {f['properties']['code']: f['properties'] for f in json.load(open(ROOT / 'data/provinces.geojson', encoding='utf-8'))['features']}
    by_en = {p['nameEn']: code for code, p in provinces.items()}
    release = 'opticalshops ' + json.load(open(ROOT / 'package.json', encoding='utf-8'))['version']
    meta = gj['metadata']
    rule = meta['rules']['ruleVersion']
    link = {'venue': '', 'market': meta['rules']['marketLinkM'], 'roadside': meta['rules']['roadsideLinkM']}

    groups, members, problems = [], [], []
    for f in gj['features']:
        p = f['properties']
        code = p.get('provinceCode') or by_en.get(p['province'], '')
        if code != by_en.get(p['province']):
            problems.append(f"{p['id']}: district polygon in {code}, most shops in {p['province']}")
        if not p.get('districtCode'):
            problems.append(f"{p['id']}: no official district")
        ring = f['geometry']['coordinates'][0]
        listed = 0
        for m in p['members']:
            r = rows[m]
            eligible = r['cohort'] == 'listed'
            listed += eligible
            if p['kind'] == 'venue':
                basis = 'venue_id'
            elif p['kind'] == 'market':
                basis = 'market_venue_id' if r.get('mallId') and (centers.get(r['mallId']) or {}).get('kind') == 'market' else 'near_market'
            else:
                basis = 'roadside_cluster'
            members.append({'outlet_id': m, 'cluster_id': p['id'], 'member_role': 'member', 'member_basis': basis,
                            'count_eligible': 'TRUE' if eligible else 'FALSE', 'in_mall_flag': 'TRUE' if p['kind'] == 'venue' else 'FALSE',
                            'rule_version': rule})
        if listed != p['shops']:
            problems.append(f"{p['id']}: {listed} listed members, shops {p['shops']}")
        groups.append({
            'cluster_id': p['id'], 'cluster_name_th': p['name'], 'cluster_name_en': p.get('nameEn') or '', 'cluster_type': TYPE[p['kind']],
            'rule_version': rule, 'link_m': link[p['kind']], 'shops': p['shops'], 'brands': p['brands'], 'operators': p['operators'],
            'chain_shops': p['chainShops'], 'independent_shops': p['singleShops'], 'markets': p['markets'] or '',
            'venue_id': p.get('venueId') or '', 'centroid_lat': p['center'][1], 'centroid_lon': p['center'][0],
            'outline_wkt': 'POLYGON((' + ', '.join(f'{x:.5f} {y:.5f}' for x, y in ring) + '))',
            'province': (provinces.get(code) or {}).get('name', ''), 'province_code': code,
            'district': p.get('district') or '', 'district_code': p.get('districtCode') or '',
            'registry_area_id': p.get('registryAreaId') or '', 'market_m': p['marketM'], 'mall_m': p['mallM'],
            'hospital_m': p['hospitalM'], 'rail_m': '' if p['railM'] is None else p['railM'],
            'chain_stores_300m': p['chainStores300'], 'status': 'candidate', 'evidence_urls': '', 'checked_on': meta['builtOn'],
            'demo_release': release, 'note': 'คำนวณจากจุดร้านและรหัสสถานที่ ยังไม่ตรวจหน้างาน'})
    groups.sort(key=lambda r: (r['cluster_type'], -r['shops'], r['cluster_id']))
    members.sort(key=lambda r: (r['cluster_id'], r['outlet_id']))
    assert len({r['cluster_id'] for r in groups}) == len(groups), 'cluster_id repeats'
    assert len({r['outlet_id'] for r in members}) == len(members), 'an outlet in two groups'
    assert not any('http' in str(v) for r in groups for k, v in r.items() if k != 'evidence_urls'), 'a URL outside evidence_urls'
    if problems:
        raise SystemExit('\n'.join(problems))
    sums = {
        'groups.csv': write(out / 'groups.csv', GROUP_FIELDS, groups),
        'group-members.csv': write(out / 'group-members.csv', MEMBER_FIELDS, members),
        'group-dictionary.csv': write(out / 'group-dictionary.csv', ['table', 'field', 'type', 'definition'],
                                      [dict(zip(('table', 'field', 'type', 'definition'), d)) for d in DICTIONARY]),
    }
    print(json.dumps({'release': release, 'rule': rule, 'groups': len(groups), 'members': len(members),
                      'countEligible': sum(m['count_eligible'] == 'TRUE' for m in members), 'dictionary': len(DICTIONARY),
                      'groupsSha256': hashlib.sha256((ROOT / 'data/groups.geojson').read_bytes()).hexdigest(), 'files': sums},
                     ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
