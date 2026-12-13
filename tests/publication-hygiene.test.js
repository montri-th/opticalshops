/**
 * Publication hygiene (release 0.1.7): the research sheet stays internal. No sheet, document, deck or Drive file id may
 * stand in the tree, in a link or bare, and no spreadsheet file either; a source is named by its title, tab, export
 * date and SHA-256 (data/optical.json `meta.master`). Placeholders such as `file/d/private` in other tests are not ids.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', 'evidence', 'dist', '.handoff-stage', '.cache']);
const LINK = /(?:docs\.google\.com\/(?:spreadsheets|document|presentation)\/d\/|drive\.google\.com\/(?:file\/d\/|drive\/folders\/|open\?id=))[A-Za-z0-9_-]{20,}/;
const bareId = text => [...text.matchAll(/['"`](1[A-Za-z0-9_-]{32,43})['"`]/g)].some(m => /[A-Z]/.test(m[1]) && /[a-z]/.test(m[1]));

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}

test('no sheet, document or Drive file id and no spreadsheet file in the tree', () => {
  for (const p of files(ROOT)) {
    const rel = relative(ROOT, p);
    assert.ok(!/\.(xlsx|xls|ods)$/i.test(rel), `${rel}: no spreadsheet file`);
    if (!/\.(js|mjs|json|geojson|md|html|css|py|txt|webmanifest)$/.test(rel) || statSync(p).size > 20e6) continue;
    const text = readFileSync(p, 'utf8');
    assert.ok(!LINK.test(text), `${rel}: a link with a Google file id`);
    assert.ok(!bareId(text), `${rel}: a bare Google file id`);
  }
});

test('the patterns catch an id and pass a placeholder or a hash', () => {
  assert.ok(LINK.test(`https://docs.google.com/spreadsheets/d/1${'aB_'.repeat(14)}/edit`));
  assert.ok(!LINK.test('https://drive.google.com/file/d/private/view'));
  assert.ok(bareId(`'1${'aB_'.repeat(14)}x'`));
  assert.ok(!bareId(`'${'0f'.repeat(32)}'`));
});

test('the data names its master without a link', () => {
  const {meta} = JSON.parse(readFileSync(join(ROOT, 'data/optical.json'), 'utf8'));
  assert.equal(meta.master.url, undefined);
  for (const k of ['title', 'tab', 'exportSha256', 'exportedOn', 'rows']) assert.ok(meta.master[k], k);
});
