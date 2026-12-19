// กลุ่มร้านแว่น (0.2.0): the data contract of data/groups.geojson and data/market-gaps.json, and the lens logic.
// Invariants only: the counts change with every export of the research master, so no snapshot number lives here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {filterRows} from '../js/model.js';
import {GROUP_KINDS, validGroups, prepareGroups, useLens, summarizeGroupInsight, gapsInScope, PLACES, assignPlaces, groupsForPlace} from '../js/groups.js';
import {assignNeighborhood} from '../js/neighborhoods.js';
import {unpackPoints} from '../js/point-codec.js';

const bytes = path => readFileSync(new URL(path, import.meta.url));
const data = unpackPoints(JSON.parse(bytes('../data/optical.json')));
const groups = JSON.parse(bytes('../data/groups.geojson'));
const gaps = JSON.parse(bytes('../data/market-gaps.json'));
const sha = path => createHash('sha256').update(bytes(path)).digest('hex');
const rowsById = new Map(data.rows.map(r => [r.id, r]));
const meters = (a, b) => {
  const rad = Math.PI / 180, dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
};

test('the groups were built from the optical file the page loads, under a named rule', () => {
  assert.equal(groups.metadata.inputs.optical.sha256, sha('../data/optical.json'), 'rebuild data/groups.geojson after data/optical.json (scripts/build-groups.py)');
  assert.equal(gaps.meta.inputs.optical.sha256, sha('../data/optical.json'));
  assert.equal(groups.metadata.inputs.neighborhoods.sha256, sha('../data/neighborhoods.geojson'));
  assert.match(groups.metadata.rules.ruleVersion, /^opc-\d{4}-\d{2}-\d{2}$/);
  for (const k of ['shoppingcenter', 'hospital', 'transit', 'grocery', 'pharmacy', 'districts', 'districtNames']) {
    assert.match(groups.metadata.inputs[k].commit, /^[0-9a-f]{40}$/, `${k} commit`);
    assert.match(groups.metadata.inputs[k].sha256, /^[0-9a-f]{64}$/, `${k} sha256`);
  }
});

test('every group and every market without an optical shop names its official district by code (0.2.1, Yolk MCP)', () => {
  const provinces = new Map(JSON.parse(bytes('../data/provinces.geojson')).features.map(f => [f.properties.code, f.properties]));
  const thai = /[\u0e00-\u0e7f]/, latin = /[A-Za-z]/;
  for (const x of [...groups.features.map(f => f.properties), ...gaps.markets]) {
    assert.match(x.districtCode, /^[1-9]\d{3}$/, `${x.id}: a four-digit district code`);
    assert.ok(thai.test(x.district) && !latin.test(x.district), `${x.id}: a Thai district name, not ${x.district}`);
    assert.ok(x.districtEn && !thai.test(x.districtEn), `${x.id}: the district's English`);
    assert.ok(provinces.has(x.provinceCode), `${x.id}: province ${x.provinceCode}`);
  }
  for (const f of groups.features) {
    assert.equal(provinces.get(f.properties.provinceCode).nameEn, f.properties.province, `${f.properties.id}: the district lies in the province of most of its shops`);
  }
});

test('every group is valid, unique, of a known kind, and holds listed outlets that exist', () => {
  assert.ok(validGroups(groups));
  const ids = new Set();
  for (const f of groups.features) {
    const p = f.properties;
    assert.match(p.id, /^OPC-TH-[0-9A-F]{10}$/);
    assert.equal(f.id, p.id);
    assert.ok(!ids.has(p.id), `duplicate ${p.id}`); ids.add(p.id);
    assert.ok(GROUP_KINDS[p.kind], p.kind);
    assert.ok(p.name.trim(), `${p.id} has a name`);
    const members = p.members.map(id => rowsById.get(id));
    assert.ok(members.every(Boolean), `${p.id} members exist`);
    const listed = members.filter(r => r.cohort === 'listed');
    assert.equal(p.shops, listed.length, `${p.id} shops = listed members`);
    assert.ok(p.shops >= 1, `${p.id} holds a listed outlet`);
    assert.equal(p.brands, new Set(listed.map(r => r.brand)).size);
    assert.equal(p.chainShops + p.singleShops, p.shops);
    if (p.kind === 'roadside') {
      assert.ok(p.shops >= 3 && p.operators >= 2, `${p.id}: a roadside group holds 3 shops of 2 operators`);
    }
    if (p.kind === 'venue') assert.ok(members.every(r => r.mallId === p.venueId), `${p.id}: joined by venue id`);
    assert.ok(p.railM == null || p.railM <= groups.metadata.rules.railMaxM);
    const ring = f.geometry.coordinates[0];
    assert.deepEqual(ring[0], ring.at(-1), `${p.id} ring closed`);
  }
});

