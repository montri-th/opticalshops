// Links of the groups this page made for itself until 0.2.18 still open the page, at the neighbourhood that stands there now (0.3.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fromOldGroup} from '../js/old-groups.js';

const TABLE = JSON.parse(readFileSync(new URL('../data/old-groups.json', import.meta.url), 'utf8'));
const windowAt = search => { const win = {location: {search, pathname: '/opticalshops/', hash: ''}, history: {state: null, replaceState(s, t, url) { win.url = url; }}}; return win; };
const read = path => path === 'data/old-groups.json' ? Promise.resolve(TABLE) : Promise.reject(new Error(path));

test('the table holds the middle of every old group as eight letters, and nothing else', () => {
  const rows = Object.entries(TABLE);
  assert.equal(rows.length, 1183);
  for (const [id, at] of rows) { assert.match(id, /^[0-9A-F]{10}$/); assert.match(at, /^[0-9bcdefghjkmnpqrstuvwxyz]{8}$/); }
});

test('an address of a group opens the neighbourhood that stands there; the rest of the address stays', async () => {
  const [id, at] = Object.entries(TABLE)[0], win = windowAt(`?at=BKK&f.group=OPC-TH-${id}&f.where=mall&lens=group`);
  assert.equal(await fromOldGroup(read, win), true);
  assert.equal(win.url, `/opticalshops/?at=BKK&z=Z${at}`);
});

test('the switches of the old page leave the address, and an unknown group opens the page as it is', async () => {
  const a = windowAt('?lens=hood&f.neighborhood=CMN-TH-0001');
  assert.equal(await fromOldGroup(read, a), false);
  assert.equal(a.url, '/opticalshops/?f.neighborhood=CMN-TH-0001');
  const b = windowAt('?f.group=OPC-TH-0000000000&gap=OPM-TH-1111111111');
  assert.equal(await fromOldGroup(read, b), false);
  assert.equal(b.url, '/opticalshops/');
});

test('an address of today is left alone and the table is not read', async () => {
  const win = windowAt('?at=BKK/D/1039');
  assert.equal(await fromOldGroup(() => { throw new Error('read'); }, win), false);
  assert.equal(win.url, undefined);
});
