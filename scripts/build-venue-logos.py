#!/usr/bin/env python3
"""CityMETER · Optical Shops — venue logos, taken from the CityMETER demo family by venue id only.

    python3 -I scripts/build-venue-logos.py --shoppingcenter <montri-th/shoppingcenter checkout> \
        --luxury <montri-th/luxurybrands checkout> --read-on YYYY-MM-DD

The research master's own venue logo tab (10_VENUE_LOGOS) has no collected file in this round (every row “กำลังค้นหา”),
so a venue shows a logo only when another demo of the family already published one for the same venue id (the rule of the
shared kit citymeter-logos, VenuePool: matched by venue id only, one artwork with one role, never by a name or a
distance):
  a 01_VENUES id (SC-…/VN-…)  → the Shopping Center demo's data/venue-logos.json `venues`;
  a CityMETER Shopping Center id → the Luxury Brands demo's data/venue-logos.json `centers` (a venue known here by its
                                01_VENUES id is found through the `externalId` of that demo's data/luxury.json centers).
Every file is copied only when its bytes equal the SHA-256 its own registry records. A source page whose own address
carries a contact detail is named by its site (scripts/publication_filter.py). Writes data/venue-logos.json
({meta, assets, centers, venues: []}) and assets/venue-logos/<file>. Collecting a file is not a trademark licence.
"""
import argparse, hashlib, json, re, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from publication_filter import clean  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def blob(repo, path):
    """A file of a checkout; from git when the working tree does not hold it (a sparse checkout)."""
    p = Path(repo) / path
    if p.exists():
        return p.read_bytes()
    return subprocess.run(['git', '-C', str(repo), 'show', f'HEAD:{path}'], check=True, capture_output=True).stdout


def head(repo):
    return subprocess.run(['git', '-C', str(repo), 'rev-parse', 'HEAD'], check=True, capture_output=True, text=True).stdout.strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shoppingcenter', required=True)
    ap.add_argument('--luxury', required=True)
    ap.add_argument('--read-on', required=True)
    a = ap.parse_args()
    data = json.load(open(ROOT / 'data/optical.json', encoding='utf-8'))
    sc = json.load(open(Path(a.shoppingcenter) / 'data/venue-logos.json', encoding='utf-8'))
    lx = json.load(open(Path(a.luxury) / 'data/venue-logos.json', encoding='utf-8'))
    sc_assets = {x['key']: x for x in sc['assets']}
    lx_assets = {x['key']: x for x in lx['assets']}
    sc_by_venue = {v['id']: v for v in sc.get('venues', []) if v.get('key') in sc_assets}
    lx_by_center = {c['id']: c for c in lx.get('centers', []) if c.get('key') in lx_assets}
    lx_data = json.load(open(Path(a.luxury) / 'data/luxury.json', encoding='utf-8'))
    lx_id = {c['externalId']: c['id'] for c in lx_data['centers'] if c.get('externalId')}
    out_dir = ROOT / 'assets/venue-logos'
    out_dir.mkdir(parents=True, exist_ok=True)
    assets, centers, issues = {}, [], []
    for c in data['centers']:
        hit = None
        if c['externalId'] and c['externalId'] in sc_by_venue:
            link = sc_by_venue[c['externalId']]
            hit = ('shoppingcenter', a.shoppingcenter, sc_assets[link['key']], link.get('role') or 'venue_specific')
        elif lx_id.get(c['externalId'], c['id']) in lx_by_center:
            link = lx_by_center[lx_id.get(c['externalId'], c['id'])]
            hit = ('luxurybrands', a.luxury, lx_assets[link['key']], link.get('role') or 'venue_specific')
        if not hit:
            continue
        demo, repo, asset, role = hit
        raw = blob(repo, asset['file'])
        if hashlib.sha256(raw).hexdigest() != asset['sha256']:
            issues.append({'center': c['id'], 'file': asset['file'], 'reason': 'sha256 mismatch'})
            continue
        # The page's registry takes keys VL-<16 hex> (js/venue-logos.js); a family key in another form (Shopping Center's
        # BVL- keys) is re-keyed from the file's own SHA-256 and keeps its family key as `familyKey`.
        key = asset['key'] if re.fullmatch(r'VL-[a-f0-9]{16}', asset['key']) else 'VL-' + asset['sha256'][:16]
        if key not in assets:
            name = Path(asset['file']).name
            (out_dir / name).write_bytes(raw)
            assets[key] = {**{k: v for k, v in asset.items() if k != 'file'}, 'key': key, 'file': f'assets/venue-logos/{name}',
                           'from': f'montri-th/{demo}@{head(repo)[:7]}', **({'familyKey': asset['key']} if key != asset['key'] else {})}
        centers.append({'id': c['id'], 'name': c['name'], 'key': key, 'role': role, 'from': demo})
    meta = {'asOf': a.read_on, 'version': f'{a.read_on}-r1', 'count': len(assets), 'folder': 'assets/venue-logos/',
            'registry': 'CityMETER demo family venue logo registries by venue id: montri-th/shoppingcenter data/venue-logos.json (venues, 01_VENUES ids) and montri-th/luxurybrands data/venue-logos.json (centers, CityMETER Shopping Center ids)',
            'masterTab': 'The research master tab 10_VENUE_LOGOS has no collected file in this round; its rows are not used.',
            'centersWithLogo': len(centers), 'centers': len(data['centers']),
            # Every logo the family registries tie to one of this page's venues is here: nothing is pending transfer.
            'expected': len(assets), 'pending': [], 'status': 'complete' if not issues else 'partial',
            'coverage': f"{len(centers)} of {len(data['centers'])} venues have a logo in the CityMETER demo family; the others show their names.",
            'rights': 'Venue marks remain the property of their owners; collecting a file is not a trademark licence.',
            'licenseNote': 'โลโก้สถานที่เป็นของเจ้าของเครื่องหมาย การเก็บไฟล์ไว้แสดงในเดโมไม่ใช่ใบอนุญาตใช้เครื่องหมายการค้า'}
    json.dump(clean({'meta': meta, 'assets': sorted(assets.values(), key=lambda x: x['key']), 'centers': centers, 'venues': [], 'issues': issues}, 'data/venue-logos.json'),
              open(ROOT / 'data/venue-logos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps({'assets': len(assets), 'centers': len(centers), 'of': len(data['centers']), 'issues': issues}, ensure_ascii=False))


if __name__ == '__main__':
    main()
