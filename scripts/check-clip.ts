// npx tsx scripts/check-clip.ts <clipId>  -> validates clips/<id>/clip.json against the schema.
// Used when Claude Code (rather than the API script) writes a clip spec.
import fs from 'node:fs';
import path from 'node:path';
import {clipSchema} from '../src/schema';

const id = process.argv[2];
const file = path.resolve(import.meta.dirname, '..', 'clips', id ?? '', 'clip.json');
if (!id || !fs.existsSync(file)) {
  console.error(`not found: clips/${id}/clip.json`);
  process.exit(1);
}
const res = clipSchema.safeParse(JSON.parse(fs.readFileSync(file, 'utf8')));
if (!res.success) {
  console.error(JSON.stringify(res.error.issues, null, 2));
  process.exit(1);
}
console.log(`OK clips/${id}/clip.json (${res.data.scenes.length} scenes)`);
