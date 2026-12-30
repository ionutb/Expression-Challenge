import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const DEV_PORT = 3107;
export const DEV_APP = 'app.family.partygame.dev';

const firstFolder = (...folders) => folders.find(folder => folder && fs.existsSync(folder));
const sdk = firstFolder(process.env.ANDROID_HOME, 'E:/AndroidSDK');
// Android Studio's own Java; the one in PATH may be too old for Gradle.
const java = firstFolder(process.env.ANDROID_STUDIO_JAVA, 'E:/Android Studio/jbr', process.env.JAVA_HOME);

export const fail = message => { console.error(`\n✖ ${message}\n`); process.exit(1); };

if (!sdk || !java) fail('Nu găsesc Android SDK sau Java. Setează ANDROID_HOME și ANDROID_STUDIO_JAVA.');

const environment = { ...process.env, ANDROID_HOME: path.resolve(sdk), JAVA_HOME: path.resolve(java) };

// AVG and Avast scan https and sign it with their own certificate. Windows trusts it, but Java has its own list,
// so downloads fail. Give this build a private copy of Java's list plus that one certificate. Checks stay on.
function trustAntivirus() {
  const store = path.resolve(import.meta.dirname, '../android/.gradle/java-trust.p12');
  if (!fs.existsSync(store)) {
    const query = "(Get-ChildItem Cert:/LocalMachine/Root | Where-Object Subject -match '^CN=(AVG|Avast) Web/Mail Shield Root,' | Select-Object -First 1 | ForEach-Object { [Convert]::ToBase64String($_.RawData) })";
    const certificate = execFileSync('powershell.exe', ['-NoProfile', '-Command', query], { encoding: 'utf8' }).trim();
    if (!certificate) return;
    fs.mkdirSync(path.dirname(store), { recursive: true });
    const [draft, file] = [`${store}.new`, `${store}.cer`];
    fs.writeFileSync(file, Buffer.from(certificate, 'base64'));
    fs.copyFileSync(path.join(java, 'lib/security/cacerts'), draft);
    // "changeit" is Java's usual password for this list, which holds only public certificates.
    execFileSync(path.join(java, 'bin/keytool.exe'), ['-importcert', '-noprompt', '-alias', 'antivirus', '-file', file, '-keystore', draft, '-storepass', 'changeit'], { stdio: 'pipe' });
    fs.rmSync(file);
    fs.renameSync(draft, store);
  }
  environment.JAVA_TOOL_OPTIONS = `${process.env.JAVA_TOOL_OPTIONS || ''} "-Djavax.net.ssl.trustStore=${store}" -Djavax.net.ssl.trustStorePassword=changeit`.trim();
}
if (process.platform === 'win32') trustAntivirus();

export function run(command, args, cwd) {
  // .cmd and .bat files start only through the shell. Arguments here are fixed words, never user text.
  const { status } = spawnSync(command, args, { cwd, env: environment, stdio: 'inherit', shell: process.platform === 'win32' });
  if (status !== 0) process.exit(status || 1);
}

export const adb = (...args) => execFileSync(path.join(sdk, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb'), args, { encoding: 'utf8' });

export function requirePhone() {
  const phones = adb('devices').split('\n').slice(1).filter(line => /\tdevice\s*$/.test(line));
  if (!phones.length) fail('Niciun telefon conectat. Leagă-l prin USB, activează „Depanare USB” și acceptă mesajul de pe telefon.');
  if (phones.length > 1) fail('Sunt conectate mai multe telefoane. Lasă numai unul.');
}
