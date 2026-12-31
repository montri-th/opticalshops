# Data and method

**Dataset:** CityMETER Optical Shops Thailand (ทะเบียน `research.TH.optical`, กลุ่ม Location)
**Source:** CityMETER Optical Shops Thailand — Research Master, แท็บ 02_STORES (export 19 ธ.ค. 2569 14:35 น. หลังรอบเพิ่มร้านท้องถิ่นของ Codex YCL-20261219-OPT-MAPS-01 ถึง 23, SHA-256 `7fa7de0bd6a1bcee7dd9e21550239ce6ed7fe088a198c91a0766ec154aac27c1`, 4,356 แถว · รุ่น 0.2.4 ใช้ export 12:25 น. ชุด YCL-20261219-OPT-QA-01 ถึง 18 `e6db689a…b73a69c` 3,618 แถว · รุ่น 0.2.3 ใช้ export 18 ธ.ค. 17:10 น. `67e9ecdb…a15438e` 3,617 แถว · รุ่น 0.2.2 ใช้ export 16:27 น. `9387ddae…1c6a41` 3,577 แถว · รุ่น 0.2.1 export 15:57 น. · รุ่น 0.2.0 export 15:32 น. `d352eb37…6c05d27` 3,216 แถว · รุ่น 0.1.x export 9 ธ.ค. 2569 `265dab69…b2085` 3,213 แถว)
**Data checked to:** 25 ต.ค. 2569 (`meta.asOf`) · วันที่ตรวจรายแถว 23 ต.ค. – 8 พ.ย. 2569
**Record grain:** หนึ่งรายการจุดขายจากแหล่งของร้าน หลังกระทบยอดตัวตนแหล่งข้อมูลแล้ว ไม่ใช่หน้าร้านที่ยืนยันจากการลงพื้นที่ · **หน่วยนับ (ตั้งแต่ 0.2.4):** หนึ่งสถานที่ขาย — physical_site_id ถ้า master ให้ ไม่มีก็ outlet_id
**Release level:** public research demo; not a market census; not production

> บนหน้าจอเรียกหนึ่งรายการว่า “สาขา” และนับ “แบรนด์” แบบไม่ซ้ำแยกกัน ร้านอิสระหนึ่งร้านนับเป็นหนึ่งแบรนด์

## 1. วิธีนับ

ตั้งแต่รุ่น 0.2.4 นับตามกติกาของ research master ฉบับ 19 ธ.ค. 2569 (แท็บ 00_README หัวข้อ “วิธีนับร้าน”: ใช้ physical_site_id ก่อน outlet_id เมื่อซ้ำให้เลือกแถวหลักของสถานที่เดียว ไม่รวมเพราะชื่อหรือจุดอาคารเดียวกัน และไม่ใช้จุดโครงการหรือจุดประมาณเป็นทางเข้า) และคำขอของเจ้าของ 19 ธ.ค. 2569 (นับ physical_site_id ที่ไม่ว่างครั้งเดียว มิฉะนั้นใช้ outlet_id ไม่ตัดแถวตาม dedup_status อย่างเดียว และไม่รวมร้านคนละแบรนด์เพราะพิกัดใกล้กัน):

- **หนึ่งครั้งต่อสถานที่** — physical_site_id ถ้ามี ไม่มีก็ outlet_id · สถานที่ที่มีหลายแถวนับที่แถวหลัก ซึ่งคือแถวเดียวของสถานที่ที่ dedup_status เป็น `source_listing_retained` (รุ่น 0.2.5: 95 สถานที่ 192 แถว · รุ่น 0.2.4: 26 สถานที่ 52 แถว · `scripts/build-data.py` หยุดเมื่อสถานที่ใดมีแถวหลักไม่เท่ากับหนึ่ง)
- **dedup_status (คอลัมน์ BD) อย่างเดียวไม่ตัดแถวออก** — แถวที่ยังตรวจตัวตนแต่ไม่มีรหัสสถานที่ยังนับหนึ่งสาขา (รุ่น 0.2.5: 13 แถว รอตรวจการรวม 4 รวมแถว 2632 และ 2741 · ผู้สมัครที่อาจซ้ำ 9) หน้าเว็บบอกว่า “ยังตรวจว่าซ้ำกับอีกรายการหรือไม่ นับเป็นหนึ่งสาขาไปก่อน” (`identity`)
- ต้องระบุจังหวัด และยังอยู่ในรายชื่อปัจจุบันของแหล่ง (operating_status ไม่ใช่ `historical_current_status_unresolved` และไม่ใช่ปิดแล้ว) ตามความหมาย “ยังอยู่ในรายชื่อแหล่งหลัก” ของ `count_eligibility`
- ร้านคนละแบรนด์ที่อยู่ใกล้กันไม่รวมกัน: รวมเฉพาะแถวที่ master ผูก physical_site_id ไว้ ไม่ใช้ชื่อหรือระยะ

| กลุ่ม (`cohort`) | แถว | ความหมาย |
|---|---:|---|
| `listed` | 4,258 | สาขาที่นับ — ค่าเริ่มต้น |
| `review` | 98 | สถานที่เดียวกับรายการหลัก 97 (`same_site`, `siteOf` = outlet_id ของแถวหลัก) · หลักฐานเก่าไม่มีรายชื่อปัจจุบัน 1 (`historical`) · (รุ่น 0.2.4 มีแถวไม่ระบุจังหวัด 1 ซึ่งรอบ MAPS เติมแล้ว) — อยู่ในไฟล์ ดูได้ในตัวกรอง แต่ไม่บวกเข้าจำนวนเริ่มต้น |

