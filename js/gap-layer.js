/**
 * Markets without an optical shop (data/market-gaps.json) as hollow rings on the map, in the กลุ่มร้านแว่น lens only.
 * A ring is a market core of the CityMETER retail venue registry with no optical shop of the register within 300 m and
 * at least 5 chain grocery or pharmacy stores within the same 300 m (scripts/build-groups.py). Hollow because what it
 * marks is an absence in the register, not a place with a value; the stroke and halo are the theme's marker tokens.
 */
const SOURCE = 'market-gaps';
const LAYER = 'market-gap-ring';
const MIN_ZOOM = 8.5;

function cssVar(name, fallback) {
  const value = typeof getComputedStyle === 'function' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return value || fallback;
}

export function installGapLayer(map, {onSelect} = {}) {
  map.addSource(SOURCE, {type: 'geojson', data: {type: 'FeatureCollection', features: []}, promoteId: 'id'});
  const paint = () => ({
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3, 12, 5, 16, 9],
    'circle-color': 'rgba(0,0,0,0)',
    'circle-stroke-color': cssVar('--map-marker-stroke', '#182327'),
    'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 3, 1.6],
  });
  // From a city's zoom only: across the country the rings would scatter over the province frames.
  map.addLayer({id: `${LAYER}-halo`, type: 'circle', source: SOURCE, minzoom: MIN_ZOOM, paint: {...paint(), 'circle-stroke-color': cssVar('--map-marker-halo', '#FFFFFF'), 'circle-stroke-width': ['case', ['==', ['get', 'selected'], 1], 5, 3.4]}});
  map.addLayer({id: LAYER, type: 'circle', source: SOURCE, minzoom: MIN_ZOOM, paint: paint()});
  const select = e => { const f = e.features?.[0]; if (f) onSelect?.(f.properties.id); };
  const pointer = () => { map.getCanvas().style.cursor = 'pointer'; };
  const unpointer = () => { map.getCanvas().style.cursor = ''; };
  map.on('click', LAYER, select);
  map.on('mouseenter', LAYER, pointer);
  map.on('mouseleave', LAYER, unpointer);

  function update({gaps = [], selectedId = ''} = {}) {
    map.getSource(SOURCE)?.setData({type: 'FeatureCollection', features: gaps.map(g => ({
      type: 'Feature', id: g.id, geometry: {type: 'Point', coordinates: [g.longitude, g.latitude]},
      properties: {id: g.id, name: g.name, selected: g.id === selectedId ? 1 : 0},
    }))});
  }
  function retheme() {
    if (map.getLayer(LAYER)) map.setPaintProperty(LAYER, 'circle-stroke-color', cssVar('--map-marker-stroke', '#182327'));
    if (map.getLayer(`${LAYER}-halo`)) map.setPaintProperty(`${LAYER}-halo`, 'circle-stroke-color', cssVar('--map-marker-halo', '#FFFFFF'));
  }
  function dispose() {
    map.off('click', LAYER, select); map.off('mouseenter', LAYER, pointer); map.off('mouseleave', LAYER, unpointer);
    for (const id of [LAYER, `${LAYER}-halo`]) if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(SOURCE)) map.removeSource(SOURCE);
  }
  return {update, retheme, dispose, layerIds: [LAYER, `${LAYER}-halo`]};
}
