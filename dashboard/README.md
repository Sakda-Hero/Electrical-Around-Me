# FAILAB dashboard

เว็บแดชบอร์ดของช่อง: รายได้แยกแพลตฟอร์ม/แหล่งรายได้, ยอดวิวรายแพลตฟอร์ม/รายคลิป,
บอร์ดการผลิตคลิป (ไอเดีย → สคริปต์ → ผลิต → ตรวจ → อนุมัติ → โพสต์) และสั่ง pipeline ในโฟลเดอร์แม่ผ่านเว็บ

## รัน
```bash
cd dashboard
npm install
npm run build        # สร้างหน้าเว็บไปที่ dist/
npm start            # http://localhost:8787
# ระหว่างแก้โค้ด: npm run dev  (Vite ที่ :5173 + API ที่ :8787)
```
คีย์ของ pipeline (`ANTHROPIC_API_KEY`, `PIXABAY_API_KEY`, `GEMINI_API_KEY`, `BOTNOI_API_KEY`, `CHROME_PATH` …)
อ่านจาก environment หรือไฟล์ `.env` ที่ root ของ repo (ไม่ถูก commit) งานที่สั่งจากเว็บคือ `npm run ideas|script|stock|tts|render|revise`
ตัวเดียวกับที่ใช้ใน command line รันทีละงานตามคิว log ดูได้ในหน้า "งานที่สั่ง"

ตัวแปรอื่น
- `PORT` (8787), `DASHBOARD_PASSWORD` (เปิด Basic auth เมื่อขึ้นอินเทอร์เน็ต)
- `STUDIO_DATA_DIR` ที่เก็บ `studio.json` (ค่าเริ่มต้น `dashboard/data/`)
- `STUDIO_SAMPLE=0` ไม่โหลดข้อมูลตัวอย่างตอนเปิดครั้งแรก, `STUDIO_DRY_RUN=1` แสดงคำสั่งแต่ไม่รันจริง

## ข้อมูล
- เก็บใน `data/studio.json` (สถานะคลิป, คอมเมนต์, ลิงก์โพสต์, รายได้, ยอดวิว, งาน) สคริปต์คลิปยังอยู่ที่ `clips/<id>/clip.json`
- ทุกแถวมี `origin`: `manual`, `csv:<adapter>`, `api:<connector>` หรือ `sample` ข้อมูลตัวอย่างลบได้ปุ่มเดียว
- ยอดวิวเป็น "ยอดในช่วงวันที่" (periodStart..date) แล้วนำมารวมกัน นำเข้า แพลตฟอร์ม+คลิป+วันที่สิ้นสุด ซ้ำจะแทนที่ของเดิม

## นำเข้า / adapter
`server/adapters/index.ts` มี adapter ต่อแพลตฟอร์ม (YouTube Studio, TikTok Studio, Meta Business Suite สำหรับ Facebook/Instagram)
และแม่แบบ CSV ของระบบ ชื่อคอลัมน์ของไฟล์ export แต่ละแพลตฟอร์มเป็นค่าที่คาดไว้พร้อมชื่อสำรองหลายแบบ
ถ้าไฟล์จริงต่างไป ให้เพิ่มชื่อคอลัมน์ใน alias หรือใช้แม่แบบ CSV ไปก่อน

`CONNECTORS` ในไฟล์เดียวกันคือที่ต่อ API ภายหลัง (YouTube Analytics API, TikTok Display API, Meta Graph API):
ใส่ฟังก์ชัน `sync(since)` ที่คืนแถวรูปแบบเดียวกับ CSV แล้วบันทึกด้วย origin `api:<id>`

## สั่งงานจากเว็บที่ host ไว้ ให้ไปทำบนเครื่อง (worker)
บน Render ตั้ง `STUDIO_PIPELINE=remote` และ `STUDIO_WORKER_TOKEN` (มีใน `render.yaml` แล้ว) เว็บจะเก็บงานไว้ในคิว
บนเครื่องของคุณใส่ `STUDIO_SERVER_URL` กับ `STUDIO_WORKER_TOKEN` ใน `.env` ที่ root ของ repo แล้วรัน `cd dashboard && npm run worker`