ข้อความใน MCP_SPATIAL_POLICY `count_eligibility` ของ master ยังเขียนว่าต้องเป็น `source_listing_retained` จึงขัดกับกติกาข้อแรกและข้อสอง รุ่นนี้ทำตาม 00_README และคำขอ 19 ธ.ค. และเก็บข้อความเดิมไว้ใน `meta.policyCountEligibility` ให้เจ้าของตัดสินว่าจะแก้ข้อความนโยบายหรือไม่ · รุ่น 0.2.3 และก่อนหน้านับ outlet_id ที่เป็น `source_listing_retained` ซึ่งนับสถานที่เดียวกันสองครั้งได้ (เช่น แถว 2523/3079 และ 2531/3076) และตัดแถวที่ยังตรวจตัวตนออกทั้งหมด

สถานะรายแถว (`status`) คงตามแหล่ง: `source_listed_not_field_verified` 4,354 แถว (“พบในแหล่งข้อมูล”), ประวัติที่ยังไม่รู้สถานะปัจจุบัน 1 แถว (ไม่นับตั้งแต่ 0.2.4) และร้านชั่วคราวที่ยังไม่ยืนยันวันที่ 1 แถว (นับ เพราะแหล่งทางการยังระบุ) ไม่มีแถวใดถูกเปลี่ยนเป็น “เปิดอยู่”

## 2. แหล่งของรายการ

| แหล่ง (`sourceType`) | สาขา (listed) |
|---|---:|
| store locator ทางการของร้าน | 2,392 |
| รายชื่อร้านจำหน่ายของผู้ผลิตและผู้แทนจำหน่าย (`official_manufacturer_stockist`) | 718 |
| ไดเรกทอรีร้านของบุคคลที่สาม (`third_party_directory`, ตั้งแต่ 0.2.5) | 420 |
| รายชื่อสมาชิกชมรม (ร้านอิสระ) | 310 |
| ตารางสาขาทางการของร้าน | 159 |
| รายชื่อติดต่อทางการของร้าน | 66 |
| OpenStreetMap (`openstreetmap_shop_optician`, ตั้งแต่ 0.2.2) | 65 |
| รายชื่อคู่ค้าของผู้ผลิต | 46 |
| หน้าสาขาทางการ | 27 |
| อื่น ๆ (directory ของศูนย์ ตัวเลือกสาขา โซเชียลทางการ ข่าว) | 55 |

รอบ 18 ธ.ค. 2569 (รุ่น 0.2.2) เพิ่ม 361 ร้านจากแท็บ 16_INDEPENDENT_CANDIDATES ของ research master ตามคำขอของเจ้าของ (หาร้านแว่นท้องถิ่นที่ไม่ใช่เครือเพิ่ม และทำข้อมูลให้ครบทั้งประเทศ): รายชื่อร้านจำหน่ายกรอบแว่น April Eyewear และ NamsilpThai (CHARMANT, WIZ) 286 ร้าน · OpenStreetMap 65 ร้าน (ODbL) · หน้าร้านทางการ 10 ร้าน · ChatGPT หาและลงแท็บ 16 แล้ว Claude เทียบกับ 02_STORES ด้วยจังหวัด อำเภอทางการ ชื่อ และจุด (ชื่ออย่างเดียวไม่นับ) เตรียมแถวด้วยสคริปต์ แล้ว ChatGPT วาง Claude ตรวจไฟล์ export ทุกช่อง · อีก 235 ผู้สมัคร (ชื่อนิติบุคคล อาจเป็นสาขาเครือ หรืออาจซ้ำกับร้านเดิม) รอการตัดสินก่อน

รอบ 4 (รุ่น 0.2.3) ChatGPT ตัดสิน 235 ผู้สมัครนั้นในแท็บ 16 (`review_decision`: ซ้ำกับร้านเดิม 24 · ร้านอิสระใหม่ 44 · สาขาใหม่ของแบรนด์เดิม 1 · ไม่ใช่หน้าร้าน 1 · ไม่ใช่ร้านแว่น 1 · หลักฐานไม่พอ 164) Claude ตรวจผลด้วยสคริปต์ แล้วเทียบผู้สมัครที่เป็นร้านใหม่กับ 02_STORES ปัจจุบัน (รวมแถวรอบ 3) อีกครั้ง: เปลี่ยนผล 2 แถว (ศูนย์แว่นตาเรือนทองซ้ำกับแถวรอบ 3 ทั้งชื่อและที่อยู่ · Max optical ชื่อต่างจาก Mac Optical ในทะเบียนหนึ่งตัวอักษรในแขวงเดียวกัน จึงเป็นหลักฐานไม่พอ) · เพิ่ม **40 ร้าน** จาก 43 แถว (สามคู่เป็นร้านเดียวกันจากสองรายชื่อ): รายชื่อผู้แทนจำหน่ายกรอบแว่น 38 · หน้าร้านทางการ 2 · ไม่มีจุดทุกร้าน (รายชื่อไม่ให้พิกัด) · โกลเด้นออพติคที่เดอะมอลล์นครราชสีมาเป็นสาขาของแบรนด์เดิม อีก 39 ร้านเป็นแบรนด์ใหม่ 37 แบรนด์ · ChatGPT วางตามไฟล์ Claude ตรวจไฟล์ export ทุกช่อง

