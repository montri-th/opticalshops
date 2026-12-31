/**
 * Panel views of the กลุ่มร้านแว่น lens (js/groups.js): the overview with its first finding, one group, one market
 * without an optical shop. Pure HTML strings like js/panel.js, with the same delegated actions:
 *   select-area · select-store · select-venue · select-gap · open-hood · back · explore-top · clear-focus · open-charts
 *   · open-table · clear-filter · select-province
 * Units: สาขา = one outlet record of the research master; กลุ่ม = one group of data/groups.geojson; ตลาด = a market of
 * the CityMETER retail venue registry. Distances are straight lines between points. Missing is never zero.
 */
import {GROUP_KINDS, MARKET_REACH_M} from './groups.js';
import {esc, num, metricTile, heading, link, segmentBars} from './panel.js';
import {brandLogoMarkup} from './brand-logos.js';
import {provinceByName, provinceByCode} from './model.js';

/** The same venue (a market or a mall) in CityMETER · Shopping Center, by its 01_VENUES id. */
const SHOPPING_CENTER = 'https://montri-th.github.io/shoppingcenter/';
const methodLink = label => `<a class="source-link" href="DATA_METHOD.md" target="_blank" rel="noopener">${esc(label)}</a>`;
const RAIL_MAX_M = 5000;
const provinceTh = name => provinceByName(name)?.th || name || '';

function thaiDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso || '';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  return `${d} ${months[m - 1]} ${y + 543}`;
}

