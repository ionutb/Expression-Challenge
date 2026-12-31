// Collects data to check the judges: for each photo, their average next to the score from the real Gemini,
// and the face movements read on this device. Stays in this browser, without photos or player names.
import { readPhoto, compactShapes } from './faceDetector.js';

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

export async function recordComparison({ image, challenge, result }) {
  if (result.mocked || !Number.isInteger(result.geminiScore)) return;
  const shapes = await readPhoto(image);
  const entry = {
    date: new Date().toISOString(),
    challenge,
    gemini: result.geminiScore,
    // Only when the judges did not have to use Gemini's own measurements.
    jury: result.measuredBy === 'device' ? Math.round(result.jury.reduce((sum, { grade }) => sum + grade, 0) / result.jury.length * 10) : undefined,
    saw: result.detectedExpression,
    expectedMoves: result.expectedMoves,
    seenMoves: result.seenMoves,
    shapes: shapes && compactShapes(shapes, 0.02)
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...getComparisons(), entry].slice(-MAX_ENTRIES)));
}
