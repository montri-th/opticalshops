import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProvinceModel, provinceRanking, installProvinceLayers, provinceBounds, PROVINCE_LAYERS, PROVINCE_FILL_MAX_ZOOM, PROVINCE_OUTLINE_MAX_ZOOM, PROVINCE_LABEL_MAX_ZOOM} from '../js/provinces.js';
import {PROVINCES, filterRows} from '../js/model.js';
import {renderOverview, metricTile, heading} from '../js/panel.js';
import {PICTOGRAM_CONTRACT} from '../js/navigation.js';
import {unpackPoints} from '../js/point-codec.js';

const provinces = JSON.parse(readFileSync(new URL('../data/provinces.geojson', import.meta.url), 'utf8'));
const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url), 'utf8')));
const rows = filterRows(data.rows);

test('data/provinces.geojson: all 77 provinces from the CityMETER production boundaries, production codes as ids, provenance kept', () => {
  assert.equal(provinces.features.length, 77);
  assert.equal(provinces.features.length, PROVINCES.length);
  for (const p of PROVINCES) {
    const f = provinces.features.find(x => x.id === p.code);
    assert.ok(f, p.code);
    assert.equal(f.properties.code, p.code);
    assert.equal(f.properties.name, p.th);
    assert.equal(f.properties.nameEn, p.en);
    assert.ok(['Polygon', 'MultiPolygon'].includes(f.geometry.type));
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polygons) for (const ring of poly) {
      assert.ok(ring.length >= 4);
      assert.deepEqual(ring[0], ring.at(-1), 'rings are closed');
      for (const [lon, lat] of ring) assert.ok(lon > 97 && lon < 106 && lat > 5 && lat < 21, 'inside Thailand');
    }
  }
  const m = provinces.metadata;
  assert.match(m.source, /CityMETER production boundaries/);
  assert.equal(m.sourceRepository, 'https://github.com/montri-th/commercialdistrict');
  assert.match(m.sourceCommit, /^[0-9a-f]{40}$/);
  assert.match(m.sourceSha256, /^[0-9a-f]{64}$/);
  assert.equal(m.retrievedOn, '2026-10-23');
  assert.equal(m.features, 77);
});

test('buildProvinceModel counts distinct brands and outlets per province with the count family', () => {
  const model = buildProvinceModel(rows, provinces);
  assert.equal(model.provinces.length, 77);
  assert.equal(model.zeroCount, 0, 'optical outlets are listed in every province');
  const bkk = model.provinces.find(p => p.code === 'BKK');
  const bkkRows = rows.filter(r => r.province === 'Bangkok');
  assert.equal(bkk.pos, bkkRows.length);
  assert.equal(bkk.pos, 992);
  assert.equal(bkk.brands, new Set(bkkRows.map(r => r.brand)).size);
  assert.equal(bkk.brands, 436);
  assert.equal(bkk.state, 'measured');
  assert.equal(model.classes.max, Math.max(...model.provinces.map(p => p.brands)));
  assert.equal(model.classes.steps, 41);
  // Narrow filter: provinces without rows are measured_zero (lowest fill + zero outline), never dropped silently.
  const narrow = buildProvinceModel(rows.filter(r => r.province === 'Phuket'), provinces);
  assert.equal(narrow.zeroCount, 76);
  assert.equal(narrow.provinces.find(p => p.code === 'PKT').state, 'measured');
  assert.equal(narrow.provinces.find(p => p.code === 'BKK').state, 'measured_zero');
  assert.equal(buildProvinceModel([], {features: []}).provinces.length, 0);
});

