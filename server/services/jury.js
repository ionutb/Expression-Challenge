// Four judges, each with their own taste, grade the face movements measured in the photo.
// Gemini, which sees the whole photo, is the president of the jury: half of the score is theirs.
import fs from 'node:fs';
import { EXPRESSIONS } from '../../public/js/challenges.js';

const RECIPES = JSON.parse(fs.readFileSync(new URL('../data/juryRecipes.json', import.meta.url), 'utf8'));

// `clear` is how strong a movement must be (0–100) to count in full, `lowest` the smallest grade,
// and `drama` how much the strongest movement counts, whatever it is.
const JUDGES = Object.freeze({
  granny: { clear: 55, lowest: 5, drama: 0 },
  count: { clear: 90, lowest: 3, drama: 0 },
  jeanClaude: { clear: 75, lowest: 3, drama: 0.25 },
  jimmy: { clear: 70, lowest: 4, drama: 0 }
});
// A face made for another judge still counts, a little less. Otherwise nobody could please them all.
const OTHER_TASTE = 0.9;
// The judges' tastes differ, so an excellent face stops just short of 100.
const PERFECT_FROM = 95;

const strength = (moves, move, clear) => Math.min(1, moves[move] / clear);

function match(moves, face, clear) {
  const entries = Object.entries(face);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  return entries.reduce((sum, [move, weight]) => sum + weight * strength(moves, move, clear), 0) / total;
}

const best = (moves, faces, clear) => Math.max(...faces.map(face => match(moves, face, clear)));

// What would raise the grade, the most useful first, for the judge's line.
function findHints(moves, { faces, avoid }, clear) {
  const face = faces.reduce((a, b) => match(moves, b, clear) > match(moves, a, clear) ? b : a);
  const total = Object.values(face).reduce((sum, weight) => sum + weight, 0);
  const missing = Object.entries(face).map(([move, weight]) => ({ kind: 'more', move, loss: weight / total * (1 - strength(moves, move, clear)) }));
  const wrong = Object.entries(avoid).map(([move, points]) => ({ kind: 'less', move, loss: points / 100 * moves[move] / 100 }));
  return [...missing, ...wrong].filter(({ loss }) => loss > 0.05).sort((a, b) => b.loss - a.loss).map(({ kind, move }) => ({ kind, move }));
}

function grade(judge, moves, tastes) {
  const { clear, lowest, drama } = JUDGES[judge];
  const taste = tastes[judge];
  const others = Object.keys(JUDGES).filter(name => name !== judge).flatMap(name => tastes[name].faces);
  const liked = Math.max(best(moves, taste.faces, clear), OTHER_TASTE * best(moves, others, clear));
  const boldness = Math.min(1, Math.max(...Object.values(moves)) / clear);
  const lost = Object.entries(taste.avoid).reduce((sum, [move, points]) => sum + points / 100 * moves[move] / 100, 0);
  const quality = Math.min(1, Math.max(0, (1 - drama) * liked + drama * liked * boldness - lost));
  return { id: judge, grade: lowest + Math.round(quality * (10 - lowest)), hints: findHints(moves, taste, clear) };
}

/** @returns the grades of all judges, or null when the story is unknown or the movements are missing. */
export function askJury(targetExpression, moves) {
  const tastes = RECIPES[EXPRESSIONS.indexOf(targetExpression)];
  if (!tastes || !moves) return null;
  const said = new Set();
  return Object.keys(JUDGES).map(judge => {
    const { hints, ...result } = grade(judge, moves, tastes);
    // Judges don't repeat each other when they have something else to say.
    const hint = hints.find(({ move }) => !said.has(move)) || hints[0] || null;
    if (hint) said.add(hint.move);
    return { ...result, hint };
  });
}

/** Half from the president and half from the judges, or only the judges when the president gave no score. */
export function finalScore(presidentScore, jury) {
  const average = jury.reduce((sum, { grade: value }) => sum + value, 0) / jury.length * 10;
  const score = Math.round(Number.isInteger(presidentScore) ? (presidentScore + average) / 2 : average);
  return score >= PERFECT_FROM ? 100 : score;
}

/**
 * The judges grade what the player's device measured. What Gemini saw is used only when the device
 * found no face or could not measure it.
 * @param result Gemini's answer, or null when it did not answer
 */
export function withJury(result, targetExpression, deviceMoves = null) {
  const jury = askJury(targetExpression, deviceMoves || (result?.faceDetected ? result.seenMoves : null));
  if (!jury) return result;
  const geminiScore = result?.faceDetected ? result.score : null;
  return {
    ...result,
    faceDetected: true,
    geminiScore,
    score: finalScore(geminiScore, jury),
    jury,
    measuredBy: deviceMoves ? 'device' : 'gemini'
  };
}

/** One of the faces the judges want, for simulated photos. */
export function sampleFace(targetExpression) {
  const tastes = RECIPES[EXPRESSIONS.indexOf(targetExpression)];
  if (!tastes) return null;
  const faces = Object.values(tastes).flatMap(taste => taste.faces);
  return faces[Math.floor(Math.random() * faces.length)];
}
