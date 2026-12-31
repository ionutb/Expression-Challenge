import { GameEngine } from './gameEngine.js';
import { UIRenderer } from './uiRenderer.js';
import { FileInputAdapter } from './inputAdapters/FileInputAdapter.js';
import { WebcamInputAdapter } from './inputAdapters/WebcamInputAdapter.js';
import { INPUT_MODE } from './config.js';
import { connectPhone, isPhoneApp } from './phone.js';
import { checkFamilyCode, evaluateImage, getRuntimeConfig } from './apiClient.js';
import { measureMoves } from './faceDetector.js';
import { hasFamilyCode, isFamilyCodeError, saveFamilyCode, savedFamilyCode } from './familyCode.js';

// Runs after the result is on screen. Only for real Gemini scores, and never in the way of the game.
function compareInBackground(comparison) {
  if (comparison.result.mocked || isPhoneApp()) return;
  setTimeout(() => {
    import('./geminiComparison.js')
      .then(module => module.recordComparison(comparison))
      .catch(error => console.warn('Local comparison skipped:', error));
  }, 1500);
}

const engine = new GameEngine();
const adapter = INPUT_MODE === 'webcam' ? new WebcamInputAdapter() : new FileInputAdapter();
window.addEventListener('pagehide', () => adapter.destroy(), { once: true });
let renderer;
renderer = new UIRenderer(engine, adapter,
  setup => engine.start(setup),
  async () => {
    const file = adapter.image;
    if (!file || !engine.beginEvaluation()) return;
    const snapshot = engine.getSnapshot();
    renderer.render(snapshot);
    try {
      const moves = await measureMoves(file);
      const result = await evaluateImage({ image: file, targetExpression: snapshot.target, language: 'ro', moves, mockScoreTier: renderer.mockScoreTier });
      engine.submitResult(result);
      compareInBackground({ image: file, challenge: snapshot.target, result });
    }
    catch (error) { engine.failEvaluation({ message: error.message, code: error.code }); }
  },
  () => engine.nextRound(),
  () => engine.reset(),
  checkFamilyCode
);
renderer.render(engine.getSnapshot());
connectPhone(engine, renderer);
// Without this answer the game still starts; the server then asks for the code at the first score.
void getRuntimeConfig().then(async config => {
  renderer.setMockAIEnabled(config.mockAI);
  if (!config.familyCodeRequired) return;
  if (!hasFamilyCode()) { renderer.askFamilyCode(); return; }
  try { await checkFamilyCode(savedFamilyCode()); }
  catch (error) {
    if (!isFamilyCodeError(error.code)) return;
    saveFamilyCode('');
    renderer.askFamilyCode();
  }
}).catch(() => {});
