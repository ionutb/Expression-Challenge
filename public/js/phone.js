// Android app only: the Back button, and going to the background. Capacitor adds window.Capacitor inside the app.
import { GAME_STATES } from './config.js';

export const isPhoneApp = () => Boolean(globalThis.Capacitor?.isNativePlatform?.());

// Not confirm(): that freezes the page, so the camera would stay on if the player left the app meanwhile.
function askToLeave(leave) {
  const open = document.querySelector('.leave-dialog');
  if (open) return open.close();
  const dialog = document.createElement('dialog');
  dialog.className = 'leave-dialog panel';
  dialog.innerHTML = `<form method="dialog">
    <h2>Oprești jocul?</h2>
    <p>Scorurile de până acum se pierd.</p>
    <button class="button primary" value="stay" autofocus>Joc mai departe</button>
    <button class="button secondary" value="leave">Opresc jocul</button>
  </form>`;
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (dialog.returnValue === 'leave') leave();
  });
  document.body.append(dialog);
  dialog.showModal();
}

export function connectPhone(engine, renderer) {
  if (!isPhoneApp()) return;
  const { App } = globalThis.Capacitor.Plugins;

  App?.addListener('backButton', () => {
    const viewer = document.querySelector('.photo-viewer');
    if (viewer) return viewer.close();
    const { state } = engine.getSnapshot();
    if (state === GAME_STATES.IDLE_SETUP) App.minimizeApp();
    else if (state === GAME_STATES.GAME_OVER) renderer.leaveGame();
    else if (state !== GAME_STATES.EVALUATING) askToLeave(() => renderer.leaveGame());
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) renderer.pauseForBackground();
    else renderer.resumeFromBackground();
  });
}
