import sharp from 'sharp';

export async function processImage(buffer) {
  try {
    const output = await sharp(buffer, { failOn: 'error' })
      .rotate()
      .resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    return `data:image/jpeg;base64,${output.toString('base64')}`;
  } catch {
    throw Object.assign(new Error('Invalid image'), { code: 'INVALID_FILE' });
  }
}
