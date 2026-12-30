import { Router, json } from 'express';
import { isMockAIEnabled } from '../services/aiService.js';
import { getCachedPlayerNameAudio, synthesizePlayerName } from '../services/ttsService.js';

const router = Router();
const windows = new Map();
const LIMIT = 8;
const WINDOW_MS = 60_000;

function allowSynthesis(ip) {
  const now = Date.now();
  const active = (windows.get(ip) || []).filter(timestamp => now - timestamp < WINDOW_MS);
  if (active.length >= LIMIT) {
    windows.set(ip, active);
    return false;
  }
  active.push(now);
  windows.set(ip, active);
  if (windows.size > 500) {
    for (const [key, timestamps] of windows) {
      if (!timestamps.some(timestamp => now - timestamp < WINDOW_MS)) windows.delete(key);
    }
  }
  return true;
}

router.post('/narration/name', json({ limit: '2kb' }), async (req, res) => {
  const origin = req.get('origin');
  if (origin) {
    try {
      if (new URL(origin).host !== req.get('host')) {
        return res.status(403).json({ success: false, error: { message: 'Cerere nepermisă.' } });
      }
    } catch {
      return res.status(403).json({ success: false, error: { message: 'Cerere nepermisă.' } });
    }
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 50 || /[\u0000-\u001f\u007f]/u.test(name)) {
    return res.status(400).json({ success: false, error: { message: 'Porecla trebuie să conțină între 1 și 50 de caractere.' } });
  }
  // Mock mode must never reach the paid TTS API; the client skips the name and plays the challenge.
  if (isMockAIEnabled()) {
    return res.status(503).json({ success: false, error: { message: 'Sinteza numelui este dezactivată în modul mock.' } });
  }
  const cachedAudio = getCachedPlayerNameAudio(name);
  if (!cachedAudio && !allowSynthesis(req.ip || req.socket.remoteAddress || 'unknown')) {
    return res.status(429).json({ success: false, error: { message: 'Ai cerut prea multe nume într-un minut. Încearcă din nou în scurt timp.' } });
  }

  try {
    const audio = cachedAudio || await synthesizePlayerName(name);
    res.set({ 'Content-Type': 'audio/wav', 'Cache-Control': 'private, no-store' });
    return res.send(audio);
  } catch (error) {
    console.error('Player-name TTS failed:', error.message);
    return res.status(502).json({ success: false, error: { message: 'Nu am putut sintetiza numele jucătorului.' } });
  }
});

export default router;
