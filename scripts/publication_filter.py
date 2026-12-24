#!/usr/bin/env python3
"""The last step of a data build: what a published file may not carry is taken out of it.

    python3 -I scripts/publication_filter.py            cleans the files scripts/publication-filter.json names, in place
    python3 -I scripts/publication_filter.py --check    changes nothing; exit 1 when a file is not clean

The same file in every demo that uses it; what a repository holds stands in scripts/publication-filter.json. The
builders pass what they are about to write through `clean`, so a rebuild gives the same records. The command does the
same to files already built, for a build whose private input (the research master) is not at hand; a second run changes
nothing.

1. A link whose own text carries a telephone number, an e-mail address, a LINE account or page, or an account handle
   (scripts/contact_rule.py) is withheld. The record keeps its place, its status and its dates; `<field>Site` names the
   site and `<field>Withheld` says why (telephone · email · line_id · account_handle), and the link is written nowhere.
   In a table of links that other records point to by position the entry becomes {"site", "withheld"}.
2. A telephone number, an e-mail address or a LINE account written into a name, an address or a note is cut from it.
3. The address of a CityMETER service, with the area ids in it, becomes the plain name of that source. The record's
   dates stay.
4. A field the configuration drops (a shop's telephone, an area id nothing reads) is left out.
"""
import argparse, fnmatch, hashlib, json, re, sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from contact_rule import EMAIL, LINK_LINE_TEXT, LINK_PHONE, SERVICE_HOST, link_contact, link_site, link_text  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CONFIG = Path(__file__).resolve().with_name('publication-filter.json')

LINK = re.compile(r'^https?://\S+$')
LINK_IN_TEXT = re.compile(r'https?://[^\s"\'<>)\]}|]+')
# The words for a CityMETER service address, by what the service answers.
SERVICE = re.compile(r'https?://(?:[a-z0-9.-]+\.)?' + re.escape(SERVICE_HOST) + r'/api[^\s"\'<>)\]}|]*', re.I)
SERVICE_WORDS = [(r'/shopping-center\b', 'CityMETER shopping centre record'), (r'/building\b', 'CityMETER production building layer'),
                 (r'/base/mvt\b', 'CityMETER production neighbourhood layer'), (r'/base\b|/info/geom\b', 'CityMETER production boundary record'),
                 (r'/grocery\b', 'CityMETER grocery record'), (r'/restaurant\b', 'CityMETER restaurant record'), (r'', 'CityMETER production record')]
# A record that names its source by one link writes the pair as `sourceSite` + `sourceWithheld`, whatever the link's field is called.
PAIR = {'sourceURL': 'source', 'sourcePage': 'source', 'sourceUrl': 'source', 'pageURL': 'source'}
# A number is cut from a text (never from an id, a hash or a time stamp) with its label: every form of the contact rule,
# ten digits that begin like a mobile number, and a shorter run only behind a word that says it is a telephone.
LABEL = r'(?:(?:โทร(?:ศัพท์)?|เบอร์(?:โทร)?|สายด่วน|(?i:tel(?:ephone)?|phone|mobile|call|hotline))\s*[.:]*\s*)'
MOBILE = r'(?<![0-9A-Za-z./_-])0[689]\d{8}(?![0-9A-Za-z_-])'
LABELLED = LABEL + r'\(?(?:\+?66|0)[\d\s().-]{6,14}\d(?!\d)'
NUMBER = re.compile(f'{LABEL}?(?:{LINK_PHONE.pattern})|{LABELLED}|{MOBILE}')
LINE_NAME = re.compile(r'(?:(?<![A-Za-z])(?i:line)(?:\s*(?i:id|oa|official))?|ไลน์)\s*[:：]?\s*@[A-Za-z0-9._-]{3,}')
TIME = re.compile(r'^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d\S*)?$')
TOKEN = re.compile(r'^(?=.*[A-Za-z_])[A-Za-z0-9_.:/#+-]+$')          # an id, a hash, a path: one word of ASCII with a letter in it


class Number(str):
    """A number exactly as the file writes it."""


