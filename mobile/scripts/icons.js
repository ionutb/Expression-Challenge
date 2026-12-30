// Draws the launcher icons from the host's picture. Run only when the artwork changes: npm run icons
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { mobile } from './prepare.js';

const sharp = createRequire(path.resolve(mobile, '../package.json'))('sharp');
const host = path.resolve(mobile, '../public/images/host/host-amazed.webp');
const app = path.join(mobile, 'android/app/src');
const SIZES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

// Head and shoulders: a square from the top of the picture, around its middle.
const { width, height } = await sharp(host).metadata();
const side = Math.round(Math.min(width, height * 0.5));
const bust = await sharp(host).extract({ left: Math.round((width - side) / 2), top: 0, width: side, height: side }).png().toBuffer();

async function foreground(scale) {
  // Adaptive icons are 108dp, and launchers may crop everything outside the middle 66dp.
  const canvas = Math.round(108 * scale);
  const size = Math.round(72 * scale);
  const image = await sharp(bust).resize(size, size).png().toBuffer();
  const left = Math.round((canvas - size) / 2);
  return sharp({ create: { width: canvas, height: canvas, channels: 4, background: '#0000' } })
    .composite([{ input: image, left, top: canvas - size - Math.round(12 * scale) }]).png().toBuffer();
}

for (const [density, scale] of Object.entries(SIZES)) {
  const folder = path.join(app, `main/res/mipmap-${density}`);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'ic_launcher_foreground.png'), await foreground(scale));
}
console.log('✔ Iconițele sunt gata.');