ประเภทร้าน (`segment`, บนจอเรียกกลุ่มร้านจนถึงรุ่น 0.1.x) ตาม research master (รุ่น 0.2.5): เครือร้านแว่น 2,529 สาขา / 23 แบรนด์ · ร้านท้องถิ่นหลายสาขา 48 / 20 · บูติกและศูนย์สายตา 40 / 16 · แว่นกันแดด 53 / 3 · ร้านอิสระจากทะเบียนชมรม 310 / 309 · ร้านจากรายชื่ออื่น (ผู้ผลิต ผู้แทนจำหน่าย ไดเรกทอรี ศูนย์การค้า OpenStreetMap; ก่อน 0.2.2 ชื่อ “ร้านจากรายชื่อผู้ผลิตและศูนย์การค้า”) 1,278 / 1,209 · Top Charoen คนเดียว 1,705 สาขา (40%)

รอบ 19 ธ.ค. 2569 (รุ่น 0.2.4) Codex แก้และตรวจ master กลับ (change log YCL-20261219-OPT-QA-01 ถึง 18): 02_STORES 283 แถวได้จุด สถานะจุด หรือรหัสสถานที่ใหม่ · 26 คู่แถวได้ physical_site_id เดียวกัน · บันทึกที่มาของจุดใน GEOCODE_LOG (255 แถว) และคิวตรวจใน 19_QA_NATIONWIDE (1,478 แถว) · เพิ่มห้างศรีศิลป์การแว่น ยะลา (แถว 3619 `OPL-1dd6552f198862d9`) เป็นแถวที่ 3,618

รอบ MAPS วันเดียวกัน (รุ่น 0.2.5, change log YCL-20261219-OPT-MAPS-01 ถึง 23 โดย Codex): เพิ่ม **ร้านท้องถิ่น 738 แถว** (ไดเรกทอรีร้านของบุคคลที่สาม 420 · รายชื่อผู้แทนจำหน่ายของผู้ผลิต 318 ทุกแถวเป็นประเภท “ร้านจากรายชื่ออื่น”) และเติมจุดให้แถวเดิม 584 แถว · จุดที่รอบนี้เติม 1,284 จุดส่วนใหญ่มาจากระเบียนสถานที่ของ Google Maps (`coordinate_source_url`) และ GEOCODE_LOG บันทึกสิทธิ์ว่า “ข้อมูลเพื่อการวิจัย ทวนสิทธิ์ก่อนเผยแพร่” · physical_site_id เพิ่มเป็น 95 สถานที่ · 02_STORES เป็น 4,356 แถว

## 3. พิกัด

แถวได้พิกัดจากหลักฐานของ research master หรือกติกาสถานที่ของเจ้าของเท่านั้น (`placed`) และ **แยกสิทธิ์แสดงกับเกณฑ์นับ** ตามคำขอของเจ้าของ 19 ธ.ค. 2569 (ไม่ใช้พิกัดดิบแทนจุดที่พัก และไม่แสดงจุดโครงการหรือจุดประมาณเป็นพิกัดทางเข้าจริง):

| ที่มา | สาขา (listed) | แสดงบนแผนที่ | ความหมาย |
|---|---:|---|---|
| `own` | 3,812 | 3,812 | จุดที่แหล่งเผยแพร่เอง (`geometry_status` source_point_not_field_verified) — ไม่ใช่ประตูร้านที่ลงพื้นที่ยืนยัน · จุดที่ GEOCODE_LOG บันทึกว่า “ทวนสิทธิ์ก่อนเผยแพร่” (1,284) และจุดห้างศรีศิลป์การแว่น ยะลา ที่บันทึกว่า “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ” แสดงตามคำตัดสินของเจ้าของ (ข้อ 9; รุ่น 0.2.4 ไม่แสดงจุดยะลา) |
| `host` | 345 | 345 | จุดอ้างอิงของศูนย์ อาคาร โครงการ สถานี หรือจุดร่วมที่ master บันทึก (`host_context_only`) — แสดงเป็น “จุดตัวแทนศูนย์การค้า ไม่ใช่ประตูร้านหรือชั้นที่ตั้ง” ไม่ใช่หน้าร้านหรือทางเข้า |
| `approx` | 1 | 0 | แนวหน้าร้านโดยประมาณ (`approximate_frontage_reference`, แว่นตาพลาญชัย ร้อยเอ็ด แถว 3548 ประมาณ ±25 ม.) — ใช้นับย่านและกลุ่ม ไม่แสดงเป็นจุดหรือทางเข้า (`pointWithheld: approximate`) |
| ไม่มีพิกัด | 100 | — | แหล่งไม่ให้จุด 94 · พักหมุดที่ขัดหลักฐาน 6 (`source_location_conflict_held` ไม่ใช้ และไม่อ่าน raw_source_latitude/longitude แทน) — ยังนับในจังหวัดและตาราง ไม่มีหมุด ไม่เข้าย่าน ไม่เป็นศูนย์ของย่านใด |

