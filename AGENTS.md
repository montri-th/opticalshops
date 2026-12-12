# CityMETER Optical Shops — owner preferences

Started 2026-12-09 (release 0.1.0). Owner 2026-12-09 16:34, VERBATIM: “จากที่เราทำ demo ของ CityMETER: Luxury brands มาแล้ว ใน https://montri-th.github.io/luxurybrands และไฟล์แนบ ขอให้ทำแบบเดียวกันให้กับ CityMETER: Optical shops แล้ว publish ที่ https://github.com/montri-th/opticalshops และ https://citymeter.pages.dev/opticalshops ข้อมูลของ Optical shops ใช้ที่ https://docs.google.com/spreadsheets/d/1toKXgVX3CZsiBMraSTa1HFGjRV_DM7h3AM0h5fmcbrI/edit?gid=101#gid=101”

This repository is CityMETER · Luxury Brands 0.8.4 (montri-th/luxurybrands) carried to optical shops: the same layout, camera, panels, map code and owner rules. Read Luxury Brands' AGENTS.md for the history behind each rule; what applies here is below. The attachment the owner mentioned did not reach the session that built 0.1.0; the Luxury Brands repository and the research master were the sources.

## Owner rules carried from Luxury Brands

- LDS 0.9.7 (v0.9.7-owner.1, standalone-0.9.7-r1, SHA-256 d3085cbc…5432d96) and the map-first CityMETER layout. Colours come only from `assets/theme.css` and `js/scales.js`; never approximate a value by eye.
- Colour scales always use all 41 LDS samples (owner standing rule: “Color scale ขอให้ใช้ 41 scales ตาม LDS เสมอ”). `js/scales.js` takes the LDS `count` LUT unchanged and gives a value the sample of its rank among the values being read (the neighbourhoods, provinces or matrix cells on screen), the method of CityMETER · Commercial District. The same HEX on both themes; zero is a measured fact (sample 0 + the zero outline), never a level; missing is never zero.
- Aha first, in 3D: the first paint is the city preset (pitch 56°, bearing 28°) framing the three neighbourhoods with most brands, focused automatically, with the share of brands they hold, its numerator and denominator, and the actions ดูทุกย่าน / เปรียบเทียบย่าน. Snapshot numbers in the handoff are fixtures, never UI constants.
- Focus + quiet: detail only for the focused part; the rest stays visible but quiet (outline-only areas, quiet labels, grey context dots without logos and outside the tab order).
- One marker is one record; never aggregate outlets. Logos are collision-managed, at most 250, only at zoom ≥ 14 and only inside the focus.
- Secondary items (credits, labels, counters, badges, the legend) never cover or pull attention from the content (owner rule for every page, map and dashboard). The 3D first view stops above the legend (`pitchedPadding` in `js/app.js`).
- Every demo page is bilingual TH/EN (`<meta name="citymeter:languages" content="th en">`, `js/lang.js`, `js/lang-en.js`). Names come from the data's own English (provinces, venues); neighbourhood, brand and shop names stay as their sources write them. Before a release, walk the English page and read `window.__citymeterI18n.missing` (0 at 0.1.0).
- Discovery: every page carries `<meta name="robots" content="noindex, nofollow">` (owner 2026-11-08: “ไม่ต้องการให้เสิช engine เข้ามาดูเดโม แต่อยากให้ dev นำ demo บน github ไป vibe coding ต่อได้ง่าย …”); no robots.txt block, no sitemap, no canonical to landometer.com. `tests/discovery-and-group.test.js` guards this.
- Area for Thai readers is ไร่ or ตร.กม., never hectares (owner 2026-11-18).
- Copy: short, natural Thai, no caveats on screen — แบรนด์ / สาขา / สถานที่ / ย่าน; provenance and limits live in the data section, help and docs.
- Charts: matrix cells are equal in size; only the number and its colour carry meaning. No CSV download control. No decorative brackets or coloured left rails.
- Review actual Thai and English at desktop and 393 px in light and dark before claiming a change is done; local renders are not proof of a live release — run `npm run verify:live` and look at citymeter.pages.dev.
- Anything that needs editing in Google Sheets (the research master, the dataset registry) goes to ChatGPT through a brief; Claude does not edit the sheets (owner 2026-11-29). The dataset registry R01_DATASETS is read-only here.

## Optical Shops specifics (0.1.0)

