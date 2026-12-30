import { Router, json } from 'express';
import { isAppOrigin } from '../services/appOrigin.js';
import { isMockAIEnabled } from '../services/aiService.js';
import { requireFamilyCode } from '../services/familyAccess.js';
import { clientKey, createRateLimiter } from '../services/rateLimiter.js';
import { getCachedPlayerNameAudio, synthesizePlayerName } from '../services/ttsService.js';

const router = Router();
const perMinute = createRateLimiter({ limit: 8, windowMs: 60_000 });

router.post('/narration/name', requireFamilyCode, json({ limit: '2kb' }), async (req, res) => {
  const origin = req.get('origin');
  if (origin && !isAppOrigin(origin)) {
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
  if (!cachedAudio && !perMinute.take(clientKey(req))) {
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
