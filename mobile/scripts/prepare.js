// Builds mobile/www from the web game. Never edit www by hand: it is replaced on every run.
import fs from 'node:fs';
import path from 'node:path';

export const mobile = path.resolve(import.meta.dirname, '..');
const root = path.resolve(mobile, '..');
const www = path.join(mobile, 'www');

// Calibration pages and the face model they need stay on the web.
const WEB_ONLY = new Set(['proba-grimase.html', 'provocari.html', 'css/face-trial.css', 'js/faceTrial.js', 'js/geminiComparison.js', 'js/faceDetector.js', 'js/faceScoring.js', 'js/faceMoves.js', 'models/face_landmarker.task']);

// Google Fonts need internet, so the app carries the two fonts itself.
function bundleFonts() {
  let css = '';
  fs.mkdirSync(path.join(www, 'fonts'), { recursive: true });
  for (const [folder, family] of [['baloo-2', 'Baloo 2'], ['nunito', 'Nunito']]) {
    const source = path.join(mobile, 'node_modules/@fontsource-variable', folder);
    const blocks = fs.readFileSync(path.join(source, 'wght.css'), 'utf8').match(/@font-face\s*{[^}]+}/g) || [];
    const wanted = blocks.filter(block => /-latin(-ext)?-wght-normal\.woff2/.test(block));
    if (wanted.length !== 2) throw new Error(`Fonturile ${family} nu au forma așteptată.`);
    for (const block of wanted) {
      const file = block.match(/files\/([\w-]+\.woff2)/)[1];
      fs.copyFileSync(path.join(source, 'files', file), path.join(www, 'fonts', file));
      css += `${block.replace(/font-family:[^;]+;/, `font-family: '${family}';`).replace(/url\([^)]+\)/, `url('/fonts/${file}')`)}\n`;
    }
  }
  fs.writeFileSync(path.join(www, 'css/fonts.css'), css);
}

export function prepare(serverUrl = '') {
  fs.rmSync(www, { recursive: true, force: true });
  const source = path.join(root, 'public');
  fs.cpSync(source, www, {
    recursive: true,
    filter: file => !WEB_ONLY.has(path.relative(source, file).replaceAll('\\', '/'))
  });

  // The server gives these from node_modules; the app needs only the variant that phones use.
  const vision = path.join(root, 'node_modules/@mediapipe/tasks-vision');
  fs.mkdirSync(path.join(www, 'vendor/mediapipe/wasm'), { recursive: true });
  for (const file of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) {
    fs.copyFileSync(path.join(vision, file), path.join(www, 'vendor/mediapipe', file));
  }

  bundleFonts();
  const index = path.join(www, 'index.html');
  const html = fs.readFileSync(index, 'utf8');
  const local = html
    .replace(/^.*fonts\.(googleapis|gstatic)\.com.*\r?\n/gm, '')
    .replace(/^.*Loaded without blocking.*\r?\n/m, '')
    .replace('  <link rel="stylesheet" href="/css/studio.css">', '  <link rel="stylesheet" href="/css/fonts.css">\n  <link rel="stylesheet" href="/css/studio.css">');
  if (/fonts\.g/.test(local) || !local.includes('/css/fonts.css')) throw new Error('index.html s-a schimbat: verifică fonturile în prepare.js.');
  fs.writeFileSync(index, local);

  fs.writeFileSync(path.join(www, 'js/appConfig.js'), `export const SERVER_URL = ${JSON.stringify(serverUrl)};\n`);
}
