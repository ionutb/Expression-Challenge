import { GAME_STATES } from './config.js';
import { CHALLENGE_AUDIO, PLAYER_NAME_AUDIO, PERFECT_SCORE_AUDIO } from './challengeAudio.js';
import { PLAYER_NICKNAMES } from './playerNicknames.js';
import { getPlayerNameAudio } from './playerNameAudioCache.js';
import { CHALLENGE_ARTWORK } from './challenges.js';
import { isFamilyCodeError } from './familyCode.js';
import { introduceJury } from './jury.js';
import { openPhoto } from './photoViewer.js';

const BACKGROUND_TRACKS = [
  'alexguz-funky-groove-279018.mp3',
  'danyvin-monkey-game-gaming-627509.mp3',
  'ikoliks-action-rock-trailer-extreme-sports-workout-amp-martial-arts-645658.mp3',
  'villatic_music-ball-game-fun-positive-cartoon-293606.mp3'
];
const CHEER_TRACKS = Object.freeze({
  low: [
    'low_freesound_community-short-crowd-cheer-6713.mp3',
    'low_universfield-crowd-disappointment-reaction-352718.mp3'
  ],
  moderate: [
    'moderate_low_freesound_community-audience-clapping-03-99963.mp3',
    'moderate-universfield-cheering-crowd-242638.mp3'
  ],
  high: ['high_sound_community-crowd-cheering-6229.mp3'],
  very_high: ['very_high_dragon-studio-crowd-cheer-and-applause-406644.mp3'],
  perfect: ['perfect_bombinsound-christmas-celebration-event-logo-version-christmas-preparations-637680.mp3']
});

function cheerTier(score) {
  if (score >= 100) return 'perfect';
  if (score >= 80) return 'very_high';
  if (score >= 60) return 'high';
  if (score >= 40) return 'moderate';
  return 'low';
}
const MOCK_SCORE_KEYS = Object.freeze({
  '1': { tier: 'low', label: 'Low (0–39)' },
  '2': { tier: 'moderate', label: 'Moderate (40–59)' },
  '3': { tier: 'high', label: 'High (60–79)' },
  '4': { tier: 'very_high', label: 'Very high (80–99)' },
  '5': { tier: 'perfect', label: 'Perfect (100)' }
});

// Long enough to look at the story picture when narration is blocked or missing.
const MIN_REVEAL_MS = 4500;

// The judges raise their paddles one after the other, then the total appears. The same times are in studio.css.
const JUDGE_STEP_MS = 800;

const icon = path => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const ICONS = Object.freeze({
  play: icon('<path fill="currentColor" d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/>'),
  next: icon('<path d="M4 12h15m-6-6 6 6-6 6"/>'),
  retry: icon('<path d="M20 11a8 8 0 1 0-2.3 6.6M20 4v7h-7"/>'),
  sound: icon('<path fill="currentColor" d="M4 10v4h3.5l4.5 4V6l-4.5 4z"/><path d="M15.5 9a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12"/>'),
  camera: icon('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>')
});
const WORDMARK = '<p class="wordmark"><span>Expression</span> <span>Challenge</span></p>';
const MUSIC_BUTTON = '<button class="music-toggle" type="button" data-action="toggle-music"></button>';
const hostImage = pose => `/images/host/host-${pose}.webp`;
const host = pose => `<div class="host" aria-hidden="true"><img src="${hostImage(pose)}" alt=""></div>`;
// Fetched during setup, so the first round and every change of pose appear at once.
const STAGE_IMAGES = [
  '/images/stage/camera-frame-desktop.webp', '/images/stage/camera-frame-mobile.webp',
  ...['presenting', 'listening', 'countdown', 'cheering', 'encouraging', 'drumroll', 'amazed', 'oops', 'trophy'].map(hostImage)
];
const avatar = index => `<img class="avatar" src="/images/players/player-${index + 1}.webp" alt="">`;
const familyCodeInput = (hidden = false) => `
  <label class="family-code" ${hidden ? 'hidden' : ''}>
    <span>Codul de familie</span>
    <input id="family-code" type="text" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false">
  </label>`;
