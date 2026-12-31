/**
 * CityMETER · Optical Shops — application orchestration (built from CityMETER · Luxury Brands 0.8.4, the same code).
 *
 * One committed selection drives everything. Three row scopes exist and are
 * named consistently throughout:
 *   scopeRows — rows after search/cohort/segment/province/channel/venue filters,
 *               BEFORE any neighborhood selection or area focus. This is the
 *               comparison base for the Aha, the choropleth and the charts.
 *   baseRows  — scopeRows narrowed by the selected neighborhood (if any).
 *   rows      — baseRows narrowed by the area focus (if any).
 *               Pins, counters, the table and the panel counts use `rows`.
 *
 * Area focus has three modes (state.focusAreaIds / state.autoFocus):
 *   auto     — default: the top-three neighborhoods of the current scope are
 *              the focus, so the first screen already shows detail only there
 *              (the first Aha in 3D); URL stays clean.
 *   explicit — ?areas=a,b,c chosen by the user.
 *   none     — ?areas=all: every area filled, nothing quiet.
 *
 * Focus + quiet on the map: data fills, category pins, logos, host buildings
 * and rounded focus massing only for the focused part; everything else stays
 * visible but quiet (outline-only areas, grey dots, pale city massing).
 *
 * Camera: 3D by default (camera.js presets city/model/eye) with a 2D plan
 * toggle; the basemap is generated (map-style.js) on OpenFreeMap tiles.
 * Panel modes: overview | area (an open เขต/อำเภอ or แขวง/ตำบล; js/area-level.js, js/area-panel.js) | neighborhood | venue | store (with a
 * back stack).
 * URL state (own names, inside): filters (neighborhood among them), areas, view, store, place, view3d, cam —
 * written in the shared grammar d · at · e · f.* · focus · view · v3d · cam by citymeter-shell (js/shell/url.js):
 * the ย่าน (this dataset's own core, not a production Locale) stays `f.neighborhood`, a filter that opens a level;
 * one browser history entry per level (the back button goes up a level), restored on load.
 * Resilience: core data first; the map (MapLibre, CDN) and optional datasets
 * are independent and retryable; charts are vendor-free.
 *
 * ย่าน here are neighbourhoods of the CityMETER central neighbourhood registry (the outlines CityMETER · Commercial
 * District publishes), not this dataset's own cores; membership is precomputed per row (`areaId`, scripts/build-data.py).
 */
import './lang.js';
import {SEGMENTS, CHANNELS, COHORTS, DEFAULT_COHORT, PROVINCES, provinceByName, provinceByCode, provinceNameFrom, filterRows, summarize, hasPoint, isClosed} from './model.js';
import {summarizeAreaInsight, filterAreaRows} from './area-insight.js';
import {renderInsightChart, setChartUnit} from './charts.js';
import {GROUP_KINDS, validGroups, prepareGroups, useLens, summarizeGroupInsight, gapsInScope, PLACES, assignPlaces, groupsForPlace} from './groups.js';
import {renderGroupOverview, renderGroup, renderGap} from './group-panel.js';
import {installGapLayer} from './gap-layer.js';
import {loadMapLibrary} from './vendors.js';
import {installStorePins} from './pins.js';
import {installVenueBuildings, HOST_LAYERS} from './buildings.js';
import {installVenueXray} from './venue-xray.js';
import {installVenueCampus, installPlaceBuildings, buildingWords, interiorPoint, pointInRing} from './shell/venue-campus.js';
import {assignNeighborhood, summarizeNeighborhoods} from './neighborhoods.js';
import {configureBrandLogos, brandLogoMarkup} from './brand-logos.js';
import {configureVenueLogos} from './venue-logos.js';
import {rampLegendHTML} from './scales.js';
import {registerDataNames} from './lang.js';
import {installNeighborhoodLayers, installNeighborhoodLabels, installAreaLabels, buildAreaModel, featureBounds, firstLineLayerId, GROUP_CREDIT, SHOPS_FIRST} from './map-layers.js';
import {installProvinceLayers, buildProvinceModel, provinceRanking, PROVINCE_COUNT, provinceBounds, PROVINCE_FILL_MAX_ZOOM, PROVINCE_LABEL_MAX_ZOOM} from './provinces.js';
import {buildOverviewInsights, buildNeighborhoodProfile, buildStoreDetail, buildVenueProfile, describeStatus, rankVenues} from './profile-model.js';
import {renderOverview, renderNeighborhood, renderVenue, renderStore, renderFilterChips, statusPill, sourceLink, thaiDate, esc, num, setPanelUnit} from './panel.js';
import {buildMapStyle, basemapPalette, TILEJSON_URL, MASSING_BEFORE} from './map-style.js';
import {installMassing, outerRings} from './massing.js';
import {presetFor, applyPreset, fitPitched, framePoint} from './camera.js';
import {buildBreadcrumb, renderBreadcrumb, breadcrumbText} from './breadcrumb.js';
import {createCodec, createNavigator} from './shell/url.js';
import {placeOutlets, buildLevel, buildAreaProfile, outletsIn, isIn} from './area-level.js';
import {renderArea, levelFindingHtml, levelListHtml, levelCardHtml, areaCardHtml, levelLoadingHtml, levelKey, levelBoundary} from './area-panel.js';
import {PROVINCE_BY_DISTRICT} from './area-rules.js';
import {createSubareaStore, installSubareaLayers, registerSubareaNames, openedBy, provinceOfCode, districtOfCode, areaName, areaBounds, areaPoints, SUBAREA_FILL_MAX_ZOOM} from './shell/subareas.js';
import {guardRetainedTiles, mapBudget, budgetPixelRatio, reloadOnContextLoss} from './shell/maplibre-guard.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import {standsIn, standsHTML, standsCard, subjectHead, companyHead} from './shell/subject.js';
import {installLitPlaces} from './shell/lit-places.js';
import {joinGroups, storeTitle} from './shell/find-shops.js';
import * as FIND from './find.js';
import {LANG} from './shell/i18n.js';
import {createMarket} from './shell/market.js';
import {pageFreshness} from './shell/fresh-line.js';
import {LOOK} from './look.js';
import {unpackPoints} from './point-codec.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)

const $ = id => document.getElementById(id);
const FIELDS = ['search', 'cohort', 'segment', 'province', 'channel', 'venue', 'neighborhood', 'group', 'where', 'brand', 'owner'];
/** One brand (`n=brand:<id>`) or the group behind several (`n=company:<name>`): a network of the address, not a filter of it. */
const NETWORKS = ['brand', 'owner'];
const BANGKOK = {center: [100.548, 13.738], zoom: 12.6};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;
const SEGMENT_LIST = Object.entries(SEGMENTS).map(([id, name]) => ({id, name}));

const state = {
  data: null, neighborhoods: null, buildingData: null, provinces: null,
  // Two ways to divide the shops (js/groups.js): `group` กลุ่มร้านแว่น (the first view since 0.2.0) or `hood` the registry ย่าน.
  lens: 'hood', hoods: null, groups: null, groupIndex: new Map(), likelyVenue: new Set(), gaps: [], gapMeta: null, gapLayer: null, installedLens: '',
  scopeRows: [], baseRows: [], rows: [],
  view: 'centers', page: 0,
  focusAreaIds: [], autoFocus: true, focusIds: [], selectedId: '',
  panel: {mode: 'overview', id: '', venue: ''}, history: [],
  map: null, loaded: false, mapTheme: '', popup: null, initialCameraDone: false, firstFrame: null, tileTemplate: '',
  view3d: true, twoPoint: true, showNeighborhoods: true,
  pins: null, buildings: null, massing: null, xray: null, areaLayers: null, labels: null, areaModel: null,
  provinceLayers: null, provinceLabels: null, provinceModel: null,
  // Districts and subdistricts: the open codes, the outlines, where each outlet of a read province is, the level on view.
  area: {district: '', sub: ''}, subareas: null, places: new Map(), level: null, asked: '', subLayers: null, started: false,
  // The building of an open shop that stands alone, and the pins on its roof.
  placeBuildings: null, roofs: new Map(), mapFailed: false,
};

/* ---------- helpers ---------- */
/** The id a brand has in the register, else its name; and the name back. */
const brandId = name => state.data.brands?.find(b => b.name === name)?.id || name, brandName = id => state.data.brands?.find(b => b.id === id)?.name || id;
/** The company group of a brand when it has another brand on this page too, else ''. */
const groupOf = id => { const own = state.data.rows.find(r => r.brandId === id || r.brand === id)?.owner; return own && state.data.rows.some(r => r.owner === own && r.brandId !== id && r.brand !== id) ? own : ''; };
const values = () => Object.fromEntries(FIELDS.map(k => [k, $(k).value]));
const areaKey = f => (f ? f.id || f.properties.id : '');
/** The filter that holds the open area: `group` in the กลุ่มร้านแว่น lens, `neighborhood` in the ย่าน lens. */
const areaField = () => (state.lens === 'group' ? 'group' : 'neighborhood');
const unitWord = () => (state.lens === 'group' ? 'กลุ่ม' : 'ย่าน');
const areaMetric = () => (state.lens === 'group' ? 'pos' : 'brands');
const selectedNeighborhood = () => state.neighborhoods.features.find(f => areaKey(f) === $(areaField()).value) || null;
const areaById = id => state.neighborhoods.features.find(f => areaKey(f) === id) || null;
const rowById = id => state.data.rows.find(r => r.id === id) || null;
const bottomSpace = () => $('insights').getBoundingClientRect().height + 12;
const activeFilterCount = f => FIELDS.filter(k => f[k] && !(k === 'cohort' && f[k] === DEFAULT_COHORT)).length;
const overviewPanel = () => ({mode: 'overview', id: '', venue: ''});
/** On a phone the bottom sheet covers the lower map, so targets are lifted into the visible strip. */
const sheetOffset = () => (mobilePortrait() ? [0, -Math.round(window.innerHeight * 0.2)] : [0, 0]);
const announce = text => { $('announcement').textContent = text; };
const theme = () => document.documentElement.dataset.theme;
const focusMode = () => (state.focusAreaIds.length ? 'explicit' : state.focusIds.length ? 'auto' : 'none');
// The two-point venue view needs the full screen: while the mobile sheet covers the map it waits (model preset), and the sheet's close re-frames.
const sheetOpen = () => mobilePortrait() && $('panel').classList.contains('is-open');
const cameraPreset = () => presetFor({view3d: state.view3d, mode: ['overview', 'area'].includes(state.panel.mode) ? 'overview' : 'detail', twoPoint: state.twoPoint && placeLevel() && !sheetOpen()});
const animate = () => !reduced();

