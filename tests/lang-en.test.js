// The English page's words for groups (0.2.3). A roadside group is named “ริมถนน <district>”; before 0.2.3 a pattern for that
// name also caught the list's subtitle “ริมถนน · <province>” and the map label “ริมถนน <district>: …”, so the English page
// showed “On the road, · กรุงเทพมหานคร” and Thai screen-reader names, and __citymeterI18n.missing stayed empty.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerDictionary, registerNames, translate} from '../js/shell/i18n.js';
import OPTICAL_EN from '../js/lang-en.js';
import {roadsideNamePairs} from '../js/lang.js';
import {districtLabel} from '../js/model.js';

const THAI = /[\u0E00-\u0E7F]/;
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const groups = read('../data/groups.geojson').features.map(f => f.properties);
registerDictionary(OPTICAL_EN);
registerNames(read('../data/provinces.geojson').features.map(f => [f.properties.name, f.properties.nameEn]).filter(([th, en]) => th && en));
const pairs = roadsideNamePairs(groups);
registerNames(pairs);

test('every roadside group has an English name built from its official district (0.2.3)', () => {
  const road = groups.filter(g => g.kind === 'roadside');
  assert.ok(road.length > 0, 'the release has roadside groups');
  assert.equal(pairs.length, road.length, 'each roadside group carries its district in English');
  for (const [th, en] of pairs) {
    assert.match(th, /^ริมถนน \S/);
    assert.match(en, /^On the road, [A-Z]/);
    assert.doesNotMatch(en, THAI);
    assert.equal(translate(th), en);
  }
  assert.deepEqual(roadsideNamePairs([{kind: 'roadside', name: 'ริมถนน ทดลอง', districtEn: 'ทดลอง'}]), [], 'a district with no English gives no name');
  assert.deepEqual(roadsideNamePairs([{kind: 'market', name: 'ริมถนน ทดลอง', districtEn: 'Test'}]), [], 'only roadside groups');
});

test('the list subtitle, the map label and the chart rows that name a roadside group read English (0.2.3)', () => {
  const [th, en] = pairs[0];
  const cases = [
    ['ริมถนน · กรุงเทพมหานคร', 'On roads · Bangkok'],
    ['ริมถนน · อันดับ 3 จาก 989', 'On roads · rank 3 of 989'],
    [`${th}: 5 สาขา, 5 แบรนด์ กดเพื่อสำรวจกลุ่ม`, `${en}: 5 outlets, 5 brands. Select to explore the group`],
    [`${th} · 5 สาขา · 5 แบรนด์`, `${en} · 5 outlets · 5 brands`],
    [`อันดับ 3 ${th}: 5 สาขา, 5 แบรนด์ กดเพื่อดูกลุ่มนี้`, `Rank 3, ${en}: 5 outlets, 5 brands. Select to see this group`],
    ['ในห้าง · กรุงเทพมหานคร', 'In malls · Bangkok'],
  ];
  for (const [thai, english] of cases) assert.equal(translate(thai), english, thai);
  assert.equal(translate('ริมถนน ตำบลที่ไม่มี'), null, 'an unknown district leaves the whole name Thai, so the page reports it as missing');
});

test('the words of the 0.2.4 count rule and withheld points read English', async () => {
  const {describeStatus, describeGeometry} = await import('../js/profile-model.js');
  const texts = [
    describeStatus({status: 'source_listed_not_field_verified', cohort: 'listed', evidence: 'official_source_listed', identity: 'candidate_identity_review'}).detail,
    describeStatus({cohort: 'review', review: 'same_site'}).detail,
    describeStatus({cohort: 'review', review: 'historical'}).detail,
    ...['approximate', 'rights'].flatMap(w => { const g = describeGeometry({pointWithheld: w, placed: w === 'approximate' ? 'approx' : 'own'}); return [g.label, g.note]; }),
  ];
  for (const text of texts) assert.ok(!THAI.test(translate(text)), `${text} → ${translate(text)}`);
});

test('a listing in Bangkok names a “เขต”, elsewhere an “อ.”, and the English page keeps the district and turns the province English (0.2.8)', () => {
  assert.equal(districtLabel({district: 'บางรัก', province: 'Bangkok'}), 'เขตบางรัก');
  assert.equal(districtLabel({district: 'เมืองกำแพงเพชร', province: 'Kamphaeng Phet'}), 'อ.เมืองกำแพงเพชร');
  assert.equal(districtLabel({district: 'อำเภอบางปะอิน', province: 'Phra Nakhon Si Ayutthaya'}), 'อ.บางปะอิน');
  assert.equal(districtLabel({district: '', province: 'Bangkok'}), '');
  assert.equal(translate('อ.เมืองกำแพงเพชร · กำแพงเพชร'), 'อ.เมืองกำแพงเพชร · Kamphaeng Phet');
  assert.equal(translate('เขตบางรัก · กรุงเทพมหานคร'), 'เขตบางรัก · Bangkok');
});
