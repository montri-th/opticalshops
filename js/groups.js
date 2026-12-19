/**
 * กลุ่มร้านแว่น (optical-shop groups) — the second way this page divides optical shops, beside the central
 * neighbourhood registry (owner 2026-12-18 14:47: “… ลองดูว่าเราสามารถจัดเป็นกลุ่มร้านแว่นอีกรูปแบบนึงได้อย่างไรจึงเหมาะสม …”).
 *
 * The groups are built from the shops' own points and ids (scripts/build-groups.py, data/groups.geojson, DATA_METHOD.md
 * §10), never drawn by hand and never joined by name:
 *   venue     ในศูนย์การค้าและร้านค้าใหญ่ — the shops a venue id ties to one venue
 *   market    ตลาดและใจกลางเมือง — markets within 300 m of one another, with the shops within 300 m of them
 *   roadside  ริมถนน — at least 3 street shops of at least 2 operators, each within 150 m of the next
 * One shop is in one group at most. A shop with no venue id that is likely inside a mall waits for its id
 * (metadata.likelyVenue) and is in no group.
 *
 * The page swaps the area set (state.neighborhoods) and each row's `areaId` with the lens, so the map layers, labels,
 * focus, compare charts and the table read groups exactly as they read neighbourhoods.
 */
import {hasPoint} from './model.js';

export const LENSES = Object.freeze(['group', 'hood']);
export const GROUP_KINDS = Object.freeze({
  venue: {th: 'ในศูนย์การค้าและร้านค้าใหญ่', short: 'ในห้าง'},
  market: {th: 'ตลาดและใจกลางเมือง', short: 'รอบตลาด'},
  roadside: {th: 'ริมถนน', short: 'ริมถนน'},
});
/** Within this distance a market counts as near (scripts/build-groups.py REACH_M); the headline quotes it. */
export const MARKET_REACH_M = 300;

const areaIdOf = feature => feature?.properties?.id ?? feature?.id;

/** A valid groups FeatureCollection: ids, a known kind, a name and member ids on every feature. */
export function validGroups(value) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  return value.features.every(f => {
    const p = f?.properties;
    return f?.type === 'Feature' && p && typeof p.id === 'string' && p.id && GROUP_KINDS[p.kind] && typeof p.name === 'string'
      && Array.isArray(p.members) && p.members.every(id => typeof id === 'string') && Number.isFinite(p.shops)
      && (f.geometry?.type === 'Polygon' || f.geometry?.type === 'MultiPolygon');
  });
}

/**
 * Tie every row to its group and keep its registry neighbourhood. `areaId` is what js/neighborhoods.js reads; the
 * lens decides which of the two it holds (useLens). Returns the group index and the rows likely inside a venue.
 */
export function prepareGroups(rows = [], groups) {
  const member = new Map();
  const byId = new Map();
  for (const f of groups?.features || []) {
    byId.set(areaIdOf(f), f);
    for (const id of f.properties.members || []) member.set(id, areaIdOf(f));
  }
  for (const r of rows) {
    if (!Object.prototype.hasOwnProperty.call(r, 'hoodId')) r.hoodId = typeof r.areaId === 'string' ? r.areaId : null;
    r.groupId = member.get(r.id) || '';
  }
  const likelyVenue = new Set(groups?.metadata?.likelyVenue || []);
  return {byId, likelyVenue};
}

/** Point every row's `areaId` at the lens's area: its group, or its registry neighbourhood. */
export function useLens(rows = [], lens) {
  for (const r of rows) {
    if (lens === 'group') r.areaId = r.groupId || '';
    else if (r.hoodId == null) delete r.areaId;
    else r.areaId = r.hoodId;
  }
}

const kindOfRow = (row, byId) => byId.get(row.groupId)?.properties?.kind || '';

/**
 * ร้านที่ — where a shop is, for the choice ทั้งหมด · ในศูนย์การค้า · นอกศูนย์การค้า (owner 2026-12-18 16:24, VERBATIM:
 * “ควรให้เลือกดูร้านแว่น หรือ กลุ่มร้านแว่น แบบเฉพาะนอกศูนย์การค้า, เฉพาะในศูนย์การค้า หรือดูรวใกันได้ด้วย”).
 *   mall     its venue id ties it to a mall or large store (a venue group, or a venue that is not a market), or it is
 *            likely inside one without an id yet (metadata.likelyVenue)
 *   outside  every other shop: by a market, on a road, a street shop, or a listed address with no point yet
 * Every shop is one of the two, so ทั้งหมด = ในศูนย์การค้า + นอกศูนย์การค้า. A venue group holds mall shops only and a
 * market or roadside group outside shops only, so the choice narrows the groups by their kind.
 */
