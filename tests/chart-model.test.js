import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterRows, SEGMENTS} from '../js/model.js';
import {assignNeighborhood, summarizeNeighborhoods} from '../js/neighborhoods.js';
import {buildNeighborhoodChartModel, neighborhoodMatrix, bubbleRadius} from '../js/chart-model.js';
import {unpackPoints} from '../js/point-codec.js';

const source = unpackPoints(JSON.parse(fs.readFileSync(new URL('../data/optical.json', import.meta.url))));
const geo = JSON.parse(fs.readFileSync(new URL('../data/neighborhoods.geojson', import.meta.url)));
const rows = filterRows(source.rows), segments = Object.entries(SEGMENTS).map(([id, name]) => ({id, name}));
const RAMINTRA = 'CMN-TH-636BC89A7A';
const idOf = r => assignNeighborhood(r, geo)?.properties.id;

test('ranking uses distinct brands and conserves the selected outlet scope', () => {
  const m = buildNeighborhoodChartModel(rows, geo, segments);
  assert.equal(m.totalPos, 4258);
  assert.equal(m.totalBrands, 1580);
  assert.equal(m.areaCount, 391);
  assert.deepEqual(m.areas.slice(0, 3).map(a => [a.id, a.brands, a.pos]), [['CMN-TH-0001', 28, 32], ['CMN-TH-X19C4E42927', 21, 29], [RAMINTRA, 21, 21]]);
  assert.equal(m.assignedPos, 1228);
  assert.equal(m.outsidePos, 3030, 'outlets outside every registry neighbourhood and outlets without a point');
  assert.equal(m.assignedPos + m.outsidePos, m.totalPos);
  for (const a of m.areas) assert.equal(a.exclusiveBrands + a.sharedBrands, a.brands);
});

test('a duplicated outlet raises the outlet count without inflating brand counts', () => {
  const m = buildNeighborhoodChartModel(rows, geo, segments);
  const row = rows.find(r => r.brand === 'OWNDAYS' && idOf(r) === RAMINTRA);
  assert.ok(row);
  const duplicated = buildNeighborhoodChartModel([...rows, {...row, id: 'test-copy'}], geo, segments);
  const a = m.areas.find(x => x.id === RAMINTRA), b = duplicated.areas.find(x => x.id === RAMINTRA);
  assert.equal(b.pos, a.pos + 1);
  assert.equal(b.brands, a.brands);
  assert.equal(b.exclusiveBrands, a.exclusiveBrands);
  assert.equal(duplicated.totalBrands, m.totalBrands);
});

test('exclusive/shared reads every assigned neighbourhood, including those outside the shown top N', () => {
  const m = buildNeighborhoodChartModel(rows, geo, segments);
  const top = m.areas[0], rest = m.areas.slice(1);
  const shared = top.brandNames.filter(b => rest.some(a => a.brandNames.includes(b))).length;
  assert.equal(top.sharedBrands, shared);
  assert.equal(top.exclusiveBrands, 11);
  assert.equal(top.sharedBrands, 17);
  const display = neighborhoodMatrix(m, {areaLimit: 1, segmentLimit: 2});
  assert.equal(display.areas[0].exclusiveBrands, 11);
});

test('matrix cells are complete for the shown rows and columns; zero means no listed outlet in that cell', () => {
  const m = buildNeighborhoodChartModel(rows, geo, segments), matrix = neighborhoodMatrix(m, {areaLimit: 12, segmentLimit: 6});
  assert.equal(matrix.areas.length, 12);
  assert.equal(matrix.cells.length, matrix.areas.length * matrix.segments.length);
  assert.equal(matrix.maxBrands, 16);
  assert.ok(matrix.cells.some(c => c.brands === 0 && c.pos === 0));
  for (const cell of matrix.cells) {
    const members = rows.filter(r => idOf(r) === cell.areaId && r.segment === cell.segmentId);
    assert.equal(cell.pos, members.length);
    assert.equal(cell.brands, new Set(members.map(r => r.brand)).size);
  }
});

test('filtering recomputes scope and overlap while geographic membership stays fixed', () => {
  const selected = rows.filter(r => r.brand === 'OWNDAYS'), m = buildNeighborhoodChartModel(selected, geo, segments);
  assert.equal(m.totalBrands, 1);
  assert.ok(m.areaCount > 1);
  for (const a of m.areas) { assert.equal(a.brands, 1); assert.equal(a.sharedBrands, 1); assert.equal(a.exclusiveBrands, 0); }
  const one = buildNeighborhoodChartModel(selected.filter(r => idOf(r) === RAMINTRA), geo, segments);
  assert.equal(one.areaCount, 1);
  assert.equal(one.areas[0].exclusiveBrands, 1);
});

test('a text label never places an outside outlet; stable sort agrees with the geographic summaries', () => {
  const before = JSON.stringify([rows, geo]);
  const outside = rows.filter(r => Number.isFinite(r.latitude) && !assignNeighborhood(r, geo));
  assert.ok(outside.length);
  const m = buildNeighborhoodChartModel(outside.map(r => ({...r, areaId: undefined, neighborhood: 'สยาม'})), geo, segments);
  assert.equal(m.areaCount, 0);
  assert.equal(m.outsidePos, outside.length);
  assert.equal(JSON.stringify([rows, geo]), before);
  const full = buildNeighborhoodChartModel(rows, geo, segments), reverse = buildNeighborhoodChartModel([...rows].reverse(), geo, segments);
  assert.deepEqual(full.areas.map(a => [a.id, a.brands, a.pos]), reverse.areas.map(a => [a.id, a.brands, a.pos]));
  const spatial = summarizeNeighborhoods(rows.filter(r => Number.isFinite(r.latitude)), geo);
  for (const a of full.areas) { const s = spatial.find(x => x.id === a.id); assert.equal(a.pos, s.pos); assert.equal(a.brands, s.brands); }
});

test('bubble area, not radius, is proportional to the brand count; empty inputs give empty models', () => {
  assert.equal(bubbleRadius(0, 100, 10), 0);
  assert.equal(bubbleRadius(100, 100, 10), 10);
  assert.equal(bubbleRadius(25, 100, 10), 5);
  assert.equal(bubbleRadius(1, 0, 10), 0);
  const m = buildNeighborhoodChartModel(null, null, null);
  assert.equal(m.totalPos, 0);
  assert.deepEqual(neighborhoodMatrix(m).cells, []);
  assert.equal(buildNeighborhoodChartModel(rows, undefined, segments).areaCount, 0);
});
