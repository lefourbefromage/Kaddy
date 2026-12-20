// Turns generated mascot pictures, design/images/illustrations-v3/{name}.webp or .png
// (white background, see design/direction-artistique.md), into public/illustrations/{name}.webp:
// background removed, cropped to the drawing, at most MAX px wide. Prints each size, for the
// width/height given to next/image.
// Usage: node scripts/illustration-art.mjs titre-menu recette-a-completer
import { access } from 'node:fs/promises';
import { cutout } from './cutout.mjs';

const SRC = 'design/images/illustrations-v3';
const OUT = 'public/illustrations';
const MAX = 720; // px: twice the largest display width, next/image serves smaller copies

const names = process.argv.slice(2);
if (!names.length) throw new Error('Usage: node scripts/illustration-art.mjs <name> [...]');

for (const name of names) {
  let source;
  for (const ext of ['webp', 'png']) {
    try {
      await access(`${SRC}/${name}.${ext}`);
      source = `${SRC}/${name}.${ext}`;
      break;
    } catch {}
  }
  if (!source) throw new Error(`No ${SRC}/${name}.webp or .png`);
  const file = `${OUT}/${name}.webp`;
  const { width, height, size } = await (await cutout(source))
    .resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(file);
  console.log(`${file}  ${width}×${height}  ${(size / 1024).toFixed(1)} KB`);
}
