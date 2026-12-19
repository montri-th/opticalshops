// No readable coordinates in the published data (owner 2026-12-18 16:24; 0.2.2): data/optical.json packs its points
// (`opc-points/1`, scripts/point_codec.py) and the page decodes them in memory only (js/point-codec.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodePoints, unpackPoints, POINT_CODEC} from '../js/point-codec.js';

const text = readFileSync(new URL('../data/optical.json', import.meta.url), 'utf8');
const raw = JSON.parse(text);

test('the decoder reads what scripts/point_codec.py wrote (a fixed fixture)', () => {
  const meta = {dataset: 'fixture', asOf: '2026-12-18', records: 3};
  assert.deepEqual(decodePoints('fJ9yQOM0GGBlg//ewEv3DqLUJYpf', meta, 4), [[13.756331, 100.501765], null, [18.788343, 98.9853], [6.4255, 101.8231]]);
  assert.throws(() => decodePoints('fJ9yQOM0GGBlg//ewEv3DqLUJYpf', meta, 5));
});

test('the published file carries no latitude, longitude or point source link', () => {
  assert.equal(raw.meta.points.codec, POINT_CODEC);
  assert.equal(typeof raw.points, 'string');
  assert.equal(raw.meta.points.count, raw.rows.length + raw.centers.length);
  for (const x of [...raw.rows, ...raw.centers]) {
    assert.ok(!('latitude' in x) && !('longitude' in x), `${x.id} has a coordinate field`);
    assert.ok(!('coordinateSource' in x), `${x.id} publishes its point source link`);
  }
  assert.doesNotMatch(text, /"(?:latitude|longitude|lat|lng|lon)"\s*:/);
  assert.doesNotMatch(text, /(?<![\d.])(?:[5-9]|1\d|20)\.\d{4,}\s*,\s*(?:9[7-9]|10[0-6])\.\d{4,}/, 'a coordinate pair in some text');
});

test('the decoded points are the placed rows and venues, all inside Thailand', () => {
  const data = unpackPoints(JSON.parse(text));
  const listed = data.rows.filter(r => r.cohort === 'listed');
  const withheldListed = listed.filter(r => r.pointWithheld).length;
  assert.equal(listed.filter(r => r.latitude != null).length, data.meta.listedPlaced - withheldListed);
  for (const r of data.rows) assert.equal(r.latitude != null, Boolean(r.placed) && !r.pointWithheld, `${r.id}: a point exactly when the row is placed and not withheld`);
  // Display apart from counting (master 2026-12-19): a withheld point is counted (placed, neighbourhood, group) but never published.
  assert.deepEqual(Object.keys(data.meta.withheldPoints).sort(), ['approximate'], 'the one point held for rights was cleared by the owner (2026-12-19 14:48)');
  for (const r of data.rows.filter(x => x.pointWithheld)) assert.equal(r.longitude, null, `${r.id} withheld`);
  for (const x of [...data.rows, ...data.centers]) {
    if (x.latitude == null) continue;
    assert.ok(x.latitude > 5 && x.latitude < 21 && x.longitude > 97 && x.longitude < 106, `${x.id} outside Thailand`);
  }
  assert.ok(data.centers.every(c => Number.isFinite(c.latitude)), 'every venue keeps its point');
});
