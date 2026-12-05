import { GAME_STATES, EXPRESSIONS } from './config.js';

const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

export class GameEngine extends EventTarget {
  #state = GAME_STATES.IDLE_SETUP;
  #players = [];
  #round = 1;
  #rounds = 3;
  #target = '';
  #result = null;
  #error = null;
  #previousState = GAME_STATES.ROUND_PROMPT;
  #usedTargets = [];

  getSnapshot() {
    return structuredClone({ state: this.#state, players: this.#players, round: this.#round, rounds: this.#rounds, target: this.#target, result: this.#result, error: this.#error });
  }
  #emit() { this.dispatchEvent(new CustomEvent('change', { detail: this.getSnapshot() })); }
  #setState(state) { this.#state = state; this.#emit(); }

  start({ players, rounds }) {
    if (this.#state !== GAME_STATES.IDLE_SETUP && this.#state !== GAME_STATES.GAME_OVER) throw new Error('Jocul este deja în desfășurare.');
    const names = players.map(name => String(name).trim());
    if (names.length < 1 || names.length > 4 || names.some(name => !name)) throw new Error('Completează numele pentru fiecare jucător (între 1 și 4).');
    if (names.some(name => name.length > 50)) throw new Error('Poreclele pot avea maximum 50 de caractere.');
    const count = Number(rounds);
    if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error('Numărul de runde trebuie să fie între 1 și 20.');
    this.#players = names.map(name => ({ id: makeId(), name, score: 0, results: [] }));
    this.#round = 1; this.#rounds = count; this.#result = null; this.#error = null; this.#usedTargets = [];
    this.#nextTarget(); this.#setState(GAME_STATES.ROUND_PROMPT);
  }
  #nextTarget() {
    const choices = EXPRESSIONS.filter(item => !this.#usedTargets.includes(item));
    const pool = choices.length ? choices : [...EXPRESSIONS];
    this.#target = pool[Math.floor(Math.random() * pool.length)];
    this.#usedTargets.push(this.#target);
  }
  get activePlayer() { return this.#players[(this.#round - 1) % this.#players.length] || null; }
  imageReady() { if (this.#state !== GAME_STATES.ROUND_PROMPT) return false; this.#setState(GAME_STATES.IMAGE_READY); return true; }
  imageChanged() { if (this.#state === GAME_STATES.IMAGE_READY) this.#setState(GAME_STATES.ROUND_PROMPT); }
  beginEvaluation() { if (this.#state !== GAME_STATES.IMAGE_READY) return false; this.#setState(GAME_STATES.EVALUATING); return true; }
  submitResult(result) {
    if (this.#state !== GAME_STATES.EVALUATING) return false;
    const player = this.activePlayer;
    const normalized = { ...result, targetExpression: this.#target, matched: Number(result.score) >= 60 };
    player.score += Number(normalized.score) || 0;
    player.results.push({ round: this.#round, ...normalized });
    this.#result = normalized; this.#error = null; this.#setState(GAME_STATES.ROUND_RESULT); return true;
  }
  failEvaluation(error) {
    if (this.#state !== GAME_STATES.EVALUATING) return false;
    this.#previousState = GAME_STATES.IMAGE_READY; this.#error = error; this.#setState(GAME_STATES.ERROR_STATE); return true;
  }
  dismissError() { if (this.#state !== GAME_STATES.ERROR_STATE) return false; this.#error = null; this.#setState(this.#previousState); return true; }
  nextRound() {
    if (this.#state !== GAME_STATES.ROUND_RESULT) return false;
    if (this.#round >= this.#rounds * this.#players.length) { this.#setState(GAME_STATES.GAME_OVER); return true; }
    this.#round += 1; this.#result = null; this.#nextTarget(); this.#setState(GAME_STATES.ROUND_PROMPT); return true;
  }
  reset() { this.#players = []; this.#round = 1; this.#rounds = 3; this.#target = ''; this.#result = null; this.#error = null; this.#usedTargets = []; this.#setState(GAME_STATES.IDLE_SETUP); }
}
