import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pointInFeature, assignNeighborhood, neighborhoodRows, summarizeNeighborhoods} from '../js/neighborhoods.js';

const square = (id, x, priority = 100) => ({type: 'Feature', id,
  properties: {id, name: id, priority, center: [x + 5, 5]},
  geometry: {type: 'Polygon', coordinates: [[[x, 0], [x + 10, 0], [x + 10, 10], [x, 10], [x, 0]]]}});
const core = square('core', 0);
const hole = [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]];
const donut = {...core, geometry: {...core.geometry, coordinates: [...core.geometry.coordinates, hole]}};

test('PIP distinguishes exterior, hole interior, and polygon boundaries', () => {
  assert.equal(pointInFeature([1, 1], donut), true);
  assert.equal(pointInFeature([3, 3], donut), false);
  assert.equal(pointInFeature([2, 3], donut), true);
  assert.equal(pointInFeature([10, 5], donut), true);
  assert.equal(pointInFeature([11, 5], donut), false);
  assert.equal(pointInFeature({latitude: null, longitude: null}, donut), false);
  assert.equal(pointInFeature({latitude: '', longitude: ''}, donut), false);
});

test('MultiPolygon and GeometryCollection preserve component and hole semantics', () => {
  const second = square('second', 20);
  const multi = {type: 'Feature', geometry: {type: 'MultiPolygon',
    coordinates: [donut.geometry.coordinates, second.geometry.coordinates]}};
  assert.equal(pointInFeature([25, 5], multi), true);
  assert.equal(pointInFeature([3, 3], multi), false);
  assert.equal(pointInFeature([15, 5], multi), false);
  const collection = {type: 'Feature', geometry: {type: 'GeometryCollection',
    geometries: [donut.geometry, second.geometry]}};
  assert.equal(pointInFeature([25, 5], collection), true);
  assert.equal(pointInFeature([3, 3], collection), false);
});

test('shared edge assignment uses explicit priority and stable ID tie break', () => {
  const left = square('left', 0, 2), right = square('right', 10, 1);
  const geo = {type: 'FeatureCollection', features: [left, right]};
  assert.equal(assignNeighborhood([10, 5], geo), right);
  right.properties.priority = 2;
  assert.equal(assignNeighborhood([10, 5], geo), left);
  geo.features.reverse();
  assert.equal(assignNeighborhood([10, 5], geo), left);
});

test('filtering rows changes counts while fixed membership and centers remain unchanged', () => {
  const geo = {type: 'FeatureCollection', features: [core]};
  const rows = [{id: 'a', brand: 'A', longitude: 1, latitude: 1},
    {id: 'b', brand: 'B', longitude: 8, latitude: 8},
    {id: 'outside', brand: 'A', longitude: 15, latitude: 5}];
  const frozen = JSON.stringify(geo);
  const all = summarizeNeighborhoods(rows, geo)[0];
  const filtered = summarizeNeighborhoods(rows.filter(row => row.brand === 'A'), geo)[0];
  assert.equal(all.pos, 2);
  assert.equal(filtered.pos, 1);
  assert.deepEqual([...filtered.ids], ['a']);
  assert.deepEqual([all.longitude, all.latitude], [filtered.longitude, filtered.latitude]);
  assert.equal(filtered.feature, core);
  assert.equal(assignNeighborhood(rows[0], geo), core);
  assert.equal(assignNeighborhood(rows[2], geo), null);
  assert.equal(neighborhoodRows(rows, core).length, 2);
  assert.equal(JSON.stringify(geo), frozen);
});

test('the central registry outlines: CMN-TH codes, closed rings inside Thailand, and Fashion Island inside วงแหวนรามอินทรา', () => {
  const geo = JSON.parse(fs.readFileSync(new URL('../data/neighborhoods.geojson', import.meta.url)));
  const provinces = JSON.parse(fs.readFileSync(new URL('../data/provinces.geojson', import.meta.url)));
  const codes = new Set(provinces.features.map(f => f.id));
  assert.equal(geo.features.length, 342, 'only the neighbourhoods that hold an optical outlet are published');
  const ids = new Set();
  for (const feature of geo.features) {
    const p = feature.properties;
    assert.match(p.id, /^CMN-TH-[0-9A-Z]+$/);
    assert.equal(feature.id, p.id);
    assert.ok(!ids.has(p.id), 'one feature per registry code');
    ids.add(p.id);
    assert.ok(p.name && typeof p.name === 'string');
    assert.ok(codes.has(p.provinceCode), `${p.id} province ${p.provinceCode}`);
    assert.equal(p.status, 'registry_draft');
    assert.ok(p.areaM2 > 0);
    const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    for (const poly of polygons) for (const ring of poly) {
      assert.deepEqual(ring[0], ring.at(-1));
      assert.ok(ring.length >= 4);
      for (const [longitude, latitude] of ring) assert.ok(longitude > 97 && longitude < 106 && latitude > 5 && latitude < 21);
    }
  }
  // Fashion Island's CityMETER point lies inside วงแหวนรามอินทรา; Siam Paragon's inside สยาม.
  assert.equal(assignNeighborhood([100.6790, 13.8257], geo)?.properties.id, 'CMN-TH-636BC89A7A');
  assert.equal(assignNeighborhood([100.5349, 13.7462], geo)?.properties.name, 'สยาม');
  assert.equal(assignNeighborhood([99.0, 9.0], geo), null, 'open country belongs to no neighbourhood');
});
