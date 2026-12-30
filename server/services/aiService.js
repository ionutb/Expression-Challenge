import { GoogleGenAI } from '@google/genai';
import { FACE_MOVES } from '../../public/js/faceMoves.js';
import { analysisProperties, analysisPrompt, withCleanAnalysis } from './faceAnalysis.js';
import { sampleFace, withJury } from './jury.js';

const schema = {
  type: 'OBJECT',
  properties: {
    faceDetected: { type: 'BOOLEAN' },
    detectedExpression: { type: 'STRING' },
    score: { type: 'INTEGER', minimum: 0, maximum: 100 },
    feedback: { type: 'STRING' },
    ...analysisProperties
  },
  required: ['faceDetected', 'detectedExpression', 'score', 'feedback', 'expectedMoves', 'seenMoves'],
  // The score comes before the analysis, so asking for the analysis should not change it much.
  propertyOrdering: ['faceDetected', 'detectedExpression', 'score', 'feedback', 'expectedMoves', 'seenMoves']
};

let client;

const MOCK_SCORE_RANGES = Object.freeze({
  low: [0, 39],
  moderate: [40, 59],
  high: [60, 79],
  very_high: [80, 99],
  perfect: [100, 100]
});

export function isMockAIEnabled() {
  return process.env.NODE_ENV !== 'production'
    && (process.env.MOCK_AI || 'true').toLowerCase() === 'true';
}

function mockFace(targetExpression) {
  const face = sampleFace(targetExpression) || {};
  const quality = Math.random() * 120;
  const around = value => Math.round(Math.min(100, Math.max(0, value + (Math.random() - 0.5) * 24)));
  return {
    faceDetected: true,
    score: around(quality),
    seenMoves: Object.fromEntries(Object.keys(FACE_MOVES).map(move => [move, face[move] ? around(quality) : Math.round(Math.random() * 15)]))
  };
}

function mockEvaluation(targetExpression, mockScoreTier) {
  const [minimum, maximum] = MOCK_SCORE_RANGES[mockScoreTier] || [0, 100];
  // The judges grade simulated faces the same way as real ones, so try until the total fits the range.
  let result;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    result = withJury(mockFace(targetExpression), targetExpression);
    if (result.score >= minimum && result.score <= maximum) break;
  }
  const score = Math.min(maximum, Math.max(minimum, result.score));
  return {
    ...result,
    targetExpression,
    detectedExpression: targetExpression,
    score,
    matched: score >= 60,
    feedback: `Scor demonstrativ aleatoriu: ${score}/100.`,
    mocked: true
  };
}

function isCapacityError(error) {
  const message = `${error?.status || ''} ${error?.code || ''} ${error?.message || ''}`;
  return /\b503\b|UNAVAILABLE|high demand|temporarily unavailable|AbortError|TimeoutError|operation was aborted|timed out/i.test(message);
}

async function generate(model, prompt, base64Image) {
  return client.models.generateContent({
    model,
    contents: [{
      role: 'user',
      parts: [
        { text: prompt },
        { inlineData: { mimeType: 'image/jpeg', data: base64Image } }
      ]
    }],
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: schema,
      abortSignal: AbortSignal.timeout(Number(process.env.GEMINI_TIMEOUT_MS) || 90_000)
    }
  });
}

export async function evaluateExpression({ image, targetExpression, language = 'ro', mockScoreTier }) {
  if (isMockAIEnabled()) return mockEvaluation(targetExpression, mockScoreTier);
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');
  client ||= new GoogleGenAI({ apiKey: key });
  const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
  const prompt = `Fotografia este pentru o provocare comică: „${targetExpression}”. Evaluează cât de bine transmite fața reacția amuzantă la acest scenariu, nu cât de fidel este ilustrat personajul. Judecă doar expresia feței; nu cere costum, obiecte sau recuzită. Răspunde în limba ${language}. Detectează dacă există o față clar vizibilă. Dacă nu există, setează faceDetected=false și oferă feedback politicos. Dacă există, estimează potrivirea expresiei cu reacția sugerată (0-100), descrie emoția observată pe scurt și dă feedback constructiv de maximum două propoziții. Nu deduce identitatea sau alte atribute personale. ${analysisPrompt}`;
  const base64Image = image.slice(image.indexOf(',') + 1);
  let response;
  try {
    response = await generate(primaryModel, prompt, base64Image);
  } catch (error) {
    if (!isCapacityError(error) || fallbackModel === primaryModel) throw error;
    console.warn(`Gemini model ${primaryModel} is unavailable; trying fallback ${fallbackModel}.`);
    response = await generate(fallbackModel, prompt, base64Image);
  }
  const content = response.text;
  let result;
  try { result = JSON.parse(content); } catch { throw new Error('AI returned invalid JSON'); }
  if (typeof result.faceDetected !== 'boolean' || typeof result.detectedExpression !== 'string' || !Number.isInteger(result.score) || result.score < 0 || result.score > 100 || typeof result.feedback !== 'string') {
    throw new Error('AI response did not match the expected schema');
  }
  return withJury(withCleanAnalysis(result), targetExpression);
}
