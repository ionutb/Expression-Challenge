import { createHash, timingSafeEqual } from 'node:crypto';
import { isMockAIEnabled } from './aiService.js';
import { clientKey, createRateLimiter } from './rateLimiter.js';

const MIN_LENGTH = 8;
const wrongCodes = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });

// Phones like to capitalise the first letter, so letter case and outer spaces never matter.
const normalize = value => String(value).normalize('NFC').trim().toLowerCase();
const digest = value => createHash('sha256').update(value).digest();
const configuredCode = () => normalize(process.env.FAMILY_CODE || '');

export const isFamilyCodeRequired = () => Boolean(configuredCode()) || !isMockAIEnabled();

function sentCode(req) {
  // The browser encodes the code, because headers cannot carry letters such as ș or ț.
  try { return normalize(decodeURIComponent(req.get('x-family-code') || '')); } catch { return ''; }
}

const refuse = (res, status, code, message) => res.status(status).json({ success: false, error: { code, message } });

// Guards every route that can spend Gemini credits.
export function requireFamilyCode(req, res, next) {
  if (!isFamilyCodeRequired()) return next();
  const expected = configuredCode();
  if (expected.length < MIN_LENGTH) {
    return refuse(res, 503, 'FAMILY_CODE_NOT_CONFIGURED', 'Codul de familie nu este configurat pe server.');
  }
  const client = clientKey(req);
  if (wrongCodes.isBlocked(client)) {
    return refuse(res, 429, 'TOO_MANY_CODES', 'Prea multe coduri greșite. Încearcă din nou peste 10 minute.');
  }
  const sent = sentCode(req);
  if (!sent) return refuse(res, 401, 'FAMILY_CODE_REQUIRED', 'Scrie codul de familie ca să poți juca.');
  if (!timingSafeEqual(digest(sent), digest(expected))) {
    wrongCodes.take(client);
    return refuse(res, 401, 'FAMILY_CODE_INVALID', 'Codul de familie nu este corect.');
  }
  return next();
}

export function warnAboutFamilyCode() {
  if (isFamilyCodeRequired() && configuredCode().length < MIN_LENGTH) {
    console.warn(`FAMILY_CODE lipsește sau are sub ${MIN_LENGTH} caractere: evaluarea și vocea poreclelor sunt oprite.`);
  }
}
