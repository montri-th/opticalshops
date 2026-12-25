/**
 * Province → district → subdistrict on this page (js/area-level.js, js/area-panel.js, js/area-rules.js, js/app.js).
 *
 * What is counted are the page's own rows under its own filters. The words of openLevel stand in js/app.js: settleArea and
 * the address are read from there and run here. tests/fixtures/subdistricts-cut.json holds two districts of the outline
 * files CityMETER · Administrative Area publishes, their rows as published; a district the fixture does not hold is an
 * area nobody can place, so here most outlets of a province stay without one.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as model from '../js/model.js';
import {placeOutlets, buildLevel, buildAreaProfile, outletsIn, isIn, levelFinding, statedDistrict, districtNames} from '../js/area-level.js';
import {renderArea, levelListHtml, levelFindingHtml, levelWords, levelKey, areaCardHtml} from '../js/area-panel.js';
import {brandsOf, isPlaced} from '../js/area-rules.js';
import {buildBreadcrumb} from '../js/breadcrumb.js';
import {createCodec, serialize} from '../js/shell/url.js';
import {SUBAREA_BASE, createSubareaStore, openedBy, provinceOfCode, districtOfCode} from '../js/shell/subareas.js';
import {unpackPoints} from '../js/point-codec.js';

const DISTRICTS = ['1030', '5001'];
const read = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = read('tests/fixtures/subdistricts-cut.json');
const data = unpackPoints(read('data/optical.json'));
const COHORT = model.DEFAULT_COHORT;
const rowsOf = (more = {}) => model.filterRows(data.rows, {cohort: COHORT, ...more});

function outlines({missing = false} = {}) {
  const fetchJSON = async url => { const code = url.replace(SUBAREA_BASE, '').replace('.json', ''); if (missing || !cut[code]) throw Object.assign(new Error('not found'), {status: 404}); return cut[code]; };
  return createSubareaStore({fetchJSON, onError() {}});
}
const world = async () => { const store = outlines(); for (const d of DISTRICTS) await store.ensure(provinceOfCode(d)); return store; };
/** The value of the page's province filter for a province. */
const provinceValue = code => model.provinceNameFrom(code);
const provinceRows = code => rowsOf({province: provinceValue(code)});
const FILTERS = [{}, {search: brandsOf(rowsOf()[0])[0]}, {segment: Object.keys(model.SEGMENTS)[0]}];

test('the districts and subdistricts with the outlets nobody can place are the figure above them, under every filter', async () => {
  const store = await world();
  for (const d of DISTRICTS) for (const f of FILTERS) {
    const province = provinceOfCode(d), rows = rowsOf({province: provinceValue(province), ...f}), places = placeOutlets(data.rows, store, province);
    const above = buildLevel(rows, {store, places, province}), level = buildLevel(rows, {store, places, province, district: d});
    const sum = l => l.areas.reduce((n, a) => n + l.n(a.code), 0);
    assert.equal(above.total, rows.length, `${province}: the outlets the page shows for the province`);
    assert.equal(sum(above) + above.lost, above.total);
    assert.equal(level.total, above.n(d), `${d}: the district is the same figure one level up`);
    assert.equal(sum(level) + level.lost, level.total);
    assert.equal(outletsIn(rows, places, d).length, level.total);
    for (const a of level.areas) assert.equal(outletsIn(rows, places, a.code).length, level.n(a.code));
  }
});

test('nothing is placed by a name: an outlet without a usable point has no subdistrict', async () => {
  const store = await world();
  for (const d of DISTRICTS) for (const r of data.rows) {
    const p = placeOutlets([r], store, provinceOfCode(d)).get(r.id);
    if (!p) continue;
    if (!model.hasPoint(r) || !isPlaced(r)) assert.equal(p.sub, '');
    if (p.sub) assert.equal(districtOfCode(p.sub), p.district);
  }
  const names = districtNames(store.districtsOf('CMI'), 'เชียงใหม่');
  assert.equal(statedDistrict({district: 'อำเภอเมืองเชียงใหม่'}, names), '5001');
  assert.equal(statedDistrict({district: 'เมืองเชียงใหม'}, names), '', 'never a near spelling');
});

