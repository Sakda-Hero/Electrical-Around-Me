// Order a clip from the command line (or Claude Code's /clip command). The dashboard must be running
// (start-autopilot.cmd or `npm run dashboard`): it writes the brief, then script -> produce -> QA as usual.
//   npm run brief -- "หัวข้อคลิป" [--product "ชื่อสินค้า"] [--tiktok URL] [--shopee URL] [--lazada URL] [--notes "..."] [--solar]
//   npm run brief -- --research          start product research now
import {parseArgs} from 'node:util';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    product: {type: 'string'},
    'product-id': {type: 'string'},
    tiktok: {type: 'string'},
    shopee: {type: 'string'},
    lazada: {type: 'string'},
    notes: {type: 'string'},
    solar: {type: 'boolean'},
    research: {type: 'boolean'},
    url: {type: 'string', default: process.env.STUDIO_URL ?? 'http://localhost:8787'},
  },
});

async function post(path: string, body: unknown) {
  let res: Response;
  try {
    res = await fetch(values.url + path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  } catch {
    console.error(`เปิดแดชบอร์ดไม่ได้ที่ ${values.url} ให้เปิด autopilot/start-autopilot.cmd หรือ npm run dashboard ก่อน`);
    process.exit(1);
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(j.error ?? res.statusText);
    process.exit(1);
  }
  return j;
}

if (values.research) {
  await post('/api/research', {});
  console.log(`เริ่มรีเสิร์ชสินค้าแล้ว ดูผลที่ ${values.url}/#/products`);
} else {
  const topic = positionals.join(' ').trim();
  if (!topic) {
    console.error('usage: npm run brief -- "หัวข้อคลิป" [--product "ชื่อสินค้า"] [--shopee URL] [--tiktok URL] [--lazada URL] [--notes "..."] [--solar]');
    process.exit(1);
  }
  const r = await post('/api/brief', {
    topic,
    notes: values.notes,
    pillar: values.solar ? 'โซลาร์เซลล์' : 'ไฟฟ้าในบ้าน',
    productId: values['product-id'],
    productName: values.product,
    tiktokShop: values.tiktok,
    shopee: values.shopee,
    lazada: values.lazada,
  });
  console.log(`รับคำสั่งแล้ว (งาน ${r.job.id}${r.productId ? `, สินค้า ${r.productId}` : ''})`);
  console.log(`Claude จะเขียนสคริปต์ ผลิต และตรวจคลิป แล้วส่งให้ดูที่ ${values.url}/#/studio`);
}
