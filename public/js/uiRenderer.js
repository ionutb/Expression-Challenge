import { GAME_STATES } from './config.js';
import { CHALLENGE_AUDIO, PLAYER_NAME_AUDIO, PERFECT_SCORE_AUDIO } from './challengeAudio.js';
import { PLAYER_NICKNAMES } from './playerNicknames.js';
import { getPlayerNameAudio } from './playerNameAudioCache.js';
import { CHALLENGE_ARTWORK } from './challenges.js';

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

const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export class UIRenderer {
  constructor(engine, adapter, onStart, onEvaluate, onNext, onRestart, mockAIEnabled = false) {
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
    this.playerNameAudio.addEventListener('play', () => { this.backgroundMusic.volume = 0.07; });
    this.challengeAudio.addEventListener('play', () => { this.backgroundMusic.volume = 0.07; });
    this.challengeAudio.addEventListener('ended', () => { this.backgroundMusic.volume = 0.18; });
    this.resultCheerAudio.addEventListener('ended', () => { this.backgroundMusic.volume = 0.18; });
    this.actions = { onStart, onEvaluate, onNext, onRestart };
    this.engine.addEventListener('change', event => this.render(event.detail));
    this.adapter.addEventListener('ready', () => this.engine.imageReady());
    this.root.addEventListener('submit', event => {
      if (event.target.id !== 'setup-form') return;
      event.preventDefault();
      const count = Number($('#player-count').value);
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
      if (action === 'toggle-music') this.#toggleMusic();
      if (action === 'next') { this.#rememberCurrentPhoto(); this.adapter.reset(); this.actions.onNext(); }
      if (action === 'restart') { this.#clearPhotos(); this.adapter.reset(); this.actions.onRestart(); }
      if (action === 'retry') this.engine.dismissError();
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
      if (!namePlayed && status) status.textContent = 'Apasă „Ascultă provocarea” pentru a reda narațiunea.';
    } catch (error) {
      if (token === this.narrationToken && status) status.textContent = 'Porecla nu a putut fi sintetizată; redau provocarea.';
    } finally {
      if (temporaryNameUrl) URL.revokeObjectURL(temporaryNameUrl);
    }
    if (token !== this.narrationToken) return;
    const challengeUrl = CHALLENGE_AUDIO[target];
    if (!challengeUrl) return;
    const challengePlayed = await this.#playAudio(this.challengeAudio, challengeUrl);
    if (token === this.narrationToken && status) {
      status.textContent = challengePlayed
        ? `Urmează ${playerName}! · Narare Mako`
        : 'Apasă „Ascultă provocarea” pentru a reda narațiunea.';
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
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4zm13.5 2a3.5 3.5 0 0 0-2-3.16v6.32a3.5 3.5 0 0 0 2-3.16zM15.5 3.8v2.06a6.5 6.5 0 0 1 0 12.28v2.06a8.5 8.5 0 0 0 0-16.4z"/><path class="music-slash" d="m18 5 4 4m0-4-4 4"/></svg>'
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
    selection.textContent = selected ? `Scor forțat: ${selected.label}` : 'Fără cod: scor aleatoriu (0–100)';
  }
  #stopResultAudio() {
    this.resultAudioToken += 1;
    this.perfectLineAudio.pause();
    this.resultCheerAudio.pause();
  }
  async #playResultCheer(score) {
    const token = ++this.resultAudioToken;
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
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.pause();
    this.backgroundMusic.src = `/audio/background/${encodeURIComponent(BACKGROUND_TRACKS[0])}`;
    this.backgroundMusic.currentTime = 0;
    this.musicBlocked = !this.musicMuted;
    this.adapter.reset();
    const nicknames = PLAYER_NICKNAMES;
    this.root.innerHTML = `<header class="setup-brand"><span class="setup-logo" aria-hidden="true">🎭</span><span>Expression <strong>Challenge</strong></span></header><main class="setup-layout"><section class="setup-story"><div class="face-stickers" aria-hidden="true"><span>🤪</span><span>😮</span><span>😜</span></div><p class="eyebrow">Joc de grimase pentru toată familia</p><h1>Arată ce față <span>poți face!</span></h1><p class="intro">Alege echipa, ascultă povestea și fă cea mai haioasă grimasă. Toată lumea câștigă râsete!</p><div class="setup-perks"><span>🎲 Provocări trăsnite</span><span>📸 Amintiri haioase</span><span>🏆 Premii pentru toți</span></div></section><section class="card setup setup-config"><div class="setup-sticker" aria-hidden="true">🏆</div><p class="eyebrow">Hai să jucăm!</p><h2>Cine joacă?</h2><form id="setup-form"><label for="player-count">Jucători</label><select id="player-count">${[1,2,3,4].map(n=>`<option value="${n}">${n} ${n===1?'jucător':'jucători'}</option>`).join('')}</select><div id="player-fields" class="player-fields">${[1,2,3,4].map((n)=>`<label class="player-name player-name-${n} ${n>1?'hidden':''}" for="player-${n}"><span class="player-face" aria-hidden="true">${['😄','😜','😮','🤪'][n-1]}</span><span>Porecla jucătorului ${n}</span><input id="player-${n}" maxlength="50" value="${nicknames[n-1]}" placeholder="Alege o poreclă"></label>`).join('')}</div><label for="round-count">Runde pentru fiecare jucător</label><input id="round-count" type="number" min="1" max="20" value="3"><p id="setup-notice" class="notice" role="alert"></p><button class="button primary" type="submit">Să începem! <span>▶</span></button></form></section></main><footer>Jucăm împreună, râdem împreună. 💛</footer>`;
    const musicButton = document.createElement('button');
    musicButton.className = 'music-toggle';
    musicButton.type = 'button';
    musicButton.dataset.action = 'toggle-music';
    this.root.querySelector('.setup-brand')?.append(musicButton);
    this.#updateMusicButton();
    $('#player-count').addEventListener('change', event => {
      for (let n=1;n<=4;n++) $(`.player-name-${n}`).classList.toggle('hidden', n > Number(event.target.value));
    });
  }
  renderRound(state) {
    const activeIndex = (state.round - 1) % state.players.length;
    const displayedRound = Math.ceil(state.round / state.players.length);
    const artwork = CHALLENGE_ARTWORK[state.target] || { character: '🎭', object: '✨', face: '😄', characterColor: 'purple', faceColor: 'teal' };
    const newRoundPrompt = state.state === GAME_STATES.ROUND_PROMPT && this.lastNarratedRound !== state.round;
    if (newRoundPrompt) this.mockScoreTier = null;
    const board = state.players.map((p,i)=>`<div class="score-chip ${i===activeIndex?'active':''}"><span class="score-mask" aria-hidden="true">🎭</span><span>${escapeHtml(p.name)}</span><strong>${p.score}</strong></div>`).join('');
    const isWebcam=this.adapter.mode==='webcam';
    this.root.innerHTML = `<header class="topbar"><div class="active-player-pill"><span aria-hidden="true">😄</span><strong>${escapeHtml(state.players[activeIndex].name)}</strong></div><div class="round-progress"><strong>Runda ${displayedRound}</strong><span class="round-dots" aria-label="Runda ${displayedRound} din ${state.rounds}">${Array.from({length:Math.min(state.rounds,8)},(_,i)=>`<i class="${i<displayedRound?'complete':''}"></i>`).join('')}</span></div><span class="top-score">⭐ ${state.players[activeIndex].score} pct</span></header><div class="scoreboard">${board}</div><main class="round-main"><p class="turn-heading">E rândul tău! Ești gata?</p><section class="card challenge"><div class="expression-mascots" aria-hidden="true"><span class="mascot-bot mascot-${artwork.characterColor}">${artwork.character}</span><span class="mascot-object">${artwork.object}</span><span class="mascot-face mascot-${artwork.faceColor}">${artwork.face}</span></div><p class="scenario-label">PROVOCAREA TA</p><h1 class="scenario-title">${escapeHtml(state.target)}</h1><p class="intro">Fă fața pe care ai face-o tu. Fără cuvinte, doar cu fața!</p><button class="challenge-audio" type="button" data-action="replay-challenge" ${CHALLENGE_AUDIO[state.target]?'':'disabled'}><span aria-hidden="true">🔊</span> Ascultă povestea <small>Vocea Mako</small></button><p id="challenge-audio-status" class="audio-status" role="status" aria-live="polite"></p>${!isWebcam?'<p class="test-mode">MOD TEST · ÎNCĂRCARE FIȘIER</p>':''}<div class="capture-panel" id="upload"></div>${state.state===GAME_STATES.EVALUATING?'<section class="evaluation-progress" role="status" aria-live="polite"><div class="progress-photo">📸</div><h2>Ne uităm la grimasa ta...</h2><p>Doar o clipă și aflăm cât de haioasă a fost!</p><div class="progress-track"><span></span></div><div class="progress-steps"><span>✓ Poza a ajuns</span><span>👀 Căutăm expresia</span><span>⭐ Pregătim aplauzele</span></div></section>':''}<button class="button primary evaluate-button" data-action="evaluate" ${state.state!==GAME_STATES.IMAGE_READY?'disabled':''}>${isWebcam?'Evaluează grimasa':'Evaluează fotografia'} <span>→</span></button><button class="button text" type="button" data-action="reset-image" ${state.state===GAME_STATES.EVALUATING || !this.adapter.image?'disabled':''}>${isWebcam?'Fă altă fotografie':'Alege altă fotografie'}</button></section></main>`;
    const musicButton = document.createElement('button');
    musicButton.className = 'music-toggle';
    musicButton.type = 'button';
    musicButton.dataset.action = 'toggle-music';
    $('.topbar')?.append(musicButton);
    this.#updateMusicButton();
    if (this.mockAIEnabled) {
      const cheatPanel = document.createElement('aside');
      cheatPanel.className = 'mock-score-cheats';
      cheatPanel.innerHTML = '<strong>MOD MOCK · SCOR ALEATORIU</strong><p>Apasă 1 low · 2 moderate · 3 high · 4 very high · 5 perfect</p><p id="mock-score-selection" aria-live="polite"></p>';
      $('#upload').before(cheatPanel);
      this.#updateMockCheatSelection();
    }
    this.adapter.mount($('#upload'));
    if (state.state === GAME_STATES.ROUND_PROMPT && this.lastNarratedRound !== state.round) {
      this.#stopResultAudio();
      this.lastNarratedRound = state.round;
      this.#playBackgroundForRound(state.round);
      this.#narrateChallenge(state.players[activeIndex].name, state.target);
    }
    $('#app').querySelector('[data-action="reset-image"]')?.addEventListener('click', () => { this.adapter.reset(); this.engine.imageChanged(); });
  }
  renderResult(state) {
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.volume = 0.18;
    const r=state.result;
    const previewUrl=this.adapter.previewUrl;
    const stars = Array.from({length:5},(_,i)=>`<span class="${r.score >= (i+1)*20?'earned':''}" aria-hidden="true">★</span>`).join('');
    this.root.innerHTML=`<main class="result-page"><section class="card result-card ${r.mocked?'mocked':''}">${r.mocked?'<p class="mock-result-badge">RĂSPUNS SIMULAT · GEMINI DEZACTIVAT</p>':''}<div class="result-player">${escapeHtml(state.players[(state.round-1)%state.players.length].name)} <span>· Runda ${Math.ceil(state.round/state.players.length)}</span></div>${previewUrl?`<figure class="polaroid"><img src="${escapeHtml(previewUrl)}" alt="Fotografia încărcată pentru expresia ${escapeHtml(r.targetExpression)}"><figcaption>${escapeHtml(r.targetExpression)}</figcaption></figure>`:''}<div class="result-copy"><div class="score-ring ${r.matched?'matched':'close'}"><strong>${r.score}</strong><span>din 100</span></div><div class="result-stars" aria-label="${Math.round(r.score/20)} din 5 stele">${stars}</div><h1>${r.score===100?'Notă perfectă!':r.matched?'Super grimasă!':'Ce încercare grozavă!'}</h1><p class="feedback">${escapeHtml(r.feedback || 'Fiecare încercare e un câștig! 💛')}</p><p class="result-target">Provocarea: <strong>${escapeHtml(r.targetExpression)}</strong></p><button class="button primary" data-action="next">${state.round >= state.rounds*state.players.length?'Clasamentul final':'Urmează următorul jucător'} <span>→</span></button><p class="result-encouragement">Orice încercare e un câștig. 💛</p></div></section></main>`;
    this.#playResultCheer(r.score);
  }
  renderError(state) {
    const err=state.error || {};
    this.root.innerHTML=`<main class="result-page"><section class="card error-card"><div class="error-icon">!</div><p class="eyebrow">NU AM PUTUT EVALUA FOTOGRAFIA</p><h1>Încearcă din nou</h1><p class="intro">${escapeHtml(err.message || 'Verifică fotografia și încearcă din nou.')}</p><button class="button primary" data-action="retry">Înapoi la fotografie <span>↻</span></button></section></main>`;
  }
  renderGameOver(state) {
    this.#stopResultAudio();
    this.narrationToken += 1;
    this.playerNameAudio.pause();
    this.challengeAudio.pause();
    this.backgroundMusic.pause();
    const sorted=[...state.players].sort((a,b)=>b.score-a.score);
    const winner=sorted[0];
    const galleries=state.players.map(player=>{
      const memories=player.results.map(result=>{
        const url=this.#photoUrl(result.round);
        if(!url)return '';
        const playerRound=Math.ceil(result.round/state.players.length);
        return `<figure class="memory-polaroid"><img src="${escapeHtml(url)}" alt="${escapeHtml(result.targetExpression)} — ${escapeHtml(player.name)}"><figcaption><strong>${escapeHtml(result.targetExpression)}</strong><span>Runda ${playerRound} · ${result.score} puncte</span></figcaption></figure>`;
      }).join('');
      return `<section class="gallery-group"><header><div><p class="eyebrow">GALERIA JUCĂTORULUI</p><h2>${escapeHtml(player.name)}</h2></div><strong class="gallery-total">${player.score} pct</strong></header><div class="memory-grid">${memories || '<p class="gallery-empty">Nu există fotografii salvate pentru acest jucător.</p>'}</div></section>`;
    }).join('');
    this.root.innerHTML=`<main class="final-page"><section class="final-hero"><div class="winner-confetti" aria-hidden="true"><i>✦</i><i>✧</i><i>✦</i><i>✧</i><i>✦</i></div><span class="trophy-mark" aria-hidden="true">🏆</span><p class="eyebrow">FIECARE A PRIMIT UN PREMIU SPECIAL</p><h1>Ce petrecere haioasă!</h1><p class="winner-points">Fiecare a primit un premiu. Priviți fețele voastre! 💛</p></section><section class="final-board"><div class="final-section-heading"><div><p class="eyebrow">TOATĂ LUMEA A JUCAT GROZAV</p><h2>Clasamentul final</h2></div><span>${state.rounds} runde · ${state.players.length} ${state.players.length===1?'jucător':'jucători'}</span></div><div class="leaderboard">${sorted.map((p,i)=>`<div class="leader"><span class="rank">${['🥇','🥈','🥉','4'][i]}</span><strong>${escapeHtml(p.name)}</strong><span>${p.score} pct</span></div>`).join('')}</div></section><section class="memories-section"><div class="final-section-heading"><div><p class="eyebrow">MOMENTE DE PĂSTRAT</p><h2>Galeria jocului</h2></div><span>${state.rounds*state.players.length} fotografii</span></div>${galleries}</section><button class="button primary play-again" data-action="restart">Joacă din nou <span>↻</span></button></main>`;
  }
}
