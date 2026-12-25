import test, {beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {configureBrandLogos, getBrandLogo, brandLogoMarkup, logoCoverage, normalizeBrandLabel} from '../js/brand-logos.js';
import {filterRows} from '../js/model.js';
import {unpackPoints} from '../js/point-codec.js';

const catalog = JSON.parse(fs.readFileSync(new URL('../data/brand-logos.json', import.meta.url)));
const rows = filterRows(unpackPoints(JSON.parse(fs.readFileSync(new URL('../data/optical.json', import.meta.url)))).rows);
const fixture = (id, name, extra = {}) => ({id, name, spriteId: `logo-${id}`, sourceURL: 'https://example.com/brand',
  sourceSHA256: 'a'.repeat(64), mime: 'image/svg+xml', width: 320, height: 160, ...extra});
beforeEach(() => configureBrandLogos(catalog, rows));

test('57 approved logos cover 2,655 of 4,258 listed outlets; independent shops show their names', () => {
  const before = JSON.stringify(rows);
  const coverage = configureBrandLogos(catalog, rows);
  assert.equal(coverage.totalRows, 4258);
  assert.equal(coverage.matchedRows, 2655);
  assert.equal(coverage.totalBrands, 1580);
  assert.equal(coverage.catalogBrands, 57);
  assert.equal(coverage.matchedIdentities, 57);
  assert.deepEqual(coverage.invalidCatalog, [], 'every catalog record passes the registry rules');
  assert.deepEqual(coverage.ambiguousBrands, []);
  assert.equal(coverage.complete, false, 'most brands are independent shops with no logo in the research master');
  // Chains, boutiques and sunglass brands carry logos; the association register and the manufacturer lists carry none.
  const bySegment = segment => { const r = rows.filter(x => x.segment === segment); return [r.filter(x => getBrandLogo(x.brand)).length, r.length]; };
  assert.deepEqual(bySegment('optical_network'), [2526, 2529]);
  assert.deepEqual(bySegment('specialist_boutique'), [36, 40], 'OLENS (contact lenses) carries no logo in the master');
  assert.deepEqual(bySegment('sunglasses_fashion'), [53, 53]);
  assert.deepEqual(bySegment('independent_discovered'), [0, 310]);
  for (const brand of catalog.brands) assert.equal(getBrandLogo(brand.name)?.id, brand.id);
  assert.equal(JSON.stringify(rows), before);
});

test('the sprite is the one the registry names, and every symbol embeds the original logo bytes unchanged', () => {
  const sprite = fs.readFileSync(new URL('../assets/brand-logos.svg', import.meta.url));
  const sha = createHash('sha256').update(sprite).digest('hex');
  assert.equal(sha, catalog.meta.spriteSHA256);
  assert.equal(sha.slice(0, 12), catalog.meta.spriteRevision);
  const text = sprite.toString('utf8');
  for (const brand of catalog.brands) {
    const at = text.indexOf(`<symbol id="${brand.spriteId}"`);
    assert.ok(at >= 0, brand.spriteId);
    const symbol = text.slice(at, text.indexOf('</symbol>', at));
    const uri = symbol.match(/href="data:([^;]+);base64,([^"]+)"/);
    assert.equal(uri[1], brand.mime);
    assert.equal(createHash('sha256').update(Buffer.from(uri[2], 'base64')).digest('hex'), brand.sourceSHA256, brand.name);
    assert.ok(['#E5E9E6', '#FFFFFF', '#182327'].includes(brand.background));
    assert.ok(symbol.includes(`fill="${brand.background}"`));
  }
  const manifest = JSON.parse(fs.readFileSync(new URL('../assets/brand-logos-manifest.json', import.meta.url)));
  assert.equal(manifest.outputs[0].sha256, catalog.meta.spriteSHA256);
  assert.equal(manifest.inputs.length, catalog.brands.length);
});

test('logo lookup is exact after normalisation: no fuzzy or partial matches', () => {
  assert.equal(getBrandLogo('  owndays  '), getBrandLogo('OWNDAYS'));
  assert.ok(getBrandLogo('OWNDAYS'));
  assert.equal(getBrandLogo('OWNDAYS Fashion Island'), null);
  assert.equal(getBrandLogo('OWN'), null);
  assert.notEqual(normalizeBrandLabel('Foo.Bar'), normalizeBrandLabel('FooBar'));
});

test('ambiguous normalized labels or alias collisions stay unresolved and are reported', () => {
  const result = configureBrandLogos({brands: [fixture('one', 'Name'), fixture('two', 'NAME')]}, [{brand: 'name'}]);
  assert.equal(getBrandLogo('name'), null);
  assert.deepEqual(result.ambiguousBrands, ['name']);
  assert.equal(result.complete, false);
  configureBrandLogos({brands: [fixture('punctuated', 'Foo.Bar'), fixture('plain', 'FooBar')]});
  assert.equal(getBrandLogo('foo.bar')?.id, 'punctuated');
  assert.equal(getBrandLogo('foobar')?.id, 'plain');
  const aliasCollision = configureBrandLogos({brands: [fixture('apc', 'A.P.C.'), fixture('other', 'APC')]}, ['APC']);
  assert.equal(getBrandLogo('APC'), null);
  assert.equal(aliasCollision.complete, false);
});

