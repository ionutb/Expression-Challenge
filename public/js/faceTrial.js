// Prototype page: takes a photo and scores it on the device. Makes no request to /api.
import { RECIPES, scoreFace } from './faceScoring.js';
import { loadFaceDetector, readFace, compactShapes } from './faceDetector.js';
import { FACE_MOVES } from './faceMoves.js';
import { getComparisons, clearComparisons } from './geminiComparison.js';

const $ = selector => document.querySelector(selector);
const video = $('.trial-camera video');
const canvas = $('.trial-camera canvas');
const count = $('.trial-count');
const result = $('.trial-result');
const shoot = $('#shoot');
const photo = $('#photo');
const attempts = [];
let recipe = RECIPES[0];
let modelReady = false;
let cameraReady = false;
let busy = false;

// The peak of a grimace is short, so the best of several frames is scored.
const FRAMES = 6;
const FRAME_GAP_MS = 110;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function setStatus(text) { result.replaceChildren(el('p', 'trial-status', text)); }

function showLive() {
  canvas.hidden = true;
  video.hidden = false;
}

function updateButtons() {
  shoot.disabled = busy || !modelReady || !cameraReady;
  photo.disabled = busy || !modelReady;
  for (const button of document.querySelectorAll('.trial-challenges button')) button.disabled = busy;
}

function renderChallenges() {
  $('.trial-challenges').replaceChildren(...RECIPES.map(item => {
    const button = el('button', '', item.challenge);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(item === recipe));
    button.addEventListener('click', () => {
      recipe = item;
      renderChallenges();
      showLive();
      setStatus('Apasă „Fă grimasa!” și ai 3 secunde să te pregătești.');
    });
    return button;
  }));
}

function renderLog() {
  $('.trial-log').hidden = !attempts.length;
  $('.trial-log ol').replaceChildren(...attempts.map(item => el('li', '', `${item.mood}: ${item.score}${item.opinion ? `, ${item.opinion}` : ''}`)));
}

function renderResult(outcome, attempt) {
  const bars = outcome.details.map(item => {
    const percent = Math.round(item.strength * 100);
    const row = el('label', 'trial-bar');
    const meter = el('meter');
    meter.value = item.strength;
    row.append(el('span', '', item.label), el('span', '', `${percent}%`), meter);
    return row;
  });
  const penalties = outcome.penalties.map(item => el('p', 'trial-penalty', `${item.label}: −${Math.round(item.points)} puncte`));
  const rate = el('div', 'trial-rate');
  rate.append(el('p', '', 'Cum ți se pare scorul?'), ...['prea mic', 'potrivit', 'prea mare'].map(opinion => {
    const button = el('button', '', opinion);
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      attempt.opinion = opinion;
      for (const other of rate.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
      renderLog();
    });
    return button;
  }));
  result.replaceChildren(el('p', 'trial-score', String(outcome.score)), el('p', 'trial-feedback', outcome.feedback), ...bars, ...penalties, rate);
}

async function evaluate(source, width, height, { mirrored = false, frames = 1 } = {}) {
  const frame = el('canvas');
  frame.width = canvas.width = width;
  frame.height = canvas.height = height;
  let best = null;
  for (let i = 0; i < frames; i++) {
    if (i) await sleep(FRAME_GAP_MS);
    frame.getContext('2d').drawImage(source, 0, 0, width, height);
    const shapes = await readFace(frame);
    const outcome = shapes && scoreFace(shapes, recipe);
    if (!i || (outcome && (!best || outcome.score > best.outcome.score))) {
      canvas.getContext('2d').drawImage(frame, 0, 0);
      if (outcome) best = { shapes, outcome };
    }
  }
  canvas.classList.toggle('is-mirrored', mirrored);
  canvas.hidden = false;
  video.hidden = true;
  if (!best) {
    setStatus('Nu văd nicio față. Apropie-te și caută un loc mai luminos.');
    return;
  }
  const { shapes, outcome } = best;
  const attempt = {
    mood: recipe.mood,
    score: outcome.score,
    opinion: '',
    shapes: compactShapes(shapes)
  };
  attempts.push(attempt);
  renderResult(outcome, attempt);
  renderLog();
}

