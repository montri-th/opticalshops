/**
 * The panel of จังหวัด → เขต/อำเภอ → แขวง/ตำบล (js/area-level.js): the first finding of a level, its ranked list and the view
 * of an open district or subdistrict, as HTML strings. Pure: no DOM access, no map.
 *
 * Written in the page's language (`lang`): the names come in both languages from the outlines' own file (citymeter-shell
 * js/shell/subareas.js), so these sentences never go through a dictionary. The unit is the page's own: สาขา, an outlet.
 */
import {provinceByCode} from './model.js';
import {SHARE_MIN, levelFinding} from './area-level.js';
import {labelOf, nameOf, SEGMENT_TITLE} from './area-rules.js';
import {esc, heading, metricTile, segmentBars} from './panel.js';
import {brandLogoMarkup} from './brand-logos.js';
import {getVenueLogo, venueLogoMarkup} from './venue-logos.js';
import {areaName, boundaryText, levelWord, shareText, subareaHead, subareaListHtml} from './shell/subareas.js';

const FORMAT = {th: new Intl.NumberFormat('th-TH', {maximumFractionDigits: 0}), en: new Intl.NumberFormat('en-US', {maximumFractionDigits: 0})};
const isEn = lang => lang === 'en';
const count = (n, lang) => FORMAT[isEn(lang) ? 'en' : 'th'].format(n);
const many = (n, one, more = `${one}s`) => (n === 1 ? one : more);
/** The unit of these levels in the page's language. */
export const unitWord = (lang, n = 2) => (isEn(lang) ? many(n, 'outlet') : 'สาขา');
const provinceName = (code, lang) => { const p = provinceByCode(code); return p ? (isEn(lang) ? p.en : p.th) : ''; };
/** The area a level divides: its open district, else the province. */
const placeName = (level, lang) => (level.above ? areaName(level.above, lang) : provinceName(level.province, lang));

/**
 * The first finding of a level in words: {number, text, under, areas}. `number` opens the line (“42%”, “6 จาก 8”), '' when
 * the sentence needs none; `areas` are named under it. Under SHARE_MIN outlets the fraction stands for the percentage.
 */
export function levelWords(level, lang = 'th') {
  const f = levelFinding(level), en = isEn(lang), place = placeName(level, lang), k = f.areas.length, unit = 'สาขา', below = levelWord(level.level, level.province, lang);
  const areas = n => (en ? many(n, below) : below), units = n => unitWord(lang, n), c = n => count(n, lang);
  if (f.kind === 'none') return {number: '', text: en ? `No outlets in ${place} under this filter` : `ไม่พบ${unit}ใน${place}ตามตัวกรองนี้`, under: '', areas: []};
  if (f.kind === 'lost') return {number: c(f.n), text: en ? `${units(f.n)} in ${place} without a known ${below}` : `${unit}ใน${place}ยังไม่ระบุ${below}`, under: '', areas: []};
  if (f.kind === 'spread') return {number: c(f.n), text: en ? `${units(f.n)} in ${place} are spread over ${c(f.held)} ${areas(f.held)}` : `${unit}ใน${place}กระจายอยู่ใน ${c(f.held)} ${below}`,
    under: en ? `At most ${c(f.most)} ${units(f.most)} in one ${below}` : `มากที่สุด${below}ละ ${c(f.most)} ${unit}`, areas: []};
  const named = f.areas.map(({area, n}) => ({code: area.code, name: areaName(area, lang), short: en ? areaName(area, lang) : area.name, thai: en && !area.nameEn, n}));
  if (f.n === f.total) return {number: c(f.total), text: en ? `${units(f.total)} in ${place}, ${f.total === 1 ? '' : 'all '}in ${k === 1 ? `one ${below}` : `${c(k)} ${areas(k)}`}` : `${unit}ใน${place}${f.total === 1 ? '' : 'ทั้งหมด'}อยู่ใน${k === 1 ? `${below}เดียว` : ` ${c(k)} ${below}`}`, under: '', areas: named};
  if (f.total < SHARE_MIN) return {number: en ? `${c(f.n)} of ${c(f.total)}` : `${c(f.n)} จาก ${c(f.total)}`, text: en ? `${units(f.total)} in ${place} are in ${k === 1 ? `one ${below}` : `${c(k)} ${areas(k)}`}` : `${unit}ใน${place}อยู่ใน${k === 1 ? `${below}เดียว` : ` ${c(k)} ${below}`}`, under: '', areas: named};
  return {number: shareText(f.n, f.total, lang), text: en ? `of the outlets found in ${place} are in ${k === 1 ? `one ${below}` : `these ${c(k)} ${areas(k)}`}` : `ของ${unit}ที่พบใน${place}อยู่ใน${k === 1 ? `${below}เดียว` : ` ${c(k)} ${below}นี้`}`,
    under: en ? `${c(f.n)} of ${c(f.total)} ${units(f.total)}` : `${c(f.n)} จาก ${c(f.total)} ${unit}`, areas: named};
}

