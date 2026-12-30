// The Android app opens its bundled pages from this address, so its calls arrive as cross-origin.
// This is not authentication: anyone can send the header. The family code is what protects the API.
const APP_ORIGIN = 'https://localhost';

export const isAppOrigin = origin => origin === APP_ORIGIN;

export function allowApp(req, res, next) {
  res.vary('Origin');
  if (!isAppOrigin(req.get('origin'))) return next();
  res.set('Access-Control-Allow-Origin', APP_ORIGIN);
  if (req.method !== 'OPTIONS') return next();
  res.set({
    'Access-Control-Allow-Methods': 'GET, POST',
    'Access-Control-Allow-Headers': 'content-type, x-family-code',
    'Access-Control-Max-Age': '600'
  });
  return res.sendStatus(204);
}
