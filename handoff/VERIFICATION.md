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