const areaButton = (a, action) => `<button type="button" class="link-button" data-action="${action}" data-id="${esc(a.code)}"${a.thai ? ' lang="th"' : ''}>${esc(a.short)}</button> <strong class="data-number">`;
const findingHead = lang => `<section class="aha" aria-label="${isEn(lang) ? 'Finding' : 'ข้อค้นพบ'}"><p class="eyebrow">${isEn(lang) ? 'First finding' : 'ข้อค้นพบแรก'}</p>`;
const headline = w => `<h2>${w.number ? `<span class="aha-number data-number">${esc(w.number)}</span>` : ''}<span class="aha-headline">${esc(w.text)}</span></h2>`;
/** The finding of a level as the panel's first block. `actions`: buttons under it. */
export function levelFindingHtml(level, {lang = 'th', actions = ''} = {}) {
  const w = levelWords(level, lang), action = level.level === 'S' ? 'select-subarea' : 'select-district';
  return `${findingHead(lang)}${headline(w)}
      ${w.areas.length || w.under ? `<p class="aha-copy">${w.areas.map(a => `${areaButton(a, action)}${count(a.n, lang)}</strong>`).join(' · ')}${w.areas.length && w.under ? '<br>' : ''}${esc(w.under)}</p>` : ''}
      ${actions ? `<div class="aha-actions">${actions}</div>` : ''}</section>`;
}
/** The same finding for the card on the map: a heading and one line. */
export function levelCardHtml(level, lang = 'th') {
  const w = levelWords(level, lang);
  return `<h2>${esc([w.number, w.text].filter(Boolean).join(' '))}</h2><p>${w.areas.length ? w.areas.map(a => `<span${a.thai ? ' lang="th"' : ''}>${esc(a.short)}</span> <span class="data-number">${count(a.n, lang)}</span>`).join(' · ') : esc(w.under)}</p>`;
}
/** While the outlines of a province are on their way: the place of the finding, without a number. */
export function levelLoadingHtml(province, lang = 'th') {
  return `<section class="aha" aria-busy="true"><p class="eyebrow">${isEn(lang) ? 'First finding' : 'ข้อค้นพบแรก'}</p><p class="aha-copy">${isEn(lang) ? `Reading the districts of ${esc(provinceName(province, lang))}` : `กำลังอ่านขอบเขต${levelWord('D', province)}ของ${esc(provinceName(province, lang))}`}</p></section>`;
}

/** The outlines a level is counted in, for the page's provenance line. */
export const levelBoundary = (level, lang = 'th') => (isEn(lang) ? `${levelWord(level.level, '', 'en').replace(/^./, c => c.toUpperCase())} outlines: CityMETER` : `ขอบเขต${levelWord(level.level, level.province)}: CityMETER`);

/** The ranked list of a level (the districts of the province, or the subdistricts of the open district), as in the sister demos: outlets, their share and how many per square kilometre. */
export const levelListHtml = (level, {lang = 'th', selected = ''} = {}) => subareaListHtml({areas: level.areas, countOf: level.n, total: level.total, unplaced: level.unplaced, colorOf: level.colorOf, unit: unitWord(lang), lang,
  action: level.level === 'S' ? 'select-subarea' : 'select-district', selected, id: level.level === 'S' ? 'subdistricts' : 'districts',
  title: isEn(lang) ? `${levelWord(level.level, '', 'en').replace(/^./, c => c.toUpperCase())}s of ${placeName(level, lang)}` : `${levelWord(level.level, level.province)}ใน${placeName(level, lang)}`});

/** The key of the map while a level is on it: {name, title, unit}. */
export const levelKey = (level, lang = 'th') => {
  const word = levelWord(level.level, level.province, lang);
  return {unit: word, name: isEn(lang) ? `${word.replace(/^./, c => c.toUpperCase())}s · outlets` : `${word} · จำนวนสาขา`,
    title: isEn(lang) ? `Outlets per ${word} of ${placeName(level, lang)} · darker = more` : `สาขาต่อ${word}ใน${placeName(level, lang)} · สีเข้ม = มาก`,
    unknown: level.lost && level.zeroCount ? `<span class="legend-step ramp-zero" title="${esc(isEn(lang) ? `No outlet placed there yet, and ${count(level.lost, lang)} have no known ${word}` : `ยังไม่พบสาขาที่นี่ และยังมี ${count(level.lost, lang)} สาขาที่ระบุ${word}ไม่ได้`)}"><i class="legend-unknown" aria-hidden="true"></i>${isEn(lang) ? 'not known' : 'ยังไม่ทราบ'}</span>` : ''};
};

/* ---------- an open district or subdistrict ---------- */