- จุดที่ไม่แสดง (`approx` และสิทธิ์ยังไม่ยืนยัน) ไม่อยู่ใน `data/optical.json` ในรูปใดเลย ตัวสร้างข้อมูลเขียนไว้ในไฟล์ข้างนอก repo (`--private-out`) และไม่ใช้วาดขอบย่านใด
- กติกาสถานที่ของเจ้าของ (`venue`, 29 พ.ย. 2569 01:29, MCP_SPATIAL_POLICY `demo_host_venue_link_owner_approval_20261129`: จุดอ้างอิง ไม่ใช่ตำแหน่งร้าน) ยังอยู่ในโค้ด แต่รอบนี้ไม่มีแถวใช้ เพราะ master บันทึกจุดอ้างอิงของศูนย์ให้แถวเหล่านั้นเองแล้ว (`host`)
- ไม่มีหมุดผิดนอกทุกจังหวัด (รุ่น 0.2.3 มี 3 แถว)
- จุดที่ตกจังหวัดอื่นจากที่แหล่งระบุ 3 แถว (รุ่น 0.2.3 มี 28 แถว): `OPL-094edab9af3d16c3` (ระบุกรุงเทพฯ จุดอยู่สมุทรปราการ) · `OPL-722a74bcd083f46f` (ระยอง/ชลบุรี) · `OPL-38cff6c009f89aea` (สิงห์บุรี/ลพบุรี) คงจังหวัดตามแหล่ง และรายงานไว้ใน `data/build-report.json` → `pointInOtherProvince` ให้ตรวจที่ master
- ร้านที่ใช้พิกัดเดียวกันยังเป็นหนึ่งหมุดต่อหนึ่งรายการ หน้าจอขยับหมุดให้เห็นทุกตัวโดยไม่เปลี่ยนพิกัดจริง
- จุดจาก OpenStreetMap (`geometry_role` openstreetmap_shop_point_not_field_verified, ตั้งแต่ 0.2.2) เป็นจุดที่ผู้ร่วมแก้ไข OpenStreetMap ปักไว้ ใช้ภายใต้ ODbL (© OpenStreetMap contributors) ไม่ใช่จุดที่ลงพื้นที่ยืนยัน
- **หน้าเว็บไม่แสดงพิกัด และไฟล์ข้อมูลไม่มีช่อง lat/lon ให้อ่านตรง ๆ** (ตั้งแต่ 0.2.2) ตามคำขอของเจ้าของ 18 ธ.ค. 2569 (ไม่แสดงพิกัดบนหน้าเว็บ และทำให้ดึงข้อมูลออกไปได้ยากขึ้นด้วยการเข้ารหัสไฟล์ข้อมูล): `data/optical.json` เก็บจุดของทุกแถวและทุกสถานที่ใน `points` (รูปแบบ `opc-points/1`, `scripts/point_codec.py`) หน้าเว็บถอดในหน่วยความจำเพื่อวางหมุดเท่านั้น (`js/point-codec.js`) การ์ดร้านบอกแค่ที่มาของหมุด ตารางบอกแค่ในหรือนอกศูนย์การค้า และไม่เผยแพร่ลิงก์ที่มาของจุด (`coordinate_source_url` มักเป็นลิงก์แผนที่ที่มีพิกัดอยู่ในตัว) · นี่คือการทำให้ดึงข้อมูลยากขึ้น ไม่ใช่การกันสิทธิ์เข้าถึง: เว็บ static กับ repo สาธารณะยังถอดจุดได้ด้วยการรันโค้ดของหน้า การกันจริงต้องย้ายข้อมูลไปไว้หลัง API ซึ่งเป็นเรื่องรอเจ้าของตัดสิน

## 4. สถานที่

สถานที่ (360 แห่ง: ศูนย์การค้า 158 · ไฮเปอร์มาร์เก็ต 148 · ตลาด 28 · คอมมูนิตี้มอลล์ 24 · เอาต์เล็ต 2) มาจากทะเบียนสถานที่ CityMETER ด้วย id เท่านั้น:

- `common_retail_venue_ids` ของ master (01_VENUES id) เมื่อสถานะลิงก์เป็น `linked_primary_located_in_evidence`, `accepted_identity_and_located_in` หรือ `source_qualified_named_host_identity`
- มิฉะนั้น `citymeter_shopping_center_id` (CityMETER Shopping Center uuid) ผ่าน crosswalk uuid → 01_VENUES 105 คู่ จากเดโม Shopping Center
- 01_VENUES id ที่ไม่อยู่ในรายชื่อสถานที่ของเดโม Shopping Center 22 แถว (id ในทะเบียนกลางที่ยังไม่ผ่านนิยามสถานที่): ไม่ผูกสถานที่
- ไม่มีการจับคู่ด้วยชื่อหรือความใกล้

อาคารของสถานที่ (121 รูป 68 สถานที่) มาจากเดโม Shopping Center (ตาม venue id) และ Luxury Brands (ตาม Shopping Center id) ซึ่งได้จาก OpenStreetMap (ODbL)

## 5. ย่าน

ย่านคือ **ทะเบียนย่านกลาง CityMETER** ชุดเดียวกับที่ Commercial District เผยแพร่ (`data/boundaries.geojson` + `data/neighborhoods.json` ที่ commit `59a62a65…`) ไม่ได้วาดใหม่ที่นี่ รายละเอียดใน [docs/NEIGHBORHOOD_METHOD.md](docs/NEIGHBORHOOD_METHOD.md)

- สมาชิกของย่านหาด้วย point-in-polygon บนขอบที่เผยแพร่ ตอน build และเก็บใน `areaId` ของแต่ละแถว (หน้าเว็บใช้ค่านี้ ผลตรงกับ point-in-polygon ทุกแถว: `tests/area-insight.test.js`)
- เผยแพร่เฉพาะย่านที่มีสาขาที่มีพิกัดอย่างน้อยหนึ่ง: 352 จาก 907 ย่าน · สาขา listed ในย่าน 849
- ตรวจเทียบกับจำนวนร้านแว่นที่ Commercial District นับไว้เอง (export เก่ากว่าและวางจุดต่างกัน): ที่นี่ 849 ในย่าน 352 · ที่นั่น 761 ในย่าน 341 · ต่างกัน 62 ย่าน มากสุดราชประสงค์–ชิดลม 25 ต่อ 16 — เป็นการตรวจ ไม่ใช่ข้อมูลเข้า (`data/build-report.json` → `checkAgainstCommercialDistrict`)

