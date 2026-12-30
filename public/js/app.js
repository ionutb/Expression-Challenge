import { GameEngine } from './gameEngine.js';
import { UIRenderer } from './uiRenderer.js';
import { FileInputAdapter } from './inputAdapters/FileInputAdapter.js';
import { WebcamInputAdapter } from './inputAdapters/WebcamInputAdapter.js';
import { INPUT_MODE } from './config.js';
import { evaluateImage, getRuntimeConfig } from './apiClient.js';

// Runs after the result is on screen. Only for real Gemini scores, and never in the way of the game.
function compareInBackground(comparison) {
  if (comparison.result.mocked) return;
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
      const result = await evaluateImage({ image: file, targetExpression: snapshot.target, language: 'ro', mockScoreTier: renderer.mockScoreTier });
      engine.submitResult(result);
      compareInBackground({ image: file, challenge: snapshot.target, result });
    }
    catch (error) { engine.failEvaluation({ message: error.message, code: error.code }); }
  },
  () => engine.nextRound(),
  () => engine.reset()
);
renderer.render(engine.getSnapshot());
void getRuntimeConfig().then(config => renderer.setMockAIEnabled(config.mockAI)).catch(() => {});
