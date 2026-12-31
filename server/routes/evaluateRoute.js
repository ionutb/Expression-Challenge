import { Router } from 'express';
import multer from 'multer';
import { processImage } from '../services/imageProcessor.js';
import { cleanMoves } from '../services/faceAnalysis.js';
import { evaluateExpression, isMockAIEnabled } from '../services/aiService.js';
import { isFamilyCodeRequired, requireFamilyCode } from '../services/familyAccess.js';
import { clientKey, createDailyBudget, createRateLimiter } from '../services/rateLimiter.js';

const router = Router();
const accepted = new Set(['image/jpeg', 'image/png', 'image/webp']);
// A full table of players on one Wi-Fi stays well below this.
const perMinute = createRateLimiter({ limit: 15, windowMs: 60_000 });
const perDay = createDailyBudget(Number(process.env.EVALUATE_DAILY_LIMIT) || 300);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4 },
  fileFilter: (_req, file, done) => accepted.has(file.mimetype)
    ? done(null, true)
    : done(Object.assign(new Error('Format de imagine neacceptat.'), { code: 'UNSUPPORTED_MEDIA_TYPE' }))
});

router.get('/config', (_req, res) => {
  return res.json({ success: true, data: { mockAI: isMockAIEnabled(), familyCodeRequired: isFamilyCodeRequired() } });
});

// Lets the game check a code before the first round.
router.post('/family-code', requireFamilyCode, (_req, res) => res.json({ success: true, data: {} }));

function limitPerMinute(req, res, next) {
  if (perMinute.take(clientKey(req))) return next();
  return res.status(429).json({ success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Prea multe poze într-un minut. Așteaptă puțin și încearcă din nou.' } });
}

function readMoves(text) {
  try { return cleanMoves(JSON.parse(text)); } catch { return null; }
}

router.post('/evaluate', requireFamilyCode, limitPerMinute, upload.single('image'), async (req, res) => {
  const targetExpression = typeof req.body.targetExpression === 'string' ? req.body.targetExpression.trim() : '';
  const language = typeof req.body.language === 'string' && req.body.language.trim() ? req.body.language.trim() : 'ro';
  if (!req.file || !targetExpression) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_FIELDS', message: 'Imaginea și expresia țintă sunt obligatorii.' } });
  }
  try {
    const image = await processImage(req.file.buffer);
    if (!perDay.take()) {
      return res.status(429).json({ success: false, error: { code: 'DAILY_LIMIT', message: 'S-au terminat evaluările pentru azi. Ne jucăm din nou mâine!' } });
    }
    const mockScoreTier = typeof req.body.mockScoreTier === 'string' ? req.body.mockScoreTier : undefined;
    const result = await evaluateExpression({ image, targetExpression, language, moves: readMoves(req.body.moves), mockScoreTier });
    if (!result.faceDetected) {
      return res.status(422).json({ success: false, error: { code: 'NO_FACE_DETECTED', message: result.feedback || 'Nu am putut detecta o față în imagine.' } });
    }
    return res.json({ success: true, data: { ...result, targetExpression, matched: result.score >= 60 } });
  } catch (error) {
    if (error.code === 'INVALID_FILE') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_FILE', message: 'Fișierul nu este o imagine validă sau nu poate fi procesat.' } });
    }
    console.error('Evaluation failed:', error.message);
    return res.status(502).json({ success: false, error: { code: 'AI_PROVIDER_ERROR', message: 'Serviciul de evaluare nu este disponibil. Încearcă din nou.' } });
  }
});

export default router;
