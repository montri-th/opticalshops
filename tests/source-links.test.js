/**
 * Where a record comes from, on the page: a link when there is one; the site's name and the reason when the page's own
 * address carries a contact detail (`sourceSite`, `sourceWithheld`); the words for a CityMETER record, which has no
 * public page of its own. The row itself never disappears.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceLink, venueSource, renderStore, renderVenue} from '../js/panel.js';
import {buildStoreDetail, buildVenueProfile} from '../js/profile-model.js';
import {filterRows} from '../js/model.js';
import {unpackPoints} from '../js/point-codec.js';
import dictionary from '../js/lang-en.js';

const data = unpackPoints(JSON.parse(readFileSync(new URL('../data/optical.json', import.meta.url), 'utf8')));
const geojson = JSON.parse(readFileSync(new URL('../data/neighborhoods.geojson', import.meta.url), 'utf8'));
const scope = {rows: data.rows, geojson, centers: data.centers};

test('a withheld source shows the site and the reason, never a dead link', () => {
  const html = sourceLink({source: '', sourceSite: 'example.org', sourceWithheld: 'line_id'}, 'source', 'หลักฐาน');
  assert.ok(html.includes('example.org') && html.includes('ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ'));
  assert.ok(!html.includes('<a '));
  assert.match(sourceLink({sourceSite: 'example.org', sourceWithheld: 'line_id'}, 'source', 'รายการ', {brief: true}), /example\.org.*<small>ไม่แสดงลิงก์<\/small>/);
  assert.match(sourceLink({source: 'https://example.org/a'}, 'source', 'หลักฐาน'), /<a class="source-link" href="https:\/\/example\.org\/a"/);
  assert.equal(sourceLink({source: ''}, 'source', 'หลักฐาน'), '');
  for (const words of ['ไม่แสดงลิงก์', 'ชื่อเว็บไซต์ของแหล่งที่ทะเบียนอ้าง', 'ไม่แสดงลิงก์ เพราะที่อยู่ของหน้านั้นมีข้อมูลติดต่อ', 'ข้อมูลสถานที่จากระเบียนศูนย์การค้าของ CityMETER'])
    assert.ok(dictionary.exact[words], `${words} has English words`);
});

test('every outlet with a withheld link stays, with its status and its date, and its card names the site', () => {
  const held = data.rows.filter(r => r.sourceWithheld || r.statusSourceWithheld);
  assert.equal(held.length, 8);
  assert.equal(filterRows(data.rows).filter(r => held.includes(r)).length, held.filter(r => r.cohort === 'listed').length);
  for (const r of held) {
    assert.ok(r.status && /^\d{4}-\d\d-\d\d$/.test(r.checkedOn), r.id);
    const html = renderStore(buildStoreDetail(r, scope));
    assert.equal(html.split(r.sourceSite).length - 1, 1, `${r.id} names its site once`);
    assert.ok(html.includes('ไม่แสดงลิงก์ เพราะ'), r.id);
  }
});

test('a venue from a CityMETER record says so in words: no address of a service, no second id', () => {
  const c = data.centers.find(x => x.source);
  assert.equal(c.source, 'CityMETER shopping centre record');
  assert.equal(venueSource(c.source), '<span class="hint">ข้อมูลสถานที่จากระเบียนศูนย์การค้าของ CityMETER</span>');
  assert.equal(venueSource(''), '');
  const html = renderVenue(buildVenueProfile(data.rows, {mallId: c.id, centers: data.centers, geojson}));
  assert.ok(html.includes('ข้อมูลสถานที่จากระเบียนศูนย์การค้าของ CityMETER') && !html.includes(c.source));
  for (const x of data.centers) assert.ok(!('uuid' in x) && ['', 'CityMETER shopping centre record'].includes(x.source), x.id);
});