test('one outlet is in one group at most, and an outlet likely inside a venue waits outside every group', () => {
  const seen = new Map();
  for (const f of groups.features) for (const id of f.properties.members) {
    assert.ok(!seen.has(id), `${id} in ${seen.get(id)} and ${f.id}`);
    seen.set(id, f.id);
  }
  for (const id of groups.metadata.likelyVenue) {
    assert.ok(rowsById.has(id), id);
    assert.ok(!seen.has(id), `${id} is likely in a venue and in a group`);
    assert.ok(!rowsById.get(id).mallId, `${id} has a venue id, so it is not waiting for one`);
  }
});

test('a market without an optical shop has none of the register within the reach of its market', () => {
  const reach = gaps.meta.rules.marketReachM;
  const placed = data.rows.filter(r => Number.isFinite(r.latitude) && Number.isFinite(r.longitude)).map(r => [r.longitude, r.latitude]);
  const ids = new Set();
  for (const g of gaps.markets) {
    assert.match(g.id, /^OPM-TH-[0-9A-F]{10}$/);
    assert.ok(!ids.has(g.id)); ids.add(g.id);
    assert.equal(g.chainStores, g.grocery + g.pharmacy);
    assert.ok(g.chainStores >= gaps.meta.rules.gapMinChainStores);
    const nearest = Math.min(...placed.map(p => meters(p, [g.longitude, g.latitude])));
    assert.ok(nearest > reach, `${g.id} ${g.name}: an outlet ${Math.round(nearest)} m away`);
    assert.ok(Math.abs(nearest - g.nearestOpticalM) <= 60 || g.markets > 1, `${g.id}: nearest ${Math.round(nearest)} vs ${g.nearestOpticalM}`);
  }
  assert.equal(gaps.meta.listed, gaps.markets.length);
});

test('the page counts the first finding as the build does, on the listed outlets', () => {
  const rows = structuredClone(data.rows);
  const {byId, likelyVenue} = prepareGroups(rows, groups);
  const insight = summarizeGroupInsight(filterRows(rows), groups, {byId, likelyVenue});
  assert.equal(insight.near, groups.metadata.nearMarket);
  assert.equal(insight.outside, groups.metadata.outsideVenues);
  assert.equal(insight.areas.length, 1);
  assert.equal(insight.areas[0].kind, 'market');
  const markets = insight.ranked.filter(a => a.kind === 'market');
  assert.ok(markets.every(a => a.pos <= insight.areas[0].pos), 'the focus is the market group with most outlets');
});

test('the lens swaps each row between its group and its registry neighbourhood and back', () => {
  const rows = structuredClone(data.rows.slice(0, 400));
  const before = rows.map(r => r.areaId);
  prepareGroups(rows, groups);
  useLens(rows, 'group');
  for (const r of rows) {
    assert.equal(r.areaId, r.groupId);
    if (r.groupId) assert.equal(assignNeighborhood(r, groups)?.properties.id, r.groupId);
  }
  useLens(rows, 'hood');
  assert.deepEqual(rows.map(r => r.areaId), before);
});