def service_words(url):
    return next(words for pattern, words in SERVICE_WORDS if re.search(pattern, url.split('?')[0]))


def secure(url):
    return re.sub(r'^http://', 'https://', url)


def withheld(url):
    """(site, reason) of a link the rule withholds, else None."""
    why = link_contact(secure(url))
    return (link_site(secure(url)), why) if why else None


def cut(value):
    """A text without the contact details written into it; the same text when it carries none."""
    if TIME.match(value) or TOKEN.match(value):
        return value
    out = LINK_IN_TEXT.sub(lambda m: (withheld(m[0]) or (m[0],))[0] if not SERVICE.match(m[0]) else service_words(m[0]), value)
    plain = link_text(out)
    if not (NUMBER.search(plain) or EMAIL.search(plain) or LINE_NAME.search(plain) or LINK_LINE_TEXT.search(plain)):
        return out if out != value else value
    if plain != out and not (NUMBER.search(out) or EMAIL.search(out) or LINE_NAME.search(out) or LINK_LINE_TEXT.search(out)):
        out = plain                                                     # it reads as a number only as the address bar shows it
    for rule in (LINE_NAME, EMAIL, NUMBER):
        out = rule.sub(' ', out)
    out = re.sub(r'(?:line\.me|lin\.ee)/\S*', ' ', out, flags=re.I)
    out = re.sub(r'\(\s*\)|\[\s*\]', ' ', out)
    out = re.sub(r'\s*([|,;·])(?:\s*[|,;·])+', r' \1', out)              # two separators with nothing left between them
    out = re.sub(r'[ \t]{2,}', ' ', out)
    return re.sub(r'^[\s\-·,/|:;]+|[\s\-·,/|:;]+$', '', out)


def matches(path, patterns):
    return any(fnmatch.fnmatchcase(path, p) for p in patterns)


def clean(obj, name, counts=None, config=None):
    """The object of the published file `name` as it may be published. `counts` collects what was done, by kind."""
    counts = Counter() if counts is None else counts
    config = json.loads(CONFIG.read_text(encoding='utf-8')) if config is None else config
    drops = [d for d in config.get('drop', []) if fnmatch.fnmatchcase(name, d['file'])]
    keep = [k['path'] for k in config.get('keep', []) if fnmatch.fnmatchcase(name, k['file'])]

    def walk(node, path):
        if isinstance(node, dict):
            out = {}
            for key, value in node.items():
                here = f'{path}.{key}' if path else key
                drop = next((d for d in drops if fnmatch.fnmatchcase(here, d['path']) and (not d.get('when') or node.get(d['when']))), None)
                if drop:
                    counts['dropped:' + drop['path'].rsplit('.', 1)[-1]] += 1
                    continue
                if isinstance(value, str) and not isinstance(value, Number) and not matches(here, keep):
                    if LINK.match(value) and SERVICE.match(value):
                        counts['service'] += 1
                        out[key] = service_words(value)
                    elif LINK.match(value) and withheld(value):
                        site, why = withheld(value)
                        counts['link:' + why] += 1
                        pair = PAIR.get(key, key)
                        if key not in PAIR:
                            out[key] = ''
                        out[pair + 'Site'], out[pair + 'Withheld'] = site, why
                    elif LINK.match(value):
                        out[key] = value
                    else:
                        out[key] = text(value)
                else:
                    out[key] = walk(value, here)
            return out
        if isinstance(node, list):
            return [entry(v, path + '[]') if isinstance(v, str) and not isinstance(v, Number) and not matches(path + '[]', keep) else walk(v, path + '[]') for v in node]
        return node

    def entry(value, path):
        if LINK.match(value) and SERVICE.match(value):
            counts['service'] += 1
            return service_words(value)
        if LINK.match(value):
            hold = withheld(value)
            if not hold:
                return value
            counts['link:' + hold[1]] += 1
            return {'site': hold[0], 'withheld': hold[1]}
        return text(value)

    def text(value):
        out = cut(value)
        if out != value:
            counts['service' if SERVICE.search(value) else 'text'] += 1
        return out

    out = walk(obj, '')
    stamp = config.get('countsIn') or {}
    if stamp.get('file') == name:
        out[stamp['key']]['sourceLinksWithheld'] = held(out)
    return out


