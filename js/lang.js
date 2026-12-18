/**
 * Optical Shops · page language (citymeter-shell, js/shell/i18n.js). js/app.js imports this module first, so an English
 * page is translated before anything renders. The fixed words are in js/lang-en.js. Names come from the data's own
 * English and are never translated here (demo-platform-review §5.8): provinces from the CityMETER production outlines
 * (data/provinces.geojson nameEn), venues from the CityMETER retail venue registry (data/optical.json centers[].nameEn).
 * The central neighbourhood registry carries no English names, and most shop and brand names have only their own
 * spelling, so those names stay as the sources write them (keepThai).
 */
import {LANG, registerDictionary, registerNames, keepThai, startTranslation} from './shell/i18n.js';
import OPTICAL_EN from './lang-en.js';

const THAI = /[ก-ฺเ-๎]/;

if (LANG === 'en') {
  registerDictionary(OPTICAL_EN);
  startTranslation();
  // The English is a draft until reviewed (demo-platform-review §5.8): the help dialog says so.
  const note = () => {
    const intro = document.querySelector('.usage-dialog .help-intro');
    if (!intro || document.getElementById('draft-english-note')) return;
    const p = document.createElement('p');
    p.id = 'draft-english-note';
    p.className = 'help-intro';
    p.textContent = 'English is a draft translation from the Thai. Neighbourhood names have no English in the central registry, and shop and brand names stay as their sources write them. The product statement is in Thai.';
    intro.after(p);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', note, {once: true}); else note();
}

/** A roadside group is named “ริมถนน <district>” after its official district (0.2.0); its English is that district's English
 * from the same register. Registered as a name (0.2.3) so every label, chart row and screen-reader name that names the group
 * reads it, not only a text node that holds the name alone. A district with no English gives no pair: the name stays Thai. */
export const roadsideNamePairs = (places = []) => places
  .filter(x => x?.kind === 'roadside' && /^ริมถนน \S/.test(x.name || '') && x.districtEn && !THAI.test(x.districtEn))
  .map(x => [x.name, `On the road, ${x.districtEn}`]);

/** Register the names the data carries (English page only): provinces and venues with an English name; the rest stay Thai. */
export function registerDataNames(data, provinces, neighborhoods, places = []) {
  if (LANG !== 'en' || !data) return;
  // กลุ่มร้านแว่น and markets without an optical shop are named after a venue: its English when the registry has one.
  registerNames(places.filter(x => x?.name && x.nameEn && !THAI.test(x.nameEn) && x.nameEn !== x.name).map(x => [x.name, x.nameEn]));
  registerNames(roadsideNamePairs(places));
  // Their district is the official one by code (0.2.1), with its English from the same register.
  registerNames(places.filter(x => x?.district && x.districtEn && THAI.test(x.district)).map(x => [x.district, x.districtEn]));
  registerNames((provinces?.features || []).map(f => [f.properties?.name, f.properties?.nameEn]).filter(([th, en]) => th && en));
  registerNames((data.centers || []).filter(c => c.nameEn && !THAI.test(c.nameEn)).map(c => [c.name, c.nameEn]));
  const thai = new Set();
  for (const c of data.centers || []) if (THAI.test(c.name || '') && !(c.nameEn && !THAI.test(c.nameEn))) thai.add(c.name);
  for (const r of data.rows || []) {
    for (const v of [r.brand, r.name, r.district ? `อ.${r.district.replace(/^อ(?:ำเภอ|\.)\s*/, '')}` : '', r.unitFloor]) if (v && THAI.test(v)) thai.add(v);
  }
  for (const f of neighborhoods?.features || []) {
    for (const v of [f.properties?.name, ...(f.properties?.aliases || [])]) if (v && THAI.test(v)) thai.add(v);
  }
  for (const x of places) {
    // A roadside group is named “ริมถนน <district>”: js/lang-en.js reads the words and the district's English.
    if (x?.name && THAI.test(x.name) && !/^ริมถนน/.test(x.name) && !(x.nameEn && !THAI.test(x.nameEn))) thai.add(x.name);
    if (x?.district && THAI.test(x.district) && !x.districtEn) thai.add(x.district);
  }
  keepThai([...thai]);
}
