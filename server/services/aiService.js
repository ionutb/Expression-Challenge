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

function mockEvaluation(targetExpression, mockScoreTier, moves) {
  // With a measured face the judges' grades are real. Only the president is simulated, close to them.
  const alone = moves && !mockScoreTier ? withJury(null, targetExpression, moves) : null;
  if (alone) {
    const score = Math.round(Math.min(100, Math.max(0, alone.score + (Math.random() - 0.5) * 30)));
    const feedback = 'Nota mea e simulată, dar jurații ți-au notat grimasa adevărată.';
    return { ...withJury({ faceDetected: true, score, feedback }, targetExpression, moves), targetExpression, detectedExpression: targetExpression, mocked: true };
  }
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

/** @param moves the face movements measured on the player's device, or null */
export async function evaluateExpression({ image, targetExpression, language = 'ro', moves = null, mockScoreTier }) {
  if (isMockAIEnabled()) return mockEvaluation(targetExpression, mockScoreTier, moves);
  let result;
  try {
    result = await askGemini({ image, targetExpression, language });
  } catch (error) {
    // The judges can go on without their president.
    const judged = withJury(null, targetExpression, moves);
    if (!judged) throw error;
    console.warn('Gemini did not answer; the judges graded alone:', error.message);
    return { ...judged, detectedExpression: '', feedback: '' };
  }
  return withJury(result, targetExpression, moves);
}

async function askGemini({ image, targetExpression, language }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');
  client ||= new GoogleGenAI({ apiKey: key });
  const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const fallbackModel = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
  const prompt = `Fotografia este pentru o provocare comică: „${targetExpression}”. Evaluează cât de bine transmite fața reacția amuzantă la acest scenariu, nu cât de fidel este ilustrat personajul. Judecă doar expresia feței; nu cere costum, obiecte sau recuzită. Răspunde în limba ${language}. Detectează dacă există o față clar vizibilă. Dacă nu există, setează faceDetected=false și oferă feedback politicos. Dacă există, estimează potrivirea expresiei cu reacția sugerată (0-100), descrie emoția observată pe scurt și dă feedback constructiv într-o singură propoziție scurtă, de cel mult 12 cuvinte. Nu deduce identitatea sau alte atribute personale. ${analysisPrompt}`;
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
  return withCleanAnalysis(result);
}
