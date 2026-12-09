# Handoff — CityMETER · Optical Shops

| ไฟล์ | ใช้ทำอะไร |
|---|---|
| `product-brief.json` | รุ่น ที่อยู่ ข้อมูล (พร้อม SHA-256) ข้อค้นพบแรก กติกาที่ห้ามละ และเรื่องที่รอเจ้าของตัดสิน — สำหรับคนและเครื่องอ่าน |
| `VERIFICATION.md` | ตรวจอะไร ที่ไหน ผลเป็นอย่างไร (local แยกจาก live) |
| `handoff-manifest.json` | สร้างด้วย `npm run handoff:manifest`: hash ทุกไฟล์ที่ track ใน git |

อ่านต่อ: `../AGENTS.md` (กติกาเจ้าของ) · `../DATA_METHOD.md` (วิธีนับ จุดพิกัด สิทธิ์) · `../PRODUCT_STATEMENT.md` (Who/What/Which/How) · `../docs/NEIGHBORHOOD_METHOD.md` (ย่าน)

ทำต่อด้วย vibe coding: clone repo → `npm start` → `npm test` → แก้ → ตรวจไทย/อังกฤษ desktop/393 px สว่าง/มืด → push `main` → `npm run verify:live`