## 6. จังหวัด

กรอบ 77 จังหวัดจาก CityMETER production boundaries ตามที่ Commercial District เผยแพร่ (`data/provinces.geojson` metadata: source commit และ SHA-256) ใช้นำทางและนับเท่านั้น ไม่ใช่เอกสารเขตปกครอง จังหวัดของแถวมาจากชื่อที่แหล่งระบุ ไม่ใช่จากพิกัด

## 7. สี

สเกล `count` ของ LDS 0.9.7 ครบ 41 ระดับ (scaleVersion `4ff5c1fb…80`) ตามลำดับค่าของสิ่งที่อ่านอยู่บนจอ (ย่าน จังหวัด หรือช่องของ matrix) ค่าเท่ากันได้สีเดียวกัน ค่าสูงสุดได้สีเข้มสุด ศูนย์เป็นข้อเท็จจริงที่วัดได้ (สีระดับ 0 + เส้นขอบศูนย์) ไม่ใช่ระดับ สีเดียวกันทั้งธีมสว่างและมืด

## 8. โลโก้

- แบรนด์: 57 โลโก้จากแท็บ 01_BRANDS (`logo_sha256`) ทุกไฟล์ตรวจ SHA-256 แล้วฝังไบต์เดิมใน `assets/brand-logos.svg` บนพื้นรอง (stone 38 · ขาว 10 · เข้ม 9) ไม่ลงสี ไม่กลับสี ไม่ครอป · ครอบคลุม 2,705 จาก 3,561 สาขา (เครือ 2,572/2,575 · บูติก 42/42 · แว่นกันแดด 52/52 · ร้านท้องถิ่น 39/48 · ร้านอิสระและรายชื่อผู้ผลิต 0) ร้านที่ไม่มีโลโก้แสดงชื่อ
- ลิงก์ไฟล์ภาพที่อยู่บนโฮสต์ของ Google (googleusercontent.com) ไม่อยู่ในทะเบียนของหน้าเว็บ คงไว้ใน `assets/brand-logos-manifest.json` (1 โลโก้)
- สถานที่: 81 จาก 360 สถานที่ มีโลโก้จากทะเบียนของครอบครัวเดโม (Shopping Center, Luxury Brands) ตาม venue id ทุกไฟล์ตรวจ SHA-256 (`data/venue-logos.json`)

## 9. สิทธิ์ (ตัดสินบางส่วนแล้ว 19 ธ.ค. 2569)

research master ระบุ (`rights_gate`) ว่าการเข้าถึงสาธารณะไม่ได้ให้สิทธิ์เผยแพร่ซ้ำหรือใช้เชิงพาณิชย์ รุ่นนี้เผยแพร่พิกัดและชื่อรายสาขาแบบเดียวกับ Luxury Brands ตามคำขอของเจ้าของ (9 ธ.ค. 2569) โดยไม่มีเบอร์โทรและที่อยู่ถนน จุดที่มาจาก Google Maps — 216 สาขาจากบันทึกธุรกิจบน Google Maps (`published_google_business_record_point`) และ 21 สาขาที่ร้านลิงก์ไปยัง Google place รวม 237 จาก 2,676 สาขาที่มีพิกัดในรุ่น 0.1.x (รอบ 18 ธ.ค.: 216 สาขาจากบันทึกธุรกิจบน Google Maps ยังเหมือนเดิม) (250 สาขามีลิงก์ที่มาของพิกัดไปที่ Google Maps) — มีความเสี่ยงด้านเงื่อนไขการใช้ข้อมูลสูงกว่าจุดจาก store locator ของร้านเอง

รุ่น 0.2.4 (export 19 ธ.ค. 2569): สาขาที่นับและแสดงหมุดซึ่งจุดมาจากระเบียนสถานที่ของแผนที่ออนไลน์มี 266 จาก 2,905 (บันทึกธุรกิจ 218 · ร้านหรือผู้ให้ลิงก์ไปยัง place 48) ยังแสดงตามรุ่นก่อนจนกว่าเจ้าของจะตัดสิน · ส่วนจุดที่ GEOCODE_LOG ของ master บันทึกเองว่า “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ” (1 จุด ห้างศรีศิลป์การแว่น ยะลา) ไม่เผยแพร่ตั้งแต่รุ่นนี้ แถวนั้นยังนับในย่านและกลุ่ม (ข้อ 3)

**ตามคำขอของเจ้าของ 19 ธ.ค. 2569** 1,284 จุดที่รอบ MAPS เติม (ส่วนใหญ่มาจาก Google Maps, GEOCODE_LOG “ข้อมูลเพื่อการวิจัย ทวนสิทธิ์ก่อนเผยแพร่”) แสดงเป็นหมุดเหมือนจุดอื่นที่แหล่งเผยแพร่ · จุดเดียวที่บันทึกว่า “ยังไม่ยืนยันสิทธิเผยแพร่ต่อ” (ห้างศรีศิลป์การแว่น ยะลา แถว 3619) แสดงด้วยตามคำขอวันเดียวกัน (`OWNER_CLEARED_POINTS` ใน `scripts/build-data.py`) · จุดที่ยังไม่แสดงเหลือแนวหน้าร้านโดยประมาณ 1 จุด เพราะจุดประมาณไม่แสดงเป็นทางเข้า
## 10. ย่านของร้านแว่น

ตั้งแต่รุ่น 0.3.0 หน้านี้แสดงย่านของร้านแว่นในรูปแบบเดียวกับเดโมร้านค้าอื่น ตามที่เจ้าของขอเมื่อ 31 ธ.ค. 2569 กลุ่มร้านแว่นที่หน้านี้เคยสร้างเอง (รุ่น 0.2.0–0.2.18: ในห้าง รอบตลาด ริมถนน) ปุ่ม “ร้านที่” และรายการตลาดที่ยังไม่มีร้านแว่น เลิกใช้แล้ว

