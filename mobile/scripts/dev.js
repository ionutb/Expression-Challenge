// Starts the mock server, links the phone over USB and opens the development app. No Android build.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { mobile } from './prepare.js';
import { DEV_APP, DEV_PORT, adb, fail, requirePhone } from './tools.js';

const address = `http://localhost:${DEV_PORT}/api/config`;
const readConfig = async () => {
  try { return (await (await fetch(address)).json()).data; } catch { return null; }
};

requirePhone();
if (!adb('shell', 'pm', 'list', 'packages', DEV_APP).includes(DEV_APP)) fail('Aplicația nu e pe telefon. Rulează întâi: npm run install:dev');

let config = await readConfig();
if (!config) {
  // Never real Gemini here: these values win over the ones in .env.
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: path.resolve(mobile, '..'),
    stdio: 'inherit',
    env: { ...process.env, MOCK_AI: 'true', NODE_ENV: 'development', GEMINI_API_KEY: '', HTTPS_CERT_FILE: '', HTTPS_KEY_FILE: '', PORT: String(DEV_PORT) }
  });
  server.on('exit', code => process.exit(code ?? 0));
  for (let i = 0; i < 50 && !config; i += 1) {
    await new Promise(resolve => setTimeout(resolve, 200));
    config = await readConfig();
  }
}
if (!config?.mockAI) fail(`Pe portul ${DEV_PORT} nu răspunde un server în modul mock.`);

adb('reverse', `tcp:${DEV_PORT}`, `tcp:${DEV_PORT}`);
adb('shell', 'am', 'force-stop', DEV_APP);
adb('shell', 'am', 'start', '-n', `${DEV_APP}/app.family.partygame.MainActivity`);
console.log('\n✔ Jocul rulează pe telefon, cu scoruri simulate. După o modificare în public/, rulează din nou comanda.\n');