/* ---------- จังหวัด → เขต/อำเภอ → แขวง/ตำบล (js/area-level.js, js/area-panel.js, js/shell/subareas.js) ---------- */
const noArea = () => ({district: '', sub: ''});
const areaCode = () => state.area.sub || state.area.district;
/** The open district or subdistrict, once the outlines of its province are read. */
const openArea = () => (areaCode() && state.subareas?.find(areaCode())) || null;
/** The panel of the open area: the neighbourhood, the district or subdistrict, else the overview (a province, the country). */
const basePanel = () => { const feature = selectedNeighborhood(); return feature ? {mode: 'neighborhood', id: areaKey(feature), venue: ''} : openArea() ? {mode: 'area', id: areaCode(), venue: ''} : overviewPanel(); };
/** How the chosen province is read: '' (another view is open) · 'loading' · 'ready' (by district) · 'failed' (as without the outlines). */
const levelState = () => { const code = selectedProvinceCode(); return code && !selectedNeighborhood() && !state.focusAreaIds.length && state.subareas ? state.subareas.stateOf(code) || 'loading' : ''; };
/** Do the areas of a level carry the map and the finding? The subdistricts of an open district always; the districts of a chosen province where the page says so (js/area-rules.js). */
const byLevel = () => Boolean(['loading', 'ready'].includes(levelState()) && (areaCode() || PROVINCE_BY_DISTRICT));
const levelOnMap = () => (byLevel() ? state.level : null);
/** Ask for the outlines of the province on view: once each time it is opened, so a file that failed is asked for again on the next visit. */
function readOutlines() {
  const code = levelState() ? selectedProvinceCode() : '';
  if (code === state.asked) return;
  state.asked = code;
  if (code) state.subareas.ensure(code);
}
/** The codes of the address, or of the last press, as the outlines know them: an unknown subdistrict opens its district, an unknown district its province. */
function settleArea() {
  const code = areaCode(), province = provinceOfCode(code);
  if (!code || state.subareas.stateOf(province) !== 'ready') return;
  const {district, sub} = openedBy({province, kind: code.length === 6 ? 'S' : 'D', code}, state.subareas);
  if (district !== state.area.district || sub !== state.area.sub) state.fell = true;      // the address is rewritten without a step of its own
  state.area = {district, sub};
}
function onOutlines(code, province) {
  if (LANG === 'en') registerSubareaNames(province);
  if (provinceOfCode(areaCode()) === code) settleArea();
  if (state.started && code === selectedProvinceCode()) update({fit: Boolean(openArea()) && ['overview', 'area'].includes(state.panel.mode)});
}
function onOutlinesFailed(code, error) {
  partial('subareas');
  console.warn('District outlines unavailable', error);
  if (provinceOfCode(areaCode()) === code) { state.area = noArea(); state.fell = true; }
  if (state.started && code === selectedProvinceCode()) update({fit: state.panel.mode === 'overview'});
}
/** Where every outlet of a read province is (js/area-level.js placeOutlets), worked out once. */
const placesOf = code => { if (!state.places.has(code)) state.places.set(code, placeOutlets(state.data.rows, state.subareas, code)); return state.places.get(code); };
/** The areas on view: the districts of the chosen province, or the subdistricts of `district`; null where another view is open. */
function levelOf(district = state.area.district) {
  const province = selectedProvinceCode();
  return levelState() === 'ready' ? buildLevel(state.scopeRows, {store: state.subareas, places: placesOf(province), province, district}) : null;
}
/** What the panel, the card and the title say of the open area. */
function areaProfile() {
  const area = openArea();
  return area && state.level ? buildAreaProfile({area, rows: state.scopeRows, places: placesOf(area.province), level: state.level, overProvince: levelOf('')}) : null;
}
/** Open a district ('1039') or a subdistrict ('103902'). */
function selectArea(code, {fromMap = false} = {}) {
  const area = state.subareas?.find(code);
  if (!area) return;
  $('neighborhood').value = '';
  $('group').value = '';
  state.focusAreaIds = [];
  state.area = {district: area.district, sub: area.level === 'S' ? area.code : ''};
  state.panel = basePanel();
  state.history = [];
  update({fit: true});
  if (!fromMap) openMobilePanel();
  announce(areaName(area, LANG));
}
/** The open district and subdistrict as the crumbs take them. */
const openPath = () => { const open = openArea(); return {district: open ? state.subareas.find(open.district) : null, sub: open?.level === 'S' ? open : null}; };
/** What the overview of a chosen province says of its districts: the finding, where they carry the map, and their list. */
function levelCtx() {
  const level = state.level, code = selectedProvinceCode();
  return {finding: !byLevel() ? null : level ? actions => levelFindingHtml(level, {lang: LANG, actions}) : () => levelLoadingHtml(code, LANG), areaList: level ? levelListHtml(level, {lang: LANG}) : '', boundary: level ? levelBoundary(level, LANG) : ''};
}
/** The view of the open district or subdistrict (js/area-panel.js). */
function areaView(profile) {
  const hoods = summarizeNeighborhoods(profile.members.filter(hasPoint), state.hoods || state.neighborhoods).map(a => ({id: a.id, name: a.name, n: a.pos})).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'th'));
  return renderArea({profile, lang: LANG, hoods: hoods, venues: rankVenues(profile.members, state.data.centers).filter(v => v.name).sort((a, b) => b.pos - a.pos || a.name.localeCompare(b.name, 'th')), foot: `Optical Shops Thailand · ข้อมูล ${esc(thaiDate(state.data.meta?.asOf || ''))}`});
}
/** The card on a phone's map: where the reader is, then the finding of the level or of the open area. */
function renderLevelCard(card) {
  const el = $('map-aha');
  el.hidden = $('panel').classList.contains('is-open');
  el.innerHTML = `<div><p class="map-aha-crumb">${esc(breadcrumbText(buildBreadcrumb({area: null, provinceName: $('province').value, ...openPath()})))}</p>${card}</div>`;
}
/** The key of the map while a level is on it; false in every other view. */
function renderLevelKey() {
  const level = levelOnMap(), panel = document.querySelector('.map-panel');
  panel.classList.toggle('is-by-subarea', Boolean(level) && (state.map?.getZoom?.() ?? 12) < SUBAREA_FILL_MAX_ZOOM);
  if (!level) return false;
  const key = levelKey(level, LANG), zero = level.zeroCount > 0 && !level.lost;
  $('legend-title').textContent = key.name;
  $('legend-steps').innerHTML = level.total > level.lost ? rampLegendHTML(level.scale, {zero, zeroTitle: LANG === 'en' ? 'No outlet here under this filter' : `${key.unit}ที่ไม่พบสาขาในตัวกรองนี้`}) + key.unknown : `<span class="hint">${LANG === 'en' ? 'No outlets under this filter' : `ไม่มี${key.unit}ที่มีสาขาในตัวกรองนี้`}</span>`;
  $('legend-areas').title = key.title;
  $('legend-kinds').hidden = true;
  panel.classList.toggle('is-3d', state.view3d);
  panel.classList.remove('is-province-zoom');
  return true;
}
/** At most 360 points of an outline, its extremes among them: enough for a fit, and quick to project. */
function thin(points, most = 360) {
  if (points.length <= most) return points;
  const step = points.length / most, out = Array.from({length: most}, (_, i) => points[Math.floor(i * step)]);
  for (const k of [0, 1]) out.push(points.reduce((a, p) => (p[k] < a[k] ? p : a)), points.reduce((a, p) => (p[k] > a[k] ? p : a)));
  return out;
}
/** Frame the province, district or subdistrict on view by its own outline, clear of the map's key. A wide one is read as a plan. */
function fitLevel({instant = false} = {}) {
  const open = openArea(), feature = open ? null : (state.provinces?.features || []).find(f => (f.id || f.properties?.code) === selectedProvinceCode());
  const box = open ? areaBounds(open) : feature ? featureBounds(feature, maplibregl.LngLatBounds).toArray() : null;
  if (!box) return false;
  // Under the open sheet of a phone only a strip of the map shows: a plan there, the level's own camera when the sheet closes.
  const b = new maplibregl.LngLatBounds(box[0], box[1]), wide = box[1][1] - box[0][1] > 0.3 || box[1][0] - box[0][0] > 0.3, preset = wide || sheetOpen() ? 'plan' : cameraPreset(), pitched = preset !== 'plan' && !mobilePortrait();
  const own = pitched ? pitchedPadding() : cameraPadding(), map = $('map').getBoundingClientRect(), key = $('map-legend').getClientRects().length ? $('map-legend').getBoundingClientRect() : null;
  const padding = pitched && key ? {...own, bottom: Math.min(Math.round(map.height * 0.5), Math.max(own.bottom, Math.round(map.bottom - key.top + 12)))} : own;
  fitPitched(state.map, b, {preset, padding, maxZoom: 16, minZoom: 5, animate: animate() && !instant, points: thin(open ? areaPoints(open) : vertices([feature])), shift: mobilePortrait() && !wide ? -0.08 : null});
  return true;
}
/** Every focus id of a view whose neighbourhoods are all quiet. */
const NO_FOCUS = '-';
/** An open subdistrict up to this size has its buildings in the focus tone, as a neighbourhood in focus. */
const FOCUS_AREA_SQM = 1.5e7;
/** The longest a link to a district waits for its outlines before the page opens on its province. */
const AREA_WAIT_MS = 8000;

/* ---------- address (citymeter-shell, js/shell/url.js) ---------- */
// The page keeps its own parameter names inside (saveURL / restoreFromURL); the shell writes them in the shared
// grammar d · at · e · f.* · focus · view · v3d · cam, and opening a ย่าน, a store or a venue adds one browser history
// entry, so the back button goes up a level. A ย่าน here is this dataset's own analytical core
// (data/neighborhoods.geojson), not a production Locale, so it never goes in `at`: it stays the filter
// `f.neighborhood=<core id>`, a filter that opens a level (citymeter-shell levelFilters); a province is `at=BKK`. Old
// links (?province=, ?neighborhood=, ?store=, ?place=, ?areas=, ?view3d= …) still open and are rewritten.
// `d=opticalShops` is this repository's proposal, not a production dataset yet (the registry row research.TH.optical
// has no product_dataset_id); the `e` kinds are provisional until the dataset registry declares them: `store` (the
// master's outlet id, OPL-) and `venue` (the CityMETER retail venue id, 01_VENUES SC-/VN-, else the CityMETER Shopping
// Center id; data/optical.json centers[].id).
const nav = createNavigator(createCodec({
  dataset: 'opticalShops', levels: ['P', 'D', 'S'], place: {province: 'province', D: 'district', S: 'sub'}, provinceOf: provinceOfCode,
  items: {store: 'store', place: 'venue'}, networks: {brand: 'brand', owner: 'company'}, filters: FIELDS.filter(f => !NETWORKS.includes(f)), levelFilters: ['neighborhood', 'group'],
  rename: {areas: 'focus', view: 'view', view3d: 'v3d', cam: 'cam'},
}), {onPop: restoreFromHistory});

function saveURL() {
  const f = values(), p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (!v || v === ({cohort: DEFAULT_COHORT}[k] || '')) continue;
    p.set(k, k === 'province' ? (provinceByName(v)?.code || v) : v);
  }
  // The code of the open area names its province too.
  if (areaCode()) { p.delete('province'); p.set(state.area.sub ? 'sub' : 'district', areaCode()); }
  if (state.focusAreaIds.length) p.set('areas', state.focusAreaIds.join(','));
  else if (!state.autoFocus) p.set('areas', 'all');
  if (state.view !== 'centers') p.set('view', state.view);
  if (state.panel.mode === 'store' && state.panel.id) p.set('store', state.panel.id);
  if (state.panel.mode === 'venue' && state.panel.id) p.set('place', state.panel.id);
  if (state.panel.mode === 'gap' && state.panel.id) p.set('gap', state.panel.id);
  // The กลุ่มร้านแว่น lens is the default; the ย่าน lens is said when groups are on offer (a ย่าน filter says it too).
  if (state.lens === 'hood' && state.groups && !f.neighborhood) p.set('lens', 'hood');
  if (!state.view3d) p.set('view3d', '0');
  if (!state.twoPoint) p.set('cam', 'model');
  nav.commit(p, {replace: Boolean(state.fell)});
  state.fell = false;
}

/* ---------- theme ---------- */
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('citymeter-optical-theme', value); } catch {}
  if (state.map && next !== state.mapTheme) {
    state.loaded = false;
    state.xray?.dispose(); state.xray = null;
    state.buildings?.dispose(); state.buildings = null;
    state.massing?.dispose(); state.massing = null;
    state.placeBuildings?.dispose(); state.placeBuildings = null;
    state.subLayers?.dispose(); state.subLayers = null;
    // The new style drops every layer: forget the old ones (their handlers go with dispose, the layers with the style).
    state.areaLayers?.dispose(); state.gapLayer?.dispose();
    state.areaLayers = null; state.provinceLayers = null; state.gapLayer = null; state.installedLens = '';
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
  if (state.data) drawChart();
}

/* ---------- a view about one brand or one company (js/shell/subject.js) ---------- */
const STANDS_UNIT = ['สาขา', 'shops', 'shop'];
/** Is the view about one brand or one company? All of its places are on the map then: nothing is in focus by itself. */
const subjectOn = () => Boolean($('brand').value || $('owner').value);
const subjectName = () => $('brand').value ? brandName($('brand').value) : $('owner').value;
/** Where its places are, for the whole country; null when the view is about something else or about one province. */
function readStands() {
  const rows = state.scopeRows.filter(r => !isClosed(r));
  state.stands = subjectOn() && !$('province').value && focusMode() !== 'explicit' ? standsIn(rows, {provinceOf: r => provinceByName(r.province)?.code || '', nameOf: code => (LANG === 'en' && provinceByCode(code)?.en) || provinceByCode(code)?.th || code}) : null;
  const list = `<button type="button" class="btn" data-action="open-table">${LANG === 'en' ? 'See the list' : 'ดูรายชื่อ'}</button>`;
  return state.stands ? ($('brand').value ? subjectHead({kind: ['แบรนด์ร้านแว่น', 'Optical brand'], name: subjectName(), mark: brandLogoMarkup(subjectName(), {className: 'head-logo', decorative: false}), line: [`${num(rows.length)} สาขา`, `${num(rows.length)} shops`]}) : companyHead(subjectName(), rows, {unit: STANDS_UNIT, mark: b => brandLogoMarkup(b, {className: 'chip-logo'})})) + standsHTML(state.stands, {unit: STANDS_UNIT, actions: list}) : '';
}

/* ---------- selection ---------- */
/** ร้านที่: the group lens shows the groups of the chosen place only (venue groups in malls, the others outside). */
function applyPlace() {
  const place = $('where').value;
  for (const b of document.querySelectorAll('[data-place]')) b.setAttribute('aria-pressed', String(b.dataset.place === place));
  if (state.lens === 'group' && state.groups) state.neighborhoods = groupsForPlace(state.groups, place);
}

function update({fit = false} = {}) {
  applyPlace();
  const f = values(), feature = selectedNeighborhood();
  state.scopeRows = filterRows(state.data.rows, {...f, neighborhoodIds: null});
  if (feature) state.area = noArea();
  readOutlines();
  settleArea();
  state.level = levelOf();
  const open = openArea();
  state.baseRows = feature ? state.scopeRows.filter(r => assignNeighborhood(r, state.neighborhoods) === feature) : open ? outletsIn(state.scopeRows, placesOf(open.province), open.code) : state.scopeRows;
  const top = topInsight(state.baseRows);
  state.focusIds = state.focusAreaIds.length ? state.focusAreaIds : (state.autoFocus && !subjectOn() && !feature ? top.areaIds : []);
  if (byLevel()) state.focusIds = [];      // nothing is in focus by itself where districts or subdistricts carry the map
  state.rows = state.focusIds.length ? filterAreaRows(state.baseRows, state.neighborhoods, new Set(state.focusIds)) : state.baseRows;
  state.page = 0;
  state.areaModel = buildAreaModel(state.scopeRows, state.neighborhoods, {metric: areaMetric()});
  // The panel's province list and the legend read the model of the filters just chosen, not of the last map update.
  state.provinceModel = provinceModelNow();
  const s = summarize(state.rows, state.data.centers);

  // Keep the panel honest: drop a store/venue that left the filtered scope.
  if (state.panel.mode === 'store' && !state.scopeRows.some(r => r.id === state.panel.id)) { state.panel = basePanel(); state.history = []; }
  if (state.panel.mode === 'venue' && !state.scopeRows.some(r => (state.panel.id && r.mallId === state.panel.id) || (!state.panel.id && r.venue === state.panel.venue))) { state.panel = basePanel(); state.history = []; }
  if (state.panel.mode === 'gap' && !state.gaps.some(g => g.id === state.panel.id)) { state.panel = basePanel(); state.history = []; }
  if (['overview', 'area', 'neighborhood'].includes(state.panel.mode)) state.panel = basePanel();
  if (state.panel.mode !== 'store') { state.selectedId = ''; state.pins?.select(''); state.popup?.remove(); state.popup = null; }
  else state.selectedId = state.panel.id;

  $('result-count').textContent = num(s.pos);
  $('filter-count').textContent = activeFilterCount(f) ? String(activeFilterCount(f)) : '';
  $('filter-chips').innerHTML = renderFilterChips(f, {brand: {[f.brand]: brandName(f.brand)}, parent: f.brand ? groupOf(f.brand) : '', cohort: COHORTS, channel: CHANNELS, province: Object.fromEntries(PROVINCES.map(p => [p.en, p.th])), neighborhood: Object.fromEntries((state.hoods || state.neighborhoods).features.map(a => [areaKey(a), a.properties.name])), group: Object.fromEntries((state.groups?.features || []).map(a => [areaKey(a), a.properties.name]))});
  renderPanel(s);
  renderLegend();
  updatePins();
  if (state.loaded) {
    updateSpatialLayers();
    if (fit) fitMap();
    // Leaving or entering venue level without a fit (e.g. back from a venue): ease to the level's preset.
    else if (state.lastPreset && cameraPreset() !== state.lastPreset) {
      const f = selectedNeighborhood();
      if (f && state.panel.mode === 'neighborhood') fitArea(f); else applyPreset(state.map, cameraPreset(), {animate: animate()});
    }
    state.lastPreset = cameraPreset();
  }
  drawChart();
  renderTable();
  saveURL();
  announce(`พบ ${num(s.pos)} สาขา ${num(s.brands)} แบรนด์`);
}

