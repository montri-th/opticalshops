import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterRows, summarize, summarizeFirstInsight, pointFeatures} from '../js/model.js';
import {unpackPoints} from '../js/point-codec.js';

const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url))));
const current = filterRows(data.rows);
// แฟชั่นไอส์แลนด์, เซ็นทรัลเวิลด์, เซ็นทรัล พระราม2 (CityMETER retail venue registry ids).
const topIds = ['SC-000337', 'SC-001245', 'SC-000887'];

test('the venues holding most brands: 30 of 1,580 brands in 42 of 4,258 listed outlets', () => {
  const first = summarizeFirstInsight(current, data.centers);
  assert.deepEqual(first.centerIds, topIds);
  assert.deepEqual(first.centers.map(c => [c.name, c.brands, c.pos]), [
    ['แฟชั่นไอส์แลนด์', 17, 17], ['เซ็นทรัลเวิลด์', 14, 15], ['เซ็นทรัล พระราม2', 10, 10],
  ]);
  assert.equal(first.brands, 30);
  assert.equal(first.totalBrands, 1580);
  assert.equal(first.share, 30 / 1580 * 100);
  assert.equal(first.pos, 42);
  assert.equal(first.totalPos, 4258);
});

test('the venue set selects the same rows, brands and mapped feature identities', () => {
  const first = summarizeFirstInsight(current, data.centers);
  const selected = filterRows(data.rows, {mallIds: new Set(first.centerIds)});
  assert.equal(selected.length, first.pos);
  assert.equal(new Set(selected.map(r => r.brand)).size, first.brands);
  assert.deepEqual(pointFeatures(selected).features.map(f => f.id), selected.filter(r => Number.isFinite(r.latitude)).map(r => r.id));
  assert.ok(selected.every(r => topIds.includes(r.mallId)));
  assert.equal(summarizeFirstInsight(selected, data.centers).share, 100);
});

test('a brand in all three venues counts once, not three times', () => {
  const owndays = current.filter(r => r.brand === 'OWNDAYS' && topIds.includes(r.mallId));
  assert.equal(owndays.length, 3);
  assert.equal(new Set(owndays.map(r => r.mallId)).size, 3);
  const first = summarizeFirstInsight(owndays, data.centers);
  assert.equal(first.centers.reduce((n, c) => n + c.brands, 0), 3);
  assert.equal(first.brands, 1);
  assert.equal(first.share, 100);
  assert.equal(first.pos, 3);
});

test('the venue set intersects search and single-venue filters', () => {
  const ids = new Set(topIds);
  const selected = filterRows(data.rows, {mallIds: ids, search: 'Better Vision'});
  assert.equal(selected.length, 4, 'a centralwOrld card whose identity is still reviewed counts once (master 2026-12-19)');
  assert.ok(selected.every(r => ids.has(r.mallId) && r.brand === 'Better Vision'));
  assert.equal(filterRows(data.rows, {mallIds: ids, mallId: topIds[0]}).length, 17);
  assert.deepEqual(filterRows(data.rows, {mallIds: new Set()}), []);
  const excluded = data.centers.find(c => !ids.has(c.id));
  assert.deepEqual(filterRows(data.rows, {mallIds: ids, mallId: excluded.id}), []);
});

test('a filtered insight uses its own denominator and the summary order, without mutation', () => {
  const selected = filterRows(data.rows, {province: 'Bangkok', segment: 'optical_network'});
  assert.ok(selected.length > 0 && selected.length < current.length);
  const before = JSON.stringify({selected, centers: data.centers});
  const first = summarizeFirstInsight(Object.freeze([...selected]), Object.freeze([...data.centers]));
  assert.equal(first.totalPos, selected.length);
  assert.equal(first.totalBrands, new Set(selected.map(r => r.brand)).size);
  assert.deepEqual(first.centerIds, summarize(selected, data.centers).centers.slice(0, 3).map(c => c.id));
  assert.equal(JSON.stringify({selected, centers: data.centers}), before);
});

test('outlets outside every venue keep their denominators; empty inputs give zero counts', () => {
  const street = current.filter(r => !r.mallId);
  assert.ok(street.length > 0);
  const first = summarizeFirstInsight(street, data.centers);
  assert.deepEqual(first.centerIds, []);
  assert.equal(first.brands, 0);
  assert.equal(first.totalPos, street.length);
  assert.equal(summarizeFirstInsight(current, []).totalPos, 4258);
  const empty = {centers: [], centerIds: [], brands: 0, totalBrands: 0, share: 0, pos: 0, totalPos: 0};
  assert.deepEqual(summarizeFirstInsight([], data.centers), empty);
  assert.deepEqual(summarizeFirstInsight(), empty);
  assert.deepEqual(summarizeFirstInsight(null, null), empty);
});