test('summarizeGroupInsight: venues and likely-venue outlets are not outside, a market group is near', () => {
  const g = {type: 'FeatureCollection', features: [
    {type: 'Feature', id: 'M', properties: {id: 'M', kind: 'market', name: 'ตลาด ก', members: ['a', 'b'], shops: 2}, geometry: {type: 'Polygon', coordinates: [[[100, 13], [100.01, 13], [100.01, 13.01], [100, 13]]]}},
    {type: 'Feature', id: 'V', properties: {id: 'V', kind: 'venue', name: 'ห้าง ข', members: ['c'], shops: 1}, geometry: {type: 'Polygon', coordinates: [[[101, 13], [101.01, 13], [101.01, 13.01], [101, 13]]]}},
  ], metadata: {likelyVenue: ['d']}};
  const rows = [
    {id: 'a', brand: 'A', placed: 'own', latitude: 13.001, longitude: 100.001},
    {id: 'b', brand: 'B', placed: 'own', latitude: 13.002, longitude: 100.002},
    {id: 'c', brand: 'C', placed: 'own', latitude: 13.001, longitude: 101.001},
    {id: 'd', brand: 'D', placed: 'own', latitude: 14, longitude: 101},
    {id: 'e', brand: 'E', placed: 'own', latitude: 15, longitude: 102},
    {id: 'f', brand: 'F', placed: '', latitude: null, longitude: null},
  ];
  const prepared = prepareGroups(rows, g);
  const s = summarizeGroupInsight(rows, g, prepared);
  assert.equal(s.outside, 3, 'a, b by the market and e on its own; c in a venue, d likely in one, f has no place');
  assert.equal(s.near, 2);
  assert.equal(Math.round(s.share), 67);
  assert.deepEqual(s.areaIds, ['M']);
  assert.equal(s.byKind.venue.pos, 1);
  assert.equal(s.likelyVenue, 1);
  assert.equal(validGroups({type: 'FeatureCollection', features: [{type: 'Feature', properties: {id: 'x', kind: 'other', name: 'x', members: [], shops: 0}, geometry: {type: 'Polygon', coordinates: []}}]}), false);
  assert.deepEqual(gapsInScope([{provinceCode: 'BKK'}, {provinceCode: 'KBI'}], {provinceCode: 'KBI'}), [{provinceCode: 'KBI'}]);
});

test('ร้านที่: every shop is in a mall or outside, the groups agree, and the filter splits the count (0.2.2)', () => {
  const rows = data.rows.map(r => ({...r}));
  const {byId, likelyVenue} = prepareGroups(rows, groups);
  assignPlaces(rows, byId, likelyVenue, data.centers);
  for (const r of rows) assert.ok(r.place in PLACES, `${r.id}: ${r.place}`);
  for (const f of groups.features) {
    const want = f.properties.kind === 'venue' ? 'mall' : 'outside';
    for (const id of f.properties.members) assert.equal(rows.find(r => r.id === id).place, want, `${id} in ${f.properties.id}`);
  }
  for (const id of likelyVenue) assert.equal(rows.find(r => r.id === id).place, 'mall');
  const listed = filterRows(rows);
  const mall = filterRows(rows, {where: 'mall'}), outside = filterRows(rows, {where: 'outside'});
  assert.equal(mall.length + outside.length, listed.length);
  const insight = summarizeGroupInsight(outside, groups, {byId, likelyVenue, place: 'outside'});
  assert.ok(insight.outside <= outside.length, 'the first finding counts outside shops with a place only');
  assert.deepEqual(new Set(groupsForPlace(groups, 'mall').features.map(f => f.properties.kind)), new Set(['venue']));
  assert.deepEqual(new Set(groupsForPlace(groups, 'outside').features.map(f => f.properties.kind)), new Set(['market', 'roadside']));
  assert.equal(groupsForPlace(groups, ''), groups);
  const inMall = summarizeGroupInsight(mall, groupsForPlace(groups, 'mall'), {byId, likelyVenue, place: 'mall'});
  assert.equal(inMall.mall, mall.length);
  assert.equal(inMall.areas[0]?.kind, 'venue', 'in malls the first finding is a venue');
});

test('a group counts a physical site once, and a withheld point places its row without drawing (master 2026-12-19)', () => {
  const groupOf = new Map(groups.features.flatMap(f => f.properties.members.map(id => [id, f.properties])));
  for (const f of groups.features) {
    const sites = f.properties.members.map(id => rowsById.get(id)).filter(r => r.cohort === 'listed' && r.site).map(r => r.site);
    assert.equal(new Set(sites).size, sites.length, `${f.id}: one listed row per physical site`);
  }
  // Rows 2531/3076 (one site): both in the Cha-am market group, counted once.
  const chaam = groupOf.get('OPL-3466f8a050983ee8');
  assert.equal(groupOf.get('OPL-4568f52c3b6f5be6')?.id, chaam.id);
  assert.equal(chaam.shops, chaam.members.filter(id => rowsById.get(id).cohort === 'listed').length);
  const w = groups.metadata.inputs.withheldPoints;
  assert.match(w.sha256, /^[0-9a-f]{64}$/, 'built with the private side file of withheld points');
  assert.deepEqual(w.missing, []);
  assert.equal(w.restored, data.rows.filter(r => r.pointWithheld).length);
  // Yala (row 3619) and Top Charoen 29 m apart: two members of one market group, two brands.
  const yala = groupOf.get('OPL-1dd6552f198862d9');
  assert.equal(groupOf.get('OPL-5b5440264b909922')?.id, yala.id);
  assert.ok(yala.brands >= 2);
});