/** Focused rows get full detail; the rest of the scope becomes quiet context dots. */
/** Rows that belong to the venue being looked at (same membership rule as buildVenueProfile). */
function venueRows(rows, venue = currentVenue()) {
  if (!venue) return rows;
  return rows.filter(r => (venue.id ? r.mallId === venue.id : r.venue === venue.label));
}
/**
 * Rows that get full detail on the map. At venue level (owner decision 2026-10-22)
 * only the venue's own rows do: its host building is the only blue one, other
 * venues' buildings fall back to quiet massing and their pins to context dots.
 */
const detailRows = () => (venueLevel() ? venueRows(state.scopeRows) : state.rows);
/**
 * The rows whose mall is lit: the rows in detail. An open listing that stands alone is lit alone, and the malls round it join
 * the grey buildings: that close, a lit mall next door would fill the view.
 */
const litRows = () => (aloneOpen() ? [] : detailRows());

function updatePins() {
  if (!state.pins) return;
  const focused = [...detailRows()];
  const selected = state.selectedId ? rowById(state.selectedId) : null;
  if (selected && !focused.some(r => r.id === selected.id)) focused.push(selected);
  const focusIds = new Set(focused.map(r => r.id));
  state.pins.update(focused, {contextRows: state.scopeRows.filter(r => !focusIds.has(r.id))});
  if (state.selectedId) state.pins.select(state.selectedId);
}

/* ---------- breadcrumb ---------- */
/**
 * The venue level (ศูนย์การค้า / สถานที่) of the open venue or store: id is the
 * CityMETER Shopping Center id when the venue is a matched center, else '' with
 * the plain venue label. `point` is the venue's representative point (center
 * coordinates, else the first member row with a point) — the ย่าน crumb is decided
 * by point-in-polygon on it, never by name.
 */
function currentVenue() {
  const {mode, id, venue} = state.panel;
  if (mode === 'venue') {
    const c = state.data.centers.find(x => x.id === id) || null;
    const member = state.scopeRows.find(r => (id && r.mallId === id) || (!id && r.venue === venue)) || null;
    const label = c?.name || venue || member?.venue || '';
    if (!label) return null;
    const point = Number.isFinite(c?.latitude) && Number.isFinite(c?.longitude) ? c : (member && hasPoint(member) ? member : null);
    return {id: id || '', label, province: member?.province || '', point};
  }
  if (mode === 'store') {
    const r = rowById(id);
    if (!r) return null;
    const c = r.mallId ? state.data.centers.find(x => x.id === r.mallId) || null : null;
    const label = c?.name || r.venue || '';
    if (!label) return null;
    const point = Number.isFinite(c?.latitude) && Number.isFinite(c?.longitude) ? c : (hasPoint(r) ? r : null);
    return {id: r.mallId || '', label, province: r.province || '', point};
  }
  return null;
}
/** True when the camera is looking at one venue (venue mode, or a store inside a venue). */
const venueLevel = () => state.panel.mode === 'venue' || (state.panel.mode === 'store' && Boolean(currentVenue()));
/** The camera looks at one place: a venue, a shop inside one, or a shop that stands alone. */
const placeLevel = () => venueLevel() || aloneOpen();
/** A shop on a point of its own: in no linked mall, so its building is looked for under that point. */
const standsAlone = r => Boolean(r) && !r.mallId && hasPoint(r);
/** An open shop that stands alone: its own building is the place being looked at, as a mall is for the shops inside it. */
const aloneOpen = () => state.panel.mode === 'store' && standsAlone(rowById(state.panel.id));

function renderCrumbs() {
  const venue = currentVenue();
  const open = openArea(), area = open ? null : selectedNeighborhood() || (venue?.point ? assignNeighborhood(venue.point, state.neighborhoods) : null);
  const crumbs = buildBreadcrumb({area, provinceName: $('province').value, venue, ...openPath()});
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  // Tab title: what the view shows, then the product, ≤ 60 characters (LDS FAVICON-01, js/shell/title.js).
  const r = state.panel.mode === 'store' ? rowById(state.panel.id) : null;
  document.title = pageTitle(r ? storeTitle(r)
    : state.panel.mode === 'venue' && venue ? venue.label : `${$('brand').value ? brandName($('brand').value) : $('owner').value || 'ร้านแว่น'} ${crumbs[crumbs.length - 1].label}`);
  return crumbs;
}

/* ---------- panel ---------- */
// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one, or the shop, or the market without one that is open.
const market = createMarket({fetchJSON, dataset: 'opticalshops'});
/** The brands are counted over the page’s default view of the province, whatever the filters say: so is the section’s own count. */
function marketView() {
  if (state.panel.mode === 'area' && openArea()) return {code: `${provinceOfCode(areaCode())}/${state.area.sub ? 'S' : 'D'}/${areaCode()}`};
  const {mode, id} = state.panel, r = mode === 'store' && rowById(id), province = $('province').value;
  if (r) return hasPoint(r) ? {lon: r.longitude, lat: r.latitude, province: provinceByName(r.province)?.code || '', venueId: state.data.centers.find(c => c.id === r.mallId)?.externalId || r.mallId || ''} : {code: provinceByName(r.province)?.code || ''};
  const centre = mode === 'venue' && currentVenue(), hood = mode === 'neighborhood' && areaById(id)?.properties, p = centre?.point;
  if (p) return {lon: p.longitude, lat: p.latitude, province: provinceByName(centre.province)?.code || p.provinceCode || '', venueId: p.externalId || centre.id, self: false};
  if (Array.isArray(hood?.center)) return {lon: hood.center[0], lat: hood.center[1], province: hood.provinceCode || '', hoodId: hood.id, self: false};
  const gap = mode === 'gap' && state.gaps.find(g => g.id === id);
  if (gap) return {lon: gap.longitude, lat: gap.latitude, province: gap.provinceCode, district: gap.districtCode || ''};
  if (mode !== 'overview') return null;
  const brands = new Map();
  for (const x of filterRows(state.data.rows, {province})) brands.set(x.brand, (brands.get(x.brand) || 0) + 1);
  return {code: selectedProvinceCode() || 'TH', own: {brands: [...brands]}};
}

function renderPanel(summary = summarize(state.rows, state.data.centers)) {
  const view = $('panel-view');
  const mode = state.panel.mode;
  renderCrumbs();
  syncEyeToggle();
  let html = '';
  const profile = mode === 'area' ? areaProfile() : null;
  if (profile) html = areaView(profile);
  else if (mode === 'neighborhood' && state.lens === 'group') html = groupCard(areaById(state.panel.id));
  else if (mode === 'neighborhood') html = renderNeighborhood(buildNeighborhoodProfile(state.scopeRows, areaById(state.panel.id), state.neighborhoods, state.data.centers, SEGMENT_LIST));
  else if (mode === 'gap') html = renderGap(state.gaps.find(g => g.id === state.panel.id));
  else if (mode === 'venue') html = renderVenue(buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}));
  else if (mode === 'store') html = renderStore(buildStoreDetail(rowById(state.panel.id), {rows: state.scopeRows, geojson: state.neighborhoods, centers: state.data.centers}), {building: buildingLine(rowById(state.panel.id))});
  if (!html && state.lens === 'group') {
    const insight = topInsight(focusMode() === 'explicit' ? state.rows : state.baseRows, {explicit: focusMode() === 'explicit'});
    const gaps = $('where').value === 'mall' ? [] : gapsInScope(state.gaps, {provinceCode: selectedProvinceCode()});
    html = renderGroupOverview({stands: readStands(), insight, ...levelCtx(), summary: summarize(state.baseRows, state.data.centers), focusMode: focusMode(), areaModel: state.areaModel, asOf: state.data.meta?.asOf || '', builtOn: state.groups?.metadata?.builtOn || '', gaps, gapTotal: gaps.length,
      provinces: listedProvinces()});
    if (byLevel() && state.level) renderLevelCard(levelCardHtml(state.level, LANG)); else renderMapAha(insight);
  } else if (!html) {
    const insight = summarizeAreaInsight(focusMode() === 'explicit' ? state.rows : state.baseRows, state.neighborhoods);
    const overview = buildOverviewInsights(state.baseRows, state.neighborhoods, SEGMENT_LIST);
    html = renderOverview({stands: readStands(), insight, ...levelCtx(), overview, summary, focusMode: focusMode(), areaModel: state.areaModel, asOf: state.data.meta?.asOf || '', venues: overview.areaCount ? [] : rankVenues(state.rows, state.data.centers), view3d: state.view3d, provinces: listedProvinces()});
    if (byLevel() && state.level) renderLevelCard(levelCardHtml(state.level, LANG)); else renderMapAha(insight);
  } else if (profile) renderLevelCard(areaCardHtml(profile, LANG));
  else $('map-aha').hidden = true;
  view.innerHTML = html;
  market.mount(view, marketView());
  view.dataset.mode = mode;
  const key = `${mode}:${state.panel.id}:${state.panel.venue}:${$('province').value}`;
  if (key !== renderPanel.lastKey) $('panel').scrollTop = 0;
  renderPanel.lastKey = key;
}

function renderMapAha(insight) {
  const el = $('map-aha');
  // One brand or one company: the card says where its places are.
  if (state.stands) {
    el.hidden = $('panel').classList.contains('is-open');
    el.innerHTML = standsCard(state.stands, {unit: STANDS_UNIT, crumb: subjectName(), action: `<button type="button" class="btn" data-action="open-table">${LANG === 'en' ? 'See the list' : 'ดูรายชื่อ'}</button>`});
    return;
  }
  if (!insight.areas.length) { el.hidden = true; return; }
  const mode = focusMode();
  el.hidden = $('panel').classList.contains('is-open');
  const crumb = `<p class="map-aha-crumb">${esc(breadcrumbText(buildBreadcrumb({area: null, provinceName: $('province').value})))}</p>`;
  if (state.lens === 'group') {
    const top = insight.areas[0];
    el.innerHTML = mode === 'explicit'
      ? `<div>${crumb}<h2>กำลังสำรวจ ${num(insight.areas.length)} กลุ่ม</h2><p>${num(insight.pos)} สาขา · ${num(insight.brands)} แบรนด์</p></div><button type="button" class="btn" data-action="clear-focus">ดูทุกกลุ่ม</button>`
      : insight.place === 'mall'
        ? `<div>${crumb}<h2>ร้านแว่นในศูนย์การค้า ${num(insight.mall)} สาขา ใน ${num(insight.mallVenues)} สถานที่</h2><p>มากสุด: ${esc(top.name)} · ${num(top.pos)} สาขา</p></div>${mode === 'auto'
          ? '<button type="button" class="btn" data-action="clear-focus">ดูทุกกลุ่ม</button>'
          : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>'}`
      : `<div>${crumb}<h2>ร้านแว่นนอกห้าง ${num(Math.round(insight.share))}% อยู่ห่างตลาดไม่เกิน 300 ม.</h2><p>กลุ่มใหญ่สุด: ${esc(top.name)} · ${num(top.pos)} สาขา</p></div>${mode === 'auto'
        ? '<button type="button" class="btn" data-action="clear-focus">ดูทุกกลุ่ม</button>'
        : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>'}`;
    return;
  }
  el.innerHTML = mode === 'explicit'
    ? `<div>${crumb}<h2>กำลังสำรวจ ${num(insight.areas.length)} ย่าน</h2><p>${num(insight.brands)} แบรนด์ · ${num(insight.pos)} สาขา</p></div><button type="button" class="btn" data-action="clear-focus">ดูทุกย่าน</button>`
    : `<div>${crumb}<h2>${num(Math.round(insight.share))}% ของแบรนด์อยู่ใน ${num(insight.areas.length)} ย่าน</h2><p>${insight.areas.map(a => esc(a.name)).join(' · ')}</p></div>${mode === 'auto'
      ? '<button type="button" class="btn" data-action="clear-focus">ดูทุกย่าน</button>'
      : '<button type="button" class="btn primary" data-action="explore-top">โฟกัส</button>'}`;
}

function pushHistory() { state.history.push({...state.panel}); if (state.history.length > 20) state.history.shift(); }

function goBack() {
  // Every addressed level is a browser history entry (citymeter-shell): go up the way the browser's button does. A
  // venue without a host id has no address of its own, so its step back stays in the panel's own history.
  if (!(state.panel.mode === 'venue' && !state.panel.id) && nav.canGoBack()) { nav.back(); return; }
  // An area opened from a link: up to its district, then to its province.
  if (state.panel.mode === 'area') {
    state.area = state.area.sub ? {district: state.area.district, sub: ''} : noArea();
    state.history = [];
    update({fit: true});
    return;
  }
  const previous = state.history.pop();
  const leavingArea = state.panel.mode === 'neighborhood';
  if (!previous || previous.mode === 'overview') {
    $(areaField()).value = '';
    state.panel = overviewPanel();
    update({fit: leavingArea});
    return;
  }
  if (previous.mode === 'neighborhood') $(areaField()).value = previous.id;
  else if (leavingArea) $(areaField()).value = '';
  state.panel = previous;
  update();
}

function selectNeighborhood(id, {fromMap = false} = {}) {
  const feature = areaById(id);
  if (!feature) return;
  if (state.panel.mode !== 'neighborhood' || state.panel.id !== id) pushHistory();
  $(areaField()).value = id;
  state.focusAreaIds = [];
  state.area = noArea();
  state.panel = {mode: 'neighborhood', id, venue: ''};
  update();
  if (!fromMap) openMobilePanel();
  if (state.loaded) fitArea(feature);
}

function selectStore(id, {fly = true, showPopup = false, fromPin = false} = {}) {
  const r = rowById(id);
  if (!r) return;
  // An outlet outside the open area closes the area, so the path above the outlet stays true.
  const over = openArea();
  if (over && !isIn(r, placesOf(over.province), over.code)) { state.area = noArea(); state.panel = basePanel(); update(); }
  if (state.panel.mode !== 'store') pushHistory();
  state.panel = {mode: 'store', id, venue: ''};
  state.selectedId = id;
  state.pins?.select(id);
  renderPanel();
  saveURL();
  if (state.loaded) { updatePins(); updateSpatialLayers(); }
  if (hasPoint(r) && state.loaded) {
    // A pin click keeps the camera unless the level's preset changed (e.g. model → eye when the store is inside a venue): then re-frame on the store.
    // A shop on a point of its own is always framed, for its building (frameStore).
    if (fly || standsAlone(r) || cameraPreset() !== state.lastPreset) frameStore(r, {offset: sheetOffset()});
    state.lastPreset = cameraPreset();
    state.popup?.remove(); state.popup = null;
    // Its card would stand over the building it points at: the panel says the same.
    if (showPopup && !mobilePortrait() && !standsAlone(r)) {
      const wrap = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p');
      wrap.innerHTML = brandLogoMarkup(r.brand, {className: 'popup-logo'});
      h.textContent = r.brand;
      p.textContent = `${r.name || r.venue}${isClosed(r) ? ' · ปิดถาวร' : ''}`;
      wrap.append(h, p);
      state.popup = new maplibregl.Popup({maxWidth: '280px', offset: 14, closeButton: true}).setLngLat([r.longitude, r.latitude]).setDOMContent(wrap).addTo(state.map);
    }
  } else if (state.loaded) {
    state.popup?.remove(); state.popup = null;
    if (fly) frameStore(r);
    state.lastPreset = cameraPreset();
  }
  if (!fromPin || mobilePortrait()) openMobilePanel();
  announce(`เลือก ${r.brand} ${r.name || r.venue}`);
}