def held(node, into=None):
    """The links a file withholds, by reason, read from its own marks."""
    into = Counter() if into is None else into
    if isinstance(node, dict):
        for key, value in node.items():
            if isinstance(value, str) and (key.endswith('Withheld') or key == 'withheld') and value in ('telephone', 'email', 'line_id', 'account_handle'):
                into[value] += 1
            else:
                held(value, into)
    elif isinstance(node, list):
        for value in node:
            held(value, into)
    return dict(sorted(into.items()))


# ---- the files as they stand ------------------------------------------------------------------------------------------

def dumps(node, indent, comma, colon, ascii_only, level=0):
    if isinstance(node, Number):
        return str(node)
    if isinstance(node, dict) and node or isinstance(node, list) and node:
        inner = [(json.dumps(k, ensure_ascii=ascii_only) + colon if isinstance(node, dict) else '') + dumps(v, indent, comma, colon, ascii_only, level + 1)
                 for k, v in (node.items() if isinstance(node, dict) else ((None, v) for v in node))]
        a, b = '{}' if isinstance(node, dict) else '[]'
        if indent is None:
            return a + comma.join(inner) + b
        pad = '\n' + ' ' * indent * (level + 1)
        return a + pad + (',' + pad).join(inner) + '\n' + ' ' * indent * level + b
    return json.dumps(node, ensure_ascii=ascii_only)


def read(path):
    """The object of a JSON file and the way the file is written (so that nothing but the cleaned values changes)."""
    raw = Path(path).read_text(encoding='utf-8')
    obj = json.loads(raw, parse_float=Number, parse_int=Number)
    end = raw[len(raw.rstrip('\n')):]
    for style in ((None, ',', ':'), (1, ',', ': '), (2, ',', ': '), (None, ', ', ': '), (4, ',', ': ')):
        for ascii_only in (False, True):
            if dumps(obj, *style, ascii_only) + end == raw:
                return obj, (*style, ascii_only), end
    sys.exit(f'{path}: written in a way this step does not know')


def files(config):
    found = sorted({p for pattern in config['files'] for p in ROOT.glob(pattern) if p.is_file()})
    return [(p, p.relative_to(ROOT).as_posix()) for p in found]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--check', action='store_true', help='change nothing; exit 1 when a file is not clean')
    a = ap.parse_args()
    config = json.loads(CONFIG.read_text(encoding='utf-8'))
    total, touched = Counter(), []
    before = {}
    for path, name in files(config):
        obj, style, end = read(path)
        counts = Counter()
        out = clean(obj, name, counts, config)
        new = dumps(out, *style) + end
        if new == path.read_text(encoding='utf-8'):
            continue
        touched.append(name)
        total.update(counts)
        before[name] = hashlib.sha256(path.read_bytes()).hexdigest()
        if not a.check:
            path.write_text(new, encoding='utf-8')
        print(f'{name}: ' + (', '.join(f'{k} {v}' for k, v in sorted(counts.items())) or 'counts in the meta'))
    # A file that records the SHA-256 of a cleaned file keeps the hash it was computed from and names the published bytes.
    for s in config.get('stamps', []):
        path = ROOT / s['file']
        obj, style, end = read(path)
        at = obj
        for key in s['at'].split('.'):
            at = at[key]
        now = hashlib.sha256((ROOT / s['of']).read_bytes()).hexdigest()
        if at['sha256'] == now:
            continue
        touched.append(s['file'])
        at.setdefault('builtFromSha256', at['sha256'])
        at['sha256'] = now
        if not a.check:
            path.write_text(dumps(obj, *style) + end, encoding='utf-8')
        print(f"{s['file']}: names the bytes of {s['of']} as published")
    print(json.dumps({'files': len(touched), **{k: v for k, v in sorted(total.items())}}, ensure_ascii=False))
    if a.check and touched:
        sys.exit(1)


if __name__ == '__main__':
    main()
