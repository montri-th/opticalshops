/**
 * What is this page's own in its districts and subdistricts (js/area-level.js, js/area-panel.js): the scale, the brands and
 * the kinds of a row, what its line in a list says, and whether the districts of a chosen province carry its map. Pure.
 */
import {SEGMENTS} from './model.js';
import {buildCountClasses, classify} from './scales.js';

/** The page's own scale over the areas of a level, and the colour of one of them. */
export const scaleOf = values => buildCountClasses(values, {unit: 'สาขา'});
export const fillOf = (n, scale) => classify(n, scale).fill;
/** Does the point of a row place it in an area? An approximate one (js/point-codec.js, `placed`) does not. */
export const isPlaced = r => r.placed !== 'approx';
export const brandsOf = r => [r.brand];
export const segmentsOf = r => [r.segment];
export const SEGMENT_NAMES = SEGMENTS;
export const SEGMENT_TITLE = Object.freeze({th: 'ประเภทร้าน', en: 'Shop types'});
/** The line of an outlet in a list: the brand, then the branch. */
export const labelOf = r => r.brand;
export const nameOf = r => r.name || r.venue || '';
/** A chosen province keeps the reading of the lens (groups of shops, or neighbourhoods); its districts stand in the panel, and an open one is read by its subdistricts. */
export const PROVINCE_BY_DISTRICT = false;
