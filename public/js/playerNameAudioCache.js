import { SERVER_URL } from './appConfig.js';
import { familyHeaders } from './familyCode.js';

const CACHE_VERSION = 'gemini-3.8-flash-tts|en-us-mako|name-v1';
const memoryCache = new Map();
const pending = new Map();
let databasePromise;

function normalizedName(name) {
  return String(name).trim().replace(/\s+/g, ' ').toLocaleLowerCase('ro');
}

function cacheKey(name) {
  return `${CACHE_VERSION}|${normalizedName(name)}`;
}

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.resolve(null);
  databasePromise ??= new Promise(resolve => {
    const request = indexedDB.open('expression-challenge-audio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('player-names', { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
  return databasePromise;
}

async function readCachedNameAudio(db, key) {
  if (!db) return null;
  return new Promise(resolve => {
    const request = db.transaction('player-names', 'readonly').objectStore('player-names').get(key);
    request.onsuccess = () => resolve(request.result?.audio || null);
    request.onerror = () => resolve(null);
  });
}

async function saveNameAudio(db, key, audio) {
  if (!db) return;
  await new Promise(resolve => {
    const transaction = db.transaction('player-names', 'readwrite');
    transaction.objectStore('player-names').put({ key, audio });
    transaction.oncomplete = resolve;
    transaction.onerror = resolve;
    transaction.onabort = resolve;
  });
}

export function getPlayerNameAudio(name) {
  const cleanName = String(name).trim().replace(/\s+/g, ' ');
  const key = cacheKey(cleanName);
  if (memoryCache.has(key)) return Promise.resolve(memoryCache.get(key));
  if (pending.has(key)) return pending.get(key);

  const request = (async () => {
    const db = await openDatabase();
    const cached = await readCachedNameAudio(db, key);
    if (cached) {
      memoryCache.set(key, cached);
      return cached;
    }

    const response = await fetch(`${SERVER_URL}/api/narration/name`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', ...familyHeaders() },
      body: JSON.stringify({ name: cleanName })
    });
    if (!response.ok) {
      let message = 'Nu am putut sintetiza numele jucătorului.';
      try { message = (await response.json()).error?.message || message; } catch {}
      throw new Error(message);
    }

    const audio = await response.blob();
    memoryCache.set(key, audio);
    await saveNameAudio(db, key, audio);
    return audio;
  })().finally(() => pending.delete(key));

  pending.set(key, request);
  return request;
}
