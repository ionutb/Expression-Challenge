export class ApiError extends Error {
  constructor(message, code = 'NETWORK_ERROR', status = 0) { super(message); this.name = 'ApiError'; this.code = code; this.status = status; }
}

export async function evaluateImage({ image, targetExpression, language = 'ro' }) {
  const form = new FormData();
  form.append('image', image, image.name || 'expression.jpg');
  form.append('targetExpression', targetExpression);
  form.append('language', language);
  let response;
  try { response = await fetch('/api/evaluate', { method: 'POST', body: form }); }
  catch { throw new ApiError('Conexiunea cu serverul a fost întreruptă. Verifică dacă serverul rulează.', 'NETWORK_ERROR'); }
  let body;
  try { body = await response.json(); } catch { throw new ApiError('Serverul a trimis un răspuns invalid.', 'INVALID_RESPONSE', response.status); }
  if (!response.ok || !body.success) throw new ApiError(body.error?.message || 'Evaluarea a eșuat.', body.error?.code || 'API_ERROR', response.status);
  return body.data;
}
