#!/usr/bin/env python3
"""CityMETER · Optical Shops — brand logos, byte for byte as the research master recorded them.

    python3 -I scripts/build-brand-logos.py --master <xlsx export> --files <folder of logo files> --read-on YYYY-MM-DD

A file is used only when its SHA-256 equals the master's 01_BRANDS `logo_sha256` for that brand — never by name — and
only for the brand's own primary mark (logo_notes first token brand_primary). The files come from two places, both kept
outside this repository until they pass the check: the master's logo library on Drive (logo_file_url) and the
Shopping Center demo, which already ships 29 of them (montri-th/shoppingcenter assets/tenant-logos/, entries
research.TH.optical|<brand id> of assets/tenant-logos-manifest.json, same check).

Writes assets/brand-logos.svg (one <symbol> per brand: the original bytes as an image data URI on a backing plate, the
Luxury Brands sprite format), data/brand-logos.json (the registry js/brand-logos.js reads) and
assets/brand-logos-manifest.json (hashes and counts). Backing: an opaque image keeps the colour of its own corners
(white → #FFFFFF, near black → #182327); a transparent mark sits on the LDS surface-soft stone #E5E9E6 unless the master
says it is drawn for a dark surface (logo_notes “พื้น dark”) → #182327. No recolouring, cropping or tracing.
A source page whose own address carries a contact detail is named by its site (scripts/publication_filter.py).
Collecting a file is not a trademark licence.
"""
import argparse, base64, hashlib, io, json, re, sys
from urllib.parse import urlparse
from pathlib import Path
from xml.etree import ElementTree as ET

import openpyxl
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from publication_filter import clean  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SOFT, WHITE, DARK = '#E5E9E6', '#FFFFFF', '#182327'
MIME = {'png': 'image/png', 'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'svg': 'image/svg+xml', 'webp': 'image/webp'}


def text(v):
    return '' if v is None else str(v).strip()


def table(wb, tab):
    rows = list(wb[tab].iter_rows(values_only=True))
    head = [text(h) for h in rows[0]]
    return [dict(zip(head, r)) for r in rows[1:] if any(v not in (None, '') for v in r)]


def svg_size(data):
    root = ET.fromstring(data)
    vb = root.get('viewBox') or root.get('viewbox')
    if vb:
        x, y, w, h = [float(v) for v in re.split(r'[\s,]+', vb.strip())[:4]]
        return w, h
    num = lambda v: float(re.match(r'[\d.]+', v or '0')[0] or 0)
    return num(root.get('width')), num(root.get('height'))


def backing(data, mime, notes):
    """The plate under a mark (see the module docstring)."""
    dark_surface = bool(re.search(r'พื้น\s*dark', notes or ''))
    if mime == 'image/svg+xml':
        return DARK if dark_surface else SOFT
    im = Image.open(io.BytesIO(data))
    im.load()
    has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    rgba = im.convert('RGBA')
    w, h = rgba.size
    corners = [rgba.getpixel(p) for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]]
    if has_alpha and all(c[3] < 32 for c in corners):
        return DARK if dark_surface else SOFT
    light = all(min(c[:3]) >= 235 for c in corners)
    darkc = all(max(c[:3]) <= 40 for c in corners)
    return WHITE if light else DARK if darkc else (DARK if dark_surface else SOFT)