const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) =>
  `<i style="--x:${(i * 37) % 100}%;--delay:${((i * 53) % 30) / 10}s;--time:${4 + (i % 5) * 0.6}s"></i>`).join('')}</div>`;

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export class UIRenderer {
  constructor(engine, adapter, onStart, onEvaluate, onNext, onRestart, onFamilyCode, mockAIEnabled = false) {
    this.engine = engine; this.adapter = adapter;
    this.root = $('#app');
    this.roundImages = new Map();
    this.photoUrls = new Map();
    this.playerNameAudio = new Audio();
    this.challengeAudio = new Audio();
    this.perfectLineAudio = new Audio();
    this.resultCheerAudio = new Audio();
    this.backgroundMusic = new Audio();
    this.backgroundMusic.loop = true;
    this.backgroundMusic.preload = 'auto';
    this.backgroundMusic.volume = 0.18;
    this.musicMuted = false;
    this.musicBlocked = false;
    this.lastMusicRound = null;
    this.lastNarratedRound = null;
    this.narrationToken = 0;
    this.resultAudioToken = 0;
    this.mockAIEnabled = Boolean(mockAIEnabled);
    this.mockScoreTier = null;
    this.revealingRound = null;
    this.playerNameAudio.addEventListener('play', () => { this.backgroundMusic.volume = 0.07; });
    this.challengeAudio.addEventListener('play', () => { this.backgroundMusic.volume = 0.07; });
    this.challengeAudio.addEventListener('ended', () => { this.backgroundMusic.volume = 0.18; });
    this.resultCheerAudio.addEventListener('ended', () => { this.backgroundMusic.volume = 0.18; });
    this.familyCodeNeeded = false;
    this.actions = { onStart, onEvaluate, onNext, onRestart, onFamilyCode };
    this.engine.addEventListener('change', event => this.render(event.detail));
    this.adapter.addEventListener('ready', () => this.engine.imageReady());
    // The countdown pose holds up three fingers, so it only fits the first second.
    this.adapter.addEventListener('countdown', event => {
      const { remaining } = event.detail;
      this.#setHostPose(remaining === 3 ? 'countdown' : remaining ? 'cheering' : 'listening');
    });
    this.root.addEventListener('submit', event => {
      event.preventDefault();
      if (event.target.id === 'family-code-form') {
        void this.#submitFamilyCode(event.target).then(accepted => { if (accepted) this.engine.dismissError(); });
        return;
      }
      if (event.target.id !== 'setup-form') return;
      if (this.familyCodeNeeded) {
        // Once the code is accepted, the same form starts the game.
        const form = event.target;
        void this.#submitFamilyCode(form).then(accepted => { if (accepted && form.isConnected) form.requestSubmit(); });
        return;
      }
      const count = Number($('input[name="player-count"]:checked').value);
      const players = Array.from({ length: count }, (_, i) => $(`#player-${i + 1}`).value);
      try { this.actions.onStart({ players, rounds: Number($('#round-count').value) }); } catch (error) { this.showNotice(error.message); }
    });
    this.root.addEventListener('focusout', event => {
      if (event.target.matches('.player-name input')) {
        const name = event.target.value.trim();
        if (name && !PLAYER_NAME_AUDIO[name]) void getPlayerNameAudio(name).catch(() => {});
      }
    });
    this.root.addEventListener('pointerdown', event => {
      if (event.target.closest('.setup') && !event.target.closest('[data-action="toggle-music"]') && this.musicBlocked && !this.musicMuted) {
        this.#startMusic();
      }
    });
    this.root.addEventListener('click', event => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'evaluate') this.actions.onEvaluate();
      if (action === 'replay-challenge') {
        const state = this.engine.getSnapshot();
        const player = state.players[(state.round - 1) % state.players.length];
        this.#narrateChallenge(player.name, state.target);
      }
      if (action === 'end-reveal') this.#endReveal();
      if (action === 'toggle-music') this.#toggleMusic();
      if (action === 'next') { this.#rememberCurrentPhoto(); this.adapter.reset(); this.actions.onNext(); }
      if (action === 'restart') { this.#clearPhotos(); this.adapter.reset(); this.actions.onRestart(); }
      if (action === 'retry') this.engine.dismissError();
      if (action === 'open-photo') this.#openMemory(Number(event.target.closest('[data-round]').dataset.round));
    });
    window.addEventListener('keydown', event => {
      const cheat = MOCK_SCORE_KEYS[event.key];
      if (!this.mockAIEnabled || !cheat || event.ctrlKey || event.altKey || event.metaKey) return;
      const state = this.engine.getSnapshot().state;
      if (state !== GAME_STATES.ROUND_PROMPT && state !== GAME_STATES.IMAGE_READY) return;
      event.preventDefault();
      this.mockScoreTier = cheat.tier;
      this.#updateMockCheatSelection();
    });
  }
  showNotice(message) { const el = $('#setup-notice'); if (el) el.textContent = message; }
  askFamilyCode() {
    this.familyCodeNeeded = true;
    this.root.querySelector('#setup-form .family-code')?.removeAttribute('hidden');
  }
  async #submitFamilyCode(form) {
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return false;
    button.disabled = true;
    this.showNotice('');
    try {
      await this.actions.onFamilyCode(form.querySelector('#family-code').value);
      this.familyCodeNeeded = false;
      form.querySelector('.family-code').hidden = true;
      return true;
    } catch (error) {
      this.showNotice(error.message);
      return false;
    } finally {
      button.disabled = false;
    }
  }
  setMockAIEnabled(enabled) {
    this.mockAIEnabled = Boolean(enabled);
    if (this.engine.getSnapshot().state !== GAME_STATES.IDLE_SETUP) this.render(this.engine.getSnapshot());
  }
  #rememberCurrentPhoto() {
    const state = this.engine.getSnapshot();
    const file = this.adapter.image;
    if (state.state === GAME_STATES.ROUND_RESULT && file) this.roundImages.set(state.round, file);
  }
  #photoUrl(round) {
    if (!this.roundImages.has(round)) return '';
    if (!this.photoUrls.has(round)) this.photoUrls.set(round, URL.createObjectURL(this.roundImages.get(round)));
    return this.photoUrls.get(round);
  }
  #openMemory(round) {
    for (const player of this.engine.getSnapshot().players) {
      const result = player.results.find(item => item.round === round);
      const photo = this.roundImages.get(round);
      if (result && photo) openPhoto({ photo, story: result.targetExpression, player: player.name, score: result.score });
    }
  }
  #clearPhotos() {
    for (const url of this.photoUrls.values()) URL.revokeObjectURL(url);
    this.photoUrls.clear();
    this.roundImages.clear();
  }
  #playAudio(audio, url) {
    audio.pause();
    audio.src = url;
    audio.currentTime = 0;
    return new Promise(resolve => {
      let started = false;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        audio.removeEventListener('playing', onPlaying);
        audio.removeEventListener('ended', finish);
        audio.removeEventListener('pause', finish);
        audio.removeEventListener('error', finish);
        resolve(started);
      };
      const onPlaying = () => { started = true; };
      audio.addEventListener('playing', onPlaying);
      audio.addEventListener('ended', finish, { once: true });
      audio.addEventListener('pause', finish, { once: true });
      audio.addEventListener('error', finish, { once: true });
      try {
        audio.play().then(() => { started = true; }).catch(finish);
      } catch {
        finish();
      }
    });
  }
  async #narrateChallenge(playerName, target) {
    const token = ++this.narrationToken;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.volume = 0.07;
    const status = $('#challenge-audio-status');
    let temporaryNameUrl = null;
    try {
      let nameUrl = PLAYER_NAME_AUDIO[playerName];
      if (!nameUrl) {
        const nameAudio = await getPlayerNameAudio(playerName);
        if (token !== this.narrationToken) return;
        temporaryNameUrl = URL.createObjectURL(nameAudio);
        nameUrl = temporaryNameUrl;
      }
      if (token !== this.narrationToken) return;
      const namePlayed = await this.#playAudio(this.playerNameAudio, nameUrl);
      if (token !== this.narrationToken) return;
      if (!namePlayed && status) status.textContent = 'Apasă ca să auzi povestea.';
    } catch (error) {
      if (token === this.narrationToken && status) status.textContent = 'Nu pot rosti porecla, dar iată povestea!';
    } finally {
      if (temporaryNameUrl) URL.revokeObjectURL(temporaryNameUrl);
    }
    if (token !== this.narrationToken) return;
    const challengeUrl = CHALLENGE_AUDIO[target];
    if (!challengeUrl) return;
    const challengePlayed = await this.#playAudio(this.challengeAudio, challengeUrl);
    if (token === this.narrationToken && status) {
      status.textContent = challengePlayed ? '' : 'Apasă ca să auzi povestea.';
    }
  }
  #playBackgroundForRound(round) {
    if (this.lastMusicRound === round) return;
    this.lastMusicRound = round;
    const track = BACKGROUND_TRACKS[(round - 1) % BACKGROUND_TRACKS.length];
    this.backgroundMusic.pause();
    this.backgroundMusic.src = `/audio/background/${encodeURIComponent(track)}`;
    this.backgroundMusic.currentTime = 0;
    this.backgroundMusic.volume = 0.18;
    this.musicBlocked = false;
    if (!this.musicMuted) {
      this.backgroundMusic.play().catch(() => {
        this.musicBlocked = true;
        this.#updateMusicButton();
      });
    }
  }
  #updateMusicButton() {
    const button = this.root.querySelector('[data-action="toggle-music"]');
    if (!button) return;
    const shouldOfferPlay = this.musicMuted || this.musicBlocked;
    button.innerHTML = shouldOfferPlay
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4zm13.5 2a3.5 3.5 0 0 0-2-3.16v6.32a3.5 3.5 0 0 0 2-3.16zM15.5 3.8v2.06a6.5 6.5 0 0 1 0 12.28v2.06a8.5 8.5 0 0 0 0-16.4z"/><path class="music-slash" d="M4 3.5l16 17"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4zm13.5 2a3.5 3.5 0 0 0-2-3.16v6.32a3.5 3.5 0 0 0 2-3.16zM15.5 3.8v2.06a6.5 6.5 0 0 1 0 12.28v2.06a8.5 8.5 0 0 0 0-16.4z"/></svg>';
    button.setAttribute('aria-label', shouldOfferPlay ? 'Pornește muzica' : 'Oprește muzica');
    button.setAttribute('aria-pressed', String(!shouldOfferPlay));
  }
  #startMusic() {
    this.musicMuted = false;
    this.musicBlocked = false;
    if (this.backgroundMusic.src) {
      this.backgroundMusic.play().catch(() => {
        this.musicBlocked = true;
        this.#updateMusicButton();
      });
    }
    this.#updateMusicButton();
  }
  #toggleMusic() {
    const shouldStart = this.musicMuted || this.musicBlocked;
    if (shouldStart) {
      this.#startMusic();
    } else {
      this.musicMuted = true;
      this.musicBlocked = false;
      this.backgroundMusic.pause();
      this.#updateMusicButton();
    }
  }
  #updateMockCheatSelection() {
    const selection = this.root.querySelector('#mock-score-selection');
    if (!selection) return;
    const selected = this.mockScoreTier
      ? Object.values(MOCK_SCORE_KEYS).find(option => option.tier === this.mockScoreTier)
      : null;
    selection.textContent = selected ? `Scor forțat: ${selected.label}` : 'Scor aleatoriu';
  }
  #stopResultAudio() {
    this.resultAudioToken += 1;
    this.perfectLineAudio.pause();
    this.resultCheerAudio.pause();
  }
  // After the judges, if any: the host reacts and the crowd cheers.
  async #announceScore(score, pose, delay) {
    const token = ++this.resultAudioToken;
    if (delay) await new Promise(resolve => setTimeout(resolve, delay));
    if (token !== this.resultAudioToken) return;
    this.#setHostPose(pose);
    const tier = cheerTier(Number(score) || 0);
    const options = CHEER_TRACKS[tier];
    const cheer = options[Math.floor(Math.random() * options.length)];
    const cheerUrl = `/audio/cheer/${encodeURIComponent(cheer)}`;
    this.backgroundMusic.volume = 0.05;
    this.resultCheerAudio.volume = 0.88;
    this.perfectLineAudio.volume = 1;
    try {
      if (tier === 'perfect') await this.#playAudio(this.perfectLineAudio, PERFECT_SCORE_AUDIO);
      if (token !== this.resultAudioToken) return;
      await this.#playAudio(this.resultCheerAudio, cheerUrl);
    } finally {
      if (token === this.resultAudioToken) this.backgroundMusic.volume = 0.18;
    }
  }
  // Back to the start from any screen, with the camera and all sounds off.
  leaveGame() {
    this.pauseForBackground();
    this.narrationToken += 1;
    this.revealingRound = null;
    this.#clearPhotos();
    this.adapter.reset();
    this.actions.onRestart();
  }
  pauseForBackground() {
    this.#stopResultAudio();
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.resumeMusic = !this.backgroundMusic.paused;
    this.backgroundMusic.pause();
    this.adapter.suspend?.();
  }
  resumeFromBackground() {
    this.backgroundMusic.volume = 0.18;
    if (this.resumeMusic && !this.musicMuted) this.#startMusic();
    this.adapter.resume?.();
  }
  #show(scene, html) {
    document.body.dataset.scene = scene;
    this.root.innerHTML = html;
  }
  render(state) {
    if (state.state === GAME_STATES.IDLE_SETUP) this.renderSetup();
    else if (state.state === GAME_STATES.ROUND_PROMPT || state.state === GAME_STATES.IMAGE_READY || state.state === GAME_STATES.EVALUATING) this.renderRound(state);
    else if (state.state === GAME_STATES.ROUND_RESULT) this.renderResult(state);
    else if (state.state === GAME_STATES.GAME_OVER) this.renderGameOver(state);
    else if (state.state === GAME_STATES.ERROR_STATE) this.renderError(state);
  }
  renderSetup() {
    this.#stopResultAudio();
    this.lastNarratedRound = null;
    this.lastMusicRound = null;
    this.revealingRound = null;
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.pause();
    this.backgroundMusic.src = `/audio/background/${encodeURIComponent(BACKGROUND_TRACKS[0])}`;
    this.backgroundMusic.currentTime = 0;
    this.musicBlocked = !this.musicMuted;
    this.adapter.reset();
    const countOptions = [1, 2, 3, 4].map(n => `
      <label class="count-option">
        <input type="radio" name="player-count" value="${n}" ${n === 1 ? 'checked' : ''}>
        <span>${n}</span>
      </label>`).join('');
    const playerFields = [1, 2, 3, 4].map(n => `
      <label class="player-name player-name-${n} ${n > 1 ? 'hidden' : ''}" for="player-${n}">
        ${avatar(n - 1)}
        <span>Porecla jucătorului ${n}</span>
        <input id="player-${n}" maxlength="50" value="${escapeHtml(PLAYER_NICKNAMES[n - 1])}" placeholder="Alege o poreclă" autocomplete="off">
      </label>`).join('');
    this.#show('setup', `
      <main class="setup-layout">
        ${host('welcome')}
        <section class="panel setup">
          ${MUSIC_BUTTON}
          ${WORDMARK}
          <p class="setup-intro">Ascultă povestea și fă cea mai haioasă grimasă!</p>
          <h1>Cine joacă?</h1>
          <form id="setup-form">
            <fieldset class="count-field">
              <legend>Număr de jucători</legend>
              <div class="count-options">${countOptions}</div>
            </fieldset>
            <div id="player-fields" class="player-fields">${playerFields}</div>
            <div class="rounds-field">
              <label for="round-count">Runde pentru fiecare jucător</label>
              <div class="stepper">
                <button type="button" data-step="-1" aria-label="Mai puține runde">−</button>
                <input id="round-count" type="number" min="1" max="20" value="3" inputmode="numeric">
                <button type="button" data-step="1" aria-label="Mai multe runde">+</button>
              </div>
            </div>
            ${familyCodeInput(!this.familyCodeNeeded)}
            <p id="setup-notice" class="notice" role="alert"></p>
            <button class="button primary" type="submit">Să începem! ${ICONS.play}</button>
          </form>
          <p class="setup-privacy">Mâna ridicată este detectată pe dispozitiv. Poza se trimite doar când apeși „Evaluează”.</p>
        </section>
      </main>`);
    this.#updateMusicButton();
    this.stageImages ??= STAGE_IMAGES.map(src => Object.assign(new Image(), { src }));
    this.root.querySelector('.count-options').addEventListener('change', event => {
      for (let n = 1; n <= 4; n += 1) $(`.player-name-${n}`).classList.toggle('hidden', n > Number(event.target.value));
    });
    this.root.querySelector('.stepper').addEventListener('click', event => {
      const step = Number(event.target.closest('[data-step]')?.dataset.step);
      if (!step) return;
      const input = $('#round-count');
      input.value = Math.min(20, Math.max(1, (Number(input.value) || 1) + step));
    });
  }
  renderRound(state) {
    const activeIndex = (state.round - 1) % state.players.length;
    const displayedRound = Math.ceil(state.round / state.players.length);
    const isWebcam = this.adapter.mode === 'webcam';
    const evaluating = state.state === GAME_STATES.EVALUATING;
    const ready = state.state === GAME_STATES.IMAGE_READY;
    const newRoundPrompt = state.state === GAME_STATES.ROUND_PROMPT && this.lastNarratedRound !== state.round;
    if (newRoundPrompt) {
      this.mockScoreTier = null;
      this.revealingRound = state.round;
    } else if (state.state !== GAME_STATES.ROUND_PROMPT) {
      this.revealingRound = null;
    }
    const revealing = this.revealingRound === state.round;
    const board = state.players.map((player, i) => `
      <li class="score-chip ${i === activeIndex ? 'active' : ''}" ${i === activeIndex ? 'aria-current="true"' : ''}>
        ${avatar(i)}<span class="score-name">${escapeHtml(player.name)}</span><strong>${player.score}<span class="sr-only"> puncte</span></strong>
      </li>`).join('');
    const dots = Array.from({ length: Math.min(state.rounds, 8) }, (_, i) => `<i class="${i < displayedRound ? 'complete' : ''}"></i>`).join('');
    let actions = '';
    if (revealing) {
      actions = `<button class="button primary" type="button" data-action="end-reveal">Sunt gata! ${ICONS.camera}</button>`;
    } else if (evaluating) {
      actions = `
        <section class="evaluation-progress" role="status" aria-live="polite">
          <h2>Ne uităm la grimasa ta…</h2>
          <div class="progress-track"><span></span></div>
        </section>`;
    } else if (ready) {
      actions = `
        <button class="button secondary" type="button" data-action="reset-image">${ICONS.retry} ${isWebcam ? 'Fă altă poză' : 'Alege altă poză'}</button>
        <button class="button primary evaluate-button" type="button" data-action="evaluate">Evaluează grimasa ${ICONS.next}</button>`;
    }
    this.#show('round', `
      <header class="topbar">
        ${WORDMARK}
        <div class="round-progress"><strong>Runda ${displayedRound}</strong><span class="round-dots" role="img" aria-label="Runda ${displayedRound} din ${state.rounds}">${dots}</span></div>
        <ul class="scoreboard" aria-label="Scoruri">${board}</ul>
        ${MUSIC_BUTTON}
      </header>
      <main class="round-layout ${revealing ? 'is-revealing' : ''}">
        ${host(evaluating ? 'drumroll' : ready ? 'encouraging' : revealing ? 'presenting' : 'listening')}
        <section class="bubble">
          <h1>${escapeHtml(state.target).replaceAll('-', '-&#8288;')}</h1>
          <div class="bubble-tools">
            <button class="challenge-audio" type="button" data-action="replay-challenge" ${CHALLENGE_AUDIO[state.target] ? '' : 'disabled'}>${ICONS.sound} Ascultă povestea</button>
            <span id="challenge-audio-status" class="audio-status" role="status" aria-live="polite"></span>
          </div>
        </section>
        <div class="capture-panel" id="upload"></div>
        <div class="round-actions">${actions}</div>
      </main>`);
    this.#updateMusicButton();
    if (this.mockAIEnabled) {
      const cheatPanel = document.createElement('aside');
      cheatPanel.className = 'mock-score-cheats';
      cheatPanel.innerHTML = '<strong>MOD MOCK</strong> <span class="mock-keys">Taste 1–5: low, moderate, high, very high, perfect</span> <span id="mock-score-selection" aria-live="polite"></span>';
      this.root.append(cheatPanel);
      this.#updateMockCheatSelection();
    }
    this.adapter.setPaused?.(revealing);
    this.adapter.mount($('#upload'));
    if (revealing) this.#mountReveal(state);
    if (newRoundPrompt) {
      this.#stopResultAudio();
      this.lastNarratedRound = state.round;
      this.#playBackgroundForRound(state.round);
      void this.#runReveal(state.players[activeIndex].name, state.target, state.round);
    }
    this.root.querySelector('[data-action="reset-image"]')?.addEventListener('click', () => { this.adapter.reset(); this.engine.imageChanged(); });
  }
  // The studio screen shows the story first, then switches to the player's camera.
  #mountReveal(state) {
    const artwork = CHALLENGE_ARTWORK[state.target];
    const reveal = document.createElement('div');
    reveal.className = 'challenge-reveal';
    reveal.innerHTML = `
      <div class="reveal-fallback" aria-hidden="true"><span>${artwork?.character || '🎭'}</span><span>${artwork?.object || '✨'}</span></div>`;
    if (artwork?.image) {
      const image = new Image();
      image.alt = '';
      image.addEventListener('error', () => image.remove());
      image.src = artwork.image;
      reveal.prepend(image);
    }
    this.root.querySelector('.studio-screen')?.append(reveal);
  }
  async #runReveal(playerName, target, round) {
    await Promise.all([
      this.#narrateChallenge(playerName, target),
      new Promise(resolve => setTimeout(resolve, MIN_REVEAL_MS))
    ]);
    this.#endReveal(round);
  }
  #endReveal(round = this.revealingRound) {
    if (this.revealingRound === null || this.revealingRound !== round) return;
    this.revealingRound = null;
    this.root.querySelector('.challenge-reveal')?.remove();
    this.root.querySelector('.round-actions')?.replaceChildren();
    this.root.querySelector('.round-layout')?.classList.remove('is-revealing');
    this.#setHostPose('listening');
    this.adapter.setPaused?.(false);
  }
  #setHostPose(pose) {
    const image = this.root.querySelector('.host img');
    if (image) image.src = hostImage(pose);
  }
  renderResult(state) {
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.volume = 0.18;
    const r = state.result;
    const activeIndex = (state.round - 1) % state.players.length;
    const previewUrl = this.adapter.previewUrl;
    const lastRound = state.round >= state.rounds * state.players.length;
    const pose = r.score >= 100 ? 'amazed' : r.score >= 60 ? 'cheering' : 'encouraging';
    const title = r.score === 100 ? 'Notă perfectă!' : r.matched ? 'Super grimasă!' : 'Ce încercare grozavă!';
    const nextLabel = lastRound ? 'Clasamentul final' : state.players.length > 1 ? 'Următorul jucător' : 'Runda următoare';
    const jury = introduceJury(r);
    const hasPresident = jury.some(({ id }) => id === 'president');
    const juryMs = jury.length * JUDGE_STEP_MS;
    const stars = `<div class="result-stars" role="img" aria-label="${Math.floor(r.score / 20)} din 5 stele">${Array.from({ length: 5 }, (_, i) => `<i class="${r.score >= (i + 1) * 20 ? 'earned' : ''}"></i>`).join('')}</div>`;
    this.#show('result', `
      ${r.score >= 80 ? confetti() : ''}
      <main class="result-layout ${jury.length ? 'has-jury' : ''}" style="--jury-ms:${juryMs}ms">
        <figure class="result-photo">
          <div class="studio-frame"><div class="studio-screen">${previewUrl ? `<img src="${escapeHtml(previewUrl)}" alt="Grimasa jucătorului ${escapeHtml(state.players[activeIndex].name)}">` : ''}</div></div>
          <figcaption>${escapeHtml(r.targetExpression)}</figcaption>
        </figure>
        <section class="panel result-card">
          <p class="result-player">${avatar(activeIndex)} ${escapeHtml(state.players[activeIndex].name)} · Runda ${Math.ceil(state.round / state.players.length)}</p>
          ${jury.length ? `<ul class="jury" aria-label="Notele juriului">${jury.map((judge, i) => `
            <li class="judge judge-${judge.id}" style="--judge-ms:${i * JUDGE_STEP_MS}ms">
              <span class="judge-face" aria-hidden="true">${judge.standIn}</span>
              <p><strong>${judge.name}</strong><span>${escapeHtml(judge.line)}</span></p>
              <b class="paddle">${judge.grade}<span class="sr-only"> din 10</span></b>
            </li>`).join('')}</ul>` : ''}
          <div class="verdict">
            <div class="score-ring ${r.matched ? 'matched' : ''}"><strong>${r.score}</strong><span>din 100</span></div>
            <div>${stars}<h1>${title}</h1></div>
          </div>
          ${hasPresident ? '' : `<p class="feedback">${escapeHtml(r.feedback || 'Fiecare încercare e un câștig!')}</p>`}
          <button class="button primary" type="button" data-action="next">${nextLabel} ${ICONS.next}</button>
          ${r.mocked ? `<p class="mock-result-badge">${r.measuredBy === 'device' ? 'Președinte simulat' : 'Răspuns simulat'} · Gemini dezactivat</p>` : ''}
        </section>
        ${host(jury.length ? 'drumroll' : pose)}
      </main>`);
    this.#announceScore(r.score, pose, juryMs);
  }
  renderError(state) {
    // The photo is kept, so after a good code the player goes straight back to it.
    const needsCode = isFamilyCodeError(state.error?.code);
    this.#show('round', `
      <main class="error-layout">
        ${host('oops')}
        <section class="panel error-card" role="alert">
          <h1>${needsCode ? 'Care e codul?' : 'Ups! Probleme tehnice'}</h1>
          <p>${escapeHtml(state.error?.message || 'Verifică fotografia și încearcă din nou.')}</p>
          ${needsCode ? `
          <form id="family-code-form">
            ${familyCodeInput()}
            <p id="setup-notice" class="notice" role="alert"></p>
            <button class="button primary" type="submit">Continuă ${ICONS.next}</button>
          </form>` : `<button class="button primary" type="button" data-action="retry">${ICONS.retry} Înapoi la poză</button>`}
        </section>
      </main>`);
  }
  renderGameOver(state) {
    this.#stopResultAudio();
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.pause();
    const players = state.players.map((player, index) => ({ ...player, index }));
    const leaders = [...players].sort((a, b) => b.score - a.score).map((player, i) => `
      <li class="leader">
        <img class="medal" src="/images/icons/medal-${['gold', 'silver', 'bronze', 'rainbow'][i]}.webp" alt="Locul ${i + 1}">
        ${avatar(player.index)}<strong>${escapeHtml(player.name)}</strong><span>${player.score} pct</span>
      </li>`).join('');
    const galleries = players.map(player => {
      const memories = player.results.map(result => {
        const url = this.#photoUrl(result.round);
        if (!url) return '';
        return `<button class="memory" type="button" data-action="open-photo" data-round="${result.round}"><img src="${escapeHtml(url)}" alt="Mărește poza:"><span class="memory-caption"><strong>${escapeHtml(result.targetExpression)}</strong><span>${result.score} puncte</span></span></button>`;
      }).join('');
      return `<section class="gallery-group"><h3>${avatar(player.index)} ${escapeHtml(player.name)}</h3><div class="memory-grid">${memories || '<p>Nu există fotografii salvate pentru acest jucător.</p>'}</div></section>`;
    }).join('');
    this.#show('result', `
      ${confetti()}
      <main class="final-layout">
        <section class="final-hero">
          ${WORDMARK}
          <h1>Ce petrecere haioasă!</h1>
          <p>Fiecare a primit un premiu special!</p>
          ${host('trophy')}
        </section>
        <div class="final-content">
          <section class="panel final-board">
            <h2>Clasamentul final</h2>
            <ol class="leaderboard">${leaders}</ol>
            <button class="button primary" type="button" data-action="restart">Joacă din nou ${ICONS.retry}</button>
          </section>
          <section class="panel memories"><h2>Galeria jocului</h2><p class="gallery-tip">Atinge o poză ca să o mărești și să o salvezi.</p><div class="gallery-groups">${galleries}</div></section>
        </div>
      </main>`);
  }
}
