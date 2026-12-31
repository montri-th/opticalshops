// The English page's words that a pattern or a unit builds: the count rule, withheld points, a district beside its province.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerDictionary, registerNames, translate} from '../js/shell/i18n.js';
import OPTICAL_EN from '../js/lang-en.js';
import {districtLabel} from '../js/model.js';

const THAI = /[\u0E00-\u0E7F]/;
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
registerDictionary(OPTICAL_EN);
registerNames(read('../data/provinces.geojson').features.map(f => [f.properties.name, f.properties.nameEn]).filter(([th, en]) => th && en));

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

test('the neighbourhoods in view and the matrix read English; the words of the page\u2019s old groups are gone (0.3.0)', () => {
  assert.equal(translate('กำลังสำรวจ 3 ย่าน'), 'Exploring 3 neighbourhoods');
  assert.equal(translate('8/391 ย่าน × 6/6 ประเภทร้าน · ตัวเลข = แบรนด์ · สีเข้ม = มากกว่า'), '8/391 neighbourhoods × 6/6 shop types · number = brands · darker = more');
  const page = ['index.html', 'js/app.js', 'js/panel.js', 'js/charts.js', 'js/map-layers.js', 'js/navigation.js', 'js/find.js', 'js/lang.js', 'js/lang-en.js'].map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')).join('\n');
  for (const word of ['กลุ่มร้านแว่น', 'แบ่งร้านตาม', 'ตลาดที่ยังไม่มีร้านแว่น', 'groups.geojson', 'market-gaps', 'data-lens']) assert.ok(!page.includes(word), word);
});