export const PLACES = Object.freeze({mall: 'ในศูนย์การค้า', outside: 'นอกศูนย์การค้า'});
export const PLACE_KINDS = Object.freeze({mall: ['venue'], outside: ['market', 'roadside']});

export function placeOfRow(row, byId = new Map(), likelyVenue = new Set(), centersById = new Map()) {
  if (likelyVenue.has(row.id)) return 'mall';
  const kind = kindOfRow(row, byId);
  if (kind) return kind === 'venue' ? 'mall' : 'outside';
  if (row.mallId) return centersById.get(row.mallId)?.kind === 'market' ? 'outside' : 'mall';
  return 'outside';
}

/** Set `place` on every row (after prepareGroups). */
export function assignPlaces(rows = [], byId = new Map(), likelyVenue = new Set(), centers = []) {
  const centersById = new Map(centers.map(c => [c.id, c]));
  for (const r of rows) r.place = placeOfRow(r, byId, likelyVenue, centersById);
}

/** The groups of one place: the venue groups for ในศูนย์การค้า, market and roadside groups for นอกศูนย์การค้า. */
export function groupsForPlace(groups, place) {
  const kinds = PLACE_KINDS[place];
  if (!groups || !kinds) return groups;
  return {...groups, features: groups.features.filter(f => kinds.includes(f.properties?.kind))};
}

/**
 * The first finding of the group lens, on the rows in view: the shops outside malls and how many of them stand within
 * MARKET_REACH_M of a market, then the largest market group (by shops) — the group the first view opens on.
 *   outside  rows not in a venue group and not likely inside a venue, with a place: a group, or their own point (shown,
 *            or withheld but counted — scripts/build-groups.py places it the same way)
 *   near     rows in a market group
 * Never a UI constant: it is counted again for every filter.
 */
export function summarizeGroupInsight(rows = [], groups, {byId, likelyVenue = new Set(), place = ''} = {}) {
  const index = byId || new Map((groups?.features || []).map(f => [areaIdOf(f), f]));
  const outside = rows.filter(r => {
    const kind = kindOfRow(r, index);
    if (kind === 'venue' || likelyVenue.has(r.id)) return false;
    return Boolean(kind) || (r.placed === 'own' && hasPoint(r)) || ((r.placed === 'own' || r.placed === 'approx') && Boolean(r.pointWithheld));
  });
  const near = outside.filter(r => kindOfRow(r, index) === 'market');
  const counts = new Map();
  for (const r of rows) {
    if (!r.groupId) continue;
    const c = counts.get(r.groupId) || {rows: [], brands: new Set()};
    c.rows.push(r); c.brands.add(r.brand);
    counts.set(r.groupId, c);
  }
  const ranked = [...counts.entries()].map(([id, c]) => {
    const f = index.get(id);
    return {id, name: f?.properties?.name || '', kind: f?.properties?.kind || '', pos: c.rows.length, brands: c.brands.size, rows: c.rows, feature: f};
  }).filter(a => a.feature).sort((a, b) => b.pos - a.pos || b.brands - a.brands || String(a.id).localeCompare(String(b.id)));
  const markets = ranked.filter(a => a.kind === 'market');
  // ในศูนย์การค้า: no shop is outside, so the finding is the venue with most shops.
  const top = (place === 'mall' ? ranked.filter(a => a.kind === 'venue') : markets).slice(0, 1);
  return {
    place, mall: rows.filter(r => r.place === 'mall').length, mallVenues: ranked.filter(a => a.kind === 'venue').length,
    outside: outside.length, near: near.length, share: outside.length ? (near.length / outside.length) * 100 : 0,
    areas: top, areaIds: top.map(a => a.id), brands: new Set(top.flatMap(a => a.rows.map(r => r.brand))).size,
    pos: top.reduce((n, a) => n + a.pos, 0), totalPos: rows.length,
    byKind: Object.fromEntries(Object.keys(GROUP_KINDS).map(k => [k, {groups: ranked.filter(a => a.kind === k).length, pos: ranked.filter(a => a.kind === k).reduce((n, a) => n + a.pos, 0)}])),
    likelyVenue: rows.filter(r => likelyVenue.has(r.id) && !r.groupId).length,
    ranked,
  };
}

/** Markets without an optical shop in the view: the province filter narrows them (data/market-gaps.json). */
export function gapsInScope(gaps = [], {provinceCode = ''} = {}) {
  return gaps.filter(g => !provinceCode || g.provinceCode === provinceCode);
}

/** A distance for a card: “ไกลกว่า 5 กม.” style ceilings are the caller's; null stays unknown. */
export function distanceText(m) {
  if (m == null || !Number.isFinite(m)) return '';
  if (m < 1000) return `${Math.round(m / 10) * 10} ม.`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} กม.`;
}
