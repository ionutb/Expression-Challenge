// Turns a photo from the game into one picture with a polaroid frame, the story and the score.
const WIDTH = 1080;
const MARGIN = 54;
const PHOTO = WIDTH - MARGIN * 2;
const LINE = 60;
const BADGE = 190;

const display = (weight, size) => `${weight} ${size}px 'Baloo 2', Nunito, sans-serif`;

function wrap(context, text, width) {
  const lines = [''];
  for (const word of text.split(/\s+/)) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (context.measureText(longer).width <= width || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

function shorten(context, text, width) {
  if (context.measureText(text).width <= width) return text;
  let short = text;
  while (short && context.measureText(`${short}…`).width > width) short = short.slice(0, -1);
  return `${short.trimEnd()}…`;
}

/** @returns {Promise<Blob>} a JPEG */
export async function makePolaroid({ photo, story, player, score }) {
  const text = `${story} ${player} ${score}`;
  const fonts = Promise.all([document.fonts.load(display(700, 50), text), document.fonts.load(display(800, 84), text)]);
  // On a slow connection the phone's own font is better than no picture.
  await Promise.race([fonts.catch(() => {}), new Promise(resolve => setTimeout(resolve, 3000))]);
  const image = await createImageBitmap(photo);
  // Tall phone photos lose a little at the top and bottom, so the frame keeps a polaroid shape.
  const ratio = Math.min(4 / 3, Math.max(3 / 4, image.width / image.height));
  const photoHeight = Math.round(PHOTO / ratio);

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  context.font = display(700, 50);
  const textWidth = PHOTO - BADGE - 36;
  const lines = wrap(context, story, textWidth);
  const captionHeight = Math.max(BADGE, lines.length * LINE + 66);
  canvas.width = WIDTH;
  canvas.height = MARGIN + photoHeight + 36 + captionHeight + 44;

  context.fillStyle = '#fffdf7';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const scale = Math.max(PHOTO / image.width, photoHeight / image.height);
  const [cropWidth, cropHeight] = [PHOTO / scale, photoHeight / scale];
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (image.width - cropWidth) / 2, (image.height - cropHeight) / 2, cropWidth, cropHeight, MARGIN, MARGIN, PHOTO, photoHeight);
  image.close();
  context.strokeStyle = '#1a2b3c26';
  context.lineWidth = 2;
  context.strokeRect(MARGIN, MARGIN, PHOTO, photoHeight);

  // Resizing the canvas cleared the font.
  const top = MARGIN + photoHeight + 36;
  const textTop = top + (captionHeight - (lines.length * LINE + 66)) / 2;
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#1a2b3c';
  context.font = display(700, 50);
  lines.forEach((line, i) => context.fillText(line, MARGIN, textTop + 46 + i * LINE));
  context.fillStyle = '#c93f33';
  context.font = display(700, 44);
  context.fillText(shorten(context, player, textWidth), MARGIN, textTop + 46 + lines.length * LINE + 6);

  const [x, y] = [WIDTH - MARGIN - BADGE / 2, top + captionHeight / 2];
  context.beginPath();
  context.arc(x, y, BADGE / 2 - 8, 0, Math.PI * 2);
  context.fillStyle = '#fff';
  context.fill();
  context.lineWidth = 15;
  context.strokeStyle = score >= 60 ? '#1f7a6f' : '#ffb703';
  context.stroke();
  context.textAlign = 'center';
  context.fillStyle = '#1a2b3c';
  context.font = display(800, 84);
  context.fillText(String(score), x, y + 24);
  context.fillStyle = '#4a5a68';
  context.font = display(700, 30);
  context.fillText('din 100', x, y + 56);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('Polaroid could not be drawn');
  return blob;
}
