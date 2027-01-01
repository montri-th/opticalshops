# Verification record — release 0.2.9 (2026-12-25)

**Release 0.3.3 (2027-01-01, cache tag `20270101-r5`):** citymeter-shell 0.16.0. The menu lists Condo for Sale, Condo for Rent and House for Sale, a link to a condominium or an estate of theirs opens it, and the list of what opens, grows or closes near a place names the place itself “here”. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.3.2 (2027-01-01, cache tag `20270101-r4`):** citymeter-shell 0.15.0. A map that cannot start says why in plain words, a part of the page whose files a site does not hold leaves itself out, the market section says where a register does not reach, and a new block in it lists what opens, grows or closes near the place, each row with its year and the page it was read from. Otherwise this page looks and works as before. This demo's own tests pass.

**Release 0.3.1 (2027-01-01, cache tag `20270101-r1`):** citymeter-shell 0.14.0. The line under the answer that says use is counted also names the page of terms of use of the data. Otherwise shared code only: this page looks and works as before. This demo's own tests pass.

**Release 0.3.0 (2026-12-31, cache tag `20261231-r7`):** citymeter-shell 0.13.0. Optical shops are read in the same neighbourhoods as the shops of every other dataset: 256 of them hold 1,249 of the 4,156 shops with a point. The groups this page made by itself are gone, with their switch, their gaps and their files; a link to an old group opens the neighbourhood that stands there today. The section of the neighbourhoods says what stands round the places of this kind more than round other businesses of the same district, and what customers told those who asked them. The registered people to December 2030 on a neighbourhood are the middle of the projection, no longer the low end of its range. An open neighbourhood stands clear of the legend, and its card on a phone keeps the count and the buttons. This demo's own tests pass.

**Release 0.2.18 (2026-12-31, cache tag `20261231-r5`):** citymeter-shell 0.12.0: how much the page is used is counted in totals, without knowing who; a line under the answer says what is counted and turns it off. No data file changes. This demo's own tests pass.

**Release 0.2.17 (2026-12-31, cache tag `20261231-r1`):** citymeter-shell 0.11.0: a name typed opens what it means, every view has a short link to send, an open record without a point shows the province it is in, a view about one brand or one company shows all of its places, a place can be kept and set beside another, and the market section says its findings as cards with the people who live round a point. New data file: the companies behind 10 brands (`data/brand-groups.json`). This demo's own tests pass.

Contact data and service addresses out of the published files, the province list after a filter change, quotations out of the documents. No row, point or count changes: every outlet, venue, brand and group is the one of 0.2.5.

- `python3 -I scripts/publication_filter.py`: 8 outlets with a LINE page as their source, 6 brand marks (LINE 5 · an account handle 1) and 3 venue marks (LINE) keep their place and name the site; 98 venues and 53 building footprints name the CityMETER source in words; the second id of 360 venues is left out. A second run changes nothing (`--check`).
- The builders, run on a newer export in a scratch folder: the same 4,356 rows, 360 venues and 1,616 brands field by field as the filtered files.
- `npm test` — **208/208 passed** (Node 22). `tests/publication-contact.test.js` fails on the files of 0.2.8.
- Family checker (hub `scripts/check-new-demo.mjs`): 8 of 11 checks pass, as before this release; the three it asks of new demos only (`js/trend-view.js` with its test, the 250-file budget) are unchanged.
- Browser (local, Chromium, pinned MapLibre 5.6.2, no basemap tiles in this environment): a filter change (ประเภทร้าน) was followed by the panel's province list at once — before this release the list kept the numbers of the filter before it (Bangkok 992 outlets while the filter held 400). Store card with a withheld source and venue card of a CityMETER record in Thai at 1440 px and in English at 393 px, light and dark: the site and the reason are named, no horizontal scroll, `missing` empty, no page error.
- Not checked: the live page (this release is not published yet), Safari and Firefox, real map tiles.

# Verification record — release 0.2.5 (2026-12-19)

