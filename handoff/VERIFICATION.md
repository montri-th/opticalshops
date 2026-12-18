# Verification record — release 0.2.0 (2026-12-18)

Dataset: the Optical shops research master exported 18 Dec 2026 15:32 (+07:00) after ChatGPT's round of venue ids and districts (SHA-256 `d352eb37a14f…`, 3,216 rows, 3,194 listed, asOf 2026-10-25); the neighbourhood registry stays at Commercial District `59a62a65`; groups computed 18 Dec 2026 (rule `opc-2026-12-18`). Each level below is reported on its own.

## The research master round behind the data (export, scripted)

Claude compared the export of 15:32 with the one taken before ChatGPT's round (`openpyxl`, cell by cell): the same 3,216 rows in the same order; only the columns the brief allowed changed (venue ids and their status, district, subdistrict, postcode, province, one point and the row's change fields); the other tabs unchanged apart from a new tab 16; 99_CHANGE_LOG kept its 23 rows and gained 116. 228 new venue links (670 in all); 8 sampled links matched the shop's name and address; 19 links name registry ids that the Shopping Center demo does not carry, so they stay unlinked here.

## Automated (unit)

`npm test` — **174/174 passed** (Node 22) at commit `05cc917`.

## Rendered harness (local, Playwright + Chromium in the container)

MapLibre 5.6.2 from npm (the pinned SRI bytes), the basemap and sign-in requests aborted. Thai and English at desktop width, the phone layout and the dark theme: no page errors, `window.__citymeterI18n.missing` empty after walking the overview, a market without an optical shop, a group, the ย่าน lens and the charts.

## Live byte check (GitHub Pages)

`npm run verify:live` against https://montri-th.github.io/opticalshops/ with the manifest rebuilt at `33b5490` (the merge of #10, 225 files): **193 ok, 0 failed**.

## Live checks on citymeter.pages.dev (Chrome on macOS, real tiles, 2026-12-18)

Published by citymeter-pages-deploy run 50258990465 (workflow dispatch, `publish=true`); the run before it (50258768269) stopped on an HTTP 503 from montri-th.github.io/restaurant while taking its snapshot, unrelated to this release.

- Workflow log: the demo family check (site and live) passed and **150 / 150 live checks passed**; `/release.json` lists opticalshops 0.2.0, cache tag `20261218-r2`, citymeter-shell 0.7.5.
- `/opticalshops/` in Thai at desktop width, dark: the group lens opens on ตลาดมหาชัย (`OPC-TH-D5991C175D`) at z16.1, pitch 56°, with the first finding (51% of the shops outside malls within 300 m of a market) and the panel's 483 brands, 3,194 outlets, 977 groups and 176 markets without an optical shop; no partial-load notice.
- English: overview, a market without an optical shop, a group, the ย่าน lens and the charts — `missing` empty.
- A 393 × 740 frame (`?lean=phone`) in dark and light: the finding card at the bottom, labels and pins clear. The browser's theme setting for this demo was put back to Auto afterwards.

## Not checked here

Safari and a physical phone, a full accessibility audit, and whether the sheet lists every optical shop in Thailand (the register under-counts independent shops; DATA_METHOD.md §11).

# Verification record — release 0.1.1 (2026-12-09)

Dataset: the Optical shops research sheet, checked on 2026-10-25 (`datasetCheckedOn`); the dataset registry (R01_DATASETS, row `research.TH.optical`, Location) read on 2026-12-09. Each level below is reported on its own: unit tests, the rendered harness, the live byte check and the live browser checks. None of them is a blanket LDS, accessibility or market-completeness certificate.

## Automated (unit)

`npm test` — **136/136 passed** (Node 22) at commit `c7f5a1e`.

## Rendered harness (local, Playwright + Chromium in the container)

MapLibre 5.6.2 from npm (the same bytes as the pinned SRI files) and a stubbed basemap TileJSON, because the container cannot reach unpkg or OpenFreeMap. The harness covered the first view, the guided tour, a store probe, the phone layout, a performance trace and the country view, in Thai and English.

- English: `window.__citymeterI18n.missing` empty after names were registered before the options were filled (569 missing strings before the fix).
- Phone: a linked venue or store opens above the sheet, not under it (`easeTo` with duration 0 and the sheet offset, because `jumpTo` ignores the offset).
- Performance: about 3–6 ms of script per frame in normal views, after reading the chrome geometry once per frame and writing to the DOM only on change; the country view does one layout of about 30 ms when the map stops.

## Live byte check (GitHub Pages)

`npm run verify:live` against https://montri-th.github.io/opticalshops/ with the manifest rebuilt at `c7f5a1e`: **181 ok, 0 failed** (2026-12-09 11:24 UTC). A first run reported 6 mismatches only because the local manifest (`handoff/handoff-manifest.json`, not tracked) was still the one built at 0.1.0. 0.1.0 had passed the same check (181/181) before 0.1.1.

## Live checks on citymeter.pages.dev (Chrome on macOS, real tiles, 2026-12-09)

Published by citymeter-pages-deploy run 48291640745 (workflow dispatch, `publish=true`, release assembled 11:28:30 UTC), after the hub (montri-th/CityMETER#42), the deploy repository (#15) and 20 shell 0.6.9 pull requests were merged with the owner's approval.

- Workflow log: “Demo family check (live; pass)” for all 22 demos (shell 0.6.9, menu of 22, nothing missing or extra, groups as the hub) and **138 / 138 live checks passed**.
- `/release.json`: channel production, 22 demos, every one on citymeter-shell 0.6.9.
- Every one of the 22 pages: the `js/shell/datasets.js` the page loads (through its import map, or the content-hashed path in Road and Transit) lists the same 22 paths as `/demos/demos.json`; Optical Shops is Location and declares English in all of them.
- The dataset menu opened on Hotel (Land), Tourism (Location) and Hospital (Living), in Thai and English, at 1280 px and in a 393 × 740 frame (`?lean=phone`): Optical Shops sits under LOCATION, is visible, opens `/opticalshops/` and carries `at` and, from an English page, `lang=en`.
- `/opticalshops/` in Thai and English at 1536 × 784: the first view names วงแหวนรามอินทรา, ราชประสงค์–ชิดลม and สยาม above their pins; no console errors; in English `missing` stays empty after opening Bangkok › สยาม (16 brands, 20 outlets, 4 venues).
- `/opticalshops/` at 393 × 740 in Thai and English: no horizontal scroll, `missing` empty; the first finding, the legend and the credit sit above the bottom bar.
- Light and dark: dark at 1536 × 784 in Thai and English, light at 1536 × 784 in Thai and in a 393 × 740 frame in English (the browser's theme setting for this demo was put back to Auto afterwards). One 1000 × 784 frame opened the lean map (“แผนที่แบบเบา”) while three maps ran in the same tab; the page alone in the tab opened the full map in both themes.

## Not checked here

Safari and a physical phone, a full accessibility audit (keyboard paths were not walked end to end on the live site), and whether the sheet lists every optical shop in Thailand.