- หน้าแรกอ่านตามย่านจากทะเบียนย่านกลาง (ข้อ 5) สีบอกจำนวนแบรนด์ไม่ซ้ำ โฟกัสสามย่านที่มีแบรนด์มากที่สุด
- ย่านของร้านแว่นเอง คือจุดที่ร้านแว่นอยู่ใกล้กันตั้งแต่ 3 ร้าน หาและวาดขอบด้วยวิธีเดียวกับธุรกิจอื่นทุกชนิดใน CityMETER · Administrative Area (`data/market/zones/opticalshops.json` วิธีอยู่ใน DATA_METHOD.md §28 และ §30 ของเดโมนั้น) หน้านี้อ่านไฟล์ที่นั่นเมื่อเปิดดู ไม่คำนวณเองและไม่คัดลอกมาเก็บ
- รอบ 30 ธ.ค. 2569 (dataset Optical Shops · แหล่ง research master · ข้อมูลตรวจถึง 25 ต.ค. 2569 · ทั้งประเทศ): 256 ย่าน มีร้านแว่น 1,249 จาก 4,156 สาขาที่นับและมีจุด · สถานที่ที่คล้ายย่านเหล่านั้นแต่ยังไม่พบร้านแว่นในระยะ 500 ม. 39 แห่ง · สิ่งที่พบใกล้ย่านร้านแว่นมากกว่าที่ควรจะเป็นคือศูนย์การค้า (30.8% เทียบ 16.8%) และตลาด (39.7% เทียบ 22.6%) การอยู่ใกล้กันไม่ได้แปลว่าเป็นสาเหตุ
- ลิงก์ของกลุ่มเดิมยังเปิดได้: `js/old-groups.js` อ่านจุดกลางของกลุ่มจาก `data/old-groups.json` (1,183 กลุ่มของรุ่น 0.2.18) แล้วเปิดย่านที่อยู่ตรงนั้น
- แท็บ `17_OPTICAL_GROUPS` และ `18_OPTICAL_GROUP_MEMBERS` ใน research master เก็บไว้เป็นประวัติ ผลที่หน้าเว็บใช้ตอนนี้อยู่ในแท็บ `WEB_BUSINESS_ZONES`

## 11. ข้อจำกัด

1. รายการจากแหล่ง ไม่ใช่ร้านที่ยืนยันว่าเปิดอยู่จากการลงพื้นที่ และไม่ใช่สำมะโน
2. ร้านอิสระมาจากรายชื่อสมาชิกชมรม รายชื่อผู้แทนจำหน่ายกรอบแว่นสามราย และ OpenStreetMap (0.2.2) ยังไม่ใช่ทุกร้าน · ร้านจากรายชื่อผู้แทนจำหน่ายส่วนใหญ่ยังไม่มีหมุด จึงนับในจังหวัดแต่ยังไม่เข้าย่าน
3. จุด `host` และ `venue` เป็นจุดอ้างอิงของสถานที่ ไม่ใช่ประตูหรือยูนิตของร้าน · จุด `approx` เป็นแนวหน้าร้านโดยประมาณ ใช้นับแต่ไม่แสดง
4. ชื่อย่านเป็นฉบับร่างรอตรวจชื่อท้องถิ่น และไม่มีชื่ออังกฤษ
5. ห้ามใช้จำนวนร้านอนุมานยอดขาย คนเดิน รายได้ หรือความต้องการ
6. ย่านของร้านแว่นคำนวณจากจุดของร้าน ระยะเป็นเส้นตรง ไม่ใช่ระยะเดิน และ “อยู่ใกล้ตลาด” ไม่ได้แปลว่าขายดี
7. 13 สาขาที่ยังตรวจตัวตนอยู่นับเป็นหนึ่งสาขาไปก่อน (ข้อ 1) ถ้า master ยืนยันภายหลังว่าซ้ำ จำนวนจะลดลง
8. จุดจากระเบียนสถานที่ของแผนที่ออนไลน์ (รวม 1,284 จุดของรอบ MAPS) แสดงตามคำตัดสินของเจ้าของ 19 ธ.ค. 2569 (ข้อ 9) ไม่ใช่จุดสำรวจและไม่ใช่ทางเข้า · ร้านจากไดเรกทอรีของบุคคลที่สามเป็นรายการที่ยังไม่ยืนยันว่าเปิดอยู่

## 12. สร้างข้อมูลใหม่

```sh
python3 -I scripts/build-data.py --master <export.xlsx> --commercialdistrict <checkout> \
  --shoppingcenter <checkout> --luxury <checkout> --read-on YYYY-MM-DD --private-out <file outside the repository>
python3 -I scripts/build-brand-logos.py --master <export.xlsx> --files <folder of logo files> --read-on YYYY-MM-DD
python3 -I scripts/build-venue-logos.py --shoppingcenter <checkout> --luxury <checkout> --read-on YYYY-MM-DD
python3 -I scripts/publication_filter.py --check   # ขั้นสุดท้าย (ข้อ 15): ต้องไม่มีอะไรเหลือให้ตัด
npm test
```

ผลแต่ละรอบอยู่ใน `data/build-report.json` (จำนวนรายกลุ่ม หมุดผิด จุดต่างจังหวัด crosswalk การเทียบกับ Commercial District)

## 13. อาคารทั้งไซต์ของศูนย์

