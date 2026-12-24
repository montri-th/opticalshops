/**
 * Map labels: under the current filters, the search included, a province or a neighbourhood gets a label only when it holds
 * an outlet, or when it is the selected area. An area at zero keeps its zero colour on the map, its swatch in the legend and
 * its line in the lists; it only gets no label.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PROVINCES} from '../js/model.js';
import {buildProvinceModel} from '../js/provinces.js';
import {labelledAreas} from '../js/map-layers.js';

const text = rel => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const provinces = JSON.parse(text('data/provinces.geojson'));
/** Two provinces the page knows by name and has a frame for. */
const codes = new Set(provinces.features.map(f => f.id || f.properties?.code));
const [ONE, TWO] = PROVINCES.filter(p => codes.has(p.code)).map(p => p.en);

test('one brand in two provinces: two labels, no label at zero, and the provinces at zero stay in the model', () => {
  const rows = [{brand: 'A', province: ONE}, {brand: 'A', province: ONE}, {brand: 'A', province: TWO}];
  const model = buildProvinceModel(rows, provinces);
  const holding = model.provinces.filter(p => p.pos > 0);
  assert.equal(holding.length, 2, 'the two provinces are found');
  assert.equal(model.provinces.length, provinces.features.length, 'every province stays in the model');
  assert.equal(model.zeroCount, provinces.features.length - 2, 'the zero provinces keep their class, so the map colours them and the legend shows the swatch');
  const labels = labelledAreas(model.provinces);
  assert.deepEqual(labels.map(p => p.pos).sort((a, b) => b - a), [2, 1]);
  assert.ok(labels.every(p => p.pos > 0), 'no label at zero');
});

test('the selected area keeps its label at zero; nothing on view gives no label', () => {
  const model = buildProvinceModel([{brand: 'A', province: ONE}], provinces);
  const empty = model.provinces.find(p => p.pos === 0);
  assert.deepEqual(labelledAreas(model.provinces, empty.id).map(p => p.pos).sort(), [0, 1]);
  assert.deepEqual(labelledAreas(buildProvinceModel([], provinces).provinces), []);
});

test('the label layer draws from this rule and from nothing else', () => {
  assert.match(text('js/map-layers.js'), /for \(const a of labelledAreas\(areas, selectedId\)\) \{/);
});