Dataset: the research master after Codex's MAPS round (change log YCL-20261219-OPT-MAPS-01 to 23; export 14:35 +07:00, SHA-256 `7fa7de0b…aac27c1`, 4,356 rows; the export of 14:05 had the same 02_STORES cell for cell, so the round had settled). 4,258 listed, 98 review (same site 97 · historical 1), 1,580 brands, 95 physical sites (192 rows); groups rebuilt with rule `opc-2026-12-18` and the private side file: 1,183 groups (venue 332 · market 828 · roadside 23), 2,125 counted members, 145 markets without an optical shop. The 1,284 points GEOCODE_LOG marks “ทวนสิทธิ์ก่อนเผยแพร่” are shown at the owner's request of 19 Dec 2026, and so is the Yala point marked “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ”; only the approximate frontage stays withheld.

## The rows the request of 12:27 names (script on the release files)

All as in 0.2.4: 2523 counted, 3079 `same_site` (now both in the roadside group ริมถนน เมืองระยอง, 3 shops); 2531 counted, 3076 `same_site` (Cha-am market group, 2 shops); 2632 and 2741 counted with `identity`; 3550, 3140 and 3548 in ตลาดสดทุ่งเจริญ (6 shops), 3548 withheld; 3619 now shown (owner 14:48) and Top Charoen Yala two members of ตลาดเช้ารถไฟยะลา (3 shops).

## Automated (unit)

`npm test` — **184/184 passed** (Node 22); fixtures take this release's counts.

## Rendered harness (local, Playwright + Chromium in the container)

- ร้านที่ in Thai: ทั้งหมด 1,183 groups, first finding 48% (1,356 of 2,829); ในศูนย์การค้า 332 groups; นอกศูนย์การค้า 851 groups; no coordinate on screen; no page error; the decoded file holds 4,253 points for 4,356 rows and 360 venues (4,254 after the owner cleared the Yala point; checked again below).
- English sweep of 36 views (every roadside group, the venue and market groups, a store, the ย่าน lens, the table, the comparison): `missing` empty in every view, no coordinate on screen.
- Phone 393 × 740, English dark: the first finding at the bottom, `missing` empty.

# Verification record — release 0.2.4 (2026-12-19)

Dataset: the Optical shops research master as Codex corrected and checked it on 19 Dec 2026 (change log YCL-20261219-OPT-QA-01 to 18; export 12:25 +07:00, SHA-256 `e6db689a…b73a69c`, 3,618 rows with the Yala shop on sheet row 3619, asOf 2026-10-25). Count rule of the master's 00_README (2026-12-19) and of the request of 12:27: one count per physical site, a dedup status alone never removes a row. 3,590 listed, 28 review (same site 26 · no province 1 · historical 1), 856 brands; groups rebuilt with rule `opc-2026-12-18` and the private side file of withheld points: 990 groups (venue 332 · market 655 · roadside 3), 1,576 counted members, 171 markets without an optical shop.

## The rows the request names (script on the release files, not on the sheet's coordinates)

| Sheet row | Outlet | Result |
|---|---|---|
| 2523 / 3079 | `OPL-aa1367d3c5b2901b` / `OPL-28c9ed369642bd13` | one site `OPS-aa1367d3c5b2901b`: 2523 counted, 3079 review `same_site` (`siteOf` 2523), neither in a group |
| 2531 / 3076 | `OPL-3466f8a050983ee8` / `OPL-4568f52c3b6f5be6` | one site: 2531 counted, 3076 review `same_site`; both members of the Cha-am market group, which counts 1 shop |
| 2632, 2741 | `OPL-60c8179fe74a3e88`, `OPL-5f242b32db5eefea` | no site id, dedup_status source_identity_merge_review: both counted, marked `identity`; 2741 in the market group ตลาดหนองหรือ |
| 3550, 3140 | `OPL-a5ababe16de6e517`, `OPL-d82de7ff4a1ba233` | ซินแซการแว่น สาขา 1 and 2 (two brand ids, 447 m apart): both counted; 3140's point, in another province in 0.2.3, now lies in Roi Et; both in the market group ตลาดสดทุ่งเจริญ (6 shops, 5 operators) |
| 3548 | `OPL-5de8a9f1cb2858c0` | แว่นตาพลาญชัย, approximate frontage (±25 m): counted, `placed: approx`, in the same Roi Et group, no published point |
| 3619 | `OPL-1dd6552f198862d9` | ห้างศรีศิลป์การแว่น ยะลา: counted, its point withheld (GEOCODE_LOG: rights not confirmed), a member of the market group ตลาดเช้ารถไฟยะลา (3 shops) with Top Charoen Yala `OPL-5b5440264b909922` 29 m away under another brand — two outlets, not merged |

