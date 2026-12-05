import { EXPRESSIONS } from './challenges.js';

export const GAME_STATES = Object.freeze({
  IDLE_SETUP: 'IDLE_SETUP', ROUND_PROMPT: 'ROUND_PROMPT', IMAGE_READY: 'IMAGE_READY',
  EVALUATING: 'EVALUATING', ROUND_RESULT: 'ROUND_RESULT', GAME_OVER: 'GAME_OVER', ERROR_STATE: 'ERROR_STATE'
});

// Webcam is the default source. Add ?input=file to the URL to test static uploads.
export const WEBCAM_INPUT_ENABLED = true;
export const INPUT_MODE = new URLSearchParams(window.location.search).get('input') === 'file'
  ? 'file'
  : WEBCAM_INPUT_ENABLED ? 'webcam' : 'file';

export { EXPRESSIONS };

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);
