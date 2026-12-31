/**
 * Addresses of the groups this page made for itself until 0.2.18 (`f.group=OPC-TH-…`, with `lens`, `f.where` and `gap` beside it).
 * The shops are read in the neighbourhoods every shop page shows now (js/shell/zones.js), so such an address opens the one that stands
 * where the group stood: data/old-groups.json holds the middle of each group as the eight letters an id of a neighbourhood is made of.
 */
const OLD = ['f.group', 'group', 'f.where', 'where', 'lens', 'gap', 'f.gap'];

/** Rewrite such an address in place. `fetchJSON` reads data/old-groups.json, only when a group is asked for. */
export async function fromOldGroup(fetchJSON, win = window) {
  const q = new URLSearchParams(win.location.search);
  if (!OLD.some(k => q.has(k))) return false;
  const id = q.get('f.group') || q.get('group') || '', at = /^OPC-TH-[0-9A-F]{10}$/.test(id) ? await fetchJSON('data/old-groups.json').then(t => t[id.slice(7)], () => '') : '';
  for (const k of OLD) q.delete(k);
  if (at) q.set('z', `Z${at}`);
  const text = q.toString();
  win.history.replaceState(win.history.state, '', `${win.location.pathname}${text ? `?${text}` : ''}${win.location.hash || ''}`);
  return Boolean(at);
}