- **สิ่งที่แสดง:** เมื่อเปิดร้านหรือสถานที่ในศูนย์ที่มีไซต์ตรวจแล้ว แผนที่วาดอาคารทุกหลังของไซต์นั้นเป็น 3 มิติในสีเดียวกัน ไม่ใช่เฉพาะหลังที่จุดของร้านตั้งอยู่
- **แหล่ง:** จุดภายในอาคารละหนึ่งจุดจาก CityMETER · Shopping Center (`data/venue-sites.json` · 394 ไซต์ 5,764 จุด · ชีตวิจัยส่งออก 16 ธ.ค. 2569) จับกับอาคาร OpenStreetMap ของแผนที่ฐาน และอาคารของ CityMETER เฉพาะที่ OpenStreetMap ไม่มี
- **กติกา:** ร้านผูกกับศูนย์ด้วยรหัสสถานที่ในข้อมูล ศูนย์ที่มีรอยอาคารตรวจแล้วคงรอยเดิมไว้ แล้วเติมเฉพาะอาคารอื่นของไซต์ · ไม่จับคู่ด้วยชื่อหรือด้วยอาคารที่ใกล้ที่สุด · อาคารที่จุดของสถานที่อื่นตั้งอยู่ไม่ถูกนับเป็นของไซต์
- **ขอบเขต:** ศูนย์ที่ยังไม่มีไซต์ตรวจแล้วแสดงเฉพาะอาคารที่จุดของศูนย์หรือของร้านตั้งอยู่ · ความสูงเป็นค่าของแผนที่ฐานหรือแบบจำลอง ใช้ดูภาพ ไม่ใช่ค่าที่วัด · ตำแหน่งยูนิตของร้านในศูนย์ไม่ได้วาด · ถ้าไฟล์ไซต์โหลดไม่ได้ หน้านี้ยังทำงานและแสดงอาคารเท่าที่มีเหมือนเดิม
- **ร้านที่ไม่ได้ผูกกับศูนย์:** เมื่อเปิดร้าน แผนที่แสดงอาคารที่หมุดตั้งอยู่ (ยอมให้หมุดอยู่นอกผนังได้ไม่เกิน 3 ม.) ถ้าใต้หมุดไม่มีอาคาร ใช้อาคารที่ใกล้ที่สุดภายใน 25 ม. มีเส้นประรอบอาคารบนพื้น ระยะ และคำว่ายังไม่ยืนยัน · เป็นการอ่านจากตำแหน่ง ไม่ใช่หลักฐานว่าร้านอยู่ในอาคารนั้น
- **โค้ด:** `js/shell/venue-campus.js` (ชุดกลาง citymeter-shell 0.7.8 ไบต์เดียวกันทุกเดโม)

## 14. ป้ายจังหวัดที่เป็นศูนย์

จังหวัดที่ตัวกรองปัจจุบันให้ค่า 0 ไม่มีป้ายบนแผนที่ แต่ยังมีสีของค่า 0 บนแผนที่ ในคำอธิบายสัญลักษณ์ และในตาราง จังหวัดที่เลือกอยู่ยังมีป้ายเสมอ (`js/map-layers.js` · `labelledAreas`)

## 15. ข้อมูลติดต่อและที่อยู่ของบริการข้อมูล

- **ไม่มีข้อมูลติดต่อในไฟล์ที่เผยแพร่:** ไม่มีเบอร์โทรศัพท์ อีเมล บัญชี LINE หรือบัญชีผู้ใช้ ทั้งในข้อความและในตัวลิงก์ (`scripts/contact_rule.py` ถอดรหัสลิงก์แบบที่แถบที่อยู่แสดงก่อนตรวจ) ลิงก์ที่มีข้อมูลเหล่านี้ไม่เผยแพร่ แต่แถว สถานะ และวันที่ตรวจยังอยู่ครบ หน้าเว็บแสดงชื่อเว็บไซต์ของแหล่งกับเหตุผล (`sourceSite`, `sourceWithheld`)
- **รุ่น 0.2.9:** ไม่แสดงลิงก์ของ 8 สาขา (หน้า LINE ของร้านทั้งหมด) และลิงก์ที่มาของโลโก้แบรนด์ 6 (LINE 5 · บัญชีผู้ใช้ 1) กับโลโก้สถานที่ 3 (LINE) โลโก้ยังแสดงตามเดิม
- **ที่อยู่ของบริการข้อมูล CityMETER ไม่อยู่ในไฟล์:** สถานที่ 98 แห่งและรูปอาคาร 53 รูปบอกแหล่งเป็นคำ (“CityMETER shopping centre record”, “CityMETER production building layer”) และรหัสที่สองของสถานที่ (`uuid`) ไม่เผยแพร่ เพราะหน้าเว็บไม่ได้ใช้ สถานที่ 6 แห่งที่ยังไม่มีรหัสใน Shopping Center ใช้รหัสของ CityMETER เป็น `id` ตามเดิม
- **วิธีทำ:** `scripts/publication_filter.py` เป็นขั้นสุดท้ายของการสร้างข้อมูล ตัวสร้างทุกตัวส่งผลผ่านขั้นนี้ก่อนเขียนไฟล์ สั่งกับไฟล์ที่สร้างแล้วได้ด้วย `python3 -I scripts/publication_filter.py` (`--check` ตรวจอย่างเดียว) รุ่น 0.2.9 ใช้ขั้นนี้กับไฟล์ของรุ่น 0.2.5 เพราะไฟล์ export ที่ใช้สร้างรุ่นนั้นไม่ได้อยู่ใน repo จึงไม่มีแถว จุด หรือจำนวนใดเปลี่ยน
- **ตรวจ:** `tests/publication-contact.test.js` อ่านทุกไฟล์ใน repo และไม่ผ่านเมื่อข้อมูลติดต่อหรือที่อยู่ของบริการกลับมา