/** What an open subdistrict says first: its share of the district and its rank there. */
export function subareaWords(p, lang = 'th') {
  const en = isEn(lang), word = levelWord('S', p.province, lang), c = n => count(n, lang), district = areaName(p.above, lang), unit = 'สาขา';
  if (!p.n) return {number: '', text: p.lost ? (en ? `No outlets placed in this ${word} yet` : `ยังไม่พบ${unit}ที่ระบุ${word}นี้ได้`) : en ? `No outlets in this ${word} under this filter` : `ไม่พบ${unit}ใน${word}นี้ตามตัวกรอง`,
    under: p.lost ? (en ? `${c(p.lost)} ${unitWord(lang, p.lost)} of ${district} ${many(p.lost, 'has', 'have')} no known ${word}` : `อีก ${c(p.lost)} ${unit}ของ${district}ยังไม่ระบุ${word}`) : ''};
  const rank = p.of > 1 ? (en ? `${p.tied ? 'joint ' : ''}rank ${c(p.rank)} of ${c(p.of)} ${many(p.of, word)}` : `${p.tied ? 'ร่วมอันดับ' : 'อันดับ'} ${c(p.rank)} จาก ${c(p.of)} ${word}`) : '';
  if (p.total < SHARE_MIN) return {number: en ? `${c(p.n)} of ${c(p.total)}` : `${c(p.n)} จาก ${c(p.total)}`, text: en ? `${unitWord(lang, p.total)} in ${district} ${many(p.total, 'is', 'are')} in this ${word}` : `${unit}ใน${district}อยู่ใน${word}นี้`, under: rank};
  return {number: shareText(p.n, p.total, lang), text: en ? `of the outlets found in ${district} are in this ${word}` : `ของ${unit}ที่พบใน${district}อยู่ใน${word}นี้`, under: [`${c(p.n)} ${en ? 'of' : 'จาก'} ${c(p.total)} ${unitWord(lang, p.total)}`, rank].filter(Boolean).join(' · ')};
}
/** The brands that lead an area, at most three and never cut inside a tie; '' when they say nothing (one brand, or a brand each). */
export function topBrandWords(p, lang = 'th') {
  if (p.brands.length < 2 || !p.topBrands.length || p.topBrands[0].n < 2) return '';
  return `${isEn(lang) ? 'Most outlets:' : 'แบรนด์ที่มีสาขามากที่สุด:'} ${p.topBrands.map(b => `${b.name} ${count(b.n, lang)}`).join(' · ')}`;
}
/** The card on the map of an open area. */
export function areaCardHtml(p, lang = 'th') {
  if (p.level) return levelCardHtml(p.level, lang);
  const w = subareaWords(p, lang);
  return `<h2>${esc([w.number, w.text].filter(Boolean).join(' '))}</h2><p>${esc(topBrandWords(p, lang) || w.under)}</p>`;
}

const BRANDS_SHOWN = 12, ROWS_SHOWN = 12, VENUES_SHOWN = 8;
/**
 * The view of an open district or subdistrict. `profile`: js/area-level.js buildAreaProfile; `venues`: its malls and other
 * places (js/profile-model.js rankVenues); `hoods`: the page's neighbourhoods its outlets stand in ([{id, name, n}]);
 * `foot`: the data part of the provenance line (HTML of the page's own).
 */
