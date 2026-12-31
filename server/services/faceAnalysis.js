// Extra detail asked from Gemini together with the score, to check what the device measured.
import { FACE_MOVES } from '../../public/js/faceMoves.js';

const MOVES = Object.keys(FACE_MOVES);

const movesSchema = {
  type: 'OBJECT',
  properties: Object.fromEntries(MOVES.map(move => [move, { type: 'INTEGER', minimum: 0, maximum: 100 }])),
  required: MOVES,
  propertyOrdering: MOVES
};

export const analysisProperties = { expectedMoves: movesSchema, seenMoves: movesSchema };

export const analysisPrompt = `După scor, completează două liste cu mișcări ale feței, fiecare de la 0 (absentă) la 100 (foarte puternică). În expectedMoves descrie reacția ideală la scenariu, fără să ții cont de fotografie. În seenMoves descrie strict ce se vede în fotografie, chiar dacă nu se potrivește cu scenariul. Mișcările sunt: ${Object.entries(FACE_MOVES).map(([move, label]) => `${move} = ${label}`).join('; ')}.`;

/** @returns the movements when the list is complete and valid, otherwise null */
export function cleanMoves(value) {
  if (!value || typeof value !== 'object') return null;
  const valid = MOVES.every(move => Number.isInteger(value[move]) && value[move] >= 0 && value[move] <= 100);
  return valid ? Object.fromEntries(MOVES.map(move => [move, value[move]])) : null;
}

/** Drops an incomplete analysis instead of failing: the game only needs the score. */
export function withCleanAnalysis({ expectedMoves, seenMoves, ...result }) {
  const expected = cleanMoves(expectedMoves);
  const seen = cleanMoves(seenMoves);
  return expected && seen ? { ...result, expectedMoves: expected, seenMoves: seen } : result;
}