/** A straight-line distance in Thai units: ม. under 1 กม. (to 10 m), กม. with one decimal under 10 กม. */
export function distance(m) {
  if (m == null || !Number.isFinite(m)) return '';
  if (m < 1000) return `${num(Math.round(m / 10) * 10)} ม.`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} กม.`;
}

const kindLabel = kind => GROUP_KINDS[kind]?.th || '';

/* ---------- Overview ---------- */

export function renderGroupOverview({stands = '', insight, summary, focusMode = 'auto', areaModel, asOf, builtOn = '', provinces = [], gaps = [], gapTotal = 0, areaList = '', boundary = ''}) {
  const top = insight.areas[0];
  const share = Math.round(insight.share);
  let aha;
  if (!summary.pos) {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p><h2>ไม่พบสาขาตามตัวกรองนี้</h2>
      <div class="aha-actions"><button type="button" data-action="clear-filter" data-id="all" class="btn">ล้างตัวกรอง</button></div></section>`;
  } else if (focusMode === 'explicit') {
    const names = insight.areas.map(a => a.name);
    aha = `<section class="aha is-focused" aria-label="ข้อค้นพบ"><p class="eyebrow">กำลังสำรวจ ${num(insight.areas.length)} กลุ่ม</p>
      <h2>${esc(names.join(' · '))}</h2>
      <p class="aha-copy"><strong class="data-number">${num(insight.pos)}</strong> สาขา · <strong class="data-number">${num(insight.brands)}</strong> แบรนด์</p>
      <div class="aha-actions"><button type="button" data-action="clear-focus" class="btn">ดูทุกกลุ่ม</button><button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบกลุ่ม</button></div></section>`;
  } else if (insight.place === 'mall') {
    // ในศูนย์การค้า: the venue with most optical shops (no shop of this view is outside, so no market share).
    const toggle = !top ? '' : focusMode === 'auto'
      ? '<button type="button" data-action="clear-focus" class="btn">ดูทุกกลุ่ม</button>'
      : '<button type="button" data-action="explore-top" class="btn primary">โฟกัสกลุ่มนี้</button>';
    aha = `<section class="aha${focusMode === 'auto' ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p>
      <h2><span class="aha-number data-number">${num(insight.mall)}</span><span class="aha-headline">สาขาในศูนย์การค้าและร้านค้าใหญ่</span></h2>
      <p class="aha-copy"><span>ใน ${num(insight.mallVenues)} สถานที่</span>${top ? `<br>สถานที่ที่มีร้านแว่นมากที่สุด: <button type="button" class="link-button" data-action="select-area" data-id="${esc(top.id)}">${esc(top.name)}</button> <span class="data-number">${num(top.pos)}</span> สาขา` : ''}</p>
      <div class="aha-actions">${toggle}<button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบกลุ่ม</button></div></section>`;
  } else if (!insight.outside) {
    aha = `<section class="aha" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p><h2>ไม่มีร้านแว่นนอกห้างในตัวกรองนี้</h2>
      <div class="aha-actions"><button type="button" data-action="open-table" class="btn">ดูสาขา</button></div></section>`;
  } else {
    const toggle = !top ? '' : focusMode === 'auto'
      ? '<button type="button" data-action="clear-focus" class="btn">ดูทุกกลุ่ม</button>'
      : '<button type="button" data-action="explore-top" class="btn primary">โฟกัสกลุ่มนี้</button>';
    aha = `<section class="aha${focusMode === 'auto' ? ' is-auto' : ''}" aria-label="ข้อค้นพบ"><p class="eyebrow">ข้อค้นพบแรก</p>
      <h2><span class="aha-number data-number">${num(share)}%</span><span class="aha-headline">ของร้านแว่นนอกห้าง อยู่ห่างตลาดไม่เกิน ${num(MARKET_REACH_M)} ม.</span></h2>
      <p class="aha-copy"><strong class="data-number">${num(insight.near)}</strong> จาก ${num(insight.outside)} สาขานอกห้าง${top ? `<br>กลุ่มตลาดที่มีร้านแว่นมากที่สุด: <button type="button" class="link-button" data-action="select-area" data-id="${esc(top.id)}">${esc(top.name)}</button> <span class="data-number">${num(top.pos)}</span> สาขา` : ''}</p>
      <div class="aha-actions">${toggle}<button type="button" data-action="open-charts" class="btn quiet">เปรียบเทียบกลุ่ม</button></div></section>`;
  }
  // One brand or one company: where its places are first, then how near a market its shops stand (js/shell/subject.js).
  if (stands) aha = stands + (summary.pos && insight.outside && focusMode !== 'explicit' ? aha : '');
  const kinds = Object.entries(GROUP_KINDS).map(([kind, k]) => {
    const n = insight.byKind[kind] || {groups: 0, pos: 0};
    const first = insight.ranked.find(a => a.kind === kind);
    return {kind, name: k.th, groups: n.groups, pos: n.pos, first};
  });
  const kindMax = Math.max(1, ...kinds.map(k => k.pos));
  const kindList = `<section class="panel-section" aria-labelledby="kind-title">
    <div class="section-heading">${heading('area', 'ร้านแว่นอยู่ที่ไหน', 'kind-title')}<span class="hint">สาขา · กลุ่ม</span></div>
    <ul class="mix-list kind-list">${kinds.map(k => `<li>${k.first
      ? `<button type="button" class="kind-row" data-action="select-area" data-id="${esc(k.first.id)}" aria-label="${esc(k.name)}: ${num(k.pos)} สาขา ใน ${num(k.groups)} กลุ่ม กดเพื่อดูกลุ่มที่ใหญ่ที่สุด">`
      : `<span class="kind-row" aria-label="${esc(k.name)}: ไม่มีสาขาในตัวกรองนี้">`}
      <span class="mix-label"><i class="kind-line kind-${esc(k.kind)}" aria-hidden="true"></i>${esc(k.name)}</span>
      <span class="mix-track" aria-hidden="true"><span class="mix-fill kind-fill" style="width:${Math.max(3, Math.round((k.pos / kindMax) * 100))}%"></span></span>
      <span class="mix-value data-number" aria-hidden="true">${num(k.pos)}<small>/${num(k.groups)}</small></span>${k.first ? '</button>' : '</span>'}</li>`).join('')}
      <li><span class="kind-row is-quiet"><span class="mix-label">ยังไม่อยู่ในกลุ่ม</span><span class="mix-track" aria-hidden="true"></span><span class="mix-value data-number">${num(Math.max(0, summary.pos - kinds.reduce((n, k) => n + k.pos, 0)))}</span></span></li>
    </ul></section>`;
  const ranking = insight.ranked.slice(0, 10);
  const max = Math.max(1, ...ranking.map(a => a.pos));
  const rankList = ranking.length ? `<section class="panel-section" aria-labelledby="group-rank-title">
    <div class="section-heading">${heading('area', 'กลุ่มที่มีร้านแว่นมากที่สุด', 'group-rank-title')}<span class="hint">${num(insight.ranked.length)} กลุ่ม</span></div>
    <ol class="rank-list">${ranking.map((a, i) => {
      const cls = areaModel?.areas.find(x => x.id === a.id);
      return `<li><button type="button" class="rank-row" data-action="select-area" data-id="${esc(a.id)}" aria-label="อันดับ ${i + 1} ${esc(a.name)} ${num(a.pos)} สาขา ${num(a.brands)} แบรนด์">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(a.name)}<small>${esc(GROUP_KINDS[a.kind]?.short || '')} · ${esc(provinceTh(a.feature?.properties?.province))}</small></span>
        <span class="rank-track" aria-hidden="true"><span class="rank-fill" style="width:${Math.max(3, Math.round((a.pos / max) * 100))}%;background:${cls?.fill || 'var(--scale-count-3)'}"></span></span>
        <span class="rank-value data-number" aria-hidden="true">${num(a.pos)}</span></button></li>`;
    }).join('')}</ol></section>` : '';
  const gapList = gaps.length ? `<section class="panel-section" aria-labelledby="gap-title">
    <div class="section-heading">${heading('venue', 'ตลาดที่ยังไม่มีร้านแว่น', 'gap-title')}<span class="hint">${num(gapTotal)} แห่ง</span></div>
    <p class="hint">ไม่พบร้านแว่นในทะเบียนในรัศมี ${num(MARKET_REACH_M)} ม. · เรียงตามร้านสะดวกซื้อและร้านขายยาเครือในรัศมีเดียวกัน</p>
    <ol class="rank-list gap-list">${gaps.slice(0, 10).map((g, i) => `<li><button type="button" class="rank-row" data-action="select-gap" data-id="${esc(g.id)}" aria-label="${esc([g.name, provinceByCode(g.provinceCode)?.th, `ร้านเครือ ${num(g.chainStores)} ร้าน`, `ร้านแว่นใกล้สุด ${distance(g.nearestOpticalM)}`].filter(Boolean).join(' · '))}">
        <span class="rank-index data-number" aria-hidden="true">${i + 1}</span>
        <span class="rank-name">${esc(g.name)}<small>${esc([g.district, provinceByCode(g.provinceCode)?.th].filter(Boolean).join(' · '))} · ร้านแว่นใกล้สุด ${esc(distance(g.nearestOpticalM))}</small></span>
        <span class="rank-value data-number" aria-hidden="true">${num(g.chainStores)}<small>ร้านเครือ</small></span></button></li>`).join('')}</ol>
    ${gapTotal > 10 ? `<p class="hint">อีก ${num(gapTotal - 10)} แห่ง แสดงเป็นวงกลมกลวงบนแผนที่</p>` : ''}</section>` : '';
  const provinceList = provinces.length > 1 ? `<section class="panel-section" aria-labelledby="province-title">
    <div class="section-heading">${heading('province', 'จังหวัดที่มีร้านแว่น', 'province-title')}<span class="hint">${num(provinces.length)} จังหวัด</span></div>
    <ul class="province-list">${provinces.slice(0, 20).map(p => `<li><button type="button" class="province-row" data-action="select-province" data-id="${esc(p.code)}" aria-label="${esc(p.name)} ${num(p.brands)} แบรนด์ ${num(p.pos)} สาขา กดเพื่อดูจังหวัด"><i class="province-swatch" style="background:${esc(p.fill)}" aria-hidden="true"></i><span class="province-name">${esc(p.name)}</span><span class="province-count data-number">${p.places ? `${num(p.pos)}<small>สาขา</small>` : `${num(p.brands)}<small>แบรนด์ · ${num(p.pos)} สาขา</small>`}</span></button></li>`).join('')}</ul>
    ${provinces.length > 20 ? `<p class="hint">อีก ${num(provinces.length - 20)} จังหวัด กดกรอบบนแผนที่หรือเลือกในตัวกรอง</p>` : ''}
  </section>` : '';
  const metrics = `<section class="metrics" aria-label="ตัวเลขรวมของข้อมูลที่เลือก">
    ${metricTile(summary.brands, 'แบรนด์', 'brand')}
    ${metricTile(summary.pos, 'สาขา', 'store')}
    ${metricTile(insight.ranked.length, 'กลุ่ม', 'area')}
    ${insight.place === 'mall' ? metricTile(insight.mallVenues, 'สถานที่', 'venue') : metricTile(gapTotal, 'ตลาดยังไม่มีร้านแว่น', 'venue')}
  </section>`;
  const unplaced = summary.pos - summary.mapped;
  return `${aha}${metrics}${areaList}${kindList}${rankList}${gapList}${provinceList}<p class="hint panel-foot">Optical Shops Thailand · ข้อมูล ${esc(thaiDate(asOf))}${builtOn ? ` · คำนวณกลุ่ม ${esc(thaiDate(builtOn))}` : ''}${unplaced ? ` · ไม่มีพิกัด ${num(unplaced)} สาขา` : ''}</p>`;
}

