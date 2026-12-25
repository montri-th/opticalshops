/**
 * จังหวัด → เขต/อำเภอ → แขวง/ตำบล in this demo, as in the newer shop demos (citymeter-shell js/shell/subareas.js).
 *
 * Pure: which district and subdistrict each outlet is in, what an open area shows, and the first finding of each view.
 * The outlines are the family's (CityMETER · Administrative Area, one province at a time); without them the page stays at
 * province level, as before.
 *
 * Where an outlet is: its own district field, when the page has one and it is an official name of a district of its
 * province (never a near spelling), else the district its point stands in. Its subdistrict is the one its point stands
 * in, when that lies in the same district; an outlet without a usable point, or with a point elsewhere, stays in its
 * district as “ไม่ระบุแขวง/ตำบล”. Nothing is placed by the name of a place or by an address.
 * What these levels count: outlets, the page's own rows under the filters. Brands are not added up here: a share of a
 * district is only true of outlets. What differs between the pages stands in js/area-rules.js.
 */
import {hasPoint, provinceByName} from './model.js';
import {brandsOf, fillOf, isPlaced, scaleOf, segmentsOf, SEGMENT_NAMES} from './area-rules.js';
import {assignSubareas} from './shell/subareas.js';

const text = v => String(v ?? '').trim();
const plain = v => text(v).replace(/^(?:อำเภอ|อ\.|เขต|A\.|Amphoe\s|Khet\s)\s*/i, '').trim();

/** The official names of a province's districts → their codes: Thai, English, and “เมือง” for the district of the capital. */
export function districtNames(districts = [], provinceTh = '') {
  const names = new Map();
  for (const d of districts) { names.set(d.name, d.code); if (d.nameEn) names.set(d.nameEn.toLowerCase(), d.code); }
  const capital = provinceTh && names.get(`เมือง${provinceTh}`);
  if (capital) for (const short of ['เมือง', 'mueang']) names.set(short, capital);
  return names;
}
/** The district an outlet states, as a code: an exact official name, or ''. */
export const statedDistrict = (row, names) => { const name = plain(row.district); return name ? names.get(name) || names.get(name.toLowerCase()) || '' : ''; };

/** Where every outlet of a province is: Map(row id → {district, sub, why}); '' for what nobody can say. */
export function placeOutlets(rows, store, province) {
  const own = rows.filter(r => provinceByName(r.province)?.code === province), names = districtNames(store.districtsOf(province), provinceByName(own[0]?.province)?.th);
  const {placeOf} = assignSubareas(own, store, {provinceOf: () => province, districtOf: r => statedDistrict(r, names), pointOf: r => (hasPoint(r) && isPlaced(r) ? [r.longitude, r.latitude] : null)});
  return new Map(own.map(r => { const p = placeOf.get(r); return [r.id, {district: p.district, sub: p.code, why: p.why}]; }));
}

/** Is an outlet in a district (4 digits) or a subdistrict (6 digits)? */
export const isIn = (row, places, code) => { const p = places.get(row.id); return Boolean(p) && (code.length === 6 ? p.sub === code : p.district === code); };
/** The outlets of an open district or subdistrict; all of them when none is open. */
export const outletsIn = (rows, places, code) => (code ? rows.filter(r => isIn(r, places, code)) : rows);

/**
 * The areas of one level under the filters: the districts of a province, or the subdistricts of the open district.
 * {level: 'D' | 'S', areas, rows, total, counts: Map(code → outlets), n(code), colorOf(code), scale, zeroCount,
 *  unplaced: {noPoint, outside, conflict}, lost, above (the open district, null for a province), province}
 * `lost`: how many of `total` stand in no area of this level, so the areas plus `lost` are the figure of what is divided.
 */
export function buildLevel(rows, {store, places, province, district = ''} = {}) {
  const above = district ? store.find(district) : null, areas = above ? above.units : store.districtsOf(province);
  if (!areas.length) return null;
  const members = outletsIn(rows, places, district), counts = new Map(areas.map(a => [a.code, 0])), unplaced = {noPoint: 0, outside: 0, conflict: 0};
  for (const r of members) {
    const p = places.get(r.id) || {why: 'no_point'}, code = above ? p.sub : p.district;
    if (counts.has(code)) counts.set(code, counts.get(code) + 1);
    else unplaced[p.why === 'conflict' ? 'conflict' : p.why === 'outside' ? 'outside' : 'noPoint']++;
  }
  const scale = scaleOf([...counts.values()]), n = code => counts.get(code) || 0;
  return {level: above ? 'S' : 'D', areas, rows: members, total: members.length, counts, n, colorOf: code => fillOf(n(code), scale), scale, zeroCount: [...counts.values()].filter(v => !v).length,
    unplaced, lost: unplaced.noPoint + unplaced.outside + unplaced.conflict, above, province};
}

