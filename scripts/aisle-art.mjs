// Turns one picture per aisle, design/images/rayons/{id}.webp or .png (see design/prompts-rayons.md), into
// public/illustrations/rayons/{id}.webp and writes each picture's size into data/aisles.json.
// Aisles without a source picture keep their current illustration.
// Usage: node scripts/aisle-art.mjs [design/images/rayons]
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { cutout } from './cutout.mjs';

const SRC = process.argv[2] ?? 'design/images/rayons';
const OUT = 'public/illustrations/rayons';
const MAX = 320; // px: twice the largest display size, next/image serves smaller copies

const aisles = JSON.parse(await readFile('data/aisles.json', 'utf8'));
await mkdir(OUT, { recursive: true });
const missing = [];

for (const aisle of aisles) {
  let source;
  for (const ext of ['webp', 'png']) {
    try {
      await access(`${SRC}/${aisle.id}.${ext}`);
      source = `${SRC}/${aisle.id}.${ext}`;
      break;
    } catch {}
  }
  if (!source) {
    missing.push(aisle.id);
    continue;
  }
  const file = `${OUT}/${aisle.id}.webp`;
  const { width, height, size } = await (await cutout(source))
    .resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(file);
  aisle.illustration = { src: `/illustrations/rayons/${aisle.id}.webp`, width, height };
  console.log(`${file}  ${width}×${height}  ${(size / 1024).toFixed(1)} KB`);
}

if (missing.length) console.log(`No picture yet in ${SRC}/ for: ${missing.join(', ')}`);
const json = `[\n${aisles.map((a) => `  ${JSON.stringify(a).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/\{"/g, '{ "').replace(/\}/g, ' }')}`).join(',\n')}\n]\n`;
await writeFile('data/aisles.json', json);