/* ---------- One group ---------- */

export function renderGroup(profile, feature, {rank = 0, total = 0, registryName = ''} = {}) {
  if (!profile || !feature) return '';
  const g = feature.properties;
  const p = profile;
  const kind = g.kind;
  const shops = p.rows || [];
  const operators = new Set(shops.map(r => r.group || r.brandId || r.brand)).size;
  const rows = shops.slice(0, 12).map(r => `<li><button type="button" class="brand-row" data-action="select-store" data-id="${esc(r.id)}">${brandLogoMarkup(r.brand)}<span><strong>${esc(r.brand)}</strong><br><span class="small muted">${esc(r.name || r.venue)}</span></span></button></li>`).join('');
  const near = [
    kind !== 'market' ? ['ตลาดใกล้สุด', distance(g.marketM)] : null,
    kind !== 'venue' ? ['ห้างหรือร้านค้าใหญ่ใกล้สุด', distance(g.mallM)] : null,
    ['โรงพยาบาลใกล้สุด', distance(g.hospitalM)],
    ['สถานีรถไฟฟ้าใกล้สุด', g.railM == null ? `ไม่มีในระยะ ${num(RAIL_MAX_M / 1000)} กม.` : distance(g.railM)],
    [`ร้านสะดวกซื้อและร้านขายยาเครือในรัศมี ${num(MARKET_REACH_M)} ม.`, `${num(g.chainStores300 || 0)} ร้าน`],
  ].filter(Boolean);
  const rule = kind === 'venue' ? `ร้านที่รหัสสถานที่ในทะเบียนผูกกับ${g.name}`
    : kind === 'market' ? `ร้านที่อยู่ห่างตลาดในกลุ่มไม่เกิน ${num(MARKET_REACH_M)} ม. หรือรหัสสถานที่ผูกกับตลาด · ตลาด ${num(g.markets || 1)} แห่งที่ห่างกันทีละไม่เกิน ${num(MARKET_REACH_M)} ม.`
      : 'ร้านริมถนนที่ห่างกันทีละไม่เกิน 150 ม. อย่างน้อย 3 ร้านจาก 2 ผู้ประกอบการ';
  const venueLink = g.venueId ? link(`${SHOPPING_CENTER}?e=${encodeURIComponent(`venue:${g.venueId}`)}`, kind === 'market' ? 'ดูตลาดนี้ใน Shopping Center' : 'ดูสถานที่นี้ใน Shopping Center') : '';
  return `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow"><i class="kind-line kind-${esc(kind)}" aria-hidden="true"></i>${esc(kindLabel(kind))}${rank ? ` · อันดับ ${num(rank)} จาก ${num(total)}` : ''}</p>
      <h2>${esc(g.name)}</h2>${g.nameEn ? `<p class="subtle venue-name-en" translate="no">${esc(g.nameEn)}</p>` : ''}
      <p class="subtle">${esc([g.district, provinceTh(g.province)].filter(Boolean).join(' · '))}</p>
      <div class="metrics compact">${metricTile(p.pos, 'สาขา', 'store')}${metricTile(p.brands, 'แบรนด์', 'brand')}${metricTile(operators, 'ผู้ประกอบการ', 'exclusive')}${kind === 'market' ? metricTile(g.markets || 1, 'ตลาด', 'venue') : ''}</div>
      <div class="detail-actions"><button type="button" class="btn" data-action="open-table">ดูสาขา</button>${kind === 'venue' && g.venueId ? `<button type="button" class="btn quiet" data-action="select-venue" data-id="${esc(g.venueId)}" data-value="${esc(g.name)}">เปิดสถานที่</button>` : ''}<button type="button" class="btn quiet" data-action="open-charts">เปรียบเทียบกลุ่ม</button></div>
    </section>
    <section class="panel-section"><div class="section-heading">${heading('store', 'สาขาในกลุ่ม')}<span class="hint">${num(shops.length)}</span></div><ul class="outlet-list">${rows}</ul>${shops.length > 12 ? `<p class="hint">+ อีก ${num(shops.length - 12)} สาขาในตาราง</p>` : ''}</section>
    <section class="panel-section"><div class="section-heading">${heading('segment', 'ประเภทร้าน')}<span class="hint">แบรนด์ / สาขา</span></div>${segmentBars(p.segmentMix, p.brands)}</section>
    <section class="panel-section"><div class="section-heading">${heading('area', 'รอบกลุ่มนี้')}<span class="hint">ระยะเส้นตรงจากกลางกลุ่ม</span></div>
      <dl class="facts">${near.map(([k, v]) => `<dt>${esc(k)}</dt><dd class="data-number">${esc(v)}</dd>`).join('')}</dl></section>
    <section class="panel-section boundary"><div class="section-heading"><h3>ที่มาของกลุ่ม</h3><span class="hint">คำนวณจากจุดร้าน</span></div>
      <p class="subtle">${esc(rule)}</p>
      <p class="subtle">${esc(g.id)}${g.registryAreaId ? ` · ในย่าน <button type="button" class="link-button" data-action="open-hood" data-id="${esc(g.registryAreaId)}">${esc(registryName || g.registryAreaId)}</button>` : ''}</p>
      <p class="links">${[venueLink, methodLink('วิธีจัดกลุ่ม')].filter(Boolean).join(' ')}</p>
    </section>`;
}