test('markup escapes labels/classes and uses only the fixed local sprite and catalog symbol IDs', () => {
  const symbolIDs = new Set(catalog.brands.map(brand => brand.spriteId));
  for (const row of rows.filter(r => getBrandLogo(r.brand))) {
    const markup = brandLogoMarkup(row.brand);
    const hrefs = [...markup.matchAll(/\bhref="([^"]+)"/g)].map(match => match[1]);
    assert.equal(hrefs.length, 1);
    assert.ok(hrefs[0].startsWith(`assets/brand-logos.svg?v=${catalog.meta.spriteRevision.slice(0, 12).toLowerCase()}#`));
    assert.ok(symbolIDs.has(hrefs[0].split('#')[1]));
    assert.ok(!markup.includes('https:') && !markup.includes('drive.google.com'));
    const bounds=markup.match(/viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/).slice(1).map(Number);
    assert.ok(bounds[0]>=0 && bounds[1]>=0 && bounds[0]+bounds[2]<=320.001 && bounds[1]+bounds[3]<=160.001);
    assert.match(markup, /<use width="320" height="160"/);
    assert.match(markup, /aria-hidden="true"/);
  }
  configureBrandLogos({brands: [fixture('escaped', 'A & <B> "C"', {altEn: 'A & <B> "C"'})]});
  const markup = brandLogoMarkup('A & <B> "C"', {decorative: false, className: 'tile" onload="alert(1)'});
  assert.match(markup, /role="img"/);
  assert.match(markup, /<title>A &amp; &lt;B&gt; &quot;C&quot;<\/title>/);
  assert.ok(markup.includes('tile&quot; onload=&quot;alert(1)'));
  assert.ok(!markup.includes(' onload="'));
});

test('unconfigured or missing identities have an empty fallback and explicit coverage gaps', () => {
  configureBrandLogos(null);
  assert.equal(brandLogoMarkup('Gucci'), '');
  assert.equal(getBrandLogo('Gucci'), null);
  assert.equal(logoCoverage(['Gucci']).configured, false);
  assert.deepEqual(logoCoverage(['Gucci']).missingBrands, ['Gucci']);
  configureBrandLogos(catalog);
  assert.equal(brandLogoMarkup('Unapproved Brand'), '');
  assert.equal(logoCoverage(['Unapproved Brand']).complete, false);
});

test('sprite cache revisions accept only 12 or 64 hexadecimal characters and expose a validated short revision', () => {
  const logo = fixture('cache', 'Cache');
  for (const revision of ['ABCDEF012345', 'ABCDEF012345' + 'a'.repeat(52)]) {
    const coverage = configureBrandLogos({meta: {spriteRevision: revision}, brands: [logo]}, ['Cache']);
    assert.equal(coverage.spriteRevision, 'abcdef012345');
    assert.equal(coverage.complete, true);
    assert.match(brandLogoMarkup('Cache'), /href="assets\/brand-logos\.svg\?v=abcdef012345#logo-cache"/);
  }
  for (const revision of ['abcdef', 'a'.repeat(13), 'a'.repeat(63), 'a'.repeat(65),
    'abcdef012345#evil', 'abcdef012345&remote=https://evil.example', '" onload="x', 123456789012]) {
    const coverage = configureBrandLogos({meta: {spriteRevision: revision}, brands: [logo]}, ['Cache']);
    assert.equal(coverage.spriteRevision, null);
    assert.equal(coverage.complete, false);
    assert.deepEqual(coverage.invalidCatalog, [{reason: 'invalid_sprite_revision'}]);
    assert.match(brandLogoMarkup('Cache'), /href="assets\/brand-logos\.svg#logo-cache"/);
    assert.ok(!brandLogoMarkup('Cache').includes('?v='));
    assert.ok(!brandLogoMarkup('Cache').includes('evil.example'));
  }
  configureBrandLogos({brands: [logo]});
  assert.equal(logoCoverage(['Cache']).spriteRevision, null);
});

test('a source page whose own address carries a contact detail is named by its site: the logo stays, no link is kept', () => {
  const held = fixture('held', 'Held', {sourceURL: undefined, sourceSite: 'example.org', sourceWithheld: 'line_id'});
  assert.equal(configureBrandLogos({brands: [held]}, ['Held']).matchedBrands, 1);
  assert.deepEqual([getBrandLogo('Held').sourceSite, getBrandLogo('Held').sourceURL], ['example.org', null]);
  assert.equal(configureBrandLogos({brands: [{...held, sourceWithheld: undefined}]}, ['Held']).matchedBrands, 0, 'a record without a source page and without a reason is refused');
  const withheld = catalog.brands.filter(b => b.sourceWithheld);
  assert.equal(withheld.length, 6);
  configureBrandLogos(catalog, rows);
  for (const b of withheld) assert.ok(!b.sourceURL && b.sourceSite && getBrandLogo(b.name)?.id === b.id, b.id);
});

test('private, executable, external-sprite, and malformed catalog references cannot enter the registry', () => {
  const bad = [
    fixture('drive', 'Private Drive', {sourceURL: 'https://drive.google.com/file/d/private/view'}),
    fixture('exec', 'Executable', {sourceURL: 'javascript:alert(1)'}),
    fixture('external', 'External Sprite', {spriteId: 'https://evil.example/logo.svg#mark'}),
    fixture('local', 'Local', {sourceURL: 'https://127.0.0.1/private'}),
    fixture('hash', 'No Hash', {sourceSHA256: ''}),
  ];
  const coverage = configureBrandLogos({brands: bad}, bad.map(brand => brand.name));
  assert.equal(coverage.catalogBrands, 0);
  assert.equal(coverage.invalidCatalog.length, bad.length);
  assert.equal(coverage.complete, false);
  for (const brand of bad) assert.equal(brandLogoMarkup(brand.name), '');
  assert.equal(getBrandLogo('https://evil.example/logo.svg'), null);
});
