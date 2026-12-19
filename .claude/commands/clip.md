---
description: สั่งทำคลิปใหม่จากหัวข้อ (และสินค้าที่จะขาย) ผ่านระบบ Autopilot บนเครื่องนี้
argument-hint: หัวข้อคลิป [ขาย: ชื่อสินค้า] [ลิงก์ Shopee/TikTok Shop/Lazada] [โน้ตเพิ่มเติม]
---
The channel owner wants a new clip. Their request: $ARGUMENTS

Turn it into ONE command and run it from the repository root:

npm run brief -- "<topic in Thai>" [--product "<product name>"] [--shopee <url>] [--tiktok <url>] [--lazada <url>] [--notes "<anything else they said>"] [--solar]

- topic: the clip topic as they wrote it.
- --product only when they name something to sell; if it matches a product in products/products.json use `--product-id <id>` instead.
- links only when they gave them (never invent a link). Put every other requirement (numbers, points to stress) in --notes.
- --solar when the topic is about solar cells.

Do not write the script yourself: the dashboard runs the whole pipeline (script, pictures, voice, render, captions, QA)
and the owner reviews the clip at http://localhost:8787/#/studio before anything is posted.
If the command says the dashboard is not running, tell the owner to double-click autopilot/start-autopilot.cmd first.
Reply in Thai with what was ordered.
