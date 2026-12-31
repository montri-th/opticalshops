import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFilterChips} from '../js/panel.js';

test('the chip of a brand\u2019s company stands beside the filters of the page, never in their place', () => {
  const labels = {brand: {x: 'แบรนด์ตัวอย่าง'}, cohort: {}, channel: {}, province: {}, neighborhood: {n1: 'ย่านเอ'}};
  const html = renderFilterChips({brand: 'x', neighborhood: 'n1'}, {...labels, parent: 'บริษัท ตัวอย่าง'});
  assert.match(html, /ทั้งกลุ่ม บริษัท ตัวอย่าง/); assert.match(html, /ย่านเอ/); assert.doesNotMatch(html, /\[object/);
  assert.doesNotMatch(renderFilterChips({}, labels), /ทั้งกลุ่ม/);
});
