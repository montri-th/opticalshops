import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterRows, SEGMENTS} from '../js/model.js';
import {assignNeighborhood} from '../js/neighborhoods.js';
import {buildNeighborhoodChartModel} from '../js/chart-model.js';
import {buildOverviewInsights, buildNeighborhoodProfile, buildStoreDetail, buildVenueProfile, buildBrandPresence, describeGeometry, describeStatus} from '../js/profile-model.js';
import {buildAreaModel} from '../js/map-layers.js';
import {renderNeighborhood} from '../js/panel.js';
import {unpackPoints} from '../js/point-codec.js';

const data = unpackPoints(JSON.parse(fs.readFileSync(new URL('../data/optical.json', import.meta.url))));
const geojson = JSON.parse(fs.readFileSync(new URL('../data/neighborhoods.geojson', import.meta.url)));
const segments = Object.entries(SEGMENTS).map(([id, name]) => ({id, name}));
const rows = filterRows(data.rows);
const RAMINTRA = 'CMN-TH-636BC89A7A';
const ramintra = geojson.features.find(f => f.properties.id === RAMINTRA);

test('overview insights follow the chart model and name the area with the most brands found only there', () => {
  const o = buildOverviewInsights(rows, geojson, segments);
  const m = buildNeighborhoodChartModel(rows, geojson, segments);
  assert.equal(o.areaCount, m.areaCount);
  assert.equal(o.totalBrands, 856);
  assert.equal(o.ranking[0].id, 'CMN-TH-X19C4E42927', 'ราชประสงค์–ชิดลม ties วงแหวนรามอินทรา on 20 brands and holds more outlets');
  assert.equal(o.mostExclusive.exclusiveBrands, Math.max(...m.areas.map(a => a.exclusiveBrands)));
});

test('neighbourhood profile: counts match the chart, brands split into exclusive and shared, street outlets are not a venue', () => {
  const p = buildNeighborhoodProfile(rows, ramintra, geojson, data.centers, segments);
  const area = buildNeighborhoodChartModel(rows, geojson, segments).areas.find(a => a.id === RAMINTRA);
  assert.equal(p.brands, area.brands);
  assert.equal(p.pos, area.pos);
  assert.equal(p.exclusive.length + p.shared.length, p.brands);
  assert.equal(p.exclusive.length, 5);
  assert.equal(p.rank, 2);
  assert.deepEqual(p.venues.map(v => [v.name, v.pos]), [['แฟชั่นไอส์แลนด์', 17], ['เดอะ พรอมานาด', 1]]);
  assert.equal(p.outsideVenues, 2, 'two outlets stand outside any venue');
  assert.equal(p.venues.reduce((n, v) => n + v.pos, 0) + p.outsideVenues, p.pos);
  assert.ok(p.venues.every(v => v.name), 'no nameless venue');
  assert.equal(p.segmentMix.reduce((n, s) => n + s.pos, 0), p.pos);
  assert.equal(p.provinceCode, 'BKK');
  assert.ok(p.areaM2 > 0);
  const html = renderNeighborhood(p);
  assert.ok(html.includes('นอกศูนย์การค้าและสถานที่อื่น 2 สาขา'));
  assert.ok(html.includes(`https://montri-th.github.io/commercialdistrict/?at=BKK&amp;f.neighborhood=${RAMINTRA}`), 'the same neighbourhood in Commercial District');
  assert.ok(!/เฮกตาร์|hectare/i.test(html), 'area in ไร่, never hectares');
  assert.match(html, /ประมาณ [\d,]+ ไร่/);
});

test('exclusive/shared is read against the whole selection, so a one-area selection is all exclusive by construction', () => {
  const only = rows.filter(r => assignNeighborhood(r, geojson) === ramintra);
  const narrow = buildNeighborhoodProfile(only, ramintra, geojson, data.centers, segments);
  const full = buildNeighborhoodProfile(rows, ramintra, geojson, data.centers, segments);
  assert.equal(narrow.exclusive.length, narrow.brands);
  assert.ok(full.exclusive.length < full.brands);
});

test('store detail states the point source without upgrading it, and the review state of the row', () => {
  const host = rows.find(r => r.placed === 'host');
  const own = rows.find(r => r.placed === 'own' && r.geometryRole === 'official_retailer_locator_point');
  const none = rows.find(r => !r.placed);
  // Display apart from counting (master 2026-12-19): a withheld point is not published and is never read as an entrance.
  const approx = rows.find(r => r.pointWithheld === 'approximate');
  const withheld = rows.find(r => r.pointWithheld === 'rights');
  assert.equal(describeGeometry(host).level, 'host');
  assert.equal(describeGeometry({placed: 'venue', latitude: 13.75, longitude: 100.5}).level, 'venue');
  assert.equal(approx.latitude, null, 'an approximate frontage point is not published');
  assert.equal(describeGeometry(approx).level, 'approx');
  assert.equal(withheld.latitude, null, 'a point not cleared for redistribution is not published');
  assert.equal(describeGeometry(withheld).level, 'withheld');
  assert.equal(describeGeometry(own).level, 'official');
  assert.equal(describeGeometry(none).level, 'none');
  assert.equal(describeGeometry({}).level, 'none');
  const d = buildStoreDetail(own, {rows, geojson, centers: data.centers});
  assert.equal(d.row, own);
  assert.equal(d.presence.brand, own.brand);
  assert.equal(describeStatus({status: 'source_listed_not_field_verified', cohort: 'listed'}).label, 'พบในแหล่งข้อมูล');
  assert.equal(describeStatus({status: 'source_listed_not_field_verified', cohort: 'review', review: 'no_province'}).tone, 'pending');
  assert.equal(describeStatus({status: 'permanently closed'}).tone, 'closed');
  assert.match(describeStatus({cohort: 'review', review: 'same_site'}).detail, /นับครั้งเดียว/);
  assert.match(describeStatus({status: 'source_listed_not_field_verified', cohort: 'listed', identity: 'candidate_identity_review'}).detail, /นับเป็นหนึ่งสาขาไปก่อน/);
});

test('venue profile and brand presence count distinct brands apart from outlets; an outlet with no venue is not a venue', () => {
  const v = buildVenueProfile(rows, {mallId: 'SC-000337', centers: data.centers, geojson});
  assert.equal(v.name, 'แฟชั่นไอส์แลนด์');
  assert.equal(v.brands, 17);
  assert.equal(v.pos, 17);
  assert.equal(v.rows.length, v.pos);
  assert.equal(v.area.id, RAMINTRA);
  const presence = buildBrandPresence(rows, 'Better Vision', geojson);
  assert.equal(presence.pos, rows.filter(r => r.brand === 'Better Vision').length);
  const hosts = new Set(rows.filter(r => r.brand === 'Better Vision').map(r => r.mallId || r.venue).filter(Boolean));
  assert.equal(presence.venues, hosts.size);
});

test('area model carries EVID-05 states for every published neighbourhood and colours nothing outside them', () => {
  const m = buildAreaModel(rows, geojson);
  assert.equal(m.areas.length, geojson.features.length);
  for (const a of m.areas) assert.ok(['measured', 'measured_zero'].includes(a.state));
  assert.equal(m.zeroCount, 0, 'every published neighbourhood holds a listed outlet');
  assert.equal(m.classes.max, 20);
  const phuket = buildAreaModel(filterRows(data.rows, {province: 'Phuket'}), geojson);
  assert.ok(phuket.zeroCount > 300, 'outside Phuket the neighbourhoods read a measured zero');
  for (const a of phuket.areas.filter(x => x.state === 'measured')) assert.ok(a.brands > 0);
});