test('the province list follows the filter just chosen: the page rebuilds the frames before it draws the panel', () => {
  const frames = values => buildProvinceModel(filterRows(data.rows, {cohort: 'listed', ...values, province: '', neighborhoodIds: null}), provinces);
  const list = values => provinceRanking(frames(values)).map(p => [p.en || p.nameEn, p.brands, p.pos]);
  const counted = segment => {
    const by = new Map();
    for (const r of data.rows) if (r.cohort === 'listed' && (!segment || r.segment === segment) && r.province) by.set(r.province, [...(by.get(r.province) || []), r.brand]);
    return [...by].map(([province, brands]) => [province, new Set(brands).size, brands.length]);
  };
  const sorted = rows => [...rows].sort((a, b) => a[0].localeCompare(b[0]));
  const all = list({}), some = list({segment: 'regional_independent'});
  assert.deepEqual(sorted(all), sorted(counted('')));
  assert.deepEqual(sorted(some), sorted(counted('regional_independent')), 'after a filter change every line is of that filter');
  assert.notDeepEqual(some, all.slice(0, some.length));
  assert.ok(some.length < all.length && some.every(([, brands, pos]) => brands > 0 && pos >= brands), 'no line at zero');
  assert.deepEqual(provinceRanking(null), []);
  // In the page: `update` rebuilds the model for the filters as they stand, then draws; the panel reads no other list.
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const update = app.slice(app.indexOf('function update('), app.indexOf('\n}\n', app.indexOf('function update(')));
  const built = update.indexOf('state.provinceModel = provinceModelNow();');
  assert.ok(built > 0 && built < update.indexOf('renderPanel('), 'the model is rebuilt before the panel is drawn');
  assert.match(app, /const listedProvinces = \(\) => \(\$\('province'\)\.value \? \[\] : provinceRanking\(state\.provinceModel\)\);/);
  assert.equal((app.match(/provinces: listedProvinces\(\)/g) || []).length, 2, 'both overviews');
});

function fakeMap() {
  const layers = [], defs = new Map(), sources = new Map(), handlers = [];
  return {
    layers, defs, sources, handlers, visibility: {}, data: {},
    getStyle: () => ({layers: [{id: 'background', type: 'background'}, {id: 'waterway', type: 'line'}, {id: 'water-name', type: 'symbol'}]}),
    getLayer: id => defs.get(id), addLayer(def, before) { defs.set(def.id, def); layers.push([def.id, before || null]); },
    removeLayer(id) { defs.delete(id); }, addSource(id, def) { sources.set(id, {def, setData: d => { this.data[id] = d; }}); }, getSource(id) { return sources.get(id); }, removeSource(id) { sources.delete(id); },
    setLayoutProperty(id, k, v) { this.visibility[id] = v; }, setPaintProperty() {}, on(e, a, b) { handlers.push([e, typeof a === 'function' ? a : b]); }, getCanvas: () => ({style: {}}),
  };
}

test('installProvinceLayers: fill under the first basemap line, outline/selected windows, quiet frames when a province is selected', () => {
  const map = fakeMap();
  const picked = [];
  const layers = installProvinceLayers(map, provinces, {onSelect: code => picked.push(code)});
  assert.deepEqual(map.layers.map(([id, before]) => [id, before]), [[PROVINCE_LAYERS.fill, 'waterway'], [PROVINCE_LAYERS.zero, 'waterway'], [PROVINCE_LAYERS.outline, null], [PROVINCE_LAYERS.selected, null]]);
  assert.equal(map.defs.get(PROVINCE_LAYERS.fill).maxzoom, PROVINCE_FILL_MAX_ZOOM);
  assert.equal(map.defs.get(PROVINCE_LAYERS.outline).maxzoom, PROVINCE_OUTLINE_MAX_ZOOM);
  assert.ok(PROVINCE_LABEL_MAX_ZOOM > PROVINCE_FILL_MAX_ZOOM, 'labels stay a little past the fill switch');
  assert.equal(map.sources.get('provinces').def.attribution, 'ขอบเขตจังหวัด: CityMETER');
  const model = layers.update({rows, selectedCode: '', visible: true});
  const feats = map.data.provinces.features;
  assert.equal(feats.length, 77);
  assert.ok(feats.every(f => f.properties.filled === 1 && f.properties.quiet === 0 && f.properties.selected === 0));
  assert.equal(model.provinces.find(p => p.code === 'BKK').selected, false);
  layers.update({rows, selectedCode: 'PKT'});
  const after = map.data.provinces.features;
  assert.equal(after.find(f => f.id === 'PKT').properties.selected, 1);
  assert.equal(after.find(f => f.id === 'BKK').properties.quiet, 1);
  assert.equal(after.find(f => f.id === 'BKK').properties.filled, 0, 'quiet frames lose their fill, keep the outline');
  const click = map.handlers.find(([e, l]) => e === 'click')[1];
  click({features: [{properties: {code: 'CMI'}}]});
  assert.deepEqual(picked, ['CMI']);
  const b = provinceBounds(provinces, 'BKK', class { constructor() { this.min = [Infinity, Infinity]; this.max = [-Infinity, -Infinity]; } extend([x, y]) { this.min = [Math.min(this.min[0], x), Math.min(this.min[1], y)]; this.max = [Math.max(this.max[0], x), Math.max(this.max[1], y)]; return this; } });
  assert.ok(b.min[0] > 100.3 && b.max[0] < 100.95 && b.min[1] > 13.4 && b.max[1] < 14.0, 'Bangkok frame bounds');
  layers.dispose();
  assert.equal(map.defs.size, 0);
});

