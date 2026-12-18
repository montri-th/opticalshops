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

test('the built data keeps every research-master row: 3,577 = 3,561 listed + 16 in review', () => {
  const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url))));
  assert.equal(data.rows.length, 3577);
  assert.equal(filterRows(data.rows).length, 3561);
  assert.equal(filterRows(data.rows, {cohort: 'review'}).length, 16);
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