function selectVenue(mallId, venue) {
  pushHistory();
  state.panel = {mode: 'venue', id: mallId || '', venue: venue || ''};
  state.selectedId = '';
  state.pins?.select('');
  renderPanel();
  saveURL();
  if (state.loaded) { updatePins(); updateSpatialLayers(); }
  const profile = buildVenueProfile(state.scopeRows, {mallId, venue, centers: state.data.centers, geojson: state.neighborhoods});
  if (state.loaded) { frameVenue(profile); state.lastPreset = cameraPreset(); }
  openMobilePanel();
}

/**
 * Frame the venue: its host building(s) when the data layer has them — every
 * footprint vertex AND every roof vertex (vertex + display height) inside the
 * padded viewport, so the whole solid is in the frame; a very tall tower may
 * push the camera out by at most one zoom level beyond the footprint fit so the
 * pins stay readable (the x-ray keeps the mass visible either way). Else the
 * venue point.
 */
function frameVenue(profile, {animate: anim = animate(), instant = false} = {}) {
  const map = state.map, preset = cameraPreset();
  const targets = venueTargets(state.buildings?.displayedFeatures() || []);
  const id = `${state.panel.id}|${state.panel.venue}`;
  state.framed = {id, targets: targets.length, moved: false, refits: state.framed?.id === id ? state.framed.refits : 0};
  if (targets.length && preset !== 'plan' && !mobilePortrait()) { frameSolid(targets, {preset, maxZoom: 17.6, animate: anim && !instant}); return; }
  if (profile && Number.isFinite(profile.latitude)) framePoint(map, [profile.longitude, profile.latitude], {preset, zoom: LOOK.open.zoom, offset: sheetOffset(), animate: anim && !instant});
}

/** The walls and the roof of some buildings (`{ring, height}`) and the ground `points` inside the padded view; `side`: the share of the view kept free on each side of a building of its own, which is framed with its roof however tall it is, because its pin stands there. */
function frameSolid(targets, {preset, maxZoom, points = [], side = 0, animate: anim = animate()} = {}) {
  const map = state.map, ground = [...targets.flatMap(t => t.ring), ...points].map(([lng, lat]) => [lng, lat, 0]);
  const roof = targets.flatMap(t => t.ring.map(([lng, lat]) => [lng, lat, t.height]));
  const bounds = ground.reduce((b, p) => b.extend([p[0], p[1]]), new maplibregl.LngLatBounds([ground[0][0], ground[0][1]], [ground[0][0], ground[0][1]]));
  const {clientHeight: h, clientWidth: w} = map.getContainer(), free = Math.max(48, Math.round(w * side));
  const padding = {top: Math.round(h * Math.max(side, preset === 'eye' ? 0.12 : 0.1)), bottom: Math.max(48, Math.round(h * side)), left: free, right: free};
  const foot = fitPitched(map, bounds, {preset, points: ground, padding, maxZoom, minZoom: 14.5, apply: false});
  fitPitched(map, bounds, {preset, points: [...ground, ...roof], padding, maxZoom, minZoom: side ? 14.5 : Math.max(14.5, (foot?.zoom ?? maxZoom) - 1), animate: anim});
}

/** Focus the top three areas of the current scope (auto mode; URL stays clean). */
function exploreTop() {
  // Where districts or subdistricts carry the map nothing is in focus by itself: the press names the areas (?focus=a,b,c).
  state.focusAreaIds = byLevel() ? topInsight(state.baseRows).areaIds : [];
  state.area = noArea();
  state.autoFocus = true; update({fit: true}); closeMobilePanel(); 
}
/** Show every area with detail (no quiet context) — ?areas=all. */
function clearFocus() { state.autoFocus = false; state.focusAreaIds = []; update({fit: true}); }

/** Drill down into a province frame: the จังหวัด filter, overview panel, camera on the province's rows. */
function selectProvince(code) {
  const name = provinceNameFrom(code);
  if (!name || ![...$('province').options].some(o => o.value === name)) return;
  $('province').value = name;
  $(areaField()).value = '';
  state.focusAreaIds = [];
  state.area = noArea();
  state.panel = overviewPanel();
  state.history = [];
  update({fit: true});
  announce(`จังหวัด${provinceByName(name)?.th || name}`);
}

/** Close what is open in the panel; `keepArea`: the open district or subdistrict stays (a filter pressed inside it). */
function resetToOverview({fit = true, keepArea = false} = {}) {
  state.focusAreaIds = [];
  if (!keepArea) state.area = noArea();
  state.panel = basePanel();
  state.history = [];
  update({fit});
}

function clearFilter(key) {
  if (key === 'all') { $('filters').reset(); $('cohort').value = DEFAULT_COHORT; resetToOverview(); return; }
  if (key === 'neighborhood' || key === 'group') { $(key).value = ''; resetToOverview(); return; }
  $(key).value = key === 'cohort' ? DEFAULT_COHORT : '';
  if (key === 'province') state.area = noArea();
  update({fit: key !== 'search'});
}

function onPanelAction(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const {action, id, value} = target.dataset;
  switch (action) {
    case 'select-area': selectNeighborhood(id); break;
    case 'select-district': case 'select-subarea': case 'crumb-area': case 'crumb-sub': selectArea(id); break;
    case 'select-store': selectStore(id); break;
    case 'select-venue': selectVenue(id, value); break;
    case 'open-group': $('brand').value = ''; $('owner').value = value; $(areaField()).value = ''; resetToOverview({keepArea: true}); break;
    case 'search-brand': $('brand').value = brandId(value); $('owner').value = ''; $(areaField()).value = ''; resetToOverview({keepArea: true}); break;
    case 'select-gap': selectGap(id); break;
    case 'open-hood': setLens('hood', {open: id}); break;
    case 'set-lens': setLens(value); break;
    case 'back': goBack(); break;
    case 'explore-top': exploreTop(); break;
    case 'clear-focus': clearFocus(); break;
    case 'open-charts': openInsights(true); closeMobilePanel(); break;
    case 'open-table': $('results').hidden = false; closeMobilePanel(); $('toggle-table').focus({preventScroll: true}); break;
    case 'clear-filter': clearFilter(id); break;
    case 'crumb-country': $('province').value = ''; $(areaField()).value = ''; resetToOverview(); break;
    case 'crumb-province': { const name = provinceNameFrom(id); if ([...$('province').options].some(o => o.value === name)) $('province').value = name; $(areaField()).value = ''; resetToOverview(); break; }
    case 'select-province': selectProvince(id); break;
    case 'crumb-zone': selectNeighborhood(id); break;
    case 'crumb-site': selectVenue(id, value); break;
    case 'crumb-expand': { const ol = target.closest('.crumbs'); ol.classList.add('is-expanded'); target.setAttribute('aria-expanded', 'true'); ol.querySelector('.crumb:not(.crumb-more)')?.focus({preventScroll: true}); break; }
    case 'toggle-3d': toggle3d(); break;
    default: break;
  }
}

/* ---------- กลุ่มร้านแว่น lens ---------- */
/** The first finding of the lens on screen: กลุ่มร้านแว่น (js/groups.js) or the registry ย่าน (js/area-insight.js). */
function topInsight(rows, {explicit = false} = {}) {
  if (state.lens !== 'group') return summarizeAreaInsight(rows, state.neighborhoods);
  const insight = summarizeGroupInsight(rows, state.neighborhoods, {byId: state.groupIndex, likelyVenue: state.likelyVenue, place: $('where').value});
  if (!explicit) return insight;
  // Areas the reader chose: every one of them, by shops.
  const chosen = insight.ranked.filter(a => state.focusAreaIds.includes(a.id));
  return {...insight, areas: chosen, areaIds: chosen.map(a => a.id), pos: chosen.reduce((n, a) => n + a.pos, 0), brands: new Set(chosen.flatMap(a => a.rows.map(r => r.brand))).size};
}

/** One group's card: its shops in the current filters, rank by shops among the groups in view, its registry ย่าน. */
function groupCard(feature) {
  if (!feature) return '';
  const profile = buildNeighborhoodProfile(state.scopeRows, feature, state.neighborhoods, state.data.centers, SEGMENT_LIST);
  if (!profile) return '';
  const id = areaKey(feature);
  profile.rows = state.scopeRows.filter(r => r.groupId === id);
  profile.pos = profile.rows.length;
  profile.brands = new Set(profile.rows.map(r => r.brand)).size;
  const ranked = summarizeGroupInsight(state.scopeRows, state.neighborhoods, {byId: state.groupIndex, likelyVenue: state.likelyVenue}).ranked;
  const hood = state.hoods?.features.find(f => areaKey(f) === feature.properties.registryAreaId);
  return renderGroup(profile, feature, {rank: ranked.findIndex(a => a.id === id) + 1, total: ranked.length, registryName: hood?.properties?.name || ''});
}

/** Words of the page that name the area unit follow the lens (Thai here; js/lang-en.js has the English). */
function syncLensWords() {
  const group = state.lens === 'group';
  for (const b of document.querySelectorAll('[data-lens]')) b.setAttribute('aria-pressed', String(b.dataset.lens === state.lens));
  $('neighborhood-filter').hidden = group;
  $('group-filter').hidden = !group || !state.groups;
  $('toggle-neighborhoods').textContent = group ? 'กลุ่ม' : 'ย่าน';
  $('insight-title').textContent = group ? 'เปรียบเทียบกลุ่ม' : 'เปรียบเทียบย่าน';
  $('tab-centers').textContent = group ? 'กลุ่มที่มีสาขา' : 'ย่านที่มีแบรนด์';
  $('tab-mix').textContent = group ? 'ประเภทร้านในกลุ่ม' : 'ประเภทร้านในย่าน';
  $('table-area-head').textContent = group ? 'กลุ่ม' : 'ย่าน';
  document.querySelector('.legend-massing-item.is-focus-item').lastChild.textContent = group ? 'อาคารในกลุ่มที่โฟกัส' : 'อาคารในย่านโฟกัส';
}

/** Point the rows, the area set, the charts and the words at a lens (no render: callers update). */
function setLensState(lens) {
  state.lens = lens === 'group' && state.groups ? 'group' : 'hood';
  useLens(state.data.rows, state.lens);
  state.neighborhoods = state.lens === 'group' ? state.groups : state.hoods;
  setChartUnit({word: unitWord(), metric: areaMetric()});
  setPanelUnit(state.lens);
  syncLensWords();
}

/** Switch the lens from the page: start again from its first view; `open` opens one area of the new lens. */
function setLens(lens, {open = ''} = {}) {
  if (lens !== 'group' && lens !== 'hood') return;
  if (lens === state.lens && !open) return;
  $('neighborhood').value = ''; $('group').value = '';
  setLensState(lens);
  Object.assign(state, {focusAreaIds: [], autoFocus: true, panel: overviewPanel(), history: []});
  if (state.loaded) { installAreaLayers(); installLabels(); updateSpatialLayers(); }
  if (open && areaById(open)) { selectNeighborhood(open); return; }
  update({fit: true});
  announce(state.lens === 'group' ? 'แบ่งร้านตามกลุ่มร้านแว่น' : 'แบ่งร้านตามย่าน');
}

/** (Re)install the area layers for the lens: groups by shops with a line per kind, ย่าน by brands. */
function installAreaLayers() {
  if (!state.map) return;
  state.areaLayers?.dispose();
  const group = state.lens === 'group';
  state.areaLayers = installNeighborhoodLayers(state.map, state.neighborhoods, {onSelect: id => selectNeighborhood(id, {fromMap: true}), ...(group ? {credit: GROUP_CREDIT, metric: 'pos', kinds: true} : {})});
  state.installedLens = state.lens;
}

function installLabels() {
  if (!state.map) return;
  state.labels?.dispose();
  const group = state.lens === 'group';
  state.labels = installNeighborhoodLabels(state.map, $('map'), {onSelect: id => selectNeighborhood(id, {fromMap: true}), reservedBottom: bottomSpace,
    ...(group ? {hostId: 'group-labels', hostLabel: 'กลุ่มร้านแว่นบนแผนที่', verb: 'กดเพื่อสำรวจกลุ่ม', reading: SHOPS_FIRST} : {})});
  state.labelsLens = state.lens;
}

/** A market without an optical shop: its card, and the camera on its point. */
function selectGap(id, {fromMap = false} = {}) {
  const g = state.gaps.find(x => x.id === id);
  if (!g) return;
  if (state.panel.mode !== 'gap' || state.panel.id !== id) pushHistory();
  state.panel = {mode: 'gap', id, venue: ''};
  state.selectedId = '';
  renderPanel();
  saveURL();
  if (state.loaded) {
    updateSpatialLayers();
    framePoint(state.map, [g.longitude, g.latitude], {preset: cameraPreset(), zoom: 16, offset: sheetOffset(), animate: animate()});
    state.lastPreset = cameraPreset();
  }
  if (!fromMap || mobilePortrait()) openMobilePanel();
  announce(`ตลาดที่ยังไม่มีร้านแว่น ${g.name}`);
}

