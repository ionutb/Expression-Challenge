import { Router } from 'express';
import multer from 'multer';
import { processImage } from '../services/imageProcessor.js';
import { evaluateExpression, isMockAIEnabled } from '../services/aiService.js';

const router = Router();
const accepted = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 },
  fileFilter: (_req, file, done) => accepted.has(file.mimetype)
    ? done(null, true)
    : done(Object.assign(new Error('Format de imagine neacceptat.'), { code: 'UNSUPPORTED_MEDIA_TYPE' }))
});

router.get('/config', (_req, res) => {
  return res.json({ success: true, data: { mockAI: isMockAIEnabled() } });
});

router.post('/evaluate', upload.single('image'), async (req, res) => {
  const targetExpression = typeof req.body.targetExpression === 'string' ? req.body.targetExpression.trim() : '';
  const language = typeof req.body.language === 'string' && req.body.language.trim() ? req.body.language.trim() : 'ro';
  if (!req.file || !targetExpression) {
    return res.status(400).json({ success: false, error: { code: 'MISSING_FIELDS', message: 'Imaginea și expresia țintă sunt obligatorii.' } });
  }
  try {
    const image = await processImage(req.file.buffer);
    const mockScoreTier = typeof req.body.mockScoreTier === 'string' ? req.body.mockScoreTier : undefined;
    const result = await evaluateExpression({ image, targetExpression, language, mockScoreTier });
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