test('overview panel lists the provinces that hold brands as drill-downs; tiles and headings carry pictograms', () => {
  const model = buildProvinceModel(rows, provinces);
  const list = model.provinces.filter(p => p.brands > 0).sort((a, b) => b.brands - a.brands);
  const html = renderOverview({
    insight: {areas: [{id: 'siam', name: 'สยาม'}], brands: 10, totalBrands: 20, share: 50, pos: 30, totalPos: 60},
    overview: {ranking: [], areaCount: 10, mostExclusive: null, outsidePos: 0},
    summary: {brands: 20, pos: 60, centers: []}, areaModel: {areas: []}, asOf: '2026-10-21', provinces: list,
  });
  assert.ok(html.includes('data-action="select-province" data-id="BKK"'));
  assert.ok(html.includes('จังหวัดที่มีร้านแว่น'));
  assert.equal((html.match(/data-action="select-province"/g) || []).length, Math.min(20, list.length), 'the 20 provinces with most brands; the rest through the filter');
  assert.ok(html.includes('class="metric-symbol pictogram pic-store"'));
  assert.ok(heading('area', 'ย่าน').includes('pic-area'));
  assert.ok(metricTile(5, 'GLA ตร.ม.', 'gla').includes('pic-gla'));
  // Pictogram contract: every role used in the panel exists in the subset manifest.
  const manifest = JSON.parse(readFileSync(new URL('../assets/icons/material-pictogram-300.json', import.meta.url), 'utf8'));
  for (const role of ['brand', 'store', 'venue', 'area', 'province', 'exclusive', 'gla', 'segment']) {
    assert.ok(manifest.glyphs[role], role);
    assert.equal(manifest.glyphs[role].codepoint, 'U+' + PICTOGRAM_CONTRACT.glyphs[role].codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
  }
  assert.equal(manifest.sha256, PICTOGRAM_CONTRACT.sha256);
  assert.equal(manifest.bytes, PICTOGRAM_CONTRACT.bytes);
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  for (const [role, glyph] of Object.entries(PICTOGRAM_CONTRACT.glyphs)) {
    assert.ok(css.includes(`.pic-${role}::before { content: "\\${glyph.codePointAt(0).toString(16).toUpperCase()}"; }`), `css for ${role}`);
  }
  // No province section without a province model (e.g. a province filter is active).
  const none = renderOverview({insight: {areas: [], brands: 0, totalBrands: 0, share: 0, pos: 0, totalPos: 0}, overview: {ranking: [], areaCount: 0, outsidePos: 0}, summary: {brands: 0, pos: 0, centers: []}, areaModel: {areas: []}, asOf: ''});
  assert.ok(!none.includes('select-province'));
});
