import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFilterChips} from '../js/panel.js';

test('the chip of a brand\u2019s company stands beside the groups of shops this page has, never in their place', () => {
  const labels = {brand: {x: 'แบรนด์ตัวอย่าง'}, cohort: {}, channel: {}, province: {}, neighborhood: {}, group: {g1: 'ตลาดเอ'}};
  const html = renderFilterChips({brand: 'x', group: 'g1'}, {...labels, parent: 'บริษัท ตัวอย่าง'});
  assert.match(html, /ทั้งกลุ่ม บริษัท ตัวอย่าง/); assert.match(html, /ตลาดเอ/); assert.doesNotMatch(html, /\[object/);
  assert.doesNotMatch(renderFilterChips({}, labels), /ทั้งกลุ่ม/);
});