/* ---------- legend ---------- */
/** Country/region zooms read the province frames; from PROVINCE_FILL_MAX_ZOOM the neighborhoods carry the scale. */
const provinceZoom = () => Boolean(state.provinceModel) && (state.map?.getZoom?.() ?? 12) < PROVINCE_FILL_MAX_ZOOM;
function renderLegend() {
  if (renderLevelKey()) return;
  const atProvince = provinceZoom();
  const model = atProvince ? state.provinceModel : state.areaModel;
  const steps = $('legend-steps');
  const groups = !atProvince && state.lens === 'group';
  $('legend-title').textContent = atProvince ? (model?.places ? 'จังหวัด · จำนวนสาขา' : 'จังหวัด · จำนวนแบรนด์') : groups ? 'กลุ่มร้านแว่น · จำนวนสาขา' : 'ย่าน · จำนวนแบรนด์';
  const unit = atProvince ? 'จังหวัด' : unitWord();
  $('legend-kinds').hidden = state.lens !== 'group';
  if (!model || !model.classes?.levels?.length) { steps.innerHTML = groups ? '<span class="hint">ไม่มีกลุ่มที่มีสาขาในตัวกรองนี้</span>' : `<span class="hint">ไม่มี${unit}ที่มีแบรนด์ในตัวกรองนี้</span>`; }
  else if (groups) {
    steps.innerHTML = rampLegendHTML(model.classes, {zero: model.zeroCount > 0, zeroTitle: 'กลุ่มที่ไม่พบสาขาในตัวกรองนี้'});
    $('legend-areas').title = `สาขาต่อกลุ่ม · ${model.classes.steps} ระดับสีตามลำดับค่า ${num(model.classes.min)}–${num(model.classes.max)} · นอกกลุ่มไม่ระบายสี · สีเดียวกันทั้งสองธีม`;
  } else {
    steps.innerHTML = rampLegendHTML(model.classes, {zero: model.zeroCount > 0, zeroTitle: `${unit}ในชุดนี้ที่ไม่พบแบรนด์ในตัวกรองนี้`});
    $('legend-areas').title = `แบรนด์ไม่ซ้ำต่อ${unit} · ${model.classes.steps} ระดับสีตามลำดับค่า ${num(model.classes.min)}–${num(model.classes.max)} · นอกขอบเขต${unit}ไม่ระบายสี · สีเดียวกันทั้งสองธีม`;
  }
  document.querySelector('.map-panel').classList.toggle('is-3d', state.view3d);
  document.querySelector('.map-panel').classList.toggle('is-province-zoom', atProvince);
}

/* ---------- charts ---------- */
let chartDispose = null;
function drawChart() {
  if (!state.data) return;
  chartDispose?.(); chartDispose = null;
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-selected', String(b.dataset.view === state.view));
  $('chart').setAttribute('aria-labelledby', 'tab-' + state.view);
  const narrowed = selectedNeighborhood() || state.focusIds.length;
  $('chart-scope').textContent = `${num(state.scopeRows.length)} สาขาในตัวกรอง${narrowed ? ` · ทุก${unitWord()}` : ''}`;
  setChartUnit({word: unitWord(), metric: areaMetric()});
  if ($('insight-content').hidden) return;
  chartDispose = renderInsightChart({elementId: 'chart', view: state.view, rows: state.scopeRows, segments: SEGMENT_LIST, neighborhoods: state.neighborhoods, theme: theme(), selectedAreaId: areaKey(selectedNeighborhood())}, selection => {
    if (selection.type === 'resetAreas') { $(areaField()).value = ''; resetToOverview(); return; }
    if (selection.type === 'neighborhood') selectNeighborhood(selection.id, {fromMap: true});
  });
}

function openInsights(open) {
  $('insight-content').hidden = !open;
  $('insights').classList.toggle('is-collapsed', !open);
  $('toggle-insights').setAttribute('aria-expanded', String(open));
  $('toggle-insights').textContent = open ? 'ย่อกราฟ' : 'เปิดกราฟ';
  requestAnimationFrame(() => { syncBottomPanel(); drawChart(); });
}

function syncBottomPanel() {
  document.documentElement.style.setProperty('--bottom-panel-height', `${$('insights').getBoundingClientRect().height}px`);
  state.pins?.layout();
  state.labels?.layout();
  state.subLayers?.layout();
}

/* ---------- table ---------- */
function renderTable() {
  const pageSize = 25, start = state.page * pageSize, rs = state.rows.slice(start, start + pageSize);
  $('result-rows').innerHTML = rs.map(r => {
    const area = assignNeighborhood(r, state.neighborhoods);
    return `<tr><td><button type="button" class="row-name brand-row" data-id="${esc(r.id)}">${brandLogoMarkup(r.brand)}<span>${esc(r.brand)}</span></button><small>${esc(r.name)}</small></td>
      <td>${esc(r.venue || CHANNELS[r.channel] || '')}<small>${esc(provinceByName(r.province)?.th || r.province || 'ไม่ระบุจังหวัด')}</small></td>
      <td>${area ? esc(area.properties.name) : `<span class="hint">${hasPoint(r) ? (state.lens === 'group' ? 'ไม่อยู่ในกลุ่ม' : 'นอกย่าน') : 'ไม่มีพิกัด'}</span>`}</td>
      <td>${statusPill(describeStatus(r))}</td>
      <td><small>${esc(PLACES[r.place] || '')}${hasPoint(r) ? '' : ' · ไม่มีหมุด'}</small></td>
      <td class="links">${sourceLink(r, 'source', 'รายการ', {brief: true})}${sourceLink(r, 'statusSource', 'สถานะ', {brief: true})}</td></tr>`;
  }).join('') || '<tr><td colspan="6">ไม่พบสาขาตามตัวกรอง</td></tr>';
  $('page-label').textContent = state.rows.length ? `${num(start + 1)}–${num(Math.min(start + pageSize, state.rows.length))} / ${num(state.rows.length)}` : '0 สาขา';
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = start + pageSize >= state.rows.length;
  for (const b of $('result-rows').querySelectorAll('[data-id]')) b.onclick = () => { selectStore(b.dataset.id); $('panel').scrollTop = 0; };
}

/* ---------- map ---------- */
function cameraPadding() {
  const height = $('map').clientHeight, panel = $('insights').getBoundingClientRect().height;
  const edge = Math.min(48, Math.max(12, (height - panel) / 6));
  const mapTop = $('map').getBoundingClientRect().top, toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const aha = $('map-aha'), legend = $('map-legend');
  const chromeTop = !aha.hidden && aha.offsetHeight ? aha.getBoundingClientRect().top : legend.offsetHeight ? legend.getBoundingClientRect().top : null;
  let bottom = chromeTop != null ? height - (chromeTop - mapTop) + 12 : panel + edge;
  if (mobilePortrait() && $('panel').classList.contains('is-open')) bottom = Math.max(bottom, Math.round(window.innerHeight * 0.64) - (window.innerHeight - height - mapTop) + 8);
  return {top: Math.max(edge, toolbar.bottom - mapTop + 12), left: edge, right: edge, bottom: Math.min(height * 0.7, bottom)};
}

/**
 * Padding for pitched fits. The first view here frames three neighbourhoods that can lie 15 km apart (Luxury Brands'
 * three touched), so the near ones would land under the legend: the bottom edge stops above the legend and its status
 * chip, as cameraPadding does, and never takes more than half the map.
 */
function pitchedPadding() {
  const map = $('map').getBoundingClientRect(), toolbar = document.querySelector('.map-toolbar').getBoundingClientRect();
  const legend = $('map-legend'), status = $('map-status');
  const tops = [legend, status].filter(e => e && !e.hidden && e.offsetHeight).map(e => e.getBoundingClientRect().top - map.top);
  const chrome = tops.length ? map.height - Math.min(...tops) + 12 : 0;
  const bottom = Math.max(Math.round($('insights').getBoundingClientRect().height + 40), Math.round(chrome));
  return {top: Math.round(toolbar.bottom - map.top + 12), bottom: Math.min(Math.round(map.height * 0.5), bottom), left: 24, right: 24};
}

function vertices(features) {
  const out = [];
  const walk = v => { if (typeof v[0] === 'number') out.push(v); else v.forEach(walk); };
  for (const f of features) walk(f.geometry.coordinates);
  return out;
}

/**
 * Frame one neighborhood. On a phone with the sheet open only the strip above the
 * sheet is visible, so the fit is a flat plan there; the 3D preset is applied when
 * the sheet closes (closeMobilePanel → fitMap).
 */
function fitArea(feature, {instant = false} = {}) {
  const sheetOpen = mobilePortrait() && $('panel').classList.contains('is-open');
  const preset = sheetOpen ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  // Fill the frame with the area outline: zoom is only bounded by the outline vertices and the chrome padding.
  fitPitched(state.map, featureBounds(feature, maplibregl.LngLatBounds), {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom: 17.5, animate: animate() && !instant, points: vertices([feature]), shift: mobilePortrait() ? -0.08 : null});
}

function fitMap({instant = false} = {}) {
  if (!state.loaded) return;
  if (byLevel() && fitLevel({instant})) return;
  const rs = state.rows.filter(hasPoint);
  const area = selectedNeighborhood();
  const b = area ? featureBounds(area, maplibregl.LngLatBounds) : new maplibregl.LngLatBounds();
  const focusFeatures = area ? [area] : state.neighborhoods.features.filter(f => state.focusIds.includes(areaKey(f)));
  if (!area) {
    if (!rs.length && !state.focusIds.length) return;
    for (const f of focusFeatures) featureBounds(f, maplibregl.LngLatBounds).toArray().forEach(p => b.extend(p));
    rs.forEach(r => b.extend([r.longitude, r.latitude]));
  }
  if (area) { fitArea(area, {instant}); return; }
  const wide = b.getNorth() - b.getSouth() > 0.3 || b.getEast() - b.getWest() > 0.3;
  const preset = wide ? 'plan' : cameraPreset();
  const pitched = preset !== 'plan' && !mobilePortrait();
  const points = focusFeatures.length && rs.every(r => assignNeighborhood(r, state.neighborhoods)) ? vertices(focusFeatures) : null;
  // One small focused group (the group lens's first view) reads closer than three neighbourhoods do.
  const maxZoom = state.lens === 'group' && focusFeatures.length === 1 ? 16.2 : 15;
  fitPitched(state.map, b, {preset, padding: pitched ? pitchedPadding() : cameraPadding(), maxZoom, animate: animate() && !instant, points, shift: mobilePortrait() && !wide ? -0.12 : null});
}

/** Rows for the province frames: the current filters WITHOUT the province filter, so every frame keeps its own count. */
const provinceScopeRows = () => filterRows(state.data.rows, {...values(), province: '', neighborhoodIds: null});
const selectedProvinceCode = () => provinceByName($('province').value)?.code || '';
/** The province frames under the filters as they stand now (null without the outlines); `update` calls it before the panel is drawn. */
function provinceModelNow() {
  try { return state.provinces?.features?.length ? buildProvinceModel(provinceScopeRows(), state.provinces) : null; } catch { return null; }
}
/** The panel's province list: none while a province is chosen. */
const listedProvinces = () => ($('province').value ? [] : provinceRanking(state.provinceModel));

/** The places whose buildings are coloured: those that pass the filters, while none is open. The grey buildings leave them out. */
const litPlaces = v => (/store|venue/.test(state.panel.mode) ? [] : state.scopeRows.filter(r => r.longitude >= v.west && r.longitude <= v.east && r.latitude >= v.south && r.latitude <= v.north && standsAlone(r)).map(r => ({id: r.id, lon: r.longitude, lat: r.latitude, province: provinceByName(r.province)?.code || ''})));
const litRings = () => state.lit?.rings() || [];
function updateSpatialLayers() {
  if (!state.loaded) return;
  state.lit?.update();
  const feature = selectedNeighborhood();
  const code = selectedProvinceCode();
  const level = levelOnMap(), open = openArea();
  const pm = state.provinceLayers?.update({rows: provinceScopeRows(), selectedCode: code, visible: true, open: Boolean(level)}) || null;
  state.provinceModel = pm;
  state.provinceLabels?.update(pm ? pm.provinces.filter(p => !level || p.code !== code) : [], {selectedId: code, visible: true, LngLatBounds: maplibregl.LngLatBounds});
  if (pm) renderLegend();
  // The districts of the province or the subdistricts of the open district; inside a subdistrict only its own colour stays.
  const inside = open?.level === 'S' ? open.code : '';
  state.subLayers?.update(level ? {areas: level.areas, countOf: level.n, colorOf: level.colorOf, unplaced: level.lost, selected: inside, fill: inside ? c => c === inside : true, unit: LANG === 'en' ? 'outlets' : 'สาขา', frame: level.level === 'S'} : {areas: []});
  state.buildings?.update({rows: litRows(), enabled: true, theme: theme()});
  state.campus?.update({venues: campusVenues()});
  state.placeBuildings?.update({places: lonePlaces()});
  const selectedId = areaKey(feature);
  if (state.installedLens !== state.lens) installAreaLayers();
  if (state.labelsLens !== state.lens) installLabels();
  state.gapLayer?.update({gaps: !level && state.lens === 'group' && $('where').value !== 'mall' ? gapsInScope(state.gaps, {provinceCode: code}) : [], selectedId: state.panel.mode === 'gap' ? state.panel.id : ''});
  // Where a level carries the colours a neighbourhood is an outline without a label.
  const model = state.areaLayers?.update({rows: state.scopeRows, selectedId, visible: state.showNeighborhoods, focusIds: level ? [NO_FOCUS] : state.focusIds});
  state.labels?.update(model ? model.areas : [], {selectedId, visible: state.showNeighborhoods && !level, LngLatBounds: maplibregl.LngLatBounds});
  const focusFeatures = feature ? [feature] : state.focusIds.map(areaById).filter(Boolean);
  const hostFeatures = drawnBuildings();
  // City-tier fade anchors: the open shop, else the focused areas (or every area when nothing is focused) — far from them the city fades out.
  const anchorFeatures = focusFeatures.length ? focusFeatures : state.neighborhoods.features, shop = state.panel.mode === 'store' ? rowById(state.panel.id) : null;
  state.massing?.update({
    regions: [...(open?.level === 'S' && open.areaSqm <= FOCUS_AREA_SQM ? open.units.flatMap(u => u.shapes.map(p => lonLatRing(p[0]))) : focusFeatures.flatMap(outerRings)), ...roundOpen(hostFeatures)],
    hosts: [...hostFeatures.flatMap(f => (f._ring ? [f._ring] : outerRings(f))), ...litRings()],
    anchors: shop && hasPoint(shop) ? [[shop.longitude, shop.latitude]] : open ? open.units.map(u => u.label) : level ? level.areas.map(a => a.label) : anchorFeatures.map(f => featureBounds(f, maplibregl.LngLatBounds).getCenter().toArray()),
    enabled: true, city: state.view3d, zoom: state.map.getZoom(), latitude: state.map.getCenter().lat,
  })?.catch(e => console.warn('Massing', e));
  // Venue-level two-point view: surroundings very quiet, buildings hiding the venue see-through.
  state.massing?.setScene(cameraPreset() === 'eye' ? 'eye' : 'default', venueTargets(hostFeatures));
  // Venue x-ray: the venue's own solid is always drawn on top in 3D (never hidden by massing).
  const hostColors = () => { const s = getComputedStyle(document.documentElement); return {fill: s.getPropertyValue('--map-active-layer').trim(), stroke: s.getPropertyValue('--map-selected-stroke').trim()}; };
  state.xray?.update((placeLevel() ? venueHostFeatures(hostFeatures).filter(f => f.properties?.render_as === 'extrusion') : []).map(solidShape), {colors: hostColors()});
  state.xray?.setEnabled(state.view3d);
  state.roofs = roofsOpen();
  state.pins?.layout();
}