## Live checks (2026-12-19 ~13:10, Chrome on macOS)

- GitHub Pages deployed the merge of #14 (`21cda01`); `npm run verify:live` with the manifest rebuilt at `21cda01` (230 files): **194 ok, 0 failed**.
- citymeter.pages.dev deploy run 50452224417 (workflow dispatch, `publish=true`): **150 / 150 live checks passed**; the demo family check (site and live) lists opticalshops at `21cda01`, citymeter-shell 0.7.5, key OK.
- The live `data/optical.json`: 3,618 records, 3,590 listed, 28 review, 856 brands, 26 sites, withheld points approximate 1 · rights 1, master export `e6db689a929a…`; no `latitude`/`longitude`/`lat`/`lon` field and no `coordinateSource`; the two withheld rows carry no coordinate key.
- Thai: 990 groups; the first finding 51% (870 of 1,694), first view ตลาดสวนพลู (6); 171 markets without an optical shop; ในศูนย์การค้า 1,246 outlets in 332 venues (97 brands, Fashion Island 17), 552 likely in a mall without a venue id.
- Store cards: the Yala shop in English (“Has a point for counting, not shown on the map · The right to publish this point is not yet confirmed”), the Roi Et shop in Thai (“ตำแหน่งแนวหน้าร้านโดยประมาณ … ไม่แสดงเป็นจุดหรือทางเข้าบนแผนที่”); `missing` empty.
- Phone 393 × 740 in English (same-origin frame): the first finding at the bottom, no horizontal scroll, `missing` empty; no coordinate on screen in any view; the owner's theme stayed auto.

## Automated (unit)

`npm test` — **184/184 passed** (Node 22): new tests for the physical-site rule and the named rows (`tests/model.test.js`), for groups counting a site once and withheld points (`tests/groups.test.js`), and for the English of the new words (`tests/lang-en.test.js`); the fixtures of the other tests take this release's counts.

## Rendered harness (local, Playwright + Chromium in the container)

