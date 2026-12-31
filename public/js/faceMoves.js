// Face movements that both Gemini and MediaPipe can judge. Used by the server, to ask Gemini
// about them, and by the browser, to measure them and to show the answers.
export const FACE_MOVES = Object.freeze({
  mouthOpen: 'gura deschisă',
  lipsPressed: 'buze strânse sau mușcate',
  teethShown: 'dinți dezveliți, gură strâmbată',
  lipsPuckered: 'buze țuguiate',
  lowerLipUp: 'buza de jos împinsă în sus',
  mouthCornersDown: 'colțurile gurii în jos',
  smile: 'zâmbet',
  browsRaised: 'sprâncene ridicate',
  innerBrowsRaised: 'sprâncene ridicate doar la mijloc',
  browsLowered: 'sprâncene încruntate',
  eyesWide: 'ochi larg deschiși',
  eyesTight: 'ochi strânși sau închiși'
});

// Each movement can show up in several ways; the strongest one counts. A signal is
// [blendshapes, rest, full]: `rest` is the value of a relaxed face and `full` that of a clear grimace.
// The ranges differ because MediaPipe reports some movements weakly. Tuned on a few real tries.
const both = name => [`${name}Left`, `${name}Right`];
const SIGNALS = Object.freeze({
  mouthOpen: [[['jawOpen'], 0.05, 0.5]],
  lipsPressed: [[['mouthRollLower', 'mouthRollUpper'], 0.15, 0.7], [both('mouthPress'), 0.15, 0.6]],
  teethShown: [[both('mouthStretch'), 0.06, 0.45], [both('mouthUpperUp'), 0.06, 0.45]],
  lipsPuckered: [[['mouthPucker'], 0.15, 0.8]],
  lowerLipUp: [[['mouthShrugLower'], 0.2, 0.8]],
  mouthCornersDown: [[both('mouthFrown'), 0.08, 0.45]],
  smile: [[both('mouthSmile'), 0.1, 0.6]],
  browsRaised: [[both('browOuterUp'), 0.12, 0.55]],
  innerBrowsRaised: [[['browInnerUp'], 0.12, 0.6]],
  browsLowered: [[both('browDown'), 0.2, 0.55]],
  eyesWide: [[both('eyeWide'), 0.04, 0.35]],
  eyesTight: [[both('eyeBlink'), 0.25, 0.7], [both('eyeSquint'), 0.3, 0.65]]
});

// One-sided grimaces are common, so the stronger side counts more than the weaker one.
function level(shapes, names) {
  const values = names.map(name => shapes[name] || 0);
  return 0.7 * Math.max(...values) + 0.3 * Math.min(...values);
}

/** @param shapes object of blendshape name → 0–1 value; @returns each movement from 0 to 100 */
export function toMoves(shapes) {
  return Object.fromEntries(Object.entries(SIGNALS).map(([move, signals]) => [move, Math.round(100 * Math.max(...signals.map(
    ([names, rest, full]) => Math.min(1, Math.max(0, (level(shapes, names) - rest) / (full - rest))))))]));
}
