/**
 * CityMETER · Optical Shops — the names a reader of this page may type (js/shell/finder.js; the entries are those of every page about
 * shops, js/shell/find-shops.js). What is its own: the words before a name, what a brand is called here, what is counted.
 */
import {PROVINCES, SEGMENTS, SEGMENT_SHORT, DEFAULT_COHORT} from './model.js';
import {LANG} from './shell/i18n.js';
import {shopRegister, joinGroups} from './shell/find-shops.js';
import {unpackPoints} from './point-codec.js';

const register = shopRegister({
  heads: [["ร้านแว่น", "ร้านแว่นตา", "แว่น"], "optical"],
  hint: "ลองชื่อร้านแว่น แบรนด์ ศูนย์การค้า ย่าน หรือพื้นที่",
  words: {"brand": ["เครือร้านแว่น", "Chain"], "unit": ["แห่ง", "shops"]},
  provinces: PROVINCES, segments: SEGMENTS, segmentShort: SEGMENT_SHORT, isAdditive: () => true, isShown: r => r.cohort === DEFAULT_COHORT, lang: LANG,
});
export const {SEARCH_KINDS, SEARCH_HEADS, SEARCH_HINT, searchEntries, searchNote, searchAddress} = register;

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({data: 'data/optical.json', neighborhoods: 'data/neighborhoods.geojson', clusters: 'data/groups.geojson', groups: 'data/brand-groups.json'});
export const searchContext = files => { unpackPoints(files.data); joinGroups(files.data, files.groups); return files; };