const asList = value => Array.isArray(value) ? value : (typeof value === 'string' ? (() => { try { const x = JSON.parse(value); return Array.isArray(x) ? x : []; } catch { return []; } })() : []);
/** A lit building as it is drawn, for the x-ray: a mall's in the corner of its family, a single shop's as the shell shaped it. */
const solidShape = f => (f.properties?.geometry_role === 'place_building' ? f : state.buildings?.drawnShape(f) || f);
/** The solid neighbours of what is open (js/look.js): the area round the open shop's pin, or round the open venue and its buildings. */
function roundOpen(hostFeatures) {
  const r = state.panel.mode === 'store' ? rowById(state.panel.id) : null, at = venueLevel() ? currentVenue()?.point : null;
  const ring = LOOK.around([[r?.longitude, r?.latitude], [at?.longitude, at?.latitude], ...(venueLevel() ? venueHostFeatures(hostFeatures).flatMap(outerRings).flat() : [])]);
  return ring ? [ring] : [];
}
/** Host building features (footprint + parts) of the venue being looked at, or the building of an open shop that stands alone. */
function venueHostFeatures(hostFeatures) {
  if (aloneOpen()) return openBuildings();
  const v = currentVenue();
  if (!v) return [];
  return hostFeatures.filter(f => (v.id && asList(f.properties?.mall_ids).includes(v.id)) || asList(f.properties?.venue_names).includes(v.label));
}
/* ---------- the building of a shop that stands alone (js/shell/venue-campus.js installPlaceBuildings) ---------- */
/** What is looked for: the open shop, in no other view. A building the page's data already ties to it (data/venue-buildings.geojson, `points`) goes before what its own point stands in. */
function lonePlaces() {
  const r = aloneOpen() ? rowById(state.panel.id) : null;
  if (!r) return [];
  const known = state.buildingData.features.filter(f => f.properties?.geometry_role === 'host_building_footprint_not_shop_unit' && asList(f.properties.outlet_ids).includes(r.id));
  return [{id: r.id, lon: r.longitude, lat: r.latitude, province: provinceByName(r.province)?.code || '', rowIds: [r.id], label: r.venue || r.name || r.brand,
    points: known.flatMap(outerRings).map(outer => interiorPoint({outer, holes: []}))}];
}
/** The building of the open shop that stands alone ([] while it is looked for, and in every other view). */
const openBuildings = () => (aloneOpen() ? state.placeBuildings?.features() || [] : []);
/** Every building drawn in the pins' colour: the malls' (js/buildings.js) and that one. */
const drawnBuildings = () => [...(state.buildings?.displayedFeatures() || []), ...openBuildings()];
/** The pins that stand on its roof: the shop's own (`apart`: the building is only the nearest one) and every other whose point lies in it. */
function roofsOpen() {
  const out = new Map(), parts = openBuildings(), own = parts.length ? state.placeBuildings.anchorOf(state.panel.id) : null;
  if (!own) return out;
  const stand = (lon, lat, top) => (state.view3d ? [lon, lat, top] : [lon, lat]);
  for (const r of state.scopeRows) {
    const under = hasPoint(r) ? parts.filter(f => pointInRing([r.longitude, r.latitude], f._ring)) : [];
    if (under.length) out.set(r.id, {at: stand(r.longitude, r.latitude, Math.max(...under.map(f => f.properties.display_height_m)))});
  }
  return out.set(state.panel.id, {at: stand(...own), apart: state.placeBuildings.stateOf(state.panel.id)?.how === 'nearest'});
}
/** Which building on the map is this shop's, and how it was found; null for a shop in a mall or without a point. */
function buildingLine(r) {
  if (!standsAlone(r)) return null;
  const en = LANG === 'en', s = state.placeBuildings?.stateOf(r.id);
  if (state.mapFailed) return en ? 'The map did not load' : 'โหลดแผนที่ไม่สำเร็จ';
  return s ? buildingWords(s, {lang: LANG}) : en ? 'Reading the buildings on the map' : 'กำลังอ่านอาคารในแผนที่';
}
function syncBuildingLine() {
  const el = $('store-building'), line = el ? buildingLine(rowById(state.panel.id)) : null;
  if (line && el.textContent !== line) el.textContent = line;
}

/** The malls of the rows on view, one entry each, at the mall's own point: what js/shell/venue-campus.js looks for. */
function campusVenues() {
  const out = new Map(), centers = new Map(state.data.centers.map(c => [c.id, c]));
  for (const r of litRows()) {
    if (!r.mallId) continue;
    const seen = out.get(r.mallId);
    if (seen) { seen.rowIds.push(r.id); continue; }
    const c = centers.get(r.mallId), at = Number.isFinite(c?.latitude) && Number.isFinite(c?.longitude) ? c : hasPoint(r) ? r : null;
    if (at) out.set(r.mallId, {id: r.mallId, siteId: c?.externalId || r.mallId, label: c?.name || r.venue || '', lon: at.longitude, lat: at.latitude,
      province: c?.provinceCode || provinceByName(r.province)?.code || '', rowIds: [r.id]});
  }
  return [...out.values()];
}
/** The campus of the open venue, or the building of an open shop that stands alone, arrived after the camera did: frame it again, unless the reader has moved the map. */
function refitVenue() {
  const f = state.framed, alone = aloneOpen();
  if (!(alone || state.panel.mode === 'venue') || !f || f.id !== (alone ? `store:${state.panel.id}` : `${state.panel.id}|${state.panel.venue}`) || f.moved || f.refits >= 2) return;
  const n = venueTargets(drawnBuildings()).length;
  if (n === f.targets) return;
  f.refits++;
  if (alone) frameStore(rowById(state.panel.id), {offset: sheetOffset()});
  else frameVenue(buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}));
}
/** Host building rings (+ display height) of the venue being looked at — the occlusion and framing targets. */
function venueTargets(hostFeatures) {
  return venueHostFeatures(hostFeatures).flatMap(f => outerRings(f).map(ring => ({ring, height: Number(f.properties?.display_height_m) || 3})));
}

/** Is there a building drawn as data under a point of the screen? It is pressed before the area it stands in. */
function buildingAt(point) {
  const layers = Object.values(HOST_LAYERS).filter(id => state.map.getLayer(id));
  return Boolean(state.xray?.hitTest?.([point.x, point.y])) || (layers.length > 0 && state.map.queryRenderedFeatures([point.x, point.y], {layers}).length > 0);
}
/** A ring of the outlines' own coordinates as [lng, lat]. */
const lonLatRing = ring => { const out = []; for (let i = 0; i < ring.length; i += 2) out.push([ring[i] / 1e5, ring[i + 1] / 1e5]); return out; };

function installSpatialLayers() {
  const map = state.map;
  state.loaded = true;
  // MapLibre 5.6.2 throws in its tile cover when the pitched building camera zooms out through 13–14 (js/shell/maplibre-guard.js).
  guardRetainedTiles(map, maplibregl.getVersion?.());
  const palette = basemapPalette(theme());
  state.provinceLayers = state.provinces?.features?.length ? installProvinceLayers(map, state.provinces, {onSelect: code => selectProvince(code)}) : null;
  // Over the province frames, under the neighbourhood outlines, the roads and the names (js/shell/subareas.js).
  state.subLayers = installSubareaLayers(map, {beforeId: firstLineLayerId(map), container: $('map'), lang: LANG, avoid: () => state.provinceLabels?.boxes?.() || [],
    accept: event => !buildingAt(event.point), onPick: code => { if (code !== state.area.sub) selectArea(code, {fromMap: true}); }});
  installAreaLayers();
  state.gapLayer?.dispose();
  try { state.gapLayer = installGapLayer(map, {onSelect: id => selectGap(id, {fromMap: true})}); }
  catch (e) { state.gapLayer = null; console.warn('Market gaps layer unavailable', e); }
  // Draw order is depth order in MapLibre's 3D pass: the host (data) layer is installed first and the
  // massing tiers are inserted BEFORE it, so a translucent context building can never cut the venue away.
  state.buildings = installVenueBuildings(map, state.buildingData, {
    rows: state.rows, enabled: true, theme: theme(), beforeId: MASSING_BEFORE,
    onSelect: selection => {
      const rs = selection.rows || [];
      if (!rs.length) return;
      if (rs.length === 1) selectStore(rs[0].id, {fly: false, showPopup: true, fromPin: true});
      else selectVenue(rs[0].mallId, rs[0].venue);
    },
  });
  // The building of an open shop that stands alone: the one under its point, else the nearest within 25 m.
  state.placeBuildings?.dispose();
  state.placeBuildings = installPlaceBuildings(map, {
    fetchJSON, beforeId: MASSING_BEFORE, scene: LOOK, onError: e => console.warn('Buildings unavailable', e?.message || e),
    colors: () => { const s = getComputedStyle(document.documentElement); return {fill: s.getPropertyValue(LOOK.tokens.place).trim(), near: s.getPropertyValue(LOOK.tokens.edge).trim()}; },
    onChange: () => { updateSpatialLayers(); syncBuildingLine(); refitVenue(); },
  });
  // While nothing is open, the places of a close view stand in their buildings (js/shell/lit-places.js).
  try { state.lit = installLitPlaces(map, {places: litPlaces, fetchJSON, scene: LOOK, beforeId: MASSING_BEFORE, onChange: () => updateSpatialLayers(), onSelect: ({id}) => selectStore(id, {fly: false, showPopup: true, fromPin: true})}); }
  catch (e) { state.lit = null; console.warn('Place buildings unavailable', e); }
  state.massing = installMassing(map, {
    beforeId: map.getLayer(HOST_LAYERS.extrusion) ? HOST_LAYERS.extrusion : MASSING_BEFORE, colors: {quiet: palette.massingQuiet, focus: palette.massingFocus, ground: palette.ground},
    tileUrl: t => (state.tileTemplate ? state.tileTemplate.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y) : ''),
    // Applied results (also zoom-triggered rebuilds) → status line and the dev hook.
    onResult: result => { state.massingResult = result; $('map-status').dataset.massing = `${result.features || 0}`; },
  });
  // The venue x-ray is the last 3D layer: always on top of host, massing and occluders.
  try { state.xray = installVenueXray(map, {beforeId: MASSING_BEFORE}); }
  catch (e) { state.xray = null; console.warn('Venue x-ray unavailable', e); }
  // A mall's whole campus: the buildings of its checked site, found in the tiles the map already reads (js/shell/venue-campus.js).
  state.campus?.dispose();
  state.campus = installVenueCampus(map, {
    fetchJSON, onError: e => console.warn('Venue sites unavailable', e?.message || e),
    onChange: ({features}) => { state.buildings?.setCampusFeatures(features); updateSpatialLayers(); refitVenue(); },
  });
  // The solid is clickable everywhere it is drawn: MapLibre's own fill-extrusion query only finds a
  // tall building near its footprint or along the camera ray, so the x-ray hit-tests its own triangles.
  map.on('click', e => {
    if (e.originalEvent?.__citymeterVenueBuildingHandled || !state.xray?.hitTest([e.point.x, e.point.y])) return;
    if (aloneOpen()) { e.originalEvent.__citymeterVenueBuildingHandled = true; return; }      // its own building: it is open
    const v = currentVenue();
    if (!v) return;
    e.originalEvent.__citymeterVenueBuildingHandled = true;
    if (state.panel.mode !== 'venue') selectVenue(v.id, v.label);
  });
  map.on('mousemove', e => {
    const over = Boolean(state.xray?.hitTest([e.point.x, e.point.y]));
    if (over) { map.getCanvas().style.cursor = 'pointer'; state.xrayHover = true; }
    else if (state.xrayHover) { state.xrayHover = false; if (!map.queryRenderedFeatures(e.point, {layers: [HOST_LAYERS.extrusion].filter(id => map.getLayer(id))}).length) map.getCanvas().style.cursor = ''; }
  });
  updateSpatialLayers();
  if (!state.initialCameraDone) {
    state.initialCameraDone = true;
    frameFirst();
  }
}

/** An open record without a point of its own: the province it is in, so that the map and the card speak of the same place; the whole view when that is not known either. */
function frameProvinceOf(r, {instant = false} = {}) {
  const b = provinceBounds(state.provinces, provinceByName(r.province)?.code, maplibregl.LngLatBounds);
  state.framed = null;
  if (b) fitPitched(state.map, b, {preset: 'plan', padding: cameraPadding(), maxZoom: 11, animate: animate() && !instant});
  else fitMap({instant});
}

/** Frame an open shop. */
function frameStore(r, {offset = [0, 0], animate: anim = animate()} = {}) {
  if (!hasPoint(r)) { frameProvinceOf(r, {instant: !anim}); return; }
  // One that stands alone by its building, once that is known (walls, roof and, beside it, its own point); any other at its point, with the neighbourhood in view:
  // the first frame at the family's zoom, also from a closer view; later ones (the phone's sheet closes) keep the reader's.
  const preset = cameraPreset(), id = `store:${r.id}`, first = state.framed?.id !== id, targets = venueTargets(openBuildings());
  state.framed = {id, targets: targets.length, moved: false, refits: state.framed?.id === id ? state.framed.refits : 0};
  if (targets.length && preset !== 'plan' && !mobilePortrait()) frameSolid(targets, {preset, ...LOOK.frameOnOpen('lone'), points: [[r.longitude, r.latitude]], animate: anim});
  else framePoint(state.map, [r.longitude, r.latitude], {preset, zoom: LOOK.open.zoom, exact: first, offset, animate: anim});
}

/** The first view: the linked store or venue, otherwise the overview. */
function frameFirstView() {
  if (state.panel.mode === 'store') { const r = rowById(state.panel.id); if (r) frameStore(r, {offset: sheetOffset(), animate: false}); }
  else if (state.panel.mode === 'venue') { const p = buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}); frameVenue(p, {instant: true}); }
  else if (state.panel.mode === 'gap') { const g = state.gaps.find(x => x.id === state.panel.id); if (g) framePoint(state.map, [g.longitude, g.latitude], {preset: cameraPreset(), zoom: 16, offset: sheetOffset(), animate: false}); }
  else fitMap({instant: true});
}

/**
 * The first view is framed when the map loads, often before the map's attribution has its text. On a phone the key
 * and the finding then rise above the attribution (trackAttribution) and can stand over the lowest framed areas: on
 * citymeter.pages.dev in Chrome on 2026-11-12 (release 0.7.1) Silom's label lay 21 px under the finding at 320 × 568
 * until the map was first moved (Camera Shops, the same code: Siam's, 11 px at 393 × 659). So while nobody has touched
 * the page and the camera stands where the first frame left it, the first view is framed again for where the cards now
 * begin (reframeFirst, called by trackAttribution), at most three times. A frame that pulls out by more than half a
 * zoom level is not kept: on a short screen the strip between the toolbar and the cards can be too low for the fit.
 */