## 16. ตำบลและแขวง

อำเภอหรือเขตที่เปิดแบ่งเป็นตำบลหรือแขวง ที่อยู่ของหน้าเป็น `at=BKK/S/103902` รหัส ชื่อ และขอบเขตเป็นชุดที่ CityMETER · Administrative Area เผยแพร่ (`../administrativearea/data/subdistricts/<CODE>.json` รูปแบบ `citymeter-subdistricts/1`) อ่านทีละจังหวัดด้วย URL สัมพัทธ์ ไม่คัดลอกมาเก็บ ขอบเขตใช้สำหรับนำทางและนับ ไม่ใช่เอกสารรับรองเขตปกครอง

- **รายการอยู่ที่ไหน:** สาขาอยู่ในเขตและแขวงที่จุดของสาขานั้นตั้งอยู่ สาขาที่ไม่มีจุดอยู่ในยอดของจังหวัดเท่านั้น ไม่จัดด้วยชื่อสถานที่หรือที่อยู่ และไม่ย้ายรายการไปอำเภออื่น
- **รุ่นนี้:** 4,156 จาก 4,258 สาขาระบุตำบลหรือแขวงได้ (97.6%) ที่เหลือ: ไม่มีจุดที่ใช้ได้ 101 · จุดอยู่นอกขอบเขตของจังหวัด 1
- **ผลรวม:** ตำบลหรือแขวงทั้งหมดของอำเภอ รวมกับ “ไม่ระบุตำบล/แขวง” เท่ากับตัวเลขที่หน้านี้แสดงของอำเภอนั้น (`tests/sublevel.test.js`)
- **ไม่ทราบไม่ใช่ศูนย์:** ตำบลที่ไม่มีรายการอ่านเป็นศูนย์เฉพาะเมื่อทุกรายการของอำเภอระบุตำบลได้ ถ้ายังมีรายการที่ระบุไม่ได้ ตำบลนั้นเป็นลายขีด เพราะรายการนั้นอาจอยู่ที่นี่
- **ตัวชี้วัด:** ทุกระดับนับสาขา แบรนด์ไม่ถูกบวกข้ามพื้นที่
- **สี:** สเกลจำนวนของหน้านี้เองตามค่าของพื้นที่ในระดับที่เปิด และบอกจำนวนต่อตารางกิโลเมตรของขอบเขตในรายการ (`js/area-level.js`)

## Names, links, buildings and people round a point (release 0.2.17)

- **A name typed.** The list under the search box is made in the browser from the data of this page (`js/find.js`) and from the names of provinces, districts and subdistricts of CityMETER · Administrative Area (`data/market/names.json`). A name written another way, on the other keyboard layout or with a word one or two keys off is still found; a guess stands apart under its own heading. A press opens the view the name means, and nothing in the data changes.
- **The building of a pin.** While nothing is open, a close view colours the building each point stands in, else the nearest one within 25 m. Footprints are OpenStreetMap, or CityMETER Building V4 where the unit rules say so. It does not confirm that the place occupies that building. CityMETER’s buildings are waited for 2.5 seconds at most; until they come, or when the service does not answer, OpenStreetMap’s are drawn in their place.
- **Companies behind brands.** `data/brand-groups.json` says which company runs 10 of the brands here, as the research sheet had it on 30 December 2026. Each line keeps the page it came from. Two readers opened the pages, one after the other, and a line stands only where the page says it; no company has confirmed it. A brand without a line has no company named, which does not mean it stands alone.
- **All the places of one brand or one company.** A view about one of them shows every place it has here and says first how they stand by province. It counts what this page holds under the filters that are on; it is not the whole network of the brand.
- **People round a point.** About how many people live within a distance of a point comes from CityMETER · Resident: the registered people of November 2026, shared over the buildings that should be homes, in squares of about 180 m. It is an estimate, rounded to two figures. It says nothing about who passes by, who buys, or tenants and workers registered elsewhere.
- **Kept places.** A place kept with «เก็บ» stays in the reader's own browser; which place it is, is never sent.

## Counting the use of the page (release 0.2.18)

When the page is left, one line of numbers goes to citymeter.pages.dev itself: which page, its language, a small or a wide screen, opened from another page of the site, by a link or by itself, first time, again or often, the seconds it was on screen, and how many times something was opened, found by typing, shared, kept, compared or followed (`js/shell/tally.js` holds the whole list). There is no name of a place in it, no words typed, no address, no code for a reader or a device, and no cookie; nothing ties one line to another. The lines are kept for up to three months, and totals after that. A line under the answer says so and turns it off for that browser; a browser that asks not to be tracked is not counted, and neither is a copy of the page on another site.

## What stands round them, and what customers say (release 0.3.0)

- **What stands round them** (`why` in `data/market/zones/opticalshops.json` of CityMETER · Administrative Area; its DATA_METHOD, section 28): up to 900 places of this kind, each set against two businesses of another kind in the same district, like it inside or outside a shopping centre. Only what differs clearly is said, with the middle value of either side: people living near, students, markets, a main road and so on. It says what is there, not why they came.
- **What customers told those who asked** (`asked`): surveys, studies and interviews, each with its page, year, country and who was asked. An answer from another country says so. It is what those people said there and then, not the customers of every shop.
- **Registered people to December 2030** on the card of a neighbourhood are the middle of a projection, never the people who pass by.
