// debug:   the development app, which loads the game from this PC (npm run install:dev)
// bundled: the development app with the game inside, to test what a release will contain
// release: the signed APK for the family (npm run release)
import fs from 'node:fs';
import path from 'node:path';
import { mobile, prepare } from './prepare.js';
import { DEV_PORT, adb, fail, requirePhone, run } from './tools.js';

const mode = process.argv[2];
if (!['debug', 'bundled', 'release'].includes(mode)) fail('Folosire: node scripts/build.js debug | bundled | release');
const release = mode === 'release';
const android = path.join(mobile, 'android');

let serverUrl = `http://localhost:${DEV_PORT}`;
if (release) {
  const file = path.join(mobile, 'release.config.json');
  if (!fs.existsSync(file)) fail('Lipsește mobile/release.config.json. Copiază release.config.example.json și scrie adresa serverului.');
  serverUrl = String(JSON.parse(fs.readFileSync(file, 'utf8')).serverUrl || '').replace(/\/+$/, '');
  const { protocol, hostname } = URL.canParse(serverUrl) ? new URL(serverUrl) : {};
  if (protocol !== 'https:' || /^(localhost|127\.|10\.|192\.168\.)|\.example$/.test(hostname)) {
    fail('serverUrl trebuie să fie adresa publică https a serverului, nu una de test.');
  }
  if (!fs.existsSync(path.join(android, 'keystore.properties'))) fail('Lipsește mobile/android/keystore.properties. Vezi mobile/README.md, „Cheia de semnare”.');
} else {
  requirePhone();
}

const { version } = JSON.parse(fs.readFileSync(path.join(mobile, 'package.json'), 'utf8'));
const [major, minor, patch] = version.split('.').map(Number);
const versionCode = major * 10_000 + minor * 100 + patch;

prepare(serverUrl);
run('npx', ['cap', 'sync', 'android'], mobile);
run(process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew', [
  release ? 'assembleRelease' : 'installDebug',
  `-PappVersionName=${version}`, `-PappVersionCode=${versionCode}`,
  ...(mode === 'bundled' ? ['-PbundledGame'] : [])
], android);

if (release) {
  const target = path.join(mobile, 'out', `expression-challenge-${version}.apk`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(android, 'app/build/outputs/apk/release/app-release.apk'), target);
  console.log(`\n✔ ${target} (${(fs.statSync(target).size / 1e6).toFixed(1)} MB)\n`);
} else {
  adb('reverse', `tcp:${DEV_PORT}`, `tcp:${DEV_PORT}`);
  console.log('\n✔ Aplicația de dezvoltare este pe telefon. Pornește jocul cu: npm run dev\n');
}
