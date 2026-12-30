// The family code is typed once per device and sent with every request that can spend credits.
const STORAGE_KEY = 'expression-challenge-family-code';
let current = '';
try { current = localStorage.getItem(STORAGE_KEY) || ''; } catch { /* private mode: keep it only in memory */ }

export const hasFamilyCode = () => Boolean(current);
export const savedFamilyCode = () => current;

// Encoded, because headers cannot carry letters such as ș or ț.
export const familyHeaders = (code = current) => (code ? { 'x-family-code': encodeURIComponent(code) } : {});

export function saveFamilyCode(code) {
  current = code;
  try {
    if (code) localStorage.setItem(STORAGE_KEY, code);
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* still valid until the page closes */ }
}

export const isFamilyCodeError = code => code === 'FAMILY_CODE_REQUIRED' || code === 'FAMILY_CODE_INVALID';
