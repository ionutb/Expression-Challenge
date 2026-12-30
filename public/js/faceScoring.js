// Scores a face on the device, from the movement values ("blendshapes", 0–1) that
// MediaPipe Face Landmarker returns. Prototype: used only by /proba-grimase.html, not by the game.

// Each movement can show up in several ways; the strongest one counts. A signal is
// [blendshapes, rest, full, limit]: `rest` is the value of a relaxed face, `full` that of a clear
// grimace, and `limit` (default 1) caps a signal that is only a partial match.
// The ranges differ because MediaPipe reports some movements weakly. Tuned on a few real tries.
const both = name => [`${name}Left`, `${name}Right`];
const MOVES = Object.freeze({
  mouthOpen: { label: 'Gura deschisă', tip: 'Deschide gura mai mare!', signals: [[['jawOpen'], 0.05, 0.5]] },
  browsUp: { label: 'Sprâncene ridicate', tip: 'Ridică sprâncenele cât poți de sus!', signals: [[['browInnerUp'], 0.12, 0.55], [both('browOuterUp'), 0.12, 0.55]] },
  browsInnerUp: { label: 'Sprâncene triste', tip: 'Ridică sprâncenele la mijloc, ca un cățel trist!', signals: [[['browInnerUp'], 0.12, 0.6]] },
  browsDown: { label: 'Sprâncene încruntate', tip: 'Încruntă-te mai tare!', signals: [[both('browDown'), 0.2, 0.55]] },
  eyesWide: { label: 'Ochi mari', tip: 'Fă ochii mai mari!', signals: [[both('eyeWide'), 0.04, 0.35]] },
  eyesTight: { label: 'Ochi strânși', tip: 'Strânge ochii mai tare!', signals: [[both('eyeBlink'), 0.25, 0.7], [both('eyeSquint'), 0.3, 0.65]] },
  painMouth: { label: 'Gura chinuită', tip: 'Strânge buzele sau arată dinții, ca și cum doare!', signals: [[both('mouthStretch'), 0.06, 0.45], [both('mouthUpperUp'), 0.06, 0.45], [['mouthRollLower', 'mouthRollUpper'], 0.15, 0.7]] },
  sourMouth: { label: 'Gura acră', tip: 'Țuguie buzele, ca la lămâie!', signals: [[['mouthPucker'], 0.15, 0.8], [['mouthShrugLower'], 0.3, 0.85, 0.8]] },
  pucker: { label: 'Buze țuguiate', tip: 'Țuguie buzele!', signals: [[['mouthPucker'], 0.15, 0.8]] },
  mouthDown: { label: 'Colțurile gurii în jos', tip: 'Lasă colțurile gurii în jos!', signals: [[both('mouthFrown'), 0.08, 0.45], [['mouthShrugLower'], 0.15, 0.75]] },
  smile: { label: 'Zâmbet', tip: 'Zâmbește mai larg!', signals: [[both('mouthSmile'), 0.1, 0.6]] }
});

// `want` holds the weight of each movement. `avoid` holds the points lost when a movement that
// contradicts the story is at its strongest, with the hint that goes with it.
export const RECIPES = Object.freeze([
  {
    challenge: 'Un pirat tocmai a călcat pe o piesă LEGO.',
    mood: 'durere',
    want: { eyesTight: 3, browsDown: 2, painMouth: 3 },
    avoid: { smile: [25, 'Au, doare! Fără zâmbet!'], pucker: [20, 'Nu țuguia buzele, arată dinții!'] }
  },
  {
    challenge: 'Un vampir a mușcat dintr-o lămâie crezând că e un măr.',
    mood: 'acru',
    want: { sourMouth: 4, eyesTight: 3, browsDown: 1 },
    avoid: { mouthOpen: [25, 'Închide gura, e prea acru!'], smile: [20, 'Lămâia e acră, nu zâmbi!'] }
  },
  {
    challenge: 'O fantomă s-a speriat când s-a văzut în oglindă.',
    mood: 'spaimă',
    want: { mouthOpen: 4, browsUp: 3, eyesWide: 3 },
    avoid: { eyesTight: [25, 'Deschide ochii, ca să vezi fantoma!'], smile: [20, 'E înfricoșător, nu zâmbi!'] }
  },
  {
    challenge: 'Un om de zăpadă a auzit că vine primăvara mâine.',
    mood: 'tristețe',
    want: { mouthDown: 4, browsInnerUp: 3 },
    avoid: { smile: [40, 'Omul de zăpadă e trist, nu zâmbi!'], mouthOpen: [25, 'Închide gura și fă o față tristă!'], browsDown: [25, 'Trist, nu supărat! Relaxează sprâncenele!'] }
  }
]);

// One-sided grimaces are common, so the stronger side counts more than the weaker one.
function level(shapes, names) {
  const values = names.map(name => shapes[name] || 0);
  return 0.7 * Math.max(...values) + 0.3 * Math.min(...values);
}

/** Strength of one movement, from 0 (relaxed) to 1 (clear grimace). */
function strength(shapes, move) {
  return Math.max(...MOVES[move].signals.map(([names, rest, full, limit = 1]) =>
    limit * Math.min(1, Math.max(0, (level(shapes, names) - rest) / (full - rest)))));
}

/** @param shapes object of blendshape name → 0–1 value */
export function scoreFace(shapes, recipe) {
  const details = Object.entries(recipe.want)
    .map(([move, weight]) => ({ move, weight, label: MOVES[move].label, strength: strength(shapes, move) }));
  const total = details.reduce((sum, item) => sum + item.weight, 0);
  const earned = details.reduce((sum, item) => sum + item.weight * item.strength, 0) / total * 100;

  const penalties = Object.entries(recipe.avoid)
    .map(([move, [points, tip]]) => ({ move, label: MOVES[move].label, points: points * strength(shapes, move), tip }))
    .sort((a, b) => b.points - a.points);
  const lost = penalties.reduce((sum, item) => sum + item.points, 0);
  const score = Math.round(Math.min(100, Math.max(0, earned - lost)));

  // The hint names whatever cost the most points.
  const weakest = [...details].sort((a, b) => b.weight * (1 - b.strength) - a.weight * (1 - a.strength))[0];
  const missed = weakest.weight * (1 - weakest.strength) / total * 100;
  const tip = penalties[0]?.points > missed ? penalties[0].tip : MOVES[weakest.move].tip;
  const praise = score >= 80 ? 'Grimasă de campion!' : score >= 60 ? 'Foarte bine!' : score >= 35 ? 'Ești pe drumul bun.' : 'Mai cu curaj!';
  return {
    score,
    feedback: score >= 95 ? praise : `${praise} ${tip}`,
    details,
    penalties: penalties.filter(item => item.points >= 1)
  };
}
