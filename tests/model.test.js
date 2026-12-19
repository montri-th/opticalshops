import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterRows, summarize, pointFeatures, toCSV, hasPoint, safeURL, COHORTS, DEFAULT_COHORT, SEGMENTS, CHANNELS, PROVINCES, provinceByName} from '../js/model.js';
import {unpackPoints} from '../js/point-codec.js';

const rows = [
  {id: 'a', brand: 'A', name: 'A Fashion Island', venue: 'One', mallId: 'm1', segment: 'optical_network', cohort: 'listed', province: 'Bangkok', district: 'คันนายาว', latitude: 13.74, longitude: 100.53},
  {id: 'b', brand: 'A', venue: 'One', mallId: 'm1', segment: 'optical_network', cohort: 'listed', province: 'Bangkok', latitude: 13.74, longitude: 100.53},
  {id: 'c', brand: 'B', venue: '', segment: 'independent_discovered', cohort: 'listed', province: 'Chiang Mai', latitude: 18.79, longitude: 98.98},
  {id: 'd', brand: 'C', venue: 'Old', segment: 'additional_source_listed', cohort: 'review', review: 'no_province', province: '', latitude: null, longitude: null},
];

test('the default reading is the rows the sources list; review rows stay in "all" and in their own cohort', () => {
  assert.equal(DEFAULT_COHORT, 'listed');
  assert.deepEqual(Object.keys(COHORTS), ['listed', 'all', 'review']);
  assert.deepEqual(filterRows(rows).map(r => r.id), ['a', 'b', 'c']);
  assert.equal(filterRows(rows, {cohort: 'all'}).length, 4);
  assert.deepEqual(filterRows(rows, {cohort: 'review'}).map(r => r.id), ['d']);
});

test('the built data keeps every research-master row: 4,356 = 4,258 listed + 98 in review', () => {
  const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url))));
  assert.equal(data.rows.length, 4356);
  assert.equal(filterRows(data.rows).length, 4258);
  assert.equal(filterRows(data.rows, {cohort: 'review'}).length, 98);
  assert.equal(new Set(data.rows.map(r => r.id)).size, data.rows.length, 'one row per outlet id');
  for (const r of data.rows) {
    assert.ok(SEGMENTS[r.segment], `${r.id} segment ${r.segment}`);
    assert.ok(CHANNELS[r.channel], `${r.id} channel ${r.channel}`);
    assert.ok(!r.province || provinceByName(r.province), `${r.id} province ${r.province}`);
    if (hasPoint(r)) assert.ok(r.longitude > 97 && r.longitude < 106 && r.latitude > 5 && r.latitude < 21, `${r.id} lies in Thailand`);
    for (const field of ['phone', 'telephone', 'address', 'email']) assert.equal(r[field], undefined, `${r.id} carries no ${field}`);
  }
  assert.equal(PROVINCES.length, 77);
});

test('brand counts differ from outlet counts and an outlet without a point stays in the denominator', () => {
  const s = summarize(rows, [{id: 'm1', name: 'One'}]);
  assert.equal(s.pos, 4);
  assert.equal(s.brands, 3);
  assert.equal(s.mapped, 3);
  assert.equal(s.centers[0].brands, 1);
  assert.equal(s.centers[0].pos, 2);
  assert.equal(hasPoint(rows[3]), false);
});

test('each placed outlet owns one feature even when brand, venue and coordinates coincide', () => {
  const source = rows.map(row => Object.freeze({...row}));
  const original = JSON.stringify(source);
  const f = pointFeatures(Object.freeze(source));
  assert.deepEqual(f.features.map(feature => feature.id), ['a', 'b', 'c']);
  assert.deepEqual(f.features[0].geometry.coordinates, f.features[1].geometry.coordinates);
  assert.equal(JSON.stringify(source), original, 'feature generation never moves or mutates a coordinate');
});