function frameFirst() {
  frameFirstView();
  state.firstFrame = mobilePortrait() && state.map ? {camera: cameraOf(state.map), top: cardsTop(), left: 3} : null;
  if (!state.firstFrame) return;
  const touched = () => { state.firstFrame = null; };
  for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, touched, {capture: true, once: true, passive: true});
}

function reframeFirst() {
  const first = state.firstFrame;
  if (!first || !state.map || !mobilePortrait()) return;
  const top = cardsTop();
  if (top == null || first.top == null || Math.abs(top - first.top) < 2) return;
  const before = cameraOf(state.map);
  if (!sameCamera(before, first.camera) || first.left <= 0) { state.firstFrame = null; return; }
  frameFirstView();
  if (state.map.getZoom() < before.zoom - 0.5) { state.map.jumpTo(before); state.firstFrame = null; return; }
  state.firstFrame = {camera: cameraOf(state.map), top, left: first.left - 1};
}

/** Where the cards over the map begin: the finding's top, or the key's while the finding is out of the way (as cameraPadding reads it). */
function cardsTop() {
  const aha = $('map-aha'), legend = $('map-legend');
  if (aha && !aha.hidden && aha.offsetHeight) return Math.round(aha.getBoundingClientRect().top);
  return legend?.offsetHeight ? Math.round(legend.getBoundingClientRect().top) : null;
}
const cameraOf = map => ({center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(), padding: map.getPadding()});
const sameCamera = (a, b) => ['zoom', 'bearing', 'pitch'].every(k => Math.abs(a[k] - b[k]) < 1e-6) && a.center.every((v, i) => Math.abs(v - b.center[i]) < 1e-9);

/**
 * The map's attribution (OpenStreetMap, OpenMapTiles, CityMETER) must stay readable (owner 2026-11-12 00:36, the look
 * on a phone; the other demos have kept the attribution clear this way before). On a phone:
 * - the live heights of the attribution and of the key are --attrib-height and --legend-height on .map-panel;
 * - where the key would stand over the attribution — open on load until the map is first moved, or folded to its
 *   button on a narrow screen — the key and the finding stand above it (.is-key-lifted);
 * - where the strip of map between the toolbar and the tray cannot hold the finding, the key and the attribution
 *   together (the chart open), the finding gives way (.is-crowded): the panel states it too;
 * - while the first view stands untouched, it is framed again for where the cards now begin (reframeFirst);
 * - the area labels are placed again for where the cards and the credit now stand, clear of both.
 * Measured once a frame, outside the observer's own callback: hiding the finding changes a size it observes.
 */
function trackAttribution(map) {
  const panel = map.getContainer().closest('.map-panel');
  if (!panel || typeof ResizeObserver !== 'function') return null;
  const attribution = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
  const legend = $('map-legend'), aha = $('map-aha'), tray = $('insights'), toolbar = panel.querySelector('.map-toolbar');
  let ahaHeight = 0, frame = 0;
  const set = () => {
    frame = 0;
    const phone = mobilePortrait();
    const a = attribution?.getClientRects().length ? attribution.getBoundingClientRect() : null;
    const k = legend?.getClientRects().length ? legend.getBoundingClientRect() : null;
    const attribHeight = a ? Math.ceil(a.height) : 0, legendHeight = k ? Math.ceil(k.height) : 0;
    panel.style.setProperty('--attrib-height', `${attribHeight}px`);
    panel.style.setProperty('--legend-height', `${legendHeight}px`);
    const lifted = phone && Boolean(a && k) && k.right > a.left - 4;        // side by side they need no lift
    panel.classList.toggle('is-key-lifted', lifted);
    if (aha && tray && toolbar) {
      if (aha.offsetHeight) ahaHeight = aha.offsetHeight;                    // kept while the finding is out of the way
      const room = tray.getBoundingClientRect().top - toolbar.getBoundingClientRect().bottom;
      const need = 8 + ahaHeight + 8 + legendHeight + (lifted ? attribHeight + 14 : 8);
      panel.classList.toggle('is-crowded', phone && ahaHeight > 0 && need > room);
    }
    reframeFirst();
    state.labels?.layout();
    state.provinceLabels?.layout();
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(set); };
  const observer = new ResizeObserver(schedule);
  for (const element of [attribution, legend, aha, tray, toolbar]) if (element) observer.observe(element);
  window.addEventListener('resize', schedule);
  set();
  return observer;
}

function initMap() {
  if (!window.maplibregl) throw new Error('Map library is unavailable');
  try {
    state.mapTheme = theme();
    state.map = new maplibregl.Map({container: 'map', pixelRatio: budgetPixelRatio(mapBudget()), maxTileCacheZoomLevels: mapBudget().cacheZoomLevels, center: BANGKOK.center, zoom: BANGKOK.zoom, pitch: 0, maxPitch: 85, attributionControl: {compact: true}, style: buildMapStyle(state.mapTheme)});
    state.map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
    state.attribObserver = trackAttribution(state.map);
    installLabels();
    state.provinceLabels = installAreaLabels(state.map, $('map'), {className: 'province-label', hostId: 'province-labels', hostLabel: 'จังหวัดบนแผนที่', minZoom: 0, maxZoom: PROVINCE_LABEL_MAX_ZOOM, verb: 'กดเพื่อดูจังหวัด', reading: PROVINCE_COUNT, detailZoomClass: false, onSelect: code => selectProvince(code), reservedBottom: bottomSpace});
    state.map.on('zoomend', () => { if (state.loaded) renderLegend(); });
    state.pins = installStorePins(state.map, $('map'), {
      reservedBottom: bottomSpace, roofOf: r => state.roofs.get(r.id) || null,
      labelBoxes: () => [...(state.labels?.boxes() || []), ...(openArea() ? state.subLayers?.boxes() || [] : [])],
      onSelect: r => selectStore(r.id, {fly: false, showPopup: true, fromPin: true}),
      onLayout: stats => {
        const context = stats.contextPins ? ` · บริบท ${num(stats.contextPins)}` : '';
        const text = `${num(stats.visiblePins)} สาขา · โลโก้ ${num(stats.visibleLogos)}/${num(stats.logoLimit)}${context}`;
        if (state.statusText !== text) { $('map-status').textContent = text; state.statusText = text; }
      },
    });
    updatePins();
    state.map.on('style.load', installSpatialLayers);
    state.map.on('movestart', e => { if (e.originalEvent && state.framed) state.framed.moved = true; });
    state.map.on('error', e => console.warn('Map resource', e.error?.message || e));
    // A lost WebGL context (a phone under memory pressure): say so and reload once, lean (js/shell/maplibre-guard.js).
    reloadOnContextLoss(state.map);
    // The same TileJSON MapLibre reads gives the tile template for the focus massing decoder.
    fetch(TILEJSON_URL).then(r => r.json()).then(j => { state.tileTemplate = j.tiles?.[0] || ''; if (state.loaded) updateSpatialLayers(); }).catch(e => { partial('basemap'); console.warn('TileJSON', e); });
  } catch (e) {
    state.loaded = false; state.initialCameraDone = false; state.firstFrame = null;
    for (const cleanup of [() => state.pins?.dispose(), () => state.labels?.dispose(), () => state.provinceLabels?.dispose(), () => state.campus?.dispose(), () => state.placeBuildings?.dispose(), () => state.subLayers?.dispose(), () => state.xray?.dispose(), () => state.buildings?.dispose(), () => state.massing?.dispose(), () => state.map?.remove()]) { try { cleanup(); } catch (err) { console.warn('Map cleanup', err); } }
    state.map = null; state.pins = null; state.labels = null; state.provinceLabels = null; state.buildings = null; state.massing = null; state.xray = null; state.campus = null; state.placeBuildings = null; state.subLayers = null; state.areaLayers = null; state.provinceLayers = null; state.provinceModel = null;
    throw e;
  }
}

async function startMap() {
  const el = $('map-failure');
  state.mapFailed = false;
  try { await loadMapLibrary(); el.hidden = true; initMap(); }
  catch (e) {
    state.mapFailed = true;
    syncBuildingLine();
    el.hidden = false;
    el.innerHTML = `<p>โหลดแผนที่ไม่สำเร็จ ข้อมูล ตาราง และกราฟยังใช้งานได้</p><p class="hint">${esc(e.message || '')}</p><button type="button" class="btn">ลองโหลดแผนที่ใหม่</button>`;
    el.querySelector('button').onclick = event => { event.target.disabled = true; startMap(); };
    console.warn(e);
  }
}

/** 3D ↔ 2D: massing and hosts follow; the camera eases to the matching preset at the current centre/zoom. */
function toggle3d() {
  state.view3d = !state.view3d;
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  syncEyeToggle();
  renderLegend();
  renderPanel();
  updateSpatialLayers();
  if (state.map) { applyPreset(state.map, cameraPreset(), {animate: animate()}); state.lastPreset = cameraPreset(); }
  saveURL();
}

function toggleTwoPoint() {
  state.twoPoint = !state.twoPoint;
  syncEyeToggle();
  if (state.map && state.view3d) {
    if (state.panel.mode === 'venue') frameVenue(buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}));
    else if (aloneOpen()) frameStore(rowById(state.panel.id), {offset: sheetOffset()});
    else applyPreset(state.map, cameraPreset(), {animate: animate()});
    state.lastPreset = cameraPreset();
  }
  updateSpatialLayers();
  saveURL();
}
/** มุมสถาปนิก is the camera of an open place (a venue, or a shop that stands alone): pressed by default there, unavailable elsewhere and in 2D. */
function syncEyeToggle() {
  const b = $('toggle-eye');
  b.setAttribute('aria-pressed', String(state.twoPoint));
  b.disabled = !state.view3d || !placeLevel();
}

/* ---------- mobile sheet ---------- */
function openMobilePanel() {
  if (!mobilePortrait()) return;
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
  $('map-aha').hidden = true;
}
function closeMobilePanel() {
  const wasOpen = $('panel').classList.contains('is-open');
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
  if (mobilePortrait()) {
    $('mobile-panel').focus({preventScroll: true});
    if (['overview', 'area'].includes(state.panel.mode)) { renderPanel(); if (wasOpen && byLevel()) fitMap(); }
    // The sheet covered most of the map: re-frame the selected area with the full screen (3D preset when on).
    else if (wasOpen && state.panel.mode === 'neighborhood' && state.loaded) { const f = selectedNeighborhood(); if (f) fitArea(f); }
    else if (wasOpen && state.loaded && state.panel.mode === 'venue') frameVenue(buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}));
    else if (wasOpen && state.loaded && state.panel.mode === 'store') { const r = rowById(state.panel.id); if (r) frameStore(r); }
    updateSpatialLayers();
  }
}

/* ---------- data loading ---------- */
function validOptionalFeatureCollection(value, kind) {
  if (value?.type !== 'FeatureCollection' || !Array.isArray(value.features)) return false;
  const position = p => Array.isArray(p) && p.length >= 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const ring = r => Array.isArray(r) && r.length >= 4 && r.every(position) && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1];
  const polygon = p => Array.isArray(p) && p.length > 0 && p.every(ring);
  return value.features.every(f => {
    const p = f?.properties, g = f?.geometry;
    if (f?.type !== 'Feature' || !p || typeof p !== 'object' || Array.isArray(p)) return false;
    if (!(g?.type === 'Polygon' ? polygon(g.coordinates) : g?.type === 'MultiPolygon' && Array.isArray(g.coordinates) && g.coordinates.length > 0 && g.coordinates.every(polygon))) return false;
    if (kind === 'neighborhood') { const id = f.id || p.id; return typeof id === 'string' && !!id.trim() && typeof p.name === 'string' && !!p.name.trim(); }
    if (kind === 'province') { const code = f.id || p.code; return typeof code === 'string' && !!provinceByCode(code) && typeof p.name === 'string' && !!p.name.trim(); }
    return p.outlet_ids == null || (Array.isArray(p.outlet_ids) && p.outlet_ids.every(id => typeof id === 'string'));
  });
}

// citymeter-shell 0.7.1 (2026-12-13): right after a release a large file can take tens of seconds to arrive, so each
// data file may take at least 90 s before the page gives up on it; the launch card then reloads the page once.
const DATA_WAIT_MS = 90000;
async function fetchJSON(resource) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), DATA_WAIT_MS);
  try {
    const r = await fetch(resource, {signal: controller.signal, cache: 'no-cache'});
    if (!r.ok) { const e = new Error('โหลดข้อมูลไม่สำเร็จ'); e.status = r.status; throw e; }
    return await r.json();
  } catch (e) { e.resource = resource; e.phase = 'data'; throw e; }
  finally { clearTimeout(timer); }
}

function options(id, items, labels = {}) {
  const s = $(id);
  for (const v of [...new Set(items)].filter(Boolean).sort((a, b) => String(labels[a] || a).localeCompare(String(labels[b] || b), 'th'))) {
    const o = document.createElement('option'); o.value = v; o.textContent = labels[v] || v; s.append(o);
  }
}

function restoreFromURL() {
  const p = nav.read();
  // A ย่าน in the address opens the ย่าน lens, a group the group lens; otherwise `lens=hood`, else groups when they loaded.
  const lens = !state.groups || p.get('neighborhood') ? 'hood' : p.get('group') ? 'group' : p.get('lens') === 'hood' ? 'hood' : 'group';
  setLensState(lens);
  for (const f of FIELDS) if (p.has(f)) $(f).value = f === 'province' ? (provinceNameFrom(p.get(f)) || p.get(f)) : p.get(f);
  if (!$('cohort').value) $('cohort').value = DEFAULT_COHORT;
  // A district or subdistrict of the address (at=BKK/D/1039, at=BKK/S/103902): its province comes from its code; a neighbourhood goes first.
  const code = p.get('sub') || p.get('district') || '', over = provinceNameFrom(provinceOfCode(code)), known = over && !selectedNeighborhood() && [...$('province').options].some(o => o.value === over);
  state.area = known ? {district: districtOfCode(code), sub: code.length === 6 ? code : ''} : noArea();
  if (known) { $('province').value = over; settleArea(); }
  if (['centers', 'mix', 'compare'].includes(p.get('view'))) state.view = p.get('view');
  const areas = p.get('areas') || '';
  if (areas === 'all') { state.autoFocus = false; state.focusAreaIds = []; }
  else state.focusAreaIds = [...new Set(areas.split(','))].filter(id => areaById(id)).slice(0, 3);
  state.view3d = p.get('view3d') !== '0';
  state.twoPoint = p.get('cam') !== 'model'; // venue-level two-point view is on by default; legacy cam=eye also means on
  // Legacy `mall` parameter: narrow to that center's venue label when it exists.
  const mall = state.data.centers.find(c => c.id === p.get('mall'));
  if (mall && [...$('venue').options].some(o => o.value === mall.name)) $('venue').value = mall.name;
  if (p.get('store') && rowById(p.get('store'))) state.panel = {mode: 'store', id: p.get('store'), venue: ''};
  else if (p.get('gap') && state.gaps.some(g => g.id === p.get('gap'))) state.panel = {mode: 'gap', id: p.get('gap'), venue: ''};
  else if (p.get('place')) { const c = state.data.centers.find(x => x.id === p.get('place')); if (c) state.panel = {mode: 'venue', id: c.id, venue: c.name}; }
}

