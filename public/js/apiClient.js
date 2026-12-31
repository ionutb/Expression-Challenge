import { SERVER_URL } from './appConfig.js';
import { familyHeaders, saveFamilyCode } from './familyCode.js';

export class ApiError extends Error {
  constructor(message, code = 'NETWORK_ERROR', status = 0) { super(message); this.name = 'ApiError'; this.code = code; this.status = status; }
}

export async function getRuntimeConfig() {
  const response = await fetch(`${SERVER_URL}/api/config`);
  if (!response.ok) throw new ApiError('Nu am putut citi configurația jocului.', 'CONFIG_ERROR', response.status);
  const body = await response.json();
  if (!body.success) throw new ApiError('Configurația jocului este invalidă.', 'CONFIG_ERROR', response.status);
  return body.data;
}

// Asks the server about a code and remembers it on this device when it is right.
export async function checkFamilyCode(code) {
  const clean = code.trim();
  if (!clean) throw new ApiError('Scrie codul de familie ca să poți juca.', 'FAMILY_CODE_REQUIRED');
  let response;
  try { response = await fetch(`${SERVER_URL}/api/family-code`, { method: 'POST', headers: familyHeaders(clean) }); }
  catch { throw new ApiError('Nu am putut verifica codul. Verifică conexiunea la internet.', 'NETWORK_ERROR'); }
  if (!response.ok) {
    const error = (await response.json().catch(() => null))?.error;
    throw new ApiError(error?.message || 'Nu am putut verifica codul.', error?.code || 'API_ERROR', response.status);
  }
  saveFamilyCode(clean);
}

export async function evaluateImage({ image, targetExpression, language = 'ro', moves, mockScoreTier }) {
  const form = new FormData();
  form.append('image', image, image.name || 'expression.jpg');
  form.append('targetExpression', targetExpression);
  form.append('language', language);
  if (moves) form.append('moves', JSON.stringify(moves));
  if (mockScoreTier) form.append('mockScoreTier', mockScoreTier);
  let response;
  try { response = await fetch(`${SERVER_URL}/api/evaluate`, { method: 'POST', headers: familyHeaders(), body: form }); }
  catch { throw new ApiError('Conexiunea cu serverul a fost întreruptă. Verifică dacă serverul rulează.', 'NETWORK_ERROR'); }
  let body;
  try { body = await response.json(); } catch { throw new ApiError('Serverul a trimis un răspuns invalid.', 'INVALID_RESPONSE', response.status); }
  if (!response.ok || !body.success) throw new ApiError(body.error?.message || 'Evaluarea a eșuat.', body.error?.code || 'API_ERROR', response.status);
  return body.data;
}
