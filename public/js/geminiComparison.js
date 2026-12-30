// Collects data to tune the on-device scoring: for each photo scored by the real Gemini, the face
// movements read on this device. Stays in this browser, without photos or player names.
import { readFace, compactShapes } from './faceDetector.js';

const STORAGE_KEY = 'expression-challenge-gemini-comparisons';
const MAX_ENTRIES = 300;

export function getComparisons() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function clearComparisons() { localStorage.removeItem(STORAGE_KEY); }

/** The local score is not stored: it is computed when shown, so new recipes apply to old data too. */
export async function recordComparison({ image, challenge, result }) {
  if (result.mocked) return;
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const shapes = await readFace(canvas);
  const entry = {
    date: new Date().toISOString(),
    challenge,
    // Without the judges' half of the score.
    gemini: result.geminiScore ?? result.score,
    saw: result.detectedExpression,
    expectedMoves: result.expectedMoves,
    seenMoves: result.seenMoves,
    shapes: shapes && compactShapes(shapes, 0.02)
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...getComparisons(), entry].slice(-MAX_ENTRIES)));
}