/* ---------- A market without an optical shop ---------- */

export function renderGap(gap) {
  if (!gap) return '';
  const where = [gap.district, provinceByCode(gap.provinceCode)?.th].filter(Boolean).join(' · ');
  return `<section class="detail-head">
      <button type="button" class="btn quiet back" data-action="back">กลับ</button>
      <p class="eyebrow"><i class="gap-ring" aria-hidden="true"></i>ตลาดที่ยังไม่มีร้านแว่น</p>
      <h2>${esc(gap.name)}</h2>${gap.nameEn ? `<p class="subtle venue-name-en" translate="no">${esc(gap.nameEn)}</p>` : ''}
      <p class="subtle">${esc(where)}</p>
      <div class="metrics compact">${metricTile(gap.chainStores, 'ร้านเครือในรัศมี', 'venue')}${metricTile(gap.grocery, 'ร้านสะดวกซื้อ', 'store')}${metricTile(gap.pharmacy, 'ร้านขายยา', 'store')}</div>
    </section>
    <section class="panel-section"><div class="section-heading">${heading('area', 'รอบตลาดนี้')}<span class="hint">ระยะเส้นตรง</span></div>
      <dl class="facts">
        <dt>ร้านแว่นในทะเบียน</dt><dd>ไม่พบในรัศมี ${num(MARKET_REACH_M)} ม.</dd>
        <dt>ร้านแว่นใกล้สุด</dt><dd class="data-number">${esc(distance(gap.nearestOpticalM))}</dd>
        <dt>ตลาดในจุดเดียวกัน</dt><dd class="data-number">${num(gap.markets)} แห่ง</dd>
      </dl>
      <p class="links">${link(`${SHOPPING_CENTER}?e=${encodeURIComponent(`venue:${gap.marketId}`)}`, 'ดูตลาดนี้ใน Shopping Center')} ${methodLink('วิธีนับ')}</p>
    </section>`;
}