- ร้านที่ in Thai: ทั้งหมด 990 groups, first finding 51% (870 of 1,694), the first view frames ตลาดสวนพลู (6 outlets); ในศูนย์การค้า 1,246 outlets in 332 venues (most: Fashion Island 17); นอกศูนย์การค้า 658 groups; no coordinate on screen; no page error; the decoded file holds 2,926 points for 3,618 rows (2 withheld) and 360 venues.
- English sweep of 16 views: no coordinate on screen; `missing` found one string (a counted outlet's status with the identity note), fixed with a pattern in `js/lang-en.js` and a test.
- Store cards in Thai and English: the Yala shop reads “Has a point for counting, not shown on the map · The right to publish this point is not yet confirmed”; the Roi Et shop “Approximate shopfront position · not shown as a pin or an entrance”; row 3079 “The same place as another record; counted once, at the main record”; `missing` empty.
- Phone 393 × 740, English dark: the first finding at the bottom, `missing` empty.

# Verification record — release 0.2.3 (2026-12-18)

Dataset: the Optical shops research master exported 18 Dec 2026 17:10 (+07:00) after round 4 (SHA-256 `67e9ecdb…a15438e`, 3,617 rows, 3,601 listed, 871 brands, asOf 2026-10-25); groups rebuilt (rule `opc-2026-12-18`, unchanged): the same 989 groups, likely inside a mall 518, no point 696 of the outlets outside groups.

## The research master rounds behind the data (exports, scripted)

- ChatGPT's review of the 235 candidates (tab 16, export 17:00 against 16:27): the three new columns exactly as the brief named them, all 235 decided (same as a register row 24 · new independent shop 44 · new branch of a register brand 1 · not a shopfront 1 · not optical 1 · unclear 164), outlet ids of `same_as_outlet` all in 02_STORES, notes without URL, phone or e-mail, `evidence_urls` only appended (4 rows), no other cell of the tab and no other tab changed.
- Claude's own check of the 45 new-shop decisions against today's 02_STORES (with the 361 rows of round 3): one is a round-3 row with the same name and address (ศูนย์แว่นตาเรือนทอง, → `same_as_outlet`), one differs by a letter from a register shop in the same subdistrict (Max optical / Mac Optical, → `unclear`); 43 rows became 40 shops (three pairs are one shop from two lists) under round 3's rules.
- Round 4 (export 17:10 against 17:00): 02_STORES 3,577 → 3,617, the first 3,577 rows unchanged and in order, the 40 new rows equal the file in every cell (one district filled officially: ประเวศ, as the brief allowed), dates as text; 01_BRANDS 844 → 881, the 37 new rows equal the file; tab 16 exactly the 5 listed cells; 99_CHANGE_LOG kept its rows and gained the round's 3, its notes naming the district filled.
- The group tabs for 0.2.2 (export 17:08): 989 and 1,576 rows equal the 0.2.2 CSV files in every cell, all text; the dictionary rows 38 of 38; the change-log row YCL-20261218-OPT-GROUPS-003 was written one column to the left from `before` on and ChatGPT realigned it (export 17:10).

## Live checks (recorded with 0.2.4)

- GitHub Pages deployed the merge of #13 (`58f4b81`); `npm run verify:live`: **194 ok, 0 failed**.
- citymeter.pages.dev deploy run 50275263764 (`publish=true`): **150 / 150 live checks passed**; the family check warned `key OK=False` for opticalshops seconds after the deploy; checked again in Chrome afterwards: `/release.json` `staticKey` `70c8e4e1a49c8488` equals the only `r/<key>/js/` key in the live HTML (propagation lag).
- Thai on citymeter.pages.dev: 871 brands, 3,601 outlets, 989 groups, 173 markets without an optical shop; ในศูนย์การค้า 1,203 outlets in 332 venues (88 brands, Fashion Island 17); นอกศูนย์การค้า 2,398 outlets, 657 groups, 815 brands; 51% (865 of 1,702), first view ตลาดสวนพลู (6).
- English: roadside labels read “On the road, Phra Nakhon: 5 outlets, 5 brands. Select to explore the group”, the list “On roads · Bangkok”; `missing` empty.
- Phone 393 × 740 in Thai light and English dark: no horizontal scroll; no coordinate on screen; the owner's theme set back to auto.

## Automated (unit)

`npm test` — **181/181 passed** (Node 22): the two new tests in `tests/lang-en.test.js` fail on 0.2.2's `js/lang.js` and `js/lang-en.js`.

## Rendered harness (local, Playwright + Chromium in the container)

- An English sweep of 16 views (group and ย่าน lenses with ทั้งหมด · ในศูนย์การค้า · นอกศูนย์การค้า, a venue, two market and all four roadside groups, store cards, the table, the comparison chart) reading every visible text node, `aria-label`, `title` and `alt`: Thai is left only in names the data has no English for (neighbourhoods); no roadside label, no coordinate pair, `missing` empty, no page error. The same sweep on 0.2.2 found the roadside labels.
- ร้านที่ in Thai and English: ทั้งหมด 989 groups, ในศูนย์การค้า 332 groups with 1,203 outlets in 332 venues (most: Fashion Island 17), นอกศูนย์การค้า 657 groups; a store card and the table without coordinates.
- The phone layout (393 × 740) in Thai light and English dark: the first finding at the bottom, `missing` empty.

# Verification record — release 0.2.2 (2026-12-18)

Dataset: the research master exported 18 Dec 2026 16:27 (+07:00) after round 3 (SHA-256 `9387ddae…1c6a41`, 3,577 rows, 3,561 listed, 834 brands).

## Live byte check (GitHub Pages)

GitHub Pages deployed the merge of #12 (`387703d`) successfully; `npm run verify:live` with the manifest rebuilt at `387703d` (229 files): **194 ok, 0 failed**.

## Live checks on citymeter.pages.dev (Chrome on macOS, real tiles, 2026-12-18 ~17:00)

- citymeter.pages.dev deploy run 50269982792 (workflow dispatch, `publish=true`): the demo family check passed on the site and live, **150 / 150 live checks passed**; `/release.json` lists opticalshops 0.2.2 at `387703d`, cache tag `20261218-r4`, citymeter-shell 0.7.5.
- The live `data/optical.json` (2.9 MB): no `latitude`/`longitude`/`lat`/`lon` field, no coordinate pair, no `coordinateSource`; `points` is a string of 3,937 points (3,577 rows, then 360 venues, `opc-points/1`). The page text has no coordinate pair and no decimal of five places or more.
- Thai, group lens: ทั้งหมด 834 brands, 3,561 outlets, 989 groups, 173 markets without an optical shop, the first finding 51% (865 of 1,702); ในศูนย์การค้า 1,202 outlets in 332 venues (most: แฟชั่นไอส์แลนด์ 17), 88 brands; นอกศูนย์การค้า 2,359 outlets, 657 groups; 1,202 + 2,359 = 3,561. The address writes `f.where=mall`, never `venue:mall`.
- A store card (Lenskart, Fashion Island): หมุด “จุดร้านจากแหล่งทางการของร้าน ความละเอียดของจุดยังไม่ยืนยัน”, no พิกัด row; the table's column ร้านที่ reads ในศูนย์การค้า.
- English: the switch reads All · In malls · Outside malls, the store card is in English, `missing` empty; the outside-malls list showed “On the road, · กรุงเทพมหานคร” and “On the road, · อุบลราชธานี” for two roadside groups (fixed in 0.2.3, above).

# Verification record — release 0.2.1 (2026-12-18)

Dataset: the Optical shops research master exported 18 Dec 2026 15:57 (+07:00) after ChatGPT's quality round (SHA-256 `db8118aa…ef7be3`, 3,216 rows, 3,200 listed, asOf 2026-10-25); groups rebuilt with the official district of every group (rule `opc-2026-12-18`, unchanged).

## The research master round behind the data (export, scripted)

Claude compared the export of 15:57 with the one of 15:32 (`openpyxl`, cell by cell, and a re-run of the 510-issue list): 509 of the 510 listed issues gone and no new one in the tab (one row still has no province: its branch name does not say where it is); the same 3,216 rows in the same order; 440 rows changed in the brief's columns only (notes 338, district 128, dates, 15 held points, 4 venue links back to candidates, 6 provinces, 3 subdistricts); every URL that left a note is in a URL column of the same row; no point from Google Maps; 99_CHANGE_LOG kept its rows and gained 19.

## Automated (unit)

`npm test` — **175/175 passed** (Node 22) at commit `11599b1`.

## Rendered harness (local, Playwright + Chromium in the container)

Thai and English at 1536 px through the first view, every group, a market without an optical shop, a group, a shop, the ย่าน lens and the charts; the phone layout in Thai (light) and English (dark): no page errors, `missing` empty; the group card reads its district in English on the English page (“Khan Na Yao · Bangkok”).

## Live byte check (GitHub Pages)

`npm run verify:live` with the manifest rebuilt at `75a16ce` (the merge of #11, 226 files): **193 ok, 0 failed**. A first run had one HTTP 503 on `assets/venue-logos/siam-premium-outlets.svg` that did not repeat.

## Live checks on citymeter.pages.dev (Chrome on macOS, real tiles, 2026-12-18)

- citymeter.pages.dev deploy run 50263571659 (workflow dispatch, `publish=true`): the demo family check passed on the site and live, **150 / 150 live checks passed**; `/release.json` lists opticalshops 0.2.1 at `75a16ce`, cache tag `20261218-r3`, citymeter-shell 0.7.5.
- `/opticalshops/` in Thai at desktop width: the group lens opens on ตลาดมหาชัย at z16.1, pitch 56°, with 3,200 outlets in the filter; the page loads `?v=20261218-r3`.
- English, Fashion Island group (`f.group=OPC-TH-10FF0C5A59`): “Fashion Island · Khan Na Yao · Bangkok · rank 1 of 975”, `missing` empty.
- A 393 × 740 frame (`?lean=phone`, the browser's theme on Auto, dark): the first finding at the bottom, no horizontal scroll, `missing` empty.

## The research master's group tabs (export, scripted)

ChatGPT replaced 17_OPTICAL_GROUPS and 18_OPTICAL_GROUP_MEMBERS with the tables `scripts/export-groups-sheet.py` wrote from 0.2.1; the export of 16:22 holds **975 and 1,529 rows equal to the CSV files in every cell**, all as text; 06_DATA_DICTIONARY holds the 38 rows of the two tabs once each; 99_CHANGE_LOG gained the two rows of the write-back (0.2.0, then 0.2.1).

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

Published by citymeter.pages.dev deploy run 50258990465 (workflow dispatch, `publish=true`); the run before it (50258768269) stopped on an HTTP 503 from montri-th.github.io/restaurant while taking its snapshot, unrelated to this release.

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

Published by citymeter.pages.dev deploy run 48291640745 (workflow dispatch, `publish=true`, release assembled 11:28:30 UTC), after the hub (montri-th/CityMETER#42), the deploy repository (#15) and 20 shell 0.6.9 pull requests were merged with the owner's approval.

- Workflow log: “Demo family check (live; pass)” for all 22 demos (shell 0.6.9, menu of 22, nothing missing or extra, groups as the hub) and **138 / 138 live checks passed**.
- `/release.json`: channel production, 22 demos, every one on citymeter-shell 0.6.9.
- Every one of the 22 pages: the `js/shell/datasets.js` the page loads (through its import map, or the content-hashed path in Road and Transit) lists the same 22 paths as `/demos/demos.json`; Optical Shops is Location and declares English in all of them.
- The dataset menu opened on Hotel (Land), Tourism (Location) and Hospital (Living), in Thai and English, at 1280 px and in a 393 × 740 frame (`?lean=phone`): Optical Shops sits under LOCATION, is visible, opens `/opticalshops/` and carries `at` and, from an English page, `lang=en`.
- `/opticalshops/` in Thai and English at 1536 × 784: the first view names วงแหวนรามอินทรา, ราชประสงค์–ชิดลม and สยาม above their pins; no console errors; in English `missing` stays empty after opening Bangkok › สยาม (16 brands, 20 outlets, 4 venues).
- `/opticalshops/` at 393 × 740 in Thai and English: no horizontal scroll, `missing` empty; the first finding, the legend and the credit sit above the bottom bar.
- Light and dark: dark at 1536 × 784 in Thai and English, light at 1536 × 784 in Thai and in a 393 × 740 frame in English (the browser's theme setting for this demo was put back to Auto afterwards). One 1000 × 784 frame opened the lean map (“แผนที่แบบเบา”) while three maps ran in the same tab; the page alone in the tab opened the full map in both themes.

## Not checked here

Safari and a physical phone, a full accessibility audit (keyboard paths were not walked end to end on the live site), and whether the sheet lists every optical shop in Thailand.
