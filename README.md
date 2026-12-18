# CityMETER: Optical Shops Thailand

**Live demo: [montri-th.github.io/opticalshops](https://montri-th.github.io/opticalshops/)** · [citymeter.pages.dev/opticalshops](https://citymeter.pages.dev/opticalshops/) · [Source repository](https://github.com/montri-th/opticalshops)

ถ้าจะเปิดร้านแว่นที่นี่ จะอยู่ข้างใคร: แผนที่ 3 มิติของร้านแว่นตาทั่วไทย แบ่งเป็นกลุ่มร้านแว่น (ในห้าง · รอบตลาด · ริมถนน) เปิดมาที่กลุ่มตลาดที่มีร้านแว่นมากที่สุด แล้วเจาะลงถึงจังหวัด กลุ่มหรือย่าน ศูนย์การค้า และหมุดรายสาขาพร้อมหลักฐานรายรายการ สร้างจากโค้ดและหน้าตาเดียวกับ [CityMETER · Luxury Brands](https://montri-th.github.io/luxurybrands/) 0.8.4 ตามคำขอของเจ้าของ 9 ธ.ค. 2569 ใช้ได้ทั้งไทยและอังกฤษ (`?lang=en`)

**Research master อ่านเมื่อ 18 ธ.ค. 2569 · ข้อมูลตรวจถึง 25 ต.ค. 2569 · หน่วยข้อมูล: หนึ่งรายการจุดขายจากแหล่งของร้าน · สถานะ: public research demo ไม่ใช่ production**

## ตัวเลขของรุ่นนี้

| รายการ | จำนวน | ที่มา |
|---|---:|---|
| แถวในแท็บ 02_STORES ของ research master | 3,216 | `data/optical.json` → `meta.records` |
| สาขาที่แหล่งยังระบุ (ค่าเริ่มต้นของหน้าเว็บ) | 3,200 | `meta.listed` |
| รอตรวจ (ไม่ระบุจังหวัด 1 · รอตรวจตัวตน 15) | 16 | `meta.review` |
| แบรนด์ไม่ซ้ำในสาขาที่แหล่งระบุ | 486 | `meta.listedBrands` (ร้านอิสระ 307 ร้านนับเป็นแบรนด์ละหนึ่ง) |
| สาขาที่มีพิกัด | 2,735 จาก 3,200 | จุดของร้านเอง 2,528 · จุดศูนย์การค้า 82 · จุดอาคารเจ้าของพื้นที่ 125 |
| จังหวัด | 77 | ครบทุกจังหวัด |
| สถานที่ (ศูนย์การค้า ไฮเปอร์มาร์เก็ต ตลาด คอมมูนิตี้มอลล์) | 360 | ทะเบียนสถานที่ CityMETER |
| ย่านจากทะเบียนย่านกลางที่มีสาขา | 343 จาก 907 | สาขาในย่าน 809 |
| กลุ่มร้านแว่น (ตั้งแต่ 0.2.0) | 975 | ในห้าง 332 กลุ่ม 685 สาขา · รอบตลาด 640 กลุ่ม 823 สาขา · ริมถนน 3 กลุ่ม 10 สาขา · ทุกกลุ่มมีอำเภอทางการพร้อมรหัส · `data/groups.geojson` |
| ตลาดที่ยังไม่มีร้านแว่น (มีร้านเครืออื่นอย่างน้อย 5 ร้านในรัศมี 300 ม.) | 176 | `data/market-gaps.json` |

ตัวเลขเหล่านี้เป็นรายการจากแหล่งข้อมูล (store locator ทางการ รายชื่อสมาชิกชมรม รายชื่อร้านของผู้ผลิต และ directory ของศูนย์การค้า) ไม่ใช่การยืนยันว่าร้านเปิดอยู่จริงจากการลงพื้นที่ และไม่ใช่สำมะโนร้านแว่นทั้งประเทศ Top Charoen คนเดียวมี 1,705 สาขา (53% ของรายการ) การกระจายตัวบนแผนที่จึงสะท้อนเครือข่ายของเครือนี้มาก ดูวิธีนับ จุดพิกัด และข้อจำกัดทั้งหมดใน [DATA_METHOD.md](DATA_METHOD.md)

ข้อค้นพบแรก (ตัวกรองเริ่มต้น ตั้งแต่ 0.2.0): **823 จาก 1,629 สาขานอกห้าง (51%) อยู่ห่างตลาดไม่เกิน 300 ม.** กลุ่มตลาดที่มีสาขามากที่สุดคือตลาดมหาชัย (6 สาขา 3 ผู้ประกอบการ) · แบ่งตามย่าน: **3 ย่าน — วงแหวนรามอินทรา ราชประสงค์–ชิดลม และสยาม — มีแบรนด์ 35 จาก 486 (7%)** ใน 65 จาก 3,200 สาขา ร้านแว่นกระจายตัวกว่า Luxury Brands มาก (ที่นั่น 3 ย่านมี 86% ของแบรนด์) ดูเหตุผลและข้อจำกัดของการเทียบใน [PRODUCT_STATEMENT.md](PRODUCT_STATEMENT.md)

## ใช้งาน

```sh
npm start          # http://127.0.0.1:4173
npm test           # 174 tests
npm run verify:live
```

ไม่ต้อง build หรือติดตั้ง dependency ในโปรเจกต์ (Node ≥ 20 สำหรับ tests และ scripts, Python 3 สำหรับ server) แผนที่โหลด MapLibre GL 5.6.2 (pinned พร้อม Subresource Integrity) และ vector tiles ของ OpenFreeMap จากเครือข่าย กราฟวาดด้วย HTML/SVG ในโปรเจกต์

สร้างข้อมูลใหม่จาก research master (export เป็น .xlsx) และ repo ในครอบครัวเดโม:

```sh
python3 scripts/build-data.py --master optical-master.xlsx \
  --commercialdistrict ../commercialdistrict --shoppingcenter ../shoppingcenter --luxury ../luxurybrands --read-on YYYY-MM-DD
python3 scripts/build-brand-logos.py --master optical-master.xlsx --files <logo files> --read-on YYYY-MM-DD
python3 scripts/build-venue-logos.py --shoppingcenter ../shoppingcenter --luxury ../luxurybrands --read-on YYYY-MM-DD
python3 scripts/build-groups.py --optical data/optical.json --neighborhoods data/neighborhoods.geojson \
  --shoppingcenter ../shoppingcenter --hospital ../hospital --transit ../transit --grocery ../grocery --pharmacy ../pharmacy
```

## สิ่งที่สำรวจได้

- **หน้าแรก** เมือง 3 มิติที่โฟกัสกลุ่มตลาดที่มีร้านแว่นมากที่สุด พร้อมข้อค้นพบแรก (ตัวเศษและตัวส่วน) ปุ่ม “ดูทุกกลุ่ม” และ “เปรียบเทียบกลุ่ม” · “แบ่งร้านตาม” สลับระหว่างกลุ่มร้านแว่นกับย่าน
- **กลุ่มร้านแว่น** ในห้าง (เส้นทึบ) รอบตลาด (เส้นประ) ริมถนน (เส้นจุด) แต่ละกลุ่มบอกสาขา แบรนด์ ผู้ประกอบการ ประเภทร้าน และระยะถึงตลาด ห้าง โรงพยาบาล สถานีรถไฟฟ้า วิธีจัดกลุ่มใน [DATA_METHOD.md §10](DATA_METHOD.md#10-กลุ่มร้านแว่น)
- **ตลาดที่ยังไม่มีร้านแว่น** รายการในแผงและวงกลมกลวงบนแผนที่ เรียงตามร้านสะดวกซื้อและร้านขายยาเครือในรัศมี 300 ม.
- **ประเทศไทย › จังหวัด › ย่าน › สถานที่** กรอบ 77 จังหวัดเมื่อดูทั้งประเทศ ย่านจากทะเบียนย่านกลาง CityMETER เมื่อซูมเข้าเมือง อาคารของศูนย์การค้าเมื่อเลือกสถานที่
- **หมุดรายสาขา** หนึ่งหมุดต่อหนึ่งรายการ สีตามประเภทร้าน (เครือร้านแว่น · ร้านท้องถิ่นหลายสาขา · บูติกและศูนย์สายตา · แว่นกันแดด · ร้านอิสระจากทะเบียนชมรม · ร้านจากรายชื่อผู้ผลิตและศูนย์การค้า) โลโก้แบรนด์ 57 แบรนด์
- **รายละเอียดสาขา** สถานที่ ชั้น/ยูนิต อำเภอ จังหวัด ย่าน แหล่งข้อมูล ที่มาของพิกัด วันที่ตรวจ และลิงก์หลักฐาน
- **กราฟ** กลุ่มหรือย่านที่มีร้านมากที่สุด ประเภทร้านในกลุ่มหรือย่าน (matrix) แบรนด์เฉพาะย่าน/พบในย่านอื่นด้วย และตารางสาขา
- **ลิงก์ไปเดโมพี่น้อง** ย่านเดียวกันใน [Commercial District](https://montri-th.github.io/commercialdistrict/) และสถานที่เดียวกันใน [Shopping Center](https://montri-th.github.io/shoppingcenter/)

สีของย่านและจังหวัดใช้สเกล `count` ของ LDS 0.9.7 ครบ 41 ระดับตามลำดับค่า (วิธีเดียวกับ Commercial District) สีเดียวกันทั้งธีมสว่างและมืด

## โครงสร้าง

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html`, `styles.css`, `navigation.css`, `logos.css` | หน้าเว็บและสไตล์ (LDS 0.9.7 tokens ใน `assets/theme.css`) |
| `js/app.js` | ประกอบหน้า แผนที่ ตัวกรอง ที่อยู่หน้า |
| `js/model.js`, `js/area-insight.js`, `js/neighborhoods.js`, `js/chart-model.js`, `js/profile-model.js` | การนับ ข้อค้นพบแรก ย่าน กราฟ แผงรายละเอียด |
| `js/scales.js` | สเกล count 41 ระดับ คำอธิบายสี |
| `js/map-layers.js`, `js/provinces.js`, `js/pins.js`, `js/buildings.js`, `js/massing.js`, `js/frame-geometry.js` | ชั้นแผนที่ ป้าย หมุด อาคาร |
| `js/lang.js`, `js/lang-en.js` | ภาษาอังกฤษ (พจนานุกรมจากข้อความไทย) |
| `js/shell/` | citymeter-shell 0.6.9 — โค้ดกลางของครอบครัวเดโม แก้ทุก repo พร้อมกันเท่านั้น |
| `data/optical.json` | สาขา สถานที่ และ meta |
| `data/neighborhoods.geojson`, `data/provinces.geojson`, `data/venue-buildings.geojson` | ขอบย่าน กรอบจังหวัด อาคารของสถานที่ |
| `data/brand-logos.json`, `assets/brand-logos.svg`, `data/venue-logos.json`, `assets/venue-logos/` | โลโก้ (ตรวจ SHA-256 ทุกไฟล์) |
| `scripts/` | สร้างข้อมูล โลโก้ handoff และตรวจไบต์บนเว็บจริง |
| `handoff/` | product brief และบันทึกการตรวจ |

อ่าน [AGENTS.md](AGENTS.md) ก่อนแก้โค้ด: กติกาของเจ้าของและของครอบครัวเดโมอยู่ที่นั่น

## สิทธิ์และข้อจำกัด

แหล่งข้อมูลเปิดสาธารณะไม่ได้แปลว่ามีสิทธิ์นำไปเผยแพร่ซ้ำหรือใช้เชิงพาณิชย์ (research master `rights_gate`) โลโก้แบรนด์และสถานที่เป็นของเจ้าของเครื่องหมาย การแสดงในเดโมนี้ไม่ใช่การรับรองหรือใบอนุญาต หน้าเว็บมี `noindex` ตามคำสั่งเจ้าของ ห้ามใช้จำนวนร้านอนุมานยอดขาย คนเดิน รายได้ หรือความต้องการ
