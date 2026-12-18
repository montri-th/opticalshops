/**
 * CityMETER · Optical Shops — decode `opc-points/1` (scripts/point_codec.py, DATA_METHOD.md §3).
 *
 * Owner 2026-12-18 16:24 (VERBATIM, part): “… หน้าเวบไว้ควรแสดง coordinate lat ln และป้องกันการ scrape ข้อมูล”, read as no
 * coordinates on the page and data that is hard to scrape; the owner then chose “เข้ารหัสไฟล์ข้อมูล”. data/optical.json
 * carries no latitude/longitude fields: `points` packs every row's point, then every venue's. The page decodes them in
 * memory only, to place the pins; it never prints them. Obfuscation, not access control.
 */
export const POINT_CODEC = 'opc-points/1';
const SCALE = 1e6;
const ORIGIN = [13750000, 100500000];

function seedOf(meta = {}) {
  let s = 2166136261;
  for (const ch of new TextEncoder().encode(`${meta.dataset ?? ''}|${meta.asOf ?? ''}|${meta.records ?? ''}`)) s = Math.imul(s ^ ch, 16777619) >>> 0;
  return s || 1;
}

/** [lat, lon] or null for each of `count` items. */
export function decodePoints(text, meta, count) {
  const bin = atob(String(text || ''));
  const data = new Uint8Array(bin.length);
  let s = seedOf(meta);
  for (let i = 0; i < bin.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    data[i] = bin.charCodeAt(i) ^ (s >>> 24);
  }
  let i = 0;
  const read = () => {
    let n = 0, scale = 1;
    for (;;) {
      if (i >= data.length) throw new Error('point stream ended early');
      const b = data[i++];
      n += (b & 0x7f) * scale;
      if (!(b & 0x80)) return n;
      scale *= 128;
    }
  };
  const unzig = z => (z % 2 === 0 ? z / 2 : -(z + 1) / 2);
  const out = [];
  let lat = ORIGIN[0], lon = ORIGIN[1];
  for (let k = 0; k < count; k++) {
    const z = read();
    if (z === 0) { out.push(null); continue; }
    lat += unzig(z - 1);
    lon += unzig(read());
    out.push([lat / SCALE, lon / SCALE]);
  }
  if (i !== data.length) throw new Error('point stream longer than its count');
  return out;
}

/** In place: rows, then centers, get latitude/longitude (null without a point). A file without `points` is returned as it is. */
export function unpackPoints(data) {
  if (!data || typeof data.points !== 'string') return data;
  const items = [...(data.rows || []), ...(data.centers || [])];
  const meta = data.meta || {};
  if (meta.points?.codec !== POINT_CODEC || meta.points.count !== items.length) throw new Error('unknown or mismatched point codec');
  decodePoints(data.points, meta, items.length).forEach((p, k) => {
    items[k].latitude = p ? p[0] : null;
    items[k].longitude = p ? p[1] : null;
  });
  return data;
}
