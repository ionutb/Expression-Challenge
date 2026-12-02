import { GameEngine } from './gameEngine.js';
import { UIRenderer } from './uiRenderer.js';
import { FileInputAdapter } from './inputAdapters/FileInputAdapter.js';
import { WebcamInputAdapter } from './inputAdapters/WebcamInputAdapter.js';
import { INPUT_MODE } from './config.js';
import { evaluateImage } from './apiClient.js';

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
    try { engine.submitResult(await evaluateImage({ image: file, targetExpression: snapshot.target, language: 'ro' })); }
    catch (error) { engine.failEvaluation({ message: error.message, code: error.code }); }
  },
  () => engine.nextRound(),
  () => engine.reset()
);
renderer.render(engine.getSnapshot());