export function renderArea({profile: p, lang = 'th', venues = [], hoods = [], foot = ''}) {
  if (!p) return '';
  const en = isEn(lang), {area} = p, sub = area.level === 'S', word = levelWord(area.level, p.province, lang), c = n => count(n, lang), units = n => unitWord(lang, n), province = provinceName(p.province, lang);
  const section = (kind, title, side, body) => `<section class="panel-section"><div class="section-heading">${heading(kind, title)}${side ? `<span class="hint">${side}</span>` : ''}</div>${body}</section>`;
  const words = sub ? subareaWords(p, lang) : null, top = sub ? topBrandWords(p, lang) : '';
  const finding = sub ? `${findingHead(lang)}${headline(words)}${words.under ? `<p class="aha-copy">${esc(words.under)}</p>` : ''}${top ? `<p class="aha-secondary">${esc(top)}</p>` : ''}</section>` : levelFindingHtml(p.level, {lang});
  const metrics = p.n ? `<div class="metrics compact">${metricTile(p.brands.length, en ? many(p.brands.length, 'brand') : 'แบรนด์', 'brand')}${metricTile(venues.length, en ? many(venues.length, 'venue') : 'สถานที่', 'venue')}${sub ? '' : metricTile(p.finding.held, en ? `${many(p.finding.held, 'subdistrict')} with outlets` : `${levelWord('S', p.province)}ที่มีสาขา`, 'area')}</div>` : '';
  const brands = p.brands.length ? section('brand', en ? `Brands in this ${word}` : `แบรนด์ใน${word}นี้`, `${c(p.brands.length)} ${en ? many(p.brands.length, 'brand') : 'แบรนด์'}`,
    `<ul class="area-brands">${p.brands.slice(0, BRANDS_SHOWN).map(b => `<li><button type="button" class="area-brand" data-action="search-brand" data-value="${esc(b.brand)}" aria-label="${esc(`${b.brand} ${c(b.n)} ${units(b.n)}, ${shareText(b.n, p.n, lang)}`)}">${brandLogoMarkup(b.brand)}<span class="area-brand-name">${esc(b.brand)}<small>${esc(shareText(b.n, p.n, lang))} ${en ? `of this ${word}` : `ของ${word}นี้`}</small></span><span class="data-number">${c(b.n)}</span></button></li>`).join('')}</ul>
      ${p.brands.length > BRANDS_SHOWN ? `<p class="hint">${en ? `+ ${c(p.brands.length - BRANDS_SHOWN)} more brands` : `+ อีก ${c(p.brands.length - BRANDS_SHOWN)} แบรนด์`}</p>` : ''}`) : '';
  const segments = p.segments.length > 1 ? section('segment', en ? SEGMENT_TITLE.en : SEGMENT_TITLE.th, en ? 'brands / outlets' : 'แบรนด์ / สาขา', segmentBars(p.segments)) : '';
  const places = venues.length ? section('venue', en ? `Venues in this ${word}` : `สถานที่ใน${word}นี้`, `${c(venues.length)} ${en ? many(venues.length, 'place') : 'แห่ง'}`,
    `<ul class="venue-list">${venues.slice(0, VENUES_SHOWN).map(v => { const logo = getVenueLogo({mallId: v.mallId, venue: v.venue}); return `<li><button type="button" class="venue-row${logo ? ' has-logo' : ''}" data-action="select-venue" data-id="${esc(v.mallId)}" data-value="${esc(v.venue)}" aria-label="${esc(v.name)} ${c(v.pos)} ${units(v.pos)}">${venueLogoMarkup({mallId: v.mallId, venue: v.venue}, {size: 'sm'})}<span class="venue-name">${esc(v.name)}</span><span class="venue-count data-number">${c(v.pos)}<small>${units(v.pos)}</small></span></button></li>`; }).join('')}</ul>
      ${venues.length > VENUES_SHOWN ? `<p class="hint">${en ? `+ ${c(venues.length - VENUES_SHOWN)} more in the table` : `+ อีก ${c(venues.length - VENUES_SHOWN)} แห่งในตาราง`}</p>` : ''}`) : '';
  const near = hoods.length ? section('area', en ? `Neighbourhoods in this ${word}` : `ย่านใน${word}นี้`, `${c(hoods.length)} ${en ? many(hoods.length, 'neighbourhood') : 'ย่าน'}`,
    `<p class="subtle">${hoods.slice(0, 8).map(h => `<button type="button" class="link-button" data-action="select-area" data-id="${esc(h.id)}">${esc(h.name)}</button> <span class="data-number">${c(h.n)}</span>`).join(' · ')}${hoods.length > 8 ? ` · ${en ? `${c(hoods.length - 8)} more` : `อีก ${c(hoods.length - 8)} ย่าน`}` : ''}</p>`) : '';
  const rows = p.n ? section('store', en ? `Outlets in this ${word}` : `สาขาใน${word}นี้`, c(p.n),
    `<ul class="outlet-list">${p.members.slice(0, ROWS_SHOWN).map(r => `<li><button type="button" class="brand-row" data-action="select-store" data-id="${esc(r.id)}">${brandLogoMarkup(r.brand)}<span><strong>${esc(labelOf(r))}</strong><br><span class="small muted">${esc(nameOf(r))}</span></span></button></li>`).join('')}</ul><div class="detail-actions"><button type="button" class="btn" data-action="open-table">${p.n > ROWS_SHOWN ? (en ? `See all ${c(p.n)} in the table` : `ดูทั้ง ${c(p.n)} สาขาในตาราง`) : en ? 'Open the table' : 'ดูในตาราง'}</button></div>`) : '';
  return `<section class="detail-head"><button type="button" class="btn quiet back" data-action="back">${en ? 'Back' : 'กลับ'}</button>
      ${subareaHead({area, district: p.above, provinceName: province, n: p.n, total: p.total, unit: units(p.n), lang, rank: p.of > 1 ? p.rank : 0, of: p.of})}</section>
    ${finding}${metrics}${sub ? '' : levelListHtml(p.level, {lang})}${brands}${segments}${places}${near}${rows}
    <p class="hint panel-foot"><span>${esc(boundaryText(area, {district: p.above, provinceName: province, lang}))}</span>${foot ? ` · <span>${foot}</span>` : ''}</p>`;
}
