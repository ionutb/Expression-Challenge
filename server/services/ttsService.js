const DEFAULT_MODEL = 'gemini-3.8-flash-tts';
const DEFAULT_VOICE = 'en-us-mako';
const DEFAULT_STYLE = 'High-energy, booming, theatrical game show host hyping up the studio. Speak Romanian clearly, dramatically, and playfully.';
const nameAudioCache = new Map();
const pendingNameAudio = new Map();

export function getTtsSettings() {
  return {
    model: process.env.GEMINI_TTS_MODEL || DEFAULT_MODEL,
    voice: process.env.GEMINI_TTS_VOICE || DEFAULT_VOICE,
    style: process.env.GEMINI_TTS_STYLE || DEFAULT_STYLE
  };
}

export async function synthesizeSpeech(text, settings = getTtsSettings()) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');

  const request = {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model: settings.model,
      input: [{
        type: 'user_input',
        content: [{
          type: 'text',
          text,
          annotations: [{ type: 'speech_metadata', style: settings.style }]
        }]
      }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: settings.voice }] }
    })
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      ...request,
      signal: AbortSignal.timeout(120_000)
    });
    const payload = await response.json();
    if (response.status === 429 && attempt < 4) {
      const retryAfter = Number(response.headers.get('retry-after'));
      const messageDelay = Number(payload.error?.message?.match(/retry in ([\d.]+)s/i)?.[1]);
      const delayMs = Math.ceil((retryAfter || messageDelay || 60) * 1000) + 1000;
      await new Promise(resolve => setTimeout(resolve, delayMs));
      continue;
    }
    if (!response.ok) throw new Error(`Gemini TTS ${response.status}: ${payload.error?.message || 'request failed'}`);
    const audioData = payload.output_audio?.data
      ?? payload.steps?.flatMap(step => step.content || []).find(part => part.type === 'audio')?.data;
    if (!audioData) throw new Error('Gemini TTS returned no audio data.');
    return Buffer.from(audioData, 'base64');
  }
  throw new Error('Gemini TTS rate limit retries exhausted.');
}

function playerNameCacheKey(name) {
  const settings = getTtsSettings();
  const cleanName = name.trim().replace(/\s+/g, ' ');
  return `${settings.model}\0${settings.voice}\0${settings.style}\0${cleanName.toLocaleLowerCase('ro')}`;
}

export function getCachedPlayerNameAudio(name) {
  return nameAudioCache.get(playerNameCacheKey(name));
}

export function synthesizePlayerName(name) {
  const key = playerNameCacheKey(name);
  if (nameAudioCache.has(key)) return Promise.resolve(nameAudioCache.get(key));
  if (pendingNameAudio.has(key)) return pendingNameAudio.get(key);

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const settings = getTtsSettings();
  const request = synthesizeSpeech(`${cleanName}!`, settings).then(audio => {
    nameAudioCache.set(key, audio);
    if (nameAudioCache.size > 100) nameAudioCache.delete(nameAudioCache.keys().next().value);
    return audio;
  }).finally(() => pendingNameAudio.delete(key));
  pendingNameAudio.set(key, request);
  return request;
}