async function run(task) {
  if (busy) return;
  busy = true;
  updateButtons();
  try {
    await task();
  } catch (error) {
    console.error('Face trial failed:', error);
    setStatus('Nu am putut evalua poza. Încearcă din nou.');
  } finally {
    count.hidden = true;
    busy = false;
    updateButtons();
  }
}

shoot.addEventListener('click', () => run(async () => {
  showLive();
  setStatus(recipe.challenge);
  count.hidden = false;
  for (const number of [3, 2, 1]) {
    count.textContent = number;
    await sleep(1000);
  }
  count.textContent = '📸';
  await evaluate(video, video.videoWidth, video.videoHeight, { mirrored: true, frames: FRAMES });
}));

photo.addEventListener('change', () => run(async () => {
  const [file] = photo.files;
  photo.value = '';
  if (!file) return;
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  await evaluate(image, Math.round(image.width * scale), Math.round(image.height * scale));
  image.close();
}));

function copyOnClick(button, getData) {
  const label = button.textContent;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(getData()));
      button.textContent = 'Copiat!';
    } catch {
      button.textContent = 'Nu am putut copia';
    }
    setTimeout(() => { button.textContent = label; }, 1800);
  });
}

const strongest = moves => Object.entries(moves || {})
  .filter(([, value]) => value >= 30)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3)
  .map(([move, value]) => `${FACE_MOVES[move]} ${value}`)
  .join(', ') || '–';

function renderComparisons() {
  const rows = getComparisons().map(item => {
    const known = RECIPES.find(other => other.challenge === item.challenge);
    return { ...item, local: item.jury ?? (known && item.shapes ? scoreFace(item.shapes, known).score : null) };
  });
  const scored = rows.filter(item => item.local !== null);
  const gap = scored.reduce((sum, item) => sum + Math.abs(item.local - item.gemini), 0) / scored.length;
  $('.trial-gemini').hidden = !rows.length;
  $('.trial-gemini-summary').textContent = `${rows.length} ${rows.length === 1 ? 'poză' : 'poze'}. `
    + (scored.length ? `Diferența medie: ${Math.round(gap)} puncte.` : 'Niciuna nu are încă scor local.');
  $('.trial-gemini tbody').replaceChildren(...rows.reverse().map(item => {
    const row = el('tr');
    const local = item.local ?? (item.shapes ? 'fără rețetă' : 'față negăsită');
    row.append(el('td', '', item.challenge), el('td', '', strongest(item.expectedMoves)), el('td', '', `${item.saw}: ${strongest(item.seenMoves)}`), el('td', '', item.gemini), el('td', '', local));
    return row;
  }));
}

copyOnClick($('#copy'), () => attempts);
copyOnClick($('#copy-gemini'), getComparisons);
$('#clear-gemini').addEventListener('click', () => {
  if (!confirm('Ștergi toate comparațiile salvate în acest browser?')) return;
  clearComparisons();
  renderComparisons();
});

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera needs HTTPS or localhost');
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  await video.play();
  cameraReady = true;
}

renderChallenges();
renderComparisons();
const [model, camera] = await Promise.allSettled([loadFaceDetector(), startCamera()]);
modelReady = model.status === 'fulfilled';
if (model.status === 'rejected') {
  console.error('Face model failed:', model.reason);
  setStatus('Nu am putut încărca modelul pentru față. Reîncarcă pagina.');
} else if (camera.status === 'rejected') {
  console.warn('Camera failed:', camera.reason);
  setStatus('Camera nu a pornit. Verifică permisiunea sau alege o poză.');
} else {
  setStatus('Apasă „Fă grimasa!” și ai 3 secunde să te pregătești.');
}
updateButtons();