- ขั้นไอเดีย / สคริปต์ / แก้ไข ใช้ Claude Code บนเครื่อง (`claude -p`, อนุญาตแค่อ่าน/เขียนไฟล์และ `scripts/check-clip.ts`)
  หรือ API script ถ้ามี `ANTHROPIC_API_KEY` (บังคับได้ด้วย `STUDIO_WRITER=claude-code|api`)
- ขั้นภาพ / เสียง / เรนเดอร์ ใช้ npm script เดิม log ส่งกลับมาที่หน้า "งานที่สั่ง" ระหว่างทำ กดยกเลิกจากเว็บได้
- worker ส่ง `clips/*/clip.json`, `ideas/*.json` และ `out/*.mp4` ขึ้นเว็บทุก 30 วินาที
- worker สำรองข้อมูลของเว็บไว้ที่ `dashboard/data/remote-backup.json` ถ้าเว็บถูกล้าง (Render ฟรี) จะกู้กลับอัตโนมัติ

## Deploy (เช่น Render)
Build `cd dashboard && npm install && npm run build`, start `cd dashboard && npm start`, ตั้ง `DASHBOARD_PASSWORD`
และ persistent disk ให้ `STUDIO_DATA_DIR` (ดิสก์ของ Render แบบฟรีหายทุกครั้งที่ deploy)
การเรนเดอร์วิดีโอต้องใช้ Chrome และ CPU มาก แนะนำให้รันแดชบอร์ดบนเครื่องตัวเองเมื่อจะสั่งผลิตคลิป

## Real data (no sample numbers)

On Render, `STUDIO_SAMPLE=0` keeps sample data out. Money figures live only in the dashboard's database, never in this repo (it is public).

Ways to bring numbers in:
- **นำเข้าข้อมูล page:** CSV adapters `metricool`, `posted-log`, `credits`, `commission`, plus the per-platform ones.
- **Worker inbox:** drop a CSV into `dashboard/data/inbox/` on the computer that runs `npm run worker`. The file name must start with the adapter name (`metricool-2026-12.csv`, `commission-shopee.csv`, …). The worker imports it into the site and moves it to `inbox/done/`.
- **ต้นทุน & กำไร page:** subscriptions and one-off costs. Give ElevenLabs the service `elevenlabs` and its credit quota, so cost per clip can be worked out from `credits.csv`.

A platform that has no data shows "ยังไม่เชื่อมต่อ" (not connected), never 0.

## Automatic pulls (set keys in Render → Environment, never in the repo or chat)

| Key | What it pulls | Cost |
| --- | --- | --- |
| `YOUTUBE_API_KEY` | View, like and comment counts of the YouTube links already known (from Metricool or the clips). Google Cloud Console → enable "YouTube Data API v3" → Credentials → API key. | Free (10,000 units a day; 50 videos cost 1 unit) |
| `SHOPEE_AFFILIATE_APP_ID`, `SHOPEE_AFFILIATE_SECRET` | Commission per day from Shopee's conversion report, last 90 days, before validation. Apply on the Open API page of affiliate.shopee.co.th. `SHOPEE_AFFILIATE_ENDPOINT` overrides the Thai endpoint. | Free |

The server pulls on boot and every `PULL_EVERY_HOURS` (default 6) while it is awake; Settings has a "ดึงตอนนี้" button.

Metricool posts, queue and numbers come through Claude Code on the worker's computer: set `WORKER_METRICOOL_MINUTES=30` in the worker's `.env`. Every 30 minutes the worker asks Claude Code (signed in with the account that has the Metricool connector, check with `claude mcp list`) to write a posting-log file and a metrics file into `data/inbox/`, which it then imports. Clip jobs keep running meanwhile. `WORKER_METRICOOL_MCP` overrides the connector's tool prefix if it is not found automatically. Product names and links are not in Metricool: import `clip-status.csv` once, or enter links on the สถานะคลิป page.
