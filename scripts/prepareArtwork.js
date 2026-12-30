// Turns the exported artwork into trimmed, compressed WebP files in public/images.
// Usage: node scripts/prepareArtwork.js <folder with the exported PNG/JPG files>
// Sub-folders are searched too, and only the files that are present are (re)generated.
import { mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/prepareArtwork.js <artwork folder>');
  process.exit(1);
}
const output = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/images');

const RULES = [
  { match: /^camera-frame-(desktop|mobile)$/, folder: 'stage', cutout: true, chroma: true },
  { match: /^host-/, folder: 'host', cutout: true, height: 1000 },
  { match: /^player-[1-4]$/, folder: 'players', cutout: true, height: 320 },
  { match: /^(trophy|medal-\w+|star-full)$/, folder: 'icons', cutout: true, height: 240 },
  { match: /^bg-/, folder: 'backgrounds' },
  { match: /^challenge-\d{2}$/, folder: 'challenges' }
];

// The exporter leaves random colour under fully transparent pixels, so trim by alpha only.
async function cutOut(file, removeGreen) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let left = width, top = height, right = -1, bottom = -1;
  const opening = { left: width, top: height, right: -1, bottom: -1 };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i + 3] > 20) {
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      if (!removeGreen) continue;
      const other = Math.max(data[i], data[i + 2]);
      const excess = data[i + 1] - other;
      if (excess <= 40) continue;
      if (excess > 120 && data[i + 3] > 20) {
        opening.left = Math.min(opening.left, x); opening.right = Math.max(opening.right, x);
        opening.top = Math.min(opening.top, y); opening.bottom = Math.max(opening.bottom, y);
      }
      data[i + 3] = Math.round(data[i + 3] * Math.max(0, 1 - (excess - 40) / 120));
      data[i + 1] = other;
    }
  }
  const box = { left, top, width: right - left + 1, height: bottom - top + 1 };
  if (removeGreen) {
    const percent = (value, total) => `${((100 * value) / total).toFixed(2)}%`;
    console.log(`  size ${box.width}x${box.height}, opening inset:`,
      percent(opening.top - top, box.height), percent(right - opening.right, box.width),
      percent(bottom - opening.bottom, box.height), percent(opening.left - left, box.width));
  }
  return sharp(await sharp(data, { raw: { width, height, channels: 4 } }).extract(box).png().toBuffer());
}

const entries = await readdir(source, { recursive: true, withFileTypes: true });
for (const entry of entries) {
  const { name, ext } = path.parse(entry.name);
  const rule = entry.isFile() && /^\.(png|jpe?g)$/i.test(ext) && RULES.find(item => item.match.test(name));
  if (!rule) continue;
  const file = path.join(entry.parentPath, entry.name);
  let image = rule.cutout ? await cutOut(file, rule.chroma) : sharp(file);
  if (rule.height) image = image.resize({ height: rule.height, withoutEnlargement: true });
  await mkdir(path.join(output, rule.folder), { recursive: true });
  const result = await image.webp({ quality: 84, alphaQuality: 92 }).toFile(path.join(output, rule.folder, `${name}.webp`));
  console.log(`${rule.folder}/${name}.webp ${result.width}x${result.height} ${Math.round(result.size / 1024)} KB`);
}