# The demo's logo registry refuses asset URLs on Google's file hosts (js/brand-logos.js publicSourceURL): a logo whose
# image was taken from one keeps that URL in the manifest's inputs and leaves it out of data/brand-logos.json.
PRIVATE_HOST = re.compile(r'(^|\.)(drive\.google\.com|docs\.google\.com|drive\.usercontent\.google\.com|googleusercontent\.com)$', re.I)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--master', required=True)
    ap.add_argument('--files', required=True)
    ap.add_argument('--read-on', required=True)
    a = ap.parse_args()
    wb = openpyxl.load_workbook(a.master, read_only=True, data_only=True)
    pool = {}
    for p in Path(a.files).iterdir():
        if p.is_file():
            b = p.read_bytes()
            pool[hashlib.sha256(b).hexdigest()] = (p, b)
    data = json.load(open(ROOT / 'data/optical.json', encoding='utf-8'))
    shown = {r['brandId'] for r in data['rows']}
    brands, symbols, skipped, withheld = [], [], [], {}
    for b in table(wb, '01_BRANDS'):
        bid, sha = text(b.get('brand_id')), text(b.get('logo_sha256')).lower()
        if not sha or bid not in shown:
            continue
        notes = text(b.get('logo_notes'))
        if not notes.startswith('brand_primary'):
            skipped.append({'id': bid, 'reason': 'not_brand_primary'})
            continue
        if sha not in pool:
            skipped.append({'id': bid, 'reason': 'file_not_in_pool'})
            continue
        path, raw = pool[sha]
        ext = (text(b.get('logo_format')) or path.suffix.lstrip('.')).lower()
        mime = MIME.get(ext) or MIME.get(path.suffix.lstrip('.').lower())
        if mime == 'image/svg+xml':
            w, h = svg_size(raw)
        else:
            with Image.open(io.BytesIO(raw)) as im:
                w, h = im.size
        if not (w > 0 and h > 0):
            skipped.append({'id': bid, 'reason': 'no_size'})
            continue
        name = next(r['brand'] for r in data['rows'] if r['brandId'] == bid)
        bg = backing(raw, mime, notes)
        sprite = 'logo-' + bid.lower()
        asset = text(b.get('logo_asset_url')) or None
        if asset and PRIVATE_HOST.search(urlparse(asset).hostname or ''):
            withheld[bid] = asset
            asset = None
        brands.append({'id': bid, 'name': name, 'spriteId': sprite, 'sourceURL': text(b.get('logo_source_url')),
                       'assetURL': asset, 'sourceSHA256': sha, 'mime': mime,
                       'width': round(w, 2), 'height': round(h, 2), 'bytes': len(raw), 'background': bg,
                       'sourceKind': 'official_brand', 'altTh': f'โลโก้ {name}', 'altEn': f'{name} logo',
                       'checkedOn': text(b.get('logo_checked_on'))[:10]})
        uri = f'data:{mime};base64,' + base64.b64encode(raw).decode()
        esc = name.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
        symbols.append(f'<symbol id="{sprite}" viewBox="0 0 320 160"><title>{esc}</title><rect width="320" height="160" fill="{bg}"/>'
                       f'<svg x="12" y="12" width="296" height="136" viewBox="0 0 {round(w, 2)} {round(h, 2)}" preserveAspectRatio="xMidYMid meet" overflow="hidden">'
                       f'<image x="0" y="0" width="{round(w, 2)}" height="{round(h, 2)}" preserveAspectRatio="xMidYMid meet" href="{uri}"/></svg></symbol>')
    for x in brands:
        if not x['assetURL']:
            del x['assetURL']
    sprite = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs>' + ''.join(symbols) + '</defs></svg>\n'
    (ROOT / 'assets').mkdir(exist_ok=True)
    (ROOT / 'assets/brand-logos.svg').write_text(sprite, encoding='utf-8')
    sprite_sha = hashlib.sha256(sprite.encode()).hexdigest()
    counts = {bg: sum(1 for x in brands if x['background'] == bg) for bg in (SOFT, WHITE, DARK)}
    meta = {'asOf': a.read_on, 'version': f'{a.read_on}-r1', 'count': len(brands), 'spriteURL': 'assets/brand-logos.svg',
            'spriteSHA256': sprite_sha, 'spriteRevision': sprite_sha[:12], 'symbolViewBox': '0 0 320 160',
            'identityRole': 'Identify each observed optical retail brand in CityMETER Optical Shops pins, lists and details',
            'registry': 'CityMETER Optical Shops Thailand — Research Master, tab 01_BRANDS (logo_sha256, logo_notes brand_primary)',
            'transformation': f'Original approved logo bytes embedded unchanged as an SVG image data URI on a backing plate: {counts[SOFT]} on LDS surface-soft stone {SOFT}, {counts[WHITE]} on white {WHITE} (opaque white sources), {counts[DARK]} on dark {DARK}. No recolouring, inversion, cropping or tracing.',
            'rights': 'Brand marks remain the property of their owners. Identification in this owner-requested demo does not imply endorsement or a trademark licence.'}
    json.dump(clean({'meta': meta, 'brands': brands}, 'data/brand-logos.json'), open(ROOT / 'data/brand-logos.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    manifest = {'version': meta['version'], 'createdOn': a.read_on, 'count': len(brands),
                'publicationBasis': {'kind': 'user_requested_brand_identity_display',
                                     'scope': 'Identify brands in the owner-requested public CityMETER Optical Shops demo: pins, lists and details.',
                                     'rightsStatement': meta['rights']},
                'transformation': meta['transformation'],
                'outputs': [{'path': 'assets/brand-logos.svg', 'sha256': sprite_sha, 'bytes': len(sprite.encode())}],
                'inputs': [{'id': x['id'], 'sha256': x['sourceSHA256'], 'bytes': x['bytes'], 'mime': x['mime'], **({'assetURL': withheld[x['id']], 'assetURLInRegistry': False} if x['id'] in withheld else {})} for x in brands],
                'skipped': skipped}
    json.dump(clean(manifest, 'assets/brand-logos-manifest.json'), open(ROOT / 'assets/brand-logos-manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(json.dumps({'logos': len(brands), 'skipped': skipped, 'backing': counts, 'spriteBytes': len(sprite.encode())}, ensure_ascii=False))


if __name__ == '__main__':
    main()
