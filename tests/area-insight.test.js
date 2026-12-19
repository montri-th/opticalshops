import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterRows, pointFeatures} from '../js/model.js';
import {assignNeighborhood} from '../js/neighborhoods.js';
import {filterAreaRows, summarizeAreaInsight} from '../js/area-insight.js';
import {unpackPoints} from '../js/point-codec.js';

const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url))));
const geo = JSON.parse(readFileSync(new URL('../data/neighborhoods.geojson', import.meta.url)));
const current = filterRows(data.rows);
// สยาม, ราชประสงค์–ชิดลม, วงแหวนรามอินทรา (central neighbourhood registry codes).
const topIds = ['CMN-TH-0001', 'CMN-TH-X19C4E42927', 'CMN-TH-636BC89A7A'];

test('default top neighbourhoods hold 51 of 1,580 brands in 82 of 4,258 listed outlets', () => {
  const insight = summarizeAreaInsight(current, geo);
  assert.deepEqual(insight.areaIds, topIds);
  assert.deepEqual(insight.areas.map(area => [area.name, area.brands, area.pos]), [
    ['สยาม', 28, 32], ['ราชประสงค์–ชิดลม', 21, 29], ['วงแหวนรามอินทรา', 21, 21],
  ]);
  assert.equal(insight.brands, 51);
  assert.equal(insight.totalBrands, 1580);
  assert.equal(insight.share, 51 / 1580 * 100);
  assert.equal(insight.pos, 82);
  assert.equal(insight.totalPos, 4258);
  assert.equal(insight.assignedPos, 1228);
});

test('the precomputed neighbourhood of every placed outlet equals point-in-polygon on the published outlines', () => {
  let placed = 0;
  for (const row of data.rows) {
    if (!Number.isFinite(row.latitude)) {
      // A withheld point (approximate frontage, rights not confirmed) is not published but keeps its stored neighbourhood.
      if (row.pointWithheld) assert.ok(row.areaId === '' || geo.features.some(f => f.properties.id === row.areaId), `${row.id} withheld point in a published neighbourhood`);
      else assert.equal(row.areaId, '', `${row.id} has no point and no neighbourhood`);
      continue;
    }
    placed++;
    const byPoint = assignNeighborhood({longitude: row.longitude, latitude: row.latitude}, geo);
    assert.equal(row.areaId, byPoint ? byPoint.properties.id : '', row.id);
    assert.equal(assignNeighborhood(row, geo), byPoint, `${row.id}: the fast path returns the same feature`);
  }
  assert.equal(placed, 4254);
});

test('area selection preserves row identity, order and geographic evidence', () => {
  const before = JSON.stringify({rows: current, geo});
  const selected = filterAreaRows(Object.freeze([...current]), geo, new Set(topIds));
  const expected = current.filter(row => topIds.includes(assignNeighborhood(row, geo)?.properties.id));
  assert.deepEqual(selected, expected);
  assert.equal(selected.length, 82);
  assert.equal(new Set(selected.map(row => row.brand)).size, 51);
  assert.deepEqual(pointFeatures(selected).features.map(feature => feature.id), selected.map(row => row.id));
  assert.equal(JSON.stringify({rows: current, geo}), before);
});

const square = (id, x, priority = 100) => ({type: 'Feature', id, properties: {id, name: id, priority},
  geometry: {type: 'Polygon', coordinates: [[[x, 13], [x + .01, 13], [x + .01, 13.01], [x, 13.01], [x, 13]]]}});
const point = (id, brand, x) => ({id, brand, longitude: x, latitude: 13.005});
const fixture = {type: 'FeatureCollection', features: [square('a', 100), square('b', 100.02), square('c', 100.04), square('d', 100.06)]};

test('ranking uses distinct brands before outlets and a brand in several areas counts once in the union', () => {
  const rows = [
    ...Array.from({length: 8}, (_, i) => point('a' + i, 'Common', 100.005)),
    point('b1', 'Common', 100.025), point('b2', 'B', 100.025), point('b3', 'B2', 100.025),
    point('c1', 'Common', 100.045), point('c2', 'C', 100.045),
    point('d1', 'Common', 100.065), point('d2', 'D', 100.065), point('d3', 'D', 100.065),
    point('outside', 'Outside', 100.1),
  ];
  const insight = summarizeAreaInsight(rows, fixture);
  assert.deepEqual(insight.areaIds, ['b', 'd', 'c']);
  assert.deepEqual(insight.areas.map(area => [area.brands, area.pos]), [[3, 3], [2, 3], [2, 2]]);
  assert.equal(insight.brands, 5);
  assert.equal(insight.pos, 8);
  assert.equal(insight.totalBrands, 6);
  assert.equal(insight.totalPos, 17);
  assert.equal(insight.share, 5 / 6 * 100);
});

test('outlets without a point stay in the denominators and never acquire a neighbourhood', () => {
  const rows = [point('inside', 'Inside', 100.005), point('outside', 'Outside', 100.1),
    {id: 'null', brand: 'Missing', latitude: null, longitude: null},
    {id: 'empty', brand: 'Missing', latitude: '', longitude: ''},
    {id: 'invalid', brand: 'Invalid', latitude: NaN, longitude: 100.005}];
  const insight = summarizeAreaInsight(rows, fixture);
  assert.equal(insight.pos, 1);
  assert.equal(insight.totalPos, 5);
  assert.equal(insight.totalBrands, 4);
  assert.equal(insight.share, 25);
  assert.deepEqual(filterAreaRows(rows, fixture, new Set(['a'])), [rows[0]]);
});

test('each filtered selection uses its own denominator; empty inputs give finite honest counts', () => {
  const selected = filterRows(data.rows, {segment: 'optical_network', province: 'Bangkok'});
  const first = summarizeAreaInsight(selected, geo);
  const members = filterAreaRows(selected, geo, new Set(first.areaIds));
  assert.equal(first.totalPos, selected.length);
  assert.equal(first.totalBrands, new Set(selected.map(row => row.brand)).size);
  assert.equal(first.pos, members.length);
  assert.ok(first.share >= 0 && first.share <= 100);
  const empty = {areas: [], areaIds: [], brands: 0, totalBrands: 0, share: 0, pos: 0, totalPos: 0, assignedPos: 0};
  assert.deepEqual(summarizeAreaInsight(), empty);
  assert.deepEqual(summarizeAreaInsight(null, null), empty);
  assert.deepEqual(filterAreaRows(current, geo, new Set(['unknown'])), []);
  assert.deepEqual(filterAreaRows(current, geo, null), []);
});