/** The fewest leading areas (at most three) that hold at least half of `total`, never cut inside a tie; none when more than three share the top number. */
export function leadingAreas(groups, total) {
  const sorted = [...groups].sort((a, b) => b.n - a.n || String(a.name).localeCompare(String(b.name), 'th') || String(a.id).localeCompare(String(b.id)));
  let best = [];
  for (let k = 1; k <= Math.min(3, sorted.length); k++) {
    if (k < sorted.length && sorted[k - 1].n === sorted[k].n) continue;
    best = sorted.slice(0, k);
    if (best.reduce((sum, g) => sum + g.n, 0) * 2 >= total) break;
  }
  return best;
}

/** Fewer outlets than this: the fraction says it, a percentage would only look more exact. */
export const SHARE_MIN = 10;
/**
 * First finding of a level: where its outlets gather. {kind, n, total, share, areas: [{area, n}], held (areas with an outlet), of}
 *   none · lost (no outlet has an area) · lead (at most three areas that hold most, never cut inside a tie) · spread (too
 *   many areas share the top number)
 */
export function levelFinding(level) {
  const held = level.areas.filter(a => level.n(a.code) > 0), base = {total: level.total, held: held.length, of: level.areas.length};
  if (!level.total) return {...base, kind: 'none', n: 0, areas: []};
  if (!held.length) return {...base, kind: 'lost', n: level.lost, areas: []};
  const lead = leadingAreas(held.map(a => ({id: a.code, name: a.name, n: level.n(a.code), area: a})), level.total), n = lead.reduce((sum, g) => sum + g.n, 0);
  if (!lead.length) return {...base, kind: 'spread', n: level.total - level.lost, most: Math.max(...held.map(a => level.n(a.code))), areas: []};
  return {...base, kind: 'lead', n, share: (n / level.total) * 100, areas: lead.map(g => ({area: g.area, n: g.n}))};
}

/** Brands of some outlets, the most outlets first: [{brand, n}]. */
export function brandMix(rows) {
  const by = new Map();
  for (const r of rows) for (const brand of brandsOf(r)) by.set(brand, (by.get(brand) || 0) + 1);
  return [...by].map(([brand, n]) => ({brand, n})).sort((a, b) => b.n - a.n || a.brand.localeCompare(b.brand, 'th'));
}

/**
 * Everything the panel says of an open district or subdistrict. `rows`: the outlets under the filters of the whole
 * province; `level`: the level inside the open district; `overProvince`: the level of its province.
 */
export function buildAreaProfile({area, rows, places, level, overProvince}) {
  if (!area) return null;
  const members = outletsIn(rows, places, area.code), sub = area.level === 'S', base = sub ? level : overProvince;
  const order = [...base.areas].sort((a, b) => base.n(b.code) - base.n(a.code)), n = members.length, mix = brandMix(members);
  const segments = Object.entries(SEGMENT_NAMES).map(([id, name], i) => { const rs = members.filter(r => segmentsOf(r).includes(id)); return {id, name, index: i + 1, brands: brandMix(rs).length, pos: rs.length}; }).filter(s => s.pos).sort((a, b) => b.pos - a.pos);
  return {
    area, above: sub ? level.above : null, province: area.province, members, n, total: base.total, share: base.total ? (n / base.total) * 100 : 0,
    rank: n ? order.findIndex(a => base.n(a.code) === n) + 1 : 0, tied: n ? order.filter(a => base.n(a.code) === n).length > 1 : false, of: base.areas.length, lost: base.lost,
    brands: mix, topBrands: leadingAreas(mix.map(b => ({id: b.brand, name: b.brand, n: b.n})), n), segments, finding: sub ? null : levelFinding(level), level: sub ? null : level,
  };
}