/** Frame what a restored address opened (browser back / forward): the venue's building or point, the store's point. */
function frameOpen() {
  if (state.panel.mode === 'gap') { const g = state.gaps.find(x => x.id === state.panel.id); if (g) framePoint(state.map, [g.longitude, g.latitude], {preset: cameraPreset(), zoom: 16, offset: sheetOffset(), animate: animate()}); state.lastPreset = cameraPreset(); return; }
  if (state.panel.mode === 'venue') frameVenue(buildVenueProfile(state.scopeRows, {mallId: state.panel.id, venue: state.panel.venue, centers: state.data.centers, geojson: state.neighborhoods}));
  else { const r = rowById(state.panel.id); if (r) frameStore(r, {offset: sheetOffset()}); }
  state.lastPreset = cameraPreset();
}

/** Browser back / forward (citymeter-shell): show the level the restored address names. */
function restoreFromHistory() {
  for (const f of FIELDS) $(f).value = '';
  Object.assign(state, {view: 'centers', focusAreaIds: [], autoFocus: true, panel: overviewPanel(), history: [], area: noArea()});
  state.popup?.remove(); state.popup = null;
  restoreFromURL();
  $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
  const open = state.panel.mode === 'venue' || state.panel.mode === 'store' || state.panel.mode === 'gap';
  update({fit: !open});
  if (open && state.loaded) frameOpen();
}

function wireEvents() {
  let timer;
  for (const f of FIELDS) $(f).addEventListener(f === 'search' ? 'input' : 'change', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.focusAreaIds = [];
      state.history = [];
      if (['province', 'neighborhood', 'group', 'where'].includes(f)) state.area = noArea();       // another province, or a neighbourhood, closes the open district
      state.panel = basePanel();
      update({fit: f !== 'search'});
    }, f === 'search' ? 180 : 0);
  });
  $('filters').addEventListener('reset', () => setTimeout(() => { $('cohort').value = DEFAULT_COHORT; resetToOverview(); }, 0));
  $('panel-view').addEventListener('click', onPanelAction);
  $('filter-chips').addEventListener('click', onPanelAction);
  $('map-aha').addEventListener('click', onPanelAction);
  $('crumbs').addEventListener('click', onPanelAction);

  const tabs = [...document.querySelectorAll('[data-view]')];
  tabs.forEach((b, i) => {
    b.onclick = () => { state.view = b.dataset.view; drawChart(); saveURL(); };
    b.addEventListener('keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[j].focus(); tabs[j].click();
    });
  });

  $('fit-map').onclick = () => { if (selectedNeighborhood() || byLevel() || state.rows.some(hasPoint)) fitMap(); };
  $('bangkok-map').onclick = () => { if (state.map) applyPreset(state.map, state.view3d ? 'city' : 'plan', {center: BANGKOK.center, zoom: BANGKOK.zoom, animate: animate()}); };
  $('toggle-3d').onclick = toggle3d;
  $('toggle-eye').onclick = toggleTwoPoint;
  $('toggle-neighborhoods').onclick = () => { state.showNeighborhoods = !state.showNeighborhoods; $('toggle-neighborhoods').setAttribute('aria-pressed', String(state.showNeighborhoods)); updateSpatialLayers(); };
  for (const b of document.querySelectorAll('[data-lens]')) b.addEventListener('click', () => setLens(b.dataset.lens));
  // ร้านที่: the buttons write the hidden field the filters read (and the address keeps as f.place).
  for (const b of document.querySelectorAll('[data-place]')) b.addEventListener('click', () => {
    if ($('where').value === b.dataset.place) return;
    $('where').value = b.dataset.place;
    $('where').dispatchEvent(new Event('change'));
  });
  $('mobile-panel').onclick = () => { $('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel(); };
  $('close-mobile-panel').onclick = closeMobilePanel;
  document.querySelector('.skip').onclick = () => { openMobilePanel(); $('dataset-title').focus(); };
  $('toggle-insights').onclick = () => openInsights($('insight-content').hidden);
  if (typeof ResizeObserver === 'function') new ResizeObserver(syncBottomPanel).observe($('insights')); else window.addEventListener('resize', syncBottomPanel);
  $('open-table').onclick = () => { $('results').hidden = false; closeMobilePanel(); $('toggle-table').focus(); };
  $('toggle-table').onclick = () => { $('results').hidden = true; $('open-table').focus(); };
  $('prev-page').onclick = () => { state.page--; renderTable(); };
  $('next-page').onclick = () => { state.page++; renderTable(); };
  $('theme').onchange = applyTheme;
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  const onColorChange = () => { if ($('theme').value === 'auto') applyTheme(); };
  if (colorMedia.addEventListener) colorMedia.addEventListener('change', onColorChange); else colorMedia.addListener(onColorChange);
  matchMedia('(max-width: 760px) and (orientation: portrait)').addEventListener?.('change', () => { if (!mobilePortrait()) $('panel').classList.remove('is-open'); renderPanel(); });
}

/**
 * A part of the data that did not load is said on the page (citymeter-shell 0.6.0, js/shell/launch.js
 * `citymeter:partial`): what is missing and what that does to the result on screen, with a reload that keeps the
 * address. The words live here, by file: [Thai name, Thai effect, English name, English effect].
 */
const PARTIAL = {
  'data/provinces.geojson': ['กรอบจังหวัด', 'แผนที่ไม่แสดงขอบจังหวัด', 'Province outlines', 'The map shows no province outlines'],
  'subareas': ['ขอบเขตเขต/อำเภอและแขวง/ตำบล', 'จังหวัดนี้แสดงได้ถึงระดับจังหวัด ตัวเลขในแผงและตารางยังใช้ได้', 'District and subdistrict outlines', 'This province is shown as a whole; the figures in the panel and the table still hold'],
  'basemap': ['แผนที่ฐาน', 'ถนน แหล่งน้ำ และอาคารพื้นหลังอาจไม่แสดง ข้อมูลในแผงและตารางยังใช้ได้', 'Basemap', 'Roads, water and background buildings may be missing; the panel and the table still work'],
  'data/brand-logos.json': ['โลโก้แบรนด์', 'แสดงชื่อแทนโลโก้', 'Brand logos', 'Names are shown instead of logos'],
  'data/venue-logos.json': ['โลโก้สถานที่', 'แสดงชื่อแทนโลโก้', 'Venue logos', 'Names are shown instead of logos'],
  'data/venue-buildings.geojson': ['อาคารของสถานที่', 'สถานที่ไม่แสดงเป็นอาคารบนแผนที่', 'Venue buildings', 'Venues are not drawn as buildings on the map'],
  'data/neighborhoods.geojson': ['ขอบเขตย่าน', 'ผลไม่ได้แบ่งตามย่าน มุมมองเริ่มต้นจึงต่างจากปกติ', 'Neighbourhood outlines', 'Results are not divided by neighbourhood, so the opening view differs'],
  'data/groups.geojson': ['กลุ่มร้านแว่น', 'แผนที่แบ่งร้านตามย่านแทนกลุ่มร้านแว่น', 'Optical-shop groups', 'The map divides shops by neighbourhood instead of by optical-shop group'],
  'data/market-gaps.json': ['ตลาดที่ยังไม่มีร้านแว่น', 'ไม่แสดงตลาดที่ยังไม่มีร้านแว่น', 'Markets without an optical shop', 'Markets without an optical shop are not shown'],
};
function partial(key) {
  const words = PARTIAL[key];
  if (!words || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: words[0], effect: words[1], labelEn: words[2], effectEn: words[3]}}));
}

async function init() {
  try {
    const resources = ['data/optical.json', 'data/neighborhoods.geojson', 'data/venue-buildings.geojson', 'data/brand-logos.json', 'data/provinces.geojson', 'data/venue-logos.json', 'data/groups.geojson', 'data/market-gaps.json', 'data/brand-groups.json'];
    const results = await Promise.allSettled(resources.map(fetchJSON));
    if (results[0].status === 'rejected') throw results[0].reason;
    state.data = unpackPoints(results[0].value);
    // The company group behind each brand (js/shell/find-shops.js); the study of parents is an optional file.
    joinGroups(state.data, results.at(-1).status === 'fulfilled' ? results.at(-1).value : null);
    for (const [index, kind] of [[1, 'neighborhood'], [2, 'building'], [4, 'province']]) {
      if (results[index].status === 'fulfilled' && !validOptionalFeatureCollection(results[index].value, kind)) {
        const error = new Error('Invalid optional polygon FeatureCollection');
        error.resource = resources[index]; error.phase = 'data-schema';
        results[index] = {status: 'rejected', reason: error};
        console.warn('Optional dataset unavailable', error);
      }
    }
    if (results[6].status === 'fulfilled' && !validGroups(results[6].value)) {
      const error = new Error('Invalid optical-shop groups'); error.resource = resources[6]; error.phase = 'data-schema';
      results[6] = {status: 'rejected', reason: error};
      console.warn('Optional dataset unavailable', error);
    }
    if (results[7].status === 'fulfilled' && !Array.isArray(results[7].value?.markets)) results[7] = {status: 'rejected', reason: new Error('Invalid market gaps')};
    // A file that did not load is said on the page (citymeter-shell 0.6.0).
    resources.forEach((r, i) => { if (results[i].status === 'rejected') partial(r); });
    state.neighborhoods = results[1].status === 'fulfilled' ? results[1].value : {type: 'FeatureCollection', features: []};
    state.hoods = state.neighborhoods;
    state.groups = results[6].status === 'fulfilled' && results[6].value.features.length ? results[6].value : null;
    const gapFile = results[7].status === 'fulfilled' ? results[7].value : null;
    state.gaps = state.groups && gapFile ? gapFile.markets : [];
    state.gapMeta = gapFile?.meta || null;
    const prepared = prepareGroups(state.data.rows, state.groups);
    state.groupIndex = prepared.byId; state.likelyVenue = prepared.likelyVenue;
    assignPlaces(state.data.rows, state.groupIndex, state.likelyVenue, state.data.centers);
    state.buildingData = results[2].status === 'fulfilled' ? results[2].value : {type: 'FeatureCollection', features: []};
    state.provinces = results[4].status === 'fulfilled' ? results[4].value : {type: 'FeatureCollection', features: []};
    const coverage = configureBrandLogos(results[3].status === 'fulfilled' ? results[3].value : {brands: []}, state.data.rows);
    // Most optical brands are independent shops without a logo in the research master, so their names stand in for one
    // (DATA_METHOD.md). Only a registry problem is worth a console warning.
    if (!coverage.configured || coverage.invalidCatalog?.length || coverage.ambiguousBrands?.length || coverage.aliasConflicts?.length) console.warn('Brand logo registry', coverage);
    // Venue logos are optional identity support: a missing or invalid registry only means no venue logos.
    const venueLogos = configureVenueLogos(results[5].status === 'fulfilled' ? results[5].value : {assets: []});
    if (!venueLogos.complete) console.warn('Venue logo registry', venueLogos);

    // The English page learns the data's own names before any option or panel shows them.
    registerDataNames(state.data, state.provinces, state.neighborhoods, [...(state.groups?.features || []).map(f => f.properties), ...state.gaps]);
    options('segment', Object.keys(SEGMENTS), SEGMENTS);
    options('channel', state.data.rows.map(r => r.channel), CHANNELS);
    options('province', state.data.rows.map(r => r.province), Object.fromEntries(PROVINCES.map(p => [p.en, p.th])));
    options('venue', state.data.rows.map(r => r.venue));
    for (const f of [...state.neighborhoods.features].sort((a, b) => String(a.properties.name).localeCompare(String(b.properties.name), 'th'))) { const o = document.createElement('option'); o.value = areaKey(f); o.textContent = f.properties.name; $('neighborhood').append(o); }
    for (const f of [...(state.groups?.features || [])].sort((a, b) => String(a.properties.name).localeCompare(String(b.properties.name), 'th'))) { const o = document.createElement('option'); o.value = areaKey(f); o.textContent = `${f.properties.name} · ${GROUP_KINDS[f.properties.kind].short}`; $('group').append(o); }
    document.querySelector('.lens-switch').hidden = !state.groups;
    $('place-switch').hidden = !state.groups;
    $('category-items').innerHTML = Object.entries(SEGMENTS).map(([, name], i) => `<span><i class="category-swatch category-${i + 1}" aria-hidden="true"></i>${esc(name)}</span>`).join('');

    state.subareas = createSubareaStore({fetchJSON, onLoad: onOutlines, onError: onOutlinesFailed});
    restoreFromURL();
    // A shared link to a district opens on that district: its outlines are waited for a moment, never longer.
    if (areaCode()) await Promise.race([state.subareas.ensure(provinceOfCode(areaCode())), new Promise(resolve => setTimeout(resolve, AREA_WAIT_MS))]);
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    syncEyeToggle();
    try { $('theme').value = localStorage.getItem('citymeter-optical-theme') || 'auto'; } catch {}
    applyTheme();
    wireEvents();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: () => ({data: state.data, neighborhoods: state.hoods || state.neighborhoods, clusters: state.groups}), rows: text => filterRows(state.data.rows, {...values(), search: text, neighborhoodIds: null}).length, unit: 'รายการ'});
    state.started = true;
    update();
    if (state.panel.mode !== 'overview') openMobilePanel();
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: 'โหลดข้อมูลร้านแว่นไม่สำเร็จ กรุณาลองอีกครั้ง', resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

// Developer hook for live tuning in a browser console (not an API; may change without notice).
window.__citymeter = {state, get map() { return state.map; }, update, fitMap, updateSpatialLayers, applyPreset: (name, opts) => state.map && applyPreset(state.map, name, opts), fitPitched: (b, opts) => state.map && fitPitched(state.map, b, opts), cameraPadding, buildMapStyle};

init();