test('search reads brand, outlet, venue, province (English and Thai) and district; filters intersect', () => {
  assert.deepEqual(filterRows(rows, {search: 'fashion'}).map(r => r.id), ['a']);
  assert.deepEqual(filterRows(rows, {search: 'เชียงใหม่'}).map(r => r.id), ['c']);
  assert.deepEqual(filterRows(rows, {search: 'คันนายาว'}).map(r => r.id), ['a']);
  assert.deepEqual(filterRows(rows, {cohort: 'all', neighborhoodIds: new Set(['b', 'c', 'd']), search: 'A', mallId: 'm1'}).map(r => r.id), ['b']);
  assert.deepEqual(filterRows(rows, {segment: 'independent_discovered'}).map(r => r.id), ['c']);
  assert.deepEqual(filterRows(rows, {cohort: 'all', neighborhoodIds: new Set()}), []);
  assert.deepEqual(filterRows(rows, {mallIds: new Set(['m1'])}).map(r => r.id), ['a', 'b']);
});

test('public links and CSV stay safe', () => {
  assert.equal(safeURL('javascript:alert(1)'), '');
  assert.equal(safeURL('https://example.com'), 'https://example.com/');
  assert.ok(toCSV([{brand: '=1+1', name: 'A,"B"'}]).includes('"\'=1+1"'));
  assert.ok(toCSV([{name: 'A,"B"'}]).includes('"A,""B"""'));
});

test('one count per physical site; a dedup status alone never removes a row (master 2026-12-19)', () => {
  const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url))));
  const byId = new Map(data.rows.map(r => [r.id, r]));
  // Rows the request of 2026-12-19 names: two pairs once counted twice (sheet rows 2523/3079, 2531/3076).
  for (const [primary, second] of [['OPL-aa1367d3c5b2901b', 'OPL-28c9ed369642bd13'], ['OPL-3466f8a050983ee8', 'OPL-4568f52c3b6f5be6']]) {
    assert.equal(byId.get(primary).cohort, 'listed', primary);
    assert.deepEqual([byId.get(second).cohort, byId.get(second).review, byId.get(second).siteOf], ['review', 'same_site', primary], second);
    assert.equal(byId.get(second).site, byId.get(primary).site);
  }
  // Rows 2632 and 2741: an identity review with no site id still counts once.
  for (const id of ['OPL-60c8179fe74a3e88', 'OPL-5f242b32db5eefea']) assert.deepEqual([byId.get(id).cohort, byId.get(id).identity], ['listed', 'source_identity_merge_review'], id);
  const sites = new Map();
  for (const r of data.rows) if (r.site) sites.set(r.site, [...(sites.get(r.site) || []), r]);
  assert.equal(sites.size, data.meta.sites);
  for (const [site, rs] of sites) assert.equal(rs.filter(r => r.cohort === 'listed').length, 1, `${site}: one counted row`);
  // Yala (row 3619): two shops 29 m apart under two brands stay two outlets; the owner cleared the new shop's point for display
  // (2026-12-19 14:48, VERBATIM: “แสดงเลย”) although GEOCODE_LOG marks it “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ”.
  const yala = byId.get('OPL-1dd6552f198862d9'), topCharoen = byId.get('OPL-5b5440264b909922');
  assert.equal(yala.cohort, 'listed');
  assert.equal(topCharoen.cohort, 'listed');
  assert.notEqual(yala.brandId, topCharoen.brandId);
  assert.equal(yala.pointWithheld, '');
  assert.ok(Number.isFinite(yala.latitude) && Number.isFinite(yala.longitude));
  // Roi Et (row 3548): an approximate frontage counts and is never published as a point.
  const approx = byId.get('OPL-5de8a9f1cb2858c0');
  assert.deepEqual([approx.cohort, approx.placed, approx.pointWithheld, approx.latitude], ['listed', 'approx', 'approximate', null]);
  // Row 787: a historical observation with no current listing is not counted.
  assert.ok(data.rows.filter(r => r.review === 'historical').every(r => r.status === 'historical_current_status_unresolved'));
});