test('the views of a district and of a subdistrict: names, figures, one provenance line, the way up and down', async () => {
  const store = await world();
  for (const lang of ['th', 'en']) for (const d of DISTRICTS) {
    const province = provinceOfCode(d), rows = provinceRows(province), places = placeOutlets(data.rows, store, province), overProvince = buildLevel(rows, {store, places, province});
    const level = buildLevel(rows, {store, places, province, district: d}), top = [...level.areas].sort((a, b) => level.n(b.code) - level.n(a.code))[0];
    assert.ok(level.total > 0, `${d} holds an outlet`);
    for (const area of [store.find(d), store.find(top.code)]) {
      const profile = buildAreaProfile({area, rows, places, level, overProvince}), html = renderArea({profile, lang, foot: 'x'});
      assert.equal(profile.n, area.level === 'S' ? level.n(area.code) : level.total);
      assert.ok(html.includes(`<h2>${lang === 'en' ? area.nameEn : (province === 'BKK' ? {D: 'เขต', S: 'แขวง'} : {D: 'อำเภอ', S: 'ตำบล'})[area.level] + area.name}</h2>`));
      assert.equal((html.match(/panel-foot/g) || []).length, 1, 'one provenance line');
      assert.doesNotMatch(html, /undefined|NaN|\[object/);
      if (area.level === 'D') for (const a of level.areas) assert.ok(html.includes(`data-action="select-subarea" data-id="${a.code}"`));
      else assert.ok(html.includes(`data-action="select-district" data-id="${d}"`));
      assert.ok(areaCardHtml(profile, lang).startsWith('<h2>'));
    }
    const list = levelListHtml(overProvince, {lang});
    assert.ok(list.includes(`data-action="select-district" data-id="${d}"`));
    if (overProvince.lost) assert.match(list, lang === 'en' ? /District not known|not known/ : /ไม่ระบุ(เขต|อำเภอ)/);
    assert.ok(levelFindingHtml(level, {lang}).includes('data-action="select-subarea"') || levelFinding(level).kind !== 'lead');
    assert.ok(levelWords(level, lang).text); assert.ok(levelKey(level, lang).name);
  }
});

test('an address with a subdistrict opens it; an unknown code opens its district, an unknown district its province', async () => {
  const levels = /levels: (\[[^\]]*\]), place: (\{[^}]*\})/.exec(app);
  const codec = createCodec({dataset: 'x', levels: new Function(`return ${levels[1]}`)(), place: new Function(`return ${levels[2]}`)(), provinceOf: provinceOfCode});
  const text = /\nfunction settleArea\(\) \{[\s\S]*?\n\}\n/.exec(app)?.[0], code = /\nconst areaCode = [^\n]*\n/.exec(app)?.[0];
  assert.ok(text && code, 'settleArea and areaCode stand in js/app.js');
  const settle = (state) => new Function('state', 'provinceOfCode', 'openedBy', `${code}${text} settleArea(); return state;`)(state, provinceOfCode, openedBy);
  const subareas = await world(), unread = outlines();
  for (const d of DISTRICTS) {
    const province = provinceOfCode(d), sub = subareas.unitsOf(d)[0].code;
    assert.equal(codec.decode(`?d=x&at=${province}/S/${sub}`).own.get('sub'), sub);
    assert.equal(serialize(codec.encode(new URLSearchParams({sub}))), `d=x&at=${province}/S/${sub}`);
    assert.equal(serialize(codec.encode(new URLSearchParams({district: d}))), `d=x&at=${province}/D/${d}`);
    const at = (district, code) => { const state = {area: {district, sub: code}, subareas}, fell = settle(state).fell; return [state.area.district, state.area.sub, Boolean(fell)]; };
    assert.deepEqual(at(d, sub), [d, sub, false]);
    assert.deepEqual(at(d, `${d}99`), [d, '', true]);
    assert.deepEqual(at(`${d.slice(0, 2)}99`, ''), ['', '', true]);
    const waiting = {area: {district: d, sub}, subareas: unread}; settle(waiting); assert.deepEqual(waiting.area, {district: d, sub}, 'it waits for the outlines');
    const crumbs = buildBreadcrumb({provinceName: provinceValue(province), district: subareas.find(d), sub: subareas.find(sub)});
    assert.deepEqual(crumbs.map(c => c.level), ['country', 'province', 'area', 'sub']);
  }
  assert.match(app, /^ {2}'subareas': \[/m, 'the page has words for the part that is missing');
});