- Data: `data/optical.json` from the research master tab 02_STORES (`scripts/build-data.py`; method in `DATA_METHOD.md`). The default reading is the cohort `listed` (the master's count rule: distinct outlet_id still in the retailer's primary listing, with a named province); `review` rows stay in the file and in the filter, never in the default count. No telephone numbers or street addresses are published.
- Points: `own` (the source's point), `host` (the host complex point the master records) and `venue` (owner 2026-11-29 01:29 host rule: the CityMETER retail venue the official listing names, same province) — a host or venue point is a reference, never the shop's position. A row without a point stays in its province's counts and in the table.
- Neighbourhoods: the CityMETER central neighbourhood registry as Commercial District publishes it (`docs/NEIGHBORHOOD_METHOD.md`), never redrawn here. Membership is point-in-polygon at build time, stored as `areaId`; `js/neighborhoods.js` uses it and falls back to point-in-polygon for rows without it. The address keeps a neighbourhood as `f.neighborhood=<CMN-TH code>`, as Commercial District writes it; the panel links the same neighbourhood there.
- Venues: by id only (01_VENUES id, else the CityMETER Shopping Center id through the Shopping Center demo's crosswalk); never by name. The venue panel links the same venue in Shopping Center (`?e=venue:<id>`). An outlet with no venue is counted as such (“นอกศูนย์การค้าและสถานที่อื่น”), never as a nameless venue.
- Logos: brand logos from the master's 01_BRANDS (`scripts/build-brand-logos.py`), venue logos by venue id from the family registries (`scripts/build-venue-logos.py`); every file is checked by SHA-256; a logo never changes a row. Most brands are independent shops without a logo: the console warns only on a registry problem.
- Performance: 3,146 outlets (Luxury Brands 565). The labels and the pins read the map chrome once per frame (`js/frame-geometry.js`), write the DOM only when a value changes, and the pins stand on their own points while the map moves below zoom 11 (spread apart when it stops). Quiet neighbourhood labels wait for zoom 13.2. Do not put per-element geometry reads back into the layout loops.
- Rights (open owner decision): the master's `rights_gate` says public access is not a redistribution right. 0.1.0 publishes points like Luxury Brands, under the owner's request; 237 placed outlets take their point from Google Maps records. Options are in `DATA_METHOD.md` §9.
- `opticalShops` (the codec dataset) is this repository's proposal; production has no optical dataset yet, so crumbs carry no `d`.

## Shared shell

- `js/shell/` is citymeter-shell (`js/shell/manifest.json` names the version), the same bytes as in every other demo. Never edit it in one repository: change it in every repository that carries it and rebuild `js/shell/manifest.json` from the bytes (`tests/shell.test.js`, the same file everywhere, checks each hash). `navigation.css` and the control font are shared bytes too.
- Every optional file has an entry in `PARTIAL` (`js/app.js`) and its failure calls `partial(key)`.
- On citymeter.pages.dev the modules are also served from `/…/r/<digest>/` with a one-year cache (montri-th/citymeter-pages-deploy): never give a module an address relative to the page; keep data fetches relative (`data/…`). That site sends a Content-Security-Policy: a new outside host must be added there first.
- Since release 0.1.0 (citymeter-shell 0.6.9; owner 2026-12-09, VERBATIM above: “…ขอให้ทำแบบเดียวกันให้กับ CityMETER: Optical shops แล้ว publish ที่ https://github.com/montri-th/opticalshops และ https://citymeter.pages.dev/opticalshops …”) the dataset picker lists Optical Shops (Location, as the dataset registry groups `research.TH.optical`, read 2026-12-09, with English), so the picker on this page matches the 22 demos of the hub. 0.6.9 differs from 0.6.8 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js`.
- Since release 0.1.2 (citymeter-shell 0.6.10; owner 2026-12-12, VERBATIM: “ปรับ 1) URL จาก tourism ไปเป็น touristdestination …”) the dataset picker lists Tourist Destination in place of Tourism (Location, the same dataset registry row `research.TH.tourism_supply`, with English; montri-th/touristdestination, formerly montri-th/tourism: tourist destinations and how ready their surroundings are), so the picker on this page matches the 22 demos of the hub. 0.6.10 differs from 0.6.9 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js` (Tourist Destination carries the same bytes since its 0.2.0 of 2026-12-12); nothing else changes here.
- Since release 0.1.3 (citymeter-shell 0.6.11; owner 2026-12-12, VERBATIM: “…แล้วพี่ publish demo web ให้สำเร็จ ใน https://citymeter.pages.dev/”) the dataset picker lists Company (Location, the dataset registry row research.TH.company, product dataset id company, with English).
- Since release 0.1.4 (citymeter-shell 0.7.0, 2026-12-12; time-series plan TS-02, TS-03 and TS-05 in the hub's docs/time-series, on the owner's approval of the plan) the shell carries time: `t` in the address (`yyyy` or `yyyy-mm`, Christian era, after `m`; an invalid value is dropped) and the trend panel `js/shell/trend.js` with `trend.css`. This page shows no trend panel yet: nothing loads `js/shell/trend.js` or `trend.css` until the demo has a trend file of its own. 0.7.0 adds `js/shell/trend.js` and `trend.css` and changes `js/shell/url.js`, its manifest and `tests/shell.test.js`; nothing else changes here.

## Releases

- 0.1.0 (2026-12-09, cache tag `20261209-r1`): the first release.
- 0.1.1 (2026-12-09, cache tag `20261209-r2`): on montri-th.github.io at 1536 × 784 the first view opened at z11.3 and the three neighbourhood labels did not show (they began at z11.5), and once shown they stood on their own pins. A focused neighbourhood is now named from z9.5 (`FOCUS_LABEL_MIN_ZOOM`), and an area smaller on screen than its label is named above it, stacked, then below (`installAreaLabels`); quiet labels still wait for z13.2.

## Release checklist

1. `npm test` (136 tests at 0.1.0).
2. Render Thai and English, desktop and 393 px, light and dark; `__citymeterI18n.missing` empty; no console errors.
3. Bump `package.json`, `design-intent.json`, `handoff/product-brief.json` and the cache tag `?v=YYYYMMDD-rN` in `index.html` together.
4. Push to `main` (GitHub Pages), then `npm run verify:live`; citymeter.pages.dev follows within the hour (montri-th/citymeter-pages-deploy) or by dispatching its workflow.
5. Record what was checked, and where, in `handoff/VERIFICATION.md`.
